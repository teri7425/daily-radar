/* DeepTutor English — 내장 레슨 데이터 (API 키 없이 바로 체험) */
window.DT_DATA = {
  version: '1.0',
  lessons: [
    {
      id: 'spain',
      emoji: '✈️',
      tag: '여행 회화',
      title: '스페인 여행 — 식당과 밤거리',
      subtitle: '만석인 식당, 하우스 와인, 고딕 지구 길찾기',
      level: '초·중급',
      minutes: 18,
      intro: '바르셀로나 저녁. 예약 없이 들어간 식당에서 자리를 묻고, 주문하고, 밤거리에서 길을 묻는 10문장입니다. 여행지에서 그대로 꺼내 쓸 수 있는 표현만 골랐습니다.',
      sourceLabel: '식당 · 길거리 대화',
      source: [
        { en: 'Good evening. Do you have a table for two by the window?', ko: '안녕하세요. 창가에 두 명 앉을 자리 있나요?' },
        { en: "We're fully booked tonight, but I can seat you at the bar if you don't mind.", ko: '오늘은 예약이 꽉 찼는데, 괜찮으시다면 바 자리로 안내해 드릴 수 있어요.' },
        { en: 'That works for us. Could we see the menu, please?', ko: '그렇게 하면 좋겠어요. 메뉴판 좀 볼 수 있을까요?' },
        { en: "Of course. Today's special is grilled octopus, and it's on the house with any bottle of wine.", ko: '물론이죠. 오늘의 특선은 문어구이인데, 와인 한 병을 주문하시면 서비스로 드려요.' },
        { en: "Sounds great. We'll take the house red.", ko: '좋네요. 하우스 레드와인으로 할게요.' },
        { en: 'Excuse me, could you tell me how to get to the Gothic Quarter from here?', ko: '실례합니다, 여기서 고딕 지구까지 어떻게 가는지 알려주시겠어요?' },
        { en: 'It&rsquo;s about a ten-minute walk. Go straight, then take the second left past the cathedral.', ko: '걸어서 10분쯤이에요. 직진하다가 성당 지나서 두 번째 길에서 좌회전하세요.' },
        { en: 'Thanks a lot. And is the metro still running this late?', ko: '정말 고마워요. 그런데 이 시간에도 지하철이 아직 다니나요?' },
        { en: 'Yes, until one in the morning on weekends.', ko: '네, 주말에는 새벽 1시까지 운행해요.' },
        { en: 'Perfect. One more thing — do you validate parking?', ko: '완벽해요. 하나만 더, 주차 확인 도장을 찍어 주시나요?' }
      ],
      expressions: [
        {
          id: 's1',
          en: 'Do you have a table for two by the window?',
          ko: '창가에 두 명 앉을 테이블 있나요?',
          nuance: '예약 없이 식당에 들어가 가장 먼저 꺼내는 말입니다. 인원(for two)과 원하는 자리(by the window)를 뒤에 붙여 한 번에 말합니다.',
          grammar: 'Do you have + 명사? · for + 인원수 · by the window = 창가 쪽에 붙은 자리',
          blank: 'table',
          nuanceShort: '예약 없이 들어가 자리를 물을 때 쓰는 첫마디'
        },
        {
          id: 's2',
          en: "I can seat you at the bar if you don't mind.",
          ko: '괜찮으시다면 바 자리로 안내해 드릴 수 있어요.',
          nuance: '만석일 때 거절이 아니라 대안을 내미는 표현입니다. if you don&rsquo;t mind가 부담을 낮춰 줍니다.',
          grammar: '조동사 can + 동사원형 seat · if you don&rsquo;t mind = 괜찮으시다면',
          blank: 'mind',
          nuanceShort: '자리가 없을 때 대안을 정중히 제안하는 말'
        },
        {
          id: 's3',
          en: 'That works for us.',
          ko: '그렇게 하면 좋겠어요.',
          nuance: '상대 제안을 가볍게 수락하는 말입니다. OK보다 어른스럽고 부드럽습니다.',
          grammar: 'work for + 사람 = (일정·제안이) ~에게 맞다',
          blank: 'works',
          nuanceShort: '상대 제안을 부드럽게 받아들이는 수락 표현'
        },
        {
          id: 's4',
          en: "It's on the house.",
          ko: '그건 서비스예요(무료).',
          nuance: '식당·바에서 돈을 받지 않는다는 관용 표현입니다. house는 가게를 뜻합니다.',
          grammar: 'on the house = 가게 부담(무료) · 주어 it은 음식',
          blank: 'house',
          nuanceShort: '식당에서 무료로 제공한다는 관용 표현'
        },
        {
          id: 's5',
          en: "We'll take the house red.",
          ko: '하우스 레드와인으로 할게요.',
          nuance: '주문을 확정할 때 will take를 씁니다. I&rsquo;ll have ~도 같은 뜻으로 더 캐주얼합니다.',
          grammar: 'will take = (메뉴에서) ~로 하겠다 · house red = 집에서 고른 기본 레드와인',
          blank: 'take',
          nuanceShort: '메뉴에서 이것으로 하겠다고 주문을 확정하는 표현'
        },
        {
          id: 's6',
          en: 'Could you tell me how to get to the Gothic Quarter from here?',
          ko: '여기서 고딕 지구까지 어떻게 가는지 알려주시겠어요?',
          nuance: '길을 물을 때 가장 정중한 틀입니다. 의문문을 문장 안에 넣으면 어순이 평서문으로 돌아갑니다.',
          grammar: 'Could you tell me + 의문사 + 주어 + 동사 (간접의문문)',
          blank: 'get',
          nuanceShort: '낯선 곳에서 길을 정중하게 묻는 표현'
        },
        {
          id: 's7',
          en: 'Go straight, then take the second left past the cathedral.',
          ko: '직진하다가 성당을 지나 두 번째 길에서 좌회전하세요.',
          nuance: '길 안내에서 take는 &ldquo;길을 따라가다&rdquo;. past는 &ldquo;~을 지나서&rdquo;입니다.',
          grammar: 'take the second left/right = 두 번째 길에서 좌/우회전 · past + 장소',
          blank: 'past',
          nuanceShort: '길 안내에서 방향과 기준점을 짚어 주는 말'
        },
        {
          id: 's8',
          en: 'Is the metro still running this late?',
          ko: '이렇게 늦은 시간에도 지하철이 아직 다니나요?',
          nuance: 'running은 운행 중이라는 뜻입니다. this late는 &ldquo;이렇게 늦은 시간까지&rdquo;.',
          grammar: '현재진행형 be running = 운행 중이다 · this late = 이렇게 늦은 시간에',
          blank: 'running',
          nuanceShort: '늦은 시간에 교통수단이 운행 중인지 묻는 표현'
        }
      ],
      grammar: [
        { title: '위치를 붙이는 전치사 — by / at / on', body: 'by the window(창가 옆), at the bar(바 자리), on the terrace(테라스 위). 자리를 말할 때 by가 가장 흔하고, at은 지점, on은 층·표면에 씁니다.' },
        { title: '정중함의 3단계', body: 'Can you ~? (편한 사이) → Could you ~? (일반) → Would you mind ~ing? (아주 정중). 식당·호텔에서는 Could you로 시작하면 충분히 예의 있습니다.' },
        { title: '간접의문문은 평서문 어순', body: 'Could you tell me where the station is? (O) / where is the station (X). 의문사 뒤에 주어 + 동사 순서를 지킵니다.' },
        { title: 'this late / that early', body: '시간의 정도를 가리키는 지시어입니다. this late는 말하는 순간의 늦은 시간, that early는 상대가 말한 이른 시간을 가리킵니다.' }
      ],
      questions: [
        'on the house와 free는 뉘앙스가 어떻게 다른가요?',
        '점원이 if you don\u2019t mind라고 할 때 기분 나빠할 필요가 없나요?',
        '팁을 줄 때 자연스러운 한마디는?',
        '이 대화에서 내가 놓친 문법 포인트를 짚어줘.'
      ]
    },
    {
      id: 'business',
      emoji: '💼',
      tag: '비즈니스',
      title: '비즈니스 이메일 — 납기 지연 사과',
      subtitle: 'PO-4821 지연 통보, 일정 확인, 후속 전화 약속',
      level: '중급',
      minutes: 22,
      intro: '거래처에 납기 지연을 알리는 실제 업무 메일입니다. 감사 → 사실 → 책임 → 다음 행동 순서로 읽으면 문장이 왜 이렇게 놓였는지 보입니다.',
      sourceLabel: '거래처 발송 메일',
      source: [
        { en: 'Subject: Update on PO-4821 delivery schedule', ko: '제목: PO-4821 납기 일정 안내' },
        { en: 'Dear Ms. Park, Thank you for your patience while we reviewed the delay on PO-4821.', ko: '박 부장님, PO-4821 지연 건을 검토하는 동안 기다려 주셔서 감사합니다.' },
        { en: "I'm writing to let you know that the shipment will leave our Busan warehouse on November 28, two days behind the original schedule.", ko: '선적이 기존 일정보다 이틀 늦은 11월 28일 부산 창고에서 출발한다는 점을 알려드리려고 합니다.' },
        { en: 'We take full responsibility for the delay and have upgraded the freight to air at no extra cost.', ko: '지연에 대한 책임은 전적으로 저희에게 있으며, 추가 비용 없이 운송을 항공으로 상향했습니다.' },
        { en: 'Could you confirm whether December 3 still works for your production line?', ko: '12월 3일이 여전히 생산 라인 일정에 맞는지 확인해 주시겠어요?' },
        { en: 'If not, we will do our best to arrange a partial delivery earlier that week.', ko: '만약 어렵다면, 그 주 초에 부분 납품이 가능하도록 최선을 다하겠습니다.' },
        { en: 'Please find the revised timeline attached.', ko: '수정된 일정표를 첨부합니다.' },
        { en: "I'll follow up by phone on Thursday, and I'm happy to walk you through the details then.", ko: '목요일에 전화로 다시 연락드리고, 그때 상세 내용을 하나씩 설명드리겠습니다.' },
        { en: 'Again, apologies for the inconvenience. Best regards, J. Han', ko: '다시 한 번 불편을 드려 죄송합니다. J. Han 드림' }
      ],
      expressions: [
        {
          id: 'b1',
          en: 'Thank you for your patience while we reviewed the delay.',
          ko: '지연 건을 검토하는 동안 기다려 주셔서 감사합니다.',
          nuance: '문제를 인정하면서 상대의 시간을 먼저 인정하는 문장입니다. 사과보다 감사로 시작하면 방어적으로 읽히지 않습니다.',
          grammar: 'while + 주어 + 동사 = ~하는 동안 · your patience = 기다려 준 데 대한 감사',
          blank: 'patience',
          nuanceShort: '문제를 알리기 전에 상대의 기다림에 먼저 감사하는 문장'
        },
        {
          id: 'b2',
          en: "I'm writing to let you know that the shipment will leave on November 28.",
          ko: '선적이 11월 28일에 출발한다는 것을 알려드리려고 합니다.',
          nuance: '메일의 목적을 첫 문단에서 분명히 밝히는 표준 문형입니다. let you know는 inform you보다 부드럽습니다.',
          grammar: 'I&rsquo;m writing to + 동사원형 · let + 사람 + know + that절',
          blank: 'writing',
          nuanceShort: '메일의 목적을 첫머리에서 밝히는 표준 문형'
        },
        {
          id: 'b3',
          en: 'The shipment will leave two days behind the original schedule.',
          ko: '선적은 기존 일정보다 이틀 늦게 출발합니다.',
          nuance: '일정 대비 앞뒤를 말할 때 behind/ahead of schedule을 씁니다. late for는 약속 시간에 늦을 때입니다.',
          grammar: 'behind schedule = 일정보다 늦게 · ahead of schedule = 일정보다 앞서',
          blank: 'behind',
          nuanceShort: '일정보다 늦거나 앞선 정도를 말하는 표현'
        },
        {
          id: 'b4',
          en: 'We take full responsibility for the delay.',
          ko: '지연에 대한 책임은 전적으로 저희에게 있습니다.',
          nuance: '책임을 미루지 않고 we를 주어로 세웁니다. blame을 쓰지 않아 감정적이지 않습니다.',
          grammar: 'take responsibility for + 명사 · full = 전적인',
          blank: 'responsibility',
          nuanceShort: '지연의 책임이 자기 쪽에 있음을 분명히 밝히는 말'
        },
        {
          id: 'b5',
          en: 'We upgraded the freight to air at no extra cost.',
          ko: '추가 비용 없이 운송을 항공으로 상향했습니다.',
          nuance: '계약 문맥에서 free of charge보다 자연스럽습니다. 비용 부담이 없다는 사실을 짧게 못 박습니다.',
          grammar: 'at no extra cost = 추가 비용 없이 · at + 비용',
          blank: 'extra',
          nuanceShort: '추가 비용이 들지 않는다는 것을 계약 문맥에서 밝히는 말'
        },
        {
          id: 'b6',
          en: 'Could you confirm whether December 3 still works for your production line?',
          ko: '12월 3일이 생산 라인 일정에 여전히 맞는지 확인해 주시겠어요?',
          nuance: '상대 일정을 존중하면서 확인을 요청합니다. still을 넣어 바뀌었을 수 있다는 여지를 남깁니다.',
          grammar: 'confirm whether + 평서문 어순 · work for + 사람·일정',
          blank: 'whether',
          nuanceShort: '상대 일정이 여전히 맞는지 정중히 확인하는 요청'
        },
        {
          id: 'b7',
          en: 'Please find the revised timeline attached.',
          ko: '수정된 일정표를 첨부합니다.',
          nuance: '첨부를 알리는 정형 표현입니다. Please find ~ attached / Please see attached. revised는 &ldquo;수정된&rdquo;.',
          grammar: 'Please find + 목적어 + attached · 과거분사 revised가 timeline을 꾸밉니다',
          blank: 'attached',
          nuanceShort: '이메일에 파일을 첨부했다고 알리는 정형 표현'
        },
        {
          id: 'b8',
          en: "I'm happy to walk you through the details.",
          ko: '상세 내용을 하나씩 설명드리겠습니다.',
          nuance: 'walk someone through는 처음부터 끝까지 짚어 설명한다는 뜻입니다. I&rsquo;m happy to가 부담 없이 제안하는 느낌을 줍니다.',
          grammar: 'be happy to + 동사원형 = 기꺼이 ~하다 · walk someone through + 명사',
          blank: 'through',
          nuanceShort: '상대가 이해하도록 처음부터 끝까지 설명해 주겠다는 제안'
        },
        {
          id: 'b9',
          en: 'Again, apologies for the inconvenience.',
          ko: '다시 한 번 불편을 드려 죄송합니다.',
          nuance: '사과는 길게 늘어놓기보다 마지막에 한 번 더 짧게 합니다. 명사구 apologies가 이메일에서 흔합니다.',
          grammar: 'apologies for + 명사 = ~에 대한 사과 · inconvenience = 불편',
          blank: 'inconvenience',
          nuanceShort: '이메일 끝에서 사과를 짧게 한 번 더 남기는 표현'
        }
      ],
      grammar: [
        { title: '사과 이메일의 4문장 구조', body: '① 감사·인정 ② 사실 통보(무엇이, 언제, 얼마나) ③ 책임과 보상 ④ 다음 행동 약속. 이 순서를 지키면 변명처럼 읽히지 않습니다.' },
        { title: 'whether vs if', body: '격식 있는 업무 메일에서는 confirm whether가 안전합니다. whether는 or not을 함축하고, 전치사 뒤나 주어 자리에도 쓸 수 있습니다.' },
        { title: '완곡한 요청 4단계', body: 'Could you ~? → Would you be able to ~? → We would appreciate it if ~ → I was wondering whether ~. 상대와의 거리에 따라 고릅니다.' },
        { title: '미래 표현의 강도', body: 'will leave(확정된 일정) / will do our best(의지이지 보장 아님) / we are arranging(진행 중). 무엇을 보장하는 말인지 구분해야 합니다.' }
      ],
      questions: [
        '사과 메일에서 We apologize와 We take full responsibility는 어떻게 다른가요?',
        '상대가 일정을 못 맞춘다고 할 때 답장은 어떻게 쓰나요?',
        'walk you through 대신 쓸 수 있는 표현은?',
        '이 메일에서 너무 낮추어 보이는 부분이 있나요?'
      ]
    },
    {
      id: 'news',
      emoji: '📰',
      tag: '뉴스·리딩',
      title: '뉴스 기사 — AI 과외의 확산',
      subtitle: 'AI tutors reshape language learning · 7문장 정독',
      level: '중급',
      minutes: 20,
      intro: 'AI 언어 학습 도구를 다룬 짧은 기사문입니다. 사실과 반론이 한 문장씩 교차하는 뉴스 문장 구조를 따라 읽습니다.',
      sourceLabel: '기사문 (7문장)',
      source: [
        { en: 'AI tutors are reshaping how people learn languages.', ko: 'AI 과외 선생이 사람들이 언어를 배우는 방식을 바꾸고 있다.' },
        { en: 'The appeal is obvious: lessons that adapt to the learner, at any hour, for a fraction of the cost.', ko: '매력은 분명하다. 학습자에게 맞춰지는 수업을, 아무 시간에나, 훨씬 적은 비용으로.' },
        { en: 'But teachers say learners plateau once the novelty wears off.', ko: '그러나 교사들은 신기함이 사라지면 학습자가 정체된다고 말한다.' },
        { en: 'Retention, not novelty, is the real test.', ko: '진짜 시험대는 새로움이 아니라 기억에 남는가다.' },
        { en: 'Skeptics warn that fluency takes more than instant feedback.', ko: '회의론자들은 유창함이 즉각적인 피드백만으로는 얻어지지 않는다고 경고한다.' },
        { en: 'Most schools treat the tools as a supplementary aid rather than a replacement.', ko: '대부분의 학교는 이 도구를 대체물이 아니라 보조 수단으로 다룬다.' },
        { en: 'Whether the gains hold over months remains an open question.', ko: '그 성과가 몇 달간 유지될지는 여전히 미지수다.' }
      ],
      expressions: [
        {
          id: 'n1',
          en: 'AI tutors are reshaping how people learn languages.',
          ko: 'AI 과외는 사람들이 언어를 배우는 방식을 바꾸고 있다.',
          nuance: 'reshape는 모양을 근본적으로 바꾼다는 뜻입니다. change보다 크고, 현재진행형으로 진행 중인 추세를 나타냅니다.',
          grammar: 'reshape + how절(간접의문문) · be + -ing = 진행 중인 변화',
          blank: 'reshaping',
          nuanceShort: '진행 중인 근본적 변화를 서술하는 표현'
        },
        {
          id: 'n2',
          en: 'Lessons adapt to the learner, at any hour, for a fraction of the cost.',
          ko: '수업이 학습자에게 맞춰지고, 아무 시간에나, 훨씬 적은 비용으로 가능하다.',
          nuance: 'adapt to는 환경·사람에 맞춰 조정한다는 뜻입니다. customize보다 자연스러운 변화의 느낌입니다.',
          grammar: 'adapt to + 명사 · for a fraction of the cost = 비용의 일부만으로',
          blank: 'adapt',
          nuanceShort: '학습자에 맞춰 조정된다는 뜻의 동사'
        },
        {
          id: 'n3',
          en: 'Learners plateau once the novelty wears off.',
          ko: '신기함이 사라지면 학습자는 정체된다.',
          nuance: 'plateau는 명사(고원)에서 온 동사로 성장이 멈춘다는 뜻입니다. wear off는 효과·신기함이 서서히 사라지는 것입니다.',
          grammar: 'plateau 동사 = 정체되다 · once = 일단 ~하면 · wear off = (효과가) 사라지다',
          blank: 'wears',
          nuanceShort: '신기함이 사라진 뒤 성장이 멈추는 모습'
        },
        {
          id: 'n4',
          en: 'Retention, not novelty, is the real test.',
          ko: '진짜 시험대는 새로움이 아니라 기억에 남는가다.',
          nuance: 'not A but B를 쉼표로 압축한 강조 구조입니다. 앞뒤를 바꿔 핵심을 세웁니다.',
          grammar: 'A, not B, is ~ = B가 아니라 A가 ~다 · retention = 기억 유지',
          blank: 'Retention',
          nuanceShort: '새로움보다 오래 남는지를 강조하는 구조'
        },
        {
          id: 'n5',
          en: 'Fluency takes more than instant feedback.',
          ko: '유창함은 즉각적 피드백만으로 얻어지지 않는다.',
          nuance: 'take more than은 ~ 이상이 필요하다는 뜻입니다. 상대 주장을 부정하지 않고 범위를 넓힙니다.',
          grammar: 'take + 노력 = 필요로 하다 · more than + 명사',
          blank: 'takes',
          nuanceShort: '상대 주장에 필요한 것이 더 있음을 짚는 표현'
        },
        {
          id: 'n6',
          en: 'Schools treat the tools as a supplementary aid rather than a replacement.',
          ko: '학교는 이 도구를 대체물이 아니라 보조 수단으로 다룬다.',
          nuance: 'rather than은 A rather than B = B가 아니라 A입니다. 대체가 아니라 보완이라는 입장을 분명히 합니다.',
          grammar: 'A rather than B = B가 아니라 A · supplementary = 보충의',
          blank: 'rather',
          nuanceShort: '대체가 아니라 보완이라는 관계를 밝히는 표현'
        },
        {
          id: 'n7',
          en: 'Whether the gains hold over months remains an open question.',
          ko: '그 성과가 몇 달간 유지될지는 여전히 미지수다.',
          nuance: 'whether절이 문장 주어로 오는 격식체입니다. hold는 효과가 유지되다, open question은 결론이 안 난 문제입니다.',
          grammar: 'Whether + 평서문 + 동사(단수) · hold = 유지되다 · remain an open question',
          blank: 'hold',
          nuanceShort: '결론이 나지 않은 쟁점임을 밝히는 격식 표현'
        },
        {
          id: 'n8',
          en: 'The appeal is obvious: lessons at any hour, for a fraction of the cost.',
          ko: '매력은 분명하다. 아무 시간에나, 훨씬 적은 비용으로 듣는 수업.',
          nuance: '콜론은 앞 문장을 구체적으로 풀어 주는 장치입니다. 뉴스 문장에서 자주 나오는 리듬입니다.',
          grammar: '콜론(:) = 앞 내용의 구체적 설명 · at any hour = 아무 시간에나',
          blank: 'appeal',
          nuanceShort: '콜론으로 앞의 주장을 구체적으로 풀어 주는 문장'
        }
      ],
      grammar: [
        { title: '주어 자리의 whether절', body: 'Whether the gains hold remains a question. whether절이 주어일 때 동사는 단수(remains)로 받습니다. that절 주어도 같습니다.' },
        { title: '콜론과 대시로 설명 붙이기', body: 'The appeal is obvious: ... 에서 콜론은 앞 문장을 구체적으로 풀어 줍니다. 뉴스 문장에서 자주 나오는 리듬입니다.' },
        { title: 'A, not B 강조', body: 'Retention, not novelty, is the real test. 쉼표로 B를 끼워 넣어 A를 강조합니다. 회의·발표에서도 그대로 쓸 수 있습니다.' },
        { title: '추세의 현재진행형', body: 'are reshaping, are rolling out — 지금 진행 중인 사회적 변화를 말할 때 현재진행형을 씁니다. 끝난 사실은 현재완료로.' }
      ],
      questions: [
        '이 기사의 주장을 한 문장으로 요약하면?',
        'plateau와 wears off를 내 상황에 쓸 예문으로 만들어 줘.',
        '이 글에서 반대 입장은 어느 문장에 있나요?',
        'retention을 높이는 학습법은 뭐가 있을까?'
      ]
    }
  ],
  distractors: [
    '상대의 요청을 정중히 거절하는 말',
    '가격을 흥정할 때 쓰는 표현',
    '감탄하며 놀랄 때 쓰는 말',
    '약속 시간을 미룰 때 쓰는 말',
    '칭찬을 겸손하게 받는 말',
    '길을 잃었다고 고백하는 말',
    '주문을 취소하는 말',
    '상대의 말을 되묻는 말',
    '사과를 미루는 표현',
    '비용을 청구하는 말'
  ]
};
