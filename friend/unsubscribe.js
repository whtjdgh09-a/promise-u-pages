// One-step email opt-out from the link at the bottom of every Promise U email (no sign-in).
// A button press is required so that mail scanners opening the link don't unsubscribe anyone.
"use strict";
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error("framed"); } // review 3
(function () {
  const URL_ = "https://gehmlmbzzdxesswlshbv.supabase.co/rest/v1/rpc/mail_unsubscribe";
  const KEY = "sb_publishable_Dg7jTakF5SVp1vCqc5BIzA_Xf30bcSw"; // public key, same as the app
  const q = new URLSearchParams(location.search);
  const token = (q.get("t") || "").toLowerCase();
  const w = q.get("w");
  const what = w === "weekly" ? "weekly" : w === "comeback" ? "comeback" : "all";
  // Review 4: take the token out of the address bar and history once read
  history.replaceState(null, "", location.pathname + (what === "all" ? "" : "?w=" + what));
  const $ = (id) => document.getElementById(id);
  const label = what === "weekly" ? "Stop weekly summaries"
    : what === "comeback" ? "Turn off come-back emails" : "Stop all Promise U emails";
  $("title").textContent = label;
  if (!/^[0-9a-f]{64}$/.test(token)) {
    $("desc").textContent = "This link is incomplete. Please use the link from your most recent Promise U email.";
    return;
  }
  $("desc").textContent = what === "weekly"
    ? "You'll stop getting the weekly summary. You'll still get an email when a friend asks for your approval."
    : what === "comeback"
      ? "You'll stop getting the email that Promise U sends if it is removed from your phone. Other Promise U emails aren't changed."
      : "You'll stop getting all Promise U emails, including when a friend asks for your approval.";
  if (what === "comeback") {
    const hint = document.querySelector(".hint");
    if (hint) hint.textContent = "You can turn this email back on anytime in the Promise U app: Settings, Come-back email.";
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
    msg.textContent = ok ? "Done. Your email settings were updated." : "We couldn't update your settings. Please try again, or contact promiseu.help@chekcheki.kr.";
    $("msg").replaceChildren(msg);
    if (ok) btn.classList.add("hidden"); else btn.disabled = false;
  });
})();
