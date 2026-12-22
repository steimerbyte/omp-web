// Mosaik concept verification — real measurements in headless Chrome (Playwright-core).
// Run: taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/mosaik/verify.mjs
import { chromium } from 'playwright-core';
import { readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME_BIN || '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';
const PAGE_URL = pathToFileURL(path.join(DIR, 'index.html')).href;
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 },
];
const THEMES = ['dark', 'light'];
const SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];

const readPngSize = (file) => {
  const buf = readFileSync(file);
  if (buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
};

// Runs inside the page: contrast of every visible text node, overflow, controls.
const pageAudit = ({ isMobile }) => {
  const parseColor = (str) => {
    const m = String(str).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,/\s]+/).filter(Boolean).map(Number);
    if (p.length < 3 || p.some((n) => Number.isNaN(n))) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const effBg = (el) => {
    const chain = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    let gradient = false;
    for (let i = chain.length - 1; i >= 0; i--) {
      const cs = getComputedStyle(chain[i]);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') gradient = true;
      const c = parseColor(cs.backgroundColor);
      if (c && c.a > 0) bg = over(c, bg);
    }
    return { bg, gradient };
  };
  const describe = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    return el.tagName.toLowerCase() + cls;
  };

  const visible = (el) => {
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  // ---- Contrast over direct text owners ----
  const pairs = [];
  const failures = [];
  const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'HEAD', 'TITLE', 'META', 'LINK', 'svg', 'SVG', 'path', 'use']);
  const all = document.querySelectorAll('body *');
  for (const el of all) {
    if (skipTags.has(el.tagName)) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    if (el.disabled) continue;
    if (!visible(el)) continue;
    let direct = '';
    for (const n of el.childNodes) if (n.nodeType === 3) direct += n.textContent;
    direct = direct.replace(/\s+/g, ' ').trim();
    if (!direct) continue;
    const cs = getComputedStyle(el);
    const fgRaw = parseColor(cs.color);
    if (!fgRaw) continue;
    const { bg, gradient } = effBg(el);
    const fg = fgRaw.a < 0.999 ? over(fgRaw, bg) : fgRaw;
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const req = large ? 3 : 4.5;
    const cr = ratio(fg, bg);
    const rec = {
      sel: describe(el), text: direct.slice(0, 44), fg: hex(fg), bg: hex(bg), size: +size.toFixed(1), weight,
      ratio: +cr.toFixed(2), req, gradient,
    };
    pairs.push(rec);
    if (cr + 0.01 < req) failures.push(rec);
  }
  pairs.sort((a, b) => a.ratio - b.ratio);
  const min = pairs[0] || null;

  // ---- Horizontal overflow ----
  const de = document.documentElement;
  const vw = window.innerWidth;
  const offenders = [];
  for (const el of all) {
    if (skipTags.has(el.tagName)) continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 || r.left < -1) offenders.push({ sel: describe(el), left: Math.round(r.left), right: Math.round(r.right), text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30) });
  }
  const overflow = {
    ok: de.scrollWidth <= de.clientWidth && document.body.scrollWidth <= de.clientWidth && offenders.length === 0,
    scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, bodyScrollWidth: document.body.scrollWidth, innerWidth: vw,
    offenders: offenders.slice(0, 6),
  };

  // ---- Clipped text: overflow without intentional single-line ellipsis ----
  const clipped = [];
  const ellipsisTruncated = [];
  for (const el of all) {
    if (skipTags.has(el.tagName)) continue;
    if (el.closest('[hidden]') || el.closest('[aria-hidden="true"]')) continue;
    if (String(el.className || '').includes('sr-only')) continue;
    let directText = '';
    for (const n of el.childNodes) if (n.nodeType === 3) directText += n.textContent;
    let txtSource = directText;
    if (!txtSource.trim()) {
      const kids = [...el.children].filter((c) => getComputedStyle(c).display !== 'none');
      const inlineOnly = kids.length > 0 && kids.every((c) => ['inline', 'inline-block', 'inline-flex'].includes(getComputedStyle(c).display));
      if (inlineOnly) txtSource = el.textContent || '';
    }
    const direct = txtSource.replace(/\s+/g, ' ').trim();
    if (!direct) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const hiddenX = cs.overflowX !== 'visible';
    const hiddenY = cs.overflowY !== 'visible';
    if (!hiddenX && !hiddenY) continue;
    const dx = el.scrollWidth - el.clientWidth;
    const dy = el.scrollHeight - el.clientHeight;
    if (cs.textOverflow === 'ellipsis' && (cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre')) {
      if (hiddenX && dx > 1) ellipsisTruncated.push({ sel: describe(el), sw: el.scrollWidth, cw: el.clientWidth, text: direct.slice(0, 32) });
      continue;
    }
    if ((hiddenX && dx > 1) || (hiddenY && dy > 1)) {
      clipped.push({ sel: describe(el), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, text: direct.slice(0, 36) });
    }
  }

  // ---- Interactive controls: touch targets (mobile) + accessible names ----
  const nameOf = (el) => {
    const aria = el.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim();
    const labelledby = el.getAttribute('aria-labelledby');
    if (labelledby) {
      const t = labelledby.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ').trim();
      if (t) return t;
    }
    if (el.labels && el.labels.length) {
      const t = [...el.labels].map((l) => l.innerText || l.textContent || '').join(' ').replace(/\s+/g, ' ').trim();
      if (t) return t;
    }
    const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt) return txt;
    return (el.getAttribute('title') || '').trim();
  };
  const interactiveSel = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
  const controls = [];
  const touchViolations = [];
  const unnamed = [];
  for (const el of document.querySelectorAll(interactiveSel)) {
    if (el.closest('[hidden]')) continue;
    if (!visible(el)) continue;
    if (el.classList.contains('transcript')) continue; // scroll region, not a touch target
    const name = nameOf(el);
    if (!name) unnamed.push(describe(el));
    const target = el;
    const r = target.getBoundingClientRect();
    const rec = { sel: describe(el), name: name.slice(0, 36), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
    controls.push(rec);
    if (isMobile && (r.width < 43.9 || r.height < 43.9)) {
      touchViolations.push({ ...rec, target: describe(target) });
    }
  }

  return {
    pairs: pairs.length, min, lowest: pairs.slice(0, 6), failures,
    overflow, clipped, ellipsisTruncated,
    controlsCount: controls.length, touchViolations, unnamed,
  };
};

const now = () => new Date().toISOString();
const settleAnimations = async (p) => {
  await p.waitForTimeout(40);
  await p.evaluate(async () => {
    const finite = document.getAnimations().filter((a) => {
      try { return a.effect.getComputedTiming().iterations !== Infinity; } catch (_) { return true; }
    });
    await Promise.all(finite.map((a) => a.finished.catch(() => {})));
  });
};
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const version = await browser.version();

const externalRequests = [];
const consoleErrors = [];
const pageErrors = [];
let currentKey = '';
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on('request', (req) => {
  const url = req.url();
  if (!/^(file:|data:|about:|blob:)/.test(url)) externalRequests.push({ key: currentKey, url });
});
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ key: currentKey, text: msg.text() }); });
page.on('pageerror', (err) => pageErrors.push({ key: currentKey, text: String(err) }));

const matrices = [];
const allLowest = [];
let totalPairs = 0;
let allFailures = [];
let touchChecked = 0;
let touchViolations = [];
let unnamedAll = [];
let overflowViolations = 0;
let clippedAll = [];
let ellipsisAll = [];

for (const vp of VIEWPORTS) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  for (const theme of THEMES) {
    for (const screen of SCREENS) {
      currentKey = `${vp.name}/${vp.width}x${vp.height}/${theme}/${screen}`;
      await page.goto(`${PAGE_URL}?screen=${screen}&theme=${theme}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await settleAnimations(page);
      const audit = await page.evaluate(pageAudit, { isMobile: vp.name === 'mobile' });
      const extThis = externalRequests.filter((r) => r.key === currentKey).length;
      const errThis = consoleErrors.filter((r) => r.key === currentKey).length + pageErrors.filter((r) => r.key === currentKey).length;
      matrices.push({
        viewport: `${vp.width}x${vp.height}`, theme, screen,
        externalRequests: extThis, errors: errThis,
        overflow: audit.overflow.ok, scrollWidth: audit.overflow.scrollWidth,
        minContrast: audit.min ? audit.min.ratio : null,
        contrastFailures: audit.failures.length,
        touchViolations: audit.touchViolations.length,
        clippedTexts: audit.clipped.length,
        ellipsisTruncations: audit.ellipsisTruncated.length,
      });
      clippedAll.push(...audit.clipped.map((c) => ({ ...c, key: currentKey })));
      ellipsisAll.push(...audit.ellipsisTruncated.map((c) => ({ ...c, key: currentKey })));
      totalPairs += audit.pairs;
      for (const l of audit.lowest) allLowest.push({ ...l, key: currentKey });
      allFailures.push(...audit.failures.map((f) => ({ ...f, key: currentKey })));
      if (!audit.overflow.ok) overflowViolations++;
      if (vp.name === 'mobile') { touchChecked += audit.controlsCount; touchViolations.push(...audit.touchViolations.map((t) => ({ ...t, key: currentKey }))); }
      if (audit.unnamed.length) unnamedAll.push(...audit.unnamed.map((u) => ({ key: currentKey, sel: u })));
    }
  }
}

allLowest.sort((a, b) => a.ratio - b.ratio);
const lowestUnique = allLowest.slice(0, 12);

// ---- Reduced motion ----
const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const rmPage = await rmCtx.newPage();
await rmPage.goto(`${PAGE_URL}?screen=chat&theme=dark`, { waitUntil: 'load' });
await rmPage.waitForTimeout(150);
const reducedMotion = await rmPage.evaluate(() => {
  const q = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { sel, animationName: cs.animationName, animationDuration: cs.animationDuration, transitionDuration: cs.transitionDuration };
  };
  const samples = ['.card', '.btn', '.tab', '.session-tile'].map(q).filter(Boolean);
  return {
    mediaMatches: matchMedia('(prefers-reduced-motion: reduce)').matches,
    samples,
    respected: samples.every((s) => s.animationDuration.split(',').every((v) => parseFloat(v) === 0) && s.transitionDuration.split(',').every((v) => parseFloat(v) === 0)),
  };
});
await rmCtx.close();

// ---- Focus-visible + overlay focus traps + interactions (desktop + mobile) ----
const focusSamples = [];
const overlayTests = [];
const interactions = {};
const findVisible = async (p, sels) => {
  for (const sel of sels) {
    const loc = p.locator(sel).filter({ visible: true });
    if (await loc.count()) return { loc: loc.first(), sel };
  }
  return null;
};
async function testOverlay(p, label, { triggerSels, overlaySel }) {
  const trig = await findVisible(p, triggerSels);
  if (!trig) { overlayTests.push({ label, passed: false, reason: 'trigger not found' }); return; }
  await trig.loc.click();
  await p.waitForTimeout(120);
  const opened = await p.evaluate((sel) => {
    const ov = document.querySelector(sel);
    if (!ov) return { ok: false };
    const cs = getComputedStyle(ov);
    const r = ov.getBoundingClientRect();
    return { ok: !ov.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, activeInside: ov.contains(document.activeElement), active: document.activeElement?.className || document.activeElement?.tagName };
  }, overlaySel);
  let trap = true;
  if (opened.ok) {
    for (let i = 0; i < 14; i++) {
      await p.keyboard.press('Tab');
      const inside = await p.evaluate((sel) => document.querySelector(sel).contains(document.activeElement), overlaySel);
      if (!inside) { trap = false; break; }
    }
  }
  await p.keyboard.press('Escape');
  await p.waitForTimeout(120);
  const closed = await p.evaluate(({ sel, triggerSel }) => {
    const ov = document.querySelector(sel);
    const trg = document.querySelector(triggerSel);
    return { hidden: ov.hidden || getComputedStyle(ov).display === 'none' || getComputedStyle(ov).visibility === 'hidden', focusBack: trg === document.activeElement || (trg ? trg.contains(document.activeElement) : false) };
  }, { sel: overlaySel, triggerSel: trig.sel });
  overlayTests.push({ label, trigger: trig.sel, overlay: overlaySel, opened: opened.ok, focusInsideOnOpen: opened.activeInside, tabTrapHeld: trap, closedOnEscape: closed.hidden, focusReturned: closed.focusBack, passed: opened.ok && opened.activeInside && trap && closed.hidden && closed.focusBack });
}

for (const cfg of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  await page.setViewportSize({ width: cfg.width, height: cfg.height });
  await page.goto(`${PAGE_URL}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // Focus-visible: Tab through first controls
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  const seen = [];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
      // Inputs inside a field wrapper may show the ring on the wrapper (:focus-within)
      let wrapperOutline = '';
      for (let p = el.parentElement, k = 0; p && k < 3; p = p.parentElement, k++) {
        const pcs = getComputedStyle(p);
        if (pcs.outlineStyle !== 'none' && parseFloat(pcs.outlineWidth) > 0) { wrapperOutline = `${pcs.outlineStyle} ${pcs.outlineWidth}`; break; }
      }
      return {
        sel: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : ''),
        focusVisible: el.matches(':focus-visible'),
        outline: outline ? `${cs.outlineStyle} ${cs.outlineWidth}` : (wrapperOutline ? `wrapper ${wrapperOutline}` : `${cs.outlineStyle} ${cs.outlineWidth}`),
        indicator: outline || !!wrapperOutline || cs.boxShadow !== 'none',
      };
    });
    if (info) seen.push(info);
  }
  focusSamples.push({ viewport: cfg.name, steps: seen, allIndicated: seen.every((s) => s.indicator), allFocusVisible: seen.every((s) => s.focusVisible) });

  // Overlay focus traps
  await page.goto(`${PAGE_URL}?screen=calendar&theme=dark`, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await testOverlay(page, `${cfg.name}: eventDialog`, {
    triggerSels: cfg.name === 'mobile' ? ['.day-event[data-event="review"]', '[data-event="review"]'] : ['.event-pill[data-event="review"]', '[data-event="review"]'],
    overlaySel: '#eventDialog',
  });
  await page.goto(`${PAGE_URL}?screen=nav&theme=dark`, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await testOverlay(page, `${cfg.name}: projectSwitcher`, {
    triggerSels: ['.project-row[data-open-overlay="projectSwitcher"]'],
    overlaySel: '#projectSwitcher',
  });
  await page.goto(`${PAGE_URL}?screen=settings&theme=dark`, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await testOverlay(page, `${cfg.name}: settingsSheet`, {
    triggerSels: ['[data-sheet="models"]'],
    overlaySel: '#settingsSheet',
  });
}

// Theme toggle + tab navigation (desktop)
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${PAGE_URL}?screen=chat&theme=dark`, { waitUntil: 'load' });
await page.waitForTimeout(200);
const beforeTheme = await page.evaluate(() => document.documentElement.dataset.theme || document.body.dataset.theme);
await page.locator('#themeToggle').click();
await page.waitForTimeout(100);
const afterTheme = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme || document.body.dataset.theme, url: location.search }));
await page.locator('.app-tabs [data-nav="calendar"]').click();
await page.waitForTimeout(250);
const afterTab = await page.evaluate(() => ({ calHidden: document.getElementById('screen-calendar').hidden, chatHidden: document.getElementById('screen-chat').hidden, url: location.search, pressed: document.querySelector('.app-tabs [data-nav="calendar"]').getAttribute('aria-current') }));
interactions.themeToggle = { before: beforeTheme, after: afterTheme.theme, urlSearch: afterTheme.url, changed: beforeTheme !== afterTheme.theme };
interactions.tabNav = { calendarVisible: !afterTab.calHidden, chatHidden: afterTab.chatHidden, urlSearch: afterTab.url, ariaCurrent: afterTab.pressed };

// ---- Assets: manifest + PNG IHDR + fonts ----
const manifest = JSON.parse(readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
const pngItems = manifest.screenshots.map((s) => {
  const file = path.join(DIR, s.file);
  const exists = existsSync(file);
  const st = exists ? readPngSize(file) : null;
  const expectedW = s.viewport?.startsWith('mobile') ? 390 : 1440;
  const expectedH = s.viewport?.startsWith('mobile') ? 844 : 900;
  return {
    file: s.file, screen: s.screen, viewport: s.viewport, theme: s.theme,
    exists, width: st?.width, height: st?.height, bytes: st?.bytes,
    ok: !!st && st.width === s.width && st.height === s.height && st.width === expectedW && st.height === expectedH && st.bytes === statSync(file).size,
  };
});
const fonts = await page.evaluate(() => {
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`);
  return {
    loaded: [...new Set(loaded)],
    checks: {
      'Space Grotesk': document.fonts.check('600 16px "Space Grotesk"'),
      'Inter': document.fonts.check('400 16px "Inter"'),
      'Geist Mono': document.fonts.check('400 16px "Geist Mono"'),
    },
  };
});

// ---- Summary ----
const summary = {
  pagesChecked: matrices.length,
  externalRequests: externalRequests.length,
  consoleErrors: consoleErrors.length,
  pageErrors: pageErrors.length,
  overflowViolations,
  clippedTexts: clippedAll.length,
  ellipsisTruncations: ellipsisAll.length,
  contrastPairsChecked: totalPairs,
  minContrast: lowestUnique[0]?.ratio ?? null,
  contrastFailures: allFailures.length,
  touchTargetsChecked: touchChecked,
  touchTargetViolations: touchViolations.length,
  unnamedControls: unnamedAll.length,
  reducedMotionRespected: reducedMotion.respected,
  focusVisiblePassed: focusSamples.every((f) => f.allIndicated && f.allFocusVisible),
  focusTrapsPassed: overlayTests.every((t) => t.passed),
  pngCount: pngItems.length,
  pngAllValid: pngItems.every((p) => p.ok),
  fontsLoaded: Object.values(fonts.checks).every(Boolean),
  themeToggleWorks: interactions.themeToggle.changed,
  tabNavWorks: interactions.tabNav.calendarVisible && interactions.tabNav.chatHidden,
};

const report = {
  slug: 'mosaik',
  generatedAt: now(),
  browser: {
    name: 'Google Chrome for Testing (headless, Playwright-core)',
    version,
    executable: CHROME,
  },
  method: 'Playwright-core 1.65.1, file:// offline, 360 ms settle, computed colors via WCAG 2.x relative luminance; backgrounds alpha-composited up the DOM chain; large text >=24px (or >=18.66px bold): 3:1, else 4.5:1.',
  viewports: VIEWPORTS.map((v) => `${v.width}x${v.height}`),
  themes: THEMES,
  screens: SCREENS,
  summary,
  matrices,
  contrast: {
    min: lowestUnique[0] || null,
    lowest: lowestUnique,
    failures: allFailures.slice(0, 40),
  },
  touchTargets: {
    viewport: '390x844',
    checked: touchChecked,
    violations: touchViolations,
  },
  unnamedControls: unnamedAll.slice(0, 20),
  overflow: {
    violations: matrices.filter((m) => !m.overflow).map((m) => `${m.viewport}/${m.theme}/${m.screen}`),
  },
  clippedTexts: clippedAll.slice(0, 60),
  ellipsisTruncations: ellipsisAll.slice(0, 60),
  focus: { samples: focusSamples, overlays: overlayTests },
  reducedMotion,
  interactions,
  fonts,
  assets: {
    png: { count: pngItems.length, allValid: pngItems.every((p) => p.ok), items: pngItems },
    manifestValid: manifest.screenshots.every((s) => s.width && s.height && s.file && existsSync(path.join(DIR, s.file))),
  },
  errors: { console: consoleErrors.slice(0, 10), page: pageErrors.slice(0, 10), external: externalRequests.slice(0, 10) },
};

writeFileSync(path.join(DIR, 'checks.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
if (allFailures.length) console.log('CONTRAST FAILURES:', JSON.stringify(allFailures.slice(0, 15), null, 1));
if (clippedAll.length) console.log('CLIPPED TEXTS:', JSON.stringify(clippedAll.slice(0, 30), null, 1));
if (touchViolations.length) console.log('TOUCH VIOLATIONS:', JSON.stringify(touchViolations.slice(0, 30), null, 1));
if (unnamedAll.length) console.log('UNNAMED:', JSON.stringify(unnamedAll.slice(0, 15), null, 1));
for (const t of overlayTests) if (!t.passed) console.log('OVERLAY FAIL:', JSON.stringify(t));
for (const f of focusSamples) if (!f.allIndicated || !f.allFocusVisible) console.log('FOCUS FAIL:', JSON.stringify(f));
console.log('OVERFLOW:', JSON.stringify(report.overflow));
console.log('INTERACTIONS:', JSON.stringify(interactions));
await browser.close();
