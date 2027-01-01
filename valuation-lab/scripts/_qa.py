#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""valuation-lab 로컬 검증 (Playwright 390×844)

- 콘솔 에러 / 페이지 에러 0
- 가로 넘침 0px
- 한국 30 · 미국 30 로드, 검색, 정렬
- 종목 상세: w별 적정주가 · 모델 표 · ROE 토글 · 슬라이더 재계산 · 초기값 복원
- 산출 로직 블록: 5단계 공식·대입·결과 표시, w/ROE토글/슬라이더 동적 갱신, 값 일치
- 직접 입력 시뮬레이터 계산 · 산출 로직 요약
- 스크린샷 downloads/valuation-lab-home.png / -detail.png / -logic-detail.png
"""
import asyncio
import functools
import http.server
import json
import os
import socketserver
import threading

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# index.html 이 ../lock.js(저장소 공통 잠금 스크립트)를 불러오므로, 로컬 서버는 저장소 루트를 열고
# 페이지는 /valuation-lab/index.html 로 접근한다(404 콘솔 에러 방지).
SERVE_ROOT = os.environ.get("VAL_SERVE_ROOT") or os.path.dirname(ROOT)
PAGE_PATH = os.environ.get("VAL_PAGE") or ("/valuation-lab/index.html" if os.path.exists(
    os.path.join(os.path.dirname(ROOT), "lock.js")) else "/index.html")
OUT = "/workspace/downloads"
PORT = 8767
results = []


def rec(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  | " + str(detail)[:400]))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=SERVE_ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main():
    httpd = serve()
    os.makedirs(OUT, exist_ok=True)
    # 기대값은 data/valuation.json(당일 · 60종목)에서 읽는다 — 전일 Ke·삼성전자 수치를 상수로 박지 않는다.
    raw = json.load(open(os.path.join(ROOT, "data", "valuation.json"), encoding="utf-8"))
    RAW = {s["ticker"]: s for s in raw["stocks"]}
    ke_kr = raw["rates"]["kr"]["valuePct"]
    ke_us = raw["rates"]["us"]["valuePct"]
    assert raw["counts"] == {"kr": 30, "us": 30} and len(raw["stocks"]) == 60, raw["counts"]

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await browser.new_context(viewport={"width": 390, "height": 844},
                                        device_scale_factor=2, is_mobile=True, has_touch=True,
                                        locale="ko-KR", timezone_id="Asia/Seoul")
        page = await ctx.new_page()
        errors, console_err = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: console_err.append(m.text) if m.type == "error" else None)
        page.on("requestfailed", lambda r: console_err.append("REQFAIL " + r.url))

        await page.goto(f"http://127.0.0.1:{PORT}{PAGE_PATH}", wait_until="load")
        await page.wait_for_timeout(700)

        # ---------- 1. 로드 ----------
        rec("페이지 로드 · 데이터 파싱", await page.evaluate("!!window.__val && !!window.__val.data()"))
        rec("JS 페이지 에러 0", len(errors) == 0, errors)
        rec("콘솔 error 0", len(console_err) == 0, console_err[:4])

        # ---------- 1-b. 기본 w=0.8 ----------
        st0 = await page.evaluate("window.__val.state().w")
        chip0 = await page.evaluate("document.querySelector('#wsel .chip.on')?.dataset.w || null")
        meta0 = await page.evaluate("document.getElementById('listCount').innerText")
        first0 = await page.evaluate("""() => {
          const row = document.querySelector('#list .row');
          return {r2: row ? row.querySelector('.r2').innerText.replace(/\\s+/g,' ') : '',
                  badge: row ? row.querySelector('.badge').innerText : ''};
        }""")
        rec("기본 w=0.8 (상태값)", abs(st0 - 0.8) < 1e-9, st0)
        rec("기본 w=0.8 칩 활성", chip0 is not None and abs(float(chip0) - 0.8) < 1e-9, chip0)
        rec("목록 메타 w=0.8 표시", "w=0.8" in meta0, meta0)
        rec("초기 적정주가·Gap% 표시", "적정" in first0["r2"] and any(c.isdigit() for c in first0["r2"]) and "%" in first0["badge"], first0)

        # ---------- 2. 가로 넘침 ----------
        ov = await page.evaluate("""() => {
          const de = document.documentElement;
          const over = [];
          document.querySelectorAll('body *').forEach(el=>{
            const r = el.getBoundingClientRect();
            if (r.width>0 && (r.right > 391.5 || r.left < -1.5)) over.push((el.className||el.tagName)+':'+Math.round(r.right));
          });
          return {sw: de.scrollWidth, cw: de.clientWidth, bw: document.body.scrollWidth, over: over.slice(0,6)};
        }""")
        rec("가로 넘침 0px", ov["sw"] <= 390 and ov["bw"] <= 390, ov)

        # ---------- 3. 헤더: 지수·할인율 ----------
        hdr = await page.evaluate("""() => ({
          idx: [...document.querySelectorAll('#idxbar .idx')].map(e=>e.innerText.replace(/\\n/g,' ')),
          rates: [...document.querySelectorAll('#ratebar .rate')].map(e=>e.innerText.replace(/\\n/g,' '))
        })""")
        rec("지수 6개 표시(코스피·코스닥·S&P500·NASDAQ100·다우·SOX)", len(hdr["idx"]) == 6,
            hdr["idx"])
        rec("KOSPI·S&P500·다우 지수값 존재", any("코스피" in x and any(c.isdigit() for c in x) for x in hdr["idx"])
            and any("S&P" in x for x in hdr["idx"]) and any("다우" in x and any(c.isdigit() for c in x) for x in hdr["idx"]), hdr["idx"])
        rec(f"할인율 칩 KR {ke_kr:.2f}% / US {ke_us:.2f}%",
            f"{ke_kr:.2f}%" in hdr["rates"][0] and f"{ke_us:.2f}%" in hdr["rates"][1], hdr["rates"])

        # ---------- 4. 목록 ----------
        n_all = await page.locator("#list .row").count()
        rec("전체 탭 60종목", n_all == 60, n_all)
        await page.evaluate("window.__val.setTab('KR')")
        n_kr = await page.locator("#list .row").count()
        rec("한국 TOP 30 = 30종목", n_kr == 30, n_kr)
        await page.evaluate("window.__val.setTab('US')")
        n_us = await page.locator("#list .row").count()
        rec("미국 TOP 30 = 30종목", n_us == 30, n_us)

        # 실제 30개가 서로 다른 종목인지
        tks = await page.evaluate("window.__val.rows().map(r=>r.ticker)")
        rec("미국 30종목 티커 중복 없음", len(set(tks)) == 30, tks[:6])

        await page.evaluate("window.__val.setTab('ALL')")

        # ---------- 5. 검색 ----------
        await page.evaluate("window.__val.setQuery('삼성')")
        q1 = await page.locator("#list .row").count()
        q1names = await page.locator("#list .row .nm").all_inner_texts()
        rec("검색 '삼성' 필터", q1 >= 5 and all("삼성" in n for n in q1names), (q1, q1names))
        await page.evaluate("window.__val.setQuery('NVDA')")
        q2 = await page.locator("#list .row").count()
        nm2 = await page.locator("#list .row .nm").first.inner_text()
        rec("검색 'NVDA' 1건", q2 == 1 and "NVIDIA" in nm2, (q2, nm2))
        await page.evaluate("window.__val.setQuery('없는종목xyz')")
        empty = await page.locator("#list .row").count()
        rec("검색 결과 없음 안내", empty == 0, empty)
        await page.evaluate("window.__val.setQuery('')")

        # ---------- 6. 정렬 ----------
        await page.evaluate("window.__val.setSort('gap')")
        gaps = await page.evaluate("window.__val.rows().map(r=>r.gap)")
        gaps_num = [g for g in gaps if g is not None]
        rec("Gap% 내림차순 정렬", all(gaps_num[i] >= gaps_num[i+1] - 1e-9 for i in range(len(gaps_num)-1)),
            gaps_num[:5])
        await page.evaluate("window.__val.setSort('mcap')")
        mc = await page.evaluate("window.__val.rows().map(r=>r.ticker)")
        rec("시총순 정렬 (삼성전자·애플 상단)", mc[0] in ("005930", "AAPL", "MSFT"), mc[:3])
        await page.evaluate("window.__val.setSort('roe')")
        roes = await page.evaluate("window.__val.rows().map(r=>window.__val.roeOf(window.__val.data().stocks.find(s=>s.ticker===r.ticker),'y0'))")
        rn = [r for r in roes if r is not None]
        rec("ROE 내림차순 정렬", all(rn[i] >= rn[i+1] - 1e-9 for i in range(len(rn)-1)), rn[:4])
        await page.evaluate("window.__val.setSort('gap')")

        # ---------- 7. w 선택 ----------
        await page.evaluate("window.__val.setW(0.7)")
        st = await page.evaluate("window.__val.state().w")
        rec("w 선택 0.7 반영", abs(st - 0.7) < 1e-9, st)
        gap07 = await page.evaluate("window.__val.rows().map(r=>r.gap)")
        await page.evaluate("window.__val.setW(0.8)")
        rec("w 칩 재선택 0.8 반영", abs(await page.evaluate("window.__val.state().w") - 0.8) < 1e-9)
        gap08 = await page.evaluate("window.__val.rows().map(r=>r.gap)")
        rec("w 변경 시 Gap% 재계산", any(a is not None and b is not None and abs(a-b) > 1e-6 for a, b in zip(gap07, gap08)), (gap07[:3], gap08[:3]))

        # ---------- 8. 상세 ----------
        await page.evaluate("window.__val.open('005930')")
        await page.wait_for_timeout(350)
        rec("상세 시트 열림", await page.evaluate("document.getElementById('sheet').classList.contains('open')"))
        d = await page.evaluate("""() => {
          const t = [...document.querySelectorAll('#dBody .tbl tr')].map(r=>r.innerText.replace(/\\s+/g,' ').trim());
          const kv = [...document.querySelectorAll('#dBody .kv .r')].map(r=>r.innerText.replace(/\\s+/g,' ').trim());
          return {t, kv, h: document.getElementById('dBody').innerText.slice(0,300),
                  bars: [...document.querySelectorAll('#dBody .wb')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())};
        }""")
        rec("상세 w 테이블 4행(1.0/0.9/0.8/0.7)", sum(1 for x in d["t"] if x.startswith("w") or x[:3] in ("1.0", "0.9", "0.8", "0.7")) >= 4, d["t"])
        rec("상세 바차트 현재가+w 4개", len(d["bars"]) == 5, d["bars"])
        rec("모델 표에 Ke·B₀·초과이익", any("할인율" in x for x in d["kv"]) and any("자기자본" in x for x in d["kv"]) and any("초과이익" in x for x in d["kv"]), d["kv"])
        rec("상세 기본 기준 w=0.8", "w=0.8" in d["h"], d["h"][:200])

        # 계산 검증: 페이지 계산 vs 파이썬 재계산
        calc = await page.evaluate("""() => {
          const s = window.__val.data().stocks.find(x=>x.ticker==='005930');
          const m = window.__val.model(s, s.ke, s.roe.y0, 1.0);
          return {fair:m.fair, gap:m.gap, eq:s.equity, roe:s.roe.y0, ke:s.ke, shares:s.shares, treas:s.treasury, pref:s.prefMarketCap, price:s.price};
        }""")
        ke, roe = calc["ke"] / 100, calc["roe"] / 100
        exp = calc["eq"] + calc["eq"] * (roe - ke) * (1.0 / (1 + ke - 1.0))
        exp_fair = (exp - calc["pref"]) / (calc["shares"] - calc["treas"])
        rec("S-RIM 계산식 일치(삼성전자 w1.0)",
            abs(exp_fair - calc["fair"]) < 1e-3 and abs((exp_fair / calc["price"] - 1) * 100 - calc["gap"]) < 1e-6,
            (calc["fair"], exp_fair))

        # ---------- 8-b. 산출 로직 · 실제 대입 과정 블록 ----------
        def lg_amt(v, ccy):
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

        def exp_logic(s, ke, roe, w):
            eq = s["equity"]
            ex = eq * (roe / 100 - ke / 100)
            mult = w / (1 + ke / 100 - w)
            ev = eq + ex * mult
            evc = ev - (s.get("prefMarketCap") or 0)
            sh = s["shares"] - (s.get("treasury") or 0)
            fair = evc / sh
            gap = (fair - s["price"]) / s["price"] * 100 if s["price"] > 0 and fair > 0 else None
            return {"excess": ex, "mult": mult, "evAll": ev, "evCommon": evc, "fair": fair, "gap": gap}

        def near(a, b, rel=1e-7, abs_=1e-4):
            if a is None or b is None:
                return a is None and b is None
            return abs(a - b) <= max(abs_, abs(b) * rel)

        async def dom_logic(box="logicBox"):
            return await page.evaluate("""(box) => {
              const els = [...document.querySelectorAll('#'+box+' .lgstep')];
              return els.map(s=>{
                const r = s.querySelector('.lgr');
                return {
                  tt: (s.querySelector('.tt')?.innerText||'').replace(/\\s+/g,' ').trim(),
                  ff: (s.querySelector('.ff')?.innerText||'').trim(),
                  sub: (s.querySelector('.lgs')?.innerText||'').replace(/\\s+/g,' ').trim(),
                  sub2: (s.querySelector('.lgs2')?.innerText||'').replace(/\\s+/g,' ').trim(),
                  hint: (s.querySelector('.lghint')?.innerText||'').replace(/\\s+/g,' ').trim(),
                  txt: r ? r.innerText.replace(/\\s+/g,' ').trim() : '',
                  v: r && r.dataset.v!==undefined ? parseFloat(r.dataset.v) : null
                };
              });
            }""", box)

        lg = await dom_logic()
        tag0 = await page.evaluate("document.querySelector('#logicCard h3 .tag').textContent")
        s_ss = RAW["005930"]
        ke_ss = s_ss["ke"]              # 삼성전자에 적용된 할인율(KR)
        roe_ss = s_ss["roe"]["y0"]      # 기본 ROE = 컨센서스 y0
        e0 = exp_logic(s_ss, ke_ss, roe_ss, 0.8)

        def krw_txt(v):
            import math as _m
            return format(int(_m.floor(v + 0.5)), ",") + "원"
        rec("상세 산출 로직 카드 표시", len(lg) == 5, len(lg))
        rec("산출 로직 5단계 제목",
            len(lg) == 5 and "초과이익" in lg[0]["tt"] and "기업가치" in lg[1]["tt"] and "지속계수" in lg[1]["tt"]
            and "보통주 가치" in lg[2]["tt"] and "적정주가" in lg[3]["tt"] and "Gap" in lg[4]["tt"],
            [x["tt"] for x in lg])
        rec("각 단계 공식 표시",
            len(lg) == 5 and "B₀ × (ROE − Ke)" in lg[0]["ff"] and "w/(1+Ke−w)" in lg[1]["ff"]
            and "우선주" in lg[2]["ff"] and "÷" in lg[3]["ff"] and "× 100" in lg[4]["ff"],
            [x["ff"] for x in lg])
        rec("각 단계 실제 수치 대입",
            all(any(ch.isdigit() for ch in x["sub"]) for x in lg)
            and f"{roe_ss:.2f}%" in lg[0]["sub"] and f"{ke_ss:.2f}%" in lg[0]["sub"],
            [x["sub"] for x in lg])
        rec("산출 로직 값 = 모델 계산(삼성전자 w0.8)",
            all(near(x["v"], e0[k]) for x, k in zip(lg, ["excess", "evAll", "evCommon", "fair", "gap"])),
            ([(x["v"], round(e0[k], 2)) for x, k in zip(lg, ["excess", "evAll", "evCommon", "fair", "gap"])]))
        rec("= 결과 표기 = 표시 형식 값",
            lg[0]["txt"].replace("= ", "") == lg_amt(e0["excess"], "KRW")
            and lg[4]["txt"].replace("= ", "") == ("+%.1f%%" % e0["gap"]),
            (lg[0]["txt"], lg_amt(e0["excess"], "KRW"), lg[4]["txt"]))
        rec("승수 w/(1+Ke−w) 계산 표시", f"= {e0['mult']:.4f}" in lg[1]["sub2"], lg[1]["sub2"])
        rec("w 의미 안내(w=0.8 → 20% 감소)", "20%" in lg[1]["hint"] and "감소" in lg[1]["hint"], lg[1]["hint"])
        rec("카드 태그 w=0.8", tag0.strip() == "w=0.8", tag0)
        rec("우선주 있는 종목 금액 차감 표시", (s_ss.get("prefMarketCap") or 0) > 0 and "우선주 없음" not in lg[2]["sub"]
            and lg_amt(s_ss["prefMarketCap"], "KRW") in lg[2]["sub"], lg[2]["sub"])
        rec("유효 보통주 수 표시(발행−자기주식)", format(s_ss["shares"], ",") in lg[3]["sub2"]
            and format(s_ss["treasury"], ",") in lg[3]["sub2"], lg[3]["sub2"])
        rec("적정주가 대입식에 보통주 가치·주식수", lg_amt(e0["evCommon"], "KRW") in lg[3]["sub"]
            and format(s_ss["shares"] - s_ss["treasury"], ",") in lg[3]["sub"], lg[3]["sub"])
        rec("Gap 대입식에 적정주가·현재가", krw_txt(e0["fair"]) in lg[4]["sub"] and krw_txt(s_ss["price"]) in lg[4]["sub"], lg[4]["sub"])

        # 우선주 0 종목
        await page.evaluate("window.__val.close(); window.__val.open('000660')")
        await page.wait_for_timeout(250)
        lg_p = await dom_logic()
        e_p = exp_logic(RAW["000660"], RAW["000660"]["ke"], RAW["000660"]["roe"]["y0"], 0.8)
        rec("우선주 없음(0) 깔끔 표시", "우선주 없음(0)" in lg_p[2]["sub"], lg_p[2]["sub"])
        rec("SK하이닉스 산출 로직 값 일치", all(
            near(x["v"], e_p[k]) for x, k in zip(lg_p, ["excess", "evAll", "evCommon", "fair", "gap"])),
            [(x["v"], round(e_p[k], 1)) for x, k in zip(lg_p, ["excess", "evAll", "evCommon", "fair", "gap"])])
        await page.evaluate("window.__val.close(); window.__val.open('005930')")
        await page.wait_for_timeout(250)

        # w 변경 동적 갱신
        await page.evaluate("window.__val.setW(0.7)")
        await page.wait_for_timeout(150)
        lg7 = await dom_logic()
        tag7 = await page.evaluate("document.querySelector('#logicCard h3 .tag').textContent")
        e7 = exp_logic(s_ss, ke_ss, roe_ss, 0.7)
        rec("w=0.7 산출 로직 재계산",
            tag7.strip() == "w=0.7" and all(near(x["v"], e7[k]) for x, k in zip(lg7, ["excess", "evAll", "evCommon", "fair", "gap"])),
            (tag7, [(x["v"], round(e7[k], 1)) for x, k in zip(lg7, ["excess", "evAll", "evCommon", "fair", "gap"])]))
        rec("w 변경 시 승수·안내 갱신", "30%" in lg7[1]["hint"] and f"= {e7['mult']:.4f}" in lg7[1]["sub2"], (lg7[1]["hint"], lg7[1]["sub2"]))
        rec("w 변경 시 초과이익 단계는 불변", near(lg7[0]["v"], e0["excess"]), (lg7[0]["v"], e0["excess"]))
        await page.evaluate("window.__val.setW(1.0)")
        await page.wait_for_timeout(120)
        lg10 = await dom_logic()
        rec("w=1.0 안내(영구 지속)", "영구" in lg10[1]["hint"], lg10[1]["hint"])
        await page.evaluate("window.__val.setW(0.8)")
        await page.wait_for_timeout(120)

        # ROE 기준 토글 → 산출 로직 갱신
        avg_roe = (1 * s_ss["roe"]["y1"] + 2 * s_ss["roe"]["y0"] + 3 * s_ss["roe"]["yn"]) / 6
        await page.evaluate("window.__val.setRoeMode('avg')")
        await page.wait_for_timeout(180)
        lga = await dom_logic()
        ea = exp_logic(s_ss, ke_ss, avg_roe, 0.8)
        rec("ROE 토글 시 산출 로직 재계산",
            all(near(x["v"], ea[k]) for x, k in zip(lga, ["excess", "evAll", "evCommon", "fair", "gap"])),
            (avg_roe, [(x["v"], round(ea[k], 1)) for x, k in zip(lga, ["excess", "evAll", "evCommon", "fair", "gap"])]))
        rec("ROE 토글 시 대입식 ROE 값 반영", ("%.2f%%" % avg_roe) in lga[0]["sub"], lga[0]["sub"])

        # 슬라이더 → 산출 로직 즉시 갱신
        await page.evaluate("window.__val.slide(12.0, 30.0)")
        await page.wait_for_timeout(180)
        lgs_ = await dom_logic()
        es = exp_logic(s_ss, 12.0, 30.0, 0.8)
        rec("슬라이더 조정 시 산출 로직 갱신",
            all(near(x["v"], es[k]) for x, k in zip(lgs_, ["excess", "evAll", "evCommon", "fair", "gap"])),
            ([(x["v"], round(es[k], 1)) for x, k in zip(lgs_, ["excess", "evAll", "evCommon", "fair", "gap"])]))
        rec("슬라이더 값이 대입식에 표시", "30.00%" in lgs_[0]["sub"] and "12.00%" in lgs_[0]["sub"], lgs_[0]["sub"])
        await page.evaluate("window.__val.reset()")
        await page.wait_for_timeout(180)
        lgr_ = await dom_logic()
        er_ = exp_logic(s_ss, ke_ss, avg_roe, 0.8)  # 초기값 복원은 ROE 기준(avg) 유지
        rec("초기값 복원 시 산출 로직도 복원",
            all(near(x["v"], er_[k]) for x, k in zip(lgr_, ["excess", "evAll", "evCommon", "fair", "gap"])),
            [(x["v"], round(er_[k], 1)) for x, k in zip(lgr_, ["excess", "evAll", "evCommon", "fair", "gap"])])

        # ROE 토글"avg" → "y0"로 되돌리고 상세 넘침 확인
        await page.evaluate("window.__val.setRoeMode('y0')")
        await page.wait_for_timeout(120)
        ovd = await page.evaluate("({sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth, pl:document.getElementById('sheetPanel').scrollWidth})")
        rec("산출 로직 포함 상세 가로 넘침 0px", ovd["sw"] <= 390 and ovd["bw"] <= 390 and ovd["pl"] <= 391, ovd)

        # ROE 토글
        roe0 = await page.evaluate("window.__val.data().stocks.find(s=>s.ticker==='005930').roe")
        await page.evaluate("window.__val.setRoeMode('avg')")
        after_avg = await page.evaluate("document.getElementById('simFair').innerText")
        await page.evaluate("window.__val.setRoeMode('y0')")
        after_y0 = await page.evaluate("document.getElementById('simFair').innerText")
        rec("ROE 3개년 가중평균 토글 반영", after_avg != after_y0, (after_avg, after_y0, roe0))

        # 슬라이더
        before = await page.evaluate("document.getElementById('simFair').innerText")
        await page.evaluate("window.__val.slide(12.0, 30.0)")
        await page.wait_for_timeout(120)
        after = await page.evaluate("({f:document.getElementById('simFair').innerText, g:document.getElementById('simGap').innerText, k:document.getElementById('keVal').innerText, r:document.getElementById('roeVal').innerText})")
        rec("Ke/ROE 슬라이더 즉시 재계산", after["f"] != before and after["k"].startswith("12.00") and after["r"].startswith("30.00"), (before, after))
        await page.evaluate("window.__val.reset()")
        await page.wait_for_timeout(120)
        reset = await page.evaluate("({f:document.getElementById('simFair').innerText, k:document.getElementById('keVal').innerText})")
        rec("초기값 복원", reset["f"] == before and reset["k"].startswith(f"{ke_ss:.2f}"), (before, reset))

        # ---------- 9. 미국 종목 상세 ----------
        await page.evaluate("window.__val.close(); window.__val.open('NVDA')")
        await page.wait_for_timeout(250)
        nv = await page.evaluate("({name:document.getElementById('dName').innerText, body:document.getElementById('dBody').innerText})")
        rec("미국 종목 상세 렌더(NVDA)", "NVIDIA" in nv["name"] and "Gap" in nv["body"] and "USD" in nv["body"], nv["name"])

        lgus = await dom_logic()
        e_us = exp_logic(RAW["NVDA"], RAW["NVDA"]["ke"], RAW["NVDA"]["roe"]["y0"], 0.8)
        rec("미국 종목 산출 로직 표시", len(lgus) == 5 and "$" in lgus[0]["sub"], [x["sub"] for x in lgus[:1]])
        rec("미국 종목 산출 로직 값 일치",
            all(near(x["v"], e_us[k]) for x, k in zip(lgus, ["excess", "evAll", "evCommon", "fair", "gap"])),
            [(x["v"], round(e_us[k], 2)) for x, k in zip(lgus, ["excess", "evAll", "evCommon", "fair", "gap"])])
        rec("미국 종목 적정주가·Gap 달러 표시",
            "$" in lgus[3]["txt"] and "%" in lgus[4]["txt"], (lgus[3]["txt"], lgus[4]["txt"]))

        await page.evaluate("window.__val.close()")

        # ---------- 10. 직접 입력 시뮬레이터 ----------
        await page.evaluate("window.__val.setTab('SIM')")
        await page.wait_for_timeout(150)
        await page.evaluate("window.__val.simFill()")
        await page.evaluate("window.__val.simCalc()")
        await page.wait_for_timeout(200)
        sim = await page.evaluate("window.__simResult")
        # 예시: price 5만, shares 1천만, equity 3천억, ROE 12, Ke = KR 할인율 — 기본 w=0.8 기준
        eqv, rv, kv = 3e11, 0.12, ke_kr / 100.0
        exp_sim = (eqv + eqv * (rv - kv) * (0.8 / (1 + kv - 0.8))) / 1e7
        rec("직접 입력 계산 일치(w=0.8)", sim and abs(sim["fair"] - exp_sim) < 1.0, (sim, exp_sim))
        rec("직접 입력 기본 w=0.8 표시", "w=0.8" in (await page.locator("#simRes").inner_text()), await page.locator("#simRes").inner_text())
        rec("직접 입력 결과 표시", await page.locator("#simRes .tbl tr").count() >= 5)

        # 시뮬레이터 산출 로직 요약
        lgsim = await dom_logic("simLogicBox")
        s_sim = {"equity": 3e11, "shares": 1e7, "treasury": 0, "prefMarketCap": 0, "price": 50000}
        e_sim = exp_logic(s_sim, ke_kr, 12.0, 0.8)
        rec("시뮬레이터 산출 로직 5단계", len(lgsim) == 5, len(lgsim))
        rec("시뮬레이터 산출 로직 값 일치",
            all(near(x["v"], e_sim[k]) for x, k in zip(lgsim, ["excess", "evAll", "evCommon", "fair", "gap"])),
            [(x["v"], round(e_sim[k], 2)) for x, k in zip(lgsim, ["excess", "evAll", "evCommon", "fair", "gap"])])
        rec(f"시뮬레이터 산출 로직 대입값(12%, {ke_kr:.2f}%, 50,000원)",
            "12.00%" in lgsim[0]["sub"] and f"{ke_kr:.2f}%" in lgsim[0]["sub"] and "50,000원" in lgsim[4]["sub"],
            (lgsim[0]["sub"], lgsim[4]["sub"]))
        rec("시뮬레이터 우선주 없음 표시", "우선주 없음(0)" in lgsim[2]["sub"], lgsim[2]["sub"])

        # 잘못된 입력
        await page.evaluate("document.getElementById('f-price').value=''")
        await page.evaluate("window.__val.simCalc()")
        rec("입력 누락 안내", "입력" in (await page.locator("#simRes").inner_text()))

        # ---------- 11. 스크린샷 ----------
        await page.evaluate("window.__val.setTab('ALL'); window.__val.setSort('gap'); window.__val.setW(0.8)")
        await page.wait_for_timeout(250)
        await page.screenshot(path=os.path.join(OUT, "valuation-lab-home.png"))
        rec("홈 스크린샷", os.path.exists(os.path.join(OUT, "valuation-lab-home.png")))
        await page.screenshot(path=os.path.join(OUT, "valuation-lab-w08.png"))
        rec("기본 w=0.8 홈 스크린샷", os.path.exists(os.path.join(OUT, "valuation-lab-w08.png")))

        await page.evaluate("window.__val.open('005930')")
        await page.wait_for_timeout(400)
        # 상세 전체를 한 장에 담기 위해 시트 패널을 문서 흐름으로 펼친다
        await page.evaluate("""() => {
          const s=document.getElementById('sheet'), p=document.getElementById('sheetPanel');
          s.style.position='static'; s.style.background='#070c15'; s.style.display='block';
          p.style.position='static'; p.style.height='auto'; p.style.overflow='visible'; p.style.maxWidth='390px';
          document.body.style.overflow='visible';
          document.querySelector('.app').style.display='none';
          window.scrollTo(0,0);
        }""")
        await page.wait_for_timeout(300)
        await page.screenshot(path=os.path.join(OUT, "valuation-lab-detail.png"), full_page=True)
        rec("상세 스크린샷", os.path.exists(os.path.join(OUT, "valuation-lab-detail.png")))

        # 산출 로직 카드만 별도 컷
        await page.locator("#logicCard").screenshot(path=os.path.join(OUT, "valuation-lab-logic-detail.png"))
        rec("산출 로직 스크린샷", os.path.exists(os.path.join(OUT, "valuation-lab-logic-detail.png")))
        lgb = await page.evaluate("() => {const r=document.getElementById('logicBox').getBoundingClientRect(); return {w:Math.round(r.width), h:Math.round(r.height)};}")
        rec("산출 로직 블록 높이·폭 적정", lgb["w"] <= 390 and 240 <= lgb["h"] <= 760, lgb)

        # 넘침 재확인 (상세 화면)
        ov2 = await page.evaluate("({sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth})")
        rec("상세 화면 가로 넘침 0px", ov2["sw"] <= 390 and ov2["bw"] <= 390, ov2)

        # ================= FCF DCF (미국 시총 TOP 50 · AI 밸류체인) =================
        await page.goto(f"http://127.0.0.1:{PORT}{PAGE_PATH}", wait_until="load")
        await page.wait_for_timeout(600)
        DCF = raw.get("dcf") or {}
        DU = {e["ticker"]: e for e in DCF.get("universe", [])}
        DS = DCF.get("summary", {})
        rec("데이터: dcf 객체 · 유니버스 65곳(TOP50 50 + AI전용 14 + 직접 추가 1)",
            len(DU) == DS.get("total") == 65 and DS.get("top50") == 50 and DS.get("ai", 0) >= 25
            and DS.get("watch") == 1 and sorted(t for t, e in DU.items() if "WATCH" in e["groups"]) == ["UNH"],
            (len(DU), DS))
        rec("미국 TOP 50에 AI 밸류체인 이중 태그 · 50위 밖 AI 기업 포함",
            any("TOP50" in e["groups"] and "AI" in e["groups"] for e in DU.values())
            and any(e["groups"] == ["AI"] for e in DU.values()), DS)
        # 할인율 = US Ke와 동일
        rec("DCF 할인율 = US Ke(^TNX + ERP 5.0%p)",
            abs(DCF["params"]["discountRatePct"] - ke_us) < 1e-9, DCF["params"]["discountRatePct"])
        # G3 합의 규칙: FCFE 5+5 둔화 · tgr 2.5% · 하한 없음/상한 15% · NCI
        rec("DCF G3 파라미터 메타(5+5 · tgr 2.5 · 하한 없음 · 캡 15 · NCI)",
            DCF["params"].get("fadeModel") == "5+5"
            and DCF["params"].get("terminalGrowthPct") == {"worst": 2.0, "base": 2.5, "best": 3.0}
            and DCF["params"].get("growthFloorPct") is None and DCF["params"].get("growthCapPct") == 15
            and "NCI" in (DCF["params"].get("formula") or "") and "5+5" in (DCF["params"].get("formula") or ""),
            (DCF["params"].get("fadeModel"), DCF["params"].get("terminalGrowthPct")))
        BADGE = {t: (e["dcf"].get("badges") or []) for t, e in DU.items()}
        app49 = [t for t, e in DU.items() if e["dcf"].get("applicable")]
        exp_neg = sorted(t for t in app49 if (DU[t]["dcf"].get("growthRawPct") or 0) < 0 or DU[t]["dcf"]["growthBasePct"] < 0)
        rec("배지: 역성장 이상치 = 컨센서스 g<0 종목 전부에 부착",
            sorted(t for t, b in BADGE.items() if "역성장 이상치" in b) == exp_neg,
            (exp_neg, [t for t, b in BADGE.items() if "역성장 이상치" in b]))
        exp_stale = sorted(t for t in app49 if DU[t]["dcf"].get("nciFlag") == "stale")
        rec("배지: NCI 확인 필요 = 2년 초과 스테일(NCI>0) 전부",
            sorted(t for t, b in BADGE.items() if "NCI 확인 필요" in b) == exp_stale
            and all((DU[t]["dcf"].get("nci") or 0) > 0 for t in exp_stale), exp_stale)
        exp_cash = sorted(t for t in app49 if (DU[t]["dcf"].get("netCashPct") or 0) >= 5)
        rec("배지: 초과현금 참고 = 순현금/시총 ≥ 5% 종목",
            sorted(t for t, b in BADGE.items() if "초과현금 참고" in b) == exp_cash, exp_cash)
        exp_debt = sorted(t for t in app49 if (DU[t]["dcf"].get("netDebtPct") or 0) >= 30)
        rec("배지: 부채 주의 = 순차입/시총 ≥ 30% 종목",
            sorted(t for t, b in BADGE.items() if "부채 주의" in b) == exp_debt, exp_debt)
        rec("NCI 3-상태 기록 · 적용 49곳 전부 · nci>0 = ok+stale",
            all(DU[t]["dcf"].get("nciFlag") in ("ok", "zero", "none", "stale") for t in app49)
            and sum(1 for t in app49 if (DU[t]["dcf"].get("nci") or 0) > 0)
                == sum(1 for t in app49 if DU[t]["dcf"].get("nciFlag") in ("ok", "stale")))
        rec("성장률 하한 없음: g<0 종목은 growthBasePct = growthRawPct < 0",
            all(abs(DU[t]["dcf"]["growthBasePct"] - min(15.0, DU[t]["dcf"]["growthRawPct"])) < 0.011 for t in app49)
            and all(DU[t]["dcf"]["growthBasePct"] < 0 for t in exp_neg))

        # 모델 전환
        title_txt = await page.title()
        foot_txt = await page.locator("footer.src").inner_text()
        asof_note = await page.locator("#asofBarNote").inner_text()
        rec("문구 일관성(제목·푸터·기준일 = S-RIM·FCF DCF)",
            "FCF DCF" in title_txt and "FCF DCF" in foot_txt and "S-RIM·DCF" in asof_note,
            (title_txt, asof_note))
        rec("기본 모델 = S-RIM", (await page.evaluate("window.__val.dcfState().model")) == "srim")
        await page.click('#modes button[data-model="dcf"]')
        await page.wait_for_timeout(300)
        st = await page.evaluate("window.__val.dcfState()")
        vis = await page.evaluate("({dcf: !document.getElementById('viewDcf').hidden, tabsHidden: document.getElementById('tabs').hidden, listHidden: document.getElementById('viewList').hidden, simHidden: document.getElementById('viewSim').hidden})")
        rec("FCF DCF 탭 전환(클릭)", st["model"] == "dcf" and vis["dcf"] and vis["tabsHidden"] and vis["listHidden"] and vis["simHidden"], (st, vis))
        rec("모델 버튼 2개(S-RIM | FCF DCF)", await page.locator("#modes button").count() == 2)
        dcf_note = await page.evaluate("document.getElementById('dcfNote').innerText")
        rec("DCF 노트 문구(FCFE · 5+5 둔화 · 지분가치 = 현재가치 − NCI · 하한 없음 · 참고 배지)",
            all(s in dcf_note for s in ("FCFE", "5+5 둔화", "비지배지분(NCI)", "하한 없음", "참고 배지")), dcf_note[:160])

        # 요약·필터 칩 배지 = 데이터 집계와 일치
        chips = await page.evaluate("""() => {
          const o = {g:{}, c:{}};
          document.querySelectorAll('#dcfGroups button').forEach(b=>o.g[b.dataset.g]=parseInt(b.querySelector('.cnt').innerText,10));
          document.querySelectorAll('#dcfConds button').forEach(b=>o.c[b.dataset.c]=parseInt(b.querySelector('.cnt').innerText,10));
          return o;
        }""")
        rec("그룹 칩 배지(전체·TOP50·AI·직접 추가)",
            chips["g"].get("ALL") == DS["total"] and chips["g"].get("TOP50") == DS["top50"] and chips["g"].get("AI") == DS["ai"]
            and chips["g"].get("WATCH") == DS["watch"], chips["g"])
        rec("조건 칩 배지(Base≤ · 90%≤ · 80%≤ · Worst≤) = 데이터 집계",
            chips["c"].get("ALL") == DS["total"] and chips["c"].get("base") == DS["leBase"] and chips["c"].get("m90") == DS["le90"]
            and chips["c"].get("m80") == DS["le80"] and chips["c"].get("worst") == DS["leWorst"], chips["c"])
        n_rows = await page.locator("#dcfList .row").count()
        rec("DCF 전체 목록 65곳", n_rows == DS["total"] == 65, n_rows)
        badge_txt = await page.evaluate("""() => {
          const o = {};
          document.querySelectorAll('#dcfList .row').forEach(r => { o[r.dataset.dtk] = r.innerText; });
          return o;
        }""")
        badge_rep = {}
        if exp_neg: badge_rep["역성장 이상치"] = exp_neg[0]
        if exp_stale: badge_rep["NCI 확인 필요"] = exp_stale[0]
        if exp_cash: badge_rep["초과현금 참고"] = exp_cash[0]
        if exp_debt: badge_rep["부채 주의"] = exp_debt[0]
        rec("목록 배지 표시(대표 종목 DOM)",
            all(b in badge_txt.get(t, "") for b, t in badge_rep.items()), badge_rep)
        await page.evaluate("window.__val.dcfSetSort('gap')")
        rows_gap = await page.evaluate("window.__val.dcfRows()")
        gs = [r["gap"] for r in rows_gap if r["applicable"]]
        rec("Base Gap% 내림차순 정렬", all(gs[i] >= gs[i+1] - 1e-9 for i in range(len(gs)-1)), gs[:4])
        rec("적용 제외 종목(금융주·FCF 적자)은 뒤로",
            all(not r["applicable"] for r in rows_gap[len(gs):]) and len(rows_gap) == DS["total"], len(rows_gap) - len(gs))

        # 그룹 필터
        await page.click('#dcfGroups button[data-g="TOP50"]')
        await page.wait_for_timeout(150)
        top50_rows = await page.locator("#dcfList .row").count()
        top50_tags = await page.locator("#dcfList .gtag.top").count()
        rec("그룹 필터: 시총 TOP 50 = 50곳", top50_rows == 50 and top50_tags == 50, (top50_rows, top50_tags))
        await page.click('#dcfGroups button[data-g="AI"]')
        await page.wait_for_timeout(150)
        ai_rows = await page.locator("#dcfList .row").count()
        ai_tags = await page.locator("#dcfList .gtag.ai").count()
        rec("그룹 필터: AI 밸류체인(중복 포함 이중 태그)", ai_rows == DS["ai"] and ai_tags == DS["ai"], (ai_rows, ai_tags))
        cond_c = await page.evaluate("""() => { const o={}; document.querySelectorAll('#dcfConds button').forEach(b=>o[b.dataset.c]=parseInt(b.querySelector('.cnt').innerText,10)); return o; }""")
        exp_ai = sum(1 for e in DU.values() if "AI" in e["groups"] and e["dcf"].get("applicable") and e["dcf"]["qualify"]["base"])
        rec("그룹=AI일 때 조건 칩 배지 재집계", cond_c["base"] == exp_ai and cond_c["ALL"] == DS["ai"], (cond_c, exp_ai))
        await page.click('#dcfGroups button[data-g="ALL"]')
        await page.wait_for_timeout(150)

        # 조건 필터
        for cond, key, n_exp in (("base", "base", DS["leBase"]), ("m90", "m90", DS["le90"]), ("m80", "m80", DS["le80"]), ("worst", "worst", DS["leWorst"])):
            await page.click(f'#dcfConds button[data-c="{cond}"]')
            await page.wait_for_timeout(150)
            rr = await page.evaluate("window.__val.dcfRows()")
            ok = len(rr) == n_exp and all(r["qualify"] and r["qualify"][key] for r in rr)
            rec(f"조건 필터 '{cond}' → {n_exp}곳 · 전원 충족", ok, (len(rr), [r["ticker"] for r in rr]))
        await page.click('#dcfConds button[data-c="ALL"]')
        await page.wait_for_timeout(150)

        # 검색 · 시총 정렬
        await page.evaluate("window.__val.dcfSetQuery('NVDA')")
        await page.wait_for_timeout(150)
        q_cnt = await page.locator("#dcfList .row").count()
        q_nm = await page.locator("#dcfList .row .nm").first.inner_text()
        rec("DCF 검색 'NVDA' 1건", q_cnt == 1 and "NVIDIA" in q_nm, (q_cnt, q_nm))
        await page.evaluate("window.__val.dcfSetQuery('')")
        await page.evaluate("window.__val.dcfSetSort('mcap')")
        await page.wait_for_timeout(150)
        first_tk = await page.evaluate("document.querySelector('#dcfList .row').dataset.dtk")
        rec("DCF 시총순 정렬(1위 AAPL)", first_tk == "AAPL", first_tk)
        await page.evaluate("window.__val.dcfSetSort('gap')")

        # 직접 추가(WATCH) UNH — 데이터·라벨·검색·그룹 필터·상세(모델 라벨·주의 문구)
        def usd_txt_u(v):
            return "$" + format(v, ",.2f")
        uh = DU.get("UNH") or {}
        ud = uh.get("dcf") or {}
        rec("UNH 데이터: WATCH 그룹 · 모델 라벨 · 보험 혼합형 주의 배지 · FCFE 적용",
            uh.get("groups") == ["WATCH"] and uh.get("rank") is None and ud.get("applicable") is True
            and "FCFE" in (ud.get("modelLabel") or "") and "보험 혼합형 주의" in (ud.get("badges") or [])
            and any("하이브리드" in n for n in (ud.get("notes") or [])), (uh.get("groups"), ud.get("modelLabel"), ud.get("badges")))
        await page.evaluate("window.__val.dcfSetQuery('UNH')")
        await page.wait_for_timeout(150)
        u_cnt = await page.locator("#dcfList .row").count()
        u_txt = await page.locator("#dcfList .row").first.inner_text() if u_cnt else ""
        u_ok = (u_cnt == 1 and "UnitedHealth" in u_txt and "직접 추가" in u_txt and "보험 혼합형 주의" in u_txt
                and (ud.get("statusTag") or "") in u_txt and ("%+.1f%%" % (ud.get("gapBasePct") or 0)) in u_txt
                and usd_txt_u(ud.get("fairBase") or 0) in u_txt)
        rec("DCF 검색 'UNH' 1건 · UnitedHealth · 직접 추가 태그 · 주의 배지 · 상태 표시", u_ok, (u_cnt, u_txt[:200]))
        await page.evaluate("window.__val.dcfSetQuery('')")
        await page.click('#dcfGroups button[data-g="WATCH"]')
        await page.wait_for_timeout(150)
        w_rows = await page.evaluate("window.__val.dcfRows()")
        rec("그룹 필터: 직접 추가 = UNH 1곳", len(w_rows) == DS["watch"] == 1 and [r["ticker"] for r in w_rows] == ["UNH"],
            [r["ticker"] for r in w_rows])
        await page.click('#dcfGroups button[data-g="ALL"]')
        await page.wait_for_timeout(120)
        await page.evaluate("window.__val.dcfOpen('UNH')")
        await page.wait_for_timeout(300)
        ub = await page.locator("#dBody").inner_text()
        rec("UNH 상세: 모델 라벨 'FCFE (공식) · 보험 혼합형 주의' · 하이브리드 기준가 주의 문구 · FCFE 값",
            "FCFE (공식) · 보험 혼합형 주의" in ub and "하이브리드" in ub and "$292.73" in ub
            and usd_txt_u(ud.get("fairBase")) in ub and "직접 추가" in ub, ub[:200])
        await page.evaluate("window.__val.close()")
        await page.wait_for_timeout(150)

        # 스크린샷 1: FCF DCF 전체 화면
        await page.evaluate("window.scrollTo(0,0)")
        await page.wait_for_timeout(200)
        shot_dcf_home = os.path.join(OUT, "valuation-lab-dcf-home.png")
        await page.screenshot(path=shot_dcf_home)
        rec("FCF DCF 전체 화면 스크린샷", os.path.exists(shot_dcf_home))
        ovd = await page.evaluate("({sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth})")
        rec("FCF DCF 목록 가로 넘침 0px", ovd["sw"] <= 390 and ovd["bw"] <= 390, ovd)

        # 스크린샷 2: AI 밸류체인 + 안전마진 80% 이하 필터 화면
        await page.click('#dcfGroups button[data-g="AI"]')
        await page.wait_for_timeout(120)
        await page.click('#dcfConds button[data-c="m80"]')
        await page.wait_for_timeout(200)
        shot_dcf_filter = os.path.join(OUT, "valuation-lab-dcf-filter.png")
        await page.screenshot(path=shot_dcf_filter)
        rec("FCF DCF 필터 화면 스크린샷(AI + 80% 이하)", os.path.exists(shot_dcf_filter))
        ovf = await page.evaluate("({sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth})")
        rec("FCF DCF 필터 화면 가로 넘침 0px", ovf["sw"] <= 390 and ovf["bw"] <= 390, ovf)
        await page.click('#dcfGroups button[data-g="ALL"]')
        await page.click('#dcfConds button[data-c="ALL"]')
        await page.wait_for_timeout(150)

        # 종목 상세: Best·Base·Worst + 안전마진 100·90·80% (QCOM = Worst 이하)
        await page.evaluate("window.__val.dcfOpen('QCOM')")
        await page.wait_for_timeout(350)
        rec("DCF 상세 시트 열림", await page.evaluate("document.getElementById('sheet').classList.contains('open')"))
        qe = DU["QCOM"]; qd = qe["dcf"]
        det = await page.evaluate("""() => {
          const trs = [...document.querySelectorAll('#dBody .tbl tr')].map(r=>r.innerText.replace(/\\s+/g,' ').trim());
          const cells = [...document.querySelectorAll('#dBody .mcell')].map(c=>c.innerText.replace(/\\s+/g,' ').trim());
          const kv = [...document.querySelectorAll('#dBody .kv .r')].map(r=>r.innerText.replace(/\\s+/g,' ').trim());
          const bars = [...document.querySelectorAll('#dBody .wb')].map(b=>b.innerText.replace(/\\s+/g,' ').trim());
          const steps = [...document.querySelectorAll('#dcfLogicBox .lgstep')].map(s=>({
            tt:(s.querySelector('.tt')?.innerText||'').replace(/\\s+/g,' ').trim(),
            ff:(s.querySelector('.ff')?.innerText||'').trim(),
            v:s.querySelector('.lgr')?.dataset.v!==undefined ? parseFloat(s.querySelector('.lgr').dataset.v) : null,
            txt:(s.querySelector('.lgr')?.innerText||'').replace(/\\s+/g,' ').trim()
          }));
          const body = document.getElementById('dBody').innerText;
          return {trs, cells, kv, bars, steps, body, name: document.getElementById('dName').innerText, sub: document.getElementById('dSub').innerText};
        }""")
        def usd_txt(v):
            return "$" + format(v, ",.2f")
        rec("상세: 종목·시나리오 3종(Best/Base/Worst) 표시",
            "QUALCOMM" in det["name"] and all(any(x.startswith(k) for x in det["trs"]) for k in ("Best", "Base", "Worst")), det["trs"][:6])
        rec("상세: Best·Base·Worst 적정주가 = 데이터와 일치",
            usd_txt(qd["fairBest"]) in det["body"] and usd_txt(qd["fairBase"]) in det["body"] and usd_txt(qd["fairWorst"]) in det["body"],
            (usd_txt(qd["fairBest"]), usd_txt(qd["fairBase"]), usd_txt(qd["fairWorst"])))
        mcells = await page.evaluate("[...document.querySelectorAll('#dBody .mcell .mv')].map(e=>e.innerText.trim())")
        rec("상세: 안전마진 100%·90%·80% 가격선",
            mcells == [usd_txt(qd["margin100"]), usd_txt(qd["margin90"]), usd_txt(qd["margin80"])], mcells)
        hit_n = await page.locator("#dBody .mcell.hit").count()
        exp_hits = sum(1 for v in (qd["margin100"], qd["margin90"], qd["margin80"]) if qe["price"] <= v)
        rec("상세: 현재가 이하 가격선에 '충족' 표시", hit_n == exp_hits, (hit_n, exp_hits))
        rec("상세: 현재가·Base 적정주가 하이라이트", usd_txt(qe["price"]) in det["body"] and "Base 적정주가" in det["body"])
        rec("상세: 수치의 의미·적용 포인트", "의미" in det["body"] and "적용" in det["body"] and "정상화 FCF" in det["body"])
        rec("상세: 가정 공개(할인율·성장률·TGR·정상화 FCF·순현금)",
            all(k in det["body"] for k in ("할인율 r", "Base 성장률", "영구성장률", "정상화 FCF", "순현금", "주식수")), det["kv"][:6])
        rec("상세: FCF 산출 내역 3개년(OCF·CapEx·FCF)",
            sum(1 for x in det["trs"] if x.startswith("FY")) == len(qd["fcfYears"]) == 3, [x for x in det["trs"] if x.startswith("FY")])
        rec("상세: 시나리오 바 4개(현재가/Best/Base/Worst)", len(det["bars"]) == 4, det["bars"])
        # 산출 로직 5단계 · 실제 대입값 = 데이터
        st5 = det["steps"]
        rec("상세: 산출 로직 5단계", len(st5) == 5 and all(x["tt"] for x in st5), [x["tt"] for x in st5])
        rec("상세: 산출 로직 값 = 데이터(정상화 FCF·PV·영구가치·지분가치·Gap)",
            len(st5) == 5 and abs(st5[0]["v"] - qd["normalizedFcf"]) < 1 and abs(st5[1]["v"] - qd["scenarios"]["base"]["pvExplicit"]) < 1
            and abs(st5[2]["v"] - qd["scenarios"]["base"]["pvTerminal"]) < 1 and abs(st5[3]["v"] - qd["scenarios"]["base"]["equityValue"]) < 1
            and abs(st5[4]["v"] - qd["gapBasePct"]) < 1e-6,
            [(x["v"], x["txt"]) for x in st5])
        # 파이썬 재계산(DCF 공식: FCFE 5+5 둔화 − NCI)과 데이터 일치
        wsum = qd["fcfWeights"] or [1.0] * len(qd["fcfYears"])
        fcf0w = sum(y["fcf"] * wt for y, wt in zip(qd["fcfYears"], wsum))
        rr_, gg_, tt_ = ke_us / 100.0, qd["growthBasePct"] / 100.0, qd["scenarios"]["base"]["terminalGrowthPct"] / 100.0
        pv_exp, fcf_t = 0.0, fcf0w
        for t in range(1, 11):
            gt = gg_ if t <= 5 else gg_ + (tt_ - gg_) * (t - 5) / 5.0
            fcf_t *= (1 + gt)
            pv_exp += fcf_t / (1 + rr_) ** t
        pv_tv = fcf_t * (1 + tt_) / (rr_ - tt_) / (1 + rr_) ** 10
        fair_calc = (pv_exp + pv_tv - (qd.get("nci") or 0.0)) / qd["shares"]
        rec("DCF 공식 재계산 일치(QCOM Base · FCFE 5+5 − NCI)",
            abs(fair_calc - qd["fairBase"]) < 0.01 and abs((fair_calc - qe["price"]) / qe["price"] * 100 - qd["gapBasePct"]) < 1e-6
            and abs(fcf0w - qd["normalizedFcf"]) < 1 and abs(pv_exp - qd["scenarios"]["base"]["pvExplicit"]) < 1
            and abs(pv_tv - qd["scenarios"]["base"]["pvTerminal"]) < 1,
            (fair_calc, qd["fairBase"], qd["gapBasePct"]))
        logic_txt = await page.evaluate("document.getElementById('dcfLogicBox').innerText")
        rec("산출 로직 문구: 5+5 둔화 · 지분가치 = PV − NCI · 순현금 가감 없음",
            all(s in logic_txt for s in ("5+5 둔화", "비지배지분(NCI)", "순현금 가감 없음(FCFE)")), logic_txt[:200])
        rec("안전마진 가격선 = Base × 1.0 / 0.9 / 0.8",
            abs(qd["margin90"] - qd["fairBase"] * 0.9) < 1e-6 and abs(qd["margin80"] - qd["fairBase"] * 0.8) < 1e-6)
        ovq = await page.evaluate("({sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth, pl:document.getElementById('sheetPanel').scrollWidth})")
        rec("DCF 상세 가로 넘침 0px", ovq["sw"] <= 390 and ovq["bw"] <= 390 and ovq["pl"] <= 391, ovq)
        # 역성장 종목 상세: 가장 낮은 g 종목 — 하한 없이 적용 · 역성장 이상치 배지
        neg_tk = min(exp_neg, key=lambda t: DU[t]["dcf"].get("growthRawPct") or 0) if exp_neg else None
        if neg_tk:
            await page.evaluate("window.__val.close()")
            await page.wait_for_timeout(150)
            await page.evaluate("window.__val.dcfOpen('%s')" % neg_tk)
            await page.wait_for_timeout(250)
            panw_body = await page.locator("#dBody").inner_text()
            gtxt = "%.1f" % DU[neg_tk]["dcf"]["growthBasePct"]
            rec("역성장 상세(%s): g %s%% · 역성장 이상치 배지 · 하한 없음" % (neg_tk, gtxt),
                "역성장 이상치" in panw_body and gtxt in panw_body and "하한 없음" in panw_body, panw_body[:160])
            await page.evaluate("window.__val.close()")
            await page.wait_for_timeout(150)
        await page.evaluate("window.__val.dcfOpen('QCOM')")
        await page.wait_for_timeout(250)
        # 스크린샷 3: DCF 종목 상세 (전체 펼침)
        await page.evaluate("""() => {
          const s=document.getElementById('sheet'), p=document.getElementById('sheetPanel');
          s.style.position='static'; s.style.background='#070c15'; s.style.display='block';
          p.style.position='static'; p.style.height='auto'; p.style.overflow='visible'; p.style.maxWidth='390px';
          document.body.style.overflow='visible';
          document.querySelector('.app').style.display='none';
          window.scrollTo(0,0);
        }""")
        await page.wait_for_timeout(250)
        shot_dcf_detail = os.path.join(OUT, "valuation-lab-dcf-detail.png")
        await page.screenshot(path=shot_dcf_detail, full_page=True)
        rec("DCF 상세 스크린샷", os.path.exists(shot_dcf_detail))
        await page.locator("#dBody .mgrid").screenshot(path=os.path.join(OUT, "valuation-lab-dcf-margins.png"))
        await page.locator("#dcfLogicCard").screenshot(path=os.path.join(OUT, "valuation-lab-dcf-logic.png"))
        rec("DCF 안전마진·산출로직 스크린샷", os.path.exists(os.path.join(OUT, "valuation-lab-dcf-margins.png"))
            and os.path.exists(os.path.join(OUT, "valuation-lab-dcf-logic.png")))

        # 적용 제외 종목 상세(금융주 JPM)
        await page.goto(f"http://127.0.0.1:{PORT}{PAGE_PATH}", wait_until="load")
        await page.wait_for_timeout(500)
        await page.click('#modes button[data-model="dcf"]')
        await page.wait_for_timeout(200)
        await page.evaluate("window.__val.dcfOpen('JPM')")
        await page.wait_for_timeout(250)
        jb = await page.locator("#dBody").inner_text()
        rec("DCF 제외 종목 상세(금융주) 사유 표시", "금융주" in jb and "적용 제외" in jb and "S-RIM" in jb, jb[:120])
        await page.evaluate("window.__val.close()")
        # S-RIM 복귀
        await page.click('#modes button[data-model="srim"]')
        await page.wait_for_timeout(250)
        back = await page.evaluate("({m:window.__val.dcfState().model, rows:document.querySelectorAll('#list .row').length, dcfHidden: document.getElementById('viewDcf').hidden})")
        rec("S-RIM 모델로 복귀(60종목 그대로)", back["m"] == "srim" and back["rows"] == 60 and back["dcfHidden"], back)
        err_after = len(errors)
        rec("DCF 포함 전체 JS 페이지 에러 0", err_after == 0, errors)
        rec("DCF 포함 전체 콘솔 error 0", len(console_err) == 0, console_err[:4])

        await browser.close()
    httpd.shutdown()

    fails = [r for r in results if not r[1]]
    print("\n=== 결과: %d/%d 통과 ===" % (len(results) - len(fails), len(results)))
    if fails:
        for f in fails:
            print(" FAIL:", f[0], f[2])
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
