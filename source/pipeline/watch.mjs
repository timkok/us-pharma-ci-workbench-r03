#!/usr/bin/env node
/** Daily source watcher: download, hash, diff, and skip the model when a file is unchanged.
 *  No model is called. Token fields are recorded as 未提供 / 0.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAT = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'sources_catalog.json'), 'utf8'));
const CACHE = path.join(ROOT, 'data/watch_cache');
const STATE = path.join(CACHE, 'last_manifest.json');

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const etNow = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (ds, n) => new Date(Date.UTC(+ds.slice(0,4), +ds.slice(5,7)-1, +ds.slice(8,10)) + n*86400000).toISOString().slice(0,10);

function extractList(kind, buf, url) {
  const text = buf.toString('utf8');
  if (kind === 'html-list') {
    const t = text.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '\n');
    const lines = t.split(/\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const items = [];
    for (let i = 0; i < lines.length; i++) {
      if (/(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d{2}/.test(lines[i])) {
        const nxt = lines.slice(i + 1, i + 6).find(x => x.length > 20) || '';
        items.push(lines[i] + ' | ' + nxt);
      }
    }
    return { content_hash: sha256(items.join('\n')), preview: items.slice(0, 12), item_count: items.length };
  }
  if (kind === 'json-docs') {
    let j; try { j = JSON.parse(text); } catch { return { content_hash: sha256(buf), preview: ['JSON 解析失败'], item_count: 0 }; }
    const rows = (j.results || []).map(d => [d.document_number || d.filed_at, d.title, d.publication_date || d.filed_at].join(' | '));
    return { content_hash: sha256(rows.join('\n')), preview: rows.slice(0, 15), item_count: (j.count ?? rows.length) };
  }
  if (kind === 'html') {
    const hrefs = [...text.matchAll(/href="([^"]+)"/g)].map(m => m[1]).filter(h => /newsroom|press|announcement|negotiat|medicaid|medicare/i.test(h));
    return { content_hash: sha256(hrefs.sort().join('\n')), preview: hrefs.slice(0, 10), item_count: hrefs.length, bytes: buf.length };
  }
  return { content_hash: sha256(buf), preview: [`binary ${buf.length} bytes`], item_count: 1, bytes: buf.length };
}

function resolveUrl(u) {
  const today = etNow();
  return u.replace('AUTO_MINUS_7', addDays(today, -7));
}

function curl(url, dest) {
  execFileSync('curl', ['-sS', '-L', '--max-time', '60', '-o', dest, '-w', '%{http_code}', url], { encoding: 'utf8' });
  // curl -w writes the code to stdout; execFileSync returns it
}

export function runWatch(opts = {}) {
  fs.mkdirSync(CACHE, { recursive: true });
  const prev = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { sources: {} };
  const baseline = opts.baseline && fs.existsSync(opts.baseline) ? JSON.parse(fs.readFileSync(opts.baseline, 'utf8')) : prev;
  const nowISO = opts.now || new Date().toISOString();
  const results = [];
  let skipped = 0, changed = 0, failed = 0, modelCalls = 0;
  for (const s of CAT.sources) {
    const url = resolveUrl(s.url);
    const raw = path.join(CACHE, s.id + '.raw');
    const rec = { id: s.id, name: s.name, url, kind: s.kind, status: 'ok' };
    try {
      const code = execFileSync('curl', ['-sS','-g','-L','--max-time','60','-o', raw, '-w', '%{http_code}', url], { encoding: 'utf8' }).trim();
      rec.http = Number(code);
      if (rec.http >= 400) throw new Error('HTTP ' + rec.http);
      const buf = fs.readFileSync(raw);
      rec.bytes = buf.length;
      rec.file_hash = sha256(buf);
      const ex = extractList(s.kind, buf, url);
      rec.content_hash = ex.content_hash;
      rec.preview = ex.preview;
      rec.item_count = ex.item_count;
      const last = (baseline.sources || {})[s.id];
      const cmp = opts.compareField === 'file' ? 'file_hash' : 'content_hash';
      // For binary, file_hash is the content; for html, content_hash ignores chrome
      const use = s.kind === 'binary' ? rec.file_hash : rec.content_hash;
      const prevHash = last && (s.kind === 'binary' ? last.file_hash : last.content_hash);
      if (prevHash && prevHash === use) {
        rec.change = 'unchanged';
        rec.skip_model = true;
        rec.reason = '内容哈希与对照快照相同，跳过模型复读，同时记入“已检查、无变化”';
        skipped++;
      } else if (!prevHash) {
        rec.change = 'first_seen';
        rec.skip_model = false;
        rec.reason = '没有对照哈希（首次纳入监视）。本程序只定位变化，不调用模型。';
        changed++;
      } else {
        rec.change = 'changed';
        rec.skip_model = false;
        rec.reason = '内容哈希变化，已留下新哈希与条目预览，供规则核验或人工对照；不自动升级到模型。';
        rec.previous_hash = prevHash;
        changed++;
      }
    } catch (err) {
      rec.status = 'failed';
      rec.error = String(err.message || err);
      rec.change = 'fetch_failed';
      rec.skip_model = true;
      failed++;
    }
    results.push(rec);
  }
  const manifest = {
    ran_at: nowISO,
    ran_at_et: new Intl.DateTimeFormat('zh-CN', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(nowISO)) + ' ET',
    cutoff_note: opts.cutoff_note || null,
    counts: { sources: CAT.sources.length, unchanged: skipped, changed_or_new: changed, failed },
    token_usage: {
      model: '规则核验（平台无法确认轻量模型或低推理强度，未调用模型）',
      effort: '未提供 / 未调用',
      calls: modelCalls,
      input_tokens: '未提供',
      output_tokens: '未提供'
    },
    sources: Object.fromEntries(results.map(r => [r.id, r]))
  };
  fs.writeFileSync(path.join(CACHE, 'watch_log.json'), JSON.stringify(manifest, null, 1));
  if (!opts.dryWriteState) fs.writeFileSync(STATE, JSON.stringify(manifest, null, 1));
  return manifest;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--baseline');
  const baseline = i > 0 ? process.argv[i + 1] : STATE;
  const m = runWatch({ baseline, cutoff_note: process.argv.includes('--r02-demo') ? 'R02 实跑：对照 R01 07:00 已保存的哈希/内容' : null });
  console.log(JSON.stringify({ ran_at_et: m.ran_at_et, counts: m.counts, token_usage: m.token_usage, changes: Object.values(m.sources).map(s => [s.id, s.change, s.skip_model, s.http || s.error]) }, null, 2));
}
