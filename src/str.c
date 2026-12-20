#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "cms.h"

int scmp(const char a[], const char b[])
{
    int i = 0;
    while (a[i] != '\0' && b[i] != '\0')
    {
        if (a[i] != b[i])
            return (unsigned char)a[i] - (unsigned char)b[i];
        i++;
    }
    return (unsigned char)a[i] - (unsigned char)b[i];
}

/* Copies as much as fits, without cutting a UTF-8 character in half. */
void copyText(char *dest, size_t size, const char *src)
{
    size_t n = strlen(src);
    if (n >= size)
    {
        n = size - 1;
        while (n > 0 && ((unsigned char)src[n] & 0xC0) == 0x80)
            n--;
    }
    memmove(dest, src, n);
    dest[n] = '\0';
}

void toLowerStr(char *dest, size_t size, const char *src)
{
    copyText(dest, size, src);
    for (; *dest; dest++)
        if ((unsigned char)*dest < 128)
            *dest = (char)tolower((unsigned char)*dest);
}

void trim(char *s)
{
    size_t start = strspn(s, " \t\r\n\v"), n;
    memmove(s, s + start, strlen(s + start) + 1);
    n = strlen(s);
    while (n > 0 && strchr(" \t\r\n\v", s[n - 1]))
        s[--n] = '\0';
}

/* Reads one whole line. Extra characters are thrown away instead of
   overflowing the buffer or leaking into the next question. */
void readLine(const char *prompt, char *out, size_t size)
{
    size_t n;
    int c;

    printf("%s", prompt);
    fflush(stdout);
    if (!fgets(out, (int)size, stdin))
    {
        printf("\nInput closed. Goodbye!\n");
        exit(0);
    }
    n = strlen(out);
    if (n > 0 && out[n - 1] != '\n')
        while ((c = getchar()) != '\n' && c != EOF)
            ;
    trim(out);
}

int readChoice(const char *prompt)
{
    char line[16], *end;
    long n;

    readLine(prompt, line, sizeof line);
    n = strtol(line, &end, 10);
    return (end == line || *end || n < 0 || n > 99) ? -1 : (int)n;
}
