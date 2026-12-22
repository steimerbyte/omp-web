#!/usr/bin/env node
// Studio Noir — Verifikation des Offline-Click-Dummys.
// Usage (Repo-Root): taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/studio-noir/verify.mjs
// Prüft: externe Requests, Console-/Page-Errors, horizontales Overflow, Touch-Targets (mobil),
// Text-Kontrast (>=4.5:1, große >=3:1; Glas als worst-case-Komposit), prefers-reduced-motion,
// Interaktionen (Theme, Palette, Composer, Settings, Facts-Sheet, Kalender/Dialog) und PNG/Manifest.
// Schreibt checks.json mit echten Messwerten. Exit-Code 1 bei jedem Fehlschlag.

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
if (!executablePath) throw new Error('Kein Chrome/Chromium gefunden; CHROME_BIN setzen');

const pageUrl = pathToFileURL(path.join(here, 'index.html')).href;
const cssText = fs.readFileSync(path.join(here, 'studio-noir.css'), 'utf8');

/* --------------------------------------------------------------------------
 * Farbmathematik + Tokens (Node)
 * -------------------------------------------------------------------------- */
function parseColor(str) {
  if (Array.isArray(str)) return str;
  const s = String(str).trim();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (h.length === 8) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), parseInt(h.slice(6, 8), 16) / 255];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  throw new Error(`Unbekannte Farbe: ${s}`);
}
const comp = (fg, bg) => { const a = fg[3] ?? 1; return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)]; };
const rgb3 = (c) => [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])];
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
const hexOf = (c) => '#' + rgb3(c).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

function extractBlock(css, marker) {
  let i = css.indexOf(marker);
  if (i < 0) throw new Error(`Token-Block nicht gefunden: ${marker}`);
  const open = css.indexOf('{', i);
  let depth = 0, j = open;
  for (; j < css.length; j++) {
    if (css[j] === '{') depth++;
    else if (css[j] === '}') { depth--; if (depth === 0) break; }
  }
  const body = css.slice(open + 1, j);
  const map = {};
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) map[m[1]] = m[2].trim();
  return map;
}
const baseTokens = extractBlock(cssText, ':root {');
const darkTokens = { ...baseTokens, ...extractBlock(cssText, 'html[data-theme="dark"] {') };
const lightTokens = { ...baseTokens, ...extractBlock(cssText, 'html[data-theme="light"] {') };
const tokensByTheme = { dark: darkTokens, light: lightTokens };

function buildScene(theme) {
  const t = tokensByTheme[theme];
  const T = (name) => parseColor(t[`--${name}`]);
  // Worst-case-Canvas: bg-2 (in beiden Themes der extremere Verlaufspunkt) + Orbs.
  // Hell: weißer Orb-C hellt nur auf und ist für dunklen Text nicht worst-case -> ausgelassen.
  let canvas = rgb3(T('bg-2'));
  canvas = comp(T('orb-a'), canvas);
  canvas = comp(T('orb-b'), canvas);
  if (theme === 'dark') canvas = comp(T('orb-c'), canvas);
  return {
    theme,
    canvas: rgb3(canvas),
    tokens: {
      ink: T('ink'), ink2: T('ink-2'), ink3: T('ink-3'),
      accent: T('accent'), accentHi: T('accent-hi'), accentLo: T('accent-lo'), accentText: T('accent-text'), onAccent: T('on-accent'),
      coral: T('coral'), coralHi: T('coral-hi'), coralLo: T('coral-lo'), coralText: T('coral-text'),
      success: T('success'), successText: T('success-text'),
      bubbleHi: T('bubble-hi'), bubbleLo: T('bubble-lo'), bubbleInk: T('bubble-ink'),
      avatarBg: T('avatar-bg'), avatarInk: T('avatar-ink'),
    },
    layers: {
      glassFill: T('glass-fill'), sheen: theme === 'dark' ? T('sheen') : null, glass2: T('glass-2'),
      chip: T('chip'), chip2: T('chip-2'), asoft: T('accent-soft'), csoft: T('coral-soft'), ssoft: T('success-soft'),
      code: T('code-bg'), menu: rgb3(T('menu-bg')), toast: rgb3(T('toast-bg')),
    },
    // Für Browser-Scan (JSON-serialisierbar)
    S: {
      canvas: rgb3(canvas),
      glassFill: T('glass-fill'), sheen: theme === 'dark' ? T('sheen') : null, glass2: T('glass-2'),
      chip: T('chip'), chip2: T('chip-2'), accentSoft: T('accent-soft'), coralSoft: T('coral-soft'), successSoft: T('success-soft'),
      codeBg: T('code-bg'), menuBg: rgb3(T('menu-bg')), toastBg: rgb3(T('toast-bg')), avatarBg: rgb3(T('avatar-bg')),
      accentHi: rgb3(T('accent-hi')), accentLo: rgb3(T('accent-lo')), coralHi: rgb3(T('coral-hi')), coralLo: rgb3(T('coral-lo')),
      bubbleHi: rgb3(T('bubble-hi')), bubbleLo: rgb3(T('bubble-lo')),
    },
  };
}
const SCENES = { dark: buildScene('dark'), light: buildScene('light') };

function compositeLayers(theme, layers) {
  const L = SCENES[theme].layers;
  let cur = SCENES[theme].canvas.slice();
  for (const l of layers) {
    if (l === 'glass') { cur = comp(L.glassFill, cur); if (L.sheen) cur = comp(L.sheen, cur); }
    else if (l === 'glass2') cur = comp(L.glass2, cur);
    else if (l === 'chip') cur = comp(L.chip, cur);
    else if (l === 'chip2') cur = comp(L.chip2, cur);
    else if (l === 'asoft') cur = comp(L.asoft, cur);
    else if (l === 'csoft') cur = comp(L.csoft, cur);
    else if (l === 'ssoft') cur = comp(L.ssoft, cur);
    else if (l === 'code') cur = comp(L.code, cur);
    else if (l === 'menu') cur = L.menu.slice();
    else if (l === 'toast') cur = L.toast.slice();
    else throw new Error('layer ' + l);
  }
  return cur;
}

// Statische Token-Paare (worst-case Kombis inkl. Glas/Soft-Stapel/Hover)
const PAIR_DEFS = [
  ['ink / Glas', '--ink', ['glass']],
  ['ink-2 / Glas', '--ink-2', ['glass']],
  ['ink-3 / Glas', '--ink-3', ['glass']],
  ['ink / Canvas (worst-case)', '--ink', []],
  ['ink-2 / Canvas (worst-case)', '--ink-2', []],
  ['ink-3 / Canvas (worst-case)', '--ink-3', []],
  ['ink-3 / Chip', '--ink-3', ['glass', 'chip']],
  ['ink-3 / Chip² (Hover auf Chip)', '--ink-3', ['glass', 'chip', 'chip']],
  ['ink-2 / Chip² (Tool-Head-Hover)', '--ink-2', ['glass', 'chip', 'chip']],
  ['accent-text / Chip² (Tool-Head-Hover)', '--accent-text', ['glass', 'chip', 'chip']],
  ['ink-3 / Chip2 (Palette-Fokus, Hover)', '--ink-3', ['glass', 'chip2']],
  ['ink-2 / Code (Chip+Code)', '--ink-2', ['glass', 'chip', 'code']],
  ['coral-text / Code', '--coral-text', ['glass', 'chip', 'code']],
  ['success-text / Code', '--success-text', ['glass', 'chip', 'code']],
  ['accent-text / Akzent-Soft', '--accent-text', ['glass', 'asoft']],
  ['accent-text / Akzent-Soft² (Event auf gewähltem Tag)', '--accent-text', ['glass', 'asoft', 'asoft']],
  ['success-text / Erfolg-Soft² (Event auf gewähltem Tag)', '--success-text', ['glass', 'asoft', 'ssoft']],
  ['coral-text / Koralle-Soft² (Event auf gewähltem Tag)', '--coral-text', ['glass', 'asoft', 'csoft']],
  ['coral-text / Koralle-Soft', '--coral-text', ['glass', 'csoft']],
  ['success-text / Erfolg-Soft', '--success-text', ['glass', 'ssoft']],
  ['ink / Menü (opak)', '--ink', ['menu']],
  ['ink-3 / Menü (opak)', '--ink-3', ['menu']],
  ['accent-text / Akzent-Soft auf Menü', '--accent-text', ['menu', 'asoft']],
  ['ink / Toast (opak)', '--ink', ['toast']],
];

function derivedPairs() {
  const out = [];
  for (const theme of ['dark', 'light']) {
    const t = SCENES[theme].tokens;
    for (const [name, fgTok, layers] of PAIR_DEFS) {
      const bg = compositeLayers(theme, layers);
      const key = fgTok.replace(/^--/, '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
      const fg = t[key];
      if (!fg) throw new Error(`Token nicht gefunden: ${fgTok} (${key})`);
      const r = contrast(fg, bg);
      out.push({ theme, pair: name, fg: hexOf(fg), bg: hexOf(bg), layers: layers.join('>') || 'canvas', ratio: +r.toFixed(2), threshold: 4.5, pass: r >= 4.5 });
    }
    // Primär-Akzentflächen (Buttons/Tabs/Dock aktiv): Gradient-Endpunkte + Basis
    for (const [label, bgc] of [['Accent', t.accent], ['Accent-Hi', t.accentHi], ['Accent-Lo', t.accentLo]]) {
      const r = contrast(t.onAccent, bgc);
      out.push({ theme, pair: `on-accent / ${label}`, fg: hexOf(t.onAccent), bg: hexOf(bgc), layers: 'accent-gradient', ratio: +r.toFixed(2), threshold: 4.5, pass: r >= 4.5 });
    }
    for (const [label, bgc] of [['Bubble-Hi', t.bubbleHi], ['Bubble-Lo', t.bubbleLo]]) {
      const r = contrast(t.bubbleInk, bgc);
      out.push({ theme, pair: `bubble-ink / ${label}`, fg: hexOf(t.bubbleInk), bg: hexOf(bgc), layers: 'bubble-gradient', ratio: +r.toFixed(2), threshold: 4.5, pass: r >= 4.5 });
    }
    const av = contrast(t.avatarInk, t.avatarBg);
    out.push({ theme, pair: 'avatar-ink / Avatar-Bg', fg: hexOf(t.avatarInk), bg: hexOf(t.avatarBg), layers: 'avatar', ratio: +av.toFixed(2), threshold: 4.5, pass: av >= 4.5 });
  }
  return out;
}

/* --------------------------------------------------------------------------
 * In-Page-Audit (Kontrast, Overflow, Touch-Targets)
 * -------------------------------------------------------------------------- */
function auditInPage({ S, isMobile, scope }) {
  const parse = (str) => {
    const m = String(str).match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 1];
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  };
  const cc = (fg, bg) => { const a = fg[3] ?? 1; return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)]; };
  const r3 = (c) => [c[0], c[1], c[2]];
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

  const root = (scope && document.querySelector(scope)) || document.body;
  const vis = new Map();
  function isVisible(el) {
    if (vis.has(el)) return vis.get(el);
    const r = el.getBoundingClientRect();
    let ok = r.width > 0.5 && r.height > 0.5;
    if (ok && typeof el.checkVisibility === 'function') {
      ok = el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
    }
    vis.set(el, ok);
    return ok;
  }

  function resolveBgs(el) {
    if (el.closest('.bubble-user')) return { bgs: [r3(S.bubbleHi), r3(S.bubbleLo)], path: 'bubble' };
    if (el.closest('.btn-primary, .send-btn, .login-logo, .dock-logo, .avatar-ai, .dock-btn[aria-current="page"], .tab[aria-selected="true"], .login-opt .mini-check')) return { bgs: [r3(S.accentHi), r3(S.accentLo)], path: 'accent' };
    if (el.closest('.btn-coral')) return { bgs: [r3(S.coralHi), r3(S.coralLo)], path: 'coralBtn' };
    if (el.closest('.dock-avatar')) return { bgs: [r3(S.avatarBg)], path: 'avatar' };
    if (el.closest('.toast')) return { bgs: [r3(S.toastBg)], path: 'toast' };
    const tc = el.closest('.theme-check');
    if (tc) {
      const card = tc.closest('.theme-card');
      if (card && card.getAttribute('aria-pressed') === 'true') return { bgs: [r3(S.accentHi), r3(S.accentLo)], path: 'accent' };
      let cur = r3(S.canvas); cur = cc(S.glassFill, cur); if (S.sheen) cur = cc(S.sheen, cur); cur = cc(S.chip, cur); cur = cc(S.chip2, cur);
      return { bgs: [cur], path: 'chip2' };
    }
    const chain = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.unshift(n);
    let cur = r3(S.canvas);
    const path = [];
    let glassed = false;
    for (const a of chain) {
      const c = a.classList;
      if (c.contains('menu')) { cur = r3(S.menuBg); path.push('menu'); glassed = true; continue; }
      if (c.contains('toast')) { cur = r3(S.toastBg); path.push('toast'); glassed = true; continue; }
      if (c.contains('panel')) {
        if (isMobile && c.contains('rail-plate') && a.closest('.context-rail')) { cur = cc(S.chip, cur); path.push('chip(sheet)'); }
        else {
          cur = cc(S.glassFill, cur); if (S.sheen) cur = cc(S.sheen, cur); path.push('glass'); glassed = true;
          if (c.contains('session-card')) { cur = cc(S.accentSoft, cur); path.push('asoft(radial)'); }
        }
        continue;
      }
      if (c.contains('session-card')) { cur = cc(S.glassFill, cur); if (S.sheen) cur = cc(S.sheen, cur); cur = cc(S.accentSoft, cur); path.push('glass+asoft'); glassed = true; continue; }
      if (c.contains('context-rail')) { if (isMobile) { cur = cc(S.glassFill, cur); if (S.sheen) cur = cc(S.sheen, cur); path.push('sheet'); glassed = true; } continue; }
      if (c.contains('dock') || c.contains('theme-toggle')) { cur = cc(S.glassFill, cur); if (S.sheen) cur = cc(S.sheen, cur); path.push(c.contains('dock') ? 'dock' : 'toggle'); glassed = true; continue; }
      if (c.contains('composer')) { cur = cc(S.glass2, cur); path.push('glass2'); glassed = true; continue; }
      if (c.contains('code-out') || c.contains('diff')) { cur = cc(S.codeBg, cur); path.push('code'); continue; }
      // Karten/Controls direkt auf dem Canvas sind Glasplatten (nicht Chip auf Canvas) — AA-Trägerfläche.
      if (!glassed && (c.contains('session-row') || c.contains('tool-tile') || c.contains('seg') || (c.contains('btn') && !c.contains('btn-primary') && !c.contains('btn-coral')))) {
        cur = cc(S.glassFill, cur); if (S.sheen) cur = cc(S.sheen, cur); path.push('glass(card)'); glassed = true; continue;
      }
      if (c.contains('day') && (c.contains('selected') || c.contains('today'))) { cur = cc(S.accentSoft, cur); path.push('asoft(day)'); continue; }
      if (c.contains('menu-item') && a.getAttribute('aria-selected') === 'true') { cur = cc(S.accentSoft, cur); path.push('asoft(menuItem)'); continue; }
      if (a.matches && a.matches('.seg button[aria-pressed="true"], .cal-pick[aria-pressed="true"]')) { cur = cc(S.accentSoft, cur); path.push('asoft(sel)'); continue; }
      if (c.contains('chip-soft-violet') || c.contains('pill-violet') || c.contains('model-tag') || c.contains('role-code') || c.contains('ev-violet')) { cur = cc(S.accentSoft, cur); path.push('asoft'); continue; }
      if (c.contains('chip-soft-coral') || c.contains('ev-coral')) { cur = cc(S.coralSoft, cur); path.push('csoft'); continue; }
      if (c.contains('chip-soft-success') || c.contains('pill-success') || c.contains('ev-success')) { cur = cc(S.successSoft, cur); path.push('ssoft'); continue; }
      if (c.contains('chip') || c.contains('chip-btn') || c.contains('ic-btn') || (c.contains('btn') && !c.contains('btn-primary') && !c.contains('btn-coral')) || c.contains('tool') || c.contains('vibe') || c.contains('day-note') || c.contains('focus-row') || c.contains('sub-card') || c.contains('session-row') || c.contains('tool-tile') || c.contains('event-row') || c.contains('role-card') || c.contains('pref-row') || c.contains('theme-card') || c.contains('seg') || c.contains('field') || c.contains('phrase-input') || c.contains('cal-pick') || c.contains('account-row') || c.contains('plugin-row') || c.contains('project-row') || c.contains('stat') || c.contains('peek-line') || c.contains('pal-search') || (c.contains('file-row') && c.contains('is-active')) || (c.contains('pal-item') && c.contains('is-focus'))) {
        cur = cc(S.chip, cur); path.push('chip'); continue;
      }
    }
    return { bgs: [cur], path: path.join('>') };
  }

  /* ---- Text-Kontrast ---- */
  let checked = 0, minRatio = Infinity, minInfo = null;
  const failures = [];
  // Unbestimmt-Anteil (Heuristik wie unabhängige QA): Textknoten, deren Vorfahren-Kette ein
  // background-image (Gradient) oder backdrop-filter trägt. Ziel: Trägerflächen sind solide background-color,
  // Sheen/Blur liegen in ::before-Deko-Ebenen → Anteil ~0 %.
  const indetCache = new Map();
  function isIndeterminate(el) {
    let n = el; const stack = [];
    while (n && n !== document.documentElement && !indetCache.has(n)) { stack.push(n); n = n.parentElement; }
    let flag = (n && n !== document.documentElement) ? indetCache.get(n) : false;
    for (let i = stack.length - 1; i >= 0; i--) {
      const s = getComputedStyle(stack[i]);
      const bf = s.backdropFilter || s.webkitBackdropFilter || 'none';
      if (s.backgroundImage !== 'none' || (bf && bf !== 'none')) flag = true;
      indetCache.set(stack[i], flag);
    }
    return flag;
  }
  let nodes = 0, indeterminate = 0; const indetSamples = [];
  const all = [root, ...root.querySelectorAll('*')];
  for (const el of all) {
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG' || tag === 'USE' || tag === 'PATH' || tag === 'BR') continue;
    if (el.closest('.sr-only')) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    const isField = el.matches && el.matches('input, textarea, select');
    if (!hasText && !isField) continue;
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    const label = (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : tag.toLowerCase()) + (el.id ? '#' + el.id : '');
    nodes++;
    if (isIndeterminate(el)) {
      indeterminate++;
      if (indetSamples.length < 8) {
        const smp = label + ' „' + (el.textContent || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 26) + '“';
        if (!indetSamples.includes(smp)) indetSamples.push(smp);
      }
    }
    const size = parseFloat(cs.fontSize) || 14;
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const threshold = large ? 3.0 : 4.5;
    const { bgs, path } = resolveBgs(el);
    const checks = [];
    if (hasText) checks.push({ color: cs.color, text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 44), pseudo: null });
    if (isField) {
      if (el.value) checks.push({ color: cs.color, text: 'value:' + String(el.value).slice(0, 36), pseudo: null });
      if (el.placeholder && !el.value) {
        let ph = '';
        try { ph = getComputedStyle(el, '::placeholder').color; } catch { ph = ''; }
        if (ph) checks.push({ color: ph, text: 'placeholder:' + el.placeholder.slice(0, 36), pseudo: '::placeholder' });
      }
    }
    for (const chk of checks) {
      let fg = parse(chk.color);
      if (fg[3] < 1) { /* Alpha-FG über BG komponieren */ }
      let worst = Infinity, worstBg = null;
      for (const bg of bgs) {
        const fgComp = fg[3] < 1 ? cc(fg, bg) : r3(fg);
        const r = ratio(fgComp, bg);
        if (r < worst) { worst = r; worstBg = bg; }
      }
      checked++;
      if (worst < minRatio) { minRatio = worst; minInfo = { text: chk.text, el: label, sizePx: +size.toFixed(1), weight, surface: path, fg: hex(fg), bg: hex(worstBg) }; }
      if (worst + 0.004 < threshold) {
        failures.push({ el: label, text: chk.text, ratio: +worst.toFixed(2), threshold, sizePx: +size.toFixed(1), weight, surface: path, fg: hex(fg), bg: hex(worstBg) });
      }
    }
  }
  failures.sort((a, b) => a.ratio - b.ratio);

  /* ---- Horizontaler Overflow ---- */
  const docEl = document.documentElement, bodyEl = document.body;
  const rootOverflow = Math.max(docEl.scrollWidth - docEl.clientWidth, bodyEl.scrollWidth - bodyEl.clientWidth);
  const offenders = [];
  const vw = window.innerWidth;
  const scanRoots = [document.body];
  if (root !== document.body) scanRoots.push(root);
  const seen = new Set();
  for (const sr of scanRoots) {
    for (const el of sr.querySelectorAll('*')) {
      if (seen.has(el)) continue; seen.add(el);
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'SVG' || tag === 'USE' || tag === 'PATH') continue;
      if (el.closest('.sr-only') || el.closest('.atmos')) continue; // dekorative, vom Canvas geclippte Orbs
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.right <= vw + 1 && r.left >= -1) continue;
      // In beabsichtigten horizontalen Scroll-Containern (code-out, tabs, pal-list) erlaubt:
      let inScroller = false;
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === 'auto' || ox === 'scroll') { inScroller = true; break; }
      }
      if (inScroller) continue;
      if (offenders.length < 12) offenders.push({ el: tag.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), left: +r.left.toFixed(1), right: +r.right.toFixed(1), vw });
    }
  }

  /* ---- Touch-Targets ---- */
  const touch = { required: isMobile, checked: 0, violations: [] };
  if (isMobile) {
    const sel = 'button, a[href], input:not([type="hidden"]), textarea, select, [role="button"], [role="switch"], [role="tab"], [role="option"], [role="menuitem"]';
    const els = new Set([...root.querySelectorAll(sel)]);
    if (root.matches && root.matches(sel)) els.add(root);
    // Buttons außerhalb des Scopes (Hintergrund inert) nicht prüfen; Scope begrenzt bereits.
    for (const el of els) {
      if (!isVisible(el)) continue;
      if (el.closest('.sr-only')) continue;
      const cs = getComputedStyle(el);
      if (el.tagName === 'A' && cs.display === 'inline' && el.getAttribute('role') !== 'button') continue; // textuelle Inline-Links
      const r = el.getBoundingClientRect();
      touch.checked++;
      if (r.width < 44 - 0.01 || r.height < 44 - 0.01) {
        const lbl = (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 34);
        touch.violations.push({ el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), label: lbl, w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
      }
    }
  }

  return {
    overflow: { rootOverflowPx: rootOverflow, docScrollWidth: docEl.scrollWidth, docClientWidth: docEl.clientWidth, bodyScrollWidth: bodyEl.scrollWidth, bodyClientWidth: bodyEl.clientWidth, offenders },
    touch,
    contrast: { checked, min: checked ? +minRatio.toFixed(2) : null, minInfo, failures: failures.slice(0, 16), failureCount: failures.length, nodes, indeterminate, indetSamples },
  };
}

/* --------------------------------------------------------------------------
 * Browser-Läufe
 * -------------------------------------------------------------------------- */
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 },
];
const SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];
const SETTINGS_TABS = ['models', 'appearance', 'phrases', 'access', 'plugins'];
const THEMES = ['dark', 'light'];

const launchArgs = ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files'];
const browser = await chromium.launch({ executablePath, headless: true, args: launchArgs });
const browserInfo = { name: 'Google Chrome for Testing', version: browser.version(), headless: true, playwright_core: require('playwright-core/package.json').version, executablePath };

const matrix = [];
const reqLog = { externalRequests: 0, consoleErrors: [], pageErrors: [] };
const touchAgg = { checked: 0, violations: [] };
const contrastAgg = { checked: 0, nodes: 0, indeterminate: 0, indetSamples: [], min: Infinity, minInfo: null, failures: [] };

function attachLog(page) {
  const log = { external: [], consoleErrors: [], pageErrors: [] };
  page.on('request', (r) => { const u = r.url(); if (!/^(file:|data:|blob:|about:)/.test(u)) log.external.push(u); });
  page.on('console', (m) => { if (m.type() === 'error') log.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => log.pageErrors.push(e.message));
  return log;
}

async function loadScreen(context, screen, theme) {
  const page = await context.newPage();
  const log = attachLog(page);
  await page.goto(`${pageUrl}?screen=${screen}&theme=${theme}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForTimeout(140);
  return { page, log };
}

async function audit(page, log, { viewport, theme, screen, scope = 'body', state = 'base' }) {
  const res = await page.evaluate(auditInPage, { S: SCENES[theme].S, isMobile: viewport.width <= 860, scope });
  const externalRequests = log.external.length;
  const consoleErrors = log.consoleErrors.length;
  const pageErrors = log.pageErrors.length;
  reqLog.externalRequests += externalRequests;
  reqLog.consoleErrors.push(...log.consoleErrors);
  reqLog.pageErrors.push(...log.pageErrors);
  log.external.length = 0; log.consoleErrors.length = 0; log.pageErrors.length = 0;

  touchAgg.checked += res.touch.checked;
  for (const v of res.touch.violations) touchAgg.violations.push({ viewport: `${viewport.width}x${viewport.height}`, theme, screen, state, ...v });
  contrastAgg.checked += res.contrast.checked;
  contrastAgg.nodes += res.contrast.nodes;
  contrastAgg.indeterminate += res.contrast.indeterminate;
  for (const s of res.contrast.indetSamples) { if (contrastAgg.indetSamples.length < 16 && !contrastAgg.indetSamples.includes(s)) contrastAgg.indetSamples.push(s); }
  if (res.contrast.min != null && res.contrast.min < contrastAgg.min) { contrastAgg.min = res.contrast.min; contrastAgg.minInfo = { viewport: `${viewport.width}x${viewport.height}`, theme, screen, state, ...res.contrast.minInfo }; }
  for (const f of res.contrast.failures) contrastAgg.failures.push({ viewport: `${viewport.width}x${viewport.height}`, theme, screen, state, ...f });

  const entry = {
    viewport: `${viewport.width}x${viewport.height}`, viewportName: viewport.name, theme, screen, state, scope,
    externalRequests, consoleErrors, pageErrors,
    overflow: { rootOverflowPx: res.overflow.rootOverflowPx, offenders: res.overflow.offenders },
    touch: res.touch,
    contrast: res.contrast,
  };
  matrix.push(entry);
  return entry;
}

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    // Messkontext mit prefers-reduced-motion: reduce → Animationen/Transitions aus (0s, animation-name none),
    // damit exakt der stabile Endzustand gemessen wird (keine Mid-Transition-/Mid-Animation-Werte im Headless-Renderer).
    // Der Default-Motion-Pfad (220/320/420 ms, Drift-Orbs) wird separat im prefers-reduced-motion-Check geprüft.
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    for (const screen of SCREENS) {
      const { page, log } = await loadScreen(context, screen, theme);
      await audit(page, log, { viewport, theme, screen, scope: screen === 'settings' ? '.settings-layer' : 'body' });

      if (screen === 'settings') {
        for (const tab of SETTINGS_TABS.filter((t) => t !== 'models')) {
          await page.click(`[data-tab="${tab}"]`);
          await page.waitForTimeout(90);
          await audit(page, log, { viewport, theme, screen, scope: '.settings-layer', state: `tab:${tab}` });
        }
      }
      if (screen === 'chat') {
        if (viewport.width <= 860) {
          await page.click('#facts-toggle');
          await page.waitForTimeout(90);
          await audit(page, log, { viewport, theme, screen, scope: '#facts-sheet', state: 'facts-sheet' });
          await page.keyboard.press('Escape');
          await page.waitForTimeout(90);
        }
        await page.keyboard.press('Control+K');
        await page.waitForTimeout(90);
        await audit(page, log, { viewport, theme, screen, scope: '#palette-overlay .palette', state: 'command-palette' });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(90);
      }
      if (screen === 'calendar') {
        await page.click('.event-row');
        await page.waitForTimeout(90);
        await audit(page, log, { viewport, theme, screen, scope: '#event-overlay .modal', state: 'event-dialog' });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(90);
      }
      await page.close();
    }
    await context.close();
  }
}

/* --------------------------------------------------------------------------
 * prefers-reduced-motion (emuliert) + html.reduce-motion (Settings-Schalter)
 * -------------------------------------------------------------------------- */
const rmChecks = [];
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const { page, log } = await loadScreen(context, 'chat', 'dark');
  const r = await page.evaluate(() => {
    const orb = document.querySelector('.orb');
    const orbCs = getComputedStyle(orb);
    const samples = ['.dock-btn', '.chip-btn', '.composer', '.tool-head', '.panel'];
    const trans = {};
    for (const sel of samples) { const el = document.querySelector(sel); const cs = getComputedStyle(el); trans[sel] = `${cs.transitionDuration}|${cs.animationName}`; }
    return { mq: matchMedia('(prefers-reduced-motion: reduce)').matches, orbAnimation: orbCs.animationName, orbDuration: orbCs.animationDuration, trans };
  });
  rmChecks.push({ id: 'prefers-reduced-motion', pass: r.mq && r.orbAnimation === 'none' && Object.values(r.trans).every((v) => /^0s(, 0s)*\|none$/.test(v)), details: r });
  // Bedienbarkeit ohne Motion: Navigation via Dock funktioniert weiterhin
  await page.click('.dock [data-nav="calendar"]');
  await page.waitForTimeout(120);
  const navOk = await page.evaluate(() => document.body.dataset.screen === 'calendar');
  rmChecks.push({ id: 'reduced-motion-navigation', pass: navOk, details: { screen: await page.evaluate(() => document.body.dataset.screen) } });
  reqLog.consoleErrors.push(...log.consoleErrors); reqLog.pageErrors.push(...log.pageErrors); reqLog.externalRequests += log.external.length;
  await context.close();
  // Gegenprobe Default-Motion: Tokens 220/320/420 ms, Drift-Orbs und panelRise aktiv
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  const dpage = await dctx.newPage();
  const dlog = attachLog(dpage);
  await dpage.goto(`${pageUrl}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await dpage.evaluate(() => document.fonts.ready); await dpage.waitForTimeout(120);
  const dm = await dpage.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const orb = getComputedStyle(document.querySelector('.orb'));
    const child = getComputedStyle(document.querySelector('.screen.is-active > *'));
    const dockBtn = getComputedStyle(document.querySelector('.dock-btn'));
    const layer = getComputedStyle(document.querySelector('.settings-layer'));
    return {
      mqReduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
      tokens: { fast: root.getPropertyValue('--t-fast').trim(), mid: root.getPropertyValue('--t-med').trim(), slow: root.getPropertyValue('--t-slow').trim(), ease: root.getPropertyValue('--ease').trim() },
      orbAnimation: orb.animationName, orbDuration: orb.animationDuration,
      panelAnimation: child.animationName, panelDuration: child.animationDuration,
      dockTransition: dockBtn.transitionDuration, settingsTransition: layer.transitionDuration,
    };
  });
  const dmPass = dm.mqReduce === false && dm.tokens.fast === '220ms' && dm.tokens.mid === '320ms' && dm.tokens.slow === '420ms' && dm.tokens.ease.replace(/\s+/g, '') === 'cubic-bezier(.16,1,.3,1)' && dm.orbAnimation.startsWith('drift') && dm.panelAnimation === 'panelRise' && dm.panelDuration === '0.42s' && /0\.22s/.test(dm.dockTransition) && /0\.42s/.test(dm.settingsTransition) && /0\.32s/.test(dm.settingsTransition);
  rmChecks.push({ id: 'default-motion-active', pass: dmPass, details: dm });
  reqLog.consoleErrors.push(...dlog.consoleErrors); reqLog.pageErrors.push(...dlog.pageErrors); reqLog.externalRequests += dlog.external.length;
  await dctx.close();
}

/* --------------------------------------------------------------------------
 * Interaktionen (Click-Dummy)
 * -------------------------------------------------------------------------- */
const interactions = [];
const interLog = { consoleErrors: [], pageErrors: [], external: [] };
function pushInteraction(id, pass, details) { interactions.push({ id, pass: !!pass, details }); }

async function newInterContext(viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = attachLog(page);
  return { ctx, page, log };
}
function collectInterLog(log) { interLog.consoleErrors.push(...log.consoleErrors); interLog.pageErrors.push(...log.pageErrors); interLog.external.push(...log.external); }
// Wartet auf zwei echte Render-Frames (rAF wird im Headless bei teuren Blur-Frames gedrosselt).
async function raf(page) { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))); }

{
  // Desktop: Theme-Toggle, Palette, Composer, Settings-Flow, reduce-motion-Schalter, Fokus sichtbar
  const { ctx, page, log } = await newInterContext();
  await page.goto(`${pageUrl}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // 1) Theme-Toggle
  const t0 = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('#theme-toggle'); await page.waitForTimeout(120);
  const t1 = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('#theme-toggle'); await page.waitForTimeout(120);
  const t2 = await page.evaluate(() => document.documentElement.dataset.theme);
  pushInteraction('theme-toggle', t0 === 'dark' && t1 === 'light' && t2 === 'dark', { sequence: [t0, t1, t2] });
  // 2) Command-Palette per Control+K, Filter, Escape
  await page.keyboard.press('Control+K'); await page.waitForTimeout(160);
  const palOpen = await page.evaluate(() => { const o = document.querySelector('#palette-overlay'); return !!o && !o.hidden && o.classList.contains('open') && document.activeElement && document.activeElement.id === 'palette-input'; });
  await page.keyboard.type('kalender'); await page.waitForTimeout(140);
  const palFiltered = await page.evaluate(() => { const items = [...document.querySelectorAll('#palette-list .pal-item')]; return { count: items.length, labels: items.map((i) => i.textContent.trim().replace(/\s+/g, ' ').slice(0, 48)) }; });
  await page.keyboard.press('Escape'); await page.waitForTimeout(420);
  const palClosed = await page.evaluate(() => document.querySelector('#palette-overlay').hidden === true && !document.querySelector('#palette-overlay').classList.contains('open'));
  pushInteraction('command-palette', palOpen && palFiltered.count >= 1 && palFiltered.count <= 4 && palClosed, { openedWithFocus: palOpen, filtered: palFiltered, closedOnEscape: palClosed });
  // 3) Composer: Enter sendet Nachricht
  const before = await page.evaluate(() => document.querySelectorAll('.bubble-user').length);
  await page.fill('#composer-input', 'Bitte Fokus sichtbar prüfen.');
  await page.press('#composer-input', 'Enter'); await page.waitForTimeout(180);
  const after = await page.evaluate(() => { const b = [...document.querySelectorAll('.bubble-user')]; return { count: b.length, last: b[b.length - 1].textContent.trim(), cleared: document.querySelector('#composer-input').value === '' }; });
  pushInteraction('composer-send', after.count === before + 1 && after.last.includes('Fokus sichtbar') && after.cleared, { before, after });
  // 4) Settings Flow via Dock, Fokus, Tab, Phrase, Schließen mit Fokus-Rückgabe
  await page.click('.dock [data-nav="settings"]'); await page.waitForTimeout(80); await raf(page);
  const s1 = await page.evaluate(() => ({ screen: document.body.dataset.screen, focusInside: document.querySelector('.settings-layer').contains(document.activeElement), dialog: document.querySelector('.settings-layer').getAttribute('role') }));
  await page.click('[data-tab="phrases"]'); await page.waitForTimeout(140);
  const phraseBefore = await page.evaluate(() => document.querySelectorAll('.phrase-row').length);
  await page.click('#add-phrase'); await page.waitForTimeout(120);
  const phraseAfter = await page.evaluate(() => ({ rows: document.querySelectorAll('.phrase-row').length, panelActive: document.querySelector('#panel-phrases').classList.contains('is-active') }));
  await page.click('#settings-close'); await page.waitForTimeout(80); await raf(page);
  const s2 = await page.evaluate(() => ({ screen: document.body.dataset.screen, focusBackOnDock: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.dock [data-nav]')), focusNav: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.nav : null, settingsOpen: document.querySelector('.settings-layer').classList.contains('open') }));
  pushInteraction('settings-slideover-flow', s1.screen === 'settings' && s1.focusInside && phraseAfter.rows === phraseBefore + 1 && phraseAfter.panelActive && s2.screen === 'chat' && s2.focusBackOnDock && s2.focusNav === 'chat' && !s2.settingsOpen, { opened: s1, phrases: { before: phraseBefore, after: phraseAfter }, closed: s2 });
  // 5) reduce-motion-Schalter in Settings
  await page.click('.dock [data-nav="settings"]'); await page.waitForTimeout(380);
  await page.click('[data-tab="appearance"]'); await page.waitForTimeout(160);
  await page.click('[data-switch="reduce"]'); await page.waitForTimeout(120);
  const rmOn = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('reduce-motion'), orb: getComputedStyle(document.querySelector('.orb')).animationName }));
  await page.click('[data-switch="reduce"]'); await page.waitForTimeout(120);
  const rmOff = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('reduce-motion'), orb: getComputedStyle(document.querySelector('.orb')).animationName }));
  await page.click('#settings-close'); await page.waitForTimeout(200);
  pushInteraction('reduce-motion-switch', rmOn.cls && rmOn.orb === 'none' && !rmOff.cls && rmOff.orb !== 'none', { on: rmOn, off: rmOff });
  // 6) :focus-visible sichtbar (Tastaturfokus)
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Tab'); await page.waitForTimeout(80);
  const fv = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); return { tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '', aria: el.getAttribute('aria-label'), fv: el.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor }; });
  pushInteraction('focus-visible', fv.fv && fv.outlineStyle !== 'none' && parseFloat(fv.outlineWidth) >= 2, fv);
  collectInterLog(log);
  await ctx.close();
}

{
  // Kalender: Tagesauswahl, Event-Dialog (Fokus + Escape + Rückgabe), Heute, Termin speichern
  const { ctx, page, log } = await newInterContext();
  await page.goto(`${pageUrl}?screen=calendar&theme=dark`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(280);
  const gridCount = await page.evaluate(() => document.querySelectorAll('#cal-grid .day').length);
  await page.click('.day[data-date="2026-12-15"]'); await page.waitForTimeout(120);
  const d1 = await page.evaluate(() => ({ title: document.querySelector('#day-title').textContent.trim(), pressed: document.querySelector('.day[data-date="2026-12-15"]').getAttribute('aria-pressed'), selectedCount: document.querySelectorAll('.day.selected').length }));
  await page.click('.event-row'); await page.waitForTimeout(340);
  const o1 = await page.evaluate(() => { const o = document.querySelector('#event-overlay'); return { open: !o.hidden && o.classList.contains('open'), focusInside: o.contains(document.activeElement), title: document.querySelector('#event-title').textContent.trim() }; });
  await page.keyboard.press('Escape'); await page.waitForTimeout(420);
  const o2 = await page.evaluate(() => { const o = document.querySelector('#event-overlay'); return { closed: o.hidden, focusOnRow: !!document.activeElement && document.activeElement.classList.contains('event-row') }; });
  await page.click('#cal-today-btn'); await page.waitForTimeout(140);
  const d2 = await page.evaluate(() => ({ title: document.querySelector('#day-title').textContent.trim(), todayPressed: document.querySelector('.day[data-date="2026-12-21"]').getAttribute('aria-pressed') }));
  await page.click('.page-actions [data-new-event]'); await page.waitForTimeout(320);
  const newOpen = await page.evaluate(() => !document.querySelector('#event-overlay').hidden);
  await page.fill('#ev-title', 'Testtermin Review');
  await page.click('.cal-pick[data-cal="coral"]'); await page.waitForTimeout(60);
  const calPicked = await page.evaluate(() => document.querySelector('.cal-pick[data-cal="coral"]').getAttribute('aria-pressed'));
  await page.click('#event-save'); await page.waitForTimeout(420);
  const saved = await page.evaluate(() => ({ closed: document.querySelector('#event-overlay').hidden, toastShown: document.querySelector('#toast').classList.contains('show'), toastText: document.querySelector('#toast').textContent.trim().slice(0, 60) }));
  pushInteraction('calendar-flow', gridCount === 42 && d1.title.includes('15') && d1.pressed === 'true' && d1.selectedCount === 1 && o1.open && o1.focusInside && o2.closed && o2.focusOnRow && d2.title.includes('21') && d2.todayPressed === 'true' && newOpen && calPicked === 'true' && saved.closed && saved.toastShown, { gridCount, day15: d1, dialogOpen: o1, dialogClosed: o2, today: d2, newOpen, calPicked, saved });
  collectInterLog(log);
  await ctx.close();
}

{
  // Mobil: Facts-Sheet (Fokus, Escape, Rückgabe), Theme-Toggle rund, Tab-Navigation
  const { ctx, page, log } = await newInterContext({ width: 390, height: 844 });
  await page.goto(`${pageUrl}?screen=chat&theme=dark`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(280);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // Sheet-Visibility wechselt ohne 360ms-Transition (Headless-Frame-Drosselung)
  await page.click('#facts-toggle'); await page.waitForTimeout(200);
  const f1 = await page.evaluate(() => ({ open: document.body.classList.contains('facts-open'), expanded: document.querySelector('#facts-toggle').getAttribute('aria-expanded'), focusInside: document.querySelector('#facts-sheet').contains(document.activeElement), visible: getComputedStyle(document.querySelector('#facts-sheet')).visibility === 'visible' }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(140);
  const f2 = await page.evaluate(() => ({ open: document.body.classList.contains('facts-open'), expanded: document.querySelector('#facts-toggle').getAttribute('aria-expanded'), focusBack: document.activeElement === document.querySelector('#facts-toggle'), hidden: getComputedStyle(document.querySelector('#facts-sheet')).visibility === 'hidden' }));
  pushInteraction('mobile-facts-sheet', f1.open && f1.expanded === 'true' && f1.focusInside && f1.visible && !f2.open && f2.expanded === 'false' && f2.focusBack && f2.hidden, { opened: f1, closed: f2 });
  // Dock-Navigation mobil
  await page.click('.dock [data-nav="calendar"]'); await page.waitForTimeout(220);
  const screenAfter = await page.evaluate(() => ({ screen: document.body.dataset.screen, active: document.querySelector('.dock [data-nav="calendar"]').getAttribute('aria-current'), title: document.querySelector('.screen[data-view="calendar"] h1').textContent.trim() }));
  pushInteraction('mobile-dock-nav', screenAfter.screen === 'calendar' && screenAfter.active === 'page' && screenAfter.title === 'Kalender', screenAfter);
  // Mobile Kalender: Tag wählen, Tag-Karte im Viewport
  const dayVisible = await page.evaluate(() => { const r = document.querySelector('.day-plate').getBoundingClientRect(); return { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), vh: innerHeight, fullyVisible: r.top >= 0 && r.bottom <= innerHeight }; });
  await page.click('.day[data-date="2026-12-15"]'); await page.waitForTimeout(140);
  const day15 = await page.evaluate(() => document.querySelector('#day-title').textContent.trim());
  pushInteraction('mobile-calendar-day', dayVisible.fullyVisible && day15.includes('15'), { dayPlate: dayVisible, titleAfterSelect: day15 });
  // Mobile Nav: FAB verdeckt am Listenende keine Sitzungszeile (Bottom-Padding)
  await page.goto(`${pageUrl}?screen=nav&theme=dark`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(220);
  const fabClr = await page.evaluate(() => {
    const sc = document.querySelector('.screen.is-active');
    sc.scrollTop = sc.scrollHeight;
    const rows = [...sc.querySelectorAll('.session-row')];
    const last = rows[rows.length - 1].getBoundingClientRect();
    const fab = sc.querySelector('.fab').getBoundingClientRect();
    const overlap = !(last.right <= fab.left || last.left >= fab.right || last.bottom <= fab.top || last.top >= fab.bottom);
    return { scrollTop: Math.round(sc.scrollTop), maxScroll: Math.round(sc.scrollHeight - sc.clientHeight), lastBottom: +last.bottom.toFixed(1), fabTop: +fab.top.toFixed(1), overlap, overlapAreaPx: overlap ? Math.round(Math.min(last.right, fab.right) - Math.max(last.left, fab.left)) + 'x' + Math.round(Math.min(last.bottom, fab.bottom) - Math.max(last.top, fab.top)) : '0x0' };
  });
  pushInteraction('mobile-nav-fab-clearance', fabClr.maxScroll > 0 && !fabClr.overlap && fabClr.lastBottom <= fabClr.fabTop, fabClr);
  // Login: Passwort anzeigen + Submit
  await page.goto(`${pageUrl}?screen=login&theme=dark`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  await page.click('[data-pw-toggle="login-pw"]'); await page.waitForTimeout(80);
  const pwToggled = await page.evaluate(() => ({ type: document.querySelector('#login-pw').type, pressed: document.querySelector('[data-pw-toggle="login-pw"]').getAttribute('aria-pressed') }));
  await page.click('#login-form button[type="submit"]'); await page.waitForTimeout(260);
  const loginSubmitted = await page.evaluate(() => ({ toast: document.querySelector('#toast').classList.contains('show'), text: document.querySelector('#toast').textContent.trim().slice(0, 50) }));
  pushInteraction('login-flow', pwToggled.type === 'text' && pwToggled.pressed === 'true' && loginSubmitted.toast, { pwToggled, loginSubmitted });
  collectInterLog(log);
  await ctx.close();
}

await browser.close();

/* --------------------------------------------------------------------------
 * PNG + Manifest
 * -------------------------------------------------------------------------- */
const manifestPath = path.join(here, 'manifest.json');
const pngDir = path.join(here, 'png');
const pngChecks = { manifestPresent: fs.existsSync(manifestPath), count: 0, problems: [], images: [] };
if (pngChecks.manifestPresent) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const expected = [
    'desktop-chat-dark.png', 'desktop-chat-light.png', 'desktop-nav-dark.png', 'desktop-nav-light.png',
    'desktop-calendar-dark.png', 'desktop-calendar-light.png', 'desktop-settings-dark.png', 'desktop-settings-light.png',
    'desktop-login-dark.png', 'desktop-login-light.png', 'mobile-chat-dark.png', 'mobile-chat-light.png',
    'mobile-calendar-dark.png', 'mobile-calendar-light.png',
  ];
  const files = (manifest.images || []).map((i) => i.file);
  for (const f of expected) if (!files.includes(f)) pngChecks.problems.push(`manifest fehlt: ${f}`);
  for (const img of manifest.images || []) {
    const p = path.join(pngDir, img.file);
    if (!fs.existsSync(p)) { pngChecks.problems.push(`Datei fehlt: ${img.file}`); continue; }
    const buf = fs.readFileSync(p);
    const sigOk = buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    const expW = img.viewport === 'desktop' ? 1440 : 390, expH = img.viewport === 'desktop' ? 900 : 844;
    const entry = { file: img.file, screen: img.screen, viewport: img.viewport, theme: img.theme, width: w, height: h, bytes: buf.length, sigOk, description: !!img.description };
    pngChecks.images.push(entry);
    pngChecks.count++;
    if (!sigOk) pngChecks.problems.push(`kein PNG: ${img.file}`);
    if (w !== img.width || h !== img.height) pngChecks.problems.push(`Maße weichen von manifest ab: ${img.file} ${w}x${h} vs ${img.width}x${img.height}`);
    if (w !== expW || h !== expH) pngChecks.problems.push(`Maße weichen von Viewport ab: ${img.file} ${w}x${h} (erwartet ${expW}x${expH})`);
    if (buf.length !== img.bytes) pngChecks.problems.push(`Bytes weichen ab: ${img.file}`);
    if (!img.description) pngChecks.problems.push(`Beschreibung fehlt: ${img.file}`);
  }
  for (const k of ['slug', 'name', 'paradigm', 'thesis']) if (!manifest[k]) pngChecks.problems.push(`manifest.${k} fehlt`);
  if (manifest.slug !== 'studio-noir') pngChecks.problems.push('manifest.slug != studio-noir');
  if (pngChecks.count !== expected.length) pngChecks.problems.push(`PNG-Anzahl ${pngChecks.count} != ${expected.length}`);
  const extra = fs.readdirSync(pngDir).filter((f) => f.endsWith('.png') && !files.includes(f));
  if (extra.length) pngChecks.problems.push(`Zusätzliche PNGs: ${extra.join(', ')}`);
} else {
  pngChecks.problems.push('manifest.json fehlt');
}

/* --------------------------------------------------------------------------
 * Checks zusammensetzen + checks.json schreiben
 * -------------------------------------------------------------------------- */
const derived = derivedPairs();
const matrixExternal = matrix.reduce((a, m) => a + m.externalRequests, 0);
const matrixConsole = matrix.reduce((a, m) => a + m.consoleErrors, 0);
const matrixPageErrors = matrix.reduce((a, m) => a + m.pageErrors, 0);
const overflowEntries = matrix.filter((m) => m.overflow.rootOverflowPx > 0 || m.overflow.offenders.length > 0);
const touchFailStates = matrix.filter((m) => m.touch.required && m.touch.violations.length > 0);
const contrastFailStates = matrix.filter((m) => m.contrast.failures.length > 0);
const derivedFailures = derived.filter((d) => !d.pass);
const interFailures = interactions.filter((i) => !i.pass);
const rmFailures = rmChecks.filter((c) => !c.pass);
const unexpectedLogs = reqLog.consoleErrors.length + reqLog.pageErrors.length + reqLog.externalRequests + interLog.consoleErrors.length + interLog.pageErrors.length + interLog.external.length;
const indetShare = contrastAgg.nodes ? contrastAgg.indeterminate / contrastAgg.nodes : 0;

const checks = [
  { id: 'external-requests', name: 'Externe Requests = 0 (offline, file://)', pass: matrixExternal === 0 && interLog.external.length === 0, details: { matrix: matrixExternal, interactions: interLog.external.length, external: interLog.external.slice(0, 5) } },
  { id: 'console-errors', name: 'Console-Errors = 0', pass: matrixConsole === 0 && interLog.consoleErrors.length === 0 && reqLog.consoleErrors.length === 0, details: { matrix: matrixConsole, interactions: interLog.consoleErrors.length, reducedMotion: reqLog.consoleErrors.length, samples: [...reqLog.consoleErrors, ...interLog.consoleErrors].slice(0, 5) } },
  { id: 'page-errors', name: 'Uncaught Page-Errors = 0', pass: matrixPageErrors === 0 && interLog.pageErrors.length === 0 && reqLog.pageErrors.length === 0, details: { matrix: matrixPageErrors, interactions: interLog.pageErrors.length, samples: [...reqLog.pageErrors, ...interLog.pageErrors].slice(0, 5) } },
  { id: 'horizontal-overflow', name: 'Kein horizontales Overflow (1440×900, 1024×768, 390×844 × dark/light, alle Screens + Overlays + Settings-Tabs)', pass: overflowEntries.length === 0, details: { statesChecked: matrix.length, failing: overflowEntries.map((m) => ({ viewport: m.viewport, theme: m.theme, screen: m.screen, state: m.state, rootOverflowPx: m.overflow.rootOverflowPx, offenders: m.overflow.offenders })) } },
  { id: 'touch-targets-mobile', name: 'Mobile Touch-Targets ≥44×44 CSS-px (390×844, alle Screens + Overlays + Tabs; textuelle Inline-Links ausgenommen)', pass: touchAgg.violations.length === 0, details: { checked: touchAgg.checked, required: true, violations: touchAgg.violations, failingStates: touchFailStates.map((m) => `${m.theme}/${m.screen}/${m.state}`) } },
  { id: 'text-contrast-rendered', name: 'Text-Kontrast ≥4.5:1 (große Texte ≥3:1), gemessen an gerenderten Textknoten inkl. Glas-/Soft-Worst-Case; <10 % unbestimmte Trägerflächen', pass: contrastAgg.failures.length === 0 && contrastAgg.checked > 0 && indetShare < 0.10, details: { textNodesChecked: contrastAgg.checked, elementsChecked: contrastAgg.nodes, minRatio: +contrastAgg.min.toFixed(2), min: contrastAgg.minInfo, failureCount: contrastAgg.failures.length, failures: contrastAgg.failures.slice(0, 20), indeterminate: contrastAgg.indeterminate, indeterminateShare: +indetShare.toFixed(4), indeterminateTarget: 0.10, indeterminateSamples: contrastAgg.indetSamples } },
  { id: 'text-contrast-derived-pairs', name: 'Abgeleitete Token-Paare (Glas, Chip, Soft-Stapel, Hover, Akzentgradient, Bubble, Avatar, Menü, Toast) ≥4.5:1', pass: derivedFailures.length === 0, details: { pairsChecked: derived.length, minRatio: Math.min(...derived.map((d) => d.ratio)), failures: derivedFailures } },
  { id: 'prefers-reduced-motion', name: 'prefers-reduced-motion: reduce → Animationen aus, Transitions 0s, Bedienung intakt; Default-Motion 220/320/420 ms aktiv', pass: rmFailures.length === 0, details: rmChecks },
  { id: 'interactions', name: 'Interaktionen des Click-Dummys (Theme, Palette, Composer, Settings, Facts-Sheet, Kalender/Dialog, Login, Fokus)', pass: interFailures.length === 0, details: interactions },
  { id: 'screenshots-manifest', name: 'PNGs vollständig, valide, exakte Maße laut manifest.json (1440×900 / 390×844, 1×)', pass: pngChecks.problems.length === 0 && pngChecks.count === 14, details: { manifest: manifestPath.replace(repoRoot + '/', ''), count: pngChecks.count, dimensions: { desktop: '1440x900', mobile: '390x844' }, problems: pngChecks.problems } },
  { id: 'no-unexpected-log-noise', name: 'Keine unerwarteten Logs in Interaktions-/Reduced-Motion-Läufen', pass: unexpectedLogs === 0, details: { total: unexpectedLogs } },
];

const failedChecks = checks.filter((c) => !c.pass);
const allPass = failedChecks.length === 0;

const report = {
  concept: 'studio-noir',
  generatedAt: new Date().toISOString(),
  browser: browserInfo,
  method: {
    viewports: VIEWPORTS.map((v) => `${v.width}x${v.height}`),
    themes: THEMES,
    screens: SCREENS,
    scopes: 'Basis-Screens + alle Settings-Tabs + Overlays (Command-Palette, Event-Dialog, mobiles Facts-Sheet)',
    contrast: 'Gerenderte Textknoten: computed color vs. worst-case-Hintergrund (Canvas mit Orbs + Glas-Trägerfläche 0.86/0.84 + Sheen dark + Chip/Soft/Code/Menü/Toast-Schichten); große Texte ≥24px oder ≥18.66px bold mit Schwelle 3:1. Hinter Scrim liegende, inerte Canvas-Inhalte werden bei offenen Overlays nicht mitgezählt. Trägerflächen sind solide background-color; Sheen/Blur liegen in ::before-Deko-Ebenen, daher ist der effektive Hintergrund auch per computed style bestimmbar (unbestimmt-Anteil wird zusätzlich gemessen, Ziel <10 %).',
    touch: '390×844: alle sichtbaren interaktiven Elemente im aktiven Scope (button, input, textarea, select, a[href], role=button/switch/tab/option/menuitem); textuelle Inline-Links ausgenommen.',
    png: 'IHDR-Breite/-Höhe und Dateigröße gegen manifest.json und Soll-Viewports geprüft.',
  },
  summary: {
    pass: allPass,
    checksTotal: checks.length,
    checksPassed: checks.length - failedChecks.length,
    checksFailed: failedChecks.length,
    matrixStates: matrix.length,
    textNodesChecked: contrastAgg.checked,
    elementsChecked: contrastAgg.nodes,
    contrastIndeterminate: contrastAgg.indeterminate,
    contrastIndeterminateShare: +indetShare.toFixed(4),
    minContrastRatio: contrastAgg.checked ? +contrastAgg.min.toFixed(2) : null,
    touchTargetsChecked: touchAgg.checked,
    touchTargetViolations: touchAgg.violations.length,
    interactionsPassed: interactions.filter((i) => i.pass).length,
    interactionsTotal: interactions.length,
    derivedPairsMin: Math.min(...derived.map((d) => d.ratio)),
    screenshots: pngChecks.count,
  },
  metrics: {
    externalRequests: matrixExternal + interLog.external.length,
    consoleErrors: matrixConsole + interLog.consoleErrors.length + reqLog.consoleErrors.length,
    pageErrors: matrixPageErrors + interLog.pageErrors.length + reqLog.pageErrors.length,
    horizontalOverflowStates: overflowEntries.length,
    touchTargets: { viewport: '390x844', checked: touchAgg.checked, violations: touchAgg.violations.length, details: touchAgg.violations.slice(0, 30) },
    contrast: { textNodesChecked: contrastAgg.checked, elementsChecked: contrastAgg.nodes, minRatio: contrastAgg.checked ? +contrastAgg.min.toFixed(2) : null, min: contrastAgg.minInfo, failures: contrastAgg.failures.slice(0, 30), failureCount: contrastAgg.failures.length, indeterminate: contrastAgg.indeterminate, indeterminateShare: +indetShare.toFixed(4), indeterminateTarget: 0.10, indeterminateSamples: contrastAgg.indetSamples },
    derivedPairs: { minRatio: Math.min(...derived.map((d) => d.ratio)), failures: derivedFailures },
    reducedMotion: rmChecks,
    interactions: { total: interactions.length, passed: interactions.filter((i) => i.pass).length, results: interactions.map((i) => ({ id: i.id, pass: i.pass })) },
    screenshots: { count: pngChecks.count, problems: pngChecks.problems, images: pngChecks.images },
  },
  checks,
  derivedPairs: derived,
  matrix,
};

fs.writeFileSync(path.join(here, 'checks.json'), JSON.stringify(report, null, 2));

/* Konsole */
for (const c of checks) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id}  ${c.name}`);
console.log(`\nMatrix: ${matrix.length} Zustände | Textknoten: ${contrastAgg.checked} (${contrastAgg.nodes} Elemente, unbestimmt ${contrastAgg.indeterminate} = ${(indetShare * 100).toFixed(2)} %) | min. Kontrast: ${contrastAgg.checked ? contrastAgg.min.toFixed(2) : '-'} | Touch-Targets: ${touchAgg.checked} geprüft, ${touchAgg.violations.length} Verstöße | Interaktionen: ${interactions.filter((i) => i.pass).length}/${interactions.length} | PNGs: ${pngChecks.count}`);
if (contrastAgg.failures.length) console.log('Kontrast-Fehler (Top):', contrastAgg.failures.slice(0, 8));
if (touchAgg.violations.length) console.log('Touch-Verstöße:', touchAgg.violations.slice(0, 12));
if (overflowEntries.length) console.log('Overflow:', overflowEntries.slice(0, 5).map((m) => ({ vp: m.viewport, theme: m.theme, screen: m.screen, state: m.state, root: m.overflow.rootOverflowPx, off: m.overflow.offenders })));
if (!allPass) process.exitCode = 1;
