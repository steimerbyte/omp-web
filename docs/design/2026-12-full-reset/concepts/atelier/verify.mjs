// Atelier — Browserprüfung (offline, Playwright-core + lokales Chrome for Testing).
// Aufruf: taskset -c 0,1 node verify.mjs
// Startet einen lokalen statischen Server auf 127.0.0.1 (ephemerer Port), öffnet alle
// Screens in 3 Viewports × 2 Themes, misst Overflow, Textkontrast, Touch-Ziele,
// reduzierte Bewegung, PNG-Maße und prüft die wichtigsten Interaktionen.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.ATELIER_CHROME || '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';
const VIEWPORTS = [
  { key: 'desktop', width: 1440, height: 900, mobile: false },
  { key: 'tablet', width: 1024, height: 768, mobile: false },
  { key: 'mobile', width: 390, height: 844, mobile: true }
];
const THEMES = ['dark', 'light'];
const SCREENS = ['chat', 'nav', 'calendar', 'settings'];
const EXPECTED_PNGS = [
  ['desktop-chat-dark.png', 1440, 900], ['desktop-chat-light.png', 1440, 900],
  ['desktop-nav-dark.png', 1440, 900], ['desktop-nav-light.png', 1440, 900],
  ['desktop-calendar-dark.png', 1440, 900], ['desktop-calendar-light.png', 1440, 900],
  ['desktop-settings-dark.png', 1440, 900], ['desktop-settings-light.png', 1440, 900],
  ['mobile-chat-dark.png', 390, 844], ['mobile-chat-light.png', 390, 844],
  ['mobile-calendar-dark.png', 390, 844], ['mobile-calendar-light.png', 390, 844]
];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml'
};

/* ---------- lokaler Server (nur 127.0.0.1) ---------- */
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); } catch { res.writeHead(400); res.end('bad'); return; }
  if (pathname === '/') pathname = '/index.html';
  const file = path.normalize(path.join(DIR, pathname));
  if (!file.startsWith(DIR + path.sep) && file !== DIR) { res.writeHead(403); res.end('forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = new URL(BASE).origin;

/* ---------- Farb-Helfer in Node (für Token-Kontraste) ---------- */
function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return { r: 0, g: 0, b: 0, a: 1 };
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
}
function lum(c) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}
function contrastRgb(a, b) {
  const L1 = Math.max(lum(a), lum(b)); const L2 = Math.min(lum(a), lum(b));
  return (L1 + 0.05) / (L2 + 0.05);
}
const TOKEN_PAIRS = [
  ['ink', 'paper'], ['ink', 'shelf'], ['ink', 'surface'], ['ink', 'surface-2'],
  ['ink-2', 'paper'], ['ink-2', 'surface'], ['ink-2', 'surface-2'],
  ['muted', 'paper'], ['muted', 'shelf'], ['muted', 'surface'], ['muted', 'surface-2'],
  ['accent', 'paper'], ['accent', 'surface'], ['accent', 'shelf'], ['accent', 'accent-soft'],
  ['accent-strong', 'paper'], ['on-accent', 'accent'], ['on-accent', 'accent-strong'],
  ['indigo', 'indigo-soft'], ['indigo', 'paper'], ['ink', 'indigo-soft'],
  ['sage', 'sage-soft'], ['sage', 'paper'], ['ink', 'sage-soft'],
  ['amber', 'amber-soft'], ['amber', 'paper'], ['ink', 'amber-soft'],
  ['ink', 'today'], ['muted', 'today'], ['danger', 'paper'],
  ['focus', 'paper'], ['focus', 'surface']
];

/* ---------- Browser-Messfunktion (läuft in der Seite) ---------- */
function collectAll(opts) {
  const mobile = !!opts.mobile;
  const parseColor = (str) => {
    if (!str) return null;
    const m = String(str).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const composite = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: Math.min(1, bg.a + fg.a * (1 - bg.a))
  });
  const lum2 = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio2 = (a, b) => {
    const L1 = Math.max(lum2(a), lum2(b)); const L2 = Math.min(lum2(a), lum2(b));
    return (L1 + 0.05) / (L2 + 0.05);
  };
  const rootStyle = getComputedStyle(document.documentElement);
  const rootBg = parseColor(getComputedStyle(document.body).backgroundColor) || parseColor(rootStyle.backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
  const bgFor = (el) => {
    const layers = [];
    let node = el;
    while (node && node.nodeType === 1) {
      const cs = getComputedStyle(node);
      const c = parseColor(cs.backgroundColor);
      if (c && c.a > 0) layers.push(c);
      if (c && c.a >= 0.999) break;
      node = node.parentElement;
    }
    let bg = rootBg.a >= 0.999 ? rootBg : { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i -= 1) bg = composite(layers[i], bg);
    return bg;
  };

  /* Overflow */
  const vw = window.innerWidth;
  const docOverflow = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const bodyOverflow = Math.max(0, document.body.scrollWidth - document.body.clientWidth);
  const mainEl = document.getElementById('main');
  const mainOverflow = mainEl ? Math.max(0, mainEl.scrollWidth - mainEl.clientWidth) : 0;
  const overflowing = [];
  const skipClosest = '.library, .drawer-scrim, .skip-link, .toast, .mobile-top, .composer-dock';
  const inHorizontalScroller = (el) => {
    let n = el.parentElement;
    while (n && n !== document.body && n !== document.documentElement) {
      if (n !== mainEl) {
        const s = getComputedStyle(n);
        if (s.overflowX === 'auto' || s.overflowX === 'scroll') return true;
      }
      n = n.parentElement;
    }
    return false;
  };
  document.querySelectorAll('body *').forEach((el) => {
    if (['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE'].includes(el.tagName)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
    if (el.closest('[hidden]')) return;
    if (el.closest(skipClosest)) return;
    if (inHorizontalScroller(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    if (r.right > vw + 1 || r.left < -1) {
      overflowing.push({
        tag: el.tagName.toLowerCase(), cls: String(el.getAttribute('class') || '').slice(0, 54),
        left: Math.round(r.left), right: Math.round(r.right), text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 34)
      });
    }
  });

  /* Textkontrast */
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let checked = 0;
  let minAny = null; let minNormal = null; let minLarge = null;
  const contrastViolations = [];
  const bump = (cur, info) => (!cur || info.ratio < cur.ratio ? info : cur);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el) continue;
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE'].includes(el.tagName)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    if (el.closest('[hidden]') || el.closest('.skip-link') || el.closest('.sr-only')) continue;
    const rects = el.getClientRects();
    if (!rects.length) continue;
    let anyRect = false;
    for (let i = 0; i < rects.length; i += 1) if (rects[i].width >= 2 && rects[i].height >= 2) { anyRect = true; break; }
    if (!anyRect) continue;
    if (parseFloat(cs.fontSize) === 0) continue;
    const fgRaw = parseColor(cs.color);
    if (!fgRaw || fgRaw.a === 0) continue;
    const bg = bgFor(el);
    const fg = composite(fgRaw, bg);
    const ratio = ratio2(fg, bg);
    const fontSize = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);
    const required = isLarge ? 3 : 4.5;
    const info = {
      text: text.slice(0, 44), ratio: Math.round(ratio * 100) / 100, required,
      fontSize: Math.round(fontSize * 10) / 10, weight,
      color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
      tag: el.tagName.toLowerCase(), cls: String(el.getAttribute('class') || '').slice(0, 44)
    };
    checked += 1;
    minAny = bump(minAny, info);
    if (isLarge) minLarge = bump(minLarge, info); else minNormal = bump(minNormal, info);
    if (ratio + 0.005 < required) contrastViolations.push(info);
  }

  /* Touch-Ziele (nur mobil) */
  let touch = null;
  if (mobile) {
    const controls = Array.from(document.querySelectorAll('button, a[href], input, select, textarea, label[for], [role="button"], [tabindex="0"]'));
    let touchChecked = 0; let minW = Infinity; let minH = Infinity;
    const touchViolations = [];
    const smallest = [];
    for (const el of controls) {
      if (el.closest('[hidden]') || el.closest('.skip-link')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (el.tagName === 'A' && cs.display === 'inline') continue; // Textlinks inline ausgenommen
      touchChecked += 1;
      const w = Math.round(r.width * 10) / 10; const h = Math.round(r.height * 10) / 10;
      minW = Math.min(minW, w); minH = Math.min(minH, h);
      const info = {
        tag: el.tagName.toLowerCase(), id: el.id || '', cls: String(el.getAttribute('class') || '').slice(0, 44),
        w, h, text: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)
      };
      if (w < 43.5 || h < 43.5) touchViolations.push(info);
      else if (w < 46 || h < 46) smallest.push(info);
    }
    touch = { checked: touchChecked, violations: touchViolations, minWidth: Number.isFinite(minW) ? minW : 0, minHeight: Number.isFinite(minH) ? minH : 0, nearMinimum: smallest.slice(0, 8) };
  }

  /* Motion-Probe */
  const parseDur = (s) => Math.max(...String(s || '0s').split(',').map((x) => {
    x = x.trim();
    if (x.endsWith('ms')) return parseFloat(x) || 0;
    if (x.endsWith('s')) return (parseFloat(x) || 0) * 1000;
    return parseFloat(x) || 0;
  }));
  const activeSec = document.querySelector('.screen.is-active') || document.querySelector('.screen:not([hidden])');
  const reveal = activeSec ? activeSec.querySelector('.reveal') : null;
  const composer = document.querySelector('.composer');
  const liveDot = document.querySelector('.live-dot');
  let revealAnim = reveal ? parseDur(getComputedStyle(reveal).animationDuration) : 0;
  if (!revealAnim && activeSec) {
    activeSec.classList.add('is-entering');
    if (reveal) revealAnim = parseDur(getComputedStyle(reveal).animationDuration);
    activeSec.classList.remove('is-entering');
  }
  const motion = {
    revealAnimationDurationMs: revealAnim,
    composerTransitionDurationMs: composer ? parseDur(getComputedStyle(composer).transitionDuration) : 0,
    liveDotAnimationDurationMs: liveDot ? parseDur(getComputedStyle(liveDot).animationDuration) : 0
  };

  return {
    screen: document.body.dataset.screen || '',
    theme: document.documentElement.getAttribute('data-theme') || '',
    overflow: { docOverflow, bodyOverflow, mainOverflow, overflowing: overflowing.slice(0, 8), overflowingCount: overflowing.length },
    contrast: {
      checked, min: minAny, minNormal, minLarge,
      violationsCount: contrastViolations.length, violations: contrastViolations.slice(0, 12)
    },
    touch, motion,
    fontsReady: document.fonts.status,
    activeScreenHidden: document.querySelectorAll('.screen:not([hidden])').length !== 1
  };
}

/* ---------- Browser starten ---------- */
const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1']
});
const browserVersion = await browser.version();

const allRequests = [];
const externalRequests = [];
const failedRequests = [];
const consoleErrors = [];
const pageErrors = [];
const matrix = [];
const failures = [];
let textNodesChecked = 0;
let minAny = null; let minNormal = null; let minLarge = null;
const contrastViolations = [];
let touchChecked = 0; let touchViolationsAll = [];
let minTouchW = Infinity; let minTouchH = Infinity; let touchNearMin = [];
let maxDocOverflow = 0; let totalOverflowCases = 0;
let fontCheck = null;
let normalMotion = null;
const reducedMotionChecks = [];

const attachLogging = (page) => {
  page.on('request', (req) => {
    const url = req.url();
    allRequests.push(url);
    const ok = url.startsWith('data:') || url.startsWith('blob:') || url.startsWith(ORIGIN + '/');
    if (!ok) externalRequests.push({ url, resourceType: req.resourceType(), page: page.url() });
  });
  page.on('requestfailed', (req) => failedRequests.push({ url: req.url(), failure: req.failure() ? req.failure().errorText : 'unknown' }));
  page.on('response', (res) => { if (res.status() >= 400) failedRequests.push({ url: res.url(), status: res.status() }); });
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ text: msg.text(), page: page.url() }); });
  page.on('pageerror', (err) => pageErrors.push({ text: String(err), page: page.url() }));
};

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1,
      isMobile: vp.mobile, hasTouch: vp.mobile, colorScheme: theme, reducedMotion: 'no-preference'
    });
    const page = await context.newPage();
    attachLogging(page);
    for (const screen of SCREENS) {
      const before = { ext: externalRequests.length, failed: failedRequests.length, console: consoleErrors.length, page: pageErrors.length };
      await page.goto(`${BASE}/index.html?screen=${screen}&theme=${theme}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(750);
      // Stabile Endzustände messen: endliche CSS-Transitions/-Animationen (z. B. Bereichswechsel 220 ms) abwarten; Endlos-Puls ausgenommen.
      await page.waitForFunction(() => {
        const anims = document.getAnimations ? document.getAnimations() : [];
        return !anims.some((a) => {
          const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
          return timing && timing.iterations !== Infinity && (a.playState === 'running' || a.playState === 'pending');
        });
      }, { timeout: 2500 }).catch(() => {});
      const m = await page.evaluate(collectAll, { mobile: vp.mobile });
      const row = {
        viewport: `${vp.width}x${vp.height}`, viewportKey: vp.key, theme, screen,
        bodyScreen: m.screen, bodyTheme: m.theme,
        overflowPx: { doc: m.overflow.docOverflow, body: m.overflow.bodyOverflow, main: m.overflow.mainOverflow, count: m.overflow.overflowingCount },
        overflowElements: m.overflow.overflowing,
        contrast: { checked: m.contrast.checked, min: m.contrast.min ? m.contrast.min.ratio : null, violations: m.contrast.violationsCount },
        touch: m.touch ? { checked: m.touch.checked, violations: m.touch.violations.length, minWidth: m.touch.minWidth, minHeight: m.touch.minHeight } : null,
        motion: m.motion,
        errors: {
          externalRequests: externalRequests.length - before.ext,
          failedRequests: failedRequests.length - before.failed,
          consoleErrors: consoleErrors.length - before.console,
          pageErrors: pageErrors.length - before.page
        }
      };
      matrix.push(row);
      if (m.screen !== screen || m.theme !== theme) failures.push({ type: 'state-mismatch', where: row.viewport + '/' + theme + '/' + screen, expected: `${screen}/${theme}`, got: `${m.screen}/${m.theme}` });
      if (m.overflow.docOverflow > 0 || m.overflow.bodyOverflow > 0 || m.overflow.mainOverflow > 0 || m.overflow.overflowingCount > 0) {
        totalOverflowCases += 1;
        failures.push({ type: 'overflow', where: row.viewport + '/' + theme + '/' + screen, detail: row.overflowPx, elements: m.overflow.overflowing.slice(0, 3) });
      }
      maxDocOverflow = Math.max(maxDocOverflow, m.overflow.docOverflow, m.overflow.bodyOverflow, m.overflow.mainOverflow);
      textNodesChecked += m.contrast.checked;
      if (m.contrast.min) {
        const info = Object.assign({ where: row.viewport + '/' + theme + '/' + screen }, m.contrast.min);
        if (!minAny || info.ratio < minAny.ratio) minAny = info;
      }
      if (m.contrast.minNormal) {
        const info = Object.assign({ where: row.viewport + '/' + theme + '/' + screen }, m.contrast.minNormal);
        if (!minNormal || info.ratio < minNormal.ratio) minNormal = info;
      }
      if (m.contrast.minLarge) {
        const info = Object.assign({ where: row.viewport + '/' + theme + '/' + screen }, m.contrast.minLarge);
        if (!minLarge || info.ratio < minLarge.ratio) minLarge = info;
      }
      if (m.contrast.violationsCount > 0) {
        m.contrast.violations.forEach((v) => contrastViolations.push(Object.assign({ where: row.viewport + '/' + theme + '/' + screen }, v)));
        failures.push({ type: 'contrast', where: row.viewport + '/' + theme + '/' + screen, count: m.contrast.violationsCount, examples: m.contrast.violations.slice(0, 3) });
      }
      if (m.touch) {
        touchChecked += m.touch.checked;
        minTouchW = Math.min(minTouchW, m.touch.minWidth);
        minTouchH = Math.min(minTouchH, m.touch.minHeight);
        touchNearMin.push(...m.touch.nearMinimum.map((t) => Object.assign({ where: row.viewport + '/' + theme + '/' + screen }, t)));
        if (m.touch.violations.length) {
          m.touch.violations.forEach((v) => touchViolationsAll.push(Object.assign({ where: row.viewport + '/' + theme + '/' + screen }, v)));
          failures.push({ type: 'touch-target', where: row.viewport + '/' + theme + '/' + screen, count: m.touch.violations.length, examples: m.touch.violations.slice(0, 4) });
        }
      }
      if (vp.key === 'desktop' && theme === 'dark' && screen === 'chat') {
        normalMotion = m.motion;
        fontCheck = await page.evaluate(() => ({
          interReady: document.fonts.check('16px Inter'),
          geistMonoReady: document.fonts.check('16px "Geist Mono"'),
          status: document.fonts.status,
          loadedFaces: Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`),
          titleFontFamily: getComputedStyle(document.querySelector('.chat-title')).fontFamily,
          serifAvailableP052: document.fonts.check('16px P052')
        }));
      }
    }

    /* Prefers-reduced-motion: Chat-Screen mit emuliertem Reduce */
    await page.goto(`${BASE}/index.html?screen=chat&theme=${theme}`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(80);
    const rm = await page.evaluate(() => {
      const parseDur = (s) => Math.max(...String(s || '0s').split(',').map((x) => {
        x = x.trim();
        if (x.endsWith('ms')) return parseFloat(x) || 0;
        if (x.endsWith('s')) return (parseFloat(x) || 0) * 1000;
        return parseFloat(x) || 0;
      }));
      const els = ['.reveal', '.composer', '.live-dot', '.brand-mark', '.cal-day', '.btn', '.event-pill'].map((sel) => document.querySelector(sel)).filter(Boolean);
      let maxAnim = 0; let maxTrans = 0;
      els.forEach((el) => {
        const cs = getComputedStyle(el);
        maxAnim = Math.max(maxAnim, parseDur(cs.animationDuration));
        maxTrans = Math.max(maxTrans, parseDur(cs.transitionDuration));
      });
      return { matches: matchMedia('(prefers-reduced-motion: reduce)').matches, elementsChecked: els.length, maxAnimationDurationMs: maxAnim, maxTransitionDurationMs: maxTrans };
    });
    reducedMotionChecks.push(Object.assign({ viewport: `${vp.width}x${vp.height}`, theme }, rm));
    if (!rm.matches || rm.maxAnimationDurationMs > 1 || rm.maxTransitionDurationMs > 1) {
      failures.push({ type: 'reduced-motion', where: `${vp.width}x${vp.height}/${theme}`, detail: rm });
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await context.close();
  }
}

/* ---------- Interaktionen ---------- */
const interactions = [];
const runInteraction = async (name, fn) => {
  try {
    const detail = await fn();
    interactions.push({ name, pass: true, detail: detail || null });
  } catch (err) {
    interactions.push({ name, pass: false, error: String(err && err.message ? err.message : err) });
    failures.push({ type: 'interaction', where: name, error: String(err && err.message ? err.message : err) });
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openPage(viewport, theme, screen, opts = {}) {
  const mobile = viewport === 'mobile';
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1,
    isMobile: mobile, hasTouch: mobile, colorScheme: theme, reducedMotion: 'no-preference'
  });
  const page = await context.newPage();
  if (opts.track !== false) attachLogging(page);
  await page.goto(`${BASE}/index.html?screen=${screen}&theme=${theme}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  return { context, page };
}

{
  const { context, page } = await openPage('desktop', 'dark', 'chat');
  await runInteraction('palette_shortcut_open_focus_input', async () => {
    await page.keyboard.press('Control+K');
    await page.waitForTimeout(120);
    const open = await page.locator('#palette-overlay').isVisible();
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
    assert(open, 'Palette nicht sichtbar nach Ctrl+K');
    assert(focused === 'palette-input', 'Fokus liegt nicht im Paletten-Eingabefeld: ' + focused);
    return { open, focused };
  });
  await runInteraction('palette_filter_kalender', async () => {
    await page.locator('#palette-input').fill('kalender');
    await page.waitForTimeout(60);
    const visibleLabels = await page.evaluate(() => Array.from(document.querySelectorAll('#palette-list .cmd-btn')).filter((b) => !b.hidden).map((b) => b.querySelector('.cmd-label').textContent));
    assert(visibleLabels.length === 1 && visibleLabels[0].includes('Kalender'), 'Filter lieferte unerwartete Befehle: ' + JSON.stringify(visibleLabels));
    return { visibleLabels };
  });
  await runInteraction('palette_enter_opens_calendar', async () => {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(180);
    const state = await page.evaluate(() => ({
      overlayHidden: document.getElementById('palette-overlay').hidden,
      activeScreen: document.body.dataset.screen,
      calendarHidden: document.getElementById('screen-calendar').hidden,
      focusId: document.activeElement && document.activeElement.id
    }));
    assert(state.overlayHidden && state.activeScreen === 'calendar' && !state.calendarHidden, 'Kalender wurde nicht geöffnet: ' + JSON.stringify(state));
    assert(state.focusId === 'calendar-title', 'Fokus nicht auf Kalender-Überschrift: ' + state.focusId);
    return state;
  });
  await runInteraction('palette_escape_restores_focus', async () => {
    await page.locator('#calendar-title').focus();
    await page.keyboard.press('Control+K');
    await page.waitForTimeout(100);
    assert(await page.locator('#palette-overlay').isVisible(), 'Palette nicht geöffnet');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const st = await page.evaluate(() => ({ hidden: document.getElementById('palette-overlay').hidden, focusId: document.activeElement && document.activeElement.id, mainInert: document.getElementById('main').inert }));
    assert(st.hidden && st.focusId === 'calendar-title' && !st.mainInert, 'Escape schließt Palette/Fokus nicht korrekt: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('calendar_next_prev_month', async () => {
    await page.locator('#cal-next').click();
    await page.waitForTimeout(80);
    const jan = await page.locator('#cal-month-title').textContent();
    await page.locator('#cal-prev').click();
    await page.waitForTimeout(80);
    const dec = await page.locator('#cal-month-title').textContent();
    assert(jan === 'Januar 2027' && dec === 'Dezember 2026', `Monatswechsel falsch: ${jan} / ${dec}`);
    return { next: jan, prev: dec };
  });
  await runInteraction('calendar_select_day_updates_agenda', async () => {
    await page.locator('.cal-day[data-date="2026-12-22"]').click();
    await page.waitForTimeout(80);
    const st = await page.evaluate(() => ({
      agendaTitle: document.getElementById('agenda-date-title').textContent,
      agendaCount: document.getElementById('agenda-count').textContent,
      pressed: document.querySelector('.cal-day[data-date="2026-12-22"]').getAttribute('aria-pressed'),
      focusDate: document.activeElement && document.activeElement.getAttribute('data-date')
    }));
    assert(st.agendaTitle === 'Di, 22. Dez' && st.agendaCount === '1 Termin' && st.pressed === 'true', 'Tagesauswahl aktualisiert Agenda nicht: ' + JSON.stringify(st));
    assert(st.focusDate === '2026-12-22', 'Fokus bleibt nicht auf Tagesknopf');
    return st;
  });
  await runInteraction('event_dialog_open_escape_restores_focus', async () => {
    await page.locator('#agenda-list [data-event-id="e4"]').click();
    await page.waitForTimeout(100);
    const open = await page.locator('#event-dialog').isVisible();
    const title = await page.locator('#ev-title').textContent();
    const focusInDialog = await page.evaluate(() => document.getElementById('event-dialog').contains(document.activeElement));
    assert(open && title === 'Sprint-Planung' && focusInDialog, `Event-Dialog nicht korrekt: open=${open}, title=${title}, focus=${focusInDialog}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    const st = await page.evaluate(() => ({
      hidden: document.getElementById('event-dialog').hidden,
      focusEvent: document.activeElement && document.activeElement.getAttribute('data-event-id'),
      mainInert: document.getElementById('main').inert
    }));
    assert(st.hidden && st.focusEvent === 'e4' && !st.mainInert, 'Escape schließt Event-Dialog nicht korrekt: ' + JSON.stringify(st));
    return { title, restoredFocusEvent: st.focusEvent };
  });
  await runInteraction('event_dialog_zum_tag_selects_date', async () => {
    await page.locator('.cal-day[data-date="2026-12-21"]').click();
    await page.waitForTimeout(80);
    await page.locator('#agenda-list [data-event-id="e1"]').click();
    await page.waitForTimeout(90);
    await page.locator('#ev-day-btn').click();
    await page.waitForTimeout(120);
    const st = await page.evaluate(() => ({
      dialogHidden: document.getElementById('event-dialog').hidden,
      agendaTitle: document.getElementById('agenda-date-title').textContent,
      pressed: document.querySelector('.cal-day[data-date="2026-12-21"]').getAttribute('aria-pressed'),
      focusDate: document.activeElement && document.activeElement.getAttribute('data-date')
    }));
    assert(st.dialogHidden && st.agendaTitle.startsWith('Heute · Mo, 21. Dez') && st.pressed === 'true' && st.focusDate === '2026-12-21', 'Zum Tag springt nicht korrekt: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('calendar_new_event_draft_dialog', async () => {
    await page.locator('#btn-new-event').click();
    await page.waitForTimeout(100);
    const title = await page.locator('#ev-title').textContent();
    const open = await page.locator('#event-dialog').isVisible();
    await page.locator('#ev-close-btn').click();
    await page.waitForTimeout(100);
    const agendaCount = await page.locator('#agenda-count').textContent();
    const focusId = await page.evaluate(() => document.activeElement && document.activeElement.id);
    assert(open && title === 'Neuer Termin' && agendaCount === '4 Termine' && focusId === 'btn-new-event', `Neuer Termin fehlerhaft: open=${open}, title=${title}, count=${agendaCount}, focus=${focusId}`);
    return { title, agendaCount, restoredFocus: focusId };
  });
  await runInteraction('theme_toggle_header', async () => {
    await page.locator('.library [data-theme-toggle]').click();
    await page.waitForTimeout(80);
    const dark = await page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), label: document.querySelector('.library [data-theme-toggle]').getAttribute('aria-label') }));
    await page.locator('.library [data-theme-toggle]').click();
    await page.waitForTimeout(80);
    const light = await page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), label: document.querySelector('.library [data-theme-toggle]').getAttribute('aria-label') }));
    assert(dark.theme === 'light' && dark.label.includes('Nachtstudio') && light.theme === 'dark' && light.label.includes('hellem Papier'), 'Theme-Umschalter fehlerhaft: ' + JSON.stringify({ dark, light }));
    return { switchedToLight: dark, switchedBack: light };
  });
  await context.close();
}

{
  const { context, page } = await openPage('desktop', 'light', 'settings');
  await runInteraction('settings_theme_segmented_buttons', async () => {
    await page.locator('[data-set-theme="dark"]').click();
    await page.waitForTimeout(70);
    const dark = await page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), darkPressed: document.querySelector('[data-set-theme="dark"]').getAttribute('aria-pressed'), lightPressed: document.querySelector('[data-set-theme="light"]').getAttribute('aria-pressed'), saved: document.getElementById('saved-state').textContent }));
    await page.locator('[data-set-theme="light"]').click();
    await page.waitForTimeout(70);
    const light = await page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), lightPressed: document.querySelector('[data-set-theme="light"]').getAttribute('aria-pressed') }));
    assert(dark.theme === 'dark' && dark.darkPressed === 'true' && dark.lightPressed === 'false' && dark.saved.includes('Gespeichert') && light.theme === 'light' && light.lightPressed === 'true', 'Theme-Segment fehlerhaft: ' + JSON.stringify({ dark, light }));
    return { dark, light };
  });
  await runInteraction('settings_serif_toggle', async () => {
    await page.locator('.switch:has(#switch-serif)').click();
    await page.waitForTimeout(70);
    const on = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('sans-display'), checked: document.getElementById('switch-serif').checked }));
    await page.locator('.switch:has(#switch-serif)').click();
    await page.waitForTimeout(70);
    const off = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('sans-display'), checked: document.getElementById('switch-serif').checked }));
    assert(on.cls && !on.checked && !off.cls && off.checked, 'Serifen-Schalter fehlerhaft: ' + JSON.stringify({ on, off }));
    return { on, off };
  });
  await runInteraction('settings_motion_toggle_reduce_motion', async () => {
    await page.locator('.switch:has(#switch-motion)').click();
    await page.waitForTimeout(120);
    const st = await page.evaluate(() => {
      const parseDur = (s) => Math.max(...String(s || '0s').split(',').map((x) => { x = x.trim(); if (x.endsWith('ms')) return parseFloat(x) || 0; if (x.endsWith('s')) return (parseFloat(x) || 0) * 1000; return parseFloat(x) || 0; }));
      const els = ['.reveal', '.btn', '.switch-track', '.composer'].map((s) => document.querySelector(s)).filter(Boolean);
      let a = 0; let t = 0;
      els.forEach((el) => { const cs = getComputedStyle(el); a = Math.max(a, parseDur(cs.animationDuration)); t = Math.max(t, parseDur(cs.transitionDuration)); });
      return { cls: document.documentElement.classList.contains('reduce-motion'), checked: document.getElementById('switch-motion').checked, maxAnim: a, maxTrans: t };
    });
    await page.locator('.switch:has(#switch-motion)').click();
    await page.waitForTimeout(70);
    assert(st.cls && st.checked && st.maxAnim <= 1 && st.maxTrans <= 1, 'Reduzierte Bewegung per Schalter fehlerhaft: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('settings_index_focus_section', async () => {
    await page.locator('[data-index-target="set-accounts"]').click();
    await page.waitForTimeout(150);
    const st = await page.evaluate(() => ({
      focusId: document.activeElement && document.activeElement.id,
      current: document.querySelector('[data-index-target="set-accounts"]').getAttribute('aria-current')
    }));
    assert(st.focusId === 'set-accounts' && st.current === 'true', 'Inhaltsindex springt nicht korrekt: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('quick_phrase_inserts_into_composer', async () => {
    const phrase = await page.locator('[data-phrase]').first().getAttribute('data-phrase');
    await page.locator('[data-phrase]').first().click();
    await page.waitForTimeout(180);
    const st = await page.evaluate(() => ({
      screen: document.body.dataset.screen,
      value: document.getElementById('composer-input').value,
      focusId: document.activeElement && document.activeElement.id
    }));
    assert(st.screen === 'chat' && st.value === phrase && st.focusId === 'composer-input', 'Quick Phrase landet nicht im Composer: ' + JSON.stringify(st));
    return { phrase, screen: st.screen, focusId: st.focusId };
  });
  await runInteraction('composer_send_appends_turn', async () => {
    const before = await page.locator('.turn-user-new').count();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(180);
    const st = await page.evaluate(() => ({
      beforeCount: 0,
      count: document.querySelectorAll('.turn-user-new').length,
      value: document.getElementById('composer-input').value,
      toastVisible: !document.getElementById('toast').hidden,
      lastText: document.querySelector('.turn-user-new .user-note') ? document.querySelector('.turn-user-new .user-note').textContent : ''
    }));
    assert(st.count === before + 1 && st.value === '' && st.toastVisible, 'Composer-Senden fehlerhaft: ' + JSON.stringify(st));
    return { count: st.count, toastVisible: st.toastVisible, lastText: st.lastText.slice(0, 60) };
  });
  await runInteraction('composer_tools_cycle_and_think_toggle', async () => {
    const t0 = await page.locator('#tool-label').textContent();
    await page.locator('#btn-tools').click();
    await page.waitForTimeout(60);
    const t1 = await page.locator('#tool-label').textContent();
    const think0 = await page.locator('#btn-think').getAttribute('aria-pressed');
    await page.locator('#btn-think').click();
    await page.waitForTimeout(60);
    const think1 = await page.locator('#btn-think').getAttribute('aria-pressed');
    assert(t0 !== t1 && think0 !== think1, `Tool/Denken-Schalter fehlerhaft: ${t0} -> ${t1}, aria-pressed ${think0} -> ${think1}`);
    return { tools: [t0, t1], think: [think0, think1] };
  });
  await context.close();
}

{
  const { context, page } = await openPage('mobile', 'dark', 'chat');
  await runInteraction('mobile_drawer_open_focus_and_inert', async () => {
    await page.locator('#btn-menu').click();
    await page.waitForTimeout(320);
    const st = await page.evaluate(() => {
      const lib = document.getElementById('library');
      return {
        openClass: document.body.classList.contains('drawer-open'),
        visibility: getComputedStyle(lib).visibility,
        focusClose: document.activeElement && document.activeElement.hasAttribute('data-close-drawer'),
        mainInert: document.getElementById('main').inert,
        expanded: document.getElementById('btn-menu').getAttribute('aria-expanded'),
        scrimVisible: !document.getElementById('drawer-scrim').hidden
      };
    });
    assert(st.openClass && st.visibility === 'visible' && st.focusClose && st.mainInert && st.expanded === 'true' && st.scrimVisible, 'Drawer öffnet nicht korrekt: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('mobile_drawer_focus_trap_shift_tab', async () => {
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(80);
    const st = await page.evaluate(() => ({ inLibrary: document.getElementById('library').contains(document.activeElement), isClose: document.activeElement && document.activeElement.hasAttribute('data-close-drawer'), label: document.activeElement && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim().slice(0, 30)) }));
    assert(st.inLibrary && !st.isClose, 'Fokusfalle im Drawer greift nicht: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('mobile_drawer_escape_closes_restores_focus', async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(320);
    const st = await page.evaluate(() => ({
      openClass: document.body.classList.contains('drawer-open'),
      visibility: getComputedStyle(document.getElementById('library')).visibility,
      focusId: document.activeElement && document.activeElement.id,
      mainInert: document.getElementById('main').inert,
      expanded: document.getElementById('btn-menu').getAttribute('aria-expanded')
    }));
    assert(!st.openClass && st.visibility === 'hidden' && st.focusId === 'btn-menu' && !st.mainInert && st.expanded === 'false', 'Drawer schließt per Escape nicht korrekt: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('mobile_drawer_navigation_closes_and_focuses_heading', async () => {
    await page.locator('#btn-menu').click();
    await page.waitForTimeout(300);
    await page.locator('.library .area-btn[data-goto="calendar"]').click();
    await page.waitForTimeout(220);
    const st = await page.evaluate(() => ({
      openClass: document.body.classList.contains('drawer-open'),
      activeScreen: document.body.dataset.screen,
      focusId: document.activeElement && document.activeElement.id,
      calendarHidden: document.getElementById('screen-calendar').hidden,
      mainInert: document.getElementById('main').inert
    }));
    assert(!st.openClass && st.activeScreen === 'calendar' && !st.calendarHidden && st.focusId === 'calendar-title' && !st.mainInert, 'Drawer-Navigation fehlerhaft: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('mobile_drawer_scrim_click_closes', async () => {
    await page.locator('#btn-menu').click();
    await page.waitForTimeout(300);
    await page.mouse.click(370, 400);
    await page.waitForTimeout(320);
    const st = await page.evaluate(() => ({ openClass: document.body.classList.contains('drawer-open'), focusId: document.activeElement && document.activeElement.id, expanded: document.getElementById('btn-menu').getAttribute('aria-expanded') }));
    assert(!st.openClass && st.focusId === 'btn-menu' && st.expanded === 'false', 'Scrim-Klick schließt Drawer nicht: ' + JSON.stringify(st));
    return st;
  });
  await runInteraction('mobile_calendar_day_and_event_dialog', async () => {
    // Vorheriger Test endet auf dem Kalender; falls nicht, per Befehlspalette wechseln.
    const active0 = await page.evaluate(() => document.body.dataset.screen);
    if (active0 !== 'calendar') {
      await page.keyboard.press('Control+K');
      await page.locator('#palette-input').fill('kalender');
      await page.waitForTimeout(60);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
    }
    const day = page.locator('.cal-day[data-date="2026-12-22"]');
    await day.scrollIntoViewIfNeeded();
    await day.click();
    await page.waitForTimeout(120);
    const agendaTitle = await page.locator('#agenda-date-title').textContent();
    await page.locator('#agenda-list [data-event-id="e4"]').click();
    await page.waitForTimeout(160);
    const open = await page.locator('#event-dialog').isVisible();
    const title = await page.locator('#ev-title').textContent();
    await page.locator('#ev-close-btn').click();
    await page.waitForTimeout(160);
    assert(agendaTitle === 'Di, 22. Dez' && open && title === 'Sprint-Planung', 'Mobiler Kalender/Dialog fehlerhaft: ' + JSON.stringify({ agendaTitle, open, title }));
    return { agendaTitle, dialogTitle: title };
  });
  await context.close();
}

/* ---------- PNG-Prüfung ---------- */
const pngDir = path.join(DIR, 'png');
const actualPngFiles = fs.existsSync(pngDir) ? fs.readdirSync(pngDir).filter((f) => f.endsWith('.png')).sort() : [];
const pngChecks = [];
for (const [file, expW, expH] of EXPECTED_PNGS) {
  const full = path.join(pngDir, file);
  if (!fs.existsSync(full)) {
    pngChecks.push({ file: 'png/' + file, exists: false, expected: { width: expW, height: expH } });
    failures.push({ type: 'png-missing', file });
    continue;
  }
  const buf = fs.readFileSync(full);
  const sig = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  const width = buf.readUInt32BE(16); const height = buf.readUInt32BE(20);
  const ok = sig && width === expW && height === expH;
  pngChecks.push({ file: 'png/' + file, exists: true, width, height, bytes: buf.length, expected: { width: expW, height: expH }, match: ok });
  if (!ok) failures.push({ type: 'png-dimension', file, width, height, expected: { width: expW, height: expH }, pngSignature: sig });
}
const unexpectedPngs = actualPngFiles.filter((f) => !EXPECTED_PNGS.some(([e]) => e === f));
if (unexpectedPngs.length) failures.push({ type: 'png-unexpected', files: unexpectedPngs });

/* ---------- Token-Kontraste aus den echten CSS-Variablen ---------- */
const tokenContrast = {};
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/index.html?screen=chat&theme=dark`, { waitUntil: 'load' });
  for (const theme of THEMES) {
    const tokens = await page.evaluate((t) => {
      document.documentElement.setAttribute('data-theme', t);
      const cs = getComputedStyle(document.documentElement);
      const names = ['paper', 'shelf', 'surface', 'surface-2', 'surface-3', 'ink', 'ink-2', 'muted', 'line', 'accent', 'accent-strong', 'accent-soft', 'on-accent', 'indigo', 'indigo-soft', 'sage', 'sage-soft', 'amber', 'amber-soft', 'danger', 'today', 'today-wash', 'focus'];
      const out = {};
      names.forEach((n) => { out[n] = cs.getPropertyValue('--' + n).trim(); });
      return out;
    }, theme);
    const pairs = {};
    for (const [fg, bg] of TOKEN_PAIRS) {
      pairs[`${fg} / ${bg}`] = Math.round(contrastRgb(hexToRgb(tokens[fg]), hexToRgb(tokens[bg])) * 100) / 100;
    }
    tokenContrast[theme] = { tokens, pairs };
  }
  await context.close();
}

/* ---------- Netzwerk-/Konsolenlogik auswerten ---------- */
if (externalRequests.length) failures.push({ type: 'external-requests', count: externalRequests.length, examples: externalRequests.slice(0, 5) });
if (failedRequests.length) failures.push({ type: 'failed-requests', count: failedRequests.length, examples: failedRequests.slice(0, 5) });
if (consoleErrors.length) failures.push({ type: 'console-errors', count: consoleErrors.length, examples: consoleErrors.slice(0, 5) });
if (pageErrors.length) failures.push({ type: 'page-errors', count: pageErrors.length, examples: pageErrors.slice(0, 5) });
if (!fontCheck || !fontCheck.interReady || !fontCheck.geistMonoReady) failures.push({ type: 'fonts', detail: fontCheck });
if (!normalMotion || Math.max(normalMotion.revealAnimationDurationMs || 0, normalMotion.liveDotAnimationDurationMs || 0, normalMotion.composerTransitionDurationMs || 0) < 50) {
  failures.push({ type: 'motion-missing', detail: normalMotion });
}

const localRequestCount = allRequests.length - externalRequests.length;
const passedInteractions = interactions.filter((i) => i.pass).length;
const failedInteractions = interactions.length - passedInteractions;

const checks = {
  slug: 'atelier',
  title: 'Atelier — Browserprüfung & Messwerte',
  generatedAt: new Date().toISOString(),
  browser: {
    name: 'Google Chrome for Testing', version: browserVersion, engine: 'Chromium ' + browserVersion.split('.')[0],
    driver: 'playwright-core 1.65.1', headless: true,
    executablePath: CHROME, viewportScale: 1,
    command: 'taskset -c 0,1 node verify.mjs'
  },
  environment: {
    server: 'lokaler node:http-Server auf 127.0.0.1 (ephemerer Port)',
    baseUrl: BASE,
    networkPolicy: 'alle Requests müssen dieselbe lokale Origin, data: oder blob: sein',
    localRequests: localRequestCount,
    offlineTested: externalRequests.length === 0,
    fonts: fontCheck
  },
  summary: {
    pageStates: matrix.length,
    viewports: VIEWPORTS.map((v) => `${v.width}x${v.height}`),
    themes: THEMES,
    screens: SCREENS,
    externalRequests: externalRequests.length,
    failedRequests: failedRequests.length,
    consoleErrors: consoleErrors.length,
    pageErrors: pageErrors.length,
    overflow: { cases: totalOverflowCases, maxOverflowPx: maxDocOverflow },
    contrast: {
      textNodesChecked, thresholdNormal: 4.5, thresholdLarge: 3,
      minimum: minAny ? minAny.ratio : null, minimumPair: minAny,
      minimumNormal: minNormal ? minNormal.ratio : null, minimumNormalPair: minNormal,
      minimumLarge: minLarge ? minLarge.ratio : null, minimumLargePair: minLarge,
      violations: contrastViolations.length
    },
    touchTargets: {
      scope: '390×844, sichtbare Bedienelemente, inline-Textlinks ausgenommen',
      checked: touchChecked, violations: touchViolationsAll.length,
      minWidthPx: Number.isFinite(minTouchW) ? minTouchW : null,
      minHeightPx: Number.isFinite(minTouchH) ? minTouchH : null,
      nearMinimumExamples: touchNearMin.slice(0, 10)
    },
    reducedMotion: {
      emulatedChecks: reducedMotionChecks.length,
      allRespected: reducedMotionChecks.every((r) => r.matches && r.maxAnimationDurationMs <= 1 && r.maxTransitionDurationMs <= 1),
      maxAnimationDurationMs: Math.max(...reducedMotionChecks.map((r) => r.maxAnimationDurationMs)),
      maxTransitionDurationMs: Math.max(...reducedMotionChecks.map((r) => r.maxTransitionDurationMs)),
      checks: reducedMotionChecks
    },
    motionNormal: normalMotion,
    interactions: { total: interactions.length, passed: passedInteractions, failed: failedInteractions },
    pngs: {
      expected: EXPECTED_PNGS.length, found: actualPngFiles.length,
      allDimensionsMatch: pngChecks.every((p) => p.match), unexpected: unexpectedPngs
    },
    failures: failures.length,
    pass: failures.length === 0
  },
  matrix,
  contrastViolations,
  touchTargetViolations: touchViolationsAll,
  tokenContrast,
  reducedMotionChecks,
  interactions,
  pngs: pngChecks,
  failures,
  rawLogs: { externalRequests, failedRequests, consoleErrors, pageErrors }
};

fs.writeFileSync(path.join(DIR, 'checks.json'), JSON.stringify(checks, null, 2) + '\n');
console.log(`Browser: Chrome for Testing ${browserVersion}`);
console.log(`Matrix: ${matrix.length} Zustände (${VIEWPORTS.map((v) => v.width + '×' + v.height).join(', ')} × dark/light × ${SCREENS.join('/')})`);
console.log(`Requests: ${localRequestCount} lokal, ${externalRequests.length} extern, ${failedRequests.length} fehlgeschlagen`);
console.log(`Fehler: ${consoleErrors.length} console, ${pageErrors.length} page`);
console.log(`Overflow: ${totalOverflowCases} Fälle, max ${maxDocOverflow}px`);
console.log(`Kontrast: ${textNodesChecked} Textknoten, min ${minAny ? minAny.ratio : 'n/a'} (${minAny ? minAny.text : ''}), Verstöße ${contrastViolations.length}`);
console.log(`Touch: ${touchChecked} Ziele, min ${minTouchW}×${minTouchH}px, Verstöße ${touchViolationsAll.length}`);
console.log(`Reduzierte Bewegung: maxAnim ${Math.max(...reducedMotionChecks.map((r) => r.maxAnimationDurationMs))}ms, maxTrans ${Math.max(...reducedMotionChecks.map((r) => r.maxTransitionDurationMs))}ms, Checks ${reducedMotionChecks.length}`);
console.log(`Interaktionen: ${passedInteractions}/${interactions.length} bestanden`);
console.log(`PNGs: ${actualPngFiles.length}/${EXPECTED_PNGS.length}, Maße ok: ${checks.summary.pngs.allDimensionsMatch}`);
console.log(`Failures: ${failures.length}`);
if (failures.length) console.log(JSON.stringify(failures, null, 2));
else console.log('ALLE CHECKS BESTANDEN');

await browser.close();
await new Promise((resolve) => server.close(resolve));
process.exit(failures.length ? 1 : 0);
