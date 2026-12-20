#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "cms.h"

/* ---------------- VALIDATORS ---------------- */

int validPhone(const char phone[])
{
    int i;
    if (strlen(phone) != 10) return 0;
    for (i = 0; i < 10; i++)
        if (!isdigit((unsigned char)phone[i])) return 0;
    return 1;
}

/* A real calendar date, DD.MM.YYYY, from 1900 up to today. */
int validBirthday(const char b[])
{
    static const int days[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
    int i, d, m, y, last;
    time_t now = time(NULL);
    struct tm *t = localtime(&now);

    if (strlen(b) != 10 || b[2] != '.' || b[5] != '.') return 0;
    for (i = 0; i < 10; i++)
        if (i != 2 && i != 5 && !isdigit((unsigned char)b[i])) return 0;

    d = atoi(b);
    m = atoi(b + 3);
    y = atoi(b + 6);
    if (y < 1900 || m < 1 || m > 12) return 0;
    last = days[m - 1];
    if (m == 2 && ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0)) last = 29;
    if (d < 1 || d > last) return 0;

    return y * 10000 + m * 100 + d <=
           (t->tm_year + 1900) * 10000 + (t->tm_mon + 1) * 100 + t->tm_mday;
}

/* Tidies a contact, then returns NULL if it is fine or a message to show. */
const char *checkContact(Contact *c, const char **field)
{
    trim(c->name);
    trim(c->phone);
    trim(c->birthday);
    trim(c->group);
    if (!c->group[0]) strcpy(c->group, "Personal");

    *field = "name";
    if (!c->name[0]) return "Enter a name.";
    *field = "phone";
    if (!validPhone(c->phone)) return "Enter a 10-digit phone number.";
    *field = "birthday";
    if (c->birthday[0] && !validBirthday(c->birthday))
        return "Enter a real date that is not in the future.";
    *field = NULL;
    return NULL;
}

/* ---------------- LIST ---------------- */

int addToList(ContactList *list, const Contact *c)
{
    if (list->count >= MAX_CONTACTS) return -1;
    if (list->count == list->capacity)
    {
        int newCap = list->capacity ? list->capacity * 2 : 16;
        Contact *tmp = realloc(list->items, newCap * sizeof(Contact));
        if (!tmp) return -1;
        list->items = tmp;
        list->capacity = newCap;
    }
    list->items[list->count++] = *c;
    return 0;
}

int findContact(const ContactList *list, const char *phone)
{
    int i;
    for (i = 0; i < list->count; i++)
        if (scmp(list->items[i].phone, phone) == 0) return i;
    return -1;
}

void removeFromList(ContactList *list, int index)
{
    memmove(list->items + index, list->items + index + 1,
            (list->count - index - 1) * sizeof(Contact));
    list->count--;
}

void freeList(ContactList *list)
{
    free(list->items);
    memset(list, 0, sizeof *list);
}

/* ---------------- CONSOLE SCREENS ---------------- */

static ContactList *gList; /* contacts of whoever is logged in */

static void printContact(const Contact *c)
{
    printf("%s | %s | %s | %s\n", c->name, c->phone,
           c->birthday[0] ? c->birthday : "no birthday", c->group);
}

static void askGroup(char *group, size_t size, int canKeep)
{
    for (;;)
    {
        int ch = readChoice(canKeep
            ? "Group: 1. Personal  2. Professional  3. Custom  0. Keep current\nEnter choice: "
            : "Group: 1. Personal  2. Professional  3. Custom\nEnter choice: ");
        if (ch == 0 && canKeep) return;
        if (ch == 1) { copyText(group, size, "Personal"); return; }
        if (ch == 2) { copyText(group, size, "Professional"); return; }
        if (ch == 3)
        {
            do readLine("Enter custom group name: ", group, size);
            while (!group[0]);
            return;
        }
        printf("Invalid choice!\n");
    }
}

/* Blank keeps the current value when editing; "-" clears an optional one. */
static void askField(const char *label, char *value, size_t size, int editing)
{
    char prompt[300], line[300];
    if (editing)
        snprintf(prompt, sizeof prompt, "%s [%s]: ", label, value[0] ? value : "none");
    else
        snprintf(prompt, sizeof prompt, "%s: ", label);
    readLine(prompt, line, sizeof line);
    if (scmp(line, "-") == 0) value[0] = '\0';
    else if (line[0]) copyText(value, size, line);
}

static void editScreen(Contact *c, int editing)
{
    const char *field = "", *error;

    /* Asks everything once, then only the field that was wrong. */
    askGroup(c->group, sizeof c->group, editing);
    askField("Name", c->name, sizeof c->name, editing);
    askField("Phone (10 digits)", c->phone, sizeof c->phone, editing);
    askField("Birthday (DD.MM.YYYY, optional)", c->birthday, sizeof c->birthday, editing);

    while ((error = checkContact(c, &field)) != NULL)
    {
        printf("%s\n", error);
        if (scmp(field, "name") == 0) askField("Name", c->name, sizeof c->name, 0);
        else if (scmp(field, "phone") == 0) askField("Phone (10 digits)", c->phone, sizeof c->phone, 0);
        else
        {
            c->birthday[0] = '\0';
            askField("Birthday (DD.MM.YYYY, blank for none)", c->birthday, sizeof c->birthday, 0);
        }
    }
}

static void addContact(void)
{
    Contact c;
    memset(&c, 0, sizeof c);
    printf("\n");
    editScreen(&c, 0);
    if (findContact(gList, c.phone) >= 0)
        printf("You already have a contact with that phone number.\n");
    else if (addToList(gList, &c) != 0)
        printf("Your contact list is full.\n");
    else
        printf("Contact added!\n");
}

static void displayContacts(void)
{
    int i;
    if (gList->count == 0)
    {
        printf("No contacts yet. Choose 1 to add one.\n");
        return;
    }
    printf("\n--- CONTACT LIST (%d) ---\n", gList->count);
    for (i = 0; i < gList->count; i++)
    {
        printf("%d. ", i + 1);
        printContact(&gList->items[i]);
    }
}

static void searchContact(void)
{
    char typed[100], want[100], name[161];
    int i, found = 0;

    readLine("Enter name or number to search: ", typed, sizeof typed);
    if (!typed[0]) return;
    toLowerStr(want, sizeof want, typed);
    for (i = 0; i < gList->count; i++)
    {
        toLowerStr(name, sizeof name, gList->items[i].name);
        if (strstr(name, want) || strstr(gList->items[i].phone, want))
        {
            printContact(&gList->items[i]);
            found = 1;
        }
    }
    if (!found) printf("Contact not found!\n");
}

static int askForContact(const char *prompt)
{
    char phone[32];
    int i;
    readLine(prompt, phone, sizeof phone);
    i = findContact(gList, phone);
    if (i < 0) printf("Contact not found!\n");
    return i;
}

static void deleteContact(void)
{
    char yes[8];
    int i = askForContact("Enter phone number to delete: ");
    if (i < 0) return;
    printContact(&gList->items[i]);
    readLine("Delete this contact? (y/n): ", yes, sizeof yes);
    if (yes[0] != 'y' && yes[0] != 'Y')
    {
        printf("Nothing was deleted.\n");
        return;
    }
    removeFromList(gList, i);
    printf("Contact deleted!\n");
}

static void displayByGroup(void)
{
    char typed[81], want[81], group[81];
    int i, found = 0;

    readLine("Enter group name: ", typed, sizeof typed);
    toLowerStr(want, sizeof want, typed);
    for (i = 0; i < gList->count; i++)
    {
        toLowerStr(group, sizeof group, gList->items[i].group);
        if (scmp(group, want) == 0)
        {
            printContact(&gList->items[i]);
            found = 1;
        }
    }
    if (!found) printf("No contacts found in this group!\n");
}

static void editContact(void)
{
    Contact c;
    int other, i = askForContact("Enter phone number of contact: ");

    if (i < 0) return;
    c = gList->items[i];
    printf("Press Enter to keep a value, or type - to clear it.\n");
    editScreen(&c, 1);
    other = findContact(gList, c.phone);
    if (other >= 0 && other != i)
        printf("Another contact already has that phone number.\n");
    else
    {
        gList->items[i] = c;
        printf("Contact updated!\n");
    }
}

void contactSystem(ContactList *list)
{
    gList = list;

    for (;;)
    {
        printf("\n====== CONTACT SYSTEM ======\n");
        printf("1. Add Contact\n");
        printf("2. Display Contacts\n");
        printf("3. Search Contact\n");
        printf("4. Delete Contact\n");
        printf("5. View Contacts by Group\n");
        printf("6. Edit Contact or Group\n");
        printf("7. Logout\n");

        switch (readChoice("Enter choice: "))
        {
            case 1: addContact(); break;
            case 2: displayContacts(); break;
            case 3: searchContact(); break;
            case 4: deleteContact(); break;
            case 5: displayByGroup(); break;
            case 6: editContact(); break;
            case 7:
                printf("Goodbye!\n");
                return;
            default: printf("Invalid choice!\n");
        }
    }
}
