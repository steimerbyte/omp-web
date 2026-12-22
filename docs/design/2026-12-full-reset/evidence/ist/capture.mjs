#!/usr/bin/env node
// Ist-Aufnahme fuer Item #114 (UI/UX-Audit omp-web).
// Erzeugt PNG-Screenshots (1x, exakte Viewports) + manifest.json + measurements.json.
// Lauf (Repo-Root, Build unter .next-design-audit auf 127.0.0.1:30149):
//   AUDIT_BASIC=$(printf 'omp:audit-demo-pass' | base64 -w0) \
//   OMP_AUDIT_BASE=http://127.0.0.1:30149 taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/ist/capture.mjs
// Browser: $CHROME_BIN oder der Puppeteer-Chrome-Pfad (Chrome for Testing 157).
// Demo-Daten liegen ausschliesslich im Wegwerf-HOME/PI_CODING_AGENT_DIR (siehe README.md).

import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../../../..");
const require = createRequire(path.join(repoRoot, "package.json"));
const { chromium } = require("playwright-core");

const BASE = process.env.OMP_AUDIT_BASE || "http://127.0.0.1:30149";
const BASIC = process.env.AUDIT_BASIC || "";
const OUT = here;
const SHOTS = path.join(OUT, "screenshots");
fs.mkdirSync(SHOTS, { recursive: true });

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  "/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error("Kein Chrome/Chromium gefunden; CHROME_BIN setzen.");

const DATE = "2026-12-21";
const RESUME = process.env.OMP_AUDIT_RESUME === "1";
const VIEWPORTS = {
  "1440x900": { width: 1440, height: 900, mobile: false },
  "1024x768": { width: 1024, height: 768, mobile: false },
  "390x844": { width: 390, height: 844, mobile: true },
};
const SESSION_MAIN = "11111111-aaaa-4bbb-8ccc-000000000001";
const SESSION_LONG = "33333333-cccc-4ddd-8eee-000000000003";
const PROJECT = "/tmp/omp-audit-project";

function pngSize(file) {
  const buf = fs.readFileSync(file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1"],
});

const manifest = [];
const measurements = {};
const consoleErrors = [];

async function newPage(viewportName, theme, { auth = true } = {}) {
  const vp = VIEWPORTS[viewportName];
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    locale: "de-DE",
    isMobile: vp.mobile,
    hasTouch: vp.mobile,
    ...(auth && BASIC ? { extraHTTPHeaders: { Authorization: `Basic ${BASIC}` } } : {}),
  });
  await ctx.addInitScript((t) => {
    try {
      localStorage.setItem("pi-theme", t);
      localStorage.setItem("omp-theme", t);
    } catch {}
  }, theme);
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push({ url: page.url(), text: m.text().slice(0, 240) });
  });
  page.on("pageerror", (e) => consoleErrors.push({ url: page.url(), text: `PAGEERROR ${e.message}`.slice(0, 240) }));
  return { ctx, page };
}

async function settle(page, ms = 1400) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(RESUME ? Math.min(ms, 900) : ms);
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
}

async function snap(page, file, meta) {
  const out = path.join(SHOTS, file);
  if (!(RESUME && fs.existsSync(out))) await page.screenshot({ path: out, fullPage: false });
  const size = pngSize(out);
  const vp = VIEWPORTS[meta.viewport];
  if (size.width !== vp.width || size.height !== vp.height) {
    throw new Error(`${file}: PNG ${size.width}x${size.height} != ${vp.width}x${vp.height}`);
  }
  manifest.push({ file: `screenshots/${file}`, ...meta, width: size.width, height: size.height, bytes: size.bytes, date: DATE });
  console.log(`shot ${file} ${size.width}x${size.height} ${size.bytes}B`);
}

async function measure(page, key) {
  const data = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;
      return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    };
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return false;
      return r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh;
    };
    const overflowers = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 || r.left < -1) {
        if (["HTML", "BODY"].includes(el.tagName)) continue;
        overflowers.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.className || "").toString().slice(0, 60),
          text: (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 40),
          left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
        });
      }
    }
    // font-size histogram of visible text-bearing elements
    const fsBuckets = { under10: 0, "10-11": 0, "12-13": 0, "14-15": 0, "16plus": 0 };
    let textEls = 0;
    const tinySamples = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.children.length > 0 || !visible(el)) continue;
      const t = (el.textContent || "").trim();
      if (!t) continue;
      textEls++;
      const f = parseFloat(getComputedStyle(el).fontSize);
      if (f < 10) fsBuckets.under10++;
      else if (f < 12) fsBuckets["10-11"]++;
      else if (f < 14) fsBuckets["12-13"]++;
      else if (f < 16) fsBuckets["14-15"]++;
      else fsBuckets["16plus"]++;
      if (f < 12 && tinySamples.length < 8) tinySamples.push({ text: t.slice(0, 28), size: f });
    }
    // touch targets
    const controls = [...document.querySelectorAll("button, a, [role='button'], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(visible);
    const small = controls
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          tag: el.tagName.toLowerCase(),
          text: (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.title || "").replace(/\s+/g, " ").slice(0, 26),
          w: Math.round(r.width), h: Math.round(r.height),
        };
      })
      .filter((c) => c.w < 44 || c.h < 44);
    const smallExamples = small.slice(0, 14);
    // tokens and contrast
    const cs = getComputedStyle(document.documentElement);
    const tok = {};
    for (const name of ["bg","bg-panel","bg-hover","bg-selected","border","border-strong","text","text-muted","text-dim","accent","accent-fg","accent-hover","user-bg","assistant-bg","tool-bg","success","danger","warning","violet"]) {
      tok[name] = cs.getPropertyValue(`--${name}`).trim();
    }
    const radiusButtons = [...document.querySelectorAll("button")].filter(visible).map((b) => getComputedStyle(b).borderRadius);
    const inlineStyled = document.querySelectorAll("[style]").length;
    const totalEls = document.querySelectorAll("body *").length;
    return {
      url: location.href,
      themeClass: document.documentElement.className,
      vw, vh,
      scroll: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight },
      overflowers: { count: overflowers.length, sample: overflowers.slice(0, 10) },
      geometry: {
        rail: rect(".app-rail"),
        sidebar: rect("#session-sidebar"),
        sidebarInner: rect(".sidebar-container"),
        topbar: rect(".topbar, .chat-topbar, [data-topbar]") || rect("header"),
        composer: rect("[class*='composer'], .chat-input-container, form"),
        chatColumn: rect(".chat-messages, .messages, .chat-scroll") || rect("[class*='message-list']"),
      },
      fonts: { buckets: fsBuckets, textEls, tinySamples },
      touch: { visibleControls: controls.length, under44: small.length, examples: smallExamples },
      inlineStyled, totalEls, buttons: controls.length,
      radiusButtonsSample: [...new Set(radiusButtons)].slice(0, 5),
      tokens: tok,
    };
  });
  measurements[key] = data;
  return data;
}

function parseHex(c) {
  c = c.trim();
  if (c.startsWith("#")) {
    let h = c.slice(1);
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) return m[1].split(",").slice(0,3).map((x) => parseFloat(x));
  return null;
}
function lum([r,g,b]) {
  const f = (v) => { v/=255; return v<=0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4; };
  return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);
}
function contrast(a, b) {
  const la = lum(a), lb = lum(b);
  return +((Math.max(la,lb)+0.05)/(Math.min(la,lb)+0.05)).toFixed(2);
}
const PAIRS = [
  ["text","bg"],["text","bg-panel"],["text-muted","bg"],["text-muted","bg-panel"],
  ["text-dim","bg"],["text-dim","bg-panel"],["text-dim","bg-hover"],
  ["accent","bg"],["accent","bg-panel"],["accent-fg","accent"],
  ["border","bg-panel"],["border-strong","bg-panel"],
  ["danger","bg-panel"],["success","bg-panel"],["warning","bg-panel"],["violet","bg-panel"],
];

// ---------- 1. Login / Recover (ohne Auth-Header) ----------
for (const theme of ["dark", "light"]) {
  for (const vp of ["1440x900", "390x844"]) {
    const { ctx, page } = await newPage(vp, theme, { auth: false });
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await settle(page, 900);
    await snap(page, `login-${theme}-${vp}.png`, { route: "/login", viewport: vp, theme, state: "Login-Formular", method: "lokaler Produktionsbuild (Demo-HOME)", note: "ohne Zugangsdaten" });
    if (vp === "1440x900") await measure(page, `login-${theme}-${vp}`);
    await ctx.close();
  }
}
{
  const { ctx, page } = await newPage("1440x900", "dark", { auth: false });
  await page.goto(`${BASE}/recover`, { waitUntil: "domcontentloaded" });
  await settle(page, 900);
  await snap(page, "recover-dark-1440x900.png", { route: "/recover", viewport: "1440x900", theme: "dark", state: "Passwort-Wiederherstellung", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await ctx.close();
}

// ---------- 2. Chat: Session, Empty, Overfull ----------
for (const [vp, theme, tag] of [
  ["1440x900", "dark", "chat-session-dark-1440x900"],
  ["1440x900", "light", "chat-session-light-1440x900"],
  ["1024x768", "dark", "chat-session-dark-1024x768"],
  ["390x844", "dark", "chat-session-dark-390x844"],
  ["390x844", "light", "chat-session-light-390x844"],
]) {
  const { ctx, page } = await newPage(vp, theme);
  await page.goto(`${BASE}/?session=${SESSION_MAIN}`, { waitUntil: "networkidle" });
  await settle(page, 1500);
  await snap(page, `${tag}.png`, { route: `/?session=${SESSION_MAIN}`, viewport: vp, theme, state: "Chat mit Session/Verlauf (Demo-Daten)", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, tag);
  await ctx.close();
}
for (const [vp, theme, tag] of [
  ["1440x900", "dark", "chat-empty-dark-1440x900"],
  ["1440x900", "light", "chat-empty-light-1440x900"],
  ["390x844", "dark", "chat-empty-dark-390x844"],
]) {
  const { ctx, page } = await newPage(vp, theme);
  await page.goto(`${BASE}/?cwd=${encodeURIComponent(PROJECT)}`, { waitUntil: "networkidle" });
  await settle(page, 1500);
  await snap(page, `${tag}.png`, { route: `/?cwd=${PROJECT}`, viewport: vp, theme, state: "Neue/leere Session", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, tag);
  await ctx.close();
}
for (const [vp, theme, tag, scroll] of [
  ["1440x900", "dark", "chat-overfull-dark-1440x900", false],
  ["390x844", "dark", "chat-overfull-dark-390x844", false],
  ["390x844", "dark", "chat-overfull-scrolled-dark-390x844", true],
]) {
  const { ctx, page } = await newPage(vp, theme);
  await page.goto(`${BASE}/?session=${SESSION_LONG}`, { waitUntil: "networkidle" });
  await settle(page, 1500);
  if (scroll) {
    await page.evaluate(() => {
      const els = [...document.querySelectorAll("*")].filter((el) => el.scrollHeight > el.clientHeight + 20);
      for (const el of els) el.scrollTop = el.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
    });
    await page.waitForTimeout(500);
  }
  await snap(page, `${tag}.png`, { route: `/?session=${SESSION_LONG}`, viewport: vp, theme, state: scroll ? "Überfüllter Chat, ans Ende gescrollt" : "Überfüllter/langer Chat (Demo-Daten)", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, tag);
  await ctx.close();
}

// ---------- 3. Navigation / Explorer / Mobile Drawer ----------
{
  const { ctx, page } = await newPage("1440x900", "dark");
  await page.goto(`${BASE}/?session=${SESSION_MAIN}`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  const row = page.locator("#session-sidebar").getByText("README.md", { exact: true }).first();
  if (await row.count()) await row.click({ timeout: 3000 }).catch(() => {});
  await settle(page, 1200);
  await snap(page, "explorer-file-open-dark-1440x900.png", { route: `/?session=${SESSION_MAIN}`, viewport: "1440x900", theme: "dark", state: "Datei-Explorer mit geöffneter Datei (README.md)", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, "explorer-file-open-dark-1440x900");
  await ctx.close();
}
{
  const { ctx, page } = await newPage("390x844", "dark");
  await page.goto(`${BASE}/?session=${SESSION_MAIN}`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  const btn = page.locator('button[aria-label="Sidebar anzeigen"]');
  if (await btn.count()) await btn.first().click();
  await page.waitForTimeout(700);
  await snap(page, "sidebar-drawer-open-dark-390x844.png", { route: `/?session=${SESSION_MAIN}`, viewport: "390x844", theme: "dark", state: "Mobile Sidebar als Drawer geöffnet", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await ctx.close();
}
{
  const { ctx, page } = await newPage("390x844", "dark");
  await page.goto(`${BASE}/?session=${SESSION_MAIN}`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  const btn = page.locator('button[aria-label="Navigation öffnen"]');
  if (await btn.count()) await btn.first().click();
  await page.waitForTimeout(700);
  await snap(page, "mobile-nav-grid-open-dark-390x844.png", { route: `/?session=${SESSION_MAIN}`, viewport: "390x844", theme: "dark", state: "Mobile Navigation (Nav-Grid) geöffnet", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await ctx.close();
}

// ---------- 4. Kalender ----------
for (const [vp, theme, tag, action] of [
  ["1440x900", "dark", "calendar-month-dark-1440x900", null],
  ["1440x900", "light", "calendar-month-light-1440x900", null],
  ["390x844", "dark", "calendar-month-dark-390x844", null],
  ["1440x900", "dark", "calendar-week-dark-1440x900", "WOCHE"],
]) {
  const { ctx, page } = await newPage(vp, theme);
  await page.goto(`${BASE}/?view=calendar`, { waitUntil: "networkidle" });
  await settle(page, 1300);
  if (action) {
    const b = page.locator("button").filter({ hasText: new RegExp(`^${action}$`, "i") }).first();
    if (await b.count()) await b.first().click();
    await page.waitForTimeout(900);
  }
  await snap(page, `${tag}.png`, { route: "/?view=calendar", viewport: vp, theme, state: action ? `Kalender ${action}` : "Kalender Monatsansicht (Demo-Termine Dez. 2026)", method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, tag);
  await ctx.close();
}
{
  const { ctx, page } = await newPage("1440x900", "dark");
  await page.goto(`${BASE}/?view=calendar`, { waitUntil: "networkidle" });
  await settle(page, 1300);
  const b = page.getByRole("button", { name: "Neuer Termin", exact: true });
  if (await b.count()) await b.first().click();
  await page.waitForTimeout(900);
  const dialog = await page.locator('[role="dialog"]').count();
  if (dialog) {
    await snap(page, "calendar-event-dialog-dark-1440x900.png", { route: "/?view=calendar", viewport: "1440x900", theme: "dark", state: "Event-Dialog (Neuer Termin)", method: "lokaler Produktionsbuild (Demo-HOME)" });
  }
  await ctx.close();
}
{
  const { ctx, page } = await newPage("390x844", "dark");
  await page.goto(`${BASE}/?view=calendar`, { waitUntil: "networkidle" });
  await settle(page, 1300);
  await page.locator("button").filter({ hasText: /^Woche$/i }).first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.locator('[data-cal-dayhead][data-cal-date="2026-12-21"] [data-cal-open-day]').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const dialog = await page.locator('[role="dialog"]').count();
  if (dialog) {
    await snap(page, "calendar-day-sheet-dark-390x844.png", { route: "/?view=calendar", viewport: "390x844", theme: "dark", state: "Tages-Sheet (Wochenansicht, Mo 21.12.)", method: "lokaler Produktionsbuild (Demo-HOME)" });
  }
  await ctx.close();
}

// ---------- 5. Weitere Views ----------
for (const [view, vp, theme, tag, label] of [
  ["scheduled", "1440x900", "dark", "scheduled-dark-1440x900", "Geplante Aufgaben"],
  ["scheduled", "390x844", "dark", "scheduled-dark-390x844", "Geplante Aufgaben mobil"],
  ["newsletters", "1440x900", "dark", "newsletter-dark-1440x900", "Newsletter (leer)"],
  ["stats", "1440x900", "dark", "stats-dark-1440x900", "Statistik"],
  ["projects", "1440x900", "dark", "projects-dark-1440x900", "Projekte-Dashboard"],
  ["skills", "1440x900", "dark", "skills-dark-1440x900", "Skills"],
]) {
  const { ctx, page } = await newPage(vp, theme);
  await page.goto(`${BASE}/?view=${view}`, { waitUntil: "networkidle" });
  await settle(page, 1500);
  await snap(page, `${tag}.png`, { route: `/?view=${view}`, viewport: vp, theme, state: label, method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, tag);
  await ctx.close();
}

// ---------- 6. Settings (Modal) ----------
for (const [vp, theme, section, tag] of [
  ["1440x900", "dark", "Models", "settings-models-dark-1440x900"],
  ["1440x900", "dark", "Themes", "settings-themes-dark-1440x900"],
  ["1440x900", "light", "Themes", "settings-themes-light-1440x900"],
  ["390x844", "dark", "Models", "settings-models-dark-390x844"],
]) {
  const { ctx, page } = await newPage(vp, theme);
  await page.goto(`${BASE}/?session=${SESSION_MAIN}`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  if (vp === "390x844") {
    const nav = page.locator('button[aria-label="Navigation öffnen"]');
    if (await nav.count()) await nav.first().click();
    await page.waitForTimeout(500);
    const settings = page.locator('button[aria-label="Einstellungen"]:visible').first();
    if (await settings.count()) await settings.click().catch(() => {});
  } else {
    const rail = page.locator('.app-rail-button[title="Einstellungen"]');
    if (await rail.count()) await rail.first().click();
  }
  await page.waitForTimeout(900);
  if (section !== "Models") {
    const navBtn = page.locator('[role="dialog"] button', { hasText: section }).first();
    if (await navBtn.count()) await navBtn.click();
    await page.waitForTimeout(700);
  }
  await snap(page, `${tag}.png`, { route: `/?session=${SESSION_MAIN} (Settings-Modal)`, viewport: vp, theme, state: `Einstellungen · ${section}`, method: "lokaler Produktionsbuild (Demo-HOME)" });
  await measure(page, tag);
  await ctx.close();
}

// ---------- Kontraste berechnen ----------
const contrastTable = {};
for (const theme of ["dark", "light"]) {
  const src = measurements[`login-${theme}-1440x900`]?.tokens || measurements[`chat-session-${theme}-1440x900`]?.tokens;
  if (!src) continue;
  const table = {};
  for (const [fg, bg] of PAIRS) {
    const c1 = parseHex(src[fg] || ""), c2 = parseHex(src[bg] || "");
    table[`${fg} auf ${bg}`] = c1 && c2 ? contrast(c1, c2) : null;
  }
  contrastTable[theme] = { tokens: src, pairs: table };
}

// ---------- Fokus-Indikatoren (Tastatur) ----------
async function focusProbe(viewportName, theme) {
  const { ctx, page } = await newPage(viewportName, theme);
  await page.goto(`${BASE}/?session=${SESSION_MAIN}`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  const stops = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(60);
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.getAttribute("aria-label") || el.title || "").replace(/\s+/g, " ").slice(0, 30),
        outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
        boxShadow: cs.boxShadow.slice(0, 80),
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      };
    });
    if (info) stops.push(info);
  }
  await ctx.close();
  return stops;
}
const focus = {
  "1440x900": await focusProbe("1440x900", "dark"),
  "390x844": await focusProbe("390x844", "dark"),
};

await browser.close();

fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, viewports: Object.keys(VIEWPORTS), deviceScaleFactor: 1, notes: "Demo-Daten im Wegwerf-HOME (/tmp/omp-audit-home, PI_CODING_AGENT_DIR=/tmp/omp-audit-agent); keine echten Secrets.", screenshots: manifest }, null, 2) + "\n");
fs.writeFileSync(path.join(OUT, "measurements.json"), JSON.stringify({ date: DATE, contrast: contrastTable, focus, consoleErrors, pages: measurements }, null, 2) + "\n");
console.log(`done: ${manifest.length} screenshots, ${Object.keys(measurements).length} measurements, ${consoleErrors.length} console errors`);
