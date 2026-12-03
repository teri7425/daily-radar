# TradingAgents — 4인 AI 리서치 데스크

TauricResearch/TradingAgents의 개념(역할 분담 에이전트의 토론 → 종합 판단)을 스마트폰용 웹앱으로 옮긴 시안입니다.
기업·거시·퀀트·리스크 네 관점의 AI 애널리스트가 한 종목을 토론하고 최종 리서치 리포트를 만듭니다.

> 공부·리서치 참고용입니다. 투자 권유나 매수·매도 추천이 아닙니다.

## 화면

| 탭 | 내용 |
| --- | --- |
| 후보 | S-RIM 저평가 11종목 · Moat & Value 6종목 · 성장 산업 9종목 + 티커/기업명 직접 입력 |
| 토론 | 4개 에이전트 카드(순차 실행) + 최종 리포트(관점·점수·찬반표·체크포인트) |
| 보관함 | localStorage 저장 리포트, 마크다운 복사·MD/JSON 내려받기, 전체 JSON 내보내기 |
| 설정 | Gemini API 키(localStorage), 모델 폴백 순서, 데이터 기준, 초기화 |

## 데이터

- **S-RIM 적정가**: `../valuation-lab/data/valuation.json` (2026-12-03 06:02 생성). 공식은 valuation-lab과 동일합니다.
  `초과이익 = B0 × (ROE − Ke)`, `기업가치 = B0 + 초과이익 × w/(1+Ke−w)`, `적정주가 = (기업가치 − 우선주 시총) ÷ (발행주식수 − 자기주식수)`, 기본 `w = 0.8`, ROE는 2026E 컨센서스(y0).
- **해자·공정가치**: `../stock-lab/index.html`의 Moat & Value 6종목(엔비디아·브로드컴·알파벳·메타·TSMC·삼성전자), 모닝스타 등급·공정가치.
- **시세**: 한국 2026-12-03 15:30 KST 종가(네이버 금융), 미국 2026-12-02 16:00 ET 종가(Yahoo Finance). 기술지표(MA50/200, RSI14, 52주, 수익률)는 일봉 종가로 계산했습니다.
- **거시**: stock-lab 매크로 테이블(12/2~3).

`assets/data.js`는 위 소스에서 생성한 스냅샷입니다. 갱신하려면 같은 항목(가격·PER·PBR·기술지표·S-RIM 가정)을 다시 채우면 됩니다.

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
index.html            화면
manifest.json         PWA 매니페스트
icon-180/192/512.png  앱 아이콘 (downloads/tradingagents-icon-master.png 리사이즈)
assets/app.css        맥킨지 블랙&그린 스타일
assets/app.js         화면·토론·저장·내보내기 로직
assets/data.js        후보 종목·거시·시세 스냅샷
assets/presets.js     API 키 없이 보는 사전 토론 리포트 3건(현대차·TSMC·한미반도체)
assets/favicon.png
```

## 검증

390×844 Playwright: 콘솔 오류 0(모의 503은 폴백 테스트용), 가로 오버플로 0, 그린 텍스트 12px 미만 0,
카테고리 필터·직접 입력·종목 선택·4에이전트 토론(모의 API, 폴백 포함)·보관함·마크다운 복사 확인.
