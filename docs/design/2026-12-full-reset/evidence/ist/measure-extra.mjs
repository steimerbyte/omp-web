#!/usr/bin/env node
// Ergaenzende Tiefenmessungen fuer Item #114 (Topbar-Clipping, Composer-Ueberlappung,
// Kalender-Wochenkopf, Settings-Modal, Login-Kontrollen, Tab-Reihenfolge).
// Lauf wie capture.mjs: AUDIT_BASIC=... OMP_AUDIT_BASE=http://127.0.0.1:30149 \
//   taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/ist/measure-extra.mjs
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
const CHROME = [
  process.env.CHROME_BIN,
  "/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean).find((p) => fs.existsSync(p));
const SESSION = "11111111-aaaa-4bbb-8ccc-000000000001";
const BROWSER = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1"] });

async function open({ width, height, theme = "dark", auth = true }) {
  const mobile = width < 500;
  const ctx = await BROWSER.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, locale: "de-DE", isMobile: mobile, hasTouch: mobile,
    ...(auth && BASIC ? { extraHTTPHeaders: { Authorization: `Basic ${BASIC}` } } : {}),
  });
  await ctx.addInitScript((t) => { try { localStorage.setItem("pi-theme", t); localStorage.setItem("omp-theme", t); } catch {} }, theme);
  const page = await ctx.newPage();
  return { ctx, page };
}
const settle = async (page, ms = 1000) => { await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(ms); };
const out = {};

// --- 1. Topbar: clipping/offscreen controls + chat/history geometry + tab order ---
for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
  const { ctx, page } = await open({ width: w, height: h });
  await page.goto(`${BASE}/?session=${SESSION}`, { waitUntil: "networkidle" }); await settle(page);
  out[`chat_${w}x${h}`] = await page.evaluate(() => {
    const vw = innerWidth;
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const topbar = document.querySelector('[data-testid="topbar-scroll"]');
    const controls = topbar ? [...topbar.querySelectorAll("button")].filter(b => b.getBoundingClientRect().width > 0).map(b => {
      const r = R(b);
      return { label: (b.innerText || b.getAttribute("aria-label") || b.title || "").replace(/\s+/g, " ").slice(0, 34), x: r.x, y: r.y, w: r.w, h: r.h, offscreen: r.x + r.w <= 0 || r.x >= vw, clipped: r.x < 0 || r.x + r.w > vw + 0.5 };
    }) : [];
    const history = document.querySelector("#chat-history");
    const scroll = document.querySelector(".chat-session-scroll");
    const col = document.querySelector(".chat-session-column");
    const focusable = [...document.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !e.disabled; });
    const topbarMeta = { sw: topbar?.scrollWidth, cw: topbar?.clientWidth };
    return {
      viewport: [vw, innerHeight],
      topbar: { rect: topbar ? R(topbar) : null, scrollWidth: topbarMeta.sw, clientWidth: topbarMeta.cw, controls },
      chatColumn: col ? R(col) : null,
      chatScroll: scroll ? R(scroll) : null,
      chatHistory: history ? R(history) : null,
      tabOrder: { focusable: focusable.length, indexOfTextarea: focusable.findIndex(e => e.tagName === "TEXTAREA") },
    };
  });
  await ctx.close();
}

// --- 2. Explorer offen (1440): Drei-Spalten-Layout + Composer-Ueberlappung ---
{
  const { ctx, page } = await open({ width: 1440, height: 900 });
  await page.goto(`${BASE}/?session=${SESSION}`, { waitUntil: "networkidle" }); await settle(page);
  await page.locator("#session-sidebar").getByText("README.md", { exact: true }).first().click();
  await settle(page, 1200);
  out.explorer_open_1440 = await page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const col = document.querySelector(".chat-session-column");
    const file = document.querySelector(".file-viewer-shell");
    const ta = document.querySelector(".chat-session-column textarea");
    let wrap = ta; while (wrap && wrap.querySelectorAll("button").length < 5) wrap = wrap.parentElement;
    const buttons = [...col.querySelectorAll("button")].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top > 840 && r.top < 900; }).map(b => ({ label: (b.innerText || b.getAttribute("aria-label") || b.title || "").replace(/\s+/g, " ").slice(0, 24), ...R(b) }));
    const model = buttons.find(b => /DEMO PRO/.test(b.label));
    const high = buttons.find(b => /^HIGH$/.test(b.label));
    const def = buttons.find(b => /^DEFAULT$/.test(b.label));
    const overlap = (a, b) => a && b ? Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) : 0;
    const hit = (x, y) => { const e = document.elementFromPoint(x, y); return e ? { tag: e.tagName, text: (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 24), cls: (e.className || "").toString().slice(0, 40) } : null; };
    const mid = model && high ? { x: Math.round((Math.max(model.x, high.x) + Math.min(model.x + model.w, high.x + high.w)) / 2), y: Math.round(model.y + model.h / 2) } : null;
    return {
      chatColumn: R(col), filePanel: file ? R(file) : null,
      composerWrap: wrap ? { ...R(wrap), scrollWidth: wrap.scrollWidth, clientWidth: wrap.clientWidth } : null,
      bottomButtons: buttons,
      boxOverlapModelHighPx: overlap(model, high), boxOverlapModelDefaultPx: overlap(model, def),
      hitAtOverlap: mid ? { ...mid, element: hit(mid.x, mid.y) } : null,
    };
  });
  await ctx.close();
}

// --- 3. Kalender: Wochenkopf, 15-Min-Event, Monatszellen mobil ---
{
  const { ctx, page } = await open({ width: 1440, height: 900 });
  await page.goto(`${BASE}/?view=calendar`, { waitUntil: "networkidle" }); await settle(page);
  await page.locator("button").filter({ hasText: /^Woche$/i }).first().click(); await page.waitForTimeout(800);
  out.calendar_week_1440 = await page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const title = [...document.querySelectorAll("div,span,h1,h2")].find(e => e.children.length === 0 && /^KW 52 ·/.test(e.textContent || ""));
    const short = [...document.querySelectorAll("[title]")].find(e => /Adventskalender Türchen 21/.test(e.getAttribute("title") || ""));
    const dayhead = document.querySelector("[data-cal-dayhead]");
    const heads = [...document.querySelectorAll("[data-cal-dayhead]")].map(R);
    const allDay = [...document.querySelectorAll("[title]")].find(e => /Audit-Abgabe/.test(e.getAttribute("title") || ""));
    return {
      title: title ? { text: title.textContent, ...R(title), scrollWidth: title.scrollWidth, clientWidth: title.clientWidth, overflow: getComputedStyle(title).overflow } : null,
      dayheads: heads,
      fifteenMinEvent: short ? { title: short.getAttribute("title"), ...R(short), fontSize: getComputedStyle(short).fontSize } : null,
      allDayChip: allDay ? { title: allDay.getAttribute("title"), ...R(allDay) } : null,
    };
  });
  await ctx.close();
  const m = await open({ width: 390, height: 844 });
  await m.page.goto(`${BASE}/?view=calendar`, { waitUntil: "networkidle" }); await settle(m.page, 1200);
  out.calendar_month_390 = await m.page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const cells = [...document.querySelectorAll("[data-cal-cell]")];
    const chips = [...document.querySelectorAll("[data-cal-chip]")];
    const title = [...document.querySelectorAll("div,span,h1,h2")].find(e => e.children.length === 0 && /Dezember 2026/.test(e.textContent || ""));
    return {
      title: title ? { text: title.textContent, ...R(title), scrollWidth: title.scrollWidth, clientWidth: title.clientWidth } : null,
      firstCells: cells.slice(8, 14).map(R), chipCount: chips.length,
      firstChips: chips.slice(0, 5).map(c => ({ text: (c.innerText || "").replace(/\s+/g, " ").slice(0, 24), ...R(c), fontSize: getComputedStyle(c).fontSize, scrollWidth: c.scrollWidth, clientWidth: c.clientWidth })),
    };
  });
  await m.ctx.close();
}

// --- 4. Settings Modal (1440 + 390) ---
async function settingsMetrics(width, height) {
  const { ctx, page } = await open({ width, height });
  await page.goto(`${BASE}/?session=${SESSION}`, { waitUntil: "networkidle" }); await settle(page);
  if (width < 500) {
    await page.locator('button[aria-label="Navigation öffnen"]').first().click(); await page.waitForTimeout(500);
    await page.locator('button[aria-label="Einstellungen"]:visible').first().click();
  } else {
    await page.locator('.app-rail-button[title="Einstellungen"]').first().click();
  }
  await page.waitForTimeout(900);
  const res = await page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const win = document.querySelector('[class*="SettingsConfig_window"]');
    if (!win) return null;
    const sidebar = win.querySelector('[class*="SettingsConfig_sidebar"]');
    const navBtns = sidebar ? [...sidebar.querySelectorAll("button")] : [];
    const controls = [...win.querySelectorAll("button,input,select,textarea,a")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(e => ({ label: (e.innerText || e.getAttribute("aria-label") || e.value || "").replace(/\s+/g, " ").slice(0, 24), ...R(e) }));
    const fonts = [...win.querySelectorAll("*")].filter(e => e.children.length === 0 && e.getBoundingClientRect().width > 0).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(n => n > 0);
    const labels = [...win.querySelectorAll("h1,h2,h3,label,button,span")].filter(e => e.children.length === 0 && e.getBoundingClientRect().width > 0).map(e => getComputedStyle(e).fontSize);
    return {
      window: R(win), sidebar: sidebar ? R(sidebar) : null, navButtons: navBtns.length,
      navLabels: navBtns.map(b => (b.innerText || "").trim()).filter(Boolean),
      controlCount: controls.length,
      controlsUnder44: controls.filter(c => c.w < 44 || c.h < 44).length,
      sampleSmallControls: controls.filter(c => c.w < 44 || c.h < 44).slice(0, 8),
      fontNodes: fonts.length, fontNodesUnder12: fonts.filter(f => f < 12).length, minFont: Math.min(...fonts),
      navFontSizes: [...new Set(labels)].slice(0, 10),
    };
  });
  await ctx.close();
  return res;
}
out.settings_1440 = await settingsMetrics(1440, 900);
out.settings_390 = await settingsMetrics(390, 844);

// --- 5. Login-Kontrollen + Disabled-Kontrast ---
{
  const { ctx, page } = await open({ width: 1440, height: 900, auth: false });
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" }); await settle(page, 700);
  out.login_1440 = await page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const controls = [...document.querySelectorAll("input,button,a")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(e => { const cs = getComputedStyle(e); return { tag: e.tagName.toLowerCase(), label: (e.innerText || e.getAttribute("aria-label") || e.getAttribute("placeholder") || e.type || "").replace(/\s+/g, " ").slice(0, 24), ...R(e), fontSize: cs.fontSize, color: cs.color, background: cs.backgroundColor }; });
    return controls;
  });
  await ctx.close();
}

fs.writeFileSync(path.join(here, "measurements-extra.json"), JSON.stringify(out, null, 2) + "\n");
console.log("measure-extra done");
await BROWSER.close();
