#!/usr/bin/env node
// Studio Noir — Screenshot-Renderer für den Click-Dummy.
// Usage (Repo-Root): taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/studio-noir/shoot.mjs
// Offline: file:// + lokale Fonts, keine Netzwerkrequests.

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
const pngDir = path.join(here, 'png');
fs.mkdirSync(pngDir, { recursive: true });

const DESKTOP = { name: 'desktop', width: 1440, height: 900 };
const MOBILE = { name: 'mobile', width: 390, height: 844 };

const SHOTS = [
  { screen: 'chat', viewport: DESKTOP, themes: ['dark', 'light'], description: 'Chat/Session-Workspace: zentrale Glasplatte mit Transkript, Tool-Calls (bash/read/edit/task), Composer und kontextueller Glasplatte (Dateien, Subagenten, Session-Fakten).' },
  { screen: 'nav', viewport: DESKTOP, themes: ['dark', 'light'], description: 'Sitzungen als Deck: gestapelte Hero-Karte mit Vibe-Ziel, weitere Sitzungen, Projekte, Werkzeuge, Bots und Heute-Statistiken.' },
  { screen: 'calendar', viewport: DESKTOP, themes: ['dark', 'light'], description: 'Kalender: schwebendes 6-Wochen-Glasraster Dezember 2026 mit Tageskarte (21. Dez) und Scheduled-Task-Liste.' },
  { screen: 'settings', viewport: DESKTOP, themes: ['dark', 'light'], description: 'Einstellungen als rechte Slide-over-Schicht über abgedimmtem Canvas: Rollen default/smol/plan/task, Tabs, Modellwahl.' },
  { screen: 'login', viewport: DESKTOP, themes: ['dark', 'light'], description: 'Login /login (Bonus): zentrale Glaskarte mit Access-Passwort über atmosphärischem Canvas.' },
  { screen: 'chat', viewport: MOBILE, themes: ['dark', 'light'], description: 'Mobiles Chat-Layout (390×844): gestapelte Glasplatte, kompakter Composer als Glas-Pille, schwebendes Bottom-Dock.' },
  { screen: 'calendar', viewport: MOBILE, themes: ['dark', 'light'], description: 'Mobile Kalenderansicht (390×844): 6-Wochen-Raster mit Event-Punkten, Tageskarte, runder FAB, schwebendes Bottom-Dock.' },
];

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files'],
});
const version = browser.version();
const results = [];
const problems = [];

for (const shot of SHOTS) {
  for (const theme of shot.themes) {
    const context = await browser.newContext({
      viewport: { width: shot.viewport.width, height: shot.viewport.height },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${shot.screen}/${theme}] console: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`[${shot.screen}/${theme}] pageerror: ${e.message}`));
    page.on('request', (r) => { const u = r.url(); if (!/^(file:|data:|blob:|about:)/.test(u)) problems.push(`[${shot.screen}/${theme}] external request: ${u}`); });
    await page.goto(`${pageUrl}?screen=${shot.screen}&theme=${theme}`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(750);
    const file = `${shot.viewport.name}-${shot.screen}-${theme}.png`;
    const out = path.join(pngDir, file);
    await page.screenshot({ path: out, animations: 'disabled', fullPage: false });
    const buf = fs.readFileSync(out);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    results.push({ file, screen: shot.screen, viewport: shot.viewport.name, theme, description: shot.description, width, height, bytes: buf.length });
    console.log(`${file}  ${width}x${height}  ${(buf.length / 1024).toFixed(1)} KiB`);
    await context.close();
  }
}

await browser.close();
const browserInfo = { name: 'Google Chrome for Testing', version, headless: true, playwright_core: require('playwright-core/package.json').version };
const generatedAt = new Date().toISOString();
fs.writeFileSync(path.join(here, 'shoot-result.json'), JSON.stringify({ browser: browserInfo, generatedAt, results, problems }, null, 2));

// manifest.json — alle PNGs + Konzept-Metadaten
const VIEWPORTS = { desktop: { width: DESKTOP.width, height: DESKTOP.height }, mobile: { width: MOBILE.width, height: MOBILE.height } };
const manifest = {
  slug: 'studio-noir',
  name: 'Studio Noir',
  paradigm: 'Spatial Glass / Atmospheric Canvas',
  thesis: 'Konzentration auf das Gespräch, getragen von atmosphärischem Licht: Glasplatten schweben über einem langsamen Farbraum, Sitzungen stapeln sich als Deck, Einstellungen schieben sich als Slide-over über den Canvas. Ruhig, taktil, dunkel-elegant mit einem hellen Tageslicht-Gegenstück.',
  generatedAt,
  browser: browserInfo,
  images: results.map((r) => ({ ...r, viewportSize: VIEWPORTS[r.viewport] })),
};
fs.writeFileSync(path.join(here, 'manifest.json'), JSON.stringify(manifest, null, 2));
if (problems.length) { console.error('PROBLEME:', problems); process.exitCode = 1; }
