# English Daily Studio — 오늘의 3문장

`https://teri7425.github.io/daily-radar/english-daily/?v=1`

매일 날짜 기준으로 **3문장**(소리튠 여행·실전 ① / 유창한 영어회화 1 공식 ② / Echo & Recall 회상 ③)을
자동 선정해 4개국 억양·5회 반복으로 연습하고, 3문장을 모두 마치면 **`3초 퀵 투두`·`Morning Command`의
「오늘의 영어회화 3문장」 루틴을 자동 체크**하는 단일 HTML 앱입니다.

## 파일
| 파일 | 역할 |
|---|---|
| `app.template.html` | 앱 원본(마크업·CSS·JS). `/*__EDS_DATA__*/` 자리에 문장 풀이 들어갑니다. |
| `build.py` | 원본 3앱 데이터를 읽어 `data.json`·`index.html` 생성 |
| `data.json` | 문장 풀(소리튠 185 · 유창한 1,107 · Echo 30 = 1,322문장) |
| `index.html` | 배포본(데이터 내장 단일 HTML) |
| `make-icons.py` | `icon-180/192/512.png` 생성 |
| `manifest.json` | `start_url: "./"`, `scope: "./"`, `display: "standalone"` (sw.js 없음) |

```bash
cd repos/daily-radar/english-daily && python3 build.py && python3 make-icons.py
```

## 데이터 출처 (그대로 읽어옵니다)
- ① `../soritune-video/data.json` — 소리튠 해외여행 영어 영상 원본 4편 185문장
- ② `../fluent-english/assets/data/parts.js` — 《유창한 영어회화를 꼭 원하는 분 1》 107장 공식 문장(84자 이하)
- ③ `../echo-recall/index.html` — `TRACKS` 3트랙 30카드 (`**`·`/` 표시만 제거)

## 저장 키
- 이 앱: `eds_v1` — `{shuffle, showKo, speed, accents:{sori,flu,echo}, days:{ "YYYY-MM-DD": {picks:[3], done:{id:ts}, full:ts} }}`
- 루틴 연동: `quick_todo_routine_v1` (3초 퀵 투두·Morning Command와 **같은 스키마 v2**)
  - `routines.daily.steps[]` 중 `text === "오늘의 영어회화 3문장"` 단계의 `done`·`doneAt`을 켭니다.
  - `resetKey`가 오늘이 아니면 두 앱과 같은 규칙(전 단계 초기화 후 오늘로)으로 먼저 정리합니다.
  - 단계가 없으면 `브리핑` 단계 뒤에 새로 넣고, `weekly`·직접 추가한 단계·순서는 건드리지 않습니다.
- 같은 오리진(`teri7425.github.io/daily-radar`)에서만 동작합니다. 퀵 투두를 이미 열어 둔 탭은 새로고침해야 반영됩니다.

## 검증 (2026-12-11, Playwright 390×844)
- 콘솔·페이지 에러 0, 가로 넘침 0, 12px 미만 그린 텍스트 0
- 3문장 체크 → `quick_todo_routine_v1` 자동 완료 → 퀵 투두 `1/5`·Morning Command `1/5`에서 체크 확인
- `lock.js`: 비-localhost 호스트에서 잠금 오버레이 표시 / 해제 해시가 있으면 통과
- 5회 반복 카운터 `1/5 → 5/5 → 0/5`, 억양 전환·0.8x/1.0x·뜻 가리기·새 3문장 뽑기 동작
