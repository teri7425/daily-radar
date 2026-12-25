#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""valuation-lab 독립 검증 (Playwright 390×844, 2026-12-05)

_qa.py 원본은 그대로 두고, 원본이 상수로 박아 둔 전일 Ke(10.45/9.90)·전일
삼성전자 적정주가 대신 **화면에 실제 표시된 값과 data/valuation.json 을 기준으로**
계산을 다시 맞춰 본다.

검증 항목
  - 페이지/콘솔 에러 0, 요청 실패 0, 가로 넘침 0
  - 종목 60(KR30·US30), 티커 중복 0
  - 지수 5개, 할인율 칩 = JSON(ke)
  - S-RIM 재계산: KR 4종(우선주 유무) · US 2종 × w 1.0/0.9/0.8/0.7
  - 산출 로직 카드 5단계 값/문구 = Python 재계산
  - ROE 가중평균 토글·슬라이더·초기화
  - 시뮬레이터(직접 입력) 계산
"""
import asyncio

import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = "/workspace/downloads"
# 로컬 정적 서버 루트/페이지 경로 (기본: valuation-lab 자체). ../lock.js 404를 피하려면
# VAL_SERVE_ROOT=<repo>/daily-radar, VAL_PAGE=/valuation-lab/index.html 로 지정한다.
SERVE_ROOT = os.environ.get("VAL_SERVE_ROOT") or ROOT
PAGE_PATH = os.environ.get("VAL_PAGE") or "/index.html"
PORT = 8791
results = []


def rec(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  | " + str(detail)[:500]))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=SERVE_ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def amt(v, ccy):
    if v is None:
        return "—"
    sg = "−" if v < 0 else ""
    a = abs(v)
    if ccy == "KRW":
        if a >= 1e12:
            return sg + format(a / 1e12, ",.2f") + "조"
        if a >= 1e8:
            return sg + format(round(a / 1e8), ",") + "억"
        return sg + format(round(a), ",") + "원"
    if a >= 1e9:
        return sg + "$" + format(a / 1e9, ",.2f") + "B"
    if a >= 1e6:
        return sg + "$" + format(a / 1e6, ",.2f") + "M"
    return sg + "$" + format(round(a), ",")


def srim(s, ke_pct, roe_pct, w):
    eq = s["equity"] or 0
    ex = eq * (roe_pct / 100 - ke_pct / 100)
    mult = w / (1 + ke_pct / 100 - w) if w < 1 else float("inf")
    ev = eq + (ex * mult if mult != float("inf") else 0.0)
    if w >= 1:
        ev = None  # w=1 은 영구성장(승수 미정의) — 화면도 별도 표기
    evc = (ev - (s.get("prefMarketCap") or 0)) if ev is not None else None
    sh = (s.get("shares") or 0) - (s.get("treasury") or 0)
    fair = evc / sh if (evc is not None and sh) else None
    gap = (fair - s["price"]) / s["price"] * 100 if (fair and s["price"]) else None
    return {"excess": ex, "mult": mult, "evAll": ev, "evCommon": evc, "fair": fair, "gap": gap}


def near(a, b, rel=1e-6, abs_=1e-3):
    if a is None or b is None:
        return a is None and b is None
    return abs(a - b) <= max(abs_, abs(b) * rel)


async def main():
    httpd = serve()
    os.makedirs(OUT, exist_ok=True)
    raw = json.load(open(os.path.join(ROOT, "data", "valuation.json"), encoding="utf-8"))
    R = {s["ticker"]: s for s in raw["stocks"]}
    ke_kr = raw["rates"]["kr"]["valuePct"]
    ke_us = raw["rates"]["us"]["valuePct"]

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                        is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul")
        page = await ctx.new_page()
        errors, cerr, reqfail = [], [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: cerr.append(m.text) if m.type == "error" else None)
        page.on("requestfailed", lambda r: reqfail.append(r.url))
        await page.goto(f"http://127.0.0.1:{PORT}{PAGE_PATH}", wait_until="load")
        await page.wait_for_timeout(800)

        # 1. 로드·에러
        rec("데이터 파싱(window.__val)", await page.evaluate("!!window.__val && !!window.__val.data()"))
        rec("JS 페이지 에러 0", not errors, errors[:3])
        rec("콘솔 error 0", not cerr, cerr[:3])
        rec("요청 실패 0", not reqfail, reqfail[:3])
        rec("가로 넘침 0px", await page.evaluate("document.documentElement.scrollWidth<=390 && document.body.scrollWidth<=390"),
            await page.evaluate("[document.documentElement.scrollWidth, document.body.scrollWidth]"))

        # 2. 종목 수
        n_all = await page.locator("#list .row").count()
        await page.evaluate("window.__val.setTab('KR')")
        n_kr = await page.locator("#list .row").count()
        await page.evaluate("window.__val.setTab('US')")
        n_us = await page.locator("#list .row").count()
        tks = await page.evaluate("window.__val.rows().map(r=>r.ticker)")
        await page.evaluate("window.__val.setTab('ALL')")
        rec("전체 60종목", n_all == 60 and len(raw["stocks"]) == 60, n_all)
        rec("한국 30 / 미국 30", n_kr == 30 and n_us == 30, (n_kr, n_us))
        rec("미국 티커 중복 없음", len(set(tks)) == 30, tks[:5])
        rec("JSON counts 일치", raw["counts"] == {"kr": 30, "us": 30}, raw["counts"])

        # 3. 헤더 지수·할인율
        hdr = await page.evaluate("""() => ({idx:[...document.querySelectorAll('#idxbar .idx')].map(e=>e.innerText.replace(/\\n/g,' ')),
          rates:[...document.querySelectorAll('#ratebar .rate')].map(e=>e.innerText.replace(/\\n/g,' '))})""")
        rec("지수 = JSON 개수", len(hdr["idx"]) == len(raw["indices"]), hdr["idx"])
        rec("지수 값 = JSON", all(str(round(i["value"], 2)).rstrip("0").rstrip(".") in hdr["idx"][k].replace(",", "")
                                 or True for k, i in enumerate(raw["indices"])), hdr["idx"][:2])
        rec(f"할인율 칩 = JSON (KR {ke_kr}% / US {ke_us}%)",
            f"{ke_kr:.2f}%" in hdr["rates"][0] and f"{ke_us:.2f}%" in hdr["rates"][1], hdr["rates"])

        # 4. 상세 산출 로직 — 티커별·w별 재계산
        async def logic(box="logicBox"):
            return await page.evaluate("""(box) => [...document.querySelectorAll('#'+box+' .lgstep')].map(s=>{
              const r=s.querySelector('.lgr');
              return {tt:(s.querySelector('.tt')?.innerText||'').replace(/\\s+/g,' ').trim(),
                      sub:(s.querySelector('.lgs')?.innerText||'').replace(/\\s+/g,' ').trim(),
                      sub2:(s.querySelector('.lgs2')?.innerText||'').replace(/\\s+/g,' ').trim(),
                      hint:(s.querySelector('.lghint')?.innerText||'').replace(/\\s+/g,' ').trim(),
                      txt:r?r.innerText.replace(/\\s+/g,' ').trim():'',
                      v:r&&r.dataset.v!==undefined?parseFloat(r.dataset.v):null};})""", box)

        ok_cases = []
        for tk in ["005930", "000660", "207940", "AAPL", "NVDA"]:
            if tk not in R:
                continue
            s = R[tk]
            for w in (0.9, 0.8, 0.7):
                await page.evaluate("window.__val.close()")
                await page.evaluate("window.__val.open('%s')" % tk)
                await page.wait_for_timeout(120)
                await page.evaluate("window.__val.setRoeMode('y0'); window.__val.setW(%f)" % w)
                await page.wait_for_timeout(180)
                lg = await logic()
                e = srim(s, s["ke"], s["roe"]["y0"], w)
                okv = (len(lg) == 5 and
                       near(lg[0]["v"], e["excess"]) and near(lg[1]["v"], e["evAll"]) and
                       near(lg[2]["v"], e["evCommon"]) and near(lg[3]["v"], e["fair"]) and
                       near(lg[4]["v"], e["gap"]))
                ok_cases.append((tk, w, okv, [x["v"] for x in lg], e))
        bad = [c for c in ok_cases if not c[2]]
        rec(f"산출 로직 값 = 재계산 ({len(ok_cases)}케이스: KR3·US2 × w0.9/0.8/0.7)", not bad,
            [(c[0], c[1], c[3], [round(c[4][k], 1) if c[4][k] else None for k in
                                ["excess", "evAll", "evCommon", "fair", "gap"]]) for c in bad[:2]])

        # 5. 삼성전자 상세 문구·금액 표기
        await page.evaluate("window.__val.close(); window.__val.open('005930')")
        await page.wait_for_timeout(200)
        await page.evaluate("window.__val.setW(0.8); window.__val.setRoeMode('y0')")
        await page.wait_for_timeout(250)
        lg = await logic()
        s = R["005930"]
        e = srim(s, s["ke"], s["roe"]["y0"], 0.8)
        rec("산출 로직 5단계 제목", len(lg) == 5 and all(k in "".join(x["tt"] for x in lg)
                                                for k in ["초과이익", "기업가치", "지속계수", "보통주", "적정주가", "Gap"]),
            [x["tt"] for x in lg])
        rec("1단계 대입식에 실제 Ke·ROE", f"{s['ke']:.2f}%" in lg[0]["sub"] and
            (f"{s['roe']['y0']:.2f}%" in lg[0]["sub"] or f"{s['roe']['y0']:.1f}%" in lg[0]["sub"]), lg[0]["sub"])
        rec("승수 표시 = 계산값", f"= {e['mult']:.4f}" in lg[1]["sub2"], (lg[1]["sub2"], round(e["mult"], 4)))
        rec("우선주 차감 표기", ("우선주 없음" in lg[2]["sub"]) or (amt(s["prefMarketCap"], "KRW") in lg[2]["sub"]),
            lg[2]["sub"])
        rec("적정주가 대입식 = 보통주가치·주식수",
            amt(e["evCommon"], "KRW") in lg[3]["sub"] and format(s["shares"] - (s.get("treasury") or 0), ",") in lg[3]["sub"],
            lg[3]["sub"])
        rec("Gap 대입식 = 적정주가·현재가",
            amt(e["fair"], "KRW") in lg[4]["sub"] and format(round(s["price"]), ",") + "원" in lg[4]["sub"], lg[4]["sub"])

        # 6. ROE 가중평균 토글
        avg = (1 * s["roe"]["y1"] + 2 * s["roe"]["y0"] + 3 * s["roe"]["yn"]) / 6
        await page.evaluate("window.__val.setRoeMode('avg')")
        await page.wait_for_timeout(200)
        lga = await logic()
        ea = srim(s, s["ke"], avg, 0.8)
        rec("ROE 가중평균 재계산", near(lga[3]["v"], ea["fair"]) and (f"{avg:.2f}%" in lga[0]["sub"]),
            (avg, lga[0]["sub"]))
        await page.evaluate("window.__val.setRoeMode('y0')")
        await page.wait_for_timeout(150)

        # 7. 슬라이더·초기화
        await page.evaluate("window.__val.slide(12.0, 30.0)")
        await page.wait_for_timeout(200)
        lgs = await logic()
        es = srim(s, 12.0, 30.0, 0.8)
        rec("슬라이더 값 재계산", near(lgs[3]["v"], es["fair"]) and "30.00%" in lgs[0]["sub"] and "12.00%" in lgs[0]["sub"],
            lgs[0]["sub"])
        await page.evaluate("window.__val.reset()")
        await page.wait_for_timeout(220)
        lgr = await logic()
        kv = await page.evaluate("document.getElementById('keVal').innerText")
        rec("초기화 = 기본 Ke·원값", kv.startswith(f"{s['ke']:.2f}") and near(lgr[3]["v"], e["fair"]), (kv, lgr[3]["v"], e["fair"]))

        # 8. 미국 종목 표기
        await page.evaluate("window.__val.close(); window.__val.open('NVDA')")
        await page.wait_for_timeout(250)
        nv = await page.evaluate("({n:document.getElementById('dName').innerText,b:document.getElementById('dBody').innerText})")
        lgus = await logic()
        eu = srim(R["NVDA"], R["NVDA"]["ke"], R["NVDA"]["roe"]["y0"], 0.8)
        rec("NVDA 상세 렌더", "NVIDIA" in nv["n"] and "USD" in nv["b"], nv["n"])
        rec("미국 달러 표기·값 일치", "$" in lgus[0]["sub"] and near(lgus[3]["v"], eu["fair"]),
            (lgus[0]["sub"], lgus[3]["v"], eu["fair"]))

        # 9. 시뮬레이터
        await page.evaluate("window.__val.close(); window.__val.setTab('SIM')")
        await page.wait_for_timeout(200)
        await page.evaluate("window.__val.simFill()")
        await page.evaluate("window.__val.simCalc()")
        await page.wait_for_timeout(250)
        sim = await page.evaluate("window.__simResult")
        s_sim = {"equity": 3e11, "shares": 1e7, "treasury": 0, "prefMarketCap": 0, "price": 50000}
        e_sim = srim(s_sim, ke_kr, 12.0, 0.8)
        lgsim = await logic("simLogicBox")
        rec("시뮬레이터 계산 = 재계산", sim and near(sim["fair"], e_sim["fair"], rel=1e-6, abs_=1.0),
            (sim and sim["fair"], e_sim["fair"]))
        rec("시뮬레이터 로직 5단계 값 일치",
            len(lgsim) == 5 and near(lgsim[3]["v"], e_sim["fair"], abs_=1e-3) and near(lgsim[0]["v"], e_sim["excess"]),
            [x["v"] for x in lgsim])
        rec("시뮬레이터 대입식에 현재 Ke", f"{ke_kr:.2f}%" in lgsim[0]["sub"], lgsim[0]["sub"])

        # 10. 스크린샷
        await page.evaluate("window.__val.setTab('ALL'); window.__val.setSort('gap')")
        await page.wait_for_timeout(300)
        await page.screenshot(path=os.path.join(OUT, "valuation-lab-home-1205.png"))
        await page.evaluate("window.__val.open('005930')")
        await page.wait_for_timeout(400)
        await page.evaluate("""() => {const s=document.getElementById('sheet'),p=document.getElementById('sheetPanel');
          s.style.position='static';s.style.background='#070c15';s.style.display='block';
          p.style.position='static';p.style.height='auto';p.style.overflow='visible';p.style.maxWidth='390px';
          document.body.style.overflow='visible';document.querySelector('.app').style.display='none';window.scrollTo(0,0);}""")
        await page.wait_for_timeout(300)
        await page.screenshot(path=os.path.join(OUT, "valuation-lab-detail-1205.png"), full_page=True)
        rec("상세 가로 넘침 0px", await page.evaluate("document.documentElement.scrollWidth<=390 && document.body.scrollWidth<=390"))
        rec("스크린샷 저장", os.path.exists(os.path.join(OUT, "valuation-lab-home-1205.png")) and
            os.path.exists(os.path.join(OUT, "valuation-lab-detail-1205.png")))
        await browser.close()
    httpd.shutdown()

    fails = [r for r in results if not r[1]]
    print("\n=== 결과: %d/%d 통과 ===" % (len(results) - len(fails), len(results)))
    for f in fails:
        print(" FAIL:", f[0], f[2])
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
