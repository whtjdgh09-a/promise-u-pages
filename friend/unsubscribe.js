// One-step email opt-out from the link at the bottom of every Promise U email (no sign-in).
// A button press is required so that mail scanners opening the link don't unsubscribe anyone.
"use strict";
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error("framed"); } // review 3
(function () {
  const KO = /^ko\b/i.test(navigator.language || ""); // same rule as app.js
  const L = (en, ko) => (KO ? ko : en);
  const URL_ = "https://gehmlmbzzdxesswlshbv.supabase.co/rest/v1/rpc/mail_unsubscribe";
  const KEY = "sb_publishable_Dg7jTakF5SVp1vCqc5BIzA_Xf30bcSw"; // public key, same as the app
  const q = new URLSearchParams(location.search);
  const token = (q.get("t") || "").toLowerCase();
  const w = q.get("w");
  const what = w === "weekly" ? "weekly" : w === "comeback" ? "comeback" : "all";
  // Review 4: take the token out of the address bar and history once read
  history.replaceState(null, "", location.pathname + (what === "all" ? "" : "?w=" + what));
  const $ = (id) => document.getElementById(id);
  if (KO) { // unsubscribe.html is written in English
    document.documentElement.lang = "ko";
    document.title = "Promise U 메일 설정";
    const home = document.createElement("a");
    home.href = "./"; home.textContent = "Promise U 친구용 웹";
    $("again").replaceChildren(home, "에서 언제든 메일을 다시 켤 수 있어요.");
    const [privacy, contact] = document.querySelectorAll(".links a");
    privacy.href = "../privacy.html#ko"; privacy.textContent = "개인정보 처리방침";
    contact.textContent = "문의";
  }
  const label = what === "weekly" ? L("Stop weekly summaries", "주간 요약 그만 받기")
    : what === "comeback" ? L("Turn off come-back emails", "복귀 안내 메일 끄기") : L("Stop all Promise U emails", "Promise U 메일 모두 그만 받기");
  $("title").textContent = label;
  if (!/^[0-9a-f]{64}$/.test(token)) {
    $("desc").textContent = L("This link is incomplete. Please use the link from your most recent Promise U email.", "링크가 올바르지 않아요. 가장 최근에 받은 Promise U 메일의 링크를 눌러 주세요.");
    return;
  }
  $("desc").textContent = what === "weekly"
    ? L("You'll stop getting the weekly summary. You'll still get an email when a friend asks for your approval.", "주간 요약 메일을 더는 보내지 않아요. 친구가 승인을 요청할 때 보내는 메일은 계속 받아요.")
    : what === "comeback"
      ? L("You'll stop getting the email that Promise U sends if it is removed from your phone. Other Promise U emails aren't changed.", "휴대폰에서 Promise U가 삭제되면 보내는 메일을 더는 보내지 않아요. 다른 메일은 그대로예요.")
      : L("You'll stop getting all Promise U emails, including when a friend asks for your approval.", "친구가 승인을 요청할 때 보내는 메일을 포함해 Promise U 메일을 모두 더는 보내지 않아요.");
  if (what === "comeback") {
    const hint = document.querySelector(".hint");
    if (hint) hint.textContent = L("You can turn this email back on anytime in the Promise U app: Settings, Come-back email.", "Promise U 앱 설정의 「복귀 안내 메일」에서 언제든 다시 켤 수 있어요.");
  }
  const btn = $("go");
  btn.textContent = label;
  btn.classList.remove("hidden");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    let ok = false;
    try {
      const res = await fetch(URL_, {
        method: "POST",
        headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ token, what }),
      });
      ok = res.ok && (await res.json()) === true;
    } catch (_) { ok = false; }
    const msg = document.createElement("div");
    msg.className = ok ? "ok" : "err";
    msg.textContent = ok ? L("Done. Your email settings were updated.", "메일 설정을 바꿨어요.") : L("We couldn't update your settings. Please try again, or contact promiseu.help@chekcheki.kr.", "설정을 바꾸지 못했어요. 다시 시도하거나 promiseu.help@chekcheki.kr로 문의해 주세요.");
    $("msg").replaceChildren(msg);
    if (ok) btn.classList.add("hidden"); else btn.disabled = false;
  });
})();
