/* App Council — 5인 앱 기획 위원회
   구조: 의뢰 → (1R 5인 의견) → (2R 상호 반박) → 관리자 결정 → 최종 선택·보관함·제작 요청문 */
(function () {
  'use strict';

  var APPS = window.AC_APPS || [];
  var PRESETS = window.AC_PRESETS || [];
  var MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];
  var K_KEY = 'appc.key.v1', K_LOG = 'appc.log.v1', K_SET = 'appc.set.v1';
  /* 같은 오리진(teri7425.github.io)의 다른 앱이 Gemini 키를 저장하는 실제 위치.
     ta.key.v1 = 평문, deeptutor_v1 = JSON.apiKey, native_note_ai_v1 = JSON.key(engine=gemini) */
  var KEY_SOURCES = [
    { id: 'ta', label: 'TradingAgents', store: 'ta.key.v1' },
    { id: 'dt', label: 'DeepTutor English', store: 'deeptutor_v1', field: 'apiKey' },
    { id: 'nn', label: 'NativeNote AI', store: 'native_note_ai_v1', field: 'key', geminiOnly: true }
  ];
  var KEY_RE = /AIza[0-9A-Za-z_\-]{30,}/;

  var AGENTS = [
    { id: 'life', name: '생활·업무 문제 분석가', sub: '반복 불편·시간 절감 진단', ico: '◎',
      ask: '이 문제가 실제로 얼마나 자주, 한 번에 몇 분씩 드는지 먼저 따진다. 시간이 거의 안 드는 문제면 만들지 말라고 분명히 말한다. 절감 시간은 분 단위로 추정한다.' },
    { id: 'trend', name: '트렌드·GitHub 스카우트', sub: '최신 AI 패턴·유사 사례 접목', ico: '✧',
      ask: '최근 AI 앱·오픈소스에서 같은 문제를 푸는 방식을 떠올려 이 환경에 맞게 접목한다. 유행하지만 이 사람의 폰·데이터 조건에서 안 되는 것은 안 된다고 말한다.' },
    { id: 'ux', name: '모바일 UX·구현 설계자', sub: '390px·PWA 구조 설계', ico: '▤',
      ask: '390px 한 손 조작 기준으로 화면 몇 개, 탭 몇 개, 입력 몇 단계면 되는지 구체적으로 설계한다. 기존 앱에 얹을 때와 새 앱일 때의 화면 복잡도를 비교한다.' },
    { id: 'overlap', name: '중복·실효성 검증자', sub: '보유 앱 대조 · 신규 vs 수정', ico: '⇄',
      ask: '보유 앱 목록과 기능을 하나씩 대조해 가장 가까운 앱을 지목하고, 신규 구축인지 기존 앱 수정인지 판정한다. 겹치는 화면·탭 이름을 구체적으로 댄다. 중복이면 반드시 기존 앱 이름을 target에 쓴다.' },
    { id: 'roi', name: '수익성·비용효율 판단자', sub: 'API 비용·유지비 대비 체감 효용', ico: '₩',
      ask: 'Gemini 호출 횟수와 무료 한도, 사람이 직접 갱신해야 하는 데이터, 월 유지보수 시간을 따져 1~5점으로 매긴다. 비용·유지 부담이 효용을 넘으면 보류를 말한다.' }
  ];

  /* data/ideas.json 을 못 불러올 때만 쓰는 폴백 주제 */
  var TOPICS = [
    '카드 결제 문자를 붙여넣으면 가계부가 자동으로 분류되면 좋겠다',
    '팀 회식 장소를 고르는 데 30분씩 쓰는 게 싫다',
    '매일 아침 신문·뉴스 3곳을 5분에 훑고 싶다',
    '영어 단어를 잊지 않게 매일 10개씩 굴려주는 앱',
    '월말에 연차·예산·일정을 한 화면에서 점검하고 싶다'
  ];
  /* 트렌드 조회 → 아이디어 공급: ./data/ideas.json (없으면 TOPICS) */
  var IDEAS = null; // { updatedAt, sourceNote, ideas:[{label, topic, tag, why}] }

  var S = { key: '', keyNote: '', links: [], deep: false, log: [], lastTest: {}, cur: null, running: false, abort: false, tab: 'brief' };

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
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2200);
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

  /* ---------------- 보유 앱 대조 ---------------- */
  function normName(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\s·._\-–—()\[\]{}'"“”‘’,]/g, '');
  }
  function findApp(name) {
    var n = normName(name);
    if (!n) return null;
    var exact = null, part = [];
    APPS.forEach(function (a) {
      var an = normName(a.name);
      if (an === n) exact = a;
      else if (an && (an.indexOf(n) >= 0 || n.indexOf(an) >= 0)) part.push(a);
    });
    if (exact) return exact;
    return part.length === 1 ? part[0] : null;
  }
  function appUrl(a) {
    if (!a || a.private) return '';
    return a.url || ('https://teri7425.github.io/daily-radar' + (a.path || '/'));
  }
  function appFeat(a) {
    return (a && a.tags && a.tags.length) ? a.tags.join(' · ') : '';
  }
  function appLinkNode(name, prefix) {
    var a = findApp(name);
    if (!a || a.private) return null;
    var link = el('a', 'applink');
    link.href = appUrl(a);
    link.target = '_blank';
    link.rel = 'noopener';
    link.appendChild(el('span', null, (prefix || '앱 열기') + ' · ' + a.name));
    link.appendChild(el('em', null, '바로가기 ↗'));
    return link;
  }

  /* ---------------- storage ---------------- */
  function loadStore() {
    try {
      var k = localStorage.getItem(K_KEY);
      if (k) S.key = k;
      var st = JSON.parse(localStorage.getItem(K_SET) || '{}') || {};
      S.deep = !!st.deep;
      S.links = Array.isArray(st.links) ? st.links.filter(function (id) {
        return KEY_SOURCES.some(function (s) { return s.id === id; });
      }) : [];
      S.keyNote = st.note ? String(st.note) : '';
      var lg = JSON.parse(localStorage.getItem(K_LOG) || '[]');
      S.log = Array.isArray(lg) ? lg : [];
    } catch (e) { S.log = []; }
  }
  function saveKey() {
    try { if (S.key) localStorage.setItem(K_KEY, S.key); else localStorage.removeItem(K_KEY); } catch (e) {}
  }
  function saveSet() {
    try { localStorage.setItem(K_SET, JSON.stringify({ deep: S.deep, links: S.links, note: S.keyNote || '' })); } catch (e) {}
  }
  function saveLog() {
    try { localStorage.setItem(K_LOG, JSON.stringify(S.log.slice(0, 60))); } catch (e) {}
  }

  /* ---------------- shared Gemini key ---------------- */
  function readSourceKey(src) {
    try {
      var raw = localStorage.getItem(src.store);
      if (!raw) return '';
      if (!src.field) return String(raw).trim();
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return '';
      if (src.geminiOnly && o.engine && o.engine !== 'gemini') return '';
      var v = o[src.field];
      return typeof v === 'string' ? v.trim() : '';
    } catch (e) { return ''; }
  }
  function writeSourceKey(src, key) {
    if (!src.field) { localStorage.setItem(src.store, key); return; }
    var o = {};
    try { o = JSON.parse(localStorage.getItem(src.store) || '{}') || {}; } catch (e) { o = {}; }
    if (!o || typeof o !== 'object') o = {};
    o[src.field] = key;
    localStorage.setItem(src.store, JSON.stringify(o));
  }
  function findSharedKey() {
    var i;
    for (i = 0; i < KEY_SOURCES.length; i++) {
      var v = readSourceKey(KEY_SOURCES[i]);
      if (v.length >= 20) return { key: v, label: KEY_SOURCES[i].label, src: KEY_SOURCES[i] };
    }
    /* 알려진 앱 외에도 같은 오리진 저장값에서 Gemini 키 형식을 찾아본다 */
    try {
      for (i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k === K_KEY) continue;
        var m = String(localStorage.getItem(k) || '').match(KEY_RE);
        if (m) return { key: m[0], label: k, src: null };
      }
    } catch (e) {}
    return null;
  }
  function adoptSharedKey() {
    if (S.key) { linkSameKey(S.key); return ''; }
    var f = findSharedKey();
    if (!f) return '';
    S.key = f.key;
    S.keyNote = f.label;
    if (f.src && S.links.indexOf(f.src.id) < 0) S.links.push(f.src.id);
    saveKey(); saveSet();
    return f.label;
  }
  /* 같은 키를 이미 쓰는 앱은 앞으로도 함께 갱신할 대상으로 묶는다 */
  function linkSameKey(key) {
    if (!key) return;
    KEY_SOURCES.forEach(function (src) {
      if (S.links.indexOf(src.id) < 0 && readSourceKey(src) === key) S.links.push(src.id);
    });
  }
  function syncKey(key) {
    var done = [];
    KEY_SOURCES.forEach(function (src) {
      if (S.links.indexOf(src.id) < 0) return;
      try { writeSourceKey(src, key); done.push(src.label); } catch (e) {}
    });
    return done;
  }
  function shareStateText() {
    if (!S.key) return '같은 도메인 앱에 저장된 키를 찾아 함께 씁니다.';
    var names = KEY_SOURCES.filter(function (s) { return S.links.indexOf(s.id) >= 0; }).map(function (s) { return s.label; });
    var base = S.keyNote ? '가져온 키 · ' + S.keyNote : '내 키';
    return names.length ? base + ' · 함께 갱신: ' + names.join(', ') : base + ' · 공유 중인 앱 없음';
  }

  /* ---------------- tabs ---------------- */
  function showTab(name) {
    S.tab = name;
    ['brief', 'debate', 'shelf', 'set'].forEach(function (t) {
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

  /* ---------------- brief screen ---------------- */
  function chipList() {
    if (IDEAS && IDEAS.ideas.length) return IDEAS.ideas;
    return TOPICS.map(function (t) { return { label: t, topic: t, tag: '', why: '' }; });
  }
  function renderIdeaMeta() {
    var m = $('ideaMeta');
    if (!m) return;
    if (!IDEAS) { m.hidden = true; m.textContent = ''; return; }
    var html = [];
    if (IDEAS.updatedAt) html.push('<b>' + esc('기준 ' + IDEAS.updatedAt) + '</b>');
    if (IDEAS.sourceNote) html.push(esc(IDEAS.sourceNote));
    if (IDEAS.keyHint) html.push('<span class="keyhint">' + esc(IDEAS.keyHint) + '</span>');
    if (!html.length) { m.hidden = true; m.textContent = ''; return; }
    m.innerHTML = html.join(' · ');
    m.hidden = false;
  }
  function showIdeaWhy(item) {
    var w = $('ideaWhy');
    if (!w) return;
    if (!item || !item.why) { w.hidden = true; w.innerHTML = ''; return; }
    w.innerHTML = '<b>WHY NOW</b>' +
      (item.tag ? '<span class="tag">' + esc(item.tag) + '</span>' : '') + esc(item.why);
    if (item.refRepo) {
      var a = el('a', 'whylink', '↗ GitHub · ' + item.refRepo);
      a.href = 'https://github.com/' + item.refRepo;
      a.target = '_blank';
      a.rel = 'noopener';
      w.appendChild(a);
    }
    w.hidden = false;
  }
  function renderTopicChips() {
    var box = $('topicChips');
    box.innerHTML = '';
    var cur = ($('topic').value || '').trim();
    chipList().forEach(function (t) {
      var b = el('button', 'chip', t.label);
      b.type = 'button';
      b.setAttribute('data-topic', t.topic);
      if (t.why) b.title = t.why;
      if (cur && t.topic === cur) b.classList.add('on');
      b.addEventListener('click', function () {
        $('topic').value = t.topic;
        Array.prototype.forEach.call(box.children, function (c) { c.classList.remove('on'); });
        b.classList.add('on');
        showIdeaWhy(t);
        updateTopicCount();
      });
      box.appendChild(b);
    });
    renderIdeaMeta();
    if (cur) {
      var hit = chipList().filter(function (t) { return t.topic === cur; })[0];
      if (hit) showIdeaWhy(hit);
    }
  }
  function updateTopicCount() {
    var v = $('topic').value || '';
    $('topicCnt').textContent = v.length + '/400';
    Array.prototype.forEach.call($('topicChips').children, function (c) {
      c.classList.toggle('on', (c.getAttribute('data-topic') || c.textContent) === v);
    });
  }
  /* 트렌드 조회 → 아이디어 공급. 실패하면 TOPICS 폴백을 그대로 쓴다. */
  function loadIdeas() {
    var d = new Date();
    var day = '' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate());
    return fetch('./data/ideas.json?t=' + day, { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        if (!j || !Array.isArray(j.ideas) || !j.ideas.length) throw new Error('EMPTY');
        var list = j.ideas.filter(function (x) { return x && x.topic; }).map(function (x) {
          return {
            label: String(x.title || x.topic).trim(),
            topic: String(x.topic).trim(),
            tag: String(x.tag || '').trim(),
            why: String(x.why || '').trim(),
            refRepo: String(x.refRepo || '').trim()
          };
        });
        if (!list.length) throw new Error('EMPTY');
        IDEAS = { updatedAt: String(j.updatedAt || ''), sourceNote: String(j.sourceNote || ''), ideas: list };
        return true;
      })
      .catch(function () { IDEAS = null; return false; });
  }
  function renderPresets() {
    var box = $('presetList');
    box.innerHTML = '';
    PRESETS.forEach(function (p) {
      var b = el('button', 'preset');
      b.type = 'button';
      var head = el('div', 'pt');
      head.appendChild(el('em', null, '사전 회의'));
      head.appendChild(el('i', null, p.tag + ' · ' + (p.deep ? '2라운드' : '1라운드')));
      b.appendChild(head);
      b.appendChild(el('b', null, p.topic));
      b.appendChild(el('span', null, '권고: ' + p.manager.rec.title + ' · 대안 2'));
      b.addEventListener('click', function () { openPreset(p); });
      box.appendChild(b);
    });
  }

  /* ================= GitHub 인기순위 · TOP 10 =================
     흐름: api.github.com 실시간 검색 → 실패하면 ./data/github-top10.json
     새 아이디어: 키가 있으면 Gemini가 5개 생성, 없으면 저장소+주제 조합으로 즉시 5개 */
  var GH = { items: [], updatedAt: '', basis: '', live: false, loading: false, lastAt: 0 };

  function formatStars(n) {
    n = Number(n) || 0;
    return n.toLocaleString('en-US');
  }
  function dayStamp() {
    var d = new Date();
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }
  function byStar(a, b) { return (b.stars || 0) - (a.stars || 0); }
  function normTitle(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '');
  }
  function normGhItem(x) {
    return {
      rank: parseInt(x.rank, 10) || 0,
      kind: String(x.kind || '인기').trim(),
      repo: String(x.repo || '').trim(),
      url: String(x.url || ('https://github.com/' + String(x.repo || ''))).trim(),
      stars: Number(x.stars) || 0,
      lang: String(x.lang || '').trim(),
      created: String(x.created || '').trim(),
      summaryKo: String(x.summaryKo || '').trim(),
      appAngle: String(x.appAngle || '').trim(),
      auto: false
    };
  }
  /* 오늘 기준 저장본 — 네트워크가 막혀도 화면이 비지 않는다 */
  function loadGhTop() {
    if (GH.loading) return GH.pending || Promise.resolve(GH.items);
    GH.loading = true;
    GH.pending = fetch('./data/github-top10.json?t=' + dayStamp(), { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var items = (j && Array.isArray(j.items)) ? j.items : [];
        items = items.filter(function (x) { return x && x.repo; }).map(normGhItem).sort(function (a, b) {
          return (a.rank || 999) - (b.rank || 999);
        });
        if (!items.length) throw new Error('EMPTY');
        GH.items = items;
        GH.updatedAt = String((j && j.updatedAt) || '');
        GH.basis = String((j && j.basis) || '');
        GH.live = false;
        return items;
      })
      .catch(function () { return GH.items; })
      .then(function (items) { GH.loading = false; return items; });
    return GH.pending;
  }
  function ghSearchUrl(q) {
    return 'https://api.github.com/search/repositories?q=' + q + '&sort=stars&order=desc&per_page=15';
  }
  function ghFetchQ(q) {
    return fetch(ghSearchUrl(q), { headers: { 'Accept': 'application/vnd.github+json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) { return (j && Array.isArray(j.items)) ? j.items : []; });
  }
  /* 실시간 재조회: 급상승(최근 3주 생성) 5 + 인기(주제별 스타 상위) 5 */
  function liveGhTop() {
    /* 검색 API는 비로그인 기준 분당 10회 — 연달아 눌러도 한도에 걸리지 않게 20초 안 재조회는 건너뛴다 */
    if (GH.lastAt && Date.now() - GH.lastAt < 45000) return Promise.resolve(GH.items);
    var d = new Date(Date.now() - 21 * 86400000);
    var since = d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    var riseQ = 'created:%3E' + since;
    var popQs = ['topic:ai-agent', 'topic:document', 'topic:productivity', 'topic:automation', 'topic:finance'];
    var qs = [riseQ].concat(popQs.map(function (t) { return t + '+stars:%3E2000'; }));
    function safe(q) { return ghFetchQ(q).catch(function () { return null; }); }
    return Promise.all(qs.map(safe)).then(function (lists) {
      var stored = {};
      GH.items.forEach(function (x) { stored[String(x.repo).toLowerCase()] = x; });
      function make(r, kind) {
        var old = stored[String(r.full_name).toLowerCase()];
        return {
          repo: String(r.full_name),
          url: String(r.html_url || ('https://github.com/' + r.full_name)),
          stars: Number(r.stargazers_count) || 0,
          lang: String(r.language || ''),
          created: String(r.created_at || '').slice(0, 10),
          kind: kind,
          summaryKo: old ? old.summaryKo : String(r.description || '설명이 없습니다 — 저장소 README에서 확인해 주세요.').trim(),
          desc: String(r.description || '').trim(),
          appAngle: old ? old.appAngle : '',
          auto: !old
        };
      }
      var seen = {};
      var rise = (lists[0] || []).filter(function (r) { return r && r.full_name; })
        .map(function (r) { return make(r, '급상승'); }).sort(byStar).slice(0, 5);
      rise.forEach(function (x) { seen[x.repo.toLowerCase()] = 1; });
      /* 인기 5개는 주제마다 1개씩 고른다 — 스타만으로 뽑으면 대형 저장소가 독차지해 분야가 사라진다 */
      var byTopic = lists.slice(1).map(function (l) {
        return (l || []).filter(function (r) { return r && r.full_name; })
          .map(function (r) { return make(r, '인기'); }).sort(byStar);
      });
      var pop = [], chosen = {}, pool = [];
      byTopic.forEach(function (list) {
        var first = null;
        list.forEach(function (x) {
          var k = x.repo.toLowerCase();
          if (seen[k] || chosen[k]) return;
          pool.push(x);
          if (!first) first = x;
        });
        if (first) { pop.push(first); chosen[first.repo.toLowerCase()] = 1; }
      });
      pool.sort(byStar).forEach(function (x) {
        if (pop.length >= 5) return;
        var k = x.repo.toLowerCase();
        if (chosen[k]) return;
        chosen[k] = 1;
        pop.push(x);
      });
      var items = rise.concat(pop);
      if (!items.length) throw new Error('NO_LIVE');
      GH.items = items;
      GH.updatedAt = nowText();
      GH.live = true;
      GH.lastAt = Date.now();
      return items;
    });
  }
  function renderGhList() {
    var box = $('ghList');
    if (!box) return;
    box.innerHTML = '';
    if (!GH.items.length) {
      box.appendChild(el('li', 'hint', '순위를 불러오지 못했습니다. 잠시 뒤 ↻ 실시간 재조회를 눌러 주세요.'));
      return;
    }
    GH.items.forEach(function (it, i) {
      var li = el('li', 'ghitem');
      var r1 = el('div', 'ghr1');
      r1.appendChild(el('span', 'ghrank', String(i + 1)));
      var a = el('a', 'ghrepo', it.repo);
      a.href = it.url;
      a.target = '_blank';
      a.rel = 'noopener';
      r1.appendChild(a);
      r1.appendChild(el('span', 'ghstar', formatStars(it.stars) + '★'));
      li.appendChild(r1);

      var r2 = el('div', 'ghr2');
      if (it.lang) r2.appendChild(el('span', 'ghpill', it.lang));
      r2.appendChild(el('span', 'ghpill ' + (it.kind === '급상승' ? 'rise' : 'pop'), it.kind));
      if (it.created) r2.appendChild(el('span', 'ghpill', '생성 ' + it.created));
      if (it.auto) r2.appendChild(el('span', 'ghpill', '영문 요약'));
      li.appendChild(r2);

      li.appendChild(el('p', 'ghsum', it.summaryKo));
      if (it.appAngle) {
        var ang = el('p', 'ghangle');
        ang.appendChild(el('b', null, '앱 각도'));
        ang.appendChild(document.createTextNode(it.appAngle));
        li.appendChild(ang);
      }
      var b = el('button', 'ghdev', '이걸로 위원회 토론하기');
      b.type = 'button';
      b.setAttribute('data-repo', it.repo);
      b.addEventListener('click', function () { useGhItem(it); });
      li.appendChild(b);
      box.appendChild(li);
    });
    var meta = $('ghMeta');
    if (meta) {
      var riseN = GH.items.filter(function (x) { return x.kind === '급상승'; }).length;
      var popN = GH.items.length - riseN;
      meta.textContent = (GH.live ? '실시간 조회 ' : '저장된 목록 ') + (GH.updatedAt ? GH.updatedAt + ' · ' : '') +
        '급상승 ' + riseN + ' · 인기 ' + popN + '. 스타 수는 조회 시점 값입니다.';
    }
  }
  function openGh() {
    $('ghModal').classList.remove('hidden');
    document.body.classList.add('modal-open');
    $('ghLiveState').hidden = true;
    if (!GH.items.length) {
      $('ghList').innerHTML = '';
      $('ghList').appendChild(el('li', 'hint', '목록을 불러오는 중…'));
      loadGhTop().then(function () { renderGhList(); });
    } else {
      renderGhList();
    }
  }
  function closeGh() {
    $('ghModal').classList.add('hidden');
    document.body.classList.remove('modal-open');
  }
  function ghPrompt(it) {
    var s = '「' + it.repo + '」(GitHub ★' + formatStars(it.stars) + (it.lang ? ' · ' + it.lang : '') + ')에서 착안해, 내 폰(390px)에서 쓸 수 있는 앱을 기획해줘. ';
    if (it.summaryKo) s += '저장소가 하는 일: ' + it.summaryKo + ' ';
    if (it.appAngle) s += '내 앱에 붙일 각도: ' + it.appAngle;
    return s.slice(0, 390);
  }
  function useGhItem(it) {
    $('topic').value = ghPrompt(it);
    updateTopicCount();
    closeGh();
    showTab('brief');
    showIdeaWhy({
      why: '의뢰 칸에 채운 주제 · GitHub ' + it.repo + ' · ' + it.kind + ' · ★' + formatStars(it.stars) +
        ' — 아래 의뢰 칸에서 고치거나 그대로 소집하면 됩니다.',
      tag: it.lang || 'GitHub',
      refRepo: it.repo
    });
    toast('의뢰 칸을 채웠습니다 · 5인 위원회 소집을 눌러 주세요');
    setTimeout(function () {
      var ta = $('topic');
      try { ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      try { ta.focus(); } catch (e) {}
    }, 120);
  }
  function ghLiveClick() {
    var b = $('btnGhLive'), st = $('ghLiveState');
    if (b.disabled) return;
    if (GH.lastAt && Date.now() - GH.lastAt < 45000) {
      renderGhList();
      st.hidden = false;
      st.textContent = '방금 조회한 값을 그대로 씁니다 — 검색 API 호출 한도 보호를 위해 45초 안 재조회는 건너뜁니다.';
      return;
    }
    b.disabled = true;
    var old = b.textContent;
    b.textContent = '↻ 조회 중…';
    st.hidden = false;
    st.textContent = 'api.github.com에서 지금 값을 받아오는 중입니다.';
    liveGhTop().then(function () {
      renderGhList();
      st.textContent = '실시간 조회 완료 · ' + GH.updatedAt;
      toast('깃허브 순위를 새로 고쳤습니다');
    }, function () {
      renderGhList();
      st.textContent = '실시간 조회가 막혔습니다(네트워크·호출 한도). 저장된 목록을 그대로 보여 줍니다' + (GH.updatedAt ? ' (' + GH.updatedAt + ' 기준)' : '') + '.';
      toast('실시간 조회 실패 · 저장된 목록으로 표시');
    }).then(function () {
      b.disabled = false;
      b.textContent = old;
    });
  }

  /* -------- 새 아이디어 5개: 저장소×주제 조합(키 없을 때) -------- */
  var ANGLE_TPL = [
    { tag: '자동화·업무', title: '반복 업무 런북', keys: ['workflow', 'automation', 'n8n', 'cron', 'workflow-automation'],
      topic: '매일 같은 순서로 반복하는 내 업무(출석체크, 브리핑 확인, 보고서 초안)를 버튼 하나로 순서대로 안내하고, 빠뜨린 것만 표시해 주는 런북을 만들고 싶다',
      why: '자동화·에이전트 도구가 상위에 몰린다 — 서버 없이 체크 카드 5개만 그려도 빠뜨림이 줄어든다.' },
    { tag: '업무·문서', title: '문서·계약서 비교', keys: ['document', 'pdf', 'markdown', 'docling', 'ocr', 'office', 'convert', 'docx', 'pandoc'],
      topic: '계약서나 약관의 개정 전·후 두 판본을 붙여넣으면 조항 단위로 달라진 곳만 짚고, 내게 불리해진 방향을 표시해 주는 앱이 필요하다',
      why: '문서를 AI가 읽는 텍스트로 바꾸는 도구가 인기 상위다 — 붙여넣기만으로 조항 비교가 되면 검토 시간이 크게 준다.' },
    { tag: '협업·회의', title: '회의 메모 → 액션', keys: ['meeting', 'call', 'transcri', 'note'],
      topic: '회의 메모나 통화 녹취를 붙여넣으면 결정·담당·기한을 세 열로 뽑아 주고, 다음 회의 전에 미완료만 보여 주는 보드를 만들고 싶다',
      why: '회의를 에이전트 루프로 바꾸는 흐름이 뜬다 — 회의록이 쌓이기만 하던 것을 할 일로 남긴다.' },
    { tag: '생활·소비', title: '구독·고정비 누수', keys: ['finance', 'budget', 'money', 'account', 'quant', 'stock'],
      topic: '카드 결제 내역을 붙여넣으면 매달 같은 금액이 빠져나가는 구독만 골라 월 고정비 표로 보여 주고, 3개월 넘게 안 쓴 것에 표시를 해 주면 좋겠다',
      why: '개인 재무·분석 도구가 꾸준히 상위다 — 예산 계획과 별개로 이미 새는 돈만 따로 보여 줄 수 있다.' },
    { tag: '기록·검색', title: '멀티모달 메모', keys: ['note', 'knowledge', 'wiki', 'memory', 'graph', 'canvas'],
      topic: '회의 중 찍은 사진, 30초 녹음, 링크를 한 장에 붙이면 자동으로 태그와 한 줄 요약이 붙어 나중에 검색되는 메모를 만들고 싶다',
      why: '지식·메모 도구가 상위에 오른다 — 폰에서는 붙이면 한 줄 요약만 남겨도 검색이 살아난다.' }
  ];
  function repoHay(r) {
    /* 저장소 이름은 owner를 뺀 부분만 본다 — 'NousResearch'의 'search' 같은 오탐을 막는다 */
    var short = String(r.repo || '').split('/').pop();
    return (short + ' ' + (r.summaryKo || '') + ' ' + (r.desc || '') + ' ' + (r.lang || '')).toLowerCase();
  }
  function localIdeas(repos, base) {
    var used = {};
    (base || []).forEach(function (x) { used[normTitle(x.title)] = 1; });
    var out = [];
    ANGLE_TPL.forEach(function (t) {
      var hit = null;
      for (var i = 0; i < repos.length; i++) {
        var h = repoHay(repos[i]);
        if (t.keys.some(function (k) { return h.indexOf(k) >= 0; })) { hit = repos[i]; break; }
      }
      var title = t.title;
      if (hit) title += ' · ' + String(hit.repo).split('/').pop().slice(0, 18);
      if (used[normTitle(title)]) title = t.title + ' v2';
      used[normTitle(title)] = 1;
      out.push({
        label: title,
        topic: t.topic,
        tag: t.tag,
        why: (hit ? 'GitHub ' + hit.repo + ' ★' + formatStars(hit.stars) + ' · ' : '') + t.why,
        refRepo: hit ? hit.repo : ''
      });
    });
    return out;
  }
  /* -------- 새 아이디어 5개: Gemini 맞춤(키가 있을 때) -------- */
  function buildAiIdeas(repos, base) {
    var repoLines = repos.slice(0, 12).map(function (r, i) {
      return (i + 1) + '. ' + r.repo + ' (★' + formatStars(r.stars) + (r.lang ? ' · ' + r.lang : '') + ') — ' +
        String(r.summaryKo || '').slice(0, 140);
    }).join('\n');
    var prompt = [
      '너는 한국어로 쓰는 앱 기획자다. 읽는 사람은 안드로이드 갤럭시 한 대로 생활·업무·투자·학습을 관리하는 개인이다.',
      '환경: 390px 세로 화면, 단일 HTML 정적 페이지 + localStorage, GitHub Pages 배포, Gemini API 키를 브라우저에서 직접 호출.',
      '',
      '[지금 GitHub에서 뜨는 저장소]',
      repoLines,
      '',
      '[이미 가진 앱 — 기능·화면이 겹치면 안 된다]',
      APPS.map(function (a) { return a.name + '(' + a.role.slice(0, 40) + ')'; }).join(', '),
      '',
      '[이미 추천한 아이디어 — 같은 것은 내지 않는다]',
      (base || []).map(function (x) { return x.title; }).join(', '),
      '',
      '[요구]',
      '- 위 저장소들의 방식에서 착안해, 내가 폰에서 바로 쓸 수 있는 새 앱 아이디어 5개를 만든다.',
      '- 분야를 섞는다: 업무 자동화 / 문서·계약 / 회의·협업 / 생활·소비 / 기록·검색 중 최소 4개 분야.',
      '- 보유 앱과 화면·기능이 겹치지 않아야 한다. 겹치면 다른 각도로 바꾼다.',
      '- topic은 사용자가 그대로 의뢰 칸에 넣을 한 문장(90자 이내, "~하고 싶다" 말투).',
      '- title은 14자 이내, tag는 8자 이내, why는 60자 이내로 근거(저장소 이름이나 방식)를 밝힌다.',
      '- refRepo는 참고한 저장소의 owner/name. 없으면 빈 문자열.',
      '- 개인 식별정보(실명·연락처·회사명)는 쓰지 않는다.',
      '',
      '[출력] JSON만.',
      '{"ideas":[{"title":"","topic":"","tag":"","why":"","refRepo":""}]}'
    ].join('\n');
    var schema = {
      type: 'object',
      properties: {
        ideas: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' }, topic: { type: 'string' }, tag: { type: 'string' },
              why: { type: 'string' }, refRepo: { type: 'string' }
            },
            required: ['title', 'topic', 'tag', 'why', 'refRepo']
          }
        }
      },
      required: ['ideas']
    };
    return askJson(prompt, schema, { temperature: 0.6, maxOutputTokens: 900 }).then(function (r) {
      var arr = (r.json && Array.isArray(r.json.ideas)) ? r.json.ideas : [];
      return arr.filter(function (x) { return x && x.title && x.topic; }).slice(0, 5).map(function (x) {
        return {
          label: String(x.title).trim().slice(0, 40),
          topic: String(x.topic).trim(),
          tag: String(x.tag || '').trim(),
          why: String(x.why || '').trim(),
          refRepo: String(x.refRepo || '').trim()
        };
      });
    });
  }
  function applyFreshIdeas(list, base, ai, live, stale) {
    if (!list || !list.length) return false;
    var seen = {};
    list.forEach(function (x) { seen[normTitle(x.label)] = 1; });
    var keep = (base || []).filter(function (x) { return !seen[normTitle(x.label)]; });
    IDEAS = {
      updatedAt: (ai ? 'AI 재추천 · ' : 'GitHub 재추천 · ') + dayStamp(),
      sourceNote: stale ? '실시간 조회가 막혀 보관한 순위로 추천'
        : live ? '깃허브 실시간 조회 반영' : ('저장된 순위 기준' + (GH.updatedAt ? ' · ' + GH.updatedAt : '')),
      keyHint: ai ? '' : '설정에서 Gemini 키를 넣으면 AI 맞춤 재추천까지 됩니다.',
      ideas: list.concat(keep).slice(0, 10)
    };
    renderTopicChips();
    showIdeaWhy(IDEAS.ideas[0]);
    toast(ai ? 'AI가 새 아이디어 5개를 만들었습니다' : '깃허브 인기순위로 새 아이디어 5개를 만들었습니다');
    return true;
  }
  function refreshIdeas() {
    var btn = $('btnGhRefresh');
    if (S.running) { toast('회의가 진행 중입니다'); return; }
    if (btn.disabled) return;
    btn.disabled = true;
    var oldLabel = btn.textContent;
    btn.textContent = '↻ 깃허브 인기순위 조회 중…';
    var base = (IDEAS && IDEAS.ideas) ? IDEAS.ideas.slice() : [];
    var work = liveGhTop()
      .then(function () {
        var repos = GH.items.slice();
        if (!repos.length) throw new Error('NO_REPOS');
        if (!S.key) return { ideas: localIdeas(repos, base), ai: false };
        return buildAiIdeas(repos, base).then(function (list) {
          if (!list.length) throw new Error('EMPTY_AI');
          return { ideas: list, ai: true };
        }, function () {
          return { ideas: localIdeas(repos, base), ai: false };
        });
      })
      .then(function (r) {
        if (!applyFreshIdeas(r.ideas, base, r.ai, GH.live)) throw new Error('NO_IDEAS');
      })
      .catch(function () {
        var repos = GH.items.slice();
        if (repos.length) applyFreshIdeas(localIdeas(repos, base), base, false, GH.live, true);
        else toast('깃허브 인기순위를 불러오지 못했습니다 · 잠시 뒤 다시 시도해 주세요');
      });
    function finish() {
      btn.disabled = false;
      btn.textContent = oldLabel;
    }
    work.then(finish, finish);
  }

  /* ---------------- debate ---------------- */
  function setProgress(step, msg, pct) {
    $('pmsg').textContent = msg;
    var P = Math.max(0, Math.min(100, pct));
    $('pbar').style.width = P + '%';
    ['st1', 'st2', 'st3'].forEach(function (id, i) {
      var n = $(id);
      n.classList.remove('on', 'done');
      if (i < step) n.classList.add('done');
      if (i === step) n.classList.add('on');
      var fill = n.querySelector('.rline i');
      if (fill) fill.style.width = (i < step ? 100 : i === step ? Math.max(8, Math.min(100, P)) : 0) + '%';
    });
  }
  function badgeOf(a) {
    if (!a.stance) return '<span class="abadge pend">발언 대기</span>';
    if (a.stance === '신규구축') return '<span class="abadge new">신규 구축</span>';
    if (a.stance === '기존수정') return '<span class="abadge mod">기존 수정</span>';
    if (a.stance === '보류') return '<span class="abadge hold">보류</span>';
    return '<span class="abadge pend">' + esc(a.stance) + '</span>';
  }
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
      if (a.stance && a.target && a.stance === '기존수정') {
        var t = el('p', 'hint', '대상 앱: ' + a.target);
        t.style.marginTop = '7px';
        card.appendChild(t);
        var al = appLinkNode(a.target, '앱 열기');
        if (al) card.appendChild(al);
      }
      if (a.score) {
        var sc = el('div', 'ascore');
        for (var i = 1; i <= 5; i++) sc.appendChild(el('i', i <= a.score ? 'on' : ''));
        sc.appendChild(el('span', null, '효용 ' + a.score + '/5'));
        card.appendChild(sc);
      }
      box.appendChild(card);
    });
  }
  function showDebateShell() {
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbTopic').textContent = S.cur ? S.cur.topic : '아직 회의가 없습니다';
    $('dbMeta').textContent = S.cur
      ? (S.cur.at + ' · ' + (S.cur.deep ? '2라운드 심화' : '1라운드') + (S.cur.preset ? ' · 사전 회의' : '') + (S.cur.condition ? ' · 조건 재토론' : ''))
      : '';
  }

  /* ---------------- Gemini ---------------- */
  function fetchOnce(model, key, prompt, cfg) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
    var body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: Object.assign({ temperature: 0.45, maxOutputTokens: 1400, topP: 0.9 }, cfg || {})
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
  function inventoryBlock() {
    return APPS.map(function (a, i) {
      return (i + 1) + '. ' + a.name + ' (' + a.path + ' · ' + a.domain + ' · ' + a.auto + ') — ' + a.role;
    }).join('\n');
  }
  function baseRules() {
    return [
      '너는 한국어로 쓰는 앱 기획 위원회의 위원이다. 읽는 사람은 안드로이드 갤럭시 한 대로 생활·업무·투자·학습을 관리하는 개인이다.',
      '환경: 390px 세로 화면, 단일 HTML 정적 페이지 + localStorage, GitHub Pages 배포, 홈 화면 PWA 설치(앱 설치 또는 웹페이지 바로가기 선택). Gemini API 키는 브라우저에 저장해 직접 호출한다.',
      '평가 가중치(모든 위원·관리자 공통, 반드시 지킨다): ① 실용성 — 하루·한 번에 실제로 줄어드는 시간이 얼마인가를 가장 먼저 본다. ② 트렌드·신기술 — 최근 AI·오픈소스·자동화 방식으로 더 적은 수고에 되는가. ③ 비용효율(ROI) — Gemini 호출 횟수·유지보수 시간 대비 체감 효용이 남는가. 세 가지를 함께 검토하되 ①이 약하면 ③이 좋아도 만들지 말라고 말한다. ①이 강하고 ②가 붙으면 적극 권고한다.',
      '원칙:',
      '1) 보유 앱과 기능이 겹치면 신규 구축이 아니라 기존 앱 수정으로 판정한다.',
      '2) 비용은 Gemini 호출 횟수·무료 한도와 사람이 직접 갱신해야 하는 데이터 양으로 따진다.',
      '3) 확인되지 않은 서비스·모델 이름을 지어내지 말고 "확인 필요"라고 쓴다.',
      '4) 개인 식별정보(실명·연락처·계좌·회사명)는 쓰지 않는다.',
      '5) 문장은 짧게. 형식은 지정된 JSON만 출력한다.'
    ].join('\n');
  }
  function agentPrompt(agent, topic, ctx) {
    return [
      baseRules(),
      '',
      '[의뢰 주제]',
      topic,
      '',
      priorBlock(ctx),
      '[보유 앱 ' + APPS.length + '종]',
      inventoryBlock(),
      '',
      '[너의 역할] ' + agent.name + ' — ' + agent.sub,
      agent.ask,
      '판단할 때 ① 실용성(줄어드는 시간)을 먼저 재고, ② 트렌드·신기술 접목 가능성, ③ 비용효율(ROI) 순으로 근거에 드러낸다.',
      '',
      '[출력] 아래 JSON만. 다른 말은 쓰지 않는다.',
      '{"stance":"신규구축|기존수정|보류","target":"기존 앱 이름(기존수정일 때만, 아니면 빈 문자열)","headline":"30자 이내 한 줄 결론","points":["45자 이내 근거","45자 이내 근거","45자 이내 근거"],"score":1}',
      'score는 1~5 정수(5=효용이 가장 크고 근거가 분명함).'
    ].join('\n');
  }
  function priorBlock(ctx) {
    if (!ctx) return '';
    var L = [];
    if (ctx.prior) {
      L.push('[직전 토론 — 같은 주제로 이미 낸 판단]');
      (ctx.prior.agents || []).forEach(function (a) {
        L.push('- ' + a.name + ' [' + (a.stance || '') + (a.target ? ' · ' + a.target : '') + '] ' + (a.headline || '') +
          ((a.points && a.points.length) ? ' / ' + a.points.join(' ') : ''));
      });
      if (ctx.prior.mgr) {
        L.push('- 관리자 권고: ' + ctx.prior.mgr.rec.title + ' (' + ctx.prior.mgr.rec.kind + (ctx.prior.mgr.rec.target ? ' · ' + ctx.prior.mgr.rec.target : '') + ')');
        if (ctx.prior.mgr.summary) L.push('  요지: ' + ctx.prior.mgr.summary);
      }
      L.push('');
    }
    if (ctx.condition) {
      L.push('[추가 조건] ' + ctx.condition);
      L.push('이 조건은 사용자가 새로 붙인 것으로 반드시 지킨다. 직전 판단을 출발점으로 삼되, 조건 때문에 성립하지 않는 부분은 분명히 지적하고 필요한 만큼 입장을 바꿘다.');
      L.push('');
    }
    return L.join('\n');
  }
  var AGENT_SCHEMA = {
    type: 'object',
    properties: {
      stance: { type: 'string', enum: ['신규구축', '기존수정', '보류'] },
      target: { type: 'string' },
      headline: { type: 'string' },
      points: { type: 'array', items: { type: 'string' } },
      score: { type: 'integer' }
    },
    required: ['stance', 'target', 'headline', 'points', 'score']
  };
  function rebutPrompt(agent, topic, agents, ctx) {
    var others = agents.filter(function (x) { return x.id !== agent.id; }).map(function (x) {
      return '- ' + x.name + ' [' + x.stance + (x.target ? ' · ' + x.target : '') + '] ' + x.headline + ' / ' + (x.points || []).join(' ');
    }).join('\n');
    return [
      baseRules(),
      '',
      '[의뢰 주제]', topic,
      '',
      ctx && ctx.condition ? '[추가 조건] ' + ctx.condition + '\n' : '',
      '[1라운드 다른 위원들의 주장]', others,
      '',
      '[너의 1라운드 주장] ' + agent.stance + (agent.target ? ' · ' + agent.target : '') + ' — ' + agent.headline + ' / ' + (agent.points || []).join(' '),
      '',
      '[요구] 다른 위원의 주장 중 가장 약한 지점 하나를 골라 반박하거나, 반박할 것이 없으면 그 이유를 쓴다. 그 뒤 자기 입장을 유지할지 수정할지 정한다. 서로 같은 말을 반복하지 않는다.',
      '너의 역할: ' + agent.name + ' — ' + agent.ask,
      '',
      '[출력] JSON만.',
      '{"position":"유지|수정","stance":"신규구축|기존수정|보류","target":"기존 앱 이름 또는 빈 문자열","rebut":"80자 이내"}'
    ].join('\n');
  }
  var REBUT_SCHEMA = {
    type: 'object',
    properties: {
      position: { type: 'string', enum: ['유지', '수정'] },
      stance: { type: 'string', enum: ['신규구축', '기존수정', '보류'] },
      target: { type: 'string' },
      rebut: { type: 'string' }
    },
    required: ['position', 'stance', 'target', 'rebut']
  };
  function managerPrompt(topic, agents, deep, ctx) {
    var body = agents.map(function (a) {
      return '### ' + a.name + ' [' + a.stance + (a.target ? ' · ' + a.target : '') + '] 효용 ' + (a.score || 3) + '/5\n' +
        a.headline + '\n' + (a.points || []).map(function (p) { return '- ' + p; }).join('\n') +
        (a.rebut ? '\n(2R ' + (a.changed ? '입장 수정' : '반박') + ') ' + a.rebut : '');
    }).join('\n\n');
    return [
      baseRules(),
      '',
      '[의뢰 주제]', topic,
      '',
      priorBlock(ctx),
      '[보유 앱 ' + APPS.length + '종]', inventoryBlock(),
      '',
      '[위원회 토론 전문]', body,
      '',
      '[요구] 너는 프로덕트 총괄 관리자다. 위 토론을 종합해 결정한다.',
      '평가 순서는 ① 실용성(줄어드는 시간) → ② 트렌드·신기술 접목 → ③ 비용효율(ROI)이다. 세 기준을 reasoning에 각각 드러내고, ①이 약한 안은 ③이 좋아도 권고하지 않는다.',
      ctx && ctx.condition ? '[추가 조건] ' + ctx.condition + ' — 이 조건을 반드시 만족해야 한다. 조건을 만족하는 안이 없으면 kind="보류"로 결론내고 그 이유를 summary에 쓴다.' : '',
      '- summary: 3~4문장. 무엇으로 모였고 무엇이 쟁점이었는지.',
      '- reasoning: 결정 근거 3개(각 45자 이내).',
      '- recommendation: 최종 권고안 1개. title(25자 이내), kind(신규구축|기존수정|보류), target(수정이면 앱 이름), effect(기대 효과 1문장), scope(구현 범위 1문장, 화면·탭 수 포함), cost(비용·유지비 1문장).',
      '- alternatives: 대안 2개. 각각 recommendation과 다른 방향이어야 하고 같은 형식을 쓴다. 하나는 범위를 줄인 안, 하나는 범위를 넓힌 안이 좋다.',
      '- confidence: 1~5 정수. next: 다음에 확인할 것 1문장.',
      '숫자·앱 이름은 제공된 목록과 일치해야 한다. 사실이 불확실하면 "확인 필요"라고 쓴다.',
      '',
      '[출력] JSON만.'
    ].join('\n');
  }
  var OPT_PROPS = {
    type: 'object',
    properties: {
      title: { type: 'string' }, kind: { type: 'string', enum: ['신규구축', '기존수정', '보류'] },
      target: { type: 'string' }, effect: { type: 'string' }, scope: { type: 'string' }, cost: { type: 'string' }
    },
    required: ['title', 'kind', 'target', 'effect', 'scope', 'cost']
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

  /* ---------------- normalize model output ---------------- */
  function normStance(v) {
    var s = String(v || '').replace(/\s/g, '');
    if (s.indexOf('보류') >= 0) return '보류';
    if (s.indexOf('수정') >= 0) return '기존수정';
    if (s.indexOf('신규') >= 0) return '신규구축';
    return '신규구축';
  }
  function normAgent(j) {
    var st = normStance(j && j.stance);
    var pts = (j && Array.isArray(j.points)) ? j.points : [];
    return {
      stance: st,
      target: st === '기존수정' ? String((j && j.target) || '').trim() : '',
      headline: String((j && j.headline) || '').trim(),
      points: pts.slice(0, 4).map(function (p) { return String(p).trim(); }).filter(Boolean),
      score: Math.max(1, Math.min(5, parseInt(j && j.score, 10) || 3))
    };
  }
  function normOpt(o, fallbackKind) {
    o = o || {};
    var raw = String(o.kind || '');
    var kind = raw.indexOf('보류') >= 0 ? '보류'
      : raw.indexOf('수정') >= 0 ? '기존수정'
      : raw.indexOf('신규') >= 0 ? '신규구축'
      : (fallbackKind || '신규구축');
    return {
      title: String(o.title || '제목 없음').trim(),
      kind: kind,
      target: String(o.target || '').trim(),
      effect: String(o.effect || '').trim(),
      scope: String(o.scope || '').trim(),
      cost: String(o.cost || '').trim()
    };
  }
  function normMgr(j) {
    j = j || {};
    var alts = Array.isArray(j.alternatives) ? j.alternatives.slice(0, 2) : [];
    while (alts.length < 2) alts.push({});
    return {
      summary: String(j.summary || '').trim(),
      reasoning: (Array.isArray(j.reasoning) ? j.reasoning : []).slice(0, 4).map(function (r) { return String(r).trim(); }),
      rec: normOpt(j.recommendation, '신규구축'),
      alts: [normOpt(alts[0], '기존수정'), normOpt(alts[1], '보류')],
      confidence: Math.max(1, Math.min(5, parseInt(j.confidence, 10) || 3)),
      next: String(j.next || '').trim()
    };
  }

  /* ---------------- run ---------------- */
  function startDebate() {
    var topic = ($('topic').value || '').trim();
    if (topic.length < 4) { toast('해결하고 싶은 문제를 한 줄 이상 적어 주세요'); $('topic').focus(); return; }
    if (!S.key) {
      toast('Gemini API 키를 먼저 저장해 주세요');
      showTab('set');
      $('keyInput').focus();
      return;
    }
    runDebate(topic, S.deep, null);
  }

  function runDebate(topic, deep, preset, ctx) {
    if (S.running) { toast('이미 회의가 진행 중입니다'); return; }
    S.running = true; S.abort = false;
    var cond = ctx && ctx.condition ? String(ctx.condition).trim() : '';
    var priorConds = (ctx && ctx.prior && Array.isArray(ctx.prior.conds)) ? ctx.prior.conds.slice()
      : (ctx && ctx.prior && ctx.prior.condition ? [ctx.prior.condition] : []);
    S.cur = {
      topic: topic, deep: !!deep, preset: !!preset, at: nowText(), model: '',
      condition: cond, conds: priorConds.concat(cond ? [cond] : []),
      agents: AGENTS.map(function (a) {
        return { id: a.id, name: a.name, sub: a.sub, ico: a.ico, stance: '', target: '', headline: '', points: [], score: 0, rebut: '', changed: false, position: '' };
      }),
      mgr: null, decided: ''
    };
    ['mgrCard', 'decBar', 'condPanel', 'doneCard', 'debateActs', 'dbErr'].forEach(function (id) { $(id).classList.add('hidden'); });
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) { b.classList.remove('picked'); });
    $('dbErr').innerHTML = '';
    showTab('debate');
    showDebateShell();
    renderAgents();
    $('mgrCard').classList.add('hidden');
    $('dbMeta').textContent = S.cur.at + ' · ' + (deep ? '2라운드 심화' : '1라운드') + (preset ? ' · 사전 회의' : '') + (cond ? ' · 조건 재토론' : '');
    var total = 5 * (deep ? 2 : 1) + 1;
    var done = 0;
    function prog(msg, step) {
      done++;
      setProgress(step, msg, Math.round(done / total * 100));
    }
    setProgress(0, '1라운드 · 다섯 위원이 각자 의견을 정리합니다…', 2);

    var seq = Promise.resolve();
    AGENTS.forEach(function (def, idx) {
      seq = seq.then(function () {
        if (S.abort) throw new Error('ABORT');
        setProgress(0, '1라운드 · ' + def.name + ' 발언 중… (' + (idx + 1) + '/5)', Math.round(done / total * 100));
        return askJson(agentPrompt(def, topic, ctx), AGENT_SCHEMA, { temperature: 0.45, maxOutputTokens: 700 })
          .then(function (r) {
            var na = normAgent(r.json);
            Object.assign(S.cur.agents[idx], na, { st: 1 });
            if (r.model) S.cur.model = r.model;
            renderAgents();
            prog('1라운드 · ' + def.name + ' 완료', 0);
          });
      });
    });

    if (deep) {
      seq = seq.then(function () {
        setProgress(1, '2라운드 · 서로의 주장에 반박합니다…', Math.round(done / total * 100));
      });
      AGENTS.forEach(function (def, idx) {
        seq = seq.then(function () {
          if (S.abort) throw new Error('ABORT');
          setProgress(1, '2라운드 · ' + def.name + ' 반박 준비… (' + (idx + 1) + '/5)', Math.round(done / total * 100));
          return askJson(rebutPrompt(def, topic, S.cur.agents, ctx), REBUT_SCHEMA, { temperature: 0.5, maxOutputTokens: 420 })
            .then(function (r) {
              var a = S.cur.agents[idx];
              var j = r.json || {};
              a.rebut = String(j.rebut || '').trim();
              a.position = String(j.position || '유지');
              var nst = normStance(j.stance || a.stance);
              a.changed = nst !== a.stance;
              a.stance = nst;
              a.target = nst === '기존수정' ? String(j.target || a.target || '').trim() : '';
              if (r.model) S.cur.model = r.model;
              renderAgents();
              prog('2라운드 · ' + def.name + ' 완료', 1);
            });
        });
      });
    }

    seq = seq.then(function () {
      setProgress(2, '관리자 · 최종 권고안과 대안 2개를 정리합니다…', Math.round(done / total * 100));
      return askJson(managerPrompt(topic, S.cur.agents, deep, ctx), MGR_SCHEMA, { temperature: 0.4, maxOutputTokens: 1800 });
    }).then(function (r) {
      if (r.model) S.cur.model = r.model;
      S.cur.mgr = normMgr(r.json);
      renderManager();
      done = total;
      setProgress(3, '결정 완료 · 최종 권고안을 채택하거나 대안을 고르세요', 100);
      S.running = false;
      $('debateActs').classList.remove('hidden');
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
      d.innerHTML = '<b>토론을 중단했습니다.</b> 다시 소집하려면 의뢰 화면에서 시작해 주세요.';
      $('pmsg').textContent = '중단됨';
    } else if (err && (err.code === 'NO_KEY' || err.message === 'NO_KEY')) {
      d.innerHTML = '<b>Gemini API 키가 없습니다.</b> 설정에서 키를 저장하거나, 의뢰 화면의 사전 회의 2건으로 흐름을 먼저 볼 수 있습니다.';
      $('pmsg').textContent = '키 필요';
    } else if (err && err.message === 'KEY_OR_REQUEST') {
      d.innerHTML = '<b>키 또는 요청이 거부되었습니다(400/403).</b> 키가 올바른지, 해당 모델 사용이 허용되는지 확인해 주세요.<br>모델: ' +
        ((err.tried || []).map(function (t) { return esc(t.model) + '(' + esc(t.status) + ')'; }).join(' · '));
      $('pmsg').textContent = '요청 거부';
    } else if (err && err.message === 'ALL_FAILED') {
      d.innerHTML = '<b>모든 모델 호출이 실패했습니다.</b><br>' +
        ((err.tried || []).map(function (t) { return esc(t.model) + ' · ' + esc(t.status || '요청 실패'); }).join('<br>')) +
        '<br>잠시 뒤 다시 시도하거나, 의뢰 화면의 사전 회의를 열어 보세요.';
      $('pmsg').textContent = '호출 실패';
    } else {
      d.innerHTML = '<b>회의를 마치지 못했습니다.</b> ' + esc((err && err.message) || '알 수 없는 오류') +
        '<br>JSON 응답이 깨졌다면 같은 주제로 한 번 더 시도해 주세요.';
      $('pmsg').textContent = '일부 실패';
    }
    box.appendChild(d);
    // 이미 나온 위원 발언은 남기고 관리자 카드만 열지 않는다.
    if (S.cur && S.cur.mgr) renderManager();
    $('debateActs').classList.remove('hidden');
  }

  function kindText(kind) { return kind === '신규구축' ? '신규 구축' : kind === '기존수정' ? '기존 앱 수정' : '보류'; }
  function kindClass(kind) { return kind === '신규구축' ? 'new' : kind === '기존수정' ? 'mod' : 'hold'; }
  function optionCard(o, tag, cls) {
    var card = el('div', ('opt ' + cls).trim());
    var head = el('div', 'ohead');
    head.appendChild(el('div', 'otag', tag));
    var b = el('span', 'abadge ' + kindClass(o.kind), kindText(o.kind));
    head.appendChild(b);
    card.appendChild(head);
    card.appendChild(el('p', 'otitle', o.title));

    function row(label, val) {
      if (!val) return;
      var r = el('div', 'orow');
      r.appendChild(el('em', null, label));
      r.appendChild(el('span', null, val));
      card.appendChild(r);
    }
    row('대상', o.target);
    row('기대효과', o.effect);
    row('구현범위', o.scope);
    row('비용·유지', o.cost);
    if (o.kind === '기존수정' && o.target) {
      var apLink = appLinkNode(o.target, '대상 앱 열기');
      if (apLink) {
        var ap = findApp(o.target);
        if (ap && appFeat(ap)) {
          var fl = el('p', 'hint', '기존 기능: ' + appFeat(ap));
          fl.style.marginTop = '7px';
          card.appendChild(fl);
        }
        card.appendChild(apLink);
      }
    }

    var pick = el('button', 'opick', '이 안으로 결정');
    pick.type = 'button';
    pick.setAttribute('data-pick', o.which);
    pick.addEventListener('click', function () { decide(o.which); });
    card.appendChild(pick);
    return card;
  }
  function renderManager() {
    if (!S.cur || !S.cur.mgr) return;
    var m = S.cur.mgr;
    $('mgrTitle').textContent = m.rec.title;
    $('mgrSum').textContent = m.summary;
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
    var rec = Object.assign({}, m.rec, { which: 'rec' });
    var a1 = Object.assign({}, m.alts[0], { which: 'alt1' });
    var a2 = Object.assign({}, m.alts[1], { which: 'alt2' });
    box.appendChild(optionCard(rec, '최종 권고안', 'rec'));
    box.appendChild(optionCard(a1, '대안 1', ''));
    box.appendChild(optionCard(a2, '대안 2', ''));
    if (m.next) {
      var n = el('p', 'hint', '다음 확인: ' + m.next);
      box.appendChild(n);
    }
    $('mgrCard').classList.remove('hidden');
    $('decBar').classList.remove('hidden');
  }

  /* ---------------- decision ---------------- */
  function pickOption(which) {
    var m = S.cur.mgr;
    if (which === 'rec') return Object.assign({ which: which }, m.rec);
    if (which === 'alt1') return Object.assign({ which: which }, m.alts[0]);
    if (which === 'alt2') return Object.assign({ which: which }, m.alts[1]);
    return {
      which: 'hold', title: '보류 — 지금은 만들지 않는다', kind: '보류', target: '',
      effect: '이번 결정에서는 작업을 시작하지 않고 기록만 남긴다.',
      scope: '재검토 시 주제부터 다시 토론. 보관함에 당시 근거가 남는다.',
      cost: '0원. 미루는 동안 같은 문제가 반복되면 그만큼 시간이 계속 든다.'
    };
  }
  var PICK_LABEL = { rec: '최종 권고안 채택', alt1: '대안 1 선택', alt2: '대안 2 선택', hold: '보류' };

  function decide(which) {
    if (!S.cur || !S.cur.mgr) { toast('아직 관리자 결정이 없습니다'); return; }
    var choice = pickOption(which);
    S.cur.decided = which;
    var rec = {
      id: uid(), at: Date.now(), atText: nowText(), topic: S.cur.topic, debateAt: S.cur.at,
      deep: S.cur.deep, preset: S.cur.preset, model: S.cur.model,
      condition: S.cur.condition || '', conds: S.cur.conds || [],
      pick: which, pickLabel: PICK_LABEL[which], choice: choice,
      mgr: S.cur.mgr,
      agents: S.cur.agents.map(function (a) {
        return { id: a.id, name: a.name, stance: a.stance, target: a.target, headline: a.headline, score: a.score, rebut: a.rebut, changed: a.changed };
      })
    };
    // 같은 회의를 다시 고르면 새 기록을 만들지 않고 그 결정을 바꾼다.
    S.log = S.log.filter(function (x) { return x.debateAt !== rec.debateAt; });
    S.log.unshift(rec);
    saveLog();
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) {
      b.classList.toggle('picked', b.getAttribute('data-pick') === which);
    });
    renderDone(rec);
    toast(which === 'hold' ? '보류로 기록했습니다' : '결정을 보관함에 저장했습니다');
  }

  function requestText(rec) {
    var c = rec.choice;
    var L = [];
    if (c.kind === '보류') {
      L.push('[보류 기록] ' + c.title);
      L.push('');
      L.push('- 주제: ' + rec.topic);
      if (rec.condition) L.push('- 추가 조건: ' + rec.condition);
      L.push('- 판단: ' + (rec.mgr && rec.mgr.summary ? rec.mgr.summary : '지금은 만들지 않는다.'));
      if (rec.mgr && rec.mgr.next) L.push('- 재검토 조건: ' + rec.mgr.next);
      L.push('- 당시 검토한 대안: ' + ((rec.mgr && rec.mgr.alts) || []).map(function (a) { return a.title; }).join(' / '));
      L.push('');
      L.push('지아나, 이 건은 보류로 두고 조건이 갖춰지면 다시 꺼내줘.');
      return L.join('\n');
    }
    L.push('[제작 요청] ' + c.title);
    L.push('');
    L.push('- 구분: ' + (c.kind === '기존수정' ? '기존 앱 수정' + (c.target ? ' (대상: ' + c.target + ')' : '') : '신규 구축'));
    if (c.kind === '기존수정' && c.target) {
      var ap = findApp(c.target);
      if (ap) {
        L.push('- 기존 앱 주소: ' + appUrl(ap));
        if (appFeat(ap)) L.push('- 기존 기능: ' + appFeat(ap));
        L.push('- 방식: 새로 만들지 말고 이 앱에 이어 붙인다. 기존 탭·저장 데이터는 그대로 두고 깨지지 않게 한다.');
      }
    }
    L.push('- 해결할 문제: ' + rec.topic);
    if (rec.condition) L.push('- 추가 조건: ' + rec.condition);
    if (c.effect) L.push('- 기대 효과: ' + c.effect);
    if (c.scope) L.push('- 구현 범위: ' + c.scope);
    if (c.cost) L.push('- 비용·유지: ' + c.cost);
    if (rec.mgr && rec.mgr.summary) L.push('- 위원회 판단: ' + rec.mgr.summary);
    if (rec.mgr && rec.mgr.next) L.push('- 먼저 확인할 것: ' + rec.mgr.next);
    L.push('');
    L.push('- 필수 조건: 390px 모바일 단일 화면(가로 넘침 0), 맥킨지 블랙&그린 톤, 그린 글씨 #34E0A1 12px 이상·주요 수치 21px 이상, 맞춤형 아이콘(180/192/512), Chrome에서 "앱 설치"와 "웹페이지 바로가기"를 함께 고를 수 있는 PWA(manifest.json, sw.js 없음), 데이터는 localStorage, GitHub Pages 배포.');
    L.push('- 검증: 390×844에서 콘솔 에러 0·가로 오버플로 0을 확인하고 라이브 스크린샷까지 보내줘.');
    L.push('');
    L.push('지아나, 이대로 만들어줘.');
    return L.join('\n');
  }

  function renderDone(rec) {
    $('doneCard').classList.remove('hidden');
    $('doneTitle').textContent = PICK_LABEL[rec.pick] + ' · ' + rec.choice.title;
    var sub = rec.choice.kind === '보류'
      ? '보류로 기록했습니다. 조건이 갖춰지면 보관함에서 꺼내 다시 토론할 수 있습니다.'
      : (rec.choice.kind === '기존수정' && rec.choice.target ? '대상: ' + rec.choice.target + ' · ' : '') + '요청문을 복사해 지아나에게 보내면 바로 제작을 시작할 수 있습니다.';
    $('doneSub').textContent = sub;
    var dl = $('doneAppLink');
    dl.innerHTML = '';
    if (rec.choice.kind === '기존수정' && rec.choice.target) {
      var node = appLinkNode(rec.choice.target, '대상 앱 열기');
      if (node) dl.appendChild(node);
    }
    $('reqText').value = requestText(rec);
    $('doneCard').setAttribute('data-rec', rec.id);
  }

  /* ---------------- preset ---------------- */
  function openPreset(p) {
    if (S.running) { toast('회의가 진행 중입니다'); return; }
    S.cur = {
      topic: p.topic, deep: !!p.deep, preset: true, at: nowText(), model: '사전 회의',
      agents: AGENTS.map(function (def) {
        var s = (p.agents || []).filter(function (x) { return x.id === def.id; })[0] || {};
        return {
          id: def.id, name: def.name, sub: def.sub, ico: def.ico,
          stance: s.stance || '신규구축', target: s.target || '', headline: s.headline || '',
          points: s.points || [], score: s.score || 3, rebut: s.rebut || '',
          changed: !!s.rebut && s.position === '수정', position: s.position || ''
        };
      }),
      mgr: {
        summary: p.manager.summary, reasoning: p.manager.reasoning,
        rec: Object.assign({}, p.manager.rec), alts: p.manager.alts.map(function (a) { return Object.assign({}, a); }),
        confidence: p.manager.confidence, next: p.manager.next
      },
      decided: ''
    };
    ['doneCard', 'debateActs', 'dbErr'].forEach(function (id) { $(id).classList.add('hidden'); });
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) { b.classList.remove('picked'); });
    $('dbErr').innerHTML = '';
    showTab('debate');
    showDebateShell();
    $('dbMeta').textContent = '사전 회의 · ' + p.tag + ' · ' + (p.deep ? '2라운드' : '1라운드');
    renderAgents();
    renderManager();
    setProgress(3, '사전 회의 · API 키 없이 보는 예시입니다', 100);
    $('decBar').classList.remove('hidden');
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
      var head = el('div', 'lhead');
      head.appendChild(el('span', 'ltag', rec.pickLabel + ' · ' + kindText(rec.choice.kind)));
      head.appendChild(el('span', 'ldate', rec.atText));
      b.appendChild(head);
      b.appendChild(el('b', null, rec.choice.title));
      b.appendChild(el('span', 'lsub', rec.topic));
      b.addEventListener('click', function () { showShelfDetail(rec, b); });
      box.appendChild(b);
    });
    $('shelfDetail').classList.add('hidden');
  }
  function showShelfDetail(rec, btn) {
    var d = $('shelfDetail');
    d.innerHTML = '';
    d.classList.remove('hidden');
    var wrap = el('div', 'dtl');
    wrap.appendChild(el('div', 'ltag', rec.pickLabel + ' · ' + kindText(rec.choice.kind)));
    var h = el('h4', null, rec.choice.title);
    h.style.marginTop = '5px';
    wrap.appendChild(h);
    wrap.appendChild(el('p', null, rec.topic));
    var meta = el('p', null, rec.atText + (rec.preset ? ' · 사전 회의' : (rec.model ? ' · ' + rec.model : '')) +
      (rec.deep ? ' · 2라운드' : ' · 1라운드') + (rec.condition ? ' · 조건 재토론' : ''));
    wrap.appendChild(meta);
    if (rec.condition) {
      var cq = el('p', 'hint', '추가 조건: ' + rec.condition);
      cq.style.marginTop = '4px';
      wrap.appendChild(cq);
    }
    if (rec.choice.kind === '기존수정' && rec.choice.target) {
      var node = appLinkNode(rec.choice.target, '대상 앱 열기');
      if (node) wrap.appendChild(node);
    }
    var ta = el('textarea', 'reqbox');
    ta.readOnly = true;
    ta.value = requestText(rec);
    ta.setAttribute('aria-label', '이 결정의 제작 요청문');
    wrap.appendChild(ta);
    var acts = el('div', 'acts');
    var cp = el('button', 'btn pri', '제작 요청문 복사');
    cp.type = 'button';
    cp.addEventListener('click', function () {
      copyText(ta.value).then(function (ok) { toast(ok ? '제작 요청문을 복사했습니다' : '복사가 막혔습니다. 요청문을 길게 눌러 복사해 주세요'); });
    });
    var dl = el('button', 'btn danger', '이 결정 삭제');
    dl.type = 'button';
    dl.addEventListener('click', function () {
      S.log = S.log.filter(function (x) { return x.id !== rec.id; });
      saveLog(); renderShelf(); toast('결정을 삭제했습니다');
    });
    acts.appendChild(cp);
    acts.appendChild(dl);
    wrap.appendChild(acts);
    d.appendChild(wrap);
    d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------------- 조건 추가 재토론 ---------------- */
  function submitCondition() {
    if (!S.cur || !S.cur.mgr) { toast('먼저 관리자 결정이 있어야 합니다'); return; }
    if (S.running) { toast('이미 회의가 진행 중입니다'); return; }
    var v = ($('condInput').value || '').trim();
    if (v.length < 2) { toast('추가 조건을 한 줄 적어 주세요'); $('condInput').focus(); return; }
    if (!S.key) { toast('Gemini API 키를 먼저 저장해 주세요'); showTab('set'); $('keyInput').focus(); return; }
    var prior = {
      topic: S.cur.topic,
      agents: S.cur.agents,
      mgr: S.cur.mgr,
      condition: S.cur.condition || '',
      conds: (S.cur.conds || []).slice()
    };
    $('condPanel').classList.add('hidden');
    runDebate(S.cur.topic, false, null, { condition: v, prior: prior });
  }

  /* ---------------- 보관함 JSON 불러오기 ---------------- */
  function safeMgr(m) {
    if (!m || typeof m !== 'object') return null;
    return {
      summary: String(m.summary || ''),
      reasoning: Array.isArray(m.reasoning) ? m.reasoning.map(function (r) { return String(r); }) : [],
      rec: (m.rec && typeof m.rec === 'object') ? m.rec : { title: '', kind: '신규구축', target: '', effect: '', scope: '', cost: '' },
      alts: Array.isArray(m.alts) ? m.alts : [],
      confidence: parseInt(m.confidence, 10) || 3,
      next: String(m.next || '')
    };
  }
  function normalizeRecord(r) {
    var c = (r && r.choice) || {};
    var raw = String(c.kind || '');
    var kind = raw.indexOf('수정') >= 0 ? '기존수정' : raw.indexOf('보류') >= 0 ? '보류' : '신규구축';
    var pick = ['rec', 'alt1', 'alt2', 'hold'].indexOf(r.pick) >= 0 ? r.pick : 'rec';
    var at = parseInt(r.at, 10);
    if (!at || isNaN(at)) at = Date.now();
    var cond = String(r.condition || '');
    return {
      id: String(r.id || uid()),
      at: at,
      atText: String(r.atText || ''),
      topic: String(r.topic || ''),
      debateAt: String(r.debateAt || ''),
      deep: !!r.deep, preset: !!r.preset,
      model: String(r.model || ''),
      condition: cond,
      conds: Array.isArray(r.conds) ? r.conds.map(function (x) { return String(x); }) : (cond ? [cond] : []),
      pick: pick,
      pickLabel: String(r.pickLabel || PICK_LABEL[pick] || '최종 권고안 채택'),
      choice: {
        which: pick,
        title: String(c.title || '제목 없음'),
        kind: kind,
        target: String(c.target || ''),
        effect: String(c.effect || ''),
        scope: String(c.scope || ''),
        cost: String(c.cost || '')
      },
      mgr: safeMgr(r.mgr),
      agents: Array.isArray(r.agents) ? r.agents : []
    };
  }
  function importLogFile(file) {
    var fr = new FileReader();
    fr.onerror = function () { toast('파일을 읽지 못했습니다'); };
    fr.onload = function () {
      var data;
      try { data = JSON.parse(String(fr.result || '')); } catch (e) { toast('JSON 형식이 아닙니다'); return; }
      var items = Array.isArray(data) ? data
        : (data && Array.isArray(data.items)) ? data.items
        : (data && Array.isArray(data.log)) ? data.log : null;
      if (!items) { toast('App Council 백업 파일이 아닙니다'); return; }
      var added = 0, skipped = 0;
      items.forEach(function (r) {
        if (!r || typeof r !== 'object' || !r.choice || !r.choice.title) { skipped++; return; }
        var dup = S.log.some(function (x) {
          return (r.id && x.id === r.id) || !!(r.debateAt && x.debateAt && x.debateAt === r.debateAt);
        });
        if (dup) { skipped++; return; }
        S.log.push(normalizeRecord(r));
        added++;
      });
      S.log.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      var over = Math.max(0, S.log.length - 60);
      if (over) S.log = S.log.slice(0, 60);
      saveLog();
      showTab('shelf');
      renderShelf();
      var msg = added ? added + '건을 복원했습니다' : '새로 복원할 결정이 없습니다';
      if (skipped) msg += ' · 중복·형식 오류 ' + skipped + '건 건너뜀';
      if (over) msg += ' · 저장 한도 60건 초과 ' + over + '건 제외';
      toast(msg);
    };
    fr.readAsText(file, 'utf-8');
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    $('keyInput').value = '';
    $('keyInput').placeholder = S.key ? '새 키로 교체하려면 입력' : 'AIza...';
    $('keyState').textContent = S.key
      ? ((S.keyNote ? '가져온 키' : '저장됨') + ' · ' + S.key.slice(0, 6) + '…' + S.key.slice(-4))
      : '저장된 키 없음';
    var sh = $('keyShareState');
    if (sh) sh.textContent = shareStateText();
    var chain = $('chainList');
    chain.innerHTML = '';
    MODELS.forEach(function (m, i) {
      var li = el('li');
      li.appendChild(el('em', null, String(i + 1)));
      li.appendChild(el('span', null, m));
      var st = S.lastTest[m];
      var note = el('span', null, st ? (st.ok ? '성공' : ('실패 ' + (st.status || ''))) : '대기');
      li.appendChild(note);
      chain.appendChild(li);
    });
    $('swDeep2').classList.toggle('on', S.deep);
    $('swDeep2').setAttribute('aria-checked', S.deep ? 'true' : 'false');
    $('deepState').textContent = S.deep ? '2라운드(상호 반박)까지 진행합니다' : '1라운드로 진행합니다';
    $('swDeep').classList.toggle('on', S.deep);
    $('swDeep').setAttribute('aria-checked', S.deep ? 'true' : 'false');
    renderAppList();
  }
  function renderAppList() {
    var box = $('appList');
    box.innerHTML = '';
    var domains = [];
    APPS.forEach(function (a) { if (domains.indexOf(a.domain) < 0) domains.push(a.domain); });
    domains.forEach(function (dm) {
      var g = el('div', 'grp', dm);
      box.appendChild(g);
      APPS.filter(function (a) { return a.domain === dm; }).forEach(function (a) {
        var row = el('div', 'approw');
        var r1 = el('div', 'ar1');
        r1.appendChild(el('b', null, a.name));
        r1.appendChild(el('em', null, a.auto));
        row.appendChild(r1);
        row.appendChild(el('p', null, a.role));
        if (a.private) {
          row.appendChild(el('span', 'appopen', '비공개 미니앱'));
        } else {
          var lk = el('a', 'appopen', '앱 열기 ↗');
          lk.href = appUrl(a);
          lk.target = '_blank';
          lk.rel = 'noopener';
          row.appendChild(lk);
        }
        box.appendChild(row);
      });
    });
    var cnt = APPS.length;
    var c1 = $('appCount'), c2 = $('appCount2'), b1 = $('btnSeeApps');
    if (c1) c1.textContent = cnt + '종';
    if (c2) c2.textContent = String(cnt);
    if (b1) b1.textContent = '보유 앱 ' + cnt + '종 보기';
  }

  /* ---------------- wiring ---------------- */
  function bind() {
    $('topic').addEventListener('input', updateTopicCount);
    $('startBtn').addEventListener('click', startDebate);
    $('swDeep').addEventListener('click', function () { S.deep = !S.deep; saveSet(); renderSettings(); });
    $('swDeep2').addEventListener('click', function () { S.deep = !S.deep; saveSet(); renderSettings(); });
    $('btnSeeApps').addEventListener('click', function () { showTab('set'); });
    $('btnTopShelf').addEventListener('click', function () { showTab('shelf'); });
    $('btnShelf2').addEventListener('click', function () { showTab('shelf'); });
    $('btnTopSet').addEventListener('click', function () { showTab('set'); });
    $('btnBack').addEventListener('click', function () { showTab('brief'); });
    $('btnGoShelf').addEventListener('click', function () { showTab('shelf'); });
    $('btnGhRefresh').addEventListener('click', refreshIdeas);
    $('btnGhTop').addEventListener('click', openGh);
    $('btnGhClose').addEventListener('click', closeGh);
    $('btnGhLive').addEventListener('click', ghLiveClick);
    $('ghModal').addEventListener('click', function (e) { if (e.target === this) closeGh(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('ghModal').classList.contains('hidden')) closeGh();
    });

    $('btnCopyReq').addEventListener('click', function () {
      var t = $('reqText').value;
      copyText(t).then(function (ok) { toast(ok ? '제작 요청문을 복사했습니다' : '복사가 막혔습니다. 요청문을 길게 눌러 복사해 주세요'); });
    });
    $('btnCopyMgr').addEventListener('click', function () {
      if (!S.cur || !S.cur.mgr) return;
      var rec = { topic: S.cur.topic, mgr: S.cur.mgr, choice: Object.assign({ which: 'rec' }, S.cur.mgr.rec), deep: S.cur.deep, condition: S.cur.condition || '' };
      copyText(requestText(rec)).then(function (ok) { toast(ok ? '최종 권고안 요청문을 복사했습니다' : '복사가 막혔습니다'); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) {
      if (!b.getAttribute('data-pick')) return;
      b.addEventListener('click', function () { decide(b.getAttribute('data-pick')); });
    });
    $('btnCond').addEventListener('click', function () {
      if (!S.cur || !S.cur.mgr) { toast('먼저 관리자 결정이 있어야 합니다'); return; }
      var p = $('condPanel');
      p.classList.toggle('hidden');
      if (!p.classList.contains('hidden')) {
        if (S.cur.condition) $('condInput').value = S.cur.condition;
        setTimeout(function () {
          try { p.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
          try { $('condInput').focus(); } catch (e) {}
        }, 60);
      }
    });
    $('condGo').addEventListener('click', submitCondition);
    $('condInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submitCondition(); }
    });
    $('btnRerun').addEventListener('click', function () {
      if (!S.cur) return;
      if (!S.key) { toast('Gemini API 키를 먼저 저장해 주세요'); showTab('set'); return; }
      runDebate(S.cur.topic, S.deep, null, null);
    });

    $('keySave').addEventListener('click', function () {
      var v = ($('keyInput').value || '').trim();
      if (v.length < 10) { toast('키가 너무 짧습니다'); return; }
      linkSameKey(S.key);
      S.key = v; S.keyNote = '';
      saveKey();
      var synced = syncKey(v);
      saveSet(); renderSettings();
      toast(synced.length ? (synced.length + '개 앱에 같은 키를 함께 저장했습니다') : '키를 이 기기에 저장했습니다');
    });
    $('keyShare').addEventListener('click', function () {
      var v = ($('keyInput').value || '').trim();
      if (v.length >= 10) { S.key = v; S.keyNote = ''; saveKey(); }
      if (!S.key) { toast('키를 먼저 입력해 주세요'); return; }
      S.links = KEY_SOURCES.map(function (s) { return s.id; });
      var done = syncKey(S.key);
      saveSet(); renderSettings();
      toast(done.length ? (done.join(' · ') + '에 키를 저장했습니다') : '공유할 앱을 찾지 못했습니다');
    });
    $('keyDel').addEventListener('click', function () {
      S.key = ''; S.keyNote = ''; S.links = []; saveKey(); saveSet(); $('keyInput').value = ''; renderSettings(); toast('저장된 키를 삭제했습니다');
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
    $('btnImportAll').addEventListener('click', function () { $('fileImport').click(); });
    $('fileImport').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importLogFile(f);
      e.target.value = '';
    });
    $('btnExportAll').addEventListener('click', function () {
      if (!S.log.length) { toast('내보낼 결정이 없습니다'); return; }
      var blob = new Blob([JSON.stringify({ app: 'app-council', exportedAt: nowText(), items: S.log }, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'app-council-decisions-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      toast('보관함 JSON을 내보냈습니다');
    });
    $('btnClearShelf').addEventListener('click', function () {
      if (!S.log.length) { toast('보관함이 이미 비어 있습니다'); return; }
      if (!window.confirm('보관함의 결정 ' + S.log.length + '건을 모두 지웁니다. 되돌릴 수 없습니다.')) return;
      S.log = []; saveLog(); renderShelf(); toast('보관함을 비웠습니다');
    });
    $('btnReset').addEventListener('click', function () {
      if (!window.confirm('이 기기에 저장한 키·설정·보관함을 모두 지웁니다. 계속할까요?')) return;
      S.key = ''; S.keyNote = ''; S.links = []; S.deep = false; S.log = []; S.lastTest = {};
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
    adoptSharedKey();
    renderTopicChips();   // 우선 TOPICS 폴백으로 채우고
    renderPresets();
    renderAppList();
    updateTopicCount();
    renderAgents();
    bind();
    renderSettings();
    loadGhTop();   // TOP 10 저장본을 미리 읽어 둔다(버튼 누르면 바로 열린다)
    if (S.log.length) $('shelfCount').textContent = S.log.length + '건';
    loadIdeas().then(function (ok) { if (ok) renderTopicChips(); });  // 오늘자 아이디어로 교체
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
