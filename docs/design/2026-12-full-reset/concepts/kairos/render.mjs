#!/usr/bin/env node
// Kairos — Screenshot-Renderer & manifest.json-Generator (offline, playwright-core).
// Usage (repo root): taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/kairos/render.mjs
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
if (!executablePath) throw new Error('Kein Chrome/Chromium gefunden; CHROME_BIN setzen.');

const pageUrl = pathToFileURL(path.join(here, 'index.html')).href;
const pngDir = path.join(here, 'png');
fs.mkdirSync(pngDir, { recursive: true });

const DESKTOP = { name: 'desktop', width: 1440, height: 900 };
const MOBILE = { name: 'mobile', width: 390, height: 844 };

const SHOTS = [
  { file: 'desktop-chat-dark.png', screen: 'chat', theme: 'dark', viewport: DESKTOP, description: 'Chat/Session-Workspace: Datums-Schiene, Activity-Stream mit User-Einträgen, aufgeklapptem Agent-Run (bash/read/edit/task) und eingeklapptem zweiten Run, Kontextkarte rechts, Composer mit Goal-/Vibe-Bar.' },
  { file: 'desktop-chat-light.png', screen: 'chat', theme: 'light', viewport: DESKTOP, description: 'Chat/Session-Workspace im Leinen-Theme (hell).' },
  { file: 'desktop-nav-dark.png', screen: 'nav', theme: 'dark', viewport: DESKTOP, description: 'Navigation als Slide-over „Register“ über der Sitzung: Sitzungsliste nach Tagen, Register-Schiene mit Explorer, Projekten, Bots, Worktrees, Terminal, Aufgaben, Kalender, Statistik, Newsletter, Skills & Plugins, Einstellungen.' },
  { file: 'desktop-nav-light.png', screen: 'nav', theme: 'light', viewport: DESKTOP, description: 'Register-Slide-over im Leinen-Theme.' },
  { file: 'desktop-calendar-dark.png', screen: 'calendar', theme: 'dark', viewport: DESKTOP, description: 'Tagesbuch: Kalenderstreifen mit 6-Wochen-Raster (KW 48–53, aktive KW 52), Tages-Ledger mit geplanten Läufen und Terminen, rechte Tagesübersicht mit Aufgaben-Schaltern.' },
  { file: 'desktop-calendar-light.png', screen: 'calendar', theme: 'light', viewport: DESKTOP, description: 'Tagesbuch/Kalender im Leinen-Theme.' },
  { file: 'desktop-settings-dark.png', screen: 'settings', theme: 'dark', viewport: DESKTOP, description: 'Einstellungs-Sheet: Abschnittsnavigation und Modell-/Rollen-Zeilen (default, smol, plan, task).' },
  { file: 'desktop-settings-light.png', screen: 'settings', theme: 'light', viewport: DESKTOP, description: 'Einstellungs-Sheet im Leinen-Theme.' },
  { file: 'desktop-login-dark.png', screen: 'login', theme: 'dark', viewport: DESKTOP, description: 'Login (/login): linke Tagesbuch-Bühne mit Timeline-Auszug, rechts Access-Passwort-Formular.' },
  { file: 'desktop-login-light.png', screen: 'login', theme: 'light', viewport: DESKTOP, description: 'Login im Leinen-Theme.' },
  { file: 'mobile-chat-dark.png', screen: 'chat', theme: 'dark', viewport: MOBILE, description: 'Mobile Chat-Ansicht (390×844): kompakte Top-Bar, Sticky-Tageskopf, Timeline-Feed mit Run-Karte, fixierter Bottom-Composer.' },
  { file: 'mobile-chat-light.png', screen: 'chat', theme: 'light', viewport: MOBILE, description: 'Mobile Chat-Ansicht im Leinen-Theme.' },
  { file: 'mobile-calendar-dark.png', screen: 'calendar', theme: 'dark', viewport: MOBILE, description: 'Mobile Tagesbuch-Ansicht: Sticky-Tageskopf, horizontaler Kalenderstreifen mit aktiver KW 52, Ledger mit geplanten Läufen und Terminen.' },
  { file: 'mobile-calendar-light.png', screen: 'calendar', theme: 'light', viewport: MOBILE, description: 'Mobile Tagesbuch-Ansicht im Leinen-Theme.' },
  { file: 'mobile-register-dark.png', screen: 'nav', theme: 'dark', viewport: MOBILE, description: 'Mobiles Register als Vollbild-Slide-over: horizontale Bereichs-Tabs, Sitzungsliste.' },
  { file: 'mobile-register-light.png', screen: 'nav', theme: 'light', viewport: MOBILE, description: 'Mobiles Register im Leinen-Theme.' },
];

function pngInfo(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('ascii', 1, 4) !== 'PNG') throw new Error('Kein PNG: ' + file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const browserVersion = await browser.version();
const files = [];

try {
  for (const shot of SHOTS) {
    const ctx = await browser.newContext({
      viewport: { width: shot.viewport.width, height: shot.viewport.height },
      deviceScaleFactor: 1,
      locale: 'de-DE',
      reducedMotion: 'no-preference',
    });
    const page = await ctx.newPage();
    const url = `${pageUrl}?screen=${shot.screen}&theme=${shot.theme}`;
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(shot.screen === 'nav' ? 1200 : 950);
    const out = path.join(pngDir, shot.file);
    await page.screenshot({ path: out, fullPage: false, animations: 'allow' });
    await ctx.close();
    const info = pngInfo(out);
    if (info.width !== shot.viewport.width || info.height !== shot.viewport.height) {
      throw new Error(`PNG-Maße falsch für ${shot.file}: ${info.width}×${info.height}`);
    }
    files.push({
      file: `png/${shot.file}`,
      screen: shot.screen,
      viewport: shot.viewport.name,
      theme: shot.theme,
      width: info.width,
      height: info.height,
      bytes: info.bytes,
      description: shot.description,
    });
    console.log(`${shot.file}  ${info.width}x${info.height}  ${info.bytes} B`);
  }
} finally {
  await browser.close();
}

const manifest = {
  slug: 'kairos',
  name: 'Kairos',
  paradigm: 'Timeline / Activity Ledger („Tagesbuch“)',
  thesis: 'Der Workspace ist ein chronologisches Protokoll: Datums-Schiene links, Activity-Stream mit Zeitachse und Run-Blöcken in der Mitte, kontextuelle Karte rechts. Kalender-Events und Scheduled Tasks sind Einträge auf demselben Tages-Ledger; Navigation als Slide-over „Register“, Settings als Einstellungs-Sheet.',
  entry: 'index.html',
  query: '?screen=chat|nav|calendar|settings|login&theme=dark|light',
  browser: { name: 'Google Chrome for Testing', version: browserVersion.replace(/^.*?\//, ''), engine: 'Chromium', executablePath },
  generatedAt: new Date().toISOString(),
  count: files.length,
  files,
};
fs.writeFileSync(path.join(here, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`manifest.json geschrieben: ${files.length} PNGs · Browser ${browserVersion}`);
