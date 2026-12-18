import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as linkedom from "linkedom";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

/**
 * Werkhalle S6: Split-Pane zwischen Session-Liste und Explorer-Pane.
 * Der Splitter ist eine echte Trennlinie: Rolle, Messung der dynamischen
 * Mindestgrenze, Ziehen mit Maus, Doppelklick und Pfeiltasten schreiben
 * denselben Anteil; gespeichert wird nichts.
 */

const { window } = linkedom.parseHTML('<!doctype html><html><body></body></html>');
const restorePrototypes = captureLinkedomPrototypes(window);
window.getComputedStyle = () => new Proxy({}, { get: (_target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : "0px") });

const ORIGINALS = {
  window: globalThis.window,
  document: globalThis.document,
  navigator: globalThis.navigator,
  localStorage: globalThis.localStorage,
  fetch: globalThis.fetch,
  IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
};

const storage = new Map();
const storageAccess = [];
const navigator = { languages: ["en-US"], language: "en-US", userAgent: "harness" };
const windowProxy = new Proxy(window, {
  get(target, property) {
    if (property === "navigator") return navigator;
    const value = Reflect.get(target, property);
    return typeof value === "function" ? value.bind(target) : value;
  },
  has(target, property) {
    return property === "navigator" || Reflect.has(target, property);
  },
});
globalThis.navigator = navigator;
globalThis.window = windowProxy;
globalThis.document = window.document;
globalThis.localStorage = {
  getItem: (key) => { storageAccess.push(key); return storage.get(key) ?? null; },
  setItem: (key, value) => { storageAccess.push(key); storage.set(key, String(value)); },
  removeItem: (key) => { storageAccess.push(key); storage.delete(key); },
};

// 400 px hohes Pane ab y = 100: die Mindestgrenze liegt bei 40 %.
let paneHeight = 400;
window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return { top: 100, left: 0, right: 300, bottom: 100 + paneHeight, width: 300, height: paneHeight, x: 0, y: 100 };
};

const installed = new Map();
function installGlobal(name, value) {
  const existing = Object.getOwnPropertyDescriptor(globalThis, name);
  if (existing && !existing.configurable && !existing.writable) return;
  if (!installed.has(name)) installed.set(name, existing);
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}
for (const [name, value] of Object.entries(linkedom)) {
  if (name === "parseHTML" || name === "default") continue;
  if (typeof value === "function" && /^[A-Z]/.test(name)) installGlobal(name, value);
}
for (const name of Object.keys(window)) {
  if (name === "window") continue;
  if (name in globalThis && installed.has(name)) continue;
  installGlobal(name, window[name]);
}
installGlobal("Event", window.Event);
installGlobal("EventTarget", window.EventTarget);
installGlobal("Image", class {
  constructor() { this.src = ""; this.width = 1; this.height = 1; }
  set src(value) { this._src = value; }
  get src() { return this._src ?? ""; }
});
installGlobal("matchMedia", () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {} }));
installGlobal("requestAnimationFrame", (cb) => setTimeout(() => cb(Date.now()), 0));
installGlobal("cancelAnimationFrame", (id) => clearTimeout(id));
const resizeObservers = [];
class TestResizeObserver {
  constructor(callback) { this.callback = callback; resizeObservers.push(this); }
  observe() {}
  unobserve() {}
  disconnect() {}
}
installGlobal("ResizeObserver", TestResizeObserver);
installGlobal("MutationObserver", class { observe() {} disconnect() {} takeRecords() { return []; } });
installGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
window.innerWidth = 1024;
window.innerHeight = 768;
window.matchMedia = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {} });

let requests = [];
globalThis.fetch = async (input) => {
  const url = String(input);
  requests.push(url);
  if (url.startsWith("/api/bots")) return { ok: true, status: 200, json: async () => ({ bots: [], exists: false }) };
  if (url.startsWith("/api/sessions?archived=1")) return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
  if (url.startsWith("/api/sessions")) return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
  if (url.startsWith("/api/agent/running")) return { ok: true, status: 200, json: async () => ({ runningSessionIds: [] }) };
  if (url.startsWith("/api/updates")) return { ok: true, status: 200, json: async () => ({ updateAvailable: false }) };
  if (url.startsWith("/api/home")) return { ok: true, status: 200, json: async () => ({ home: "/home/alice" }) };
  return { ok: true, status: 200, json: async () => ({}) };
};

test.after(() => {
  restorePrototypes();
  for (const [name, descriptor] of installed) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
  for (const key of ["window", "document", "navigator", "localStorage", "fetch", "IS_REACT_ACT_ENVIRONMENT"]) {
    if (ORIGINALS[key] === undefined) delete globalThis[key];
    else globalThis[key] = ORIGINALS[key];
  }
});

const settle = (ms = 40) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { SessionSidebar } = await jiti.import("./SessionSidebar.tsx");
const { splitMinPercent } = await jiti.import("./SidebarSplitter.tsx");

const sidebarSource = await readFile(new URL("./SessionSidebar.tsx", import.meta.url), "utf8");
const splitterSource = await readFile(new URL("./SidebarSplitter.tsx", import.meta.url), "utf8");
const globalsCss = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

async function mount() {
  storage.clear();
  storageAccess.length = 0;
  requests = [];
  paneHeight = 400;
  resizeObservers.length = 0;
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => {
    root.render(
      React.createElement(I18nProvider, null,
        React.createElement(SessionSidebar, {
          selectedSessionId: null,
          onSelectSession: () => {},
        })),
    );
  });
  await settle(60);
  return { container, root };
}

function fire(target, type, props = {}) {
  const event = new window.Event(type, { bubbles: true, cancelable: true });
  for (const [key, value] of Object.entries({ ctrlKey: false, metaKey: false, altKey: false, ...props })) {
    Object.defineProperty(event, key, { value, configurable: true });
  }
  target.dispatchEvent(event);
  return event;
}

test("splitMinPercent: 160-px-Untergrenze in Prozent, gedeckelt auf 10..45", () => {
  assert.equal(splitMinPercent(400), 40);
  assert.ok(Math.abs(splitMinPercent(600) - (160 / 600) * 100) < 1e-9, "600 px ergeben 26,67 %");
  assert.equal(splitMinPercent(4000), 10);
  assert.equal(splitMinPercent(100), 45, "die Obergrenze deckelt niedrige Fenster");
  assert.equal(splitMinPercent(0), 10, "ohne messbare Hoehe gilt die Untergrenze");
  assert.equal(splitMinPercent(-10), 10);
});

test("Standardanteil 64 %, CSS-Flaechen und Trennlinie sind festgelegt", async () => {
  const { container, root } = await mount();
  try {
    const panes = container.querySelector(".c-panes");
    assert.ok(panes, ".c-panes fehlt");
    assert.equal(panes.style.getPropertyValue("--split"), "64%");
    assert.equal(panes.getAttribute("data-tab"), "chats");

    const children = [...panes.children].map((node) => node.id || node.className);
    assert.deepEqual(children, ["c-pane-sessions", "h-splitter", "explorer-pane"], "Reihenfolge im Pane");
  } finally {
    await act(async () => root.unmount());
  }

  assert.match(globalsCss, /\.c-panes\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s);
  assert.match(globalsCss, /\.c-pane-sessions\s*\{[^}]*flex:\s*0 0 var\(--split, 64%\);[^}]*min-height:\s*160px;/s);
  assert.match(globalsCss, /\.h-splitter\s*\{[^}]*flex:\s*0 0 5px;[^}]*height:\s*5px;[^}]*cursor:\s*row-resize;/s);
  assert.doesNotMatch(sidebarSource, /loadExplorerOpen|saveExplorerOpen|pi-web:file-explorer:open/);
  assert.doesNotMatch(splitterSource, /localStorage|sessionStorage/);
  assert.doesNotMatch(splitterSource, /\.resize\(/);
});

test("Splitter-Rolle, ARIA, Tooltip und dynamische Mindestgrenze", async () => {
  const { container, root } = await mount();
  try {
    const splitter = container.querySelector(".h-splitter");
    assert.ok(splitter, "der Splitter fehlt");
    assert.equal(splitter.getAttribute("role"), "separator");
    assert.equal(splitter.getAttribute("aria-orientation"), "horizontal");
    assert.equal(splitter.getAttribute("tabindex"), "0");
    assert.equal(splitter.getAttribute("aria-label"), "Resize sessions and explorer");
    assert.equal(splitter.getAttribute("aria-valuemin"), "40", "400 px Hoehe -> 40 % Mindestanteil");
    assert.equal(splitter.getAttribute("aria-valuemax"), "85");
    assert.equal(splitter.getAttribute("aria-valuenow"), "64");
    assert.equal(splitter.getAttribute("aria-valuetext"), "Drag · double-click = 64%");
    assert.equal(splitter.getAttribute("title"), "Drag · double-click = 64%");
    const tip = splitter.querySelector(".splitter-tip");
    assert.ok(tip, "der Tooltip fehlt");
    assert.equal(tip.getAttribute("aria-hidden"), "true");
    assert.equal(tip.textContent, "Drag · double-click = 64%");
  } finally {
    await act(async () => root.unmount());
  }
});

test("ResizeObserver misst die Hoehe neu und aktualisiert die Mindestgrenze", async () => {
  const { container, root } = await mount();
  try {
    const splitter = container.querySelector(".h-splitter");
    assert.equal(splitter.getAttribute("aria-valuemin"), "40", "400 px Hoehe -> 40 % Mindestanteil");
    assert.ok(resizeObservers.length > 0, "der Splitter beobachtet seine Pane nicht");
    paneHeight = 600;
    await act(async () => {
      for (const observer of resizeObservers) observer.callback([]);
    });
    assert.equal(splitter.getAttribute("aria-valuemin"), "27", "600 px Hoehe -> 26,67 %, gerundet 27 %");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Maus-Zug, Doppelklick, Pfeiltasten und kein Speichern", async () => {
  const { container, root } = await mount();
  try {
    const panes = container.querySelector(".c-panes");
    const splitter = container.querySelector(".h-splitter");
    // Pointer Capture darf fehlen/werfen, der Zug laeuft trotzdem.
    splitter.setPointerCapture = () => { throw new Error("kein Capture"); };
    splitter.releasePointerCapture = () => { throw new Error("kein Capture"); };
    const pointer = async (type, clientY) => {
      const event = new window.Event(type, { bubbles: true, cancelable: true });
      for (const [key, value] of Object.entries({ button: 0, pointerId: 1, pointerType: "mouse", clientX: 10, clientY })) {
        Object.defineProperty(event, key, { value, configurable: true });
      }
      await act(async () => { splitter.dispatchEvent(event); });
      return event;
    };

    await pointer("pointerdown", 200);
    assert.ok(splitter.classList.contains("is-dragging"), "waehrend des Zugs fehlt is-dragging");
    await pointer("pointermove", 300);
    assert.equal(panes.style.getPropertyValue("--split"), "50%");
    assert.equal(splitter.getAttribute("aria-valuenow"), "50");
    assert.equal(splitter.querySelector(".splitter-tip").textContent, "Drag · double-click = 50%");

    await pointer("pointermove", 0);
    assert.equal(panes.style.getPropertyValue("--split"), "40%", "oberhalb des Panes greift die Mindestgrenze");
    await pointer("pointermove", 700);
    assert.equal(panes.style.getPropertyValue("--split"), "85%", "unterhalb des Panes greift die Obergrenze");

    await pointer("pointerup", 700);
    assert.equal(splitter.classList.contains("is-dragging"), false, "nach pointerup fehlt das Ende des Zugs");
    await pointer("pointermove", 300);
    assert.equal(panes.style.getPropertyValue("--split"), "85%", "ohne Drag darf pointermove nichts aendern");

    await act(async () => { splitter.dispatchEvent(new window.Event("dblclick", { bubbles: true, cancelable: true })); });
    assert.equal(panes.style.getPropertyValue("--split"), "64%", "Doppelklick setzt auf 64 % zurueck");

    // Pfeiltasten: +/-4 Prozent, an beiden Grenzen geklemmt, preventDefault.
    await pointer("pointerdown", 200);
    await pointer("pointermove", 300); // 50 %
    await pointer("pointerup", 300);
    assert.equal(panes.style.getPropertyValue("--split"), "50%");

    const press = async (key) => {
      let event;
      await act(async () => { event = fire(splitter, "keydown", { key }); });
      return event;
    };
    let event = await press("ArrowUp");
    assert.equal(event.defaultPrevented, true, "ArrowUp muss das Scrollen verhindern");
    assert.equal(panes.style.getPropertyValue("--split"), "46%");
    event = await press("ArrowDown");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.style.getPropertyValue("--split"), "50%");

    await act(async () => { splitter.dispatchEvent(new window.Event("dblclick", { bubbles: true, cancelable: true })); });
    event = await press("Tab");
    assert.equal(event.defaultPrevented, false, "fremde Tasten werden nicht abgefangen");
    assert.equal(panes.style.getPropertyValue("--split"), "64%", "fremde Tasten aendern den Anteil nicht");

    // Am unteren Rand (85 %) bleibt ArrowDown stehen.
    await pointer("pointerdown", 200);
    await pointer("pointermove", 700);
    await pointer("pointerup", 700);
    event = await press("ArrowDown");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.style.getPropertyValue("--split"), "85%");
    event = await press("ArrowUp");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.style.getPropertyValue("--split"), "81%");

    // Am oberen Rand (40 %) bleibt ArrowUp stehen.
    await pointer("pointerdown", 200);
    await pointer("pointermove", 0);
    await pointer("pointerup", 0);
    event = await press("ArrowUp");
    assert.equal(panes.style.getPropertyValue("--split"), "40%");

    // pointercancel beendet den Zug ebenfalls.
    await pointer("pointerdown", 200);
    await pointer("pointercancel", 200);
    assert.equal(splitter.classList.contains("is-dragging"), false, "pointercancel beendet den Zug nicht");

    // Geht das Pointer-Capture verloren, endet der Zug ohne pointerup.
    await pointer("pointerdown", 200);
    await pointer("pointermove", 300);
    assert.equal(panes.style.getPropertyValue("--split"), "50%");
    await pointer("lostpointercapture", 0);
    assert.equal(splitter.classList.contains("is-dragging"), false, "lostpointercapture beendet den Zug nicht");
    await pointer("pointermove", 400);
    assert.equal(panes.style.getPropertyValue("--split"), "50%", "ohne Capture aendert pointermove nichts");

    assert.equal(
      storageAccess.some((key) => /split/i.test(key)),
      false,
      `der Split-Anteil darf nicht gespeichert werden: ${JSON.stringify(storageAccess)}`,
    );
    assert.equal(storageAccess.includes("pi-web:file-explorer:open"), false);
  } finally {
    await act(async () => root.unmount());
  }
});
