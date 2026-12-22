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
 * Phase 2 der Richtung C: Sidebar-Modi (fixed/overlay/mobile), Persistenz-Gate,
 * Fokusfalle/-rueckgabe, Esc-Schichtung, Schliesspfade und die CSS-Geometrie.
 * Der echte AppShell laeuft mit einer query-auswertenden matchMedia-Attrappe;
 * linkedom kennt keinen Fokus, deshalb werden activeElement/focus nachgebaut.
 */

let currentSearch = "?session=s1";
mock.module("next/navigation", () => ({
  useRouter: () => ({ replace() {}, push() {}, back() {}, prefetch() {} }),
  useSearchParams: () => new URLSearchParams(currentSearch),
  usePathname: () => "/",
  useParams: () => ({}),
}));

const SIDEBAR_KEY = "omp-web:sidebar-open";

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

const dom = parseHTML('<!doctype html><html><head></head><body></body></html>');
const win = dom.window;
const restorePrototypes = captureLinkedomPrototypes(win);

const fakeNavigator = {
  userAgent: "test",
  languages: ["en-US"],
  language: "en-US",
  platform: "linux",
  clipboard: { writeText: () => Promise.resolve() },
};

const computed = () => new Proxy({}, {
  get: (_target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : "0px"),
});
win.getComputedStyle = computed;

let activeElement = win.document.body;
const setActive = (element) => { activeElement = element; };
const resolveActive = () => (
  activeElement && activeElement.isConnected === false ? win.document.body : activeElement
);
Object.defineProperty(win.document, "activeElement", { get: resolveActive, configurable: true });
win.HTMLElement.prototype.focus = function focus() {
  const tag = this.tagName;
  const nativelyFocusable = tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA" || tag === "A" || tag === "SELECT";
  if (!nativelyFocusable && !this.hasAttribute("tabindex")) return;
  setActive(this);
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
  const matches = new Map();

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
        addListener(callback) {
          listeners.add(callback);
        },
        removeListener(callback) {
          listeners.delete(callback);
        },
        onchange: null,
      });
      matches.set(query, evaluateMedia(query, width, height));
    }
    return entries.get(query);
  }

  return {
    matchMedia: (query) => list(String(query)),
    setViewport(nextWidth, nextHeight) {
      const changed = [];
      for (const [query, entry] of entries) {
        const after = evaluateMedia(query, nextWidth, nextHeight);
        if (after !== matches.get(query)) changed.push(entry);
      }
      width = nextWidth;
      height = nextHeight;
      for (const query of entries.keys()) matches.set(query, evaluateMedia(query, width, height));
      for (const entry of changed) {
        for (const callback of [...entry.listeners]) {
          callback({ matches: entry.matches, media: entry.media });
        }
      }
    },
  };
}

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { reads: [], writes: [] };
  return {
    values,
    calls,
    getItem(key) {
      calls.reads.push(key);
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      calls.writes.push([key, String(value)]);
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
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
  close() { this.readyState = 2; }
}

class FakeNotification {
  static permission = "granted";
  static instances = [];
  static requestPermission() { return Promise.resolve("granted"); }
  constructor(title, options = {}) {
    this.title = title;
    this.body = options.body;
    this.tag = options.tag;
    this.onclick = null;
    FakeNotification.instances.push(this);
  }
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
globalThis.getComputedStyle = computed;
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
  if (/^\/api\/sessions\/[^/?]+/.test(url)) return json(sessionDetail());
  if (url.startsWith("/api/sessions")) return json({ sessions: [SESSION] });
  if (url.startsWith("/api/projects/sizes")) return json({ sizes: [], pending: false });
  if (url.startsWith("/api/projects")) return json({ projects: [], priorities: [], home: "/home/alice" });
  if (url.startsWith("/api/home")) return json({ home: "/home/alice" });
  if (url.startsWith("/api/whoami")) return json({ user: { isAdmin: false } });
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

function configureEnvironment({ width, height, initialStorage = {} }) {
  media = createMatchMedia(width, height);
  storage = createStorage(initialStorage);
  currentSearch = "?session=s1";
  setActive(win.document.body);
  globalThis.localStorage = storage;
  globalThis.location = new URL(`http://localhost:30141/${currentSearch}`);
  globalThis.history = {
    state: null,
    replaceState(_state, _unused, url) {
      globalThis.location = new URL(String(url), "http://localhost:30141/");
    },
    pushState() {},
  };
}

async function mountShell({ width = 1440, height = 900, initialStorage = {}, search = "?session=s1" } = {}) {
  configureEnvironment({ width, height, initialStorage });
  currentSearch = search;
  win.document.body.innerHTML = "";
  const container = win.document.createElement("div");
  container.id = "root";
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(I18nProvider, null, React.createElement(AppShell)));
  });
  await settle(100);
  return {
    root,
    container,
    async unmount() {
      await act(async () => { root.unmount(); });
      container.remove();
    },
  };
}

function sidebarStorageCalls() {
  return {
    reads: storage.calls.reads.filter((key) => key === SIDEBAR_KEY),
    writes: storage.calls.writes.filter(([key]) => key === SIDEBAR_KEY),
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

function dispatchFocusIn(target) {
  target.dispatchEvent(new globalThis.Event("focusin", { bubbles: true }));
}

function focusablesIn(root) {
  return [...root.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")].filter((element) => {
    if (element.hasAttribute("disabled") || element.hasAttribute("hidden")) return false;
    if (element.getAttribute("aria-hidden") === "true") return false;
    const tabIndex = element.getAttribute("tabindex");
    if (tabIndex !== null && Number(tabIndex) < 0) return false;
    if (element.tagName === "A" && !element.hasAttribute("href")) return false;
    if (element.tagName === "INPUT" && element.getAttribute("type") === "hidden") return false;
    let node = element;
    while (node) {
      if (
        node.hasAttribute?.("hidden")
        || node.hasAttribute?.("inert")
        || node.getAttribute?.("aria-hidden") === "true"
      ) return false;
      node = node.parentElement;
    }
    return true;
  });
}

function findRailNew(container) {
  return container.querySelector("nav.app-rail .app-rail-new");
}

test("fixed 1440x900: Spalte, Rail-Toggle persistiert und laesst die Sidebar offen", async () => {
  const view = await mountShell({ width: 1440, height: 900 });
  try {
    const shell = view.container.querySelector(".sidebar-c-shell");
    assert.ok(shell, "der Sidebar-Shell fehlt");
    assert.equal(shell.getAttribute("role"), null, "fixed ist kein Dialog");
    assert.equal(shell.getAttribute("aria-modal"), null);
    assert.equal(view.container.querySelectorAll("nav.app-rail").length, 1);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.ok(view.container.querySelector(".sidebar-overlay-backdrop.is-open") === null);
    assert.ok(view.container.querySelector('[data-resize-handle="sidebar"]'), "fixed hat den Splitter");

    const toggle = view.container.querySelector('[data-sidebar-toggle="true"]');
    assert.ok(toggle, "der Rail-Toggle fehlt");
    assert.equal(toggle.getAttribute("aria-expanded"), "true");

    await act(async () => { toggle.click(); });
    await settle(20);
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "false"]);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"));
    assert.ok(view.container.querySelector('[data-resize-handle="sidebar"]') === null);
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    assert.ok(view.container.querySelector(".sidebar-overlay-backdrop.is-open") === null);

    await act(async () => { toggle.click(); });
    await settle(20);
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "true"]);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.ok(view.container.querySelector('[data-resize-handle="sidebar"]'));
    assert.equal(toggle.getAttribute("aria-expanded"), "true");

    // Neu im festen Modus schliesst die Spalte nicht.
    const newButton = findRailNew(view.container);
    assert.ok(newButton, "der Rail-Neu-Knopf fehlt");
    assert.equal(newButton.disabled, false, "aktives cwd muss geladen sein");
    const writesBefore = sidebarStorageCalls().writes.length;
    await act(async () => { newButton.click(); });
    await settle(40);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"), "fixed bleibt offen");
    assert.equal(sidebarStorageCalls().writes.length, writesBefore, "fixed schreibt den Zustand nicht um");
  } finally {
    await view.unmount();
  }
});

test("overlay 1023x800: Dialog, Backdrop, Toggle, kein Handle, Neu schliesst", async () => {
  const view = await mountShell({ width: 1023, height: 800 });
  try {
    const shell = view.container.querySelector(".sidebar-c-shell");
    assert.ok(shell);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"), "Overlay startet offen");
    assert.equal(shell.getAttribute("role"), "dialog");
    assert.equal(shell.getAttribute("aria-modal"), "true");
    assert.equal(shell.getAttribute("aria-label"), "Sidebar");
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), true);
    assert.ok(view.container.querySelector('[data-resize-handle="sidebar"]') === null, "Overlay hat keinen Handle");

    const toggle = view.container.querySelector('[data-sidebar-toggle="true"]');
    await act(async () => { toggle.click(); });
    await settle(20);
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"));
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), false);
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "false"]);

    await act(async () => { toggle.click(); });
    await settle(20);
    assert.equal(toggle.getAttribute("aria-expanded"), "true");
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), true);
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "true"]);

    const newButton = findRailNew(view.container);
    assert.ok(newButton, "der Rail-Neu-Knopf fehlt");
    assert.equal(newButton.disabled, false, "aktives cwd muss geladen sein");
    await act(async () => { newButton.click(); });
    await settle(40);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "Neu schliesst das Overlay");
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), false);
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "false"]);
  } finally {
    await view.unmount();
  }
});

test("overlay: Session-Auswahl schliesst, aber nicht bei einem Restore", async () => {
  const view = await mountShell({ width: 1023, height: 800 });
  try {
    await settle(80);
    const shell = view.container.querySelector(".sidebar-c-shell");
    const row = [...shell.querySelectorAll('[role="button"]')]
      .find((node) => node.getAttribute("aria-current") === "true" || node.textContent.includes("hi"));
    if (row) {
      await act(async () => { row.click(); });
      await settle(30);
      assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "Session-Auswahl schliesst das Overlay");
      assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "false"]);
    } else {
      // Virtuoso rendert in linkedom ohne Layout keine Zeilen; dann pruefen
      // wir den Schliesspfad ueber die Quelle (derselbe Handler).
      const source = fs.readFileSync(new URL("./AppShell.tsx", import.meta.url), "utf8");
      assert.match(source, /if \(dialogMode\) setSidebarVisible\(false\);/);
      assert.match(source, /if \(dialogMode && !isRestore\) setSidebarVisible\(false\);/);
    }
  } finally {
    await view.unmount();
  }
});

test("mobile 390x844: Drawer, Fokus, Falle, Esc-Schichtung, Backdrop, Persistenz-Gate", async () => {
  const view = await mountShell({ width: 390, height: 844, initialStorage: { [SIDEBAR_KEY]: "true" } });
  try {
    const bar = view.container.querySelector('[data-testid="topbar-scroll"]');
    assert.ok(bar, "die mobile Topbar fehlt");
    assert.equal(bar.parentElement.getAttribute("data-app-topbar"), "true");
    const trigger = bar.firstElementChild;
    assert.equal(trigger.getAttribute("data-mobile-sidebar-trigger"), "true", "der Sidebar-Trigger ist das erste Control oben links");
    assert.equal(trigger.style.width, "44px");
    assert.equal(trigger.style.height, "44px");
    const gridTrigger = bar.children[1];
    assert.equal(gridTrigger.getAttribute("data-mobile-nav-trigger"), "true", "der Nav-Grid-Trigger steht direkt daneben");
    assert.equal(gridTrigger.style.width, "44px");
    assert.equal(gridTrigger.style.height, "44px");
    assert.equal(trigger.getAttribute("aria-controls"), "session-sidebar");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");

    let shell = view.container.querySelector(".sidebar-c-shell");
    assert.ok(shell);
    assert.equal(shell.getAttribute("role"), "dialog");
    assert.equal(shell.getAttribute("aria-modal"), "true");
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "Drawer startet zu");
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), false);
    assert.deepEqual(sidebarStorageCalls(), { reads: [], writes: [] }, "mobil wird der Key nicht gelesen");

    const closeButton = shell.querySelector('[data-sidebar-close="true"]');
    assert.ok(closeButton, "der echte Close-Button fehlt im Drawer");
    await act(async () => { trigger.click(); });
    await settle(40);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), true);
    assert.equal(trigger.getAttribute("aria-expanded"), "true");
    assert.ok(win.document.activeElement === closeButton, "Fokus liegt auf dem Close-Button");
    assert.deepEqual(sidebarStorageCalls(), { reads: [], writes: [] }, "Oeffnen schreibt mobil nicht");

    // Derselbe Topbar-Schalter schliesst den Drawer wieder; danach oeffnet er
    // erneut fuer die Fokus- und Esc-Pruefungen unten.
    await act(async () => { trigger.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "Topbar-Trigger schliesst den Drawer");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    await act(async () => { trigger.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.ok(win.document.activeElement === closeButton, "Fokus liegt wieder auf dem Close-Button");

    // Tab/Shift+Tab zyklisch.
    const focusables = focusablesIn(shell);
    assert.ok(focusables.length >= 2, "der Shell braucht mehrere fokussierbare Elemente");
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    last.focus();
    let tabEvent;
    await act(async () => { tabEvent = dispatchKey(last, { key: "Tab" }); });
    assert.equal(tabEvent.defaultPrevented, true);
    assert.ok(win.document.activeElement === first, "Tab am Ende springt zum ersten Element");
    first.focus();
    let shiftTabEvent;
    await act(async () => { shiftTabEvent = dispatchKey(first, { key: "Tab", shiftKey: true }); });
    assert.equal(shiftTabEvent.defaultPrevented, true);
    assert.ok(win.document.activeElement === last, "Shift+Tab am Anfang springt zum letzten Element");

    // focusin ausserhalb holt den Fokus zurueck.
    trigger.focus();
    await act(async () => { dispatchFocusIn(trigger); });
    assert.ok(win.document.activeElement === closeButton);

    // Ein offener Radix-Dialog suspendiert die Falle.
    const radixDialog = win.document.createElement("div");
    radixDialog.setAttribute("role", "dialog");
    radixDialog.setAttribute("data-state", "open");
    win.document.body.appendChild(radixDialog);
    last.focus();
    let suspendedTab;
    await act(async () => { suspendedTab = dispatchKey(last, { key: "Tab" }); });
    assert.equal(suspendedTab.defaultPrevented, false, "Radix-Dialog behaelt seine Falle");
    radixDialog.remove();

    // Esc bei offenem Radix-Menue und bei offener Palette schliesst den Drawer nicht.
    const radixMenu = win.document.createElement("div");
    radixMenu.setAttribute("role", "menu");
    radixMenu.setAttribute("data-state", "open");
    win.document.body.appendChild(radixMenu);
    let menuEsc;
    await act(async () => { menuEsc = dispatchKey(win.document.body, { key: "Escape" }); });
    assert.equal(menuEsc.defaultPrevented, false);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"), "Radix-Menue hat Vorrang");
    radixMenu.remove();

    const palette = win.document.createElement("div");
    palette.id = "sidebar-search-palette";
    win.document.body.appendChild(palette);
    let paletteEsc;
    await act(async () => { paletteEsc = dispatchKey(win.document.body, { key: "Escape" }); });
    assert.equal(paletteEsc.defaultPrevented, false);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"), "Palette hat Vorrang");
    palette.remove();

    // Esc schliesst, verhindert Default, stoppt die Weitergabe und gibt Fokus zurueck.
    closeButton.focus();
    let bubbleEscapes = 0;
    const bubbleObserver = (event) => {
      if (event.key === "Escape") bubbleEscapes += 1;
    };
    windowProxy.addEventListener("keydown", bubbleObserver);
    let sidebarEsc;
    await act(async () => { sidebarEsc = dispatchKey(closeButton, { key: "Escape" }); });
    await settle(20);
    windowProxy.removeEventListener("keydown", bubbleObserver);
    assert.equal(sidebarEsc.defaultPrevented, true);
    assert.equal(bubbleEscapes, 0, "stopImmediatePropagation verhindert den globalen Esc-Handler");
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"));
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.ok(win.document.activeElement === trigger, "Fokus kehrt an den Topbar-Trigger zurueck");

    // Backdrop-Klick schliesst ebenfalls und gibt den Fokus zurueck.
    await act(async () => { trigger.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    const backdrop = view.container.querySelector(".sidebar-overlay-backdrop");
    await act(async () => { backdrop.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"));
    assert.ok(win.document.activeElement === trigger);
    assert.deepEqual(sidebarStorageCalls(), { reads: [], writes: [] }, "mobil bleibt localStorage unberuehrt");
  } finally {
    await view.unmount();
  }
});

test("Drehung mobil 390x844 -> Overlay 844x390: Sidebar und Backdrop bleiben zu", async () => {
  const view = await mountShell({ width: 390, height: 844, initialStorage: { [SIDEBAR_KEY]: "true" } });
  try {
    const trigger = view.container.querySelector('[data-mobile-sidebar-trigger="true"]');
    assert.ok(trigger);
    await act(async () => { trigger.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), true);

    await act(async () => { media.setViewport(844, 390); });
    await settle(100);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "Overlay bleibt nach Drehung zu");
    assert.equal(
      view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"),
      false,
      "der Backdrop darf den Kalender nicht verdecken",
    );

    const toggle = view.container.querySelector('[data-sidebar-toggle="true"]');
    assert.ok(toggle, "der Rail-Toggle fehlt im Overlay");
    await act(async () => { toggle.click(); });
    await settle(40);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"), "Rail-Toggle oeffnet das Overlay");
    assert.equal(view.container.querySelector(".sidebar-overlay-backdrop").classList.contains("is-open"), true);
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "true"]);
  } finally {
    await view.unmount();
  }
});

test("Wechsel mobil zu fixed: Drawer zu, Persistenz greift, Fokusfalle aus", async () => {
  const view = await mountShell({ width: 390, height: 844, initialStorage: { [SIDEBAR_KEY]: "false" } });
  try {
    const trigger = view.container.querySelector('[data-mobile-sidebar-trigger="true"]');
    await act(async () => { trigger.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.equal(win.document.activeElement.closest?.(".sidebar-c-shell") !== null, true);

    const readsBefore = sidebarStorageCalls().reads.length;
    await act(async () => { media.setViewport(1440, 900); });
    await settle(80);

    const shell = view.container.querySelector(".sidebar-c-shell");
    assert.equal(shell.getAttribute("role"), null, "fixed ist kein Dialog");
    assert.equal(shell.getAttribute("aria-modal"), null);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "gemerkter Zustand false gilt");
    assert.ok(view.container.querySelector('[data-resize-handle="sidebar"]') === null);
    assert.ok(sidebarStorageCalls().reads.length > readsBefore, "fixed liest den Speicher wieder");

    // Fokusfalle ist aus: Tab ausserhalb wird nicht abgefangen.
    const bodyTab = dispatchKey(win.document.body, { key: "Tab" });
    assert.equal(bodyTab.defaultPrevented, false);

    const toggle = view.container.querySelector('[data-sidebar-toggle="true"]');
    await act(async () => { toggle.click(); });
    await settle(30);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-open"));
    assert.deepEqual(sidebarStorageCalls().writes.at(-1), [SIDEBAR_KEY, "true"]);
    assert.ok(view.container.querySelector('[data-resize-handle="sidebar"]'));

    // Zurueck auf mobil startet der Drawer wieder zu.
    const writesBeforeMobile = sidebarStorageCalls().writes.length;
    await act(async () => { media.setViewport(390, 844); });
    await settle(80);
    assert.ok(view.container.querySelector(".sidebar-container.sidebar-closed"), "Drawer startet mobil geschlossen");
    assert.equal(
      sidebarStorageCalls().writes.length,
      writesBeforeMobile,
      "der Moduswechsel schreibt mobil nicht",
    );
  } finally {
    await view.unmount();
  }
});

test("CSS-Vertrag: Overlay- und Drawer-Geometrie, Tokens, Topbar-z", () => {
  const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const appShell = fs.readFileSync(new URL("./AppShell.tsx", import.meta.url), "utf8");

  // Default/fixed: Backdrop aus, Innenbreite 100 %, Closed-Rahmen nur fixed.
  assert.match(css, /\.sidebar-overlay-backdrop \{\s*display: none;\s*\}/);
  assert.match(css, /\.sidebar-container > \*,\s*\.sidebar-container > \.sidebar-c-shell \{\s*width: 100%;\s*min-width: 0;\s*\}/);
  assert.match(css, /@media \(min-width: 1024px\) and \(orientation: landscape\), \(min-width: 1081px\) \{\s*\.sidebar-container\.sidebar-closed \{\s*border-right: none !important;/);

  const overlayQuery = css.indexOf("@media (min-width: 641px) and (max-width: 1023px),");
  assert.ok(overlayQuery > -1, "Overlay-Query fehlt");
  const overlayBlock = css.slice(overlayQuery, overlayQuery + 3200);
  assert.match(overlayBlock, /\(min-width: 641px\) and \(max-width: 1080px\) and \(orientation: portrait\)/);
  assert.match(overlayBlock, /\.sidebar-overlay-backdrop \{[\s\S]*?left: 72px;[\s\S]*?z-index: 199;[\s\S]*?background: var\(--sidebar-scrim\);/);
  assert.match(overlayBlock, /\.sidebar-container \{[\s\S]*?position: fixed !important;[\s\S]*?left: 72px;[\s\S]*?width: 320px !important;[\s\S]*?height: var\(--app-viewport-height, 100dvh\);[\s\S]*?z-index: 200;[\s\S]*?border-right: 1px solid var\(--border-strong\) !important;/);
  assert.match(overlayBlock, /transform: translateX\(calc\(-100% - 72px\)\);/);
  assert.match(overlayBlock, /visibility: hidden;/);
  assert.match(overlayBlock, /\.sidebar-container\.sidebar-open \{[\s\S]*?transform: none;[\s\S]*?visibility: visible;[\s\S]*?transition:[\s\S]*?var\(--duration-sidebar-enter\) var\(--ease-instrument\)/);
  assert.match(overlayBlock, /\.sidebar-resize-handle \{\s*display: none !important;\s*\}/);
  assert.match(overlayBlock, /#session-sidebar\[data-panel\] \{\s*flex-grow: 0 !important;\s*flex-basis: 0 !important;\s*\}/);
  assert.doesNotMatch(overlayBlock, /width: 300px !important/);

  // Mobile: Drawer unter der 89-px-Topbar (zentrale Variable), Backdrop, Topbar z 210.
  const mobileQuery = css.indexOf("@media (max-width: 640px) {\n  .chat-stats-center");
  assert.ok(mobileQuery > -1, "Mobile-Query fehlt");
  const mobileBlock = css.slice(mobileQuery, mobileQuery + 4500);
  assert.match(mobileBlock, /\.sidebar-overlay-backdrop \{[\s\S]*?top: calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\);[\s\S]*?left: 0;[\s\S]*?z-index: 199;[\s\S]*?background: var\(--sidebar-scrim\);/);
  assert.match(mobileBlock, /\.sidebar-container \{[\s\S]*?position: fixed !important;[\s\S]*?top: calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\);[\s\S]*?left: env\(safe-area-inset-left\);[\s\S]*?width: min\(340px, 88vw\) !important;[\s\S]*?height: calc\(var\(--app-viewport-height, 100dvh\) - var\(--mobile-topbar-height\) - env\(safe-area-inset-top\)\);[\s\S]*?z-index: 200;[\s\S]*?border-right: 1px solid var\(--border-strong\) !important;[\s\S]*?padding-bottom: env\(safe-area-inset-bottom\);/);
  assert.match(mobileBlock, /transform: translateX\(-100%\);/);
  assert.match(mobileBlock, /\.sidebar-container\.sidebar-open \{[\s\S]*?transform: none;[\s\S]*?visibility: visible;/);
  assert.match(mobileBlock, /\.sidebar-overlay-backdrop\.sidebar-mobile-pending \{\s*opacity: 0 !important;\s*pointer-events: none !important;\s*\}/);
  assert.match(mobileBlock, /\.sidebar-container\.sidebar-mobile-pending \{\s*transition: none !important;\s*\}/);
  assert.match(mobileBlock, /\[data-app-topbar\] \{\s*z-index: 210;\s*\}/);
  assert.match(mobileBlock, /\.sidebar-resize-handle \{\s*display: none !important;\s*\}/);
  assert.doesNotMatch(mobileBlock, /width: 280px !important/);

  // Tokens statt roher Zeiten; Trigger 44 und ARIA-Vertrag.
  assert.match(appShell, /const MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44;/);
  assert.match(appShell, /onClick=\{handleSidebarToggle\}/);
  assert.match(appShell, /data-mobile-sidebar-trigger="true"[\s\S]*?aria-controls="session-sidebar"|aria-controls="session-sidebar"[\s\S]*?aria-expanded=\{mobileSidebarOpen\}[\s\S]*?data-mobile-sidebar-trigger="true"/);
  assert.match(appShell, /data-app-topbar="true"/);
  assert.match(
    appShell,
    /if \(sidebarMode === "fixed"\) \{\s*if \(sidebarVisible\) panel\.expand\(\);\s*else panel\.collapse\(\);\s*\} else \{\s*panel\.expand\(\);\s*\}/,
    "nur fixed kollabiert das Panel; Overlay/Drawer expandiert",
  );
  assert.match(css, /transition:\s*transform var\(--duration-sidebar-exit\) var\(--ease-exit\),\s*visibility var\(--duration-sidebar-instant\) linear var\(--duration-sidebar-exit\);/);
  assert.match(css, /transition:\s*transform var\(--duration-sidebar-enter\) var\(--ease-instrument\),\s*visibility var\(--duration-sidebar-instant\) linear var\(--duration-sidebar-instant\);/);
});
