#!/usr/bin/env node
// Renders report.md from results.json (Atelier v2) + results-mosaik.json (atelier-original-mosaik), Item #114.
// Usage: node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONCEPTS = [
  { key: 'v2', title: 'Atelier v2', file: 'results.json', required: true },
  { key: 'mosaik', title: 'atelier-original-mosaik', file: 'results-mosaik.json', required: false },
];
const loaded = [];
for (const c of CONCEPTS) {
  const f = path.join(HERE, c.file);
  if (!fs.existsSync(f)) {
    if (c.required) { console.error(`${c.file} fehlt — zuerst qa.mjs laufen lassen.`); process.exit(1); }
    continue;
  }
  loaded.push({ ...c, R: JSON.parse(fs.readFileSync(f, 'utf8')) });
}

const L = [];
const P = (s = '') => L.push(s);
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const trunc = (s, n = 220) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const row = (cells) => P('| ' + cells.map(esc).join(' | ') + ' |');
const badge = (s) => s === 'PASS' ? 'PASS' : (s === 'FAIL' ? '**FAIL**' : (s === 'AUSSTEHEND' ? 'AUSSTEHEND' : String(s)));
const yes = (b) => b ? 'ja' : 'nein';

// ---------------- overview ----------------
const v2 = loaded.find((c) => c.key === 'v2');
P('# QA-Bericht — Item #114 / Atelier v2 + atelier-original-mosaik');
P();
P('- **Unabhängiger QA-Harness:** `evidence/qa/atelier-v2/qa.mjs` (parametrisiert per `--concept`), eigenes Browser-Profil, eigener PNG-Decoder (`png-stats.mjs`), 127.0.0.1-Server ohne Netz.');
P('- **Schreibscope:** ausschließlich `docs/design/2026-12-full-reset/evidence/qa/atelier-v2/**`; Konzeptdateien unverändert.');
P(`- **Erzeugt:** ${new Date().toISOString()} · Node ${loaded[0].R.meta.node}`);
P();
P('## Übersicht');
P();
P('| Konzept | Verdikt | PASS | FAIL | AUSSTEHEND | Laufzeit | Ergebnisdatei | Konzeptpfad |');
P('|---|---|---|---|---|---|---|---|');
for (const { R, title } of loaded) {
  const cr = R.verdict.criteria || [];
  const pass = cr.filter((c) => c.status === 'PASS').length;
  const fail = cr.filter((c) => c.status === 'FAIL').length;
  const pend = cr.filter((c) => c.status === 'AUSSTEHEND').length;
  row([title, badge(R.verdict.overall), pass, fail, pend, `${(R.meta.durationMs / 1000).toFixed(1)} s`, R.meta.resultsFile || (title === 'Atelier v2' ? 'results.json' : 'results-mosaik.json'), '`' + R.meta.conceptDir + '`']);
}
P();
const galleryStatus = v2 && v2.R.gallery ? v2.R.gallery.status : null;
if (v2) {
  const gCrit = v2.R.criteria.find((c) => c.id === 'gallery');
  const gTxt = gCrit ? `${gCrit.status} — ${gCrit.detail}` : (galleryStatus === 'ausstehend' ? 'AUSSTEHEND' : (galleryStatus || 'nicht geprüft'));
  P('- **Root-Galerie (gallery):** ' + gTxt + '.');
}
P('- **Vertrag:** `evidence/original-layout/layout-contract.json`; Builder-`checks.json`/`manifest.json` dienen nur als Cross-Check, nie als Wahrheit.');
P('- **Kriterien je Konzept:** files_json, offline_static, secrets, pngs, offline_runtime, runtime_errors, themes, overflow_viewport, layout_fidelity, button_parity, contrast, touch, focus, reduced_motion, overlay_a11y, interactions, screenshots_control (+ `mosaik_guards` beim Mosaik-Konzept, + `gallery` nur v2).');
P();

function renderConcept({ R, title }) {
  const { meta, verdict, static: st, runtime: rt, gallery: gl, criteria } = R;
  const s = rt.summary || {};
  let sec = 0;
  const H = (name) => { sec++; P(`#### ${sec}. ${name}`); P(); };

  P(`## ${title}`);
  P();
  P(`- **Konzept:** \`${meta.conceptDir}\` (unabhängig geprüft gegen das, was auf der Platte liegt)`);
  P(`- **Vertrag:** \`${meta.contractFile}\`${st.contract?.exists ? ` (SHA-256 \`${st.contract.sha256?.slice(0, 16)}…\`, ${st.contract.bytes} B)` : ' — **fehlt**'}`);
  P(`- **Erzeugt:** ${meta.generatedAt} · Laufzeit ${(meta.durationMs / 1000).toFixed(1)} s · Node ${meta.node} · Ergebnis: \`${meta.resultsFile || (R === v2?.R ? 'results.json' : 'results-mosaik.json')}\``);
  P(`- **Befehl:** \`${meta.command}\``);
  P(`- **Gesamtergebnis:** ${badge(verdict.overall)} — ${criteria.filter((c) => c.status === 'PASS').length} PASS / ${criteria.filter((c) => c.status === 'FAIL').length} FAIL / ${criteria.filter((c) => c.status === 'AUSSTEHEND').length} AUSSTEHEND`);
  P();
  P('| Kriterium | Status | Detail |');
  P('|---|---|---|');
  for (const c of criteria) row([`**${c.id}** — ${c.title}`, badge(c.status), c.detail]);
  P();

  // ---------------- 1 static ----------------
  H('Statische Prüfung');
  P(`- **Pflichtdateien/JSON:** ${st.files.summary}; Top-Level-Dateien: ${st.topFiles.join(', ')}`);
  const extCode = st.scan.external.filter((e) => e.code);
  const extDoc = st.scan.external.filter((e) => !e.code);
  P(`- **Externe URLs:** code=${extCode.length}, doc=${extDoc.length}; Tool-Skripte vom Scan ausgenommen: ${st.scan.toolingSkipped}; Secret-Muster: ${st.scan.secrets.length}`);
  if (extCode.length || st.scan.secrets.length) {
    for (const e of extCode.slice(0, 10)) P(`  - externe Code-URL: \`${e.file}:${e.line}\` ${trunc(e.url, 120)}`);
    for (const e of st.scan.secrets.slice(0, 10)) P(`  - Secret-Muster: \`${e.file}:${e.line}\` ${e.kind} \`${e.sample}\``);
  }
  P(`- **PNGs (Builder):** ${st.pngs.count} Dateien, gelistet=${st.pngs.listedUniqueCount}, ungelistet=${st.pngs.unlistedCount}, Fehler=${st.pngs.errors.length}, leer=${st.pngs.empty.length}, fehlende gelistete=${st.pngs.missingListed.length ? st.pngs.missingListed.join(', ') : 'keine'}`);
  for (const e of st.pngs.errors.slice(0, 10)) P(`  - PNG-Fehler: ${e.file}${e.error ? ' — ' + e.error : ''}${e.blank ? ' — blank' : ''}${e.dimsMatchManifest === false ? ' — Maße≠Manifest' : ''}${e.bytesMatchManifest === false ? ' — Bytes≠Manifest' : ''}`);
  P(`- **Builder-Cross-Check:** manifest.json gültig=${yes(st.filesDetail.manifest.valid)} (${st.filesDetail.manifest.bytes} B, screens=${st.manifestShape?.screens?.length ?? '–'}, screenshots=${st.manifestShape?.screenshotsCount ?? '–'}); Builder-checks.json gültig=${yes(st.filesDetail.checks.valid)} (${st.filesDetail.checks.bytes} B, Top-Keys: ${(st.checksJsonShape?.topKeys || []).join(', ')})`);
  P(`- **Dokumentierte Abweichungen (CONCEPT.md):** ${(st.conceptMd.deviations || []).length} Einträge${st.conceptMd.deviations?.length ? ' (u. a. ' + trunc(st.conceptMd.deviations.slice(0, 6).join(' / '), 420) + ')' : ''}`);
  P();

  // ---------------- 2 runtime ----------------
  H('Laufzeitprüfung');
  P(`- **Läden:** ${s.loadsOk}/${s.loadCount} ok; externe Requests=${s.externalRequests}; WebSockets=${s.websockets}; Console-Errors=${s.consoleErrors}; Page-Errors=${s.pageErrors}; lokale Request-Fehler=${s.failedLocalRequests}`);
  if ((rt.consoleErrors || []).length) for (const e of rt.consoleErrors.slice(0, 8)) P(`  - console: ${trunc(JSON.stringify(e), 240)}`);
  if ((rt.pageErrors || []).length) for (const e of rt.pageErrors.slice(0, 8)) P(`  - pageerror: ${trunc(JSON.stringify(e), 240)}`);
  if ((rt.failedLocalRequests || []).length) for (const e of rt.failedLocalRequests.slice(0, 8)) P(`  - local: ${trunc(JSON.stringify(e), 240)}`);
  if ((rt.externalRequests || []).length) for (const e of rt.externalRequests.slice(0, 8)) P(`  - external: ${trunc(JSON.stringify(e), 240)}`);
  P(`- **Screens aufgelöst (${rt.urlParam}):** ${(rt.screens || []).map((x) => x.id).join(', ') || '(keine)'}`);
  const probe = rt.screenProbe || [];
  if (probe.length) {
    P();
    P('| Screen | Quelle | URL | ok | textLen | activeView |');
    P('|---|---|---|---|---|---|');
    for (const p of probe) row([p.id, p.from, p.url, p.ok ? 'ja' : '**NEIN**', p.textLen, (p.activeView || []).join(', ') || p.bodyView || (p.authVisible ? 'auth' : '')]);
    P();
  }
  const badLoads = [];
  for (const l of rt.loads || []) {
    const errs = [];
    if (!l.ok) errs.push('load failed');
    if (l.themeApplied && !l.themeApplied.ok) errs.push('theme not applied');
    if (l.data) {
      if (l.data.overflowX || l.data.overflowPx > 0) errs.push(`overflow ${l.data.overflowPx}px`);
      const lay = l.data.layout || {};
      if (lay.offscreenCount) errs.push(`offscreen=${lay.offscreenCount}`);
      if (lay.clippedCount) errs.push(`clipped=${lay.clippedCount}`);
      if (lay.overlapCount) errs.push(`overlaps=${lay.overlapCount}`);
      if ((lay.brokenImages || []).length) errs.push(`brokenImgs=${lay.brokenImages.length}`);
    }
    if (errs.length) badLoads.push({ tag: l.tag, errs, data: l.data });
  }
  P(`- **Matrix/Overflow:** Themes-Mismatches=${s.themeMismatches}; Overflow-Läden=${s.overflowLoads} (max ${s.maxOverflowPx} px); offscreen=${s.offscreenControls}; abgeschnitten=${s.clippedTexts}; Overlaps=${s.overlaps}; kaputte Bilder=${s.brokenImages}; auffällige Läden=${badLoads.length}`);
  for (const b of badLoads.slice(0, 20)) P(`  - **${b.tag}**: ${b.errs.join(', ')}`);
  P();
  P('| Viewport | Theme | Läden | ok | theme-mismatch | overflow |');
  P('|---|---|---|---|---|---|');
  for (const vp of rt.viewports || []) for (const th of rt.themes || []) {
    const ls = (rt.loads || []).filter((l) => l.viewport === vp && l.theme === th);
    const bad = ls.filter((l) => !l.ok || !(l.themeApplied ? l.themeApplied.ok !== false : true) || !l.data || l.data.overflowX).length;
    row([vp, th, ls.length, ls.filter((l) => l.ok).length, ls.filter((l) => l.themeApplied && l.themeApplied.ok === false).length, ls.filter((l) => l.data && (l.data.overflowX || l.data.overflowPx > 0)).length || 0]);
  }
  P();

  // contrast
  P('**Kontrast (WCAG AA, sichtbare Textknoten + Placeholder):**');
  P();
  const nodes = s.contrastNodes || (rt.loads || []).filter((l) => l.data).reduce((a, l) => a + l.data.contrast.nodesChecked, 0);
  P(`- Textknoten: ${nodes}; Verstöße: **${s.contrastViolations}**; unbestimmt: **${s.contrastUncertain}**; kleinster Kontrast: ${s.contrastMinRatio ?? '–'}${s.contrastMinPair ? ` (${s.contrastMinPair.fg} auf ${s.contrastMinPair.bg}, ${s.contrastMinPair.threshold}:1, ${s.contrastMinPair.count}×)` : ''}`);
  const violMap = new Map();
  for (const ld of rt.loads || []) {
    if (!ld.ok || !ld.data) continue;
    for (const v of ld.data.contrast.violations || []) {
      const key = `${v.fg}|${v.bg}|${v.ratio}|${v.threshold}|${v.selector}|${v.text}`;
      if (!violMap.has(key)) violMap.set(key, { ...v, count: v.count, loads: [] });
      violMap.get(key).loads.push(ld.tag);
    }
  }
  if (violMap.size) {
    P();
    P('| fg | bg | Ratio | Soll | Größe/Gewicht | Element | Text | Anzahl | Läden (Bsp.) |');
    P('|---|---|---|---|---|---|---|---|---|');
    for (const v of [...violMap.values()].sort((a, b) => a.ratio - b.ratio).slice(0, 50)) row([v.fg, v.bg, v.ratio, v.threshold, `${v.fontSize}/${v.fontWeight}`, v.selector, trunc(v.text, 40), v.count, v.loads.slice(0, 3).join(', ') + (v.loads.length > 3 ? ` … (+${v.loads.length - 3})` : '')]);
  } else P('- **Verstöße:** keine.');
  const unc = new Map();
  for (const ld of rt.loads || []) {
    if (!ld.ok || !ld.data) continue;
    for (const u of ld.data.contrast.uncertainSamples || []) { const k = `${u.selector}|${u.reason}|${u.ratio}|${u.text}`; if (!unc.has(k)) unc.set(k, { ...u, loads: [] }); unc.get(k).loads.push(ld.tag); }
  }
  if (unc.size) {
    P();
    P('| Unbestimmt: Element | Ratio | Grund | Text | Läden |');
    P('|---|---|---|---|---|');
    for (const u of [...unc.values()].slice(0, 25)) row([u.selector, u.ratio == null ? '–' : u.ratio, u.reason, trunc(u.text, 40), u.loads.slice(0, 4).join(', ') + (u.loads.length > 4 ? ` … (+${u.loads.length - 4})` : '')]);
  }
  P();

  // touch
  P('**Touch-Ziele (390×844):**');
  P();
  P(`- Geprüft: ${s.touchChecked}; Verstöße: **${s.touchViolations}**; Inline-Links ausgenommen: ${(rt.loads || []).filter((l) => l.data).reduce((a, l) => a + (l.data.touch.excludedInlineCount || 0), 0)}.`);
  const touchAll = [];
  for (const ld of rt.loads || []) { if (!ld.ok || !ld.data) continue; for (const v of ld.data.touch.violations || []) touchAll.push({ tag: ld.tag, ...v }); }
  if (touchAll.length) {
    const tm = new Map();
    for (const v of touchAll) { const k = `${v.selector}|${v.w}|${v.h}|${v.text}`; if (!tm.has(k)) tm.set(k, { ...v, tags: [] }); tm.get(k).tags.push(v.tag); }
    P();
    P('| Element | w×h | Text | Läden |');
    P('|---|---|---|---|');
    for (const v of tm.values()) row([v.selector, `${v.w}×${v.h}`, trunc(v.text, 40), v.tags.slice(0, 3).join(', ') + (v.tags.length > 3 ? ` … (+${v.tags.length - 3})` : '')]);
  } else P('- **Verstöße:** keine.');
  P();

  // focus & motion
  P('**Fokus & Reduced Motion:**');
  P();
  const focusLoads = (rt.loads || []).filter((l) => l.focus);
  P(`- Fokus-Tests: ${focusLoads.length}; bestanden=${focusLoads.filter((l) => l.focus.pass).length}; fehlgeschlagen=${focusLoads.filter((l) => !l.focus.pass).length}`);
  for (const l of focusLoads.filter((l) => !l.focus.pass)) P(`  - **${l.tag}**: ${trunc(l.focus.detail, 220)}`);
  const motionLoads = (rt.loads || []).filter((l) => l.motion);
  const mOk = (m) => m.reducedMatches && m.slowAnimationCount === 0 && m.slowTransitionCount === 0 && m.runningSlowCount === 0;
  P(`- Reduced-Motion-Tests: ${motionLoads.length}; bestanden=${motionLoads.filter((l) => mOk(l.motion)).length}; fehlgeschlagen=${motionLoads.filter((l) => !mOk(l.motion)).length}`);
  for (const l of motionLoads.filter((l) => !mOk(l.motion))) P(`  - **${l.tag}**: reducedMatches=${l.motion.reducedMatches}, slowAnimations=${l.motion.slowAnimationCount}, slowTransitions=${l.motion.slowTransitionCount}, runningSlow=${l.motion.runningSlowCount}`);
  P(`- Theme-Strategie: ${[...new Set((rt.loads || []).filter((l) => l.themeApplied).map((l) => l.themeApplied.via))].join(', ') || '–'}; Mismatches=${s.themeMismatches}`);
  P();

  // ---------------- 3 layout invariants ----------------
  H('Layout-Treue (Original-Invarianten)');
  P(`- Status: **${rt.layoutInvariants?.status}** — ${rt.layoutInvariants?.summary || ''}`);
  P();
  P('| Invariante | Titel | Status | Messung/Detail |');
  P('|---|---|---|---|');
  for (const c of rt.layoutInvariants?.checks || []) row([c.id, c.title, c.ok ? 'PASS' : '**FAIL**', trunc(c.detail, 420)]);
  P();

  // ---------------- 4 parity ----------------
  H('Button-/Control-Parity gegen layout-contract.json');
  P(`- Status: **${rt.parity?.status}** — ${rt.parity?.summary || ''}`);
  if ((rt.parity?.missingRegions || []).length) P(`- fehlende Regionen im Contract: ${rt.parity.missingRegions.join(', ')}`);
  if ((rt.parity?.skippedRegions || []).length) P(`- übersprungen: ${rt.parity.skippedRegions.join(', ')}`);
  P();
  P('| Region | Status | erwartet | beobachtet/Matches | fehlend | Reihenfolge | akz. Abweichungen |');
  P('|---|---|---|---|---|---|---|');
  for (const r of rt.parity?.regions || []) {
    const matches = Array.isArray(r.matches) ? r.matches.length : r.matches;
    const observed = Array.isArray(r.observedControls) ? r.observedControls.length : r.observedControls;
    row([r.region, badge(r.status), r.expectedCount, `${observed ?? '–'} / ${matches ?? '–'}`, (r.missing || []).join(', ') || '–', r.orderOk === false ? '**FAIL**: ' + (r.orderViolations || []).map((o) => trunc(JSON.stringify(o), 80)).join('; ') : 'ok', (r.acceptedDeviations || []).map((d) => trunc(typeof d === 'string' ? d : JSON.stringify(d), 70)).join('; ') || '–']);
  }
  P();
  for (const r of (rt.parity?.regions || []).filter((x) => x.status === 'FAIL')) {
    P(`**Parity-Detail ${r.region}:**`);
    P();
    P(`- missing: ${trunc(JSON.stringify(r.missing || []), 600)}`);
    P(`- orderViolations: ${trunc(JSON.stringify(r.orderViolations || []), 800)}`);
    P();
  }

  // ---------------- 5 overlay a11y ----------------
  H('Overlay-A11y (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe)');
  P();
  P('| Overlay | geöffnet | Status | bg inert | activeInside | Fokusfalle escapes | Esc | return | Checks |');
  P('|---|---|---|---|---|---|---|---|---|');
  for (const t of rt.overlayTests || []) {
    const p = t.probe || {};
    row([t.label, yes(t.opened), t.pass ? 'PASS' : '**FAIL**', p.bgInert != null ? `${p.bgInert}/${p.bgTotal}` : '–', p.activeInside == null ? '–' : yes(p.activeInside), `${t.focusTrap?.escapes?.length ?? 0} (Tab ${t.focusTrap?.tabPresses ?? 0}, ShiftTab ${t.focusTrap?.shiftTabEscapes?.length ?? 0})`, t.escClose?.closed ? 'ok' : JSON.stringify(t.escClose || null).slice(0, 40), t.focusReturn?.ok != null ? yes(t.focusReturn.ok) : JSON.stringify(t.checks?.returnOk ?? '–'), trunc(JSON.stringify(t.checks || {}), 180)]);
  }
  P();
  for (const t of (rt.overlayTests || []).filter((x) => !x.pass)) {
    P(`**Overlay-Befund ${t.label}:**`);
    P();
    P(`- checks: ${JSON.stringify(t.checks || {})}`);
    P(`- bgTotal=${t.probe?.bgTotal}, bgInert=${t.probe?.bgInert}, bgMissingInert=${t.probe?.bgMissingInert}; bgMissingSamples=${trunc(JSON.stringify(t.probe?.bgMissingSamples || []), 400)}`);
    P(`- active=${t.probe?.activeSelector} (activeInside=${t.probe?.activeInside}); focusTrap escapes=${trunc(JSON.stringify(t.focusTrap?.escapes || []), 300)}; shiftTab escapes=${trunc(JSON.stringify(t.focusTrap?.shiftTabEscapes || []), 300)}`);
    P(`- return: ${trunc(JSON.stringify(t.focusReturn || t.returnInfo || null), 400)}; esc: ${trunc(JSON.stringify(t.escClose || null), 300)}`);
    P();
  }

  // ---------------- 6 interactions ----------------
  H('Interaktionen');
  P();
  P('| Interaktion | Status | Details |');
  P('|---|---|---|');
  for (const it of rt.interactions || []) {
    const detail = Object.fromEntries(Object.entries(it).filter(([k]) => !['name', 'pass'].includes(k)));
    row([it.name, it.pass ? 'PASS' : '**FAIL**', trunc(JSON.stringify(detail), 420)]);
  }
  P();

  // ---------------- mosaik guards ----------------
  if (rt.mosaikGuards) {
    const g = rt.mosaikGuards;
    H('Mosaik-Guards (Konzept-Ansprüche)');
    P(`- Status: **${g.status}** — ${g.summary}`);
    P();
    P('| Guard | Status | Detail |');
    P('|---|---|---|');
    for (const c of g.checks || []) row([`**${c.id}** — ${c.title}`, c.ok ? 'PASS' : '**FAIL**', c.detail]);
    P();
    const css = (g.checks || []).find((c) => c.id === 'mix_css_additive');
    if (css && css.chromeSelectors) {
      P(`- **mix.css-Chrome-Selektoren (Audit):** ${css.chromeSelectors.length ? css.chromeSelectors.map((x) => `\`${x.selector}\` (${x.materialOnly ? 'material-only' : 'STRUKTUR'}: ${x.decls.join('; ')})`).join('; ') : 'keine'}`);
      P();
    }
    if (css && ((css.chromeMixViolations || []).length || (css.chromeStructural || []).length || (css.hidingRules || []).length)) {
      P(`- CSS-Verstöße: chromeMix=${JSON.stringify(css.chromeMixViolations)}; chromeStructural=${JSON.stringify(css.chromeStructural)}; hiding=${JSON.stringify(css.hidingRules)}`);
      P();
    }
    const geom = (g.checks || []).find((c) => c.id === 'chrome_geometry_claim');
    if (geom) {
      P(`- **Chrome-Geometrie (gemessen):** ${JSON.stringify(geom.measured)}`);
      if ((geom.failures || []).length) P(`- **Geometrie-Abweichungen:** ${JSON.stringify(geom.failures)}`);
      P();
    }
    const noMix = (g.checks || []).find((c) => c.id === 'no_mix_in_chrome_dom');
    if (noMix && (noMix.violations || []).length) { P(`- **Chrome-mix-Verstöße:** ${JSON.stringify(noMix.violations.slice(0, 10))}`); P(); }
    if (g.states) {
      P('| Probe-State | mix-* gesamt | in Content | außerhalb | byArea | Chrome-mix | mix.css Regeln |');
      P('|---|---|---|---|---|---|---|');
      for (const name of g.stateNames || Object.keys(g.states)) {
        const x = g.states[name] || {};
        const m = x.mix || {};
        row([name, m.total ?? '–', m.inAllowed ?? '–', m.outsideCount ?? '–', JSON.stringify(m.byArea || {}), JSON.stringify(Object.fromEntries(Object.entries(m.chromeMix || {}).filter(([, v]) => v > 0))) || '{}', m.mixSheetRules ?? '–']);
      }
      P();
      const blocks = (g.checks || []).find((c) => c.id === 'mix_blocks_present');
      if (blocks) { P(`- **Content-Blöcke:** widgets=${blocks.projectsWidgets}, kpi=${blocks.statsKpi}, bars=${blocks.statsBars}, statsNote=${blocks.statsNote}, tasks=${blocks.scheduledTasks}, daySheetRows=${blocks.daySheetRows}`); P(); }
    }
  }

  // ---------------- control screenshots ----------------
  H('Eigene Kontroll-Screenshots');
  if (!(rt.controlShots || []).length) P('- keine Kontroll-Screenshots erzeugt (--no-shots oder Fehler).');
  else {
    P(`- Anzahl: ${rt.controlShots.length}; Verzeichnis: \`${meta.controlShotDir || 'png'}/\` (eigene Browser-Captures, keine Builder-PNGs kopiert).`);
    P();
    P('| Datei | Viewport | Screen | Theme | Bytes | w×h | SHA-256 (16) |');
    P('|---|---|---|---|---|---|---|');
    for (const c of rt.controlShots) row([c.file, c.viewport, c.screen, c.theme, c.bytes ?? '–', c.width ? `${c.width}×${c.height}` : '–', (c.sha256 || '').slice(0, 16)]);
  }
  P();

  // ---------------- gallery (v2 only) ----------------
  if (R === v2?.R) {
    H('Root-Galerie');
    if (!gl) P('- nicht in diesem Lauf geprüft — Kriterium `gallery` = **AUSSTEHEND** (Galerie-Gegenprüfung ist als Folgeauftrag nach Integrator-Fertigstellung vorgesehen; Lauf mit `--gallery-check`).');
    else {
      P(`- Status: **${gl.status}** · Datei: \`${gl.path}\` · existiert: ${yes(gl.exists)} · nennt atelier-v2: ${yes(gl.updatedWithAtelierV2)}`);
      if (gl.status === 'ausstehend') P('- Die Root-Galerie (`index.html`/`gallery.js`) nennt `atelier-v2` noch nicht; die Galerie-Gegenprüfung (Links, Bilder, Lightbox, Offline) bleibt **AUSSTEHEND**, bis der Integrator sie aktualisiert hat.');
      else if (gl.status === 'fehler') P(`- Galerie-Prüfung fehlgeschlagen: ${gl.error}`);
      else {
        P(`- Kennzahlen: ${JSON.stringify(gl.summary)}`);
        P(`- Kriterien: ${Object.entries(gl.criteria || {}).map(([k, v]) => `${k}=${v ? 'PASS' : 'FAIL'}`).join(', ')}`);
        P(`- Links intern: ${gl.links?.internal}; fehlend: ${(gl.links?.missing || []).length}; extern: ${(gl.links?.external || []).length}; fehlende Anker: ${(gl.links?.anchorsMissing || []).length}`);
        P(`- Bilder: ${gl.images?.count}; kaputt: ${(gl.images?.broken || []).length}`);
        if (gl.lightbox?.length) P(`- Lightbox: ${gl.lightbox.map((l) => `${l.viewport}: opened=${l.opened}, esc=${l.closedByEsc}`).join('; ')}`);
      }
    }
    P();
  }

  // ---------------- methodology ----------------
  H('Methodik, Grenzen, Notizen');
  P('- **Unabhängigkeit:** eigener 127.0.0.1-Server um `concepts/` (kein Netz; nicht-lokale Requests werden per Routing blockiert und protokolliert), Wegwerf-Browser-Kontext, eigene Kontrast-/Geometrie-/Fokus-/Motion-Messungen im DOM, eigener PNG-Decoder.');
  P('- **Kontrast:** Effektive Farben inkl. Alpha-Blending/Gradient-Stops/Placeholder; nicht auflösbare Hintergründe (`url()`, `backdrop-filter`, `background-clip:text`) zählen als „unbestimmt“ und nicht als PASS. Rein dekorative `aria-hidden`-Wasserzeichen werden nicht als Text gewertet.');
  P('- **Touch:** 390×844 (isMobile/hasTouch), Checkboxen/Radios über Label; reine Inline-Links im Fließtext ausgenommen; Toleranz 43,5 px.');
  P('- **Overlay-A11y:** Fokusfalle = 14× Tab + 5× Shift+Tab im Overlay; sichtbare Controls außerhalb müssen `inert` oder `aria-hidden="true"` als Vorfahren haben; Esc-Schließen + Fokus-Rückgabe an den Auslöser.');
  P('- **Reduced Motion:** Emulation `prefers-reduced-motion: reduce` + Reload; computed `animation-duration`/`transition-duration` > 0,05 s und laufende Web-Animations > 50 ms werden gewertet.');
  P('- **Layout-Treue:** Invarianten aus Original/Auftrag (Rail 72, Sidebar 320, Topbar 48, Chat-Spalte 760, Kalender 7×6, Settings 1180/3-spaltig, Login zentriert, Nav-Grid 3×3, Day-Sheet, Composer+Explorer ~473 px). „chatColumn“ = Main-Spalte, „chatHistory“ = Inhalts-Spalte (760). Abweichungen werden nur akzeptiert, wenn sie in `CONCEPT.md` als Mini-Abweichung dokumentiert sind.');
  P('- **Button-Parity:** je Contract-Key eigene URL + Live-DOM-Labels (sichtbare Controls + Text-Labels, deaktivierte inklusive); Alias-Normalisierung (`‹`/`›`→Zurück/Weiter, `STATS`→Statistik, `+ Neu`→aria-label), DOM-Reihenfolge je sichtbarer Zone, `Senden`/`+ Neues Projekt` positionsflexibel, kurze Labels nicht in langen Texten; `[screenshot]`-Regionen → SKIP.');
  P('- **Grenzen:** Click-Dummy ohne Backend; Klick-Dummy-Toasts sind keine Fehler; 1024-Viewport nur Matrix + Settings/Day-Sheet-Stichprobe; Kontrast wird nicht in geöffneten Overlays gemessen (Overlay-Inhalte über A11y/Interaktionen).');
  P();
  if ((rt.notes || []).length) {
    P('**Harness-Notizen:**');
    for (const n of rt.notes) P(`- ${trunc(n, 320)}`);
    P();
  }
  P('---');
  P();
}

for (const c of loaded) renderConcept(c);
P(`_Dateien: \`results.json\`, \`results-mosaik.json\`, \`checks.json\`, \`report.md\`, \`qa.mjs\`, \`report.mjs\`, \`png-stats.mjs\`, \`png/\`, \`png-mosaik/\` — alles unter \`evidence/qa/atelier-v2/\`._`);

fs.writeFileSync(path.join(HERE, 'report.md'), L.join('\n') + '\n');
console.log(`report.md geschrieben (${L.length} Zeilen, ${Buffer.byteLength(L.join('\n'))} B; Konzepte: ${loaded.map((c) => c.title).join(', ')})`);
