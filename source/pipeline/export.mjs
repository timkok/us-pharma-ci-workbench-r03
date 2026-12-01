import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { runStatus, countRecords } from './store.mjs';
const require = createRequire(import.meta.url);
const PCI = require('../app/logic.js');

const strip = o => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));
const csvCell = v => { if (v == null) return ''; const s = Array.isArray(v) ? v.join(' | ') : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCSV = (rows, cols) => '\ufeff' + [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\n') + '\n';

export function buildPublicData(store, cutoffISO, extra = {}) {
  const events = Object.values(store.events).map(e => ({ ...strip(e), first_seen_run: e._first_seen_run, first_seen_at: e._first_seen_at }))
    .sort((a, b) => a.event_id.localeCompare(b.event_id));
  const sources = Object.values(store.sources).map(strip).sort((a, b) => a.source_id.localeCompare(b.source_id));
  const ctx = PCI.context(cutoffISO);
  const status = runStatus(store);
  const pub = extra.publish || {};
  const cutoffLabel = extra.cutoff_label || (cutoffISO.startsWith('2026-12-01T11:30') ? '2026-12-01 11:30 ET（America/New_York）' : '2026-12-01 07:00 ET（America/New_York）');
  return {
    meta: { schema: 'pci-public/2', cutoff: cutoffISO, cutoff_label: cutoffLabel, today_et: ctx.today, window_start: ctx.windowStart, window_end: ctx.windowEnd, window_end_partial: true, horizon_end: ctx.horizonEnd, prompt_version: extra.prompt_version || 'R02 v1.0', counts: countRecords(store),
      published_at: pub.published_at || null, published_at_label: pub.published_at_label || null,
      last_full_check_label: pub.last_full_check_label || null, gap_ranges: pub.gap_ranges || null },
    status, events, sources, revisions: store.revisions, runs: store.runs, gaps: Object.values(store.gaps), coverage: status.last_full_coverage ? store.coverage_by_batch[status.last_full_success.batch_id] : null,
    snapshot_diff: extra.snapshot_diff || null, snapshot_diff_r01: extra.snapshot_diff_r01 || null, watch: extra.watch || null, token_usage: extra.token_usage || null, usage_table: extra.usage_table || null, spotlight: extra.spotlight || null, judgment_revisions: extra.judgment_revisions || null
  };
}

export function exportAll(store, outDir, appDir, cutoffISO, extra = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const data = buildPublicData(store, cutoffISO, extra);
  const w = (f, s) => fs.writeFileSync(path.join(outDir, f), s);
  w('events.json', JSON.stringify(data.events, null, 1));
  w('sources.json', JSON.stringify(data.sources, null, 1));
  w('revisions.json', JSON.stringify(data.revisions, null, 1));
  w('runs.json', JSON.stringify({ status: data.status, runs: data.runs }, null, 1));
  w('gaps.json', JSON.stringify(data.gaps, null, 1));
  w('coverage.json', JSON.stringify(data.coverage, null, 1));
  // derived views frozen at the cutoff
  const ctx = PCI.context(cutoffISO);
  const win = PCI.classifyWindow(data.events, ctx.windowStart, ctx.windowEnd);
  const up = PCI.upcoming(data.events, ctx.today, 90);
  const snap = {
    meta: data.meta, status: data.status,
    today: PCI.todayItems(data.events, ctx.today).map(x => ({ event_id: x.master.event_id, kind: x.kind, original_date: x.originalDate })),
    last7: win.map(x => ({ master_event_id: x.master.event_id, category: PCI.LABELS.category[x.category], reason: x.reason, duplicate_reports_in_window: x.reportCount, updates: x.updates.map(u => u.event_id) })),
    upcoming90: up.rows.map(r => ({ event_id: r.event.event_id, kind: r.date.kind, date: r.date.date, precision: r.date.precision, status: r.statusLabel, effective_today: r.isToday, days_left: r.daysLeft, label: r.date.label })),
    coarse_dates: up.coarse.map(r => ({ event_id: r.event.event_id, kind: r.date.kind, date: r.date.date, precision: r.date.precision, label: r.date.label })),
    priorities: PCI.priorities(data.events, ctx, 8).map(p => ({ event_id: p.event.event_id, score: p.score, why: p.why })),
    uncertainties: PCI.uncertainties(data.events, 5).map(u => ({ event_id: u.event.event_id, rank: u.rank, ...u.event.uncertainty })),
    events: data.events, sources: data.sources, gaps: data.gaps, coverage: data.coverage
  };
  w('snapshot_current.json', JSON.stringify(snap, null, 1));
  const ms = data.events;
  w('events.csv', toCSV(ms.map(e => ({ ...e, uncertainty_priority: e.uncertainty?.priority, uncertainty_missing: e.uncertainty?.missing, next_check: e.uncertainty?.next_check, dates_detail: (e.dates || []).map(d => `${d.kind}:${d.date}(${d.precision}${d.tentative ? ',tentative' : ''})`) })),
    ['event_id', 'master_event_id', 'record_kind', 'title', 'title_en', 'agency', 'jurisdiction', 'policy_status', 'development_type', 'event_date', 'event_date_precision', 'change_date', 'change_type', 'report_date', 'report_date_precision', 'dates_detail', 'topics', 'channels', 'benefit', 'stakeholders', 'companies', 'products', 'payers', 'states', 'evidence_level', 'impact', 'urgency', 'summary', 'prior_state', 'delta', 'mechanism', 'implication', 'misread_risk', 'uncertainty_priority', 'uncertainty_missing', 'next_check', 'source_ids', 'related_event_ids', 'first_seen_run', 'first_seen_at']));
  const claims = []; ms.forEach(e => (e.claims || []).forEach(c => claims.push({ event_id: e.event_id, ...c })));
  w('claims.csv', toCSV(claims, ['event_id', 'claim_id', 'claim_type', 'text', 'source_ids', 'locator']));
  w('sources.csv', toCSV(data.sources, ['source_id', 'publisher', 'title', 'url', 'doc_type', 'tier', 'published_date', 'published_precision', 'published_time', 'locator_hint', 'verified', 'accessed_at', 'note']));
  const map = []; ms.forEach(e => (e.source_ids || []).forEach(sid => map.push({ event_id: e.event_id, master_event_id: e.master_event_id, record_kind: e.record_kind, source_id: sid, claim_ids: (e.claims || []).filter(c => c.source_ids.includes(sid)).map(c => c.claim_id) })));
  w('event_sources.csv', toCSV(map, ['event_id', 'master_event_id', 'record_kind', 'source_id', 'claim_ids']));
  w('revisions.csv', toCSV(data.revisions, ['event_id', 'rev', 'run_id', 'batch_id', 'at', 'change', 'fields_changed', 'content_hash', 'note']));
  w('gaps.csv', toCSV(data.gaps, ['gap_id', 'kind', 'item', 'url', 'reason', 'batch_id']));
  if (appDir) fs.writeFileSync(path.join(appDir, 'data.js'), '/* generated by pipeline/cli.mjs – do not edit */\nwindow.PCI_DATA = ' + JSON.stringify(data) + ';\n');
  if (extra.snapshot_name) {
    const snapDir = extra.snapshot_dir || path.join(path.dirname(outDir), 'snapshots');
    fs.mkdirSync(snapDir, { recursive: true });
    fs.writeFileSync(path.join(snapDir, extra.snapshot_name + '.json'), JSON.stringify(snap, null, 1));
  }
  return data;
}

export function diffSnapshots(prevEvents, nextEvents) {
  const prev = Object.fromEntries((prevEvents || []).map(e => [e.event_id, e]));
  const next = Object.fromEntries((nextEvents || []).map(e => [e.event_id, e]));
  const added = [], removed = [], updated = [];
  for (const id of Object.keys(next)) {
    if (!prev[id]) added.push({ event_id: id, record_kind: next[id].record_kind, title: next[id].title, event_date: next[id].event_date, evidence_level: next[id].evidence_level });
    else if (JSON.stringify({ ...next[id], first_seen_run: 0, first_seen_at: 0 }) !== JSON.stringify({ ...prev[id], first_seen_run: 0, first_seen_at: 0 })) {
      const fields = Object.keys(next[id]).filter(k => JSON.stringify(next[id][k]) !== JSON.stringify(prev[id][k]) && !['first_seen_run','first_seen_at'].includes(k));
      updated.push({ event_id: id, title: next[id].title, fields });
    }
  }
  for (const id of Object.keys(prev)) if (!next[id]) removed.push({ event_id: id, title: prev[id].title });
  return { previous_cutoff: null, added, updated, removed, unchanged_masters: (nextEvents || []).filter(e => e.record_kind === 'master' && prev[e.event_id] && !updated.some(u => u.event_id === e.event_id)).length };
}
