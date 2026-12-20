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
      title: 'would · could · should 원어민 감각',
      explanation: {
        lead: '원어민은 would·could·should를 ‘과거형’으로 느끼지 않습니다. 세 단어 모두 지금 말하는 현실에서 한 발 물러서서 부드럽게 말하는 거리감을 담고 있습니다. 그 거리감이 would는 상상 속 장면, could는 열어 둔 가능성, should는 자연스럽게 흘러가야 할 방향으로 갈라집니다.',
        points: [
          { head: 'would — 한 발 물러서서 상상하는 장면 / 공손한 의향', body: '지금 사실은 아니지만 머릿속에 다른 장면을 띄우는 느낌입니다. ‘시간이 더 있다면 여행을 더 다닐 텐데’처럼 현실과 다른 상상을 그릴 때 쓰고, 부탁의 ‘Would you ~?’는 상대가 결정할 여지를 남기며 살짝 거리를 두는 공손함이 됩니다. 어릴 적 자주 하던 일을 떠올릴 때(‘We would play here.’)도 같은 ‘그때의 장면’ 감각입니다.' },
          { head: 'could — 열어 둔 가능성 / 조심스러운 제안', body: '문을 살짝 열어 두는 느낌입니다. ‘비가 올 수도 있어’처럼 확실히 닫지 않고 가능성만 남길 때, ‘우리 택시 타는 게 어때?’처럼 여러 선택지 중 하나를 가볍게 내밀 때 씁니다. 부탁의 ‘Could you ~?’는 ‘해 줄 수 있는 상황인지’ 하고 여유를 두고 묻는 조심스러움이 담깁니다.' },
          { head: 'should — 자연스럽게 흘러가는 방향 / 합리적 기대', body: '‘이쪽으로 가는 게 자연스럽다’는 방향 감각입니다. ‘의사한테 가 보는 게 좋겠어’처럼 상대를 위한 합리적인 방향을 가리키고, ‘기차는 6시에 닿을 거야’처럼 이치상 그렇게 되어야 한다는 기대를 담습니다. must처럼 밀어붙이지 않아 조언의 온도가 부드럽습니다.' }
        ],
        compare: [
          { label: 'would', value: '상상·가정 속 선택 / 공손한 의향 — 한 발 물러선 거리감' },
          { label: 'could', value: '열려 있는 가능성 / 조심스러운 제안 — 문을 열어 둔 느낌' },
          { label: 'should', value: '자연스럽게 흘러가는 방향 / 합리적 기대' }
        ]
      },
      sentences: [
        { en: 'Would you mind opening the window?', ko: '창문 좀 열어 주시겠어요?', note: 'mind(꺼리다)를 앞에 두어 ‘폐 끼치지 않을까요?’ 하고 조심스럽게 묻는 말투. 원어민은 Yes가 아니라 No(괜찮아요)로 승낙합니다.' },
        { en: 'I would travel more if I had more time.', ko: '시간이 더 있다면 여행을 더 다닐 텐데.', note: '시간이 없다는 현실에서 한 발 물러서 다른 장면을 그리는 would. if절의 과거형은 ‘지금 사실이 아님’을 표시하는 거리감입니다.' },
        { en: 'Could you send me the file by Friday?', ko: '금요일까지 파일 보내 주실 수 있나요?', note: 'can은 ‘할 수 있어?’라는 직접 확인, could는 ‘보낼 수 있는 상황인지’ 하고 여유를 둔 부탁이라 업무 메일에서 더 부드럽습니다.' },
        { en: 'It could rain later, so take an umbrella.', ko: '나중에 비가 올 수 있으니 우산을 챙겨.', note: 'will처럼 단정하지 않고 가능성만 열어 두는 could. 충고를 부드럽게 덧붙입니다.' },
        { en: 'You should check the contract before signing it.', ko: '서명하기 전에 계약서를 확인하는 게 좋겠어요.', note: '‘확인하는 쪽으로 가는 게 자연스러워’ 하고 방향을 짚어 주는 should. 명령이 아니라 조언의 온도입니다.' },
        { en: 'The package should arrive tomorrow.', ko: '소포는 내일 도착할 거예요.', note: '어제 보냈으니 이치상 내일 닿아야 한다는 기대. should에는 화자의 조용한 계산이 깔려 있습니다.' }
      ],
      expressions: [
        { en: 'Would you mind opening the window?', ko: '창문 좀 열어 주시겠어요?', nuance: '상대의 부담을 먼저 헤아리며 한 발 물러서 부탁하는 틀입니다. 대답이 No라면 승낙(Not at all)이라는 점이 한국어와 반대입니다.', grammar: 'Would you mind + 동명사(-ing)', blank: 'mind', nuanceShort: '폐 끼칠까 봐 조심스럽게 부탁하는 틀' },
        { en: 'I would travel more if I had more time.', ko: '시간이 더 있다면 여행을 더 다닐 텐데.', nuance: '현실과 다른 장면을 머릿속에 띄우는 would. if절의 과거형은 지금 사실이 아님을 표시하는 거리감입니다.', grammar: 'if + 과거, would + 동사원형', blank: 'would', nuanceShort: '현실과 다른 상상 장면을 그리는 would' },
        { en: 'Could you send me the file by Friday?', ko: '금요일까지 파일 보내 주실 수 있나요?', nuance: 'can you보다 한 걸음 물러서 ‘보낼 수 있는 상황인지’ 조심스럽게 묻는 부탁입니다. by Friday는 늦어도 금요일까지입니다.', grammar: 'Could you + 동사원형 ~?', blank: 'Could', nuanceShort: '여유를 두고 조심스럽게 묻는 부탁' },
        { en: 'It could rain later, so take an umbrella.', ko: '나중에 비가 올 수 있으니 우산을 챙겨.', nuance: '가능성의 문을 열어 둔 could. will보다 조심스러운 예측입니다.', grammar: 'could + 동사원형 = ~일 수도 있다', blank: 'could', nuanceShort: '가능성만 열어 두는 could' },
        { en: 'You should check the contract before signing it.', ko: '서명하기 전에 계약서를 확인하는 게 좋겠어요.', nuance: '자연스럽게 가야 할 방향을 짚어 주는 should. must보다 부담이 적은 조언입니다.', grammar: 'should + 동사원형 · before + 동명사', blank: 'should', nuanceShort: '자연스러운 방향을 짚어 주는 should' },
        { en: 'The package should arrive tomorrow.', ko: '소포는 내일 도착할 거예요.', nuance: '이치상 그렇게 되어야 한다는 기대를 담은 should입니다.', grammar: 'should + 동사원형 = ~할 것이다(기대)', blank: 'should', nuanceShort: '이치상 당연한 기대를 담은 should' }
      ],
      grammar: [
        { title: '조동사 뒤에는 동사원형', body: 'would, could, should 뒤에는 to 없이 동사원형이 옵니다. would to go, could goes는 어색합니다. 원어민은 조동사 뒤에서 동사의 이미지만 바꿔 끼웁니다.' },
        { title: 'Would you mind + 동명사', body: 'Would you mind opening ~?처럼 -ing가 옵니다. 동의할 때 No, not at all.이라고 No로 답하는 것이 한국어와 반대입니다.' },
        { title: '가정법: if + 과거, would + 동사원형', body: 'I would travel more if I had more time.은 시간이 없다는 현실에서 한 발 물러서 상상하는 그림입니다. if절의 과거형은 ‘지금 사실이 아님’ 표시입니다.' }
      ],
      questions: [
        'would와 will의 차이를 예문으로 비교해 줘.',
        'Could you ~?를 더 정중하게 말하려면?',
        'should와 must의 차이를 알려 줘.',
        '내 상황(회의에서 부탁하기)에 맞는 예문을 만들어 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'Would you mind opening the window?', ko: '창문 좀 열어 주시겠어요?', answer: 'mind', explain: 'Would you mind + 동명사(-ing) — 상대 부담을 헤아리며 조심스럽게 부탁하는 틀입니다.' },
        { type: 'blank', en: 'I would travel more if I had more time.', ko: '시간이 더 있다면 여행을 더 다닐 텐데.', answer: 'would', explain: '현실과 다른 상상 장면을 그릴 때 if + 과거, 본문에 would를 씁니다.' },
        { type: 'blank', en: 'It could rain later, so take an umbrella.', ko: '나중에 비가 올 수 있으니 우산을 챙겨.', answer: 'could', explain: '가능성만 열어 두는 조심스러운 예측은 could입니다.' },
        { type: 'nuance', en: 'You should check the contract before signing it.', ko: '서명하기 전에 계약서를 확인하는 게 좋겠어요.', question: '빈칸에 들어갈 말로 가장 자연스러운 것은?', body: 'You ____ check the contract before signing it.', options: ['should', 'must not', 'can\'t', 'wouldn\'t'], answer: 'should', explain: '‘확인하는 쪽으로 가는 게 자연스럽다’는 방향 감각이 should입니다. must는 더 강하게 밀어붙입니다.' },
        { type: 'nuance', en: 'Could you send me the file by Friday?', ko: '금요일까지 파일 보내 주실 수 있나요?', question: '빈칸에 들어갈 말로 가장 부드러운 부탁 표현은?', body: '____ you send me the file by Friday?', options: ['Could', 'Must', 'Should', 'May'], answer: 'Could', explain: 'Could you ~?는 ‘보낼 수 있는 상황인지’ 하고 여유를 두고 묻는 부드러운 부탁입니다.' }
      ]
    },
    {
      id: 'perfect',
      match: '현재\\s*완료|과거\\s*완료|have\\s*p\\.?\\s*p|과거분사|past\\s*(perfect|tense)?\\s*(vs|and|와|과)?\\s*present',
      emoji: '💡',
      title: '현재완료와 과거 — 지금과 이어진 장면인가, 끝난 사진인가',
      explanation: {
        lead: '원어민은 현재완료(have + p.p.)를 ‘과거와 현재가 이어진 하나의 장면’으로 느낍니다. 과거시제는 카메라를 끝난 그 순간에 고정한 사진, 현재완료는 그 일이 지금 내 눈앞에 결과·경험·계속으로 남아 있는 느낌입니다. 그래서 ‘언제’를 말하면 과거, ‘지금’이 중요하면 현재완료를 고릅니다.',
        points: [
          { head: '과거시제 — 그때에 핀으로 꽂아 둔 사진', body: 'yesterday, last week, in 2024처럼 끝난 시간을 가리키는 핀이 꽂히면 과거시제입니다. ‘어제 지갑을 잃었어’는 그 순간의 사건만 떠올리고 지금 찾았는지는 말하지 않습니다.' },
          { head: '현재완료 — 지금 내 앞에 남아 있는 결과·경험·계속', body: '‘지갑을 잃어버려서 결제를 못 해’처럼 잃어버린 결과가 지금 발밑까지 이어질 때, ‘가 본 적 있어?’처럼 지금까지의 경험 상자를 열 때, ‘5년째 일하고 있어’처럼 지금도 이어질 때 씁니다. 그래서 have lost는 ‘지금도 못 찾은 상태’, lost는 ‘어제의 사건’입니다.' },
          { head: '시간 표현이 시제를 데려옵니다', body: 'yesterday, ago, last ~, in 2024, when을 들으면 원어민 머릿속엔 끝난 사진이 떠올라 과거시제가 따라옵니다. for, since, ever, never, already, yet, just는 지금과 이어지는 선을 그려 현재완료와 자연스럽게 붙습니다.' }
        ],
        compare: [
          { label: '과거시제', value: '끝난 순간에 핀으로 고정한 사진 · did' },
          { label: '현재완료', value: '지금 내 앞에 남아 있는 장면 — 결과·경험·계속 · have/has + p.p.' }
        ]
      },
      sentences: [
        { en: 'I have lost my wallet, so I can\'t pay.', ko: '지갑을 잃어버려서 결제할 수 없어요.', note: '잃어버린 일이 지금 ‘결제 불가’라는 결과로 눈앞에 남아 있어 have lost. 언제 잃었는지는 중요하지 않습니다.' },
        { en: 'I lost my wallet yesterday.', ko: '어제 지갑을 잃어버렸어요.', note: 'yesterday라는 핀이 꽂혀 그 순간의 사진만 말합니다. 지금 찾았는지는 이 문장에 없습니다.' },
        { en: 'Have you ever been to Spain?', ko: '스페인에 가 본 적 있으세요?', note: '태어나서 지금까지의 경험 상자를 여는 질문. have been to는 ‘가서 돌아온 경험’을 뜻합니다.' },
        { en: 'She has worked here for five years.', ko: '그녀는 여기서 5년째 일하고 있어요.', note: '5년 전에 시작한 일이 지금 이 순간까지 끊기지 않고 이어지는 그림이라 현재완료입니다.' },
        { en: 'We met at the conference in 2024.', ko: '우리는 2024년 컨퍼런스에서 만났어요.', note: '2024년이라는 끝난 사진 속 장면이라 met. 지금도 만나고 있는지는 말하지 않습니다.' },
        { en: 'I haven\'t finished the report yet.', ko: '아직 보고서를 다 끝내지 못했어요.', note: 'yet은 ‘지금까지도 아직’이라는 여지. 보고서가 여전히 책상 위에 남아 있는 느낌입니다.' }
      ],
      expressions: [
        { en: 'I have lost my wallet, so I can\'t pay.', ko: '지갑을 잃어버려서 결제할 수 없어요.', nuance: '잃어버린 결과가 지금 이어져 결제를 못 합니다. ‘지금도 못 찾은 상태’를 그리는 현재완료입니다.', grammar: 'have + 과거분사 = 현재완료(결과)', blank: 'lost', nuanceShort: '결과가 지금 눈앞에 남아 있는 현재완료' },
        { en: 'I lost my wallet yesterday.', ko: '어제 지갑을 잃어버렸어요.', nuance: 'yesterday라는 끝난 핀이 꽂혀 그때의 사진만 말하는 과거시제입니다.', grammar: 'yesterday + 과거시제', blank: 'lost', nuanceShort: '끝난 순간의 사진을 말하는 과거시제' },
        { en: 'Have you ever been to Spain?', ko: '스페인에 가 본 적 있으세요?', nuance: 'ever를 넣어 지금까지의 경험 상자를 여는 질문입니다. have been to = 가서 돌아온 경험.', grammar: 'Have you ever + 과거분사 ~?', blank: 'been', nuanceShort: '경험 상자를 여는 현재완료' },
        { en: 'She has worked here for five years.', ko: '그녀는 여기서 5년째 일하고 있어요.', nuance: 'for + 기간은 출발점부터 지금까지 이어지는 선을 그려 현재완료를 씁니다.', grammar: 'have/has + p.p. + for + 기간', blank: 'worked', nuanceShort: '지금까지 이어지는 선을 그리는 현재완료' },
        { en: 'We met at the conference in 2024.', ko: '우리는 2024년 컨퍼런스에서 만났어요.', nuance: 'in 2024는 끝난 사진 속 시간이라 과거시제 met을 씁니다.', grammar: 'in + 연도 + 과거시제', blank: 'met', nuanceShort: '끝난 사진 속 과거시제' },
        { en: 'I haven\'t finished the report yet.', ko: '아직 보고서를 다 끝내지 못했어요.', nuance: 'yet은 ‘지금까지도 아직’이라는 여지로, 일이 지금까지 이어지고 있음을 보여 줍니다.', grammar: 'haven\'t + p.p. + yet', blank: 'finished', nuanceShort: '아직 끝나지 않은 상태를 그리는 현재완료' }
      ],
      grammar: [
        { title: 'have/has + 과거분사', body: '주어가 he/she/it이면 has, 나머지는 have를 쓰고 뒤에는 과거분사(p.p.)가 옵니다. lost, been, worked, finished처럼 -ed 또는 불규칙 형태입니다.' },
        { title: '끝난 사진 vs 이어진 선', body: 'yesterday, ago, last week, in 2024, when은 끝난 사진(과거시제)과. for, since, ever, never, already, yet, just는 지금까지 이어진 선(현재완료)과 자연스럽게 붙습니다.' },
        { title: '어느 쪽이 자연스러운가', body: '지갑을 잃어버렸어요는 지금도 못 찾았다면 I have lost my wallet, 어제 잃었다는 사실만 말하면 I lost my wallet yesterday입니다.' }
      ],
      questions: [
        '현재완료와 과거시제를 구분하는 시간 표현을 정리해 줘.',
        'I have been to와 I went to 차이를 알려 줘.',
        '현재완료 진행형(have been -ing)은 언제 써?',
        '내 문장을 현재완료로 바꿔 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'I lost my wallet yesterday.', ko: '어제 지갑을 잃어버렸어요.', answer: 'lost', explain: 'yesterday라는 끝난 핀이 있어 과거시제 lost를 씁니다.' },
        { type: 'blank', en: 'I have lost my wallet, so I can\'t pay.', ko: '지갑을 잃어버려서 결제할 수 없어요.', answer: 'lost', explain: 'have 뒤에는 과거분사 lost. 잃어버린 결과가 지금까지 이어진다는 느낌입니다.' },
        { type: 'nuance', en: 'She has worked here for five years.', ko: '그녀는 여기서 5년째 일하고 있어요.', question: '빈칸에 가장 알맞은 것은?', body: 'She ____ here for five years.', options: ['has worked', 'worked', 'works', 'is working'], answer: 'has worked', explain: 'for + 기간은 지금까지 이어진 선이라 현재완료 has worked가 자연스럽습니다.' },
        { type: 'nuance', en: 'I have seen him yesterday.', ko: '', question: '어색한 문장은?', body: '다음 중 시간 표현이 어색한 문장은?', options: ['I have seen him yesterday.', 'I saw him yesterday.', 'I have just finished it.', 'Have you ever been there?'], answer: 'I have seen him yesterday.', explain: 'yesterday는 끝난 사진의 핀이라 과거시제와만 어울립니다. I saw him yesterday가 맞습니다.' }
      ]
    },
    {
      id: 'prepositions',
      match: '전치사|(^|[^a-z])in([^a-z]+)on([^a-z]+)at|(^|[^a-z])at([^a-z]+)in([^a-z]+)on|(^|[^a-z])on([^a-z]+)in([^a-z]+)at|\\bin\\b[^.]*\\bon\\b[^.]*\\bat\\b|\\bat\\b[^.]*\\bin\\b[^.]*\\bon\\b',
      emoji: '💡',
      title: 'in · on · at — 안·닿음·점, 원어민의 그림',
      explanation: {
        lead: '원어민은 in·on·at을 ‘안·닿음·점’이라는 그림으로 느낍니다. in은 무언가에 둘러싸인 넓은 안, on은 표면에 닿아 있는 느낌, at은 지도 위 한 점을 콕 찍는 느낌입니다. 시간도 똑같이 그릇의 크기(긴 기간 → 하루 → 시각)로 좁혀집니다.',
        points: [
          { head: 'in — 둘러싸인 안 / 긴 시간의 울타리', body: '방·도시·나라처럼 안에 들어가 있는 그림이고, 월·계절·연도처럼 긴 시간의 울타리 안에 있는 느낌입니다. ‘in two hours’는 지금부터 두 시간이라는 울타리 안의 미래를 가리킵니다.' },
          { head: 'on — 표면에 닿아 있음 / 달력 위의 하루', body: '테이블·벽처럼 어딘가에 닿아 있는 느낌이고, 요일·날짜는 달력 위에 올려놓은 하루라는 판 위에 있다는 그림입니다. 그래서 ‘Monday morning’에는 특정 요일이라는 판이 붙어 on을 씁니다.' },
          { head: 'at — 콕 찍은 한 점 / 시계 위의 한 점', body: '문·역·집처럼 지도 위 한 점, 그리고 시각처럼 시계 위 한 점에 콕 닿는 느낌입니다. ‘at the station at seven’은 장소 한 점과 시각 한 점을 각각 짚는 말입니다. arrive at은 작은 점, arrive in은 도시·나라라는 넓은 안입니다.' }
        ],
        compare: [
          { label: 'in', value: '둘러싸인 안 · 월/계절/연도' },
          { label: 'on', value: '표면에 닿음 · 요일/날짜 판 위' },
          { label: 'at', value: '콕 찍은 한 점 · 시각' }
        ]
      },
      sentences: [
        { en: 'I\'ll meet you at the station at seven.', ko: '7시에 역에서 만나요.', note: '만날 한 점(역)과 시각 한 점(7시)을 각각 짚어 at을 두 번 씁니다. 둘 다 점으로 느껴집니다.' },
        { en: 'The keys are on the table.', ko: '열쇠는 테이블 위에 있어요.', note: '열쇠가 테이블 표면에 닿아 있는 그림이라 on.' },
        { en: 'She lives in Busan.', ko: '그녀는 부산에 살아요.', note: '부산이라는 울타리 안에 들어가 사는 느낌이라 in.' },
        { en: 'The meeting is on Monday morning.', ko: '회의는 월요일 아침에 있어요.', note: '월요일은 달력 위에 올려놓은 하루라는 판. 그 판 위에 올라가면 on Monday morning입니다.' },
        { en: 'We arrived at the airport at noon.', ko: '우리는 정오에 공항에 도착했어요.', note: '공항은 지도 위 한 점이라 arrive at. 정오도 시계 위 한 점이라 at noon입니다.' },
        { en: 'It gets cold in winter.', ko: '겨울에는 추워져요.', note: '겨울이라는 긴 계절의 울타리 안에 들어간 느낌이라 in.' }
      ],
      expressions: [
        { en: 'I\'ll meet you at the station at seven.', ko: '7시에 역에서 만나요.', nuance: '만나는 지점(역)과 시각(7시)을 각각 한 점으로 콕 짚어 at을 씁니다.', grammar: 'at + 지점 · at + 시각', blank: 'station', nuanceShort: '지점과 시각을 한 점으로 짚는 at' },
        { en: 'The keys are on the table.', ko: '열쇠는 테이블 위에 있어요.', nuance: '열쇠가 테이블 표면에 닿아 있는 그림이라 on입니다.', grammar: 'on + 표면', blank: 'on', nuanceShort: '표면에 닿아 있을 때 on' },
        { en: 'She lives in Busan.', ko: '그녀는 부산에 살아요.', nuance: '도시라는 넓은 울타리 안에 들어가 사는 느낌이라 in입니다.', grammar: 'in + 도시/나라', blank: 'in', nuanceShort: '울타리 안을 나타내는 in' },
        { en: 'The meeting is on Monday morning.', ko: '회의는 월요일 아침에 있어요.', nuance: '요일·날짜는 달력 위의 하루라는 판 위에 올려놓은 느낌이라 on입니다.', grammar: 'on + 요일/날짜', blank: 'on', nuanceShort: '달력 위 하루 판에 있는 on' },
        { en: 'We arrived at the airport at noon.', ko: '우리는 정오에 공항에 도착했어요.', nuance: '공항은 지도 위 한 점이라 arrive at. 도시·나라처럼 넓은 안에는 arrive in.', grammar: 'arrive at + 장소 · at noon', blank: 'at', nuanceShort: '지도 위 한 점에 도착할 때 at' },
        { en: 'It gets cold in winter.', ko: '겨울에는 추워져요.', nuance: '계절·월·연도는 긴 시간의 울타리 안이라 in입니다.', grammar: 'in + 계절/월/연도', blank: 'in', nuanceShort: '계절·월·연도의 울타리 안 in' }
      ],
      grammar: [
        { title: '장소: 안(in) > 표면(on) > 점(at)', body: '넓은 울타리 안은 in(Busan, the room), 표면에 닿아 있으면 on(the table), 콕 찍은 한 점은 at(the door, the station)입니다.' },
        { title: '시간: 긴 울타리(in) > 하루 판(on) > 한 점(at)', body: '월·계절·연도는 in(May, winter, 2026), 요일·날짜는 on(Monday, May 5th), 시각은 at(seven, noon, night)입니다.' },
        { title: 'arrive at / arrive in', body: '공항·역처럼 콕 찍은 한 점은 arrive at, 도시·나라라는 넓은 안은 arrive in입니다. get to는 둘 다 됩니다.' }
      ],
      questions: [
        'in time과 on time 차이가 뭐야?',
        'at night와 in the night 차이를 알려 줘.',
        '내 일정 문장에 in/on/at을 채워 줘.',
        '장소 전치사 in/on/at 예문을 더 만들어 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'I\'ll meet you at the station at seven.', ko: '7시에 역에서 만나요.', answer: 'at', explain: '만나는 지점은 콕 찍은 한 점이라 at + 장소입니다.' },
        { type: 'blank', en: 'The keys are on the table.', ko: '열쇠는 테이블 위에 있어요.', answer: 'on', explain: '표면에 닿아 있는 그림은 on입니다.' },
        { type: 'nuance', en: 'The meeting is on Monday morning.', ko: '회의는 월요일 아침에 있어요.', question: '빈칸에 알맞은 것은?', body: 'The meeting is ____ Monday morning.', options: ['on', 'in', 'at', 'to'], answer: 'on', explain: '요일·날짜는 달력 위 하루라는 판 위에 있는 느낌이라 on입니다.' },
        { type: 'nuance', en: 'We arrived at the airport at noon.', ko: '우리는 정오에 공항에 도착했어요.', question: '빈칸에 알맞은 것은?', body: 'We arrived ____ the airport at noon.', options: ['at', 'in', 'on', 'to'], answer: 'at', explain: '공항은 지도 위 한 점이라 arrive at입니다.' }
      ]
    },
    {
      id: 'articles',
      match: '관사|(^|[^a-z])(a|an)\\b\\s*(vs\\.?|와|과|또는|/)\\s*\\bthe|\\bthe\\b\\s*(vs\\.?|와|과|또는|/)\\s*(a|an)\\b|a\\s*/\\s*the|a/an',
      emoji: '💡',
      title: 'a · an · the — 듣는 사람 머릿속에 같은 그림이 그려지는가',
      explanation: {
        lead: '원어민은 a/the를 ‘듣는 사람이 그걸 눈에 그릴 수 있는지’로 고릅니다. a/an은 처음 꺼내는, 아직 누구도 특정하지 않은 하나이고, the는 서로 같은 그림을 보고 있는 것, 관사를 빼는 건 종류 전체를 말할 때입니다.',
        points: [
          { head: 'a / an — 처음 꺼내는 하나, 듣는 사람 머릿속의 빈칸', body: '듣는 사람이 처음 들어서 ‘어떤 것인지 아직 모르는’ 하나입니다. ‘a notebook’이라고 하면 듣는 사람 머릿속에는 어떤 노트북이든 하나가 그려집니다. an은 철자가 아니라 모음 소리로 시작할 때 고르고, 직업(‘She is a doctor.’)처럼 ‘그중 한 사람’일 때도 씁니다.' },
          { head: 'the — 서로 같은 그림을 보고 있음', body: '‘그 노트북’처럼 이미 한 번 꺼냈거나, 상황상 하나뿐이라 서로 같은 그림을 그리는 순간에 씁니다. 문 좀 닫아 달라는 ‘the door’, 해 ‘the sun’, 최상급 ‘the best’는 모두 ‘어느 것인지 통하는’ 대상입니다.' },
          { head: '관사 없음 — 종류 전체를 말할 때', body: '‘커피 좋아해’의 coffee는 그릇에 담긴 한 잔이 아니라 ‘커피라는 종류’ 전체입니다. 복수(apples), 셀 수 없는 것(coffee, water)을 일반적으로 말할 때 관사를 두지 않습니다. go to school/bed도 ‘공부·잠을 자러 가는 본래 목적’이라 관사를 뺍니다.' }
        ],
        compare: [
          { label: 'a / an', value: '처음 꺼내는 하나 — 듣는 사람은 아직 모름' },
          { label: 'the', value: '서로 같은 그림 — 이미 알거나 하나뿐' },
          { label: '생략', value: '종류 전체 · 복수/불가산 일반' }
        ]
      },
      sentences: [
        { en: 'I bought a notebook yesterday. The notebook is very light.', ko: '어제 노트북 한 대를 샀어요. 그 노트북은 아주 가벼워요.', note: '처음에는 듣는 사람 머릿속에 빈칸(a), 다시 말할 때는 서로 같은 노트북을 그리므로 the.' },
        { en: 'She is an engineer at a small company.', ko: '그녀는 작은 회사의 엔지니어예요.', note: '직업은 ‘그중 한 사람’이라 a/an. engineer는 모음 소리로 시작해 an.' },
        { en: 'Please close the door.', ko: '문 좀 닫아 주세요.', note: '지금 둘이 같이 보고 있는 그 문. 하나뿐이라 서로 같은 그림 → the.' },
        { en: 'It takes an hour to get there.', ko: '거기까지 한 시간 걸려요.', note: 'h가 묵음이라 첫 소리가 모음 ‘아워’ → an. 철자가 아니라 귀에 들리는 소리 기준입니다.' },
        { en: 'I like coffee in the morning.', ko: '나는 아침에 커피를 좋아해요.', note: '커피는 한 잔이 아니라 ‘커피라는 종류 전체’를 떠올리므로 관사 없음. in the morning은 아침 시간대를 한 덩어리로 묶은 표현입니다.' },
        { en: 'This is the best solution we have.', ko: '이게 우리가 가진 최선의 해결책이에요.', note: '최상급은 세상에 하나뿐이라 서로 같은 그림 → the.' }
      ],
      expressions: [
        { en: 'I bought a notebook yesterday.', ko: '어제 노트북 한 대를 샀어요.', nuance: '처음 꺼내는 하나라 듣는 사람 머릿속에는 아직 빈칸이라 a를 씁니다.', grammar: 'a + 셀 수 있는 단수 명사', blank: 'a', nuanceShort: '처음 꺼내는 하나에 쓰는 a' },
        { en: 'She is an engineer at a small company.', ko: '그녀는 작은 회사의 엔지니어예요.', nuance: '직업은 ‘그중 한 사람’이라 a/an. engineer는 모음 소리로 시작해 an입니다.', grammar: 'an + 모음 소리 명사', blank: 'an', nuanceShort: '모음 소리 앞의 an' },
        { en: 'Please close the door.', ko: '문 좀 닫아 주세요.', nuance: '둘 다 어떤 문인지 같은 그림을 보고 있어 the를 씁니다.', grammar: 'the + 서로 아는 명사', blank: 'the', nuanceShort: '서로 같은 그림을 볼 때 the' },
        { en: 'It takes an hour to get there.', ko: '거기까지 한 시간 걸려요.', nuance: 'hour의 h는 발음하지 않아 첫 소리가 모음 ‘아워’라 an입니다. 소리 기준입니다.', grammar: 'an hour (h 묵음)', blank: 'an', nuanceShort: 'hour 앞에는 an' },
        { en: 'This is the best solution we have.', ko: '이게 우리가 가진 최선의 해결책이에요.', nuance: '최상급 best는 하나뿐이라 서로 같은 그림 → the입니다.', grammar: 'the + 최상급', blank: 'the', nuanceShort: '최상급 앞의 the' },
        { en: 'I like coffee in the morning.', ko: '나는 아침에 커피를 좋아해요.', nuance: '커피는 한 잔이 아니라 종류 전체를 말하므로 관사를 쓰지 않습니다.', grammar: '불가산 명사 일반 → 관사 없음', blank: 'coffee', nuanceShort: '종류 전체인 커피에는 관사 없음' }
      ],
      grammar: [
        { title: 'a와 an은 철자가 아니라 소리로', body: 'hour(h 묵음)는 an hour, university(‘유’ 소리)는 a university입니다. 첫 글자가 아니라 첫 소리가 기준입니다.' },
        { title: '처음 a → 다음 the', body: 'I bought a notebook. The notebook is... 처음 언급은 a, 이미 언급했거나 서로 아는 것은 the입니다.' },
        { title: '관사를 쓰지 않는 경우', body: '복수(apples), 불가산(coffee, water)을 종류 전체로 말할 때와 go to school/bed처럼 본래 목적으로 가는 곳에는 관사를 쓰지 않습니다.' }
      ],
      questions: [
        'the와 a의 차이를 예문으로 더 보여 줘.',
        'an hour인데 왜 a university야?',
        '관사를 안 쓰는 명사를 정리해 줘.',
        '내 문장에 관사를 채워 줘.'
      ],
      quiz: [
        { type: 'blank', en: 'I bought a notebook yesterday.', ko: '어제 노트북 한 대를 샀어요.', answer: 'a', explain: '처음 꺼내는 하나라 듣는 사람 머릿속에 빈칸이 있는 a입니다.' },
        { type: 'blank', en: 'It takes an hour to get there.', ko: '거기까지 한 시간 걸려요.', answer: 'an', explain: 'hour는 h가 묵음이라 첫 소리가 모음 ‘아워’ → an입니다.' },
        { type: 'nuance', en: 'I bought a notebook yesterday. The notebook is very light.', ko: '어제 노트북 한 대를 샀어요. 그 노트북은 아주 가벼워요.', question: '가장 알맞은 것은?', body: 'I bought a notebook. ____ notebook is very light.', options: ['The', 'A', 'An', 'Some'], answer: 'The', explain: '이미 언급해 서로 같은 노트북을 그리는 순간이라 the입니다.' },
        { type: 'nuance', en: 'I like coffee in the morning.', ko: '나는 아침에 커피를 좋아해요.', question: '관사가 필요 없는 문장은?', body: '관사가 들어가지 않는 문장은?', options: ['I like coffee.', 'I bought a book.', 'She is a doctor.', 'Close the door.'], answer: 'I like coffee.', explain: '종류 전체를 말하는 불가산 coffee에는 관사를 쓰지 않습니다.' }
      ]
    },
    {
      id: 'gerund',
      match: 'to\\s*부정사|동명사|gerund|infinitive|\\bto\\b[^.]*\\bing\\b|\\bing\\b[^.]*\\bto\\b',
      emoji: '💡',
      title: 'to부정사 · 동명사 — 앞을 향한 화살표인가, 벌어진 장면인가',
      explanation: {
        lead: '원어민은 to + 동사원형을 ‘앞으로 향하는 화살표’, 동사-ing를 ‘이미 벌어지고 있는 장면’으로 느낍니다. 앞 동사가 어떤 그림을 기대하는지에 따라 화살표가 붙거나 장면이 붙습니다.',
        points: [
          { head: 'to부정사 — 앞을 향하는 화살표 (아직 안 일어난 일·목표)', body: '‘want to go’는 가는 쪽으로 화살표가 뻗은 그림, ‘decided to leave’는 아직 안 한 일을 마음먹은 그림입니다. want, hope, decide, plan, promise, agree, refuse처럼 ‘앞을 향한 마음’을 가진 동사 뒤에 옵니다.' },
          { head: '동명사 — 이미 벌어진 장면을 바라보는 느낌 (경험·습관·사실)', body: '‘enjoy reading’은 지금 책을 읽는 장면을 즐긴다는 느낌, ‘finished writing’은 쓰고 있는 장면을 끝까지 봤다는 느낌, ‘mind waiting’은 상대가 기다리는 장면을 떠올리는 느낌입니다. enjoy, finish, mind, avoid, keep, give up처럼 뒤에 이미 있는 장면을 보는 동사 뒤에 옵니다.' },
          { head: '둘 다 오면 장면이 달라지는 동사', body: '‘stop to smoke’는 담배를 피우려고 하던 걸 멈춘 것(화살표), ‘stop smoking’은 담배 피우는 습관 장면을 끝낸 것(끊다)입니다. ‘remember to lock’은 잠글 일을 미리 기억(화살표), ‘remember locking’은 잠갔던 장면을 기억입니다.' }
        ],
        compare: [
          { label: 'to부정사', value: '앞을 향한 화살표 — 원하는 마음·결심·계획 (want, decide, plan)' },
          { label: '동명사', value: '이미 벌어진 장면 — 경험·습관·즐김 (enjoy, finish, mind)' }
        ]
      },
      sentences: [
        { en: 'I enjoy reading English news in the morning.', ko: '아침에 영어 뉴스 읽는 걸 즐겨요.', note: 'reading이라는 장면을 머릿속에 띄워 놓고 즐긴다는 느낌. enjoy 뒤에는 장면(-ing)이 옵니다.' },
        { en: 'She decided to change her job.', ko: '그녀는 직장을 옮기기로 결정했어요.', note: '아직 안 한 일을 앞으로 향해 결정한 화살표. decide 뒤에는 to부정사가 옵니다.' },
        { en: 'Would you mind waiting for five minutes?', ko: '5분만 기다려 주시겠어요?', note: '‘기다리는 장면’을 꺼리느냐고 묻는 틀. mind 뒤에는 항상 -ing가 옵니다.' },
        { en: 'He stopped smoking last year.', ko: '그는 작년에 담배를 끊었어요.', note: '담배 피우는 습관 장면을 끝냈습니다. stopped to smoke라면 ‘피우려고 걸음을 멈춤’이라는 다른 그림입니다.' },
        { en: 'Please remember to lock the door.', ko: '문 잠그는 걸 꼭 기억해 주세요.', note: '아직 안 한 일을 미리 챙기는 화살표. remember locking은 이미 잠근 장면을 기억하는 것입니다.' },
        { en: 'We plan to launch the service in March.', ko: '우리는 3월에 서비스를 출시할 계획이에요.', note: '3월을 향해 뻗은 계획의 화살표라 plan + to부정사입니다.' }
      ],
      expressions: [
        { en: 'I enjoy reading English news in the morning.', ko: '아침에 영어 뉴스 읽는 걸 즐겨요.', nuance: 'reading이라는 장면을 떠올리며 즐긴다는 느낌이라 enjoy 뒤에 동명사(-ing)가 옵니다.', grammar: 'enjoy + 동명사', blank: 'reading', nuanceShort: '장면을 즐기는 enjoy 뒤의 동명사' },
        { en: 'She decided to change her job.', ko: '그녀는 직장을 옮기기로 결정했어요.', nuance: '아직 안 한 일을 앞으로 향해 마음먹은 화살표라 to부정사가 옵니다.', grammar: 'decide + to부정사', blank: 'change', nuanceShort: '앞을 향한 decide 뒤의 to부정사' },
        { en: 'Would you mind waiting for five minutes?', ko: '5분만 기다려 주시겠어요?', nuance: '상대가 기다리는 장면을 꺼리느냐고 묻는 틀이라 mind 뒤에 동명사가 옵니다.', grammar: 'mind + 동명사', blank: 'waiting', nuanceShort: 'mind 뒤의 동명사' },
        { en: 'He stopped smoking last year.', ko: '그는 작년에 담배를 끊었어요.', nuance: '담배 피우는 습관 장면을 끝냈다는 느낌이라 stop + 동명사입니다.', grammar: 'stop + 동명사 = ~을 끊다', blank: 'smoking', nuanceShort: '습관 장면을 끝내는 stop + 동명사' },
        { en: 'Please remember to lock the door.', ko: '문 잠그는 걸 꼭 기억해 주세요.', nuance: '아직 안 한 일을 미리 챙기는 화살표라 remember + to부정사입니다.', grammar: 'remember + to부정사', blank: 'lock', nuanceShort: '할 일을 미리 챙기는 remember + to부정사' },
        { en: 'We plan to launch the service in March.', ko: '우리는 3월에 서비스를 출시할 계획이에요.', nuance: '3월을 향해 뻗은 계획의 화살표라 plan 뒤에 to부정사가 옵니다.', grammar: 'plan + to부정사', blank: 'launch', nuanceShort: '앞을 향한 plan 뒤의 to부정사' }
      ],
      grammar: [
        { title: '뒤에 to부정사가 오는 동사', body: 'want, hope, decide, plan, promise, agree, refuse, need + to do. I want to go.가 맞고 I want going.은 어색합니다.' },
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
        { type: 'blank', en: 'I enjoy reading English news in the morning.', ko: '아침에 영어 뉴스 읽는 걸 즐겨요.', answer: 'reading', explain: 'enjoy는 장면(-ing)을 즐기는 동사라 동명사가 옵니다.' },
        { type: 'blank', en: 'She decided to change her job.', ko: '그녀는 직장을 옮기기로 결정했어요.', answer: 'to change', explain: 'decide는 앞을 향한 화살표(to부정사)를 기대합니다.' },
        { type: 'nuance', en: 'Would you mind waiting for five minutes?', ko: '5분만 기다려 주시겠어요?', question: '빈칸에 알맞은 것은?', body: 'Would you mind ____ for five minutes?', options: ['waiting', 'to wait', 'wait', 'waited'], answer: 'waiting', explain: 'mind는 기다리는 장면을 떠올리는 동사라 + 동명사입니다.' },
        { type: 'nuance', en: 'He stopped smoking last year.', ko: '그는 작년에 담배를 끊었어요.', question: '빈칸에 알맞은 것은? (담배를 끊었다)', body: 'He stopped ____ last year. (담배를 끊었다)', options: ['smoking', 'to smoke', 'smoke', 'smoked'], answer: 'smoking', explain: 'stop + 동명사 = 하던 장면을 끝냄(끊다). stop to smoke는 피우려고 멈추다는 다른 그림입니다.' }
      ]
    },
    {
      id: 'airport-lost',
      match: '공항.*(짐|수하물|캐리어|가방)|(짐|수하물|캐리어|가방).*(분실|잃|안 나|사라|못 찾)|lost.*(luggage|baggage|bag|suitcase)|missing.*(bag|luggage|suitcase)|baggage claim',
      emoji: '💡',
      title: '공항에서 짐을 잃어버렸을 때 — 직원 머릿속에 가방을 그려 주는 표현',
      explanation: {
        lead: '공항 데스크 직원은 ‘무슨 일이 있었고 내 가방이 어떤 모습인지’를 그림처럼 그려 주길 기대합니다. 원어민은 I want보다 I\'d like to로 한 발 부드럽게 시작하고, It\'s a + 색·재질 + with + 눈에 띄는 특징 순서로 가방을 그려 보여 줍니다.',
        points: [
          { head: '어디서 어떻게 말을 꺼내나', body: '짐이 벨트에서 안 나오면 baggage claim 옆 service desk, 공항 안에서 잃어버렸으면 lost and found로 갑니다. Excuse me로 시선을 끌고, ‘벨트에서 안 나왔다’는 사실부터 짧게 말합니다.' },
          { head: '가방을 그림처럼 그려 주기', body: '직원이 찾을 수 있게 색·크기·재질 + 눈에 띄는 특징을 붙입니다. ‘It\'s a black hard case with a blue sticker on the handle.’처럼 with 뒤에 스티커·이름표·리본을 붙이면 직원 머릿속에 같은 가방이 그려집니다.' },
          { head: '부드럽게 부탁하고 다음을 묻기', body: '‘I\'d like to report a missing bag’은 ‘신고하러 왔어요’를 부드럽게 여는 말, ‘Could you check whether it was sent to another city?’는 조심스럽게 확인을 부탁하는 말입니다. 찾으면 호텔로 보내 달라고 할 때 when절에 현재시제(found)를 쓰는 것이 자연스럽습니다.' }
        ],
        compare: [
          { label: '신고', value: 'I\'d like to report a missing bag.' },
          { label: '묘사', value: 'It\'s a black case with a blue sticker.' },
          { label: '인도 요청', value: 'Please send it to my hotel when you find it.' }
        ]
      },
      sentences: [
        { en: 'Excuse me, my suitcase didn\'t come out on the belt.', ko: '실례합니다, 제 캐리어가 벨트에서 나오지 않았어요.', note: '벨트에서 안 나왔다는 사실만 짧게 그림처럼 그려 주는 말. ‘잃어버렸어요’보다 데스크에서 바로 통합니다.' },
        { en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', note: 'I want to보다 한 발 부드러운 I\'d like to. ‘신고하러 왔어요’라는 정중한 첫마디입니다.' },
        { en: 'It\'s a black hard case with a blue sticker on the handle.', ko: '손잡이에 파란 스티커가 붙은 검은색 하드 케이스예요.', note: '색·재질 다음에 with로 눈에 띄는 특징(파란 스티커)을 붙여 직원 머릿속에 가방을 그려 줍니다.' },
        { en: 'Could you check whether it was sent to another city?', ko: '다른 도시로 잘못 보내졌는지 확인해 주시겠어요?', note: '‘~인지’를 여유 있게 확인해 달라는 whether. 다른 도시로 갔을 수 있다는 가능성을 조심스럽게 엽니다.' },
        { en: 'How many days will it take to find it?', ko: '찾는 데 며칠 걸리나요?', note: '찾는 데 걸리는 시간의 양을 묻는 말. will it take to + 동사원형 틀에 ‘얼마나 걸릴까’라는 기대를 담습니다.' },
        { en: 'Please send it to my hotel when you find it.', ko: '찾으면 호텔로 보내 주세요.', note: 'when절에는 미래 일이라도 현재시제(found)를 씁니다. ‘찾는 그 순간’을 기다리는 느낌입니다.' }
      ],
      expressions: [
        { en: 'My suitcase didn\'t come out on the belt.', ko: '제 캐리어가 벨트에서 나오지 않았어요.', nuance: '벨트에서 짐이 안 나왔다는 사실만 담담하게 말하는 데스크 첫 문장입니다.', grammar: 'didn\'t + 동사원형', blank: 'come', nuanceShort: '벨트에서 안 나왔을 때' },
        { en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', nuance: 'I want to보다 한 발 물러선 부드러운 I\'d like to. 공항 데스크에서 바로 쓰는 정중한 첫마디입니다.', grammar: 'I\'d like to + 동사원형', blank: 'report', nuanceShort: '분실 신고를 부드럽게 여는 말' },
        { en: 'It\'s a black hard case with a blue sticker on the handle.', ko: '손잡이에 파란 스티커가 붙은 검은색 하드 케이스예요.', nuance: 'with 뒤에 눈에 띄는 특징을 붙여 직원 머릿속에 같은 가방을 그려 주는 틀입니다.', grammar: 'with + 특징 · on the handle', blank: 'sticker', nuanceShort: '가방을 그림처럼 묘사하는 with 틀' },
        { en: 'Could you check whether it was sent to another city?', ko: '다른 도시로 잘못 보내졌는지 확인해 주시겠어요?', nuance: '다른 도시로 갔을 수 있다는 가능성을 조심스럽게 열고 ~인지 확인을 부탁하는 whether절입니다.', grammar: 'check whether + 주어 + 동사', blank: 'whether', nuanceShort: '~인지 조심스럽게 확인해 달라고 할 때' },
        { en: 'How many days will it take to find it?', ko: '찾는 데 며칠 걸리나요?', nuance: '찾는 데 걸리는 시간의 양을 묻는 말. How many days / How long will it take ~?를 씁니다.', grammar: 'How long will it take to + 동사원형?', blank: 'take', nuanceShort: '며칠 걸리는지 물을 때' },
        { en: 'Please send it to my hotel when you find it.', ko: '찾으면 호텔로 보내 주세요.', nuance: 'when절에는 미래 일이라도 현재시제를 써서 ‘찾는 그 순간’을 기다리는 느낌을 담습니다.', grammar: 'send + it + to + 장소', blank: 'send', nuanceShort: '찾으면 호텔로 보내 달라고 할 때' }
      ],
      grammar: [
        { title: 'I\'d like to + 동사원형', body: 'I want to보다 한 발 부드러운 표현입니다. 공항 데스크·호텔에서 부탁할 때 I\'d like to report a missing bag.처럼 씁니다.' },
        { title: '가방 묘사: It\'s a + 색·재질 + with + 특징', body: 'It\'s a black hard case with a blue sticker on the handle. with 뒤에 스티커·이름표·바퀴 같은 특징을 붙이면 직원 머릿속에 같은 가방이 그려져 찾기 쉬워집니다.' },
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
        { type: 'nuance', en: 'It\'s a black hard case with a blue sticker on the handle.', ko: '손잡이에 파란 스티커가 붙은 검은색 하드 케이스예요.', question: '빈칸에 알맞은 것은?', body: 'It\'s a black case ____ a blue sticker on the handle.', options: ['with', 'of', 'for', 'by'], answer: 'with', explain: '눈에 띄는 특징을 가방에 붙여 그림처럼 그려 줄 때 with를 씁니다.' },
        { type: 'nuance', en: 'I\'d like to report a missing bag.', ko: '분실 가방을 신고하고 싶어요.', question: '가장 정중한 표현은?', body: '공항 데스크에서 분실 신고를 할 때 가장 정중한 말은?', options: ['I\'d like to report a missing bag.', 'My bag is gone.', 'I lost bag.', 'Where my bag?'], answer: 'I\'d like to report a missing bag.', explain: 'I\'d like to + 동사원형이 가장 부드럽고 정중합니다.' }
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
