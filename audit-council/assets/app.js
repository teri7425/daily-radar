/* Audit Council — 내부감사 멀티에이전트팀 (5인 + 감사팀장)
   구조: 의뢰 → 쟁점 정리 → (1R 5인 검토) → (2R 상호 반박) → 팀장 결정 → 산출물 5종 → 결정·보관함 */
(function () {
  'use strict';

  var PRESETS = window.AC_PRESETS || [];
  var MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];
  var K_KEY = 'audc.key.v1', K_LOG = 'audc.log.v1', K_SET = 'audc.set.v1';
  // daily-radar 앱들이 실제로 쓰는 키 자리 — 저장 시 함께 기록하고, 없으면 여기서 불러온다.
  var SHARED_KEYS = ['ta.key.v1', 'appc.key.v1', 'ta_gemini_key', 'appc.key'];

  var AGENTS = [
    { id: 'law', name: '법규·준법 감시자', sub: '금감원 가이드라인·여전법·내부통제 대조', ico: '§',
      ask: '금감원 가이드라인, 여신전문금융업법, 사내 내부통제 기준과 하나씩 대조해 요건 충족 여부를 본다. 어떤 기준의 어떤 요건이 걸리는지 이름을 대고, 조항 번호가 불확실하면 "조항 확인 필요"라고 쓴다. 위반 소지의 경중을 리스크 등급으로 매긴다.' },
    { id: 'ops', name: '현업 프로세스 검토자', sub: '병목·우회 절차·현장 작동 여부', ico: '◈',
      ask: '실무에서 실제로 어떻게 돌아가는지 본다. 병목, 결재선 밖 처리, 승인 없는 진행, 담당자 변경 시 인수인계 공백을 찾는다. 문서와 현장이 다른 지점을 구체적으로 댄다.' },
    { id: 'data', name: '데이터·증적 추적관', sub: '전산 로그·원장 대사·샘플링 포인트', ico: '▦',
      ask: '증적을 어디서 뽑을지 정한다. 전산 로그, 원장 대사, 샘플링 추출 포인트, 시스템 간 연결 키를 구체적으로 지목한다. 증적이 없거나 보존 기간이 짧으면 그 자체를 지적으로 쓴다.' },
    { id: 'devil', name: '반론·취약점 감사관', sub: '형식적 승인·사각지대·누락 리스크', ico: '⚔',
      ask: '다른 위원이 놓친 사각지대를 찌른다. 형식적 승인, 승인 후 확인 부재, 권한 쏠림, 반려 후 재상신, 예외의 예외를 찾는다. 근거 없이 반대하지 말고 자료에서 읽히는 구멍을 댄다.' },
    { id: 'fin', name: '재무·손실영향 판단자', sub: '제재·손실 노출 대비 통제 비용효율', ico: '₩',
      ask: '제재·손실 노출액과 통제 비용을 비교한다. 추정치는 계산 근거를 밝히고, 산정이 불가능하면 "산정 불가"라고 쓴다. 전수 점검과 표본 점검의 공수를 비교해 비용효율 관점의 결론을 낸다.' }
  ];

  var TOPICS = [
    '여신금융사 제3자 IT 위탁 및 클라우드 점검',
    '비대면 대출 예외승인 내부통제 점검',
    '자동차금융 중도금·선수금 처리 적정성',
    '카드 가맹점 심사와 부당가맹점 관리',
    '상품 설명의무(설명서 교부) 준수 실태'
  ];

  var STEPS = ['쟁점', '1R', '2R', '팀장', '산출물', '결정'];

  var S = { key: '', deep: false, log: [], lastTest: {}, cur: null, running: false, abort: false, tab: 'brief' };

  /* ---------------- utils ---------------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function nowText() {
    var d = new Date();
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2300);
  }
  function copyText(text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  }

  /* ---------------- storage ---------------- */
  function pickKey(v) {
    if (!v) return '';
    var s = String(v).trim();
    if (s.charAt(0) === '{') {
      try { var j = JSON.parse(s); return String((j && j.key) || '').trim(); } catch (e) { return ''; }
    }
    return s;
  }
  function importSharedKey() {
    for (var i = 0; i < SHARED_KEYS.length; i++) {
      var v = '';
      try { v = localStorage.getItem(SHARED_KEYS[i]) || ''; } catch (e) { v = ''; }
      var k = pickKey(v);
      if (k && k.length >= 20 && k.indexOf('AIza') === 0) return k;
    }
    // native-note 처럼 JSON 설정에 담아 둔 경우
    try {
      var cfg = JSON.parse(localStorage.getItem('nn.ai.v1') || 'null');
      if (cfg && cfg.engine === 'gemini' && cfg.key) return String(cfg.key);
    } catch (e) {}
    return '';
  }
  function loadStore() {
    try {
      var k = localStorage.getItem(K_KEY);
      if (k) S.key = k;
      else {
        var shared = importSharedKey();
        if (shared) { S.key = shared; localStorage.setItem(K_KEY, shared); }
      }
      var st = JSON.parse(localStorage.getItem(K_SET) || '{}');
      S.deep = !!st.deep;
      var lg = JSON.parse(localStorage.getItem(K_LOG) || '[]');
      S.log = Array.isArray(lg) ? lg : [];
    } catch (e) { S.log = []; }
  }
  function saveKey() {
    try {
      if (S.key) {
        localStorage.setItem(K_KEY, S.key);
        // 공용 키 자리에도 함께 저장 — 다른 daily-radar 앱이 같은 키를 쓴다.
        SHARED_KEYS.slice(0, 2).forEach(function (k) {
          try { localStorage.setItem(k, S.key); } catch (e) {}
        });
      } else {
        localStorage.removeItem(K_KEY);
      }
    } catch (e) {}
  }
  function saveSet() {
    try { localStorage.setItem(K_SET, JSON.stringify({ deep: S.deep })); } catch (e) {}
  }
  function saveLog() {
    try { localStorage.setItem(K_LOG, JSON.stringify(S.log.slice(0, 40))); } catch (e) {}
  }

  /* ---------------- tabs ---------------- */
  function showTab(name) {
    S.tab = name;
    ['brief', 'audit', 'shelf', 'set'].forEach(function (t) {
      var sc = $('scr-' + t);
      if (sc) sc.classList.toggle('on', t === name);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === name);
    });
    if (name === 'shelf') renderShelf();
    if (name === 'set') renderSettings();
    window.scrollTo(0, 0);
  }

  /* ---------------- brief ---------------- */
  function renderTopicChips() {
    var box = $('topicChips');
    box.innerHTML = '';
    TOPICS.forEach(function (t) {
      var b = el('button', 'chip', t);
      b.type = 'button';
      b.addEventListener('click', function () {
        $('topic').value = t;
        Array.prototype.forEach.call(box.children, function (c) { c.classList.remove('on'); });
        b.classList.add('on');
        updateCounts();
      });
      box.appendChild(b);
    });
  }
  function updateCounts() {
    var v = $('topic').value || '';
    $('topicCnt').textContent = v.length + '/300';
    Array.prototype.forEach.call($('topicChips').children, function (c) {
      c.classList.toggle('on', c.textContent === v);
    });
    $('srcCnt').textContent = ($('source').value || '').length + '/6000';
  }
  function renderPresets() {
    var box = $('presetList');
    box.innerHTML = '';
    PRESETS.forEach(function (p) {
      var b = el('button', 'preset');
      b.type = 'button';
      var head = el('div', 'pt');
      head.appendChild(el('em', null, '사전 감사'));
      head.appendChild(el('i', null, p.tag + ' · ' + (p.deep ? '2라운드' : '1라운드')));
      b.appendChild(head);
      b.appendChild(el('b', null, p.topic));
      b.appendChild(el('span', null, '권고: ' + p.mgr.rec.title));
      b.addEventListener('click', function () { openPreset(p); });
      box.appendChild(b);
    });
  }

  /* ---------------- progress ---------------- */
  function setProgress(step, msg, pct) {
    $('pmsg').textContent = msg;
    var P = Math.max(0, Math.min(100, pct));
    $('pbar').style.width = P + '%';
    for (var i = 0; i < 6; i++) {
      var n = $('st' + (i + 1));
      if (!n) continue;
      n.classList.remove('on', 'done');
      if (i < step) n.classList.add('done');
      if (i === step) n.classList.add('on');
      var fill = n.querySelector('.rline i');
      if (fill) fill.style.width = (i < step ? 100 : i === step ? Math.max(8, Math.min(100, P)) : 0) + '%';
    }
  }
  function stepMsg(step) { return STEPS[step] || ''; }

  /* ---------------- render: scope / agents ---------------- */
  function renderScope() {
    var sc = S.cur && S.cur.scope;
    if (!sc) { $('scopeCard').classList.add('hidden'); return; }
    $('scopeCard').classList.remove('hidden');
    $('scopeIssue').textContent = sc.issue || '';
    var ol = $('scopePoints');
    ol.innerHTML = '';
    (sc.points || []).forEach(function (p) { ol.appendChild(el('li', null, p)); });
    $('scopeNote').textContent = sc.note || '';
  }
  function badgeOf(a) {
    if (!a.stance) return '<span class="abadge pend">검토 대기</span>';
    var cls = a.stance === '강화' ? 'new' : a.stance === '유지' ? 'mod' : 'hold';
    return '<span class="abadge ' + cls + '">' + esc(a.stance) + '</span>';
  }
  function riskClass(g) { return g === '상' ? 'hi' : g === '중' ? 'mid' : 'lo'; }
  function renderAgents() {
    var box = $('agentList');
    box.innerHTML = '';
    var list = (S.cur && S.cur.agents) || [];
    list.forEach(function (a) {
      var card = el('div', 'acard' + (a.stance ? ' done' : ' wait'));
      card.id = 'ag-' + a.id;
      var head = el('div', 'ahead');
      head.appendChild(el('div', 'aico', a.ico));
      var nm = el('div', 'aname');
      nm.appendChild(el('b', null, a.name));
      nm.appendChild(el('span', null, a.sub));
      head.appendChild(nm);
      var bw = el('div');
      bw.innerHTML = badgeOf(a);
      head.appendChild(bw.firstChild);
      card.appendChild(head);

      if (a.headline) card.appendChild(el('p', 'aheadline', a.headline));
      if (a.points && a.points.length) {
        var ul = el('ul', 'apts');
        a.points.forEach(function (p) { ul.appendChild(el('li', null, p)); });
        card.appendChild(ul);
      }
      if (a.rebut) {
        var r = el('div', 'arebut');
        r.innerHTML = '<b>' + (a.changed ? '2R 입장 수정' : '2R 반박') + '</b> ' + esc(a.rebut);
        card.appendChild(r);
      }
      if (a.stance) {
        var sc = el('div', 'ascore');
        for (var i = 1; i <= 5; i++) sc.appendChild(el('i', i <= (a.priority || 0) ? 'on' : ''));
        sc.appendChild(el('span', null, '우선순위 ' + (a.priority || '-') + '/5'));
        if (a.risk) {
          var rc = el('span', 'rchip ' + riskClass(a.risk), '리스크 ' + a.risk);
          sc.appendChild(rc);
        }
        card.appendChild(sc);
      }
      box.appendChild(card);
    });
  }
  function showAuditShell() {
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbTopic').textContent = S.cur ? S.cur.topic : '아직 감사 회의가 없습니다';
    var meta = '';
    if (S.cur) {
      meta = S.cur.at + ' · ' + (S.cur.deep ? '2라운드 심화' : '1라운드') + (S.cur.preset ? ' · 사전 감사' : '') + (S.cur.cond ? ' · 조건 재토론' : '');
    }
    $('dbMeta').textContent = meta;
  }
  function renderCond() {
    if (S.cur && S.cur.cond) {
      $('condTag').classList.remove('hidden');
      $('condTag').textContent = '추가 조건: ' + S.cur.cond;
    } else {
      $('condTag').classList.add('hidden');
      $('condTag').textContent = '';
    }
  }

  /* ---------------- Gemini ---------------- */
  function fetchOnce(model, key, prompt, cfg) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
    var body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: Object.assign({ temperature: 0.4, maxOutputTokens: 1400, topP: 0.9 }, cfg || {})
    };
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 90000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal })
      .then(function (res) {
        return res.text().then(function (txt) {
          if (!res.ok) {
            var err = new Error('HTTP ' + res.status);
            err.status = res.status; err.body = txt.slice(0, 300);
            throw err;
          }
          var j;
          try { j = JSON.parse(txt); } catch (e) { throw new Error('응답 파싱 실패'); }
          var cand = (j.candidates || [])[0];
          var parts = (cand && cand.content && cand.content.parts) || [];
          var out = parts.map(function (p) { return p.text || ''; }).join('').trim();
          if (!out) { var e2 = new Error('빈 응답'); e2.status = 200; throw e2; }
          return out;
        });
      })
      .finally(function () { clearTimeout(timer); });
  }
  function callModels(prompt, cfg) {
    var key = S.key;
    if (!key) return Promise.reject(Object.assign(new Error('NO_KEY'), { code: 'NO_KEY' }));
    var tried = [];
    function attempt(i) {
      if (i >= MODELS.length) { var e = new Error('ALL_FAILED'); e.tried = tried; return Promise.reject(e); }
      var m = MODELS[i];
      return fetchOnce(m, key, prompt, cfg).then(function (text) {
        tried.push({ model: m, ok: true });
        S.lastTest[m] = { ok: true };
        return { text: text, model: m, tried: tried };
      }).catch(function (err) {
        tried.push({ model: m, ok: false, status: err.status || 0, msg: (err.body || err.message || '').slice(0, 100) });
        S.lastTest[m] = { ok: false, status: err.status || 0, msg: err.message };
        var fatal = err.status === 400 || err.status === 403;
        if (fatal || err.name === 'AbortError') {
          var e2 = new Error(fatal ? 'KEY_OR_REQUEST' : 'TIMEOUT');
          e2.tried = tried; e2.status = err.status;
          return Promise.reject(e2);
        }
        return attempt(i + 1);
      });
    }
    return attempt(0);
  }
  function parseJsonLoose(txt) {
    if (!txt) throw new Error('빈 응답');
    var s = String(txt).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    try { return JSON.parse(s); } catch (e) {}
    var i = s.indexOf('{'), j = s.lastIndexOf('}');
    if (i >= 0 && j > i) { try { return JSON.parse(s.slice(i, j + 1)); } catch (e2) {} }
    throw new Error('JSON 파싱 실패');
  }
  function askJson(prompt, schema, cfg) {
    var base = Object.assign({ temperature: 0.35, maxOutputTokens: 1200 }, cfg || {});
    var withSchema = Object.assign({}, base, { responseMimeType: 'application/json', responseSchema: schema });
    return callModels(prompt, withSchema).then(function (r) {
      try { return { json: parseJsonLoose(r.text), model: r.model }; }
      catch (e) {
        return callModels(prompt, base).then(function (r2) {
          return { json: parseJsonLoose(r2.text), model: r2.model };
        });
      }
    }, function (err) {
      if (err && (err.code === 'KEY_OR_REQUEST' || err.status === 400)) {
        return callModels(prompt, base).then(function (r2) { return { json: parseJsonLoose(r2.text), model: r2.model }; });
      }
      throw err;
    });
  }

  /* ---------------- prompts ---------------- */
  function baseRules() {
    return [
      '너는 한국어로 쓰는 내부감사 검토팀의 일원이다. 읽는 사람은 금융·여신전문금융회사 감사 실무자다.',
      '환경: 390px 모바일 정적 페이지, 브라우저에서 Gemini를 직접 호출한다. 출력은 지정된 JSON만 쓴다.',
      '원칙:',
      '1) 확인되지 않은 규정 조항 번호·통계 수치를 지어내지 말고 "확인 필요"라고 쓴다.',
      '2) 회사명·개인 실명·계좌번호 같은 식별정보는 쓰지 않는다.',
      '3) 문장은 짧게. 배열 항목은 각 45자 이내로 쓴다.',
      '4) 이 결과는 감사 착수 전 검토용 초안이며 법률 자문이 아니다.',
      '5) 붙여넣은 자료가 있으면 그 내용을 우선 근거로 쓰고, 자료에 없는 내용은 추정임을 밝힌다.'
    ].join('\n');
  }
  function sourceBlock() {
    var src = (S.cur && S.cur.source) ? String(S.cur.source).trim() : '';
    if (!src) return '[붙여넣은 자료] 없음 — 일반적인 금융·여전업 관행을 기준으로 판단하되, 확인이 필요한 부분은 "확인 필요"로 표시한다.';
    return '[붙여넣은 자료]\n' + src.slice(0, 4000);
  }
  function scopeBlock() {
    var sc = S.cur && S.cur.scope;
    if (!sc) return '';
    return '[감사 쟁점]\n' + (sc.points || []).map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n');
  }
  function scopePrompt(topic) {
    return [
      baseRules(), '',
      '[감사 주제]', topic, '',
      sourceBlock(), '',
      '[요구] 감사 착수 전 검토 범위를 정리한다.',
      '- issue: 무엇이 걱정되는 상태인지 1문장(60자 이내)',
      '- points: 확인해야 할 쟁점 3~5개. 각 45자 이내, "~인지" 형태',
      '- note: 검토 자료와 추가로 받아야 할 자료를 1문장(80자 이내)',
      '', '[출력] JSON만.',
      '{"issue":"","points":["",""],"note":""}'
    ].join('\n');
  }
  var SCOPE_SCHEMA = {
    type: 'object',
    properties: {
      issue: { type: 'string' },
      points: { type: 'array', items: { type: 'string' } },
      note: { type: 'string' }
    },
    required: ['issue', 'points', 'note']
  };
  function agentPrompt(def, topic) {
    return [
      baseRules(), '',
      '[감사 주제]', topic, '',
      sourceBlock(), '',
      scopeBlock(), '',
      '[너의 역할] ' + def.name + ' — ' + def.sub,
      def.ask, '',
      '[출력] 아래 JSON만. 다른 말은 쓰지 않는다.',
      '{"stance":"강화|유지|보류","risk":"상|중|하","headline":"30자 이내 한 줄 결론","points":["45자 이내 근거","45자 이내 근거","45자 이내 근거"],"priority":1}',
      'stance는 이 쟁점에 대한 네 결론(강화=통제 강화 필요, 유지=현행으로 충분, 보류=추가 확인 후 판단). risk는 이 영역의 리스크 등급. priority는 감사 우선순위 1~5 정수(5=가장 시급).'
    ].join('\n');
  }
  var AGENT_SCHEMA = {
    type: 'object',
    properties: {
      stance: { type: 'string', enum: ['강화', '유지', '보류'] },
      risk: { type: 'string', enum: ['상', '중', '하'] },
      headline: { type: 'string' },
      points: { type: 'array', items: { type: 'string' } },
      priority: { type: 'integer' }
    },
    required: ['stance', 'risk', 'headline', 'points', 'priority']
  };
  function rebutPrompt(def, topic, agents) {
    var others = agents.filter(function (x) { return x.id !== def.id; }).map(function (x) {
      return '- ' + x.name + ' [' + x.stance + ' · 리스크 ' + x.risk + '] ' + x.headline + ' / ' + (x.points || []).join(' ');
    }).join('\n');
    return [
      baseRules(), '',
      '[감사 주제]', topic, '',
      sourceBlock(), '',
      scopeBlock(), '',
      '[1라운드 다른 위원의 주장]', others, '',
      '[너의 1라운드 주장] ' + def.stance + ' · 리스크 ' + def.risk + ' — ' + def.headline + ' / ' + (def.points || []).join(' '), '',
      '[요구] 다른 위원 주장 중 가장 약한 지점 하나를 골라 반박하거나, 반박할 것이 없으면 그 이유를 쓴다. 그 뒤 자기 입장과 리스크 등급을 유지할지 수정할지 정한다. 같은 말을 반복하지 않는다.',
      '너의 역할: ' + def.name + ' — ' + def.ask, '',
      '[출력] JSON만.',
      '{"position":"유지|수정","stance":"강화|유지|보류","risk":"상|중|하","rebut":"80자 이내"}'
    ].join('\n');
  }
  var REBUT_SCHEMA = {
    type: 'object',
    properties: {
      position: { type: 'string', enum: ['유지', '수정'] },
      stance: { type: 'string', enum: ['강화', '유지', '보류'] },
      risk: { type: 'string', enum: ['상', '중', '하'] },
      rebut: { type: 'string' }
    },
    required: ['position', 'stance', 'risk', 'rebut']
  };
  function agentsBlock() {
    return (S.cur.agents || []).map(function (a) {
      return '### ' + a.name + ' [' + a.stance + ' · 리스크 ' + a.risk + '] 우선순위 ' + (a.priority || 3) + '/5\n' +
        a.headline + '\n' + (a.points || []).map(function (p) { return '- ' + p; }).join('\n') +
        (a.rebut ? '\n(2R ' + (a.changed ? '입장 수정' : '반박') + ') ' + a.rebut : '');
    }).join('\n\n');
  }
  function condBlock() {
    return S.cur && S.cur.cond ? '\n[추가 조건] ' + S.cur.cond + '\n이 조건을 반영해 범위·시기·비용을 다시 판단한다.' : '';
  }
  function managerPrompt(topic) {
    return [
      baseRules(), '',
      '[감사 주제]', topic, '',
      sourceBlock(), '',
      scopeBlock(), '',
      '[위원회 검토 전문]', agentsBlock(), condBlock(), '',
      '[요구] 너는 감사팀장이다. 위 검토를 종합해 의사결정을 정리한다.',
      '- summary: 3~4문장. 무엇으로 모였고 무엇이 쟁점이었는지.',
      '- reasoning: 결정 근거 3개(각 45자 이내).',
      '- recommendation: 최종 권고안 1개. title(25자 이내), kind(즉시 점검|정기 점검 반영|모니터링), effect(기대 효과 1문장), scope(점검 범위·표본·공수 1문장), cost(투입 인력·비용 1문장), residual(남는 리스크 1문장).',
      '- alternatives: 대안 2개. 각각 같은 형식. 하나는 범위를 줄인 안, 하나는 범위를 넓힌 안이 좋다.',
      '- confidence: 1~5 정수. next: 다음에 확인할 것 1문장.',
      '수치와 기간은 위 검토에 나온 것을 쓰고, 없으면 추정임을 밝힌다.',
      '', '[출력] JSON만.'
    ].join('\n');
  }
  var OPT_PROPS = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      kind: { type: 'string', enum: ['즉시 점검', '정기 점검 반영', '모니터링'] },
      effect: { type: 'string' }, scope: { type: 'string' }, cost: { type: 'string' }, residual: { type: 'string' }
    },
    required: ['title', 'kind', 'effect', 'scope', 'cost', 'residual']
  };
  var MGR_SCHEMA = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      reasoning: { type: 'array', items: { type: 'string' } },
      recommendation: OPT_PROPS,
      alternatives: { type: 'array', items: OPT_PROPS },
      confidence: { type: 'integer' },
      next: { type: 'string' }
    },
    required: ['summary', 'reasoning', 'recommendation', 'alternatives', 'confidence', 'next']
  };
  function delivPrompt(topic) {
    var m = S.cur.mgr || {};
    return [
      baseRules(), '',
      '[감사 주제]', topic, '',
      sourceBlock(), '',
      scopeBlock(), '',
      '[위원회 검토 전문]', agentsBlock(), '',
      '[팀장 결정] ' + (m.rec ? m.rec.title + ' / ' + m.rec.scope : ''), condBlock(), '',
      '[요구] 감사 현장에서 바로 쓰는 실무 산출물 5종을 쓴다.',
      '- findings: 핵심 감사 착안점 3~5개. title(20자 이내), detail(2문장), basis(근거 규정·자료)',
      '- risks: 예상 리스크 3~5개. title(20자 이내), grade(상|중|하), likelihood(높음|중간|낮음), impact(영향 1문장), detail(1문장)',
      '- evidence: 예상 증적자료 5~8개. item(자료명), source(시스템·보관 부서), why(무엇을 확인하는지)',
      '- questions: 피감부서 질의서 4~6개. q(질의 문장), ask(요청 자료), why(확인 목적)',
      '- report: 예상 감사보고서 요약 초안. purpose(목적), scope(범위), summary(결과 요약 2문장), issues(3개: t=지적 제목, d=내용 1문장), action(개선 권고), opinion(종합 의견)',
      '조항 번호·통계는 확인된 것만 쓰고 불확실하면 "확인 필요"라고 쓴다.',
      '', '[출력] JSON만.'
    ].join('\n');
  }
  var DELIV_SCHEMA = {
    type: 'object',
    properties: {
      findings: {
        type: 'array', items: {
          type: 'object', properties: { title: { type: 'string' }, detail: { type: 'string' }, basis: { type: 'string' } },
          required: ['title', 'detail', 'basis']
        }
      },
      risks: {
        type: 'array', items: {
          type: 'object', properties: {
            title: { type: 'string' }, grade: { type: 'string', enum: ['상', '중', '하'] },
            likelihood: { type: 'string', enum: ['높음', '중간', '낮음'] }, impact: { type: 'string' }, detail: { type: 'string' }
          }, required: ['title', 'grade', 'likelihood', 'impact', 'detail']
        }
      },
      evidence: {
        type: 'array', items: {
          type: 'object', properties: { item: { type: 'string' }, source: { type: 'string' }, why: { type: 'string' } },
          required: ['item', 'source', 'why']
        }
      },
      questions: {
        type: 'array', items: {
          type: 'object', properties: { q: { type: 'string' }, ask: { type: 'string' }, why: { type: 'string' } },
          required: ['q', 'ask', 'why']
        }
      },
      report: {
        type: 'object',
        properties: {
          purpose: { type: 'string' }, scope: { type: 'string' }, summary: { type: 'string' },
          issues: {
            type: 'array', items: {
              type: 'object', properties: { t: { type: 'string' }, d: { type: 'string' } }, required: ['t', 'd']
            }
          },
          action: { type: 'string' }, opinion: { type: 'string' }
        },
        required: ['purpose', 'scope', 'summary', 'issues', 'action', 'opinion']
      }
    },
    required: ['findings', 'risks', 'evidence', 'questions', 'report']
  };

  /* ---------------- normalize ---------------- */
  function normStance(v) {
    var s = String(v || '').replace(/\s/g, '');
    if (s.indexOf('보류') >= 0) return '보류';
    if (s.indexOf('유지') >= 0) return '유지';
    return '강화';
  }
  function normGrade(v) {
    var s = String(v || '').replace(/\s/g, '');
    if (s.indexOf('상') >= 0) return '상';
    if (s.indexOf('하') >= 0) return '하';
    return '중';
  }
  function normScope(j) {
    j = j || {};
    return {
      issue: String(j.issue || '').trim(),
      points: (Array.isArray(j.points) ? j.points : []).slice(0, 5).map(function (p) { return String(p).trim(); }).filter(Boolean),
      note: String(j.note || '').trim()
    };
  }
  function normAgent(j) {
    j = j || {};
    var pts = Array.isArray(j.points) ? j.points : [];
    return {
      stance: normStance(j.stance),
      risk: normGrade(j.risk),
      headline: String(j.headline || '').trim(),
      points: pts.slice(0, 4).map(function (p) { return String(p).trim(); }).filter(Boolean),
      priority: Math.max(1, Math.min(5, parseInt(j.priority, 10) || 3))
    };
  }
  function normOpt(o, fallbackKind) {
    o = o || {};
    var raw = String(o.kind || '');
    var kind = raw.indexOf('정기') >= 0 ? '정기 점검 반영' : raw.indexOf('모니터') >= 0 ? '모니터링' : raw.indexOf('즉시') >= 0 ? '즉시 점검' : (fallbackKind || '즉시 점검');
    return {
      title: String(o.title || '제목 없음').trim(),
      kind: kind,
      effect: String(o.effect || '').trim(),
      scope: String(o.scope || '').trim(),
      cost: String(o.cost || '').trim(),
      residual: String(o.residual || '').trim()
    };
  }
  function normMgr(j) {
    j = j || {};
    var alts = Array.isArray(j.alternatives) ? j.alternatives.slice(0, 2) : [];
    while (alts.length < 2) alts.push({});
    return {
      summary: String(j.summary || '').trim(),
      reasoning: (Array.isArray(j.reasoning) ? j.reasoning : []).slice(0, 4).map(function (r) { return String(r).trim(); }).filter(Boolean),
      rec: normOpt(j.recommendation, '즉시 점검'),
      alts: [normOpt(alts[0], '정기 점검 반영'), normOpt(alts[1], '모니터링')],
      confidence: Math.max(1, Math.min(5, parseInt(j.confidence, 10) || 3)),
      next: String(j.next || '').trim()
    };
  }
  function normDeliv(j) {
    j = j || {};
    function arr(x) { return Array.isArray(x) ? x : []; }
    var r = j.report || {};
    return {
      findings: arr(j.findings).slice(0, 6).map(function (f) {
        return { title: String(f.title || '').trim(), detail: String(f.detail || '').trim(), basis: String(f.basis || '').trim() };
      }),
      risks: arr(j.risks).slice(0, 6).map(function (r2) {
        return {
          title: String(r2.title || '').trim(), grade: normGrade(r2.grade),
          likelihood: String(r2.likelihood || '중간').trim(), impact: String(r2.impact || '').trim(), detail: String(r2.detail || '').trim()
        };
      }),
      evidence: arr(j.evidence).slice(0, 10).map(function (e) {
        return { item: String(e.item || '').trim(), source: String(e.source || '').trim(), why: String(e.why || '').trim() };
      }),
      questions: arr(j.questions).slice(0, 8).map(function (q) {
        return { q: String(q.q || '').trim(), ask: String(q.ask || '').trim(), why: String(q.why || '').trim() };
      }),
      report: {
        purpose: String(r.purpose || '').trim(), scope: String(r.scope || '').trim(), summary: String(r.summary || '').trim(),
        issues: arr(r.issues).slice(0, 5).map(function (i) { return { t: String(i.t || '').trim(), d: String(i.d || '').trim() }; }),
        action: String(r.action || '').trim(), opinion: String(r.opinion || '').trim()
      }
    };
  }

  /* ---------------- run ---------------- */
  function startAudit() {
    var topic = ($('topic').value || '').trim();
    if (topic.length < 4) { toast('감사 주제를 한 줄 이상 적어 주세요'); $('topic').focus(); return; }
    if (!S.key) {
      toast('Gemini API 키를 먼저 저장해 주세요');
      showTab('set');
      $('keyInput').focus();
      return;
    }
    runAudit(topic, ($('source').value || ''), S.deep, null);
  }

  function resetDebateShell() {
    ['mgrCard', 'delivWrap', 'decBar', 'condCard', 'doneCard', 'auditActs', 'dbErr', 'scopeCard', 'condTag'].forEach(function (id) { $(id).classList.add('hidden'); });
    $('dbErr').innerHTML = '';
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) { b.classList.remove('picked'); });
    $('reqText').value = '';
  }

  function runAudit(topic, source, deep, preset) {
    if (S.running) { toast('이미 검토가 진행 중입니다'); return; }
    S.running = true; S.abort = false;
    S.cur = {
      topic: topic, source: source || '', deep: !!deep, preset: !!preset, at: nowText(), model: '',
      scope: null, cond: '',
      agents: AGENTS.map(function (a) {
        return { id: a.id, name: a.name, sub: a.sub, ico: a.ico, stance: '', risk: '', headline: '', points: [], priority: 0, rebut: '', changed: false, position: '' };
      }),
      mgr: null, deliv: null, decided: ''
    };
    resetDebateShell();
    showTab('audit');
    showAuditShell();
    renderScope();
    renderCond();
    renderAgents();
    var total = 1 + 5 * (deep ? 2 : 1) + 2;
    var done = 0;
    function prog() { done++; return Math.round(done / total * 100); }
    setProgress(0, '쟁점 · 감사 주제와 자료에서 확인할 쟁점을 정리합니다…', 3);

    var seq = askJson(scopePrompt(topic), SCOPE_SCHEMA, { temperature: 0.3, maxOutputTokens: 700 }).then(function (r) {
      S.cur.scope = normScope(r.json);
      if (r.model) S.cur.model = r.model;
      renderScope();
      setProgress(1, '1R · 다섯 위원이 각자 검토합니다…', prog());
    });

    AGENTS.forEach(function (def, idx) {
      seq = seq.then(function () {
        if (S.abort) throw new Error('ABORT');
        setProgress(1, '1R · ' + def.name + ' 검토 중… (' + (idx + 1) + '/5)', Math.round(done / total * 100));
        return askJson(agentPrompt(def, topic), AGENT_SCHEMA, { temperature: 0.45, maxOutputTokens: 800 })
          .then(function (r) {
            Object.assign(S.cur.agents[idx], normAgent(r.json));
            if (r.model) S.cur.model = r.model;
            renderAgents();
            prog();
            setProgress(1, '1R · ' + def.name + ' 완료', Math.round(done / total * 100));
          });
      });
    });

    if (deep) {
      seq = seq.then(function () {
        if (S.abort) throw new Error('ABORT');
        setProgress(2, '2R · 서로의 판단에 반박합니다…', Math.round(done / total * 100));
      });
      AGENTS.forEach(function (def, idx) {
        seq = seq.then(function () {
          if (S.abort) throw new Error('ABORT');
          setProgress(2, '2R · ' + def.name + ' 반박 준비… (' + (idx + 1) + '/5)', Math.round(done / total * 100));
          return askJson(rebutPrompt(def, topic, S.cur.agents), REBUT_SCHEMA, { temperature: 0.5, maxOutputTokens: 420 })
            .then(function (r) {
              var a = S.cur.agents[idx];
              var j = r.json || {};
              a.rebut = String(j.rebut || '').trim();
              a.position = String(j.position || '유지');
              var nst = normStance(j.stance || a.stance);
              a.changed = nst !== a.stance;
              a.stance = nst;
              a.risk = normGrade(j.risk || a.risk);
              if (r.model) S.cur.model = r.model;
              renderAgents();
              prog();
              setProgress(2, '2R · ' + def.name + ' 완료', Math.round(done / total * 100));
            });
        });
      });
    } else {
      seq = seq.then(function () {
        // 1라운드만 돌 때는 2R 단계를 건너뛴 것으로 표시한다.
        var n = $('st3');
        n.classList.remove('on'); n.classList.add('done');
        var f = n.querySelector('.rline i'); if (f) f.style.width = '100%';
      });
    }

    seq = seq.then(function () {
      setProgress(3, '팀장 · 최종 권고안과 대안 2개를 정리합니다…', Math.round(done / total * 100));
      return askJson(managerPrompt(topic), MGR_SCHEMA, { temperature: 0.4, maxOutputTokens: 1800 });
    }).then(function (r) {
      if (r.model) S.cur.model = r.model;
      S.cur.mgr = normMgr(r.json);
      renderManager();
      prog();
      setProgress(4, '산출물 · 착안점·리스크·증적·질의서·보고서 초안을 작성합니다…', Math.round(done / total * 100));
      return askJson(delivPrompt(topic), DELIV_SCHEMA, { temperature: 0.4, maxOutputTokens: 3000 });
    }).then(function (r) {
      if (r.model) S.cur.model = r.model;
      S.cur.deliv = normDeliv(r.json);
      renderDeliv();
      prog();
      setProgress(5, '결정 · 권고안을 채택하거나 대안을 고르세요', 100);
      S.running = false;
      $('decBar').classList.remove('hidden');
      $('condCard').classList.remove('hidden');
      $('auditActs').classList.remove('hidden');
      $('dbMeta').textContent = S.cur.at + ' · ' + (S.cur.deep ? '2라운드 심화' : '1라운드') + (S.cur.model ? ' · ' + S.cur.model : '');
    }).catch(function (err) {
      S.running = false;
      showError(err);
    });
  }

  /* ---------------- 조건 재토론 (팀장·산출물만 다시) ---------------- */
  function rerunWithCondition() {
    if (!S.cur || !S.cur.mgr) { toast('먼저 검토가 끝나야 합니다'); return; }
    if (S.running) { toast('이미 진행 중입니다'); return; }
    var cond = ($('condInput').value || '').trim();
    if (cond.length < 4) { toast('추가 조건을 한 줄 적어 주세요'); $('condInput').focus(); return; }
    if (!S.key) { toast('조건 재토론에는 Gemini API 키가 필요합니다'); showTab('set'); return; }
    S.running = true;
    S.cur.cond = cond;
    renderCond();
    ['doneCard', 'dbErr'].forEach(function (id) { $(id).classList.add('hidden'); });
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) { b.classList.remove('picked'); });
    setProgress(3, '조건 반영 · 팀장이 다시 판단합니다…', 58);
    askJson(managerPrompt(S.cur.topic), MGR_SCHEMA, { temperature: 0.45, maxOutputTokens: 1800 }).then(function (r) {
      if (r.model) S.cur.model = r.model;
      S.cur.mgr = normMgr(r.json);
      renderManager();
      setProgress(4, '조건 반영 · 산출물 5종을 다시 씁니다…', 80);
      return askJson(delivPrompt(S.cur.topic), DELIV_SCHEMA, { temperature: 0.45, maxOutputTokens: 3000 });
    }).then(function (r) {
      if (r.model) S.cur.model = r.model;
      S.cur.deliv = normDeliv(r.json);
      renderDeliv();
      S.running = false;
      setProgress(5, '조건 반영 완료 · 다시 결정해 주세요', 100);
      $('decBar').classList.remove('hidden');
      $('condCard').classList.remove('hidden');
      $('auditActs').classList.remove('hidden');
      $('dbMeta').textContent = S.cur.at + ' · ' + (S.cur.deep ? '2라운드 심화' : '1라운드') + ' · 조건 재토론';
      toast('조건을 반영해 다시 정리했습니다');
    }).catch(function (err) {
      S.running = false;
      showError(err);
    });
  }

  function showError(err) {
    var box = $('dbErr');
    box.innerHTML = '';
    var d = el('div', 'err');
    if (err && err.message === 'ABORT') {
      d.innerHTML = '<b>검토를 중단했습니다.</b> 의뢰 화면에서 다시 시작할 수 있습니다.';
      $('pmsg').textContent = '중단됨';
    } else if (err && (err.code === 'NO_KEY' || err.message === 'NO_KEY')) {
      d.innerHTML = '<b>Gemini API 키가 없습니다.</b> 설정에서 키를 저장하거나, 의뢰 화면의 사전 감사 2건으로 흐름을 먼저 볼 수 있습니다.';
      $('pmsg').textContent = '키 필요';
    } else if (err && err.message === 'KEY_OR_REQUEST') {
      d.innerHTML = '<b>키 또는 요청이 거부되었습니다(400/403).</b> 키가 올바른지, 해당 모델 사용이 허용되는지 확인해 주세요.<br>모델: ' +
        ((err.tried || []).map(function (t) { return esc(t.model) + '(' + esc(t.status) + ')'; }).join(' · '));
      $('pmsg').textContent = '요청 거부';
    } else if (err && err.message === 'ALL_FAILED') {
      d.innerHTML = '<b>모든 모델 호출이 실패했습니다.</b><br>' +
        ((err.tried || []).map(function (t) { return esc(t.model) + ' · ' + esc(t.status || '요청 실패'); }).join('<br>')) +
        '<br>잠시 뒤 다시 시도하거나, 사전 감사를 열어 보세요.';
      $('pmsg').textContent = '호출 실패';
    } else {
      d.innerHTML = '<b>검토를 마치지 못했습니다.</b> ' + esc((err && err.message) || '알 수 없는 오류') +
        '<br>JSON 응답이 깨졌다면 같은 주제로 한 번 더 시도해 주세요.';
      $('pmsg').textContent = '일부 실패';
    }
    box.appendChild(d);
    if (S.cur && S.cur.mgr) renderManager();
    if (S.cur && S.cur.deliv) renderDeliv();
    $('auditActs').classList.remove('hidden');
  }

  /* ---------------- manager render ---------------- */
  function kindClass(kind) { return kind === '즉시 점검' ? 'new' : kind === '정기 점검 반영' ? 'mod' : 'hold'; }
  function optionCard(o, tag, cls) {
    var card = el('div', ('opt ' + cls).trim());
    var head = el('div', 'ohead');
    head.appendChild(el('div', 'otag', tag));
    head.appendChild(el('span', 'abadge ' + kindClass(o.kind), o.kind));
    card.appendChild(head);
    card.appendChild(el('p', 'otitle', o.title));
    function row(label, val) {
      if (!val) return;
      var r = el('div', 'orow');
      r.appendChild(el('em', null, label));
      r.appendChild(el('span', null, val));
      card.appendChild(r);
    }
    row('기대효과', o.effect);
    row('점검범위', o.scope);
    row('투입', o.cost);
    row('잔여리스크', o.residual);
    var pick = el('button', 'opick', '이 안으로 결정');
    pick.type = 'button';
    pick.setAttribute('data-pick', o.which);
    pick.addEventListener('click', function () { decide(o.which); });
    card.appendChild(pick);
    return card;
  }
  function renderManager() {
    if (!S.cur || !S.cur.mgr) { $('mgrCard').classList.add('hidden'); return; }
    var m = S.cur.mgr;
    $('mgrTitle').textContent = m.rec.title;
    $('mgrSum').textContent = m.summary;
    var high = (S.cur.agents || []).filter(function (a) { return a.risk === '상'; }).length;
    var pri = (S.cur.agents || []).map(function (a) { return a.priority || 0; });
    var avg = pri.length ? (pri.reduce(function (x, y) { return x + y; }, 0) / pri.length) : 0;
    var stats = $('mgrStats');
    stats.innerHTML = '';
    [[(S.cur.scope && S.cur.scope.points ? S.cur.scope.points.length : 0) + '', '감사 쟁점'],
     [high + '', '리스크 상'],
     [avg.toFixed(1), '평균 우선순위']].forEach(function (p) {
      var d = el('div', 'stat');
      d.appendChild(el('b', null, p[0]));
      d.appendChild(el('span', null, p[1]));
      stats.appendChild(d);
    });
    var ul = $('mgrReas');
    ul.innerHTML = '';
    m.reasoning.forEach(function (r, i) {
      var li = el('li');
      li.appendChild(el('em', null, String(i + 1)));
      li.appendChild(el('span', null, r));
      ul.appendChild(li);
    });
    var box = $('optList');
    box.innerHTML = '';
    box.appendChild(optionCard(Object.assign({ which: 'rec' }, m.rec), '최종 권고안', 'rec'));
    box.appendChild(optionCard(Object.assign({ which: 'alt1' }, m.alts[0]), '대안 1', ''));
    box.appendChild(optionCard(Object.assign({ which: 'alt2' }, m.alts[1]), '대안 2', ''));
    $('mgrNext').textContent = m.next ? '다음 확인: ' + m.next : '';
    $('mgrCard').classList.remove('hidden');
  }

  /* ---------------- deliverables render ---------------- */
  var DELIV_DEFS = [
    { key: 'findings', n: '①', title: '핵심 감사 착안점', desc: '무엇을 집중해서 볼 것인가' },
    { key: 'risks', n: '②', title: '예상 리스크 (등급)', desc: '발생 가능성과 영향' },
    { key: 'evidence', n: '③', title: '예상 증적자료 목록', desc: '어디서 무엇을 받을 것인가' },
    { key: 'questions', n: '④', title: '피감부서 질의서 초안', desc: '무엇을 물을 것인가' },
    { key: 'report', n: '⑤', title: '예상 감사보고서 요약 초안', desc: '결과를 어떻게 쓸 것인가' }
  ];
  function delivCount(key) {
    var d = S.cur && S.cur.deliv;
    if (!d) return '';
    if (key === 'report') return d.report && d.report.summary ? '5개 항목' : '';
    var a = d[key] || [];
    return a.length ? a.length + '건' : '';
  }
  function renderDeliv() {
    var d = S.cur && S.cur.deliv;
    if (!d) { $('delivWrap').classList.add('hidden'); return; }
    var box = $('delivList');
    box.innerHTML = '';
    DELIV_DEFS.forEach(function (def, idx) {
      var card = el('div', 'deliv');
      var head = el('button', 'dhead');
      head.type = 'button';
      head.setAttribute('aria-expanded', 'true');
      head.appendChild(el('span', 'dn', def.n));
      var dt = el('span', 'dt');
      dt.appendChild(el('b', null, def.title));
      dt.appendChild(el('span', null, def.desc));
      head.appendChild(dt);
      head.appendChild(el('span', 'ar', '⌄'));
      head.addEventListener('click', function () {
        card.classList.toggle('closed');
        head.setAttribute('aria-expanded', card.classList.contains('closed') ? 'false' : 'true');
      });
      card.appendChild(head);
      var body = el('div', 'dbody');
      if (def.key === 'findings') {
        (d.findings || []).forEach(function (f, i) {
          var it = el('div', 'fitem');
          var ft = el('div', 'ft');
          ft.appendChild(el('span', 'fn', String(i + 1)));
          ft.appendChild(el('b', null, f.title));
          it.appendChild(ft);
          it.appendChild(el('p', null, f.detail));
          if (f.basis) it.appendChild(el('p', 'meta', '근거: ' + f.basis));
          body.appendChild(it);
        });
      } else if (def.key === 'risks') {
        (d.risks || []).forEach(function (r) {
          var it = el('div', 'fitem');
          var row = el('div', 'riskrow');
          row.appendChild(el('span', 'riskgrade ' + riskClass(r.grade), r.grade));
          var col = el('div');
          col.style.flex = '1 1 auto';
          col.style.minWidth = '0';
          col.appendChild(el('b', null, r.title));
          col.appendChild(el('p', 'meta', '가능성 ' + r.likelihood + ' · 영향 ' + r.impact));
          col.appendChild(el('p', null, r.detail));
          row.appendChild(col);
          it.appendChild(row);
          body.appendChild(it);
        });
      } else if (def.key === 'evidence') {
        (d.evidence || []).forEach(function (e, i) {
          var it = el('div', 'fitem');
          var ft = el('div', 'ft');
          ft.appendChild(el('span', 'fn', String(i + 1)));
          ft.appendChild(el('b', null, e.item));
          it.appendChild(ft);
          it.appendChild(el('p', 'meta', e.source + (e.why ? ' · ' + e.why : '')));
          body.appendChild(it);
        });
      } else if (def.key === 'questions') {
        (d.questions || []).forEach(function (q, i) {
          var it = el('div', 'qitem');
          it.appendChild(el('div', 'qn', 'Q' + (i + 1)));
          it.appendChild(el('p', 'qt', q.q));
          if (q.ask) it.appendChild(el('p', 'qa', '요청: ' + q.ask));
          if (q.why) it.appendChild(el('p', 'qa', '확인 목적: ' + q.why));
          body.appendChild(it);
        });
      } else {
        var r = d.report || {};
        function sec(label, val) {
          if (!val) return;
          var s = el('div', 'repsec');
          s.appendChild(el('b', null, label));
          s.appendChild(el('p', null, val));
          body.appendChild(s);
        }
        sec('목적', r.purpose);
        sec('범위', r.scope);
        sec('결과 요약', r.summary);
        (r.issues || []).forEach(function (i2, i) {
          var s = el('div', 'repsec');
          s.appendChild(el('b', null, '지적 ' + (i + 1) + ' · ' + i2.t));
          s.appendChild(el('p', null, i2.d));
          body.appendChild(s);
        });
        sec('개선 권고', r.action);
        sec('종합 의견', r.opinion);
      }
      card.appendChild(body);
      box.appendChild(card);
    });
    $('delivWrap').classList.remove('hidden');
  }

  /* ---------------- text builders ---------------- */
  function head(topic) {
    return '[내부감사 검토 패키지] ' + topic;
  }
  function agentsText(cur) {
    var L = [];
    (cur.agents || []).forEach(function (a, i) {
      L.push((i + 1) + '. ' + a.name + ' [' + a.stance + ' · 리스크 ' + a.risk + ' · 우선순위 ' + a.priority + '/5]');
      if (a.headline) L.push('   ' + a.headline);
      (a.points || []).forEach(function (p) { L.push('   - ' + p); });
      if (a.rebut) L.push('   (2R ' + (a.changed ? '입장 수정' : '반박') + ') ' + a.rebut);
    });
    return L.join('\n');
  }
  function scopeText(cur) {
    var sc = cur.scope;
    if (!sc) return '';
    var L = ['[감사 범위·쟁점]', sc.issue, ''];
    (sc.points || []).forEach(function (p, i) { L.push((i + 1) + '. ' + p); });
    if (sc.note) L.push('', sc.note);
    return L.join('\n');
  }
  function optText(tag, o) {
    var L = [tag + ': ' + o.title + ' [' + o.kind + ']'];
    if (o.effect) L.push('  · 기대효과: ' + o.effect);
    if (o.scope) L.push('  · 점검범위: ' + o.scope);
    if (o.cost) L.push('  · 투입: ' + o.cost);
    if (o.residual) L.push('  · 잔여리스크: ' + o.residual);
    return L.join('\n');
  }
  function delivText(cur) {
    var d = cur.deliv;
    if (!d) return '';
    var L = ['[실무 산출물 5종]', '', '① 핵심 감사 착안점'];
    (d.findings || []).forEach(function (f, i) {
      L.push(' ' + (i + 1) + ') ' + f.title);
      L.push('    ' + f.detail);
      if (f.basis) L.push('    근거: ' + f.basis);
    });
    L.push('', '② 예상 리스크 (등급)');
    (d.risks || []).forEach(function (r) {
      L.push(' - [' + r.grade + '] ' + r.title + ' (가능성 ' + r.likelihood + ' · ' + r.impact + ')');
      L.push('   ' + r.detail);
    });
    L.push('', '③ 예상 증적자료 목록');
    (d.evidence || []).forEach(function (e, i) {
      L.push(' ' + (i + 1) + ') ' + e.item + ' (출처: ' + e.source + (e.why ? ' / ' + e.why : '') + ')');
    });
    L.push('', '④ 피감부서 질의서 초안');
    (d.questions || []).forEach(function (q, i) {
      L.push(' Q' + (i + 1) + '. ' + q.q);
      if (q.ask) L.push('    요청: ' + q.ask);
      if (q.why) L.push('    확인 목적: ' + q.why);
    });
    L.push('', '⑤ 예상 감사보고서 요약 초안');
    var r = d.report || {};
    if (r.purpose) L.push(' - 목적: ' + r.purpose);
    if (r.scope) L.push(' - 범위: ' + r.scope);
    if (r.summary) L.push(' - 결과 요약: ' + r.summary);
    (r.issues || []).forEach(function (it, i) { L.push(' - 지적 ' + (i + 1) + '. ' + it.t + ': ' + it.d); });
    if (r.action) L.push(' - 개선 권고: ' + r.action);
    if (r.opinion) L.push(' - 종합 의견: ' + r.opinion);
    return L.join('\n');
  }
  function pkgText(cur, pickLabel) {
    var L = [head(cur.topic), '- 작성: ' + cur.at + ' · 자동 생성 ' + ((cur.agents || []).length || 0) + '인 검토' + (cur.deep ? ' (2라운드)' : ' (1라운드)')];
    if (cur.model) L.push('- 모델: ' + cur.model);
    if (cur.cond) L.push('- 추가 조건: ' + cur.cond);
    if (pickLabel) L.push('- 결정: ' + pickLabel);
    L.push('', scopeText(cur), '', '[5인 검토]', agentsText(cur), '');
    var m = cur.mgr;
    if (m) {
      L.push('[감사팀장 종합]');
      if (m.summary) L.push(m.summary);
      (m.reasoning || []).forEach(function (r, i) { L.push(' ' + (i + 1) + ') ' + r); });
      L.push('');
      L.push(optText('▶ 최종 권고안', m.rec));
      L.push(optText('▷ 대안 1', m.alts[0]));
      L.push(optText('▷ 대안 2', m.alts[1]));
      if (m.next) L.push('', '다음 확인: ' + m.next);
      L.push('');
    }
    L.push(delivText(cur));
    L.push('');
    L.push('※ 이 문서는 감사 착수 전 검토용 초안입니다. 규정 해석과 최종 판단은 감사인의 몫입니다.');
    return L.join('\n');
  }
  function reportText(cur) {
    var d = cur.deliv || {};
    var r = d.report || {};
    var m = cur.mgr || {};
    var L = ['[내부감사 결과 요약 초안]', cur.topic, '작성일 ' + nowText().slice(0, 10) + ' · 착수 전 검토 초안', ''];
    L.push('1. 감사 목적'); L.push(r.purpose || '-'); L.push('');
    L.push('2. 감사 범위'); L.push(r.scope || '-'); L.push('');
    L.push('3. 감사 결과 요약'); L.push(r.summary || '-'); L.push('');
    L.push('4. 주요 지적사항');
    (r.issues || []).forEach(function (it, i) { L.push(' ' + (i + 1) + ') ' + it.t); L.push('    ' + it.d); });
    L.push('');
    L.push('5. 개선 권고'); L.push(r.action || '-'); L.push('');
    L.push('6. 종합 의견'); L.push(r.opinion || '-'); L.push('');
    if (m.rec) L.push('※ 채택안: ' + m.rec.title + ' (' + m.rec.kind + ')');
    L.push('※ 예상 초안이며 실제 감사 결과와 다를 수 있습니다.');
    return L.join('\n');
  }
  function qText(cur) {
    var d = cur.deliv || {};
    var L = ['[피감부서 질의서 초안]', cur.topic, '', '아래 자료와 답변을 요청드립니다.']; 
    (d.questions || []).forEach(function (q, i) {
      L.push('', 'Q' + (i + 1) + '. ' + q.q);
      if (q.ask) L.push('  요청자료: ' + q.ask);
      if (q.why) L.push('  확인목적: ' + q.why);
    });
    L.push('', '※ 착수 전 검토용 초안입니다.');
    return L.join('\n');
  }

  /* ---------------- print doc ---------------- */
  function buildPrintDoc(cur, pickLabel) {
    var d = cur.deliv || {};
    var m = cur.mgr || {};
    var r = d.report || {};
    var H = [];
    H.push('<div class="p-kicker">AUDIT COUNCIL · PRE-AUDIT REVIEW</div>');
    H.push('<h1>' + esc(cur.topic) + '</h1>');
    H.push('<p class="p-meta">' + esc(cur.at) + ' · ' + (cur.deep ? '2라운드 심화' : '1라운드') +
      (cur.model ? ' · ' + esc(cur.model) : '') + (cur.cond ? ' · 추가 조건: ' + esc(cur.cond) : '') +
      (pickLabel ? ' · 결정: ' + esc(pickLabel) : '') + '</p>');
    var sc = cur.scope;
    if (sc) {
      H.push('<h2>감사 범위·쟁점</h2>');
      H.push('<p>' + esc(sc.issue) + '</p>');
      H.push('<ol>' + (sc.points || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>');
      if (sc.note) H.push('<p class="p-meta">' + esc(sc.note) + '</p>');
    }
    H.push('<h2>5인 검토 요지</h2>');
    H.push('<table><thead><tr><th>위원</th><th>결론</th><th>리스크</th><th>핵심 판단</th></tr></thead><tbody>');
    (cur.agents || []).forEach(function (a) {
      H.push('<tr><td>' + esc(a.name) + '</td><td>' + esc(a.stance) + '</td><td>' + esc(a.risk) + '</td><td>' + esc(a.headline) + '</td></tr>');
    });
    H.push('</tbody></table>');
    if (m.summary) {
      H.push('<h2>감사팀장 종합</h2>');
      H.push('<p>' + esc(m.summary) + '</p>');
      H.push('<ol>' + (m.reasoning || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>');
      if (m.rec) {
        H.push('<div class="p-box p-avoid"><b>최종 권고안 · ' + esc(m.rec.title) + '</b> [' + esc(m.rec.kind) + ']' +
          '<div>기대효과: ' + esc(m.rec.effect) + '</div><div>점검범위: ' + esc(m.rec.scope) + '</div>' +
          '<div>투입: ' + esc(m.rec.cost) + '</div><div>잔여리스크: ' + esc(m.rec.residual) + '</div></div>');
      }
      (m.alts || []).forEach(function (o, i) {
        H.push('<div class="p-box p-avoid"><b>대안 ' + (i + 1) + ' · ' + esc(o.title) + '</b> [' + esc(o.kind) + ']' +
          '<div>기대효과: ' + esc(o.effect) + '</div><div>점검범위: ' + esc(o.scope) + '</div>' +
          '<div>투입: ' + esc(o.cost) + '</div><div>잔여리스크: ' + esc(o.residual) + '</div></div>');
      });
    }
    H.push('<h2>① 핵심 감사 착안점</h2>');
    H.push('<ol>' + (d.findings || []).map(function (f) {
      return '<li><b>' + esc(f.title) + '</b> — ' + esc(f.detail) + (f.basis ? ' <span class="p-meta">(근거: ' + esc(f.basis) + ')</span>' : '') + '</li>';
    }).join('') + '</ol>');
    H.push('<h2>② 예상 리스크 (등급)</h2>');
    H.push('<table><thead><tr><th>등급</th><th>리스크</th><th>가능성</th><th>영향</th></tr></thead><tbody>' +
      (d.risks || []).map(function (x) {
        return '<tr><td>' + esc(x.grade) + '</td><td>' + esc(x.title) + '</td><td>' + esc(x.likelihood) + '</td><td>' + esc(x.impact) + '</td></tr>';
      }).join('') + '</tbody></table>');
    H.push('<h2>③ 예상 증적자료 목록</h2>');
    H.push('<ol>' + (d.evidence || []).map(function (e) {
      return '<li>' + esc(e.item) + ' <span class="p-meta">— ' + esc(e.source) + (e.why ? ' / ' + esc(e.why) : '') + '</span></li>';
    }).join('') + '</ol>');
    H.push('<h2>④ 피감부서 질의서 초안</h2>');
    H.push('<ol>' + (d.questions || []).map(function (q) {
      return '<li>' + esc(q.q) + (q.ask ? '<br><span class="p-meta">요청자료: ' + esc(q.ask) + '</span>' : '') + '</li>';
    }).join('') + '</ol>');
    H.push('<h2>⑤ 예상 감사보고서 요약 초안</h2>');
    H.push('<div class="p-avoid"><b>목적</b><p>' + esc(r.purpose || '-') + '</p></div>');
    H.push('<div class="p-avoid"><b>범위</b><p>' + esc(r.scope || '-') + '</p></div>');
    H.push('<div class="p-avoid"><b>결과 요약</b><p>' + esc(r.summary || '-') + '</p></div>');
    (r.issues || []).forEach(function (it, i) {
      H.push('<div class="p-avoid"><b>지적 ' + (i + 1) + ' · ' + esc(it.t) + '</b><p>' + esc(it.d) + '</p></div>');
    });
    H.push('<div class="p-avoid"><b>개선 권고</b><p>' + esc(r.action || '-') + '</p></div>');
    H.push('<div class="p-avoid"><b>종합 의견</b><p>' + esc(r.opinion || '-') + '</p></div>');
    H.push('<p class="p-foot">이 문서는 감사 착수 전 검토용 초안입니다. 규정 해석과 최종 판단은 감사인의 몫이며, 확인되지 않은 조항·수치는 "확인 필요"로 남겨 두었습니다.</p>');
    return H.join('');
  }
  function printCurrent() {
    if (!S.cur || !S.cur.mgr) { toast('검토가 끝난 뒤 인쇄할 수 있습니다'); return; }
    var label = S.cur.decided ? PICK_LABEL[S.cur.decided] : '';
    $('printDoc').innerHTML = buildPrintDoc(S.cur, label);
    setTimeout(function () { window.print(); }, 60);
  }

  /* ---------------- decision ---------------- */
  var PICK_LABEL = { rec: '최종 권고안 채택', alt1: '대안 1 선택', alt2: '대안 2 선택', hold: '보류' };
  function pickOption(which) {
    var m = S.cur.mgr;
    if (which === 'rec') return Object.assign({ which: which }, m.rec);
    if (which === 'alt1') return Object.assign({ which: which }, m.alts[0]);
    if (which === 'alt2') return Object.assign({ which: which }, m.alts[1]);
    return {
      which: 'hold', title: '보류 — 이번 감사 주기에서는 착수하지 않는다', kind: '모니터링',
      effect: '당해 감사 계획에는 반영하지 않고, 리스크 변화를 관찰한다.',
      scope: '재검토 시 주제부터 다시 검토. 보관함에 당시 근거가 남는다.',
      cost: '투입 없음. 미루는 동안 리스크가 커지면 그만큼 노출이 늘어난다.',
      residual: '지적 사항이 그대로 남아 다음 주기에 더 큰 규모로 드러날 수 있다.'
    };
  }
  function decide(which) {
    if (!S.cur || !S.cur.mgr) { toast('아직 팀장 결정이 없습니다'); return; }
    var choice = pickOption(which);
    S.cur.decided = which;
    var rec = {
      id: uid(), at: Date.now(), atText: nowText(), topic: S.cur.topic,
      auditAt: S.cur.at, deep: S.cur.deep, preset: S.cur.preset, model: S.cur.model,
      pick: which, pickLabel: PICK_LABEL[which], choice: choice,
      scope: S.cur.scope, cond: S.cur.cond || '',
      mgr: S.cur.mgr, deliv: S.cur.deliv,
      agents: (S.cur.agents || []).map(function (a) {
        return { id: a.id, name: a.name, stance: a.stance, risk: a.risk, headline: a.headline, points: a.points, priority: a.priority, rebut: a.rebut, changed: a.changed };
      })
    };
    S.log = S.log.filter(function (x) { return x.auditAt !== rec.auditAt; });
    S.log.unshift(rec);
    saveLog();
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) {
      b.classList.toggle('picked', b.getAttribute('data-pick') === which);
    });
    renderDone(rec);
    toast(which === 'hold' ? '보류로 기록했습니다' : '결정을 보관함에 저장했습니다');
  }
  function renderDone(rec) {
    $('doneCard').classList.remove('hidden');
    $('doneTitle').textContent = PICK_LABEL[rec.pick] + ' · ' + rec.choice.title;
    $('doneSub').textContent = rec.pick === 'hold'
      ? '보류로 기록했습니다. 조건이 갖춰지면 보관함에서 꺼내 다시 검토할 수 있습니다.'
      : '결정과 패키지가 이 기기에 저장됐습니다. 아래 요약을 복사해 감사계획에 붙이거나 보관함에서 다시 꺼낼 수 있습니다.';
    $('reqText').value = decisionSummary(rec);
  }
  function decisionSummary(rec) {
    var L = ['[감사 결정] ' + rec.pickLabel + ' — ' + rec.choice.title];
    L.push('- 주제: ' + rec.topic);
    L.push('- 구분: ' + rec.choice.kind);
    if (rec.choice.scope) L.push('- 점검범위: ' + rec.choice.scope);
    if (rec.choice.cost) L.push('- 투입: ' + rec.choice.cost);
    if (rec.choice.residual) L.push('- 잔여리스크: ' + rec.choice.residual);
    if (rec.mgr && rec.mgr.next) L.push('- 다음 확인: ' + rec.mgr.next);
    if (rec.cond) L.push('- 추가 조건: ' + rec.cond);
    L.push('- 기록: ' + rec.atText);
    return L.join('\n');
  }

  /* ---------------- preset ---------------- */
  function openPreset(p) {
    if (S.running) { toast('검토가 진행 중입니다'); return; }
    S.cur = {
      topic: p.topic, source: '', deep: !!p.deep, preset: true, at: nowText(), model: '사전 감사', cond: '',
      scope: p.scope ? JSON.parse(JSON.stringify(p.scope)) : null,
      agents: AGENTS.map(function (def) {
        var s = (p.agents || []).filter(function (x) { return x.id === def.id; })[0] || {};
        return {
          id: def.id, name: def.name, sub: def.sub, ico: def.ico,
          stance: s.stance || '강화', risk: s.risk || '중', headline: s.headline || '',
          points: s.points || [], priority: s.priority || 3, rebut: s.rebut || '',
          changed: !!s.rebut && s.position === '수정', position: s.position || ''
        };
      }),
      mgr: {
        summary: p.mgr.summary, reasoning: p.mgr.reasoning,
        rec: Object.assign({}, p.mgr.rec), alts: p.mgr.alts.map(function (a) { return Object.assign({}, a); }),
        confidence: p.mgr.confidence, next: p.mgr.next
      },
      deliv: JSON.parse(JSON.stringify(p.deliv)),
      decided: ''
    };
    resetDebateShell();
    showTab('audit');
    showAuditShell();
    $('dbMeta').textContent = '사전 감사 · ' + p.tag + ' · ' + (p.deep ? '2라운드' : '1라운드');
    renderScope();
    renderCond();
    renderAgents();
    renderManager();
    renderDeliv();
    setProgress(6, '사전 감사 · API 키 없이 보는 예시입니다', 100);
    $('decBar').classList.remove('hidden');
    $('condCard').classList.remove('hidden');
    $('auditActs').classList.remove('hidden');
  }

  /* ---------------- shelf ---------------- */
  function renderShelf() {
    var box = $('logList');
    box.innerHTML = '';
    $('shelfCount').textContent = S.log.length + '건';
    $('shelfEmpty').classList.toggle('hidden', S.log.length > 0);
    S.log.forEach(function (rec) {
      var b = el('button', 'log');
      b.type = 'button';
      var hd = el('div', 'lhead');
      hd.appendChild(el('span', 'ltag', rec.pickLabel + ' · ' + rec.choice.kind));
      hd.appendChild(el('span', 'ldate', rec.atText));
      b.appendChild(hd);
      b.appendChild(el('b', null, rec.choice.title));
      b.appendChild(el('span', 'lsub', rec.topic));
      b.addEventListener('click', function () { showShelfDetail(rec); });
      box.appendChild(b);
    });
    $('shelfDetail').classList.add('hidden');
  }
  function showShelfDetail(rec) {
    var d = $('shelfDetail');
    d.innerHTML = '';
    d.classList.remove('hidden');
    var wrap = el('div', 'dtl');
    wrap.appendChild(el('div', 'ltag', rec.pickLabel + ' · ' + rec.choice.kind));
    var h = el('h4', null, rec.choice.title);
    h.style.marginTop = '5px';
    wrap.appendChild(h);
    wrap.appendChild(el('p', null, rec.topic));
    wrap.appendChild(el('p', null, rec.atText + (rec.preset ? ' · 사전 감사' : (rec.model ? ' · ' + rec.model : '')) +
      (rec.deep ? ' · 2라운드' : ' · 1라운드') + (rec.cond ? ' · 조건 재토론' : '')));
    var ta = el('textarea', 'reqbox');
    ta.readOnly = true;
    ta.value = pkgText(rec, rec.pickLabel);
    ta.setAttribute('aria-label', '이 결정의 감사 패키지');
    wrap.appendChild(ta);
    var acts = el('div', 'acts');
    var cp = el('button', 'btn pri', '감사패키지 복사');
    cp.type = 'button';
    cp.addEventListener('click', function () {
      copyText(ta.value).then(function (ok) { toast(ok ? '감사패키지를 복사했습니다' : '복사가 막혔습니다. 길게 눌러 복사해 주세요'); });
    });
    var pr = el('button', 'btn', '인쇄 / PDF 저장');
    pr.type = 'button';
    pr.addEventListener('click', function () {
      $('printDoc').innerHTML = buildPrintDoc(rec, rec.pickLabel);
      setTimeout(function () { window.print(); }, 60);
    });
    var dl = el('button', 'btn danger', '이 기록 삭제');
    dl.type = 'button';
    dl.addEventListener('click', function () {
      S.log = S.log.filter(function (x) { return x.id !== rec.id; });
      saveLog(); renderShelf(); toast('기록을 삭제했습니다');
    });
    acts.appendChild(cp); acts.appendChild(pr); acts.appendChild(dl);
    wrap.appendChild(acts);
    d.appendChild(wrap);
    d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    $('keyInput').value = S.key;
    $('keyState').textContent = S.key ? ('저장됨 · ' + S.key.slice(0, 6) + '…' + S.key.slice(-4)) : '저장된 키 없음';
    var chain = $('chainList');
    chain.innerHTML = '';
    MODELS.forEach(function (m, i) {
      var li = el('li');
      li.appendChild(el('em', null, String(i + 1)));
      li.appendChild(el('span', null, m));
      var st = S.lastTest[m];
      li.appendChild(el('span', null, st ? (st.ok ? '성공' : ('실패 ' + (st.status || ''))) : '대기'));
      chain.appendChild(li);
    });
    $('swDeep2').classList.toggle('on', S.deep);
    $('swDeep2').setAttribute('aria-checked', S.deep ? 'true' : 'false');
    $('deepState').textContent = S.deep ? '2라운드(상호 반박)까지 진행합니다' : '1라운드로 진행합니다';
    $('swDeep').classList.toggle('on', S.deep);
    $('swDeep').setAttribute('aria-checked', S.deep ? 'true' : 'false');
    renderSeats();
  }
  function renderSeats() {
    var box = $('seatList');
    if (box.children.length) return;
    AGENTS.forEach(function (a) {
      var row = el('div', 'seatrow');
      var r1 = el('div', 'sr1');
      r1.appendChild(el('b', null, a.name));
      r1.appendChild(el('em', null, a.sub.split('·')[0].trim()));
      row.appendChild(r1);
      row.appendChild(el('p', null, a.ask));
      box.appendChild(row);
    });
  }

  /* ---------------- wiring ---------------- */
  function bind() {
    $('topic').addEventListener('input', updateCounts);
    $('source').addEventListener('input', updateCounts);
    $('startBtn').addEventListener('click', startAudit);
    $('swDeep').addEventListener('click', function () { S.deep = !S.deep; saveSet(); renderSettings(); });
    $('swDeep2').addEventListener('click', function () { S.deep = !S.deep; saveSet(); renderSettings(); });
    $('btnTopShelf').addEventListener('click', function () { showTab('shelf'); });
    $('btnShelf2').addEventListener('click', function () { showTab('shelf'); });
    $('btnTopSet').addEventListener('click', function () { showTab('set'); });
    $('btnBack').addEventListener('click', function () { showTab('brief'); });
    $('btnGoShelf').addEventListener('click', function () { showTab('shelf'); });

    $('btnCopyPack').addEventListener('click', function () {
      if (!S.cur) return;
      var t = pkgText(S.cur, S.cur.decided ? PICK_LABEL[S.cur.decided] : '');
      copyText(t).then(function (ok) { toast(ok ? '전체 감사패키지를 복사했습니다' : '복사가 막혔습니다. 길게 눌러 복사해 주세요'); });
    });
    $('btnCopyReport').addEventListener('click', function () {
      if (!S.cur) return;
      copyText(reportText(S.cur)).then(function (ok) { toast(ok ? '보고서 초안을 복사했습니다' : '복사가 막혔습니다'); });
    });
    $('btnCopyQ').addEventListener('click', function () {
      if (!S.cur) return;
      copyText(qText(S.cur)).then(function (ok) { toast(ok ? '질의서를 복사했습니다' : '복사가 막혔습니다'); });
    });
    $('btnPrint').addEventListener('click', printCurrent);
    $('btnCopyReq').addEventListener('click', function () {
      copyText($('reqText').value).then(function (ok) { toast(ok ? '결정 요약을 복사했습니다' : '복사가 막혔습니다'); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.decbar .dec'), function (b) {
      b.addEventListener('click', function () { decide(b.getAttribute('data-pick')); });
    });
    $('condBtn').addEventListener('click', rerunWithCondition);
    $('condInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); rerunWithCondition(); } });
    $('btnRerun').addEventListener('click', function () {
      if (!S.cur) return;
      if (!S.key) { toast('Gemini API 키를 먼저 저장해 주세요'); showTab('set'); return; }
      runAudit(S.cur.topic, S.cur.source || '', S.deep, null);
    });

    $('keySave').addEventListener('click', function () {
      var v = ($('keyInput').value || '').trim();
      if (v.length < 10) { toast('키가 너무 짧습니다'); return; }
      S.key = v; saveKey(); renderSettings(); toast('키를 저장했습니다 · 공용 키 자리에도 함께 저장');
    });
    $('keyDel').addEventListener('click', function () {
      S.key = ''; saveKey(); $('keyInput').value = ''; renderSettings(); toast('저장된 키를 삭제했습니다');
    });
    $('keyImport').addEventListener('click', function () {
      var k = importSharedKey();
      if (!k) { toast('다른 앱에 저장된 Gemini 키를 찾지 못했습니다'); return; }
      S.key = k; saveKey(); renderSettings(); toast('기존 앱의 키를 불러왔습니다');
    });
    $('keyTest').addEventListener('click', function () {
      var v = ($('keyInput').value || '').trim();
      if (v.length >= 10) { S.key = v; saveKey(); }
      if (!S.key) { toast('키를 먼저 입력해 주세요'); return; }
      toast('연결 확인 중…');
      callModels('한국어로 "연결됨"이라고만 답해라.', { temperature: 0, maxOutputTokens: 20 })
        .then(function (r) { renderSettings(); toast(r.model + ' 연결 성공'); })
        .catch(function (err) {
          renderSettings();
          toast(err.message === 'ALL_FAILED' ? '모든 모델 호출 실패' : '연결 실패 · 키와 모델 권한을 확인해 주세요');
        });
    });

    $('btnExportAll').addEventListener('click', function () {
      if (!S.log.length) { toast('내보낼 기록이 없습니다'); return; }
      var blob = new Blob([JSON.stringify({ app: 'audit-council', version: 1, exportedAt: nowText(), items: S.log }, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'audit-council-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      toast('보관함 JSON을 내보냈습니다');
    });
    $('btnImportBtn').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var data;
        try { data = JSON.parse(String(rd.result)); } catch (e) { toast('JSON을 읽지 못했습니다'); return; }
        var items = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
        if (!items || !items.length) { toast('복원할 기록이 없습니다'); return; }
        var added = 0;
        items.forEach(function (it) {
          if (!it || !it.choice || !it.topic) return;
          if (S.log.some(function (x) { return x.id === it.id || (it.auditAt && x.auditAt === it.auditAt); })) return;
          it.id = it.id || uid();
          S.log.push(it); added++;
        });
        S.log.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
        saveLog(); renderShelf();
        toast(added ? added + '건을 복원했습니다' : '이미 있는 기록입니다');
      };
      rd.readAsText(f);
      this.value = '';
    });
    $('btnClearShelf').addEventListener('click', function () {
      if (!S.log.length) { toast('보관함이 이미 비어 있습니다'); return; }
      if (!window.confirm('보관함의 기록 ' + S.log.length + '건을 모두 지웁니다. 되돌릴 수 없습니다.')) return;
      S.log = []; saveLog(); renderShelf(); toast('보관함을 비웠습니다');
    });
    $('btnReset').addEventListener('click', function () {
      if (!window.confirm('이 기기에 저장한 키·설정·보관함을 모두 지웁니다. 계속할까요?')) return;
      S.key = ''; S.deep = false; S.log = []; S.lastTest = {};
      try { localStorage.removeItem(K_KEY); localStorage.removeItem(K_LOG); localStorage.removeItem(K_SET); } catch (e) {}
      renderSettings(); renderShelf(); toast('기기 저장 데이터를 초기화했습니다');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
  }

  /* ---------------- boot ---------------- */
  function boot() {
    loadStore();
    renderTopicChips();
    renderPresets();
    updateCounts();
    renderAgents();
    bind();
    renderSettings();
    if (S.log.length) $('shelfCount').textContent = S.log.length + '건';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
