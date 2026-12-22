// Erzeugt alle PNG-Screenshots (1×, exakte Viewport-Maße) + manifest.json.
import { chromium } from '/home/steimerbyte/workspace/omp-web-steimerbyte/node_modules/playwright-core/index.mjs';
import { mkdir, writeFile, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document.getAnimations().filter((a) => {
      const t = a.effect && a.effect.getComputedTiming();
      return t && t.iterations !== Infinity && a.playState === 'running';
    });
    await Promise.race([Promise.all(finite.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
  });
  await page.waitForTimeout(80);
}

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PNG_DIR = path.join(ROOT, 'png');
const CHROME = '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const SHOTS = [
  // Desktop 1440×900
  { file: 'desktop-chat-dark.png', screen: 'chat', viewport: DESKTOP, theme: 'dark', viewportName: 'desktop', description: 'Chat: Run-Blöcke (User › Agent › Tool › Output), Inspector, Composer und Statuszeile; Icon-Rail + Omnibox + Sitzungs-Tabs.' },
  { file: 'desktop-chat-light.png', screen: 'chat', viewport: DESKTOP, theme: 'light', viewportName: 'desktop', description: 'Chat im Light-Theme (Blaupausenpapier, Kobalt).' },
  { file: 'desktop-nav-dark.png', screen: 'nav', viewport: DESKTOP, theme: 'dark', viewportName: 'desktop', description: '„Alles“-Slide-over: Projekte, Sitzungen, Orte & Werkzeuge links; Explorer mit Dateibaum und Datei-Vorschau rechts.' },
  { file: 'desktop-nav-light.png', screen: 'nav', viewport: DESKTOP, theme: 'light', viewportName: 'desktop', description: '„Alles“-Slide-over im Light-Theme.' },
  { file: 'desktop-calendar-dark.png', screen: 'calendar', viewport: DESKTOP, theme: 'dark', viewportName: 'desktop', description: 'Kalender: tastaturgetriebene Agenda (Design-Review omp-web ausgewählt), kompakte Wochenleiste, 6-Wochen-Raster, Termindetails und geplante Läufe (Newsletter KI-Tools · Mo 08:00).' },
  { file: 'desktop-calendar-light.png', screen: 'calendar', viewport: DESKTOP, theme: 'light', viewportName: 'desktop', description: 'Kalender im Light-Theme.' },
  { file: 'desktop-settings-dark.png', screen: 'settings', viewport: DESKTOP, theme: 'dark', viewportName: 'desktop', description: 'Einstellungen: Modelle & Rollen (default/smol/plan/task), Darstellung, Quick Phrases, Zugang, Accounts, Skills & Plugins;Aside mit Tastenkürzeln.' },
  { file: 'desktop-settings-light.png', screen: 'settings', viewport: DESKTOP, theme: 'light', viewportName: 'desktop', description: 'Einstellungen im Light-Theme.' },
  { file: 'desktop-login-dark.png', screen: 'login', viewport: DESKTOP, theme: 'dark', viewportName: 'desktop', description: 'Bonus: Login (/login) als Kommandozeilen-Karte mit Theme-Umschalter.' },
  { file: 'desktop-login-light.png', screen: 'login', viewport: DESKTOP, theme: 'light', viewportName: 'desktop', description: 'Bonus: Login im Light-Theme.' },
  // Mobil 390×844
  { file: 'mobile-chat-dark.png', screen: 'chat', viewport: MOBILE, theme: 'dark', viewportName: 'mobile', description: 'Mobil Chat: kein Rail, Bottom-Command-Bar, lesbares Run-Log, Composer mit 44-px-Zielen und Kontext-Strip.' },
  { file: 'mobile-chat-light.png', screen: 'chat', viewport: MOBILE, theme: 'light', viewportName: 'mobile', description: 'Mobil Chat im Light-Theme.' },
  { file: 'mobile-calendar-dark.png', screen: 'calendar', viewport: MOBILE, theme: 'dark', viewportName: 'mobile', description: 'Mobil Kalender: Agenda + kompakte Wochenleiste, Monatsraster ausgeblendet, Termine und geplante Läufe untereinander.' },
  { file: 'mobile-calendar-light.png', screen: 'calendar', viewport: MOBILE, theme: 'light', viewportName: 'mobile', description: 'Mobil Kalender im Light-Theme.' },
  { file: 'mobile-palette-dark.png', screen: 'palette', viewport: MOBILE, theme: 'dark', viewportName: 'mobile', description: 'Mobil Befehlspalette als Vollbild-Launcher (⌘K) mit Suche, Gruppen und 44-px-Zielen.' },
  { file: 'mobile-palette-light.png', screen: 'palette', viewport: MOBILE, theme: 'light', viewportName: 'mobile', description: 'Mobil Befehlspalette im Light-Theme.' },
  { file: 'mobile-settings-dark.png', screen: 'settings', viewport: MOBILE, theme: 'dark', viewportName: 'mobile', description: 'Bonus: Mobil Einstellungen mit horizontaler Bereichsleiste und 44-px-Formularzielen.' },
  { file: 'mobile-settings-light.png', screen: 'settings', viewport: MOBILE, theme: 'light', viewportName: 'mobile', description: 'Bonus: Mobil Einstellungen im Light-Theme.' },
];

const META = {
  slug: 'kommandobruecke',
  name: 'Kommandobrücke',
  paradigm: 'Command-first / Keyboard Launcher',
  thesis: 'Die App ist eine Kommandozentrale, die man mit der Tastatur steuert: schmale Icon-Rail, permanente Omnibox (⌘K) mit Befehlspalette, Sitzungen als Tabs (⌘1…⌘9), Chat als strukturiertes Monospace-Log mit Run-Blöcken, „Alles“-Slide-over statt dauerhafter Baum-Navigation und eine Statuszeile als Kommando-Leiste. Dark = Graphit-Navy mit elektrischem Blau + Warn-Amber, Light = Blaupausenpapier mit Kobalt; kein Mint, keine Hairline-Instrumententafel.',
};

async function main() {
  await mkdir(PNG_DIR, { recursive: true });
  const { origin, close } = await startServer();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const manifestShots = [];
  try {
    for (const shot of SHOTS) {
      const ctx = await browser.newContext({ viewport: shot.viewport, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      const url = `${origin}/index.html?screen=${shot.screen}&theme=${shot.theme}`;
      await page.goto(url, { waitUntil: 'networkidle' });
      await settle(page);
      const filePath = path.join(PNG_DIR, shot.file);
      await page.screenshot({ path: filePath, fullPage: false, type: 'png' });
      if (errors.length) console.warn('PAGE ERRORS', shot.file, errors);
      const buf = await readFile(filePath);
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      const bytes = (await stat(filePath)).size;
      manifestShots.push({
        file: `png/${shot.file}`,
        screen: shot.screen,
        viewport: `${shot.viewport.width}x${shot.viewport.height}`,
        viewportCategory: shot.viewportName,
        theme: shot.theme,
        description: shot.description,
        width,
        height,
        bytes,
      });
      console.log(`✓ ${shot.file}  ${width}×${height}  ${bytes} B`);
      await ctx.close();
    }
    const manifest = {
      ...META,
      generatedAt: new Date().toISOString(),
      browser: 'Google Chrome for Testing 157.0.8103.78 (headless, playwright-core 1.65.1)',
      renderNote: 'Exakte Viewport-Screenshots, 1×, ohne Geräte- oder Browser-Rahmen.',
      files: manifestShots,
      pngCount: manifestShots.length,
    };
    await writeFile(path.join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`manifest.json: ${manifestShots.length} PNGs`);
  } finally {
    await browser.close();
    await close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
