import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { mock } from "bun:test";
import { parseHTML } from "linkedom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

/**
 * Noctalia Shell: mobile Zwei-Zeilen-Topbar (89 px), kompaktes
 * 1024er-Band, Skip-Link als erster Tab-Stop und das mobile Nav-Grid mit
 * Overlay-Semantik (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rueckgabe).
 */

let currentSearch = "?session=s1";
mock.module("next/navigation", () => ({
  useRouter: () => ({ replace() {}, push() {}, back() {}, prefetch() {} }),
  useSearchParams: () => new URLSearchParams(currentSearch),
  usePathname: () => "/",
  useParams: () => ({}),
}));

const SESSION = {
  id: "s1",
  path: "/tmp/s1.jsonl",
  cwd: "/home/alice/workspace/demo",
  projectRoot: "/home/alice/workspace/demo",
  created: "2026-01-01T00:00:00Z",
  modified: "2026-10-01T00:00:00Z",
  messageCount: 1,
  firstMessage: "hi",
  parentSession: null,
  name: null,
  transient: false,
};

const sessionDetail = () => ({
  leafId: "l1",
  filePath: "/tmp/s1.jsonl",
  totalActiveMs: 7_200_000,
  running: false,
  contextUsage: { percent: 10, contextWindow: 200_000, tokens: 20_000 },
  context: {
    messages: [{ role: "user", content: "hi", timestamp: 1 }],
    entryIds: [],
    model: "test/model",
    thinkingLevel: "off",
    configuredThinkingLevel: "off",
    tools: [],
  },
});

const SYSTEM_STATS = {
  cpuPercent: 42,
  cpuCores: 8,
  cpuCoresSource: "cgroup",
  loadAvg: { "1m": 0.5, "5m": 0.4, "15m": 0.3 },
  memory: { totalBytes: 2 ** 34, usedBytes: 2 ** 33, usedPercent: 50, totalSource: "cgroup" },
  gpu: {
    present: true,
    vendor: "nvidia",
    utilizationPercent: 73,
    memoryUsedBytes: 2 ** 31,
    memoryTotalBytes: 2 ** 32,
    source: "nvidia-smi",
  },
  process: { pid: 1234, rssBytes: 512 * 1024 * 1024, heapBytes: 1024, uptimeSec: 10 },
  sampledAt: 1_700_000_000_000,
};

const dom = parseHTML("<!doctype html><html><head></head><body></body></html>");
const win = dom.window;
const restorePrototypes = captureLinkedomPrototypes(win);

const fakeNavigator = {
  userAgent: "test",
  languages: ["en-US"],
  language: "en-US",
  platform: "linux",
  clipboard: { writeText: () => Promise.resolve() },
};

win.getComputedStyle = () => new Proxy({}, {
  get: (_target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : "0px"),
});

let activeElement = win.document.body;
const resolveActive = () => (
  activeElement && activeElement.isConnected === false ? win.document.body : activeElement
);
Object.defineProperty(win.document, "activeElement", { get: resolveActive, configurable: true });
function focusCompatibleElement(element) {
  const tag = element.tagName;
  const nativelyFocusable = tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA" || tag === "A" || tag === "SELECT";
  if (!nativelyFocusable && !element.hasAttribute("tabindex")) return;
  activeElement = element;
}
win.HTMLElement.prototype.focus = function focus() {
  focusCompatibleElement(this);
};

function evaluateMedia(query, width, height) {
  const clauses = String(query).split(/\s+and\s+/);
  return clauses.every((rawClause) => {
    const clause = rawClause.trim();
    const minWidth = /^\(min-width:\s*([\d.]+)px\)$/.exec(clause);
    if (minWidth) return width >= Number(minWidth[1]);
    const maxWidth = /^\(max-width:\s*([\d.]+)px\)$/.exec(clause);
    if (maxWidth) return width <= Number(maxWidth[1]);
    const minHeight = /^\(min-height:\s*([\d.]+)px\)$/.exec(clause);
    if (minHeight) return height >= Number(minHeight[1]);
    const maxHeight = /^\(max-height:\s*([\d.]+)px\)$/.exec(clause);
    if (maxHeight) return height <= Number(maxHeight[1]);
    if (clause === "(orientation: portrait)") return height >= width;
    if (clause === "(orientation: landscape)") return width > height;
    return false;
  });
}

function createMatchMedia(initialWidth, initialHeight) {
  let width = initialWidth;
  let height = initialHeight;
  const entries = new Map();

  function list(query) {
    if (!entries.has(query)) {
      const listeners = new Set();
      entries.set(query, {
        media: query,
        listeners,
        get matches() {
          return evaluateMedia(query, width, height);
        },
        addEventListener(type, callback) {
          if (type === "change") listeners.add(callback);
        },
        removeEventListener(type, callback) {
          if (type === "change") listeners.delete(callback);
        },
        addListener(callback) { listeners.add(callback); },
        removeListener(callback) { listeners.delete(callback); },
        onchange: null,
      });
    }
    return entries.get(query);
  }

  return {
    matchMedia: (query) => list(String(query)),
    setViewport(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
    },
  };
}

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

let media = createMatchMedia(1440, 900);
let storage = createStorage();

const ORIGINALS = {
  window: globalThis.window,
  document: globalThis.document,
  navigator: globalThis.navigator,
  localStorage: globalThis.localStorage,
  fetch: globalThis.fetch,
  Notification: globalThis.Notification,
  EventSource: globalThis.EventSource,
  IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  location: globalThis.location,
  history: globalThis.history,
  KeyboardEvent: globalThis.KeyboardEvent,
  Event: globalThis.Event,
  HTMLElement: globalThis.HTMLElement,
  Element: globalThis.Element,
  Node: globalThis.Node,
};

class FakeEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.onmessage = null;
    this.onerror = null;
    FakeEventSource.instances.push(this);
  }
  addEventListener() {}
  removeEventListener() {}
  close() { this.readyState = 2; }
}

class FakeNotification {
  static permission = "granted";
  static instances = [];
  static requestPermission() { return Promise.resolve("granted"); }
  constructor() { FakeNotification.instances.push(this); }
  close() {}
}

const windowProxy = new Proxy(win, {
  get(target, property) {
    if (property === "navigator") return fakeNavigator;
    if (property === "matchMedia") return (query) => media.matchMedia(query);
    if (property === "localStorage") return storage;
    if (property === "location") return globalThis.location;
    if (property === "history") return globalThis.history;
    const value = Reflect.get(target, property);
    return typeof value === "function" ? value.bind(target) : value;
  },
  has(target, property) {
    return property === "navigator"
      || property === "matchMedia"
      || property === "localStorage"
      || property === "location"
      || property === "history"
      || Reflect.has(target, property);
  },
});

globalThis.window = windowProxy;
globalThis.document = win.document;
globalThis.navigator = fakeNavigator;
globalThis.matchMedia = (query) => media.matchMedia(query);
globalThis.HTMLElement = win.HTMLElement;
globalThis.Element = win.Element;
globalThis.Node = win.Node;
globalThis.Event = win.Event;
globalThis.KeyboardEvent = class KeyboardEvent extends win.Event {
  constructor(type, init = {}) {
    super(type, init);
    Object.assign(this, {
      key: init.key,
      code: init.code,
      ctrlKey: init.ctrlKey ?? false,
      altKey: init.altKey ?? false,
      shiftKey: init.shiftKey ?? false,
      metaKey: init.metaKey ?? false,
    });
  }
};
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.Notification = FakeNotification;
windowProxy.Notification = FakeNotification;
globalThis.EventSource = FakeEventSource;
windowProxy.EventSource = FakeEventSource;
globalThis.DOMRect ??= class DOMRect {
  constructor(x = 0, y = 0, width = 0, height = 0) {
    Object.assign(this, { x, y, width, height, top: y, left: x, right: x + width, bottom: y + height });
  }
  toJSON() { return { ...this }; }
};
win.Element.prototype.getBoundingClientRect = function rect() {
  return new globalThis.DOMRect(0, 0, 1200, 800);
};
for (const property of ["offsetWidth", "clientWidth"]) {
  Object.defineProperty(win.HTMLElement.prototype, property, { configurable: true, get: () => 1200 });
}
for (const property of ["offsetHeight", "clientHeight"]) {
  Object.defineProperty(win.HTMLElement.prototype, property, { configurable: true, get: () => 800 });
}
win.Element.prototype.scrollIntoView = function scrollIntoView() {};
win.document.hasFocus = () => false;

const json = (body) => new Response(JSON.stringify(body), {
  status: 200,
  headers: { "content-type": "application/json" },
});

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : String(input?.url ?? input);
  if (url.startsWith("/api/system-stats")) return json(SYSTEM_STATS);
  if (/^\/api\/sessions\/[^/?]+/.test(url)) return json(sessionDetail());
  if (url.startsWith("/api/sessions")) return json({ sessions: [SESSION] });
  if (url.startsWith("/api/projects/sizes")) return json({ sizes: [], pending: false });
  if (url.startsWith("/api/projects")) return json({ projects: [], priorities: [], home: "/home/alice" });
  if (url.startsWith("/api/home")) return json({ home: "/home/alice" });
  if (url.startsWith("/api/whoami")) return json({ user: { isAdmin: true } });
  if (url.startsWith("/api/project-trust")) return json({ requiresTrust: false, trusted: true });
  if (url.startsWith("/api/terminal")) {
    if ((init?.method ?? "GET") === "POST") {
      return json({ terminal: { id: "t-phone", cwd: "/home/alice", pid: 77, status: "running", shell: "bash", createdAt: 1, sandboxed: false } });
    }
    return json({ terminals: [] });
  }
  if (url.startsWith("/api/agent/")) {
    if (url.includes("/events")) {
      return new Response(new ReadableStream({ start() {} }), { headers: { "content-type": "text/event-stream" } });
    }
    return json({ running: false, state: { context: { model: "test/model" }, messages: [], isStreaming: false, isCompacting: false, tools: [] } });
  }
  return new Response("{}", { status: 404, headers: { "content-type": "application/json" } });
};

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { AppShell } = await jiti.import("./AppShell.tsx");

test.after(() => {
  restorePrototypes();
  for (const [key, value] of Object.entries(ORIGINALS)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

const settle = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

async function mountShell({ width = 1440, height = 900, search = "?session=s1" } = {}) {
  media = createMatchMedia(width, height);
  storage = createStorage();
  currentSearch = search;
  activeElement = win.document.body;
  globalThis.localStorage = storage;
  globalThis.location = new URL(`http://localhost:30141/${search}`);
  globalThis.history = {
    state: null,
    replaceState(_state, _unused, url) {
      globalThis.location = new URL(String(url), "http://localhost:30141/");
    },
    pushState() {},
  };
  win.document.body.innerHTML = "";
  const container = win.document.createElement("div");
  container.id = "root";
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(I18nProvider, null, React.createElement(AppShell)));
  });
  await settle(120);
  return {
    root,
    container,
    async unmount() {
      await act(async () => { root.unmount(); });
      container.remove();
    },
  };
}

function dispatchKey(target, init) {
  const event = new globalThis.KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function stylePx(element, property) {
  return Number.parseFloat(element.style[property] ?? "");
}

test("mobil 390: 89-px-Topbar, zwei Zeilen, sechs Controls in Original-Reihenfolge, kompakte Telemetrie", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  const view = await mountShell({ width: 390, height: 844 });
  try {
    const bar = view.container.querySelector('[data-testid="topbar-scroll"]');
    assert.ok(bar, "die mobile Topbar fehlt");
    assert.equal(
      bar.style.height,
      "calc(var(--mobile-topbar-height) + env(safe-area-inset-top))",
      "mobile Topbar nutzt die zentrale 89-px-Variable",
    );
    assert.equal(bar.style.flexWrap, "wrap", "zwei Zeilen auf dem Telefon");
    assert.equal(bar.style.alignItems, "flex-start");
    assert.equal(bar.style.overflowX, "hidden", "kein horizontales Scrollen auf dem Telefon");
    assert.equal(bar.style.borderBottom, "");
    assert.match(bar.style.boxShadow, /inset 0 -1px 0/);

    const topbar = view.container.querySelector('[data-app-topbar="true"]');
    assert.ok(topbar);
    const controls = [...view.container.querySelectorAll("[data-topbar-control]")]
      .filter((node) => node.getAttribute("data-topbar-control") !== "stats");
    assert.deepEqual(
      controls.map((node) => node.getAttribute("data-topbar-control")),
      ["sidebar", "nav", "theme", "language", "session", "panel"],
      "der Sidebar-Toggle steht als erstes Control oben links, danach Nav-Grid und Werkzeuge",
    );
    assert.equal(bar.firstElementChild, controls[0], "der Sidebar-Button ist das erste Element der Topbar");
    for (const control of controls) {
      const name = control.getAttribute("data-topbar-control");
      assert.equal(control.style.width, "44px", `${name} ist mobil 44 px breit`);
      assert.equal(control.style.height, "44px", `${name} ist mobil 44 px hoch`);
    }

    // Zeile 1: 5 Controls + 44-px-Freiraum fuer den festen Panel-Knopf = 264 px,
    // der Titel bekommt den Rest (126 px bei 390, 96 px bei 360) ohne Ueberlauf.
    const clearance = view.container.querySelector('[data-testid="topbar-clearance"]');
    assert.ok(clearance);
    assert.equal(clearance.style.width, "44px");
    const rowOneFixed = controls
      .filter((node) => node.getAttribute("data-topbar-control") !== "panel")
      .reduce((sum, node) => sum + stylePx(node, "width"), 0) + stylePx(clearance, "width");
    assert.equal(rowOneFixed, 264);
    assert.ok(390 - rowOneFixed > 0, "Titel und Controls passen ohne horizontalen Scroll in 390 px");
    const title = view.container.querySelector('[data-topbar-title="true"]');
    assert.ok(title, "der Topbar-Titel fehlt");
    assert.equal(title.style.minWidth, "40px");
    assert.equal(title.style.flexShrink, "1", "der Titel schrumpft im schmalen Raum");

    const breakRow = view.container.querySelector('[data-testid="topbar-row-break"]');
    assert.ok(breakRow, "die Zeilen-Trennlinie fehlt");
    assert.equal(breakRow.style.order, "9");
    assert.match(breakRow.style.flex, /100%/);
    assert.equal(breakRow.style.height, "1px");
    assert.equal(breakRow.style.background, "var(--border)");

    const badgeSlot = view.container.querySelector('[data-testid="topbar-system-badge"]');
    assert.ok(badgeSlot);
    assert.equal(badgeSlot.style.order, "10");
    assert.equal(badgeSlot.style.height, "44px");
    const badge = badgeSlot.querySelector("button");
    assert.ok(badge, "der System-Badge fehlt");
    assert.match(badge.textContent, /CPU42%/, "CPU kompakt");
    assert.match(badge.textContent, /RAM50%/, "RAM kompakt");
    assert.doesNotMatch(badge.textContent, /GPU|8c|GB/, "ohne Zusatzwerte auf dem Telefon");

    const stats = view.container.querySelector('[data-topbar-control="stats"]');
    assert.ok(stats, "der Session-Statistik-Knopf fehlt");
    assert.equal(stats.style.order, "11");
    assert.equal(stats.style.height, "44px");
    assert.equal(stats.style.minWidth, "44px");
    assert.match(stats.textContent, /10% · 20k\/200k/);
    assert.equal(stats.querySelectorAll("svg").length, 0, "ohne Icons/Pfeile auf dem Telefon");
    assert.ok(
      44 + stylePx(breakRow, "height") + 44 === 89,
      "44 + 1 + 44 = 89 px = --mobile-topbar-height",
    );
  } finally {
    await view.unmount();
  }
});

test("1024: kompakte Topbar (48 px, Titel 140 px, Buttons 34 px, Telemetrie gekuerzt, Statistik zweizeilig)", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  const view = await mountShell({ width: 1024, height: 768 });
  try {
    const bar = view.container.querySelector('[data-testid="topbar-scroll"]');
    assert.ok(bar);
    assert.equal(bar.style.height, "calc(48px + env(safe-area-inset-top))");
    assert.equal(bar.style.flexWrap, "nowrap");
    assert.equal(bar.parentElement.getAttribute("data-topbar-compact"), "true");

    const title = view.container.querySelector('[data-topbar-title="true"]');
    assert.ok(title, "der Topbar-Titel fehlt");
    assert.equal(title.style.maxWidth, "140px", "Titel bei 1024 auf 140 px begrenzt");

    const theme = view.container.querySelector('[data-topbar-control="theme"]');
    const language = view.container.querySelector('[data-topbar-control="language"]');
    const session = view.container.querySelector('[data-topbar-control="session"]');
    const panel = view.container.querySelector('[data-topbar-control="panel"]');
    const clearance = view.container.querySelector('[data-testid="topbar-clearance"]');
    for (const [name, element] of [["theme", theme], ["language", language], ["session", session], ["panel", panel]]) {
      assert.ok(element, `${name} fehlt`);
      assert.equal(element.style.width, "34px", `${name} ist bei 1024 34 px breit`);
      assert.equal(element.style.height, "34px", `${name} ist bei 1024 34 px hoch`);
    }
    assert.equal(clearance.style.width, "34px");

    const badgeSlot = view.container.querySelector('[data-testid="topbar-system-badge"]');
    assert.equal(badgeSlot.style.order, "0");
    assert.equal(badgeSlot.style.height, "100%");
    const badge = badgeSlot.querySelector("button");
    assert.ok(badge);
    assert.match(badge.textContent, /CPU42%/, "CPU-Prozent bleibt");
    assert.match(badge.textContent, /RAM50%/, "RAM-Prozent bleibt");
    assert.match(badge.textContent, /GPU73%/, "GPU-Prozent bleibt");
    assert.doesNotMatch(badge.textContent, /8c/, "Kerne (.tel-extra) sind im kompakten Band aus");
    assert.doesNotMatch(badge.textContent, /GB/, "RAM-Summe (.tel-extra) ist aus");
    assert.doesNotMatch(badge.textContent, /nvidia/, "GPU-Hersteller (.tel-extra) ist aus");

    const stats = view.container.querySelector('[data-topbar-control="stats"]');
    assert.ok(stats, "der Session-Statistik-Knopf fehlt");
    assert.equal(stats.style.flexDirection, "column", "Statistik zweizeilig gestapelt");
    assert.equal(stats.style.alignItems, "flex-end");
    assert.equal(stats.style.height, "100%");
    const lines = [...stats.querySelectorAll('[data-topbar-stats-line]')];
    assert.deepEqual(lines.map((line) => line.getAttribute("data-topbar-stats-line")), ["tokens", "context"]);
    assert.match(stats.textContent, /10% · 20k\/200k/);
  } finally {
    await view.unmount();
  }
});

test("1440: Desktop-Topbar bleibt unveraendert (48 px, 36 px Buttons, Titel 380 px, Telemetrie voll)", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  const view = await mountShell({ width: 1440, height: 900 });
  try {
    const bar = view.container.querySelector('[data-testid="topbar-scroll"]');
    assert.equal(bar.style.height, "calc(48px + env(safe-area-inset-top))");
    assert.equal(bar.style.flexWrap, "nowrap");
    assert.equal(bar.parentElement.hasAttribute("data-topbar-compact"), false);
    assert.equal(bar.style.overflowX, "auto");

    const title = view.container.querySelector('[data-topbar-title="true"]');
    assert.ok(title);
    assert.equal(title.style.maxWidth, "380px");
    for (const name of ["theme", "language", "session", "panel"]) {
      const element = view.container.querySelector(`[data-topbar-control="${name}"]`);
      assert.ok(element, `${name} fehlt`);
      assert.equal(element.style.width, "36px", `${name} bleibt 36 px`);
      assert.equal(element.style.height, "36px", `${name} bleibt 36 px`);
    }
    assert.equal(view.container.querySelector('[data-testid="topbar-clearance"]').style.width, "36px");

    const badge = view.container.querySelector('[data-testid="topbar-system-badge"] button');
    assert.match(badge.textContent, /CPU42%8c/);
    assert.match(badge.textContent, /RAM50%16\.0 GB/);
    assert.match(badge.textContent, /GPU73%nvidia/);

    const stats = view.container.querySelector('[data-topbar-control="stats"]');
    assert.equal(stats.style.flexDirection, "row", "Statistik bleibt einzeilig");
    assert.equal(stats.querySelectorAll('[data-topbar-stats-line]').length, 2);
  } finally {
    await view.unmount();
  }
});

test("mobil 390 und 360: Sidebar-Toggle oben links, 44x44, oeffnet und schliesst die Sidebar", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  for (const width of [390, 360]) {
    const view = await mountShell({ width, height: width === 390 ? 844 : 800 });
    try {
      const bar = view.container.querySelector('[data-testid="topbar-scroll"]');
      const trigger = bar.firstElementChild;
      assert.equal(trigger.getAttribute("data-topbar-control"), "sidebar", `${width}: Sidebar-Toggle ist das erste Control`);
      assert.equal(trigger.getAttribute("data-mobile-sidebar-trigger"), "true");
      assert.equal(trigger.getAttribute("aria-controls"), "session-sidebar");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(trigger.getAttribute("aria-label"), "Show sidebar");
      assert.equal(trigger.style.width, "44px", `${width}: 44 px breit`);
      assert.equal(trigger.style.height, "44px", `${width}: 44 px hoch`);
      const nav = bar.children[1];
      assert.equal(nav.getAttribute("data-topbar-control"), "nav", `${width}: Nav-Grid folgt direkt daneben`);

      await act(async () => { trigger.click(); });
      await settle(60);
      assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"), `${width}: Sidebar oeffnet`);
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      assert.equal(trigger.getAttribute("aria-label"), "Hide sidebar");

      // Der Topbar-Schalter schliesst den Drawer auch wieder (Tippen/Wischen
      // auf denselben Knopf, nicht nur der X-Knopf im Drawer).
      await act(async () => { trigger.click(); });
      await settle(60);
      assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), `${width}: Sidebar schliesst wieder`);
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(trigger.getAttribute("aria-label"), "Show sidebar");
    } finally {
      await view.unmount();
    }
  }
});

test("mobil: Sidebar-Toggle funktioniert auch in Projekte-, Kalender-, Aufgaben- und Newsletter-Ansicht", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  for (const view_ of ["projects", "calendar", "scheduled", "newsletters"]) {
    const view = await mountShell({ width: 390, height: 844, search: `?view=${view_}` });
    try {
      const trigger = view.container.querySelector('[data-testid="topbar-scroll"]').firstElementChild;
      assert.equal(trigger.getAttribute("data-topbar-control"), "sidebar", `${view_}: Sidebar-Toggle fehlt oben links`);
      assert.equal(trigger.style.width, "44px");
      assert.equal(trigger.style.height, "44px");
      await act(async () => { trigger.click(); });
      await settle(60);
      assert.equal(trigger.getAttribute("aria-expanded"), "true", `${view_}: Sidebar oeffnet`);
      await act(async () => { trigger.click(); });
      await settle(60);
      assert.equal(trigger.getAttribute("aria-expanded"), "false", `${view_}: Sidebar schliesst`);
    } finally {
      await view.unmount();
    }
  }
});

test("Skip-Link ist der erste Tab-Stop und zeigt auf den einmaligen Hauptinhalt", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  const view = await mountShell({ width: 1440, height: 900 });
  try {
    const skipLink = view.container.querySelector("a.skip-link");
    assert.ok(skipLink, "der Skip-Link fehlt");
    assert.equal(skipLink.getAttribute("href"), "#main-content");
    assert.equal(skipLink.textContent, "Skip to main content");
    const focusables = [...view.container.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")];
    assert.equal(focusables[0], skipLink, "der Skip-Link ist der erste Tab-Stop");
    assert.equal(view.container.firstElementChild, skipLink, "der Skip-Link steht vor der Shell");

    const mainNodes = view.container.querySelectorAll("#main-content");
    assert.equal(mainNodes.length, 1, "die Hauptinhalt-ID ist eindeutig");
    const main = mainNodes[0];
    assert.equal(main.getAttribute("tabindex"), "-1");
    assert.equal(main.classList.contains("chat-content-layout"), true);
  } finally {
    await view.unmount();
  }
});

test("Nav-Grid E6: inert/aria-hidden der Shell, Schliessen-Knopf, Fokusfalle, Esc und Fokus-Rueckgabe", async () => {
  FakeEventSource.instances = [];
  FakeNotification.instances = [];
  const view = await mountShell({ width: 390, height: 844 });
  try {
    const trigger = view.container.querySelector('[data-topbar-control="nav"]');
    assert.ok(trigger, "der Grid-Trigger fehlt");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    await act(async () => { trigger.click(); });
    await settle(40);

    const grid = view.container.querySelector("nav.mobile-nav-grid");
    assert.ok(grid, "das Nav-Grid fehlt");
    assert.equal(grid.children.length, 10, "9 Kacheln plus Schliessen-Knopf als 10. Element");
    const gridCells = [...grid.querySelectorAll(".mobile-nav-cell")];
    assert.deepEqual(
      gridCells.map((node) => node.querySelector(".mobile-nav-cell-label")?.textContent),
      ["Chat", "Projects", "Calendar", "Scheduled", "Skills", "Newsletters", "Stats", "Settings", "New"],
      "die 9 Kacheln behalten ihre Reihenfolge",
    );
    const closeButton = grid.lastElementChild;
    assert.equal(closeButton.getAttribute("data-mobile-nav-close"), "true");
    assert.equal(closeButton.getAttribute("aria-label"), "Close navigation");
    assert.equal(closeButton.style.width, "44px");
    assert.equal(closeButton.style.height, "44px");
    assert.equal(closeButton.style.position, "absolute");
    assert.equal(win.document.activeElement, closeButton, "Fokus startet auf dem Schliessen-Knopf");

    // Die react-resizable-panels-Panels leiten `inert`/`aria-hidden` an ihren
    // aeusseren Panel-Wrapper weiter; `.sidebar-container`/`.right-panel-container`
    // sind die inneren Flaechen.
    const sidebarPanel = view.container.querySelector(".sidebar-container").parentElement;
    const filePanel = view.container.querySelector(".right-panel-container").parentElement;
    const regions = [
      ["Topbar", view.container.querySelector('[data-app-topbar="true"]')],
      ["Hauptinhalt", view.container.querySelector("#main-content")],
      ["Sidebar", sidebarPanel],
      ["Dateipanel", filePanel],
      ["Panel-Knopf", view.container.querySelector('[data-topbar-control="panel"]')],
    ];
    for (const [label, element] of regions) {
      assert.ok(element, `${label} fehlt`);
      assert.equal(element.hasAttribute("inert"), true, `${label} ist nicht inert`);
      assert.equal(element.getAttribute("aria-hidden"), "true", `${label} ist nicht aria-hidden`);
    }
    assert.equal(grid.hasAttribute("inert"), false, "das Grid selbst bleibt bedienbar");
    assert.equal(grid.getAttribute("aria-hidden"), null);

    // Tab/Shift+Tab bleiben im Grid gefangen.
    let event = dispatchKey(closeButton, { key: "Tab" });
    assert.equal(event.defaultPrevented, true);
    assert.equal(win.document.activeElement, gridCells[0], "Tab am letzten Ziel springt auf die erste Kachel");
    gridCells[0].focus();
    event = dispatchKey(gridCells[0], { key: "Tab", shiftKey: true });
    assert.equal(event.defaultPrevented, true);
    assert.equal(win.document.activeElement, closeButton, "Shift+Tab am ersten Ziel springt auf den Schliessen-Knopf");

    // Escape schliesst, entfernt inert/aria-hidden und gibt den Fokus zurueck.
    closeButton.focus();
    await act(async () => { event = dispatchKey(closeButton, { key: "Escape" }); });
    assert.equal(event.defaultPrevented, true);
    await settle(40);
    assert.equal(view.container.querySelector("nav.mobile-nav-grid"), null, "Esc schliesst das Grid");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.equal(win.document.activeElement, trigger, "Fokus kehrt an den Grid-Trigger zurueck");
    for (const [label, element] of regions) {
      assert.equal(element.hasAttribute("inert"), false, `${label} bleibt nicht inert`);
      assert.equal(element.hasAttribute("aria-hidden"), false, `${label} bleibt nicht aria-hidden`);
    }

    // Schliessen-Knopf klicken gibt den Fokus ebenfalls an den Trigger zurueck.
    await act(async () => { trigger.click(); });
    await settle(40);
    const reopenedClose = view.container.querySelector('[data-mobile-nav-close="true"]');
    assert.ok(reopenedClose, "das Grid laesst sich erneut oeffnen");
    await act(async () => { reopenedClose.click(); });
    await settle(40);
    assert.equal(view.container.querySelector("nav.mobile-nav-grid"), null);
    assert.equal(win.document.activeElement, trigger, "Fokus kehrt nach Knopfklick an den Trigger zurueck");
  } finally {
    await view.unmount();
  }
});

test("D01: Chat-Panel kapselt den Wafer in einer Clip-Ebene ohne scrollbaren Overflow", async () => {
  const view = await mountShell({ width: 1024, height: 768 });
  try {
    const clip = view.container.querySelector('[data-testid="chat-wafer-clip"]');
    assert.ok(clip, "die Clip-Ebene um den Wafer fehlt");
    assert.equal(clip.getAttribute("aria-hidden"), "true");
    assert.equal(clip.style.position, "absolute");
    assert.equal(clip.style.overflow, "clip");
    assert.equal(clip.style.pointerEvents, "none");
    const wafer = clip.querySelector(".os-wafer");
    assert.ok(wafer, "der Wafer liegt innerhalb der Clip-Ebene");
    assert.equal(wafer.style.pointerEvents, "none");
    const panel = clip.parentElement;
    assert.ok(panel, "die Clip-Ebene haengt im Chat-Panel");
    assert.equal(panel.style.overflow, "clip", "das Chat-Panel darf nicht programmatisch scrollbar sein");
  } finally {
    await view.unmount();
  }
});

test("Drawer-Offset und mobile Trefferflaechen folgen der 89-px-Topbar-Variable", () => {
  const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const appShell = fs.readFileSync(new URL("./AppShell.tsx", import.meta.url), "utf8");
  assert.match(css, /--mobile-topbar-height:\s*89px;/);
  assert.match(
    css,
    /\.sidebar-overlay-backdrop \{[\s\S]*?top: calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\);/,
  );
  assert.match(
    css,
    /\.sidebar-container \{[\s\S]*?top: calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\);[\s\S]*?height: calc\(var\(--app-viewport-height, 100dvh\) - var\(--mobile-topbar-height\) - env\(safe-area-inset-top\)\);/,
  );
  assert.match(appShell, /"calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\)"/);
  assert.doesNotMatch(appShell, /isMobile \? 44 : 48/, "keine feste 44-px-Topbarhoehe mehr");

  assert.match(css, /\.mobile-nav-grid \{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*1fr\);/);
  assert.match(css, /\.mobile-nav-cell \{[\s\S]*?min-height:\s*76px;/, "Nav-Kacheln >= 44x44");
  assert.ok(
    appShell.indexOf('data-topbar-control="sidebar"') < appShell.indexOf('data-topbar-control="nav"'),
    "Sidebar-Toggle steht im Quelltext vor dem Nav-Grid-Trigger",
  );
  assert.match(css, /\.app-rail-button \{[\s\S]*?min-height:\s*64px;/, "Rail-Treffer >= 44x44");
});
