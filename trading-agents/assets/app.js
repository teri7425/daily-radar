/* TradingAgents — 4인 AI 리서치 데스크
   데이터: assets/data.js (한국 시총 50 + 미국 시총 100 + α, 실측 시세·재무·기술지표)
   사전 리포트: assets/presets.js */
(function () {
  'use strict';

  var D = window.TA_DATA || { stocks: [], macro: [], pools: {}, universe: {} };
  var PRESETS = window.TA_PRESETS || [];
  var MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];
  var LS = { key: 'ta.key.v1', reports: 'ta.reports.v1', sel: 'ta.sel.v1', cat: 'ta.cat.v1' };
  var PAGE = 24;

  var STOCKS = D.stocks || [];
  var BYKEY = {};
  STOCKS.forEach(function (o) { BYKEY[o.key] = o; });

  /* 데이터 기준일 — 모든 표시 문구는 여기서 파생 (하드코딩 금지) */
  var ASOF = D.asOf || {};
  function asofShort(s) {
    var m = /(\d{4})-(\d{2})-(\d{2})(.*)/.exec(String(s == null ? '' : s));
    if (!m) return String(s == null || s === '' ? '—' : s);
    var rest = String(m[4] || '').replace(/\(KST\)/g, '').trim();
    return (+m[2]) + '/' + (+m[3]) + (rest ? ' ' + rest : '');
  }
  function asofKrUs() {
    return '한국 ' + asofShort(ASOF.kr) + ' · 미국 ' + asofShort(ASOF.us);
  }
  function srimBuilt() {
    var s = String(ASOF.srim || '');
    var m = /·\s*(.+)$/.exec(s);
    return m ? m[1].trim() : (s || '—');
  }
  function msLatest() {
    var best = '';
    STOCKS.forEach(function (o) { if (o.ms && o.ms.date && o.ms.date > best) best = o.ms.date; });
    return best || '—';
  }

  var ROLES = [
    { id: 'equity', g: 'EQ', name: 'Equity Research', sub: '기업·밸류에이션',
      ask: 'S-RIM 적정주가·PER/PBR·ROE·EPS·목표주가·해자를 근거로 기업 가치를 판단하세요. 적정가 가정(ROE, Ke, w)이 무엇이며 얼마나 민감한지 반드시 밝히세요.' },
    { id: 'macro', g: 'MC', name: 'Macro Strategy', sub: '거시·산업 사이클',
      ask: '금리·환율·정책·산업 사이클 관점에서 이 종목의 수요와 마진에 무엇이 유리하고 불리한지 판단하세요. 제공된 거시 수치만 사용하세요.' },
    { id: 'quant', g: 'QT', name: 'Quant / Technical', sub: '모멘텀·변동성·갭',
      ask: '이동평균·RSI·52주 범위·수익률·거래량·밸류에이션 갭을 숫자로 해석하세요. 추세와 되돌림을 구분하고, 갭이 크다는 사실이 진입 근거가 될 수 있는지 냉정하게 보세요.' },
    { id: 'risk', g: 'RK', name: 'Risk & Bear Case', sub: '반대 논리·리스크',
      ask: '앞선 세 관점의 매수 논리를 깨는 핵심 리스크를 3~5개 제시하고, 각각에 대해 관찰 가능한 조기 경보 지표(수치·이벤트)를 붙이세요.' }
  ];

  var state = { cat: 'all', q: '', shown: PAGE, sel: null, current: null, busy: false, lastTest: {} };

  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function num(n) { var v = Number(n); return isFinite(v) ? v.toLocaleString('ko-KR') : '—'; }
  function priceStr(c, v) {
    if (v == null || !isFinite(Number(v))) return '—';
    if (c.cur === 'USD') return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return num(Math.round(v)) + '원';
  }
  function pct(v, digits) {
    if (v == null || !isFinite(Number(v))) return '—';
    var n = Number(v), d = (digits == null ? 2 : digits);
    return (n > 0 ? '+' : '') + n.toFixed(d) + '%';
  }
  function pbrText(v) {
    var p = (v || {}).pbr;
    if (p == null || !isFinite(Number(p)) || Number(p) < 0.01) return '—';
    return Number(p).toFixed(2) + '배';
  }
  function moatText(m) {
    if (!m) return '—';
    return m === 'None' ? '없음(No Moat)' : m;
  }
  function mvCls(s) {
    var v = Number(String(s == null ? '' : s).replace(/[%,+\s]/g, ''));
    if (!isFinite(v) || v === 0) return 'flat';
    return v > 0 ? 'up' : 'down';
  }
  function chgCls(v) { var n = Number(v); return n > 0 ? 'up' : (n < 0 ? 'down' : 'flat'); }
  function tone(v) { var n = Number(v); return n > 0 ? 'pos' : (n < 0 ? 'neg' : ''); }
  function find(key) { return BYKEY[key] || null; }
  function fairOf(c) {
    if (!c) return null;
    if (c.srim && c.srim.fair) return { v: c.srim.fair, label: 'S-RIM 적정가', short: 'S-RIM', weak: c.srim.weak };
    if (c.ms && c.ms.fv) return { v: c.ms.fv, label: '모닝스타 공정가치', short: '공정가치' };
    return null;
  }
  function gapOf(c) {
    var f = fairOf(c);
    if (!f || !c.price || !f.v) return null;
    return (f.v - c.price) / c.price * 100;
  }
  function pos52(c) {
    var t = c.tech || {};
    if (!t.hi52 || !t.lo52 || !c.price) return null;
    return (c.price - t.lo52) / (t.hi52 - t.lo52) * 100;
  }
  function vsMa(c, ma) {
    if (!ma || !c.price) return null;
    return (c.price / ma - 1) * 100;
  }
  function roeOf(c) { return (c.val && c.val.roe != null) ? c.val.roe : null; }

  /* ---------------- 검색(초성·부분일치) ---------------- */
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function chosung(s) {
    var out = '';
    s = String(s || '');
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xAC00 && c <= 0xD7A3) out += CHO[Math.floor((c - 0xAC00) / 588)];
      else out += s.charAt(i);
    }
    return out;
  }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ''); }

  function scoreOf(o, q) {
    if (!q) return 0;
    var t = norm(o.ticker), k = norm(o.key);
    var names = [norm(o.name), norm(o.ko), norm(o.en)].filter(Boolean);
    var wantChos = /[\u3131-\u314E]/.test(q);
    var chos = [];
    if (wantChos) {
      if (/[\uAC00-\uD7A3]/.test(o.ko || '')) chos.push(chosung(o.ko));
      if (/[\uAC00-\uD7A3]/.test(o.name || '') && o.name !== o.ko) chos.push(chosung(o.name));
    }
    if (t === q || k === q) return 0;
    if (t.indexOf(q) === 0 || k.indexOf(q) === 0) return 1;
    for (var i = 0; i < names.length; i++) {
      if (names[i] === q) return 2;
      if (names[i].indexOf(q) === 0) return 3;
    }
    // 부분일치는 3자 이상일 때만 — 'MU'가 'Communications'에 걸리는 잡음을 막는다
    if (q.length >= 3) {
      for (var j = 0; j < names.length; j++) if (names[j].indexOf(q) >= 0) return 4;
    }
    for (var m = 0; m < chos.length; m++) {
      var cs = chos[m];
      if (cs.indexOf(q) === 0) return 5;
      if (q.length >= 2 && cs.indexOf(q) >= 0) return 6;
    }
    if (t.indexOf(q) >= 0 || k.indexOf(q) >= 0) return 7;
    return -1;
  }

  function matchQuery(q) {
    var qq = norm(q);
    if (!qq) return null;
    var out = [];
    STOCKS.forEach(function (o) {
      var sc = scoreOf(o, qq);
      if (sc >= 0) out.push({ o: o, sc: sc });
    });
    out.sort(function (a, b) { return a.sc - b.sc || (a.o.rank || 999) - (b.o.rank || 999); });
    return out.map(function (x) { return x.o; });
  }

  /* ---------------- 필터 ---------------- */
  function poolKeys(id) { var p = (D.pools || {})[id] || []; return p; }

  function poolList(id) {
    if (id === 'kr50') return STOCKS.filter(function (o) { return o.market === 'KR' && !o.extra; })
      .sort(function (a, b) { return (a.rank || 999) - (b.rank || 999); });
    if (id === 'us100') return STOCKS.filter(function (o) { return o.market === 'US' && !o.extra; })
      .sort(function (a, b) { return (a.rank || 999) - (b.rank || 999); });
    if (id === 'all') return STOCKS.slice().sort(function (a, b) {
      return (a.market === b.market ? 0 : a.market === 'KR' ? -1 : 1) ||
        ((a.rank || 999) - (b.rank || 999));
    });
    var keys = poolKeys(id);
    return keys.map(function (k) { return BYKEY[k]; }).filter(Boolean);
  }

  var CAT_NOTE = {
    all: '한국 시총 50 + 미국 시총 100 + α(사전 리포트 참조 종목). 카드를 누르면 실측 수치가 4인 토론에 그대로 주입됩니다.',
    kr50: '네이버 금융 시가총액 순위(코스피+코스닥, 보통주) 상위 50. 가격은 ' + asofShort(ASOF.kr) + ' 기준입니다.',
    us100: '나스닥 스크리너 기준 미국 기업 보통주 시총 상위 100(ADR·ADS·ETF 제외). 가격은 ' + asofShort(ASOF.us) + ' 기준입니다.',
    srim: 'S-RIM 적정가가 현재가보다 높은 종목(괴리율 큰 순). 자본이 얇거나 ROE가 60%를 넘는 종목은 모형이 왜곡돼 제외했습니다.',
    moat: 'stock-lab Moat & Value 6종목. 모닝스타 경제적 해자 등급과 공정가치, PER/PEG를 함께 봅니다.',
    growth: '성장 산업 대표 종목. 전력기기·원전·HBM 장비·우주 등 최근 사이클 종목입니다.'
  };

  /* ---------------- storage ---------------- */
  function lsGet(k, dflt) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function getKey() { try { return localStorage.getItem(LS.key) || ''; } catch (e) { return ''; } }
  function setKey(v) { try { v ? localStorage.setItem(LS.key, v) : localStorage.removeItem(LS.key); } catch (e) {} }
  function reports() { var r = lsGet(LS.reports, []); return Array.isArray(r) ? r : []; }
  function saveReport(rep) {
    var list = reports().filter(function (x) { return x.id !== rep.id; });
    list.unshift(rep);
    if (list.length > 30) list = list.slice(0, 30);
    lsSet(LS.reports, list);
    renderShelf();
  }

  /* ---------------- screens ---------------- */
  function show(tab) {
    ['pick', 'debate', 'shelf', 'set'].forEach(function (t) {
      $('scr-' + t).classList.toggle('on', t === tab);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.classList.toggle('on', b.dataset.tab === tab);
    });
    window.scrollTo(0, 0);
  }

  /* ---------------- pick screen ---------------- */
  function renderSnap() {
    var m = {}; (D.macro || []).forEach(function (r) { m[r.k] = r; });
    var box = $('snap'); box.innerHTML = '';
    function cell(label, val, cls) {
      var d = el('div');
      d.appendChild(el('span', null, label));
      d.appendChild(el('b', cls || null, val));
      box.appendChild(d);
    }
    cell('코스피', m['코스피'] ? m['코스피'].v : '—', m['코스피'] ? mvCls(m['코스피'].c) : '');
    cell('미 10년', m['미 10년'] ? m['미 10년'].v : '—');
    var fg = m['CNN F&G'];
    cell('CNN F&G', fg ? (fg.v + (fg.c ? ' · ' + fg.c : '')) : '—', fg && Number(fg.v) <= 25 ? 'warn' : '');
  }

  function candMetric(cat, c) {
    if (cat === 'srim') {
      var g = gapOf(c);
      return { text: 'S-RIM ' + pct(g, 1), cls: g != null && g >= 0 ? 'soft' : 'warn' };
    }
    if (cat === 'moat') {
      if (c.ms && c.ms.fv) {
        var dd = (c.ms.fv - c.price) / c.price * 100;
        return { text: (c.ms.stars ? c.ms.stars + '★ ' : '') + pct(dd, 1), cls: dd >= 0 ? 'soft' : 'warn' };
      }
      return { text: '—', cls: 'soft' };
    }
    if (cat === 'kr50' || cat === 'us100' || cat === 'all') {
      var r52 = (c.tech || {}).ret52;
      if (r52 != null) return { text: '1Y ' + pct(r52, 0), cls: r52 >= 0 ? 'soft' : 'warn' };
      return { text: c.market === 'KR' ? 'KRX' : 'US', cls: 'soft' };
    }
    var r1 = (c.tech || {}).ret1m;
    return { text: '1M ' + pct(r1, 1), cls: r1 != null && r1 >= 0 ? 'soft' : 'warn' };
  }

  function candSub(cat, c) {
    var v = c.val || {}, t = c.tech || {};
    var perTxt = v.per ? 'PER ' + v.per.toFixed(1) + '배' : (v.perNeg ? 'PER 적자' : 'PER —');
    if (cat === 'srim') {
      return perTxt + ' · PBR ' + pbrText(v) +
        ' · ROE ' + (v.roe != null ? v.roe.toFixed(1) + '%' : '—');
    }
    if (cat === 'moat') {
      return '해자 ' + (c.ms ? moatText(c.ms.moat) : '—') + ' · ' + perTxt + ' · ROE ' + (v.roe != null ? v.roe.toFixed(1) + '%' : '—');
    }
    var bits = [];
    if (c.market === 'KR' && c.rank) bits.push('시총 ' + c.rank + '위');
    if (c.market === 'US' && c.rank) bits.push('시총 ' + c.rank + '위');
    if (c.extra) bits.push('100선+α');
    bits.push(perTxt);
    if (v.roe != null) bits.push('ROE ' + v.roe.toFixed(1) + '%');
    if (t.rsi != null) bits.push('RSI ' + t.rsi.toFixed(0));
    return bits.join(' · ');
  }

  function candListItems() {
    var q = state.q;
    if (q) return matchQuery(q) || [];
    return poolList(state.cat);
  }

  function renderList() {
    // 칩 카운트
    var counts = {
      all: STOCKS.length,
      kr50: STOCKS.filter(function (o) { return o.market === 'KR' && !o.extra; }).length,
      us100: STOCKS.filter(function (o) { return o.market === 'US' && !o.extra; }).length,
      srim: poolKeys('srim').length, moat: poolKeys('moat').length, growth: poolKeys('growth').length
    };
    Object.keys(counts).forEach(function (k) {
      var e = $('cnt-' + k); if (e) e.textContent = counts[k] + '종목';
    });
    $('catNote').textContent = state.q
      ? '검색 결과 — 티커·종목코드·한글명·영문명·초성으로 찾습니다.'
      : (CAT_NOTE[state.cat] || '');

    var items = candListItems();
    var list = $('candList'); list.innerHTML = '';
    var slice = state.q ? items : items.slice(0, state.shown);
    slice.forEach(function (c) {
      var li = el('li');
      var b = el('button', 'cand' + (state.sel && state.sel.key === c.key ? ' sel' : ''));
      b.type = 'button';
      b.setAttribute('data-key', c.key);

      var c1 = el('div', 'c1');
      c1.appendChild(el('span', 'tk', c.ticker));
      c1.appendChild(el('span', 'nm', c.ko || c.name));
      var m = candMetric(state.q ? (c.cat.indexOf('moat') >= 0 ? 'moat' : c.cat.indexOf('srim') >= 0 ? 'srim' : 'all') : state.cat, c);
      c1.appendChild(el('span', 'pill ' + m.cls, m.text));
      b.appendChild(c1);

      var c2 = el('div', 'c2');
      c2.appendChild(el('span', 'px num', priceStr(c, c.price)));
      c2.appendChild(el('span', 'chg num ' + chgCls(c.chg), pct(c.chg)));
      b.appendChild(c2);

      b.appendChild(el('p', 'c3', candSub(state.cat, c)));
      if (c.brief) b.appendChild(el('p', 'c4', c.brief));
      if (c.note) b.appendChild(el('p', 'c4 warnline', c.note));

      li.appendChild(b); list.appendChild(li);
    });

    var more = $('listMore');
    if (!state.q && items.length > slice.length) {
      more.hidden = false;
      more.textContent = '더 보기 — ' + items.length + '종목 중 ' + slice.length + '개 표시 (' + (items.length - slice.length) + '개 남음)';
    } else {
      more.hidden = true;
    }
    var empty = $('listEmpty');
    if (!items.length) {
      empty.hidden = false;
      empty.textContent = state.q
        ? '「' + state.q + '」에 해당하는 내장 종목이 없습니다. 아래 "목록에 없는 티커 직접 조회"로 티커만 입력하면 실측 데이터 없이 토론합니다.'
        : '이 필터에 해당하는 종목이 없습니다.';
    } else empty.hidden = true;
  }

  function roeText(c) {
    var v = (c && c.val) || {};
    if (v.roe != null) return v.roe.toFixed(1) + '%';
    if (v.roeNA) return '—';
    return '—';
  }

  function factCell(f) {
    var d = el('div');
    d.appendChild(el('span', null, f.k));
    d.appendChild(el('b', 'num ' + (f.tone || ''), f.v));
    return d;
  }

  // 선택 종목의 실측 요약 — 화면과 프롬프트가 같은 숫자를 쓴다
  function buildFacts(c) {
    var v = c.val || {}, t = c.tech || {}, F = [];
    F.push({ k: '현재가', v: priceStr(c, c.price), tone: chgCls(c.chg) });
    F.push({ k: '등락률', v: pct(c.chg), tone: chgCls(c.chg) });
    F.push({ k: '시총', v: v.mcap || '—' });
    F.push({ k: 'PER', v: v.per ? v.per.toFixed(1) + '배' : (v.perNeg ? '적자' : '—') });
    F.push({ k: 'PER 추정', v: v.cnsPer ? v.cnsPer.toFixed(1) + '배' : (v.fpe ? v.fpe.toFixed(1) + '배' : '—') });
    F.push({ k: 'PBR', v: pbrText(v) });
    F.push({ k: 'ROE', v: roeText(c) });
    F.push({ k: 'EPS', v: v.eps != null ? priceStr(c, v.eps).replace('.00', '') : '—' });
    F.push({ k: 'EPS 추정', v: (v.cnsEps != null ? priceStr(c, v.cnsEps).replace('.00', '') : (v.feps != null ? priceStr(c, v.feps).replace('.00', '') : '—')) });
    F.push({ k: '배당수익률', v: v.div != null ? v.div.toFixed(2) + '%' : '—' });
    F.push({ k: '52주 위치', v: pos52(c) == null ? '—' : Math.round(pos52(c)) + '%' });
    F.push({ k: '52주 범위', v: (t.lo52 && t.hi52) ? priceStr(c, t.lo52).replace('.00', '') + ' ~ ' + priceStr(c, t.hi52).replace('.00', '') : '—' });
    F.push({ k: 'MA50', v: t.ma50 ? priceStr(c, t.ma50).replace('.00', '') + ' (' + pct(vsMa(c, t.ma50), 1) + ')' : '—', tone: tone(vsMa(c, t.ma50)) });
    F.push({ k: 'MA200', v: t.ma200 ? priceStr(c, t.ma200).replace('.00', '') + ' (' + pct(vsMa(c, t.ma200), 1) + ')' : '—', tone: tone(vsMa(c, t.ma200)) });
    F.push({ k: 'RSI(14)', v: t.rsi != null ? t.rsi.toFixed(1) : '—' });
    F.push({ k: '수익률 1M/3M/1Y', v: pct(t.ret1m, 0) + ' / ' + pct(t.ret3m, 0) + ' / ' + pct(t.ret52, 0), tone: tone(t.ret52) });
    F.push({ k: '목표주가', v: v.target ? priceStr(c, v.target) + ' (' + pct((v.target - c.price) / c.price * 100, 1) + ')' : '—' });
    var fa = fairOf(c);
    F.push({ k: fa ? fa.short : '적정가', v: fa ? priceStr(c, fa.v) : '—', tone: '' });
    F.push({ k: '괴리율', v: gapOf(c) == null ? '—' : pct(gapOf(c), 1), tone: tone(gapOf(c)) });
    if (c.market === 'KR' && v.foreign != null) F.push({ k: '외인 소진율', v: v.foreign.toFixed(2) + '%' });
    return F;
  }

  function renderPicked() {
    var box = $('picked'); var c = state.sel;
    box.innerHTML = '';
    if (!c) { box.classList.add('hidden'); $('startBtn').disabled = true; updateCta(); return; }
    box.classList.remove('hidden');
    box.appendChild(el('div', 'lab', '선택된 종목'));
    var row = el('div', 'row');
    row.appendChild(el('b', null, c.ko || c.name));
    row.appendChild(el('span', null, c.ticker + ' · ' + (c.market === 'KR' ? 'KRX' : 'US') +
      (c.rank ? ' · 시총 ' + c.rank + '위' : '')));
    if (c.price != null) row.appendChild(el('span', 'num ' + chgCls(c.chg), priceStr(c, c.price) + ' ' + pct(c.chg)));
    box.appendChild(row);

    var f = el('div', 'facts');
    if (c.custom) {
      box.appendChild(el('p', 'hint warnline',
        '내장 실측 데이터가 없는 티커입니다. 현재가·재무·기술지표가 프롬프트에 주입되지 않으며, 모델의 일반 지식으로만 토론합니다.'));
      box.appendChild(el('p', 'hint', '실측 수치가 필요한 종목은 위 검색창에서 한국 시총 50 · 미국 시총 100 안에서 고르세요.'));
      $('startBtn').disabled = state.busy;
      updateCta();
      return;
    }
    buildFacts(c).forEach(function (x) { f.appendChild(factCell(x)); });
    box.appendChild(f);
    var sIns = el('div');
    sIns.innerHTML = stockReadHTML(c);
    if (sIns.innerHTML) box.appendChild(sIns);

    if (c.srim && c.srim.weak) {
      box.appendChild(el('p', 'hint', 'S-RIM 신뢰 낮음 — ' + (c.srim.weakWhy || '자본 왜곡') + '. 적정가보다 PER·PBR·추세를 우선 보세요.'));
    }
    if (c.val && c.val.roeNA) {
      box.appendChild(el('p', 'hint', 'ROE 없음 — ' + c.val.roeNA + '.'));
    }
    if (c.note) box.appendChild(el('p', 'hint warnline', c.note));

    var det = el('details', 'pv');
    det.appendChild(el('summary', null, '4인 토론에 주입될 실측 데이터 보기'));
    det.appendChild(el('pre', null, factsBlock(c)));
    box.appendChild(det);

    $('startBtn').disabled = state.busy;
    updateCta();
  }

  /* 선택 종목의 주요 수치 → 의미 / 적용 포인트 */
  function stockReadHTML(c) {
    if (!c || c.custom) return '';
    var rows = [];
    var fa = fairOf(c), g = gapOf(c);
    if (g != null) {
      var gm, ga;
      if (g >= 50) { gm = 'S-RIM Gap +' + g.toFixed(1) + '% — 이례적 안전마진'; ga = '실적 훼손·회계 이슈 확인 후 3회 분할 1차'; }
      else if (g >= 25) { gm = 'S-RIM Gap +' + g.toFixed(1) + '% — 안전마진 구간'; ga = '실적 확인 후 분할 접근'; }
      else if (g >= 5) { gm = 'S-RIM Gap +' + g.toFixed(1) + '% — 저평가 시작'; ga = '소액부터, 실적 확인하며'; }
      else if (g > -5) { gm = 'S-RIM Gap ' + g.toFixed(1) + '% — 적정가 부근'; ga = '가격 메리트 없음: 해자·성장 비교'; }
      else if (g > -25) { gm = 'S-RIM Gap ' + g.toFixed(1) + '% — 고평가'; ga = '추격 금지, 목표가·손절선 재점검'; }
      else { gm = 'S-RIM Gap ' + g.toFixed(1) + '% — 큰 폭 고평가'; ga = '신규 보류, 보유분 비중 축소 검토'; }
      if (c.srim && c.srim.weak) gm += ' (가정 취약: 방향만 참고)';
      rows.push({ m: gm, a: ga });
    }
    var rsi = (c.tech || {}).rsi;
    if (rsi != null && isFinite(rsi)) {
      var rm, ra;
      if (rsi >= 70) { rm = 'RSI ' + Number(rsi).toFixed(1) + ' — 단기 과열'; ra = '추격 대신 눌림목 대기, 보유분 이익 실현 검토'; }
      else if (rsi >= 45) { rm = 'RSI ' + Number(rsi).toFixed(1) + ' — 중립~강세'; ra = '추세 유지 여부를 MA200으로 확인하며 분할'; }
      else if (rsi >= 30) { rm = 'RSI ' + Number(rsi).toFixed(1) + ' — 약세 구간'; ra = '반등 신호 전에는 소액만'; }
      else { rm = 'RSI ' + Number(rsi).toFixed(1) + ' — 과매도'; ra = '하락 추세 종료 확인 전 진입 금지'; }
      var b50 = (c.tech || {}).below50, b200 = (c.tech || {}).below200;
      if (b50 && b200) rm += ' · MA50·MA200 아래(추세 하락)';
      else if (b50 || b200) rm += ' · MA 한 개 아래';
      rows.push({ m: rm, a: ra });
    }
    var pe = (c.val || {}).per, roe = (c.val || {}).roe;
    if (pe != null && isFinite(pe) && pe > 0) {
      var pm = pe < 8 ? 'PER ' + Number(pe).toFixed(1) + '배 — 이익 대비 매우 싼 가격' :
        pe < 15 ? 'PER ' + Number(pe).toFixed(1) + '배 — 시장 평균 수준' :
          pe < 30 ? 'PER ' + Number(pe).toFixed(1) + '배 — 성장 기대 반영' : 'PER ' + Number(pe).toFixed(1) + '배 — 높은 성장 프리미엄';
      var pa = pe < 8 ? '저평가인지 실적 하락 우려인지 원인 확인' :
        pe < 15 ? '성장률이 받쳐주면 무난, 이익 추정 변화 확인' :
          pe < 30 ? '성장 둔화 시 급격히 비싸진다: 가이던스 확인' : '금리 상승·실적 미달에 취약, 비중 확대 신중';
      if (roe != null && isFinite(roe)) {
        pm += ' · ROE ' + Number(roe).toFixed(1) + '%' + (Number(roe) >= 15 ? '(15% 충족)' : '(15% 미달)');
        if (Number(roe) >= 15) pa = '이익의 현금 전환(FCF)과 함께 보면 좋은 조합: 분할 유지';
      }
      rows.push({ m: pm, a: pa });
    }
    var moat = (c.ms || {}).moat;
    if (moat) {
      rows.push(moat === 'Wide'
        ? { m: '모닝스타 해자 Wide — 가격 결정력 20년 지속 평가', a: '장기 보유 적합: 조정 시 분할 매수 1순위' }
        : moat === 'Narrow'
          ? { m: '모닝스타 해자 Narrow — 경쟁 우위 10년 수준', a: '보유 가능하나 밸류에이션 상단에서 비중 조절' }
          : { m: '모닝스타 해자 없음 — 지속 초과이익 미인정', a: '장기 보유 부적합: 이벤트·실적 트레이딩 위주' });
    }
    var p52 = pos52(c);
    if (p52 != null) {
      rows.push(p52 >= 90 ? { m: '52주 범위 ' + Math.round(p52) + '% — 고점 부근', a: '신규 매수 여지 작음, 되돌림 시 지지 확인 후' }
        : p52 >= 60 ? { m: '52주 범위 ' + Math.round(p52) + '% — 상단권', a: '보유 유지, 추격은 자제' }
          : p52 >= 30 ? { m: '52주 범위 ' + Math.round(p52) + '% — 중간', a: '방향 확인 중: 추세 지표와 같이 판단' }
            : { m: '52주 범위 ' + Math.round(p52) + '% — 저점 부근', a: '낙폭과대 후보: 악재 소화 여부 확인 후 분할' });
    }
    if (!rows.length) return '';
    return '<div class="ins card">' + rows.map(function (r) {
      return '<div class="ir"><span class="ik">의미</span><span class="it">' + esc(r.m) + '</span></div>' +
        '<div class="ir act"><span class="ik">적용</span><span class="it">' + esc(r.a) + '</span></div>';
    }).join('') + '</div>';
  }

  function updateCta() {
    var small = document.querySelector('#startBtn small');
    if (!small) return;
    var hasKey = !!getKey();
    if (state.sel) {
      small.textContent = '선택: ' + (state.sel.ko || state.sel.name) + (hasKey ? ' · 약 20~40초' : ' · Gemini 키 필요');
    } else {
      small.textContent = hasKey ? '목록에서 종목을 고르세요' : 'Gemini API 키가 필요합니다 · 설정에서 입력';
    }
  }

  function renderPresets() {
    var ul = $('presetList'); ul.innerHTML = '';
    PRESETS.forEach(function (p) {
      var c = find(p.key);
      var li = el('li');
      var b = el('button', 'preset'); b.type = 'button';
      var p1 = el('div', 'p1');
      p1.appendChild(el('b', null, c ? (c.ko || c.name) : p.key));
      p1.appendChild(el('span', 'tag', p.label));
      b.appendChild(p1);
      var fa = c ? fairOf(c) : null;
      b.appendChild(el('p', 'p2', (c ? priceStr(c, c.price) + ' · ' : '') + (fa ? fa.label + ' ' + priceStr(c, fa.v) : '') + ' — ' + p.final.verdict + ' (' + p.final.score + '/5)'));
      b.appendChild(el('p', 'p3', '4인 토론 리포트 · ' + p.agents.length + '개 관점 + 최종 종합'));
      b.addEventListener('click', function () { openPreset(p); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  /* ---------- 수치 해석 (당일 실측값으로 구간 판정) ---------- */
  function insHTML(m, a, cls) {
    if (!m && !a) return '';
    return '<div class="ins' + (cls ? ' ' + cls : '') + '">' +
      (m ? '<div class="ir"><span class="ik">의미</span><span class="it">' + esc(m) + '</span></div>' : '') +
      (a ? '<div class="ir act"><span class="ik">적용</span><span class="it">' + esc(a) + '</span></div>' : '') +
      '</div>';
  }
  function macroRead(k, v, c) {
    var key = String(k || ''), num1 = parseFloat(String(v || '').replace(/[^0-9.\-]/g, ''));
    var chg = parseFloat(String(c || '').replace(/[^0-9.\-]/g, ''));
    if (/공포탐욕|F&G/.test(key)) {
      if (!isFinite(num1)) return null;
      if (num1 <= 25) return { m: num1.toFixed(1) + '점 — 극단적 공포, 저가 매수 탐색권', a: '1/3씩 분할, 추세 확인 전 레버리지 금지' };
      if (num1 <= 45) return { m: num1.toFixed(1) + '점 — 공포, 지수 하방 압력', a: '현금 여력 남기고 우량주만 분할' };
      if (num1 <= 55) return { m: num1.toFixed(1) + '점 — 중립', a: '종목별 적정가·해자로 선별' };
      if (num1 <= 75) return { m: num1.toFixed(1) + '점 — 탐욕, 낙관 우세', a: '추격 자제, 적정가 상단 종목 비중 축소' };
      return { m: num1.toFixed(1) + '점 — 극단적 탐욕', a: '신규 진입 축소, 손절선 상향' };
    }
    if (/VIX/.test(key) && !/VKOSPI/.test(key)) {
      if (!isFinite(num1)) return null;
      if (num1 < 15) return { m: num1.toFixed(2) + ' — 변동성 잠잠(자만)', a: '헤지 비용 싼 구간: 보호 포지션 점검' };
      if (num1 < 20) return { m: num1.toFixed(2) + ' — 평온, 정상 범위', a: '평소 계획대로' };
      if (num1 < 25) return { m: num1.toFixed(2) + ' — 경계, 변동성 확대', a: '신규 매수 속도 조절, 손절 폭 넓게' };
      if (num1 < 30) return { m: num1.toFixed(2) + ' — 불안, 하루 2% 변동', a: '분할만, 레버리지 정리' };
      return { m: num1.toFixed(2) + ' — 공포, 급락·패닉', a: '현금 확보, 역발상은 반등 확인 뒤' };
    }
    if (/VKOSPI/.test(key)) {
      if (!isFinite(num1)) return null;
      return num1 < 45 ? { m: num1.toFixed(1) + ' — 코스피200 기대변동성 보통', a: '평소 계획대로' } :
        num1 < 60 ? { m: num1.toFixed(1) + ' — 높음, 급변동 경계', a: '신규 진입 축소, 손절 폭 넓게' } :
          { m: num1.toFixed(1) + ' — 매우 높음, 패닉성 변동', a: '포지션 축소·현금 확보' };
    }
    if (/CDS/.test(key)) {
      if (!isFinite(num1)) return null;
      return num1 < 30 ? { m: num1.toFixed(1) + 'bp — 국가 신용 안정', a: '리스크 프리미엄 낮음, 유지' } :
        num1 < 60 ? { m: num1.toFixed(1) + 'bp — 경계', a: '외국인·환율 악화 시 비중 축소' } :
          { m: num1.toFixed(1) + 'bp — 위험', a: '환헤지·현금 확대' };
    }
    if (/HY|하이일드/.test(key)) {
      if (!isFinite(num1)) return null;
      return num1 < 3.5 ? { m: num1.toFixed(2) + '%p — 신용 안정', a: '위험자산 유지, 부실 기업만 제외' } :
        num1 < 4.5 ? { m: num1.toFixed(2) + '%p — 완만한 확대, 경계', a: '재무 약한 기업 비중 축소' } :
          { m: num1.toFixed(2) + '%p — 스트레스', a: '위험자산 축소, 현금·국채로' };
    }
    if (/10.*2|10Y-2Y|10Y−2Y/.test(key)) {
      if (!isFinite(num1)) return null;
      return num1 < 0 ? { m: num1.toFixed(3) + '%p — 역전', a: '경기 둔화 선행: 방어주 비중 검토' } :
        num1 < 0.25 ? { m: num1.toFixed(3) + '%p — 평탄화', a: '성장 둔화 먼저 반영: 듀레이션 긴 자산 주의' } :
          { m: num1.toFixed(3) + '%p — 정상 곡선', a: '특이 신호 없음' };
    }
    if (/원\/달러|환율/.test(key)) {
      if (!isFinite(num1)) return null;
      return { m: '원/달러 ' + num1.toFixed(1) + '원 — 수출 기업 원화 환산 매출에 유리한 레벨', a: '환율 급등은 외국인 이탈 신호이기도 하다: 수급 함께 확인' };
    }
    if (/코스피|KOSPI/.test(key) && isFinite(chg)) {
      if (chg <= -3) return { m: '코스피 ' + (chg > 0 ? '+' : '') + chg.toFixed(2) + '% — 패닉성 급락', a: '반등 확인 전 추격 금지, 레버리지 정리' };
      if (chg <= -1) return { m: '코스피 ' + chg.toFixed(2) + '% — 정상 조정', a: '보유 유지, 악재 성격만 확인' };
      if (chg < 1) return { m: '코스피 ' + (chg > 0 ? '+' : '') + chg.toFixed(2) + '% — 보합', a: '지수보다 종목 재료로 판단' };
      return { m: '코스피 +' + chg.toFixed(2) + '% — 상승', a: '추격 대신 눌림목에서 분할' };
    }
    return null;
  }

  function renderMacro() {
    var ul = $('macroList'); ul.innerHTML = '';
    (D.macro || []).forEach(function (r) {
      var li = el('li');
      li.innerHTML = '<b>' + esc(r.k) + '</b> ' + esc(r.v) + (r.c ? ' <span class="' + mvCls(r.c) + '">' + esc(r.c) + '</span>' : '') + ' — ' + esc(r.n);
      var rd = macroRead(r.k, r.v, r.c);
      if (rd) {
        var ins = el('span', 'mins');
        ins.innerHTML = '<b>의미</b>' + esc(rd.m) + ' <i>→ ' + esc(rd.a) + '</i>';
        li.appendChild(ins);
      }
      ul.appendChild(li);
    });
    $('macroAsOf').textContent = asofKrUs();
  }

  /* ---------------- debate view ---------------- */
  function factsCells(c) {
    if (c && c.custom) {
      return [{ k: '데이터', v: '내장 실측 없음' }, { k: '티커', v: c.ticker }, { k: '시장', v: c.market === 'KR' ? 'KRX' : 'US' }];
    }
    var f = buildFacts(c);
    // 상단 카드는 핵심 9개만
    var pickKeys = ['현재가', '등락률', '시총', 'PER', 'PBR', 'ROE', 'MA200', 'RSI(14)', '괴리율'];
    var out = [];
    pickKeys.forEach(function (k) {
      for (var i = 0; i < f.length; i++) if (f[i].k === k) { out.push(f[i]); break; }
    });
    if (c.market === 'KR') out.push({ k: '외인 소진율', v: (c.val && c.val.foreign != null) ? c.val.foreign.toFixed(2) + '%' : '—' });
    out.push({ k: '52주 위치', v: pos52(c) == null ? '—' : Math.round(pos52(c)) + '%' });
    out.push({ k: '1Y 수익률', v: pct((c.tech || {}).ret52, 0), tone: tone((c.tech || {}).ret52) });
    return out;
  }

  function setDbNote(msg) {
    var n = $('dbNote');
    if (!n) return;
    if (msg) { n.textContent = msg; n.hidden = false; } else { n.textContent = ''; n.hidden = true; }
  }

  function renderDebateHead(rep) {
    $('dbName').textContent = rep.name;
    $('dbName').innerHTML = esc(rep.name) + '<span>' + esc(rep.ticker) + '</span>';
    $('dbMeta').textContent = rep.createdAtText + ' · ' + rep.model;
    var tags = $('dbTags'); tags.innerHTML = '';
    (rep.tags || []).forEach(function (tg) { if (tg) tags.appendChild(el('span', null, tg)); });
    var box = $('dbFacts'); box.innerHTML = '';
    (rep.facts || []).forEach(function (f) { box.appendChild(factCell(f)); });
  }

  function md2html(t) {
    var boldify = function (s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); };
    var out = [];
    String(t || '').split(/\n+/).forEach(function (raw) {
      var line = raw.trim(); if (!line) return;
      var onlyBold = /^\*\*(.+)\*\*$/.exec(line);
      if (onlyBold) {
        var inner = onlyBold[1];
        var cls = /^(조기 경보|요약|핵심|결론|정리)/.test(inner) ? 'nl' : 'h';
        out.push('<span class="' + cls + '">' + boldify(inner) + '</span>');
        return;
      }
      if (/^[•·\-]\s+/.test(line)) out.push('<p class="b">' + boldify(line.replace(/^[•·\-]\s+/, '')) + '</p>');
      else if (/^\d+\.\s+/.test(line)) out.push('<p class="b">' + boldify(line) + '</p>');
      else out.push('<p>' + boldify(line) + '</p>');
    });
    return out.join('');
  }

  function agentCard(role) {
    var art = el('article', 'agent'); art.setAttribute('data-role', role.id);
    var head = el('div', 'ahead');
    head.appendChild(el('span', 'glyph', role.g));
    var nm = el('div', 'nm2');
    nm.appendChild(el('h4', null, role.name));
    nm.appendChild(el('p', null, role.sub));
    head.appendChild(nm);
    head.appendChild(el('span', 'st', '대기'));
    art.appendChild(head);
    art.appendChild(el('div', 'abody'));
    return art;
  }

  function renderAgents(rep, status) {
    var box = $('agentList'); box.innerHTML = '';
    rep.agents.forEach(function (a) {
      var role = ROLES.filter(function (r) { return r.id === a.role; })[0] || { g: 'AI', name: a.role, sub: '' };
      var card = agentCard(role);
      var st = card.querySelector('.st');
      if (a.text) {
        card.classList.add('done'); st.classList.add('done'); st.textContent = '완료';
        card.querySelector('.abody').innerHTML = '<div class="tx">' + md2html(a.text) + '</div>';
      } else if (a.running) {
        card.classList.add('run', 'open'); st.classList.add('run'); st.textContent = '분석 중';
        card.querySelector('.abody').innerHTML = '<div class="tx"><div class="skel" style="width:86%"></div><div class="skel" style="width:94%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:88%"></div></div>';
      } else {
        st.textContent = '대기';
      }
      box.appendChild(card);
    });
  }

  function renderFinal(final) {
    var card = $('finalCard'); if (!final) { card.classList.add('hidden'); $('debateActs').classList.add('hidden'); return; }
    card.classList.remove('hidden');
    $('debateActs').classList.remove('hidden');
    $('fvTitle').textContent = final.verdict;
    var badge = $('fvBadge');
    badge.className = 'vbadge';
    badge.textContent = verdictWord(final.verdict);
    if (final.verdict === '관망') badge.classList.add('watch');
    if (final.verdict === '보유') badge.classList.add('hold');
    if (final.verdict === '회피') badge.classList.add('avoid');
    var sc = $('fvScore'); sc.innerHTML = '';
    var score = Math.max(1, Math.min(5, Number(final.score) || 3));
    for (var i = 0; i < 5; i++) { var d = el('i'); if (i < score) d.className = 'on'; sc.appendChild(d); }
    $('fvThesis').textContent = final.thesis || '';

    var tb = $('fvTable'); tb.innerHTML = '';
    (final.table || []).forEach(function (row) {
      var w = el('div', 'trow');
      w.appendChild(el('div', 'topic', row.topic));
      var cols = el('div', 'tcols');
      var pro = el('div', 'tc pro');
      pro.innerHTML = '<span class="tg">찬성</span>' + esc(row.pro);
      var con = el('div', 'tc con');
      con.innerHTML = '<span class="tg">반대</span>' + esc(row.con);
      cols.appendChild(pro); cols.appendChild(con); w.appendChild(cols);
      tb.appendChild(w);
    });

    var ul = $('fvChk'); ul.innerHTML = '';
    (final.checkpoints || []).forEach(function (c) {
      var li = el('li');
      var k = el('div', 'k'); k.appendChild(el('b', null, c.label)); k.appendChild(el('span', null, c.why || ''));
      li.appendChild(k); li.appendChild(el('div', 'm num', c.metric || ''));
      ul.appendChild(li);
    });
    $('fvDisc').textContent = final.disclaimer || DISCLAIMER;
  }
  function verdictWord(v) {
    if (v === '매력') return '관점: 매력';
    if (v === '보유') return '관점: 보유';
    if (v === '관망') return '관점: 관망';
    return '관점: 회피';
  }
  var DISCLAIMER = '본 리포트는 공부·리서치 참고용이며 투자 권유나 매수·매도 추천이 아닙니다. 수치는 ' + asofKrUs() + '(네이버 금융 / Yahoo Finance) 기준이고, S-RIM은 valuation-lab 산식(ROE·Ke·w)에 기댑니다. 가정이 바뀌면 결론도 바뀝니다.';

  /* ---------------- Gemini ---------------- */
  function fetchOnce(model, key, prompt, cfg) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
    var body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: Object.assign({ temperature: 0.45, maxOutputTokens: 2048, topP: 0.9 }, cfg || {})
    };
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 90000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal })
      .then(function (res) {
        return res.text().then(function (txt) {
          if (!res.ok) {
            var err = new Error('HTTP ' + res.status);
            err.status = res.status; err.body = txt.slice(0, 400);
            throw err;
          }
          var j; try { j = JSON.parse(txt); } catch (e) { throw new Error('응답 파싱 실패'); }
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
    var key = getKey();
    if (!key) return Promise.reject(Object.assign(new Error('NO_KEY'), { code: 'NO_KEY' }));
    var tried = [];
    function attempt(i) {
      if (i >= MODELS.length) { var e = new Error('ALL_FAILED'); e.tried = tried; return Promise.reject(e); }
      var m = MODELS[i];
      return fetchOnce(m, key, prompt, cfg).then(function (text) {
        tried.push({ model: m, ok: true });
        state.lastTest[m] = { ok: true };
        return { text: text, model: m, tried: tried };
      }).catch(function (err) {
        tried.push({ model: m, ok: false, status: err.status || 0, msg: (err.body || err.message || '').slice(0, 120) });
        state.lastTest[m] = { ok: false, status: err.status || 0, msg: err.message };
        var fatal = err.status === 400 || err.status === 403;
        if (fatal || err.name === 'AbortError') {
          var e2 = new Error(fatal ? 'KEY_OR_REQUEST' : 'TIMEOUT'); e2.tried = tried; e2.status = err.status; return Promise.reject(e2);
        }
        return attempt(i + 1);
      });
    }
    return attempt(0);
  }

  /* ---------------- prompts ---------------- */
  function factsBlock(c) {
    if (!c) return '';
    if (c.custom) {
      return [
        '종목: ' + c.name + ' (' + c.ticker + ')',
        '※ 이 종목은 앱의 내장 실측 데이터에 없습니다. 현재가·재무·기술지표가 제공되지 않습니다.',
        '※ 수치를 지어내지 말고, 일반 지식이 불확실하면 "확인 필요"라고 명시하세요.'
      ].join('\n');
    }
    var v = c.val || {}, t = c.tech || {}, L = [];
    L.push('종목: ' + (c.ko || c.name) + ' (' + c.ticker + ', ' + (c.market === 'KR' ? '한국 KRX' : '미국') + ')' +
      (c.rank ? ' · 시총 ' + c.rank + '위' : ''));
    L.push('현재가: ' + priceStr(c, c.price) + ' (' + pct(c.chg) + ') · 시총 ' + (v.mcap || '—'));
    L.push('PER: ' + (v.per ? v.per.toFixed(2) + '배' : (v.perNeg ? '적자(N/A)' : '—')) +
      (v.cnsPer ? ' / 추정 ' + v.cnsPer.toFixed(2) + '배' : (v.fpe ? ' / 선행 ' + v.fpe.toFixed(2) + '배' : '')) +
      ' · PBR ' + pbrText(v));
    L.push('EPS: ' + (v.eps != null ? priceStr(c, v.eps) : '—') +
      (v.cnsEps != null ? ' / 추정 ' + priceStr(c, v.cnsEps) : (v.feps != null ? ' / 선행 ' + priceStr(c, v.feps) : '')) +
      ' · ROE ' + (v.roe != null ? v.roe.toFixed(2) + '%' : (v.roeNA ? 'N/A(' + v.roeNA + ')' : '—')) + (v.roeLabel ? ' (' + v.roeLabel + ')' : ''));
    if (v.div != null) L.push('배당수익률: ' + v.div.toFixed(2) + '%');
    if (c.market === 'KR' && v.foreign != null) L.push('외국인 소진율: ' + v.foreign.toFixed(2) + '%');
    if (v.target) L.push('목표주가 컨센서스: ' + priceStr(c, v.target) + ' (' + pct((v.target - c.price) / c.price * 100, 1) + ')' +
      (v.analysts ? ' · 애널리스트 ' + v.analysts + '명' : '') + (v.rec ? ' · 의견 ' + v.rec : ''));
    if (t.hi52 && t.lo52) L.push('52주 범위: ' + priceStr(c, t.lo52) + ' ~ ' + priceStr(c, t.hi52) +
      ' (현재 위치 ' + Math.round(pos52(c)) + '%)');
    if (t.ma50) L.push('MA50: ' + priceStr(c, t.ma50) + ' (현재가 ' + pct(vsMa(c, t.ma50), 1) + ')');
    if (t.ma200) L.push('MA200: ' + priceStr(c, t.ma200) + ' (현재가 ' + pct(vsMa(c, t.ma200), 1) + ')');
    if (t.rsi != null) L.push('RSI(14): ' + t.rsi.toFixed(1) + (t.bars ? ' · 일봉 ' + t.bars + '개 기준' : ''));
    L.push('수익률: 1개월 ' + pct(t.ret1m, 1) + ' · 3개월 ' + pct(t.ret3m, 1) + ' · 1년 ' + pct(t.ret52, 1));
    if (t.volToday && t.volAvg20) L.push('거래량: 당일 ' + num(t.volToday) + '주 / 20일 평균 ' + num(t.volAvg20) + '주 (' + (t.volToday / t.volAvg20).toFixed(2) + '배)');
    if (c.srim && c.srim.fair) {
      L.push('S-RIM: 적정주가 ' + priceStr(c, c.srim.fair) + ' (괴리율 ' + pct(gapOf(c), 1) + ') · 가정 ROE ' + c.srim.roe + '%, Ke ' + c.srim.ke + '%, w ' + c.srim.w + ' · 자본 기준 ' + c.srim.eqAsOf +
        (c.srim.weak ? ' · [주의] 모형 신뢰 낮음(' + c.srim.weakWhy + ')' : ''));
      L.push('S-RIM 출처: ' + c.srim.src);
    }
    if (c.ms && c.ms.fv) {
      L.push('모닝스타: 공정가치 ' + priceStr(c, c.ms.fv) + ' (괴리율 ' + pct((c.ms.fv - c.price) / c.price * 100, 1) + ') · ' + c.ms.stars + '★ · 해자 ' + moatText(c.ms.moat) + ' · 불확실성 ' + c.ms.unc + ' · ' + c.ms.date);
    }
    return L.join('\n');
  }

  function macroBlock() {
    return (D.macro || []).map(function (r) { return '- ' + r.k + ': ' + r.v + (r.c ? ' (' + r.c + ')' : '') + ' — ' + r.n; }).join('\n');
  }

  function baseRules() {
    return [
      '너는 한국어로 쓰는 주식 애널리스트다. 읽는 사람은 금융 감사 경험이 있는 개인 투자자다.',
      '규칙:',
      '1) 제공된 수치만 근거로 쓴다. 없는 수치는 추정이라고 명시한다.',
      '2) 매수·매도 추천이나 목표가 약속을 하지 않는다. 판단의 근거와 조건을 쓴다.',
      '3) 문장은 짧게, 각 항목 1~3문장. 숫자를 최소 4개 포함한다.',
      '4) 형식: 첫 줄은 "**핵심 한 줄 + 핵심 수치**". 이후 항목은 "• "로 시작. 마지막에 "**결론**" 항목 1개.',
      '5) 전체 400~650자(한국어). 군더더기 인사말·면책 문구는 넣지 않는다.'
    ].join('\n');
  }

  function askAgent(c, role, prior) {
    var prompt = [
      baseRules(),
      '',
      '[오늘의 시장]',
      macroBlock(),
      '',
      '[종목 데이터]',
      factsBlock(c),
      c.note ? '\n[메모] ' + c.note : '',
      prior.length ? '\n[앞선 에이전트의 결론]' + prior.map(function (p) { return '\n- ' + p.role + ': ' + p.text.replace(/\s+/g, ' ').slice(0, 240); }).join('') : '',
      '',
      '[너의 역할] ' + role.name + ' (' + role.sub + ')',
      role.ask,
      role.id === 'risk' ? '반드시 "**조기 경보 지표**" 소제목 아래 3~4개를 수치와 함께 제시한다.' : '',
      role.id === 'quant' ? '이동평균 대비 위치(%)와 52주 고점 대비 낙폭을 직접 계산해 문장에 넣는다.' : ''
    ].filter(Boolean).join('\n');
    return callModels(prompt, { temperature: 0.4, maxOutputTokens: 1600 }).then(function (r) { return { text: r.text, model: r.model }; });
  }

  var FINAL_SCHEMA = {
    type: 'object',
    properties: {
      verdict: { type: 'string', enum: ['매력', '보유', '관망', '회피'] },
      score: { type: 'integer' },
      thesis: { type: 'string' },
      table: {
        type: 'array',
        items: {
          type: 'object',
          properties: { topic: { type: 'string' }, pro: { type: 'string' }, con: { type: 'string' } },
          required: ['topic', 'pro', 'con']
        }
      },
      checkpoints: {
        type: 'array',
        items: {
          type: 'object',
          properties: { label: { type: 'string' }, metric: { type: 'string' }, why: { type: 'string' } },
          required: ['label', 'metric', 'why']
        }
      }
    },
    required: ['verdict', 'score', 'thesis', 'table', 'checkpoints']
  };

  function finalPrompt(c, agents) {
    return [
      baseRules(),
      '',
      '[오늘의 시장]',
      macroBlock(),
      '',
      '[종목 데이터]',
      factsBlock(c),
      '',
      '[4인 에이전트 토론 전문]',
      agents.map(function (a) { return '\n### ' + a.name + '\n' + a.text; }).join('\n'),
      '',
      '[요구] 위 토론을 종합해 최종 리서치 판단을 JSON으로만 출력한다.',
      '- verdict: 매력 / 보유 / 관망 / 회피 중 하나 (관점이며 매수 추천이 아니다)',
      '- score: 1~5 정수 (5=근거가 가장 균형 있고 매력적)',
      '- thesis: 2~3문장, 조건이 붙은 결론. "~하면 ~다" 형태로 쓴다.',
      '- table: 4행. topic은 밸류에이션/이익/수급·추세/거시 중에서. pro·con은 각 20~40자.',
      '- checkpoints: 4개. label(지표 이름), metric(구체적 수치·조건), why(왜 중요한지 한 문장).',
      '숫자는 제공된 데이터와 일치해야 한다.'
    ].join('\n');
  }

  function parseJsonLoose(txt) {
    if (!txt) throw new Error('빈 응답');
    var s = txt.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    try { return JSON.parse(s); } catch (e) {}
    var i = s.indexOf('{'), j = s.lastIndexOf('}');
    if (i >= 0 && j > i) { try { return JSON.parse(s.slice(i, j + 1)); } catch (e2) {} }
    throw new Error('JSON 파싱 실패');
  }

  function askFinal(c, agents) {
    var cfg = { temperature: 0.3, maxOutputTokens: 1400, responseMimeType: 'application/json', responseSchema: FINAL_SCHEMA };
    var p = finalPrompt(c, agents);
    function plain() {
      return callModels(p, { temperature: 0.2, maxOutputTokens: 1400 }).then(function (r2) {
        return { json: parseJsonLoose(r2.text), model: r2.model };
      });
    }
    return callModels(p, cfg).then(function (r) {
      try { return { json: parseJsonLoose(r.text), model: r.model }; }
      catch (e) { return plain(); }
    }, function (err) {
      if (err && (err.code === 'KEY_OR_REQUEST' || err.status === 400)) return plain();
      throw err;
    }).then(function (o) {
      var j = o.json || {};
      return {
        model: o.model,
        final: {
          verdict: ['매력', '보유', '관망', '회피'].indexOf(j.verdict) >= 0 ? j.verdict : '관망',
          score: Math.max(1, Math.min(5, parseInt(j.score, 10) || 3)),
          thesis: j.thesis || '',
          table: Array.isArray(j.table) ? j.table.slice(0, 6) : [],
          checkpoints: Array.isArray(j.checkpoints) ? j.checkpoints.slice(0, 6) : [],
          disclaimer: DISCLAIMER
        }
      };
    });
  }

  /* ---------------- run ---------------- */
  function nowText() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function tagsFor(c) {
    var tags = [];
    if (c.theme) tags.push(c.theme);
    if (c.srim && c.srim.fair) tags.push('S-RIM ' + pct(gapOf(c), 1));
    if (c.ms) tags.push('해자 ' + moatText(c.ms.moat));
    if (c.rank) tags.push((c.market === 'KR' ? '한국 ' : '미국 ') + '시총 ' + c.rank + '위');
    tags.push(c.market === 'KR' ? 'KRX' : 'US');
    return tags;
  }

  function makeReport(c) {
    return {
      id: 'rep-' + c.key + '-' + Date.now(),
      key: c.key, name: c.ko || c.name, ticker: c.ticker, market: c.market, cur: c.cur,
      price: c.price, chg: c.chg, cat: c.cat,
      createdAt: new Date().toISOString(), createdAtText: nowText(),
      model: '모델 선택 중', tags: tagsFor(c), facts: factsCells(c),
      agents: ROLES.map(function (r) { return { role: r.id, name: r.name, text: '' }; }),
      final: null
    };
  }

  function runDebate(c) {
    if (state.busy) return;
    if (!getKey()) {
      toast('Gemini API 키가 필요합니다');
      show('set'); setTimeout(function () { try { $('keyInput').focus(); } catch (e) {} }, 250);
      return;
    }
    state.busy = true;
    state.current = makeReport(c);
    var rep = state.current;
    show('debate');
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbErr').innerHTML = '';
    $('finalCard').classList.add('hidden');
    $('debateActs').classList.add('hidden');
    setDbNote('');
    renderDebateHead(rep);
    renderAgents(rep);
    $('startBtn').disabled = true;

    var prior = [];
    var seq = Promise.resolve();
    ROLES.forEach(function (role, idx) {
      seq = seq.then(function () {
        rep.agents[idx].running = true;
        renderAgents(rep);
        return askAgent(c, role, prior).then(function (o) {
          rep.agents[idx].running = false;
          rep.agents[idx].text = o.text;
          rep.model = o.model;
          prior.push({ role: role.name, text: o.text });
          renderAgents(rep);
        });
      });
    });

    seq.then(function () {
      return askFinal(c, prior);
    }).then(function (o) {
      rep.final = o.final;
      rep.model = o.model || rep.model;
      renderDebateHead(rep);
      renderFinal(rep.final);
      saveReport(JSON.parse(JSON.stringify(rep)));
      toast('리포트를 보관함에 저장했습니다');
      lsSet(LS.sel, c.key);
    }).catch(function (err) {
      showErr(err);
    }).finally(function () {
      state.busy = false;
      $('startBtn').disabled = !state.sel;
    });
  }

  function showErr(err) {
    var box = $('dbErr');
    var code = err && err.code;
    var html = '';
    if (code === 'NO_KEY') {
      html = '<b>API 키가 없습니다.</b> 설정 탭에서 Gemini API 키를 입력해 주세요.';
    } else if (code === 'KEY_OR_REQUEST') {
      html = '<b>키 또는 요청이 거부되었습니다(400/403).</b> 키가 올바른지, 해당 모델 사용이 허용되는지 확인해 주세요.<br>모델: ' + (err.tried || []).map(function (t) { return esc(t.model) + '(' + esc(t.status) + ')'; }).join(' · ');
    } else if (code === 'TIMEOUT') {
      html = '<b>응답 시간이 초과되었습니다.</b> 네트워크를 확인하고 다시 시도해 주세요.';
    } else {
      var tr = (err && err.tried) || [];
      html = '<b>모든 모델 호출이 실패했습니다.</b><br>' + tr.map(function (t) { return esc(t.model) + ' · ' + esc(t.status || '요청 실패'); }).join('<br>');
      html += '<br>키·할당량·네트워크를 확인하거나, 사전 리포트를 열어 보세요.';
    }
    box.innerHTML = '<div class="err">' + html + '</div>' +
      '<div class="acts"><button id="errSet">설정 열기</button><button class="primary" id="errPreset">사전 리포트 보기</button></div>';
    var b1 = $('errSet'); if (b1) b1.onclick = function () { show('set'); };
    var b2 = $('errPreset'); if (b2) b2.onclick = function () { show('pick'); window.scrollTo(0, 999999); };
    if (state.current) {
      state.current.agents.forEach(function (a) { a.running = false; });
      renderAgents(state.current);
    }
  }

  function openPreset(p) {
    var c = find(p.key);
    var rep = JSON.parse(JSON.stringify(p));
    rep.id = p.id;
    rep.name = c ? (c.ko || c.name) : p.key;
    rep.ticker = c ? c.ticker : p.key;
    rep.market = c ? c.market : 'KR';
    rep.cur = c ? c.cur : 'KRW';
    rep.price = c ? c.price : null;
    rep.chg = c ? c.chg : null;
    rep.createdAtText = nowText() + ' 열람 · 사전 리포트(2026-12-03 15:30 기준)';
    rep.tags = c ? tagsFor(c) : [];
    rep.tags.push('사전 리포트');
    rep.facts = c ? factsCells(c) : [];
    rep.agents = rep.agents.map(function (a) {
      var r = ROLES.filter(function (x) { return x.id === a.role; })[0];
      return { role: a.role, name: r ? r.name : a.role, text: a.text };
    });
    rep.final = Object.assign({ disclaimer: DISCLAIMER }, p.final);
    state.current = rep;
    show('debate');
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbErr').innerHTML = '';
    renderDebateHead(rep);
    setDbNote('본문은 2026-12-03 15:30 KST 작성 시점의 서술입니다. 위 카드 수치는 ' + asofKrUs() + ' 실측값이라 본문과 숫자가 다를 수 있습니다.');
    renderAgents(rep);
    renderFinal(rep.final);
    $('debateActs').classList.remove('hidden');
    saveReport(JSON.parse(JSON.stringify(rep)));
  }

  /* ---------------- export ---------------- */
  function reportMd(rep) {
    var L = [];
    L.push('# ' + rep.name + ' (' + rep.ticker + ') — TradingAgents 토론 리포트');
    L.push('');
    L.push('- 관점: **' + (rep.final ? rep.final.verdict : '—') + '** (' + (rep.final ? rep.final.score : '—') + '/5)');
    L.push('- 생성: ' + rep.createdAtText + ' · 모델: ' + rep.model);
    L.push('- 기준: ' + asofKrUs() + '(네이버 금융 / Yahoo Finance)');
    L.push('');
    if (rep.facts && rep.facts.length) {
      L.push('| 항목 | 값 |');
      L.push('| --- | --- |');
      rep.facts.forEach(function (f) { L.push('| ' + f.k + ' | ' + f.v + ' |'); });
      L.push('');
    }
    (rep.agents || []).forEach(function (a, i) {
      var r = ROLES.filter(function (x) { return x.id === a.role; })[0];
      L.push('## ' + (i + 1) + '. ' + (r ? r.name : a.role) + (r ? ' (' + r.sub + ')' : ''));
      L.push('');
      L.push(a.text);
      L.push('');
    });
    if (rep.final) {
      L.push('## 최종 투자 리서치');
      L.push('');
      L.push('**' + rep.final.verdict + ' (' + rep.final.score + '/5)**');
      L.push('');
      L.push(rep.final.thesis);
      L.push('');
      if (rep.final.table && rep.final.table.length) {
        L.push('| 주제 | 찬성 | 반대 |');
        L.push('| --- | --- | --- |');
        rep.final.table.forEach(function (r) { L.push('| ' + r.topic + ' | ' + r.pro + ' | ' + r.con + ' |'); });
        L.push('');
      }
      if (rep.final.checkpoints && rep.final.checkpoints.length) {
        L.push('### 체크포인트');
        rep.final.checkpoints.forEach(function (c) { L.push('- **' + c.label + '** — ' + c.metric + ': ' + (c.why || '')); });
        L.push('');
      }
      L.push('> ' + (rep.final.disclaimer || DISCLAIMER));
    }
    return L.join('\n');
  }

  function download(name, text, type) {
    try {
      var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) { toast('저장에 실패했습니다'); }
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function () { toast('복사했습니다'); }).catch(function () { fallbackCopy(t); });
    }
    fallbackCopy(t);
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('복사했습니다'); } catch (e) { toast('복사에 실패했습니다'); }
    ta.remove();
  }

  /* ---------------- shelf ---------------- */
  function renderShelf() {
    var list = reports();
    var ul = $('shelfList'); ul.innerHTML = '';
    $('shelfCount').textContent = list.length ? list.length + '건' : '';
    $('shelfEmpty').classList.toggle('hidden', list.length > 0);
    list.forEach(function (r) {
      var li = el('li');
      var b = el('button', 'rrow'); b.type = 'button';
      var r1 = el('div', 'r1');
      r1.appendChild(el('b', null, r.name));
      if (r.final) r1.appendChild(el('span', 'vb', r.final.verdict + ' ' + r.final.score + '/5'));
      b.appendChild(r1);
      b.appendChild(el('p', 'r2', (r.ticker ? r.ticker + ' · ' : '') + r.createdAtText + ' · ' + (r.preset ? '사전 리포트' : r.model)));
      b.addEventListener('click', function () { openSaved(r); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  function openSaved(r) {
    state.current = r;
    show('debate');
    $('dbEmpty').classList.add('hidden');
    $('dbMain').classList.remove('hidden');
    $('dbErr').innerHTML = '';
    setDbNote(r.preset ? '사전 리포트입니다. 본문은 작성 시점(2026-12-03) 서술이고, 위 카드는 현재 실측값입니다.' : '');
    renderDebateHead(r);
    renderAgents(r);
    renderFinal(r.final);
    $('debateActs').classList.remove('hidden');
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    var k = getKey();
    $('keyState').textContent = k ? '키 저장됨 · ' + k.slice(0, 6) + '…' + k.slice(-4) : '저장된 키 없음';
    $('keyState').className = 'state' + (k ? ' on' : '');
    $('keyInput').value = '';
    $('keyInput').placeholder = k ? '새 키로 교체하려면 입력' : 'AIza...';

    var ul = $('chainList'); ul.innerHTML = '';
    MODELS.forEach(function (m, i) {
      var li = el('li');
      li.appendChild(el('span', 'm', (i + 1) + '. ' + m));
      var t = state.lastTest[m];
      var s = el('span', 's' + (t ? (t.ok ? ' ok' : ' no') : ''), t ? (t.ok ? '성공' : (t.status ? '실패 ' + t.status : '실패')) : '대기');
      li.appendChild(s); ul.appendChild(li);
    });

    var src = $('srcList'); src.innerHTML = '';
    [['종목 수', (D.counts ? '한국 시총 50 · 미국 시총 100 · α ' + D.counts.extra + ' (' + D.counts.total + '종목)' : '—')],
     ['한국 시세·지표', '네이버 금융 · ' + ((D.asOf && D.asOf.kr) || '—')],
     ['미국 시세·재무', 'Yahoo Finance · ' + ((D.asOf && D.asOf.us) || '—')],
     ['미국 시총 순위', '나스닥 스크리너 — 미국 기업 보통주만(ADR·ETF 제외)'],
     ['S-RIM 적정가', 'valuation-lab 산식(Ke 한 ' + ((D.rates && D.rates.kr) || '—') + '% / 미 ' + ((D.rates && D.rates.us) || '—') + '%, w 0.8) · ' + srimBuilt()],
     ['해자·공정가치', 'stock-lab Moat & Value 6종목 (모닝스타 노트 최신 ' + msLatest() + ')'],
     ['거시 지표', 'Macro Desk · 아침 브리핑 (' + asofKrUs() + ')' + (ASOF.quoteFetch ? ' · 시세 수집 ' + ASOF.quoteFetch : '')]
    ].forEach(function (r) {
      var li = el('li'); li.innerHTML = '<b>' + esc(r[0]) + '</b> — ' + esc(r[1]); src.appendChild(li);
    });
  }

  /* ---------------- custom stock ---------------- */
  function resolveQuery(q) {
    var raw = String(q || '').trim();
    if (!raw) return null;
    // 1) 내장 154종목 검색(티커·코드·한글명·영문명·초성)
    var hit = matchQuery(raw);
    if (hit && hit.length) return hit[0];
    // 2) 별칭 테이블
    var u = D.universe || {};
    var key = u[raw.toLowerCase().replace(/\s+/g, '')];
    if (key && BYKEY[key]) return BYKEY[key];
    // 3) 내장에 없는 종목 — 실측 데이터 없음으로 명시
    var code = raw.toUpperCase();
    var isKR = /^\d{6}$/.test(code);
    return {
      key: code, market: isKR ? 'KR' : 'US', ticker: code, name: code, ko: code,
      cur: isKR ? 'KRW' : 'USD', price: null, chg: null, cat: ['custom'], custom: true,
      val: {}, tech: {},
      brief: '내장 데이터 없음 — 모델의 일반 지식으로만 토론합니다.'
    };
  }

  function selectStock(c) {
    state.sel = c;
    renderList(); renderPicked();
  }

  /* ---------------- wiring ---------------- */
  function setCat(id) {
    state.cat = id;
    state.shown = PAGE;
    Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (x) {
      var on = x.dataset.cat === id;
      x.classList.toggle('on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderList();
    lsSet(LS.cat, id);
  }

  function onQuery(v) {
    state.q = v;
    state.shown = PAGE;
    $('qClear').hidden = !v;
    renderList();
  }

  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (b) {
      b.addEventListener('click', function () { setCat(b.dataset.cat); });
    });

    var q = $('q');
    q.addEventListener('input', function () { onQuery(q.value); });
    q.addEventListener('search', function () { onQuery(q.value); });
    $('qClear').addEventListener('click', function () {
      q.value = ''; onQuery(''); q.focus();
    });

    $('listMore').addEventListener('click', function () {
      state.shown += PAGE;
      renderList();
    });

    $('directBtn').addEventListener('click', function () {
      var raw = $('directInput').value;
      var c = resolveQuery(raw);
      if (!c) { toast('티커나 기업명을 입력해 주세요'); return; }
      selectStock(c);
      $('directInput').value = '';
      toast((c.ko || c.name) + ' 선택' + (c.custom ? ' · 내장 데이터 없음' : ''));
      $('picked').scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    $('directInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('directBtn').click(); });

    $('candList').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.cand') : null;
      if (!b) return;
      var c = find(b.getAttribute('data-key'));
      if (!c) return;
      selectStock(c);
    });

    $('startBtn').addEventListener('click', function () {
      if (!state.sel) { toast('종목을 먼저 선택하세요'); return; }
      runDebate(state.sel);
    });

    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.tab === 'set') renderSettings();
        if (b.dataset.tab === 'shelf') renderShelf();
        show(b.dataset.tab);
      });
    });

    $('btnTopShelf').addEventListener('click', function () { renderShelf(); show('shelf'); });
    $('btnShelf2').addEventListener('click', function () { renderShelf(); show('shelf'); });
    $('btnTopSet').addEventListener('click', function () { renderSettings(); show('set'); });
    $('btnBack').addEventListener('click', function () { show('pick'); });

    $('keySave').addEventListener('click', function () {
      var v = $('keyInput').value.trim();
      if (!v) { toast('키를 입력해 주세요'); return; }
      setKey(v); renderSettings(); updateCta(); toast('키를 저장했습니다');
    });
    $('keyDel').addEventListener('click', function () { setKey(''); renderSettings(); updateCta(); toast('키를 삭제했습니다'); });
    $('keyTest').addEventListener('click', function () {
      if (!getKey()) { toast('먼저 키를 저장해 주세요'); return; }
      toast('연결 테스트 중…');
      callModels('한국어로 "연결됨"이라고만 답하세요.', { maxOutputTokens: 24, temperature: 0 }).then(function (r) {
        renderSettings(); toast(r.model + ' 연결 성공');
      }).catch(function () {
        renderSettings(); toast('연결 실패 — 키/할당량을 확인하세요');
      });
    });

    $('btnMd').addEventListener('click', function () { if (state.current) copyText(reportMd(state.current)); });
    $('btnMdFile').addEventListener('click', function () {
      if (!state.current) return;
      download(state.current.name.replace(/\s/g, '') + '_tradingagents.md', reportMd(state.current), 'text/markdown;charset=utf-8');
    });
    $('btnJson').addEventListener('click', function () {
      if (!state.current) return;
      download(state.current.name.replace(/\s/g, '') + '_tradingagents.json', JSON.stringify(state.current, null, 2), 'application/json');
    });
    $('btnRerun').addEventListener('click', function () {
      var c = find(state.current ? state.current.key : '');
      if (c) runDebate(c); else toast('내장 데이터가 없는 종목은 다시 토론할 수 없습니다');
    });

    $('btnExportAll').addEventListener('click', function () {
      var list = reports();
      if (!list.length) { toast('보관함이 비어 있습니다'); return; }
      download('tradingagents_reports_' + Date.now() + '.json', JSON.stringify(list, null, 2), 'application/json');
    });
    $('btnClearShelf').addEventListener('click', function () {
      if (!reports().length) { toast('보관함이 비어 있습니다'); return; }
      if (window.confirm('보관함의 리포트를 모두 삭제할까요? 되돌릴 수 없습니다.')) {
        lsSet(LS.reports, []); renderShelf(); toast('보관함을 비웠습니다');
      }
    });
    $('btnReset').addEventListener('click', function () {
      if (window.confirm('키·보관함·선택 상태를 모두 지웁니다. 계속할까요?')) {
        Object.keys(LS).forEach(function (k) { try { localStorage.removeItem(LS[k]); } catch (e) {} });
        state.sel = null; state.current = null;
        renderPicked(); renderShelf(); renderSettings(); toast('초기화했습니다');
      }
    });
  }

  /* ---------------- init ---------------- */
  function init() {
    renderSnap();
    renderPresets();
    renderMacro();
    renderShelf();
    var savedCat = lsGet(LS.cat, 'all');
    var okCat = ['all', 'kr50', 'us100', 'srim', 'moat', 'growth'];
    state.cat = okCat.indexOf(savedCat) >= 0 ? savedCat : 'all';
    Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (x) {
      var on = x.dataset.cat === state.cat;
      x.classList.toggle('on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderList();
    bind();

    var savedSel = lsGet(LS.sel, null);
    if (savedSel) { var c = find(savedSel); if (c) { state.sel = c; renderPicked(); } }
    renderSettings();
    updateCta();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
