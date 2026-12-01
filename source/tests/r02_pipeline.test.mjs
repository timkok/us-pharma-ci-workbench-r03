import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadStore, ingestBatch, runStatus } from '../pipeline/store.mjs';
import { diffSnapshots } from '../pipeline/export.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LOG = [];
const rec = (t, input, expected, actual, pass) => { LOG.push({ test: t, input, expected, actual, status: pass ? 'PASS' : 'FAIL' }); assert.ok(pass, `${t}: expected ${expected}, got ${actual}`); };
test.after(() => { fs.mkdirSync(path.join(ROOT, 'tests/results'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'tests/results/r02_pipeline_results.json'), JSON.stringify(LOG, null, 1)); });

test('R02 验收快照相对 R01 07:00：5 条新增、0 实质修订', () => {
  const r01 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/snapshots/snapshot_2026-12-01T0700ET.json'), 'utf8'));
  const r02 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/snapshots/snapshot_2026-12-01T1130ET.json'), 'utf8'));
  const d = diffSnapshots(r01.events, r02.events);
  const addedMasters = d.added.filter(a => a.record_kind === 'master' || !a.record_kind);
  rec('r02-diff', '1130 vs 0700 snapshots', 'added masters 5, updated 0', `added ${addedMasters.length} updated ${d.updated.length}`, addedMasters.length === 5 && d.updated.length === 0);
});

test('R02 验收快照记录数：29 主事件 / 1 更新 / 5 重复 / 40 来源（以冻结 11:30 store 为准，不读取 R03 生产库）', () => {
  const st = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/snapshots/snapshot_2026-12-01T1130ET.store.json'), 'utf8'));
  const c = { masters: Object.values(st.events).filter(e => e.record_kind==='master').length, updates: Object.values(st.events).filter(e => e.record_kind==='update').length, duplicates: Object.values(st.events).filter(e => e.record_kind==='duplicate').length, sources: Object.keys(st.sources).length };
  rec('r02-counts', 'frozen R02 11:30 store snapshot', 'masters 29, updates 1, dups 5, sources 40', JSON.stringify(c), c.masters === 29 && c.updates === 1 && c.duplicates === 5 && c.sources === 40);
});

test('R01 07:00 store 快照可恢复：24 主事件且不含 DEA 远程医疗终规', () => {
  const st = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/snapshots/snapshot_2026-12-01T0700ET.store.json'), 'utf8'));
  const masters = Object.values(st.events).filter(e => e.record_kind === 'master');
  rec('r02-restore-file', 'frozen R01 store snapshot', '24 masters, no EVT-20261130-DEA-TELEMED-SPECIAL-REG', `${masters.length} masters, hasDEA=${!!st.events['EVT-20261130-DEA-TELEMED-SPECIAL-REG']}`, masters.length === 24 && !st.events['EVT-20261130-DEA-TELEMED-SPECIAL-REG']);
});

test('日更监视：4 个未变化来源 skip_model，模型调用 0，含 CMS-MFP-ZIP', () => {
  const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/watch_cache/watch_log.json'), 'utf8'));
  const skipped = Object.values(w.sources).filter(s => s.change === 'unchanged' && s.skip_model);
  rec('r02-watch-skip', 'real watch vs R01 baseline', 'unchanged 4 including CMS-MFP-ZIP, calls 0', `unchanged ${w.counts.unchanged} skip ${skipped.map(s=>s.id).join(',')} calls ${w.token_usage.calls}`, w.counts.unchanged === 4 && skipped.some(s => s.id === 'CMS-MFP-ZIP') && w.token_usage.calls === 0 && w.counts.failed === 0);
});

test('隔离失败：一来源不可达 → failed≥1，未变化来源仍 skip_model，不记完整成功', () => {
  const w = JSON.parse(fs.readFileSync(path.join(ROOT, '../qa/isolated_watch_failure.json'), 'utf8'));
  const dead = w.sources['ISO-DEAD-SOURCE'];
  const ok = w.sources['CMS-MFP-ZIP'];
  rec('r02-iso-watch', 'isolated watch 1 good + 1 dead', 'failed 1, MFP unchanged skip_model, not full success', JSON.stringify(w.counts), w.counts.failed === 1 && ok.change === 'unchanged' && ok.skip_model === true && dead.change === 'fetch_failed' && w.counts.unchanged === 1);
});
