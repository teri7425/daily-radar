# TradingAgents — 4인 AI 리서치 데스크

TauricResearch/TradingAgents의 개념(역할 분담 에이전트의 토론 → 종합 판단)을 스마트폰용 웹앱으로 옮긴 시안입니다.
기업·거시·퀀트·리스크 네 관점의 AI 애널리스트가 한 종목을 토론하고 최종 리서치 리포트를 만듭니다.

> 공부·리서치 참고용입니다. 투자 권유나 매수·매도 추천이 아닙니다.

## 화면

| 탭 | 내용 |
| --- | --- |
| 후보 | 검색창(티커·종목코드·한글명·영문명·초성) + 필터 6개(전체 154 · 한국 시총 50 · 미국 시총 100 · S-RIM 저평가 12 · Moat & Value 6 · 성장 산업 9) + "더 보기" 24개씩 |
| 토론 | 선택 종목의 실측 카드(현재가·시총·PER·PBR·ROE·MA·RSI·괴율 등) → 4개 에이전트 카드(순차 실행) → 최종 리포트(관점·점수·찬반표·체크포인트) |
| 보관함 | localStorage 저장 리포트 30건, 마크다운 복사·MD/JSON 내려받기, 전체 JSON 내보내기 |
| 설정 | Gemini API 키(localStorage), 모델 폴백 순서, 데이터 기준·출처, 초기화 |

종목을 고르면 카드 아래 **"4인 토론에 주입될 실측 데이터 보기"**에서 프롬프트에 들어갈 숫자 원문을 그대로 확인할 수 있습니다.

## 데이터 (154종목 = 한국 50 + 미국 100 + α 4)

`assets/universe.json`(원본) → `scripts/build_data.py` → `assets/data.js` 순서로 생성합니다.

```bash
python3 scripts/fetch_universe.py     # 네이버·나스닥·Yahoo 실측 수집 (30분 캐시)
python3 scripts/build_data.py         # 거시·풀·별칭 합쳐 data.js 생성
```

| 항목 | 출처 |
| --- | --- |
| 한국 시총 순위 | 네이버 금융 시가총액 순위(코스피+코스닥, 보통주) · 2026-12-04 장중 |
| 한국 시세·PER·PBR·EPS·배당·외인·52주 | 네이버 금융 `m.stock.naver.com` 종목 통합 API |
| 한국 목표주가 | 네이버 리서치 컨센서스(추천 4.0 기준 등) |
| 한국 일봉(MA50/200·RSI14·수익률) | `api.finance.naver.com/siseJson` 일봉 |
| 미국 시총 순위 | 나스닥 스크리너 — **미국 기업 보통주만**(ADR·ADS·ETF·펀드 제외, 같은 회사 복수 클래스는 큰 쪽만) |
| 미국 시세·PER·PBR·ROE·EPS·배당·목표주가·애널리스트 | Yahoo Finance quoteSummary |
| 미국 일봉 | Yahoo Finance chart(2년) |
| S-RIM 적정가 | `../valuation-lab/data/valuation.json`(2026-12-04 06:03 생성) 60종목 그대로 + 그 밖은 같은 산식으로 자체 계산 |
| 해자·공정가치 | `../stock-lab/index.html` Moat & Value 6종목 (모닝스타 등급·공정가치·불확실성) |
| 거시 | Macro Desk·아침 브리핑(12/3 종가) + 네이버/Yahoo 실시간(12/4 장중) |

### S-RIM

valuation-lab과 같은 식입니다.
`초과이익 = B0 × (ROE − Ke)`, `기업가치 = B0 + 초과이익 × w/(1+Ke−w)`, `적정주가 = (기업가치 − 우선주 시총) ÷ (발행주식수 − 자기주식수)`, 기본 `w = 0.8`.
- 한국 Ke = KR BBB- 5년(10.56%), 미국 Ke = 미 10년 + ERP 5.0%p(10.08%).
- valuation.json에 없는 종목은 WISEfn(한국)·Yahoo(Yahoo 재무) 값으로 같은 식을 계산하고 `srim.src`에 출처를 남깁니다.
- **신뢰 낮음 표시**: B0가 주가의 12% 미만(자사주 매입으로 장부자본 왜곡), ROE 60% 초과(지분법·사이클 정점), ROE 0 이하. 이 종목은 "S-RIM 저평가" 필터에서 제외하고 카드에 사유를 표시합니다.
- ROE가 없는 종목(자기자본 음수: ABBV·MCD·MO·PM·DELL·LOW·SBUX·MCK 등)은 `ROE 없음 — 자기자본 음수`로 표시하고 S-RIM을 만들지 않습니다.

## Gemini 호출

- 브라우저에서 `generativelanguage.googleapis.com/v1beta`로 직접 호출합니다. 키는 서버로 가지 않습니다.
- 모델 폴백: `gemini-3.8-flash → gemini-3.5-flash-lite → gemini-3.6-flash → gemini-2.5-flash-lite` (404·429·503·빈 응답 시 다음 모델).
- 최종 종합 단계는 `responseMimeType: application/json` + 스키마로 받고, 실패하면 스키마 없이 재시도 후 JSON을 파싱합니다.
- 400·403은 키/요청 문제로 보고 즉시 중단합니다.

## PWA

`manifest.json`(`start_url: "./"`, `scope: "./"`, `display: "standalone"`, 192/512 `any` 아이콘) + `mobile-web-app-capable` 메타.
`fluent-english`와 같은 방식으로 서비스 워커 없이 구성했습니다. Chrome에서 열면 "앱 설치 / 바로가기 만들기"를 선택할 수 있습니다.

## 파일

```
index.html              화면
manifest.json           PWA 매니페스트
icon-180/192/512.png    앱 아이콘 (downloads/tradingagents-icon-master.png 리사이즈)
assets/app.css          맥킨지 블랙&그린 스타일
assets/app.js           검색·필터·토론·저장·내보내기 로직
assets/data.js          생성물 — 종목 154·거시·풀·별칭 (직접 고치지 말 것)
assets/universe.json    생성물 — 수집 원본(출처·경고 포함)
assets/presets.js       API 키 없이 보는 사전 토론 리포트 3건(현대차·TSMC·한미반도체, 12/3 기준)
scripts/fetch_universe.py   실측 수집기
scripts/build_data.py       data.js 빌더
_qa_universe.py         390×844 QA — 카운트·검색·필터·필드 누락·오버플로·프롬프트
_qa_mock_debate.py      390×844 QA — Gemini 모의 응답으로 4인 토론·최종 리포트
```

## 검증 (2026-12-04, 390×844)

- 종목 수: 한국 50 · 미국 100 · α 4 = 154, MU 포함(미국 15위) — `MU` 검색 시 1순위.
- 필터: 전체 154 / 한국 50 / 미국 100 / S-RIM 12 / Moat 6 / 성장 9, 목록은 24개씩 + "더 보기".
- 검색: `MU` · `삼성전자` · `005930` · `ㅅㅅㅈ` · `마이크론` 모두 즉시 매칭.
- 프롬프트: MU 선택 시 761.10달러·PER 10.24/3.73·PBR 6.22·ROE 88.26·EPS 74.33/203.89·목표가 1,499.69·MA50 862.36·MA200 783.94·RSI 50.8·52주 221.69~1,255·1년 +217.8%·S-RIM 559.26이 4인 프롬프트와 최종 프롬프트에 모두 포함됨을 확인.
- 모의 Gemini 응답으로 4개 에이전트 완료 → 최종 리포트(관점·4행 표·체크포인트 4개) 렌더 확인.
- 콘솔 오류 0, 가로 오버플로 0px, 그린 텍스트 12px 이상 유지.
