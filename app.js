/* =========================================================
   НАСТРОЙКИ
   ========================================================= */
const CONFIG = {
  // URL веб-приложения Google Apps Script (см. apps-script.gs / README.md).
  // Пусто = демо: ответ остаётся только в браузере гостя и никуда не уходит.
  endpoint: "https://script.google.com/macros/s/AKfycbyELd5kDzd6wUN19hiQ05Xl5a6TIjr0iaYYgRABZccpSVfe8HG1Wx2UvZ8vyiXAItI8/exec",
};

const I18N = {
  ru: {
    pageTitle: "Save the Date · Маша и Крис",
    wedding: "Свадьба Маши и Криса",
    whenWhere: "18 сентября 2027 · Чешме, Турция",
    passLabel: "Ваш посадочный талон",
    passenger: "Пассажир",
    guest: "Дорогой гость",
    from: "Откуда",
    to: "Куда",
    fromCity: "Ваш город",
    toCity: "Чешме, Турция",
    date: "Дата",
    flight: "Рейс",
    cls: "Класс",
    clsVal: "Гость",
    dateVal: "18 сентября 2027",
    cta: "Подтвердите, что приедете",
    note: "Подробности в официальном приглашении",
    ciTitle: "Регистрация на свадьбу Маши и Криса",
    lastName: "Фамилия",
    firstName: "Имя",
    partner: "Партнёр, если приедете вдвоём (необязательно)",
    answer: "Ваш ответ",
    optYes: "Точно буду",
    optMaybe: "Возможно, скажем точно при получении официального приглашения",
    optNo: "Не смогу",
    errName: "Пожалуйста, укажите фамилию и имя",
    errStatus: "Пожалуйста, выберите ответ",
    errSend: "Не удалось отправить. Попробуйте ещё раз.",
    and: "и",
    titleYes: "Вы зарегистрированы",
    titleMaybe: "Спасибо, записали",
    titleNo: "Спасибо, что сказали",
    msgYes: "До встречи в Чешме! Подробности пришлём в официальном приглашении.",
    msgMaybe: "Ждём точный ответ, когда получите официальное приглашение.",
    msgNo: "Очень жаль, будем скучать.",
    change: "Изменить ответ",
    close: "Закрыть",
  },
  de: {
    pageTitle: "Save the Date · Mascha und Chris",
    wedding: "Hochzeit von Mascha und Chris",
    whenWhere: "18. September 2027 · Çeşme, Türkei",
    passLabel: "Boarding Pass",
    passenger: "Passagier",
    guest: "Liebe Gäste",
    from: "Von",
    to: "Nach",
    fromCity: "Eure Stadt",
    toCity: "Çeşme, Türkei",
    date: "Datum",
    flight: "Flug",
    cls: "Klasse",
    clsVal: "Gast",
    dateVal: "18. September 2027",
    cta: "Sagt uns, ob ihr dabei seid",
    note: "Details folgen mit der offiziellen Einladung",
    ciTitle: "Check-in für die Hochzeit von Mascha und Chris",
    lastName: "Nachname",
    firstName: "Vorname",
    partner: "Begleitung, falls ihr zu zweit kommt (optional)",
    answer: "Eure Antwort",
    optYes: "Auf jeden Fall dabei",
    optMaybe: "Vielleicht, wir sagen nach Erhalt der offiziellen Einladung verbindlich Bescheid",
    optNo: "Leider nicht dabei",
    errName: "Bitte Nachnamen und Vornamen eintragen",
    errStatus: "Bitte eine Antwort auswählen",
    errSend: "Senden fehlgeschlagen. Bitte versucht es noch einmal.",
    and: "und",
    titleYes: "Ihr seid eingecheckt",
    titleMaybe: "Danke, ist notiert",
    titleNo: "Danke fürs Bescheidsagen",
    msgYes: "Wir sehen uns in Çeşme! Details folgen mit der offiziellen Einladung.",
    msgMaybe: "Gebt uns verbindlich Bescheid, sobald ihr die offizielle Einladung habt.",
    msgNo: "Wie schade, ihr werdet uns fehlen.",
    change: "Antwort ändern",
    close: "Schließen",
  },
};

/* ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const STORE = "std_checkin_v3";

/* ---------- язык: ?lang=de → прошлый выбор → язык браузера → русский ---------- */
let lang = [params.get("lang"), localStorage.getItem("std_lang"), (navigator.language || "").slice(0, 2).toLowerCase()]
  .find((l) => l === "ru" || l === "de") || "ru";

function render() {
  const t = I18N[lang];
  document.documentElement.lang = lang;
  document.title = t.pageTitle;
  $$("[data-i18n]").forEach((el) => (el.textContent = t[el.dataset.i18n]));
  $$(".lang button").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));
  $("#closeCheckin").setAttribute("aria-label", t.close);
  $("#ciError").textContent = "";
  const saved = load();
  if (saved && !$("#ciDone").hidden) showDone(saved);
}

$$(".lang button").forEach((b) =>
  b.addEventListener("click", () => {
    lang = b.dataset.lang;
    localStorage.setItem("std_lang", lang);
    render();
  })
);

/* ---------- check-in ---------- */
const ci = $("#checkin");
const form = $("#ciForm");

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; }
}

function openCheckin(push = true) {
  ci.classList.add("open");
  ci.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  if (push && location.hash !== "#checkin") history.pushState(null, "", "#checkin");
  const saved = load();
  saved ? showDone(saved) : showForm();
}
function closeCheckin(fromPop = false) {
  ci.classList.remove("open");
  ci.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  if (!fromPop && location.hash === "#checkin") history.back();
}
$("#openCheckin").addEventListener("click", () => openCheckin());
$("#closeCheckin").addEventListener("click", () => closeCheckin());
ci.addEventListener("click", (e) => e.target.classList.contains("checkin-inner") && closeCheckin());
addEventListener("popstate", () => (location.hash === "#checkin" ? openCheckin(false) : closeCheckin(true)));
addEventListener("keydown", (e) => e.key === "Escape" && ci.classList.contains("open") && closeCheckin());

function showForm(prefill) {
  $("#ciDone").hidden = true;
  form.hidden = false;
  $("#ciError").textContent = "";
  if (prefill) {
    form.firstName.value = prefill.firstName;
    form.lastName.value = prefill.lastName;
    form.partnerLast.value = prefill.partnerLast || "";
    form.partnerFirst.value = prefill.partnerFirst || "";
    const r = form.querySelector(`input[name=status][value=${prefill.status}]`);
    if (r) r.checked = true;
  }
}

function showDone(rec) {
  const t = I18N[lang];
  const key = { yes: "Yes", maybe: "Maybe", no: "No" }[rec.status];
  form.hidden = true;
  $("#ciDone").hidden = false;
  $("#doneTitle").textContent = t["title" + key];
  $("#doneName").textContent = [
    `${rec.firstName} ${rec.lastName}`,
    `${rec.partnerFirst} ${rec.partnerLast}`.trim(),
  ].filter(Boolean).join(` ${t.and}\n`);
  $("#doneMsg").textContent = t["msg" + key];
}

$("#changeAnswer").addEventListener("click", () => showForm(load()));

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = I18N[lang];
  const err = $("#ciError");
  const fn = form.firstName.value.trim();
  const ln = form.lastName.value.trim();
  form.firstName.classList.toggle("invalid", !fn);
  form.lastName.classList.toggle("invalid", !ln);
  if (!fn || !ln) return (err.textContent = t.errName);
  const status = form.querySelector("input[name=status]:checked")?.value;
  if (!status) return (err.textContent = t.errStatus);
  err.textContent = "";

  const prev = load();
  const rec = {
    id: prev?.id || (crypto.randomUUID ? crypto.randomUUID() : Date.now() + Math.random().toString(16).slice(2)),
    lastName: ln,
    firstName: fn,
    partnerLast: form.partnerLast.value.trim(),
    partnerFirst: form.partnerFirst.value.trim(),
    status,
    lang,
    ts: new Date().toISOString(),
  };

  const btn = $("#ciSubmit");
  btn.disabled = true;
  try {
    if (CONFIG.endpoint) {
      // text/plain — чтобы Google Apps Script принял запрос без CORS-preflight
      const res = await fetch(CONFIG.endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(rec),
      });
      // успех показываем, только если таблица подтвердила запись
      if (!(await res.json()).ok) throw new Error("not saved");
    }
    localStorage.setItem(STORE, JSON.stringify(rec));
    showDone(rec);
  } catch {
    err.textContent = I18N[lang].errSend;
  } finally {
    btn.disabled = false;
  }
});

/* ---------- start ---------- */
render();
if (location.hash === "#checkin") openCheckin(false);
