#!/usr/bin/env node
/* Atelier × Original × Mosaik — eigenständiges Verify-Gate (Item #114, omp-web full design reset)
 *
 * Prüft den Offline-Click-Dummy unter concepts/atelier-original-mosaik/:
 *   - Pflichtdateien, lokale Schriften, 0 externe URLs/Secrets in den Quellen
 *   - manifest.json + PNGs (Bytes/SHA-256/Dimensionen/nicht leer via sharp)
 *   - Browser: 0 externe Requests, 0 Console-/Page-/Local-Fehler, Theme-Umschaltung,
 *     Overflow/Offscreen/Clipped/Overlaps, WCAG-AA-Kontrast (Text + Placeholder),
 *     Touch-Ziele ≥44 px (390×844), reduzierte Bewegung, sichtbarer Fokus
 *   - Original-Layout-Invarianten (Rail 72 / Sidebar 320 / Topbar 48 / Chatspalte 760,
 *     Kalender 7×6, Toolbar-Reihenfolge, Settings-Fenster, Login-Karte, Mobile-Nav 3×3, Drawer)
 *   - Interaktionen (Rail, Themes, Explorer, Kalender, Dialoge, Scheduled, Projekte, Statistik,
 *     Overlay-A11y: inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe)
 *   - Button-/Control-Parity gegen evidence/original-layout/layout-contract.json
 *     (dokumentierte Abweichungen aus CONCEPT.md werden akzeptiert)
 *   - Mosaik-Guards: Bento additiv nur in bestehenden Content-Bereichen, nicht in
 *     Rail/Sidebar/Topbar/Composer/Kalenderraster/Mobile-Nav; Bento-Präsenz auf
 *     Projekte / Statistik / Geplante Aufgaben / Day-Sheet
 *
 * Usage (aus dem Repo-Root, unter globalem Build-Lock + 2 Kernen):
 *   flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-original-mosaik/verify.mjs'
 *
 * Schreibt checks.json im Konzeptordner. Exit-Code 1 bei mindestens einem FAIL.
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../../../../..');
const CONTRACT_FILE = path.join(REPO_ROOT, 'docs/design/2026-12-full-reset/evidence/original-layout/layout-contract.json');
const MANIFEST_FILE = path.join(HERE, 'manifest.json');
const CHECKS_FILE = path.join(HERE, 'checks.json');
const CONCEPT_FILE = path.join(HERE, 'CONCEPT.md');
const PNG_DIR = path.join(HERE, 'png');
const SLUG = 'atelier-original-mosaik';

const req = createRequire(path.join(REPO_ROOT, 'package.json'));
const { chromium } = req('playwright-core');
let sharp = null;
try { sharp = req('sharp'); } catch { sharp = null; }

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
function findChrome() {
  const p = CHROME_CANDIDATES.find((c) => { try { return fs.existsSync(c); } catch { return false; } });
  if (!p) throw new Error('Kein Chrome/Chromium gefunden; CHROME_BIN setzen.');
  return p;
}

const VIEWPORTS = {
  '1440x900': { name: 'desktop', width: 1440, height: 900 },
  '1024x768': { name: 'tablet', width: 1024, height: 768 },
  '390x844': { name: 'mobile', width: 390, height: 844 },
};
const THEMES = ['dark', 'light'];

const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const normLower = (s) => norm(s).toLowerCase();
const foldLabel = (s) => normLower(s)
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/…/g, '...').replace(/[’‘`]/g, "'").replace(/[“”]/g, '"');
const sha256File = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

/* ------------------------------------------------------------------ static server */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
};
function startServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((rq, rs) => {
      try {
        const u = new URL(rq.url, 'http://127.0.0.1');
        let rel = decodeURIComponent(u.pathname);
        if (rel.endsWith('/')) rel += 'index.html';
        const abs = path.resolve(rootDir, '.' + rel);
        if (!abs.startsWith(path.resolve(rootDir))) { rs.writeHead(403); rs.end(); return; }
        fs.readFile(abs, (err, buf) => {
          if (err) { rs.writeHead(404, { 'Content-Type': 'text/plain' }); rs.end('not found'); return; }
          rs.writeHead(200, { 'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
          rs.end(buf);
        });
      } catch (e) { rs.writeHead(500); rs.end('err'); }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

/* ------------------------------------------------------------------ PNG stats (sharp) */
async function analyzePng(file) {
  const out = { file: path.basename(file), exists: false, error: null };
  let buf;
  try { buf = fs.readFileSync(file); } catch (e) { out.error = `read: ${e.message}`; return out; }
  out.exists = true;
  out.bytes = buf.length;
  if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') { out.error = 'kein PNG (Signatur)'; return out; }
  out.width = buf.readUInt32BE(16);
  out.height = buf.readUInt32BE(20);
  if (!sharp) { out.error = 'sharp nicht verfügbar'; return out; }
  try {
    const { data, info } = await sharp(buf, { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = info.width, h = info.height, ch = info.channels;
    const stride = Math.max(1, Math.floor(Math.sqrt((w * h) / 60000)));
    let n = 0, sumL = 0, sumL2 = 0;
    const colorCounts = new Map();
    for (let y = 0; y < h; y += stride) {
      for (let x = 0; x < w; x += stride) {
        const i = (y * w + x) * ch;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        n++; sumL += l; sumL2 += l * l;
        const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
        colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
      }
    }
    let maxCount = 0;
    for (const c of colorCounts.values()) if (c > maxCount) maxCount = c;
    const meanL = sumL / n;
    out.meanLum = +meanL.toFixed(1);
    out.stddevLum = +Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL)).toFixed(1);
    out.uniqueColors = colorCounts.size;
    out.dominantShare = +(maxCount / n).toFixed(3);
    out.blank = out.stddevLum < 2.5 || out.uniqueColors < 4 || out.dominantShare > 0.992;
  } catch (e) { out.error = `decode: ${e.message}`; }
  return out;
}

/* ------------------------------------------------------------------ browser helpers */
function attachTrackers(page, base, acc) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') acc.consoleErrors.push({ text: msg.text().slice(0, 240) });
  });
  page.on('pageerror', (err) => acc.pageErrors.push(String(err && err.message || err).slice(0, 240)));
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) {
      if (!acc.external.has(u)) acc.failedLocal.push({ url: u.replace(base, ''), err: String(r.failure()?.errorText || '').slice(0, 80) });
    }
  });
}
async function routeBlockExternal(page, base, acc) {
  await page.route('**/*', async (route) => {
    const u = route.request().url();
    if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) { await route.continue().catch(() => {}); return; }
    acc.external.add(u);
    await route.abort('blockedbyclient').catch(() => {});
  });
}
async function settle(page, ms = 180) {
  await page.evaluate(async () => {
    try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]); } catch (e) {}
  });
  await page.waitForTimeout(ms);
}
function newAcc() { return { consoleErrors: [], pageErrors: [], failedLocal: [], external: new Set() }; }
function accErrors(acc) { return acc.consoleErrors.length + acc.pageErrors.length + acc.failedLocal.length; }

/* ------------------------------------------------------------------ in-page probe (single evaluate) */
function collectAll(opts) {
  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const styleVisible = (el) => {
    if (!el || el.nodeType !== 1) return false;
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
  };
  const isVisible = (el) => {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest('script,style,noscript,template,head,title,meta,link')) return false;
    return styleVisible(el);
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
          ctx.fillStyle = key; ctx.fillRect(0, 0, 2, 1);
          const d = ctx.getImageData(0, 0, 2, 1).data;
          const cw = [d[0], d[1], d[2]], cb = [d[4], d[5], d[6]];
          const aEst = 1 - ((cw[0] - cb[0]) + (cw[1] - cb[1]) + (cw[2] - cb[2])) / (3 * 255);
          const a = Math.max(0, Math.min(1, aEst));
          if (a < 0.006) res = { r: 0, g: 0, b: 0, a: 0 };
          else res = { r: Math.max(0, Math.min(255, cb[0] / a)), g: Math.max(0, Math.min(255, cb[1] / a)), b: Math.max(0, Math.min(255, cb[2] / a)), a: Math.round(a * 1000) / 1000 };
        } catch (e) { res = { r: 0, g: 0, b: 0, a: 0 }; }
      }
    }
    colorCache.set(key, res);
    return res;
  }
  const composite = (bg, fg) => {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a <= 0) return { r: 255, g: 255, b: 255, a: 1 };
    return { r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a, g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a, b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a, a };
  };
  const relLum = (c) => {
    const f = (v) => { v = v / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const contrast = (a, b) => { const l1 = relLum(a), l2 = relLum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const hexOf = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const cssEsc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/[^a-zA-Z0-9_-]/g, '_'));
  const selectorFor = (el) => {
    if (!el || el.nodeType !== 1) return '';
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + cssEsc(el.id);
    const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter((c) => c && !c.startsWith('__')).slice(0, 2);
    if (cls.length) s += '.' + cls.map(cssEsc).join('.');
    const aria = el.getAttribute('aria-label');
    if (aria && !el.id) s += `[aria-label="${String(aria).slice(0, 24).replace(/"/g, '')}"]`;
    return s;
  };
  const out = {};
  const docEl = document.documentElement;

  /* ---- basic + theme + view + overlays ---- */
  const bodyCs = getComputedStyle(document.body);
  const bodyBg = parseColor(bodyCs.backgroundColor);
  const bgLum = relLum(bodyBg.a < 0.5 ? parseColor(getComputedStyle(docEl).backgroundColor) : bodyBg);
  const rootAttr = docEl.getAttribute('data-theme');
  const bodyAttr = document.body.getAttribute('data-theme');
  const inferred = bgLum < 0.4 ? 'dark' : 'light';
  const visibleSections = [...document.querySelectorAll('.view')].filter((v) => !v.hidden && v.classList.contains('is-active') && !v.closest('[hidden]') && v.getClientRects().length > 0).map((v) => v.getAttribute('data-view'));
  const authVisible = !!(document.getElementById('auth-screen') && !document.getElementById('auth-screen').hidden);
  const overlaySel = ['#settings-modal', '#day-sheet', '#event-dialog', '#task-dialog', '#lightbox', '#quick-search', '#mobile-nav-grid'];
  const openOverlays = [];
  for (const sel of overlaySel) {
    const el = document.querySelector(sel);
    if (el && styleVisible(el) && !el.closest('[hidden]')) openOverlays.push(sel);
  }
  if (document.body.classList.contains('drawer-open')) openOverlays.push('body.drawer-open');
  const appInert = !!document.getElementById('app') && document.getElementById('app').hasAttribute('inert');
  const appHidden = !!document.getElementById('app') && document.getElementById('app').getAttribute('aria-hidden') === 'true';
  out.basic = {
    title: document.title,
    innerWidth: innerWidth, innerHeight: innerHeight,
    scrollWidth: docEl.scrollWidth, scrollHeight: docEl.scrollHeight,
    overflowX: docEl.scrollWidth > innerWidth + 1,
    overflowPx: Math.max(0, docEl.scrollWidth - innerWidth),
    textLen: (document.body.innerText || '').trim().length,
    theme: { rootAttr, bodyAttr, bgLum: +bgLum.toFixed(3), inferred, bodyBg: hexOf(bodyBg) },
    view: { sections: visibleSections, authVisible, bodyView: document.body.getAttribute('data-view') },
    overlays: { open: openOverlays, appInert, appHidden },
  };

  /* ---- geometry snapshot ---- */
  const rect = (sel, all) => {
    const els = [...document.querySelectorAll(sel)];
    for (const el of els) {
      if (!isVisible(el) || el.hidden) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (all) {
        return [...document.querySelectorAll(sel)].map((e) => {
          const rr = e.getBoundingClientRect();
          return { x: +rr.left.toFixed(1), y: +rr.top.toFixed(1), w: +rr.width.toFixed(1), h: +rr.height.toFixed(1) };
        });
      }
      return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    }
    return null;
  };
  const geo = {
    rail: rect('#rail'), sidebar: rect('#session-sidebar'), topbar: rect('#topbar'), main: rect('#main-content'),
    transcriptScroll: rect('#transcript-scroll'), transcript: rect('#transcript'), emptyCard: rect('.empty-card'),
    composer: rect('#composer'), composerArea: rect('#composer-area'), filePane: rect('#file-pane'),
    authCard: rect('.auth-card'), authScreen: rect('#auth-screen'),
    settings: rect('#settings-modal'), settingsNav: rect('#settings-nav'), settingsBody: rect('.settings-body, #settings-content'),
    daySheet: rect('#day-sheet'), eventDialog: rect('#event-dialog'), lightbox: rect('#lightbox'),
    navGrid: rect('#mobile-nav-grid'), sidebarDrawer: rect('#session-sidebar'),
    projectWidgets: rect('.mix-projects-widgets'), filterRow: rect('.filter-row'),
    statsBento: rect('#stats-bento'), taskList: rect('#task-list'),
    calToolbar: rect('.cal-toolbar'), calMonthGrid: rect('#cal-month-grid'),
  };
  const csOf = (sel, prop) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); if (prop === 'gridCols') return cs.gridTemplateColumns.split(' ').filter((x) => x && x !== '/').length; return cs[prop]; };
  geo.styles = {
    railDisplay: csOf('#rail', 'display'),
    sidebarDisplay: csOf('#session-sidebar', 'display'),
    taskListDisplay: csOf('#task-list', 'display'),
    taskListCols: csOf('#task-list', 'gridCols'),
    statsBentoDisplay: csOf('#stats-bento', 'display'),
    statsBentoCols: csOf('#stats-bento', 'gridCols'),
    widgetsDisplay: csOf('.mix-projects-widgets', 'display'),
    widgetsCols: csOf('.mix-projects-widgets', 'gridCols'),
  };
  if (opts.measureCalendar) {
    const calMonth = document.getElementById('cal-month');
    const monthVisible = calMonth && !calMonth.hidden && styleVisible(calMonth);
    const cells = [...document.querySelectorAll('#cal-month-grid .cal-cell')];
    const rs = cells.map((c) => c.getBoundingClientRect());
    const cluster = (vals, tol) => {
      const s = [...vals].sort((a, b) => a - b);
      const groups = [];
      for (const v of s) {
        const g = groups.find((x) => Math.abs(x.mean - v) <= tol);
        if (g) { g.vals.push(v); g.mean = g.vals.reduce((a, b) => a + b, 0) / g.vals.length; } else groups.push({ vals: [v], mean: v });
      }
      return groups;
    };
    const colC = cluster(rs.map((r) => r.left), 3);
    const rowC = cluster(rs.map((r) => r.top), 3);
    const colWidths = colC.map((g) => Math.round((Math.max(...g.vals) - Math.min(...g.vals) + rs.find((r) => Math.abs(r.left - g.mean) <= 3)?.width || 0) * 10) / 10);
    // simpler & robust: derive widths from cell rect widths mapped to column clusters
    const cols = cluster(rs.map((r) => r.left), 3).map((g) => { const list = rs.filter((r) => Math.abs(r.left - g.mean) <= 3); return +(list.reduce((a, r) => a + r.width, 0) / Math.max(1, list.length)).toFixed(1); });
    const rows = cluster(rs.map((r) => r.top), 3).map((g) => { const list = rs.filter((r) => Math.abs(r.top - g.mean) <= 3); return +(list.reduce((a, r) => a + r.height, 0) / Math.max(1, list.length)).toFixed(1); });
    const headers = [...document.querySelectorAll('.cal-weekdays span')].map((s) => norm(s.textContent).toLowerCase());
    // Toolbar order/labels (Original): Zurück, Heute, Weiter, Monat, Woche, Tag, ICS importieren, Erinnerungen erlauben, + Neuer Termin
    const tbBtns = [...document.querySelectorAll('.cal-toolbar button')];
    const tbItems = tbBtns.map((b) => ({ id: b.id, text: norm(b.textContent), aria: norm(b.getAttribute('aria-label')), mode: b.getAttribute('data-cal-mode') }));
    const labelOf = (it) => it.text || it.aria;
    const expectedTb = ['Zurück', 'Heute', 'Weiter', 'Monat', 'Woche', 'Tag', 'ICS importieren', 'Erinnerungen erlauben', '+ Neuer Termin'];
    const tbOrderOk = tbItems.length === 9 && tbItems.every((it, i) => labelOf(it) === expectedTb[i]);
    const tbTops = tbItems.map((it, i) => +tbBtns[i].getBoundingClientRect().top.toFixed(0));
    const oneRow = Math.max(...tbTops) - Math.min(...tbTops) <= 16;
    out.calendar = {
      toolbarOrder: { ok: tbOrderOk && (innerWidth < 1024 || oneRow), detail: `dom=${tbItems.map(labelOf).join('|')} rowSpread=${Math.max(...tbTops) - Math.min(...tbTops)}`, items: tbItems.map(labelOf) },
      monthVisible,
      cells: cells.length,
      cols: colC.length,
      rows: rowC.length,
      colWidths: cols,
      rowHeights: rows,
      colSpread: cols.length ? +(Math.max(...cols) - Math.min(...cols)).toFixed(1) : null,
      rowSpread: rows.length ? +(Math.max(...rows) - Math.min(...rows)).toFixed(1) : null,
      headers,
      todayCell: (document.querySelector('#cal-month-grid .cal-cell[aria-current="date"]') || {}).getAttribute?.('data-cal-day') || null,
    };
  }
  out.geometry = geo;

  /* ---- contrast (WCAG AA, solid backgrounds; gradient/url/backdrop => uncertain) ---- */
  const contrastOut = { nodesChecked: 0, placeholderChecked: 0, violations: [], violationCount: 0, uncertainCount: 0, uncertainSamples: [], minRatio: null, lowPairs: [] };
  const opacityCache = new Map();
  function opacityProduct(el) {
    if (opacityCache.has(el)) return opacityCache.get(el);
    let prod = 1, p = el;
    while (p && p.nodeType === 1) { const o = parseFloat(getComputedStyle(p).opacity); if (!Number.isNaN(o)) prod *= o; p = p.parentElement; }
    opacityCache.set(el, prod);
    return prod;
  }
  function effectiveBg(el) {
    const chain = [];
    let p = el;
    while (p && p.nodeType === 1) { chain.push(p); p = p.parentElement; }
    chain.reverse();
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    let bgImageUncertain = false, backdrop = false;
    for (const node of chain) {
      const cs = getComputedStyle(node);
      const c = parseColor(cs.backgroundColor);
      if (c.a > 0) bg = composite(bg, c);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') bgImageUncertain = true;
      if (cs.backdropFilter && cs.backdropFilter !== 'none') backdrop = true;
    }
    return { bg, bgImageUncertain, backdrop };
  }
  const pairMap = new Map();
  const violMap = new Map();
  function evaluateNode({ el, text, colorStr, fontSize, fontWeight, selectorSuffix }) {
    const color = parseColor(colorStr);
    const effAlpha = color.a * opacityProduct(el);
    if (effAlpha < 0.02) return;
    const eff = effectiveBg(el);
    const large = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const threshold = large ? 3 : 4.5;
    contrastOut.nodesChecked++;
    const blend = composite(eff.bg, { r: color.r, g: color.g, b: color.b, a: effAlpha });
    const ratio = contrast(blend, eff.bg);
    const fgHex = hexOf(blend), bgHex = hexOf(eff.bg);
    contrastOut.minRatio = contrastOut.minRatio === null ? +ratio.toFixed(2) : Math.min(contrastOut.minRatio, +ratio.toFixed(2));
    const key = `${fgHex}|${bgHex}|${threshold}`;
    if (!pairMap.has(key)) pairMap.set(key, { fg: fgHex, bg: bgHex, ratio: +ratio.toFixed(2), threshold, count: 0, sample: selectorFor(el) + (selectorSuffix || ''), text: text.slice(0, 34) });
    pairMap.get(key).count++;
    if (eff.bgImageUncertain || eff.backdrop) {
      contrastOut.uncertainCount++;
      if (contrastOut.uncertainSamples.length < 12) contrastOut.uncertainSamples.push({ selector: selectorFor(el) + (selectorSuffix || ''), fg: fgHex, bg: bgHex, ratio: +ratio.toFixed(2), reason: eff.bgImageUncertain ? 'background-image' : 'backdrop-filter', text: text.slice(0, 40) });
      return;
    }
    if (ratio + 0.005 < threshold) {
      const vkey = `${fgHex}|${bgHex}|${fontSize.toFixed(1)}|${fontWeight}|${threshold}`;
      if (!violMap.has(vkey)) violMap.set(vkey, { fg: fgHex, bg: bgHex, ratio: +ratio.toFixed(2), threshold, selected: true, fontSize: +fontSize.toFixed(1), fontWeight, selector: selectorFor(el) + (selectorSuffix || ''), text: text.slice(0, 48), count: 0 });
      violMap.get(vkey).count++;
    }
  }
  const hasOpenOverlay = () => out.basic.overlays.open.length > 0;
  function hiddenByA11y(el) { return !!el.closest('[aria-hidden="true"]') || !!el.closest('[inert]'); }
  function isDecorativeHidden(el) {
    const h = el.closest('[aria-hidden="true"]');
    if (!h) return false;
    const idcls = `${h.id || ''} ${typeof h.className === 'string' ? h.className : ''}`;
    if (/watermark|brand|sprite|decor|ornament|logo|glyph/i.test(idcls)) return true;
    if (h.tagName.toLowerCase() === 'svg') return true;
    return false;
  }
  if (document.body) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest('script,style,noscript,template,head,svg,title')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el || !isVisible(el)) continue;
      if (hiddenByA11y(el) && (isDecorativeHidden(el) || hasOpenOverlay())) continue;
      if (el.closest('button[disabled], [aria-disabled="true"], input:disabled, select:disabled, textarea:disabled')) continue;
      const cs = getComputedStyle(el);
      const fontSize = parseFloat(cs.fontSize) || 0;
      if (fontSize < 1) continue;
      const fwRaw = cs.fontWeight;
      const fontWeight = fwRaw === 'bold' || fwRaw === 'bolder' ? 700 : (parseInt(fwRaw, 10) || 400);
      let colorStr = cs.color;
      if (cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color) {
        const wc = parseColor(cs.webkitTextFillColor), cc = parseColor(cs.color);
        if (wc.a > 0.02 && !(wc.r === 0 && wc.g === 0 && wc.b === 0 && cc.r !== 0 && cc.g !== 0)) colorStr = cs.webkitTextFillColor;
      }
      evaluateNode({ el, text: (node.nodeValue || '').trim(), colorStr, fontSize, fontWeight, selectorSuffix: '' });
    }
    for (const el of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
      if (!isVisible(el) || el.disabled) continue;
      let ps;
      try { ps = getComputedStyle(el, '::placeholder'); } catch (e) { continue; }
      const cs = getComputedStyle(el);
      const fontSize = parseFloat(ps.fontSize) || parseFloat(cs.fontSize) || 14;
      const fwRaw = ps.fontWeight || cs.fontWeight;
      const fontWeight = fwRaw === 'bold' ? 700 : (parseInt(fwRaw, 10) || 400);
      contrastOut.placeholderChecked++;
      evaluateNode({ el, text: 'placeholder:' + (el.getAttribute('placeholder') || ''), colorStr: ps.color, fontSize, fontWeight, selectorSuffix: '::placeholder' });
    }
  }
  contrastOut.violations = [...violMap.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 40);
  contrastOut.violationCount = [...violMap.values()].reduce((s, v) => s + v.count, 0);
  contrastOut.lowPairs = [...pairMap.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 14);
  out.contrast = contrastOut;

  /* ---- layout probe: offscreen / clipped / overlaps / touch ---- */
  const INTERACTIVE_SEL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], [onclick], [tabindex]:not([tabindex="-1"])';
  function clippedRect(el, r) {
    let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const pc = getComputedStyle(p);
      const ox = pc.overflowX, oy = pc.overflowY;
      const cx = /(hidden|clip|auto|scroll)/.test(ox), cy = /(hidden|clip|auto|scroll)/.test(oy);
      if (cx || cy) {
        const pr = p.getBoundingClientRect();
        if (cx) { x1 = Math.max(x1, pr.left + p.clientLeft); x2 = Math.min(x2, pr.left + p.clientLeft + p.clientWidth); }
        if (cy) { y1 = Math.max(y1, pr.top + p.clientTop); y2 = Math.min(y2, pr.top + p.clientTop + p.clientHeight); }
      }
      p = p.parentElement;
    }
    return { left: x1, top: y1, right: x2, bottom: y2, width: Math.max(0, x2 - x1), height: Math.max(0, y2 - y1), visible: x2 - x1 > 1 && y2 - y1 > 1 };
  }
  const touch = { checked: 0, violations: [] };
  const touchMin = 43.5;
  if (opts.checkTouch) {
    const seen = new Set();
    const checkTouchEl = (el) => {
      if (seen.has(el)) return;
      const original = el;
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        const cands = [el];
        const cl = el.closest('label'); if (cl) cands.push(cl);
        if (el.id) { const fl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (fl) cands.push(fl); }
        let best = null;
        for (const c of cands) {
          if (!styleVisible(c) || c.closest('[inert]') || c.closest('[aria-hidden="true"]') || getComputedStyle(c).pointerEvents === 'none') continue;
          const rr = c.getBoundingClientRect();
          if (rr.right <= 0 || rr.left >= innerWidth || rr.bottom <= 0 || rr.top >= innerHeight) continue;
          const ok = rr.width >= touchMin && rr.height >= touchMin;
          if (!best || (ok && !best.ok)) best = { el: c, ok };
        }
        if (best) { seen.add(original); seen.add(best.el); if (best.ok) return; el = best.el; }
      }
      seen.add(el);
      if (!isVisible(el) || hiddenByA11y(el)) return;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      const cs = getComputedStyle(el);
      if (cs.pointerEvents === 'none') return;
      const r = el.getBoundingClientRect();
      if (r.right <= 0 || r.left >= innerWidth) return;
      if (el.tagName === 'A' && cs.display.startsWith('inline')) {
        const pad = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].map((k) => parseFloat(cs[k]) || 0).reduce((a, b) => a + b, 0);
        const bg = parseColor(cs.backgroundColor);
        const parentText = ((el.parentElement && el.parentElement.innerText) || '').trim().length;
        const ownText = (el.innerText || '').trim().length;
        if (pad <= 2 && bg.a < 0.05 && parentText > ownText + 10) return;
      }
      touch.checked++;
      if (r.width < touchMin || r.height < touchMin) {
        if (touch.violations.length < 80) touch.violations.push({ selector: selectorFor(el), w: +r.width.toFixed(1), h: +r.height.toFixed(1), text: String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.value || '').trim().slice(0, 40) });
      }
    };
    for (const el of document.querySelectorAll(INTERACTIVE_SEL)) checkTouchEl(el);
  }
  out.touch = touch;

  const offscreen = [], clippedText = [], overlapsMap = new Map(), brokenImages = [], overflowers = [];
  const controls = [];
  if (document.body) {
    const overlayEls = [];
    const ovCand = [...document.querySelectorAll('#settings-modal, #day-sheet, #event-dialog, #task-dialog, #lightbox, #quick-search, #mobile-nav-grid, #session-sidebar')].filter((el) => {
      if (!styleVisible(el)) return false;
      if (el.id === 'session-sidebar' && !document.body.classList.contains('drawer-open')) return false;
      return true;
    });
    for (const el of ovCand) overlayEls.push(el);
    for (const el of document.querySelectorAll('body *')) {
      if (!isVisible(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const isInteractive = el.matches(INTERACTIVE_SEL);
      const hasDirectText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      const isMedia = el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'CANVAS';
      const vr = clippedRect(el, r);
      const intentionalOffcanvas = (cs.position === 'absolute' || cs.position === 'fixed') && (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight);
      if ((isInteractive || hasDirectText || isMedia) && vr.visible && (vr.right > innerWidth + 2 || vr.left < -2) && !intentionalOffcanvas) {
        if (offscreen.length < 25) offscreen.push({ selector: selectorFor(el), left: +vr.left.toFixed(1), right: +vr.right.toFixed(1), interactive: isInteractive, text: (el.innerText || '').trim().slice(0, 40) });
      }
      if (isInteractive && !hiddenByA11y(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true') {
        if (!(el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio'))) {
          if (cs.pointerEvents !== 'none' && r.width >= 4 && r.height >= 4 && vr.visible && vr.right > 0 && vr.left < innerWidth) {
            let occludedByOverlay = false;
            const cx = (vr.left + vr.right) / 2, cy = (vr.top + vr.bottom) / 2;
            if (cx >= 0 && cx <= innerWidth && cy >= 0 && cy <= innerHeight && document.elementFromPoint) {
              const hit = document.elementFromPoint(cx, cy);
              if (hit && !el.contains(hit) && !hit.contains(el)) {
                const labOk = (hit.tagName === 'LABEL' && hit.control === el) || (el.labels && [...el.labels].some((l) => l === hit || l.contains(hit)));
                if (!labOk && overlayEls.some((ov) => !ov.contains(el) && ov.contains(hit))) occludedByOverlay = true;
              }
            }
            if (!occludedByOverlay) controls.push({ el, r: vr, selector: selectorFor(el) });
          }
        }
      }
      if (hasDirectText) {
        const overX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
        const overY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
        const lineClamped = (cs.webkitLineClamp && cs.webkitLineClamp !== 'none') || (cs.lineClamp && cs.lineClamp !== 'none');
        if (cs.textOverflow === 'ellipsis' && overX) { /* intentional ellipsis */ }
        else if (lineClamped && overY) { /* intentional clamp */ }
        else {
          const clipX = overX && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 2;
          const clipY = overY && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 2;
          if ((clipX || clipY) && clippedText.length < 25) clippedText.push({ selector: selectorFor(el), cw: el.clientWidth, sw: el.scrollWidth, ch: el.clientHeight, sh: el.scrollHeight, clipX, clipY, text: (el.innerText || '').trim().slice(0, 40) });
        }
      }
      if (el !== document.body && el !== document.documentElement && r.width >= 40 && r.height >= 20) {
        if ((cs.overflowX === 'visible' || cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 4) {
          const isInteractiveOrText = isInteractive || hasDirectText || el.querySelector('button,a[href],input,textarea,select,h1,h2,h3,p');
          if (isInteractiveOrText && overflowers.length < 20 && !(el.closest('.sidebar-sessions, #session-list, #qs-list, .settings-nav'))) {
            overflowers.push({ selector: selectorFor(el), sw: el.scrollWidth, cw: el.clientWidth, overflowX: cs.overflowX, text: (el.innerText || '').trim().slice(0, 40) });
          }
        }
      }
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
          if (!overlapsMap.has(key)) overlapsMap.set(key, { a: a.selector, b: b.selector, overlapPct: Math.round((inter / minArea) * 100), w: +w.toFixed(1), h: +h.toFixed(1) });
        }
      }
    }
    for (const img of document.images) {
      if (img.getAttribute('src') && img.complete && img.naturalWidth === 0) brokenImages.push({ src: img.getAttribute('src').slice(0, 60) });
    }
  }
  out.layout = {
    offscreenCount: offscreen.length, offscreen: offscreen.slice(0, 12),
    overlapCount: overlapsMap.size, overlaps: [...overlapsMap.values()].slice(0, 12),
    clippedCount: clippedText.length, clippedText,
    overflowers: overflowers.slice(0, 12),
    brokenImages,
  };

  /* ---- Mosaik guards ---- */
  const PROTECTED = '#rail, #session-sidebar, #topbar, #composer-area, #cal-month-grid, .cal-toolbar, #mobile-nav-grid';
  let guardedMix = [];
  for (const root of document.querySelectorAll(PROTECTED)) {
    for (const el of root.querySelectorAll('[class*="mix-"]')) {
      const cls = typeof el.className === 'string' ? el.className : '';
      if (/\bmix-/.test(cls)) guardedMix.push({ root: root.id || root.className, el: selectorFor(el) });
    }
  }
  const visibleMix = (sel) => [...document.querySelectorAll(sel)].filter((el) => styleVisible(el) && !el.closest('[hidden]')).length;
  out.mosaik = {
    guardedMix: guardedMix.slice(0, 8),
    widgets: visibleMix('.mix-projects-widgets .mix-widget'),
    projectCards: visibleMix('.mix-bento-cards .project-card'),
    kpis: visibleMix('#stats-bento .mix-kpi'),
    bentoTasks: visibleMix('#task-list.mix-bento-tasks > li'),
    dsRows: visibleMix('#daysheet-list .ds-row'),
  };
  return out;
}

/* ------------------------------------------------------------------ contract parsing & parity helpers (aligned to evidence/qa/atelier-v2/qa.mjs) */
const REGION_CANON = [
  ['rail', /rail|schiene/i], ['sidebar', /sidebar|seitenleiste|bibliothek|library/i],
  ['chatTopbar', /chat.?top|topbar|top.?bar|kopfzeile|header/i], ['composer', /composer|eingabe|input|verfassen/i],
  ['chatActions', /chat.?aktion|chat.?action|message.?action|antwort.?aktion|nachricht.*aktion/i],
  ['calendarToolbar', /calendar.?toolbar|kalender.?toolbar|calendar.?head|calendar.?bar|toolbar/i],
  ['daySheet', /day.?sheet|day.?events|tages.?sheet|tagesübersicht|day-sheet/i],
  ['eventDialog', /event.?dialog|termin.?dialog|event.?modal|event.?sheet/i],
  ['scheduledCards', /scheduled|geplant/i], ['settings', /settings|einstellung/i], ['login', /login|anmeld|sign.?in/i],
  ['navGrid', /nav.?grid|navigation.?grid|mobile.?nav|nav-grid/i], ['explorer', /explorer|datei|file/i],
];
function canonRegion(name) { for (const [k, re] of REGION_CANON) if (re.test(String(name || ''))) return k; return null; }
function extractLabels(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const it of arr) {
    let label = null, order = null;
    if (typeof it === 'string' || typeof it === 'number') label = String(it);
    else if (it && typeof it === 'object') {
      label = it.label ?? it.text ?? it.title ?? it.name ?? it.ariaLabel ?? it.aria_label ?? it.caption ?? it.value ?? (typeof it.content === 'string' ? it.content : null);
      if (label && typeof label === 'object') label = label.label ?? label.text ?? label.de ?? label.en ?? JSON.stringify(label);
      const o = it.order ?? it.position ?? it.index ?? it.pos;
      if (typeof o === 'number') order = o;
    }
    if (label != null && String(label).trim()) out.push({ label: norm(String(label)), order });
  }
  if (out.every((x) => x.order != null)) out.sort((a, b) => a.order - b.order);
  return out.map((x) => x.label);
}
function contractRegions(json) {
  const bl = json && json.buttonLabels;
  if (bl && typeof bl === 'object' && !Array.isArray(bl)) {
    const blOut = [];
    for (const [k, v] of Object.entries(bl)) {
      if (!Array.isArray(v) || !v.length) continue;
      const labels = extractLabels(v);
      if (labels.length) blOut.push({ regionRaw: String(k), region: canonRegion(k), labels, path: `buttonLabels/${k}` });
    }
    if (blOut.length) return blOut;
  }
  const found = [];
  const seen = new Set();
  (function visit(obj, parentKey, depth) {
    if (!obj || typeof obj !== 'object' || depth > 8 || seen.has(obj)) return;
    seen.add(obj);
    if (Array.isArray(obj)) { for (const it of obj) visit(it, parentKey, depth + 1); return; }
    const keys = Object.keys(obj);
    const labelKeys = ['buttons', 'controls', 'items', 'labels', 'entries', 'actions', 'elements', 'buttonLabels', 'controlLabels', 'controlsOrder', 'order'];
    for (const lk of keys) {
      if (labelKeys.includes(lk) && Array.isArray(obj[lk])) {
        const labels = extractLabels(obj[lk]);
        if (labels.length) {
          const name = obj.id || obj.name || obj.region || obj.area || obj.key || obj.screen || obj.view || parentKey;
          found.push({ regionRaw: String(name || ''), region: canonRegion(name), labels, path: `${parentKey}/${lk}` });
        }
      }
    }
    for (const k of keys) { const v = obj[k]; if (v && typeof v === 'object') visit(v, k, depth + 1); }
  })(json, 'root', 0);
  const uniq = [], keyset = new Set();
  for (const f of found) {
    const key = `${f.region || f.regionRaw}|${f.labels.join('§')}`;
    if (keyset.has(key)) continue;
    keyset.add(key);
    uniq.push(f);
  }
  return uniq;
}
const LABEL_ALIAS_SRC = {
  'Kebab (…)': /weitere aktionen|kebab|…\s*f(ü|ue)r|aufgabenaktionen|task menu/i,
  'Oeffnen →': /(ö|oe)ffnen\s*→/i,
  '×': /(^|\s)×(\s|$)|close settings/i,
  'SHOW': /^show$|anzeigen/i,
  '← Login': /zur(ü|ue)ck zum login|login/i,
};
const LABEL_ALIASES = Object.fromEntries(Object.entries(LABEL_ALIAS_SRC).map(([k, v]) => [foldLabel(k), v]));
const ORDER_FLEX = new Set(['senden', '+ neues projekt', 'neues projekt', 'oeffnen →', 'öffnen →']);
const MARKER_ALIASES = {
  '+ (pro Tag)': 'calAdds', 'Event-Chip': 'calChips', 'Event-Block': 'calEvs', 'Wochenkopf': 'wkHead',
  'Kebab (…)': 'taskKebabs', 'Meta naechster/letzter Lauf': 'taskMeta', 'Skill-Toggle': 'skillToggles', 'Theme-Auswahl': 'themeCards',
};
const MARKER_ALIASES_FOLDED = Object.fromEntries(Object.entries(MARKER_ALIASES).map(([k, v]) => [foldLabel(k), v]));
const CONTRACT_SCREEN_URL = {
  'explorer-file-open': { url: '?view=explorer&file=README.md', vp: '1440x900', screen: 'explorer-file-open' },
  'calendar-day-sheet': { url: '?view=calendar&overlay=day-sheet&date=2026-12-21', vp: '1440x900', screen: 'calendar-day-sheet' },
  'calendar-event-dialog': { url: '?view=calendar&overlay=event-dialog&date=2026-12-21', vp: '1440x900', screen: 'calendar-event-dialog' },
  'scheduled': { url: '?view=scheduled', vp: '1440x900', screen: 'scheduled' },
  'settings-models': { url: '?view=chat&overlay=settings&tab=models', vp: '1440x900', screen: 'settings-models' },
  'settings-themes': { url: '?view=chat&overlay=settings&tab=themes', vp: '1440x900', screen: 'settings-themes' },
  'login': { url: '?view=login', vp: '1440x900', screen: 'login' },
  'mobile-nav-grid': { url: '?view=chat&overlay=nav', vp: '390x844', screen: 'mobile-nav-grid' },
  'sidebar-drawer': { url: '?view=chat&overlay=drawer', vp: '390x844', screen: 'sidebar-drawer' },
};
function collectLabelsFn() {
  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  function visible(el) {
    let op = 1, p = el;
    while (p && p.nodeType === 1) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false;
      const o = parseFloat(c.opacity); if (!Number.isNaN(o)) op *= o;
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
  const INTER = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="radio"], [tabindex]:not([tabindex="-1"])';
  const controls = [], textLabels = [];
  const seenText = new Set();
  let order = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const x = +r.left.toFixed(1), y = +r.top.toFixed(1);
    if (el.matches(INTER)) {
      const l = labelOf(el);
      if (l) controls.push({ label: l.slice(0, 200), idx: order++, x, y });
      continue;
    }
    const direct = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    let l = direct;
    if (!l && !el.children.length) l = norm(el.innerText || el.textContent || '');
    if (!l && !el.children.length) l = norm(el.getAttribute('aria-label') || el.getAttribute('title') || '');
    if (l && l.length <= 200) {
      const key = `${l}|${x}|${y}`;
      if (!seenText.has(key)) { seenText.add(key); textLabels.push({ label: l, idx: order++, x, y }); }
    }
  }
  const q = (s) => document.querySelectorAll(s).length;
  const filePane = document.getElementById('file-pane');
  const fileVisible = !!(filePane && !filePane.hidden && filePane.getBoundingClientRect().width > 100);
  return {
    controls: controls.slice(0, 800),
    textLabels: textLabels.slice(0, 800),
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
function compareLabelsToContract(expectedLabels, observed) {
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
      let orderViolated = false;
      if (match.idx != null) { orderViolated = match.idx < lastIdx; lastIdx = Math.max(lastIdx, match.idx); }
      if (match.pos) seq.push({ expected: expRaw, pos: match.pos, zone: labelZone(match.pos.x, observed) });
      matches.push({ expected: expRaw, found: match.raw, source: match.source, domIndex: match.idx ?? null, orderViolated });
    } else matches.push({ expected: expRaw, found: null, source: null, missing: true });
  }
  const orderViolations = [];
  for (let i = 1; i < seq.length; i++) {
    const a = seq[i - 1], b = seq[i];
    if (ORDER_FLEX.has(foldLabel(b.expected)) || ORDER_FLEX.has(foldLabel(a.expected))) continue;
    if (a.zone !== b.zone) continue;
    const sameRow = Math.abs(b.pos.y - a.pos.y) <= 14;
    const ok = sameRow ? (b.pos.x >= a.pos.x - 10) : (b.pos.y > a.pos.y + 4);
    if (!ok) orderViolations.push({ expected: b.expected, after: a.expected, from: a.pos, to: b.pos, zone: b.zone });
  }
  const missing = matches.filter((m) => m.missing).map((m) => m.expected);
  return { matches, missing, orderOk: orderViolations.length === 0, orderViolations };
}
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
      const lvl = hm[1].length;
      if (/abweichung|deviation/i.test(hm[2])) { inDevSection = true; devLevel = lvl; }
      else if (inDevSection && lvl <= devLevel) inDevSection = false;
    }
    if (/abweichung|mini-abweichung|abweichend|deviation/i.test(l)) push(l);
    else if (inDevSection && /^\s*([-*]|\d+\.)\s+/.test(l)) push(l);
  }
  return out;
}
function deviationMentions(deviations, label, regionKey) {
  const exp = foldLabel(label);
  const toks = exp.split(/[^a-z0-9äöüß]+/).filter((t) => t.length >= 4);
  for (const d of deviations) {
    const f = foldLabel(d);
    if (f.includes(exp)) return d.slice(0, 180);
    const hits = toks.filter((t) => f.includes(t)).length;
    if (toks.length >= 2 && hits === toks.length) return d.slice(0, 180);
    if (toks.length === 1 && hits === 1 && f.includes(foldLabel(regionKey))) return d.slice(0, 180);
    if (toks.length === 0 && f.includes(foldLabel(regionKey))) return d.slice(0, 180);
  }
  return null;
}

/* ------------------------------------------------------------------ main */
const checks = [];
function addCheck(id, label, pass, detail, evidence) {
  const c = { id, label, status: pass === 'pending' ? 'PENDING' : (pass ? 'PASS' : 'FAIL'), detail: String(detail == null ? '' : detail) };
  if (evidence !== undefined) c.evidence = evidence;
  checks.push(c);
  return pass;
}
const t0 = Date.now();
const metrics = {};
const allFailures = [];
const consoleOut = [];

async function main() {
  const startedAt = new Date().toISOString();
  fs.mkdirSync(PNG_DIR, { recursive: true });

  /* ================= 1. STATIC ================= */
  const conceptText = fs.existsSync(CONCEPT_FILE) ? fs.readFileSync(CONCEPT_FILE, 'utf8') : '';
  const required = [
    'index.html', 'styles.css', 'mix.css', 'app.js', 'fonts.css', 'manifest.json', 'render.mjs', 'verify.mjs', 'CONCEPT.md',
    'fonts/inter-variable.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/geist-mono-400.woff2', 'fonts/geist-mono-latin-ext.woff2',
    'fonts/OFL-inter.txt', 'fonts/OFL-geist-mono.txt', 'png/desktop-chat-dark.png',
  ];
  const missingFiles = required.filter((r) => !fs.existsSync(path.join(HERE, r)));
  addCheck('files_required', 'Pflichtdateien vorhanden', missingFiles.length === 0, missingFiles.length ? `fehlend: ${missingFiles.join(', ')}` : `${required.length}/${required.length} vorhanden`);

  // external URLs in code (html/css/js/mjs)
  const codeFiles = ['index.html', 'styles.css', 'mix.css', 'fonts.css', 'app.js', 'render.mjs'];
  const externalHits = [];
  for (const f of codeFiles) {
    const abs = path.join(HERE, f);
    if (!fs.existsSync(abs)) continue;
    const txt = fs.readFileSync(abs, 'utf8');
    const lines = txt.split('\n');
    lines.forEach((line, i) => {
      const urls = [];
      for (const m of line.matchAll(/https?:\/\/[^\s"'`<>)]+/g)) urls.push(m[0]);
      if (f === 'index.html' || f.endsWith('.css')) {
        for (const m of line.matchAll(/(?:src|href)=["'](\/\/[^"']+)|url\(\s*["']?(\/\/[^"')]+)/g)) urls.push(m[1] || m[2]);
      }
      for (const u of urls) {
        if (/^https?:\/\/(?:127\.0\.0\.1|localhost|www\.w3\.org)(?:[\/:]|$)/.test(u)) continue;
        externalHits.push({ file: f, line: i + 1, hit: u.slice(0, 80) });
      }
    });
  }
  addCheck('offline_static', '0 externe URLs in HTML/CSS/JS/MJS', externalHits.length === 0, externalHits.length ? JSON.stringify(externalHits.slice(0, 6)) : 'keine externen Referenzen', { hits: externalHits });

  // secrets
  const secretHits = [];
  for (const f of codeFiles) {
    const abs = path.join(HERE, f);
    if (!fs.existsSync(abs)) continue;
    const txt = fs.readFileSync(abs, 'utf8');
    const re = /(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|api[_-]?key\s*[:=]\s*["'][^"']{8,})/gi;
    const m = txt.match(re);
    if (m) secretHits.push({ file: f, hits: m.slice(0, 3) });
  }
  addCheck('secrets', 'Keine Secret-Muster in Quellen', secretHits.length === 0, secretHits.length ? JSON.stringify(secretHits) : '0 Treffer');
  metrics.secrets = secretHits.length;

  // fonts local
  const fontsCss = fs.existsSync(path.join(HERE, 'fonts.css')) ? fs.readFileSync(path.join(HERE, 'fonts.css'), 'utf8') : '';
  const fontUrls = [...fontsCss.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]);
  const remoteFonts = fontUrls.filter((u) => /^(https?:)?\/\//.test(u));
  const missingFonts = fontUrls.filter((u) => !/^data:/.test(u) && !fs.existsSync(path.join(HERE, u)));
  const woff2 = fs.readdirSync(path.join(HERE, 'fonts')).filter((f) => f.endsWith('.woff2'));
  addCheck('fonts_local', 'Lokale Schriften (keine Remote-Fonts, alle Dateien vorhanden)', remoteFonts.length === 0 && missingFonts.length === 0 && woff2.length === 4, `woff2=${woff2.length}, urls=${fontUrls.length}, remote=${remoteFonts.length}, fehlend=${missingFonts.length}`);

  // html integrity
  const html = fs.existsSync(path.join(HERE, 'index.html')) ? fs.readFileSync(path.join(HERE, 'index.html'), 'utf8') : '';
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  const definedIcons = new Set([...html.matchAll(/<symbol[^>]*\sid="(i-[^"]+)"/g)].map((m) => m[1]));
  const usedIcons = [...new Set([...html.matchAll(/<use[^>]*href="#(i-[^"]+)"/g)].map((m) => m[1]))];
  const missingIcons = usedIcons.filter((i) => !definedIcons.has(i));
  const mixLinkedAfter = html.indexOf('href="mix.css"') > html.indexOf('href="styles.css"') && html.indexOf('href="mix.css"') > 0;
  const scriptExternal = /<script[^>]+src=["'](https?:)?\/\//i.test(html) || /<link[^>]+href=["'](https?:)?\/\//i.test(html);
  addCheck('html_integrity', 'HTML integrität (keine doppelten IDs, Icons definiert, mix.css nach styles.css, keine Remote-Assets)',
    dupIds.length === 0 && missingIcons.length === 0 && mixLinkedAfter && !scriptExternal,
    `dupIds=${dupIds.length}${dupIds.length ? ' [' + dupIds.join(',') + ']' : ''}, missingIcons=${missingIcons.length}, mixAfterStyles=${mixLinkedAfter}, remoteAssets=${scriptExternal}`,
    { dupIds, missingIcons });

  // manifest + PNGs
  let manifest = null;
  try { manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8')); } catch (e) { manifest = null; }
  const manifestErrors = [];
  if (!manifest) manifestErrors.push('manifest.json nicht lesbar');
  else {
    if (manifest.slug !== SLUG) manifestErrors.push(`slug=${manifest.slug}`);
    if (!Array.isArray(manifest.screens) || manifest.screens.length < 11) manifestErrors.push('screens < 11');
    if (!manifest.mosaikInfluence || manifest.mosaikInfluence.additiveOnly !== true) manifestErrors.push('mosaikInfluence.additiveOnly fehlt');
    if (!Array.isArray(manifest.mosaikInfluence?.where) || manifest.mosaikInfluence.where.length < 4) manifestErrors.push('mosaikInfluence.where < 4');
  }
  const shots = Array.isArray(manifest?.screenshots) ? manifest.screenshots : [];
  const pngAnalysis = [];
  const pngErrors = [];
  const seenFiles = new Set();
  for (const s of shots) {
    if (!s.file || seenFiles.has(s.file)) { pngErrors.push(`doppelte/fehlende Datei: ${s.file}`); continue; }
    seenFiles.add(s.file);
    const abs = path.join(HERE, s.file);
    if (!fs.existsSync(abs)) { pngErrors.push(`fehlt: ${s.file}`); continue; }
    const a = await analyzePng(abs);
    pngAnalysis.push({ file: s.file, width: a.width, height: a.height, bytes: a.bytes, stddev: a.stddevLum, colors: a.uniqueColors, dominant: a.dominantShare, blank: a.blank, error: a.error });
    if (a.error) { pngErrors.push(`${s.file}: ${a.error}`); continue; }
    const fileBytes = fs.statSync(abs).size;
    const fileSha = sha256File(abs);
    if (s.bytes !== fileBytes) pngErrors.push(`${s.file}: bytes ${s.bytes}≠${fileBytes}`);
    if (s.sha256 && s.sha256 !== fileSha) pngErrors.push(`${s.file}: sha256 mismatch`);
    if (s.width !== a.width || s.height !== a.height) pngErrors.push(`${s.file}: dims ${s.width}x${s.height}≠${a.width}x${a.height}`);
    const isDesktop = s.viewportPx === '1440x900' || a.width === 1440;
    const isMobile = s.viewportPx === '390x844' || a.width === 390;
    if (!(isDesktop && a.width === 1440 && a.height === 900) && !(isMobile && a.width === 390 && a.height === 844)) pngErrors.push(`${s.file}: unerwartete Dimension ${a.width}x${a.height}`);
    if (!['dark', 'light'].includes(s.theme)) pngErrors.push(`${s.file}: Theme ${s.theme}`);
    if (a.blank) pngErrors.push(`${s.file}: blank (${a.stddevLum}/${a.uniqueColors}/${a.dominantShare})`);
    if (fileBytes < 10000) pngErrors.push(`${s.file}: zu klein (${fileBytes} B)`);
  }
  const diskPngs = fs.existsSync(PNG_DIR) ? fs.readdirSync(PNG_DIR).filter((f) => f.endsWith('.png')) : [];
  const extraPngs = diskPngs.filter((f) => !seenFiles.has('png/' + f));
  const mosaikShots = shots.filter((s) => s.mosaik === true || s.mosaikInfluence === true).length;
  const hasDesktopChatDark = shots.some((s) => s.file === 'png/desktop-chat-dark.png' || s.file === 'desktop-chat-dark.png');
  const themesSet = new Set(shots.map((s) => s.theme));
  const vpSet = new Set(shots.map((s) => s.viewportPx));
  const screensWithShots = new Set(shots.map((s) => s.screen));
  const mosaikScreens = ['projects', 'stats', 'scheduled', 'calendar'];
  const mosaikScreenShots = mosaikScreens.filter((sc) => screensWithShots.has(sc)).length;
  if (mosaikShots < 2) pngErrors.push(`Mosaik-Showcase-Shots=${mosaikShots} < 2`);
  if (!hasDesktopChatDark) pngErrors.push('desktop-chat-dark.png fehlt');
  if (!themesSet.has('dark') || !themesSet.has('light')) pngErrors.push('dark/light fehlt');
  if (!vpSet.has('1440x900') || !vpSet.has('390x844')) pngErrors.push('viewport 1440x900/390x844 fehlt');
  if (mosaikScreenShots < 4) pngErrors.push('nicht alle Mosaik-Screenshots vorhanden');
  if (extraPngs.length) pngErrors.push(`zusätzliche PNGs: ${extraPngs.join(', ')}`);
  if (shotCountMismatch(manifest, shots)) pngErrors.push('manifest.screenshots != PNG-Anzahl');
  const pngPass = manifestErrors.length === 0 && pngErrors.length === 0 && shots.length >= 30;
  addCheck('manifest_pngs', 'manifest.json + PNGs (Bytes/SHA-256/Dimensionen, nicht leer, Mosaik-Showcase, Themes/Viewports)', pngPass,
    `shots=${shots.length}, diskPngs=${diskPngs.length}, mosaikShots=${mosaikShots}, mosaikScreens=${mosaikScreenShots}/4, themes=${[...themesSet].join('/')}, viewports=${[...vpSet].join('+')}, errors=${manifestErrors.length + pngErrors.length}${(manifestErrors.concat(pngErrors)).length ? ' :: ' + manifestErrors.concat(pngErrors).slice(0, 8).join(' | ') : ''}`,
    { manifestErrors, pngErrors, count: shots.length });
  metrics.pngCount = shots.length;
  metrics.mosaikShowcaseShots = mosaikShots;

  // CONCEPT.md structure
  const headings = conceptText.split('\n').filter((l) => /^#{1,3}\s/.test(l)).map((l) => l.trim());
  const hasOriginal = /Was bleibt Original/i.test(conceptText);
  const hasAtelier = /Was kommt von Atelier v2/i.test(conceptText);
  const hasMosaik = /Was kommt von Mosaik/i.test(conceptText);
  const noMoveStatement = /(nicht|keine)[^\n]{0,80}(verschoben|ersetzt|entfernt|umgeordnet)|unverändert[^\n]{0,80}(Position|Reihenfolge|Beschriftung)/i.test(conceptText);
  const additiveStatement = /additiv/i.test(conceptText) && /(nicht|keine)[^\n]{0,120}(Rail|Sidebar|Topbar|Composer|Kalenderraster)/i.test(conceptText);
  const deviationsDoc = findDocumentedDeviations(conceptText);
  const conceptPass = conceptText.length > 500 && hasOriginal && hasAtelier && hasMosaik && noMoveStatement && additiveStatement && deviationsDoc.length >= 1 && /verify\.mjs/.test(conceptText);
  addCheck('concept_md', 'CONCEPT.md (Sektionen Original/Atelier v2/Mosaik, Unverändert-Aussage, additiv, Abweichungen, verify-Verweis)', conceptPass,
    `bytes=${conceptText.length}, headings=${headings.length}, original=${hasOriginal}, atelier=${hasAtelier}, mosaik=${hasMosaik}, noMove=${noMoveStatement}, additive=${additiveStatement}, deviations=${deviationsDoc.length}`);
  metrics.conceptBytes = conceptText.length;
  metrics.documentedDeviations = deviationsDoc.length;

  /* ================= 2. BROWSER RUNTIME ================= */
  const serverInfo = await startServer(HERE);
  const base = serverInfo.base;
  const browser = await chromium.launch({
    executablePath: findChrome(), headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--disable-lcd-text'],
  });
  metrics.browser = 'chromium headless';
  let totalExternal = 0, totalConsole = 0, totalPageErrors = 0, totalFailedLocal = 0, totalLoads = 0, loadsFailed = 0;
  let themeMismatches = 0, viewMismatches = 0, overlayMismatches = 0;
  const allViewMismatch = [];
  let overflowLoads = 0, maxOverflowPx = 0, offscreenTotal = 0, clippedTotal = 0, overlapTotal = 0, brokenImgTotal = 0;
  let contrastViolations = 0, contrastUncertain = 0, contrastMin = null, contrastNodes = 0, placeholderChecked = 0;
  let touchChecked = 0, touchViolations = 0, guardedMixTotal = 0;
  const loadResults = [];
  const guardedMixSamples = [];
  const allContrastViolations = [];
  const allTouchViolations = [];
  const allOverlapSamples = [];
  const allClipped = [];
  const allOffscreenSamples = [];
  const allOverflowers = [];

  const qs = (o) => Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const SCREENS = [
    { id: 'chat', url: '?' + qs({ view: 'chat' }), section: 'chat' },
    { id: 'chat-empty', url: '?' + qs({ view: 'empty' }), section: 'chat' },
    { id: 'explorer', url: '?' + qs({ view: 'explorer', file: 'README.md' }), section: 'chat' },
    { id: 'calendar-month', url: '?' + qs({ view: 'calendar' }), section: 'calendar', calendar: true },
    { id: 'scheduled', url: '?' + qs({ view: 'scheduled' }), section: 'scheduled' },
    { id: 'projects', url: '?' + qs({ view: 'projects' }), section: 'projects' },
    { id: 'skills', url: '?' + qs({ view: 'skills' }), section: 'skills' },
    { id: 'newsletter', url: '?' + qs({ view: 'newsletter' }), section: 'newsletters' },
    { id: 'stats', url: '?' + qs({ view: 'stats' }), section: 'stats' },
    { id: 'login', url: '?' + qs({ view: 'login' }), auth: 'login' },
    { id: 'recover', url: '?' + qs({ view: 'recover' }), auth: 'recover' },
    { id: 'settings-models', url: '?' + qs({ view: 'chat', overlay: 'settings', tab: 'models' }), section: 'chat', overlay: '#settings-modal' },
    { id: 'settings-themes', url: '?' + qs({ view: 'chat', overlay: 'settings', tab: 'themes' }), section: 'chat', overlay: '#settings-modal' },
    { id: 'day-sheet', url: '?' + qs({ view: 'calendar', date: '2026-12-21', overlay: 'day-sheet' }), section: 'calendar', overlay: '#day-sheet' },
    { id: 'event-dialog', url: '?' + qs({ view: 'calendar', date: '2026-12-21', overlay: 'event-dialog' }), section: 'calendar', overlay: '#event-dialog' },
    { id: 'lightbox', url: '?' + qs({ view: 'chat', overlay: 'lightbox' }), section: 'chat', overlay: '#lightbox' },
    { id: 'search', url: '?' + qs({ view: 'chat', overlay: 'search' }), section: 'chat', overlay: '#quick-search' },
    { id: 'nav', url: '?' + qs({ view: 'chat', overlay: 'nav' }), section: 'chat', overlay: '#mobile-nav-grid', mobileOnly: true },
    { id: 'drawer', url: '?' + qs({ view: 'chat', overlay: 'drawer' }), section: 'chat', overlay: 'body.drawer-open', mobileOnly: true },
  ];
  const geometryByKey = {};
  const calendarByKey = {};
  const mosaikPresence = { widgets: 0, projectCards: 0, kpis: 0, bentoTasks: 0, dsRows: 0 };
  const loadPage = async (vpKey, theme, screen, opts = {}) => {
    const vp = VIEWPORTS[vpKey];
    const acc = newAcc();
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: opts.reducedMotion || 'no-preference' });
    const page = await context.newPage();
    await routeBlockExternal(page, base, acc);
    attachTrackers(page, base, acc);
    const url = `${base}/index.html${screen.url}${opts.extraQuery || ''}${screen.url.includes('theme=') ? '' : (screen.url.includes('?') ? '&' : '?') + 'theme=' + theme}`;
    let navOk = true;
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      await settle(page, opts.settleMs ?? 160);
    } catch (e) { navOk = false; acc.pageErrors.push('goto: ' + String(e.message || e).slice(0, 160)); }
    let data = null;
    if (navOk) {
      try {
        data = await page.evaluate(collectAll, { checkTouch: vpKey === '390x844', measureCalendar: !!screen.calendar });
      } catch (e) { acc.pageErrors.push('collect: ' + String(e.message || e).slice(0, 160)); }
    }
    return { page, context, acc, data, navOk };
  };

  for (const vpKey of Object.keys(VIEWPORTS)) {
    for (const theme of THEMES) {
      for (const screen of SCREENS) {
        if (screen.mobileOnly && vpKey !== '390x844') continue;
        const { page, context, acc, data, navOk } = await loadPage(vpKey, theme, screen);
        totalLoads++;
        const id = `${vpKey}/${theme}/${screen.id}`;
        if (!navOk || !data) {
          loadsFailed++; totalConsole += acc.consoleErrors.length; totalPageErrors += acc.pageErrors.length; totalFailedLocal += acc.failedLocal.length; totalExternal += acc.external.size;
          allFailures.push({ id, stage: 'load', consoleErrors: acc.consoleErrors.slice(0, 3), pageErrors: acc.pageErrors.slice(0, 3) });
          loadResults.push({ id, failed: true });
          await context.close().catch(() => {});
          continue;
        }
        totalConsole += acc.consoleErrors.length;
        totalPageErrors += acc.pageErrors.length;
        totalFailedLocal += acc.failedLocal.length;
        totalExternal += acc.external.size;
        const b = data.basic;
        const themeOk = b.theme.rootAttr === theme && b.theme.bodyAttr === theme && b.theme.inferred === theme;
        if (!themeOk) themeMismatches++;
        let viewOk = true;
        if (screen.auth) viewOk = b.view.authVisible && b.view.bodyView === screen.auth && b.view.sections.length === 0;
        else viewOk = !b.view.authVisible && ((b.view.sections.length === 1 && b.view.sections[0] === screen.section) || (b.view.sections.length === 0 && b.view.bodyView === screen.section));
        if (!viewOk) { viewMismatches++; allViewMismatch.push({ id, sections: b.view.sections, expected: screen.section, auth: b.view.authVisible }); }
        let overlayOk = true;
        if (screen.overlay) overlayOk = b.overlays.open.includes(screen.overlay);
        else if (!screen.id.startsWith('settings-') && screen.id !== 'day-sheet' && screen.id !== 'event-dialog' && screen.id !== 'lightbox' && screen.id !== 'search' && screen.id !== 'nav' && screen.id !== 'drawer') overlayOk = b.overlays.open.length === 0;
        if (!overlayOk) overlayMismatches++;
        const ovPx = b.overflowPx;
        if (b.overflowX) overflowLoads++;
        maxOverflowPx = Math.max(maxOverflowPx, ovPx);
        offscreenTotal += data.layout.offscreenCount;
        clippedTotal += data.layout.clippedCount;
        overlapTotal += data.layout.overlapCount;
        brokenImgTotal += data.layout.brokenImages.length;
        if (data.layout.offscreen.length) allOffscreenSamples.push({ id, items: data.layout.offscreen.slice(0, 3) });
        if (data.layout.clippedText.length) allClipped.push({ id, items: data.layout.clippedText.slice(0, 3) });
        if (data.layout.overlaps.length) allOverlapSamples.push({ id, items: data.layout.overlaps.slice(0, 3) });
        if (data.layout.overflowers.length) allOverflowers.push({ id, items: data.layout.overflowers.slice(0, 2) });
        contrastViolations += data.contrast.violationCount;
        contrastUncertain += data.contrast.uncertainCount;
        contrastNodes += data.contrast.nodesChecked;
        placeholderChecked += data.contrast.placeholderChecked;
        if (data.contrast.minRatio !== null) contrastMin = contrastMin === null ? data.contrast.minRatio : Math.min(contrastMin, data.contrast.minRatio);
        if (data.contrast.violations.length) allContrastViolations.push({ id, violations: data.contrast.violations.slice(0, 5) });
        if (data.contrast.uncertainSamples.length) allContrastViolations.push({ id, uncertain: data.contrast.uncertainSamples.slice(0, 3) });
        if (vpKey === '390x844') {
          touchChecked += data.touch.checked;
          touchViolations += data.touch.violations.length;
          if (data.touch.violations.length) allTouchViolations.push({ id, violations: data.touch.violations.slice(0, 6) });
        }
        if (data.mosaik.guardedMix.length) { guardedMixTotal += data.mosaik.guardedMix.length; guardedMixSamples.push({ id, items: data.mosaik.guardedMix.slice(0, 3) }); }
        for (const k of ['widgets', 'projectCards', 'kpis', 'bentoTasks', 'dsRows']) mosaikPresence[k] = Math.max(mosaikPresence[k], data.mosaik[k]);
        if (data.calendar && vpKey !== '390x844') calendarByKey[`${vpKey}/${theme}`] = data.calendar;
        if (data.calendar && vpKey === '390x844' && theme === 'dark') calendarByKey[`390x844/dark`] = data.calendar;
        const geoNeed =
          (vpKey === '1440x900' && (theme === 'dark' || ['chat', 'login', 'settings-models'].includes(screen.id))) ||
          (vpKey === '1024x768' && theme === 'dark' && ['chat', 'calendar-month', 'settings-models'].includes(screen.id)) ||
          (vpKey === '390x844' && ['chat', 'calendar-month', 'projects', 'stats', 'scheduled', 'login', 'nav', 'drawer', 'settings-models'].includes(screen.id));
        if (geoNeed) geometryByKey[`${vpKey}/${theme}/${screen.id}`] = { geo: data.geometry, overlays: data.basic.overlays, view: data.basic.view };
        if (data.calendar && vpKey === '1440x900' && theme === 'dark') geometryByKey['1440x900/dark/calendar-month'].calToolbarOrder = data.calendar.toolbarOrder;
        loadResults.push({
          id, vp: vpKey, theme, screen: screen.id,
          overflowPx: ovPx, contrast: { nodes: data.contrast.nodesChecked, violations: data.contrast.violationCount, uncertain: data.contrast.uncertainCount, minRatio: data.contrast.minRatio },
          touch: vpKey === '390x844' ? { checked: data.touch.checked, violations: data.touch.violations.length } : undefined,
          layout: { offscreen: data.layout.offscreenCount, clipped: data.layout.clippedCount, overlaps: data.layout.overlapCount, overflowers: data.layout.overflowers.length },
          errors: { console: acc.consoleErrors.length, page: acc.pageErrors.length, failedLocal: acc.failedLocal.length, external: acc.external.size },
          themeOk, viewOk, overlayOk,
        });
        if (acc.consoleErrors.length || acc.pageErrors.length || acc.failedLocal.length || acc.external.size) {
          allFailures.push({ id, consoleErrors: acc.consoleErrors.slice(0, 3), pageErrors: acc.pageErrors.slice(0, 3), failedLocal: acc.failedLocal.slice(0, 3), external: [...acc.external].slice(0, 3) });
        }
        await context.close().catch(() => {});
      }
    }
  }

  metrics.loads = totalLoads;
  metrics.loadsFailed = loadsFailed;
  metrics.externalRequests = totalExternal;
  metrics.websockets = 0;
  metrics.consoleErrors = totalConsole;
  metrics.pageErrors = totalPageErrors;
  metrics.failedLocalRequests = totalFailedLocal;
  metrics.themeMismatches = themeMismatches;
  metrics.viewMismatches = viewMismatches;
  metrics.overlayMismatches = overlayMismatches;
  metrics.overflowLoads = overflowLoads;
  metrics.maxOverflowPx = maxOverflowPx;
  metrics.offscreenControls = offscreenTotal;
  metrics.clippedTexts = clippedTotal;
  metrics.overlaps = overlapTotal;
  metrics.brokenImages = brokenImgTotal;
  metrics.contrastNodesChecked = contrastNodes;
  metrics.placeholderChecked = placeholderChecked;
  metrics.contrastViolations = contrastViolations;
  metrics.contrastUncertain = contrastUncertain;
  metrics.contrastMinRatio = contrastMin;
  metrics.touchChecked = touchChecked;
  metrics.touchViolations = touchViolations;
  metrics.guardedMixElements = guardedMixTotal;

  addCheck('offline_runtime', '0 externe Requests/WebSockets über alle Läufe', totalExternal === 0, `loads=${totalLoads}, external=${totalExternal}`);
  addCheck('runtime_errors', '0 Console-/Page-Errors, 0 fehlgeschlagene lokale Requests', totalConsole + totalPageErrors + totalFailedLocal === 0 && loadsFailed === 0,
    `console=${totalConsole}, page=${totalPageErrors}, failedLocal=${totalFailedLocal}, loadsFailed=${loadsFailed}${allFailures.length ? ' :: ' + JSON.stringify(allFailures.slice(0, 2)) : ''}`);
  addCheck('themes', 'Dark/Light korrekt gesetzt (Root, Body, Hintergrund-Luminanz)', themeMismatches === 0, `loads=${totalLoads}, mismatches=${themeMismatches}`);
  addCheck('views', 'Jeder Screen zeigt die erwartete View bzw. Auth-Screen', viewMismatches === 0, `loads=${totalLoads}, mismatches=${viewMismatches}${allViewMismatch.length ? ' :: ' + JSON.stringify(allViewMismatch.slice(0, 3)) : ''}`);
  addCheck('overlay_states', 'URL-Overlay-Zustände öffnen wie erwartet', overlayMismatches === 0, `loads=${totalLoads}, mismatches=${overlayMismatches}`);
  addCheck('overflow_viewport', 'Kein horizontaler Overflow / keine offscreen Controls / keine abgeschnittenen Texte / keine Overlaps / keine kaputten Bilder',
    overflowLoads === 0 && offscreenTotal === 0 && clippedTotal === 0 && overlapTotal === 0 && brokenImgTotal === 0,
    `overflowLoads=${overflowLoads} (maxPx=${maxOverflowPx}), offscreen=${offscreenTotal}, clipped=${clippedTotal}, overlaps=${overlapTotal}, brokenImgs=${brokenImgTotal}` +
    (offscreenTotal ? ' || offscreen=' + JSON.stringify(allOffscreenSamples.slice(0, 3)) : '') +
    (clippedTotal ? ' || clipped=' + JSON.stringify(allClipped.slice(0, 3)) : '') +
    (overlapTotal ? ' || overlaps=' + JSON.stringify(allOverlapSamples.slice(0, 3)) : '') +
    (brokenImgTotal ? ' || broken=' + JSON.stringify(allFailures.slice(0, 2)) : ''),
    { allOffscreenSamples, allClipped, allOverlapSamples });
  addCheck('contrast', 'WCAG-AA-Kontrast Textknoten + Placeholder (0 Verstöße, 0 unbestimmt)',
    contrastViolations === 0 && contrastUncertain === 0,
    `nodes=${contrastNodes}, placeholders=${placeholderChecked}, violations=${contrastViolations}, uncertain=${contrastUncertain}, minRatio=${contrastMin}` +
    (contrastViolations ? ' || ' + JSON.stringify(allContrastViolations.slice(0, 4)) : ''),
    { allContrastViolations });
  addCheck('touch', 'Touch-Ziele ≥44×44 px bei 390×844', touchViolations === 0, `checked=${touchChecked}, violations=${touchViolations}` +
    (touchViolations ? ' || ' + JSON.stringify(allTouchViolations.slice(0, 4)) : ''), { allTouchViolations });

  /* ================= 3. LAYOUT INVARIANTS ================= */
  const inv = [];
  const invAdd = (id, label, pass, detail, measured) => { inv.push({ id, label, pass: !!pass, detail, measured }); return pass; };
  const G = (key) => geometryByKey[key]?.geo || null;

  // rail 72 / sidebar 320 / topbar 48
  {
    const rows = [];
    for (const key of ['1440x900/dark/chat', '1440x900/light/chat', '1024x768/dark/chat', '1024x768/dark/calendar-month']) {
      const g = G(key);
      rows.push({ key, rail: g?.rail, sidebar: g?.sidebar, topbar: g?.topbar });
    }
    const railOk = rows.every((r) => r.rail && Math.abs(r.rail.w - 72) <= 2 && Math.abs(r.rail.x) <= 2);
    const sbOk = rows.every((r) => r.sidebar && Math.abs(r.sidebar.w - 320) <= 2 && Math.abs(r.sidebar.x - 72) <= 3);
    const tbOk = rows.every((r) => r.topbar && Math.abs(r.topbar.h - 48) <= 2);
    invAdd('rail_72', 'Rail 72 px links (1440/1024 × dark/light)', railOk, rows.map((r) => `${r.key}:${r.rail?.w}@${r.rail?.x}`).join(' '));
    invAdd('sidebar_320', 'Sidebar 320 px ab x=72 (1440/1024)', sbOk, rows.map((r) => `${r.key}:${r.sidebar?.w}@${r.sidebar?.x}`).join(' '));
    invAdd('topbar_48', 'Topbar 48 px hoch (1440/1024)', tbOk, rows.map((r) => `${r.key}:${r.topbar?.h}`).join(' '));
  }
  // chat column 760 & composer
  {
    const rows = ['1440x900/dark/chat', '1440x900/light/chat'].map((key) => {
      const g = G(key);
      const main = g?.main, tr = g?.transcript, comp = g?.composer;
      const centered = main && tr ? Math.abs((tr.x + tr.w / 2) - (main.x + main.w / 2)) <= 6 : false;
      return { key, tr, main, comp, centered };
    });
    const colOk = rows.every((r) => r.tr && Math.abs(r.tr.w - 760) <= 6 && r.centered);
    const compOk = rows.every((r) => r.comp && r.comp.w >= (r.tr?.w || 0) - 2 && r.comp.w <= 840 + 12 && Math.abs((r.comp.x + r.comp.w / 2) - (r.main.x + r.main.w / 2)) <= 6);
    invAdd('chat_column_760', 'Chat-Spalte 760 px zentriert + Composer bis 840 px zentriert (1440 dark/light)', colOk && compOk,
      rows.map((r) => `${r.key}: transcript=${r.tr?.w} composer=${r.comp?.w} centered=${r.centered}`).join(' | '), rows);
  }
  // shell geometry 1440/1024 dark chat: main x=392, w=1048
  {
    const rows = ['1440x900/dark/chat', '1024x768/dark/chat'].map((key) => ({ key, main: G(key)?.main }));
    const ok = rows.every((r) => r.main && Math.abs(r.main.x - 392) <= 2 && (Math.abs(r.main.w - (VIEWPORTS[r.key.split('/')[0]].width - 392)) <= 2));
    invAdd('main_after_chrome', 'Main beginnt bei x=392 und füllt Restbreite', ok, rows.map((r) => `${r.key}: x=${r.main?.x} w=${r.main?.w}`).join(' | '), rows);
  }
  // calendar 7x6
  {
    const keys = Object.keys(calendarByKey);
    const entries = keys.map((k) => ({ key: k, ...calendarByKey[k] }));
    const ok = entries.length >= 4 && entries.every((c) => c.monthVisible && c.cells === 42 && c.cols === 7 && c.rows === 6 && c.headers.join(',') === 'mo,di,mi,do,fr,sa,so' && c.colSpread != null && c.colSpread <= 2 && c.rowSpread != null && c.rowSpread <= 2);
    invAdd('calendar_7x6', 'Kalender Monatsraster 7×6 (42 Zellen, Mo–So, gleiche Spalten/Zeilen)', ok,
      `${entries.length} Läufe; ` + entries.map((c) => `${c.key}: cells=${c.cells} ${c.cols}×${c.rows} spread=${c.colSpread}/${c.rowSpread}`).join(' | '), entries.map((c) => ({ key: c.key, cells: c.cells, cols: c.cols, rows: c.rows, colSpread: c.colSpread, rowSpread: c.rowSpread, headers: c.headers.join(' '), colWidths: c.colWidths, rowHeights: c.rowHeights })));
  }
  // explorer: file pane right, no overlap with composer
  {
    const g = G('1440x900/dark/explorer');
    const fp = g?.filePane, main = g?.main, comp = g?.composer;
    const fpOk = fp && main && Math.abs(fp.x - (main.x + main.w)) <= 3 && Math.abs(fp.w - 575) <= 12 && Math.abs(fp.y - 48) <= 2;
    const mainOk = main && Math.abs(main.x - 392) <= 2 && Math.abs(main.w - 473) <= 8;
    const compOk = comp && fp && comp.x + comp.w <= fp.x + 1;
    invAdd('explorer_file_pane', 'Explorer: Datei-Panel rechts (575 px), Chatspalte 473 px, Composer überlappt Panel nicht', fpOk && mainOk && compOk,
      `filePane=${JSON.stringify(fp)} main=${JSON.stringify(main)} composer=${JSON.stringify(comp)}`, { fp, main, comp });
  }
  // login card
  {
    const rows = ['1440x900/dark/login', '1440x900/light/login', '390x844/dark/login'].map((key) => ({ key, g: G(key), view: geometryByKey[key]?.view, vp: VIEWPORTS[key.split('/')[0]] }));
    const ok = rows.every((r) => {
      const c = r.g?.authCard;
      if (!c) return false;
      const centered = Math.abs((c.x + c.w / 2) - r.vp.width / 2) <= 6;
      const wOk = Math.abs(c.w - (r.vp.width <= 760 ? r.vp.width - 24 : Math.min(460, r.vp.width - 32))) <= 10;
      return centered && wOk && r.view?.authVisible && r.view?.sections?.length === 0;
    });
    invAdd('login_card', 'Login-Karte ~460 px (mobil volle Breite) zentriert, Auth-Screen aktiv (1440/390)', ok,
      rows.map((r) => `${r.key}: card=${JSON.stringify(r.g?.authCard)}`).join(' | '), rows);
  }
  // settings window geometry
  {
    const keys = ['1440x900/dark/settings-models', '1440x900/light/settings-models', '1024x768/dark/settings-models', '390x844/dark/settings-models'];
    const rows = [];
    for (const key of keys) {
      const g = G(key), vpKey = key.split('/')[0], vp = VIEWPORTS[vpKey];
      const expW = vpKey === '390x844' ? vp.width - 16 : Math.min(1180, vp.width * 0.95);
      rows.push({ key, s: g?.settings, nav: g?.settingsNav, expW, centered: g?.settings ? Math.abs((g.settings.x + g.settings.w / 2) - vp.width / 2) <= 4 : false });
    }
    const ok = rows.filter((r) => r.s).every((r) => Math.abs(r.s.w - r.expW) <= 3 && r.centered && (r.nav ? (r.key.startsWith('390x844') ? r.nav.w >= 60 : r.nav.w >= 140) : false));
    invAdd('settings_geometry', 'Settings-Fenster: Breite min(1180, 95vw) bzw. 100vw-16 mobil, zentriert, linke Nav-Spalte (1440/1024/390)', ok,
      rows.map((r) => `${r.key}: ${r.s ? r.s.w + 'x' + r.s.h + '@' + r.s.x + ' nav=' + (r.nav?.w ?? '-') + ' exp=' + Math.round(r.expW * 10) / 10 : 'n/a'}`).join(' | '), rows);
  }
  // calendar toolbar order & labels
  {
    const g = geometryByKey['1440x900/dark/calendar-month'];
    const calToolbarOrder = g?.calToolbarOrder || null;
    invAdd('calendar_toolbar_order', 'Kalender-Toolbar Reihenfolge/Beschriftung unverändert', !!calToolbarOrder && calToolbarOrder.ok, calToolbarOrder ? calToolbarOrder.detail : 'nicht gemessen', calToolbarOrder);
  }
  // mobile shell
  {
    const g = G('390x844/dark/chat');
    const gN = G('390x844/dark/nav');
    const gD = G('390x844/dark/drawer');
    const railHidden = g && (!g.rail || g.styles.railDisplay === 'none');
    const sbHidden = g && !g.sidebar;
    const nav = gN?.navGrid;
    const drawer = gD?.sidebar || gD?.sidebarDrawer;
    const ok = railHidden && sbHidden && nav && Math.abs(nav.w - 390) <= 2 && drawer && Math.abs(drawer.w - 320) <= 2 && Math.abs(drawer.x) <= 2;
    invAdd('mobile_shell', 'Mobil: Rail/Sidebar ausgeblendet, Nav-Grid 390 px, Drawer 320 px', ok,
      `railHidden=${railHidden}, sidebarHidden=${sbHidden}, navGrid=${JSON.stringify(nav)}, drawer=${JSON.stringify(drawer)}`, { nav, drawer });
  }
  const layoutPass = inv.every((i) => i.pass);
  addCheck('layout_fidelity', 'Layout-Invarianten gegen Original-Vertrag', layoutPass, `${inv.filter((i) => i.pass).length}/${inv.length} ok` +
    (layoutPass ? '' : ' :: ' + inv.filter((i) => !i.pass).map((i) => `${i.id} (${i.detail})`).join(' | ')), { invariants: inv });
  metrics.layoutInvariants = `${inv.filter((i) => i.pass).length}/${inv.length}`;

  /* ================= 4. BEHAVIOR / INTERACTIONS ================= */
  const interactions = [];
  const ia = (id, label, pass, detail) => { interactions.push({ id, label, pass: !!pass, detail }); return pass; };
  const fresh = async (vpKey, theme, screenUrl, extra = {}) => {
    const acc = newAcc();
    const vp = VIEWPORTS[vpKey];
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: extra.reducedMotion || 'no-preference' });
    const page = await context.newPage();
    await routeBlockExternal(page, base, acc);
    attachTrackers(page, base, acc);
    const url = `${base}/index.html${screenUrl}${screenUrl.includes('theme=') ? '' : (screenUrl.includes('?') ? '&' : '?') + 'theme=' + theme}`;
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await settle(page, extra.settleMs ?? 180);
    return { page, context, acc };
  };
  const closeFresh = async (p, errs) => { await p.context().close().catch(() => {}); return errs; };
  const visibleIn = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((el) => {
    if (el.hidden || el.closest('[hidden]')) return false;
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05 && r.width >= 2 && r.height >= 2;
  }).length, sel);
  const pressTab = async (page, n, shift = false) => { for (let i = 0; i < n; i++) await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab'); };
  const focusInside = (page, sel) => page.evaluate((s) => {
    const root = document.querySelector(s);
    const a = document.activeElement;
    return { inside: !!(root && a && (root.contains(a) || a === root)), tag: a ? a.tagName.toLowerCase() : null, id: a ? a.id : '', cls: a && typeof a.className === 'string' ? a.className.slice(0, 40) : '' };
  }, sel);

  // ---- 4.1 theme toggle ----
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=chat');
    await page.click('#theme-toggle'); await page.waitForTimeout(240);
    const s1 = await page.evaluate(() => ({ t: document.documentElement.getAttribute('data-theme'), tb: document.body.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor, url: location.search }));
    await page.click('#theme-toggle'); await page.waitForTimeout(240);
    const s2 = await page.evaluate(() => ({ t: document.documentElement.getAttribute('data-theme'), url: location.search }));
    const pass = s1.t === 'light' && s1.tb === 'light' && /rgb\(250,\s*246,\s*238\)|rgb\(243,\s*237,\s*226\)/.test(s1.bg) && s1.url.includes('theme=light') && s2.t === 'dark' && s2.url.includes('theme=dark') && accErrors(acc) === 0;
    ia('theme_toggle', 'Theme-Umschalter (Topbar) dark↔light + URL-Sync', pass, `light=${s1.t}/${s1.bg} url1=${s1.url} dark=${s2.t} url2=${s2.url} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // ---- 4.2 rail navigation + sidebar collapse + sessions ----
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=chat');
    const seq = [];
    for (const [nav, section] of [['projects', 'projects'], ['calendar', 'calendar'], ['scheduled', 'scheduled'], ['skills', 'skills'], ['newsletters', 'newsletters'], ['stats', 'stats']]) {
      await page.click(`#rail [data-nav="${nav}"]`); await page.waitForTimeout(200);
      const st = await page.evaluate((sec) => {
        const vis = [...document.querySelectorAll('.view')].filter((v) => !v.hidden && v.classList.contains('is-active')).map((v) => v.getAttribute('data-view'));
        const btn = document.querySelector(`#rail [data-nav="${sec}"]`);
        return { vis, pressed: btn?.getAttribute('aria-pressed'), cls: btn?.classList.contains('is-active'), url: location.search };
      }, nav);
      seq.push({ nav, ok: st.vis.length === 1 && st.vis[0] === section && st.pressed === 'true' && st.cls === true && st.url.includes('view=' + nav), st });
    }
    await page.click('#rail .rail-new'); await page.waitForTimeout(220);
    const emptySt = await page.evaluate(() => ({ emptyHidden: document.getElementById('chat-empty').hidden, composerHidden: document.getElementById('composer-area').hidden, active: [...document.querySelectorAll('.view')].find((v) => !v.hidden)?.getAttribute('data-view'), url: location.search, focused: document.activeElement?.id }));
    await page.click('#rail-sidebar-toggle'); await page.waitForTimeout(240);
    const col1 = await page.evaluate(() => ({ collapsed: document.body.classList.contains('sidebar-collapsed'), exp: document.getElementById('rail-sidebar-toggle').getAttribute('aria-expanded'), w: document.getElementById('session-sidebar').getBoundingClientRect().width }));
    await page.click('#rail-sidebar-toggle'); await page.waitForTimeout(240);
    const col2 = await page.evaluate(() => ({ collapsed: document.body.classList.contains('sidebar-collapsed'), exp: document.getElementById('rail-sidebar-toggle').getAttribute('aria-expanded'), w: document.getElementById('session-sidebar').getBoundingClientRect().width }));
    // session click from sidebar
    await page.click('#session-list .session-btn[data-session="calendar"]'); await page.waitForTimeout(220);
    const sess = await page.evaluate(() => ({ title: document.getElementById('tb-title-text').textContent, active: [...document.querySelectorAll('.view')].find((v) => !v.hidden)?.getAttribute('data-view'), url: location.search }));
    const navOk = seq.every((s) => s.ok);
    const emptyOk = !emptySt.emptyHidden && !emptySt.composerHidden && emptySt.active === 'chat' && emptySt.url.includes('view=empty') && emptySt.focused === 'composer-input';
    const colOk = col1.collapsed && col1.exp === 'false' && col1.w < 5 && !col2.collapsed && col2.exp === 'true' && Math.abs(col2.w - 320) <= 2;
    const sessOk = sess.active === 'chat' && sess.title === 'Kalender Dezember planen' && sess.url.includes('session=calendar');
    ia('rail_navigation', 'Rail-Navigation (Projekte/Kalender/Geplant/Skills/Newsletter/Statistik), Neu-Session, Sidebar-Collapse, Session-Klick',
      navOk && emptyOk && colOk && sessOk && accErrors(acc) === 0,
      `nav=${seq.filter((s) => s.ok).length}/6 empty=${emptyOk} collapse=${colOk}(${JSON.stringify(col1)}→${JSON.stringify(col2)}) session=${sessOk}(${JSON.stringify(sess)}) errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // ---- 4.3 explorer / file pane ----
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=explorer&file=README.md');
    const init = await page.evaluate(() => {
      const fp = document.getElementById('file-pane').getBoundingClientRect();
      const main = document.getElementById('main-content').getBoundingClientRect();
      const comp = document.getElementById('composer').getBoundingClientRect();
      return {
        fileVisible: !document.getElementById('file-pane').hidden, tab: document.getElementById('file-tab-name').textContent,
        modes: [...document.querySelectorAll('.file-mode-btn')].map((b) => b.textContent.trim()),
        fp: { x: fp.left, w: fp.width }, main: { x: main.left, w: main.width }, compRight: comp.right,
        buttons: [...document.querySelectorAll('.file-head-actions > button')].map((b) => b.getAttribute('aria-label')),
        bodyClass: document.body.classList.contains('has-file-pane'),
      };
    });
    await page.click('.file-mode-btn[data-file-mode="source"]'); await page.waitForTimeout(160);
    const src = await page.evaluate(() => ({ hasPre: !!document.querySelector('#file-body pre.code-view'), text: (document.querySelector('#file-body')?.innerText || '').slice(0, 60) }));
    await page.click('.file-mode-btn[data-file-mode="edit"]'); await page.waitForTimeout(160);
    const edit = await page.evaluate(() => ({ hasArea: !!document.querySelector('#file-body textarea, #file-body [contenteditable="true"], #file-body .editor'), html: (document.querySelector('#file-body')?.innerHTML || '').slice(0, 90) }));
    await page.click('.file-mode-btn[data-file-mode="preview"]'); await page.waitForTimeout(160);
    const prev = await page.evaluate(() => ({ html: (document.querySelector('#file-body')?.innerHTML || '').slice(0, 120) }));
    await page.click('#file-close-head'); await page.waitForTimeout(220);
    const afterClose = await page.evaluate(() => ({ hidden: document.getElementById('file-pane').hidden, bodyClass: document.body.classList.contains('has-file-pane'), active: [...document.querySelectorAll('.view')].find((v) => !v.hidden)?.getAttribute('data-view'), pressed: document.getElementById('panel-toggle').getAttribute('aria-pressed') }));
    await page.click('#panel-toggle'); await page.waitForTimeout(220);
    const reopened = await page.evaluate(() => ({ visible: !document.getElementById('file-pane').hidden, pressed: document.getElementById('panel-toggle').getAttribute('aria-pressed') }));
    const pass = init.fileVisible && init.tab === 'README.md' && init.modes.join(',') === 'Source,Preview,Edit' &&
      init.buttons.join(',') === 'Download,Close' && init.fp.x > init.main.x && Math.abs(init.fp.x - (init.main.x + init.main.w)) <= 3 && init.compRight <= init.fp.x + 1 &&
      src.hasPre && edit.hasArea && prev.html.length > 20 && afterClose.hidden && !afterClose.bodyClass && afterClose.active === 'chat' && afterClose.pressed === 'false' &&
      reopened.visible && reopened.pressed === 'true' && accErrors(acc) === 0;
    ia('explorer_file_pane', 'Explorer: Datei-Pane rechts, Modi Source/Preview/Edit, Download/Close, Panel-Toggle', pass,
      `init=${JSON.stringify(init)} src=${src.hasPre} edit=${edit.hasArea} close=${JSON.stringify(afterClose)} reopen=${JSON.stringify(reopened)} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // ---- 4.4 calendar interactions + day sheet + event dialog ----
  let daySheetCardProbe = null;
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=calendar');
    const cal0 = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('#cal-month-grid .cal-cell')];
      const weeks = [...document.querySelectorAll('.cal-weekdays span')].map((s) => s.textContent.trim());
      const toolbar = [...document.querySelectorAll('.cal-toolbar button')].map((b) => ({ id: b.id, txt: b.textContent.trim(), mode: b.getAttribute('data-cal-mode'), aria: b.getAttribute('aria-label'), y: Math.round(b.getBoundingClientRect().top), x: Math.round(b.getBoundingClientRect().left) }));
      const title = document.getElementById('cal-title').textContent;
      const sub = document.getElementById('cal-subtitle').textContent;
      return { cells: cells.length, weeks, toolbar, title, sub, today: document.querySelector('.cal-cell[aria-current="date"]')?.getAttribute('data-cal-day') };
    });
    const tbText = cal0.toolbar.map((b) => b.txt || b.aria);
    const toolbarOk = tbText.length === 9 && /[‹<]|Zurück/.test(tbText[0]) && tbText[1] === 'Heute' && /[›>]|Weiter/.test(tbText[2]) && tbText.slice(3).join('|') === 'Monat|Woche|Tag|ICS importieren|Erinnerungen erlauben|+ Neuer Termin';
    // nav buttons
    await page.click('#cal-next'); await page.waitForTimeout(160);
    const tJan = await page.textContent('#cal-title');
    await page.click('#cal-prev'); await page.click('#cal-prev'); await page.waitForTimeout(160);
    const tNov = await page.textContent('#cal-title');
    await page.click('#cal-today'); await page.waitForTimeout(160);
    const tDec = await page.textContent('#cal-title');
    // modes
    await page.click('[data-cal-mode="week"]'); await page.waitForTimeout(160);
    const wk = await page.evaluate(() => ({ week: !document.getElementById('cal-week').hidden, month: document.getElementById('cal-month').hidden, pressed: document.querySelector('[data-cal-mode="week"]').getAttribute('aria-pressed'), wkHead: document.querySelectorAll('.cal-wk-head .cal-wk-day').length }));
    await page.click('[data-cal-mode="day"]'); await page.waitForTimeout(160);
    const dy = await page.evaluate(() => ({ day: !document.getElementById('cal-day').hidden, week: document.getElementById('cal-week').hidden }));
    await page.click('[data-cal-mode="month"]'); await page.waitForTimeout(160);
    const mo = await page.evaluate(() => ({ month: !document.getElementById('cal-month').hidden, cells: document.querySelectorAll('#cal-month-grid .cal-cell').length }));
    // event dialog via #cal-new
    await page.click('#cal-new'); await page.waitForTimeout(240);
    const evOpen = await page.evaluate(() => {
      const ov = document.getElementById('event-dialog');
      const labels = [...ov.querySelectorAll('.ev-field-label, label, .field-label, .dialog-label, .mono-label')].map((e) => e.textContent.trim()).filter(Boolean);
      const foot = [...ov.querySelectorAll('.dialog-foot button')].map((b) => b.textContent.trim());
      const inputs = [...ov.querySelectorAll('input, textarea, button[role="switch"], .color-swatch, [data-ev-color]')].map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''));
      return { visible: !ov.hidden, role: ov.getAttribute('role'), modal: ov.getAttribute('aria-modal'), appInert: document.getElementById('app').hasAttribute('inert'), appHidden: document.getElementById('app').getAttribute('aria-hidden'), labels, foot, inputs, active: document.activeElement?.id, title: ov.querySelector('h2, h3, .dialog-title')?.textContent.trim() };
    });
    const evTrap1 = await focusInside(page, '#event-dialog');
    await pressTab(page, 12);
    const evTrap2 = await focusInside(page, '#event-dialog');
    await pressTab(page, 4, true);
    const evTrap3 = await focusInside(page, '#event-dialog');
    await page.keyboard.press('Escape'); await page.waitForTimeout(240);
    const evClosed = await page.evaluate(() => ({ hidden: document.getElementById('event-dialog').hidden, active: document.activeElement?.id, appInert: document.getElementById('app').hasAttribute('inert') }));
    // day sheet via cell click
    await page.click('#cal-month-grid .cal-cell[data-cal-day="2026-12-21"]'); await page.waitForTimeout(240);
    const ds = await page.evaluate(() => {
      const ov = document.getElementById('day-sheet');
      const rows = [...ov.querySelectorAll('.ds-row')].map((r) => {
        const cs = getComputedStyle(r);
        return { text: r.innerText.replace(/\s+/g, ' ').trim().slice(0, 50), bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius) || 0, border: parseFloat(cs.borderTopWidth) || 0, h: +r.getBoundingClientRect().height.toFixed(1) };
      });
      const foot = [...ov.querySelectorAll('.daysheet-foot button')].map((b) => b.textContent.trim());
      return { visible: !ov.hidden, title: document.getElementById('daysheet-title').textContent.trim(), count: document.getElementById('daysheet-count').textContent.trim(), rows, foot, appInert: document.getElementById('app').hasAttribute('inert'), active: document.activeElement?.className || document.activeElement?.id, role: ov.getAttribute('role') };
    });
    await pressTab(page, 10);
    const dsTrap = await focusInside(page, '#day-sheet');
    await page.keyboard.press('Escape'); await page.waitForTimeout(240);
    const dsClosed = await page.evaluate(() => ({ hidden: document.getElementById('day-sheet').hidden, activeDay: document.activeElement?.getAttribute?.('data-cal-day'), appInert: document.getElementById('app').hasAttribute('inert') }));
    daySheetCardProbe = ds;
    // toast buttons
    await page.click('#cal-import'); await page.waitForTimeout(140);
    const toast1 = await page.evaluate(() => ({ hidden: document.getElementById('toast').hidden, text: document.getElementById('toast').textContent }));
    const pass = cal0.cells === 42 && cal0.weeks.join(',') === 'Mo,Di,Mi,Do,Fr,Sa,So' && cal0.title === 'Dezember 2026' && /KW 52/.test(cal0.sub) && toolbarOk && cal0.today === '2026-12-21' &&
      tJan === 'Januar 2027' && tNov === 'November 2026' && tDec === 'Dezember 2026' &&
      wk.week && wk.month && wk.pressed === 'true' && wk.wkHead === 7 && dy.day && dy.week && mo.month && mo.cells === 42 &&
      evOpen.visible && evOpen.role === 'dialog' && evOpen.modal === 'true' && evOpen.appInert && evOpen.appHidden === 'true' && evOpen.active === 'ev-title-input' &&
      evOpen.foot.join('|') === 'Löschen|Abbrechen|Termin speichern' && evTrap1.inside && evTrap2.inside && evTrap3.inside && evClosed.hidden && evClosed.active === 'cal-new' && !evClosed.appInert &&
      ds.visible && ds.title === 'Montag, 21. Dezember 2026' && ds.rows.length === 3 && ds.rows.every((r) => r.radius >= 10 && r.border >= 1 && /rgb\(/.test(r.bg)) && new Set(ds.rows.map((r) => r.bg)).size >= 2 &&
      ds.foot.join('|') === '+ Termin hinzufügen|Schließen' && dsTrap.inside && dsClosed.hidden && dsClosed.activeDay === '2026-12-21' && !dsClosed.appInert && toast1.text.length > 3 && accErrors(acc) === 0;
    ia('calendar_interactions', 'Kalender: Raster 7×6, Navigation, Monat/Woche/Tag, Event-Dialog, Day-Sheet (Karten), Fokusfalle/Esc/Fokus-Rückgabe, Toolbar-Reihenfolge', pass,
      `cells=${cal0.cells} today=${cal0.today} toolbar=${toolbarOk}(${tbText.join('|')}) titles=${tJan}/${tNov}/${tDec} modes=${wk.week}/${dy.day}/${mo.month} ev=${JSON.stringify(evOpen)} evTraps=${evTrap1.inside}/${evTrap2.inside}/${evTrap3.inside} evClose=${JSON.stringify(evClosed)} ds=${JSON.stringify({ ...ds, rows: undefined, rowsN: ds.rows.length, tints: new Set(ds.rows.map((r) => r.bg)).size })} dsTrap=${dsTrap.inside} dsClose=${JSON.stringify(dsClosed)} toast=${toast1.text} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // ---- 4.5 scheduled interactions + Bento ----
  let scheduledBentoProbe = null;
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=scheduled');
    const s0 = await page.evaluate(() => {
      const list = document.getElementById('task-list');
      const lis = [...list.children];
      const cards = lis.map((li) => {
        const c = li.querySelector('.task-card'); const r = c.getBoundingClientRect();
        const meta = c.querySelector('.task-meta');
        const mcs = getComputedStyle(meta);
        const top = getComputedStyle(c.querySelector('.task-title-wrap') || c);
        return {
          name: c.querySelector('.task-name')?.childNodes[0]?.textContent?.trim(),
          x: +r.left.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
          buttons: [...c.querySelectorAll('button')].map((b) => (b.textContent.trim() || b.getAttribute('aria-label') || '').trim()),
          switchChecked: c.querySelector('.switch')?.getAttribute('aria-checked'),
          metaDisplay: mcs.display, metaCols: mcs.gridTemplateColumns.split(' ').filter(Boolean).length, metaCells: meta.children.length,
          metaCellBg: getComputedStyle(meta.children[0]).backgroundColor, metaRadius: parseFloat(getComputedStyle(meta.children[0]).borderTopLeftRadius) || 0,
          topBg: top.backgroundColor, radius: parseFloat(getComputedStyle(c).borderTopLeftRadius) || 0,
        };
      });
      return { summary: document.querySelector('.scheduled-sub, #scheduled-sub, .page-sub, .page-head p')?.textContent?.trim() || '', newBtn: document.getElementById('scheduled-new').textContent.trim(), listDisplay: getComputedStyle(list).display, listCols: getComputedStyle(list).gridTemplateColumns.split(' ').filter(Boolean).length, cards, listW: +list.getBoundingClientRect().width.toFixed(1), title: document.querySelector('.view-scheduled h1')?.textContent.trim() };
    });
    // toggle card 1
    await page.click('#task-list .task-card .switch'); await page.waitForTimeout(180);
    const t1 = await page.evaluate(() => ({ checked: [...document.querySelectorAll('#task-list .task-card .switch')].map((b) => b.getAttribute('aria-checked')), sub: document.querySelector('.scheduled-sub, #scheduled-sub, .page-sub')?.textContent?.trim() }));
    await page.click('#task-list .task-card .switch'); await page.waitForTimeout(180);
    const t2 = await page.evaluate(() => ({ checked: [...document.querySelectorAll('#task-list .task-card .switch')].map((b) => b.getAttribute('aria-checked')) }));
    // kebab menu
    await page.click('#task-list .task-card [data-task-menu]'); await page.waitForTimeout(180);
    const keb = await page.evaluate(() => ({ popHidden: document.getElementById('popover').hidden, items: [...document.querySelectorAll('#popover button')].map((b) => b.textContent.trim()) }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(180);
    const kebAfter = await page.evaluate(() => ({ hidden: document.getElementById('popover').hidden, active: document.activeElement?.className || '' }));
    // edit dialog
    await page.click('#task-list .task-card [data-task-edit]'); await page.waitForTimeout(220);
    const edit = await page.evaluate(() => ({ vis: !document.getElementById('task-dialog').hidden, title: document.getElementById('task-dialog')?.querySelector('h2, .dialog-title')?.textContent.trim(), appInert: document.getElementById('app').hasAttribute('inert'), active: document.activeElement?.id }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(220);
    const editClosed = await page.evaluate(() => ({ hidden: document.getElementById('task-dialog').hidden, active: document.activeElement?.className || '' }));
    // run now
    await page.click('#task-list .task-card [data-task-run]'); await page.waitForTimeout(160);
    const runToast = await page.evaluate(() => ({ hidden: document.getElementById('toast').hidden, text: document.getElementById('toast').textContent }));
    // new task
    await page.click('#scheduled-new'); await page.waitForTimeout(220);
    const newDlg = await page.evaluate(() => ({ vis: !document.getElementById('task-dialog').hidden, title: document.getElementById('task-dialog')?.querySelector('h2, .dialog-title')?.textContent.trim() }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(180);
    const cards = s0.cards;
    const bentoOk = s0.listDisplay === 'grid' && s0.listCols === 12 && cards.length === 3 &&
      cards[0].w > cards[1].w + 40 && cards[2].w > cards[0].w + 40 && Math.abs(cards[2].w - s0.listW) <= 2 &&
      cards.every((c) => c.metaDisplay === 'grid' && c.metaCells === 3 && c.radius >= 10 && /rgb\(/.test(c.metaCellBg)) &&
      new Set(cards.slice(0, 2).map((c) => c.topBg)).size === 2;
    scheduledBentoProbe = { cards };
    const orderOk = orderedButtonsOk(cards);
    const pass = s0.newBtn === 'Neue geplante Aufgabe' && /3 Aufgaben · 2 aktiv · 1 pausiert/.test(s0.summary) && cards.length === 3 &&
      cards.map((c) => c.name).join('|') === 'Täglicher Build-Check|Wochen-Newsletter KI|Monatliches Backup-Protokoll' &&
      orderOk && bentoOk && t1.checked.join(',') === 'false,true,false' && /1 aktiv · 2 pausiert/.test(t1.sub || '') && t2.checked.join(',') === 'true,true,false' &&
      !keb.popHidden && keb.items.length >= 2 && kebAfter.hidden && edit.vis && edit.appInert && newDlg.vis && editClosed.hidden && !runToast.hidden && runToast.text.length > 3 && accErrors(acc) === 0;
    ia('scheduled_interactions', 'Geplante Aufgaben: Kopf/Buttons, Switch-Toggle, Kebab-Menü, Bearbeiten-Dialog, Jetzt ausführen, Neue Aufgabe, Bento-Kacheln (7/5/12 + Sub-Zellen)',
      pass, `summary="${s0.summary}" cards=${cards.map((c) => `${c.name}:${c.w}x${c.h}@${c.x} btns=[${c.buttons.join(',')}]`).join(' | ')} bento=${bentoOk} toggle=${t1.checked.join(',')}→${t2.checked.join(',')} subAfter=${t1.sub} kebab=${JSON.stringify(keb)}→${JSON.stringify(kebAfter)} edit=${JSON.stringify(edit)}→${JSON.stringify(editClosed)} new=${JSON.stringify(newDlg)} runToast=${runToast.text} orderOk=${orderOk} errors=${accErrors(acc)}`);
    void acc;
    await closeFresh(page, acc);
  }
  function orderedButtonsOk(cards) {
    return cards.every((c) => {
      if (c.buttons.length !== 4) return false;
      if (!['Aktiv', 'Aktivieren'].includes(c.buttons[0])) return false;
      return c.buttons[1] === 'Bearbeiten' && c.buttons[2] === 'Jetzt ausführen' && /Weitere Aktionen/.test(c.buttons[3]);
    });
  }

  // ---- 4.6 projects interactions + Bento widgets/cards ----
  let projectsBentoProbe = null;
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=projects');
    const p0 = await page.evaluate(() => {
      const widgets = [...document.querySelectorAll('.mix-projects-widgets .mix-widget')].map((w) => {
        const r = w.getBoundingClientRect(); const cs = getComputedStyle(w);
        return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), radius: parseFloat(cs.borderTopLeftRadius) || 0, bg: cs.backgroundColor, title: w.querySelector('.mix-widget-title')?.textContent.trim(), value: w.querySelector('.mix-widget-value')?.textContent.trim(), sub: w.querySelector('.mix-widget-sub')?.textContent.trim(), inner: w.querySelector('.mix-widget-inner')?.textContent.trim() };
      });
      const filterRow = document.querySelector('.filter-row').getBoundingClientRect();
      const tabs = [...document.querySelectorAll('.filter-tab')].map((b) => ({ label: b.textContent.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed') }));
      const cards = [...document.querySelectorAll('.mix-bento-cards .project-card')].map((c) => {
        const r = c.getBoundingClientRect(); const cs = getComputedStyle(c);
        const metrics = [...c.querySelectorAll('.mix-sub-grid .metric')].map((m) => m.textContent.replace(/\s+/g, ' ').trim());
        return {
          name: c.querySelector('.project-card-title, h2, h3')?.textContent.trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.left.toFixed(1), y: +r.top.toFixed(1),
          bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius) || 0,
          head: c.querySelector('.project-card-head')?.textContent.replace(/\s+/g, ' ').trim(),
          hasProgress: !!c.querySelector('.project-card-head .mix-progress i'),
          metrics, path: c.querySelector('.project-card-path')?.textContent.trim(), foot: c.querySelector('.project-card-foot')?.innerText.replace(/\s+/g, ' ').trim(),
          subGrid: getComputedStyle(c.querySelector('.mix-sub-grid')).display,
          buttons: [...c.querySelectorAll('.project-card-foot button')].map((b) => (b.textContent.trim() || b.getAttribute('aria-label') || '').trim()),
          group: c.closest('.project-group')?.querySelector('.project-group-label, .mono-label, h2')?.textContent.trim(),
        };
      });
      const groups = [...document.querySelectorAll('.project-group')].map((g) => ({ hidden: g.hidden || g.style.display === 'none', label: g.querySelector('.project-group-label, .mono-label, h2')?.textContent.replace(/\s+/g, ' ').trim(), cards: g.querySelectorAll('.project-card').length }));
      return {
        h1: document.querySelector('.view-projects h1')?.textContent.trim(), placeholder: document.getElementById('projects-search')?.getAttribute('placeholder'), newBtn: document.querySelector('.projects-bar .btn-primary')?.textContent.trim(),
        tabs, widgets, filterBottom: +filterRow.bottom.toFixed(1), cards, groups,
        widgetsTop: widgets.length ? Math.min(...widgets.map((w) => w.y)) : null,
        widgetGrid: getComputedStyle(document.querySelector('.mix-projects-widgets')).gridTemplateColumns.split(' ').filter(Boolean).length,
      };
    });
    // filters
    await page.click('.filter-tab[data-project-filter="sofort"]'); await page.waitForTimeout(180);
    const fSofort = await page.evaluate(() => [...document.querySelectorAll('.project-group')].map((g) => ({ vis: g.getBoundingClientRect().height > 2 && getComputedStyle(g).display !== 'none', cards: g.querySelectorAll('.project-card').length })));
    await page.click('.filter-tab[data-project-filter="nice"]'); await page.waitForTimeout(180);
    const fNice = await page.evaluate(() => [...document.querySelectorAll('.project-group')].map((g) => ({ vis: g.getBoundingClientRect().height > 2 && getComputedStyle(g).display !== 'none', cards: g.querySelectorAll('.project-card').length })));
    await page.click('.filter-tab[data-project-filter="all"]'); await page.waitForTimeout(180);
    // search
    await page.fill('#projects-search', 'project-2'); await page.waitForTimeout(200);
    const search1 = await page.evaluate(() => [...document.querySelectorAll('.mix-bento-cards .project-card')].filter((c) => c.getBoundingClientRect().height > 2 && getComputedStyle(c).display !== 'none' && !c.closest('[hidden]') && getComputedStyle(c.closest('.project-group')).display !== 'none').length);
    await page.fill('#projects-search', ''); await page.waitForTimeout(200);
    const search0 = await page.evaluate(() => [...document.querySelectorAll('.mix-bento-cards .project-card')].filter((c) => getComputedStyle(c.closest('.project-group')).display !== 'none' && !c.closest('[hidden]')).length);
    // toast buttons
    await page.click('.mix-bento-cards .project-card .btn-quiet'); await page.waitForTimeout(140);
    const toastOpen = await page.evaluate(() => ({ hidden: document.getElementById('toast').hidden, text: document.getElementById('toast').textContent }));
    await page.click('.mix-bento-cards .project-card .icon-btn.square'); await page.waitForTimeout(140);
    const toastTrash = await page.evaluate(() => ({ hidden: document.getElementById('toast').hidden, text: document.getElementById('toast').textContent }));
    projectsBentoProbe = { widgets: p0.widgets, cards: p0.cards };
    const ws = p0.widgets;
    const sameRow = ws.length === 5 && ws.every((w) => Math.abs(w.y - ws[0].y) <= 2 && w.x >= ws[0].x - 1);
    const spanOk = ws.length === 5 && Math.abs(ws[0].w / ws[1].w - 1.5) <= 0.06 && Math.abs(ws[3].w / ws[1].w - 1.5) <= 0.06 && Math.abs(ws[2].w / ws[1].w - 1) <= 0.04;
    const widgetOk = sameRow && spanOk && p0.widgetGrid === 12 && p0.widgetsTop >= p0.filterBottom + 2 && ws.every((w) => w.radius >= 12 && /rgb\(/.test(w.bg) && w.title && w.value && w.sub && w.inner) && new Set(ws.map((w) => w.title)).size === 5;
    const cards = p0.cards;
    const cardOk = cards.length === 2 && cards.every((c) => c.radius >= 14 && /rgb\(/.test(c.bg) && c.hasProgress && c.subGrid === 'grid' && c.metrics.length === 3 && c.path && c.buttons.join('|') === 'Öffnen →|Trash' && c.foot.includes('Öffnen →'))
      && cards[0].metrics.join('|').includes('Aufgaben') && cards[0].metrics.join('|').includes('Chats') && cards[0].metrics.join('|').includes('Größe')
      && cards[0].path === '/tmp/omp-audit-project' && cards[1].path === '/tmp/omp-audit-project-2';
    const tabsOk = p0.tabs.map((t) => t.aria).join('|') === 'Alle 2|Sofort 1|Nice to have 1' && p0.tabs[0].label === 'Alle 2';
    const filterOk = fSofort[0].vis && fSofort[0].cards === 1 && !fSofort[1].vis && fNice[1].vis && fNice[1].cards === 1 && !fNice[0].vis;
    const searchOk = search1 === 1 && search0 === 2;
    const pass = p0.h1 === 'Projekte' && p0.placeholder === 'Projekte durchsuchen …' && p0.newBtn === '+ Neues Projekt' && tabsOk && widgetOk && cardOk && filterOk && searchOk &&
      !toastOpen.hidden && toastOpen.text.length > 3 && !toastTrash.hidden && accErrors(acc) === 0;
    ia('projects_interactions', 'Projekte: Kopf, Filter (Alle/Sofort/Nice), Suche, Öffnen/Trash, Bento-Widget-Reihe (5, 3/2-Spannen) + Bento-Projektkarten (Sub-Zellen)', pass,
      `h1=${p0.h1} tabs=${tabsOk}(${p0.tabs.map((t) => t.aria).join('|')}) widgets=${widgetOk}(gridCols=${p0.widgetGrid}, top=${p0.widgetsTop} filterBottom=${p0.filterBottom}, ws=${ws.map((w) => `${w.title}:${w.w}x${w.h}@${w.x},${w.y}`).join(' ')}) cards=${cardOk}(${cards.map((c) => `${c.name}:${c.w}x${c.h} metrics=[${c.metrics.join(',')}] path=${c.path} btns=[${c.buttons.join('|')}]`).join(' | ')}) filter=${filterOk}(${JSON.stringify(fSofort)}→${JSON.stringify(fNice)}) search=${search1}/${search0} toast=${toastOpen.text} trash=${toastTrash.text} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // ---- 4.7 stats interactions + KPI Bento ----
  let statsBentoProbe = null;
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=stats');
    const s0 = await page.evaluate(() => {
      const pageHead = document.querySelector('.view-stats .page-head');
      const bento = document.getElementById('stats-bento');
      const br = bento.getBoundingClientRect();
      const kpis = [...bento.querySelectorAll('.mix-kpi')].map((k) => {
        const r = k.getBoundingClientRect(); const cs = getComputedStyle(k);
        const bars = [...k.querySelectorAll('.mix-bar-row')].map((row) => {
          const track = row.querySelector('.mix-bar-track'); const fill = row.querySelector('.mix-bar-track i, .mix-bar-fill');
          const tr = track?.getBoundingClientRect(); const fr = fill?.getBoundingClientRect();
          return { label: row.querySelector('.mix-bar-label')?.textContent.trim(), val: row.querySelector('.mix-bar-val')?.textContent.trim(), ratio: tr && fr ? +(fr.width / tr.width).toFixed(3) : null };
        });
        const meter = k.querySelector('.mix-meter i');
        const mt = k.querySelector('.mix-meter')?.getBoundingClientRect(); const mr = meter?.getBoundingClientRect();
        return {
          x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), radius: parseFloat(cs.borderTopLeftRadius) || 0, bg: cs.backgroundColor,
          span: k.classList.contains('mix-span-2') ? 2 : k.classList.contains('mix-span-3') ? 3 : k.classList.contains('mix-span-4') ? 4 : k.classList.contains('mix-span-5') ? 5 : k.classList.contains('mix-span-6') ? 6 : 12,
          label: k.querySelector('.mix-kpi-label')?.textContent.trim(), chip: k.querySelector('.mix-kpi-chip')?.textContent.trim(), value: k.querySelector('.mix-kpi-value')?.textContent.trim(), sub: k.querySelector('.mix-kpi-sub')?.textContent.trim(), inner: k.querySelector('.mix-kpi-inner')?.innerText.replace(/\s+/g, ' ').trim(),
          bars, meterRatio: mt && mr ? +(mr.width / mt.width).toFixed(3) : null,
        };
      });
      const note = bento.parentElement.querySelector('.mix-stats-note');
      const ranges = [...document.querySelectorAll('.view-stats [data-stats-range]')].map((b) => ({ label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }));
      const h1 = document.querySelector('.view-stats h1')?.textContent.trim();
      return { h1, ranges, display: getComputedStyle(bento).display, gridCols: getComputedStyle(bento).gridTemplateColumns.split(' ').filter(Boolean).length, bento: { x: +br.left.toFixed(1), y: +br.top.toFixed(1), w: +br.width.toFixed(1), h: +br.height.toFixed(1) }, pageHeadBottom: +pageHead.getBoundingClientRect().bottom.toFixed(1), kpis, note: note ? note.innerText.replace(/\s+/g, ' ').trim() : null };
    });
    await page.click('.view-stats [data-stats-range="7d"]'); await page.waitForTimeout(140);
    const r1 = await page.evaluate(() => [...document.querySelectorAll('.view-stats [data-stats-range]')].map((b) => b.getAttribute('aria-pressed')));
    await page.click('.view-stats [data-stats-range="24h"]'); await page.waitForTimeout(140);
    const r0 = await page.evaluate(() => [...document.querySelectorAll('.view-stats [data-stats-range]')].map((b) => b.getAttribute('aria-pressed')));
    statsBentoProbe = { kpis: s0.kpis, bento: s0.bento };
    const k = s0.kpis;
    const row1 = k.slice(0, 4), row2 = k.slice(4);
    const sameRow1 = row1.every((t) => Math.abs(t.y - row1[0].y) <= 2) && Math.abs(row1[0].h - row1[3].h) <= 2;
    const sameRow2 = row2.every((t) => Math.abs(t.y - row2[0].y) <= 2) && row2[0].y >= row1[0].y + row1[0].h - 1;
    const spansOk = k.map((t) => t.span).join(',') === '3,3,4,2,5,4,3';
    // proportional widths check per row (relative to 3-span tile)
    const gridOk = s0.gridCols === 12 && s0.display === 'grid';
    const unit = row1[0].w / 3;
    const unit2 = row2[2].w / 3;
    const spanWOk = row1.every((t) => Math.abs(t.w - unit * t.span) <= unit * 0.16) && row2.every((t) => Math.abs(t.w - unit2 * t.span) <= unit2 * 0.16);
    const contentOk = k.map((t) => t.label).join('|') === 'Sitzungen|Nachrichten|Tokens|Kosten|Turns je Sitzung|Kontext|Geplante Aufgaben' &&
      k[0].value === '3' && k[1].value === '24' && k[2].value === '9,7k' && k[3].value === '$0.005' && /×/.test(k[3].sub || '') === false && k[5].value === '14k / 128k' && k[6].value === '2 aktiv';
    const bars = k[4].bars;
    const barsOk = bars.length === 3 && bars.map((b) => b.label).join('|') === 'Werkhalle|Kalender|Lang' && bars.map((b) => b.val).join('|') === '4|2|6' &&
      Math.abs(bars[0].ratio / bars[1].ratio - 2) <= 0.12 && Math.abs(bars[2].ratio / bars[1].ratio - 3) <= 0.15;
    const meterOk = k[5].meterRatio != null && Math.abs(k[5].meterRatio - 0.11) <= 0.02;
    const tints = new Set(k.map((t) => t.bg));
    const tileOk = k.length === 7 && [...tints].length >= 4 && k.every((t) => t.radius >= 12 && /rgb\(/.test(t.bg) && t.bg !== 'rgba(0, 0, 0, 0)') && sameRow1 && sameRow2 && spansOk && spanWOk && gridOk;
    const noteOk = !!s0.note && /Demo-Vorschau/.test(s0.note) && /Demo-Sitzungen/.test(s0.note) && /Noch keine Sitzungen/.test(s0.note);
    const rangesOk = s0.ranges.map((r) => r.label).join('|') === '24 Std.|7 Tage|30 Tage|90 Tage' && r1.join(',') === 'false,true,false,false' && r0.join(',') === 'true,false,false,false';
    const pass = s0.h1 === 'Nutzung & Statistik' && rangesOk && tileOk && contentOk && barsOk && meterOk && noteOk && s0.bento.y >= s0.pageHeadBottom - 1 && accErrors(acc) === 0;
    ia('stats_interactions', 'Statistik: Kopf + Zeitraum-Tabs unverändert, KPI-Bento 7 Kacheln (3/3/4/2 + 5/4/3), Balken 4/2/6, Meter 11%, Demo-Hinweis, Fokus', pass,
      `h1=${s0.h1} ranges=${rangesOk}(${s0.ranges.map((r) => r.label).join('|')}) grid=${s0.display}/${s0.gridCols} tiles=${tileOk}(spans=${k.map((t) => t.span).join(',')} tints=${tints.size} widths=${k.map((t) => t.w).join(',')}) content=${contentOk} bars=${barsOk}(${JSON.stringify(bars)}) meter=${meterOk}(${k[5].meterRatio}) note=${noteOk} bento=${JSON.stringify(s0.bento)} headBottom=${s0.pageHeadBottom} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // ---- 4.8 settings overlay a11y + geometry via real click ----
  {
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=chat');
    const openerSel = '#rail [data-action="open-settings"]';
    await page.click(openerSel); await page.waitForTimeout(280);
    const st = await page.evaluate(() => {
      const m = document.getElementById('settings-modal'); const r = m.getBoundingClientRect();
      const nav = document.getElementById('settings-nav');
      const body = m.querySelector('.settings-content, .settings-body, .settings-main');
      const prov = m.querySelector('#settings-providers');
      return {
        provW: prov && !prov.hidden ? +prov.getBoundingClientRect().width.toFixed(1) : null,
        provVisible: !!(prov && !prov.hidden && prov.getBoundingClientRect().width > 4),
        vis: !m.hidden, role: m.getAttribute('role'), modal: m.getAttribute('aria-modal'), appInert: document.getElementById('app').hasAttribute('inert'), appHidden: document.getElementById('app').getAttribute('aria-hidden'),
        rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        navLabels: [...nav.querySelectorAll('.settings-nav-btn')].map((b) => b.textContent.trim()),
        navW: nav ? +nav.getBoundingClientRect().width.toFixed(1) : null,
        bodyX: body ? +body.getBoundingClientRect().left.toFixed(1) : null,
        foot: [...m.querySelectorAll('.settings-foot button, .dialog-foot button')].map((b) => b.textContent.trim()),
        closeAria: m.querySelector('#settings-close-rail')?.getAttribute('aria-label') || 'Close settings',
      };
    });
    const focus1 = await focusInside(page, '#settings-modal');
    await pressTab(page, 16);
    const focus2 = await focusInside(page, '#settings-modal');
    await pressTab(page, 4, true);
    const focus3 = await focusInside(page, '#settings-modal');
    // switch to themes tab via real click
    await page.click('#settings-nav [data-settings-tab="themes"]'); await page.waitForTimeout(200);
    const th = await page.evaluate(() => ({ cards: document.querySelectorAll('#settings-modal .theme-card').length, previews: document.querySelectorAll('#settings-modal .theme-preview').length, themesPressed: document.querySelector('#settings-nav [data-settings-tab="themes"]').getAttribute('aria-current') }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(260);
    const closed = await page.evaluate((sel) => ({ hidden: document.getElementById('settings-modal').hidden, appInert: document.getElementById('app').hasAttribute('inert'), appHidden: document.getElementById('app').getAttribute('aria-hidden'), focusReturned: document.activeElement === document.querySelector(sel), active: document.activeElement?.getAttribute?.('data-action') || document.activeElement?.id || '' }), openerSel);
    const navExpected = 'Models|Themes|Skills|Plugins|MCP|Access|Accounts|Quick phrases|Scheduled tasks|Chat|Animations';
    const pass = st.vis && st.role === 'dialog' && st.modal === 'true' && st.appInert && st.appHidden === 'true' &&
      Math.abs(st.rect.w - 1180) <= 2 && Math.abs(st.rect.x - 130) <= 2 && st.navLabels.slice(0, 11).join('|') === navExpected && st.navLabels.length >= 19 && st.navW >= 140 && st.bodyX > st.navW && st.provVisible && st.provW >= 180 && st.provW <= 240 &&
      st.foot.join('|') === 'Abbrechen|Speichern' && focus1.inside && focus2.inside && focus3.inside && th.cards === 2 && th.themesPressed === 'true' &&
      closed.hidden && !closed.appInert && closed.appHidden !== 'true' && closed.focusReturned && accErrors(acc) === 0;
    ia('settings_overlay', 'Settings-Fenster: Klick vom Rail, Rolle/aria-modal, #app inert+aria-hidden, Geometrie 1180×855, Nav-Reihenfolge, Themes-Tab, Fokusfalle, Esc + Fokus-Rückgabe',
      pass, `st=${JSON.stringify({ ...st, foot: st.foot })} focus=${focus1.inside}/${focus2.inside}/${focus3.inside} themes=${JSON.stringify(th)} closed=${JSON.stringify(closed)} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  // settings geometry at 1024 & 390 (text-only & overflow covered by matrix; assert width)
  {
    const rows = [];
    for (const [vpKey, theme] of [['1024x768', 'dark'], ['390x844', 'dark'], ['390x844', 'light']]) {
      const { page, context, acc } = await fresh(vpKey, theme, '?view=chat&overlay=settings&tab=models');
      const r = await page.evaluate(() => { const m = document.getElementById('settings-modal'); const b = m.getBoundingClientRect(); return { w: +b.width.toFixed(1), x: +b.x.toFixed(1), h: +b.height.toFixed(1), y: +b.y.toFixed(1), sw: document.documentElement.scrollWidth, iw: innerWidth }; });
      rows.push({ vpKey, theme, ...r, errors: accErrors(acc) });
      await closeFresh(page, acc);
    }
    const ok = rows.every((r) => {
      const vp = VIEWPORTS[r.vpKey];
      const expW = vp.width <= 760 ? vp.width - 16 : Math.min(1180, vp.width * 0.95);
      return Math.abs(r.w - expW) <= 3 && Math.abs((r.x + r.w / 2) - vp.width / 2) <= 4 && r.sw <= r.iw + 1 && r.errors === 0;
    });
    ia('settings_geometry_responsive', 'Settings-Fenster responsive: 95vw auf 1024, 100vw-16 auf 390, zentriert, kein Overflow', ok, JSON.stringify(rows));
    metrics.settingsResponsive = rows;
  }
  // ---- 4.9 lightbox + quick search + mobile nav + drawer ----
  {
    // lightbox via thumbnail click in chat
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=chat&session=long');
    const trig = await page.evaluate(() => !!document.querySelector('[data-lightbox="true"]'));
    await page.click('[data-lightbox="true"]'); await page.waitForTimeout(240);
    const lb = await page.evaluate(() => ({ vis: !document.getElementById('lightbox').hidden, role: document.getElementById('lightbox').getAttribute('role'), modal: document.getElementById('lightbox').getAttribute('aria-modal'), appInert: document.getElementById('app').hasAttribute('inert'), appHidden: document.getElementById('app').getAttribute('aria-hidden'), active: document.activeElement?.id, caption: document.getElementById('lightbox-caption').textContent }));
    await pressTab(page, 6);
    const lbTrap = await focusInside(page, '#lightbox');
    await page.keyboard.press('Escape'); await page.waitForTimeout(240);
    const lbClosed = await page.evaluate(() => ({ hidden: document.getElementById('lightbox').hidden, appInert: document.getElementById('app').hasAttribute('inert'), activeLightbox: document.activeElement?.getAttribute?.('data-lightbox') }));
    // quick search via trigger
    await page.click('#search-trigger'); await page.waitForTimeout(240);
    const qsOpen = await page.evaluate(() => ({ vis: !document.getElementById('quick-search').hidden, appInert: document.getElementById('app').hasAttribute('inert'), active: document.activeElement?.id, role: document.getElementById('quick-search').getAttribute('role') }));
    await page.keyboard.type('kalender'); await page.waitForTimeout(180);
    const qs = await page.evaluate(() => ({ items: [...document.querySelectorAll('#qs-list li')].filter((li) => !li.hidden).length, all: document.querySelectorAll('#qs-list li').length }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(240);
    const qsClosed = await page.evaluate(() => ({ hidden: document.getElementById('quick-search').hidden, focusReturned: document.activeElement?.id === 'search-trigger', appInert: document.getElementById('app').hasAttribute('inert') }));
    const pass = trig && lb.vis && lb.role === 'dialog' && lb.modal === 'true' && lb.appInert && lb.appHidden === 'true' && lb.active === 'lightbox-close' && lbTrap.inside && lbClosed.hidden && !lbClosed.appInert && lbClosed.activeLightbox && qsOpen.vis && qsOpen.appInert && qsOpen.active === 'qs-input' && qs.items >= 1 && qs.items < qs.all && qsClosed.hidden && qsClosed.focusReturned && !qsClosed.appInert && accErrors(acc) === 0;
    ia('lightbox_quick_search', 'Lightbox (Klick auf Bild, Rolle, inert, Fokusfalle, Esc + Fokus-Rückgabe) + Quick Search (Ctrl+K-Trigger, Filter, Esc + Fokus-Rückgabe)', pass,
      `trig=${trig} lb=${JSON.stringify(lb)} trap=${lbTrap.inside} lbClosed=${JSON.stringify(lbClosed)} qs=${JSON.stringify(qsOpen)}→${JSON.stringify(qs)}→${JSON.stringify(qsClosed)} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  {
    // mobile nav grid 3x3
    const { page, context, acc } = await fresh('390x844', 'dark', '?view=chat');
    await page.click('#mobile-nav-trigger'); await page.waitForTimeout(240);
    const nav = await page.evaluate(() => {
      const grid = document.getElementById('mobile-nav-grid');
      const cells = [...grid.querySelectorAll('.mnav-cell')].map((c) => { const r = c.getBoundingClientRect(); return { label: c.textContent.replace(/\s+/g, ' ').trim(), aria: c.getAttribute('aria-label'), x: Math.round(r.left), y: Math.round(r.top), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; });
      const tb = document.getElementById('topbar'), mc = document.getElementById('main-content');
      return { visible: !grid.hidden, exp: document.getElementById('mobile-nav-trigger').getAttribute('aria-expanded'), cells, activeInside: grid.contains(document.activeElement), roleGrid: !!grid.querySelector('.mnav-cell'),
        hasClose: !!grid.querySelector('#mobile-nav-close'), inertTop: !!(tb && tb.hasAttribute('inert') && tb.getAttribute('aria-hidden') === 'true'), inertMain: !!(mc && mc.hasAttribute('inert') && mc.getAttribute('aria-hidden') === 'true') };
    });
    const cols = [...new Set(nav.cells.map((c) => c.x))].length, rowsN = [...new Set(nav.cells.map((c) => c.y))].length;
    await page.keyboard.press('Escape'); await page.waitForTimeout(240);
    const navClosed = await page.evaluate(() => { const tb = document.getElementById('topbar'), mc = document.getElementById('main-content'); return { hidden: document.getElementById('mobile-nav-grid').hidden, exp: document.getElementById('mobile-nav-trigger').getAttribute('aria-expanded'), focusReturned: document.activeElement?.id === 'mobile-nav-trigger', topInert: !!(tb && tb.hasAttribute('inert')), mainInert: !!(mc && mc.hasAttribute('inert')) }; });
    // navigate via nav grid: open then click Projekte
    await page.click('#mobile-nav-trigger'); await page.waitForTimeout(200);
    await page.click('#mobile-nav-grid [data-nav="projects"]'); await page.waitForTimeout(240);
    const navTo = await page.evaluate(() => ({ hidden: document.getElementById('mobile-nav-grid').hidden, view: [...document.querySelectorAll('.view')].find((v) => !v.hidden)?.getAttribute('data-view'), pressed: document.querySelector('#mobile-nav-grid [data-nav="projects"]').getAttribute('aria-pressed'), url: location.search }));
    const labels = nav.cells.map((c) => c.aria);
    const expLabels = ['Chat', 'Projekte', 'Kalender', 'Geplant', 'Skills', 'Newsletter', 'Statistik', 'Einstellungen', '+ Neu'];
    const pass = nav.visible && nav.exp === 'true' && nav.cells.length === 9 && cols === 3 && rowsN === 3 && nav.cells.every((c) => c.w >= 44 && c.h >= 44 && c.x >= 0 && c.x + c.w <= 391) &&
      labels.join('|') === expLabels.join('|') && nav.activeInside && nav.hasClose && nav.inertTop && nav.inertMain && navClosed.hidden && navClosed.exp === 'false' && navClosed.focusReturned && !navClosed.topInert && !navClosed.mainInert &&
      navTo.hidden && navTo.view === 'projects' && navTo.pressed === 'true' && accErrors(acc) === 0;
    ia('mobile_nav_grid', 'Mobile Nav-Grid: 9 Zellen 3×3, ≥44 px, Reihenfolge CHAT…+ NEU, Fokus, Esc + Rückgabe, Navigation zu Projekte', pass,
      `visible=${nav.visible} close=${nav.hasClose} inert=${nav.inertTop}/${nav.inertMain} cells=${nav.cells.length} grid=${cols}×${rowsN} labels=${labels.join('|')} min=${Math.min(...nav.cells.map((c) => Math.min(c.w, c.h)))} activeInside=${nav.activeInside} closed=${JSON.stringify(navClosed)} to=${JSON.stringify(navTo)} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }
  {
    // mobile drawer
    const { page, context, acc } = await fresh('390x844', 'dark', '?view=chat');
    await page.click('#mobile-sidebar-trigger'); await page.waitForTimeout(280);
    const dr = await page.evaluate(() => {
      const sb = document.getElementById('session-sidebar'); const r = sb.getBoundingClientRect();
      return {
        open: document.body.classList.contains('drawer-open'), visible: !sb.hasAttribute('inert'), rect: { x: +r.left.toFixed(1), w: +r.width.toFixed(1) },
        railInert: document.getElementById('rail').hasAttribute('inert'), railHidden: document.getElementById('rail').getAttribute('aria-hidden'),
        mainInert: document.querySelector('.main-wrap').hasAttribute('inert'), mainHidden: document.querySelector('.main-wrap').getAttribute('aria-hidden'),
        scrim: !document.getElementById('scrim').hidden, active: document.activeElement?.id, tabs: [...sb.querySelectorAll('.drawer-tab')].map((b) => b.textContent.trim()),
      };
    });
    await pressTab(page, 14);
    const drTrap = await focusInside(page, '#session-sidebar');
    await page.click('.drawer-tab[data-drawer-tab="files"]'); await page.waitForTimeout(180);
    const drFiles = await page.evaluate(() => ({ files: getComputedStyle(document.getElementById('drawer-files')).display !== 'none', selected: document.querySelector('.drawer-tab[data-drawer-tab="files"]').getAttribute('aria-selected'), cls: document.body.classList.contains('drawer-tab-files') }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(260);
    const drClosed = await page.evaluate(() => ({ cls: document.body.classList.contains('drawer-open'), scrim: document.getElementById('scrim').hidden, railInert: document.getElementById('rail').hasAttribute('inert'), mainInert: document.querySelector('.main-wrap').hasAttribute('inert'), focusReturned: document.activeElement?.id === 'mobile-sidebar-trigger', active: document.activeElement?.id }));
    const pass = dr.open && dr.railInert && dr.railHidden === 'true' && dr.mainInert && dr.mainHidden === 'true' && dr.scrim && Math.abs(dr.rect.w - 320) <= 2 && Math.abs(dr.rect.x) <= 2 && dr.active === 'drawer-close' &&
      drTrap.inside && dr.tabs.join('|') === 'Chats|Dateien' && drFiles.files && drFiles.cls && drFiles.selected === 'true' && !drClosed.cls && drClosed.scrim && !drClosed.railInert && !drClosed.mainInert && drClosed.focusReturned && accErrors(acc) === 0;
    ia('mobile_drawer', 'Mobile Drawer: 320 px, inert/aria-hidden auf Rail+Main, Scrim, Tabs Chats/Dateien, Fokusfalle, Esc + Fokus-Rückgabe', pass,
      `open=${JSON.stringify(dr)} trap=${drTrap.inside} files=${JSON.stringify(drFiles)} closed=${JSON.stringify(drClosed)} errors=${accErrors(acc)}`);
    await closeFresh(page, acc);
  }

  /* ================= 5. FOCUS VISIBILITY + REDUCED MOTION ================= */
  const focusResults = [];
  {
    const screens = [['chat', '?view=chat'], ['projects', '?view=projects'], ['scheduled', '?view=scheduled'], ['stats', '?view=stats'], ['calendar', '?view=calendar']];
    for (const [name, url] of screens) {
      const { page, context, acc } = await fresh('1440x900', 'dark', url);
      await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
      const stops = [];
      for (let i = 0; i < 24 && stops.length < 14; i++) {
        await page.keyboard.press('Tab'); await page.waitForTimeout(25);
        const info = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a || a === document.body) return null;
          const cs = getComputedStyle(a);
          const r = a.getBoundingClientRect();
          const inVp = r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
          const parseA = (str) => { const m = /rgba?\(([^)]+)\)/.exec(str || ''); if (!m) return 1; const p = m[1].split(/[,/ ]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
          const ow = parseFloat(cs.outlineWidth) || 0;
          const outline = cs.outlineStyle !== 'none' && ow >= 1 && parseA(cs.outlineColor) > 0.05;
          const shadow = cs.boxShadow && cs.boxShadow !== 'none';
          return {
            tag: a.tagName.toLowerCase(), id: a.id, cls: typeof a.className === 'string' ? a.className.slice(0, 36) : '',
            text: (a.innerText || a.getAttribute('aria-label') || a.getAttribute('title') || a.getAttribute('placeholder') || '').trim().slice(0, 30),
            inVp, fv: a.matches(':focus-visible'), outline, shadow, ow, ostyle: cs.outlineStyle,
          };
        });
        if (!info) continue;
        stops.push(info);
      }
      const visibleStops = stops.filter((s) => s.inVp);
      const bad = visibleStops.filter((s) => !(s.fv || (s.outline || s.shadow)));
      focusResults.push({ screen: name, stops: stops.length, visible: visibleStops.length, bad: bad.length, badList: bad.slice(0, 6), samples: visibleStops.slice(0, 6).map((s) => `${s.tag}${s.id ? '#' + s.id : ''}.${s.cls.split(' ')[0] || ''}:${s.text}`), errors: accErrors(acc) });
      await closeFresh(page, acc);
    }
  }
  const focusFailed = focusResults.filter((r) => r.visible < 6 || r.bad > 0 || r.errors > 0).length;
  metrics.focusTests = focusResults.length;
  metrics.focusFailed = focusFailed;
  addCheck('focus_visible', 'Sichtbarer Tastaturfokus (Tab-Stops auf Chat/Projekte/Geplant/Statistik/Kalender)',
    focusFailed === 0, focusResults.map((r) => `${r.screen}: ${r.visible - r.bad}/${r.visible} ok, got ${r.stops} stops${r.badList.length ? ' BAD=' + JSON.stringify(r.badList) : ''}`).join(' | '), { focusResults });

  const motionResults = [];
  {
    const motionFn = () => {
      const maxDur = (str) => { if (!str) return 0; return Math.max(...String(str).split(',').map((s) => { s = s.trim(); if (s.endsWith('ms')) return parseFloat(s) / 1000; if (s.endsWith('s')) return parseFloat(s); return parseFloat(s) || 0; })); };
      let slowA = 0, slowT = 0; const samples = [];
      const all = [document.documentElement, document.body, ...document.querySelectorAll('body *')].filter(Boolean);
      for (const el of all) {
        const cs = getComputedStyle(el);
        if (cs.animationName && cs.animationName !== 'none' && maxDur(cs.animationDuration) > 0.05) { slowA++; if (samples.length < 6) samples.push({ sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''), type: 'anim', d: cs.animationDuration }); }
        if (maxDur(cs.transitionDuration) > 0.05) { slowT++; if (samples.length < 6) samples.push({ sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + String(el.className || '').split(' ')[0], type: 'trans', d: cs.transitionDuration, prop: cs.transitionProperty }); }
      }
      let running = 0;
      try { running = document.getAnimations().filter((a) => a.playState === 'running').length; } catch (e) {}
      return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, slowA, slowT, running, samples };
    };
    for (const [name, url] of [['chat', '?view=chat'], ['projects', '?view=projects'], ['scheduled', '?view=scheduled'], ['stats', '?view=stats'], ['calendar', '?view=calendar'], ['calendar-day-sheet', '?view=calendar&overlay=day-sheet&date=2026-12-21']]) {
      const { page, context, acc } = await fresh('1440x900', 'dark', url, { reducedMotion: 'reduce' });
      const m = await page.evaluate(motionFn);
      motionResults.push({ screen: name, group: 'reduce', ...m, errors: accErrors(acc) });
      await closeFresh(page, acc);
    }
    // positive control: motion present in normal mode on Mosaik surfaces
    const { page, context, acc } = await fresh('1440x900', 'dark', '?view=stats');
    const normal = await page.evaluate(() => {
      const k = document.querySelector('.mix-kpi');
      const w = document.querySelector('.mix-widget');
      const td = (el) => el ? getComputedStyle(el).transitionDuration : null;
      return { kpi: td(k), widget: td(w), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
    });
    motionResults.push({ screen: 'normal-control', ...normal, errors: accErrors(acc) });
    await closeFresh(page, acc);
    // positive control on projects for widget transition
    const pr = await fresh('1440x900', 'dark', '?view=projects');
    const normal2 = await pr.page.evaluate(() => { const w = document.querySelector('.mix-widget'); return w ? getComputedStyle(w).transitionDuration : null; });
    motionResults.push({ screen: 'normal-projects-widget', widget: normal2, errors: accErrors(pr.acc) });
    await closeFresh(pr.page, pr.acc);
  }
  const reducedRows = motionResults.filter((r) => r.group === 'reduce');
  const motionFailed = reducedRows.filter((r) => r.reduced !== true || r.slowA > 0 || r.slowT > 0).length;
  const controlOk = motionResults.find((r) => r.screen === 'normal-projects-widget')?.widget && parseFloat(motionResults.find((r) => r.screen === 'normal-projects-widget').widget) > 0.05;
  metrics.motionTests = reducedRows.length;
  metrics.motionFailed = motionFailed;
  addCheck('reduced_motion', 'prefers-reduced-motion:reduce → keine Transition/Animation >0,05 s (6 Screens) + Motion-Kontrolle normal',
    motionFailed === 0 && !!controlOk,
    `tests=${reducedRows.length}, failed=${motionFailed}, controlTransition=${motionResults.find((r) => r.screen === 'normal-projects-widget')?.widget}` +
    (motionFailed ? ' || ' + JSON.stringify(reducedRows.filter((r) => r.slowA || r.slowT || !r.reduced).slice(0, 3)) : ''), { motionResults });

  /* ================= 6. MOSAIK CHECKS (aggregate) ================= */
  {
    const dsRows = daySheetCardProbe?.rows || [];
    const bentoPass = mosaikPresence.widgets === 5 && mosaikPresence.projectCards === 2 && mosaikPresence.kpis === 7 && mosaikPresence.bentoTasks === 3 && mosaikPresence.dsRows === 3 && dsRows.length === 3;
    const guardPass = guardedMixTotal === 0;
    addCheck('mosaik_additive', 'Mosaik-Guards: 0 mix-*-Elemente in Rail/Sidebar/Topbar/Composer/Kalenderraster/Toolbar/MobileNav; Bento nur additiv in Content-Bereichen',
      guardPass && bentoPass,
      `protectedMix=${guardedMixTotal}${guardedMixSamples.length ? ' ' + JSON.stringify(guardedMixSamples.slice(0, 3)) : ''}; presence widgets=${mosaikPresence.widgets}/5 projectCards=${mosaikPresence.projectCards}/2 kpis=${mosaikPresence.kpis}/7 bentoTasks=${mosaikPresence.bentoTasks}/3 dsRows=${mosaikPresence.dsRows}/3`,
      { guardedMixSamples, mosaikPresence });
    metrics.mosaikGuards = { protectedMix: guardedMixTotal, presence: mosaikPresence };
  }

  /* ================= 7. BUTTON PARITY vs layout-contract.json ================= */
  let parity = { status: 'SKIP', regions: [], summary: 'contract fehlt' };
  {
    let contractJson = null;
    try { contractJson = JSON.parse(fs.readFileSync(CONTRACT_FILE, 'utf8')); } catch (e) { contractJson = null; }
    const regionsAll = contractJson ? contractRegions(contractJson) : [];
    const regions = regionsAll.filter((r) => r.region);
    if (!contractJson || !regions.length) {
      addCheck('button_parity', 'Button-/Control-Parity gegen layout-contract.json', false, 'Contract fehlt oder keine kanonischen Regionen');
      parity = { status: 'FAIL', regions: [], summary: 'contract missing/empty' };
    } else {
      const deviations = findDocumentedDeviations(conceptText);
      const outRegions = [];
      const observedCache = {};
      for (const r of regions) {
        const map = CONTRACT_SCREEN_URL[r.regionRaw];
        const key = r.regionRaw;
        if (!map) { outRegions.push({ region: r.region, regionRaw: r.regionRaw, status: 'SKIP', note: 'keine Screen-Zuordnung' }); continue; }
        let obs = observedCache[key];
        if (!obs) {
          const { page, context, acc } = await fresh(map.vp, 'dark', map.url);
          obs = await page.evaluate(collectLabelsFn);
          obs.errors = accErrors(acc);
          observedCache[key] = obs;
          await closeFresh(page, acc);
        }
        // skip placeholder-only expected lists
        if (r.labels.every((l) => /^\[screenshot\]$/i.test(l))) {
          outRegions.push({ region: r.region, regionRaw: r.regionRaw, status: 'SKIP', expected: r.labels, missing: [], acceptedDeviations: [], note: 'nur [screenshot]-Platzhalter' });
          continue;
        }
        const cmp = compareLabelsToContract(r.labels, obs);
        const accepted = [], realMissing = [];
        for (const m of cmp.missing) {
          const dev = deviationMentions(deviations, m, r.region);
          if (dev) accepted.push({ label: m, reason: dev });
          else realMissing.push(m);
        }
        // forbidden new-layout-only handling: order violations only count when not documented
        const orderUnresolved = cmp.orderViolations.filter((v) => {
          const dev = deviationMentions(deviations, v.expected, r.region);
          if (dev) { accepted.push({ label: `${v.expected} (Reihenfolge)`, reason: dev }); return false; }
          return true;
        });
        const status = realMissing.length === 0 && orderUnresolved.length === 0 && obs.errors === 0 ? 'PASS' : 'FAIL';
        outRegions.push({ region: r.region, regionRaw: r.regionRaw, status, expectedCount: r.labels.length, expected: r.labels, missing: realMissing, acceptedDeviations: accepted, orderViolations: orderUnresolved, orderOk: orderUnresolved.length === 0, matches: cmp.matches.filter((m) => !m.missing).map((m) => `${m.expected}→${m.found}`) });
      }
      const evaluated = outRegions.filter((r) => r.status !== 'SKIP');
      const failed = evaluated.filter((r) => r.status !== 'PASS');
      parity = { status: failed.length === 0 ? 'PASS' : 'FAIL', regions: outRegions, failed: failed.map((f) => f.regionRaw), accepted: outRegions.flatMap((r) => (r.acceptedDeviations || []).map((a) => ({ region: r.regionRaw, ...a }))), summary: `${evaluated.length - failed.length}/${evaluated.length} Regionen ok; akzeptierte Abweichungen=${outRegions.reduce((s, r) => s + (r.acceptedDeviations?.length || 0), 0)}; FAIL: ${failed.map((f) => `${f.regionRaw}(${(f.missing || []).join(',') || 'order'})`).join(' | ') || '-'}` };
      addCheck('button_parity', 'Button-/Control-Parity gegen layout-contract.json (mit dokumentierten Abweichungen aus CONCEPT.md)',
        parity.status === 'PASS', parity.summary, { regions: outRegions });
    }
    metrics.buttonParity = parity.status;
    metrics.buttonParitySummary = parity.summary;
  }

  /* ================= 8. FINISH ================= */
  await browser.close().catch(() => {});
  await new Promise((r) => serverInfo.server.close(r));

  // finalize checks & metrics
  const failedChecks = checks.filter((c) => c.status === 'FAIL');
  const passedChecks = checks.filter((c) => c.status === 'PASS');
  const pendingChecks = checks.filter((c) => c.status === 'PENDING');
  const overall = failedChecks.length === 0 ? 'PASS' : 'FAIL';
  const finishedAt = new Date().toISOString();
  const durationMs = Date.now() - t0;
  metrics.totalLoads = totalLoads;
  metrics.totalChecks = checks.length;
  metrics.passed = passedChecks.length;
  metrics.failed = failedChecks.length;
  metrics.durationMs = durationMs;
  metrics.contrastMinRatio = contrastMin;

  const out = {
    slug: SLUG,
    item: 114,
    generatedAt: finishedAt,
    startedAt,
    durationMs,
    command: 'flock /tmp/omp-global-build.lock -c \'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-original-mosaik/verify.mjs\'',
    overall,
    summary: { total: checks.length, passed: passedChecks.length, failed: failedChecks.length, pending: pendingChecks.length },
    metrics,
    checks,
    interactions,
    parity: { status: parity.status, summary: parity.summary, regions: parity.regions },
    layoutInvariants: inv,
    loads: { count: loadResults.length, failed: loadsFailed, failures: allFailures.slice(0, 20) },
    environment: { node: process.version, browser: metrics.browser, chrome: findChrome(), viewports: Object.keys(VIEWPORTS), themes: THEMES, offline: true },
  };
  fs.writeFileSync(CHECKS_FILE, JSON.stringify(out, null, 2));

  // stdout summary
  console.log('=== Atelier × Original × Mosaik — verify ===');
  for (const c of checks) console.log(`${c.status === 'PASS' ? 'PASS' : c.status === 'PENDING' ? 'PEND' : 'FAIL'}  ${c.id.padEnd(28)} ${c.detail.slice(0, 240)}`);
  console.log(`--- Interaktionen: ${interactions.filter((i) => i.pass).length}/${interactions.length} ok`);
  for (const i of interactions.filter((x) => !x.pass)) console.log(`FAIL  ${i.id}: ${i.detail.slice(0, 600)}`);
  if (inv.some((i) => !i.pass)) for (const i of inv.filter((x) => !x.pass)) console.log(`FAIL  invariant ${i.id}: ${i.detail.slice(0, 500)}`);
  if (parity.status !== 'PASS') for (const r of parity.regions.filter((x) => x.status === 'FAIL')) console.log(`FAIL  parity ${r.regionRaw}: missing=${JSON.stringify(r.missing)} order=${JSON.stringify(r.orderViolations?.slice(0, 3))} accepted=${JSON.stringify(r.acceptedDeviations)}`);
  console.log(`OVERALL: ${overall} (${checks.length} Checks: ${passedChecks.length} PASS, ${failedChecks.length} FAIL; ${loadsFailed}/${totalLoads} Loads failed; ${durationMs} ms)`);
  if (overall !== 'PASS') process.exitCode = 1;
}

function shotCountMismatch(manifest, shots) {
  if (!manifest) return false;
  if (typeof manifest.screenshotCount === 'number') return manifest.screenshotCount !== shots.length;
  return false;
}

main().catch((e) => {
  console.error('FATAL verify.mjs:', e && e.stack ? e.stack : e);
  process.exit(1);
});
