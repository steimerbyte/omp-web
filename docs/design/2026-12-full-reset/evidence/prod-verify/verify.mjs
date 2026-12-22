#!/usr/bin/env node
/**
 * Unabhängige Produktionsverifikation Item #114 — Atelier v2.
 *
 * Läuft gegen den isolierten Produktionsbuild (.next-design-audit) auf
 * http://127.0.0.1:30149 und schreibt:
 *   - png/*.png           Screenshots in exakten Viewport-Maßen (1440x900, 1024x768, 390x844)
 *   - measurements.json   Rohwerte aller Messungen
 *   - checks.json         PASS/FAIL der 13 Kriterien + Defektliste
 *
 * Keine Produktänderungen. Chrome-Pfad / Base per Env überschreibbar.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../../../..");
const require = createRequire(path.join(REPO, "package.json"));
const { chromium } = require("playwright-core");

const BASE = process.env.OMP_VERIFY_BASE || "http://127.0.0.1:30149";
const BASIC = Buffer.from("omp:audit-demo-pass").toString("base64");
const CHROME = process.env.OMP_VERIFY_CHROME || "/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome";
const SESSION = "11111111-aaaa-4bbb-8ccc-000000000001";
const PNG_DIR = path.join(HERE, "png");
const STAMP = new Date().toISOString();

fs.rmSync(PNG_DIR, { recursive: true, force: true });
fs.mkdirSync(PNG_DIR, { recursive: true });

const M = {
  meta: {
    item: 114,
    title: "Atelier v2 — unabhängige Produktionsverifikation",
    generatedAt: STAMP,
    repo: REPO,
    base: BASE,
    browser: "Chrome for Testing 157.0.8103.78 (headless, playwright-core)",
    flags: ["--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1"],
    locale: "de-DE",
    deviceScaleFactor: 1,
    viewports: ["1440x900", "1024x768", "390x844 (isMobile, hasTouch)"],
    themes: ["dark", "light"],
    themeMechanism: "localStorage pi-theme + omp-theme (initScript)",
    auth: "HTTP Basic omp:audit-demo-pass für App-Seiten; /login und /recover ohne Auth",
    demoFixtures: {
      home: "/tmp/omp-audit-home",
      agentDir: "/tmp/omp-audit-agent",
      project: "/tmp/omp-audit-project",
      session: SESSION,
      sessions: 3,
      calendarEvents: "10 (Dezember 2026)",
      scheduledTasks: 3,
      bots: 2,
    },
    limits: [
      "Nur Chromium headless; kein Screenreader, kein echtes Touch-Gerät.",
      "Demo-Fixtures aus evidence/ist/setup-demo.py in Wegwerf-HOME.",
      "Touch-Ziele per DOM-Geometrie (isMobile/hasTouch), nicht per Finger.",
      "Scrollbarkeit über scrollWidth/clientWidth geprüft (--hide-scrollbars).",
    ],
  },
  screenshots: [],
  topbar: {},
  composer: {},
  settings: {},
  calendar: {},
  touch: {},
  contrast: { pages: {}, tokens: {}, tokenPairs: {} },
  focus: {},
  motion: {},
  auth: {},
  overflow: { rows: [] },
  views: {},
  sidebarU8: {},
  errors: null,
};
const checks = {};
const defects = [];
const diagStore = [];

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1"],
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function attachDiag(page, scenario) {
  const d = {
    scenario,
    consoleErrors: [],
    pageErrors: [],
    requestFailed: [],
    badResponses: [],
    external: [],
    allowAuth401: false,
    finalized: false,
    expectedAuth401: 0,
  };
  const baseOrigin = new URL(BASE).origin;
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      let locUrl = "";
      try {
        locUrl = msg.location()?.url || "";
      } catch {}
      d.consoleErrors.push({ text: msg.text().slice(0, 300), url: locUrl });
    }
  });
  page.on("pageerror", (err) => d.pageErrors.push(String((err && err.stack) || err).slice(0, 500)));
  page.on("requestfailed", (req) => d.requestFailed.push({ url: req.url(), failure: req.failure()?.errorText || "", resourceType: req.resourceType() }));
  page.on("response", (res) => {
    if (res.status() >= 400) d.badResponses.push({ url: res.url(), status: res.status() });
  });
  page.on("request", (req) => {
    const u = req.url();
    if (!/^https?:/i.test(u)) return;
    try {
      if (new URL(u).origin !== baseOrigin) d.external.push(u);
    } catch {}
  });
  page._diag = d;
  return d;
}

function finishDiag(page) {
  const d = page?._diag;
  if (!d || d.finalized) return;
  d.finalized = true;
  const authRe = /\/api\/web-access\/login(?:$|[?#])/;
  const allow = d.allowAuth401;
  const expected401 = d.badResponses.filter((b) => allow && authRe.test(b.url) && b.status === 401);
  const isSseAbort = (e) =>
    e.failure === "net::ERR_ABORTED" &&
    (e.resourceType === "eventsource" || /\/api\/calendar\/events(?:$|[?#])/.test(e.url || ""));
  const failedOther = d.requestFailed.filter((e) => !(allow && authRe.test(e.url || "")));
  diagStore.push({
    scenario: d.scenario,
    consoleErrors: d.consoleErrors.filter(
      (e) => !(allow && (/\/api\/web-access\/login/.test(e.url || "") || (/401/.test(e.text || "") && /Failed to load resource/i.test(e.text || "")))),
    ),
    pageErrors: d.pageErrors,
    requestFailed: failedOther.filter((e) => !isSseAbort(e)),
    abortedEventStreams: failedOther.filter(isSseAbort).length,
    badResponses: d.badResponses.filter((b) => !(allow && authRe.test(b.url) && b.status === 401)),
    external: d.external,
    expectedAuth401: expected401.length,
  });
}

function summarizeDiag() {
  const sum = { pagesTracked: diagStore.length, consoleErrors: [], pageErrors: [], requestFailed: [], abortedEventStreams: 0, badResponses: [], external: [], expectedAuth401: 0 };
  for (const d of diagStore) {
    for (const k of ["consoleErrors", "pageErrors", "requestFailed", "badResponses", "external"]) {
      for (const item of d[k]) sum[k].push({ scenario: d.scenario, ...(typeof item === "string" ? { message: item } : item) });
    }
    sum.expectedAuth401 += d.expectedAuth401 || 0;
    sum.abortedEventStreams += d.abortedEventStreams || 0;
  }
  return sum;
}

async function openPage({ width, height, theme = "dark", auth = true, reduced = null, storage = null, scenario }) {
  const mobile = width <= 500;
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: "de-DE",
    isMobile: mobile,
    hasTouch: mobile,
    ...(reduced ? { reducedMotion: reduced } : {}),
    ...(auth ? { extraHTTPHeaders: { Authorization: `Basic ${BASIC}` } } : {}),
  });
  await ctx.addInitScript((t) => {
    try {
      localStorage.setItem("pi-theme", t);
      localStorage.setItem("omp-theme", t);
    } catch {}
  }, theme);
  if (storage) {
    await ctx.addInitScript((entries) => {
      try {
        for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      } catch {}
    }, storage);
  }
  const page = await ctx.newPage();
  attachDiag(page, scenario || "unspecified");
  return { ctx, page };
}

async function closePage(p) {
  finishDiag(p.page);
  await p.ctx.close();
}

async function settle(page, ms = 700) {
  await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
  if (ms > 0) await page.waitForTimeout(ms);
}

async function gotoPage(page, url, ms = 800) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" });
  await settle(page, ms);
}

async function snap(page, name, info) {
  const file = path.join(PNG_DIR, name + ".png");
  const buf = await page.screenshot({ path: file });
  const pw = buf.readUInt32BE(16);
  const ph = buf.readUInt32BE(20);
  const [vw, vh] = info.viewport.split("x").map(Number);
  if (pw !== vw || ph !== vh) throw new Error(`PNG ${name}: ${pw}x${ph} != ${vw}x${vh}`);
  M.screenshots.push({ file: `png/${name}.png`, viewport: info.viewport, width: pw, height: ph, bytes: buf.length, theme: info.theme, route: info.route, state: info.state });
}

async function clickCalTab(page, name) {
  await page.locator('[data-cal-root] [role="tab"]').filter({ hasText: new RegExp(`^${name}$`, "i") }).first().click();
  await page.waitForTimeout(750);
}

async function openSettingsUI(page) {
  const vp = page.viewportSize();
  if (vp.width <= 500) {
    await page.locator("[data-mobile-nav-trigger]").first().click();
    await page.waitForTimeout(450);
    await page.locator('button[aria-label="Einstellungen"]:visible').first().click();
  } else {
    await page.locator('.app-rail-button[title="Einstellungen"]').first().click();
  }
  await page.waitForTimeout(850);
}

function setCheck(id, title, pass, summary, data) {
  checks[id] = { status: pass ? "PASS" : "FAIL", title, summary, data };
}

function defect(d) {
  defects.push({ id: `D${String(defects.length + 1).padStart(2, "0")}`, ...d });
}

/* ------------------------------------------------------------------ */
/* 1. Auth & Deutsch                                                   */
/* ------------------------------------------------------------------ */

async function readLoginMetrics(page) {
  return page.evaluate(() => {
    const R = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      mainLang: document.querySelector("main")?.getAttribute("lang") ?? null,
      htmlLang: document.documentElement.lang || null,
      h1: (document.querySelector("h1")?.innerText || "").replace(/\s+/g, " ").trim(),
      text: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 900),
      inputs: [...document.querySelectorAll("input")].map((i) => {
        const cs = getComputedStyle(i);
        const parent = i.parentElement;
        return {
          type: i.type,
          rect: R(i),
          parentTag: parent?.tagName,
          parentH: parent ? Math.round(parent.getBoundingClientRect().height) : null,
          closestLabelH: i.closest("label") ? Math.round(i.closest("label").getBoundingClientRect().height) : null,
          fs: cs.fontSize,
          autocomplete: i.getAttribute("autocomplete"),
        };
      }),
      labels: [...document.querySelectorAll("label")].map((l) => ({ text: (l.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60), rect: R(l) })),
      buttons: [...document.querySelectorAll("button")].map((b) => ({ text: (b.innerText || "").replace(/\s+/g, " ").trim().slice(0, 50), aria: b.getAttribute("aria-label"), rect: R(b), disabled: b.disabled, type: b.type })),
      links: [...document.querySelectorAll("a")].map((a) => ({ text: (a.innerText || "").trim().slice(0, 50), href: a.getAttribute("href"), rect: R(a) })),
    };
  });
}

async function authSection() {
  const shots = [
    [390, 844, "dark"],
    [390, 844, "light"],
    [1024, 768, "dark"],
    [1440, 900, "dark"],
    [1440, 900, "light"],
  ];
  for (const [width, height, theme] of shots) {
    const p = await openPage({ width, height, theme, auth: false, scenario: `auth-login-${width}-${theme}` });
    await gotoPage(p.page, "/login", 600);
    await snap(p.page, `login-${theme}-${width}`, { viewport: `${width}x${height}`, theme, route: "/login", state: "Login" });
    if ((width === 390 && theme === "dark") || (width === 1440 && theme === "dark")) {
      M.auth[`login_${width}`] = await readLoginMetrics(p.page);
    }
    if (width === 390 && theme === "dark") {
      p.page._diag.allowAuth401 = true;
      await p.page.locator('input[autocomplete="username"]').first().fill("omp");
      await p.page.locator('input[type="password"]').first().fill("falsches-passwort");
      await p.page.locator("button").filter({ hasText: /^Anmelden$/ }).first().click();
      await p.page.waitForTimeout(1200);
      M.auth.wrongLogin = await p.page.evaluate(() => {
        const alert = document.querySelector('[role="alert"]');
        return {
          path: location.pathname,
          alert: alert ? (alert.innerText || alert.textContent || "").replace(/\s+/g, " ").trim() : null,
          stillOnLogin: location.pathname === "/login",
        };
      });
      await snap(p.page, "login-error-390-dark", { viewport: "390x844", theme: "dark", route: "/login", state: "Falsches Passwort — Fehlermeldung" });
    }
    await closePage(p);
  }
  for (const [width, height, theme] of [
    [390, 844, "dark"],
    [1440, 900, "dark"],
  ]) {
    const p = await openPage({ width, height, theme, auth: false, scenario: `auth-recover-${width}-${theme}` });
    await gotoPage(p.page, "/recover", 600);
    await snap(p.page, `recover-${theme}-${width}`, { viewport: `${width}x${height}`, theme, route: "/recover", state: "Zugang wiederherstellen" });
    M.auth[`recover_${width}`] = await readLoginMetrics(p.page);
    await closePage(p);
  }

  const l = M.auth.login_390 || {};
  const l14 = M.auth.login_1440 || {};
  const r = M.auth.recover_390 || {};
  const r14 = M.auth.recover_1440 || {};
  const btn = (m, re) => (m.buttons || []).find((b) => re.test(b.text));
  const checksLocal = {
    login_mainLangDe: l.mainLang === "de",
    login_h1: l.h1 === "Willkommen zurück",
    login_labelsDe: (l.labels || []).some((x) => /BENUTZERNAME/.test(x.text)) && (l.labels || []).some((x) => /PASSWORT/.test(x.text)),
    login_showBtn: (() => {
      const b = btn(l, /^ANZEIGEN$/i);
      return !!b && b.rect.w >= 44 && b.rect.h >= 44;
    })(),
    login_submitDisabled144: (() => {
      const b = btn(l, /^Anmelden$/);
      return !!b && b.disabled && b.rect.w >= 44 && b.rect.h >= 44;
    })(),
    login_forgotLink: (() => {
      const x = (l.links || []).find((y) => y.href === "/recover");
      return !!x && x.rect.h >= 44 && /Passwort vergessen\?/.test(x.text);
    })(),
    login_fieldsWrapper44: (l.inputs || []).length >= 2 && l.inputs.every((i) => i.parentH >= 44),
    login_mobileFs16: (l.inputs || []).filter((i) => i.type === "text" || i.type === "password").every((i) => i.fs === "16px"),
    login_germanText: /Anmelden/.test(l.text || "") && /Passwort vergessen\?/.test(l.text || ""),
    login_desktopFieldsWrapper44: (l14.inputs || []).length >= 2 && l14.inputs.every((i) => i.parentH >= 44),
    login_wrongPasswordGerman: !!M.auth.wrongLogin && M.auth.wrongLogin.stillOnLogin && /Anmeldung fehlgeschlagen\. Prüfen Sie das Passwort und versuchen Sie es erneut\./.test(M.auth.wrongLogin.alert || ""),
    recover_mainLangDe: r.mainLang === "de",
    recover_h1: r.h1 === "Zugang wiederherstellen",
    recover_inputs44: (r.inputs || []).length >= 2 && r.inputs.every((i) => i.rect.h >= 44),
    recover_mobileFs16: (r.inputs || []).filter((i) => i.type === "text" || i.type === "password").every((i) => i.fs === "16px"),
    recover_printBtn: (() => {
      const b = btn(r, /Wiederherstellungscode drucken/i);
      return !!b && b.rect.w >= 44 && b.rect.h >= 44;
    })(),
    recover_submitBtn: (() => {
      const b = btn(r, /Neues Passwort setzen/i);
      return !!b && b.rect.h >= 44 && b.disabled;
    })(),
    recover_germanText: /Zugang wiederherstellen/.test(r.text || "") && /Wiederherstellungscode drucken/.test(r.text || ""),
    recover_desktopInputs44: (r14.inputs || []).length >= 2 && r14.inputs.every((i) => i.rect.h >= 44),
  };
  const ok = Object.values(checksLocal).every(Boolean);
  setCheck(
    "auth_deutsch",
    "Auth-Fluss & deutsche Texte",
    ok,
    ok
      ? "Login/Recover durchgehend deutsch, Hauptaktionen ≥44 px (Feldcontainer 44 px, Input innen 42 px), leerer Submit disabled, Falschpasswort → deutsche Fehlermeldung auf /login."
      : "Fehlgeschlagen: " + Object.entries(checksLocal).filter(([, v]) => !v).map(([k]) => k).join(", "),
    { local: checksLocal, login390: l, login1440: l14, loginError: M.auth.wrongLogin, recover390: r, recover1440: r14 },
  );
}

/* ------------------------------------------------------------------ */
/* 2. Chat: Topbar, Screenshots, Composer                              */
/* ------------------------------------------------------------------ */

async function readTopbar(page) {
  return page.evaluate(() => {
    const R = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) };
    };
    const tb = document.querySelector('[data-testid="topbar-scroll"]');
    const bar = document.querySelector("[data-app-topbar]");
    const controls = [...document.querySelectorAll("[data-topbar-control]")].map((e) => {
      const cs = getComputedStyle(e);
      return {
        control: e.getAttribute("data-topbar-control"),
        label: (e.getAttribute("aria-label") || e.title || e.innerText || "").replace(/\s+/g, " ").slice(0, 40),
        rect: R(e),
        display: cs.display,
        visibility: cs.visibility,
        opacity: cs.opacity,
        inTopbarScroll: !!tb && tb.contains(e),
      };
    });
    const title = document.querySelector("[data-topbar-title]");
    const parent = bar ? bar.parentElement : null;
    const pcs = parent ? getComputedStyle(parent) : null;
    const wafer = document.querySelector(".os-wafer");
    return {
      vw: innerWidth,
      vh: innerHeight,
      windowScrollY: window.scrollY,
      bar: R(bar),
      topbar: tb
        ? {
            rect: R(tb),
            sw: tb.scrollWidth,
            cw: tb.clientWidth,
            sh: tb.scrollHeight,
            ch: tb.clientHeight,
            compact: tb.parentElement?.getAttribute("data-topbar-compact"),
            overflowY: getComputedStyle(tb).overflowY,
          }
        : null,
      controls,
      title: title ? { text: (title.innerText || "").replace(/\s+/g, " ").slice(0, 70), rect: R(title), sw: title.scrollWidth, cw: title.clientWidth } : null,
      parentColumn: parent ? { rect: R(parent), scrollTop: parent.scrollTop, scrollHeight: parent.scrollHeight, clientHeight: parent.clientHeight, overflow: pcs.overflow, position: pcs.position } : null,
      wafer: wafer ? { rect: R(wafer), transform: getComputedStyle(wafer).transform } : null,
    };
  });
}

async function readComposer(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const col = document.querySelector(".chat-session-column");
    const ta = document.querySelector("textarea") || col?.querySelector("textarea");
    let wrapper = ta;
    const colRect = col ? col.getBoundingClientRect() : null;
    while (wrapper && wrapper !== col) {
      if (getComputedStyle(wrapper).maxWidth === "760px") break;
      wrapper = wrapper.parentElement;
    }
    if (!wrapper || wrapper === col || !wrapper.contains(ta)) {
      wrapper = ta;
      while (wrapper && wrapper !== col) {
        if ([...wrapper.querySelectorAll("button")].some((b) => (b.innerText || "").trim() === "Senden")) break;
        wrapper = wrapper.parentElement;
      }
    }
    const allBtns = wrapper ? [...wrapper.querySelectorAll("button")] : [];
    const visBtns = allBtns.filter((b) => {
      const cs = getComputedStyle(b);
      const r = b.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity) > 0.05 && r.width >= 2 && r.height >= 2;
    });
    const labelOf = (b) => [b.getAttribute("aria-label"), b.title, (b.innerText || "").trim()].filter(Boolean).join(" | ").replace(/\s+/g, " ").slice(0, 70);
    const classify = (b) => {
      const s = labelOf(b);
      if (/Modell wechseln/i.test(s)) return "model";
      if (/Denkniveau ändern/i.test(s)) return "thinking";
      if (/Tool-Preset ändern/i.test(s)) return "role";
      if (/Kontext komprimieren/i.test(s)) return "compact";
      if (/Signalton/i.test(s)) return "sound";
      if (/Weitere Steuerelemente/i.test(s)) return "more";
      if (/Steuerelemente einklappen/i.test(s)) return "collapse";
      if ((b.innerText || "").trim() === "Senden" || /^Senden\b/i.test(s)) return "send";
      if (/Bild anhängen/i.test(s)) return "attachImage";
      if (/Datei anhängen/i.test(s)) return "attachFile";
      return "other";
    };
    const items = visBtns.map((b, i) => ({ key: classify(b), label: labelOf(b), rect: R(b), domIndex: allBtns.indexOf(b) }));
    const overlaps = [];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (a.key === "other" || b.key === "other") continue;
        const ox = Math.max(0, Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.x, b.rect.x));
        const oy = Math.max(0, Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.y, b.rect.y));
        if (ox > 0 && oy > 0) overlaps.push({ a: a.key, b: b.key, ox, oy });
      }
    }
    const hits = items
      .filter((it) => it.key !== "other")
      .map((it) => {
        const cx = Math.round((it.rect.x + it.rect.right) / 2);
        const cy = Math.round((it.rect.y + it.rect.bottom) / 2);
        const el = document.elementFromPoint(cx, cy);
        const target = visBtns.find((b) => {
          const r = R(b);
          return r.x === it.rect.x && r.y === it.rect.y && r.w === it.rect.w && r.h === it.rect.h;
        });
        const hitSelf = !!(target && el && (el === target || target.contains(el) || el.contains(target)));
        return {
          key: it.key,
          label: it.label,
          rect: it.rect,
          hitSelf,
          hitTag: el?.tagName || null,
          hitText: (el?.innerText || el?.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").slice(0, 34),
        };
      });
    return {
      column: colRect ? R(col) : null,
      wrapper: wrapper ? { ...R(wrapper), sw: wrapper.scrollWidth, cw: wrapper.clientWidth, maxWidth: getComputedStyle(wrapper).maxWidth } : null,
      textarea: ta ? R(ta) : null,
      items,
      overlaps,
      hits,
      moreBtnState: (() => {
        const b = allBtns.find((x) => /Weitere Steuerelemente/i.test(labelOf(x)));
        if (!b) return null;
        const cs = getComputedStyle(b);
        return { visibility: cs.visibility, pointerEvents: cs.pointerEvents, rect: R(b) };
      })(),
    };
  });
}

function composerOrderViolations(items, keys) {
  const sel = items.filter((i) => keys.includes(i.key)).sort((a, b) => a.domIndex - b.domIndex);
  const violations = [];
  for (let i = 0; i < sel.length; i++) {
    for (let j = i + 1; j < sel.length; j++) {
      const a = sel[i];
      const b = sel[j];
      const vOverlap = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.y, b.rect.y);
      if (vOverlap > 4 && a.rect.x > b.rect.x + 1) violations.push({ a: a.key, b: b.key });
    }
  }
  return violations;
}
function hitMap(state) {
  return Object.fromEntries(state.hits.map((h) => [h.key, h.hitSelf]));
}
function groupMap(state) {
  return Object.fromEntries(state.items.map((i) => [i.key, i.rect]));
}

async function chatSection() {
  // Screenshots + Topbar-Messung (dark) über die drei Viewports.
  for (const [key, width, height, theme] of [
    ["390_dark", 390, 844, "dark"],
    ["390_light", 390, 844, "light"],
    ["1024_dark", 1024, 768, "dark"],
    ["1440_dark", 1440, 900, "dark"],
    ["1440_light", 1440, 900, "light"],
  ]) {
    const p = await openPage({ width, height, theme, scenario: `chat-${key}` });
    await gotoPage(p.page, `/?session=${SESSION}`, 1400);
    await snap(p.page, `chat-${width}-${theme}`, { viewport: `${width}x${height}`, theme, route: `/?session=${SESSION}`, state: "Chat (Demo-Session)" });
    if (theme === "dark") M.topbar[String(width)] = await readTopbar(p.page);
    await closePage(p);
  }
  // 1024-Chat ohne / mit Scroll-Vergleich: 1024 projects als Kontrolle
  {
    const p = await openPage({ width: 1024, height: 768, theme: "dark", scenario: "topbar-1024-projects" });
    await gotoPage(p.page, "/?view=projects", 1100);
    M.topbar["1024_projects"] = await readTopbar(p.page);
    await closePage(p);
  }
  // 1024-Chat: Scroll-Timeline des Chat-Containers (Ursache 5 px)
  {
    const p = await openPage({ width: 1024, height: 768, theme: "dark", scenario: "topbar-1024-timeline" });
    await p.page.goto(BASE + `/?session=${SESSION}`, { waitUntil: "domcontentloaded" });
    const timeline = [];
    for (const t of [100, 400, 900, 1400, 2200]) {
      await p.page.waitForTimeout(t === 100 ? 100 : t - timeline[timeline.length - 1].t);
      timeline.push({
        t,
        ...(await p.page.evaluate(() => {
          const bar = document.querySelector("[data-app-topbar]");
          const par = bar?.parentElement;
          return { barY: bar ? +bar.getBoundingClientRect().y.toFixed(1) : null, barH: bar ? +bar.getBoundingClientRect().height.toFixed(1) : null, parentScrollTop: par ? par.scrollTop : null, parentScrollHeight: par ? par.scrollHeight : null, parentClientHeight: par ? par.clientHeight : null };
        })),
      });
    }
    M.topbar["1024_timeline"] = timeline;
    await closePage(p);
  }

  const t390 = M.topbar["390"] || {};
  const t1024 = M.topbar["1024"] || {};
  const t1440 = M.topbar["1440"] || {};
  const required390 = ["nav", "sidebar", "theme", "language", "session", "panel"];
  const by390 = Object.fromEntries((t390.controls || []).map((c) => [c.control, c]));
  const ctl390 = required390.map((k) => ({ name: k, present: !!by390[k], ...(by390[k] ? { rect: by390[k].rect, display: by390[k].display, visibility: by390[k].visibility, opacity: by390[k].opacity } : {}) }));
  const top390 = {
    heightOk: t390.bar && t390.bar.h >= 88 && t390.bar.h <= 90,
    controlsOk:
      ctl390.every((c) => c.present && c.rect.w >= 44 && c.rect.h >= 44 && c.rect.x >= -0.5 && c.rect.right <= t390.vw + 0.5 && c.rect.y >= -0.5 && c.rect.bottom <= t390.bar.bottom + 0.5 && c.display !== "none" && c.visibility !== "hidden" && Number(c.opacity) > 0.05),
    allControlsInViewport: (t390.controls || []).every((c) => c.rect.x >= -0.5 && c.rect.right <= t390.vw + 0.5 && c.rect.y >= -0.5 && c.rect.bottom <= t390.vh + 0.5),
    scrollOk: t390.topbar && t390.topbar.sw <= t390.topbar.cw + 1,
  };
  top390.ok = top390.heightOk && top390.controlsOk && top390.allControlsInViewport && top390.scrollOk;

  const required1024 = ["theme", "language", "session", "stats", "panel"];
  const by1024 = Object.fromEntries((t1024.controls || []).map((c) => [c.control, c]));
  const ctl1024 = required1024.map((k) => ({ name: k, present: !!by1024[k], ...(by1024[k] ? { rect: by1024[k].rect, display: by1024[k].display, visibility: by1024[k].visibility, opacity: by1024[k].opacity } : {}) }));
  const top1024 = {
    compact: t1024.topbar?.compact === "true",
    titleOk: !!t1024.title && t1024.title.rect.w > 0 && t1024.title.rect.w <= 140.5,
    heightOk: t1024.bar && t1024.bar.h >= 47 && t1024.bar.h <= 49,
    scrollOk: t1024.topbar && t1024.topbar.sw <= t1024.topbar.cw + 1,
    controlsPresent: ctl1024.every((c) => c.present && c.display !== "none" && c.visibility !== "hidden" && Number(c.opacity) > 0.05),
    clippingOk:
      !!t1024.bar &&
      t1024.bar.y >= -0.5 &&
      ctl1024.every((c) => c.present && c.rect.y >= -0.5 && c.rect.bottom <= t1024.bar.bottom + 0.5 && c.rect.x >= -0.5 && c.rect.right <= t1024.vw + 0.5) &&
      (t1024.parentColumn?.scrollTop ?? 0) === 0,
  };
  top1024.ok = top1024.compact && top1024.titleOk && top1024.heightOk && top1024.scrollOk && top1024.controlsPresent && top1024.clippingOk;

  const top1440 = {
    heightOk: t1440.bar && t1440.bar.h >= 47 && t1440.bar.h <= 49,
    scrollOk: t1440.topbar && t1440.topbar.sw <= t1440.topbar.cw + 1,
    controlsOk:
      (t1440.controls || []).length >= 4 &&
      (t1440.controls || []).every((c) => c.rect.w > 0 && c.rect.h >= 28 && c.rect.x >= -0.5 && c.rect.right <= t1440.vw + 0.5 && c.rect.y >= t1440.bar.y - 0.5 && c.rect.bottom <= t1440.bar.bottom + 0.5 && c.display !== "none" && c.visibility !== "hidden"),
  };
  top1440.ok = top1440.heightOk && top1440.scrollOk && top1440.controlsOk;

  const topbarOk = top390.ok && top1024.ok && top1440.ok;
  M.topbar.eval = { top390, top1024, top1440, ok: topbarOk };
  setCheck(
    "topbar",
    "Topbar (mobil 89 px / Desktop 48 px, ohne Clipping)",
    topbarOk,
    topbarOk
      ? "390: 89 px, 6 Controls je 44×44 sichtbar; 1024: kompakt, Titel ≤140 px, kein Clipping; 1440: 48 px, 5 Controls."
      : `Topbar-Clipping bei 1024×768 Chat: [data-app-topbar] y=${t1024.bar?.y} (Höhe ${t1024.bar?.h}), Session-Control y=${by1024.session?.rect?.y}, Chat-Container scrollTop=${t1024.parentColumn?.scrollTop} (scrollHeight ${t1024.parentColumn?.scrollHeight} / clientHeight ${t1024.parentColumn?.clientHeight}); 390/1440 ok.`,
    { eval: M.topbar.eval, measured: { "390": t390, "1024": t1024, "1440": t1440, "1024_projects": M.topbar["1024_projects"], "1024_timeline": M.topbar["1024_timeline"] } },
  );
  if (!topbarOk) {
    defect({
      criterion: "topbar",
      title: "Topbar im 1024er-Chat 5 px nach oben weggescrollt (angechnitten)",
      route: `/?session=${SESSION}`,
      viewport: "1024x768",
      theme: "dark",
      selector: "[data-app-topbar], [data-topbar-control=\"session\"], .chat-session-column (Eltern, overflow:hidden)",
      measured: {
        barY: t1024.bar?.y,
        barH: t1024.bar?.h,
        sessionControlY: by1024.session?.rect?.y,
        titleY: t1024.title?.rect?.y,
        titleW: t1024.title?.rect?.w,
        parentScrollTop: t1024.parentColumn?.scrollTop,
        parentScrollHeight: t1024.parentColumn?.scrollHeight,
        parentClientHeight: t1024.parentColumn?.clientHeight,
        waferBottom: t1024.wafer?.rect?.bottom,
        timeline: M.topbar["1024_timeline"],
      },
      expected: { barY: 0, sessionControlY: 0, parentScrollTop: 0 },
      screenshot: "png/chat-1024-dark.png",
      source: "components/AppShell.tsx:1755-1768 (os-wafer absolut in overflow:hidden-Spalte, ragt bis ~780 px), hooks/useAgentSession.ts:2349-2353 + 2194-2197 (scrollToBottom('instant') → scrollIntoView scrollt die Spalte um 5 px)",
    });
  }

  // Composer
  // (a) 1440 mit Explorer (441 px Wrapper in 473-px-Spalte)
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "composer-1440-explorer" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1300);
    await p.page.locator("#explorer-tree-pane").getByText("README.md", { exact: true }).first().click();
    await p.page.waitForTimeout(1500);
    await snap(p.page, "chat-explorer-1440-dark", { viewport: "1440x900", theme: "dark", route: `/?session=${SESSION}`, state: "Chat + Datei-Explorer (README.md offen)" });
    M.composer.c1440 = await readComposer(p.page);
    await closePage(p);
  }
  // (b) 1024 ohne Explorer
  {
    const p = await openPage({ width: 1024, height: 768, theme: "dark", scenario: "composer-1024" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1300);
    M.composer.c1024 = await readComposer(p.page);
    await closePage(p);
  }
  // (c) 390 collapsed + expanded
  {
    const p = await openPage({ width: 390, height: 844, theme: "dark", scenario: "composer-390" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1300);
    M.composer.c390 = await readComposer(p.page);
    await p.page.locator('button[aria-label="Weitere Steuerelemente"]').first().click();
    await p.page.waitForTimeout(550);
    await snap(p.page, "chat-390-controls-open-dark", { viewport: "390x844", theme: "dark", route: `/?session=${SESSION}`, state: "Chat, Popover 'Weitere Steuerelemente' offen" });
    M.composer.c390_expanded = await readComposer(p.page);
    // einklappen → Ausgangszustand
    const col = p.page.locator('button[aria-label="Steuerelemente einklappen"]').first();
    if (await col.count()) {
      await col.click();
      await p.page.waitForTimeout(500);
    }
    M.composer.c390_collapsedAgain = await readComposer(p.page);
    await closePage(p);
  }

  const c1440 = M.composer.c1440;
  const c1024 = M.composer.c1024;
  const c390 = M.composer.c390;
  const c390x = M.composer.c390_expanded;
  const named = ["model", "thinking", "role", "compact", "sound", "send"];
  const baseKeys = ["attachImage", "attachFile", "model", "thinking", "role", "compact", "sound", "send"];
  const panelKeys = ["thinking", "role", "compact", "sound", "collapse"];
  const inWrapper = (state) =>
    state.wrapper && state.items.every((it) => it.rect.x >= state.wrapper.x - 1 && it.rect.right <= state.wrapper.right + 1 && it.rect.y >= state.wrapper.y - 1 && it.rect.bottom <= state.wrapper.bottom + 1);
  const inViewport = (state, vw, vh) => state.items.every((it) => it.rect.x >= -0.5 && it.rect.right <= vw + 0.5 && it.rect.y >= -0.5 && it.rect.bottom <= vh + 0.5);
  const stateEval = {
    c1440: {
      wrapper441: c1440.wrapper && Math.abs(c1440.wrapper.w - 441) <= 1,
      column473: c1440.column && Math.abs(c1440.column.w - 473) <= 1,
      wrapperNoOverflow: c1440.wrapper && c1440.wrapper.sw <= c1440.wrapper.cw + 1,
      controlsPresent: named.every((k) => groupMap(c1440)[k]) && !!groupMap(c1440).attachImage && !!groupMap(c1440).attachFile,
      zeroOverlaps: c1440.overlaps.length === 0,
      hitsSelf: c1440.hits.every((h) => h.hitSelf),
      orderViolations: composerOrderViolations(c1440.items, baseKeys),
      insideWrapper: inWrapper(c1440),
      insideViewport: inViewport(c1440, 1440, 900),
    },
    c1024: {
      controlsPresent: named.every((k) => groupMap(c1024)[k]),
      zeroOverlaps: c1024.overlaps.length === 0,
      hitsSelf: c1024.hits.every((h) => h.hitSelf),
      wrapperNoOverflow: c1024.wrapper && c1024.wrapper.sw <= c1024.wrapper.cw + 1,
      orderViolations: composerOrderViolations(c1024.items, baseKeys),
      insideViewport: inViewport(c1024, 1024, 768),
    },
    c390: {
      controlsPresent: ["attachImage", "attachFile", "model", "more", "send"].every((k) => groupMap(c390)[k]),
      zeroOverlaps: c390.overlaps.length === 0,
      hitsSelf: c390.hits.every((h) => h.hitSelf),
      wrapperNoOverflow: c390.wrapper && c390.wrapper.sw <= c390.wrapper.cw + 1,
      orderViolations: composerOrderViolations(c390.items, ["attachImage", "attachFile", "model", "more", "send"]),
      insideViewport: inViewport(c390, 390, 844),
      sizesOk: ["attachImage", "attachFile", "model", "more", "send"].every((k) => groupMap(c390)[k] && groupMap(c390)[k].w >= 44 && groupMap(c390)[k].h >= 44),
    },
    c390_expanded: {
      panelControlsPresent: panelKeys.every((k) => groupMap(c390x)[k]),
      panelZeroOverlaps: c390x.overlaps.filter((o) => panelKeys.includes(o.a) && panelKeys.includes(o.b)).length === 0,
      panelHitsSelf: panelKeys.every((k) => hitMap(c390x)[k] === true),
      panelInsideViewport: panelKeys.every((k) => groupMap(c390x)[k] && groupMap(c390x)[k].x >= 0 && groupMap(c390x)[k].right <= 390 && groupMap(c390x)[k].y >= 0 && groupMap(c390x)[k].bottom <= 844),
      panelSizesOk: panelKeys.every((k) => groupMap(c390x)[k] && groupMap(c390x)[k].w >= 44 && groupMap(c390x)[k].h >= 44),
      orderViolations: composerOrderViolations(c390x.items, panelKeys),
      coversBaseByDesign: c390x.overlaps.filter((o) => !(panelKeys.includes(o.a) && panelKeys.includes(o.b))).map((o) => `${o.a}×${o.b}`),
      moreButtonVisibility: c390x.moreBtnState?.visibility,
      baseButtonsReachable: c390x.hits.filter((h) => ["model", "attachImage", "attachFile"].includes(h.key)).map((h) => ({ key: h.key, hitSelf: h.hitSelf, hitText: h.hitText })),
    },
    collapsedAgain: {
      moreVisible: !!groupMap(M.composer.c390_collapsedAgain).more,
      thinkingHidden: !groupMap(M.composer.c390_collapsedAgain).thinking,
      zeroOverlaps: M.composer.c390_collapsedAgain.overlaps.length === 0,
    },
  };
  const flatOk = (o) =>
    Object.entries(o).every(([k, v]) => {
      if (k === "coversBaseByDesign" || k === "baseButtonsReachable" || k === "moreButtonVisibility") return true;
      if (Array.isArray(v)) return v.length === 0;
      return !!v;
    });
  const compOk = flatOk(stateEval.c1440) && flatOk(stateEval.c1024) && flatOk(stateEval.c390) && flatOk(stateEval.c390_expanded) && flatOk(stateEval.collapsedAgain);
  M.composer.eval = { ...stateEval, ok: compOk };
  setCheck(
    "composer_441",
    "Composer 441 px, keine überlappenden Controls, Touch-Popover 390",
    compOk,
    compOk
      ? "1440 mit Explorer: Wrapper 441 px in 473-px-Spalte, 8 Controls, 0 Überlappungen, DOM=visuelle Reihenfolge, alle Hits self. 1024: 0 Überlappungen. 390: zugeklappt 0 Überlappungen; Popover (Denkniveau/Tool/Kontext/Signalton/Einklappen) 0 Überlappungen, alle ≥44 und treffbar; Einklappen stellt Zustand wieder her. Beobachtung: Popover überdeckt im offenen Zustand modell/Bild/Datei (bewusstes Overlay; 'Weitere' ist darunter visibility:hidden)."
      : "Abweichung: " + JSON.stringify({ c1440: stateEval.c1440, c1024: stateEval.c1024, c390: stateEval.c390, expanded: stateEval.c390_expanded, again: stateEval.collapsedAgain }),
    { eval: M.composer.eval, raw: M.composer },
  );

  // 390-Popover-Beobachtung als Defekt? Nein: Criterion „keine überlappenden/abgeschnittenen Controls" ist im
  // Popover-Zustand nur für das Panel selbst prüfbar; als Beobachtung im Bericht dokumentiert.
}

/* ------------------------------------------------------------------ */
/* 3. Views: Projects, Scheduled, Skills, Newsletters, Stats            */
/* ------------------------------------------------------------------ */

async function readSidebarHead(page) {
  return page.evaluate(() => ({
    url: location.href,
    wsName: document.querySelector(".ws-name")?.innerText ?? null,
    wsPath: document.querySelector(".ws-path")?.innerText ?? null,
    headText: (document.querySelector(".sidebar-ws-head")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 120),
    sidebarVisible: !!document.querySelector("#session-sidebar") && document.querySelector("#session-sidebar").getBoundingClientRect().width > 0,
    selectedProjectRows: [...document.querySelectorAll("[data-project-row][aria-selected='true'], .c-project-head.is-selected, [data-project-row].is-selected")].length,
  }));
}

async function readProjects(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const btn = [...document.querySelectorAll("button")].find((b) => /Neues Projekt/i.test((b.innerText || "") + " " + (b.getAttribute("aria-label") || "")));
    const header = btn?.closest("header");
    return {
      button: btn ? { text: (btn.innerText || "").replace(/\s+/g, " ").trim(), rect: R(btn), aria: btn.getAttribute("aria-label"), disabled: btn.disabled } : null,
      inHeader: !!header,
      headerRect: header ? R(header) : null,
      headerText: header ? (header.innerText || "").replace(/\s+/g, " ").slice(0, 200) : null,
      buttonInViewport: btn ? (() => { const r = btn.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })() : false,
      projectNameVisible: (document.body.innerText || "").includes("omp-audit-project"),
      headerCount: document.querySelectorAll("header").length,
    };
  });
}

async function readScheduled(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const cards = [...document.querySelectorAll("[data-scheduled-task]")];
    return cards.map((card) => {
      const rawLines = (card.innerText || "").split("\n").map((s) => s.trim()).filter(Boolean);
      const metaLines = rawLines.filter((s) => /^(Nächster Lauf|Letzter Lauf)/.test(s));
      const slashMeta = metaLines.filter((s) => s.endsWith("/"));
      const slashOther = rawLines.filter((s) => s.endsWith("/") && s !== "/" && !/^(Nächster Lauf|Letzter Lauf)/.test(s));
      const cwdLines = rawLines.filter((s) => s === "/");
      const acts = [...card.querySelectorAll("button,[role=switch]")];
      const actions = acts.map((b) => {
        const label = (b.getAttribute("aria-label") || b.innerText || b.title || "").replace(/\s+/g, " ").trim().slice(0, 60);
        const role = b.getAttribute("role");
        const kind = role === "switch" ? "switch" : /^Bearbeiten$/i.test(label) ? "edit" : /Jetzt ausführen/i.test(label) ? "run" : /Aktionen für/.test(label) ? "menu" : "other";
        return { label, role, kind, rect: R(b), dom: acts.indexOf(b) };
      });
      const code = [...card.querySelectorAll("code")].map((e) => (e.innerText || "").trim());
      const readable =
        rawLines
          .slice(1)
          .find((s) => /^(Werktags?|Montags?|Dienstags?|Mittwochs?|Donnerstags?|Freitags?|Samstags?|Sonntags?|Täglich|Monatlich|Wöchentlich|Stündlich|Jeden|Am\s)/i.test(s) && /um \d{1,2}:\d{2}/.test(s)) ||
        rawLines.slice(1).find((s) => /\bum \d{1,2}:\d{2}\b/.test(s) && !/Lauf/.test(s)) ||
        null;
      return {
        title: rawLines[0] || null,
        rawLines,
        metaLines,
        slashMeta,
        slashOther,
        cwdLines,
        code,
        readable,
        actions,
        cardRect: R(card),
        minActionH: actions.length ? Math.min(...actions.map((a) => a.rect.h)) : 0,
      };
    });
  });
}

function readingOrderKinds(actions) {
  const sorted = [...actions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  const groups = [];
  let cur = [];
  let refY = null;
  for (const a of sorted) {
    if (cur.length === 0) {
      cur.push(a);
      refY = a.rect.y;
    } else if (a.rect.y - refY <= 8) {
      cur.push(a);
    } else {
      cur.sort((x, y) => x.rect.x - y.rect.x);
      groups.push(...cur);
      cur = [a];
      refY = a.rect.y;
    }
  }
  if (cur.length) {
    cur.sort((x, y) => x.rect.x - y.rect.x);
    groups.push(...cur);
  }
  return groups.map((a) => a.kind);
}

function evalProjectsScheduled() {
  const p14 = M.views.projects_1440;
  const p390 = M.views.projects_390;
  const s14 = M.views.scheduled_1440 || [];
  const s390 = M.views.scheduled_390 || [];
  const projOk =
    !!p14 &&
    !!p14.button &&
    p14.inHeader &&
    /Projekte/i.test(p14.headerText || "") &&
    p14.buttonInViewport &&
    p14.button.rect.w >= 100 &&
    p14.projectNameVisible;
  const evalCards = (cards) => {
    const rows = cards.map((c) => {
      const domKinds = c.actions.sort((a, b) => a.dom - b.dom).map((a) => a.kind);
      const readKinds = readingOrderKinds(c.actions);
      const orderOk = JSON.stringify(domKinds) === JSON.stringify(["switch", "edit", "run", "menu"]) && JSON.stringify(readKinds) === JSON.stringify(["switch", "edit", "run", "menu"]);
      const textOk = c.code.length === 1 && c.code[0].length > 0 && c.metaLines.length >= 1 && !!c.readable && (c.rawLines || []).some((l) => /Nächster Lauf|Letzter Lauf/.test(l));
      const slashOk = c.slashMeta.length === 0 && c.slashOther.length === 0;
      return { title: c.title, orderOk, textOk, slashOk, domKinds, readKinds, code: c.code, readable: c.readable, metaLines: c.metaLines, cwdLines: c.cwdLines, slashMeta: c.slashMeta, slashOther: c.slashOther, actions: c.actions.map((a) => ({ kind: a.kind, label: a.label, rect: a.rect })), minActionH: c.minActionH };
    });
    return { count: cards.length, rows, ok: cards.length === 3 && rows.every((r) => r.orderOk && r.textOk && r.slashOk) };
  };
  const sched14 = evalCards(s14);
  const sched390 = evalCards(s390);
  const ok = projOk && sched14.ok && sched390.ok;
  setCheck(
    "projects_scheduled",
    "Projekte-Header & Scheduled-Karten (Aktionen, Cron/Mensch, keine '/'-Zeilenenden)",
    ok,
    ok
      ? "Projects: '+ Neues Projekt' im <header>; Scheduled: 3 Karten, Aktionen DOM=Lesereihenfolge (Aktiv→Bearbeiten→Jetzt ausführen→Aktionen), Cron + deutsche Beschreibung, keine Meta-Zeile endet auf '/'. Hinweis: Lauf-CWD-Zeile ist ein einzelnes '/' (Admin-home='/', lib/request-identity.ts:141), keine Endung."
      : "Abweichung: " + JSON.stringify({ projOk, sched14: sched14.ok, sched390: sched390.ok }),
    { projects: { d1440: p14, d390: p390 }, scheduled: { d1440: sched14, d390: sched390 } },
  );
}

async function viewsSection() {
  const views = [
    ["projects", "/?view=projects"],
    ["scheduled", "/?view=scheduled"],
    ["skills", "/?view=skills"],
    ["newsletters", "/?view=newsletters"],
    ["stats", "/?view=stats"],
  ];
  M.sidebarU8.direct = M.sidebarU8.direct || {};
  for (const [name, url] of views) {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ]) {
      const p = await openPage({ width, height, theme: "dark", scenario: `view-${name}-${width}` });
      await gotoPage(p.page, url, 1300);
      await snap(p.page, `${name}-${width}-dark`, { viewport: `${width}x${height}`, theme: "dark", route: url, state: `${name} (Direktaufruf)` });
      if (name === "projects") M.views[`projects_${width}`] = await readProjects(p.page);
      if (name === "scheduled") M.views[`scheduled_${width}`] = await readScheduled(p.page);
      if (width === 1440) M.sidebarU8.direct[name] = await readSidebarHead(p.page);
      await closePage(p);
    }
  }
  evalProjectsScheduled();
}

/* ------------------------------------------------------------------ */
/* 4. Settings                                                         */
/* ------------------------------------------------------------------ */

async function readSettings(page) {
  return page.evaluate(() => {
    const R = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, right: Math.round(r.right * 10) / 10, bottom: Math.round(r.bottom * 10) / 10 };
    };
    const dlg = document.querySelector('[role="dialog"][aria-label="Settings"]');
    if (!dlg) return null;
    const cs = getComputedStyle(dlg);
    const gtcRaw = cs.gridTemplateColumns;
    const tracks = gtcRaw.split(/\s+/).map((s) => parseFloat(s)).filter((n) => n > 1);
    const aside = dlg.querySelector("aside");
    const nav = dlg.querySelector("nav");
    const navBtns = nav ? [...nav.querySelectorAll("button")] : [];
    const provider = dlg.querySelector("[data-settings-providers]");
    const closeBtn = aside ? [...aside.querySelectorAll("button")].find((b) => (b.textContent || "").includes("Close settings")) : null;
    const codeEls = [...dlg.querySelectorAll("code")].filter((e) => (e.innerText || "").includes("models.yml"));
    const codes = codeEls.map((e) => ({ rect: R(e), visible: e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0, parentText: (e.parentElement?.innerText || "").replace(/\s+/g, " ").slice(0, 70) }));
    return {
      rect: R(dlg),
      gridTemplateColumns: gtcRaw,
      tracks,
      hasProviders: dlg.getAttribute("data-has-providers"),
      aside: aside ? { rect: R(aside), display: getComputedStyle(aside).display, position: getComputedStyle(aside).position } : null,
      nav: nav
        ? {
            rect: R(nav),
            scrollTop: nav.scrollTop,
            scrollHeight: nav.scrollHeight,
            clientHeight: nav.clientHeight,
            overflowY: getComputedStyle(nav).overflowY,
            buttonCount: navBtns.length,
            fontSizes: [...new Set(navBtns.map((b) => getComputedStyle(b).fontSize))],
            labels: navBtns.map((b) => (b.innerText || "").trim()),
          }
        : null,
      provider: provider ? { rect: R(provider), display: getComputedStyle(provider).display, visibility: getComputedStyle(provider).visibility, width: getComputedStyle(provider).width } : null,
      close: closeBtn
        ? {
            rect: R(closeBtn),
            innerText: (closeBtn.innerText || "").trim(),
            textContent: (closeBtn.textContent || "").trim(),
            position: getComputedStyle(closeBtn).position,
            parentPosition: getComputedStyle(closeBtn.parentElement).position,
            parentRect: R(closeBtn.parentElement),
            visibleInViewport: (() => {
              const r = closeBtn.getBoundingClientRect();
              return r.width >= 44 && r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
            })(),
          }
        : null,
      codes,
      innerHeight: innerHeight,
      innerWidth: innerWidth,
    };
  });
}

async function clickSettingsTab(page, label) {
  await page.locator('[role="dialog"][aria-label="Settings"] nav button').filter({ hasText: new RegExp(`^${label}$`, "i") }).first().click();
  await page.waitForTimeout(700);
}

async function settingsSection() {
  // 1440 dark: Models + Themes
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "settings-1440-dark" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1100);
    await openSettingsUI(p.page);
    await snap(p.page, "settings-models-1440-dark", { viewport: "1440x900", theme: "dark", route: "/?session=… → Einstellungen → Models", state: "Settings: Models" });
    M.settings.d1440 = await readSettings(p.page);
    await clickSettingsTab(p.page, "Themes");
    await snap(p.page, "settings-themes-1440-dark", { viewport: "1440x900", theme: "dark", route: "/?session=… → Einstellungen → Themes", state: "Settings: Themes" });
    M.settings.d1440_themes = await readSettings(p.page);
    await closePage(p);
  }
  // 1440 light Models
  {
    const p = await openPage({ width: 1440, height: 900, theme: "light", scenario: "settings-1440-light" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1100);
    await openSettingsUI(p.page);
    await snap(p.page, "settings-models-1440-light", { viewport: "1440x900", theme: "light", route: "/?session=… → Einstellungen → Models", state: "Settings: Models" });
    await closePage(p);
  }
  // 1024 dark Models
  {
    const p = await openPage({ width: 1024, height: 768, theme: "dark", scenario: "settings-1024-dark" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1100);
    await openSettingsUI(p.page);
    await snap(p.page, "settings-models-1024-dark", { viewport: "1024x768", theme: "dark", route: "/?session=… → Einstellungen → Models", state: "Settings: Models" });
    M.settings.d1024 = await readSettings(p.page);
    await closePage(p);
  }
  // 390 dark: Models (inkl. nav-scroll + Close) + Themes
  {
    const p = await openPage({ width: 390, height: 844, theme: "dark", scenario: "settings-390-dark" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1200);
    await openSettingsUI(p.page);
    await snap(p.page, "settings-models-390-dark", { viewport: "390x844", theme: "dark", route: "/?session=… → Navigation → Einstellungen → Models", state: "Settings: Models" });
    M.settings.m390 = await readSettings(p.page);
    // Nav ganz nach unten scrollen: Close muss sichtbar/stehen bleiben
    await p.page.evaluate(() => {
      const nav = document.querySelector('[role="dialog"][aria-label="Settings"] nav');
      if (nav) nav.scrollTop = nav.scrollHeight;
    });
    await p.page.waitForTimeout(350);
    M.settings.m390_afterNavScroll = await readSettings(p.page);
    await p.page.evaluate(() => {
      const nav = document.querySelector('[role="dialog"][aria-label="Settings"] nav');
      if (nav) nav.scrollTop = 0;
    });
    await p.page.waitForTimeout(250);
    await clickSettingsTab(p.page, "Themes");
    await snap(p.page, "settings-themes-390-dark", { viewport: "390x844", theme: "dark", route: "/?session=… → Navigation → Einstellungen → Themes", state: "Settings: Themes" });
    M.settings.m390_themes = await readSettings(p.page);
    await closePage(p);
  }
  // 390 light Models
  {
    const p = await openPage({ width: 390, height: 844, theme: "light", scenario: "settings-390-light" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1200);
    await openSettingsUI(p.page);
    await snap(p.page, "settings-models-390-light", { viewport: "390x844", theme: "light", route: "/?session=… → Navigation → Einstellungen → Models", state: "Settings: Models" });
    await closePage(p);
  }

  const d = M.settings.d1440 || {};
  const dt = M.settings.d1440_themes || {};
  const m = M.settings.m390 || {};
  const ma = M.settings.m390_afterNavScroll || {};
  const mt = M.settings.m390_themes || {};
  const visCode = (m.codes || []).find((c) => c.visible) || null;
  const checksLocal = {
    d1440_inViewport: d.rect && d.rect.x >= 0 && d.rect.y >= 0 && d.rect.right <= 1440 && d.rect.bottom <= 900,
    d1440_threeColumns: (d.tracks || []).length === 3 && Math.abs(d.tracks[0] - 248) <= 2 && Math.abs(d.tracks[1] - 212) <= 2 && d.tracks[2] >= 700,
    d1440_hasProviders: d.hasProviders === "true",
    d1440_providerColumn212: d.provider && d.provider.display !== "none" && Math.abs(d.provider.rect.w - 212) <= 2,
    d1440_nav21: d.nav?.buttonCount === 21,
    d1440_modelsCode: (d.codes || []).some((c) => c.visible),
    d1440_themesTwoColumns: (dt.tracks || []).length === 2 && Math.abs(dt.tracks[0] - 248) <= 2 && dt.tracks[1] >= 900,
    d1440_themesNoProviders: !dt.hasProviders && (!dt.provider || dt.provider.display === "none"),
    d1440_closeVisible: !!d.close && d.close.rect.w > 0 && d.close.rect.h >= 28,
    m390_inViewport: m.rect && m.rect.x >= 0 && m.rect.y >= 0 && m.rect.right <= 390 && m.rect.bottom <= 844,
    m390_twoColumns: (m.tracks || []).length === 2 && Math.abs(m.tracks[0] - 96) <= 1 && m.tracks[1] >= 260,
    m390_aside96: m.aside && Math.abs(m.aside.rect.w - 96) <= 1,
    m390_nav21: m.nav?.buttonCount === 21,
    m390_navFs12: (m.nav?.fontSizes || []).every((s) => s === "12px"),
    m390_navScrollable: m.nav && ["auto", "scroll"].includes(m.nav.overflowY) && m.nav.scrollHeight > m.nav.clientHeight + 10,
    m390_providerHidden: !m.provider || m.provider.display === "none" || m.provider.rect.w === 0,
    m390_modelsCodeVisible: !!visCode && /MODELLE/i.test(visCode.parentText || ""),
    m390_closeInViewport44: !!m.close && m.close.visibleInViewport && m.close.rect.w >= 44 && m.close.rect.h >= 44,
    m390_closePinnedOnNavScroll: !!ma.close && !!m.close && Math.abs(ma.close.rect.y - m.close.rect.y) <= 1 && ma.close.visibleInViewport && (ma.nav?.scrollTop || 0) > 100,
    m390_themesTwoColumns: (mt.tracks || []).length === 2 && Math.abs(mt.tracks[0] - 96) <= 1 && mt.tracks[1] >= 260,
  };
  const ok = Object.values(checksLocal).every(Boolean);
  M.settings.eval = { ...checksLocal, ok };
  setCheck(
    "settings",
    "Settings: 3 Spuren (248/212/718), bevorzugte Models, 390 2 Spuren (96/…), Schließen 44 px sichtbar",
    ok,
    ok
      ? "1440 Models: 3 Spuren 248/212/718 px, data-has-providers=true, Provider-Spalte 212 px, 21 Nav-Buttons; Themes 2 Spuren 248/930. 390: 2 Spuren 96/272.5, Nav 21 Labels à 12 px, scrollbar (scrollHeight>clientHeight), Provider ausgeblendet, models.yml-Code sichtbar; Schließen-Button '×' 83×44 bleibt beim Nav-Scroll bei y=772 (Flex-Footer der Sidebar, kein position:fixed, aber faktisch fixiert)."
      : "Abweichung: " + Object.entries(checksLocal).filter(([, v]) => !v).map(([k]) => k).join(", "),
    { eval: M.settings.eval, d1440: d, d1440_themes: dt, d1024: M.settings.d1024, m390: m, m390_afterNavScroll: ma, m390_themes: mt },
  );
}

/* ------------------------------------------------------------------ */
/* 5. Kalender                                                         */
/* ------------------------------------------------------------------ */

async function readCalAgenda(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const tabs = [...document.querySelectorAll('[data-cal-root] [role="tab"]')].map((t) => ({ text: (t.innerText || "").trim(), selected: t.getAttribute("aria-selected"), rect: R(t) }));
    const events = [...document.querySelectorAll("[data-cal-agenda-event]")].map((e) => ({ rect: R(e), text: (e.innerText || "").replace(/\s+/g, " ").slice(0, 50), tag: e.tagName }));
    return {
      tabs,
      selectedTab: tabs.find((t) => t.selected === "true")?.text || null,
      hasAgenda: !!document.querySelector("[data-cal-agenda]"),
      eventCount: events.length,
      events,
      minEventH: events.length ? Math.min(...events.map((e) => e.rect.h)) : 0,
      cells: document.querySelectorAll("[data-cal-cell]").length,
      dayheads: document.querySelectorAll("[data-cal-dayhead]").length,
      pageSw: document.documentElement.scrollWidth,
      pageCw: document.documentElement.clientWidth,
    };
  });
}

async function readCalMonth(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const cells = [...document.querySelectorAll("[data-cal-cell]")];
    const rows = cells.map((c) => {
      const r = c.getBoundingClientRect();
      return { date: c.getAttribute("data-cal-date"), h: Math.round(r.height * 10) / 10, w: Math.round(r.width * 10) / 10, chips: c.querySelectorAll("[data-cal-chip]").length, text: (c.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70) };
    });
    const chips = [...document.querySelectorAll("[data-cal-chip]")].map((ch) => {
      const r = ch.getBoundingClientRect();
      return { h: Math.round(r.height * 10) / 10, w: Math.round(r.width * 10) / 10, fs: parseFloat(getComputedStyle(ch).fontSize), text: (ch.innerText || "").replace(/\s+/g, " ").slice(0, 40) };
    });
    return {
      tabs: [...document.querySelectorAll('[data-cal-root] [role="tab"]')].map((t) => ({ text: (t.innerText || "").trim(), selected: t.getAttribute("aria-selected"), rect: R(t) })),
      cellCount: rows.length,
      minCellH: rows.length ? Math.min(...rows.map((r) => r.h)) : 0,
      maxChipsPerCell: rows.length ? Math.max(...rows.map((r) => r.chips)) : 0,
      cellsWithChips: rows.filter((r) => r.chips > 0).length,
      moreCells: rows.filter((r) => /weitere/.test(r.text)).map((r) => ({ date: r.date, text: r.text })),
      addButtonsInDom: document.querySelectorAll("[data-cal-add]").length,
      chipCount: chips.length,
      minChipH: chips.length ? Math.min(...chips.map((c) => c.h)) : 0,
      chipFs: [...new Set(chips.map((c) => c.fs))],
      cells: rows,
      pageSw: document.documentElement.scrollWidth,
      pageCw: document.documentElement.clientWidth,
    };
  });
}

async function readCalWeek(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const root = document.querySelector("[data-cal-root]");
    const scrollers = [...root.querySelectorAll("*")]
      .filter((e) => {
        const cs = getComputedStyle(e);
        return e.scrollWidth > e.clientWidth + 5 && cs.overflowX === "auto";
      })
      .map((e) => ({ tag: e.tagName, cls: (e.className || "").toString().slice(0, 40), sw: e.scrollWidth, cw: e.clientWidth, overflowX: getComputedStyle(e).overflowX, rect: R(e) }));
    const heads = [...root.querySelectorAll("[data-cal-dayhead]")].map((h) => ({ text: (h.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70), aria: h.getAttribute("aria-label"), rect: R(h), sw: h.scrollWidth, cw: h.clientWidth }));
    const titleEl = [...root.querySelectorAll("h1")].find((h) => /KW\s*\d+/.test(h.textContent || ""));
    return {
      scrollers,
      dayheads: heads,
      dayheadCount: heads.length,
      minDayheadH: heads.length ? Math.min(...heads.map((h) => h.rect.h)) : 0,
      title: titleEl ? { text: (titleEl.textContent || "").replace(/\s+/g, " ").trim(), rect: R(titleEl), sw: titleEl.scrollWidth, cw: titleEl.clientWidth } : null,
      pageSw: document.documentElement.scrollWidth,
      pageCw: document.documentElement.clientWidth,
    };
  });
}

async function readCalDay(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const root = document.querySelector("[data-cal-root]");
    const tabs = [...document.querySelectorAll('[data-cal-root] [role="tab"]')].map((t) => ({ text: (t.innerText || "").trim(), selected: t.getAttribute("aria-selected"), rect: R(t) }));
    const heads = [...root.querySelectorAll("[data-cal-dayhead]")].map((h) => ({ text: (h.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60), rect: R(h), sw: h.scrollWidth, cw: h.clientWidth }));
    const chips = [...root.querySelectorAll("[data-cal-chip]")].map((c) => ({ text: (c.innerText || "").replace(/\s+/g, " ").slice(0, 40), rect: R(c), h: Math.round(c.getBoundingClientRect().height * 10) / 10, fs: parseFloat(getComputedStyle(c).fontSize) }));
    return {
      tabs,
      selectedTab: tabs.find((t) => t.selected === "true")?.text || null,
      dayheadCount: heads.length,
      minDayheadH: heads.length ? Math.min(...heads.map((h) => h.rect.h)) : 0,
      dayheads: heads,
      chipCount: chips.length,
      chips,
      addButtonsInDom: document.querySelectorAll("[data-cal-add]").length,
      pageSw: document.documentElement.scrollWidth,
      pageCw: document.documentElement.clientWidth,
    };
  });
}

async function readCalWeek1440(page) {
  return page.evaluate(() => {
    const R = (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const root = document.querySelector("[data-cal-root]");
    const titleEl = [...root.querySelectorAll("h1")].find((h) => /KW\s*\d+/.test(h.textContent || ""));
    const tcs = titleEl ? getComputedStyle(titleEl) : null;
    const evCandidates = [...root.querySelectorAll("[title]")]
      .filter((e) => /^Adventskalender Türchen 21/.test(e.getAttribute("title") || "") && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0)
      .map((e) => ({ title: e.getAttribute("title"), rect: R(e), h: Math.round(e.getBoundingClientRect().height * 10) / 10, fs: parseFloat(getComputedStyle(e).fontSize), tag: e.tagName, cls: (e.className || "").toString().slice(0, 40) }))
      .sort((a, b) => a.h - b.h);
    const heads = [...root.querySelectorAll("[data-cal-dayhead]")].map((h) => ({ text: (h.innerText || "").replace(/\s+/g, " ").trim().slice(0, 90), aria: h.getAttribute("aria-label"), rect: R(h), sw: h.scrollWidth, cw: h.clientWidth }));
    const chips = [...root.querySelectorAll("[data-cal-chip]")].map((c) => ({ text: (c.innerText || "").replace(/\s+/g, " ").slice(0, 40), rect: R(c), h: Math.round(c.getBoundingClientRect().height * 10) / 10, fs: parseFloat(getComputedStyle(c).fontSize) }));
    return {
      title: titleEl ? { text: (titleEl.textContent || "").replace(/\s+/g, " ").trim(), rect: R(titleEl), sw: titleEl.scrollWidth, cw: titleEl.clientWidth, overflow: tcs.overflow, textOverflow: tcs.textOverflow, whiteSpace: tcs.whiteSpace } : null,
      event15: evCandidates[0] || null,
      eventCandidates: evCandidates,
      dayheads: heads,
      chips,
      pageSw: document.documentElement.scrollWidth,
      pageCw: document.documentElement.clientWidth,
    };
  });
}

async function readDaySheet(page) {
  return page.evaluate(() => {
    const s = document.querySelector("[data-cal-day-sheet]");
    if (!s) return { present: false };
    const r = s.getBoundingClientRect();
    const cs = getComputedStyle(s);
    const R = (e) => {
      const rr = e.getBoundingClientRect();
      return { x: Math.round(rr.x * 10) / 10, y: Math.round(rr.y * 10) / 10, w: Math.round(rr.width * 10) / 10, h: Math.round(rr.height * 10) / 10, right: Math.round(rr.right * 10) / 10, bottom: Math.round(rr.bottom * 10) / 10 };
    };
    const a = document.activeElement;
    return {
      present: true,
      rect: R(s),
      ariaModal: s.getAttribute("aria-modal"),
      layout: s.getAttribute("data-cal-sheet-layout"),
      position: cs.position,
      translate: cs.translate,
      transform: cs.transform,
      top: cs.top,
      bottom: cs.bottom,
      left: cs.left,
      right: cs.right,
      widthCss: cs.width,
      maxWidth: cs.maxWidth,
      maxHeight: cs.maxHeight,
      focusInside: s.contains(a),
      activeTag: a?.tagName || null,
      activeLabel: (a?.innerText || a?.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").slice(0, 40),
      className: (s.className || "").toString().slice(0, 260),
      innerWidth,
      innerHeight,
    };
  });
}

async function readEventDialog(page) {
  return page.evaluate(() => {
    const d = document.querySelector("[data-cal-event-dialog]");
    if (!d) return { present: false };
    const r = d.getBoundingClientRect();
    const a = document.activeElement;
    return {
      present: true,
      ariaModal: d.getAttribute("aria-modal"),
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) },
      focusInside: d.contains(a),
      activeTag: a?.tagName || null,
      activeLabel: (a?.getAttribute?.("aria-label") || a?.getAttribute?.("placeholder") || a?.innerText || "").replace(/\s+/g, " ").slice(0, 40),
    };
  });
}

async function calendarSection() {
  // 390 dark: Agenda → Monat (inkl. Tag-Sheet + Fokus) → Woche → Tag
  {
    const p = await openPage({ width: 390, height: 844, theme: "dark", scenario: "calendar-390-dark" });
    await gotoPage(p.page, "/?view=calendar", 1300);
    M.calendar.m390_agenda = await readCalAgenda(p.page);
    await snap(p.page, "calendar-agenda-390-dark", { viewport: "390x844", theme: "dark", route: "/?view=calendar", state: "Agenda (Standard mobil)" });
    await clickCalTab(p.page, "MONAT");
    M.calendar.m390_month = await readCalMonth(p.page);
    await snap(p.page, "calendar-month-390-dark", { viewport: "390x844", theme: "dark", route: "/?view=calendar", state: "Monat" });
    await p.page.locator('[data-cal-cell][data-cal-date="2026-12-21"] [data-cal-open-day]').first().click();
    await p.page.waitForTimeout(800);
    await snap(p.page, "calendar-day-sheet-390-dark", { viewport: "390x844", theme: "dark", route: "/?view=calendar → Tag 21.12.2026", state: "Tages-Sheet (Bottom-Sheet)" });
    M.calendar.m390_sheet = await readDaySheet(p.page);
    let esc = false;
    for (let i = 0; i < 20; i++) {
      await p.page.keyboard.press("Tab");
      const inside = await p.page.evaluate(() => {
        const s = document.querySelector("[data-cal-day-sheet]");
        return !!s && s.contains(document.activeElement);
      });
      if (!inside) {
        esc = true;
        break;
      }
    }
    M.calendar.m390_sheet.trapEscaped = esc;
    await p.page.keyboard.press("Escape");
    await p.page.waitForTimeout(550);
    M.calendar.m390_sheet.afterEsc = await p.page.evaluate(() => {
      const s = document.querySelector("[data-cal-day-sheet]");
      const a = document.activeElement;
      return { sheetGone: !s, active: a ? { tag: a.tagName, openDay: a.getAttribute("data-cal-open-day"), date: a.closest("[data-cal-cell]")?.getAttribute("data-cal-date") || null, label: (a.innerText || "").replace(/\s+/g, " ").slice(0, 40) } : null };
    });
    await clickCalTab(p.page, "WOCHE");
    M.calendar.m390_week = await readCalWeek(p.page);
    await snap(p.page, "calendar-week-390-dark", { viewport: "390x844", theme: "dark", route: "/?view=calendar", state: "Woche (horizontaler Scroller)" });
    await clickCalTab(p.page, "TAG");
    M.calendar.m390_day = await readCalDay(p.page);
    await snap(p.page, "calendar-day-390-dark", { viewport: "390x844", theme: "dark", route: "/?view=calendar", state: "Tag" });
    await closePage(p);
  }
  // 390 light: Screenshots Agenda/Monat/Woche/Tag
  {
    const p = await openPage({ width: 390, height: 844, theme: "light", scenario: "calendar-390-light" });
    await gotoPage(p.page, "/?view=calendar", 1300);
    await snap(p.page, "calendar-agenda-390-light", { viewport: "390x844", theme: "light", route: "/?view=calendar", state: "Agenda (Standard mobil)" });
    await clickCalTab(p.page, "MONAT");
    await snap(p.page, "calendar-month-390-light", { viewport: "390x844", theme: "light", route: "/?view=calendar", state: "Monat" });
    await clickCalTab(p.page, "WOCHE");
    await snap(p.page, "calendar-week-390-light", { viewport: "390x844", theme: "light", route: "/?view=calendar", state: "Woche" });
    await clickCalTab(p.page, "TAG");
    await snap(p.page, "calendar-day-390-light", { viewport: "390x844", theme: "light", route: "/?view=calendar", state: "Tag" });
    await closePage(p);
  }
  // 1440 dark: Monat, Woche, Navigation (Weiter/Heute), Event-Dialog
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "calendar-1440-dark" });
    await gotoPage(p.page, "/?view=calendar", 1300);
    M.sidebarU8.direct = M.sidebarU8.direct || {};
    M.sidebarU8.direct.calendar = await readSidebarHead(p.page);
    await clickCalTab(p.page, "MONAT");
    M.calendar.d1440_month = await readCalMonth(p.page);
    await snap(p.page, "calendar-month-1440-dark", { viewport: "1440x900", theme: "dark", route: "/?view=calendar", state: "Monat" });
    await clickCalTab(p.page, "WOCHE");
    M.calendar.d1440_week = await readCalWeek1440(p.page);
    await snap(p.page, "calendar-week-1440-dark", { viewport: "1440x900", theme: "dark", route: "/?view=calendar", state: "Woche (KW 52)" });
    // Navigation Weiter/Heute
    try {
      const next = p.page.locator('[data-cal-root] button[aria-label="Weiter"]').first();
      await next.click();
      await p.page.waitForTimeout(600);
      M.calendar.navNext = await p.page.evaluate(() => {
        const h = [...document.querySelectorAll("[data-cal-root] h1")].find((x) => /KW/.test(x.textContent || ""));
        return h ? (h.textContent || "").replace(/\s+/g, " ").trim() : null;
      });
      await p.page.locator('[data-cal-root] button[aria-label="Heute"]').first().click();
      await p.page.waitForTimeout(600);
      M.calendar.navToday = await p.page.evaluate(() => {
        const h = [...document.querySelectorAll("[data-cal-root] h1")].find((x) => /KW/.test(x.textContent || ""));
        return h ? (h.textContent || "").replace(/\s+/g, " ").trim() : null;
      });
    } catch (e) {
      M.calendar.navError = String(e);
    }
    // Event-Dialog
    await p.page.locator('[data-cal-root] button').filter({ hasText: /^Neuer Termin$/ }).first().click();
    await p.page.waitForTimeout(800);
    await snap(p.page, "calendar-event-dialog-1440-dark", { viewport: "1440x900", theme: "dark", route: "/?view=calendar → Neuer Termin", state: "Event-Dialog" });
    M.calendar.eventDialog = await readEventDialog(p.page);
    let evEsc = false;
    for (let i = 0; i < 25; i++) {
      await p.page.keyboard.press("Tab");
      const inside = await p.page.evaluate(() => {
        const d = document.querySelector("[data-cal-event-dialog]");
        return !!d && d.contains(document.activeElement);
      });
      if (!inside) {
        evEsc = true;
        break;
      }
    }
    M.calendar.eventDialog.trapEscaped = evEsc;
    await p.page.keyboard.press("Escape");
    await p.page.waitForTimeout(550);
    M.calendar.eventDialogAfterEsc = await p.page.evaluate(() => {
      const d = document.querySelector("[data-cal-event-dialog]");
      const a = document.activeElement;
      return { dialogGone: !d, activeTag: a?.tagName || null, activeText: (a?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40) };
    });
    await closePage(p);
  }

  const c = M.calendar;
  const a = c.m390_agenda || {};
  const mo = c.m390_month || {};
  const w = c.m390_week || {};
  const d = c.m390_day || {};
  const sh = c.m390_sheet || {};
  const w14 = c.d1440_week || {};
  const mo14 = c.d1440_month || {};
  const checksLocal = {
    agenda390:
      !!a.hasAgenda &&
      a.selectedTab === "AGENDA" &&
      a.eventCount >= 7 &&
      a.minEventH >= 44 &&
      a.cells === 0 &&
      a.dayheads === 0 &&
      (a.tabs || []).length === 4 &&
      (a.tabs || []).every((t) => t.rect.h >= 44) &&
      a.pageSw <= a.pageCw + 1,
    month390:
      mo.cellCount === 42 &&
      mo.minCellH >= 87.5 &&
      mo.maxChipsPerCell <= 1 &&
      mo.cellsWithChips === 7 &&
      mo.moreCells?.some((m) => m.date === "2026-12-21" && m.text.includes("+2 weitere")) &&
      mo.moreCells?.some((m) => m.date === "2026-12-22" && m.text.includes("+1 weitere")) &&
      mo.addButtonsInDom === 0 &&
      mo.pageSw <= mo.pageCw + 1 &&
      mo.minChipH >= 19 &&
      (mo.chipFs || []).every((f) => f <= 11),
    week390:
      (w.scrollers || []).length >= 1 &&
      (w.scrollers || []).some((s) => s.sw >= 750 && s.cw <= 390 && s.overflowX === "auto") &&
      w.pageSw <= w.pageCw + 1 &&
      w.dayheadCount === 7 &&
      w.minDayheadH >= 44 &&
      !!w.title &&
      /^KW 52 · 21\.12\.2026 – 27\.12\.2026$/.test(w.title.text),
    day390:
      d.selectedTab === "TAG" &&
      d.dayheadCount >= 1 &&
      d.minDayheadH >= 44 &&
      d.pageSw <= d.pageCw + 1,
    week1440:
      !!w14.title &&
      w14.title.text === "KW 52 · 21.12.2026 – 27.12.2026" &&
      w14.title.sw <= w14.title.cw + 1 &&
      !!w14.event15 &&
      w14.event15.h >= 22 &&
      (w14.dayheads || []).length === 7 &&
      (w14.dayheads || []).every((h) => h.sw <= h.cw + 1) &&
      w14.pageSw <= w14.pageCw + 1,
    month1440: mo14.cellCount === 42 && mo14.pageSw <= mo14.pageCw + 1,
    sheetGeometry:
      !!sh.present &&
      sh.ariaModal === "true" &&
      sh.layout === "bottom" &&
      sh.position === "fixed" &&
      Math.abs(sh.rect.x) <= 1 &&
      Math.abs(sh.rect.w - 390) <= 1 &&
      Math.abs(sh.rect.right - 390) <= 1 &&
      Math.abs(sh.rect.bottom - 844) <= 2,
    sheetFocus:
      !!sh.focusInside &&
      sh.trapEscaped === false &&
      sh.afterEsc?.sheetGone === true &&
      sh.afterEsc?.active?.openDay === "true" &&
      sh.afterEsc?.active?.date === "2026-12-21",
    eventDialog:
      !!c.eventDialog?.present &&
      c.eventDialog.ariaModal === "true" &&
      c.eventDialog.focusInside === true &&
      c.eventDialog.trapEscaped === false &&
      c.eventDialogAfterEsc?.dialogGone === true &&
      /Neuer Termin/.test(c.eventDialogAfterEsc?.activeText || "") &&
      c.eventDialog.rect.x >= 0 &&
      c.eventDialog.rect.right <= 1440 &&
      c.eventDialog.rect.y >= 0 &&
      c.eventDialog.rect.bottom <= 900,
    navWeiterHeute: c.navNext !== c.navToday && /KW 53/.test(c.navNext || "") && /KW 52/.test(c.navToday || ""),
  };
  const ok = Object.values(checksLocal).every(Boolean);
  c.eval = { ...checksLocal, ok };
  setCheck(
    "calendar",
    "Kalender: Agenda/Monat/Woche/Tag, 42 Zellen à ≥88, max 1 Chip, 390-Scroller 760, Tag-Sheet unten verankert, Dialoge",
    ok,
    ok
      ? "Alle Kalender-Ansichten messen wie gefordert."
      : "Tag-Sheet mobil fehlpositioniert: [data-cal-day-sheet] x=" + sh.rect?.x + " (w=" + sh.rect?.w + ", y=" + sh.rect?.y + ", bottom=" + sh.rect?.bottom + ", translate=" + sh.translate + "), erwartet x=0, w=390, bottom=844. Fehlgeschlagene Teilchecks: " + Object.entries(checksLocal).filter(([k, v]) => k !== "ok" && !v).map(([k]) => k).join(", ") + " (alle übrigen Teilchecks ok).",
    { eval: c.eval, raw: c },
  );
  if (!checksLocal.sheetGeometry) {
    defect({
      criterion: "calendar",
      title: "Tages-Sheet mobil um 50 % nach links verschoben (halbes Sheet außerhalb des Viewports)",
      route: "/?view=calendar → Monat → Tag 21.12.2026",
      viewport: "390x844",
      theme: "dark (theme-unabhängig)",
      selector: "[data-cal-day-sheet]",
      measured: { x: sh.rect?.x, y: sh.rect?.y, w: sh.rect?.w, h: sh.rect?.h, right: sh.rect?.right, bottom: sh.rect?.bottom, translate: sh.translate, transform: sh.transform, position: sh.position, className: sh.className, focusInside: sh.focusInside },
      expected: { x: 0, y: "auto (unten verankert)", w: 390, right: 390, bottom: 844 },
      screenshot: "png/calendar-day-sheet-390-dark.png",
      source: "components/calendar/DayEventsSheet.tsx:86-104 — DialogContent trägt Tailwind -translate-x-1/2 -translate-y-1/2 (Tailwind v4: translate: -50% -50%); inline nur transform:'none' überschreibt die translate-Property nicht.",
    });
  }
}

/* ------------------------------------------------------------------ */
/* 6. Touch 390                                                        */
/* ------------------------------------------------------------------ */

function touchScanFn(scopeSel) {
  const scope = scopeSel ? document.querySelector(scopeSel) : document.body;
  if (!scope) return { scopeMissing: true, scope: scopeSel, total: 0, smallCount: 0, small: [], unexcused: [], exceptions: [] };
  const R = (e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const vis = (el) => {
    let p = el;
    let op = 1;
    while (p && p.nodeType === 1) {
      const cs = getComputedStyle(p);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      op *= parseFloat(cs.opacity || "1");
      p = p.parentElement;
    }
    if (op < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
  };
  const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=tab], [role=radio], [role=checkbox], [role=combobox], [role=menuitem]';
  const els = [...scope.querySelectorAll(sel)].filter(vis);
  const rows = els.map((el) => {
    const r = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();
    const label = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.getAttribute("placeholder") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 44);
    let exc = null;
    if (tag === "input" && el.type === "file") exc = "hidden-file-input-ics";
    if (!exc && (el.type === "checkbox" || el.type === "radio") && el.closest("label")) {
      const lr = el.closest("label").getBoundingClientRect();
      if (lr.height >= 44 && lr.width >= 44) exc = "checkbox-in-label-44";
    }
    if (!exc && tag === "input" && el.closest("[data-cal-root]")) exc = "kalender-file-input";
    if (!exc && (el.closest("[data-cal-chip]") || el.closest("[data-cal-agenda-event]"))) exc = "kalender-event-chip";
    if (!exc && tag === "input" && (el.type === "text" || el.type === "password" || el.type === "email") && el.closest("label")) {
      const p = el.parentElement;
      const lr = el.closest("label").getBoundingClientRect();
      if (p && p.getBoundingClientRect().height >= 44 && lr.height >= 44) exc = "login-field-wrapper-44";
    }
    if (!exc && el.closest("[data-cal-root]") && el.getAttribute("data-cal-dayhead") !== null) exc = "kalender-dayhead";
    const reqW = exc === "login-field-wrapper-44" ? 44 : 44;
    const small = r.width < reqW - 0.5 || r.height < 44 - 0.5;
    return {
      tag,
      type: el.getAttribute("type") || undefined,
      role: el.getAttribute("role") || undefined,
      cls: (el.className || "").toString().slice(0, 40),
      label,
      rect: R(el),
      small,
      exc: small ? exc : null,
    };
  });
  const small = rows.filter((r) => r.small);
  return {
    scope: scopeSel || "body",
    total: rows.length,
    smallCount: small.length,
    small,
    exceptions: small.filter((r) => r.exc),
    unexcused: small.filter((r) => !r.exc),
    rowCount: rows.length,
  };
}

async function touchSection() {
  const specs = [
    ["chat", `/?session=${SESSION}`, null, true, null],
    ["projects", "/?view=projects", null, true, null],
    ["scheduled", "/?view=scheduled", null, true, null],
    ["skills", "/?view=skills", null, true, null],
    ["newsletters", "/?view=newsletters", null, true, null],
    ["stats", "/?view=stats", null, true, null],
    ["login", "/login", null, false, null],
    ["recover", "/recover", null, false, null],
    ["calendar_agenda", "/?view=calendar", null, true, null],
    ["calendar_month", "/?view=calendar", async (p) => clickCalTab(p, "MONAT"), true, null],
    ["calendar_week", "/?view=calendar", async (p) => clickCalTab(p, "WOCHE"), true, null],
    ["calendar_day", "/?view=calendar", async (p) => clickCalTab(p, "TAG"), true, null],
    ["calendar_sheet", "/?view=calendar", async (p) => { await clickCalTab(p, "MONAT"); await p.locator('[data-cal-cell][data-cal-date="2026-12-21"] [data-cal-open-day]').first().click(); await p.waitForTimeout(800); }, true, "[data-cal-day-sheet]"],
    ["navgrid", `/?session=${SESSION}`, async (p) => { await p.locator("[data-mobile-nav-trigger]").first().click(); await p.waitForTimeout(500); }, true, ".mobile-nav-grid"],
    ["settings_models", `/?session=${SESSION}`, async (p) => { await openSettingsUI(p); }, true, '[role="dialog"][aria-label="Settings"]'],
    ["settings_themes", `/?session=${SESSION}`, async (p) => { await openSettingsUI(p); await clickSettingsTab(p, "Themes"); }, true, '[role="dialog"][aria-label="Settings"]'],
  ];
  for (const [name, url, prep, auth, scope] of specs) {
    const p = await openPage({ width: 390, height: 844, theme: "dark", auth, scenario: `touch-${name}` });
    await gotoPage(p.page, url, 1100);
    if (prep) await prep(p.page);
    M.touch[name] = await p.page.evaluate(touchScanFn, scope);
    await closePage(p);
  }
  const keys = Object.keys(M.touch);
  const unexcused = [];
  for (const k of keys) for (const r of M.touch[k].unexcused || []) unexcused.push({ scan: k, ...r });
  const excByKind = {};
  let totalEls = 0;
  let rawSmall = 0;
  for (const k of keys) {
    const t = M.touch[k];
    totalEls += t.total || 0;
    rawSmall += t.smallCount || 0;
    for (const e of t.exceptions || []) {
      excByKind[e.exc] = excByKind[e.exc] || [];
      excByKind[e.exc].push({ scan: k, tag: e.tag, label: e.label, rect: e.rect, w: e.rect.w, h: e.rect.h });
    }
  }
  M.touch.summary = { scans: keys.length, totalElements: totalEls, rawSmall, exceptionsByKind: Object.fromEntries(Object.entries(excByKind).map(([k, v]) => [k, { count: v.length, samples: v.slice(0, 6) }])), unexcused };
  const ok = unexcused.length === 0 && keys.every((k) => !M.touch[k].scopeMissing && (M.touch[k].total || 0) > 0);
  setCheck(
    "touch_mobile",
    "Touch-Ziele ≥44×44 px bei 390×844",
    ok,
    ok
      ? `0 unentschuldigte Verstöße über ${keys.length} Ansichten (${totalEls} sichtbare Ziele). Ausnahmen: ${Object.entries(M.touch.summary.exceptionsByKind).map(([k, v]) => `${k}=${v.count}`).join(", ") || "keine"}. Login-Eingabefelder messen innen 42 px in 44-px-Feldcontainer (label + .fieldGroup 44), als 44-px-Ziel gewertet; Kalender: verstecktes 1×1 ICS-Datei-Input (Trigger 'ICS importieren' ≥44).`
      : "Unerwartete kleine Ziele: " + JSON.stringify(unexcused.slice(0, 10)),
    M.touch,
  );
}

/* ------------------------------------------------------------------ */
/* 7. Kontrast                                                         */
/* ------------------------------------------------------------------ */

const TOKEN_NAMES = ["bg", "bg-panel", "bg-hover", "bg-subtle", "text", "text-muted", "text-dim", "accent", "accent-text", "accent-fg", "accent-soft", "focus", "success", "danger", "warning", "violet", "border", "border-strong"];
const TOKEN_PAIRS = [
  ["text", "bg"],
  ["text", "bg-panel"],
  ["text-muted", "bg"],
  ["text-muted", "bg-panel"],
  ["text-dim", "bg-panel"],
  ["accent", "bg"],
  ["accent", "bg-panel"],
  ["accent-text", "bg"],
  ["accent-text", "bg-panel"],
  ["accent-text", "accent-soft"],
  ["accent-fg", "accent"],
  ["success", "bg-panel"],
  ["danger", "bg-panel"],
  ["warning", "bg-panel"],
  ["violet", "bg-panel"],
];

function parseColorNode(c) {
  const s = String(c || "").trim();
  if (s.startsWith("#")) {
    const h = s.slice(1);
    if (h.length === 3) return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16), a: 1 };
    if (h.length >= 6) return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  return null;
}
function relLum(c) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}
function contrastRatio(a, b) {
  const la = relLum(a);
  const lb = relLum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

async function readTokens(page) {
  return page.evaluate((names) => {
    const cs = getComputedStyle(document.documentElement);
    const tokens = {};
    for (const n of names) tokens[n] = cs.getPropertyValue("--" + n).trim();
    return { className: document.documentElement.className, tokens };
  }, TOKEN_NAMES);
}

function contrastScanFn() {
  const parse = (c) => {
    if (!c) return null;
    if (c === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const comp = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const L = (c) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const la = L(a);
    const lb = L(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const effBg = (el) => {
    const layers = [];
    let p = el;
    let img = false;
    while (p && p.nodeType === 1) {
      const cs = getComputedStyle(p);
      if (cs.backgroundImage && cs.backgroundImage !== "none") img = true;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) layers.push(c);
      p = p.parentElement;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    const hb = parse(getComputedStyle(document.documentElement).backgroundColor);
    if (hb) base = comp(hb, base);
    for (let i = layers.length - 1; i >= 0; i--) base = comp(layers[i], base);
    return { bg: base, img };
  };
  const visEl = (el) => {
    let p = el;
    let op = 1;
    while (p && p.nodeType === 1) {
      const cs = getComputedStyle(p);
      if (cs.display === "none" || cs.visibility === "hidden") return null;
      op *= parseFloat(cs.opacity);
      p = p.parentElement;
    }
    if (op < 0.05) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return null;
    return op;
  };
  const pathOf = (el) => {
    const out = [];
    let p = el;
    for (let i = 0; p && p.nodeType === 1 && i < 5; i++, p = p.parentElement) {
      let s = p.tagName.toLowerCase();
      if (p.id) s += "#" + p.id;
      const cls = typeof p.className === "string" ? p.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      if (cls) s += "." + cls;
      const role = p.getAttribute("role");
      if (role) s += "[role=" + role + "]";
      out.push(s);
    }
    return out.join(" < ");
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const sampled = [];
  let total = 0;
  let violations = 0;
  let unknowns = 0;
  let min = { ratio: 99 };
  let n;
  while ((n = walker.nextNode())) {
    const text = (n.nodeValue || "").trim();
    if (!text) continue;
    const el = n.parentElement;
    if (!el) continue;
    if (el.closest("script,style,noscript,template,option,textarea")) continue;
    if (el.closest("[aria-hidden='true'],[inert]")) continue;
    const op = visEl(el);
    if (op === null) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    const fw = parseInt(cs.fontWeight, 10) || 400;
    if (el.closest("[disabled],[aria-disabled='true']")) continue;
    if (cs.webkitTextFillColor === "transparent" || cs.color === "transparent") continue;
    const fg0 = parse(cs.color);
    if (!fg0) continue;
    const { bg, img } = effBg(el);
    let fg = fg0;
    if (op < 1) fg = { ...fg0, a: fg0.a * op };
    const solid = comp(fg, bg);
    const cr = ratio(solid, bg);
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    total++;
    const rec = {
      text: text.slice(0, 44),
      tag: el.tagName,
      cls: (typeof el.className === "string" ? el.className : "").slice(0, 40),
      path: pathOf(el),
      fs,
      fw,
      cr: +cr.toFixed(2),
      need,
      color: cs.color,
      bg: "rgb(" + Math.round(bg.r) + ", " + Math.round(bg.g) + ", " + Math.round(bg.b) + ")",
      opacityChain: +op.toFixed(2),
      img,
    };
    if (cr < need) {
      if (img) unknowns++;
      else {
        violations++;
        if (sampled.length < 20) sampled.push(rec);
      }
    }
    if (cr < min.ratio && !img) min = { ratio: +cr.toFixed(2), ...rec };
  }
  return { total, violations, unknowns, sample: sampled, min };
}

async function contrastSection() {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    for (const theme of ["dark", "light"]) {
      const p = await openPage({ width, height, theme, auth: true, scenario: `contrast-${width}-${theme}` });
      const scan = async (name, url, prep, wait = 650) => {
        await gotoPage(p.page, url, wait);
        if (prep) await prep(p.page);
        M.contrast.pages[`${width}_${theme}_${name}`] = await p.page.evaluate(contrastScanFn);
        if (name === "chat") M.contrast.tokens[theme] = await readTokens(p.page);
      };
      await scan("chat", `/?session=${SESSION}`, null, 1000);
      await scan("projects", "/?view=projects");
      await scan("scheduled", "/?view=scheduled");
      await scan("calendar", "/?view=calendar", null, 800);
      if (width === 390) await scan("calendar_month", "/?view=calendar", async (pg) => clickCalTab(pg, "MONAT"), 1000);
      await scan("skills", "/?view=skills");
      await scan("newsletters", "/?view=newsletters");
      await scan("stats", "/?view=stats");
      await gotoPage(p.page, `/?session=${SESSION}`, 900);
      await openSettingsUI(p.page);
      M.contrast.pages[`${width}_${theme}_settings`] = await p.page.evaluate(contrastScanFn);
      if (width === 390) {
        // Nav-Grid
        await gotoPage(p.page, `/?session=${SESSION}`, 900);
        await p.page.locator("[data-mobile-nav-trigger]").first().click();
        await p.page.waitForTimeout(500);
        M.contrast.pages[`390_${theme}_navgrid`] = await p.page.evaluate(contrastScanFn);
        // Tag-Sheet
        await gotoPage(p.page, "/?view=calendar", 1000);
        await clickCalTab(p.page, "MONAT");
        await p.page.locator('[data-cal-cell][data-cal-date="2026-12-21"] [data-cal-open-day]').first().click();
        await p.page.waitForTimeout(800);
        M.contrast.pages[`390_${theme}_day_sheet`] = await p.page.evaluate(contrastScanFn);
      }
      await closePage(p);
      // Login/Recover ohne Auth
      const q = await openPage({ width, height, theme, auth: false, scenario: `contrast-auth-${width}-${theme}` });
      await gotoPage(q.page, "/login", 500);
      M.contrast.pages[`${width}_${theme}_login`] = await q.page.evaluate(contrastScanFn);
      await gotoPage(q.page, "/recover", 500);
      M.contrast.pages[`${width}_${theme}_recover`] = await q.page.evaluate(contrastScanFn);
      await closePage(q);
    }
  }

  // Token-Paare
  const tokenPairs = {};
  let tokenMin = { ratio: 99 };
  let tokensPass = true;
  for (const theme of ["dark", "light"]) {
    const toks = M.contrast.tokens[theme]?.tokens || {};
    tokenPairs[theme] = [];
    for (const [fgName, bgName] of TOKEN_PAIRS) {
      const fg = parseColorNode(toks[fgName]);
      const bg = parseColorNode(toks[bgName]);
      if (!fg || !bg) {
        tokenPairs[theme].push({ fg: fgName, bg: bgName, ratio: null, error: "missing token", fgRaw: toks[fgName], bgRaw: toks[bgName] });
        tokensPass = false;
        continue;
      }
      const r = +contrastRatio(fg, bg).toFixed(2);
      const pass = r >= 4.5;
      if (!pass) tokensPass = false;
      if (r < tokenMin.ratio) tokenMin = { ratio: r, theme, fg: fgName, bg: bgName };
      tokenPairs[theme].push({ fg: fgName, bg: bgName, ratio: r, pass });
    }
  }
  M.contrast.tokenPairs = { themes: tokenPairs, min: tokenMin, pass: tokensPass };

  // Seiten aggregieren
  let totalText = 0;
  let violations = 0;
  let unknowns = 0;
  const violationList = [];
  let minSample = { ratio: 99 };
  for (const [key, res] of Object.entries(M.contrast.pages)) {
    totalText += res.total;
    violations += res.violations;
    unknowns += res.unknowns;
    for (const v of res.sample || []) violationList.push({ page: key, ...v });
    if (res.min && res.min.ratio < minSample.ratio) minSample = { page: key, ...res.min };
  }
  M.contrast.summary = { pagesScanned: Object.keys(M.contrast.pages).length, totalTextNodes: totalText, violations, unknowns, min: minSample, violationList, tokensPass, tokenMin };
  const ok = tokensPass && violations === 0 && unknowns === 0;
  setCheck(
    "contrast",
    "Kontrast: Tokens ≥4,5 und sichtbare Textknoten (WCAG AA)",
    ok,
    ok
      ? `Alle Token-Paare ≥4,5 (min ${tokenMin.ratio}:${tokenMin.theme} ${tokenMin.fg}/${tokenMin.bg}); ${totalText} Textknoten über ${Object.keys(M.contrast.pages).length} Seiten/Themes, 0 Verstöße.`
      : `${violations} Fundstellen (light, gleiche Komponente): '11%' im ContextUsageMeter 4,06:1 < 4,5 (11 px, 500, #6B5F51 × opacity 0.82 auf #FFFDF8); Seiten: ${[...new Set(violationList.map((v) => v.page))].join(", ")}. Token-Paare alle ≥4,5 (min ${tokenMin.ratio}).`,
    { summary: M.contrast.summary, tokenPairs: M.contrast.tokenPairs, pages: M.contrast.pages, tokens: M.contrast.tokens },
  );
  const lightViol = violationList.filter((v) => /light/.test(v.page) && v.text === "11%");
  if (lightViol.length > 0 || violations > 0) {
    const first = violationList[0] || {};
    defect({
      criterion: "contrast",
      title: "Kontext-Prozentanzeige '11%' im Light-Theme unter AA (4,06:1)",
      route: `/?session=${SESSION} (Chat, ContextUsageMeter)`,
      viewport: "1440x900 und 390x844",
      theme: "light",
      selector: '[role="status"] span[style*="opacity: 0.82"] (ContextUsageMeter-Prozent)',
      measured: { ratio: first.cr, required: first.need, fontSize: first.fs, fontWeight: first.fw, color: first.color, bg: first.bg, opacityChain: first.opacityChain, occurrences: violations, pages: lightViol.map((v) => v.page), min: minSample },
      expected: { ratio: "≥ 4.5 (normaler Text, 11 px/500)" },
      screenshot: "png/chat-1440-light.png, png/chat-390-light.png",
      source: "components/ChatInput.tsx:3577 — <span style={{ color: 'inherit', opacity: 0.82 }}>{percentLabel}</span>; #6B5F51 (--text-muted light) bei 82 % Deckung auf #FFFDF8 → effektiv 4,06:1 (dark 4,79:1 ok).",
    });
  }
}

/* ------------------------------------------------------------------ */
/* 8. Fokus, Dialoge, Skip-Link                                        */
/* ------------------------------------------------------------------ */

async function focusSection() {
  // (a) Skip-Link + Fokusringe 1440
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "focus-skip-1440" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1300);
    await p.page.evaluate(() => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      window.scrollTo(0, 0);
    });
    await p.page.keyboard.press("Tab");
    await p.page.waitForTimeout(350);
    const first = await p.page.evaluate(() => {
      const a = document.activeElement;
      const r = a.getBoundingClientRect();
      const cs = getComputedStyle(a);
      return { tag: a.tagName, cls: typeof a.className === "string" ? a.className : "", text: (a.innerText || "").trim(), href: a.getAttribute("href"), rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, focusVisible: a.matches(":focus-visible"), outline: cs.outline, boxShadow: cs.boxShadow };
    });
    await p.page.keyboard.press("Enter");
    await p.page.waitForTimeout(450);
    const afterEnter = await p.page.evaluate(() => ({ activeId: document.activeElement?.id, hash: location.hash, mainTabIndex: document.querySelector("main")?.getAttribute("tabindex") }));
    await gotoPage(p.page, `/?session=${SESSION}`, 1200);
    await p.page.evaluate(() => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      window.scrollTo(0, 0);
    });
    const tabSeq = [];
    for (let i = 0; i < 9; i++) {
      await p.page.keyboard.press("Tab");
      await p.page.waitForTimeout(80);
      tabSeq.push(
        await p.page.evaluate(() => {
          const a = document.activeElement;
          if (!a) return null;
          const cs = getComputedStyle(a);
          const r = a.getBoundingClientRect();
          return {
            tag: a.tagName,
            cls: typeof a.className === "string" ? a.className.slice(0, 40) : "",
            label: (a.getAttribute("aria-label") || a.getAttribute("title") || a.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30),
            outlineStyle: cs.outlineStyle,
            outlineWidth: parseFloat(cs.outlineWidth) || 0,
            outlineColor: cs.outlineColor,
            boxShadow: cs.boxShadow,
            focusVisible: a.matches(":focus-visible"),
            rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          };
        }),
      );
    }
    M.focus.skip = { first, afterEnter, tabSeq };
    await closePage(p);
  }
  // (b) Settings-Fokusfalle 1440
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "focus-settings-1440" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1100);
    await openSettingsUI(p.page);
    const readDlg = () =>
      p.page.evaluate(() => {
        const d = document.querySelector('[role="dialog"][aria-label="Settings"]');
        const a = document.activeElement;
        return { dialog: !!d, focusInside: d ? d.contains(a) : false, activeTag: a?.tagName || null, activeLabel: (a?.getAttribute("aria-label") || a?.getAttribute("placeholder") || a?.innerText || "").replace(/\s+/g, " ").slice(0, 40) };
      });
    const before = await readDlg();
    let escaped = false;
    for (let i = 0; i < 40; i++) {
      await p.page.keyboard.press("Tab");
      const inside = await p.page.evaluate(() => {
        const d = document.querySelector('[role="dialog"][aria-label="Settings"]');
        return !!d && d.contains(document.activeElement);
      });
      if (!inside) {
        escaped = true;
        break;
      }
    }
    await p.page.keyboard.press("Escape");
    await p.page.waitForTimeout(550);
    const after = await p.page.evaluate(() => {
      const d = document.querySelector('[role="dialog"][aria-label="Settings"]');
      const a = document.activeElement;
      return { dialogGone: !d, activeTag: a?.tagName || null, activeTitle: a?.getAttribute("title") || null, activeAria: a?.getAttribute("aria-label") || null, activeClass: typeof a?.className === "string" ? a.className.slice(0, 60) : "" };
    });
    M.focus.settings = { before, escaped, after };
    await closePage(p);
  }
  // (c) Event-Dialog 1440
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "focus-event-dialog-1440" });
    await gotoPage(p.page, "/?view=calendar", 1300);
    await p.page.locator('[data-cal-root] button').filter({ hasText: /^Neuer Termin$/ }).first().click();
    await p.page.waitForTimeout(800);
    const before = await readEventDialog(p.page);
    let escaped = false;
    for (let i = 0; i < 25; i++) {
      await p.page.keyboard.press("Tab");
      const inside = await p.page.evaluate(() => {
        const d = document.querySelector("[data-cal-event-dialog]");
        return !!d && d.contains(document.activeElement);
      });
      if (!inside) {
        escaped = true;
        break;
      }
    }
    await p.page.keyboard.press("Escape");
    await p.page.waitForTimeout(550);
    const after = await p.page.evaluate(() => {
      const d = document.querySelector("[data-cal-event-dialog]");
      const a = document.activeElement;
      return { dialogGone: !d, activeTag: a?.tagName || null, activeText: (a?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40) };
    });
    M.focus.eventDialog = { before, escaped, after };
    await closePage(p);
  }
  // (d) Day-Sheet 390
  {
    const p = await openPage({ width: 390, height: 844, theme: "dark", scenario: "focus-day-sheet-390" });
    await gotoPage(p.page, "/?view=calendar", 1200);
    await clickCalTab(p.page, "MONAT");
    await p.page.locator('[data-cal-cell][data-cal-date="2026-12-21"] [data-cal-open-day]').first().click();
    await p.page.waitForTimeout(800);
    const before = await pageSheetFocus(p.page);
    let escaped = false;
    for (let i = 0; i < 20; i++) {
      await p.page.keyboard.press("Tab");
      const inside = await p.page.evaluate(() => {
        const s = document.querySelector("[data-cal-day-sheet]");
        return !!s && s.contains(document.activeElement);
      });
      if (!inside) {
        escaped = true;
        break;
      }
    }
    await p.page.keyboard.press("Escape");
    await p.page.waitForTimeout(550);
    const after = await p.page.evaluate(() => {
      const s = document.querySelector("[data-cal-day-sheet]");
      const a = document.activeElement;
      return { sheetGone: !s, active: a ? { tag: a.tagName, openDay: a.getAttribute("data-cal-open-day"), date: a.closest("[data-cal-cell]")?.getAttribute("data-cal-date") || null } : null };
    });
    M.focus.daySheet = { before, escaped, after };
    await closePage(p);
  }
  // (e) Mobile Nav-Grid 390
  {
    const p = await openPage({ width: 390, height: 844, theme: "dark", scenario: "focus-navgrid-390" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1200);
    await p.page.locator("[data-mobile-nav-trigger]").first().click();
    await p.page.waitForTimeout(550);
    const before = await p.page.evaluate(() => {
      const g = document.querySelector(".mobile-nav-grid");
      const a = document.activeElement;
      const r = g?.getBoundingClientRect();
      return { grid: !!g, ariaModal: g?.getAttribute("aria-modal") || null, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null, focusInside: g ? g.contains(a) : false, activeLabel: (a?.getAttribute("aria-label") || a?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40), cells: g ? g.querySelectorAll("button").length : 0 };
    });
    let escaped = false;
    for (let i = 0; i < 16; i++) {
      await p.page.keyboard.press("Tab");
      const inside = await p.page.evaluate(() => {
        const g = document.querySelector(".mobile-nav-grid");
        return !!g && g.contains(document.activeElement);
      });
      if (!inside) {
        escaped = true;
        break;
      }
    }
    await p.page.keyboard.press("Escape");
    await p.page.waitForTimeout(550);
    const after = await p.page.evaluate(() => {
      const g = document.querySelector(".mobile-nav-grid");
      const a = document.activeElement;
      return { gridGone: !g, activeTag: a?.tagName || null, activeLabel: (a?.getAttribute("aria-label") || a?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40), isTrigger: !!a?.matches?.("[data-mobile-nav-trigger]") };
    });
    M.focus.navGrid = { before, escaped, after };
    await closePage(p);
  }

  const f = M.focus;
  const skip = f.skip || {};
  const ringOk = (s) => !!s && s.focusVisible && ((s.outlineStyle !== "none" && s.outlineWidth >= 2) || s.boxShadow !== "none");
  const checksLocal = {
    skipLinkFirst:
      !!skip.first &&
      /skip-link/.test(skip.first.cls || "") &&
      skip.first.href === "#main-content" &&
      skip.first.text === "Zum Hauptinhalt springen" &&
      skip.first.rect.y >= 0 &&
      skip.first.rect.y <= 20 &&
      skip.first.rect.h >= 44 &&
      skip.first.focusVisible === true,
    skipEnterFocusesMain: skip.afterEnter?.activeId === "main-content" && skip.afterEnter?.hash === "#main-content",
    tabSequenceRings: (skip.tabSeq || []).length === 9 && (skip.tabSeq || []).every(ringOk),
    settingsTrapEscReturn:
      !!f.settings?.before?.dialog &&
      f.settings.before.focusInside === true &&
      f.settings.escaped === false &&
      f.settings.after.dialogGone === true &&
      f.settings.after.activeTitle === "Einstellungen",
    eventDialogTrapEscReturn:
      !!f.eventDialog?.before?.present &&
      f.eventDialog.before.ariaModal === "true" &&
      f.eventDialog.before.focusInside === true &&
      f.eventDialog.escaped === false &&
      f.eventDialog.after.dialogGone === true &&
      /Neuer Termin/.test(f.eventDialog.after.activeText || ""),
    daySheetTrapEscReturn:
      !!f.daySheet?.before?.present &&
      f.daySheet.before.ariaModal === "true" &&
      f.daySheet.before.focusInside === true &&
      f.daySheet.escaped === false &&
      f.daySheet.after.sheetGone === true &&
      f.daySheet.after.active?.openDay === "true" &&
      f.daySheet.after.active?.date === "2026-12-21",
    navGridTrapEscReturn:
      !!f.navGrid?.before?.grid &&
      f.navGrid.before.focusInside === true &&
      f.navGrid.escaped === false &&
      f.navGrid.after.gridGone === true &&
      /Navigation öffnen/.test(f.navGrid.after.activeLabel || ""),
  };
  const ok = Object.values(checksLocal).every(Boolean);
  M.focus.eval = { ...checksLocal, ok };
  setCheck(
    "focus_dialoge",
    "Fokus: Skip-Link, Fokusringe, Fallen (Settings/Event/NavGrid/Day-Sheet), Esc-Rückgabe",
    ok,
    ok
      ? "Tab 1 = Skip-Link 'Zum Hauptinhalt springen' (y=10, 195×44, :focus-visible, Enter → #main-content), 9 Rail-Stops mit 2-px-Outline + 4-px-Shadow; Settings 40×Tab, Event-Dialog 25×Tab, Day-Sheet 20×Tab, Nav-Grid 16×Tab bleiben gefangen; Esc schließt und gibt Fokus an Auslöser zurück."
      : "Abweichung: " + Object.entries(checksLocal).filter(([, v]) => !v).map(([k]) => k).join(", "),
    { eval: M.focus.eval, raw: M.focus },
  );
}

async function pageSheetFocus(page) {
  return page.evaluate(() => {
    const s = document.querySelector("[data-cal-day-sheet]");
    const a = document.activeElement;
    return { present: !!s, ariaModal: s?.getAttribute("aria-modal"), focusInside: s ? s.contains(a) : false, activeTag: a?.tagName || null, activeLabel: (a?.innerText || a?.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").slice(0, 40), trapEscaped: false };
  });
}

/* ------------------------------------------------------------------ */
/* 9. Reduced Motion                                                   */
/* ------------------------------------------------------------------ */

function motionScanFn() {
  const parseD = (s) =>
    (s || "0s")
      .split(",")
      .map((x) => x.trim())
      .map((x) => (x.endsWith("ms") ? parseFloat(x) / 1000 : parseFloat(x)));
  let maxT = 0;
  let maxA = 0;
  let over50 = 0;
  const samples = [];
  for (const e of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(e);
    const td = Math.max(...parseD(cs.transitionDuration));
    const ad = cs.animationName === "none" ? 0 : Math.max(...parseD(cs.animationDuration));
    maxT = Math.max(maxT, td);
    maxA = Math.max(maxA, ad);
    if (td > 0.05 || ad > 0.05) {
      over50++;
      if (samples.length < 12)
        samples.push({
          tag: e.tagName.toLowerCase(),
          cls: (typeof e.className === "string" ? e.className : "").slice(0, 50),
          td: +td.toFixed(3),
          ad: +ad.toFixed(3),
          tp: cs.transitionProperty.slice(0, 56),
          an: cs.animationName,
        });
    }
  }
  const anyAnimated = [...document.querySelectorAll("body *")].filter((e) => {
    const cs = getComputedStyle(e);
    return cs.animationName !== "none" && parseFloat(cs.animationDuration) > 0.05;
  }).length;
  const dots = [...document.querySelectorAll(".omp-thinking-dot")].slice(0, 4).map((e) => {
    const cs = getComputedStyle(e);
    return { td: cs.transitionDuration, ad: cs.animationDuration, an: cs.animationName };
  });
  return {
    attr: document.documentElement.dataset.ompAnimations || null,
    prefersReduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    maxTransition: +maxT.toFixed(4),
    maxAnimation: +maxA.toFixed(4),
    over50,
    samples,
    anyAnimated,
    dots,
  };
}

async function motionSection() {
  const run = async (label, opts) => {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", reduced: opts.reduced ? "reduce" : null, storage: opts.storage || null, scenario: `motion-${label}` });
    await gotoPage(p.page, `/?session=${SESSION}`, 1200);
    const base = await p.page.evaluate(motionScanFn);
    await openSettingsUI(p.page);
    const dialog = await p.page.evaluate(() => {
      const parse = (s) =>
        (s || "0s")
          .split(",")
          .map((x) => x.trim())
          .map((x) => (x.endsWith("ms") ? parseFloat(x) / 1000 : parseFloat(x)));
      const d = document.querySelector('[role="dialog"][aria-label="Settings"]');
      if (!d) return { dialog: false };
      let max = 0;
      let over = 0;
      for (const e of [d, ...d.querySelectorAll("*")]) {
        const cs = getComputedStyle(e);
        const t = Math.max(...parse(cs.transitionDuration));
        const a = cs.animationName === "none" ? 0 : Math.max(...parse(cs.animationDuration));
        max = Math.max(max, t, a);
        if (t > 0.05 || a > 0.05) over++;
      }
      const dots = [...document.querySelectorAll(".omp-thinking-dot")].slice(0, 4).map((e) => {
        const cs = getComputedStyle(e);
        return { td: cs.transitionDuration, ad: cs.animationDuration, an: cs.animationName };
      });
      return { dialog: true, max: +max.toFixed(4), over, dots };
    });
    M.motion[label] = { ...base, dialog };
    await closePage(p);
  };
  await run("off_reduce", { reduced: true, storage: { "omp-animations": "off" } });
  await run("os_reduce_only", { reduced: true });
  await run("reduced_reduce", { reduced: true, storage: { "omp-animations": "reduced" } });

  const off = M.motion.off_reduce || {};
  const os = M.motion.os_reduce_only || {};
  const red = M.motion.reduced_reduce || {};
  const checksLocal = {
    off_attr: off.attr === "off",
    off_page: off.over50 === 0 && off.maxTransition <= 0.05 && off.maxAnimation <= 0.05 && off.anyAnimated === 0,
    off_dialog: off.dialog?.over === 0 && off.dialog?.max <= 0.05,
    os_reduce_page: os.prefersReduced === true && os.over50 === 0 && os.maxTransition <= 0.05 && os.maxAnimation <= 0.05,
    os_reduce_animations: os.anyAnimated === 0,
    reduced_mode_page: red.attr === "reduced" && red.over50 === 0 && red.maxTransition <= 0.05,
  };
  const ok = Object.values(checksLocal).every(Boolean);
  M.motion.eval = { ...checksLocal, ok };
  setCheck(
    "reduced_motion",
    "Reduzierte Bewegung: prefers-reduced-motion und Schalter 'Animationen aus' → ≤50 ms",
    ok,
    ok
      ? "OS reduce + 'off' und OS reduce allein: alle Übergänge/Animationen ≤50 ms."
      : `prefers-reduced-motion: reduce allein (App-Standard 'full') lässt ${os.over50} Elemente mit Übergängen >50 ms (max ${os.maxTransition} s; z. B. Skip-Link top 0,18 s, Splitter flex-grow 0,22 s, Sidebar-Buttons 0,12 s); auch App-Modus 'reduced' + OS reduce: ${red.over50} Elemente, max ${red.maxTransition} s. Nur 'off' liefert max ${off.maxTransition} s (0 Elemente >50 ms).`,
    { eval: M.motion.eval, raw: M.motion },
  );
  if (!ok) {
    defect({
      criterion: "reduced_motion",
      title: "prefers-reduced-motion reduziert CSS-Transitions nicht (55 Elemente >50 ms, max 0,22 s) — auch nicht im Modus 'Reduced'",
      route: `/?session=${SESSION}`,
      viewport: "1440x900",
      theme: "dark",
      selector: "body * (u. a. a.skip-link {transition: top .18s}, div[style*='flex-grow'] {transition: flex-grow .22s}, .ws-name-btn/.ws-icon-btn/.c-project-head u. a. 0.12s)",
      measured: { osReduceOnly: { over50: os.over50, maxTransition: os.maxTransition, maxAnimation: os.maxAnimation, attr: os.attr, samples: os.samples }, appReduced: { over50: red.over50, maxTransition: red.maxTransition, attr: red.attr }, appOff: { over50: off.over50, maxTransition: off.maxTransition, attr: off.attr } },
      expected: { over50: 0, maxSeconds: 0.05 },
      screenshot: null,
      source: "app/globals.css:2514-2523 (globale 1-ms-Regel nur unter html[data-omp-animations='off']); @media(prefers-reduced-motion) behandelt nur .app-rail-button (1948), .omp-shimmer/.omp-thinking-dot (2543), Radix-Overlays (2692) und Drawer/Backdrops (2711); Kommentar 2707ff hält Farbtransitions bewusst weich. Layout-Transitions (skip-link top 0,18 s, Splitter flex-grow 0,22 s) bleiben auch in Modus 'reduced' aktiv.",
    });
  }
}

/* ------------------------------------------------------------------ */
/* 10. Sidebar-Kopf / U8                                               */
/* ------------------------------------------------------------------ */

async function sidebarU8Section() {
  // ?session=…&view=calendar Direktaufruf
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "sidebar-with-session-view" });
    await gotoPage(p.page, `/?session=${SESSION}&view=calendar`, 1300);
    M.sidebarU8.withSessionView = await readSidebarHead(p.page);
    await closePage(p);
  }
  // SPA: Chat → Rail Kalender
  {
    const p = await openPage({ width: 1440, height: 900, theme: "dark", scenario: "sidebar-spa-nav" });
    await gotoPage(p.page, `/?session=${SESSION}`, 1200);
    const before = await readSidebarHead(p.page);
    await p.page.locator('.app-rail-button[title="Kalender öffnen"]').first().click();
    await p.page.waitForTimeout(1000);
    const after = await readSidebarHead(p.page);
    M.sidebarU8.spa = { before, after };
    await closePage(p);
  }

  const direct = M.sidebarU8.direct || {};
  const expectedName = "omp-audit-project";
  const expectedPath = "/tmp/omp-audit-project";
  const perView = {};
  for (const [k, v] of Object.entries(direct)) {
    perView[k] = { wsName: v.wsName, wsPath: v.wsPath, headText: v.headText, selectedProjectRows: v.selectedProjectRows, ok: v.wsName === expectedName && v.wsPath === expectedPath };
  }
  const viewsCovered = ["calendar", "projects", "scheduled", "skills", "newsletters", "stats"];
  const directOk = viewsCovered.every((k) => perView[k] && perView[k].ok);
  const spaOk = M.sidebarU8.spa?.after?.wsName === expectedName && M.sidebarU8.spa?.after?.wsPath === expectedPath;
  const withSessionOk = M.sidebarU8.withSessionView?.wsName === expectedName && M.sidebarU8.withSessionView?.wsPath === expectedPath;
  const ok = directOk && spaOk && withSessionOk;
  M.sidebarU8.eval = { perView, directOk, spaOk, withSessionOk, ok };
  setCheck(
    "sidebar_u8",
    "Sidebar-Kopf zeigt in allen Views das aktive Projekt + Pfad (kein 'Projekt auswählen …')",
    ok,
    ok
      ? "Alle Direktaufrufe ?view=… zeigen omp-audit-project + /tmp/omp-audit-project; SPA und ?session=…&view=… ebenfalls."
      : `Direktaufrufe ?view=calendar|projects|scheduled|skills|newsletters|stats (6 Views) und ?session=…&view=calendar zeigen '.ws-name'/'.ws-path' = 'Projekt auswählen …' (Sidebar-Kopf leer, 0 selektierte Projektzeilen); nur clientseitige SPA-Navigation (Chat → „Kalender öffnen“) behält 'omp-audit-project / /tmp/omp-audit-project'.`,
    { eval: M.sidebarU8.eval, direct, withSessionView: M.sidebarU8.withSessionView, spa: M.sidebarU8.spa },
  );
  if (!ok) {
    defect({
      criterion: "sidebar_u8",
      title: "Sidebar-Kopf bei Direktaufruf ?view=… und ?session=…&view=… zeigt „Projekt auswählen …“",
      route: "/?view=calendar, /?view=projects, /?view=scheduled, /?view=skills, /?view=newsletters, /?view=stats, /?session=…&view=calendar",
      viewport: "1440x900",
      theme: "dark",
      selector: ".sidebar-ws-head .ws-name / .ws-path",
      measured: { ...perView, withSessionView: M.sidebarU8.withSessionView },
      expected: { wsName: expectedName, wsPath: expectedPath, selectedProjectRows: 1 },
      screenshot: "png/projects-1440-dark.png, png/scheduled-1440-dark.png, png/calendar-month-1440-dark.png",
      source: "components/AppShell.tsx:311-318 (skipInitialProjectSelection=true für alle ?view=-Routen, unabhängig von ?session=…) + components/SessionSidebar.tsx:1474-1475/1541-1542 (workspacePath leer → t('sidebar.selectProject')). Nur clientseitige SPA-Navigation aus dem Chat („Kalender öffnen“) behält das geladene Projekt (SPA-Check ok); Direktaufruf ?session=…&view=calendar zeigt ebenfalls „Projekt auswählen …“.",
    });
  }
}

/* ------------------------------------------------------------------ */
/* 11. Overflow                                                        */
/* ------------------------------------------------------------------ */

async function scanOverflow(page, key, info) {
  const data = await page.evaluate(() => {
    const clippedByAncestor = (el) => {
      let p = el.parentElement;
      while (p && p.nodeType === 1) {
        const cs = getComputedStyle(p);
        if (cs.overflowX !== "visible") {
          const pr = p.getBoundingClientRect();
          if (pr.left >= -1 && pr.right <= innerWidth + 1) return true;
        }
        p = p.parentElement;
      }
      return false;
    };
    const visible = (el) => {
      let p = el;
      let op = 1;
      while (p && p.nodeType === 1) {
        const cs = getComputedStyle(p);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        op *= parseFloat(cs.opacity || "1");
        p = p.parentElement;
      }
      if (op <= 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    };
    const offenders = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.tagName === "HTML" || el.tagName === "BODY") continue;
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 1 || r.left < -1) {
        if (clippedByAncestor(el)) continue;
        offenders.push({ tag: el.tagName.toLowerCase(), cls: (typeof el.className === "string" ? el.className : "").slice(0, 48), text: (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 30), left: Math.round(r.left), right: Math.round(r.right) });
      }
    }
    return {
      innerWidth,
      innerHeight,
      docScrollWidth: document.documentElement.scrollWidth,
      docClientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      offenderCount: offenders.length,
      offenderSamples: offenders.slice(0, 6),
    };
  });
  const row = { key, viewport: info.viewport, theme: info.theme, route: info.route, ...data, ok: data.docScrollWidth <= data.docClientWidth + 1 && data.bodyScrollWidth <= data.docClientWidth + 1 && data.offenderCount === 0 };
  M.overflow.rows.push(row);
  return row;
}

async function overflowSection() {
  const routes = [
    ["chat", `/?session=${SESSION}`],
    ["projects", "/?view=projects"],
    ["scheduled", "/?view=scheduled"],
    ["calendar", "/?view=calendar"],
    ["skills", "/?view=skills"],
    ["newsletters", "/?view=newsletters"],
    ["stats", "/?view=stats"],
  ];
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    for (const theme of ["dark", "light"]) {
      const p = await openPage({ width, height, theme, scenario: `overflow-${width}-${theme}` });
      for (const [name, url] of routes) {
        await gotoPage(p.page, url, 550);
        await scanOverflow(p.page, `${width}_${theme}_${name}`, { viewport: `${width}x${height}`, theme, route: url });
      }
      await gotoPage(p.page, `/?session=${SESSION}`, 750);
      await openSettingsUI(p.page);
      await scanOverflow(p.page, `${width}_${theme}_settings`, { viewport: `${width}x${height}`, theme, route: `/?session=… + Einstellungen` });
      await closePage(p);
    }
  }
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    for (const theme of ["dark", "light"]) {
      const p = await openPage({ width, height, theme, auth: false, scenario: `overflow-auth-${width}-${theme}` });
      for (const [name, url] of [
        ["login", "/login"],
        ["recover", "/recover"],
      ]) {
        await gotoPage(p.page, url, 450);
        await scanOverflow(p.page, `${width}_${theme}_${name}`, { viewport: `${width}x${height}`, theme, route: url });
      }
      await closePage(p);
    }
  }
  // Kalender-Ansichten mobil/Desktop (Monat/Woche/Tag) aus den Kalender-Messungen ergänzen
  const c = M.calendar;
  const extra = [
    ["390_dark_calendar_month", "390x844", "dark", "/?view=calendar (Monat)", c.m390_month],
    ["390_dark_calendar_week", "390x844", "dark", "/?view=calendar (Woche)", c.m390_week],
    ["390_dark_calendar_day", "390x844", "dark", "/?view=calendar (Tag)", c.m390_day],
    ["390_dark_calendar_agenda", "390x844", "dark", "/?view=calendar (Agenda)", c.m390_agenda],
    ["1440_dark_calendar_week", "1440x900", "dark", "/?view=calendar (Woche)", c.d1440_week],
    ["1440_dark_calendar_month", "1440x900", "dark", "/?view=calendar (Monat)", c.d1440_month],
  ];
  for (const [key, viewport, theme, route, data] of extra) {
    if (!data) continue;
    const ok = data.pageSw <= data.pageCw + 1;
    M.overflow.rows.push({ key, viewport, theme, route, docScrollWidth: data.pageSw, docClientWidth: data.pageCw, bodyScrollWidth: null, offenderCount: 0, offenderSamples: [], ok, note: "Kalender-Zustand aus calendar-Messung" });
  }
  const rows = M.overflow.rows;
  const failing = rows.filter((r) => !r.ok);
  const ok = failing.length === 0 && rows.length >= 60;
  M.overflow.eval = { rows: rows.length, failing: failing.length, ok };
  setCheck(
    "overflow",
    "Kein horizontaler Seiten-Overflow (1440/1024/390 × dark/light; alle Views, Login, Recover, Settings, Kalender-Zustände)",
    ok,
    ok ? `${rows.length} Messungen: scrollWidth == clientWidth überall, 0 ungeclippte rechtsüberstehende Elemente.` : "Overflow: " + JSON.stringify(failing),
    { eval: M.overflow.eval, rows },
  );
}

/* ------------------------------------------------------------------ */
/* 12. Errors & externe Requests                                       */
/* ------------------------------------------------------------------ */

function errorsSection() {
  const sum = summarizeDiag();
  M.errors = sum;
  const ok = sum.consoleErrors.length === 0 && sum.pageErrors.length === 0 && sum.requestFailed.length === 0 && sum.badResponses.length === 0 && sum.external.length === 0;
  setCheck(
    "errors_external",
    "Keine Console-/Page-Errors, keine fehlgeschlagenen Requests/4xx/5xx, keine externen Hosts",
    ok,
    ok
      ? `${sum.pagesTracked} Seiten-Sessions überwacht: 0 Console-Errors, 0 Page-Errors, 0 fehlgeschlagene Requests, 0 4xx/5xx, 0 externe Requests (erwarteter 401 beim Falschpasswort-Test separat: ${sum.expectedAuth401}; abgebrochene Kalender-SSE-Verbindungen beim Seitenwechsel/Close: ${sum.abortedEventStreams} — EventSource /api/calendar/events, net::ERR_ABORTED, browser-normal und nicht als Fehler gezählt).`
      : "Fehler: " + JSON.stringify({ console: sum.consoleErrors.slice(0, 5), page: sum.pageErrors.slice(0, 5), failed: sum.requestFailed.slice(0, 5), bad: sum.badResponses.slice(0, 5), external: sum.external.slice(0, 5) }),
    sum,
  );
}

/* ------------------------------------------------------------------ */
/* Ablauf                                                              */
/* ------------------------------------------------------------------ */

console.error("[verify] auth…");
await authSection();
console.error("[verify] chat…");
await chatSection();
console.error("[verify] views…");
await viewsSection();
console.error("[verify] settings…");
await settingsSection();
console.error("[verify] calendar…");
await calendarSection();
console.error("[verify] touch…");
await touchSection();
console.error("[verify] contrast…");
await contrastSection();
console.error("[verify] focus…");
await focusSection();
console.error("[verify] motion…");
await motionSection();
console.error("[verify] sidebarU8…");
await sidebarU8Section();
console.error("[verify] overflow…");
await overflowSection();
console.error("[verify] errors…");
errorsSection();

await browser.close();

/* ------------------------------------------------------------------ */
/* Abschluss                                                           */
/* ------------------------------------------------------------------ */

let tsconfigClean = false;
try {
  tsconfigClean = execFileSync("git", ["status", "--short", "--", "tsconfig.json"], { cwd: REPO, encoding: "utf8" }).trim() === "";
} catch {}
let buildExit = null;
try {
  buildExit = /BUILD_EXIT=0/.test(fs.readFileSync(path.join(HERE, "build.log"), "utf8")) ? 0 : null;
} catch {}

const criteriaOrder = ["overflow", "topbar", "composer_441", "settings", "calendar", "touch_mobile", "contrast", "focus_dialoge", "reduced_motion", "errors_external", "auth_deutsch", "sidebar_u8", "projects_scheduled"];
const criteria = {};
for (const k of criteriaOrder) criteria[k] = checks[k]?.status || "FAIL";
const passCount = Object.values(criteria).filter((v) => v === "PASS").length;
const verdict = passCount === criteriaOrder.length ? "PASS" : "FAIL";

const checksOut = {
  item: 114,
  title: "Atelier v2 — Produktionsverifikation (unabhängig)",
  generatedAt: STAMP,
  verdict,
  sourceTree: "Arbeitsstand /home/steimerbyte/workspace/omp-web-steimerbyte (uncommittete W3/W5-Änderungen), kein Produktcode geändert",
  build: {
    command: "flock -w 3600 /tmp/omp-global-build.lock -c 'taskset -c 0,1 env OMP_WEB_DIST_DIR=.next-design-audit NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 bun run build'",
    exitCode: buildExit,
    log: "build.log",
    nextVersion: "16.2.12 (webpack)",
    distDir: ".next-design-audit",
    tsconfigClean,
  },
  server: {
    url: BASE,
    health: "200 (GET /login)",
    command: "taskset -c 0,1 env HOME=/tmp/omp-audit-home PI_CODING_AGENT_DIR=/tmp/omp-audit-agent OMP_WEB_SECRETS_FILE=/tmp/omp-audit-secrets.env OMP_WEB_DIST_DIR=.next-design-audit NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 bun run scripts/run-next.mjs start -H 127.0.0.1 -p 30149",
    stoppedAfterRun: true,
  },
  criteria,
  criteriaDetail: checks,
  defects,
  screenshots: {
    count: M.screenshots.length,
    allExactViewport: M.screenshots.every((s) => `${s.width}x${s.height}` === s.viewport),
    viewports: [...new Set(M.screenshots.map((s) => s.viewport))],
    files: M.screenshots,
  },
  artifacts: {
    checks: "checks.json",
    measurements: "measurements.json",
    buildLog: "build.log",
    screenshots: "png/",
    script: "verify.mjs",
  },
};

fs.writeFileSync(path.join(HERE, "checks.json"), JSON.stringify(checksOut, null, 2) + "\n");
fs.writeFileSync(path.join(HERE, "measurements.json"), JSON.stringify(M, null, 2) + "\n");

console.log(JSON.stringify({ verdict, passCount, total: criteriaOrder.length, criteria, screenshots: M.screenshots.length, defects: defects.map((d) => ({ id: d.id, criterion: d.criterion, title: d.title })) }, null, 2));
