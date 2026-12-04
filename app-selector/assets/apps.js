/* App Council — 보유 앱 인벤토리 (2026-12-04 기준 25종)
   repo: teri7425/daily-radar · 모두 단일 HTML + localStorage, 390px 모바일 PWA
   url  = 실제 라이브 주소( https://teri7425.github.io/daily-radar/... )
   tags = 핵심 기능 요약 — 제작 요청문의 '기존 기능'과 카드의 기능 힌트에 쓰인다 */
window.AC_APPS = [
  /* ---- 투자·시장 ---- */
  { name: '오늘의 투자 레이더', path: '/', url: 'https://teri7425.github.io/daily-radar/', domain: '투자·시장', auto: '매일 07:00 자동',
    role: '브리핑 기반 7탭 투자 대시보드 — 시장 지표, 빅테크 종목 스크리닝, CAGR 섹터, 금융권 감사 동향, 시사, 분할매수·연금 시뮬레이터, 절세 체크리스트.',
    tags: ['시장지표', '감사동향', '시뮬레이터', '자동갱신'] },
  { name: 'Moat & Value Desk', path: '/stock-lab/', url: 'https://teri7425.github.io/daily-radar/stock-lab/', domain: '투자·시장', auto: '수동 갱신',
    role: '내장 6종목의 해자·공정가치·시나리오·기술적 분석 5탭. 새 종목과 최신 시세는 사람이 넣어야 한다.',
    tags: ['가치평가', '해자', '기술적분석'] },
  { name: 'TradingAgents', path: '/trading-agents/', url: 'https://teri7425.github.io/daily-radar/trading-agents/', domain: '투자·시장', auto: '요청 시 실행',
    role: '한국 시총 50·미국 시총 100 실측 데이터로 4인 애널리스트가 토론하고 최종 리서치 리포트를 만든다. Gemini 키 필요.',
    tags: ['멀티에이전트', '토론', 'Gemini'] },
  { name: 'Macro Desk', path: '/macro-desk/', url: 'https://teri7425.github.io/daily-radar/macro-desk/', domain: '투자·시장', auto: '월 3회 자동',
    role: '거시 선행지표와 KOSPI 시차 상관, 공포탐욕·VIX·하이일드·CDS, 미국 3대 지수 4탭.',
    tags: ['거시', '심리지표', '상관관계'] },
  { name: 'S-RIM Valuation Lab', path: '/valuation-lab/', url: 'https://teri7425.github.io/daily-radar/valuation-lab/', domain: '투자·시장', auto: '매일 06:10 자동',
    role: '사경인 S-RIM 적정주가 계산. 한국·미국 시총 30+30과 주요지수 5종, 지속계수 w=0.8 기본.',
    tags: ['적정주가', 'S-RIM', '스크리닝'] },

  /* ---- 생활·관리 ---- */
  { name: 'Budget Desk', path: '/budget-desk/', url: 'https://teri7425.github.io/daily-radar/budget-desk/', domain: '생활·관리', auto: '없음 (직접 입력)',
    role: '월 예산·이월·약속 관리. 월간 달력에서 약속 없는 날 확인, 금액 미정 허용, 참석자·부서 다중 입력.',
    tags: ['예산', '약속', '달력'] },
  { name: 'Leave Desk', path: '/leave-desk/', url: 'https://teri7425.github.io/daily-radar/leave-desk/', domain: '생활·관리', auto: '없음 (직접 입력)',
    role: '입사일 기준 법정 연차·정기휴가의 발생·사용·잔여 관리, 월간 달력, JSON 백업.',
    tags: ['연차', '휴가', '달력'] },
  { name: '3초 퀵 투두', path: '/quick-todo/', url: 'https://teri7425.github.io/daily-radar/quick-todo/', domain: '생활·관리', auto: '없음 (직접 입력)',
    role: 'P1/P2/P3 우선순위, 순서 이동, 인라인 수정만 남긴 초간단 할 일 앱.',
    tags: ['할일', '우선순위', '미니앱'] },

  /* ---- 트렌드·콘텐츠 ---- */
  { name: '데일리 트렌드', path: '/trend-desk/', url: 'https://teri7425.github.io/daily-radar/trend-desk/', domain: '트렌드·콘텐츠', auto: '매일 07:30 자동',
    role: '14개 섹션을 훑는 트렌드 스캔 데스크.',
    tags: ['트렌드', '섹션스캔', '자동갱신'] },
  { name: '실시간 트렌드·핫이슈', path: '/hot-trends/', url: 'https://teri7425.github.io/daily-radar/hot-trends/', domain: '트렌드·콘텐츠', auto: '매일 08:00 자동',
    role: '소비·유행템 / 행동·라이프스타일 / 아이디어 3탭으로 지금 뜨는 것만 모은다.',
    tags: ['소비트렌드', '라이프스타일', '아이디어'] },
  { name: 'AI 매거진 데스크', path: '/ai-magazine/', url: 'https://teri7425.github.io/daily-radar/ai-magazine/', domain: '트렌드·콘텐츠', auto: '매일 09:00·일요일 결산',
    role: '인스타·AI 매거진 카드를 일자별로 아카이브하고 전체 검색·영구 찜을 제공한다.',
    tags: ['AI사례', '아카이브', '검색'] },
  { name: 'AI Weekly 5min', path: '/ai-weekly/', url: 'https://teri7425.github.io/daily-radar/ai-weekly/', domain: '트렌드·콘텐츠', auto: '없음 (수동 갱신)',
    role: '5분 카드컷 15장과 아이디어 제품화 5건. 찜과 메모.',
    tags: ['AI뉴스', '카드컷', '제품화'] },
  { name: '유튜브 데스크', path: '/youtube-desk/', url: 'https://teri7425.github.io/daily-radar/youtube-desk/', domain: '트렌드·콘텐츠', auto: '매일 06:00 자동',
    role: '구독·재생목록을 13개 그룹·5가지 정렬로 훑고 바로 재생. 새 영상이 자동으로 채워진다.',
    tags: ['유튜브', '구독관리', '자동갱신'] },

  /* ---- 장소·여행 ---- */
  { name: 'Spot Brief.', path: '/spot-brief/', url: 'https://teri7425.github.io/daily-radar/spot-brief/', domain: '장소·여행', auto: '없음 (수동 갱신)',
    role: '서울·인천 5개 권역 25곳 맛집. 동행·업태·음식종류·주차·웨이팅 필터와 찜/방문/메모.',
    tags: ['맛집', '필터', '모임장소'] },
  { name: '여행 대시보드', path: '/travel-desk/', url: 'https://teri7425.github.io/daily-radar/travel-desk/', domain: '장소·여행', auto: '수동 갱신',
    role: '도시별 2~9일 일정, 항공편 입출국 연동, A4 엑셀 내보내기.',
    tags: ['여행일정', '항공', '엑셀'] },

  /* ---- 영어 학습 ---- */
  { name: '유창한 영어회화 1', path: '/fluent-english/', url: 'https://teri7425.github.io/daily-radar/fluent-english/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '교재 6 PART·107장·1,107문장, 3모드·4개국 억양, 107장 전체 공식 대입 567세트.',
    tags: ['교재', '문장훈련', '억양'] },
  { name: 'Chunk Map Studio', path: '/english-map/', url: 'https://teri7425.github.io/daily-radar/english-map/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '23개 동사·279청크 조립기와 7단계 드릴, 407개 의문 카드.',
    tags: ['청크', '조립', '드릴'] },
  { name: 'DeepTutor English', path: '/deep-tutor/', url: 'https://teri7425.github.io/daily-radar/deep-tutor/', domain: '영어 학습', auto: '요청 시 AI 호출',
    role: '내 영어 자료를 1:1 과외로 바꾸는 앱 — 레슨 4단계, 실전 퀴즈, 약점 복습 노트. Gemini 키.',
    tags: ['AI과외', '퀴즈', '복습노트'] },
  { name: '나만의 어학튜터', path: '/english-tutor/', url: 'https://teri7425.github.io/daily-radar/english-tutor/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '문장·표현장·롤플레이 중심 학습.',
    tags: ['표현장', '롤플레이'] },
  { name: 'Echo & Recall Studio', path: '/echo-recall/', url: 'https://teri7425.github.io/daily-radar/echo-recall/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '능동 회상·5회 청취·SRS 간격 반복.',
    tags: ['회상', 'SRS', '청취'] },
  { name: '소리튠 해외여행 영어', path: '/soritune-travel/', url: 'https://teri7425.github.io/daily-radar/soritune-travel/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '여행영어 402문장, 반복 재생, 4개국 억양.',
    tags: ['여행영어', '반복', '억양'] },
  { name: '소리튠 영상 버전', path: '/soritune-video/', url: 'https://teri7425.github.io/daily-radar/soritune-video/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '여행영어 6편·255문장, 구간 여백 토글.',
    tags: ['영상', '여행영어'] },
  { name: '아메리코리아노', path: '/amekorean/', url: 'https://teri7425.github.io/daily-radar/amekorean/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '147편 카탈로그 중 9편·172문장, 설명 구간 120문장 학습.',
    tags: ['유튜브', '카탈로그', '학습'] },
  { name: 'SceneLoop', path: '/scene-loop/', url: 'https://teri7425.github.io/daily-radar/scene-loop/', domain: '영어 학습', auto: '없음 (콘텐츠 내장)',
    role: '드라마 8개 클립·143문장 쉐도잉.',
    tags: ['쉐도잉', '드라마', '클립'] },

  /* ---- AI 도구 ---- */
  { name: 'NativeNote AI', path: '/native-note/', url: 'https://teri7425.github.io/daily-radar/native-note/', domain: 'AI 도구', auto: '요청 시 AI 호출',
    role: '영어 수업 노트 앱 — 대화/표/CSV 파서, 문장 직접 추가, Gemini·OpenAI 키, 4개국 억양·배속·반복, JSON/CSV 백업.',
    tags: ['노트', '파서', '백업'] }
];
