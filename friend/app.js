// Promise U for friends (web approval, D-162; look D-164 = same dark style as the app).
// A friend without the Android app signs in with an email code and answers the group's requests here.
// All rules stay on the server (24-hour rule, same-phone rule, 30-minute expiry, Android browser approvals blocked).
// The page only calls the same RPCs as the app. Everything user-written is shown with textContent (no innerHTML).
"use strict";

// Review 3: never run inside someone else's frame (clickjacking). GitHub Pages can't send frame-ancestors.
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error("framed"); }

const SUPABASE_URL = "https://gehmlmbzzdxesswlshbv.supabase.co";
const SUPABASE_KEY = "sb_publishable_Dg7jTakF5SVp1vCqc5BIzA_Xf30bcSw"; // public key, same as the app
const TERMS_VERSION = "2026-12-22"; // terms.html 시행일·lib/config/app_config.dart termsVersion 과 같게
const PLAY_URL = "https://play.google.com/store/apps/details?id=com.haeyochekchek.promiseu";
const REFRESH_MS = 15000;
const HOLD_MS = 1500;   // same as the app's hold-to-approve
const RESEND_S = 60;

const APP_NAMES = {
  "com.zhiliaoapp.musically": "TikTok", "com.zhiliaoapp.musically.go": "TikTok Lite", "com.ss.android.ugc.trill": "TikTok",
  "com.google.android.youtube": "YouTube", "com.instagram.android": "Instagram", "com.instagram.lite": "Instagram Lite",
  "com.facebook.katana": "Facebook", "com.facebook.lite": "Facebook Lite", "com.snapchat.android": "Snapchat",
  "com.twitter.android": "X", "com.reddit.frontpage": "Reddit", "com.instagram.barcelona": "Threads",
  "com.roblox.client": "Roblox", "com.scopely.monopolygo": "MONOPOLY GO!", "com.dreamgames.royalmatch": "Royal Match",
  "com.king.candycrushsaga": "Candy Crush Saga", "com.block.juggle": "Block Blast!", "com.supercell.clashroyale": "Clash Royale",
  "com.einnovation.temu": "Temu", "com.zzkko": "SHEIN", "com.amazon.mShop.android.shopping": "Amazon Shopping",
  "com.tinder": "Tinder", "co.hinge.app": "Hinge", "com.bumble.app": "Bumble", "com.netflix.mediaclient": "Netflix",
  "tv.twitch.android.app": "Twitch", "com.discord": "Discord",
};
// 목록에 없는 앱은 패키지 이름(com.xxx) 대신 「an app」
const appName = (p) => APP_NAMES[p] || "an app";

// 045 차단 카테고리 칩 이름 (앱 l10n chipName* 와 같게)
const CHIP_NAMES = { BETTING: "Betting", GAMES: "Games", SOCIAL: "Social", VIDEO: "Video", BROWSERS: "Other browsers" };

const DEVICE_LABEL = {
  APP: "in the app", WEB_IPHONE: "on iPhone", WEB_IPAD: "on iPad", WEB_ANDROID: "on Android web",
  WEB_MAC: "on Mac", WEB_WINDOWS: "on Windows", WEB_OTHER: "on the web",
};

const ua = navigator.userAgent || "";
const IS_ANDROID = /android/i.test(ua);
const IS_IOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
const STANDALONE = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const SHOW_A2HS = IS_IOS && !STANDALONE;

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "pu-friend-auth" },
});

// Link from the app: ?code=INVITE&from=Name (name is for display only, never sent anywhere)
const params = new URLSearchParams(location.search);
const deepLink = { open: params.get("open"), id: params.get("id"), code: params.get("code") };
let linkNoticeShown = false;
if (deepLink.code) {
  sessionStorage.setItem("pu-invite", deepLink.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8));
  const from = (params.get("from") || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
  if (from) localStorage.setItem("pu-from", from); else localStorage.removeItem("pu-from");
}
if (deepLink.code || params.has("from")) history.replaceState(null, "", location.pathname + (deepLink.open ? `?open=${encodeURIComponent(deepLink.open)}${deepLink.id ? "&id=" + encodeURIComponent(deepLink.id) : ""}` : ""));

const $view = document.getElementById("view");
const $top = document.getElementById("top");

// ---------- tiny DOM helpers ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "text") el.textContent = v;
    else if (k === "width") el.style.width = v; // CSSOM (allowed by the CSP), never a style attribute
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
const ICONS = {
  back: ["M19 12H5", "M12 19l-7-7 7-7"],
  gear: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"],
  mail: ["M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M22 6l-10 7L2 6"],
  share: ["M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8", "M16 6l-4-4-4 4", "M12 2v13"],
  shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"],
  check: ["M20 6L9 17l-5-5"],
  x: ["M18 6L6 18", "M6 6l12 12"],
  heart: ["M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"],
  phone: ["M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z", "M12 18h.01"],
};
function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "i"); s.setAttribute("aria-hidden", "true");
  for (const d of ICONS[name]) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }
  return s;
}
// 자동 새로고침(keepY)일 땐 보던 자리 그대로, 화면을 옮길 땐 맨 위로(최종 리뷰 1번)
let keepY = null;
function show(...nodes) { $view.replaceChildren(...nodes.filter((n) => n != null && n !== false)); window.scrollTo(0, keepY ?? 0); }
function setTop({ back, title = "Promise U", logo = true, gear = false } = {}) {
  $top.replaceChildren(...[
    back ? h("button", { class: "icon back", "aria-label": "Back", onclick: back }, icon("back")) : null,
    !back && logo ? h("img", { class: "logo", src: "icon.png", alt: "" }) : null,
    title ? h("span", { text: title }) : null,
    h("span", { class: "sp" }),
    gear ? h("button", { class: "icon gear", "aria-label": "Settings", onclick: viewSettings }, icon("gear")) : null,
  ].filter(Boolean));
}
const links = () => h("div", { class: "links" },
  h("a", { href: "../terms.html", text: "Terms" }), " · ", h("a", { href: "../privacy.html", text: "Privacy" }), " · ",
  h("a", { href: "mailto:promiseu.help@chekcheki.kr", text: "Contact" }));
const initial = (s) => (Array.from(String(s || "?").trim())[0] || "?").toUpperCase();
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const time12 = (d) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dayText = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : (d || "");
};
function whenText(d) {
  const t = new Date(d), now = new Date();
  const days = Math.round((new Date(now.toDateString()) - new Date(t.toDateString())) / 86400000);
  if (days === 0) return `Today ${time12(t)}`;
  if (days === 1) return `Yesterday ${time12(t)}`;
  return `${t.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time12(t)}`;
}
const minutesLeft = (until) => Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 60000));
const errBox = (text) => h("div", { class: "err", role: "alert", text });

function errorText(e) {
  const m = String((e && (e.message || e.error_description)) || e || "");
  if (/use_app/.test(m)) return "On Android, please answer in the Promise U app. You can still choose Not now or Keep locked here.";
  if (/too_new/.test(m)) return "You can approve 24 hours after joining the group. You can still choose Not now or Keep locked.";
  if (/same_phone/.test(m)) return "This account was used on the same phone as the person asking, so it can't approve. You can still choose Not now or Keep locked.";
  if (/already decided|not allowed/.test(m)) return "This request was already answered or is no longer open.";
  if (/expired|otp_expired/i.test(m)) return "This code has expired. Please request a new one.";
  if (/invalid.*(otp|token)|token.*invalid/i.test(m)) return "That code doesn't match. Please check it and try again.";
  if (/rate limit|too many/i.test(m)) return "Too many attempts. Please wait a minute and try again.";
  if (/network|fetch/i.test(m)) return "We couldn't reach Promise U. Please check your connection and try again.";
  return "Something went wrong. Please try again.";
}

async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args || {});
  if (error) throw error;
  return data;
}

// ---------- state ----------
let me = null;      // auth user
let state = null;   // web_friend_state()
let timer = null;
let busy = false;
const notes = new Map(); // 요청별로 쓰던 메모(자동 새로고침 뒤 다시 채움)
let holding = false;
let autoJoinTried = false;
const results = new Map(); // key -> {kind:"ok"|"no"|"bad"|"err", t, d, at}

const fromName = () => localStorage.getItem("pu-from") || "";
const others = () => (state && state.members || []).filter((m) => !m.is_me).map((m) => m.nickname || "A friend");
/** "Alex" / "Alex and Blake" / "Alex, Blake and Casey"; falls back to the inviter's name from the link. */
function groupNames(fallback) {
  const o = others();
  if (!o.length) return fromName() || fallback;
  return o.length === 1 ? o[0] : `${o.slice(0, -1).join(", ")} and ${o[o.length - 1]}`;
}
// 「Alex and Will asks」 막기: 친구가 둘 이상이면 ask (실서버 시험 12/15)
const asksVerb = () => (others().length > 1 ? "ask" : "asks");

// ---------- 1. sign in ----------
function viewSignIn(prefill) {
  stopTimer();
  setTop({});
  const invite = sessionStorage.getItem("pu-invite");
  const from = invite ? fromName() : "";
  const email = h("input", { class: "field", type: "email", autocomplete: "email", inputmode: "email", placeholder: "you@example.com", "aria-label": "Your email", value: prefill || "" });
  const agree = h("input", { type: "checkbox" });
  agree.checked = sessionStorage.getItem("pu-agree") === TERMS_VERSION;
  const msg = h("div");
  const btn = h("button", { class: "btn", text: "Email me a code" });
  const send = async () => {
    const v = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg.replaceChildren(errBox("Please enter a valid email address.")); return; }
    // 나이·약관 확인이 먼저(메일 주소를 받기 전) — 최종 리뷰 웹 2번
    if (!agree.checked) { msg.replaceChildren(errBox("Please confirm you are 13 or older and agree to the terms.")); return; }
    sessionStorage.setItem("pu-agree", TERMS_VERSION);
    btn.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email: v, options: { shouldCreateUser: true } });
    btn.disabled = false;
    if (error) { msg.replaceChildren(errBox(errorText(error))); return; }
    viewCode(v);
  };
  btn.onclick = send;
  email.addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
  show(
    h("div", { class: "card" },
      invite ? h("div", { class: "meta" }, h("span", { class: "av", text: initial(from || "?") }),
        h("span", {}, from ? h("b", { text: from }) : "A friend", " invited you")) : null,
      h("h1", { class: "sm", text: `Help ${from || "a friend"} keep a promise` }),
      h("p", { class: "sub s", text: `When ${from || "a friend"} asks for a few minutes on a locked app, you can unlock it or keep it locked here.` }),
      h("div", { class: "meta mt14" }, ...["Free", "·", "No app needed", invite ? "·" : null, invite ? `Group ${invite}` : null]
        .filter(Boolean).map((t) => h("span", { text: t })))),
    h("label", { class: "lbl", text: "Your email" }), email,
    h("p", { class: "hint", text: "We'll send a 6-digit code. No password." }),
    agreeLabel(agree),
    msg,
    h("div", { class: "bottom" }, btn, links()),
  );
}

// ---------- 2. code ----------
function viewCode(email) {
  setTop({ back: () => viewSignIn(email), logo: false, title: "" });
  const code = h("input", { class: "field codewide", type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", placeholder: "••••••", "aria-label": "6-digit code" });
  const msg = h("div");
  const btn = h("button", { class: "btn", text: "Continue", disabled: true });
  const resend = h("button", { class: "textbtn", disabled: true });
  let left = RESEND_S, tick = null;
  const runCountdown = () => {
    left = RESEND_S; resend.disabled = true; clearInterval(tick);
    const draw = () => { resend.textContent = left > 0 ? `Resend code in 0:${String(left).padStart(2, "0")}` : "Resend code"; resend.disabled = left > 0; };
    draw();
    tick = setInterval(() => { left -= 1; draw(); if (left <= 0 || !resend.isConnected) clearInterval(tick); }, 1000);
  };
  resend.onclick = async () => {
    resend.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    msg.replaceChildren(error ? errBox(errorText(error)) : h("p", { class: "hint c", text: "We sent a new code." }));
    runCountdown();
  };
  const verify = async () => {
    const v = code.value.replace(/\D/g, "");
    if (v.length !== 6 || busy) return;
    busy = true; btn.disabled = true;
    const { error } = await sb.auth.verifyOtp({ email, token: v, type: "email" });
    busy = false;
    if (error) { btn.disabled = false; msg.replaceChildren(errBox(errorText(error))); return; }
    clearInterval(tick);
    await boot();
  };
  btn.onclick = verify;
  code.addEventListener("input", () => {
    const v = code.value.replace(/\D/g, "").slice(0, 6);
    if (code.value !== v) code.value = v;
    btn.disabled = v.length !== 6;
    if (v.length === 6) verify();
  });
  show(
    h("h1", { text: "Check your email" }),
    h("p", { class: "sub", text: "Enter the 6-digit code we sent to" }),
    h("div", { class: "emailchip" }, h("span", { text: email }), h("button", { text: "Change", onclick: () => viewSignIn(email) })),
    code,
    h("p", { class: "hint c", text: IS_IOS ? "Tip: tap the code above your keyboard to fill it in." : "It may take a minute, and it may land in spam." }),
    msg,
    h("div", { class: "bottom" }, btn, h("div", { class: "links" }, resend)),
  );
  runCountdown();
  code.focus();
}

function agreeLabel(box) {
  return h("label", { class: "check" }, box, h("span", {},
    "I am 13 or older, and I agree to the ", h("a", { href: "../terms.html", target: "_blank", rel: "noopener", text: "Terms of Use" }),
    " and ", h("a", { href: "../privacy.html", target: "_blank", rel: "noopener", text: "Privacy Policy" }), "."));
}

// ---------- first-time setup ----------
function viewSetup() {
  stopTimer();
  setTop({});
  const from = fromName();
  const name = h("input", { class: "field", type: "text", maxlength: "20", autocomplete: "nickname", placeholder: "How your friends know you", "aria-label": "Your name", value: state.nickname || "" });
  const agree = h("input", { type: "checkbox" });
  // 이 탭에서 코드를 받을 때 이미 확인함 → 다시 묻지 않음
  const agreed = sessionStorage.getItem("pu-agree") === TERMS_VERSION;
  agree.checked = agreed;
  const msg = h("div");
  const btn = h("button", { class: "btn", text: "Continue" });
  btn.onclick = async () => {
    const n = name.value.trim();
    if (!state.nickname && (n.length < 2 || n.length > 20)) { msg.replaceChildren(errBox("Please use 2 to 20 characters for your name.")); return; }
    if (!agree.checked) { msg.replaceChildren(errBox("Please confirm to continue.")); return; }
    btn.disabled = true;
    try { state = await rpc("start_web_friend", { nick: n, terms_version: TERMS_VERSION }); await render(); }
    catch (e) { msg.replaceChildren(errBox(errorText(e))); btn.disabled = false; }
  };
  const group = from ? from + "'s" : "your friend's";
  show(
    h("h1", { text: "Welcome" }),
    h("p", { class: "sub", text: agreed ? `Choose a name before you join ${group} group.` : `Just two things before you join ${group} group.` }),
    state.nickname ? null : h("label", { class: "lbl", text: "Your name" }), state.nickname ? null : name,
    state.nickname ? null : h("p", { class: "hint", text: "Your group sees this name." }),
    agreed ? null : agreeLabel(agree),
    msg,
    h("div", { class: "bottom" }, btn, h("div", { class: "links" },
      h("button", { class: "textbtn", text: "Sign out", onclick: async () => { await sb.auth.signOut(); location.replace("./"); } }),
      h("button", { class: "textbtn", text: "Delete account", onclick: () => confirmDelete(viewSetup) }))),
  );
}

// ---------- join ----------
const JOIN_ERRORS = {
  invalid: "That invite code doesn't match a group. Please check it with your friend.",
  too_many: "Too many tries. Please wait a while and try again.",
  full: "This group is full.",
  needs_together: "This group needs an active Together plan before a friend can join. Please ask your friend to check the app.",
  cooldown: "You left a group recently. You can join a group again 24 hours after leaving.",
};
async function joinWith(v) {
  const r = await rpc("join_group", { code: v });
  if (JOIN_ERRORS[r]) throw new Error("join:" + r);
  sessionStorage.removeItem("pu-invite");
}
function viewJoin(errorMsg) {
  stopTimer();
  setTop({ gear: true });
  const saved = sessionStorage.getItem("pu-invite") || "";
  // Came from an invite link: join right away (the person already chose to help on the first screen)
  if (saved.length === 8 && !autoJoinTried && !errorMsg) {
    autoJoinTried = true;
    show(h("p", { class: "hint", text: "Joining…" }));
    joinWith(saved).then(() => refresh(), (e) => viewJoin(joinErrorText(e)));
    return;
  }
  const code = h("input", { class: "field invite", type: "text", autocapitalize: "characters", autocomplete: "off", placeholder: "ABCD1234", "aria-label": "Invite code", value: saved });
  // 앱은 「ABCD-EFGH」로 복사함 → 길이 제한 대신 기호를 빼고 8자로(최종 리뷰 웹 4번)
  code.addEventListener("input", () => {
    const v = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    if (code.value !== v) code.value = v;
  });
  const msg = h("div", {}, errorMsg ? errBox(errorMsg) : null);
  const btn = h("button", { class: "btn", text: "Join group" });
  btn.onclick = async () => {
    const v = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (v.length !== 8) { msg.replaceChildren(errBox("Invite codes have 8 letters and numbers.")); return; }
    btn.disabled = true;
    try { await joinWith(v); await refresh(); }
    catch (e) { msg.replaceChildren(errBox(joinErrorText(e))); btn.disabled = false; }
  };
  show(
    h("h1", { text: "Join your friend's group" }),
    h("p", { class: "sub", text: "Enter the 8-character invite code your friend shared with you." }),
    h("label", { class: "lbl", text: "Invite code" }), code, msg,
    h("div", { class: "bottom" }, btn),
  );
}
function joinErrorText(e) {
  const m = /^join:(\w+)$/.exec(String(e && e.message || ""));
  return m ? JOIN_ERRORS[m[1]] : errorText(e);
}

// ---------- 3. waiting (join sent, or accepted but inside the first 24 hours) ----------
function a2hsRow() {
  if (!SHOW_A2HS) return null;
  const how = h("div", { class: "howto hidden", text: "In Safari, tap Share, then Add to Home Screen. Requests open in one tap and you stay signed in." });
  const row = h("button", { class: "mini", "aria-expanded": "false" }, h("span", { class: "ico" }, icon("share")), h("span", { text: "Add to Home Screen" }), h("span", { class: "go", text: "›" }));
  row.onclick = () => { const open = how.classList.toggle("hidden"); row.setAttribute("aria-expanded", String(!open)); };
  return h("div", {}, row, how);
}
function stepper(done) {
  const dot = (i) => h("div", { class: "s " + (i < done ? "d" : i === done ? "" : "o") }, i < done ? icon("check") : null);
  const line = (i) => h("div", { class: "l" + (i < done ? "" : " o") });
  return h("div", {}, h("div", { class: "steps", "aria-hidden": "true" }, dot(0), line(1), dot(1), line(2), dot(2)),
    h("div", { class: "slab" }, h("span", { text: "Joined" }), h("span", { text: "Accepted" }), h("span", { text: "Ready" })),
    h("p", { class: "hidden", text: done >= 2 ? "Step 2 of 3: accepted." : "Step 1 of 3: joined." }));
}
function viewWaiting(accepted) {
  setTop({ gear: true });
  const friend = groupNames("");
  const mailRow = state.mail_requests
    ? h("div", { class: "mini" }, h("span", { class: "ico" }, icon("mail")), h("span", { text: accepted ? `We'll email you when ${friend || "a friend"} ${friend ? asksVerb() : "asks"}.` : "We'll email you when it's your turn." }))
    : h("button", { class: "mini", onclick: viewSettings }, h("span", { class: "ico" }, icon("mail")), h("span", { text: "Turn on email to know when a friend needs your answer." }), h("span", { class: "go", text: "›" }));
  show(
    h("div", { class: "c mt30" }, h("span", { class: "chip" }, friend ? h("span", { class: "av", text: initial(friend) }) : null, friend ? `Group with ${friend}` : "Join request sent")),
    h("h1", { class: "c mt14", text: accepted ? "Almost ready" : `Waiting for ${friend || "your friend"}` }),
    stepper(accepted ? 2 : 1),
    h("p", { class: "sub c mt22" }, ...(accepted
      ? ["You can approve 24 hours after joining.", h("br"), "You can still choose Not now or Keep locked."]
      : [`${friend || "Your friend"} accepts you in the app.`, h("br"), "You can approve 24 hours after that."])),
    h("div", { class: "mt26" }, mailRow, a2hsRow()),
  );
}

// ---------- 4/5. requests ----------
async function loadPending() {
  const since = new Date(Date.now() - 30 * 60000).toISOString();
  const [u, c, chip, cheat, goal, rem, hist, prof] = await Promise.all([
    sb.from("unlock_requests").select("id, requester_id, target_package, duration_minutes, reason, requested_at")
      .eq("status", "PENDING").neq("requester_id", me.id).gt("requested_at", since).order("requested_at"),
    sb.from("change_requests").select("id, requester_id, kind, value, reason, requested_at")
      .eq("status", "PENDING").neq("requester_id", me.id).gt("requested_at", since).order("requested_at"),
    loadChipRequests(since),
    rpc("get_cheat_days").catch(() => null),
    loadGoal().catch(() => null),
    rpc("get_pending_removals").catch(() => []),
    rpc("get_request_history", { days: 7 }).catch(() => []),
    rpc("group_member_profiles").catch(() => []),
  ]);
  if (u.error) throw u.error;
  if (c.error) throw c.error;
  return {
    unlock: u.data || [], change: c.data || [], chip,
    cheat: ((cheat && cheat.asks) || []).filter((a) => a.my_vote == null),
    goal: goal && goal.status === "PROPOSED" && goal.proposed_by !== me.id && !(goal.votes || []).some((v) => v.user_id === me.id) ? goal : null,
    // 059: 「못 지키면」 약속의 취소 제안 (참여자 모두 동의해야 취소)
    goalCancel: goal && goal.status === "ACTIVE" && goal.penalty && goal.cancel && goal.participant && !(goal.cancel.agreed || []).includes(me.id) ? goal : null,
    removals: (rem || []).filter((r) => r.can_respond && !(r.declined_by || []).includes(me.id)),
    history: (hist || []).slice(0, 8),
    status: groupStatus(prof),
  };
}

// 059: ver 2 = 「못 지키면」을 아는 화면. 059 전 서버에는 인자가 없음(PGRST202) → 인자 없이
async function loadGoal() {
  try { return await rpc("get_group_goal", { ver: 2 }); }
  catch (e) { if (e.code !== "PGRST202") throw e; return rpc("get_group_goal"); }
}

// 045 칩 끄기·칩 속 앱 빼기 요청. 045 전 서버엔 표가 없음 → 빈 목록(다른 요청은 그대로 보임)
async function loadChipRequests(since) {
  const { data, error, status } = await sb.from("category_requests").select("id, requester_id, kind, category, package, reason, requested_at")
    .eq("status", "PENDING").neq("requester_id", me.id).gt("requested_at", since).order("requested_at");
  // 표가 없는 서버(045 전)만 빈 목록. 그 밖 오류는 다른 요청 조회처럼 알림(「요청 없음」으로 보이지 않게)
  if (error) { if (status === 404 || error.code === "PGRST205" || error.code === "42P01") return []; throw error; }
  if ((data || []).some((r) => r.package && !APP_NAMES[r.package])) {
    // 053 함수: 승인할 수 있는 요청의 (요청 id, 앱 이름)만. 053 전이면 패키지 이름을 보여 줌(앱의 승인 카드와 같음)
    const names = await sb.rpc("category_request_app_names");
    for (const n of names.data || []) chipAppNames.set(n.id, n.name);
  }
  return data || [];
}
const chipAppNames = new Map(); // 요청 id → 앱 이름
const chipAppName = (c) => APP_NAMES[c.package] || chipAppNames.get(c.id) || c.package;

// 041(D-171·D-172): 지금 보호가 꺼진 친구·앱이 지워진 듯한 친구·가입 7일 안 계정은 알림 설정과 상관없이 보여 줌.
// 같은 그룹 ACTIVE 멤버만(들어오기 신청 중인 사람 빼기). 041 전 서버엔 칸이 없어 아무것도 안 보임
function groupStatus(rows) {
  const active = new Set((state.members || []).filter((m) => !m.is_me).map((m) => m.id));
  return (Array.isArray(rows) ? rows : [])
    .filter((m) => m && m.id !== me.id && active.has(m.id) && (m.app_removed || m.protection_off_since || m.new_account))
    .map((m) => {
      let off = null;
      if (m.app_removed) off = "Promise U may have been removed";
      else if (m.protection_off_since) {
        const mins = Math.max(1, Math.floor((Date.now() - new Date(m.protection_off_since).getTime()) / 60000));
        off = mins < 60 ? `Protection off for ${mins} min` : `Protection off for ${Math.floor(mins / 60)} h`;
      }
      return { name: nick(m.id), off, fresh: !!m.new_account };
    });
}

function groupStatusCard(list) {
  if (!list.length) return null;
  return h("div", {}, h("div", { class: "sec", text: "Your group" }), h("div", { class: "card list" }, ...list.map((x) =>
    h("div", { class: "row" },
      h("span", { class: "av", text: initial(x.name) }),
      h("div", { class: "m" }, x.name, x.off ? h("small", { class: "bad", text: x.off }) : null),
      x.fresh ? h("span", { class: "pill n", text: "New account" }) : null))));
}

function nick(id) {
  const m = (state.members || []).find((x) => x.id === id);
  return (m && m.nickname) || "A friend";
}

/** 035 잠금 시간 값 「시작분,끝분,요일비트(bit0=일)」 또는 「ALWAYS」 → 「10 PM–7 AM · Weekdays」 (앱 lock_hours_text.dart 와 같게) */
function lockHoursText(code) {
  if (code === "ALWAYS") return "all day, every day";
  const p = /^\d{1,4},\d{1,4},\d{1,4}$/.test(String(code || "")) ? String(code).split(",").map(Number) : [];
  if (p.length !== 3 || p[0] >= 1440 || p[1] >= 1440 || p[0] % 5 || p[1] % 5 || p[2] < 1 || p[2] > 127) return "a new time";
  const t = (m) => { const hr = Math.floor(m / 60), mm = m % 60; return `${hr % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${hr < 12 ? "AM" : "PM"}`; };
  const hours = p[0] === p[1] ? (p[0] === 0 ? "all day" : `24 hours from ${t(p[0])}`) : `${t(p[0])}–${t(p[1])}`;
  if (p[2] === 127) return hours;
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = p[2] === 0x3e ? "Weekdays" : p[2] === 0x41 ? "Weekends" : names.filter((_, d) => p[2] & (1 << d)).join(", ");
  return `${hours} · ${days}`;
}

function changeText(kind, value) {
  if (kind === "RAISE_DAILY_LIMIT") return `raise the daily limit to ${value}`;
  if (kind === "MOVE_TO_SOLO") return `move ${appName(value)} to their Just me list`;
  if (kind === "UNBLOCK_SITE") return `unblock the ${appName(value)} website`;
  if (kind === "CHANGE_SCHEDULE") return `change their Together lock hours to ${lockHoursText(value)}`;
  return `unblock ${appName(value)}`;
}

/** Press and hold to approve (same 1.5 s gesture as the app). A tap alone does nothing. */
function holdButton(label, onDone) {
  const fill = h("i");
  const btn = h("button", { class: "hold", type: "button", "aria-label": `${label}. Press and hold.` }, fill, h("span", { text: label }));
  let start = 0, raf = 0, done = false;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; holding = false; if (!done) fill.style.width = "0%"; };
  const tick = (t) => {
    const p = Math.min(1, (t - start) / HOLD_MS);
    fill.style.width = `${p * 100}%`;
    if (p < 1) { raf = requestAnimationFrame(tick); return; }
    done = true; stop();
    if (navigator.vibrate) navigator.vibrate(15);
    onDone();
  };
  const begin = (e) => {
    if (btn.disabled || raf || done || busy) return;
    e.preventDefault(); holding = true; start = performance.now(); raf = requestAnimationFrame(tick);
  };
  btn.addEventListener("pointerdown", (e) => { if (e.button === 0) { try { btn.setPointerCapture(e.pointerId); } catch (_) {} begin(e); } });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) btn.addEventListener(ev, stop);
  btn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) begin(e); });
  btn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") stop(); });
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("click", (e) => e.preventDefault());
  return btn;
}

/** One request. approve()/decline() resolve to {kind, t, d} for the result card.
 *  Button words follow the app (D-168): time requests = Hold to unlock / Keep locked, others = Not now. */
function requestBlock(r) {
  const block = h("div", { class: "req" + (deepLink.id && r.key.endsWith(":" + deepLink.id) ? " hl" : "") });
  block.dataset.key = r.key;
  const done = results.get(r.key);
  const run = async (fn) => {
    if (busy) return;
    busy = true; block.querySelectorAll("button, input").forEach((b) => (b.disabled = true));
    try { results.set(r.key, { ...(await fn()), at: Date.now() }); }
    catch (e) { results.set(r.key, { kind: "err", t: r.title, d: errorText(e), at: Date.now() }); }
    busy = false;
    await refresh();
  };
  const canApprove = !IS_ANDROID && state.can_approve;
  const rq = h("div", { class: "rq" },
    r.reason ? h("div", { class: "reason", text: `“${r.reason}”` }) : null,
    r.note || null,
    r.vote ? h("p", { class: "vote", text: r.vote }) : null);
  if (r.until) {
    const left = minutesLeft(r.until);
    const pct = Math.max(0, Math.min(100, (left / (r.total || 30)) * 100));
    rq.append(h("div", { class: "trow" }, h("span", { text: "Answer before it expires" }), h("b", { text: left > 0 ? `${left} min left` : "Expiring now" })),
      h("div", { class: "bar" }, h("i", { width: `${pct}%` })));
  }
  block.append(...[
    h("div", { class: "appic", "aria-hidden": "true" }, r.tile, h("span", { class: "av", text: initial(r.who) })),
    h("h1", { class: "c mt14", text: r.title }),
    h("p", { class: "sub s c", text: r.sub }),
    rq.childElementCount ? rq : null,
    done && done.kind === "err" ? errBox(done.d) : null,
    canApprove ? holdButton(r.holdLabel, () => run(r.approve)) : null,
    h("button", { class: "btn ghost", text: r.declineLabel || "Not now", onclick: () => run(r.decline) }),
    h("p", { class: "hint c", text: canApprove ? (r.holdHint || "Hold for 1.5 seconds to approve.")
      : IS_ANDROID ? "On Android, approve in the Promise U app."
      : `You can approve 24 hours after joining the group. You can still choose ${r.declineLabel || "Not now"}.` }),
  ].filter(Boolean));
  return block;
}

const EXPIRED = { kind: "no", t: "Expired", d: "This request expired before it was answered." };

// 059 「못 지키면」: 할 일 글과 기준. 웹 친구는 놓친 날을 세지 않음(앱이 없어 확인 불가)
function penaltyNote(g) {
  const n = (v, one, many) => (v === 1 ? one : many);
  return h("div", {},
    h("p", { class: "vote", text: "If someone misses" }),
    h("div", { class: "reason", text: g.penalty }),
    h("p", { class: "vote", text: `${g.limit} ${n(g.limit, "request", "requests")} a day · ${g.allowed === 0 ? "no missed days" : `up to ${g.allowed} missed ${n(g.allowed, "day", "days")}`}. Only friends on the Android app are counted.` }));
}

function pendingBlocks(p) {
  const out = [];
  for (const r of p.unlock) {
    const who = nick(r.requester_id), app = appName(r.target_package);
    const key = "unlock:" + r.id;
    const note = h("input", { type: "text", maxlength: "100", placeholder: "Add a note (optional)", "aria-label": `A note for ${who}`, value: notes.get(key) || "" });
    note.oninput = () => notes.set(key, note.value);
    const msg = () => note.value.trim() || null;
    out.push(requestBlock({
      key, who, tile: initial(app), title: `${who} wants ${r.duration_minutes} min`,
      sub: `on ${app} · asked ${time12(r.requested_at)}`, reason: r.reason,
      note: h("label", { class: "notewrap" }, icon("heart"), note),
      until: new Date(new Date(r.requested_at).getTime() + 30 * 60000), total: 30,
      holdLabel: "Hold to unlock", declineLabel: "Keep locked", holdHint: "Hold for 1.5 seconds to unlock.",
      approve: async () => {
        const res = await rpc("decide_unlock_request", { request_id: r.id, approve: true, message: msg() });
        if (res === "expired") return EXPIRED;
        return { kind: "ok", t: "Unlocked", d: `${who} can use ${app} until ${time12(Date.now() + r.duration_minutes * 60000)}.` };
      },
      decline: async () => {
        const res = await rpc("decide_unlock_request", { request_id: r.id, approve: false, message: msg() });
        return res === "expired" ? EXPIRED : { kind: "no", t: "Kept locked", d: `${app} stays locked for ${who}.` };
      },
    }));
  }
  for (const c of p.change) {
    const who = nick(c.requester_id), what = changeText(c.kind, c.value);
    out.push(requestBlock({
      key: "change:" + c.id, who, tile: c.kind === "RAISE_DAILY_LIMIT" ? "+" : c.kind === "CHANGE_SCHEDULE" ? "◷" : initial(appName(c.value)),
      title: `${who} wants a change`, sub: `${cap(what)} · asked ${time12(c.requested_at)}`, reason: c.reason,
      until: new Date(new Date(c.requested_at).getTime() + 30 * 60000), total: 30,
      holdLabel: "Hold to approve",
      approve: async () => (await rpc("decide_change_request", { change_id: c.id, approve: true })) === "expired"
        ? EXPIRED : { kind: "ok", t: "Approved", d: `${who} can ${what}.` },
      decline: async () => (await rpc("decide_change_request", { change_id: c.id, approve: false })) === "expired"
        ? EXPIRED : { kind: "no", t: "Not now", d: `${who} will keep things as they are.` },
    }));
  }
  for (const c of p.chip) {
    const who = nick(c.requester_id), cat = CHIP_NAMES[c.category] || "a category";
    const app = c.kind === "CAT_APP_OFF" ? chipAppName(c) : null;
    const what = app ? `unblock ${app} (${cat})` : `stop blocking ${cat}`;
    const decide = (approve) => rpc("decide_category_request", { req_id: c.id, approve });
    out.push(requestBlock({
      key: "chip:" + c.id, who, tile: initial(app || cat),
      title: `${who} wants a change`, sub: `${cap(what)} · asked ${time12(c.requested_at)}`, reason: c.reason,
      until: new Date(new Date(c.requested_at).getTime() + 30 * 60000), total: 30,
      holdLabel: "Hold to approve",
      approve: async () => (await decide(true)) === "expired" ? EXPIRED : { kind: "ok", t: "Approved", d: `${who} can ${what}.` },
      decline: async () => (await decide(false)) === "expired" ? EXPIRED : { kind: "no", t: "Not now", d: `${who} will keep things as they are.` },
    }));
  }
  for (const a of p.cheat) {
    const who = a.nickname || nick(a.user_id);
    out.push(requestBlock({
      key: "cheat:" + a.id, who, tile: "★", title: `${who} wants a Cheat Day`, sub: `For ${dayText(a.day)}`,
      vote: "Everyone in the group needs to approve.", holdLabel: "Hold to approve",
      approve: async () => {
        const r = await rpc("vote_cheat_day", { cheat: a.id, agree: true });
        if (r === "too_new") throw new Error("too_new");
        return { kind: "ok", t: "Approved", d: r === "approved" ? "The Cheat Day is set." : "Waiting for the others." };
      },
      decline: async () => { await rpc("vote_cheat_day", { cheat: a.id, agree: false }); return { kind: "no", t: "Not now", d: `No Cheat Day on ${dayText(a.day)}.` }; },
    }));
  }
  if (p.goal) {
    const g = p.goal, who = nick(g.proposed_by);
    out.push(requestBlock({
      key: "goal:" + g.id, who, tile: "◎", title: `${who} proposed a goal`,
      sub: g.penalty ? `${g.target_days} days for “${g.reward}”` : `${g.target_days} days in a row for “${g.reward}”`,
      note: g.penalty ? penaltyNote(g) : null,
      vote: "Everyone in the group needs to agree.", holdLabel: "Hold to agree",
      approve: async () => {
        // 「못 지키면」 글을 위에 보여 줬을 때만 「봤음」을 함께 보냄(없으면 서버가 승인을 막음)
        const res = await rpc("vote_goal", { goal: g.id, agree: true, ...(g.penalty ? { seen_penalty: true } : {}) });
        if (res === "expired") return EXPIRED;
        if (res === "already") return { kind: "no", t: "Already closed", d: "This goal is no longer waiting for answers." };
        return { kind: "ok", t: "Agreed", d: "Thanks for backing the group goal." };
      },
      decline: async () => { await rpc("vote_goal", { goal: g.id, agree: false }); return { kind: "no", t: "Not now", d: "The goal won't start." }; },
    }));
  }
  if (p.goalCancel) {
    const g = p.goalCancel, who = nick(g.cancel.proposed_by);
    const closed = { kind: "no", t: "Already closed", d: "This cancel request is no longer open." };
    const answer = (agree) => rpc("vote_goal_cancel", { goal: g.id, agree });
    out.push(requestBlock({
      key: "goalcancel:" + g.cancel.expires_at + ":" + g.id, who, tile: "◎", title: `${who} wants to cancel`, sub: `The promise for “${g.reward}”`,
      note: penaltyNote(g),
      vote: "Everyone has to agree within 48 hours.", holdLabel: "Hold to agree", declineLabel: "Keep going",
      approve: async () => {
        const res = await answer(true);
        if (res === "cancelled") return { kind: "ok", t: "Canceled", d: "The promise is canceled." };
        return res === "ok" ? { kind: "ok", t: "Agreed", d: "Waiting for the others." } : closed;
      },
      decline: async () => (await answer(false)) === "declined" ? { kind: "no", t: "Keeping it", d: "The promise continues." } : closed,
    }));
  }
  for (const r of p.removals) {
    const who = nick(r.proposed_by), target = nick(r.target);
    out.push(requestBlock({
      key: "removal:" + r.id, who, tile: initial(target), title: `Remove ${target}?`, sub: `${who} suggested it`,
      vote: "One more member needs to agree.", holdLabel: "Hold to agree",
      approve: async () => { await rpc("respond_removal", { removal_id: r.id, agree: true }); return { kind: "ok", t: "Agreed", d: `${target} will be removed from the group.` }; },
      decline: async () => { await rpc("respond_removal", { removal_id: r.id, agree: false }); return { kind: "no", t: "Not now", d: `${target} stays in the group.` }; },
    }));
  }
  return out;
}

function resultCard(v) {
  const kind = v.kind === "err" ? "bad" : v.kind;
  return h("div", { class: "ok " + (kind === "ok" ? "" : kind), role: "status" },
    h("span", { class: "dot" }, icon(kind === "ok" ? "check" : "x")),
    h("div", {}, h("div", { class: "t", text: v.t }), h("div", { class: "d", text: v.d })));
}

const UNLOCK_PILL = { APPROVED: ["g", "Unlocked"], REJECTED: ["r", "Kept locked"] };
const STATUS_PILL = { APPROVED: ["g", "Approved"], REJECTED: ["r", "Not now"], EXPIRED: ["n", "Expired"], CANCELLED: ["n", "Cancelled"], PENDING: ["b", "Waiting"] };
function historyCard(items) {
  if (!items.length) return null;
  const many = others().length > 1;
  return h("div", {}, h("div", { class: "sec", text: "Recent" }), h("div", { class: "card list" }, ...items.map((x) => {
    const what = x.type === "UNLOCK" ? `${x.duration_minutes} min of ${appName(x.target_package)}` : cap(changeText(x.change_kind, x.value));
    const [pc, pt] = (x.type === "UNLOCK" && UNLOCK_PILL[x.status]) || STATUS_PILL[x.status] || ["n", cap(String(x.status || "").toLowerCase())];
    const decided = x.status === "APPROVED" || x.status === "REJECTED";
    const dev = DEVICE_LABEL[x.decided_device] || "";
    const by = !decided ? null : x.decided_by === me.id ? h("b", { text: `You ${dev}`.trim() }) : `${x.decided_by_nickname || "A friend"} ${dev}`.trim();
    return h("div", { class: "row" },
      h("div", { class: "m" }, many ? `${x.requester_nickname || "A friend"} · ${what}` : what,
        h("small", {}, whenText(x.requested_at), by ? " · " : null, by)),
      h("span", { class: "pill " + pc, text: pt }));
  })));
}

async function viewHome() {
  let p;
  try { p = await loadPending(); }
  catch (e) { return viewError(e); }
  const blocks = pendingBlocks(p);
  const pendingKeys = new Set(blocks.map((b) => b.dataset.key));
  // Answers given here stay visible for 10 minutes after the request leaves the waiting list
  for (const [k, v] of results) if (Date.now() - v.at >= 10 * 60000) results.delete(k);
  const answered = [...results].filter(([k]) => !pendingKeys.has(k)).map(([, v]) => resultCard(v));
  // 메일 링크로 왔는데 그 요청이 이미 끝남(30분 지남·다른 사람이 답함): 빈 목록만 보이면 헷갈리니 한 번 알림
  let gone = null;
  if (deepLink.id && !linkNoticeShown) {
    linkNoticeShown = true;
    const hit = [...pendingKeys, ...results.keys()].some((k) => String(k).endsWith(":" + deepLink.id));
    // group 링크의 id 는 그룹 기록 id 라 요청 id 와 다름 → 풀기·바꾸기 링크만
    if (!hit && (deepLink.open === "unlock" || deepLink.open === "change")) gone = h("div", { class: "mini" }, h("span", { class: "ico" }, icon("shield")),
      h("span", { text: "That request has already been answered or has expired." + (deepLink.open === "unlock" ? " You can see it in History." : "") })); // 칩 요청은 기록에 없음(053)
  }
  // Inside the first 24 hours with nothing to decline: show the stepper instead of an empty list
  if (!state.can_approve && !blocks.length && !answered.length && !IS_ANDROID) return viewWaiting(true);
  setTop({ title: "Requests", gear: true });
  const friend = groupNames("a friend");
  show(
    IS_ANDROID ? h("a", { class: "mini", href: PLAY_URL, rel: "noopener" }, h("span", { class: "ico" }, icon("phone")),
      h("span", { text: "On Android, approve in the Promise U app. Get it on Google Play." }), h("span", { class: "go", text: "›" })) : null,
    gone,
    groupStatusCard(p.status),
    ...answered,
    ...(blocks.length ? blocks : [h("div", { class: "empty" }, h("div", { class: "ic" }, icon("shield")),
      h("div", { class: "t", text: "No requests right now" }),
      h("p", { class: "hint", text: state.mail_requests ? `We'll email you when ${friend} ${asksVerb()}.` : `Requests show up here when ${friend} ${asksVerb()}.` }))]),
    historyCard(p.history),
  );
}

// ---------- 6. settings ----------
function viewSettings() {
  stopTimer();
  setTop({ back: render, title: "Settings" });
  const sw = (on, fn, label) => {
    const b = h("button", { class: "switch", role: "switch", "aria-checked": String(!!on), "aria-label": label });
    b.onclick = async () => {
      b.disabled = true;
      try { state = await fn(b.getAttribute("aria-checked") !== "true"); b.setAttribute("aria-checked", String(b.getAttribute("aria-checked") !== "true")); }
      catch (e) { msg.replaceChildren(errBox(errorText(e))); }
      b.disabled = false;
    };
    return b;
  };
  const toggleRow = (title, small, on, fn) => h("div", { class: "row" }, h("div", { class: "m" }, title, small ? h("small", { text: small }) : null), sw(on, fn, title));
  const msg = h("div");
  const friend = groupNames("");
  const group = state.member_status === "ACTIVE" ? (friend ? `Group with ${friend}` : "In a group")
    : state.member_status ? "Join request sent" : "Not in a group yet";
  const how = h("div", { class: "howto hidden", text: "In Safari, tap Share, then Add to Home Screen. Requests open in one tap and you stay signed in." });
  const a2hs = SHOW_A2HS ? h("button", { class: "row", "aria-expanded": "false" }, h("span", { class: "m", text: "Add to Home Screen" }), h("span", { class: "go", text: "›" })) : null;
  if (a2hs) a2hs.onclick = () => { const closed = how.classList.toggle("hidden"); a2hs.setAttribute("aria-expanded", String(!closed)); };
  show(
    h("div", { class: "card profile" }, h("span", { class: "av me", text: initial(state.nickname) }),
      h("div", { class: "m" }, h("div", { class: "n", text: state.nickname || "" }), h("p", { class: "hint", text: `${(me && me.email) || ""} · ${group}` }))),
    h("div", { class: "sec", text: "Email me" }),
    h("div", { class: "card list" },
      toggleRow("When a friend asks", null, state.mail_requests, (v) => rpc("set_mail_prefs", { requests: v, weekly: state.mail_weekly })),
      toggleRow("Weekly summary", "Mondays, how the group did", state.mail_weekly, (v) => rpc("set_mail_prefs", { requests: state.mail_requests, weekly: v })),
      toggleRow("When the iPhone app is ready", null, state.iphone_notify, (v) => rpc("set_iphone_notify", { turn_on: v }))),
    msg,
    h("div", { class: "sec", text: "Account" }),
    h("div", { class: "card list" }, a2hs,
      h("button", { class: "row", text: "Sign out", onclick: async () => { await sb.auth.signOut(); location.replace("./"); } }),
      state.member_status ? h("button", { class: "row", text: state.member_status === "ACTIVE" ? "Leave group" : "Cancel join request", onclick: confirmLeave }) : null,
      h("button", { class: "row red", text: "Delete account", onclick: () => confirmDelete() })),
    a2hs ? how : null,
    h("div", { class: "bottom" }, links()),
  );
}

function confirmLeave() {
  stopTimer();
  setTop({ back: viewSettings, title: "" });
  const msg = h("div");
  const leave = h("button", { class: "btn danger", text: state.member_status === "ACTIVE" ? "Leave group" : "Cancel request" });
  leave.onclick = async () => {
    leave.disabled = true;
    try { await rpc("leave_group"); localStorage.removeItem("pu-from"); await refresh(); } catch (e) { msg.replaceChildren(errBox(errorText(e))); leave.disabled = false; }
  };
  // 신청 취소는 대기 시간이 없음(023 leave_group: PENDING 은 지우기만) → 글을 따로
  const active = state.member_status === "ACTIVE";
  show(
    h("h1", { text: active ? "Leave this group?" : "Cancel your join request?" }),
    h("p", { class: "sub", text: active
      ? "Your friends will no longer be able to send you requests. You can join a group again 24 hours after leaving."
      : "Your join request will be canceled." }),
    msg,
    h("div", { class: "bottom" },
      leave,
      h("button", { class: "btn ghost", text: active ? "Stay in group" : "Keep request", onclick: viewSettings })),
  );
}

function confirmDelete(back = viewSettings) {
  stopTimer();
  setTop({ back, title: "" });
  const typed = h("input", { class: "field", type: "text", placeholder: "DELETE", autocapitalize: "characters", "aria-label": "Type DELETE to confirm" });
  const msg = h("div");
  const btn = h("button", { class: "btn danger", text: "Delete my account" });
  btn.onclick = async () => {
    if (typed.value.trim().toUpperCase() !== "DELETE") { msg.replaceChildren(errBox("Please type DELETE to confirm.")); return; }
    btn.disabled = true;
    try {
      await rpc("delete_my_account"); await sb.auth.signOut().catch(() => {});
      setTop({});
      show(h("h1", { class: "mt30", text: "Your account was deleted" }), h("p", { class: "sub", text: "Thank you for supporting your friend." }));
    } catch (e) { msg.replaceChildren(errBox(errorText(e))); btn.disabled = false; }
  };
  show(
    h("h1", { text: "Delete your account?" }),
    h("p", { class: "sub", text: "This removes you from the group and deletes your account and email address from Promise U. This can't be undone." }),
    h("label", { class: "lbl", text: "Type DELETE to confirm" }), typed, msg,
    h("div", { class: "bottom" }, btn, h("button", { class: "btn ghost", text: "Cancel", onclick: back })),
  );
}

// ---------- main ----------
function viewError(e) {
  setTop({});
  show(errBox(errorText(e)), h("div", { class: "bottom" }, h("button", { class: "btn", text: "Try again", onclick: () => refresh() })));
}

async function render() {
  if (!state) return;
  if (!state.terms_ok || !state.age_ok || !state.nickname) return viewSetup();
  if (deepLink.open === "iphone") { deepLink.open = null; return viewSettings(); }
  if (!state.member_status) return viewJoin();
  if (state.member_status === "ACTIVE" && others().length) localStorage.setItem("pu-from", others()[0]);
  if (state.member_status !== "ACTIVE") viewWaiting(false);
  else await viewHome();
  startTimer();
}

async function refresh(soft = false) {
  try { state = await rpc("web_friend_state"); }
  catch (e) { return viewError(e); }
  keepY = soft ? window.scrollY : null;
  try { await render(); } finally { keepY = null; }
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    if (document.visibilityState === "visible" && !busy && !holding && !document.activeElement?.matches("input")) refresh(true);
  }, REFRESH_MS);
}
function stopTimer() { if (timer) clearInterval(timer); timer = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && timer && !busy && !holding) refresh(true); });

async function boot() {
  const { data } = await sb.auth.getSession();
  me = data.session && data.session.user;
  if (!me) return viewSignIn();
  await refresh();
}

// Review 14: signing out (here or in another tab) clears everything this page kept and goes back to sign-in
sb.auth.onAuthStateChange((ev) => {
  if (ev !== "SIGNED_OUT") return;
  me = null; state = null; stopTimer(); results.clear();
  sessionStorage.removeItem("pu-invite"); sessionStorage.removeItem("pu-agree"); localStorage.removeItem("pu-from");
  viewSignIn();
});
boot();
