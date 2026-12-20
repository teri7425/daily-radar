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
  ],
  /* 질문형 입력(한국어 질문 등) 오프라인 기본 가이드 — Gemini 키 없이도 핵심 설명·예문·퀴즈 제공 */
  questionGuides: [
    {
      id: 'modal',
      match: '조동사|\\bwould\\b|\\bcould\\b|\\bshould\\b',
      emoji: '💡',
      title: 'would · could · should 뉘앙스 차이',
      explanation: {
        lead: '세 조동사 모두 ‘~할 수 있다/할 것이다’로 번역되지만, 지금 하려는 말이 가정·가능성·의무 중 어느 쪽인지가 다릅니다. would는 가정과 정중함, could는 가능성과 부드러운 부탁, should는 추천·의무·기대를 맡습니다.',
        points: [
          { head: 'would — 가정과 정중함 (~할 텐데)', body: '현실과 다른 상상을 할 때 씁니다. ‘I would buy it if I had money.’처럼 if + 과거와 짝을 이루고, 부탁할 때는 will보다 한 단계 공손한 ‘Would you ~?’가 됩니다. 과거에 반복하던 일(‘We would play here.’)에도 쓰입니다.' },
          { head: 'could — 가능성과 부드러운 부탁 (~할 수 있어요)', body: 'can의 한 걸음 물러선 표현입니다. 능력보다 ‘그럴 수도 있다’는 가능성(‘It could rain.’)이나, can you보다 부드러운 부탁(‘Could you help me?’)에 씁니다. 제안(‘We could take a taxi.’)에도 자연스럽습니다.' },
          { head: 'should — 추천·의무·기대 (~하는 게 좋겠어요)', body: 'must보다 부담이 적은 충고·추천입니다(‘You should see a doctor.’). ‘The train should arrive at six.’처럼 당연히 그럴 거라는 기대에도 쓰이고, ‘Why should I?’처럼 놀람·따짐의 느낌도 됩니다.' }
        ],
        compare: [
          { label: 'would', value: '가정 · 정중한 부탁 · 과거의 습관' },
          { label: 'could', value: '가능성 · 부드러운 부탁 · 제안' },
          { label: 'should', value: '추천 · 의무 · 기대' }
        ]
      },
      sentences: [
        { en: 'Would you mind opening the window?', ko: '창문 좀 열어 주시겠어요?', note: 'Would you mind + 동명사 = 가장 공손한 부탁. could보다 한 단계 정중합니다.' },
        { en: 'I would travel more if I had more time.', ko: '시간이 더 있다면 여행을 더 다닐 텐데.', note: 'would는 현실과 다른 가정(if + 과거)과 짝을 이룹니다.' },
        { en: 'Could you send me the file by Friday?', ko: '금요일까지 파일 보내 주실 수 있나요?', note: 'could you ~?는 can you보다 부드러운 업무 부탁입니다.' },
        { en: 'It could rain later, so take an umbrella.', ko: '나중에 비가 올 수 있으니 우산을 챙겨.', note: 'could = ~일 수도 있다. will보다 조심스러운 예측입니다.' },
        { en: 'You should check the contract before signing it.', ko: '서명하기 전에 계약서를 확인하는 게 좋겠어요.', note: 'should = 추천·충고. must보다 부담이 적습니다.' },
        { en: 'The package should arrive tomorrow.', ko: '소포는 내일 도착할 거예요.', note: 'should = 당연히 그럴 거라는 기대를 나타냅니다.' }
      ],
      expressions: [
        { en: 'Would you mind opening the window?', ko: '창문 좀 열어 주시겠어요?', nuance: '가장 공손한 부탁 틀입니다. 대답이 No라면 승낙(Not at all)이라는 점이 한국어와 반대입니다.', grammar: 'Would you mind + 동명사(-ing)', blank: 'mind', nuanceShort: '가장 공손하게 부탁하는 틀' },
        { en: 'I would travel more if I had more time.', ko: '시간이 더 있다면 여행을 더 다닐 텐데.', nuance: '현실과 다른 가정을 말할 때 would를 씁니다. if절은 과거형(I had)이지만 뜻은 현재입니다.', grammar: 'if + 과거, would + 동사원형', blank: 'would', nuanceShort: '현실과 다른 가정을 나타내는 would' },
        { en: 'Could you send me the file by Friday?', ko: '금요일까지 파일 보내 주실 수 있나요?', nuance: '업무 메일에서 can you보다 부드럽게 부탁하는 표현입니다. by Friday는 늦어도 금요일까지입니다.', grammar: 'Could you + 동사원형 ~?', blank: 'Could', nuanceShort: 'can보다 부드러운 업무 부탁' },
        { en: 'It could rain later, so take an umbrella.', ko: '나중에 비가 올 수 있으니 우산을 챙겨.', nuance: 'will보다 조심스러운 예측입니다. ~일 수도 있다는 가능성을 나타냅니다.', grammar: 'could + 동사원형 = ~일 수도 있다', blank: 'could', nuanceShort: '~일 수도 있다는 가능성' },
        { en: 'You should check the contract before signing it.', ko: '서명하기 전에 계약서를 확인하는 게 좋겠어요.', nuance: 'must보다 부드러운 추천·충고입니다. before + 동명사(signing)에 주의하세요.', grammar: 'should + 동사원형 · before + 동명사', blank: 'should', nuanceShort: '추천·충고를 나타내는 should' },
        { en: 'The package should arrive tomorrow.', ko: '소포는 내일 도착할 거예요.', nuance: '화자가 당연히 그럴 것이라고 기대할 때 쓰는 should입니다.', grammar: 'should + 동사원형 = ~할 것이다(기대)', blank: 'should', nuanceShort: '당연한 기대를 나타내는 should' }
      ],
      grammar: [
        { title: '조동사 뒤에는 항상 동사원형', body: 'would, could, should 뒤에는 to를 붙이지 않고 동사원형이 옵니다. would to go, could goes 같은 형태는 틀립니다.' },
        { title: 'Would you mind + 동명사', body: 'Would you mind 뒤에는 -ing가 옵니다. Would you mind opening ~?에 동의하면 No, not at all.처럼 No로 대답하는 점이 한국어와 반대입니다.' },
        { title: '가정법: if + 과거, would + 동사원형', body: 'I would travel more if I had more time. 실제로는 시간이 없지만 상상해서 말할 때 if절은 과거형, 본문은 would를 씁니다.' }
      ],
      questions: [
        'would와 will의 차이를 예문으로 비교해 줘.',
        'Could you ~?를 더 정중하게 말하려면?',
        'should와 must의 차이를 알려 줘.',
        '내 상황(회의에서 부탁하기)에 맞는 예문을 만들어 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'Would you mind opening the window?', ko: '창문 좀 열어 주시겠어요?', answer: 'mind', explain: 'Would you mind + 동명사(-ing) = 가장 공손한 부탁입니다.' },
        { type: 'blank', en: 'I would travel more if I had more time.', ko: '시간이 더 있다면 여행을 더 다닐 텐데.', answer: 'would', explain: '현실과 다른 가정에서는 if + 과거, 본문에 would를 씁니다.' },
        { type: 'blank', en: 'It could rain later, so take an umbrella.', ko: '나중에 비가 올 수 있으니 우산을 챙겨.', answer: 'could', explain: 'will보다 조심스러운 가능성은 could입니다.' },
        { type: 'nuance', en: 'You should check the contract before signing it.', ko: '서명하기 전에 계약서를 확인하는 게 좋겠어요.', question: '빈칸에 들어갈 말로 가장 자연스러운 것은?', body: 'You ____ check the contract before signing it.', options: ['should', 'must not', 'can\'t', 'wouldn\'t'], answer: 'should', explain: '추천·충고는 should입니다. must는 더 강한 의무입니다.' },
        { type: 'nuance', en: 'Could you send me the file by Friday?', ko: '금요일까지 파일 보내 주실 수 있나요?', question: '빈칸에 들어갈 말로 가장 부드러운 부탁 표현은?', body: '____ you send me the file by Friday?', options: ['Could', 'Must', 'Should', 'May'], answer: 'Could', explain: 'Could you ~?가 can you보다 부드러운 업무 부탁입니다.' }
      ]
    },
    {
      id: 'perfect',
      match: '현재\\s*완료|과거\\s*완료|have\\s*p\\.?\\s*p|과거분사|past\\s*(perfect|tense)?\\s*(vs|and|와|과)?\\s*present',
      emoji: '💡',
      title: '현재완료와 과거시제 차이',
      explanation: {
        lead: '과거시제는 끝난 시점을 말하고, 현재완료(have + p.p.)는 지금과 이어지는 결과·경험·계속을 말합니다. ‘언제’가 중요하면 과거시제, ‘지금 어떤 상태인지’가 중요하면 현재완료를 씁니다.',
        points: [
          { head: '과거시제 (did) — 끝난 시점', body: 'yesterday, last week, in 2024, ago처럼 끝난 시간이 있으면 과거시제입니다. ‘I lost my wallet yesterday.’는 어제 일로 끝난 사실만 말합니다.' },
          { head: '현재완료 (have done) — 지금과 이어짐', body: '경험(‘Have you ever been to Spain?’), 결과(‘I have lost my wallet.’ → 지금도 못 찾음), 계속(‘She has worked here for five years.’)을 나타냅니다.' },
          { head: '시간 표현으로 빨리 구분하기', body: 'yesterday, ago, last ~, in 2024, when은 과거시제와만 씁니다. for, since, ever, never, already, yet, just는 현재완료와 자주 짝을 이룹니다.' }
        ],
        compare: [
          { label: '과거시제', value: '끝난 시점 · did' },
          { label: '현재완료', value: '지금과 이어지는 결과·경험·계속 · have/has + p.p.' }
        ]
      },
      sentences: [
        { en: 'I have lost my wallet, so I can\'t pay.', ko: '지갑을 잃어버려서 결제할 수 없어요.', note: '잃어버린 결과가 지금 이어져 결제를 못 합니다. 언제 잃었는지는 말하지 않습니다.' },
        { en: 'I lost my wallet yesterday.', ko: '어제 지갑을 잃어버렸어요.', note: 'yesterday처럼 끝난 시점이 있으면 현재완료가 아니라 과거시제를 씁니다.' },
        { en: 'Have you ever been to Spain?', ko: '스페인에 가 본 적 있으세요?', note: 'ever를 넣어 경험을 묻는 현재완료의 대표 틀입니다. have been to = 가 본 적 있다.' },
        { en: 'She has worked here for five years.', ko: '그녀는 여기서 5년째 일하고 있어요.', note: 'for + 기간은 지금까지 계속된다는 뜻이라 현재완료를 씁니다.' },
        { en: 'We met at the conference in 2024.', ko: '우리는 2024년 컨퍼런스에서 만났어요.', note: 'in 2024는 끝난 과거 시점이라 과거시제 met을 씁니다.' },
        { en: 'I haven\'t finished the report yet.', ko: '아직 보고서를 다 끝내지 못했어요.', note: 'yet은 부정문·의문문에서 아직이라는 뜻으로 현재완료와 자주 씁니다.' }
      ],
      expressions: [
        { en: 'I have lost my wallet, so I can\'t pay.', ko: '지갑을 잃어버려서 결제할 수 없어요.', nuance: '지갑을 잃어버린 결과가 지금 이어져 결제를 못 합니다. 언제 잃었는지는 말하지 않습니다.', grammar: 'have + 과거분사 = 현재완료(결과)', blank: 'lost', nuanceShort: '결과가 지금까지 이어지는 현재완료' },
        { en: 'I lost my wallet yesterday.', ko: '어제 지갑을 잃어버렸어요.', nuance: 'yesterday라는 끝난 시점이 있으므로 현재완료가 아니라 과거시제를 씁니다.', grammar: 'yesterday + 과거시제', blank: 'lost', nuanceShort: '끝난 시점을 말하는 과거시제' },
        { en: 'Have you ever been to Spain?', ko: '스페인에 가 본 적 있으세요?', nuance: 'ever를 넣어 경험을 묻는 현재완료 대표 문장입니다. have been to = 가 본 적 있다.', grammar: 'Have you ever + 과거분사 ~?', blank: 'been', nuanceShort: '경험을 묻는 현재완료' },
        { en: 'She has worked here for five years.', ko: '그녀는 여기서 5년째 일하고 있어요.', nuance: 'for + 기간은 지금까지 계속된다는 뜻이라 현재완료를 씁니다.', grammar: 'have/has + p.p. + for + 기간', blank: 'worked', nuanceShort: '지금까지 계속을 나타내는 현재완료' },
        { en: 'We met at the conference in 2024.', ko: '우리는 2024년 컨퍼런스에서 만났어요.', nuance: 'in 2024는 끝난 과거 시점이라 과거시제 met을 씁니다.', grammar: 'in + 연도 + 과거시제', blank: 'met', nuanceShort: '특정 과거 시점의 과거시제' },
        { en: 'I haven\'t finished the report yet.', ko: '아직 보고서를 다 끝내지 못했어요.', nuance: 'yet은 부정문·의문문에서 아직이라는 뜻으로 현재완료와 함께 자주 씁니다.', grammar: 'haven\'t + p.p. + yet', blank: 'finished', nuanceShort: '아직 안 끝났다는 현재완료' }
      ],
      grammar: [
        { title: 'have/has + 과거분사', body: '주어가 he/she/it이면 has, 나머지는 have를 쓰고 뒤에는 과거분사(p.p.)가 옵니다. lost, been, worked, finished처럼 -ed 또는 불규칙 형태입니다.' },
        { title: '과거시제와 함께 쓰는 말 vs 현재완료와 함께 쓰는 말', body: 'yesterday, ago, last week, in 2024, when은 과거시제와만. for, since, ever, never, already, yet, just는 현재완료와 자주 씁니다.' },
        { title: '어느 쪽이 자연스러운가', body: '지갑을 잃어버렸어요는 지금도 못 찾았다면 I have lost my wallet, 어제 잃었다는 사실만 말하면 I lost my wallet yesterday입니다.' }
      ],
      questions: [
        '현재완료와 과거시제를 구분하는 시간 표현을 정리해 줘.',
        'I have been to와 I went to 차이를 알려 줘.',
        '현재완료 진행형(have been -ing)은 언제 써?',
        '내 문장을 현재완료로 바꿔 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'I lost my wallet yesterday.', ko: '어제 지갑을 잃어버렸어요.', answer: 'lost', explain: 'yesterday가 있으니 과거시제 lost를 씁니다.' },
        { type: 'blank', en: 'I have lost my wallet, so I can\'t pay.', ko: '지갑을 잃어버려서 결제할 수 없어요.', answer: 'lost', explain: 'have 뒤에는 과거분사 lost. 지금과 이어지는 결과를 나타냅니다.' },
        { type: 'nuance', en: 'She has worked here for five years.', ko: '그녀는 여기서 5년째 일하고 있어요.', question: '빈칸에 가장 알맞은 것은?', body: 'She ____ here for five years.', options: ['has worked', 'worked', 'works', 'is working'], answer: 'has worked', explain: 'for + 기간 = 지금까지 계속 → 현재완료 has worked.' },
        { type: 'nuance', en: 'I have seen him yesterday.', ko: '', question: '어색한 문장은?', body: '다음 중 시간 표현이 어색한 문장은?', options: ['I have seen him yesterday.', 'I saw him yesterday.', 'I have just finished it.', 'Have you ever been there?'], answer: 'I have seen him yesterday.', explain: 'yesterday는 과거시제와만 쓰므로 I saw him yesterday가 맞습니다.' }
      ]
    },
    {
      id: 'prepositions',
      match: '전치사|(^|[^a-z])in([^a-z]+)on([^a-z]+)at|(^|[^a-z])at([^a-z]+)in([^a-z]+)on|(^|[^a-z])on([^a-z]+)in([^a-z]+)at|\\bin\\b[^.]*\\bon\\b[^.]*\\bat\\b|\\bat\\b[^.]*\\bin\\b[^.]*\\bon\\b',
      emoji: '💡',
      title: 'in · on · at 전치사 차이 (시간·장소)',
      explanation: {
        lead: '전치사는 범위의 크기로 기억하면 쉽습니다. 장소는 in(넓은 안)이 가장 넓고 on(표면 위)을 거쳐 at(한 점)이 가장 좁습니다. 시간은 in(월·계절·연도), on(요일·날짜), at(시각) 순으로 좁아집니다.',
        points: [
          { head: 'in — 넓은 공간·긴 시간', body: '도시·나라·방처럼 넓은 안(‘in Busan’, ‘in the room’), 월·계절·연도·기간(‘in May’, ‘in winter’, ‘in 2026’, ‘in two hours’)에 씁니다.' },
          { head: 'on — 표면 위·특정 날짜', body: '무언가 닿아 있는 표면(‘on the table’, ‘on the wall’), 요일·날짜·기념일(‘on Monday’, ‘on May 5th’)에 씁니다. 특정 요일 아침은 ‘on Monday morning’입니다.' },
          { head: 'at — 한 점·시각', body: '특정 지점(‘at the door’, ‘at the station’, ‘at home’)과 시각(‘at 7 o\'clock’, ‘at noon’, ‘at night’)에 씁니다. arrive at은 작은 장소, arrive in은 도시·나라에 씁니다.' }
        ],
        compare: [
          { label: 'in', value: '넓은 공간 안 · 월/계절/연도' },
          { label: 'on', value: '표면 위 · 요일/날짜' },
          { label: 'at', value: '한 점 · 시각' }
        ]
      },
      sentences: [
        { en: 'I\'ll meet you at the station at seven.', ko: '7시에 역에서 만나요.', note: 'at the station = 만날 지점, at seven = 시각. 둘 다 at입니다.' },
        { en: 'The keys are on the table.', ko: '열쇠는 테이블 위에 있어요.', note: 'on = 표면에 닿아 있음.' },
        { en: 'She lives in Busan.', ko: '그녀는 부산에 살아요.', note: 'in = 도시·지역이라는 넓은 공간 안.' },
        { en: 'The meeting is on Monday morning.', ko: '회의는 월요일 아침에 있어요.', note: '보통 in the morning이지만 특정 요일이 붙으면 on Monday morning입니다.' },
        { en: 'We arrived at the airport at noon.', ko: '우리는 정오에 공항에 도착했어요.', note: 'arrive at + 특정 장소, 시각은 at noon.' },
        { en: 'It gets cold in winter.', ko: '겨울에는 추워져요.', note: '계절·월·연도는 in.' }
      ],
      expressions: [
        { en: 'I\'ll meet you at the station at seven.', ko: '7시에 역에서 만나요.', nuance: '만나는 지점은 at + 장소, 시각은 at + 숫자입니다.', grammar: 'at + 지점 · at + 시각', blank: 'station', nuanceShort: '지점과 시각에 쓰는 at' },
        { en: 'The keys are on the table.', ko: '열쇠는 테이블 위에 있어요.', nuance: '표면에 닿아 있는 것은 on입니다.', grammar: 'on + 표면', blank: 'on', nuanceShort: '표면 위에 닿아 있을 때 on' },
        { en: 'She lives in Busan.', ko: '그녀는 부산에 살아요.', nuance: '도시·나라처럼 넓은 공간 안은 in입니다.', grammar: 'in + 도시/나라', blank: 'in', nuanceShort: '넓은 공간 안을 나타내는 in' },
        { en: 'The meeting is on Monday morning.', ko: '회의는 월요일 아침에 있어요.', nuance: '요일·날짜가 붙으면 on입니다.', grammar: 'on + 요일/날짜', blank: 'on', nuanceShort: '특정 요일·날짜의 on' },
        { en: 'We arrived at the airport at noon.', ko: '우리는 정오에 공항에 도착했어요.', nuance: 'arrive at은 특정 장소(지점)에 씁니다. 도시·나라에는 arrive in.', grammar: 'arrive at + 장소 · at noon', blank: 'at', nuanceShort: '특정 장소 지점에 도착할 때 at' },
        { en: 'It gets cold in winter.', ko: '겨울에는 추워져요.', nuance: '계절·월·연도는 in입니다.', grammar: 'in + 계절/월/연도', blank: 'in', nuanceShort: '계절·월·연도에 쓰는 in' }
      ],
      grammar: [
        { title: '장소: in > on > at', body: '넓은 공간 안은 in(Busan, the room), 표면 위는 on(the table), 한 점은 at(the door, the station)입니다.' },
        { title: '시간: in > on > at', body: '월·계절·연도는 in(May, winter, 2026), 요일·날짜는 on(Monday, May 5th), 시각은 at(seven, noon, night)입니다.' },
        { title: 'arrive at / arrive in', body: '공항·역처럼 특정 지점은 arrive at, 도시·나라는 arrive in입니다. get to는 둘 다 됩니다.' }
      ],
      questions: [
        'in time과 on time 차이가 뭐야?',
        'at night와 in the night 차이를 알려 줘.',
        '내 일정 문장에 in/on/at을 채워 줘.',
        '장소 전치사 in/on/at 예문을 더 만들어 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'I\'ll meet you at the station at seven.', ko: '7시에 역에서 만나요.', answer: 'at', explain: '만나는 지점은 at + 장소입니다.' },
        { type: 'blank', en: 'The keys are on the table.', ko: '열쇠는 테이블 위에 있어요.', answer: 'on', explain: '표면 위는 on입니다.' },
        { type: 'nuance', en: 'The meeting is on Monday morning.', ko: '회의는 월요일 아침에 있어요.', question: '빈칸에 알맞은 것은?', body: 'The meeting is ____ Monday morning.', options: ['on', 'in', 'at', 'to'], answer: 'on', explain: '특정 요일·날짜는 on입니다.' },
        { type: 'nuance', en: 'We arrived at the airport at noon.', ko: '우리는 정오에 공항에 도착했어요.', question: '빈칸에 알맞은 것은?', body: 'We arrived ____ the airport at noon.', options: ['at', 'in', 'on', 'to'], answer: 'at', explain: '공항처럼 특정 지점은 arrive at입니다.' }
      ]
    },
    {
      id: 'articles',
      match: '관사|(^|[^a-z])(a|an)\\b\\s*(vs\\.?|와|과|또는|/)\\s*\\bthe|\\bthe\\b\\s*(vs\\.?|와|과|또는|/)\\s*(a|an)\\b|a\\s*/\\s*the|a/an',
      emoji: '💡',
      title: 'a · an · the 관사 차이',
      explanation: {
        lead: '관사는 듣는 사람이 그게 뭔지 아는지로 고릅니다. 처음 꺼내는 하나(불특정)는 a/an, 이미 알거나 하나뿐인 것(특정)은 the이고, 셀 수 없는 것·복수 일반에는 관사를 쓰지 않습니다.',
        points: [
          { head: 'a / an — 처음 나오는 하나', body: '듣는 사람이 처음 들어서 무엇인지 모를 때 씁니다(‘a book’, ‘an apple’). 자음 소리 앞에는 a, 모음 소리 앞에는 an이고 셀 수 있는 단수 명사 앞에만 붙습니다. 직업(‘She is a doctor.’)에도 씁니다.' },
          { head: 'the — 서로 아는 것·하나뿐인 것', body: '두 번째부터 언급할 때(‘I bought a book. The book is good.’), 상황으로 무엇인지 알 수 있을 때(‘the door’, ‘the sun’), 최상급·서수 앞(‘the best’, ‘the first’)에 씁니다.' },
          { head: '관사를 쓰지 않을 때', body: '복수·불가산 명사를 일반적으로 말할 때는 관사가 없습니다(‘I like apples.’, ‘Water is important.’). ‘go to school/bed’처럼 본래 목적을 말할 때도 생략합니다.' }
        ],
        compare: [
          { label: 'a / an', value: '처음 나오는 하나 (불특정)' },
          { label: 'the', value: '서로 아는 것·하나뿐인 것 (특정)' },
          { label: '생략', value: '복수·불가산 일반' }
        ]
      },
      sentences: [
        { en: 'I bought a notebook yesterday. The notebook is very light.', ko: '어제 노트북 한 대를 샀어요. 그 노트북은 아주 가벼워요.', note: '처음에는 a, 다시 말할 때는 the.' },
        { en: 'She is an engineer at a small company.', ko: '그녀는 작은 회사의 엔지니어예요.', note: '직업 앞에는 a/an. 모음 소리 engineer 앞에는 an.' },
        { en: 'Please close the door.', ko: '문 좀 닫아 주세요.', note: '둘 다 어떤 문인지 아는 상황이라 the.' },
        { en: 'It takes an hour to get there.', ko: '거기까지 한 시간 걸려요.', note: 'hour는 h가 묵음이라 모음 소리로 시작 → an hour.' },
        { en: 'I like coffee in the morning.', ko: '나는 아침에 커피를 좋아해요.', note: '커피 일반은 관사 없음. in the morning은 굳어진 표현.' },
        { en: 'This is the best solution we have.', ko: '이게 우리가 가진 최선의 해결책이에요.', note: '최상급 앞에는 the.' }
      ],
      expressions: [
        { en: 'I bought a notebook yesterday.', ko: '어제 노트북 한 대를 샀어요.', nuance: '처음 말하는 하나라서 a를 씁니다.', grammar: 'a + 셀 수 있는 단수 명사', blank: 'a', nuanceShort: '처음 나오는 하나에 쓰는 a' },
        { en: 'She is an engineer at a small company.', ko: '그녀는 작은 회사의 엔지니어예요.', nuance: '직업 앞에는 a/an을 씁니다. engineer는 모음 소리로 시작해 an.', grammar: 'an + 모음 소리 명사', blank: 'an', nuanceShort: '모음 소리 앞의 an' },
        { en: 'Please close the door.', ko: '문 좀 닫아 주세요.', nuance: '둘 다 어떤 문인지 알고 있어 the를 씁니다.', grammar: 'the + 서로 아는 명사', blank: 'the', nuanceShort: '서로 아는 것에 쓰는 the' },
        { en: 'It takes an hour to get there.', ko: '거기까지 한 시간 걸려요.', nuance: 'hour의 h는 발음하지 않아 모음 소리로 시작합니다. 철자가 아니라 소리 기준입니다.', grammar: 'an hour (h 묵음)', blank: 'an', nuanceShort: 'hour 앞에는 an' },
        { en: 'This is the best solution we have.', ko: '이게 우리가 가진 최선의 해결책이에요.', nuance: '최상급 best 앞에는 the를 씁니다.', grammar: 'the + 최상급', blank: 'the', nuanceShort: '최상급 앞의 the' },
        { en: 'I like coffee in the morning.', ko: '나는 아침에 커피를 좋아해요.', nuance: '커피 일반에는 관사를 쓰지 않습니다.', grammar: '불가산 명사 일반 → 관사 없음', blank: 'coffee', nuanceShort: '일반적인 커피에는 관사 없음' }
      ],
      grammar: [
        { title: 'a와 an은 철자가 아니라 소리로', body: 'hour(h 묵음)는 an hour, university(유 소리)는 a university입니다. 첫 글자가 아니라 첫 소리가 기준입니다.' },
        { title: '처음 a → 다음 the', body: 'I bought a notebook. The notebook is... 처음 언급은 a, 이미 언급했거나 서로 아는 것은 the입니다.' },
        { title: '관사를 쓰지 않는 경우', body: '복수(apples), 불가산(coffee, water)을 일반적으로 말할 때와 go to school/bed처럼 본래 목적으로 가는 곳에는 관사를 쓰지 않습니다.' }
      ],
      questions: [
        'the와 a의 차이를 예문으로 더 보여 줘.',
        'an hour인데 왜 a university야?',
        '관사를 안 쓰는 명사를 정리해 줘.',
        '내 문장에 관사를 채워 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'I bought a notebook yesterday.', ko: '어제 노트북 한 대를 샀어요.', answer: 'a', explain: '처음 말하는 하나는 a입니다.' },
        { type: 'blank', en: 'It takes an hour to get there.', ko: '거기까지 한 시간 걸려요.', answer: 'an', explain: 'hour는 h가 묵음이라 모음 소리 → an입니다.' },
        { type: 'nuance', en: 'I bought a notebook yesterday. The notebook is very light.', ko: '어제 노트북 한 대를 샀어요. 그 노트북은 아주 가벼워요.', question: '가장 알맞은 것은?', body: 'I bought a notebook. ____ notebook is very light.', options: ['The', 'A', 'An', 'Some'], answer: 'The', explain: '이미 언급한 것은 the입니다.' },
        { type: 'nuance', en: 'I like coffee in the morning.', ko: '나는 아침에 커피를 좋아해요.', question: '관사가 필요 없는 문장은?', body: '관사가 들어가지 않는 문장은?', options: ['I like coffee.', 'I bought a book.', 'She is a doctor.', 'Close the door.'], answer: 'I like coffee.', explain: '불가산 일반 명사 coffee에는 관사를 쓰지 않습니다.' }
      ]
    },
    {
      id: 'gerund',
      match: 'to\\s*부정사|동명사|gerund|infinitive|\\bto\\b[^.]*\\bing\\b|\\bing\\b[^.]*\\bto\\b',
      emoji: '💡',
      title: 'to부정사 · 동명사 차이',
      explanation: {
        lead: '동사 뒤에 to + 동사원형이 오는지 동사-ing가 오는지는 앞 동사가 정합니다. 목적·의도·미래 느낌이면 to부정사, 경험·진행·사실 느낌이면 동명사라고 기억하면 쉽습니다.',
        points: [
          { head: 'to부정사 — 목적·의도·미래', body: '‘I want to go.’, ‘She decided to leave.’처럼 앞으로 하려는 일·목표를 말할 때 씁니다. want, hope, decide, plan, promise, agree, refuse, need 뒤에 주로 옵니다.' },
          { head: '동명사 — 경험·습관·사실', body: '‘I enjoy reading.’, ‘I finished writing.’처럼 이미 하거나 하고 있는 일·경험을 말할 때 씁니다. enjoy, finish, mind, avoid, keep, give up, suggest, practice 뒤에 주로 옵니다.' },
          { head: '둘 다 되는 동사는 뜻이 달라요', body: 'stop to smoke(담배 피우려고 멈춤)와 stop smoking(담배를 끊다), remember to lock(잠글 것을 기억)과 remember locking(잠갔던 것을 기억)은 뜻이 다릅니다.' }
        ],
        compare: [
          { label: 'to부정사', value: '목적·의도·미래 — want, decide, plan, hope' },
          { label: '동명사', value: '경험·습관·사실 — enjoy, finish, mind, give up' }
        ]
      },
      sentences: [
        { en: 'I enjoy reading English news in the morning.', ko: '아침에 영어 뉴스 읽는 걸 즐겨요.', note: 'enjoy 뒤에는 동명사만 옵니다.' },
        { en: 'She decided to change her job.', ko: '그녀는 직장을 옮기기로 결정했어요.', note: 'decide 뒤에는 to부정사만 옵니다.' },
        { en: 'Would you mind waiting for five minutes?', ko: '5분만 기다려 주시겠어요?', note: 'mind + 동명사. Would you mind 틀에서도 -ing입니다.' },
        { en: 'He stopped smoking last year.', ko: '그는 작년에 담배를 끊었어요.', note: 'stop + 동명사 = 하던 것을 끊다. stop to smoke는 피우려고 멈추다는 뜻입니다.' },
        { en: 'Please remember to lock the door.', ko: '문 잠그는 걸 꼭 기억해 주세요.', note: 'remember + to부정사 = 앞으로 할 일을 기억.' },
        { en: 'We plan to launch the service in March.', ko: '우리는 3월에 서비스를 출시할 계획이에요.', note: 'plan + to부정사.' }
      ],
      expressions: [
        { en: 'I enjoy reading English news in the morning.', ko: '아침에 영어 뉴스 읽는 걸 즐겨요.', nuance: 'enjoy 뒤에는 동명사(-ing)만 옵니다.', grammar: 'enjoy + 동명사', blank: 'reading', nuanceShort: 'enjoy 뒤의 동명사' },
        { en: 'She decided to change her job.', ko: '그녀는 직장을 옮기기로 결정했어요.', nuance: 'decide 뒤에는 to부정사만 옵니다.', grammar: 'decide + to부정사', blank: 'change', nuanceShort: 'decide 뒤의 to부정사' },
        { en: 'Would you mind waiting for five minutes?', ko: '5분만 기다려 주시겠어요?', nuance: 'mind 뒤에는 동명사가 옵니다.', grammar: 'mind + 동명사', blank: 'waiting', nuanceShort: 'mind 뒤의 동명사' },
        { en: 'He stopped smoking last year.', ko: '그는 작년에 담배를 끊었어요.', nuance: 'stop + 동명사 = 하던 습관을 끊다.', grammar: 'stop + 동명사 = ~을 끊다', blank: 'smoking', nuanceShort: 'stop + 동명사 = 끊다' },
        { en: 'Please remember to lock the door.', ko: '문 잠그는 걸 꼭 기억해 주세요.', nuance: 'remember + to부정사 = 앞으로 할 일을 기억합니다.', grammar: 'remember + to부정사', blank: 'lock', nuanceShort: 'remember + to부정사 = 할 일 기억' },
        { en: 'We plan to launch the service in March.', ko: '우리는 3월에 서비스를 출시할 계획이에요.', nuance: 'plan 뒤에는 to부정사가 옵니다.', grammar: 'plan + to부정사', blank: 'launch', nuanceShort: 'plan 뒤의 to부정사' }
      ],
      grammar: [
        { title: '뒤에 to부정사가 오는 동사', body: 'want, hope, decide, plan, promise, agree, refuse, need + to do. I want to go.가 맞고 I want going.은 틀립니다.' },
        { title: '뒤에 동명사가 오는 동사', body: 'enjoy, finish, mind, avoid, keep, give up, suggest, practice + -ing. I enjoy reading.이 맞습니다.' },
        { title: '뜻이 달라지는 stop / remember / forget', body: 'stop to smoke(피우려고 멈춤)와 stop smoking(끊다), remember to lock(잠글 것을 기억)과 remember locking(잠갔던 것을 기억), forget to do(할 일을 잊다)와 forget doing(했던 일을 잊다)은 뜻이 다릅니다.' }
      ],
      questions: [
        'to부정사만 오는 동사를 더 알려 줘.',
        'remember to와 remember -ing 차이를 예문으로 보여 줘.',
        '내가 쓴 문장이 맞는지 봐 줘.',
        '동명사 주어는 단수야 복수야?'
      ],
      quiz: [
        { type: 'blank', en: 'I enjoy reading English news in the morning.', ko: '아침에 영어 뉴스 읽는 걸 즐겨요.', answer: 'reading', explain: 'enjoy 뒤에는 동명사가 옵니다.' },
        { type: 'blank', en: 'She decided to change her job.', ko: '그녀는 직장을 옮기기로 결정했어요.', answer: 'to change', explain: 'decide 뒤에는 to부정사가 옵니다.' },
        { type: 'nuance', en: 'Would you mind waiting for five minutes?', ko: '5분만 기다려 주시겠어요?', question: '빈칸에 알맞은 것은?', body: 'Would you mind ____ for five minutes?', options: ['waiting', 'to wait', 'wait', 'waited'], answer: 'waiting', explain: 'mind + 동명사입니다.' },
        { type: 'nuance', en: 'He stopped smoking last year.', ko: '그는 작년에 담배를 끊었어요.', question: '빈칸에 알맞은 것은? (담배를 끊었다)', body: 'He stopped ____ last year. (담배를 끊었다)', options: ['smoking', 'to smoke', 'smoke', 'smoked'], answer: 'smoking', explain: 'stop + 동명사 = 하던 것을 끊다. stop to smoke는 피우려고 멈추다입니다.' }
      ]
    },
    {
      id: 'airport-lost',
      match: '공항.*(짐|수하물|캐리어|가방)|(짐|수하물|캐리어|가방).*(분실|잃|안 나|사라|못 찾)|lost.*(luggage|baggage|bag|suitcase)|missing.*(bag|luggage|suitcase)|baggage claim',
      emoji: '💡',
      title: '공항에서 짐을 잃어버렸을 때 표현',
      explanation: {
        lead: '수하물이 벨트에서 안 나오거나 잃어버렸을 때는 어디서·어떤 가방인지 먼저 말하고 찾을 수 있는지 묻습니다. 핵심 단어는 baggage claim(수하물 찾는 곳), missing(분실된), lost and found(분실물 센터)입니다.',
        points: [
          { head: '어디에서 말하나', body: '짐이 안 나오면 baggage claim의 service desk, 공항 안에서 잃어버렸으면 lost and found에 가서 말합니다. Excuse me로 시작하면 부드럽습니다.' },
          { head: '내 가방을 묘사하는 틀', body: 'It is a black hard case with a blue sticker on the handle.처럼 색·크기·재질 + with + 특징(스티커, 이름표, 바퀴)으로 설명하면 빨리 찾습니다.' },
          { head: '신고하고 찾을 때 쓰는 말', body: 'My suitcase didn\'t come out on the belt.(벨트에서 안 나왔어요), I\'d like to report a missing bag.(분실 신고하고 싶어요), Could you check whether it was sent to another city?(다른 도시로 갔는지 확인해 주세요).' }
        ],
        compare: [
          { label: '신고', value: 'I\'d like to report a missing bag.' },
          { label: '묘사', value: 'It\'s a black case with a blue sticker.' },
          { label: '인도 요청', value: 'Please send it to my hotel when you find it.' }
        ]
      },
      sentences: [
        { en: 'Excuse me, my suitcase didn\'t come out on the belt.', ko: '실례합니다, 제 캐리어가 벨트에서 나오지 않았어요.', note: 'didn\'t come out = 나오지 않았다. belt = 수하물 벨트.' },
        { en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', note: 'I\'d like to + 동사원형 = 정중한 요청.' },
        { en: 'It\'s a black hard case with a blue sticker on the handle.', ko: '손잡이에 파란 스티커가 붙은 검은색 하드 케이스예요.', note: 'with + 특징으로 가방을 묘사합니다.' },
        { en: 'Could you check whether it was sent to another city?', ko: '다른 도시로 잘못 보내졌는지 확인해 주시겠어요?', note: 'check whether + 주어 + 동사 = 확인 요청.' },
        { en: 'How many days will it take to find it?', ko: '찾는 데 며칠 걸리나요?', note: 'How long / How many days will it take ~?로 소요 시간을 묻습니다.' },
        { en: 'Please send it to my hotel when you find it.', ko: '찾으면 호텔로 보내 주세요.', note: 'when + 현재시제 = 미래의 뜻.' }
      ],
      expressions: [
        { en: 'My suitcase didn\'t come out on the belt.', ko: '제 캐리어가 벨트에서 나오지 않았어요.', nuance: '벨트에서 짐이 안 나왔다고 말할 때 쓰는 첫 문장입니다.', grammar: 'didn\'t + 동사원형', blank: 'come', nuanceShort: '벨트에서 안 나왔을 때' },
        { en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', nuance: 'I want to보다 정중한 I\'d like to. 공항 데스크에서 바로 쓰는 표현입니다.', grammar: 'I\'d like to + 동사원형', blank: 'report', nuanceShort: '분실 신고를 정중히 말할 때' },
        { en: 'It\'s a black hard case with a blue sticker on the handle.', ko: '손잡이에 파란 스티커가 붙은 검은색 하드 케이스예요.', nuance: 'with 뒤에 특징을 붙여 가방을 묘사합니다.', grammar: 'with + 특징 · on the handle', blank: 'sticker', nuanceShort: '가방을 묘사하는 with 틀' },
        { en: 'Could you check whether it was sent to another city?', ko: '다른 도시로 잘못 보내졌는지 확인해 주시겠어요?', nuance: 'whether절로 ~인지를 묻습니다.', grammar: 'check whether + 주어 + 동사', blank: 'whether', nuanceShort: '~인지 확인해 달라고 할 때' },
        { en: 'How many days will it take to find it?', ko: '찾는 데 며칠 걸리나요?', nuance: '소요 시간을 물을 때 How many days / How long will it take ~?를 씁니다.', grammar: 'How long will it take to + 동사원형?', blank: 'take', nuanceShort: '며칠 걸리는지 물을 때' },
        { en: 'Please send it to my hotel when you find it.', ko: '찾으면 호텔로 보내 주세요.', nuance: 'when절에 현재시제를 써서 미래를 말합니다.', grammar: 'send + it + to + 장소', blank: 'send', nuanceShort: '찾으면 호텔로 보내 달라고 할 때' }
      ],
      grammar: [
        { title: 'I\'d like to + 동사원형', body: 'I want to보다 정중한 표현입니다. 공항 데스크·호텔에서 부탁할 때 I\'d like to report a missing bag.처럼 씁니다.' },
        { title: '가방 묘사: It\'s a + 색·재질 + with + 특징', body: 'It\'s a black hard case with a blue sticker on the handle. with 뒤에 스티커·이름표·바퀴 같은 특징을 붙이면 찾기 쉬워집니다.' },
        { title: 'when + 현재시제 = 미래', body: 'Please send it to my hotel when you find it.에서 when절은 미래의 일이지만 현재시제 find를 씁니다.' }
      ],
      questions: [
        '보상(claim) 신청은 어떻게 말해?',
        '짐이 파손됐을 때 항의 표현을 알려 줘.',
        '수하물 신고서에 쓰는 영어를 알려 줘.',
        '내 가방을 묘사하는 문장을 만들어 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'My suitcase didn\'t come out on the belt.', ko: '제 캐리어가 벨트에서 나오지 않았어요.', answer: 'come', explain: 'didn\'t 뒤에는 동사원형 come입니다.' },
        { type: 'blank', en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', answer: 'report', explain: 'I\'d like to + 동사원형 report입니다.' },
        { type: 'nuance', en: 'It\'s a black hard case with a blue sticker on the handle.', ko: '손잡이에 파란 스티커가 붙은 검은색 하드 케이스예요.', question: '빈칸에 알맞은 것은?', body: 'It\'s a black case ____ a blue sticker on the handle.', options: ['with', 'of', 'for', 'by'], answer: 'with', explain: '특징을 붙일 때는 with를 씁니다.' },
        { type: 'nuance', en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', question: '가장 정중한 표현은?', body: '공항 데스크에서 분실 신고를 할 때 가장 정중한 말은?', options: ['I\'d like to report a missing bag.', 'My bag is gone.', 'I lost bag.', 'Where my bag?'], answer: 'I\'d like to report a missing bag.', explain: 'I\'d like to + 동사원형이 가장 정중합니다.' }
      ]
    }
  ],
  /* 내장 가이드에 없는 질문의 오프라인 폴백 — 궁금한 것을 영어로 묻는 표현 + Gemini 키 안내 */
  questionToolkit: {
    sentences: [
      { en: 'Could you explain the difference between these two words?', ko: '이 두 단어의 차이를 설명해 주시겠어요?', note: 'Could you explain ~? = 정중하게 설명을 요청하는 틀.' },
      { en: 'How do you say this in English?', ko: '이걸 영어로 뭐라고 해요?', note: 'How do you say + 한국어 표현 + in English?' },
      { en: 'What does this expression mean in this context?', ko: '이 표현은 이 문맥에서 무슨 뜻이에요?', note: 'What does + 표현 + mean = 뜻을 묻는 틀.' },
      { en: 'Can you give me a few example sentences?', ko: '예문 몇 개 만들어 주시겠어요?', note: 'give me a few example sentences = 예문 요청.' }
    ],
    expressions: [
      { en: 'Could you explain the difference between these two words?', ko: '이 두 단어의 차이를 설명해 주시겠어요?', nuance: '정중하게 설명을 요청할 때 쓰는 틀입니다.', grammar: 'Could you explain + 명사?', blank: 'explain', nuanceShort: '정중하게 설명을 요청하는 틀' },
      { en: 'How do you say this in English?', ko: '이걸 영어로 뭐라고 해요?', nuance: '모르는 한국어 표현을 영어로 물을 때 씁니다.', grammar: 'How do you say ~ in English?', blank: 'say', nuanceShort: '영어로 어떻게 말하는지 묻기' },
      { en: 'What does this expression mean in this context?', ko: '이 표현은 이 문맥에서 무슨 뜻이에요?', nuance: '단어가 아니라 문맥 속 의미를 물을 때 씁니다.', grammar: 'What does + 명사 + mean?', blank: 'mean', nuanceShort: '문맥 속 뜻을 묻기' },
      { en: 'Can you give me a few example sentences?', ko: '예문 몇 개 만들어 주시겠어요?', nuance: '예문을 더 달라고 부탁하는 표현입니다.', grammar: 'give me + a few + 복수 명사', blank: 'example', nuanceShort: '예문을 요청할 때' }
    ],
    grammar: [
      { title: '모르는 것을 영어로 묻는 기본 틀', body: 'Could you explain ~? / How do you say ~ in English? / What does ~ mean? / Can you give me an example? 네 가지를 외워 두면 어떤 궁금증도 영어로 물어볼 수 있습니다.' }
    ],
    questions: [
      '설정에서 Gemini 키를 저장하려면?',
      '이 앱의 내장 질문 가이드는 뭐가 있어?',
      'would, could, should 차이를 알려 줘.',
      '현재완료와 과거 차이를 알려 줘.'
    ]
  }
};
