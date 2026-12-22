#!/usr/bin/env node
/**
 * Atelier v2 — Screenshot-Renderer (Playwright/Chromium, headless, offline).
 * Aufruf (aus Repo-Root, unter Build-Lock):
 *   flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/render.mjs'
 * Ergebnis: png/*.png + manifest.json (Screenshots, Dateien, Hashes).
 */
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "../../../../..");
const require = createRequire(path.join(REPO_ROOT, "package.json"));
const { chromium } = require("playwright-core");

const CHROME = process.env.ATELIER_CHROME || "/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome";
const PNG_DIR = path.join(HERE, "png");
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".txt": "text/plain; charset=utf-8"
};

/* Screens: id, viewport, theme, query, optional click selector */
const SCREENS = [
  // ---- Desktop 1440x900 ----
  { id: "desktop-chat-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&theme=dark" },
  { id: "desktop-chat-light", w: 1440, h: 900, theme: "light", query: "?view=chat&theme=light" },
  { id: "desktop-chat-empty-dark", w: 1440, h: 900, theme: "dark", query: "?view=empty&theme=dark" },
  { id: "desktop-chat-empty-light", w: 1440, h: 900, theme: "light", query: "?view=empty&theme=light" },
  { id: "desktop-explorer-open-dark", w: 1440, h: 900, theme: "dark", query: "?view=explorer&file=README.md&theme=dark" },
  { id: "desktop-explorer-open-light", w: 1440, h: 900, theme: "light", query: "?view=explorer&file=README.md&theme=light" },
  { id: "desktop-calendar-month-dark", w: 1440, h: 900, theme: "dark", query: "?view=calendar&theme=dark" },
  { id: "desktop-calendar-month-light", w: 1440, h: 900, theme: "light", query: "?view=calendar&theme=light" },
  { id: "desktop-calendar-week-dark", w: 1440, h: 900, theme: "dark", query: "?view=calendar&cal=week&theme=dark" },
  { id: "desktop-calendar-week-light", w: 1440, h: 900, theme: "light", query: "?view=calendar&cal=week&theme=light" },
  { id: "desktop-calendar-day-dark", w: 1440, h: 900, theme: "dark", query: "?view=calendar&cal=day&date=2026-12-21&theme=dark" },
  { id: "desktop-calendar-day-sheet-light", w: 1440, h: 900, theme: "light", query: "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=light" },
  { id: "desktop-calendar-day-sheet-dark", w: 1440, h: 900, theme: "dark", query: "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=dark" },
  { id: "desktop-calendar-event-dialog-light", w: 1440, h: 900, theme: "light", query: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light" },
  { id: "desktop-calendar-event-dialog-dark", w: 1440, h: 900, theme: "dark", query: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=dark" },
  { id: "desktop-scheduled-dark", w: 1440, h: 900, theme: "dark", query: "?view=scheduled&theme=dark" },
  { id: "desktop-scheduled-light", w: 1440, h: 900, theme: "light", query: "?view=scheduled&theme=light" },
  { id: "desktop-task-dialog-dark", w: 1440, h: 900, theme: "dark", query: "?view=scheduled&theme=dark", click: "#scheduled-new" },
  { id: "desktop-projects-dark", w: 1440, h: 900, theme: "dark", query: "?view=projects&theme=dark" },
  { id: "desktop-projects-light", w: 1440, h: 900, theme: "light", query: "?view=projects&theme=light" },
  { id: "desktop-skills-dark", w: 1440, h: 900, theme: "dark", query: "?view=skills&theme=dark" },
  { id: "desktop-skills-light", w: 1440, h: 900, theme: "light", query: "?view=skills&theme=light" },
  { id: "desktop-newsletter-dark", w: 1440, h: 900, theme: "dark", query: "?view=newsletter&theme=dark" },
  { id: "desktop-newsletter-light", w: 1440, h: 900, theme: "light", query: "?view=newsletter&theme=light" },
  { id: "desktop-stats-dark", w: 1440, h: 900, theme: "dark", query: "?view=stats&theme=dark" },
  { id: "desktop-stats-light", w: 1440, h: 900, theme: "light", query: "?view=stats&theme=light" },
  { id: "desktop-settings-models-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&overlay=settings&tab=models&theme=dark" },
  { id: "desktop-settings-models-light", w: 1440, h: 900, theme: "light", query: "?view=chat&overlay=settings&tab=models&theme=light" },
  { id: "desktop-settings-themes-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&overlay=settings&tab=themes&theme=dark" },
  { id: "desktop-settings-themes-light", w: 1440, h: 900, theme: "light", query: "?view=chat&overlay=settings&tab=themes&theme=light" },
  { id: "desktop-login-dark", w: 1440, h: 900, theme: "dark", query: "?view=login&theme=dark" },
  { id: "desktop-login-light", w: 1440, h: 900, theme: "light", query: "?view=login&theme=light" },
  { id: "desktop-recover-dark", w: 1440, h: 900, theme: "dark", query: "?view=recover&theme=dark" },
  { id: "desktop-recover-light", w: 1440, h: 900, theme: "light", query: "?view=recover&theme=light" },
  { id: "desktop-image-lightbox-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&session=long&overlay=lightbox&theme=dark" },
  { id: "desktop-search-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&overlay=search&theme=dark" },
  { id: "desktop-stats-popover-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&theme=dark", click: "#session-stats-btn" },
  { id: "desktop-sidebar-collapsed-dark", w: 1440, h: 900, theme: "dark", query: "?view=chat&theme=dark", click: "#rail-sidebar-toggle" },
  { id: "desktop-files-tab-edit-light", w: 1440, h: 900, theme: "light", query: "?view=explorer&file=package.json&theme=light", click: '[data-file-mode="edit"]' },

  // ---- Desktop 1024x768 ----
  { id: "desktop-1024-chat-dark", w: 1024, h: 768, theme: "dark", query: "?view=chat&theme=dark" },
  { id: "desktop-1024-chat-light", w: 1024, h: 768, theme: "light", query: "?view=chat&theme=light" },
  { id: "desktop-1024-calendar-dark", w: 1024, h: 768, theme: "dark", query: "?view=calendar&theme=dark" },
  { id: "desktop-1024-explorer-open-dark", w: 1024, h: 768, theme: "dark", query: "?view=explorer&file=README.md&theme=dark" },
  { id: "desktop-1024-settings-dark", w: 1024, h: 768, theme: "dark", query: "?view=chat&overlay=settings&tab=models&theme=dark" },

  // ---- Mobile 390x844 ----
  { id: "mobile-chat-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&theme=dark" },
  { id: "mobile-chat-light", w: 390, h: 844, theme: "light", query: "?view=chat&theme=light" },
  { id: "mobile-chat-empty-dark", w: 390, h: 844, theme: "dark", query: "?view=empty&theme=dark" },
  { id: "mobile-chat-empty-light", w: 390, h: 844, theme: "light", query: "?view=empty&theme=light" },
  { id: "mobile-explorer-dark", w: 390, h: 844, theme: "dark", query: "?view=explorer&file=README.md&theme=dark" },
  { id: "mobile-calendar-month-dark", w: 390, h: 844, theme: "dark", query: "?view=calendar&theme=dark" },
  { id: "mobile-calendar-month-light", w: 390, h: 844, theme: "light", query: "?view=calendar&theme=light" },
  { id: "mobile-calendar-week-dark", w: 390, h: 844, theme: "dark", query: "?view=calendar&cal=week&theme=dark" },
  { id: "mobile-calendar-day-dark", w: 390, h: 844, theme: "dark", query: "?view=calendar&cal=day&date=2026-12-21&theme=dark" },
  { id: "mobile-day-sheet-dark", w: 390, h: 844, theme: "dark", query: "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=dark" },
  { id: "mobile-day-sheet-light", w: 390, h: 844, theme: "light", query: "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=light" },
  { id: "mobile-event-dialog-dark", w: 390, h: 844, theme: "dark", query: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=dark" },
  { id: "mobile-event-dialog-light", w: 390, h: 844, theme: "light", query: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light" },
  { id: "mobile-nav-grid-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&overlay=nav&theme=dark" },
  { id: "mobile-nav-grid-light", w: 390, h: 844, theme: "light", query: "?view=chat&overlay=nav&theme=light" },
  { id: "mobile-sidebar-drawer-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&overlay=drawer&theme=dark" },
  { id: "mobile-sidebar-drawer-light", w: 390, h: 844, theme: "light", query: "?view=chat&overlay=drawer&theme=light" },
  { id: "mobile-sidebar-drawer-files-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&overlay=drawer&theme=dark", click: '[data-drawer-tab="files"]' },
  { id: "mobile-scheduled-dark", w: 390, h: 844, theme: "dark", query: "?view=scheduled&theme=dark" },
  { id: "mobile-scheduled-light", w: 390, h: 844, theme: "light", query: "?view=scheduled&theme=light" },
  { id: "mobile-task-dialog-dark", w: 390, h: 844, theme: "dark", query: "?view=scheduled&theme=dark", click: "#scheduled-new" },
  { id: "mobile-settings-models-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&overlay=settings&tab=models&theme=dark" },
  { id: "mobile-settings-models-light", w: 390, h: 844, theme: "light", query: "?view=chat&overlay=settings&tab=models&theme=light" },
  { id: "mobile-settings-themes-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&overlay=settings&tab=themes&theme=dark" },
  { id: "mobile-settings-themes-light", w: 390, h: 844, theme: "light", query: "?view=chat&overlay=settings&tab=themes&theme=light" },
  { id: "mobile-login-dark", w: 390, h: 844, theme: "dark", query: "?view=login&theme=dark" },
  { id: "mobile-login-light", w: 390, h: 844, theme: "light", query: "?view=login&theme=light" },
  { id: "mobile-recover-dark", w: 390, h: 844, theme: "dark", query: "?view=recover&theme=dark" },
  { id: "mobile-projects-light", w: 390, h: 844, theme: "light", query: "?view=projects&theme=light" },
  { id: "mobile-skills-dark", w: 390, h: 844, theme: "dark", query: "?view=skills&theme=dark" },
  { id: "mobile-newsletter-light", w: 390, h: 844, theme: "light", query: "?view=newsletter&theme=light" },
  { id: "mobile-stats-light", w: 390, h: 844, theme: "light", query: "?view=stats&theme=light" },
  { id: "mobile-image-lightbox-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&session=long&overlay=lightbox&theme=dark" },
  { id: "mobile-search-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&overlay=search&theme=dark" },
  { id: "mobile-model-popover-dark", w: 390, h: 844, theme: "dark", query: "?view=chat&theme=dark", click: "#model-btn" }
];

const SCREEN_TITLES = {
  chat: "Chat mit Session", "chat-empty": "Chat leer", "explorer-file-open": "Datei-Explorer mit offener Datei",
  "calendar-month": "Kalender — Monat", "calendar-week": "Kalender — Woche", "calendar-day": "Kalender — Tag",
  "calendar-day-sheet": "Day-Sheet", "calendar-event-dialog": "Termin-Dialog",
  scheduled: "Geplante Aufgaben", "scheduled-dialog": "Aufgabe bearbeiten/neu", projects: "Projekte", skills: "Skills",
  newsletter: "Newsletter", stats: "Statistik", "settings-models": "Einstellungen — Models", "settings-themes": "Einstellungen — Themes",
  login: "Login", recover: "Recover", lightbox: "Bild-Lightbox", search: "Schnellsuche", popover: "Popover",
  "sidebar-collapsed": "Seitenleiste eingeklappt", "files-tab-edit": "Datei-Tab im Editiermodus"
};

function screenMeta(s) {
  const q = new URLSearchParams(s.query.replace(/^\?/, ""));
  const view = q.get("view") || "chat";
  const overlay = q.get("overlay") || "";
  let kind = view;
  if (view === "calendar") kind = "calendar-" + (q.get("cal") || "month");
  if (view === "explorer") kind = "explorer-file-open";
  if (view === "empty") kind = "chat-empty";
  if (overlay === "settings") kind = "settings-" + (q.get("tab") || "models");
  else if (overlay === "day-sheet") kind = "calendar-day-sheet";
  else if (overlay === "event-dialog") kind = "calendar-event-dialog";
  else if (overlay === "lightbox") kind = "lightbox";
  else if (overlay === "search") kind = "search";
  else if (view === "scheduled" && s.click === "#scheduled-new") kind = "scheduled-dialog";
  else if (view === "chat" && s.click === "#session-stats-btn") kind = "popover";
  else if (view === "chat" && s.click === "#rail-sidebar-toggle") kind = "sidebar-collapsed";
  else if (view === "explorer" && s.click) kind = "files-tab-edit";
  else if (view === "chat" && s.click === "#model-btn") kind = "popover";
  return { view, overlay, kind, title: SCREEN_TITLES[kind] || kind };
}

function startServer() {
  const server = http.createServer((req, res) => {
    if (res.writableEnded) return;
    try {
      const u = new URL(req.url, "http://127.0.0.1");
      let rel = decodeURIComponent(u.pathname);
      if (rel === "/") rel = "/index.html";
      const file = path.join(HERE, rel);
      if (!file.startsWith(HERE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end("not found");
        return;
      }
      const buf = fs.readFileSync(file);
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "content-length": buf.length, "cache-control": "no-store" });
      res.end(buf);
    } catch (err) {
      if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" });
      res.end("server error");
    }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function sha256(buf) { return crypto.createHash("sha256").update(buf).digest("hex"); }
function pngDims(buf) {
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function main() {
  fs.mkdirSync(PNG_DIR, { recursive: true });
  for (const f of fs.readdirSync(PNG_DIR)) if (f.endsWith(".png")) fs.unlinkSync(path.join(PNG_DIR, f));
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/index.html`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"] });
  const errors = [];
  const shots = [];
  const started = Date.now();
  try {
    for (const s of SCREENS) {
      const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1, locale: "de-DE", reducedMotion: "no-preference" });
      const page = await ctx.newPage();
      const pageErrors = [];
      page.on("console", (m) => { if (m.type() === "error") pageErrors.push("console: " + m.text()); });
      page.on("pageerror", (e) => pageErrors.push("pageerror: " + e.message));
      page.on("requestfailed", (r) => pageErrors.push("requestfailed: " + r.url()));
      await page.goto(base + s.query, { waitUntil: "load", timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(180);
      if (s.click) {
        await page.locator(s.click).first().click();
        await page.waitForTimeout(220);
      }
      const metrics = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth, iw: window.innerWidth,
        sh: document.documentElement.scrollHeight, ih: window.innerHeight,
        theme: document.documentElement.getAttribute("data-theme"),
        overlay: document.body.getAttribute("data-overlay") || ""
      }));
      if (metrics.sw > metrics.iw + 1) pageErrors.push(`overflow: scrollWidth ${metrics.sw} > innerWidth ${metrics.iw}`);
      const file = s.id + ".png";
      const buf = await page.screenshot({ path: path.join(PNG_DIR, file), type: "png" });
      const dims = pngDims(buf) || { width: s.w, height: s.h };
      const meta = screenMeta(s);
      shots.push({
        file: "png/" + file,
        name: s.id,
        kind: meta.kind,
        title: meta.title,
        viewport: { width: s.w, height: s.h },
        theme: metrics.theme || s.theme,
        query: s.query,
        click: s.click || null,
        width: dims.width,
        height: dims.height,
        bytes: buf.length,
        sha256: sha256(buf)
      });
      if (pageErrors.length) errors.push({ screen: s.id, errors: pageErrors });
      console.log(`rendered ${file} ${dims.width}x${dims.height} ${(buf.length / 1024).toFixed(1)} kB${pageErrors.length ? "  ERRORS: " + pageErrors.join(" | ") : ""}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  const fileList = ["index.html", "styles.css", "app.js", "fonts.css", "render.mjs", "verify.mjs", "CONCEPT.md", "checks.json"];
  const files = [];
  for (const rel of fileList) {
    const p = path.join(HERE, rel);
    if (fs.existsSync(p)) {
      const b = fs.readFileSync(p);
      files.push({ path: rel, bytes: b.length, sha256: sha256(b) });
    }
  }
  const fontsDir = path.join(HERE, "fonts");
  if (fs.existsSync(fontsDir)) {
    for (const f of fs.readdirSync(fontsDir).sort()) {
      const b = fs.readFileSync(path.join(fontsDir, f));
      files.push({ path: "fonts/" + f, bytes: b.length, sha256: sha256(b) });
    }
  }

  const manifest = {
    slug: "atelier-v2",
    name: "Atelier v2",
    item: "#114",
    thesis: "Werkhalle als Redaktionsraum: Papier, Terrakotta und Serif-Schlagzeilen; dieselbe Navigation, dieselben Buttons, ruhigere Dichte und ehrliche Zustände — offline, ohne externe Requests.",
    date: "2026-12-21",
    generator: "render.mjs (Playwright/Chromium headless, 127.0.0.1, DPR 1)",
    renderCommand: "flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/render.mjs'",
    viewports: {
      desktop: { width: 1440, height: 900 },
      laptop: { width: 1024, height: 768 },
      mobile: { width: 390, height: 844 }
    },
    screens: Array.from(new Map(shots.map((s) => [s.kind, s])).values()).map((s) => ({ kind: s.kind, title: s.title, sampleQuery: s.query, sampleScreenshot: s.file })),
    screenshots: shots,
    files,
    checks: "checks.json",
    render: { screens: shots.length, pngCount: shots.length, durationMs: Date.now() - started, errors }
  };
  fs.writeFileSync(path.join(HERE, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`\nmanifest.json: ${shots.length} screenshots, ${files.length} files, ${errors.length} error screens`);
  if (errors.length) process.exitCode = 1;
}

main().catch((err) => { console.error(err); process.exit(1); });
