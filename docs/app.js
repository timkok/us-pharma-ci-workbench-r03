/* Pharma CI Workbench – static SPA (works from file://). Hash routes: #/ #/explore?… #/event/ID?back=… #/runs #/sources */
(function () {
  'use strict';
  var D = window.PCI_DATA, P = window.PCI, L = P.LABELS;
  var CTX = P.context(D.meta.cutoff);
  var EV = D.events, BY = P.byId(EV), SRC = {};
  D.sources.forEach(function (s) { SRC[s.source_id] = s; });
  var main = document.getElementById('main');

  var CART_KEY = 'pci_brief_cart_r02';
  function cartIds() { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; } }
  function saveCart(a) { try { localStorage.setItem(CART_KEY, JSON.stringify(a)); } catch (e) {} updateCartBadge(); }
  function inCart(id) { return cartIds().indexOf(id) >= 0; }
  function addCart(id) { var a = cartIds(); if (a.indexOf(id) < 0) { a.push(id); saveCart(a); } }
  function rmCart(id) { saveCart(cartIds().filter(function (x) { return x !== id; })); }
  function updateCartBadge() {
    var n = cartIds().length, el = document.getElementById('brief-count');
    if (el) { el.textContent = n ? String(n) : ''; el.style.display = n ? 'inline-block' : 'none'; }
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function badge(cls, txt, title) { return '<span class="badge ' + cls + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(txt) + '</span>'; }
  function evBadges(e) {
    return badge('b-' + e.evidence_level, L.evidence[e.evidence_level] || e.evidence_level) + badge('b-' + e.policy_status, L.status[e.policy_status] || e.policy_status) +
      (e.event_date_precision !== 'day' ? badge('b-prec', '月份/年度精度') : '') + badge('', e.agency) + (e.channels || []).slice(0, 3).map(function (c) { return badge('', c); }).join('');
  }
  function curHash() { return location.hash || '#/'; }
  function evLink(e, text) { return '<a href="#/event/' + encodeURIComponent(e.event_id) + '?back=' + encodeURIComponent(curHash()) + '">' + esc(text || e.title) + '</a>'; }
  function parseHash() {
    var h = (location.hash || '#/').slice(1), qi = h.indexOf('?');
    var path = qi < 0 ? h : h.slice(0, qi), q = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    return { path: path || '/', q: q };
  }
  function toQuery(o) { return Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); }

  /* ---------- status strip ---------- */
  function strip() {
    var s = D.status, el = document.getElementById('status-strip');
    var lr = s.last_run, ok = s.last_full_success, cov = s.last_full_coverage;
    el.innerHTML = '<span>实际发布 <b>' + esc(D.meta.published_at_label || '—') + '</b></span>' +
      '<span>资料截止 <b>' + esc(D.meta.cutoff_label) + '</b></span>' +
      '<span>最近完整核查 <b>' + esc(D.meta.last_full_check_label || (ok ? P.etDateTime(ok.at) : '无')) + '</b></span>' +
      '<span>仍有缺口 <b>' + esc((D.meta.gap_ranges || '见“来源与缺口”').split('；')[0]) + '…</b></span>' +
      '<span>最近运行 <b>' + (lr ? esc(P.etDateTime(lr.at)) + '（' + esc(lr.status === 'success' ? '成功' : lr.status === 'partial' ? '部分失败' : '失败') + '）' : '—') + '</b></span>' +
      '<span><a href="#/runs">运行详情</a></span>';
  }

  /* ---------- home ---------- */
  function home() {
    var today = P.todayItems(EV, CTX.today), win = P.classifyWindow(EV, CTX.windowStart, CTX.windowEnd);
    var up = P.upcoming(EV, CTX.today, 90), pri = P.priorities(EV, CTX, 3), unc = P.uncertainties(EV, 3);
    var cov = D.coverage || { checked: [] };
    var diff = D.snapshot_diff || { added: [], updated: [], removed: [], unchanged_masters: 0 };
    var sp = D.spotlight || {};
    var lead = BY[sp.event_id] || BY['EVT-20261201-UHC-SDUB-DEC2026'] || (pri[0] && pri[0].event);
    var h = '<h1 tabindex="-1">药策晨报</h1>';
    h += '<p class="muted small">当前展示的是 <b>' + esc(D.meta.cutoff_label || CTX.today) + '</b> 的资料，不是尚未启用的次日 07:00 云端晨报。今天（事件日）= ' + CTX.today + '；近 7 天 = ' + CTX.windowStart + ' 至 ' + CTX.windowEnd + '。</p>';
    h += '<p class="small">最近公开发布 <b>' + esc(D.meta.published_at_label || '—') + '</b> · 资料截止 <b>' + esc(D.meta.cutoff_label) + '</b> · 最近完整核查截止 <b>' + esc(D.meta.last_full_check_label || '—') + '</b> · <a href="#/runs">已更新（查看运行记录）</a></p>';
    h += '<div class="times" role="group" aria-label="发布时间与核查范围">';
    h += '<div class="card"><h3>最近公开发布</h3><p>' + esc(D.meta.published_at_label || '—') + '</p></div>';
    h += '<div class="card"><h3>资料截止</h3><p>' + esc(D.meta.cutoff_label) + '</p></div>';
    h += '<div class="card"><h3>最近完整核查截止</h3><p>' + esc(D.meta.last_full_check_label || '—') + '</p></div>';
    h += '<div class="card"><h3>本轮缺口</h3><p class="small">' + esc(D.meta.gap_ranges || '见来源与缺口') + '</p></div></div>';
    // Q1
    h += '<section class="card" style="margin-bottom:14px" aria-labelledby="h-q1"><h2 id="h-q1">1. 今天先看什么？</h2>';
    if (lead) {
      h += '<p class="leadq"><b>' + evLink(lead) + '</b></p>';
      h += '<p>' + esc(lead.delta || lead.summary || '') + '</p>';
      h += '<p>为什么今天看：这是相对上次晨报（R02，12/1 11:30 ET）新纳入的已核实商业计划变更；公告日为今天，步进与首选规则 2027-01-01 生效（距今约 31 天），IFP Site of Care 2027-03-01 扩展。</p>';
      if (sp.verify_url) h += '<p><a class="btn" id="verify-original" href="' + esc(sp.verify_url) + '" target="_blank" rel="noopener noreferrer">' + esc(sp.verify_label || '核对原文') + '</a> ' + (sp.prior_url ? '<a class="btn sec" href="' + esc(sp.prior_url) + '" target="_blank" rel="noopener noreferrer">' + esc(sp.prior_label || '旧版对照') + '</a>' : '<span class="muted small">' + esc(sp.prior_label || '') + '</span>') + '</p>';
    } else h += '<div class="zero">今天没有可置顶的已核实变化。</div>';
    h += '</section>';
    // Q2
    function earliestPublicBeforePrior(e) {
      var prior = (D.coverage && D.coverage.prior_cutoff) || '2026-12-01T11:30:00-05:00';
      return (e && e.dates || []).some(function (d) {
        if (d.kind !== 'earliest_public' || !d.date) return false;
        var t = d.time || '00:00:00';
        if (t.length === 8) t = t;
        else if (t.length === 5) t = t + ':00';
        // dates are America/New_York civil times
        var iso = d.date + 'T' + t + '-05:00';
        return iso < prior;
      });
    }
    var backfills = (diff.added || []).filter(function (a) { return earliestPublicBeforePrior(BY[a.event_id]); });
    var freshNew = (diff.added || []).filter(function (a) { return !earliestPublicBeforePrior(BY[a.event_id]); });
    h += '<section class="card" style="margin-bottom:14px" aria-labelledby="h-q2"><h2 id="h-q2">2. 自上次晨报后，究竟多知道了什么？<span class="n">相对 ' + esc(diff.previous_label || 'R02 11:30') + '：新事件 ' + freshNew.length + ' · 旧事补录 ' + backfills.length + ' · 实质修订 ' + (diff.updated||[]).length + ' · 删除 ' + (diff.removed||[]).length + '</span></h2>';
    h += '<p>新事件（最早可证明公开时间不早于上次截止）' + freshNew.length + '；已有事件的实质修订 ' + (diff.updated||[]).length + '；旧事补录（最早可证明公开时间早于上次截止、本次才收录）' + backfills.length + '；重复报道 0；待核实线索见缺口（Leqvio 等 Revised 标准全文、MA Part B 药品清单）。</p>';
    if ((diff.added||[]).length) h += '<ul class="items">' + (diff.added||[]).map(function (a) { var e = BY[a.event_id]; var bf = backfills.some(function (b) { return b.event_id === a.event_id; }); return '<li><span class="cat cat-new">' + (bf ? '旧事补录' : '新增') + '</span> ' + (e ? evLink(e) : esc(a.title)) + '<div class="why">事件日 ' + esc(a.event_date || '') + '</div></li>'; }).join('') + '</ul>';
    if (sp.secondary_verify_url) h += '<p class="small">同时复核了上次已收录的 DEA 终规（判断不变）：<a href="' + esc(sp.secondary_verify_url) + '" target="_blank" rel="noopener noreferrer">' + esc(sp.secondary_verify_label || '核对原文') + '</a> · <a href="' + esc(sp.secondary_prior_url || '#') + '" target="_blank" rel="noopener noreferrer">' + esc(sp.secondary_prior_label || '旧版对照') + '</a></p>';
    h += '</section>';
    // then the original four cards still follow
    h += '<div class="grid">';
    // 1 today
    h += '<section class="card" aria-labelledby="h-today"><h2 id="h-today">① 今日事件日清单（补充）<span class="n">' + today.length + ' 条今日新发展</span></h2>';
    if (!today.length) {
      h += '<div class="zero" id="today-zero"><b>今天（' + CTX.today + '，ET 资料截止见页顶）没有经过核实的新发展。</b><br><span class="small">“今天”只按政策/事件本身的发生日期判断；补录、重抓或重新部署不会让旧事件变成今天的新闻。实际检查范围：</span><ul class="small">' +
        cov.checked.map(function (c) { return '<li>' + esc(c.source) + '｜' + esc(c.range) + '｜' + esc(c.status) + '</li>'; }).join('') + '</ul></div>';
    } else {
      h += '<ul class="items">' + today.map(function (t) { return '<li>' + (t.kind === 'update' ? '<span class="cat cat-update">实质更新</span> ' : '<span class="cat cat-new">新进展</span> ') + evLink(t.master) + '<div class="why">原事件日 ' + esc(P.fmtDate(t.master.event_date, t.master.event_date_precision)) + (t.changeDate ? '｜变化日 ' + t.changeDate : '') + '</div></li>'; }).join('') + '</ul>';
    }
    h += '<h3>所以今天先读这 3 件（按优先级）</h3><ol class="items" style="padding-left:18px">' + pri.map(function (p) { return '<li>' + evLink(p.event) + '<div class="why">分数 ' + p.score + '：' + esc(p.why.join('；')) + '</div></li>'; }).join('') + '</ol></section>';
    // 2 last 7 days
    var groups = { new: [], update: [], duplicate: [], unverified: [] };
    win.forEach(function (w) { groups[w.category].push(w); });
    h += '<section class="card" aria-labelledby="h-7d"><h2 id="h-7d">③ 过去 7 天还有哪些变化<span class="n">' + win.length + ' 个主事件（同一事件的多篇报道只算 1 次）</span></h2>';
    ['new', 'update', 'unverified', 'duplicate'].forEach(function (k) {
      h += '<h3 class="cat cat-' + k + '">' + L.category[k] + '（' + groups[k].length + '）</h3>';
      if (!groups[k].length) { h += '<p class="muted small">无' + (k === 'unverified' ? '：窗口内的线索都已有官方/公司原文核实，未核实的只记入“来源与缺口”。' : '') + '</p>'; return; }
      h += '<ul class="items">' + groups[k].map(function (w) {
        return '<li>' + evLink(w.master) + '<div class="why">' + esc(w.reason) + (w.reportCount ? '｜窗口内另有 ' + w.reportCount + ' 篇重复报道（已并入，不另计）' : '') + (w.updates.length && w.updates[0].change_affects_judgment === false ? '｜程序性更新，商业判断不变' : '') + '</div></li>';
      }).join('') + '</ul>';
    });
    h += '<p class="small"><a href="#/explore?category=new">在筛选页查看近 7 天新进展 →</a></p></section>';
    // 3 upcoming
    h += '<section class="card" aria-labelledby="h-up"><h2 id="h-up">3. 接下来要准备什么？<span class="n">' + CTX.today + ' 至 ' + CTX.horizonEnd + '（90 天）</span></h2>';
    h += up.todayEffective.length ? '<div class="zero"><b>今日生效：</b>' + up.todayEffective.map(function (r) { return evLink(r.event); }).join('、') + '</div>'
      : '<div class="zero small" id="today-effective"><b>今日生效：0 项。</b>已检查的事件中没有在 ' + CTX.today + ' 生效的。</div>';
    h += '<div class="tablewrap"><table><caption class="sr">未来 90 天关键日期</caption><thead><tr><th scope="col">日期</th><th scope="col">类型</th><th scope="col">事件</th><th scope="col">状态</th><th scope="col">剩余</th></tr></thead><tbody>' +
      up.rows.map(function (r) { return '<tr><td>' + r.date.date + '</td><td>' + esc(L.dateKind[r.date.kind] || r.date.kind) + '</td><td>' + evLink(r.event, r.event.title.slice(0, 46) + (r.event.title.length > 46 ? '…' : '')) + '<div class="why">' + esc(r.date.label || '') + '</div></td><td>' + esc(r.statusLabel) + '</td><td>' + r.daysLeft + ' 天</td></tr>'; }).join('') + '</tbody></table></div>';
    if (up.coarse.length) h += '<p class="small muted">只有月份/年度精度的日期（不参与按天排序）：' + up.coarse.map(function (r) { return esc((L.dateKind[r.date.kind] || r.date.kind) + ' ' + P.fmtDate(r.date.date, r.date.precision)) + '（' + evLink(r.event, r.event.event_id) + '）'; }).join('；') + '</p>';
    h += '<p class="small muted">注意区分：公告日 ≠ 生效日 ≠ 价格/支付适用期 ≠ 合同年度（如 CY2028 规则 11/20 公布，评论截止 2027-01-19，但适用于 CY2028 合同年度）。</p></section>';
    // 4 uncertainty
    var u0 = unc[0];
    h += '<section class="card u" aria-labelledby="h-unc"><h2 id="h-unc">4. 哪件事还不能下结论？</h2>';
    if (u0) {
      var uu = u0.event.uncertainty;
      h += '<p>' + evLink(u0.event) + '</p><dl><dt>已知事实</dt><dd>' + esc(uu.known) + '</dd><dt>缺什么证据</dt><dd>' + esc(uu.missing) + '</dd><dt>影响哪些决策</dt><dd>' + esc(uu.decisions) + '</dd><dt>下一步查</dt><dd><b>' + esc(uu.next_check) + '</b></dd></dl>';
      h += '<h3>其后</h3><ul class="items">' + unc.slice(1).map(function (x) { return '<li>' + evLink(x.event) + '<div class="why">缺：' + esc(x.event.uncertainty.missing) + '</div></li>'; }).join('') + '</ul>';
    }
    h += '</section></div>';
    return h;
  }

  /* ---------- explore ---------- */
  var FACET_LABEL = { category: '变化类别', topic: '主题', stakeholder: '利益相关方', evidence: '证据强度', status: '政策状态', channel: '渠道/支付方', company: '公司', product: '产品' };
  function valLabel(f, v) { return f === 'category' ? L.category[v] : f === 'topic' ? (L.topic[v] || v) : f === 'evidence' ? L.evidence[v] : f === 'status' ? (L.status[v] || v) : v; }
  function active0(q) { return ['q', 'from', 'to'].concat(P.FACETS).filter(function (k) { return q[k]; }).length; }
  function explore(q) {
    var crit = { q: q.q || '', sort: q.sort || 'priority', from: q.from || '', to: q.to || '' };
    P.FACETS.forEach(function (f) { crit[f] = q[f] || ''; });
    var r = P.filter(EV, crit, CTX);
    var allVals = {}; P.FACETS.forEach(function (f) { allVals[f] = {}; });
    P.masters(EV).forEach(function (e) { P.FACETS.forEach(function (f) { (f === 'category' ? [P.categoryOf(e, Object.assign({ _all: EV }, CTX))] : f === 'topic' ? e.topics : f === 'stakeholder' ? e.stakeholders : f === 'evidence' ? [e.evidence_level] : f === 'status' ? [e.policy_status] : f === 'channel' ? e.channels : f === 'company' ? e.companies : e.products || []).forEach(function (v) { allVals[f][v] = 1; }); }); });
    var h = '<h1 tabindex="-1">筛选全部事件</h1><div class="layout"><details class="fwrap"' + (window.innerWidth > 860 || window.__pciFiltersOpen ? ' open' : '') + '><summary>筛选条件（' + (active0(q) ? '已设 ' + active0(q) + ' 项，' : '') + '点击展开/收起）</summary><section class="card filters" aria-labelledby="h-f"><h2 id="h-f">组合筛选</h2>';
    h += '<label for="f-q">关键词（标题、摘要、产品、公司、证据句）</label><input id="f-q" type="search" value="' + esc(crit.q) + '" placeholder="如 Eliquis、340B、PDL">';
    P.FACETS.forEach(function (f) {
      var opts = Object.keys(allVals[f]).sort(function (a, b) { return String(valLabel(f, a)).localeCompare(String(valLabel(f, b)), 'zh'); });
      h += '<label for="f-' + f + '">' + FACET_LABEL[f] + '</label><select id="f-' + f + '" data-f="' + f + '"><option value="">全部</option>' +
        opts.map(function (v) { var c = r.counts[f][v] || 0; return '<option value="' + esc(v) + '"' + (crit[f] === v ? ' selected' : '') + '>' + esc(valLabel(f, v)) + '（' + c + '）</option>'; }).join('') + '</select>';
    });
    h += '<div class="row2"><div><label for="f-from">事件日 从</label><input id="f-from" type="date" value="' + esc(crit.from) + '"></div><div><label for="f-to">到</label><input id="f-to" type="date" value="' + esc(crit.to) + '"></div></div>';
    h += '<label for="f-sort">排序</label><select id="f-sort">' + Object.keys(P.SORTS).map(function (k) { return '<option value="' + k + '"' + (crit.sort === k ? ' selected' : '') + '>' + esc(P.SORTS[k].label) + '</option>'; }).join('') + '</select>';
    h += '<p style="margin-top:12px"><button type="button" id="f-clear" class="sec">清除全部条件</button></p></section></details>';
    // results
    var active = [];
    if (crit.q) active.push(['q', '关键词：' + crit.q]);
    P.FACETS.forEach(function (f) { if (crit[f]) active.push([f, FACET_LABEL[f] + '：' + valLabel(f, crit[f])]); });
    if (crit.from) active.push(['from', '从 ' + crit.from]); if (crit.to) active.push(['to', '到 ' + crit.to]);
    h += '<section aria-labelledby="h-r"><h2 id="h-r"><span id="match-count" aria-live="polite">匹配 ' + r.results.length + ' / ' + r.total + ' 个主事件</span></h2>';
    h += '<div class="small muted">当前条件：' + (active.length ? '' : '无（显示全部）') + '</div><div class="chips">' + active.map(function (a) { return '<span class="chip">' + esc(a[1]) + '<button type="button" data-rm="' + a[0] + '" aria-label="移除条件 ' + esc(a[1]) + '">×</button></span>'; }).join('') + '</div>';
    h += '<p class="small muted" id="sort-reason">排序依据：' + esc(r.sortLabel) + '。重复报道和程序性更新已并入主事件，不单独出现。</p>';
    if (!r.results.length) h += '<div class="zero" id="zero-results"><b>没有符合全部条件的事件。</b>可以移除某个条件，或<button type="button" class="sec" id="f-clear2">清除全部条件</button>。注意：本轮只覆盖 6 个州的 Medicaid，没有覆盖 Commercial/PBM 公告（见“来源与缺口”）。</div>';
    h += r.results.map(function (e) {
      var cat = P.categoryOf(e, Object.assign({ _all: EV }, CTX)), mem = P.members(EV, e.event_id);
      return '<article class="result"><div><span class="cat cat-' + cat + ' small">' + L.category[cat] + '</span> <span class="small muted">' + esc(P.fmtDate(e.event_date, e.event_date_precision)) + '</span></div>' +
        '<a class="t" href="#/event/' + encodeURIComponent(e.event_id) + '?back=' + encodeURIComponent(curHash()) + '">' + esc(e.title) + '</a><div>' + evBadges(e) + '</div><div class="small">' + esc(e.summary.slice(0, 160)) + (e.summary.length > 160 ? '…' : '') + '</div>' +
        '<div class="why">影响 ' + e.impact + '/5 · 紧迫 ' + e.urgency + '/5 · 优先级 ' + P.score(e) + (mem.length ? ' · 关联记录 ' + mem.length + ' 条' : '') + '</div></article>';
    }).join('');
    h += '</section></div>';
    return { html: h, crit: crit };
  }
  function bindExplore(crit) {
    var dt = document.querySelector('details.fwrap'); dt.addEventListener('toggle', function () { window.__pciFiltersOpen = dt.open; });
    function go(patch) { var o = Object.assign({}, crit, patch); if (o.sort === 'priority') o.sort = ''; location.hash = '#/explore' + (toQuery(o) ? '?' + toQuery(o) : ''); }
    var q = document.getElementById('f-q'), t;
    q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { go({ q: q.value.trim() }); }, 300); });
    q.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { clearTimeout(t); go({ q: q.value.trim() }); } });
    P.FACETS.forEach(function (f) { document.getElementById('f-' + f).addEventListener('change', function (ev) { var p = {}; p[f] = ev.target.value; go(p); }); });
    ['from', 'to', 'sort'].forEach(function (k) { document.getElementById('f-' + k).addEventListener('change', function (ev) { var p = {}; p[k] = ev.target.value; go(p); }); });
    function clear() { location.hash = '#/explore'; }
    document.getElementById('f-clear').addEventListener('click', clear);
    var c2 = document.getElementById('f-clear2'); if (c2) c2.addEventListener('click', clear);
    Array.prototype.forEach.call(document.querySelectorAll('[data-rm]'), function (b) { b.addEventListener('click', function () { var p = {}; p[b.getAttribute('data-rm')] = ''; go(p); }); });
  }

  /* ---------- detail ---------- */
  function detail(id, q) {
    var e = BY[id];
    if (!e) return '<h1 tabindex="-1">未找到事件 ' + esc(id) + '</h1><p><a href="#/">返回首页</a></p>';
    if (e.record_kind !== 'master') { var m = BY[e.master_event_id]; return '<h1 tabindex="-1">' + esc(e.title) + '</h1><p>这是一条' + (e.record_kind === 'update' ? '实质更新' : '重复报道') + '记录，已并入主事件：' + evLink(m) + '</p>'; }
    var back = q.back || '#/';
    var mem = P.members(EV, e.event_id), revs = D.revisions.filter(function (r) { return r.event_id === e.event_id || mem.some(function (x) { return x.event_id === r.event_id; }); });
    var cat = P.categoryOf(e, Object.assign({ _all: EV }, CTX));
    var h = '<p><a class="btn sec" id="back-link" href="' + esc(back) + '">← 返回' + (back.indexOf('#/explore') === 0 ? '筛选结果（保留条件）' : back.indexOf('#/brief') === 0 ? '我的简报' : '上一页') + '</a></p>';
    h += '<h1 tabindex="-1" id="detail-title">' + esc(e.title) + '</h1><p class="muted small">' + esc(e.title_en || '') + '｜' + esc(e.event_id) + '｜近 7 天类别：<span class="cat cat-' + cat + '">' + L.category[cat] + '</span></p><p><button type="button" id="add-brief" class="' + (inCart(e.event_id) ? 'sec' : '') + '">' + (inCart(e.event_id) ? '已加入简报' : '加入简报') + '</button><span id="added-flag" aria-live="polite"></span></p><div>' + evBadges(e) + '</div>';
    var vclaim = (e.claims || []).find(function (c) { return c.locator && /https?:\/\//.test(c.locator); });
    var vurl = vclaim && (vclaim.locator.match(/https?:\/\/\S+/) || [])[0];
    if (vurl) h += '<p><a class="btn" href="' + esc(vurl) + '" target="_blank" rel="noopener noreferrer">核对原文（打开证明本条变化的那一页/条款/数据行）</a></p>';
    var dateOrder = ['announcement','earliest_public','event','effective','first_ingest','fr_publication','public_inspection','comment_close'];
    var ds = (e.dates || []).slice().sort(function (a,b) { return dateOrder.indexOf(a.kind) - dateOrder.indexOf(b.kind); });
    if (ds.length) h += '<p class="small"><b>日期（分别记录）</b>：' + ds.map(function (d) { return esc((L.dateKind[d.kind] || d.kind) + ' ' + P.fmtDate(d.date, d.precision) + (d.time ? ' ' + d.time : '')) + (d.label ? '（' + esc(d.label) + '）' : ''); }).join('； ') + '</p>';

    h += '<div class="grid" style="margin-top:12px"><section class="card"><h2>分析链</h2><ol class="chain">' +
      '<li><b>原始事实</b>' + esc(e.summary) + '</li><li><b>此前状态</b>' + esc(e.prior_state) + '</li><li><b>本次差异</b>' + esc(e.delta) + '</li>' +
      '<li><b>影响对象与机制</b>对象：' + esc((e.stakeholders || []).join('；')) + '<br>渠道：' + esc((e.channels || []).join('、')) + '｜福利：' + esc((e.benefit || []).join('、')) + '<br>' + esc(e.mechanism) + '</li>' +
      '<li><b>商业含义（推断）</b>' + esc(e.implication) + '</li><li><b>下一步核查</b>' + esc(e.uncertainty.next_check) + '</li></ol>' +
      '<div class="misread" id="misread"><b>最容易误读：</b>' + esc(e.misread_risk) + '</div></section>';
    h += '<section class="card"><h2>关键日期（精度原样保留）</h2><div class="tablewrap"><table><thead><tr><th scope="col">类型</th><th scope="col">日期</th><th scope="col">精度/状态</th><th scope="col">说明</th></tr></thead><tbody>' +
      (e.dates || []).map(function (d) { return '<tr><td>' + esc(L.dateKind[d.kind] || d.kind) + '</td><td>' + esc(d.date) + (d.time ? ' ' + esc(d.time) : '') + '</td><td>' + esc(d.precision === 'day' ? '日' : d.precision === 'month' ? '月份' : '年度') + (d.tentative ? '｜拟议/预计' : '') + '</td><td>' + esc(d.label || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<h3>不确定性</h3><div class="u"><dl><dt>已知</dt><dd>' + esc(e.uncertainty.known) + '</dd><dt>缺失证据</dt><dd>' + esc(e.uncertainty.missing) + '</dd><dt>影响决策</dt><dd>' + esc(e.uncertainty.decisions) + '</dd><dt>下一步查</dt><dd>' + esc(e.uncertainty.next_check) + '</dd></dl></div></section></div>';
    h += '<section class="card" style="margin-top:14px"><h2>证据句与原文定位</h2><div class="tablewrap"><table id="claims"><thead><tr><th scope="col">类型</th><th scope="col">内容</th><th scope="col">来源与定位</th></tr></thead><tbody>' +
      (e.claims || []).map(function (c) {
        var lab = c.claim_type === 'fact' ? '事实' : c.claim_type === 'inference' ? '推断' : '待解问题';
        return '<tr><td class="ct-' + c.claim_type + '">' + lab + '</td><td>' + esc(c.text) + '</td><td>' + c.source_ids.map(function (sid) { var s = SRC[sid]; return s ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.publisher) + '｜' + esc(s.title.slice(0, 60)) + '</a>' : esc(sid); }).join('<br>') + '<div class="why">定位：' + esc(c.locator || '—') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
    h += '<h3>全部来源</h3><ul class="items">' + (e.source_ids || []).map(function (sid) { var s = SRC[sid]; if (!s) return ''; return '<li>' + badge(s.tier === 'official' ? 'b-A' : s.tier === 'company' ? 'b-B' : 'b-C', s.tier === 'official' ? '官方' : s.tier === 'company' ? '公司' : '媒体线索') + '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + '</a><div class="why">' + esc(s.publisher) + '｜发布 ' + esc(P.fmtDate(s.published_date, s.published_precision)) + (s.published_time ? ' ' + esc(s.published_time) : '') + '｜' + esc(s.locator_hint || '') + (s.note ? '｜' + esc(s.note) : '') + '</div></li>'; }).join('') + '</ul></section>';
    h += '<div class="grid" style="margin-top:14px"><section class="card"><h2>主事件去重与关联记录</h2>' + (mem.length ? '<ul class="items">' + mem.map(function (x) {
      var srcs = (x.source_ids || []).map(function (sid) { var s = SRC[sid]; return s ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.publisher) + '</a>' : esc(sid); }).join('、');
      return '<li><span class="cat cat-' + (x.record_kind === 'update' ? 'update' : 'duplicate') + '">' + (x.record_kind === 'update' ? '实质更新' : '重复报道') + '</span> ' + esc(x.title) + '<div class="why">' + esc(x.event_id) + '｜' + (x.change_date ? '变化日 ' + x.change_date : '报道日 ' + esc(P.fmtDate(x.report_date, x.report_date_precision || 'day'))) + '｜证据 ' + x.evidence_level + '｜' + srcs + (x.note ? '｜' + esc(x.note) : '') + (x.delta ? '｜' + esc(x.delta) : '') + '</div></li>';
    }).join('') + '</ul>' : '<p class="muted">无重复报道或后续更新。</p>') +
      ((e.related_event_ids || []).length ? '<h3>相关主事件</h3><ul class="items">' + e.related_event_ids.filter(function (r) { return BY[r]; }).map(function (r) { return '<li>' + evLink(BY[r]) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
    h += '<section class="card"><h2>修订历史</h2><div class="tablewrap"><table id="revisions"><thead><tr><th scope="col">记录</th><th scope="col">版本</th><th scope="col">变化</th><th scope="col">运行 / 时间（ET）</th></tr></thead><tbody>' +
      revs.map(function (r) { return '<tr><td>' + esc(r.event_id) + '</td><td>r' + r.rev + '</td><td>' + esc({ created: '新建', updated: '更新', evidence_appended: '追加证据' }[r.change] || r.change) + (r.fields_changed && r.fields_changed.length ? '：' + esc(r.fields_changed.join(', ')) : '') + '</td><td>' + esc(r.run_id) + '<br>' + esc(P.etDateTime(r.at)) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="small muted">入库时间只说明何时被采集，不代表事件发生时间。</p></section></div>';
    h += '<section class="card" style="margin-top:14px" aria-labelledby="h-exp"><h2 id="h-exp">导出</h2><div class="toolbar" role="group" aria-label="导出格式"><button type="button" id="exp-exec">主管简报</button><button type="button" id="exp-mba" class="sec">MBA 案例笔记</button><button type="button" id="exp-copy" class="sec">复制到剪贴板</button><span id="copy-status" class="small muted" aria-live="polite"></span></div><label class="sr" for="exp-text">导出文本</label><textarea id="exp-text" readonly></textarea></section>';
    return h;
  }
  function bindDetail(id) {
    var e = BY[id]; if (!e || e.record_kind !== 'master') return;
    var ta = document.getElementById('exp-text'), st = document.getElementById('copy-status');
    function show(kind) { ta.value = P.brief(e, kind, D); ta.setAttribute('data-kind', kind); document.getElementById('exp-exec').className = kind === 'exec' ? '' : 'sec'; document.getElementById('exp-mba').className = kind === 'mba' ? '' : 'sec'; st.textContent = ''; }
    show('exec');
    document.getElementById('exp-exec').addEventListener('click', function () { show('exec'); });
    document.getElementById('exp-mba').addEventListener('click', function () { show('mba'); });
    var add = document.getElementById('add-brief');
    if (add) add.addEventListener('click', function () {
      if (inCart(id)) { rmCart(id); add.textContent = '加入简报'; add.className = ''; document.getElementById('added-flag').textContent = '已移出'; }
      else { addCart(id); add.textContent = '已加入简报'; add.className = 'sec'; document.getElementById('added-flag').textContent = '已加入，可在“我的简报”中汇总导出'; }
    });
        document.getElementById('exp-copy').addEventListener('click', function () {
      function fallback() { ta.focus(); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) { } st.textContent = ok ? '已复制（' + (ta.getAttribute('data-kind') === 'mba' ? 'MBA 案例笔记' : '主管简报') + '）' : '浏览器不允许自动复制：文本已全选，请按 Ctrl/Cmd+C'; }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(function () { st.textContent = '已复制（' + (ta.getAttribute('data-kind') === 'mba' ? 'MBA 案例笔记' : '主管简报') + '）'; }, fallback); else fallback();
    });
  }

  /* ---------- runs & sources ---------- */
  function runs() {
    var s = D.status, h = '<h1 tabindex="-1">运行状态、覆盖与修订</h1><div class="grid"><section class="card"><h2>状态</h2><div class="u"><dl>' +
      '<dt>最近运行</dt><dd>' + (s.last_run ? esc(s.last_run.run_id + '｜' + P.etDateTime(s.last_run.at) + '｜' + s.last_run.status) : '—') + '</dd>' +
      '<dt>最近完整成功</dt><dd>' + (s.last_full_success ? esc(s.last_full_success.run_id + '｜' + P.etDateTime(s.last_full_success.at)) : '无') + '</dd>' +
      '<dt>实际覆盖</dt><dd>' + (s.last_full_coverage ? esc(s.last_full_coverage.window_start + ' 至 ' + s.last_full_coverage.window_end + '；截止 ' + D.meta.cutoff_label) : '无') + '</dd>' +
      '<dt>记录数</dt><dd>' + esc(JSON.stringify(s.record_counts).replace(/[{}"]/g, '').replace(/,/g, '，')) + '</dd>' +
      '<dt>待重试</dt><dd>' + (s.outstanding_failures.length ? s.outstanding_failures.map(function (f) { return esc(f.id + '：' + f.error); }).join('<br>') : '0') + '</dd></dl></div></section>';
    h += '<section class="card"><h2>本轮检查范围</h2><ul class="items small">' + ((D.coverage || {}).checked || []).map(function (c) { return '<li><b>' + esc(c.source) + '</b><div class="why">' + esc(c.range) + '｜' + esc(c.status) + '</div></li>'; }).join('') + '</ul></section></div>';
    h += '<section class="card" style="margin-top:14px"><h2>运行记录</h2><div class="tablewrap"><table><thead><tr><th>run_id</th><th>批次</th><th>时间（ET）</th><th>状态</th><th>计数</th><th>错误</th></tr></thead><tbody>' +
      D.runs.slice().reverse().map(function (r) { return '<tr><td>' + esc(r.run_id) + '</td><td>' + esc(r.batch_id) + '</td><td>' + esc(P.etDateTime(r.finished_at)) + '</td><td>' + esc(r.status) + '</td><td class="small">' + esc(Object.keys(r.counts).map(function (k) { return k + ' ' + r.counts[k]; }).join('，')) + '</td><td class="small">' + r.errors.map(function (x) { return esc(x.id + '：' + x.error); }).join('<br>') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    h += '<section class="card" style="margin-top:14px"><h2>全部修订（' + D.revisions.length + '）</h2><div class="tablewrap"><table><thead><tr><th>记录</th><th>版本</th><th>变化</th><th>运行</th></tr></thead><tbody>' +
      D.revisions.map(function (r) { return '<tr><td>' + esc(r.event_id) + '</td><td>r' + r.rev + '</td><td>' + esc(r.change) + (r.fields_changed.length ? '：' + esc(r.fields_changed.join(', ')) : '') + '</td><td>' + esc(r.run_id) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    return h;
  }
  function sources() {
    var w = D.watch || {};
    var wc = w.counts || {};
    var h = '<h1 tabindex="-1">来源与缺口</h1>';
    var ut = D.usage_table || {};
    h += '<section class="card" id="usage"><h2>本次运行用量表</h2><p class="small">程序额外调用模型 API 为 0，不能据此把整次 AI 任务写成 0 token。</p>';
    if (!ut.build) h += '<p>用量表未写入本次导出。</p>';
    else {
      h += '<div class="tablewrap"><table><thead><tr><th>阶段</th><th>模型</th><th>强度</th><th>调用</th><th>输入 token</th><th>输出 token</th><th>范围说明</th></tr></thead><tbody>';
      ['build','update','visitor'].forEach(function (k) { var r = ut[k] || {}; h += '<tr><td>' + esc(r.phase || k) + '</td><td>' + esc(String(r.model)) + '</td><td>' + esc(String(r.effort)) + '</td><td>' + esc(String(r.calls)) + '</td><td>' + esc(String(r.input_tokens)) + '</td><td>' + esc(String(r.output_tokens)) + '</td><td class="small">' + esc(r.note || '') + '</td></tr>'; });
      h += '</tbody></table></div>';
    }
    if ((D.judgment_revisions || []).length) {
      h += '<h3>对 R02 判断的修订</h3><ul class="items">' + D.judgment_revisions.map(function (j) { return '<li><b>' + esc(j.item) + '</b><div class="why">原判断：' + esc(j.r02_judgment) + '</div><div class="why">改动原因：' + esc(j.reason_for_change) + '</div><div class="why">新证据：' + esc(j.new_evidence) + '</div><div class="why">新判断：' + esc(j.new_judgment) + '</div></li>'; }).join('') + '</ul>';
    }
    h += '</section><section class="card" style="margin-top:14px"><h2>日更监视（程序核对，不调用模型）</h2>';
    if (!w.ran_at) h += '<p>尚无监视日志。</p>';
    else {
      var failed = wc.failed || 0;
      h += '<p>最近监视：' + esc(w.ran_at_et || w.ran_at) + '｜来源 ' + (wc.sources||0) + '｜未变化（跳过模型） ' + (wc.unchanged||0) + '｜有变化或新纳入 ' + (wc.changed_or_new||0) + '｜失败 ' + failed + (failed ? '　<b>本次未记为完整成功</b>' : '') + '</p>';
      var tu = w.token_usage || D.token_usage || {};
      h += '<p class="small">模型：' + esc(tu.model || '未提供') + '｜推理强度：' + esc(tu.effort || '未提供') + '｜调用次数：' + esc(String(tu.calls == null ? '未提供' : tu.calls)) + '｜输入/输出 token：' + esc(String(tu.input_tokens)) + ' / ' + esc(String(tu.output_tokens)) + '</p>';
      var rows = Object.values(w.sources || {});
      h += '<div class="tablewrap"><table><thead><tr><th>来源</th><th>结果</th><th>跳过模型</th><th>说明</th></tr></thead><tbody>' +
        rows.map(function (s) { return '<tr><td>' + esc(s.name || s.id) + '</td><td>' + esc(s.change || s.status) + (s.http ? ' HTTP ' + s.http : '') + (s.status === 'failed' ? ' <b>缺口</b>' : '') + '</td><td>' + (s.skip_model ? '是' : '否') + '</td><td class="small">' + esc(s.reason || s.error || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    h += '</section><section class="card" style="margin-top:14px"><h2>研究缺口与排除项（' + D.gaps.length + '）</h2><ul class="items">' +
      D.gaps.map(function (g) { return '<li><b>' + esc(g.gap_id) + '</b> ' + esc(g.item) + '<div class="why">' + esc(g.kind) + '｜' + esc(g.reason) + (g.url ? '｜<a href="' + esc(g.url) + '" target="_blank" rel="noopener noreferrer">链接</a>' : '') + '</div></li>'; }).join('') + '</ul></section>';
    h += '<section class="card" style="margin-top:14px"><h2>来源（' + D.sources.length + '）</h2><div class="tablewrap"><table><thead><tr><th>ID</th><th>发布方 / 标题</th><th>层级</th><th>发布日期（精度）</th><th>定位提示</th></tr></thead><tbody>' +
      D.sources.map(function (s) { return '<tr><td class="small">' + esc(s.source_id) + '</td><td><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + '</a><div class="why">' + esc(s.publisher) + (s.note ? '｜' + esc(s.note) : '') + '</div></td><td>' + esc(s.tier) + (s.verified === false ? '｜未核实' : '') + '</td><td>' + esc(P.fmtDate(s.published_date, s.published_precision)) + '</td><td class="small">' + esc(s.locator_hint || '') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    return h;
  }


  function briefPage() {
    var ids = cartIds(), evs = ids.map(function (id) { return BY[id]; }).filter(Boolean);
    var h = '<h1 tabindex="-1">我的简报</h1><p class="muted">简报清单只存在于本机浏览器，不会写入站点资料。匿名访客无法修改已发布的数据。</p>';
    if (!evs.length) return h + '<div class="zero">还没有加入事件。打开一条事件详情，点击“加入简报”。</div><p><a class="btn sec" href="#/explore">去筛选事件</a></p>';
    h += '<p>已选 ' + evs.length + ' 件。</p>';
    h += evs.map(function (e) { return '<div class="result"><a class="t" href="#/event/' + encodeURIComponent(e.event_id) + '?back=' + encodeURIComponent('#/brief') + '">' + esc(e.title) + '</a> <button type="button" class="sec" data-rm="' + esc(e.event_id) + '">移出</button><div class="why">' + esc(e.event_id) + '</div></div>'; }).join('');
    h += '<section class="card" style="margin-top:14px"><h2>汇总导出</h2><div class="toolbar"><button type="button" id="b-exec">主管简报</button><button type="button" id="b-mba" class="sec">MBA 案例笔记</button><button type="button" id="b-copy" class="sec">复制到剪贴板</button><span id="b-status" class="small muted" aria-live="polite"></span></div><textarea id="b-text" readonly></textarea></section>';
    return h;
  }
  function bindBrief() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-rm]'), function (b) { b.addEventListener('click', function () { rmCart(b.getAttribute('data-rm')); render(); }); });
    var evs = cartIds().map(function (id) { return BY[id]; }).filter(Boolean);
    if (!evs.length) return;
    var ta = document.getElementById('b-text'), st = document.getElementById('b-status');
    function show(k) {
      ta.value = evs.map(function (e) { return P.brief(e, k, D); }).join('\n\n----------\n\n');
      document.getElementById('b-exec').className = k === 'exec' ? '' : 'sec';
      document.getElementById('b-mba').className = k === 'mba' ? '' : 'sec';
      st.textContent = '';
    }
    show('exec');
    document.getElementById('b-exec').addEventListener('click', function () { show('exec'); });
    document.getElementById('b-mba').addEventListener('click', function () { show('mba'); });
    document.getElementById('b-copy').addEventListener('click', function () {
      function fallback() { ta.focus(); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} st.textContent = ok ? '已复制' : '请手动复制'; }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(function () { st.textContent = '已复制'; }, fallback); else fallback();
    });
  }

  /* ---------- router ---------- */
  var firstRender = true;
  function render() {
    var first = firstRender; firstRender = false;
    var r = parseHash(), nav = 'home', after = null;
    if (r.path === '/' ) { main.innerHTML = home(); }
    else if (r.path === '/explore') { var x = explore(r.q); main.innerHTML = x.html; after = function () { bindExplore(x.crit); }; nav = 'explore'; }
    else if (r.path.indexOf('/event/') === 0) { var id = decodeURIComponent(r.path.slice(7)); main.innerHTML = detail(id, r.q); after = function () { bindDetail(id); }; nav = (r.q.back || '').indexOf('#/explore') === 0 ? 'explore' : 'home'; }
    else if (r.path === '/runs') { main.innerHTML = runs(); nav = 'runs'; }
    else if (r.path === '/sources') { main.innerHTML = sources(); nav = 'sources'; }
    else if (r.path === '/brief') { main.innerHTML = briefPage(); after = bindBrief; nav = 'brief'; }
    else { main.innerHTML = '<h1 tabindex="-1">页面不存在</h1><p><a href="#/">返回首页</a></p>'; }
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'), function (a) { if (a.getAttribute('data-nav') === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (after) after();
    // focus management: keep focus in filter controls when only filters changed; else move to heading
    var keep = window.__pciFocus; window.__pciFocus = null;
    if (keep && document.getElementById(keep)) { var el = document.getElementById(keep); el.focus(); if (el.setSelectionRange && el.type === 'search') el.setSelectionRange(el.value.length, el.value.length); }
    else if (!first) { var h1 = main.querySelector('h1'); if (h1) h1.focus(); }
    document.body.setAttribute('data-rendered', location.hash || '#/');
    updateCartBadge();
    document.title = (main.querySelector('h1') || {}).textContent + ' · 美国制药商业情报工作台';
  }
  document.addEventListener('focusin', function (ev) { if (ev.target && ev.target.id && /^f-/.test(ev.target.id)) window.__pciFocusCandidate = ev.target.id; });
  window.addEventListener('hashchange', function () { if (parseHash().path === '/explore' && window.__pciFocusCandidate && document.activeElement && document.activeElement.id === window.__pciFocusCandidate) window.__pciFocus = window.__pciFocusCandidate; render(); });
  strip(); updateCartBadge(); render();
})();
