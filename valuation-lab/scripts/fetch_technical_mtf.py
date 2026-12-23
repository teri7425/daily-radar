#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
월·주·일 3중 타임프레임 기술적 지표 수집기 (Life OS 6인 토론실 03 기술적분석 에이전트용)

대상 : valuation.json 의 한국 30 + 미국 30 + FCF DCF 64 + 주요 지수 6
원천 :
  - 가격·거래량 : Yahoo Finance chart (1d 3y / 1wk 10y / 1mo 25y) — 수정주가(adjclose 비율로 OHLC 보정)
  - 수급(한국)  : 네이버 금융 모바일 추세 API (외국인·기관·개인 순매수, 외국인 보유율)
  - 수급(미국)  : MFI(14) · OBV 20일 · 상승/하락 거래량 비율 (거래량 기반 자금흐름 프록시)
지표 :
  이평선 5,10,20,35,60,80,100,120,140,200 · 거래량(20기간 평균 대비) ·
  MACD(12,26) · Signal(9) · MACD OSC(12,26,9) · RSI(14) · Signal(6) ·
  Stochastic Slow %K(5,3) · %D(3) · 볼린저밴드(20,2)

출력 : valuation-lab/data/technical-mtf.json

사용법 :
  python3 fetch_technical_mtf.py
  python3 fetch_technical_mtf.py --only QCOM,005930   # 일부만 (테스트)
"""
import argparse
import concurrent.futures
import datetime as dt
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
APP_DIR = os.path.dirname(HERE)
DATA_DIR = os.path.join(APP_DIR, "data")
VAL_PATH = os.path.join(DATA_DIR, "valuation.json")
OUT_PATH = os.path.join(DATA_DIR, "technical-mtf.json")

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
UA_MOBILE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
             "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")

MA_LIST = [5, 10, 20, 35, 60, 80, 100, 120, 140, 200]

# 지수 → Yahoo 심볼
INDEX_SYMBOL = {
    "KOSPI": "^KS11", "KOSDAQ": "^KQ11", "SPX": "^GSPC",
    "NDX": "^NDX", "DJI": "^DJI", "SOX": "^SOX",
}

KST = dt.timezone(dt.timedelta(hours=9))
NY = ZoneInfo("America/New_York")


def _partial(last_t, tf, mk):
    """마지막 봉이 아직 진행 중(장중이거나 이번 주·이번 달)인지."""
    try:
        tz = KST if mk == "KR" else NY
        last = dt.datetime.fromtimestamp(last_t, tz)
        nowl = dt.datetime.now(tz)
        if tf == "m":
            return last.year == nowl.year and last.month == nowl.month
        if tf == "w":
            return last.isocalendar()[:2] == nowl.isocalendar()[:2]
        close_at = dt.time(15, 30) if mk == "KR" else dt.time(16, 0)
        return last.date() == nowl.date() and nowl.time() < close_at
    except Exception:
        return False


# ────────────────────────────── HTTP ──────────────────────────────
def http_get(url, ua=UA, timeout=30, tries=4):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": ua, "Accept": "application/json,text/plain,*/*",
                "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
            })
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa
            last = e
            time.sleep(1.2 * (i + 1))
    raise last


def yahoo_chart(symbol, interval, rng):
    url = ("https://query1.finance.yahoo.com/v8/finance/chart/"
           + urllib.parse.quote(symbol, safe="^.")
           + "?interval=%s&range=%s&events=div%%2Csplit" % (interval, rng))
    raw = http_get(url)
    d = json.loads(raw)
    res = (d.get("chart") or {}).get("result")
    if not res:
        raise ValueError("no chart result: %s %s" % (symbol, interval))
    r = res[0]
    ts = r.get("timestamp") or []
    q = (r.get("indicators") or {}).get("quote") or [{}]
    q = q[0]
    adj = (r.get("indicators") or {}).get("adjclose") or [{}]
    adj = adj[0].get("adjclose") if adj else None
    o, h, l, c, v = q.get("open"), q.get("high"), q.get("low"), q.get("close"), q.get("volume")
    out = []
    for i in range(len(ts)):
        if c[i] is None or o[i] is None or h[i] is None or l[i] is None:
            continue
        f = 1.0
        if adj and adj[i]:
            f = adj[i] / c[i]
        out.append({
            "t": int(ts[i]),
            "o": o[i] * f, "h": h[i] * f, "l": l[i] * f, "c": c[i] * f,
            "v": float(v[i] or 0),
        })
    return out


def merge_trailing_partial(bars, mode):
    """Yahoo 가 진행 중인 마지막 기간을 별도 봉으로 돌려줄 때(주/월) 직전 봉으로 합친다."""
    if len(bars) < 2:
        return bars
    a, b = bars[-2], bars[-1]
    da = dt.datetime.fromtimestamp(a["t"], KST).date()
    db = dt.datetime.fromtimestamp(b["t"], KST).date()
    if mode == "mo":
        same = (da.year == db.year and da.month == db.month)
    else:  # wk : 같은 ISO 주(월요일 시작)
        same = (da.isocalendar()[:2] == db.isocalendar()[:2])
    if not same:
        return bars
    m = {
        "t": b["t"],
        "o": a["o"], "h": max(a["h"], b["h"]), "l": min(a["l"], b["l"]), "c": b["c"],
        "v": a["v"] + b["v"],
    }
    return bars[:-2] + [m]


# ────────────────────────────── 지표 ──────────────────────────────
def sma(vals, n):
    out = [None] * len(vals)
    s = 0.0
    for i, x in enumerate(vals):
        s += x
        if i >= n:
            s -= vals[i - n]
        if i >= n - 1:
            out[i] = s / n
    return out


def ema(vals, n):
    k = 2.0 / (n + 1)
    out = []
    e = None
    for x in vals:
        e = x if e is None else x * k + e * (1 - k)
        out.append(e)
    return out


def rsi_wilder(vals, n=14):
    out = [None] * len(vals)
    if len(vals) <= n:
        return out
    g = [max(vals[i] - vals[i - 1], 0.0) for i in range(1, len(vals))]
    l = [max(vals[i - 1] - vals[i], 0.0) for i in range(1, len(vals))]
    ag = sum(g[:n]) / n
    al = sum(l[:n]) / n
    out[n] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    for i in range(n + 1, len(vals)):
        ag = (ag * (n - 1) + g[i - 1]) / n
        al = (al * (n - 1) + l[i - 1]) / n
        out[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return out


def stochastic_slow(hi, lo, cl, n_k=5, n_slow=3, n_d=3):
    raw = [None] * len(cl)
    for i in range(len(cl)):
        if i < n_k - 1:
            continue
        hh = max(hi[i - n_k + 1:i + 1])
        ll = min(lo[i - n_k + 1:i + 1])
        raw[i] = 50.0 if hh == ll else (cl[i] - ll) / (hh - ll) * 100.0
    k = [None] * len(cl)
    for i in range(len(cl)):
        if i >= n_slow - 1 + n_k - 1 and all(x is not None for x in raw[i - n_slow + 1:i + 1]):
            k[i] = sum(raw[i - n_slow + 1:i + 1]) / n_slow
    d = [None] * len(cl)
    for i in range(len(cl)):
        if i >= n_d - 1 and all(x is not None for x in k[i - n_d + 1:i + 1]):
            d[i] = sum(k[i - n_d + 1:i + 1]) / n_d
    return k, d


def bb(cl, n=20, mult=2.0):
    mid = sma(cl, n)
    up = [None] * len(cl)
    low = [None] * len(cl)
    for i in range(len(cl)):
        if mid[i] is None:
            continue
        seg = cl[i - n + 1:i + 1]
        m = mid[i]
        sd = math.sqrt(sum((x - m) ** 2 for x in seg) / n)
        up[i] = m + mult * sd
        low[i] = m - mult * sd
    return up, mid, low


def rnd(x, nd=2):
    if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))):
        return None
    return round(float(x), nd)


def tf_metrics(bars, tf_key):
    """bars: 오래된 → 최신. 지표 마지막 값 dict."""
    if len(bars) < 20:
        return None
    cl = [b["c"] for b in bars]
    hi = [b["h"] for b in bars]
    lo = [b["l"] for b in bars]
    vo = [b["v"] for b in bars]
    n = len(cl)

    ma = {}
    for m in MA_LIST:
        if n >= m:
            ma[str(m)] = rnd(sum(cl[-m:]) / m)
        else:
            ma[str(m)] = None

    vol_avg20 = sum(vo[-20:]) / 20 if n >= 20 else None
    vol_x = (vo[-1] / vol_avg20) if vol_avg20 else None

    e12 = ema(cl, 12)
    e26 = ema(cl, 26)
    macd = [a - b for a, b in zip(e12, e26)]
    sig = ema(macd, 9)
    osc = macd[-1] - sig[-1]
    # MACD 크로스 시점 (몇 봉 전에 골든/데드크로스가 났는지)
    cross = None
    for back in range(1, min(24, n)):
        p_osc = macd[-1 - back] - sig[-1 - back]
        if (p_osc <= 0 < osc) or (p_osc >= 0 > osc):
            cross = {"dir": "gold" if osc > 0 else "dead", "ago": back}
            break

    rsi = rsi_wilder(cl, 14)
    rsi_v = rsi[-1]
    rsi_sig = None
    if n >= 20 and all(x is not None for x in rsi[-6:]):
        rsi_sig = sum(rsi[-6:]) / 6

    k, d = stochastic_slow(hi, lo, cl)
    bbu, bbm, bbl = bb(cl, 20, 2.0)

    last_date = dt.datetime.fromtimestamp(bars[-1]["t"], KST)
    if tf_key == "m":
        lbl = last_date.strftime("%Y-%m")
    else:
        lbl = last_date.strftime("%Y-%m-%d")

    out = {
        "d": lbl,
        "c": rnd(cl[-1]),
        "n": n,
        "ma": ma,
        "vol": {"v": int(round(vo[-1])), "avg20": int(round(vol_avg20 or 0)), "x": rnd(vol_x, 2)},
        "macd": {"m": rnd(macd[-1]), "s": rnd(sig[-1]), "osc": rnd(osc), "cross": cross},
        "rsi": {"v": rnd(rsi_v, 1), "sig": rnd(rsi_sig, 1)},
        "stoch": {"k": rnd(k[-1], 1), "d": rnd(d[-1], 1)},
        "bb": {"up": rnd(bbu[-1]), "mid": rnd(bbm[-1]), "low": rnd(bbl[-1])},
    }
    return out


def volume_profile(bars, n_last, bins=24, va_frac=0.7):
    """매물대 — 최근 n_last봉 거래량을 가격대(bin)에 분배해 최대 매물대·가치영역(70%)·상위 매물대를 찾는다."""
    seg = bars[-n_last:]
    if len(seg) < 5:
        return None
    lo = min(b["l"] for b in seg)
    hi = max(b["h"] for b in seg)
    if hi <= lo:
        return None
    step = (hi - lo) / bins
    vol = [0.0] * bins
    for b in seg:
        i0 = max(0, min(bins - 1, int((b["l"] - lo) / step)))
        i1 = max(0, min(bins - 1, int((b["h"] - lo) / step)))
        part = (b["v"] or 0) / (i1 - i0 + 1)
        for i in range(i0, i1 + 1):
            vol[i] += part
    tot = sum(vol) or 1.0
    pi = max(range(bins), key=lambda i: vol[i])
    a = bb_ = pi
    acc = vol[pi]
    while acc < va_frac * tot and (a > 0 or bb_ < bins - 1):
        left = vol[a - 1] if a > 0 else -1
        right = vol[bb_ + 1] if bb_ < bins - 1 else -1
        if right >= left:
            bb_ += 1; acc += vol[bb_]
        else:
            a -= 1; acc += vol[a]
    order = sorted(range(bins), key=lambda i: -vol[i])[:3]
    top = [{"lo": rnd(lo + i * step), "hi": rnd(lo + (i + 1) * step), "s": rnd(vol[i] / tot * 100, 1)} for i in order]
    cur = bars[-1]["c"]
    above = [i for i in range(bins) if lo + (i + 0.5) * step > cur]
    below = [i for i in range(bins) if lo + (i + 0.5) * step <= cur]
    ri = max(above, key=lambda i: vol[i]) if above else None
    si = max(below, key=lambda i: vol[i]) if below else None
    res = {"lo": rnd(lo + ri * step), "hi": rnd(lo + (ri + 1) * step), "s": rnd(vol[ri] / tot * 100, 1)} if ri is not None else None
    sup = {"lo": rnd(lo + si * step), "hi": rnd(lo + (si + 1) * step), "s": rnd(vol[si] / tot * 100, 1)} if si is not None else None
    return {
        "poc": rnd(lo + (pi + 0.5) * step),
        "pocLo": rnd(lo + pi * step), "pocHi": rnd(lo + (pi + 1) * step),
        "share": rnd(vol[pi] / tot * 100, 1),
        "vaLo": rnd(lo + a * step), "vaHi": rnd(lo + (bb_ + 1) * step),
        "lo": rnd(lo), "hi": rnd(hi), "top": top, "res": res, "sup": sup, "n": len(seg),
    }


def attach_vp(tfd, tfw, tfm, d_bars, w_bars, m_bars):
    tfd["vp"] = volume_profile(d_bars, 120)
    tfw["vp"] = volume_profile(w_bars, 60)
    tfm["vp"] = volume_profile(m_bars, 48)


def chart_series(bars, tf_key, n_last):
    """차트용 마지막 n_last 봉 + 이평선(5/20/60/120) 배열."""
    bars = bars[-n_last:]
    cl_all = [b["c"] for b in bars]
    # 이평선은 잘린 구간 앞봉이 없으므로 전체에서 계산해야 한다 → 호출부에서 full bars를 넘겨준다
    return bars, cl_all


def build_chart(full_bars, tf_key, n_last):
    """full_bars 전체로 이평선을 계산한 뒤 마지막 n_last 봉만 잘라낸다."""
    cl_all = [b["c"] for b in full_bars]
    mas = {}
    for m in (5, 20, 60, 120):
        s = sma(cl_all, m)
        mas[str(m)] = [rnd(x, 1) for x in s[-n_last:]]
    tail = full_bars[-n_last:]
    if tf_key == "m":
        dates = [dt.datetime.fromtimestamp(b["t"], KST).strftime("%Y-%m") for b in tail]
    else:
        dates = [dt.datetime.fromtimestamp(b["t"], KST).strftime("%Y-%m-%d") for b in tail]
    out = {
        "d": dates,
        "o": [rnd(b["o"], 1) for b in tail],
        "h": [rnd(b["h"], 1) for b in tail],
        "l": [rnd(b["l"], 1) for b in tail],
        "c": [rnd(b["c"], 1) for b in tail],
        "v": [int(round(b["v"])) for b in tail],
        "ma5": mas["5"], "ma20": mas["20"], "ma60": mas["60"], "ma120": mas["120"],
    }
    return out


# ────────────────────────────── 수급 ──────────────────────────────
def _i(s):
    try:
        return int(str(s).replace(",", "").replace("+", "").strip())
    except Exception:
        return 0


def flow_kr(code):
    """네이버 금융 추세 API — 최근 30거래일 외국인/기관 순매수."""
    try:
        raw = http_get("https://m.stock.naver.com/api/stock/%s/trend?pageSize=30" % code, ua=UA_MOBILE)
        rows = json.loads(raw)
        if not isinstance(rows, list) or not rows:
            return None
        # bizdate 내림차순 → 오름차순으로
        rows = sorted(rows, key=lambda r: r.get("bizdate") or "")
        f = [_i(r.get("foreignerPureBuyQuant")) for r in rows]
        o = [_i(r.get("organPureBuyQuant")) for r in rows]
        ratio = []
        for r in rows:
            try:
                ratio.append(float(str(r.get("foreignerHoldRatio", "")).replace("%", "")))
            except Exception:
                ratio.append(None)
        f5 = sum(f[-5:]) if len(f) >= 5 else sum(f)
        f20 = sum(f[-20:]) if len(f) >= 20 else sum(f)
        o5 = sum(o[-5:]) if len(o) >= 5 else sum(o)
        o20 = sum(o[-20:]) if len(o) >= 20 else sum(o)
        hold = ratio[-1] if ratio else None
        hold_prev = next((x for x in reversed(ratio[:-20] if len(ratio) > 20 else [None]) if x is not None), None)
        # 연속 순매수(+) / 순매도(-) 일수
        streak = 0
        sign = 1 if f[-1] > 0 else (-1 if f[-1] < 0 else 0)
        if sign:
            for x in reversed(f):
                if (x > 0 and sign > 0) or (x < 0 and sign < 0):
                    streak += sign
                else:
                    break
        return {
            "kind": "kr", "src": "네이버 금융",
            "f5": f5, "f20": f20, "o5": o5, "o20": o20,
            "hold": rnd(hold, 2),
            "holdCh": rnd((hold - hold_prev), 2) if (hold is not None and hold_prev is not None) else None,
            "streak": streak, "days": len(rows),
        }
    except Exception as e:  # noqa
        return {"kind": "kr", "err": str(e)[:80]}


def flow_us(daily):
    """미국 종목 수급 프록시 — MFI(14) · OBV 20일 추세 · 상승/하락 거래량 비율(20일)."""
    if len(daily) < 40:
        return None
    tp, vo, cl = [], [], []
    for b in daily[-60:]:
        tp.append((b["h"] + b["l"] + b["c"]) / 3.0)
        vo.append(b["v"])
        cl.append(b["c"])
    # MFI 14
    pos = neg = 0.0
    for i in range(1, len(tp)):
        mf = tp[i] * vo[i]
        if tp[i] > tp[i - 1]:
            pos += mf
        elif tp[i] < tp[i - 1]:
            neg += mf
    mfi = 100.0 if neg == 0 else 100 - 100 / (1 + pos / neg)
    # 최근 14일만
    pos = neg = 0.0
    for i in range(len(tp) - 14, len(tp)):
        mf = tp[i] * vo[i]
        if tp[i] > tp[i - 1]:
            pos += mf
        elif tp[i] < tp[i - 1]:
            neg += mf
    mfi14 = 100.0 if neg == 0 else 100 - 100 / (1 + pos / neg)
    # OBV
    obv = 0.0
    obv_hist = [0.0]
    for i in range(1, len(daily)):
        c0, c1 = daily[i - 1]["c"], daily[i]["c"]
        obv += daily[i]["v"] if c1 > c0 else (-daily[i]["v"] if c1 < c0 else 0)
        obv_hist.append(obv)
    avg20 = sum(b["v"] for b in daily[-20:]) / 20 or 1
    obv20 = (obv_hist[-1] - obv_hist[-21]) / avg20 if len(obv_hist) > 21 else None
    # 상승일/하락일 거래량 비율
    upv = dnv = 0.0
    for i in range(len(daily) - 20, len(daily)):
        if i <= 0:
            continue
        if daily[i]["c"] > daily[i - 1]["c"]:
            upv += daily[i]["v"]
        elif daily[i]["c"] < daily[i - 1]["c"]:
            dnv += daily[i]["v"]
    ud = (upv / dnv) if dnv else None
    v5 = sum(b["v"] for b in daily[-5:]) / 5
    v20 = avg20
    return {"kind": "us", "src": "Yahoo 가격·거래량 기반 프록시",
            "mfi": rnd(mfi14, 1), "obv20": rnd(obv20, 2), "ud": rnd(ud, 2),
            "vx5": rnd(v5 / v20, 2) if v20 else None}


# 관심종목 — 원자재 · 디지털자산 (2026-12-22 사용자 정의)
EXTRA_ASSETS = {
    "GC=F": {"name": "금 (COMEX)", "mk": "CMDT", "cur": "USD", "cls": "원자재"},
    "SI=F": {"name": "은 (COMEX)", "mk": "CMDT", "cur": "USD", "cls": "원자재"},
    "HG=F": {"name": "구리 (COMEX)", "mk": "CMDT", "cur": "USD", "cls": "원자재"},
    "CL=F": {"name": "WTI 원유", "mk": "CMDT", "cur": "USD", "cls": "원자재"},
    "BTC-USD": {"name": "비트코인", "mk": "CRYPTO", "cur": "USD", "cls": "디지털자산"},
    "ETH-USD": {"name": "이더리움", "mk": "CRYPTO", "cur": "USD", "cls": "디지털자산"},
    "STABLE": {"name": "스테이블코인 시총", "mk": "CRYPTO", "cur": "USD", "cls": "디지털자산"},
}


# 미래성장 테마 20 (2026-12-23 사용자 지정) — 양자·우주·eVTOL·원전·전력·핀테크·플랫폼
FUTURE_THEMES = [
    ("quantum", "양자컴퓨팅", [("IONQ", "아이온큐"), ("RGTI", "리게티컴퓨팅"), ("QBTS", "디웨이브퀀텀")]),
    ("space", "우주", [("RKLB", "로켓랩"), ("ASTS", "AST스페이스모바일"), ("LUNR", "인튜이티브머신스")]),
    ("evtol", "도심항공·eVTOL", [("JOBY", "조비에비에이션"), ("ACHR", "아처에비에이션")]),
    ("power", "원전·전력", [("OKLO", "오클로"), ("SMR", "뉴스케일파워"), ("CEG", "컨스텔레이션에너지"), ("VST", "비스트라"), ("GEV", "GE버노바"), ("ETN", "이튼"), ("CCJ", "카메코")]),
    ("fintech", "핀테크·크립토", [("COIN", "코인베이스"), ("HOOD", "로빈후드")]),
    ("platform", "플랫폼·소프트웨어", [("APP", "앱러빈"), ("SHOP", "쇼피파이"), ("UBER", "우버")]),
]


def stable_daily():
    """DefiLlama 스테이블코인 총 시가총액 일별 시리즈 → OHLC(종가 기준) bars."""
    raw = http_get("https://stablecoins.llama.fi/stablecoincharts/all", timeout=40)
    arr = json.loads(raw)
    out = []
    for it in arr:
        try:
            ts = int(it["date"])
            m = it.get("totalCirculatingUSD") or {}
            v = sum(float(x) for x in m.values() if x not in (None, "")) if isinstance(m, dict) else float(m)
            if v > 0:
                out.append({"t": ts, "o": v, "h": v, "l": v, "c": v, "v": 0.0})
        except Exception:
            continue
    out.sort(key=lambda b: b["t"])
    return out


def resample_daily(daily, mode):
    """일봉 → 주봉/월봉 (마지막 값 기준 OHLC)."""
    groups = []
    cur_key = None
    for b in daily:
        d = dt.datetime.fromtimestamp(b["t"], KST).date()
        k = (d.isocalendar()[0], d.isocalendar()[1]) if mode == "wk" else (d.year, d.month)
        if k != cur_key:
            groups.append([])
            cur_key = k
        groups[-1].append(b)
    out = []
    for g in groups:
        out.append({"t": g[-1]["t"], "o": g[0]["o"], "h": max(x["h"] for x in g),
                    "l": min(x["l"] for x in g), "c": g[-1]["c"], "v": sum(x["v"] for x in g)})
    return out


def process_stable():
    """스테이블코인 시총 — 가격이 아닌 시가총액 시리즈로 지표 계산."""
    try:
        d = stable_daily()
        if len(d) < 60:
            return {"err": "not enough stablecoin history"}
        w = resample_daily(d, "wk")
        m = resample_daily(d, "mo")
        tfd = tf_metrics(d, "d"); tfw = tf_metrics(w, "w"); tfm = tf_metrics(m, "m")
        for tfk, tfdict in (("d", tfd), ("w", tfw), ("m", tfm)):
            tfdict["partial"] = _partial(d[-1]["t"], tfk, "US")
        attach_vp(tfd, tfw, tfm, d, w, m)
        chg30 = (d[-1]["c"] / d[-31]["c"] - 1) * 100 if len(d) > 31 else None
        chg7 = (d[-1]["c"] / d[-8]["c"] - 1) * 100 if len(d) > 8 else None
        return {
            "name": "스테이블코인 시총", "mk": "CRYPTO", "cur": "USD", "sym": "STABLE",
            "unitLabel": "시가총액(USD)", "noVolume": True,
            "tf": {"m": tfm, "w": tfw, "d": tfd},
            "flow": {"kind": "stable", "src": "DefiLlama 스테이블코인 총 시총",
                     "chg30": rnd(chg30, 2), "chg7": rnd(chg7, 2)},
            "chart": {"m": build_chart(m, "m", 48), "w": build_chart(w, "w", 52), "d": build_chart(d, "d", 90)},
        }
    except Exception as e:  # noqa
        return {"err": str(e)[:120]}


# ────────────────────────────── 종목 처리 ──────────────────────────────
def kr_symbol(code):
    """한국 6자리 코드 → Yahoo 심볼 (.KS 우선, 없으면 .KQ)."""
    for suf in (".KS", ".KQ"):
        try:
            b = yahoo_chart(code + suf, "1d", "5d")
            if b:
                return code + suf
        except Exception:
            continue
    return None


def process_stock(key, meta):
    """meta: {name, mk, cur, code/ticker} → dict or {'err':...}"""
    try:
        if key == "STABLE":
            return key, process_stable()
        sym = meta.get("sym")
        if not sym:
            if meta.get("mk") == "KR":
                sym = kr_symbol(key)
            else:
                sym = key.replace(".", "-")
            meta["sym"] = sym
        if not sym:
            return key, {"err": "symbol not found"}

        d_bars = yahoo_chart(sym, "1d", "3y")
        w_bars = merge_trailing_partial(yahoo_chart(sym, "1wk", "10y"), "wk")
        m_bars = merge_trailing_partial(yahoo_chart(sym, "1mo", "25y"), "mo")

        tfd = tf_metrics(d_bars, "d")
        tfw = tf_metrics(w_bars, "w")
        tfm = tf_metrics(m_bars, "m")
        if not (tfd and tfw and tfm):
            return key, {"err": "not enough bars"}
        mk = meta.get("mk")
        for tfk, tfdict, bars in (("d", tfd, d_bars), ("w", tfw, w_bars), ("m", tfm, m_bars)):
            tfdict["partial"] = _partial(bars[-1]["t"], tfk, mk)
        attach_vp(tfd, tfw, tfm, d_bars, w_bars, m_bars)

        flow = None
        if meta.get("mk") == "KR":
            flow = flow_kr(key)
        else:
            flow = flow_us(d_bars)

        out = {
            "name": meta.get("name"), "mk": meta.get("mk"), "cur": meta.get("cur"),
            "sym": sym,
            "tf": {"m": tfm, "w": tfw, "d": tfd},
            "flow": flow,
            "chart": {
                "m": build_chart(m_bars, "m", 48),
                "w": build_chart(w_bars, "w", 52),
                "d": build_chart(d_bars, "d", 90),
            },
        }
        return key, out
    except Exception as e:  # noqa
        return key, {"err": str(e)[:120]}


# Life OS '한국 고성장 섹터 6'(GROWTH_KR_DESC) — monitoring.json cagr30.stocks가 비었을 때의 고정 목록
GROWTH_KR_FALLBACK = [
    ("034020", "두산에너빌리티"), ("000720", "현대건설"), ("028260", "삼성물산"),
    ("010120", "LS ELECTRIC"), ("298040", "효성중공업"), ("012450", "한화에어로스페이스"),
]


def _growth_stocks():
    """Invest Command 고성장 섹터(미래성장기업) 종목 — invest-command/data/monitoring.json.
    cagr30.stocks가 비어 있으면(07:00 브리핑이 섹터만 바꿀 때) Life OS 고정 6종을 쓴다."""
    p = os.path.join(os.path.dirname(os.path.dirname(HERE)),
                     "invest-command", "data", "monitoring.json")
    try:
        with open(p, encoding="utf-8") as f:
            m = json.load(f)
        out = [(x.get("ticker"), x.get("name")) for x in (m.get("cagr30") or {}).get("stocks") or [] if x.get("ticker")]
    except Exception:
        out = []
    return out or list(GROWTH_KR_FALLBACK)


def build_universe(val, only=None):
    """관심종목 = 한국 시총 20 + 미국 시총 50 + AI 밸류체인 + 미래성장기업 + 원자재 + 디지털자산 (+지수 별도)
    중복 종목은 ticker 키 하나로 합친다."""
    uni = {}
    # 한국은 S-RIM 밸류에이션 유니버스(시총 상위 30) 전체를 기술적분석에도 포함한다
    kr = sorted([s for s in (val.get("stocks") or []) if s.get("market") == "KR"],
                key=lambda s: -(s.get("marketCap") or 0))
    for s in kr:
        k = s.get("code")
        uni[k] = {"name": s.get("name"), "mk": "KR", "cur": "KRW"}
    for u in (val.get("dcf") or {}).get("universe") or []:
        k = u.get("ticker")
        if k and k not in uni:
            uni[k] = {"name": u.get("name"), "mk": "US", "cur": "USD"}
    for k, nm in _growth_stocks():
        if k and k not in uni:
            uni[k] = {"name": nm, "mk": "KR", "cur": "KRW"}
    for k, v in EXTRA_ASSETS.items():
        if k not in uni:
            uni[k] = {"name": v["name"], "mk": v["mk"], "cur": v["cur"]}
    # 미래성장 테마 20 (미국) — 이미 유니버스에 있으면 이름·mk는 기존 유지
    for _tid, _lbl, _items in FUTURE_THEMES:
        for _tk, _nm in _items:
            if _tk not in uni:
                uni[_tk] = {"name": _nm, "mk": "US", "cur": "USD"}
    if only:
        uni = {k: v for k, v in uni.items() if k in only}
    return uni


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="comma separated keys (test)")
    ap.add_argument("--out", default=OUT_PATH)
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()
    only = set(x.strip() for x in args.only.split(",") if x.strip()) or None

    with open(VAL_PATH, encoding="utf-8") as f:
        val = json.load(f)
    uni = build_universe(val, only)

    t0 = time.time()
    stocks = {}
    errs = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(process_stock, k, dict(v)): k for k, v in uni.items()}
        for fu in concurrent.futures.as_completed(futs):
            k, res = fu.result()
            if res.get("err"):
                errs[k] = res["err"]
            else:
                stocks[k] = res
    # 지수
    indices = {}
    idx_list = val.get("indices") or []
    if only:
        idx_list = [i for i in idx_list if ("IDX:" + i.get("id")) in only or i.get("id") in only]
    for i in idx_list:
        iid = i.get("id")
        sym = INDEX_SYMBOL.get(iid)
        if not sym:
            continue
        try:
            d_bars = yahoo_chart(sym, "1d", "3y")
            w_bars = merge_trailing_partial(yahoo_chart(sym, "1wk", "10y"), "wk")
            m_bars = merge_trailing_partial(yahoo_chart(sym, "1mo", "25y"), "mo")
            tfd = tf_metrics(d_bars, "d"); tfw = tf_metrics(w_bars, "w"); tfm = tf_metrics(m_bars, "m")
            if not (tfd and tfw and tfm):
                errs["IDX:" + iid] = "not enough bars"
                continue
            for tfk, tfdict, bars in (("d", tfd, d_bars), ("w", tfw, w_bars), ("m", tfm, m_bars)):
                tfdict["partial"] = _partial(bars[-1]["t"], tfk, "US")
            attach_vp(tfd, tfw, tfm, d_bars, w_bars, m_bars)
            indices[iid] = {
                "name": i.get("name"), "mk": "IDX", "cur": "IDX", "sym": sym,
                "tf": {"m": tfm, "w": tfw, "d": tfd}, "flow": None,
                "chart": {"m": build_chart(m_bars, "m", 48), "w": build_chart(w_bars, "w", 52), "d": build_chart(d_bars, "d", 90)},
            }
        except Exception as e:  # noqa
            errs["IDX:" + iid] = str(e)[:120]

    now = dt.datetime.now(KST)
    out = {
        "generatedAt": now.isoformat(timespec="seconds"),
        "asOfDate": now.strftime("%Y-%m-%d"),
        "params": {"macd": "12,26,9", "rsi": "14 / signal 6", "stoch": "slow 5,3,3",
                   "ma": MA_LIST, "bb": "20,2", "price": "수정주가(adjclose 비율 보정)"},
        "note": "Yahoo Finance chart (1d 3y·1wk 10y·1mo 25y) · 한국 수급 네이버 금융 · 미국 수급은 거래량 기반 프록시",
        "stocks": stocks, "indices": indices,
        "themes": [{"id": tid, "label": lbl, "keys": [k for k, _ in items]} for tid, lbl, items in FUTURE_THEMES],
        "errors": errs, "elapsedSec": round(time.time() - t0, 1),
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, args.out)
    size = os.path.getsize(args.out) / 1024
    print("wrote %s — stocks %d, indices %d, errors %d, %.1fKB, %.0fs"
          % (args.out, len(stocks), len(indices), len(errs), size, time.time() - t0))
    if errs:
        print("errors:", json.dumps(errs, ensure_ascii=False)[:800])


if __name__ == "__main__":
    main()
