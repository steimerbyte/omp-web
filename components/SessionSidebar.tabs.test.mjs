import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as linkedom from "linkedom";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

/**
 * Werkhalle S6: mobile `c-tabs` und fester Explorer-Kopf.
 * Desktop zeigt beide Panes untereinander (Tabs `display: none`); mobil
 * wechselt der Tab die sichtbare Pane, ohne den Explorer zu demontieren.
 * Der Explorer-Kopf hat keinen Kollaps mehr: `aria-expanded="true"` bleibt.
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

const navigator = { languages: ["en-US"], language: "en-US", userAgent: "harness" };
const storage = new Map();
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

window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return { top: 0, left: 0, right: 300, bottom: 400, width: 300, height: 400, x: 0, y: 0 };
};
Object.defineProperty(window.Element.prototype, "clientHeight", { configurable: true, get: () => 400 });
Object.defineProperty(window.Element.prototype, "scrollHeight", { configurable: true, get: () => 400 });
Object.defineProperty(window.Element.prototype, "scrollTop", { configurable: true, get: () => 0, set: () => {} });
window.Element.prototype.scrollIntoView = function scrollIntoView() {};

let activeElement = window.document.body;
Object.defineProperty(window.document, "activeElement", { configurable: true, get: () => activeElement });
function focusElement(element) { activeElement = element; }
window.HTMLElement.prototype.focus = function focus() { focusElement(this); };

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
installGlobal("requestAnimationFrame", () => 0);
installGlobal("cancelAnimationFrame", () => {});
installGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
installGlobal("MutationObserver", class { observe() {} disconnect() {} takeRecords() { return []; } });
installGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
if (!globalThis.customElements) {
  globalThis.customElements = { get: () => undefined, define: () => {}, whenDefined: () => Promise.resolve(), upgrade: () => {} };
}
window.innerWidth = 1024;
window.innerHeight = 768;
window.matchMedia = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {} });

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

const CWD = "/home/alice/work";
const SESSION = {
  id: "s1",
  path: "/tmp/s1.jsonl",
  cwd: CWD,
  projectRoot: CWD,
  created: "2026-01-01T00:00:00Z",
  modified: "2026-10-01T00:00:00Z",
  messageCount: 2,
  firstMessage: "hello there",
  parentSession: null,
  name: null,
  transient: false,
};
const PAGE = {
  entries: [{ name: "notes.txt", isDir: false, size: 1536, modified: "" }],
  path: CWD,
  parentPath: "/home/alice",
  ancestors: ["/", "/home/alice"],
};

let requests = [];
function json(body) {
  return { ok: true, status: 200, json: async () => body };
}
globalThis.fetch = async (input) => {
  const url = String(input);
  requests.push(url);
  if (url.startsWith("/api/bots")) return json({ bots: [], exists: false });
  if (url.startsWith("/api/sessions?archived=1")) return json({ sessions: [] });
  if (url.startsWith("/api/sessions")) return json({ sessions: [SESSION] });
  if (url.startsWith("/api/agent/running")) return json({ runningSessionIds: [] });
  if (url.startsWith("/api/updates")) return json({ updateAvailable: false });
  if (url.startsWith("/api/worktrees")) return json({ error: "not a git repository" });
  if (url.startsWith("/api/home")) return json({ home: "/home/alice" });
  if (url.includes("/api/git/status")) return json({ isGitRepository: true, repositoryRoot: CWD, files: [], additions: 0, deletions: 0 });
  if (url.includes("type=list")) return json(PAGE);
  return json({});
};

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { SessionSidebar } = await jiti.import("./SessionSidebar.tsx");
const globalsCss = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

const settle = (ms = 40) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

async function mount() {
  storage.clear();
  requests = [];
  activeElement = window.document.body;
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
          selectedCwd: CWD,
        })),
    );
  });
  await settle(80);
  return { container, root };
}

function keydown(target, key) {
  const event = new window.Event("keydown", { bubbles: true, cancelable: true });
  for (const [name, value] of Object.entries({ key, ctrlKey: false, metaKey: false, altKey: false })) {
    Object.defineProperty(event, name, { value, configurable: true });
  }
  target.dispatchEvent(event);
  return event;
}

test("Tab-Leiste: Reihenfolge, Rollen, aria-controls und Startzustand", async () => {
  const { container, root } = await mount();
  try {
    const tablist = container.querySelector(".c-tabs");
    assert.ok(tablist, "die c-tabs-Leiste fehlt");
    assert.equal(tablist.getAttribute("role"), "tablist");
    assert.equal(tablist.getAttribute("aria-label"), "Sections");
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    assert.equal(tabs.length, 2, "C hat genau zwei Tabs");
    assert.deepEqual(tabs.map((tab) => tab.id), ["sidebar-tab-chats", "sidebar-tab-files"]);
    assert.deepEqual(tabs.map((tab) => tab.dataset.tab), ["chats", "files"]);
    assert.deepEqual(tabs.map((tab) => tab.textContent), ["Chats", "Files"]);
    assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-controls")), ["c-pane-sessions", "explorer-pane"]);
    for (const tab of tabs) {
      const target = container.querySelector(`#${tab.getAttribute("aria-controls")}`);
      assert.ok(target, `aria-controls=${tab.getAttribute("aria-controls")} zeigt auf kein Element`);
    }

    assert.equal(tabs[0].getAttribute("aria-selected"), "true");
    assert.equal(tabs[0].getAttribute("tabindex"), "0");
    assert.equal(tabs[1].getAttribute("aria-selected"), "false");
    assert.equal(tabs[1].getAttribute("tabindex"), "-1");
    const panes = container.querySelector(".c-panes");
    assert.equal(panes.getAttribute("data-tab"), "chats");
    assert.equal(panes.children[0].id, "c-pane-sessions");
    assert.equal(panes.children[1].className, "h-splitter");
    assert.equal(panes.children[2].id, "explorer-pane");
    assert.equal(container.querySelector('[data-testid="sidebar-scroll"]').id, "c-pane-sessions");

    // Beide Panes sind im DOM; auf dem Desktop stehen sie untereinander.
    assert.ok(container.querySelector(".c-pane-sessions"));
    assert.ok(container.querySelector(".explorer-c"));
    assert.ok(container.querySelector("#explorer-tree-pane [role='treeitem']"), "der Datei-Baum ist nicht gerendert");
    const footer = container.querySelector(".sidebar-footer-stack");
    assert.ok(footer, "der Footer-Stack fehlt");
    assert.equal(panes.contains(footer), false, "der Footer-Stack steht in .c-panes");
    assert.equal(tablist.parentElement, panes.parentElement, "die Tab-Leiste steht neben, nicht in .c-panes");
    const siblings = [...tablist.parentElement.children];
    assert.ok(siblings.indexOf(tablist) < siblings.indexOf(panes), "die Tab-Leiste steht nicht vor .c-panes");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Klick wechselt den Tab, ohne den Explorer zu demontieren", async () => {
  const { container, root } = await mount();
  try {
    const tablist = container.querySelector(".c-tabs");
    const chats = tablist.querySelector("#sidebar-tab-chats");
    const files = tablist.querySelector("#sidebar-tab-files");
    const panes = container.querySelector(".c-panes");
    const explorerRoot = container.querySelector("#explorer-tree-pane").firstElementChild;
    assert.ok(explorerRoot, "der Explorer-Wrapper fehlt");
    const listCallsBefore = requests.filter((url) => url.includes("type=list")).length;
    assert.ok(listCallsBefore > 0, "der Explorer hat nie geladen");

    await act(async () => { files.click(); });
    assert.equal(panes.getAttribute("data-tab"), "files");
    assert.equal(files.getAttribute("aria-selected"), "true");
    assert.equal(files.getAttribute("tabindex"), "0");
    assert.equal(chats.getAttribute("aria-selected"), "false");
    assert.equal(chats.getAttribute("tabindex"), "-1");
    assert.equal(container.querySelector("#explorer-tree-pane").firstElementChild, explorerRoot, "der Explorer wurde beim Tab-Wechsel neu gemountet");

    await settle(60);
    const listCallsAfter = requests.filter((url) => url.includes("type=list")).length;
    assert.equal(listCallsAfter, listCallsBefore, "der Tab-Wechsel loest einen Explorer-Reload aus");

    await act(async () => { chats.click(); });
    assert.equal(panes.getAttribute("data-tab"), "chats");
    assert.equal(chats.getAttribute("aria-selected"), "true");
    assert.equal(container.querySelector("#explorer-tree-pane").firstElementChild, explorerRoot, "der Explorer wurde beim Zurueckwechseln neu gemountet");
    assert.equal(requests.filter((url) => url.includes("type=list")).length, listCallsBefore);
  } finally {
    await act(async () => root.unmount());
  }
});

test("Pfeiltasten wechseln Tab und Fokus; Home/End springen an die Enden", async () => {
  const { container, root } = await mount();
  try {
    const tablist = container.querySelector(".c-tabs");
    const chats = tablist.querySelector("#sidebar-tab-chats");
    const files = tablist.querySelector("#sidebar-tab-files");
    const panes = container.querySelector(".c-panes");

    chats.focus();
    assert.equal(window.document.activeElement, chats);
    const press = async (target, key) => {
      let event;
      await act(async () => { event = keydown(target, key); });
      return event;
    };

    let event = await press(chats, "ArrowRight");
    assert.equal(event.defaultPrevented, true, "ArrowRight muss den Fokuswechsel abfangen");
    assert.equal(panes.getAttribute("data-tab"), "files");
    assert.equal(files.getAttribute("aria-selected"), "true");
    assert.equal(files.getAttribute("tabindex"), "0");
    assert.equal(chats.getAttribute("tabindex"), "-1");
    assert.equal(window.document.activeElement, files, "der Fokus steht nicht auf dem neuen Tab");

    event = await press(files, "ArrowRight");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.getAttribute("data-tab"), "chats", "zwei Tabs: rechts laeuft zyklisch");
    assert.equal(window.document.activeElement, chats);

    event = await press(chats, "ArrowLeft");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.getAttribute("data-tab"), "files");
    assert.equal(window.document.activeElement, files);

    event = await press(files, "Home");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.getAttribute("data-tab"), "chats");
    assert.equal(window.document.activeElement, chats);

    event = await press(chats, "End");
    assert.equal(event.defaultPrevented, true);
    assert.equal(panes.getAttribute("data-tab"), "files");
    assert.equal(window.document.activeElement, files);

    event = await press(files, "a");
    assert.equal(event.defaultPrevented, false, "fremde Tasten werden nicht abgefangen");
    assert.equal(panes.getAttribute("data-tab"), "files");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Explorer-Kopf: kein Kollaps, Klick wechselt den Tab nicht, Baum bleibt", async () => {
  const { container, root } = await mount();
  try {
    const tablist = container.querySelector(".c-tabs");
    const chats = tablist.querySelector("#sidebar-tab-chats");
    const files = tablist.querySelector("#sidebar-tab-files");
    const panes = container.querySelector(".c-panes");
    const head = container.querySelector(".explorer-head");
    assert.ok(head, "der Explorer-Kopf fehlt");
    const headMain = head.querySelector(".explorer-head-main");
    assert.ok(headMain, "der Kopf-Knopf fehlt");
    assert.equal(headMain.tagName, "BUTTON");
    assert.equal(headMain.getAttribute("type"), "button");
    assert.equal(headMain.getAttribute("aria-expanded"), "true");
    assert.equal(headMain.getAttribute("aria-controls"), "explorer-tree-pane");
    assert.ok(container.querySelector("#explorer-tree-pane"), "das aria-controls-Ziel fehlt");
    assert.equal(head.querySelectorAll("button").length, 1, "im Kopf steht kein Kollaps-Knopf mehr");
    assert.equal(container.querySelector('.explorer-head [aria-pressed]'), null, "ein aria-pressed-Knopf ist noch im Kopf");

    const treePane = container.querySelector("#explorer-tree-pane");
    const explorerRoot = treePane.firstElementChild;
    await act(async () => { headMain.click(); });
    await settle(20);
    assert.equal(panes.getAttribute("data-tab"), "chats", "der Kopf-Klick hat den Tab gewechselt");
    assert.equal(chats.getAttribute("aria-selected"), "true");
    assert.equal(files.getAttribute("aria-selected"), "false");
    assert.equal(treePane.firstElementChild, explorerRoot, "der Kopf-Klick hat den Explorer neu gebaut");

    // Auch im Dateien-Tab bleibt der Kopf inert und die Pane offen.
    await act(async () => { files.click(); });
    await act(async () => { headMain.click(); });
    assert.equal(panes.getAttribute("data-tab"), "files");
    assert.equal(headMain.getAttribute("aria-expanded"), "true");
  } finally {
    await act(async () => root.unmount());
  }
});

test("CSS: Desktop versteckt c-tabs, mobil ersetzen Tabs den Splitter", () => {
  const marker = globalsCss.indexOf("/* C mobil: Tabs statt Split-Pane");
  assert.ok(marker > 0, "der mobile C-Block fehlt in globals.css");
  const desktopCss = globalsCss.slice(0, marker);
  const mobileCss = globalsCss.slice(marker);

  assert.match(desktopCss, /\.c-tabs\s*\{\s*display:\s*none;\s*\}/);
  assert.match(mobileCss, /@media \(max-width: 640px\)\s*\{/);
  assert.match(mobileCss, /\.c-tabs\s*\{[^}]*display:\s*flex;[^}]*flex:\s*0 0 46px;[^}]*height:\s*44px;[^}]*box-sizing:\s*content-box;/s);
  assert.match(mobileCss, /\.c-tabs \[role="tab"\]\s*\{[^}]*flex:\s*1 1 0;[^}]*height:\s*100%;/s);
  assert.match(mobileCss, /\.c-tabs \[role="tab"\]\s*\{[^}]*font-family:\s*var\(--font-button\);[^}]*font-size:\s*14px;[^}]*font-weight:\s*400;[^}]*letter-spacing:\s*0;[^}]*text-transform:\s*none;/s);
  assert.match(mobileCss, /\.c-tabs \[role="tab"\]:hover\s*\{[^}]*background:\s*var\(--nt-hover\);[^}]*color:\s*var\(--nt-on-hover\);/s);
  assert.match(mobileCss, /\.c-tabs \[role="tab"\]\[aria-selected="true"\]\s*\{[^}]*background:\s*var\(--nt-primary\);[^}]*color:\s*var\(--nt-on-primary\);[^}]*border-bottom-color:\s*transparent;/s);
  assert.match(mobileCss, /\.c-tabs \[role="tab"\]:focus-visible\s*\{[^}]*outline:\s*none;[^}]*box-shadow:\s*inset 0 0 0 2px var\(--nt-secondary\);/s);
  assert.doesNotMatch(mobileCss, /\.c-tabs \[role="tab"\]::after/, "Tabs brauchen keine Pseudo-Trefferflaeche mehr");
  assert.match(mobileCss, /\.h-splitter\s*\{\s*display:\s*none;\s*\}/);
  assert.match(mobileCss, /\.c-panes\[data-tab="chats"\] \.explorer-c\s*\{\s*display:\s*none;\s*\}/);
  assert.match(mobileCss, /\.c-panes\[data-tab="files"\] \.c-pane-sessions\s*\{\s*display:\s*none;\s*\}/);
  assert.match(mobileCss, /\.c-panes\[data-tab="files"\] \.explorer-c\s*\{[^}]*display:\s*flex;/s);
});

test("Touch-Trefferflaechen: Palette-Esc, Mehr anzeigen, Chat-Ausgabe, Composer-Textarea", async () => {
  const source = await readFile(new URL("../components/SessionSidebar.tsx", import.meta.url), "utf8");
  assert.match(globalsCss, /\.palette-esc\s*\{[^}]*height:\s*44px;[^}]*min-width:\s*44px;[^}]*box-sizing:\s*border-box;/s);
  assert.match(globalsCss, /\.sidebar-show-more\s*\{[^}]*min-height:\s*44px;[^}]*padding:\s*13px 8px !important;/s);
  assert.match(source, /className="sidebar-show-more os-btn os-btn-ghost"/);
  assert.match(globalsCss, /\.chat-session-scroll button\[aria-controls\^="output-"\]\s*\{[^}]*min-height:\s*44px !important;/s);
  assert.match(globalsCss, /textarea\[role="combobox"\]\s*\{[^}]*min-height:\s*44px !important;/s);
});
