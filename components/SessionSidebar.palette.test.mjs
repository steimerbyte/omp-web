import assert from "node:assert/strict";
import test from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as linkedom from "linkedom";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

/**
 * Die Suchpalette der Werkhalle-Sidebar (S5): Oeffnen per Knopf/Cmd+K,
 * Fokus+Selektion, Esc/Aussenklick, Gruppenreihenfolge, Inhaltssuche-Zustaende
 * (suchen/leer/truncated/Fehler), maskierte Snippets und Tastaturwahl.
 */
const { window } = linkedom.parseHTML('<!doctype html><html><body><div id="root"></div></body></html>');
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
const navigator = { languages: ["en-US"], language: "en-US", userAgent: "harness", platform: "Linux" };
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
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => void storage.set(key, String(value)),
  removeItem: (key) => void storage.delete(key),
};
window.matchMedia = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {} });
globalThis.matchMedia = window.matchMedia;
window.Element.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, right: 120, bottom: 20, width: 120, height: 20, x: 0, y: 0 });
window.Element.prototype.scrollIntoView = function scrollIntoView() {};

let activeElement = window.document.body;
function rememberFocus(element) { activeElement = element; }
Object.defineProperty(window.document, "activeElement", { configurable: true, get: () => activeElement });
window.HTMLElement.prototype.focus = function focus() { rememberFocus(this); };
let selectCalls = 0;
window.HTMLInputElement.prototype.select = function select() {
  selectCalls += 1;
  try {
    this.setSelectionRange(0, String(this.value ?? "").length);
  } catch {
    // linkedom inputs without selection support still count as selected.
  }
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
  if (installed.has(name)) continue;
  installGlobal(name, window[name]);
}
installGlobal("Event", window.Event);
installGlobal("EventTarget", window.EventTarget);
installGlobal("matchMedia", window.matchMedia);
installGlobal("requestAnimationFrame", (cb) => setTimeout(() => cb(Date.now()), 0));
installGlobal("cancelAnimationFrame", (id) => clearTimeout(id));
installGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
installGlobal("MutationObserver", class { observe() {} disconnect() {} takeRecords() { return []; } });
installGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
installGlobal("Image", class {
  constructor() { this.src = ""; this.width = 1; this.height = 1; }
  set src(value) { this._src = value; }
  get src() { return this._src ?? ""; }
});
for (const name of ["Event", "CustomEvent", "FocusEvent", "KeyboardEvent", "MouseEvent", "PointerEvent", "Element", "HTMLElement", "Node", "NodeFilter"]) {
  if (window[name]) globalThis[name] = window[name];
}
// linkedom bringt ein eigenes `navigator` auf `window`; der Harness-Navigator
// (Sprache, Plattform) muss danach wieder global zeigen.
globalThis.navigator = navigator;
globalThis.document = window.document;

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

const HOME = "/home/alice";
const PROJECT = "/home/alice/alpha";
const SESSION = {
  id: "s1",
  path: "/tmp/s1.jsonl",
  cwd: PROJECT,
  projectRoot: PROJECT,
  created: "2026-01-01T00:00:00Z",
  modified: "2026-10-01T00:00:00Z",
  messageCount: 2,
  firstMessage: "alpha first message",
  parentSession: null,
  name: "alpha session",
  transient: false,
};
const BOT_HOME = "/home/alice/bots/alpha";
const BOT = {
  id: "b1",
  name: "Alpha Bot",
  slug: "alpha-bot",
  purpose: "Alpha helper",
  workspace: null,
  model: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  homePath: BOT_HOME,
};
const CONTENT_MATCH = {
  sessionId: "s1",
  title: "alpha session",
  cwd: PROJECT,
  projectRoot: PROJECT,
  hits: 2,
  snippet: "alpha content snippet",
};
const MASKED_MATCH = {
  ...CONTENT_MATCH,
  snippet: "<mark>needle</mark> <img src=x onerror=alert(1)>",
};

let searchAnswer = (query) => {
  if (query === "alpha") return { matches: [CONTENT_MATCH], truncated: false, scanned: 1 };
  if (query === "needle") return { matches: [MASKED_MATCH], truncated: true, scanned: 4 };
  if (query === "al") return { error: "index offline" };
  return { matches: [], truncated: false, scanned: 0 };
};
const requests = [];

function json(body, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  requests.push({ url, method: init.method ?? "GET", body: init.body });
  if (url.startsWith("/api/sessions/search?")) {
    const query = decodeURIComponent(url.split("q=")[1] ?? "");
    const answer = searchAnswer(query);
    if (answer.error) return json({ error: answer.error }, 503);
    return json(answer);
  }
  if (url.startsWith("/api/bots")) return json({ bots: [BOT], exists: true });
  if (url.startsWith("/api/sessions?archived=1")) return json({ sessions: [] });
  if (url.startsWith("/api/sessions")) return json({ sessions: [SESSION] });
  if (url.startsWith("/api/agent/running")) return json({ runningSessionIds: [] });
  if (url.startsWith("/api/worktrees")) return json({ error: "not a git repository" });
  if (url.startsWith("/api/home")) return json({ home: HOME });
  if (url.startsWith("/api/updates")) return json({ updateAvailable: false });
  return json({});
};

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { SessionSidebar } = await jiti.import("./SessionSidebar.tsx");

function reactProps(element) {
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps"));
  return key ? element[key] : null;
}

function settle(ms = 40) {
  return act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
}

function keydown(target, key, init = {}) {
  const event = new window.Event("keydown", { bubbles: true, cancelable: true });
  for (const [name, value] of Object.entries({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...init })) {
    Object.defineProperty(event, name, { value, configurable: true });
  }
  target.dispatchEvent(event);
  return event;
}

/** linkedom dispatcht keydown auf React-Inputs fehlerhaft; Handler direkt aufrufen. */
async function pressPaletteInput(input, key) {
  await act(async () => {
    reactProps(input)?.onKeyDown?.({
      key,
      target: input,
      currentTarget: input,
      preventDefault() {},
      stopPropagation() {},
    });
  });
}

function renderTree(props, root) {
  root.render(
    React.createElement(I18nProvider, null,
      React.createElement(SessionSidebar, {
        selectedSessionId: null,
        onSelectSession: () => {},
        ...props,
      })),
  );
}

async function mount(props = {}) {
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  root._container = container;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => { renderTree(props, root); });
  await settle(60);
  return {
    container,
    root,
    async rerender(nextProps) {
      await act(async () => {
        renderTree({ ...props, ...nextProps }, root);
      });
      await settle(20);
    },
  };
}

async function openPalette(container) {
  const button = container.querySelector(".sidebar-search-btn");
  assert.ok(button, "der Suchknopf fehlt");
  await act(async () => { button.click(); });
  return container.querySelector("#sidebar-search-palette");
}

async function type(container, value) {
  const input = container.querySelector("#sidebar-search-palette input");
  assert.ok(input, "das Paletten-Eingabefeld fehlt");
  await act(async () => {
    reactProps(input)?.onChange?.({ target: { value }, currentTarget: input });
  });
  return input;
}

const labelsOf = (scope) => [...scope.querySelectorAll(".p-group-label")].map((node) => node.textContent);
const optionsOf = (scope) => [...scope.querySelectorAll('[role="option"]')];

test("Suchknopf toggelt; Cmd/Ctrl+K oeffnet, fokussiert und selektiert; Leerzustand", async () => {
  storage.clear();
  requests.length = 0;
  navigator.platform = "Linux";
  const { container, root } = await mount();
  try {
    const button = container.querySelector(".sidebar-search-btn");
    assert.equal(button.querySelector("kbd").textContent, "Ctrl+K");
    assert.ok(!container.querySelector("#sidebar-search-palette"));
    assert.equal(requests.some((request) => request.url.includes("/api/sessions/search")), false);

    const selectBefore = selectCalls;
    const palette = await openPalette(container);
    assert.ok(palette, "die Palette ist nicht offen");
    assert.equal(palette.getAttribute("role"), "search");
    assert.equal(palette.getAttribute("data-sidebar-palette"), "open");
    const input = palette.querySelector('input[role="combobox"]');
    assert.equal(window.document.activeElement, input);
    assert.ok(selectCalls > selectBefore, "der Text wurde beim Oeffnen nicht selektiert");
    assert.match(palette.textContent, /Projects, sessions, bots, file contents/);
    assert.ok(palette.querySelector(".p-empty"));
    assert.equal(button.getAttribute("aria-expanded"), "true");

    await act(async () => { button.click(); });
    assert.ok(!container.querySelector("#sidebar-search-palette"));
    assert.equal(window.document.activeElement, button);
    assert.equal(requests.some((request) => request.url.includes("/api/sessions/search")), false);

    // Global: Cmd/Ctrl+K oeffnet aus der Seite.
    const selectBeforeOpen = selectCalls;
    const openEvent = keydown(window.document, "k", { ctrlKey: true });
    await settle(0);
    assert.equal(openEvent.defaultPrevented, true);
    assert.ok(container.querySelector("#sidebar-search-palette"), "Ctrl+K oeffnet die Palette nicht");
    const openInput = container.querySelector("#sidebar-search-palette input");
    assert.equal(window.document.activeElement, openInput);
    assert.ok(selectCalls > selectBeforeOpen);

    // Offen: Cmd/Ctrl+K haelt die Frage und fokussiert + selektiert erneut.
    await type(container, "alpha");
    await act(async () => { window.document.body.focus?.(); });
    activeElement = window.document.body;
    const selectBeforeRefocus = selectCalls;
    const refocusEvent = keydown(window.document, "K", { ctrlKey: true });
    await settle(0);
    assert.equal(refocusEvent.defaultPrevented, true);
    assert.equal(container.querySelector("#sidebar-search-palette input").value, "alpha");
    assert.equal(window.document.activeElement, container.querySelector("#sidebar-search-palette input"));
    assert.ok(selectCalls > selectBeforeRefocus, "erneutes Cmd/Ctrl+K selektiert den Text nicht");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Mac zeigt ⌘K und Meta+K oeffnet; in Textfeldern und bei verborgener Sidebar bleibt es aus", async () => {
  storage.clear();
  navigator.platform = "MacIntel";
  const { container, root } = await mount();
  try {
    assert.equal(container.querySelector(".sidebar-search-btn kbd").textContent, "⌘K");
    const event = keydown(window.document, "k", { metaKey: true });
    await settle(0);
    assert.equal(event.defaultPrevented, true);
    assert.ok(container.querySelector("#sidebar-search-palette"));
  } finally {
    await act(async () => root.unmount());
    navigator.platform = "Linux";
  }

  const { container: hidden, root: hiddenRoot } = await mount();
  const outsideInput = window.document.createElement("input");
  window.document.body.appendChild(outsideInput);
  try {
    await act(async () => { outsideInput.focus(); });
    const ignored = keydown(outsideInput, "k", { ctrlKey: true });
    assert.equal(ignored.defaultPrevented, false);
    assert.ok(!hidden.querySelector("#sidebar-search-palette"));
  } finally {
    await act(async () => hiddenRoot.unmount());
  }

  const { container: invisible, root: invisibleRoot } = await mount({ sidebarVisible: false });
  try {
    const event = keydown(window.document, "k", { ctrlKey: true });
    assert.equal(event.defaultPrevented, false);
    assert.ok(!invisible.querySelector("#sidebar-search-palette"));
    await act(async () => { invisible.querySelector(".sidebar-search-btn").click(); });
    assert.ok(!invisible.querySelector("#sidebar-search-palette"));
  } finally {
    await act(async () => invisibleRoot.unmount());
  }
});

test("Esc, Esc-Knopf und Aussenklick schliessen; Klick in die Palette schliesst nicht; Drawer zu schliesst mit", async () => {
  storage.clear();
  const { container, root, rerender } = await mount();
  try {
    const button = container.querySelector(".sidebar-search-btn");
    await openPalette(container);
    await act(async () => { button.click(); });
    await openPalette(container);
    let escEvent;
    await act(async () => { escEvent = keydown(window.document, "Escape"); });
    assert.equal(escEvent.defaultPrevented, true);
    assert.ok(!container.querySelector("#sidebar-search-palette"), "Esc schliesst die Palette nicht");
    assert.equal(window.document.activeElement, button, "Esc gibt den Fokus nicht an den Suchknopf zurueck");

    const palette = await openPalette(container);
    await act(async () => { palette.querySelector(".palette-esc").click(); });
    assert.ok(!container.querySelector("#sidebar-search-palette"), "der Esc-Knopf schliesst nicht");
    assert.equal(window.document.activeElement, button);

    const reopened = await openPalette(container);
    const inside = new window.Event("pointerdown", { bubbles: true, cancelable: true });
    reopened.querySelector(".palette-results").dispatchEvent(inside);
    await settle(0);
    assert.ok(container.querySelector("#sidebar-search-palette"), "ein Klick in die Palette hat sie geschlossen");

    const outside = new window.Event("pointerdown", { bubbles: true, cancelable: true });
    window.document.body.dispatchEvent(outside);
    await settle(0);
    assert.ok(!container.querySelector("#sidebar-search-palette"), "Aussenklick schliesst die Palette nicht");
    assert.equal(window.document.activeElement, button);

    await openPalette(container);
    assert.ok(container.querySelector("#sidebar-search-palette"));
    await rerender({ sidebarVisible: false });
    assert.ok(!container.querySelector("#sidebar-search-palette"), "die Palette bleibt offen, wenn die Sidebar schliesst");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Gruppen stehen in Bots→Projekte→Sitzungen→Inhalte-Reihenfolge; Inhalte laden mit aria-busy", async () => {
  storage.clear();
  requests.length = 0;
  const { container, root } = await mount();
  try {
    await openPalette(container);
    await type(container, "alpha");
    let results = container.querySelector("#sidebar-palette-results");
    assert.equal(results.getAttribute("aria-busy"), "true");
    assert.match(results.textContent, /Searching content…/);
    const options = optionsOf(results);
    assert.equal(options.length, 3, "die lokalen Gruppen zeigen nicht Bot, Projekt und Sitzung");
    assert.match(options[0].textContent, /Alpha Bot/);
    assert.match(options[0].textContent, /Alpha helper/);
    assert.match(options[0].textContent, /0 chats/);
    assert.match(options[1].textContent, /alpha/);
    assert.match(options[1].textContent, /~\/alpha/);
    assert.match(options[1].textContent, /1 Sessions/);
    assert.match(options[2].textContent, /alpha session/);
    assert.equal(results.querySelectorAll(".p-group")[0].querySelector(".p-row-title").textContent, "Alpha Bot");
    const firstLabels = labelsOf(results);
    assert.ok(firstLabels[0].includes("Bots"));
    assert.ok(firstLabels[1].includes("Projects"));
    assert.ok(firstLabels[2].includes("Sessions"));
    assert.equal(requests.filter((request) => request.url.includes("/api/sessions/search")).length, 0, "vor dem Entpreller wurde schon gesucht");

    await settle(380);
    results = container.querySelector("#sidebar-palette-results");
    assert.equal(results.getAttribute("aria-busy"), null);
    const labels = labelsOf(results);
    assert.ok(labels[0].includes("Bots"));
    assert.ok(labels[1].includes("Projects"));
    assert.ok(labels[2].includes("Sessions"));
    assert.ok(labels[3].includes("Content matches (1)"));
    assert.match(results.textContent, /alpha content snippet/);
    const contentRow = results.querySelector(".p-content-row");
    assert.ok(contentRow, "die Inhaltszeile fehlt");
    assert.equal(contentRow.getAttribute("title"), "~/alpha");
    assert.match(contentRow.querySelector(".p-content-path").textContent, /~\/alpha/);
    assert.match(contentRow.querySelector(".p-content-snippet").textContent, /alpha content snippet/);
    assert.match(contentRow.querySelector(".p-content-session").textContent, /alpha session/);
    assert.ok(!contentRow.querySelector("mark"));
  } finally {
    await act(async () => root.unmount());
  }
});

test("↑/↓ bewegen mit Wrap, Enter oeffnet die Sitzung, Klick oeffnet den Bot", async () => {
  storage.clear();
  const selected = [];
  const newSessions = [];
  const { container, root } = await mount({
    onSelectSession: (session) => selected.push(session.id),
    onNewSession: (id, cwd) => newSessions.push(cwd),
  });
  try {
    await openPalette(container);
    const input = await type(container, "alpha");
    let results = container.querySelector("#sidebar-palette-results");
    let options = optionsOf(results);
    assert.equal(options[0].getAttribute("aria-selected"), "true");
    assert.equal(input.getAttribute("aria-activedescendant"), "sidebar-palette-opt-0");
    await pressPaletteInput(input, "ArrowDown");
    assert.equal(optionsOf(results)[1].getAttribute("aria-selected"), "true");
    assert.equal(input.getAttribute("aria-activedescendant"), "sidebar-palette-opt-1");
    await pressPaletteInput(input, "ArrowDown");
    assert.equal(optionsOf(results)[2].getAttribute("aria-selected"), "true");
    await pressPaletteInput(input, "ArrowDown");
    assert.equal(optionsOf(results)[0].getAttribute("aria-selected"), "true", "ArrowDown wrapt nicht");
    await pressPaletteInput(input, "ArrowUp");
    assert.equal(optionsOf(results)[2].getAttribute("aria-selected"), "true", "ArrowUp wrapt nicht");
    await pressPaletteInput(input, "Enter");
    await settle(20);
    assert.deepEqual(selected, ["s1"]);
    assert.ok(!container.querySelector("#sidebar-search-palette"));

    await openPalette(container);
    await type(container, "Alpha Bot");
    results = container.querySelector("#sidebar-palette-results");
    options = optionsOf(results);
    assert.equal(options.length, 1);
    await act(async () => { options[0].click(); });
    await settle(20);
    assert.deepEqual(newSessions, [BOT_HOME]);
    assert.ok(!container.querySelector("#sidebar-search-palette"));
  } finally {
    await act(async () => root.unmount());
  }
});

test("Inhalts-Zustaende: Suche leer, keine Treffer, truncated, maskierter Snippet und Fehler", async () => {
  storage.clear();
  requests.length = 0;
  const selected = [];
  const { container, root } = await mount({ onSelectSession: (session) => selected.push(session.id) });
  try {
    // Ein Zeichen: nur lokal, keine Anfrage an die Inhaltssuche.
    await openPalette(container);
    await type(container, "a");
    await settle(380);
    assert.equal(requests.filter((request) => request.url.includes("/api/sessions/search")).length, 0, "ein Zeichen darf nicht suchen");
    assert.ok(optionsOf(container.querySelector("#sidebar-palette-results")).length > 0);
    assert.equal(container.querySelector("#sidebar-search-palette").querySelector(".p-group-label").textContent.includes("Content matches"), false);

    // Zwei Zeichen, leer: Ladezustand, dann leerer Zustand.
    await type(container, "zz");
    let results = container.querySelector("#sidebar-palette-results");
    assert.equal(results.getAttribute("aria-busy"), "true");
    assert.match(results.textContent, /Searching…/);
    assert.match(results.textContent, /Searching content…/);
    await settle(380);
    results = container.querySelector("#sidebar-palette-results");
    assert.match(results.textContent, /No matches/);
    assert.match(results.textContent, /No content matches/);
    assert.equal(results.getAttribute("aria-busy"), null);

    // Truncated + maskierter Snippet; ein Klick waehlt die geladene Session.
    await type(container, "needle");
    await settle(380);
    results = container.querySelector("#sidebar-palette-results");
    assert.match(results.textContent, /Content matches \(1\)/);
    assert.match(results.textContent, /Search limit reached/);
    const contentRow = results.querySelector(".p-content-row");
    assert.ok(contentRow, "die Inhaltszeile fehlt");
    assert.ok(!contentRow.querySelector("mark"), "der Snippet enthaelt ein <mark>-Element");
    assert.ok(!contentRow.querySelector("img"), "der Snippet enthaelt ein <img>-Element");
    assert.match(contentRow.querySelector(".p-content-snippet").textContent, /<mark>needle<\/mark>/);
    await act(async () => { contentRow.click(); });
    await settle(20);
    assert.deepEqual(selected, ["s1"]);
    assert.ok(!container.querySelector("#sidebar-search-palette"));

    // Fehler bei einer Frage mit lokalen Treffern: lokale Gruppen bleiben.
    await openPalette(container);
    await type(container, "al");
    await settle(380);
    const errorResults = container.querySelector("#sidebar-palette-results");
    assert.match(errorResults.textContent, /The content search failed\. index offline/);
    assert.ok(errorResults.querySelector('[role="alert"]'), "die Fehlerzeile hat keine alert-Rolle");
    const localOptions = optionsOf(errorResults);
    assert.equal(localOptions.length, 3, "die lokalen Treffer verschwinden beim Inhaltsfehler");
    assert.ok(container.querySelector("#sidebar-search-palette"), "die Palette schliesst beim Fehler");
  } finally {
    await act(async () => root.unmount());
  }
});
