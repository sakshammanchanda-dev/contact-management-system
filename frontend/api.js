// Preview stand-in for the C backend: same rules as auth_main.c and contact.c,
// and like them it keeps everything in memory. Closing or reloading the page
// forgets every account and contact; nothing is written to the browser.
const api = (() => {
  const CHARS = "ABCabc123@#"; // genCaptcha() alphabet
  const db = seed();
  // Earlier versions saved accounts in the browser; clear what they left behind.
  try { localStorage.removeItem("cms-preview-v2"); } catch { /* storage blocked: nothing to clear */ }
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 120));
  const fail = (message, field) => Object.assign(new Error(message), { field });

  let code = "", user = null;
  // Lockout mirrors login_loop(): 10 failures -> wait 5s, doubling, max 3600s.
  let fails = 0, lockSec = 5, lockUntil = 0;

  function guard() {
    const left = Math.ceil((lockUntil - Date.now()) / 1000);
    if (left > 0) throw Object.assign(fail(`Too many failed attempts. Try again in ${left}s.`), { wait: left });
  }
  function strike(err) {
    if (++fails >= 10) {
      lockUntil = Date.now() + lockSec * 1000;
      err.wait = lockSec;
      lockSec = Math.min(lockSec * 2, 3600);
      fails = 0;
    }
    throw err;
  }
  function takeCaptcha(input) { const ok = input === code; code = ""; return ok; } // one use per captcha
  function me() { if (!user) throw fail("Your session ended. Log in again."); return db.users[user]; }

  return {
    async captcha() {
      code = Array.from({ length: 5 }, () => CHARS[(Math.random() * CHARS.length) | 0]).join("");
      return wait(code);
    },
    async login(phone, password, captcha) {
      await wait(); guard();
      const capOk = takeCaptcha(captcha);
      const u = db.users[phone];
      if (!u) strike(fail("This number isn't registered. Create an account first.", "phone"));
      if (u.password !== password) strike(fail("Incorrect password", "password"));
      if (!capOk) strike(fail("Captcha doesn't match. Try the new one.", "captcha"));
      fails = 0; user = phone;
      return phone;
    },
    async signup(phone, password, captcha) {
      await wait(); guard();
      const capOk = takeCaptcha(captcha);
      if (db.users[phone]) throw fail("This number already has an account. Log in instead.", "phone");
      if (!capOk) strike(fail("Captcha doesn't match. Try the new one.", "captcha"));
      db.users[phone] = { password, contacts: [] };
      fails = 0; user = phone;
      return phone;
    },
    async list() { return wait(structuredClone(me().contacts)); },
    async add(c) {
      const cs = me().contacts;
      if (cs.some((x) => x.phone === c.phone)) throw fail("You already have a contact with this number", "phone");
      cs.push(c); return wait(c);
    },
    async remove(phone) {
      const cs = me().contacts, i = cs.findIndex((c) => c.phone === phone);
      if (i < 0) throw fail("Contact not found");
      cs.splice(i, 1); return wait();
    },
    async setGroup(phone, group) {
      const c = me().contacts.find((c) => c.phone === phone);
      if (!c) throw fail("Contact not found");
      c.group = group; return wait();
    },
    async logout() { user = null; return wait(); },
  };

  function seed() {
    // A demo account so the preview has something to show.
    const soon = (days, year) => {
      const d = new Date(); d.setDate(d.getDate() + days);
      return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${year}`;
    };
    // Random contacts, new ones every time the page loads.
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const int = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
    const FIRST = ["Aarav", "Aditya", "Ananya", "Arjun", "Diya", "Ishaan", "Kabir", "Kavya", "Meera", "Neha", "Nikhil", "Pooja", "Priya", "Rahul", "Riya", "Rohan", "Saanvi", "Sahil", "Sneha", "Tanvi", "Varun", "Vihaan", "Yash", "Zoya", "Harsh", "Ira", "Manav", "Naina", "Om", "Tara"];
    const LAST = ["Sharma", "Verma", "Iyer", "Mehta", "Nair", "Gupta", "Kapoor", "Rao", "Kulkarni", "Malhotra", "Patel", "Desai", "Joshi", "Bansal", "Reddy", "Singh", "Chopra", "Bose", "Pillai", "Saxena"];
    const GROUPS = ["Personal", "Professional", "Family", "College_Friends", "Gym", "Neighbours"];
    const names = new Set(), phones = new Set(["9876543210"]), contacts = [];
    while (contacts.length < 60) {
      const name = `${pick(FIRST)} ${pick(LAST)}`;
      const phone = `${int(6, 9)}${String(int(0, 999999999)).padStart(9, "0")}`; // 10 digits, Indian mobile prefix
      if (names.has(name) || phones.has(phone)) continue;
      names.add(name); phones.add(phone);
      const birthday = contacts.length < 3 ? soon(int(1, 6), int(1970, 2008)) // a few birthdays in the coming week
        : `${String(int(1, 28)).padStart(2, "0")}.${String(int(1, 12)).padStart(2, "0")}.${int(1965, 2008)}`;
      contacts.push({ name, phone, birthday, group: pick(GROUPS) });
    }
    console.assert(contacts.every((c) => /^\d{10}$/.test(c.phone)) && phones.size === 61, "seed: bad or duplicate phone");
    return { users: { "9876543210": { password: "demo123", contacts } } };
  }
})();
