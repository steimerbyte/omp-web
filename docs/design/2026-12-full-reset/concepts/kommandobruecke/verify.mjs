// Misst reale Werte für QA: externe Requests, Fehler, Overflow, Kontrast, Touch-Ziele, Reduced Motion, PNG-Größen.
// Ergebnis: checks.json
import { chromium } from '/home/steimerbyte/workspace/omp-web-steimerbyte/node_modules/playwright-core/index.mjs';
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document.getAnimations().filter((a) => {
      const t = a.effect && a.effect.getComputedTiming();
      return t && t.iterations !== Infinity && a.playState === 'running';
    });
    await Promise.race([Promise.all(finite.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
  });
  await page.waitForTimeout(80);
}

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PNG_DIR = path.join(ROOT, 'png');
const CHROME = '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 },
];
const SCREENS = ['chat', 'nav', 'calendar', 'settings', 'palette', 'login'];
const THEMES = ['dark', 'light'];
const EXPECTED_PNGS = [
  'desktop-chat-dark.png', 'desktop-chat-light.png',
  'desktop-nav-dark.png', 'desktop-nav-light.png',
  'desktop-calendar-dark.png', 'desktop-calendar-light.png',
  'desktop-settings-dark.png', 'desktop-settings-light.png',
  'desktop-login-dark.png', 'desktop-login-light.png',
  'mobile-chat-dark.png', 'mobile-chat-light.png',
  'mobile-calendar-dark.png', 'mobile-calendar-light.png',
  'mobile-palette-dark.png', 'mobile-palette-light.png',
  'mobile-settings-dark.png', 'mobile-settings-light.png',
];

function inspectPage({ checkTouch }) {
  const parse = (str) => {
    const m = str && str.match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 0];
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const over = (fg, bg) => {
    const a = fg[3];
    return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const selectorOf = (el) => {
    if (el.id) return '#' + el.id;
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 3).join('.');
    return el.tagName.toLowerCase() + (cls ? '.' + cls : '');
  };
  const effBg = (el) => {
    const chain = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    chain.reverse();
    let bg = [255, 255, 255, 1];
    for (const n of chain) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) bg = over(c, bg);
    }
    return bg;
  };
  const isVisible = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.closest('[hidden], .sr-only')) return false;
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  };

  // ---------- Kontrast ----------
  const violations = [];
  const seen = new Set();
  let checked = 0;
  let minRatio = Infinity;
  let minSample = null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el) continue;
    if (el.closest('svg, script, style, template, noscript, [hidden], .sr-only, [aria-hidden="true"]')) continue;
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    if (!(fs > 0)) continue;
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const bg = effBg(el);
    const fg = over(parse(cs.color), bg);
    const cr = ratio(fg, bg);
    checked++;
    const threshold = (fs >= 24 || (fs >= 18.66 && fw >= 700)) ? 3 : 4.5;
    const bgCss = `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`;
    const sample = {
      ratio: Math.round(cr * 100) / 100,
      threshold,
      text: text.slice(0, 48),
      selector: selectorOf(el),
      fg: cs.color,
      bg: bgCss,
      fontSize: fs,
      fontWeight: fw,
    };
    if (cr < minRatio) { minRatio = cr; minSample = sample; }
    if (cr < threshold - 0.01) {
      const key = sample.selector + '|' + sample.fg + '|' + sample.bg + '|' + Math.round(fs);
      if (!seen.has(key)) { seen.add(key); violations.push(sample); }
    }
  }

  // ---------- Overflow ----------
  const de = document.documentElement;
  const bd = document.body;
  const app = document.querySelector('.app');
  const overflow = {
    rootScrollWidth: de.scrollWidth, rootClientWidth: de.clientWidth,
    bodyScrollWidth: bd.scrollWidth, bodyClientWidth: bd.clientWidth,
    appScrollWidth: app ? app.scrollWidth : null, appClientWidth: app ? app.clientWidth : null,
    hasOverflow: de.scrollWidth > de.clientWidth || bd.scrollWidth > bd.clientWidth || (app ? app.scrollWidth > app.clientWidth : false),
  };

  // ---------- Touch-Ziele ----------
  let touch = null;
  if (checkTouch) {
    const tViolations = [];
    let controlsChecked = 0;
    let minW = Infinity, minH = Infinity;
    const els = [...document.querySelectorAll('a[href],button,input,textarea,select,[role="button"],[role="switch"],[tabindex]:not([tabindex="-1"])')];
    for (const el of els) {
      if (el.closest('[hidden], .sr-only, svg, [inert], [aria-hidden="true"]')) continue;
      if (el.disabled) continue;
      if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      controlsChecked++;
      const w = Math.round(r.width * 10) / 10;
      const h = Math.round(r.height * 10) / 10;
      if (w >= 44 - 0.05 && h >= 44 - 0.05) {
        minW = Math.min(minW, w);
        minH = Math.min(minH, h);
      } else {
        tViolations.push({
          selector: selectorOf(el),
          w, h,
          text: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
        });
      }
    }
    touch = {
      minTarget: 44,
      controlsChecked,
      minPassingWidth: minW === Infinity ? null : minW,
      minPassingHeight: minH === Infinity ? null : minH,
      violations: tViolations,
    };
  }

  // ---------- Overlay-A11y (Nav-Sheet / Befehlspalette) ----------
  let overlay = null;
  {
    const navSheet = document.querySelector('#navSheet');
    const navScrim = document.querySelector('#navScrim');
    const palLayer = document.querySelector('#paletteLayer');
    const shown = (el) => {
      if (!el || el.hidden) return false;
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden';
    };
    const navOpen = shown(navSheet);
    const palOpen = shown(palLayer) && !navOpen;
    if (navOpen || palOpen) {
      const allowed = palOpen ? [palLayer] : [navScrim, navSheet].filter(Boolean);
      const dialog = palOpen ? palLayer : navSheet;
      const isAllowed = (node) => allowed.some((a) => a && (a === node || a.contains(node)));
      const ctrlSel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], [onclick], [tabindex]:not([tabindex="-1"])';
      const isShown = (el) => {
        if (!el || !el.isConnected) return false;
        let p = el;
        while (p && p.nodeType === 1) {
          const cs = getComputedStyle(p);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
          p = p.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width >= 2 && r.height >= 2;
      };
      const isProtected = (el) => {
        for (let q = el; q && q.nodeType === 1; q = q.parentElement) {
          if (q.hasAttribute('inert')) return true;
          if (q.getAttribute('aria-hidden') === 'true') return true;
        }
        return false;
      };
      let bgControls = 0, bgProtected = 0, covered = 0, coveredProtected = 0;
      const unprotectedSamples = [];
      for (const ctrl of document.querySelectorAll(ctrlSel)) {
        if (isAllowed(ctrl)) continue;
        if (!isShown(ctrl)) continue;
        const ccs = getComputedStyle(ctrl);
        if (ccs.pointerEvents === 'none') continue;
        if (ctrl.disabled || ctrl.getAttribute('aria-disabled') === 'true') continue;
        const cr = ctrl.getBoundingClientRect();
        if (cr.width < 4 || cr.height < 4 || cr.right <= 0 || cr.left >= window.innerWidth || cr.bottom <= 0 || cr.top >= window.innerHeight) continue;
        bgControls++;
        const prot = isProtected(ctrl);
        if (prot) bgProtected++;
        else if (unprotectedSamples.length < 5) unprotectedSamples.push({ selector: selectorOf(ctrl), kind: 'background' });
        const cx = Math.min(Math.max((cr.left + cr.right) / 2, 0), window.innerWidth - 1);
        const cy = Math.min(Math.max((cr.top + cr.bottom) / 2, 0), window.innerHeight - 1);
        let isCovered = false;
        if (document.elementFromPoint) {
          const hit = document.elementFromPoint(cx, cy);
          if (hit && isAllowed(hit) && !ctrl.contains(hit)) isCovered = true;
        }
        if (isCovered) {
          covered++;
          if (prot) coveredProtected++;
          else if (unprotectedSamples.length < 10) unprotectedSamples.push({ selector: selectorOf(ctrl), kind: 'covered' });
        }
      }
      const active = document.activeElement;
      const focusInside = !!(active && dialog && dialog.contains(active));
      const issues = (covered - coveredProtected) + (bgControls > 0 && bgProtected === 0 ? 1 : 0) + (focusInside ? 0 : 1);
      overlay = {
        open: palOpen ? 'palette' : 'nav',
        allowed: allowed.map((a) => selectorOf(a)),
        backgroundControls: bgControls,
        backgroundProtected: bgProtected,
        coveredControls: covered,
        coveredProtected,
        coveredUnprotected: covered - coveredProtected,
        focusInside,
        activeElement: active ? selectorOf(active) : null,
        issues,
        unprotectedSamples,
      };
    }
  }

  return {
    overflow,
    contrast: {
      textNodesChecked: checked,
      minRatio: Math.round(minRatio * 100) / 100,
      minSample,
      violations,
    },
    touch,
    overlay,
  };
}

function readPng(buf) {
  const sigOk = buf.length > 24 && buf.toString('hex', 0, 8) === '89504e470d0a1a0a';
  return { sigOk, width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

async function main() {
  const { origin, close } = await startServer();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const browserVersion = browser.version();
  const runs = [];
  const externalRequests = [];
  const consoleErrors = [];
  const pageErrors = [];
  const httpErrors = [];
  try {
    for (const screen of SCREENS) {
      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
          const page = await ctx.newPage();
          const runExt = [], runConsole = [], runPageErr = [], runHttp = [];
          page.on('request', (req) => {
            const u = req.url();
            if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) {
              runExt.push(u);
              externalRequests.push({ screen, viewport: vp.name, theme, url: u });
            }
          });
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              runConsole.push(msg.text());
              consoleErrors.push({ screen, viewport: vp.name, theme, text: msg.text() });
            }
          });
          page.on('pageerror', (err) => {
            const text = String(err && err.message ? err.message : err);
            runPageErr.push(text);
            pageErrors.push({ screen, viewport: vp.name, theme, text });
          });
          page.on('response', (res) => {
            if (res.status() >= 400) {
              const entry = { screen, viewport: vp.name, theme, url: res.url(), status: res.status() };
              runHttp.push(entry);
              httpErrors.push(entry);
            }
          });
          await page.goto(`${origin}/index.html?screen=${screen}&theme=${theme}`, { waitUntil: 'networkidle' });
          await settle(page);
          const r = await page.evaluate(inspectPage, { checkTouch: vp.name === 'mobile' });
          const overflowViol = r.overflow.hasOverflow;
          runs.push({
            id: `${screen}-${theme}-${vp.name}`,
            screen, theme, viewport: `${vp.width}x${vp.height}`, viewportName: vp.name,
            externalRequests: runExt.length,
            consoleErrors: runConsole.length,
            pageErrors: runPageErr.length,
            httpErrors: runHttp.length,
            overflow: {
              hasOverflow: overflowViol,
              root: `${r.overflow.rootScrollWidth}/${r.overflow.rootClientWidth}`,
              body: `${r.overflow.bodyScrollWidth}/${r.overflow.bodyClientWidth}`,
              app: `${r.overflow.appScrollWidth}/${r.overflow.appClientWidth}`,
            },
            contrast: {
              textNodesChecked: r.contrast.textNodesChecked,
              minRatio: r.contrast.minRatio,
              minSample: r.contrast.minSample,
              violations: r.contrast.violations,
            },
            touch: r.touch,
            overlay: r.overlay,
          });
          const touchInfo = r.touch ? ` touch=${r.touch.controlsChecked}ctr/${r.touch.violations.length}viol` : '';
          const ovInfo = r.overlay ? ` overlay=${r.overlay.open}/${r.overlay.backgroundProtected}/${r.overlay.backgroundControls}protected covered=${r.overlay.coveredProtected}/${r.overlay.coveredControls} focus=${r.overlay.focusInside}` : '';
          console.log(`${screen.padEnd(8)} ${theme.padEnd(5)} ${vp.name.padEnd(7)} contrastMin=${r.contrast.minRatio} viol=${r.contrast.violations.length} overflow=${overflowViol ? 'YES' : 'no'} err=${runConsole.length + runPageErr.length} ext=${runExt.length}${touchInfo}${ovInfo}`);
          await ctx.close();
        }
      }
    }

    // ---------- Reduced Motion ----------
    const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${origin}/index.html?screen=palette&theme=dark`, { waitUntil: 'networkidle' });
    await settle(rmPage);
    const rmRaw = await rmPage.evaluate(() => {
      const toMs = (s) => Math.max(...s.split(',').map((v) => v.trim()).map((v) => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000)));
      const pick = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        return {
          selector: sel,
          animationName: cs.animationName,
          animationDuration: cs.animationDuration,
          transitionDuration: cs.transitionDuration,
          animationMs: toMs(cs.animationDuration),
          transitionMs: toMs(cs.transitionDuration),
        };
      };
      return {
        mediaMatches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        samples: ['.palette', '.pal-item', '.run', '.icon-btn', '.tab'].map(pick).filter(Boolean),
      };
    });
    const maxMs = Math.max(...rmRaw.samples.map((s) => Math.max(s.animationMs, s.transitionMs)));
    const reducedMotion = {
      mediaMatches: rmRaw.mediaMatches,
      maxDurationMs: maxMs,
      respected: rmRaw.mediaMatches && maxMs <= 0.01,
      samples: rmRaw.samples,
    };
    await rmCtx.close();

    // ---------- Overlay-Interaktion: Fokusfalle + Fokus-Rückgabe (Esc/Backdrop/Close) ----------
    const iCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    const iPage = await iCtx.newPage();
    await iPage.goto(`${origin}/index.html?screen=chat&theme=dark`, { waitUntil: 'networkidle' });
    await settle(iPage);
    const snap = () => iPage.evaluate(() => {
      const sheet = document.querySelector('#navSheet');
      const pal = document.querySelector('#paletteLayer');
      const app = document.querySelector('.app');
      const ae = document.activeElement;
      const appCtrls = [...document.querySelectorAll('.app button, .app input, .app textarea, .app a[href]')];
      const protectedAll = appCtrls.every((el) => {
        for (let q = el; q && q.nodeType === 1; q = q.parentElement) {
          if (q.hasAttribute('inert') || q.getAttribute('aria-hidden') === 'true') return true;
        }
        return false;
      });
      return {
        navHidden: sheet.hidden,
        palHidden: pal.hidden,
        appInert: app.hasAttribute('inert'),
        appAriaHidden: app.getAttribute('aria-hidden'),
        sheetAriaHidden: sheet.getAttribute('aria-hidden'),
        focusInSheet: !!ae && sheet.contains(ae),
        focusInPalette: !!ae && pal.contains(ae),
        activeId: ae && ae.id ? ae.id : null,
        activeNav: ae && ae.closest ? (ae.closest('[data-nav]') ? ae.closest('[data-nav]').dataset.nav : null) : null,
        appControlsProtected: protectedAll,
        appControlCount: appCtrls.length,
      };
    });
    await iPage.click('.rail-btn[data-nav="nav"]');
    await iPage.waitForTimeout(140);
    const navOpenEsc = await snap();
    let trapSteps = 0, trapEscapes = 0;
    const seq = [...Array(26).fill('Tab'), ...Array(6).fill('Shift+Tab')];
    for (const key of seq) {
      await iPage.keyboard.press(key);
      trapSteps++;
      const inside = await iPage.evaluate(() => {
        const s = document.querySelector('#navSheet');
        return !!(document.activeElement && s.contains(document.activeElement));
      });
      if (!inside) trapEscapes++;
    }
    await iPage.keyboard.press('Escape');
    await iPage.waitForTimeout(140);
    const afterEsc = await snap();

    await iPage.click('#topProjectBtn');
    await iPage.waitForTimeout(140);
    const navOpenBackdrop = await snap();
    await iPage.mouse.click(20, 300);
    await iPage.waitForTimeout(140);
    const afterBackdrop = await snap();

    await iPage.click('.rail-btn[data-nav="nav"]');
    await iPage.waitForTimeout(140);
    await iPage.click('#navClose');
    await iPage.waitForTimeout(140);
    const afterCloseBtn = await snap();

    await iPage.keyboard.press('Control+k');
    await iPage.waitForTimeout(180);
    const palOpenSnap = await snap();
    let palTrapEscapes = 0;
    for (let i = 0; i < 5; i++) {
      await iPage.keyboard.press('Tab');
      const inside = await iPage.evaluate(() => {
        const p = document.querySelector('#paletteLayer');
        return !!(document.activeElement && p.contains(document.activeElement));
      });
      if (!inside) palTrapEscapes++;
    }
    await iPage.keyboard.press('Escape');
    await iPage.waitForTimeout(140);
    const palClosedSnap = await snap();
    await iCtx.close();

    const overlayInteractions = {
      navOpenFocusInside: navOpenEsc.focusInSheet,
      navOpenBackgroundProtected: navOpenEsc.appInert && navOpenEsc.appAriaHidden === 'true' && navOpenEsc.appControlsProtected,
      navOpenAppControls: navOpenEsc.appControlCount,
      tabTrapSteps: trapSteps,
      tabTrapEscapes: trapEscapes,
      escCloseHidden: afterEsc.navHidden,
      escCloseFocusReturned: afterEsc.activeNav === 'nav',
      escCloseBackgroundRestored: !afterEsc.appInert && afterEsc.appAriaHidden === null,
      backdropOpened: !navOpenBackdrop.navHidden && navOpenBackdrop.focusInSheet,
      backdropCloseHidden: afterBackdrop.navHidden,
      backdropCloseFocusReturned: afterBackdrop.activeId === 'topProjectBtn',
      backdropCloseBackgroundRestored: !afterBackdrop.appInert && afterBackdrop.appAriaHidden === null,
      closeBtnCloseHidden: afterCloseBtn.navHidden,
      closeBtnFocusReturned: afterCloseBtn.activeNav === 'nav',
      closeBtnBackgroundRestored: !afterCloseBtn.appInert && afterCloseBtn.appAriaHidden === null,
      paletteOpenFocusInside: palOpenSnap.focusInPalette,
      paletteOpenBackgroundProtected: palOpenSnap.appInert && palOpenSnap.appAriaHidden === 'true' && palOpenSnap.appControlsProtected,
      paletteTabTrapEscapes: palTrapEscapes,
      paletteEscCloseHidden: palClosedSnap.palHidden,
      paletteEscCloseFocusReturned: palClosedSnap.activeNav === 'nav' || palClosedSnap.activeId === 'omniboxBtn',
      paletteEscBackgroundRestored: !palClosedSnap.appInert && palClosedSnap.appAriaHidden === null,
    };
    overlayInteractions.allPass = [
      overlayInteractions.navOpenFocusInside,
      overlayInteractions.navOpenBackgroundProtected,
      overlayInteractions.tabTrapSteps > 0 && overlayInteractions.tabTrapEscapes === 0,
      overlayInteractions.escCloseHidden,
      overlayInteractions.escCloseFocusReturned,
      overlayInteractions.escCloseBackgroundRestored,
      overlayInteractions.backdropOpened,
      overlayInteractions.backdropCloseHidden,
      overlayInteractions.backdropCloseFocusReturned,
      overlayInteractions.backdropCloseBackgroundRestored,
      overlayInteractions.closeBtnCloseHidden,
      overlayInteractions.closeBtnFocusReturned,
      overlayInteractions.closeBtnBackgroundRestored,
      overlayInteractions.paletteOpenFocusInside,
      overlayInteractions.paletteOpenBackgroundProtected,
      overlayInteractions.paletteTabTrapEscapes === 0,
      overlayInteractions.paletteEscCloseHidden,
      overlayInteractions.paletteEscCloseFocusReturned,
      overlayInteractions.paletteEscBackgroundRestored,
    ].every(Boolean);

    // ---------- PNGs ----------
    const manifest = JSON.parse(await readFile(path.join(ROOT, 'manifest.json'), 'utf8'));
    const found = (await readdir(PNG_DIR)).filter((f) => f.endsWith('.png')).sort();
    const mismatches = [];
    const manifestMap = new Map(manifest.files.map((f) => [path.basename(f.file), f]));
    for (const expected of EXPECTED_PNGS) {
      if (!found.includes(expected)) { mismatches.push({ file: expected, issue: 'missing on disk' }); continue; }
      const entry = manifestMap.get(expected);
      if (!entry) { mismatches.push({ file: expected, issue: 'missing in manifest' }); continue; }
      const p = path.join(PNG_DIR, expected);
      const info = readPng(await readFile(p));
      const st = await stat(p);
      const expDims = entry.viewportCategory === 'desktop' ? [1440, 900] : [390, 844];
      if (!info.sigOk) mismatches.push({ file: expected, issue: 'not a PNG' });
      if (info.width !== expDims[0] || info.height !== expDims[1]) mismatches.push({ file: expected, issue: `unexpected dims ${info.width}x${info.height}`, expected: `${expDims[0]}x${expDims[1]}` });
      if (info.width !== entry.width || info.height !== entry.height) mismatches.push({ file: expected, issue: 'manifest dims differ from PNG' });
      if (entry.viewport !== `${expDims[0]}x${expDims[1]}`) mismatches.push({ file: expected, issue: 'manifest viewport differs' });
      if (st.size !== info.bytes || entry.bytes !== info.bytes) mismatches.push({ file: expected, issue: 'size differs from manifest' });
    }
    const extra = found.filter((f) => !EXPECTED_PNGS.includes(f));
    if (extra.length) mismatches.push({ files: extra, issue: 'unexpected extra PNGs' });
    if (manifest.pngCount !== EXPECTED_PNGS.length) mismatches.push({ issue: `manifest.pngCount=${manifest.pngCount}` });
    if (manifest.files.length !== EXPECTED_PNGS.length) mismatches.push({ issue: `manifest.files.length=${manifest.files.length}` });
    const pngs = {
      expected: EXPECTED_PNGS.length,
      found: found.length,
      allExactSizes: mismatches.length === 0,
      dimensions: { desktop: '1440x900', mobile: '390x844', scale: '1x' },
      mismatches,
    };

    // ---------- Aggregat ----------
    const contrastViolations = [];
    let globalMin = null;
    let totalTextNodes = 0;
    const touchViolations = [];
    let touchControls = 0;
    let touchMinW = Infinity, touchMinH = Infinity;
    const overflowViolations = [];
    for (const run of runs) {
      totalTextNodes += run.contrast.textNodesChecked;
      if (!globalMin || run.contrast.minRatio < globalMin.ratio) {
        globalMin = { ratio: run.contrast.minRatio, ...run.contrast.minSample, run: run.id, screen: run.screen, theme: run.theme, viewport: run.viewport };
      }
      for (const v of run.contrast.violations) contrastViolations.push({ ...v, run: run.id, screen: run.screen, theme: run.theme, viewport: run.viewport });
      if (run.overflow.hasOverflow) overflowViolations.push({ run: run.id, ...run.overflow });
      if (run.touch) {
        touchControls += run.touch.controlsChecked;
        if (run.touch.minPassingWidth !== null) touchMinW = Math.min(touchMinW, run.touch.minPassingWidth);
        if (run.touch.minPassingHeight !== null) touchMinH = Math.min(touchMinH, run.touch.minPassingHeight);
        for (const v of run.touch.violations) touchViolations.push({ ...v, run: run.id, screen: run.screen, theme: run.theme });
      }
    }
    const runCount = runs.length;
    const overlayRuns = runs.filter((r) => r.overlay);
    const overlayActiveLoads = overlayRuns.length;
    const overlayBgControls = overlayRuns.reduce((a, r) => a + r.overlay.backgroundControls, 0);
    const overlayBgProtected = overlayRuns.reduce((a, r) => a + r.overlay.backgroundProtected, 0);
    const overlayCovered = overlayRuns.reduce((a, r) => a + r.overlay.coveredControls, 0);
    const overlayCoveredProtected = overlayRuns.reduce((a, r) => a + r.overlay.coveredProtected, 0);
    const overlayFocusInside = overlayRuns.filter((r) => r.overlay.focusInside).length;
    const overlayRunIssues = [];
    for (const r of overlayRuns) {
      if (r.overlay.issues > 0) overlayRunIssues.push({ run: r.id, open: r.overlay.open, issues: r.overlay.issues, backgroundControls: r.overlay.backgroundControls, backgroundProtected: r.overlay.backgroundProtected, coveredUnprotected: r.overlay.coveredUnprotected, focusInside: r.overlay.focusInside, samples: r.overlay.unprotectedSamples });
    }
    const overlayA11y = {
      rule: 'offenes Overlay: Hintergrund-Controls inert/aria-hidden, Fokus im Dialog, Fokusfalle + Rückgabe bei Esc/Backdrop/Close',
      activeLoads: overlayActiveLoads,
      backgroundControls: overlayBgControls,
      backgroundProtected: overlayBgProtected,
      backgroundProtectedPct: overlayBgControls ? Math.round((overlayBgProtected / overlayBgControls) * 100) : 100,
      coveredControls: overlayCovered,
      coveredProtected: overlayCoveredProtected,
      coveredProtectedPct: overlayCovered ? Math.round((overlayCoveredProtected / overlayCovered) * 100) : 100,
      focusInsideCount: overlayFocusInside,
      runIssues: overlayRunIssues,
      interactions: overlayInteractions,
      activeLoadsByScreen: overlayRuns.map((r) => ({ run: r.id, open: r.overlay.open, backgroundProtected: `${r.overlay.backgroundProtected}/${r.overlay.backgroundControls}`, coveredProtected: `${r.overlay.coveredProtected}/${r.overlay.coveredControls}`, focusInside: r.overlay.focusInside })),
      passed: overlayRunIssues.length === 0 && overlayInteractions.allPass && overlayActiveLoads > 0 && overlayFocusInside === overlayActiveLoads && overlayBgProtected === overlayBgControls && overlayCoveredProtected === overlayCovered,
    };
    const checks = {
      externalRequests: externalRequests.length,
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      httpErrors: httpErrors.length,
      overflow: { checkedRuns: runCount, violations: overflowViolations },
      contrast: {
        wcag: 'AA (≥4.5:1 normal, ≥3:1 große Schrift)',
        textNodesChecked: totalTextNodes,
        minRatio: globalMin ? globalMin.ratio : null,
        minSample: globalMin,
        violations: contrastViolations,
      },
      mobileTouchTargets: {
        rule: 'alle sichtbaren interaktiven Controls ≥44×44 CSS-px bei 390×844',
        controlsChecked: touchControls,
        minPassingWidth: touchMinW === Infinity ? null : touchMinW,
        minPassingHeight: touchMinH === Infinity ? null : touchMinH,
        violations: touchViolations,
      },
      reducedMotion,
      overlayA11y,
      pngs,
    };
    const pass =
      checks.externalRequests === 0 &&
      checks.consoleErrors === 0 &&
      checks.pageErrors === 0 &&
      checks.httpErrors === 0 &&
      overflowViolations.length === 0 &&
      contrastViolations.length === 0 &&
      touchViolations.length === 0 &&
      reducedMotion.respected &&
      overlayA11y.passed &&
      pngs.allExactSizes;

    const report = {
      generatedAt: new Date().toISOString(),
      slug: 'kommandobruecke',
      browser: `Google Chrome for Testing ${browserVersion} (headless, playwright-core 1.65.1)`,
      matrix: {
        viewports: VIEWPORTS.map((v) => ({ name: v.name, width: v.width, height: v.height })),
        screens: SCREENS,
        themes: THEMES,
        runs: runCount,
        touchTargetRuns: VIEWPORTS.filter((v) => v.name === 'mobile').length * SCREENS.length * THEMES.length,
      },
      checks: {
        ...checks,
        externalRequestDetails: externalRequests,
        consoleErrorDetails: consoleErrors,
        pageErrorDetails: pageErrors,
        httpErrorDetails: httpErrors,
      },
      status: pass ? 'pass' : 'fail',
      runs,
    };
    await writeFile(path.join(ROOT, 'checks.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('\n=== SUMMARY ===');
    console.log(`status: ${report.status}`);
    console.log(`externalRequests=${checks.externalRequests} consoleErrors=${checks.consoleErrors} pageErrors=${checks.pageErrors} httpErrors=${checks.httpErrors}`);
    console.log(`overflow=${overflowViolations.length} contrastViolations=${contrastViolations.length} (min ${checks.contrast.minRatio} over ${totalTextNodes} Textknoten)`);
    console.log(`touchViolations=${touchViolations.length} controls=${touchControls}`);
    console.log(`reducedMotion.respected=${reducedMotion.respected} maxMs=${maxMs}`);
    console.log(`overlayA11y.passed=${overlayA11y.passed} activeLoads=${overlayA11y.activeLoads} backgroundProtected=${overlayA11y.backgroundProtected}/${overlayA11y.backgroundControls} (${overlayA11y.backgroundProtectedPct}%) coveredProtected=${overlayA11y.coveredProtected}/${overlayA11y.coveredControls} focusInside=${overlayA11y.focusInsideCount}/${overlayA11y.activeLoads} interactions=${overlayInteractions.allPass} tabEscapes=${overlayInteractions.tabTrapEscapes + overlayInteractions.paletteTabTrapEscapes}`);
    console.log(`pngs found=${pngs.found}/${pngs.expected} allExactSizes=${pngs.allExactSizes}`);
  } finally {
    await browser.close();
    await close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
