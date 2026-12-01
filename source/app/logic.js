/* Pharma CI Workbench – shared, dependency-free business logic.
 * Used by the browser app (window.PCI) and by Node tests/pipeline (module.exports).
 * All "day" logic is America/New_York. Ingest timestamps NEVER drive "today"/"7-day" views. */
(function (root) {
  'use strict';
  var TZ = 'America/New_York';

  function etDate(iso) {
    var d = new Date(iso);
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    return o.year + '-' + o.month + '-' + o.day;
  }
  function etDateTime(iso) {
    var d = new Date(iso);
    return new Intl.DateTimeFormat('zh-CN', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d) + ' ET';
  }
  function addDays(ds, n) {
    var t = Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10)) + n * 86400000;
    return new Date(t).toISOString().slice(0, 10);
  }
  function diffDays(a, b) { // b - a in days
    return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
  }
  function isDay(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }
  function fmtDate(date, precision) {
    if (!date) return '—';
    if (precision === 'month') return date.slice(0, 7) + '（月份精度）';
    if (precision === 'year') return date.slice(0, 4) + '（年度精度）';
    return date;
  }

  function context(asOfISO) {
    var today = etDate(asOfISO);
    return { asOf: asOfISO, today: today, windowStart: addDays(today, -6), windowEnd: today, horizonEnd: addDays(today, 90) };
  }

  var LABELS = {
    category: { new: '新进展', update: '实质更新', duplicate: '仅重复报道', unverified: '待核实', background: '背景/较早' },
    status: { final: '已定案', proposed: '提案', court_decision: '法院裁定', guidance_draft: '指南草案', guidance_final: '终版指南' },
    evidence: { A: 'A 官方原文已核', B: 'B 公司公告已核', C: 'C 媒体线索', D: 'D 未核实' },
    topic: { market_access: 'Market access', payer_coverage: 'Payer coverage', pricing_reimbursement: 'Pricing & reimbursement', commercialization: '商业化', competition: '竞争', regulatory: '监管', legal: '法律/诉讼', supply: '供应', patient_affordability: '患者负担' },
    dateKind: { announcement: '公告日', fr_publication: 'FR 刊载日', public_inspection: 'FR 公众查阅日', comment_open: '公告/评论期开始', comment_close: '评论截止', effective: '生效日', price_applicability_start: '价格适用期开始', price_applicability_end: '价格适用期结束', contract_year: '合同年度', payment_period: '支付适用期', marketing_applicability: '营销规则适用', model_pre_implementation: '模型预实施', model_start: '模型开始', approval: '批准日', prior_approval: '此前批准', court_decision: '裁定日', data_release: '数据发布日', as_of: '数据 As-of 日', earliest_public: '最早可证明的公开时间', event: '事件日', first_ingest: '首次收录时间' }
  };
  var EVW = { A: 3, B: 2, C: 0.5, D: 0 };

  function masters(events) { return events.filter(function (e) { return e.record_kind === 'master'; }); }
  function byId(events) { var m = {}; events.forEach(function (e) { m[e.event_id] = e; }); return m; }
  function members(events, masterId) { return events.filter(function (e) { return e.master_event_id === masterId && e.event_id !== masterId; }); }

  function inWindow(date, precision, start, end) {
    if (!date) return false;
    if (precision && precision !== 'day') return false; // month/year precision can't be proven inside a day window
    return date >= start && date <= end;
  }

  /* Classify each master event relative to a window [start,end]. One master counts once. */
  function classifyWindow(events, start, end) {
    var out = [];
    masters(events).forEach(function (m) {
      var mem = members(events, m.event_id);
      var ups = mem.filter(function (x) { return x.record_kind === 'update' && inWindow(x.change_date, 'day', start, end); });
      var dups = mem.filter(function (x) { return x.record_kind === 'duplicate' && inWindow(x.report_date, x.report_date_precision || 'day', start, end); });
      var masterIn = inWindow(m.event_date, m.event_date_precision, start, end);
      var cat = null, reason = '';
      if (masterIn && (m.evidence_level === 'A' || m.evidence_level === 'B')) { cat = 'new'; reason = '事件日 ' + m.event_date + ' 在窗口内，证据 ' + m.evidence_level; }
      else if (masterIn) { cat = 'unverified'; reason = '事件日在窗口内，但仅有 ' + m.evidence_level + ' 级证据'; }
      else if (ups.length) { cat = 'update'; reason = '原事件日 ' + fmtDate(m.event_date, m.event_date_precision) + '；实质变化日 ' + ups.map(function (u) { return u.change_date; }).join('、'); }
      else if (dups.length) { cat = 'duplicate'; reason = '窗口内只有对 ' + fmtDate(m.event_date, m.event_date_precision) + ' 事件的重复报道'; }
      if (cat) out.push({ master: m, category: cat, reason: reason, updates: ups, duplicates: dups, reportCount: dups.length });
    });
    var order = { new: 0, update: 1, unverified: 2, duplicate: 3 };
    out.sort(function (a, b) { return order[a.category] - order[b.category] || score(b.master) - score(a.master); });
    return out;
  }

  /* Today: development date == today (ET). Ingest/backfill/redeploy never count. Keeps original event date. */
  function todayItems(events, today) {
    var res = [];
    masters(events).forEach(function (m) {
      if (inWindow(m.event_date, m.event_date_precision, today, today) && (m.evidence_level === 'A' || m.evidence_level === 'B')) res.push({ master: m, kind: 'new', originalDate: m.event_date });
      members(events, m.event_id).forEach(function (u) {
        if (u.record_kind === 'update' && u.change_date === today && (u.evidence_level === 'A' || u.evidence_level === 'B')) res.push({ master: m, update: u, kind: 'update', originalDate: m.event_date, changeDate: u.change_date });
      });
    });
    return res;
  }

  var ACTION_KINDS = ['effective', 'comment_close', 'price_applicability_start', 'price_applicability_end', 'marketing_applicability', 'model_pre_implementation', 'comment_open'];
  function upcoming(events, today, days) {
    var end = addDays(today, days || 90), rows = [], coarse = [];
    masters(events).forEach(function (m) {
      (m.dates || []).forEach(function (d) {
        if (ACTION_KINDS.indexOf(d.kind) < 0 && d.kind !== 'contract_year' && d.kind !== 'payment_period') return;
        if (d.precision === 'day') {
          if (d.date >= today && d.date <= end && ACTION_KINDS.indexOf(d.kind) >= 0) rows.push({ event: m, date: d, isToday: d.date === today && d.kind === 'effective', daysLeft: diffDays(today, d.date), statusLabel: (LABELS.status[m.policy_status] || m.policy_status) + (d.tentative ? '·日期为拟议/预计' : '') });
        } else {
          var y = d.date.slice(0, 4);
          if (y >= today.slice(0, 4) && y <= end.slice(0, 4)) coarse.push({ event: m, date: d });
        }
      });
    });
    rows.sort(function (a, b) { return a.date.date < b.date.date ? -1 : a.date.date > b.date.date ? 1 : score(b.event) - score(a.event); });
    return { rows: rows, coarse: coarse, todayEffective: rows.filter(function (r) { return r.isToday; }) };
  }

  function score(e) { return (e.impact || 0) * 2 + (e.urgency || 0) + (EVW[e.evidence_level] || 0); }
  function priorities(events, ctx, n) {
    var win = classifyWindow(events, ctx.windowStart, ctx.windowEnd);
    var inWin = {}; win.forEach(function (w) { inWin[w.master.event_id] = w; });
    var up = upcoming(events, ctx.today, 90).rows; var nextDate = {};
    up.forEach(function (r) { if (!nextDate[r.event.event_id]) nextDate[r.event.event_id] = r; });
    var list = masters(events).map(function (m) {
      var s = score(m), why = ['影响 ' + m.impact + '/5', '紧迫 ' + m.urgency + '/5', '证据 ' + m.evidence_level];
      var w = inWin[m.event_id];
      if (w && (w.category === 'new' || w.category === 'update')) { s += 3; why.push('近 7 天' + LABELS.category[w.category]); }
      var nd = nextDate[m.event_id];
      if (nd && nd.daysLeft <= 45) { s += 2; why.push((LABELS.dateKind[nd.date.kind] || nd.date.kind) + ' 还有 ' + nd.daysLeft + ' 天（' + nd.date.date + '）'); }
      return { event: m, score: Math.round(s * 10) / 10, why: why };
    });
    list.sort(function (a, b) { return b.score - a.score; });
    return list.slice(0, n || 5);
  }
  function uncertainties(events, n) {
    return masters(events).filter(function (e) { return e.uncertainty; })
      .map(function (e) { return { event: e, rank: (e.uncertainty.priority || 0) * (e.impact || 0) }; })
      .sort(function (a, b) { return b.rank - a.rank; }).slice(0, n || 4);
  }

  /* ---------- filtering ---------- */
  function categoryOf(m, ctx) {
    var w = classifyWindow([m].concat(ctx._all ? members(ctx._all, m.event_id) : []), ctx.windowStart, ctx.windowEnd);
    return w.length ? w[0].category : 'background';
  }
  function haystack(e, all) {
    var parts = [e.title, e.title_en, e.summary, e.agency, e.jurisdiction, (e.companies || []).join(' '), (e.products || []).join(' '), (e.payers || []).join(' '), (e.channels || []).join(' '), (e.claims || []).map(function (c) { return c.text; }).join(' ')];
    (all ? members(all, e.event_id) : []).forEach(function (x) { parts.push(x.title); });
    return parts.join(' ').toLowerCase();
  }
  var FACETS = ['category', 'topic', 'stakeholder', 'evidence', 'status', 'channel', 'company', 'product'];
  function facetValues(e, f, ctx) {
    switch (f) {
      case 'category': return [categoryOf(e, ctx)];
      case 'topic': return e.topics || [];
      case 'stakeholder': return e.stakeholders || [];
      case 'evidence': return [e.evidence_level];
      case 'status': return [e.policy_status];
      case 'channel': return e.channels || [];
      case 'company': return e.companies || [];
      case 'product': return e.products || [];
    }
    return [];
  }
  function matches(e, crit, ctx, skip) {
    if (crit.q && skip !== 'q') {
      var hs = haystack(e, ctx._all), terms = crit.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) if (hs.indexOf(terms[i]) < 0) return false;
    }
    for (var k = 0; k < FACETS.length; k++) {
      var f = FACETS[k]; if (f === skip || !crit[f]) continue;
      if (facetValues(e, f, ctx).indexOf(crit[f]) < 0) return false;
    }
    if (crit.from && skip !== 'date' && !(e.event_date >= crit.from)) return false;
    if (crit.to && skip !== 'date' && !(e.event_date.slice(0, crit.to.length) <= crit.to)) return false;
    return true;
  }
  var SORTS = {
    priority: { label: '综合优先级（影响×2 + 紧迫 + 证据权重）', fn: function (a, b) { return score(b) - score(a); } },
    date_desc: { label: '事件日（新→旧；月份精度按月初排序）', fn: function (a, b) { return a.event_date < b.event_date ? 1 : a.event_date > b.event_date ? -1 : 0; } },
    impact: { label: '商业影响（高→低）', fn: function (a, b) { return b.impact - a.impact || score(b) - score(a); } }
  };
  function filter(events, crit, ctx) {
    ctx = Object.assign({}, ctx, { _all: events });
    var ms = masters(events);
    var res = ms.filter(function (e) { return matches(e, crit, ctx); });
    var sort = SORTS[crit.sort] || SORTS.priority;
    res.sort(sort.fn);
    var counts = {};
    FACETS.forEach(function (f) {
      counts[f] = {};
      ms.filter(function (e) { return matches(e, crit, ctx, f); }).forEach(function (e) {
        facetValues(e, f, ctx).forEach(function (v) { counts[f][v] = (counts[f][v] || 0) + 1; });
      });
    });
    return { results: res, counts: counts, total: ms.length, sortLabel: sort.label };
  }

  /* ---------- export: executive brief / MBA case note ---------- */
  function srcLine(s, loc) { return '- ' + s.publisher + '｜' + s.title + '｜' + fmtDate(s.published_date, s.published_precision) + (loc ? '｜定位：' + loc : '') + '\n  ' + s.url; }
  function brief(e, kind, data) {
    var S = {}; (data.sources || []).forEach(function (s) { S[s.source_id] = s; });
    var mem = members(data.events, e.event_id);
    var dl = (e.dates || []).map(function (d) { return (LABELS.dateKind[d.kind] || d.kind) + '：' + fmtDate(d.date, d.precision) + (d.tentative ? '（拟议/预计）' : '') + (d.label ? ' — ' + d.label : ''); });
    var facts = (e.claims || []).filter(function (c) { return c.claim_type === 'fact'; });
    var inf = (e.claims || []).filter(function (c) { return c.claim_type !== 'fact'; });
    var refs = {}; (e.claims || []).forEach(function (c) { c.source_ids.forEach(function (sid) { if (!refs[sid]) refs[sid] = c.locator; }); });
    (e.source_ids || []).forEach(function (sid) { if (!refs[sid]) refs[sid] = S[sid] && S[sid].locator_hint; });
    var srcs = Object.keys(refs).filter(function (k) { return S[k]; }).map(function (k) { return srcLine(S[k], refs[k]); });
    var head = '研究截止：' + data.meta.cutoff_label + '｜事件 ID：' + e.event_id + '｜状态：' + (LABELS.status[e.policy_status] || e.policy_status) + '｜证据：' + (LABELS.evidence[e.evidence_level] || e.evidence_level);
    if (kind === 'mba') {
      return ['【MBA 案例笔记】' + e.title, head, '',
        '一、背景与原始事实', facts.map(function (c, i) { return (i + 1) + '. ' + c.text + '（' + c.locator + '）'; }).join('\n'), '',
        '二、此前状态（baseline）', e.prior_state, '',
        '三、本次差异（what changed）', e.delta, '',
        '四、影响对象与机制', '对象：' + (e.stakeholders || []).join('；') + '\n渠道/福利：' + (e.channels || []).join('、') + '｜' + (e.benefit || []).join('、') + '\n机制：' + e.mechanism, '',
        '五、商业含义（推断，需标注）', e.implication + (inf.length ? '\n' + inf.map(function (c) { return '[' + (c.claim_type === 'inference' ? '推断' : '待解') + '] ' + c.text; }).join('\n') : ''), '',
        '六、关键日期', dl.join('\n'), '',
        '七、讨论题', '1) 若该政策按现状定案/执行，对哪类患者、哪个处方或配药环节影响最大？\n2) 该结论能否外推到 Commercial/Medicaid/Exchange？需要什么证据？\n3) 最容易被误读的一点：' + e.misread_risk, '',
        '八、不确定性与下一步', '已知：' + e.uncertainty.known + '\n仍缺：' + e.uncertainty.missing + '\n受影响的决策：' + e.uncertainty.decisions + '\n下一步查：' + e.uncertainty.next_check, '',
        '来源', srcs.join('\n'), mem.length ? '\n关联记录：' + mem.map(function (x) { return x.event_id + '（' + (x.record_kind === 'update' ? '实质更新' : '重复报道') + '）'; }).join('；') : ''].join('\n');
    }
    return ['【主管简报】' + e.title, head, '',
      '一句话：' + e.summary, '',
      '变化：' + e.delta, '影响：' + e.implication, '',
      '关键日期：' + dl.join('；'), '',
      '证据要点：', facts.slice(0, 4).map(function (c) { return '• ' + c.text + '（' + c.locator + '）'; }).join('\n'), '',
      '不确定性：' + e.uncertainty.missing, '下一步：' + e.uncertainty.next_check, '易误读：' + e.misread_risk, '',
      '来源：', srcs.join('\n')].join('\n');
  }

  var api = { TZ: TZ, etDate: etDate, etDateTime: etDateTime, addDays: addDays, diffDays: diffDays, isDay: isDay, fmtDate: fmtDate, context: context, LABELS: LABELS,
    masters: masters, byId: byId, members: members, inWindow: inWindow, classifyWindow: classifyWindow, todayItems: todayItems, upcoming: upcoming,
    score: score, priorities: priorities, uncertainties: uncertainties, filter: filter, FACETS: FACETS, SORTS: SORTS, categoryOf: categoryOf, brief: brief };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PCI = api;
})(typeof window !== 'undefined' ? window : this);
