// UI for the Contact Management System. Talks only to `api` (api.js).
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (n) => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const fmtPhone = (p) => `${p.slice(0, 5)} ${p.slice(5)}`;
const label = (g) => g.replace(/_/g, " ");
const tint = (s) => ([...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + 1;
const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* ---------- motion ---------- */
const EASE = "cubic-bezier(.2, .8, .2, 1)"; // same curve as --ease in styles.css
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const play = (el, frames, ms) => (el && !calm.matches ? el.animate(frames, { duration: ms, easing: EASE }).finished : Promise.resolve());

// people linked to one contact card: log in screen and empty detail panel
const GRAPHIC = `<svg class="graphic" viewBox="0 0 240 96" aria-hidden="true">
  <g class="g-lines">${["M98 40 60 22", "M98 56 44 74", "M142 40 180 20", "M142 56 196 72"].map((d, i) => `<path pathLength="1" style="--i:${i}" d="${d}"/>`).join("")}</g>
  <g class="g-card"><rect x="98" y="20" width="44" height="56" rx="8"/><circle cx="120" cy="40" r="7"/><path d="M108 60a12 10 0 0 1 24 0M112 68h16"/></g>
  ${[[48, 18, 12, 1], [34, 78, 10, 6], [192, 16, 10, 5], [208, 76, 12, 2]].map(([x, y, r, t], i) => `<circle class="g-dot" data-t="${t}" style="--i:${i}" cx="${x}" cy="${y}" r="${r}"/>`).join("")}
</svg>`;

const state = { mode: "login", contacts: [], view: "all", q: "", sel: null };

/* ---------- birthdays ---------- */
function bday(c) {
  const [d, m, y] = c.birthday.split(".").map(Number);
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const on = (yr) => new Date(yr, m - 1, Math.min(d, new Date(yr, m, 0).getDate())); // 29 Feb falls on the 28th in other years
  let next = on(today.getFullYear());
  if (next < today) next = on(today.getFullYear() + 1);
  const days = Math.round((next - today) / 864e5);
  return { d, m, y, days, turns: next.getFullYear() - y, age: today.getFullYear() - y - (days > 0 && next.getFullYear() === today.getFullYear() ? 1 : 0) };
}
const inDays = (n) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);

/* ---------- auth ---------- */
const authForm = $("auth-form");
const fields = { phone: "a-phone", password: "a-pass", captcha: "a-cap" };

function setErr(input, msg) {
  const el = $(input), err = $(input + "-err");
  el.setAttribute("aria-invalid", msg ? "true" : "false");
  err.textContent = msg || "";
  if (msg) play(el, { transform: ["none", "translateX(-4px)", "translateX(4px)", "translateX(-2px)", "none"] }, 260);
}
const clearOnInput = (e) => { if (e.target.getAttribute("aria-invalid") === "true") setErr(e.target.id, ""); };
authForm.addEventListener("input", clearOnInput);
function clearAuthErrs() { Object.values(fields).forEach((f) => setErr(f, "")); $("a-form-err").textContent = ""; }

async function newCaptcha() {
  const code = await api.captcha();
  $("a-code").innerHTML = [...code].map((ch, i) => `<span style="--i:${i}">${esc(ch)}</span>`).join("");
  $("a-cap").value = "";
}
function setPeek(show) {
  $("a-pass").type = show ? "text" : "password";
  $("a-peek").setAttribute("aria-pressed", show);
  $("a-peek").setAttribute("aria-label", show ? "Hide password" : "Show password");
}

function setMode(mode) {
  state.mode = mode;
  const login = mode === "login";
  $("tab-login").setAttribute("aria-selected", login);
  $("tab-signup").setAttribute("aria-selected", !login);
  $("tab-login").tabIndex = login ? 0 : -1;
  $("tab-signup").tabIndex = login ? -1 : 0;
  authForm.setAttribute("aria-labelledby", login ? "tab-login" : "tab-signup");
  $("auth-title").textContent = login ? "Log in to your contacts" : "Create your account";
  $("auth-sub").textContent = login ? "Your contacts are private to your phone number" : "One account per phone number. You can add contacts right after.";
  $("a-submit").textContent = login ? "Log in" : "Create account";
  $("a-pass").autocomplete = login ? "current-password" : "new-password";
  $("demo-hint").hidden = !login;
  clearAuthErrs();
}
document.querySelectorAll(".tabs [data-mode]").forEach((b) => b.addEventListener("click", () => {
  if (state.mode === b.dataset.mode) return;
  setMode(b.dataset.mode);
  for (const id of ["auth-title", "auth-sub"]) play($(id), { opacity: [0, 1], transform: ["translateY(4px)", "none"] }, 220);
}));
document.querySelector(".tabs").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const other = $(state.mode === "login" ? "tab-signup" : "tab-login");
  other.click();
  other.focus();
});
$("a-recap").addEventListener("click", (e) => {
  play(e.currentTarget.firstElementChild, { transform: ["rotate(0)", "rotate(180deg)"] }, 360);
  newCaptcha();
});
$("a-peek").addEventListener("click", () => setPeek($("a-pass").type === "password"));
$("a-phone").addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));

let lockTimer;
function lockFor(sec) {
  const btn = $("a-submit"), msg = $("a-form-err");
  clearInterval(lockTimer);
  btn.disabled = true;
  const tick = () => {
    if (sec <= 0) { clearInterval(lockTimer); btn.disabled = false; msg.textContent = ""; return; }
    msg.textContent = `Too many failed attempts. Try again in ${sec--}s`;
  };
  tick();
  lockTimer = setInterval(tick, 1000);
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAuthErrs();
  const phone = $("a-phone").value, password = $("a-pass").value, captcha = $("a-cap").value;
  let bad = false;
  if (!/^\d{10}$/.test(phone)) { setErr("a-phone", "Enter a 10-digit phone number"); bad = true; }
  if (!password) { setErr("a-pass", "Enter your password"); bad = true; }
  else if (/\s/.test(password)) { setErr("a-pass", "Passwords can't contain spaces"); bad = true; }
  if (!captcha) { setErr("a-cap", "Type the code shown on the left"); bad = true; }
  if (bad) return authForm.querySelector("[aria-invalid=true]").focus();

  const btn = $("a-submit");
  btn.disabled = true;
  try {
    await api[state.mode](phone, password, captcha);
    btn.disabled = false;
    enterApp(phone);
  } catch (err) {
    btn.disabled = false;
    if (err.wait) lockFor(err.wait);
    else if (err.field) { setErr(fields[err.field], err.message); $(fields[err.field]).focus(); }
    else $("a-form-err").textContent = err.message;
    newCaptcha(); // every attempt uses up its captcha
  }
});

/* ---------- app ---------- */
async function enterApp(phone) {
  $("auth").hidden = true;
  $("app").hidden = false;
  $("me-phone").textContent = fmtPhone(phone);
  authForm.reset();
  setPeek(false);
  await reload(true);
  $("q").focus();
}

async function logout() {
  await api.logout();
  hideToast(); // its Undo belongs to this account
  Object.assign(state, { contacts: [], view: "all", q: "", sel: null });
  $("q").value = "";
  render(); // clears the contacts from the page too
  $("app").hidden = true;
  $("auth").hidden = false;
  setMode("login");
  newCaptcha();
  $("a-phone").focus();
}
$("logout").addEventListener("click", logout);
$("logout-m").addEventListener("click", logout);

async function reload(enter) {
  state.contacts = await api.list();
  if (state.sel && !state.contacts.some((c) => c.phone === state.sel)) state.sel = null;
  if (state.view.startsWith("g:") && !groups().has(state.view.slice(2))) state.view = "all";
  render(enter);
}

function groups() {
  const m = new Map();
  for (const c of state.contacts) m.set(c.group, (m.get(c.group) || 0) + 1);
  return m;
}

function render(enter) { renderViews(); renderList(enter); renderDetail(); }
const oops = (err) => toast(err.message);

const counts = new Map();
function renderViews() {
  const box = $("views"), from = box.querySelector("[aria-current=true]")?.getBoundingClientRect();
  const changed = (id, n) => { const was = counts.get(id); counts.set(id, n); return was !== undefined && was !== n; };
  const btn = (id, ico, text, n) =>
    `<button data-view="${esc(id)}" aria-current="${state.view === id}">${icon(ico)}<span>${esc(text)}</span><span class="n${changed(id, n) ? " bump" : ""}">${n}</span></button>`;
  const withBday = state.contacts.filter((c) => bday(c).days <= 30).length;
  const gs = [...groups()].sort((a, b) => a[0].localeCompare(b[0]));
  box.innerHTML =
    btn("all", "users", "All contacts", state.contacts.length) +
    btn("bdays", "cake", "Birthdays", withBday) +
    (gs.length ? `<h2>Groups</h2>` + gs.map(([g, n]) => btn("g:" + g, "tag", label(g), n)).join("") : "");
  // slide the highlight over from the view that was open before
  const cur = box.querySelector("[aria-current=true]"), to = cur.getBoundingClientRect();
  const dx = from ? from.left - to.left : 0, dy = from ? from.top - to.top : 0;
  if ((dx || dy) && !calm.matches) cur.animate({ transform: [`translate(${dx}px, ${dy}px)`, "none"] }, { duration: 280, easing: EASE, pseudoElement: "::before" });
}
function goTo(view) {
  state.view = view;
  render(true);
  $("list").scrollTop = 0;
  $("views").querySelector("[aria-current=true]").focus(); // the buttons were rebuilt
}
$("views").addEventListener("click", (e) => {
  const b = e.target.closest("[data-view]");
  if (b) goTo(b.dataset.view);
});

function mark(text, q) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + `<mark>${esc(text.slice(i, i + q.length))}</mark>` + esc(text.slice(i + q.length));
}

function visible() {
  const q = state.q.trim().toLowerCase(), digits = q.replace(/\s/g, "");
  return state.contacts.filter((c) => {
    if (state.view === "bdays" && bday(c).days > 30) return false;
    if (state.view.startsWith("g:") && c.group !== state.view.slice(2)) return false;
    return !q || c.name.toLowerCase().includes(q) || (/^\d+$/.test(digits) && c.phone.includes(digits));
  });
}

function rowHTML(c, extra) {
  const q = state.q.trim(), pq = q.replace(/\s/g, "");
  return `<li><button class="row" data-phone="${c.phone}" aria-current="${state.sel === c.phone}">
    <span class="av" data-t="${tint(c.name)}" aria-hidden="true">${esc(initials(c.name))}</span>
    <span class="who"><span class="nm">${mark(c.name, q)}</span><span class="ph">${/^\d+$/.test(pq) ? mark(c.phone, pq) : fmtPhone(c.phone)}</span></span>
    ${extra}</button></li>`;
}

// enter: rows come in one after another. Only for log in and view changes, so search and selection stay instant
function renderList(enter) {
  const list = $("list"), az = $("az"), rows = visible();
  const inGroup = state.view.startsWith("g:");
  const title = state.view === "all" ? "All contacts" : state.view === "bdays" ? "Birthdays in the next 30 days" : label(state.view.slice(2));
  list.classList.toggle("enter", !!enter);
  $("view-title").innerHTML = `${esc(title)} <small>${rows.length}</small>`;
  renderNotice();

  if (!state.contacts.length) {
    az.innerHTML = "";
    list.innerHTML = `<div class="empty"><h3>No contacts yet</h3><p>Add the people you call most. Name, number, birthday and a group is all it takes.</p>
      <button class="btn primary" data-new>${icon("plus")} New contact</button></div>`;
    return;
  }
  if (!rows.length) {
    az.innerHTML = "";
    list.innerHTML = state.q.trim()
      ? `<div class="empty"><h3>No matches for “${esc(state.q.trim())}”</h3><p>Search works on any part of a name or number</p></div>`
      : `<div class="empty"><h3>No birthdays coming up</h3><p>Nobody in your contacts has a birthday in the next 30 days</p></div>`;
    return;
  }

  if (state.view === "bdays") {
    az.innerHTML = "";
    rows.sort((a, b) => bday(a).days - bday(b).days);
    list.innerHTML = `<ul>${rows.map((c) => {
      const b = bday(c);
      return rowHTML(c, `<span class="when">${b.days === 0 ? "Today" : b.days === 1 ? "Tomorrow" : `${b.d} ${MONTHS[b.m - 1].slice(0, 3)}`}</span>`);
    }).join("")}</ul>`;
    stagger(list);
    return;
  }

  rows.sort((a, b) => a.name.localeCompare(b.name));
  const sections = new Map();
  for (const c of rows) {
    const L = /[a-z]/i.test(c.name[0]) ? c.name[0].toUpperCase() : "#";
    if (!sections.has(L)) sections.set(L, []);
    sections.get(L).push(c);
  }
  list.innerHTML = [...sections].map(([L, cs]) =>
    `<section id="sec-${L}" aria-label="${L}"><h2 aria-hidden="true">${L}</h2><ul>${cs.map((c) => rowHTML(c, inGroup ? "" : `<span class="tag">${esc(label(c.group))}</span>`)).join("")}</ul></section>`
  ).join("");
  az.innerHTML = rows.length > 8
    ? [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((L) => `<button data-l="${L}" ${sections.has(L) ? "" : "disabled"} aria-label="Jump to ${L}">${L}</button>`).join("")
    : "";
  stagger(list);
}
const stagger = (list) => list.querySelectorAll("li").forEach((li, i) => li.style.setProperty("--i", Math.min(i, 12)));

function renderNotice() {
  const soon = state.contacts.map((c) => [c, bday(c)]).filter(([, b]) => b.days <= 7).sort((a, b) => a[1].days - b[1].days);
  const box = $("notice");
  if (state.view !== "all" || state.q.trim() || !soon.length) { box.className = ""; box.innerHTML = ""; return; }
  const [c, b] = soon[0];
  const more = soon.length > 1 ? ` and ${soon.length - 1} more this week` : "";
  box.className = "notice";
  box.innerHTML = `${icon("cake")}<span><b>${esc(c.name)}</b> turns ${b.turns} ${inDays(b.days)}${more}</span><button data-view-bdays>See birthdays</button>`;
}

$("notice").addEventListener("click", (e) => { if (e.target.closest("[data-view-bdays]")) goTo("bdays"); });
$("az").addEventListener("click", (e) => {
  const b = e.target.closest("[data-l]");
  if (b) $("sec-" + b.dataset.l)?.scrollIntoView({ block: "start" });
});
$("list").addEventListener("click", (e) => {
  if (e.target.closest("[data-new]")) return openAdd();
  const r = e.target.closest(".row");
  if (!r) return;
  state.sel = r.dataset.phone;
  renderList();
  renderDetail();
  $("detail").querySelector("h2")?.focus();
});
$("q").addEventListener("input", (e) => { state.q = e.target.value; renderList(); });

/* ---------- detail ---------- */
let shown = null; // contact the panel last showed
function renderDetail() {
  const box = $("detail"), c = state.contacts.find((x) => x.phone === state.sel);
  box.classList.toggle("open", !!c);
  box.classList.toggle("enter", state.sel !== shown);
  shown = state.sel;
  if (!c) {
    box.innerHTML = `<div class="d-empty">${GRAPHIC}<p>Pick a contact to see their number, birthday and group</p></div>`;
    return;
  }
  const b = bday(c);
  const gs = new Set(["Personal", "Professional", ...groups().keys()]);
  const when = b.days === 0 ? `Turns ${b.turns} today` : `Turns ${b.turns} ${inDays(b.days)}`;
  box.innerHTML = `
    <button class="icon-btn back" data-close-detail aria-label="Back to list">${icon("back")}</button>
    <div class="d-head">
      <span class="av xl" data-t="${tint(c.name)}" aria-hidden="true">${esc(initials(c.name))}</span>
      <h2 tabindex="-1">${esc(c.name)}</h2>
      <span class="tag">${esc(label(c.group))}</span>
    </div>
    <div class="d-actions">
      <a href="tel:${c.phone}">${icon("phone")}Call</a>
      <a href="sms:${c.phone}">${icon("message")}Message</a>
      <button data-copy>${icon("copy")}Copy</button>
    </div>
    <dl class="d-list">
      <div>${icon("phone")}<div><dt>Mobile</dt><dd>${fmtPhone(c.phone)}</dd></div></div>
      <div>${icon("cake")}<div><dt>Birthday</dt><dd>${b.d} ${MONTHS[b.m - 1]} ${b.y}<small>${when} · age ${b.age}</small></dd></div></div>
      <div>${icon("tag")}<div><dt><label for="d-grp">Group</label></dt><dd>
        <div class="grp-edit">
          <select id="d-grp">${[...gs].map((g) => `<option value="${esc(g)}" ${g === c.group ? "selected" : ""}>${esc(label(g))}</option>`).join("")}<option value="__new">New group…</option></select>
        </div>
        <div class="grp-edit" id="d-new" hidden>
          <input id="d-new-name" maxlength="49" placeholder="Group name" aria-label="New group name">
          <button class="btn outline" data-save-grp>Save</button>
        </div>
      </dd></div></div>
    </dl>
    <div class="d-foot"><button class="btn danger" data-del>${icon("trash")} Delete contact</button></div>`;
}

async function changeGroup(c, g) {
  g = g.trim().replace(/\s+/g, "_"); // stored as one word, label() shows it with spaces
  if (!g || g === c.group) return;
  try { await api.setGroup(c.phone, g); }
  catch (err) { renderDetail(); return oops(err); }
  await reload();
  toast(`Moved ${c.name} to ${label(g)}`);
}

$("detail").addEventListener("change", (e) => {
  if (e.target.id !== "d-grp") return;
  const c = state.contacts.find((x) => x.phone === state.sel);
  if (e.target.value === "__new") { $("d-new").hidden = false; $("d-new-name").focus(); }
  else changeGroup(c, e.target.value);
});
$("detail").addEventListener("keydown", (e) => {
  if (e.target.id === "d-new-name" && e.key === "Enter") $("detail").querySelector("[data-save-grp]").click();
});
$("detail").addEventListener("click", async (e) => {
  const c = state.contacts.find((x) => x.phone === state.sel);
  if (e.target.closest("[data-close-detail]")) return closeDetail();
  if (!c) return;
  if (e.target.closest("[data-copy]")) {
    try { await navigator.clipboard.writeText(c.phone); toast("Number copied"); }
    catch { toast("Couldn't copy. Select the number instead."); }
  }
  if (e.target.closest("[data-save-grp]")) changeGroup(c, $("d-new-name").value);
  if (e.target.closest("[data-del]")) {
    e.target.closest("[data-del]").disabled = true;
    try { await api.remove(c.phone); }
    catch (err) { renderDetail(); return oops(err); }
    await play(rowOf(c.phone), { opacity: [1, 0], transform: ["none", "translateX(24px)"] }, 180);
    if (state.sel === c.phone) state.sel = null;
    await reload();
    toast(`Deleted ${c.name}`, "Undo", async () => {
      try { await api.add(c); } catch (err) { return oops(err); }
      state.sel = c.phone;
      await reload();
      arrive(c.phone);
    });
  }
});

const rowOf = (phone) => document.querySelector(`.row[data-phone="${phone}"]`);
function arrive(phone) {
  const row = rowOf(phone);
  row?.scrollIntoView({ block: "nearest" });
  row?.classList.add("fresh");
}

function closeDetail() {
  const phone = state.sel;
  state.sel = null;
  renderList();
  renderDetail();
  rowOf(phone)?.focus();
}

/* ---------- toast ---------- */
let toastTimer;
function hideToast() { clearTimeout(toastTimer); $("toast").hidden = true; }
function toast(msg, action, fn) {
  const t = $("toast");
  clearTimeout(toastTimer);
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ""}`;
  t.hidden = false;
  if (action) t.querySelector("button").onclick = () => { hideToast(); fn(); };
  toastTimer = setTimeout(hideToast, action ? 6000 : 2500);
}

/* ---------- new contact ---------- */
const dlg = $("add"), addForm = $("add-form");
function openAdd() {
  addForm.reset();
  ["c-name", "c-phone", "c-custom", "c-bday"].forEach((f) => setErr(f, ""));
  $("c-custom").hidden = true;
  $("c-bday").max = new Date().toLocaleDateString("en-CA");
  $("custom-groups").innerHTML = [...groups().keys()].filter((g) => g !== "Personal" && g !== "Professional").map((g) => `<option value="${esc(label(g))}">`).join("");
  dlg.showModal();
  $("c-name").focus();
}
$("new-btn").addEventListener("click", openAdd);
dlg.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => dlg.close()));
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // backdrop click
addForm.addEventListener("change", (e) => {
  if (e.target.name !== "grp") return;
  const custom = e.target.value === "custom";
  $("c-custom").hidden = !custom;
  setErr("c-custom", "");
  if (custom) $("c-custom").focus();
});
$("c-phone").addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));

addForm.addEventListener("input", clearOnInput);
addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("c-name").value.trim().replace(/\s+/g, " "), phone = $("c-phone").value;
  const grp = addForm.grp.value, custom = $("c-custom").value.trim(), date = $("c-bday").value;
  const dup = state.contacts.find((c) => c.phone === phone);
  const errs = {
    "c-name": !name && "Enter a name",
    "c-phone": !/^\d{10}$/.test(phone) ? "Enter a 10-digit phone number" : dup && `Already saved as ${dup.name}`,
    "c-custom": grp === "custom" && !custom && "Name the group, or pick Personal or Professional",
    "c-bday": !date ? "Add a birthday so we can remind you" : date > $("c-bday").max && "Birthday can't be in the future" || date < "1900-01-01" && "Enter a year from 1900 on",
  };
  Object.entries(errs).forEach(([f, m]) => setErr(f, m));
  const first = Object.keys(errs).find((f) => errs[f]);
  if (first) return $(first).focus();

  const [y, m, d] = date.split("-");
  const c = { name, phone, birthday: `${d}.${m}.${y}`, group: grp === "custom" ? custom.replace(/\s+/g, "_") : grp };
  const btn = addForm.querySelector("[type=submit]");
  btn.disabled = true;
  try { await api.add(c); }
  catch (err) { return setErr("c-phone", err.message); }
  finally { btn.disabled = false; }
  dlg.close();
  state.sel = phone;
  state.q = $("q").value = "";
  if (state.view !== "all" && state.view !== "g:" + c.group) state.view = "all";
  await reload();
  arrive(phone);
  toast(`Saved ${name}`);
});

/* ---------- keyboard ---------- */
document.addEventListener("keydown", (e) => {
  if ($("app").hidden || dlg.open) return;
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (e.key === "/" && !typing) { e.preventDefault(); $("q").focus(); }
  else if (e.key.toLowerCase() === "n" && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openAdd(); }
  else if (e.key === "Escape") {
    if (document.activeElement === $("q") && state.q) { $("q").value = state.q = ""; renderList(); }
    else if (state.sel) closeDetail();
  }
});

$("auth-graphic").innerHTML = GRAPHIC;
newCaptcha();
