// ISOLATED TEST FIXTURES – synthetic, prefixed TEST-, never written to the formal data/ store.
export const CUTOFF = '2026-12-01T07:00:00-05:00';
const src = id => ({ op: 'add_source', source: { source_id: id, publisher: 'TEST fixture', title: 'Fixture source ' + id, url: 'https://example.org/' + id, doc_type: 'fixture', tier: 'official', published_date: '2026-11-20', published_precision: 'day', verified: true } });
export function master(id, over = {}) {
  return {
    event_id: id, record_kind: 'master', master_event_id: id, title: 'TEST ' + id, title_en: 'TEST', agency: 'TEST', jurisdiction: 'Federal',
    policy_status: 'final', development_type: 'rule', event_date: '2026-11-26', event_date_precision: 'day', dates: [],
    topics: ['pricing_reimbursement'], channels: ['Medicare Part D'], benefit: ['pharmacy'], stakeholders: ['Payer'], companies: [], products: [], payers: [], states: [], related_event_ids: [],
    evidence_level: 'A', impact: 3, urgency: 3, summary: 's', prior_state: 'p', delta: 'd', mechanism: 'm', implication: 'i', misread_risk: 'r',
    uncertainty: { priority: 2, known: 'k', missing: 'x', decisions: 'y', next_check: 'n' },
    claims: [{ claim_id: id + '-C1', claim_type: 'fact', text: 'fact', source_ids: ['TEST-SRC-1'], locator: 'p.1' }], source_ids: ['TEST-SRC-1'], ...over
  };
}
export const batch = (id, items, extra = {}) => ({ batch_id: id, collected_at: '2026-12-01T09:00:00-05:00', coverage: { cutoff: CUTOFF, window_start: '2026-11-25', window_end: '2026-12-01', window_end_partial: true, checked: [] }, items, ...extra });
export const sources = (...ids) => ids.map(src);
