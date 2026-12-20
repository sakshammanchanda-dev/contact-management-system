"""Drives the real console program through its menus and checks the replies.

Usage: python tests/test_console.py [path to program]
"""
import os
import subprocess
import sys
import tempfile
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT = os.path.join(ROOT, "cms.exe" if os.name == "nt" else "cms")
PROGRAM = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
MENU = "7. Logout"
failures = 0


class Session:
    def __init__(self, folder):
        self.process = subprocess.Popen(
            [PROGRAM], stdin=subprocess.PIPE, stdout=subprocess.PIPE, cwd=folder)

    def send(self, *lines):
        for line in lines:
            self.process.stdin.write((line + "\n").encode())
        self.process.stdin.flush()

    def until(self, text):
        """Reads output until `text` appears, for at most 10 seconds."""
        seen = ""
        timer = threading.Timer(10, self.process.kill)
        timer.start()
        try:
            while text not in seen:
                char = self.process.stdout.read(1)
                if not char:
                    sys.exit(f"Program stopped before printing {text!r}:\n{seen[-400:]}")
                seen += char.decode("latin1")
        finally:
            timer.cancel()
        return seen

    def ask(self, *lines):
        self.send(*lines)
        return self.until(MENU)

    def sign_in(self, choice, phone, password):
        self.send(choice, phone, password)
        self.until("Captcha: ")
        self.send(self.until("\n").strip())

    def close(self):
        self.process.stdin.close()
        self.process.stdout.read()
        return self.process.wait(10)


def check(name, passed):
    global failures
    failures += not passed
    print("PASS" if passed else "FAIL", name)


with tempfile.TemporaryDirectory() as folder:
    s = Session(folder)
    s.send("abc", "x" * 500)
    s.sign_in("2", "9876500001", "secret1")
    s.until(MENU)

    check("add a contact", "Contact added" in s.ask("1", "1", "Asha Rani", "9000000001", "29.02.2000"))
    check("display it", "Asha Rani | 9000000001 | 29.02.2000 | Personal" in s.ask("2"))
    check("search by name", "Asha Rani |" in s.ask("3", "asha"))
    check("view by group", "Asha Rani |" in s.ask("5", "personal"))
    check("refuse a duplicate number", "already have" in s.ask("1", "1", "Dup", "9000000001", ""))
    reply = s.ask("1", "2", "Long", "90000000029999", "31.02.2000", "9000000002", "")
    check("refuse a 14-digit number", "Enter a 10-digit" in reply)
    check("refuse 31 February", "Enter a real date" in reply)
    check("refuse letters in a menu", "Invalid choice" in s.ask("abc"))
    check("survive a 5000-letter name", "Contact added" in s.ask("1", "1", "N" * 5000, "9000000003", ""))
    check("cancel a delete", "Nothing was deleted" in s.ask("4", "9000000001", "n"))
    check("edit a contact", "updated" in s.ask("6", "9000000001", "0", "Asha Devi", "", ""))
    check("delete a contact", "Contact deleted" in s.ask("4", "9000000001", "y"))

    s.send("7")
    s.sign_in("1", "9876500001", "secret1")
    s.until(MENU)
    check("keep contacts after logout", "9000000003" in s.ask("2"))
    check("exit cleanly", s.close() == 0)
    check("write no files", os.listdir(folder) == [])

    s = Session(folder)
    s.sign_in("1", "9876500001", "secret1")
    check("forget accounts on restart", "Wrong phone number" in s.until("2. Back"))
    s.close()

print(f"\n{failures} failed" if failures else "\nAll checks passed")
sys.exit(bool(failures))
