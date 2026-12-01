#!/usr/bin/env node
// Usage: node pipeline/cli.mjs <build|ingest|export|status|reset|snapshot|restore|watch>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStore, saveStore, ingestBatch, runStatus } from './store.mjs';
import { exportAll, diffSnapshots } from './export.mjs';
import { runWatch } from './watch.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CUTOFF_R01 = '2026-12-01T07:00:00-05:00';
const CUTOFF_R02 = '2026-12-01T11:30:00-05:00';
const CUTOFF_R03 = process.env.PCI_CUTOFF || '2026-12-01T14:45:00-05:00';
const CUTOFF = process.env.PCI_CUTOFF || CUTOFF_R03;
const args = process.argv.slice(2); const cmd = args.shift();
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const storeDir = path.resolve(opt('--store', path.join(ROOT, 'data/store')));
const outDir = path.resolve(opt('--out', path.join(ROOT, 'data/export')));
const appDir = opt('--app', path.join(ROOT, 'app'));
const now = opt('--now', null); const fail = opt('--fail', null);
const batches = () => args.length ? args.map(a => path.resolve(a)) : fs.readdirSync(path.join(ROOT, 'data/batches')).filter(f => f.endsWith('.json')).sort().map(f => path.join(ROOT, 'data/batches', f));

function extraCutoffLabel(cutoff) {
  if (cutoff && cutoff.indexOf('14:45') >= 0) return '2026-12-01 14:45 ET（America/New_York，R03 实际截止）';
  if (cutoff === CUTOFF_R01) return '2026-12-01 07:00 ET（America/New_York）';
  if (cutoff && cutoff.indexOf('11:30') >= 0) return '2026-12-01 11:30 ET（America/New_York）';
  return cutoff;
}
function etLabel(iso) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) + ' ET';
}
function snapEvents(name) {
  const f = path.join(ROOT, 'data/snapshots', name);
  if (!fs.existsSync(f)) return [];
  return JSON.parse(fs.readFileSync(f, 'utf8')).events || [];
}
function r01Events() { return snapEvents('snapshot_2026-12-01T0700ET.json'); }
function r02Events() { return snapEvents('snapshot_2026-12-01T1130ET.json'); }
function extras(st, cutoff) {
  const published = now || new Date().toISOString();
  const watchFile = path.join(ROOT, 'data/watch_cache/watch_log.json');
  const watch = fs.existsSync(watchFile) ? JSON.parse(fs.readFileSync(watchFile, 'utf8')) : null;
  const batchFile = path.join(ROOT, 'data/batches/04_R03-A-update-1445.json');
  const judgment_revisions = fs.existsSync(batchFile) ? (JSON.parse(fs.readFileSync(batchFile, 'utf8')).judgment_revisions || null) : null;

  const data = null;
  const pubEvents = Object.values(st.events).map(e => {
    const { _hash, _first_seen_run, _first_seen_at, _appended, ...rest } = e;
    return { ...rest, first_seen_run: _first_seen_run, first_seen_at: _first_seen_at };
  });
  const diff = diffSnapshots(r02Events().length ? r02Events() : r01Events(), pubEvents);
  diff.previous_cutoff = CUTOFF_R02;
  diff.current_cutoff = cutoff;
  diff.previous_label = 'R02 验收快照 2026-12-01 11:30 ET';
  const diffR01 = diffSnapshots(r01Events(), pubEvents);
  diffR01.previous_cutoff = CUTOFF_R01;
  return {
    prompt_version: 'R03',
    cutoff_label: extraCutoffLabel(cutoff),
    publish: {
      published_at: published,
      published_at_label: etLabel(published),
      last_full_check_label: cutoff && cutoff.indexOf('14:45') >= 0 ? '2026-12-01 14:45 ET（R03 完整核查）' : (cutoff === CUTOFF_R02 || (cutoff||'').indexOf('11:30')>=0 ? '2026-12-01 11:30 ET（R02 验收快照）' : '2026-12-01 07:00 ET（R01 快照）'),
      gap_ranges: 'UHC Revised 药品政策（含 Leqvio）缺少标准全文；MA Part B 当日修订无药品清单；其他 PBM 仍未覆盖；MFP 2028 effectuation 终稿仍未找到'
    },
    snapshot_diff: diff,
    snapshot_diff_r01: typeof diffR01 !== 'undefined' ? diffR01 : null,
    watch,
    token_usage: watch && watch.token_usage,
    usage_table: {
      build: { phase: '建设阶段（本轮 AI 任务）', model: '未提供', effort: '未提供', calls: '未提供', input_tokens: '未提供', output_tokens: '未提供', note: '平台不提供本次 AI 任务的 token 统计。程序额外调用模型 API 为 0，不能据此把整次 AI 任务写成 0 token。' },
      update: { phase: '这一次更新（R03 实跑管道）', model: '规则核验（未调用模型 API）', effort: '未提供 / 未调用', calls: 0, input_tokens: '未提供', output_tokens: '未提供', note: '范围：下载、哈希、打开原文、去重、日期和发布回读。CMS MFP ZIP 哈希未变，跳过模型复读。' },
      visitor: { phase: '访客操作（浏览、筛选、生成模板简报）', model: '无', effort: '无', calls: 0, input_tokens: 0, output_tokens: 0, note: '全部在浏览器本地完成。' }
    },
    judgment_revisions,
    spotlight: {
      event_id: 'EVT-20261201-UHC-SDUB-DEC2026',
      verify_url: 'https://www.uhcprovider.com/content/dam/provider/docs/public/resources/news/2026/sdub/med-benefit-specialty-drug-update-bulletin-december-2026.pdf#page=2',
      verify_label: '核对原文：UHC SDUB 第 2 页 Filkri / Opdualag / Vegzelma 行',
      prior_url: null,
      prior_label: '旧版对照：未检索到 11 月同名 SDUB 原文；公告以 “Add …” 表述本次新增，但不作逐期对照。',
      secondary_event_id: 'EVT-20261130-DEA-TELEMED-SPECIAL-REG',
      secondary_verify_url: 'https://public-inspection.federalregister.gov/2026-24421.pdf#page=1',
      secondary_verify_label: '核对原文：DEA 终规 PDF 第 1 页 DATES',
      secondary_prior_url: 'https://www.federalregister.gov/documents/2025/01/17/2025-01099/special-registrations-for-telemedicine-and-limited-state-telemedicine-registrations#p-197',
      secondary_prior_label: '旧版对照：2025-01-17 NPRM Nationwide PDMP Check（#p-197）'
    },
    snapshot_dir: path.join(ROOT, 'data/snapshots')
  };
}
function ingest(files) {
  const st = loadStore(storeDir);
  for (const f of files) {
    const r = ingestBatch(st, JSON.parse(fs.readFileSync(f, 'utf8')), { now: now || new Date().toISOString(), failItemIds: new Set(fail ? fail.split(',') : []) });
    console.log(`${r.run_id} ${r.batch_id} → ${r.status}`, JSON.stringify(r.counts)); r.errors.forEach(e => console.log('  ✗', e.id, e.error));
  }
  saveStore(storeDir, st); return st;
}

if (cmd === 'reset') { fs.rmSync(path.join(storeDir, 'store.json'), { force: true }); console.log('store reset'); }
else if (cmd === 'ingest') { ingest(batches()); }
else if (cmd === 'export') { const st = loadStore(storeDir); exportAll(st, outDir, appDir, CUTOFF, extras(st, CUTOFF)); console.log('exported →', outDir); }
else if (cmd === 'build') { const st = ingest(batches()); exportAll(st, outDir, appDir, CUTOFF, extras(st, CUTOFF)); console.log('exported →', outDir); }
else if (cmd === 'status') { console.log(JSON.stringify(runStatus(loadStore(storeDir)), null, 2)); }
else if (cmd === 'snapshot') {
  const name = opt('--name', 'snapshot_2026-12-01T1130ET');
  const st = loadStore(storeDir);
  const dir = path.join(ROOT, 'data/snapshots'); fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(storeDir, 'store.json'), path.join(dir, name + '.store.json'));
  const extra = extras(st, CUTOFF); extra.snapshot_name = name;
  exportAll(st, outDir, appDir, CUTOFF, extra);
  console.log('snapshot saved', name);
}
else if (cmd === 'restore') {
  const src = opt('--from', path.join(ROOT, 'data/snapshots/snapshot_2026-12-01T0700ET.store.json'));
  if (!fs.existsSync(src)) { console.error('missing', src); process.exit(1); }
  fs.mkdirSync(storeDir, { recursive: true });
  fs.copyFileSync(src, path.join(storeDir, 'store.json'));
  console.log('restored store from', src);
}
else if (cmd === 'watch') {
  const baseline = opt('--baseline', path.join(ROOT, 'data/watch_cache/last_manifest.json'));
  const m = runWatch({ baseline, cutoff_note: opt('--note', null) });
  console.log(JSON.stringify({ ran_at_et: m.ran_at_et, counts: m.counts, token_usage: m.token_usage }, null, 2));
}
else { console.log('commands: build | ingest | export | status | reset | snapshot | restore | watch'); process.exit(cmd ? 1 : 0); }
