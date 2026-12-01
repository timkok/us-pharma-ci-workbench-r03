// Acceptance tests ①②③⑥ (logic + pipeline). Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ingestBatch, loadStore, saveStore, runStatus, countRecords } from '../pipeline/store.mjs';
import { buildPublicData } from '../pipeline/export.mjs';
import { CUTOFF, master, batch, sources } from './fixtures/fixtures.mjs';
const require = createRequire(import.meta.url);
const P = require('../app/logic.js');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const realBatch = n => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/batches', n), 'utf8'));
const evs = st => Object.values(st.events);
const fresh = () => loadStore(fs.mkdtempSync(path.join(os.tmpdir(), 'pci-test-')));
const LOG = [];
const rec = (t, input, expected, actual, pass) => { LOG.push({ test: t, input, expected, actual, status: pass ? 'PASS' : 'FAIL' }); assert.ok(pass, `${t}: expected ${expected}, got ${actual}`); };
test.after(() => { fs.mkdirSync(path.join(ROOT, 'tests/results'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'tests/results/node_results.json'), JSON.stringify(LOG, null, 1)); });

test('① 历史补录不进今天；今天经核实的实质变化进今天并保留原事件日', () => {
  const st = fresh(); const ctx = P.context(CUTOFF);
  // backfill ingested AFTER cutoff (ingest time = today) but the event itself is historical
  ingestBatch(st, batch('T1-backfill', [...sources('TEST-SRC-1'), { op: 'upsert_event', event: master('TEST-HIST-2025', { event_date: '2025-06-10' }) }]), { now: '2026-12-01T14:00:00Z' });
  let today = P.todayItems(evs(st), ctx.today);
  rec('①a', '2025-06-10 事件在 2026-12-01 补录入库', '今天 0 条', `今天 ${today.length} 条`, today.length === 0);
  // re-scrape / redeploy: same batch again
  const r2 = ingestBatch(st, batch('T1-backfill', [...sources('TEST-SRC-1'), { op: 'upsert_event', event: master('TEST-HIST-2025', { event_date: '2025-06-10' }) }]), { now: '2026-12-01T15:00:00Z' });
  today = P.todayItems(evs(st), ctx.today);
  rec('①b', '同批次重抓/重部署', '今天仍 0 条、0 新修订', `今天 ${today.length}，unchanged ${r2.counts.unchanged}，created ${r2.counts.created}`, today.length === 0 && r2.counts.created === 0);
  // a verified substantive change dated today on an older master
  ingestBatch(st, batch('T1-today', [{ op: 'upsert_event', event: master('TEST-M-1120', { event_date: '2026-11-20' }) },
    { op: 'upsert_event', event: { event_id: 'TEST-UPD-1201', record_kind: 'update', master_event_id: 'TEST-M-1120', title: '今天的实质变化', change_date: '2026-12-01', change_type: 'final_rule', evidence_level: 'A', source_ids: ['TEST-SRC-1'] } }]), { now: '2026-12-01T16:00:00Z' });
  today = P.todayItems(evs(st), ctx.today);
  rec('①c', '11/20 主事件 + 12/01 经核实实质更新', '今天 1 条，原事件日 2026-11-20，变化日 2026-12-01', `今天 ${today.length} 条，原事件日 ${today[0]?.originalDate}，变化日 ${today[0]?.changeDate}`,
    today.length === 1 && today[0].originalDate === '2026-11-20' && today[0].changeDate === '2026-12-01' && today[0].master.event_date === '2026-11-20');
  // C-level today item does NOT enter today
  ingestBatch(st, batch('T1-media', [{ op: 'upsert_event', event: master('TEST-MEDIA-1201', { event_date: '2026-12-01', evidence_level: 'C' }) }]), { now: '2026-12-01T16:30:00Z' });
  today = P.todayItems(evs(st), ctx.today);
  const win = P.classifyWindow(evs(st), ctx.windowStart, ctx.windowEnd).find(w => w.master.event_id === 'TEST-MEDIA-1201');
  rec('①d', '12/01 仅媒体(C)线索', '不进今天；7 天内归入待核实', `今天 ${today.length}；类别 ${win?.category}`, today.length === 1 && win.category === 'unverified');
  // real data: no verified 12/1 development before 07:00
  const real = fresh(); ingestBatch(real, realBatch('01_R01-A-research.json'), { now: '2026-12-01T17:00:00Z' }); ingestBatch(real, realBatch('02_R01-B-evidence.json'), { now: '2026-12-01T17:00:00Z' });
  const rt = P.todayItems(evs(real), ctx.today);
  rec('①e', '真实数据集，入库时间 = 12/01', '今天 0 条（入库时间不制造新闻）', `今天 ${rt.length} 条`, rt.length === 0);
});

test('② ET 日期与 7 天边界；三篇重复报道合并为一个主事件', () => {
  const cases = [['2026-12-01T04:59:59Z', '2026-11-30'], ['2026-12-01T05:00:00Z', '2026-12-01'], ['2026-11-01T03:59:00Z', '2026-10-31'], ['2026-11-01T05:30:00Z', '2026-11-01'], ['2026-11-25T00:30:00-05:00', '2026-11-25'], ['2026-12-01T11:59:00+00:00', '2026-12-01']];
  const got = cases.map(([i]) => P.etDate(i));
  rec('②a', cases.map(c => c[0]).join(' / '), cases.map(c => c[1]).join(' / '), got.join(' / '), got.every((g, i) => g === cases[i][1]));
  const ctx = P.context(CUTOFF);
  rec('②b', 'cutoff 2026-12-01T07:00-05:00', '今天 2026-12-01；窗口 2026-11-25…2026-12-01', `今天 ${ctx.today}；窗口 ${ctx.windowStart}…${ctx.windowEnd}`, ctx.today === '2026-12-01' && ctx.windowStart === '2026-11-25');
  const st = fresh();
  ingestBatch(st, batch('T2', [...sources('TEST-SRC-1', 'TEST-SRC-2', 'TEST-SRC-3', 'TEST-SRC-4'),
    { op: 'upsert_event', event: master('TEST-B-1124', { event_date: '2026-11-24' }) },
    { op: 'upsert_event', event: master('TEST-B-1125', { event_date: '2026-11-25', canonical_doc: 'FR-2026-99999' }) },
    { op: 'upsert_event', event: master('TEST-B-1202', { event_date: '2026-12-02' }) }]), { now: '2026-12-01T17:00:00Z' });
  const r = ingestBatch(st, batch('T2-reports', ['TEST-SRC-2', 'TEST-SRC-3', 'TEST-SRC-4'].map((s, i) => ({ op: 'upsert_event', event: master('TEST-REPORT-' + (i + 1), { event_date: '2026-11-2' + (6 + i), canonical_doc: 'FR-2026-99999', evidence_level: 'C', source_ids: [s], claims: [{ claim_id: 'c' + i, claim_type: 'fact', text: 't', source_ids: [s], locator: '-' }] }) }))), { now: '2026-12-01T17:05:00Z' });
  const ids = P.classifyWindow(evs(st), ctx.windowStart, ctx.windowEnd).map(w => w.master.event_id);
  rec('②c', '事件日 11-24 / 11-25 / 12-02(晚于截止，校验拒收)', '仅 11-25 在窗口；12-02 被拒', `窗口内 ${ids.join(',')}；拒收 ${st.runs[0].errors.map(e => e.id).join(',')}`, ids.length === 1 && ids[0] === 'TEST-B-1125' && st.runs[0].errors[0]?.id === 'TEST-B-1202');
  const w = P.classifyWindow(evs(st), ctx.windowStart, ctx.windowEnd)[0];
  const masters = P.masters(evs(st)).length;
  rec('②d', '3 篇不同媒体报道同一 FR 文件（canonical_doc 相同）', '自动并为 1 个主事件，重复报道计数 3，主事件数 2（1124、1125）', `duplicates_linked ${r.counts.duplicates_linked}，报道计数 ${w.reportCount}，主事件数 ${masters}，窗口条目 ${ids.length}`,
    r.counts.duplicates_linked === 3 && w.reportCount === 3 && masters === 2 && ids.length === 1);
  // real data: Utah decision + Chinese reprint count once
  const real = fresh(); ingestBatch(real, realBatch('01_R01-A-research.json')); ingestBatch(real, realBatch('02_R01-B-evidence.json'));
  const rw = P.classifyWindow(evs(real), ctx.windowStart, ctx.windowEnd);
  const utah = rw.filter(x => x.master.event_id === 'EVT-20261130-DUTAH-340B-CONTRACT-PHARMACY');
  rec('②e', '真实数据：D. Utah 340B 判决 + 1 篇媒体报道', '窗口内只出现 1 次，报道计数 1', `出现 ${utah.length} 次，报道计数 ${utah[0]?.reportCount}；窗口主事件共 ${rw.length}`, utah.length === 1 && utah[0].reportCount === 1);
});

test('③ 定案/提案/今日生效/月份精度/不同价格年度', () => {
  const st = fresh(); const ctx = P.context(CUTOFF);
  ingestBatch(st, batch('T3', [...sources('TEST-SRC-1'),
    { op: 'upsert_event', event: master('TEST-FINAL-EFF-TODAY', { dates: [{ kind: 'effective', date: '2026-12-01', precision: 'day' }] }) },
    { op: 'upsert_event', event: master('TEST-PROPOSED', { policy_status: 'proposed', dates: [{ kind: 'comment_close', date: '2027-01-19', precision: 'day' }, { kind: 'effective', date: '2027-03-01', precision: 'day', tentative: true }] }) },
    { op: 'upsert_event', event: master('TEST-MONTH', { event_date: '2026-11', event_date_precision: 'month', dates: [{ kind: 'announcement', date: '2026-11', precision: 'month' }] }) },
    { op: 'upsert_event', event: master('TEST-MONTH-FAKEDAY', { event_date: '2026-11-01', event_date_precision: 'month' }) },
    { op: 'upsert_event', event: master('TEST-PRICE-YEARS', { dates: [{ kind: 'price_applicability_start', date: '2027-01-01', precision: 'day', label: 'CY2027 price' }, { kind: 'price_applicability_start', date: '2028-01-01', precision: 'day', label: 'CY2028 price' }, { kind: 'contract_year', date: '2028', precision: 'year' }, { kind: 'payment_period', date: '2027', precision: 'year' }] }) }]), { now: '2026-12-01T17:00:00Z' });
  const up = P.upcoming(evs(st), ctx.today, 90);
  rec('③a', '定案规则 effective=2026-12-01', '单独列为“今日生效”', `今日生效 ${up.todayEffective.map(r => r.event.event_id).join(',')}`, up.todayEffective.length === 1 && up.todayEffective[0].event.event_id === 'TEST-FINAL-EFF-TODAY');
  const prop = up.rows.filter(r => r.event.event_id === 'TEST-PROPOSED');
  rec('③b', '提案：评论截止 2027-01-19；拟议生效 2027-03-01', '两行，状态均标“提案”，生效行标“拟议/预计”', prop.map(r => `${r.date.date}:${r.statusLabel}`).join(' | '), prop.length === 2 && prop.every(r => r.statusLabel.startsWith('提案')) && prop[1].statusLabel.includes('预计'));
  const m = st.events['TEST-MONTH'];
  const inW = P.classifyWindow(evs(st), ctx.windowStart, ctx.windowEnd).some(w => w.master.event_id === 'TEST-MONTH');
  rec('③c', '月份精度 2026-11', '显示“2026-11（月份精度）”，不被当作 11/25–12/1 的某天', `${P.fmtDate(m.event_date, m.event_date_precision)}；进入 7 天窗口=${inW}`, P.fmtDate(m.event_date, 'month') === '2026-11（月份精度）' && !inW);
  const fake = st.runs[0].errors.find(e => e.id === 'TEST-MONTH-FAKEDAY');
  rec('③d', '月份精度却写成 2026-11-01', '校验拒收（不得伪造日）', fake ? '拒收：' + fake.error : '被接受', !!fake);
  const py = up.rows.filter(r => r.event.event_id === 'TEST-PRICE-YEARS').map(r => r.date.label);
  const coarse = up.coarse.filter(r => r.event.event_id === 'TEST-PRICE-YEARS').map(r => P.fmtDate(r.date.date, r.date.precision));
  rec('③e', '价格适用期 2027-01-01 与 2028-01-01 + 合同年度 2028（年度）+ 支付期 2027（年度）', '90 天内只列 CY2027 价格（2028 不混入）；2027 年度精度单列、不按天排序；2028 合同年度在 90 天外', `按天：${py.join(',')}；年度：${coarse.join(',')}`, py.length === 1 && py[0] === 'CY2027 price' && coarse.join() === '2027（年度精度）');
  // real data: MFP file keeps 2027 and 2028 price years distinct
  const real = fresh(); ingestBatch(real, realBatch('01_R01-A-research.json'));
  const mfp = real.events['EVT-20261125-CMS-MFP-DATAFILE'].dates.filter(d => d.kind === 'price_applicability_start').map(d => d.date);
  const ny = real.events['EVT-202611-NY-MEDICAID-PAD-REIMB'];
  rec('③f', '真实数据：MFP 数据文件；NY PAD 月份精度', '两个价格年度 2027-01-01 / 2028-01-01 分开；NY 保留月份精度', `价格年度 ${mfp.join(',')}；NY ${P.fmtDate(ny.event_date, ny.event_date_precision)}`, mfp.join() === '2027-01-01,2028-01-01' && ny.event_date_precision === 'month');
});

test('⑥ 重导入、部分失败与重试：修订历史、记录数、最近完整覆盖', () => {
  const st = fresh(); const A = realBatch('01_R01-A-research.json'), B = realBatch('02_R01-B-evidence.json');
  const r1 = ingestBatch(st, A, { now: '2026-12-01T17:00:00Z' }); const r2 = ingestBatch(st, B, { now: '2026-12-01T17:01:00Z' });
  const c1 = countRecords(st), rev1 = st.revisions.length;
  rec('⑥a', '首次导入真实批次 A+B', '24 主事件 + 1 更新 + 5 重复，34 来源，修订 30，两次运行 success', `${JSON.stringify(c1)}；${r1.status}/${r2.status}`, c1.masters === 24 && c1.updates === 1 && c1.duplicates === 5 && c1.sources === 34 && rev1 === 30 && r1.status === 'success' && r2.status === 'success');
  const r3 = ingestBatch(st, A, { now: '2026-12-01T18:00:00Z' }); const r4 = ingestBatch(st, B, { now: '2026-12-01T18:01:00Z' });
  rec('⑥b', '原样重导入 A+B', '0 新建/0 更新，修订数不变，记录数不变', `created ${r3.counts.created + r4.counts.created}，updated ${r3.counts.updated + r4.counts.updated}，修订 ${st.revisions.length}`, r3.counts.created + r4.counts.created + r3.counts.updated + r4.counts.updated === 0 && st.revisions.length === rev1 && JSON.stringify(countRecords(st)) === JSON.stringify({ ...c1, runs: 4 }));
  const goodSuccess = runStatus(st).last_full_success.run_id;
  // partial failure: one append_evidence ok, one changed event ok, one fetch failure
  const upd = JSON.parse(JSON.stringify(A.items.find(i => i.op === 'upsert_event' && i.event.event_id === 'EVT-20261130-DUTAH-340B-CONTRACT-PHARMACY').event));
  upd.uncertainty = { ...upd.uncertainty, missing: upd.uncertainty.missing + '（TEST 修订）' };
  const NEW9 = { event_date: '2026-11-30', source_ids: ['TEST-SRC-9'], claims: [{ claim_id: 'TEST-NEW-C1', claim_type: 'fact', text: 't', source_ids: ['TEST-SRC-9'], locator: '-' }] };
  const C = batch('T6-incremental', [...sources('TEST-SRC-9'),
    { op: 'append_evidence', event_id: 'EVT-20261125-CMS-MFP-DATAFILE', source_ids: ['TEST-SRC-9'], claims: [{ claim_id: 'TEST-APPEND-C1', claim_type: 'fact', text: '追加证据（测试）', source_ids: ['TEST-SRC-9'], locator: 'p.2' }], note: '追加证据' },
    { op: 'upsert_event', event: upd },
    { op: 'upsert_event', event: master('TEST-NEW-1130', NEW9), simulate_failure: '模拟抓取超时（HTTP 504）' }]);
  const r5 = ingestBatch(st, C, { now: '2026-12-01T19:00:00Z' });
  const s5 = runStatus(st);
  rec('⑥c', '增量批次：追加证据 + 修改 1 个事件 + 1 项抓取失败', 'status partial；最近完整成功仍为上次成功运行；待重试 1', `${r5.status}；最近完整成功 ${s5.last_full_success.run_id === goodSuccess ? '未变' : '已变'}；待重试 ${s5.outstanding_failures.map(f => f.id).join(',')}`,
    r5.status === 'partial' && s5.last_full_success.run_id === goodSuccess && s5.outstanding_failures.length === 1 && s5.outstanding_failures[0].id === 'TEST-NEW-1130' && s5.last_run.status === 'partial');
  const revMFP = st.revisions.filter(r => r.event_id === 'EVT-20261125-CMS-MFP-DATAFILE').map(r => r.change);
  const revUT = st.revisions.filter(r => r.event_id === 'EVT-20261130-DUTAH-340B-CONTRACT-PHARMACY');
  rec('⑥d', '部分失败后的修订', 'MFP: created→evidence_appended；Utah: r2 updated（字段 uncertainty）；失败项无记录', `MFP ${revMFP.join('→')}；Utah r${revUT.at(-1).rev} ${revUT.at(-1).change}(${revUT.at(-1).fields_changed})；TEST-NEW-1130 存在=${!!st.events['TEST-NEW-1130']}`,
    revMFP.join() === 'created,evidence_appended' && revUT.length === 2 && revUT[1].change === 'updated' && revUT[1].fields_changed.join() === 'uncertainty' && !st.events['TEST-NEW-1130']);
  // retry: same batch without the failure
  C.items[C.items.length - 1] = { op: 'upsert_event', event: master('TEST-NEW-1130', NEW9) };
  const r6 = ingestBatch(st, C, { now: '2026-12-01T19:30:00Z', finishedAt: '2026-12-01T19:30:05Z' });
  const s6 = runStatus(st); const c6 = countRecords(st);
  rec('⑥e', '修复后重试同一批次', 'success；只新建失败项（1），追加证据/更新不重复；待重试 0；最近完整成功 = 本次；覆盖到 2026-12-01', `${r6.status}；created ${r6.counts.created}，appended ${r6.counts.evidence_appended}，updated ${r6.counts.updated}；待重试 ${s6.outstanding_failures.length}；最近完整成功 ${s6.last_full_success.at}；覆盖 ${s6.last_full_coverage.window_start}…${s6.last_full_coverage.window_end}`,
    r6.status === 'success' && r6.counts.created === 1 && r6.counts.evidence_appended === 0 && r6.counts.updated === 0 && s6.outstanding_failures.length === 0 && s6.last_full_success.run_id === r6.run_id && s6.last_full_coverage.window_end === '2026-12-01');
  rec('⑥f', '最终记录数', '25 主事件、35 来源、修订 33、运行 6（4 次全量 + 1 次部分失败 + 1 次重试）', JSON.stringify(c6), c6.masters === 25 && c6.sources === 35 && c6.revisions === 33 && c6.runs === 6);
  const pub = buildPublicData(st, CUTOFF);
  rec('⑥g', '导出数据含运行状态', 'status.last_full_success 与 runs 一致', pub.status.last_full_success.run_id, pub.status.last_full_success.run_id === r6.run_id && pub.runs.length === 6);
});

test('数据完整性：正式数据不含测试夹具，所有事实句有来源', () => {
  const ev = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/export/events.json'), 'utf8'));
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/export/sources.json'), 'utf8'));
  const testIds = ev.filter(e => e.event_id.startsWith('TEST-')).length + src.filter(s => s.source_id.startsWith('TEST-') || /example\.org/.test(s.url)).length;
  const sids = new Set(src.map(s => s.source_id));
  const bad = ev.flatMap(e => (e.claims || []).filter(c => c.claim_type === 'fact' && (!c.source_ids.length || c.source_ids.some(s => !sids.has(s)))));
  rec('完整性', 'data/export/events.json + sources.json', '0 个 TEST 记录；0 个无来源事实句', `TEST 记录 ${testIds}；无来源事实 ${bad.length}；事件 ${ev.length}`, testIds === 0 && bad.length === 0);
});
