# Contact Management System

A contact manager in two versions: a console program written in C, and a website written in plain HTML, CSS and JavaScript. Both let you create an account with a phone number, then add, search, group and delete contacts.

**Nothing is saved.** Accounts and contacts are held in memory only. Closing the program, or reloading the page, erases them.

![Contact list with a contact open](docs/screenshots/contacts.png)

<details>
<summary>More screenshots</summary>

![Login page](docs/screenshots/login.png)

<img src="docs/screenshots/mobile.png" alt="Contact list on a phone" width="300">

</details>

## Features

| | Console program | Website |
|---|:---:|:---:|
| Sign up and log in with a captcha | ✓ | ✓ |
| Add, search and delete contacts | ✓ | ✓ |
| Personal, Professional and custom groups | ✓ | ✓ |
| Phone number, birthday and duplicate checks | ✓ | ✓ |
| Edit a contact's name, number and birthday | ✓ | |
| Waiting time after 10 failed logins | ✓ | ✓ |
| Upcoming birthdays and A–Z index | | ✓ |
| Undo a delete | | ✓ |
| Phone, tablet and desktop layouts | | ✓ |

The two versions are separate and do not share contacts.

## Run the website

Open `frontend/index.html` in a browser. There is nothing to install.

Create an account, or use the demo account, which comes with made-up contacts:

- Phone: `9876543210`
- Password: `demo123`

## Run the console program

You need GCC. On Windows, install [MinGW-w64](https://www.mingw-w64.org/) or [MSYS2](https://www.msys2.org/) and add it to your PATH.

**Windows**

```bat
.\build.bat
.\cms.exe
```

**Linux and macOS**

```bash
make run
```

Choose **2. Signup** the first time, because every run starts with no accounts.

| Field | Rule |
|---|---|
| Phone | exactly 10 digits |
| Password | at least 6 characters |
| Birthday | optional, `DD.MM.YYYY`, not in the future |

## Run the tests

The test plays through the console program's menus and checks the replies. It needs Python 3 and the built program.

```bash
python tests/test_console.py
```

On Linux and macOS, `make test` builds the program and runs it.

## Project structure

```text
├── src/                    Console program
│   ├── auth_main.c         Start, signup, login, captcha
│   ├── contact.c           Contact list and its menus
│   ├── str.c               Text and input helpers
│   └── cms.h               Shared types and functions
├── frontend/               Website
│   ├── index.html
│   ├── styles.css
│   ├── app.js              Screens and interaction
│   └── api.js              In-memory accounts and contacts
├── tests/test_console.py   Test for the console program
├── docs/screenshots/
├── build.bat               Windows build
└── Makefile                Linux and macOS build
```

## Limits

This is a learning project. Passwords are kept as plain text in memory and the captcha is simple text, so do not use it to protect real data.

## License

[MIT](LICENSE)
