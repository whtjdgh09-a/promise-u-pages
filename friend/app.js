// Promise U for friends (web approval, D-158).
// A friend without the Android app signs in with an email code and answers the group's requests here.
// All rules stay on the server (24-hour rule, same-phone rule, 30-minute expiry, Android browser approvals blocked).
// The page only calls the same RPCs as the app. Everything user-written is shown with textContent (no innerHTML).
"use strict";

const SUPABASE_URL = "https://gehmlmbzzdxesswlshbv.supabase.co";
const SUPABASE_KEY = "sb_publishable_Dg7jTakF5SVp1vCqc5BIzA_Xf30bcSw"; // public key, same as the app
const TERMS_VERSION = "2026-12-02"; // lib/config/app_config.dart termsVersion
const PLAY_URL = "https://play.google.com/store/apps/details?id=com.haeyochekchek.promiseu";
const REFRESH_MS = 15000;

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
const appName = (p) => APP_NAMES[p] || p || "an app";

const DEVICE_LABEL = {
  APP: "in the app", WEB_IPHONE: "on iPhone (web)", WEB_IPAD: "on iPad (web)", WEB_ANDROID: "on Android (web)",
  WEB_MAC: "on Mac (web)", WEB_WINDOWS: "on Windows (web)", WEB_OTHER: "on the web",
};

const ua = navigator.userAgent || "";
const IS_ANDROID = /android/i.test(ua);
const IS_IOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
const STANDALONE = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "pu-friend-auth" },
});

const params = new URLSearchParams(location.search);
const deepLink = { open: params.get("open"), id: params.get("id"), code: params.get("code") };
if (deepLink.code) sessionStorage.setItem("pu-invite", deepLink.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8));

const $view = document.getElementById("view");
const $who = document.getElementById("who");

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
function show(...nodes) { $view.replaceChildren(...nodes.filter((n) => n != null && n !== false)); }
const time12 = (d) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dayText = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : (d || "");
};
const minutesLeft = (until) => Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 60000));

function errorText(e) {
  const m = String((e && (e.message || e.error_description)) || e || "");
  if (/use_app/.test(m)) return "On Android, please answer in the Promise U app. You can still decline here.";
  if (/too_new/.test(m)) return "You can approve 24 hours after joining the group. You can still decline.";
  if (/same_phone/.test(m)) return "This account was used on the same phone as the person asking, so it can't approve. You can still decline.";
  if (/already decided|not allowed/.test(m)) return "Someone has already answered this request.";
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
const results = new Map(); // key -> {kind:"ok"|"err", text}

// ---------- sign in ----------
function viewSignIn(prefill) {
  const email = h("input", { type: "email", autocomplete: "email", inputmode: "email", placeholder: "you@example.com", value: prefill || "" });
  const msg = h("div");
  const btn = h("button", { class: "primary full", text: "Email me a code" });
  btn.onclick = async () => {
    const v = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg.replaceChildren(h("div", { class: "err", text: "Please enter a valid email address." })); return; }
    btn.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email: v, options: { shouldCreateUser: true } });
    btn.disabled = false;
    if (error) { msg.replaceChildren(h("div", { class: "err", text: errorText(error) })); return; }
    viewCode(v);
  };
  show(
    h("h1", { text: "Help a friend keep their promise" }),
    h("p", { class: "muted", text: "Your friend uses Promise U to lock distracting apps. When they ask for a few minutes, you can approve or decline from here. No app needed." }),
    h("label", { text: "Your email" }), email, btn, msg,
    h("p", { class: "muted", text: "We'll send a 6-digit code. You'll only need it the first time on this device." }),
  );
  email.focus();
}

function viewCode(email) {
  const code = h("input", { type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", class: "code", placeholder: "••••••" });
  const msg = h("div");
  const btn = h("button", { class: "primary full", text: "Sign in" });
  const verify = async () => {
    if (btn.disabled) return;
    const v = code.value.replace(/\D/g, "");
    if (v.length !== 6) { msg.replaceChildren(h("div", { class: "err", text: "Please enter the 6-digit code." })); return; }
    btn.disabled = true;
    const { error } = await sb.auth.verifyOtp({ email, token: v, type: "email" });
    btn.disabled = false;
    if (error) { msg.replaceChildren(h("div", { class: "err", text: errorText(error) })); return; }
    await boot();
  };
  btn.onclick = verify;
  code.addEventListener("input", () => { if (code.value.replace(/\D/g, "").length === 6) verify(); });
  show(
    h("h1", { text: "Check your email" }),
    h("p", { class: "muted" }, "We sent a 6-digit code to ", h("b", { text: email }), ". It may take a minute, and it may land in spam."),
    h("label", { text: "Code" }), code, btn, msg,
    h("button", { class: "quiet", text: "Use a different email", onclick: () => viewSignIn(email) }),
  );
  code.focus();
}

// ---------- first-time setup ----------
function viewSetup() {
  const name = h("input", { type: "text", maxlength: "20", autocomplete: "nickname", placeholder: "How your friends know you", value: state.nickname || "" });
  const agree = h("input", { type: "checkbox" });
  const msg = h("div");
  const btn = h("button", { class: "primary full", text: "Continue" });
  btn.onclick = async () => {
    const n = name.value.trim();
    if (!state.nickname && (n.length < 2 || n.length > 20)) { msg.replaceChildren(h("div", { class: "err", text: "Please use 2 to 20 characters for your name." })); return; }
    if (!agree.checked) { msg.replaceChildren(h("div", { class: "err", text: "Please confirm to continue." })); return; }
    btn.disabled = true;
    try { state = await rpc("start_web_friend", { nick: n, terms_version: TERMS_VERSION }); await render(); }
    catch (e) { msg.replaceChildren(h("div", { class: "err", text: errorText(e) })); btn.disabled = false; }
  };
  show(
    h("h1", { text: "Welcome" }),
    h("p", { class: "muted", text: "Just two things before you join your friend's group." }),
    state.nickname ? null : h("label", { text: "Your name" }), state.nickname ? null : name,
    h("label", { class: "check" }, agree, h("span", {},
      "I am 13 or older, and I agree to the ", h("a", { href: "../terms.html", target: "_blank", rel: "noopener", text: "Terms of Use" }),
      " and ", h("a", { href: "../privacy.html", target: "_blank", rel: "noopener", text: "Privacy Policy" }), ".")),
    btn, msg,
  );
}

// ---------- join ----------
function viewJoin() {
  const code = h("input", { type: "text", maxlength: "8", autocapitalize: "characters", autocomplete: "off", class: "code", placeholder: "ABCD1234", value: sessionStorage.getItem("pu-invite") || "" });
  const msg = h("div");
  const btn = h("button", { class: "primary full", text: "Join the group" });
  btn.onclick = async () => {
    const v = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (v.length !== 8) { msg.replaceChildren(h("div", { class: "err", text: "Invite codes have 8 letters and numbers." })); return; }
    btn.disabled = true;
    try {
      const r = await rpc("join_group", { code: v });
      const text = {
        pending: null,
        invalid: "That invite code doesn't match a group. Please check it with your friend.",
        too_many: "Too many tries. Please wait a while and try again.",
        full: "This group is full.",
        needs_together: "This group needs an active Together plan before a friend can join. Please ask your friend to check the app.",
        cooldown: "You left a group recently. You can join a group again 24 hours after leaving.",
        already_in_group: null,
      }[r];
      if (text) { msg.replaceChildren(h("div", { class: "err", text })); btn.disabled = false; return; }
      sessionStorage.removeItem("pu-invite");
      await refresh();
    } catch (e) { msg.replaceChildren(h("div", { class: "err", text: errorText(e) })); btn.disabled = false; }
  };
  show(
    h("h1", { text: "Join your friend's group" }),
    h("p", { class: "muted", text: "Enter the 8-character invite code your friend shared with you." }),
    h("label", { text: "Invite code" }), code, btn, msg,
    settingsCard(),
  );
}

function viewWaiting() {
  show(
    h("h1", { text: "Waiting for your friend" }),
    h("p", { class: "muted", text: "Your request to join has been sent. Once someone in the group accepts it, their requests will appear here." }),
    h("button", { class: "secondary full", text: "Check again", onclick: refresh }),
    settingsCard(),
  );
}

// ---------- pending requests ----------
async function loadPending() {
  const since = new Date(Date.now() - 30 * 60000).toISOString();
  const [u, c, cheat, goal, rem, hist] = await Promise.all([
    sb.from("unlock_requests").select("id, requester_id, target_package, duration_minutes, reason, requested_at")
      .eq("status", "PENDING").neq("requester_id", me.id).gt("requested_at", since).order("requested_at"),
    sb.from("change_requests").select("id, requester_id, kind, value, reason, requested_at")
      .eq("status", "PENDING").neq("requester_id", me.id).gt("requested_at", since).order("requested_at"),
    rpc("get_cheat_days").catch(() => null),
    rpc("get_group_goal").catch(() => null),
    rpc("get_pending_removals").catch(() => []),
    rpc("get_request_history", { days: 7 }).catch(() => []),
  ]);
  if (u.error) throw u.error;
  if (c.error) throw c.error;
  return {
    unlock: u.data || [], change: c.data || [],
    cheat: ((cheat && cheat.asks) || []).filter((a) => a.my_vote == null),
    goal: goal && goal.status === "PROPOSED" && goal.proposed_by !== me.id && !(goal.votes || []).some((v) => v.user_id === me.id) ? goal : null,
    removals: (rem || []).filter((r) => r.can_respond && !(r.declined_by || []).includes(me.id)),
    history: (hist || []).slice(0, 8),
  };
}

function nick(id) {
  const m = (state.members || []).find((x) => x.id === id);
  return (m && m.nickname) || "A friend";
}

function changeText(kind, value) {
  if (kind === "RAISE_DAILY_LIMIT") return `raise the daily limit to ${value}`;
  if (kind === "MOVE_TO_SOLO") return `move ${appName(value)} to their Just me list`;
  if (kind === "UNBLOCK_SITE") return `unblock the ${appName(value)} website`;
  if (kind === "CHANGE_SCHEDULE") return "change their Together lock hours";
  return `unblock ${appName(value)}`;
}

/** One request card. approve() must resolve to a success message; decline() likewise. */
function requestCard({ key, title, reason, until, total, extra, approveLabel, confirmText, approve, decline }) {
  const card = h("div", { class: "card" + (deepLink.id && key.endsWith(":" + deepLink.id) ? " hl" : "") });
  card.dataset.key = key;
  const done = results.get(key);
  card.append(h("div", { class: "title", text: title }));
  if (done && done.kind === "ok") { card.append(h("div", { class: "ok", text: done.text })); return card; }
  if (reason) card.append(h("div", { class: "reason", text: `“${reason}”` }));
  if (until) {
    const left = minutesLeft(until);
    const pct = total ? Math.max(0, Math.min(100, (left / total) * 100)) : 100;
    card.append(h("div", { class: "bar" }, h("i", { width: `${pct}%` })),
      h("div", { class: "muted", text: left > 0 ? `Expires in ${left} min` : "Expiring now" }));
  }
  const msg = h("div");
  if (done) msg.append(h("div", { class: "err", text: done.text }));
  const canApprove = !IS_ANDROID && state.can_approve;
  if (extra) card.append(extra);
  const row = h("div", { class: "row" });
  const run = async (fn) => {
    if (busy) return;
    busy = true; row.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try { results.set(key, { kind: "ok", text: await fn(), title, at: Date.now() }); }
    catch (e) { results.set(key, { kind: "err", text: errorText(e), title, at: Date.now() }); }
    busy = false;
    await refresh();
  };
  const declineBtn = h("button", { class: "secondary", text: "Decline", onclick: () => run(decline) });
  const approveBtn = h("button", { class: "primary", text: approveLabel || "Approve" });
  approveBtn.onclick = () => {
    // One clear confirm step instead of a hold gesture; nothing is cancelled silently.
    row.replaceChildren(
      h("button", { class: "quiet", text: "Back", onclick: () => row.replaceChildren(declineBtn, approveBtn) }),
      h("button", { class: "primary", text: "Yes, approve", onclick: () => run(approve) }),
    );
    msg.replaceChildren(h("div", { class: "note", text: confirmText }));
  };
  row.append(declineBtn);
  if (canApprove) row.append(approveBtn);
  card.append(row, msg);
  if (!IS_ANDROID && !state.can_approve) card.append(h("p", { class: "muted mt", text: "You can approve 24 hours after joining the group. You can decline now." }));
  return card;
}

function pendingCards(p) {
  const cards = [];
  for (const r of p.unlock) {
    const who = nick(r.requester_id), app = appName(r.target_package);
    const until = new Date(new Date(r.requested_at).getTime() + 30 * 60000);
    const cheer = h("input", { type: "text", maxlength: "100", placeholder: "Add a note (optional)" });
    cards.push(requestCard({
      key: "unlock:" + r.id, title: `${who} asked for ${r.duration_minutes} min of ${app}`, reason: r.reason, until, total: 30,
      extra: h("div", {}, h("label", { text: "A word for " + who }), cheer),
      confirmText: `Approve ${r.duration_minutes} min of ${app} for ${who}?`,
      approve: async () => {
        const res = await rpc("decide_unlock_request", { request_id: r.id, approve: true, message: cheer.value.trim() || null });
        if (res === "expired") return "This request expired before it was answered.";
        const end = new Date(Date.now() + r.duration_minutes * 60000);
        return `Approved · ${who} can use ${app} until ${time12(end)}`;
      },
      decline: async () => {
        const res = await rpc("decide_unlock_request", { request_id: r.id, approve: false, message: cheer.value.trim() || null });
        return res === "expired" ? "This request expired before it was answered." : `Declined · ${who} will hold off for now`;
      },
    }));
  }
  for (const c of p.change) {
    const who = nick(c.requester_id);
    const until = new Date(new Date(c.requested_at).getTime() + 30 * 60000);
    cards.push(requestCard({
      key: "change:" + c.id, title: `${who} would like to ${changeText(c.kind, c.value)}`, reason: c.reason, until, total: 30,
      confirmText: `Allow ${who} to ${changeText(c.kind, c.value)}?`,
      approve: async () => (await rpc("decide_change_request", { change_id: c.id, approve: true })) === "expired"
        ? "This request expired before it was answered." : `Approved at ${time12(new Date())}`,
      decline: async () => (await rpc("decide_change_request", { change_id: c.id, approve: false })) === "expired"
        ? "This request expired before it was answered." : `Declined at ${time12(new Date())}`,
    }));
  }
  for (const a of p.cheat) {
    cards.push(requestCard({
      key: "cheat:" + a.id, title: `${a.nickname || nick(a.user_id)} would like ${dayText(a.day)} off as a Cheat Day`,
      extra: h("p", { class: "muted", text: "Everyone in the group needs to agree." }),
      approveLabel: "Agree", confirmText: `Agree to a Cheat Day on ${dayText(a.day)}?`,
      approve: async () => { const r = await rpc("vote_cheat_day", { cheat: a.id, agree: true }); return r === "approved" ? "Agreed · the Cheat Day is set" : r === "too_new" ? errorText("too_new") : "Agreed · waiting for the others"; },
      decline: async () => { await rpc("vote_cheat_day", { cheat: a.id, agree: false }); return "Declined"; },
    }));
  }
  if (p.goal) {
    const g = p.goal;
    cards.push(requestCard({
      key: "goal:" + g.id, title: `${nick(g.proposed_by)} proposed a group goal: ${g.target_days} days in a row for “${g.reward}”`,
      extra: h("p", { class: "muted", text: "Everyone in the group needs to agree." }),
      approveLabel: "Agree", confirmText: "Agree to this group goal?",
      approve: async () => { await rpc("vote_goal", { goal: g.id, agree: true }); return "Agreed"; },
      decline: async () => { await rpc("vote_goal", { goal: g.id, agree: false }); return "Declined"; },
    }));
  }
  for (const r of p.removals) {
    cards.push(requestCard({
      key: "removal:" + r.id, title: `${nick(r.proposed_by)} suggested removing ${nick(r.target)} from the group`,
      extra: h("p", { class: "muted", text: "One more member needs to agree." }),
      approveLabel: "Agree", confirmText: `Agree to remove ${nick(r.target)}?`,
      approve: async () => { await rpc("respond_removal", { removal_id: r.id, agree: true }); return "Agreed"; },
      decline: async () => { await rpc("respond_removal", { removal_id: r.id, agree: false }); return "Declined"; },
    }));
  }
  return cards;
}

function historyCard(items) {
  if (!items.length) return null;
  return h("div", { class: "card" }, ...items.map((x) => {
    const who = x.requester_nickname || "A friend";
    const what = x.type === "UNLOCK" ? `${x.duration_minutes} min of ${appName(x.target_package)}` : changeText(x.change_kind, x.value);
    const st = { APPROVED: "approved", REJECTED: "declined", EXPIRED: "expired", PENDING: "waiting", CANCELLED: "cancelled" }[x.status] || String(x.status || "").toLowerCase();
    const by = x.decided_by_nickname && (x.status === "APPROVED" || x.status === "REJECTED")
      ? ` by ${x.decided_by_nickname}${DEVICE_LABEL[x.decided_device] ? " " + DEVICE_LABEL[x.decided_device] : ""}` : "";
    return h("div", { class: "hist" }, h("div", { text: `${who}: ${what}` }),
      h("div", { class: "muted", text: `${st}${by} · ${time12(x.requested_at)}, ${new Date(x.requested_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` }));
  }));
}

// ---------- settings ----------
function settingsCard() {
  const box = h("div", { class: "card", id: "settings" });
  const toggle = (label, on, fn) => {
    const cb = h("input", { type: "checkbox" }); cb.checked = !!on;
    cb.onchange = async () => { cb.disabled = true; try { state = await fn(cb.checked); } catch (e) { cb.checked = !cb.checked; alertBox(errorText(e)); } cb.disabled = false; };
    return h("label", { class: "toggle" }, h("span", { text: label }), cb);
  };
  box.append(
    toggle("Email me when a friend asks", state.mail_requests, (v) => rpc("set_mail_prefs", { requests: v, weekly: state.mail_weekly })),
    toggle("Weekly summary email", state.mail_weekly, (v) => rpc("set_mail_prefs", { requests: state.mail_requests, weekly: v })),
    toggle("Tell me when the iPhone app is available", state.iphone_notify, (v) => rpc("set_iphone_notify", { turn_on: v })),
  );
  if (IS_IOS && !STANDALONE) box.append(h("p", { class: "muted mt", text: "Tip: tap Share, then Add to Home Screen, to open requests in one tap and stay signed in." }));
  const actions = h("div", { class: "row" });
  actions.append(h("button", { class: "quiet", text: "Sign out", onclick: async () => { await sb.auth.signOut(); location.replace(location.pathname); } }));
  if (state.member_status) actions.append(h("button", { class: "quiet", text: state.member_status === "ACTIVE" ? "Leave group" : "Cancel request", onclick: confirmLeave }));
  actions.append(h("button", { class: "quiet", text: "Delete account", onclick: confirmDelete }));
  box.append(actions);
  return h("div", {}, h("h2", { text: "Settings" }), box);
}

function alertBox(text) { $view.prepend(h("div", { class: "err", text })); window.scrollTo(0, 0); }

function confirmLeave() {
  stopTimer();
  show(
    h("h1", { text: state.member_status === "ACTIVE" ? "Leave this group?" : "Cancel your join request?" }),
    h("p", { class: "muted", text: "Your friends will no longer be able to send you requests. You can join a group again 24 hours after leaving." }),
    h("div", { class: "row" },
      h("button", { class: "secondary", text: "Keep", onclick: render }),
      h("button", { class: "danger", text: "Leave", onclick: async (ev) => { ev.target.disabled = true; try { await rpc("leave_group"); } catch (e) { alertBox(errorText(e)); } await refresh(); } })),
  );
}

function confirmDelete() {
  stopTimer();
  const typed = h("input", { type: "text", placeholder: "DELETE", autocapitalize: "characters" });
  const btn = h("button", { class: "danger full", text: "Delete my account" });
  btn.onclick = async () => {
    if (typed.value.trim().toUpperCase() !== "DELETE") { alertBox("Please type DELETE to confirm."); return; }
    btn.disabled = true;
    try { await rpc("delete_my_account"); await sb.auth.signOut().catch(() => {}); show(h("h1", { text: "Your account was deleted" }), h("p", { class: "muted", text: "Thank you for supporting your friend." })); }
    catch (e) { alertBox(errorText(e)); btn.disabled = false; }
  };
  show(
    h("h1", { text: "Delete your account?" }),
    h("p", { class: "muted", text: "This removes you from the group and deletes your account and email address from Promise U. This can't be undone." }),
    h("label", { text: "Type DELETE to confirm" }), typed, btn,
    h("button", { class: "quiet", text: "Cancel", onclick: render }),
  );
}

// ---------- main ----------
async function viewHome() {
  let p;
  try { p = await loadPending(); }
  catch (e) { show(h("div", { class: "err", text: errorText(e) }), h("button", { class: "secondary full", text: "Try again", onclick: refresh })); return; }
  const others = (state.members || []).filter((m) => !m.is_me).map((m) => m.nickname);
  const cards = pendingCards(p);
  // Answers given here stay visible for 10 minutes after the request leaves the waiting list
  const pendingKeys = new Set(cards.map((c) => c.dataset.key));
  const answered = [...results].filter(([k, v]) => !pendingKeys.has(k) && Date.now() - v.at < 10 * 60000)
    .map(([, v]) => h("div", { class: "card" }, h("div", { class: "title", text: v.title }), h("div", { class: v.kind, text: v.text })));
  for (const [k, v] of results) if (Date.now() - v.at >= 10 * 60000) results.delete(k);
  show(
    h("h1", { text: cards.length ? "Waiting for your answer" : "All caught up" }),
    h("p", { class: "muted", text: others.length ? `You're in a group with ${others.join(", ")}.` : "You're in a group." }),
    IS_ANDROID ? h("div", { class: "note" }, "On Android, approvals happen in the app. ", h("a", { href: PLAY_URL, text: "Get Promise U on Google Play" }), ". You can still decline here.") : null,
    ...answered,
    ...(cards.length ? cards : [h("div", { class: "card empty", text: state.mail_requests ? "No requests right now. We'll email you when a friend asks." : "No requests right now." })]),
    p.history.length ? h("h2", { text: "Recent" }) : null,
    historyCard(p.history),
    settingsCard(),
  );
  if (deepLink.open === "iphone") { document.getElementById("settings")?.scrollIntoView({ behavior: "smooth" }); deepLink.open = null; }
}

async function render() {
  if (!state) return;
  $who.textContent = state.nickname || "";
  if (!state.terms_ok || !state.age_ok || !state.nickname) return viewSetup();
  if (!state.member_status) return viewJoin();
  if (state.member_status !== "ACTIVE") return viewWaiting();
  await viewHome();
  startTimer();
}

async function refresh() {
  try { state = await rpc("web_friend_state"); }
  catch (e) { show(h("div", { class: "err", text: errorText(e) }), h("button", { class: "secondary full", text: "Try again", onclick: refresh })); return; }
  await render();
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => { if (document.visibilityState === "visible" && !busy && !document.activeElement?.matches("input")) refresh(); }, REFRESH_MS);
}
function stopTimer() { if (timer) clearInterval(timer); timer = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && me && state && state.member_status === "ACTIVE") refresh(); });

async function boot() {
  const { data } = await sb.auth.getSession();
  me = data.session && data.session.user;
  if (!me) { $who.textContent = ""; return viewSignIn(); }
  await refresh();
}

sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { me = null; state = null; stopTimer(); } });
boot();
