/* TradingAgents — 4인 AI 리서치 데스크 (로컬 시안)
   데이터: assets/data.js (valuation.json + stock-lab + 실시간 시세 스냅샷)
   사전 리포트: assets/presets.js */
(function () {
  'use strict';

  var D = window.TA_DATA || { pools: { srim: [], moat: [], growth: [] }, macro: [], universe: {} };
  var PRESETS = window.TA_PRESETS || [];
  var MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];
  var LS = { key: 'ta.key.v1', reports: 'ta.reports.v1', sel: 'ta.sel.v1', cat: 'ta.cat.v1' };

  var ROLES = [
    { id: 'equity', g: 'EQ', name: 'Equity Research', sub: '기업·밸류에이션',
      ask: 'S-RIM 적정주가·PER/PBR·ROE·실적·해자를 근거로 기업 가치를 판단하세요. 적정가 가정(ROE, Ke, w)이 무엇이며 얼마나 민감한지 반드시 밝히세요.' },
    { id: 'macro', g: 'MC', name: 'Macro Strategy', sub: '거시·산업 사이클',
      ask: '금리·환율·정책·산업 사이클 관점에서 이 종목의 수요와 마진에 무엇이 유리하고 불리한지 판단하세요. 제공된 거시 수치만 사용하세요.' },
    { id: 'quant', g: 'QT', name: 'Quant / Technical', sub: '모멘텀·변동성·갭',
      ask: '이동평균·RSI·52주 범위·수익률·거래량·밸류에이션 갭을 숫자로 해석하세요. 추세와 되돌림을 구분하고, 갭이 크다는 사실이 진입 근거가 될 수 있는지 냉정하게 보세요.' },
    { id: 'risk', g: 'RK', name: 'Risk & Bear Case', sub: '반대 논리·리스크',
      ask: '앞선 세 관점의 매수 논리를 깨는 핵심 리스크를 3~5개 제시하고, 각각에 대해 관찰 가능한 조기 경보 지표(수치·이벤트)를 붙이세요.' }
  ];

  var state = { cat: 'srim', sel: null, current: null, busy: false, lastTest: {} };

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
  function bigMoney(c, s) { return s || '—'; }
  function pct(v, digits) {
    if (v == null || !isFinite(Number(v))) return '—';
    var n = Number(v), d = digits == null ? 2 : digits;
    return (n > 0 ? '+' : '') + n.toFixed(d) + '%';
  }
  function chgCls(v) { var n = Number(v); return n > 0 ? 'up' : (n < 0 ? 'down' : 'flat'); }
  function all() { return (D.pools.srim || []).concat(D.pools.moat || [], D.pools.growth || []); }
  function find(key) { return all().filter(function (c) { return c.key === key; })[0] || null; }
  function fairOf(c) {
    if (!c) return null;
    if (c.srim) return { v: c.srim.fair, label: 'S-RIM 적정가', short: 'S-RIM' };
    if (c.ms) return { v: c.ms.fv, label: '모닝스타 공정가치', short: '공정가치' };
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
      var b = el('b', cls || null, val); d.appendChild(b);
      box.appendChild(d);
    }
    cell('코스피', m['코스피'] ? m['코스피'].v : '—', 'up');
    cell('미 10년', m['미 10년'] ? m['미 10년'].v : '—');
    cell('CNN F&G', m['CNN F&G'] ? m['CNN F&G'].v + ' · 공포' : '—', 'down');
  }

  var CAT_NOTE = {
    srim: 'valuation.json의 S-RIM 적정가(ROE 2026E 컨센서스 · Ke 10.52% · w 0.8) 대비 괴리율이 큰 순서입니다. 미국 60종목은 이번 스냅샷에서 모두 적정가 아래(음의 괴리율)여서 후보가 없습니다 — Ke 10.08% 가정이 보수적이기 때문입니다.',
    moat: 'stock-lab의 Moat & Value 6종목입니다. 모닝스타 경제적 해자 등급과 공정가치, PER/PEG를 함께 봅니다.',
    growth: '최근 성장 섹터 대표 종목입니다. 전력기기 3종이 오늘 동반 급등(+13~22%)해 단기 과열 신호가 있습니다.'
  };

  function candMetric(cat, c) {
    if (cat === 'srim') {
      var g = gapOf(c);
      return { text: pct(g, 1), cls: g != null && g >= 0 ? 'soft' : 'warn' };
    }
    if (cat === 'moat') {
      if (c.ms) {
        var d = (c.ms.fv - c.price) / c.price * 100;
        return { text: pct(d, 1), cls: d >= 0 ? 'soft' : 'warn' };
      }
      return { text: '—', cls: 'soft' };
    }
    var r = (c.tech || {}).ret1m;
    return { text: '1M ' + pct(r, 1), cls: r != null && r >= 0 ? 'soft' : 'warn' };
  }

  function candSub(cat, c) {
    var v = c.val || {}, t = c.tech || {};
    if (cat === 'srim') {
      return 'PER ' + (v.per || '—') + ' · PBR ' + (v.pbr || '—') + ' · ROE ' + (c.srim ? c.srim.roe.toFixed(1) + '%' : '—');
    }
    if (cat === 'moat') {
      var grade = c.ms ? c.ms.moat : '—';
      var stars = c.ms ? ' · ' + c.ms.stars + '★' : '';
      return '해자 ' + grade + stars + ' · PER ' + (v.per || '—') + (v.peg ? ' · PEG ' + v.peg : '');
    }
    return (c.theme ? c.theme + ' · ' : '') + 'PER ' + (v.per || '—') + ' · 52주 ' + (t.ret52 != null ? pct(t.ret52, 0) : '—');
  }

  function renderPools() {
    ['srim', 'moat', 'growth'].forEach(function (k) {
      var n = (D.pools[k] || []).length;
      var e = $('cnt-' + k); if (e) e.textContent = n + '종목';
    });
    $('catNote').textContent = CAT_NOTE[state.cat] || '';
    var list = $('candList'); list.innerHTML = '';
    (D.pools[state.cat] || []).forEach(function (c) {
      var li = el('li');
      var b = el('button', 'cand' + (state.sel && state.sel.key === c.key ? ' sel' : ''));
      b.type = 'button';
      b.setAttribute('data-key', c.key);

      var c1 = el('div', 'c1');
      c1.appendChild(el('span', 'tk', c.ticker));
      c1.appendChild(el('span', 'nm', c.name));
      var m = candMetric(state.cat, c);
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
  }

  function updateCta() {
    var small = document.querySelector('#startBtn small');
    if (!small) return;
    var hasKey = !!getKey();
    if (state.sel) {
      small.textContent = '선택: ' + state.sel.name + (hasKey ? ' · 약 20~40초' : ' · Gemini 키 필요');
    } else {
      small.textContent = hasKey ? '후보에서 종목을 고르세요' : 'Gemini API 키가 필요합니다 · 설정에서 입력';
    }
  }

  function renderPicked() {
    var box = $('picked'); var c = state.sel;
    box.innerHTML = '';
    if (!c) { box.classList.add('hidden'); $('startBtn').disabled = true; return; }
    box.classList.remove('hidden');
    box.appendChild(el('div', 'lab', '선택된 종목'));
    var row = el('div', 'row');
    row.appendChild(el('b', null, c.name));
    row.appendChild(el('span', null, c.ticker + ' · ' + (c.market === 'KR' ? 'KRX' : 'US')));
    row.appendChild(el('span', 'num ' + chgCls(c.chg), priceStr(c, c.price) + ' ' + pct(c.chg)));
    box.appendChild(row);

    var f = el('div', 'facts');
    function cell(k, v) { var d = el('div'); d.appendChild(el('span', null, k)); d.appendChild(el('b', 'num', v)); f.appendChild(d); }
    var fa = fairOf(c), g = gapOf(c);
    cell(fa ? fa.short : '적정가', fa ? priceStr(c, fa.v) : '—');
    cell('괴리율', g == null ? '—' : pct(g !== null ? g : 0, 1));
    cell('52주 위치', pos52(c) == null ? '—' : Math.round(pos52(c)) + '%');
    box.appendChild(f);

    if (c.custom) {
      box.appendChild(el('p', 'hint', '내장 재무데이터가 없는 종목입니다. 토론은 가능하지만 수치는 모델의 일반 지식 기반 추정으로 표시됩니다.'));
    }
    $('startBtn').disabled = state.busy;
    updateCta();
  }

  function renderPresets() {
    var ul = $('presetList'); ul.innerHTML = '';
    PRESETS.forEach(function (p) {
      var c = find(p.key);
      var li = el('li');
      var b = el('button', 'preset'); b.type = 'button';
      var p1 = el('div', 'p1');
      p1.appendChild(el('b', null, c ? c.name : p.key));
      p1.appendChild(el('span', 'tag', p.label));
      b.appendChild(p1);
      var fa = c ? fairOf(c) : null;
      b.appendChild(el('p', 'p2', (c ? priceStr(c, c.price) + ' · ' : '') + (fa ? fa.label + ' ' + priceStr(c, fa.v) : '') + ' — ' + p.final.verdict + ' (' + p.final.score + '/5)'));
      b.appendChild(el('p', 'p3', '4인 토론 리포트 · ' + p.agents.length + '개 관점 + 최종 종합'));
      b.addEventListener('click', function () { openPreset(p); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  function renderMacro() {
    var ul = $('macroList'); ul.innerHTML = '';
    (D.macro || []).forEach(function (r) {
      var li = el('li');
      li.innerHTML = '<b>' + esc(r.k) + '</b> ' + esc(r.v) + (r.c ? ' <span style="color:#34E0A1">' + esc(r.c) + '</span>' : '') + ' — ' + esc(r.n);
      ul.appendChild(li);
    });
    $('macroAsOf').textContent = '주식 12/2 종가 · 금리·환율 12/2~3';
  }

  /* ---------------- debate view ---------------- */
  function factsCells(c) {
    var v = c.val || {}, t = c.tech || {}, fa = fairOf(c), g = gapOf(c);
    var cells = [];
    cells.push({ k: '현재가', v: priceStr(c, c.price), tone: chgCls(c.chg) });
    cells.push({ k: fa ? fa.short : '적정가', v: fa ? priceStr(c, fa.v) : '—', tone: '' });
    cells.push({ k: '괴리율', v: g == null ? '—' : pct(g, 1), tone: g != null && g >= 0 ? 'pos' : 'neg' });
    cells.push({ k: 'PER', v: v.per || '—', tone: '' });
    cells.push({ k: 'PBR', v: v.pbr || '—', tone: '' });
    var p = pos52(c);
    cells.push({ k: '52주 위치', v: p == null ? '—' : Math.round(p) + '%', tone: '' });
    return cells;
  }

  function renderDebateHead(rep) {
    $('dbName').textContent = rep.name;
    $('dbName').innerHTML = esc(rep.name) + '<span>' + esc(rep.ticker) + '</span>';
    $('dbMeta').textContent = rep.createdAtText + ' · ' + rep.model;
    var tags = $('dbTags'); tags.innerHTML = '';
    (rep.tags || []).forEach(function (tg) { tags.appendChild(el('span', null, tg)); });
    var box = $('dbFacts'); box.innerHTML = '';
    (rep.facts || []).forEach(function (f) {
      var d = el('div');
      d.appendChild(el('span', null, f.k));
      d.appendChild(el('b', 'num ' + (f.tone || ''), f.v));
      box.appendChild(d);
    });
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
    var body = el('div', 'abody');
    art.appendChild(body);
    return art;
  }

  function renderAgents(rep, status) {
    var box = $('agentList'); box.innerHTML = '';
    rep.agents.forEach(function (a, i) {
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
  var DISCLAIMER = '본 리포트는 공부·리서치 참고용이며 투자 권유나 매수·매도 추천이 아닙니다. 수치는 2026-12-03 15:30 KST / 2026-12-02 16:00 ET 기준이며, S-RIM은 valuation.json(2026-12-03 06:02 생성)의 ROE·Ke·w 가정에 기댑니다. 가정이 바뀌면 결론도 바뀝니다.';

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
          if (!out) {
            var e2 = new Error('빈 응답'); e2.status = 200; throw e2;
          }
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
      if (i >= MODELS.length) {
        var e = new Error('ALL_FAILED'); e.tried = tried; return Promise.reject(e);
      }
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
    var v = c.val || {}, t = c.tech || {}, L = [];
    L.push('종목: ' + c.name + ' (' + c.ticker + ', ' + (c.market === 'KR' ? '한국' : '미국') + ')');
    if (c.price) L.push('현재가: ' + priceStr(c, c.price) + ' (' + pct(c.chg) + ')');
    if (v.per) L.push('PER: ' + v.per + (v.cnsPer ? ' / 추정 ' + v.cnsPer : '') + (v.pbr ? ' · PBR ' + v.pbr : ''));
    if (v.eps) L.push('EPS: ' + v.eps + (v.cnsEps ? ' / 추정 ' + v.cnsEps : ''));
    if (v.mcap) L.push('시총: ' + v.mcap);
    if (v.foreign) L.push('외인소진율: ' + v.foreign);
    if (v.roe) L.push('ROE: ' + v.roe);
    if (t.hi52 && t.lo52) L.push('52주 범위: ' + num(t.lo52) + ' ~ ' + num(t.hi52));
    if (t.ma50) L.push('MA50: ' + num(Math.round(t.ma50)) + ' · MA200: ' + num(Math.round(t.ma200 || 0)));
    if (t.rsi != null) L.push('RSI(14): ' + t.rsi);
    if (t.ret1m != null) L.push('수익률: 1개월 ' + pct(t.ret1m, 1) + ' · 3개월 ' + pct(t.ret3m, 1) + ' · 52주 ' + pct(t.ret52, 0));
    if (t.volToday && t.volAvg20) L.push('거래량: 당일 ' + num(t.volToday) + '주 / 20일 평균 ' + num(t.volAvg20) + '주 (' + (t.volToday / t.volAvg20).toFixed(2) + '배)');
    if (c.srim) {
      L.push('S-RIM: 적정주가 ' + priceStr(c, c.srim.fair) + ' (괴리율 ' + pct(gapOf(c), 1) + ') · 가정 ROE ' + c.srim.roe + '%, Ke ' + c.srim.ke + '%, w ' + c.srim.w + ' · 자본 기준 ' + c.srim.eqAsOf);
    }
    if (c.ms) {
      L.push('모닝스타: 공정가치 ' + priceStr(c, c.ms.fv) + ' (괴리율 ' + pct((c.ms.fv - c.price) / c.price * 100, 1) + ') · ' + c.ms.stars + '★ · 해자 ' + c.ms.moat + ' · 불확실성 ' + c.ms.unc + ' · ' + c.ms.date);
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

  function makeReport(c) {
    var tags = [];
    if (c.theme) tags.push(c.theme);
    if (c.srim) tags.push('S-RIM +' + pct(gapOf(c), 1));
    if (c.ms) tags.push('해자 ' + c.ms.moat);
    tags.push(c.market === 'KR' ? 'KRX' : 'US');
    return {
      id: 'rep-' + c.key + '-' + Date.now(),
      key: c.key, name: c.name, ticker: c.ticker, market: c.market, cur: c.cur,
      price: c.price, chg: c.chg, cat: c.cat,
      createdAt: new Date().toISOString(), createdAtText: nowText(),
      model: '모델 선택 중', tags: tags, facts: factsCells(c),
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
    rep.name = c ? c.name : p.key;
    rep.ticker = c ? c.ticker : p.key;
    rep.market = c ? c.market : 'KR';
    rep.cur = c ? c.cur : 'KRW';
    rep.price = c ? c.price : null;
    rep.chg = c ? c.chg : null;
    rep.createdAtText = nowText() + ' 열람 · 기준 12/3 15:30';
    rep.tags = [];
    if (c && c.theme) rep.tags.push(c.theme);
    if (c && c.srim) rep.tags.push('S-RIM +' + pct(gapOf(c), 1));
    if (c && c.ms) rep.tags.push('해자 ' + c.ms.moat);
    rep.tags.push(p.preset ? '사전 리포트' : '');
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
    L.push('- 기준: 2026-12-03 15:30 KST(한국) / 2026-12-02 16:00 ET(미국)');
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
    [['S-RIM 적정가', 'valuation-lab/data/valuation.json · ' + D.asOf.srim],
     ['해자·공정가치', 'stock-lab Moat & Value · 2026-12-03 갱신'],
     ['시세', '네이버 금융(한국 ' + D.asOf.kr + ') · Yahoo Finance(미국 ' + D.asOf.us + ')'],
     ['거시 지표', 'stock-lab 매크로 테이블 · 12/2~3']
    ].forEach(function (r) {
      var li = el('li'); li.innerHTML = '<b>' + esc(r[0]) + '</b> — ' + esc(r[1]); src.appendChild(li);
    });
  }

  /* ---------------- custom stock ---------------- */
  function resolveQuery(q) {
    var raw = String(q || '').trim();
    if (!raw) return null;
    var t = raw.replace(/\s+/g, '');
    var lower = t.toLowerCase();
    var u = D.universe || {};
    if (u[lower]) { var f = find(u[lower]); if (f) return f; }
    var exact = all().filter(function (c) { return c.ticker.toLowerCase() === lower || c.name.replace(/\s/g, '').toLowerCase() === lower; })[0];
    if (exact) return exact;
    var partial = all().filter(function (c) {
      return c.name.replace(/\s/g, '').toLowerCase().indexOf(lower) >= 0 || c.ticker.toLowerCase().indexOf(lower) === 0;
    })[0];
    if (partial) return partial;
    for (var k in u) { if (k.indexOf(lower) >= 0) { var f2 = find(u[k]); if (f2) return f2; } }
    // 내장 후보에 없는 종목 — 그대로 분석 대상으로
    var code = raw.toUpperCase();
    var isKR = /^\d{6}$/.test(code);
    return {
      key: code, market: isKR ? 'KR' : 'US', ticker: code, name: code, cur: isKR ? 'KRW' : 'USD',
      price: null, chg: null, cat: 'custom', custom: true, val: {}, tech: {},
      brief: '내장 데이터 없음 — 모델의 일반 지식으로만 토론합니다.'
    };
  }

  /* ---------------- wiring ---------------- */
  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (b) {
      b.addEventListener('click', function () {
        state.cat = b.dataset.cat;
        Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (x) {
          var on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderPools();
      });
    });

    $('directBtn').addEventListener('click', function () {
      var q = $('directInput').value;
      var c = resolveQuery(q);
      if (!c) { toast('티커나 기업명을 입력해 주세요'); return; }
      state.sel = c;
      if (['srim', 'moat', 'growth'].indexOf(c.cat) >= 0) {
        state.cat = c.cat;
        Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (x) {
          var on = x.dataset.cat === c.cat; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      }
      renderPools(); renderPicked();
      $('directInput').value = '';
      toast(c.name + ' 선택');
      $('picked').scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    $('directInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('directBtn').click(); });

    $('candList').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.cand') : null;
      if (!b) return;
      var c = find(b.dataset.key);
      if (!c) return;
      state.sel = c;
      renderPools(); renderPicked();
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
      }).catch(function (e) {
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
    renderPools();
    renderPresets();
    renderMacro();
    renderShelf();
    bind();

    var savedCat = lsGet(LS.cat, 'srim');
    if (['srim', 'moat', 'growth'].indexOf(savedCat) >= 0) {
      state.cat = savedCat;
      Array.prototype.forEach.call(document.querySelectorAll('.cat'), function (x) {
        var on = x.dataset.cat === savedCat; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderPools();
    }
    var savedSel = lsGet(LS.sel, null);
    if (savedSel) { var c = find(savedSel); if (c) { state.sel = c; renderPools(); renderPicked(); } }
    renderSettings();
    updateCta();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
