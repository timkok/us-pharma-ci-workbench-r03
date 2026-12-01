// Pharma CI Workbench – ingestion store with idempotent upserts, revisions, runs and coverage.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const SCHEMA_VERSION = 'pci-store/1';
const EMPTY = () => ({ schema: SCHEMA_VERSION, events: {}, sources: {}, revisions: [], runs: [], gaps: {}, coverage_by_batch: {} });

export function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
export const hash = v => crypto.createHash('sha256').update(stable(v)).digest('hex').slice(0, 16);

export function loadStore(dir) {
  const f = path.join(dir, 'store.json');
  if (!fs.existsSync(f)) return EMPTY();
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
export function saveStore(dir, store) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, 'store.json'), tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 1));
  fs.renameSync(tmp, f); // atomic replace
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PREC = new Set(['day', 'month', 'year']);
const KINDS = new Set(['master', 'update', 'duplicate']);
const EVL = new Set(['A', 'B', 'C', 'D']);

const FMT = { day: /^\d{4}-\d{2}-\d{2}$/, month: /^\d{4}-\d{2}$/, year: /^\d{4}$/ };
function checkDate(errs, label, date, prec) {
  if (!PREC.has(prec)) { errs.push(`${label}: precision 非法 (${prec})`); return; }
  // precision is preserved in the value itself: day=YYYY-MM-DD, month=YYYY-MM, year=YYYY (never fabricate a day)
  if (!FMT[prec].test(date || '')) errs.push(`${label}: ${prec} 精度日期格式应为 ${prec === 'day' ? 'YYYY-MM-DD' : prec === 'month' ? 'YYYY-MM' : 'YYYY'}（实际 ${date}）`);
}

export function validateEvent(e, store, pendingIds, cutoffISO) {
  const errs = [];
  if (!e || !e.event_id) return ['缺少 event_id'];
  if (!KINDS.has(e.record_kind)) errs.push('record_kind 非法');
  if (!EVL.has(e.evidence_level)) errs.push('evidence_level 非法');
  if (!e.title) errs.push('缺少 title');
  const srcOk = sid => store.sources[sid] || pendingIds.has('S:' + sid);
  (e.source_ids || []).forEach(sid => { if (!srcOk(sid)) errs.push(`未登记来源 ${sid}`); });
  if (!(e.source_ids || []).length) errs.push('至少需要 1 个来源');
  if (e.record_kind === 'master') {
    if (e.master_event_id !== e.event_id) errs.push('master 的 master_event_id 必须等于自身');
    checkDate(errs, 'event_date', e.event_date, e.event_date_precision);
    for (const k of ['summary', 'prior_state', 'delta', 'mechanism', 'implication', 'misread_risk']) if (!e[k]) errs.push(`缺少分析字段 ${k}`);
    if (!e.uncertainty || !e.uncertainty.next_check) errs.push('缺少 uncertainty.next_check');
    if (!Array.isArray(e.claims) || !e.claims.length) errs.push('缺少 claims');
    (e.claims || []).forEach(c => {
      if (!['fact', 'inference', 'open_question'].includes(c.claim_type)) errs.push(`${c.claim_id}: claim_type 非法`);
      if (c.claim_type === 'fact' && !(c.source_ids || []).length) errs.push(`${c.claim_id}: 事实必须有来源`);
      (c.source_ids || []).forEach(sid => { if (!srcOk(sid)) errs.push(`${c.claim_id}: 未登记来源 ${sid}`); });
    });
    (e.dates || []).forEach((d, i) => checkDate(errs, `dates[${i}]`, d.date, d.precision));
    for (const k of ['impact', 'urgency']) if (!(e[k] >= 1 && e[k] <= 5)) errs.push(`${k} 须为 1–5`);
  } else {
    const m = store.events[e.master_event_id];
    if (!m && !pendingIds.has('E:' + e.master_event_id)) errs.push(`主事件 ${e.master_event_id} 不存在`);
    if (e.record_kind === 'update') { if (!DAY.test(e.change_date || '')) errs.push('update 需要日精度 change_date'); }
    if (e.record_kind === 'duplicate') checkDate(errs, 'report_date', e.report_date, e.report_date_precision || 'day');
  }
  // cutoff rule: development date must not be after cutoff ET date
  if (cutoffISO) {
    const cut = cutoffISO.slice(0, 10);
    const dd = e.record_kind === 'master' ? e.event_date : e.record_kind === 'update' ? e.change_date : e.report_date;
    if (dd && dd > cut) errs.push(`发展日期 ${dd} 晚于研究截止 ${cut}，按规则排除`);
  }
  return errs;
}

function diffFields(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...keys].filter(k => !k.startsWith('_') && stable(a?.[k]) !== stable(b?.[k])).sort();
}

/**
 * Ingest one batch. Each item is applied atomically; failures don't block others.
 * opts.now: ISO time of the run (ingest time – never used for "today").
 * opts.failItemIds: Set of event/source ids to force-fail (simulated fetch failure, testing only).
 */
export function ingestBatch(store, batch, opts = {}) {
  const now = opts.now || new Date().toISOString();
  const fail = opts.failItemIds || new Set();
  const run = {
    run_id: `RUN-${now.replace(/[-:]/g, '').slice(0, 15)}-${hash({ b: batch.batch_id, now, n: store.runs.length }).slice(0, 6)}`,
    batch_id: batch.batch_id, run_label: batch.run_label || '', collected_at: batch.collected_at, started_at: now,
    counts: { items: batch.items.length, created: 0, updated: 0, unchanged: 0, evidence_appended: 0, duplicates_linked: 0, sources_added: 0, failed: 0 },
    errors: [], status: 'running'
  };
  const pending = new Set();
  for (const it of batch.items) {
    if (it.op === 'add_source') pending.add('S:' + it.source.source_id);
    if (it.op === 'upsert_event') pending.add('E:' + it.event.event_id);
  }
  const rev = (eid, change, fields, h, note) => {
    const n = store.revisions.filter(r => r.event_id === eid).length + 1;
    store.revisions.push({ event_id: eid, rev: n, run_id: run.run_id, batch_id: batch.batch_id, at: now, change, fields_changed: fields, content_hash: h, note: note || '' });
  };
  for (const it of batch.items) {
    const id = it.op === 'add_source' ? it.source?.source_id : it.op === 'append_evidence' ? it.event_id : it.event?.event_id;
    try {
      if (fail.has(id) || it.simulate_failure) throw new Error(it.simulate_failure || '模拟抓取失败（测试注入）');
      if (it.op === 'add_source') {
        const s = it.source; const h = hash(s);
        if (!s.url || !/^https?:\/\//.test(s.url)) throw new Error('来源 URL 无效');
        const old = store.sources[s.source_id];
        if (!old) { store.sources[s.source_id] = { ...s, _hash: h, _first_run: run.run_id }; run.counts.sources_added++; }
        else if (old._hash !== h) { store.sources[s.source_id] = { ...s, _hash: h, _first_run: old._first_run, _updated_run: run.run_id }; }
      } else if (it.op === 'upsert_event') {
        const e = it.event; const errs = validateEvent(e, store, pending, batch.coverage?.cutoff || opts.cutoff);
        if (errs.length) throw new Error(errs.join('；'));
        // auto-dedupe: a new master with same canonical_doc as an existing master becomes a duplicate
        let rec = { ...e };
        if (rec.record_kind === 'master' && rec.canonical_doc && !store.events[rec.event_id]) {
          const hit = Object.values(store.events).find(x => x.record_kind === 'master' && x.canonical_doc === rec.canonical_doc);
          if (hit) {
            rec = { event_id: rec.event_id, record_kind: 'duplicate', master_event_id: hit.event_id, title: rec.title, report_date: rec.event_date, report_date_precision: rec.event_date_precision, source_ids: rec.source_ids, evidence_level: rec.evidence_level, note: `自动去重：canonical_doc=${rec.canonical_doc} 与 ${hit.event_id} 相同`, _auto_deduped: true };
          }
        }
        const h = hash(rec); const old = store.events[rec.event_id];
        if (!old) {
          store.events[rec.event_id] = { ...rec, _hash: h, _first_seen_run: run.run_id, _first_seen_at: now };
          rev(rec.event_id, 'created', [], h, rec._auto_deduped ? rec.note : '');
          run.counts.created++; if (rec.record_kind === 'duplicate') run.counts.duplicates_linked++;
        } else if (old._hash === h) { run.counts.unchanged++; }
        else {
          const { _hash, _first_seen_run, _first_seen_at, _appended, ...prev } = old;
          const f = diffFields(prev, rec);
          store.events[rec.event_id] = { ...rec, _hash: h, _first_seen_run, _first_seen_at, _appended };
          rev(rec.event_id, 'updated', f, h); run.counts.updated++;
        }
      } else if (it.op === 'append_evidence') {
        const e = store.events[it.event_id]; if (!e) throw new Error(`append_evidence: 事件 ${it.event_id} 不存在`);
        const add = (it.source_ids || []).filter(s => !(e.source_ids || []).includes(s));
        for (const s of it.source_ids || []) if (!store.sources[s] && !pending.has('S:' + s)) throw new Error(`未登记来源 ${s}`);
        const claimIds = new Set((e.claims || []).map(c => c.claim_id));
        const newClaims = (it.claims || []).filter(c => !claimIds.has(c.claim_id));
        if (!add.length && !newClaims.length) { run.counts.unchanged++; continue; }
        e.source_ids = [...(e.source_ids || []), ...add];
        e.claims = [...(e.claims || []), ...newClaims];
        const { _hash, _first_seen_run, _first_seen_at, _appended, ...body } = e;
        e._hash = hash(body); e._appended = [...(e._appended || []), { run_id: run.run_id, source_ids: add, claim_ids: newClaims.map(c => c.claim_id) }];
        rev(e.event_id, 'evidence_appended', ['source_ids', ...(newClaims.length ? ['claims'] : [])], e._hash, it.note || '');
        run.counts.evidence_appended++;
      } else throw new Error(`未知 op ${it.op}`);
    } catch (err) {
      run.counts.failed++; run.errors.push({ op: it.op, id: id || null, error: String(err.message || err) });
    }
  }
  for (const g of batch.gaps || []) store.gaps[g.gap_id] = { ...g, batch_id: batch.batch_id };
  run.finished_at = opts.finishedAt || now;
  run.status = run.counts.failed === 0 ? 'success' : run.counts.failed === run.counts.items ? 'failed' : 'partial';
  run.coverage = batch.coverage ? { ...batch.coverage, complete: run.status === 'success' } : null;
  if (batch.coverage) store.coverage_by_batch[batch.batch_id] = run.coverage;
  store.runs.push(run);
  return run;
}

/** Run status panel data. "Last full success" = last run with status success. */
export function runStatus(store) {
  const runs = store.runs;
  const last = runs[runs.length - 1] || null;
  const okRuns = runs.filter(r => r.status === 'success');
  const lastOk = okRuns[okRuns.length - 1] || null;
  // full coverage: latest coverage window that was completed by a success run
  const cov = lastOk && lastOk.coverage ? lastOk.coverage : null;
  // outstanding failures: ids failed in some run and not succeeded later
  const failedIds = new Map();
  for (const r of runs) {
    for (const e of r.errors) failedIds.set(e.id, { run_id: r.run_id, error: e.error });
    if (r.status === 'success') for (const id of [...failedIds.keys()]) if (store.events[id] || store.sources[id]) failedIds.delete(id);
  }
  for (const id of [...failedIds.keys()]) if (store.events[id] || store.sources[id]) failedIds.delete(id);
  return {
    last_run: last && { run_id: last.run_id, batch_id: last.batch_id, at: last.finished_at, status: last.status, counts: last.counts },
    last_full_success: lastOk && { run_id: lastOk.run_id, batch_id: lastOk.batch_id, at: lastOk.finished_at },
    last_full_coverage: cov && { cutoff: cov.cutoff, window_start: cov.window_start, window_end: cov.window_end, window_end_partial: cov.window_end_partial },
    outstanding_failures: [...failedIds.entries()].map(([id, v]) => ({ id, ...v })),
    record_counts: countRecords(store)
  };
}
export function countRecords(store) {
  const ev = Object.values(store.events);
  return { masters: ev.filter(e => e.record_kind === 'master').length, updates: ev.filter(e => e.record_kind === 'update').length, duplicates: ev.filter(e => e.record_kind === 'duplicate').length, sources: Object.keys(store.sources).length, revisions: store.revisions.length, runs: store.runs.length, gaps: Object.keys(store.gaps).length };
}
