#!/usr/bin/env node
// Assembles evidence/qa/results.json and evidence/qa/report.md from raw QA runs in
// /tmp/omp-web-reset/qa-scratch/raw-<slug>.json and raw-gallery.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const scratchDir = '/tmp/omp-web-reset/qa-scratch';
const outDir = here;
const SLUGS = ['atelier', 'kommandobruecke', 'studio-noir', 'broadsheet', 'mosaik', 'kairos'];
const SLUG_LABEL = {
  atelier: 'atelier', kommandobruecke: 'kommandobruecke', 'studio-noir': 'studio-noir',
  broadsheet: 'broadsheet', mosaik: 'mosaik', kairos: 'kairos',
};
const CRITERIA = [
  ['files', 'Pflichtdateien'],
  ['png', 'PNG-Set'],
  ['offline', 'Offline'],
  ['errors', '0 Errors'],
  ['overflow', 'Kein Overflow'],
  ['touch', 'Touch ≥44px'],
  ['contrast', 'Kontrast (DOM)'],
  ['tokenPairs', 'Token-Paare'],
  ['focus', 'Tab-Fokus'],
  ['motion', 'Reduced Motion'],
  ['overlayA11y', 'Overlay-A11y'],
  ['layout', 'Layout-Stichprobe'],
];

function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' '); }
function fmtBytes(n) { if (!n && n !== 0) return '—'; return n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} KB`; }
function pct(n, d) { return d ? `${Math.round((n / d) * 100)}%` : '—'; }
function readRaw(name) {
  try { return JSON.parse(fs.readFileSync(path.join(scratchDir, name), 'utf8')); } catch { return null; }
}
function listBlock(arr, fmt, limit = 15) {
  if (!arr || !arr.length) return '_keine_';
  const rows = arr.slice(0, limit).map((x) => '- ' + fmt(x));
  if (arr.length > limit) rows.push(`- … +${arr.length - limit} weitere`);
  return rows.join('\n');
}

// ---------- color/math helpers for divergence ----------
function hexToRgb(hex) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function colorDist(a, b) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  if (!ca || !cb) return 0.35;
  const d = Math.sqrt(((ca[0] - cb[0]) ** 2 + (ca[1] - cb[1]) ** 2 + (ca[2] - cb[2]) ** 2) / 3) / 255;
  return d;
}
function lumOf(hex) {
  const c = hexToRgb(hex);
  if (!c) return 0.5;
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function genClass(fam) {
  // strip generic sans-serif first: it contains the substring "serif" and must not classify as serif
  const f = String(fam || '').toLowerCase().replace(/sans-serif/g, '');
  if (/mono|courier|consolas|menlo|doto|geist\s*mono|space\s*mono/i.test(f)) return 'mono';
  if (/serif|times|georgia|garamond|playfair|fraunces|lora|newsreader|instrument|editorial|p052|palatino/i.test(f)) return 'serif';
  return 'sans';
}
function stopTokens(text) {
  const stop = new Set(['dass', 'eine', 'einer', 'eines', 'einen', 'nicht', 'oder', 'aber', 'auch', 'sich', 'wird', 'werden', 'sind', 'sein', 'seine', 'mit', 'von', 'vom', 'zum', 'zur', 'auf', 'aus', 'dem', 'den', 'der', 'die', 'das', 'des', 'für', 'über', 'unter', 'durch', 'bei', 'als', 'wie', 'ein', 'the', 'and', 'or', 'with', 'from', 'into', 'that', 'this', 'for', 'deren', 'dessen', 'statt', 'ohne', 'jede', 'jeder', 'jedes', 'alle', 'alles', 'mehr', 'sehr', 'kann', 'muss', 'soll', 'wird', 'design', 'konzept', 'interface', 'oberfläche', 'nutzer', 'screen', 'screens', 'dark', 'light', 'farben', 'typografie', 'layout', 'mobile', 'desktop', 'ansichten', 'mockups']);
  return new Set(String(text || '').toLowerCase().replace(/[^a-zäöüß0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !stop.has(w)).slice(0, 80));
}

function summarizeStyle(raw) {
  const dark = raw.styleSample && raw.styleSample.dark;
  const light = raw.styleSample && raw.styleSample.light;
  if (!dark) return null;
  const fontFamily = (s) => (s && s.fonts && s.fonts.body && s.fonts.body.fontFamily) || '';
  const firstFont = (fam) => String(fam || '').split(',')[0].trim().replace(/^["']|["']$/g, '');
  const fontList = (fam) => String(fam || '').split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  const bodyFonts = fontList(fontFamily(dark));
  const h1Fonts = fontList((dark.fonts && dark.fonts.h1 && dark.fonts.h1.fontFamily) || '');
  const pickBg = (s) => {
    if (!s) return null;
    if (s.bodyBgAlpha > 0.5) return s.bodyBg;
    if (s.htmlBgAlpha > 0.5) return s.htmlBg;
    return (s.bgColors && s.bgColors[0] && s.bgColors[0].hex) || null;
  };
  const pickText = (s) => (s && s.textColors && s.textColors[0] && s.textColors[0].hex) || null;
  const pickAccent = (s) => (s && s.accentColors && s.accentColors[0] && s.accentColors[0].hex) || null;
  const radiusBuckets = () => {
    const map = { zero: 0, small: 0, medium: 0, large: 0, xlarge: 0, pill: 0 };
    const all = [...(dark.radii || []), ...((light && light.radii) || [])];
    let weightedSum = 0, weightedN = 0;
    for (const r of all) {
      const px = parseFloat(r.hex);
      const c = r.count || 0;
      if (Number.isNaN(px)) continue;
      weightedSum += px * c; weightedN += c;
      if (px < 0.5) map.zero += c;
      else if (px < 6) map.small += c;
      else if (px < 12) map.medium += c;
      else if (px < 24) map.large += c;
      else if (px < 100) map.xlarge += c;
      else map.pill += c;
    }
    const total = Object.values(map).reduce((a, b) => a + b, 0) || 1;
    const norm = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, +(v / total).toFixed(3)]));
    return { buckets: norm, top: (dark.radii || []).slice(0, 5).map((r) => ({ px: parseFloat(r.hex), count: r.count })), meanPx: weightedN ? +(weightedSum / weightedN).toFixed(1) : null };
  };
  const navClass = (s) => {
    const lm = s && s.landmarks ? s.landmarks : {};
    const cand = [lm.aside, lm['[role="complementary"]'], lm.nav, lm['[role="navigation"]'], lm.header, lm['[role="banner"]']].filter(Boolean);
    for (const r of cand) {
      if (r.w < 10 || r.h < 10) continue;
      if (r.x <= 80 && r.w <= 200 && r.h >= 250) return 'rail-left';
      if (r.x <= 300 && r.w <= 460 && r.h >= 300) return 'sidebar-left';
      if (r.y <= 80 && r.w >= 600 && r.h <= 160) return 'topbar';
      if (r.y >= 600 && r.w >= 250 && r.h <= 160) return 'bottombar';
    }
    return 'other';
  };
  const counts = dark.counts || {};
  const displayVarFam = (dark.vars && (dark.vars['--font-display'] || dark.vars['--font-heading'] || dark.vars['--font-serif'])) || '';
  const h1FamRaw = (dark.fonts && dark.fonts.h1 && dark.fonts.h1.fontFamily) || '';
  return {
    fonts: {
      body: bodyFonts, h1: h1Fonts, bodyPrimary: firstFont(fontFamily(dark)),
      h1Primary: firstFont(h1FamRaw),
      displayVarPrimary: firstFont(displayVarFam) || null,
      bodySize: dark.fonts && dark.fonts.body && dark.fonts.body.fontSize,
      h1Size: dark.fonts && dark.fonts.h1 && dark.fonts.h1.fontSize,
      h1SizePx: parseFloat(dark.fonts && dark.fonts.h1 && dark.fonts.h1.fontSize) || null,
      bodyClass: genClass(bodyFonts.join(',')),
      h1Class: genClass(h1FamRaw),
      displayClass: genClass(`${h1FamRaw}, ${displayVarFam}`),
      buttonSize: dark.fonts && dark.fonts.button && dark.fonts.button.fontSize,
    },
    darkBg: pickBg(dark), lightBg: pickBg(light),
    darkText: pickText(dark), lightText: pickText(light),
    darkAccent: pickAccent(dark), lightAccent: pickAccent(light),
    darkSurfaces: (dark.bgColors || []).slice(0, 5).map((x) => x.hex),
    lightSurfaces: ((light && light.bgColors) || []).slice(0, 5).map((x) => x.hex),
    radii: radiusBuckets(),
    shadowsCount: dark.shadowsCount || 0,
    borderedCount: dark.borderedCount || 0,
    navClass: navClass(dark),
    landmarks: dark.landmarks || {},
    counts,
    density: counts.elements ? +((counts.textLength || 0) / counts.elements).toFixed(1) : null,
    varsSample: Object.fromEntries(Object.entries(dark.vars || {}).filter(([k]) => /accent|primary|radius/i.test(k)).slice(0, 8)),
  };
}

function buildDivergence(conceptBySlug) {
  const summaries = {};
  for (const slug of SLUGS) {
    const raw = conceptBySlug[slug];
    if (!raw || !raw.styleSample) continue;
    const st = summarizeStyle(raw);
    if (!st) continue;
    const thesis = raw.conceptSummary ? raw.conceptSummary.thesis : '';
    summaries[slug] = { style: st, thesis, thesisTokens: stopTokens(thesis + ' ' + (raw.conceptSummary?.title || '')) };
  }
  const slugs = Object.keys(summaries);
  const pairs = [];
  for (let i = 0; i < slugs.length; i++) {
    for (let j = i + 1; j < slugs.length; j++) {
      const a = summaries[slugs[i]], b = summaries[slugs[j]];
      const sa = a.style, sb = b.style;
      // palette: accent dominates (all concepts use near-black dark backgrounds); palette alone never triggers skin suspicion
      const dDark = colorDist(sa.darkBg, sb.darkBg);
      const dLight = colorDist(sa.lightBg, sb.lightBg);
      const dAccD = colorDist(sa.darkAccent, sb.darkAccent);
      const dAccL = colorDist(sa.lightAccent, sb.lightAccent);
      const bgSim = 1 - Math.min(1, (dDark * 2 + dLight * 2) / 2);
      const accSim = 1 - Math.min(1, (dAccD + dAccL) / 2);
      const palette = +(0.3 * bgSim + 0.7 * accSim).toFixed(3);
      // display typography: H1/display font + class + scale; shared neutral body font (Inter/system-ui) is NOT a similarity signal
      const neutralFamily = new Set(['inter', 'system-ui', 'sans-serif', 'arial', 'helvetica', 'helvetica neue', '-apple-system', 'segoe ui', 'roboto', 'ui-sans-serif', '']);
      const famA = String(sa.fonts.h1Primary || '').trim().toLowerCase();
      const famB = String(sb.fonts.h1Primary || '').trim().toLowerCase();
      const varA = String(sa.fonts.displayVarPrimary || '').trim().toLowerCase();
      const varB = String(sb.fonts.displayVarPrimary || '').trim().toLowerCase();
      const sameNonGeneric = (x, y) => !!(x && y && x === y && !neutralFamily.has(x));
      let typography = 0;
      const typoReasons = [];
      if (sameNonGeneric(famA, famB)) { typography = 0.9; typoReasons.push(`gleiche H1-/Display-Schrift (${sa.fonts.h1Primary})`); }
      else if (sameNonGeneric(varA, varB)) { typography = Math.max(typography, 0.9); typoReasons.push(`gleiche Display-Schrift (${sa.fonts.displayVarPrimary})`); }
      if (sa.fonts.displayClass === sb.fonts.displayClass) {
        if (!typography) typography = (neutralFamily.has(famA) && neutralFamily.has(famB)) ? 0.25 : 0.45;
      } else if (!typography) typography = 0.05;
      if (sa.fonts.h1SizePx && sb.fonts.h1SizePx) {
        const sr = Math.min(sa.fonts.h1SizePx, sb.fonts.h1SizePx) / Math.max(sa.fonts.h1SizePx, sb.fonts.h1SizePx);
        if (sr >= 0.85) { typography = Math.min(1, typography + 0.2); if (typography >= 0.6) typoReasons.push(`ähnliche H1-Skala (${sa.fonts.h1SizePx}px / ${sb.fonts.h1SizePx}px)`); }
        else if (sr >= 0.65) typography = Math.min(1, typography + 0.1);
      }
      // body font: mono/serif body is a real typographic paradigm difference; shared sans body (Inter) adds nothing
      if (sa.fonts.bodyClass !== sb.fonts.bodyClass) {
        if (sa.fonts.bodyClass !== 'sans' || sb.fonts.bodyClass !== 'sans') typography = Math.max(0, typography - 0.3);
      } else if (sa.fonts.bodyClass === 'mono' || sa.fonts.bodyClass === 'serif') {
        typography = Math.min(1, typography + 0.15);
        typoReasons.push(`gleiche Body-Klasse (${sa.fonts.bodyClass})`);
      }
      typography = +typography.toFixed(3);
      // radii cosine
      const keys = ['zero', 'small', 'medium', 'large', 'xlarge', 'pill'];
      let dot = 0, na = 0, nb = 0;
      for (const k of keys) { dot += (sa.radii.buckets[k] || 0) * (sb.radii.buckets[k] || 0); na += (sa.radii.buckets[k] || 0) ** 2; nb += (sb.radii.buckets[k] || 0) ** 2; }
      const radii = +(dot / (Math.sqrt(na) * Math.sqrt(nb) || 1)).toFixed(3);
      // layout / structure paradigm (nav pattern + density)
      let layout = 0;
      if (sa.navClass === sb.navClass) layout += 0.6;
      const elRatio = sa.counts.elements && sb.counts.elements ? Math.min(sa.counts.elements, sb.counts.elements) / Math.max(sa.counts.elements, sb.counts.elements) : 0.5;
      const densityRatio = sa.counts.textLength && sb.counts.textLength ? Math.min(sa.counts.textLength, sb.counts.textLength) / Math.max(sa.counts.textLength, sb.counts.textLength) : 0.5;
      layout += 0.2 * elRatio + 0.2 * densityRatio;
      layout = +layout.toFixed(3);
      // paradigm text Jaccard overlap; only computed when both CONCEPT.md theses exist (never from empty/missing summaries)
      const bothTheses = a.thesisTokens.size >= 3 && b.thesisTokens.size >= 3;
      let paradigm = null;
      if (bothTheses) {
        const inter = [...a.thesisTokens].filter((t) => b.thesisTokens.has(t)).length;
        const union = new Set([...a.thesisTokens, ...b.thesisTokens]).size || 1;
        paradigm = +(inter / union).toFixed(3);
      }
      const dims = [
        ['displayTypo', typography, 0.32],
        ['layout', layout, 0.30],
        ['palette', palette, 0.14],
        ['radii', radii, 0.10],
      ];
      if (paradigm !== null) dims.push(['paradigm', paradigm, 0.20]);
      const wsum = dims.reduce((acc, d) => acc + d[2], 0);
      const overall = +(dims.reduce((acc, d) => acc + d[1] * d[2], 0) / wsum).toFixed(3);
      const reasons = [];
      const displayClose = typography >= 0.7;
      const layoutClose = layout >= 0.65;
      const paradigmClose = paradigm !== null && paradigm >= 0.25;
      if (displayClose && typoReasons.length) reasons.push(...typoReasons);
      if (layoutClose && sa.navClass === sb.navClass) reasons.push(`gleiches Nav-/Layout-Muster (${sa.navClass})`);
      if (paradigmClose) reasons.push(`These-Überlappung ${paradigm}`);
      if (palette >= 0.75) reasons.push(`ähnliche Palette (BG/Accent-Sim ${palette})`);
      if (radii >= 0.8) reasons.push(`ähnliches Radien-Profil (${radii})`);
      // skin suspicion only on real display-typography + layout/paradigm similarity (palette/radii alone never suffice)
      const skinSuspect = (displayClose && (layoutClose || paradigmClose)) || (layoutClose && paradigmClose) || overall >= 0.78;
      if (skinSuspect && !reasons.length) reasons.push('kombinierte Ähnlichkeit über Schwellwert');
      pairs.push({ a: slugs[i], b: slugs[j], palette, typography, radii, layout, paradigm, overall, skinSuspect, reasons, details: { darkBg: [sa.darkBg, sb.darkBg], lightBg: [sa.lightBg, sb.lightBg], accents: [sa.darkAccent, sb.darkAccent], h1Fonts: [sa.fonts.h1Primary, sb.fonts.h1Primary], displayFonts: [sa.fonts.displayVarPrimary, sb.fonts.displayVarPrimary], bodyFonts: [sa.fonts.bodyPrimary, sb.fonts.bodyPrimary], bodyClasses: [sa.fonts.bodyClass, sb.fonts.bodyClass], nav: [sa.navClass, sb.navClass] } });
    }
  }
  pairs.sort((x, y) => y.overall - x.overall);
  const suspect = pairs.filter((p) => p.skinSuspect);
  return { summaries, pairs, suspectPairs: suspect };
}

// ---------- report generation ----------
function statusCell(v, missing) { if (missing) return '—'; return v ? '**PASS**' : '**FAIL**'; }

function conceptSection(raw) {
  const lines = [];
  const s = raw.runtime && raw.runtime.summary;
  const c = raw.criteria || {};
  const missing = !raw.files || !raw.filesComplete || !s;
  lines.push(`### ${raw.slug}`);
  lines.push('');
  lines.push(`- Validiert: ${raw.validatedAt || '—'} · Dauer: ${raw.durationMs ? (raw.durationMs / 1000).toFixed(1) + ' s' : '—'} · Snapshot: \`${(raw.snapshotHash || '—').slice(0, 12)}\``);
  lines.push(`- Pfad: \`docs/design/2026-12-full-reset/concepts/${raw.slug}/\``);
  if (raw.files) {
    lines.push('');
    lines.push('| Pflichtdatei | Status | Größe | Hinweis |');
    lines.push('|---|---|---|---|');
    lines.push(`| CONCEPT.md | ${raw.files.conceptMd.exists ? 'PASS' : '**FAIL (fehlt)**'} | ${fmtBytes(raw.files.conceptMd.bytes)} | ${raw.files.conceptMd.headings && raw.files.conceptMd.headings.length ? esc(raw.files.conceptMd.headings[0].slice(0, 70)) : '—'} |`);
    lines.push(`| index.html | ${raw.files.indexHtml.exists ? 'PASS' : '**FAIL (fehlt)**'} | ${fmtBytes(raw.files.indexHtml.bytes)} | — |`);
    lines.push(`| manifest.json | ${raw.files.manifest.exists ? (raw.files.manifest.valid ? 'PASS' : '**FAIL (JSON)**') : '**FAIL (fehlt)**'} | ${fmtBytes(raw.files.manifest.bytes)} | ${raw.files.manifest.valid ? 'gültiges JSON' : esc(raw.files.manifest.error || '')} |`);
    lines.push(`| checks.json | ${raw.files.checks.exists ? (raw.files.checks.valid ? 'PASS' : '**FAIL (JSON)**') : '**FAIL (fehlt)**'} | ${fmtBytes(raw.files.checks.bytes)} | ${raw.files.checks.valid ? 'gültiges JSON (nicht als Wahrheit übernommen)' : esc(raw.files.checks.error || '')} |`);
  }
  lines.push('');
  lines.push('| Kriterium | Status | Messwert | Details |');
  lines.push('|---|---|---|---|');
  // files
  lines.push(`| Pflichtdateien | ${statusCell(c.files, false)} | 4/4 vorhanden | JSON-Validität geprüft |`);
  // png
  const png = raw.pngs;
  if (png) {
    const covD = png.coverage.desktopComplete ? '8/8' : `${8 - png.coverage.missingDesktop.length}/8`;
    const covM = png.coverage.mobileComplete ? `4/4 (${png.coverage.mobileOtherComplete ? 'chat + ' + png.coverage.mobileOtherComplete.screen : '—'})` : 'unvollständig';
    lines.push(`| PNG-Set | ${statusCell(c.png, false)} | ${png.count} PNGs (≥12); Desktop ${covD}; Mobil ${covM} | Maße: ${png.dimBad.length} falsch; Größe ≤20 KB: ${png.bytesBad.length}; leer/einfarbig: ${png.blankBad.length}${raw.pngFreshness && raw.pngFreshness.stale ? '; **älter als Code** (siehe Auffälligkeiten)' : ''} |`);
    if (png.coverage.missingDesktop.length) lines.push(`| ↳ fehlende Desktop-Ansichten | **FAIL** | ${png.coverage.missingDesktop.join(', ')} | Soll: chat/nav/calendar/settings × dark+light |`);
    if (png.coverage.missingMobile.length) lines.push(`| ↳ fehlende Mobile-Ansichten | **FAIL** | ${png.coverage.missingMobile.join(', ')} | Soll: 390×844 chat + zweite Ansicht × dark+light |`);
  } else {
    lines.push(`| PNG-Set | **FAIL** | keine PNG-Daten | — |`);
  }
  if (s) {
    lines.push(`| Offline | ${statusCell(c.offline, false)} | ${s.externalRequests.length} externe Requests, ${s.websockets.length} Websockets | ${s.externalRequests.length ? esc([...new Set(s.externalRequests.map((r) => r.url))].slice(0, 3).join(', ')) : 'alle Requests 127.0.0.1 / data: / blob:' } |`);
    lines.push(`| 0 Errors | ${statusCell(c.errors, false)} | Konsole ${s.consoleErrors.length}, Page ${s.pageErrors.length}, lokale Request-Fehler ${s.failedLocalRequests.length}, Load-Fehler ${s.failedLoads.length} | 24/24 Loads: ${s.failedLoads.length === 0 ? 'ok' : s.failedLoads.length + ' fehlgeschlagen'} |`);
    lines.push(`| Kein Overflow | ${statusCell(c.overflow, false)} | ${s.overflowLoads.length}/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: ${s.overflowLoads.length ? Math.max(...s.overflowLoads.map((o) => o.scrollWidth - o.innerWidth)) + ' px' : '0 px'} |`);
    lines.push(`| Touch ≥44px | ${statusCell(c.touch, false)} | ${s.touch.violationCount} Verstöße (Mobil 390×844, ${s.touch.checked} Controls/Load, ${s.touch.excludedInline} Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |`);
    lines.push(`| Kontrast AA (DOM, maßgeblich) | ${statusCell(c.contrast, false)} | ${s.contrast.violationCount} Verstöße bei ${s.contrast.nodesChecked} Textknoten/Placeholders; ${s.contrast.uncertainCount} unbestimmt (${pct(s.contrast.uncertainCount, s.contrast.nodesChecked + s.contrast.uncertainCount)}, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |`);
    lines.push(`| Token-Paare (deklariert) | ${raw.criteria && raw.criteria.tokenPairs === null ? '— (n/a)' : statusCell(c.tokenPairs, false)} | ${raw.tokenPairCheck ? (raw.tokenPairCheck.available ? `${raw.tokenPairCheck.pairs.length} explizite Hex-Paare geprüft, ${raw.tokenPairCheck.failCount} FAIL` : 'keine expliziten Hex-Paare in CONCEPT.md') : '—'} | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |`);
    lines.push(`| Tab-Fokus | ${statusCell(c.focus, false)} | ${s.focus.passed}/${s.focus.testedLoads} getestete Loads mit sichtbarem Fokus auf Button/Input | ${s.focus.failures.length ? s.focus.failures.length + ' Fehlschläge' : 'Tab-Fokus + :focus-visible'} |`);
    lines.push(`| Reduced Motion | ${statusCell(c.motion, false)} | ${s.motion.passed}/${s.motion.testedLoads} Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |`);
    const ovs = s.layout.overlays || {};
    const ovEntries = (ovs.entries || []).filter((o) => o.issue);
    lines.push(`| Overlay-A11y | ${statusCell(c.overlayA11y, false)} | ${ovs.activeLoadCount || 0} Loads mit offenem Overlay/Drawer; ${ovs.coveredControlsTotal || 0} verdeckte Controls (${ovs.coveredInertTotal || 0} inert/aria-hidden); ${ovs.issues || 0} ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |`);
    lines.push(`| Layout-Stichprobe | ${statusCell(c.layout, false)} | außerhalb Viewport ${s.layout.offscreenCount}, Überlappungen ${s.layout.overlapCount}, abgeschnitten ${s.layout.clippedCount}, kaputte Bilder ${s.layout.brokenImages.length} | Ellipsis-Truncation: ${s.layout.ellipsisCount || 0}, bewusste line-clamps: ${s.layout.clampedCount || 0}${ovs.activeLoadCount ? `, offene Overlays: ${ovs.activeLoadCount} Loads` : ''} |`);
  } else {
    for (const [k, label] of CRITERIA.slice(2)) lines.push(`| ${label} | ${k === 'tokenPairs' ? '— (n/a)' : '**FAIL**'} | Laufzeitprüfung nicht möglich | index.html fehlt oder nicht ladbar |`);
  }
  lines.push(`| **Gesamt** | ${statusCell(c.overall, false)} | ${c.overall ? 'alle Kriterien PASS' : 'mindestens ein Kriterium FAIL'} | — |`);
  lines.push('');

  // PNG table
  if (png && png.items && png.items.length) {
    lines.push(`#### PNG-Prüfung (${raw.slug})`);
    lines.push('');
    lines.push('| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |');
    lines.push('|---|---|---|---|---|---|---|---|---|');
    for (const it of png.items) {
      const hints = [];
      if (!it.dimsOk) hints.push('Maße falsch');
      if (!it.bytesOk) hints.push(`≤20 KB (${it.bytes})`);
      if (it.blank) hints.push('BLANK: ' + (it.blankReason || ''));
      if (it.error) hints.push('Fehler: ' + it.error);
      if (it.themeWarning) hints.push(it.themeWarning);
      if (!it.inferred.screen || !it.inferred.theme) hints.push('Screen/Theme unklar');
      lines.push(`| ${esc(it.file)} | ${it.width}×${it.height}${it.dimsOk ? '' : ' **FAIL**'} | ${it.bytes}${it.bytesOk ? '' : ' **FAIL**'} | ${it.meanLum ?? '—'} | ${it.stddevLum ?? '—'} | ${it.uniqueQuantColors ?? '—'} | ${it.blank ? '**JA**' : 'nein'} | ${esc(it.inferred.screen || '?')}/${esc(it.inferred.theme || '?')} | ${esc(hints.join('; ') || '—')} |`);
    }
    if (png.extraPngs && png.extraPngs.length) lines.push(`\n_Zusätzliche PNGs außerhalb png/: ${png.extraPngs.join(', ')}_`);
    lines.push('');
  }

  // Runtime violations
  if (s) {
    const viol = [];
    if (s.failedLoads.length) viol.push(`- **Load-Fehler**: ${listBlock(s.failedLoads, (x) => `\`${x.tag}\`: ${esc(x.error)}`, 5)}`);
    if (s.externalRequests.length) viol.push(`- **Externe Requests (${s.externalRequests.length})**:\n${listBlock(s.externalRequests, (x) => `\`${x.tag}\` → \`${esc(x.url)}\` (${x.resourceType})`, 10)}`);
    if (s.websockets.length) viol.push(`- **Websockets**:\n${listBlock(s.websockets, (x) => `\`${x.tag}\` → ${esc(x.url)}`, 5)}`);
    if (s.failedLocalRequests.length) viol.push(`- **Lokale Request-Fehler (${s.failedLocalRequests.length})**:\n${listBlock(s.failedLocalRequests, (x) => `\`${x.tag}\` → \`${esc(x.url)}\` ${x.status ? 'HTTP ' + x.status : esc(x.error)}`, 10)}`);
    if (s.consoleErrors.length) viol.push(`- **Console-Errors (${s.consoleErrors.length})**:\n${listBlock(s.consoleErrors, (x) => `\`${x.tag}\`: ${esc(x.text.slice(0, 160))} ${x.location ? '@ ' + esc(x.location) : ''}`, 10)}`);
    if (s.pageErrors.length) viol.push(`- **Page-Errors (${s.pageErrors.length})**:\n${listBlock(s.pageErrors, (x) => `\`${x.tag}\`: ${esc(x.message.slice(0, 180))}`, 10)}`);
    if (s.overflowLoads.length) viol.push(`- **Horizontaler Overflow (${s.overflowLoads.length} Loads)**:\n${listBlock(s.overflowLoads, (x) => `\`${x.tag}\`: scrollWidth ${x.scrollWidth} > innerWidth ${x.innerWidth} (body ${x.bodyScrollWidth})`, 24)}`);
    if (s.touch.violationCount) viol.push(`- **Touch-Targets <44 px (${s.touch.violationCount}, mobil 390×844)**:\n${listBlock(s.touch.violations, (x) => `\`${x.tag}\` \`${x.selector}\` ${x.w}×${x.h} px${x.text ? ' — „' + esc(x.text) + '“' : ''}`, 25)}`);
    if (s.contrast.violationCount) viol.push(`- **Kontrast-Verstöße – DOM-Messung (${s.contrast.violationCount}, maßgeblich)**:\n${listBlock(s.contrast.violations, (x) => `\`${x.selector}\` ${x.fg} auf ${x.bg} = **${x.ratio}:1** (Soll ${x.threshold}:1, ${x.fontSize}px/${x.fontWeight}${x.large ? ', groß' : ''}; ${x.count}×; u. a. ${x.tags.slice(0, 4).map((t) => '`' + t + '`').join(', ')}) — „${esc(x.text)}“`, 25)}`);
    if (s.contrast.uncertainCount) viol.push(`- **Kontrast unbestimmt** (Gradient/Background-Image/backdrop-filter, nicht als FAIL gewertet): ${s.contrast.uncertainCount} Textknoten; Beispiele: ${s.contrast.uncertainSamples.map((u) => `\`${u.tag}\` ${u.selector}`).slice(0, 5).join(', ')}`);
    if (raw.tokenPairCheck && raw.tokenPairCheck.fails && raw.tokenPairCheck.fails.length) viol.push(`- **Deklarierte Token-Paare FAIL (CONCEPT.md, getrennt ausgewiesen)**:\n${listBlock(raw.tokenPairCheck.fails, (p) => `Zeile ${p.line}: ${p.fg} auf ${p.bg} = ${p.computedRatio}:1 (Soll ${p.threshold}:1)`, 10)}`);
    const ovsV = s.layout.overlays || {};
    const ovIssues = (ovsV.entries || []).filter((o) => o.issue);
    if (ovIssues.length) {
      const issueLoads = new Set(ovIssues.map((o) => o.tag)).size;
      viol.push(`- **Overlay-A11y-Befund (${issueLoads} Loads, ${ovIssues.length} Einträge)** – offenes Overlay/Drawer, Hintergrund nicht inert/aria-hidden:\n${listBlock(ovIssues, (o) => `\`${o.tag}\` Overlay \`${o.overlay}\` (cover ${o.cover}, role=${o.role || '—'}, aria-modal=${o.ariaModal || '—'}): ${o.backgroundControls} Hintergrund-Controls, davon ${o.backgroundInert} inert/aria-hidden; ${o.coveredControls} verdeckt, davon ${o.coveredNonInert} ohne inert/aria-hidden${o.coveredNonInertSamples && o.coveredNonInertSamples[0] ? ' (z. B. `' + o.coveredNonInertSamples[0].selector + '`)' : ''}`, 10)}`);
    }
    if (s.focus.failures.length) viol.push(`- **Fokus-Fehlschläge (${s.focus.failures.length})**:\n${listBlock(s.focus.failures, (x) => `\`${x.tag}\`: ${esc(x.detail)}${x.chosen ? ' — ' + esc(x.chosen.selector) : ''}`, 10)}`);
    if (s.motion.failures.length) viol.push(`- **Reduced-Motion-Fehlschläge (${s.motion.failures.length})**:\n${listBlock(s.motion.failures, (x) => `\`${x.tag}\`: slowAnim=${x.slowAnimationCount || 0}, slowTrans=${x.slowTransitionCount || 0}, running=${x.runningCount || 0} (davon >50ms: ${x.runningSlowCount ?? 0})${x.slowAnimations && x.slowAnimations[0] ? ' (z. B. ' + esc(x.slowAnimations[0].selector) + ' ' + esc(x.slowAnimations[0].duration) + ')' : ''}${x.slowTransitions && x.slowTransitions[0] ? ' (z. B. ' + esc(x.slowTransitions[0].selector) + ' ' + esc(x.slowTransitions[0].duration) + ')' : ''}`, 8)}`);
    if (s.layout.offscreenCount) viol.push(`- **Elemente außerhalb Viewport (${s.layout.offscreenCount})**:\n${listBlock(s.layout.offscreen, (x) => `\`${x.tag}\` \`${x.selector}\` left ${x.left} / right ${x.right} px${x.text ? ' — „' + esc(x.text) + '“' : ''}`, 15)}`);
    if (s.layout.overlapCount) viol.push(`- **Überlappende Controls (${s.layout.overlapCount})**:\n${listBlock(s.layout.overlaps, (x) => `\`${x.tag}\` \`${x.a}\` × \`${x.b}\` — Überlappung ${x.overlapPct}% (${x.w}×${x.h} px)`, 15)}`);
    if (s.layout.clippedCount) viol.push(`- **Abgeschnittene Texte (${s.layout.clippedCount})**:\n${listBlock(s.layout.clippedText, (x) => `\`${x.tag}\` \`${x.selector}\` scroll ${x.sw}×${x.sh} > client ${x.cw}×${x.ch} — „${esc(x.text)}“`, 15)}`);
    if (s.layout.brokenImages.length) viol.push(`- **Kaputte Bilder (${s.layout.brokenImages.length})**:\n${listBlock(s.layout.brokenImages, (x) => `\`${x.tag}\` \`${esc(x.src)}\` naturalWidth=${x.naturalWidth}`, 10)}`);
    if (raw.pngFreshness && raw.pngFreshness.stale) viol.push(`- **PNG-Set älter als Code (Auffälligkeit, kein PNG-Formatfehler)**: neueste Code-Änderung ${esc(raw.pngFreshness.newestCodeAt)} (\`${esc(raw.pngFreshness.newestCodeFile || '?')}\`) liegt nach dem neuesten PNG (${esc(raw.pngFreshness.newestPngAt)}). Die Screenshots zeigen möglicherweise nicht den aktuellen CSS/JS-Stand.`);
    if (viol.length) {
      lines.push(`#### Verstöße / Auffälligkeiten (${raw.slug})`);
      lines.push('');
      lines.push(viol.join('\n'));
      lines.push('');
    } else {
      lines.push(`_Keine Verstöße gemessen._`);
      lines.push('');
    }
    // measured positives / details
    lines.push(`#### Messdetails (${raw.slug})`);
    lines.push('');
    if (s.focus.samples.length) {
      lines.push(`- Fokus-Stichprobe: ${s.focus.samples.map((x) => `\`${x.tag}\` → \`${x.chosen ? x.chosen.selector : '?'}\`: ${esc((x.detail || '').slice(0, 150))}`).join(' · ')}`);
    }
    if (s.contrast.lowestPairs.length) {
      lines.push(`- Niedrigste gemessene Kontrast-Paare (Auswahl): ${s.contrast.lowestPairs.slice(0, 6).map((p) => `${p.fg}/${p.bg} = ${p.ratio}:1 (Soll ${p.threshold}:1, ${p.loads}×)`).join(' · ')}`);
    }
    if (raw.tokenPairCheck) {
      if (raw.tokenPairCheck.available) {
        lines.push(`- Deklarierte Token-Paare aus CONCEPT.md (getrennt von DOM-Messung): ${raw.tokenPairCheck.pairs.map((p) => `${p.fg}/${p.bg} = ${p.computedRatio}:1${p.declaredRatio ? ' (deklariert ' + p.declaredRatio + ':1)' : ''} ${p.pass ? 'PASS' : 'FAIL'} [Zeile ${p.line}]`).join(' · ')}`);
      } else {
        lines.push(`- Deklarierte Token-Paare: ${raw.tokenPairCheck.note}`);
      }
    }
    if (s.layout.overlays && s.layout.overlays.activeLoadCount) {
      lines.push(`- Offene Overlays/Drawer: ${(s.layout.overlays.entries || []).slice(0, 6).map((o) => `\`${o.tag}\` \`${o.overlay}\` (cover ${o.cover}, ${o.coveredControls} verdeckte Controls, ${o.coveredInert} inert/aria-hidden, Hintergrund ${o.backgroundInert}/${o.backgroundControls} geschützt)`).join(' · ')}`);
    }
    if (raw.checksCrossCheck && raw.checksCrossCheck.checksClaims) {
      lines.push(`- checks.json (fremd, nur informativ): Top-Keys ${esc((raw.checksCrossCheck.checksClaims.topKeys || []).join(', '))}; eigene Messung maßgeblich.`);
    }
    if (raw.styleSample && raw.styleSample.dark) {
      const st = raw.styleSample.dark;
      lines.push(`- Style-Stichprobe (1440×900 chat): BG ${st.bodyBg} (Alpha ${st.bodyBgAlpha}), Text-Top ${st.textColors.slice(0, 3).map((x) => x.hex).join('/')}, Akzente ${st.accentColors.slice(0, 3).map((x) => x.hex).join('/')}, Radien-Top ${st.radii.slice(0, 4).map((x) => x.hex + 'px').join('/')}, Font ${esc(String(st.fonts.body && st.fonts.body.fontFamily).slice(0, 60))}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function main() {
  const conceptBySlug = {};
  const missing = [];
  for (const slug of SLUGS) {
    const raw = readRaw(`raw-${slug}.json`);
    if (!raw || raw.error) missing.push({ slug, reason: raw ? raw.error : 'noch nicht validiert' });
    if (raw) conceptBySlug[slug] = raw;
  }
  const gallery = readRaw('raw-gallery.json');
  const divergence = buildDivergence(conceptBySlug);
  const generatedAt = new Date().toISOString();

  // results.json
  const compactConcept = (raw) => {
    if (!raw) return null;
    if (raw.error) return raw;
    const s = raw.runtime && raw.runtime.summary;
    return {
      slug: raw.slug, dir: raw.dir, validatedAt: raw.validatedAt, durationMs: raw.durationMs, snapshotHash: raw.snapshotHash,
      files: raw.files, filesComplete: raw.filesComplete, pngFreshness: raw.pngFreshness || null,
      pngs: raw.pngs ? {
        count: raw.pngs.count, pass: raw.pngs.pass, minBytes: raw.pngs.minBytes,
        coverage: raw.pngs.coverage, dimBad: raw.pngs.dimBad, bytesBad: raw.pngs.bytesBad, blankBad: raw.pngs.blankBad, unclassified: raw.pngs.unclassified,
        items: (raw.pngs.items || []).map((it) => ({ file: it.file, width: it.width, height: it.height, bytes: it.bytes, meanLum: it.meanLum, stddevLum: it.stddevLum, uniqueQuantColors: it.uniqueQuantColors, dominantShare: it.dominantShare, blank: it.blank, inferred: it.inferred, dimsOk: it.dimsOk, bytesOk: it.bytesOk, blankOk: it.blankOk, themeWarning: it.themeWarning || null, error: it.error || null })),
      } : null,
      criteria: raw.criteria, tokenPairCheck: raw.tokenPairCheck || null,
      conceptSummary: raw.conceptSummary || null,
      runtime: raw.runtime ? {
        summary: s || null,
        loads: (raw.runtime.loads || []).map((l) => ({
          tag: l.tag, ok: l.ok, loadError: l.loadError || null,
          overflowX: l.data ? l.data.overflowX : null, scrollWidth: l.data ? l.data.scrollWidth : null, innerWidth: l.data ? l.data.innerWidth : null,
          externalCount: l.externalCount ?? 0,
          focus: l.focus ? { pass: l.focus.pass, chosen: l.focus.chosen, visible: l.focus.visible, detail: l.focus.detail } : null,
          motion: l.motion ? { slowAnimationCount: l.motion.slowAnimationCount, slowTransitionCount: l.motion.slowTransitionCount, runningCount: l.motion.runningCount, runningSlowCount: l.motion.runningSlowCount ?? (l.motion.runningAnimations || []).filter((a) => a.durationMs === null || a.durationMs === undefined || a.durationMs > 50).length, reducedMatches: l.motion.reducedMatches, slowAnimations: l.motion.slowAnimations, slowTransitions: l.motion.slowTransitions, runningAnimations: l.motion.runningAnimations, error: l.motion.error || null } : null,
        })),
      } : null,
      styleSample: raw.styleSample || null,
      checksCrossCheck: raw.checksCrossCheck || null,
    };
  };
  const resultObj = {
    schema: 'item114-qa-results-v1',
    generatedAt,
    resetRoot: 'docs/design/2026-12-full-reset',
    methodology: {
      browser: '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome (Chrome for Testing 157.0.8103.78), headless via playwright-core 1.65.1',
      server: 'lokaler statischer Server 127.0.0.1 (random port), Wurzel docs/design/2026-12-full-reset; alle nicht-lokalen Requests per route() blockiert und protokolliert',
      viewports: ['1440x900', '1024x768', '390x844'],
      screens: ['chat', 'nav', 'calendar', 'settings'],
      themes: ['dark', 'light'],
      loadsPerConcept: 24,
      contrast: 'WCAG 2.x relative Luminanz; AA 4,5:1 normal, 3:1 groß (≥24px oder ≥18,66px bold); effektiver Hintergrund durch Compositing der Ancestor-Backgrounds (opake feste Hintergründe überdecken Ancestor-Gradienten); Text über sichtbarem background-image/backdrop-filter als unbestimmt markiert. DOM-Messung ist maßgeblich; deklarierte Token-Paare werden separat ausgewiesen (criteria.tokenPairs, tokenPairCheck).',
      tokenPairs: 'nur explizite Hex-Kontrastpaare aus CONCEPT.md (Kontrasttabelle mit Header Paar/Kontrast bzw. fg- und bg-Spalte oder Formulierung #fg auf #bg); Palettentabellen mit zwei Theme-Spalten (Dark | Light) werden nie als fg/bg-Paar interpretiert; nicht maßgeblich für das DOM-Kontrasturteil',
      touchTarget: '≥44×44 CSS-px, Toleranz 43.5px; Checkbox/Radio über Input selbst, umschließendes <label> oder label[for] bewertet (größtes/fähigstes Ziel); Inline-Textlinks ausgenommen; unabhängig von Scroll-Clipping; mobil 390×844',
      layout: 'Overflow; Offscreen (ohne absichtlich off-canvas positionierte absolute/fixed-Elemente wie Skip-Links); Control-Überlappungen auf sichtbare Rects geklemmt und ohne Controls, die von einem offenen Overlay/Drawer/Scrim verdeckt sind (kleine FABs sind keine Overlays); abgeschnittene Texte ohne -webkit-line-clamp; kaputte Bilder',
      overlayA11y: 'offene Overlays/Drawer/Scrims (modal-artige Klasse/Rolle oder großflächige fixed/absolute-Ebene mit hohem z-index) prüfen: verdeckte Hintergrund-Controls werden nur bei inert/aria-hidden ausgeschlossen; fehlt beides, eigener Befund (nicht Überlappung)',
      focus: 'Tab-Fokus (keyboard) bis erstes Button/Input (max. 24 Stops); Vergleich Computed Styles vor/nach Fokus (outline, box-shadow, border/bg/color); 10 Loads pro Konzept',
      reducedMotion: 'emulateMedia reducedMotion=reduce + reload; computed animationDuration/transitionDuration > 0,05s, laufende Animations via document.getAnimations() mit Dauer >50ms; 10 Loads pro Konzept',
      png: 'IHDR Maße; sharp Dekodierung: Luminanz-Stddev, quantisierte Farbeindeutigkeit, Dominanzanteil; >20.000 Bytes; blank wenn σLum<2.5 oder uniqueColors<4 oder dominantShare>0.992; mtime-Abgleich PNG vs HTML/CSS/JS (Drift-Auffälligkeit)',
      divergence: 'Display-/H1-Typografie (Familie/Klasse/Skala), Layout-Paradigma (Nav-Muster/Dichte), These-Jaccard (nur bei beidseitiger CONCEPT.md), Palette (Akzent gewichtet), Radien; gemeinsame neutrale Body-Schrift (Inter/system-ui) zählt nicht; Skin-Verdacht nur bei Display-Typo + Layout/Paradigma (oder Gesamt ≥0.78)',
      gallery: '3 Viewports (1440×900, 1024×768, 390×844) × Dark+Light (Theme-Toggle); offline, 0 Errors, Overflow, Bilder (inkl. Lightbox-Bild), interne Links/Dateien, MD-Links; Touch ≥44px 390 dark+light; Kontrast DOM dark+light; Lightbox: echter Klick auf [data-lightbox]-Trigger öffnet <dialog>, Escape schließt',
      limits: 'Kontrast über sichtbare Gradienten/Bilder/backdrop-filter nicht sicher bestimmbar (bei hohem Unbestimmt-Anteil ist PASS nur "0 messbare Verstöße"); Scroll-Clipping/Ellipsis/line-clamp/Overlays nicht als Layoutfehler; Token-Paare nur bei expliziten Hex-Paarungen, Paletten nie; Screens/Theme aus manifest.json + Dateinamen inferiert; Divergenz ist Heuristik',
    },
    concepts: Object.fromEntries(SLUGS.map((slug) => [slug, compactConcept(conceptBySlug[slug])])),
    divergence: {
      summaries: divergence.summaries,
      pairs: divergence.pairs,
      suspectPairs: divergence.suspectPairs,
    },
    gallery: gallery || null,
    missing,
  };
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(resultObj, null, 2));

  // ---------- report.md ----------
  const L = [];
  L.push('# QA-Bericht Item #114 – omp-web Komplett-Redesign (unabhängige Validierung)');
  L.push('');
  L.push(`Erstellt: ${generatedAt} · Prüfer: unabhängiger QA-/Render-Validator (nicht Konzept-Autor) · Browser: Google Chrome for Testing 157.0.8103.78 (headless, playwright-core 1.65.1) · Host: Linux x64`);
  L.push('');
  L.push('Alle Messungen wurden gegen die realen Dateien unter `docs/design/2026-12-full-reset/concepts/<slug>/` bzw. die Root-Galerie erhoben. `checks.json`/`manifest.json` der Konzepte wurden nur auf Existenz/JSON-Gültigkeit und informativ geprüft, nicht als Wahrheit übernommen. Externe Requests wurden per Request-Interception blockiert und protokolliert.');
  L.push('');
  L.push('## 1. Gesamtmatrix');
  L.push('');
  L.push('| Konzept | ' + CRITERIA.map(([, l]) => l).join(' | ') + ' | Gesamt |');
  L.push('|---|' + CRITERIA.map(() => '---').join('|') + '|---|');
  for (const slug of SLUGS) {
    const raw = conceptBySlug[slug];
    if (!raw || raw.error) {
      L.push(`| ${SLUG_LABEL[slug]} | ` + CRITERIA.map(() => '—').join(' | ') + ' | — |');
      continue;
    }
    const c = raw.criteria || {};
    const s = raw.runtime && raw.runtime.summary;
    L.push(`| ${SLUG_LABEL[slug]} | ` + CRITERIA.map(([k]) => {
      let cell;
      if (k === 'tokenPairs') cell = (c.tokenPairs === null || c.tokenPairs === undefined) ? '— (n/a)' : statusCell(c.tokenPairs, false);
      else cell = statusCell(c[k], false);
      if (k === 'contrast' && s && s.contrast && (s.contrast.nodesChecked + s.contrast.uncertainCount) > 0) {
        const share = s.contrast.uncertainCount / (s.contrast.nodesChecked + s.contrast.uncertainCount);
        if (share > 0.1) cell += ' ⚠';
      }
      return cell;
    }).join(' | ') + ` | ${statusCell(c.overall, false)} |`);
  }
  const caveatSlugs = SLUGS.filter((slug) => {
    const raw = conceptBySlug[slug];
    const s = raw && raw.runtime && raw.runtime.summary;
    return s && s.contrast && (s.contrast.nodesChecked + s.contrast.uncertainCount) > 0 && s.contrast.uncertainCount / (s.contrast.nodesChecked + s.contrast.uncertainCount) > 0.1;
  });
  if (caveatSlugs.length) {
    L.push('');
    L.push('⚠ **Kontrast-Einschränkung:** ' + caveatSlugs.map((slug) => {
      const s = conceptBySlug[slug].runtime.summary;
      const total = s.contrast.nodesChecked + s.contrast.uncertainCount;
      return `${slug}: ${s.contrast.uncertainCount}/${total} Textknoten (${pct(s.contrast.uncertainCount, total)}) wegen background-image/backdrop-filter nicht sicher berechenbar`;
    }).join('; ') + '. „PASS“ im Kontrast-Feld (DOM) bedeutet dort nur „0 messbare Verstöße“, nicht vollständige AA-Verifikation.');
  }
  const tokenFailSlugs = SLUGS.filter((slug) => conceptBySlug[slug] && conceptBySlug[slug].criteria && conceptBySlug[slug].criteria.tokenPairs === false);
  if (tokenFailSlugs.length) {
    L.push('');
    L.push(`⚠ **Deklarierte Token-Paare (getrennt von der maßgeblichen DOM-Messung):** FAIL bei ${tokenFailSlugs.join(', ')} – siehe Details; die Spalte „Token-Paare“ fließt nicht in das DOM-Gesamturteil ein.`);
  }
  const overlayFailSlugs = SLUGS.filter((slug) => conceptBySlug[slug] && conceptBySlug[slug].criteria && conceptBySlug[slug].criteria.overlayA11y === false);
  if (overlayFailSlugs.length) {
    L.push('');
    L.push(`⚠ **Overlay-A11y-Befund:** ${overlayFailSlugs.join(', ')} – offenes Overlay/Drawer ohne inert/aria-hidden für den Hintergrund (eigener Befund, siehe Details).`);
  }
  if (gallery) {
    const gc = gallery.criteria || {};
    L.push('');
    L.push('**Root-Galerie** (`docs/design/2026-12-full-reset/index.html` + README/COMPARISON/DECISIONS):');
    L.push('');
    L.push('| Dateien | Offline | 0 Errors | Kein Overflow | Bilder laden | Links gültig | Touch ≥44px | Kontrast (DOM) | Lightbox Esc | Gesamt |');
    L.push('|---|---|---|---|---|---|---|---|---|---|');
    L.push(`| ${statusCell(gc.files, false)} | ${statusCell(gc.offline, false)} | ${statusCell(gc.errors, false)} | ${statusCell(gc.overflow, false)} | ${statusCell(gc.images, false)} | ${statusCell(gc.links, false)} | ${statusCell(gc.touch, false)} | ${statusCell(gc.contrast, false)} | ${statusCell(gc.lightbox, false)} | ${statusCell(gc.overall, false)} |`);
  }
  L.push('');
  L.push('Legende: **PASS** = Kriterium erfüllt; **FAIL** = mindestens ein Verstoß oder Pflichtteil fehlt; **—** = Konzept nicht prüfbar/fehlt; **— (n/a)** = keine expliziten Hex-Paare in CONCEPT.md deklariert. „Kontrast (DOM)“ ist die maßgebliche DOM-Messung; „Token-Paare“ sind separat nachgerechnete deklarierte Hex-Paare (Palettentabellen Dark|Light werden nie als Paar gewertet). ⚠ bei Kontrast = >10 % der Textknoten wegen Gradient/backdrop-filter nicht sicher berechenbar.');
  L.push('');

  if (missing.length) {
    L.push('## 2. Fehlende / ausstehende Konzepte');
    L.push('');
    for (const m of missing) L.push(`- **${m.slug}**: ${m.reason}`);
    L.push('');
  }

  L.push('## 3. Detailprüfung je Konzept');
  L.push('');
  for (const slug of SLUGS) {
    const raw = conceptBySlug[slug];
    if (!raw) { L.push(`### ${slug}\n\n_Noch nicht validiert (Konzept nicht rechtzeitig fertig geworden)._\n`); continue; }
    if (raw.error) { L.push(`### ${slug}\n\n**Validator-Fehler:** ${esc(raw.error)}\n`); continue; }
    L.push(conceptSection(raw));
  }

  L.push('## 4. Divergenz-Stichprobe');
  L.push('');
  if (!Object.keys(divergence.summaries).length) {
    L.push('_Keine Stilproben verfügbar (noch keine Konzepte validiert)._');
    L.push('');
  } else {
    L.push('Automatische Stichprobe aus `CONCEPT.md` (These/Typografie/Hex-Farben) und computierten Styles (1440×900, chat, dark+light): Display-/H1- und Body-Font, dominante Hintergrund-/Text-/Akzentfarben, Radien-Profil, Nav-Muster, Elementdichte.');
    L.push('');
    L.push('| Konzept | These (Kurz) | Display-/H1-Font | Body-Font | Dark BG / Akzent | Light BG / Akzent | Radien (mean / Top) | Nav-Muster | Elemente |');
    L.push('|---|---|---|---|---|---|---|---|---|');
    for (const slug of SLUGS) {
      const d = divergence.summaries[slug];
      if (!d) { L.push(`| ${slug} | — | — | — | — | — | — | — | — |`); continue; }
      const st = d.style;
      const these = (d.thesis || '').slice(0, 110);
      const disp = `${st.fonts.h1Primary || '—'} (${st.fonts.h1Class})${st.fonts.displayVarPrimary ? ' · --font-display: ' + st.fonts.displayVarPrimary : ''}`;
      L.push(`| ${slug} | ${esc(these) || '—'} | ${esc(disp)} | ${esc(st.fonts.bodyPrimary || '—')} (${st.fonts.bodyClass}) | ${st.darkBg || '—'} / ${st.darkAccent || '—'} | ${st.lightBg || '—'} / ${st.lightAccent || '—'} | ${st.radii.meanPx ?? '—'} px / ${st.radii.top.slice(0, 3).map((r) => r.px + 'px×' + r.count).join(', ') || '—'} | ${st.navClass} | ${st.counts.elements ?? '—'} |`);
    }
    L.push('');
    L.push('**Paarweise Ähnlichkeit** (0 = maximal verschieden, 1 = identisch). Skin-Verdacht nur bei wirklicher Ähnlichkeit in Display-Typografie UND Layout-/Paradigma-Ähnlichkeit (oder Gesamtwert ≥ 0,78); gemeinsame Body-Schrift (z. B. Inter) ist kein Skin-Indiz, Paletten-/Radien-Ähnlichkeit allein löst keinen Verdacht aus. „These“ = Jaccard der These-Tokens, nur berechnet wenn beide CONCEPT.md-Thesen vorliegen.');
    L.push('');
    L.push('| Paar | Display-Typo | Layout | These | Palette | Radien | Gesamt | Skin-Verdacht | Gründe |');
    L.push('|---|---|---|---|---|---|---|---|---|');
    for (const p of divergence.pairs) {
      L.push(`| ${p.a} ↔ ${p.b} | ${p.typography} | ${p.layout} | ${p.paradigm === null ? '—' : p.paradigm} | ${p.palette} | ${p.radii} | ${p.overall} | ${p.skinSuspect ? '**JA**' : 'nein'} | ${esc(p.reasons.join('; ') || '—')} |`);
    }
    L.push('');
    if (divergence.suspectPairs.length) {
      L.push(`**Ergebnis:** ${divergence.suspectPairs.length} Paar(e) mit Skin-Verdacht: ${divergence.suspectPairs.map((p) => `${p.a} ↔ ${p.b} (${p.reasons.join(', ')})`).join('; ')}.`);
    } else {
      L.push('**Ergebnis:** Kein Paar überschreitet die Skin-Verdacht-Schwelle; die 6 Konzepte unterscheiden sich in gemessener Palette, Typografie, Radien und/oder Struktur deutlich.');
    }
    L.push('');
  }

  L.push('## 5. Root-Galerie (index.html, README.md, COMPARISON.md, DECISIONS.md)');
  L.push('');
  if (!gallery) {
    L.push('**Status: ausstehend** – Die Root-Galerie (`index.html`, `README.md`, `COMPARISON.md`, `DECISIONS.md`) lag zum Zeitpunkt der Berichtserstellung noch nicht (vollständig) vor und konnte nicht geprüft werden. Sie muss vor Abgabe noch gegen die Kriterien offline / 0 Errors / kein Overflow 1440×900 & 390×844 / Bilder laden / Links gültig geprüft werden.');
    L.push('');
  } else {
    const gc = gallery.criteria || {};
    L.push('| Kriterium | Status | Messwert | Details |');
    L.push('|---|---|---|---|');
    L.push(`| Dateien | ${statusCell(gc.files, false)} | index.html: ${gallery.files['index.html']?.exists ? 'da' : 'fehlt'}, README.md: ${gallery.files['README.md']?.exists ? 'da' : 'fehlt'}, COMPARISON.md: ${gallery.files['COMPARISON.md']?.exists ? 'da' : 'fehlt'}, DECISIONS.md: ${gallery.files['DECISIONS.md']?.exists ? 'da' : 'fehlt'}, AUDIT.md: ${gallery.files['AUDIT.md']?.exists ? 'da' : 'fehlt'} | — |`);
    L.push(`| Offline | ${statusCell(gc.offline, false)} | ${gallery.runtime?.externalRequests?.length ?? 0} externe Requests | ${esc((gallery.runtime?.externalRequests || []).slice(0, 3).map((x) => x.url).join(', '))} |`);
    L.push(`| 0 Errors | ${statusCell(gc.errors, false)} | Konsole ${gallery.runtime?.consoleErrors?.length ?? 0}, Page ${gallery.runtime?.pageErrors?.length ?? 0}, lokale Fehler ${gallery.runtime?.failedLocal?.length ?? 0} | — |`);
    L.push(`| Kein Overflow | ${statusCell(gc.overflow, false)} | ${(gallery.runtime?.loads || []).map((l) => `${l.viewport}: ${l.data?.scrollWidth}/${l.data?.innerWidth}${l.dataLight ? ' (dark) · ' + l.dataLight.scrollWidth + '/' + l.dataLight.innerWidth + ' (light)' : ''}`).join('; ')} | 1440×900, 1024×768 & 390×844, dark+light |`);
    L.push(`| Bilder laden | ${statusCell(gc.images, false)} | ${gallery.images?.count ?? 0} <img>, ${gallery.images?.broken?.length ?? 0} kaputt, ${gallery.links?.bgMissing?.length ?? 0} fehlende CSS-Background-URLs | naturalWidth>0 inkl. Lightbox-Bild |`);
    L.push(`| Links gültig | ${statusCell(gc.links, false)} | ${gallery.links?.internal ?? 0} interne Links, ${gallery.links?.missing?.length ?? 0} fehlend, ${gallery.links?.anchorsMissing?.length ?? 0} Anker fehlend, ${gallery.links?.external?.length ?? 0} externe Links, Markdown-Links fehlend ${gallery.markdownLinks?.missing?.length ?? 0} | — |`);
    const gUncDen = (gallery.contrast?.nodesChecked ?? 0) + (gallery.contrast?.uncertainCount ?? 0) || 1;
    const gUncPct = (((gallery.contrast?.uncertainCount ?? 0) / gUncDen) * 100).toFixed(1);
    L.push(`| Touch ≥44px | ${statusCell(gc.touch, false)} | ${gallery.touch?.checked ?? 0} Controls (390×844, dark+light, max. je Load), ${gallery.touch?.violations?.length ?? 0} Verstöße, ${gallery.touch?.excludedInline ?? 0} Inline-Links ausgenommen | Toleranz 43,5 px |`);
    L.push(`| Kontrast (DOM) | ${statusCell(gc.contrast, false)} | ${gallery.contrast?.violationCount ?? 0} Verstöße bei ${gallery.contrast?.nodesChecked ?? 0} Textknoten/Placeholders; ${gallery.contrast?.uncertainCount ?? 0} unbestimmt (${gUncPct}%) | 3 Viewports × dark+light; AA 4,5:1 / 3:1 groß |`);
    L.push(`| Lightbox Esc | ${statusCell(gc.lightbox, false)} | ${gallery.lightbox?.passed ?? 0}/${gallery.lightbox?.tested ?? 0} Viewports bestanden (Trigger-Klick öffnet Dialog, Escape schließt) | 1440×900, 1024×768 & 390×844 |`);
    L.push(`| **Gesamt** | ${statusCell(gc.overall, false)} | — | — |`);
    L.push('');
    const gviol = [];
    if (gallery.links?.missing?.length) gviol.push(`- Fehlende Link-Ziele: ${listBlock(gallery.links.missing, (x) => `\`${esc(x.href)}\` („${esc(x.text)}“)`, 15)}`);
    if (gallery.links?.anchorsMissing?.length) gviol.push(`- Fehlende Anker: ${listBlock(gallery.links.anchorsMissing, (x) => `\`${esc(x.href)}\``, 10)}`);
    if (gallery.links?.external?.length) gviol.push(`- Externe Links: ${listBlock(gallery.links.external, (x) => `\`${esc(x.href)}\` („${esc(x.text)}“)`, 10)}`);
    if (gallery.markdownLinks?.missing?.length) gviol.push(`- Fehlende Markdown-Link-Ziele: ${listBlock(gallery.markdownLinks.missing, (x) => `${x.md}: \`${esc(x.target)}\``, 10)}`);
    if (gallery.images?.broken?.length) gviol.push(`- Kaputte Bilder: ${listBlock(gallery.images.broken, (x) => `\`${esc(x.src)}\``, 10)}`);
    if (gallery.links?.bgMissing?.length) gviol.push(`- Fehlende Background-Bilder: ${listBlock(gallery.links.bgMissing, (x) => `\`${esc(x.url)}\``, 10)}`);
    if (gallery.touch?.violations?.length) gviol.push(`- Touch-Verstöße: ${listBlock(gallery.touch.violations, (x) => `${x.w}×${x.h} px \`${esc(x.selector)}\` („${esc(x.text)}“) [${(x.themes || []).join('+')}]`, 15)}`);
    if ((gallery.contrast?.violationCount ?? 0) > 0) gviol.push(`- Kontrast-Verstöße (DOM): ${listBlock(gallery.contrast.violations, (x) => `${x.fg}/${x.bg} = ${x.ratio}:1 (Soll ${x.threshold}:1) \`${esc(x.selector)}\` („${esc(x.text)}“) [${x.viewport} ${x.theme}]`, 15)}`);
    if (gallery.lightbox?.failures?.length) gviol.push(`- Lightbox-Esc-Fehlschläge: ${listBlock(gallery.lightbox.failures, (x) => `${x.viewport}: getestet=${x.tested}, geöffnet=${x.opened}, per Escape geschlossen=${x.closedByEscape}, Bild geladen=${x.imgComplete && x.imgNaturalWidth > 0}${x.reason ? ' (' + esc(x.reason) + ')' : ''}`, 10)}`);
    if (gviol.length) { L.push('**Galerie-Verstöße:**'); L.push(''); L.push(gviol.join('\n')); L.push(''); }
    if (gallery.files['COMPARISON.md']?.exists) L.push(`- COMPARISON.md erwähnt Konzepte: ${Object.entries(gallery.mentions || {}).map(([k, v]) => `${k}=${v ? 'ja' : 'nein'}`).join(', ')}`);
    L.push('');
  }

  L.push('## 6. Methodik & Grenzen');
  L.push('');
  L.push('- **Server/Offline:** lokaler statischer Server auf `127.0.0.1` (Port zufällig), Wurzel `docs/design/2026-12-full-reset`. Jeder Request außerhalb `127.0.0.1:<port>` / `localhost:<port>` / `data:` / `blob:` / `about:` wird per Playwright-Route blockiert und als externer Request gezählt.');
  L.push('- **Loads:** pro Konzept 3 Viewports (1440×900, 1024×768, 390×844) × 2 Themes × 4 Screens (`?screen=chat|nav|calendar|settings&theme=dark|light`) = 24 Loads; nach `load` + `fonts.ready` + Abwarten endlicher Entrance-Animationen inkl. Stagger-Delays (Polling bis max. 2,4 s + 80 ms Ruhe) gemessen.');
  L.push('- **Touch-Targets:** nur 390×844; interaktive Controls inkl. `a[href]`, `button`, `input`, `select`, `textarea`, `[role=…]`, `[tabindex]`, `[onclick]`; Checkbox/Radio wird über alle zugehörigen Klickziele (Input selbst, umschließendes `<label>`, `label[for]`) bewertet – trifft eines ≥44 px, gilt das Control als erfüllt; sichtbare Text-Inline-Links (display inline, kein Padding/Hintergrund, Elterntext länger) ausgenommen; Mindestmaß 44×44 px (Toleranz 43,5 px), unabhängig von Scroll-Clipping im aktuellen Scrollstand.');
  L.push('- **Kontrast:** effektive Textfarbe (inkl. `-webkit-text-fill-color`, Opazität) gegen effektiven Hintergrund (Compositing der Ancestor-Backgrounds, Basis Weiß; opake feste Hintergründe überdecken Ancestor-Gradienten); WCAG-AA 4,5:1 normal, 3:1 für große Texte (≥24 px bzw. ≥18,66 px bold); Platzhaltertexte geprüft; deaktivierte Controls ausgenommen; Texte über sichtbarem `background-image`/Gradient/`backdrop-filter` oder `background-clip:text` werden als „unbestimmt“ gezählt und nicht als FAIL gewertet. Hohe Unbestimmt-Anteile (>10 %) sind in der Matrix mit ⚠ markiert. Die **DOM-Messung ist maßgeblich**; deklarierte Token-Paare werden separat ausgewiesen.');
  L.push('- **Fokus:** Tastatur-Tab-Suche (max. 24 Stops) bis zum ersten Button/Input; Vergleich der Computed Styles (outline, box-shadow, border-, background-, Textfarbe, transform/filter) vor/nach Fokus; `:focus-visible` mit erfasst; 10 Loads pro Konzept (1440×900 alle Screens/Themes + 390×844 chat dark+light).');
  L.push('- **Reduced Motion:** `emulateMedia({ reducedMotion: "reduce" })` + Reload; geprüft werden `animationDuration`/`transitionDuration` > 0,05 s je sichtbarem Element (html, body, body *) sowie laufende Animations aus `document.getAnimations()` mit Dauer > 50 ms (Chrome listet 0,01-ms-Animationen nach Reload teils noch als „running“; die zählen nicht als Verstoß); 10 Loads pro Konzept.');
  L.push('- **Layout-Stichprobe:** horizontaler Overflow (`documentElement.scrollWidth <= innerWidth + 1`); sichtbare Text-/Medien-/interaktive Elemente außerhalb des Viewports (ohne horizontale Clip-/Scroll-Container; absichtlich off-canvas positionierte `position:absolute|fixed`-Elemente wie Skip-Links mit `left:-9999px` oder geschlossene, außerhalb des Viewports liegende Drawer werden ausgeschlossen); überlappende Controls (>25 % der kleineren sichtbaren Fläche, Rects auf Scroll-/Clip-Container geklemmt, ohne Parent/Child-/Label-Geschwister). Controls, deren Mitte von einem offenen Overlay/Drawer/Scrim verdeckt ist, zählen nicht als Überlappung mit darunterliegenden Controls (kleine schwebende Controls wie FABs sind keine Overlays – ihre Kollisionen bleiben echte Überlappungen). Abgeschnittene Texte (overflow hidden/clip ohne Ellipsis; `-webkit-line-clamp` zählt als bewusste Kürzung); kaputte `<img>` (`complete && naturalWidth===0`).');
  L.push('- **Overlay-A11y:** offene Overlays/Drawer/Scrims (modal-artige Klasse/Rolle oder großflächige `position:fixed/absolute`-Ebene mit hohem z-index) werden erkannt; verdeckte Hintergrund-Controls werden nur ausgeschlossen, wenn der Hintergrund `inert` oder `aria-hidden="true"` ist. Fehlt beides, wird dies als eigener Befund „Overlay-A11y“ ausgewiesen (nicht als Überlappung).');
  L.push('- **PNG:** IHDR-Maße; Dekodierung via sharp; Luminanz-Stddev, quantisierte Farbanzahl, Dominanzanteil; Dateien > 20.000 Bytes; blank bei σLum < 2,5 oder < 4 Farben oder Dominanz > 99,2 %; Screen/Theme aus `manifest.json` + Dateinamen inferiert (Login zählt zu Settings). Zusätzlich mtime-Abgleich: PNGs, die älter als die neueste HTML/CSS/JS-Datei sind, werden als Auffälligkeit „PNG-Set älter als Code“ ausgewiesen.');
  L.push('- **Token-Paare (deklariert, getrennt von DOM):** aus `CONCEPT.md` werden nur echte Hex-Kontrastpaare nachgerechnet: Zeilen aus expliziten Kontrasttabellen (Header mit Paar/Kontrast bzw. fg- und bg-Spalte) oder Formulierungen `#fg auf #bg` mit direktem Bezug. Palettentabellen mit zwei Theme-Spalten (`Token | Dark | Light`, `Farbe | Dunkel | Hell`) werden nie als fg/bg-Paar interpretiert. Deklarierte Werte ohne Hex-Bezug (nur Token-Namen) sind maschinell nicht nachrechenbar; Token-Paare beeinflussen das DOM-Kontrasturteil nicht.');
  L.push('- **Divergenz-Stichprobe:** quantitative Heuristik für Skin-Verdacht – vergleicht Display-/H1-Typografie (Familie/Klasse/Skala), Layout-Paradigma (Nav-Muster, Elementdichte), These-Tokens (nur wenn beide CONCEPT.md-Thesen vorliegen), Palette (Akzent gewichtet) und Radien-Profil. Gemeinsame neutrale Body-Schrift (z. B. Inter/system-ui) zählt nicht als Ähnlichkeit; mono-/serif-Body gilt als Paradigma-Unterschied. Skin-Verdacht nur bei Kombination aus Display-Typo + Layout/Paradigma (oder Gesamtwert ≥ 0,78); keine ästhetische Bewertung.');
  L.push('- **Root-Galerie:** 3 Viewports (1440×900, 1024×768, 390×844) × Dark+Light (Theme-Toggle); offline (0 externe Requests/WebSockets), 0 Console-/Page-/Request-Errors, Overflow, Bilder laden (`naturalWidth>0` inkl. Lightbox-Bild), interne Links/Anker + Markdown-Links, sichtbare/fehlende Dateien; Touch ≥44 px auf 390×844 dark+light; Kontrast (DOM, WCAG AA) über alle 3 Viewports dark+light; Lightbox-Test: echter Klick auf ersten sichtbaren `[data-lightbox]`-Trigger öffnet `<dialog id="lightbox">`, Bild lädt, `Escape` schließt den Dialog.');
  L.push('- **Grenzen:** Gradient-/Bild-Hintergründe sind rechnerisch nicht sicher bestimmbar; „unbestimmt“ ist kein PASS für Kontrast, sondern eine manuelle Sichtprüfungslücke. Die Divergenz-Stichprobe ist eine quantitative Heuristik, kein ästhetisches Urteil.');
  L.push('');
  fs.writeFileSync(path.join(outDir, 'report.md'), L.join('\n'));

  console.log(`[report] wrote report.md (${L.length} lines) and results.json; concepts=${Object.keys(conceptBySlug).length}/${SLUGS.length}, gallery=${gallery ? 'yes' : 'no'}, missing=${missing.map((m) => m.slug).join(',') || 'none'}`);
}

main();
