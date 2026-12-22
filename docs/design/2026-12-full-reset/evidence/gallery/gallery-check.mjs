// Root-Galerie Item #114 — eigener Offline-/A11y-/Interaktions-Check.
//
// Aufruf (aus docs/design/2026-12-full-reset):
//   flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node evidence/gallery/gallery-check.mjs'
//
// Startet einen lokalen statischen Server auf 127.0.0.1 (ephemerer Port), blockiert
// und zählt externe Requests, öffnet die Galerie in 3 Viewports × 2 Themes und prüft:
// Konsole-/Page-/HTTP-Fehler, Overflow, alle 212 Screenshots geladen, interne Links und
// Dateien, WCAG-AA-Textkontraste, 44-px-Touch-Ziele mobil, semantische Namen,
// Reduced Motion, Theme-Umschalter, Screenshot-Filter, Lightbox (<dialog>) inkl.
// Esc/Close/Backdrop/Fokus-Rückgabe, Tab-Fokus auf den Skip-Link.
// Erzeugt: evidence/gallery/checks.json, evidence/gallery/report.md,
//          evidence/gallery/png/gallery-desktop-dark-1440x900.png,
//          evidence/gallery/png/gallery-mobile-light-390x844.png
// Exit-Code 0 nur, wenn alle Checks bestanden sind.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __filename = fileURLToPath(import.meta.url);
const GALLERY_DIR = path.dirname(__filename); // …/evidence/gallery
const SITE_ROOT = path.resolve(GALLERY_DIR, '..', '..'); // docs/design/2026-12-full-reset
const REPO_ROOT = path.resolve(SITE_ROOT, '..', '..', '..');
const PNG_DIR = path.join(GALLERY_DIR, 'png');
const CHECKS_PATH = path.join(GALLERY_DIR, 'checks.json');
const REPORT_PATH = path.join(GALLERY_DIR, 'report.md');

const requireFromRepo = createRequire(path.join(REPO_ROOT, 'package.json'));
const { chromium } = requireFromRepo('playwright-core');
const PW_VERSION = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'node_modules', 'playwright-core', 'package.json'), 'utf8')).version; }
  catch { return 'unknown'; }
})();

const CHROME =
  process.env.CHROME_BIN ||
  process.env.GALLERY_CHROME ||
  '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';

const VIEWPORTS = [
  { key: 'desktop', width: 1440, height: 900, mobile: false },
  { key: 'tablet', width: 1024, height: 768, mobile: false },
  { key: 'mobile', width: 390, height: 844, mobile: true }
];
const THEMES = ['dark', 'light'];
const EXPECTED_SHOT_COUNTS = {
  'atelier-v2': 79,
  'atelier-original-mosaik': 41,
  kommandobruecke: 18,
  atelier: 12,
  broadsheet: 14,
  'studio-noir': 14,
  mosaik: 18,
  kairos: 16
};
const EXPECTED_TOTAL_SHOTS = Object.values(EXPECTED_SHOT_COUNTS).reduce((a, b) => a + b, 0);
const EXPECTED_DESKTOP_SHOTS = 127;
const EXPECTED_MOBILE_SHOTS = 85;
const GENERATED_BY_THIS_CHECK = new Set([
  'evidence/gallery/report.md',
  'evidence/gallery/checks.json',
  'evidence/gallery/png/gallery-desktop-dark-1440x900.png',
  'evidence/gallery/png/gallery-mobile-light-390x844.png'
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf'
};

/* ---------- lokaler Server (nur 127.0.0.1) ---------- */
const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain' });
    res.end('bad request');
    return;
  }
  if (pathname === '/') pathname = '/index.html';
  const file = path.normalize(path.join(SITE_ROOT, pathname));
  if (file !== SITE_ROOT && !file.startsWith(SITE_ROOT + path.sep)) {
    res.writeHead(403, { 'content-type': 'text/plain' });
    res.end('forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    res.end(data);
  });
});

async function listen() {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server.address().port;
}

/* ---------- kleine Helfer ---------- */
const fmt = (n, digits = 2) => (typeof n === 'number' && Number.isFinite(n) ? n.toFixed(digits) : String(n));
const pngSize = (file) => {
  const buf = fs.readFileSync(file);
  const sig = buf.slice(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') throw new Error(`kein PNG: ${file}`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
};

/* ---------- Browser-Messfunktion: Kontrast, Touch, Bilder, Semantik, Refs ---------- */
function collectPage(opts) {
  const mobile = !!opts.mobile;

  const parse = (str) => {
    if (!str) return null;
    const m = String(str).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const composite = (top, bottom) => {
    const a = top.a + bottom.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 1 };
    return {
      r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
      g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
      b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
      a
    };
  };
  const lum = (c) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = Math.max(lum(a), lum(b));
    const l2 = Math.min(lum(a), lum(b));
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const backgroundFor = (el) => {
    const layers = [];
    let node = el;
    let base = null;
    while (node && node.nodeType === 1) {
      const cs = getComputedStyle(node);
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) {
        if (c.a >= 0.999) { base = c; break; }
        layers.push(c);
      }
      node = node.parentElement;
    }
    if (!base) base = { r: 255, g: 255, b: 255, a: 1 };
    let result = base;
    for (let i = layers.length - 1; i >= 0; i--) result = composite(layers[i], result);
    return result;
  };
  const isVisible = (el) => {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest('[hidden]')) return false;
    const dlg = el.closest('dialog');
    if (dlg && !dlg.open) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    if (typeof el.checkVisibility === 'function') {
      try {
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      } catch { /* ignore */ }
    }
    return true;
  };
  const describeSection = (el) => {
    const sec = el.closest('.concept[id], section[id]');
    if (sec) return sec.id;
    const footer = el.closest('footer[id]');
    if (footer) return footer.id;
    const header = el.closest('header');
    if (header) return 'header';
    return 'root';
  };

  /* ----- Textkontrast (WCAG AA) ----- */
  const contrast = {
    checked: 0,
    min: Infinity,
    minPair: null,
    violations: [],
    belowThree: 0
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let textNode;
  while ((textNode = walker.nextNode())) {
    const raw = (textNode.nodeValue || '').replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    const el = textNode.parentElement;
    if (!el) continue;
    if (el.closest('script,style,noscript,template,svg,canvas,select,option')) continue;
    if (!isVisible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(textNode);
    const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0 && r.bottom > 0);
    if (!rects.length) continue;
    const cs = getComputedStyle(el);
    const fgRaw = parse(cs.color);
    if (!fgRaw) continue;
    const bg = backgroundFor(el);
    const fg = fgRaw.a >= 0.999 ? fgRaw : composite(fgRaw, bg);
    const fontSize = parseFloat(cs.fontSize) || 16;
    let fontWeight = cs.fontWeight;
    fontWeight = fontWeight === 'bold' ? 700 : fontWeight === 'normal' ? 400 : parseFloat(fontWeight) || 400;
    const large = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const required = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    contrast.checked += 1;
    if (r < contrast.min) {
      contrast.min = r;
      contrast.minPair = {
        text: raw.slice(0, 70),
        ratio: +r.toFixed(2),
        required,
        fontSize,
        fontWeight,
        color: cs.color,
        background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
        tag: el.tagName.toLowerCase(),
        cls: typeof el.className === 'string' ? el.className : '',
        section: describeSection(el)
      };
    }
    if (r < 3) contrast.belowThree += 1;
    if (r + 1e-9 < required) {
      contrast.violations.push({
        text: raw.slice(0, 70),
        ratio: +r.toFixed(2),
        required,
        fontSize,
        fontWeight,
        color: cs.color,
        background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
        tag: el.tagName.toLowerCase(),
        cls: typeof el.className === 'string' ? el.className : '',
        section: describeSection(el)
      });
    }
  }
  if (!Number.isFinite(contrast.min)) contrast.min = null;
  if (contrast.violations.length > 40) {
    contrast.violations = contrast.violations.slice(0, 40);
    contrast.violationsTruncated = true;
  }

  /* ----- Bilder (Screenshots) ----- */
  const shotImgs = Array.from(document.querySelectorAll('img[data-shot-img]'));
  const brokenImages = [];
  let loadedImages = 0;
  for (const img of shotImgs) {
    if (img.complete && img.naturalWidth > 0) loadedImages += 1;
    else brokenImages.push({ src: img.getAttribute('src'), alt: img.getAttribute('alt') || '' });
  }
  const allImgsWithoutAlt = Array.from(document.querySelectorAll('img')).filter((img) => {
    const dlg = img.closest('dialog');
    if (dlg && !dlg.open) return false;
    return !img.hasAttribute('alt');
  }).map((img) => img.getAttribute('src'));

  /* ----- Touch-Ziele (nur mobil) ----- */
  const touch = { checked: 0, violations: [], minWidth: null, minHeight: null };
  if (mobile) {
    const selector = 'a[href],button,input,select,textarea,summary,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])';
    const candidates = Array.from(document.querySelectorAll(selector));
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const rects = Array.from(el.getClientRects()).filter((r) => r.width > 0 && r.height > 0 && r.bottom > 0);
      if (!rects.length) continue;
      const r = el.getBoundingClientRect();
      // Bezug auf das Dokument (nicht nur Viewport) für unterhalb des Folds sichtbare Ziele
      const w = r.width;
      const h = r.height;
      touch.checked += 1;
      if (touch.minWidth === null || w < touch.minWidth) touch.minWidth = w;
      if (touch.minHeight === null || h < touch.minHeight) touch.minHeight = h;
      if (w < 43.5 || h < 43.5) {
        touch.violations.push({
          tag: el.tagName.toLowerCase(),
          cls: typeof el.className === 'string' ? el.className : '',
          id: el.id || '',
          text: (el.getAttribute('aria-label') || el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
          width: +w.toFixed(1),
          height: +h.toFixed(1)
        });
      }
    }
    if (touch.minWidth !== null) touch.minWidth = +touch.minWidth.toFixed(1);
    if (touch.minHeight !== null) touch.minHeight = +touch.minHeight.toFixed(1);
  }

  /* ----- Semantik: unbeschriftete Controls, Alt-Texte, Struktur ----- */
  const unnamed = [];
  const interactive = Array.from(document.querySelectorAll('button,a[href],[role="button"]'));
  for (const el of interactive) {
    if (!isVisible(el)) continue;
    const aria = (el.getAttribute('aria-label') || '').trim();
    const labelledby = (el.getAttribute('aria-labelledby') || '').trim().split(/\s+/).filter(Boolean)
      .map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim();
    const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    const imgAlt = Array.from(el.querySelectorAll('img[alt]')).map((i) => i.getAttribute('alt')).join(' ').trim();
    const name = aria || labelledby || text || imgAlt || (el.getAttribute('title') || '').trim();
    if (!name) {
      unnamed.push({ tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className : '', id: el.id || '' });
    }
  }
  const semantic = {
    lang: document.documentElement.lang || '',
    title: document.title || '',
    h1Count: document.querySelectorAll('h1').length,
    h1Text: (document.querySelector('h1') || {}).textContent || '',
    conceptSections: document.querySelectorAll('.concept').length,
    conceptHeadings: document.querySelectorAll('.concept h2').length,
    skipLink: !!document.querySelector('.skip-link'),
    unnamed: unnamed.slice(0, 20),
    unnamedCount: unnamed.length,
    imgsWithoutAlt: allImgsWithoutAlt.slice(0, 10),
    imgsWithoutAltCount: allImgsWithoutAlt.length
  };

  /* ----- Screenshot-Container ----- */
  const containers = Array.from(document.querySelectorAll('[data-shots]')).map((c) => ({
    slug: c.getAttribute('data-shots'),
    dataCount: Number(c.getAttribute('data-count') || '0'),
    rendered: c.querySelectorAll('.shot').length,
    desktop: c.querySelectorAll('.shot[data-viewport="desktop"]').length,
    mobile: c.querySelectorAll('.shot[data-viewport="mobile"]').length,
    srcs: Array.from(c.querySelectorAll('.shot')).map((f) => {
      const btn = f.querySelector('.shot-btn');
      const img = f.querySelector('img[data-shot-img]');
      return {
        figureViewport: f.getAttribute('data-viewport'),
        src: img ? img.getAttribute('src') : '',
        alt: img ? img.getAttribute('alt') || '' : '',
        naturalWidth: img ? img.naturalWidth : 0,
        naturalHeight: img ? img.naturalHeight : 0,
        widthAttr: img ? Number(img.getAttribute('width')) : 0,
        heightAttr: img ? Number(img.getAttribute('height')) : 0,
        title: btn ? btn.getAttribute('data-title') : ''
      };
    })
  }));

  /* ----- Refs (Links/Ressourcen) + IDs ----- */
  const refs = [];
  for (const el of document.querySelectorAll('[href],[src]')) {
    for (const attr of ['href', 'src']) {
      if (!el.hasAttribute(attr)) continue;
      const raw = el.getAttribute(attr);
      refs.push({
        tag: el.tagName.toLowerCase(),
        attr,
        raw,
        resolved: el[attr] && typeof el[attr] === 'string' ? el[attr] : raw
      });
    }
  }
  const ids = Array.from(document.querySelectorAll('[id]')).map((el) => el.id);

  return {
    theme: document.documentElement.getAttribute('data-theme') || '',
    innerWidth: window.innerWidth,
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
    overflowPx: Math.max(0, Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0) - window.innerWidth),
    images: {
      total: shotImgs.length,
      loaded: loadedImages,
      broken: brokenImages.slice(0, 20)
    },
    contrast,
    touch,
    semantic,
    containers,
    refs,
    ids
  };
}

/* ---------- weitere Browser-Funktionen ---------- */
function collectMotion() {
  const toMs = (value) => {
    const out = [];
    for (const part of String(value || '').split(',')) {
      const v = part.trim();
      if (!v) continue;
      const m = v.match(/^(-?[\d.]+)(ms|s)$/);
      if (!m) continue;
      out.push(parseFloat(m[1]) * (m[2] === 's' ? 1000 : 1));
    }
    return out;
  };
  let maxMs = 0;
  let maxElements = 0;
  const violations = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    const durations = [...toMs(cs.animationDuration), ...toMs(cs.transitionDuration)];
    for (const d of durations) {
      if (d > maxMs) maxMs = d;
      if (d > 50) {
        if (violations.length < 20) {
          violations.push({
            tag: el.tagName.toLowerCase(),
            cls: typeof el.className === 'string' ? el.className : '',
            animationDuration: cs.animationDuration,
            transitionDuration: cs.transitionDuration
          });
        }
        maxElements += 1;
        break;
      }
    }
  }
  return {
    maxMs: +maxMs.toFixed(3),
    violations,
    violatingElements: maxElements,
    scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    animations: typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
  };
}

function collectLightboxState() {
  const dialog = document.getElementById('lightbox');
  const img = document.getElementById('lightboxImg');
  const title = document.getElementById('lightboxTitle');
  const caption = document.getElementById('lightboxCaption');
  const close = document.getElementById('lightboxClose');
  const active = document.activeElement;
  const closeRect = close ? close.getBoundingClientRect() : null;
  const parse = (str) => {
    const m = String(str || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = Math.max(lum(a), lum(b));
    const l2 = Math.min(lum(a), lum(b));
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const bgFor = (el) => {
    let node = el;
    while (node && node.nodeType === 1) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c.a >= 0.999) return c;
      node = node.parentElement;
    }
    return { r: 0, g: 0, b: 0, a: 1 };
  };
  const contrast = [];
  for (const el of [title, caption, close]) {
    if (!el) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    const bg = bgFor(el);
    if (!fg || !bg) continue;
    const r = ratio(fg, bg);
    contrast.push({
      id: el.id,
      ratio: +r.toFixed(2),
      required: parseFloat(cs.fontSize) >= 24 ? 3 : 4.5,
      fontSize: parseFloat(cs.fontSize),
      color: cs.color,
      background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`
    });
  }
  return {
    open: !!(dialog && dialog.open),
    hasDialog: !!dialog,
    title: title ? title.textContent : '',
    caption: caption ? caption.textContent : '',
    imgSrc: img ? img.getAttribute('src') : '',
    imgAlt: img ? img.getAttribute('alt') : '',
    imgLoaded: !!(img && img.complete && img.naturalWidth > 1),
    imgNaturalWidth: img ? img.naturalWidth : 0,
    activeId: active ? active.id || '' : '',
    activeClass: active && typeof active.className === 'string' ? active.className : '',
    activeInsideDialog: !!(dialog && active && dialog.contains(active)),
    closeRect: closeRect ? { width: +closeRect.width.toFixed(1), height: +closeRect.height.toFixed(1) } : null,
    contrast,
    overflowPx: Math.max(0, Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth)
  };
}

/* ---------- Setup ---------- */
if (!fs.existsSync(CHROME)) {
  console.error(`[gallery-check] Chrome nicht gefunden: ${CHROME}`);
  process.exit(2);
}
fs.mkdirSync(PNG_DIR, { recursive: true });

const startedAt = new Date();
const PORT = await listen();
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = new URL(BASE).origin;
const ORIGIN_PREFIX = `${BASE}/`;

// Erwartete Screenshots aus den Manifesten (für den Abgleich mit dem DOM).
// Die Konzepte nutzen unterschiedliche Manifest-Schlüssel:
// screenshots (atelier, mosaik), images (broadsheet, studio-noir), files (kommandobruecke, kairos).
const manifestExpectations = {};
for (const slug of Object.keys(EXPECTED_SHOT_COUNTS)) {
  const manifestPath = path.join(SITE_ROOT, 'concepts', slug, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const shots = Array.isArray(manifest.screenshots)
    ? manifest.screenshots
    : Array.isArray(manifest.images)
      ? manifest.images
      : Array.isArray(manifest.files)
        ? manifest.files
        : [];
  manifestExpectations[slug] = {
    count: shots.length,
    files: shots.map((s) => {
      const rel = String(s.file || '');
      return rel.startsWith('png/') ? `concepts/${slug}/${rel}` : `concepts/${slug}/png/${rel}`;
    }),
    sizes: Object.fromEntries(shots.map((s) => {
      const rel = String(s.file || '');
      const src = rel.startsWith('png/') ? `concepts/${slug}/${rel}` : `concepts/${slug}/png/${rel}`;
      return [src, { width: Number(s.width) || 0, height: Number(s.height) || 0 }];
    }))
  };
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb']
});
const browserVersion = browser.version();

const allExternalRequests = [];
const allConsoleErrors = [];
const allPageErrors = [];
const allFailedRequests = [];
const allHttpErrors = [];
const allIssues = [];
const checks = [];
const scenarioResults = [];
const extraScenarioLogs = [];

const addCheck = (id, label, passed, detail) => {
  checks.push({ id, label, passed: !!passed, detail });
  if (!passed) allIssues.push({ check: id, detail });
};
const isLocalUrl = (rawUrl) => {
  if (!rawUrl) return true;
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('about:')) return true;
  try {
    const u = new URL(rawUrl);
    if ((u.protocol === 'http:' || u.protocol === 'https:') && u.hostname === '127.0.0.1' && Number(u.port) === PORT) return true;
  } catch { /* relative */ }
  return false;
};

async function openPage({ width, height, mobile = false, reducedMotion = 'no-preference', label = 'page' }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    hasTouch: mobile,
    isMobile: mobile,
    locale: 'de-DE',
    reducedMotion
  });
  const page = await context.newPage();
  const log = {
    label,
    external: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    httpErrors: []
  };

  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (isLocalUrl(url)) return route.continue();
    log.external.push(url);
    allExternalRequests.push({ scenario: label, url });
    return route.abort('blockedbyclient');
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const item = { scenario: label, text: msg.text() };
      log.consoleErrors.push(item.text);
      allConsoleErrors.push(item);
    }
  });
  page.on('pageerror', (err) => {
    const item = { scenario: label, text: String(err && err.message ? err.message : err) };
    log.pageErrors.push(item.text);
    allPageErrors.push(item);
  });
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (!isLocalUrl(url) && !url.startsWith(ORIGIN_PREFIX)) return; // absichtlich blockierte externe Requests
    const failure = req.failure() ? req.failure().errorText : 'unknown';
    const item = { scenario: label, url, failure };
    log.failedRequests.push(item);
    allFailedRequests.push(item);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      const item = { scenario: label, url: res.url(), status: res.status() };
      log.httpErrors.push(item);
      allHttpErrors.push(item);
    }
  });

  return { context, page, log };
}

async function loadGallery(page, theme) {
  await page.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => document.documentElement.getAttribute('data-gallery-ready') === '1', null, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  if (theme === 'light') {
    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.click('#themeToggle');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light', null, { timeout: 5000 });
    const label = await page.textContent('#themeToggleLabel');
    if (before !== 'dark' || label !== 'Galerie-Theme: Hell') {
      allIssues.push({ check: 'theme-toggle-initial', detail: `Unerwarteter Theme-Zustand vor/nach Klick: ${before} / ${label}` });
    }
  }
  await page.waitForFunction(
    () => {
      const imgs = Array.from(document.querySelectorAll('img[data-shot-img]'));
      return imgs.length > 0 && imgs.every((img) => img.complete);
    },
    null,
    { timeout: 120000 }
  ).catch(() => {});
}

/* ============================================================
 * 1. Matrix: 3 Viewports × 2 Themes
 * ============================================================ */
let referenceRefs = null;
let referenceIds = null;
let desktopScenario = null;
let globalOverflowMax = 0;
let globalContrastMin = null;
let globalContrastMinPair = null;
let totalContrastNodes = 0;
let totalContrastViolations = 0;
let totalTouchChecked = 0;
let totalTouchViolations = 0;

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    const label = `${vp.key}-${theme}`;
    const { context, page, log } = await openPage({
      width: vp.width,
      height: vp.height,
      mobile: vp.mobile,
      label
    });
    try {
      await loadGallery(page, theme);
      const data = await page.evaluate(collectPage, { mobile: vp.mobile, theme, viewport: { width: vp.width, height: vp.height } });
      if (log.external.length) {
        allIssues.push({ check: 'offline', detail: `${label}: externe Requests ${JSON.stringify(log.external)}` });
      }
      if (log.consoleErrors.length) allIssues.push({ check: 'console', detail: `${label}: ${log.consoleErrors.join(' | ')}` });
      if (log.pageErrors.length) allIssues.push({ check: 'pageerror', detail: `${label}: ${log.pageErrors.join(' | ')}` });
      if (log.failedRequests.length) allIssues.push({ check: 'requestfailed', detail: `${label}: ${JSON.stringify(log.failedRequests)}` });
      if (log.httpErrors.length) allIssues.push({ check: 'http', detail: `${label}: ${JSON.stringify(log.httpErrors)}` });

      const scenario = {
        label,
        viewport: `${vp.width}x${vp.height}`,
        theme,
        themeApplied: data.theme,
        overflowPx: data.overflowPx,
        scrollWidth: data.scrollWidth,
        innerWidth: data.innerWidth,
        imagesTotal: data.images.total,
        imagesLoaded: data.images.loaded,
        imagesBroken: data.images.broken,
        contrastChecked: data.contrast.checked,
        contrastMin: data.contrast.min === null ? null : +Number(data.contrast.min).toFixed(2),
        contrastMinPair: data.contrast.minPair,
        contrastViolations: data.contrast.violations.length,
        contrastViolationSamples: data.contrast.violations.slice(0, 10),
        touchChecked: data.touch.checked,
        touchViolations: data.touch.violations.length,
        touchViolationSamples: data.touch.violations.slice(0, 10),
        touchMinWidth: data.touch.minWidth,
        touchMinHeight: data.touch.minHeight,
        unnamedControls: data.semantic.unnamedCount,
        imgsWithoutAlt: data.semantic.imgsWithoutAltCount,
        semantic: {
          lang: data.semantic.lang,
          title: data.semantic.title,
          h1Count: data.semantic.h1Count,
          h1Text: data.semantic.h1Text.trim(),
          conceptSections: data.semantic.conceptSections,
          conceptHeadings: data.semantic.conceptHeadings,
          skipLink: data.semantic.skipLink
        }
      };
      scenarioResults.push(scenario);

      globalOverflowMax = Math.max(globalOverflowMax, data.overflowPx);
      totalContrastNodes += data.contrast.checked;
      totalContrastViolations += data.contrast.violations.length;
      if (data.contrast.min !== null && (globalContrastMin === null || data.contrast.min < globalContrastMin)) {
        globalContrastMin = data.contrast.min;
        globalContrastMinPair = data.contrast.minPair;
      }
      totalTouchChecked += data.touch.checked;
      totalTouchViolations += data.touch.violations.length;

      if (data.theme !== theme) allIssues.push({ check: 'theme', detail: `${label}: Theme ${data.theme} statt ${theme}` });
      if (data.overflowPx > 1) allIssues.push({ check: 'overflow', detail: `${label}: ${data.overflowPx}px Overflow (${data.scrollWidth} > ${data.innerWidth})` });
      if (data.images.total !== EXPECTED_TOTAL_SHOTS) allIssues.push({ check: 'images-count', detail: `${label}: ${data.images.total} Screenshot-Bilder im DOM statt ${EXPECTED_TOTAL_SHOTS}` });
      if (data.images.loaded !== EXPECTED_TOTAL_SHOTS) allIssues.push({ check: 'images-loaded', detail: `${label}: ${data.images.loaded}/${EXPECTED_TOTAL_SHOTS} geladen; kaputt: ${JSON.stringify(data.images.broken.slice(0, 5))}` });
      if (data.contrast.violations.length) allIssues.push({ check: 'contrast', detail: `${label}: ${data.contrast.violations.length} Kontrastverstöße; erste: ${JSON.stringify(data.contrast.violations.slice(0, 5))}` });
      if (data.touch.violations.length) allIssues.push({ check: 'touch', detail: `${label}: ${data.touch.violations.length} Touch-Verstöße; erste: ${JSON.stringify(data.touch.violations.slice(0, 5))}` });
      if (data.semantic.unnamedCount) allIssues.push({ check: 'accessible-name', detail: `${label}: ${data.semantic.unnamedCount} unbeschriftete Controls` });
      if (data.semantic.imgsWithoutAltCount) allIssues.push({ check: 'img-alt', detail: `${label}: ${data.semantic.imgsWithoutAltCount} Bilder ohne alt-Attribut` });
      if (data.semantic.lang !== 'de') allIssues.push({ check: 'lang', detail: `${label}: lang="${data.semantic.lang}"` });
      if (data.semantic.h1Count !== 1) allIssues.push({ check: 'h1', detail: `${label}: ${data.semantic.h1Count} h1-Elemente` });
      if (data.semantic.conceptSections !== 8 || data.semantic.conceptHeadings !== 8) {
        allIssues.push({ check: 'concept-sections', detail: `${label}: ${data.semantic.conceptSections} Konzeptsektionen, ${data.semantic.conceptHeadings} h2` });
      }
      if (!data.semantic.skipLink) allIssues.push({ check: 'skip-link', detail: `${label}: kein Skip-Link` });

      // Container-/Manifest-Abgleich (einmal, im Desktop-Dark-Lauf)
      if (vp.key === 'desktop' && theme === 'dark') {
        desktopScenario = data;
        referenceRefs = data.refs;
        referenceIds = data.ids;
        for (const container of data.containers) {
          const expected = EXPECTED_SHOT_COUNTS[container.slug];
          const manifest = manifestExpectations[container.slug];
          if (!expected) {
            allIssues.push({ check: 'containers', detail: `Unbekannter Container: ${container.slug}` });
            continue;
          }
          if (container.rendered !== expected || container.dataCount !== expected || !manifest || manifest.count !== expected) {
            allIssues.push({
              check: 'containers',
              detail: `${container.slug}: DOM ${container.rendered}, data-count ${container.dataCount}, erwartet ${expected}, Manifest ${manifest ? manifest.count : 'fehlt'}`
            });
          }
          const domFiles = new Set(container.srcs.map((s) => s.src));
          for (const f of manifest.files) {
            if (!domFiles.has(f)) allIssues.push({ check: 'manifest-coverage', detail: `${container.slug}: ${f} fehlt im DOM` });
          }
          for (const s of container.srcs) {
            if (!s.alt || !s.alt.trim()) allIssues.push({ check: 'shot-alt', detail: `${container.slug}: Screenshot ohne Alt-Text (${s.src})` });
            if (!s.title || !s.title.trim()) allIssues.push({ check: 'shot-title', detail: `${container.slug}: Screenshot ohne Lightbox-Titel (${s.src})` });
            if (s.figureViewport !== (s.src.includes('mobile') ? 'mobile' : 'desktop')) {
              allIssues.push({ check: 'shot-viewport', detail: `${container.slug}: ${s.src} hat data-viewport=${s.figureViewport}` });
            }
            const expectedSize = manifest && manifest.sizes ? manifest.sizes[s.src] : null;
            const expectedW = expectedSize && expectedSize.width ? expectedSize.width : (s.figureViewport === 'mobile' ? 390 : 1440);
            const expectedH = expectedSize && expectedSize.height ? expectedSize.height : (s.figureViewport === 'mobile' ? 844 : 900);
            if (s.naturalWidth !== expectedW || s.naturalHeight !== expectedH) {
              allIssues.push({ check: 'shot-dimensions', detail: `${container.slug}: ${s.src} natürlich ${s.naturalWidth}x${s.naturalHeight}, erwartet ${expectedW}x${expectedH}` });
            }
          }
        }
      }
    } catch (err) {
      allIssues.push({ check: 'scenario', detail: `${label}: ${err && err.message ? err.message : err}` });
    } finally {
      await context.close();
    }
  }
}

/* ---------- Checks aus der Matrix ableiten ---------- */
const matrixExternal = allExternalRequests.length;
const matrixConsole = allConsoleErrors.length;
const matrixPageErrors = allPageErrors.length;
const matrixFailed = allFailedRequests.length;
const matrixHttp = allHttpErrors.length;

addCheck('offline', 'Offline: 0 externe Requests (Galerie)', matrixExternal === 0, `${matrixExternal} externe Requests blockiert/gezählt; nur 127.0.0.1:${PORT}, data:, blob:, about: erlaubt`);
addCheck('console-errors', 'Konsole: 0 Errors', matrixConsole === 0, `${matrixConsole} console.error-Einträge`);
addCheck('page-errors', 'Page: 0 uncaught Errors', matrixPageErrors === 0, `${matrixPageErrors} pageerror-Events`);
addCheck('requests', 'Laden: 0 fehlgeschlagene Requests / HTTP ≥ 400', matrixFailed === 0 && matrixHttp === 0, `${matrixFailed} requestfailed, ${matrixHttp} HTTP-Fehler`);
addCheck('overflow', 'Kein horizontaler Overflow (1440×900, 1024×768, 390×844)', globalOverflowMax <= 1, `max. Overflow ${fmt(globalOverflowMax)} px über 6 Szenarien`);
addCheck('images', `Alle ${EXPECTED_TOTAL_SHOTS} Screenshots im DOM und geladen`, allIssues.every((i) => !['images-count', 'images-loaded', 'manifest-coverage', 'shot-dimensions', 'shot-alt', 'shot-title', 'shot-viewport', 'containers'].includes(i.check)), `${scenarioResults.map((s) => `${s.label}:${s.imagesLoaded}/${s.imagesTotal}`).join(', ')}`);
addCheck('semantics', 'Semantik: lang=de, ein h1, 8 Konzept-H2, Skip-Link, Alt-Texte, benannte Controls', allIssues.every((i) => !['accessible-name', 'img-alt', 'lang', 'h1', 'concept-sections', 'skip-link'].includes(i.check)), `h1="${desktopScenario ? desktopScenario.semantic.h1Text : ''}", ${desktopScenario ? desktopScenario.semantic.conceptSections : 0} Sektionen, ${scenarioResults.reduce((a, s) => a + s.unnamedControls, 0)} unbeschriftete Controls`);
addCheck('contrast', 'WCAG AA Textkontrast (≥4,5:1 normal, ≥3:1 groß)', totalContrastViolations === 0, `${totalContrastNodes} Textknoten über 6 Szenarien geprüft, min. ${globalContrastMin !== null ? fmt(globalContrastMin) + ':1' : 'n/a'}, ${totalContrastViolations} Verstöße`);
addCheck('touch', 'Touch-Ziele ≥44×44 px bei 390×844', totalTouchViolations === 0, `${totalTouchChecked} Controls in 2 mobilen Szenarien geprüft, ${totalTouchViolations} Verstöße, min. ${scenarioResults.filter((s) => s.touchChecked > 0).reduce((m, s) => Math.min(m, s.touchMinWidth || 999), 999)}×${scenarioResults.filter((s) => s.touchChecked > 0).reduce((m, s) => Math.min(m, s.touchMinHeight || 999), 999)} px`);

/* ============================================================
 * 2. Link-/Dateiprüfung
 * ============================================================ */
const brokenLinks = [];
const externalLinks = [];
const linkChecked = new Set();
let linksCheckedCount = 0;
const idSet = new Set(referenceIds || []);
const existsInSite = (rel) => {
  const clean = rel.replace(/^\/+/, '');
  const abs = path.normalize(path.join(SITE_ROOT, clean));
  if (abs !== SITE_ROOT && !abs.startsWith(SITE_ROOT + path.sep)) return false;
  const normalizedRel = path.relative(SITE_ROOT, abs).split(path.sep).join('/');
  if (GENERATED_BY_THIS_CHECK.has(normalizedRel)) return true;
  return fs.existsSync(abs);
};
for (const ref of referenceRefs || []) {
  const raw = (ref.raw || '').trim();
  if (!raw) {
    brokenLinks.push({ ...ref, reason: 'leer' });
    continue;
  }
  if (raw.startsWith('#')) {
    const key = `#${raw.slice(1)}`;
    if (!linkChecked.has(key)) {
      linkChecked.add(key);
      linksCheckedCount += 1;
      let target = raw.slice(1);
      try { target = decodeURIComponent(target); } catch { /* ignore */ }
      if (!target || !idSet.has(target)) brokenLinks.push({ ...ref, reason: `Anker #${target} nicht gefunden` });
    }
    continue;
  }
  if (/^(data:|blob:|about:)/i.test(raw)) continue;
  if (/^(https?:)?\/\//i.test(raw)) {
    let isLocalOrigin = false;
    try {
      const u = new URL(raw, BASE);
      isLocalOrigin = u.origin === ORIGIN;
      if (isLocalOrigin) {
        const key = `local:${u.pathname}`;
        if (!linkChecked.has(key)) {
          linkChecked.add(key);
          linksCheckedCount += 1;
          if (u.pathname === '/') { /* root */ }
          else if (!existsInSite(decodeURIComponent(u.pathname))) brokenLinks.push({ ...ref, reason: `Datei fehlt: ${u.pathname}` });
        }
        continue;
      }
    } catch { /* fallthrough */ }
    if (!isLocalOrigin) externalLinks.push({ tag: ref.tag, attr: ref.attr, raw });
    continue;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    externalLinks.push({ tag: ref.tag, attr: ref.attr, raw });
    continue;
  }
  // relative Referenz (ggf. mit Query/Hash)
  let rel = raw.split('#')[0].split('?')[0];
  try { rel = decodeURIComponent(rel); } catch { /* ignore */ }
  const key = `rel:${rel}`;
  if (!linkChecked.has(key)) {
    linkChecked.add(key);
    linksCheckedCount += 1;
    if (!existsInSite(rel)) brokenLinks.push({ ...ref, reason: `Datei fehlt: ${rel}` });
  }
  const hashIdx = raw.indexOf('#');
  if (hashIdx > 0) {
    let target = raw.slice(hashIdx + 1);
    try { target = decodeURIComponent(target); } catch { /* ignore */ }
    if (target && !idSet.has(target)) brokenLinks.push({ ...ref, reason: `Anker #${target} auf Zielseite? nicht im Dokument` });
  }
}
addCheck('links', 'Interne Links/Dateien/Anker gültig, keine externen Links', brokenLinks.length === 0 && externalLinks.length === 0, `${linksCheckedCount} eindeutige Referenzen geprüft (DOM href/src inkl. CSS/JS/${EXPECTED_TOTAL_SHOTS} PNGs und Markdown-Links), ${brokenLinks.length} defekt, ${externalLinks.length} extern${brokenLinks.length ? '; z. B. ' + JSON.stringify(brokenLinks.slice(0, 5)) : ''}${externalLinks.length ? '; extern: ' + JSON.stringify(externalLinks.slice(0, 5)) : ''}`);

/* ============================================================
 * 3. Interaktionen (Theme, Filter, Lightbox, Fokus)
 * ============================================================ */
const interactions = {
  themeToggle: { initialDark: false, toggledLight: false, labelLight: '', toggledBackDark: false, labelDark: '' },
  filter: {},
  lightbox: {},
  skipLink: {},
  focusTrap: {},
  mobileLightbox: {}
};

// 3a. Desktop-Interaktionen
{
  const { context, page, log } = await openPage({ width: 1440, height: 900, label: 'interactions-desktop' });
  try {
    await loadGallery(page, 'dark');
    const initial = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      label: (document.getElementById('themeToggleLabel') || {}).textContent || '',
      status: (document.getElementById('filterStatus') || {}).textContent || '',
      pressed: Array.from(document.querySelectorAll('.filter-btn')).map((b) => [b.getAttribute('data-filter'), b.getAttribute('aria-pressed')]),
      visibleShots: Array.from(document.querySelectorAll('.shot')).filter((f) => !f.hidden).length
    }));
    interactions.themeToggle.initialDark = initial.theme === 'dark' && initial.label === 'Galerie-Theme: Dunkel';

    await page.click('#themeToggle');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light', null, { timeout: 5000 });
    const lightState = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      label: (document.getElementById('themeToggleLabel') || {}).textContent || '',
      aria: (document.getElementById('themeToggle') || {}).getAttribute('aria-label') || '',
      bodyBg: getComputedStyle(document.body).backgroundColor
    }));
    interactions.themeToggle.toggledLight = lightState.theme === 'light' && lightState.label === 'Galerie-Theme: Hell';
    interactions.themeToggle.labelLight = lightState.label;
    interactions.themeToggle.ariaLight = lightState.aria;
    await page.click('#themeToggle');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark', null, { timeout: 5000 });
    const darkState = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      label: (document.getElementById('themeToggleLabel') || {}).textContent || ''
    }));
    interactions.themeToggle.toggledBackDark = darkState.theme === 'dark' && darkState.label === 'Galerie-Theme: Dunkel';
    interactions.themeToggle.labelDark = darkState.label;

    // Filter
    const countVisible = () => page.evaluate(() => Array.from(document.querySelectorAll('.shot')).filter((f) => !f.hidden && getComputedStyle(f).display !== 'none').length);
    const readFilter = () => page.evaluate(() => ({
      status: (document.getElementById('filterStatus') || {}).textContent || '',
      pressed: Object.fromEntries(Array.from(document.querySelectorAll('.filter-btn')).map((b) => [b.getAttribute('data-filter'), b.getAttribute('aria-pressed')])),
      counts: Object.fromEntries(Array.from(document.querySelectorAll('[data-shots]')).map((c) => [c.getAttribute('data-shots'), c.querySelectorAll('.shot').length]))
    }));
    const initialCounts = await readFilter();
    await page.click('.filter-btn[data-filter="mobile"]');
    await page.waitForFunction(() => (document.getElementById('filterStatus') || {}).textContent === '85 von 212 Screenshots sichtbar.', null, { timeout: 5000 });
    const mobileVisible = await countVisible();
    const mobileState = await readFilter();
    await page.click('.filter-btn[data-filter="desktop"]');
    await page.waitForFunction(() => (document.getElementById('filterStatus') || {}).textContent === '127 von 212 Screenshots sichtbar.', null, { timeout: 5000 });
    const desktopVisible = await countVisible();
    const desktopState = await readFilter();
    await page.click('.filter-btn[data-filter="all"]');
    await page.waitForFunction(() => (document.getElementById('filterStatus') || {}).textContent === '212 von 212 Screenshots sichtbar.', null, { timeout: 5000 });
    const allVisible = await countVisible();
    const allState = await readFilter();
    interactions.filter = {
      initialStatus: initial.status,
      initialVisible: initial.visibleShots,
      mobileVisible,
      mobileStatus: mobileState.status,
      mobilePressed: mobileState.pressed,
      desktopVisible,
      desktopStatus: desktopState.status,
      desktopPressed: desktopState.pressed,
      allVisible,
      allStatus: allState.status,
      allPressed: allState.pressed,
      counts: initialCounts.counts,
      mobileCounts: mobileState.counts
    };

    // Lightbox
    const triggerInfo = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.shot-btn'));
      return btns.slice(0, 2).map((b) => ({
        title: b.getAttribute('data-title'),
        caption: b.getAttribute('data-caption'),
        src: b.getAttribute('data-src'),
        alt: b.getAttribute('data-alt')
      }));
    });

    await page.locator('.shot-btn').first().click();
    await page.waitForFunction(() => {
      const d = document.getElementById('lightbox');
      return d && d.open;
    }, null, { timeout: 5000 });
    await page.waitForFunction(() => {
      const img = document.getElementById('lightboxImg');
      return img && img.complete && img.naturalWidth > 1;
    }, null, { timeout: 15000 }).catch(() => {});
    const openState = await page.evaluate(collectLightboxState);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.waitForFunction((title) => {
      const el = document.activeElement;
      return !!(el && typeof el.classList.contains === 'function' && el.classList.contains('shot-btn') && el.getAttribute('data-title') === title);
    }, triggerInfo[0].title, { timeout: 3000 }).catch(() => {});
    const afterEscState = await page.evaluate(() => ({
      open: document.getElementById('lightbox').open,
      activeTag: document.activeElement ? document.activeElement.tagName.toLowerCase() : '',
      activeClass: document.activeElement && typeof document.activeElement.className === 'string' ? document.activeElement.className : '',
      activeTitle: document.activeElement ? document.activeElement.getAttribute('data-title') : null
    }));

    // Zweiter Durchlauf: Schließen per Button
    await page.locator('.shot-btn').first().click();
    await page.waitForFunction(() => document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.locator('#lightboxClose').click();
    await page.waitForFunction(() => !document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.waitForFunction((title) => {
      const el = document.activeElement;
      return !!(el && typeof el.classList.contains === 'function' && el.classList.contains('shot-btn') && el.getAttribute('data-title') === title);
    }, triggerInfo[0].title, { timeout: 3000 }).catch(() => {});
    const afterCloseState = await page.evaluate(() => ({
      open: document.getElementById('lightbox').open,
      activeTitle: document.activeElement ? document.activeElement.getAttribute('data-title') : null
    }));

    // Dritter Durchlauf: Pfeiltaste rechts + Esc
    await page.locator('.shot-btn').first().click();
    await page.waitForFunction(() => document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.waitForFunction(() => {
      const img = document.getElementById('lightboxImg');
      return img && img.complete && img.naturalWidth > 1;
    }, null, { timeout: 15000 }).catch(() => {});
    await page.keyboard.press('ArrowRight');
    const arrowState = await page.evaluate(collectLightboxState);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.waitForFunction((title) => {
      const el = document.activeElement;
      return !!(el && typeof el.classList.contains === 'function' && el.classList.contains('shot-btn') && el.getAttribute('data-title') === title);
    }, triggerInfo[1].title, { timeout: 3000 }).catch(() => {});
    const afterArrowEsc = await page.evaluate(() => ({
      open: document.getElementById('lightbox').open,
      activeTitle: document.activeElement ? document.activeElement.getAttribute('data-title') : null
    }));

    // Vierter Durchlauf: Backdrop-Klick (realer Mausklick außerhalb des Dialogs)
    await page.locator('.shot-btn').first().click();
    await page.waitForFunction(() => document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.mouse.click(4, 4);
    await page.waitForFunction(() => !document.getElementById('lightbox').open, null, { timeout: 5000 }).catch(() => {});
    const afterBackdrop = await page.evaluate(() => document.getElementById('lightbox').open);

    // Fokusfalle: solange offen, bleibt Tab innerhalb des Dialogs
    await page.locator('.shot-btn').first().click();
    await page.waitForFunction(() => document.getElementById('lightbox').open, null, { timeout: 5000 });
    let trapOk = true;
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => {
        const d = document.getElementById('lightbox');
        return !!(d && d.open && d.contains(document.activeElement));
      });
      if (!inside) trapOk = false;
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('lightbox').open, null, { timeout: 5000 }).catch(() => {});

    interactions.lightbox = {
      triggerInfo,
      opened: openState.open,
      title: openState.title,
      captionMatches: openState.caption === triggerInfo[0].caption,
      imgSrc: openState.imgSrc,
      imgAlt: openState.imgAlt,
      imgLoaded: openState.imgLoaded,
      imgNaturalWidth: openState.imgNaturalWidth,
      activeIdAtOpen: openState.activeId,
      closeRect: openState.closeRect,
      openOverflowPx: openState.overflowPx,
      contrast: openState.contrast,
      titleMatches: openState.title === triggerInfo[0].title,
      srcMatches: openState.imgSrc === triggerInfo[0].src,
      altMatches: openState.imgAlt === triggerInfo[0].alt,
      focusOnClose: openState.activeId === 'lightboxClose',
      closedByEsc: !afterEscState.open,
      escFocusClass: afterEscState.activeClass,
      escFocusTitle: afterEscState.activeTitle,
      escFocusRestored: afterEscState.activeClass.split(/\s+/).includes('shot-btn') && afterEscState.activeTitle === triggerInfo[0].title,
      closedByButton: !afterCloseState.open,
      buttonFocusRestored: afterCloseState.activeTitle === triggerInfo[0].title,
      disappearedByBackdrop: !afterBackdrop,
      arrowTitleMatches: arrowState.title === triggerInfo[1].title,
      arrowTitle: arrowState.title,
      arrowFocusReturnTitle: afterArrowEsc.activeTitle,
      arrowFocusRestored: afterArrowEsc.activeTitle === triggerInfo[1].title,
      closedAfterArrowEsc: !afterArrowEsc.open,
      focusTrapOk: trapOk
    };

    // Skip-Link per Tab erreichbar und sichtbar fokussiert
    await page.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 90000 });
    await page.waitForFunction(() => document.documentElement.getAttribute('data-gallery-ready') === '1', null, { timeout: 20000 });
    await page.keyboard.press('Tab');
    const skipState = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        cls: typeof el.className === 'string' ? el.className : '',
        top: +r.top.toFixed(1),
        left: +r.left.toFixed(1),
        width: +r.width.toFixed(1),
        height: +r.height.toFixed(1),
        outlineStyle: cs.outlineStyle,
        outlineWidth: parseFloat(cs.outlineWidth) || 0
      };
    });
    await page.keyboard.press('Tab');
    const secondFocus = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        tag: el ? el.tagName.toLowerCase() : '',
        cls: el && typeof el.className === 'string' ? el.className : '',
        text: el ? (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40) : ''
      };
    });
    interactions.skipLink = {
      focused: skipState,
      visibleOnFocus: !!(skipState && skipState.top >= 0 && skipState.height >= 44 && skipState.width >= 44),
      focusRingVisible: !!(skipState && skipState.outlineStyle !== 'none' && skipState.outlineWidth >= 2),
      secondFocus
    };

    if (log.external.length) allIssues.push({ check: 'offline', detail: `interactions-desktop: ${JSON.stringify(log.external)}` });
    if (log.consoleErrors.length) allIssues.push({ check: 'console', detail: `interactions-desktop: ${log.consoleErrors.join(' | ')}` });
    if (log.pageErrors.length) allIssues.push({ check: 'pageerror', detail: `interactions-desktop: ${log.pageErrors.join(' | ')}` });
    if (log.failedRequests.length) allIssues.push({ check: 'requestfailed', detail: `interactions-desktop: ${JSON.stringify(log.failedRequests)}` });
    if (log.httpErrors.length) allIssues.push({ check: 'http', detail: `interactions-desktop: ${JSON.stringify(log.httpErrors)}` });
  } catch (err) {
    allIssues.push({ check: 'interactions-desktop', detail: String(err && err.message ? err.message : err) });
  } finally {
    await context.close();
  }
}

// 3b. Mobile-Interaktionen (Filter mobil + Lightbox mobil + Light-Theme)
{
  const { context, page, log } = await openPage({ width: 390, height: 844, mobile: true, label: 'interactions-mobile-light' });
  try {
    await loadGallery(page, 'light');
    const themeState = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      label: (document.getElementById('themeToggleLabel') || {}).textContent || ''
    }));
    await page.click('.filter-btn[data-filter="mobile"]');
    await page.waitForFunction(() => (document.getElementById('filterStatus') || {}).textContent === '85 von 212 Screenshots sichtbar.', null, { timeout: 5000 });
    const mobileFilterState = await page.evaluate(() => ({
      visible: Array.from(document.querySelectorAll('.shot')).filter((f) => !f.hidden && getComputedStyle(f).display !== 'none').length,
      desktopHidden: Array.from(document.querySelectorAll('.shot[data-viewport="desktop"]')).every((f) => f.hidden),
      mobileShown: Array.from(document.querySelectorAll('.shot[data-viewport="mobile"]')).every((f) => !f.hidden),
      status: (document.getElementById('filterStatus') || {}).textContent || ''
    }));
    const trigger = await page.evaluate(() => {
      const b = document.querySelector('.shot[data-viewport="mobile"] .shot-btn');
      if (!b) return null;
      return { title: b.getAttribute('data-title'), src: b.getAttribute('data-src'), caption: b.getAttribute('data-caption') };
    });
    const mobileTriggerLocator = page.locator('.shot[data-viewport="mobile"] .shot-btn').first();
    await mobileTriggerLocator.click();
    await page.waitForFunction(() => document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.waitForFunction(() => {
      const img = document.getElementById('lightboxImg');
      return img && img.complete && img.naturalWidth > 1;
    }, null, { timeout: 15000 }).catch(() => {});
    const openState = await page.evaluate(collectLightboxState);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('lightbox').open, null, { timeout: 5000 });
    await page.waitForFunction((title) => {
      const el = document.activeElement;
      return !!(el && typeof el.classList.contains === 'function' && el.classList.contains('shot-btn') && el.getAttribute('data-title') === title);
    }, trigger && trigger.title, { timeout: 3000 }).catch(() => {});
    const afterEsc = await page.evaluate(() => ({
      open: document.getElementById('lightbox').open,
      activeTitle: document.activeElement ? document.activeElement.getAttribute('data-title') : null,
      activeClass: document.activeElement && typeof document.activeElement.className === 'string' ? document.activeElement.className : ''
    }));
    interactions.mobileLightbox = {
      theme: themeState.theme,
      themeLabel: themeState.label,
      filter: mobileFilterState,
      trigger,
      opened: openState.open,
      title: openState.title,
      titleMatches: !!(trigger && openState.title === trigger.title),
      srcMatches: !!(trigger && openState.imgSrc === trigger.src),
      imgLoaded: openState.imgLoaded,
      closeRect: openState.closeRect,
      closeInViewport: !!(openState.closeRect && openState.closeRect.width >= 44 && openState.closeRect.height >= 44),
      overflowPxOpen: openState.overflowPx,
      closedByEsc: !afterEsc.open,
      focusRestored: !!(trigger && afterEsc.activeTitle === trigger.title && afterEsc.activeClass.split(/\s+/).includes('shot-btn'))
    };
    if (log.external.length) allIssues.push({ check: 'offline', detail: `interactions-mobile: ${JSON.stringify(log.external)}` });
    if (log.consoleErrors.length) allIssues.push({ check: 'console', detail: `interactions-mobile: ${log.consoleErrors.join(' | ')}` });
    if (log.pageErrors.length) allIssues.push({ check: 'pageerror', detail: `interactions-mobile: ${log.pageErrors.join(' | ')}` });
    if (log.failedRequests.length) allIssues.push({ check: 'requestfailed', detail: `interactions-mobile: ${JSON.stringify(log.failedRequests)}` });
    if (log.httpErrors.length) allIssues.push({ check: 'http', detail: `interactions-mobile: ${JSON.stringify(log.httpErrors)}` });
  } catch (err) {
    allIssues.push({ check: 'interactions-mobile', detail: String(err && err.message ? err.message : err) });
  } finally {
    await context.close();
  }
}

// Interaktions-Checks ableiten
const tt = interactions.themeToggle;
addCheck('theme-toggle', 'Galerie-Theme-Umschalter (dark ↔ light, Label, aria-label)', tt.initialDark && tt.toggledLight && tt.toggledBackDark, JSON.stringify(tt));
const fl = interactions.filter;
const filterOk =
  fl.initialStatus === '212 von 212 Screenshots sichtbar.' &&
  fl.initialVisible === 212 &&
  fl.mobileVisible === 85 &&
  fl.mobileStatus === '85 von 212 Screenshots sichtbar.' &&
  fl.mobilePressed && fl.mobilePressed.mobile === 'true' && fl.mobilePressed.all === 'false' && fl.mobilePressed.desktop === 'false' &&
  fl.desktopVisible === 127 &&
  fl.desktopStatus === '127 von 212 Screenshots sichtbar.' &&
  fl.desktopPressed && fl.desktopPressed.desktop === 'true' && fl.desktopPressed.mobile === 'false' && fl.desktopPressed.all === 'false' &&
  fl.allVisible === 212 &&
  fl.allStatus === '212 von 212 Screenshots sichtbar.' &&
  fl.allPressed && fl.allPressed.all === 'true' && fl.allPressed.mobile === 'false' && fl.allPressed.desktop === 'false';
addCheck('filter', 'Screenshot-Filter Alle/Desktop/Mobil (212/127/85, aria-pressed, Status)', filterOk, JSON.stringify({ initialStatus: fl.initialStatus, initialVisible: fl.initialVisible, mobile: [fl.mobileVisible, fl.mobileStatus], desktop: [fl.desktopVisible, fl.desktopStatus], all: [fl.allVisible, fl.allStatus] }));
const lb = interactions.lightbox;
const lbContrastOk = Array.isArray(lb.contrast) && lb.contrast.every((c) => c.ratio >= c.required);
addCheck('lightbox', 'Lightbox: öffnen, Bild/Titel/Alt, Esc/Button/Backdrop, Fokusrückgabe, Pfeiltasten, Fokusfalle', !!(lb.opened && lb.titleMatches && lb.srcMatches && lb.altMatches && lb.captionMatches && lb.imgLoaded && lb.focusOnClose && lb.closedByEsc && lb.escFocusRestored && lb.closedByButton && lb.buttonFocusRestored && lb.disappearedByBackdrop && lb.arrowTitleMatches && lb.arrowFocusRestored && lb.closedAfterArrowEsc && lb.focusTrapOk && lb.openOverflowPx <= 1), JSON.stringify({ opened: lb.opened, titleMatches: lb.titleMatches, srcMatches: lb.srcMatches, altMatches: lb.altMatches, captionMatches: lb.captionMatches, imgLoaded: lb.imgLoaded, closeRect: lb.closeRect, focusOnClose: lb.focusOnClose, closedByEsc: lb.closedByEsc, escFocusRestored: lb.escFocusRestored, closedByButton: lb.closedByButton, buttonFocusRestored: lb.buttonFocusRestored, disappearedByBackdrop: lb.disappearedByBackdrop, arrowTitleMatches: lb.arrowTitleMatches, arrowFocusRestored: lb.arrowFocusRestored, focusTrapOk: lb.focusTrapOk }));
addCheck('lightbox-contrast', 'Lightbox-Textkontraste (Titel, Beschreibung, Schließen)', lbContrastOk, JSON.stringify(lb.contrast));
const sk = interactions.skipLink;
addCheck('skip-link', 'Skip-Link per Tab erreichbar, sichtbar fokussiert, Fokusring', !!(sk.focused && sk.visibleOnFocus && sk.focusRingVisible && sk.focused.cls.split(/\s+/).includes('skip-link')), JSON.stringify(sk));
const mbl = interactions.mobileLightbox;
addCheck('mobile-flow', 'Mobil (390×844, Light): Theme, Filter Mobil, Lightbox geöffnet/geschlossen, kein Overflow', !!(mbl.theme === 'light' && mbl.themeLabel === 'Galerie-Theme: Hell' && mbl.filter && mbl.filter.visible === 85 && mbl.filter.desktopHidden && mbl.filter.mobileShown && mbl.opened && mbl.titleMatches && mbl.srcMatches && mbl.imgLoaded && mbl.closeInViewport && mbl.overflowPxOpen <= 1 && mbl.closedByEsc && mbl.focusRestored), JSON.stringify(mbl));

/* ============================================================
 * 4. Reduced Motion
 * ============================================================ */
const motionResults = [];
for (const cfg of [
  { key: 'desktop-dark', width: 1440, height: 900, theme: 'dark' },
  { key: 'mobile-light', width: 390, height: 844, theme: 'light', mobile: true }
]) {
  const { context, page, log } = await openPage({
    width: cfg.width,
    height: cfg.height,
    mobile: !!cfg.mobile,
    reducedMotion: 'reduce',
    label: `reduced-${cfg.key}`
  });
  try {
    await loadGallery(page, cfg.theme);
    const motion = await page.evaluate(collectMotion);
    motionResults.push({ key: cfg.key, ...motion });
    if (log.external.length) allIssues.push({ check: 'offline', detail: `reduced-${cfg.key}: ${JSON.stringify(log.external)}` });
    if (log.consoleErrors.length) allIssues.push({ check: 'console', detail: `reduced-${cfg.key}: ${log.consoleErrors.join(' | ')}` });
    if (log.pageErrors.length) allIssues.push({ check: 'pageerror', detail: `reduced-${cfg.key}: ${log.pageErrors.join(' | ')}` });
  } catch (err) {
    allIssues.push({ check: 'reduced-motion', detail: `${cfg.key}: ${err && err.message ? err.message : err}` });
  } finally {
    await context.close();
  }
}
const motionMax = motionResults.reduce((m, r) => Math.max(m, r.maxMs || 0), 0);
const motionViolations = motionResults.reduce((a, r) => a + (r.violatingElements || 0), 0);
const motionOk =
  motionResults.length === 2 &&
  motionViolations === 0 &&
  motionMax <= 50 &&
  motionResults.every((r) => r.scrollBehavior === 'auto') &&
  motionResults.every((r) => (r.animations || 0) === 0);
addCheck('reduced-motion', 'prefers-reduced-motion: Animationen/Transitions ≤50 ms, scroll-behavior auto', motionOk, JSON.stringify({ motionMax, motionViolations, results: motionResults }));

/* ============================================================
 * 5. Screenshots der Galerie
 * ============================================================ */
const screenshotFiles = [
  { file: 'gallery-desktop-dark-1440x900.png', width: 1440, height: 900, theme: 'dark', mobile: false },
  { file: 'gallery-mobile-light-390x844.png', width: 390, height: 844, theme: 'light', mobile: true }
];
const screenshots = [];
for (const shot of screenshotFiles) {
  const { context, page, log } = await openPage({
    width: shot.width,
    height: shot.height,
    mobile: shot.mobile,
    label: `screenshot-${shot.file}`
  });
  try {
    await loadGallery(page, shot.theme);
    await page.evaluate(() => window.scrollTo(0, 0));
    const outPath = path.join(PNG_DIR, shot.file);
    await page.screenshot({ path: outPath, type: 'png', fullPage: false });
    const dim = pngSize(outPath);
    screenshots.push({ file: `png/${shot.file}`, width: dim.width, height: dim.height, bytes: fs.statSync(outPath).size, viewport: `${shot.width}x${shot.height}`, theme: shot.theme });
    if (dim.width !== shot.width || dim.height !== shot.height) allIssues.push({ check: 'screenshot', detail: `${shot.file}: ${dim.width}x${dim.height} statt ${shot.width}x${shot.height}` });
    if (log.external.length) allIssues.push({ check: 'offline', detail: `screenshot-${shot.file}: ${JSON.stringify(log.external)}` });
    if (log.consoleErrors.length) allIssues.push({ check: 'console', detail: `screenshot-${shot.file}: ${log.consoleErrors.join(' | ')}` });
    if (log.pageErrors.length) allIssues.push({ check: 'pageerror', detail: `screenshot-${shot.file}: ${log.pageErrors.join(' | ')}` });
  } catch (err) {
    allIssues.push({ check: 'screenshot', detail: `${shot.file}: ${err && err.message ? err.message : err}` });
  } finally {
    await context.close();
  }
}
addCheck('screenshots', '2 Galerie-Screenshots erzeugt und PNG-Maße geprüft', screenshots.length === 2 && screenshots.every((s) => s.width === (s.viewport.startsWith('1440') ? 1440 : 390) && s.height === (s.viewport.startsWith('1440') ? 900 : 844)), JSON.stringify(screenshots));

await browser.close();
await new Promise((resolve) => server.close(resolve));

/* ============================================================
 * 6. Ergebnis zusammenstellen und schreiben
 * ============================================================ */
// Jeder fehlgeschlagene Check muss auch in `issues` sichtbar sein (ohne Dubletten).
for (const c of checks) {
  if (!c.passed && !allIssues.some((i) => i.check === c.id)) {
    allIssues.push({ check: c.id, detail: c.detail });
  }
}
const summaryExternal = allExternalRequests.length;
const summaryConsole = allConsoleErrors.length;
const summaryPageErrors = allPageErrors.length;
const summaryFailed = allFailedRequests.length;
const summaryHttp = allHttpErrors.length;
const passedChecks = checks.filter((c) => c.passed).length;
const failedChecks = checks.length - passedChecks;
const allPassed = failedChecks === 0 && allIssues.length === 0;
const finishedAt = new Date();

const summary = {
  passed: allPassed,
  checksTotal: checks.length,
  checksPassed: passedChecks,
  checksFailed: failedChecks,
  scenarios: scenarioResults.length,
  externalRequests: summaryExternal,
  consoleErrors: summaryConsole,
  pageErrors: summaryPageErrors,
  failedRequests: summaryFailed,
  httpErrors: summaryHttp,
  overflowViolations: scenarioResults.filter((s) => s.overflowPx > 1).length,
  maxOverflowPx: +globalOverflowMax.toFixed(2),
  textNodesChecked: totalContrastNodes,
  contrastMin: globalContrastMin !== null ? +Number(globalContrastMin).toFixed(2) : null,
  contrastMinPair: globalContrastMinPair,
  contrastViolations: totalContrastViolations,
  touchTargetsChecked: totalTouchChecked,
  touchViolations: totalTouchViolations,
  imagesExpected: EXPECTED_TOTAL_SHOTS,
  imagesLoaded: scenarioResults.length ? Math.min(...scenarioResults.map((s) => s.imagesLoaded)) : 0,
  linksChecked: linksCheckedCount,
  linksBroken: brokenLinks.length,
  externalLinks: externalLinks.length,
  reducedMotionMaxMs: motionMax,
  reducedMotionViolations: motionViolations,
  screenshots
};

const checksJson = {
  $schema: 'gallery-check/v1',
  tool: {
    name: 'gallery-check',
    version: '1.0.0',
    node: process.version,
    playwrightCore: PW_VERSION,
    browser: 'Chromium (Chrome for Testing)',
    browserVersion,
    chromePath: CHROME,
    headless: true
  },
  startedAt: startedAt.toISOString(),
  finishedAt: finishedAt.toISOString(),
  subject: {
    url: `${BASE}/index.html`,
    root: 'docs/design/2026-12-full-reset',
    offline: true,
    viewports: VIEWPORTS.map((v) => `${v.width}x${v.height}`),
    themes: THEMES
  },
  summary,
  checks,
  scenarios: scenarioResults,
  manifestExpectations,
  interactions,
  reducedMotion: motionResults,
  links: {
    checked: linksCheckedCount,
    broken: brokenLinks,
    external: externalLinks
  },
  issues: allIssues,
  pngChecks: screenshots
};

fs.writeFileSync(CHECKS_PATH, JSON.stringify(checksJson, null, 2) + '\n', 'utf8');

/* ---------- report.md ---------- */
const statusBadge = (ok) => (ok ? 'PASS' : 'FAIL');
const mdEsc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const reportLines = [];
reportLines.push('# Galerie-Evidenz — Root-Galerie Item #114');
reportLines.push('');
reportLines.push(`Stand: **${finishedAt.toISOString()}** (Lauf ${startedAt.toISOString()} – ${finishedAt.toISOString()}) ·`);
reportLines.push(`Ergebnis: **${allPassed ? 'PASS' : 'FAIL'}** (${passedChecks}/${checks.length} Checks bestanden, ${allIssues.length} offene Befunde)`);
reportLines.push('');
reportLines.push('Dieser Bericht wird von `evidence/gallery/gallery-check.mjs` erzeugt und beschreibt die');
reportLines.push('Prüfung der Root-Galerie (`index.html`, `gallery.css`, `gallery.js`) im Verzeichnis');
reportLines.push('`docs/design/2026-12-full-reset/`. Er prüft die Galerie, nicht die acht Konzepte selbst');
reportLines.push('(deren Messwerte stehen in `concepts/<slug>/checks.json`, `evidence/qa/report.md` für das Archiv und `evidence/qa/atelier-v2/report.md` für Atelier v2 und Mix).');
reportLines.push('');
reportLines.push('## Aufruf & Toolchain');
reportLines.push('');
reportLines.push('```bash');
reportLines.push('cd docs/design/2026-12-full-reset');
reportLines.push("flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node evidence/gallery/gallery-check.mjs'");
reportLines.push('```');
reportLines.push('');
reportLines.push(`- Node ${process.version}, \`playwright-core\` ${PW_VERSION}, Chrome for Testing ${browserVersion} (headless, ${CHROME})`);
reportLines.push(`- Statischer Server: \`${BASE}\` (nur \`127.0.0.1\`, ephemerer Port); alle Requests außerhalb dieser Origin/\`data:\`/\`blob:\`/\`about:\` werden per Route-Interception blockiert und gezählt`);
reportLines.push('- Viewports: 1440×900 (Desktop), 1024×768 (Tablet), 390×844 (Mobil); Themes: Dark, Light (Galerie-Theme-Umschalter); Reduced-Motion-Pässe: 1440×900 Dark und 390×844 Light');
reportLines.push('- Screenshot-PNGs der Galerie: 1440×900 und 390×844 (Viewport-Screenshots, `fullPage: false`)');
reportLines.push('');
reportLines.push('## Ergebnis der Checks');
reportLines.push('');
reportLines.push('| Check | Status | Messung / Detail |');
reportLines.push('|---|---|---|');
for (const c of checks) {
  reportLines.push(`| ${mdEsc(c.label)} | **${statusBadge(c.passed)}** | ${mdEsc(c.detail)} |`);
}
reportLines.push('');
reportLines.push('## Matrix: Viewports × Themes');
reportLines.push('');
reportLines.push('| Szene | Viewport | Theme | Overflow | Textknoten | Kontrast min. | Verstöße | Screenshots geladen | Touch geprüft / Verstöße | Min. Touch |');
reportLines.push('|---|---|---|---:|---:|---:|---:|---:|---:|---|');
for (const s of scenarioResults) {
  reportLines.push(
    `| ${s.label} | ${s.viewport} | ${s.theme} | ${s.overflowPx} px | ${s.contrastChecked} | ${s.contrastMin !== null ? fmt(s.contrastMin) + ':1' : 'n/a'} | ${s.contrastViolations} | ${s.imagesLoaded}/${s.imagesTotal} | ${s.touchChecked} / ${s.touchViolations} | ${s.touchMinWidth !== null ? s.touchMinWidth + '×' + s.touchMinHeight + ' px' : '—'} |`
  );
}
reportLines.push('');
if (globalContrastMinPair) {
  reportLines.push(`Kontrast-Minimum insgesamt: **${fmt(globalContrastMin)}:1** bei „${String(globalContrastMinPair.text).replace(/\|/g, '/')}“ (${globalContrastMinPair.section}, ${globalContrastMinPair.fontSize}px/${globalContrastMinPair.fontWeight}, ${globalContrastMinPair.color} auf ${globalContrastMinPair.background}, benötigt ${globalContrastMinPair.required}:1).`);
  reportLines.push('');
}
if (totalContrastViolations > 0) {
  reportLines.push('### Kontrastverstöße (Auszug)');
  reportLines.push('');
  for (const s of scenarioResults) {
    for (const v of s.contrastViolationSamples) {
      reportLines.push(`- ${s.label}: „${v.text}“ ${v.ratio}:1 (benötigt ${v.required}:1, ${v.fontSize}px/${v.fontWeight}, ${v.color} auf ${v.background}, ${v.tag}.${v.cls}, ${v.section})`);
    }
  }
  reportLines.push('');
}
if (totalTouchViolations > 0) {
  reportLines.push('### Touch-Verstöße (Auszug)');
  reportLines.push('');
  for (const s of scenarioResults) {
    for (const v of s.touchViolationSamples) {
      reportLines.push(`- ${s.label}: ${v.tag}.${v.cls} „${v.text}“ ${v.width}×${v.height} px`);
    }
  }
  reportLines.push('');
}
reportLines.push('## Interaktionen');
reportLines.push('');
reportLines.push(`- **Theme-Umschalter:** initial Dark (${statusBadge(tt.initialDark)}), Klick → Light + Label „${tt.labelLight}“ (${statusBadge(tt.toggledLight)}), Klick → Dark + Label „${tt.labelDark}“ (${statusBadge(tt.toggledBackDark)}).`);
reportLines.push(`- **Filter:** initial ${fl.initialVisible ?? '?'} sichtbar („${fl.initialStatus ?? ''}“); Mobil → ${fl.mobileVisible ?? '?'} („${fl.mobileStatus ?? ''}“, aria-pressed ${JSON.stringify(fl.mobilePressed || {})}); Desktop → ${fl.desktopVisible ?? '?'} („${fl.desktopStatus ?? ''}“); Alle → ${fl.allVisible ?? '?'} („${fl.allStatus ?? ''}“, aria-pressed ${JSON.stringify(fl.allPressed || {})}).`);
reportLines.push(`- **Lightbox (<dialog>):** öffnen ${statusBadge(lb.opened)}, Titel/Bild/Alt/Caption passend ${statusBadge(lb.titleMatches && lb.srcMatches && lb.altMatches && lb.captionMatches)}, Bild geladen ${statusBadge(lb.imgLoaded)} (naturalWidth ${lb.imgNaturalWidth ?? 0}), Fokus auf Schließen-Button ${statusBadge(lb.focusOnClose)} (${lb.closeRect ? lb.closeRect.width + '×' + lb.closeRect.height + ' px' : 'n/a'}), Esc schließt ${statusBadge(lb.closedByEsc)} + Fokusrückgabe ${statusBadge(lb.escFocusRestored)}, Button schließt ${statusBadge(lb.closedByButton)} + Fokusrückgabe ${statusBadge(lb.buttonFocusRestored)}, Backdrop-Klick schließt ${statusBadge(lb.disappearedByBackdrop)}, Pfeiltaste rechts ${statusBadge(lb.arrowTitleMatches)} („${lb.arrowTitle ?? ''}“) + Fokusfalle über 6 Tab-Schritte ${statusBadge(lb.focusTrapOk)}.`);
reportLines.push(`- **Lightbox-Kontraste:** ${(lb.contrast || []).map((c) => `#${c.id} ${c.ratio}:1 (≥${c.required}:1)`).join(', ') || 'n/a'}.`);
reportLines.push(`- **Skip-Link:** nach Tab fokussiert ${statusBadge(!!(sk.focused && sk.focused.cls.split(/\s+/).includes('skip-link')))}, sichtbar (${sk.focused ? `${sk.focused.width}×${sk.focused.height} px, top ${sk.focused.top} px` : 'n/a'}) ${statusBadge(sk.visibleOnFocus)}, Fokusring ${sk.focused ? `${sk.focused.outlineWidth}px ${sk.focused.outlineStyle}` : 'n/a'} ${statusBadge(sk.focusRingVisible)}; nächster Tab-Stopp: ${sk.secondFocus ? `${sk.secondFocus.tag}.${sk.secondFocus.cls} „${sk.secondFocus.text}“` : 'n/a'}.`);
reportLines.push(`- **Mobil (390×844, Light):** Theme ${mbl.theme ?? '?'} („${mbl.themeLabel ?? ''}“), Filter Mobil ${mbl.filter ? mbl.filter.visible + ' sichtbar, Desktop verborgen=' + mbl.filter.desktopHidden : 'n/a'}, Lightbox geöffnet ${statusBadge(mbl.opened)} („${mbl.title ?? ''}“), Schließen ${mbl.closeRect ? mbl.closeRect.width + '×' + mbl.closeRect.height + ' px' : 'n/a'}, Overflow offen ${mbl.overflowPxOpen ?? '?'} px, Esc schließt ${statusBadge(mbl.closedByEsc)}, Fokusrückgabe ${statusBadge(mbl.focusRestored)}.`);
reportLines.push('');
reportLines.push('## Reduced Motion');
reportLines.push('');
for (const r of motionResults) {
  reportLines.push(`- ${r.key}: max. Animations-/Transition-Dauer **${r.maxMs} ms**, scroll-behavior \`${r.scrollBehavior}\`, laufende Web-Animations ${r.animations}, Elemente >50 ms: ${r.violatingElements}`);
}
reportLines.push('');
reportLines.push('## Links, Dateien und Quellen');
reportLines.push('');
reportLines.push(`- Interne Referenzen geprüft: **${linksCheckedCount}** (DOM-\`href\`/\`src\` inkl. CSS, JS, lokaler Fonts, ${EXPECTED_TOTAL_SHOTS} PNGs, Markdown-Dokumente, Anker); defekt: **${brokenLinks.length}**, externe Links: **${externalLinks.length}**.`);
if (brokenLinks.length) {
  reportLines.push(`- Defekte Referenzen: ${brokenLinks.slice(0, 20).map((b) => `\`${b.raw}\` (${b.reason})`).join('; ')}`);
}
reportLines.push(`- Manifest-Abgleich: ${Object.entries(manifestExpectations).map(([slug, m]) => `${slug} ${m.count}`).join(', ')} → Summe ${EXPECTED_TOTAL_SHOTS}; DOM-Container mit ` + scenarioResults[0]?.label + ' geprüft.');
reportLines.push('- Galerie-Screenshots:');
for (const s of screenshots) {
  reportLines.push(`  - \`evidence/gallery/${s.file}\` — ${s.width}×${s.height} px, ${s.bytes} Bytes (Viewport ${s.viewport}, Theme ${s.theme})`);
}
reportLines.push('- Datenquellen der Galerie: `concepts/<slug>/manifest.json` (eingebettet in `gallery.js`), `concepts/<slug>/checks.json` (Archiv 2026-12-21; Atelier v2 und Mix 2026-12-21), `evidence/qa/report.md` (Archiv, Stand 2026-12-21T21:41:41Z), `evidence/qa/atelier-v2/report.md` (Atelier v2 + Mix), `AUDIT.md`.');
reportLines.push('');
reportLines.push('## Methodik');
reportLines.push('');
reportLines.push('- **Offline:** Jeder Request wird per Playwright-Route abgefangen. Erlaubt sind nur `http://127.0.0.1:<port>/…`, `data:`, `blob:` und `about:`; alles andere wird blockiert und als externer Request gezählt.');
reportLines.push('- **Kontrast:** Für jeden sichtbaren Textknoten (TreeWalker über `document.body`, ohne `script/style/svg/hidden/geschlossenes dialog`, mit nicht-leeren Client-Rects und `bottom > 0`) werden berechnete Textfarbe und effektiver Hintergrund (erster opaker Vorfahren-Hintergrund, halbtransparente Schichten komponiert) bestimmt und mit der WCAG-2.x-Relativluminanz ins Verhältnis gesetzt. Schwellen: 4,5:1 für normalen Text, 3:1 für großen Text (≥24 px oder ≥18,66 px bei Gewicht ≥700); Alpha von Textfarben wird über den Hintergrund komponiert. Es gab in der Galerie keine Farbverläufe, Hintergrundbilder oder `backdrop-filter`-Flächen im Textpfad; der Lightbox-Bildinhalt selbst (Screenshot-PNGs) wird nicht auf Kontrast geprüft.');
reportLines.push('- **Touch:** Bei 390×844 werden alle sichtbaren Treffer von `a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]` (nicht in `[hidden]`, geschlossenem Dialog oder off-canvas; Client-Rects mit `bottom > 0`) mit Mindestgröße 44×44 px (Toleranz 43,5 px) geprüft. Der Skip-Link wird im nicht fokussierten Zustand nicht als Touch-Ziel gewertet; im fokussierten Zustand ist er ≥44 px.');
reportLines.push('- **Overflow:** `max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth`; erlaubte Toleranz 1 px.');
reportLines.push('- **Bilder:** Alle `img[data-shot-img]` müssen im DOM vorhanden, `complete`, `naturalWidth > 0` und maßgleich mit den `width`/`height`-Angaben des jeweiligen Manifests sein (Atelier v2 enthält 5× 1024×768, die übrigen Desktop-Shots 1440×900, Mobil 390×844); zusätzlich müssen alle Manifest-Dateien und `data-count`-Werte abgedeckt sein.');
reportLines.push('- **Reduced Motion:** Emulation `prefers-reduced-motion: reduce`; für alle Elemente werden berechnete `animation-duration`/`transition-duration` (inkl. Listen) geparst; max. 50 ms erlaubt, `scroll-behavior: auto`, 0 laufende Web-Animations.');
reportLines.push('- **Links:** Alle `href`/`src` werden gegen das Wurzelverzeichnis der Galerie aufgelöst (Data-/Blob-URIs ausgenommen); Anker müssen auf existierende `id`s zeigen; externe URLs oder Nicht-Datei-Schemata gelten als Verstoß gegen die Offline-Anforderung. `evidence/gallery/report.md`, `checks.json` und die beiden PNGs werden von diesem Lauf selbst erzeugt und daher als gültige Ziele akzeptiert.');
reportLines.push('- **Lightbox:** Natives `<dialog>` wird per Klick auf eine Screenshot-Kachel geöffnet; geprüft werden Titel, Bild-`src`/`alt`/Ladezustand, Caption, Fokus auf den Schließen-Button, Esc (`cancel`/`close`), Schließen-Button, Backdrop-Klick, Pfeiltaste rechts, Fokusrückgabe an den Auslöser und Fokusverbleib im Dialog über 6 Tab-Schritte.');
reportLines.push('');
reportLines.push('## Grenzen');
reportLines.push('');
reportLines.push('- Gemessen wurde **headless Chromium** (Chrome for Testing 157, Linux) mit emulierten Viewports und `deviceScaleFactor: 1`; kein Firefox/Safari, kein echtes Mobilgerät, kein Screenreader, keine echte Tastatur-/Touch-Hardware.');
reportLines.push(`- Keine Performance-/LCP-/Speicher-Messung; ${EXPECTED_TOTAL_SHOTS} PNGs werden eager geladen, was auf dem Host unkritisch ist, aber keine Produkt-Messung ersetzt.`);
reportLines.push('- Kontrastprüfung deckt sichtbare Textknoten im DOM ab; Text in Screenshot-PNGs, Canvas/SVG-Grafik, Pseudo-Element-Inhalte (keine vorhanden) und Nicht-Text-Kontraste (z. B. Rahmen) sind nicht Teil der AA-Textprüfung. Die Galerie nutzt dafür getrennte Tokens; Rahmen-/Flächenkontraste sind nicht als WCAG-1.4.11-Nachweis erhoben.');
reportLines.push('- Die Offline-Blockade prüft die Galerie; die Konzepte haben eigene `checks.json` und die unabhängigen QA-Berichte (`evidence/qa/report.md` für das Archiv, `evidence/qa/atelier-v2/report.md` für Atelier v2 und Mix).');
reportLines.push('- Der QA-Bericht für das Archiv liegt in der Fassung 2026-12-21T21:41:41Z vor (6/6 Konzepte PASS); die unabhängige QA für Atelier v2 und Mix liegt unter `evidence/qa/atelier-v2/checks.json` + `report.md` vor (QA-Worker `qa-atelier-v2`): Mix 18/18 PASS (Lauf 2026-12-21T23:12:30Z), Atelier v2 17/18 PASS (Lauf 2026-12-21T23:14:52Z), offen nur `gallery` (Galerie-Probe öffnete die Lightbox wegen `scroll-behavior: smooth` nicht; Smooth-Scroll in `gallery.css` entfernt, Galerie-Nachlauf durch `qa-atelier-v2` läuft).');
reportLines.push('');
reportLines.push('## Offene Befunde');
reportLines.push('');
if (allIssues.length === 0) {
  reportLines.push('Keine — alle Checks der Galerie bestanden.');
} else {
  for (const issue of allIssues.slice(0, 50)) {
    reportLines.push(`- \`${issue.check}\`: ${String(issue.detail).replace(/\|/g, '/')}`);
  }
  if (allIssues.length > 50) reportLines.push(`- … ${allIssues.length - 50} weitere (siehe checks.json → \`issues\`).`);
}
reportLines.push('');
reportLines.push('## Artefakte');
reportLines.push('');
reportLines.push('- `evidence/gallery/checks.json` — maschinenlesbares Ergebnis (Summary, Checks, Szenarien, Interaktionen, Reduced Motion, Links, Issues)');
reportLines.push('- `evidence/gallery/report.md` — dieser Bericht');
reportLines.push('- `evidence/gallery/png/gallery-desktop-dark-1440x900.png`, `evidence/gallery/png/gallery-mobile-light-390x844.png` — Galerie-Screenshots');
reportLines.push('- `evidence/gallery/gallery-check.mjs` — Prüfskript (dieser Lauf)');
reportLines.push('');

fs.writeFileSync(REPORT_PATH, reportLines.join('\n'), 'utf8');

/* ---------- Konsolen-Zusammenfassung ---------- */
console.log(`[gallery-check] ${allPassed ? 'PASS' : 'FAIL'} — ${passedChecks}/${checks.length} Checks, ${allIssues.length} offene Befunde`);
console.log(`[gallery-check] Browser: Chrome for Testing ${browserVersion} (headless), playwright-core ${PW_VERSION}, Node ${process.version}`);
console.log(`[gallery-check] Szenarien: ${scenarioResults.length}; extern ${summaryExternal}, Konsole ${summaryConsole}, Page ${summaryPageErrors}, failed ${summaryFailed}, HTTP ${summaryHttp}`);
console.log(`[gallery-check] Overflow max ${summary.maxOverflowPx} px; Textknoten ${totalContrastNodes}, Kontrast min ${summary.contrastMin !== null ? fmt(summary.contrastMin) + ':1' : 'n/a'}, Verstöße ${totalContrastViolations}`);
console.log(`[gallery-check] Touch: ${totalTouchChecked} geprüft, ${totalTouchViolations} Verstöße; Bilder: ${summary.imagesLoaded}/${EXPECTED_TOTAL_SHOTS} geladen`);
console.log(`[gallery-check] Reduced Motion max ${motionMax} ms; Links ${linksCheckedCount} geprüft, ${brokenLinks.length} defekt, ${externalLinks.length} extern`);
console.log(`[gallery-check] Screenshots: ${screenshots.map((s) => `${s.file} ${s.width}x${s.height}`).join('; ')}`);
if (!allPassed) {
  for (const issue of allIssues.slice(0, 20)) console.log(`[gallery-check] ISSUE [${issue.check}] ${String(issue.detail).slice(0, 400)}`);
}
process.exitCode = allPassed ? 0 : 1;
