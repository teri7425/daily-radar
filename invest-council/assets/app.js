/* Invest Council — 투자의사결정 멀티에이전트팀
   구조: 브리프(탭1 포트폴리오 / 탭2 자산배분) → 5인 토론 → CIO 결정(권고 1 + 대안 2)
   데이터: assets/data.js (154종목 실측) · assets/market.js (거시·심리·신용)
   사전 토론: assets/presets.js — API 키 없이 체험 */
(function () {
  'use strict';

  var D = window.IC_DATA || { stocks: [], macro: [], pools: {}, universe: {} };
  var M = window.IC_MARKET || {};
  var PRESETS = window.IC_PRESETS || [];
  var MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];
  var APP = 'invest-council';
  var LS = { key: 'ic.key.v1', shelf: 'ic.shelf.v1', set: 'ic.set.v1', pf: 'ic.pf.v1', alloc: 'ic.alloc.v1' };
  var PAGE = 20;

  /* 같은 오리진(teri7425.github.io)의 다른 앱이 Gemini 키를 저장하는 실제 위치 */
  var KEY_SOURCES = [
    { id: 'ta', label: 'TradingAgents', store: 'ta.key.v1' },
    { id: 'ac', label: 'App Council', store: 'appc.key.v1' },
    { id: 'dt', label: 'DeepTutor English', store: 'deeptutor_v1', field: 'apiKey' },
    { id: 'nn', label: 'NativeNote AI', store: 'native_note_ai_v1', field: 'key', geminiOnly: true }
  ];
  var KEY_RE = /AIza[0-9A-Za-z_\-]{30,}/;

  var LINKS = [
    { name: 'TradingAgents', path: 'trading-agents/', desc: '154종목 실측·4인 리서치 데스크' },
    { name: 'Macro Desk', path: 'macro-desk/', desc: '금리·F&G·VIX·NSI·CDS 4탭' },
    { name: 'S-RIM Valuation Lab', path: 'valuation-lab/', desc: '적정주가·할인율(Ke) 산출' },
    { name: 'Moat & Value Desk', path: 'stock-lab/', desc: '모닝스타 공정가치·해자 6종목' }
  ];

  var AGENTS = [
    {
      id: 'macro', ico: '◐', name: '거시·심리 전략가', sub: '금리·F&G·VIX·NSI·CDS',
      ask: '금리(한은·미 10년)·공포탐욕·VIX/VKOSPI·뉴스심리지수(NSI)·CDS로 지금이 위험선호인지 위험회피인지 판정하고, 이 판단이 내 포트폴리오와 투자 시계에 어떤 의미인지 말하세요. 지수 급등·급락 뒤 위치도 함께 보세요.'
    },
    {
      id: 'value', ico: '◈', name: '밸류·해자 분석가', sub: 'S-RIM·PER/PBR·모닝스타 해자',
      ask: 'S-RIM 적정가와 괴리율, PER/PBR/ROE, 목표주가 컨센서스, 모닝스타 공정가치·해자 등급으로 싸고 비싼 것을 가립니다. S-RIM이 왜곡된 종목(weak 표시)은 신뢰도를 낮게 말하고, 모형 가정(ROE·Ke·w)을 밝히세요.'
    },
    {
      id: 'tech', ico: '⟋', name: '기술·타이밍 분석가', sub: 'MA50/200·RSI14·52주 위치·수급',
      ask: 'MA50·MA200 대비 위치, RSI(14), 52주 범위에서의 위치, 1·3·12개월 수익률, 거래량 배수로 추세와 되돌림을 구분합니다. 지금이 진입 구간인지 아닌지를 숫자로 말하세요.'
    },
    {
      id: 'risk', ico: '⚑', name: '리스크·손절 관리관', sub: '하방·변동성·손절/재검토',
      ask: '이 브리프의 최대 하방 시나리오를 계산하세요(예: 주식 비중 × 지수 -5%). 손절·재검토 기준을 반드시 구체적 가격·지수 수치로 제시하고, 어떤 조건이 오면 전량 축소인지 말하세요.'
    },
    {
      id: 'roi', ico: '₩', name: '수익성·ROI 판단자', sub: '비용·세금·위험보상비',
      ask: '기대수익(목표주가·컨센서스·배당)과 위험(변동성·하방)을 비교해 위험보상비를 1~5로 평가하세요. 매매 비용 0.2%, 배당소득세 15.4%, 예금 3.4~3.7% 대안 수익을 감안해 "지금 바꾸는 것이 남는 장사인지"를 따지세요.'
    }
  ];
  var STEP_LABELS = ['거시', '밸류', '기술', '리스크', 'ROI', 'CIO'];

  var HZ = [
    { id: 'short', label: '단기 스윙', sub: '1~4주' },
    { id: 'mid', label: '중기', sub: '1~6개월' },
    { id: 'long', label: '장기', sub: '1년+' }
  ];
  var SIT = [
    { id: 'rebal', label: '보유 종목 리밸런싱', sub: '지금 들고 있는 비중 조정' },
    { id: 'new', label: '신규 현금 투입', sub: '새로 넣을 돈 배분' }
  ];
  var CATS = [
    { id: 'all', label: '전체' },
    { id: 'kr50', label: '한국 50' },
    { id: 'us100', label: '미국 100' },
    { id: 'srim', label: 'S-RIM 저평가' },
    { id: 'moat', label: '모닝스타 6' },
    { id: 'growth', label: '성장' }
  ];
  var CAT_NOTE = {
    all: '한국 시총 50 + 미국 시총 100 + α. 카드를 누르면 실측 수치가 열리고 포트폴리오에 담을 수 있습니다.',
    kr50: '코스피·코스닥 시가총액 상위 50(보통주). 가격은 한국 장중 조회값입니다.',
    us100: '미국 기업 보통주 시총 상위 100(ADR·ADS·펀드 제외). 가격은 전일 16:00 ET 종가입니다.',
    srim: 'S-RIM 적정가가 현재가보다 높은 종목(괴리율 큰 순). 자본이 얇거나 ROE가 60%를 넘는 종목은 모형 왜곡으로 제외했습니다.',
    moat: 'Moat & Value Desk의 모닝스타 공정가치·해자 등급 6종목입니다.',
    growth: '전력기기·원전·HBM 장비·우주 등 최근 사이클 성장 종목입니다.'
  };

  var S = {
    tab: 's1',
    pf: { holdings: [], cash: null, horizon: 'mid', situation: 'rebal', amount: '' },
    alloc: { stock: null, bond: null, cash: null },
    key: '', keyNote: '', links: [], deep: false,
    shelf: [], lastTest: {}, cur: null, running: false,
    uniCat: 'all', uniQ: '', uniShown: PAGE, sheetStock: null
  };

  /* ---------------- helpers ---------------- */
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
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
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
  function num(n) { var v = Number(n); return isFinite(v) ? v.toLocaleString('ko-KR') : '—'; }
  function fmtPct(v, d) {
    if (v == null || !isFinite(Number(v))) return '—';
    var n = Number(v), dd = (d == null ? 1 : d);
    return (n > 0 ? '+' : '') + n.toFixed(dd) + '%';
  }
  function clsChg(v) {
    var n = (typeof v === 'string') ? Number(v.replace(/[^0-9.\-]/g, '')) : Number(v);
    return !isFinite(n) || n === 0 ? '' : (n > 0 ? 'up' : 'down');
  }
  function priceStr(o, v) {
    if (v == null || !isFinite(Number(v))) return '—';
    if ((o && o.cur === 'USD') || (o && o.market === 'US')) {
      return '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
    return num(Math.round(v)) + '원';
  }
  function numIn(id) { var v = $(id).value; if (v === '') return null; var n = Number(v); return isFinite(n) ? Math.max(0, Math.min(100, n)) : null; }

  var STOCKS = D.stocks || [];
  var BYKEY = {};
  STOCKS.forEach(function (o) { BYKEY[o.key] = o; });
  function nameOf(o) { return (o && (o.ko || o.name)) || '—'; }
  function findStock(q) {
    if (!q) return null;
    var s = String(q).trim().toLowerCase();
    if (BYKEY[s]) return BYKEY[s];
    var alias = (D.universe || {})[s];
    if (alias && BYKEY[alias]) return BYKEY[alias];
    for (var i = 0; i < STOCKS.length; i++) {
      var o = STOCKS[i];
      var names = [o.key, o.ticker, o.name, o.ko, o.en];
      for (var j = 0; j < names.length; j++) {
        if (names[j] && String(names[j]).toLowerCase() === s) return o;
      }
    }
    for (var k = 0; k < STOCKS.length; k++) {
      var p = STOCKS[k];
      var nm = [p.name, p.ko, p.en].filter(Boolean).join(' ').toLowerCase();
      if (nm.indexOf(s) >= 0) return p;
    }
    return null;
  }
  function pos52(o) {
    var t = (o && o.tech) || {};
    if (!t.hi52 || !t.lo52 || t.hi52 === t.lo52) return null;
    return Math.max(0, Math.min(100, (o.price - t.lo52) / (t.hi52 - t.lo52) * 100));
  }
  function gapOf(o) {
    var s = (o && o.srim) || {};
    if (!s.fair || !o.price) return null;
    return (s.fair - o.price) / o.price * 100;
  }
  function vsMa(o, ma) { return (ma && o.price) ? (o.price - ma) / ma * 100 : null; }

  /* ---------------- market helpers ---------------- */
  function macroRow(k) {
    var rows = D.macro || [];
    for (var i = 0; i < rows.length; i++) { if (rows[i].k === k) return rows[i]; }
    return null;
  }
  function rLatest(k) { return ((M.risk || {}).latest || {})[k] || {}; }
  function usIdx(key) {
    var arr = ((M.us3 || {}).indices) || [];
    for (var i = 0; i < arr.length; i++) { if (arr[i].key === key) return arr[i]; }
    return null;
  }
  function mdOf(iso) {
    var m = String(iso == null ? '' : iso).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    return m ? (Number(m[2]) + '/' + Number(m[3])) : String(iso == null ? '' : iso);
  }
  function idxNote(idx) { return (idx && idx.date) ? mdOf(idx.date) + ' 종가' : ''; }
  /* CNN 공포탐욕 구간 — 25 이하 극단적 공포 · 26~44 공포 · 45~55 중립 · 56~74 탐욕 · 75 이상 극단적 탐욕 */
  function fgBand(v) {
    var n = Number(v);
    if (v == null || v === '' || !isFinite(n)) return { label: '—', judge: '—', delta: 0 };
    if (n <= 25) return { label: '극단적 공포', judge: '극단적 공포 — 역발상 구간', delta: 1 };
    if (n <= 44) return { label: '공포', judge: '공포 — 역발상 구간', delta: 0 };
    if (n <= 55) return { label: '중립', judge: '중립', delta: 0 };
    if (n <= 74) return { label: '탐욕', judge: '탐욕 — 추격 주의', delta: 1 };
    return { label: '극단적 탐욕', judge: '극단적 탐욕 — 추격 주의', delta: 1 };
  }
  /* =====================================================================
     수치 해석 — 당일 데이터로 구간을 판정해 "의미 / 적용 포인트"를 만든다
  ===================================================================== */
  function insHTML(m, a, cls) {
    if (!m && !a) return '';
    return '<div class="ins' + (cls ? ' ' + cls : '') + '">' +
      (m ? '<div class="ir"><span class="ik">의미</span><span class="it">' + esc(m) + '</span></div>' : '') +
      (a ? '<div class="ir act"><span class="ik">적용</span><span class="it">' + esc(a) + '</span></div>' : '') +
      '</div>';
  }
  function rdFG(v, kr) {
    var n = Number(v);
    if (v == null || v === '' || !isFinite(n)) return { m: '', a: '' };
    if (kr) {
      if (n <= 25) return { m: n.toFixed(1) + '점 — 극단적 공포, 투매가 몰린 자리', a: '분할 1회차만. 반등 확인 전 추격·레버리지 금지' };
      if (n <= 50) return { m: n.toFixed(1) + '점 — 공포 우위, 위험회피가 지배', a: '현금 버퍼 유지, 우량주 위주 분할 접근' };
      if (n <= 60) return { m: n.toFixed(1) + '점 — 중립, 방향성 없음', a: '지수보다 종목별 적정가·해자로 선별' };
      if (n <= 80) return { m: n.toFixed(1) + '점 — 탐욕 우위, 신규 매수 매력 낮음', a: '추격 매수 자제, 이익 실현 규칙 점검' };
      return { m: n.toFixed(1) + '점 — 극단적 탐욕, 과열', a: '신규 진입 축소, 손절선을 위로 올려 잠근다' };
    }
    if (n <= 25) return { m: n.toFixed(1) + '점 — 극단적 공포, 저가 매수 탐색권', a: '한 번에 사지 말고 1/3씩 분할, 추세 확인 전 레버리지 금지' };
    if (n <= 45) return { m: n.toFixed(1) + '점 — 공포, 지수 하방 압력 우세', a: '현금 여력 남기고 우량주만 분할 매수' };
    if (n <= 55) return { m: n.toFixed(1) + '점 — 중립, 방향성 없음', a: '지수 베팅보다 종목별 적정가와 해자로 선별' };
    if (n <= 75) return { m: n.toFixed(1) + '점 — 탐욕, 낙관 우세', a: '추격 매수 자제, 적정가 상단 이탈 종목은 비중 축소' };
    return { m: n.toFixed(1) + '점 — 극단적 탐욕, 과열', a: '신규 진입 축소, 이익 실현과 손절선 점검' };
  }
  function rdVix(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n < 15) return { m: n.toFixed(1) + ' — 변동성 잠잠(자만 구간)', a: '헤지 비용이 싼 때: 보호 포지션·손절선 점검' };
    if (n < 20) return { m: n.toFixed(1) + ' — 평온, 정상 범위', a: '평소 계획대로 집행' };
    if (n < 25) return { m: n.toFixed(1) + ' — 경계, 변동성 확대 시작', a: '신규 매수 속도 조절, 손절 폭은 넓게' };
    if (n < 30) return { m: n.toFixed(1) + ' — 불안, 하루 2% 변동이 흔한 구간', a: '분할 매수만, 레버리지·신용은 정리' };
    return { m: n.toFixed(1) + ' — 공포, 급락·패닉 국면', a: '현금 확보 우선, 역발상은 지수 반등 확인 뒤' };
  }
  function rdHy(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n < 2.5) return { m: n.toFixed(2) + '%p — 신용 스프레드 매우 좁음', a: '하이일드·회사채 추격 금지, 듀레이션 점검' };
    if (n < 3.5) return { m: n.toFixed(2) + '%p — 신용 안정 구간', a: '리스크 자산 보유 유지, 부실 기업만 걸러내기' };
    if (n < 4.5) return { m: n.toFixed(2) + '%p — 완만한 확대, 신용 경계', a: '재무 약한 기업·고금리 회사채 비중 축소' };
    return { m: n.toFixed(2) + '%p — 스트레스, 자금 조달 경색', a: '위험자산 비중 축소, 현금·국채로 대피' };
  }
  function rdCds(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n < 20) return { m: n.toFixed(2) + 'bp — 국가 신용 매우 안정', a: '환율·외국인 수급은 다른 지표로 확인' };
    if (n < 30) return { m: n.toFixed(2) + 'bp — 국가 신용 안정(30bp 경계 아래)', a: '한국 자산 리스크 프리미엄 낮은 편, 유지' };
    if (n < 40) return { m: n.toFixed(2) + 'bp — 보통, 경계선 아래', a: '외국인 이탈 조짐과 함께 보며 비중 조절' };
    if (n < 60) return { m: n.toFixed(2) + 'bp — 경계, 대외 신인도 경고', a: '원화·외국인 수급 악화 시 주식 비중 축소' };
    return { m: n.toFixed(2) + 'bp — 위험, 국가 리스크 부각', a: '환헤지·현금 비중 확대, 신규 위험자산 중단' };
  }
  function rdVk(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n < 20) return { m: n.toFixed(1) + ' — 코스피200 기대변동성 낮음', a: '옵션 매수(헤지) 비용이 싼 구간' };
    if (n < 45) return { m: n.toFixed(1) + ' — 보통 수준', a: '평소 계획대로, 급등락 종목만 주의' };
    if (n < 60) return { m: n.toFixed(1) + ' — 높음, 단기 급변동 경계', a: '신규 진입 축소, 손절 폭 넓게' };
    return { m: n.toFixed(1) + ' — 매우 높음, 패닉성 변동', a: '포지션 축소·현금 확보, 역발상은 분할로만' };
  }
  function rdChg(v, name) {
    var n = Number(v);
    if (!isFinite(n)) return { m: '', a: '' };
    var t = (name || '지수') + ' ' + (n > 0 ? '+' : '') + n.toFixed(2) + '%';
    if (n <= -3) return { m: t + ' — 연 1~2회 나오는 패닉성 급락', a: '저가 매수는 지수 반등 확인 후, 신규 레버리지 금지' };
    if (n <= -1) return { m: t + ' — 정상 범위 조정', a: '보유 유지, 급락 종목의 악재 성격만 확인' };
    if (n < 1) return { m: t + ' — 보합, 방향성 없음', a: '지수보다 종목 재료로 판단' };
    if (n < 3) return { m: t + ' — 완만한 상승', a: '추격 대신 눌림목에서 분할' };
    return { m: t + ' — 강한 상승, 단기 과열 가능', a: '추격 매수 자제, 보유분 이익 실현 검토' };
  }
  function rdRate(v, prev) {
    if (v == null || !isFinite(Number(v))) return { m: '', a: '' };
    var n = Number(v), d = (prev != null && isFinite(Number(prev))) ? n - Number(prev) : null;
    if (d > 0) return { m: '기준금리 ' + n.toFixed(2) + '% — 직전 대비 +' + d.toFixed(2) + 'p 인상', a: '예금·CMA 수익률 확보, 부채 이자비용 상승 대비' };
    if (d < 0) return { m: '기준금리 ' + n.toFixed(2) + '% — ' + Math.abs(d).toFixed(2) + 'p 인하', a: '성장주·장기채 우호적, 금리 민감 자산 검토' };
    return { m: '기준금리 ' + n.toFixed(2) + '% — 동결', a: '방향 전환 신호(물가·환율) 전까지 계획 유지' };
  }
  function rdNsi(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n >= 110) return { m: 'NSI ' + n.toFixed(1) + ' — 뉴스 심리 낙관(100=장기평균)', a: '낙관 과열 주의, 뉴스 기반 추격 매수 자제' };
    if (n >= 100) return { m: 'NSI ' + n.toFixed(1) + ' — 심리 중립 이상', a: '실적 확인 중심으로 판단' };
    if (n >= 90) return { m: 'NSI ' + n.toFixed(1) + ' — 심리 위축(100 미만)', a: '비관이 가격에 반영되는 구간: 우량주 분할 후보' };
    return { m: 'NSI ' + n.toFixed(1) + ' — 심리 크게 위축', a: '역발상 유효하나 추세 확인 전 소액만' };
  }
  function rdT2(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n < 0) return { m: n.toFixed(3) + '%p — 10년이 2년보다 낮은 역전', a: '경기 둔화 선행 신호: 방어주·금융주 비중 점검' };
    if (n < 0.25) return { m: n.toFixed(3) + '%p — 평탄화, 1년래 최저권', a: '인상보다 이후 둔화를 먼저 반영: 듀레이션 긴 자산 주의' };
    if (n < 1) return { m: n.toFixed(3) + '%p — 정상 곡선', a: '특이 신호 없음, 유지 관찰' };
    return { m: n.toFixed(3) + '%p — 가파른 곡선', a: '할인율 상승: 고PER 성장주 재점검' };
  }
  function rdCli(v) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    if (n >= 101) return { m: n.toFixed(1) + ' — 추세선(100) 위, 경기 확장', a: '경기민감·수출주 우호적' };
    if (n >= 100) return { m: n.toFixed(1) + ' — 추세선 부근, 확장 초입', a: '다음 발표로 지속 여부 확인하며 분할' };
    if (n >= 99) return { m: n.toFixed(1) + ' — 추세선 아래, 둔화 경계', a: '방어주로 무게 이동 검토' };
    return { m: n.toFixed(1) + ' — 수축, 경기 하강 신호', a: '현금 비중 확대, 경기민감 신규 투자 유보' };
  }
  function rdExp(v, prev) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    var mom = (prev != null && isFinite(Number(prev)) && Number(prev) > 0) ? (n / Number(prev) - 1) * 100 : null;
    if (mom == null) return { m: '일평균 수출 ' + n.toFixed(1) + '억$ — 수출 모멘텀', a: '반도체·자동차 실적과 함께 해석' };
    if (mom >= 3) return { m: '일평균 수출 ' + n.toFixed(1) + '억$ (전월 ' + (mom > 0 ? '+' : '') + mom.toFixed(1) + '%) — 개선', a: '수출주 실적 상향 여지, 보유 홀드' };
    if (mom >= -3) return { m: '일평균 수출 ' + n.toFixed(1) + '억$ (전월 ' + (mom > 0 ? '+' : '') + mom.toFixed(1) + '%) — 보합', a: '환율·단가 효과인지 물량인지 구분' };
    return { m: '일평균 수출 ' + n.toFixed(1) + '억$ (전월 ' + mom.toFixed(1) + '%) — 둔화', a: '수출주 이익 추정 하향 가능성, 비중 점검' };
  }
  function rdKe(v, market) {
    var n = Number(v);
    if (!isFinite(n) || v == null) return { m: '', a: '' };
    return { m: 'Ke ' + n.toFixed(2) + '% — ' + (market === 'KR' ? '무보증 BBB- 5년' : '미 10년물 + ERP') + ' 기준 할인율', a: 'Ke가 오르면 적정가는 내려간다: 목표가를 보수적으로' };
  }
  function rdGap(gap, weak) {
    var n = Number(gap);
    if (gap == null || !isFinite(n)) return { m: '적정가 산출 불가(B₀·ROE 없음)', a: 'PER·PBR·추세로 대체 판단' };
    var tail = weak ? ' (가정 취약)' : '';
    if (n >= 50) return { m: 'Gap ' + (n > 0 ? '+' : '') + n.toFixed(1) + '% — 이례적 안전마진' + tail, a: '실적 훼손·회계 이슈 확인 후 3회 분할 1차' };
    if (n >= 25) return { m: 'Gap +' + n.toFixed(1) + '% — 안전마진 구간' + tail, a: '실적 확인 후 분할 접근' };
    if (n >= 5) return { m: 'Gap +' + n.toFixed(1) + '% — 저평가 시작' + tail, a: '소액부터, 실적 확인하며' };
    if (n > -5) return { m: 'Gap ' + (n > 0 ? '+' : '') + n.toFixed(1) + '% — 적정가 부근' + tail, a: '가격 메리트 없음: 해자·성장 비교' };
    if (n > -25) return { m: 'Gap ' + n.toFixed(1) + '% — 고평가' + tail, a: '추격 금지, 목표가·손절선 재점검' };
    return { m: 'Gap ' + n.toFixed(1) + '% — 큰 폭 고평가' + tail, a: '신규 보류, 보유분 비중 축소 검토' };
  }

  /* NSI 월 상태 — 데이터 note에 적힌 확정/잠정을 그대로 따른다 */
  function nsiNote() {
    var n = M.nsi || {}, t = String(n.note || '');
    var st = /확정/.test(t) ? ' 확정' : (/잠정/.test(t) ? ' 잠정' : '');
    return (n.month || '') + st;
  }
  function kospiNow() {
    var r = macroRow('코스피');
    if (r) return { v: r.v, c: r.c, n: r.n };
    var k = M.kospi || {};
    return { v: k.value ? num(k.value) : '—', c: k.label || '', n: (k.asOf || '') + ' ' + (k.source || '') };
  }

  /* ---------------- storage ---------------- */
  function lsGet(k, dflt) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  function loadStore() {
    var pf = lsGet(LS.pf, null);
    if (pf && typeof pf === 'object') {
      S.pf.holdings = Array.isArray(pf.holdings) ? pf.holdings.filter(function (h) {
        return h && BYKEY[h.key] && isFinite(Number(h.weight));
      }).map(function (h) { return { key: h.key, weight: Math.max(0, Math.min(100, Number(h.weight))) }; }) : [];
      S.pf.cash = (pf.cash === null || pf.cash === undefined || pf.cash === '') ? null : Math.max(0, Math.min(100, Number(pf.cash) || 0));
      S.pf.horizon = ['short', 'mid', 'long'].indexOf(pf.horizon) >= 0 ? pf.horizon : 'mid';
      S.pf.situation = ['rebal', 'new'].indexOf(pf.situation) >= 0 ? pf.situation : 'rebal';
      S.pf.amount = pf.amount == null ? '' : String(pf.amount);
    }
    var al = lsGet(LS.alloc, null);
    if (al && typeof al === 'object') {
      ['stock', 'bond', 'cash'].forEach(function (k) {
        var v = al[k];
        S.alloc[k] = (v === null || v === undefined || v === '' || !isFinite(Number(v))) ? null : Math.max(0, Math.min(100, Number(v)));
      });
    }
    try {
      var k = localStorage.getItem(LS.key); if (k) S.key = k;
      var st = JSON.parse(localStorage.getItem(LS.set) || '{}') || {};
      S.deep = !!st.deep;
      S.links = Array.isArray(st.links) ? st.links.filter(function (id) {
        return KEY_SOURCES.some(function (s) { return s.id === id; });
      }) : [];
      var note = st.note ? String(st.note) : '';
      S.keyNote = note;
      var lg = JSON.parse(localStorage.getItem(LS.shelf) || '[]');
      S.shelf = Array.isArray(lg) ? lg : [];
    } catch (e) { S.shelf = []; }
  }
  function savePf() { lsSet(LS.pf, S.pf); }
  function saveAlloc() { lsSet(LS.alloc, S.alloc); }
  function saveKey() {
    try { if (S.key) localStorage.setItem(LS.key, S.key); else localStorage.removeItem(LS.key); } catch (e) {}
  }
  function saveSet() {
    try { localStorage.setItem(LS.set, JSON.stringify({ deep: S.deep, links: S.links, note: S.keyNote || '' })); } catch (e) {}
  }
  function saveShelf() { lsSet(LS.shelf, S.shelf.slice(0, 60)); }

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
    try {
      for (i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k === LS.key) continue;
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
    ['s1', 's2', 'debate', 'shelf', 'set'].forEach(function (t) {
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

  /* ---------------- snapshot ---------------- */
  function snapCell(box, label, val, note, cls, ins) {
    var d = el('div', 'scell');
    d.appendChild(el('span', null, label));
    d.appendChild(el('b', cls || null, val));
    if (note) d.appendChild(el('em', null, note));
    if (ins) d.insertAdjacentHTML('beforeend', insHTML(ins.m, ins.a));
    box.appendChild(d);
  }
  function renderSnap() {
    var b1 = $('snap1'), b2 = $('snap2');
    b1.innerHTML = ''; b2.innerHTML = '';
    var k = kospiNow();
    var kq = macroRow('코스닥');
    var spx = usIdx('spx'), ixic = usIdx('ixic'), dji = usIdx('dji');
    var cnn = rLatest('cnnFg'), vix = rLatest('vix'), vk = rLatest('vkospi');
    var band = (cnn.value != null) ? fgBand(cnn.value) : null;
    var cnnNote = function () {
      return (cnn.date ? mdOf(cnn.date) + ' · ' : '') + band.label + ' · 0=공포 100=탐욕';
    };

    /* 탭1 — 오늘 시장 한눈에: 코스피 + 미국 3대 지수 + 미국 공포탐욕 */
    var kChg = parseFloat(String(k.c || '').replace(/[^0-9.\-]/g, ''));
    snapCell(b1, '코스피', k.v, (k.n || '').split(' · ')[0] || '—', clsChg(String(k.c || '')), rdChg(kChg, '코스피'));
    if (spx) snapCell(b1, 'S&P 500', num(spx.value), fmtPct(spx.chgPct, 2) + ' · ' + idxNote(spx), clsChg(spx.chgPct), rdChg(spx.chgPct, 'S&P 500'));
    if (ixic) snapCell(b1, '나스닥 종합', num(ixic.value), fmtPct(ixic.chgPct, 2) + ' · ' + idxNote(ixic), clsChg(ixic.chgPct), rdChg(ixic.chgPct, '나스닥'));
    if (dji) snapCell(b1, '다우존스', num(dji.value), fmtPct(dji.chgPct, 2) + ' · ' + idxNote(dji), clsChg(dji.chgPct), rdChg(dji.chgPct, '다우'));
    if (band) snapCell(b1, '미국 공포탐욕(CNN)', String(Math.round(Number(cnn.value))), cnnNote(), null, rdFG(cnn.value));
    if (vix.value != null) snapCell(b1, 'VIX', val(vix.value, 2), (vix.date ? mdOf(vix.date) + ' · ' : '') + '30일 기대변동성', null, rdVix(vix.value));

    /* 탭2 — 거시 스냅샷: 한국 + 미국 지수·공포탐욕 + 신용·금리 */
    snapCell(b2, '코스피', k.v, (k.c || '') + (k.n ? ' · ' + k.n : ''), clsChg(String(k.c || '')), rdChg(kChg, '코스피'));
    if (kq) { var kqChg = parseFloat(String(kq.c || '').replace(/[^0-9.\-]/g, '')); snapCell(b2, '코스닥', kq.v, (kq.c || '') + (kq.n ? ' · ' + kq.n : ''), clsChg(String(kq.c || '')), rdChg(kqChg, '코스닥')); }
    if (spx) snapCell(b2, 'S&P 500', num(spx.value), fmtPct(spx.chgPct, 2) + ' · ' + idxNote(spx), clsChg(spx.chgPct), rdChg(spx.chgPct, 'S&P 500'));
    if (ixic) snapCell(b2, '나스닥 종합', num(ixic.value), fmtPct(ixic.chgPct, 2) + ' · ' + idxNote(ixic), clsChg(ixic.chgPct), rdChg(ixic.chgPct, '나스닥'));
    if (dji) snapCell(b2, '다우존스', num(dji.value), fmtPct(dji.chgPct, 2) + ' · ' + idxNote(dji), clsChg(dji.chgPct), rdChg(dji.chgPct, '다우'));
    if (band) snapCell(b2, '미국 공포탐욕(CNN)', String(Math.round(Number(cnn.value))), cnnNote(), null, rdFG(cnn.value));
    var krfg = rLatest('krFg');
    if (krfg.value != null) snapCell(b2, '한국 공포탐욕', String(krfg.value), (krfg.date ? mdOf(krfg.date) + ' · ' : '') + '0=공포 100=탐욕', null, rdFG(krfg.value, true));
    if (vix.value != null || vk.value != null) snapCell(b2, 'VIX', val(vix.value, 2), 'VKOSPI ' + val(vk.value, 2) + (vk.date ? ' · ' + mdOf(vk.date) : ''), null, rdVk(vk.value));
    var cds = rLatest('cds');
    if (cds.value != null) snapCell(b2, '한국 5년 CDS', cds.value + 'bp', (cds.date ? mdOf(cds.date) + ' · ' : '') + '30bp 이상 경계', null, rdCds(cds.value));
    var br = (M.baseRate || {});
    if (br.value != null) snapCell(b2, '한국 기준금리', br.value.toFixed(2) + '%', (br.effective || '') + ' 인상 · 미 3.75~4.00%', null, rdRate(br.value, br.prev));
    var nsi = (M.nsi || {});
    if (nsi.value != null) snapCell(b2, '뉴스심리지수(NSI)', String(nsi.value), nsiNote() + ' · 100=중립', null, rdNsi(nsi.value));
  }

  /* ---------------- regime (계산) ---------------- */
  function computeRegime() {
    var rows = [], score = 0;
    function add(label, val, judge, delta) { rows.push({ label: label, val: val, judge: judge }); score += delta; }
    var fg = rLatest('cnnFg');
    if (fg.value != null) {
      var fgb = fgBand(fg.value);
      add('CNN F&G', String(fg.value), fgb.judge, fgb.delta);
    }
    var vix = rLatest('vix');
    if (vix.value != null) {
      var vv = vix.value;
      if (vv >= 25) add('VIX', vv.toFixed(2), '변동성 확대 — 위험', -1);
      else if (vv <= 15) add('VIX', vv.toFixed(2), '안정 — 위험선호', 1);
      else add('VIX', vv.toFixed(2), '보통', 0);
    }
    var cds = rLatest('cds');
    if (cds.value != null) {
      if (cds.value >= 40) add('한국 5년 CDS', cds.value + 'bp', '신용 경계', -1);
      else add('한국 5년 CDS', cds.value + 'bp', '안정', 0);
    }
    var nsi = (M.nsi || {}).value;
    if (nsi != null) {
      if (nsi >= 100) add('NSI', String(nsi), '심리 개선', 1);
      else if (nsi < 90) add('NSI', String(nsi), '심리 둔화', -1);
      else add('NSI', String(nsi), '중립 아래', 0);
    }
    var cli = (M.cli || {});
    if (cli.value != null) {
      var prevCli = cli.prev;
      if (prevCli != null && cli.value < prevCli) add('선행지수', String(cli.value), (cli.month || '') + ' 하락', -1);
      else add('선행지수', String(cli.value), (cli.month || '') + ' · 100 이상', 0);
    }
    var k = kospiNow();
    var chg = parseFloat(String(k.c || '').replace(/[^0-9.\-]/g, ''));
    if (isFinite(chg) && chg !== 0) {
      if (chg <= -2) add('코스피(오늘)', String(k.c), '급락 — 단기 조정', -1);
      else if (chg >= 2) add('코스피(오늘)', String(k.c), '급등 — 과열 주의', -1);
      else add('코스피(오늘)', String(k.c), '보통', 0);
    }
    var label, cls, sub;
    if (score >= 2) { label = '위험선호'; cls = 'on'; sub = '지표 합산 +' + score; }
    else if (score <= -2) { label = '위험회피'; cls = 'off'; sub = '지표 합산 ' + score; }
    else { label = '중립'; cls = 'mid'; sub = '지표 합산 ' + (score > 0 ? '+' : '') + score; }
    return { label: label, cls: cls, score: score, sub: sub, rows: rows };
  }
  function renderRegime() {
    var r = computeRegime();
    $('regimeTag').textContent = r.label + ' · ' + r.sub;
    var box = $('regimeCard');
    box.innerHTML = '';
    var head = el('div', 'regimehead');
    head.appendChild(el('b', null, r.label));
    var chip = el('span', 'rchip ' + r.cls, r.sub);
    head.appendChild(chip);
    box.appendChild(head);
    box.appendChild(el('p', 'hint', '지표 6개를 단순 합산한 참고값입니다(±1점). AI 위원회는 이 값을 출발점으로 토론합니다.'));
    var grid = el('div');
    grid.innerHTML = insHTML(
      '지표 6개 합산 ' + (r.score > 0 ? '+' : '') + r.score + '점 → ' + r.label + ' — ' +
        (r.label === '위험회피' ? '심리를 누르는 지표가 우세한 국면' : r.label === '위험선호' ? '위험을 감수하는 쪽 지표가 우세한 국면' : '방향이 엇갈린 국면'),
      r.label === '위험회피' ? '신규 비중 확대는 1회차만, 현금 버퍼 유지' : r.label === '위험선호' ? '추격 매수 자제, 적정가 상단 종목 비중 축소 검토' : '지수보다 종목별 적정가·해자로 선별', 'card');
    box.appendChild(grid);
    var ul = el('ul', 'rlist');
    r.rows.forEach(function (x) {
      var li = el('li');
      li.appendChild(el('em', null, x.label));
      li.appendChild(el('span', null, x.val + ' — ' + x.judge));
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  /* ---------------- portfolio ---------------- */
  function pfTotal() {
    var sum = 0;
    S.pf.holdings.forEach(function (h) { sum += Number(h.weight) || 0; });
    sum += Number(S.pf.cash) || 0;
    return sum;
  }
  function updatePfTotal() {
    var sum = pfTotal();
    var ok = Math.abs(sum - 100) < 0.5;
    var empty = !S.pf.holdings.length && S.pf.cash == null;
    var t = $('pfTotal');
    t.textContent = empty ? '합계 —' : '합계 ' + (Math.round(sum * 10) / 10) + '%' + (ok ? '' : ' (100%로)');
    t.classList.toggle('bad', !ok && !empty);
    var hz = HZ.filter(function (x) { return x.id === S.pf.horizon; })[0];
    var count = S.pf.holdings.length;
    $('pfSum').textContent = count + '종목 · 현금 ' + (S.pf.cash == null ? 0 : S.pf.cash) + '% · ' + (hz ? hz.label : '');
  }
  function renderPf() {
    var ul = $('pfList');
    ul.innerHTML = '';
    if (!S.pf.holdings.length) {
      var empty = el('li');
      empty.style.display = 'block';
      empty.appendChild(el('p', 'hint', '아직 담은 종목이 없습니다. 위에서 검색해 담거나 아래 예시를 채워 보세요.'));
      ul.appendChild(empty);
    }
    S.pf.holdings.forEach(function (h) {
      var o = BYKEY[h.key];
      var li = el('li');
      var nm = el('div', 'pname');
      nm.appendChild(el('b', null, nameOf(o)));
      nm.appendChild(el('span', null, (o.ticker || o.key) + ' · ' + priceStr(o, o.price) + ' ' + fmtPct(o.chg) + ' · ' + (o.theme || '')));
      li.appendChild(nm);
      var inp = el('input', 'winput');
      inp.type = 'number'; inp.min = '0'; inp.max = '100'; inp.step = '1';
      inp.value = h.weight;
      inp.setAttribute('aria-label', nameOf(o) + ' 비중 %');
      inp.addEventListener('input', function () {
        var v = Number(inp.value);
        h.weight = isFinite(v) ? Math.max(0, Math.min(100, v)) : 0;
        savePf(); updatePfTotal();
      });
      li.appendChild(inp);
      li.appendChild(el('span', 'cunit', '%'));
      var del = el('button', 'pdel', '×');
      del.type = 'button';
      del.setAttribute('aria-label', nameOf(o) + ' 빼기');
      del.addEventListener('click', function () {
        S.pf.holdings = S.pf.holdings.filter(function (x) { return x.key !== h.key; });
        savePf(); renderPf(); updatePfTotal();
      });
      li.appendChild(del);
      ul.appendChild(li);
    });
    $('pfCash').value = S.pf.cash == null ? '' : S.pf.cash;
    updatePfTotal();
  }
  function addToPf(key) {
    if (!BYKEY[key]) return;
    var exists = S.pf.holdings.some(function (h) { return h.key === key; });
    if (exists) { toast('이미 담겨 있습니다'); return; }
    S.pf.holdings.push({ key: key, weight: 0 });
    savePf(); renderPf();
    toast(nameOf(BYKEY[key]) + '을(를) 담았습니다 · 비중을 입력하세요');
  }
  function renderPfSearch() {
    var q = ($('pfSearch').value || '').trim().toLowerCase();
    var box = $('pfResults');
    box.innerHTML = '';
    if (!q) { box.classList.add('hidden'); return; }
    var hits = STOCKS.filter(function (o) {
      var names = [o.key, o.ticker, o.name, o.ko, o.en, o.theme];
      return names.some(function (n) { return n && String(n).toLowerCase().indexOf(q) >= 0; });
    }).slice(0, 8);
    if (!hits.length) {
      var p = el('p', 'hint', '일치하는 종목이 없습니다. 154종목 목록에서 확인해 주세요.');
      p.style.padding = '9px 10px'; p.style.margin = '0';
      box.appendChild(p);
    }
    hits.forEach(function (o) {
      var b = el('button', 'sitem');
      b.type = 'button';
      b.appendChild(el('b', null, nameOf(o)));
      b.appendChild(el('span', null, (o.ticker || o.key) + ' · ' + (o.theme || '')));
      b.appendChild(el('em', null, priceStr(o, o.price)));
      b.addEventListener('click', function () {
        addToPf(o.key);
        $('pfSearch').value = '';
        box.classList.add('hidden');
      });
      box.appendChild(b);
    });
    box.classList.remove('hidden');
  }
  function renderChips() {
    var hz = $('hzChips');
    hz.innerHTML = '';
    HZ.forEach(function (x) {
      var b = el('button', 'chip' + (S.pf.horizon === x.id ? ' on' : ''));
      b.type = 'button';
      b.appendChild(document.createTextNode(x.label));
      b.appendChild(el('small', null, x.sub));
      b.addEventListener('click', function () {
        S.pf.horizon = x.id; savePf(); renderChips(); updatePfTotal();
      });
      hz.appendChild(b);
    });
    var st = $('stChips');
    st.innerHTML = '';
    SIT.forEach(function (x) {
      var b = el('button', 'chip' + (S.pf.situation === x.id ? ' on' : ''));
      b.type = 'button';
      b.appendChild(document.createTextNode(x.label));
      b.appendChild(el('small', null, x.sub));
      b.addEventListener('click', function () {
        S.pf.situation = x.id; savePf(); renderChips();
        $('amountRow').classList.toggle('hidden', x.id !== 'new');
      });
      st.appendChild(b);
    });
    $('amountRow').classList.toggle('hidden', S.pf.situation !== 'new');
    $('pfAmount').value = S.pf.amount || '';
  }

  /* ---------------- stock sheet ---------------- */
  function openSheet(o) {
    if (!o) return;
    S.sheetStock = o;
    var b = $('sheetBody');
    b.innerHTML = '';
    b.appendChild(el('h3', null, nameOf(o)));
    b.appendChild(el('p', 'ssub', (o.ticker || o.key) + ' · ' + (o.market === 'KR' ? '한국' : '미국') + ' · ' + (o.theme || '') + (o.rank ? ' · 시총 ' + o.rank + '위' : '')));
    var pr = el('p', 'sprice', priceStr(o, o.price));
    var em = el('em', clsChg(o.chg) ? clsChg(o.chg) : '', fmtPct(o.chg));
    pr.appendChild(em);
    b.appendChild(pr);

    var v = o.val || {}, t = o.tech || {};
    var grid = el('div', 'sgrid');
    function cell(label, val) {
      var d = el('div', 'scell2');
      d.appendChild(el('span', null, label));
      d.appendChild(el('b', null, val));
      grid.appendChild(d);
    }
    cell('시가총액', v.mcap || '—');
    cell('PER / 추정', (v.per ? Number(v.per).toFixed(1) + '배' : (v.perNeg ? '적자' : '—')) + (v.cnsPer ? ' / ' + Number(v.cnsPer).toFixed(1) : ''));
    cell('PBR', (v.pbr && v.pbr >= 0.01) ? Number(v.pbr).toFixed(2) + '배' : '—');
    cell('ROE', v.roe != null ? Number(v.roe).toFixed(1) + '%' : (v.roeNA ? 'N/A' : '—'));
    cell('배당수익률', v.div != null ? Number(v.div).toFixed(2) + '%' : '—');
    cell('목표주가', v.target ? priceStr(o, v.target) : '—');
    cell('52주 최저', t.lo52 ? priceStr(o, t.lo52) : '—');
    cell('52주 최고', t.hi52 ? priceStr(o, t.hi52) : '—');
    cell('RSI(14)', t.rsi != null ? Number(t.rsi).toFixed(1) : '—');
    cell('거래량 배수', (t.volToday && t.volAvg20) ? (t.volToday / t.volAvg20).toFixed(2) + '배' : '—');
    b.appendChild(grid);

    var p = pos52(o);
    if (p != null) {
      var bar = el('div', 'sbar');
      var tr = el('div', 'track');
      var mark = el('i');
      mark.style.left = Math.max(0, Math.min(99, p)) + '%';
      tr.appendChild(mark);
      bar.appendChild(tr);
      bar.appendChild(el('span', null, '52주 위치 ' + Math.round(p) + '%'));
      b.appendChild(bar);
    }
    var ma50 = vsMa(o, t.ma50), ma200 = vsMa(o, t.ma200);
    var note = el('p', 'snote');
    note.innerHTML = [
      'MA50 <b>' + (t.ma50 ? priceStr(o, t.ma50) : '—') + '</b> 대비 <b>' + fmtPct(ma50) + '</b> · MA200 <b>' + (t.ma200 ? priceStr(o, t.ma200) : '—') + '</b> 대비 <b>' + fmtPct(ma200) + '</b>',
      '수익률 1개월 <b>' + fmtPct(t.ret1m) + '</b> · 3개월 <b>' + fmtPct(t.ret3m) + '</b> · 1년 <b>' + fmtPct(t.ret52) + '</b>'
    ].join('<br>');
    b.appendChild(note);

    var sr = o.srim || {};
    if (sr.fair) {
      var g = gapOf(o);
      var sn = el('p', 'snote');
      sn.innerHTML = 'S-RIM 적정가 <b>' + priceStr(o, sr.fair) + '</b> (괴리 <b>' + fmtPct(g) + '</b>) · 가정 ROE ' + sr.roe + '%, Ke ' + sr.ke + '%, w ' + sr.w +
        (sr.weak ? ' · <b>모형 신뢰 낮음</b>(' + esc(sr.weakWhy || '자본·ROE 왜곡') + ')' : '');
      b.appendChild(sn);
    } else if (o.market === 'US') {
      b.appendChild(el('p', 'snote', 'S-RIM: 이 종목은 산출되지 않았습니다(재무 통화·자본 구조). PER·PBR·모닝스타로 판단하세요.'));
    }
    if (o.ms && o.ms.fv) {
      var ms = el('p', 'snote');
      ms.innerHTML = '모닝스타 공정가치 <b>' + priceStr(o, o.ms.fv) + '</b> (괴리 <b>' + fmtPct((o.ms.fv - o.price) / o.price * 100) + '</b>) · <b>' + (o.ms.stars || '—') + '★</b> · 해자 <b>' + esc(o.ms.moat || '—') + '</b> · 불확실성 ' + esc(o.ms.unc || '—') + ' · ' + esc(o.ms.date || '');
      b.appendChild(ms);
      if (o.ms.note) b.appendChild(el('p', 'snote', o.ms.note));
    }
    if (o.brief) b.appendChild(el('p', 'snote', o.brief));
    if (o.note) b.appendChild(el('p', 'snote', o.note));

    $('sheetWrap').classList.remove('hidden');
    $('sheetWrap').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    $('sheetWrap').classList.add('hidden');
    $('sheetWrap').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  /* ---------------- universe list ---------------- */
  function filterUni() {
    var q = (S.uniQ || '').toLowerCase();
    var cat = S.uniCat;
    var pools = D.pools || {};
    return STOCKS.filter(function (o) {
      if (cat === 'kr50') { if (o.market !== 'KR' || o.extra) return false; }
      else if (cat === 'us100') { if (o.market !== 'US' || o.extra === true) return false; }
      else if (cat === 'srim') { if ((pools.srim || []).indexOf(o.key) < 0) return false; }
      else if (cat === 'moat') { if ((pools.moat || []).indexOf(o.key) < 0) return false; }
      else if (cat === 'growth') { if ((pools.growth || []).indexOf(o.key) < 0) return false; }
      if (!q) return true;
      var names = [o.key, o.ticker, o.name, o.ko, o.en, o.theme];
      return names.some(function (n) { return n && String(n).toLowerCase().indexOf(q) >= 0; });
    }).sort(function (a, b) {
      return (a.market === b.market ? 0 : a.market === 'KR' ? -1 : 1) || ((a.rank || 999) - (b.rank || 999));
    });
  }
  function renderCatChips() {
    var box = $('catChips');
    box.innerHTML = '';
    CATS.forEach(function (c) {
      var b = el('button', 'chip' + (S.uniCat === c.id ? ' on' : ''), c.label);
      b.type = 'button';
      b.addEventListener('click', function () {
        S.uniCat = c.id; S.uniShown = PAGE; renderCatChips(); renderUni();
        $('uniNote').textContent = CAT_NOTE[c.id] || CAT_NOTE.all;
      });
      box.appendChild(b);
    });
  }
  function renderUni() {
    var list = filterUni();
    var box = $('uniList');
    box.innerHTML = '';
    var shown = list.slice(0, S.uniShown);
    if (!shown.length) {
      var p = el('li');
      p.appendChild(el('p', 'hint', '조건에 맞는 종목이 없습니다. 검색어나 구분을 바꿔 보세요.'));
      box.appendChild(p);
    }
    shown.forEach(function (o) {
      var b = el('button', 'ucard');
      b.type = 'button';
      var info = el('div', 'uinfo');
      var u1 = el('div', 'u1');
      u1.appendChild(el('b', null, nameOf(o)));
      u1.appendChild(el('i', null, o.ticker || o.key));
      if (o.ms && o.ms.moat && /Wide|Narrow/.test(o.ms.moat)) u1.appendChild(el('span', 'utag moat', '해자'));
      else if (o.ms && o.ms.fv) u1.appendChild(el('span', 'utag moat', '모닝스타'));
      else if ((D.pools || {}).srim && D.pools.srim.indexOf(o.key) >= 0) u1.appendChild(el('span', 'utag srim', 'S-RIM'));
      info.appendChild(u1);
      var sub = (o.theme || '') + ' · PER ' + (o.val && o.val.per ? Number(o.val.per).toFixed(1) : '—') +
        ' · PBR ' + (o.val && o.val.pbr && o.val.pbr >= 0.01 ? Number(o.val.pbr).toFixed(2) : '—') +
        ' · RSI ' + (o.tech && o.tech.rsi != null ? Number(o.tech.rsi).toFixed(0) : '—');
      info.appendChild(el('div', 'u2', sub));
      b.appendChild(info);
      var pr = el('div', 'uprice');
      pr.appendChild(el('b', null, priceStr(o, o.price)));
      var sp = el('span', clsChg(o.chg), fmtPct(o.chg, 2));
      pr.appendChild(sp);
      b.appendChild(pr);
      b.addEventListener('click', function () { openSheet(o); });
      box.appendChild(b);
    });
    $('uniCount').textContent = String(STOCKS.length);
    $('uniMore').classList.toggle('hidden', S.uniShown >= list.length);
    $('uniMore').textContent = '더 보기 (' + shown.length + '/' + list.length + ')';
  }

  /* ---------------- presets ---------------- */
  function renderPresets() {
    [['preset1', 'stock'], ['preset2', 'macro']].forEach(function (pair) {
      var box = $(pair[0]);
      box.innerHTML = '';
      PRESETS.filter(function (p) { return p.mode === pair[1]; }).forEach(function (p) {
        var b = el('button', 'preset');
        b.type = 'button';
        var head = el('div', 'pt');
        head.appendChild(el('em', null, '사전 토론'));
        head.appendChild(el('i', null, p.tag + ' · ' + (p.deep ? '2라운드' : '1라운드')));
        b.appendChild(head);
        b.appendChild(el('b', null, p.title));
        b.appendChild(el('span', null, 'CIO 권고: ' + p.mgr.rec.title + ' · 대안 2개'));
        b.addEventListener('click', function () { openPreset(p); });
        box.appendChild(b);
      });
    });
  }

  /* ---------------- Gemini ---------------- */
  function fetchOnce(model, key, prompt, cfg) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
    var body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: Object.assign({ temperature: 0.45, maxOutputTokens: 1200, topP: 0.9 }, cfg || {})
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
    var base = Object.assign({ temperature: 0.35, maxOutputTokens: 1000 }, cfg || {});
    var withSchema = Object.assign({}, base, { responseMimeType: 'application/json', responseSchema: schema });
    return callModels(prompt, withSchema).then(function (r) {
      try { return { json: parseJsonLoose(r.text), model: r.model }; }
      catch (e) {
        return callModels(prompt, base).then(function (r2) { return { json: parseJsonLoose(r2.text), model: r2.model }; });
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
      '너는 한국어로 쓰는 투자 의사결정 위원회의 위원이다. 읽는 사람은 한국에 사는 개인 투자자이고, 이 앱은 주문을 넣지 않는다.',
      '원칙:',
      '1) 제공된 수치만 근거로 쓴다. 없는 값은 "확인 필요"라고 쓰고 절대 지어내지 않는다.',
      '2) 모든 판단에는 숫자를 붙인다(가격·비중·%p·배수·지수).',
      '3) 손절·재검토 기준은 반드시 관찰 가능한 가격·지수 수치로 쓴다.',
      '4) 개인 식별정보(실명·연락처·계좌·회사명)는 쓰지 않는다.',
      '5) 문장은 짧게. 형식은 지정된 JSON만 출력한다.',
      '6) 투자 권유가 아니라 판단 보조다. 확신이 낮으면 confidence를 낮춘다.'
    ].join('\n');
  }
  function marketBlock() {
    var L = ['[시장 스냅샷 — 실측]'];
    (D.macro || []).slice(0, 9).forEach(function (r) {
      if (r.k === '기준금리') { L.push(r.k + ': ' + r.v + ' (' + r.n + ')'); return; }
      L.push(r.k + ': ' + r.v + (r.c ? ' ' + r.c : '') + ' (' + r.n + ')');
    });
    var rr = M.rates || {};
    if (rr.rows) {
      L.push('한국 시장금리(' + (rr.label || '') + '): ' + rr.rows.map(function (x) { return x.name + ' ' + x.value + '%'; }).join(' · '));
      L.push('CD 91일 ' + rr.cd91 + '% · 회사채 AA- 3년 스프레드 ' + rr.creditSpread + '%p · 10-1년 ' + rr.spread10y1y + '%p');
    }
    var br = M.baseRate || {};
    if (br.history) L.push('기준금리 이력: ' + br.history.map(function (h) { return h.date + ' ' + h.value + '%'; }).join(' → '));
    var nsi = M.nsi || {}, cli = M.cli || {}, ex = M.exports || {};
    if (nsi.value != null) L.push('뉴스심리지수(NSI): ' + nsi.value + ' (' + nsiNote() + (nsi.prev != null ? ' · 전월 ' + nsi.prev : '') + ')');
    var cnnFg = rLatest('cnnFg'), vixM = rLatest('vix');
    if (cnnFg.value != null) L.push('미국 CNN 공포탐욕: ' + cnnFg.value + ' — ' + fgBand(cnnFg.value).label + ' (구간: 25 이하 극단적 공포 · 26~44 공포 · 45~55 중립 · 56~74 탐욕 · 75 이상 극단적 탐욕) · ' + (cnnFg.date || ''));
    if (vixM.value != null) L.push('VIX: ' + vixM.value + ' (' + (vixM.date || '') + ')');
    if (cli.value != null) L.push('경기선행지수 순환변동치: ' + cli.value + ' (' + cli.month + (cli.prev != null ? ' · 전월 ' + cli.prev : '') + ')');
    if (ex.avg != null) L.push('일평균 수출: ' + ex.avg + '억 달러 (' + ex.month + ')');
    if (M.gdpForecastNote) L.push(M.gdpForecastNote);
    var vk = M.valuation || {};
    if (vk.rates && vk.rates.kr) L.push('S-RIM 할인율: KR ' + vk.rates.kr.valuePct + '% (' + vk.rates.kr.label + ') · US ' + (vk.rates.us ? vk.rates.us.valuePct + '%' : '—'));
    var u3 = (M.us3 || {}).latest || {};
    if (u3.t10y2y && u3.t10y2y.value != null) L.push('미 장단기(10-2) ' + u3.t10y2y.value + '%p · 미 5년 CDS ' + (u3.cds5y && u3.cds5y.value) + 'bp');
    return L.join('\n');
  }
  function factsBlock(o) {
    if (!o) return '';
    var v = o.val || {}, t = o.tech || {}, L = [];
    L.push('종목: ' + nameOf(o) + ' (' + (o.ticker || o.key) + ', ' + (o.market === 'KR' ? '한국' : '미국') + ')' + (o.rank ? ' · 시총 ' + o.rank + '위' : ''));
    L.push('현재가 ' + priceStr(o, o.price) + ' (' + fmtPct(o.chg, 2) + ') · 시총 ' + (v.mcap || '—') + ' · 업종 ' + (o.theme || '—'));
    L.push('PER ' + (v.per != null ? Number(v.per).toFixed(2) + '배' : (v.perNeg ? '적자' : '—')) +
      (v.cnsPer != null ? ' / 추정 ' + Number(v.cnsPer).toFixed(2) + '배' : '') +
      ' · PBR ' + (v.pbr != null && v.pbr >= 0.01 ? Number(v.pbr).toFixed(2) + '배' : '—') +
      ' · ROE ' + (v.roe != null ? Number(v.roe).toFixed(1) + '%' : (v.roeNA ? 'N/A' : '—')));
    if (v.div != null) L.push('배당수익률 ' + Number(v.div).toFixed(2) + '%');
    if (v.target) L.push('목표주가 컨센서스 ' + priceStr(o, v.target) + ' (' + fmtPct((v.target - o.price) / o.price * 100) + ')' + (v.analysts ? ' · ' + v.analysts + '명' : '') + (v.rec ? ' · 의견 ' + v.rec : ''));
    if (t.hi52 && t.lo52) L.push('52주 ' + priceStr(o, t.lo52) + ' ~ ' + priceStr(o, t.hi52) + ' · 현재 위치 ' + (pos52(o) == null ? '—' : Math.round(pos52(o)) + '%'));
    if (t.ma50) L.push('MA50 ' + priceStr(o, t.ma50) + ' 대비 ' + fmtPct(vsMa(o, t.ma50)));
    if (t.ma200) L.push('MA200 ' + priceStr(o, t.ma200) + ' 대비 ' + fmtPct(vsMa(o, t.ma200)));
    if (t.rsi != null) L.push('RSI(14) ' + Number(t.rsi).toFixed(1) + (t.bars ? ' · 일봉 ' + t.bars + '개' : ''));
    L.push('수익률 1개월 ' + fmtPct(t.ret1m) + ' · 3개월 ' + fmtPct(t.ret3m) + ' · 1년 ' + fmtPct(t.ret52));
    if (t.volToday && t.volAvg20) L.push('거래량 ' + num(t.volToday) + ' / 20일 평균 ' + num(t.volAvg20) + ' (' + (t.volToday / t.volAvg20).toFixed(2) + '배)');
    if (o.srim && o.srim.fair) {
      L.push('S-RIM 적정가 ' + priceStr(o, o.srim.fair) + ' (괴리 ' + fmtPct(gapOf(o)) + ') · ROE ' + o.srim.roe + '%, Ke ' + o.srim.ke + '%, w ' + o.srim.w + (o.srim.weak ? ' [모형 신뢰 낮음: ' + (o.srim.weakWhy || '자본·ROE 왜곡') + ']' : ''));
    } else {
      L.push('S-RIM 없음 (재무 통화·자본 구조)');
    }
    if (o.ms && o.ms.fv) {
      L.push('모닝스타 공정가치 ' + priceStr(o, o.ms.fv) + ' (괴리 ' + fmtPct((o.ms.fv - o.price) / o.price * 100) + ') · ' + o.ms.stars + '★ · 해자 ' + o.ms.moat + ' · 불확실성 ' + o.ms.unc + ' · ' + o.ms.date);
    }
    if (o.brief) L.push('메모: ' + o.brief);
    return L.join('\n');
  }
  function horizonLabel(id) {
    var h = HZ.filter(function (x) { return x.id === id; })[0];
    return h ? h.label + '(' + h.sub + ')' : id;
  }
  function situationLabel(id) {
    var s = SIT.filter(function (x) { return x.id === id; })[0];
    return s ? s.label : id;
  }
  function briefBlock(brief) {
    var L = [];
    if (brief.mode === 'stock') {
      L.push('[사용자 브리프]');
      L.push('- 모드: 종목·포트폴리오 비중 결정');
      L.push('- 투자 시계: ' + horizonLabel(brief.horizon));
      L.push('- 상황: ' + situationLabel(brief.situation));
      if (brief.amount) L.push('- 신규 투입 금액: ' + num(Number(String(brief.amount).replace(/[^0-9]/g, ''))) + '원');
      var sum = Number(brief.cash) || 0;
      var line = [];
      (brief.holdings || []).forEach(function (h) {
        var o = BYKEY[h.key];
        if (!o) return;
        line.push(nameOf(o) + ' ' + h.weight + '%');
        sum += Number(h.weight) || 0;
      });
      line.push('현금 ' + (brief.cash == null ? 0 : brief.cash) + '%');
      L.push('- 보유 비중: ' + line.join(' · ') + ' (합계 ' + Math.round(sum) + '%)');
      L.push('');
      L.push('[보유 종목 실측]');
      if (!(brief.holdings || []).length) L.push('(보유 종목 없음 — 전액 현금)');
      (brief.holdings || []).forEach(function (h, i) {
        var o = BYKEY[h.key];
        if (!o) return;
        L.push((i + 1) + ') ' + factsBlock(o).split('\n').join('\n   '));
      });
    } else {
      L.push('[사용자 브리프]');
      L.push('- 모드: 거시·자산배분 종합 액션');
      var a = brief.alloc || {};
      if (a.stock == null && a.bond == null && a.cash == null) {
        L.push('- 큰 자산 비중: 미입력 (추천 비중을 새로 제시해야 함)');
      } else {
        L.push('- 큰 자산 비중: 주식 ' + (a.stock == null ? '—' : a.stock) + '% · 채권/예금 ' + (a.bond == null ? '—' : a.bond) + '% · 현금 ' + (a.cash == null ? '—' : a.cash) + '%');
      }
      L.push('- 투자 시계 참고: ' + horizonLabel(brief.horizon || 'long'));
    }
    L.push('');
    L.push(marketBlock());
    return L.join('\n');
  }
  function candidatesBlock() {
    var pools = D.pools || {}, L = ['[검토 후보 — 데이터에서 자동 선별]'];
    function line(k) {
      var o = BYKEY[k];
      if (!o) return null;
      return nameOf(o) + '(' + (o.ticker || o.key) + ') ' + priceStr(o, o.price) + ' · PER ' + (o.val && o.val.per ? Number(o.val.per).toFixed(1) : '—') +
        ' · PBR ' + (o.val && o.val.pbr && o.val.pbr >= 0.01 ? Number(o.val.pbr).toFixed(2) : '—') +
        (o.srim && o.srim.fair ? ' · S-RIM ' + priceStr(o, o.srim.fair) + '(' + fmtPct(gapOf(o)) + ')' : '') +
        (o.tech && o.tech.rsi != null ? ' · RSI ' + Number(o.tech.rsi).toFixed(0) : '');
    }
    var s = (pools.srim || []).slice(0, 8).map(line).filter(Boolean);
    if (s.length) L.push('- S-RIM 저평가 상위: ' + s.join(' / '));
    var m = (pools.moat || []).map(line).filter(Boolean);
    if (m.length) L.push('- 모닝스타 해자 6: ' + m.join(' / '));
    var g = (pools.growth || []).slice(0, 6).map(line).filter(Boolean);
    if (g.length) L.push('- 성장 사이클: ' + g.join(' / '));
    return L.join('\n');
  }
  function priorBlock(ctx) {
    if (!ctx) return '';
    var L = [];
    if (ctx.prior) {
      L.push('[직전 토론 — 같은 브리프로 이미 낸 판단]');
      (ctx.prior.agents || []).forEach(function (a) {
        L.push('- ' + a.name + ' [' + (a.view || '') + '] ' + (a.headline || '') + ((a.points && a.points.length) ? ' / ' + a.points.join(' ') : ''));
      });
      if (ctx.prior.mgr) {
        L.push('- CIO 권고: ' + ctx.prior.mgr.rec.title + ' (' + ctx.prior.mgr.rec.action + ')');
        if (ctx.prior.mgr.summary) L.push('  요지: ' + ctx.prior.mgr.summary);
      }
      L.push('');
    }
    if (ctx.condition) {
      L.push('[추가 조건] ' + ctx.condition);
      L.push('이 조건은 사용자가 새로 붙인 것이다. 반드시 지키고, 직전 판단에서 조건 때문에 성립하지 않는 부분은 분명히 지적하며 필요한 만큼 입장을 바꿔라.');
      L.push('');
    }
    return L.join('\n');
  }
  var AGENT_SCHEMA = {
    type: 'object',
    properties: {
      view: { type: 'string', enum: ['진입', '분할매수', '관망', '비중축소'] },
      headline: { type: 'string' },
      points: { type: 'array', items: { type: 'string' } },
      numbers: { type: 'array', items: { type: 'string' } },
      note: { type: 'string' }
    },
    required: ['view', 'headline', 'points', 'numbers', 'note']
  };
  function agentPrompt(def, brief, ctx) {
    var modeRule = brief.mode === 'stock'
      ? 'view는 이 포트폴리오에 대한 판단이다: 진입(새로 사기 좋음) / 분할매수(나눠서 사기) / 관망(지금은 아무것도 하지 않음) / 비중축소(줄이기).'
      : 'view는 주식 위험노출에 대한 판단이다: 진입(주식 비중 확대) / 분할매수(나눠서 확대) / 관망(현 비중 유지) / 비중축소(주식 줄이기).';
    return [
      baseRules(),
      '',
      briefBlock(brief),
      '',
      candidatesBlock(),
      '',
      priorBlock(ctx),
      '[너의 역할] ' + def.name + ' — ' + def.sub,
      def.ask,
      modeRule,
      '',
      '[출력] 아래 JSON만. 다른 말은 쓰지 않는다.',
      '{"view":"진입|분할매수|관망|비중축소","headline":"30자 이내 한 줄 결론","points":["45자 이내 근거(숫자 포함)","45자 이내 근거","45자 이내 근거"],"numbers":["핵심 수치 1","핵심 수치 2"],"note":"45자 이내 보충(없으면 빈 문자열)"}',
      'points는 3개, numbers는 2~3개. 숫자는 제공된 값과 정확히 일치해야 한다.'
    ].join('\n');
  }
  function rebutPrompt(def, brief, agents, ctx) {
    var others = agents.filter(function (x) { return x.id !== def.id; }).map(function (x) {
      return '- ' + x.name + ' [' + x.view + '] ' + x.headline + ' / ' + (x.points || []).join(' ');
    }).join('\n');
    return [
      baseRules(),
      '',
      briefBlock(brief),
      '',
      ctx && ctx.condition ? '[추가 조건] ' + ctx.condition + '\n' : '',
      '[1라운드 다른 위원들의 주장]',
      others,
      '',
      '[너의 1라운드 주장] ' + def.view + ' — ' + def.headline + ' / ' + (def.points || []).join(' '),
      '',
      '[요구] 다른 위원 주장 중 가장 약한 지점 하나를 숫자로 반박하거나, 반박할 것이 없으면 그 이유를 쓴다. 그 뒤 자기 입장을 유지할지 수정할지 정한다.',
      '너의 역할: ' + def.name + ' — ' + def.ask,
      '',
      '[출력] JSON만.',
      '{"position":"유지|수정","view":"진입|분할매수|관망|비중축소","rebut":"80자 이내"}'
    ].join('\n');
  }
  var REBUT_SCHEMA = {
    type: 'object',
    properties: {
      position: { type: 'string', enum: ['유지', '수정'] },
      view: { type: 'string', enum: ['진입', '분할매수', '관망', '비중축소'] },
      rebut: { type: 'string' }
    },
    required: ['position', 'view', 'rebut']
  };
  function cioPrompt(brief, agents, ctx) {
    var body = agents.map(function (a) {
      return '### ' + a.name + ' [' + a.view + ']\n' + a.headline + '\n' + (a.points || []).map(function (p) { return '- ' + p; }).join('\n') +
        ((a.numbers && a.numbers.length) ? '\n수치: ' + a.numbers.join(' · ') : '') +
        (a.rebut ? '\n(2R ' + (a.changed ? '입장 수정' : '반박') + ') ' + a.rebut : '');
    }).join('\n\n');
    var planRule = brief.mode === 'stock'
      ? [
        '- recommendation.stockPlan: 보유 종목과 후보에서 고른 최대 6개. name은 제공된 종목 이름 그대로, target은 목표 비중(정수 %), action은 확대|축소|유지|정리 중 하나.',
        '- stockPlan 목표 비중 합계 + 현금 목표 = 100이 되게 맞춘다. 현금 목표는 recommendation.cashTarget에 정수로 쓴다.',
        '- alloc은 쓰지 않는다(빈 객체).'
      ].join('\n')
      : [
        '- recommendation.alloc: 주식·채권/예금·현금 목표 비중(정수 %, 합계 100). stockPlan은 빈 배열.',
        '- 사용자가 비중을 입력했다면 현재 vs 목표 차이와 리밸런싱 방향이 드러나게 쓴다.'
      ].join('\n');
    return [
      baseRules(),
      '',
      briefBlock(brief),
      '',
      '[위원회 토론 전문]',
      body,
      '',
      priorBlock(ctx),
      '[요구] 너는 CIO(최고투자책임자)다. 위 토론을 종합해 오늘 실행할 결정을 낸다.',
      '- regime: 위험선호|중립|위험회피 중 하나.',
      '- summary: 3~4문장. 무엇으로 모였고 무엇이 쟁점이었는지, 위원이 갈린 지점을 포함.',
      '- reasoning: 결정 근거 3개(각 45자 이내, 숫자 포함).',
      '- recommendation: 최종 권고안 1개. title(25자 이내), action(진입|분할매수|관망|비중축소), entry(진입·매수 트리거, 수치), adjust(비중조절 트리거, 수치), stop(손절·재검토 트리거, 수치), why(한 줄 근거).',
      planRule,
      '- alternatives: 대안 2개. 각각 recommendation과 방향이 달라야 한다(하나는 완만한 안, 하나는 반대 방향). 같은 형식을 쓴다.',
      '- confidence: 1~5 정수. next: 다음에 확인할 것 1문장(날짜·지표).',
      ctx && ctx.condition ? '[추가 조건] ' + ctx.condition + ' — 반드시 만족해야 한다. 만족하는 안이 없으면 action="관망"으로 결론내고 summary에 이유를 쓴다.' : '',
      '비중 합계는 100이어야 한다. 숫자·종목 이름은 제공된 값과 일치해야 한다.',
      '',
      '[출력] JSON만.'
    ].join('\n');
  }
  var PLAN_PROPS = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      target: { type: 'integer' },
      action: { type: 'string', enum: ['확대', '축소', '유지', '정리'] }
    },
    required: ['name', 'target', 'action']
  };
  var OPT_PROPS = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      action: { type: 'string', enum: ['진입', '분할매수', '관망', '비중축소'] },
      stockPlan: { type: 'array', items: PLAN_PROPS },
      cashTarget: { type: 'integer' },
      alloc: {
        type: 'object',
        properties: { stock: { type: 'integer' }, bond: { type: 'integer' }, cash: { type: 'integer' } },
        required: ['stock', 'bond', 'cash']
      },
      entry: { type: 'string' },
      adjust: { type: 'string' },
      stop: { type: 'string' },
      why: { type: 'string' }
    },
    required: ['title', 'action', 'entry', 'adjust', 'stop', 'why']
  };
  var CIO_SCHEMA = {
    type: 'object',
    properties: {
      regime: { type: 'string', enum: ['위험선호', '중립', '위험회피'] },
      summary: { type: 'string' },
      reasoning: { type: 'array', items: { type: 'string' } },
      recommendation: OPT_PROPS,
      alternatives: { type: 'array', items: OPT_PROPS },
      confidence: { type: 'integer' },
      next: { type: 'string' }
    },
    required: ['regime', 'summary', 'reasoning', 'recommendation', 'alternatives', 'confidence', 'next']
  };

  /* ---------------- normalize ---------------- */
  function normView(v) {
    var s = String(v || '').replace(/\s/g, '');
    if (s.indexOf('축소') >= 0) return '비중축소';
    if (s.indexOf('분할') >= 0) return '분할매수';
    if (s.indexOf('관망') >= 0 || s.indexOf('보류') >= 0 || s.indexOf('유지') >= 0) return '관망';
    if (s.indexOf('진입') >= 0 || s.indexOf('매수') >= 0 || s.indexOf('확대') >= 0) return '진입';
    return '관망';
  }
  function normAgent(j) {
    j = j || {};
    var pts = Array.isArray(j.points) ? j.points : [];
    var nums = Array.isArray(j.numbers) ? j.numbers : [];
    return {
      view: normView(j.view),
      headline: String(j.headline || '').trim(),
      points: pts.slice(0, 4).map(function (p) { return String(p).trim(); }).filter(Boolean),
      numbers: nums.slice(0, 3).map(function (p) { return String(p).trim(); }).filter(Boolean),
      note: String(j.note || '').trim()
    };
  }
  function normPlan(a) {
    if (!Array.isArray(a)) return [];
    return a.slice(0, 6).map(function (x) {
      x = x || {};
      var t = parseInt(x.target, 10);
      return {
        name: String(x.name || '').trim(),
        target: isFinite(t) ? Math.max(0, Math.min(100, t)) : null,
        action: String(x.action || '유지').trim()
      };
    }).filter(function (x) { return x.name; });
  }
  function normAlloc(a) {
    if (!a || typeof a !== 'object') return null;
    var out = {};
    var any = false;
    ['stock', 'bond', 'cash'].forEach(function (k) {
      var v = a[k];
      if (v === null || v === undefined || v === '' || !isFinite(Number(v))) { out[k] = null; return; }
      out[k] = Math.max(0, Math.min(100, Math.round(Number(v))));
      any = true;
    });
    return any ? out : null;
  }
  function normOpt(o, mode) {
    o = o || {};
    var cashT = parseInt(o.cashTarget, 10);
    return {
      title: String(o.title || '제목 없음').trim(),
      action: normView(o.action),
      stockPlan: mode === 'stock' ? normPlan(o.stockPlan) : [],
      cashTarget: mode === 'stock' && isFinite(cashT) ? Math.max(0, Math.min(100, cashT)) : null,
      alloc: mode === 'macro' ? normAlloc(o.alloc) : null,
      entry: String(o.entry || '').trim(),
      adjust: String(o.adjust || '').trim(),
      stop: String(o.stop || '').trim(),
      why: String(o.why || '').trim()
    };
  }
  function normMgr(j, mode) {
    j = j || {};
    var alts = Array.isArray(j.alternatives) ? j.alternatives.slice(0, 2) : [];
    while (alts.length < 2) alts.push({});
    var reg = String(j.regime || '중립');
    if (['위험선호', '중립', '위험회피'].indexOf(reg) < 0) reg = '중립';
    return {
      regime: reg,
      summary: String(j.summary || '').trim(),
      reasoning: (Array.isArray(j.reasoning) ? j.reasoning : []).slice(0, 4).map(function (r) { return String(r).trim(); }),
      rec: normOpt(j.recommendation, mode),
      alts: [normOpt(alts[0], mode), normOpt(alts[1], mode)],
      confidence: Math.max(1, Math.min(5, parseInt(j.confidence, 10) || 3)),
      next: String(j.next || '').trim()
    };
  }

  /* ---------------- brief build / render ---------------- */
  function makeBrief(mode) {
    if (mode === 'stock') {
      return {
        mode: 'stock',
        horizon: S.pf.horizon,
        situation: S.pf.situation,
        amount: S.pf.amount || '',
        cash: S.pf.cash,
        holdings: S.pf.holdings.map(function (h) { return { key: h.key, weight: h.weight }; })
      };
    }
    return {
      mode: 'macro',
      horizon: 'long',
      alloc: { stock: S.alloc.stock, bond: S.alloc.bond, cash: S.alloc.cash }
    };
  }
  function briefTopic(brief) {
    if (brief.mode === 'stock') {
      var names = (brief.holdings || []).map(function (h) { return BYKEY[h.key] ? nameOf(BYKEY[h.key]) : ''; }).filter(Boolean);
      var head = names.length ? (names[0] + (names.length > 1 ? ' 외 ' + (names.length - 1) + '종목' : '')) : '전액 현금';
      return head + ' · ' + horizonLabel(brief.horizon) + ' · ' + situationLabel(brief.situation);
    }
    var a = brief.alloc || {};
    if (a.stock == null && a.bond == null && a.cash == null) return '자산배분 추천 · 비중 미입력 · ' + computeRegime().label;
    return '주식 ' + (a.stock == null ? '—' : a.stock) + ' / 채권·예금 ' + (a.bond == null ? '—' : a.bond) + ' / 현금 ' + (a.cash == null ? '—' : a.cash) + ' · ' + horizonLabel(brief.horizon || 'long');
  }
  function renderBrief(brief) {
    var box = $('briefCard');
    box.innerHTML = '';
    box.appendChild(el('div', 'blab', brief.mode === 'stock' ? 'BRIEF · 종목·비중' : 'BRIEF · 거시·자산배분'));
    var title = el('h3');
    title.textContent = brief.mode === 'stock'
      ? (brief.holdings.length ? brief.holdings.length + '종목 · ' + horizonLabel(brief.horizon) : '전액 현금 · ' + horizonLabel(brief.horizon))
      : (brief.alloc && brief.alloc.stock != null ? '현재 주식 ' + brief.alloc.stock + '%' : '자산 비중 미입력');
    box.appendChild(title);
    var row = el('div', 'brow');
    row.appendChild(el('span', null, situationLabel(brief.situation || 'rebal')));
    row.appendChild(el('span', null, computeRegime().label));
    if (brief.mode === 'stock' && brief.amount) row.appendChild(el('span', null, '투입 ' + num(Number(String(brief.amount).replace(/[^0-9]/g, ''))) + '원'));
    box.appendChild(row);
    var ul = el('ul');
    if (brief.mode === 'stock') {
      (brief.holdings || []).forEach(function (h) {
        var o = BYKEY[h.key];
        if (!o) return;
        var li = el('li');
        li.appendChild(el('em', null, h.weight + '%'));
        li.appendChild(el('b', null, nameOf(o) + '  ' + priceStr(o, o.price) + ' ' + fmtPct(o.chg)));
        ul.appendChild(li);
      });
      var lc = el('li');
      lc.appendChild(el('em', null, (brief.cash == null ? 0 : brief.cash) + '%'));
      lc.appendChild(el('b', null, '현금'));
      ul.appendChild(lc);
    } else {
      var a = brief.alloc || {};
      var kr = kospiNow();
      var li1 = el('li');
      li1.appendChild(el('em', null, '시장'));
      li1.appendChild(el('b', null, '코스피 ' + kr.v + ' ' + (kr.c || '') + ' · VIX ' + (rLatest('vix').value || '—') + ' · F&G ' + (rLatest('cnnFg').value || '—')));
      ul.appendChild(li1);
      if (a.stock != null || a.bond != null || a.cash != null) {
        var li2 = el('li');
        li2.appendChild(el('em', null, '현재'));
        li2.appendChild(el('b', null, '주식 ' + (a.stock == null ? '—' : a.stock) + '% · 채권/예금 ' + (a.bond == null ? '—' : a.bond) + '% · 현금 ' + (a.cash == null ? '—' : a.cash) + '%'));
        ul.appendChild(li2);
      } else {
        var li3 = el('li');
        li3.appendChild(el('em', null, '입력'));
        li3.appendChild(el('b', null, '비중 미입력 → 추천 비중을 새로 제시'));
        ul.appendChild(li3);
      }
    }
    box.appendChild(ul);
    var lr = el('div', 'applinkrow');
    var order = brief.mode === 'stock'
      ? ['trading-agents/', 'valuation-lab/', 'macro-desk/']
      : ['macro-desk/', 'valuation-lab/', 'trading-agents/'];
    LINKS.filter(function (a) { return order.indexOf(a.path) >= 0; }).sort(function (a, b) {
      return order.indexOf(a.path) - order.indexOf(b.path);
    }).forEach(function (a) {
      var lk = el('a', 'alink', a.name + ' ↗');
      lk.href = 'https://teri7425.github.io/daily-radar/' + a.path;
      lk.target = '_blank';
      lk.rel = 'noopener';
      lr.appendChild(lk);
    });
    box.appendChild(lr);
  }

  /* ---------------- progress ---------------- */
  function buildSteps() {
    var row = $('stepRow');
    row.innerHTML = '';
    STEP_LABELS.forEach(function (lab, i) {
      var d = el('div', 'sstep');
      d.id = 'stp-' + i;
      d.appendChild(el('span', null, lab));
      var line = el('div', 'sline');
      line.appendChild(el('i'));
      d.appendChild(line);
      row.appendChild(d);
    });
  }
  function setProgress(step, msg, pct) {
    $('pmsg').textContent = msg;
    var P = Math.max(0, Math.min(100, pct));
    $('pbar').style.width = P + '%';
    for (var i = 0; i < STEP_LABELS.length; i++) {
      var n = $('stp-' + i);
      if (!n) continue;
      n.classList.remove('cur', 'fin');
      if (i < step) n.classList.add('fin');
      if (i === step) n.classList.add('cur');
      var fill = n.querySelector('.sline i');
      if (fill) fill.style.width = (i < step ? 100 : (i === step ? Math.max(10, Math.min(100, P)) : 0)) + '%';
    }
  }

  /* ---------------- agent cards ---------------- */
  var VIEW_CLS = { '진입': 'buy', '분할매수': 'part', '관망': 'wait2', '비중축소': 'cut' };
  function badgeOf(a) {
    if (!a.view) return '<span class="abadge wait2">발언 대기</span>';
    return '<span class="abadge ' + (VIEW_CLS[a.view] || 'wait2') + '">' + esc(a.view) + '</span>';
  }
  function renderAgents() {
    var box = $('agentList');
    box.innerHTML = '';
    var list = (S.cur && S.cur.agents) || [];
    list.forEach(function (a) {
      var card = el('div', 'acard' + (a.view ? ' done' : ' wait'));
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
      if (a.numbers && a.numbers.length) {
        var nb = el('div', 'anums');
        a.numbers.forEach(function (n) { nb.appendChild(el('span', null, n)); });
        card.appendChild(nb);
      }
      if (a.note) card.appendChild(el('p', 'anote', a.note));
      if (a.rebut) {
        var r = el('div', 'arebut');
        r.innerHTML = '<b>' + (a.changed ? '2R 입장 수정' : '2R 반박') + '</b> ' + esc(a.rebut);
        card.appendChild(r);
      }
      box.appendChild(card);
    });
  }

  /* ---------------- option cards ---------------- */
  /* 토론은 브리프 스냅샷을 기준으로 한다(이후 사용자가 입력을 바꿔도 비교 기준은 그때 그대로) */
  function basePf() {
    return (S.cur && S.cur.brief && S.cur.brief.mode === 'stock') ? S.cur.brief : S.pf;
  }
  function baseAlloc() {
    return (S.cur && S.cur.brief && S.cur.brief.mode === 'macro' && S.cur.brief.alloc) ? S.cur.brief.alloc : S.alloc;
  }
  function pfWeightOf(o) {
    if (!o) return null;
    var src = basePf();
    var h = (src.holdings || []).filter(function (x) { return x.key === o.key; })[0];
    return h ? Number(h.weight) : null;
  }
  function deltaCell(d) {
    if (d == null || !isFinite(d)) return '<td class="flat">—</td>';
    if (Math.abs(d) < 0.5) return '<td class="flat">0</td>';
    return '<td class="' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '+' : '') + (Math.round(d * 10) / 10) + '%p</td>';
  }
  function planTable(o) {
    var t = el('table', 'otable');
    t.innerHTML = '<thead><tr><th>종목</th><th>현재</th><th>목표</th><th>차이</th><th>액션</th></tr></thead>';
    var tb = el('tbody');
    (o.stockPlan || []).forEach(function (p) {
      var so = findStock(p.name);
      var cur = so ? pfWeightOf(so) : null;
      var d = (cur != null && p.target != null) ? p.target - cur : null;
      var tr = el('tr');
      tr.innerHTML = '<td>' + esc(p.name) + '</td>' +
        '<td>' + (cur == null ? '—' : cur + '%') + '</td>' +
        '<td><b>' + (p.target == null ? '—' : p.target + '%') + '</b></td>' +
        deltaCell(d) +
        '<td class="act">' + esc(p.action) + '</td>';
      tb.appendChild(tr);
    });
    if (o.cashTarget != null) {
      var curCash = basePf().cash;
      var cd = curCash != null ? o.cashTarget - curCash : null;
      var trc = el('tr');
      trc.innerHTML = '<td>현금</td><td>' + (curCash == null ? '—' : curCash + '%') + '</td><td><b>' + o.cashTarget + '%</b></td>' +
        deltaCell(cd) + '<td class="act">' + (cd == null ? '—' : cd > 0 ? '확대' : cd < 0 ? '축소' : '유지') + '</td>';
      tb.appendChild(trc);
    }
    t.appendChild(tb);
    return t;
  }
  var ASSET_LABEL = { stock: '주식', bond: '채권·예금', cash: '현금' };
  function allocTable(o) {
    var a = o.alloc;
    if (!a) return null;
    var cur = baseAlloc() || {};
    var hasCur = cur.stock != null || cur.bond != null || cur.cash != null;
    var t = el('table', 'otable');
    if (hasCur) {
      t.innerHTML = '<thead><tr><th>자산</th><th>현재</th><th>목표</th><th>차이</th><th>액션</th></tr></thead>';
    } else {
      t.innerHTML = '<thead><tr><th>자산</th><th>목표</th><th>비중</th></tr></thead>';
    }
    var tb = el('tbody');
    var sum = 0;
    ['stock', 'bond', 'cash'].forEach(function (k) {
      var target = a[k];
      if (target != null) sum += target;
      var tr = el('tr');
      if (hasCur) {
        var c = cur[k];
        var d = (c != null && target != null) ? target - c : null;
        tr.innerHTML = '<td>' + ASSET_LABEL[k] + '</td><td>' + (c == null ? '—' : c + '%') + '</td><td><b>' + (target == null ? '—' : target + '%') + '</b></td>' +
          deltaCell(d) + '<td class="act">' + (d == null ? '—' : d > 0 ? '확대' : d < 0 ? '축소' : '유지') + '</td>';
      } else {
        tr.innerHTML = '<td>' + ASSET_LABEL[k] + '</td><td><b>' + (target == null ? '—' : target + '%') + '</b></td><td class="act">' + (target == null ? '—' : target >= 50 ? '중심' : target >= 20 ? '보조' : '대기') + '</td>';
      }
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    var box = el('div');
    box.appendChild(t);
    if (sum !== 100) box.appendChild(el('p', 'osum', '목표 합계 ' + sum + '% — 100%가 아니므로 비중을 조정해 적용하세요.'));
    if (!hasCur) box.appendChild(el('p', 'osum', '내 비중을 입력하면 현재 vs 목표 비교표와 리밸런싱 액션이 함께 나옵니다.'));
    return box;
  }
  function optionCard(o, tag, cls, mode) {
    var card = el('div', ('opt ' + cls).trim());
    var head = el('div', 'ohead');
    head.appendChild(el('div', 'otag', tag));
    head.appendChild(el('span', 'abadge ' + (VIEW_CLS[o.action] || 'wait2'), o.action));
    card.appendChild(head);
    card.appendChild(el('p', 'otitle', o.title));
    if (mode === 'stock' && o.stockPlan && o.stockPlan.length) card.appendChild(planTable(o));
    if (mode === 'macro') {
      var at = allocTable(o);
      if (at) card.appendChild(at);
    }
    function row(label, val) {
      if (!val) return;
      var r = el('div', 'orow');
      r.appendChild(el('em', null, label));
      r.appendChild(el('span', null, val));
      card.appendChild(r);
    }
    row('진입', o.entry);
    row('비중조절', o.adjust);
    row('손절·재검토', o.stop);
    if (o.why) card.appendChild(el('p', 'osum', o.why));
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
    $('mgrRegime').innerHTML = '';
    var rc = el('span', null, '국면 · ' + m.regime + ' · 신뢰도 ' + m.confidence + '/5');
    $('mgrRegime').appendChild(rc);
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
    box.appendChild(optionCard(Object.assign({}, m.rec, { which: 'rec' }), '최종 권고안', 'rec', S.cur.mode));
    box.appendChild(optionCard(Object.assign({}, m.alts[0], { which: 'alt1' }), '대안 1', '', S.cur.mode));
    box.appendChild(optionCard(Object.assign({}, m.alts[1], { which: 'alt2' }), '대안 2', '', S.cur.mode));
    $('mgrNext').textContent = m.next ? '다음 확인: ' + m.next : '';
    $('mgrCard').classList.remove('hidden');
    $('decBar').classList.remove('hidden');
  }

  /* ---------------- run ---------------- */
  function checkBrief(brief) {
    if (brief.mode === 'stock') {
      var sum = Number(brief.cash) || 0;
      (brief.holdings || []).forEach(function (h) { sum += Number(h.weight) || 0; });
      if (!(brief.holdings || []).length && !brief.cash) {
        toast('종목을 담거나 현금 비중을 입력해 주세요 (비우면 현금 100%로 봅니다)');
        brief.cash = 100;
      }
      if (Math.abs(sum - 100) > 1 && (brief.holdings || []).length) {
        return '비중 합계가 ' + Math.round(sum) + '%입니다. 100%로 맞춰 주세요.';
      }
    }
    return '';
  }
  function startDebate(mode) {
    var brief = makeBrief(mode);
    if (!S.key) {
      toast('Gemini API 키를 먼저 저장해 주세요 (설정)');
      showTab('set');
      $('keyInput').focus();
      return;
    }
    var err = checkBrief(brief);
    if (err) { toast(err); return; }
    runDebate(brief, S.deep, false, null);
  }
  function runDebate(brief, deep, preset, ctx) {
    if (S.running) { toast('이미 토론이 진행 중입니다'); return; }
    S.running = true;
    var cond = ctx && ctx.condition ? String(ctx.condition).trim() : '';
    var priorConds = (ctx && ctx.prior && Array.isArray(ctx.prior.conds)) ? ctx.prior.conds.slice()
      : (ctx && ctx.prior && ctx.prior.condition ? [ctx.prior.condition] : []);
    S.cur = {
      mode: brief.mode,
      brief: JSON.parse(JSON.stringify(brief)),
      topic: briefTopic(brief),
      deep: !!deep,
      preset: !!preset,
      at: nowText(),
      model: '',
      condition: cond,
      conds: priorConds.concat(cond ? [cond] : []),
      agents: AGENTS.map(function (a) {
        return { id: a.id, name: a.name, sub: a.sub, ico: a.ico, view: '', headline: '', points: [], numbers: [], note: '', rebut: '', changed: false, position: '' };
      }),
      mgr: null,
      decided: ''
    };
    ['mgrCard', 'decBar', 'condPanel', 'doneCard', 'debateActs', 'dbErr'].forEach(function (id) { $(id).classList.add('hidden'); });
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) { b.classList.remove('picked'); });
    $('dbErr').innerHTML = '';
    showTab('debate');
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbTopic').textContent = S.cur.topic;
    $('dbMeta').textContent = S.cur.at + ' · ' + (brief.mode === 'stock' ? '종목·비중' : '거시·배분') + ' · ' + (deep ? '2라운드' : '1라운드') + (preset ? ' · 사전 토론' : '') + (cond ? ' · 조건 재토론' : '');
    buildSteps();
    renderBrief(S.cur.brief);
    renderAgents();
    var total = 5 * (deep ? 2 : 1) + 1;
    var done = 0;
    var failed = false;
    setProgress(0, '브리프 확인 · 다섯 위원이 같은 수치를 봅니다…', 3);

    var seq = Promise.resolve();
    AGENTS.forEach(function (def, idx) {
      seq = seq.then(function () {
        if (failed) return;
        setProgress(idx, '1라운드 · ' + def.name + ' 발언 중… (' + (idx + 1) + '/5)', Math.round(done / total * 100));
        return askJson(agentPrompt(def, S.cur.brief, ctx), AGENT_SCHEMA, { temperature: 0.45, maxOutputTokens: 700 })
          .then(function (r) {
            var na = normAgent(r.json);
            Object.assign(S.cur.agents[idx], na);
            if (r.model) S.cur.model = r.model;
            renderAgents();
            done++;
            setProgress(idx + 1, '1라운드 · ' + def.name + ' 완료', Math.round(done / total * 100));
          });
      });
    });

    if (deep) {
      seq = seq.then(function () {
        if (failed) return;
        setProgress(4, '2라운드 · 서로의 주장에 반박합니다…', Math.round(done / total * 100));
      });
      AGENTS.forEach(function (def, idx) {
        seq = seq.then(function () {
          if (failed) return;
          setProgress(4, '2라운드 · ' + def.name + ' 반박 준비… (' + (idx + 1) + '/5)', Math.round(done / total * 100));
          return askJson(rebutPrompt(def, S.cur.brief, S.cur.agents, ctx), REBUT_SCHEMA, { temperature: 0.5, maxOutputTokens: 420 })
            .then(function (r) {
              var a = S.cur.agents[idx];
              var j = r.json || {};
              a.rebut = String(j.rebut || '').trim();
              a.position = String(j.position || '유지');
              var nv = normView(j.view || a.view);
              a.changed = nv !== a.view;
              a.view = nv;
              if (r.model) S.cur.model = r.model;
              renderAgents();
              done++;
              setProgress(4, '2라운드 · ' + def.name + ' 완료', Math.round(done / total * 100));
            });
        });
      });
    }

    seq = seq.then(function () {
      if (failed) return;
      setProgress(5, 'CIO · 최종 권고안과 대안 2개를 정리합니다…', Math.round(done / total * 100));
      return askJson(cioPrompt(S.cur.brief, S.cur.agents, ctx), CIO_SCHEMA, { temperature: 0.4, maxOutputTokens: 1800 });
    }).then(function (r) {
      if (failed) return;
      if (r && r.model) S.cur.model = r.model;
      S.cur.mgr = normMgr(r.json, S.cur.mode);
      renderManager();
      done = total;
      setProgress(5, '결정 완료 · 최종 권고안을 채택하거나 대안을 고르세요', 100);
      S.running = false;
      $('debateActs').classList.remove('hidden');
    }).catch(function (err) {
      failed = true;
      S.running = false;
      showError(err);
    });
  }
  function showError(err) {
    var box = $('dbErr');
    box.innerHTML = '';
    var d = el('div', 'err');
    if (err && (err.code === 'NO_KEY' || err.message === 'NO_KEY')) {
      d.innerHTML = '<b>Gemini API 키가 없습니다.</b> 설정에서 키를 저장하거나, 사전 토론으로 흐름을 먼저 볼 수 있습니다.';
      $('pmsg').textContent = '키 필요';
    } else if (err && err.message === 'KEY_OR_REQUEST') {
      d.innerHTML = '<b>키 또는 요청이 거부되었습니다(400/403).</b> 키와 모델 권한을 확인해 주세요.<br>모델: ' +
        ((err.tried || []).map(function (t) { return esc(t.model) + '(' + esc(t.status) + ')'; }).join(' · '));
      $('pmsg').textContent = '요청 거부';
    } else if (err && err.message === 'ALL_FAILED') {
      d.innerHTML = '<b>모든 모델 호출이 실패했습니다.</b><br>' +
        ((err.tried || []).map(function (t) { return esc(t.model) + ' · ' + esc(t.status || '요청 실패'); }).join('<br>')) +
        '<br>잠시 뒤 다시 시도하거나 사전 토론을 열어 보세요.';
      $('pmsg').textContent = '호출 실패';
    } else {
      d.innerHTML = '<b>토론을 마치지 못했습니다.</b> ' + esc((err && err.message) || '알 수 없는 오류') +
        '<br>이미 나온 위원 발언은 남겨 두었습니다. 같은 브리프로 다시 시도해 주세요.';
      $('pmsg').textContent = '일부 실패';
    }
    box.appendChild(d);
    if (S.cur && S.cur.mgr) renderManager();
    $('debateActs').classList.remove('hidden');
  }

  /* ---------------- decision ---------------- */
  var PICK_LABEL = { rec: '최종 권고안 채택', alt1: '대안 1 선택', alt2: '대안 2 선택', hold: '보류' };
  function pickOption(which) {
    var m = S.cur.mgr;
    if (which === 'rec') return Object.assign({ which: which }, m.rec);
    if (which === 'alt1') return Object.assign({ which: which }, m.alts[0]);
    if (which === 'alt2') return Object.assign({ which: which }, m.alts[1]);
    return {
      which: 'hold', title: '보류 — 이번에는 움직이지 않는다', action: '관망',
      stockPlan: [], cashTarget: null, alloc: null,
      entry: '', adjust: '', stop: '다음 기준일(12/9 FOMC) 확인 뒤 다시 토론',
      why: '지금의 위험·수익 구조가 결정을 요구하지 않는다고 판단.'
    };
  }
  function planLines(o, brief) {
    var L = [];
    var pf = (brief && brief.mode === 'stock') ? brief : S.pf;
    var al = (brief && brief.mode === 'macro' && brief.alloc) ? brief.alloc : S.alloc;
    function weightOf(so) {
      var h = (pf.holdings || []).filter(function (x) { return x.key === so.key; })[0];
      return h ? Number(h.weight) : null;
    }
    if (o.stockPlan && o.stockPlan.length) {
      o.stockPlan.forEach(function (p) {
        var so = findStock(p.name);
        var cur = so ? weightOf(so) : null;
        var d = (cur != null && p.target != null) ? p.target - cur : null;
        L.push('- ' + p.name + ': ' + (cur == null ? '현재 —' : '현재 ' + cur + '%') + ' → 목표 ' + (p.target == null ? '—' : p.target + '%') +
          (d == null ? '' : ' (' + (d > 0 ? '+' : '') + (Math.round(d * 10) / 10) + '%p, ' + p.action + ')'));
      });
      if (o.cashTarget != null) L.push('- 현금: ' + (pf.cash == null ? '현재 —' : '현재 ' + pf.cash + '%') + ' → 목표 ' + o.cashTarget + '%');
    }
    if (o.alloc) {
      L.push('- 목표 비중: 주식 ' + (o.alloc.stock == null ? '—' : o.alloc.stock + '%') + ' / 채권·예금 ' + (o.alloc.bond == null ? '—' : o.alloc.bond + '%') + ' / 현금 ' + (o.alloc.cash == null ? '—' : o.alloc.cash + '%'));
      var cur = al || {};
      if (cur.stock != null || cur.bond != null || cur.cash != null) {
        L.push('- 현재 비중: 주식 ' + (cur.stock == null ? '—' : cur.stock + '%') + ' / 채권·예금 ' + (cur.bond == null ? '—' : cur.bond + '%') + ' / 현금 ' + (cur.cash == null ? '—' : cur.cash + '%'));
      }
    }
    return L;
  }
  function decisionText(rec) {
    var c = rec.choice;
    var L = [];
    L.push('[투자 결정] ' + c.title);
    L.push('');
    L.push('- 구분: ' + (rec.mode === 'stock' ? '종목·포트폴리오 비중' : '거시·자산배분') + ' · ' + rec.pickLabel);
    L.push('- 시각: ' + rec.atText + (rec.preset ? ' · 사전 토론' : (rec.model ? ' · ' + rec.model : '')) + (rec.deep ? ' · 2라운드' : ' · 1라운드') + (rec.condition ? ' · 조건 재토론' : ''));
    if (rec.condition) L.push('- 추가 조건: ' + rec.condition);
    L.push('- 브리프: ' + rec.topic);
    if (rec.mgr) {
      L.push('');
      L.push('- CIO 요약: ' + rec.mgr.summary);
      (rec.mgr.reasoning || []).forEach(function (r, i) { L.push('  ' + (i + 1) + ') ' + r); });
      L.push('- 국면: ' + rec.mgr.regime + ' · 신뢰도 ' + rec.mgr.confidence + '/5');
    }
    L.push('');
    L.push('- 결정한 안: ' + c.title + ' · 액션 ' + c.action);
    planLines(c, rec.brief).forEach(function (x) { L.push(x); });
    if (c.entry) L.push('- 진입: ' + c.entry);
    if (c.adjust) L.push('- 비중조절: ' + c.adjust);
    if (c.stop) L.push('- 손절·재검토: ' + c.stop);
    if (c.why) L.push('- 근거: ' + c.why);
    L.push('');
    var others = [];
    if (rec.mgr) {
      var alts = rec.mgr.alts || [];
      if (rec.pick !== 'rec' && rec.mgr.rec) others.push('최종 권고안: ' + rec.mgr.rec.title);
      if (alts[0]) others.push('대안 1: ' + alts[0].title);
      if (alts[1]) others.push('대안 2: ' + alts[1].title);
    }
    if (others.length) {
      L.push('- 함께 검토한 안');
      others.forEach(function (x) { L.push('  · ' + x); });
    }
    if (rec.mgr && rec.mgr.next) L.push('- 다음 확인: ' + rec.mgr.next);
    L.push('');
    L.push('지아나, 이 결정대로 내 비중을 점검해 줘. 이 앱은 주문을 넣지 않습니다.');
    return L.join('\n');
  }
  function decide(which) {
    if (!S.cur || !S.cur.mgr) { toast('아직 CIO 결정이 없습니다'); return; }
    var choice = pickOption(which);
    S.cur.decided = which;
    var rec = {
      id: uid(), at: Date.now(), atText: nowText(),
      mode: S.cur.mode, topic: S.cur.topic, debateAt: S.cur.at,
      deep: S.cur.deep, preset: S.cur.preset, model: S.cur.model,
      condition: S.cur.condition || '', conds: S.cur.conds || [],
      pick: which, pickLabel: PICK_LABEL[which],
      choice: JSON.parse(JSON.stringify(choice)),
      mgr: JSON.parse(JSON.stringify(S.cur.mgr)),
      agents: S.cur.agents.map(function (a) {
        return { id: a.id, name: a.name, view: a.view, headline: a.headline, points: a.points, numbers: a.numbers, note: a.note, rebut: a.rebut, changed: a.changed };
      }),
      brief: JSON.parse(JSON.stringify(S.cur.brief))
    };
    S.shelf = S.shelf.filter(function (x) { return x.debateAt !== rec.debateAt; });
    S.shelf.unshift(rec);
    if (S.shelf.length > 60) S.shelf = S.shelf.slice(0, 60);
    saveShelf();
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
      ? '보류로 기록했습니다. 조건이 갖춰지면 보관함에서 꺼내 다시 토론할 수 있습니다.'
      : '결정 텍스트를 복사해 지아나에게 보내면 그대로 점검·실행에 쓸 수 있습니다. (이 앱은 주문을 넣지 않습니다)';
    $('reqText').value = decisionText(rec);
    $('doneCard').setAttribute('data-rec', rec.id);
  }

  /* ---------------- preset open ---------------- */
  function openPreset(p) {
    if (S.running) { toast('토론이 진행 중입니다'); return; }
    S.cur = {
      mode: p.mode,
      brief: (function () { var b = JSON.parse(JSON.stringify(p.brief)); b.mode = p.mode; return b; })(),
      topic: p.topic,
      deep: !!p.deep,
      preset: true,
      at: nowText(),
      model: '사전 토론',
      condition: '',
      conds: [],
      agents: AGENTS.map(function (def) {
        var s = (p.agents || []).filter(function (x) { return x.id === def.id; })[0] || {};
        return {
          id: def.id, name: def.name, sub: def.sub, ico: def.ico,
          view: s.view || '관망', headline: s.headline || '', points: s.points || [],
          numbers: s.numbers || [], note: s.note || '', rebut: s.rebut || '',
          changed: !!s.rebut && s.position === '수정', position: s.position || ''
        };
      }),
      mgr: {
        regime: p.mgr.regime, summary: p.mgr.summary, reasoning: p.mgr.reasoning,
        rec: Object.assign({}, p.mgr.rec),
        alts: p.mgr.alts.map(function (a) { return Object.assign({}, a); }),
        confidence: p.mgr.confidence, next: p.mgr.next
      },
      decided: ''
    };
    ['doneCard', 'debateActs', 'dbErr', 'condPanel'].forEach(function (id) { $(id).classList.add('hidden'); });
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) { b.classList.remove('picked'); });
    $('dbErr').innerHTML = '';
    showTab('debate');
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbTopic').textContent = p.title;
    $('dbMeta').textContent = '사전 토론 · ' + p.tag + ' · ' + (p.deep ? '2라운드' : '1라운드') + ' · ' + (p.mode === 'stock' ? '종목·비중' : '거시·배분');
    buildSteps();
    renderBrief(S.cur.brief);
    renderAgents();
    renderManager();
    setProgress(5, '사전 토론 · API 키 없이 보는 예시입니다', 100);
  }

  /* ---------------- shelf ---------------- */
  function modeText(m) { return m === 'macro' ? '거시·배분' : '종목·비중'; }
  function renderShelf() {
    var box = $('logList');
    box.innerHTML = '';
    $('shelfCount').textContent = S.shelf.length + '건';
    $('shelfEmpty').classList.toggle('hidden', S.shelf.length > 0);
    S.shelf.forEach(function (rec) {
      var b = el('button', 'log');
      b.type = 'button';
      var head = el('div', 'lhead');
      head.appendChild(el('span', 'ltag', rec.pickLabel));
      head.appendChild(el('span', 'lmode', modeText(rec.mode)));
      head.appendChild(el('span', 'ldate', rec.atText));
      b.appendChild(head);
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
    wrap.appendChild(el('div', 'ltag', rec.pickLabel + ' · ' + modeText(rec.mode)));
    var h = el('h4', null, rec.choice.title);
    h.style.marginTop = '5px';
    wrap.appendChild(h);
    wrap.appendChild(el('p', null, rec.topic));
    var meta = el('p', null, rec.atText + (rec.preset ? ' · 사전 토론' : (rec.model ? ' · ' + rec.model : '')) +
      (rec.deep ? ' · 2라운드' : ' · 1라운드') + (rec.condition ? ' · 조건 재토론' : ''));
    wrap.appendChild(meta);
    if (rec.mgr) wrap.appendChild(el('p', 'hint', 'CIO: ' + rec.mgr.regime + ' · 신뢰도 ' + rec.mgr.confidence + '/5'));
    var ta = el('textarea', 'reqbox');
    ta.readOnly = true;
    ta.value = decisionText(rec);
    ta.setAttribute('aria-label', '이 결정의 텍스트');
    wrap.appendChild(ta);
    var acts = el('div', 'acts');
    var cp = el('button', 'btn pri', '결정 텍스트 복사');
    cp.type = 'button';
    cp.addEventListener('click', function () {
      copyText(ta.value).then(function (ok) { toast(ok ? '결정 텍스트를 복사했습니다' : '복사가 막혔습니다. 길게 눌러 복사해 주세요'); });
    });
    var ag = el('button', 'btn', '위원 발언 다시 보기');
    ag.type = 'button';
    ag.addEventListener('click', function () {
      if (S.running) { toast('토론이 진행 중입니다'); return; }
      S.cur = {
        mode: rec.mode, brief: (function () { var b = JSON.parse(JSON.stringify(rec.brief || makeBrief(rec.mode))); b.mode = rec.mode; return b; })(), topic: rec.topic,
        deep: rec.deep, preset: true, at: rec.atText, model: rec.model,
        condition: rec.condition || '', conds: rec.conds || [],
        agents: AGENTS.map(function (def) {
          var s = (rec.agents || []).filter(function (x) { return x.id === def.id; })[0] || {};
          return { id: def.id, name: def.name, sub: def.sub, ico: def.ico, view: s.view || '', headline: s.headline || '', points: s.points || [], numbers: s.numbers || [], note: s.note || '', rebut: s.rebut || '', changed: !!s.changed };
        }),
        mgr: rec.mgr, decided: rec.pick
      };
      ['doneCard', 'debateActs', 'dbErr'].forEach(function (id) { $(id).classList.add('hidden'); });
      showTab('debate');
      $('dbEmpty').classList.add('hidden');
      $('dbMain').classList.remove('hidden');
      $('dbTopic').textContent = rec.topic;
      $('dbMeta').textContent = rec.atText + ' · 보관함 기록 · ' + modeText(rec.mode);
      buildSteps(); renderBrief(S.cur.brief); renderAgents(); renderManager();
      setProgress(5, '보관함에 저장된 결정입니다', 100);
      Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) {
        b.classList.toggle('picked', b.getAttribute('data-pick') === rec.pick);
      });
    });
    var dl = el('button', 'btn danger', '이 결정 삭제');
    dl.type = 'button';
    dl.addEventListener('click', function () {
      if (!window.confirm('이 결정을 보관함에서 지웁니다.')) return;
      S.shelf = S.shelf.filter(function (x) { return x.id !== rec.id; });
      saveShelf(); renderShelf(); toast('결정을 삭제했습니다');
    });
    acts.appendChild(cp); acts.appendChild(ag); acts.appendChild(dl);
    wrap.appendChild(acts);
    d.appendChild(wrap);
    d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function safeMgr(m) {
    if (!m || typeof m !== 'object') return null;
    return {
      regime: String(m.regime || '중립'),
      summary: String(m.summary || ''),
      reasoning: Array.isArray(m.reasoning) ? m.reasoning.map(String) : [],
      rec: m.rec || { title: '', action: '관망', stockPlan: [], alloc: null, cashTarget: null, entry: '', adjust: '', stop: '', why: '' },
      alts: Array.isArray(m.alts) ? m.alts : [],
      confidence: parseInt(m.confidence, 10) || 3,
      next: String(m.next || '')
    };
  }
  function normalizeRecord(r) {
    var c = (r && r.choice) || {};
    var pick = ['rec', 'alt1', 'alt2', 'hold'].indexOf(r.pick) >= 0 ? r.pick : 'rec';
    var at = parseInt(r.at, 10);
    if (!at || isNaN(at)) at = Date.now();
    var mode = r.mode === 'macro' ? 'macro' : 'stock';
    var cond = String(r.condition || '');
    return {
      id: String(r.id || uid()),
      at: at,
      atText: String(r.atText || ''),
      mode: mode,
      topic: String(r.topic || ''),
      debateAt: String(r.debateAt || ''),
      deep: !!r.deep, preset: !!r.preset,
      model: String(r.model || ''),
      condition: cond,
      conds: Array.isArray(r.conds) ? r.conds.map(String) : (cond ? [cond] : []),
      pick: pick,
      pickLabel: String(r.pickLabel || PICK_LABEL[pick]),
      choice: {
        which: pick,
        title: String(c.title || '제목 없음'),
        action: normView(c.action),
        stockPlan: normPlan(c.stockPlan),
        cashTarget: isFinite(parseInt(c.cashTarget, 10)) ? parseInt(c.cashTarget, 10) : null,
        alloc: normAlloc(c.alloc),
        entry: String(c.entry || ''),
        adjust: String(c.adjust || ''),
        stop: String(c.stop || ''),
        why: String(c.why || '')
      },
      mgr: safeMgr(r.mgr),
      agents: Array.isArray(r.agents) ? r.agents : [],
      brief: (r.brief && typeof r.brief === 'object') ? r.brief : null
    };
  }
  function importShelfFile(file) {
    var fr = new FileReader();
    fr.onerror = function () { toast('파일을 읽지 못했습니다'); };
    fr.onload = function () {
      var data;
      try { data = JSON.parse(String(fr.result || '')); } catch (e) { toast('JSON 형식이 아닙니다'); return; }
      var items = Array.isArray(data) ? data
        : (data && Array.isArray(data.items)) ? data.items
        : (data && Array.isArray(data.shelf)) ? data.shelf : null;
      if (!items) { toast('Invest Council 백업 파일이 아닙니다'); return; }
      var added = 0, skipped = 0;
      items.forEach(function (r) {
        if (!r || typeof r !== 'object' || !r.choice || !r.choice.title) { skipped++; return; }
        var dup = S.shelf.some(function (x) {
          return (r.id && x.id === r.id) || !!(r.debateAt && x.debateAt && x.debateAt === r.debateAt);
        });
        if (dup) { skipped++; return; }
        S.shelf.push(normalizeRecord(r));
        added++;
      });
      S.shelf.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      var over = Math.max(0, S.shelf.length - 60);
      if (over) S.shelf = S.shelf.slice(0, 60);
      saveShelf();
      showTab('shelf');
      renderShelf();
      var msg = added ? added + '건을 복원했습니다' : '새로 복원할 결정이 없습니다';
      if (skipped) msg += ' · 중복·형식 오류 ' + skipped + '건 건너뜀';
      if (over) msg += ' · 60건 초과 ' + over + '건 제외';
      toast(msg);
    };
    fr.readAsText(file, 'utf-8');
  }

  /* ---------------- macro cards ---------------- */
  function mcard(title, rows) {
    var card = el('div', 'card mcard');
    card.appendChild(el('h4', null, title));
    var ul = el('ul', 'mrows');
    rows.forEach(function (r) {
      if (r == null) return;
      var li = el('li');
      if (r[3]) li.className = 'wrap';
      li.appendChild(el('em', null, r[0]));
      li.appendChild(el('b', null, r[1]));
      if (r[2]) li.appendChild(el('span', null, r[2]));
      if (r[3]) {
        var ins = el('span', 'mrow-ins');
        ins.innerHTML = '<b style="all:unset">의미</b> ' + esc(r[3].m || '') + (r[3].a ? ' <b style="all:unset;color:var(--amber)">→</b> ' + esc(r[3].a) : '');
        li.appendChild(ins);
      }
      ul.appendChild(li);
    });
    card.appendChild(ul);
    return card;
  }
  function val(x, d) { return (x == null || !isFinite(Number(x))) ? '—' : Number(x).toFixed(d == null ? 2 : d); }
  function renderMacro() {
    var box = $('macroCards');
    box.innerHTML = '';
    var rr = M.rates || {};
    var mr = (rr.rows || []).map(function (x) { return [x.name, x.value + '%', '10월 평균 ' + x.oct + '%']; });
    mr.push(['기준금리', (M.baseRate && M.baseRate.value != null ? M.baseRate.value + '%' : '—'), (M.baseRate && M.baseRate.effective) || '', (M.baseRate ? rdRate(M.baseRate.value, M.baseRate.prev) : null)]);
    mr.push(['CD 91일', (rr.cd91 != null ? rr.cd91 + '%' : '—'), '단기 자금']);
    mr.push(['회사채 AA- 스프레드', (rr.creditSpread != null ? rr.creditSpread + '%p' : '—'), '10-1년 ' + (rr.spread10y1y != null ? rr.spread10y1y + '%p' : '—')]);
    box.appendChild(mcard('금리 · ' + (rr.label || '시장금리'), mr));

    var fg = rLatest('cnnFg'), krfg = rLatest('krFg'), vix = rLatest('vix'), vk = rLatest('vkospi');
    box.appendChild(mcard('심리 · 변동성', [
      ['CNN F&G', val(fg.value, 0), (fg.date ? mdOf(fg.date) + ' · ' : '') + fgBand(fg.value).label + ' · 0=공포 100=탐욕', rdFG(fg.value)],
      ['한국 F&G', val(krfg.value, 0), krfg.date || '', rdFG(krfg.value, true)],
      ['VIX', val(vix.value, 2), vix.date + ' · 미 S&P 옵션', rdVix(vix.value)],
      ['VKOSPI', val(vk.value, 2), vk.date + ' · 코스피200 옵션', rdVk(vk.value)],
      ['NSI', (M.nsi && M.nsi.value != null ? String(M.nsi.value) : '—'), (M.nsi && M.nsi.value != null ? nsiNote() : ''), (M.nsi ? rdNsi(M.nsi.value) : null)]
    ]));

    var cds = rLatest('cds'), hy = rLatest('hyOas');
    var u3l = (M.us3 || {}).latest || {};
    box.appendChild(mcard('신용 · 리스크', [
      ['한국 5년 CDS', cds.value != null ? cds.value + 'bp' : '—', cds.date || ' · 30bp 이상 경계', rdCds(cds.value)],
      ['미 HY 스프레드', hy.value != null ? hy.value + '%p' : '—', hy.date || '', rdHy(hy.value)],
      ['미 5년 CDS', (u3l.cds5y && u3l.cds5y.value != null) ? u3l.cds5y.value + 'bp' : '—', (u3l.cds5y && u3l.cds5y.date) || '', (u3l.cds5y ? rdCds(u3l.cds5y.value) : null)],
      ['미 10-2년', (u3l.t10y2y && u3l.t10y2y.value != null) ? u3l.t10y2y.value + '%p' : '—', '0 아래면 역전', (u3l.t10y2y ? rdT2(u3l.t10y2y.value) : null)]
    ]));

    var idx = (M.us3 || {}).indices || [];
    box.appendChild(mcard('미국 3대 지수 · ' + (idx.length && idx[0].date ? idxNote(idx[0]) : '—'), idx.map(function (i) {
      return [i.name, num(i.value), fmtPct(i.chgPct, 2) + ' · 연초 ' + fmtPct(i.ytdPct, 2), rdChg(i.chgPct, i.name)];
    })));

    var cli = M.cli || {}, ex = M.exports || {};
    box.appendChild(mcard('실물 · 경기', [
      ['선행지수', val(cli.value, 1), (cli.month || '') + (cli.prev != null ? ' · 전월 ' + cli.prev : ''), rdCli(cli.value)],
      ['일평균 수출', (ex.avg != null ? ex.avg + '억$' : '—'), (ex.month || '') + ' · 전월 ' + (ex.prev != null ? ex.prev + '억$' : '—'), rdExp(ex.avg, ex.prev)],
      ['GDP 전망', '2026E 3.9%', (M.gdpForecastNote || '').replace('한국은행 ', ''), { m: '2026년 성장 전망 3.9% — 잠재성장률(2% 안팎)을 크게 웃도는 확장', a: '금리 인상이 이어지는 이유: 수출·설비투자 실적이 먼저 따라온다' }]
    ]));

    var vr = (M.valuation || {}).rates || {};
    box.appendChild(mcard('S-RIM 할인율', [
      ['KR BBB- 5Y', (vr.kr && vr.kr.valuePct != null) ? vr.kr.valuePct + '%' : '—', (vr.kr && vr.kr.asOf) || '', (vr.kr ? rdKe(vr.kr.valuePct, 'KR') : null)],
      ['US Ke', (vr.us && vr.us.valuePct != null) ? vr.us.valuePct + '%' : '—', (vr.us && vr.us.asOf) || '', (vr.us ? rdKe(vr.us.valuePct, 'US') : null)],
      ['국고 5년', (vr.kr && vr.kr.treasury5yPct != null) ? vr.kr.treasury5yPct + '%' : '—', '무위험 수익률', { m: '무위험 수익률 ' + ((vr.kr && vr.kr.treasury5yPct != null) ? vr.kr.treasury5yPct + '%' : '—') + ' — 할인율의 바닥', a: '국고금리가 오르면 모든 적정가가 같이 내려간다' }]
    ]));

    $('macroAsOf').textContent = (M.risk && M.risk.latest && M.risk.latest.kospi && M.risk.latest.kospi.date) || '';
    var src = $('macroSrc');
    src.innerHTML = '';
    var ul = el('ul');
    ((M.sources || []).slice(0, 12)).forEach(function (s) { ul.appendChild(el('li', null, s)); });
    ((D.sources || [])).forEach(function (s) { ul.appendChild(el('li', null, s)); });
    ul.appendChild(el('li', null, '모든 기록은 이 브라우저(localStorage)에만 저장되며 서버로 보내지 않습니다.'));
    src.appendChild(ul);
  }

  /* ---------------- allocation inputs ---------------- */
  function allocSum() {
    var s = 0, any = false;
    ['stock', 'bond', 'cash'].forEach(function (k) { if (S.alloc[k] != null) { s += S.alloc[k]; any = true; } });
    return { sum: s, any: any };
  }
  function updateAllocSum() {
    var a = allocSum();
    var t = $('allocSum');
    if (!a.any) { t.textContent = '미입력'; t.classList.remove('bad'); }
    else {
      t.textContent = '합계 ' + (Math.round(a.sum * 10) / 10) + '%' + (Math.abs(a.sum - 100) < 0.5 ? '' : ' (100%로)');
      t.classList.toggle('bad', Math.abs(a.sum - 100) >= 0.5);
    }
  }
  function renderAlloc() {
    ['stock', 'bond', 'cash'].forEach(function (k) {
      var id = k === 'stock' ? 'alStock' : k === 'bond' ? 'alBond' : 'alCash';
      $(id).value = S.alloc[k] == null ? '' : S.alloc[k];
    });
    updateAllocSum();
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    $('keyInput').value = '';
    $('keyInput').placeholder = S.key ? '새 키로 교체하려면 입력' : 'AIza...';
    $('keyState').textContent = S.key ? ('저장됨 · ' + S.key.slice(0, 6) + '…' + S.key.slice(-4)) : '저장된 키 없음';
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
    var la = $('linkApps');
    la.innerHTML = '';
    LINKS.forEach(function (a) {
      var lk = el('a', 'applink');
      lk.href = 'https://teri7425.github.io/daily-radar/' + a.path;
      lk.target = '_blank';
      lk.rel = 'noopener';
      lk.appendChild(el('span', null, a.name + ' — ' + a.desc));
      lk.appendChild(el('em', null, '열기 ↗'));
      la.appendChild(lk);
    });
    var src = $('srcList');
    src.innerHTML = '';
    ((D.sources || [])).forEach(function (s) { src.appendChild(el('li', null, s)); });
    src.appendChild(el('li', null, '거시·심리: ' + ((M.asOf && M.asOf.macro) || '—')));
    src.appendChild(el('li', null, '종목 데이터 생성: ' + (D.builtAt || '—') + ' (scripts/build_data.py)'));
  }

  /* ---------------- wiring ---------------- */
  function bind() {
    /* 탭 */
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    $('btnTopShelf').addEventListener('click', function () { showTab('shelf'); });
    $('btnShelf2').addEventListener('click', function () { showTab('shelf'); });
    $('btnTopSet').addEventListener('click', function () { showTab('set'); });
    $('btnBack').addEventListener('click', function () { showTab(S.cur && S.cur.mode === 'macro' ? 's2' : 's1'); });
    $('btnGoShelf').addEventListener('click', function () { showTab('shelf'); });
    $('btnMacroSrc').addEventListener('click', function () { $('macroSrc').classList.toggle('hidden'); });

    /* 포트폴리오 */
    $('pfSearch').addEventListener('input', renderPfSearch);
    $('pfSearch').addEventListener('focus', renderPfSearch);
    document.addEventListener('click', function (e) {
      var box = $('pfResults');
      if (box.classList.contains('hidden')) return;
      if (box.contains(e.target) || e.target === $('pfSearch')) return;
      box.classList.add('hidden');
    });
    $('pfCash').addEventListener('input', function () {
      var v = $('pfCash').value;
      S.pf.cash = v === '' ? null : Math.max(0, Math.min(100, Number(v) || 0));
      savePf(); updatePfTotal();
    });
    $('pfAmount').addEventListener('input', function () { S.pf.amount = $('pfAmount').value; savePf(); });
    $('pfDemo').addEventListener('click', function () {
      S.pf.holdings = [
        { key: '005930', weight: 28 }, { key: '000660', weight: 22 },
        { key: '005380', weight: 12 }, { key: '105560', weight: 10 },
        { key: '035420', weight: 8 }
      ];
      S.pf.cash = 20; S.pf.horizon = 'mid'; S.pf.situation = 'rebal';
      savePf(); renderPf(); renderChips(); toast('예시 포트폴리오를 채웠습니다 (반도체 50%)');
    });
    $('pfClear').addEventListener('click', function () {
      S.pf.holdings = []; S.pf.cash = null; S.pf.amount = '';
      savePf(); renderPf(); renderChips(); toast('포트폴리오를 비웠습니다');
    });

    /* 종목 목록 */
    $('uniSearch').addEventListener('input', function () {
      S.uniQ = $('uniSearch').value || ''; S.uniShown = PAGE; renderUni();
    });
    $('uniMore').addEventListener('click', function () { S.uniShown += PAGE; renderUni(); });

    /* 시트 */
    $('sheetBack').addEventListener('click', closeSheet);
    $('sheetClose').addEventListener('click', closeSheet);
    $('sheetAdd').addEventListener('click', function () {
      if (S.sheetStock) addToPf(S.sheetStock.key);
      closeSheet();
    });

    /* 실행 */
    $('btnRun1').addEventListener('click', function () { startDebate('stock'); });
    $('btnRun2').addEventListener('click', function () { startDebate('macro'); });

    /* 결정 */
    Array.prototype.forEach.call(document.querySelectorAll('#decBar .dec'), function (b) {
      if (!b.getAttribute('data-pick')) return;
      b.addEventListener('click', function () { decide(b.getAttribute('data-pick')); });
    });
    $('btnCond').addEventListener('click', function () {
      if (!S.cur || !S.cur.mgr) { toast('먼저 CIO 결정이 있어야 합니다'); return; }
      var p = $('condPanel');
      p.classList.toggle('hidden');
      if (!p.classList.contains('hidden')) {
        if (S.cur.condition) $('condInput').value = S.cur.condition;
        setTimeout(function () { try { $('condInput').focus(); } catch (e) {} }, 60);
      }
    });
    $('condGo').addEventListener('click', submitCondition);
    $('condInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submitCondition(); }
    });
    $('btnRerun').addEventListener('click', function () {
      if (!S.cur) return;
      if (!S.key) { toast('Gemini API 키를 먼저 저장해 주세요'); showTab('set'); return; }
      runDebate(S.cur.brief, S.deep, false, null);
    });
    $('btnCopyMgr').addEventListener('click', function () {
      if (!S.cur || !S.cur.mgr) return;
      var rec = { mode: S.cur.mode, topic: S.cur.topic, mgr: S.cur.mgr, pickLabel: '최종 권고안', choice: Object.assign({ which: 'rec' }, S.cur.mgr.rec), atText: nowText(), deep: S.cur.deep, condition: S.cur.condition || '', preset: S.cur.preset, model: S.cur.model };
      copyText(decisionText(rec)).then(function (ok) { toast(ok ? 'CIO 결론을 복사했습니다' : '복사가 막혔습니다'); });
    });
    $('btnCopyDec').addEventListener('click', function () {
      copyText($('reqText').value).then(function (ok) { toast(ok ? '결정 텍스트를 복사했습니다' : '복사가 막혔습니다. 길게 눌러 복사해 주세요'); });
    });

    /* 자산 비중 */
    ['alStock', 'alBond', 'alCash'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        var k = id === 'alStock' ? 'stock' : id === 'alBond' ? 'bond' : 'cash';
        S.alloc[k] = numIn(id);
        saveAlloc(); updateAllocSum();
      });
    });

    /* 설정 */
    $('swDeep2').addEventListener('click', function () { S.deep = !S.deep; saveSet(); renderSettings(); });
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
        .catch(function (err) { renderSettings(); toast(err.message === 'ALL_FAILED' ? '모든 모델 호출 실패' : '연결 실패 · 키와 권한을 확인해 주세요'); });
    });

    /* 보관함 */
    $('btnImportAll').addEventListener('click', function () { $('fileImport').click(); });
    $('fileImport').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importShelfFile(f);
      e.target.value = '';
    });
    $('btnExportAll').addEventListener('click', function () {
      if (!S.shelf.length) { toast('내보낼 결정이 없습니다'); return; }
      var blob = new Blob([JSON.stringify({ app: APP, exportedAt: nowText(), items: S.shelf }, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'invest-council-decisions-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      toast('보관함 JSON을 내보냈습니다');
    });
    $('btnClearShelf').addEventListener('click', function () {
      if (!S.shelf.length) { toast('보관함이 이미 비어 있습니다'); return; }
      if (!window.confirm('보관함의 결정 ' + S.shelf.length + '건을 모두 지웁니다. 되돌릴 수 없습니다.')) return;
      S.shelf = []; saveShelf(); renderShelf(); toast('보관함을 비웠습니다');
    });
    $('btnReset').addEventListener('click', function () {
      if (!window.confirm('이 기기에 저장한 키·포트폴리오·자산 비중·보관함을 모두 지웁니다. 계속할까요?')) return;
      S.key = ''; S.keyNote = ''; S.links = []; S.deep = false; S.shelf = []; S.lastTest = {};
      S.pf = { holdings: [], cash: null, horizon: 'mid', situation: 'rebal', amount: '' };
      S.alloc = { stock: null, bond: null, cash: null };
      try {
        [LS.key, LS.shelf, LS.set, LS.pf, LS.alloc].forEach(function (k) { localStorage.removeItem(k); });
      } catch (e) {}
      renderPf(); renderChips(); renderAlloc(); renderRegime(); renderSettings(); renderShelf();
      toast('기기 저장 데이터를 초기화했습니다');
    });
  }

  function submitCondition() {
    if (!S.cur || !S.cur.mgr) { toast('먼저 CIO 결정이 있어야 합니다'); return; }
    if (S.running) { toast('이미 토론이 진행 중입니다'); return; }
    var v = ($('condInput').value || '').trim();
    if (v.length < 2) { toast('추가 조건을 한 줄 적어 주세요'); $('condInput').focus(); return; }
    if (!S.key) { toast('Gemini API 키를 먼저 저장해 주세요'); showTab('set'); $('keyInput').focus(); return; }
    var prior = {
      agents: S.cur.agents,
      mgr: S.cur.mgr,
      condition: S.cur.condition || '',
      conds: (S.cur.conds || []).slice()
    };
    $('condPanel').classList.add('hidden');
    runDebate(S.cur.brief, false, false, { condition: v, prior: prior });
  }

  /* ---------------- boot ---------------- */
  function boot() {
    loadStore();
    var shared = adoptSharedKey();
    renderSnap();
    renderRegime();
    renderMacro();
    renderChips();
    renderPf();
    renderCatChips();
    renderUni();
    renderAlloc();
    renderPresets();
    buildSteps();
    bind();
    renderSettings();
    if (shared) {
      setTimeout(function () { toast(shared + '의 Gemini 키를 함께 씁니다'); }, 600);
    }
    if (S.shelf.length) $('shelfCount').textContent = S.shelf.length + '건';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
