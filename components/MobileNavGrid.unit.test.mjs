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
const { MobileNavGrid } = await jiti.import("./MobileNavGrid.tsx");

async function mount(props = {}) {
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => {
    root.render(
      React.createElement(I18nProvider, null,
        React.createElement(MobileNavGrid, {
          open: true,
          activeView: "chat",
          isAdmin: false,
          sessionCwd: null,
          onSelectView: () => {},
          onNewSession: () => {},
          onOpenSettings: () => {},
          onOpenSidebar: () => {},
          ...props,
        })),
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  return { container, root };
}

const cells = (container) => [...container.querySelectorAll(".mobile-nav-cell")];
const labels = (container) => cells(container).map((node) => node.querySelector(".mobile-nav-cell-label")?.textContent);

test("das 3×3-Grid traegt die Ziele in fester Reihenfolge", async () => {
  const { container, root } = await mount({ isAdmin: true, activeView: "projects" });

  const cellLabels = labels(container);
  // 8 globale Ziele + Stats (Admin) + Settings + New + Sidebar = 12? Nein:
  // targets = chat, projects, calendar, scheduled, skills, newsletters,
  // [stats], settings, new = 9 bei Admin; + sidebar = 10. Die Zellen sind
  // ein 3×3-Raster, aber die letzte Zelle (sidebar) wird angehaengt.
  assert.equal(cellLabels.length, 10, "Admin sieht 10 Zellen (9 Ziele + sidebar)");
  assert.equal(cellLabels[0], "Chat");
  assert.equal(cellLabels[1], "Projects");
  assert.ok(cellLabels.includes("Stats"), "Admin sieht Stats");
  assert.ok(cellLabels.includes("Settings"));

  // Die aktive Zelle ist die Projekte-Zelle.
  const active = cells(container).filter((node) => node.classList.contains("is-active"));
  assert.equal(active.length, 1);
  assert.equal(active[0].querySelector(".mobile-nav-cell-label")?.textContent, "Projects");

  await act(async () => { root.unmount(); });
});

test("ohne Admin-Recht fehlt die Stats-Zelle und das neu-Ziel ist ohne cwd gesperrt", async () => {
  const { container, root } = await mount({ isAdmin: false, sessionCwd: null });

  const cellLabels = labels(container);
  assert.ok(!cellLabels.includes("Stats"), "Stats darf ohne Admin-Recht nicht da sein");
  // Ohne Admin: chat, projects, calendar, scheduled, skills, newsletters,
  // settings, new = 8 + sidebar = 9.
  assert.equal(cellLabels.length, 9, "ohne Admin bleiben 9 Zellen");

  // "New session" ist ohne sessionCwd deaktiviert.
  const newCell = cells(container).find((node) => node.querySelector(".mobile-nav-cell-label")?.textContent === "New session");
  assert.ok(newCell, "die Neu-Zelle fehlt");
  assert.equal(newCell.disabled, true, "Neu ist ohne cwd gesperrt");

  await act(async () => { root.unmount(); });
});

test("mit sessionCwd ist die Neu-Zelle aktivierbar", async () => {
  const { container, root } = await mount({ isAdmin: false, sessionCwd: "/tmp/x" });
  const newCell = cells(container).find((node) => node.querySelector(".mobile-nav-cell-label")?.textContent === "New session");
  assert.ok(newCell);
  assert.equal(newCell.disabled, false, "Neu ist mit cwd nicht gesperrt");
  await act(async () => { root.unmount(); });
});

test("die Zellen rufen die Handler auf", async () => {
  const calls = [];
  const { container, root } = await mount({
    isAdmin: true,
    sessionCwd: "/tmp/x",
    onSelectView: (view) => calls.push(["view", view]),
    onNewSession: () => calls.push(["new"]),
    onOpenSettings: () => calls.push(["settings"]),
    onOpenSidebar: () => calls.push(["sidebar"]),
  });

  // Jede Zelle anklicken — deckt alle target-onClick-Handler ab.
  const all = cells(container);
  assert.ok(all.length >= 9, "es gibt mindestens 9 Zellen");
  for (const cell of all) {
    await act(async () => { cell.click(); });
  }

  // Die View-Handler wurden fuer die View-Zellen aufgerufen.
  const views = calls.filter((c) => c[0] === "view").map((c) => c[1]);
  assert.ok(views.includes("projects"), "projects wurde nicht aufgerufen");
  assert.ok(views.includes("calendar"), "calendar wurde nicht aufgerufen");
  assert.ok(views.includes("scheduled"), "scheduled wurde nicht aufgerufen");
  assert.ok(views.includes("skills"), "skills wurde nicht aufgerufen");
  assert.ok(views.includes("newsletters"), "newsletters wurde nicht aufgerufen");
  assert.ok(views.includes("stats"), "stats wurde nicht aufgerufen");
  assert.ok(calls.some((c) => c[0] === "new"), "new wurde nicht aufgerufen");
  assert.ok(calls.some((c) => c[0] === "settings"), "settings wurde nicht aufgerufen");
  assert.ok(calls.some((c) => c[0] === "sidebar"), "sidebar wurde nicht aufgerufen");

  await act(async () => { root.unmount(); });
});