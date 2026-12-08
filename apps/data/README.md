# apps/data/today-feed.json — 허브 상단 「📰 오늘의 1분 통합 피드」 데이터

`apps/index.html` 상단 피드가 읽는 파일입니다. **매일 아침 4종 브리핑(07:00·07:30·08:00·09:00)이 끝난 뒤 이 파일 하나만 고치면** 허브 피드가 그날 내용으로 바뀝니다.

## 갱신 순서
1. `date` / `dateLabel` 을 오늘 날짜로 (`2026-12-08` / `2026.12.08 (화)`).
2. `items` 4개의 `title`·`summary`·`stats`·`action`·`src` 를 그날 브리핑에서 옮깁니다.
   - `title` — 핵심 한 줄(숫자 1~2개 포함)
   - `summary` — 1~2문장
   - `stats` — 숫자 3~4개 (`v` = 값, `k` = 설명). 3개 이하가 모바일에서 가장 깔끔합니다.
   - `action` — 그 브리핑의 '오늘의 실행/추천' 한 줄
   - `href` — 그대로 두면 됩니다(`../`, `../trend-desk/`, `../hot-trends/`, `../ai-magazine/`)
   - `tags` — `audit`(금융·감사) · `invest`(투자·거시) · `life`(소비·생활) · `ai`(AI·툴). 한 항목에 2개까지.
3. 공개 저장소이므로 실명·회사명·계좌·개인 금액은 넣지 않습니다.

## 읽는 방식
- 페이지는 먼저 `data/today-feed.json` 을 **fetch**(`cache:"no-store"`)하고, 실패하면(`file://` 로 열었을 때 등) `index.html` 안의 `<script type="application/json" id="feedData">` **내장 폴백**을 씁니다.
- 그래서 GitHub Pages(https)에서는 **JSON만 고치면 최신**입니다. 로컬 파일로 열어 미리 볼 때도 최신으로 보이게 하려면 내장 폴백도 같이 맞춰 주세요:

```bash
cd repos/daily-radar/apps && python3 - <<'PY'
import json, re
d = json.load(open('data/today-feed.json', encoding='utf-8'))
js = json.dumps(d, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
s = open('index.html', encoding='utf-8').read()
s2, n = re.subn(r'<script type="application/json" id="feedData">.*?</script>',
                lambda m: '<script type="application/json" id="feedData">' + js + '</script>',
                s, flags=re.S)
assert n == 1
open('index.html', 'w', encoding='utf-8').write(s2)
PY
```

## 칩(필터)
`chips` 배열이 칩 목록과 순서입니다. 칩 개수는 `items` 의 `tags` 에서 자동 계산되므로 따로 적지 않습니다.
