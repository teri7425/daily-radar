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

  var LOCK_HASH = "323650b686ed6e9b3420d218c4caeec6b8b040b947d4b3a409ea8af6c9781bcf"; // ← 비밀번호 설정 시 SHA-256 해시(64자 hex)를 넣습니다. 비어 있으면 잠금 없음.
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

  // UTF-8 인코딩 (TextEncoder 없는 구형 웹뷰 폴백)
  function utf8Bytes(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    var out = [], i, c, c2, cp;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length && (c2 = str.charCodeAt(i + 1)) >= 0xDC00 && c2 <= 0xDFFF) {
        cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
        i++;
      } else {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return new Uint8Array(out);
  }

  // 순수 JS SHA-256 (crypto.subtle 이 없거나 실패하는 모바일 웹뷰 폴백)
  function pureSha256Hex(str) {
    var bytes = utf8Bytes(str);
    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var l = bytes.length;
    var bitLenHi = Math.floor((l * 8) / 0x100000000);
    var bitLenLo = (l * 8) >>> 0;
    var padLen = ((l + 8) >>> 6 << 6) + 64;
    var m = new Uint8Array(padLen);
    m.set(bytes);
    m[l] = 0x80;
    var dv = new DataView(m.buffer);
    dv.setUint32(padLen - 8, bitLenHi, false);
    dv.setUint32(padLen - 4, bitLenLo, false);
    var W = new Uint32Array(64);
    var i, t, a, b, c, d, e, f, g, h, s0, s1, S0, S1, ch, maj, temp1, temp2;
    for (i = 0; i < padLen; i += 64) {
      for (t = 0; t < 16; t++) W[t] = dv.getUint32(i + t * 4, false);
      for (t = 16; t < 64; t++) {
        s0 = ((W[t-15]>>>7)|(W[t-15]<<25)) ^ ((W[t-15]>>>18)|(W[t-15]<<14)) ^ (W[t-15]>>>3);
        s1 = ((W[t-2]>>>17)|(W[t-2]<<15)) ^ ((W[t-2]>>>19)|(W[t-2]<<13)) ^ (W[t-2]>>>10);
        W[t] = (W[t-16] + s0 + W[t-7] + s1) >>> 0;
      }
      a=H[0]; b=H[1]; c=H[2]; d=H[3]; e=H[4]; f=H[5]; g=H[6]; h=H[7];
      for (t = 0; t < 64; t++) {
        S1 = ((e>>>6)|(e<<26)) ^ ((e>>>11)|(e<<21)) ^ ((e>>>25)|(e<<7));
        ch = (e & f) ^ ((~e) & g);
        temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
        S0 = ((a>>>2)|(a<<30)) ^ ((a>>>13)|(a<<19)) ^ ((a>>>22)|(a<<10));
        maj = (a & b) ^ (a & c) ^ (b & c);
        temp2 = (S0 + maj) >>> 0;
        h=g; g=f; f=e; e=(d+temp1)>>>0; d=c; c=b; b=a; a=(temp1+temp2)>>>0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    var s = "", k;
    for (k = 0; k < 8; k++) s += ("0000000" + H[k].toString(16)).slice(-8);
    return s;
  }

  function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
      try {
        var data = utf8Bytes(text);
        return window.crypto.subtle.digest("SHA-256", data).then(hex).catch(function () {
          return pureSha256Hex(text);
        });
      } catch (e) { /* 폴백으로 진행 */ }
    }
    return Promise.resolve(pureSha256Hex(text));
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
