#!/usr/bin/env python3
"""DeepTutor English — 390x844 Playwright QA."""
import json, os, subprocess, sys, time, hashlib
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

            page.click("#stepNext"); page.wait_for_timeout(350)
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
            scan(page, "lesson-step4")
            page.screenshot(path=os.path.join(OUT, "deeptutor-lesson-chat.png"))
            page.click("#lessonBack"); page.wait_for_timeout(400)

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

            # 노트 패널 전환
            for nb in ["history", "mastery", "backup", "weak"]:
                page.click(f'#nbSeg [data-nb="{nb}"]'); page.wait_for_timeout(250)
                step(f"notebook panel {nb}", page.locator(f"#nb{ nb.capitalize() }").is_visible())
                scan(page, f"notebook-{nb}")

            # 설정 시트
            page.click("#settingsBtn"); page.wait_for_timeout(400)
            step("settings sheet", page.locator("#sheet").is_visible())
            step("accent buttons", page.locator("#accentRow button").count() == 2)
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
            def gemini_mock(route):
                u = route.request.url
                seen.append(u)
                if "gemini-3.8-flash" in u:
                    route.fulfill(status=404, body='{"error":{"message":"not found"}}', content_type="application/json")
                elif "gemini-3.5-flash-lite" in u:
                    route.fulfill(status=429, body='{"error":{"message":"quota"}}', content_type="application/json")
                else:
                    route.fulfill(status=200, content_type="application/json",
                                  body=json.dumps({"candidates": [{"content": {"parts": [{"text": "테스트 튜터 응답입니다. 핵심은 on the house의 무료 뉘앙스입니다."}]}}]}))
            page.route("https://generativelanguage.googleapis.com/**", gemini_mock)
            page.evaluate("window.DT.openLesson('spain', 3)")
            page.wait_for_timeout(400)
            page.fill("#chatInput", "on the house와 free의 차이를 알려줘")
            page.click("#chatSend")
            page.wait_for_timeout(1800)
            ai_text = page.inner_text("#chatList")
            step("AI fallback answer shown", "테스트 튜터 응답" in ai_text)
            fallback_model = page.evaluate("window.DT.state().lastModel")
            step("AI fell back to gemini-3.6-flash", fallback_model == "gemini-3.6-flash", fallback_model)
            step("AI tried 3 models", len(seen) >= 3, len(seen))
            page.unroute("https://generativelanguage.googleapis.com/**")
            page.click("#lessonBack"); page.wait_for_timeout(300)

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
