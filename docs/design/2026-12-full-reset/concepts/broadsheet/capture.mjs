// Broadsheet screenshot capture — offline via file://, Chrome for Testing 157 + playwright-core
// Run: taskset -c 0,1 node capture.mjs
import { chromium } from '../../../../../node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME_BIN || '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';
const INDEX = pathToFileURL(path.join(__dirname, 'index.html')).href;
const PNG_DIR = path.join(__dirname, 'png');
fs.mkdirSync(PNG_DIR, { recursive: true });

const ICON = 'solid 16-px-Glyph, 2-px-Fokusring';
const SHOTS = [];
for (const screen of ['chat', 'nav', 'calendar', 'settings', 'login']) {
  for (const theme of ['dark', 'light']) {
    SHOTS.push({ file: `desktop-${screen}-${theme}.png`, screen, theme, viewport: 'desktop', width: 1440, height: 900 });
  }
}
for (const screen of ['chat', 'calendar']) {
  for (const theme of ['dark', 'light']) {
    SHOTS.push({ file: `mobile-${screen}-${theme}.png`, screen, theme, viewport: 'mobile', width: 390, height: 844 });
  }
}

const DESCRIPTIONS = {
  'chat': 'Sitzungs-Workspace: links Projekt-/Sitzungsbaum (236 px), Mitte Transkript mit Run-Struktur und Tool-Call-Zeilen, rechts Kontext-Rail (308 px) mit Sitzungsfakten, Subagenten, geänderten Dateien und nächsten Terminen; Composer mit Modell-/Rollen-/Tool-Chips, Thinking, Kontext-Meter und Vibe-/Goal-Bar.',
  'nav': 'Arbeitspult: KPI-Streifen, dichte Sitzungstabelle (8 Sitzungen), Scheduled-Tasks-Tabelle mit Aktiv-Toggles, rechte Rail mit Projektfakten, Worktrees, Bots und Skills/Plugins.',
  'calendar': 'Kalender: Wochen-Ressourcenraster Mo–Fr 08:00–18:00 mit Zeit-Slots, Jetzt-Linie 11:42, Feiertagsspalten, Aufgaben-/Cron-Spalte und Tagesübersicht in der Rail.',
  'settings': 'Einstellungen: zweigeteiltes Formular-Pane mit Kategorien links und Rollen-/Modell-Tabelle, Providern und Formularzeilen rechts; Konfigurations- und Kontrast-Rail.',
  'login': 'Bonus: Login mit Broadsheet-Masthead, Passwortfeld, Angemeldet-bleiben-Schalter und lokalem Hinweis.'
};

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bytes: b.length };
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--hide-scrollbars']
});
const version = await browser.version();
const errors = [];
const entries = [];

for (const shot of SHOTS) {
  const ctx = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference'
  });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`${shot.file}: console ${m.text()}`); });
  page.on('pageerror', e => errors.push(`${shot.file}: pageerror ${e.message}`));
  await page.goto(`${INDEX}?screen=${shot.screen}&theme=${shot.theme}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(180);
  const out = path.join(PNG_DIR, shot.file);
  await page.screenshot({ path: out, fullPage: false });
  const sz = pngSize(out);
  if (sz.width !== shot.width || sz.height !== shot.height) {
    errors.push(`${shot.file}: PNG size ${sz.width}x${sz.height} != ${shot.width}x${shot.height}`);
  }
  const fontsOk = await page.evaluate(() => document.fonts.check('12px Inter') && document.fonts.check('12px "Geist Mono"'));
  if (!fontsOk) errors.push(`${shot.file}: local fonts not loaded`);
  entries.push({
    file: `png/${shot.file}`,
    screen: shot.screen,
    viewport: shot.viewport,
    theme: shot.theme,
    width: sz.width,
    height: sz.height,
    bytes: sz.bytes,
    description: DESCRIPTIONS[shot.screen] + (shot.viewport === 'mobile' ? ' Mobil 390×844: Topbar, Feed, Composer und 4er-Bottom-Tab-Bar (Kalender als Tages-Feed mit Wochenstreifen).' : '')
  });
  await ctx.close();
}
await browser.close();

const manifest = {
  slug: 'broadsheet',
  name: 'Broadsheet',
  paradigm: 'Dense Pro Console / Newsroom Ops',
  thesis: 'Informationsdichtes professionelles Arbeitspult: drei Panes gleichzeitig, tabellarische Zahlen, Inter 12–13 px + Geist Mono, Slate/Newsprint mit Vermilion-Akzent, 1-px-Rahmen und Radii 2–6 px.',
  generatedAt: new Date().toISOString(),
  browser: { name: 'Chrome for Testing', version: version.replace(/^HeadlessChrome\//, '').replace(/^Chrome\//, ''), engine: 'Chromium', executable: CHROME },
  mobileSecondView: 'mobile-calendar',
  images: entries
};
fs.writeFileSync(path.join(__dirname, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`captured ${entries.length} PNGs · ${version} · errors: ${errors.length}`);
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
