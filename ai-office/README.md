# 🏢 케인리 AI 오피스 (`ai-office/`)

6F 대표실·비서실부터 1F 로비까지, 부서가 **무엇을 돌리고 있고 무엇이 결재를 기다리는지** 한 화면에서 보는 오피스 화면입니다.
층을 누르면 그 층의 아이소메트릭 도면·KPI·부서 보고·앱 입구가 바뀌고, 6F에서는 대표실 앞 결재 줄을 그 자리에서 승인·보류·메모할 수 있습니다.

- 주소(배포 후): `https://teri7425.github.io/daily-radar/ai-office/`
- 기준일: `Firebase /ai_office/meta.asOf` (지안이 갱신)
- 단일 `index.html` · PWA(앱 설치·웹페이지 바로가기) · 공통 비밀번호 잠금(`../lock.js`)

## 파일

| 파일 | 역할 |
|---|---|
| `index.html` | 화면 전체(스타일 + 아이소메트릭 SVG + Firebase 연동) |
| `manifest.json` | PWA 매니페스트(`start_url: ./`, `scope: ./`, `standalone`) |
| `icon-512/192/180.png`, `favicon.png` | 맞춤형 아이콘(다크 슬레이트 + 에메랄드 아이소메트릭 오피스 큐브) |
| `README.md` | 이 문서 |

## 화면 구조

- **층 안내 바 6F~1F** (모바일, `position: sticky`) / **사이드바 층 목록** (데스크톱 900px+)
- 층마다 : 층 헤더(부서장·보고 시각·`LIVE`/`DONE`) → 층 설명 → **2.5D 아이소메트릭 도면** → KPI 4칸 → 층별 본문 → 부서 보고 로그 → 이 층의 앱 링크
- **6F 본문** : 대표실 앞 결재 줄(카드별 `승인` `보류` `메모` `지시문 복사`) + 오늘 일정·이월 투두
- **5F** : 투자부 데일리 — **한국시장 / 미국시장 / 원자재 / 비트코인 4대 축** 블록(핵심 수치 + 체크포인트) + 오늘의 체크포인트 3건 + 투자 레이더·Invest Command 입구
- **4F** : 감사 5단계 게이트 현황(`/audit_studio`) · **3F** : **성장부 아이디어 추천(AI 매거진 오늘의 기획·주간 TOP 3 + 트렌드 3각도)** + 트렌드·매거진 피드 3종
- **2F** : 여행 D-Day·가족 진행 + **중1 자녀 트렌드·부모 리포트(진로·입시 / 고입 내신 / 고민·마음 / 취향·소통)** · **1F** : **AI 연구소 아이디어 추천(App Council 후보 10건 + GitHub 급상승 각도)** + 35종 앱 상태 보드

## 데이터 연동(실패 시 내장 폴백)

| 섹션 | 소스 |
|---|---|
| 5F 4대 축 | `../apps/data/today-feed.json` 의 `invest-radar`(summary 전문·stats·action·detail.sections) — 수치는 원문에서 읽고, 못 읽은 항목만 내장 12/14 값 |
| 1F 아이디어 | `../app-selector/data/ideas.json` · `../app-selector/data/github-top10.json` |
| 3F 매거진 | `../ai-magazine/data/index.json` → 최신호 `{date}.json`(highlight) + `weeks.json`(주간 TOP 3) |
| 3F 트렌드 | `../hot-trends/index.html` 의 `DATA.ideas`(3각도) |
| 2F 자녀 리포트 | 정적(12/14 조사·공개 통계). 사람 이름·학교·계정 없이 수치만 |

## Firebase RTDB 계약 (`/ai_office`)

프로젝트 `family-desk-kane`(asia-southeast1). 기존 `/family-desk` · `/quick_todo` · `/audit_studio` 규칙은 그대로 두고 `/ai_office` 읽기·쓰기만 추가했습니다.

```
/ai_office
  meta        { asOf, updatedAt, by, version }
  today       { events:[{t,n}], todos:{open, items:[...]} }
  floors      { f6..f1: { state:"LIVE"|"DONE"|"WAIT", note, at } }
  approvals   { a1..a4: { id, no, title, dept, floor, owner, risk, due, stage,
                          summary, checks:[], prompt, status:"pending"|"approved"|"hold",
                          memo, createdAt, decidedAt } }
  activity    { l0610..: { t, f:"5F", s:"LIVE"|"DONE"|"WAIT", x, d } }
```

- 앱은 `approvals/{id}`에 `status` · `memo` · `decidedAt`만 PATCH하고, 결재하면 `activity/act_*`에 한 줄을 남깁니다(되돌리면 `status:"pending"`, `decidedAt:null`).
- 부서 상태·보고 로그·오늘 일정은 **지안이 써 주면** 화면이 SSE(실시간 스트림)로 즉시 다시 그립니다. 끊기면 45초 폴링으로 대체합니다.
- Firebase가 막혀 있거나 오프라인이면 화면 안의 시드 데이터로 그대로 보이고, 상단 상태가 `오프라인 · 기기 표시`로 바뀝니다. 이때 결재는 화면에만 반영되고 토스트로 알립니다.

### 결재 줄을 새로 올리거나 갱신할 때

```js
// 예: 결재 한 건 추가
PATCH /ai_office/approvals/a5.json
{ id:"a5", no:5, title:"...", dept:"4F 업무·감사부", floor:"4F", owner:"감사부장",
  risk:"보통", due:"오늘", stage:"...", summary:"...", checks:["..."], prompt:"...",
  status:"pending", memo:"", createdAt:"2026-12-13T10:00:00+09:00", decidedAt:null }

// 예: 부서 보고 한 줄
PUT /ai_office/activity/l1040.json
{ t:"10:40", f:"4F", s:"DONE", x:"규제동향 2차 검토", d:"..." }
```

## 디자인 원칙

- 딥 슬레이트/옵시디언 바탕(`#0B1016`~`#1A2833`) + 유리 파티션·건축 도면 라인 + 고대비 에메랄드 `#34E0A1`(본문 그린 글씨 12px 이상)
- 층 도면: 등각 투영(축척 32, 방 9×7) — 유리벽·책상·모니터·화분·상태판·캐릭터·`LIVE`/`DONE`/`PENDING` 배지, 6F는 대표실 문 앞에 결재 안건 수만큼 캐릭터가 줄을 섭니다.
- 공개 저장소이므로 **실명·전화번호·이메일·계정·보유 수량·금액은 넣지 않습니다.** 호칭은 `케인리` / `대표님` / `지안 비서실장`만 씁니다.

## 검증 (2026-12-14 로컬)

390×844 Chromium: 6개 층 전환, 가로 오버플로 0px(전 층·가로 스크롤 없음), 콘솔·페이지 에러 0, `today-feed.json` 로드(5F summary 324자 전문 · 4대 축 18행), 1F 아이디어 카드 7장(App Council 3 + GitHub 4)·35종 보드, 3F 매거진 ISSUE 17·3각도, 2F 자녀 리포트 4블록, 아이디어 카드 → `../app-selector/` 이동 정상, Firebase `/ai_office` 실시간 연결(기준일 2026.12.14). 데스크톱 1024px: 4대 축 2열(334px×2). 스크린샷은 `downloads/ai-office-1214/`.

## 검증 (2026-12-13 로컬)

390×844 Chromium: 층 6개 전환, 가로 오버플로 0px(전 층·상세 패널·데스크톱), 콘솔·페이지 에러 0, `today-feed.json` 로드(5F 1·4F 1·3F 3건), Firebase `/ai_office` 실시간 연결, 승인→새로고침 후 `승인됨` 유지(PENDING 4→3), 보류 저장, 되돌리기 정상. 스크린샷은 `downloads/ai-office-preview/`.
