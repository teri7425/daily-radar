#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Invest Council 데이터 빌더 — 다른 앱의 실측 데이터를 이 앱 형식으로 동기화한다.

입력
  ../trading-agents/assets/data.js        — 한국 시총 50 + 미국 시총 100 + α(154종목) 실측
                                            (시세·재무·기술지표·S-RIM·모닝스타 해자)
  ../macro-desk/data/macro.json           — 기준금리·시장금리·선행지수·수출·NSI
  ../macro-desk/data/risk.json            — CNN/한국 공포탐욕·VIX·VKOSPI·HY·CDS
  ../macro-desk/data/us3.json             — S&P500·나스닥·다우·장단기차·미 5년 CDS
  ../valuation-lab/data/valuation.json    — Ke(KR BBB- 5Y / US), 지수 스냅샷

출력
  assets/data.js      — window.IC_DATA   (154종목 + 시장 스냅샷 + 풀 + 별칭)
  assets/market.js    — window.IC_MARKET (거시·심리·신용·미국지수·밸류에이션)

  python3 scripts/build_data.py
  (TradingAgents·Macro Desk·S-RIM이 갱신된 뒤 이 스크립트만 다시 돌리면 된다.)
"""

import datetime as dt
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
REPO = os.path.dirname(APP)

TA_DATA = os.path.join(REPO, "trading-agents", "assets", "data.js")
MACRO = os.path.join(REPO, "macro-desk", "data", "macro.json")
RISK = os.path.join(REPO, "macro-desk", "data", "risk.json")
US3 = os.path.join(REPO, "macro-desk", "data", "us3.json")
VAL = os.path.join(REPO, "valuation-lab", "data", "valuation.json")

OUT_DATA = os.path.join(APP, "assets", "data.js")
OUT_MARKET = os.path.join(APP, "assets", "market.js")

KST = dt.timezone(dt.timedelta(hours=9))


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_ta_data():
    """trading-agents/assets/data.js 한 줄에서 window.TA_DATA JSON만 꺼낸다."""
    with open(TA_DATA, encoding="utf-8") as f:
        raw = f.read()
    head = raw.find("window.TA_DATA")
    if head < 0:
        raise SystemExit("data.js에서 window.TA_DATA를 찾지 못했습니다")
    eq = raw.index("=", head)
    body = raw[eq + 1: raw.rindex(";")].strip()
    return json.loads(body)


def pick_monthly(rows, n=6):
    """최근 n개월만 (앱의 지표 카드에 필요한 만큼)."""
    out = []
    for r in rows[-n:]:
        out.append({k: r.get(k) for k in
                    ("month", "cli", "cliStatus", "exportAvg", "exportStatus",
                     "nsi", "nsiStatus", "kospi", "t10y", "t3y", "corp3y", "spread", "note")})
    return out


def build_market(macro, risk, us3, val):
    mm = macro.get("meta", {})
    rm = risk.get("meta", {})
    um = us3.get("meta", {})
    latest = rm.get("latest", {})
    monthly = pick_monthly(macro.get("monthly", []))
    last = monthly[-1] if monthly else {}
    prev = monthly[-2] if len(monthly) > 1 else {}

    us3_latest = um.get("latest", {})
    daily = risk.get("daily", {})
    tail = 20
    daily_tail = {}
    for k, v in daily.items():
        if isinstance(v, list):
            daily_tail[k] = v[-tail:]

    market = {
        "asOf": {
            "stocks": "trading-agents/assets/data.js",
            "macro": mm.get("asOfLabel") or mm.get("asOf"),
            "risk": rm.get("asOfLabel") or rm.get("asOf"),
            "us3": um.get("asOfLabel") or um.get("asOf"),
            "valuation": val.get("generatedAt"),
        },
        "kospi": mm.get("kospiIntraday", {}),
        "baseRate": mm.get("baseRate", {}),
        "rates": mm.get("marketRates", {}),
        "gdpForecastNote": mm.get("gdpForecastNote", ""),
        "nextReleases": mm.get("nextReleases", []),
        "monthly": monthly,
        "cli": {
            "value": last.get("cli") if last.get("cli") is not None else prev.get("cli"),
            "month": last.get("month") if last.get("cli") is not None else prev.get("month"),
            "status": last.get("cliStatus") if last.get("cli") is not None else prev.get("cliStatus"),
            "prev": prev.get("cli"),
            "prevMonth": prev.get("month"),
        },
        "exports": {
            "avg": last.get("exportAvg"),
            "month": last.get("month"),
            "prev": prev.get("exportAvg"),
            "note": last.get("note", ""),
        },
        "nsi": {
            "value": last.get("nsi"),
            "month": last.get("month"),
            "prev": prev.get("nsi"),
            "note": mm.get("nsiNote", ""),
        },
        "risk": {
            "latest": latest,
            "notes": rm.get("notes", {}),
            "kospi": rm.get("kospi", {}),
            "daily": daily_tail,
        },
        "us3": {
            "indices": um.get("indices", []),
            "latest": us3_latest,
            "notes": um.get("notes", {}),
        },
        "valuation": {
            "rates": val.get("rates", {}),
            "indices": val.get("indices", []),
            "counts": val.get("counts", {}),
            "generatedAt": val.get("generatedAt"),
            "method": val.get("method", ""),
        },
        "sources": (mm.get("sources", [])[:8] + rm.get("sources", [])[:5] +
                    um.get("sources", [])[:5]),
    }
    return market


def main():
    ta = load_ta_data()
    macro = load_json(MACRO)
    risk = load_json(RISK)
    us3 = load_json(US3)
    val = load_json(VAL)

    market = build_market(macro, risk, us3, val)

    stocks = ta.get("stocks", [])
    if len(stocks) < 100:
        print("· 경고: 종목이 %d개입니다. trading-agents data.js를 확인하세요." % len(stocks))

    payload = {
        "version": 3,
        "source": "trading-agents/assets/data.js",
        "asOf": ta.get("asOf", {}),
        "rates": ta.get("rates", {}),
        "generatedAt": ta.get("generatedAt"),
        "builtAt": dt.datetime.now(KST).isoformat(timespec="seconds"),
        "counts": ta.get("counts", {}),
        "macro": ta.get("macro", []),
        "stocks": stocks,
        "pools": ta.get("pools", {}),
        "universe": ta.get("universe", {}),
        "sources": ta.get("sources", []),
        "market": market,
    }

    os.makedirs(os.path.dirname(OUT_DATA), exist_ok=True)
    with open(OUT_DATA, "w", encoding="utf-8") as f:
        f.write("/* Invest Council 종목 데이터 — scripts/build_data.py 가 생성. 직접 고치지 말고 스크립트를 고치세요.\n"
                "   원본: trading-agents/assets/data.js (한국 시총 50 + 미국 시총 100 + α = 154종목)\n"
                "   시세 기준: 한국 장중 / 미국 전일 종가 · S-RIM: valuation-lab 산식(w=0.8) */\n")
        f.write("window.IC_DATA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n")

    with open(OUT_MARKET, "w", encoding="utf-8") as f:
        f.write("/* Invest Council 거시·심리 데이터 — scripts/build_data.py 가 생성.\n"
                "   원본: macro-desk/data/{macro,risk,us3}.json · valuation-lab/data/valuation.json */\n")
        f.write("window.IC_MARKET = " + json.dumps(market, ensure_ascii=False, separators=(",", ":")) + ";\n")

    kr = sum(1 for s in stocks if s.get("market") == "KR")
    us = len(stocks) - kr
    print("· 저장 %s (%.0fKB) · 종목 %d (KR %d / US %d)"
          % (OUT_DATA, os.path.getsize(OUT_DATA) / 1024, len(stocks), kr, us))
    print("· 저장 %s (%.0fKB)" % (OUT_MARKET, os.path.getsize(OUT_MARKET) / 1024))
    print("· 코스피 %s / F&G %s / VIX %s / 기준금리 %s%%"
          % (market["kospi"].get("value"), market["risk"]["latest"].get("cnnFg", {}).get("value"),
             market["risk"]["latest"].get("vix", {}).get("value"), market["baseRate"].get("value")))


if __name__ == "__main__":
    sys.exit(main())
