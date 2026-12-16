# Economy & Insight Brief · 경제·인사이트 브리핑

- 라이브: https://teri7425.github.io/daily-radar/economy-brief/
- 허브: https://teri7425.github.io/daily-radar/apps/ (`Economy & Insight Brief`, 오늘의 메인 고정)
- 톤: 맥킨지 블랙&그린(딥블랙 `#071015` / 카드 `#0B141A` / 에메랄드 `#34E0A1`) · 390px 단일 HTML · `../lock.js` 잠금 · PWA

## 4개 탭
1. **우선순위** — 오늘의 핵심 3줄 + `전체/P1/P2/P3` 필터. 카드마다 ① 수치 ② 수치의 의미 ③ 나에게 적용할 포인트(APPLY) ④ 유튜브 링크.
2. **TOP 10** — 손경제·교양이 상단 고정 + 구독자 순 9채널. 채널별 관점·최신 포커스·우선순위 배지·바로가기.
3. **인사이트** — 경제 밖 17채널. 칩 7개(`전체 / 외국어 / 건강 / 과학·역사 / 심리·관계 / 법률·세금·연금 / AI·정세`)로 거르고, 채널별 핵심 포커스·최신 영상·케인리 님 적용 포인트·유튜브 링크.
4. **링크 요약** — 유튜브 URL을 붙여넣으면 Gemini가 P1~P3 우선순위 브리핑 생성. 기존 앱 키(`ic.key.v1` → `ta.key.v1` → `appc.key.v1` → `deeptutor_v1.apiKey` → `native_note_ai_v1.key` → `AIza…` 스캔)를 자동 인식하고, 없으면 이 앱에 저장(`eb.key.v1`). 영상이 안 읽히면 설명·자막 붙여넣기 요약으로 대체.

## 데이터 (`data/briefing.json`)
앱은 부팅 시 `data/briefing.json`을 불러와 아래 필드를 덮어씁니다. **필드가 없거나 배열이 비면 HTML에 내장된 기본값이 그대로 쓰입니다**(오프라인·fetch 실패 안전장치).

| 필드 | 형식 | 설명 |
| --- | --- | --- |
| `asOf` | `"2026-12-17"` | 상단 기준일 배지(점 표기로 변환) |
| `asOfNote` | 문자열 | 기준일 옆 설명 |
| `coreThree` | `[{k,t,src}]` | 오늘의 핵심 3줄 |
| `briefings` | `[{id,p,ch,handle,date,dur,guest,title,url,why,points:[{pp,t,v,m,a}]}]` | 탭1 카드. `p`는 카드 필터(P1~P3), `pp`는 개별 포인트 배지 |
| `top10` | `[{name,handle,url,subs,pin,role,view,latest:{t,at,u}}]` | 탭2 채널. `pin`이 있으면 상단 고정, `latest`가 `null`이면 '최근 업로드는 링크 요약에서 확인' |
| `top10_highlights` | `[{name,note,at,url}]` | 자동 갱신이 채우는 당일 하이라이트. `name`이 `top10[].name`과 일치하면 `latest` 자리에 우선 표시 |
| `insight_groups` | `[{id,label}]` | 탭3 분류 칩(기본 `all/lang/health/sci/mind/money/tech`) |
| `insights` | `[{name,g,handle,url,subs,field,view,latest,apply}]` | 탭3 채널. `g`가 `insight_groups[].id`와 맞아야 칩에 잡힙니다 |
| `insight_highlights` | `[{name,note,at,url}]` | 위와 같은 방식으로 인사이트 최신 표시 |
| `top10_note` / `insight_note` | 문자열 | 탭 상단 안내문 |

### 자동 갱신 계약
`scheduled-actions/🎙️-손경제·유튜브-우선순위-브리핑-자동-갱신`(평일 09:30)이 `data/briefing.json`만 갱신합니다.
- 최소 갱신: `asOf`, `briefings`, `top10_highlights`, `insight_highlights` — 나머지 키는 그대로 두면 앱이 유지합니다.
- 파일을 통째로 다시 쓸 때는 `top10`·`insights`·`coreThree`를 함께 보존해야 채널 목록이 사라지지 않습니다(비면 내장 기본값으로 복귀).

## 검증
```
python3 qa_local.py      # 390×844: 콘솔 0·페이지오류 0·가로 오버플로 0px·탭/필터/키 상태 확인
python3 make-icons.py    # icon-180/192/512 재생성
```
