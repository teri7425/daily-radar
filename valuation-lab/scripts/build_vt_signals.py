#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""밸류에이션 + 기술평가 교차 추천 단일 원본(vt-signals.json) 생성.

입력(읽기 전용)
  - valuation-lab/data/valuation.json      (S-RIM w=0.8 · FCF DCF universe)
  - valuation-lab/data/technical-mtf.json  (월·주·일 3중 타임프레임 · 한국 수급)

출력
  - valuation-lab/data/vt-signals.json

판정 규칙(이 스크립트가 유일한 원본 — Life OS / AI 오피스 / 06:35 대표보고가 그대로 읽는다)
  1) 밸류 충족
     - S-RIM w=0.8: 적정가 > 현재가 (Gap > 0) 이고 weak 아님
       weak = B0/주가 12% 미만(자사주 매입 등으로 B0 왜곡) · ROE 60% 초과 · ROE 0 이하
     - 또는 FCF DCF: dcf.applicable && dcf.qualify.base (현재가 ≤ Base 적정가 100%)
  2) 기술 충족 (일봉 tf.d)
     - ① 종가 ≥ 20일선 또는 종가 ≥ 60일선
     - ② MACD 오실레이터 > 0 또는 직전 봉 대비 상향(상승 전환)
     - ③ 과열 전: RSI(14) < 70 그리고 Stochastic Slow K < 80
     -> ①·② 모두 충족 + ③ 이면 '밸류+기술 동시 충족'(matched)
  3) 밸류만 충족(waiting)
     - 과열(RSI ≥ 70 또는 Stoch K ≥ 80) -> '과열 · 눌림 대기'(overheated)
     - 그 외 (추세 미충족)            -> '추세 전환 대기'(downtrend)
  4) 월·주·일 3중 타임프레임 보조지표 신호 (2026-12-23 고도화)
     chart.{m,w,d}의 o·h·l·c·v·ma5/20/60/120 배열과 tf.{m,w,d} 수치로 타임프레임별 신호를 계산한다.
     - Stochastic Slow K(5,3)/D(3): 최근 1~3봉 내 마지막 교차가 골든크로스면 '상승 화살표'.
       교차 시점 K ≤ 30 이면 바닥권, 이번 골든크로스 K가 직전 골든크로스 K보다 높으면 저점 높임(Higher Low).
     - RSI(14)/Signal(6): 최근 1~3봉 내 골든크로스(과매도 ≤35 반등 구분).
     - MACD(12,26)/Signal(9): 최근 1~3봉 내 골든크로스 또는 OSC 직전 봉 대비 상향 전환.
     - 볼린저밴드(20,2.0): 최근 1~5봉 내 저가 ≤ 하단×1.03 터치 후 현재 양봉/상향 반등.
     - 이평선: 최근 1~3봉 저가가 ma20·60·120 ±2% 밴드 터치 & 종가가 그 위 마감(지지),
       ma5>ma20 또는 ma20>ma60 최근 골든크로스.
     - signalScore = 타임프레임 가중(월 3 · 주 2 · 일 1) × 신호 기본점수 합.
     - matched 정렬 = 과열 전(월·주·일 어느 타임프레임도 RSI≥70·K≥80 아님) 우선 → signalScore 높은 순.
     - bottomReversal(바닥 반등 신호) = 일봉 동시 충족 전이라도 월봉·주봉에서
       Stoch 바닥권 골든크로스(상승 화살표) 또는 'BB 하단 반등 + MACD 상향 전환'이 포착된 종목.

직전 봉 MACD 오실레이터는 technical-mtf.json의 chart.d.c(최근 90일 종가)로
EMA(12,26,9)를 다시 계산해 추정한다(현재 값은 tf.d.macd.osc 사용).
월·주봉은 chart 배열 길이가 짧아 EMA 초기값 편차가 생기므로 tf.{m,w}.macd.m 값에 맞춰
EMA26 시드 오차를 보정한다. Stochastic·BB·이평선은 tf.{m,w,d}와 같은 식으로 계산한다.
한국 종목 월·주봉의 진행 중 마지막 봉은 저가가 0으로 오는 데이터 결측이 있어(예: 005490 chart.m[-1].l=0)
같은 달·같은 주의 일봉 저가로 보정한 뒤 계산한다.

5) 3순위 · 기술만 충족(techOnly) — 2026-12-23 추가
   밸류 미충족/미산출(matched·waiting에 속하지 않는 technical-mtf.json 종목) 중
   일봉 기술 조건 ①·②·③을 모두 충족하는 종목을 techOnly 배열에 담는다.
   - valLabel: S-RIM 계산되면 'S-RIM %+.1f%%'(weak면 뒤에 '(weak)'), 없으면 FCF DCF가 산출(applicable)됐을 때
     'FCF DCF 고평가 (%+.1f%%)', 둘 다 없으면 '밸류 미산출'.
   - 정렬: bottomReversal(월·주) 우선 → signalScore 내림차순. 밸류 미통과 종목이므로 참고용(투자 추천 아님).
   - techOnlyKr / techOnlyUs: 시장별(KR/US) 정렬 상위 10종(대상이 10종 미만이면 있는 만큼).
   - counts에 techOnly · techOnlyBottomReversal · techOnlyKr · techOnlyUs · techOnlyKrTotal · techOnlyUsTotal 추가.
"""
import datetime as dt
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
DATA = os.path.join(LAB, "data")
VAL_PATH = os.path.join(DATA, "valuation.json")
TECH_PATH = os.path.join(DATA, "technical-mtf.json")
OUT_PATH = os.path.join(DATA, "vt-signals.json")

KST = dt.timezone(dt.timedelta(hours=9))
W = 0.8

TF_KEYS = ("m", "w", "d")
TF_NAME = {"m": ("월봉", "월"), "w": ("주봉", "주"), "d": ("일봉", "일")}
TF_W = {"m": 3, "w": 2, "d": 1}

# 신호 기본점수 (여기에 타임프레임 가중 TF_W을 곱한다)
PTS = {
    "stoch_bottom_hl": 25,   # Stoch 바닥권 골든크로스 + 저점 높임
    "stoch_bottom": 20,      # Stoch 바닥권 골든크로스
    "stoch_arrow": 10,       # Stoch 골든크로스(바닥권 아님)
    "bb_bounce": 14,         # BB 하단 터치 후 반등
    "macd_gold": 12,         # MACD 골든크로스
    "macd_turn": 5,          # MACD OSC 상향 전환
    "rsi_os": 14,            # RSI 과매도(≤35) 골든크로스
    "rsi_gold": 10,          # RSI 골든크로스
    "ma_golden": 8,          # 이평선 골든크로스(5·20 / 20·60)
    "ma_support": 8,         # 이평선 지지 반등(20·60·120)
}

RULE = {
    "title": "밸류에이션 + 기술평가 교차 추천",
    "short": "밸류: S-RIM w=0.8 저평가(Gap>0, weak 제외) 또는 FCF DCF 안전마진 통과 · 기술(일봉): ① 종가 ≥ 20·60일선 ② MACD > 0 또는 상향 ③ RSI<70 & Stoch K<80 → ①②③ 충족. 월·주·일 3중 타임프레임 보조지표(Stoch 바닥권 골든크로스·저점 높임, RSI 골든·과매도 반등, MACD 골든·상향, BB 하단 반등, 이평선 지지·골든)를 signalScore로 합산 정렬하고, 월·주봉 바닥 반등이 잡힌 종목은 '바닥 반등 신호'로 따로 보여 줍니다.",
    "value": "밸류 충족: S-RIM w=0.8 저평가(Gap>0, weak 제외) 또는 FCF DCF 안전마진 통과(Base 100% 이하)",
    "weak": "S-RIM weak 제외: B0/주가 12% 미만 · ROE 60% 초과 · ROE 0 이하",
    "tech": "기술 충족(일봉): ① 종가 ≥ 20일선 또는 60일선 ② MACD 오실레이터 > 0 또는 직전 봉 대비 상향 ③ 과열 전(RSI<70 & Stoch K<80) — ①·② 모두 충족하고 ③이면 동시 충족",
    "waiting": "밸류만 충족: 과열(RSI≥70 또는 Stoch K≥80)이면 '과열 · 눌림 대기', 그 외 미충족은 '추세 전환 대기'",
    "signals": "월·주·일 각 타임프레임 신호: Stoch Slow K(5,3)/D(3) 최근 1~3봉 내 마지막 교차가 골든크로스(상승 화살표) · 교차 K≤30 바닥권 · 직전 골든크로스 K보다 높으면 저점 높임(Higher Low) / RSI(14)·Signal(6) 골든크로스 · 과매도(≤35) 반등 / MACD(12,26)·Signal(9) 골든크로스 또는 OSC 상향 전환 / 볼린저밴드(20,2.0) 하단×1.03 이하 터치 후 양봉·상향 반등 / ma20·60·120 ±2% 밴드 터치 후 종가 위 마감(지지) · ma5>ma20 또는 ma20>ma60 최근 골든크로스",
    "score": "signalScore = 타임프레임 가중(월×3, 주×2, 일×1) × 신호 점수: Stoch 바닥↑(저점높임) 25 · Stoch 바닥↑ 20 · Stoch ↑화살표 10 · BB하단 반등 14 · MACD 골든 12 · MACD 상향 5 · RSI 과매도 반등 14 · RSI 골든 10 · 이평선 지지 8 · 이평선 골든 8. matched 정렬은 과열 전(월·주·일 모두 RSI<70·K<80) 우선 후 signalScore 높은 순",
    "bottomReversal": "바닥 반등 신호(bottomReversal): 일봉 동시 충족 전이라도 월봉·주봉에서 Stoch 바닥권 골든크로스(상승 화살표) 또는 'BB 하단 반등 + MACD 상향 전환'이 포착된 밸류 충족 종목",
    "techOnly": "3순위 · 기술만 충족(참고용): 밸류 미통과/미산출 종목 중 일봉 기술 조건 ① 종가 ≥ 20일선 또는 60일선 ② MACD 오실레이터 > 0 또는 직전 봉 대비 상향 ③ 과열 전(RSI<70 & Stoch K<80)을 모두 충족. 정렬은 바닥 반등(월·주) 우선 → signalScore 높은 순. 밸류를 통과하지 못한 종목이므로 투자 추천이 아니라 추세·바닥 반등 트레이딩 참고용입니다.",
    "techOnlyShort": "밸류 미통과·미산출 · 일봉 기술 3조건(20·60선 위 · MACD>0/상향 · 과열 전) 충족 — 참고용(투자 추천 아님)",
    "techOnlySplit": "한국 상위 10종(techOnlyKr) · 미국 상위 10종(techOnlyUs)으로 나눠 표시(해당 시장 대상이 10종 미만이면 있는 만큼만). 나머지는 접어서 표시.",
    "note": "주봉·월봉 보조지표 신호는 signalScore·bottomReversal 판정에 사용하고, 일봉 동시 충족(matched)은 기존 일봉 조건을 그대로 사용합니다. 월·주봉 마지막 봉은 진행 중(partial)일 수 있습니다.",
}


def rnd(v, nd=2):
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if f != f or f in (float("inf"), float("-inf")):
        return None
    return round(f, nd)


def ema(vals, n):
    k = 2.0 / (n + 1)
    e = None
    out = []
    for x in vals:
        e = x if e is None else x * k + e * (1 - k)
        out.append(e)
    return out


def sma_series(vals, n):
    out = [None] * len(vals)
    s = 0.0
    for i, x in enumerate(vals):
        s += x
        if i >= n:
            s -= vals[i - n]
        if i >= n - 1:
            out[i] = s / n
    return out


def rsi_wilder(vals, n=14):
    """fetch_technical_mtf.py의 rsi_wilder와 같은 식(Wilder 14)."""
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


def stoch_slow(hi, lo, cl, n_k=5, n_slow=3, n_d=3):
    """Stochastic Slow K(5,3) / D(3) — fetch_technical_mtf.py와 같은 식."""
    raw = [None] * len(cl)
    for i in range(len(cl)):
        if i < n_k - 1:
            continue
        hh = max(hi[i - n_k + 1:i + 1])
        ll = min(lo[i - n_k + 1:i + 1])
        raw[i] = 50.0 if hh == ll else (cl[i] - ll) / (hh - ll) * 100.0
    k = [None] * len(cl)
    for i in range(len(cl)):
        if i >= n_slow + n_k - 2 and all(x is not None for x in raw[i - n_slow + 1:i + 1]):
            k[i] = sum(raw[i - n_slow + 1:i + 1]) / n_slow
    d = [None] * len(cl)
    for i in range(len(cl)):
        if i >= n_d - 1 and all(x is not None for x in k[i - n_d + 1:i + 1]):
            d[i] = sum(k[i - n_d + 1:i + 1]) / n_d
    return k, d


def bollinger(cl, n=20, mult=2.0):
    mid = sma_series(cl, n)
    up = [None] * len(cl)
    low = [None] * len(cl)
    for i in range(n - 1, len(cl)):
        m = mid[i]
        if m is None:
            continue
        sd = math.sqrt(sum((x - m) ** 2 for x in cl[i - n + 1:i + 1]) / n)
        up[i] = m + mult * sd
        low[i] = m - mult * sd
    return up, mid, low


def _iso_week(dstr):
    try:
        d = dt.date(int(dstr[0:4]), int(dstr[5:7]), int(dstr[8:10]))
        iso = d.isocalendar()
        return (iso[0], iso[1])
    except Exception:
        return None


def chart_series(s):
    """chart.{m,w,d} 배열을 꺼내고 저가 결측(0)을 보정한다.

    한국 종목의 진행 중 월·주봉 마지막 봉은 Yahoo가 저가를 0으로 주는 경우가 있어
    (예: 005490 2026-12 월봉 l=0) 같은 달(월봉)·같은 ISO 주(주봉)의 일봉 저가로 되돌린다.
    일봉에서도 못 찾으면 그 봉의 시가·종가 중 낮은 값으로 대신한다.
    """
    chart = s.get("chart") or {}
    dch = chart.get("d") or {}
    dd = dch.get("d") or []
    dl = dch.get("l") or []
    daily = [(dd[i], dl[i]) for i in range(min(len(dd), len(dl))) if dl[i] and dl[i] > 0]
    out = {}
    for tk in TF_KEYS:
        ch = chart.get(tk) or {}
        o = ch.get("o") or []
        h = ch.get("h") or []
        l = ch.get("l") or []
        c = ch.get("c") or []
        dts = ch.get("d") or []
        n = min(len(o), len(h), len(l), len(c), len(dts))
        if n < 12:
            out[tk] = None
            continue
        o, h, l, c, dts = list(o[:n]), list(h[:n]), list(l[:n]), list(c[:n]), list(dts[:n])
        fixed = 0
        for i in range(n):
            if l[i] is None or l[i] <= 0:
                vals = []
                if tk == "m":
                    mkey = dts[i][:7]
                    vals = [v for (ds, v) in daily if ds[:7] == mkey]
                elif tk == "w":
                    wk = _iso_week(dts[i])
                    if wk:
                        vals = [v for (ds, v) in daily if _iso_week(ds) == wk]
                guess = min(vals) if vals else None
                if guess is None:
                    base = [x for x in (o[i], c[i]) if x is not None and x > 0]
                    guess = min(base) if base else None
                if guess is not None:
                    l[i] = guess
                    fixed += 1
            if h[i] is None or h[i] <= 0:
                cand = [x for x in (o[i], c[i], l[i]) if x is not None and x > 0]
                h[i] = max(cand) if cand else h[i]
            if h[i] is not None and l[i] is not None and h[i] < l[i]:
                h[i] = l[i]
        out[tk] = {
            "d": dts, "o": o, "h": h, "l": l, "c": c,
            "ma5": ch.get("ma5") or [], "ma20": ch.get("ma20") or [],
            "ma60": ch.get("ma60") or [], "ma120": ch.get("ma120") or [],
            "fixedLow": fixed,
        }
    return out


def eval_tf(tk, ch, tfm):
    """한 타임프레임(월/주/일)의 보조지표 신호를 계산한다.

    ch  : chart_series()가 보정한 chart.{tk} 배열
    tfm : technical-mtf.json의 tf.{tk} 지표 dict (MACD 앵커·partial·기준일용)
    """
    o, h, l, c = ch["o"], ch["h"], ch["l"], ch["c"]
    n = len(c)
    long_name, short = TF_NAME[tk]
    w = TF_W[tk]
    tfm = tfm or {}

    out = {
        "tf": tk, "label": long_name, "short": short, "date": ch["d"][-1],
        "partial": bool(tfm.get("partial")),
        "close": rnd(c[-1], 2),
    }

    # ── 1) Stochastic Slow K(5,3)/D(3)
    k, d = stoch_slow(h, l, c)
    st = {
        "k": rnd(k[-1], 1), "d": rnd(d[-1], 1),
        "arrow": False, "ago": None, "crossK": None, "prevCrossK": None,
        "bottom": False, "higherLow": False,
    }
    for ago in range(0, 3):
        i = n - 1 - ago
        if i < 1:
            break
        if any(x is None for x in (k[i], d[i], k[i - 1], d[i - 1])):
            continue
        if k[i - 1] <= d[i - 1] and k[i] > d[i]:
            # 직전 골든크로스(상승 화살표) 찾기 → 저점 높임 비교
            prev_k = None
            for j in range(i - 2, 0, -1):
                if any(x is None for x in (k[j], d[j], k[j - 1], d[j - 1])):
                    continue
                if k[j - 1] <= d[j - 1] and k[j] > d[j]:
                    prev_k = k[j]
                    break
            ck = k[i]
            st.update(
                arrow=True, ago=ago, crossK=rnd(ck, 1),
                prevCrossK=rnd(prev_k, 1) if prev_k is not None else None,
                bottom=bool(ck <= 30.0),
                higherLow=bool(prev_k is not None and ck > prev_k),
            )
            break
        if k[i - 1] >= d[i - 1] and k[i] < d[i]:
            break  # 가장 최근 교차가 데드크로스 → 상승 화살표 아님
    out["stoch"] = st

    # ── 2) RSI(14) / Signal(6) — Signal은 직전 6봉 RSI 단순평균(tf와 같은 식)
    r = rsi_wilder(c, 14)
    rsig = [None] * n
    for i in range(5, n):
        seg = r[i - 5:i + 1]
        if all(x is not None for x in seg):
            rsig[i] = sum(seg) / 6.0
    tfr = tfm.get("rsi") or {}
    rsi = {
        "v": rnd(tfr.get("v") if tfr.get("v") is not None else r[-1], 1),
        "sig": rnd(tfr.get("sig") if tfr.get("sig") is not None else rsig[-1], 1),
        "chartV": rnd(r[-1], 1),
        "cross": False, "ago": None, "crossVal": None, "oversold": False,
    }
    for ago in range(0, 3):
        i = n - 1 - ago
        if i < 1:
            break
        if any(x is None for x in (r[i], r[i - 1], rsig[i], rsig[i - 1])):
            continue
        if r[i - 1] <= rsig[i - 1] and r[i] > rsig[i]:
            rsi.update(
                cross=True, ago=ago, crossVal=rnd(r[i], 1),
                oversold=bool(min(r[i], r[i - 1]) <= 35.0),
            )
            break
        if r[i - 1] >= rsig[i - 1] and r[i] < rsig[i]:
            break
    out["rsi"] = rsi

    # ── 3) MACD(12,26) / Signal(9) — EMA26 시드 오차는 tf.macd.m에 맞춰 보정
    e12 = ema(c, 12)
    e26 = ema(c, 26)
    mline = [a - b for a, b in zip(e12, e26)]
    tmm = tfm.get("macd") or {}
    if tmm.get("m") is not None and n > 8:
        k26 = 2.0 / 27.0
        corr = (tmm["m"] - mline[-1]) / ((1 - k26) ** (n - 1))
        mline = [mline[i] + corr * ((1 - k26) ** i) for i in range(n)]
    sigl = ema(mline, 9)
    osc = [a - b for a, b in zip(mline, sigl)]
    mgold = None
    for ago in range(0, 3):
        i = n - 1 - ago
        if i < 1:
            break
        if osc[i - 1] <= 0.0 < osc[i]:
            mgold = ago
            break
        if osc[i - 1] >= 0.0 > osc[i]:
            break  # 가장 최근 부호 전환이 데드
    mturn = bool(n >= 2 and osc[-1] > osc[-2])
    out["macd"] = {
        "osc": rnd(osc[-1], 2), "prevOsc": rnd(osc[-2], 2),
        "goldAgo": mgold, "goldenCross": mgold is not None, "turnUp": mturn,
    }

    # ── 4) 볼린저밴드(20, 2.0) 하단 터치 후 반등
    bbu, bbm, bbl = bollinger(c, 20, 2.0)
    touch_ago = None
    for ago in range(0, 5):
        i = n - 1 - ago
        if i < 0:
            break
        if bbl[i] is not None and l[i] <= bbl[i] * 1.03:
            touch_ago = ago
            break
    bull = bool(c[-1] > o[-1])
    rise = bool(c[-1] > c[-2])
    bbb = bool(touch_ago is not None and (bull or rise))
    out["bb"] = {
        "low": rnd(bbl[-1], 2), "up": rnd(bbu[-1], 2), "mid": rnd(bbm[-1], 2),
        "touchAgo": touch_ago, "bounce": bbb,
    }

    # ── 5) 이평선 지지 반등 & 골든크로스
    ma_map = {"20": ch.get("ma20") or [], "60": ch.get("ma60") or [], "120": ch.get("ma120") or []}
    support = []
    for nm in ("20", "60", "120"):
        arr = ma_map[nm]
        if len(arr) < n or arr[-1] is None:
            continue
        if c[-1] < arr[-1]:
            continue  # 현재 종가가 이평선 위에서 마감
        for ago in range(0, 3):
            i = n - 1 - ago
            if i < 0 or arr[i] is None:
                continue
            a = arr[i]
            if l[i] <= a * 1.02 and h[i] >= a * 0.98:
                support.append(nm)
                break
    a5 = ch.get("ma5") or []
    a20 = ma_map["20"]
    a60 = ma_map["60"]
    golden = []
    for ago in range(0, 3):
        i = n - 1 - ago
        if i < 1:
            break
        if len(a5) >= n and a5[i] is not None and a20[i] is not None and a5[i - 1] is not None and a20[i - 1] is not None:
            if a5[i - 1] <= a20[i - 1] and a5[i] > a20[i] and a5[-1] > a20[-1]:
                golden.append("5·20")
        if a20[i] is not None and a60[i] is not None and a20[i - 1] is not None and a60[i - 1] is not None:
            if a20[i - 1] <= a60[i - 1] and a20[i] > a60[i] and a20[-1] > a60[-1]:
                golden.append("20·60")
    golden = [g for i, g in enumerate(golden) if g not in golden[:i]]
    out["ma"] = {
        "support": support, "maSupport": bool(support),
        "golden": golden, "maGolden": bool(golden),
    }
    out["ma"]["label"] = ("%s선 지지" % "·".join(support)) if support else ""

    # ── 태그·점수
    tagp = []
    if st["arrow"]:
        if st["bottom"] and st["higherLow"]:
            tagp.append((PTS["stoch_bottom_hl"] * w, "stoch", "%s Stoch 바닥↑(저점높임)" % short, "Stoch 바닥↑(저점높임)"))
        elif st["bottom"]:
            tagp.append((PTS["stoch_bottom"] * w, "stoch", "%s Stoch 바닥↑" % short, "Stoch 바닥↑"))
        else:
            tagp.append((PTS["stoch_arrow"] * w, "stoch", "%s Stoch ↑화살표" % short, "Stoch ↑화살표"))
    if bbb:
        tagp.append((PTS["bb_bounce"] * w, "bb", "%s BB하단 반등" % short, "BB하단 반등"))
    if mgold is not None:
        tagp.append((PTS["macd_gold"] * w, "macd", "%s MACD 골든" % short, "MACD 골든"))
    elif mturn:
        tagp.append((PTS["macd_turn"] * w, "macd", "%s MACD 상향" % short, "MACD 상향"))
    if rsi["cross"]:
        if rsi["oversold"]:
            tagp.append((PTS["rsi_os"] * w, "rsi", "%s RSI 과매도 반등" % short, "RSI 과매도 반등"))
        else:
            tagp.append((PTS["rsi_gold"] * w, "rsi", "%s RSI 골든" % short, "RSI 골든"))
    for g in golden:
        tagp.append((PTS["ma_golden"] * w, "ma", "%s %s선 골든" % (short, g), "%s선 골든" % g))
    if support:
        tagp.append((PTS["ma_support"] * w, "ma", "%s %s선 지지" % (short, "·".join(support)), "%s선 지지" % "·".join(support)))

    tagp.sort(key=lambda x: -x[0])
    out["tags"] = [t[2] for t in tagp]
    out["tagPoints"] = [int(t[0]) for t in tagp]
    out["tagSuffix"] = [t[3] for t in tagp]
    out["score"] = int(sum(t[0] for t in tagp))
    out["summary"] = " · ".join(t[3] for t in tagp) if tagp else "뚜렷한 신호 없음"

    # ── 바닥 반등 신호(타임프레임 단위)
    why = []
    if st["arrow"] and st["bottom"]:
        why.append("Stoch 바닥↑(저점높임)" if st["higherLow"] else "Stoch 바닥↑")
    if bbb and mturn:
        why.append("BB하단 반등+MACD 상향")
    out["bottomReversal"] = bool(why)
    out["bottomReversalWhy"] = why
    out["heat"] = bool(
        (out["stoch"]["k"] is not None and out["stoch"]["k"] >= 80)
        or (rsi["chartV"] is not None and rsi["chartV"] >= 70)
    )
    return out


def srim_of(s):
    """valuation-lab과 같은 S-RIM 식(w=0.8). weak 여부 포함."""
    roe_obj = s.get("roe") or {}
    roe = roe_obj.get("y0")
    if roe is None:
        roe = roe_obj.get("y1")
    ke = s.get("ke")
    eq = s.get("equity") or 0
    pref = s.get("prefMarketCap") or 0
    shares = s.get("shares") or 0
    treasury = s.get("treasury") or 0
    px = s.get("price")
    if roe is None or ke is None or eq <= 0 or px is None or px <= 0:
        return None
    den = 1 + ke / 100.0 - W
    if den <= 0:
        return None
    sh = shares - treasury
    if sh <= 0:
        return None
    excess = eq * (roe / 100.0 - ke / 100.0)
    ev_all = eq + excess * (W / den)
    fair = (ev_all - pref) / sh
    gap = (fair - px) / px * 100.0

    reasons = []
    bps = (eq / shares) if shares > 0 else None
    if bps is not None and (bps / px) < 0.12:
        reasons.append("B0/주가 12% 미만")
    if roe > 60:
        reasons.append("ROE 60% 초과")
    if roe <= 0:
        reasons.append("ROE 0 이하")
    return {
        "fair": rnd(fair, 2),
        "gapPct": rnd(gap, 2),
        "roePct": rnd(roe, 2),
        "kePct": rnd(ke, 2),
        "w": W,
        "weak": bool(reasons),
        "weakWhy": ", ".join(reasons),
    }


DCF_STATUS = {"worst": "Worst 이하", "m80": "80% 이하", "m90": "90% 이하", "m100": "100% 이하", "over": "고평가"}
# valuation.json dcf.badges 중 '모델 해석 주의' 배지 — vt-signals 라벨에도 그대로 붙인다 (2027-01-01 UNH).
DCF_CAUTION_BADGES = ("보험 혼합형 주의",)


def dcf_caution(d):
    return " · ".join(b for b in (d.get("badges") or []) if b in DCF_CAUTION_BADGES)


def dcf_of(u):
    d = u.get("dcf") or {}
    q = d.get("qualify") or {}
    if not d.get("applicable") or not q.get("base"):
        return None
    code = d.get("statusCode")
    if code not in DCF_STATUS:
        code = "worst" if q.get("worst") else ("m80" if q.get("m80") else ("m90" if q.get("m90") else "m100"))
    out = {
        "statusCode": code,
        "statusShort": DCF_STATUS[code],
        "statusTag": d.get("statusTag") or (DCF_STATUS[code] + " · 안전마진 통과"),
        "gapBasePct": rnd(d.get("gapBasePct"), 2),
        "fairBase": rnd(d.get("fairBase"), 2),
        "fairWorst": rnd(d.get("fairWorst"), 2),
        "margin90": rnd(d.get("margin90"), 2),
        "margin80": rnd(d.get("margin80"), 2),
    }
    if dcf_caution(d):
        out["caution"] = dcf_caution(d)      # 주의 배지가 있는 종목만 키를 붙인다(기존 종목 스키마 유지)
    return out


def fmt_shares(n):
    if n is None:
        return "—"
    try:
        n = float(n)
    except (TypeError, ValueError):
        return "—"
    if n == 0:
        return "0주"
    sign = "+" if n > 0 else "-"
    a = abs(n)
    if a >= 1e8:
        return "%s%.1f억주" % (sign, a / 1e8)
    if a >= 1e4:
        return "%s%.1f만주" % (sign, a / 1e4)
    return "%s%s주" % (sign, "{:,}".format(int(round(a))))


def flow_of(fl):
    if not isinstance(fl, dict):
        return None, "", ""
    if fl.get("kind") == "kr":
        out = {
            "kind": "kr",
            "src": fl.get("src"),
            "f5": fl.get("f5"), "f20": fl.get("f20"),
            "o5": fl.get("o5"), "o20": fl.get("o20"),
            "hold": fl.get("hold"), "holdCh": fl.get("holdCh"),
            "streak": fl.get("streak"),
        }
        lab5 = "외 5일 %s · 기관 5일 %s" % (fmt_shares(fl.get("f5")), fmt_shares(fl.get("o5")))
        lab20 = "외 20일 %s · 기관 20일 %s" % (fmt_shares(fl.get("f20")), fmt_shares(fl.get("o20")))
        return out, lab5, lab20
    if fl.get("kind") == "us":
        out = {"kind": "us", "src": fl.get("src"), "mfi": fl.get("mfi"),
               "obv20": fl.get("obv20"), "ud": fl.get("ud"), "vx5": fl.get("vx5")}
        mfi = fl.get("mfi")
        obv = fl.get("obv20")
        ud = fl.get("ud")
        parts = []
        if mfi is not None:
            parts.append("MFI %.1f" % mfi)
        if obv is not None:
            parts.append("OBV20 %+.2f" % obv)
        if ud is not None:
            parts.append("상승/하락 거래량비 %.2f" % ud)
        return out, " · ".join(parts), ""
    return None, "", ""


def ma_pos(above20, above60):
    if above20 and above60:
        return "20·60선 위"
    if above20:
        return "20선 위"
    if above60:
        return "60선 위"
    return "20·60선 아래"


def tf_trend(tf, prefix):
    """주봉·월봉 추세 한 줄 요약."""
    if not isinstance(tf, dict):
        return None
    c = tf.get("c")
    ma = tf.get("ma") or {}
    ma20 = ma.get("20")
    ma60 = ma.get("60")
    above20 = (c is not None and ma20 is not None and c >= ma20)
    above60 = (c is not None and ma60 is not None and c >= ma60)
    osc = (tf.get("macd") or {}).get("osc")
    cross = (tf.get("macd") or {}).get("cross")
    pos = ma_pos(above20, above60)
    bits = ["%s %s" % (prefix, pos)]
    if osc is not None:
        bits.append("OSC%s" % ("+" if osc > 0 else "-"))
        if cross and cross.get("dir"):
            ago = cross.get("ago")
            if ago is not None and ago <= 12:
                bits.append("%s %s봉 전" % ("골든" if cross["dir"] == "gold" else "데드", ago))
    return {
        "date": tf.get("d"),
        "close": rnd(c, 2),
        "ma20": rnd(ma20, 2),
        "ma60": rnd(ma60, 2),
        "above20": bool(above20),
        "above60": bool(above60),
        "osc": rnd(osc, 2),
        "cross": cross,
        "rsi": rnd((tf.get("rsi") or {}).get("v"), 1),
        "label": " · ".join(bits),
    }


def _merge_signal_tags(sigs):
    """월·주·일 태그를 점수 높은 순으로 합친다(중복 텍스트 제거)."""
    items = []
    for tk in TF_KEYS:
        sg = sigs.get(tk)
        if not sg:
            continue
        for i, t in enumerate(sg.get("tags") or []):
            pts = (sg.get("tagPoints") or [0] * (i + 1))[i]
            items.append((pts, tk, t))
    items.sort(key=lambda x: -x[0])
    out = []
    seen = set()
    for pts, tk, t in items:
        if t in seen:
            continue
        seen.add(t)
        out.append(t)
    return out


def _mtf_summary(sigs):
    parts = []
    for tk in TF_KEYS:
        sg = sigs.get(tk)
        short = TF_NAME[tk][1]
        if not sg:
            parts.append("%s: —" % short)
            continue
        parts.append("%s: %s" % (short, sg.get("summary") or "뚜렷한 신호 없음"))
    return " / ".join(parts)


def dcf_any_of(u):
    """FCF DCF 산출 결과(통과 여부 무관) — techOnly 밸류 라벨용. applicable 아니면 None."""
    if not isinstance(u, dict):
        return None
    d = u.get("dcf") or {}
    if not d.get("applicable") or d.get("gapBasePct") is None:
        return None
    code = d.get("statusCode") or ("m100" if (d.get("qualify") or {}).get("base") else "over")
    short = DCF_STATUS.get(code) or code
    out = {
        "statusCode": code,
        "statusShort": short,
        "statusTag": d.get("statusTag") or short,
        "gapBasePct": rnd(d.get("gapBasePct"), 2),
        "fairBase": rnd(d.get("fairBase"), 2),
        "qualifyBase": bool((d.get("qualify") or {}).get("base")),
    }
    if dcf_caution(d):
        out["caution"] = dcf_caution(d)
    return out


def eval_stock(s):
    """한 종목(technical-mtf.json 항목)의 일봉 기술조건과 월·주·일 신호를 계산한다.

    일봉(tf.d)이 없으면 None. matched/waiting과 techOnly가 같은 계산을 공유한다.
    state는 밸류 충족 종목 기준(matched/overheated/downtrend)이며,
    techOnly 판정은 sigMA·sigMACD·notOverheated를 그대로 쓴다.
    """
    tf = s.get("tf") or {}
    d = tf.get("d") or {}
    if not d:
        return None

    # ── 월·주·일 3중 타임프레임 보조지표 신호 ──
    charts = chart_series(s)
    sigs = {}
    for tk in TF_KEYS:
        ch_tk = charts.get(tk)
        tfm = tf.get(tk) if isinstance(tf.get(tk), dict) else {}
        sigs[tk] = eval_tf(tk, ch_tk, tfm) if ch_tk else None

    sig_m = sigs.get("m") or {}
    sig_w = sigs.get("w") or {}
    br_why = []
    if sig_m.get("bottomReversal"):
        br_why += ["월 " + w0 for w0 in (sig_m.get("bottomReversalWhy") or [])]
    if sig_w.get("bottomReversal"):
        br_why += ["주 " + w0 for w0 in (sig_w.get("bottomReversalWhy") or [])]
    bottom_reversal = bool(br_why)
    heat_tfs = [tk for tk in TF_KEYS if (sigs.get(tk) or {}).get("heat")]

    c = d.get("c")
    ma = d.get("ma") or {}
    ma20 = ma.get("20")
    ma60 = ma.get("60")
    above20 = (c is not None and ma20 is not None and c >= ma20)
    above60 = (c is not None and ma60 is not None and c >= ma60)
    sig_ma = bool(above20 or above60)

    macd = d.get("macd") or {}
    osc = macd.get("osc")
    osc_prev = None
    chart_c = ((s.get("chart") or {}).get("d") or {}).get("c") or []
    if len(chart_c) >= 30 and osc is not None:
        e12 = ema(chart_c, 12)
        e26 = ema(chart_c, 26)
        mline = [a - b for a, b in zip(e12, e26)]
        sigl = ema(mline, 9)
        osc_series = [a - b for a, b in zip(mline, sigl)]
        osc_prev = osc_series[-2]
    osc_pos = bool(osc is not None and osc > 0)
    osc_up = bool(osc_prev is not None and osc is not None and osc > osc_prev)
    sig_macd = bool(osc_pos or osc_up)

    rsi = (d.get("rsi") or {}).get("v")
    st = d.get("stoch") or {}
    stk = st.get("k")
    std = st.get("d")
    is_over = bool((rsi is not None and rsi >= 70) or (stk is not None and stk >= 80))
    not_over = bool((rsi is not None and rsi < 70) and (stk is not None and stk < 80))

    if sig_ma and sig_macd and not_over:
        state, state_label = "matched", "밸류+기술 동시 충족"
    elif is_over:
        state, state_label = "overheated", "과열 · 눌림 대기"
    else:
        state, state_label = "downtrend", "추세 전환 대기"

    # 일봉 기술 한 줄
    if osc_pos and osc_up:
        osc_txt = "OSC+ 상승"
    elif osc_pos:
        osc_txt = "OSC+ (숨고르기)"
    elif osc_up:
        osc_txt = "OSC- 상향 전환"
    else:
        osc_txt = "OSC- 하락"
    rsi_txt = "RSI %s" % ("—" if rsi is None else ("%.1f" % rsi))
    k_txt = "K %s" % ("—" if stk is None else ("%.1f" % stk))
    heat_txt = "과열" if is_over else "과열 전"
    signal_label = "일봉 %s · %s · %s · %s" % (ma_pos(above20, above60), osc_txt, rsi_txt, k_txt)
    tech_label = signal_label + "(%s)" % heat_txt

    tech = {
        "date": d.get("d"),
        "close": rnd(c, 2),
        "ma20": rnd(ma20, 2),
        "ma60": rnd(ma60, 2),
        "above20": bool(above20),
        "above60": bool(above60),
        "osc": rnd(osc, 2),
        "oscPrev": rnd(osc_prev, 2),
        "oscPos": osc_pos,
        "oscUp": osc_up,
        "rsi": rnd(rsi, 1),
        "stochK": rnd(stk, 1),
        "stochD": rnd(std, 1),
        "volX": rnd((d.get("vol") or {}).get("x"), 2),
        "sigMA": sig_ma,
        "sigMACD": sig_macd,
        "overheated": is_over,
        "notOverheated": not_over,
        "signals": int(sig_ma) + int(sig_macd),
        "signalLabel": signal_label,
        "heatLabel": heat_txt,
        "label": tech_label,
        "weekly": tf_trend(tf.get("w"), "주봉"),
        "monthly": tf_trend(tf.get("m"), "월봉"),
    }
    return {
        "signals": sigs,
        "signalTags": _merge_signal_tags(sigs),
        "signalScore": int(sum((sigs.get(tk) or {}).get("score") or 0 for tk in TF_KEYS)),
        "bottomReversal": bottom_reversal,
        "bottomReversalWhy": br_why,
        "mtfHeat": bool(heat_tfs),
        "heatTfs": heat_tfs,
        "mtfSummary": _mtf_summary(sigs),
        "sigMA": sig_ma,
        "sigMACD": sig_macd,
        "overheated": is_over,
        "notOverheated": not_over,
        "techDate": d.get("d"),
        "tech": tech,
        "techLabel": tech_label,
        "state": state,
        "stateLabel": state_label,
    }


def build():
    val = json.load(open(VAL_PATH, encoding="utf-8"))
    tech_doc = json.load(open(TECH_PATH, encoding="utf-8"))
    tech = tech_doc.get("stocks") or {}

    cands = {}

    # ── 1) S-RIM 저평가 (Gap>0, weak 제외) ──
    for s in val.get("stocks") or []:
        key = s.get("code") or s.get("ticker")
        if not key:
            continue
        sr = srim_of(s)
        if not sr or sr["weak"] or sr["gapPct"] is None or sr["gapPct"] <= 0:
            continue
        cands[key] = {
            "key": key,
            "ticker": s.get("ticker") or key,
            "code": s.get("code") or key,
            "name": s.get("name") or key,
            "market": s.get("market"),
            "currency": s.get("currency"),
            "price": rnd(s.get("price"), 2),
            "changePct": rnd(s.get("changePct"), 2),
            "value": {"srim": sr, "dcf": None},
        }

    # ── 2) FCF DCF 안전마진 통과 ──
    for u in (val.get("dcf") or {}).get("universe") or []:
        dc = dcf_of(u)
        if not dc:
            continue
        key = u.get("ticker")
        if not key:
            continue
        if key in cands:
            cands[key]["value"]["dcf"] = dc
        else:
            cands[key] = {
                "key": key,
                "ticker": key,
                "code": None,
                "name": u.get("name") or key,
                "market": "US",
                "currency": "USD",
                "price": rnd(u.get("price"), 2),
                "changePct": rnd(u.get("changePct"), 2),
                "value": {"srim": None, "dcf": dc},
            }

    matched, overheated, downtrend = [], [], []
    kr_dates, us_dates = [], []

    for key, base in cands.items():
        s = tech.get(key)
        item = dict(base)
        item["shortName"] = item["name"]

        # 밸류 라벨
        vbits, vmax = [], None
        sr = item["value"].get("srim")
        dc = item["value"].get("dcf")
        if sr:
            vbits.append("S-RIM %+.1f%%" % sr["gapPct"])
            vmax = sr["gapPct"]
        if dc:
            vbits.append("FCF DCF %s (%+.1f%%)" % (dc["statusShort"], dc["gapBasePct"])
                         + (" · " + dc["caution"] if dc.get("caution") else ""))
            if vmax is None or dc["gapBasePct"] > vmax:
                vmax = dc["gapBasePct"]
        item["valLabel"] = " · ".join(vbits)
        item["valueGapPct"] = rnd(vmax, 2)

        if not s or not (s.get("tf") or {}).get("d"):
            item["tech"] = None
            item["techLabel"] = "기술 데이터 없음"
            item["state"] = "downtrend"
            item["stateLabel"] = "추세 전환 대기"
            item["techDate"] = None
            item["signals"] = {"m": None, "w": None, "d": None}
            item["signalTags"] = []
            item["signalScore"] = 0
            item["bottomReversal"] = False
            item["mtfHeat"] = False
            item["mtfSummary"] = ""
            downtrend.append(item)
            continue

        ev = eval_stock(s)
        item["signals"] = ev["signals"]
        item["signalTags"] = ev["signalTags"]
        item["signalScore"] = ev["signalScore"]
        item["bottomReversal"] = ev["bottomReversal"]
        item["bottomReversalWhy"] = ev["bottomReversalWhy"]
        item["mtfHeat"] = ev["mtfHeat"]
        item["heatTfs"] = ev["heatTfs"]
        item["mtfSummary"] = ev["mtfSummary"]

        fl, flow_label, flow_label20 = flow_of(s.get("flow"))
        item["flow"] = fl
        item["flowLabel"] = flow_label
        item["flowLabel20"] = flow_label20
        item["techDate"] = ev["techDate"]
        item["tech"] = ev["tech"]
        item["techLabel"] = ev["techLabel"]
        item["state"] = ev["state"]
        item["stateLabel"] = ev["stateLabel"]
        if ev["state"] == "matched":
            matched.append(item)
        elif ev["state"] == "overheated":
            overheated.append(item)
        else:
            downtrend.append(item)

        mk = item.get("market")
        dd = ev["techDate"]
        if dd:
            (kr_dates if mk == "KR" else us_dates).append(dd)

    # ── 3) 3순위 · 기술만 충족(techOnly): 밸류 미통과/미산출 + 일봉 기술 조건 충족 ──
    valmap = {}
    for sv in val.get("stocks") or []:
        vk = sv.get("code") or sv.get("ticker")
        if vk:
            valmap[vk] = sv
    dcfmap = {}
    for u in (val.get("dcf") or {}).get("universe") or []:
        if u.get("ticker"):
            dcfmap[u.get("ticker")] = u

    tech_only = []
    for key, s in tech.items():
        if key in cands:
            continue  # 이미 밸류 충족(matched·waiting)으로 분류된 종목
        ev = eval_stock(s)
        if not ev or not (ev["sigMA"] and ev["sigMACD"] and ev["notOverheated"]):
            continue
        sv = valmap.get(key)
        sr = srim_of(sv) if sv else None
        dc = dcf_any_of(dcfmap.get(key)) if key in dcfmap else None
        vbits, vmax = [], None
        if sr and sr.get("gapPct") is not None:
            vbits.append("S-RIM %+.1f%%" % sr["gapPct"] + ("(weak)" if sr["weak"] else ""))
            vmax = sr["gapPct"]
        elif dc and dc.get("gapBasePct") is not None:
            vbits.append("FCF DCF %s (%+.1f%%)" % (dc["statusShort"], dc["gapBasePct"])
                         + (" · " + dc["caution"] if dc.get("caution") else ""))
            vmax = dc["gapBasePct"]
        val_label = " · ".join(vbits) if vbits else "밸류 미산출"
        mk = s.get("mk")
        fl, flow_label, flow_label20 = flow_of(s.get("flow"))
        chart_d = (((s.get("chart") or {}).get("d") or {}).get("c") or [])
        chg = None
        if len(chart_d) >= 2 and chart_d[-2]:
            chg = rnd((chart_d[-1] / chart_d[-2] - 1) * 100.0, 2)
        item = {
            "key": key,
            "ticker": key,
            "code": key,
            "name": s.get("name") or key,
            "shortName": s.get("name") or key,
            "market": mk,
            "mk": mk,
            "currency": s.get("cur"),
            "price": rnd((ev.get("tech") or {}).get("close"), 2),
            "changePct": chg,
            "value": {"srim": sr, "dcf": dc},
            "valLabel": val_label,
            "valueGapPct": rnd(vmax, 2) if vmax is not None else None,
            "signals": ev["signals"],
            "signalTags": ev["signalTags"],
            "signalScore": ev["signalScore"],
            "bottomReversal": ev["bottomReversal"],
            "bottomReversalWhy": ev["bottomReversalWhy"],
            "mtfHeat": ev["mtfHeat"],
            "heatTfs": ev["heatTfs"],
            "mtfSummary": ev["mtfSummary"],
            "flow": fl,
            "flowLabel": flow_label,
            "flowLabel20": flow_label20,
            "techDate": ev["techDate"],
            "tech": ev["tech"],
            "techLabel": ev["techLabel"],
            "state": "techOnly",
            "stateLabel": "기술만 충족 (참고용)",
        }
        tech_only.append(item)

    # bottomReversal(월·주) 우선 → signalScore 내림차순 (동점은 technical-mtf.json 순서 유지)
    tech_only.sort(key=lambda x: (0 if x.get("bottomReversal") else 1, -(x.get("signalScore") or 0)))
    tech_only_kr = [x for x in tech_only if x.get("mk") == "KR"][:10]
    tech_only_us = [x for x in tech_only if x.get("mk") == "US"][:10]

    def mode_date(dates):
        if not dates:
            return None
        return max(set(dates), key=lambda x: (dates.count(x), x))

    kr_date = mode_date(kr_dates)
    us_date = mode_date(us_dates)

    # matched: 과열 전(월·주·일 모두 RSI<70·K<80) 우선 → signalScore 높은 순 → 밸류 괴리 큰 순
    matched.sort(key=lambda x: (1 if x.get("mtfHeat") else 0, -(x.get("signalScore") or 0), -(x.get("valueGapPct") or -999)))
    overheated.sort(key=lambda x: (0 if x.get("bottomReversal") else 1, -(x.get("signalScore") or 0), -(x.get("valueGapPct") or -999)))
    downtrend.sort(key=lambda x: (0 if x.get("bottomReversal") else 1, -(x.get("signalScore") or 0), -(x.get("valueGapPct") or -999)))
    waiting = overheated + downtrend

    now = dt.datetime.now(KST).replace(microsecond=0)
    out = {
        "generatedAt": now.isoformat(),
        "valAsOf": val.get("asOfDate"),
        "valGeneratedAt": val.get("generatedAt"),
        "techGeneratedAt": tech_doc.get("generatedAt"),
        "techAsOf": tech_doc.get("asOfDate"),
        "krTechDate": kr_date,
        "usTechDate": us_date,
        "rule": RULE,
        "counts": {
            "valueQualified": len(cands),
            "matched": len(matched),
            "waiting": len(waiting),
            "overheated": len(overheated),
            "downtrend": len(downtrend),
            "bottomReversal": sum(1 for x in waiting if x.get("bottomReversal")),
            "matchedBottomReversal": sum(1 for x in matched if x.get("bottomReversal")),
            "techOnly": len(tech_only),
            "techOnlyBottomReversal": sum(1 for x in tech_only if x.get("bottomReversal")),
            "techOnlyKr": len(tech_only_kr),
            "techOnlyUs": len(tech_only_us),
            "techOnlyKrTotal": sum(1 for x in tech_only if x.get("mk") == "KR"),
            "techOnlyUsTotal": sum(1 for x in tech_only if x.get("mk") == "US"),
        },
        "matched": matched,
        "waiting": waiting,
        "techOnly": tech_only,
        "techOnlyKr": tech_only_kr,
        "techOnlyUs": tech_only_us,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    return out


if __name__ == "__main__":
    res = build()
    c = res["counts"]
    print("wrote", OUT_PATH)
    print("counts", json.dumps(c, ensure_ascii=False))
    print("krTechDate", res["krTechDate"], "usTechDate", res["usTechDate"], "valAsOf", res["valAsOf"])
    print("matched:")
    for x in res["matched"]:
        print("  ", x["key"], x["name"], "| score", x.get("signalScore"), "|", x.get("signalTags"),
              "| heat", x.get("heatTfs"), "| BR", x.get("bottomReversal"), "|", x["valLabel"], "|", x["techLabel"], "|", x.get("flowLabel") or "")
    print("waiting:")
    for x in res["waiting"]:
        print("  ", x["key"], x["name"], "|", x["stateLabel"], "| score", x.get("signalScore"), "|", x.get("signalTags"),
              "| BR", x.get("bottomReversal"), x.get("bottomReversalWhy"), "|", x["valLabel"], "|", x["techLabel"])
    print("techOnly:", c.get("techOnly"), "(BR", c.get("techOnlyBottomReversal"), ") / KR", c.get("techOnlyKr"), "/ US", c.get("techOnlyUs"))
    for label, arr in (("한국", res["techOnlyKr"]), ("미국", res["techOnlyUs"])):
        print("  [%s 상위 %d]" % (label, len(arr)))
        for i, x in enumerate(arr, 1):
            print("   ", i, x["key"], x["name"], "| score", x.get("signalScore"), "| BR", x.get("bottomReversal"),
                  "|", x["valLabel"], "|", " · ".join((x.get("signalTags") or [])[:3]))
    rest = [x for x in res["techOnly"] if x["key"] not in {y["key"] for y in res["techOnlyKr"] + res["techOnlyUs"]}]
    print("  [나머지 %d]" % len(rest))
    for x in rest:
        print("   ", x["mk"], x["key"], x["name"], "| score", x.get("signalScore"), "| BR", x.get("bottomReversal"), "|", x["valLabel"])
