#ifndef CMS_H
#define CMS_H

#include <stddef.h>

#define PHONE_LEN 11
#define PASSWORD_LEN 65
#define CAPTCHA_LEN 6
#define MAX_CONTACTS 10000

typedef struct {
    char name[101];
    char phone[32];      /* roomier than needed, so over-long input is rejected, not cut */
    char birthday[32];   /* DD.MM.YYYY, or empty */
    char group[51];
} Contact;

typedef struct {
    Contact *items;
    int count;
    int capacity;
} ContactList;

/* str.c */
int scmp(const char a[], const char b[]);
void copyText(char *dest, size_t size, const char *src);
void toLowerStr(char *dest, size_t size, const char *src);
void trim(char *s);
void readLine(const char *prompt, char *out, size_t size);
int readChoice(const char *prompt);

/* contact.c */
int validPhone(const char phone[]);
int validBirthday(const char b[]);
const char *checkContact(Contact *c, const char **field);
int addToList(ContactList *list, const Contact *c);
int findContact(const ContactList *list, const char *phone);
void removeFromList(ContactList *list, int index);
void freeList(ContactList *list);
void contactSystem(ContactList *list);

#endif
