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

직전 봉 MACD 오실레이터는 technical-mtf.json의 chart.d.c(최근 90일 종가)로
EMA(12,26,9)를 다시 계산해 추정한다(현재 값은 tf.d.macd.osc 사용).
"""
import datetime as dt
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
DATA = os.path.join(LAB, "data")
VAL_PATH = os.path.join(DATA, "valuation.json")
TECH_PATH = os.path.join(DATA, "technical-mtf.json")
OUT_PATH = os.path.join(DATA, "vt-signals.json")

KST = dt.timezone(dt.timedelta(hours=9))
W = 0.8

RULE = {
    "title": "밸류에이션 + 기술평가 교차 추천",
    "short": "밸류: S-RIM w=0.8 저평가(Gap>0, weak 제외) 또는 FCF DCF 안전마진 통과 · 기술(일봉): ① 종가 ≥ 20·60일선 ② MACD > 0 또는 상향 ③ RSI<70 & Stoch K<80 → ①②③ 충족",
    "value": "밸류 충족: S-RIM w=0.8 저평가(Gap>0, weak 제외) 또는 FCF DCF 안전마진 통과(Base 100% 이하)",
    "weak": "S-RIM weak 제외: B0/주가 12% 미만 · ROE 60% 초과 · ROE 0 이하",
    "tech": "기술 충족(일봉): ① 종가 ≥ 20일선 또는 60일선 ② MACD 오실레이터 > 0 또는 직전 봉 대비 상향 ③ 과열 전(RSI<70 & Stoch K<80) — ①·② 모두 충족하고 ③이면 동시 충족",
    "waiting": "밸류만 충족: 과열(RSI≥70 또는 Stoch K≥80)이면 '과열 · 눌림 대기', 그 외 미충족은 '추세 전환 대기'",
    "note": "주봉·월봉 추세와 수급(한국 외국인·기관 5/20일)은 참고 표시이며 판정에는 일봉만 사용합니다.",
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


DCF_STATUS = {"worst": "Worst 이하", "m80": "80% 이하", "m90": "90% 이하", "m100": "100% 이하"}


def dcf_of(u):
    d = u.get("dcf") or {}
    q = d.get("qualify") or {}
    if not d.get("applicable") or not q.get("base"):
        return None
    code = d.get("statusCode")
    if code not in DCF_STATUS:
        code = "worst" if q.get("worst") else ("m80" if q.get("m80") else ("m90" if q.get("m90") else "m100"))
    return {
        "statusCode": code,
        "statusShort": DCF_STATUS[code],
        "statusTag": d.get("statusTag") or (DCF_STATUS[code] + " · 안전마진 통과"),
        "gapBasePct": rnd(d.get("gapBasePct"), 2),
        "fairBase": rnd(d.get("fairBase"), 2),
        "fairWorst": rnd(d.get("fairWorst"), 2),
        "margin90": rnd(d.get("margin90"), 2),
        "margin80": rnd(d.get("margin80"), 2),
    }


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
            vbits.append("FCF DCF %s (%+.1f%%)" % (dc["statusShort"], dc["gapBasePct"]))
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
            downtrend.append(item)
            continue

        tf = s["tf"]
        d = tf.get("d") or {}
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

        fl, flow_label, flow_label20 = flow_of(s.get("flow"))
        item["flow"] = fl
        item["flowLabel"] = flow_label
        item["flowLabel20"] = flow_label20
        item["techDate"] = d.get("d")
        item["tech"] = {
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
        item["techLabel"] = tech_label
        item["state"] = state
        item["stateLabel"] = state_label
        if state == "matched":
            matched.append(item)
        elif state == "overheated":
            overheated.append(item)
        else:
            downtrend.append(item)

        mk = item.get("market")
        dd = d.get("d")
        if dd:
            (kr_dates if mk == "KR" else us_dates).append(dd)

    def mode_date(dates):
        if not dates:
            return None
        return max(set(dates), key=lambda x: (dates.count(x), x))

    kr_date = mode_date(kr_dates)
    us_date = mode_date(us_dates)

    matched.sort(key=lambda x: -(x.get("valueGapPct") or -999))
    overheated.sort(key=lambda x: -(x.get("valueGapPct") or -999))
    downtrend.sort(key=lambda x: -(x.get("valueGapPct") or -999))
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
        },
        "matched": matched,
        "waiting": waiting,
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
        print("  ", x["key"], x["name"], "|", x["valLabel"], "|", x["techLabel"], "|", x.get("flowLabel") or "")
    print("waiting:")
    for x in res["waiting"]:
        print("  ", x["key"], x["name"], "|", x["stateLabel"], "|", x["valLabel"], "|", x["techLabel"])
