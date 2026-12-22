#!/usr/bin/env node
// Independent QA validator for Item #114 concepts (omp-web full design reset): Atelier v2 + atelier-original-mosaik.
// Scope: selected concept dir (--concept <slug>, default atelier-v2) as delivered on disk
// + evidence/original-layout/layout-contract.json + root gallery (Atelier v2 only, if already updated).
// Writes ONLY inside evidence/qa/atelier-v2/** (plus /tmp scratch if needed).
// Usage (from repo root):
//   flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs'
//   ... --concept atelier-original-mosaik  (writes results-mosaik.json, control PNGs to png-mosaik/)
//   ... --no-shots  (skip control screenshots)
//   ... --no-gallery (skip root gallery check)
// Exit code 0 if harness ran (verdict is in results.json/results-mosaik.json + combined checks.json), 1 on fatal harness error.

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import { analyzePng } from './png-stats.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RESET_ROOT = path.resolve(HERE, '../../..');
const REPO_ROOT = path.resolve(RESET_ROOT, '../../..');
const CLI_CONCEPT = (() => { const a = process.argv.slice(2); const i = a.indexOf('--concept'); return i >= 0 && a[i + 1] ? a[i + 1] : 'atelier-v2'; })();
const CONCEPT_SLUG = CLI_CONCEPT;
const IS_V2 = CONCEPT_SLUG === 'atelier-v2';
const IS_MOSAIK = /mosaik/i.test(CONCEPT_SLUG);
const OUT_KEY = IS_V2 ? 'v2' : (CONCEPT_SLUG.replace(/^atelier-(?:original-)?/, '') || CONCEPT_SLUG);
const RESULTS_FILE = IS_V2 ? 'results.json' : `results-${OUT_KEY}.json`;
const CONCEPT_DIR = path.resolve(process.env.QA_CONCEPT_DIR || path.join(RESET_ROOT, 'concepts', CONCEPT_SLUG));
const CONTRACT_FILE = path.resolve(process.env.QA_CONTRACT_FILE || path.join(RESET_ROOT, 'evidence/original-layout/layout-contract.json'));
const OUT_DIR = HERE;
const SHOT_DIR = path.join(HERE, IS_V2 ? 'png' : `png-${OUT_KEY}`);

const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900, kind: 'desktop' },
  { name: '1024x768', width: 1024, height: 768, kind: 'tablet' },
  { name: '390x844', width: 390, height: 844, kind: 'mobile' },
];
const THEMES = ['dark', 'light'];
const CORE_SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login', 'scheduled'];
const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findChrome() {
  const p = CHROME_CANDIDATES.find((c) => { try { return fs.existsSync(c); } catch { return false; } });
  if (!p) throw new Error('No Chrome/Chromium binary found; set CHROME_BIN');
  return p;
}
function loadPlaywright() {
  const require = createRequire(path.join(REPO_ROOT, 'package.json'));
  return require('playwright-core');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256File = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const normLower = (s) => norm(s).toLowerCase();
// Folding for label comparison: case, umlauts, ellipsis, quotes (contract uses ASCII transliterations & "…")
const foldLabel = (s) => normLower(s)
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/…/g, '...').replace(/[’‘`]/g, "'").replace(/[“”]/g, '"')
  .trim();
// Abstract contract descriptors (not literal button text) → regex tested against observed control/text labels.
// Keys are folded expected labels.
const LABEL_ALIAS_SRC = {
  'Theme-Umschalter': /theme|farbschema|dunkel.*hell|hell.*dunkel/i,
  'Session-Werkzeuge': /sitzungsaktionen|session-werkzeuge|werkzeuge|session tools/i,
  'Token/Kosten/Kontext': /\b\d+k\b|token|\$\s*\d|kosten|128k|kontext/i,
  'Panel-Toggle': /dateibereich (ein|aus)blenden|panel[- ]?toggle/i,
  'Kebab (…)': /weitere aktionen|kebab|…\s*f(ü|ue)r|aufgabenaktionen|task menu/i,
  'Oeffnen →': /(ö|oe)ffnen\s*→/i,
  'Telemetrie CPU/RAM/GPU': /cpu\s*\d+%|ram\s*\d+%|gpu\s*\d+%|telemetrie/i,
  '×': /(^|\s)×(\s|$)|close settings/i,
  'SHOW': /^show$|anzeigen/i,
  '← Login': /zur(ü|ue)ck zum login|login/i,
  '‹': /^zur(ü|ue)ck$|^vorherige?r?$|^‹$/i,
  '›': /^weiter$|^n(ä|ae)chste?r?$|^›$/i,
  'STATS': /^stats?$|^statistik$/i,
};
const LABEL_ALIASES = Object.fromEntries(Object.entries(LABEL_ALIAS_SRC).map(([k, v]) => [foldLabel(k), v]));
// Abstract contract entries satisfied by DOM markers collected in collectScreenLabels()
const MARKER_ALIASES = {
  '+ (pro Tag)': 'calAdds',
  'Event-Chip': 'calChips',
  'Event-Block': 'calEvs',
  'Wochenkopf': 'wkHead',
  'Kebab (…)' : 'taskKebabs',
  'Meta naechster/letzter Lauf': 'taskMeta',
  'Skill-Toggle': 'skillToggles',
  'Theme-Auswahl': 'themeCards',
};
const MARKER_ALIASES_FOLDED = Object.fromEntries(Object.entries(MARKER_ALIASES).map(([k, v]) => [foldLabel(k), v]));
// Contract screen keys (layout-contract.json buttonLabels) → v2 URL screen ids used for label observation
const CONTRACT_SCREEN_TO_V2 = {
  'chat-session': ['chat'],
  'chat-empty': ['chat-empty'],
  'explorer-file-open': ['explorer-file-open'],
  'calendar-month': ['calendar'],
  'calendar-week': ['calendar-week'],
  'calendar-day': ['calendar-day'],
  'calendar-day-sheet': ['calendar-day-sheet'],
  'calendar-event-dialog': ['calendar-event-dialog'],
  'scheduled': ['scheduled'],
  'projects': ['projects'],
  'skills': ['skills'],
  'newsletter': ['newsletter'],
  'stats': ['stats'],
  'settings-models': ['settings-models'],
  'settings-themes': ['settings-themes'],
  'login': ['login'],
  'recover': ['recover'],
  'mobile-nav-grid': ['mobile-nav-grid'],
  'sidebar-drawer': ['sidebar-drawer'],
};

function parseArgs(argv) {
  // Root-gallery verification is deferred to the follow-up order (--gallery-check); default = AUSSTEHEND.
  const out = { shots: true, gallery: false, quick: false, concept: CONCEPT_SLUG };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-shots') out.shots = false;
    else if (a === '--no-gallery') out.gallery = false;
    else if (a === '--gallery-check') out.gallery = true;
    else if (a === '--quick') out.quick = true;
    else if (a === '--concept') { out.concept = argv[++i] || CONCEPT_SLUG; }
  }
  return out;
}

// ---------- local static server (127.0.0.1 only) ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
};
function startServer(rootDir) {
  const root = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/favicon.ico') {
        const fav = path.join(root, 'favicon.ico');
        if (!fs.existsSync(fav)) { res.writeHead(204); res.end(); return; }
      }
      let abs = path.normalize(path.join(root, rel));
      if (abs !== root && !abs.startsWith(root + path.sep)) { res.writeHead(403); res.end('forbidden'); return; }
      let st;
      try { st = fs.statSync(abs); } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
      if (st.isDirectory()) {
        const idx = path.join(abs, 'index.html');
        try { st = fs.statSync(idx); abs = idx; } catch { res.writeHead(404); res.end('no index'); return; }
      }
      const ext = path.extname(abs).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(abs).pipe(res);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('server error');
    }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, root }));
  });
}

// ---------- static checks ----------
function readJson(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    return { exists: true, bytes: Buffer.byteLength(raw), valid: true, json: JSON.parse(raw), raw, error: null };
  } catch (e) {
    let bytes = 0, exists = false;
    try { bytes = fs.statSync(file).size; exists = true; } catch {}
    if (e.code === 'ENOENT') return { exists: false, bytes: 0, valid: false, json: null, raw: '', error: 'missing' };
    return { exists, bytes, valid: false, json: null, raw: '', error: e.message.slice(0, 200) };
  }
}
function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, exts, out);
    else if (!exts || exts.some((x) => p.toLowerCase().endsWith(x))) out.push(p);
  }
  return out;
}

function scanSources(conceptDir) {
  const files = walkFiles(conceptDir, ['.html', '.htm', '.css', '.js', '.mjs', '.json', '.md', '.txt', '.svg']).sort();
  const codeFiles = files.filter((f) => /\.(html?|css|m?js|json|svg)$/i.test(f));
  const external = [];
  const secrets = [];
  const OATH_NS_ALLOW = /^https?:\/\/www\.w3\.org\//i;
  const LOCAL_OK = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+|:\$\{[A-Za-z0-9_]*)?(\/|$)/i;
  let toolingSkipped = 0;
  for (const f of files) {
    let text = '';
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const rel = path.relative(conceptDir, f);
    // Build/verify tool scripts (render.mjs, verify.mjs) are not shipped runtime sources:
    // their localhost server URLs and synthetic test slugs (sk-…) are not external URLs/secrets.
    if (/(^|\/)(render|verify)\.mjs$/.test(rel)) { toolingSkipped++; continue; }
    const isCode = codeFiles.includes(f);
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const re = /https?:\/\/[^\s"'`<>)\]}]+/gi;
      let m;
      while ((m = re.exec(line))) {
        const u = m[0];
        if (LOCAL_OK.test(u) || OATH_NS_ALLOW.test(u)) continue;
        const ctx = line.slice(Math.max(0, m.index - 30), Math.min(line.length, m.index + u.length + 30)).trim();
        external.push({ file: rel, line: i + 1, url: u.slice(0, 160), code: isCode, context: ctx.slice(0, 140) });
      }
    }
    if (isCode) {
      // resource/link attributes with protocol-relative URLs
      const relRe = /(?:src|href|action)\s*=\s*["'](\/\/[^"']+)["']/gi;
      let m;
      while ((m = relRe.exec(text))) {
        const line = text.slice(0, m.index).split('\n').length;
        external.push({ file: rel, line, url: m[1].slice(0, 160), code: true, context: 'protocol-relative attribute' });
      }
    }
    const secretPatterns = [
      // Real key shapes only: legacy alnum-only sk-… (>=20) or prefixed sk-proj-/svcacct-/admin- keys.
      // Hyphenated test-state slug "sk-dialog-open-…" in checks.json is not a key.
      ['openai-key', /\bsk-(?:proj-|svcacct-|admin-)[A-Za-z0-9_-]{20,}|\bsk-[A-Za-z0-9]{20,}\b/g],
      ['aws-key', /AKIA[0-9A-Z]{16}/g],
      ['github-token', /gh[pousr]_[A-Za-z0-9]{20,}/g],
      ['slack-token', /xox[baprs]-[A-Za-z0-9-]{10,}/g],
      ['google-api-key', /AIza[0-9A-Za-z_-]{30,}/g],
      ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g],
      ['bearer-token', /Bearer\s+[A-Za-z0-9._-]{20,}/g],
      ['password-literal', /(?:password|passwort|secret|api[_-]?key|token)\s*[:=]\s*["'][^"'\s]{8,}["']/gi],
    ];
    for (const [kind, re] of secretPatterns) {
      let m;
      while ((m = re.exec(text))) {
        const line = text.slice(0, m.index).split('\n').length;
        secrets.push({ file: rel, line, kind, sample: m[0].slice(0, 24) + '…' });
      }
    }
  }
  return { filesScanned: files.length, toolingSkipped, external, secrets };
}

async function validatePngs(conceptDir, manifestJson) {
  const pngDir = path.join(conceptDir, 'png');
  const files = fs.existsSync(pngDir) ? walkFiles(pngDir, ['.png']).sort() : [];
  const byBase = new Map();
  for (const f of files) byBase.set(path.basename(f), f);
  // manifest-listed screenshots (array under screenshots/images/pngs; generic scan for .png strings)
  const listed = [];
  const seen = new Set();
  const visit = (obj, ctx) => {
    if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
    seen.add(obj);
    if (Array.isArray(obj)) { for (const it of obj) visit(it, ctx); return; }
    const pngKey = Object.entries(obj).find(([, v]) => typeof v === 'string' && /\.png$/i.test(v));
    if (pngKey) {
      listed.push({
        file: pngKey[1],
        raw: obj,
        width: typeof obj.width === 'number' ? obj.width : null,
        height: typeof obj.height === 'number' ? obj.height : null,
        bytes: typeof obj.bytes === 'number' ? obj.bytes : null,
        screen: obj.screen || obj.view || obj.state || null,
        theme: obj.theme || null,
        viewport: obj.viewport || obj.viewportPx || null,
      });
    }
    for (const [, v] of Object.entries(obj)) if (v && typeof v === 'object') visit(v, ctx);
  };
  if (manifestJson) visit(manifestJson, 'manifest');
  const listedBases = new Set(listed.map((l) => path.basename(l.file)));
  const items = [];
  const names = [...new Set([...files.map((f) => path.basename(f)), ...listed.map((l) => path.basename(l.file))])].sort();
  for (const base of names) {
    const abs = byBase.get(base);
    const listedEnt = listed.find((l) => path.basename(l.file) === base) || null;
    if (!abs) {
      items.push({ file: `png/${base}`, exists: false, listed: !!listedEnt, error: 'missing file' });
      continue;
    }
    const st = await analyzePng(abs);
    const dimsMatchDecoder = st.width === st.metaWidth && st.height === st.metaHeight && !st.error;
    const dimsMatchManifest = !listedEnt || ((listedEnt.width == null || listedEnt.width === st.width) && (listedEnt.height == null || listedEnt.height === st.height));
    const bytesMatchManifest = !listedEnt || listedEnt.bytes == null || listedEnt.bytes === st.bytes;
    const sha256 = sha256File(abs);
    const expectViewport = listedEnt && listedEnt.viewport ? String(listedEnt.viewport) : null;
    const dimsOk = st.width > 0 && st.height > 0 && dimsMatchDecoder;
    items.push({
      file: `png/${base}`,
      exists: true,
      listed: !!listedEnt,
      bytes: st.bytes,
      sha256,
      width: st.width, height: st.height,
      metaWidth: st.metaWidth, metaHeight: st.metaHeight,
      dimsMatchDecoder, dimsMatchManifest, bytesMatchManifest,
      viewport: expectViewport,
      meanLum: st.meanLum, stddevLum: st.stddevLum, uniqueQuantColors: st.uniqueQuantColors,
      dominantShare: st.dominantShare, blank: st.blank === true, blankReason: st.blankReason || null,
      error: st.error || null,
      nonEmpty: st.exists && st.bytes > 10000 && !st.blank && !st.error,
      dimsOk,
    });
  }
  const missingListed = listed.filter((l) => !byBase.has(path.basename(l.file))).map((l) => l.file);
  const errors = items.filter((i) => i.exists && (i.error || i.blank || !i.dimsOk || !i.dimsMatchManifest || !i.bytesMatchManifest));
  const empty = items.filter((i) => i.exists && !i.nonEmpty);
  const requiredDesktopChatDark = items.find((i) => i.file === 'png/desktop-chat-dark.png');
  // Required screenshots = every PNG listed in the concept's own manifest (not a hard-coded count/file).
  return {
    dirExists: fs.existsSync(pngDir),
    count: items.length,
    listedCount: listed.length,
    listedUniqueCount: listedBases.size,
    unlistedCount: items.filter((i) => !i.listed).length,
    missingListed,
    requiredDesktopChatDark: requiredDesktopChatDark ? requiredDesktopChatDark.file : null,
    items,
    errors,
    empty,
    pass: items.length > 0 && listedBases.size > 0 && missingListed.length === 0 && errors.length === 0 && empty.length === 0,
  };
}

function sha256Artifacts(conceptDir) {
  const core = ['index.html', 'styles.css', 'app.js', 'fonts.css', 'manifest.json', 'checks.json', 'CONCEPT.md', 'render.mjs', 'verify.mjs'];
  const out = {};
  for (const rel of core) {
    const f = path.join(conceptDir, rel);
    if (fs.existsSync(f)) {
      const st = fs.statSync(f);
      out[rel] = { bytes: st.size, sha256: sha256File(f) };
    }
  }
  for (const f of walkFiles(conceptDir, ['.css', '.js', '.mjs', '.html', '.json', '.md', '.woff2'])) {
    const rel = path.relative(conceptDir, f);
    if (out[rel] || rel.startsWith('png/')) continue;
    const st = fs.statSync(f);
    out[rel] = { bytes: st.size, sha256: sha256File(f) };
  }
  return out;
}

// ---------- in-page shared helpers ----------
function readThemeInPage() {
  const html = document.documentElement, body = document.body;
  let attr = html.getAttribute('data-theme') || (body && body.getAttribute('data-theme')) || '';
  if (!attr) {
    const m = `${html.className || ''} ${body ? body.className || '' : ''}`.match(/\b(dark|light)\b/);
    if (m) attr = m[1];
  }
  const parse = (str) => {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(String(str || ''));
    if (!m) return null;
    let a = 1;
    if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  let bg = null;
  for (const el of [body, html]) {
    if (!el) continue;
    const c = parse(getComputedStyle(el).backgroundColor);
    if (c && c.a > 0.5) { bg = c; break; }
  }
  const L = bg ? lum(bg) : null;
  const inferred = attr === 'dark' || attr === 'light' ? attr : (L == null ? null : (L < 0.4 ? 'dark' : 'light'));
  return {
    attr: attr || null,
    htmlClass: html.className || '',
    bg: bg ? `rgb(${bg.r}, ${bg.g}, ${bg.b})` : null,
    lum: L == null ? null : +L.toFixed(3),
    inferred,
  };
}

function collectPageData(opts) {
  const docEl = document.documentElement;
  const out = {
    title: document.title,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    scrollWidth: docEl.scrollWidth,
    scrollHeight: docEl.scrollHeight,
    bodyScrollWidth: document.body ? document.body.scrollWidth : 0,
    overflowX: docEl.scrollWidth > window.innerWidth + 1,
    overflowPx: Math.max(0, docEl.scrollWidth - window.innerWidth),
  };
  const canvas = document.createElement('canvas');
  canvas.width = 2; canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const colorCache = new Map();
  function parseColor(str) {
    if (str === null || str === undefined) return { r: 0, g: 0, b: 0, a: 0 };
    const key = String(str).trim();
    if (colorCache.has(key)) return colorCache.get(key);
    let res;
    if (!key || key === 'transparent' || key === 'none') res = { r: 0, g: 0, b: 0, a: 0 };
    else {
      const m = /^rgba?\(\s*([0-9.]+)(?:\s*,\s*|\s+)([0-9.]+)(?:\s*,\s*|\s+)([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/.exec(key);
      if (m) {
        let a = 1;
        if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        res = { r: +m[1], g: +m[2], b: +m[3], a };
      } else {
        try {
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1, 1);
          ctx.fillStyle = '#000000'; ctx.fillRect(1, 0, 1, 1);
          ctx.fillStyle = '#000000';
          ctx.fillStyle = key;
          ctx.fillRect(0, 0, 1, 1);
          ctx.fillRect(1, 0, 1, 1);
          const d = ctx.getImageData(0, 0, 2, 1).data;
          const cw = [d[0], d[1], d[2]];
          const cb = [d[4], d[5], d[6]];
          const aEst = 1 - ((cw[0] - cb[0]) + (cw[1] - cb[1]) + (cw[2] - cb[2])) / (3 * 255);
          const a = Math.max(0, Math.min(1, aEst));
          if (a < 0.006) res = { r: 0, g: 0, b: 0, a: 0 };
          else res = {
            r: Math.max(0, Math.min(255, cb[0] / a)),
            g: Math.max(0, Math.min(255, cb[1] / a)),
            b: Math.max(0, Math.min(255, cb[2] / a)),
            a: Math.round(a * 1000) / 1000,
          };
        } catch (e) { res = { r: 0, g: 0, b: 0, a: 0 }; }
      }
    }
    colorCache.set(key, res);
    return res;
  }
  function composite(bg, fg) {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a <= 0) return { r: 255, g: 255, b: 255, a: 1 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a,
    };
  }
  function relLum(c) {
    const f = (v) => { v = v / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) {
    const l1 = relLum(a), l2 = relLum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function hexOf(c) {
    const h = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
    return '#' + h(c.r) + h(c.g) + h(c.b);
  }
  function cssEsc(s) {
    if (window.CSS && CSS.escape) return CSS.escape(s);
    return String(s).replace(/[^a-zA-Z0-9_-]/g, '_');
  }
  function selectorFor(el) {
    if (!el || el.nodeType !== 1) return '';
    const tag = el.tagName.toLowerCase();
    let s = tag;
    if (el.id) s += '#' + cssEsc(el.id);
    const cls = (typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || '')
      .trim().split(/\s+/).filter((c) => c && !c.startsWith('__')).slice(0, 2);
    if (cls.length) s += '.' + cls.map(cssEsc).join('.');
    const aria = el.getAttribute('aria-label');
    if (aria) s += `[aria-label="${String(aria).slice(0, 24).replace(/"/g, '')}"]`;
    if (!el.id && !cls.length) {
      let i = 1, sib = el;
      while ((sib = sib.previousElementSibling)) if (sib.tagName === el.tagName) i++;
      s += `:nth-of-type(${i})`;
    }
    return s;
  }
  window.__qaSel = selectorFor;

  function isExcluded(el) {
    return !!el.closest('script,style,noscript,template,head,title,meta,link');
  }
  function hiddenByA11y(el) {
    return !!el.closest('[aria-hidden="true"]') || !!el.closest('[inert]');
  }
  function hasOpenOverlay() {
    const sels = ['[role="dialog"]', '[aria-modal="true"]', '.settings-modal', '.event-dialog', '.day-sheet', '.lightbox', '.mobile-nav-grid', '.quick-search', '.modal-backdrop'];
    for (const s of sels) {
      let list;
      try { list = document.querySelectorAll(s); } catch (e) { continue; }
      for (const el of list) {
        if (!styleVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight) return true;
      }
    }
    return false;
  }
  function isDecorativeHidden(el) {
    const h = el.closest('[aria-hidden="true"]');
    if (!h) return false;
    const idcls = `${h.id || ''} ${typeof h.className === 'string' ? h.className : ''}`;
    if (/watermark|brand|sprite|decor|ornament|logo|glyph/i.test(idcls)) return true;
    if (h.tagName.toLowerCase() === 'svg') return true;
    return false;
  }
  function isVisible(el) {
    if (!el || el.nodeType !== 1 || isExcluded(el)) return false;
    let opProd = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) opProd *= o;
      p = p.parentElement;
    }
    if (opProd < 0.05) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    return true;
  }
  function styleVisible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) op *= o;
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }
  function clippedRect(el, r) {
    let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    if (getComputedStyle(el).position === 'fixed') {
      return { left: x1, top: y1, right: x2, bottom: y2, width: r.width, height: r.height, visible: r.width >= 2 && r.height >= 2 };
    }
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const c = getComputedStyle(p);
      const clipX = /(hidden|clip|auto|scroll)/.test(c.overflowX);
      const clipY = /(hidden|clip|auto|scroll)/.test(c.overflowY);
      if (clipX || clipY) {
        const pr = p.getBoundingClientRect();
        if (clipX) { x1 = Math.max(x1, pr.left + p.clientLeft); x2 = Math.min(x2, pr.left + p.clientLeft + p.clientWidth); }
        if (clipY) { y1 = Math.max(y1, pr.top + p.clientTop); y2 = Math.min(y2, pr.top + p.clientTop + p.clientHeight); }
      }
      p = p.parentElement;
    }
    return { left: x1, top: y1, right: x2, bottom: y2, width: x2 - x1, height: y2 - y1, visible: x2 - x1 >= 2 && y2 - y1 >= 2 };
  }
  function horizontalClip(el) {
    let p = el.parentElement;
    while (p && p !== document.documentElement && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/(hidden|clip|auto|scroll)/.test(cs.overflowX)) return true;
      p = p.parentElement;
    }
    return false;
  }
  function behindInertOrHidden(el) {
    for (let q = el; q && q.nodeType === 1; q = q.parentElement) {
      if (q.hasAttribute('inert')) return true;
      if (q.getAttribute('aria-hidden') === 'true') return true;
    }
    return false;
  }
  function asOverlay(el) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'absolute') return null;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return null;
    const ix = Math.max(0, Math.min(r.right, window.innerWidth) - Math.max(r.left, 0));
    const iy = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
    if (ix < 4 || iy < 4) return null;
    const cover = (ix * iy) / (window.innerWidth * window.innerHeight || 1);
    const idcls = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`;
    const modalish = /overlay|drawer|scrim|backdrop|modal|dialog|sheet/i.test(idcls) || el.matches('[role="dialog"],[role="alertdialog"],[aria-modal="true"]');
    const z = parseInt(cs.zIndex, 10);
    const highZ = Number.isFinite(z) ? z : 0;
    if (!modalish && !(cover >= 0.55 && highZ >= 20)) return null;
    if (el.closest('[aria-hidden="true"]')) return null;
    return { el, cover, modalish };
  }

  // ---------- theme snapshot ----------
  function parseSimple(str) {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(String(str || ''));
    if (!m) return null;
    let a = 1;
    if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a };
  }
  {
    let attr = docEl.getAttribute('data-theme') || (document.body && document.body.getAttribute('data-theme')) || '';
    if (!attr) {
      const cm = `${docEl.className || ''} ${document.body ? document.body.className || '' : ''}`.match(/\b(dark|light)\b/);
      if (cm) attr = cm[1];
    }
    let bg = null;
    for (const el of [document.body, docEl]) {
      if (!el) continue;
      const c = parseSimple(getComputedStyle(el).backgroundColor);
      if (c && c.a > 0.5) { bg = c; break; }
    }
    const L = bg ? relLum(bg) : null;
    out.theme = {
      attr: attr || null,
      bg: bg ? `rgb(${bg.r}, ${bg.g}, ${bg.b})` : null,
      lum: L == null ? null : +L.toFixed(3),
      inferred: attr === 'dark' || attr === 'light' ? attr : (L == null ? null : (L < 0.4 ? 'dark' : 'light')),
    };
  }

  // ---------- touch targets ----------
  const INTERACTIVE_SEL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], [onclick], [tabindex]:not([tabindex="-1"])';
  out.touch = { checked: 0, excludedInlineCount: 0, excludedInline: [], violations: [] };
  const touchMin = 43.5;
  if (opts.checkTouch) {
    const seen = new Set();
    const checkTouchEl = (el) => {
      if (seen.has(el)) return;
      const original = el;
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        const cands = [el];
        const cl = el.closest('label');
        if (cl) cands.push(cl);
        if (el.id) { const fl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (fl) cands.push(fl); }
        let best = null;
        for (const c of cands) {
          if (!styleVisible(c) || hiddenByA11y(c) || getComputedStyle(c).pointerEvents === 'none') continue;
          const rr = c.getBoundingClientRect();
          if (rr.right <= 0 || rr.left >= window.innerWidth || rr.bottom <= 0 || rr.top >= window.innerHeight) continue;
          const ok = rr.width >= touchMin && rr.height >= touchMin;
          const area = rr.width * rr.height;
          if (!best || (ok && !best.ok) || (ok === best.ok && area > best.area)) best = { el: c, r: rr, ok, area };
        }
        if (best) {
          seen.add(original);
          seen.add(best.el);
          if (best.ok) return;
          el = best.el;
        }
      }
      seen.add(el);
      if (!isVisible(el) || hiddenByA11y(el)) return;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      const cs = getComputedStyle(el);
      if (cs.pointerEvents === 'none') return;
      const r = el.getBoundingClientRect();
      if (r.right <= 0 || r.left >= window.innerWidth) return;
      if (el.tagName === 'A' && cs.display.startsWith('inline')) {
        const pad = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].map((k) => parseFloat(cs[k]) || 0).reduce((a, b) => a + b, 0);
        const bg = parseColor(cs.backgroundColor);
        const bw = ['borderTopWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderRightWidth'].map((k) => parseFloat(cs[k]) || 0).reduce((a, b) => a + b, 0);
        const parentText = ((el.parentElement && el.parentElement.innerText) || '').trim().length;
        const ownText = (el.innerText || '').trim().length;
        if (pad <= 2 && bg.a < 0.05 && bw <= 1 && parentText > ownText + 10) {
          out.touch.excludedInlineCount++;
          if (out.touch.excludedInline.length < 8) out.touch.excludedInline.push({ selector: selectorFor(el), w: +r.width.toFixed(1), h: +r.height.toFixed(1), text: (el.innerText || '').trim().slice(0, 40) });
          return;
        }
      }
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio') && (r.width < 4 || r.height < 4)) return;
      out.touch.checked++;
      if (r.width < touchMin || r.height < touchMin) {
        if (out.touch.violations.length < 200) {
          out.touch.violations.push({
            selector: selectorFor(el),
            w: +r.width.toFixed(1), h: +r.height.toFixed(1),
            text: String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.value || '').trim().slice(0, 40),
          });
        }
      }
    };
    for (const el of document.querySelectorAll(INTERACTIVE_SEL)) checkTouchEl(el);
    for (const lab of document.querySelectorAll('label[for], label')) {
      const inp = lab.htmlFor ? document.getElementById(lab.htmlFor) : lab.querySelector('input[type="checkbox"], input[type="radio"]');
      if (!inp) continue;
      if (seen.has(inp) && seen.has(lab)) continue;
      const ir = inp.getBoundingClientRect();
      if (ir.width < 4 || ir.height < 4) checkTouchEl(lab);
    }
  }

  // ---------- contrast ----------
  const contrastOut = {
    nodesChecked: 0, disabledSkipped: 0, violations: [], violationCount: 0,
    uncertainCount: 0, uncertainSamples: [], pairs: [], placeholderChecked: 0,
  };
  const opacityCache = new Map();
  function opacityProduct(el) {
    if (opacityCache.has(el)) return opacityCache.get(el);
    let prod = 1, p = el;
    while (p && p.nodeType === 1) {
      const o = parseFloat(getComputedStyle(p).opacity);
      if (!Number.isNaN(o)) prod *= o;
      p = p.parentElement;
    }
    opacityCache.set(el, prod);
    return prod;
  }
  function extractGradientColors(bgImage) {
    if (!bgImage || bgImage === 'none') return null;
    if (/url\(/i.test(bgImage)) return null;
    if (!/gradient\(/i.test(bgImage)) return null;
    const re = /rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|lab\([^)]*\)|lch\([^)]*\)|color\([^)]*\)|hsla?\([^)]*\)|#[0-9a-fA-F]{3,8}/g;
    const matches = bgImage.match(re) || [];
    if (!matches.length) return null;
    const cols = [];
    for (const m of matches) {
      const c = parseColor(m);
      if (c && c.a > 0) cols.push(c);
    }
    return cols.length ? cols.slice(0, 12) : null;
  }
  function effectiveBg(el) {
    const chain = [];
    let p = el;
    while (p && p.nodeType === 1) { chain.push(p); p = p.parentElement; }
    chain.reverse();
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    let stops = null;
    let bgImageUncertain = false, backdrop = false;
    for (const node of chain) {
      const cs = getComputedStyle(node);
      const c = parseColor(cs.backgroundColor);
      if (c.a > 0) {
        bg = composite(bg, c);
        if (stops) {
          if (c.a >= 0.999) { stops = null; bgImageUncertain = false; backdrop = false; }
          else stops = stops.map((s) => composite(s, c));
        }
      }
      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        const cols = extractGradientColors(cs.backgroundImage);
        if (cols) stops = cols.map((col) => composite(bg, col));
        else bgImageUncertain = true;
      }
      if (cs.backdropFilter && cs.backdropFilter !== 'none') backdrop = true;
    }
    return { bg, stops, bgImageUncertain, backdrop };
  }
  const pairMap = new Map();
  const violMap = new Map();
  function recordPair(fgHex, bgHex, ratio, large, threshold) {
    const key = `${fgHex}|${bgHex}|${threshold}`;
    if (!pairMap.has(key)) pairMap.set(key, { fg: fgHex, bg: bgHex, ratio: +ratio.toFixed(2), threshold, count: 0 });
    pairMap.get(key).count++;
  }
  function evaluateNode({ el, text, colorStr, fontSize, fontWeight, selectorSuffix }) {
    const color = parseColor(colorStr);
    const opacity = opacityProduct(el);
    const effAlpha = color.a * opacity;
    if (effAlpha < 0.02) return;
    const eff = effectiveBg(el);
    const stops = eff.stops && eff.stops.length ? eff.stops : [eff.bg];
    const large = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const threshold = large ? 3 : 4.5;
    contrastOut.nodesChecked++;
    let minRatio = Infinity, bestRatio = -Infinity, worstBlend = null, worstBg = null, bestBlend = null, bestBg = null;
    let worstHexFg = '', worstHexBg = '', bestHexFg = '', bestHexBg = '';
    for (const sbg of stops) {
      const blend = composite(sbg, { r: color.r, g: color.g, b: color.b, a: effAlpha });
      const r = contrast(blend, sbg);
      if (r < minRatio) { minRatio = r; worstBlend = blend; worstBg = sbg; worstHexFg = hexOf(blend); worstHexBg = hexOf(sbg); }
      if (r > bestRatio) { bestRatio = r; bestBlend = blend; bestBg = sbg; bestHexFg = hexOf(blend); bestHexBg = hexOf(sbg); }
    }
    const ratio = minRatio;
    const gradient = !!(eff.stops && eff.stops.length > 1);
    const isUncertain = eff.bgImageUncertain || eff.backdrop;
    if (isUncertain) {
      recordPair(worstHexFg, worstHexBg, ratio, large, threshold);
      contrastOut.uncertainCount++;
      if (contrastOut.uncertainSamples.length < 10) {
        contrastOut.uncertainSamples.push({
          selector: selectorFor(el) + (selectorSuffix || ''), fg: worstHexFg, bg: worstHexBg, ratio: +ratio.toFixed(2),
          reason: eff.bgImageUncertain ? 'background-image url()' : 'backdrop-filter', text: text.slice(0, 40),
        });
      }
      return;
    }
    recordPair(worstHexFg, worstHexBg, ratio, large, threshold);
    let fails = ratio + 0.005 < threshold;
    if (gradient && fails) {
      if (bestRatio + 0.005 < threshold) fails = true;
      else {
        contrastOut.uncertainCount++;
        if (contrastOut.uncertainSamples.length < 10) {
          contrastOut.uncertainSamples.push({
            selector: selectorFor(el) + (selectorSuffix || ''), fg: worstHexFg, bg: worstHexBg,
            ratio: +ratio.toFixed(2), ratioBest: +bestRatio.toFixed(2), reason: 'gradient (teilweise < Soll)', text: text.slice(0, 40),
          });
        }
        return;
      }
    }
    if (fails) {
      const key = `${worstHexFg}|${worstHexBg}|${fontSize.toFixed(1)}|${fontWeight}|${threshold}`;
      if (!violMap.has(key)) {
        violMap.set(key, {
          fg: worstHexFg, bg: worstHexBg, ratio: +ratio.toFixed(2), threshold, large,
          gradient: gradient || undefined, ratioBest: gradient ? +bestRatio.toFixed(2) : undefined,
          fontSize: +fontSize.toFixed(1), fontWeight,
          selector: selectorFor(el) + (selectorSuffix || ''),
          text: text.slice(0, 48), count: 0,
        });
      }
      const v = violMap.get(key);
      v.count++;
    }
  }
  if (document.body) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest('script,style,noscript,template,head,svg,title')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el || !isVisible(el)) continue;
      if (hiddenByA11y(el) && (isDecorativeHidden(el) || hasOpenOverlay())) continue;
      if (el.closest('button[disabled], [aria-disabled="true"], input:disabled, select:disabled, textarea:disabled')) {
        contrastOut.disabledSkipped++;
        continue;
      }
      const cs = getComputedStyle(el);
      const fontSize = parseFloat(cs.fontSize) || 0;
      if (fontSize < 1) continue;
      const fwRaw = cs.fontWeight;
      const fontWeight = fwRaw === 'bold' || fwRaw === 'bolder' ? 700 : (parseInt(fwRaw, 10) || 400);
      if (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') {
        contrastOut.uncertainCount++;
        if (contrastOut.uncertainSamples.length < 10) {
          contrastOut.uncertainSamples.push({
            selector: selectorFor(el), fg: 'background-clip:text', bg: 'n/a', ratio: null,
            reason: 'background-clip:text gradient text', text: (node.nodeValue || '').trim().slice(0, 40),
          });
        }
        continue;
      }
      let colorStr = cs.color;
      if (cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color) {
        const wc = parseColor(cs.webkitTextFillColor);
        const cc = parseColor(cs.color);
        if (wc.a > 0.02 && !(wc.r === 0 && wc.g === 0 && wc.b === 0 && cc.r !== 0 && cc.g !== 0)) colorStr = cs.webkitTextFillColor;
        else if (cc.a <= 0.02 && wc.a > 0.02) colorStr = cs.webkitTextFillColor;
      }
      evaluateNode({ el, text: (node.nodeValue || '').trim(), colorStr, fontSize, fontWeight, selectorSuffix: '' });
    }
    for (const el of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
      if (!isVisible(el) || el.disabled) continue;
      const cs = getComputedStyle(el);
      let ps;
      try { ps = getComputedStyle(el, '::placeholder'); } catch (e) { continue; }
      const fontSize = parseFloat(ps.fontSize) || parseFloat(cs.fontSize) || 14;
      const fwRaw = ps.fontWeight || cs.fontWeight;
      const fontWeight = fwRaw === 'bold' ? 700 : (parseInt(fwRaw, 10) || 400);
      contrastOut.placeholderChecked++;
      evaluateNode({ el, text: 'placeholder:' + (el.getAttribute('placeholder') || ''), colorStr: ps.color, fontSize, fontWeight, selectorSuffix: '::placeholder' });
    }
  }
  contrastOut.violations = [...violMap.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 100);
  contrastOut.violationCount = [...violMap.values()].reduce((s, v) => s + v.count, 0);
  contrastOut.pairs = [...pairMap.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 25);
  out.contrast = contrastOut;

  // ---------- layout probe ----------
  const offscreen = [];
  const controls = [];
  const clippedText = [];
  let ellipsisCount = 0, clampedTextCount = 0;
  const brokenImages = [];
  const images = [];
  const overlapMap = new Map();
  const overlayEls = [];
  const overlayFindings = [];
  const overflowers = [];
  const topbars = [];
  if (document.body) {
    for (const el of document.querySelectorAll('body *')) {
      if (!styleVisible(el)) continue;
      const ov = asOverlay(el);
      if (!ov) continue;
      if (overlayEls.some((x) => x.contains(el) || el.contains(x))) continue;
      overlayEls.push(el);
      let bgTotal = 0, bgInert = 0, covered = 0, coveredInert = 0;
      const coveredSamples = [];
      for (const ctrl of document.querySelectorAll(INTERACTIVE_SEL)) {
        if (el.contains(ctrl)) continue;
        if (!styleVisible(ctrl)) continue;
        const ccs = getComputedStyle(ctrl);
        if (ccs.pointerEvents === 'none') continue;
        if (ctrl.disabled || ctrl.getAttribute('aria-disabled') === 'true') continue;
        const cr = ctrl.getBoundingClientRect();
        if (cr.width < 4 || cr.height < 4 || cr.right <= 0 || cr.left >= window.innerWidth || cr.bottom <= 0 || cr.top >= window.innerHeight) continue;
        bgTotal++;
        const inert = behindInertOrHidden(ctrl);
        if (inert) bgInert++;
        const cx = Math.min(Math.max((cr.left + cr.right) / 2, 0), window.innerWidth - 1);
        const cy = Math.min(Math.max((cr.top + cr.bottom) / 2, 0), window.innerHeight - 1);
        let isCovered = false;
        if (document.elementFromPoint) {
          const hit = document.elementFromPoint(cx, cy);
          if (hit && el.contains(hit) && !ctrl.contains(hit)) isCovered = true;
        }
        if (isCovered) {
          covered++;
          if (inert) coveredInert++;
          else if (coveredSamples.length < 6) coveredSamples.push({ selector: selectorFor(ctrl), overlaySelector: selectorFor(el) });
        }
      }
      overlayFindings.push({
        overlay: selectorFor(el),
        overlayClass: (typeof el.className === 'string' ? el.className : '').slice(0, 80),
        role: el.getAttribute('role'),
        ariaModal: el.getAttribute('aria-modal'),
        cover: +ov.cover.toFixed(2),
        backgroundControls: bgTotal,
        backgroundInert: bgInert,
        backgroundNotInert: bgTotal - bgInert,
        coveredControls: covered,
        coveredInert,
        coveredNonInert: covered - coveredInert,
        coveredNonInertSamples: coveredSamples,
      });
    }
    for (const el of document.querySelectorAll('body *')) {
      if (!isVisible(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const isInteractive = el.matches(INTERACTIVE_SEL);
      const hasDirectText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      const isMedia = el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'CANVAS';
      const visibleRect = clippedRect(el, r);
      const intentionalOffcanvas = (cs.position === 'absolute' || cs.position === 'fixed') && (r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth || r.top >= window.innerHeight);
      if ((isInteractive || hasDirectText || isMedia) && visibleRect.visible && (visibleRect.right > window.innerWidth + 2 || visibleRect.left < -2) && !intentionalOffcanvas) {
        if (!horizontalClip(el)) {
          if (offscreen.length < 25) {
            offscreen.push({
              selector: selectorFor(el),
              left: +r.left.toFixed(1), right: +r.right.toFixed(1),
              interactive: isInteractive,
              text: (el.innerText || '').trim().slice(0, 40),
            });
          }
        }
      }
      if (isInteractive && !hiddenByA11y(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true') {
        if (!(el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio'))) {
          if (cs.pointerEvents !== 'none' && r.width >= 4 && r.height >= 4 && visibleRect.visible && visibleRect.right > 0 && visibleRect.left < window.innerWidth) {
            let occludedByOverlay = false;
            const cx = (visibleRect.left + visibleRect.right) / 2, cy = (visibleRect.top + visibleRect.bottom) / 2;
            if (cx >= 0 && cx <= window.innerWidth && cy >= 0 && cy <= window.innerHeight && document.elementFromPoint) {
              const hit = document.elementFromPoint(cx, cy);
              if (hit && !el.contains(hit) && !hit.contains(el)) {
                const labOk = (hit.tagName === 'LABEL' && hit.control === el) || (el.labels && [...el.labels].some((l) => l === hit || l.contains(hit)));
                if (!labOk && overlayEls.some((ov) => !ov.contains(el) && ov.contains(hit))) occludedByOverlay = true;
              }
            }
            if (!occludedByOverlay) controls.push({ el, r: visibleRect, selector: selectorFor(el), tag: el.tagName.toLowerCase() });
          }
        }
      }
      if (hasDirectText) {
        const overX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
        const overY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
        const lineClamped = (cs.webkitLineClamp && cs.webkitLineClamp !== 'none') || (cs.lineClamp && cs.lineClamp !== 'none');
        if (cs.textOverflow === 'ellipsis' && overX) {
          if (el.scrollWidth > el.clientWidth + 2) ellipsisCount++;
        } else if (lineClamped && overY) {
          clampedTextCount++;
        } else {
          const clipX = overX && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 2;
          const clipY = overY && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 2;
          if ((clipX || clipY) && clippedText.length < 25) {
            clippedText.push({
              selector: selectorFor(el),
              cw: el.clientWidth, sw: el.scrollWidth, ch: el.clientHeight, sh: el.scrollHeight,
              clipX, clipY, text: (el.innerText || '').trim().slice(0, 40),
            });
          }
        }
      }
      // horizontal overflow inside containers (visible/hidden/clip overflow-x, non-scrollable)
      if (el !== document.body && el !== document.documentElement && r.width >= 40 && r.height >= 20) {
        if ((cs.overflowX === 'visible' || cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 4) {
          const isInteractiveOrText = isInteractive || hasDirectText || el.querySelector('button,a[href],input,textarea,select,h1,h2,h3,p');
          if (isInteractiveOrText && overflowers.length < 20) {
            overflowers.push({ selector: selectorFor(el), sw: el.scrollWidth, cw: el.clientWidth, overflowX: cs.overflowX, text: (el.innerText || '').trim().slice(0, 40) });
          }
        }
      }
    }
    // topbar probes (U1/U2)
    for (const el of document.querySelectorAll('[data-topbar], #topbar, .topbar, header, [class*="topbar"], [class*="top-bar"], [class*="mobile-top"], [role="banner"]')) {
      if (!styleVisible(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.height < 28 || r.height > 90 || r.top > 12 || r.width < 200) continue;
      if (el.closest('aside, nav') && !el.matches('header, [data-topbar], .topbar, [class*="topbar"]')) continue;
      const ctrls = [];
      for (const c of el.querySelectorAll('button, a[href], input, select, [role="button"]')) {
        if (!styleVisible(c) || hiddenByA11y(c)) continue;
        const cr = c.getBoundingClientRect();
        const vis = clippedRect(c, cr);
        ctrls.push({
          selector: selectorFor(c),
          label: String(c.innerText || c.getAttribute('aria-label') || c.getAttribute('title') || '').trim().slice(0, 40),
          x: +cr.left.toFixed(1), right: +cr.right.toFixed(1),
          offscreen: cr.left >= window.innerWidth - 1 || cr.right > window.innerWidth + 1,
          clipped: !vis.visible || vis.width < Math.min(cr.width, 4),
        });
      }
      topbars.push({
        selector: selectorFor(el),
        rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
        overflowX: cs.overflowX,
        hasOverflow: el.scrollWidth > el.clientWidth + 1,
        controls: ctrls,
      });
      if (topbars.length > 6) break;
    }
    for (let i = 0; i < controls.length; i++) {
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i], b = controls[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const la = a.el.closest('label'), lb = b.el.closest('label');
        if (la && lb && la === lb) continue;
        const x1 = Math.max(a.r.left, b.r.left), y1 = Math.max(a.r.top, b.r.top);
        const x2 = Math.min(a.r.right, b.r.right), y2 = Math.min(a.r.bottom, b.r.bottom);
        const w = x2 - x1, h = y2 - y1;
        if (w <= 2 || h <= 2) continue;
        const inter = w * h;
        const minArea = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
        if (inter / minArea > 0.25) {
          const key = [a.selector, b.selector].sort().join(' x ');
          if (!overlapMap.has(key)) overlapMap.set(key, { a: a.selector, b: b.selector, overlapPct: Math.round((inter / minArea) * 100), w: +w.toFixed(1), h: +h.toFixed(1) });
        }
      }
    }
    for (const img of document.images) {
      const info = {
        src: (img.getAttribute('src') || '').slice(0, 160),
        complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, loading: img.loading,
      };
      images.push(info);
      if (info.src && img.complete && img.naturalWidth === 0) brokenImages.push(info);
    }
  }
  out.layout = {
    offscreenCount: offscreen.length,
    offscreen,
    overlapCount: overlapMap.size,
    overlaps: [...overlapMap.values()].slice(0, 20),
    clippedCount: clippedText.length,
    clippedText,
    ellipsisCount,
    clampedCount: clampedTextCount,
    imageCount: images.length,
    brokenImages,
    pendingImages: images.filter((i) => !i.complete).length,
    overlays: overlayFindings.slice(0, 8),
    topbars,
    overflowers: overflowers.slice(0, 15),
  };

  // ---------- basic geometry detection ----------
  function rectInfo(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
  }
  function pick(selList, pred) {
    const seen = new Set();
    for (const sel of selList) {
      let list;
      try { list = document.querySelectorAll(sel); } catch (e) { continue; }
      for (const el of list) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (!styleVisible(el)) continue;
        if (pred && !pred(el)) continue;
        return el;
      }
    }
    return null;
  }
  const geo = { rail: null, sidebar: null, topbar: null, main: null, chatColumn: null, chatHistory: null };
  // rail: 72px left column
  let railEl = pick(['[data-rail]', '#rail', '.rail', 'aside.rail', 'nav.rail', '[class*="rail"]'], (el) => {
    const r = el.getBoundingClientRect();
    return r.width >= 50 && r.width <= 110 && r.height >= window.innerHeight * 0.5;
  });
  if (!railEl) {
    let best = null;
    for (const el of document.querySelectorAll('aside, nav, div, section')) {
      if (!styleVisible(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
      const r = el.getBoundingClientRect();
      if (r.left > 3 || r.width < 55 || r.width > 95 || r.height < window.innerHeight * 0.75) continue;
      if (el.querySelectorAll('button, a[href], [role="button"]').length < 3) continue;
      if (!best || r.height > best.getBoundingClientRect().height) best = el;
    }
    railEl = best;
  }
  if (railEl) geo.rail = { ...rectInfo(railEl), selector: selectorFor(railEl) };

  // sidebar: 320px column next to rail
  let sbEl = pick(['[data-sidebar]', '#sidebar', '.sidebar', 'aside.sidebar', 'aside[class*="sidebar"]', '[class*="sidebar"]'], (el) => {
    if (railEl && (railEl.contains(el) || el.contains(railEl))) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 250 && r.width <= 400 && r.height >= window.innerHeight * 0.65 && r.left >= 30;
  });
  if (!sbEl) {
    let best = null;
    for (const el of document.querySelectorAll('aside, nav, div, section')) {
      if (!styleVisible(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width < 270 || r.width > 360 || r.height < window.innerHeight * 0.65) continue;
      if (r.left < 50 || r.left > 120) continue;
      if (railEl && (railEl.contains(el) || el.contains(railEl))) continue;
      if (cs.position !== 'fixed' && cs.position !== 'absolute' && cs.position !== 'sticky' && cs.position !== 'relative') continue;
      if (el.querySelectorAll('button, a[href]').length < 2 && !/sidebar|bibliothek|library/i.test(`${el.id} ${el.className}`)) continue;
      if (!best || r.width > best.getBoundingClientRect().width) best = el;
    }
    sbEl = best;
  }
  if (sbEl) geo.sidebar = { ...rectInfo(sbEl), selector: selectorFor(sbEl) };

  // topbar: 48px bar at top of main area
  let tbEl = pick(['[data-topbar]', '#topbar', '.topbar', 'header.topbar', 'header[class*="topbar"]', '[class*="topbar"]', '[class*="top-bar"]'], (el) => {
    if (railEl && railEl.contains(el)) return false;
    if (sbEl && sbEl.contains(el)) return false;
    const r = el.getBoundingClientRect();
    return r.top <= 12 && r.height >= 32 && r.height <= 72 && r.width >= 250;
  });
  if (!tbEl) {
    tbEl = pick(['header', '[role="banner"]'], (el) => {
      if (railEl && railEl.contains(el)) return false;
      if (sbEl && sbEl.contains(el)) return false;
      const r = el.getBoundingClientRect();
      return r.top <= 12 && r.height >= 32 && r.height <= 72 && r.width >= 250;
    });
  }
  if (tbEl) geo.topbar = { ...rectInfo(tbEl), selector: selectorFor(tbEl), scrollWidth: tbEl.scrollWidth, clientWidth: tbEl.clientWidth };

  // main region
  let mainEl = pick(['#main', 'main', '[role="main"]', '#main-content'], (el) => {
    if (railEl && railEl.contains(el)) return false;
    if (sbEl && sbEl.contains(el)) return false;
    const r = el.getBoundingClientRect();
    // semantic <main> stays the main column even when the explorer narrows it to 473 px
    return r.width >= 300 && r.height >= window.innerHeight * 0.4;
  });
  if (!mainEl) {
    let best = null, bestArea = 0;
    for (const el of document.querySelectorAll('div, section, main')) {
      if (!styleVisible(el)) continue;
      if (railEl && (railEl.contains(el) || el.contains(railEl))) continue;
      if (sbEl && (sbEl.contains(el) || el.contains(sbEl))) continue;
      const r = el.getBoundingClientRect();
      if (r.left < (sbEl ? sbEl.getBoundingClientRect().right - 5 : 0)) continue;
      const area = r.width * r.height;
      if (area > bestArea && r.width <= window.innerWidth) { best = el; bestArea = area; }
    }
    mainEl = best;
  }
  if (mainEl) {
    const cs = getComputedStyle(mainEl);
    const mr = mainEl.getBoundingClientRect();
    geo.main = {
      ...rectInfo(mainEl), selector: selectorFor(mainEl),
      contentWidth: +(mainEl.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)).toFixed(1),
      paddingLeft: parseFloat(cs.paddingLeft) || 0, paddingRight: parseFloat(cs.paddingRight) || 0,
    };
  }

  // chatColumn = main column (Original: chatColumn x=392 w=1048; explorer open w=473), like ist/measurements-extra.json
  if (geo.main) geo.chatColumn = { ...geo.main, selector: geo.main.selector, source: 'main-column' };
  // chatHistory = content column inside chat (~760px original; transcript/composer max-width)
  let colEl = pick(['#chat-history', '[data-chat-column]', '[data-chat-history]', '.chat-column', '[class*="chat-column"]', '.chat-history', '[class*="chatHistory"]', '[class*="chat-history"]', '[class*="transcript"]'], (el) => {
    if (railEl && (railEl.contains(el) || el.contains(railEl))) return false;
    if (sbEl && (sbEl.contains(el) || el.contains(sbEl))) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 280 && r.width <= 900 && r.height >= 80;
  });
  if (colEl) {
    const cs = getComputedStyle(colEl);
    geo.chatHistory = { ...rectInfo(colEl), selector: selectorFor(colEl), maxWidth: cs.maxWidth, source: 'selector' };
  } else if (mainEl) {
    const mr = mainEl.getBoundingClientRect();
    const mainCx = (mr.left + mr.right) / 2;
    let best = null, bestH = 0;
    for (const el of mainEl.querySelectorAll('*')) {
      if (!styleVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 600 || r.width > 900 || r.height < 150) continue;
      const cx = (r.left + r.right) / 2;
      if (Math.abs(cx - mainCx) > 45) continue;
      if (r.height > bestH) { best = el; bestH = r.height; }
    }
    if (best) {
      const cs = getComputedStyle(best);
      geo.chatHistory = { ...rectInfo(best), selector: selectorFor(best), maxWidth: cs.maxWidth, source: 'heuristic-center' };
    }
  }
  if (geo.chatHistory) {
    const maxw = parseFloat(geo.chatHistory.maxWidth);
    geo.chatHistory.maxWidthPx = Number.isFinite(maxw) ? maxw : null;
  }
  out.geometry = geo;

  // visible interactive controls snapshot (for parity / diagnostics)
  if (document.body) {
    const ctrls = [];
    for (const el of document.querySelectorAll(INTERACTIVE_SEL)) {
      if (!isVisible(el)) continue;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      const r = el.getBoundingClientRect();
      if (r.right <= 0 || r.left >= window.innerWidth || r.bottom <= 0 || r.top >= window.innerHeight) continue;
      if (ctrls.length >= 300) break;
      let label = String(el.innerText || '').replace(/\s+/g, ' ').trim();
      if (!label) label = String(el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder') || (el.tagName === 'SELECT' && el.selectedOptions && el.selectedOptions[0] ? el.selectedOptions[0].textContent : '') || el.value || '').replace(/\s+/g, ' ').trim();
      ctrls.push({
        selector: selectorFor(el), tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || '',
        label: label.slice(0, 80), aria: (el.getAttribute('aria-label') || '').slice(0, 80),
        x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      });
    }
    out.controls = ctrls;
  }

  // focus baseline + CSS rule stats
  if (opts.focus) {
    const baseMap = new Map();
    for (const el of document.querySelectorAll('button, input, select, textarea, a[href], [tabindex], [role="button"], [role="tab"], [role="switch"]')) {
      const cs = getComputedStyle(el);
      baseMap.set(el, {
        outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset,
        boxShadow: cs.boxShadow, borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, color: cs.color,
        textDecorationLine: cs.textDecorationLine, transform: cs.transform, filter: cs.filter,
      });
    }
    window.__qaFocusBase = baseMap;
    let focusRules = 0, hasFocusVisibleRule = false, reducedMotionRules = 0, focusRuleSamples = [];
    const visit = (rules) => {
      for (const r of rules) {
        try { if (r.cssRules && r.cssRules.length && !r.style) visit(r.cssRules); } catch (e) {}
        if (r.selectorText && /:focus/.test(r.selectorText)) {
          focusRules++;
          if (/:focus-visible/.test(r.selectorText)) hasFocusVisibleRule = true;
          if (focusRuleSamples.length < 5) focusRuleSamples.push(r.selectorText.slice(0, 120));
        }
        const cond = r.conditionText || (r.media && r.media.mediaText) || '';
        if (/prefers-reduced-motion/.test(cond)) reducedMotionRules++;
      }
    };
    for (const ss of document.styleSheets) { try { visit(ss.cssRules); } catch (e) {} }
    out.focusCss = { focusRules, hasFocusVisibleRule, reducedMotionRules, focusRuleSamples };
  }
  return out;
}

function collectMotion() {
  function sel(el) {
    if (window.__qaSel) return window.__qaSel(el);
    return el.tagName.toLowerCase();
  }
  function maxDur(str) {
    if (!str) return 0;
    return Math.max(...String(str).split(',').map((s) => {
      s = s.trim();
      if (s.endsWith('ms')) return parseFloat(s) / 1000;
      if (s.endsWith('s')) return parseFloat(s);
      return parseFloat(s) || 0;
    }));
  }
  let slowAnimationCount = 0, slowTransitionCount = 0;
  const slowAnimations = [], slowTransitions = [];
  const all = [document.documentElement, document.body, ...document.querySelectorAll('body *')].filter(Boolean);
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.animationName && cs.animationName !== 'none') {
      const d = maxDur(cs.animationDuration);
      if (d > 0.05) {
        slowAnimationCount++;
        if (slowAnimations.length < 12) slowAnimations.push({ selector: sel(el), name: cs.animationName, duration: cs.animationDuration, iterations: cs.animationIterationCount });
      }
    }
    const td = maxDur(cs.transitionDuration);
    if (td > 0.05) {
      slowTransitionCount++;
      if (slowTransitions.length < 12) slowTransitions.push({ selector: sel(el), duration: cs.transitionDuration, property: cs.transitionProperty });
    }
  }
  const running = [];
  try {
    for (const a of document.getAnimations()) {
      if (a.playState === 'running') {
        const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : {};
        running.push({
          type: a.constructor && a.constructor.name,
          name: a.animationName || a.transitionProperty || '',
          durationMs: typeof timing.duration === 'number' ? Math.round(timing.duration) : null,
          iterations: timing.iterations,
          target: a.effect && a.effect.target ? sel(a.effect.target) : '',
        });
      }
    }
  } catch (e) {}
  return {
    reducedMatches: matchMedia('(prefers-reduced-motion: reduce)').matches,
    slowAnimationCount,
    slowTransitionCount,
    slowAnimations,
    slowTransitions,
    runningCount: running.length,
    runningSlowCount: running.filter((a) => a.durationMs === null || a.durationMs === undefined || a.durationMs > 50).length,
    runningAnimations: running.slice(0, 20),
  };
}

function measureCalendar() {
  function visible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) op *= o;
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }
  function sel(el) {
    if (window.__qaSel) return window.__qaSel(el);
    return el.tagName.toLowerCase();
  }
  // 1) weekday headers Mo..So
  const weekdays = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
  const headers = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const txt = String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/\.$/, '');
    if (!weekdays.includes(txt)) continue;
    if (el.children.length > 1) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 12 || r.height < 8 || r.height > 80) continue;
    // skip if a parent already recorded with same text & containing
    if (headers.some((h) => h.el.contains(el) || el.contains(h.el))) continue;
    headers.push({ el, text: txt, x: r.left, y: r.top, w: r.width, h: r.height });
  }
  headers.sort((a, b) => (Math.abs(a.y - b.y) > 10 ? a.y - b.y : a.x - b.x));
  // 2) day cells: 42 cells forming 7 cols x 6 rows
  const cellSel = '[data-date], [data-day], [data-cal-day], [data-day-cell], td, [role="gridcell"], [class*="day-cell"], [class*="cal-cell"], [class*="cal-day"], [class*="dayCell"], [class*="calendar-day"], [class*="month-day"]';
  let cells = [];
  const cand = [...document.querySelectorAll(cellSel)].filter((el) => visible(el) && el.getBoundingClientRect().width >= 20 && el.getBoundingClientRect().height >= 20);
  // day number extraction
  function dayNum(el) {
    const ds = el.getAttribute('data-date') || el.getAttribute('data-day') || el.getAttribute('data-cal-day') || '';
    const m = /(?:^|\D)(\d{1,2})$/.exec(ds);
    if (m && +m[1] >= 1 && +m[1] <= 31) return +m[1];
    const dn = el.querySelector && el.querySelector('.cal-daynum, [class*="daynum"], [class*="day-num"], [class*="day-number"]');
    if (dn) {
      const dm = /(\d{1,2})/.exec(String(dn.innerText || dn.textContent || '').trim());
      if (dm && +dm[1] >= 1 && +dm[1] <= 31) return +dm[1];
    }
    const attr = el.getAttribute('aria-label') || '';
    if (attr) {
      const am = /(\d{1,2})\.?\s*(?:\.|\b)/.exec(attr.replace(/^(\d{1,2})\s+[A-Za-zÄÖÜäöüß]+/, '$1'));
      const am2 = /\b(\d{1,2})\b/.exec(attr);
      if (am2 && +am2[1] >= 1 && +am2[1] <= 31) return +am2[1];
    }
    const txt = String(el.innerText || el.textContent || '').trim();
    const first = txt.match(/^(\d{1,2})\b/);
    if (first && +first[1] >= 1 && +first[1] <= 31) return +first[1];
    const m2 = /(\d{1,2})/.exec(txt);
    if (m2 && +m2[1] >= 1 && +m2[1] <= 31 && txt.length < 40) return +m2[1];
    return null;
  }
  let bestSet = [];
  // choose the set of non-nested cells with day numbers; prefer container with exactly 42
  const cellInfos = cand.map((el) => ({ el, n: dayNum(el), r: el.getBoundingClientRect() })).filter((c) => c.n != null);
  // remove nested duplicates (keep innermost? for cells keep outer cell container that has min height 30)
  const filtered = cellInfos.filter((c) => {
    const outer = cellInfos.find((o) => o !== c && o.el.contains(c.el) && o.r.width >= 20 && o.r.height >= 20);
    return !outer || c.r.width > outer.r.width + 5; // prefer bigger cell container if nested duplicates
  });
  // pick largest cluster sharing a common ancestor whose cells count == 42 (or 35..42)
  const byParent = new Map();
  for (const c of filtered) {
    let p = c.el.parentElement, depth = 0;
    while (p && depth < 5) {
      if (!byParent.has(p)) byParent.set(p, []);
      byParent.get(p).push({ ...c, depth });
      p = p.parentElement; depth++;
    }
  }
  let bestScore = -1;
  for (const [parent, list] of byParent.entries()) {
    // dedupe by element
    const uniq = [...new Map(list.map((x) => [x.el, x])).values()];
    if (uniq.length < 28 || uniq.length > 49) continue;
    const score = uniq.length === 42 ? 100 : uniq.length;
    if (score > bestScore) { bestScore = score; bestSet = uniq; }
  }
  if (!bestSet.length && filtered.length) {
    // fallback: take direct grid children heuristics
    bestSet = filtered.slice(0, 42);
  }
  // cluster x/y
  function cluster(values, tol) {
    const sorted = [...values].sort((a, b) => a - b);
    const out = [];
    for (const v of sorted) {
      const last = out[out.length - 1];
      if (last && Math.abs(v - last.mean) <= tol) { last.values.push(v); last.mean = last.values.reduce((a, b) => a + b, 0) / last.values.length; }
      else out.push({ values: [v], mean: v });
    }
    return out;
  }
  let cols = [], rows = [];
  let colWidths = [], rowHeights = [];
  let cellAttrs = [];
  if (bestSet.length) {
    const rects = bestSet.map((c) => ({ n: c.n, r: c.r, selector: sel(c.el), day: c.el.getAttribute('data-date') || c.el.getAttribute('data-day') || '' }));
    rects.sort((a, b) => (a.r.top - b.r.top) || (a.r.left - b.r.left));
    const colClusters = cluster(rects.map((c) => c.r.left), 3);
    const rowClusters = cluster(rects.map((c) => c.r.top), 3);
    cols = colClusters.map((c) => +c.mean.toFixed(1));
    rows = rowClusters.map((c) => +c.mean.toFixed(1));
    colWidths = colClusters.map((c) => {
      const widths = rects.filter((x) => Math.abs(x.r.left - c.mean) <= 3).map((x) => x.r.width);
      return +(widths.reduce((a, b) => a + b, 0) / Math.max(1, widths.length)).toFixed(1);
    });
    rowHeights = rowClusters.map((c) => {
      const hs = rects.filter((x) => Math.abs(x.r.top - c.mean) <= 3).map((x) => x.r.height);
      return +(hs.reduce((a, b) => a + b, 0) / Math.max(1, hs.length)).toFixed(1);
    });
    cellAttrs = rects.map((x) => ({ n: x.n, x: +x.r.left.toFixed(1), y: +x.r.top.toFixed(1), w: +x.r.width.toFixed(1), h: +x.r.height.toFixed(1) }));
  }
  // headers: choose the 7 forming a row (same y ± 6)
  let hdrRow = [];
  if (headers.length >= 7) {
    const rowsByY = [];
    for (const h of headers) {
      let row = rowsByY.find((r) => Math.abs(r.y - h.y) <= 6);
      if (!row) { row = { y: h.y, items: [] }; rowsByY.push(row); }
      row.items.push(h);
    }
    rowsByY.sort((a, b) => b.items.length - a.items.length);
    hdrRow = (rowsByY[0]?.items || []).sort((a, b) => a.x - b.x).map((h) => h.text);
    rowsByY[0].items.sort((a, b) => a.x - b.x);
    window.__qaCalendarHeaders = rowsByY[0].items.map((h) => h.el);
  }
  // calendar root guess
  let rootEl = document.querySelector('[data-calendar-grid], #cal-grid, .cal-grid, [class*="month-grid"], [class*="calendar-grid"], [role="grid"], [class*="cal-month"]');
  if (!rootEl && bestSet.length) {
    let p = bestSet[0].el;
    let bestP = p;
    for (let i = 0; i < 6 && p; i++) { p = p.parentElement; if (p && p.querySelectorAll('*').length > 40) bestP = p; }
    rootEl = bestP;
  }
  const rr = rootEl ? rootEl.getBoundingClientRect() : null;
  return {
    gridFound: !!rootEl,
    gridSelector: rootEl ? sel(rootEl) : null,
    gridRect: rr ? { x: +rr.left.toFixed(1), y: +rr.top.toFixed(1), w: +rr.width.toFixed(1), h: +rr.height.toFixed(1) } : null,
    cells: bestSet.length,
    cols: cols.length,
    rows: rows.length,
    colWidths,
    colSpread: colWidths.length ? +(Math.max(...colWidths) - Math.min(...colWidths)).toFixed(2) : null,
    rowHeights,
    rowSpread: rowHeights.length ? +(Math.max(...rowHeights) - Math.min(...rowHeights)).toFixed(2) : null,
    dayNumbers: cellAttrs.map((c) => c.n),
    cellSample: cellAttrs.slice(0, 10),
    weekdayHeaderCount: hdrRow.length,
    weekdayHeaders: hdrRow,
    headersFoundTotal: headers.length,
  };
}

function measureLogin() {
  function visible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) op *= o;
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }
  const pwd = [...document.querySelectorAll('input[type="password"]')].find(visible);
  if (!pwd) return { found: false, reason: 'kein sichtbares Passwortfeld' };
  // walk up to a card-like ancestor (has bg or border or shadow, width 260..640, height >= 180)
  let card = null, cur = pwd.parentElement;
  for (let i = 0; i < 8 && cur && cur !== document.body; i++, cur = cur.parentElement) {
    if (!visible(cur)) continue;
    const cs = getComputedStyle(cur);
    const r = cur.getBoundingClientRect();
    const bgc = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(cs.backgroundColor || '');
    let bgA = 1;
    if (bgc && bgc[4] !== undefined) bgA = bgc[4].endsWith('%') ? parseFloat(bgc[4]) / 100 : parseFloat(bgc[4]);
    const hasBg = (bgc && bgA > 0.05) || (cs.backgroundImage && cs.backgroundImage !== 'none');
    const hasBorder = ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'].some((k) => parseFloat(cs[k]) > 0);
    const hasShadow = cs.boxShadow && cs.boxShadow !== 'none';
    if (r.width >= 260 && r.width <= 680 && r.height >= 160 && r.height <= window.innerHeight && (hasBg || hasShadow || hasBorder)) card = cur;
  }
  if (!card) card = pwd.closest('form') || pwd.parentElement;
  const cr = card.getBoundingClientRect();
  const cx = cr.left + cr.width / 2;
  const vw = window.innerWidth, vh = window.innerHeight;
  const buttons = [...card.querySelectorAll('button, input[type="submit"], a[href]')].filter(visible).map((b) => String(b.innerText || b.value || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40));
  return {
    found: true,
    viewport: { w: vw, h: vh },
    cardRect: { x: +cr.left.toFixed(1), y: +cr.top.toFixed(1), w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) },
    centerOffsetX: +(cx - vw / 2).toFixed(1),
    centerOffsetY: +(cr.top + cr.height / 2 - vh / 2).toFixed(1),
    cardSelector: window.__qaSel ? window.__qaSel(card) : card.tagName.toLowerCase(),
    passwordField: { w: +pwd.getBoundingClientRect().width.toFixed(1), h: +pwd.getBoundingClientRect().height.toFixed(1) },
    buttons,
  };
}

function measureOpenOverlay() {
  function visible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) op *= o;
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }
  function sel(el) { return window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase(); }
  function inViewport(r) {
    const ix = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
    const iy = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    return ix >= 4 && iy >= 4;
  }
  const cands = [];
  function addCand(el, source) {
    if (!el || !visible(el)) return;
    if (el.closest('.sprite') || el.tagName.toLowerCase() === 'svg') return;
    const idcls = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`;
    if (/(^|\s)(scrim|modal-backdrop)(\s|$)/i.test(`${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`)) return;
    if (el.matches('.modal-backdrop, .scrim, .backdrop')) return;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || !inViewport(r)) return;
    const ix = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
    const iy = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    const cover = (ix * iy) / (innerWidth * innerHeight || 1);
    let score = 0;
    if (el.matches('[role="dialog"], [role="alertdialog"]')) score += 8;
    if (el.getAttribute('aria-modal') === 'true') score += 6;
    if (/window|dialog|sheet|lightbox|nav-grid|drawer|popover/i.test(idcls)) score += 4;
    if (el.querySelectorAll('button, input:not([type="hidden"]), select, textarea, a[href], [tabindex]').length > 0) score += 3;
    if (source === 'explicit') score += 5;
    if (source === 'drawer') score += 2;
    if (cover > 0.95 && !el.matches('[role="dialog"], [aria-modal="true"], .lightbox, .mobile-nav-grid')) score -= 4;
    cands.push({ el, score, cover, rect: r, idcls, source });
  }
  // 1) explicit dialog-like containers (also position:relative dialogs inside fixed backdrops)
  const explicitSel = '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open], .settings-modal, .event-dialog, .task-dialog, .day-sheet, .lightbox, .mobile-nav-grid, .quick-search';
  for (const el of document.querySelectorAll(explicitSel)) addCand(el, 'explicit');
  // 2) mobile drawer (sidebar) when it intersects the viewport
  if (innerWidth <= 520) {
    for (const el of document.querySelectorAll('#session-sidebar, aside.sidebar, .sidebar')) addCand(el, 'drawer');
  }
  // 3) fallback: fixed/absolute modal-ish elements
  if (!cands.length) {
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || !inViewport(r)) continue;
      const ix = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      const iy = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      const cover = (ix * iy) / (innerWidth * innerHeight || 1);
      const idcls = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`;
      const modalish = /overlay|drawer|modal|dialog|sheet/i.test(idcls) || el.matches('[role="dialog"],[role="alertdialog"],[aria-modal="true"]');
      const z = parseInt(cs.zIndex, 10);
      if (!modalish && !(cover >= 0.55 && Number.isFinite(z) && z >= 20)) continue;
      addCand(el, 'fallback');
    }
  }
  cands.sort((a, b) => b.score - a.score);
  let chosen = cands.find((c) => c.score > 0 && c.el.querySelector('button, input, select, textarea, a[href], [tabindex]'));
  if (!chosen) chosen = cands.find((c) => c.el.querySelector('button, input, select, textarea, a[href], [tabindex]')) || cands[0];
  if (!chosen) return { open: false };
  const ov = chosen.el;
  const r = ov.getBoundingClientRect();
  // background controls outside overlay: visible & interactive
  const interSel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="radio"], [tabindex]:not([tabindex="-1"])';
  let bgTotal = 0, bgInert = 0;
  const missing = [];
  for (const ctrl of document.querySelectorAll(interSel)) {
    if (ov.contains(ctrl)) continue;
    if (!visible(ctrl)) continue;
    const cr = ctrl.getBoundingClientRect();
    if (cr.right <= 0 || cr.left >= innerWidth || cr.bottom <= 0 || cr.top >= innerHeight) continue;
    const cs = getComputedStyle(ctrl);
    if (cs.pointerEvents === 'none') continue;
    if (ctrl.disabled || ctrl.getAttribute('aria-disabled') === 'true') continue;
    bgTotal++;
    let inert = false;
    for (let q = ctrl; q && q.nodeType === 1; q = q.parentElement) {
      if (q.hasAttribute('inert') || q.getAttribute('aria-hidden') === 'true') { inert = true; break; }
    }
    if (inert) bgInert++;
    else if (missing.length < 8) missing.push({ selector: sel(ctrl), text: String(ctrl.innerText || ctrl.getAttribute('aria-label') || '').trim().slice(0, 32) });
  }
  // landmarks outside overlay inert/aria-hidden?
  const landmarks = [];
  for (const lm of document.querySelectorAll('#main, main, [role="main"], aside, nav, header, [data-rail], [data-sidebar], .rail, .sidebar')) {
    if (ov.contains(lm) || lm.contains(ov)) continue;
    if (!visible(lm)) continue;
    let inert = false;
    for (let q = lm; q && q.nodeType === 1; q = q.parentElement) {
      if (q.hasAttribute('inert') || q.getAttribute('aria-hidden') === 'true') { inert = true; break; }
    }
    landmarks.push({ selector: sel(lm), inertOrHidden: inert });
  }
  const active = document.activeElement;
  const overlayInfo = {
    open: true,
    selector: sel(ov),
    id: ov.id || '',
    cls: (typeof ov.className === 'string' ? ov.className : '').slice(0, 100),
    role: ov.getAttribute('role'),
    ariaModal: ov.getAttribute('aria-modal'),
    rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
    cover: +chosen.cover.toFixed(2),
    viewport: { w: innerWidth, h: innerHeight },
    activeInside: !!(active && (ov.contains(active) || ov === active)),
    activeTag: active ? active.tagName.toLowerCase() : null,
    activeSelector: active && active !== document.body ? sel(active) : null,
    focusableInside: ov.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])').length,
    bgTotal, bgInert, bgMissingInert: bgTotal - bgInert, bgMissingSamples: missing,
    landmarks,
    landmarksAllInert: landmarks.length > 0 ? landmarks.every((l) => l.inertOrHidden) : null,
    windowEl: ov,
  };
  delete overlayInfo.windowEl;
  window.__qaOverlayEl = ov;
  // checkbox/tile grid detection inside overlay (for nav grid).
  // Nav grid cells are .mnav-cell; header close button ("Navigation schließen", 44px strip) is NOT a tile.
  const navCells = [...ov.querySelectorAll('.mnav-cell')].filter(visible);
  const tileEls = navCells.length ? navCells : [...ov.querySelectorAll('button, a[href], [role="button"], [role="tab"]')].filter(visible);
  const tiles = [];
  for (const t of tileEls) {
    const tr = t.getBoundingClientRect();
    if (tr.width < 30 || tr.height < 30) continue;
    tiles.push({ selector: sel(t), text: String(t.innerText || t.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), x: +tr.left.toFixed(1), y: +tr.top.toFixed(1), w: +tr.width.toFixed(1), h: +tr.height.toFixed(1) });
  }
  // columns/rows clustering of tiles (for 3x3 nav grid)
  function clusterVals(vals, tol) {
    const s = [...vals].sort((a, b) => a - b);
    const cl = [];
    for (const v of s) {
      const last = cl[cl.length - 1];
      if (last && Math.abs(v - last.mean) <= tol) { last.items.push(v); last.mean = last.items.reduce((a, b) => a + b, 0) / last.items.length; }
      else cl.push({ items: [v], mean: v });
    }
    return cl;
  }
  const tileCols = clusterVals(tiles.map((t) => t.x), 8);
  const tileRows = clusterVals(tiles.map((t) => t.y), 8);
  // settings internals: grid columns / vertical column clusters + footer labels
  let gridCols = 0;
  let gridDetail = null;
  for (const el of [ov, ...ov.querySelectorAll('*')]) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'grid') {
      const tracks = cs.gridTemplateColumns.split(' ').filter((x) => parseFloat(x) > 1);
      if (tracks.length > gridCols) { gridCols = tracks.length; gridDetail = { selector: sel(el), cols: tracks, rows: cs.gridTemplateRows }; }
    }
  }
  // vertical panels: visible elements inside overlay with height >= 45% overlay height and width >= 80, cluster by x
  const panels = [];
  for (const el of ov.querySelectorAll('*')) {
    if (!visible(el)) continue;
    for (const anc of [ov]) if (anc === el) continue;
    const er = el.getBoundingClientRect();
    if (er.width < 80 || er.height < r.height * 0.45) continue;
    // only leaf-ish panels: skip if it contains another qualifying panel wider
    const childSame = [...el.children].some((c) => { if (!visible(c)) return false; const cr = c.getBoundingClientRect(); return cr.height >= r.height * 0.45 && cr.width >= 80; });
    if (childSame) continue;
    panels.push({ selector: sel(el), x: +er.left.toFixed(1), y: +er.top.toFixed(1), w: +er.width.toFixed(1), h: +er.height.toFixed(1), text: String(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 30) });
  }
  const panelCols = clusterVals(panels.map((p) => p.x), 12);
  // footer/buttons labels
  const overlayButtons = [...ov.querySelectorAll('button, a[href], input[type="submit"], input[type="button"], [role="button"]')].filter(visible).map((b) => String(b.innerText || b.value || b.getAttribute('aria-label') || b.getAttribute('title') || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return {
    ...overlayInfo,
    tileCount: tiles.length,
    tileCols: tileCols.length,
    tileRows: tileRows.length,
    tiles: tiles.slice(0, 12),
    gridCols, gridDetail,
    panelCount: panels.length,
    panelCols: panelCols.length,
    panelColsDetail: panelCols.map((c) => +c.mean.toFixed(1)),
    panels: panels.slice(0, 10),
    buttons: overlayButtons.slice(0, 60),
  };
}

// quick layout state after an interaction (overflow / offscreen / clipped / overlaps / broken imgs)
function quickLayoutProbe() {
  function styleVisible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) op *= o;
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }
  function sel(el) { return window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase(); }
  const interSel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="radio"], [tabindex]:not([tabindex="-1"])';
  const offscreen = [];
  for (const el of document.querySelectorAll(interSel)) {
    if (!styleVisible(el)) continue;
    if (el.closest('[aria-hidden="true"], [inert]')) continue;
    const cs = getComputedStyle(el);
    if (cs.pointerEvents === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.right <= 0 || r.left >= innerWidth || r.bottom <= 0 || r.top >= innerHeight) continue;
    // clipped against ancestors
    let x1 = r.left, x2 = r.right;
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const pc = getComputedStyle(p);
      if (/(hidden|clip|auto|scroll)/.test(pc.overflowX)) {
        const pr = p.getBoundingClientRect();
        x1 = Math.max(x1, pr.left + p.clientLeft); x2 = Math.min(x2, pr.left + p.clientLeft + p.clientWidth);
      }
      p = p.parentElement;
    }
    if (x2 - x1 < 2) continue;
    if (x2 > innerWidth + 2 || x1 < -2) offscreen.push({ selector: sel(el), left: +r.left.toFixed(1), right: +r.right.toFixed(1), text: String(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 30) });
  }
  const broken = [...document.images].filter((i) => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src'));
  return {
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth,
    offscreenCount: offscreen.length,
    offscreen: offscreen.slice(0, 8),
    brokenImages: broken.slice(0, 8),
  };
}

// ---------- node-side page helpers ----------
async function settle(page) {
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    try { await Promise.race([document.fonts.ready, sleep(1500)]); } catch (e) {}
    try {
      await sleep(120);
      const deadline = performance.now() + 2200;
      for (let iter = 0; iter < 16; iter++) {
        const running = document.getAnimations().filter((a) => {
          if (a.playState !== 'running') return false;
          const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
          return t && Number.isFinite(t.endTime) && t.endTime <= 6000;
        });
        if (!running.length) break;
        const remain = Math.max(40, deadline - performance.now());
        await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), sleep(Math.min(400, remain))]);
        if (performance.now() >= deadline) break;
      }
    } catch (e) {}
    await sleep(80);
  });
}

async function getTheme(page) {
  return await page.evaluate(readThemeInPage);
}
function themeMatches(info, theme) {
  if (!info) return false;
  if (info.attr === theme) return true;
  if (!info.attr && info.inferred === theme) return true;
  if (info.attr && info.attr !== theme) return false;
  return info.inferred === theme;
}

async function findControl(page, patterns, opts = {}) {
  return await page.evaluate(({ patterns, opts }) => {
    const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    const regs = patterns.map((p) => new RegExp(p, 'i'));
    const scope = opts.scope ? (document.querySelector(opts.scope) || document) : document;
    const sel = 'button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], input[type="button"], input[type="submit"], [data-action], summary';
    function visible(el) {
      let op = 1, p = el;
      while (p && p.nodeType === 1) {
        const c = getComputedStyle(p);
        if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
        const o = parseFloat(c.opacity);
        if (!Number.isNaN(o)) op *= o;
        p = p.parentElement;
      }
      if (op < 0.05) return false;
      if (el.closest('[aria-hidden="true"], [inert]')) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 2 && r.height >= 2;
    }
    let best = null;
    for (const el of scope.querySelectorAll(sel)) {
      if (!visible(el)) continue;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      const text = norm(el.innerText || el.textContent || '');
      const label = norm(el.getAttribute('aria-label') || '');
      const title = norm(el.getAttribute('title') || '');
      const dataAction = norm(el.getAttribute('data-action') || '');
      const placeholder = norm(el.getAttribute('placeholder') || '');
      const hay = [text, label, title, dataAction, placeholder].join(' | ');
      const idx = regs.findIndex((re) => re.test(text) || re.test(label) || re.test(title) || re.test(dataAction) || re.test(placeholder));
      if (idx < 0) continue;
      const score = idx; // lower index wins
      if (best && best.score <= score) continue;
      best = { el, score, text, label, title, dataAction, hay };
      if (idx === 0) break;
    }
    if (!best) return { found: false };
    const el = best.el;
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
    const r = el.getBoundingClientRect();
    const cx = Math.min(Math.max((r.left + r.right) / 2, 1), window.innerWidth - 1);
    const cy = Math.min(Math.max((r.top + r.bottom) / 2, 1), window.innerHeight - 1);
    const hit = document.elementFromPoint(cx, cy);
    const hitSelf = !!hit && (hit === el || el.contains(hit) || hit.contains(el));
    window.__qaOpener = el;
    const tag = el.tagName.toLowerCase();
    const cls = (typeof el.className === 'string' ? el.className : '').slice(0, 80);
    return {
      found: true,
      selector: (el.id ? `${tag}#${el.id}` : `${tag}.${cls.split(/\s+/).filter(Boolean).slice(0, 2).join('.')}`),
      text: best.text.slice(0, 60),
      aria: best.label.slice(0, 60),
      rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
      center: { x: +cx.toFixed(1), y: +cy.toFixed(1) },
      hitSelf,
      hitSelector: hit ? `${hit.tagName.toLowerCase()}${hit.id ? '#' + hit.id : ''}.${(typeof hit.className === 'string' ? hit.className : '').split(/\s+/).filter(Boolean).slice(0, 2).join('.')}` : null,
    };
  }, { patterns, opts });
}

async function clickControl(page, patterns, opts = {}) {
  const info = await findControl(page, patterns, opts);
  if (!info.found) return { ...info, clicked: false };
  await page.mouse.click(info.center.x, info.center.y);
  await page.waitForTimeout(opts.wait ?? 320);
  await settle(page);
  return { ...info, clicked: true };
}

async function overlayProbe(page) {
  return await page.evaluate(measureOpenOverlay);
}

async function closeOverlayWithEsc(page, label) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(380);
  const state = await page.evaluate(() => {
    const ov = window.__qaOverlayEl;
    if (!ov) return { closed: true, stillVisible: false, focusReturned: null };
    if (!ov.isConnected) return { closed: true, stillVisible: false, focusReturned: window.__qaOpener ? (document.activeElement === window.__qaOpener || window.__qaOpener.contains(document.activeElement) || (document.activeElement && document.activeElement.contains(window.__qaOpener))) : null };
    const cs = getComputedStyle(ov);
    const r = ov.getBoundingClientRect();
    const onScreen = r.width >= 2 && r.height >= 2 && r.right > 1 && r.left < innerWidth - 1 && r.bottom > 1;
    const visible = cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05 && onScreen && !ov.hasAttribute('hidden');
    const active = document.activeElement;
    const opener = window.__qaOpener || null;
    const activeSelector = active && active !== document.body ? (window.__qaSel ? window.__qaSel(active) : active.tagName.toLowerCase()) : null;
    let focusReturned = null;
    let focusFallback = null;
    if (opener) {
      focusReturned = active === opener || opener.contains(active) || (active && active.contains(opener));
      if (!focusReturned) {
        // If the opener itself is no longer visible/focusable (e.g. settings opened from the closing mobile nav grid),
        // focus must land on a visible fallback element (not body) — acceptable per app closeModal fallback to #main-content.
        const ocs = getComputedStyle(opener);
        const or = opener.getBoundingClientRect();
        const openerUsable = ocs.display !== 'none' && ocs.visibility !== 'hidden' && !opener.hidden && !opener.closest('[hidden], [inert]') && or.width >= 2 && or.height >= 2 && or.right > 0 && or.left < innerWidth;
        if (!openerUsable && active && active !== document.body && active !== document.documentElement) {
          const acs = getComputedStyle(active);
          const ar = active.getBoundingClientRect();
          if (acs.display !== 'none' && acs.visibility !== 'hidden' && ar.width >= 2 && ar.height >= 2) {
            focusReturned = true;
            focusFallback = 'opener-hidden-focus-on-visible-fallback';
          }
        }
      }
    }
    return { closed: !visible, stillVisible: visible, focusReturned, focusFallback, activeSelector };
  });
  return state;
}

async function overlayStillOpen(page) {
  const p = await page.evaluate(measureOpenOverlay);
  return p.open ? p : null;
}
async function ensureNoOverlay(page) {
  for (let i = 0; i < 4; i++) {
    const p = await overlayStillOpen(page);
    if (!p) return true;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(260);
  }
  return !(await overlayStillOpen(page));
}

async function testOverlay(page, opts) {
  // opts: { label, open: async () => clickResult, openerCheck: bool, needsBg: bool }
  const openRes = await opts.open();
  await page.waitForTimeout(250);
  await settle(page);
  const probe = await overlayProbe(page);
  const res = {
    label: opts.label,
    opened: !!(openRes && openRes.clicked) && probe.open,
    openClick: openRes ? { found: openRes.found, clicked: openRes.clicked, text: openRes.text, selector: openRes.selector, hitSelf: openRes.hitSelf, hitSelector: openRes.hitSelector } : null,
    probe,
    focusTrap: { tabPresses: 0, escapes: [], shiftTabEscapes: [] },
    escClose: null,
    pass: false,
    notes: [],
  };
  if (!res.opened) {
    res.notes.push('Overlay konnte nicht geöffnet werden oder wurde nicht erkannt');
    return res;
  }
  // focus trap: Tab presses
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const ov = window.__qaOverlayEl;
      const a = document.activeElement;
      return { inside: !!(ov && a && (ov.contains(a) || a === ov)), tag: a ? a.tagName.toLowerCase() : null, sel: a && a !== document.body && window.__qaSel ? window.__qaSel(a) : null };
    });
    res.focusTrap.tabPresses++;
    if (!r.inside) res.focusTrap.escapes.push({ press: i + 1, tag: r.tag, sel: r.sel });
  }
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Shift+Tab');
    const r = await page.evaluate(() => {
      const ov = window.__qaOverlayEl;
      const a = document.activeElement;
      return { inside: !!(ov && a && (ov.contains(a) || a === ov)), tag: a ? a.tagName.toLowerCase() : null, sel: a && a !== document.body && window.__qaSel ? window.__qaSel(a) : null };
    });
    if (!r.inside) res.focusTrap.shiftTabEscapes.push({ press: i + 1, tag: r.tag, sel: r.sel });
  }
  // Esc close + focus return
  const escState = await closeOverlayWithEsc(page);
  res.escClose = escState;
  // Lightweight layout/state after close
  res.afterCloseLayout = await page.evaluate(quickLayoutProbe);
  const bgOk = probe.landmarksAllInert !== false && probe.bgMissingInert === 0;
  const focusOk = probe.activeInside;
  const trapOk = res.focusTrap.escapes.length === 0 && res.focusTrap.shiftTabEscapes.length === 0;
  const escOk = !!escState.closed;
  const returnOk = opts.checkFocusReturn === false ? true : escState.focusReturned === true;
  res.checks = { bgOk, focusOk, trapOk, escOk, returnOk };
  res.pass = bgOk && focusOk && trapOk && escOk && returnOk;
  if (!bgOk) res.notes.push(`Hintergrund nicht inert/aria-hidden (bgMissingInert=${probe.bgMissingInert}, landmarksAllInert=${probe.landmarksAllInert})`);
  if (!focusOk) res.notes.push('Fokus liegt nach Öffnen nicht im Overlay');
  if (!trapOk) res.notes.push('Fokusfalle verletzt');
  if (!escOk) res.notes.push('Esc schließt Overlay nicht');
  if (!returnOk) res.notes.push('Fokus kehrt nicht zum Auslöser zurück');
  return res;
}

// ---------- focus & keyboard tests ----------
function colorAlphaNode(str) {
  const m = /^rgba?\(\s*[\d.]+\s*[,\s]\s*[\d.]+\s*[,\s]\s*[\d.]+(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(String(str || '').trim());
  if (!m) return str === 'transparent' ? 0 : 1;
  if (m[1] === undefined) return 1;
  return m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
}
async function testFocus(page) {
  await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  const stops = [];
  let chosen = null;
  const seen = new Set();
  for (let i = 0; i < 35; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      const r = el.getBoundingClientRect();
      const cs0 = getComputedStyle(el);
      // skip visually hidden skip-links that stay off-screen (they are expected to become visible on focus; check them separately if visible)
      const cs = getComputedStyle(el);
      const cur = {
        outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset,
        boxShadow: cs.boxShadow, borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, color: cs.color,
        textDecorationLine: cs.textDecorationLine, transform: cs.transform, filter: cs.filter,
      };
      const base = (window.__qaFocusBase && window.__qaFocusBase.get(el)) || null;
      // ancestor focus-within changes (wrapper rings)
      const ancChanges = [];
      let p = el.parentElement, depth = 0;
      while (p && p !== document.body && depth < 4) {
        const b = window.__qaFocusBase && window.__qaFocusBase.get(p);
        if (b) {
          const pc = getComputedStyle(p);
          const chg = ['outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow', 'borderColor', 'backgroundColor'].filter((k) => b[k] !== pc[k]);
          if (chg.length) ancChanges.push({ tag: p.tagName.toLowerCase(), changed: chg });
        }
        p = p.parentElement; depth++;
      }
      let selector = '';
      try { selector = window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase(); } catch (e) { selector = el.tagName.toLowerCase(); }
      return {
        tag: el.tagName.toLowerCase(), selector,
        text: String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.value || '').trim().slice(0, 36),
        isButton: el.matches('button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]'),
        isField: el.matches('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea, [contenteditable="true"]'),
        focusVisible: el.matches(':focus-visible'),
        rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        inViewport: r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight,
        cur, base, ancChanges,
      };
    });
    if (!info) break;
    if (seen.has(info.selector)) break;
    seen.add(info.selector);
    // evaluate visibility
    const c = info.cur, b = info.base || {};
    const ow = parseFloat(c.outlineWidth) || 0;
    const oa = colorAlphaNode(c.outlineColor);
    const outlineNow = c.outlineStyle !== 'none' && ow >= 1 && oa > 0.05;
    const outlineChanged = !b.outlineStyle || b.outlineStyle !== c.outlineStyle || b.outlineWidth !== c.outlineWidth || b.outlineColor !== c.outlineColor || b.outlineOffset !== c.outlineOffset;
    const outlineVisible = outlineNow && (outlineChanged || !b.outlineStyle || b.outlineStyle === 'none');
    const shadowChanged = c.boxShadow !== b.boxShadow && c.boxShadow !== 'none';
    const otherChanged = ['borderColor', 'backgroundColor', 'color', 'textDecorationLine', 'transform', 'filter'].filter((k) => b[k] !== undefined && b[k] !== c[k]);
    const focusVisible = !!(outlineVisible || shadowChanged || otherChanged.length || info.ancChanges.length > 0);
    stops.push({
      selector: info.selector, tag: info.tag, text: info.text,
      isButtonOrField: info.isButton || info.isField, focusVisible: info.focusVisible,
      styleVisible: focusVisible, inViewport: info.inViewport,
      detail: `outline ${b.outlineStyle || '?'} ${b.outlineWidth || '?'} → ${c.outlineStyle} ${c.outlineWidth}; shadowChanged=${shadowChanged}; otherChanged=${otherChanged.join(',')}; anc=${JSON.stringify(info.ancChanges)}`,
    });
    if ((info.isButton || info.isField) && info.inViewport && !chosen) {
      chosen = { ...info, tabStop: i + 1, styleVisible: focusVisible };
    }
    if (stops.length >= 14) break;
  }
  const visibleStops = stops.filter((s) => s.inViewport && !/skip/i.test(s.selector));
  const badStops = visibleStops.filter((s) => !s.styleVisible);
  if (!chosen) {
    // fall back to first in-viewport stop
    const first = visibleStops[0];
    if (first) chosen = { ...first, tabStop: 1, styleVisible: first.styleVisible };
  }
  return {
    tested: true,
    stopsCount: stops.length,
    visibleStopsCount: visibleStops.length,
    badStops,
    chosen: chosen ? { selector: chosen.selector, tag: chosen.tag, text: chosen.text, focusVisible: chosen.focusVisible, styleVisible: chosen.styleVisible, tabStop: chosen.tabStop } : null,
    pass: !!chosen && visibleStops.length > 0 && badStops.length === 0 && chosen.styleVisible === true,
    detail: chosen ? `chosen=${chosen.selector} styleVisible=${chosen.styleVisible}; badStops=${badStops.length}/${visibleStops.length}` : 'kein Button/Input per Tab sichtbar fokussierbar',
  };
}

// ---------- contract parsing (flexible) ----------
function loadContract() {
  const r = readJson(CONTRACT_FILE);
  if (!r.exists) return { exists: false, valid: false, path: CONTRACT_FILE, json: null, sha256: null, error: r.error };
  return { exists: true, valid: r.valid, path: CONTRACT_FILE, json: r.json, sha256: sha256File(CONTRACT_FILE), bytes: r.bytes, error: r.error };
}
function contractRegions(json) {
  // layout-contract.json: buttonLabels = { <screenKey>: [labels] | null }. Returns one region per screen key.
  const found = [];
  if (!json || typeof json !== 'object') return found;
  const bl = json.buttonLabels;
  if (bl && typeof bl === 'object' && !Array.isArray(bl)) {
    for (const [key, raw] of Object.entries(bl)) {
      if (!Array.isArray(raw) || !raw.length) continue;
      const labels = raw.map((x) => (x == null ? '' : norm(String(x)))).filter(Boolean);
      if (!labels.length) continue;
      // "[screenshot]" is a placeholder in buttonLabels for screens whose buttons were captured by screenshot only
      if (labels.every((l) => /^\[screenshot\]$/i.test(l))) continue;
      found.push({
        regionRaw: key,
        region: key,
        screen: key,
        labels,
        path: `buttonLabels.${key}`,
        placeholderSkipped: labels.filter((l) => /^\[screenshot\]$/i.test(l)),
      });
    }
    return found;
  }
  return found;
}

// Collect all displayed controls + text labels (DOM order, no viewport clipping, a11y-hidden/inert excluded) + DOM markers.
function collectScreenLabels() {
  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  function visible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity);
      if (!Number.isNaN(o)) op *= o;
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    if (el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }
  function labelOf(el) {
    let l = norm(el.innerText || el.textContent || '');
    if (!l && el.tagName === 'INPUT') l = norm(el.value || el.getAttribute('placeholder') || '');
    if (!l && el.tagName === 'SELECT' && el.selectedOptions && el.selectedOptions[0]) l = norm(el.selectedOptions[0].textContent || '');
    if (!l) l = norm(el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder') || '');
    return l;
  }
  function sel(el) { return window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase(); }
  const INTER = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="radio"], [tabindex]:not([tabindex="-1"])';
  const controls = [], textLabels = [];
  const seenText = new Set();
  let order = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const x = +r.left.toFixed(1), y = +r.top.toFixed(1);
    if (el.matches(INTER)) {
      // Disabled controls stay in the parity set (presence/label/order); `disabled` is recorded.
      const dis = !!(el.disabled || el.getAttribute('aria-disabled') === 'true');
      const l = labelOf(el);
      if (l) controls.push({ label: l.slice(0, 200), selector: sel(el), idx: order++, x, y, disabled: dis });
      continue;
    }
    const direct = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    let l = direct;
    if (!l && !el.children.length) l = norm(el.innerText || el.textContent || '');
    if (!l && !el.children.length) l = norm(el.getAttribute('aria-label') || el.getAttribute('title') || '');
    if (l && l.length <= 80) {
      const key = `${l}|${x}|${y}`;
      if (!seenText.has(key)) { seenText.add(key); textLabels.push({ label: l, selector: sel(el), idx: order++, x, y }); }
    }
  }
  const q = (s) => document.querySelectorAll(s).length;
  const filePane = document.getElementById('file-pane');
  const fileVisible = !!(filePane && !filePane.hidden && filePane.getBoundingClientRect().width > 100);
  return {
    controls: controls.slice(0, 600),
    textLabels: textLabels.slice(0, 600),
    markers: {
      calAdds: q('.cal-add'), calChips: q('.cal-chip'), calEvs: q('.cal-ev'), wkHead: q('.cal-wk-head'),
      taskKebabs: q('.task-kebab'), taskMeta: q('.task-meta'),
      skillToggles: q('.view-skills [role="switch"], .view-skills input[type="checkbox"], .skill-toggle'),
      themeCards: q('.theme-cards, [data-theme-card], .theme-card, .theme-preview'),
    },
    filePaneLeft: fileVisible ? +filePane.getBoundingClientRect().left.toFixed(1) : null,
    viewportW: innerWidth,
  };
}

function labelZone(x, observed) {
  const vw = observed.viewportW || 1440;
  if (vw < 760) return 'all';
  const fl = observed.filePaneLeft;
  const leftMax = Math.min(392, vw * 0.32);
  if (x < leftMax - 8) return 'left';
  if (fl != null && x >= fl - 6) return 'file';
  return 'main';
}

function compareLabelsToContract(expectedLabels, observed, regionKey) {
  // observed: { controls: [{label, idx, x, y}], textLabels: [...], markers: {...}, filePaneLeft, viewportW }
  const controls = (observed.controls || []).map((c) => ({ ...c, f: foldLabel(c.label) }));
  const texts = (observed.textLabels || []).map((c) => ({ ...c, f: foldLabel(c.label) }));
  const markers = observed.markers || {};
  const usedCtrl = new Set(), usedText = new Set();
  const matches = [];
  let lastIdx = -1;
  const seq = [];
  const seenExpected = new Set();
  for (const expRaw of expectedLabels) {
    const exp = foldLabel(expRaw);
    if (!exp) continue;
    if (/^\[screenshot\]$/.test(exp)) { matches.push({ expected: expRaw, found: null, source: 'placeholder-skipped', skipped: true }); continue; }
    const alias = LABEL_ALIASES[exp] || null;
    const markerKey = MARKER_ALIASES_FOLDED[exp] || null;
    const allowReuse = seenExpected.has(exp);
    seenExpected.add(exp);
    let match = null;
    if (markerKey) {
      const v = Number(markers[markerKey] || 0);
      if (v > 0) match = { raw: `[DOM ${markerKey}=${v}]`, source: 'marker', idx: null, pos: null };
    }
    if (!match) {
      const test = (c) => {
        // Short contract labels must not substring-match long transcript/response text.
        if (c.label.length > 80 && exp.length <= 12) return false;
        if (alias) return alias.test(c.label);
        if (c.f === exp) return true;
        if ((c.f.includes(exp) || exp.includes(c.f)) && Math.min(c.f.length, exp.length) >= 3) return true;
        return false;
      };
      const pickCand = (list, used) => {
        const cand = [];
        for (let i = 0; i < list.length; i++) {
          if (!allowReuse && used.has(i)) continue;
          if (test(list[i])) cand.push({ i, c: list[i] });
        }
        if (!cand.length) return null;
        cand.sort((a, b) => {
          const ae = a.c.f === exp ? 0 : 1, be = b.c.f === exp ? 0 : 1;
          if (ae !== be) return ae - be;
          const as = a.c.label.length <= 60 ? 0 : 1, bs = b.c.label.length <= 60 ? 0 : 1;
          if (as !== bs) return as - bs;
          const ao = (a.c.idx ?? 1e9) > lastIdx ? 0 : 1, bo = (b.c.idx ?? 1e9) > lastIdx ? 0 : 1;
          if (ao !== bo) return ao - bo;
          return (a.c.idx ?? 1e9) - (b.c.idx ?? 1e9);
        });
        return cand[0];
      };
      let hit = pickCand(controls, usedCtrl);
      if (hit) { if (!allowReuse) usedCtrl.add(hit.i); match = { raw: hit.c.label, source: 'control', idx: hit.c.idx, pos: { x: hit.c.x, y: hit.c.y } }; }
      else {
        hit = pickCand(texts, usedText);
        if (hit) { if (!allowReuse) usedText.add(hit.i); match = { raw: hit.c.label, source: 'text', idx: hit.c.idx, pos: { x: hit.c.x, y: hit.c.y } }; }
      }
    }
    if (match) {
      if (match.idx != null) lastIdx = Math.max(lastIdx, match.idx);
      matches.push({ expected: expRaw, found: match.raw, source: match.source, domIndex: match.idx ?? null, pos: match.pos || null, idxx: match.idx ?? null });
    } else {
      matches.push({ expected: expRaw, found: null, source: null, missing: true });
    }
  }
  // Order check: DOM order per visual zone (left chrome / main column / file pane; mobile: all) = screen-reader/reading order
  // of the v2 layout (no CSS `order` reordering) and unaffected by transcript scroll position.
  // "Senden" sits at textarea-right in the original (screenshot evidence); the explorer contract lists it last → position-flexible.
  // "+ Neues Projekt" sits in the projects header (right), while buttonLabels.projects lists it after the filter tabs.
  const ORDER_FLEX = new Set(['senden', '+ neues projekt', 'neues projekt']);
  const orderViolations = [];
  const byZone = {};
  for (const m of matches) {
    if (m.missing || m.skipped || m.idxx == null) continue;
    const zone = labelZone(m.pos.x, observed);
    (byZone[zone] = byZone[zone] || []).push(m);
  }
  for (const [zone, list] of Object.entries(byZone)) {
    let prev = null;
    for (const m of list) {
      m.orderViolated = false;
      if (ORDER_FLEX.has(foldLabel(m.expected))) continue;
      if (prev && m.idxx < prev.idxx) {
        m.orderViolated = true;
        orderViolations.push({ expected: m.expected, after: prev.expected, fromIdx: prev.idxx, toIdx: m.idxx, zone });
      }
      prev = m;
    }
  }
  const missing = matches.filter((m) => m.missing).map((m) => m.expected);
  return { matches, missing, orderOk: orderViolations.length === 0, orderViolations };
}

// deviations documented in CONCEPT.md (sections/headings mentioning Abweichungen + following list items, plus inline lines)
function findDocumentedDeviations(conceptText) {
  const lines = String(conceptText || '').split('\n');
  const out = [];
  const seen = new Set();
  const push = (raw) => {
    const t = String(raw || '').replace(/^[#>*\-\s|]+/, '').replace(/\*\*/g, '').trim();
    if (t.length < 8) return;
    const k = t.slice(0, 120).toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push(t.slice(0, 320));
  };
  let inDevSection = false, devLevel = 0;
  for (const l of lines) {
    const hm = l.match(/^(#{1,6})\s+(.*)$/);
    if (hm) {
      const level = hm[1].length;
      if (inDevSection && level <= devLevel) inDevSection = false;
      if (/abweichung|deviation|mini-abw/i.test(hm[2])) { inDevSection = true; devLevel = level; push(hm[2]); }
      else if (inDevSection) push(hm[2]);
      continue;
    }
    if (inDevSection) { if (l.trim()) push(l); continue; }
    if (/abweichung|mini-abweichung|abweichend|deviation/i.test(l)) push(l);
  }
  return out;
}
function deviationMentions(deviations, label, region) {
  const l = foldLabel(label);
  const r = foldLabel(region || '');
  const keyPart = l.replace(/[·+()]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const d of deviations) {
    const dl = foldLabel(d);
    if ((l && dl.includes(l)) || (keyPart.length >= 4 && dl.includes(keyPart))) return d;
    if (r && dl.includes(r) && keyPart.length >= 4 && dl.includes(keyPart.slice(0, Math.min(10, keyPart.length)))) return d;
  }
  // fall back: region key itself mentioned with any deviation keyword context
  if (r && r.length >= 3) {
    for (const d of deviations) {
      const dl = foldLabel(d);
      if (dl.includes(r) && /abweichung|mini|abweichend|ersetzt|statt|entf(ä|ae)llt/i.test(dl)) return d;
    }
  }
  return null;
}

// ---------- gallery (root) ----------
async function validateGallery(staticInfo) {
  const idx = path.join(RESET_ROOT, 'index.html');
  let html = '';
  try { html = fs.readFileSync(idx, 'utf8'); } catch {}
  const galleryJs = (() => { try { return fs.readFileSync(path.join(RESET_ROOT, 'gallery.js'), 'utf8'); } catch { return ''; } })();
  const mentionsAtelierV2 = /atelier[-_ ]?v2/i.test(html) || /atelier[-_ ]?v2/i.test(galleryJs);
  const out = {
    path: idx,
    exists: fs.existsSync(idx),
    updatedWithAtelierV2: mentionsAtelierV2,
    status: mentionsAtelierV2 ? 'getestet' : 'ausstehend',
    testedAt: new Date().toISOString(),
    runtime: { loads: [] },
    summary: {},
    links: { internal: 0, missing: [], external: [], anchorsMissing: [] },
    images: { count: 0, broken: [] },
    lightbox: [],
    touch: {}, contrast: {},
    criteria: {},
  };
  if (!out.exists) { out.status = 'fehlt'; return out; }
  if (!mentionsAtelierV2) return out; // pending; no browser run yet
  // Browser run (offline, 3 viewports × dark/light via toggle, lightbox Esc)
  const { chromium } = loadPlaywright();
  const serverInfo = await startServer(RESET_ROOT);
  const baseUrl = `http://127.0.0.1:${serverInfo.port}`;
  const browser = await chromium.launch({
    executablePath: findChrome(), headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1', '--disable-background-networking', '--disable-component-update', '--no-first-run'],
  });
  const external = [], failedLocal = [], consoleErrors = [], pageErrors = [], websockets = [];
  const isLocal = (u) => u.startsWith(`${baseUrl}/`) || u === baseUrl;
  const allLinks = new Map(), allImages = new Map();
  try {
    for (const vp of VIEWPORTS) {
      const theme = 'dark';
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, locale: 'de-DE' });
      await context.route('**/*', async (route) => {
        const req = route.request(); const u = req.url();
        if (isLocal(u) || /^(data|blob|about):/.test(u)) { try { await route.continue(); } catch (e) {} }
        else { external.push({ viewport: vp.name, url: u.slice(0, 180), resourceType: req.resourceType() }); try { await route.abort('blockedbyclient'); } catch (e) {} }
      });
      const page = await context.newPage();
      page.on('requestfailed', (req) => { const u = req.url(); if (isLocal(u) && !/\/favicon\.ico$/.test(u)) failedLocal.push({ viewport: vp.name, url: u.replace(baseUrl, ''), error: req.failure()?.errorText }); });
      page.on('response', (res) => { const u = res.url(); if (isLocal(u) && res.status() >= 400 && !/\/favicon\.ico$/.test(u)) failedLocal.push({ viewport: vp.name, url: u.replace(baseUrl, ''), status: res.status() }); });
      page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ viewport: vp.name, text: msg.text().slice(0, 240) }); });
      page.on('pageerror', (err) => pageErrors.push({ viewport: vp.name, message: String(err.message).slice(0, 240) }));
      page.on('websocket', (ws) => websockets.push({ viewport: vp.name, url: ws.url().slice(0, 180) }));
      const load = { viewport: vp.name, ok: false };
      try {
        await page.goto(`${baseUrl}/index.html`, { waitUntil: 'load', timeout: 25000 });
        await settle(page);
        await page.waitForFunction(() => { const imgs = [...document.images]; return imgs.length > 0 && imgs.every((i) => i.complete); }, null, { timeout: 4000 }).catch(() => {});
        const dataDark = await page.evaluate(collectPageData, { checkTouch: vp.name === '390x844', focus: false });
        load.dark = {
          overflow: dataDark.overflowX, scrollWidth: dataDark.scrollWidth, innerWidth: dataDark.innerWidth,
          touch: dataDark.touch, contrast: dataDark.contrast,
          layout: { offscreen: dataDark.layout.offscreenCount, overlaps: dataDark.layout.overlapCount, clipped: dataDark.layout.clippedCount, broken: dataDark.layout.brokenImages },
          images: dataDark.layout.imageCount,
        };
        for (const l of (dataDark.controls || [])) { /* noop */ }
        // collect links/images via evaluate
        const meta = await page.evaluate(() => ({
          links: [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.getAttribute('href'), text: String(a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 50) })),
          images: [...document.images].map((img) => ({ src: img.getAttribute('src'), complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight })),
          ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
          toggleSelector: (() => { const b = document.querySelector('#themeToggle, [data-theme-toggle], [aria-label*="Theme" i], [aria-label*="Theme" i]'); return b ? true : false; })(),
        }));
        load.meta = meta;
        for (const l of meta.links) allLinks.set(`${l.href}|${l.text}`, l);
        for (const im of meta.images) allImages.set(im.src, im);
        // theme toggle (if exists)
        const toggled = await page.evaluate(async () => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const btn = document.querySelector('#themeToggle, [data-theme-toggle], [aria-label*="Theme" i], [aria-label*="Design" i]');
          if (!btn) return { ok: false };
          const before = document.documentElement.getAttribute('data-theme') || '';
          btn.click(); await sleep(420);
          const after = document.documentElement.getAttribute('data-theme') || '';
          return { ok: before !== after, before, after };
        });
        load.themeToggle = toggled;
        if (toggled.ok) {
          const dataLight = await page.evaluate(collectPageData, { checkTouch: vp.name === '390x844', focus: false });
          load.light = {
            overflow: dataLight.overflowX, scrollWidth: dataLight.scrollWidth, innerWidth: dataLight.innerWidth,
            touch: dataLight.touch, contrast: dataLight.contrast,
            layout: { offscreen: dataLight.layout.offscreenCount, overlaps: dataLight.layout.overlapCount, clipped: dataLight.layout.clippedCount, broken: dataLight.layout.brokenImages },
          };
        }
        // lightbox: click visible [data-lightbox] trigger, Esc closes
        const lb = await page.evaluate(() => {
          const dlgs = [...document.querySelectorAll('dialog, [role="dialog"], [class*="lightbox"]')].filter((d) => /lightbox/i.test(`${d.id} ${d.className}`));
          return { found: dlgs.length > 0 };
        });
        load.lightboxFound = lb.found;
        if (lb.found) {
          const trigger = await findControl(page, ['lightbox', 'vergrößern', 'vergroessern', 'open image', 'bild öffnen', 'preview'], {});
          // fallback: [data-lightbox] attribute
          let tInfo = trigger;
          if (!tInfo.found) {
            tInfo = await page.evaluate(() => {
              const t = [...document.querySelectorAll('[data-lightbox]')].find((el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; });
              if (!t) return { found: false };
              t.scrollIntoView({ block: 'center' });
              const r = t.getBoundingClientRect();
              return { found: true, center: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, selector: 'data-lightbox' };
            });
          }
          let opened = false, closedByEsc = false;
          if (tInfo.found) {
            // DOM click on the resolved trigger: root gallery uses scroll-behavior:smooth, so scrollIntoView+mouse
            // coordinates can miss while the smooth scroll is still in flight. Fall back to coordinates if no selector.
            const domClicked = tInfo.selector ? await page.evaluate((sel) => {
              try { const el = document.querySelector(sel); if (!el) return false; el.click(); return true; } catch (e) { return false; }
            }, tInfo.selector) : false;
            if (!domClicked) await page.mouse.click(tInfo.center.x, tInfo.center.y);
            await page.waitForTimeout(350);
            // Only the lightbox root(s) count — NOT their inner .lightbox-* children (dialog inner wrapper, close
            // button, figure) which stay display:flex after the dialog closes.
            opened = await page.evaluate(() => {
              const all = [...document.querySelectorAll('dialog, [role="dialog"], [class*="lightbox"]')];
              const roots = all.filter((d) => (!d.parentElement || !d.parentElement.closest('dialog, [class*="lightbox"], [role="dialog"]')) && (/lightbox/i.test(`${d.id} ${d.className}`) || d.getAttribute('aria-labelledby') === 'lightboxTitle'));
              return roots.some((d) => {
                const r = d.getBoundingClientRect(); const cs = getComputedStyle(d);
                return (d.open || (r.width > 100 && r.height > 100)) && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.1;
              });
            });
            if (opened) {
              await page.keyboard.press('Escape'); await page.waitForTimeout(350);
              closedByEsc = await page.evaluate(() => {
                const all = [...document.querySelectorAll('dialog, [role="dialog"], [class*="lightbox"]')];
                const roots = all.filter((d) => (!d.parentElement || !d.parentElement.closest('dialog, [class*="lightbox"], [role="dialog"]')) && (/lightbox/i.test(`${d.id} ${d.className}`) || d.getAttribute('aria-labelledby') === 'lightboxTitle'));
                return roots.length > 0 && roots.every((d) => !d.open && (getComputedStyle(d).display === 'none' || parseFloat(getComputedStyle(d).opacity) < 0.1 || d.hidden));
              });
            }
          }
          load.lightbox = { opened, closedByEsc };
          out.lightbox.push({ viewport: vp.name, opened, closedByEsc, trigger: tInfo.selector || null });
        }
        load.ok = true;
      } catch (e) { load.error = String(e.message || e).slice(0, 300); }
      out.runtime.loads.push(load);
      await context.close().catch(() => {});
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => serverInfo.server.close(r));
  }
  // links + images verification
  for (const [key, l] of allLinks.entries()) {
    const href = (l.href || '').trim();
    if (!href) continue;
    if (/^(mailto:|tel:|javascript:)/i.test(href)) continue;
    if (/^(https?:)?\/\//i.test(href)) { out.links.external.push({ href, text: l.text }); continue; }
    if (href.startsWith('#')) {
      const id = href.slice(1);
      if (!id) continue;
      const ok = out.runtime.loads.some((ld) => ld.meta && ld.meta.ids.includes(id));
      if (!ok) out.links.anchorsMissing.push({ href, text: l.text });
      continue;
    }
    out.links.internal++;
    let target = href.split('#')[0].split('?')[0];
    try { target = decodeURIComponent(target); } catch {}
    const abs = path.resolve(RESET_ROOT, target);
    let ok = false;
    try { const st = fs.statSync(abs); ok = st.isFile() || fs.existsSync(path.join(abs, 'index.html')); } catch {}
    if (!ok) out.links.missing.push({ href, text: l.text });
  }
  for (const [src, im] of allImages.entries()) {
    out.images.count++;
    if (im.complete && im.naturalWidth === 0) out.images.broken.push(src);
  }
  const loads = out.runtime.loads;
  out.external = external; out.failedLocal = failedLocal; out.consoleErrors = consoleErrors; out.pageErrors = pageErrors; out.websockets = websockets;
  const allDark = loads.filter((l) => l.dark);
  const allLight = loads.filter((l) => l.light);
  const touchSource = [...allDark, ...allLight];
  const touchViol = touchSource.flatMap((l) => (l.light ? [] : (l.dark.touch.violations || []).map((v) => ({ viewport: l.viewport, theme: 'dark', ...v }))));
  const touchViolLight = allLight.flatMap((l) => ((l.light.touch.violations || []).map((v) => ({ viewport: l.viewport, theme: 'light', ...v }))));
  const contrastViol = [...allDark.flatMap((l) => (l.dark.contrast.violations || []).map((v) => ({ viewport: l.viewport, theme: 'dark', ...v }))), ...allLight.flatMap((l) => (l.light.contrast.violations || []).map((v) => ({ viewport: l.viewport, theme: 'light', ...v })))];
  const contrastUncertain = [...allDark, ...allLight].reduce((s, l) => s + (l.light ? l.light.contrast.uncertainCount : l.dark.contrast.uncertainCount), 0);
  out.summary = {
    loads: loads.length, loadsOk: loads.filter((l) => l.ok).length,
    external: external.length, failedLocal: failedLocal.length, consoleErrors: consoleErrors.length, pageErrors: pageErrors.length, websockets: websockets.length,
    overflow: [...allDark, ...allLight].filter((l) => (l.light ? l.light.overflow : l.dark.overflow)).length,
    touchViolations: touchViol.length + touchViolLight.length,
    contrastViolations: contrastViol.length,
    contrastUncertain,
    brokenImages: out.images.broken.length,
    missingLinks: out.links.missing.length, externalLinks: out.links.external.length,
    lightboxOpened: out.lightbox.filter((l) => l.opened).length, lightboxEscClosed: out.lightbox.filter((l) => l.opened && l.closedByEsc).length,
  };
  out.criteria = {
    offline: external.length === 0 && websockets.length === 0 && out.links.external.length === 0,
    errors: consoleErrors.length === 0 && pageErrors.length === 0 && failedLocal.length === 0 && loads.every((l) => l.ok),
    overflow: out.summary.overflow === 0,
    images: out.images.count > 0 && out.images.broken.length === 0,
    links: out.links.missing.length === 0 && out.links.anchorsMissing.length === 0,
    touch: out.summary.touchViolations === 0,
    contrast: contrastViol.length === 0,
    lightbox: out.lightbox.length > 0 && out.lightbox.every((l) => l.opened && l.closedByEsc),
  };
  out.criteria.overall = Object.values(out.criteria).every(Boolean);
  return out;
}

// ---------- summary & criteria ----------
function buildCriteria(staticRes, runtimeRes, galleryRes) {
  const crit = [];
  const add = (id, title, pass, detail) => crit.push({ id, title, status: pass === 'pending' ? 'AUSSTEHEND' : (pass ? 'PASS' : 'FAIL'), detail });
  add('files_json', 'Pflichtdateien + JSON gültig (manifest.json, checks.json, CONCEPT.md, index.html)', staticRes.files.pass, staticRes.files.summary);
  add('offline_static', 'Keine externen URLs in Konzeptquellen', staticRes.scan.external.filter((e) => e.code).length === 0, `code-external=${staticRes.scan.external.filter((e) => e.code).length}, doc-external=${staticRes.scan.external.filter((e) => !e.code).length}`);
  add('secrets', 'Keine Secret-Muster in Konzeptquellen', staticRes.scan.secrets.length === 0, `secrets=${staticRes.scan.secrets.length}`);
  add('pngs', 'PNGs vorhanden/nicht leer/Decoder-Dims/manifest-Bytes (alle im Manifest gelisteten)', staticRes.pngs.pass, `count=${staticRes.pngs.count}, listed=${staticRes.pngs.listedUniqueCount}, errors=${staticRes.pngs.errors.length}, missing=${staticRes.pngs.missingListed.length}, empty=${staticRes.pngs.empty.length}`);
  add('offline_runtime', '0 externe Requests/WebSockets im Lauf', runtimeRes.summary.externalRequests === 0 && runtimeRes.summary.websockets === 0, `external=${runtimeRes.summary.externalRequests}, websockets=${runtimeRes.summary.websockets}`);
  add('runtime_errors', '0 Console-/Page-Errors, 0 Exceptions, 0 lokale Request-Fehler', runtimeRes.summary.consoleErrors === 0 && runtimeRes.summary.pageErrors === 0 && runtimeRes.summary.failedLocalRequests === 0 && runtimeRes.summary.loadsFailed === 0, `console=${runtimeRes.summary.consoleErrors}, page=${runtimeRes.summary.pageErrors}, failedLocal=${runtimeRes.summary.failedLocalRequests}, loadErrors=${runtimeRes.summary.loadsFailed}`);
  add('themes', 'Dark/Light werden in allen Läden korrekt gesetzt', runtimeRes.summary.themeMismatches === 0, `mismatches=${runtimeRes.summary.themeMismatches}`);
  add('overflow_viewport', 'Kein horizontaler Overflow / keine offscreen Controls / keine abgeschnittenen Texte/Controls / keine Overlaps / keine kaputten Bilder', runtimeRes.summary.overflowLoads === 0 && runtimeRes.summary.offscreenControls === 0 && runtimeRes.summary.clippedTexts === 0 && runtimeRes.summary.overlaps === 0 && runtimeRes.summary.brokenImages === 0, `overflow=${runtimeRes.summary.overflowLoads}, offscreen=${runtimeRes.summary.offscreenControls}, clipped=${runtimeRes.summary.clippedTexts}, overlaps=${runtimeRes.summary.overlaps}, brokenImgs=${runtimeRes.summary.brokenImages}, maxOverflowPx=${runtimeRes.summary.maxOverflowPx}`);
  add('layout_fidelity', 'Layout-Invarianten gegen Original-Vertrag', runtimeRes.layoutInvariants.status === 'PASS', runtimeRes.layoutInvariants.summary);
  add('button_parity', 'Button-/Control-Parity gegen layout-contract.json', runtimeRes.parity.status === 'PASS' || runtimeRes.parity.status === 'SKIP', runtimeRes.parity.summary);
  add('contrast', 'WCAG-AA-Kontrast Textknoten/Placeholder (0 Verstöße, 0 unbestimmt)', runtimeRes.summary.contrastViolations === 0 && runtimeRes.summary.contrastUncertain === 0, `violations=${runtimeRes.summary.contrastViolations}, uncertain=${runtimeRes.summary.contrastUncertain}, minRatio=${runtimeRes.summary.contrastMinRatio}`);
  add('touch', 'Touch-Ziele ≥44×44 px bei 390×844', runtimeRes.summary.touchViolations === 0, `checked=${runtimeRes.summary.touchChecked}, violations=${runtimeRes.summary.touchViolations}`);
  add('focus', 'Sichtbarer Tastaturfokus', runtimeRes.summary.focusTests > 0 && runtimeRes.summary.focusFailed === 0, `tests=${runtimeRes.summary.focusTests}, failed=${runtimeRes.summary.focusFailed}`);
  add('reduced_motion', 'prefers-reduced-motion: keine Animation/Transition >0,05 s', runtimeRes.summary.motionTests > 0 && runtimeRes.summary.motionFailed === 0, `tests=${runtimeRes.summary.motionTests}, failed=${runtimeRes.summary.motionFailed}`);
  add('overlay_a11y', 'Overlay-A11y (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe)', runtimeRes.overlayTests.length > 0 && runtimeRes.overlayTests.every((t) => t.pass), `tests=${runtimeRes.overlayTests.length}, passed=${runtimeRes.overlayTests.filter((t) => t.pass).length}`);
  add('interactions', 'Interaktionen (Theme, Rail, Kalender, Dialoge, Settings, Explorer/Lightbox, Composer, Mobile Nav/Drawer)', runtimeRes.interactions.length > 0 && runtimeRes.interactions.every((t) => t.pass), `tests=${runtimeRes.interactions.length}, passed=${runtimeRes.interactions.filter((t) => t.pass).length}`);
  if (IS_MOSAIK) add('mosaik_guards', 'Mosaik-Guards (Chrome ohne mix-*, additive Content-Blöcke, mix.css additiv, Manifest-PNGs vollständig)', runtimeRes.mosaikGuards && runtimeRes.mosaikGuards.status === 'PASS', runtimeRes.mosaikGuards ? runtimeRes.mosaikGuards.summary : 'nicht gelaufen');
  add('screenshots_control', 'Eigene Kontroll-Screenshots erzeugt', runtimeRes.controlShots.length > 0 && runtimeRes.controlShots.every((s) => s.exists && s.width > 0), `count=${runtimeRes.controlShots.length}`);
  if (IS_V2) {
    if (!galleryRes) add('gallery', 'Root-Galerie nach Aktualisierung', 'pending', 'Galerie-Gegenprüfung in diesem Lauf zurückgestellt — AUSSTEHEND (Folgeauftrag nach Integrator-Fertigstellung, Lauf mit --gallery-check)');
    else if (galleryRes.status === 'ausstehend') add('gallery', 'Root-Galerie nach Aktualisierung', 'pending', 'Galerie nennt atelier-v2 noch nicht — ausstehend');
    else add('gallery', 'Root-Galerie (offline, Errors, Overflow, Bilder, Links, Touch, Kontrast, Lightbox)', galleryRes.criteria && galleryRes.criteria.overall, JSON.stringify(galleryRes.summary || {}));
  }
  return crit;
}

function exitSummary(staticRes, runtimeRes, galleryRes) {
  const criteria = buildCriteria(staticRes, runtimeRes, galleryRes);
  const overall = criteria.every((c) => c.status === 'PASS' || c.status === 'AUSSTEHEND') && criteria.some((c) => c.status === 'FAIL') === false;
  return { criteria, overall: overall ? (criteria.some((c) => c.status === 'AUSSTEHEND') ? 'PASS (mit ausstehender Galerie)' : 'PASS') : 'FAIL' };
}

// ---------- mosaik guards (atelier-original-mosaik only) ----------
// Verifies the concept's claims: chrome regions contain 0 mix-* elements and keep claimed geometry;
// mix-* blocks live only in content areas (projects/stats/scheduled/day-sheet); mix.css is additive
// (no chrome structural/hiding rules); all manifest-listed PNGs are present/valid.
function parseMixCssRules(cssText) {
  const css = String(cssText || '').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  const walk = (str) => {
    let i = 0; const n = str.length;
    while (i < n) {
      while (i < n && /\s/.test(str[i])) i++;
      if (i >= n) break;
      const j = str.indexOf('{', i);
      if (j < 0) break;
      const prelude = str.slice(i, j).trim();
      let depth = 1, k = j + 1;
      while (k < n && depth > 0) { if (str[k] === '{') depth++; else if (str[k] === '}') depth--; k++; }
      const body = str.slice(j + 1, k - 1);
      if (prelude.startsWith('@')) {
        if (/^@(media|supports|layer)/i.test(prelude)) walk(body);
        else rules.push({ selector: prelude, body, at: true });
      } else {
        for (const sel of prelude.split(',')) rules.push({ selector: sel.trim(), body, at: false });
      }
      i = k;
    }
  };
  walk(css);
  return rules;
}

async function computeMosaikGuards({ browser, staticRes, manifestJson, runtimeRes }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // The matrix server/browser are already closed at this point → own local 127.0.0.1 server for the guard probe.
  const guardSrv = await startServer(RESET_ROOT);
  const baseUrl = `http://127.0.0.1:${guardSrv.port}`;
  const conceptUrl = `${baseUrl}/concepts/${path.basename(CONCEPT_DIR)}/index.html`;
  const checks = [];
  const add = (id, title, ok, detail, extra) => checks.push({ id, title, ok: !!ok, detail, ...(extra || {}) });

  // ---- static: mix.css link order + selector audit ----
  const indexText = fs.readFileSync(path.join(CONCEPT_DIR, 'index.html'), 'utf8');
  const stylesPos = indexText.search(/href=["'](?:\.\/)?styles\.css["']/);
  const mixPos = indexText.search(/href=["'](?:\.\/)?mix\.css["']/);
  add('mix_css_link_order', 'mix.css nach styles.css eingebunden', mixPos >= 0 && stylesPos >= 0 && mixPos > stylesPos, `styles.css@${stylesPos}, mix.css@${mixPos}`);

  const mixCssPath = path.join(CONCEPT_DIR, 'mix.css');
  const mixCss = fs.existsSync(mixCssPath) ? fs.readFileSync(mixCssPath, 'utf8') : '';
  const rules = parseMixCssRules(mixCss);
  const uniqSel = [...new Set(rules.filter((r) => !r.at).map((r) => r.selector))];
  const mixSels = uniqSel.filter((s) => /\.mix-/.test(s));
  const CHROME_SEL_RE = /(^|[^A-Za-z0-9_-])(#rail\b|#session-sidebar\b|#topbar\b|#composer-area\b|#composer\b|#cal-month-grid\b|#cal-week-grid\b|#cal-day-grid\b|#mobile-nav-grid\b|#file-pane\b|\.rail\b|\.topbar\b|\.sidebar\b|\.composer\b|\.mobile-nav\b)/;
  const STRUCTURAL_PROP_RE = /^(display|visibility|opacity|position|top|right|bottom|left|inset|width|height|min-width|min-height|max-width|max-height|margin|margin-.*|padding|padding-.*|flex|flex-.*|grid|grid-.*|order|transform|overflow|overflow-.*|z-index|float|font-size|line-height)$/i;
  const declsOf = (body) => String(body || '').split(';').map((s) => s.trim()).filter(Boolean).map((d) => { const i = d.indexOf(':'); return i > 0 ? { prop: d.slice(0, i).trim().toLowerCase(), value: d.slice(i + 1).trim() } : null; }).filter(Boolean);
  const chromeSel = uniqSel.filter((s) => CHROME_SEL_RE.test(s));
  const chromeMixViolations = [];
  const chromeStructural = [];
  for (const r of rules) {
    if (r.at || !CHROME_SEL_RE.test(r.selector)) continue;
    const decls = declsOf(r.body);
    if (/\.mix-/.test(r.selector)) chromeMixViolations.push({ selector: r.selector, decls: decls.map((d) => `${d.prop}:${d.value}`).join('; ') });
    const structural = decls.filter((d) => STRUCTURAL_PROP_RE.test(d.prop));
    if (structural.length) chromeStructural.push({ selector: r.selector, decls: structural.map((d) => `${d.prop}:${d.value}`).join('; ') });
  }
  const hidingRules = [];
  for (const r of rules) {
    if (r.at || /\.mix-/.test(r.selector)) continue;
    const h = declsOf(r.body).filter((d) => (d.prop === 'display' && /^none\b/i.test(d.value)) || (d.prop === 'visibility' && /^hidden\b/i.test(d.value)) || (d.prop === 'opacity' && parseFloat(d.value) === 0));
    if (h.length) hidingRules.push({ selector: r.selector, decls: h.map((d) => `${d.prop}:${d.value}`).join('; ') });
  }
  const chromeSelAudit = chromeSel.map((sel) => {
    const rs = rules.filter((r) => !r.at && r.selector === sel);
    const decls = [...new Set(rs.flatMap((r) => declsOf(r.body).map((d) => `${d.prop}:${d.value}`)))];
    return { selector: sel, decls: decls.slice(0, 10), materialOnly: !decls.some((d) => STRUCTURAL_PROP_RE.test(d.split(':')[0])) };
  });
  add('mix_css_additive', 'mix.css additiv: keine Chrome-Regel mit mix-*/Layout/Hide, keine Hide-Regeln auf Original-Selektoren',
    chromeMixViolations.length === 0 && chromeStructural.length === 0 && hidingRules.length === 0,
    `selectors=${uniqSel.length}, mix-*=${mixSels.length}, chrome=${chromeSel.length}, chromeMix=${chromeMixViolations.length}, chromeStructural=${chromeStructural.length}, hiding=${hidingRules.length}`,
    { mixSelectorCount: mixSels.length, chromeSelectors: chromeSelAudit, chromeMixViolations, chromeStructural, hidingRules });

  // ---- static: manifest PNG completeness (41 for mosaik) ----
  const manifestShots = (manifestJson && Array.isArray(manifestJson.screenshots)) ? manifestJson.screenshots : [];
  const manifestFiles = manifestShots.map((s) => s.file).filter(Boolean);
  const pngItems = staticRes.pngs.items || [];
  const pngByFile = new Map(pngItems.map((i) => [i.file, i]));
  const missingPngs = manifestFiles.filter((f) => { const it = pngByFile.get(f); return !it || !it.exists; });
  const badPngs = manifestShots.filter((s) => { const it = pngByFile.get(s.file); return !it || !it.exists || !it.dimsMatchManifest || !it.bytesMatchManifest || !it.nonEmpty; }).map((s) => s.file);
  const pngDirCount = walkFiles(path.join(CONCEPT_DIR, 'png'), ['.png']).length;
  add('pngs_manifest_complete', 'Alle im Manifest gelisteten PNGs vollständig (Existenz/Maße/Bytes/nicht leer, keine ungelisteten)',
    manifestFiles.length > 0 && missingPngs.length === 0 && badPngs.length === 0 && pngDirCount === manifestFiles.length,
    `manifest=${manifestFiles.length}, dir=${pngDirCount}, missing=${missingPngs.length}, invalid=${badPngs.length}`,
    { manifestCount: manifestFiles.length, dirCount: pngDirCount, missingPngs, badPngs: badPngs.slice(0, 10) });

  // ---- runtime probe ----
  const guardProbe = () => {
    const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), vis: vis(el) }; };
    const chromeRoots = { rail: '#rail', sidebar: '#session-sidebar', topbar: '#topbar', composerArea: '#composer-area', composer: '#composer', calMonth: '#cal-month-grid', calWeek: '#cal-week-grid', calDay: '#cal-day-grid', mobileNav: '#mobile-nav-grid', filePane: '#file-pane', settingsModal: '#settings-modal' };
    const chromeMix = {};
    for (const [k, sel] of Object.entries(chromeRoots)) {
      let n = 0;
      for (const root of document.querySelectorAll(sel)) if (root.matches('[class*="mix-"]') || root.querySelector('[class*="mix-"]')) n++;
      chromeMix[k] = n;
    }
    const allowed = ['.view-projects', '.view-stats', '.view-scheduled', '#day-sheet'];
    const mixEls = [...document.querySelectorAll('[class*="mix-"]')];
    let inAllowed = 0; const outside = []; const byArea = {};
    for (const el of mixEls) {
      const owner = allowed.map((s) => ({ s, el: el.closest(s) })).find((o) => o.el);
      if (owner) { inAllowed++; byArea[owner.s] = (byArea[owner.s] || 0) + 1; }
      else outside.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 80), parent: el.parentElement ? (el.parentElement.id || el.parentElement.className || '').toString().slice(0, 50) : '', text: String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30) });
    }
    let mixSheetLoaded = false; let mixSheetRules = 0;
    try {
      for (const s of document.styleSheets) if (/mix\.css/.test(s.href || '')) { mixSheetLoaded = true; try { mixSheetRules = s.cssRules.length; } catch (e) { mixSheetRules = -1; } }
    } catch (e) {}
    const cal = (() => {
      const g = document.querySelector('#cal-month-grid'); if (!g) return null;
      const cells = [...g.querySelectorAll('.cal-cell')].filter(vis);
      const xs = new Set(cells.map((c) => Math.round(c.getBoundingClientRect().left)));
      const ys = new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top)));
      return { cells: cells.length, cols: xs.size, rows: ys.size };
    })();
    const blocks = {
      widgets: document.querySelectorAll('.view-projects .mix-projects-widgets .mix-widget').length,
      kpi: document.querySelectorAll('.view-stats .mix-bento .mix-kpi').length,
      bars: document.querySelectorAll('.view-stats .mix-bars .mix-bar-row').length,
      statsNote: document.querySelectorAll('.view-stats .mix-stats-note').length,
      tasks: document.querySelectorAll('.view-scheduled #task-list.mix-bento-tasks .task-card').length,
      dsRows: document.querySelectorAll('#day-sheet .daysheet-list .ds-row').length,
    };
    const settings = (() => {
      const m = document.querySelector('#settings-modal'); if (!m || !vis(m)) return null;
      const cs = getComputedStyle(m);
      return { cls: String(m.className), cols: cs.gridTemplateColumns, colsCount: cs.gridTemplateColumns.split(' ').filter((x) => parseFloat(x) > 1).length, providersVisible: vis(document.querySelector('#settings-providers')), rect: rect('#settings-modal') };
    })();
    const navGrid = (() => {
      const g = document.querySelector('#mobile-nav-grid'); if (!g || !vis(g)) return null;
      const cells = [...g.querySelectorAll('.mnav-cell')].filter(vis);
      const extraButtons = [...g.querySelectorAll('button')].filter((b) => !b.classList.contains('mnav-cell') && vis(b)).map((b) => String(b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim());
      return { cells: cells.length, cols: new Set(cells.map((c) => Math.round(c.getBoundingClientRect().left))).size, rows: new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top))).size, extraButtons };
    })();
    return {
      rail: rect('#rail'), sidebar: rect('#session-sidebar'), topbar: rect('#topbar'), main: rect('#main-content'),
      composer: rect('#composer'), filePane: rect('#file-pane'), transcript: rect('#transcript'),
      calendarGrid: cal, mix: { total: mixEls.length, inAllowed, outsideCount: outside.length, outside: outside.slice(0, 8), byArea, chromeMix, mixSheetLoaded, mixSheetRules },
      blocks, settings, navGrid,
    };
  };

  const states = {};
  const probeExternal = [];
  let probeCtx = null;
  const isLocal = (u) => u.startsWith(`${baseUrl}/`) || u === baseUrl || u.startsWith(`http://localhost:${baseUrl.split(':')[2]}/`);
  const routeHandler = async (route) => {
    const req = route.request(); const u = req.url();
    if (isLocal(u) || /^(data|blob|about):/.test(u)) { try { await route.continue(); } catch (e) {} }
    else { probeExternal.push(u.slice(0, 160)); try { await route.abort('blockedbyclient'); } catch (e) {} }
  };
  const openAndProbe = async (ctx, name, query, act) => {
    const page = await ctx.newPage();
    try {
      await page.goto(query ? `${conceptUrl}${query}` : conceptUrl, { waitUntil: 'load', timeout: 20000 });
      await wait(450);
      if (act === 'nav') { await page.click('#mobile-nav-trigger', { timeout: 3000 }).catch(() => {}); await wait(350); }
      if (act === 'drawer') { await page.click('#mobile-sidebar-trigger', { timeout: 3000 }).catch(() => {}); await wait(350); }
      const res = await page.evaluate(guardProbe);
      states[name] = { query, ...res };
    } catch (e) {
      states[name] = { query, error: String(e.message || e).slice(0, 200) };
    } finally { await page.close().catch(() => {}); }
  };
  try {
    probeCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'de-DE', colorScheme: 'dark' });
    await probeCtx.route('**/*', routeHandler);
    await openAndProbe(probeCtx, 'desktop/projects', '?view=projects&theme=dark');
    await openAndProbe(probeCtx, 'desktop/stats', '?view=stats&theme=dark');
    await openAndProbe(probeCtx, 'desktop/scheduled', '?view=scheduled&theme=dark');
    await openAndProbe(probeCtx, 'desktop/chat', '?view=chat&theme=dark');
    await openAndProbe(probeCtx, 'desktop/calendar', '?view=calendar&theme=dark');
    await openAndProbe(probeCtx, 'desktop/day-sheet', '?view=calendar&overlay=day-sheet&date=2026-12-21&theme=dark');
    await openAndProbe(probeCtx, 'desktop/explorer', '?view=explorer&file=README.md&theme=dark');
    await openAndProbe(probeCtx, 'desktop/settings', '?overlay=settings&tab=models&theme=dark');
    await probeCtx.close().catch(() => {});
    probeCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'de-DE', colorScheme: 'dark', isMobile: true, hasTouch: true });
    await probeCtx.route('**/*', routeHandler);
    await openAndProbe(probeCtx, 'mobile/projects', '?view=projects&theme=dark');
    await openAndProbe(probeCtx, 'mobile/chat', '?view=chat&theme=dark');
    await openAndProbe(probeCtx, 'mobile/nav', '?view=chat&theme=dark', 'nav');
    await openAndProbe(probeCtx, 'mobile/drawer', '?view=chat&theme=dark', 'drawer');
  } finally {
    if (probeCtx) await probeCtx.close().catch(() => {});
    try { guardSrv.server.close(); } catch (e) {}
  }

  const stateNames = Object.keys(states);
  // 1) chrome regions free of mix-* across all probed states
  const chromeViolations = [];
  for (const [name, st] of Object.entries(states)) {
    if (!st || st.error) { chromeViolations.push({ state: name, region: 'state', count: -1, error: st && st.error }); continue; }
    for (const [region, n] of Object.entries(st.mix.chromeMix || {})) if (n > 0) chromeViolations.push({ state: name, region, count: n });
  }
  add('no_mix_in_chrome_dom', 'Chrome-Regionen (Rail/Sidebar/Topbar/Composer/Kalender/Settings/Mobile-Nav) enthalten 0 [class*="mix-"]',
    chromeViolations.length === 0 && stateNames.length >= 10,
    `states=${stateNames.length}, violations=${chromeViolations.length}, externalProbeRequests=${probeExternal.length}`,
    { violations: chromeViolations, externalProbeRequests: probeExternal.slice(0, 5) });

  // 2) all mix-* elements live in content areas
  const contentOutside = [];
  let mixTotal = 0; let mixInAllowed = 0;
  for (const [name, st] of Object.entries(states)) {
    if (!st || st.error) continue;
    mixTotal = Math.max(mixTotal, st.mix.total);
    mixInAllowed = Math.min(mixInAllowed || st.mix.inAllowed, st.mix.inAllowed);
    if (st.mix.outsideCount > 0) contentOutside.push({ state: name, count: st.mix.outsideCount, samples: st.mix.outside.slice(0, 4) });
  }
  const firstState = states['desktop/projects'] || {};
  add('mix_only_in_content', 'Alle mix-* Elemente liegen nur in Content-Flächen (.view-projects/.view-stats/.view-scheduled/#day-sheet)',
    contentOutside.length === 0 && mixTotal > 0,
    `mixEls=${mixTotal}, inAllowed=${mixInAllowed}, outsideStates=${contentOutside.length}, byArea=${JSON.stringify((firstState.mix && firstState.mix.byArea) || {})}`,
    { mixEls: mixTotal, byArea: (firstState.mix && firstState.mix.byArea) || {}, outside: contentOutside });

  // 3) additive content blocks present with expected counts
  const bProjects = (states['desktop/projects'] || {}).blocks || {};
  const bStats = (states['desktop/stats'] || {}).blocks || {};
  const bSched = (states['desktop/scheduled'] || {}).blocks || {};
  const bSheet = (states['desktop/day-sheet'] || {}).blocks || {};
  const blocksMeasured = { projectsWidgets: bProjects.widgets, statsKpi: bStats.kpi, statsBars: bStats.bars, statsNote: bStats.statsNote, scheduledTasks: bSched.tasks, daySheetRows: bSheet.dsRows };
  const blocksOk = blocksMeasured.projectsWidgets === 5 && blocksMeasured.statsKpi === 7 && blocksMeasured.statsBars === 3 && blocksMeasured.statsNote === 1 && blocksMeasured.scheduledTasks === 3 && blocksMeasured.daySheetRows === 3;
  add('mix_blocks_present', 'Mosaik-Blöcke vorhanden: 5 Projekt-Widgets, 7 KPI-Kacheln, 3 Balken, 3 Bento-Tasks, Day-Sheet-Karten',
    blocksOk, `widgets=${blocksMeasured.projectsWidgets}/5, kpi=${blocksMeasured.statsKpi}/7, bars=${blocksMeasured.statsBars}/3, statsNote=${blocksMeasured.statsNote}/1, tasks=${blocksMeasured.scheduledTasks}/3, dsRows=${blocksMeasured.daySheetRows}/3`,
    blocksMeasured);

  // 4) mix.css loaded last and active in runtime
  const mixSheetStates = stateNames.filter((n) => states[n] && states[n].mix && states[n].mix.mixSheetLoaded && states[n].mix.mixSheetRules > 0);
  const mixRuleCounts = stateNames.map((n) => (states[n] && states[n].mix ? states[n].mix.mixSheetRules : 0));
  add('mix_css_loaded', 'mix.css im Browser geladen (letztes Stylesheet) und wirksam',
    mixSheetStates.length === stateNames.length && stateNames.length > 0,
    `statesLoaded=${mixSheetStates.length}/${stateNames.length}, rules=${Math.min(...mixRuleCounts)}..${Math.max(...mixRuleCounts)}`,
    { statesLoaded: mixSheetStates.length, states: stateNames.length });

  // 5) chrome geometry claim (rail 72, sidebar 320, topbar 48, main x 392, transcript 760, file pane 575, calendar 7x6, settings 3 col, nav grid 3x3)
  const geomFailures = [];
  const expectNum = (label, actual, expected, tol = 0) => { if (typeof actual !== 'number' || Math.abs(actual - expected) > tol) geomFailures.push({ label, expected, actual }); };
  const proj = states['desktop/projects'] || {};
  const calS = states['desktop/calendar'] || {};
  const expS = states['desktop/explorer'] || {};
  const chatS = states['desktop/chat'] || {};
  const setS = states['desktop/settings'] || {};
  const navS = states['mobile/nav'] || {};
  const drawerS = states['mobile/drawer'] || {};
  expectNum('rail.w', proj.rail && proj.rail.w, 72);
  expectNum('sidebar.w', proj.sidebar && proj.sidebar.w, 320);
  expectNum('topbar.h', proj.topbar && proj.topbar.h, 48);
  expectNum('main.x', proj.main && proj.main.x, 392);
  expectNum('calendar.cells', calS.calendarGrid && calS.calendarGrid.cells, 42);
  expectNum('calendar.cols', calS.calendarGrid && calS.calendarGrid.cols, 7);
  expectNum('calendar.rows', calS.calendarGrid && calS.calendarGrid.rows, 6);
  expectNum('transcript.w', chatS.transcript && chatS.transcript.w, 760, 2);
  expectNum('explorer.main.w', expS.main && expS.main.w, 473);
  expectNum('explorer.filePane.w', expS.filePane && expS.filePane.w, 575);
  expectNum('explorer.filePane.right', expS.filePane ? expS.filePane.x + expS.filePane.w : null, 1440, 1);
  expectNum('composer.w', chatS.composer && chatS.composer.w, 840, 2);
  if (chatS.composer && chatS.main) expectNum('composer.center', +(chatS.composer.x + chatS.composer.w / 2).toFixed(1), +(chatS.main.x + chatS.main.w / 2).toFixed(1), 2);
  if (!setS.settings) geomFailures.push({ label: 'settings.desktop.open', expected: 'open (3 cols, providers visible)', actual: null });
  else {
    expectNum('settings.cols', setS.settings.colsCount, 3);
    if (!setS.settings.providersVisible) geomFailures.push({ label: 'settings.providersVisible', expected: true, actual: false });
    expectNum('settings.w', setS.settings.rect && setS.settings.rect.w, 1180, 2);
  }
  if (!navS.navGrid) geomFailures.push({ label: 'mobile.navGrid.open', expected: 'open', actual: null });
  else {
    expectNum('navGrid.cells', navS.navGrid.cells, 9);
    expectNum('navGrid.cols', navS.navGrid.cols, 3);
    expectNum('navGrid.rows', navS.navGrid.rows, 3);
    if (!navS.navGrid.extraButtons.some((b) => /schlie(ß|ss)en|close/i.test(b))) geomFailures.push({ label: 'navGrid.closeButton', expected: 'Navigation schließen (Kopfstreifen)', actual: navS.navGrid.extraButtons });
  }
  if (!drawerS.sidebar || !drawerS.sidebar.vis) geomFailures.push({ label: 'mobile.drawer.sidebar.visible', expected: true, actual: drawerS.sidebar && drawerS.sidebar.vis });
  const geomMeasured = {
    railW: proj.rail && proj.rail.w, sidebarW: proj.sidebar && proj.sidebar.w, topbarH: proj.topbar && proj.topbar.h, mainX: proj.main && proj.main.x,
    transcriptW: chatS.transcript && chatS.transcript.w, composerW: chatS.composer && chatS.composer.w,
    explorerMainW: expS.main && expS.main.w, explorerPaneW: expS.filePane && expS.filePane.w,
    calendarGrid: calS.calendarGrid || null,
    settingsCols: setS.settings ? setS.settings.colsCount : null, settingsProvidersVisible: setS.settings ? setS.settings.providersVisible : null, settingsW: setS.settings && setS.settings.rect && setS.settings.rect.w,
    navGrid: navS.navGrid || null,
  };
  add('chrome_geometry_claim', 'Chrome-Geometrie entspricht Konzept-Anspruch (Rail 72/Sidebar 320/Topbar 48/Main x=392/Transcript 760/Dateipane 575/Kalender 7×6/Settings 3-spaltig/Nav 3×3)',
    geomFailures.length === 0, `checks=${13 + 3}, failed=${geomFailures.length}${geomFailures.length ? ' (' + geomFailures.map((f) => f.label).join(', ') + ')' : ''}`,
    { failures: geomFailures, measured: geomMeasured });

  // 6) original chrome controls unchanged (parity + interactions + invariants + overlay tests)
  const parityOk = runtimeRes.parity && runtimeRes.parity.status === 'PASS';
  const interOk = runtimeRes.interactions && runtimeRes.interactions.length > 0 && runtimeRes.interactions.every((t) => t.pass);
  const invChecks = runtimeRes.layoutInvariants && runtimeRes.layoutInvariants.checks ? runtimeRes.layoutInvariants.checks : [];
  const invOk = invChecks.length > 0 && invChecks.every((c) => c.ok);
  const ovTests = runtimeRes.overlayTests || [];
  const ovOk = ovTests.length > 0 && ovTests.every((t) => t.pass);
  add('chrome_controls_unchanged', 'Original-Controls/Chrome unverändert (Button-Parity, Interaktionen, Layout-Invarianten, Overlays)',
    !!(parityOk && interOk && invOk && ovOk),
    `parity=${runtimeRes.parity ? runtimeRes.parity.status : 'n/a'} (${runtimeRes.parity ? runtimeRes.parity.summary : ''}), interactions=${(runtimeRes.interactions || []).filter((t) => t.pass).length}/${(runtimeRes.interactions || []).length}, invariants=${invChecks.filter((c) => c.ok).length}/${invChecks.length}, overlays=${ovTests.filter((t) => t.pass).length}/${ovTests.length}`);

  const failed = checks.filter((c) => !c.ok).map((c) => c.id);
  const summary = `${checks.length - failed.length}/${checks.length} Guards ok; FAIL: ${failed.length ? failed.join(', ') : '-'}`;
  return { status: failed.length === 0 ? 'PASS' : 'FAIL', summary, checks, states, stateNames, probeExternal };
}

// ---------- main ----------
async function main() {
  const args = parseArgs(process.argv.slice(2));
  const t0 = Date.now();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (args.shots) fs.mkdirSync(SHOT_DIR, { recursive: true });

  // ----- static checks -----
  const staticRes = {};
  const required = ['index.html', 'styles.css', 'app.js', 'fonts.css', 'manifest.json', 'checks.json', 'CONCEPT.md'];
  // styles/app file names may differ; record all top-level files
  const topFiles = fs.existsSync(CONCEPT_DIR)
    ? fs.readdirSync(CONCEPT_DIR, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name).sort()
    : [];
  const statOf = (rel) => {
    const f = path.join(CONCEPT_DIR, rel);
    try { const st = fs.statSync(f); return { exists: true, bytes: st.size, mtime: st.mtime.toISOString(), mtimeMs: st.mtimeMs }; } catch { return { exists: false, bytes: 0 }; }
  };
  const manifest = readJson(path.join(CONCEPT_DIR, 'manifest.json'));
  const checks = readJson(path.join(CONCEPT_DIR, 'checks.json'));
  let conceptText = '';
  try { conceptText = fs.readFileSync(path.join(CONCEPT_DIR, 'CONCEPT.md'), 'utf8'); } catch {}
  staticRes.conceptDir = CONCEPT_DIR;
  staticRes.topFiles = topFiles;
  staticRes.filesDetail = { indexHtml: statOf('index.html'), manifest: { exists: manifest.exists, valid: manifest.valid, bytes: manifest.bytes, error: manifest.error }, checks: { exists: checks.exists, valid: checks.valid, bytes: checks.bytes, error: checks.error }, conceptMd: statOf('CONCEPT.md') };
  const coreEssential = ['index.html', 'manifest.json', 'checks.json', 'CONCEPT.md'];
  if (IS_MOSAIK) coreEssential.push('mix.css');
  const missingEssential = coreEssential.filter((f) => !fs.existsSync(path.join(CONCEPT_DIR, f)));
  staticRes.files = {
    pass: missingEssential.length === 0 && manifest.valid && checks.valid,
    missing: missingEssential,
    summary: `missing=[${missingEssential.join(',')}] manifestValid=${manifest.valid} checksValid=${checks.valid} files=${topFiles.length}`,
  };
  staticRes.scan = scanSources(CONCEPT_DIR);
  staticRes.pngs = await validatePngs(CONCEPT_DIR, manifest.valid ? manifest.json : null);
  staticRes.hashes = sha256Artifacts(CONCEPT_DIR);
  staticRes.checksJsonShape = checks.valid ? { topKeys: Object.keys(checks.json || {}).slice(0, 20) } : null;
  staticRes.manifestShape = manifest.valid ? {
    topKeys: Object.keys(manifest.json || {}).slice(0, 30),
    screens: Array.isArray(manifest.json?.screens) ? manifest.json.screens.map((s) => (typeof s === 'string' ? s : { id: s.id || s.screen || s.name, url: s.url || s.href || null, title: s.title || null })) : null,
    screenshotsCount: Array.isArray(manifest.json?.screenshots) ? manifest.json.screenshots.length : null,
  } : null;
  staticRes.contract = (() => { const c = loadContract(); return { exists: c.exists, valid: c.valid, path: c.path, sha256: c.sha256 || null, bytes: c.bytes || 0, error: c.error || null, _json: c.json }; })();
  staticRes.conceptMd = { exists: !!conceptText, headings: conceptText.split('\n').filter((l) => /^#{1,3}\s/.test(l)).slice(0, 25).map((l) => l.trim().slice(0, 140)), deviations: findDocumentedDeviations(conceptText) };

  // ----- runtime -----
  const runtimeRes = {
    available: fs.existsSync(path.join(CONCEPT_DIR, 'index.html')),
    url: null, browser: null, viewports: VIEWPORTS.map((v) => v.name), themes: THEMES,
    screens: [], loads: [], geometry: {}, calendar: {}, login: {}, overlayTests: [], interactions: [],
    parity: { status: 'SKIP', regions: [], summary: 'kein Contract/kein Lauf' },
    layoutInvariants: { status: 'FAIL', checks: [], summary: 'nicht gelaufen' },
    controlShots: [],
    summary: { loads: 0, loadsFailed: 0, externalRequests: 0, websockets: 0, consoleErrors: 0, pageErrors: 0, failedLocalRequests: 0, themeMismatches: 0, overflowLoads: 0, maxOverflowPx: 0, offscreenControls: 0, clippedTexts: 0, overlaps: 0, brokenImages: 0, contrastViolations: 0, contrastUncertain: 0, contrastMinRatio: null, touchChecked: 0, touchViolations: 0, focusTests: 0, focusFailed: 0, motionTests: 0, motionFailed: 0 },
    externalRequests: [], websocketsList: [], consoleErrors: [], pageErrors: [], failedLocalRequests: [], notes: [],
  };
  if (runtimeRes.available) {
    const { chromium } = loadPlaywright();
    const serverInfo = await startServer(RESET_ROOT);
    const baseUrl = `http://127.0.0.1:${serverInfo.port}`;
    runtimeRes.baseUrl = baseUrl;
    const browser = await chromium.launch({
      executablePath: findChrome(), headless: true,
      args: [
        '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1',
        '--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--disable-default-apps', '--disable-extensions', '--no-first-run', '--no-default-browser-check',
        '--disable-client-side-phishing-detection', '--disable-domain-reliability', '--disable-breakpad',
        '--metrics-recording-only', '--disable-features=Translate,MediaRouter,OptimizationHints,InterestFeedContentSuggestions',
      ],
    });
    runtimeRes.browser = { name: 'Chrome for Testing', executablePath: findChrome(), headless: true, playwright: 'playwright-core (repo node_modules)' };
    const externalRequests = [], failedLocal = [], consoleErrors = [], pageErrors = [], websockets = [];
    let currentTag = '';
    const isLocalUrl = (u) => u.startsWith(`${baseUrl}/`) || u === baseUrl || u.startsWith(`http://localhost:${serverInfo.port}/`);
    const isInlineScheme = (u) => /^(data|blob|about):/.test(u);
    const conceptRel = `/concepts/${path.basename(CONCEPT_DIR)}`;
    const conceptUrl = `${baseUrl}${conceptRel}/index.html`;
    const attachPageListeners = (page, tagRef) => {
      page.on('requestfailed', (req) => { const u = req.url(); if (isLocalUrl(u) && !/\/favicon\.ico$/.test(u)) failedLocal.push({ tag: tagRef.tag, url: u.replace(baseUrl, ''), resourceType: req.resourceType(), error: req.failure() ? req.failure().errorText : 'failed' }); });
      page.on('response', (res) => { const u = res.url(); if (isLocalUrl(u) && res.status() >= 400 && !/\/favicon\.ico$/.test(u)) failedLocal.push({ tag: tagRef.tag, url: u.replace(baseUrl, ''), status: res.status(), resourceType: res.request().resourceType() }); });
      page.on('console', (msg) => { if (msg.type() === 'error') { const loc = msg.location(); consoleErrors.push({ tag: tagRef.tag, text: msg.text().slice(0, 260), location: loc && loc.url ? loc.url.replace(baseUrl, '').slice(0, 120) : '' }); } });
      page.on('pageerror', (err) => pageErrors.push({ tag: tagRef.tag, message: String(err && err.message ? err.message : err).slice(0, 260) }));
      page.on('websocket', (ws) => websockets.push({ tag: tagRef.tag, url: ws.url().slice(0, 200) }));
    };

    // ---- discover screens/url structure ----
    let indexHtmlText = '';
    let jsText = '';
    try { indexHtmlText = fs.readFileSync(path.join(CONCEPT_DIR, 'index.html'), 'utf8'); } catch {}
    for (const f of walkFiles(CONCEPT_DIR, ['.js', '.mjs']).filter((p) => !/verify\.mjs|render\.mjs|qa\.mjs/.test(p))) {
      try { jsText += '\n' + fs.readFileSync(f, 'utf8'); } catch {}
    }
    const allSrc = `${indexHtmlText}\n${jsText}`;
    const viewIds = new Set();
    for (const m of allSrc.matchAll(/data-view=["']([a-z0-9_-]+)["']/gi)) viewIds.add(m[1].toLowerCase());
    const urlParam = /get\(\s*['"]view['"]\s*\)|[?&]view=|view\s*===?\s*.*search|search.*\bview\b/.test(allSrc) ? 'view' : 'screen';
    let screens = [];
    const manifestScreens = (manifest.valid && Array.isArray(manifest.json?.screens)) ? manifest.json.screens : [];
    for (const s of manifestScreens) {
      if (typeof s === 'string') screens.push({ id: s, url: `index.html?${urlParam}=${encodeURIComponent(s)}`, title: s, from: 'manifest' });
      else if (s && typeof s === 'object') {
        const id = s.id || s.screen || s.name || s.key || s.view;
        if (!id) continue;
        const url = s.url || s.href || `index.html?${urlParam}=${encodeURIComponent(id)}`;
        screens.push({ id: String(id), url: String(url), title: s.title || null, from: 'manifest' });
      }
    }
    const foundIds = new Set();
    for (const id of viewIds) foundIds.add(id);
    for (const m of allSrc.matchAll(/[?&](?:screen|view)=([a-z0-9_-]+)/gi)) foundIds.add(m[1].toLowerCase());
    for (const m of allSrc.matchAll(/(?:screen|view)\s*===?\s*["']([a-z0-9_-]+)["']/gi)) foundIds.add(m[1].toLowerCase());
    for (const m of allSrc.matchAll(/case\s+["']([a-z0-9_-]+)["']\s*:/gi)) foundIds.add(m[1].toLowerCase());
    const extraAuth = ['login', 'recover'].filter((x) => new RegExp(`\\?view=${x}|data-view=["']${x}|auth-${x}`, 'i').test(allSrc));
    for (const id of [...foundIds, ...extraAuth]) {
      if (['dark', 'light', 'true', 'false', 'all', 'none', 'open', 'close', 'list', 'grid', 'month', 'week', 'day', 'next', 'prev'].includes(id)) continue;
      if (screens.some((s) => s.id === id)) continue;
      if (!viewIds.has(id) && !CORE_SCREENS.includes(id) && !extraAuth.includes(id)) continue;
      screens.push({ id, url: `index.html?${urlParam}=${encodeURIComponent(id)}`, title: null, from: 'source-scan' });
    }
    // Query-only chat sub-views (no data-view of their own): empty session (#chat-empty) and explorer with open file (#file-pane)
    const hasEmptyView = /(?:^|[{,\s])["']?empty["']?\s*:\s*["']chat["']|view\s*===?\s*["']empty["']/.test(allSrc);
    const hasExplorerView = /(?:^|[{,\s])["']?explorer["']?\s*:\s*["']chat["']|view\s*===?\s*["']explorer["']/.test(allSrc);
    if (hasEmptyView && !screens.some((s) => s.id === 'chat-empty')) screens.push({ id: 'chat-empty', url: `index.html?${urlParam}=empty`, title: 'Chat leer (New Session)', from: 'source-scan', probeKind: 'chat-empty' });
    if (hasExplorerView && !screens.some((s) => s.id === 'explorer-file-open')) screens.push({ id: 'explorer-file-open', url: `index.html?${urlParam}=explorer&file=README.md`, title: 'Explorer (Datei offen)', from: 'source-scan', probeKind: 'explorer-file-open' });
    const screenBaseUrl = (s) => {
      const u = String(s.url || '');
      if (/^https?:\/\//i.test(u)) return u;
      if (u.startsWith('/')) return `${baseUrl}${u}`;
      if (u.startsWith('?')) return `${conceptUrl}${u}`;
      return `${conceptUrl.replace(/index\.html$/, '')}${u}`;
    };
    // probe screens: load each at 1440 dark, check it renders and that the view parameter actually switches the view
    const probeContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'de-DE', colorScheme: 'dark' });
    await probeContext.route('**/*', async (route) => {
      const req = route.request(); const u = req.url();
      if (isLocalUrl(u) || isInlineScheme(u)) { try { await route.continue(); } catch (e) {} }
      else { externalRequests.push({ tag: 'probe', url: u.slice(0, 200), resourceType: req.resourceType() }); try { await route.abort('blockedbyclient'); } catch (e) {} }
    });
    const screenProbe = [];
    const resolvedScreens = [];
    try {
      // baseline load (no params) for signature comparison
      let baseSig = null;
      try {
        const bp = await probeContext.newPage();
        await bp.goto(conceptUrl, { waitUntil: 'load', timeout: 20000 });
        await settle(bp);
        baseSig = await bp.evaluate(() => {
          const t = (document.body && document.body.innerText || '').replace(/\s+/g, ' ').trim();
          return `${t.length}|${t.slice(0, 200)}`;
        });
        await bp.close().catch(() => {});
      } catch (e) {}
      for (const s of screens) {
        const page = await probeContext.newPage();
        const tagRef = { tag: `probe/${s.id}` };
        attachPageListeners(page, tagRef);
        const url = screenBaseUrl(s);
        let info = { id: s.id, url: s.url, from: s.from, ok: false };
        try {
          await page.goto(url, { waitUntil: 'load', timeout: 20000 });
          await settle(page);
          const p = await page.evaluate(() => {
            const visText = (document.body && document.body.innerText || '').replace(/\s+/g, ' ').trim();
            const bodyView = (document.body && document.body.getAttribute('data-view')) || '';
            const activeView = [...document.querySelectorAll('.view, [data-view]')].filter((v) => {
              const r = v.getBoundingClientRect(); const cs = getComputedStyle(v);
              return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 50 && r.height > 50;
            }).map((v) => v.getAttribute('data-view')).filter(Boolean);
            const authScreen = document.querySelector('#auth-screen, .auth-screen');
            const authVisible = !!(authScreen && !authScreen.hasAttribute('hidden') && getComputedStyle(authScreen).display !== 'none' && authScreen.getBoundingClientRect().width > 50 && authScreen.getBoundingClientRect().height > 50);
            const authBodies = [...document.querySelectorAll('#auth-login, #auth-recover')].filter((el) => { const r = el.getBoundingClientRect(); return !el.hasAttribute('hidden') && getComputedStyle(el).display !== 'none' && r.width > 50 && r.height > 50; }).map((el) => el.id);
            const ds = [...document.querySelectorAll('[data-screen]')].map((e) => e.getAttribute('data-screen'));
            const activeNav = [...document.querySelectorAll('[aria-current="page"], [aria-pressed="true"], .is-active')].map((e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 30)).slice(0, 6);
            const h = [...document.querySelectorAll('h1,h2')].map((e) => (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50)).slice(0, 4);
            const elById = (id) => document.getElementById(id);
            const chatEmptyVisible = !!(elById('chat-empty') && !elById('chat-empty').hidden && elById('chat-empty').getBoundingClientRect().width > 50 && elById('chat-empty').getBoundingClientRect().height > 50);
            const filePaneVisible = !!(elById('file-pane') && !elById('file-pane').hidden && elById('file-pane').getBoundingClientRect().width > 100 && elById('file-pane').getBoundingClientRect().height > 100);
            const sig = `${visText.length}|${visText.slice(0, 200)}`;
            return { textLen: visText.length, textSample: visText.slice(0, 180), sig, bodyView, activeView, authVisible, authBodies, dataScreen: ds, activeNav, headings: h, title: document.title, chatEmptyVisible, filePaneVisible, hasViewParam: !!new URLSearchParams(location.search).get('view') };
          });
          let ok = p.textLen > 40;
          if (s.probeKind === 'chat-empty') ok = ok && (p.chatEmptyVisible || p.activeView.includes('empty')) && p.hasViewParam;
          else if (s.probeKind === 'explorer-file-open') ok = ok && p.filePaneVisible && p.hasViewParam;
          else if (s.id === 'login') ok = ok && p.authVisible && (p.authBodies.includes('auth-login') || p.authBodies.length > 0);
          else if (s.id === 'recover') ok = ok && p.authVisible && p.authBodies.includes('auth-recover');
          else if (viewIds.has(s.id)) ok = ok && (p.activeView.includes(s.id) || p.bodyView === s.id);
          else if (baseSig && p.sig === baseSig) ok = false; // URL had no effect
          info = { ...info, ...p, ok };
          delete info.sig;
        } catch (e) { info.error = String(e.message || e).slice(0, 200); }
        await page.close().catch(() => {});
        screenProbe.push(info);
        if (info.ok) resolvedScreens.push(s);
      }
    } finally { await probeContext.close().catch(() => {}); }
    // dedupe resolved screens by id, prefer manifest order
    const seenIds = new Set();
    screens = resolvedScreens.filter((s) => { if (seenIds.has(s.id)) return false; seenIds.add(s.id); return true; });
    runtimeRes.screenProbe = screenProbe;
    runtimeRes.screens = screens.map((s) => ({ id: s.id, url: s.url, title: s.title, from: s.from }));
    runtimeRes.urlParam = urlParam;
    runtimeRes.notes.push(`Screens aufgelöst (${urlParam}): ${screens.map((s) => s.id).join(', ') || '(keine)'}`);

    // ---- theme strategy detection ----
    let themeStrategy = 'url';
    const screenUrl = (s, theme) => {
      const base = screenBaseUrl(s);
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}theme=${encodeURIComponent(theme)}`;
    };
    const applyThemeToPage = async (page, s, theme) => {
      if (themeStrategy === 'url') {
        const info = await getTheme(page);
        if (themeMatches(info, theme)) return { ok: true, via: 'url', info };
      }
      if (themeStrategy === 'attr' || themeStrategy === 'url') {
        await page.evaluate((t) => {
          document.documentElement.setAttribute('data-theme', t);
          if (document.body) document.body.setAttribute('data-theme', t);
        }, theme);
        await page.waitForTimeout(120);
        const info = await getTheme(page);
        if (themeMatches(info, theme)) { themeStrategy = 'attr'; return { ok: true, via: 'attr', info }; }
      }
      // try theme toggle button(s)
      const btn = await findControl(page, ['theme', 'modus', 'dark', 'light', 'hell', 'dunkel', 'nacht', 'papier', 'farbschema', 'design'], {});
      if (btn.found) {
        await page.mouse.click(btn.center.x, btn.center.y);
        await page.waitForTimeout(320);
        let info = await getTheme(page);
        if (themeMatches(info, theme)) { themeStrategy = 'toggle'; return { ok: true, via: 'toggle', info }; }
        // maybe toggles 3 states; click once more
        await page.mouse.click(btn.center.x, btn.center.y);
        await page.waitForTimeout(320);
        info = await getTheme(page);
        if (themeMatches(info, theme)) { themeStrategy = 'toggle'; return { ok: true, via: 'toggle2', info }; }
        return { ok: false, via: 'toggle', info };
      }
      return { ok: false, via: 'none', info: await getTheme(page) };
    };

    // ---- main matrix ----
    let themeMismatches = [];
    try {
      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          const context = await browser.newContext({
            viewport: { width: vp.width, height: vp.height },
            deviceScaleFactor: 1, locale: 'de-DE', colorScheme: theme, reducedMotion: 'no-preference',
            isMobile: vp.kind === 'mobile', hasTouch: vp.kind === 'mobile',
          });
          await context.route('**/*', async (route) => {
            const req = route.request(); const u = req.url();
            if (isLocalUrl(u) || isInlineScheme(u)) { try { await route.continue(); } catch (e) {} }
            else { externalRequests.push({ tag: currentTag, url: u.slice(0, 200), resourceType: req.resourceType() }); try { await route.abort('blockedbyclient'); } catch (e) {} }
          });
          for (const s of screens) {
            const tag = `${vp.name}/${theme}/${s.id}`;
            currentTag = tag;
            const tagRef = { tag };
            const page = await context.newPage();
            attachPageListeners(page, tagRef);
            const load = { tag, viewport: vp.name, width: vp.width, height: vp.height, kind: vp.kind, theme, screen: s.id, url: s.url, ok: false };
            try {
              await page.goto(screenUrl(s, theme), { waitUntil: 'load', timeout: 25000 });
              await settle(page);
              const tRes = await applyThemeToPage(page, s, theme);
              load.themeApplied = tRes;
              if (!tRes.ok) themeMismatches.push({ tag, requested: theme, got: tRes.info });
              await settle(page);
              const isFocus = (vp.name === '1440x900') || (vp.name === '390x844');
              const data = await page.evaluate(collectPageData, { checkTouch: vp.kind === 'mobile', focus: isFocus });
              load.data = data;
              // calendar geometry on calendar screen
              if (s.id === 'calendar' || /calendar|kalender/i.test(s.id)) {
                load.calendar = await page.evaluate(measureCalendar);
              }
              if (/login|anmeld/i.test(s.id)) {
                load.login = await page.evaluate(measureLogin);
              }
              // focus test (selected loads: 1440 dark all, 390 dark chat+calendar; keep runtime moderate)
              if (isFocus && (vp.name === '1440x900' || (vp.name === '390x844' && (s.id === 'chat' || s.id === 'calendar' || s.id === 'settings')))) {
                try { load.focus = await testFocus(page); } catch (e) { load.focus = { tested: true, pass: false, detail: 'focus test error: ' + String(e.message || e).slice(0, 160) }; }
              }
              // control screenshots (before motion reload)
              if (args.shots) {
                const wantShot = (vp.name === '1440x900' && ['chat', 'chat-empty', 'explorer-file-open', 'calendar', 'settings', 'nav', 'login', 'scheduled'].includes(s.id)) || (vp.name === '1024x768' && ['chat', 'calendar', 'settings'].includes(s.id)) || (vp.name === '390x844' && ['chat', 'chat-empty', 'explorer-file-open', 'calendar', 'settings', 'login', 'scheduled'].includes(s.id));
                if (wantShot) {
                  const file = path.join(SHOT_DIR, `${vp.name}-${s.id}-${theme}.png`);
                  try {
                    await page.screenshot({ path: file, fullPage: false });
                    const st = await analyzePng(file);
                    runtimeRes.controlShots.push({ file: `${path.basename(SHOT_DIR)}/${path.basename(file)}`, viewport: vp.name, screen: s.id, theme, exists: st.exists, bytes: st.bytes, width: st.width, height: st.height, sha256: sha256File(file) });
                  } catch (e) { runtimeRes.controlShots.push({ file: `${path.basename(SHOT_DIR)}/${path.basename(file)}`, viewport: vp.name, screen: s.id, theme, exists: false, error: String(e.message || e).slice(0, 120) }); }
                }
              }
              // reduced motion: emulate reduce + reload (all loads? selected: 1440 dark+light all screens, 390 dark+light chat/calendar, 1024 dark chat/calendar)
              const wantMotion = (vp.name === '1440x900') || (vp.name === '390x844' && ['chat', 'calendar', 'settings'].includes(s.id)) || (vp.name === '1024x768' && theme === 'dark' && ['chat', 'calendar', 'settings'].includes(s.id));
              if (wantMotion) {
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await page.reload({ waitUntil: 'load', timeout: 25000 });
                await settle(page);
                await applyThemeToPage(page, s, theme);
                load.motion = await page.evaluate(collectMotion);
              }
              load.ok = true;
            } catch (e) {
              load.ok = false;
              load.loadError = String(e.message || e).slice(0, 300);
            }
            await page.close().catch(() => {});
            runtimeRes.loads.push(load);
          }
          await context.close().catch(() => {});
        }
      }
    } finally {
      // browser stays open for interactions; closed at end
    }

    // ---- layout/geometry extraction from loads ----
    const geomAgg = {};
    for (const ld of runtimeRes.loads) {
      if (!ld.ok || !ld.data) continue;
      const key = `${ld.viewport}/${ld.theme}/${ld.screen}`;
      geomAgg[key] = {
        themeDetected: ld.data.theme,
        geometry: ld.data.geometry,
        topbars: ld.data.layout?.topbars || [],
        calendar: ld.calendar || null,
        login: ld.login || null,
      };
    }
    runtimeRes.geometry = geomAgg;
    runtimeRes.calendar = Object.fromEntries(Object.entries(geomAgg).filter(([, v]) => v.calendar).map(([k, v]) => [k, v.calendar]));
    runtimeRes.login = Object.fromEntries(Object.entries(geomAgg).filter(([, v]) => v.login).map(([k, v]) => [k, v.login]));

    // ---- interactions & overlay tests ----
    const makePage = async (vp, theme) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, locale: 'de-DE', colorScheme: theme,
        reducedMotion: 'no-preference', isMobile: vp.kind === 'mobile', hasTouch: vp.kind === 'mobile',
      });
      await context.route('**/*', async (route) => {
        const req = route.request(); const u = req.url();
        if (isLocalUrl(u) || isInlineScheme(u)) { try { await route.continue(); } catch (e) {} }
        else { externalRequests.push({ tag: `interaction/${vp.name}/${theme}`, url: u.slice(0, 200), resourceType: req.resourceType() }); try { await route.abort('blockedbyclient'); } catch (e) {} }
      });
      const page = await context.newPage();
      const tagRef = { tag: `interaction/${vp.name}/${theme}` };
      attachPageListeners(page, tagRef);
      return { context, page };
    };
    const openScreen = async (page, id, theme, vp) => {
      const s = screens.find((x) => x.id === id) || screens[0] || { id: 'chat', url: 'index.html?screen=chat' };
      const vpObj = VIEWPORTS.find((v) => v.name === vp) || VIEWPORTS[0];
      await page.goto(screenUrl(s, theme), { waitUntil: 'load', timeout: 25000 });
      await settle(page);
      const t = await applyThemeToPage(page, s, theme);
      await settle(page);
      return { screen: s, themeApplied: t };
    };
    const screenById = (id) => screens.find((x) => x.id === id) || null;
    const addInteraction = (name, pass, details) => runtimeRes.interactions.push({ name, pass, ...details });
    const readErrorsBefore = () => ({ ce: consoleErrors.length, pe: pageErrors.length, fl: failedLocal.length });
    const errorsSince = (before, label) => {
      const ce = consoleErrors.slice(before.ce), pe = pageErrors.slice(before.pe), fl = failedLocal.slice(before.fl);
      return { label, consoleErrors: ce, pageErrors: pe, failedLocal: fl, clean: ce.length === 0 && pe.length === 0 && fl.length === 0 };
    };
    const runLayoutAfter = async (page, before) => {
      const q = await page.evaluate(quickLayoutProbe);
      return { overflowBefore: before.overflow, overflowAfter: q.overflow, scrollWidthBefore: before.scrollWidth, scrollWidthAfter: q.scrollWidth, innerWidth: q.innerWidth, offscreenCount: q.offscreenCount, offscreen: q.offscreen, brokenImages: q.brokenImages };
    };

    // Desktop interactions (1440x900 dark)
    {
      const vp = VIEWPORTS[0];
      const { context, page } = await makePage(vp, 'dark');
      try {
        const opened = await openScreen(page, screenById('chat') ? 'chat' : screens[0]?.id, 'dark', vp.name);
        const baseLayout = await page.evaluate(quickLayoutProbe);
        // 1) theme toggle
        {
          const before = await getTheme(page);
          const errBefore = readErrorsBefore();
          const click = await clickControl(page, ['theme', 'modus', 'dunkel', 'hell', 'dark', 'light', 'nacht', 'papier', 'farbschema'], {});
          let after = await getTheme(page);
          // if theme toggle not found by label, try data-theme-toggle attribute directly
          if (!click.found) {
            const alt = await page.evaluate(() => {
              const b = document.querySelector('[data-theme-toggle], #themeToggle, .theme-toggle, .theme-toggle button');
              if (!b) return null;
              b.scrollIntoView({ block: 'center' });
              const r = b.getBoundingClientRect();
              return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            });
            if (alt) { await page.mouse.click(alt.x, alt.y); await page.waitForTimeout(350); after = await getTheme(page); }
          }
          const layout = await runLayoutAfter(page, baseLayout);
          const errs = errorsSince(errBefore, 'theme-toggle');
          const pass = (before.inferred !== after.inferred) && !layout.overflowAfter && layout.offscreenCount === 0 && errs.clean;
          addInteraction(`Theme-Umschalter (1440 dark→light)`, pass, { before, after, clickFound: click.found, layout, errors: errs });
          // toggle back
          if (pass) {
            const c2 = await clickControl(page, ['theme', 'modus', 'dunkel', 'hell', 'dark', 'light', 'nacht', 'papier', 'farbschema'], {});
            const back = await getTheme(page);
            addInteraction(`Theme-Umschalter zurück (1440 light→dark)`, back.inferred === before.inferred, { clickFound: c2.found, back });
          }
        }
        // 2) rail navigation (click each visible rail control)
        {
          const railInfo = await page.evaluate(() => {
            function vis(el) { let p = el, op = 1; while (p && p.nodeType === 1) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; const o = parseFloat(c.opacity); if (!isNaN(o)) op *= o; p = p.parentElement; } if (op < 0.05) return false; const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2; }
            const ch = document.querySelector('[data-rail], #rail, .rail, aside.rail, nav.rail');
            const cand = ch || [...document.querySelectorAll('aside, nav, div')].find((el) => { if (!vis(el)) return false; const c = getComputedStyle(el); const r = el.getBoundingClientRect(); return (c.position === 'fixed' || c.position === 'absolute') && r.left < 4 && r.width >= 55 && r.width <= 90 && r.height >= innerHeight * 0.7 && el.querySelectorAll('button, a[href]').length >= 3; });
            if (!cand) return { found: false, items: [] };
            const items = [...cand.querySelectorAll('button, a[href], [role="button"]')].filter(vis).map((el, i) => ({ i, label: String(el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 40) }));
            return { found: true, selector: cand.className || cand.id, items };
          });
          if (railInfo.found && railInfo.items.length) {
            const results = [];
            for (const it of railInfo.items.slice(0, 8)) {
              if (/einstellungen|settings/i.test(it.label)) continue; // overlay tested separately
              if (/theme|modus/i.test(it.label)) continue;
              const errB = readErrorsBefore();
              const click = await page.evaluate((idx) => {
                function vis(el) { let p = el, op = 1; while (p && p.nodeType === 1) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; const o = parseFloat(c.opacity); if (!isNaN(o)) op *= o; p = p.parentElement; } if (op < 0.05) return false; const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2; }
                const ch = document.querySelector('[data-rail], #rail, .rail, aside.rail, nav.rail') || [...document.querySelectorAll('aside, nav, div')].find((el) => { if (!vis(el)) return false; const c = getComputedStyle(el); const r = el.getBoundingClientRect(); return (c.position === 'fixed' || c.position === 'absolute') && r.left < 4 && r.width >= 55 && r.width <= 90 && r.height >= innerHeight * 0.7 && el.querySelectorAll('button, a[href]').length >= 3; });
                if (!ch) return null;
                const el = [...ch.querySelectorAll('button, a[href], [role="button"]')].filter(vis)[idx];
                if (!el) return null;
                el.scrollIntoView({ block: 'center' });
                const r = el.getBoundingClientRect();
                return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
              }, it.i);
              if (!click) { results.push({ label: it.label, clicked: false }); continue; }
              const urlBefore = page.url();
              const textBefore = await page.evaluate(() => (document.body.innerText || '').length);
              await page.mouse.click(click.x, click.y);
              await page.waitForTimeout(350);
              await settle(page);
              const after = await page.evaluate(quickLayoutProbe);
              const urlAfter = page.url();
              const textAfter = await page.evaluate(() => (document.body.innerText || '').length);
              const errs = errorsSince(errB, `rail:${it.label}`);
              results.push({ label: it.label, clicked: true, changed: urlBefore !== urlAfter || textBefore !== textAfter, overflow: after.overflow, offscreen: after.offscreenCount, errors: errs.clean });
              if (after.overflow || after.offscreenCount > 0 || !errs.clean) break;
            }
            // If an overlay opened via rail (e.g. settings), close with Esc
            await page.keyboard.press('Escape').catch(() => {});
            addInteraction('Rail-Navigation (alle Rail-Items)', results.length > 0 && results.every((r) => r.clicked && !r.overflow && r.offscreen === 0 && r.errors), { items: results });
          } else {
            addInteraction('Rail-Navigation (alle Rail-Items)', false, { note: 'keine Rail mit ≥1 Item gefunden', railInfo });
          }
        }
        // 3) Composer: quick phrase + send
        {
          await openScreen(page, screenById('chat') ? 'chat' : screens[0]?.id, 'dark', vp.name);
          const before = await page.evaluate(quickLayoutProbe);
          const errB = readErrorsBefore();
          // quick phrase: click first visible chip in composer/main area with known quick-phrase words
          let qp = await clickControl(page, ['zusammenfassen', 'tests prüfen', 'review', 'nächster schritt', 'quick.phrase', 'quick phrase', 'schnellwahl', 'vorschlag'], {});
          let qpState = { clicked: qp.clicked, found: qp.found, text: qp.text };
          if (qp.clicked) {
            const composerState = await page.evaluate(() => {
              const ta = [...document.querySelectorAll('textarea, [contenteditable="true"], input[type="text"]')].find((el) => { const r = el.getBoundingClientRect(); return r.width > 100 && r.height > 20 && getComputedStyle(el).display !== 'none'; });
              return ta ? { value: (ta.value || ta.innerText || '').slice(0, 120), tag: ta.tagName.toLowerCase() } : null;
            });
            qpState.composerAfter = composerState;
          }
          // send message
          const inputInfo = await page.evaluate(() => {
            const cand = [...document.querySelectorAll('textarea, [contenteditable="true"]')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 100 && r.height >= 24 && cs.display !== 'none' && cs.visibility !== 'hidden'; });
            if (!cand.length) return { found: false };
            const ta = cand.sort((a, b) => (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - (a.getBoundingClientRect().width * a.getBoundingClientRect().height))[0];
            ta.scrollIntoView({ block: 'center' });
            const r = ta.getBoundingClientRect();
            return { found: true, center: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, tag: ta.tagName.toLowerCase() };
          });
          let sendRes = { found: inputInfo.found };
          if (inputInfo.found) {
            const testMsg = 'QA-Sendetest 114';
            await page.mouse.click(inputInfo.center.x, inputInfo.center.y);
            await page.keyboard.type(testMsg);
            await page.waitForTimeout(120);
            const sendBtn = await clickControl(page, ['senden', 'send', 'absenden'], {});
            if (!sendBtn.found) {
              await page.keyboard.press('Enter');
              await page.waitForTimeout(350);
              await settle(page);
            }
            const afterState = await page.evaluate((msg) => {
              const bodyText = (document.body.innerText || '');
              const ta = [...document.querySelectorAll('textarea, [contenteditable="true"]')].find((el) => { const r = el.getBoundingClientRect(); return r.width > 100 && getComputedStyle(el).display !== 'none'; });
              return {
                messageVisible: bodyText.includes(msg),
                composerValue: ta ? (ta.value !== undefined ? ta.value : ta.innerText || '').slice(0, 120) : null,
                transcriptTextLen: bodyText.length,
              };
            }, testMsg);
            sendRes = { ...sendRes, sendFound: sendBtn.found, sendClicked: sendBtn.clicked, sendBtn: sendBtn.text, after: afterState };
            // Also check send button hit/overlap when composer narrow? (U3 separate)
          }
          const afterLayout = await runLayoutAfter(page, { overflow: before.overflow, scrollWidth: before.scrollWidth });
          const errs = errorsSince(errB, 'composer');
          const sendPass = !!(sendRes.found && (sendRes.after && (sendRes.after.messageVisible || sendRes.after.composerValue !== 'QA-Sendetest 114')));
          addInteraction('Composer: Quick-Phrase + Senden', !!(qpState.found && qpState.clicked) && sendPass && !afterLayout.overflowAfter && afterLayout.offscreenCount === 0 && errs.clean, { quickPhrase: qpState, send: sendRes, layout: afterLayout, errors: errs });
        }
        // 4) Calendar: month/week/day + day-sheet + event dialog
        {
          const calScreen = screenById('calendar');
          if (calScreen) {
            await openScreen(page, 'calendar', 'dark', vp.name);
            const before = await page.evaluate(quickLayoutProbe);
            const errB = readErrorsBefore();
            // views
            const views = {};
            for (const [key, pats] of [['week', ['woche', 'week']], ['day', ['^tag$', '\\btag\\b', 'day']], ['month', ['monat', 'month']]]) {
              const errV = readErrorsBefore();
              const click = await clickControl(page, pats, {});
              await page.waitForTimeout(120);
              const layout = await page.evaluate(quickLayoutProbe);
              views[key] = { clicked: click.clicked, found: click.found, text: click.text, overflow: layout.overflow, offscreen: layout.offscreenCount, errors: errorsSince(errV, `calendar-${key}`).clean };
            }
            // month geometry again after returning to month
            const calMonth = await page.evaluate(measureCalendar);
            // click a day cell to open day sheet
            const dayClick = await page.evaluate(() => {
              const cells = [...document.querySelectorAll('[data-date], [data-day], [data-cal-day], [data-day-cell], td, [role="gridcell"], [class*="day-cell"], [class*="cal-cell"], [class*="cal-day"], [class*="dayCell"], [class*="calendar-day"], [class*="month-day"]')];
              function vis(el) { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const txt = (el.innerText || '').trim(); return r.width >= 24 && r.height >= 24 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && cs.display !== 'none' && cs.visibility !== 'hidden'; }
              const cand = cells.filter((el) => vis(el) && /\b2[1-9]\b/.test((el.innerText || '').trim()));
              const el = cand[0] || cells.filter(vis)[0];
              if (!el) return { found: false };
              const r = el.getBoundingClientRect();
              window.__qaOpener = el;
              return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40), selector: window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase() };
            });
            let daySheetTest = null;
            if (dayClick.found) {
              await page.mouse.click(dayClick.x, dayClick.y);
              await page.waitForTimeout(350);
              await settle(page);
              const probe = await overlayProbe(page);
              if (probe.open) {
                daySheetTest = await testOverlayOpenState(page, 'Day-Sheet (Klick auf Tageszelle)', probe, dayClick);
              } else {
                daySheetTest = { label: 'Day-Sheet (Klick auf Tageszelle)', opened: false, dayClick, note: 'Klick auf Tageszelle öffnet kein Overlay/Sheet' };
              }
            } else {
              daySheetTest = { label: 'Day-Sheet', opened: false, note: 'keine Tageszelle gefunden' };
            }
            if (daySheetTest) runtimeRes.overlayTests.push(daySheetTest);
            // event dialog: click "Neuer Termin" or event pill
            await page.keyboard.press('Escape').catch(() => {});
            await page.waitForTimeout(200);
            let eventTest = null;
            const evBtn = await findControl(page, ['neuer termin', 'neues event', 'new event', 'termin anlegen', '\\+ termin', 'event'], {});
            if (evBtn.found) {
              eventTest = await testOverlay(page, { label: 'Event-Dialog (Neuer Termin)', open: async () => await clickControl(page, ['neuer termin', 'neues event', 'new event', 'termin anlegen', '\\+ termin', 'event'], {}) });
            } else {
              // try clicking an event chip (element with time pattern / event class)
              const chip = await page.evaluate(() => {
                const cands = [...document.querySelectorAll('[data-event], [class*="event"], [class*="chip"], [class*="termin"]')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width >= 30 && r.height >= 12 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && cs.display !== 'none' && cs.visibility !== 'hidden' && (el.innerText || '').trim().length > 2; });
                const el = cands.find((c) => !c.closest('button, [role="dialog"]') || c.matches('[data-event], [class*="event"]')) || cands[0];
                if (!el) return { found: false };
                const r = el.getBoundingClientRect();
                window.__qaOpener = el;
                return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
              });
              if (chip.found) {
                eventTest = await testOverlay(page, { label: 'Event-Dialog (Event-Chip)', open: async () => {
                  await page.mouse.click(chip.x, chip.y);
                  await page.waitForTimeout(320);
                  return { found: true, clicked: true, text: chip.text, selector: 'event-chip', hitSelf: true };
                } });
              }
            }
            if (eventTest) runtimeRes.overlayTests.push(eventTest);
            const layoutAfter = await page.evaluate(quickLayoutProbe);
            const errs = errorsSince(errB, 'calendar');
            const calInterPass = Object.values(views).every((v) => v.found && v.clicked && !v.overflow && v.offscreen === 0 && v.errors) && !layoutAfter.overflow && layoutAfter.offscreenCount === 0 && errs.clean;
            addInteraction('Kalender: Monat/Woche/Tag + Day-Sheet + Event-Dialog', calInterPass, { views, daySheet: daySheetTest ? { opened: daySheetTest.opened, pass: daySheetTest.pass } : null, eventDialog: eventTest ? { opened: eventTest.opened, pass: eventTest.pass } : null, calMonthSummary: { cols: calMonth.cols, rows: calMonth.rows, cells: calMonth.cells, headers: calMonth.weekdayHeaders }, layoutAfter, errors: errs });
          }
        }
        // 5) Settings overlay: open via rail/label, measure, tab switching, a11y, Esc
        {
          await openScreen(page, screenById('chat') ? 'chat' : screens[0]?.id, 'dark', vp.name);
          const errB = readErrorsBefore();
          const openClick = async () => await clickControl(page, ['einstellungen', 'settings'], {});
          const test = await testOverlay(page, { label: 'Settings-Fenster', open: openClick });
          // if opened, re-open to measure settings internals + tab switch
          let settingsGeometry = null, tabSwitch = null;
          if (test.opened) {
            // reopen
            const c2 = await openClick();
            if (c2.clicked) {
              await page.waitForTimeout(300); await settle(page);
              const probe = await overlayProbe(page);
              settingsGeometry = {
                rect: probe.rect, viewport: probe.viewport, gridCols: probe.gridCols, gridDetail: probe.gridDetail,
                panelCols: probe.panelCols, panelColsDetail: probe.panelColsDetail, panels: probe.panels,
                buttons: probe.buttons,
              };
              // tab switch: click second tab-like control inside overlay
              const tabs = await page.evaluate(() => {
                const ov = window.__qaOverlayEl;
                if (!ov) return [];
                function vis(el) { let p = el, op = 1; while (p && p.nodeType === 1) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; const o = parseFloat(c.opacity); if (!isNaN(o)) op *= o; p = p.parentElement; } if (op < 0.05) return false; if (el.closest('[aria-hidden="true"]')) return false; const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2; }
                const nav = [...ov.querySelectorAll('[role="tab"], nav button, nav a, aside button, aside a, [class*="nav"] button, [class*="nav"] a, [class*="tab"]')].filter(vis);
                const out = nav.slice(0, 8).map((el, i) => { const r = el.getBoundingClientRect(); return { i, text: String(el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 30), x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
                return out;
              });
              if (tabs.length >= 2) {
                const target = tabs[1];
                const before = await page.evaluate(() => (document.body.innerText || '').length);
                await page.mouse.click(target.x, target.y);
                await page.waitForTimeout(350);
                await settle(page);
                const after = await page.evaluate(quickLayoutProbe);
                const afterTabs = await page.evaluate(() => {
                  const ov = window.__qaOverlayEl;
                  return { bodyLen: (document.body.innerText || '').length, stillOpen: !!(ov && ov.isConnected && getComputedStyle(ov).display !== 'none') };
                });
                tabSwitch = { clicked: target.text, changed: afterTabs.bodyLen !== before, stillOpen: afterTabs.stillOpen, overflow: after.overflow, offscreen: after.offscreenCount };
              }
              // Esc close + focus return (already tested once; close this reopened overlay too)
              await page.keyboard.press('Escape');
              await page.waitForTimeout(320);
            }
          }
          test.settingsGeometry = settingsGeometry;
          test.tabSwitch = tabSwitch;
          test.errors = errorsSince(errB, 'settings');
          test.pass = test.pass && (!test.errors.clean ? false : true) && (!tabSwitch || (tabSwitch.stillOpen && !tabSwitch.overflow && tabSwitch.offscreen === 0));
          runtimeRes.overlayTests.push(test);
        }
        // 6) Explorer file open + composer overlap (U3) + Lightbox
        {
          await openScreen(page, screenById('chat') ? 'chat' : screens[0]?.id, 'dark', vp.name);
          const errB = readErrorsBefore();
          const layoutBefore = await page.evaluate(quickLayoutProbe);
          // find file item in sidebar/explorer: README.md or first file-like button/link
          const fileClick = await page.evaluate(() => {
            const scope = document.querySelector('[data-explorer], #explorer, .explorer, aside, .sidebar, [class*="sidebar"]') || document;
            function vis(el) { let p = el, op = 1; while (p && p.nodeType === 1) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; const o = parseFloat(c.opacity); if (!isNaN(o)) op *= o; p = p.parentElement; } if (op < 0.05) return false; const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 && r.right > 0 && r.left < innerWidth; }
            const cands = [...scope.querySelectorAll('button, a[href], [role="button"], [role="treeitem"], [class*="file"], li')].filter((el) => {
              if (!vis(el)) return false;
              const t = String(el.innerText || '').replace(/\s+/g, ' ').trim();
              return t.length > 1 && t.length < 80 && !/einstellungen|kalender|projekte|geplant|skills|newsletter|statistik|sidebar|neue sitzung|neuer chat|theme|suchen/i.test(t);
            });
            const exact = cands.find((el) => /README\.md/i.test(el.innerText || ''));
            const el = exact || cands.find((el) => /\.(md|ts|tsx|js|json|txt|css|png|jpg|svg)\b/i.test(el.innerText || '')) || cands[0];
            if (!el) return { found: false };
            el.scrollIntoView({ block: 'center' });
            const r = el.getBoundingClientRect();
            return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50), tag: el.tagName.toLowerCase() };
          });
          let explorerRes = { found: fileClick.found };
          if (fileClick.found) {
            await page.mouse.click(fileClick.x, fileClick.y);
            await page.waitForTimeout(400);
            await settle(page);
            const data = await page.evaluate(collectPageData, { checkTouch: false, focus: false });
            // composer overlap check (U3): overlaps inside composer region
            const u3 = await page.evaluate(() => {
              function vis(el) { let p = el, op = 1; while (p && p.nodeType === 1) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; const o = parseFloat(c.opacity); if (!isNaN(o)) op *= o; p = p.parentElement; } if (op < 0.05) return false; if (el.closest('[aria-hidden="true"], [inert]')) return false; const r = el.getBoundingClientRect(); return r.width >= 4 && r.height >= 4; }
              const interSel = 'button, input:not([type="hidden"]), select, textarea, [role="button"], [role="combobox"], [tabindex]:not([tabindex="-1"])';
              const comp = document.querySelector('[data-composer], #composer, .composer, form[class*="composer"], [class*="composer"]');
              const scope = comp || document.body;
              const ctrls = [...scope.querySelectorAll(interSel)].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { el, r, sel: window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase(), text: String(el.innerText || el.getAttribute('aria-label') || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 30) }; }).filter((c) => c.r.width >= 4 && c.r.height >= 4 && c.r.right > 0 && c.r.left < innerWidth && c.r.bottom > 0 && c.r.top < innerHeight);
              const overlaps = [];
              for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
                const a = ctrls[i], b = ctrls[j];
                if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
                const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
                const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
                if (w <= 2 || h <= 2) continue;
                const inter = w * h, minArea = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
                if (inter / minArea > 0.25) overlaps.push({ a: a.sel, b: b.sel, aText: a.text, bText: b.text, pct: Math.round(inter / minArea * 100), w: +w.toFixed(1), h: +h.toFixed(1) });
              }
              return { composerFound: !!comp, controlCount: ctrls.length, overlaps };
            });
            explorerRes = {
              ...explorerRes,
              chatColumn: data.geometry.chatColumn,
              layout: { overflow: data.overflowX, overlapsAll: data.layout.overlaps, clipped: data.layout.clippedText, offscreen: data.layout.offscreenCount },
              u3,
            };
            // preview visible? look for preview/file content container
            explorerRes.previewLikely = await page.evaluate(() => {
              const t = document.body.innerText || '';
              const cand = [...document.querySelectorAll('[data-preview], [class*="preview"], [class*="file-view"], [class*="fileView"], [class*="viewer"], article, .markdown')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 200 && r.height > 100 && getComputedStyle(el).display !== 'none'; });
              return { hasPreviewEl: cand.length > 0, previewCount: cand.length, textLen: t.length };
            });
            // lightbox: look for an image item in explorer
            const imgItem = await page.evaluate(() => {
              const scope = document.querySelector('[data-explorer], #explorer, .explorer, aside, .sidebar, [class*="sidebar"]') || document;
              function vis(el) { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width >= 2 && r.height >= 2 && cs.display !== 'none' && cs.visibility !== 'hidden'; }
              const cands = [...scope.querySelectorAll('button, a[href], [role="button"], li, [class*="file"]')].filter((el) => vis(el) && /\.(png|jpe?g|webp|gif|svg)\b/i.test(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || ''));
              if (!cands.length) return { found: false };
              const el = cands[0];
              el.scrollIntoView({ block: 'center' });
              const r = el.getBoundingClientRect();
              window.__qaOpener = el;
              return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || '').trim().slice(0, 40) };
            });
            let lightboxTest = null;
            if (imgItem.found) {
              lightboxTest = await testOverlay(page, { label: 'File/Image-Lightbox', open: async () => {
                await page.mouse.click(imgItem.x, imgItem.y);
                await page.waitForTimeout(400);
                return { found: true, clicked: true, text: imgItem.text, selector: 'explorer-image', hitSelf: true };
              } });
              runtimeRes.overlayTests.push(lightboxTest);
            }
            explorerRes.lightbox = lightboxTest ? { opened: lightboxTest.opened, pass: lightboxTest.pass } : { opened: false, note: 'keine Bilddatei im Explorer gefunden' };
          }
          const layoutAfter = await page.evaluate(quickLayoutProbe);
          const errs = errorsSince(errB, 'explorer');
          addInteraction('Explorer-Datei öffnen + Composer U3', !!(fileClick.found && !layoutAfter.overflow && layoutAfter.offscreenCount === 0 && errs.clean && explorerRes.u3 && explorerRes.u3.overlaps.length === 0), { explorer: explorerRes, layoutAfter, errors: errs });
        }
        // 7) Lightbox: image attachment in session "long" (chat) — open, a11y checks (inert/trap/focus/Esc), close
        {
          const errB = readErrorsBefore();
          await page.goto(`${baseUrl}${conceptRel}/index.html?view=chat&session=long&theme=dark`, { waitUntil: 'load', timeout: 25000 });
          await settle(page);
          const imgInfo = await page.evaluate(() => {
            const el = document.querySelector('[data-lightbox="true"], .msg-attachment');
            if (!el) return { found: false };
            el.scrollIntoView({ block: 'center' });
            const r = el.getBoundingClientRect();
            window.__qaOpener = el;
            return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2, text: String(el.getAttribute('aria-label') || el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50), selector: window.__qaSel ? window.__qaSel(el) : 'attachment' };
          });
          let lightboxTest = null;
          if (imgInfo.found) {
            lightboxTest = await testOverlay(page, { label: 'Lightbox (Bildansicht, Session long)', open: async () => {
              await page.mouse.click(imgInfo.x, imgInfo.y);
              await page.waitForTimeout(350);
              return { found: true, clicked: true, text: imgInfo.text, selector: imgInfo.selector, hitSelf: true };
            } });
          } else {
            lightboxTest = { label: 'Lightbox (Bildansicht, Session long)', opened: false, pass: false, note: 'kein [data-lightbox]-Trigger in Session long gefunden' };
          }
          runtimeRes.overlayTests.push(lightboxTest);
          const errs = errorsSince(errB, 'lightbox');
          addInteraction('Lightbox (Bildansicht): öffnen + Esc + Fokus', !!(lightboxTest.pass && errs.clean), { lightbox: { opened: lightboxTest.opened, pass: lightboxTest.pass, checks: lightboxTest.checks || null, notes: lightboxTest.notes || null, esc: lightboxTest.escClose || null }, errors: errs });
        }
      } catch (e) {
        addInteraction('Desktop-Interaktionen (Sammellauf)', false, { fatal: String(e.message || e).slice(0, 300) });
      } finally { await context.close().catch(() => {}); }
    }

    // 1024 interactions: settings overlay geometry + calendar grid
    {
      const vp = VIEWPORTS[1];
      const { context, page } = await makePage(vp, 'dark');
      try {
        await openScreen(page, screenById('chat') ? 'chat' : screens[0]?.id, 'dark', vp.name);
        const openClick = async () => await clickControl(page, ['einstellungen', 'settings'], {});
        const test = await testOverlay(page, { label: 'Settings-Fenster @1024', open: openClick });
        if (test.opened) {
          const c2 = await openClick();
          if (c2.clicked) { await page.waitForTimeout(300); await settle(page); const probe = await overlayProbe(page); test.settingsGeometry1024 = { rect: probe.rect, viewport: probe.viewport, gridCols: probe.gridCols, panelCols: probe.panelCols, panelColsDetail: probe.panelColsDetail, buttons: probe.buttons }; await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
        }
        runtimeRes.overlayTests.push(test);
        if (screenById('calendar')) {
          await openScreen(page, 'calendar', 'dark', vp.name);
          const cal = await page.evaluate(measureCalendar);
          runtimeRes.calendar['1024x768/dark/calendar'] = cal;
        }
      } catch (e) { runtimeRes.notes.push('1024-Interaktionen: ' + String(e.message || e).slice(0, 200)); }
      finally { await context.close().catch(() => {}); }
    }

    // Mobile interactions (390x844 dark): nav grid, drawer, day sheet, settings, composer, theme
    {
      const vp = VIEWPORTS[2];
      const { context, page } = await makePage(vp, 'dark');
      try {
        await openScreen(page, screenById('chat') ? 'chat' : screens[0]?.id, 'dark', vp.name);
        const base = await page.evaluate(quickLayoutProbe);
        // nav grid open
        const navGridTest = await testOverlay(page, { label: 'Mobile Nav-Grid', open: async () => await clickControl(page, ['navigation öffnen', 'navigation', 'menü', 'menu', 'nav öffnen', 'navigation öffnen'], {}) });
        if (navGridTest.probe) { navGridTest.tiles = { count: navGridTest.probe.tileCount, cols: navGridTest.probe.tileCols, rows: navGridTest.probe.tileRows, sample: navGridTest.probe.tiles }; }
        runtimeRes.overlayTests.push(navGridTest);
        // nav grid -> settings via tile (open nav grid again, click Einstellungen)
        if (navGridTest.opened) {
          await clickControl(page, ['navigation öffnen', 'navigation', 'menü', 'menu', 'nav öffnen'], {});
          await page.waitForTimeout(300);
          const settingsTestM = await testOverlay(page, { label: 'Settings-Fenster mobil (via Nav-Grid)', open: async () => await clickControl(page, ['einstellungen', 'settings'], {}) });
          if (settingsTestM.opened) {
            await clickControl(page, ['navigation öffnen', 'navigation', 'menü', 'menu', 'nav öffnen'], {});
            await page.waitForTimeout(300);
            const c2 = await clickControl(page, ['einstellungen', 'settings'], {});
            if (c2.clicked) { await page.waitForTimeout(300); await settle(page); const probe = await overlayProbe(page); settingsTestM.settingsGeometryMobile = { rect: probe.rect, viewport: probe.viewport, gridCols: probe.gridCols, panelCols: probe.panelCols, buttons: probe.buttons }; await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
          }
          runtimeRes.overlayTests.push(settingsTestM);
        }
        // sidebar drawer
        await page.keyboard.press('Escape').catch(() => {});
        const drawerTest = await testOverlay(page, { label: 'Sidebar-Drawer mobil', open: async () => await clickControl(page, ['sidebar anzeigen', 'sidebar', 'seitenleiste', 'bibliothek öffnen', 'drawer', 'menü'], {}) });
        runtimeRes.overlayTests.push(drawerTest);
        await page.keyboard.press('Escape').catch(() => {});
        // composer send mobile
        const errB = readErrorsBefore();
        const inputInfo = await page.evaluate(() => {
          const cand = [...document.querySelectorAll('textarea, [contenteditable="true"]')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 100 && r.height >= 24 && cs.display !== 'none' && cs.visibility !== 'hidden'; });
          if (!cand.length) return { found: false };
          const ta = cand.sort((a, b) => (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - (a.getBoundingClientRect().width * a.getBoundingClientRect().height))[0];
          ta.scrollIntoView({ block: 'center' });
          const r = ta.getBoundingClientRect();
          return { found: true, center: { x: r.left + r.width / 2, y: r.top + r.height / 2 } };
        });
        let mobileSend = { found: inputInfo.found };
        if (inputInfo.found) {
          await page.mouse.click(inputInfo.center.x, inputInfo.center.y);
          await page.keyboard.type('QA-Mobil 114');
          await page.waitForTimeout(120);
          const sendBtn = await clickControl(page, ['senden', 'send', 'absenden'], {});
          if (!sendBtn.found) { await page.keyboard.press('Enter'); await page.waitForTimeout(350); await settle(page); }
          const st = await page.evaluate(() => { const t = document.body.innerText || ''; const ta = [...document.querySelectorAll('textarea, [contenteditable="true"]')].find((el) => { const r = el.getBoundingClientRect(); return r.width > 100; }); return { messageVisible: t.includes('QA-Mobil 114'), composerValue: ta ? (ta.value !== undefined ? ta.value : ta.innerText || '').slice(0, 80) : null }; });
          mobileSend = { ...mobileSend, sendFound: sendBtn.found, after: st };
        }
        const layoutAfter = await page.evaluate(quickLayoutProbe);
        const errs = errorsSince(errB, 'mobile-composer');
        addInteraction('Mobil: Composer Senden', !!(mobileSend.found && mobileSend.after && (mobileSend.after.messageVisible || mobileSend.after.composerValue !== 'QA-Mobil 114') && !layoutAfter.overflow && layoutAfter.offscreenCount === 0 && errs.clean), { send: mobileSend, layout: layoutAfter, errors: errs });
        // mobile theme toggle
        {
          const before = await getTheme(page);
          const errT = readErrorsBefore();
          const click = await clickControl(page, ['theme', 'modus', 'dunkel', 'hell', 'dark', 'light', 'nacht', 'papier', 'farbschema'], {});
          let after = await getTheme(page);
          if (!click.found) {
            const alt = await page.evaluate(() => { const b = document.querySelector('[data-theme-toggle], #themeToggle, .theme-toggle'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            if (alt) { await page.mouse.click(alt.x, alt.y); await page.waitForTimeout(350); after = await getTheme(page); }
          }
          const layout = await page.evaluate(quickLayoutProbe);
          const errsT = errorsSince(errT, 'mobile-theme');
          addInteraction('Mobil: Theme-Umschalter', before.inferred !== after.inferred && !layout.overflow && layout.offscreenCount === 0 && errsT.clean, { before, after, layout, errors: errsT });
        }
        // mobile day sheet on calendar
        if (screenById('calendar')) {
          await openScreen(page, 'calendar', 'dark', vp.name);
          const dayClick = await page.evaluate(() => {
            const cells = [...document.querySelectorAll('[data-date], [data-day], [data-cal-day], [data-day-cell], td, [role="gridcell"], [class*="day-cell"], [class*="cal-cell"], [class*="cal-day"], [class*="dayCell"], [class*="calendar-day"], [class*="month-day"]')];
            function vis(el) { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width >= 20 && r.height >= 20 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && cs.display !== 'none' && cs.visibility !== 'hidden'; }
            const cand = cells.filter((el) => vis(el) && /\b2[1-9]\b/.test((el.innerText || '').trim()));
            const el = cand[0] || cells.filter(vis)[0];
            if (!el) return { found: false };
            const r = el.getBoundingClientRect();
            window.__qaOpener = el;
            return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
          });
          if (dayClick.found) {
            await page.mouse.click(dayClick.x, dayClick.y);
            await page.waitForTimeout(350);
            await settle(page);
            const probe = await overlayProbe(page);
            if (probe.open) {
              const sheetTest = await testOverlayOpenState(page, 'Day-Sheet mobil', probe, dayClick);
              runtimeRes.overlayTests.push(sheetTest);
            } else {
              runtimeRes.overlayTests.push({ label: 'Day-Sheet mobil', opened: false, dayClick, note: 'Klick auf Tageszelle öffnet kein Day-Sheet' });
            }
          }
        }
      } catch (e) {
        runtimeRes.notes.push('Mobile-Interaktionen: ' + String(e.message || e).slice(0, 200));
      } finally { await context.close().catch(() => {}); }
    }

    // ---- screen labels for button parity (live v2 DOM, one URL per layout-contract buttonLabels key) ----
    try {
      const cj2 = staticRes.contract.valid ? (() => { try { return JSON.parse(fs.readFileSync(CONTRACT_FILE, 'utf8')); } catch { return null; } })() : null;
      const contractRegs2 = cj2 ? contractRegions(cj2) : [];
      if (contractRegs2.length) {
        const obsByRegion = {};
        const parityUrl = (key) => {
          const base = `${baseUrl}${conceptRel}/index.html`;
          const q = (o) => `${base}?${new URLSearchParams({ ...o, theme: 'dark' }).toString()}`;
          switch (key) {
            case 'chat-session': return q({ view: 'chat' });
            case 'chat-empty': return q({ view: 'empty' });
            case 'explorer-file-open': return q({ view: 'explorer', file: 'README.md' });
            case 'calendar-month': return q({ view: 'calendar', cal: 'month' });
            case 'calendar-week': return q({ view: 'calendar', cal: 'week' });
            case 'calendar-day': return q({ view: 'calendar', cal: 'day' });
            case 'calendar-day-sheet': return q({ view: 'calendar', overlay: 'day-sheet', date: '2026-12-21' });
            case 'calendar-event-dialog': return q({ view: 'calendar', overlay: 'event-dialog', date: '2026-12-21' });
            case 'scheduled': return q({ view: 'scheduled' });
            case 'projects': return q({ view: 'projects' });
            case 'skills': return q({ view: 'skills' });
            case 'newsletter': return q({ view: 'newsletter' });
            case 'stats': return q({ view: 'stats' });
            case 'settings-models': return q({ overlay: 'settings', tab: 'models' });
            case 'settings-themes': return q({ overlay: 'settings', tab: 'themes' });
            case 'login': return q({ view: 'login' });
            case 'recover': return q({ view: 'recover' });
            case 'mobile-nav-grid': return q({ overlay: 'nav' });
            case 'sidebar-drawer': return q({ overlay: 'drawer' });
            default: return null;
          }
        };
        const collectKeys = async (page, keys) => {
          for (const key of keys) {
            const url = parityUrl(key);
            if (!url) { obsByRegion[key] = { note: 'keine v2-URL fuer Contract-Screen', controls: [], textLabels: [], markers: {} }; continue; }
            try {
              await page.goto(url, { waitUntil: 'load', timeout: 25000 });
              await settle(page);
              await page.waitForTimeout(150);
              obsByRegion[key] = await page.evaluate(collectScreenLabels);
            } catch (e) { obsByRegion[key] = { error: String(e.message || e).slice(0, 160), controls: [], textLabels: [], markers: {} }; }
          }
        };
        const desktopKeys = contractRegs2.map((r) => r.region).filter((k) => !['mobile-nav-grid', 'sidebar-drawer'].includes(k));
        const mobileKeys = contractRegs2.map((r) => r.region).filter((k) => ['mobile-nav-grid', 'sidebar-drawer'].includes(k));
        const Dp = await makePage(VIEWPORTS[0], 'dark');
        try { await collectKeys(Dp.page, desktopKeys); } catch (e) { runtimeRes.notes.push('Parity-Labels Desktop: ' + String(e.message || e).slice(0, 200)); }
        await Dp.context.close().catch(() => {});
        if (mobileKeys.length) {
          const Mp = await makePage(VIEWPORTS[2], 'dark');
          try { await collectKeys(Mp.page, mobileKeys); } catch (e) { runtimeRes.notes.push('Parity-Labels Mobil: ' + String(e.message || e).slice(0, 200)); }
          await Mp.context.close().catch(() => {});
        }
        runtimeRes._screenLabels = obsByRegion;
        runtimeRes.notes.push(`Parity-Screens gesammelt: ${Object.keys(obsByRegion).length}`);
      }
    } catch (e) { runtimeRes.notes.push('Parity-Labels: ' + String(e.message || e).slice(0, 200)); }

    // close browser & server
    await browser.close().catch(() => {});
    await new Promise((r) => serverInfo.server.close(r));

    runtimeRes.externalRequests = externalRequests;
    runtimeRes.websocketsList = websockets;
    runtimeRes.consoleErrors = consoleErrors;
    runtimeRes.pageErrors = pageErrors;
    runtimeRes.failedLocalRequests = failedLocal;

    // ---- aggregate measurements ----
    const s = runtimeRes.summary;
    s.externalRequests = externalRequests.length;
    s.websockets = websockets.length;
    s.consoleErrors = consoleErrors.length;
    s.pageErrors = pageErrors.length;
    s.failedLocalRequests = failedLocal.length;
    s.loadCount = runtimeRes.loads.length;
    s.loadsFailed = runtimeRes.loads.filter((l) => !l.ok).length;
    s.themeMismatches = themeMismatches.length;
    s.loadsOk = runtimeRes.loads.filter((l) => l.ok).length;
    let maxOverflow = 0;
    const allContrast = [];
    for (const ld of runtimeRes.loads) {
      if (!ld.ok || !ld.data) continue;
      const d = ld.data;
      if (d.overflowX) s.overflowLoads++;
      maxOverflow = Math.max(maxOverflow, d.overflowPx || 0);
      s.offscreenControls += d.layout.offscreenCount;
      if (d.layout.offscreenCount > 0) {
        // record specific topbar offenders only as samples
      }
      s.clippedTexts += d.layout.clippedCount;
      s.overlaps += d.layout.overlapCount;
      s.brokenImages += d.layout.brokenImages.length;
      s.contrastViolations += d.contrast.violationCount;
      s.contrastUncertain += d.contrast.uncertainCount;
      allContrast.push(...d.contrast.pairs.map((p) => ({ ...p, tag: ld.tag })));
      s.touchChecked += d.touch.checked;
      s.touchViolations += d.touch.violations.length;
      if (ld.focus && ld.focus.tested) { s.focusTests++; if (!ld.focus.pass) s.focusFailed++; }
      if (ld.motion) {
        s.motionTests++;
        const bad = ld.motion.slowAnimationCount > 0 || ld.motion.slowTransitionCount > 0 || ld.motion.runningSlowCount > 0 || !ld.motion.reducedMatches;
        if (bad) s.motionFailed++;
      }
    }
    s.maxOverflowPx = maxOverflow;
    allContrast.sort((a, b) => a.ratio - b.ratio);
    s.contrastMinRatio = allContrast.length ? allContrast[0].ratio : null;
    s.contrastMinPair = allContrast[0] || null;

    // ---- layout invariants ----
    runtimeRes.layoutInvariants = computeLayoutInvariants(runtimeRes, screens);
    // ---- button parity ----
    runtimeRes.parity = await computeParity(runtimeRes, staticRes);
    delete runtimeRes._screenLabels;
    // ---- mosaik guards (atelier-original-mosaik only; own browser because the matrix browser is already closed here) ----
    if (IS_MOSAIK) {
      let guardBrowser = null;
      try {
        const { chromium: chromiumGuard } = loadPlaywright();
        guardBrowser = await chromiumGuard.launch({ executablePath: findChrome(), headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1'] });
        runtimeRes.mosaikGuards = await computeMosaikGuards({ browser: guardBrowser, staticRes, manifestJson: manifest.valid ? manifest.json : null, runtimeRes });
      } catch (e) {
        runtimeRes.mosaikGuards = { status: 'FAIL', checks: [], summary: 'Guard-Fehler: ' + String(e.message || e).slice(0, 240) };
      } finally {
        if (guardBrowser) await guardBrowser.close().catch(() => {});
      }
    }
  }

  // ----- gallery -----
  let galleryRes = null;
  if (args.gallery && IS_V2) {
    try { galleryRes = await validateGallery(staticRes); } catch (e) { galleryRes = { status: 'fehler', error: String(e.message || e).slice(0, 300) }; }
  }

  // ---- delete private helper keys before serialization ----
  delete staticRes.contract._json;

  const verdict = exitSummary(staticRes, runtimeRes, galleryRes);
  const results = {
    meta: {
      item: 114, concept: CONCEPT_SLUG, generatedAt: new Date().toISOString(), durationMs: Date.now() - t0,
      node: process.version, command: process.argv.join(' '),
      conceptDir: path.relative(REPO_ROOT, CONCEPT_DIR),
      contractFile: path.relative(REPO_ROOT, CONTRACT_FILE),
      resultsFile: RESULTS_FILE,
      controlShotDir: path.relative(HERE, SHOT_DIR),
      scope: 'evidence/qa/atelier-v2/**',
    },
    verdict,
    static: staticRes,
    runtime: runtimeRes,
    gallery: galleryRes,
    criteria: verdict.criteria,
  };
  const resultsPath = path.join(OUT_DIR, RESULTS_FILE);
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
  // checks.json carries one verdict per concept (v2 + mosaik); keep the other concept's entry when present.
  const checksPath = path.join(OUT_DIR, 'checks.json');
  let mergedChecks = { item: 114, concepts: {} };
  try {
    const prev = JSON.parse(fs.readFileSync(checksPath, 'utf8'));
    if (prev && prev.concepts && typeof prev.concepts === 'object') mergedChecks = prev;
  } catch {}
  mergedChecks.item = 114;
  mergedChecks.updatedAt = results.meta.generatedAt;
  mergedChecks.concepts[CONCEPT_SLUG] = {
    item: 114, concept: CONCEPT_SLUG, generatedAt: results.meta.generatedAt, durationMs: results.meta.durationMs,
    verdict: verdict.overall, criteria: verdict.criteria,
    passed: verdict.criteria.filter((c) => c.status === 'PASS').length,
    failed: verdict.criteria.filter((c) => c.status === 'FAIL').length,
    pending: verdict.criteria.filter((c) => c.status === 'AUSSTEHEND').length,
    summary: runtimeRes.summary,
    staticSummary: { files: staticRes.files.summary, externalCode: staticRes.scan.external.filter((e) => e.code).length, externalDoc: staticRes.scan.external.filter((e) => !e.code).length, secrets: staticRes.scan.secrets.length, pngs: staticRes.pngs.count, pngListed: staticRes.pngs.listedUniqueCount, pngErrors: staticRes.pngs.errors.length },
    mosaikGuards: runtimeRes.mosaikGuards ? { status: runtimeRes.mosaikGuards.status, summary: runtimeRes.mosaikGuards.summary, checks: runtimeRes.mosaikGuards.checks } : null,
    resultsFile: RESULTS_FILE,
    report: 'report.md',
  };
  mergedChecks.concepts[CONCEPT_SLUG].verdict = verdict.overall;
  const allConcepts = Object.values(mergedChecks.concepts);
  mergedChecks.verdict = allConcepts.some((c) => c.verdict === 'FAIL') ? 'FAIL' : (allConcepts.some((c) => /AUSSTEHEND|ausstehender/i.test(c.verdict)) ? 'PASS (mit ausstehender Galerie)' : 'PASS');
  fs.writeFileSync(checksPath, JSON.stringify(mergedChecks, null, 2));
  // print concise summary to stdout
  console.log(`=== ${CONCEPT_SLUG} QA ===`);
  for (const c of verdict.criteria) console.log(`${c.status === 'PASS' ? 'PASS' : c.status === 'AUSSTEHEND' ? 'PENDING' : 'FAIL'}  ${c.title} — ${c.detail}`);
  if (IS_MOSAIK && runtimeRes.mosaikGuards) {
    console.log(`--- Mosaik-Guards (${runtimeRes.mosaikGuards.status}) ---`);
    for (const g of runtimeRes.mosaikGuards.checks) console.log(`${g.ok ? 'PASS' : 'FAIL'}  ${g.id} — ${g.detail}`);
  }
  console.log(`VERDICT: ${verdict.overall} (${Date.now() - t0} ms)`);
  console.log(`written: ${path.relative(REPO_ROOT, resultsPath)}, checks.json (combined)`);
}

// helper: convert already-open overlay into overlay test result with trap/esc/focus return
async function testOverlayOpenState(page, label, probe, openerInfo) {
  const res = { label, opened: true, openClick: openerInfo || null, probe, focusTrap: { tabPresses: 0, escapes: [], shiftTabEscapes: [] }, pass: false };
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => { const ov = window.__qaOverlayEl; const a = document.activeElement; return { inside: !!(ov && a && (ov.contains(a) || a === ov)), tag: a ? a.tagName.toLowerCase() : null }; });
    res.focusTrap.tabPresses++;
    if (!r.inside) res.focusTrap.escapes.push({ press: i + 1, tag: r.tag });
  }
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Shift+Tab');
    const r = await page.evaluate(() => { const ov = window.__qaOverlayEl; const a = document.activeElement; return { inside: !!(ov && a && (ov.contains(a) || a === ov)), tag: a ? a.tagName.toLowerCase() : null }; });
    if (!r.inside) res.focusTrap.shiftTabEscapes.push({ press: i + 1, tag: r.tag });
  }
  const escState = await closeOverlayWithEsc(page);
  res.escClose = escState;
  const bgOk = probe.landmarksAllInert !== false && probe.bgMissingInert === 0;
  const focusOk = probe.activeInside;
  const trapOk = res.focusTrap.escapes.length === 0 && res.focusTrap.shiftTabEscapes.length === 0;
  const escOk = !!escState.closed;
  const returnOk = escState.focusReturned === true || escState.focusReturned === null; // null = no opener recorded (clicked via coordinates)
  res.checks = { bgOk, focusOk, trapOk, escOk, returnOk };
  res.pass = bgOk && focusOk && trapOk && escOk && returnOk;
  return res;
}

// ---- layout invariants ----
function computeLayoutInvariants(runtimeRes, screens) {
  const checks = [];
  const getGeom = (vp, theme, screen) => runtimeRes.geometry?.[`${vp}/${theme}/${screen}`] || null;
  const add = (id, title, measured, ok, detail) => checks.push({ id, title, measured, ok: !!ok, detail });
  const screenIds = new Set(runtimeRes.loads.map((l) => l.screen));
  const has = (id) => screenIds.has(id);

  // Rail 72 px (1440 & 1024, dark+light)
  {
    const vals = [];
    for (const vp of ['1440x900', '1024x768']) for (const theme of ['dark', 'light']) {
      const g = getGeom(vp, theme, 'chat') || getGeom(vp, theme, 'calendar') || getGeom(vp, theme, [...screenIds][0] || 'chat');
      vals.push({ vp, theme, rail: g?.geometry?.rail || null, sidebar: g?.geometry?.sidebar || null, topbar: g?.geometry?.topbar || null });
    }
    const rails = vals.map((v) => v.rail?.w).filter((x) => typeof x === 'number');
    const ok = vals.every((v) => v.rail && Math.abs(v.rail.w - 72) <= 2 && Math.abs(v.rail.x) <= 2);
    add('rail_72', 'Rail 72 px breit, links (1440/1024 × dark/light)', rails, ok, `val=${JSON.stringify(vals.map((v) => ({ vp: v.vp, theme: v.theme, w: v.rail?.w, x: v.rail?.x })))}`);
    const sbs = vals.map((v) => v.sidebar?.w).filter((x) => typeof x === 'number');
    const okSb = vals.every((v) => v.sidebar && Math.abs(v.sidebar.w - 320) <= 2);
    add('sidebar_320', 'Sidebar 320 px breit (1440/1024 × dark/light)', sbs, okSb, `val=${JSON.stringify(vals.map((v) => ({ vp: v.vp, theme: v.theme, w: v.sidebar?.w, x: v.sidebar?.x })))}`);
    const tbs = vals.map((v) => v.topbar?.h).filter((x) => typeof x === 'number');
    const okTb = vals.every((v) => v.topbar && Math.abs(v.topbar.h - 48) <= 2);
    add('topbar_48', 'Topbar 48 px hoch (1440/1024 × dark/light)', tbs, okTb, `val=${JSON.stringify(vals.map((v) => ({ vp: v.vp, theme: v.theme, h: v.topbar?.h, w: v.topbar?.w })))}`);
  }
  // Chat column 760 (Original: chatHistory 760 px within chatColumn 1048 px; v2 measured via chatHistory)
  {
    const vals = ['dark', 'light'].map((theme) => {
      const g = getGeom('1440x900', theme, 'chat')?.geometry || {};
      return { theme, col: g.chatHistory || null, mainCol: g.chatColumn || null };
    });
    const ok = vals.every((v) => v.col && Math.abs(v.col.w - 760) <= 6);
    add('chat_column_760', 'Chat-Spalte (Inhaltsbreite) ~760 px (1440 × dark/light)', vals.map((v) => v.col?.w ?? null), ok, `val=${JSON.stringify(vals.map((v) => ({ theme: v.theme, w: v.col?.w, x: v.col?.x, source: v.col?.source, maxWidth: v.col?.maxWidth, mainW: v.mainCol?.w, mainX: v.mainCol?.x })))}`);
  }
  // Calendar 7×6 Mo–So across viewports (dark+light 1440, 390; 1024 dark)
  {
    const entries = Object.entries(runtimeRes.calendar || {});
    const ok = entries.length > 0 && entries.every(([, c]) => c.cells === 42 && c.cols === 7 && c.rows === 6 && c.weekdayHeaders.join(',') === 'mo,di,mi,do,fr,sa,so' && c.colSpread != null && c.colSpread <= 2 && c.rowSpread != null && c.rowSpread <= 2);
    add('calendar_7x6', 'Kalender Monatsraster 7 gleiche Spalten × 6 Zeilen, Header Mo–So (alle Viewports)', entries.map(([k, c]) => ({ where: k, cells: c.cells, cols: c.cols, rows: c.rows, colSpread: c.colSpread, rowSpread: c.rowSpread, headers: c.weekdayHeaders.join(' '), colWidths: c.colWidths })), ok, `${entries.length} Kalender-Läden geprüft; Beispiel=${JSON.stringify(entries[0]?.[1] ? { cells: entries[0][1].cells, cols: entries[0][1].cols, rows: entries[0][1].rows, headers: entries[0][1].weekdayHeaders, colWidths: entries[0][1].colWidths } : null)}`);
  }
  // Settings window geometry from overlay tests (desktop 1440, 1024; mobile 390)
  {
    const st = runtimeRes.overlayTests.find((t) => /Settings-Fenster/.test(t.label) && t.settingsGeometry) || null;
    const stM = runtimeRes.overlayTests.find((t) => /Settings-Fenster/.test(t.label) && (t.settingsGeometryMobile || t.settingsGeometry1024)) || null;
    const g = st?.settingsGeometry || null;
    let ok = false, detail = 'Settings-Fenster nicht gemessen';
    if (g) {
      const vw = g.viewport?.w || 1440;
      const expectedW = Math.min(1180, vw * 0.95);
      const wOk = Math.abs(g.rect.w - expectedW) <= 16;
      const colsOk = (g.gridCols >= 3 || g.panelCols >= 3);
      const btnNorm = (g.buttons || []).map((b) => normLower(b));
      const hasAbbrechen = btnNorm.some((b) => b.includes('abbrechen') || b.includes('cancel'));
      const hasSpeichern = btnNorm.some((b) => b.includes('speichern') || b.includes('save'));
      ok = wOk && colsOk && hasAbbrechen && hasSpeichern;
      detail = `rect=${g.rect.w}×${g.rect.h} expectedW=${expectedW}; gridCols=${g.gridCols} panelCols=${g.panelCols} (${JSON.stringify(g.panelColsDetail)}); buttonsHasAbbrechen=${hasAbbrechen} hasSpeichern=${hasSpeichern}`;
    }
    add('settings_window', 'Settings-Fenster ~min(1180px,95%) 3-spaltig inkl. Footer Abbrechen/Speichern', g ? { rect: g.rect, expectedW: Math.min(1180, (g.viewport?.w || 1440) * 0.95), gridCols: g.gridCols, panelCols: g.panelCols, buttons: g.buttons } : null, ok, detail);
  }
  // Login centered card
  {
    const entries = Object.entries(runtimeRes.login || {});
    const ok = entries.length > 0 && entries.every(([, l]) => l.found && Math.abs(l.centerOffsetX) <= 6);
    add('login_card', 'Login: zentrierte Karte', entries.map(([k, l]) => ({ where: k, cardRect: l.cardRect, centerOffsetX: l.centerOffsetX, w: l.cardRect?.w })), ok, entries.length ? JSON.stringify(entries[0][1].cardRect) + ' centerOffsetX=' + entries[0][1].centerOffsetX : 'kein Login-Screen gefunden/geladen');
  }
  // Mobile Nav-Grid 3×3
  {
    const t = runtimeRes.overlayTests.find((x) => /Nav-Grid/i.test(x.label) && x.opened);
    const tiles = t?.probe ? { count: t.probe.tileCount, cols: t.probe.tileCols, rows: t.probe.tileRows } : null;
    const ok = !!tiles && tiles.count >= 9 && tiles.cols === 3 && tiles.rows === 3;
    add('nav_grid_3x3', 'Mobile Nav-Grid 3×3 (9 Kacheln)', tiles, ok, tiles ? JSON.stringify(tiles) : 'Nav-Grid nicht geöffnet/gefunden');
  }
  // Day-Sheet present + geometry
  {
    const t = runtimeRes.overlayTests.find((x) => /Day-Sheet/i.test(x.label));
    const rect = t?.probe?.rect || null;
    const vw = t?.probe?.viewport?.w, vh = t?.probe?.viewport?.h;
    const ok = !!t && t.opened && !!rect && rect.x >= -1 && rect.x + rect.w <= (vw || 390) + 1 && rect.y >= -1 && rect.y + rect.h <= (vh || 844) + 1 && rect.h >= 120;
    add('day_sheet', 'Day-Sheet öffnet als Overlay im Viewport', t ? { opened: t.opened, rect, pass: t.pass } : null, ok, t ? (t.opened ? `rect=${JSON.stringify(rect)}` : (t.note || 'nicht geöffnet')) : 'nicht getestet');
  }
  // Composer bei offenem Explorer: chat ~473 + keine Overlaps (U3)
  {
    const it = runtimeRes.interactions.find((x) => /Explorer-Datei/.test(x.name));
    const ex = it?.explorer || null;
    const colW = ex?.chatColumn?.w ?? null;
    const u3 = ex?.u3 || null;
    const ok = !!u3 && u3.overlaps.length === 0 && (colW == null ? false : Math.abs(colW - 473) <= 18);
    add('composer_explorer_u3', 'Composer bei offenem Explorer (Chat ~473 px): keine überlappenden Controls', { chatColumn: ex?.chatColumn || null, composerFound: u3?.composerFound ?? null, controlCount: u3?.controlCount ?? null, overlaps: u3?.overlaps || [] }, ok, `chatCol=${colW} overlaps=${u3 ? u3.overlaps.length : 'n/a'} (${JSON.stringify(u3?.overlaps || []).slice(0, 200)})`);
  }
  // Calendar is month grid, not agenda replacement (checked via calendar_7x6) — explicit check
  add('calendar_month_kept', 'Kalender bleibt Monatsraster (kein Agenda-Ersatz)', { cells: Object.values(runtimeRes.calendar || {}).map((c) => c.cells), months: Object.keys(runtimeRes.calendar || {}).length }, Object.values(runtimeRes.calendar || {}).length > 0 && Object.values(runtimeRes.calendar || {}).every((c) => c.cells === 42), 'erwartet 42 Zellen je Monatsraster');
  const failed = checks.filter((c) => !c.ok);
  return {
    status: failed.length === 0 ? 'PASS' : 'FAIL',
    checks, failedCount: failed.length,
    summary: `${checks.length - failed.length}/${checks.length} Invarianten ok; FAIL: ${failed.map((f) => f.id).join(', ') || '-'}`,
  };
}

async function computeParity(runtimeRes, staticRes) {
  const contract = staticRes.contract;
  if (!contract.exists || !contract.valid) {
    return { status: 'SKIP', regions: [], summary: contract.exists ? `layout-contract.json ungültig: ${contract.error}` : 'layout-contract.json fehlt', deviations: staticRes.conceptMd.deviations };
  }
  const json = (() => { try { return JSON.parse(fs.readFileSync(CONTRACT_FILE, 'utf8')); } catch { return null; } })();
  const regions = contractRegions(json);
  if (!regions.length) return { status: 'FAIL', regions: [], summary: 'Contract enthält keine erkennbaren Button-/Control-Listen', deviations: staticRes.conceptMd.deviations };
  // We need live DOM labels — but browser is closed here. Instead use labels recorded during runtime?
  // This function is called after browser close in main; labels per region are collected in a separate pass before closing.
  // Expect runtimeRes._regionLabels to be populated by main; otherwise mark.
  // Live DOM labels were collected per contract screen key before browser close (runtimeRes._screenLabels).
  const observed = runtimeRes._screenLabels || {};
  const deviations = staticRes.conceptMd.deviations;
  const out = [];
  for (const r of regions) {
    const key = r.region || r.regionRaw;
    const obs = observed[key] || null;
    if (!obs || ((!obs.controls || !obs.controls.length) && (!obs.textLabels || !obs.textLabels.length))) {
      out.push({ region: key, regionRaw: r.regionRaw, path: r.path, expected: r.labels, status: 'NO_OBSERVED', note: obs && obs.error ? obs.error : (obs && obs.note) || 'Screen im v2-DOM nicht gefunden', missing: r.labels, acceptedDeviations: [] });
      continue;
    }
    const cmp = compareLabelsToContract(r.labels, obs);
    const accepted = [];
    const realMissing = [];
    for (const m of cmp.missing) {
      const dev = deviationMentions(deviations, m, key);
      if (dev) accepted.push({ label: m, reason: dev });
      else realMissing.push(m);
    }
    const placeholderOnly = cmp.matches.every((m) => m.skipped);
    if (placeholderOnly) {
      out.push({ region: key, regionRaw: r.regionRaw, path: r.path, screen: r.screen, expectedCount: r.labels.length, expected: r.labels, matches: cmp.matches, missing: [], acceptedDeviations: [], orderOk: true, orderViolations: [], status: 'SKIP', note: 'Contract enthält nur [screenshot]-Platzhalter' });
      continue;
    }
    const status = realMissing.length === 0 && cmp.orderOk ? 'PASS' : 'FAIL';
    out.push({
      region: key, regionRaw: r.regionRaw, path: r.path, screen: r.screen,
      expectedCount: r.labels.length, expected: r.labels,
      observedControls: obs.controls.map((c) => c.label).slice(0, 80),
      markers: obs.markers || null,
      matches: cmp.matches, missing: realMissing, acceptedDeviations: accepted,
      orderOk: cmp.orderOk, orderViolations: cmp.orderViolations,
      status,
    });
  }
  const evaluated = out.filter((r) => r.status !== 'SKIP');
  const failed = evaluated.filter((r) => r.status !== 'PASS');
  const skipped = out.filter((r) => r.status === 'SKIP').map((r) => r.region);
  return {
    status: failed.length === 0 ? 'PASS' : 'FAIL',
    regions: out,
    missingRegions: out.filter((r) => r.status === 'NO_OBSERVED').map((r) => r.region),
    skippedRegions: skipped,
    deviations,
    summary: `${evaluated.length - failed.length}/${evaluated.length} Screens ok${skipped.length ? `; SKIP([screenshot]): ${skipped.join(',')}` : ''}; FAIL: ${failed.map((f) => f.region).join(', ') || '-'}`,
  };
}

main().catch((e) => {
  console.error('FATAL QA harness error:', e && e.stack ? e.stack : e);
  process.exit(1);
});
