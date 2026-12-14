# Growth & Reading Desk · 성장·독서 데스크

3F 개인·성장부의 통합 독서·문장 데스크. 한 화면에 세 기둥이 있습니다.

1. **오늘의 의미 있는 3문장** — 그날 요일 테마에 맞춘 실제 인용 3개(원문·국역·출처·적용 포인트), 기기 저장 북마크
2. **오늘의 영어 3문장** — `../english-daily/data.json`을 읽어 날짜 시드로 소리튠·유창한 영어회화 1·Echo & Recall 풀에서 한 문장씩 고정 선정, US/UK 음성 재생, 4개국 훈련은 English Daily Studio로 연결
3. **도서 칼럼** — 요일별 분야 로테이션(월 투자·거시 → 화 AI·테크 → 수 감사·경영 → 목 인문·철학 → 금 심리·대화 → 토 인물·기업 → 일 주간 회고)에 맞춘 메인 칼럼 1권 + 짝꿍 책 1권

주소: https://teri7425.github.io/daily-radar/reading-desk/

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 전체(단일 HTML). `../lock.js` 공통 비밀번호 잠금 |
| `data/index.json` | 요일 로테이션(`rotation`)과 발행 회차 목록(`issues`) — 아카이브·필터·날짜 이동의 근거 |
| `data/YYYY-MM-DD.json` | 하루 회차. 3문장·메인 칼럼·짝꿍 책 |
| `manifest.json`, `icon-*.png` | PWA 설치용. `make-icons.py`로 재생성 |
| `make-icons.py` | 아이콘 생성 스크립트(맥킨지 블랙&그린, 열린 책 한 획) |

## 회차 추가 방법

1. `data/YYYY-MM-DD.json`을 아래 스키마로 만든다. 책 제목·지은이·옮긴이·출판사·발행일은 실제 판본으로 확인한 값만 적는다.
2. `data/index.json`의 `issues` 배열 맨 앞에 요약 한 줄(`date`, `weekday`, `theme`, `tag`, `mainTitle`, `mainAuthor`, `pairTitle`, `pairTag`)을 추가한다.
3. 기준일 배지는 회차 데이터의 `asOf`·`date`에서 계산되므로 따로 고치지 않는다.

```json
{
  "date": "YYYY-MM-DD", "weekday": "월", "weekdayFull": "월요일",
  "theme": "투자·거시경제", "themeNote": "최신 베스트셀러 · 투자 고전", "asOf": "YYYY.MM.DD",
  "quoteTheme": "그날 문장의 공통 주제",
  "quotes": [{ "id": "q-YYYY-MM-DD-1", "en": "원문", "ko": "국역", "author": "지은이/화자", "source": "출처·판본", "insight": "적용 포인트 1~2줄" }],
  "main": { "tag": "최신서적|신규서적|고전", "title": "", "sub": "", "author": "", "trans": "", "pub": "", "isbn": "",
            "whyToday": "", "core": ["3줄"], "body": [{"h": "소제목", "p": "본문"}], "question": "" },
  "pair": { "tag": "", "title": "", "sub": "", "author": "", "trans": "", "pub": "", "isbn": "",
            "core": ["3줄"], "connect": "메인 책과 잇는 지점" }
}
```

## 원칙

- 공개 저장소이므로 개인 식별정보(실명·회사·계좌·금액)를 넣지 않는다.
- 인용은 원문과 출처(판본·쪽·날짜)를 함께 적고, 옮긴이가 다르면 그 사실을 밝힌다.
- 발행은 사람이 한다. 자동 갱신 스케줄이 없으므로 새 회차를 넣지 않으면 기준일이 그대로 남는다(그 사실을 화면에 정직하게 표시).
