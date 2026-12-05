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
const { AppRail } = await jiti.import("./AppRail.tsx");

async function mount(props = {}) {
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => {
    root.render(
      React.createElement(I18nProvider, null,
        React.createElement(AppRail, {
          variant: "desktop",
          activeView: "chat",
          isAdmin: false,
          sessionCwd: null,
          sidebarOpen: true,
          onNewSession: () => {},
          onSelectView: () => {},
          onOpenSettings: () => {},
          ...props,
        })),
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  return { container, root };
}

const buttons = (container) => [...container.querySelectorAll("nav.app-rail button")];
const titles = (container) => buttons(container).map((node) => node.getAttribute("title"));

test("die Randleiste traegt die Ziele in fester Reihenfolge, mit Labels", async () => {
  const { container, root } = await mount({ isAdmin: true, activeView: "projects" });

  assert.deepEqual(titles(container), [
    "Hide sidebar",
    "Select project…",
    "Projects",
    "Kalender öffnen",
    "Open scheduled tasks",
    "Skills",
    "Open newsletters",
    "Stats",
    "Settings",
  ]);

  // `aria-pressed` ist der Zustand der Ansicht — genau der eine Knopf.
  const pressed = buttons(container).filter((node) => node.getAttribute("aria-pressed") === "true");
  assert.deepEqual(pressed.map((node) => node.getAttribute("title")), ["Projects"]);
  assert.equal(buttons(container)[1].disabled, true, "Neue Sitzung ist ohne cwd aktiv");

  await act(async () => { root.unmount(); });
});

test("Stats gibt es nur fuer Admins", async () => {
  const { container, root } = await mount({ isAdmin: false });
  assert.equal(titles(container).includes("Stats"), false, "der Statistik-Knopf steht auch fuer ein Nicht-Admin-Konto");
  assert.equal(titles(container).at(-1), "Settings");
  await act(async () => { root.unmount(); });
});

test("Neue Sitzung ist ohne cwd deaktiviert und mit cwd bedienbar", async () => {
  const opened = [];
  const first = await mount({ sessionCwd: null });
  const disabled = buttons(first.container)[1];
  assert.equal(disabled.disabled, true);
  assert.equal(disabled.getAttribute("title"), "Select project…");
  await act(async () => { first.root.unmount(); });

  const second = await mount({ sessionCwd: "/home/alice/work", onNewSession: () => opened.push("new") });
  const enabled = buttons(second.container)[1];
  assert.equal(enabled.disabled, false);
  assert.equal(enabled.getAttribute("title"), "New session in /home/alice/work");
  await act(async () => { enabled.click(); });
  assert.deepEqual(opened, ["new"]);
  await act(async () => { second.root.unmount(); });
});

test("die Schubfach-Variante hat keinen Seitenleisten-Schalter", async () => {
  const { container, root } = await mount({ variant: "drawer" });
  assert.equal(titles(container).includes("Hide sidebar"), false, "der Schalter steht auch in der Schubfach-Zeile");
  assert.equal(container.querySelector("nav").className, "app-rail app-rail--drawer");
  await act(async () => { root.unmount(); });
});

test("jedes Ziel ruft seinen eigenen Handler", async () => {
  const calls = [];
  const { container, root } = await mount({
    sessionCwd: "/home/alice/work",
    isAdmin: true,
    onToggleSidebar: () => calls.push("toggle"),
    onNewSession: () => calls.push("new"),
    onSelectView: (view) => calls.push(view),
    onOpenSettings: () => calls.push("settings"),
  });

  const labels = [
    "Hide sidebar",
    "New session in /home/alice/work",
    "Projects",
    "Kalender öffnen",
    "Open scheduled tasks",
    "Skills",
    "Open newsletters",
    "Stats",
    "Settings",
  ];
  for (const label of labels) {
    const button = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === label);
    assert.ok(button, `der Knopf ${label} fehlt`);
    await act(async () => { button.click(); });
  }

  assert.deepEqual(calls, [
    "toggle",
    "new",
    "projects",
    "calendar",
    "scheduled",
    "skills",
    "newsletters",
    "stats",
    "settings",
  ]);
  await act(async () => { root.unmount(); });
});
