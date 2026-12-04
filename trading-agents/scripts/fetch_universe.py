#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TradingAgents 유니버스 수집기 — 한국 시총 상위 50 + 미국 시총 상위 100

수집 항목(종목별)
  - 시세      : 현재가(또는 최근 종가), 등락률, 통화, 시총, (한국)외국인 소진율
  - 밸류에이션: PER(후행/추정), PBR, EPS(후행/추정), ROE, 배당수익률, (미국)목표주가·애널리스트 수
  - 기술지표  : MA50, MA200, RSI(14), 52주 최고/최저, 1M/3M/1Y 수익률, 당일/20일 평균 거래량
  - S-RIM     : valuation-lab/data/valuation.json 값이 있으면 그 값(ROE·Ke·자기자본·주식수)을 그대로 사용,
                없으면 같은 식으로 계산(출처를 stock.srim.src 에 기록)

출처
  - 한국 목록/시세/지표 : 네이버 금융(m.stock.naver.com, api.finance.naver.com)
  - 한국 재무(없는 종목) : WISEfn(comp.wisereport.co.kr) — valuation-lab 수집기 함수 재사용
  - 미국 목록           : 나스닥 스크리너(api.nasdaq.com)
  - 미국 재무/컨센서스   : Yahoo Finance quoteSummary(price, summaryDetail, defaultKeyStatistics, financialData)
  - 일봉                : 네이버(한국) / Yahoo chart(미국)

출력: <app>/assets/universe.json

  python3 scripts/fetch_universe.py                 # 전체 수집(30분 캐시)
  python3 scripts/fetch_universe.py --no-cache      # 캐시 무시
  python3 scripts/fetch_universe.py --kr 50 --us 100
"""

import argparse
import concurrent.futures
import datetime as dt
import hashlib
import importlib.util
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
APP_DIR = os.path.dirname(HERE)
REPO_DIR = os.path.dirname(APP_DIR)
OUT_DEFAULT = os.path.join(APP_DIR, "assets", "universe.json")
VALUATION_JSON = os.path.join(REPO_DIR, "valuation-lab", "data", "valuation.json")
CACHE_DIR = os.path.join(HERE, ".cache")
KST = dt.timezone(dt.timedelta(hours=9))

UA_DESKTOP = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
UA_MOBILE = ("Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 "
             "(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36")

KR_TOP_N = 50
US_TOP_N = 100
USE_CACHE = True
WARN = []


def log(msg):
    print(msg, flush=True)


# ------------------------------------------------------------------ HTTP
def _cache_path(url):
    return os.path.join(CACHE_DIR, hashlib.sha1(url.encode()).hexdigest()[:16] + ".cache")


def http_get(url, referer=None, ua=UA_DESKTOP, timeout=45, tries=3, cache=True, ttl=1800):
    if cache and USE_CACHE:
        p = _cache_path(url)
        if os.path.exists(p) and time.time() - os.path.getmtime(p) < ttl:
            with open(p, encoding="utf-8") as f:
                return f.read()
    headers = {"User-Agent": ua, "Accept": "*/*", "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8"}
    if referer:
        headers["Referer"] = referer
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read().decode("utf-8", "ignore")
            if cache and USE_CACHE:
                os.makedirs(CACHE_DIR, exist_ok=True)
                with open(_cache_path(url), "w", encoding="utf-8") as f:
                    f.write(body)
            return body
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(0.7 * (i + 1))
    raise RuntimeError(f"GET 실패 {url} :: {last}")


def http_json(url, **kw):
    return json.loads(http_get(url, **kw))


def num(s):
    if s is None:
        return None
    if isinstance(s, (int, float)):
        return float(s)
    t = (str(s).replace(",", "").replace("$", "").replace("%", "").replace("배", "")
         .replace("원", "").replace("주", "").replace("+", "").replace(" ", "").strip())
    if t in ("", "-", "--", "N/A", "NA", "None"):
        return None
    try:
        return float(t)
    except ValueError:
        return None


def r(v, d=2):
    return None if v is None else round(v, d)


# ------------------------------------------------------------------ 한국 목록
def kr_universe():
    items = []
    for market in ("KOSPI", "KOSDAQ"):
        page = 1
        while True:
            d = http_json(f"https://m.stock.naver.com/api/stocks/marketValue/{market}"
                          f"?page={page}&pageSize=100", referer="https://m.stock.naver.com/")
            stocks = d.get("stocks") or []
            if not stocks:
                break
            for s in stocks:
                items.append({
                    "market": market,
                    "code": s.get("itemCode"),
                    "name": s.get("stockName"),
                    "price": num(s.get("closePrice")),
                    "changePct": num(s.get("fluctuationsRatio")),
                    "marketCapEok": num(s.get("marketValue")),  # 억원
                    "endType": s.get("stockEndType"),
                    "tradedAt": s.get("localTradedAt"),
                })
            if len(stocks) < 100 or page >= 12:
                break
            page += 1
    commons = [x for x in items
               if x["endType"] == "stock" and x["code"] and x["code"][-1] == "0" and x["marketCapEok"]]
    commons.sort(key=lambda x: x["marketCapEok"], reverse=True)
    top = commons[:KR_TOP_N]
    # 우선주 시총(보통주 시총에서 빼야 S-RIM 적정가가 맞음)
    by_prefix = {}
    for it in items:
        if it["endType"] != "stock" or not it["code"]:
            continue
        by_prefix.setdefault(it["code"][:5], []).append(it)
    for t in top:
        pref, plist = 0.0, []
        for it in by_prefix.get(t["code"][:5], []):
            if it["code"] != t["code"] and it["code"][-1] != "0":
                pref += it["marketCapEok"] or 0
                plist.append({"code": it["code"], "name": it["name"], "mcapEok": it["marketCapEok"]})
        t["prefMarketCapEok"] = pref
        t["prefList"] = plist
    return top, len(items), commons


# ------------------------------------------------------------------ 한국 종목
def naver_integration(code):
    d = http_json(f"https://m.stock.naver.com/api/stock/{code}/integration",
                  referer="https://m.stock.naver.com/", ua=UA_MOBILE)
    out = {"consensus": d.get("consensusInfo") or {}}
    keys = {
        "per": "per", "cnsPer": "cnsPer", "eps": "eps", "cnsEps": "cnsEps",
        "pbr": "pbr", "bps": "bps", "dividendYieldRatio": "div",
        "dividend": "dps", "foreignRate": "foreign",
        "highPriceOf52Weeks": "hi52", "lowPriceOf52Weeks": "lo52",
        "marketValue": "mcapText",
    }
    for t in d.get("totalInfos") or []:
        c = t.get("code")
        if c in keys:
            out[keys[c]] = num(t.get("value")) if c != "marketValue" else t.get("value")
    out["marketText"] = d.get("marketValue") or ""
    return out


def naver_daily(code, start="20241201", end=None):
    end = end or dt.datetime.now(KST).strftime("%Y%m%d")
    url = ("https://api.finance.naver.com/siseJson.naver?symbol=" + code +
           f"&requestType=1&startTime={start}&endTime={end}&timeframe=day")
    body = http_get(url, ua=UA_DESKTOP, cache=True, ttl=1800)
    rows = []
    for m in re.finditer(r'\["(\d{8})",\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)', body):
        rows.append({
            "date": m.group(1),
            "close": float(m.group(5)),
            "vol": float(m.group(6)),
        })
    return rows


def rsi_wilder(closes, period=14):
    if len(closes) < period + 1:
        return None
    gains, losses = [], []
    for i in range(1, len(closes)):
        d = closes[i] - closes[i - 1]
        gains.append(max(d, 0.0))
        losses.append(max(-d, 0.0))
    ag = sum(gains[:period]) / period
    al = sum(losses[:period]) / period
    for i in range(period, len(gains)):
        ag = (ag * (period - 1) + gains[i]) / period
        al = (al * (period - 1) + losses[i]) / period
    if al == 0:
        return 100.0
    rs = ag / al
    return 100 - 100 / (1 + rs)


def tech_metrics(rows):
    """rows: [{date, close, vol}] 오래된 → 최신"""
    closes = [x["close"] for x in rows if x["close"]]
    vols = [x["vol"] for x in rows if x["vol"]]
    if len(closes) < 15:
        return {}
    last = closes[-1]
    def ma(n):
        return sum(closes[-n:]) / n if len(closes) >= n else None
    def ret(n):
        return (last / closes[-1 - n] - 1) * 100 if len(closes) > n and closes[-1 - n] else None
    out = {
        "last": last,
        "ma50": r(ma(50)),
        "ma200": r(ma(200)),
        "rsi": r(rsi_wilder(closes)),
        "hi52": r(max(closes[-252:]), 2),
        "lo52": r(min(closes[-252:]), 2),
        "ret1m": r(ret(21), 1),
        "ret3m": r(ret(63), 1),
        "ret52": r(ret(252), 1),
        "volToday": int(vols[-1]) if vols else None,
        "volAvg20": int(sum(vols[-20:]) / len(vols[-20:])) if len(vols) >= 5 else None,
        "bars": len(closes),
        "lastDate": rows[-1]["date"] if rows else None,
    }
    return out


# ------------------------------------------------------------------ valuation.json
def load_valuation():
    try:
        with open(VALUATION_JSON, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:  # noqa: BLE001
        WARN.append(f"valuation.json 읽기 실패: {e}")
        return {"rates": {}, "stocks": []}


def mark_srim_weak(o):
    """S-RIM이 구조적으로 의미를 잃는 경우 표시.
    자본이 주가의 12% 미만(자사주 매입으로 B0 왜곡), ROE 60% 초과(지분법·사이클 정점), ROE ≤ 0(적자)."""
    s = o.get("srim")
    if not s or not s.get("fair") or not o.get("price"):
        return s
    per_share_bv = o.get("bps")
    roe = s.get("roe")
    reasons = []
    if per_share_bv and o["price"] and per_share_bv / o["price"] < 0.12:
        reasons.append("B0/주가 12% 미만")
    if roe is not None and roe > 60:
        reasons.append("ROE 60% 초과")
    if roe is not None and roe <= 0:
        reasons.append("ROE 0 이하")
    s["weak"] = bool(reasons)
    s["weakWhy"] = ", ".join(reasons)
    return s


def srim_fair(equity_per_share, roe_pct, ke_pct, w, shares, treasury, pref_mcap):
    """valuation-lab과 같은 식.
    초과이익 = B0 × (ROE − Ke), 기업가치 = B0×주식수 + 초과이익×주식수×[w/(1+Ke−w)]"""
    if not equity_per_share or roe_pct is None or ke_pct is None:
        return None
    if not shares:
        return None
    b0 = equity_per_share * shares
    excess = b0 * (roe_pct - ke_pct) / 100.0
    value = b0 + excess * (w / (1 + ke_pct / 100.0 - w))
    denom = shares - (treasury or 0)
    if denom <= 0:
        return None
    return (value - (pref_mcap or 0)) / denom


def wise_detail(code, year):
    """valuation.json에 없는 한국 종목 재무(WISEfn) — valuation-lab 수집기 함수 재사용"""
    spec = importlib.util.spec_from_file_location(
        "va_fetch", os.path.join(REPO_DIR, "valuation-lab", "scripts", "fetch_valuation_data.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.USE_CACHE = USE_CACHE
    mod.CACHE_DIR = CACHE_DIR
    res = mod.kr_detail({"code": code, "name": "", "price": None, "changePct": None,
                         "marketCapEok": None, "endType": "stock"}, year)
    return res


def kr_stock(item, rank, val_map, ke_kr, year):
    code = item["code"]
    o = {
        "key": code, "market": "KR", "ticker": code, "name": item["name"],
        "price": item["price"], "chg": item["changePct"], "cur": "KRW",
        "rank": rank, "marketCap": (item["marketCapEok"] or 0) * 1e8,
        "prefMarketCap": (item.get("prefMarketCapEok") or 0) * 1e8,
        "sector": item["market"], "tradedAt": item.get("tradedAt"),
        "warnings": [],
    }
    try:
        it = naver_integration(code)
    except Exception as e:  # noqa: BLE001
        it = {}
        o["warnings"].append(f"네이버 지표 실패: {e}")
    for k in ("per", "cnsPer", "eps", "cnsEps", "pbr", "bps", "div", "foreign", "mcapText"):
        o[k] = it.get(k)
    if it.get("hi52") and it.get("lo52"):
        o["hi52Naver"], o["lo52Naver"] = it["hi52"], it["lo52"]
    # 애널리스트 컨센서스 목표주가(네이버 리서치 종합)
    cons = it.get("consensus") or {}
    if cons.get("priceTargetMean"):
        o["target"] = num(cons["priceTargetMean"])
        o["recMean"] = num(cons.get("recommMean"))
        o["consDate"] = cons.get("createDate")
    o["nameEn"] = None

    # 차트 기반 기술지표
    try:
        rows = naver_daily(code)
        t = tech_metrics(rows)
        if t:
            o["tech"] = {k: t.get(k) for k in
                         ("ma50", "ma200", "rsi", "hi52", "lo52", "ret1m", "ret3m", "ret52",
                          "volToday", "volAvg20", "bars", "lastDate")}
            if o["price"] is None:
                o["price"] = t.get("last")
            # 네이버 52주 값이 있으면 그쪽을 우선(분할·조정 반영)
            if o.get("hi52Naver"):
                o["tech"]["hi52"] = o["hi52Naver"]
            if o.get("lo52Naver"):
                o["tech"]["lo52"] = o["lo52Naver"]
    except Exception as e:  # noqa: BLE001
        o["warnings"].append(f"일봉 실패: {e}")
        o["tech"] = {}

    vrow = val_map.get(code)
    if vrow:
        roe = (vrow.get("roe") or {})
        equity = vrow.get("equity") or 0
        shares = vrow.get("shares") or 0
        bps = equity / shares if shares else None
        roe_y0 = roe.get("y0") if roe.get("y0") is not None else roe.get("y1")
        fair = srim_fair(bps, roe_y0, (vrow.get("ke") or ke_kr), 0.8,
                         shares, vrow.get("treasury"), vrow.get("prefMarketCap"))
        o["roe"] = roe_y0
        o["roeLabel"] = (vrow.get("roeLabels") or {}).get("y0")
        o["roeSrc"] = vrow.get("roeSource")
        o["srim"] = {
            "fair": r(fair, 0) if fair else None,
            "roe": r(roe_y0, 2), "ke": vrow.get("ke") or ke_kr, "w": 0.8,
            "eqAsOf": vrow.get("equityAsOf"),
            "src": "valuation-lab/valuation.json (2026-12-04 06:03 생성)",
        } if fair else None
        o["srimMatched"] = True
    else:
        try:
            w = wise_detail(code, year)
            roe = w.get("roe") or {}
            equity_eok = w.get("equityEok")
            shares = w.get("shares")
            roe_y0 = roe.get("y0") if roe.get("y0") is not None else roe.get("y1")
            bps = (equity_eok * 1e8 / shares) if (equity_eok and shares) else None
            fair = srim_fair(bps, roe_y0, ke_kr, 0.8, shares, w.get("treasury"), None)
            o["roe"] = roe_y0
            o["roeLabel"] = (w.get("roeLabels") or {}).get("y0")
            o["roeSrc"] = w.get("roeSource")
            o["srim"] = {
                "fair": r(fair, 0) if fair else None,
                "roe": r(roe_y0, 2), "ke": ke_kr, "w": 0.8,
                "eqAsOf": w.get("equityAsOf"),
                "src": "WISEfn 재무 + S-RIM 자체 계산(KR Ke 10.56%·w 0.8)",
            } if fair else None
            o["srimMatched"] = False
            for wn in (w.get("warnings") or [])[:2]:
                o["warnings"].append(wn)
        except Exception as e:  # noqa: BLE001
            o["warnings"].append(f"WISEfn 실패: {e}")
            o["srim"] = None
    if o.get("roe") is None and o.get("eps") and o.get("bps"):
        # EPS/BPS = ROE(같은 기간) — 후행 근사
        o["roe"] = r(o["eps"] / o["bps"] * 100, 2)
        o["roeLabel"] = "EPS/BPS 근사(후행)"
        o["roeSrc"] = "EPS÷BPS(네이버)"
    if o.get("per") is None and o.get("eps") and o["eps"] > 0 and o.get("price"):
        o["per"] = r(o["price"] / o["eps"])
        o["perSrc"] = "현재가÷EPS"
    mark_srim_weak(o)
    return o


# ------------------------------------------------------------------ 미국 목록
US_LIST_BLOCK = {
    # 미국 기업이 아닌 미국 상장 외국기업(ADR·ADS) — '미국 시총 상위 100'에서 제외
    "NVS", "TM", "RY", "TD", "SAP", "MUFG", "TTE", "NVO", "HDB", "UBS", "BBVA", "IBN",
    "SNY", "SHOP", "SPOT", "AZN", "BHP", "RIO", "UL", "DEO", "BP", "GSK", "HSBC", "BUD",
    "SONY", "SIEGY", "TSM",
}
US_LIST_BLOCK |= {"CCZ", "SHEL", "EQNR", "PBR", "VALE", "ITUB", "BABA", "TCOM", "JD",
                  "PDD", "NVO", "ASML", "ARM", "MFG", "KB", "SHG", "LPL", "WF", "SMFG"}

US_NAME_BLOCK = re.compile(
    r"(American Deposit|Depositary|\bADR\b|\bADS\b|Warrant|Unit|Right|Preferred|Notes|ETF|Fund"
    r"|ZONES|\bN\.V\.|\bplc\b|\bAG\b|\bA/S\b|\bS\.A\.|Limited$|Bank Of Canada|Toyota Motor"
    r"|Novartis|Novo Nordisk|TotalEnergies|Sanofi|SAP  SE|Mitsubishi|HDFC|ICICI|Banco Bilbao"
    r"|UBS Group|Royal Bank|Toronto Dominion|Comcast Holdings)", re.I)

US_TOPUP = ["MU"]  # 사용자가 직접 언급 — 100위 밖이어도 반드시 포함
_US_RAW_ROWS = []

# 100위 밖이지만 앱의 기존 후보(Moat & Value·성장 산업)가 참조하는 종목 — '100선+α'로 함께 수집
EXTRA_US = ["TSM", "VRT", "RKLB"]
EXTRA_KR = ["403870"]  # HPSP


def _name_key(name):
    """같은 회사의 다른 클래스(주식 종류)만 묶기 위한 이름 키 — 'Rocket Lab'과 'Rocket Companies'는 다르다."""
    drop = {"inc", "incorporated", "corp", "corporation", "co", "company", "holdings", "holding",
            "group", "the", "class", "a", "b", "c", "common", "stock", "ordinary", "shares",
            "ltd", "limited", "sa", "ag", "nv", "new"}
    toks = [t for t in re.sub(r"[^a-z0-9 ]", " ", (name or "").lower()).split() if t not in drop]
    return "".join(toks[:2])


def us_universe():
    d = http_json("https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&offset=0&download=true",
                  referer="https://www.nasdaq.com/market-activity/stocks/screener")
    rows = d["data"]["rows"]
    global _US_RAW_ROWS
    _US_RAW_ROWS = rows
    clean = []
    for x in rows:
        mc = num(x.get("marketCap"))
        if not mc:
            continue
        name = x.get("name") or ""
        sym = (x.get("symbol") or "").strip()
        if US_NAME_BLOCK.search(name):
            continue
        if sym in US_LIST_BLOCK:
            continue
        if "/" in sym and sym != "BRK/A":
            continue
        clean.append({
            "symbol": "BRK.B" if sym == "BRK/A" else sym,
            "name": re.sub(r"\s+(Common Stock|Class [A-Z].*|Capital Stock.*)$", "", name).strip(),
            "marketCap": mc,
            "price": num(x.get("lastsale")),
            "changePct": num(x.get("pctchange")),
            "sector": x.get("sector"),
        })
    clean.sort(key=lambda x: x["marketCap"], reverse=True)
    seen, out = set(), []
    for c in clean:
        k = _name_key(c["name"])
        if k in seen:  # 같은 회사의 다른 클래스는 시총 큰 쪽만
            continue
        seen.add(k)
        out.append(c)
    top = out[:US_TOP_N]
    have = {x["symbol"] for x in top}
    for s in US_TOPUP:
        if s not in have:
            for c in out:
                if c["symbol"] == s:
                    c["topup"] = True
                    top.append(c)
                    break
    return top, len(rows), out


# ------------------------------------------------------------------ 미국 종목
class Yahoo:
    def __init__(self):
        self.crumb = None

    def refresh(self):
        import http.cookiejar
        jar = http.cookiejar.MozillaCookieJar()
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        opener.addheaders = [("User-Agent", UA_DESKTOP)]
        try:
            opener.open("https://fc.yahoo.com", timeout=30).read()
        except Exception:  # noqa: BLE001
            pass
        req = urllib.request.Request("https://query1.finance.yahoo.com/v1/test/getcrumb",
                                     headers={"User-Agent": UA_DESKTOP})
        self._opener = opener
        self.crumb = opener.open(req, timeout=30).read().decode("utf-8", "ignore").strip()

    def summary(self, sym):
        ysym = sym.replace(".", "-")
        for attempt in range(3):
            if not self.crumb:
                self.refresh()
            url = ("https://query2.finance.yahoo.com/v10/finance/quoteSummary/" + urllib.parse.quote(ysym) +
                   "?modules=price,summaryDetail,defaultKeyStatistics,financialData&crumb=" +
                   urllib.parse.quote(self.crumb))
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA_DESKTOP})
                body = self._opener.open(req, timeout=40).read().decode("utf-8", "ignore")
                d = json.loads(body)
                res = (d.get("quoteSummary") or {}).get("result")
                if res:
                    return res[0]
                self.crumb = None
            except Exception:  # noqa: BLE001
                self.crumb = None
                time.sleep(1.0 + attempt)
        return None


YH = Yahoo()


def yv(mod, key, src):
    v = (src.get(mod) or {}).get(key)
    if isinstance(v, dict):
        return v.get("raw")
    return v


def us_stock(item, rank, val_map, ke_us):
    sym = item["symbol"]
    o = {
        "key": sym, "market": "US", "ticker": sym, "name": item["name"],
        "price": item["price"], "chg": item["changePct"], "cur": "USD",
        "rank": rank, "marketCap": item["marketCap"], "sector": item.get("sector"),
        "warnings": [],
        # 대만 ADR(TSM)은 재무제표 통화가 TWD라 주당지표·PBR·S-RIM이 ADR 가격과 맞지 않는다
        "currencyMismatch": sym in ("TSM",),
    }
    q = YH.summary(sym)
    if q:
        try:
            o["price"] = yv("price", "regularMarketPrice", q) or o["price"]
            cp = yv("price", "regularMarketChangePercent", q)
            if cp is not None:
                o["chg"] = cp * 100
            o["marketCap"] = yv("price", "marketCap", q) or o["marketCap"]
            o["nameEn"] = yv("price", "longName", q)
            o["per"] = yv("summaryDetail", "trailingPE", q)
            o["fpe"] = yv("summaryDetail", "forwardPE", q)
            o["div"] = (yv("summaryDetail", "dividendYield", q) or 0) * 100
            o["eps"] = yv("defaultKeyStatistics", "trailingEps", q)
            o["feps"] = yv("defaultKeyStatistics", "forwardEps", q)
            o["bps"] = yv("defaultKeyStatistics", "bookValue", q)
            o["shares"] = yv("defaultKeyStatistics", "sharesOutstanding", q)
            roe = yv("financialData", "returnOnEquity", q)
            o["roe"] = roe * 100 if roe is not None else None
            o["roeLabel"] = "TTM(Yahoo Finance)"
            o["roeSrc"] = "Yahoo Finance returnOnEquity"
            o["target"] = yv("financialData", "targetMeanPrice", q)
            o["targetHi"] = yv("financialData", "targetHighPrice", q)
            o["targetLo"] = yv("financialData", "targetLowPrice", q)
            o["analysts"] = yv("financialData", "numberOfAnalystOpinions", q)
            o["rec"] = yv("financialData", "recommendationKey", q)
            o["hi52Y"], o["lo52Y"] = yv("summaryDetail", "fiftyTwoWeekHigh", q), yv("summaryDetail", "fiftyTwoWeekLow", q)
            o["pbr"] = (o["price"] / o["bps"]) if (o.get("bps") and o.get("price")) else None
            if o.get("currencyMismatch"):
                o["pbr"] = None
                o["bps"] = None
            # ROE가 없으면: 자본이 양수면 EPS/BPS 근사, 자본잠식·적자는 사유를 남긴다
            if o.get("roe") is None and o.get("bps") is not None:
                if o["bps"] > 0 and o.get("eps") is not None and o["eps"] > 0:
                    o["roe"] = o["eps"] / o["bps"] * 100
                    o["roeLabel"] = "EPS÷BPS 근사(TTM)"
                    o["roeSrc"] = "EPS÷BPS(Yahoo)"
                elif o["bps"] <= 0:
                    o["roeNA"] = "자기자본 음수(자본잠식) — ROE 산출 불가"
                elif o.get("eps") is not None and o["eps"] < 0:
                    o["roeNA"] = "적자 — ROE 음수"
            o["mcapText"] = None
        except Exception as e:  # noqa: BLE001
            o["warnings"].append(f"Yahoo 요약 실패: {e}")
    try:
        ysym = sym.replace(".", "-")
        body = http_get(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(ysym)}"
                        "?interval=1d&range=2y", ua=UA_DESKTOP)
        d = json.loads(body)["chart"]["result"][0]
        ts = d["timestamp"]
        q1 = d["indicators"]["quote"][0]
        closes, vols = q1.get("close") or [], q1.get("volume") or []
        meta = d.get("meta") or {}
        rows = [{"date": dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y%m%d"),
                 "close": c, "vol": v}
                for t, c, v in zip(ts, closes, vols) if c]
        # 당일 봉의 close가 아직 비어 있으면 meta 현재가로 채운다(장 마감 직후 흔함)
        if meta.get("regularMarketTime"):
            mdate = dt.datetime.fromtimestamp(meta["regularMarketTime"], dt.timezone.utc).strftime("%Y%m%d")
            if rows and rows[-1]["date"] < mdate and meta.get("regularMarketPrice"):
                rows.append({"date": mdate, "close": float(meta["regularMarketPrice"]),
                             "vol": meta.get("regularMarketVolume") or 0})
            elif rows and rows[-1]["date"] == mdate and meta.get("regularMarketPrice"):
                rows[-1]["close"] = float(meta["regularMarketPrice"])
        t = tech_metrics(rows)
        if t:
            o["tech"] = {k: t.get(k) for k in
                         ("ma50", "ma200", "rsi", "hi52", "lo52", "ret1m", "ret3m", "ret52",
                          "volToday", "volAvg20", "bars", "lastDate")}
            if o.get("hi52Y"):
                o["tech"]["hi52"] = r(o["hi52Y"])
            if o.get("lo52Y"):
                o["tech"]["lo52"] = r(o["lo52Y"])
            o["tradedAt"] = dt.datetime.fromtimestamp(meta.get("regularMarketTime", 0), dt.timezone.utc)\
                .astimezone(dt.timezone(dt.timedelta(hours=-5))).strftime("%Y-%m-%d %H:%M ET") if meta.get("regularMarketTime") else None
    except Exception as e:  # noqa: BLE001
        o["warnings"].append(f"차트 실패: {e}")
        o["tech"] = {}

    vrow = val_map.get(sym)
    if vrow and (vrow.get("equity") or 0) > 0 and (vrow.get("shares") or 0) > 0:
        bps = vrow["equity"] / vrow["shares"]
        roe_y0 = (vrow.get("roe") or {}).get("y0")
        fair = srim_fair(bps, roe_y0, vrow.get("ke") or ke_us, 0.8, vrow["shares"], 0, 0)
        o["srim"] = {
            "fair": r(fair, 2) if fair else None,
            "roe": r(roe_y0, 2), "ke": vrow.get("ke") or ke_us, "w": 0.8,
            "eqAsOf": vrow.get("equityAsOf"),
            "src": "valuation-lab/valuation.json (2026-12-04 06:03 생성)",
        } if fair else None
        o["srimMatched"] = True
        if o.get("roe") is None and roe_y0 is not None:
            o["roe"] = roe_y0
            o["roeLabel"] = "컨센서스(valuation-lab)"
            o["roeSrc"] = "컨센서스 EPS÷BPS"
            o.pop("roeNA", None)
    elif o.get("bps") and o.get("shares") and o.get("roe") is not None:
        fair = srim_fair(o["bps"], o["roe"], ke_us, 0.8, o["shares"], 0, 0)
        o["srim"] = {
            "fair": r(fair, 2) if fair else None,
            "roe": r(o["roe"], 2), "ke": ke_us, "w": 0.8, "eqAsOf": o.get("roeLabel"),
            "src": "Yahoo 재무(BVPS·TTM ROE) + S-RIM 자체 계산(US Ke 10.08%·w 0.8)",
        } if fair else None
        o["srimMatched"] = False
    else:
        o["srim"] = None
        o["srimMatched"] = False
    if o.get("per") is None and o.get("eps") and o["eps"] > 0 and o.get("price"):
        o["per"] = r(o["price"] / o["eps"])
        o["perSrc"] = "현재가÷EPS"
    mark_srim_weak(o)
    return o


# ------------------------------------------------------------------ main
def main():
    global USE_CACHE, KR_TOP_N, US_TOP_N
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=OUT_DEFAULT)
    ap.add_argument("--no-cache", action="store_true")
    ap.add_argument("--kr", type=int, default=KR_TOP_N)
    ap.add_argument("--us", type=int, default=US_TOP_N)
    ap.add_argument("--workers", type=int, default=5)
    args = ap.parse_args()
    USE_CACHE = not args.no_cache
    KR_TOP_N, US_TOP_N = args.kr, args.us
    t0 = time.time()
    year = dt.date.today().year

    val = load_valuation()
    ke_kr = ((val.get("rates") or {}).get("kr") or {}).get("valuePct") or 10.56
    ke_us = ((val.get("rates") or {}).get("us") or {}).get("valuePct") or 10.08
    val_kr = {s["code"]: s for s in val.get("stocks", []) if s.get("market") == "KR" and s.get("code")}
    val_us = {s["ticker"]: s for s in val.get("stocks", []) if s.get("market") == "US" and s.get("ticker")}
    log(f"· valuation.json {len(val_kr)} KR / {len(val_us)} US · Ke KR {ke_kr}% US {ke_us}%")

    log("· 한국 시총 상위 수집")
    kr_list, kr_rows, kr_all = kr_universe()
    log(f"  {len(kr_list)}종목 (전체 상장 {kr_rows}행): " + ", ".join(x["name"] for x in kr_list[:6]) + " …")

    log("· 미국 시총 상위 수집")
    us_list, us_rows, us_all = us_universe()
    mus = [i for i, x in enumerate(us_list) if x["symbol"] == "MU"]
    log(f"  {len(us_list)}종목 (스크리너 {us_rows}행): " + ", ".join(x["symbol"] for x in us_list[:6]) +
        f" … · MU {'#' + str(mus[0] + 1) if mus else '없음'}")

    stocks = []
    # 100선+α — 기존 후보(사전 리포트·Moat·성장)가 참조하는 종목
    extra_kr, extra_us = [], []
    kr_have = {x["code"] for x in kr_list}
    for code in EXTRA_KR:
        for it in kr_all:
            if it["code"] == code and code not in kr_have:
                it = dict(it)
                it.setdefault("prefMarketCapEok", 0)
                extra_kr.append(it)
                break
    us_have = {x["symbol"] for x in us_list}
    for sym in EXTRA_US:
        if sym in us_have:
            continue
        found = next((x for x in us_all if x["symbol"] == sym), None)
        if not found:  # 목록 필터에 걸린 종목(해외 ADR 등)도 α로는 수집
            found = next(({"symbol": x["symbol"],
                           "name": re.sub(r"\\s+(Common Stock|Class [A-Z].*|Capital Stock.*)$", "", x.get("name") or "").strip(),
                           "marketCap": num(x.get("marketCap")), "price": num(x.get("lastsale")),
                           "changePct": num(x.get("pctchange")), "sector": x.get("sector")}
                          for x in _US_RAW_ROWS if x["symbol"] == sym), None)
        if found:
            extra_us.append(found)
    log(f"· 100선+α: KR {[x['name'] for x in extra_kr]} / US {[x['symbol'] for x in extra_us]}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(kr_stock, it, i + 1, val_kr, ke_kr, year): ("KR", it.get("code"))
                for i, it in enumerate(kr_list)}
        futs.update({ex.submit(us_stock, it, i + 1, val_us, ke_us): ("US", it.get("symbol"))
                     for i, it in enumerate(us_list)})
        for it in extra_kr:
            futs[ex.submit(kr_stock, it, None, val_kr, ke_kr, year)] = ("KR", it["code"] + "(α)")
        for it in extra_us:
            futs[ex.submit(us_stock, it, None, val_us, ke_us)] = ("US", it["symbol"] + "(α)")
        done = 0
        for f in concurrent.futures.as_completed(futs):
            kind, code = futs[f]
            done += 1
            try:
                s = f.result()
            except Exception as e:  # noqa: BLE001
                WARN.append(f"{kind} {code} 수집 실패: {e}")
                continue
            if "(α)" in code:
                s["extra"] = True
            stocks.append(s)
            if done % 25 == 0:
                log(f"  … {done}/{len(futs)}")

    stocks.sort(key=lambda s: (0 if s["market"] == "KR" else 1,
                               1 if s.get("extra") else 0, s.get("rank") or 999))

    # 필수 필드 점검 (PER N/A는 적자 등 정상 사유가 있으므로 별도 표시)
    for s in stocks:
        missing = [k for k in ("price", "chg") if s.get(k) is None]
        if not s.get("tech"):
            missing.append("tech")
        if s.get("per") is None and (s.get("eps") is None or s.get("eps") >= 0):
            missing.append("per")
        if s.get("per") is None and s.get("eps") is not None and s["eps"] < 0:
            s["perNeg"] = True  # 적자 → PER 없음
        s["missing"] = missing

    payload = {
        "generatedAt": dt.datetime.now(KST).isoformat(timespec="seconds"),
        "asOf": {
            "kr": "2026-12-04 장중(KST)",
            "us": "2026-12-03 16:00 ET 종가",
            "srim": "valuation-lab/data/valuation.json · 2026-12-04 06:03 생성",
            "quoteFetch": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST"),
        },
        "rates": {"kr": ke_kr, "us": ke_us},
        "counts": {"kr": sum(1 for s in stocks if s["market"] == "KR" and not s.get("extra")),
                   "us": sum(1 for s in stocks if s["market"] == "US" and not s.get("extra")),
                   "extra": sum(1 for s in stocks if s.get("extra")),
                   "mus": len(mus)},
        "sources": [
            "한국 시총·시세·지표: 네이버 금융(m.stock.naver.com, api.finance.naver.com)",
            "한국 재무(valuation.json 미수록 종목): WISEfn(comp.wisereport.co.kr)",
            "미국 시총: 나스닥 스크리너(api.nasdaq.com) — 미국 기업 보통주만(ADR·ADS·펀드 제외)",
            "미국 시세·밸류에이션·컨센서스: Yahoo Finance quoteSummary",
            "S-RIM: valuation-lab 산식(초과이익 = B0×(ROE−Ke), w=0.8)",
        ],
        "warnings": WARN,
        "stocks": stocks,
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    log(f"· 저장 {args.out} ({os.path.getsize(args.out)/1024:.0f}KB, {time.time()-t0:.0f}s)")
    log(f"· KR {payload['counts']['kr']} / US {payload['counts']['us']} / 경고 {len(WARN)}")
    lack = [s["ticker"] for s in stocks if s["missing"]]
    log(f"· 필수필드 누락 {len(lack)}건" + (" — " + ", ".join(lack[:20]) if lack else ""))


if __name__ == "__main__":
    main()
