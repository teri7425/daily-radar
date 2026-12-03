/* ==========================================================================
   DeepTutor English — AI 개인 영어 과외 (single-page, offline-first)
   데이터: localStorage 'deeptutor_v1' · AI: Gemini (사용자 키, 자동 모델 폴백)
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- utils ---------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var dec = (function () {
    var t = document.createElement('textarea');
    return function (s) { t.innerHTML = String(s == null ? '' : s); return t.value; };
  })();
  var uid = function () { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };
  var todayKey = function (d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  function relTime(ts) {
    if (!ts) return '';
    var diff = Date.now() - ts;
    if (diff < 60 * 1000) return '방금';
    if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + '분 전';
    if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + '시간 전';
    if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + '일 전';
    var d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function toast(msg, ms) {
    var el = $('#toast');
    el.innerHTML = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, ms || 2600);
  }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function stripTags(s) { return dec(String(s).replace(/<[^>]*>/g, '')); }

  /* ---------------- data (decode HTML entities once) ---------------- */
  function deepDecode(v) {
    if (typeof v === 'string') return dec(v);
    if (Array.isArray(v)) return v.map(deepDecode);
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = deepDecode(v[k]); });
      return o;
    }
    return v;
  }
  var BUILTIN = deepDecode(window.DT_DATA.lessons);
  var DISTRACTORS = deepDecode(window.DT_DATA.distractors);
  var STEPS = ['자료 읽기', '핵심 표현', '뉘앙스·문법', '1:1 질문'];

  /* ---------------- state ---------------- */
  var LS_KEY = 'deeptutor_v1';
  var state = null;

  function blankState() {
    return {
      v: 1,
      apiKey: '',
      lastModel: '',
      accent: 'en-US',
      progress: {},
      custom: [],
      history: [],
      mistakes: [],
      chats: {},
      stats: { quizTotal: 0, quizCorrect: 0, streak: 0 },
      meta: { lastLessonId: '', lastStep: 0 }
    };
  }
  function loadState() {
    var s = blankState();
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          s.apiKey = typeof o.apiKey === 'string' ? o.apiKey : '';
          s.lastModel = typeof o.lastModel === 'string' ? o.lastModel : '';
          s.accent = o.accent === 'en-GB' ? 'en-GB' : 'en-US';
          s.progress = o.progress && typeof o.progress === 'object' ? o.progress : {};
          s.custom = Array.isArray(o.custom) ? o.custom : [];
          s.history = Array.isArray(o.history) ? o.history : [];
          s.mistakes = Array.isArray(o.mistakes) ? o.mistakes : [];
          s.chats = o.chats && typeof o.chats === 'object' ? o.chats : {};
          s.stats = Object.assign(s.stats, o.stats || {});
          s.meta = Object.assign(s.meta, o.meta || {});
        }
      }
    } catch (e) { /* 손상된 저장값은 새로 시작 */ }
    return s;
  }
  var saveTimer = null;
  function save(now) {
    if (saveTimer) clearTimeout(saveTimer);
    var run = function () {
      try { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
      catch (e) { toast('저장 공간이 부족합니다'); }
    };
    if (now) run(); else saveTimer = setTimeout(run, 180);
  }
  function prog(id) {
    if (!state.progress[id]) state.progress[id] = { mastered: [], seen: [], step: 0, openedAt: 0, quiz: { ok: 0, total: 0 } };
    var p = state.progress[id];
    if (!Array.isArray(p.mastered)) p.mastered = [];
    if (!Array.isArray(p.seen)) p.seen = [];
    if (!p.quiz) p.quiz = { ok: 0, total: 0 };
    return p;
  }
  function lessons() { return BUILTIN.concat(state.custom); }
  function findLesson(id) {
    var all = lessons();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function exprCount(L) { return (L && L.expressions ? L.expressions.length : 0); }
  function lessonPct(L) {
    var p = state.progress[L.id];
    if (!p || !exprCount(L)) return 0;
    return Math.round((p.mastered || []).length / exprCount(L) * 100);
  }
  function overallPct() {
    var total = 0, m = 0;
    lessons().forEach(function (L) {
      total += exprCount(L);
      var p = state.progress[L.id];
      if (p) m += (p.mastered || []).length;
    });
    return total ? Math.round(m / total * 100) : 0;
  }
  function masteredCount() {
    var n = 0;
    Object.keys(state.progress).forEach(function (k) { n += (state.progress[k].mastered || []).length; });
    return n;
  }
  function unresolvedMistakes() { return state.mistakes.filter(function (m) { return !m.resolved; }); }

  /* ---------------- speech ---------------- */
  var voices = [];
  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    voices = window.speechSynthesis.getVoices() || [];
  }
  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }
  function cleanForSpeech(s) {
    return stripTags(String(s)).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  }
  function speak(text, langOverride) {
    if (!('speechSynthesis' in window)) { toast('이 브라우저는 음성 재생을 지원하지 않습니다'); return; }
    var lang = langOverride || state.accent;
    var txt = cleanForSpeech(text);
    if (!txt) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = lang;
      u.rate = 0.92;
      u.pitch = 1;
      var want = lang.slice(0, 2).toLowerCase();
      var v = voices.filter(function (x) { return (x.lang || '').toLowerCase().replace('_', '-').indexOf(lang.toLowerCase()) === 0; })[0] ||
        voices.filter(function (x) { return (x.lang || '').toLowerCase().indexOf(want) === 0; })[0];
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) { toast('음성을 재생하지 못했습니다'); }
  }

  /* ---------------- tabs ---------------- */
  var activeTab = 'tutor';
  function switchTab(tab) {
    activeTab = tab;
    ['tutor', 'quiz', 'notebook'].forEach(function (t) {
      var el = $('#screen-' + t);
      if (el) el.classList.toggle('hidden', t !== tab);
    });
    $$('.tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (tab === 'quiz') renderQuizHome();
    if (tab === 'notebook') renderNotebook();
    if (tab === 'tutor') renderTutor();
  }

  /* ---------------- tutor screen ---------------- */
  function renderHeader() {
    var has = !!state.apiKey;
    $('#topSub').textContent = has ? 'AI 개인 과외 · Gemini 연결됨' : 'AI 개인 과외 · 체험 모드';
    var chip = $('#aiChip');
    chip.classList.toggle('off', !has);
    $('#aiChipText').innerHTML = has
      ? 'AI 연결됨 · <b>' + esc(state.lastModel || GEMINI_MODELS[0]) + '</b> · 질문·자료 분석 가능'
      : '체험 모드 · <b>내장 레슨 3종</b>으로 바로 시작';
  }
  function todaysExpression() {
    var all = [];
    lessons().forEach(function (L) {
      (L.expressions || []).forEach(function (e) { if (e.ko) all.push({ e: e, L: L }); });
    });
    if (!all.length) return null;
    var d = new Date();
    var idx = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % all.length;
    return all[idx];
  }
  function renderTutor() {
    renderHeader();
    var pct = overallPct();
    var ring = $('#heroRing');
    var C = 2 * Math.PI * 32;
    if (ring) ring.setAttribute('stroke-dashoffset', String(C - C * pct / 100));
    $('#heroPct').textContent = pct + '%';

    var last = findLesson(state.meta.lastLessonId);
    if (last) {
      var p = prog(last.id);
      var step = clamp(p.step || 0, 0, 3);
      $('#heroTitle').innerHTML = esc(last.title) + '<br><span>' + esc(STEPS[step]) + '부터 이어서</span>';
      $('#heroDesc').textContent = '마지막으로 멈춘 ' + (step + 1) + '단계입니다. 5분이면 감을 되찾습니다.';
      $('#continueBtn').textContent = '이어서 과외';
    } else {
      $('#heroTitle').innerHTML = '내 자료가 <span>나만의 교재</span>가 됩니다';
      $('#heroDesc').textContent = '뉴스·이메일·여행 회화를 올리면 핵심 표현과 뉘앙스를 단계별로 짚어 드려요.';
      $('#continueBtn').textContent = '첫 레슨 시작';
    }

    var t = todaysExpression();
    if (t) {
      $('#todayEnText').textContent = t.e.en;
      $('#todayEnKo').textContent = t.e.ko;
      $('#todayEn').setAttribute('data-expr', t.e.en);
      $('#todayEn').classList.remove('hidden');
    }

    var builtin = $('#builtinList');
    builtin.innerHTML = BUILTIN.map(function (L, i) {
      var pc = lessonPct(L);
      return '<button class="lesson-card" data-open="' + esc(L.id) + '">' +
        '<span class="lesson-emoji" aria-hidden="true">' + esc(L.emoji) + '</span>' +
        '<span class="lesson-body">' +
        '<h3>' + esc(L.title) + '</h3>' +
        '<p class="desc">' + esc(L.subtitle) + '</p>' +
        '<span class="lesson-meta">' +
        '<span class="tag">' + esc(L.tag) + '</span>' +
        '<span class="tag muted-tag">' + esc(L.level) + '</span>' +
        '<span class="tag muted-tag">' + exprCount(L) + '표현 · ' + L.minutes + '분</span>' +
        '</span>' +
        '<span class="bar-row"><span class="bar"><i style="width:' + pc + '%"></i></span><span class="pct">' + pc + '%</span></span>' +
        '</span></button>';
    }).join('');

    var count = state.custom.length;
    $('#materialCount').textContent = count ? count + '개 저장됨' : '내 자료 0개';
    var cl = $('#customList');
    if (!count) {
      cl.innerHTML = '<div class="empty"><div class="em">📄</div><h4>아직 올린 자료가 없어요</h4><p>기사·이메일을 붙여넣으면 문장과 빈칸 퀴즈로 바꿔 드려요.</p></div>';
    } else {
      cl.innerHTML = state.custom.map(function (L) {
        var pc = lessonPct(L);
        return '<button class="lesson-card" data-open="' + esc(L.id) + '">' +
          '<span class="lesson-emoji" aria-hidden="true">📄</span>' +
          '<span class="lesson-body">' +
          '<h3>' + esc(L.title) + '</h3>' +
          '<p class="desc">' + esc((L.ai ? 'AI 분석' : '직접 추출') + ' · ' + (L.source || []).length + '문장 · ' + exprCount(L) + '표현') + '</p>' +
          '<span class="bar-row"><span class="bar"><i style="width:' + pc + '%"></i></span><span class="pct">' + pc + '%</span></span>' +
          '</span>' +
          '<span class="del-btn" data-del="' + esc(L.id) + '" role="button" aria-label="자료 삭제">✕</span>' +
          '</button>';
      }).join('');
    }

    var recent = state.history.slice(0, 3);
    $('#recentList').innerHTML = recent.length ? recent.map(function (h) {
      return '<div class="hist"><span class="ico" aria-hidden="true">' + histIcon(h.kind) + '</span>' +
        '<div class="body"><div class="t">' + esc(h.title) + '</div><div class="d">' + esc(h.detail || '') + '</div></div>' +
        '<div class="when">' + relTime(h.ts) + '</div></div>';
    }).join('') : '<div class="empty" style="border-style:solid;background:transparent"><div class="em">🌱</div><h4>아직 학습 기록이 없어요</h4><p>위의 내장 레슨을 누르면 첫 과외가 시작됩니다.</p></div>';

    var samples = $('#sampleChips');
    samples.innerHTML = BUILTIN.map(function (L) {
      return '<button class="sample-chip" data-open="' + esc(L.id) + '">' + esc(L.emoji) + ' ' + esc(L.tag) + '</button>';
    }).join('');
  }
  function histIcon(kind) {
    return kind === 'quiz' ? '🎯' : kind === 'master' ? '✓' : kind === 'ask' ? '💬' : '📖';
  }
  function addHistory(kind, title, detail, lessonId) {
    var last = state.history[0];
    if (last && last.kind === kind && last.lessonId === lessonId && Date.now() - last.ts < 10 * 60 * 1000) {
      last.ts = Date.now(); last.detail = detail; save(); return;
    }
    state.history.unshift({ id: uid(), kind: kind, title: title, detail: detail || '', lessonId: lessonId || '', ts: Date.now() });
    if (state.history.length > 120) state.history.length = 120;
    save();
  }

  /* ---------------- lesson screen ---------------- */
  var curLesson = null, curStep = 0;

  function openLesson(id, step) {
    var L = findLesson(id);
    if (!L) { toast('레슨을 찾지 못했습니다'); return; }
    curLesson = L;
    var p = prog(id);
    p.openedAt = Date.now();
    curStep = clamp(typeof step === 'number' ? step : (p.step || 0), 0, 3);
    state.meta.lastLessonId = id;
    state.meta.lastStep = curStep;
    save();
    $('#screen-lesson').classList.remove('hidden');
    document.body.classList.add('locked');
    renderLesson();
    addHistory('lesson', L.title, STEPS[curStep] + ' 단계', id);
  }
  function closeLesson() {
    $('#screen-lesson').classList.add('hidden');
    if ($('#screen-quizrun').classList.contains('hidden')) document.body.classList.remove('locked');
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    curLesson = null;
    renderTutor();
    if (activeTab === 'notebook') renderNotebook();
  }
  function setStep(n) {
    if (!curLesson) return;
    curStep = clamp(n, 0, 3);
    var p = prog(curLesson.id);
    p.step = Math.max(p.step || 0, curStep);
    state.meta.lastStep = p.step;
    save();
    renderLesson();
    $('#lessonBody').scrollTop = 0;
  }
  function renderLesson() {
    var L = curLesson;
    if (!L) return;
    $('#lessonTitle').textContent = L.title;
    $('#lessonSub').textContent = L.tag + ' · ' + L.level + ' · 표현 ' + exprCount(L) + '개';
    $('#lessonSteps').innerHTML = STEPS.map(function (s, i) {
      var cls = i === curStep ? 'now' : (i < curStep ? 'done' : '');
      return '<div class="step-dot ' + cls + '"><i></i><span>' + (i + 1) + '. ' + s + '</span></div>';
    }).join('');

    var panel = $('#lessonPanel');
    if (curStep === 0) panel.innerHTML = viewReading(L);
    else if (curStep === 1) panel.innerHTML = viewExpressions(L);
    else if (curStep === 2) panel.innerHTML = viewGrammar(L);
    else panel.innerHTML = viewChat(L);

    var isChat = curStep === 3;
    $('#lessonFoot').classList.toggle('hidden', isChat);
    $('#chatFoot').classList.toggle('hidden', !isChat);
    $('#stepPrev').disabled = curStep === 0;
    $('#stepNext').textContent = curStep === 3 ? '이 레슨으로 퀴즈' : (curStep === 2 ? '1:1 질문으로' : '다음 단계');
    if (isChat) {
      renderChat();
      setTimeout(function () { var i = $('#chatInput'); if (i && window.innerWidth > 0) { /* no autofocus */ } }, 0);
    }
  }

  function viewReading(L) {
    var intro = L.summary ? '<div class="card" style="margin-bottom:12px"><div class="kicker">AI 요약</div><p style="font-size:13.5px;color:var(--text-2);margin-top:5px;line-height:1.6">' + esc(L.summary) + '</p></div>' : '';
    var lines = (L.source || []).map(function (s, i) {
      return '<div class="read-line">' +
        '<span class="no">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="txt"><span class="en" data-say="' + i + '">' + esc(s.en) + '</span>' +
        (s.ko ? '<span class="ko">' + esc(s.ko) + '</span>' : '') + '</span>' +
        '<button class="spk" data-say="' + i + '" aria-label="문장 듣기">🔊</button>' +
        '</div>';
    }).join('');
    return '<div class="kicker">STEP 1 · ' + esc(L.sourceLabel || '자료') + '</div>' +
      '<p class="muted" style="margin-top:7px">' + esc(L.intro || '') + '</p>' + intro +
      '<div class="card" style="margin-top:13px">' + lines + '</div>' +
      '<p class="muted" style="margin-top:10px">문장을 누르면 원어민 발음으로 읽어 줍니다. 소리 내어 한 번 따라 읽어 보세요.</p>';
  }

  function viewExpressions(L) {
    var p = prog(L.id);
    return '<div class="kicker">STEP 2 · 핵심 표현 ' + exprCount(L) + '개</div>' +
      '<p class="muted" style="margin-top:7px">표현을 외웠으면 <b class="green">외웠어요</b>를 눌러 마스터리에 쌓으세요. 그 표현은 약점 카드에서 빠집니다.</p>' +
      (L.expressions || []).map(function (e) {
        var on = p.mastered.indexOf(e.id) >= 0;
        return '<div class="expr" data-expr="' + esc(e.id) + '" style="margin-top:12px">' +
          '<div class="expr-top"><div style="flex:1;min-width:0">' +
          '<div class="en">' + esc(e.en) + '</div>' +
          (e.ko ? '<div class="ko">' + esc(e.ko) + '</div>' : '') +
          '</div></div>' +
          '<div class="spk-row">' +
          '<button class="spk-btn" data-speak="' + esc(e.en) + '" data-lang="en-US">🔊 US</button>' +
          '<button class="spk-btn" data-speak="' + esc(e.en) + '" data-lang="en-GB">🔊 UK</button>' +
          '</div>' +
          (e.nuance ? '<div class="blocks"><div class="block"><div class="lab">뉘앙스</div><p>' + esc(e.nuance) + '</p></div>' +
            (e.grammar ? '<div class="block"><div class="lab">문법</div><p>' + esc(e.grammar) + '</p></div>' : '') + '</div>'
            : (e.grammar ? '<div class="gram-line">' + esc(e.grammar) + '</div>' : '')) +
          '<button class="master-btn ' + (on ? 'on' : '') + '" data-master="' + esc(e.id) + '">' + (on ? '✓ 외웠어요' : '외웠어요') + '</button>' +
          '</div>';
      }).join('');
  }

  function viewGrammar(L) {
    var gs = L.grammar || [];
    if (!gs.length) {
      gs = [{ title: '이 자료의 문장 구조', body: '이 자료는 AI 분석 없이 만들어져 문법 해설이 짧습니다. 핵심 표현 카드에서 주어·동사·전치사를 표시하며 읽어 보세요.' }];
    }
    return '<div class="kicker">STEP 3 · 뉘앙스와 문법</div>' +
      '<p class="muted" style="margin-top:7px">왜 이 표현이 이 자리에 오는지 짚으면, 다음에 내가 말할 때 그대로 나옵니다.</p>' +
      '<div style="margin-top:13px">' + gs.map(function (g) {
        return '<div class="g-card"><h4>' + esc(g.title) + '</h4><p>' + esc(g.body) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="card" style="margin-top:12px"><div class="kicker">한 번 더</div>' +
      '<p style="font-size:13.5px;color:var(--text-2);margin-top:6px;line-height:1.6">가장 중요한 표현 하나를 골라, 오늘 내 상황에 맞는 문장으로 바꿔 말해 보세요. 다음 단계에서 튜터에게 그 문장을 보여 주면 바로 첨삭합니다.</p></div>';
  }

  function chatOf(id) {
    if (!state.chats[id]) {
      var L = findLesson(id);
      state.chats[id] = [{
        role: 'tutor',
        text: (L ? '이 자료로 과외를 시작합니다. ' : '') + '표현의 뉘앙스, 문법, 내 상황에 맞는 예문까지 무엇이든 물어보세요.' +
          (state.apiKey ? '' : '\n\n지금은 체험 모드입니다. API 키를 넣으면 어떤 질문에도 직접 답합니다.'),
        ts: Date.now()
      }];
    }
    return state.chats[id];
  }
  function viewChat(L) {
    return '<div class="kicker">STEP 4 · 1:1 질문</div>' +
      '<p class="muted" style="margin-top:7px">튜터가 이 자료를 보고 답합니다. 아래 질문을 눌러도 됩니다.</p>' +
      '<div class="chips" id="chatChips" style="margin-top:10px">' +
      (L.questions || []).map(function (q) { return '<button class="chip" data-ask="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') +
      '</div>' +
      '<div class="chat" id="chatList"></div>';
  }
  function renderChat() {
    if (!curLesson) return;
    var list = $('#chatList');
    if (!list) return;
    var msgs = chatOf(curLesson.id);
    list.innerHTML = msgs.map(function (m) {
      return '<div class="msg ' + (m.role === 'user' ? 'user' : 'tutor') + '">' +
        (m.role === 'tutor' ? '<span class="who">DeepTutor</span>' : '') + esc(m.text) + '</div>';
    }).join('') + (chatBusy ? '<div class="msg tutor typing" id="typingMsg">답변을 준비하고 있어요…</div>' : '');
    var body = $('#lessonBody');
    if (body) body.scrollTop = body.scrollHeight;
  }
  var chatBusy = false;
  function sendChat(text) {
    if (!curLesson) return;
    text = String(text || '').trim();
    if (!text || chatBusy) return;
    var L = curLesson;
    var msgs = chatOf(L.id);
    msgs.push({ role: 'user', text: text, ts: Date.now() });
    if (msgs.length > 60) msgs.splice(0, msgs.length - 60);
    $('#chatInput').value = '';
    $('#chatInput').style.height = '';
    chatBusy = true;
    renderChat();
    addHistory('ask', L.title, text.slice(0, 60), L.id);
    save();

    if (state.apiKey) {
      aiChat(L, msgs).then(function (ans) {
        chatBusy = false;
        msgs.push({ role: 'tutor', text: ans, ts: Date.now() });
        save(); renderChat();
      }).catch(function (err) {
        chatBusy = false;
        msgs.push({ role: 'tutor', text: 'AI 호출에 실패했습니다.\n' + (err && err.message ? err.message : '잠시 후 다시 시도해 주세요.') + '\n\n대신 자료에서 찾은 답을 드릴게요.\n\n' + localTutorAnswer(L, text), ts: Date.now() });
        save(); renderChat();
      });
    } else {
      setTimeout(function () {
        chatBusy = false;
        msgs.push({ role: 'tutor', text: localTutorAnswer(L, text), ts: Date.now() });
        save(); renderChat();
      }, 480);
    }
  }
  function localTutorAnswer(L, q) {
    var ql = String(q).toLowerCase();
    var exps = L.expressions || [];
    if (/문법|grammar|구조/.test(ql) && L.grammar && L.grammar.length) {
      return '이 자료에서 짚을 문법은 이렇습니다.\n\n' + L.grammar.slice(0, 3).map(function (g, i) {
        return (i + 1) + '. ' + g.title + ' — ' + g.body;
      }).join('\n\n') + '\n\n궁금한 문장을 그대로 보내 주시면 그 문장 기준으로 다시 설명할게요.';
    }
    var scored = exps.map(function (e) {
      var hayEn = String(e.en).toLowerCase();
      var hayKo = ((e.ko || '') + ' ' + (e.nuance || '')).toLowerCase();
      var sc = 0;
      var enWords = (ql.match(/[a-z][a-z']{2,}/g) || []).filter(function (w) { return STOP.indexOf(w) < 0; });
      enWords.forEach(function (w) {
        if (new RegExp('\\b' + escRe(w) + '\\b').test(hayEn)) sc += 2 + Math.min(2, w.length / 5);
      });
      var koWords = (String(q).match(/[가-힣]{2,}/g) || []);
      koWords.forEach(function (w) { if (hayKo.indexOf(w) >= 0) sc += 1.2; });
      if (hayEn.indexOf(ql) >= 0) sc += 3;
      return { e: e, sc: sc };
    }).sort(function (a, b) { return b.sc - a.sc; });
    var top = scored[0];
    if (top && top.sc > 1.5) {
      var e = top.e;
      return '「' + e.en + '」\n' + (e.ko ? e.ko + '\n' : '') +
        (e.nuance ? '\n· 뉘앙스 — ' + e.nuance + '\n' : '') +
        (e.grammar ? '· 문법 — ' + e.grammar + '\n' : '') +
        '\n내 상황에 맞춘 예문이 필요하면 "내 상황은 ~야"라고 말해 주세요. (지금은 체험 모드라 자료 안에서 답합니다.)';
    }
    var first = exps[0];
    return '지금은 체험 모드라 자료 안의 표현에서 찾아 답합니다.\n\n' +
      (first ? '이 자료의 핵심은 「' + first.en + '」입니다.\n' + (first.ko ? first.ko + '\n' : '') + (first.nuance ? '\n' + first.nuance + '\n' : '') : '') +
      '\n설정에서 Gemini API 키를 저장하면 어떤 질문에도 1:1로 답하고, 내 자료로 새 레슨과 퀴즈를 만들어 드립니다.';
  }

  /* ---------------- Gemini ---------------- */
  var GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];
  var RETRY = [404, 429, 503];

  function callGemini(contents, opts) {
    opts = opts || {};
    if (!state.apiKey) return Promise.reject(new Error('API 키가 없습니다. 설정에서 Gemini 키를 저장해 주세요.'));
    var bodyObj = {
      contents: contents,
      generationConfig: {
        temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.6,
        maxOutputTokens: opts.maxTokens || 2048
      }
    };
    if (opts.system) bodyObj.system_instruction = { parts: [{ text: opts.system }] };
    if (opts.json) bodyObj.generationConfig.responseMimeType = 'application/json';
    var body = JSON.stringify(bodyObj);

    function attempt(i) {
      var model = GEMINI_MODELS[i];
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(state.apiKey);
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body })
        .then(function (res) {
          if (RETRY.indexOf(res.status) >= 0) {
            var er = new Error('retry'); er.code = res.status; er.model = model; throw er;
          }
          if (!res.ok) {
            return res.text().then(function (t) {
              var e2 = new Error('Gemini ' + res.status + ' (' + model + ') · ' + String(t).slice(0, 160));
              e2.code = res.status; throw e2;
            });
          }
          return res.json();
        })
        .then(function (data) {
          var cand = data && data.candidates && data.candidates[0];
          var parts = cand && cand.content && cand.content.parts;
          var txt = (parts || []).map(function (p) { return p.text || ''; }).join('');
          if (!txt) throw new Error('Gemini 응답이 비어 있습니다 (' + model + ')');
          state.lastModel = model;
          save();
          return { text: txt, model: model };
        }, function (err) {
          if (err && RETRY.indexOf(err.code) >= 0) {
            if (i + 1 < GEMINI_MODELS.length) {
              console.warn('Gemini ' + model + ' ' + err.code + ' → ' + GEMINI_MODELS[i + 1] + ' 재시도');
              return attempt(i + 1);
            }
            throw new Error(err.code === 404
              ? 'Gemini 모델을 찾을 수 없습니다 (' + GEMINI_MODELS.join(' → ') + ') · 키와 모델 접근 권한을 확인해 주세요.'
              : 'Gemini ' + err.code + ' · 대체 모델이 모두 응답하지 않았습니다. 잠시 후 다시 시도해 주세요.');
          }
          if (err instanceof TypeError) throw new Error('네트워크에 연결하지 못했습니다. 연결을 확인해 주세요.');
          throw err;
        });
    }
    return attempt(0);
  }

  function stripFences(t) {
    var s = String(t).trim();
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    return s;
  }
  function parseJSONLoose(t) {
    var s = stripFences(t);
    try { return JSON.parse(s); } catch (e) { }
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try { return JSON.parse(s.slice(a, b + 1)); } catch (e2) { }
    }
    throw new Error('AI 응답을 해석하지 못했습니다');
  }
  function lessonContext(L) {
    var src = (L.source || []).map(function (s) { return s.en; }).join('\n').slice(0, 3200);
    var ex = (L.expressions || []).map(function (e) {
      return '- ' + e.en + (e.ko ? ' / ' + e.ko : '') + (e.nuance ? ' / ' + e.nuance : '');
    }).join('\n').slice(0, 2600);
    return '자료 제목: ' + L.title + '\n[자료]\n' + src + '\n[핵심 표현]\n' + ex;
  }
  var CHAT_SYSTEM = '당신은 DeepTutor, 한국인 성인 학습자(케인리 님)의 1:1 영어 과외 선생님입니다. ' +
    '항상 한국어로 답하세요. 답변은 짧게 — 핵심 2~4문장 또는 불릿 3개 이내로 하고, 마지막에 영어 예문 1개와 한국어 뜻을 붙이세요. ' +
    '학습 자료의 표현과 문법을 근거로 답하고, 자료에 없는 내용이면 일반 지식이라고 밝히세요. 모르는 것은 모른다고 하세요. ' +
    '과장된 칭찬이나 이모지는 쓰지 마세요.';

  function aiChat(L, msgs) {
    var turns = msgs.slice();
    while (turns.length && turns[0].role === 'tutor') turns.shift();
    if (!turns.length) return Promise.reject(new Error('질문이 없습니다'));
    var contents = [];
    turns.forEach(function (m) {
      var role = m.role === 'user' ? 'user' : 'model';
      if (contents.length && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts[0].text += '\n' + m.text;
      } else {
        contents.push({ role: role, parts: [{ text: m.text }] });
      }
    });
    var firstUser = -1;
    for (var i = 0; i < contents.length; i++) { if (contents[i].role === 'user') { firstUser = i; break; } }
    if (firstUser < 0) return Promise.reject(new Error('질문이 없습니다'));
    contents[firstUser].parts = [{ text: '[학습 자료]\n' + lessonContext(L) + '\n\n[질문]\n' + contents[firstUser].parts[0].text }];
    return callGemini(contents, { system: CHAT_SYSTEM, temperature: 0.5, maxTokens: 1024 })
      .then(function (r) { return stripFences(r.text); });
  }

  /* ---------------- AI: lesson generation ---------------- */
  var LESSON_SYSTEM = '당신은 영어 교재 편집자입니다. 주어진 영어 자료를 한국인 성인 학습자를 위한 과외 레슨으로 바꿉니다. ' +
    '설명은 한국어로 쓰고, 반드시 요청한 JSON 형식만 출력하세요. 다른 말은 붙이지 마세요.';

  function aiBuildLesson(text) {
    var prompt = '다음 영어 자료를 분석해 과외 레슨 JSON을 만드세요.\n\n' +
      '형식:\n' +
      '{"title":"한국어 제목(20자 이내)","summary":"자료 요약 2문장",' +
      '"expressions":[{"en":"자료 속 실제 문장","ko":"한국어 뜻","nuance":"왜 이렇게 말하는지 뉘앙스 2문장","grammar":"문법 포인트 1줄","blank":"그 문장에서 빈칸으로 낼 핵심 단어","nuanceShort":"뉘앙스 한 줄 요약"}],' +
      '"grammar":[{"title":"문법 제목","body":"설명 3문장"}],' +
      '"questions":["학습자가 튜터에게 물어볼 만한 질문 4개"]}\n\n' +
      '조건: expressions는 6~8개, 모두 자료에 실제로 있는 문장을 그대로 쓰세요. blank는 그 문장에 반드시 들어 있는 단어 하나(1~2단어). grammar는 3~4개. questions는 한국어.\n\n' +
      '[자료]\n' + text.slice(0, 6000);
    return callGemini([{ role: 'user', parts: [{ text: prompt }] }], {
      system: LESSON_SYSTEM, json: true, temperature: 0.4, maxTokens: 4096
    }).then(function (r) {
      var obj = parseJSONLoose(r.text);
      if (!obj || !Array.isArray(obj.expressions) || !obj.expressions.length) throw new Error('AI가 표현을 만들지 못했습니다');
      var lines = splitSentences(text);
      var exps = obj.expressions.filter(function (e) { return e && e.en; }).slice(0, 10).map(function (e, i) {
        var blank = String(e.blank || '').trim();
        if (!blank || e.en.toLowerCase().indexOf(blank.toLowerCase()) < 0) blank = pickWord(e.en);
        return {
          id: 'a' + i,
          en: String(e.en).trim(),
          ko: e.ko ? String(e.ko).trim() : '',
          nuance: e.nuance ? String(e.nuance).trim() : '',
          grammar: e.grammar ? String(e.grammar).trim() : '',
          blank: blank,
          nuanceShort: e.nuanceShort ? String(e.nuanceShort).trim() : ''
        };
      });
      return {
        id: 'c' + Date.now().toString(36),
        kind: 'custom',
        ai: true,
        emoji: '📄',
        tag: '내 자료',
        title: String(obj.title || makeTitle(text)).slice(0, 40),
        subtitle: 'AI 분석 · ' + lines.length + '문장',
        level: '내 자료',
        minutes: Math.max(10, Math.round(lines.length * 1.5)),
        intro: '내가 올린 자료로 만든 AI 과외입니다. 자료의 실제 문장에서 표현을 골랐습니다.',
        summary: obj.summary ? String(obj.summary) : '',
        sourceLabel: '내 자료',
        source: lines.map(function (s) { return { en: s, ko: '' }; }),
        expressions: exps,
        grammar: Array.isArray(obj.grammar) ? obj.grammar.filter(function (g) { return g && g.title; }).map(function (g) {
          return { title: String(g.title), body: String(g.body || '') };
        }) : [],
        questions: Array.isArray(obj.questions) && obj.questions.length ? obj.questions.map(String).slice(0, 6) : ['이 자료의 핵심 문장을 짚어 줘.', '모르는 단어의 뉘앙스를 알려 줘.'],
        createdAt: Date.now()
      };
    });
  }

  function splitSentences(text) {
    var clean = String(text).replace(/\r/g, ' ').replace(/\s+/g, ' ').trim();
    var parts = clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || [clean];
    var out = parts.map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 1; });
    if (out.length > 18) out = out.slice(0, 18);
    return out.length ? out : [clean];
  }
  var STOP = ('a an the and or but if then than that this these those is are was were be been being am do does did have has had will would can could shall should may might must ' +
    'i you he she it we they me him her us them my your his its our their of to in on at for from with about as by into over after before between during ' +
    'not no so very just too also there here what which who whom when where why how all any both each few more most other some such only own same ' +
    'up down out off again further once because while until against upon within without through per via').split(' ');
  function pickWord(s) {
    var words = String(s).replace(/[^A-Za-z' -]/g, ' ').split(/\s+/).filter(function (w) {
      return w.length >= 4 && STOP.indexOf(w.toLowerCase()) < 0;
    });
    if (!words.length) {
      words = String(s).replace(/[^A-Za-z' -]/g, ' ').split(/\s+/).filter(Boolean);
    }
    words.sort(function (a, b) { return b.length - a.length; });
    return (words[0] || 'the').replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
  }
  function topWords(text) {
    var m = {}, order = [];
    String(text).toLowerCase().replace(/[^a-z' -]/g, ' ').split(/\s+/).forEach(function (w) {
      w = w.replace(/^'+|'+$/g, '');
      if (w.length < 4 || STOP.indexOf(w) >= 0) return;
      if (!m[w]) { m[w] = 0; order.push(w); }
      m[w]++;
    });
    order.sort(function (a, b) { return m[b] - m[a]; });
    return order.slice(0, 8);
  }
  function makeTitle(text) {
    var s = String(text).replace(/\s+/g, ' ').trim();
    return '내 자료 · ' + (s.length > 22 ? s.slice(0, 22) + '…' : s);
  }
  function buildLocalLesson(text) {
    var rawLines = String(text).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var shortLines = rawLines.filter(function (l) { return l.split(/\s+/).length <= 6; });
    var isList = rawLines.length >= 3 && shortLines.length >= Math.ceil(rawLines.length * 0.6) && !/[.!?]\s/.test(text);
    if (isList) {
      var items = rawLines.slice(0, 18);
      var lexps = items.slice(0, 10).map(function (s, i) {
        return {
          id: 'w' + i, en: s, ko: '',
          nuance: '단어·표현 목록에서 고른 항목입니다. 소리 내어 읽고, 내 문장에 한 번씩 넣어 말해 보세요.',
          grammar: '단어 ' + s.split(/\s+/).length + '개',
          blank: pickWord(s), nuanceShort: '내 단어장의 표현'
        };
      });
      return {
        id: 'c' + Date.now().toString(36),
        kind: 'custom', ai: false, emoji: '📄', tag: '내 자료',
        title: '내 단어장 · ' + items.length + '개 표현',
        subtitle: '직접 추출 · 단어/표현 ' + items.length + '개',
        level: '내 자료', minutes: Math.max(6, Math.ceil(items.length / 2)),
        intro: '내가 붙여넣은 단어·표현 목록입니다. 발음으로 듣고 빈칸 퀴즈로 확인하세요. AI 키를 넣으면 뜻과 뉘앙스까지 채워집니다.',
        sourceLabel: '내 단어장',
        source: items.map(function (s) { return { en: s, ko: '' }; }),
        expressions: lexps,
        grammar: [
          { title: '단어장 활용법', body: '한 번에 많이 외우기보다 5개씩 끊어 소리 내어 읽으세요. 읽고, 뜻을 떠올리고, 내 문장에 넣어 말하는 순서가 오래 남습니다.' },
          { title: 'AI로 뜻 채우기', body: '설정에서 Gemini 키를 저장한 뒤 같은 목록을 "AI로 분석"하면 한국어 뜻·뉘앙스·영작 퀴즈가 붙습니다.' }
        ],
        questions: ['이 단어들을 내 상황에 맞는 예문으로 만들어 줘.', '비슷한 뜻의 단어와 차이를 알려 줘.', '이 중에서 가장 먼저 외울 표현은 뭐야?'],
        createdAt: Date.now()
      };
    }
    var lines = splitSentences(text);
    var top = topWords(text);
    var picked = lines.slice().sort(function (a, b) { return b.length - a.length; }).slice(0, Math.min(8, lines.length));
    picked = lines.filter(function (l) { return picked.indexOf(l) >= 0; });
    var exps = picked.map(function (s, i) {
      return {
        id: 'l' + i,
        en: s,
        ko: '',
        nuance: '내 자료에서 고른 문장입니다. 주어·동사를 먼저 찾고, 전치사구를 덩어리로 끊어 읽어 보세요.',
        grammar: '문장 길이 ' + s.split(/\s+/).length + '단어',
        blank: pickWord(s),
        nuanceShort: '내 자료의 핵심 문장'
      };
    });
    var avg = Math.round(lines.reduce(function (a, l) { return a + l.split(/\s+/).length; }, 0) / lines.length);
    return {
      id: 'c' + Date.now().toString(36),
      kind: 'custom',
      ai: false,
      emoji: '📄',
      tag: '내 자료',
      title: makeTitle(text),
      subtitle: '직접 추출 · ' + lines.length + '문장',
      level: '내 자료',
      minutes: Math.max(8, lines.length),
      intro: '내가 올린 자료에서 긴 문장과 자주 나온 단어를 골라 만든 과외입니다. AI 키를 넣으면 뜻·뉘앙스까지 채워집니다.',
      sourceLabel: '내 자료',
      source: lines.map(function (s) { return { en: s, ko: '' }; }),
      expressions: exps,
      grammar: [
        { title: '이 자료의 문장', body: '문장 ' + lines.length + '개, 평균 ' + avg + '단어입니다. 긴 문장은 주어와 동사를 먼저 찾고, 나머지를 덩어리로 묶어 읽으면 이해가 빨라집니다.' },
        { title: '자주 나온 단어', body: (top.length ? top.join(', ') : '단어를 추출하지 못했습니다') + '. 이 단어들을 소리 내어 읽고, 각각 한 문장씩 만들어 보세요.' },
        { title: 'AI로 더 깊게', body: '설정에서 Gemini 키를 저장한 뒤 같은 자료를 "AI로 분석"하면 뜻·뉘앙스·문법 해설과 영작 퀴즈가 추가됩니다.' }
      ],
      questions: ['이 자료에서 가장 중요한 문장을 짚어 줘.', '자주 나온 단어의 뜻을 알려 줘.', '이 글의 문장 구조를 분석해 줘.'],
      createdAt: Date.now()
    };
  }

  /* ---------------- quiz ---------------- */
  var quizCfg = { source: 'all', types: 'mix', count: 5 };
  var quizRun = null;

  function sourceOptions() {
    var opts = [{ id: 'all', label: '전체' }, { id: 'recent', label: '최근 학습' }];
    BUILTIN.forEach(function (L) {
      opts.push({ id: L.id, label: L.id === 'spain' ? '여행' : L.id === 'business' ? '비즈니스' : L.id === 'news' ? '뉴스' : L.tag });
    });
    opts.push({ id: 'weak', label: '약점 표현' });
    state.custom.forEach(function (L, i) { opts.push({ id: L.id, label: '내 자료 ' + (i + 1) }); });
    return opts;
  }
  function renderQuizHome() {
    var st = state.stats;
    $('#qStatTotal').textContent = st.quizTotal || 0;
    $('#qStatAcc').textContent = (st.quizTotal ? Math.round((st.quizCorrect || 0) / st.quizTotal * 100) : 0) + '%';
    $('#qStatStreak').textContent = st.streak || 0;

    var opts = sourceOptions();
    if (!opts.some(function (o) { return o.id === quizCfg.source; })) quizCfg.source = 'all';
    $('#quizSource').innerHTML = opts.map(function (o) {
      var on = o.id === quizCfg.source;
      return '<button class="opt ' + (on ? 'on' : '') + '" data-qsrc="' + esc(o.id) + '">' + esc(o.label) + '</button>';
    }).join('');

    var types = [['mix', '혼합'], ['blank', '빈칸'], ['compose', '영작'], ['nuance', '뉘앙스']];
    $('#quizTypes').innerHTML = types.map(function (t) {
      return '<button class="opt ' + (quizCfg.types === t[0] ? 'on' : '') + '" data-qtype="' + t[0] + '">' + t[1] + '</button>';
    }).join('');

    $('#quizCount').innerHTML = [5, 8, 12].map(function (n) {
      return '<button class="opt ' + (quizCfg.count === n ? 'on' : '') + '" data-qcount="' + n + '">' + n + '문제</button>';
    }).join('');

    var weak = unresolvedMistakes().slice(0, 3);
    $('#weakPreview').innerHTML = weak.length ? '<div class="list">' + weak.map(function (m) {
      return '<div class="mistake"><div class="en">' + esc(m.en) + '</div>' +
        (m.ko ? '<div class="ko">' + esc(m.ko) + '</div>' : '') +
        '<div class="foot"><span class="cnt">' + (m.count || 1) + '회 틀림</span>' +
        '<button class="spk-btn" data-speak="' + esc(m.en) + '" data-lang="en-US">🔊 US</button>' +
        '<button class="spk-btn" data-speak="' + esc(m.en) + '" data-lang="en-GB">🔊 UK</button></div></div>';
    }).join('') + '</div>' : '<div class="empty"><div class="em">🎯</div><h4>아직 약점 카드가 없어요</h4><p>퀴즈에서 틀린 표현이 여기에 자동으로 쌓입니다.</p></div>';
  }

  function poolFor(source) {
    if (source === 'all') return { lessons: lessons(), label: '전체 레슨' };
    if (source === 'recent') {
      var ids = Object.keys(state.progress).sort(function (a, b) {
        return (state.progress[b].openedAt || 0) - (state.progress[a].openedAt || 0);
      }).slice(0, 2);
      var ls = ids.map(findLesson).filter(Boolean);
      if (!ls.length) ls = BUILTIN.slice(0, 2);
      return { lessons: ls, label: '최근 학습' };
    }
    if (source === 'weak') {
      var ms = unresolvedMistakes();
      return {
        lessons: [{
          id: 'weak', title: '약점 표현', tag: '약점', level: '', expressions: ms.map(function (m) {
            return {
              id: m.id, en: m.en, ko: m.ko || '', nuance: m.nuance || '', grammar: m.grammar || '',
              blank: m.blank || pickWord(m.en), nuanceShort: m.nuanceShort || ''
            };
          })
        }],
        label: '약점 표현'
      };
    }
    var L = findLesson(source);
    return L ? { lessons: [L], label: L.title } : { lessons: [], label: '' };
  }

  function makeItems(pool, types, count) {
    var exprs = [];
    var seen = {};
    pool.lessons.forEach(function (L) {
      (L.expressions || []).forEach(function (e) {
        if (seen[e.en]) return;
        seen[e.en] = 1;
        exprs.push({ e: e, L: L });
      });
    });
    if (!exprs.length) return [];
    exprs.sort(function () { return Math.random() - 0.5; });

    var pools = { blank: [], compose: [], nuance: [] };
    exprs.forEach(function (x) {
      var e = x.e;
      if (e.blank && new RegExp(escRe(e.blank), 'i').test(e.en)) pools.blank.push(x);
      if (e.ko) pools.compose.push(x);
      if (e.ko && e.nuanceShort) pools.nuance.push(x);
    });
    var order;
    if (types === 'mix') order = ['blank', 'nuance', 'compose'];
    else order = [types];
    var items = [], used = {}, typeIdx = 0, guard = 0;
    var anyLeft = function () {
      return ['blank', 'compose', 'nuance'].some(function (t) { return (pools[t] || []).length > 0; });
    };
    while (items.length < count && guard < 300 && anyLeft()) {
      guard++;
      var t = order[typeIdx % order.length];
      typeIdx++;
      var arr = pools[t] || [];
      if (!arr.length) continue;
      var pick = null;
      while (arr.length) {
        var cand = arr.shift();
        if (!used[cand.e.en]) { pick = cand; break; }
      }
      if (!pick) continue;
      var it = makeItem(pick, t);
      if (!it) continue;
      used[pick.e.en] = 1;
      items.push(it);
    }
    return items;
  }
  function makeItem(x, type) {
    var e = x.e, L = x.L;
    var base = {
      type: type, lessonId: L.id, lessonTitle: L.title, exprId: e.id,
      en: e.en, ko: e.ko || '', nuance: e.nuance || '', grammar: e.grammar || '',
      blank: e.blank || '', nuanceShort: e.nuanceShort || '',
      explain: [e.nuance, e.grammar].filter(Boolean).join(' ')
    };
    if (type === 'blank') {
      var re = new RegExp(escRe(e.blank), 'i');
      var m = e.en.match(re);
      if (!m) return null;
      var q = e.en.replace(re, '____');
      return Object.assign(base, {
        prompt: '빈칸에 들어갈 말을 고르세요',
        body: q,
        hint: (e.ko ? '뜻: ' + e.ko + ' · ' : '') + '첫 글자 "' + e.blank.charAt(0) + '" · ' + e.blank.length + '글자',
        answer: e.blank,
        full: e.en
      });
    }
    if (type === 'compose') {
      if (!e.ko) return null;
      return Object.assign(base, {
        prompt: '한국어 뜻을 보고 영어로 쓰세요',
        body: e.ko,
        hint: '핵심 표현 ' + (e.blank ? '"' + e.blank + '"' : '') + '을 활용하세요',
        answer: e.en,
        full: e.en
      });
    }
    if (type === 'nuance') {
      if (!e.ko || !e.nuanceShort) return null;
      var opts = [e.nuanceShort];
      var pool = [];
      lessons().forEach(function (LL) {
        (LL.expressions || []).forEach(function (ee) { if (ee.nuanceShort && ee.nuanceShort !== e.nuanceShort) pool.push(ee.nuanceShort); });
      });
      DISTRACTORS.forEach(function (d) { pool.push(d); });
      pool.sort(function () { return Math.random() - 0.5; });
      for (var i = 0; i < pool.length && opts.length < 4; i++) {
        if (opts.indexOf(pool[i]) < 0) opts.push(pool[i]);
      }
      opts.sort(function () { return Math.random() - 0.5; });
      return Object.assign(base, {
        prompt: '이 표현의 뉘앙스로 가장 알맞은 것은?',
        body: '“' + e.en + '”',
        hint: e.ko,
        options: opts,
        answer: e.nuanceShort,
        full: e.en
      });
    }
    return null;
  }

  function startQuiz(opts) {
    opts = opts || {};
    var source = opts.source || quizCfg.source;
    var types = opts.types || quizCfg.types;
    var count = opts.count || quizCfg.count;
    var pool = poolFor(source);
    if (!pool.lessons.length) { toast('출제할 레슨이 없습니다. 먼저 자료를 학습해 주세요'); return; }
    var items = opts.items || makeItems(pool, types, count);
    if (!items.length) {
      toast(source === 'weak' ? '약점 표현이 없습니다. 먼저 퀴즈를 풀어 주세요' : '이 범위에서는 출제할 문제가 없습니다');
      return;
    }
    quizRun = { items: items, idx: 0, answers: [], correct: 0, label: pool.label, cfg: { source: source, types: types, count: count } };
    $('#screen-quizrun').classList.remove('hidden');
    document.body.classList.add('locked');
    $('#quizRunSub').textContent = pool.label + ' · ' + items.length + '문제';
    renderQuestion();
  }
  function closeQuiz() {
    $('#screen-quizrun').classList.add('hidden');
    if ($('#screen-lesson').classList.contains('hidden')) document.body.classList.remove('locked');
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderQuizHome();
    if (activeTab === 'notebook') renderNotebook();
    if (activeTab === 'tutor') renderTutor();
  }

  var answered = false, givenAnswer = '';

  function renderQuestion() {
    if (!quizRun) return;
    answered = false; givenAnswer = '';
    var it = quizRun.items[quizRun.idx];
    var body = $('#quizRunBody');
    var pct = Math.round(quizRun.idx / quizRun.items.length * 100);
    var typeLabel = it.type === 'blank' ? '빈칸 채우기' : it.type === 'compose' ? '영작' : '뉘앙스';
    var html = '<div class="q-progress"><span class="p-count">' + (quizRun.idx + 1) + ' / ' + quizRun.items.length + '</span>' +
      '<span class="bar"><i style="width:' + pct + '%"></i></span></div>' +
      '<div class="card">' +
      '<div class="q-type">' + typeLabel + ' · ' + esc(it.lessonTitle) + '</div>' +
      '<p class="q-prompt">' + esc(it.prompt) + '</p>' +
      '<div class="q-body">' + (it.type === 'blank' ? esc(it.body).replace(/____/g, '<span class="blank">____</span>') : esc(it.body)) + '</div>' +
      '<p class="q-hint">' + esc(it.hint || '') + '</p>' +
      (it.type === 'nuance'
        ? '<div class="q-choices">' + it.options.map(function (o, i) {
          return '<button class="choice" data-choice="' + i + '"><span class="k">' + 'ABCD'.charAt(i) + '</span><span>' + esc(o) + '</span></button>';
        }).join('') + '</div>'
        : '<textarea class="q-input" id="qInput" rows="2" placeholder="' + (it.type === 'blank' ? '빈칸에 들어갈 말' : '영어 문장으로 입력') + '" aria-label="답 입력"></textarea>' +
        (it.type === 'compose' ? '<div class="spk-row" style="margin-top:9px"><button class="spk-btn" data-speak="' + esc(it.en) + '" data-lang="en-US">🔊 모범 발음 US</button><button class="spk-btn" data-speak="' + esc(it.en) + '" data-lang="en-GB">🔊 UK</button></div>' : '')) +
      '</div>' +
      '<div id="feedbackArea"></div>';
    body.innerHTML = html;
    body.scrollTop = 0;
    $('#quizRunFoot').innerHTML = '<button class="btn" id="qSubmitBtn">채점하기</button>';
    $('#qSubmitBtn').onclick = function () {
      if (it.type === 'nuance') { toast('보기를 먼저 고르세요'); return; }
      var val = ($('#qInput').value || '').trim();
      if (!val) { toast('답을 입력해 주세요'); return; }
      gradeAndShow(val);
    };
    body.onclick = function (ev) {
      var btn = ev.target.closest('[data-choice]');
      if (btn) {
        var i = Number(btn.getAttribute('data-choice'));
        $$('.choice', body).forEach(function (b, j) { b.classList.toggle('sel', j === i); });
        givenAnswer = it.options[i];
        gradeAndShow(givenAnswer, i);
      }
      var sp = ev.target.closest('[data-speak]');
      if (sp) speak(sp.getAttribute('data-speak'), sp.getAttribute('data-lang'));
    };
    if (it.type !== 'nuance') {
      var inp = $('#qInput');
      if (inp) inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); var v = inp.value.trim(); if (v) gradeAndShow(v); }
      });
    }
  }

  function norm(s) {
    return String(s)
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[.,!?;:…·]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function toks(s) { return norm(s).split(' ').filter(Boolean); }
  function tokenSim(a, b) {
    var A = toks(a), B = toks(b);
    if (!A.length || !B.length) return 0;
    var dp = [];
    for (var i = 0; i <= A.length; i++) { dp[i] = [0]; }
    for (var j = 0; j <= B.length; j++) { dp[0][j] = 0; }
    for (i = 1; i <= A.length; i++) {
      for (j = 1; j <= B.length; j++) {
        dp[i][j] = A[i - 1] === B[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
    return dp[A.length][B.length] / Math.max(A.length, B.length);
  }
  function diffTokens(given, model) {
    var G = toks(given), M = toks(model), out = [];
    var used = G.slice();
    M.forEach(function (t) {
      var idx = used.indexOf(t);
      if (idx >= 0) { out.push({ t: t, hit: true }); used.splice(idx, 1); }
      else out.push({ t: t, hit: false });
    });
    return out;
  }

  function gradeAndShow(given, optIdx) {
    if (answered) return;
    var it = quizRun.items[quizRun.idx];
    var res = { ok: false, near: false, msg: '' };
    if (it.type === 'nuance') {
      res.ok = given === it.answer;
      res.msg = res.ok ? '정확합니다.' : '뉘앙스를 다시 짚어 볼까요.';
    } else if (it.type === 'blank') {
      res.ok = norm(given) === norm(it.answer);
      res.near = !res.ok && tokenSim(given, it.answer) >= 0.99;
      res.msg = res.ok ? '정확합니다.' : '빈칸의 단어를 다시 확인해 보세요.';
    } else {
      var sim = tokenSim(given, it.answer);
      res.ok = norm(given) === norm(it.answer);
      res.near = !res.ok && sim >= 0.82;
      res.msg = res.ok ? '완벽합니다.' : res.near ? '거의 맞았습니다. 표현만 다듬으면 됩니다.' : '모범 답안과 비교해 보세요.';
    }
    if (res.near) res.ok = true;
    answered = true;

    // 통계
    state.stats.quizTotal = (state.stats.quizTotal || 0) + 1;
    if (res.ok) {
      state.stats.quizCorrect = (state.stats.quizCorrect || 0) + 1;
      state.stats.streak = (state.stats.streak || 0) + 1;
    } else {
      state.stats.streak = 0;
      addMistake(it);
    }
    var L = findLesson(it.lessonId);
    if (L) { var p = prog(L.id); p.quiz.total++; if (res.ok) p.quiz.ok++; }
    quizRun.answers.push({ item: it, ok: res.ok, near: res.near, given: given });
    if (res.ok) quizRun.correct++;
    save();

    // UI
    var fb = $('#feedbackArea');
    var diffHtml = '';
    if (!res.ok && (it.type === 'compose')) {
      diffHtml = '<div class="diff">' + diffTokens(given, it.answer).map(function (d) {
        return '<span class="' + (d.hit ? 'hit' : 'miss') + '">' + esc(d.t) + '</span>';
      }).join('') + '</div>';
    }
    fb.innerHTML = '<div class="feedback ' + (res.ok ? 'ok' : 'no') + '">' +
      '<h4>' + (res.ok ? (res.near ? '✓ 거의 정답' : '✓ 정답입니다') : '✗ 다시 볼 표현') + '</h4>' +
      '<div class="ans">' + (it.type === 'nuance' ? '' : '모범 답안 · <b>' + esc(it.answer) + '</b>') +
      (it.type === 'nuance' ? '정답 · <b>' + esc(it.answer) + '</b>' : '') + '</div>' +
      diffHtml +
      '<div class="exp">' + esc(res.msg) + (it.nuance ? '\n' + it.nuance : '') + (it.grammar ? '\n' + it.grammar : '') + '</div>' +
      (res.ok ? '' : '<div class="exp" style="margin-top:8px">이 표현은 <b style="color:var(--green)">약점 카드</b>에 저장했습니다.</div>') +
      '</div>';
    if (it.type === 'nuance' && optIdx != null) {
      $$('.choice').forEach(function (b, i) {
        b.classList.remove('sel');
        if (it.options[i] === it.answer) b.classList.add('correct');
        else if (i === optIdx) b.classList.add('wrong');
      });
    } else {
      var inp = $('#qInput'); if (inp) inp.disabled = true;
    }
    $('#quizRunFoot').innerHTML = '<button class="btn" id="qNextBtn">' + (quizRun.idx + 1 >= quizRun.items.length ? '결과 보기' : '다음 문제') + '</button>';
    $('#qNextBtn').onclick = function () {
      quizRun.idx++;
      if (quizRun.idx >= quizRun.items.length) showResult();
      else renderQuestion();
    };
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function addMistake(it) {
    var found = null;
    state.mistakes.forEach(function (m) { if (m.en === it.en) found = m; });
    if (found) {
      found.count = (found.count || 1) + 1;
      found.ts = Date.now();
      found.resolved = false;
      found.kind = it.type;
      return;
    }
    state.mistakes.unshift({
      id: uid(),
      en: it.en, ko: it.ko, nuance: it.nuance, grammar: it.grammar,
      blank: it.blank, nuanceShort: it.nuanceShort || '',
      lessonId: it.lessonId, lessonTitle: it.lessonTitle,
      kind: it.type, count: 1, resolved: false, ts: Date.now()
    });
    if (state.mistakes.length > 60) state.mistakes.length = 60;
  }

  function showResult() {
    var n = quizRun.items.length, c = quizRun.correct;
    var pct = Math.round(c / n * 100);
    $('#quizRunSub').textContent = '결과 · ' + quizRun.label;
    var head = pct >= 90 ? '거의 완벽해요' : pct >= 70 ? '잘하고 있어요' : pct >= 40 ? '한 번 더 다지면 됩니다' : '약점 카드부터 다시 볼까요';
    var rows = quizRun.answers.map(function (a) {
      var tp = a.item.type === 'blank' ? '빈칸' : a.item.type === 'compose' ? '영작' : '뉘앙스';
      return '<div class="res-item"><span class="mk">' + (a.ok ? '✓' : '✕') + '</span><div style="min-width:0"><div class="en">' + esc(a.item.en) + '</div>' +
        (a.item.ko ? '<div class="ko">' + esc(a.item.ko) + '</div>' : '') + '<div class="tp">' + tp + (a.ok ? ' · 정답' : ' · 오답') + '</div></div></div>';
    }).join('');
    $('#quizRunBody').innerHTML = '<div class="result-hero"><div class="big">' + pct + '%</div>' +
      '<div class="cap">' + n + '문제 중 ' + c + '문제 정답</div>' +
      '<h2>' + head + '</h2></div>' +
      '<div class="card" style="margin-top:18px"><div class="kicker">오늘의 복습</div>' +
      '<p class="muted" style="margin-top:6px">틀린 표현은 약점 카드에 저장했습니다. 노트에서 발음을 들으며 한 번 더 읽으면 오래 남습니다.</p>' +
      '<div class="res-list">' + rows + '</div></div>';
    $('#quizRunFoot').innerHTML = '<button class="btn ghost" id="qRetry">다시 풀기</button><button class="btn" id="qDone">약점 카드 보기</button>';
    $('#qRetry').onclick = function () { startQuiz(quizRun.cfg); };
    $('#qDone').onclick = function () {
      closeQuiz();
      switchTab('notebook');
      setNbPanel('weak');
    };
    addHistory('quiz', quizRun.label, pct + '% · ' + c + '/' + n + ' 정답', '');
    renderQuizHome();
  }

  /* ---------------- notebook ---------------- */
  var nbPanel = 'history';
  function setNbPanel(p) {
    nbPanel = p;
    $$('#nbSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-nb') === p); });
    ['history', 'mastery', 'weak', 'backup'].forEach(function (k) {
      var el = $('#nb' + k.charAt(0).toUpperCase() + k.slice(1));
      if (el) el.classList.toggle('hidden', k !== p);
    });
    renderNbPanel();
  }
  function renderNotebook() {
    var pct = overallPct(), C = 2 * Math.PI * 32;
    var ring = $('#noteRing');
    if (ring) ring.setAttribute('stroke-dashoffset', String(C - C * pct / 100));
    $('#notePct').textContent = pct + '%';
    $('#ovMastered').textContent = masteredCount();
    $('#ovWeak').textContent = unresolvedMistakes().length;
    $('#ovLessons').textContent = Object.keys(state.progress).length;
    setNbPanel(nbPanel);
  }
  function renderNbPanel() {
    if (nbPanel === 'history') {
      var hs = state.history.slice(0, 60);
      $('#nbHistory').innerHTML = hs.length ? '<div class="card">' + hs.map(function (h) {
        return '<div class="hist"><span class="ico" aria-hidden="true">' + histIcon(h.kind) + '</span>' +
          '<div class="body"><div class="t">' + esc(h.title) + '</div><div class="d">' + esc(h.detail || '') + '</div></div>' +
          '<div class="when">' + relTime(h.ts) + '</div></div>';
      }).join('') + '</div>' : '<div class="empty"><div class="em">🌱</div><h4>기록이 비어 있어요</h4><p>레슨을 열고 표현을 외우면 이력이 쌓입니다.</p></div>';
    } else if (nbPanel === 'mastery') {
      var all = lessons();
      $('#nbMastery').innerHTML = '<div class="card">' + all.map(function (L) {
        var p = state.progress[L.id] || { mastered: [] };
        var pc = lessonPct(L);
        return '<div class="mastery-row" data-open="' + esc(L.id) + '" role="button" tabindex="0">' +
          '<span class="nm">' + esc(L.emoji || '📄') + ' ' + esc(L.title) +
          '<small>' + (p.mastered || []).length + ' / ' + exprCount(L) + '표현' + (L.tag ? ' · ' + esc(L.tag) : '') + '</small></span>' +
          '<span class="bar"><i style="width:' + pc + '%"></i></span><span class="pc">' + pc + '%</span></div>';
      }).join('') + '</div>' +
        '<p class="muted" style="margin-top:10px">레슨을 누르면 표현 카드로 바로 갑니다. <b class="green">외웠어요</b>를 누를수록 채워집니다.</p>';
    } else if (nbPanel === 'weak') {
      var ms = state.mistakes.slice().sort(function (a, b) { return (a.resolved ? 1 : 0) - (b.resolved ? 1 : 0) || b.ts - a.ts; });
      if (!ms.length) {
        $('#nbWeak').innerHTML = '<div class="empty"><div class="em">🎯</div><h4>약점 카드가 없어요</h4><p>실전 퀴즈에서 틀린 표현이 자동으로 쌓입니다.</p></div>' +
          '<button class="btn block" id="weakQuizBtn" style="margin-top:12px">퀴즈 풀러 가기</button>';
        var wb = $('#weakQuizBtn'); if (wb) wb.onclick = function () { switchTab('quiz'); };
        return;
      }
      $('#nbWeak').innerHTML = ms.map(function (m) {
        return '<div class="mistake ' + (m.resolved ? 'done' : '') + '">' +
          '<div class="en">' + esc(m.en) + '</div>' +
          (m.ko ? '<div class="ko">' + esc(m.ko) + '</div>' : '') +
          (m.nuance ? '<div class="note">' + esc(m.nuance) + '</div>' : '') +
          '<div class="foot">' +
          '<span class="cnt">' + (m.count || 1) + '회 틀림</span>' +
          '<button class="spk-btn" data-speak="' + esc(m.en) + '" data-lang="en-US">🔊 US</button>' +
          '<button class="spk-btn" data-speak="' + esc(m.en) + '" data-lang="en-GB">🔊 UK</button>' +
          '<span class="spacer"></span>' +
          '<button class="spk-btn" data-resolve="' + esc(m.id) + '">' + (m.resolved ? '되돌리기' : '외웠어요') + '</button>' +
          '</div></div>';
      }).join('') + '<p class="muted" style="margin-top:8px">US/UK 버튼으로 발음을 듣고, 한 문장씩 소리 내어 읽어 보세요.</p>';
    } else {
      var bytes = 0;
      try { bytes = new Blob([localStorage.getItem(LS_KEY) || '']).size; } catch (e) { bytes = 0; }
      $('#nbBackup').innerHTML = '<div class="card">' +
        '<div class="kicker">JSON 백업</div>' +
        '<p class="muted" style="margin-top:6px">학습 기록·마스터리·약점 카드를 파일로 보관합니다. API 키는 백업에 넣지 않습니다.</p>' +
        '<button class="btn block ghost" id="nbBackupBtn" style="margin-top:12px">백업 파일 내려받기</button>' +
        '<button class="btn block ghost" id="nbRestoreBtn" style="margin-top:8px">백업 파일에서 복원</button>' +
        '<input type="file" id="nbRestoreFile" accept="application/json,.json" class="hidden">' +
        '<label class="lab" for="nbRestoreText">또는 JSON을 붙여넣어 복원</label>' +
        '<textarea id="nbRestoreText" rows="4" placeholder="{ &quot;progress&quot;: … }"></textarea>' +
        '<button class="btn block" id="nbRestoreTextBtn" style="margin-top:9px">붙여넣은 JSON 복원</button>' +
        '<div class="divider"></div>' +
        '<p class="muted">지금 저장 용량 · <b class="green">' + (bytes / 1024).toFixed(1) + ' KB</b> · 이 브라우저에만 보관</p>' +
        '<button class="btn block ghost danger" id="nbReset" style="margin-top:10px">학습 기록 모두 지우기</button>' +
        '</div>';
      bindBackupPanel('nb');
    }
  }

  /* ---------------- backup ---------------- */
  function exportJSON() {
    var copy = JSON.parse(JSON.stringify(state));
    delete copy.apiKey;
    delete copy.lastModel;
    copy.exportedAt = new Date().toISOString();
    copy.app = 'DeepTutor English';
    var blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'deeptutor-backup-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    toast('백업 파일을 만들었습니다');
  }
  function restoreJSON(obj) {
    if (!obj || typeof obj !== 'object' || (!obj.progress && !obj.mistakes && !obj.history && !obj.custom)) {
      toast('DeepTutor 백업 파일이 아닙니다');
      return false;
    }
    state.progress = obj.progress && typeof obj.progress === 'object' ? obj.progress : {};
    state.mistakes = Array.isArray(obj.mistakes) ? obj.mistakes : [];
    state.history = Array.isArray(obj.history) ? obj.history : [];
    state.custom = Array.isArray(obj.custom) ? obj.custom : [];
    state.chats = obj.chats && typeof obj.chats === 'object' ? obj.chats : {};
    state.stats = Object.assign({ quizTotal: 0, quizCorrect: 0, streak: 0 }, obj.stats || {});
    if (obj.meta) state.meta = Object.assign(state.meta, obj.meta);
    save(true);
    renderTutor(); renderQuizHome(); renderNotebook();
    return true;
  }
  function bindBackupPanel(prefix) {
    var dl = $('#' + prefix + 'BackupBtn'), up = $('#' + prefix + 'RestoreBtn');
    var file = $('#' + prefix + 'RestoreFile'), ta = $('#' + prefix + 'RestoreText');
    var taBtn = $('#' + prefix + 'RestoreTextBtn'), reset = $('#' + prefix + 'Reset');
    if (dl) dl.onclick = exportJSON;
    if (up && file) up.onclick = function () { file.click(); };
    if (file) file.onchange = function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          if (restoreJSON(JSON.parse(String(r.result)))) toast('복원했습니다');
        } catch (e) { toast('JSON을 읽지 못했습니다'); }
        file.value = '';
      };
      r.readAsText(f);
    };
    if (taBtn && ta) taBtn.onclick = function () {
      try {
        if (restoreJSON(JSON.parse(ta.value))) { toast('복원했습니다'); ta.value = ''; }
      } catch (e) { toast('JSON 형식이 아닙니다'); }
    };
    if (reset) reset.onclick = function () { resetAll(); };
  }
  function resetAll() {
    if (!window.confirm('학습 기록·약점 카드·내 자료를 모두 지웁니다. 계속할까요?')) return;
    var key = state.apiKey, accent = state.accent;
    state = blankState();
    state.apiKey = key; state.accent = accent;
    save(true);
    renderAll();
    toast('학습 기록을 초기화했습니다');
  }

  /* ---------------- settings ---------------- */
  function openSheet() {
    var s = $('#sheet');
    s.classList.remove('hidden');
    $('#sheetBackdrop').classList.remove('hidden');
    $('#apiKeyInput').value = state.apiKey || '';
    $('#keyStatus').innerHTML = state.apiKey
      ? '저장됨 · <b>' + esc(state.lastModel || GEMINI_MODELS[0]) + '</b> 로 연결을 시도합니다.'
      : '저장된 키 없음 · 체험 모드로 동작합니다.';
    $$('#accentRow button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-accent') === state.accent); });
  }
  function closeSheet() {
    $('#sheet').classList.add('hidden');
    $('#sheetBackdrop').classList.add('hidden');
  }

  /* ---------------- events ---------------- */
  function bindEvents() {
    $$('.tab').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });
    $('#settingsBtn').onclick = openSheet;
    $('#aiChip').onclick = openSheet;
    $('#sheetClose').onclick = closeSheet;
    $('#sheetBackdrop').onclick = closeSheet;

    $('#keyToggle').onclick = function () {
      var i = $('#apiKeyInput');
      i.type = i.type === 'password' ? 'text' : 'password';
      $('#keyToggle').textContent = i.type === 'password' ? '보기' : '숨기기';
    };
    $('#keySave').onclick = function () {
      var v = ($('#apiKeyInput').value || '').trim();
      if (v.length < 20) { toast('키가 너무 짧습니다. 다시 확인해 주세요'); return; }
      state.apiKey = v;
      state.lastModel = '';
      save(true);
      $('#keyStatus').innerHTML = '저장됨 · <b>' + GEMINI_MODELS[0] + '</b> 부터 시도합니다.';
      toast('Gemini 키를 저장했습니다');
      renderHeader();
      if (curLesson && curStep === 3) renderLesson();
    };
    $('#keyClear').onclick = function () {
      state.apiKey = ''; state.lastModel = '';
      save(true);
      $('#apiKeyInput').value = '';
      $('#keyStatus').textContent = '저장된 키 없음 · 체험 모드로 동작합니다.';
      toast('키를 삭제했습니다');
      renderHeader();
    };
    $$('#accentRow button').forEach(function (b) {
      b.onclick = function () {
        state.accent = b.getAttribute('data-accent');
        save(true);
        $$('#accentRow button').forEach(function (x) { x.classList.toggle('on', x === b); });
        speak('This is your pronunciation guide.');
      };
    });
    $('#sheetBackup').onclick = exportJSON;
    $('#sheetRestore').onclick = function () { $('#restoreFile').click(); };
    $('#restoreFile').onchange = function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try { if (restoreJSON(JSON.parse(String(r.result)))) toast('복원했습니다'); }
        catch (e) { toast('JSON을 읽지 못했습니다'); }
        $('#restoreFile').value = '';
      };
      r.readAsText(f);
    };
    $('#resetAll').onclick = resetAll;

    // tutor dynamic
    $('#builtinList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-open]'); if (b) openLesson(b.getAttribute('data-open'), 0);
    });
    $('#customList').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) {
        e.stopPropagation();
        var id = del.getAttribute('data-del');
        var L = findLesson(id);
        if (L && window.confirm('"' + L.title + '" 자료를 삭제할까요?')) {
          state.custom = state.custom.filter(function (x) { return x.id !== id; });
          delete state.progress[id]; delete state.chats[id];
          save(true); renderTutor(); toast('자료를 삭제했습니다');
        }
        return;
      }
      var card = e.target.closest('[data-open]'); if (card) openLesson(card.getAttribute('data-open'), 0);
    });
    $('#sampleChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-open]'); if (b) openLesson(b.getAttribute('data-open'), 0);
    });
    $('#continueBtn').onclick = function () {
      var L = findLesson(state.meta.lastLessonId);
      if (L) openLesson(L.id, state.meta.lastStep || 0);
      else openLesson(BUILTIN[0].id, 0);
    };
    $('#todaySpeakBtn').onclick = function () {
      var t = todaysExpression(); if (t) speak(t.e.en);
    };
    $('#todayEn').onclick = function () {
      var t = todaysExpression(); if (t) speak(t.e.en);
    };
    $('#recentMore').onclick = function () { switchTab('notebook'); setNbPanel('history'); };

    // lesson screen
    $('#lessonBack').onclick = closeLesson;
    $('#lessonSpeakAll').onclick = function () {
      if (!curLesson) return;
      speak((curLesson.source || []).slice(0, 4).map(function (s) { return s.en; }).join(' '));
    };
    $('#stepPrev').onclick = function () { if (curStep > 0) setStep(curStep - 1); };
    $('#stepNext').onclick = function () {
      if (curStep < 3) setStep(curStep + 1);
      else if (curLesson) startQuiz({ source: curLesson.id, types: 'mix', count: 5 });
    };
    $('#lessonPanel').addEventListener('click', function (e) {
      var sp = e.target.closest('[data-say]');
      if (sp && curLesson) {
        var i = Number(sp.getAttribute('data-say'));
        var s = (curLesson.source || [])[i];
        if (s) speak(s.en);
        return;
      }
      var sk = e.target.closest('[data-speak]');
      if (sk) { speak(sk.getAttribute('data-speak'), sk.getAttribute('data-lang')); return; }
      var m = e.target.closest('[data-master]');
      if (m && curLesson) {
        var id = m.getAttribute('data-master');
        var p = prog(curLesson.id);
        var idx = p.mastered.indexOf(id);
        if (idx >= 0) p.mastered.splice(idx, 1);
        else p.mastered.push(id);
        save(true);
        renderLesson();
        if (idx < 0) {
          var e2 = (curLesson.expressions || []).filter(function (x) { return x.id === id; })[0];
          if (e2) speak(e2.en);
          if (p.mastered.length === exprCount(curLesson)) {
            addHistory('master', curLesson.title, '모든 표현을 외웠습니다', curLesson.id);
            toast('레슨의 모든 표현을 외웠습니다');
          }
        }
        if (activeTab === 'notebook') renderNotebook();
        return;
      }
      var ask = e.target.closest('[data-ask]');
      if (ask) { sendChat(ask.getAttribute('data-ask')); return; }
    });
    $('#chatInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(this.value); }
    });
    $('#chatInput').addEventListener('input', function () {
      this.style.height = 'auto';
      this.style.height = Math.min(110, this.scrollHeight) + 'px';
    });
    $('#chatSend').onclick = function () { sendChat($('#chatInput').value); };

    // material
    $('#makeLocalBtn').onclick = function () {
      var text = ($('#materialInput').value || '').trim();
      if (text.length < 40) { toast('영어 자료를 40자 이상 붙여넣어 주세요'); return; }
      var L = buildLocalLesson(text);
      state.custom.unshift(L);
      save(true);
      $('#materialInput').value = '';
      renderTutor();
      openLesson(L.id, 0);
      toast('내 자료로 과외를 만들었습니다');
    };
    $('#makeAiBtn').onclick = function () {
      var text = ($('#materialInput').value || '').trim();
      if (text.length < 40) { toast('영어 자료를 40자 이상 붙여넣어 주세요'); return; }
      if (!state.apiKey) { toast('먼저 설정에서 Gemini 키를 저장해 주세요'); openSheet(); return; }
      var btn = this;
      btn.disabled = true; var old = btn.textContent; btn.textContent = 'AI가 분석 중…';
      aiBuildLesson(text).then(function (L) {
        state.custom.unshift(L);
        save(true);
        $('#materialInput').value = '';
        renderTutor();
        openLesson(L.id, 0);
        toast('AI 과외를 만들었습니다');
      }).catch(function (err) {
        toast('AI 분석 실패 · ' + esc(err.message || '다시 시도해 주세요'), 4200);
      }).then(function () {
        btn.disabled = false; btn.textContent = old;
      });
    };

    // quiz home
    $('#quizSource').addEventListener('click', function (e) {
      var b = e.target.closest('[data-qsrc]'); if (!b) return;
      quizCfg.source = b.getAttribute('data-qsrc');
      renderQuizHome();
    });
    $('#quizTypes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-qtype]'); if (!b) return;
      quizCfg.types = b.getAttribute('data-qtype');
      renderQuizHome();
    });
    $('#quizCount').addEventListener('click', function (e) {
      var b = e.target.closest('[data-qcount]'); if (!b) return;
      quizCfg.count = Number(b.getAttribute('data-qcount'));
      renderQuizHome();
    });
    $('#startQuizBtn').onclick = function () { startQuiz(); };
    $('#aiQuizBtn').onclick = function () {
      if (!state.apiKey) { toast('먼저 설정에서 Gemini 키를 저장해 주세요'); openSheet(); return; }
      aiQuiz();
    };
    $('#weakPreview').addEventListener('click', function (e) {
      var sp = e.target.closest('[data-speak]');
      if (sp) speak(sp.getAttribute('data-speak'), sp.getAttribute('data-lang'));
    });
    $('#weakMore').onclick = function () { switchTab('notebook'); setNbPanel('weak'); };
    $('#quizClose').onclick = closeQuiz;

    // notebook
    $('#nbSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-nb]'); if (b) setNbPanel(b.getAttribute('data-nb'));
    });
    $('#nbMastery').addEventListener('click', function (e) {
      var r = e.target.closest('[data-open]');
      if (r) openLesson(r.getAttribute('data-open'), 1);
    });
    $('#nbWeak').addEventListener('click', function (e) {
      var sp = e.target.closest('[data-speak]');
      if (sp) { speak(sp.getAttribute('data-speak'), sp.getAttribute('data-lang')); return; }
      var rs = e.target.closest('[data-resolve]');
      if (rs) {
        var id = rs.getAttribute('data-resolve');
        state.mistakes.forEach(function (m) { if (m.id === id) m.resolved = !m.resolved; });
        save(true);
        renderNotebook();
        return;
      }
    });
  }

  /* AI quiz generation */
  function aiQuiz() {
    var pool = poolFor(quizCfg.source);
    var L = pool.lessons[0];
    if (!L) { toast('출제할 레슨이 없습니다'); return; }
    if (!L.expressions || !L.expressions.length) { toast('이 자료에는 출제할 표현이 없습니다'); return; }
    var btn = $('#aiQuizBtn');
    btn.disabled = true; var old = btn.textContent; btn.textContent = 'AI가 문제를 만드는 중…';
    var prompt = '다음 영어 학습 자료로 한국인 학습자를 위한 퀴즈 5개를 만드세요. JSON만 출력하세요.\n' +
      '형식: {"items":[{"type":"blank|compose|nuance","en":"자료의 실제 영어 문장","ko":"한국어 뜻",' +
      '"question":"문제 지시문(한국어)","body":"문제 본문","answer":"정답","options":["보기1","보기2","보기3","보기4"],' +
      '"blank":"빈칸 단어(blank일 때)","explain":"해설"}]}\n' +
      '조건: blank는 문장에 실제로 있는 단어를 ____로 바꾼 문장을 body에, answer에는 그 단어. compose는 ko를 body에, en을 answer에. ' +
      'nuance는 en을 body에, 옳은 뉘앙스 설명을 answer에, 그럴듯한 오답 3개를 options에(정답 포함 4개, 순서 무작위). explain은 한국어 2문장.\n\n' +
      '자료:\n' + lessonContext(L).slice(0, 3500);
    callGemini([{ role: 'user', parts: [{ text: prompt }] }], { json: true, temperature: 0.7, maxTokens: 3000 })
      .then(function (r) {
        var obj = parseJSONLoose(r.text);
        var raw = (obj.items || []).slice(0, 6);
        var items = raw.map(function (x, i) {
          var type = ['blank', 'compose', 'nuance'].indexOf(x.type) >= 0 ? x.type : 'blank';
          var en = String(x.en || '').trim();
          var answer = String(x.answer || '').trim();
          if (!en || !answer) return null;
          var base = {
            type: type, lessonId: L.id, lessonTitle: L.title, exprId: 'ai' + i,
            en: en, ko: String(x.ko || ''), nuance: '', grammar: '',
            blank: String(x.blank || answer), explain: String(x.explain || ''),
            prompt: String(x.question || (type === 'blank' ? '빈칸을 채우세요' : type === 'compose' ? '영어로 쓰세요' : '뉘앙스를 고르세요')),
            body: type === 'compose' ? String(x.ko || x.body || '') : String(x.body || en),
            hint: type === 'blank' ? '첫 글자 "' + answer.charAt(0) + '" · ' + answer.length + '글자' : '',
            answer: answer, full: en
          };
          if (type === 'blank') {
            var b = String(x.blank || answer);
            base.body = String(x.body || en);
            if (base.body.indexOf('____') < 0) base.body = en.replace(new RegExp(escRe(b), 'i'), '____');
            base.answer = b;
          }
          if (type === 'nuance') {
            var opts = Array.isArray(x.options) ? x.options.map(String) : [];
            if (opts.indexOf(answer) < 0) opts.unshift(answer);
            base.options = opts.slice(0, 4);
            base.hint = String(x.ko || '');
            base.body = en;
          }
          return base;
        }).filter(Boolean);
        if (!items.length) throw new Error('AI가 문제를 만들지 못했습니다');
        btn.disabled = false; btn.textContent = old;
        startQuiz({ source: quizCfg.source, items: items });
        toast('AI가 만든 ' + items.length + '문제입니다');
      })
      .catch(function (err) {
        btn.disabled = false; btn.textContent = old;
        toast('AI 출제 실패 · ' + esc(err.message || '다시 시도해 주세요'), 4200);
      });
  }

  /* ---------------- boot ---------------- */
  function renderAll() {
    renderTutor();
    renderQuizHome();
    renderNotebook();
    renderHeader();
  }
  function boot() {
    state = loadState();
    bindEvents();
    renderAll();
    // 첫 방문 안내
    if (!state.history.length && !state.apiKey) {
      setTimeout(function () {
        if ($('#screen-lesson').classList.contains('hidden') && $('#screen-quizrun').classList.contains('hidden')) {
          toast('내장 레슨 3종으로 <b>바로 시작</b>할 수 있어요');
        }
      }, 700);
    }
  }

  window.DT = {
    quizRun: function () { return quizRun; },
    state: function () { return state; },
    openLesson: openLesson,
    startQuiz: startQuiz,
    switchTab: switchTab,
    setNbPanel: setNbPanel,
    buildLocalLesson: buildLocalLesson,
    makeItems: makeItems,
    poolFor: poolFor,
    aiBuildLesson: aiBuildLesson
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
