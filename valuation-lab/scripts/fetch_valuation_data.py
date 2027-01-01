#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
S-RIM 밸류에이션 데이터 수집기 (valuation-lab)

수집 항목
  1) 할인율(Ke)
     - 한국 : KIS채권평가(kisrating.com) '등급별금리스프레드' 무보증회사채 BBB- 5년
     - 미국 : Yahoo Finance 10년물 국채금리(^TNX) + ERP 5.0%p
  2) 종목 : 한국 시총 상위 30(보통주 기준) + 미국 시총 상위 30
  3) 지수 : KOSPI, KOSDAQ, S&P500, NASDAQ100, SOX

출력: <app>/data/valuation.json

값은 모두 '실제 조회값'이며, 산출 근거를 함께 기록한다.
  - 한국 재무 : WISEfn(comp.wisereport.co.kr) 연결재무제표(지배주주지분) + 연간 컨센서스 ROE
  - 한국 시세 : 네이버 금융(m.stock.naver.com)
  - 미국 시세·시총 : Yahoo Finance (스크리너 시총 순위 + quoteSummary)
  - 미국 재무 : SEC XBRL (data.sec.gov companyconcept — 자기자본·순이익, User-Agent 정책 준수)
  - 미국 컨센서스 : Yahoo Finance earningsTrend(애널리스트 EPS 추정)
  - 미국 지수/금리 : Yahoo Finance

사용법:
  python3 fetch_valuation_data.py                 # 전체 수집 (캐시 사용)
  python3 fetch_valuation_data.py --no-cache      # 캐시 무시하고 새로 수집
  python3 fetch_valuation_data.py --out ../data/valuation.json
"""

import argparse
import concurrent.futures
import datetime as dt
import hashlib
import html
import http.cookiejar
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
APP_DIR = os.path.dirname(HERE)
DEFAULT_OUT = os.path.join(APP_DIR, "data", "valuation.json")

UA_DESKTOP = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
UA_MOBILE = "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

ERP_US = 5.0          # 미국 ERP 가정 (사용자 지정)
KR_TOP_N = 30
US_TOP_N = 30          # S-RIM 미국 유니버스
US_DCF_TOP_N = 50      # FCF DCF 미국 시총 TOP N

# ------------------------------------------------------------------ FCF DCF
# 2026-12-22 추가: S-RIM 옆 'FCF DCF (미국 시총 TOP 50 · AI 밸류체인)' 모델
#   - FCF = OCF − CapEx (SEC XBRL 10-K/20-F 연간 3개 회계연도)
#   - 정상화 FCF = 최근 3개 회계연도 FCF 평균 (AI CapEx 급증 왜곡 방지)
# 2026-12-24 업그레이드 (SBC 차감 · 50:30:20 가중평균):
#   - FCF = OCF − CapEx − SBC (주식보상비용, SEC XBRL ShareBasedCompensation 우선 ·
#     없으면 AllocatedShareBasedCompensationExpense · 미공시 0 가정 + notes 표기)
#   - 정상화 FCF = 최근 3개 회계연도 FCF 가중평균 50:30:20
#     (3개년 0.20×FY-2 + 0.30×FY-1 + 0.50×최신FY · 2개년 0.35/0.65 · 1개년 1.00)
#   - 시나리오 Best/Base/Worst + 안전마진 100%/90%/80%
#   - 할인율은 S-RIM과 동일한 US Ke(^TNX + ERP 5.0%p)
# 2026-12-25 G3 합의 규칙 ('미국주식 G3 합의', Keynes AI HQ — KR S-RIM은 변경 없음):
#   - FCFE 통일: 지분가치 = 현재가치(PV) − 비지배지분(NCI). 기존 'EV + 순현금(현금−총차입금)' 가감 제거
#     (OCF는 이자 차감 후이므로 순부채 가감은 이중 차감). 순현금은 '초과현금 참고' 배지로만 표시
#   - 5+5 둔화: 1~5년차 g 유지 → 6~10년차 g→tgr 선형 둔화 → 10년차 Terminal Value [FCF₁₀×(1+tgr) ÷ (Ke−tgr)]
#   - 영구성장률 tgr: Worst 2.0% / Base 2.5% / Best 3.0% (기본 2.5%)
#   - 성장률 g: 컨센서스 EPS 0y→+1y, 하한 없음(기존 3% 하한 삭제) · 상한 15% 캡 유지. g<0은 '역성장 이상치' 배지
#   - NCI: SEC XBRL companyfacts(us-gaap:MinorityInterest · ifrs-full:NoncontrollingInterests) 최신 instant 값 장부가 차감
#     3-상태: 최신값(>0) 차감 / 태그 부재·0은 0 / 2년 초과 스테일은 마지막 값 차감 + 'NCI 확인 필요' 배지
#   - 유지: FCF₀ = OCF − CapEx − SBC 3년 가중평균 50:30:20 · Ke = 미 10년물 + ERP 5.0%p
DCF_HORIZON_YEARS = 10
DCF_FADE_YEARS = 5                                                # 1~5년 g 유지 → 6~10년 g→tgr 선형 둔화 (5+5)
DCF_TERMINAL_GROWTH = {"worst": 2.0, "base": 2.5, "best": 3.0}   # 영구성장률(%) — G3 기본 2.5%
DCF_GROWTH_CAP = {"baseMin": None, "baseMax": 15.0, "spread": 3.0, "worstMin": None, "bestMax": 18.0}
DCF_MARGINS = {"m100": 1.0, "m90": 0.90, "m80": 0.80}
DCF_NCI_TAGS = [("us-gaap", "MinorityInterest"), ("ifrs-full", "NoncontrollingInterests")]
DCF_NCI_STALE_DAYS = 730          # 2년 초과 스테일 → 마지막 값 차감 + 'NCI 확인 필요' 배지
DCF_EXCESS_CASH_PCT = 5.0         # 순현금/시총 ≥ 5% → '초과현금 참고' 배지 (본 공식 미반영)
DCF_HIGH_DEBT_PCT = 30.0          # 순차입/시총 ≥ 30% → '부채 주의' 배지 (단독 판정 금지 안내)
# ExxonMobil 홀딩스 전환(2026) — 연간 현금흐름 이력은 전신 Exxon Mobil Corp(구 CIK)에서 가져온다.
SEC_HISTORY_CIK_FALLBACK = {"XOM": "0000034088"}

# AI 밸류체인 핵심 기업 (티커 → 테마). 시총 TOP 50 안과 밖을 모두 포함하며,
# TOP 50에 이미 있으면 'TOP50+AI' 이중 태그, 없으면 AI 전용 종목으로 편입한다.
AI_CHAIN_THEMES = {
    # —— 미국 시총 TOP 50 안에 있는 AI 밸류체인 핵심 ——
    "NVDA": "AI 가속기(GPU)",
    "AVGO": "AI ASIC·네트워킹",
    "AMD": "AI 가속기(GPU)",
    "MU": "AI 메모리(HBM)",
    "INTC": "AI 반도체·파운드리",
    "AMAT": "AI 반도체 장비",
    "LRCX": "AI 반도체 장비",
    "ANET": "AI 데이터센터 네트워킹",
    "MSFT": "AI 클라우드·빅테크",
    "GOOGL": "AI 클라우드·빅테크",
    "AMZN": "AI 클라우드·빅테크",
    "META": "AI 클라우드·빅테크",
    "AAPL": "온디바이스 AI·빅테크",
    "ORCL": "AI 클라우드 인프라",
    "PLTR": "AI 소프트웨어",
    "PANW": "AI 보안",
    "CRWD": "AI 보안",
    # —— 시총 TOP 50 밖 AI 밸류체인 추가 (14곳) ——
    "ARM": "AI CPU IP",
    "MRVL": "AI 커스텀 실리콘·광네트워킹",
    "QCOM": "온디바이스 AI",
    "SNPS": "AI 칩 설계 EDA·IP",
    "CDNS": "AI 칩 설계 EDA",
    "KLAC": "AI 반도체 장비(계측)",
    "VRT": "AI 데이터센터 전력·냉각",
    "CEG": "AI 데이터센터 전력(원전)",
    "VST": "AI 데이터센터 전력",
    "GEV": "AI 전력(가스터빈·전력망)",
    "ETN": "AI 전력 관리·전기장비",
    "NOW": "AI 업무 소프트웨어",
    "DDOG": "AI 인프라 관측",
    "PWR": "AI 전력망 시공",
}
AI_ONLY_SYMBOLS = ["ARM", "MRVL", "QCOM", "SNPS", "CDNS", "KLAC", "VRT", "CEG",
                   "VST", "GEV", "ETN", "NOW", "DDOG", "PWR"]
# 직접 추가 종목 (시총 TOP 50 · AI 밸류체인 밖 — 사용자 요청, 그룹 WATCH)
# 2027-01-01 UNH: Yahoo 스크리너 원본에서 시총 51위($313.7B · NYQ)이지만 US_EXCLUDE_NAME의 SPAC 'Unit'
#   패턴이 'UnitedHealth' 앞 4글자에 오탐으로 걸려 풀에서 빠져 있었다. 'Unit'에 단어 경계를 넣으면 UNH가
#   TOP 50(33위 상당)으로 들어오면서 기존 50위 DELL이 밀려나므로, 기존 64종목은 그대로 두고 UNH만
#   WATCH 그룹으로 편입한다. (같은 오탐: 'etf'→Netflix, 'Right'→… — 기존 64종목 유지를 위해 미수정)
#   보험·헬스케어 혼합형(의료보험·Optum): 보험 준비금·의료비율·PBM 리베이트로 OCF 변동이 커 일반 FCFE
#   단독 해석 주의 → 배지 '보험 혼합형 주의' + notes. 12/25 Keynes AI HQ 합의 모델 라벨은 'UNH 하이브리드'
#   (FCFE DCF 50% + 선행 EPS/PER 15배 50% · 기준가 $292.73 · 보수 $282.30)로 이 앱의 FCFE 단독 값과 다르다.
WATCH_SYMBOLS = {
    "UNH": {
        "group": "WATCH",
        "theme": "헬스케어 보험(의료보험·Optum)",
        "modelLabel": "FCFE (공식) · 보험 혼합형 주의",
        "badges": ["보험 혼합형 주의"],
        "cautions": [
            "보험·헬스케어 혼합형(의료보험·Optum) — 보험 준비금·의료비율·PBM 리베이트로 영업현금흐름(OCF)이 "
            "해마다 크게 흔들립니다. 최근 3년 FCF는 줄었는데 컨센서스 EPS 성장률은 이익 반등을 가정하므로, "
            "일반 FCFE 단독 적정주가는 과대·과소로 왜곡될 수 있습니다.",
            "12/25 Keynes AI HQ 합의 모델은 'UNH 하이브리드'(FCFE DCF 50% + 선행 EPS/PER 15배 50%)로 "
            "기준가 $292.73 · 보수 $282.30, 뮤즈 Invest Council 라벨도 'UNH 하이브리드 (공식)'입니다. "
            "이 앱은 G3 합의대로 전 종목이 같은 FCFE 공식을 쓰므로 UNH 수치는 'FCFE 단독' 참고값이며, "
            "하이브리드 기준가와 크게 다르면 이 수치만으로 판정하지 마세요.",
        ],
    },
}
# SEC XBRL 연간 영업현금흐름(OCF) · 설비투자(CapEx) 후보 태그 (우선순위)
DCF_OCF_TAGS = [
    ("us-gaap", "NetCashProvidedByUsedInOperatingActivities"),
    ("ifrs-full", "CashFlowsFromUsedInOperatingActivities"),
    ("ifrs-full", "CashFlowsFromUsedInOperatingActivitiesContinuingOperations"),
]
DCF_CAPEX_TAGS = [
    ("us-gaap", "PaymentsToAcquirePropertyPlantAndEquipment"),
    ("us-gaap", "PaymentsToAcquireProductiveAssets"),
    ("us-gaap", "PaymentsToAcquireOtherPropertyPlantAndEquipment"),
    ("us-gaap", "PaymentsToAcquireOtherProductiveAssets"),
    ("us-gaap", "PaymentsToAcquireOilAndGasPropertyAndEquipment"),
    ("us-gaap", "PaymentsForCapitalImprovements"),
    ("ifrs-full", "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"),
    ("ifrs-full", "PurchaseOfPropertyAndEquipment"),
]
# SEC XBRL 주식보상비용(SBC) 후보 태그 (우선순위) — 미공시 시 0.0 + notes 'SBC 미공시(0 가정)'
DCF_SBC_TAGS = [
    ("us-gaap", "ShareBasedCompensation"),
    ("us-gaap", "AllocatedShareBasedCompensationExpense"),
]
# 정상화 FCF 가중치 — years 오름차순(과거 → 최신)
DCF_FCF_WEIGHTS = {3: [0.20, 0.30, 0.50], 2: [0.35, 0.65], 1: [1.0]}
DCF_METHODOLOGY = "FCFE · 5+5 둔화 · tgr 2.5% · NCI 차감 · SBC 차감 · 3년 가중평균(50:30:20)"

# 캐시 유효 시간(초) — 환경변수로 늘려 기존 캐시를 재사용할 수 있다 (기본값은 기존과 동일)
HTTP_CACHE_TTL = int(os.environ.get("VAL_HTTP_CACHE_TTL", "1800"))
FACTS_CACHE_TTL = int(os.environ.get("VAL_FACTS_CACHE_TTL", "43200"))

NOTES = []
CACHE_DIR = os.path.join(HERE, ".cache")
USE_CACHE = True


def log(msg):
    print(msg, flush=True)


# ---------------------------------------------------------------- HTTP
def _cache_path(url):
    h = hashlib.sha1(url.encode()).hexdigest()[:16]
    return os.path.join(CACHE_DIR, h + ".cache")


def http_get(url, referer=None, ua=UA_DESKTOP, timeout=40, tries=3, cache=True):
    """URL 본문을 문자열로 반환. cache=True면 30분 이내 캐시를 재사용."""
    if cache and USE_CACHE:
        p = _cache_path(url)
        if os.path.exists(p) and time.time() - os.path.getmtime(p) < HTTP_CACHE_TTL:
            with open(p, encoding="utf-8") as f:
                return f.read()
    headers = {
        "User-Agent": ua,
        "Accept": "*/*",
        "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
    }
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
            time.sleep(0.8 * (i + 1))
    raise RuntimeError(f"GET 실패 {url} :: {last}")


def http_json(url, referer=None, ua=UA_DESKTOP, timeout=40, tries=3):
    body = http_get(url, referer=referer, ua=ua, timeout=timeout, tries=tries)
    return json.loads(body)


# ---------------------------------------------------------------- parsing helpers
def strip_tags(s):
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    return re.sub(r"[\s\u00a0]+", " ", s).strip()


def table_rows(table_html):
    out = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table_html, re.S):
        cells = [strip_tags(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)]
        if cells:
            out.append(cells)
    return out


def get_table(h, tid):
    m = re.search(r'<table[^>]*id="%s".*?</table>' % re.escape(tid), h, re.S)
    return m.group(0) if m else None


def num(s):
    if s is None:
        return None
    s = (str(s).replace(",", "").replace("&nbsp;", "").replace("$", "")
         .replace("%", "").replace("배", "").replace("원", "").replace("주", "").strip())
    if s in ("", "-", "--", "N/A", "N／A"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


# ---------------------------------------------------------------- 1) 할인율
def fetch_ke_kr():
    """KIS채권평가 등급별금리스프레드 → 무보증회사채 BBB- 5년 (%)"""
    url = "https://www.kisrating.com/ratingsStatistics/statics_spread.do"
    h = http_get(url)
    asof = None
    m = re.search(r'id="startDt"[^>]*value="([\d.]+)"', h)
    if m:
        asof = m.group(1)
    block = re.search(r'<div id="con_tab1".*?</div>\s*</div>\s*</div>', h, re.S)
    tk = get_table(h, "con_tab1") or ""
    # con_tab1은 div id 이므로 표를 직접 찾는다 (수익률 표 = 단위:%)
    m2 = re.search(r"\[단위:%\](.*?)\[단위:bp\]", h, re.S)
    seg = m2.group(1) if m2 else h
    heads, bbb = None, None
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", seg, re.S):
        cells = [strip_tags(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)]
        if not cells:
            continue
        if heads is None and any(c.startswith("1년") or c.startswith("5년") for c in cells):
            heads = cells
            continue
        if heads and cells[0].startswith("BBB-"):
            bbb = cells
            break
    if not heads or not bbb:
        raise RuntimeError("KIS 표 파싱 실패")
    # heads: ['구분','3월','6월','9월','1년','1년6월','2년','3년','5년']
    idx5 = heads.index("5년") if "5년" in heads else len(heads) - 1
    val5 = num(bbb[idx5]) if idx5 < len(bbb) else None
    idx3 = heads.index("3년") if "3년" in heads else None
    val3 = num(bbb[idx3]) if idx3 is not None and idx3 < len(bbb) else None
    # 같은 표의 국고채 5년
    treasury5 = None
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", seg, re.S):
        cells = [strip_tags(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)]
        if cells and cells[0].startswith("국고채") and idx5 < len(cells):
            treasury5 = num(cells[idx5])
            break
    if val5 is None:
        raise RuntimeError("KIS BBB- 5년 값 없음")
    return {
        "market": "KR",
        "label": "KR BBB- 5Y",
        "valuePct": round(val5, 2),
        "detail": "무보증회사채 BBB- 5년",
        "bbb3yPct": val3,
        "treasury5yPct": treasury5,
        "asOf": asof,
        "source": "KIS채권평가 등급별금리스프레드 (kisrating.com)",
        "url": url,
    }


def fetch_ke_us():
    """미국 10년물(^TNX) + ERP 5.0%p"""
    url = "https://query1.finance.yahoo.com/v8/finance/chart/%5ETNX?interval=1d&range=5d"
    d = http_json(url)
    meta = d["chart"]["result"][0]["meta"]
    ust = float(meta["regularMarketPrice"])
    ts = meta.get("regularMarketTime")
    asof = dt.datetime.fromtimestamp(ts, dt.timezone.utc).astimezone(
        dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M KST") if ts else None
    return {
        "market": "US",
        "label": "US Ke",
        "valuePct": round(ust + ERP_US, 2),
        "ust10yPct": round(ust, 2),
        "erpPct": ERP_US,
        "asOf": asof,
        "source": "Yahoo Finance ^TNX(미 10년물) + ERP 5.0%p 가정",
        "url": url,
    }


# ---------------------------------------------------------------- 2) 지수
def fetch_indices():
    out = []
    for code, name in [("KOSPI", "코스피"), ("KOSDAQ", "코스닥")]:
        try:
            d = http_json(f"https://m.stock.naver.com/api/index/{code}/basic",
                          referer="https://m.stock.naver.com/")
            out.append({
                "id": code, "name": name,
                "value": num(d.get("closePrice")),
                "changePct": num(d.get("fluctuationsRatio")),
                "asOf": d.get("localTradedAt"),
                "source": "네이버 금융",
            })
        except Exception as e:  # noqa: BLE001
            NOTES.append(f"지수 {code} 수집 실패: {e}")
    for sym, code, name in [("%5EGSPC", "SPX", "S&P 500"), ("%5ENDX", "NDX", "NASDAQ 100"),
                            ("%5EDJI", "DJI", "다우존스"), ("%5ESOX", "SOX", "SOX(반도체)")]:
        try:
            d = http_json(f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?interval=1d&range=2d")
            meta = d["chart"]["result"][0]["meta"]
            out.append({
                "id": code, "name": name,
                "value": float(meta["regularMarketPrice"]),
                "changePct": float(meta.get("regularMarketChangePercent") or 0),
                "asOf": dt.datetime.fromtimestamp(meta["regularMarketTime"], dt.timezone.utc)
                        .astimezone(dt.timezone(dt.timedelta(hours=-5))).strftime("%Y-%m-%d %H:%M ET"),
                "source": "Yahoo Finance",
            })
        except Exception as e:  # noqa: BLE001
            NOTES.append(f"지수 {name} 수집 실패: {e}")
    return out


# ---------------------------------------------------------------- 3) 한국 종목
def naver_all_listed():
    items = []
    for market in ("KOSPI", "KOSDAQ"):
        page = 1
        while True:
            url = (f"https://m.stock.naver.com/api/stocks/marketValue/{market}"
                   f"?page={page}&pageSize=100")
            d = http_json(url, referer="https://m.stock.naver.com/")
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
            if len(stocks) < 100 or page >= 40:
                break
            page += 1
    return items


def kr_top(n=KR_TOP_N):
    items = naver_all_listed()
    commons = [x for x in items
               if x["endType"] == "stock" and x["code"] and x["code"][-1] == "0"
               and x["marketCapEok"]]
    commons.sort(key=lambda x: x["marketCapEok"], reverse=True)
    top = commons[:n]
    # 우선주(같은 앞 5자리, 다른 종목코드) 시총 합
    by_prefix = {}
    for it in items:
        if not it["code"] or it["endType"] != "stock":
            continue
        by_prefix.setdefault(it["code"][:5], []).append(it)
    for t in top:
        pref = 0.0
        precs = []
        for it in by_prefix.get(t["code"][:5], []):
            if it["code"] != t["code"] and it["code"][-1] != "0":
                pref += (it["marketCapEok"] or 0)
                precs.append({"code": it["code"], "name": it["name"], "mcapEok": it["marketCapEok"]})
        t["prefMarketCapEok"] = pref
        t["prefList"] = precs
    return top


def wise_page(code):
    url = f"https://comp.wisereport.co.kr/company/c1010001.aspx?cmp_cd={code}"
    h = http_get(url)
    enc = re.search(r"encparam:\s*'([^']+)'", h)
    enc = enc.group(1) if enc else ""
    shares = None
    for r in table_rows(get_table(h, "cTB11") or ""):
        if r and "발행주식수" in r[0] and len(r) > 1:
            m = re.search(r"([\d,]+)\s*주", r[1])
            if m:
                shares = int(m.group(1).replace(",", ""))
    treasury = 0
    treasury_txt = None
    for r in table_rows(get_table(h, "cTB13") or ""):
        if r and ("자사주" in r[0] or "자기주식" in r[0]):
            treasury = int((r[1] or "0").replace(",", "").replace("-", "0") or 0) if len(r) > 1 else 0
            treasury_txt = r[0]
    stock_name = None
    m = re.search(r'<span class="title">([^<]+)</span>', h)
    if m:
        stock_name = strip_tags(m.group(1))
    return {"shares": shares, "treasury": treasury, "enc": enc, "name": stock_name}


def wise_fin(code, enc, freq):
    url = ("https://comp.wisereport.co.kr/company/ajax/cF1001.aspx?"
           f"cmp_cd={code}&fin_typ=0&freq_typ={freq}&extY=1&extQ=1"
           f"&encparam={urllib.parse.quote(enc)}&id=VGVTbkwxZ2")
    h = http_get(url, referer=f"https://comp.wisereport.co.kr/company/c1010001.aspx?cmp_cd={code}")
    headers, data = None, {}
    for r in table_rows(h):
        if headers is None and any(re.match(r"^\d{4}/\d{2}", c) for c in r):
            headers = r
            continue
        if headers and r and not all(c in ("4388", "5,844", "5844") for c in r):
            data[r[0]] = r[1:]
    return headers or [], data


def _col(date_label, year, est):
    """헤더 '2026/12 (IFRS연결)' → (연, 월, 추정여부)"""
    m = re.match(r"^(\d{4})/(\d{2})", date_label or "")
    if not m:
        return None
    return (int(m.group(1)), int(m.group(2)), date_label)


def pick_roe_columns(headers, this_year):
    cols = []
    for i, hh in enumerate(headers):
        p = _col(hh, None, None)
        if p:
            cols.append((i, p[0], p[1], "(E)" in hh))
    if not cols:
        return {}
    actual = [c for c in cols if not c[3]]
    est = [c for c in cols if c[3]]

    def find(lst, year):
        return next((c for c in lst if c[1] == year), None)

    y1 = find(actual, this_year - 1) or (actual[-1] if actual else None)
    y0 = find(est, this_year) or (est[0] if est else None)
    yn = find(est, this_year + 1) or (est[1] if len(est) > 1 else None)
    out = {}
    if y1: out["y1"] = y1[0]
    if y0: out["y0"] = y0[0]
    if yn: out["yn"] = yn[0]
    out["labels"] = {
        "y1": headers[y1[0]] if y1 else None,
        "y0": headers[y0[0]] if y0 else None,
        "yn": headers[yn[0]] if yn else None,
    }
    return out


def latest_actual_equity(headers, data):
    """분기표에서 값이 있는 가장 최근 실제(비추정) 지배주주자본."""
    series = data.get("자본총계(지배)") or []
    best = None
    for i, hh in enumerate(headers):
        if i >= len(series):
            continue
        v = num(series[i])
        if v is None or "(E)" in hh:
            continue
        best = (hh, v)
    return best


def kr_detail(item, this_year):
    code = item["code"]
    out = dict(item)
    out["market"] = "KR"
    out["ticker"] = code
    out["currency"] = "KRW"
    warnings = []
    # 시세·밸류에이션 배수
    per = pbr = eps = bps = None
    try:
        d = http_json(f"https://m.stock.naver.com/api/stock/{code}/integration",
                      referer="https://m.stock.naver.com/")
        for t in d.get("totalInfos", []):
            if t.get("code") == "per":
                per = num(t.get("value"))
            elif t.get("code") == "pbr":
                pbr = num(t.get("value"))
            elif t.get("code") == "eps":
                eps = num(t.get("value"))
            elif t.get("code") == "bps":
                bps = num(t.get("value"))
    except Exception as e:  # noqa: BLE001
        warnings.append(f"네이버 지표 실패: {e}")
    out["per"] = per
    out["pbr"] = pbr
    # 재무
    try:
        w = wise_page(code)
        out["shares"] = w["shares"]
        out["treasury"] = w["treasury"]
        yh, yd = wise_fin(code, w["enc"], "Y")
        qh, qd = wise_fin(code, w["enc"], "Q")
        sel = pick_roe_columns(yh, this_year)
        roe = {}
        for k in ("y1", "y0", "yn"):
            i = sel.get(k)
            roe[k] = num((yd.get("ROE(%)") or [])[i]) if i is not None and i < len(yd.get("ROE(%)") or []) else None
        out["roe"] = roe
        out["roeLabels"] = {
            "y1": (sel.get("labels", {}).get("y1") or "").replace(" (IFRS연결)", ""),
            "y0": (sel.get("labels", {}).get("y0") or "").replace(" (IFRS연결)", ""),
            "yn": (sel.get("labels", {}).get("yn") or "").replace(" (IFRS연결)", ""),
        }
        out["roeSource"] = "컨센서스(WISEfn)"
        if roe.get("y0") is None:
            out["roeSource"] = "TTM/실적(WISEfn)"
        eq = latest_actual_equity(qh, qd)
        if eq is None:
            # 연간표 마지막 실제값
            series = yd.get("자본총계(지배)") or []
            for i in range(len(series) - 1, -1, -1):
                v = num(series[i])
                if v is not None and i < len(yh) and "(E)" not in yh[i]:
                    eq = (yh[i], v)
                    break
        if eq is None and bps and out.get("shares"):
            eqv = bps * out["shares"] / 1e8
            eq = ("BPS×주식수", eqv)
            warnings.append("지배주주자본을 공시값 대신 BPS×주식수로 추정")
        if eq:
            out["equityEok"] = eq[1]
            out["equityAsOf"] = re.sub(r"\s*\(.*\)$", "", eq[0])
        else:
            out["equityEok"] = None
            warnings.append("지배주주자본 없음")
        # 발행주식수 보정: WISEfn 발행주식수(보통주) 없으면 시총/주가
        if not out.get("shares") and out.get("marketCapEok") and out.get("price"):
            out["shares"] = int(out["marketCapEok"] * 1e8 / out["price"])
    except Exception as e:  # noqa: BLE001
        warnings.append(f"WISEfn 실패: {e}")
        out.setdefault("shares", None)
        out.setdefault("treasury", 0)
        out.setdefault("roe", {})
        out.setdefault("equityEok", None)
        if bps and out.get("shares"):
            out["equityEok"] = bps * out["shares"] / 1e8
    out["warnings"] = warnings
    return out


# ---------------------------------------------------------------- 4) 미국 종목 (Yahoo Finance + SEC XBRL)
# 2026-12-19 전환: api.nasdaq.com 접속 차단 → 미국 시세·시총·컨센서스는 Yahoo Finance,
#   자기자본·순이익은 SEC XBRL(data.sec.gov)에서 수집. 출력 스키마는 기존 valuation.json과 동일.
US_EXCLUDE_NAME = re.compile(
    r"(American Deposit|Depositary|\bADR\b|Warrant|Unit|Right|Preferred|Notes|ETF|Fund"
    r"|\bN\.V\.|\bplc\b|Taiwan Semiconductor)", re.I)
# 미국 본토 거래소(나스닥 NMS/NCM/NGM · NYSE NYQ · NYSE American ASE 등)만.
# OTC(PNK/OQX)에는 외국 기업 ADR·비상장 대체물이 섞여 시총 순위가 오염된다.
US_MAJOR_EXCHANGES = {"NMS", "NYQ", "NCM", "NGM", "ASE", "PCX", "BTS"}
SYMBOL_FIX = {"BRK-B": "BRK.B", "BRK-A": "BRK.A", "BRK/A": "BRK.B"}

# SEC 정책(https://www.sec.gov/os/accessing-edgar-data): 회사명·연락처가 담긴 User-Agent가 없으면 403.
SEC_UA = "DailyRadarValuation/1.0 (teri7425@gmail.com)"
SEC_OVERRIDE_FALLBACK = {"ANT": "0002130357", "SPCX": "0001181412"}  # company_tickers.json에 없을 때만
SEC_MIN_INTERVAL = 0.12   # data.sec.gov 한도 10 req/s 이하
_SEC_LAST_CALL = [0.0]
_SEC_LOCK = threading.Lock()

_SEC_TICKERS = None
_FX_CACHE = {}
_YAHOO = {"opener": None, "crumb": None}


def _sec_throttle():
    with _SEC_LOCK:
        wait = SEC_MIN_INTERVAL - (time.time() - _SEC_LAST_CALL[0])
        if wait > 0:
            time.sleep(wait)
        _SEC_LAST_CALL[0] = time.time()


def sec_get(url, timeout=30, tries=3):
    """SEC 요청 전용: 정책 준수 User-Agent + 호출 간격 제한."""
    last = None
    for i in range(tries):
        _sec_throttle()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": SEC_UA, "Accept": "*/*",
                                                       "Accept-Encoding": "identity"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "ignore")
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(0.8 * (i + 1))
    raise RuntimeError(f"SEC GET 실패 {url} :: {last}")


# ---------------------------------------------------------------- Yahoo Finance (세션 쿠키 + crumb)
def _yahoo_session(force=False):
    if _YAHOO["opener"] is None or _YAHOO["crumb"] is None or force:
        cj = http.cookiejar.CookieJar()
        op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
        op.addheaders = [("User-Agent", UA_DESKTOP), ("Accept", "*/*")]
        try:
            op.open("https://fc.yahoo.com", timeout=20).read()
        except Exception:  # noqa: BLE001 — 404여도 세션 쿠키는 내려온다
            pass
        crumb = op.open("https://query1.finance.yahoo.com/v1/test/getcrumb", timeout=20).read().decode().strip()
        if not crumb or "<" in crumb or len(crumb) > 40:
            raise RuntimeError("Yahoo crumb 발급 실패")
        _YAHOO["opener"] = op
        _YAHOO["crumb"] = crumb
    return _YAHOO["opener"], _YAHOO["crumb"]


def yahoo_get_json(url, timeout=30, tries=3):
    last = None
    for i in range(tries):
        op, crumb = _yahoo_session(force=(i > 0))
        full = url + ("&" if "?" in url else "?") + "crumb=" + urllib.parse.quote(crumb)
        try:
            with op.open(full, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8", "ignore"))
        except Exception as e:  # noqa: BLE001
            last = e
            if isinstance(e, urllib.error.HTTPError) and e.code in (401, 403):
                _YAHOO["crumb"] = None
            time.sleep(0.7 * (i + 1))
    raise RuntimeError(f"Yahoo GET 실패 {url} :: {last}")


def yahoo_quote_summary(sym, modules):
    url = (f"https://query2.finance.yahoo.com/v10/finance/quoteSummary/"
           f"{urllib.parse.quote(sym)}?modules={modules}")
    d = yahoo_get_json(url)
    res = (d.get("quoteSummary") or {}).get("result") or []
    return res[0] if res else {}


def yahoo_screener_top(size=150):
    """Yahoo 스크리너 — 미국 상장 주식을 시총(intradaymarketcap) 내림차순으로."""
    body = {
        "size": size, "offset": 0, "sortField": "intradaymarketcap", "sortType": "DESC",
        "quoteType": "EQUITY",
        "query": {"operator": "AND", "operands": [{"operator": "eq", "operands": ["region", "us"]}]},
        "userId": "", "userIdType": "guid",
    }
    last = None
    for i in range(3):
        op, crumb = _yahoo_session(force=(i > 0))
        req = urllib.request.Request(
            "https://query1.finance.yahoo.com/v1/finance/screener?crumb=" + urllib.parse.quote(crumb),
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json", "User-Agent": UA_DESKTOP, "Accept": "*/*",
                     "Origin": "https://finance.yahoo.com", "Referer": "https://finance.yahoo.com/"})
        try:
            with op.open(req, timeout=35) as r:
                d = json.loads(r.read().decode("utf-8", "ignore"))
            res = d["finance"]["result"][0]
            return res.get("quotes") or []
        except Exception as e:  # noqa: BLE001
            last = e
            _YAHOO["crumb"] = None
            time.sleep(0.8 * (i + 1))
    raise RuntimeError(f"Yahoo 스크리너 실패 :: {last}")


def us_top(n=US_TOP_N, dedupe="legacy"):
    quotes = yahoo_screener_top(size=150)
    clean = []
    for q in quotes:
        sym = q.get("symbol") or ""
        name = q.get("longName") or q.get("shortName") or ""
        mc = num(q.get("marketCap")) or num(q.get("intradaymarketcap"))
        px = num(q.get("regularMarketPrice"))
        if not mc or not px or q.get("quoteType") != "EQUITY":
            continue
        if (q.get("exchange") or "") not in US_MAJOR_EXCHANGES:
            continue  # OTC·해외 거래소 제외
        if US_EXCLUDE_NAME.search(name):
            continue
        if (q.get("financialCurrency") or "USD").upper() != "USD":
            continue  # 현지통화 재무제표(ADR·외국법인) 제외
        if sym == "BRK-A":
            continue  # 동일 회사 2개 클래스 — 주당가격이 비교 가능한 BRK-B를 대표로 사용
        clean.append({
            "symbol": SYMBOL_FIX.get(sym, sym),
            "yahooSymbol": sym,
            "name": re.sub(r"\s+(Common Stock|Class [A-Z].*|Capital Stock.*)$", "", name).strip().rstrip(","),
            "marketCap": mc,
            "price": px,
            "changePct": num(q.get("regularMarketChangePercent")),
            "sector": q.get("sector"),
            "exchange": q.get("exchange"),
            "regularMarketTime": q.get("regularMarketTime"),
        })
    clean.sort(key=lambda x: x["marketCap"], reverse=True)
    seen = set()
    out = []
    for c in clean:
        # legacy: 첫 단어 기준(기존 S-RIM 유니버스 그대로 유지) · company: 법인 접미사 뗀 회사명 전체(DCF TOP 50)
        key = (_company_key(c["name"]) if dedupe == "company"
               else re.sub(r"[^a-z]", "", c["name"].split()[0].lower()))
        if key in seen:
            # 같은 회사의 다른 클래스(예: GOOGL/GOOG, BRK.A/BRK.B) → 시총이 큰 쪽 유지
            continue
        seen.add(key)
        out.append(c)
        if len(out) >= n:
            break
    return out


def _company_key(name):
    """동일 회사 판별 키 — 첫 단어가 아니라 법인 접미사를 뗀 회사명 전체.
    (첫 단어 기준이면 'GE Aerospace'와 'GE Vernova'처럼 다른 회사가 합쳐진다.)"""
    n = (name or "").lower()
    n = re.sub(r"\b(class\s+[a-z]|common stock|capital stock|holdings?|incorporated|inc\.?|corp\.?|"
               r"corporation|company|ltd\.?|limited|plc|co\.?|group|ag|n\.v\.|s\.a\.?|pbc)\b", " ", n)
    return re.sub(r"[^a-z0-9]+", " ", n).strip()


def fy_label(date_str):
    """'2026-09-26' → '2026.09'"""
    if not date_str:
        return ""
    m = re.match(r"^(\d{4})-(\d{2})", str(date_str))
    if m:
        return f"{m.group(1)}.{m.group(2)}"
    return str(date_str)


_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def fy_label_en(date_str):
    """'2027-09-30' → 'Sep 2027' (컨센서스 회계연도 라벨)"""
    if not date_str:
        return ""
    m = re.match(r"^(\d{4})-(\d{2})", str(date_str))
    if not m:
        return str(date_str)
    mi = int(m.group(2))
    return f"{_MON[mi - 1] if 1 <= mi <= 12 else m.group(2)} {m.group(1)}"


def et_time(ts):
    """regularMarketTime(epoch) → 'Dec 18, 2026 4:00 PM ET'"""
    if not ts:
        return None
    try:
        t = dt.datetime.fromtimestamp(int(ts), dt.timezone.utc).astimezone(dt.timezone(dt.timedelta(hours=-5)))
    except Exception:  # noqa: BLE001
        return None
    h = t.hour % 12 or 12
    return f"{_MON[t.month - 1]} {t.day}, {t.year} {h}:{t.minute:02d} {'AM' if t.hour < 12 else 'PM'} ET"


def _days_since(date_str, today):
    try:
        d = dt.date.fromisoformat(str(date_str)[:10])
    except Exception:  # noqa: BLE001
        return None
    return (today - d).days


def sec_cik_map():
    global _SEC_TICKERS
    if _SEC_TICKERS is None:
        raw = None
        lp = os.path.join(CACHE_DIR, "company_tickers.json")
        try:
            raw = json.loads(sec_get("https://www.sec.gov/files/company_tickers.json"))
            os.makedirs(CACHE_DIR, exist_ok=True)
            with open(lp, "w", encoding="utf-8") as f:
                f.write(json.dumps(raw))
        except Exception:  # noqa: BLE001
            for cand in (lp, "/workspace/work/company_tickers.json"):
                try:
                    with open(cand, encoding="utf-8") as f:
                        raw = json.load(f)
                    break
                except Exception:  # noqa: BLE001
                    continue
        if not raw:
            raw = {}
        m = {}
        for v in raw.values():
            t = str(v.get("ticker") or "").upper()
            if t and v.get("cik_str") is not None:
                m[t] = str(v["cik_str"]).zfill(10)
        _SEC_TICKERS = m
    return _SEC_TICKERS


def sec_cik(sym):
    u = (sym or "").upper()
    m = sec_cik_map()
    cik = m.get(u) or m.get(u.replace(".", "-")) or m.get(u.replace("-", "."))
    if cik:
        return cik
    # company_tickers.json에 없는 티커(신규 상장 등) → 로컬 보완 맵
    if u in SEC_OVERRIDE_FALLBACK:
        return SEC_OVERRIDE_FALLBACK[u]
    p = os.path.join(HERE, "sec_cik_override.json")
    if os.path.exists(p):
        try:
            with open(p, encoding="utf-8") as f:
                o = {k.upper(): str(v).zfill(10) for k, v in json.load(f).items()}
            return o.get(u)
        except Exception:  # noqa: BLE001
            return None
    return None


def sec_concept(cik, tax, tag):
    url = f"https://data.sec.gov/api/xbrl/companyconcept/CIK{cik}/{tax}/{tag}.json"
    try:
        return json.loads(sec_get(url))
    except Exception:  # noqa: BLE001
        return None


def sec_latest(sym, tags, annual=False, instant=False):
    """SEC XBRL에서 (값, 기준일, 단위) 반환.
    annual=True → 1년치(300~430일) 손익, 없으면 최근 4개 분기 합(TTM).
    instant=True → 시점 잔액(start 없는 항목)만.
    후보 태그를 모두 훑어 **기준일이 가장 최근인 값**을 고른다(날짜가 같으면 tags 순서 우선).
    (예: AVGO·V는 2019/2011년 이후 StockholdersEquity 태그가 멈춰 있고
     StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest에 최신 값이 있다.)"""
    cik = sec_cik(sym)
    if not cik:
        return None
    best = None  # ((end, -priority), result)
    for prio, (tax, tag) in enumerate(tags):
        d = sec_concept(cik, tax, tag)
        if not d:
            continue
        for unit, arr in (d.get("units") or {}).items():
            rows = [e for e in arr if e.get("val") is not None and e.get("end")]
            if instant:
                rows = [e for e in rows if not e.get("start")]
            if annual:
                year_rows, q_rows = [], []
                for e in rows:
                    if not e.get("start"):
                        continue
                    try:
                        d0 = dt.date.fromisoformat(e["start"])
                        d1 = dt.date.fromisoformat(e["end"])
                    except ValueError:
                        continue
                    days = (d1 - d0).days
                    if 300 <= days <= 430:
                        year_rows.append(e)
                    elif 80 <= days <= 100:
                        q_rows.append(e)
                if year_rows:
                    rows = year_rows
                elif len(q_rows) >= 4:
                    # 연간 공시가 없으면 최근 4개 분기 합 = TTM
                    q_rows.sort(key=lambda e: (e["end"], e.get("filed", "")))
                    last4 = q_rows[-4:]
                    cand = {"value": float(sum(float(x["val"]) for x in last4)),
                            "asOf": last4[-1]["end"], "unit": unit,
                            "form": "TTM(4분기 합)", "tag": f"{tax}:{tag}"}
                    key = (cand["asOf"], -prio)
                    if best is None or key > best[0]:
                        best = (key, cand)
                    continue
                else:
                    continue
            if not rows:
                continue
            rows.sort(key=lambda e: (e["end"], e.get("filed", "")))
            last = rows[-1]
            cand = {"value": float(last["val"]), "asOf": last["end"], "unit": unit,
                    "form": last.get("form"), "tag": f"{tax}:{tag}"}
            key = (last["end"], -prio)
            if best is None or key > best[0]:
                best = (key, cand)
    return best[1] if best else None


def fx_to_usd(ccy):
    """통화 → USD 환율(1단위당 USD)."""
    if not ccy or ccy.upper() == "USD":
        return 1.0
    c = ccy.upper()
    if c in _FX_CACHE:
        return _FX_CACHE[c]
    rate = None
    try:
        if c == "EUR":
            d = http_json("https://query1.finance.yahoo.com/v8/finance/chart/EURUSD%3DX?interval=1d&range=2d")
            rate = float(d["chart"]["result"][0]["meta"]["regularMarketPrice"])  # USD per EUR
        elif c in ("GBP",):
            d = http_json("https://query1.finance.yahoo.com/v8/finance/chart/GBPUSD%3DX?interval=1d&range=2d")
            rate = float(d["chart"]["result"][0]["meta"]["regularMarketPrice"])
        else:
            # USD/XXX (예: TWD=X = 1 USD당 TWD)
            d = http_json(f"https://query1.finance.yahoo.com/v8/finance/chart/{c}%3DX?interval=1d&range=2d")
            per_usd = float(d["chart"]["result"][0]["meta"]["regularMarketPrice"])
            rate = 1.0 / per_usd if per_usd else None
    except Exception:  # noqa: BLE001
        rate = None
    _FX_CACHE[c] = rate
    return rate


def us_detail(item):
    sym = item["symbol"]
    ysym = item.get("yahooSymbol") or sym.replace(".", "-")
    price = num(item.get("price"))
    out = {
        "market": "US", "ticker": sym, "name": item["name"], "currency": "USD",
        "marketCap": item["marketCap"], "price": price, "changePct": item.get("changePct"),
        "sector": item.get("sector"), "warnings": [], "equity": None, "equityAsOf": None,
        "prefMarketCap": 0, "treasury": 0, "roe": {"y0": None, "yn": None, "y1": None},
        "roeLabels": {}, "dataMissing": False,
    }
    w = out["warnings"]
    out["quoteTime"] = et_time(item.get("regularMarketTime"))
    shares = out["marketCap"] / price if price else None
    out["shares"] = int(round(shares)) if shares else None

    # ---- Yahoo quoteSummary: 컨센서스 EPS(earningsTrend) + 섹터(assetProfile)
    est = []
    try:
        qs = yahoo_quote_summary(ysym, "earningsTrend,assetProfile")
        for row in (qs.get("earningsTrend") or {}).get("trend") or []:
            if row.get("period") not in ("0y", "+1y"):
                continue
            avg = ((row.get("earningsEstimate") or {}).get("avg") or {}).get("raw")
            if avg is None:
                continue
            est.append({"period": row["period"], "endDate": row.get("endDate"), "eps": float(avg)})
        est.sort(key=lambda r: 0 if r["period"] == "0y" else 1)
        if not out.get("sector"):
            out["sector"] = (qs.get("assetProfile") or {}).get("sector")
        if not est:
            w.append("애널리스트 EPS 추정 없음(Yahoo)")
    except Exception as e:  # noqa: BLE001
        w.append(f"Yahoo 컨센서스 조회 실패: {e}")

    # ---- 자기자본 B₀ : SEC XBRL (지배주주지분 우선, 최근 분기 잔액)
    sec_eq = sec_latest(sym, [("us-gaap", "StockholdersEquity"),
                              ("us-gaap", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"),
                              ("ifrs-full", "EquityAttributableToOwnersOfParent"),
                              ("ifrs-full", "Equity")], instant=True)
    if sec_eq:
        ccy = {"USD": "USD", "TWD": "TWD", "EUR": "EUR", "GBP": "GBP"}.get(sec_eq["unit"].upper(), sec_eq["unit"])
        rate = fx_to_usd(ccy)
        if rate:
            out["equity"] = sec_eq["value"] * rate
            out["equityAsOf"] = sec_eq["asOf"]
            out["equitySource"] = (f"SEC XBRL({sec_eq['form']})" if ccy == "USD"
                                   else f"SEC XBRL({sec_eq['form']}, {ccy}→USD 환산)")
            if ccy != "USD":
                out["equityLocal"] = {"value": sec_eq["value"], "currency": ccy, "fxToUsd": rate}
            age = _days_since(sec_eq["asOf"], dt.date.today())
            if age is not None and age > 200:
                w.append(f"자기자본 기준일 {sec_eq['asOf']} (SEC 최신 공시, {age}일 경과)")
        else:
            w.append("자기자본 통화 환산 실패")
    else:
        w.append("SEC XBRL 자기자본 없음")

    # ---- 순이익(직전 회계연도) : SEC XBRL
    ni_last = ni_date = None
    sec_ni = sec_latest(sym, [("us-gaap", "NetIncomeLoss"), ("ifrs-full", "ProfitLoss")], annual=True)
    if sec_ni:
        rate = fx_to_usd(sec_ni["unit"])
        if rate:
            ni_last = sec_ni["value"] * rate
            ni_date = sec_ni["asOf"]
    else:
        w.append("SEC XBRL 순이익 없음")

    # 직전 회계연도 ROE
    roe_last = None
    if ni_last is not None and out["equity"]:
        roe_last = ni_last / out["equity"] * 100

    # 컨센서스 EPS → ROE (EPS ÷ BPS)
    bps = out["equity"] / out["shares"] if out.get("equity") and out.get("shares") else None
    if bps and est:
        y0 = est[0]
        out["roe"]["y0"] = round(y0["eps"] / bps * 100, 2)
        out["roeLabels"]["y0"] = fy_label_en(y0["endDate"]) + "(E)"
        if len(est) >= 2:
            yn = est[1]
            out["roe"]["yn"] = round(yn["eps"] / bps * 100, 2)
            out["roeLabels"]["yn"] = fy_label_en(yn["endDate"]) + "(E)"
        out["roeSource"] = "컨센서스 EPS÷BPS(Yahoo)"
        out["epsEst"] = [{"fy": fy_label_en(r["endDate"]), "eps": round(r["eps"], 2)} for r in est]

    if roe_last is not None:
        out["roe"]["y1"] = round(roe_last, 2)
        out["roeLabels"]["y1"] = fy_label(ni_date) + " 실적"
    if not out.get("roeSource"):
        out["roeSource"] = "TTM(재무제표)"
    if out["roe"].get("y0") is None and roe_last is not None:
        out["roe"]["y0"] = round(roe_last, 2)
        out["roeLabels"]["y0"] = out["roeLabels"].get("y1", "실적")
    if out["roe"].get("yn") is None and roe_last is not None:
        out["roe"]["yn"] = round(roe_last, 2)

    # 배수
    if out.get("shares") and ni_last:
        eps_ttm = ni_last / out["shares"]
        out["per"] = round(price / eps_ttm, 2) if eps_ttm and eps_ttm > 0 else None
    if out.get("equity"):
        out["pbr"] = round(out["marketCap"] / out["equity"], 2)

    if out["equity"] is None:
        out["dataMissing"] = True
        out["equity"] = 0
        w.append("재무데이터 없음(S-RIM 계산 불가)")
    return out


# ---------------------------------------------------------------- 4-b) FCF DCF (미국 TOP 50 · AI 밸류체인)
def _raw(v):
    """Yahoo quoteSummary의 {"raw": ...} 래퍼 해제."""
    return v.get("raw") if isinstance(v, dict) else v


def sec_companyfacts(cik):
    """SEC XBRL companyfacts (한 회사 전체 fact) — 12시간 디스크 캐시."""
    if not cik:
        return None
    p = os.path.join(CACHE_DIR, f"companyfacts_{cik}.json")
    if USE_CACHE and os.path.exists(p) and time.time() - os.path.getmtime(p) < FACTS_CACHE_TTL:
        try:
            with open(p, encoding="utf-8") as f:
                return json.load(f)
        except Exception:  # noqa: BLE001
            pass
    try:
        body = sec_get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json", timeout=60)
        os.makedirs(CACHE_DIR, exist_ok=True)
        with open(p, "w", encoding="utf-8") as f:
            f.write(body)
        return json.loads(body)
    except Exception:  # noqa: BLE001
        return None


def _dcf_annual_map(facts, tax, tag):
    """XBRL fact → {fiscal_end: value} — 기간 300~430일(연간)만, 같은 기간이면 최근 filed 우선."""
    f = ((facts or {}).get("facts") or {}).get(tax) or {}
    node = f.get(tag)
    if not node:
        return {}
    units = node.get("units") or {}
    arr = units.get("USD")
    if arr is None:
        arr = next(iter(units.values()), [])
    out = {}
    for e in arr:
        if e.get("val") is None or not e.get("start") or not e.get("end"):
            continue
        try:
            d0 = dt.date.fromisoformat(e["start"])
            d1 = dt.date.fromisoformat(e["end"])
        except ValueError:
            continue
        if not (300 <= (d1 - d0).days <= 430):
            continue
        form = (e.get("form") or "").upper()
        if not (form.startswith("10-K") or form.startswith("20-F") or form.startswith("40-F")
                or e.get("fp") == "FY"):
            continue  # 연간 공시(10-K/20-F)만 — 10-Q의 TTM(4분기 합) 제외
        k = e["end"]
        if k not in out or (e.get("filed") or "") > (out[k].get("filed") or ""):
            out[k] = e
    return out


def extract_fcf_years(facts):
    """최근 3개 회계연도 OCF · CapEx · SBC · FCF 추출 (SEC XBRL).
    FCF = OCF − CapEx − SBC. SBC 미공시 연도는 0.0으로 두고 sbcMissingYears에 남긴다."""
    ocf_map, ocf_tag = None, None
    for tax, tag in DCF_OCF_TAGS:
        m = _dcf_annual_map(facts, tax, tag)
        if m and (ocf_map is None or max(m) > max(ocf_map)):
            ocf_map, ocf_tag = m, f"{tax}:{tag}"
    if not ocf_map:
        return None
    ends = sorted(ocf_map)[-3:]
    capex_map, capex_tag = None, None
    for tax, tag in DCF_CAPEX_TAGS:
        m = _dcf_annual_map(facts, tax, tag)
        if not m:
            continue
        latest = ends[-1]
        if any(abs((dt.date.fromisoformat(k) - dt.date.fromisoformat(latest)).days) <= 10 for k in m):
            capex_map, capex_tag = m, f"{tax}:{tag}"
            break
    sbc_map, sbc_tag = None, None
    for tax, tag in DCF_SBC_TAGS:
        m = _dcf_annual_map(facts, tax, tag)
        if not m:
            continue
        latest = ends[-1]
        if any(abs((dt.date.fromisoformat(k) - dt.date.fromisoformat(latest)).days) <= 10 for k in m):
            sbc_map, sbc_tag = m, f"{tax}:{tag}"
            break
    years = []
    sbc_missing = []
    if capex_map:
        for end in ends:
            cap = None
            for k, v in capex_map.items():
                if abs((dt.date.fromisoformat(k) - dt.date.fromisoformat(end)).days) <= 10:
                    cap = float(v["val"])
                    break
            if cap is None:
                continue
            ocf = float(ocf_map[end]["val"])
            cap = abs(cap)  # Payments 계정은 양수 표기가 원칙 — 부호가 반대인 경우만 보정
            sbc = None
            if sbc_map:
                for k, v in sbc_map.items():
                    if abs((dt.date.fromisoformat(k) - dt.date.fromisoformat(end)).days) <= 10:
                        sbc = abs(float(v["val"]))
                        break
            if sbc is None:
                sbc = 0.0
                sbc_missing.append(int(end[:4]))
            fcf_raw = ocf - cap
            years.append({"fy": int(end[:4]), "end": end, "ocf": ocf, "capex": cap,
                          "sbc": sbc, "fcfRaw": fcf_raw, "fcf": fcf_raw - sbc})
    return {"ocfTag": ocf_tag, "capexTag": capex_tag, "sbcTag": sbc_tag,
            "sbcMissingYears": sbc_missing, "years": years}


def weighted_fcf(vals):
    """정상화 FCF₀ — years 오름차순 기준 가중평균 (3년 50:30:20 · 2년 35:65 · 1년 100%)."""
    n = len(vals)
    w = DCF_FCF_WEIGHTS.get(n)
    if not w:
        return sum(vals) / n if n else 0.0
    return sum(v * wt for v, wt in zip(vals, w))


def extract_nci(facts, today):
    """비지배지분(NCI) — SEC XBRL companyfacts 최신 instant 값(장부가).
    태그: us-gaap:MinorityInterest → ifrs-full:NoncontrollingInterests (최신 기준일 우선).
    반환 dict: value(차감액 USD) · end(기준일) · tag · flag
      flag 'ok'    최신값(>0) → 차감
      flag 'zero'  최신값 0 이하 → 0으로 처리
      flag 'none'  태그 부재 → 0으로 처리
      flag 'stale' 2년 초과 스테일 & 값>0 → 마지막 값 차감 + 'NCI 확인 필요' 배지
    """
    if not facts:
        return {"value": 0.0, "end": None, "tag": None, "flag": "none"}
    best = None
    for prio, (tax, tag) in enumerate(DCF_NCI_TAGS):
        node = ((facts.get("facts") or {}).get(tax) or {}).get(tag)
        if not node:
            continue
        units = node.get("units") or {}
        arr = units.get("USD") or next(iter(units.values()), [])
        for e in arr:
            if e.get("val") is None or e.get("start") or not e.get("end"):
                continue  # instant(시점 잔액)만
            form = (e.get("form") or "").upper()
            if not (form.startswith(("10-K", "10-Q", "20-F", "40-F", "6-K")) or e.get("fp") == "FY"):
                continue
            k = (e["end"], e.get("filed") or "", -prio)
            if best is None or k > best[0]:
                best = (k, float(e["val"]), f"{tax}:{tag}", e["end"])
    if best is None:
        return {"value": 0.0, "end": None, "tag": None, "flag": "none"}
    _, val, tag, end = best
    if val <= 0:
        return {"value": 0.0, "end": end, "tag": tag, "flag": "zero"}
    try:
        age = (today - dt.date.fromisoformat(end)).days
    except ValueError:
        age = DCF_NCI_STALE_DAYS + 1
    return {"value": val, "end": end, "tag": tag, "flag": "stale" if age > DCF_NCI_STALE_DAYS else "ok"}


def dcf_ev(fcf0, g, tgr, r, years=DCF_HORIZON_YEARS, fade_years=DCF_FADE_YEARS):
    """FCFE 5+5 둔화: 1~5년차 g 유지 → 6~10년차 g→tgr 선형 둔화 → 10년차 Terminal Value의 현재가치."""
    pv_explicit = 0.0
    fcf = fcf0
    for t in range(1, years + 1):
        gt = g if t <= fade_years else g + (tgr - g) * (t - fade_years) / float(years - fade_years)
        fcf *= (1 + gt)
        pv_explicit += fcf / (1 + r) ** t
    tv = fcf * (1 + tgr) / (r - tgr)
    pv_tv = tv / (1 + r) ** years
    return pv_explicit + pv_tv, pv_explicit, pv_tv


def us_quote(sym):
    """시총 TOP 50 밖 종목(AI 밸류체인 등) 시세·기본정보 — us_top item과 같은 모양."""
    ysym = sym.replace(".", "-")
    try:
        qs = yahoo_quote_summary(ysym, "price,summaryDetail,assetProfile")
    except Exception:  # noqa: BLE001
        return None
    pr = qs.get("price") or {}
    sd = qs.get("summaryDetail") or {}
    ap = qs.get("assetProfile") or {}
    mc = _raw(pr.get("marketCap")) or _raw(sd.get("marketCap"))
    px = _raw(pr.get("regularMarketPrice")) or _raw(sd.get("regularMarketPrice"))
    if not mc or not px:
        return None
    return {
        "symbol": sym, "yahooSymbol": ysym,
        "name": pr.get("longName") or pr.get("shortName") or sym,
        "marketCap": float(mc), "price": float(px),
        "changePct": _raw(pr.get("regularMarketChangePercent")),
        "sector": ap.get("sector"), "exchange": pr.get("exchange"),
        "regularMarketTime": pr.get("regularMarketTime"),
    }


def us_dcf_entry(it, us_ke):
    """미국 종목 1개의 FCF DCF 객체 (Best·Base·Worst + 안전마진 100·90·80%)."""
    sym = it["symbol"]
    ysym = it.get("yahooSymbol") or sym.replace(".", "-")
    price = num(it.get("price")) or 0.0
    mc = num(it.get("marketCap")) or 0.0
    entry = {
        "ticker": sym, "name": it.get("name"), "price": price, "changePct": it.get("changePct"),
        "marketCap": mc, "sector": it.get("sector"), "rank": it.get("_rank"),
        "groups": list(it.get("_groups") or ["TOP50"]), "theme": it.get("_theme"),
        "ke": us_ke, "quoteTime": et_time(it.get("regularMarketTime")),
    }
    dcf = {
        "applicable": False, "reason": None, "notes": [],
        "methodology": DCF_METHODOLOGY,
        "currency": "USD", "discountRatePct": us_ke,
        "horizonYears": DCF_HORIZON_YEARS,
        "fadeModel": "5+5", "fadeYears": DCF_FADE_YEARS,
        "terminalGrowthPct": dict(DCF_TERMINAL_GROWTH),
        "nci": None, "nciEnd": None, "nciTag": None, "nciFlag": None,
        "badges": [],
        "shares": int(round(mc / price)) if price else None,
    }
    entry["dcf"] = dcf
    watch = it.get("_watch") or {}
    if watch:
        if watch.get("modelLabel"):
            dcf["modelLabel"] = watch["modelLabel"]
        dcf["badges"] = list(watch.get("badges") or [])
        for c in watch.get("cautions") or []:
            dcf["notes"].append(c)

    # ---- Yahoo financialData(현금·차입금) · assetProfile(섹터) · earningsTrend(컨센서스 EPS 성장)
    qs = {}
    try:
        qs = yahoo_quote_summary(ysym, "financialData,assetProfile,earningsTrend")
    except Exception as e:  # noqa: BLE001
        dcf["notes"].append(f"Yahoo financialData 조회 실패: {e}")
    fd = qs.get("financialData") or {}
    sector = entry.get("sector") or (qs.get("assetProfile") or {}).get("sector")
    entry["sector"] = sector
    cash, debt = _raw(fd.get("totalCash")), _raw(fd.get("totalDebt"))
    dcf["cash"] = float(cash) if cash is not None else None
    dcf["debt"] = float(debt) if debt is not None else None

    # ---- 금융주 제외
    if sector == "Financial Services":
        dcf["reason"] = "금융주(은행·보험·결제·지주) — 영업현금흐름·CapEx가 FCF와 괴리되어 DCF 부적합 · S-RIM 권장"
        dcf["excludeCode"] = "financial"
        return entry

    # ---- SEC XBRL에서 3개 회계연도 OCF · CapEx
    cik = sec_cik(sym)
    facts = sec_companyfacts(cik)
    fx = extract_fcf_years(facts) if facts else None
    nci_facts = facts
    if (not fx or not fx["years"]) and sym in SEC_HISTORY_CIK_FALLBACK:
        hfacts = sec_companyfacts(SEC_HISTORY_CIK_FALLBACK[sym])
        hfx = extract_fcf_years(hfacts) if hfacts else None
        if hfx and hfx["years"]:
            fx = hfx
            fx["note"] = f"과거 현금흐름은 전신 법인 SEC CIK {SEC_HISTORY_CIK_FALLBACK[sym]}에서 수집"
            if not nci_facts:
                nci_facts = hfacts
    if not fx or not fx["years"]:
        has_facts = bool(facts and (facts.get("facts") or {}).get("us-gaap"))
        dcf["reason"] = ("SEC XBRL 재무 공시가 없어 연간 OCF·CapEx 이력을 찾을 수 없음 — DCF 계산 불가" if not has_facts
                         else "SEC XBRL에서 연간 영업현금흐름(OCF)·CapEx 이력을 찾지 못함 — DCF 보류 · S-RIM 참고")
        dcf["excludeCode"] = "nodata"
        return entry
    years = fx["years"]
    fcf_vals = [y["fcf"] for y in years]
    raw_vals = [y["fcfRaw"] for y in years]
    avg_fcf = sum(fcf_vals) / len(fcf_vals)          # 단순 3년 평균 · SBC 차감 후
    avg_fcf_raw = sum(raw_vals) / len(raw_vals)      # 단순 3년 평균 · SBC 미차감
    w_fcf = weighted_fcf(fcf_vals)                   # 50:30:20 가중평균 · SBC 차감 후 · 정상화 FCF₀
    latest = years[-1]
    dcf["fcfYears"] = [{"fy": y["fy"], "end": y["end"], "ocf": y["ocf"], "capex": y["capex"],
                       "sbc": y["sbc"], "fcfRaw": y["fcfRaw"], "fcf": y["fcf"]} for y in years]
    dcf["latestFy"] = latest["fy"]
    dcf["latestFcf"] = latest["fcf"]
    dcf["latestFcfRaw"] = latest["fcfRaw"]
    dcf["latestSbc"] = latest["sbc"]
    dcf["avgFcf3y"] = avg_fcf
    dcf["avgFcf3yRaw"] = avg_fcf_raw
    dcf["weightedFcf3y"] = w_fcf
    dcf["normalizedFcf"] = w_fcf
    dcf["fcfWeights"] = DCF_FCF_WEIGHTS.get(len(years))
    dcf["ocfTag"] = fx["ocfTag"]
    dcf["capexTag"] = fx["capexTag"]
    dcf["sbcTag"] = fx.get("sbcTag")
    dcf["sbcMissingYears"] = fx.get("sbcMissingYears") or []
    dcf["fcfSource"] = "SEC XBRL(companyfacts, 10-K/20-F) · SBC 차감"
    dcf["methodology"] = DCF_METHODOLOGY
    if fx.get("note"):
        dcf["notes"].append(fx["note"])
    if dcf["sbcMissingYears"]:
        miss = dcf["sbcMissingYears"]
        dcf["notes"].append("SBC 미공시(0 가정)" + (" — FY" + ", FY".join(str(y) for y in miss) if miss else ""))

    # ---- 비지배지분(NCI): SEC XBRL 최신 instant 값(장부가) — FCFE 지분가치 = PV − NCI
    nci_info = extract_nci(nci_facts, dt.date.today())
    dcf["nci"] = nci_info["value"]
    dcf["nciEnd"] = nci_info["end"]
    dcf["nciTag"] = nci_info["tag"]
    dcf["nciFlag"] = nci_info["flag"]
    if nci_info["flag"] == "stale":
        dcf["notes"].append(f"NCI 확인 필요 — 최신 공시 기준일 {nci_info['end']} (2년 초과 스테일 · 마지막 값 "
                            f"${nci_info['value']/1e9:,.2f}B 차감)")

    if w_fcf <= 0:
        dcf["reason"] = "최근 3년 가중평균 FCF(SBC 차감) 적자 — DCF 부적합 · S-RIM 권장"
        dcf["excludeCode"] = "negfcf"
        return entry
    if latest["fcf"] <= 0:
        dcf["notes"].append(f"최근 회계연도(FY{latest['fy']}) FCF(SBC 차감) ${latest['fcf']/1e9:,.1f}B 적자 — "
                            "CapEx·SBC 영향으로 보고, 3년 가중평균(50:30:20) 정상화 FCF를 사용")
    elif latest["fcf"] < w_fcf * 0.8:
        dcf["notes"].append(f"최근 회계연도 FCF(SBC 차감) ${latest['fcf']/1e9:,.1f}B가 "
                            f"3년 가중평균(50:30:20)보다 {(1-latest['fcf']/w_fcf)*100:.0f}% 낮아 정상화 FCF 사용")

    if dcf["cash"] is None or dcf["debt"] is None:
        dcf["notes"].append("순현금 구성요소 일부 없음 — 없는 항목은 0으로 처리")
    net_cash = (dcf["cash"] or 0.0) - (dcf["debt"] or 0.0)
    dcf["netCash"] = net_cash
    shares = dcf.get("shares")
    if not shares:
        dcf["reason"] = "주식수(시총 ÷ 주가)를 확인할 수 없어 DCF 보류"
        dcf["excludeCode"] = "noshares"
        return entry

    # ---- 성장률: 컨센서스 EPS 성장률(0y → +1y) · 하한 없음 · 상한 15% 캡 (G3)
    trend = (qs.get("earningsTrend") or {}).get("trend") or []
    eps = {}
    for row in trend:
        if row.get("period") in ("0y", "+1y"):
            v = _raw((row.get("earningsEstimate") or {}).get("avg"))
            if v is not None:
                eps[row["period"]] = {"eps": float(v), "endDate": row.get("endDate")}
    g_raw, basis = None, None
    if "0y" in eps and "+1y" in eps and eps["0y"]["eps"] > 0 and eps["+1y"]["eps"] > 0:
        g_raw = (eps["+1y"]["eps"] / eps["0y"]["eps"] - 1) * 100
        basis = (f"컨센서스 EPS 성장률 {g_raw:+.1f}% ({fy_label_en(eps['0y']['endDate'])} "
                 f"${eps['0y']['eps']:.2f} → {fy_label_en(eps['+1y']['endDate'])} ${eps['+1y']['eps']:.2f})")
    elif len(years) >= 2 and years[0]["fcf"] > 0 and years[-1]["fcf"] > 0:
        n = len(years)
        g_raw = ((years[-1]["fcf"] / years[0]["fcf"]) ** (1 / (n - 1)) - 1) * 100
        basis = f"컨센서스 EPS 없음 → 최근 {n}년 FCF CAGR {g_raw:+.1f}% 대체"
    else:
        g_raw = 5.0
        basis = "컨센서스·과거 FCF 추세 없음 → 기본 5.0% 가정"
    cap = DCF_GROWTH_CAP
    base_g = round(min(cap["baseMax"], g_raw), 2)          # G3: 하한 없음 · 상한 15% 캡
    best_g = round(min(base_g + cap["spread"], cap["bestMax"]), 2)
    worst_g = round(base_g - cap["spread"], 2)             # G3: 하한 없음
    dcf["growthBasePct"] = base_g
    dcf["growthBestPct"] = best_g
    dcf["growthWorstPct"] = worst_g
    dcf["growthRawPct"] = round(g_raw, 2)
    dcf["growthBasis"] = basis
    if g_raw > cap["baseMax"]:
        dcf["notes"].append(f"컨센서스 성장률 {g_raw:.1f}%는 상한 {cap['baseMax']:.0f}%로 캡 적용")
    elif g_raw < 0:
        dcf["notes"].append(f"역성장 이상치 — 컨센서스 EPS 성장률 {g_raw:.1f}% (하한 없이 적용 · 0y→+1y 역성장)")

    # ---- 시나리오 Best · Base · Worst
    r = us_ke / 100.0
    scenarios = {
        "worst": (worst_g, DCF_TERMINAL_GROWTH["worst"]),
        "base": (base_g, DCF_TERMINAL_GROWTH["base"]),
        "best": (best_g, DCF_TERMINAL_GROWTH["best"]),
    }
    sc_out = {}
    nci_val = dcf.get("nci") or 0.0
    for k, (g, tgr) in scenarios.items():
        ev, pv_exp, pv_tv = dcf_ev(w_fcf, g / 100.0, tgr / 100.0, r)
        eqv = ev - nci_val                   # G3 FCFE: 지분가치 = 현재가치(PV) − NCI (순현금 가감 없음)
        fair = eqv / shares
        gap = (fair - price) / price * 100 if price > 0 and fair > 0 else None
        sc_out[k] = {"growthPct": g, "terminalGrowthPct": tgr, "ev": ev, "pvExplicit": pv_exp,
                     "pvTerminal": pv_tv, "equityValue": eqv, "fair": fair, "gapPct": gap}
    fair_w, fair_b, fair_bs = sc_out["worst"]["fair"], sc_out["base"]["fair"], sc_out["best"]["fair"]
    if fair_b is None or fair_b <= 0:
        dcf["reason"] = "FCFE 지분가치(PV − NCI)가 0 이하 — DCF 부적합 · S-RIM 권장"
        dcf["excludeCode"] = "negfair"
        return entry
    m100, m90, m80 = fair_b, fair_b * DCF_MARGINS["m90"], fair_b * DCF_MARGINS["m80"]
    dcf["scenarios"] = sc_out
    dcf["fairWorst"], dcf["fairBase"], dcf["fairBest"] = fair_w, fair_b, fair_bs
    dcf["margin100"], dcf["margin90"], dcf["margin80"] = m100, m90, m80

    def gap_of(v):
        return (v - price) / price * 100 if price > 0 and v is not None and v > 0 else None
    dcf["gapWorstPct"], dcf["gapBasePct"], dcf["gapBestPct"] = gap_of(fair_w), gap_of(fair_b), gap_of(fair_bs)
    dcf["gap100Pct"], dcf["gap90Pct"], dcf["gap80Pct"] = gap_of(m100), gap_of(m90), gap_of(m80)

    # ---- 참고 배지 (본 공식 미반영 · 판정은 qualify 그대로)
    badges = list(watch.get("badges") or [])   # 직접 추가 종목의 주의 배지가 먼저
    if g_raw < 0:
        badges.append("역성장 이상치")
    if dcf.get("nciFlag") == "stale":
        badges.append("NCI 확인 필요")
    if mc > 0:
        dcf["netCashPct"] = round(net_cash / mc * 100, 2)
        dcf["netDebtPct"] = round(-net_cash / mc * 100, 2)
        if dcf["netCashPct"] >= DCF_EXCESS_CASH_PCT:
            badges.append("초과현금 참고")
            dcf["notes"].append(f"초과현금 참고 — 순현금/시총 {dcf['netCashPct']:.1f}% (FCFE 공식 미반영 · 판정 미포함)")
        if dcf["netDebtPct"] >= DCF_HIGH_DEBT_PCT:
            badges.append("부채 주의")
            dcf["notes"].append(f"부채 주의 — 순차입/시총 {dcf['netDebtPct']:.1f}% (참고 배지 · 단독 판정 금지)")
    dcf["badges"] = badges

    q = {
        "base": bool(price <= m100),
        "m90": bool(price <= m90),
        "m80": bool(price <= m80),
        "worst": bool(fair_w is not None and price <= fair_w),
    }
    dcf["qualify"] = q
    if q["worst"]:
        code, tag = "worst", "Worst 이하 · 최강 안전마진"
    elif q["m80"]:
        code, tag = "m80", "80% 이하 · 강한 안전마진"
    elif q["m90"]:
        code, tag = "m90", "90% 이하 · 안전마진"
    elif q["base"]:
        code, tag = "m100", "100% 이하 · 적정가 이하"
    else:
        code, tag = "over", "고평가 · Base 초과"
    dcf["statusCode"], dcf["statusTag"] = code, tag
    dcf["applicable"] = True
    dcf["excludeCode"] = None
    return entry


# ---------------------------------------------------------------- 5) 조립
def main():
    global USE_CACHE
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--no-cache", action="store_true")
    ap.add_argument("--kr", type=int, default=KR_TOP_N)
    ap.add_argument("--us", type=int, default=US_TOP_N)
    ap.add_argument("--dcf-top", type=int, default=US_DCF_TOP_N)
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()
    USE_CACHE = not args.no_cache
    t0 = time.time()
    today = dt.date.today()
    this_year = today.year

    log("· 할인율 수집")
    try:
        ke_kr = fetch_ke_kr()
    except Exception as e:  # noqa: BLE001
        NOTES.append(f"KIS 할인율 실패: {e}")
        ke_kr = None
    try:
        ke_us = fetch_ke_us()
    except Exception as e:  # noqa: BLE001
        NOTES.append(f"미국 할인율 실패: {e}")
        ke_us = None
    log(f"  KR Ke {ke_kr and ke_kr['valuePct']}% / US Ke {ke_us and ke_us['valuePct']}%")

    log("· 지수 수집")
    indices = fetch_indices()

    log("· 한국 시총 상위 수집")
    kr_list = kr_top(args.kr)
    log(f"  {len(kr_list)}종목: " + ", ".join(x["name"] for x in kr_list[:5]) + " ...")

    log("· 미국 시총 상위 수집")
    us_list = us_top(args.us)[:args.us]              # S-RIM 미국 TOP 30 (기존 유니버스 유지)
    us_pool = us_top(max(args.us, args.dcf_top), dedupe="company")   # FCF DCF 풀 — 회사명 기준 중복 제거
    log(f"  S-RIM {len(us_list)}종목: " + ", ".join(x["symbol"] for x in us_list[:5]) + " ...")
    log(f"  DCF 풀 {min(args.dcf_top, len(us_pool))}종목 + AI 체인 {len(AI_ONLY_SYMBOLS)}곳 + 직접 추가 {len(WATCH_SYMBOLS)}곳")

    stocks = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(kr_detail, it, this_year): ("KR", it) for it in kr_list}
        futs.update({ex.submit(us_detail, it): ("US", it) for it in us_list})
        for f in concurrent.futures.as_completed(futs):
            kind, it = futs[f]
            try:
                s = f.result()
            except Exception as e:  # noqa: BLE001
                NOTES.append(f"{kind} {it.get('code') or it.get('symbol')} 수집 실패: {e}")
                continue
            s["market"] = kind
            s["ke"] = (ke_kr or {}).get("valuePct") if kind == "KR" else (ke_us or {}).get("valuePct")
            stocks.append(s)
    stocks.sort(key=lambda s: (s["market"] != "KR", -(s.get("marketCapEok") or 0) if s["market"] == "KR" else -(s.get("marketCap") or 0)))

    # ---- FCF DCF 유니버스: 미국 시총 TOP 50 + AI 밸류체인(중복 제거·이중 태그)
    log("· FCF DCF 유니버스 수집 (미국 TOP " + str(args.dcf_top) + " + AI 밸류체인)")
    dcf_items, dcf_seen = [], set()
    for i, it in enumerate(us_pool[:args.dcf_top]):
        d = dict(it)
        d["_rank"] = i + 1
        d["_groups"] = ["TOP50"]
        d["_theme"] = AI_CHAIN_THEMES.get(it["symbol"])
        if d["_theme"]:
            d["_groups"].append("AI")
        dcf_items.append(d)
        dcf_seen.add(it["symbol"])
    for sym in AI_ONLY_SYMBOLS:
        if sym in dcf_seen:
            continue  # 이미 TOP 50에 있으면 중복 편입 금지(위에서 AI 태그 완료)
        q = us_quote(sym)
        if not q:
            NOTES.append(f"DCF AI 밸류체인 {sym} 시세 수집 실패")
            continue
        q["_rank"] = None
        q["_groups"] = ["AI"]
        q["_theme"] = AI_CHAIN_THEMES.get(sym)
        dcf_items.append(q)
        dcf_seen.add(sym)
    for sym, meta in WATCH_SYMBOLS.items():
        if sym in dcf_seen:
            continue  # TOP 50·AI에 이미 들어 있으면 중복 편입 금지(위에서 그룹 부여 완료)
        q = us_quote(sym)
        if not q:
            NOTES.append(f"DCF 직접 추가(WATCH) {sym} 시세 수집 실패")
            continue
        q["_rank"] = None
        q["_groups"] = [meta.get("group") or "WATCH"]
        q["_theme"] = meta.get("theme")
        q["_watch"] = meta
        dcf_items.append(q)
        dcf_seen.add(sym)
    dcf_entries = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(us_dcf_entry, it, (ke_us or {}).get("valuePct")): it for it in dcf_items}
        for f in concurrent.futures.as_completed(futs):
            it = futs[f]
            try:
                dcf_entries.append(f.result())
            except Exception as e:  # noqa: BLE001
                NOTES.append(f"DCF {it.get('symbol')} 수집 실패: {e}")
    dcf_entries.sort(key=lambda e: (0 if e.get("rank") else 1, e.get("rank") or 0, -(e.get("marketCap") or 0)))

    def _cnt(pred):
        return sum(1 for e in dcf_entries if pred(e))
    dcf_summary = {
        "total": len(dcf_entries),
        "top50": _cnt(lambda e: "TOP50" in e["groups"]),
        "ai": _cnt(lambda e: "AI" in e["groups"]),
        "watch": _cnt(lambda e: "WATCH" in e["groups"]),
        "applicable": _cnt(lambda e: e["dcf"].get("applicable")),
        "excluded": _cnt(lambda e: not e["dcf"].get("applicable")),
        "leBase": _cnt(lambda e: e["dcf"].get("applicable") and e["dcf"]["qualify"]["base"]),
        "le90": _cnt(lambda e: e["dcf"].get("applicable") and e["dcf"]["qualify"]["m90"]),
        "le80": _cnt(lambda e: e["dcf"].get("applicable") and e["dcf"]["qualify"]["m80"]),
        "leWorst": _cnt(lambda e: e["dcf"].get("applicable") and e["dcf"]["qualify"]["worst"]),
    }
    log(f"  DCF {dcf_summary}")


    # 표준화
    for s in stocks:
        if s["market"] == "KR":
            s["marketCap"] = (s.get("marketCapEok") or 0) * 1e8
            s["prefMarketCap"] = (s.get("prefMarketCapEok") or 0) * 1e8
            s["equity"] = (s.get("equityEok") or 0) * 1e8
            s["price"] = s.get("price") or 0
        s.pop("marketCapEok", None)
        s.pop("equityEok", None)
        s.pop("prefMarketCapEok", None)
        s["fiscalYear"] = this_year
        s["hasEstimates"] = bool((s.get("roe") or {}).get("y0"))
        if not s.get("shares"):
            NOTES.append(f"{s['ticker']} 발행주식수 없음")

    payload = {
        "generatedAt": dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).isoformat(timespec="seconds"),
        "asOfDate": today.isoformat(),
        "title": "S-RIM Valuation Lab",
        "rates": {"kr": ke_kr, "us": ke_us},
        "indices": indices,
        "stocks": stocks,
        "counts": {"kr": sum(1 for s in stocks if s["market"] == "KR"),
                   "us": sum(1 for s in stocks if s["market"] == "US")},
        "dcf": {
            "generatedAt": dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).isoformat(timespec="seconds"),
            "asOfDate": today.isoformat(),
            "title": "FCF DCF — 미국 시총 TOP 50 · AI 밸류체인",
            "methodology": DCF_METHODOLOGY,
            "summary": dcf_summary,
            "params": {
                "discountRatePct": (ke_us or {}).get("valuePct"),
                "discountRateBasis": "US Ke = 미 10년물 ^TNX + ERP 5.0%p (S-RIM과 동일)",
                "horizonYears": DCF_HORIZON_YEARS,
                "fadeModel": "5+5",
                "fadeYears": DCF_FADE_YEARS,
                "terminalGrowthPct": dict(DCF_TERMINAL_GROWTH),
                "terminalGrowthBasePct": DCF_TERMINAL_GROWTH["base"],
                "growthFloorPct": None,
                "growthCapPct": DCF_GROWTH_CAP["baseMax"],
                "growthCap": dict(DCF_GROWTH_CAP),
                "growthRule": "컨센서스 EPS 성장률(0y→+1y) · 하한 없음 · 상한 15% 캡 · g<0은 '역성장 이상치' 배지",
                "nci": ("NCI = SEC XBRL companyfacts us-gaap:MinorityInterest / ifrs-full:NoncontrollingInterests "
                        "최신 instant 값(장부가) 차감 · 최신값(>0) 차감 / 태그 부재·0은 0 / "
                        "2년 초과 스테일은 마지막 값 차감 + 'NCI 확인 필요' 배지"),
                "nciStaleDays": DCF_NCI_STALE_DAYS,
                "badges": {
                    "역성장 이상치": "컨센서스 EPS 성장률(0y→+1y) < 0 — 하한 없이 적용",
                    "NCI 확인 필요": "NCI 최신 공시 기준일이 2년 초과 스테일 — 마지막 값 차감",
                    "초과현금 참고": f"순현금/시총 ≥ {DCF_EXCESS_CASH_PCT:.0f}% — 본 공식 미반영(참고)",
                    "부채 주의": f"순차입/시총 ≥ {DCF_HIGH_DEBT_PCT:.0f}% — 참고 배지 · 단독 판정 금지",
                },
                "margins": {"m100": 1.0, "m90": DCF_MARGINS["m90"], "m80": DCF_MARGINS["m80"]},
                "fcf": ("FCF = 영업현금흐름(OCF) − 설비투자(CapEx) − 주식보상(SBC) · "
                        "정상화 FCF₀ = 최근 3개 회계연도 가중평균 50:30:20 "
                        "(0.20×FY-2 + 0.30×FY-1 + 0.50×최신FY · 2개년 0.35/0.65 · 1개년 1.00)"),
                "fcfWeights": {"3y": [0.20, 0.30, 0.50], "2y": [0.35, 0.65], "1y": [1.0]},
                "sbc": ("SBC = SEC XBRL ShareBasedCompensation 우선, 없으면 AllocatedShareBasedCompensationExpense · "
                        "미공시 연도는 0 가정(notes에 'SBC 미공시(0 가정)' 표기)"),
                "formula": ("FCFE: 1~5년 FCF₀×(1+g)^t → 6~10년 g→tgr 선형 둔화(5+5) → "
                            "Σ FCF_t ÷ (1+r)^t (t=1..10) + [FCF₁₀×(1+tgr) ÷ (r−tgr)] ÷ (1+r)^10 · "
                            "지분가치 = 현재가치(PV) − 비지배지분(NCI) · 적정주가 = 지분가치 ÷ 주식수 (순현금 가감 없음)"),
                "methodology": DCF_METHODOLOGY,
                "gap": "Gap% = (적정주가 − 현재가) ÷ 현재가 × 100 (S-RIM과 동일)",
                "statusRules": [
                    "Worst 이하 = 현재가 ≤ Worst 시나리오 적정가 (최강 안전마진)",
                    "80% 이하 = 현재가 ≤ Base 적정가 × 0.80 (강한 안전마진)",
                    "90% 이하 = 현재가 ≤ Base 적정가 × 0.90 (안전마진)",
                    "100% 이하 = 현재가 ≤ Base 적정가 (적정가 이하)",
                    "고평가 = 현재가 > Base 적정가",
                ],
                "groups": {"TOP50": "미국 시총 상위 50 (미국 본토 거래소·USD 재무제표 기업)",
                           "AI": "AI 밸류체인 핵심 기업 (TOP 50 안과 밖 포함, 중복은 이중 태그)",
                           "WATCH": "직접 추가 — 사용자 요청으로 시총 TOP 50·AI 밸류체인 밖에서 편입한 종목 (UNH)"},
                "sources": [
                    "미국 시세·시총·컨센서스 EPS: Yahoo Finance",
                    "OCF·CapEx·SBC 3개년: SEC XBRL companyfacts (10-K/20-F)",
                    "비지배지분(NCI) 최신 instant 값: SEC XBRL companyfacts (MinorityInterest / NoncontrollingInterests)",
                    "현금·단기금융자산·총차입금(참고 배지용): Yahoo Finance financialData (totalCash, totalDebt)",
                    "할인율: Yahoo Finance ^TNX(미 10년물) + ERP 5.0%p",
                ],
            },
            "universe": dcf_entries,
        },
        "notes": NOTES,
        "method": {
            "excess": "초과이익 = B0 × (ROE − Ke)",
            "value": "기업가치 = B0 + 초과이익 × [w / (1 + Ke − w)]",
            "common": "기업가치_보통주 = 기업가치 − 우선주 시총",
            "fair": "적정주가 = 기업가치_보통주 ÷ (발행주식수 − 자기주식수)",
            "gap": "Gap% = (적정주가 − 현재가) ÷ 현재가 × 100",
        },
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    log(f"· 저장 {args.out} ({os.path.getsize(args.out)/1024:.0f}KB, {time.time()-t0:.0f}s)")
    log(f"· 종목 {payload['counts']}, 지수 {len(indices)}, 경고 {len(NOTES)}")


if __name__ == "__main__":
    main()
