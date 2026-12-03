# DeepTutor English — AI 개인 영어 과외

`HKUDS/DeepTutor`의 "lifelong personalized tutoring" 컨셉을 케인리님의 스마트폰(390px)에 맞춘 단일 페이지 웹앱으로 옮긴 버전입니다. 내 영어 자료를 1:1 과외로 바꾸고, 실전 퀴즈로 꺼내 쓰고, 약점 표현을 복습 노트에 쌓습니다.

- 주소: https://teri7425.github.io/daily-radar/deep-tutor/
- 설치: Chrome에서 주소를 열고 `앱 설치` 또는 `웹페이지 바로가기` 선택 (manifest + 192/512 아이콘, `sw.js` 없음)

## 탭

1. **튜터링** — 내장 레슨 3종(스페인 여행 회화·비즈니스 이메일·뉴스 기사)이 API 키 없이 바로 동작합니다. 자료를 붙여넣으면 문장·단어 추출로 로컬 과외를 만들고, Gemini 키가 있으면 뜻·뉘앙스·문법까지 채운 AI 과외를 만듭니다. 레슨은 `자료 읽기 → 핵심 표현 → 뉘앙스·문법 → 1:1 질문` 4단계입니다.
2. **실전 퀴즈** — 범위(전체/최근/레슨별/약점 표현)와 유형(빈칸·영작·뉘앙스·혼합)을 골라 출제합니다. 즉시 채점, 모범 답안, 해설을 보여 주고 틀린 표현은 약점 카드로 저장합니다. Gemini 키가 있으면 AI가 새 문제를 만듭니다.
3. **복습 노트** — 학습 이력, 레슨별 마스터리, 약점 카드(US/UK 발음), JSON 백업·복원.

## AI

- Gemini API 키를 설정 시트에서 저장합니다(`localStorage`의 `deeptutor_v1`).
- 모델 자동 폴백: `gemini-3.8-flash → gemini-3.5-flash-lite → gemini-3.6-flash → gemini-2.5-flash-lite` (404·429·503에서 다음 모델로 재시도).
- 키가 없으면 체험 모드로 동작하며, 모든 핵심 기능(내장 레슨·퀴즈·복습)은 그대로 쓸 수 있습니다.
- 키와 학습 기록은 브라우저 밖으로 나가지 않습니다. 백업 JSON에는 키를 넣지 않습니다.

## 파일

- `index.html` — 화면 구조
- `assets/styles.css` — 맥킨지 블랙&그린 톤 (`#070B09`, `#34E0A1`, 그린 텍스트 12px 이상)
- `assets/data.js` — 내장 레슨 3종(24표현) 데이터
- `assets/app.js` — 상태·과외·퀴즈·노트·AI 로직
- `manifest.json`, `icon-180/192/512.png`, `assets/favicon.png` — PWA
- `_qa.py` — 390×844 Playwright 검증(50개 체크)

## 검증

```
LD_LIBRARY_PATH=/workspace/qa/libs python3 _qa.py
```

390×844에서 콘솔 오류 0, 가로 오버플로 0, 그린 텍스트 12px 이상, 3탭·4단계 레슨·퀴즈·오답노트·설정·로컬 자료·AI 폴백(모의 404/429/200)·JSON 백업을 확인합니다.

## 데이터

`localStorage` 키 `deeptutor_v1` 하나에 진행도·내 자료·이력·오답·채팅·설정을 저장합니다. 서버나 외부 저장소로 보내지 않습니다.
