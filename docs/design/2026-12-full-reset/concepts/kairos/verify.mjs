#!/usr/bin/env node
// Kairos — Browser-Prüfskript (offline, playwright-core) → checks.json
// Usage (repo root): taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/kairos/verify.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../../..');
const require = createRequire(path.join(repoRoot, 'package.json'));
const { chromium } = require('playwright-core');

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('Kein Chrome/Chromium gefunden; CHROME_BIN setzen.');

const pageUrl = pathToFileURL(path.join(here, 'index.html')).href;
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 },
];
const THEMES = ['dark', 'light'];
const SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];
const SCOPE = { chat: '.screen-chat', nav: '.register-drawer', calendar: '.screen-calendar', settings: '.screen-settings', login: '.screen-login' };

/* ---------- page-side helpers (serialisiert an evaluate) ---------- */
function collectContrast(scopeSel) {
  const scope = scopeSel ? document.querySelector(scopeSel) : document.documentElement;
  if (!scope) return { error: 'scope not found: ' + scopeSel };
  const skipTags = ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'PATH', 'CIRCLE', 'RECT', 'LINE', 'POLYGON', 'DEFS', 'SYMBOL', 'USE'];
  const isVisible = (el) => {
    if (el.closest('.skip-link,.sr-only')) return false;
    if (el.closest('[hidden]')) return false;
    if (el.checkVisibility) return el.checkVisibility({ checkVisibilityCSS: true });
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 0];
    const p = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const comp = (f, b) => [f[0] * f[3] + b[0] * (1 - f[3]), f[1] * f[3] + b[1] * (1 - f[3]), f[2] * f[3] + b[2] * (1 - f[3]), 1];
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const hex = (c) => '#' + [c[0], c[1], c[2]].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const effBg = (el) => {
    const stack = []; let n = el;
    while (n && n.nodeType === 1) { const bg = parse(getComputedStyle(n).backgroundColor); if (bg[3] > 0) stack.push(bg); n = n.parentElement; }
    let out = [255, 255, 255, 1];
    for (let i = stack.length - 1; i >= 0; i--) out = comp(stack[i], out);
    return out;
  };
  const els = [scope, ...scope.querySelectorAll('*')];
  const violations = [];
  let checked = 0, min = Infinity, minInfo = null;
  for (const el of els) {
    if (skipTags.includes(el.tagName)) continue;
    if (!isVisible(el)) continue;
    let text = '';
    for (const n of el.childNodes) if (n.nodeType === 3) text += n.nodeValue;
    text = text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const cs = getComputedStyle(el);
    const bg = effBg(el);
    const fg = comp(parse(cs.color), bg);
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const required = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    checked++;
    const info = {
      tag: el.tagName.toLowerCase(),
      cls: typeof el.className === 'string' ? el.className.slice(0, 64) : '',
      text: text.slice(0, 56),
      ratio: Math.round(r * 100) / 100,
      required,
      fontSize: size,
      weight,
      color: hex(fg),
      bg: hex(bg),
    };
    if (r < min) { min = r; minInfo = info; }
    if (r + 0.01 < required) violations.push(info);
  }
  return { checked, min: min === Infinity ? null : Math.round(min * 100) / 100, minInfo, violations };
}

function collectTouch(scopeSel) {
  const scope = scopeSel ? document.querySelector(scopeSel) : document.documentElement;
  if (!scope) return { error: 'scope not found: ' + scopeSel };
  const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="switch"], [role="tab"], summary, [tabindex]:not([tabindex="-1"])';
  const seen = new Set();
  const violations = [];
  let checked = 0, exempt = 0;
  for (const el of Array.from(scope.querySelectorAll(sel))) {
    if (seen.has(el)) continue; seen.add(el);
    if (el.closest('.skip-link,.sr-only')) continue;
    if (el.closest('[hidden]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.checkVisibility && !el.checkVisibility({ checkVisibilityCSS: true })) continue;
    let rect = el.getBoundingClientRect();
    const label = el.closest('label');
    if (label) {
      const lr = label.getBoundingClientRect();
      if (lr.width * lr.height > rect.width * rect.height) rect = lr;
    }
    if (el.id) {
      const own = scope.querySelector('label[for="' + el.id + '"]');
      if (own) { const lr = own.getBoundingClientRect(); if (lr.width * lr.height > rect.width * rect.height) rect = lr; }
    }
    checked++;
    if (rect.width + 0.01 < 44 || rect.height + 0.01 < 44) {
      violations.push({
        tag: el.tagName.toLowerCase(),
        cls: typeof el.className === 'string' ? el.className.slice(0, 48) : '',
        text: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
        width: Math.round(rect.width * 10) / 10,
        height: Math.round(rect.height * 10) / 10,
      });
    }
  }
  return { checked, exemptInlineLinks: exempt, violations };
}

function collectMotion() {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { sel, animationName: cs.animationName, animationDuration: cs.animationDuration, transitionDuration: cs.transitionDuration, opacity: cs.opacity, transform: cs.transform };
  };
  return {
    prefersReduce: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    samples: ['.screen-chat .entry', '.screen-chat .entry .marker', '.screen-chat .day-head', '.screen-chat .ctx-sheet', '.composer', '.dialog'].map(pick),
  };
}

function collectLayout() {
  const de = document.documentElement, b = document.body;
  const active = document.querySelector('.screen.is-active');
  const bad = [];
  if (active) {
    for (const el of active.querySelectorAll('*')) {
      if (el.closest('.skip-link,.sr-only,[hidden]')) continue;
      if (el.checkVisibility && !el.checkVisibility({ checkVisibilityCSS: true })) continue;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      if (r.right > window.innerWidth + 1.5 || r.left < -1.5) {
        // Elemente innerhalb eines beabsichtigten horizontalen Scroll-Containers (Monatsstreifen) sind erlaubt.
        if (el.closest('.month-strip, .composer-row')) continue;
        bad.push({ tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className.slice(0, 48) : '', left: Math.round(r.left), right: Math.round(r.right) });
        if (bad.length >= 6) break;
      }
    }
  }
  return {
    docScrollWidth: de.scrollWidth, docClientWidth: de.clientWidth,
    bodyScrollWidth: b.scrollWidth, bodyClientWidth: b.clientWidth,
    overflow: de.scrollWidth > de.clientWidth || b.scrollWidth > b.clientWidth,
    beyondViewport: bad,
  };
}

function collectFonts() {
  const faces = Array.from(document.fonts).map((f) => ({ family: f.family.replace(/^"|"$/g, ''), weight: f.weight, status: f.status }));
  const loaded = faces.filter((f) => f.status === 'loaded');
  return {
    faces,
    loadedFamilies: Array.from(new Set(loaded.map((f) => f.family))).sort(),
    checks: {
      inter: document.fonts.check('15px Inter'),
      geistMono: document.fonts.check('12px "Geist Mono"'),
      kairosSerif: document.fonts.check('500 24px "Kairos Serif"'),
    },
  };
}

/* ---------- Node helpers ---------- */
function pngInfo(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('ascii', 1, 4) !== 'PNG') throw new Error('Kein PNG: ' + file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}
const round2 = (n) => Math.round(n * 100) / 100;
const secs = (s) => { const v = parseFloat(s); if (!isFinite(v)) return 0; return s.includes('ms') ? v / 1000 : v; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(browser, vp, theme, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    locale: 'de-DE',
    reducedMotion: opts.reducedMotion || 'reduce',
    colorScheme: theme,
  });
  const page = await ctx.newPage();
  const log = { externalRequests: [], failedRequests: [], consoleErrors: [], pageErrors: [], requests: [] };
  page.on('request', (req) => {
    const u = req.url();
    log.requests.push(u);
    let proto = '';
    try { proto = new URL(u).protocol; } catch (e) { proto = 'invalid:'; }
    if (!['file:', 'data:', 'about:', 'blob:'].includes(proto)) log.externalRequests.push(u);
  });
  page.on('requestfailed', (req) => log.failedRequests.push(`${req.url()} :: ${req.failure()?.errorText || 'failed'}`));
  page.on('console', (msg) => { if (msg.type() === 'error') log.consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => log.pageErrors.push(String(err && err.message ? err.message : err)));
  return { ctx, page, log };
}

async function goto(page, screen, theme) {
  await page.goto(`${pageUrl}?screen=${screen}&theme=${theme}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await sleep(screen === 'nav' ? 380 : 260);
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const browserVersion = await browser.version();
const checks = {
  slug: 'kairos',
  generatedAt: new Date().toISOString(),
  browser: { name: 'Google Chrome for Testing', engine: 'Chromium', version: browserVersion.replace(/^.*?\//, ''), playwrightCore: '1.65.1', executablePath },
  thresholds: { contrastNormal: 4.5, contrastLarge: 3.0, largeTextPx: 24, largeBoldTextPx: 18.66, mobileTouchPx: 44, mobileBreakpointPx: 480, externalRequests: 0, errors: 0 },
  viewports: VIEWPORTS,
  matrix: [],
  overlays: [],
  motion: { reduced: null, normal: null },
  focus: {},
  interactive: {},
  pngs: [],
  summary: {},
};

try {
  /* ===== 1. Matrix: Viewports × Themes × Screens ===== */
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const { ctx, page, log } = await newPage(browser, vp, theme, { reducedMotion: 'reduce' });
      for (const screen of SCREENS) {
        const startExt = log.externalRequests.length;
        const startFail = log.failedRequests.length;
        const startCon = log.consoleErrors.length;
        const startPage = log.pageErrors.length;
        await goto(page, screen, theme);
        const layout = await page.evaluate(collectLayout);
        const contrast = await page.evaluate(collectContrast, SCOPE[screen]);
        const touch = vp.width <= 480 ? await page.evaluate(collectTouch, screen === 'nav' ? '.register-drawer' : null) : null;
        const isMobile = vp.width <= 480;
        const entry = {
          viewport: vp.name,
          width: vp.width,
          height: vp.height,
          theme,
          screen,
          url: page.url().replace(/^.*?index\.html/, 'index.html'),
          externalRequests: log.externalRequests.length - startExt,
          failedRequests: log.failedRequests.slice(startFail),
          consoleErrors: log.consoleErrors.slice(startCon),
          pageErrors: log.pageErrors.slice(startPage),
          overflow: layout.overflow,
          layout,
          contrast: { checked: contrast.checked, min: contrast.min, minInfo: contrast.minInfo, violations: contrast.violations },
          touch: isMobile ? touch : { applicable: false },
        };
        if (screen === 'calendar') {
          entry.styleProbe = await page.evaluate(() => {
            const el = document.querySelector('.screen-calendar .ms-day.is-today');
            const cs = el ? getComputedStyle(el) : null;
            return { selector: '.ms-day.is-today', bg: cs ? cs.backgroundColor : null, color: cs ? cs.color : null };
          });
        }
        if (screen === 'settings') {
          entry.styleProbe = await page.evaluate(() => {
            const el = document.querySelector('.screen-settings .btn-primary');
            const cs = el ? getComputedStyle(el) : null;
            return { selector: '.btn.btn-primary', bg: cs ? cs.backgroundColor : null, color: cs ? cs.color : null };
          });
        }
        if (screen === 'chat') {
          const fonts = await page.evaluate(collectFonts);
          entry.fonts = { loadedFamilies: fonts.loadedFamilies, checks: fonts.checks };
          entry.motion = await page.evaluate(collectMotion);
        }
        checks.matrix.push(entry);
      }
      // Reduced-motion record (chat dark/light once per viewport theme set)
      if (theme === 'dark' || vp.width === 1440) {
        await goto(page, 'chat', theme);
        const m = await page.evaluate(collectMotion);
        const maxAnim = Math.max(...m.samples.filter(Boolean).map((s) => secs(s.animationDuration)));
        const maxTrans = Math.max(...m.samples.filter(Boolean).map((s) => secs(s.transitionDuration)));
        const entryEl = m.samples.find((s) => s && s.sel === '.screen-chat .entry');
        const rm = {
          viewport: vp.name, theme, prefersReduce: m.prefersReduce, maxAnimationDuration: maxAnim, maxTransitionDuration: maxTrans,
          entryOpacity: entryEl ? entryEl.opacity : null, entryTransform: entryEl ? entryEl.transform : null,
          ok: m.prefersReduce && maxAnim <= 0.01 && maxTrans <= 0.01 && entryEl && entryEl.opacity === '1' && entryEl.transform === 'none',
          samples: m.samples,
        };
        if (!checks.motion.reduced || (vp.width === 1440 && theme === 'dark')) checks.motion.reduced = rm;
        checks.motion['reduced_' + vp.name + '_' + theme] = rm;
      }
      await ctx.close();
    }
  }

  /* ===== 2. Overlay-Dialoge: Kontrast & Touch (Calendar Event-Dialog) ===== */
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const { ctx, page, log } = await newPage(browser, vp, theme, { reducedMotion: 'reduce' });
      await goto(page, 'calendar', theme);
      await page.click('.screen-calendar [data-event="design-review"]');
      await sleep(220);
      const openInfo = await page.evaluate(() => {
        const ov = document.getElementById('eventOverlay');
        const dlg = ov.querySelector('.dialog');
        return { open: !ov.hidden && ov.classList.contains('is-open'), role: dlg.getAttribute('role'), modal: dlg.getAttribute('aria-modal'), title: document.getElementById('dlgTitle').textContent, activeInside: dlg.contains(document.activeElement) };
      });
      const contrast = await page.evaluate(collectContrast, '.dialog');
      const touch = vp.width <= 480 ? await page.evaluate(collectTouch, '.dialog') : null;
      await page.keyboard.press('Escape');
      await sleep(120);
      const closedInfo = await page.evaluate(() => {
        const ov = document.getElementById('eventOverlay');
        return { closed: ov.hidden, activeText: (document.activeElement.getAttribute('data-event') || document.activeElement.className || document.activeElement.tagName).toString().slice(0, 40) };
      });
      checks.overlays.push({
        viewport: vp.name, theme, dialog: 'design-review', open: openInfo, contrast: { checked: contrast.checked, min: contrast.min, minInfo: contrast.minInfo, violations: contrast.violations },
        touch, closed: closedInfo, externalRequests: log.externalRequests.length, consoleErrors: log.consoleErrors, pageErrors: log.pageErrors,
      });
      await ctx.close();
    }
  }

  /* ===== 3. Motion normal vs reduced + Fokus + Interaktion (Desktop 1440 dark) ===== */
  {
    const vp = VIEWPORTS[0];
    const { ctx, page, log } = await newPage(browser, vp, 'dark', { reducedMotion: 'no-preference' });
    await goto(page, 'chat', 'dark');
    await sleep(900);
    const m = await page.evaluate(collectMotion);
    const entryEl = m.samples.find((s) => s && s.sel === '.screen-chat .entry');
    checks.motion.normal = {
      viewport: vp.name, theme: 'dark', prefersReduce: m.prefersReduce,
      entryAnimationName: entryEl?.animationName, entryAnimationDuration: entryEl?.animationDuration,
      entryTransitionDuration: entryEl?.transitionDuration,
      markerAnimationName: m.samples.find((s) => s && s.sel === '.screen-chat .entry .marker')?.animationName,
      ok: !m.prefersReduce && entryEl && entryEl.animationName !== 'none' && secs(entryEl.animationDuration) >= 0.24 && secs(entryEl.animationDuration) <= 0.4,
      samples: m.samples,
    };

    // Fokus sichtbar per Tab
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    checks.focus.visible = await page.evaluate(() => {
      const el = document.activeElement;
      const cs = getComputedStyle(el);
      return { tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className.slice(0, 40) : '', outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, visible: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 };
    });

    const inter = {};
    // Theme toggle
    await page.click('#themeToggle');
    await sleep(120);
    inter.themeToggle = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, url: location.search, label: document.getElementById('themeToggle').getAttribute('aria-label') }));
    await page.click('#themeToggle');
    await sleep(120);
    inter.themeToggleBack = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, url: location.search }));

    // Run collapse/expand
    const toggle1 = page.locator('[data-toggle-run][aria-controls="runBody1"]');
    await toggle1.click();
    await sleep(100);
    inter.runCollapse = await page.evaluate(() => ({ expanded: document.querySelector('[data-controls="runBody1"]')?.getAttribute('aria-expanded') || document.querySelector('[aria-controls="runBody1"]').getAttribute('aria-expanded'), bodyHidden: document.getElementById('runBody1').hidden, collapsedClass: document.getElementById('runCard1').classList.contains('is-collapsed') }));
    await toggle1.click();
    await sleep(100);
    inter.runExpand = await page.evaluate(() => ({ expanded: document.querySelector('[aria-controls="runBody1"]').getAttribute('aria-expanded'), bodyHidden: document.getElementById('runBody1').hidden }));
    const toggle2 = page.locator('[aria-controls="runBody2"]');
    await toggle2.click();
    await sleep(100);
    inter.run2Expand = await page.evaluate(() => ({ expanded: document.querySelector('[aria-controls="runBody2"]').getAttribute('aria-expanded'), bodyHidden: document.getElementById('runBody2').hidden }));
    await toggle2.click();

    // Event-Dialog via Tastatur öffnen (Enter auf Event-Row) und Esc schließen
    const eventRow = page.locator('.screen-chat .timeline [data-event="design-review"]');
    await eventRow.focus();
    await page.keyboard.press('Enter');
    await sleep(420);
    inter.dialogOpen = await page.evaluate(() => {
      const ov = document.getElementById('eventOverlay'); const dlg = ov.querySelector('.dialog'); const app = document.getElementById('app');
      return { open: !ov.hidden && ov.classList.contains('is-open'), title: document.getElementById('dlgTitle').textContent, activeInside: dlg.contains(document.activeElement), rows: document.querySelectorAll('#dlgRows .dlg-row').length, appInert: app.inert === true && app.hasAttribute('inert'), appAriaHidden: app.getAttribute('aria-hidden') === 'true' };
    });
    await page.keyboard.press('Tab');
    inter.dialogTabFocusInside = await page.evaluate(() => document.getElementById('eventOverlay').querySelector('.dialog').contains(document.activeElement));
    await page.keyboard.press('Escape');
    await sleep(430);
    inter.dialogEsc = await page.evaluate(() => ({ closed: document.getElementById('eventOverlay').hidden, focusReturned: document.activeElement === document.querySelector('.screen-chat .timeline [data-event="design-review"]'), appInert: document.getElementById('app').inert, appAriaHidden: document.getElementById('app').hasAttribute('aria-hidden') }));

    // Register via Klick öffnen, Tab-Falle, Bereichswechsel, Esc
    await page.click('.register-btn');
    await sleep(430);
    inter.registerOpen = await page.evaluate(() => {
      const ov = document.getElementById('registerOverlay'); const drawer = ov.querySelector('.register-drawer');
      return { open: !ov.hidden && ov.classList.contains('is-open'), url: location.search, screen: document.body.dataset.screen, activeInside: drawer.contains(document.activeElement) };
    });
    inter.registerInert = await page.evaluate(() => {
      const app = document.getElementById('app');
      const ov = document.getElementById('registerOverlay');
      const skip = document.querySelector('.skip-link');
      const rb = document.querySelector('.register-btn');
      const rbr = rb.getBoundingClientRect();
      const hit = document.elementFromPoint(rbr.left + rbr.width / 2, rbr.top + rbr.height / 2);
      const cs = getComputedStyle(ov);
      const dcs = getComputedStyle(ov.querySelector('.register-drawer'));
      return {
        appInert: app.inert === true && app.hasAttribute('inert'),
        appAriaHidden: app.getAttribute('aria-hidden') === 'true',
        skipInert: skip.inert === true && skip.getAttribute('aria-hidden') === 'true',
        registerBtnBehindInert: !!rb.closest('[inert][aria-hidden="true"]'),
        overlayPosition: cs.position,
        overlayZIndex: cs.zIndex,
        overlayCoversViewport: ov.getBoundingClientRect().width === window.innerWidth && ov.getBoundingClientRect().height === window.innerHeight,
        drawerPosition: dcs.position,
        hitInsideOverlay: !!(hit && ov.contains(hit) && !hit.closest('.register-btn')),
        hitIsCloseButton: !!(hit && hit.closest('[aria-label="Register schließen"]')),
      };
    });
    let trapOk = true;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => document.getElementById('registerOverlay').querySelector('.register-drawer').contains(document.activeElement));
      if (!inside) trapOk = false;
    }
    inter.registerFocusTrap = trapOk;
    await page.click('[data-reg-tab="explorer"]');
    inter.registerTab = await page.evaluate(() => ({ explorerActive: document.querySelector('[data-reg-panel="explorer"]').classList.contains('is-active'), sessionsActive: document.querySelector('[data-reg-panel="sessions"]').classList.contains('is-active') }));
    await page.keyboard.press('Escape');
    await sleep(430);
    inter.registerEsc = await page.evaluate(() => ({ closed: document.getElementById('registerOverlay').hidden, url: location.search, screen: document.body.dataset.screen, focusReturned: document.activeElement === document.querySelector('.register-btn'), appInert: document.getElementById('app').inert, appAriaHidden: document.getElementById('app').hasAttribute('aria-hidden'), skipInert: document.querySelector('.skip-link').inert }));

    // Register → Kalender (Navigation per Klick)
    await page.click('.register-btn');
    await sleep(420);
    await page.click('#registerOverlay [data-nav="calendar"]');
    await sleep(350);
    inter.navToCalendar = await page.evaluate(() => ({
      calendarActive: document.querySelector('.screen-calendar').classList.contains('is-active'),
      registerHidden: document.getElementById('registerOverlay').hidden,
      url: location.search,
      entries: document.querySelectorAll('#calTimeline .entry').length,
      stripWeeks: document.querySelectorAll('.ms-week').length,
      currentWeek: document.querySelector('.ms-week.is-current .ms-kw')?.textContent,
    }));

    // Kalender → Dialog → CTA „Zum Tagesbuch“
    await page.click('.screen-calendar [data-event="sprint"]');
    await sleep(420);
    inter.calDialogOpen = await page.evaluate(() => ({ title: document.getElementById('dlgTitle').textContent, open: !document.getElementById('eventOverlay').hidden }));
    await page.click('#dlgCta');
    await sleep(300);
    inter.calDialogCta = await page.evaluate(() => ({ closed: document.getElementById('eventOverlay').hidden, calendarActive: document.querySelector('.screen-calendar').classList.contains('is-active') }));

    // Task-Switch Synchronisation
    const before = await page.evaluate(() => Array.from(document.querySelectorAll('[data-task="newsletter"]')).map((b) => b.getAttribute('aria-checked')));
    await page.click('.screen-calendar [data-task="newsletter"]');
    const after = await page.evaluate(() => Array.from(document.querySelectorAll('[data-task="newsletter"]')).map((b) => b.getAttribute('aria-checked')));
    inter.taskSync = { before, after, allSynced: after.every((v) => v === after[0]) && before[0] !== after[0] };
    await page.click('.screen-calendar [data-task="newsletter"]');

    // Suche: „Kalender“ + Enter öffnet Register gefiltert
    await page.click('.search input');
    await page.fill('#searchInput', 'Kalender');
    await page.keyboard.press('Enter');
    await sleep(420);
    inter.search = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.session-row'));
      return { registerOpen: !document.getElementById('registerOverlay').hidden && document.getElementById('registerOverlay').classList.contains('is-open'), total: rows.length, visible: rows.filter((r) => !r.hidden).length, emptyHidden: document.getElementById('searchEmpty').hidden };
    });
    await page.keyboard.press('Escape');
    await sleep(420);

    // Settings: Tabs, Quick Phrase hinzufügen/löschen, Theme-Segment, Modell-Cycle
    await page.click('.register-btn');
    await sleep(420);
    await page.click('#registerOverlay [data-nav="settings"]');
    await sleep(300);
    inter.navToSettings = await page.evaluate(() => ({ settingsActive: document.querySelector('.screen-settings').classList.contains('is-active'), title: document.getElementById('setPanelTitle').textContent, url: location.search }));
    const phraseBefore = await page.evaluate(() => document.querySelectorAll('#phraseList .phrase-row').length);
    await page.click('[data-set-tab="phrases"]');
    await page.click('#addPhrase');
    const phraseAfterAdd = await page.evaluate(() => document.querySelectorAll('#phraseList .phrase-row').length);
    await page.click('#phraseList .phrase-row:last-child [data-phrase-del]');
    const phraseAfterDel = await page.evaluate(() => document.querySelectorAll('#phraseList .phrase-row').length);
    inter.phrases = { before: phraseBefore, afterAdd: phraseAfterAdd, afterDel: phraseAfterDel, title: await page.evaluate(() => document.getElementById('setPanelTitle').textContent) };
    const modelBefore = await page.evaluate(() => document.querySelector('.screen-settings .select-like .val').textContent);
    await page.click('[data-set-tab="models"]');
    await page.click('.screen-settings .select-like');
    const modelAfter = await page.evaluate(() => document.querySelector('.screen-settings .select-like .val').textContent);
    inter.modelCycle = { before: modelBefore, after: modelAfter };
    await page.click('[data-set-tab="appearance"]');
    await page.click('[data-theme-set="light"]');
    await sleep(120);
    inter.themeSegment = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, pressed: document.querySelector('[data-theme-set="light"]').getAttribute('aria-pressed'), url: location.search }));
    await page.click('[data-theme-set="dark"]');

    // Composer: Nachricht senden (Klick + Enter)
    await page.click('[data-nav="chat"].btn'); // Fertig-Button im Settings-Sheet
    await sleep(300);
    const countBefore = await page.evaluate(() => document.querySelectorAll('#chatTimeline .entry').length);
    await page.fill('#composerText', 'Bitte den Kontrast der Monatsleiste prüfen.');
    await page.click('#sendBtn');
    await sleep(150);
    const afterSend = await page.evaluate(() => ({ count: document.querySelectorAll('#chatTimeline .entry').length, lastText: document.querySelector('#chatTimeline .entry:last-child p')?.textContent || '', value: document.getElementById('composerText').value, meta: document.querySelector('.screen-chat .day-meta .mono')?.textContent }));
    await page.fill('#composerText', 'Zweite Nachricht per Enter.');
    await page.press('#composerText', 'Enter');
    await sleep(150);
    const afterEnter = await page.evaluate(() => ({ count: document.querySelectorAll('#chatTimeline .entry').length, lastText: document.querySelector('#chatTimeline .entry:last-child p')?.textContent || '' }));
    inter.composer = { before: countBefore, afterSend, afterEnter };

    // Projekt-Menü
    await page.click('#projectBtn');
    inter.projectMenuOpen = await page.evaluate(() => ({ open: !document.getElementById('projectMenu').hidden, expanded: document.getElementById('projectBtn').getAttribute('aria-expanded') }));
    await page.click('[data-project="StarSearch"]');
    inter.projectMenuSelect = await page.evaluate(() => ({ project: document.querySelector('#projectBtn .pname').textContent, menuHidden: document.getElementById('projectMenu').hidden }));
    await page.keyboard.press('Escape');

    // Login-Formular (eigene Seite)
    await page.goto(`${pageUrl}?screen=login&theme=dark`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await sleep(200);
    await page.click('#loginPwToggle');
    const pwType = await page.evaluate(() => document.getElementById('loginPw').type);
    await page.click('#loginForm button[type="submit"]');
    await sleep(300);
    inter.login = { pwToggleType: pwType, afterSubmit: await page.evaluate(() => ({ chatActive: document.querySelector('.screen-chat').classList.contains('is-active'), url: location.search })) };

    inter.externalRequests = log.externalRequests;
    inter.consoleErrors = log.consoleErrors;
    inter.pageErrors = log.pageErrors;
    inter.failedRequests = log.failedRequests;
    checks.interactive = inter;
    await ctx.close();
  }

  /* ===== 4. Mobile Interaktion & Touch im Dialog/Register (390 dark, normal motion) ===== */
  {
    const vp = VIEWPORTS[2];
    const { ctx, page, log } = await newPage(browser, vp, 'dark', { reducedMotion: 'no-preference' });
    await goto(page, 'chat', 'dark');
    await sleep(800);
    const mob = {};
    mob.layoutAt390 = await page.evaluate(collectLayout);
    mob.touchChat = await page.evaluate(collectTouch, null);
    // Mobile Suche öffnen
    await page.click('#searchToggle');
    await sleep(120);
    mob.searchToggle = await page.evaluate(() => ({ open: !document.getElementById('mobileSearch').hidden, expanded: document.getElementById('searchToggle').getAttribute('aria-expanded'), inputWidth: Math.round(document.getElementById('mobileSearchInput').getBoundingClientRect().width) }));
    await page.click('#searchToggle');
    // Composer senden mobil
    await page.fill('#composerText', 'Mobil nachgetragen.');
    await page.click('#sendBtn');
    await sleep(150);
    mob.send = await page.evaluate(() => ({ count: document.querySelectorAll('#chatTimeline .entry').length, last: document.querySelector('#chatTimeline .entry:last-child p')?.textContent }));
    await page.evaluate(() => document.getElementById('streamScroll').scrollTo(0, 0));
    // Register mobil öffnen + Esc
    await page.click('.register-btn');
    await sleep(420);
    mob.register = await page.evaluate(() => ({ open: !document.getElementById('registerOverlay').hidden && document.getElementById('registerOverlay').classList.contains('is-open'), drawerWidth: Math.round(document.querySelector('.register-drawer').getBoundingClientRect().width), overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }));
    mob.touchRegister = await page.evaluate(collectTouch, '.register-drawer');
    await page.keyboard.press('Escape');
    await sleep(420);
    // Kalender mobil: Dialog + Touch
    await page.goto(`${pageUrl}?screen=calendar&theme=dark`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await sleep(500);
    mob.touchCalendar = await page.evaluate(collectTouch, null);
    mob.monthStrip = await page.evaluate(() => { const w = document.querySelector('.month-strip'); const c = document.querySelector('.ms-week.is-current'); const wr = w.getBoundingClientRect(); const cr = c.getBoundingClientRect(); return { scrollLeft: Math.round(w.scrollLeft), scrollWidth: w.scrollWidth, clientWidth: w.clientWidth, currentFullyVisible: cr.left >= wr.left - 1 && cr.right <= wr.right + 1 }; });
    await page.click('.screen-calendar [data-event="sprint"]');
    await sleep(420);
    mob.dialog = await page.evaluate(() => ({ open: !document.getElementById('eventOverlay').hidden && document.getElementById('eventOverlay').classList.contains('is-open'), title: document.getElementById('dlgTitle').textContent }));
    mob.touchDialog = await page.evaluate(collectTouch, '.dialog');
    mob.contrastDialog = await page.evaluate(collectContrast, '.dialog');
    await page.keyboard.press('Escape');
    await sleep(420);
    // Settings mobil öffnen (via URL) + Touch
    await page.goto(`${pageUrl}?screen=settings&theme=dark`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await sleep(300);
    mob.touchSettings = await page.evaluate(collectTouch, null);
    mob.settingsOverflow = await page.evaluate(collectLayout);
    // Login mobil + Touch
    await page.goto(`${pageUrl}?screen=login&theme=dark`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await sleep(300);
    mob.touchLogin = await page.evaluate(collectTouch, null);
    mob.loginOverflow = await page.evaluate(collectLayout);
    mob.externalRequests = log.externalRequests;
    mob.consoleErrors = log.consoleErrors;
    mob.pageErrors = log.pageErrors;
    checks.mobile = mob;
    await ctx.close();
  }

  /* ===== 5. PNG-Prüfung & Manifest ===== */
  const manifest = JSON.parse(fs.readFileSync(path.join(here, 'manifest.json'), 'utf8'));
  const expectedByViewport = { desktop: [1440, 900], mobile: [390, 844] };
  for (const f of manifest.files) {
    const abs = path.join(here, f.file);
    const exists = fs.existsSync(abs);
    const info = exists ? pngInfo(abs) : null;
    const exp = expectedByViewport[f.viewport] || [0, 0];
    const ok = !!(info && info.width === f.width && info.height === f.height && info.width === exp[0] && info.height === exp[1] && info.bytes === f.bytes);
    checks.pngs.push({ file: f.file, viewport: f.viewport, theme: f.theme, screen: f.screen, width: info?.width ?? null, height: info?.height ?? null, expectedWidth: exp[0], expectedHeight: exp[1], bytes: info?.bytes ?? null, manifestBytes: f.bytes, ok });
  }
  const required = ['desktop-chat-dark.png', 'desktop-chat-light.png', 'desktop-nav-dark.png', 'desktop-nav-light.png', 'desktop-calendar-dark.png', 'desktop-calendar-light.png', 'desktop-settings-dark.png', 'desktop-settings-light.png', 'mobile-chat-dark.png', 'mobile-chat-light.png'];
  const names = checks.pngs.map((p) => path.basename(p.file));
  const mobileSecondViews = ['mobile-calendar-dark.png', 'mobile-calendar-light.png', 'mobile-register-dark.png', 'mobile-register-light.png'].filter((n) => names.includes(n));
  checks.pngsRequired = { allPresent: required.every((n) => names.includes(n)), required, mobileSecondViews, total: checks.pngs.length };

  /* ===== 6. Summary ===== */
  const matrixFails = [];
  for (const m of checks.matrix) {
    const tag = `${m.viewport}/${m.theme}/${m.screen}`;
    if (m.externalRequests > 0) matrixFails.push(`${tag}: externalRequests=${m.externalRequests}`);
    if (m.failedRequests.length) matrixFails.push(`${tag}: failedRequests=${m.failedRequests.length}`);
    if (m.consoleErrors.length) matrixFails.push(`${tag}: consoleErrors=${m.consoleErrors.length}`);
    if (m.pageErrors.length) matrixFails.push(`${tag}: pageErrors=${m.pageErrors.length}`);
    if (m.overflow) matrixFails.push(`${tag}: horizontal overflow ${m.layout.docScrollWidth}>${m.layout.docClientWidth}`);
    if (m.contrast.violations.length) matrixFails.push(`${tag}: contrast violations=${m.contrast.violations.length}`);
    if (m.touch && m.touch.violations && m.touch.violations.length) matrixFails.push(`${tag}: touch violations=${m.touch.violations.length}`);
    if (m.styleProbe) {
      const expected = m.theme === 'dark' ? 'rgb(255, 176, 136)' : 'rgb(194, 65, 12)';
      if (m.styleProbe.bg !== expected) matrixFails.push(`${tag}: ${m.styleProbe.selector} backgroundColor=${m.styleProbe.bg} (erwartet ${expected})`);
    }
    if (m.motion && m.motion.samples) {
      const maxAnim = Math.max(...m.motion.samples.filter(Boolean).map((s) => secs(s.animationDuration)));
      const maxTrans = Math.max(...m.motion.samples.filter(Boolean).map((s) => secs(s.transitionDuration)));
      if (maxAnim > 0.01 || maxTrans > 0.01) matrixFails.push(`${tag}: reduced-motion not respected (${maxAnim}s/${maxTrans}s)`);
    }
  }
  for (const o of checks.overlays) {
    const tag = `overlay-dialog/${o.viewport}/${o.theme}`;
    if (!o.open.open) matrixFails.push(`${tag}: dialog did not open`);
    if (!o.open.modal || o.open.role !== 'dialog') matrixFails.push(`${tag}: dialog semantics missing`);
    if (o.contrast.violations.length) matrixFails.push(`${tag}: contrast violations=${o.contrast.violations.length}`);
    if (o.touch && o.touch.violations && o.touch.violations.length) matrixFails.push(`${tag}: touch violations=${o.touch.violations.length}`);
    if (!o.closed.closed) matrixFails.push(`${tag}: Esc did not close dialog`);
  }
  if (!checks.motion.reduced || !checks.motion.reduced.ok) matrixFails.push('reduced-motion check failed');
  if (!checks.motion.normal || !checks.motion.normal.ok) matrixFails.push('normal motion check failed');
  if (!checks.focus.visible || !checks.focus.visible.visible) matrixFails.push('focus-visible outline missing');
  if (!checks.pngsRequired.allPresent) matrixFails.push('required PNGs missing');
  if (checks.pngsRequired.mobileSecondViews.length < 2) matrixFails.push('mobile second view missing');
  if (checks.pngs.some((p) => !p.ok)) matrixFails.push('PNG dimensions/size mismatch');

  const i = checks.interactive || {};
  const interactiveAssertions = [
    ['themeToggle', i.themeToggle?.theme === 'light' && i.themeToggle?.url.includes('theme=light')],
    ['themeToggleBack', i.themeToggleBack?.theme === 'dark'],
    ['runCollapse', i.runCollapse?.expanded === 'false' && i.runCollapse?.bodyHidden === true && i.runCollapse?.collapsedClass === true],
    ['runExpand', i.runExpand?.expanded === 'true' && i.runExpand?.bodyHidden === false],
    ['run2Expand', i.run2Expand?.expanded === 'true' && i.run2Expand?.bodyHidden === false],
    ['dialogOpen', i.dialogOpen?.open && i.dialogOpen?.activeInside && i.dialogOpen?.rows === 5 && i.dialogOpen?.appInert && i.dialogOpen?.appAriaHidden],
    ['dialogFocusTrap', i.dialogTabFocusInside === true],
    ['dialogEsc', i.dialogEsc?.closed && i.dialogEsc?.focusReturned && i.dialogEsc?.appInert === false && i.dialogEsc?.appAriaHidden === false],
    ['registerOpen', i.registerOpen?.open && i.registerOpen?.activeInside && i.registerOpen?.url.includes('screen=nav')],
    ['registerInertBackground', i.registerInert?.appInert && i.registerInert?.appAriaHidden && i.registerInert?.skipInert && i.registerInert?.registerBtnBehindInert && i.registerInert?.overlayPosition === 'fixed' && i.registerInert?.overlayCoversViewport && i.registerInert?.hitInsideOverlay],
    ['registerFocusTrap', i.registerFocusTrap === true],
    ['registerTab', i.registerTab?.explorerActive && !i.registerTab?.sessionsActive],
    ['registerEsc', i.registerEsc?.closed && i.registerEsc?.focusReturned && i.registerEsc?.url.includes('screen=chat') && i.registerEsc?.appInert === false && i.registerEsc?.appAriaHidden === false && i.registerEsc?.skipInert === false],
    ['navToCalendar', i.navToCalendar?.calendarActive && i.navToCalendar?.registerHidden && i.navToCalendar?.entries === 4 && i.navToCalendar?.stripWeeks === 6],
    ['calDialogOpen', i.calDialogOpen?.open && i.calDialogOpen?.title === 'Sprint-Planung'],
    ['calDialogCta', i.calDialogCta?.closed && i.calDialogCta?.calendarActive],
    ['taskSync', i.taskSync?.allSynced === true],
    ['search', i.search?.registerOpen && i.search?.visible < i.search?.total && i.search?.emptyHidden],
    ['navToSettings', i.navToSettings?.settingsActive && i.navToSettings?.title === 'Modelle & Rollen'],
    ['phrases', i.phrases?.afterAdd === i.phrases?.before + 1 && i.phrases?.afterDel === i.phrases?.before],
    ['modelCycle', i.modelCycle?.before !== i.modelCycle?.after],
    ['themeSegment', i.themeSegment?.theme === 'light' && i.themeSegment?.pressed === 'true'],
    ['composerSend', i.composer?.afterSend?.count === i.composer?.before + 1 && i.composer?.afterSend?.value === '' && i.composer?.afterSend?.lastText === 'Bitte den Kontrast der Monatsleiste prüfen.'],
    ['composerEnter', i.composer?.afterEnter?.count === i.composer?.before + 2],
    ['projectMenu', i.projectMenuOpen?.open && i.projectMenuSelect?.project === 'StarSearch' && i.projectMenuSelect?.menuHidden],
    ['login', i.login?.pwToggleType === 'text' && i.login?.afterSubmit?.chatActive && i.login?.afterSubmit?.url.includes('screen=chat')],
  ];
  const mobileAssertions = [
    ['mobileOverflow', checks.mobile?.layoutAt390 && !checks.mobile.layoutAt390.overflow],
    ['mobileSearchToggle', checks.mobile?.searchToggle?.open && checks.mobile?.searchToggle?.inputWidth > 200],
    ['mobileSend', checks.mobile?.send?.last === 'Mobil nachgetragen.'],
    ['mobileRegister', checks.mobile?.register?.open && checks.mobile?.register?.drawerWidth === 390 && !checks.mobile?.register?.overflow],
    ['mobileMonthStrip', checks.mobile?.monthStrip?.currentFullyVisible === true],
    ['mobileDialog', checks.mobile?.dialog?.open === true],
    ['mobileSettingsOverflow', !!(checks.mobile?.settingsOverflow && !checks.mobile.settingsOverflow.overflow)],
    ['mobileLoginOverflow', !!(checks.mobile?.loginOverflow && !checks.mobile.loginOverflow.overflow)],
    ['mobileTouch', ['touchChat', 'touchRegister', 'touchCalendar', 'touchDialog', 'touchSettings', 'touchLogin'].every((k) => (checks.mobile?.[k]?.violations?.length || 0) === 0)],
  ];
  checks.interactiveAssertions = interactiveAssertions.map(([name, ok]) => ({ name, ok: !!ok }));
  checks.mobileAssertions = mobileAssertions.map(([name, ok]) => ({ name, ok: !!ok }));
  for (const a of checks.interactiveAssertions) if (!a.ok) matrixFails.push(`interactive: ${a.name}`);
  for (const a of checks.mobileAssertions) if (!a.ok) matrixFails.push(`mobile: ${a.name}`);

  const allMatrix = checks.matrix;
  const minContrast = Math.min(...allMatrix.map((m) => m.contrast.min ?? 99), ...checks.overlays.map((o) => o.contrast.min ?? 99), checks.mobile?.contrastDialog?.min ?? 99);
  const totalExternal = allMatrix.reduce((s, m) => s + m.externalRequests, 0) + checks.overlays.reduce((s, o) => s + o.externalRequests, 0) + (checks.mobile?.externalRequests?.length || 0) + (checks.interactive?.externalRequests?.length || 0);
  const totalConsole = allMatrix.reduce((s, m) => s + m.consoleErrors.length, 0) + checks.overlays.reduce((s, o) => s + o.consoleErrors.length, 0) + (checks.mobile?.consoleErrors?.length || 0) + (checks.interactive?.consoleErrors?.length || 0);
  const totalPageErrors = allMatrix.reduce((s, m) => s + m.pageErrors.length, 0) + checks.overlays.reduce((s, o) => s + o.pageErrors.length, 0) + (checks.mobile?.pageErrors?.length || 0) + (checks.interactive?.pageErrors?.length || 0);
  const overflowCount = allMatrix.filter((m) => m.overflow).length;
  const mobileTouchKeys = ['touchChat', 'touchRegister', 'touchCalendar', 'touchDialog', 'touchSettings', 'touchLogin'];
  const mobileTouchChecks = mobileTouchKeys.reduce((s, k) => s + (checks.mobile?.[k]?.checked || 0), 0);
  const mobileTouchViolations = mobileTouchKeys.reduce((s, k) => s + (checks.mobile?.[k]?.violations?.length || 0), 0);
  const touchViolations = allMatrix.reduce((s, m) => s + (m.touch?.violations?.length || 0), 0) + checks.overlays.reduce((s, o) => s + (o.touch?.violations?.length || 0), 0) + mobileTouchViolations;
  const contrastViolations = allMatrix.reduce((s, m) => s + m.contrast.violations.length, 0) + checks.overlays.reduce((s, o) => s + o.contrast.violations.length, 0) + (checks.mobile?.contrastDialog?.violations?.length || 0);
  checks.summary = {
    pass: matrixFails.length === 0,
    failedChecks: matrixFails,
    totalLoads: allMatrix.length + checks.overlays.length,
    externalRequests: totalExternal,
    consoleErrors: totalConsole,
    pageErrors: totalPageErrors,
    overflowViolations: overflowCount,
    contrastViolations,
    contrastChecks: allMatrix.reduce((s, m) => s + m.contrast.checked, 0) + checks.overlays.reduce((s, o) => s + o.contrast.checked, 0) + (checks.mobile?.contrastDialog?.checked || 0),
    minContrastRatio: round2(minContrast),
    touchTargetViolations: touchViolations,
    touchChecks: allMatrix.reduce((s, m) => s + (m.touch && m.touch.checked ? m.touch.checked : 0), 0) + checks.overlays.reduce((s, o) => s + (o.touch && o.touch.checked ? o.touch.checked : 0), 0) + mobileTouchChecks,
    viewportsTested: VIEWPORTS.map((v) => `${v.width}x${v.height}`),
    pngs: { count: checks.pngs.length, allOk: checks.pngs.every((p) => p.ok) },
    reducedMotionOk: !!checks.motion.reduced?.ok,
    interactionsRecorded: Object.keys(checks.interactive).length,
    interactiveAssertions: { total: checks.interactiveAssertions.length, passed: checks.interactiveAssertions.filter((a) => a.ok).length },
    mobileAssertions: { total: checks.mobileAssertions.length, passed: checks.mobileAssertions.filter((a) => a.ok).length },
  };
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(here, 'checks.json'), JSON.stringify(checks, null, 2) + '\n');
console.log(JSON.stringify(checks.summary, null, 2));
if (!checks.summary.pass) {
  console.log('\nFAILED CHECKS:');
  checks.summary.failedChecks.forEach((f) => console.log(' - ' + f));
  process.exitCode = 1;
}
