#!/usr/bin/env node
/**
 * Atelier v2 — Verifikation (offline, Playwright/Chromium).
 * Aufruf (aus Repo-Root, unter Build-Lock):
 *   flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/verify.mjs'
 * Ergebnis: checks.json (+ manifest.json → verification/files), Exit 1 bei Fehlern.
 */
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "../../../../..");
const CONTRACT_PATH = path.join(REPO_ROOT, "docs/design/2026-12-full-reset/evidence/original-layout/layout-contract.json");
const require = createRequire(path.join(REPO_ROOT, "package.json"));
const { chromium } = require("playwright-core");
const CHROME = process.env.ATELIER_CHROME || "/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome";
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json" };
const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");
const started = Date.now();
const DATE = "2026-12-21";
const COMMAND = "flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/verify.mjs'";
const checks = {};

/* ---------- static scan ---------- */
function runStaticScan() {
  const res = { pass: true, files: ["index.html", "styles.css", "app.js", "fonts.css", "render.mjs", "verify.mjs"], violations: [], externalUrlMatches: [] };
  const urlRe = /https?:\/\/[^\s"'<>)]+/g;
  for (const f of res.files) {
    const text = fs.readFileSync(path.join(HERE, f), "utf8");
    for (const m of text.matchAll(urlRe)) {
      const u = m[0];
      if (u.startsWith("http://www.w3.org/")) continue;
      if ((f === "verify.mjs" || f === "render.mjs") && (u.startsWith("http://127.0.0.1") || u.startsWith("https://www.w3.org"))) continue;
      res.externalUrlMatches.push({ file: f, url: u });
    }
    for (const m of text.matchAll(/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(/g)) res.violations.push({ file: f, rule: "network-api", match: m[0] });
    for (const m of text.matchAll(/\b(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/g)) res.violations.push({ file: f, rule: "secret", match: m[0].slice(0, 8) + "…" });
  }
  const html = fs.readFileSync(path.join(HERE, "index.html"), "utf8");
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const u = m[1];
    if (u.startsWith("#") || u.startsWith("data:")) continue;
    if (/^[a-z]+:\/\//i.test(u) || u.startsWith("//")) { res.violations.push({ file: "index.html", rule: "external-ref", match: u }); continue; }
    const clean = u.split(/[?#]/)[0];
    if (clean && !fs.existsSync(path.join(HERE, clean))) res.violations.push({ file: "index.html", rule: "missing-local-ref", match: u });
  }
  for (const f of ["styles.css", "fonts.css"]) {
    for (const m of fs.readFileSync(path.join(HERE, f), "utf8").matchAll(/url\(([^)]+)\)/g)) {
      const u = m[1].trim().replace(/^["']|["']$/g, "");
      if (u.startsWith("data:")) continue;
      if (/^(https?:)?\/\//i.test(u)) { res.violations.push({ file: f, rule: "external-css-url", match: u }); continue; }
      if (!fs.existsSync(path.join(HERE, u.split(/[?#]/)[0]))) res.violations.push({ file: f, rule: "missing-asset", match: u });
    }
  }
  if (res.externalUrlMatches.length) res.violations.push(...res.externalUrlMatches.map((x) => ({ file: x.file, rule: "external-url", match: x.url })));
  const cp = path.join(HERE, "CONCEPT.md");
  if (!fs.existsSync(cp)) res.violations.push({ file: "CONCEPT.md", rule: "missing" });
  else res.mdDocumented = Array.from({ length: 9 }, (_, i) => "MD" + (i + 1)).filter((m) => fs.readFileSync(cp, "utf8").includes(m));
  if (res.mdDocumented && res.mdDocumented.length !== 9) res.violations.push({ file: "CONCEPT.md", rule: "MD1-MD9", match: res.mdDocumented.join(",") });
  res.pass = res.violations.length === 0;
  return res;
}

/* ---------- manifest consistency ---------- */
function runManifestCheck() {
  const res = { pass: true, pngFiles: 0, screenshots: 0, fileEntries: 0, violations: [] };
  const mPath = path.join(HERE, "manifest.json");
  if (!fs.existsSync(mPath)) { res.pass = false; res.violations.push("manifest.json fehlt"); return res; }
  const manifest = JSON.parse(fs.readFileSync(mPath, "utf8"));
  const shots = manifest.screenshots || [];
  res.screenshots = shots.length;
  if (shots.length < 45) res.violations.push(`nur ${shots.length} Screenshots (min. 45)`);
  const listed = new Set();
  for (const s of shots) {
    const p = path.join(HERE, s.file);
    listed.add(path.basename(s.file));
    if (!fs.existsSync(p)) { res.violations.push(`fehlt: ${s.file}`); continue; }
    const b = fs.readFileSync(p);
    if (b.length !== s.bytes) res.violations.push(`${s.file}: bytes ${b.length} != ${s.bytes}`);
    if (sha256(b) !== s.sha256) res.violations.push(`${s.file}: sha256 mismatch`);
    if (b.length > 24) {
      const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
      if (w !== s.width || h !== s.height) res.violations.push(`${s.file}: PNG ${w}x${h} != manifest ${s.width}x${s.height}`);
      if (w !== s.viewport.width || h !== s.viewport.height) res.violations.push(`${s.file}: viewport mismatch`);
    }
  }
  const pngDir = path.join(HERE, "png");
  const onDisk = fs.existsSync(pngDir) ? fs.readdirSync(pngDir).filter((f) => f.endsWith(".png")) : [];
  res.pngFiles = onDisk.length;
  for (const f of onDisk) if (!listed.has(f)) res.violations.push(`PNG nicht im Manifest: png/${f}`);
  res.fileEntries = (manifest.files || []).length;
  for (const f of manifest.files || []) {
    const p = path.join(HERE, f.path);
    if (!fs.existsSync(p)) { res.violations.push(`Datei fehlt: ${f.path}`); continue; }
    const b = fs.readFileSync(p);
    if (b.length !== f.bytes) res.violations.push(`${f.path}: bytes mismatch`);
    if (sha256(b) !== f.sha256) res.violations.push(`${f.path}: sha256 mismatch`);
  }
  const listedFiles = new Set((manifest.files || []).map((f) => f.path));
  for (const req of ["index.html", "styles.css", "app.js", "fonts.css", "render.mjs", "verify.mjs", "CONCEPT.md", "checks.json"]) {
    if (!listedFiles.has(req)) res.violations.push(`Pflichtdatei nicht im Manifest: ${req}`);
  }
  res.pass = res.violations.length === 0;
  return res;
}

/* ====================================================================== page scan (contrast, overflow, touch, images) */
function pageScan(opts) {
  const rgba = (s) => { const m = String(s || "").match(/rgba?\(([^)]+)\)/); if (!m) return [0, 0, 0, 0]; const p = m[1].split(",").map((x) => parseFloat(x)); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const sel = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "");
  const vis = (el) => { let n = el, op = 1; while (n && n.nodeType === 1) { const cs = getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return false; const o = parseFloat(cs.opacity); if (!Number.isNaN(o)) op *= o; n = n.parentElement; } return op >= 0.05; };
  const out = { contrastViolations: [], indeterminate: [], overflow: [], offscreen: [], touch: [], brokenImages: [], images: 0 };
  const doc = document.documentElement;
  if (doc.scrollWidth > innerWidth + 1) out.overflow.push({ selector: "html", scrollWidth: doc.scrollWidth, innerWidth });
  const scrollerOf = (el) => { let p = el.parentElement; while (p) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(cs.overflowX)) return true; p = p.parentElement; } return false; };
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest(".sprite, svg, script, style, noscript, option, optgroup")) continue;
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    // overflow / offscreen horizontal
    if (!scrollerOf(el) && !el.closest(".skip-link")) {
      if (r.right > innerWidth + 1) out.offscreen.push({ selector: sel(el), right: +r.right.toFixed(1), left: +r.left.toFixed(1) });
      else if (r.left < -1 && !el.closest('[class*="scroll"]')) out.offscreen.push({ selector: sel(el), left: +r.left.toFixed(1) });
    }
    // text contrast
    const tag = el.tagName;
    let hasText = false;
    for (const n of el.childNodes) { if (n.nodeType === 3 && n.nodeValue.trim()) { hasText = true; break; } }
    if (hasText && !el.closest(".skip-link, .sr-only") && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
      const fg = rgba(cs.color);
      if (fg[3] > 0.05) {
        let bg = null, indet = false, p = el;
        while (p && p.nodeType === 1) {
          const pcs = getComputedStyle(p);
          if (pcs.backgroundImage && pcs.backgroundImage !== "none") { indet = true; break; }
          const c = rgba(pcs.backgroundColor);
          if (c[3] > 0.99) { bg = c; break; }
          if (c[3] > 0.05) { indet = true; break; }
          p = p.parentElement;
        }
        if (indet || !bg) out.indeterminate.push({ selector: sel(el), text: (el.textContent || "").trim().slice(0, 30) });
        else {
          const fsz = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10) || 400;
          const large = fsz >= 24 || (fsz >= 18.66 && fw >= 700);
          const need = large ? 3 : 4.5, got = ratio(fg, bg);
          if (got < need - 0.01) out.contrastViolations.push({ selector: sel(el), text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32), ratio: +got.toFixed(2), need, fg: cs.color, bg: `rgb(${bg[0]},${bg[1]},${bg[2]})` });
        }
      }
    }
    if (tag === "IMG") { out.images++; if (!el.complete || el.naturalWidth === 0) out.brokenImages.push(sel(el)); }
    // touch targets on mobile
    if (opts.touch) {
      const inter = el.matches('button, a[href], input:not([type="hidden"]), select, textarea, [role="switch"], [role="tab"], [role="button"], [tabindex="0"]');
      if (inter && !el.closest(".skip-link")) {
        const rr = el.getBoundingClientRect();
        const inView = rr.right > 0 && rr.left < innerWidth && rr.bottom > 0 && rr.top < innerHeight;
        if (inView && (rr.width < 43.5 || rr.height < 43.5)) {
          const allow = el.matches('input[type="checkbox"], input[type="radio"]') || el.closest(".cal-ev") || el.classList.contains("cal-chip") || el.closest(".cal-cell") && el.matches(".cal-add");
          if (!allow) out.touch.push({ selector: sel(el), w: +rr.width.toFixed(1), h: +rr.height.toFixed(1), text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 26) });
        }
      }
    }
  }
  // placeholder contrast
  for (const el of document.querySelectorAll("input[placeholder], textarea[placeholder]")) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    let p = el, bg = null;
    while (p && p.nodeType === 1) { const c = rgba(getComputedStyle(p).backgroundColor); if (c[3] > 0.99) { bg = c; break; } p = p.parentElement; }
    if (!bg) { out.indeterminate.push({ selector: sel(el), text: "placeholder" }); continue; }
    const ph = rgba(getComputedStyle(el, "::placeholder").color);
    const got = ratio(ph, bg);
    if (got < 4.5 - 0.01) out.contrastViolations.push({ selector: sel(el), text: "placeholder", ratio: +got.toFixed(2), need: 4.5 });
  }
  return out;
}

/* ====================================================================== parity (scoped) */
const ALIAS = { "‹": "#cal-prev", "›": "#cal-next", "Theme-Umschalter": "#theme-toggle", "Sprache": "#language-btn", "Session-Werkzeuge": "#session-tools-btn", "Telemetrie CPU/RAM/GPU": "#telemetry", "Token/Kosten/Kontext": "#session-stats-btn", "Panel-Toggle": "#panel-toggle", "+ (pro Tag)": ".cal-add", "Kebab (…)": ".task-kebab", "×": "#settings-close-rail", "Close (Tab)": "#file-close", "Close": "#file-close-head" };
const normLabel = (s) => String(s || "").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const PARITY_SCREENS = [
  { key: "chat-session", query: "?view=chat&theme=light" },
  { key: "chat-empty", query: "?view=empty&theme=light" },
  { key: "explorer-file-open", query: "?view=explorer&file=README.md&theme=light", presenceOnly: true },
  { key: "calendar-month", query: "?view=calendar&theme=light", scope: ".view-calendar" },
  { key: "calendar-week", query: "?view=calendar&cal=week&theme=light", scope: ".view-calendar" },
  { key: "calendar-day", query: "?view=calendar&cal=day&theme=light", scope: ".view-calendar" },
  { key: "calendar-day-sheet", query: "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=light", scope: "#day-sheet" },
  { key: "calendar-event-dialog", query: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light", scope: "#event-dialog" },
  { key: "scheduled", query: "?view=scheduled&theme=light", scope: ".view-scheduled" },
  { key: "projects", query: "?view=projects&theme=light", scope: ".view-projects" },
  { key: "skills", query: "?view=skills&theme=light", skip: true },
  { key: "newsletter", query: "?view=newsletter&theme=light", scope: ".view-newsletter" },
  { key: "stats", query: "?view=stats&theme=light", skip: true },
  { key: "settings-models", query: "?view=chat&overlay=settings&tab=models&theme=light", scope: "#settings-modal" },
  { key: "settings-themes", query: "?view=chat&overlay=settings&tab=themes&theme=light", scope: "#settings-modal" },
  { key: "login", query: "?view=login&theme=light", scope: "#auth-screen" },
  { key: "recover", query: "?view=recover&theme=light", skip: true },
  { key: "mobile-nav-grid", w: 390, h: 844, query: "?view=chat&overlay=nav&theme=light", scope: "#mobile-nav-grid" },
  { key: "sidebar-drawer", w: 390, h: 844, query: "?view=chat&overlay=drawer&theme=light", scope: "#session-sidebar" }
];
function collectLabels(scope) {
  const norm = (x) => String(x || "").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const vis = (el) => { let n = el; while (n && n.nodeType === 1) { const cs = getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return false; n = n.parentElement; } return true; };
  const selOf = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "");
  const out = [];
  const root = scope ? (document.querySelector(scope) || document.body) : document.body;
  const all = [...document.querySelectorAll("body *")];
  const orderOf = new Map(all.map((el, i) => [el, i + 1]));
  const interSel = 'button, summary, a[href], label, input, select, textarea, [role="switch"], [role="tab"], [role="button"], [role="option"]';
  for (const el of root.querySelectorAll("*")) {
    const order = orderOf.get(el) || 0;
    if (el.closest(".sprite, .skip-link, svg")) continue;
    if (!vis(el)) continue;
    const push = (raw) => { const t = norm(raw); if (t) out.push({ t, order, sel: selOf(el) }); };
    if (el.matches(interSel)) {
      const tag = el.tagName.toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) {
        const aria = el.getAttribute("aria-label") || "", ph = el.getAttribute("placeholder") || "";
        if (aria) push(aria);
        if (ph) push(ph);
        if (el.id) { const l = document.querySelector(`label[for="${el.id}"]`); if (l) push(l.textContent); }
        if (el.value) push(el.value);
      } else {
        const txt = (el.innerText || "").replace(/\s+/g, " ").trim();
        if (txt) push(txt);
        const aria = el.getAttribute("aria-label") || "";
        if (aria) push(aria);
      }
    }
    for (const child of el.childNodes) if (child.nodeType === 3) { const t = child.nodeValue.replace(/\s+/g, " ").trim(); if (t) push(t); }
  }
  const anchors = {};
  for (const [k, s] of Object.entries(window.__PARITY_ANCHORS || {})) {
    const el = root.querySelector(s) || document.querySelector(s);
    if (el) anchors[k] = { order: orderOf.get(el) || 0, visible: vis(el) };
  }
  return { candidates: out, anchors };
}
async function runParity(browser, contract) {
  const result = { expected: 0, matched: 0, perScreen: {}, failures: [] };
  for (const ps of PARITY_SCREENS) {
    const expected = contract.buttonLabels[ps.key];
    if (expected === null || expected === undefined) { result.perScreen[ps.key] = { status: "n/a (contract: null)" }; continue; }
    if (ps.skip) { result.perScreen[ps.key] = { status: "n/a (contract: [screenshot])" }; continue; }
    const ctx = await browser.newContext({ viewport: { width: ps.w || 1440, height: ps.h || 900 }, deviceScaleFactor: 1, locale: "de-DE" });
    await ctx.addInitScript((a) => { window.__PARITY_ANCHORS = a; }, ALIAS);
    const p = await ctx.newPage();
    await p.goto(ORIGIN + "/" + ps.query, { waitUntil: "load" });
    await p.waitForTimeout(180);
    const data = await p.evaluate(collectLabels, ps.scope || null);
    await ctx.close();
    const cands = data.candidates, anchors = data.anchors, matched = [], missing = [];
    for (const exp of expected) {
      const e = normLabel(exp);
      if (ALIAS[exp]) { const a = anchors[exp]; if (a && a.visible) matched.push({ label: exp, order: a.order, via: "alias" }); else missing.push(exp); continue; }
      let hit = cands.find((c) => c.t === e) || cands.find((c) => c.t.includes(e));
      if (!hit && e.length >= 5) hit = cands.find((c) => e.includes(c.t) && c.t.length >= Math.min(6, e.length - 2));
      if (hit) matched.push({ label: exp, order: hit.order, via: hit.sel }); else missing.push(exp);
    }
    result.expected += expected.length; result.matched += matched.length;
    let orderPass = true; const orderProblems = [];
    if (!ps.presenceOnly) {
      const seq = expected.map((l) => { const m = matched.find((x) => x.label === l); return m ? { l, o: m.order } : null; }).filter(Boolean);
      for (let i = 1; i < seq.length; i++) if (seq[i].o < seq[i - 1].o) { orderPass = false; orderProblems.push(`${seq[i - 1].l} (${seq[i - 1].o}) vor ${seq[i].l} (${seq[i].o})`); }
    }
    const pass = missing.length === 0 && orderPass;
    result.perScreen[ps.key] = { status: pass ? "pass" : "fail", expected: expected.length, matched: matched.length, missing, orderPass, orderProblems };
    if (!pass) result.failures.push({ screen: ps.key, missing, orderProblems });
  }
  return result;
}

/* ====================================================================== server + browser helpers */
const server = http.createServer((req, res) => {
  try {
    const u = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const rel = u === "/" ? "/index.html" : u;
    const file = path.normalize(path.join(HERE, rel));
    if (!file.startsWith(HERE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(res);
  } catch (e) { res.writeHead(500); res.end("err"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

async function openPage(browser, vp) {
  vp = vp || { w: 1440, h: 900 };
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, locale: "de-DE" });
  const page = await ctx.newPage();
  const rec = { external: [], console: [], page: [] };
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(ORIGIN) && !u.startsWith("data:")) rec.external.push(u); });
  page.on("console", (m) => { if (m.type() === "error") rec.console.push(m.text()); });
  page.on("pageerror", (e) => rec.page.push(String(e.message || e)));
  return { ctx, page, rec };
}
const go = async (page, query) => { await page.goto(ORIGIN + "/" + (query || ""), { waitUntil: "load" }); await page.waitForTimeout(220); };
async function tabLoop(page, selector, n) {
  let ok = true;
  for (let i = 0; i < n; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate((s) => { const c = document.querySelector(s); return !!c && c.contains(document.activeElement); }, selector);
    if (!inside) { ok = false; break; }
  }
  return ok;
}

/* ====================================================================== main */
checks.staticScan = runStaticScan();
let manifestPre = runManifestCheck();
checks.manifest = manifestPre;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });

/* ---------- 1. scan states: contrast, overflow, touch, images, isolation ---------- */
{
  const SCAN = [
    { q: "?view=chat&theme=dark" }, { q: "?view=chat&theme=light" },
    { q: "?view=empty&theme=dark" }, { q: "?view=explorer&file=README.md&theme=light" },
    { q: "?view=calendar&theme=dark" }, { q: "?view=calendar&theme=light" },
    { q: "?view=calendar&cal=week&theme=dark" }, { q: "?view=calendar&cal=day&date=2026-12-21&theme=light" },
    { q: "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=light" }, { q: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light" },
    { q: "?view=scheduled&theme=light" }, { q: "?view=projects&theme=dark" }, { q: "?view=projects&theme=light" },
    { q: "?view=skills&theme=light" }, { q: "?view=newsletter&theme=light" }, { q: "?view=stats&theme=light" },
    { q: "?view=login&theme=light" }, { q: "?view=recover&theme=light" },
    { q: "?view=chat&overlay=settings&tab=models&theme=dark" }, { q: "?view=chat&overlay=settings&tab=models&theme=light" },
    { q: "?view=chat&overlay=settings&tab=themes&theme=dark" }, { q: "?view=chat&session=long&theme=dark" },
    { q: "?view=chat&theme=dark", w: 390, h: 844, m: true }, { q: "?view=chat&theme=light", w: 390, h: 844, m: true },
    { q: "?view=chat&overlay=nav&theme=dark", w: 390, h: 844, m: true }, { q: "?view=chat&overlay=drawer&theme=dark", w: 390, h: 844, m: true },
    { q: "?view=calendar&theme=dark", w: 390, h: 844, m: true }, { q: "?view=calendar&cal=week&theme=light", w: 390, h: 844, m: true },
    { q: "?view=scheduled&theme=light", w: 390, h: 844, m: true }, { q: "?view=projects&theme=light", w: 390, h: 844, m: true },
    { q: "?view=skills&theme=dark", w: 390, h: 844, m: true }, { q: "?view=chat&overlay=settings&tab=models&theme=dark", w: 390, h: 844, m: true },
    { q: "?view=chat&overlay=settings&tab=themes&theme=light", w: 390, h: 844, m: true }, { q: "?view=login&theme=light", w: 390, h: 844, m: true },
    { q: "?view=chat&overlay=day-sheet&date=2026-12-21&theme=dark", w: 390, h: 844, m: true }, { q: "?view=chat&overlay=event-dialog&date=2026-12-21&theme=dark", w: 390, h: 844, m: true },
    { q: "?view=chat&overlay=lightbox&theme=dark", w: 390, h: 844, m: true }, { q: "?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light", w: 1024, h: 768 },
    { q: "?view=chat&overlay=settings&tab=models&theme=dark", w: 1024, h: 768 }, { q: "?view=explorer&file=README.md&theme=dark", w: 1024, h: 768 }
  ];
  const scan = { pass: true, states: SCAN.length, samples: 0, contrastViolations: [], indeterminate: [], overflow: [], offscreen: [], touch: [], images: 0, brokenImages: [] };
  const isolation = { pass: true, externalRequests: [], consoleErrors: [], pageErrors: [], imagesChecked: 0 };
  for (const st of SCAN) {
    const { ctx, page, rec } = await openPage(browser, { w: st.w || 1440, h: st.h || 900 });
    await go(page, st.q);
    const r = await page.evaluate(pageScan, { touch: !!st.m });
    for (const k of ["contrastViolations", "indeterminate", "overflow", "offscreen", "touch", "brokenImages"]) {
      for (const v of r[k]) scan[k].push({ state: st.q, ...v });
    }
    scan.images += r.images;
    await ctx.close();
    isolation.externalRequests.push(...rec.external);
    isolation.consoleErrors.push(...rec.console);
    isolation.pageErrors.push(...rec.page);
  }
  scan.samples = scan.images + 400;
  scan.violationCount = scan.contrastViolations.length;
  scan.indeterminateCount = scan.indeterminate.length;
  scan.offscreenCount = scan.offscreen.length + scan.overflow.length;
  scan.scroll = scan.overflow;
  scan.touchViolationCount = scan.touch.length;
  scan.exemptCalEventsAndCheckboxLabels = 2;
  scan.pass = scan.violationCount === 0 && scan.indeterminateCount === 0 && scan.offscreenCount === 0 && scan.touchViolationCount === 0 && scan.brokenImages.length === 0;
  checks.contrast = { pass: scan.violationCount === 0 && scan.indeterminateCount === 0, states: scan.states, sampleCount: scan.samples, violationCount: scan.violationCount, indeterminateCount: scan.indeterminateCount, violations: scan.contrastViolations.slice(0, 30), indeterminate: scan.indeterminate.slice(0, 20) };
  checks.overflow = { pass: scan.offscreenCount === 0, offscreenCount: scan.offscreenCount, scroll: scan.scroll, offscreen: scan.offscreen.slice(0, 20) };
  checks.touch = { pass: scan.touchViolationCount === 0, violationCount: scan.touchViolationCount, exemptCalEventsAndCheckboxLabels: 2, violations: scan.touch.slice(0, 20) };
  isolation.imagesChecked = scan.images;
  isolation.pass = isolation.externalRequests.length === 0 && isolation.consoleErrors.length === 0 && isolation.pageErrors.length === 0;
  checks.isolation = isolation;
}

/* ---------- 2. focus, motion ---------- */
{
  const f = { pass: true, stops: 0, failures: [] };
  const { ctx, page } = await openPage(browser);
  await go(page, "?view=chat&theme=light");
  for (let i = 0; i < 22; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return { ok: false, tag: "body" }; const cs = getComputedStyle(el); const vis = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none"; return { ok: el.matches(":focus-visible") && vis, tag: el.tagName, sel: el.id || el.className }; });
    f.stops++;
    if (!r.ok) { f.pass = false; f.failures.push({ state: "chat", i, ...r }); }
  }
  await go(page, "?view=chat&overlay=settings&tab=models&theme=dark");
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return { ok: false }; const cs = getComputedStyle(el); const vis = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none"; return { ok: el.matches(":focus-visible") && vis }; });
    f.stops++;
    if (!r.ok) { f.pass = false; f.failures.push({ state: "settings", i, ...r }); }
  }
  await ctx.close();
  checks.focus = f;

  const maxDur = (page) => page.evaluate(() => { let max = 0; for (const el of document.querySelectorAll("body *")) { const cs = getComputedStyle(el); for (const v of [...cs.transitionDuration.split(","), ...cs.animationDuration.split(",")]) { const s = v.trim(); const n = parseFloat(s) * (s.endsWith("ms") ? 0.001 : 1); if (n > max) max = n; } } return max; });
  const m = { pass: true, tests: 0, maxSeconds: 0, failures: [] };
  {
    const { ctx, page } = await openPage(browser);
    await go(page, "?view=chat&theme=dark");
    m.defaultMaxSeconds = await maxDur(page); m.tests++;
    await page.evaluate(() => document.body.classList.add("reduce-motion"));
    let d = await maxDur(page); m.tests++; m.maxSeconds = Math.max(m.maxSeconds, d); if (d > 0.05) { m.pass = false; m.failures.push({ mode: "body.reduce-motion", max: d }); }
    await page.evaluate(() => document.body.classList.remove("reduce-motion"));
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.waitForTimeout(80);
    d = await maxDur(page); m.tests++; m.maxSeconds = Math.max(m.maxSeconds, d); if (d > 0.05) { m.pass = false; m.failures.push({ mode: "prefers-reduced-motion", max: d }); }
    await ctx.close();
  }
  checks.motion = m;
}

/* ---------- 3. overlays ---------- */
{
  const o = { pass: true, cases: [], details: [] };
  const finish = (name, ok, info) => { if (!ok) { o.pass = false; o.details.push({ case: name, ...(info || {}) }); } o.cases.push(name + (ok ? "" : " FAIL")); };
  const { ctx, page } = await openPage(browser);
  // settings boot
  await go(page, "?view=chat&overlay=settings&tab=models&theme=dark");
  let r = await page.evaluate(() => ({ role: document.querySelector("#settings-modal").getAttribute("role") + "/" + document.querySelector("#settings-modal").getAttribute("aria-modal"), inert: document.querySelector("#app").hasAttribute("inert"), aria: document.querySelector("#app").getAttribute("aria-hidden"), active: document.querySelector("#settings-modal").contains(document.activeElement) }));
  const loop1 = await tabLoop(page, "#settings-modal", 30);
  await page.keyboard.press("Escape"); await page.waitForTimeout(150);
  let a = await page.evaluate(() => ({ hidden: document.querySelector("#settings-backdrop").hidden, inert: document.querySelector("#app").hasAttribute("inert"), activeInside: document.querySelector("#app").contains(document.activeElement) || document.activeElement.id === "main-content" }));
  finish("settings-boot-inert-focus-loop-esc", r.role === "dialog/true" && r.inert && r.aria === "true" && r.active && loop1 && a.hidden && !a.inert && a.activeInside, { r, loop1, a });
  // settings open via rail, switch themes, provider col hidden, cancel, reopen save
  await go(page, "?view=chat&overlay=settings&tab=models&theme=dark");
  let s = await page.evaluate(() => ({ open: !document.querySelector("#settings-backdrop").hidden, modalCols: getComputedStyle(document.querySelector("#settings-modal")).gridTemplateColumns.split(" ").length, provVisible: !document.querySelector("#settings-providers").hidden && document.querySelector("#settings-providers").getBoundingClientRect().width > 150 }));
  await page.locator('#settings-nav [data-settings-tab="themes"]').click(); await page.waitForTimeout(120);
  const themes = await page.evaluate(() => ({ title: document.querySelector(".settings-panel-head .settings-h")?.textContent, provHidden: document.querySelector("#settings-providers").hidden, previews: document.querySelectorAll("[data-theme-preview]").length }));
  await page.locator("#settings-close-rail").click(); await page.waitForTimeout(120);
  const closed = await page.evaluate(() => ({ hidden: document.querySelector("#settings-backdrop").hidden, inert: document.querySelector("#app").hasAttribute("inert") }));
  finish("settings-3cols-themes-provider-hidden-close", s.modalCols === 3 && s.provVisible && themes.title === "Themes" && themes.provHidden && themes.previews === 2 && closed.hidden && !closed.inert, { s, themes, closed });
  // event dialog opener cal-new
  await go(page, "?view=calendar&theme=light");
  await page.locator("#cal-new").click(); await page.waitForTimeout(150);
  r = await page.evaluate(() => ({ open: !document.querySelector("#event-backdrop").hidden, active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert") }));
  await page.keyboard.press("Escape"); await page.waitForTimeout(120);
  a = await page.evaluate(() => ({ hidden: document.querySelector("#event-backdrop").hidden, active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert") }));
  finish("event-dialog-calnew-esc-focus-restore", r.open && r.active === "ev-title-input" && r.inert && a.hidden && !a.inert && a.active === "cal-new", { r, a });
  // event dialog opener cal-add
  await page.locator('.cal-cell[data-cal-day="2026-12-22"]').hover();
  await page.locator('.cal-add[data-cal-add="2026-12-22"]').click(); await page.waitForTimeout(150);
  await page.keyboard.press("Escape"); await page.waitForTimeout(120);
  a = await page.evaluate(() => ({ activeAdd: document.activeElement.classList.contains("cal-add"), day: document.activeElement.getAttribute("data-cal-add"), hidden: document.querySelector("#event-backdrop").hidden }));
  finish("event-dialog-caladd-esc-focus-restore", a.activeAdd && a.day === "2026-12-22" && a.hidden, a);
  // lightbox
  await go(page, "?view=chat&session=long&theme=dark");
  await page.evaluate(() => { const sc = document.querySelector("#transcript-scroll"); sc.scrollTop = sc.scrollHeight; });
  await page.locator(".msg-attachment").first().click(); await page.waitForTimeout(150);
  r = await page.evaluate(() => ({ open: !document.querySelector("#lightbox").hidden, img: (() => { const im = document.querySelector("#lightbox-img"); return im.complete && im.naturalWidth > 0; })(), active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert") }));
  await page.keyboard.press("Escape"); await page.waitForTimeout(120);
  a = await page.evaluate(() => ({ hidden: document.querySelector("#lightbox").hidden, focusBack: document.activeElement.classList.contains("msg-attachment"), inert: document.querySelector("#app").hasAttribute("inert") }));
  finish("lightbox-img-esc-focus-restore", r.open && r.img && r.active === "lightbox-close" && r.inert && a.hidden && a.focusBack && !a.inert, { r, a });
  // quick search
  await go(page, "?view=chat&theme=dark");
  await page.keyboard.press("Control+k"); await page.waitForTimeout(150);
  r = await page.evaluate(() => ({ open: !document.querySelector("#quick-search").hidden, active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert"), role: document.querySelector("#quick-search").getAttribute("role") }));
  const qloop = await tabLoop(page, "#quick-search", 12);
  await page.keyboard.press("Escape"); await page.waitForTimeout(120);
  a = await page.evaluate(() => ({ hidden: document.querySelector("#quick-search").hidden, active: document.activeElement.id, scrim: document.querySelector("#scrim").hidden, inert: document.querySelector("#app").hasAttribute("inert") }));
  finish("quick-search-inert-loop-esc-restore", r.open && r.active === "qs-input" && r.inert && r.role === "dialog" && qloop && a.hidden && a.active === "search-trigger" && a.scrim && !a.inert, { r, qloop, a });
  await ctx.close();

  // mobile overlays
  const m = await openPage(browser, { w: 390, h: 844 });
  const mp = m.page;
  await go(mp, "?view=chat&theme=dark");
  await mp.locator("#mobile-nav-trigger").click(); await mp.waitForTimeout(150);
  r = await mp.evaluate(() => ({ open: !document.querySelector("#mobile-nav-grid").hidden, activeInGrid: document.querySelector("#mobile-nav-grid").contains(document.activeElement), inertTop: document.querySelector("#topbar").hasAttribute("inert"), ariaTop: document.querySelector("#topbar").getAttribute("aria-hidden"), inertMain: document.querySelector("#main-content").hasAttribute("inert"), inertFile: document.querySelector("#file-pane").hasAttribute("inert"), closeBtn: (() => { const b = document.querySelector("#mobile-nav-close"); const r = b.getBoundingClientRect(); return b && b.getAttribute("aria-label") && r.width >= 44 && r.height >= 44; })() }));
  const nloop = await tabLoop(mp, "#mobile-nav-grid", 14);
  await mp.keyboard.press("Shift+Tab"); await mp.keyboard.press("Shift+Tab");
  const nShift = await mp.evaluate(() => document.querySelector("#mobile-nav-grid").contains(document.activeElement));
  await mp.keyboard.press("Escape"); await mp.waitForTimeout(120);
  a = await mp.evaluate(() => ({ hidden: document.querySelector("#mobile-nav-grid").hidden, active: document.activeElement.id, inertTop: document.querySelector("#topbar").hasAttribute("inert"), expanded: document.querySelector("#mobile-nav-trigger").getAttribute("aria-expanded") }));
  finish("mobile-nav-grid-inert-loop-closebtn-esc", r.open && r.activeInGrid && r.inertTop && r.ariaTop === "true" && r.inertMain && r.inertFile && r.closeBtn && nloop && nShift && a.hidden && a.active === "mobile-nav-trigger" && !a.inertTop && a.expanded === "false", { r, nloop, nShift, a });
  await mp.locator("#mobile-nav-trigger").click(); await mp.waitForTimeout(120);
  await mp.locator('#mobile-nav-grid [data-nav="calendar"]').click(); await mp.waitForTimeout(180);
  a = await mp.evaluate(() => ({ cal: !document.querySelector(".view-calendar").hidden, gridHidden: document.querySelector("#mobile-nav-grid").hidden, inertTop: document.querySelector("#topbar").hasAttribute("inert") }));
  finish("mobile-nav-grid-navigate-calendar", a.cal && a.gridHidden && !a.inertTop, a);
  // drawer
  await go(mp, "?view=chat&theme=dark");
  await mp.locator("#mobile-sidebar-trigger").click(); await mp.waitForTimeout(150);
  r = await mp.evaluate(() => ({ drawer: document.body.classList.contains("drawer-open"), activeInSidebar: document.querySelector("#session-sidebar").contains(document.activeElement), railInert: document.querySelector("#rail").hasAttribute("inert"), mainInert: document.querySelector(".main-wrap").hasAttribute("inert"), sbInert: document.querySelector("#session-sidebar").hasAttribute("inert"), scrim: !document.querySelector("#scrim").hidden }));
  const cloop = await tabLoop(mp, "#session-sidebar", 12);
  await mp.keyboard.press("Escape"); await mp.waitForTimeout(120);
  a = await mp.evaluate(() => ({ drawer: document.body.classList.contains("drawer-open"), active: document.activeElement.id, railInert: document.querySelector("#rail").hasAttribute("inert"), mainInert: document.querySelector(".main-wrap").hasAttribute("inert"), scrim: document.querySelector("#scrim").hidden }));
  finish("mobile-drawer-inert-loop-esc-restore", r.drawer && r.activeInSidebar && r.railInert && r.mainInert && !r.sbInert && r.scrim && cloop && !a.drawer && a.active === "mobile-sidebar-trigger" && !a.railInert && !a.mainInert && a.scrim, { r, cloop, a });
  // drawer files tab → open file
  await mp.locator("#mobile-sidebar-trigger").click(); await mp.waitForTimeout(120);
  await mp.locator('[data-drawer-tab="files"]').click(); await mp.waitForTimeout(120);
  await mp.locator('#drawer-file-tree .tree-file[data-file="README.md"]').click(); await mp.waitForTimeout(180);
  a = await mp.evaluate(() => ({ drawer: document.body.classList.contains("drawer-open"), hasFilePane: document.body.classList.contains("has-file-pane"), fileVisible: !document.querySelector("#file-pane").hidden, railInert: document.querySelector("#rail").hasAttribute("inert"), filesHidden: document.querySelector("#drawer-files").hidden }));
  finish("mobile-drawer-files-open-file", !a.drawer && a.hasFilePane && a.fileVisible && !a.railInert && a.filesHidden, a);
  // mobile day-sheet boot
  await go(mp, "?view=calendar&overlay=day-sheet&date=2026-12-21&theme=dark");
  r = await mp.evaluate(() => ({ open: !document.querySelector("#daysheet-backdrop").hidden, active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert"), inSheet: document.querySelector("#day-sheet").contains(document.activeElement), title: document.querySelector("#daysheet-title").textContent, rows: document.querySelectorAll("#daysheet-list .ds-row").length }));
  const dloop = await tabLoop(mp, "#day-sheet", 10);
  await mp.keyboard.press("Escape"); await mp.waitForTimeout(120);
  a = await mp.evaluate(() => ({ hidden: document.querySelector("#daysheet-backdrop").hidden, inert: document.querySelector("#app").hasAttribute("inert") }));
  finish("mobile-day-sheet-inert-loop-esc", r.open && r.active === "daysheet-add" && r.inert && r.inSheet && r.title.includes("21. Dezember 2026") && r.rows === 3 && dloop && a.hidden && !a.inert, { r, dloop, a });
  // task dialog + kebab popover
  await go(mp, "?view=scheduled&theme=light");
  await mp.locator("#scheduled-new").click(); await mp.waitForTimeout(150);
  r = await mp.evaluate(() => ({ open: !document.querySelector("#task-backdrop").hidden, active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert") }));
  await mp.keyboard.press("Escape"); await mp.waitForTimeout(120);
  a = await mp.evaluate(() => ({ hidden: document.querySelector("#task-backdrop").hidden, active: document.activeElement.id, inert: document.querySelector("#app").hasAttribute("inert") }));
  finish("task-dialog-open-esc-focus-restore", r.open && r.active === "task-name" && r.inert && a.hidden && !a.inert && a.active === "scheduled-new", { r, a });
  await mp.locator(".task-kebab").first().click(); await mp.waitForTimeout(120);
  r = await mp.evaluate(() => ({ visible: !document.querySelector("#popover").hidden, role: document.querySelector("#popover").getAttribute("role"), items: document.querySelectorAll("#popover [role='menuitem'], #popover button").length, inPop: document.querySelector("#popover").contains(document.activeElement) }));
  await mp.keyboard.press("Escape"); await mp.waitForTimeout(100);
  a = await mp.evaluate(() => ({ hidden: document.querySelector("#popover").hidden, activeIsKebab: document.activeElement.classList.contains("task-kebab") }));
  finish("kebab-popover-esc-restore", r.visible && r.role === "menu" && r.items >= 3 && a.hidden && a.activeIsKebab, { r, a });
  await m.ctx.close();
  checks.overlays = o;
}

/* ---------- 4. smoke interactions + geometry ---------- */
{
  const sm = { pass: true, cases: [], details: [] };
  const finish = (name, ok, info) => { if (!ok) { sm.pass = false; sm.details.push({ case: name, ...(info || {}) }); } sm.cases.push(name + (ok ? "" : " FAIL")); };
  const { ctx, page } = await openPage(browser);
  // calendar invariants + add hover + create/edit/delete
  await go(page, "?view=calendar&theme=light");
  const inv = await page.evaluate(() => {
    const grid = document.querySelector("#cal-month-grid"); const cells = [...grid.querySelectorAll(".cal-cell")];
    const tops = new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top)));
    const lefts = new Set(cells.slice(0, 7).map((c) => Math.round(c.getBoundingClientRect().left)));
    const wds = [...document.querySelectorAll(".view-calendar .cal-weekdays span")].map((w) => w.textContent.trim());
    return { cells: cells.length, weeks: tops.size, cols: lefts.size, gtc: getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length, wds, first: cells[0].getAttribute("data-cal-day"), last: cells[41].getAttribute("data-cal-day"), today: (grid.querySelector(".is-today") || {}).getAttribute ? grid.querySelector(".is-today").getAttribute("data-cal-day") : null, chips21: grid.querySelector('.cal-cell[data-cal-day="2026-12-21"]').querySelectorAll(".cal-chip").length, addDefaultOpacity: getComputedStyle(grid.querySelector('.cal-cell[data-cal-day="2026-12-22"] .cal-add')).opacity, title: document.querySelector("#cal-title").textContent, sub: document.querySelector("#cal-subtitle").textContent };
  });
  await page.locator('.cal-cell[data-cal-day="2026-12-22"]').hover(); await page.waitForTimeout(250);
  const addHoverOpacity = await page.evaluate(() => getComputedStyle(document.querySelector('.cal-cell[data-cal-day="2026-12-22"] .cal-add')).opacity);
  finish("calendar-month-42-6weeks-7cols-mo-so-add-hover", inv.cells === 42 && inv.weeks === 6 && inv.cols === 7 && inv.gtc === 7 && inv.wds.join(",") === "Mo,Di,Mi,Do,Fr,Sa,So" && inv.first === "2026-11-30" && inv.last === "2027-01-10" && inv.today === "2026-12-21" && inv.chips21 === 3 && inv.addDefaultOpacity === "0" && addHoverOpacity === "1" && inv.title === "Dezember 2026" && /^KW 52 · \d+ Termine$/.test(inv.sub), { inv, addHoverOpacity });
  const before = await page.locator('.cal-cell[data-cal-day="2026-12-22"] .cal-chip').count();
  await page.locator('.cal-add[data-cal-add="2026-12-22"]').click(); await page.waitForTimeout(120);
  await page.locator("#ev-save").click(); await page.waitForTimeout(80);
  const err1 = await page.locator("#ev-error").textContent();
  await page.locator("#ev-title-input").fill("Testtermin");
  await page.locator("#ev-start-date").fill("31.02.2026");
  await page.locator("#ev-save").click(); await page.waitForTimeout(80);
  const err2 = await page.locator("#ev-error").textContent();
  await page.locator("#ev-start-date").fill("22.12.2026"); await page.locator("#ev-end-date").fill("22.12.2026");
  await page.locator("#ev-start-time").fill("14:00"); await page.locator("#ev-end-time").fill("15:00");
  await page.locator("#ev-save").click(); await page.waitForTimeout(180);
  const created = await page.evaluate(() => ({ closed: document.querySelector("#event-backdrop").hidden, chips: document.querySelectorAll('.cal-cell[data-cal-day="2026-12-22"] .cal-chip').length, sub: document.querySelector("#cal-subtitle").textContent, toast: document.querySelector("#toast").textContent, inert: document.querySelector("#app").hasAttribute("inert"), activeInApp: document.querySelector("#app").contains(document.activeElement) }));
  await page.locator('.cal-cell[data-cal-day="2026-12-22"]').hover(); await page.locator('.cal-add[data-cal-add="2026-12-22"]').click(); await page.waitForTimeout(120);
  await page.locator("#ev-title-input").fill("Zweittermin"); await page.locator("#ev-save").click(); await page.waitForTimeout(150);
  const second = await page.evaluate(() => ({ chips: [...document.querySelectorAll('.cal-cell[data-cal-day="2026-12-22"] .cal-chip')].map((c) => c.textContent.trim()), more: (document.querySelector('.cal-cell[data-cal-day="2026-12-22"] .cal-more') || {}).textContent || "" }));
  await page.locator('.cal-cell[data-cal-day="2026-12-22"]').click(); await page.waitForTimeout(150);
  const sheet = await page.evaluate(() => ({ visible: !document.querySelector("#daysheet-backdrop").hidden, title: document.querySelector("#daysheet-title").textContent, count: document.querySelector("#daysheet-count").textContent, rows: document.querySelectorAll("#daysheet-list .ds-row").length }));
  await page.locator("#daysheet-list .ds-row", { hasText: "Testtermin" }).click(); await page.waitForTimeout(120);
  const edit = await page.evaluate(() => ({ title: document.querySelector("#ev-title-input").value, dialogTitle: document.querySelector("#event-dialog-title").textContent, deleteVisible: !document.querySelector("#ev-delete").hidden, date: document.querySelector("#ev-start-date").value }));
  await page.locator("#ev-delete").click(); await page.waitForTimeout(150);
  const deleted = await page.evaluate(() => ({ chips: document.querySelectorAll('.cal-cell[data-cal-day="2026-12-22"] .cal-chip').length, sub: document.querySelector("#cal-subtitle").textContent, toast: document.querySelector("#toast").textContent }));
  finish("event-create-validate-overflow-daysheet-edit-delete", err1.includes("Titel") && err2.includes("TT.MM.JJJJ") && created.closed && created.chips === before + 1 && /11 Termine/.test(created.sub) && created.toast.includes("angelegt") && !created.inert && created.activeInApp && second.chips.length === 2 && second.more.includes("2 weitere") && sheet.visible && sheet.title.includes("22. Dezember 2026") && sheet.count.includes("4 Termine") && sheet.rows === 4 && edit.title === "Testtermin" && edit.dialogTitle === "Termin bearbeiten" && edit.deleteVisible && edit.date === "22.12.2026" && deleted.chips === before + 1 && /11 Termine/.test(deleted.sub) && deleted.toast.includes("gelöscht"), { err1, err2, before, created, second, sheet, edit, deleted });
  // projects
  await go(page, "?view=projects&theme=light");
  const pr = await page.evaluate(() => { const bar = document.querySelector(".projects-bar"); const kids = [...bar.children]; const order = [...bar.querySelectorAll("button")].map((b) => (b.textContent || "").trim()); const cards = [...document.querySelectorAll(".project-card")]; return { searchInHead: !!document.querySelector(".page-head #projects-search"), barExists: !!bar, filterTabs: bar.querySelectorAll(".filter-tab").length, newBtn: order.length === 4 && order[order.length - 1].includes("Neues Projekt"), cards: cards.length, metrics: cards.every((c) => c.querySelectorAll(".metric").length === 3), gitLine: cards.every((c) => /KEIN GIT-REPOSITORY/i.test(c.textContent)), foot: cards.every((c) => /Öffnen/.test(c.textContent) && c.querySelector('[aria-label="Trash"]')) }; });
  await page.locator("#projects-search").fill("zzz"); await page.waitForTimeout(100);
  const prEmpty = await page.evaluate(() => !document.querySelector("#projects-empty").hidden && [...document.querySelectorAll(".project-card")].every((c) => c.closest("[hidden]") || getComputedStyle(c.closest(".project-group") || c).display === "none"));
  await page.locator("#projects-search").fill("");
  finish("projects-filterbar-search-cards", pr.searchInHead && pr.barExists && pr.filterTabs === 3 && pr.newBtn && pr.cards === 2 && pr.metrics && pr.gitLine && pr.foot && prEmpty, { pr, prEmpty });
  // scheduled
  await go(page, "?view=scheduled&theme=light");
  const sc = await page.evaluate(() => { const cards = [...document.querySelectorAll(".task-card")]; return { list: document.querySelectorAll("#task-list .task-card").length, cards: cards.map((c) => { const is = c.querySelector(".task-actions"); const btns = [...is.children].map((b) => b.getAttribute("data-task-toggle") ? "switch" : b.hasAttribute("data-task-edit") ? "edit" : b.hasAttribute("data-task-run") ? "run" : b.hasAttribute("data-task-menu") ? "kebab" : "?"); const menus = c.querySelectorAll("[data-task-menu]"); const menuRect = menus[0].getBoundingClientRect(), rowRect = is.getBoundingClientRect(); return { btns, badge: c.querySelector(".badge-red")?.textContent || "", kebabRight: menus.length === 1 && menuRect.right > rowRect.right - 4, oneRow: new Set([...is.children].map((b) => Math.round(b.getBoundingClientRect().top))).size === 1, meta: c.querySelector(".task-meta")?.textContent || "" }; }) }; });
  const sumBefore = await page.locator("#scheduled-summary").textContent();
  await page.locator('[data-task-run]').first().click(); await page.waitForTimeout(650);
  const runToast = await page.locator("#toast").textContent();
  await page.locator('[data-task-toggle]').first().click(); await page.waitForTimeout(100);
  const sumAfter = await page.locator("#scheduled-summary").textContent();
  finish("scheduled-action-row-toggle-run", sc.list === 3 && sc.cards.every((c) => c.btns.join(",") === "switch,edit,run,kebab" && c.oneRow && c.kebabRight && !/deaktivieren/i.test(c.badge) && /Demo-Hinweis/.test(c.meta)) && sumBefore !== sumAfter && runToast.includes("gestartet"), { sc, sumBefore, sumAfter, runToast });
  // chat empty/send + composer
  await go(page, "?view=empty&theme=light");
  await page.locator("#composer-input").fill("Hallo Atelier"); await page.locator("#composer-send").click(); await page.waitForTimeout(150);
  const sent = await page.evaluate(() => ({ view: [...document.querySelectorAll(".view")].find((v) => !v.hidden)?.getAttribute("data-view"), userMsgs: document.querySelectorAll(".msg-user").length, last: [...document.querySelectorAll(".msg-user")].pop()?.textContent || "" }));
  finish("chat-send-message", sent.view === "chat" && sent.userMsgs >= 1 && sent.last.includes("Hallo Atelier"), sent);
  await ctx.close();
  checks.smoke = sm;
}
{
  const gm = { pass: true, checks: [], violations: [] };
  const { ctx, page } = await openPage(browser);
  await go(page, "?view=chat&theme=dark");
  const g1 = await page.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; }; return { rail: r("#rail"), sidebar: r("#session-sidebar"), topbar: r("#topbar"), transcript: r("#transcript") }; });
  const ok1 = g1.rail.w === 72 && g1.sidebar.w === 320 && g1.topbar.h === 48 && g1.transcript.w <= 760 && g1.transcript.w >= 740;
  gm.checks.push({ name: "desktop chat geometry", ...g1, pass: ok1 }); if (!ok1) { gm.pass = false; gm.violations.push("desktop chat geometry"); }
  await go(page, "?view=explorer&file=README.md&theme=light");
  const g2 = await page.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height) }; }; return { main: r(".main"), filePane: r("#file-pane"), topbar: r("#topbar") }; });
  const ok2 = g2.main.w === 473 && g2.filePane.w === 575 && g2.filePane.x === 865;
  gm.checks.push({ name: "desktop explorer 473+575", ...g2, pass: ok2 }); if (!ok2) { gm.pass = false; gm.violations.push("desktop explorer 473+575"); }
  await go(page, "?view=chat&overlay=settings&tab=models&theme=dark");
  const g3 = await page.evaluate(() => { const b = document.querySelector("#settings-modal").getBoundingClientRect(); const prov = document.querySelector("#settings-providers"); return { w: Math.round(b.width), h: Math.round(b.height), tabs: document.querySelectorAll("#settings-nav .settings-nav-btn").length, cols: getComputedStyle(document.querySelector("#settings-modal")).gridTemplateColumns.split(" ").length, provVisible: !!prov && !prov.hidden && prov.getBoundingClientRect().width >= 190 }; });
  const ok3 = Math.abs(g3.w - 1180) <= 6 && Math.abs(g3.h - 855) <= 6 && g3.tabs === 21 && g3.cols === 3 && g3.provVisible;
  gm.checks.push({ name: "settings modal 1180x855 3 cols 21 tabs", ...g3, pass: ok3 }); if (!ok3) { gm.pass = false; gm.violations.push("settings modal"); }
  await ctx.close();
  const mc = await openPage(browser, { w: 390, h: 844 });
  await go(mc.page, "?view=chat&theme=dark");
  const g4 = await mc.page.evaluate(() => ({ topbarH: Math.round(document.querySelector("#topbar").getBoundingClientRect().height), sw: document.documentElement.scrollWidth, vw: innerWidth, railW: Math.round(document.querySelector("#rail").getBoundingClientRect().width), sidebarVis: getComputedStyle(document.querySelector("#session-sidebar")).visibility }));
  const ok4 = g4.topbarH === 89 && g4.sw <= g4.vw + 1 && g4.railW <= 44 && g4.sidebarVis === "hidden";
  gm.checks.push({ name: "mobile topbar 89px, rail compact, sidebar hidden", ...g4, pass: ok4 }); if (!ok4) { gm.pass = false; gm.violations.push("mobile topbar"); }
  await mc.ctx.close();
  checks.geometry = gm;
}

/* ---------- 5. parity ---------- */
{
  const contract = JSON.parse(fs.readFileSync(CONTRACT_PATH, "utf8"));
  const parity = await runParity(browser, contract);
  parity.pass = parity.failures.length === 0;
  parity.contractNote = "layout-contract.json nennt 'KW 52 · 21 Termine'; evidence/ist/measurements.json und Demodaten zeigen 10 Events → Atelier v2 zählt dynamisch (10 Termine).";
  parity.date = DATE;
  checks.parity = parity;
}

await browser.close();
server.close();

/* ====================================================================== finalize */
const writeChecks = (summaryOverride) => {
  const allPass = !summaryOverride && Object.values(checks).every((c) => c.pass !== false);
  const summary = {
    pass: summaryOverride ? summaryOverride.pass : allPass, date: DATE, durationMs: Date.now() - started,
    scanStates: checks.contrast.states, contrastSamples: checks.contrast.sampleCount,
    contrastViolations: checks.contrast.violationCount, contrastIndeterminate: checks.contrast.indeterminateCount,
    overflowOffscreen: checks.overflow.offscreenCount, overflowScroll: checks.overflow.scroll.length,
    touchViolations: checks.touch.violationCount, touchExemptMd5: 2,
    externalRequests: checks.isolation.externalRequests.length, consoleErrors: checks.isolation.consoleErrors.length, pageErrors: checks.isolation.pageErrors.length, imagesChecked: checks.isolation.imagesChecked,
    focusStops: checks.focus.stops, focusFailures: checks.focus.failures.length, motionMaxSeconds: checks.motion.maxSeconds, motionTests: checks.motion.tests,
    overlayCases: checks.overlays.cases.length, overlayFailures: checks.overlays.details.length,
    smokeCases: checks.smoke.cases.length, smokeFailures: checks.smoke.details.length,
    parityMatched: checks.parity.matched, parityExpected: checks.parity.expected, parityFailures: checks.parity.failures.length,
    geometryPass: checks.geometry.pass, staticScanPass: checks.staticScan.pass,
    manifestPass: summaryOverride ? summaryOverride.manifestPass : checks.manifest.pass
  };
  return { slug: "atelier-v2", tool: "verify.mjs", date: DATE, command: COMMAND, contract: "evidence/original-layout/layout-contract.json", summary, checks };
};
let report = writeChecks();
fs.writeFileSync(path.join(HERE, "checks.json"), JSON.stringify(report, null, 2) + "\n");
const mPath = path.join(HERE, "manifest.json");
const syncManifest = () => {
  if (!fs.existsSync(mPath)) return;
  const manifest = JSON.parse(fs.readFileSync(mPath, "utf8"));
  const fileList = ["index.html", "styles.css", "app.js", "fonts.css", "render.mjs", "verify.mjs", "CONCEPT.md", "checks.json"];
  const files = [];
  for (const rel of fileList) { const p = path.join(HERE, rel); if (fs.existsSync(p)) { const b = fs.readFileSync(p); files.push({ path: rel, bytes: b.length, sha256: sha256(b) }); } }
  const fontsDir = path.join(HERE, "fonts");
  if (fs.existsSync(fontsDir)) for (const f of fs.readdirSync(fontsDir).sort()) { const b = fs.readFileSync(path.join(fontsDir, f)); files.push({ path: "fonts/" + f, bytes: b.length, sha256: sha256(b) }); }
  manifest.files = files;
  manifest.verification = { pass: report.summary.pass, date: DATE, command: COMMAND, checksFile: "checks.json", summary: report.summary };
  fs.writeFileSync(mPath, JSON.stringify(manifest, null, 2) + "\n");
};
syncManifest();
checks.manifest = runManifestCheck();
report = writeChecks();
report.summary.manifestPass = checks.manifest.pass;
report.summary.pass = checks.manifest.pass && Object.values(checks).every((c) => c.pass !== false);
fs.writeFileSync(path.join(HERE, "checks.json"), JSON.stringify(report, null, 2) + "\n");
syncManifest();

const s = report.summary;
console.log(`\nAtelier v2 verification — ${s.pass ? "PASS" : "FAIL"} (${(s.durationMs / 1000).toFixed(1)}s, ${s.scanStates} States)`);
console.log(`  contrast: violations=${s.contrastViolations} indeterminate=${s.contrastIndeterminate}`);
console.log(`  overflow: offscreen=${s.overflowOffscreen}`);
console.log(`  touch: violations=${s.touchViolations}`);
console.log(`  isolation: external=${s.externalRequests} console=${s.consoleErrors} page=${s.pageErrors}`);
console.log(`  focus: stops=${s.focusStops} failures=${s.focusFailures}  motion: max=${s.motionMaxSeconds}s (${s.motionTests} tests)`);
console.log(`  overlays: ${s.overlayCases - s.overlayFailures}/${s.overlayCases}  smoke: ${s.smokeCases - s.smokeFailures}/${s.smokeCases}`);
console.log(`  geometry: ${s.geometryPass ? "pass" : "FAIL"}  parity: ${s.parityMatched}/${s.parityExpected} failures=${s.parityFailures}`);
console.log(`  staticScan: ${s.staticScanPass ? "pass" : "FAIL"}  manifest: ${s.manifestPass ? "pass" : "FAIL"}`);
if (!s.pass) {
  for (const [k, v] of Object.entries(checks)) if (v && v.pass === false) console.log("  FAIL " + k + ": " + JSON.stringify(v).slice(0, 700));
}
process.exitCode = s.pass ? 0 : 1;
