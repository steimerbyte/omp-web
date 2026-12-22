// Atelier — Screenshot-Renderer (Playwright-core + lokales Chrome for Testing).
// Aufruf: taskset -c 0,1 node render.mjs [basis-url]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.argv[2] || 'http://127.0.0.1:8137';
const CHROME = '/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';

const SHOTS = [
  { file: 'desktop-chat-dark.png', screen: 'chat', theme: 'dark', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-chat-light.png', screen: 'chat', theme: 'light', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-nav-dark.png', screen: 'nav', theme: 'dark', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-nav-light.png', screen: 'nav', theme: 'light', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-calendar-dark.png', screen: 'calendar', theme: 'dark', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-calendar-light.png', screen: 'calendar', theme: 'light', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-settings-dark.png', screen: 'settings', theme: 'dark', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'desktop-settings-light.png', screen: 'settings', theme: 'light', viewport: 'desktop', width: 1440, height: 900 },
  { file: 'mobile-chat-dark.png', screen: 'chat', theme: 'dark', viewport: 'mobile', width: 390, height: 844 },
  { file: 'mobile-chat-light.png', screen: 'chat', theme: 'light', viewport: 'mobile', width: 390, height: 844 },
  { file: 'mobile-calendar-dark.png', screen: 'calendar', theme: 'dark', viewport: 'mobile', width: 390, height: 844 },
  { file: 'mobile-calendar-light.png', screen: 'calendar', theme: 'light', viewport: 'mobile', width: 390, height: 844 }
];

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1']
});
console.log('Browser:', await browser.version());

for (const shot of SHOTS) {
  const mobile = shot.viewport === 'mobile';
  const ctx = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    colorScheme: shot.theme,
    reducedMotion: 'no-preference'
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${BASE}/index.html?screen=${shot.screen}&theme=${shot.theme}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(850);
  await page.screenshot({ path: path.join(DIR, 'png', shot.file), fullPage: false, type: 'png' });
  console.log(shot.file, errors.length ? `ERRORS: ${errors.join(' | ')}` : 'ok');
  await ctx.close();
}
await browser.close();
