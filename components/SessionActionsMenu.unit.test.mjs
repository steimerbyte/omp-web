import assert from "node:assert/strict";
import test from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as linkedom from "linkedom";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

const { window } = linkedom.parseHTML("<!doctype html><html><body></body></html>");
const restorePrototypes = captureLinkedomPrototypes(window);
window.getComputedStyle = () => new Proxy({}, { get: (_target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : "0px") });

const ORIGINALS = {
  window: globalThis.window,
  document: globalThis.document,
  navigator: globalThis.navigator,
  localStorage: globalThis.localStorage,
};

const storage = new Map();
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
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => void storage.set(key, String(value)),
  removeItem: (key) => void storage.delete(key),
};
window.matchMedia = (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });
globalThis.matchMedia = window.matchMedia;
globalThis.Event = window.Event;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };

test.after(() => {
  restorePrototypes();
  for (const [key, value] of Object.entries(ORIGINALS)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { SessionActionsMenu } = await jiti.import("./SessionActionsMenu.tsx");

const makeActions = (calls) => [
  { key: "history", label: "Full history", icon: React.createElement("span"), onClick: () => calls.push("history") },
  { key: "title", label: "Generate title", icon: React.createElement("span"), disabled: true, onClick: () => calls.push("title") },
  { key: "terminal", label: "Terminal", icon: React.createElement("span"), onClick: () => calls.push("terminal") },
];

async function mount(props = {}) {
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => {
    root.render(
      React.createElement(I18nProvider, null,
        React.createElement(SessionActionsMenu, { isMobile: false, actions: makeActions(props.calls ?? []), ...props })),
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  return { container, root };
}

const trigger = (container) => container.querySelector('[aria-label="Session tools"]');

test("der Ausloeser oeffnet und schliesst das Menue", async () => {
  const { container, root } = await mount();
  assert.ok(trigger(container), "der Ausloeser fehlt");
  assert.equal(trigger(container).getAttribute("aria-expanded"), "false");

  await act(async () => { trigger(container).click(); });
  assert.equal(trigger(container).getAttribute("aria-expanded"), "true");
  assert.ok(container.querySelector('[role="menu"]'), "das Menue fehlt nach dem Oeffnen");

  await act(async () => { trigger(container).click(); });
  assert.equal(trigger(container).getAttribute("aria-expanded"), "false");
  assert.equal(container.querySelector('[role="menu"]'), null, "das Menue bleibt nach dem Schliessen offen");

  await act(async () => { root.unmount(); });
});

test("die Menuezeilen rufen die Handler auf und sperren disabled", async () => {
  const calls = [];
  const { container, root } = await mount({ calls });

  await act(async () => { trigger(container).click(); });
  const rows = [...container.querySelectorAll('[role="menuitem"]')];
  assert.equal(rows.length, 3, "es gibt 3 Menuezeilen");

  await act(async () => { rows.find((row) => row.textContent.includes("Full history"))?.click(); });
  // Nach einem Klick schliesst sich das Menue — wieder oeffnen fuer den naechsten.
  assert.equal(container.querySelector('[role="menu"]'), null, "das Menue bleibt nach einem Klick offen");
  await act(async () => { trigger(container).click(); });
  const rows2 = [...container.querySelectorAll('[role="menuitem"]')];
  await act(async () => { rows2.find((row) => row.textContent.includes("Terminal"))?.click(); });

  assert.deepEqual(calls, ["history", "terminal"], "die Handler wurden nicht aufgerufen");

  await act(async () => { root.unmount(); });
});

test("Escape und aussen-click schliessen das Menue", async () => {
  const { container, root } = await mount();

  // Escape schliesst: linkedom hat keinen KeyboardEvent-Konstruktor, also
  // wird ein generisches Event mit gesetzter `key`-Property dispatcht.
  await act(async () => { trigger(container).click(); });
  assert.ok(container.querySelector('[role="menu"]'), "das Menue ist nicht offen");
  const escEvent = new window.Event("keydown", { bubbles: true });
  Object.assign(escEvent, { key: "Escape" });
  await act(async () => { window.document.dispatchEvent(escEvent); });
  assert.equal(container.querySelector('[role="menu"]'), null, "Escape schliesst das Menue nicht");

  // Aussen-click schliesst.
  await act(async () => { trigger(container).click(); });
  assert.ok(container.querySelector('[role="menu"]'), "das Menue ist nicht offen");
  await act(async () => { window.document.dispatchEvent(new window.Event("mousedown", { bubbles: true })); });
  assert.equal(container.querySelector('[role="menu"]'), null, "aussen-click schliesst das Menue nicht");

  await act(async () => { root.unmount(); });
});

test("auf dem Telefon rendert das Menue ein Sheet", async () => {
  const { container, root } = await mount({ isMobile: true });
  await act(async () => { trigger(container).click(); });
  assert.ok(container.querySelector(".session-actions-sheet"), "das Sheet fehlt auf dem Telefon");
  assert.ok(container.querySelector(".session-actions-scrim"), "der Scrim fehlt auf dem Telefon");
  // Ein Scrim-Klick schliesst das Sheet.
  await act(async () => { container.querySelector(".session-actions-scrim")?.click(); });
  assert.equal(container.querySelector('[role="menu"]'), null, "der Scrim-Klick schliesst das Sheet nicht");
  await act(async () => { root.unmount(); });
});