// Broadsheet verification — real browser measurements in Chrome for Testing 157 + playwright-core.
// Run: taskset -c 0,1 node verify.mjs
// Writes checks.json next to this file. Overlays, interaction, focus and reduced-motion are exercised for real.
import { chromium } from '../../../../../node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME_BIN || '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';
const INDEX = pathToFileURL(path.join(__dirname, 'index.html')).href;
const OUT = path.join(__dirname, 'checks.json');

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 }
];
const THEMES = ['dark', 'light'];
const SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];

const EXPECTED_PNG = [];
for (const s of ['chat', 'nav', 'calendar', 'settings', 'login']) for (const t of THEMES) EXPECTED_PNG.push({ file: `desktop-${s}-${t}.png`, width: 1440, height: 900 });
for (const s of ['chat', 'calendar']) for (const t of THEMES) EXPECTED_PNG.push({ file: `mobile-${s}-${t}.png`, width: 390, height: 844 });

const browserErrors = [];
const checks = {};

/* ---------- in-page measurement helpers ---------- */
const overflowFn = () => {
  const de = document.documentElement, b = document.body;
  const res = { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, bodyScrollWidth: b.scrollWidth, innerWidth: window.innerWidth, offenders: [] };
  if (de.scrollWidth > de.clientWidth || b.scrollWidth > window.innerWidth) {
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[hidden]')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > window.innerWidth + 0.5 || r.left < -0.5) {
        // ignore elements clipped by a scroll/hidden container horizontally
        let clipped = false, p = el.parentElement;
        while (p && p !== document.body) {
          const pcs = getComputedStyle(p);
          if (/(auto|scroll|hidden|clip)/.test(pcs.overflowX)) { clipped = true; break; }
          p = p.parentElement;
        }
        if (clipped) continue;
        res.offenders.push({ tag: el.tagName, cls: String(el.className).slice(0, 50), left: Math.round(r.left), right: Math.round(r.right), text: (el.textContent || '').trim().slice(0, 30) });
        if (res.offenders.length >= 6) break;
      }
    }
  }
  return res;
};

const touchFn = (minSize) => {
  const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="switch"], [role="button"]';
  const small = [];
  let count = 0, minW = 999, minH = 999;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[hidden]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right <= 0 || r.left >= window.innerWidth || r.bottom <= 0 || r.top >= window.innerHeight) continue;
    // inline textual links are exempt by spec; this concept has none
    if (el.tagName === 'A' && cs.display === 'inline') continue;
    count++;
    const w = Math.round(r.width * 10) / 10, h = Math.round(r.height * 10) / 10;
    minW = Math.min(minW, w); minH = Math.min(minH, h);
    if (r.width < minSize - 0.05 || r.height < minSize - 0.05) {
      const label = el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 26) || el.id || el.tagName;
      small.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), label, w, h });
    }
  }
  return { count, minW: minW === 999 ? null : minW, minH: minH === 999 ? null : minH, small };
};

const contrastFn = () => {
  const parse = (str) => {
    const m = str && str.match(/rgba?\(([^)]+)\)/);
    if (!m) return { r: 0, g: 0, b: 0, a: 1 };
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bot) => {
    const a = top.a + bot.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (top.r * top.a + bot.r * bot.a * (1 - top.a)) / a,
      g: (top.g * top.a + bot.g * bot.a * (1 - top.a)) / a,
      b: (top.b * top.a + bot.b * bot.a * (1 - top.a)) / a, a
    };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const effBg = (el) => {
    const layers = [];
    let n = el;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      const c = parse(cs.backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 0.999) break;
      n = n.parentElement;
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return bg;
  };
  const fmt = (c) => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
  const out = { checked: 0, inputsChecked: 0, min: { ratio: 99 }, below: [] };
  const consider = (text, el, cs, fg, bg, isInput) => {
    out.checked++;
    const r = ratio(fg, bg);
    const fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10) || 400;
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    const rec = { text: text.slice(0, 42), el: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).trim().split(/\s+/).slice(0, 2).join('.') : ''), ratio: Math.round(r * 100) / 100, need, fg: cs.color, bg: fmt(bg), size: fs, weight: fw };
    if (r < need - 0.005) out.below.push(rec);
    if (r < out.min.ratio) { out.min = rec; }
  };
  const visible = (el, cs) => {
    if (!el || el.closest('[hidden]')) return false;
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    return el.getClientRects().length > 0;
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || el.closest('svg') || el.closest('script') || el.closest('style')) continue;
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) continue;
    const fg = parse(cs.color);
    const bg = effBg(el);
    consider(text, el, cs, fg, bg, false);
  }
  for (const el of document.querySelectorAll('input:not([type="hidden"]), textarea, select')) {
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) continue;
    if (el.tagName !== 'SELECT' && el.tagName !== 'TEXTAREA' && !el.value) continue;
    const fg = parse(cs.color), bg = effBg(el);
    out.inputsChecked++;
    consider(el.value || el.getAttribute('aria-label') || el.tagName, el, cs, fg, bg, true);
  }
  out.below.sort((a, b) => a.ratio - b.ratio);
  return out;
};

const namesFn = () => {
  const sel = 'button, [role="switch"], [role="button"], input:not([type="hidden"]), select, textarea';
  const unnamed = [];
  let count = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[hidden]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || !el.getClientRects().length) continue;
    count++;
    const txt = (el.textContent || '').trim();
    const name = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || txt || el.getAttribute('title') || (el.labels && el.labels.length ? el.labels[0].textContent.trim() : '') || (el.tagName === 'INPUT' && ['submit', 'button'].includes(el.type) ? el.value : '');
    if (!name) unnamed.push({ tag: el.tagName, id: el.id, cls: String(el.className).slice(0, 40) });
  }
  return { count, unnamed };
};

const motionFn = () => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { transitionDuration: cs.transitionDuration, transitionTimingFunction: cs.transitionTimingFunction, animationDuration: cs.animationDuration };
  };
  return {
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    btn: pick('.side-link'),
    switchTrack: pick('.switch .track'),
    rail: pick('#rail'),
    dialog: pick('.dialog'),
    dataMotion: document.documentElement.dataset.motion || null
  };
};

/* ---------- launch ---------- */
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const version = await browser.version();
const playwrightVersion = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../../node_modules/playwright-core/package.json'), 'utf8')).version;

const externalRequests = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

async function trackPage(page, tag) {
  page.on('request', (req) => {
    const u = req.url();
    if (!/^(file:|data:|blob:|about:)/.test(u)) externalRequests.push({ page: tag, url: u.slice(0, 120) });
  });
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ page: tag, text: msg.text().slice(0, 200) }); });
  page.on('pageerror', (err) => pageErrors.push({ page: tag, text: String(err.message).slice(0, 200) }));
  page.on('requestfailed', (req) => failedRequests.push({ page: tag, url: req.url().slice(0, 120), err: req.failure() ? req.failure().errorText : 'unknown' }));
}
async function ready(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(70);
}

/* ---------- 1. PNG files + manifest ---------- */
const pngItems = [];
for (const e of EXPECTED_PNG) {
  const f = path.join(__dirname, 'png', e.file);
  if (!fs.existsSync(f)) { pngItems.push({ file: `png/${e.file}`, exists: false }); continue; }
  const b = fs.readFileSync(f);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  pngItems.push({ file: `png/${e.file}`, exists: true, width: w, height: h, expectedWidth: e.width, expectedHeight: e.height, exact: w === e.width && h === e.height, bytes: b.length });
}
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
const pngOk = pngItems.every(p => p.exists && p.exact) && manifest.images.length === EXPECTED_PNG.length && manifest.images.every((m, i) => m.file === `png/${EXPECTED_PNG[i].file}` && m.bytes === pngItems[i].bytes);
checks.png = { pass: pngOk, count: pngItems.length, allExact: pngItems.every(p => p.exact), manifestMatches: manifest.images.length === EXPECTED_PNG.length, totalBytes: pngItems.reduce((a, p) => a + (p.bytes || 0), 0), items: pngItems };

/* ---------- 2. Matrix: viewports × themes × screens ---------- */
const overflowViolations = [];
const overflowMaxDelta = { value: 0 };
const touchViolations = [];
const touchMin = { w: 999, h: 999, count: 0 };
const contrastAll = { checked: 0, inputsChecked: 0, min: { ratio: 99 }, below: [] };
const contrastByPage = [];
const unnamedAll = [];
let pagesChecked = 0;
let fontsCheck = null;
let iconsInfo = null;

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const tagBase = `${vp.name}-${vp.width}x${vp.height}-${theme}`;
    await trackPage(page, tagBase);
    for (const screen of SCREENS) {
      const tag = `${tagBase}-${screen}`;
      await page.goto(`${INDEX}?screen=${screen}&theme=${theme}`, { waitUntil: 'load' });
      await ready(page);
      pagesChecked++;

      const ov = await page.evaluate(overflowFn);
      const d1 = Math.max(0, ov.scrollWidth - ov.clientWidth), d2 = Math.max(0, ov.bodyScrollWidth - ov.innerWidth);
      const delta = Math.max(d1, d2);
      if (delta > overflowMaxDelta.value) { overflowMaxDelta.value = delta; overflowMaxDelta.at = tag; }
      if (delta > 0 || ov.offenders.length) overflowViolations.push({ page: tag, ...ov });

      if (vp.width === 390) {
        const tt = await page.evaluate(touchFn, 44);
        touchMin.count += tt.count;
        if (tt.minW !== null) touchMin.w = Math.min(touchMin.w, tt.minW);
        if (tt.minH !== null) touchMin.h = Math.min(touchMin.h, tt.minH);
        for (const s of tt.small) touchViolations.push({ page: tag, ...s });
      }

      const ct = await page.evaluate(contrastFn);
      contrastAll.checked += ct.checked;
      contrastAll.inputsChecked += ct.inputsChecked;
      if (ct.min.ratio < contrastAll.min.ratio) contrastAll.min = { ...ct.min, page: tag };
      for (const b of ct.below) contrastAll.below.push({ page: tag, ...b });
      contrastByPage.push({ page: tag, checked: ct.checked, inputsChecked: ct.inputsChecked, min: ct.min.ratio, minText: ct.min.text, minEl: ct.min.el, minNeed: ct.min.need });

      const nm = await page.evaluate(namesFn);
      for (const u of nm.unnamed) unnamedAll.push({ page: tag, ...u });

      if (vp.name === 'desktop' && theme === 'dark' && screen === 'chat') {
        const faces = await page.evaluate(() => [...document.fonts].map(f => ({ family: f.family, weight: f.weight, style: f.style, status: f.status })));
        const bodyFont = await page.evaluate(() => getComputedStyle(document.querySelector('.msg p')).fontFamily);
        const monoFont = await page.evaluate(() => getComputedStyle(document.querySelector('.run-rule .rr-meta')).fontFamily);
        const fontsCheckState = await page.evaluate(() => document.fonts.check('12px Inter') && document.fonts.check('12px "Geist Mono"'));
        let platformFonts = null;
        try {
          const cdp = await ctx.newCDPSession(page);
          await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
          const { root } = await cdp.send('DOM.getDocument');
          const q1 = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.msg p' });
          const q2 = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.run-rule .rr-meta' });
          const pf1 = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: q1.nodeId });
          const pf2 = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: q2.nodeId });
          platformFonts = { body: pf1.fonts.map(f => ({ family: f.familyName, custom: f.isCustomFont, glyphs: f.glyphCount })), mono: pf2.fonts.map(f => ({ family: f.familyName, custom: f.isCustomFont, glyphs: f.glyphCount })) };
          await cdp.detach();
        } catch (e) { platformFonts = { error: String(e.message).slice(0, 120) }; }
        const iconStats = await page.evaluate(() => {
          const svgs = [...document.querySelectorAll('svg')];
          return {
            svgCount: svgs.length,
            imgTags: document.querySelectorAll('img').length,
            width16: svgs.every(s => s.getAttribute('width') === '16' && s.getAttribute('height') === '16'),
            ariaHidden: svgs.every(s => s.getAttribute('aria-hidden') === 'true'),
            stroke: [...new Set(svgs.map(s => s.getAttribute('stroke-width')).filter(Boolean))],
            fillIcons: svgs.filter(s => s.querySelector('[fill="currentColor"]')).length
          };
        });
        fontsCheck = { faceCount: faces.length, faces, check: fontsCheckState, bodyFont, monoFont, platformFonts };
        iconsInfo = iconStats;
      }
    }
    await ctx.close();
  }
}

checks.externalRequests = { pass: externalRequests.length === 0, count: externalRequests.length, allowedSchemes: ['file:', 'data:'], items: externalRequests.slice(0, 10) };
checks.consoleAndPageErrors = { pass: consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0, consoleErrors: consoleErrors.length, pageErrors: pageErrors.length, failedRequests: failedRequests.length, items: [...consoleErrors, ...pageErrors, ...failedRequests].slice(0, 10) };
checks.horizontalOverflow = { pass: overflowViolations.length === 0, maxScrollWidthDeltaPx: overflowMaxDelta.value, worstAt: overflowMaxDelta.at || null, violations: overflowViolations.slice(0, 10), pagesChecked };
checks.touchTargets = { pass: touchViolations.length === 0, viewport: '390x844', minimumRequiredPx: 44, controlsMeasured: touchMin.count, minWidthPx: touchMin.w === 999 ? null : touchMin.w, minHeightPx: touchMin.h === 999 ? null : touchMin.h, violations: touchViolations.slice(0, 20) };
let hostBodyFonts = null, hostMonoFonts = null;
if (fontsCheck && fontsCheck.platformFonts && !fontsCheck.platformFonts.error) {
  hostBodyFonts = fontsCheck.platformFonts.body.map(f => f.family);
  hostMonoFonts = fontsCheck.platformFonts.mono.map(f => f.family);
}
checks.fonts = {
  pass: !!fontsCheck && fontsCheck.check === true && fontsCheck.faceCount === 2 && fontsCheck.faces.every(f => f.status === 'loaded') && fontsCheck.bodyFont.includes('Inter') && fontsCheck.monoFont.includes('Geist Mono') && (hostBodyFonts ? hostBodyFonts.includes('Inter') : true) && (hostMonoFonts ? hostMonoFonts.includes('Geist Mono') : true),
  localWoff2: ['fonts/inter-latin-normal.woff2', 'fonts/geistmono-latin-normal.woff2'].every(f => fs.existsSync(path.join(__dirname, f))),
  faces: fontsCheck ? fontsCheck.faces : [],
  bodyFontFamily: fontsCheck ? fontsCheck.bodyFont : null,
  monoFontFamily: fontsCheck ? fontsCheck.monoFont : null,
  renderedPlatformFonts: fontsCheck ? fontsCheck.platformFonts : null
};
checks.icons = {
  pass: !!iconsInfo && iconsInfo.svgCount > 40 && iconsInfo.imgTags === 0 && iconsInfo.width16 && iconsInfo.ariaHidden && iconsInfo.stroke.includes('1.7'),
  inlineSvgIconsOnChat: iconsInfo ? iconsInfo.svgCount : 0,
  externalImages: iconsInfo ? iconsInfo.imgTags : null,
  viewBox: '0 0 16 16', sampleBox: '16x16 px', style: 'solid + 1.7px stroke glyphs, currentColor',
  details: iconsInfo
};
checks.accessibleNames = { pass: unnamedAll.length === 0, controlsChecked: unnamedAll.length === 0 ? 'all across 30 pages' : undefined, unnamed: unnamedAll.slice(0, 20) };

const contrastPass = contrastAll.below.length === 0;
checks.contrast = {
  pass: contrastPass,
  method: 'WCAG 2.x relative luminance from computed color and composited nearest opaque background; AA threshold 4.5:1 (large text >=24px or >=18.66px bold: 3:1)',
  pagesChecked: contrastByPage.length,
  textNodesChecked: contrastAll.checked,
  inputsChecked: contrastAll.inputsChecked,
  minRatio: contrastAll.min.ratio,
  minDetail: contrastAll.min,
  belowAA: contrastAll.below.length,
  violations: contrastAll.below.slice(0, 25),
  perPageMin: contrastByPage.map(p => ({ page: p.page, min: p.min, text: p.minText.slice(0, 28), el: p.minEl })),
  subtleTextNote: 'Muted #9AA7B4 (dark) / #4B5563 (light) ist für Meta-Text zugelassen (>=5.29:1 auf allen Flächen); dekorative Pseudo-Trenner (::before "·") sind keine Textknoten.'
};

/* ---------- 3. Reduced motion (emulated) + normal motion ---------- */
const motion = {};
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await trackPage(page, 'motion-normal');
  await page.goto(`${INDEX}?screen=calendar&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  motion.normal = await page.evaluate(motionFn);
  await page.click('.ev[data-event="review"]');
  await page.waitForTimeout(200);
  motion.normal.openDialog = await page.evaluate(motionFn);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  motion.normal.closedAfter250ms = await page.evaluate(() => document.querySelector('#overlay').hidden);
  await ctx.close();

  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page2 = await ctx2.newPage();
  await trackPage(page2, 'motion-reduced');
  await page2.goto(`${INDEX}?screen=calendar&theme=dark`, { waitUntil: 'load' });
  await ready(page2);
  motion.reduced = await page2.evaluate(motionFn);
  await page2.click('.ev[data-event="review"]');
  await page2.waitForTimeout(60);
  motion.reduced.openDialog = await page2.evaluate(motionFn);
  await page2.keyboard.press('Escape');
  motion.reduced.closedImmediately = await page2.evaluate(() => document.querySelector('#overlay').hidden);
  await page2.goto(`${INDEX}?screen=settings&theme=dark`, { waitUntil: 'load' });
  await ready(page2);
  await page2.click('[data-cat="darstellung"]');
  await page2.click('#motionSwitch');
  motion.dataMotion = await page2.evaluate(() => ({ attr: document.documentElement.dataset.motion, btn: getComputedStyle(document.querySelector('#saveSettings')).transitionDuration, switchBtn: getComputedStyle(document.querySelector('#motionSwitch')).transitionDuration }));
  await page2.click('#motionSwitch');
  motion.dataMotionReset = await page2.evaluate(() => document.documentElement.dataset.motion || null);
  await ctx2.close();

  const zero = (v) => v === '0s' || v === '0ms' || v === '0.001s' || /^(0s|0ms)(, 0s)*$/.test(v);
  const allZero = (o) => o && ['btn', 'switchTrack', 'rail', 'dialog'].every(k => !o[k] || (zero(o[k].transitionDuration) && zero(o[k].animationDuration)));
  const normalHasMotion = motion.normal.dialog && parseFloat(motion.normal.dialog.transitionDuration) >= 0.14 && parseFloat(motion.normal.btn.transitionDuration) >= 0.1;
  const reducedOk = motion.reduced.reduced === true && allZero(motion.reduced) && allZero(motion.reduced.openDialog) && motion.reduced.closedImmediately === true;
  const dataMotionOk = motion.dataMotion.attr === 'reduced' && zero(motion.dataMotion.btn) && zero(motion.dataMotion.switchBtn) && motion.dataMotionReset === null;
  checks.reducedMotion = {
    pass: !!(normalHasMotion && reducedOk && dataMotionOk),
    normalTransitionMs: motion.normal.dialog ? motion.normal.dialog.transitionDuration : null,
    normalBtnTransitionMs: motion.normal.btn ? motion.normal.btn.transitionDuration : null,
    normalEase: motion.normal.btn ? motion.normal.btn.transitionTimingFunction : null,
    reducedMediaMatches: motion.reduced.reduced,
    reducedAllZero: allZero(motion.reduced),
    reducedDialogOpenZero: allZero(motion.reduced.openDialog),
    reducedDialogClosesImmediately: motion.reduced.closedImmediately,
    settingsMotionSwitchSetsReduced: dataMotionOk,
    details: motion
  };
}

/* ---------- 4. Focus ring (keyboard Tab) ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await trackPage(page, 'focus');
  await page.goto(`${INDEX}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => {
    const el = document.activeElement, cs = getComputedStyle(el);
    return { tag: el.tagName, cls: String(el.className).slice(0, 40), text: (el.textContent || '').trim().slice(0, 24), outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset, matchesFocusVisible: el.matches(':focus-visible') };
  });
  await page.focus('#themeToggle');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const el = document.activeElement, cs = getComputedStyle(el);
    return { id: el.id, outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset, matchesFocusVisible: el.matches(':focus-visible') };
  });
  checks.focusVisible = { pass: first.matchesFocusVisible && parseFloat(first.outlineWidth) >= 2 && first.outlineStyle === 'solid' && ring.matchesFocusVisible && parseFloat(ring.outlineWidth) === 2 && ring.outlineStyle === 'solid', tabStop: first, ringSample: ring };
  await ctx.close();
}

/* ---------- 5. Interactions ---------- */
const interactions = [];
const rec = (name, pass, detail) => interactions.push({ name, pass: !!pass, detail });
async function navWait(page, clickFn) {
  const old = page.url();
  await Promise.all([page.waitForURL(u => u.href !== old, { waitUntil: 'load' }), clickFn()]);
  await ready(page);
}
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await trackPage(page, 'interactions-desktop');
  await page.goto(`${INDEX}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await ready(page);

  await page.click('#themeToggle');
  const t1 = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, label: document.querySelector('#themeLabel').textContent, rail: document.querySelector('#railTheme').textContent }));
  await page.click('#themeToggle');
  const t2 = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, label: document.querySelector('#themeLabel').textContent }));
  rec('theme-toggle', t1.theme === 'light' && t1.label === 'Newsprint' && t1.rail.includes('Newsprint') && t2.theme === 'dark' && t2.label === 'Slate', { afterFirst: t1, afterSecond: t2 });

  // settings theme segment
  await page.goto(`${INDEX}?screen=settings&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  await page.click('[data-cat="darstellung"]');
  await page.click('[data-theme-set="light"]');
  const seg1 = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, pressed: document.querySelector('[data-theme-set="light"]').getAttribute('aria-pressed'), darkPressed: document.querySelector('[data-theme-set="dark"]').getAttribute('aria-pressed') }));
  await page.click('[data-theme-set="dark"]');
  rec('settings-theme-segment', seg1.theme === 'light' && seg1.pressed === 'true' && seg1.darkPressed === 'false', seg1);

  // settings categories + phrases + password + motion + save
  await page.click('[data-cat="phrases"]');
  const cat1 = await page.evaluate(() => ({ activeBtn: document.querySelector('.cat-btn.active').dataset.cat, panelVisible: !!document.querySelector('.cat-panel[data-panel="phrases"]').offsetParent, modelleHidden: !document.querySelector('.cat-panel[data-panel="modelle"]').offsetParent }));
  const before = await page.$$eval('#phraseList [data-phrase]', els => els.length);
  await page.click('#addPhrase');
  const afterAdd = await page.$$eval('#phraseList [data-phrase]', els => els.length);
  await page.click('#phraseList [data-del-phrase]');
  const afterDel = await page.$$eval('#phraseList [data-phrase]', els => els.length);
  await page.click('[data-cat="zugriff"]');
  await page.click('#updatePw');
  const pwNote = await page.textContent('#pwNote');
  await page.click('#saveSettings');
  const saveNote = await page.textContent('#saveNote');
  rec('settings-categories-crud', cat1.activeBtn === 'phrases' && cat1.panelVisible && cat1.modelleHidden && afterAdd === before + 1 && afterDel === afterAdd - 1 && pwNote.includes('Gespeichert') && saveNote.includes('Gespeichert'), { cat1, before, afterAdd, afterDel, pwNote, saveNote });

  // task-toggle from nav
  await page.goto(`${INDEX}?screen=nav&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  const tBefore = await page.getAttribute('[data-task-toggle="nightly"]', 'aria-checked');
  await page.click('[data-task-toggle="nightly"]');
  const tAfter = await page.evaluate(() => ({ checked: document.querySelector('[data-task-toggle="nightly"]').getAttribute('aria-checked'), chip: document.querySelector('#taskTbody [data-task-status="nightly"]').textContent }));
  await page.click('[data-task-toggle="nightly"]');
  const tReset = await page.evaluate(() => ({ checked: document.querySelector('[data-task-toggle="nightly"]').getAttribute('aria-checked'), chip: document.querySelector('#taskTbody [data-task-status="nightly"]').textContent }));
  rec('scheduled-task-toggle', tBefore === 'false' && tAfter.checked === 'true' && tAfter.chip === 'Aktiv' && tReset.checked === 'false' && tReset.chip === 'Pausiert', { tBefore, tAfter, tReset });

  // command palette via Ctrl+K + filtering + Enter navigation
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(90);
  const cmdOpen = await page.evaluate(() => ({ open: !document.querySelector('#overlay').hidden, focusId: document.activeElement.id, role: document.querySelector('#overlay .dialog').getAttribute('role'), modal: document.querySelector('#overlay .dialog').getAttribute('aria-modal') }));
  await page.fill('#cmdInput', 'kalender');
  const visibleItems = await page.$$eval('#cmdList .cmd-item', els => els.filter(e => !e.hidden).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  await navWait(page, () => page.keyboard.press('Enter'));
  const cmdScreen = await page.evaluate(() => document.documentElement.dataset.screen);
  rec('command-palette', cmdOpen.open && cmdOpen.focusId === 'cmdInput' && cmdOpen.role === 'dialog' && cmdOpen.modal === 'true' && visibleItems.length === 1 && visibleItems[0].includes('Kalender') && cmdScreen === 'calendar', { cmdOpen, visibleItems, cmdScreen });

  // calendar: events overlay, focus trap, Escape restores focus, new event, day switch
  await page.click('.ev[data-event="review"]');
  await page.waitForTimeout(90);
  const dlgOpen = await page.evaluate(() => ({ open: !document.querySelector('#overlay').hidden, dialogHasFocus: document.querySelector('#overlay .dialog').contains(document.activeElement), title: document.querySelector('#dialogTitle') ? document.querySelector('#dialogTitle').textContent : '' }));
  let trapped = true;
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => document.querySelector('#overlay .dialog').contains(document.activeElement));
    if (!inside) trapped = false;
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(240);
  const dlgClosed = await page.evaluate(() => ({ hidden: document.querySelector('#overlay').hidden, focusEvent: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.event || null : null }));
  rec('calendar-event-dialog', dlgOpen.open && dlgOpen.dialogHasFocus && dlgOpen.title === 'Design-Review omp-web' && trapped && dlgClosed.hidden && dlgClosed.focusEvent === 'review', { dlgOpen, trapped, dlgClosed });

  await page.click('#newEventBtn');
  await page.waitForTimeout(90);
  const newEv = await page.evaluate(() => ({ open: !document.querySelector('#overlay').hidden, title: document.querySelector('#dialogTitle').textContent, inputs: document.querySelectorAll('#overlay .input').length }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(240);
  const newEvClosed = await page.evaluate(() => document.querySelector('#overlay').hidden);
  rec('new-event-dialog', newEv.open && newEv.title === 'Neuer Termin' && newEv.inputs === 5 && newEvClosed, { newEv, newEvClosed });

  await page.click('.day-head[data-day="thu"]');
  const day1 = await page.evaluate(() => ({ active: document.querySelector('.day-head.active').dataset.day, selectedCols: document.querySelectorAll('.day-col.sel').length, holiday: document.querySelector('.day-col.sel').classList.contains('holiday') }));
  await page.click('#dayNext');
  const day2 = await page.evaluate(() => document.querySelector('.day-head.active').dataset.day);
  await page.click('#calToday');
  const day3 = await page.evaluate(() => document.querySelector('.day-head.active').dataset.day);
  rec('calendar-day-navigation', day1.active === 'thu' && day1.selectedCols === 1 && day1.holiday && day2 === 'fri' && day3 === 'mon', { day1, day2, day3 });

  // composer: model cycle + send draft
  await page.goto(`${INDEX}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  const model0 = await page.textContent('#valModel');
  await page.click('#chipModel');
  const model1 = await page.textContent('#valModel');
  await page.fill('#composerInput', 'Testnachricht aus dem Click-Dummy');
  const countBefore = await page.$$eval('#transcript .msg', els => els.length);
  await page.click('#sendBtn');
  const sent = await page.evaluate(() => {
    const msgs = document.querySelectorAll('#transcript .msg');
    const last = msgs[msgs.length - 1];
    return { count: msgs.length, lastText: last ? last.textContent.replace(/\s+/g, ' ').trim() : '', isUser: last ? last.classList.contains('user') : false, label: document.querySelector('#sendBtn .send-label').textContent, input: document.querySelector('#composerInput').value };
  });
  rec('composer-cycle-and-send', model0 === 'claude-sonnet-4-5' && model1 === 'gpt-5.2-codex' && sent.count === countBefore + 1 && sent.isUser && sent.lastText.includes('Testnachricht aus dem Click-Dummy') && sent.label === 'Gesendet' && sent.input === '', { model0, model1, countBefore, sent });

  // nav refresh + chat navigation via sidebar
  await navWait(page, () => page.click('.side-link[data-match="nav"]'));
  const navActive = await page.evaluate(() => ({ screen: document.documentElement.dataset.screen, activeLink: document.querySelector('.side-link.active').dataset.match }));
  rec('sidebar-navigation', navActive.screen === 'nav' && navActive.activeLink === 'nav', navActive);
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await trackPage(page, 'interactions-mobile');
  await page.goto(`${INDEX}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  const tab0 = await page.evaluate(() => document.querySelector('.tab-btn.active').dataset.go);
  await page.click('#railToggle');
  await page.waitForTimeout(190);
  const railOpen = await page.evaluate(() => {
    const rail = document.querySelector('#rail');
    return { open: rail.classList.contains('open'), visibility: getComputedStyle(rail).visibility, expanded: document.querySelector('#railToggle').getAttribute('aria-expanded'), focusInRail: rail.contains(document.activeElement), focusId: document.activeElement.id };
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(320);
  const railClosed = await page.evaluate(() => ({ open: document.querySelector('#rail').classList.contains('open'), expanded: document.querySelector('#railToggle').getAttribute('aria-expanded'), focusReturned: document.activeElement.id === 'railToggle', visibility: getComputedStyle(document.querySelector('#rail')).visibility }));
  rec('mobile-rail-drawer', tab0 === 'chat' && railOpen.open && railOpen.visibility === 'visible' && railOpen.expanded === 'true' && railOpen.focusInRail && !railClosed.open && railClosed.expanded === 'false' && railClosed.focusReturned && railClosed.visibility === 'hidden', { tab0, railOpen, railClosed });

  await navWait(page, () => page.click('.tab-btn[data-go="calendar"]'));
  const calTab = await page.evaluate(() => ({ screen: document.documentElement.dataset.screen, activeTab: document.querySelector('.tab-btn.active').dataset.go, hasDayChips: document.querySelectorAll('.day-chip').length, agenda: document.querySelectorAll('.agenda-ev').length }));
  await page.click('.agenda-ev[data-event="review"]');
  await page.waitForTimeout(80);
  const mDlg = await page.evaluate(() => ({ open: !document.querySelector('#overlay').hidden, title: document.querySelector('#dialogTitle').textContent, focusInside: document.querySelector('#overlay .dialog').contains(document.activeElement) }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(230);
  const mDlgClosed = await page.evaluate(() => document.querySelector('#overlay').hidden);
  // mobile calendar scrollable feeds must not cause page horizontal overflow; transcript exactly fits
  rec('mobile-calendar-view', calTab.screen === 'calendar' && calTab.activeTab === 'calendar' && calTab.hasDayChips === 5 && calTab.agenda === 3 && mDlg.open && mDlg.title === 'Design-Review omp-web' && mDlg.focusInside && mDlgClosed, { calTab, mDlg, mDlgClosed });

  await page.goto(`${INDEX}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  const chatFit = await page.evaluate(() => {
    const tr = document.querySelector('.transcript');
    return { scrollHeight: tr.scrollHeight, clientHeight: tr.clientHeight, fullyVisible: tr.scrollHeight <= tr.clientHeight + 1, completeGoal: document.querySelector('.run-summary') ? true : true, secondAgentVisible: (() => { const msgs = document.querySelectorAll('.msg.agent'); const last = msgs[msgs.length - 1]; const r = last.getBoundingClientRect(); const trR = tr.getBoundingClientRect(); return r.bottom <= trR.bottom + 1; })() };
  });
  rec('mobile-chat-run-fits-viewport', chatFit.fullyVisible && chatFit.secondAgentVisible, chatFit);
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  await trackPage(page, 'interactions-tablet-1024');
  await page.goto(`${INDEX}?screen=nav&theme=dark`, { waitUntil: 'load' });
  await ready(page);
  const railBefore = await page.evaluate(() => getComputedStyle(document.querySelector('#rail')).visibility);
  await page.click('#railToggle');
  await page.waitForTimeout(200);
  const railOpen = await page.evaluate(() => {
    const r = document.querySelector('#rail');
    const rect = r.getBoundingClientRect();
    return { open: r.classList.contains('open'), visibility: getComputedStyle(r).visibility, left: Math.round(rect.left), right: Math.round(rect.right), innerWidth: window.innerWidth, focusInRail: r.contains(document.activeElement), expanded: document.querySelector('#railToggle').getAttribute('aria-expanded'), docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(320);
  const railClosed = await page.evaluate(() => ({ open: document.querySelector('#rail').classList.contains('open'), visibility: getComputedStyle(document.querySelector('#rail')).visibility, focusReturned: document.activeElement.id === 'railToggle' }));
  rec('tablet-1024-rail-drawer', railBefore === 'hidden' && railOpen.open && railOpen.visibility === 'visible' && railOpen.left >= 0 && railOpen.right <= railOpen.innerWidth + 1 && railOpen.focusInRail && railOpen.expanded === 'true' && railOpen.docOverflow === 0 && !railClosed.open && railClosed.visibility === 'hidden' && railClosed.focusReturned, { railBefore, railOpen, railClosed });
  await ctx.close();
}

const interactionsPass = interactions.every(i => i.pass);
checks.interactions = { pass: interactionsPass, count: interactions.length, passed: interactions.filter(i => i.pass).length, results: interactions };

/* ---------- summary ---------- */
const summaryKeys = ['externalRequests', 'consoleAndPageErrors', 'horizontalOverflow', 'touchTargets', 'contrast', 'fonts', 'icons', 'accessibleNames', 'reducedMotion', 'focusVisible', 'interactions', 'png'];
const summary = {};
let overall = true;
for (const k of summaryKeys) { summary[k] = checks[k].pass; if (!checks[k].pass) overall = false; }

const result = {
  slug: 'broadsheet',
  generatedAt: new Date().toISOString(),
  tool: 'verify.mjs',
  command: 'taskset -c 0,1 node verify.mjs',
  environment: { browser: 'Chrome for Testing', browserVersion: version, engine: 'Chromium (headless)', executable: CHROME, playwrightCore: playwrightVersion, node: process.version, platform: process.platform, offline: true,
    viewports: VIEWPORTS.map(v => `${v.width}x${v.height}`), themes: THEMES, screens: SCREENS, pagesChecked, deviceScaleFactor: 1 },
  summary,
  overall: overall ? 'pass' : 'fail',
  checks
};

fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n');
console.log('Broadsheet verify — overall:', result.overall);
for (const k of summaryKeys) console.log(`  ${summary[k] ? 'PASS' : 'FAIL'}  ${k}`);
console.log(`  pages=${pagesChecked} textNodes=${checks.contrast.textNodesChecked} inputs=${checks.contrast.inputsChecked} minContrast=${checks.contrast.minRatio} touchControls=${checks.touchTargets.controlsMeasured} minTouch=${checks.touchTargets.minWidthPx}x${checks.touchTargets.minHeightPx} maxOverflowDelta=${checks.horizontalOverflow.maxScrollWidthDeltaPx}`);
if (!checks.contrast.pass) console.log('contrast violations:', JSON.stringify(checks.contrast.violations.slice(0, 8), null, 2));
if (!checks.touchTargets.pass) console.log('touch violations:', JSON.stringify(checks.touchTargets.violations.slice(0, 12), null, 2));
if (!checks.horizontalOverflow.pass) console.log('overflow violations:', JSON.stringify(checks.horizontalOverflow.violations.slice(0, 4), null, 2));
if (!checks.accessibleNames.pass) console.log('unnamed controls:', JSON.stringify(checks.accessibleNames.unnamed.slice(0, 12), null, 2));
if (!checks.interactions.pass) { for (const i of interactions) if (!i.pass) console.log('interaction FAIL', i.name, JSON.stringify(i.detail)); }
if (!checks.reducedMotion.pass) console.log('motion:', JSON.stringify(checks.reducedMotion, null, 3).slice(0, 1800));
await browser.close();
process.exitCode = overall ? 0 : 1;
