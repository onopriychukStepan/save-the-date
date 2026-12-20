/* =========================================================
   НАСТРОЙКИ
   ========================================================= */
const CONFIG = {
  date: "2027-09-11",   // ⚠️ ЗАГЛУШКА — дата свадьбы, ГГГГ-ММ-ДД

  // Вариант сбора ответов:
  // false — гость вводит только своё имя (рекомендуем)
  // true  — дополнительно поле «имя партнёра»; можно включить ссылкой ...?plus=1
  allowPlusOne: false,

  // URL веб-приложения Google Apps Script (см. apps-script.gs / README.md).
  // Пусто — ответы сохраняются только в браузере гостя (демо).
  endpoint: "",
};

const I18N = {
  en: {
    name1: "Maria",
    name2: "Christian",
    couple: "The newlyweds",
    from: "From",
    to: "To",
    fromCity: "Your city",
    toCity: "Turkey",
    date: "Date",
    note: "Details to follow with the official invitation.",
    firstName: "First name",
    lastName: "Last name",
    partnerName: "Partner’s name",
    optYes: "I’ll be there",
    optMaybe: "Maybe — I’ll confirm with the official invitation",
    optNo: "Sadly, I can’t make it",
    submit: "Check-in",
    errName: "Please enter your first and last name",
    errStatus: "Please choose an answer",
    errSend: "Something went wrong. Please try again.",
    titleYes: "Checked in",
    titleMaybe: "Standby",
    titleNo: "Thank you",
    msgYes: "Your seat is reserved. See you in Turkey!",
    msgMaybe: "We’ve noted you as “maybe”. Final answer with the official invitation.",
    msgNo: "We’ll miss you. Thank you for letting us know.",
    change: "Change answer",
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  },
  ru: {
    name1: "Мария",
    name2: "Кристиан",
    couple: "Молодожёны",
    from: "Откуда",
    to: "Куда",
    fromCity: "Ваш город",
    toCity: "Турция",
    date: "Дата",
    note: "Подробности — в официальном приглашении.",
    firstName: "Имя",
    lastName: "Фамилия",
    partnerName: "Имя партнёра",
    optYes: "Точно буду",
    optMaybe: "Возможно — точно скажу при получении официального приглашения",
    optNo: "К сожалению, не смогу",
    submit: "Check-in",
    errName: "Пожалуйста, укажите имя и фамилию",
    errStatus: "Пожалуйста, выберите ответ",
    errSend: "Не удалось отправить. Попробуйте ещё раз.",
    titleYes: "Checked in",
    titleMaybe: "Standby",
    titleNo: "Спасибо",
    msgYes: "Ваше место забронировано. До встречи в Турции!",
    msgMaybe: "Мы отметили вас как «возможно». Окончательный ответ — с официальным приглашением.",
    msgNo: "Будем скучать. Спасибо, что дали знать.",
    change: "Изменить ответ",
    months: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
  },
};

/* ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const STORE = "std_checkin_v2";
const allowPlus = CONFIG.allowPlusOne || params.get("plus") === "1";

/* ---------- язык: по умолчанию английский ---------- */
let lang = params.get("lang") || localStorage.getItem("std_lang") || "en";
if (!I18N[lang]) lang = "en";

function render() {
  const t = I18N[lang];
  document.documentElement.lang = lang;
  $$("[data-i18n]").forEach((el) => (el.textContent = t[el.dataset.i18n]));
  $$(".lang button").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));
  const d = new Date(CONFIG.date + "T12:00:00");
  $("#dateVal").textContent = lang === "ru"
    ? `${d.getDate()} ${t.months[d.getMonth()]} ${d.getFullYear()}`
    : `${d.getDate()} ${t.months[d.getMonth()]} ${d.getFullYear()}`;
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

/* ---------- видео неба: отдельный ролик для мобильных ---------- */
(function sky() {
  const v = $("#skyVideo");
  const mobile = matchMedia("(max-width: 640px)").matches;
  if (mobile) v.poster = "assets/sky_mobile.webp";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  v.src = mobile ? "assets/sky-mobile.mp4" : "assets/sky.mp4";
  v.play().catch(() => {});
  // iOS в режиме энергосбережения может не запустить автоплей — пробуем при первом касании
  addEventListener("touchstart", () => v.paused && v.play().catch(() => {}), { once: true, passive: true });
})();

/* ---------- плавное появление ---------- */
requestAnimationFrame(() => document.body.classList.add("ready"));

/* ---------- check-in ---------- */
const ci = $("#checkin");
const form = $("#ciForm");
$("#partnerField").hidden = !allowPlus;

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
    form.partner.value = prefill.partner || "";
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
  $("#doneName").textContent = `${rec.firstName} ${rec.lastName}` + (rec.partner ? ` & ${rec.partner}` : "");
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
    partner: allowPlus ? form.partner.value.trim() : "",
    status,
    lang,
    ts: new Date().toISOString(),
  };

  const btn = $("#ciSubmit");
  btn.disabled = true;
  try {
    if (CONFIG.endpoint) {
      // text/plain — чтобы Google Apps Script принял запрос без CORS-preflight
      await fetch(CONFIG.endpoint, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(rec),
      });
    }
    localStorage.setItem(STORE, JSON.stringify(rec));
    showDone(rec);
  } catch {
    err.textContent = t.errSend;
  } finally {
    btn.disabled = false;
  }
});

/* ---------- start ---------- */
render();
if (location.hash === "#checkin") openCheckin(false);
