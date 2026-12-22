#!/usr/bin/env node
/* Atelier × Original × Mosaik — Offline-Renderer (Item #114, omp-web full design reset)
 *
 * Rendert alle PNGs in png/ aus dem lokalen Click-Dummy (kein Netz, keine Dependencies
 * ausser playwright-core aus dem Repo-node_modules + lokales Chrome for Testing),
 * prueft dabei 0 externe Requests / 0 Console- oder Page-Errors und schreibt danach
 * die Screenshot-Metadaten (Bytes, Dimensionen, SHA-256) in manifest.json.
 *
 * Usage (aus dem Repo-Root, bitte unter globalem Build-Lock + 2 Kernen):
 *   flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-original-mosaik/render.mjs'
 *   node .../render.mjs --manifest-only    # nur manifest.json aus vorhandenen PNGs neu berechnen
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../../../../..');
const PNG_DIR = path.join(HERE, 'png');
const MANIFEST_FILE = path.join(HERE, 'manifest.json');
const MANIFEST_ONLY = process.argv.includes('--manifest-only');

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
function findChrome() {
  const p = CHROME_CANDIDATES.find((c) => { try { return fs.existsSync(c); } catch { return false; } });
  if (!p) throw new Error('Kein Chrome/Chromium gefunden; CHROME_BIN setzen.');
  return p;
}
function loadPlaywright() {
  const req = createRequire(path.join(REPO_ROOT, 'package.json'));
  return req('playwright-core');
}

const VIEWPORTS = {
  desktop: { name: 'desktop', width: 1440, height: 900 },
  mobile: { name: 'mobile', width: 390, height: 844 },
};

/* Jede Aufnahme entspricht einem echten Zustand des Click-Dummys (?view=…&theme=…&overlay=…). */
const SHOTS = [
  // ---------- Desktop 1440×900 ----------
  { file: 'desktop-chat-dark.png', vp: 'desktop', theme: 'dark', screen: 'chat', query: 'view=chat', desc: 'Chat-Sitzung (Original-Shell, Atelier-Papier, Material an Prozess-/Antwortblöcken)' },
  { file: 'desktop-chat-light.png', vp: 'desktop', theme: 'light', screen: 'chat', query: 'view=chat&theme=light', desc: 'Chat-Sitzung hell (Editorial Paper)' },
  { file: 'desktop-chat-empty-dark.png', vp: 'desktop', theme: 'dark', screen: 'empty', query: 'view=empty', desc: 'Neue Sitzung / Empty-State (Original-Layout, Materialkanten)' },
  { file: 'desktop-explorer-dark.png', vp: 'desktop', theme: 'dark', screen: 'explorer', query: 'view=explorer&file=README.md', desc: 'Explorer mit Datei-Panel rechts (Original 3-Spalten-Layout)' },
  { file: 'desktop-calendar-month-dark.png', vp: 'desktop', theme: 'dark', screen: 'calendar', query: 'view=calendar', desc: 'Kalender Monat (Original-Toolbar, 7×6-Raster, Mosaik nur als Chip-/Kartenmaterial)' },
  { file: 'desktop-calendar-month-light.png', vp: 'desktop', theme: 'light', screen: 'calendar', query: 'view=calendar&theme=light', desc: 'Kalender Monat hell' },
  { file: 'desktop-calendar-week-dark.png', vp: 'desktop', theme: 'dark', screen: 'calendar', query: 'view=calendar&cal=week', desc: 'Kalender Woche' },
  { file: 'desktop-calendar-day-dark.png', vp: 'desktop', theme: 'dark', screen: 'calendar', query: 'view=calendar&cal=day', desc: 'Kalender Tag' },
  { file: 'desktop-day-sheet-dark.png', vp: 'desktop', theme: 'dark', screen: 'calendar', overlay: 'day-sheet', query: 'view=calendar&overlay=day-sheet&date=2026-12-21', desc: 'Day-Sheet mit Mosaik-Karten pro Termin (Tints je Terminfarbe)' },
  { file: 'desktop-day-sheet-light.png', vp: 'desktop', theme: 'light', screen: 'calendar', overlay: 'day-sheet', query: 'view=calendar&overlay=day-sheet&date=2026-12-21&theme=light', desc: 'Day-Sheet hell mit Mosaik-Karten', mosaik: true },
  { file: 'desktop-event-dialog-dark.png', vp: 'desktop', theme: 'dark', screen: 'calendar', overlay: 'event-dialog', query: 'view=calendar&overlay=event-dialog&date=2026-12-21', desc: 'Event-Dialog (Original-Felder und Footer)' },
  { file: 'desktop-projects-dark.png', vp: 'desktop', theme: 'dark', screen: 'projects', query: 'view=projects', desc: 'Projekte: Bento-Widget-Reihe + Bento-Projektkacheln mit Sub-Zellen', mosaik: true },
  { file: 'desktop-projects-light.png', vp: 'desktop', theme: 'light', screen: 'projects', query: 'view=projects&theme=light', desc: 'Projekte hell: Bento-Widgets + Projektkacheln', mosaik: true },
  { file: 'desktop-stats-dark.png', vp: 'desktop', theme: 'dark', screen: 'stats', query: 'view=stats', desc: 'Statistik: KPI-Bento-Grid aus Demo-Sitzungen', mosaik: true },
  { file: 'desktop-stats-light.png', vp: 'desktop', theme: 'light', screen: 'stats', query: 'view=stats&theme=light', desc: 'Statistik hell: KPI-Bento-Grid', mosaik: true },
  { file: 'desktop-scheduled-dark.png', vp: 'desktop', theme: 'dark', screen: 'scheduled', query: 'view=scheduled', desc: 'Geplante Aufgaben: modulare Bento-Task-Kacheln mit Sub-Zellen', mosaik: true },
  { file: 'desktop-scheduled-light.png', vp: 'desktop', theme: 'light', screen: 'scheduled', query: 'view=scheduled&theme=light', desc: 'Geplante Aufgaben hell: Bento-Task-Kacheln', mosaik: true },
  { file: 'desktop-skills-dark.png', vp: 'desktop', theme: 'dark', screen: 'skills', query: 'view=skills', desc: 'Skills (Original-Layout, Atelier-Papier)' },
  { file: 'desktop-newsletter-dark.png', vp: 'desktop', theme: 'dark', screen: 'newsletter', query: 'view=newsletter', desc: 'Newsletter (Original-Leerzustand)' },
  { file: 'desktop-settings-models-dark.png', vp: 'desktop', theme: 'dark', screen: 'settings', overlay: 'settings', query: 'view=chat&overlay=settings&tab=models', desc: 'Einstellungen (Original-Fenstergeometrie, Mosaik nur Kartenmaterial)' },
  { file: 'desktop-settings-themes-light.png', vp: 'desktop', theme: 'light', screen: 'settings', overlay: 'settings', query: 'view=chat&overlay=settings&tab=themes&theme=light', desc: 'Einstellungen Themes hell' },
  { file: 'desktop-login-dark.png', vp: 'desktop', theme: 'dark', screen: 'login', query: 'view=login', desc: 'Login (zentrierte Original-Karte, Mosaik-Kartenkante + Tint-Streifen)' },
  { file: 'desktop-login-light.png', vp: 'desktop', theme: 'light', screen: 'login', query: 'view=login&theme=light', desc: 'Login hell' },
  { file: 'desktop-recover-dark.png', vp: 'desktop', theme: 'dark', screen: 'recover', query: 'view=recover', desc: 'Passwort wiederherstellen' },
  { file: 'desktop-lightbox-dark.png', vp: 'desktop', theme: 'dark', screen: 'chat', overlay: 'lightbox', query: 'view=chat&overlay=lightbox', desc: 'Lightbox (Esc schließt, Original-Overlay)' },
  // ---------- Mobil 390×844 ----------
  { file: 'mobile-chat-dark.png', vp: 'mobile', theme: 'dark', screen: 'chat', query: 'view=chat', desc: 'Mobil: Chat mit Original-Topbar (2 Zeilen) und Drawer-Trigger' },
  { file: 'mobile-chat-light.png', vp: 'mobile', theme: 'light', screen: 'chat', query: 'view=chat&theme=light', desc: 'Mobil: Chat hell' },
  { file: 'mobile-chat-empty-dark.png', vp: 'mobile', theme: 'dark', screen: 'empty', query: 'view=empty', desc: 'Mobil: Neue Sitzung' },
  { file: 'mobile-calendar-dark.png', vp: 'mobile', theme: 'dark', screen: 'calendar', query: 'view=calendar', desc: 'Mobil: Kalender Monat (7×6-Raster, Day-Sheet als Drilldown)' },
  { file: 'mobile-day-sheet-dark.png', vp: 'mobile', theme: 'dark', screen: 'calendar', overlay: 'day-sheet', query: 'view=calendar&overlay=day-sheet&date=2026-12-21', desc: 'Mobil: Day-Sheet mit Mosaik-Karten', mosaik: true },
  { file: 'mobile-projects-dark.png', vp: 'mobile', theme: 'dark', screen: 'projects', query: 'view=projects', desc: 'Mobil: Projekte mit Bento-Widgets (2 Spalten) und Bento-Projektkacheln', mosaik: true },
  { file: 'mobile-projects-light.png', vp: 'mobile', theme: 'light', screen: 'projects', query: 'view=projects&theme=light', desc: 'Mobil: Projekte hell', mosaik: true },
  { file: 'mobile-stats-dark.png', vp: 'mobile', theme: 'dark', screen: 'stats', query: 'view=stats', desc: 'Mobil: Statistik KPI-Bento', mosaik: true },
  { file: 'mobile-stats-light.png', vp: 'mobile', theme: 'light', screen: 'stats', query: 'view=stats&theme=light', desc: 'Mobil: Statistik hell', mosaik: true },
  { file: 'mobile-scheduled-dark.png', vp: 'mobile', theme: 'dark', screen: 'scheduled', query: 'view=scheduled', desc: 'Mobil: Geplante Aufgaben als Bento-Task-Kacheln', mosaik: true },
  { file: 'mobile-scheduled-light.png', vp: 'mobile', theme: 'light', screen: 'scheduled', query: 'view=scheduled&theme=light', desc: 'Mobil: Geplante Aufgaben hell', mosaik: true },
  { file: 'mobile-nav-dark.png', vp: 'mobile', theme: 'dark', screen: 'chat', overlay: 'nav', query: 'view=chat&overlay=nav', desc: 'Mobil: 3×3-Navigationsgrid (Original)' },
  { file: 'mobile-drawer-dark.png', vp: 'mobile', theme: 'dark', screen: 'chat', overlay: 'drawer', query: 'view=chat&overlay=drawer', desc: 'Mobil: Sidebar-Drawer (Original)' },
  { file: 'mobile-settings-dark.png', vp: 'mobile', theme: 'dark', screen: 'settings', overlay: 'settings', query: 'view=chat&overlay=settings&tab=models', desc: 'Mobil: Einstellungen' },
  { file: 'mobile-login-dark.png', vp: 'mobile', theme: 'dark', screen: 'login', query: 'view=login', desc: 'Mobil: Login' },
  { file: 'mobile-login-light.png', vp: 'mobile', theme: 'light', screen: 'login', query: 'view=login&theme=light', desc: 'Mobil: Login hell' },
];

const SCREENS = [
  { id: 'chat', url: 'index.html?view=chat', title: 'Chat (Sitzung, Original-Shell)' },
  { id: 'empty', url: 'index.html?view=empty', title: 'Neue Sitzung (Empty-State)' },
  { id: 'calendar', url: 'index.html?view=calendar', title: 'Kalender (Monat/Woche/Tag + Day-Sheet + Event-Dialog)' },
  { id: 'scheduled', url: 'index.html?view=scheduled', title: 'Geplante Aufgaben (Bento-Task-Kacheln)' },
  { id: 'projects', url: 'index.html?view=projects', title: 'Projekte (Bento-Widgets + Projektkacheln)' },
  { id: 'stats', url: 'index.html?view=stats', title: 'Statistik (KPI-Bento-Grid)' },
  { id: 'skills', url: 'index.html?view=skills', title: 'Skills' },
  { id: 'newsletter', url: 'index.html?view=newsletter', title: 'Newsletter' },
  { id: 'explorer', url: 'index.html?view=explorer&file=README.md', title: 'Explorer / Datei-Panel' },
  { id: 'login', url: 'index.html?view=login', title: 'Login' },
  { id: 'recover', url: 'index.html?view=recover', title: 'Passwort wiederherstellen' },
];

function pngDims(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return { width: 0, height: 0 };
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};
function startServer(root) {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/') rel = '/index.html';
      const abs = path.resolve(root, `.${rel}`);
      if (!abs.startsWith(root + path.sep) && abs !== root) { res.writeHead(403); res.end('forbidden'); return; }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
      const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      fs.createReadStream(abs).pipe(res);
    } catch (e) { res.writeHead(500); res.end('error'); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

function buildManifest() {
  const shots = SHOTS.map((s) => {
    const vp = VIEWPORTS[s.vp];
    const abs = path.join(PNG_DIR, s.file);
    if (!fs.existsSync(abs)) throw new Error(`PNG fehlt: png/${s.file}`);
    const buf = fs.readFileSync(abs);
    const dim = pngDims(buf);
    return {
      file: `png/${s.file}`,
      screen: s.screen,
      ...(s.overlay ? { overlay: s.overlay } : {}),
      theme: s.theme,
      viewport: `${s.vp}-${vp.width}x${vp.height}`,
      viewportPx: `${vp.width}x${vp.height}`,
      width: dim.width,
      height: dim.height,
      bytes: buf.length,
      sha256: sha256(buf),
      description: s.desc,
      ...(s.mosaik ? { mosaikInfluence: true } : {}),
    };
  });
  const manifest = {
    slug: 'atelier-original-mosaik',
    item: 114,
    name: 'Atelier × Original × Mosaik — Editorial Bento Workspace',
    shortName: 'Atelier × Original × Mosaik',
    paradigm: 'Original-Layout + Atelier-v2-Visual + Mosaik-Bento (additiv)',
    thesis: 'Das Original bleibt in Position, Reihenfolge, Beschriftung und Funktion unangetastet: Rail 72, Sidebar 320, Topbar 48, Chat 760, Kalender 7×6, Composer, Settings, Login und mobile Navigation sind identisch zu Original/Atelier v2. Atelier v2 liefert das ruhige Editorial-Paper-/Night-Studio-Material (P052, Inter, Geist Mono, Terrakotta, AA-Kontrast, Fokus, reduzierte Bewegung). Mosaik steuert additiv modulare Bento-Flächen bei — nur in bestehenden Content-Bereichen (Projekte, Statistik, Geplante Aufgaben, Day-Sheet-Einträge) plus Kartenmaterial an Chat-/Settings-/Login-Blöcken; keine neue Navigation, keine verschobenen oder ersetzten Original-Buttons.',
    entry: 'index.html',
    concept: 'CONCEPT.md',
    verification: { script: 'verify.mjs', renderer: 'render.mjs', checks: 'checks.json', contract: 'evidence/original-layout/layout-contract.json' },
    checks: 'checks.json',
    renderer: 'render.mjs',
    browser: 'Chrome for Testing 157 (headless, playwright-core aus Repo-node_modules)',
    date: '2026-12-21',
    offline: true,
    externalRequests: 0,
    urlState: {
      view: '?view=chat|empty|explorer|calendar|scheduled|projects|skills|newsletter|stats|login|recover',
      theme: '?theme=dark|light',
      calendar: '?cal=month|week|day&date=YYYY-MM-DD',
      overlays: '?overlay=settings&tab=… | day-sheet | event-dialog | lightbox | nav | drawer | search',
    },
    screens: SCREENS,
    viewports: Object.values(VIEWPORTS),
    fonts: [
      { family: 'P052', role: 'Display-Serif', source: 'lokale Systemschrift, Fallback Palatino / Noto Serif / Georgia (kein Download)' },
      { family: 'Inter', role: 'Body/UI', source: 'fonts/inter-variable.woff2 + fonts/inter-latin-ext.woff2 (SIL OFL 1.1)' },
      { family: 'Geist Mono', role: 'Meta/Labels', source: 'fonts/geist-mono-400.woff2 + fonts/geist-mono-latin-ext.woff2 (SIL OFL 1.1)' },
    ],
    layoutFidelity: {
      source: 'Original omp-web (evidence/ist) + evidence/original-layout/layout-contract.json',
      rule: 'Position, Reihenfolge, Beschriftung und Funktion aller Original-Buttons, der Navigation und des Kalender-Layouts bleiben unverändert.',
      shell: { rail: 72, sidebar: 320, topbar: 48, chatColumnMax: 760, filePaneRight: 575, mobileNavGrid: '3×3' },
      calendar: { grid: '7×6 (Mo–So, 42 Zellen)', toolbarOrder: ['‹', 'Heute', '›', 'Monatstitel', 'KW', 'Terminanzahl', 'MONAT', 'WOCHE', 'TAG', 'ICS IMPORTIEREN', 'ERINNERUNGEN ERLAUBEN', '+ Neuer Termin'] },
      noOriginalMoved: true,
    },
    mosaikInfluence: {
      additiveOnly: true,
      where: [
        { screen: 'projects', file: 'index.html + mix.css', what: 'Bento-Widget-Reihe (Heute, Sitzungen, Offene Tasks, Nächster Termin, Status) zwischen Filterleiste und Projektliste; Projektkarten als Bento-Tiles mit Kopf (Status, Fortschritt), Git-Zeile, Kennzahlen-Sub-Grid, Pfad-Tile und Aktionsfuss (Öffnen → / Trash)' },
        { screen: 'stats', file: 'index.html + mix.css', what: 'KPI-Bento-Grid mit variablen Spannen (Sitzungen, Nachrichten, Tokens, Kosten, Turns je Sitzung, Kontext, Geplante Aufgaben) + Demo-Hinweis; Original-Header und Zeitraum-Tabs unverändert' },
        { screen: 'scheduled', file: 'index.html (Klasse) + mix.css', what: 'Bento-Task-Kacheln (7/5/12-Spannen) mit getöntem Titelblock, Meta-Sub-Zellen (Nächster Lauf, Letzter Lauf, Demo-Hinweis) und einer Aktionszeile (Switch, Bearbeiten, Jetzt ausführen, Kebab) — Reihenfolge und Funktion unverändert' },
        { screen: 'calendar', file: 'mix.css', what: 'nur Material: Day-Sheet-Einträge als kompakte Karten mit Tint je Terminfarbe; Monats-Chips mit ruhiger Kante — Raster, Toolbar, Buttons unverändert' },
        { screen: 'chat / settings / login', file: 'mix.css', what: 'nur Kartenmaterial: Prozessblock- und Nutzerblase-Tints, Radien an Tool-Zeilen, Code-/Tabellenblöcken, Settings-Karten und Auth-Karte/Streifen — keine Layout- oder Navigationseingriffe' },
      ],
      tokens: 'ausschliesslich Atelier-v2-Tokens (--chip-*-bg/-ink, --surface, --surface-2, --ink, --muted, --line, --shadow-1/2, --ease) — solide Flächen, keine Verläufe/Blur',
    },
    screenshots: shots,
  };
  fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

async function render() {
  const { chromium } = loadPlaywright();
  fs.mkdirSync(PNG_DIR, { recursive: true });
  // Reste frueherer Laeufe entfernen, damit png/ exakt der Shot-Liste entspricht.
  const wanted = new Set(SHOTS.map((s) => s.file));
  for (const f of fs.readdirSync(PNG_DIR)) if (f.endsWith('.png') && !wanted.has(f)) fs.unlinkSync(path.join(PNG_DIR, f));

  const { server, port } = await startServer(HERE);
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    executablePath: findChrome(), headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1', '--disable-background-networking', '--disable-component-update', '--no-first-run'],
  });
  const external = [], failedLocal = [], consoleErrors = [], pageErrors = [];
  const isLocal = (u) => u.startsWith(`${base}/`) || u === base;
  try {
    for (const vpName of Object.keys(VIEWPORTS)) {
      const vp = VIEWPORTS[vpName];
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, locale: 'de-DE' });
      await context.route('**/*', async (route) => {
        const req = route.request(); const u = req.url();
        if (isLocal(u) || /^(data|blob|about):/.test(u)) { try { await route.continue(); } catch (e) {} }
        else { external.push({ shot: vpName, url: u.slice(0, 180), resourceType: req.resourceType() }); try { await route.abort('blockedbyclient'); } catch (e) {} }
      });
      const page = await context.newPage();
      page.on('requestfailed', (req) => { const u = req.url(); if (isLocal(u) && !/\/favicon\.ico$/.test(u)) failedLocal.push({ url: u.replace(base, ''), error: req.failure()?.errorText }); });
      page.on('response', (res) => { const u = res.url(); if (isLocal(u) && res.status() >= 400 && !/\/favicon\.ico$/.test(u)) failedLocal.push({ url: u.replace(base, ''), status: res.status() }); });
      page.on('console', (msg) => { if (msg.type() === 'error' || msg.type() === 'warning') consoleErrors.push({ type: msg.type(), text: msg.text().slice(0, 240) }); });
      page.on('pageerror', (err) => pageErrors.push({ message: String(err && err.message ? err.message : err).slice(0, 240) }));
      for (const shot of SHOTS.filter((s) => s.vp === vpName)) {
        await page.goto(`${base}/index.html?${shot.query}`, { waitUntil: 'load', timeout: 25000 });
        await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()));
        await page.waitForTimeout(550);
        const out = path.join(PNG_DIR, shot.file);
        await page.screenshot({ path: out, fullPage: false, animations: 'disabled' });
        const buf = fs.readFileSync(out);
        const dim = pngDims(buf);
        console.log(`${shot.file} ${dim.width}x${dim.height} ${(buf.length / 1024).toFixed(1)} kB`);
      }
      await context.close();
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  if (external.length || failedLocal.length || consoleErrors.length || pageErrors.length) {
    console.error('Render-Fehler:', JSON.stringify({ external: external.length, failedLocal: failedLocal.length, consoleErrors: consoleErrors.length, pageErrors: pageErrors.length }, null, 2));
    if (external.length) console.error('external', external.slice(0, 5));
    if (failedLocal.length) console.error('failedLocal', failedLocal.slice(0, 5));
    if (consoleErrors.length) console.error('console', consoleErrors.slice(0, 5));
    if (pageErrors.length) console.error('pageErrors', pageErrors.slice(0, 5));
    process.exit(1);
  }
}

if (MANIFEST_ONLY) {
  const m = buildManifest();
  console.log(`manifest.json aus ${m.screenshots.length} vorhandenen PNGs aktualisiert.`);
} else {
  await render();
  const m = buildManifest();
  console.log(`Fertig: ${m.screenshots.length} PNGs gerendert, 0 externe Requests, 0 Console-/Page-Errors, manifest.json aktualisiert.`);
}
