#!/usr/bin/env node
// Independent QA / render validator for Item #114 (omp-web full design reset).
// Writes ONLY raw results into /tmp/omp-web-reset/qa-scratch and (optionally) --out.
// Usage:
//   node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --concept <slug> [--out <json>]
//   node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --gallery [--out <json>]
//   node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --all
//   node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --list
// No dependencies beyond repo node_modules (playwright-core, sharp). All network requests
// outside 127.0.0.1/<server-port> and data:/blob:/about: are blocked and reported.

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import { analyzePng } from './png-stats.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../../..');
const resetRoot = process.env.QA_RESET_ROOT ? path.resolve(process.env.QA_RESET_ROOT) : path.resolve(here, '../..');
const conceptsRoot = path.join(resetRoot, 'concepts');
const scratchDir = '/tmp/omp-web-reset/qa-scratch';
fs.mkdirSync(scratchDir, { recursive: true });

const SLUGS = ['atelier', 'kommandobruecke', 'studio-noir', 'broadsheet', 'mosaik', 'kairos'];
const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900, kind: 'desktop' },
  { name: '1024x768', width: 1024, height: 768, kind: 'tablet' },
  { name: '390x844', width: 390, height: 844, kind: 'mobile' },
];
const SCREENS = ['chat', 'nav', 'calendar', 'settings'];
const THEMES = ['dark', 'light'];
const PNG_MIN_BYTES = 20000; // "> 20 KB" (decimal KB; documented in report)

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
  const require = createRequire(path.join(repoRoot, 'package.json'));
  return require('playwright-core');
}

// ---------- local static server ----------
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

// ---------- in-page measurement (serialized into the browser) ----------
function collectPageData(opts) {
  const docEl = document.documentElement;
  const result = {
    title: document.title,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    scrollWidth: docEl.scrollWidth,
    scrollHeight: docEl.scrollHeight,
    bodyScrollWidth: document.body ? document.body.scrollWidth : 0,
    bodyScrollHeight: document.body ? document.body.scrollHeight : 0,
    overflowX: docEl.scrollWidth > window.innerWidth + 1,
  };

  // --- color helpers (canvas normalizes any CSS Color 4 syntax to sRGB) ---
  const canvas = document.createElement('canvas');
  canvas.width = 2; canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const colorCache = new Map();
  function parseColor(str) {
    if (str === null || str === undefined) return { r: 0, g: 0, b: 0, a: 0 };
    const key = String(str).trim();
    if (colorCache.has(key)) return colorCache.get(key);
    let out;
    if (!key || key === 'transparent' || key === 'none') {
      out = { r: 0, g: 0, b: 0, a: 0 };
    } else {
      const m = /^rgba?\(\s*([0-9.]+)(?:\s*,\s*|\s+)([0-9.]+)(?:\s*,\s*|\s+)([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/.exec(key);
      if (m) {
        let a = 1;
        if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        out = { r: +m[1], g: +m[2], b: +m[3], a };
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
          if (a < 0.006) out = { r: 0, g: 0, b: 0, a: 0 };
          else out = {
            r: Math.max(0, Math.min(255, cb[0] / a)),
            g: Math.max(0, Math.min(255, cb[1] / a)),
            b: Math.max(0, Math.min(255, cb[2] / a)),
            a: Math.round(a * 1000) / 1000,
          };
        } catch (e) {
          out = { r: 0, g: 0, b: 0, a: 0 };
        }
      }
    }
    colorCache.set(key, out);
    return out;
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
  function isVisible(el) {
    if (!el || el.nodeType !== 1 || isExcluded(el)) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    // walk ancestors for effective display/visibility/opacity (closed drawers use ancestor opacity:0)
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
  // visible sub-rect of an element after clamping against overflow-clipping ancestors (scroll/hidden/clip);
  // positions are viewport-relative like getBoundingClientRect().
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
  // true if the element or any ancestor is inert / aria-hidden="true" (background disabled under an open modal/drawer)
  function behindInertOrHidden(el) {
    for (let q = el; q && q.nodeType === 1; q = q.parentElement) {
      if (q.hasAttribute('inert')) return true;
      if (q.getAttribute('aria-hidden') === 'true') return true;
    }
    return false;
  }
  // an open overlay / drawer / scrim (fixed or absolute, modal-ish semantics or large high-z layer)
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
    return { el, cover, modalish };
  }

  // --- interactive / touch target check ---
  const INTERACTIVE_SEL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], [onclick], [tabindex]:not([tabindex="-1"])';
  result.touch = { checked: 0, excludedInlineCount: 0, excludedInline: [], violations: [] };
  const touchMin = 43.5; // tolerance for subpixel 44px
  if (opts.checkTouch) {
    const seen = new Set();
    const checkTouchEl = (el) => {
      if (seen.has(el)) return;
      const original = el;
      // checkbox/radio: any clickable associated target counts (input itself, wrapping <label>, label[for]);
      // prefer a candidate that meets 44px, otherwise report the largest associated target.
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        const cands = [el];
        const cl = el.closest('label');
        if (cl) cands.push(cl);
        if (el.id) { const fl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (fl) cands.push(fl); }
        let best = null;
        for (const c of cands) {
          if (!isVisible(c) || getComputedStyle(c).pointerEvents === 'none') continue;
          const rr = c.getBoundingClientRect();
          if (rr.right <= 0 || rr.left >= window.innerWidth || rr.bottom <= 0 || rr.top >= window.innerHeight) continue;
          const ok = rr.width >= touchMin && rr.height >= touchMin;
          const area = rr.width * rr.height;
          if (!best || (ok && !best.ok) || (ok === best.ok && area > best.area)) best = { el: c, r: rr, ok, area };
        }
        if (best) {
          seen.add(original);
          seen.add(best.el);
          if (best.ok) return; // a 44px associated tap target exists
          el = best.el;
        }
      }
      seen.add(el);
      if (!isVisible(el)) return;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      const cs = getComputedStyle(el);
      if (cs.pointerEvents === 'none') return;
      const r = el.getBoundingClientRect();
      if (r.right <= 0 || r.left >= window.innerWidth) return;
      // inline textual links in running text are excluded
      if (el.tagName === 'A' && cs.display.startsWith('inline')) {
        const pad = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].map((k) => parseFloat(cs[k]) || 0).reduce((a, b) => a + b, 0);
        const bg = parseColor(cs.backgroundColor);
        const bw = ['borderTopWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderRightWidth'].map((k) => parseFloat(cs[k]) || 0).reduce((a, b) => a + b, 0);
        const parentText = ((el.parentElement && el.parentElement.innerText) || '').trim().length;
        const ownText = (el.innerText || '').trim().length;
        if (pad <= 2 && bg.a < 0.05 && bw <= 1 && parentText > ownText + 10) {
          result.touch.excludedInlineCount++;
          if (result.touch.excludedInline.length < 8) {
            result.touch.excludedInline.push({ selector: selectorFor(el), w: +r.width.toFixed(1), h: +r.height.toFixed(1), text: (el.innerText || '').trim().slice(0, 40) });
          }
          return;
        }
      }
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio') && (r.width < 4 || r.height < 4)) return;
      result.touch.checked++;
      if (r.width < touchMin || r.height < touchMin) {
        if (result.touch.violations.length < 200) {
          result.touch.violations.push({
            selector: selectorFor(el),
            w: +r.width.toFixed(1),
            h: +r.height.toFixed(1),
            text: String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.value || '').trim().slice(0, 40),
          });
        }
      }
    };
    for (const el of document.querySelectorAll(INTERACTIVE_SEL)) checkTouchEl(el);
    // labels that visually represent a hidden/small checkbox/radio are click targets too
    for (const lab of document.querySelectorAll('label[for], label')) {
      const inp = lab.htmlFor ? document.getElementById(lab.htmlFor) : lab.querySelector('input[type="checkbox"], input[type="radio"]');
      if (!inp) continue;
      if (seen.has(inp) && seen.has(lab)) continue;
      const ir = inp.getBoundingClientRect();
      if (ir.width < 4 || ir.height < 4) checkTouchEl(lab);
    }
  }

  // --- contrast check ---
  const contrastOut = {
    nodesChecked: 0,
    disabledSkipped: 0,
    violations: [],
    violationCount: 0,
    uncertainCount: 0,
    uncertainSamples: [],
    pairs: [],
    placeholderChecked: 0,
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
    if (/url\(/i.test(bgImage)) return null; // real image: cannot compute
    if (!/gradient\(/i.test(bgImage)) return null;
    const re = /rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|lab\([^)]*\)|lch\([^)]*\)|color\([^)]*\)|hsla?\([^)]*\)|#[0-9a-fA-F]{3,8}/g;
    const matches = bgImage.match(re) || [];
    if (!matches.length) return null;
    const cols = [];
    for (const m of matches) {
      if (/^transparent$/i.test(m)) continue;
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
          if (c.a >= 0.999) { stops = null; bgImageUncertain = false; backdrop = false; } // opaque descendant bg covers ancestor image/backdrop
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
    if (effAlpha < 0.02) return; // effectively invisible, not text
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
      if (contrastOut.uncertainSamples.length < 6 && ratio < threshold) {
        contrastOut.uncertainSamples.push({ selector: selectorFor(el) + (selectorSuffix || ''), fg: worstHexFg, bg: worstHexBg, ratio: +ratio.toFixed(2), reason: eff.bgImageUncertain ? 'background-image url()' : 'backdrop-filter', text: text.slice(0, 40) });
      }
      return;
    }
    recordPair(worstHexFg, worstHexBg, ratio, large, threshold);
    let fails = ratio + 0.005 < threshold;
    if (gradient && fails) {
      if (bestRatio + 0.005 < threshold) {
        fails = true; // fails against every gradient stop
      } else {
        // passes over part of the gradient -> cannot decide automatically
        contrastOut.uncertainCount++;
        if (contrastOut.uncertainSamples.length < 6) {
          contrastOut.uncertainSamples.push({ selector: selectorFor(el) + (selectorSuffix || ''), fg: worstHexFg, bg: worstHexBg, ratio: +ratio.toFixed(2), ratioBest: +bestRatio.toFixed(2), reason: 'gradient (teilweise < Soll)', text: text.slice(0, 40) });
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
      if (!v.selector) v.selector = selectorFor(el) + (selectorSuffix || '');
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
        if (contrastOut.uncertainSamples.length < 6) {
          contrastOut.uncertainSamples.push({ selector: selectorFor(el), fg: 'background-clip:text', bg: 'n/a', ratio: null, reason: 'background-clip:text gradient text', text: (node.nodeValue || '').trim().slice(0, 40) });
        }
        continue;
      }
      let colorStr = cs.color;
      // -webkit-text-fill-color if explicitly used (differs from color and not transparent)
      if (cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color) {
        const wc = parseColor(cs.webkitTextFillColor);
        const cc = parseColor(cs.color);
        if (wc.a > 0.02 && !(wc.r === 0 && wc.g === 0 && wc.b === 0 && cc.r !== 0 && cc.g !== 0)) colorStr = cs.webkitTextFillColor;
        else if (cc.a <= 0.02 && wc.a > 0.02) colorStr = cs.webkitTextFillColor;
      }
      evaluateNode({ el, text: (node.nodeValue || '').trim(), colorStr, fontSize, fontWeight, selectorSuffix: '' });
    }
    // placeholders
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
  result.contrast = contrastOut;

  // --- layout probe: horizontal off-viewport elements, overlapping controls, clipped text ---
  const offscreen = [];
  const controls = [];
  const clippedText = [];
  let ellipsisCount = 0;
  let clampedTextCount = 0;
  const brokenImages = [];
  const images = [];
  const overlapMap = new Map();
  const overlayEls = [];
  const overlayFindings = [];
  if (document.body) {
    // open overlays/drawers/scrims: their covered background controls are not overlaps; check whether the background is inert/aria-hidden
    for (const el of document.querySelectorAll('body *')) {
      if (!isVisible(el)) continue;
      const ov = asOverlay(el);
      if (!ov) continue;
      if (overlayEls.some((x) => x.contains(el))) continue;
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
      // intentionally off-canvas (skip links, closed drawers) are position absolute/fixed with no on-screen pixels
      const intentionalOffcanvas = (cs.position === 'absolute' || cs.position === 'fixed') && (r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth || r.top >= window.innerHeight);
      if ((isInteractive || hasDirectText || isMedia) && visibleRect.visible && (visibleRect.right > window.innerWidth + 2 || visibleRect.left < -2) && !intentionalOffcanvas) {
        if (!horizontalClip(el)) {
          if (offscreen.length < 15) {
            offscreen.push({
              selector: selectorFor(el),
              left: +r.left.toFixed(1), right: +r.right.toFixed(1),
              interactive: isInteractive,
              text: (el.innerText || '').trim().slice(0, 40),
            });
          }
        }
      }
      if (isInteractive && !el.disabled && el.getAttribute('aria-disabled') !== 'true') {
        if (!(el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio'))) {
          if (cs.pointerEvents !== 'none' && r.width >= 4 && r.height >= 4 && visibleRect.visible && visibleRect.right > 0 && visibleRect.left < window.innerWidth) {
            // controls covered by an open overlay/drawer/scrim are not counted as overlaps with controls underneath
            // (small fixed controls such as FABs are not overlays: their collisions remain real overlaps)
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
          clampedTextCount++; // intentional multi-line clamp (-webkit-line-clamp)
        } else {
          const clipX = overX && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 2;
          const clipY = overY && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 2;
          if ((clipX || clipY) && clippedText.length < 15) {
            clippedText.push({
              selector: selectorFor(el),
              cw: el.clientWidth, sw: el.scrollWidth, ch: el.clientHeight, sh: el.scrollHeight,
              clipX, clipY, text: (el.innerText || '').trim().slice(0, 40),
            });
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
          if (!overlapMap.has(key)) overlapMap.set(key, { a: a.selector, b: b.selector, overlapPct: Math.round((inter / minArea) * 100), w: +w.toFixed(1), h: +h.toFixed(1) });
        }
      }
    }
    for (const img of document.images) {
      const info = {
        src: (img.getAttribute('src') || '').slice(0, 160),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        loading: img.loading,
      };
      images.push(info);
      if (img.complete && img.naturalWidth === 0) brokenImages.push(info);
    }
  }
  result.layout = {
    offscreenCount: offscreen.length,
    offscreen,
    overlapCount: overlapMap.size,
    overlaps: [...overlapMap.values()].slice(0, 15),
    clippedCount: clippedText.length,
    clippedText,
    ellipsisCount,
    clampedCount: clampedTextCount,
    imageCount: images.length,
    brokenImages,
    pendingImages: images.filter((i) => !i.complete).length,
    overlays: overlayFindings.slice(0, 8),
  };

  // --- focus baseline snapshot + CSS rule stats ---
  if (opts.focus) {
    const baseMap = new Map();
    for (const el of document.querySelectorAll('button, input, select, textarea, a[href], [tabindex], [role="button"]')) {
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
        try {
          if (r.cssRules && r.cssRules.length && !r.style) visit(r.cssRules);
        } catch (e) {}
        if (r.selectorText && /:focus/.test(r.selectorText)) {
          focusRules++;
          if (/:focus-visible/.test(r.selectorText)) hasFocusVisibleRule = true;
          if (focusRuleSamples.length < 5) focusRuleSamples.push(r.selectorText.slice(0, 120));
        }
        const cond = r.conditionText || (r.media && r.media.mediaText) || '';
        if (/prefers-reduced-motion/.test(cond)) reducedMotionRules++;
      }
    };
    for (const ss of document.styleSheets) {
      try { visit(ss.cssRules); } catch (e) {}
    }
    result.focusCss = { focusRules, hasFocusVisibleRule, reducedMotionRules, focusRuleSamples };
  }

  // --- style sample for divergence analysis ---
  if (opts.styleSample) {
    const varNames = new Set();
    const visitVars = (rules) => {
      for (const r of rules) {
        try {
          if (r.style) {
            for (let i = 0; i < r.style.length; i++) {
              const p = r.style[i];
              if (p.startsWith('--') && /color|bg|background|fg|text|surface|accent|primary|ink|paper|radius|font|border/i.test(p)) varNames.add(p);
            }
          }
          if (r.cssRules && r.cssRules.length) visitVars(r.cssRules);
        } catch (e) {}
      }
    };
    for (const ss of document.styleSheets) {
      try { visitVars(ss.cssRules); } catch (e) {}
    }
    const rootCs = getComputedStyle(document.documentElement);
    const vars = {};
    for (const name of [...varNames].slice(0, 140)) {
      const val = rootCs.getPropertyValue(name).trim();
      if (val && !val.includes('var(')) vars[name] = val.slice(0, 90);
    }
    const sampleEl = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el);
      return {
        fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight,
        color: cs.color, backgroundColor: cs.backgroundColor, borderRadius: cs.borderRadius,
        letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, textTransform: cs.textTransform,
      };
    };
    const fonts = {
      body: sampleEl('body'), h1: sampleEl('h1'), h2: sampleEl('h2'), h3: sampleEl('h3'),
      button: sampleEl('button'), input: sampleEl('input, textarea, select'),
      code: sampleEl('code, pre, kbd'), nav: sampleEl('nav, aside, header'),
    };
    const radiusMap = new Map();
    const bgMap = new Map();
    const textMap = new Map();
    const accentMap = new Map();
    const borderMap = new Map();
    const bump = (map, hex) => map.set(hex, (map.get(hex) || 0) + 1);
    let elements = 0, shadows = 0, bordered = 0;
    for (const el of document.querySelectorAll('body *')) {
      if (isExcluded(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (cs.opacity === '0') continue;
      elements++;
      if (cs.boxShadow && cs.boxShadow !== 'none') shadows++;
      const area = r.width * r.height;
      const bg = parseColor(cs.backgroundColor);
      if (bg.a > 0.1 && area >= 1500) {
        const h = hexOf(bg);
        bump(bgMap, h);
        const mx = Math.max(bg.r, bg.g, bg.b), mn = Math.min(bg.r, bg.g, bg.b);
        if (mx > 0 && (mx - mn) / mx > 0.22) bump(accentMap, h);
      }
      if (area >= 400) {
        const rad = parseFloat(cs.borderTopLeftRadius);
        if (!Number.isNaN(rad) && (el.matches('button, input, select, textarea, a, [class*="card"], [class*="panel"], [class*="dialog"], [class*="chip"], [class*="badge"], [class*="btn"], [class*="input"], [class*="surface"], [role="button"]') || rad > 0)) {
          const key = String(Math.round(rad * 10) / 10);
          radiusMap.set(key, (radiusMap.get(key) || 0) + 1);
        }
      }
      if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') {
        const bc = parseColor(cs.borderTopColor);
        if (bc.a > 0.1) { bordered++; if (area >= 1000) bump(borderMap, hexOf(bc)); }
      }
      const hasDirect = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (hasDirect) {
        const tc = parseColor(cs.color);
        if (tc.a > 0.2) {
          const h = hexOf(tc);
          bump(textMap, h);
          const mx = Math.max(tc.r, tc.g, tc.b), mn = Math.min(tc.r, tc.g, tc.b);
          if (mx > 0 && (mx - mn) / mx > 0.3) bump(accentMap, h);
        }
      }
    }
    for (const rootEl of [document.documentElement, document.body]) {
      if (!rootEl) continue;
      const bg = parseColor(getComputedStyle(rootEl).backgroundColor);
      if (bg.a > 0.1) bump(bgMap, hexOf(bg));
    }
    const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([hex, count]) => ({ hex, count }));
    const landmarks = {};
    for (const sel of ['header', 'nav', 'aside', 'main', 'footer', '[role="navigation"]', '[role="banner"]', '[role="complementary"]']) {
      const el = document.querySelector(sel);
      if (el) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const bgc = parseColor(cs.backgroundColor);
        landmarks[sel] = {
          x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
          position: cs.position, bg: bgc.a > 0.05 ? hexOf(bgc) : null,
        };
      }
    }
    const bodyCs = getComputedStyle(document.body);
    const htmlCs = getComputedStyle(document.documentElement);
    result.styleSample = {
      vars,
      fonts,
      htmlBg: hexOf(parseColor(htmlCs.backgroundColor)),
      htmlBgAlpha: parseColor(htmlCs.backgroundColor).a,
      bodyBg: hexOf(parseColor(bodyCs.backgroundColor)),
      bodyBgAlpha: parseColor(bodyCs.backgroundColor).a,
      bgColors: top(bgMap, 8),
      textColors: top(textMap, 8),
      accentColors: top(accentMap, 6),
      borderColors: top(borderMap, 5),
      radii: top(radiusMap, 8),
      shadowsCount: shadows,
      borderedCount: bordered,
      elements,
      landmarks,
      counts: {
        elements: document.querySelectorAll('*').length,
        buttons: document.querySelectorAll('button, [role="button"]').length,
        links: document.querySelectorAll('a[href]').length,
        inputs: document.querySelectorAll('input, textarea, select').length,
        headings: document.querySelectorAll('h1,h2,h3,h4').length,
        svgs: document.querySelectorAll('svg').length,
        imgs: document.querySelectorAll('img').length,
        tables: document.querySelectorAll('table').length,
        lists: document.querySelectorAll('ul,ol').length,
        textLength: document.body ? document.body.innerText.length : 0,
      },
    };
  }

  if (opts.gallery) {
    result.links = [...document.querySelectorAll('a[href]')].map((a) => ({
      href: a.getAttribute('href'),
      text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 50),
    }));
    result.images = [...document.images].map((img) => ({
      src: img.getAttribute('src'), complete: img.complete,
      naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
    }));
    const bgImages = [];
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && /url\(/.test(cs.backgroundImage)) {
        const m = /url\(["']?([^"')]+)["']?\)/.exec(cs.backgroundImage);
        if (m && !bgImages.includes(m[1]) && bgImages.length < 60) bgImages.push(m[1]);
      }
    }
    result.bgImages = bgImages;
    const ids = new Set([...document.querySelectorAll('[id]')].map((e) => e.id));
    result.ids = [...ids].slice(0, 2000);
    result.galleryCounts = {
      buttons: document.querySelectorAll('button, [role="button"]').length,
      headings: document.querySelectorAll('h1,h2,h3').length,
      imgCount: document.images.length,
      dialogs: document.querySelectorAll('dialog, [role="dialog"], .modal, [class*="dialog"]').length,
      textLength: document.body ? document.body.innerText.length : 0,
    };
  }

  return result;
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

function colorAlphaNode(str) {
  // parse rgb/rgba alpha from computed color in Node
  const m = /^rgba?\(\s*[\d.]+\s*[,\s]\s*[\d.]+\s*[,\s]\s*[\d.]+(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(String(str || '').trim());
  if (!m) return str === 'transparent' ? 0 : 1;
  if (m[1] === undefined) return 1;
  return m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
}

async function testFocus(page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  const stops = [];
  let chosen = null;
  const seen = new Set();
  for (let i = 0; i < 35; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      const cs = getComputedStyle(el);
      const cur = {
        outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset,
        boxShadow: cs.boxShadow, borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, color: cs.color,
        textDecorationLine: cs.textDecorationLine, transform: cs.transform, filter: cs.filter,
      };
      const base = (window.__qaFocusBase && window.__qaFocusBase.get(el)) || null;
      let selector = '';
      try { selector = window.__qaSel ? window.__qaSel(el) : el.tagName.toLowerCase(); } catch (e) { selector = el.tagName.toLowerCase(); }
      return {
        tag: el.tagName.toLowerCase(),
        selector,
        text: String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.value || '').trim().slice(0, 36),
        isButton: el.matches('button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]'),
        isField: el.matches('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea, [contenteditable="true"]'),
        focusVisible: el.matches(':focus-visible'),
        cur, base,
      };
    });
    if (!info) break;
    if (seen.has(info.selector)) break;
    seen.add(info.selector);
    stops.push({
      selector: info.selector, tag: info.tag, text: info.text,
      isButtonOrField: info.isButton || info.isField, focusVisible: info.focusVisible,
    });
    if ((info.isButton || info.isField) && !chosen) {
      chosen = { ...info, tabStop: i + 1 };
      break;
    }
  }
  if (!chosen && stops.length) {
    // fallback: first focusable stop (for diagnostic, still counts as no button/input)
    chosen = null;
  }
  let visible = false;
  let detail = '';
  if (chosen) {
    const c = chosen.cur, b = chosen.base || {};
    const ow = parseFloat(c.outlineWidth) || 0;
    const oa = colorAlphaNode(c.outlineColor);
    const outlineNow = c.outlineStyle !== 'none' && ow >= 1 && oa > 0.05;
    const outlineChanged = !b.outlineStyle || b.outlineStyle !== c.outlineStyle || b.outlineWidth !== c.outlineWidth || b.outlineColor !== c.outlineColor || b.outlineOffset !== c.outlineOffset;
    const outlineVisible = outlineNow && (outlineChanged || !b.outlineStyle || b.outlineStyle === 'none');
    const shadowChanged = c.boxShadow !== b.boxShadow && c.boxShadow !== 'none';
    const otherChanged = ['borderColor', 'backgroundColor', 'color', 'textDecorationLine', 'transform', 'filter'].filter((k) => b[k] !== undefined && b[k] !== c[k]);
    visible = !!(outlineVisible || shadowChanged || otherChanged.length);
    const parts = [];
    parts.push(`outline: ${b.outlineStyle || '?'} ${b.outlineWidth || '?'} → ${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor} (offset ${c.outlineOffset})`);
    if (shadowChanged) parts.push(`box-shadow: ${String(b.boxShadow).slice(0, 40)} → ${String(c.boxShadow).slice(0, 80)}`);
    if (otherChanged.length) parts.push(`changed: ${otherChanged.join(',')}`);
    parts.push(`:focus-visible=${chosen.focusVisible}`);
    detail = parts.join('; ');
  } else {
    detail = stops.length ? 'kein Button/Input per Tab erreichbar (nur Links/andere)' : 'kein Tab-Fokus-Ziel gefunden';
  }
  return {
    tested: true,
    tabStops: stops,
    chosen: chosen ? {
      selector: chosen.selector, tag: chosen.tag, text: chosen.text,
      isButton: chosen.isButton, isField: chosen.isField, focusVisible: chosen.focusVisible, tabStop: chosen.tabStop,
    } : null,
    visible,
    detail,
    pass: !!chosen && visible,
  };
}

// ---------- manifest / png helpers ----------
function readJsonSafe(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    return { exists: true, bytes: Buffer.byteLength(raw), valid: true, json: JSON.parse(raw), raw };
  } catch (e) {
    if (e.code === 'ENOENT') return { exists: false, bytes: 0, valid: false, error: 'missing' };
    let exists = true, bytes = 0;
    try { bytes = fs.statSync(file).size; } catch {}
    return { exists, bytes, valid: false, error: e.message.slice(0, 160) };
  }
}

function collectManifestPngMeta(json) {
  const map = new Map();
  const seen = new Set();
  const visit = (obj) => {
    if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
    seen.add(obj);
    if (Array.isArray(obj)) { for (const it of obj) visit(it); return; }
    let pngVal = null;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string' && /\.png$/i.test(v)) {
        pngVal = pngVal || v;
      }
    }
    if (pngVal) {
      const base = path.basename(pngVal);
      const meta = { file: pngVal };
      const scanFields = (o, depth = 0) => {
        if (!o || typeof o !== 'object' || depth > 3) return;
        for (const [k, v] of Object.entries(o)) {
          if (typeof v === 'string') {
            if (/theme|mode/i.test(k) && /^(dark|light)$/i.test(v)) meta.theme = v.toLowerCase();
            if (/screen|view|ansicht|state|section/i.test(k) && typeof v === 'string') meta.screen = v.toLowerCase();
            if (/viewport|device|breakpoint|kind/i.test(k)) meta.viewport = v.toLowerCase();
            if (/theme|mode/i.test(k) && /(dark|light)/i.test(v)) meta.theme = /dark/i.test(v) ? 'dark' : 'light';
          } else if (typeof v === 'number') {
            if (/width/i.test(k)) meta.width = v;
            if (/height/i.test(k)) meta.height = v;
          } else if (v && typeof v === 'object') scanFields(v, depth + 1);
        }
      };
      scanFields(obj);
      if (meta.width && meta.height) meta.viewport = `${meta.width}x${meta.height}`;
      // also capture plain-string context in same object arrays (e.g. tags: ["chat","dark"])
      for (const v of Object.values(obj)) {
        if (Array.isArray(v)) {
          const strs = v.filter((x) => typeof x === 'string').map((x) => x.toLowerCase());
          for (const s of strs) {
            if (/^(dark|light)$/.test(s) && !meta.theme) meta.theme = s;
            if (['chat', 'nav', 'calendar', 'settings', 'login'].includes(s) && !meta.screen) meta.screen = s;
          }
        }
      }
      map.set(base, meta);
    }
    for (const v of Object.values(obj)) if (v && typeof v === 'object') visit(v);
  };
  visit(json);
  return map;
}

function classifyScreen(text) {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  if (/chat|session|workspace/.test(t)) return 'chat';
  if (/calendar|kalender|schedule|termine/.test(t) || /(^|[^a-z])cal([^a-z]|$)/.test(t)) return 'calendar';
  if (/setting|einstellung|preference|login|anmeld/.test(t)) return 'settings';
  if (/nav|explor|sidebar|navigation|seitenleiste/.test(t)) return 'nav';
  return null;
}
function classifyTheme(text) {
  const t = String(text || '').toLowerCase();
  const hasDark = /dark|dunkel/.test(t);
  const hasLight = /light|hell/.test(t);
  if (hasDark && !hasLight) return 'dark';
  if (hasLight && !hasDark) return 'light';
  return null;
}

async function validatePngs(conceptDir, manifestJson) {
  const pngDir = path.join(conceptDir, 'png');
  const list = [];
  const extraPngs = [];
  const walkPngs = (dir, out) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walkPngs(p, out);
      else if (/\.png$/i.test(e.name)) out.push(p);
    }
  };
  if (fs.existsSync(pngDir)) walkPngs(pngDir, list);
  list.sort();
  // PNGs elsewhere in concept dir (informational, not counted for the required png/ set)
  if (fs.existsSync(conceptDir)) {
    for (const e of fs.readdirSync(conceptDir, { withFileTypes: true })) {
      if (e.isFile() && /\.png$/i.test(e.name)) extraPngs.push(path.join(conceptDir, e.name));
    }
  }
  const manifestMeta = manifestJson ? collectManifestPngMeta(manifestJson) : new Map();
  const items = [];
  for (const file of list) {
    const st = await analyzePng(file);
    const base = path.basename(file);
    delete st.path;
    const fname = base.replace(/\.png$/i, '');
    const m = manifestMeta.get(base) || {};
    let screen = classifyScreen(m.screen) || classifyScreen(fname);
    let theme = (m.theme === 'dark' || m.theme === 'light') ? m.theme : classifyTheme(fname);
    const dims = st.width && st.height ? `${st.width}x${st.height}` : '?';
    let viewportKind = 'other';
    if (st.width === 1440 && st.height === 900) viewportKind = 'desktop';
    else if (st.width === 390 && st.height === 844) viewportKind = 'mobile';
    const dimsOk = viewportKind === 'desktop' || viewportKind === 'mobile';
    const bytesOk = typeof st.bytes === 'number' && st.bytes > PNG_MIN_BYTES;
    const blankOk = st.blank === false && !st.error;
    const item = {
      file: `png/${base}`,
      width: st.width, height: st.height, dims: viewportKind === 'other' ? dims : `${st.width}x${st.height}`,
      viewportKind, dimsOk,
      bytes: st.bytes, bytesOk,
      bitDepth: st.bitDepth, colorType: st.colorType,
      meanLum: st.meanLum, stddevLum: st.stddevLum, uniqueQuantColors: st.uniqueQuantColors,
      dominantShare: st.dominantShare, whiteShare: st.whiteShare, blackShare: st.blackShare,
      edgeRate: st.edgeRate, blank: st.blank === true, blankReason: st.blankReason || null,
      blankOk, error: st.error || null,
      inferred: { screen, theme, source: m.file ? 'manifest+filename' : 'filename' },
      manifestFile: m.file || null,
    };
    if (screen === 'settings' && /login|anmeld/.test(`${m.screen || ''} ${fname}`.toLowerCase())) item.inferred.login = true;
    // theme/luminance consistency hint
    if (item.meanLum !== undefined && theme) {
      if (theme === 'dark' && item.meanLum > 170) item.themeWarning = `dark-Datei sehr hell (meanLum ${item.meanLum})`;
      if (theme === 'light' && item.meanLum < 70) item.themeWarning = `light-Datei sehr dunkel (meanLum ${item.meanLum})`;
    }
    items.push(item);
  }
  const find = (kind, screen, theme) => items.find((i) => i.viewportKind === kind && i.inferred.screen === screen && i.inferred.theme === theme);
  const reqDesktop = [];
  const missingDesktop = [];
  for (const screen of ['chat', 'nav', 'calendar', 'settings']) {
    for (const theme of ['dark', 'light']) {
      const it = find('desktop', screen, theme);
      reqDesktop.push({ screen, theme, file: it ? it.file : null });
      if (!it) missingDesktop.push(`${screen}/${theme}`);
    }
  }
  const mobileChat = THEMES.map((theme) => ({ theme, file: (find('mobile', 'chat', theme) || {}).file || null }));
  const otherScreens = SCREENS.filter((s) => s !== 'chat').map((screen) => ({
    screen,
    dark: (find('mobile', screen, 'dark') || {}).file || null,
    light: (find('mobile', screen, 'light') || {}).file || null,
  }));
  const completeOther = otherScreens.find((o) => o.dark && o.light);
  const missingMobile = [];
  for (const t of mobileChat) if (!t.file) missingMobile.push(`chat/${t.theme}`);
  if (!completeOther) {
    for (const t of THEMES) if (!mobileChat.find((m) => m.theme === t).file) missingMobile.push(`chat/${t}`);
    missingMobile.push('zweite-Ansicht/dark+light');
  }
  const dimBad = items.filter((i) => !i.dimsOk).map((i) => ({ file: i.file, dims: `${i.width}x${i.height}` }));
  const bytesBad = items.filter((i) => !i.bytesOk).map((i) => ({ file: i.file, bytes: i.bytes }));
  const blankBad = items.filter((i) => i.blank || i.error).map((i) => ({ file: i.file, reason: i.error || i.blankReason }));
  const unclassified = items.filter((i) => !i.inferred.screen || !i.inferred.theme).map((i) => ({ file: i.file, screen: i.inferred.screen, theme: i.inferred.theme }));
  const countOk = items.length >= 12;
  const pass = countOk && missingDesktop.length === 0 && !!(mobileChat[0].file && mobileChat[1].file && completeOther) && dimBad.length === 0 && bytesBad.length === 0 && blankBad.length === 0;
  return {
    pngDirExists: fs.existsSync(pngDir),
    count: items.length,
    minBytes: PNG_MIN_BYTES,
    items,
    extraPngs: extraPngs.map((p) => path.basename(p)),
    coverage: {
      desktopComplete: missingDesktop.length === 0,
      mobileComplete: !!completeOther && mobileChat.every((m) => m.file),
      mobileChat,
      mobileOtherComplete: completeOther ? { screen: completeOther.screen, dark: completeOther.dark, light: completeOther.light } : null,
      mobileOtherScreens: otherScreens,
      missingDesktop,
      missingMobile,
      requiredDesktop: reqDesktop,
    },
    dimBad, bytesBad, blankBad, unclassified,
    countOk,
    pass,
  };
}

function snapshotDir(dir, runtimeOnly = false) {
  const entries = [];
  const walk = (d) => {
    let items;
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of items) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const ok = runtimeOnly
          ? /\.(html|css|js|mjs?|png|jpe?g|webp|svg|woff2?|ttf|otf|json)$/i.test(e.name) && !/(^|\/)(checks\.json|shoot-result\.json|render\.mjs|shoot\.mjs|server\.mjs|verify\.mjs|capture\.mjs|_measure.*\.mjs|render\.mjs)$/i.test(`${path.relative(dir, p)}`)
          : /\.(md|html|json|png|css|js|svg|woff2?)$/i.test(e.name);
        if (!ok) continue;
        try { const st = fs.statSync(p); entries.push(`${path.relative(dir, p)}:${st.size}:${Math.round(st.mtimeMs)}`); } catch {}
      }
    }
  };
  walk(dir);
  entries.sort();
  return crypto.createHash('sha1').update(entries.join('\n')).digest('hex');
}
function runtimeSnapshotDir(dir) { return snapshotDir(dir, true); }

// ---------- concept validation ----------
async function validateConcept(slug, opts = {}) {
  const conceptDir = path.join(conceptsRoot, slug);
  const t0 = Date.now();
  const out = {
    slug,
    dir: conceptDir,
    exists: fs.existsSync(conceptDir),
    validatedAt: new Date().toISOString(),
    durationMs: 0,
    snapshotHash: null,
    files: {},
    pngs: null,
    runtime: { loads: [], summary: {} },
    styleSample: {},
    checksCrossCheck: {},
    criteria: {},
    warnings: [],
  };
  const conceptMd = path.join(conceptDir, 'CONCEPT.md');
  const indexHtml = path.join(conceptDir, 'index.html');
  const manifestFile = path.join(conceptDir, 'manifest.json');
  const checksFile = path.join(conceptDir, 'checks.json');
  const stat = (f) => { try { const s = fs.statSync(f); return { exists: true, bytes: s.size, mtime: s.mtime.toISOString() }; } catch { return { exists: false, bytes: 0 }; } };
  let conceptText = '';
  try { conceptText = fs.readFileSync(conceptMd, 'utf8'); } catch {}
  const manifest = readJsonSafe(manifestFile);
  const checks = readJsonSafe(checksFile);
  out.files = {
    conceptMd: { ...stat(conceptMd), headings: conceptText.split('\n').filter((l) => /^#{1,3}\s/.test(l)).slice(0, 12).map((l) => l.trim().slice(0, 100)) },
    indexHtml: stat(indexHtml),
    manifest: { exists: manifest.exists, bytes: manifest.bytes, valid: manifest.valid, error: manifest.error || null },
    checks: { exists: checks.exists, bytes: checks.bytes, valid: checks.valid, error: checks.error || null },
  };
  out.filesComplete = out.files.conceptMd.exists && out.files.indexHtml.exists && out.files.manifest.exists && out.files.checks.exists && out.files.manifest.valid && out.files.checks.valid;

  // PNG validation
  out.pngs = await validatePngs(conceptDir, manifest.valid ? manifest.json : null);

  // Parse CONCEPT.md summary for divergence/report
  out.conceptSummary = summarizeConceptMd(conceptText, conceptDir);

  // checks.json / manifest cross-info
  out.checksCrossCheck = {
    checksClaims: checks.valid ? summarizeChecks(checks.json) : null,
    manifestPngsListed: manifest.valid ? [...collectManifestPngMeta(manifest.json).keys()] : [],
  };

  if (!indexHtml) {
    out.criteria = computeCriteria(out, null);
    out.durationMs = Date.now() - t0;
    return out;
  }

  const { chromium } = loadPlaywright();
  const executablePath = findChrome();
  const serverInfo = await startServer(resetRoot);
  const baseUrl = `http://127.0.0.1:${serverInfo.port}`;
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1',
      '--disable-background-networking', '--disable-component-update', '--disable-sync',
      '--disable-default-apps', '--disable-extensions', '--no-first-run', '--no-default-browser-check',
      '--disable-client-side-phishing-detection', '--disable-domain-reliability', '--disable-breakpad',
      '--metrics-recording-only', '--disable-features=Translate,MediaRouter,OptimizationHints,InterestFeedContentSuggestions',
    ],
  });

  const externalRequests = [];
  const failedLocalRequests = [];
  const consoleErrors = [];
  const pageErrors = [];
  const websockets = [];
  let currentTag = '';
  const isLocalUrl = (u) => u.startsWith(`${baseUrl}/`) || u === baseUrl || u.startsWith(`http://localhost:${serverInfo.port}/`);
  const isInlineScheme = (u) => /^(data|blob|about):/.test(u);

  const contexts = [];
  try {
    for (const vp of VIEWPORTS) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1,
          locale: 'de-DE',
          colorScheme: theme,
          reducedMotion: 'no-preference',
        });
        contexts.push(context);
        await context.route('**/*', async (route) => {
          const req = route.request();
          const u = req.url();
          if (isLocalUrl(u) || isInlineScheme(u)) {
            try { await route.continue(); } catch (e) { /* page/context may be closed */ }
          } else {
            externalRequests.push({ tag: currentTag, url: u.slice(0, 200), resourceType: req.resourceType() });
            try { await route.abort('blockedbyclient'); } catch (e) {}
          }
        });
        for (const screen of SCREENS) {
          const tag = `${vp.name}/${theme}/${screen}`;
          currentTag = tag;
          const page = await context.newPage();
          const loadExtStart = externalRequests.length;
          page.on('requestfailed', (req) => {
            const u = req.url();
            if (isLocalUrl(u) && !/\/favicon\.ico$/.test(u)) failedLocalRequests.push({ tag, url: u.replace(baseUrl, ''), resourceType: req.resourceType(), error: req.failure() ? req.failure().errorText : 'failed' });
          });
          page.on('response', (res) => {
            const u = res.url();
            if (isLocalUrl(u) && res.status() >= 400 && !/\/favicon\.ico$/.test(u)) failedLocalRequests.push({ tag, url: u.replace(baseUrl, ''), status: res.status(), resourceType: res.request().resourceType() });
          });
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              const loc = msg.location();
              consoleErrors.push({ tag, text: msg.text().slice(0, 260), location: loc && loc.url ? loc.url.replace(baseUrl, '').slice(0, 120) : '' });
            }
          });
          page.on('pageerror', (err) => pageErrors.push({ tag, message: String(err && err.message ? err.message : err).slice(0, 260) }));
          page.on('websocket', (ws) => websockets.push({ tag, url: ws.url().slice(0, 200) }));
          const url = `${baseUrl}/concepts/${slug}/index.html?screen=${screen}&theme=${theme}`;
          const load = { tag, viewport: vp.name, width: vp.width, height: vp.height, kind: vp.kind, theme, screen, url: `/concepts/${slug}/index.html?screen=${screen}&theme=${theme}` };
          const isFocusLoad = opts.focus !== false && (vp.name === '1440x900' || (vp.name === '390x844' && screen === 'chat'));
          const isMotionLoad = opts.motion !== false && (vp.name === '1440x900' || (vp.name === '390x844' && screen === 'chat'));
          const isStyleSample = vp.name === '1440x900' && screen === 'chat';
          try {
            await page.goto(url, { waitUntil: 'load', timeout: 20000 });
            await page.evaluate(async () => {
              const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
              try { await Promise.race([document.fonts.ready, sleep(1500)]); } catch (e) {}
              // wait for finite entrance animations (incl. staggered delays) to settle so contrast/layout is measured on the settled UI
              try {
                await sleep(140); // give page scripts time to attach entrance classes/animations
                const deadline = performance.now() + 2400;
                for (let iter = 0; iter < 16; iter++) {
                  const running = document.getAnimations().filter((a) => {
                    if (a.playState !== 'running') return false;
                    const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
                    return t && Number.isFinite(t.endTime) && t.endTime <= 6000;
                  });
                  if (!running.length) break;
                  const remain = Math.max(40, deadline - performance.now());
                  await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), sleep(Math.min(450, remain))]);
                  if (performance.now() >= deadline) break;
                }
              } catch (e) {}
              await sleep(80);
            });
            const data = await page.evaluate(collectPageData, {
              checkTouch: vp.name === '390x844',
              focus: isFocusLoad,
              styleSample: isStyleSample,
            });
            load.data = data;
            if (isStyleSample && data.styleSample) out.styleSample[theme] = data.styleSample;
            if (isFocusLoad) {
              try { load.focus = await testFocus(page); } catch (e) { load.focus = { tested: true, pass: false, detail: 'focus test error: ' + e.message.slice(0, 160) }; }
            }
            if (isMotionLoad) {
              try {
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await page.reload({ waitUntil: 'load', timeout: 20000 });
                await page.waitForTimeout(250);
                load.motion = await page.evaluate(collectMotion);
              } catch (e) { load.motion = { error: e.message.slice(0, 160), pass: false }; }
            }
            load.externalCount = externalRequests.length - loadExtStart;
            load.ok = true;
          } catch (e) {
            load.ok = false;
            load.loadError = String(e.message || e).slice(0, 300);
          }
          await page.close().catch(() => {});
          out.runtime.loads.push(load);
        }
        await context.close().catch(() => {});
      }
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => serverInfo.server.close(r));
  }
  out.runtime.externalRequests = externalRequests;
  out.runtime.failedLocalRequests = failedLocalRequests;
  out.runtime.consoleErrors = consoleErrors;
  out.runtime.pageErrors = pageErrors;
  out.runtime.websockets = websockets;
  out.runtime.summary = summarizeRuntime(out);
  out.criteria = computeCriteria(out, out.runtime.summary);
  out.snapshotHash = snapshotDir(conceptDir);
  out.runtimeHash = runtimeSnapshotDir(conceptDir);
  out.durationMs = Date.now() - t0;
  return out;
}

function summarizeChecks(json) {
  try {
    const s = JSON.stringify(json);
    const claims = {};
    for (const k of ['external', 'overflow', 'console', 'error', 'contrast', 'touch', 'focus', 'reduced', 'pass', 'ok', 'status']) {
      const m = new RegExp(`"${k}[^"]*"\\s*:\\s*("?[^,}\\]]{1,60})`, 'i').exec(s);
      if (m) claims[k] = m[1].replace(/^"|"$/g, '').slice(0, 60);
    }
    return { topKeys: Object.keys(json || {}).slice(0, 15), claims };
  } catch (e) { return null; }
}

function summarizeConceptMd(text, conceptDir) {
  if (!text) return { exists: false };
  const lines = text.split('\n').map((l) => l.replace(/\s+$/, ''));
  const title = (lines.find((l) => /^#\s+/.test(l)) || '').replace(/^#\s+/, '').slice(0, 120);
  const firstHeading = title;
  const thesisLines = [];
  for (let i = 0; i < lines.length && thesisLines.length < 4; i++) {
    if (/^#{1,3}\s/.test(lines[i])) {
      if (/these|leitbild|paradigma|konzept|idee|philosophie|vision|thesis|konzept/i.test(lines[i])) {
        let j = i + 1;
        while (j < lines.length && thesisLines.length < 3) {
          if (/^#{1,3}\s/.test(lines[j])) break;
          const l = lines[j].trim();
          if (l && !l.startsWith('|') && !l.startsWith('```')) thesisLines.push(l.slice(0, 220));
          j++;
        }
      }
    }
  }
  if (!thesisLines.length) {
    for (const l of lines) {
      const t = l.trim();
      if (t && !t.startsWith('#') && !t.startsWith('|') && !t.startsWith('```') && t.length > 40) { thesisLines.push(t.slice(0, 220)); if (thesisLines.length >= 2) break; }
    }
  }
  // hex colors + fonts + radii mentions
  const hexCounts = new Map();
  for (const m of text.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
    const h = m[0].toLowerCase();
    hexCounts.set(h, (hexCounts.get(h) || 0) + 1);
  }
  const hexTop = [...hexCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([hex, count]) => ({ hex, count }));
  const fonts = new Map();
  for (const m of text.matchAll(/(?:font-family|Font|Schrift|Typografie)[^\n]{0,120}/gi)) {
    const str = m[0];
    for (const fm of str.matchAll(/(?:'([^']{2,40})'|"([^"]{2,40})"|([A-Z][A-Za-z0-9-]{2,30}))/g)) {
      const name = fm[1] || fm[2] || fm[3];
      if (name && !/^(Font|Schrift|Typografie|Dark|Light|Desktop|Mobile|Konzept|These)$/i.test(name)) fonts.set(name, (fonts.get(name) || 0) + 1);
    }
  }
  const radiusMentions = [];
  for (const m of text.matchAll(/(?:[Rr]adius|Radii|Ecken|border-radius)[^\n]{0,140}/g)) radiusMentions.push(m[0].slice(0, 160));
  return {
    exists: true, bytes: Buffer.byteLength(text), title, firstHeading,
    thesis: thesisLines.join(' ').slice(0, 500),
    hexTop, fontsMentioned: [...fonts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name]) => name),
    radiusMentions: radiusMentions.slice(0, 4),
  };
}

function summarizeRuntime(out) {
  const loads = out.runtime.loads || [];
  const failedLoads = loads.filter((l) => !l.ok);
  const overflowLoads = loads.filter((l) => l.data && l.data.overflowX).map((l) => ({ tag: l.tag, scrollWidth: l.data.scrollWidth, innerWidth: l.data.innerWidth, bodyScrollWidth: l.data.bodyScrollWidth }));
  const touchLoads = loads.filter((l) => l.data && l.data.touch);
  const touchViolations = [];
  let touchChecked = 0, touchExcludedInline = 0;
  for (const l of touchLoads) {
    touchChecked = Math.max(touchChecked, l.data.touch.checked);
    touchExcludedInline = Math.max(touchExcludedInline, l.data.touch.excludedInlineCount);
    for (const v of l.data.touch.violations) touchViolations.push({ tag: l.tag, ...v });
  }
  const contrastViolations = [];
  let contrastNodes = 0, contrastUncertain = 0, contrastViolCount = 0;
  const contrastPairs = new Map();
  const uncertainSamples = [];
  for (const l of loads) {
    if (!l.data || !l.data.contrast) continue;
    contrastNodes += l.data.contrast.nodesChecked;
    contrastUncertain += l.data.contrast.uncertainCount;
    contrastViolCount += l.data.contrast.violationCount;
    for (const v of l.data.contrast.violations) contrastViolations.push({ tag: l.tag, ...v });
    for (const u of l.data.contrast.uncertainSamples) { if (uncertainSamples.length < 12) uncertainSamples.push({ tag: l.tag, ...u }); }
    for (const p of l.data.contrast.pairs) {
      const key = `${p.fg}|${p.bg}|${p.threshold}`;
      if (!contrastPairs.has(key)) contrastPairs.set(key, { ...p, loads: 0 });
      const e = contrastPairs.get(key); e.loads++;
    }
  }
  // dedupe contrast violations without tag for summary, keep tags list
  const groupedContrast = new Map();
  for (const v of contrastViolations) {
    const key = `${v.fg}|${v.bg}|${v.fontSize}|${v.fontWeight}|${v.threshold}|${v.selector}`;
    if (!groupedContrast.has(key)) groupedContrast.set(key, { fg: v.fg, bg: v.bg, ratio: v.ratio, threshold: v.threshold, large: v.large, fontSize: v.fontSize, fontWeight: v.fontWeight, selector: v.selector, text: v.text, count: 0, tags: [] });
    const g = groupedContrast.get(key);
    g.count += v.count || 1;
    if (g.tags.length < 8) g.tags.push(v.tag);
  }
  const focusLoads = loads.filter((l) => l.focus);
  const focusFails = focusLoads.filter((l) => !l.focus.pass).map((l) => ({ tag: l.tag, detail: l.focus.detail, chosen: l.focus.chosen }));
  const motionLoads = loads.filter((l) => l.motion);
  const motionSlowRunning = (m) => {
    if (typeof m.runningSlowCount === 'number') return m.runningSlowCount;
    return (m.runningAnimations || []).filter((a) => a.durationMs === null || a.durationMs === undefined || a.durationMs > 50).length;
  };
  const motionFails = motionLoads.filter((l) => {
    const m = l.motion;
    return m.error || (m.slowAnimationCount || 0) > 0 || (m.slowTransitionCount || 0) > 0 || motionSlowRunning(m) > 0;
  }).map((l) => ({ tag: l.tag, ...l.motion, runningSlowCount: motionSlowRunning(l.motion) }));
  const offscreen = [], overlaps = [], clippedText = [], brokenImages = [];
  let ellipsisTotal = 0, clampedTotal = 0, imageCount = 0;
  const overlayEntries = [];
  let overlayActiveLoads = 0, overlayCoveredTotal = 0, overlayCoveredInertTotal = 0, overlayCoveredNonInertTotal = 0, overlayIssues = 0;
  for (const l of loads) {
    if (!l.data || !l.data.layout) continue;
    ellipsisTotal += l.data.layout.ellipsisCount || 0;
    clampedTotal += l.data.layout.clampedCount || 0;
    imageCount = Math.max(imageCount, l.data.layout.imageCount || 0);
    for (const x of l.data.layout.offscreen) if (offscreen.length < 20) offscreen.push({ tag: l.tag, ...x });
    for (const x of l.data.layout.overlaps) if (overlaps.length < 20) overlaps.push({ tag: l.tag, ...x });
    for (const x of l.data.layout.clippedText) if (clippedText.length < 20) clippedText.push({ tag: l.tag, ...x });
    for (const x of l.data.layout.brokenImages) brokenImages.push({ tag: l.tag, ...x });
    if (Array.isArray(l.data.layout.overlays) && l.data.layout.overlays.length) {
      overlayActiveLoads++;
      let loadIssue = false;
      for (const o of l.data.layout.overlays) {
        overlayCoveredTotal += o.coveredControls || 0;
        overlayCoveredInertTotal += o.coveredInert || 0;
        overlayCoveredNonInertTotal += o.coveredNonInert || 0;
        const issue = (o.coveredNonInert || 0) > 0 || ((o.backgroundControls || 0) > 0 && (o.backgroundInert || 0) === 0);
        if (issue) loadIssue = true;
        if (overlayEntries.length < 30) overlayEntries.push({ tag: l.tag, ...o, issue });
      }
      if (loadIssue) overlayIssues++;
    }
  }
  const focusCss = loads.find((l) => l.data && l.data.focusCss)?.data.focusCss || null;
  return {
    loadsTotal: loads.length,
    failedLoads: failedLoads.map((l) => ({ tag: l.tag, error: l.loadError })),
    externalRequests: out.runtime.externalRequests || [],
    websockets: out.runtime.websockets || [],
    failedLocalRequests: out.runtime.failedLocalRequests || [],
    consoleErrors: out.runtime.consoleErrors || [],
    pageErrors: out.runtime.pageErrors || [],
    overflowLoads,
    touch: { checked: touchChecked, excludedInline: touchExcludedInline, violations: touchViolations.slice(0, 100), violationCount: touchViolations.reduce((s, v) => s + 1, 0) },
    contrast: {
      nodesChecked: contrastNodes,
      violationCount: contrastViolCount,
      violations: [...groupedContrast.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 60),
      uncertainCount: contrastUncertain,
      uncertainSamples: uncertainSamples.slice(0, 10),
      lowestPairs: [...contrastPairs.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 12),
    },
    focus: {
      testedLoads: focusLoads.length,
      passed: focusLoads.filter((l) => l.focus.pass).length,
      failures: focusFails.slice(0, 12),
      samples: focusLoads.slice(0, 3).map((l) => ({ tag: l.tag, chosen: l.focus.chosen, visible: l.focus.visible, detail: l.focus.detail })),
      css: focusCss,
    },
    motion: {
      testedLoads: motionLoads.length,
      passed: motionLoads.length - motionFails.length,
      failures: motionFails.slice(0, 8),
    },
    layout: {
      offscreenCount: offscreen.length,
      offscreen: offscreen.slice(0, 15),
      overlapCount: overlaps.length,
      overlaps: overlaps.slice(0, 15),
      clippedCount: clippedText.length,
      clippedText: clippedText.slice(0, 15),
      brokenImages: brokenImages.slice(0, 10),
      imageCount,
      ellipsisCount: ellipsisTotal,
      clampedCount: clampedTotal,
      overlays: {
        activeLoadCount: overlayActiveLoads,
        coveredControlsTotal: overlayCoveredTotal,
        coveredInertTotal: overlayCoveredInertTotal,
        coveredNonInertTotal: overlayCoveredNonInertTotal,
        issues: overlayIssues,
        entries: overlayEntries.slice(0, 20),
      },
    },
  };
}

function computeCriteria(out, summary) {
  const c = {};
  c.files = !!(out.files && out.filesComplete);
  const png = out.pngs || {};
  c.pngCoverage = !!(png.countOk && png.coverage && png.coverage.desktopComplete && png.coverage.mobileComplete && (png.dimBad || []).length === 0);
  c.pngBytes = !!(png.bytesBad && png.bytesBad.length === 0) && png.count >= 12;
  c.pngNonBlank = !!(png.blankBad && png.blankBad.length === 0) && png.count >= 12;
  c.png = c.pngCoverage && c.pngBytes && c.pngNonBlank;
  const tokenPairs = out.tokenPairCheck;
  // declared token pairs are reported separately; DOM measurement is authoritative for the contrast criterion
  c.tokenPairs = tokenPairs && tokenPairs.available ? tokenPairs.failCount === 0 : null;
  if (!summary) {
    c.offline = false; c.errors = false; c.overflow = false; c.touch = false; c.contrast = false; c.focus = false; c.motion = false; c.layout = false; c.overlayA11y = false;
    c.overall = false;
    return c;
  }
  c.offline = summary.externalRequests.length === 0 && summary.websockets.length === 0;
  c.errors = summary.consoleErrors.length === 0 && summary.pageErrors.length === 0 && summary.failedLocalRequests.length === 0 && summary.failedLoads.length === 0;
  c.overflow = summary.overflowLoads.length === 0;
  c.touch = summary.touch.violationCount === 0;
  c.contrast = summary.contrast.violationCount === 0; // DOM measurement (authoritative)
  c.focus = summary.focus.testedLoads > 0 && summary.focus.passed === summary.focus.testedLoads;
  c.motion = summary.motion.testedLoads > 0 && summary.motion.passed === summary.motion.testedLoads;
  c.layout = summary.layout.offscreenCount === 0 && summary.layout.overlapCount === 0 && summary.layout.clippedCount === 0 && summary.layout.brokenImages.length === 0;
  const ov = summary.layout.overlays || { issues: 0 };
  c.overlayA11y = (ov.issues || 0) === 0;
  c.overall = ['files', 'png', 'offline', 'errors', 'overflow', 'touch', 'contrast', 'focus', 'motion', 'layout', 'overlayA11y'].every((k) => c[k] === true);
  return c;
}

// ---------- token pairs from CONCEPT.md (best-effort, transparently reported) ----------
function analyzeTokenPairs(slug) {
  const file = path.join(conceptsRoot, slug, 'CONCEPT.md');
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { available: false, pairs: [], failCount: 0, note: 'CONCEPT.md fehlt' }; }
  const pairs = [];
  const lines = text.split('\n');
  const addPair = (source, i, line, fgRaw, bgRaw) => {
    const fg = normHex(fgRaw), bg = normHex(bgRaw);
    if (fg === bg) return;
    const ratio = contrastHex(fg, bg);
    const declaredM = line.match(/(\d+(?:[.,]\d+)?)\s*:\s*1/);
    const largeRow = /groß|large|display|headline|überschrift|24px|18\.66/i.test(line);
    const threshold = largeRow ? 3 : 4.5;
    pairs.push({ source, line: i + 1, raw: line.trim().slice(0, 160), fg, bg, computedRatio: +ratio.toFixed(2), declaredRatio: declaredM ? parseFloat(declaredM[1].replace(',', '.')) : null, threshold, pass: ratio + 0.005 >= threshold });
  };
  // 0) identify palette tables (two theme columns Dark | Light): NEVER interpret their rows as fg/bg pairs.
  const paletteLines = new Set();
  let inPaletteTable = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('|')) { inPaletteTable = false; continue; }
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    const low = cells.map((c) => c.toLowerCase()).join(' ');
    const hasDark = /(dark|dunkel)/.test(low);
    const hasLight = /(light|hell)/.test(low);
    const isContrastWord = /(kontrast|contrast|ratio|verhältnis|\bpaar\b|\bpair\b)/.test(low);
    if (!inPaletteTable && hasDark && hasLight && !isContrastWord) inPaletteTable = true;
    if (inPaletteTable) paletteLines.add(i);
  }
  // 1) explicit contrast tables that actually contain hex pairs (fg column + bg column, or contrast header with hexes in the same row).
  // Palette tables (Token | Dark | Light) are NOT contrast pairs and must not be interpreted as fg/bg.
  let inContrastTable = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('|')) {
      if (paletteLines.has(i)) { inContrastTable = false; continue; }
      const cells = line.split('|').slice(1, -1).map((c) => c.trim());
      const low = cells.map((c) => c.toLowerCase()).join(' ');
      const isSep = cells.every((c) => /^:?-+:?$/.test(c));
      if (!inContrastTable && !isSep) {
        const hasFgBg = /(text|fg|foreground|schrift|vordergrund)/.test(low) && /(bg|background|hintergrund|surface|fläche|grund)/.test(low);
        if (hasFgBg || /(kontrast|contrast)/.test(low)) { inContrastTable = true; continue; }
      }
      if (inContrastTable && !isSep) {
        const hexes = line.match(/#[0-9a-fA-F]{6}\b/g) || [];
        if (hexes.length >= 2 && /(\d+(?:[.,]\d+)?)\s*:\s*1/.test(line)) addPair('CONCEPT.md table', i, line, hexes[0], hexes[1]);
      }
    } else {
      inContrastTable = false;
    }
  }
  // 2) explicit "<hex> auf <hex>" / "<hex> on <hex>" pairings (also inside table cells, e.g. mosaik primary button row)
  const pairRe = /`?(#[0-9a-fA-F]{6})`?[^#\n]{0,30}?\b(?:auf|on|over|über)\b[^#\n]{0,30}?`?(#[0-9a-fA-F]{6})`?/gi;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (paletteLines.has(i)) continue; // palette table row (Dark | Light columns) is not a fg/bg pair
    if (/(nie als text|not used as text|dark.*light|light.*dark)/i.test(line)) continue;
    for (const m of line.matchAll(pairRe)) addPair('CONCEPT.md text', i, line, m[1], m[2]);
  }
  // dedupe by fg/bg/threshold
  const dedup = new Map();
  for (const p of pairs) {
    const k = `${p.fg}|${p.bg}|${p.threshold}`;
    if (!dedup.has(k)) dedup.set(k, p);
  }
  const finalPairs = [...dedup.values()];
  const failPairs = finalPairs.filter((p) => !p.pass);
  return {
    available: finalPairs.length > 0,
    pairs: finalPairs.slice(0, 40),
    failCount: failPairs.length,
    fails: failPairs,
    note: finalPairs.length ? `${finalPairs.length} Token-Paare aus CONCEPT.md extrahiert` : 'keine expliziten Token-Paare in CONCEPT.md gefunden (DOM-Stichprobe maßgeblich)',
  };
}
function normHex(h) {
  h = h.toLowerCase();
  if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  return h;
}
function contrastHex(a, b) {
  const lum = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const l1 = lum(a), l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// ---------- root gallery validation ----------
async function testGalleryLightbox(page) {
  await page.waitForFunction(() => document.querySelectorAll('[data-lightbox]').length > 0, null, { timeout: 3000 }).catch(() => {});
  const info = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const dialog = document.getElementById('lightbox');
    if (!dialog) return { tested: false, reason: 'kein #lightbox-Dialog' };
    const triggers = [...document.querySelectorAll('[data-lightbox]')].filter((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width >= 2 && r.height >= 2 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
    });
    if (!triggers.length) return { tested: false, reason: 'kein sichtbarer [data-lightbox]-Trigger' };
    const trigger = triggers[0];
    trigger.scrollIntoView({ block: 'center', inline: 'center' });
    await sleep(140);
    const wasOpen = dialog.open;
    trigger.click();
    await sleep(240);
    const img = document.getElementById('lightboxImg');
    if (img && !(img.complete && img.naturalWidth > 0)) {
      await Promise.race([
        new Promise((res) => { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }),
        sleep(1500),
      ]);
    }
    return {
      tested: true,
      wasOpen,
      opened: dialog.open,
      imgComplete: img ? img.complete : null,
      imgNaturalWidth: img ? img.naturalWidth : null,
      activeInsideDialog: dialog.contains(document.activeElement),
      hasCloseButton: !!document.getElementById('lightboxClose'),
      trigger: (trigger.getAttribute('data-title') || trigger.getAttribute('aria-label') || trigger.className || '').slice(0, 60),
    };
  });
  if (!info.tested) return { ...info, pass: false };
  let closed = false;
  if (info.opened) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(240);
    closed = await page.evaluate(() => { const d = document.getElementById('lightbox'); return !!(d && !d.open); });
  }
  return { ...info, closedByEscape: closed, pass: !!(info.opened && closed) };
}

async function validateGallery() {
  const out = {
    dir: resetRoot,
    validatedAt: new Date().toISOString(),
    files: {},
    runtime: { loads: [] },
    links: { internal: 0, missing: [], anchorsMissing: [], external: [], skipped: 0, bgMissing: [] },
    images: { count: 0, broken: [] },
    markdownLinks: { missing: [], checked: 0 },
    touch: { checked: 0, excludedInline: 0, violations: [] },
    contrast: { nodesChecked: 0, uncertainCount: 0, violationCount: 0, violations: [], lowestPairs: [] },
    lightbox: { results: [], tested: 0, passed: 0, failures: [] },
    mentions: {},
    criteria: {},
  };
  for (const name of ['index.html', 'README.md', 'COMPARISON.md', 'DECISIONS.md', 'AUDIT.md']) {
    try {
      const st = fs.statSync(path.join(resetRoot, name));
      out.files[name] = { exists: true, bytes: st.size, mtime: st.mtime.toISOString() };
    } catch { out.files[name] = { exists: false, bytes: 0 }; }
  }
  out.requiredPresent = ['index.html', 'README.md', 'COMPARISON.md', 'DECISIONS.md'].every((n) => out.files[n].exists);
  out.criteria.files = out.requiredPresent;
  // markdown checks
  for (const name of ['README.md', 'COMPARISON.md', 'DECISIONS.md']) {
    let md = '';
    try { md = fs.readFileSync(path.join(resetRoot, name), 'utf8'); } catch { continue; }
    for (const m of md.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      let target = m[1].trim();
      if (!target || /^(https?:|mailto:|tel:|javascript:|#)/i.test(target)) continue;
      target = target.split('#')[0].split('?')[0];
      if (!target) continue;
      out.markdownLinks.checked++;
      let decoded = target;
      try { decoded = decodeURIComponent(target); } catch {}
      const abs = path.resolve(resetRoot, decoded);
      let ok = false;
      try { const st = fs.statSync(abs); ok = st.isFile() || fs.existsSync(path.join(abs, 'index.html')); } catch {}
      if (!ok) out.markdownLinks.missing.push({ md: name, target: m[1] });
    }
    if (name === 'COMPARISON.md') {
      const mentionLabels = {
        atelier: /atelier/i,
        kommandobruecke: /kommandobr(?:ü|ue)cke/i,
        'studio-noir': /studio[\s-]*noir/i,
        broadsheet: /broadsheet/i,
        mosaik: /mosaik/i,
        kairos: /kairos/i,
      };
      for (const slug of SLUGS) out.mentions[slug] = (mentionLabels[slug] || new RegExp(slug, 'i')).test(md);
    }
  }
  if (!out.files['index.html'].exists) {
    out.criteria.touch = false; out.criteria.contrast = false; out.criteria.lightbox = false;
    out.criteria.offline = false; out.criteria.errors = false; out.criteria.overflow = false;
    out.criteria.images = false; out.criteria.links = false; out.criteria.overall = false;
    return out;
  }
  const { chromium } = loadPlaywright();
  const executablePath = findChrome();
  const serverInfo = await startServer(resetRoot);
  const baseUrl = `http://127.0.0.1:${serverInfo.port}`;
  const browser = await chromium.launch({
    executablePath, headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1', '--disable-background-networking', '--disable-component-update', '--no-first-run'],
  });
  const externalRequests = [], consoleErrors = [], pageErrors = [], failedLocal = [], websockets = [];
  const allLinks = new Map();
  const allImages = new Map();
  const isLocalUrl = (u) => u.startsWith(`${baseUrl}/`) || u === baseUrl || u.startsWith(`http://localhost:${serverInfo.port}/`);
  const GALLERY_VIEWPORTS = [
    { name: '1440x900', width: 1440, height: 900 },
    { name: '1024x768', width: 1024, height: 768 },
    { name: '390x844', width: 390, height: 844 },
  ];
  try {
    for (const vp of GALLERY_VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, locale: 'de-DE' });
      await context.route('**/*', async (route) => {
        const req = route.request();
        const u = req.url();
        if (isLocalUrl(u) || /^(data|blob|about):/.test(u)) { try { await route.continue(); } catch (e) {} }
        else { externalRequests.push({ viewport: vp.name, url: u.slice(0, 200), resourceType: req.resourceType() }); try { await route.abort('blockedbyclient'); } catch (e) {} }
      });
      const page = await context.newPage();
      const load = { viewport: vp.name };
      page.on('requestfailed', (req) => { const u = req.url(); if (isLocalUrl(u) && !/\/favicon\.ico$/.test(u)) failedLocal.push({ viewport: vp.name, url: u.replace(baseUrl, ''), error: req.failure()?.errorText }); });
      page.on('response', (res) => { const u = res.url(); if (isLocalUrl(u) && res.status() >= 400 && !/\/favicon\.ico$/.test(u)) failedLocal.push({ viewport: vp.name, url: u.replace(baseUrl, ''), status: res.status() }); });
      page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ viewport: vp.name, text: msg.text().slice(0, 260) }); });
      page.on('pageerror', (err) => pageErrors.push({ viewport: vp.name, message: String(err.message).slice(0, 260) }));
      page.on('websocket', (ws) => websockets.push({ viewport: vp.name, url: ws.url().slice(0, 200) }));
      try {
        await page.goto(`${baseUrl}/index.html`, { waitUntil: 'load', timeout: 25000 });
        await page.evaluate(async () => {
          try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2000))]); } catch (e) {}
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const h = document.body.scrollHeight;
          for (let y = 0; y < h; y += 700) { window.scrollTo(0, y); await sleep(25); }
          window.scrollTo(0, 0);
          try {
            await sleep(140);
            const deadline = performance.now() + 2000;
            for (let iter = 0; iter < 10; iter++) {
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
          await sleep(120);
        });
        await page.waitForFunction(() => {
          const imgs = [...document.images];
          return imgs.length > 0 && imgs.every((i) => i.complete);
        }, null, { timeout: 3500 }).catch(() => {});
        const data = await page.evaluate(collectPageData, {
          checkTouch: vp.name === '390x844',
          focus: false,
          styleSample: false,
          gallery: true,
        });
        load.data = data;
        load.ok = true;
        for (const l of data.links || []) allLinks.set(`${l.href}|${l.text}`, l);
        for (const im of data.images || []) allImages.set(im.src, im);
        // Lightbox: real click on first visible trigger -> opens dialog -> Escape closes it
        const lb = await testGalleryLightbox(page);
        load.lightbox = lb;
        out.lightbox.results.push({ viewport: vp.name, ...lb });
        if (lb.tested) out.lightbox.tested++;
        if (lb.pass) out.lightbox.passed++;
        else out.lightbox.failures.push({ viewport: vp.name, ...lb });
        if (lb.tested && (!lb.imgComplete || !(lb.imgNaturalWidth > 0))) {
          out.images.broken.push({ src: `#lightboxImg (@${vp.name})`, naturalWidth: lb.imgNaturalWidth });
        }
        // Theme toggle -> measure light theme too
        const themeInfo = await page.evaluate(async () => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const btn = document.getElementById('themeToggle');
          const before = document.documentElement.getAttribute('data-theme') || 'dark';
          window.scrollTo(0, 0);
          await sleep(120);
          if (!btn) return { toggled: false, before, after: before };
          btn.click();
          await sleep(420);
          return { toggled: true, before, after: document.documentElement.getAttribute('data-theme') || '' };
        });
        load.themeToggle = themeInfo;
        if (themeInfo.toggled && themeInfo.after !== themeInfo.before) {
          const dl = await page.evaluate(collectPageData, {
            checkTouch: vp.name === '390x844',
            focus: false,
            styleSample: false,
            gallery: true,
          });
          load.dataLight = {
            theme: themeInfo.after,
            scrollWidth: dl.scrollWidth, innerWidth: dl.innerWidth, overflowX: dl.overflowX,
            touch: dl.touch, contrast: dl.contrast,
            layout: {
              offscreenCount: (dl.layout.offscreen || []).length,
              overlapCount: (dl.layout.overlaps || []).length,
              clippedCount: (dl.layout.clippedText || []).length,
            },
          };
        }
      } catch (e) {
        load.ok = false; load.error = String(e.message || e).slice(0, 300);
      }
      out.runtime.loads.push(load);
      await context.close().catch(() => {});
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => serverInfo.close ? serverInfo.close() : serverInfo.server.close(r));
  }
  // link verification (server side, against resetRoot)
  const idsByViewport = {};
  for (const l of out.runtime.loads) if (l.data) idsByViewport[l.viewport] = new Set(l.data.ids || []);
  for (const [key, l] of allLinks.entries()) {
    const href = (l.href || '').trim();
    if (!href) continue;
    if (/^(mailto:|tel:|javascript:)/i.test(href)) { out.links.skipped++; continue; }
    if (/^(https?:)?\/\//i.test(href)) { out.links.external.push({ href, text: l.text }); continue; }
    if (href.startsWith('#')) {
      const id = href.slice(1);
      if (!id) continue;
      const ok = Object.values(idsByViewport).some((s) => s.has(id)) || Object.values(idsByViewport).some((s) => s.has(decodeURIComponent(id)));
      if (!ok) out.links.anchorsMissing.push({ href, text: l.text });
      continue;
    }
    out.links.internal++;
    let targetPath = href.split('#')[0].split('?')[0];
    try { targetPath = decodeURIComponent(targetPath); } catch {}
    const abs = path.resolve(resetRoot, targetPath);
    let ok = false;
    try { const st = fs.statSync(abs); ok = st.isFile() || fs.existsSync(path.join(abs, 'index.html')); } catch {}
    if (!ok) out.links.missing.push({ href, text: l.text });
  }
  for (const [src, im] of allImages.entries()) {
    out.images.count++;
    if (!im.complete || im.naturalWidth === 0) out.images.broken.push({ src, naturalWidth: im.naturalWidth });
  }
  // CSS background-image url() existence check against resetRoot
  const bgMissing = [];
  for (const l of out.runtime.loads) {
    if (!l.data) continue;
    for (const u of l.data.bgImages || []) {
      if (/^(data:|https?:|blob:)/.test(u)) continue;
      let p = u.replace(`${baseUrl}/`, '/').split('#')[0].split('?')[0];
      try { p = decodeURIComponent(p); } catch {}
      const abs = path.resolve(resetRoot, p.replace(/^\//, ''));
      if (!fs.existsSync(abs)) bgMissing.push({ viewport: l.viewport, url: u });
    }
  }
  out.links.bgMissing = bgMissing;
  out.runtime.externalRequests = externalRequests;
  out.runtime.consoleErrors = consoleErrors;
  out.runtime.pageErrors = pageErrors;
  out.runtime.failedLocal = failedLocal;
  out.runtime.websockets = websockets;
  // aggregate touch + contrast across dark and light theme measurements
  let touchChecked = 0, touchExcludedInline = 0;
  const touchMap = new Map();
  for (const l of out.runtime.loads) {
    for (const [theme, d] of [['dark', l.data], ['light', l.dataLight]]) {
      if (!d || !d.touch) continue;
      touchChecked = Math.max(touchChecked, d.touch.checked || 0);
      touchExcludedInline = Math.max(touchExcludedInline, d.touch.excludedInlineCount || 0);
      for (const v of d.touch.violations || []) {
        const key = `${v.selector}|${v.w}|${v.h}`;
        if (!touchMap.has(key)) touchMap.set(key, { ...v, themes: new Set(), viewports: new Set() });
        const g = touchMap.get(key);
        g.themes.add(theme); g.viewports.add(l.viewport);
      }
    }
  }
  const touchViolations = [...touchMap.values()].map((v) => ({
    ...v, themes: [...v.themes], viewports: [...v.viewports],
  }));
  out.touch = { checked: touchChecked, excludedInline: touchExcludedInline, violations: touchViolations };
  let cNodes = 0, cUncertain = 0, cCount = 0;
  const cViol = [];
  const cPairs = new Map();
  for (const l of out.runtime.loads) {
    for (const [theme, d] of [['dark', l.data], ['light', l.dataLight]]) {
      if (!d || !d.contrast) continue;
      cNodes += d.contrast.nodesChecked || 0;
      cUncertain += d.contrast.uncertainCount || 0;
      cCount += d.contrast.violationCount || 0;
      for (const v of d.contrast.violations || []) cViol.push({ viewport: l.viewport, theme, ...v });
      for (const p of d.contrast.pairs || []) {
        const key = `${p.fg}|${p.bg}|${p.threshold}`;
        if (!cPairs.has(key)) cPairs.set(key, { ...p, theme, loads: 0 });
        cPairs.get(key).loads++;
      }
    }
  }
  out.contrast = {
    nodesChecked: cNodes, uncertainCount: cUncertain, violationCount: cCount,
    violations: cViol.slice(0, 80),
    lowestPairs: [...cPairs.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 12),
  };
  out.criteria.offline = externalRequests.length === 0 && websockets.length === 0;
  out.criteria.errors = consoleErrors.length === 0 && pageErrors.length === 0 && failedLocal.length === 0 && out.runtime.loads.every((l) => l.ok);
  out.criteria.overflow = out.runtime.loads.every((l) => l.ok && !l.data.overflowX && (!l.dataLight || !l.dataLight.overflowX));
  out.criteria.images = out.images.count > 0 && out.images.broken.length === 0 && bgMissing.length === 0;
  out.criteria.links = out.links.missing.length === 0 && out.links.anchorsMissing.length === 0 && out.links.external.length === 0 && out.markdownLinks.missing.length === 0;
  out.criteria.touch = touchChecked > 0 && touchViolations.length === 0;
  out.criteria.contrast = cCount === 0;
  out.criteria.lightbox = out.lightbox.tested === GALLERY_VIEWPORTS.length && out.lightbox.passed === out.lightbox.tested && out.lightbox.failures.length === 0;
  out.criteria.overall = out.criteria.files && out.criteria.offline && out.criteria.errors && out.criteria.overflow && out.criteria.images && out.criteria.links && out.criteria.touch && out.criteria.contrast && out.criteria.lightbox;
  return out;
}

// ---------- CLI ----------
function parseArgs(argv) {
  const args = { concepts: [], gallery: false, all: false, list: false, out: null, focus: true, motion: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--concept') args.concepts.push(argv[++i]);
    else if (a === '--gallery') args.gallery = true;
    else if (a === '--all') args.all = true;
    else if (a === '--list') args.list = true;
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--no-focus') args.focus = false;
    else if (a === '--no-motion') args.motion = false;
    else if (a === '--help' || a === '-h') { console.log('Usage: qa.mjs --concept <slug> | --gallery | --all | --list [--out file.json]'); process.exit(0); }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.list) {
    const present = SLUGS.map((s) => {
      const d = path.join(conceptsRoot, s);
      const files = ['CONCEPT.md', 'index.html', 'manifest.json', 'checks.json'].filter((f) => fs.existsSync(path.join(d, f)));
      const pngs = fs.existsSync(path.join(d, 'png')) ? fs.readdirSync(path.join(d, 'png')).filter((f) => /\.png$/i.test(f)).length : 0;
      return { slug: s, dirExists: fs.existsSync(d), files, pngs };
    });
    const rootFiles = ['index.html', 'README.md', 'COMPARISON.md', 'DECISIONS.md', 'AUDIT.md'].filter((f) => fs.existsSync(path.join(resetRoot, f)));
    console.log(JSON.stringify({ concepts: present, rootFiles }, null, 2));
    return;
  }
  if (args.all) args.concepts = [...SLUGS];
  const results = {};
  for (const slug of args.concepts) {
    const t = Date.now();
    console.log(`[qa] validating concept ${slug} ...`);
    try {
      const res = await validateConcept(slug, { focus: args.focus, motion: args.motion });
      res.tokenPairCheck = analyzeTokenPairs(slug);
      res.criteria = computeCriteria(res, res.runtime.summary && res.runtime.loads.length ? res.runtime.summary : null);
      // tokenPairCheck must be attached before computeCriteria; recompute to be safe
      res.criteria = computeCriteria(res, res.runtime.summary && res.runtime.loads.length ? res.runtime.summary : null);
      res.snapshotHash = res.snapshotHash || snapshotDir(path.join(conceptsRoot, slug));
      res.runtimeHash = res.runtimeHash || runtimeSnapshotDir(path.join(conceptsRoot, slug));
      const rawPath = path.join(scratchDir, `raw-${slug}.json`);
      fs.writeFileSync(rawPath, JSON.stringify(res, null, 2));
      results[slug] = res;
      const c = res.criteria;
      console.log(`[qa] ${slug}: overall=${c.overall ? 'PASS' : 'FAIL'} files=${c.files} png=${c.png} offline=${c.offline} errors=${c.errors} overflow=${c.overflow} touch=${c.touch} contrast=${c.contrast} focus=${c.focus} motion=${c.motion} layout=${c.layout} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
      if (res.runtime.summary) {
        const s = res.runtime.summary;
        console.log(`[qa] ${slug}: loads=${s.loadsTotal} failedLoads=${s.failedLoads.length} ext=${s.externalRequests.length} consoleErr=${s.consoleErrors.length} pageErr=${s.pageErrors.length} reqFail=${s.failedLocalRequests.length} overflowLoads=${s.overflowLoads.length} touchV=${s.touch.violationCount} contrastV=${s.contrast.violationCount} focus=${s.focus.passed}/${s.focus.testedLoads} motion=${s.motion.passed}/${s.motion.testedLoads} offscreen=${s.layout.offscreenCount} overlaps=${s.layout.overlapCount} clipped=${s.layout.clippedCount} brokenImgs=${s.layout.brokenImages.length}`);
      }
    } catch (e) {
      console.error(`[qa] ${slug} ERROR: ${e.stack || e.message}`);
      results[slug] = { slug, error: String(e.stack || e.message), validatedAt: new Date().toISOString() };
      fs.writeFileSync(path.join(scratchDir, `raw-${slug}.json`), JSON.stringify(results[slug], null, 2));
    }
  }
  if (args.gallery) {
    const t = Date.now();
    console.log('[qa] validating root gallery ...');
    try {
      const res = await validateGallery();
      fs.writeFileSync(path.join(scratchDir, 'raw-gallery.json'), JSON.stringify(res, null, 2));
      results.gallery = res;
      console.log(`[qa] gallery: overall=${res.criteria.overall ? 'PASS' : 'FAIL'} files=${res.criteria.files} offline=${res.criteria.offline} errors=${res.criteria.errors} overflow=${res.criteria.overflow} images=${res.criteria.images} links=${res.criteria.links} touch=${res.criteria.touch} contrast=${res.criteria.contrast} lightbox=${res.criteria.lightbox} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
    } catch (e) {
      console.error(`[qa] gallery ERROR: ${e.stack || e.message}`);
      results.gallery = { error: String(e.stack || e.message), validatedAt: new Date().toISOString() };
      fs.writeFileSync(path.join(scratchDir, 'raw-gallery.json'), JSON.stringify(results.gallery, null, 2));
    }
  }
  if (args.out) {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, JSON.stringify(results, null, 2));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
export { validateConcept, validateGallery, analyzeTokenPairs, computeCriteria, summarizeRuntime, summarizeConceptMd, summarizeChecks, collectManifestPngMeta, runtimeSnapshotDir, snapshotDir, conceptsRoot, resetRoot, SLUGS };
