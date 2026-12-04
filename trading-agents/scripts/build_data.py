#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TradingAgents assets/data.js 빌더

입력
  assets/universe.json                 — scripts/fetch_universe.py 산출물(154종목 실측)
  ../stock-lab/index.html              — Moat & Value 6종목 모닝스타 공정가치·해자 등급
  ../valuation-lab/data/valuation.json — Ke·S-RIM 생성 시각
출력
  assets/data.js                       — window.TA_DATA

  python3 scripts/build_data.py
"""

import datetime as dt
import json
import os
import re
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
REPO = os.path.dirname(APP)
UNI = os.path.join(APP, "assets", "universe.json")
STOCKLAB = os.path.join(REPO, "stock-lab", "index.html")
VAL = os.path.join(REPO, "valuation-lab", "data", "valuation.json")
OUT = os.path.join(APP, "assets", "data.js")

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"


# ---------------------------------------------------------------- 포맷
def mcap_text(market, v):
    if not v:
        return None
    if market == "KR":
        jo = v / 1e12
        if jo >= 1:
            eok = (v % 1e12) / 1e8
            return f"{jo:,.0f}조 {eok:,.0f}억".replace("조 0억", "조")
        return f"{v/1e8:,.0f}억"
    if v >= 1e12:
        return f"{v/1e12:.2f}조 달러"
    return f"{v/1e8:,.0f}억 달러"


def price_fmt(market, v):
    if v is None:
        return None
    return f"{v:,.0f}원" if market == "KR" else f"${v :,.2f}".replace(" ", "")


def pbr_val(v):
    """PBR 표시값. 0·0.01배 미만·음수(자본잠식, 데이터 오류)는 배수로 읽을 수 없어 미산출(None)."""
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return v if v >= 0.01 else None


MOAT_KO = {"None": "없음(No Moat)", "Wide": "Wide", "Narrow": "Narrow"}


def moat_text(v):
    return MOAT_KO.get(v, v) if v else v


# ---------------------------------------------------------------- 큐레이션
THEME = {
    # KR
    "005930": "메모리·HBM", "000660": "메모리·HBM", "402340": "지주·반도체", "009150": "부품·MLCC",
    "373220": "배터리", "207940": "바이오 CDMO", "005380": "자동차", "032830": "보험",
    "105560": "은행", "028260": "지주·건설", "068270": "바이오시밀러", "034730": "지주·반도체",
    "055550": "은행", "000270": "자동차", "006400": "배터리", "012450": "방산·우주",
    "034020": "원전·발전설비", "086790": "은행", "012330": "자동차부품", "329180": "조선",
    "035420": "플랫폼·AI", "066570": "가전·전장", "000810": "보험", "010120": "전력기기·전력망",
    "316140": "은행", "298040": "전력기기", "011200": "해운", "138040": "금융지주",
    "005490": "철강·소재", "267260": "전력기기", "018260": "IT서비스", "010130": "비철금속",
    "042700": "첨단 패키징·HBM", "009540": "조선", "033780": "담배", "015760": "전력·유틸리티",
    "003670": "양극재", "096770": "정유·배터리", "051910": "화학·배터리", "042660": "조선",
    "086280": "물류", "017670": "통신", "180640": "지주", "024110": "은행",
    "003550": "지주", "006800": "증권", "010140": "조선", "035720": "플랫폼",
    "028050": "건설·엔지니어링", "196170": "바이오·ADC", "403870": "첨단 패키징",
    # US
    "AAPL": "플랫폼·디바이스", "NVDA": "AI 가속기", "GOOGL": "플랫폼·AI", "MSFT": "클라우드·AI",
    "AMZN": "클라우드·커머스", "SPCX": "우주·발사체", "TSLA": "피지컬 AI·로보택시",
    "META": "광고·AI", "AVGO": "AI ASIC", "ANT": "AI 모델", "LLY": "비만·GLP-1",
    "BRK.B": "지주·보험", "WMT": "리테일", "JPM": "은행", "MU": "메모리·HBM",
    "V": "결제 네트워크", "AMD": "AI 가속기", "XOM": "석유·가스", "JNJ": "제약",
    "MA": "결제 네트워크", "ABBV": "제약", "COST": "리테일", "PLTR": "AI 소프트웨어",
    "CVX": "석유·가스", "KO": "음료", "PG": "생활용품", "CSCO": "네트워크 장비",
    "HD": "리테일", "MRK": "제약", "GE": "항공엔진", "BAC": "은행", "PANW": "보안 소프트웨어",
    "ORCL": "클라우드·DB", "INTC": "반도체", "PM": "담배", "RTX": "방산",
    "MS": "증권", "CAT": "산업기계", "AMAT": "반도체 장비", "AMGN": "바이오",
    "TMO": "생명과학 장비", "TXN": "아날로그 반도체", "ANET": "네트워크 장비",
    "LRCX": "반도체 장비", "CRWD": "보안 소프트웨어", "WFC": "은행", "GS": "증권",
    "IBM": "IT서비스·AI", "DELL": "서버·AI 인프라", "DIS": "미디어", "GILD": "바이오",
    "AXP": "카드", "APH": "커넥터", "VZ": "통신", "C": "은행", "MCD": "외식",
    "PEP": "음료", "KLAC": "반도체 장비", "TMUS": "통신", "ABT": "의료기기",
    "WMB": "가스 인프라", "NEE": "유틸리티", "BLK": "자산운용", "UNP": "철도",
    "WELL": "리츠", "QCOM": "모바일 반도체", "DE": "농기계", "ADI": "아날로그 반도체",
    "COP": "석유·가스", "PFE": "제약", "DHR": "생명과학 장비", "SCHW": "증권",
    "CRM": "SaaS", "T": "통신", "TJX": "리테일", "ISRG": "수술 로봇", "CB": "보험",
    "LMT": "방산", "APP": "광고 테크", "BA": "항공기", "VRTX": "바이오", "SPGI": "데이터·지수",
    "MRVL": "커스텀 실리콘", "UBER": "모빌리티", "VRT": "전력·냉각", "RKLB": "우주·발사체",
    "TSM": "파운드리", "SNDK": "낸드 메모리", "CME": "파생상품 거래소", "NET": "엣지 클라우드",
    "WDC": "HDD·스토리지", "PH": "산업부품", "SYK": "의료기기", "MCK": "의약품 유통",
    "PLD": "리츠",
}

BRIEF = {
    "005930": "HBM 점유 32%로 추격, PER 6.5배. 모닝스타 해자 등급은 없음(No Moat) — 범용 비중과 사이클성이 이유입니다.",
    "000660": "HBM 최대 공급사. 2026E ROE 100%는 사이클 정점값 — 이익이 꺾이면 배수가 급히 오릅니다.",
    "402340": "SK하이닉스 지분을 직접 보유한 투자회사. NAV 할인과 주주환원이 핵심 변수.",
    "005380": "PBR 0.6배대. 52주 고점 대비 크게 낮지만 200일선 아래 역배열이 이어집니다.",
    "000270": "자동차 4종 중 ROE가 가장 높습니다. 환율·관세 민감.",
    "012450": "K-방산 수출 사이클. 수주잔고가 실적을 2~3년 앞서 당깁니다.",
    "034020": "원전 주기기·가스터빈. PER 160배대 — 이익 대비 부담이 큽니다.",
    "267260": "변압기·전력기기. AI 데이터센터 전력 수요의 최전선, 변동성이 큽니다.",
    "010120": "전력망·자동화. 전력기기 3종이 함께 움직입니다.",
    "196170": "ADC(항체-약물 접합) 원천기술 수출. 코스닥 시총 1위.",
    "042700": "HBM 적층용 TC본더 공급사. PER 90배대 — 성장을 크게 선반영.",
    "034730": "SK하이닉스 지분가치와 SK온 부담을 함께 안은 지주사.",
    "032830": "PBR 0.35배. 보험 본업 ROE는 낮지만 보유 지분가치가 변수.",
    "005490": "PBR 0.36배. 철강 사이클 저점, 리튬·이차전지 소재 옵션 보유.",
    "NVDA": "CUDA 생태계 + 세대별 GPU 성능 우위. Wide 등급.",
    "AVGO": "커스텀 ASIC + 인프라 소프트웨어(VMware). Wide 등급 5★.",
    "GOOGL": "검색·YouTube·Cloud. Wide 5★, 불확실성 Medium(6종목 중 가장 낮음).",
    "META": "35억 MAU 양면 네트워크. Wide 4★.",
    "TSM": "파운드리 점유 70%. Wide 5★, 대만 ADR이라 재무는 TWD 기준입니다.",
    "MU": "HBM·D램 슈퍼사이클의 중심. 2027E EPS 컨센서스가 주가를 앞서갑니다.",
    "AAPL": "현금창출력은 최상위지만 자사주 매입으로 장부자본이 얇아 PBR·S-RIM이 왜곡됩니다.",
    "MSFT": "Azure + Copilot. AI 설비투자(capex)가 마진의 변수.",
    "AMZN": "AWS 리테일·클라우드 복합. 마진 개선과 capex가 맞물립니다.",
    "TSLA": "전기차 + 로보틱스·자율주행 옵션. 밸류에이션은 실적이 아니라 옵션 가치.",
    "PLTR": "정부·산업 AI 소프트웨어. 고밸류 + 모멘텀 유지.",
    "SPCX": "스타링크·발사체. 상장 초기로 200일선·1년 수익률이 아직 없습니다.",
    "ANT": "AI 모델 기업. 상장 2주 차로 일봉 이력이 짧아 기술지표가 비어 있습니다.",
    "LLY": "GLP-1 비만약. 2026E ROE 85% — 이익 성장이 밸류에이션을 정당화하는지가 관건.",
    "BRK.B": "보험·철도·에너지 복합. BPS 산출이 왜곡돼 PBR은 미산출로 두었고, 현금성 자산이 두껍습니다.",
    "JPM": "미국 최대 은행. ROE 17%대, 금리·신용 사이클에 민감.",
    "WMT": "리테일 방어주. PER 45배는 역사적 상단입니다.",
    "VRT": "AI 데이터센터 전력·냉각 인프라. 52주 고점 대비 조정.",
    "RKLB": "소형 발사체·위성. 성장 대비 적자, 변동성이 큽니다.",
    "HPSP": "고압 수소 어닐링 장비. PER 40배대.",
    "403870": "고압 수소 어닐링 장비. PER 40배대.",
}

NOTE = {
    "005930": "모닝스타 공정가치 31만 원(4★) vs S-RIM 20.3만 원 — 가정 차이가 큽니다.",
    "000660": "RSI 59 · 200일선 -9%. 실적은 좋고 주가는 조정 중인 구간입니다.",
    "402340": "ROE 100%는 지분법 이익에 따른 왜곡 — S-RIM 신뢰도가 낮습니다.",
    "267260": "변압기 3종 동반 급등 이력 — 추격 구간 판단이 어렵습니다.",
    "042700": "외인 지분 7.8% — 수급이 얇아 급등락이 큽니다.",
    "MU": "목표주가 컨센서스 $1,500(45명) vs 현재 $761 — 12/17 실적이 1차 관문.",
    "AAPL": "장부자본 왜곡으로 S-RIM·PBR은 참고하지 마세요.",
    "TSM": "대만 ADR — PBR·S-RIM 없음(재무 통화 TWD).",
    "ANT": "상장 2주 차 — 일봉 10개로 MA200·1년 수익률이 없습니다.",
    "SPCX": "상장 6개월 — 200일선·1년 수익률 없음.",
    "V": "결제 네트워크 — 경기 민감도는 낮지만 규제 리스크가 있습니다.",
    "INTC": "후행 EPS 마이너스(적자) — PER 대신 선행 PER 35배로 봅니다.",
}

SECTOR_KO = {
    "Technology": "기술", "Financial Services": "금융", "Financial": "금융", "Healthcare": "헬스케어",
    "Health Care": "헬스케어", "Consumer Cyclical": "경기소비재", "Consumer Discretionary": "경기소비재",
    "Consumer Defensive": "필수소비재", "Communication Services": "커뮤니케이션",
    "Industrials": "산업재", "Energy": "에너지", "Utilities": "유틸리티", "Real Estate": "부동산",
    "Basic Materials": "소재", "": "—",
}

MOAT_KEYS = ["NVDA", "AVGO", "GOOGL", "META", "TSM", "005930"]
GROWTH_KEYS = ["042700", "403870", "267260", "010120", "034020", "VRT", "RKLB", "TSLA", "PLTR"]


# ---------------------------------------------------------------- 모닝스타
def parse_moat():
    try:
        h = open(STOCKLAB, encoding="utf-8").read()
    except Exception:
        return {}
    out = {}
    for key in MOAT_KEYS:
        m = re.search(r'id:\s*"' + re.escape(key) + r'"', h)
        if not m:
            continue
        seg = h[m.start():m.start() + 12000]
        mm = re.search(r"ms:\s*\{(.*?)\}\s*,", seg, re.S)
        if not mm:
            continue
        body = mm.group(1)
        def g(field, kind="str"):
            r = re.search(field + r":\s*\"([^\"]*)\"", body)
            if r:
                return r.group(1)
            r = re.search(field + r":\s*(-?[\d.]+)", body)
            return float(r.group(1)) if r else None
        fv_raw = g("fv") or ""
        fv = float(re.sub(r"[^\d.]", "", fv_raw)) if re.search(r"\d", fv_raw) else None
        out[key] = {
            "stars": g("stars"), "fv": fv, "fvText": fv_raw, "disc": g("disc"),
            "moat": moat_text(g("moat")), "unc": g("unc"), "date": g("date"),
            "note": (g("note") or "").replace("해자 등급 None", "해자 등급 없음(No Moat)") or None,
        }
    return out


# ---------------------------------------------------------------- 거시
def fetch_live():
    live = {}
    def jget(url, hdr=None):
        req = urllib.request.Request(url, headers=hdr or {"User-Agent": UA})
        return json.load(urllib.request.urlopen(req, timeout=30))
    try:
        for code, key in (("KOSPI", "kospi"), ("KOSDAQ", "kosdaq")):
            d = jget(f"https://m.stock.naver.com/api/index/{code}/basic")
            live[key] = {"v": d.get("closePrice"), "c": d.get("fluctuationsRatio"),
                         "at": d.get("localTradedAt")}
    except Exception as e:  # noqa: BLE001
        print("  나스닥/네이버 지수 실패:", e)
    for sym, key in (("%5EGSPC", "spx"), ("%5EIXIC", "ixic"), ("%5EDJI", "dji"), ("%5ESOX", "sox"),
                     ("%5EVIX", "vix"), ("%5ETNX", "ust10"), ("%5ETYX", "ust30"), ("%5EFVX", "ust5"),
                     ("%5EIRX", "ust2"), ("KRW%3DX", "usdkrw"), ("CL%3DF", "wti")):
        try:
            m = jget(f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?interval=1d&range=2d")["chart"]["result"][0]["meta"]
            live[key] = {"v": m.get("regularMarketPrice"), "c": m.get("regularMarketChangePercent"),
                         "at": m.get("regularMarketTime")}
        except Exception as e:  # noqa: BLE001
            print(f"  {key} 실패:", e)
    return live


def macro_rows(live):
    k = live.get("kospi") or {}
    kq = live.get("kosdaq") or {}
    spx = live.get("spx") or {}
    ixic = live.get("ixic") or {}
    dji = live.get("dji") or {}
    sox = live.get("sox") or {}
    vix = live.get("vix") or {}
    ust10 = live.get("ust10") or {}
    ust30 = live.get("ust30") or {}
    ust2 = live.get("ust2") or {}
    fx = live.get("usdkrw") or {}
    wti = live.get("wti") or {}

    def pct(v, d=2):
        if v is None:
            return ""
        try:
            v = float(str(v).replace(",", "").replace("%", ""))
        except ValueError:
            return str(v)
        return f"{v:+.{d}f}%"

    KST = dt.timezone(dt.timedelta(hours=9))

    def hm(v):
        """시각 표기 — 네이버 localTradedAt(ISO) 또는 야후 epoch → '12/4 12:38' (KST)."""
        try:
            d = dt.datetime.fromtimestamp(int(v), KST) if str(v).isdigit() else dt.datetime.fromisoformat(str(v))
            return f"{d.month}/{d.day} {d.hour:02d}:{d.minute:02d}"
        except (TypeError, ValueError):
            return dt.datetime.now(KST).strftime("%-m/%-d %H:%M")

    rows = []
    if k.get("v"):
        rows.append({"k": "코스피", "v": k["v"], "c": pct(k.get("c")),
                     "n": f"{hm(k.get('at'))} 장중 · 전일 5,518.27(+3.17%) 6거래일 연속 상승 마감"})
    if kq.get("v"):
        rows.append({"k": "코스닥", "v": kq["v"], "c": pct(kq.get("c")), "n": f"{hm(kq.get('at'))} 장중"})
    if spx.get("v"):
        rows.append({"k": "S&P 500", "v": f"{spx['v']:,.2f}", "c": pct(spx.get("c")), "n": f"12/3 종가 · SOX {sox.get('v', 0):,.1f} ({pct(sox.get('c'))})"})
    if ixic.get("v"):
        rows.append({"k": "나스닥", "v": f"{ixic['v']:,.2f}", "c": pct(ixic.get("c")), "n": "12/3 종가"})
    if dji.get("v"):
        rows.append({"k": "다우", "v": f"{dji['v']:,.2f}", "c": pct(dji.get("c")), "n": "12/3 종가"})
    if fx.get("v"):
        rows.append({"k": "원/달러", "v": f"{fx['v']:,.1f}원", "c": "", "n": f"{hm(fx.get('at'))} · 12/3 종가 1,321.3원"})
    if ust10.get("v"):
        rows.append({"k": "미 10년", "v": f"{ust10['v']:.3f}%", "c": "",
                     "n": f"5년 {live.get('ust5', {}).get('v', 0):.3f}% · 30년 {ust30.get('v', 0):.3f}% (12/4 06:00 KST)"})
    rows.append({"k": "한 10년", "v": "3.956%", "c": "", "n": "3년 3.766% · 12/3 금투협 최종호가 · 커브 스티프닝"})
    rows.append({"k": "기준금리", "v": "한 3.25% / 미 3.75~4.00%", "c": "", "n": "12/9 FOMC 25bp 인상 확률 92.9%(CME)"})
    if vix.get("v"):
        rows.append({"k": "VIX", "v": f"{vix['v']:.2f}", "c": pct(vix.get("c")), "n": "12/3 18.39 · 11/20 40에서 진정"})
    rows.append({"k": "CNN F&G", "v": "47", "c": "중립", "n": "12/3 4:11 PM ET · 전일 32(공포) · 1개월 전 24"})
    if wti.get("v"):
        rows.append({"k": "WTI", "v": f"{wti['v']:.2f}달러", "c": pct(wti.get("c")), "n": "12/4 장중"})
    return rows


# ---------------------------------------------------------------- 조립
def main():
    uni = json.load(open(UNI, encoding="utf-8"))
    val = json.load(open(VAL, encoding="utf-8"))
    moat = parse_moat()
    live = fetch_live()

    stocks = []
    for s in uni["stocks"]:
        market = s["market"]
        v = {
            "per": s.get("per"), "cnsPer": s.get("cnsPer"), "fpe": s.get("fpe"),
            "pbr": pbr_val(s.get("pbr")), "eps": s.get("eps"), "cnsEps": s.get("cnsEps"),
            "feps": s.get("feps"), "roe": s.get("roe"), "roeLabel": s.get("roeLabel"),
            "roeNA": s.get("roeNA"),
            "div": s.get("div"), "foreign": s.get("foreign"),
            "mcap": mcap_text(market, s.get("marketCap")),
            "target": s.get("target"), "rec": s.get("recMean") if s.get("recMean") is not None else s.get("rec"),
            "analysts": s.get("analysts"),
        }
        if s.get("perNeg"):
            v["perNeg"] = True
        tech = {k: (s.get("tech") or {}).get(k) for k in
                ("ma50", "ma200", "rsi", "hi52", "lo52", "ret1m", "ret3m", "ret52", "volToday", "volAvg20")}
        if s.get("tech"):
            tech["bars"] = s["tech"].get("bars")
        cat = []
        if s["key"] in MOAT_KEYS:
            cat.append("moat")
        if s["key"] in GROWTH_KEYS:
            cat.append("growth")
        o = {
            "key": s["key"], "market": market, "ticker": s["ticker"],
            "name": s["name"] if market == "KR" else (s.get("nameEn") or s["name"]),
            "ko": s["name"] if market == "US" else s["name"],
            "en": s.get("nameEn") or s.get("name"),
            "price": s.get("price"), "chg": s.get("chg"), "cur": s.get("cur"),
            "rank": s.get("rank"), "extra": bool(s.get("extra")),
            "theme": THEME.get(s["key"]) or SECTOR_KO.get(s.get("sector") or "", "—"),
            "brief": BRIEF.get(s["key"]),
            "note": NOTE.get(s["key"]),
            "val": v, "tech": tech,
            "srim": s.get("srim"),
            "cat": cat,
        }
        if s.get("ms"):
            o["ms"] = s["ms"]
        if s["key"] in moat:
            o["ms"] = moat[s["key"]]
        stocks.append(o)

    # 한국어 이름 보정(영문 법인명 대신 통용 한글명이 있으면)
    KO_NAME = {
        "AAPL": "애플", "NVDA": "엔비디아", "GOOGL": "알파벳", "MSFT": "마이크로소프트",
        "AMZN": "아마존", "TSLA": "테슬라", "META": "메타 플랫폼스", "AVGO": "브로드컴",
        "LLY": "일라이 릴리", "BRK.B": "버크셔해서웨이", "WMT": "월마트", "JPM": "JP모건",
        "MU": "마이크론", "V": "비자", "AMD": "AMD", "XOM": "엑슨모빌", "JNJ": "존슨앤드존슨",
        "MA": "마스터카드", "ABBV": "애브비", "COST": "코스트코", "PLTR": "팔란티어",
        "CVX": "쉐브론", "KO": "코카콜라", "PG": "P&G", "CSCO": "시스코", "HD": "홈디포",
        "MRK": "머크", "GE": "GE에어로스페이스", "BAC": "뱅크오브아메리카", "PANW": "팔로알토",
        "ORCL": "오라클", "INTC": "인텔", "PM": "필립모리스", "RTX": "RTX", "MS": "모건스탠리",
        "CAT": "캐터필러", "AMAT": "어플라이드머티리얼즈", "AMGN": "암젠", "TMO": "써모피셔",
        "TXN": "텍사스인스트루먼트", "ANET": "아리스타", "LRCX": "램리서치", "CRWD": "크라우드스트라이크",
        "WFC": "웰스파고", "GS": "골드만삭스", "IBM": "IBM", "DELL": "델", "DIS": "월트디즈니",
        "GILD": "길리어드", "AXP": "아메리칸익스프레스", "APH": "암페놀", "VZ": "버라이즌",
        "C": "씨티그룹", "MCD": "맥도날드", "PEP": "펩시코", "KLAC": "KLA", "TMUS": "T-모바일",
        "ABT": "애보트", "WMB": "윌리엄스", "NEE": "넥스트에라", "BLK": "블랙록", "UNP": "유니온퍼시픽",
        "WELL": "웰타워", "QCOM": "퀄컴", "DE": "디어", "ADI": "아나로그디바이스", "COP": "코노코필립스",
        "PFE": "화이자", "DHR": "다나허", "SCHW": "찰스슈왑", "CRM": "세일즈포스", "T": "AT&T",
        "TJX": "TJX", "ISRG": "인튜이티브서지컬", "CB": "처브", "LMT": "록히드마틴",
        "APP": "앱러빈", "BA": "보잉", "VRTX": "버텍스", "SPGI": "S&P글로벌", "MRVL": "마벨",
        "UBER": "우버", "TSM": "TSMC", "VRT": "버티브", "RKLB": "로켓랩", "SPCX": "스페이스X",
        "ANT": "앤트로픽", "SNDK": "샌디스크", "CME": "CME그룹", "NET": "클라우드플레어",
        "WDC": "웨스턴디지털", "PH": "파커하니핀", "SYK": "스트라이커", "MCK": "맥케슨",
        "PLD": "프로로지스",
    }
    for o in stocks:
        if o["market"] == "US" and o["key"] in KO_NAME:
            o["ko"] = KO_NAME[o["key"]]

    # 풀 — S-RIM 저평가는 데이터에서 매번 계산(약한 신뢰 종목 제외)
    gap = []
    for o in stocks:
        s = o.get("srim")
        if not s or not s.get("fair") or not o.get("price") or s.get("weak"):
            continue
        s["gap"] = (s["fair"] - o["price"]) / o["price"] * 100
        gap.append(o)
    gap.sort(key=lambda o: -o["srim"]["gap"])
    srim_pool = [o["key"] for o in gap[:12]]

    pools = {"srim": srim_pool, "moat": MOAT_KEYS, "growth": GROWTH_KEYS}

    # 별칭 — 앱에서 초성·부분일치도 함께 처리
    uni_alias = {}
    for o in stocks:
        for a in (o["key"], o["ticker"], o["name"], o.get("ko"), o.get("en")):
            if not a:
                continue
            uni_alias[str(a).lower()] = o["key"]
    uni_alias.update({
        "삼전": "005930", "samsung": "005930", "samsung electronics": "005930",
        "하이닉스": "000660", "sk하이닉스": "000660", "hynix": "000660",
        "구글": "GOOGL", "google": "GOOGL", "알파벳": "GOOGL", "alphabet": "GOOGL",
        "페이스북": "META", "facebook": "META", "메타": "META",
        "마이크론": "MU", "micron": "MU", "micron technology": "MU",
        "tsmc": "TSM", "대만반도체": "TSM",
        "테슬라": "TSLA", "tesla": "TSLA", "엔비디아": "NVDA", "nvidia": "NVDA",
        "애플": "AAPL", "apple": "AAPL", "마소": "MSFT", "microsoft": "MSFT",
        "아마존": "AMZN", "amazon": "AMZN", "브로드컴": "AVGO", "broadcom": "AVGO",
        "팔란티어": "PLTR", "palantir": "PLTR", "버티브": "VRT", "vertiv": "VRT",
        "로켓랩": "RKLB", "rocketlab": "RKLB", "rocket lab": "RKLB",
        "현대차": "005380", "기아": "000270", "네이버": "035420", "카카오": "035720",
        "lg엔솔": "373220", "엘지엔솔": "373220", "삼바": "207940", "한미반도체": "042700",
        "두산에너빌리티": "034020", "hd현대일렉트릭": "267260", "현대일렉트릭": "267260",
        "ls일렉트릭": "010120", "posco홀딩스": "005490", "포스코홀딩스": "005490",
        "알테오젠": "196170", "hpsp": "403870", "크래프톤": "259960",
    })

    payload = {
        "version": 2,
        "asOf": uni["asOf"],
        "rates": uni["rates"],
        "generatedAt": uni["generatedAt"],
        "builtAt": dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).isoformat(timespec="seconds"),
        "counts": {"kr": uni["counts"]["kr"], "us": uni["counts"]["us"],
                   "extra": uni["counts"]["extra"], "total": len(stocks)},
        "macro": macro_rows(live),
        "stocks": stocks,
        "pools": pools,
        "universe": uni_alias,
        "sources": uni.get("sources") or [],
    }
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* TradingAgents 데이터 — scripts/build_data.py 가 생성. 직접 고치지 말고 스크립트를 고치세요.\n"
                "   종목: 한국 시총 50 + 미국 시총 100 + α(기존 후보 참조) · 시세 기준: 한국 12/4 장중 / 미국 12/3 종가 */\n")
        f.write("window.TA_DATA = " + body + ";\n")
    print(f"· 저장 {OUT} ({os.path.getsize(OUT)/1024:.0f}KB) · 종목 {len(stocks)} · S-RIM 풀 {len(srim_pool)}")
    print("· S-RIM 풀:", ", ".join(srim_pool))
    print("· 모닝스타 매칭:", ", ".join(moat.keys()))


if __name__ == "__main__":
    main()
