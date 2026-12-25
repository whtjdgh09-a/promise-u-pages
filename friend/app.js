// Promise U for friends (web approval, D-162; look D-164 = same dark style as the app).
// A friend without the Android app signs in with an email code and answers the group's requests here.
// All rules stay on the server (24-hour rule, same-phone rule, 30-minute expiry, Android browser approvals blocked).
// The page only calls the same RPCs as the app. Everything user-written is shown with textContent (no innerHTML).
"use strict";

// Review 3: never run inside someone else's frame (clickjacking). GitHub Pages can't send frame-ancestors.
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error("framed"); }

// ---------- language ----------
// Korean when the browser language is Korean, otherwise the English below, as written. t("English {x}", { x }) looks up KO_TEXT.
const KO = /^ko\b/i.test(navigator.language || "");
const LOCALE = KO ? "ko-KR" : "en-US";
// Minimum age: 14 in Korea (Korean browser language OR Seoul time zone), 13 everywhere else.
const MIN_AGE = KO || Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Seoul" ? 14 : 13;
const DOC_HASH = KO ? "#ko" : ""; // terms.html / privacy.html section
// 「{who:이/가}」: 받침이 있으면 앞 조사, 없으면 뒤 조사
const hasBatchim = (s) => { const c = String(s).charCodeAt(String(s).length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };
const t = (en, vars = {}) => ((KO && KO_TEXT[en]) || en).replace(/\{(\w+)(?::([^/{}]+)\/([^{}]+))?\}/g,
  (m, k, a, b) => (k in vars ? String(vars[k]) + (a ? (hasBatchim(vars[k]) ? a : b) : "") : m));
// 닉네임 뒤에는 「님」(앱과 같게). 이름이 없으면 「친구」
const person = (name, fallback = "A friend") => (name ? t("{name}", { name }) : t(fallback));

const KO_TEXT = {
  "{name}": "{name}님",
  "A friend": "친구", "a friend": "친구", "your friend": "친구", "Your friend": "친구", "your friend's": "친구의", "{name}'s": "{name}의",
  "an app": "앱",
  "Promise U for friends": "Promise U 친구용",
  "Loading…": "불러오는 중…",

  // top bar, links
  "Back": "뒤로", "Settings": "설정", "Terms": "이용약관", "Privacy": "개인정보 처리방침", "Contact": "문의",

  // errors
  "On Android, please answer in the Promise U app. You can still choose Not now or Keep locked here.": "안드로이드에서는 Promise U 앱에서 답해 주세요. 거절은 여기서도 할 수 있어요.",
  "You can approve 24 hours after joining the group. You can still choose Not now or Keep locked.": "그룹에 참여하고 24시간이 지나면 승인할 수 있어요. 거절은 지금도 할 수 있어요.",
  "This account was used on the same phone as the person asking, so it can't approve. You can still choose Not now or Keep locked.": "요청한 사람과 같은 휴대폰에서 쓴 계정이라 승인할 수 없어요. 거절은 할 수 있어요.",
  "This request was already answered or is no longer open.": "이미 답했거나 더는 답할 수 없는 요청이에요.",
  "This code has expired. Please request a new one.": "코드가 만료됐어요. 새 코드를 받아 주세요.",
  "That code doesn't match. Please check it and try again.": "코드가 맞지 않아요. 확인하고 다시 입력해 주세요.",
  "Too many attempts. Please wait a minute and try again.": "시도 횟수가 너무 많아요. 1분 뒤 다시 시도해 주세요.",
  "We couldn't reach Promise U. Please check your connection and try again.": "Promise U에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.",
  "Something went wrong. Please try again.": "문제가 생겼어요. 다시 시도해 주세요.",

  // sign in
  "you@example.com": "you@example.com",
  "Your email": "이메일",
  "Email me a code": "메일로 코드 받기",
  "Please enter a valid email address.": "이메일 주소 형식을 확인해 주세요.",
  "Please confirm you are {age} or older and agree to the terms.": "만 {age}세 이상인지 확인하고 약관에 동의해 주시기 바랍니다.",
  " invited you": "{p} 초대했어요",
  "Help {name} keep a promise": "{name}의 약속을 함께 지켜 주세요",
  "When {name} asks for a few minutes on a locked app, you can unlock it or keep it locked here.": "{name:이/가} 잠긴 앱을 잠깐 쓰겠다고 요청하면, 여기서 잠금 해제하거나 거절할 수 있어요.",
  "Free": "무료", "No app needed": "앱 설치 없이", "Group {code}": "그룹 {code}",
  "We'll send a 6-digit code. No password.": "6자리 코드를 메일로 보내 드려요. 비밀번호는 필요 없어요.",

  // code
  "6-digit code": "6자리 코드",
  "Continue": "계속",
  "Resend code in 0:{s}": "0:{s} 뒤에 코드 다시 받기",
  "Resend code": "코드 다시 받기",
  "We sent a new code.": "새 코드를 보냈어요.",
  "Check your email": "메일을 확인해 주세요",
  "Enter the 6-digit code we sent to": "아래 주소로 보낸 6자리 코드를 입력해 주세요",
  "Change": "변경",
  "Tip: tap the code above your keyboard to fill it in.": "키보드 위에 뜨는 코드를 누르면 바로 입력돼요.",
  "It may take a minute, and it may land in spam.": "1분 정도 걸릴 수 있어요. 스팸메일함도 확인해 주세요.",

  // age + terms (legal line)
  "I am {age} or older, and I agree to the ": "만 {age}세 이상이며, ",
  "Terms of Use": "이용약관", " and ": " 및 ", "Privacy Policy": "개인정보 처리방침", ".": "에 동의합니다.",

  // setup
  "How your friends know you": "친구들이 알아볼 이름",
  "Your name": "이름",
  "Please use 2 to 20 characters for your name.": "이름은 2~20자로 입력해 주세요.",
  "Please confirm to continue.": "계속하려면 확인란에 체크해 주세요.",
  "Welcome": "반가워요",
  "Choose a name before you join {group} group.": "{group} 그룹에 참여하기 전에 이름을 정해 주세요.",
  "Just two things before you join {group} group.": "{group} 그룹에 참여하기 전에 두 가지만 확인할게요.",
  "Your group sees this name.": "그룹 멤버에게 보이는 이름이에요.",
  "Sign out": "로그아웃", "Delete account": "계정 삭제",

  // join
  "That invite code doesn't match a group. Please check it with your friend.": "코드가 올바르지 않거나 만료됐어요. 친구에게 확인해 주세요.",
  "Too many tries. Please wait a while and try again.": "시도 횟수가 너무 많아요. 잠시 뒤 다시 시도해 주세요.",
  "This group is full.": "이 그룹은 인원이 가득 찼어요.",
  "This group needs an active Together plan before a friend can join. Please ask your friend to check the app.": "이 그룹에 참여하려면 그룹 요금제가 필요해요. 친구에게 앱에서 확인해 달라고 해 주세요.",
  "You left a group recently. You can join a group again 24 hours after leaving.": "최근에 그룹에서 나갔어요. 나간 뒤 24시간이 지나야 다시 참여할 수 있어요.",
  "Joining…": "참여하는 중…",
  "Invite code": "초대 코드",
  "Join group": "참여하기",
  "Invite codes have 8 letters and numbers.": "8자리 코드를 입력해 주세요.",
  "Join your friend's group": "친구 그룹에 참여하기",
  "Enter the 8-character invite code your friend shared with you.": "친구가 알려 준 8자리 초대 코드를 입력해 주세요.",

  // waiting
  "In Safari, tap Share, then Add to Home Screen. Requests open in one tap and you stay signed in.": "Safari에서 공유를 누른 다음 「홈 화면에 추가」를 선택해 주세요. 요청을 바로 열 수 있고 로그인도 유지돼요.",
  "Add to Home Screen": "홈 화면에 추가",
  "Joined": "참여", "Accepted": "승인", "Ready": "준비 완료",
  "Step 2 of 3: accepted.": "3단계 중 2단계: 승인됨.",
  "Step 1 of 3: joined.": "3단계 중 1단계: 참여함.",
  "We'll email you when {friend} {asks}.": "{friend:이/가} 요청하면 메일로 알려 드릴게요.",
  "We'll email you when it's your turn.": "내 차례가 되면 메일로 알려 드릴게요.",
  "Turn on email to know when a friend needs your answer.": "메일 알림을 켜면 친구의 요청을 바로 알 수 있어요.",
  "Group with {friend}": "{friend:과/와} 함께하는 그룹",
  "Join request sent": "참여를 신청했어요",
  "Almost ready": "거의 다 됐어요",
  "Waiting for {friend}": "{friend}의 승인을 기다려요",
  "You can approve 24 hours after joining.": "참여하고 24시간이 지나면 승인할 수 있어요.",
  "You can still choose Not now or Keep locked.": "거절은 지금도 할 수 있어요.",
  "{friend} accepts you in the app.": "{friend:이/가} 앱에서 참여 신청을 승인해야 해요.",
  "You can approve 24 hours after that.": "그때부터 24시간이 지나면 승인할 수 있어요.",

  // lock hours, changes
  "all day, every day": "매일 하루 종일", "a new time": "새 시간",
  "AM": "오전", "PM": "오후", "{h} {ap}": "{ap} {h}",
  "all day": "하루 종일", "24 hours from {time}": "{time}부터 24시간",
  "Sun": "일", "Mon": "월", "Tue": "화", "Wed": "수", "Thu": "목", "Fri": "금", "Sat": "토",
  "Weekdays": "평일", "Weekends": "주말",
  "raise the daily limit to {n}": "하루 요청 기준 {n}번으로 늘리기",
  "move {app} to their Just me list": "{app} 솔로 목록으로 옮기기",
  "unblock the {app} website": "{app} 웹사이트 차단 해제",
  "change their Together lock hours to {hours}": "그룹 잠금 시간 변경({hours})",
  "unblock {app}": "{app} 차단 해제",

  // requests
  "{label}. Press and hold.": "{label}. 길게 눌러 주세요.",
  "Answer before it expires": "만료되기 전에 답해 주세요",
  "{n} min left": "{n}분 남음", "Expiring now": "곧 만료",
  "Not now": "거절", "Keep locked": "거절",
  "Hold for 1.5 seconds to approve.": "1.5초 동안 꾹 누르면 승인돼요.",
  "Hold for 1.5 seconds to unlock.": "1.5초 동안 꾹 누르면 잠금이 해제돼요.",
  "On Android, approve in the Promise U app.": "안드로이드에서는 Promise U 앱에서 승인해 주세요.",
  "You can approve 24 hours after joining the group. You can still choose {choice}.": "그룹에 참여하고 24시간이 지나면 승인할 수 있어요. {choice}은 지금도 할 수 있어요.",
  "Expired": "만료", "This request expired before it was answered.": "답하기 전에 요청이 만료됐어요.",
  "Add a note (optional)": "응원 한마디 (선택)", "A note for {who}": "{who}에게 남길 한마디",
  "{who} wants {n} min": "{who:이/가} {n}분을 요청했어요",
  "on {app} · asked {time}": "{app} · {time} 요청",
  "Hold to unlock": "꾹 눌러 잠금 해제",
  "Unlocked": "잠금 해제",
  "{who} can use {app} until {time}.": "{time}까지 {who}의 {app} 잠금이 해제돼요.",
  "Kept locked": "거절", "{app} stays locked for {who}.": "{who}의 {app} 잠금은 그대로예요.",
  "{who} wants a change": "{who:이/가} 변경을 요청했어요",
  "{what} · asked {time}": "{what} · {time} 요청",
  "Hold to approve": "꾹 눌러 승인",
  "Approved": "승인", "{who} can {what}.": "{who}의 「{what}」 요청을 승인했어요.",
  "{who} will keep things as they are.": "{who}의 설정은 그대로예요.",
  "{who} wants a Cheat Day": "{who:이/가} 치팅데이를 요청했어요",
  "For {day}": "{day} 치팅데이",
  "Everyone in the group needs to approve.": "모든 멤버가 승인해야 해요.",
  "The Cheat Day is set.": "치팅데이가 확정됐어요.",
  "Waiting for the others.": "다른 멤버의 답변을 기다려요.",
  "No Cheat Day on {day}.": "{day} 치팅데이를 거절했어요.",
  "{who} proposed a goal": "{who:이/가} 목표를 제안했어요",
  "{days} days in a row for “{reward}”": "{days}일 연속 성공하면 “{reward}”",
  "Everyone in the group needs to agree.": "모든 멤버가 승인해야 시작돼요.",
  "Hold to agree": "꾹 눌러 승인",
  "Agreed": "승인", "Thanks for backing the group goal.": "그룹 목표에 함께해 줘서 고마워요.",
  "The goal won't start.": "이 목표는 시작되지 않아요.",
  // 059 「못 지키면」 (앱 문구와 같게)
  "{days} days for “{reward}”": "{days}일 약속 · 보상: 「{reward}」",
  "If someone misses": "못 지키면",
  "{limit} request a day": "하루 요청 {limit}번 이하", "{limit} requests a day": "하루 요청 {limit}번 이하",
  "no missed days": "하루도 놓치지 않기", "up to 1 missed day": "놓친 날 1일까지 괜찮아요", "up to {allowed} missed days": "놓친 날 {allowed}일까지 괜찮아요",
  "{limit} · {allowed}. Only friends on the Android app are counted.": "{limit} · {allowed}. 안드로이드 앱을 쓰는 친구만 세요.",
  "This goal is no longer waiting for answers.": "이 목표는 더는 답을 받지 않아요.",
  "Already closed": "이미 끝났어요", "This cancel request is no longer open.": "이 취소 제안은 더는 답할 수 없어요.",
  "{who} wants to cancel": "{who:이/가} 약속 취소를 제안했어요", "The promise for “{reward}”": "보상 「{reward}」 약속",
  "Everyone has to agree within 48 hours.": "48시간 안에 모두 동의해야 취소돼요.", "Keep going": "계속하기",
  "Canceled": "취소됐어요", "The promise is canceled.": "약속이 취소됐어요.",
  "Keeping it": "계속해요", "The promise continues.": "약속은 그대로 이어져요.",
  "Remove {target}?": "{target:을/를} 그룹에서 내보낼까요?",
  "{who} suggested it": "{who:이/가} 제안했어요",
  "One more member needs to agree.": "다른 멤버 1명이 승인해야 해요.",
  "{target} will be removed from the group.": "{target:을/를} 그룹에서 내보내요.",
  "{target} stays in the group.": "{target:은/는} 그룹에 남아요.",

  // group status, history, list
  "Promise U may have been removed": "Promise U가 지워진 것 같아요",
  "Protection off for {n} min": "보호가 꺼진 지 {n}분", "Protection off for {n} h": "보호가 꺼진 지 {n}시간",
  "Your group": "내 그룹", "New account": "새 계정",
  "Today {time}": "오늘 {time}", "Yesterday {time}": "어제 {time}", "{date}, {time}": "{date} {time}",
  "in the app": "앱", "on iPhone": "아이폰 웹", "on iPad": "아이패드 웹", "on Android web": "안드로이드 웹",
  "on Mac": "Mac 웹", "on Windows": "Windows 웹", "on the web": "웹",
  "You": "나", "{who} {device}": "{who}({device})",
  "Cancelled": "취소", "Waiting": "대기 중",
  "Recent": "최근 기록", "{n} min of {app}": "{app} {n}분",
  "That request has already been answered or has expired.": "이미 답했거나 만료된 요청이에요.", "You can see it in History.": "최근 기록에서 볼 수 있어요.",
  // 045 카테고리 칩 요청 (이름은 앱 app_ko.arb chipName* 와 같게)
  "Betting": "도박", "Games": "게임", "Social": "SNS", "Video": "영상", "Other browsers": "다른 브라우저", "a category": "카테고리",
  "unblock {app} ({cat})": "{app} 차단 해제({cat})", "stop blocking {cat}": "{cat} 차단 해제",
  "Requests": "받은 요청",
  "On Android, approve in the Promise U app. Get it on Google Play.": "안드로이드에서는 Promise U 앱에서 승인해 주세요. Google Play에서 받기",
  "No requests right now": "지금은 요청이 없어요",
  "Requests show up here when {friend} {asks}.": "{friend:이/가} 요청하면 여기에 표시돼요.",

  // settings, leave, delete
  "In a group": "그룹 참여 중", "Not in a group yet": "아직 그룹이 없어요",
  "Email me": "메일 알림", "When a friend asks": "친구가 요청할 때",
  "Weekly summary": "주간 요약", "Mondays, how the group did": "월요일마다 그룹의 한 주를 알려 드려요",
  "When the iPhone app is ready": "아이폰 앱이 나오면",
  "Account": "계정",
  "Leave group": "그룹 나가기", "Cancel join request": "참여 신청 취소", "Cancel request": "신청 취소",
  "Leave this group?": "그룹을 나갈까요?", "Cancel your join request?": "참여 신청을 취소할까요?",
  "Your friends will no longer be able to send you requests. You can join a group again 24 hours after leaving.": "친구가 더는 나에게 요청을 보낼 수 없어요. 나간 뒤 24시간이 지나야 그룹에 다시 참여할 수 있어요.",
  "Your join request will be canceled.": "참여 신청이 취소돼요.",
  "Stay in group": "그룹에 남기", "Keep request": "신청 유지",
  "Type DELETE to confirm": "확인하려면 DELETE를 입력해 주세요",
  "Delete my account": "내 계정 삭제",
  "Please type DELETE to confirm.": "DELETE를 입력해 주세요.",
  "Your account was deleted": "계정을 삭제했어요",
  "Thank you for supporting your friend.": "친구를 응원해 주셔서 감사해요.",
  "Delete your account?": "계정을 삭제할까요?",
  "This removes you from the group and deletes your account and email address from Promise U. This can't be undone.": "그룹에서 나가게 되며, Promise U에서 계정과 이메일 주소가 삭제됩니다. 되돌릴 수 없습니다.",
  "Cancel": "취소",
  "Try again": "다시 시도",
};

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
const appName = (p) => APP_NAMES[p] || t("an app");

// 045 차단 카테고리 칩 이름 (앱 l10n chipName* 와 같게)
const CHIP_NAMES = { BETTING: t("Betting"), GAMES: t("Games"), SOCIAL: t("Social"), VIDEO: t("Video"), BROWSERS: t("Other browsers") };

const DEVICE_LABEL = {
  APP: t("in the app"), WEB_IPHONE: t("on iPhone"), WEB_IPAD: t("on iPad"), WEB_ANDROID: t("on Android web"),
  WEB_MAC: t("on Mac"), WEB_WINDOWS: t("on Windows"), WEB_OTHER: t("on the web"),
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
if (KO) { // index.html is written in English
  document.documentElement.lang = "ko";
  document.title = t("Promise U for friends");
  $view.firstElementChild.textContent = t("Loading…");
}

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
    back ? h("button", { class: "icon back", "aria-label": t("Back"), onclick: back }, icon("back")) : null,
    !back && logo ? h("img", { class: "logo", src: "icon.png", alt: "" }) : null,
    title ? h("span", { text: title }) : null,
    h("span", { class: "sp" }),
    gear ? h("button", { class: "icon gear", "aria-label": t("Settings"), onclick: viewSettings }, icon("gear")) : null,
  ].filter(Boolean));
}
const links = () => h("div", { class: "links" },
  h("a", { href: "../terms.html" + DOC_HASH, text: t("Terms") }), " · ", h("a", { href: "../privacy.html" + DOC_HASH, text: t("Privacy") }), " · ",
  h("a", { href: "mailto:promiseu.help@chekcheki.kr", text: t("Contact") }));
const initial = (s) => (Array.from(String(s || "?").trim())[0] || "?").toUpperCase();
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const time12 = (d) => new Date(d).toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" });
const dayText = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(LOCALE, { weekday: "short", month: "short", day: "numeric" }) : (d || "");
};
function whenText(d) {
  const at = new Date(d), now = new Date();
  const days = Math.round((new Date(now.toDateString()) - new Date(at.toDateString())) / 86400000);
  if (days === 0) return t("Today {time}", { time: time12(at) });
  if (days === 1) return t("Yesterday {time}", { time: time12(at) });
  return t("{date}, {time}", { date: at.toLocaleDateString(LOCALE, { month: "short", day: "numeric" }), time: time12(at) });
}
const minutesLeft = (until) => Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 60000));
const errBox = (text) => h("div", { class: "err", role: "alert", text });

function errorText(e) {
  const m = String((e && (e.message || e.error_description)) || e || "");
  if (/use_app/.test(m)) return t("On Android, please answer in the Promise U app. You can still choose Not now or Keep locked here.");
  if (/too_new/.test(m)) return t("You can approve 24 hours after joining the group. You can still choose Not now or Keep locked.");
  if (/same_phone/.test(m)) return t("This account was used on the same phone as the person asking, so it can't approve. You can still choose Not now or Keep locked.");
  if (/already decided|not allowed/.test(m)) return t("This request was already answered or is no longer open.");
  if (/expired|otp_expired/i.test(m)) return t("This code has expired. Please request a new one.");
  if (/invalid.*(otp|token)|token.*invalid/i.test(m)) return t("That code doesn't match. Please check it and try again.");
  if (/rate limit|too many/i.test(m)) return t("Too many attempts. Please wait a minute and try again.");
  if (/network|fetch/i.test(m)) return t("We couldn't reach Promise U. Please check your connection and try again.");
  return t("Something went wrong. Please try again.");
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
const others = () => (state && state.members || []).filter((m) => !m.is_me).map((m) => person(m.nickname));
/** "Alex" / "Alex and Blake" / "Alex, Blake and Casey"; falls back to the inviter's name from the link. */
function groupNames(fallback) {
  const o = others();
  if (!o.length) return fromName() ? person(fromName()) : fallback && t(fallback);
  if (KO) return o.join("·"); // 「민수님·지영님」(앱 잠금 화면과 같게)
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
  const email = h("input", { class: "field", type: "email", autocomplete: "email", inputmode: "email", placeholder: "you@example.com", "aria-label": t("Your email"), value: prefill || "" });
  const agree = h("input", { type: "checkbox" });
  agree.checked = sessionStorage.getItem("pu-agree") === TERMS_VERSION;
  const msg = h("div");
  const btn = h("button", { class: "btn", text: t("Email me a code") });
  const send = async () => {
    const v = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg.replaceChildren(errBox(t("Please enter a valid email address."))); return; }
    // 나이·약관 확인이 먼저(메일 주소를 받기 전) — 최종 리뷰 웹 2번
    if (!agree.checked) { msg.replaceChildren(errBox(t("Please confirm you are {age} or older and agree to the terms.", { age: MIN_AGE }))); return; }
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
        // 「민수님이」: the name is bold, so 님+조사 follow it in the plain part
        h("span", {}, from ? h("b", { text: from }) : t("A friend"), t(" invited you", { p: from ? "님이" : "가" }))) : null,
      h("h1", { class: "sm", text: t("Help {name} keep a promise", { name: person(from, "a friend") }) }),
      h("p", { class: "sub s", text: t("When {name} asks for a few minutes on a locked app, you can unlock it or keep it locked here.", { name: person(from, "a friend") }) }),
      h("div", { class: "meta mt14" }, ...[t("Free"), "·", t("No app needed"), invite ? "·" : null, invite ? t("Group {code}", { code: invite }) : null]
        .filter(Boolean).map((s) => h("span", { text: s })))),
    h("label", { class: "lbl", text: t("Your email") }), email,
    h("p", { class: "hint", text: t("We'll send a 6-digit code. No password.") }),
    agreeLabel(agree),
    msg,
    h("div", { class: "bottom" }, btn, links()),
  );
}

// ---------- 2. code ----------
function viewCode(email) {
  setTop({ back: () => viewSignIn(email), logo: false, title: "" });
  const code = h("input", { class: "field codewide", type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", placeholder: "••••••", "aria-label": t("6-digit code") });
  const msg = h("div");
  const btn = h("button", { class: "btn", text: t("Continue"), disabled: true });
  const resend = h("button", { class: "textbtn", disabled: true });
  let left = RESEND_S, tick = null;
  const runCountdown = () => {
    left = RESEND_S; resend.disabled = true; clearInterval(tick);
    const draw = () => { resend.textContent = left > 0 ? t("Resend code in 0:{s}", { s: String(left).padStart(2, "0") }) : t("Resend code"); resend.disabled = left > 0; };
    draw();
    tick = setInterval(() => { left -= 1; draw(); if (left <= 0 || !resend.isConnected) clearInterval(tick); }, 1000);
  };
  resend.onclick = async () => {
    resend.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    msg.replaceChildren(error ? errBox(errorText(error)) : h("p", { class: "hint c", text: t("We sent a new code.") }));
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
    h("h1", { text: t("Check your email") }),
    h("p", { class: "sub", text: t("Enter the 6-digit code we sent to") }),
    h("div", { class: "emailchip" }, h("span", { text: email }), h("button", { text: t("Change"), onclick: () => viewSignIn(email) })),
    code,
    h("p", { class: "hint c", text: IS_IOS ? t("Tip: tap the code above your keyboard to fill it in.") : t("It may take a minute, and it may land in spam.") }),
    msg,
    h("div", { class: "bottom" }, btn, h("div", { class: "links" }, resend)),
  );
  runCountdown();
  code.focus();
}

function agreeLabel(box) {
  return h("label", { class: "check" }, box, h("span", {},
    t("I am {age} or older, and I agree to the ", { age: MIN_AGE }), h("a", { href: "../terms.html" + DOC_HASH, target: "_blank", rel: "noopener", text: t("Terms of Use") }),
    t(" and "), h("a", { href: "../privacy.html" + DOC_HASH, target: "_blank", rel: "noopener", text: t("Privacy Policy") }), t(".")));
}

// ---------- first-time setup ----------
function viewSetup() {
  stopTimer();
  setTop({});
  const from = fromName();
  const name = h("input", { class: "field", type: "text", maxlength: "20", autocomplete: "nickname", placeholder: t("How your friends know you"), "aria-label": t("Your name"), value: state.nickname || "" });
  const agree = h("input", { type: "checkbox" });
  // 이 탭에서 코드를 받을 때 이미 확인함 → 다시 묻지 않음
  const agreed = sessionStorage.getItem("pu-agree") === TERMS_VERSION;
  agree.checked = agreed;
  const msg = h("div");
  const btn = h("button", { class: "btn", text: t("Continue") });
  btn.onclick = async () => {
    const n = name.value.trim();
    if (!state.nickname && (n.length < 2 || n.length > 20)) { msg.replaceChildren(errBox(t("Please use 2 to 20 characters for your name."))); return; }
    if (!agree.checked) { msg.replaceChildren(errBox(t("Please confirm to continue."))); return; }
    btn.disabled = true;
    try { state = await rpc("start_web_friend", { nick: n, terms_version: TERMS_VERSION }); await render(); }
    catch (e) { msg.replaceChildren(errBox(errorText(e))); btn.disabled = false; }
  };
  const group = from ? t("{name}'s", { name: person(from) }) : t("your friend's");
  show(
    h("h1", { text: t("Welcome") }),
    h("p", { class: "sub", text: agreed ? t("Choose a name before you join {group} group.", { group }) : t("Just two things before you join {group} group.", { group }) }),
    state.nickname ? null : h("label", { class: "lbl", text: t("Your name") }), state.nickname ? null : name,
    state.nickname ? null : h("p", { class: "hint", text: t("Your group sees this name.") }),
    agreed ? null : agreeLabel(agree),
    msg,
    h("div", { class: "bottom" }, btn, h("div", { class: "links" },
      h("button", { class: "textbtn", text: t("Sign out"), onclick: async () => { await sb.auth.signOut(); location.replace("./"); } }),
      h("button", { class: "textbtn", text: t("Delete account"), onclick: () => confirmDelete(viewSetup) }))),
  );
}

// ---------- join ----------
const JOIN_ERRORS = {
  invalid: t("That invite code doesn't match a group. Please check it with your friend."),
  too_many: t("Too many tries. Please wait a while and try again."),
  full: t("This group is full."),
  needs_together: t("This group needs an active Together plan before a friend can join. Please ask your friend to check the app."),
  cooldown: t("You left a group recently. You can join a group again 24 hours after leaving."),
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
    show(h("p", { class: "hint", text: t("Joining…") }));
    joinWith(saved).then(() => refresh(), (e) => viewJoin(joinErrorText(e)));
    return;
  }
  const code = h("input", { class: "field invite", type: "text", autocapitalize: "characters", autocomplete: "off", placeholder: "ABCD1234", "aria-label": t("Invite code"), value: saved });
  // 앱은 「ABCD-EFGH」로 복사함 → 길이 제한 대신 기호를 빼고 8자로(최종 리뷰 웹 4번)
  code.addEventListener("input", () => {
    const v = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    if (code.value !== v) code.value = v;
  });
  const msg = h("div", {}, errorMsg ? errBox(errorMsg) : null);
  const btn = h("button", { class: "btn", text: t("Join group") });
  btn.onclick = async () => {
    const v = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (v.length !== 8) { msg.replaceChildren(errBox(t("Invite codes have 8 letters and numbers."))); return; }
    btn.disabled = true;
    try { await joinWith(v); await refresh(); }
    catch (e) { msg.replaceChildren(errBox(joinErrorText(e))); btn.disabled = false; }
  };
  show(
    h("h1", { text: t("Join your friend's group") }),
    h("p", { class: "sub", text: t("Enter the 8-character invite code your friend shared with you.") }),
    h("label", { class: "lbl", text: t("Invite code") }), code, msg,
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
  const how = h("div", { class: "howto hidden", text: t("In Safari, tap Share, then Add to Home Screen. Requests open in one tap and you stay signed in.") });
  const row = h("button", { class: "mini", "aria-expanded": "false" }, h("span", { class: "ico" }, icon("share")), h("span", { text: t("Add to Home Screen") }), h("span", { class: "go", text: "›" }));
  row.onclick = () => { const open = how.classList.toggle("hidden"); row.setAttribute("aria-expanded", String(!open)); };
  return h("div", {}, row, how);
}
function stepper(done) {
  const dot = (i) => h("div", { class: "s " + (i < done ? "d" : i === done ? "" : "o") }, i < done ? icon("check") : null);
  const line = (i) => h("div", { class: "l" + (i < done ? "" : " o") });
  return h("div", {}, h("div", { class: "steps", "aria-hidden": "true" }, dot(0), line(1), dot(1), line(2), dot(2)),
    h("div", { class: "slab" }, h("span", { text: t("Joined") }), h("span", { text: t("Accepted") }), h("span", { text: t("Ready") })),
    h("p", { class: "hidden", text: done >= 2 ? t("Step 2 of 3: accepted.") : t("Step 1 of 3: joined.") }));
}
function viewWaiting(accepted) {
  setTop({ gear: true });
  const friend = groupNames("");
  const mailRow = state.mail_requests
    ? h("div", { class: "mini" }, h("span", { class: "ico" }, icon("mail")), h("span", { text: accepted ? t("We'll email you when {friend} {asks}.", { friend: friend || t("a friend"), asks: friend ? asksVerb() : "asks" }) : t("We'll email you when it's your turn.") }))
    : h("button", { class: "mini", onclick: viewSettings }, h("span", { class: "ico" }, icon("mail")), h("span", { text: t("Turn on email to know when a friend needs your answer.") }), h("span", { class: "go", text: "›" }));
  show(
    h("div", { class: "c mt30" }, h("span", { class: "chip" }, friend ? h("span", { class: "av", text: initial(friend) }) : null, friend ? t("Group with {friend}", { friend }) : t("Join request sent"))),
    h("h1", { class: "c mt14", text: accepted ? t("Almost ready") : t("Waiting for {friend}", { friend: friend || t("your friend") }) }),
    stepper(accepted ? 2 : 1),
    h("p", { class: "sub c mt22" }, ...(accepted
      ? [t("You can approve 24 hours after joining."), h("br"), t("You can still choose Not now or Keep locked.")]
      : [t("{friend} accepts you in the app.", { friend: friend || t("Your friend") }), h("br"), t("You can approve 24 hours after that.")])),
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
      if (m.app_removed) off = t("Promise U may have been removed");
      else if (m.protection_off_since) {
        const mins = Math.max(1, Math.floor((Date.now() - new Date(m.protection_off_since).getTime()) / 60000));
        off = mins < 60 ? t("Protection off for {n} min", { n: mins }) : t("Protection off for {n} h", { n: Math.floor(mins / 60) });
      }
      return { name: nick(m.id), off, fresh: !!m.new_account };
    });
}

function groupStatusCard(list) {
  if (!list.length) return null;
  return h("div", {}, h("div", { class: "sec", text: t("Your group") }), h("div", { class: "card list" }, ...list.map((x) =>
    h("div", { class: "row" },
      h("span", { class: "av", text: initial(x.name) }),
      h("div", { class: "m" }, x.name, x.off ? h("small", { class: "bad", text: x.off }) : null),
      x.fresh ? h("span", { class: "pill n", text: t("New account") }) : null))));
}

function nick(id) {
  const m = (state.members || []).find((x) => x.id === id);
  return person(m && m.nickname);
}

/** 035 잠금 시간 값 「시작분,끝분,요일비트(bit0=일)」 또는 「ALWAYS」 → 「10 PM–7 AM · Weekdays」 (앱 lock_hours_text.dart 와 같게) */
function lockHoursText(code) {
  if (code === "ALWAYS") return t("all day, every day");
  const p = /^\d{1,4},\d{1,4},\d{1,4}$/.test(String(code || "")) ? String(code).split(",").map(Number) : [];
  if (p.length !== 3 || p[0] >= 1440 || p[1] >= 1440 || p[0] % 5 || p[1] % 5 || p[2] < 1 || p[2] > 127) return t("a new time");
  const clock = (m) => { const hr = Math.floor(m / 60), mm = m % 60; return t("{h} {ap}", { h: `${hr % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : KO ? "시" : ""}`, ap: t(hr < 12 ? "AM" : "PM") }); };
  const hours = p[0] === p[1] ? (p[0] === 0 ? t("all day") : t("24 hours from {time}", { time: clock(p[0]) })) : `${clock(p[0])}–${clock(p[1])}`;
  if (p[2] === 127) return hours;
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => t(d));
  const days = p[2] === 0x3e ? t("Weekdays") : p[2] === 0x41 ? t("Weekends") : names.filter((_, d) => p[2] & (1 << d)).join(", ");
  return `${hours} · ${days}`;
}

function changeText(kind, value) {
  if (kind === "RAISE_DAILY_LIMIT") return t("raise the daily limit to {n}", { n: value });
  if (kind === "MOVE_TO_SOLO") return t("move {app} to their Just me list", { app: appName(value) });
  if (kind === "UNBLOCK_SITE") return t("unblock the {app} website", { app: appName(value) });
  if (kind === "CHANGE_SCHEDULE") return t("change their Together lock hours to {hours}", { hours: lockHoursText(value) });
  return t("unblock {app}", { app: appName(value) });
}

/** Press and hold to approve (same 1.5 s gesture as the app). A tap alone does nothing. */
function holdButton(label, onDone) {
  const fill = h("i");
  const btn = h("button", { class: "hold", type: "button", "aria-label": t("{label}. Press and hold.", { label }) }, fill, h("span", { text: label }));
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
  // noDayWait = 그룹 약속 카드: 앱·서버(vote_goal·vote_goal_cancel)에 참여 24시간 제한이 없어 웹도 숨기지 않음. 그 밖 요청은 24시간 뒤에만
  const canApprove = !IS_ANDROID && (state.can_approve || r.noDayWait);
  const rq = h("div", { class: "rq" },
    r.reason ? h("div", { class: "reason", text: `“${r.reason}”` }) : null,
    r.note || null,
    r.vote ? h("p", { class: "vote", text: r.vote }) : null);
  if (r.until) {
    const left = minutesLeft(r.until);
    const pct = Math.max(0, Math.min(100, (left / (r.total || 30)) * 100));
    rq.append(h("div", { class: "trow" }, h("span", { text: t("Answer before it expires") }), h("b", { text: left > 0 ? t("{n} min left", { n: left }) : t("Expiring now") })),
      h("div", { class: "bar" }, h("i", { width: `${pct}%` })));
  }
  block.append(...[
    h("div", { class: "appic", "aria-hidden": "true" }, r.tile, h("span", { class: "av", text: initial(r.who) })),
    h("h1", { class: "c mt14", text: r.title }),
    h("p", { class: "sub s c", text: r.sub }),
    rq.childElementCount ? rq : null,
    done && done.kind === "err" ? errBox(done.d) : null,
    canApprove ? holdButton(r.holdLabel, () => run(r.approve)) : null,
    h("button", { class: "btn ghost", text: r.declineLabel || t("Not now"), onclick: () => run(r.decline) }),
    h("p", { class: "hint c", text: canApprove ? (r.holdHint || t("Hold for 1.5 seconds to approve."))
      : IS_ANDROID ? t("On Android, approve in the Promise U app.")
      : t("You can approve 24 hours after joining the group. You can still choose {choice}.", { choice: r.declineLabel || t("Not now") }) }),
  ].filter(Boolean));
  return block;
}

const EXPIRED = { kind: "no", t: t("Expired"), d: t("This request expired before it was answered.") };

// 059 「못 지키면」: 할 일 글과 기준. 웹 친구는 놓친 날을 세지 않음(앱이 없어 확인 불가)
function penaltyNote(g) {
  const limit = t(g.limit === 1 ? "{limit} request a day" : "{limit} requests a day", { limit: g.limit });
  const allowed = t(g.allowed === 0 ? "no missed days" : g.allowed === 1 ? "up to 1 missed day" : "up to {allowed} missed days", { allowed: g.allowed });
  return h("div", {},
    h("p", { class: "vote", text: t("If someone misses") }),
    h("div", { class: "reason", text: g.penalty }),
    h("p", { class: "vote", text: t("{limit} · {allowed}. Only friends on the Android app are counted.", { limit, allowed }) }));
}

function pendingBlocks(p) {
  const out = [];
  for (const r of p.unlock) {
    const who = nick(r.requester_id), app = appName(r.target_package);
    const key = "unlock:" + r.id;
    const note = h("input", { type: "text", maxlength: "100", placeholder: t("Add a note (optional)"), "aria-label": t("A note for {who}", { who }), value: notes.get(key) || "" });
    note.oninput = () => notes.set(key, note.value);
    const msg = () => note.value.trim() || null;
    out.push(requestBlock({
      key, who, tile: initial(app), title: t("{who} wants {n} min", { who, n: r.duration_minutes }),
      sub: t("on {app} · asked {time}", { app, time: time12(r.requested_at) }), reason: r.reason,
      note: h("label", { class: "notewrap" }, icon("heart"), note),
      until: new Date(new Date(r.requested_at).getTime() + 30 * 60000), total: 30,
      holdLabel: t("Hold to unlock"), declineLabel: t("Keep locked"), holdHint: t("Hold for 1.5 seconds to unlock."),
      approve: async () => {
        const res = await rpc("decide_unlock_request", { request_id: r.id, approve: true, message: msg() });
        if (res === "expired") return EXPIRED;
        return { kind: "ok", t: t("Unlocked"), d: t("{who} can use {app} until {time}.", { who, app, time: time12(Date.now() + r.duration_minutes * 60000) }) };
      },
      decline: async () => {
        const res = await rpc("decide_unlock_request", { request_id: r.id, approve: false, message: msg() });
        return res === "expired" ? EXPIRED : { kind: "no", t: t("Kept locked"), d: t("{app} stays locked for {who}.", { app, who }) };
      },
    }));
  }
  for (const c of p.change) {
    const who = nick(c.requester_id), what = changeText(c.kind, c.value);
    out.push(requestBlock({
      key: "change:" + c.id, who, tile: c.kind === "RAISE_DAILY_LIMIT" ? "+" : c.kind === "CHANGE_SCHEDULE" ? "◷" : initial(appName(c.value)),
      title: t("{who} wants a change", { who }), sub: t("{what} · asked {time}", { what: cap(what), time: time12(c.requested_at) }), reason: c.reason,
      until: new Date(new Date(c.requested_at).getTime() + 30 * 60000), total: 30,
      holdLabel: t("Hold to approve"),
      approve: async () => (await rpc("decide_change_request", { change_id: c.id, approve: true })) === "expired"
        ? EXPIRED : { kind: "ok", t: t("Approved"), d: t("{who} can {what}.", { who, what }) },
      decline: async () => (await rpc("decide_change_request", { change_id: c.id, approve: false })) === "expired"
        ? EXPIRED : { kind: "no", t: t("Not now"), d: t("{who} will keep things as they are.", { who }) },
    }));
  }
  for (const c of p.chip) {
    const who = nick(c.requester_id), cat = CHIP_NAMES[c.category] || t("a category");
    const app = c.kind === "CAT_APP_OFF" ? chipAppName(c) : null;
    const what = app ? t("unblock {app} ({cat})", { app, cat }) : t("stop blocking {cat}", { cat });
    const decide = (approve) => rpc("decide_category_request", { req_id: c.id, approve });
    out.push(requestBlock({
      key: "chip:" + c.id, who, tile: initial(app || cat),
      title: t("{who} wants a change", { who }), sub: t("{what} · asked {time}", { what: cap(what), time: time12(c.requested_at) }), reason: c.reason,
      until: new Date(new Date(c.requested_at).getTime() + 30 * 60000), total: 30,
      holdLabel: t("Hold to approve"),
      approve: async () => (await decide(true)) === "expired" ? EXPIRED : { kind: "ok", t: t("Approved"), d: t("{who} can {what}.", { who, what }) },
      decline: async () => (await decide(false)) === "expired" ? EXPIRED : { kind: "no", t: t("Not now"), d: t("{who} will keep things as they are.", { who }) },
    }));
  }
  for (const a of p.cheat) {
    const who = a.nickname ? person(a.nickname) : nick(a.user_id);
    out.push(requestBlock({
      key: "cheat:" + a.id, who, tile: "★", title: t("{who} wants a Cheat Day", { who }), sub: t("For {day}", { day: dayText(a.day) }),
      vote: t("Everyone in the group needs to approve."), holdLabel: t("Hold to approve"),
      approve: async () => {
        const r = await rpc("vote_cheat_day", { cheat: a.id, agree: true });
        if (r === "too_new") throw new Error("too_new");
        return { kind: "ok", t: t("Approved"), d: r === "approved" ? t("The Cheat Day is set.") : t("Waiting for the others.") };
      },
      decline: async () => { await rpc("vote_cheat_day", { cheat: a.id, agree: false }); return { kind: "no", t: t("Not now"), d: t("No Cheat Day on {day}.", { day: dayText(a.day) }) }; },
    }));
  }
  if (p.goal) {
    const g = p.goal, who = nick(g.proposed_by);
    out.push(requestBlock({
      key: "goal:" + g.id, who, tile: "◎", title: t("{who} proposed a goal", { who }),
      sub: t(g.penalty ? "{days} days for “{reward}”" : "{days} days in a row for “{reward}”", { days: g.target_days, reward: g.reward }),
      note: g.penalty ? penaltyNote(g) : null,
      vote: t("Everyone in the group needs to agree."), holdLabel: t("Hold to agree"), noDayWait: true,
      approve: async () => {
        // 「못 지키면」 글을 위에 보여 줬을 때만 「봤음」을 함께 보냄(없으면 서버가 승인을 막음)
        const res = await rpc("vote_goal", { goal: g.id, agree: true, ...(g.penalty ? { seen_penalty: true } : {}) });
        if (res === "expired") return EXPIRED;
        if (res === "already") return { kind: "no", t: t("Already closed"), d: t("This goal is no longer waiting for answers.") };
        return { kind: "ok", t: t("Agreed"), d: t("Thanks for backing the group goal.") };
      },
      decline: async () => { await rpc("vote_goal", { goal: g.id, agree: false }); return { kind: "no", t: t("Not now"), d: t("The goal won't start.") }; },
    }));
  }
  if (p.goalCancel) {
    const g = p.goalCancel, who = nick(g.cancel.proposed_by);
    const closed = { kind: "no", t: t("Already closed"), d: t("This cancel request is no longer open.") };
    const answer = (agree) => rpc("vote_goal_cancel", { goal: g.id, agree });
    out.push(requestBlock({
      key: "goalcancel:" + g.cancel.expires_at + ":" + g.id, who, tile: "◎", title: t("{who} wants to cancel", { who }), sub: t("The promise for “{reward}”", { reward: g.reward }),
      note: penaltyNote(g),
      vote: t("Everyone has to agree within 48 hours."), holdLabel: t("Hold to agree"), declineLabel: t("Keep going"), noDayWait: true,
      approve: async () => {
        const res = await answer(true);
        if (res === "cancelled") return { kind: "ok", t: t("Canceled"), d: t("The promise is canceled.") };
        return res === "ok" ? { kind: "ok", t: t("Agreed"), d: t("Waiting for the others.") } : closed;
      },
      decline: async () => (await answer(false)) === "declined" ? { kind: "no", t: t("Keeping it"), d: t("The promise continues.") } : closed,
    }));
  }
  for (const r of p.removals) {
    const who = nick(r.proposed_by), target = nick(r.target);
    out.push(requestBlock({
      key: "removal:" + r.id, who, tile: initial(target), title: t("Remove {target}?", { target }), sub: t("{who} suggested it", { who }),
      vote: t("One more member needs to agree."), holdLabel: t("Hold to agree"),
      approve: async () => { await rpc("respond_removal", { removal_id: r.id, agree: true }); return { kind: "ok", t: t("Agreed"), d: t("{target} will be removed from the group.", { target }) }; },
      decline: async () => { await rpc("respond_removal", { removal_id: r.id, agree: false }); return { kind: "no", t: t("Not now"), d: t("{target} stays in the group.", { target }) }; },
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

const UNLOCK_PILL = { APPROVED: ["g", t("Unlocked")], REJECTED: ["r", t("Kept locked")] };
const STATUS_PILL = { APPROVED: ["g", t("Approved")], REJECTED: ["r", t("Not now")], EXPIRED: ["n", t("Expired")], CANCELLED: ["n", t("Cancelled")], PENDING: ["b", t("Waiting")] };
function historyCard(items) {
  if (!items.length) return null;
  const many = others().length > 1;
  return h("div", {}, h("div", { class: "sec", text: t("Recent") }), h("div", { class: "card list" }, ...items.map((x) => {
    const what = x.type === "UNLOCK" ? t("{n} min of {app}", { n: x.duration_minutes, app: appName(x.target_package) }) : cap(changeText(x.change_kind, x.value));
    const [pc, pt] = (x.type === "UNLOCK" && UNLOCK_PILL[x.status]) || STATUS_PILL[x.status] || ["n", cap(String(x.status || "").toLowerCase())];
    const decided = x.status === "APPROVED" || x.status === "REJECTED";
    const dev = DEVICE_LABEL[x.decided_device] || "";
    const withDev = (who) => (dev ? t("{who} {device}", { who, device: dev }) : who);
    const by = !decided ? null : x.decided_by === me.id ? h("b", { text: withDev(t("You")) }) : withDev(person(x.decided_by_nickname));
    return h("div", { class: "row" },
      h("div", { class: "m" }, many ? `${person(x.requester_nickname)} · ${what}` : what,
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
      h("span", { text: t("That request has already been answered or has expired.") + (deepLink.open === "unlock" ? " " + t("You can see it in History.") : "") })); // 칩 요청은 기록에 없음(053)
  }
  // Inside the first 24 hours with nothing to decline: show the stepper instead of an empty list
  if (!state.can_approve && !blocks.length && !answered.length && !IS_ANDROID) return viewWaiting(true);
  setTop({ title: t("Requests"), gear: true });
  const friend = groupNames("a friend");
  show(
    IS_ANDROID ? h("a", { class: "mini", href: PLAY_URL, rel: "noopener" }, h("span", { class: "ico" }, icon("phone")),
      h("span", { text: t("On Android, approve in the Promise U app. Get it on Google Play.") }), h("span", { class: "go", text: "›" })) : null,
    gone,
    groupStatusCard(p.status),
    ...answered,
    ...(blocks.length ? blocks : [h("div", { class: "empty" }, h("div", { class: "ic" }, icon("shield")),
      h("div", { class: "t", text: t("No requests right now") }),
      h("p", { class: "hint", text: state.mail_requests ? t("We'll email you when {friend} {asks}.", { friend, asks: asksVerb() }) : t("Requests show up here when {friend} {asks}.", { friend, asks: asksVerb() }) }))]),
    historyCard(p.history),
  );
}

// ---------- 6. settings ----------
function viewSettings() {
  stopTimer();
  setTop({ back: render, title: t("Settings") });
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
  const group = state.member_status === "ACTIVE" ? (friend ? t("Group with {friend}", { friend }) : t("In a group"))
    : state.member_status ? t("Join request sent") : t("Not in a group yet");
  const how = h("div", { class: "howto hidden", text: t("In Safari, tap Share, then Add to Home Screen. Requests open in one tap and you stay signed in.") });
  const a2hs = SHOW_A2HS ? h("button", { class: "row", "aria-expanded": "false" }, h("span", { class: "m", text: t("Add to Home Screen") }), h("span", { class: "go", text: "›" })) : null;
  if (a2hs) a2hs.onclick = () => { const closed = how.classList.toggle("hidden"); a2hs.setAttribute("aria-expanded", String(!closed)); };
  show(
    h("div", { class: "card profile" }, h("span", { class: "av me", text: initial(state.nickname) }),
      h("div", { class: "m" }, h("div", { class: "n", text: state.nickname || "" }), h("p", { class: "hint", text: `${(me && me.email) || ""} · ${group}` }))),
    h("div", { class: "sec", text: t("Email me") }),
    h("div", { class: "card list" },
      toggleRow(t("When a friend asks"), null, state.mail_requests, (v) => rpc("set_mail_prefs", { requests: v, weekly: state.mail_weekly })),
      toggleRow(t("Weekly summary"), t("Mondays, how the group did"), state.mail_weekly, (v) => rpc("set_mail_prefs", { requests: state.mail_requests, weekly: v })),
      toggleRow(t("When the iPhone app is ready"), null, state.iphone_notify, (v) => rpc("set_iphone_notify", { turn_on: v }))),
    msg,
    h("div", { class: "sec", text: t("Account") }),
    h("div", { class: "card list" }, a2hs,
      h("button", { class: "row", text: t("Sign out"), onclick: async () => { await sb.auth.signOut(); location.replace("./"); } }),
      state.member_status ? h("button", { class: "row", text: state.member_status === "ACTIVE" ? t("Leave group") : t("Cancel join request"), onclick: confirmLeave }) : null,
      h("button", { class: "row red", text: t("Delete account"), onclick: () => confirmDelete() })),
    a2hs ? how : null,
    h("div", { class: "bottom" }, links()),
  );
}

function confirmLeave() {
  stopTimer();
  setTop({ back: viewSettings, title: "" });
  const msg = h("div");
  const leave = h("button", { class: "btn danger", text: state.member_status === "ACTIVE" ? t("Leave group") : t("Cancel request") });
  leave.onclick = async () => {
    leave.disabled = true;
    try { await rpc("leave_group"); localStorage.removeItem("pu-from"); await refresh(); } catch (e) { msg.replaceChildren(errBox(errorText(e))); leave.disabled = false; }
  };
  // 신청 취소는 대기 시간이 없음(023 leave_group: PENDING 은 지우기만) → 글을 따로
  const active = state.member_status === "ACTIVE";
  show(
    h("h1", { text: active ? t("Leave this group?") : t("Cancel your join request?") }),
    h("p", { class: "sub", text: active
      ? t("Your friends will no longer be able to send you requests. You can join a group again 24 hours after leaving.")
      : t("Your join request will be canceled.") }),
    msg,
    h("div", { class: "bottom" },
      leave,
      h("button", { class: "btn ghost", text: active ? t("Stay in group") : t("Keep request"), onclick: viewSettings })),
  );
}

function confirmDelete(back = viewSettings) {
  stopTimer();
  setTop({ back, title: "" });
  const typed = h("input", { class: "field", type: "text", placeholder: "DELETE", autocapitalize: "characters", "aria-label": t("Type DELETE to confirm") });
  const msg = h("div");
  const btn = h("button", { class: "btn danger", text: t("Delete my account") });
  btn.onclick = async () => {
    if (typed.value.trim().toUpperCase() !== "DELETE") { msg.replaceChildren(errBox(t("Please type DELETE to confirm."))); return; }
    btn.disabled = true;
    try {
      await rpc("delete_my_account"); await sb.auth.signOut().catch(() => {});
      setTop({});
      show(h("h1", { class: "mt30", text: t("Your account was deleted") }), h("p", { class: "sub", text: t("Thank you for supporting your friend.") }));
    } catch (e) { msg.replaceChildren(errBox(errorText(e))); btn.disabled = false; }
  };
  show(
    h("h1", { text: t("Delete your account?") }),
    h("p", { class: "sub", text: t("This removes you from the group and deletes your account and email address from Promise U. This can't be undone.") }),
    h("label", { class: "lbl", text: t("Type DELETE to confirm") }), typed, msg,
    h("div", { class: "bottom" }, btn, h("button", { class: "btn ghost", text: t("Cancel"), onclick: back })),
  );
}

// ---------- main ----------
function viewError(e) {
  setTop({});
  show(errBox(errorText(e)), h("div", { class: "bottom" }, h("button", { class: "btn", text: t("Try again"), onclick: () => refresh() })));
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
