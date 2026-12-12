# Audit Studio — 감사 스튜디오

내부감사 5단계(핵심 착안점 → 예상 리스크 → 증적자료 → 질의서 → 예상 감사보고서 요약)를
5인 위원회 토론과 지아니(에이전트)의 자료검색·2차 토론으로 보완하고,
**사용자가 [최종 통과 확인]을 눌러야만 다음 단계가 열리는** 모바일 웹앱입니다.

- 주소(배포 후): `https://teri7425.github.io/daily-radar/audit-studio/`
- 단일 HTML + PWA(`manifest.json`, `icon-180/192/512.png`, `sw.js` 없음), `../lock.js` 공통 잠금
- 데이터: Firebase RTDB `/audit_studio` (REST + SSE 실시간 스트림, SDK 없음) — 공개 HTML에는 감사 데이터를 넣지 않습니다.
- 변경은 SSE로 1~2초 안에 화면에 반영되고, 스트림이 끊기면 자동 재연결 + 30초 폴백 폴링합니다.
- 2026-12-12: 기존 `Audit Council` HTML의 `INITIAL`(감사 1건·주제 이력 1건)을 Firebase로 이관했습니다.

## 화면

| 화면 | 내용 |
|---|---|
| 새 감사 | 주제·영역·유형·부서·기간·배경 입력 → `[지아니에게 새 감사 요청]` |
| 사전 감사 예시 | 예시 5종 → 새 감사 입력칸 채우기 |
| 보관함 | 감사 목록·단계 배지·열기·Word·A4 |
| 감사 상세 | 개요 / 1~5단계 / 데이터·내보내기 |

각 단계 화면: 산출물 본문 → **지아니 요청 카드**(추가 질문·수정요청·피드백 칩·요청 버튼) → **토론·보완 기록**(`rounds`·`feedbackLog`·출처·수정 전후) → 이전/다음.

## Firebase 구조 (`/audit_studio`)

```
meta:    { schema, asOf, migratedAt, source }
audits:  { <key>: { key, title, area, auditType, department, period, background,
                    createdAt, passedStages, riskLevel, riskScore,
                    requestStatus: "pending"|"answered"|"idle"|"done",
                    result: { executiveSummary, members[5], debateIssues[], lead{...}, deliverables{...} } | null,
                    stageState: { stages: [ { status, rounds[], feedbackLog[], pending, needsRediscussion } x5 ] } } }
topics:  { <key>: { title, area, auditType, department, period, useCount, lastUsedAt } }
requests:{ <reqId>: { id, kind:"new_audit"|"discussion", auditId, auditTitle, stage, stageName,
                      question, feedback, form?, status:"pending"|"done", requestedAt, answeredAt? } }
```

`deliverables` = `keyFindings[]`, `risks[]`, `evidence[]`, `questionnaireIntro`, `questionnaire[]`, `reportSummary`.

## 단계 상태 배지 (앱이 계산)

| 조건 | 배지 |
|---|---|
| `pending.status === "pending"` | `요청 대기 · 지아니 처리 전` (통과 단계면 `추가 보완 요청 대기`) |
| `pending.status === "processing"` | `지아니 처리 중` |
| `stage.status === "통과"` | `최종 통과` |
| `pending.firstPass` 존재 (status answered) | `1차 팀장 통과 · 사용자 최종 검토 대기` |
| `stage.status === "검토 중"` | `검토 중` |
| 그 외 | `대기` |

`[최종 통과 확인]` 버튼은 **`pending.firstPass` 가 있을 때만** 나타나고, 누르면
`status:"통과"`, `userFinal:{passed:true, at, by:"user"}` 를 쓰고 다음 단계를 `검토 중`으로 엽니다.
(`passedStages`도 함께 갱신)

## 요청 처리 절차 (지아니)

1. `GET /audit_studio/requests.json` → `status:"pending"` 인 요청을 고릅니다.
2. `GET /audit_studio/audits/<auditId>.json` 으로 현재 본문·기록을 읽습니다.
3. 해당 단계(`stage-1`)에 **`rounds` 배열 전체를 PUT**:
   `PUT /audit_studio/audits/<id>/stageState/stages/<i>/rounds.json`
   ```json
   [ { "at":"ISO", "question":"...", 
       "discussion": { "members":[{"role":"법규 위원","stance":"보완 필요","comment":"..."}],
                       "leadSummary":"...",
                       "passCheck":{"verdict":"보완 후 통과","reason":"...","remainingIssues":["..."]} },
       "researchNote":"...", "sources":[{"title":"...","url":"...","cited":true,"snippet":"..."}] } ]
   ```
   (기존 라운드가 있으면 **이어 붙인 전체 배열**을 PUT)
4. `feedbackLog` 배열도 같은 방식으로 전체 PUT:
   `{ "at","kind":"auto","feedback","reflection","changes":[{"issue","appliedTo","detail","sourceTitle"}],
      "researchNote","verificationNote","sources":[...],"beforeText","afterText" }`
5. **`pending` 을 지우지 말고** 상태·1차 판정을 병합:
   `PATCH /audit_studio/audits/<id>/stageState/stages/<i>.json`
   ```json
   { "pending": { "...기존 필드 유지...", "status":"answered", "answeredAt":"ISO",
                  "firstPass":{"verdict":"보완 후 통과","reason":"...","remainingIssues":["..."],"at":"ISO"} } }
   ```
   → 앱이 `1차 팀장 통과 · 사용자 최종 검토 대기` 로 바뀌고 사용자에게 최종 통과 버튼이 나타납니다.
6. 요청 큐 정리: `PATCH /audit_studio/requests/<reqId>.json` `{"status":"done","answeredAt":"ISO"}`
7. 감사 상태: `PATCH /audit_studio/audits/<id>.json` `{"requestStatus":"answered"}`

주의
- 배열은 Firebase가 객체로 바꿔 저장할 수 있으므로 `POST` 대신 **전체 배열 PUT**을 씁니다(앱은 숫자 키 객체도 배열로 복원).
- `stage.status`는 사용자 최종 통과 때만 바꿉니다. 지아니는 `pending.firstPass`까지만 씁니다.
- 새 감사 요청(`kind:"new_audit"`)은 `result`와 1단계 `rounds`를 채우고 `requestStatus:"answered"`로 두면 됩니다.

## 검증

`python3 qa/audit_studio_qa.py` — 390×844 Playwright, 59개 체크(이관 로드·1단계 기록·2단계 요청 UI·
최종 통과 게이트·새 감사 생성·A4 인쇄·JSON 왕복·Word DOCX·가로 넘침 0·콘솔 오류 0). QA용 감사는 끝나면 삭제합니다.
`python3 qa/audit_studio_shots.py` — 스크린샷 3장(`downloads/audit-studio-preview/`).
