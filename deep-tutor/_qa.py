#!/usr/bin/env python3
"""DeepTutor English — 390x844 Playwright QA."""
import json, os, re, subprocess, sys, time, hashlib
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = 8899
URL = f"http://127.0.0.1:{PORT}/deep-tutor/"
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

results = {"console": [], "pageerrors": [], "overflow": {}, "green_small": {}, "steps": []}
def log(msg): print(msg, flush=True)
def step(name, ok, extra=""):
    results["steps"].append({"name": name, "ok": bool(ok), "extra": extra})
    log(("PASS " if ok else "FAIL ") + name + (" · " + str(extra) if extra else ""))

GREEN_SCAN = """
() => {
  const isGreen = c => {
    const m = String(c).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
    if (!m) return false;
    const r=+m[1], g=+m[2], b=+m[3];
    return g > 120 && g > r + 40 && g > b + 20;
  };
  const out = [];
  document.querySelectorAll('*').forEach(el => {
    if (!el.textContent || !el.textContent.trim()) return;
    const direct = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
    if (!direct) return;
    if (!el.getClientRects().length) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const fs = parseFloat(cs.fontSize);
    if (isGreen(cs.color) && fs < 12) {
      out.push({tag: el.tagName, cls: String(el.className).slice(0,50), fs: fs, text: el.textContent.trim().slice(0,50), color: cs.color});
    }
  });
  return out;
}
"""
OVERFLOW = """
() => {
  const de = document.documentElement;
  const bad = [];
  document.querySelectorAll('*').forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    if (r.right > 391.5 || r.left < -1.5) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' && cs.display === 'none') return;
      bad.push({tag: el.tagName, cls: String(el.className).slice(0,40), left: Math.round(r.left), right: Math.round(r.right)});
    }
  });
  return {sw: de.scrollWidth, cw: de.clientWidth, bad: bad.slice(0, 12)};
}
"""

def scan(page, key):
    results["green_small"][key] = page.evaluate(GREEN_SCAN)
    results["overflow"][key] = page.evaluate(OVERFLOW)

def main():
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                              cwd=os.path.dirname(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True, locale="ko-KR")
            page = ctx.new_page()
            page.on("console", lambda m: results["console"].append({"type": m.type, "text": m.text}) if m.type in ("error", "warning") else None)
            page.on("pageerror", lambda e: results["pageerrors"].append(str(e)))
            page.goto(URL, wait_until="networkidle")
            page.wait_for_timeout(600)
            scan(page, "tutor-top")

            # 기본 화면
            step("title", page.title().startswith("DeepTutor"), page.title())
            step("hero percent", page.inner_text("#heroPct") == "0%", page.inner_text("#heroPct"))
            step("builtin cards", page.locator("#builtinList .lesson-card").count() == 3, page.locator("#builtinList .lesson-card").count())
            step("manifest link 200", page.evaluate("fetch('./manifest.json').then(r=>r.status)") == 200)
            step("icon 192 load", page.evaluate("() => new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth);i.onerror=()=>r(0);i.src='./icon-192.png'})") == 192)

            # 탭 전환 + 스캔
            for tab in ["quiz", "notebook", "tutor"]:
                page.click(f'.tab[data-tab="{tab}"]')
                page.wait_for_timeout(350)
                step(f"tab {tab}", page.locator(f"#screen-{tab}").is_visible())
                scan(page, f"tab-{tab}")

            # 내장 레슨 열기
            page.locator("#builtinList .lesson-card").first.click()
            page.wait_for_timeout(500)
            step("lesson overlay", page.locator("#screen-lesson").is_visible())
            step("lesson reading lines", page.locator("#lessonPanel .read-line").count() == 10, page.locator("#lessonPanel .read-line").count())
            scan(page, "lesson-step1")
            page.screenshot(path=os.path.join(OUT, "deeptutor-lesson-step1.png"))

            # ==================== 4개국 억양 + 쉐도잉 (레슨 자료 읽기 단계) ====================
            step("shadow bar visible on reading step", page.locator("#lessonShadow .sh-bar").count() == 1 and page.locator("#lessonShadow").is_visible())
            accs = page.evaluate("() => Array.from(document.querySelectorAll('#lessonShadow [data-sh-accent]')).map(b => [b.getAttribute('data-sh-accent'), b.textContent.trim()])")
            step("shadow accent chips 4 (US/GB/AU/CA)", [a[0] for a in accs] == ["en-US", "en-GB", "en-AU", "en-CA"] and all(k in "".join(a[1] for a in accs) for k in ["미국", "영국", "호주", "캐나다"]), json.dumps(accs, ensure_ascii=False))
            step("shadow mode buttons 3 (all/repeat/stop)", page.locator("#lessonShadow [data-sh-mode]").count() == 3 and page.locator("#lessonShadow [data-sh-pause]").count() == 1 and page.locator("#lessonShadow [data-sh-rate]").count() == 1)
            sizes = page.evaluate("""() => Array.from(document.querySelectorAll('#lessonShadow .sh-btn, #lessonShadow .sh-chip')).map(el => { const r = el.getBoundingClientRect(); return {t: el.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height)}; })""")
            step("shadow controls touch >= 44px", all(s["h"] >= 44 and s["w"] >= 44 for s in sizes), json.dumps(sizes, ensure_ascii=False))
            bar_box = page.evaluate("() => { const b = document.querySelector('#lessonShadow .sh-bar').getBoundingClientRect(); return {h: Math.round(b.height), w: Math.round(b.width), right: Math.round(b.right)}; }")
            step("shadow bar compact within 390", bar_box["right"] <= 390 and bar_box["h"] <= 220, json.dumps(bar_box))
            scan(page, "lesson-step1-shadow")
            # 억양 전환
            page.click('#lessonShadow [data-sh-accent="en-AU"]'); page.wait_for_timeout(150)
            step("accent switch to en-AU", page.evaluate("() => window.DT.shadow().accent") == "en-AU" and "on" in (page.get_attribute('#lessonShadow [data-sh-accent="en-AU"]', "class") or "") and "호주" in page.inner_text("#toast"), page.inner_text("#toast"))
            page.click('#lessonShadow [data-sh-accent="en-CA"]'); page.wait_for_timeout(120)
            step("accent switch to en-CA", page.evaluate("() => window.DT.shadow().accent") == "en-CA" and "캐나다" in page.inner_text("#toast"), page.inner_text("#toast"))
            page.click('#lessonShadow [data-sh-accent="en-GB"]'); page.wait_for_timeout(120)
            step("accent switch to en-GB", page.evaluate("() => window.DT.shadow().accent") == "en-GB")
            page.click('#lessonShadow [data-sh-accent="en-US"]'); page.wait_for_timeout(120)
            step("accent switch back to en-US", page.evaluate("() => window.DT.shadow().accent") == "en-US")
            pers_acc = page.evaluate("() => JSON.parse(localStorage.getItem('deeptutor_v1')).accent")
            step("accent persisted", pers_acc == "en-US", pers_acc)
            # 대기 시간·속도 순환
            page.click('#lessonShadow [data-sh-pause]'); page.wait_for_timeout(120)
            step("pause cycle 3s->5s", page.evaluate("() => window.DT.shadow().pause") == 5000 and "5초" in page.inner_text("#lessonShadow [data-sh-pause]"), page.inner_text("#lessonShadow [data-sh-pause]"))
            page.click('#lessonShadow [data-sh-pause]'); page.wait_for_timeout(120)
            step("pause cycle 5s->2s", page.evaluate("() => window.DT.shadow().pause") == 2000 and "2초" in page.inner_text("#lessonShadow [data-sh-pause]"), page.inner_text("#lessonShadow [data-sh-pause]"))
            page.click('#lessonShadow [data-sh-pause]'); page.wait_for_timeout(120)
            step("pause cycle 2s->3s", page.evaluate("() => window.DT.shadow().pause") == 3000)
            page.click('#lessonShadow [data-sh-rate]'); page.wait_for_timeout(120)
            step("rate toggle 1.0x->0.8x", page.evaluate("() => window.DT.shadow().rate") == 0.8 and "0.8x" in page.inner_text("#lessonShadow [data-sh-rate]"), page.inner_text("#lessonShadow [data-sh-rate]"))
            page.click('#lessonShadow [data-sh-rate]'); page.wait_for_timeout(120)
            step("rate toggle back 1.0x", page.evaluate("() => window.DT.shadow().rate") == 1.0)
            # 2초 대기로 전체 쉐도잉 시작
            page.click('#lessonShadow [data-sh-pause]'); page.wait_for_timeout(100)   # 3s -> 5s
            page.click('#lessonShadow [data-sh-pause]'); page.wait_for_timeout(100)   # 5s -> 2s
            step("pause set 2s for flow test", page.evaluate("() => window.DT.shadow().pause") == 2000, page.evaluate("() => window.DT.shadow().pause"))
            page.evaluate("""() => {
              window.__sp = { speak: 0, cancel: 0 };
              const ss = window.speechSynthesis;
              const os = ss.speak.bind(ss), oc = ss.cancel.bind(ss);
              try { ss.speak = function (u) { window.__sp.speak++; return os(u); }; } catch (e) {}
              try { ss.cancel = function () { window.__sp.cancel++; return oc(); }; } catch (e) {}
            }""")
            page.click('#lessonShadow [data-sh-mode="all"]'); page.wait_for_timeout(220)
            sh1 = page.evaluate("() => window.DT.shadow()")
            step("shadow all started", sh1["active"] and sh1["mode"] == "all" and sh1["scope"] == "lesson" and sh1["idx"] == 0 and sh1["count"] == 10, json.dumps(sh1, ensure_ascii=False))
            step("current sentence highlighted", page.locator("#lessonPanel .read-line.now-say").count() == 1 and page.locator('#lessonPanel .read-line[data-say-row="0"].now-say').count() == 1)
            st0 = page.inner_text("#lessonShadow .sh-status")
            step("shadow status visible", page.locator("#lessonShadow .sh-status").is_visible() and ("듣는 중" in st0 or "따라 말하세요" in st0), st0)
            page.screenshot(path=os.path.join(OUT, "deeptutor-shadow-lesson.png"))
            page.wait_for_function("() => window.DT.shadow().phase === 'pause'", timeout=8000)
            stp = page.inner_text("#lessonShadow .sh-status")
            step("shadow pause countdown shown", "따라 말하세요" in stp and "초" in stp, stp)
            page.wait_for_function("() => window.DT.shadow().idx === 1", timeout=7000)
            step("shadow advances to sentence 2", page.evaluate("() => window.DT.shadow().idx") == 1 and page.locator('#lessonPanel .read-line[data-say-row="1"].now-say').count() == 1)
            # 한 문장 반복
            page.click('#lessonShadow [data-sh-mode="repeat"]'); page.wait_for_timeout(220)
            sh2 = page.evaluate("() => window.DT.shadow()")
            step("repeat mode switched", sh2["active"] and sh2["mode"] == "repeat" and sh2["idx"] == 1, json.dumps(sh2, ensure_ascii=False))
            page.wait_for_function("() => window.DT.shadow().phase === 'pause'", timeout=13000)
            st_r = page.inner_text("#lessonShadow .sh-status")
            step("repeat status mentions same sentence", "같은 문장 반복" in st_r, st_r)
            idx_before = page.evaluate("() => window.DT.shadow().idx")
            page.wait_for_timeout(2500)
            idx_after = page.evaluate("() => window.DT.shadow().idx")
            step("repeat keeps same sentence", idx_before == idx_after and page.evaluate("() => window.DT.shadow().active"), f"{idx_before}->{idx_after}")
            spy1 = page.evaluate("() => window.__sp")
            page.click('#lessonShadow [data-sh-mode="stop"]'); page.wait_for_timeout(220)
            sh3 = page.evaluate("() => window.DT.shadow()")
            step("shadow stop clears state", (not sh3["active"]) and sh3["phase"] == "idle" and page.locator(".now-say").count() == 0 and page.locator("#lessonShadow .sh-status").is_hidden(), json.dumps(sh3))
            spy2 = page.evaluate("() => window.__sp")
            step("shadow spoke repeatedly and canceled speech on stop", spy2["speak"] >= 2 and spy2["cancel"] > spy1["cancel"], json.dumps(spy2))
            scan(page, "lesson-step1-after-shadow")

            page.click("#stepNext"); page.wait_for_timeout(350)
            step("shadow bar hidden on expressions step", page.locator("#lessonShadow").is_hidden())
            step("step 2 expressions", page.locator("#lessonPanel .expr").count() == 8, page.locator("#lessonPanel .expr").count())
            scan(page, "lesson-step2")
            # 외웠어요 토글
            page.locator("#lessonPanel .master-btn").first.click()
            page.wait_for_timeout(300)
            step("master toggled", page.locator("#lessonPanel .master-btn.on").count() == 1, page.locator("#lessonPanel .master-btn.on").count())
            page.screenshot(path=os.path.join(OUT, "deeptutor-lesson-step2.png"))

            page.click("#stepNext"); page.wait_for_timeout(350)
            step("step 3 grammar", page.locator("#lessonPanel .g-card").count() >= 3, page.locator("#lessonPanel .g-card").count())
            scan(page, "lesson-step3")

            page.click("#stepNext"); page.wait_for_timeout(400)
            step("step 4 chat input", page.locator("#chatFoot").is_visible())
            page.fill("#chatInput", "on the house와 free의 차이가 뭐야?")
            page.click("#chatSend")
            page.wait_for_timeout(1200)
            step("chat answer arrived", page.locator("#chatList .msg.tutor").count() >= 2, page.locator("#chatList .msg.tutor").count())
            last_ans = page.locator("#chatList .msg.tutor").last.inner_text()
            step("chat answer on-topic", "on the house" in last_ans.lower(), last_ans[:80].replace("\n", " "))
            step("chat answer has save-review button (greeting excluded)", page.locator("#chatList .msg.tutor").count() == 2 and page.locator("#chatList .save-lesson-btn").count() == 1 and page.locator("#chatList .msg.tutor").first.locator(".save-lesson-btn").count() == 0, page.locator("#chatList .save-lesson-btn").count())
            scan(page, "lesson-step4")
            page.screenshot(path=os.path.join(OUT, "deeptutor-lesson-chat.png"))
            page.click("#lessonBack"); page.wait_for_timeout(400)
            # 레슨을 도중에 닫으면 쉐도잉·타이머·음성이 깨끗이 정리되는지
            page.locator("#builtinList .lesson-card").first.click(); page.wait_for_timeout(450)
            page.click('#lessonShadow [data-sh-mode="all"]'); page.wait_for_timeout(200)
            step("shadow active before closing lesson", page.evaluate("() => window.DT.shadow().active"))
            page.click("#lessonBack"); page.wait_for_timeout(320)
            sh4 = page.evaluate("() => window.DT.shadow()")
            step("closing lesson stops shadow cleanly", (not sh4["active"]) and sh4["phase"] == "idle" and page.locator(".now-say").count() == 0, json.dumps(sh4))

            # 퀴즈: 5문제, 한 문제씩 정답/오답 섞기
            page.click('.tab[data-tab="quiz"]'); page.wait_for_timeout(300)
            scan(page, "quiz-home")
            page.click("#startQuizBtn"); page.wait_for_timeout(500)
            step("quiz overlay", page.locator("#screen-quizrun").is_visible())
            q_ens = page.evaluate("() => window.DT.quizRun().items.map(i => i.en)")
            step("quiz items unique", len(q_ens) == len(set(q_ens)), len(q_ens))
            answered_correct = 0
            for i in range(5):
                item = page.evaluate("() => { const q=window.DT.quizRun(); const it=q.items[q.idx]; return {type:it.type, answer:it.answer, options:it.options||null}; }")
                if item["type"] == "nuance":
                    opts = page.locator("#quizRunBody .choice")
                    n = opts.count()
                    for k in range(n):
                        if opts.nth(k).inner_text().strip().endswith(item["answer"]):
                            opts.nth(k).click(); break
                else:
                    # 3번째 문제는 일부러 오답
                    val = item["answer"] if i != 2 else "zzz wrong answer"
                    page.fill("#qInput", val)
                    page.click("#qSubmitBtn")
                page.wait_for_timeout(400)
                step(f"quiz feedback {i+1}", page.locator("#feedbackArea .feedback").count() == 1)
                if i == 0:
                    page.screenshot(path=os.path.join(OUT, "deeptutor-quiz-feedback.png"))
                page.click("#qNextBtn"); page.wait_for_timeout(400)
            step("quiz result", page.locator(".result-hero .big").count() == 1, page.inner_text(".result-hero .big") if page.locator(".result-hero .big").count() else "")
            scan(page, "quiz-result")
            page.screenshot(path=os.path.join(OUT, "deeptutor-quiz-result.png"))
            page.click("#qDone"); page.wait_for_timeout(600)
            step("notebook weak after quiz", page.locator("#nbWeak .mistake").count() >= 1, page.locator("#nbWeak .mistake").count())
            scan(page, "notebook-weak")
            page.screenshot(path=os.path.join(OUT, "deeptutor-notebook-weak.png"))

            # ---- 복습 노트 약점 카드 쉐도잉 ----
            step("weak shadow bar visible", page.locator("#nbShadowBar .sh-bar").count() == 1 and page.locator("#nbShadowBar [data-sh-accent]").count() == 4 and page.locator("#nbShadowBar [data-sh-mode]").count() == 3)
            wsizes = page.evaluate("""() => Array.from(document.querySelectorAll('#nbShadowBar .sh-btn, #nbShadowBar .sh-chip')).map(el => { const r = el.getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height)}; })""")
            step("weak shadow controls touch >= 44px", len(wsizes) == 9 and all(s["h"] >= 44 and s["w"] >= 44 for s in wsizes), json.dumps(wsizes))
            scan(page, "notebook-weak-shadow")
            page.click('#nbShadowBar [data-sh-mode="all"]'); page.wait_for_timeout(250)
            sw1 = page.evaluate("() => window.DT.shadow()")
            step("weak shadow all started", sw1["active"] and sw1["scope"] == "weak" and sw1["mode"] == "all" and sw1["idx"] == 0, json.dumps(sw1, ensure_ascii=False))
            step("weak current card highlighted", page.locator("#nbWeakList .mistake.now-say").count() == 1 and page.locator('#nbWeakList .mistake[data-say-idx="0"].now-say').count() == 1)
            page.screenshot(path=os.path.join(OUT, "deeptutor-shadow-weak.png"))
            page.click('#nbShadowBar [data-sh-accent="en-GB"]'); page.wait_for_timeout(160)
            step("weak accent switch en-GB while playing", page.evaluate("() => window.DT.shadow().accent") == "en-GB" and page.evaluate("() => window.DT.shadow().active"))
            page.click('#nbShadowBar [data-sh-accent="en-US"]'); page.wait_for_timeout(140)
            page.click('#nbShadowBar [data-sh-mode="repeat"]'); page.wait_for_timeout(160)
            step("weak repeat mode", page.evaluate("() => window.DT.shadow().mode") == "repeat" and page.evaluate("() => window.DT.shadow().active"))
            page.click('#nbShadowBar [data-sh-mode="stop"]'); page.wait_for_timeout(200)
            step("weak shadow stopped", (not page.evaluate("() => window.DT.shadow().active")) and page.locator("#nbWeakList .now-say").count() == 0)
            page.click('#nbShadowBar [data-sh-mode="all"]'); page.wait_for_timeout(220)
            step("weak shadow restarted before tab switch", page.evaluate("() => window.DT.shadow().active"))
            page.click('.tab[data-tab="tutor"]'); page.wait_for_timeout(350)
            sw2 = page.evaluate("() => window.DT.shadow()")
            step("tab switch stops shadow cleanly", (not sw2["active"]) and sw2["phase"] == "idle" and page.locator(".now-say").count() == 0, json.dumps(sw2))
            page.click('.tab[data-tab="notebook"]'); page.wait_for_timeout(320)
            step("weak bar back idle after tab return", page.locator("#nbShadowBar .sh-btn.stop").is_disabled())

            # 노트 패널 전환
            for nb in ["history", "mastery", "backup", "weak"]:
                page.click(f'#nbSeg [data-nb="{nb}"]'); page.wait_for_timeout(250)
                step(f"notebook panel {nb}", page.locator(f"#nb{ nb.capitalize() }").is_visible())
                scan(page, f"notebook-{nb}")

            # 설정 시트
            page.click("#settingsBtn"); page.wait_for_timeout(400)
            step("settings sheet", page.locator("#sheet").is_visible())
            step("accent buttons 4 (US/GB/AU/CA)", page.locator("#accentRow button").count() == 4 and all(k in page.inner_text("#accentRow") for k in ["미국", "영국", "호주", "캐나다"]), page.inner_text("#accentRow").replace("\n", " "))
            scan(page, "settings")
            page.screenshot(path=os.path.join(OUT, "deeptutor-settings.png"))
            page.click("#sheetClose"); page.wait_for_timeout(300)

            # 내 자료(로컬) 흐름
            page.click('.tab[data-tab="tutor"]'); page.wait_for_timeout(300)
            sample = ("Dear team, I am writing to share an update on the project timeline. "
                      "The design review has been moved to next Monday because two reviewers are traveling. "
                      "Please send your comments by Friday so we can finalize the slides before the client meeting. "
                      "We appreciate your flexibility and will keep you posted on any further changes.")
            page.fill("#materialInput", sample)
            page.click("#makeLocalBtn"); page.wait_for_timeout(700)
            step("local lesson overlay", page.locator("#screen-lesson").is_visible())
            step("local lesson lines", page.locator("#lessonPanel .read-line").count() >= 4, page.locator("#lessonPanel .read-line").count())
            page.click("#stepNext"); page.wait_for_timeout(300)
            step("local expressions", page.locator("#lessonPanel .expr").count() >= 3, page.locator("#lessonPanel .expr").count())
            page.click("#lessonBack"); page.wait_for_timeout(300)
            step("custom card added", page.locator("#customList .lesson-card").count() == 1, page.locator("#customList .lesson-card").count())

            # 로컬 스토리지 저장 확인 + 리로드
            stored = page.evaluate("() => !!localStorage.getItem('deeptutor_v1')")
            step("localStorage saved", stored)
            page.reload(wait_until="networkidle"); page.wait_for_timeout(600)
            step("custom persisted", page.locator("#customList .lesson-card").count() == 1, page.locator("#customList .lesson-card").count())
            step("mastery persisted", page.inner_text("#heroPct") != "0%", page.inner_text("#heroPct"))

            # --- AI 모델 폴백 모의 검증 (404 → 429 → 200) ---
            pre_errors = [c for c in results["console"] if c["type"] == "error"]
            step("console clean before mock", len(pre_errors) == 0, json.dumps(pre_errors[:3], ensure_ascii=False))
            page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('deeptutor_v1')); s.apiKey='AIzaTESTKEY_1234567890abcdef'; s.lastModel=''; localStorage.setItem('deeptutor_v1', JSON.stringify(s)); }""")
            page.reload(wait_until="networkidle"); page.wait_for_timeout(400)
            step("AI connected header", "AI 연결됨" in page.inner_text("#aiChipText"), page.inner_text("#aiChipText"))
            seen = []
            chat_bodies = []
            mock_answer = ("**Would**는 공손한 의향이에요.\n\n"
                           "* **Would you like some tea?** — 정중하게 권할 때\n"
                           "* **Would you mind opening the window?** — 부탁할 때\n"
                           "* **I would go with you.** — 상상 속 선택\n\n"
                           "1. 먼저 **거리감**을 기억하세요.\n"
                           "2. 짧게 말해 보세요.\n\n"
                           "<img src=x onerror=window.__xss=1> **끝**")
            def mock_model(u):
                mm = re.search(r"/models/([^:]+):", u)
                return mm.group(1) if mm else ""
            def gemini_mock(route):
                u = route.request.url
                seen.append(u)
                if route.request.method == "POST":
                    chat_bodies.append(route.request.post_data or "")
                mdl = mock_model(u)
                if mdl == "gemini-2.5-flash":
                    route.fulfill(status=404, body='{"error":{"message":"not found"}}', content_type="application/json")
                elif mdl == "gemini-2.5-flash-lite":
                    route.fulfill(status=429, body='{"error":{"message":"quota"}}', content_type="application/json")
                else:
                    route.fulfill(status=200, content_type="application/json",
                                  body=json.dumps({"candidates": [{"content": {"parts": [{"text": mock_answer}]}}]}))
            page.route("https://generativelanguage.googleapis.com/**", gemini_mock)
            page.evaluate("window.DT.openLesson('spain', 3)")
            page.wait_for_timeout(400)
            models_cfg = page.evaluate("window.DT.models")
            step("model list = working fast models only (no 3.x)", models_cfg == ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"], json.dumps(models_cfg))
            step("model order default starts gemini-2.5-flash", page.evaluate("window.DT.modelOrder()") == ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"], json.dumps(page.evaluate("window.DT.modelOrder()")))
            page.fill("#chatInput", "on the house와 free의 차이를 예문 3개씩 알려줘")
            page.click("#chatSend")
            page.wait_for_timeout(1800)
            ai_text = page.inner_text("#chatList")
            step("AI fallback answer shown", "공손한 의향" in ai_text, ai_text[:60].replace("\n", " "))
            step("AI chat prompt uses native intuition", len(chat_bodies) >= 1 and ("원어민 감각" in chat_bodies[0]) and ("거리감" in chat_bodies[0]) and ("말투의 온도" in chat_bodies[0]), str(chat_bodies[0])[:120] if chat_bodies else "")
            step("AI chat prompt lifts forced short limit", len(chat_bodies) >= 1 and ("2~4문장" not in chat_bodies[0]) and ("1개와" not in chat_bodies[0]) and ("요청한 분량" in chat_bodies[0]) and ("예문 3개씩" in chat_bodies[0]), ("ok" if chat_bodies else "no body"))
            try:
                first_body = json.loads(chat_bodies[0]) if chat_bodies else {}
            except Exception:
                first_body = {}
            step("AI chat maxTokens >= 3072", (first_body.get("generationConfig", {}) or {}).get("maxOutputTokens", 0) >= 3072, (first_body.get("generationConfig", {}) or {}).get("maxOutputTokens"))
            step("AI fallback order 2.5-flash -> 2.5-flash-lite -> 2.0-flash", [mock_model(u) for u in seen[:3]] == ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"], json.dumps([mock_model(u) for u in seen[:3]]))
            fallback_model = page.evaluate("window.DT.state().lastModel")
            step("AI fell back to gemini-2.0-flash", fallback_model == "gemini-2.0-flash", fallback_model)
            step("AI tried 3 models", len(seen) == 3, len(seen))
            step("model order prioritizes lastModel", page.evaluate("window.DT.modelOrder()") == ["gemini-2.0-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite"], json.dumps(page.evaluate("window.DT.modelOrder()")))
            last_msg = page.locator("#chatList .msg.tutor").last
            step("chat markdown bold/lists rendered", last_msg.locator("strong").count() >= 4 and last_msg.locator("ul li").count() >= 3 and last_msg.locator("ol li").count() == 2, f"strong={last_msg.locator('strong').count()} ul={last_msg.locator('ul li').count()} ol={last_msg.locator('ol li').count()}")
            step("chat raw markdown markers gone", "**" not in last_msg.inner_text() and "* **Would" not in ai_text and "\n* " not in last_msg.inner_text(), last_msg.inner_text()[:90].replace("\n", " | "))
            step("chat markdown escapes html (XSS safe)", page.locator("#chatList img").count() == 0 and page.locator("#chatList script").count() == 0 and page.evaluate("() => window.__xss === undefined") and "<img" in last_msg.inner_text(), last_msg.inner_text()[-70:].replace("\n", " "))
            scan(page, "lesson-step4-ai-md")
            page.screenshot(path=os.path.join(OUT, "deeptutor-chat-markdown.png"))
            # 두 번째 호출: 성공한 모델(lastModel)을 1순위로 바로 호출(재시도 0)
            seen_before = len(seen)
            page.fill("#chatInput", "방금 예문을 더 쉽게 설명해 줘")
            page.click("#chatSend")
            page.wait_for_timeout(1200)
            second_urls = seen[seen_before:]
            step("second call hits lastModel first (1 request only)", len(second_urls) == 1 and mock_model(second_urls[0]) == "gemini-2.0-flash", json.dumps([mock_model(u) for u in second_urls]))
            step("second AI answer shown", page.locator("#chatList .msg.tutor").count() >= 3, page.locator("#chatList .msg.tutor").count())

            # --- 4단계 채팅 답변 → 복습 레슨 바로 저장 ---
            save_btns = page.locator("#chatList .save-lesson-btn")
            tutor_n = page.locator("#chatList .msg.tutor").count()
            step("save-review button on answers only (not greeting)", tutor_n >= 3 and save_btns.count() == tutor_n - 1 and page.locator("#chatList .msg.tutor").first.locator(".save-lesson-btn").count() == 0, f"{save_btns.count()}/{tutor_n}")
            save_btns.last.click()
            page.wait_for_timeout(600)
            step("chat answer saved & opened as review lesson", page.locator("#screen-lesson").is_visible() and "채팅 복습" in page.inner_text("#lessonTitle"), page.inner_text("#lessonTitle"))
            step("review lesson explain step + examples", "핵심 설명" in page.inner_text("#lessonSteps") and page.locator("#lessonPanel .ex-sent").count() >= 3, page.locator("#lessonPanel .ex-sent").count())
            rev_meta = page.evaluate("() => { const L = window.DT.state().custom[0]; return {id:L.id, fromChat:!!L.fromChat, sents:(L.source||[]).length, quiz:(L.quizItems||[]).length, exprs:(L.expressions||[]).length, lead:(L.explanation && L.explanation.lead) || '', points:((L.explanation && L.explanation.points) || []).length, firstEn:(L.source && L.source[0] && L.source[0].en) || '', firstKo:(L.source && L.source[0] && L.source[0].ko) || ''}; }")
            step("review lesson parsed locally from answer", rev_meta["fromChat"] and rev_meta["sents"] >= 3 and rev_meta["quiz"] >= 3 and rev_meta["exprs"] >= 3 and rev_meta["points"] >= 3 and bool(rev_meta["lead"]), json.dumps(rev_meta, ensure_ascii=False))
            step("review example keeps punctuation + Korean meaning", rev_meta["firstEn"] == "Would you like some tea?" and "정중하게" in rev_meta["firstKo"], rev_meta["firstEn"] + " / " + rev_meta["firstKo"])
            step("review lesson has shadow bar (4 accents)", page.locator("#lessonShadow .sh-bar").count() == 1 and page.locator("#lessonShadow").is_visible() and page.locator("#lessonShadow [data-sh-accent]").count() == 4)
            scan(page, "chat-review-step1")
            page.screenshot(path=os.path.join(OUT, "deeptutor-chat-review-step1.png"))
            page.click("#stepNext"); page.wait_for_timeout(350)
            step("review lesson expressions", page.locator("#lessonPanel .expr").count() >= 3, page.locator("#lessonPanel .expr").count())
            scan(page, "chat-review-step2")
            page.click("#stepNext"); page.wait_for_timeout(350)
            step("review lesson quiz preview", page.locator("#lessonPanel .quiz-prev").count() >= 3 and page.locator("#lessonPanel [data-lesson-quiz]").count() == 1, page.locator("#lessonPanel .quiz-prev").count())
            scan(page, "chat-review-step3")
            page.click("#lessonPanel [data-lesson-quiz]"); page.wait_for_timeout(450)
            step("review lesson quiz starts", page.locator("#screen-quizrun").is_visible() and len(page.evaluate("() => window.DT.quizRun().items")) >= 3, len(page.evaluate("() => window.DT.quizRun().items")))
            page.click("#quizClose"); page.wait_for_timeout(300)
            page.click("#lessonBack"); page.wait_for_timeout(400)
            step("review lesson card in custom list", page.locator('#customList .lesson-card[data-mode="question"]').count() >= 1 and "채팅 복습 레슨" in page.inner_text("#customList"), page.inner_text("#customList")[:90].replace("\n", " "))
            scan(page, "tutor-after-review-card")
            page.unroute("https://generativelanguage.googleapis.com/**")

            # --- JSON 백업 내려받기 ---
            page.click('.tab[data-tab="notebook"]'); page.wait_for_timeout(300)
            page.click('#nbSeg [data-nb="backup"]'); page.wait_for_timeout(300)
            with page.expect_download() as dl_info:
                page.click("#nbBackupBtn")
            dl = dl_info.value
            step("backup download", dl.suggested_filename.startswith("deeptutor-backup-"), dl.suggested_filename)

            # --- 단어 목록 로컬 레슨 ---
            wl = page.evaluate("() => { const L = window.DT.buildLocalLesson('resilient\\nmitigate\\nnuanced\\nleverage\\nstreamline'); return {n: L.expressions.length, t: L.title}; }")
            step("word-list lesson", wl["n"] == 5 and "단어장" in wl["t"], json.dumps(wl, ensure_ascii=False))

            # ==================== 질문 설명 · 예문 복습 기능 ====================
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle"); page.wait_for_timeout(600)
            # --- 질문/자료 모드 스위치 (세그먼트 토글) ---
            step("mode switch visible with 2 segments", page.locator("#askModeSeg [data-ask-mode]").count() == 2 and page.locator("#askModeSeg").is_visible(), page.inner_text("#askModeSeg").replace("\n", " | "))
            step("default mode = question", "on" in (page.get_attribute('#askModeSeg [data-ask-mode="question"]', "class") or "") and page.get_attribute('#askModeSeg [data-ask-mode="question"]', "aria-selected") == "true", page.get_attribute('#askModeSeg [data-ask-mode="question"]', "class"))
            step("question mode labels", "궁금한 영어 질문" in page.inner_text("#askModeSeg") and page.inner_text("#makeLocalBtn").strip() == "💬 원어민 감각으로 설명·예문 만들기" and "물어보세요" in (page.get_attribute("#materialInput", "placeholder") or ""), page.inner_text("#makeLocalBtn"))
            seg_box = page.evaluate("""() => Array.from(document.querySelectorAll('#askModeSeg button')).map(el => { const r = el.getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right)}; })""")
            step("mode switch one row, touch >= 44px, fits 390", len(seg_box) == 2 and all(s["h"] >= 44 and s["w"] >= 44 and s["right"] <= 390 for s in seg_box) and seg_box[0]["top"] == seg_box[1]["top"], json.dumps(seg_box))
            btn_box = page.evaluate("""() => Array.from(document.querySelectorAll('#makeLocalBtn, #makeAiBtn')).map(el => { const r = el.getBoundingClientRect(); return {id: el.id, h: Math.round(r.height), right: Math.round(r.right), lines: Math.round(r.height / parseFloat(getComputedStyle(el).lineHeight || '18'))}; })""")
            step("action buttons clean within 390 (1-2 lines)", all(b["right"] <= 390 and b["h"] <= 76 for b in btn_box), json.dumps(btn_box))
            scan(page, "tutor-question-mode")
            page.evaluate("document.querySelector('#askModeSeg').scrollIntoView({block:'center'})"); page.wait_for_timeout(250)
            page.screenshot(path=os.path.join(OUT, "deeptutor-mode-question.png"))
            page.click('#askModeSeg [data-ask-mode="material"]'); page.wait_for_timeout(300)
            step("material mode on + labels change", "on" in (page.get_attribute('#askModeSeg [data-ask-mode="material"]', "class") or "") and page.inner_text("#makeLocalBtn").strip() == "📄 자료로 과외 만들기" and "붙여넣" in (page.get_attribute("#materialInput", "placeholder") or "") and "자료" in page.inner_text("#materialHelp"), page.inner_text("#makeLocalBtn"))
            step("material mode samples = builtin 3", page.locator("#sampleChips .sample-chip").count() == 3 and page.locator("#sampleChips .q-chip").count() == 0, page.locator("#sampleChips .sample-chip").count())
            scan(page, "tutor-material-mode")
            page.evaluate("document.querySelector('#askModeSeg').scrollIntoView({block:'center'})"); page.wait_for_timeout(250)
            page.screenshot(path=os.path.join(OUT, "deeptutor-mode-material.png"))
            page.click('#askModeSeg [data-ask-mode="question"]'); page.wait_for_timeout(300)
            step("question mode restored", "on" in (page.get_attribute('#askModeSeg [data-ask-mode="question"]', "class") or "") and "궁금" in (page.get_attribute("#materialInput", "placeholder") or "") and "원어민 감각" in page.inner_text("#makeLocalBtn"), page.get_attribute("#materialInput", "placeholder"))
            ph = page.get_attribute("#materialInput", "placeholder") or ""
            step("question placeholder", ("궁금" in ph) and ("차이" in ph), ph)
            step("sample chips 4 (incl. ❓ 궁금한 질문)", page.locator("#sampleChips .sample-chip").count() == 4 and page.locator("#sampleChips .q-chip").count() == 1, page.locator("#sampleChips .sample-chip").count())
            help_txt = page.inner_text("#screen-tutor .paste-box .muted")
            step("helper mentions question mode", ("질문" in help_txt) and ("예문" in help_txt), help_txt[:60])
            det = page.evaluate("""() => {
              const f = window.DT.isQuestionInput;
              const email = 'Dear team, I am writing to share an update on the project timeline. The design review has been moved to next Monday because two reviewers are traveling. Please send your comments by Friday so we can finalize the slides before the client meeting.';
              return {
                q1: f('would, could, should의 뉘앙스 차이와 실전 예문을 알려줘'),
                q2: f('공항에서 짐 분실했을 때 표현'),
                q3: f('Would, could, should의 차이가 뭐야?'),
                m1: f(email),
                m2: f('resilient\\nmitigate\\nnuanced\\nleverage\\nstreamline'),
                m3: f('The design review has been moved to next Monday because two reviewers are traveling.'),
                m4: f('Could you tell me how to get to the Gothic Quarter from here? Thanks a lot.')
              };
            }""")
            step("question detection", det["q1"] and det["q2"] and det["q3"] and not det["m1"] and not det["m2"] and not det["m3"] and not det["m4"], json.dumps(det, ensure_ascii=False))

            # (0) 내장 가이드 6종 — 원어민 감각(Native Intuition) 콘텐츠 검증
            guides = page.evaluate("""() => window.DT_DATA.questionGuides.map(g => ({
              id: g.id, title: g.title,
              lead: (g.explanation && g.explanation.lead) || '',
              heads: ((g.explanation && g.explanation.points) || []).map(p => p.head || p.title || ''),
              bodies: ((g.explanation && g.explanation.points) || []).map(p => p.body || p.text || ''),
              compare: ((g.explanation && g.explanation.compare) || []).map(c => (c.label || '') + ' ' + (c.value || '')),
              notes: (g.sentences || []).map(s => s.note || ''),
              nuances: (g.expressions || []).map(e => e.nuance || ''),
              quizExplain: (g.quiz || []).map(q => q.explain || '')
            }))""")
            step("offline guides 6", len(guides) == 6, [g["id"] for g in guides])
            INTU = ["느낌", "그림", "그려", "장면", "거리감", "온도", "이미지", "감각", "울타리", "한 점", "화살표", "판", "사진", "상자", "말투", "부드럽", "부드러", "조심스럽", "기대", "방향", "자연스럽", "비유", "핀", "머릿속", "떠올", "소리", "빈칸", "눈앞"]
            OLD_DRY = ["~할 텐데", "~할 수 있어요", "~하는 게 좋겠어요", "~할 것이다", "가정법 과거"]
            bad_guides = []
            for g in guides:
                blob_all = " ".join([g["lead"]] + g["heads"] + g["bodies"] + g["compare"] + g["notes"] + g["nuances"] + g["quizExplain"])
                c = {
                    "lead": any(k in g["lead"] for k in INTU),
                    "points": len(g["bodies"]) >= 3 and sum(1 for k in INTU if k in " ".join(g["bodies"])) >= 3,
                    "compare": len(g["compare"]) >= 2 and all(x.strip() and x.split(" ", 1)[-1].strip() for x in g["compare"]),
                    "notes": len(g["notes"]) >= 4 and all(len(n) >= 12 for n in g["notes"]) and all(any(k in n for k in INTU) for n in g["notes"]),
                    "no_dry": not any(d in (g["lead"] + " ".join(g["heads"]) + " ".join(g["compare"])) for d in OLD_DRY),
                }
                if not all(c.values()): bad_guides.append({"id": g["id"], "c": c})
            step("guides native-intuition in lead/points/compare/notes", len(bad_guides) == 0, json.dumps(bad_guides, ensure_ascii=False))
            modalg = [g for g in guides if g["id"] == "modal"][0]
            modal_blob = modalg["lead"] + " " + " ".join(modalg["heads"]) + " " + " ".join(modalg["bodies"])
            step("modal guide: would/could/should distance image", ("거리감" in modal_blob) and ("한 발 물러" in modal_blob) and all(k in modal_blob for k in ["would", "could", "should", "상상", "가능성", "방향"]) and ("가정법 과거" not in modal_blob), modalg["title"])
            modal_notes = " ".join(modalg["notes"])
            step("modal notes carry tone/distance/situation", all(k in modal_notes for k in ["말투", "거리감", "장면", "온도"]) or all(k in modal_notes for k in ["말투", "거리감", "장면"]), modal_notes[:90])

            # (1) 오프라인 질문 가이드 (would/could/should)
            page.fill("#materialInput", "would, could, should 차이")
            page.click("#makeLocalBtn"); page.wait_for_timeout(700)
            step("offline question lesson opens", page.locator("#screen-lesson").is_visible())
            step("question steps", "핵심 설명" in page.inner_text("#lessonSteps") and "실전 퀴즈" in page.inner_text("#lessonSteps"), page.inner_text("#lessonSteps").replace("\n", " "))
            step("explain card + points + compare", page.locator("#lessonPanel .explain-card").count() == 1 and page.locator("#lessonPanel .explain-point").count() >= 3 and page.locator("#lessonPanel .compare-row").count() >= 1, f"{page.locator('#lessonPanel .explain-point').count()}pt/{page.locator('#lessonPanel .compare-row').count()}cmp")
            step("explain lead visible", "would" in page.inner_text("#lessonPanel .explain-lead").lower(), page.inner_text("#lessonPanel .explain-lead")[:50])
            step("example sentences with TTS", page.locator("#lessonPanel .ex-sent").count() >= 4 and page.locator("#lessonPanel .ex-sent .spk-btn").count() >= 8, f"{page.locator('#lessonPanel .ex-sent').count()}sents/{page.locator('#lessonPanel .ex-sent .spk-btn').count()}spk")
            scan(page, "question-step1")
            page.screenshot(path=os.path.join(OUT, "deeptutor-question-step1.png"))
            page.click("#stepNext"); page.wait_for_timeout(350)
            step("question step2 expressions", page.locator("#lessonPanel .expr").count() >= 4, page.locator("#lessonPanel .expr").count())
            page.locator("#lessonPanel .master-btn").first.click(); page.wait_for_timeout(300)
            step("question expression mastered", page.locator("#lessonPanel .master-btn.on").count() == 1, page.locator("#lessonPanel .master-btn.on").count())
            scan(page, "question-step2")
            page.click("#stepNext"); page.wait_for_timeout(350)
            step("question step3 quiz preview", page.locator("#lessonPanel .quiz-prev").count() >= 3 and page.locator("#lessonPanel [data-lesson-quiz]").count() == 1, page.locator("#lessonPanel .quiz-prev").count())
            scan(page, "question-step3")
            page.screenshot(path=os.path.join(OUT, "deeptutor-question-step3.png"))
            page.click("#lessonPanel [data-lesson-quiz]"); page.wait_for_timeout(500)
            step("lesson quiz overlay opens", page.locator("#screen-quizrun").is_visible())
            q_items = page.evaluate("() => window.DT.quizRun().items.map(i => ({type:i.type, answer:i.answer, options:i.options||null}))")
            step("lesson quiz uses guide quiz (5)", len(q_items) == 5 and any(i["type"] == "nuance" for i in q_items), json.dumps([i["type"] for i in q_items]))
            for i in range(len(q_items)):
                item = page.evaluate("() => { const q=window.DT.quizRun(); const it=q.items[q.idx]; return {type:it.type, answer:it.answer, options:it.options||null}; }")
                if item["type"] == "nuance":
                    idx = page.evaluate("() => { const q=window.DT.quizRun(); const it=q.items[q.idx]; return it.options.findIndex(o => o.toLowerCase() === String(it.answer).toLowerCase()); }")
                    page.locator("#quizRunBody .choice").nth(idx).click()
                else:
                    val = item["answer"] if i != 0 else "zzz wrong"
                    page.fill("#qInput", val)
                    page.click("#qSubmitBtn")
                page.wait_for_timeout(350)
                step(f"question quiz feedback {i+1}", page.locator("#feedbackArea .feedback").count() == 1)
                if i == 0:
                    step("quiz feedback shows explain", "Would you mind" in page.inner_text("#feedbackArea") or "mind" in page.inner_text("#feedbackArea").lower(), page.inner_text("#feedbackArea .exp")[:70].replace("\n", " "))
                    page.screenshot(path=os.path.join(OUT, "deeptutor-question-quiz-feedback.png"))
                page.click("#qNextBtn"); page.wait_for_timeout(350)
            step("question quiz result", page.locator(".result-hero .big").count() == 1, page.inner_text(".result-hero .big") if page.locator(".result-hero .big").count() else "")
            scan(page, "question-quiz-result")
            page.screenshot(path=os.path.join(OUT, "deeptutor-question-quiz-result.png"))
            page.click("#qDone"); page.wait_for_timeout(600)
            step("wrong answer saved to weak note", page.locator("#nbWeak .mistake").count() >= 1, page.locator("#nbWeak .mistake").count())
            page.click('.tab[data-tab="tutor"]'); page.wait_for_timeout(400)
            card_txt = page.inner_text("#customList")
            step("question card badge (offline guide)", page.locator("#customList .lesson-card[data-mode=\"question\"]").count() == 1 and "질문 설명" in card_txt, card_txt[:80].replace("\n", " "))
            step("question mastery 1 in notebook", page.locator("#customList .lesson-card .pct").first.inner_text() != "0%", page.locator("#customList .lesson-card .pct").first.inner_text())
            scan(page, "tutor-question-card")
            page.screenshot(path=os.path.join(OUT, "deeptutor-question-card.png"))

            # (2) ❓ 궁금한 질문 샘플 칩 (오프라인: would/could/should 가이드)
            page.click("#sampleChips .q-chip"); page.wait_for_timeout(700)
            step("sample question chip creates lesson", page.locator("#screen-lesson").is_visible() and "would" in page.inner_text("#lessonPanel .explain-lead").lower(), page.inner_text("#lessonSub") if page.locator("#lessonSub").count() else "")
            page.click("#lessonBack"); page.wait_for_timeout(400)
            step("sample chip custom cards 2", page.locator("#customList .lesson-card").count() == 2, page.locator("#customList .lesson-card").count())

            # (3) 내장 가이드에 없는 질문 → 일반 가이드 + Gemini 키 안내
            page.fill("#materialInput", "미래 완료 가정법 시제가 궁금해")
            page.click("#makeLocalBtn"); page.wait_for_timeout(700)
            step("generic offline question lesson opens", page.locator("#screen-lesson").is_visible())
            gen_txt = page.inner_text("#lessonPanel")
            step("generic guide mentions Gemini key", ("Gemini" in gen_txt) and ("체험 모드" in gen_txt), gen_txt[:70].replace("\n", " "))
            scan(page, "question-generic")
            page.click("#lessonBack"); page.wait_for_timeout(400)

            # (4) Gemini 질문 설명 모드 (모의 200 응답) — AI로 분석 / 바로 과외 만들기 둘 다 호출
            page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('deeptutor_v1')); s.apiKey='AIzaTESTKEY_1234567890abcdef'; s.lastModel=''; localStorage.setItem('deeptutor_v1', JSON.stringify(s)); }""")
            page.reload(wait_until="networkidle"); page.wait_for_timeout(400)
            qmock = {
                "title": "전치사 in·on·at 핵심",
                "explanation": {
                    "lead": "테스트 핵심 설명: in은 넓은 범위, on은 표면과 날짜, at은 한 점과 시각입니다.",
                    "points": [
                        {"head": "in — 넓은 공간", "body": "도시·나라·계절에 씁니다."},
                        {"head": "on — 표면·날짜", "body": "표면 위와 요일에 씁니다."},
                        {"head": "at — 한 점·시각", "body": "지점과 시각에 씁니다."}
                    ],
                    "compare": [{"label": "in", "value": "넓은 공간"}, {"label": "at", "value": "한 점·시각"}]
                },
                "sentences": [
                    {"en": "I will meet you at the station at seven.", "ko": "7시에 역에서 만나요.", "note": "지점과 시각에 at"},
                    {"en": "The keys are on the table.", "ko": "열쇠는 테이블 위에 있어요.", "note": "표면 위는 on"},
                    {"en": "She lives in Busan.", "ko": "그녀는 부산에 살아요.", "note": "도시는 in"},
                    {"en": "The meeting is on Monday morning.", "ko": "회의는 월요일 아침에 있어요.", "note": "요일은 on"},
                    {"en": "It gets cold in winter.", "ko": "겨울에는 추워져요.", "note": "계절은 in"}
                ],
                "expressions": [
                    {"en": "I will meet you at the station at seven.", "ko": "7시에 역에서 만나요.", "nuance": "지점과 시각 모두 at", "grammar": "at + 장소/시각", "blank": "station", "nuanceShort": "지점과 시각의 at"},
                    {"en": "The keys are on the table.", "ko": "열쇠는 테이블 위에 있어요.", "nuance": "표면 위는 on", "grammar": "on + 표면", "blank": "on", "nuanceShort": "표면 위의 on"},
                    {"en": "She lives in Busan.", "ko": "그녀는 부산에 살아요.", "nuance": "도시는 in", "grammar": "in + 도시", "blank": "in", "nuanceShort": "도시에 사는 in"},
                    {"en": "It gets cold in winter.", "ko": "겨울에는 추워져요.", "nuance": "계절은 in", "grammar": "in + 계절", "blank": "in", "nuanceShort": "계절의 in"}
                ],
                "grammar": [
                    {"title": "장소 in > on > at", "body": "넓은 공간 in, 표면 on, 한 점 at입니다."},
                    {"title": "시간 in > on > at", "body": "월·계절 in, 요일 on, 시각 at입니다."}
                ],
                "quiz": [
                    {"type": "blank", "en": "I will meet you at the station at seven.", "ko": "7시에 역에서 만나요.", "question": "빈칸에 들어갈 말을 고르세요", "answer": "at", "explain": "지점은 at입니다."},
                    {"type": "blank", "en": "The keys are on the table.", "ko": "열쇠는 테이블 위에 있어요.", "question": "빈칸에 들어갈 말을 고르세요", "answer": "on", "explain": "표면 위는 on입니다."},
                    {"type": "nuance", "en": "The meeting is on Monday morning.", "ko": "회의는 월요일 아침에 있어요.", "question": "빈칸에 알맞은 것은?", "body": "The meeting is ____ Monday morning.", "options": ["on", "in", "at", "to"], "answer": "on", "explain": "요일은 on입니다."},
                    {"type": "nuance", "en": "She lives in Busan.", "ko": "그녀는 부산에 살아요.", "question": "빈칸에 알맞은 것은?", "body": "She lives ____ Busan.", "options": ["in", "on", "at", "to"], "answer": "in", "explain": "도시는 in입니다."}
                ],
                "questions": ["in time과 on time 차이를 알려 줘.", "at night 예문을 더 만들어 줘."]
            }
            q_calls = []
            def qmock_route(route):
                q_calls.append(route.request.post_data or "")
                route.fulfill(status=200, content_type="application/json",
                              body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(qmock, ensure_ascii=False)}]}}]}))
            page.route("https://generativelanguage.googleapis.com/**", qmock_route)
            page.fill("#materialInput", "전치사 in on at이 헷갈려")
            page.click("#makeAiBtn"); page.wait_for_timeout(1500)
            step("AI question lesson opens (AI로 분석)", page.locator("#screen-lesson").is_visible())
            step("AI question prompt sent", len(q_calls) == 1 and "질문에 답하는 미니 과외 레슨" in q_calls[0], len(q_calls))
            step("AI question prompt uses native intuition", len(q_calls) >= 1 and all(k in q_calls[0] for k in ["원어민 감각", "거리감", "말투 온도", "상상", "가능성", "방향", "~할 것이다"]) and ("한 발 물러" in q_calls[0]), ("missing" if not q_calls else "".join(k for k in ["원어민 감각", "거리감", "말투 온도", "상상", "가능성", "방향", "~할 것이다", "한 발 물러"] if k not in q_calls[0]) or "all"))
            step("AI explanation lead shown", "테스트 핵심 설명" in page.inner_text("#lessonPanel .explain-lead"), page.inner_text("#lessonPanel .explain-lead")[:50])
            step("AI example sentences 5", page.locator("#lessonPanel .ex-sent").count() == 5, page.locator("#lessonPanel .ex-sent").count())
            step("AI compare rows 2", page.locator("#lessonPanel .compare-row").count() == 2, page.locator("#lessonPanel .compare-row").count())
            step("AI lesson header badge", "AI 질문 설명" in page.inner_text("#lessonSub"), page.inner_text("#lessonSub"))
            scan(page, "ai-question-step1")
            page.screenshot(path=os.path.join(OUT, "deeptutor-ai-question-step1.png"))
            page.click("#stepNext"); page.wait_for_timeout(300)
            step("AI question expressions 4", page.locator("#lessonPanel .expr").count() == 4, page.locator("#lessonPanel .expr").count())
            page.click("#stepNext"); page.wait_for_timeout(300)
            step("AI question quiz preview 4", page.locator("#lessonPanel .quiz-prev").count() == 4, page.locator("#lessonPanel .quiz-prev").count())
            scan(page, "ai-question-step3")
            page.click("#lessonPanel [data-lesson-quiz]"); page.wait_for_timeout(500)
            ai_items = page.evaluate("() => window.DT.quizRun().items.map(i => ({type:i.type, answer:i.answer, options:i.options||null}))")
            step("AI quiz items 4 (blank+nuance)", len(ai_items) == 4 and any(i["type"] == "blank" for i in ai_items) and any(i["type"] == "nuance" for i in ai_items), json.dumps([i["type"] for i in ai_items]))
            for i in range(4):
                item = page.evaluate("() => { const q=window.DT.quizRun(); const it=q.items[q.idx]; return {type:it.type, answer:it.answer, options:it.options||null}; }")
                if item["type"] == "nuance":
                    idx = page.evaluate("() => { const q=window.DT.quizRun(); const it=q.items[q.idx]; return it.options.findIndex(o => o.toLowerCase() === String(it.answer).toLowerCase()); }")
                    page.locator("#quizRunBody .choice").nth(idx).click()
                else:
                    page.fill("#qInput", item["answer"])
                    page.click("#qSubmitBtn")
                page.wait_for_timeout(350)
                page.click("#qNextBtn"); page.wait_for_timeout(350)
            step("AI question quiz result 100%", page.locator(".result-hero .big").count() == 1 and page.inner_text(".result-hero .big") == "100%", page.inner_text(".result-hero .big") if page.locator(".result-hero .big").count() else "")
            page.click("#quizClose"); page.wait_for_timeout(300)
            page.click("#lessonBack"); page.wait_for_timeout(400)
            ai_card = page.locator('#customList .lesson-card[data-mode="question"]').first
            step("AI question card badge", "AI 질문 설명" in ai_card.inner_text(), ai_card.inner_text()[:90].replace("\n", " "))
            scan(page, "tutor-ai-question-card")
            page.screenshot(path=os.path.join(OUT, "deeptutor-tutor-question-cards.png"))

            # 바로 과외 만들기도 키가 있으면 Gemini 질문 설명 모드 호출
            page.fill("#materialInput", "would, could, should 차이")
            page.click("#makeLocalBtn"); page.wait_for_timeout(1500)
            step("makeLocalBtn also calls Gemini for question", len(q_calls) == 2 and page.locator("#screen-lesson").is_visible(), len(q_calls))
            page.click("#lessonBack"); page.wait_for_timeout(400)
            page.unroute("https://generativelanguage.googleapis.com/**")

            # (5) 리로드 후 질문 레슨 유지 + 구버전(mode 없는) 레슨 호환
            page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('deeptutor_v1')); s.custom.push({id:'legacy1',kind:'custom',ai:false,emoji:'📄',tag:'내 자료',title:'예전 자료',subtitle:'직접 추출 · 1문장',level:'내 자료',minutes:8,intro:'',sourceLabel:'내 자료',source:[{en:'Hello world.',ko:''}],expressions:[{id:'l0',en:'Hello world.',ko:'',nuance:'',grammar:'',blank:'world',nuanceShort:''}],grammar:[],questions:[],createdAt:Date.now()}); localStorage.setItem('deeptutor_v1', JSON.stringify(s)); }""")
            page.reload(wait_until="networkidle"); page.wait_for_timeout(600)
            q_cards = page.locator('#customList .lesson-card[data-mode="question"]').count()
            step("question lessons persisted after reload", q_cards == 5, q_cards)
            step("legacy lesson compatible", "예전 자료" in page.inner_text("#customList") and page.locator("#customList .lesson-card").count() == 6, page.locator("#customList .lesson-card").count())
            page.locator('#customList .lesson-card', has_text="예전 자료").click(); page.wait_for_timeout(400)
            step("legacy lesson opens as material", page.locator("#screen-lesson").is_visible() and page.locator("#lessonPanel .read-line").count() == 1, page.locator("#lessonPanel .read-line").count())
            page.click("#lessonBack"); page.wait_for_timeout(300)
            scan(page, "tutor-after-reload")
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle"); page.wait_for_timeout(500)

            # --- 자료 과외 모드에서도 한국어 질문 → 질문 설명 모드로 부드럽게 처리 ---
            page.click('#askModeSeg [data-ask-mode="material"]'); page.wait_for_timeout(250)
            page.fill("#materialInput", "in, on, at의 차이를 알려줘")
            page.click("#makeLocalBtn"); page.wait_for_timeout(800)
            step("Korean question in material mode routes to question lesson", page.locator("#screen-lesson").is_visible() and "핵심 설명" in page.inner_text("#lessonSteps") and "in" in page.inner_text("#lessonTitle").lower(), page.inner_text("#lessonTitle"))
            step("routed question lesson uses guide content", page.locator("#lessonPanel .explain-card").count() == 1 and page.locator("#lessonPanel .ex-sent").count() >= 4, page.locator("#lessonPanel .ex-sent").count())
            scan(page, "material-mode-question-lesson")
            page.click("#lessonBack"); page.wait_for_timeout(350)
            step("material mode stays selected after question lesson", "on" in (page.get_attribute('#askModeSeg [data-ask-mode="material"]', "class") or ""))
            scan(page, "tutor-material-after-question")

            # 최종 상단 스크린샷 (첫 방문 상태)
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(3400)
            page.evaluate("window.scrollTo(0,0)")
            page.wait_for_timeout(300)
            scan(page, "final-top")
            step("fresh top hero", page.inner_text("#heroPct") == "0%", page.inner_text("#heroPct"))
            page.screenshot(path=os.path.join(OUT, "deeptutor-preview.png"))

            # 콘솔 오류 요약 (모의 404/429 응답 로그는 제외)
            errs = [c for c in results["console"] if c["type"] == "error" and "Failed to load resource" not in c["text"]]
            step("console errors = 0", len(errs) == 0, json.dumps(errs[:5], ensure_ascii=False))
            step("page errors = 0", len(results["pageerrors"]) == 0, json.dumps(results["pageerrors"][:5], ensure_ascii=False))
            bad_green = {k: v for k, v in results["green_small"].items() if v}
            step("green text >= 12px", len(bad_green) == 0, json.dumps(bad_green, ensure_ascii=False))
            bad_ov = {k: v for k, v in results["overflow"].items() if v["sw"] > 391 or v["cw"] > 391}
            step("no horizontal overflow", len(bad_ov) == 0, json.dumps(bad_ov, ensure_ascii=False))

            ctx.close(); browser.close()
    finally:
        server.terminate()
        try: server.wait(timeout=3)
        except Exception: pass

    fails = [s for s in results["steps"] if not s["ok"]]
    print("\n===== SUMMARY =====")
    print(f"{len(results['steps'])-len(fails)}/{len(results['steps'])} checks passed")
    if fails:
        for f in fails: print("FAILED:", f["name"], "|", f["extra"])
    with open(os.path.join(ROOT, "_qa_result.json"), "w") as fh:
        json.dump(results, fh, ensure_ascii=False, indent=1)
    return 0 if not fails else 1

if __name__ == "__main__":
    sys.exit(main())
