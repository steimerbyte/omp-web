#!/usr/bin/env node
// Reusable headless screenshot probe for the 2026-12 full design reset.
// Usage (from the repo root, under taskset -c 0,1):
//   taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/toolchain/probe.mjs
//
// Requires playwright-core (repo node_modules) and a Chrome/Chromium binary.
// Binary lookup order: $CHROME_BIN, then the known Chrome-for-Testing path
// shipped with omp's puppeteer cache. Override with CHROME_BIN=/path/to/chrome.
// All paths resolve relative to this script; no network is used.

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
if (!executablePath) throw new Error('No Chrome/Chromium binary found; set CHROME_BIN');

const pageUrl = pathToFileURL(path.join(here, 'probe.html')).href;
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];
const THEMES = ['light', 'dark'];

// PNG IHDR width/height: bytes 16..24 (big endian uint32).
function pngSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('ascii', 1, 4) !== 'PNG') throw new Error(`not a PNG: ${file}`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1'],
});

const results = [];
try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      locale: 'de-DE',
    });
    const page = await context.newPage();
    const failed = [];
    page.on('requestfailed', (r) => failed.push(`${r.url()} :: ${r.failure()?.errorText}`));
    await page.goto(pageUrl, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const report = await page.evaluate(() => window.__fontReport());

    // CDP proof that each sample actually paints with the custom WOFF2 face
    // (isCustomFont: true), not a system fallback.
    const cdp = await context.newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.sample' });
    const platformFonts = [];
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      platformFonts.push(fonts.map((f) => ({ family: f.familyName, custom: f.isCustomFont, glyphs: f.glyphCount })));
    }
    console.log(`[${vp.name}] platformFonts=`, JSON.stringify(platformFonts));

    for (const theme of THEMES) {
      await page.evaluate((t) => window.__setTheme(t), theme);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(100); // let style/paint settle
      const out = path.join(here, `probe-${vp.name}-${theme}.png`);
      await page.screenshot({ path: out, fullPage: false });
      const size = pngSize(out);
      results.push({ viewport: `${vp.width}x${vp.height}`, theme, file: path.basename(out), ...size });
      console.log(`${out} -> ${size.width}x${size.height} (${size.bytes} bytes)`);
    }
    console.log(`[${vp.name}] failedRequests=${failed.length}`, failed.length ? failed : '');
    console.log(`[${vp.name}] fontReport=`, JSON.stringify(report));
    await context.close();
  }
} finally {
  await browser.close();
}

const expected = new Map(VIEWPORTS.map((v) => [`${v.width}x${v.height}`, v]));
const bad = results.filter((r) => {
  const v = expected.get(r.viewport);
  return r.width !== v.width || r.height !== v.height;
});
if (bad.length) {
  console.error('PNG size mismatch:', bad);
  process.exit(1);
}
console.log('OK: all screenshots match requested viewport dimensions.');
