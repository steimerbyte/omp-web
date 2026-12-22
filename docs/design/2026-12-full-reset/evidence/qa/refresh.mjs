#!/usr/bin/env node
// Refresh raw-<slug>.json metadata (files, token pairs, criteria, snapshotHash) without
// re-running the browser, PROVIDED the runtime-relevant files (html/css/js/fonts/png/manifest)
// are unchanged since the last browser validation. Prints "needs rerun" otherwise.
import fs from 'node:fs';
import path from 'node:path';
import { analyzeTokenPairs, computeCriteria, summarizeRuntime, summarizeConceptMd, summarizeChecks, collectManifestPngMeta, runtimeSnapshotDir, snapshotDir, conceptsRoot, SLUGS } from './qa.mjs';

const scratchDir = '/tmp/omp-web-reset/qa-scratch';
function stat(f) { try { const s = fs.statSync(f); return { exists: true, bytes: s.size, mtime: s.mtime.toISOString() }; } catch { return { exists: false, bytes: 0 }; } }
function readJsonMeta(f) {
  try { const raw = fs.readFileSync(f, 'utf8'); JSON.parse(raw); return { exists: true, bytes: Buffer.byteLength(raw), valid: true, error: null }; }
  catch (e) { return { exists: e.code !== 'ENOENT', bytes: 0, valid: false, error: e.code === 'ENOENT' ? 'missing' : e.message.slice(0, 140) }; }
}
for (const slug of SLUGS) {
  const rawFile = path.join(scratchDir, `raw-${slug}.json`);
  if (!fs.existsSync(rawFile)) continue;
  let raw;
  try { raw = JSON.parse(fs.readFileSync(rawFile, 'utf8')); } catch (e) { console.log(`${slug}: unreadable raw (${e.message})`); continue; }
  const dir = path.join(conceptsRoot, slug);
  const curRuntime = runtimeSnapshotDir(dir);
  if (raw.runtimeHash && raw.runtimeHash !== curRuntime) {
    console.log(`${slug}: RUNTIME CHANGED (${raw.runtimeHash.slice(0, 8)} -> ${curRuntime.slice(0, 8)}) -> needs rerun`);
    continue;
  }
  const conceptMd = path.join(dir, 'CONCEPT.md');
  let conceptText = '';
  try { conceptText = fs.readFileSync(conceptMd, 'utf8'); } catch {}
  const manifest = readJsonMeta(path.join(dir, 'manifest.json'));
  const checks = readJsonMeta(path.join(dir, 'checks.json'));
  raw.files = {
    conceptMd: { ...stat(conceptMd), headings: conceptText.split('\n').filter((l) => /^#{1,3}\s/.test(l)).slice(0, 12).map((l) => l.trim().slice(0, 100)) },
    indexHtml: stat(path.join(dir, 'index.html')),
    manifest, checks,
  };
  raw.filesComplete = raw.files.conceptMd.exists && raw.files.indexHtml.exists && manifest.exists && checks.exists && manifest.valid && checks.valid;
  raw.conceptSummary = summarizeConceptMd(conceptText, dir);
  // refresh checks/manifest cross-info from disk (non-runtime metadata)
  let checksJson = null, manifestJson = null;
  try { checksJson = JSON.parse(fs.readFileSync(path.join(dir, 'checks.json'), 'utf8')); } catch {}
  try { manifestJson = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch {}
  raw.checksCrossCheck = {
    checksClaims: checksJson && checks.valid ? summarizeChecks(checksJson) : null,
    manifestPngsListed: manifestJson && manifest.valid ? [...collectManifestPngMeta(manifestJson).keys()] : [],
  };
  raw.tokenPairCheck = analyzeTokenPairs(slug);
  // PNG freshness: do the screenshots postdate the newest html/css/js? (mtime heuristic)
  try {
    let newestCode = 0, newestCodeFile = null, newestPng = 0, oldestPngMs = null;
    const walkCode = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (e.name !== 'png') walkCode(p); continue; }
        if (!/\.(html|css|js)$/i.test(e.name)) continue;
        const ms = fs.statSync(p).mtimeMs;
        if (ms > newestCode) { newestCode = ms; newestCodeFile = path.relative(dir, p); }
      }
    };
    walkCode(dir);
    const pngDir = path.join(dir, 'png');
    if (fs.existsSync(pngDir)) {
      for (const e of fs.readdirSync(pngDir)) {
        if (!/\.png$/i.test(e)) continue;
        const ms = fs.statSync(path.join(pngDir, e)).mtimeMs;
        if (ms > newestPng) newestPng = ms;
        if (oldestPngMs === null || ms < oldestPngMs) oldestPngMs = ms;
      }
    }
    raw.pngFreshness = {
      newestCodeAt: newestCode ? new Date(newestCode).toISOString() : null,
      newestCodeFile,
      newestPngAt: newestPng ? new Date(newestPng).toISOString() : null,
      oldestPngAt: oldestPngMs ? new Date(oldestPngMs).toISOString() : null,
      stale: !!(newestCode && newestPng && newestCode > newestPng),
    };
  } catch (e) { raw.pngFreshness = { error: e.message.slice(0, 120) }; }
  if (raw.runtime && raw.runtime.loads && raw.runtime.loads.length) {
    try { raw.runtime.summary = summarizeRuntime(raw); } catch (e) { console.log(`${slug}: summarizeRuntime failed: ${e.message}`); }
  }
  raw.criteria = computeCriteria(raw, raw.runtime && raw.runtime.summary && raw.runtime.loads.length ? raw.runtime.summary : null);
  raw.snapshotHash = snapshotDir(dir);
  raw.runtimeHash = curRuntime;
  raw.refreshedAt = new Date().toISOString();
  fs.writeFileSync(rawFile, JSON.stringify(raw, null, 2));
  console.log(`${slug}: refreshed overall=${raw.criteria.overall ? 'PASS' : 'FAIL'} files=${raw.criteria.files} tokenPairs=${raw.tokenPairCheck.available ? raw.tokenPairCheck.pairs.length + '/' + raw.tokenPairCheck.failCount + ' fails' : 'n/a'}`);
}
