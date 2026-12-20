#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#ifdef _WIN32
#include <windows.h>
#define sleepSeconds(s) Sleep((s) * 1000)
#else
#include <unistd.h>
#define sleepSeconds(s) sleep(s)
#endif
#include "cms.h"

#define MIN_PASSWORD 6

/* Accounts and contacts exist only while the program runs. Nothing is
   written to disk, so closing it erases everything. */
typedef struct {
    char phone[PHONE_LEN];
    char password[PASSWORD_LEN];
    ContactList contacts;
} User;

static User *gUsers = NULL;
static int gUserCount = 0;

static int findUser(const char *phone)
{
    int i;
    for (i = 0; i < gUserCount; i++)
        if (scmp(gUsers[i].phone, phone) == 0) return i;
    return -1;
}

static int addUser(const char *phone, const char *password)
{
    User *tmp = realloc(gUsers, (gUserCount + 1) * sizeof(User));
    if (!tmp) return -1;
    gUsers = tmp;
    memset(&gUsers[gUserCount], 0, sizeof(User));
    copyText(gUsers[gUserCount].phone, PHONE_LEN, phone);
    copyText(gUsers[gUserCount].password, PASSWORD_LEN, password);
    return gUserCount++;
}

/* ---------------- CAPTCHA AND LOCKOUT ---------------- */

static void genCaptcha(char c[CAPTCHA_LEN])
{
    /* 32 characters, without look-alikes such as 0/O and 1/I */
    static const char s[] = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    int i;
    for (i = 0; i < CAPTCHA_LEN - 1; i++)
        c[i] = s[rand() % 32];
    c[CAPTCHA_LEN - 1] = '\0';
}

static int captchaMatches(const char *expected, const char *typed)
{
    char a[CAPTCHA_LEN], b[16];
    toLowerStr(a, sizeof a, expected);
    toLowerStr(b, sizeof b, typed);
    return a[0] && scmp(a, b) == 0;
}

static int gFails = 0, gWait = 5;
static time_t gLockedUntil = 0;

static int lockRemaining(void)
{
    time_t now = time(NULL);
    return gLockedUntil > now ? (int)(gLockedUntil - now) : 0;
}

static void loginFailed(void)
{
    if (++gFails < 10) return;
    gFails = 0;
    gLockedUntil = time(NULL) + gWait;
    gWait = gWait * 2 > 3600 ? 3600 : gWait * 2;
}

static void loginSucceeded(void)
{
    gFails = 0;
    gWait = 5;
}

/* ---------------- CONSOLE SCREENS ---------------- */

static void waitIfLocked(void)
{
    int left = lockRemaining();
    if (!left) return;
    printf("\nToo many wrong tries. Please wait %d seconds...\n", left);
    fflush(stdout);
    sleepSeconds(left);
}

static void askPhone(char *phone, size_t size)
{
    for (;;)
    {
        readLine("Enter phone: ", phone, size);
        if (validPhone(phone)) return;
        printf("Phone number must be 10 digits.\n");
    }
}

static int askCaptcha(void)
{
    char cap[CAPTCHA_LEN], typed[16];
    genCaptcha(cap);
    printf("Captcha: %s\n", cap);
    readLine("Enter captcha: ", typed, sizeof typed);
    if (captchaMatches(cap, typed)) return 1;
    printf("Incorrect captcha!\n");
    return 0;
}

static void signupScreen(void)
{
    char phone[32], password[PASSWORD_LEN];
    int user;

    printf("\n--- CREATE ACCOUNT ---\n");
    askPhone(phone, sizeof phone);
    if (findUser(phone) >= 0)
    {
        printf("That number already has an account. Please log in.\n");
        return;
    }
    for (;;)
    {
        readLine("Choose a password (6 or more characters): ", password, sizeof password);
        if (strlen(password) >= MIN_PASSWORD) break;
        printf("That password is too short.\n");
    }
    while (!askCaptcha())
        ;
    user = addUser(phone, password);
    if (user < 0)
    {
        printf("Out of memory. The account was not created.\n");
        return;
    }
    printf("Account created successfully!\n");
    contactSystem(&gUsers[user].contacts);
}

static void loginScreen(void)
{
    char phone[32], password[PASSWORD_LEN];
    int user;

    for (;;)
    {
        waitIfLocked();
        printf("\n--- LOGIN ---\n");
        askPhone(phone, sizeof phone);
        readLine("Enter password: ", password, sizeof password);
        if (askCaptcha())
        {
            user = findUser(phone);
            if (user >= 0 && scmp(gUsers[user].password, password) == 0)
            {
                loginSucceeded();
                printf("\nLogin successful!\n");
                contactSystem(&gUsers[user].contacts);
                return;
            }
            printf("Wrong phone number or password!\n");
        }
        loginFailed();
        if (readChoice("\n1. Retry Login\n2. Back to Main Menu\nEnter choice: ") != 1)
            return;
    }
}

static void mainMenu(void)
{
    for (;;)
    {
        printf("\n==============================\n");
        printf("   CONTACT MANAGEMENT SYSTEM\n");
        printf("==============================\n");
        printf("Data is kept only while this program is open.\n");
        printf("1. Login\n2. Signup\n0. Exit\n");

        switch (readChoice("Enter choice: "))
        {
            case 1: loginScreen(); break;
            case 2: signupScreen(); break;
            case 0:
                printf("Thank you for using the Contact Management System. Have a great day!\n");
                return;
            default: printf("Invalid choice!\n");
        }
    }
}

int main(void)
{
#ifdef _WIN32
    SetConsoleOutputCP(65001);
    SetConsoleCP(65001);
#endif
    srand((unsigned)time(NULL));
    mainMenu();
    while (gUserCount > 0)
        freeList(&gUsers[--gUserCount].contacts);
    free(gUsers);
    return 0;
}
