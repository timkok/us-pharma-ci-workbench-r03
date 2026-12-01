// Builds the compact data literal embedded in the Grok Bot Page (private deployment). Output: ../scratch/canvas_data.json
import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const P = require('../app/logic.js');
const D = JSON.parse(fs.readFileSync(new URL('../data/export/snapshot_2026-12-01T0700ET.json', import.meta.url)));
const ev = D.events, ctx = P.context(D.meta.cutoff), S = {}; D.sources.forEach(s => S[s.source_id] = s);
const usedS = new Set(); const all = Object.assign({ _all: ev }, ctx);
const M = P.masters(ev).map(e => {
  (e.source_ids || []).forEach(s => usedS.add(s)); P.members(ev, e.event_id).forEach(x => (x.source_ids || []).forEach(s => usedS.add(s)));
  return { id: e.event_id, t: e.title, ag: e.agency, st: e.policy_status, ev: e.evidence_level, im: e.impact, ur: e.urgency, d: e.event_date, p: e.event_date_precision, cat: P.categoryOf(e, all),
    tp: e.topics, ch: e.channels, sh: e.stakeholders, co: e.companies || [], pr: e.products || [], su: e.summary, ps: e.prior_state, de: e.delta, me: e.mechanism, ip: e.implication, mr: e.misread_risk,
    u: [e.uncertainty.known, e.uncertainty.missing, e.uncertainty.decisions, e.uncertainty.next_check],
    dt: (e.dates || []).map(x => [P.LABELS.dateKind[x.kind] || x.kind, x.date, x.precision, x.tentative ? 1 : 0, x.label || '']),
    cl: (e.claims || []).map(c => [c.claim_type, c.text, c.source_ids, c.locator || '']),
    src: e.source_ids, mem: P.members(ev, e.event_id).map(x => [x.record_kind, x.title, x.change_date || x.report_date, x.evidence_level, x.source_ids]) };
});
const src = {}; [...usedS].forEach(s => { const x = S[s]; src[s] = [x.publisher, x.title, x.url, P.fmtDate(x.published_date, x.published_precision), x.tier]; });
const views = {
  last7: D.last7.map(x => [x.master_event_id, x.category, x.reason, x.duplicate_reports_in_window]),
  up: D.upcoming90.map(x => [x.date, P.LABELS.dateKind[x.kind] || x.kind, x.event_id, x.status, x.days_left, x.label || '']),
  coarse: D.coarse_dates.map(x => [x.event_id, (P.LABELS.dateKind[x.kind] || x.kind) + ' ' + P.fmtDate(x.date, x.precision)]),
  pri: D.priorities.slice(0, 3).map(x => [x.event_id, x.score, x.why.join('；')]),
  checked: D.coverage.checked.map(c => [c.source, c.range, c.status]),
  gaps: D.gaps.map(g => [g.gap_id, g.item, g.reason]),
  status: { last: D.status.last_run.at, lastOk: D.status.last_full_success.at, counts: D.status.record_counts }
};
const out = { M, src, views };
fs.writeFileSync(new URL('../../scratch/canvas_data.json', import.meta.url), JSON.stringify(out));
console.log(JSON.stringify(out).length, 'chars;', M.length, 'events;', Object.keys(src).length, 'sources');
