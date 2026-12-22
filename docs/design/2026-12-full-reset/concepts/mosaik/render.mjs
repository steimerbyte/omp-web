#!/usr/bin/env node
// Mosaik – PNG-Screenshots + manifest.json (offline, Playwright-core + lokales Chrome)
// Usage (repo root): taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/mosaik/render.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../../..');
const require = createRequire(path.join(repoRoot, 'package.json'));
const { chromium } = require('playwright-core');

const CHROME = [
  process.env.CHROME_BIN,
  '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('Kein Chrome/Chromium gefunden; CHROME_BIN setzen.');

const INDEX = pathToFileURL(path.join(here, 'index.html')).href;
const PNG_DIR = path.join(here, 'png');
fs.mkdirSync(PNG_DIR, { recursive: true });

const DESKTOP = { name: 'desktop', width: 1440, height: 900 };
const MOBILE = { name: 'mobile', width: 390, height: 844 };

const SHOTS = [
  // Desktop 1440×900
  { file: 'desktop-chat-dark.png', screen: 'chat', theme: 'dark', viewport: DESKTOP, description: 'Chat/Session-Workspace: große Chat-Karte mit bunten Tool-Chips (bash/read/edit/task), Composer als eigene Karte, Sitzungs-, Ziel- und Subagenten-Karten im Rail.' },
  { file: 'desktop-chat-light.png', screen: 'chat', theme: 'light', viewport: DESKTOP, description: 'Chat/Session-Workspace in „Paper & Pop“: Paper-Grund, weiße Karten, Kobalt-/Tangerine-/Salbei-/Rose-Tints.' },
  { file: 'desktop-nav-dark.png', screen: 'nav', theme: 'dark', viewport: DESKTOP, description: 'Übersicht: Bento-Board mit Sitzungen, Projekten, Kalender, Dateien, Subagenten, Terminal, Scheduled Tasks, Bots und Quick Phrases („Night Pop“).' },
  { file: 'desktop-nav-light.png', screen: 'nav', theme: 'light', viewport: DESKTOP, description: 'Übersicht: Bento-Board in „Paper & Pop“ mit getönten Kategorie-Karten.' },
  { file: 'desktop-calendar-dark.png', screen: 'calendar', theme: 'dark', viewport: DESKTOP, description: 'Kalender: Bento-Monat Dezember 2026 mit KW-Spalte, heutigem Tag (21.) und Termin-Pills, Tages-Karten, Aufgaben-Karten und Scheduled Task.' },
  { file: 'desktop-calendar-light.png', screen: 'calendar', theme: 'light', viewport: DESKTOP, description: 'Kalender in „Paper & Pop“ mit farbigen Termin-Karten.' },
  { file: 'desktop-settings-dark.png', screen: 'settings', theme: 'dark', viewport: DESKTOP, description: 'Einstellungen: Kachel-Galerie mit Modellen & Rollen (default/smol/plan/task), Theme, Quick Phrases, Zugriff und Skills & Plugins.' },
  { file: 'desktop-settings-light.png', screen: 'settings', theme: 'light', viewport: DESKTOP, description: 'Einstellungen in „Paper & Pop“ mit getönten Kacheln.' },
  { file: 'desktop-login-dark.png', screen: 'login', theme: 'dark', viewport: DESKTOP, description: 'Bonus: Login (/login) mit geteilter Mosaik-Karte und Passwortfeld.' },
  { file: 'desktop-login-light.png', screen: 'login', theme: 'light', viewport: DESKTOP, description: 'Bonus: Login in „Paper & Pop“.' },
  // Mobile 390×844
  { file: 'mobile-chat-dark.png', screen: 'chat', theme: 'dark', viewport: MOBILE, description: 'Mobil: Chat als Vollbild-Sheet mit Composer-Karte (Rollen-Segment, Thinking, Senden) und Bottom-Tab-Bar.' },
  { file: 'mobile-chat-light.png', screen: 'chat', theme: 'light', viewport: MOBILE, description: 'Mobil: Chat als Vollbild-Sheet in „Paper & Pop“.' },
  { file: 'mobile-calendar-dark.png', screen: 'calendar', theme: 'dark', viewport: MOBILE, description: 'Mobil: Kalender mit kompaktem Monatsraster (Event-Punkte), Tages-Karten und Aufgaben.' },
  { file: 'mobile-calendar-light.png', screen: 'calendar', theme: 'light', viewport: MOBILE, description: 'Mobil: Kalender in „Paper & Pop“.' },
  { file: 'mobile-nav-dark.png', screen: 'nav', theme: 'dark', viewport: MOBILE, description: 'Mobil: Übersicht als 2-spaltiges Widget-Raster (Sitzungen, Projekte, Kalender, Dateien, Subagenten).' },
  { file: 'mobile-nav-light.png', screen: 'nav', theme: 'light', viewport: MOBILE, description: 'Mobil: Übersicht in „Paper & Pop“.' },
  { file: 'mobile-settings-dark.png', screen: 'settings', theme: 'dark', viewport: MOBILE, description: 'Mobil: Einstellungen als 2-spaltige Kachel-Galerie mit Theme-Umschalter.' },
  { file: 'mobile-settings-light.png', screen: 'settings', theme: 'light', viewport: MOBILE, description: 'Mobil: Einstellungen in „Paper & Pop“.' },
];

function pngSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('ascii', 1, 4) !== 'PNG') throw new Error('Kein PNG: ' + file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1', '--font-render-hinting=none'],
});
const context = await browser.newContext({ deviceScaleFactor: 1 });
const page = await context.newPage();

const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const results = [];
try {
  for (const shot of SHOTS) {
    await page.setViewportSize({ width: shot.viewport.width, height: shot.viewport.height });
    const url = `${INDEX}?screen=${shot.screen}&theme=${shot.theme}`;
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    const out = path.join(PNG_DIR, shot.file);
    await page.screenshot({ path: out, fullPage: false, type: 'png' });
    const { width, height } = pngSize(out);
    const bytes = fs.statSync(out).size;
    if (width !== shot.viewport.width || height !== shot.viewport.height) {
      throw new Error(`Maßabweichung ${shot.file}: ${width}×${height}`);
    }
    results.push({
      file: `png/${shot.file}`,
      screen: shot.screen,
      viewport: shot.viewport.name,
      theme: shot.theme,
      description: shot.description,
      width,
      height,
      bytes,
    });
    console.log(`✓ ${shot.file} ${width}×${height} ${bytes} B`);
  }
} finally {
  await browser.close();
}

if (errors.length) {
  console.error('Browser-Fehler:', errors);
  process.exitCode = 1;
}

const browserVersion = await (async () => {
  try {
    const { execFileSync } = await import('node:child_process');
    return execFileSync(CHROME, ['--version'], { encoding: 'utf8' }).trim();
  } catch (_) { return 'Google Chrome for Testing (Chromium)'; }
})();

const manifest = {
  slug: 'mosaik',
  name: 'Mosaik',
  paradigm: 'Modular Bento Cards / Widget Workspace',
  thesis: 'Die App ist ein modulares Bento-Board aus großzügig gerundeten Karten (18–24 px) mit kategorischen Farbtints statt grauer Flächen. Keine dauerhafte linke Sidebar: oben eine App-Bar mit Workspace-/Projekt-Switcher, Suche und Avatar; Sitzungen als Karten-Grid, Chat als große Karte mit bunten Tool-Chips und Composer als eigene Karte; Navigation/Explorer als Kacheln; Kalender als Bento-Monat + Termin-Karten + Aufgaben-Karten; Settings als Kachel-Galerie mit Detail-Sheet.',
  conceptDoc: 'CONCEPT.md',
  entry: 'index.html',
  controls: '?screen=chat|nav|calendar|settings|login&theme=dark|light (Default: chat/dark); Mobil ≤480 px responsiv',
  fonts: ['Space Grotesk (fonts/space-grotesk.woff2)', 'Inter (fonts/inter-variable.woff2, fonts/inter-latin-ext.woff2)', 'Geist Mono (fonts/geist-mono-400.woff2, fonts/geist-mono-latin-ext.woff2)'],
  viewports: { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } },
  screenshots: results,
};

fs.writeFileSync(path.join(here, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`manifest.json geschrieben (${results.length} PNGs, ${results.reduce((a, r) => a + r.bytes, 0)} B gesamt)`);
