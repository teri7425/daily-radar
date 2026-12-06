/*!
 * Daily Radar 공통 화면 잠금 (lock.js)
 * -------------------------------------------------------------
 * LOCK_HASH 가 비어 있으면 아무 동작도 하지 않습니다.
 * 비밀번호 해시(SHA-256, "daily-radar-lock:" + 입력값)를 채우면
 *  - 127.0.0.1 / localhost : 로컬 QA용 자동 통과
 *  - localStorage["dr_unlocked_hash"] === LOCK_HASH : 통과(한 번 입력하면 기억)
 *  - 그 외 : 전체화면 잠금 오버레이 표시
 * 주의: 화면을 가리는 용도이며, GitHub에 올라간 소스 자체를 숨기지는 않습니다.
 */
(function () {
  "use strict";

  var LOCK_HASH = ""; // ← 비밀번호 설정 시 SHA-256 해시(64자 hex)를 넣습니다. 비어 있으면 잠금 없음.
  if (!LOCK_HASH) return;

  var host = location.hostname;
  if (host === "127.0.0.1" || host === "localhost" || host === "") return; // 로컬 QA 자동 통과

  var STORE_KEY = "dr_unlocked_hash";
  var PREFIX = "daily-radar-lock:";

  try {
    if (localStorage.getItem(STORE_KEY) === LOCK_HASH) return; // 이미 이 브라우저에서 해제됨
  } catch (e) { /* 저장소 차단 시 잠금 화면으로 진행 */ }

  var doc = document;
  var root = doc.documentElement;

  // 잠금 전 콘텐츠 깜빡임 방지
  root.className = (root.className ? root.className + " " : "") + "dr-lock-pending";
  var pre = doc.createElement("style");
  pre.id = "dr-lock-style";
  pre.textContent =
    "html.dr-lock-pending body{visibility:hidden!important}" +
    "html.dr-lock-pending{overflow:hidden!important;background:#0B0D0E!important}" +
    "#dr-lock{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;" +
    "padding:24px;background:#0B0D0E;color:#F2F0E9;visibility:visible!important;" +
    "font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;" +
    "-webkit-font-smoothing:antialiased;box-sizing:border-box}" +
    "#dr-lock *{box-sizing:border-box}" +
    "#dr-lock .dr-card{width:100%;max-width:360px;text-align:center}" +
    "#dr-lock .dr-brand{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;" +
    "letter-spacing:.26em;text-transform:uppercase;color:#34E0A1;margin:0 0 22px}" +
    "#dr-lock .dr-mark{width:44px;height:44px;margin:0 auto 18px;border:1px solid rgba(52,224,161,.45);" +
    "border-radius:12px;display:flex;align-items:center;justify-content:center;color:#34E0A1;font-size:20px}" +
    "#dr-lock h1{font-size:20px;line-height:1.35;font-weight:600;margin:0 0 8px;letter-spacing:-.01em;color:#F2F0E9}" +
    "#dr-lock p{font-size:13px;line-height:1.6;color:#A3A8A7;margin:0 0 22px;word-break:keep-all}" +
    "#dr-lock form{display:flex;flex-direction:column;gap:10px}" +
    "#dr-lock input{width:100%;height:48px;padding:0 14px;border-radius:10px;border:1px solid rgba(242,240,233,.16);" +
    "background:#151A1B;color:#F2F0E9;font-size:16px;letter-spacing:.06em;outline:none;text-align:center}" +
    "#dr-lock input:focus{border-color:#34E0A1;box-shadow:0 0 0 3px rgba(52,224,161,.15)}" +
    "#dr-lock button{width:100%;height:48px;border:0;border-radius:10px;background:#34E0A1;color:#06231A;" +
    "font-size:15px;font-weight:700;letter-spacing:.01em;cursor:pointer}" +
    "#dr-lock button:disabled{opacity:.65;cursor:default}" +
    "#dr-lock .dr-err{min-height:18px;margin:2px 0 0;font-size:12.5px;color:#E0B055}" +
    "#dr-lock .dr-foot{margin:22px 0 0;font-size:12px;line-height:1.6;color:#6E7675;word-break:keep-all}" +
    "#dr-lock.dr-shake .dr-card{animation:dr-shake .32s ease}" +
    "@keyframes dr-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}";
  (doc.head || root).appendChild(pre);

  function hex(buf) {
    var b = new Uint8Array(buf), s = "", i;
    for (i = 0; i < b.length; i++) s += (b[i] < 16 ? "0" : "") + b[i].toString(16);
    return s;
  }

  function sha256Hex(text) {
    var data = new TextEncoder().encode(text);
    return crypto.subtle.digest("SHA-256", data).then(hex);
  }

  function build() {
    if (!doc.body) return;
    if (doc.getElementById("dr-lock")) return;

    var wrap = doc.createElement("div");
    wrap.id = "dr-lock";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "앱 잠금");
    wrap.innerHTML =
      '<div class="dr-card">' +
        '<p class="dr-brand">Daily Radar</p>' +
        '<div class="dr-mark" aria-hidden="true">🔒</div>' +
        '<h1>비공개 앱입니다</h1>' +
        '<p>비밀번호를 입력해 주세요.<br>이 브라우저에서는 한 번 입력하면 기억합니다.</p>' +
        '<form autocomplete="off" novalidate>' +
          '<input type="password" name="dr-pass" autocomplete="current-password" ' +
            'inputmode="text" placeholder="비밀번호" aria-label="비밀번호" maxlength="64">' +
          '<button type="submit">잠금 해제</button>' +
          '<p class="dr-err" role="alert" aria-live="polite"></p>' +
        '</form>' +
        '<p class="dr-foot">본인 폰에서만 열리는 개인용 화면입니다.<br>비밀번호를 잊으셨다면 앱 관리자에게 문의해 주세요.</p>' +
      '</div>';
    doc.body.appendChild(wrap);

    var form = wrap.querySelector("form");
    var input = wrap.querySelector("input");
    var btn = wrap.querySelector("button");
    var err = wrap.querySelector(".dr-err");

    try { input.focus(); } catch (e) {}

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var val = (input.value || "").trim();
      if (!val) { err.textContent = "비밀번호를 입력해 주세요."; return; }
      if (!(window.crypto && crypto.subtle && window.TextEncoder)) {
        err.textContent = "이 브라우저에서는 잠금 해제를 지원하지 않습니다. HTTPS 주소로 열어 주세요.";
        return;
      }
      btn.disabled = true;
      err.textContent = "";
      sha256Hex(PREFIX + val).then(function (h) {
        if (h === LOCK_HASH) {
          try { localStorage.setItem(STORE_KEY, LOCK_HASH); } catch (e) {}
          unlock();
        } else {
          btn.disabled = false;
          err.textContent = "비밀번호가 맞지 않습니다. 다시 입력해 주세요.";
          wrap.classList.remove("dr-shake");
          void wrap.offsetWidth;
          wrap.classList.add("dr-shake");
          input.value = "";
          try { input.focus(); } catch (e) {}
        }
      }).catch(function () {
        btn.disabled = false;
        err.textContent = "확인 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.";
      });
    });
  }

  function unlock() {
    var wrap = doc.getElementById("dr-lock");
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    root.className = root.className.replace(/\s*dr-lock-pending/g, "").replace(/^\s+/, "");
    var st = doc.getElementById("dr-lock-style");
    if (st && st.parentNode) st.parentNode.removeChild(st);
    doc.dispatchEvent(new CustomEvent("dr:unlocked"));
  }

  if (doc.body) build();
  else doc.addEventListener("DOMContentLoaded", build);
})();
