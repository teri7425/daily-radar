#!/usr/bin/env python3
"""Economy & Insight Brief 로컬 QA — 390x844 모바일 뷰.

    python3 qa_local.py
"""
import json
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ROOT)
PORT = 8791
BASE = f"http://127.0.0.1:{PORT}/economy-brief/"


def main():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    out = {"console": [], "pageerrors": [], "failed": [], "checks": {}}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                            is_mobile=True, has_touch=True)
            pg.on("console", lambda m: out["console"].append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
            pg.on("pageerror", lambda e: out["pageerrors"].append(str(e)))
            pg.on("requestfailed", lambda r: out["failed"].append(f"{r.url} :: {r.failure}"))
            pg.goto(BASE, wait_until="networkidle")
            pg.wait_for_timeout(900)

            def no_overflow():
                return pg.evaluate("""() => {
                  const d = document.documentElement, b = document.body;
                  let worst = 0, tag = '';
                  document.querySelectorAll('*').forEach(el => {
                    const r = el.getBoundingClientRect();
                    if (r.right > worst) { worst = r.right; tag = el.tagName + '.' + (el.className||''); }
                  });
                  return {scrollW: d.scrollWidth, clientW: d.clientWidth, bodyW: b.scrollWidth, worstRight: Math.round(worst), tag};
                }""")

            out["checks"]["asof"] = pg.inner_text("#asOfDate")
            out["checks"]["asofNote"] = pg.inner_text("#asOfNote")
            out["checks"]["title"] = pg.title()
            out["checks"]["core3"] = pg.eval_on_selector_all("#coreThree .item", "els => els.length")
            out["checks"]["briefs_total"] = pg.eval_on_selector("[data-p='전체']", "el => el.innerText")
            out["checks"]["cards_P1"] = pg.eval_on_selector_all("#briefList .bcard", "els => els.length")
            out["checks"]["tab1_overflow"] = no_overflow()
            pg.screenshot(path=os.path.join(ROOT, "qa-1-priority.png"), full_page=False)
            pg.screenshot(path=os.path.join(ROOT, "qa-1-priority-full.png"), full_page=True)

            # 필터 P3
            pg.click("[data-p='P3']")
            pg.wait_for_timeout(200)
            out["checks"]["cards_P3"] = pg.eval_on_selector_all("#briefList .bcard", "els => els.length")
            pg.click("[data-p='P2']")
            pg.wait_for_timeout(200)
            out["checks"]["cards_P2"] = pg.eval_on_selector_all("#briefList .bcard", "els => els.length")
            pg.click("[data-p='P1']")
            pg.wait_for_timeout(200)
            out["checks"]["cards_P1_after"] = pg.eval_on_selector_all("#briefList .bcard", "els => els.length")

            # 탭2
            pg.click("#tab-top")
            pg.wait_for_timeout(250)
            out["checks"]["top_cards"] = pg.eval_on_selector_all("#topList .rcard", "els => els.length")
            out["checks"]["top_overflow"] = no_overflow()
            out["checks"]["tab2_hidden_brief"] = pg.eval_on_selector("#p-brief", "el => el.hasAttribute('hidden')")
            pg.screenshot(path=os.path.join(ROOT, "qa-2-top10.png"))
            pg.screenshot(path=os.path.join(ROOT, "qa-2-top10-full.png"), full_page=True)

            # 탭3
            pg.click("#tab-ins")
            pg.wait_for_timeout(250)
            out["checks"]["ins_cards"] = pg.eval_on_selector_all("#insList .rcard", "els => els.length")
            out["checks"]["ins_chips"] = pg.eval_on_selector_all("#insChips .chip", "els => els.map(e => e.innerText.replace(/\\n/g,' '))")
            out["checks"]["ins_overflow"] = no_overflow()
            pg.screenshot(path=os.path.join(ROOT, "qa-3-insight.png"))
            pg.screenshot(path=os.path.join(ROOT, "qa-3-insight-full.png"), full_page=True)
            # 분류 칩별 카드 수
            counts = {}
            for gid in ["lang", "health", "sci", "mind", "money", "tech", "all"]:
                pg.click("[data-ig='%s']" % gid)
                pg.wait_for_timeout(150)
                counts[gid] = pg.eval_on_selector_all("#insList .rcard", "els => els.length")
            out["checks"]["ins_by_group"] = counts
            out["checks"]["ins_overflow_filtered"] = no_overflow()
            pg.click("[data-ig='money']")
            pg.wait_for_timeout(200)
            pg.screenshot(path=os.path.join(ROOT, "qa-3-money.png"))

            # 탭4
            pg.click("#tab-sum")
            pg.wait_for_timeout(250)
            out["checks"]["key_stat"] = pg.inner_text("#keyStat")
            out["checks"]["sum_overflow"] = no_overflow()
            pg.fill("#urlIn", "https://youtu.be/eREvcdwbe_c")
            pg.click("#btnSum")
            pg.wait_for_timeout(400)
            out["checks"]["no_key_msg"] = pg.inner_text("#sumOut")[:80]
            pg.click("#btnKey")
            pg.wait_for_timeout(150)
            out["checks"]["keybox_visible"] = pg.eval_on_selector("#keyBox", "el => !el.hidden")
            pg.screenshot(path=os.path.join(ROOT, "qa-4-summary.png"))
            pg.screenshot(path=os.path.join(ROOT, "qa-4-summary-full.png"), full_page=True)

            # 데이터 로드 경로 확인
            out["checks"]["json_ok"] = pg.evaluate(
                "fetch('data/briefing.json').then(r => r.status).catch(e => 'ERR ' + e.message)")
            pg.wait_for_timeout(300)
            out["checks"]["json_status"] = pg.evaluate(
                "() => fetch('data/briefing.json').then(r => r.status)")
            out["checks"]["lock_visible"] = pg.evaluate(
                "() => !!document.getElementById('dr-lock')")
            out["checks"]["manifest"] = pg.evaluate("() => fetch('manifest.json').then(r => r.status)")
            b.close()
    finally:
        srv.terminate()
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
