import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const visibleLabels = (container) => [...container.querySelectorAll(".app-rail-label")].map((node) => node.textContent);
const buttonByTitle = (container, title) => buttons(container).find((node) => node.getAttribute("title") === title);
const groupsOf = (container) => [...container.querySelector("nav.app-rail").children]
  .filter((node) => node.tagName === "NAV" && node.classList.contains("app-rail-group"));

test("die Rail traegt Brand, Neu-Platte, zwei Gruppen und sichtbare Title-Case-Labels", async () => {
  const { container, root } = await mount({ isAdmin: true, activeView: "projects" });

  const rail = container.querySelector("nav.app-rail");
  assert.ok(rail, "die Rail fehlt");
  assert.equal(rail.getAttribute("aria-label"), "Main navigation");

  const brand = rail.querySelector(".app-rail-brand");
  assert.equal(brand.textContent, "π");
  assert.equal(brand.getAttribute("aria-hidden"), "true");

  const children = [...rail.children];
  assert.equal(children[0].className, "app-rail-brand");
  assert.equal(children[1].tagName, "BUTTON");
  assert.ok(children[1].classList.contains("app-rail-new"));
  assert.equal(children[2].className, "app-rail-sep");
  assert.equal(children[2].getAttribute("aria-hidden"), "true");
  assert.equal(children[3].tagName, "NAV");
  assert.ok(children[3].classList.contains("app-rail-group"));
  assert.equal(children[4].className, "app-rail-spacer");
  assert.equal(children[5].className, "app-rail-sep");
  assert.equal(children[5].getAttribute("aria-hidden"), "true");
  assert.equal(children[6].tagName, "NAV");
  assert.ok(children[6].classList.contains("app-rail-group"));

  const [work, system] = groupsOf(container);
  assert.equal(work.getAttribute("aria-label"), "Work");
  assert.equal(system.getAttribute("aria-label"), "System");

  assert.deepEqual(visibleLabels(container), [
    "New",
    "Projects",
    "Calendar",
    "Scheduled",
    "Skills",
    "Newsletters",
    "Stats",
    "Settings",
    "Sidebar",
  ]);

  // Sichtbare Labels sind Title Case, die aria-labels behalten die Bestand-Keys.
  assert.deepEqual(titles(container), [
    "Select project…",
    "Projects",
    "Kalender öffnen",
    "Open scheduled tasks",
    "Skills",
    "Open newsletters",
    "Stats",
    "Settings",
    "Hide sidebar",
  ]);
  for (const button of buttons(container)) {
    assert.equal(button.getAttribute("aria-label"), button.getAttribute("title"));
  }

  const workLabels = [...work.querySelectorAll(".app-rail-label")].map((node) => node.textContent);
  const systemLabels = [...system.querySelectorAll(".app-rail-label")].map((node) => node.textContent);
  assert.deepEqual(workLabels, ["Projects", "Calendar", "Scheduled", "Skills", "Newsletters"]);
  assert.deepEqual(systemLabels, ["Stats", "Settings", "Sidebar"]);
  assert.equal(system.lastElementChild.getAttribute("aria-controls"), "session-sidebar", "Toggle ist das letzte Element der System-Gruppe");

  // aria-pressed nur auf Views, aktiv nur bei der aktuellen Ansicht.
  const pressed = buttons(container).filter((node) => node.getAttribute("aria-pressed") === "true");
  assert.deepEqual(pressed.map((node) => node.getAttribute("title")), ["Projects"]);
  const current = buttons(container).filter((node) => node.getAttribute("aria-current") === "page");
  assert.deepEqual(current.map((node) => node.getAttribute("title")), ["Projects"]);
  const active = buttons(container).filter((node) => node.classList.contains("is-active"));
  assert.deepEqual(active.map((node) => node.getAttribute("title")), ["Projects"]);

  const calendar = buttonByTitle(container, "Kalender öffnen");
  assert.equal(calendar.getAttribute("aria-pressed"), "false");
  assert.equal(calendar.hasAttribute("aria-current"), false);
  for (const title of ["Select project…", "Settings", "Hide sidebar"]) {
    const button = buttonByTitle(container, title);
    assert.equal(button.hasAttribute("aria-pressed"), false, `${title} darf kein aria-pressed tragen`);
    assert.equal(button.hasAttribute("aria-current"), false, `${title} darf kein aria-current tragen`);
  }

  await act(async () => { root.unmount(); });
});

test("18-px-Neu-Icon, 20-px-Icons und Label-Spans", async () => {
  const { container, root } = await mount({ sessionCwd: "/home/alice/work" });
  for (const button of buttons(container)) {
    const labels = button.querySelectorAll(".app-rail-label");
    assert.equal(labels.length, 1, "jeder Rail-Knopf traegt genau ein sichtbares Label");
    const icon = button.querySelector("svg");
    assert.ok(icon, "jeder Rail-Knopf traegt ein Icon");
    const iconWrap = icon.closest('[aria-hidden="true"]');
    assert.ok(iconWrap, "das Icon muss aria-hidden sein");
    if (button.classList.contains("app-rail-new")) {
      assert.equal(icon.getAttribute("width"), "18");
      assert.equal(icon.getAttribute("height"), "18");
    } else {
      assert.equal(icon.getAttribute("width"), "20");
      assert.equal(icon.getAttribute("height"), "20");
    }
    assert.notEqual(icon.getAttribute("width"), "16");
  }
  await act(async () => { root.unmount(); });
});

test("Stats gibt es nur fuer Admins, die System-Gruppe bleibt", async () => {
  const nonAdmin = await mount({ isAdmin: false });
  assert.equal(titles(nonAdmin.container).includes("Stats"), false, "der Statistik-Knopf steht auch fuer ein Nicht-Admin-Konto");
  const nonAdminSystem = groupsOf(nonAdmin.container)[1];
  assert.deepEqual(
    [...nonAdminSystem.querySelectorAll(".app-rail-label")].map((node) => node.textContent),
    ["Settings", "Sidebar"],
  );
  assert.equal(nonAdminSystem.lastElementChild.getAttribute("aria-controls"), "session-sidebar");
  await act(async () => { nonAdmin.root.unmount(); });

  const admin = await mount({ isAdmin: true });
  const adminSystem = groupsOf(admin.container)[1];
  assert.deepEqual(
    [...adminSystem.querySelectorAll(".app-rail-label")].map((node) => node.textContent),
    ["Stats", "Settings", "Sidebar"],
  );
  assert.equal(adminSystem.lastElementChild.getAttribute("aria-controls"), "session-sidebar");
  await act(async () => { admin.root.unmount(); });
});

test("Neue Sitzung ist ohne cwd deaktiviert und mit cwd bedienbar", async () => {
  const first = await mount({ sessionCwd: null });
  const disabled = buttonByTitle(first.container, "Select project…");
  assert.ok(disabled);
  assert.ok(disabled.classList.contains("app-rail-new"));
  assert.equal(disabled.disabled, true);
  assert.equal(disabled.getAttribute("aria-label"), "Select project…");
  await act(async () => { first.root.unmount(); });

  const opened = [];
  const second = await mount({ sessionCwd: "/home/alice/work", onNewSession: () => opened.push("new") });
  const enabled = buttonByTitle(second.container, "New session in /home/alice/work");
  assert.ok(enabled);
  assert.equal(enabled.disabled, false);
  assert.equal(enabled.getAttribute("aria-label"), "New session in /home/alice/work");
  await act(async () => { enabled.click(); });
  assert.deepEqual(opened, ["new"]);
  await act(async () => { second.root.unmount(); });
});

test("der Seitenleisten-Schalter ist zuletzt und traegt aria-expanded/aria-controls", async () => {
  const calls = [];
  const open = await mount({ sidebarOpen: true, onToggleSidebar: () => calls.push("toggle") });
  const openToggle = buttonByTitle(open.container, "Hide sidebar");
  assert.ok(openToggle);
  assert.equal(openToggle.getAttribute("aria-expanded"), "true");
  assert.equal(openToggle.getAttribute("aria-controls"), "session-sidebar");
  assert.equal(openToggle.getAttribute("data-sidebar-toggle"), "true");
  assert.equal(openToggle.hasAttribute("aria-pressed"), false);
  assert.equal(openToggle.querySelector(".app-rail-label").textContent, "Sidebar");
  await act(async () => { openToggle.click(); });
  assert.deepEqual(calls, ["toggle"]);
  await act(async () => { open.root.unmount(); });

  const closed = await mount({ sidebarOpen: false });
  const closedToggle = buttonByTitle(closed.container, "Show sidebar");
  assert.ok(closedToggle);
  assert.equal(closedToggle.getAttribute("aria-expanded"), "false");
  assert.equal(closedToggle.getAttribute("aria-controls"), "session-sidebar");
  assert.equal(closedToggle.getAttribute("data-sidebar-toggle"), "true");
  assert.equal(closedToggle.querySelector(".app-rail-label").textContent, "Sidebar");
  await act(async () => { closed.root.unmount(); });
});

test("jedes Ziel ruft seinen eigenen Handler in neuer Reihenfolge", async () => {
  const calls = [];
  const { container, root } = await mount({
    sessionCwd: "/home/alice/work",
    isAdmin: true,
    onToggleSidebar: () => calls.push("toggle"),
    onNewSession: () => calls.push("new"),
    onSelectView: (view) => calls.push(view),
    onOpenSettings: () => calls.push("settings"),
  });

  for (const button of buttons(container)) {
    await act(async () => { button.click(); });
  }

  assert.deepEqual(calls, [
    "new",
    "projects",
    "calendar",
    "scheduled",
    "skills",
    "newsletters",
    "stats",
    "settings",
    "toggle",
  ]);
  await act(async () => { root.unmount(); });
});

test("die Rail hat keine drawer-Variante mehr und genau einen Toggle", async () => {
  const { container, root } = await mount({ isAdmin: true });
  assert.equal(container.querySelector("nav").className, "app-rail");
  assert.equal(container.querySelector(".app-rail--drawer"), null);
  assert.equal(container.querySelectorAll("nav.app-rail").length, 1);
  assert.equal(container.querySelectorAll('[data-sidebar-toggle="true"]').length, 1);
  assert.ok(buttonByTitle(container, "Hide sidebar"), "die Rail behaelt ihren Toggle");
  await act(async () => { root.unmount(); });
});

test("globals.css: 72-px-Rail, kein z-index, Label ohne text-transform: uppercase", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const railRule = /\.app-rail\s*\{([^}]*)\}/.exec(css);
  assert.ok(railRule, ".app-rail fehlt in globals.css");
  assert.match(railRule[1], /flex:\s*0 0 var\(--rail-w\)/);
  assert.match(railRule[1], /width:\s*var\(--rail-w\)/);
  assert.doesNotMatch(railRule[1], /z-index\s*:/);

  const labelRule = /\.app-rail-label\s*\{([^}]*)\}/.exec(css);
  assert.ok(labelRule, ".app-rail-label fehlt in globals.css");
  assert.doesNotMatch(labelRule[1], /text-transform\s*:\s*uppercase/i);
  assert.match(labelRule[1], /font-size:\s*9px/);
  assert.match(labelRule[1], /white-space:\s*nowrap/);

  assert.match(css, /@media \(max-width: 640px\) \{\s*\.app-rail \{\s*display: none;/);
});

test("Noctalia-Rail: tonale Aktivflaeche, Mono-Label, Trefferflaeche >= 44 px, Tokens", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const railRule = /\.app-rail\s*\{([^}]*)\}/.exec(css);
  assert.ok(railRule, ".app-rail fehlt in globals.css");
  assert.match(railRule[1], /background:\s*var\(--bg-panel\)/, "Tonal ueber Token");
  assert.match(railRule[1], /border-right:\s*1px solid var\(--border\)/);

  const buttonRule = /\.app-rail-button\s*\{([^}]*)\}/.exec(css);
  assert.ok(buttonRule, ".app-rail-button fehlt in globals.css");
  assert.match(buttonRule[1], /width:\s*var\(--rail-w\)/);
  assert.match(buttonRule[1], /min-height:\s*64px/, "Rail-Trefferflaeche bleibt >= 44x44");
  assert.match(css, /\.app-rail-button\.app-rail-new\s*\{[\s\S]*?width:\s*64px;[\s\S]*?height:\s*64px;/);

  const activeRule = /\.app-rail-button\.is-active[^{]*\{([^}]*)\}/.exec(css);
  assert.ok(activeRule, "die Aktiv-Regel der Rail fehlt");
  assert.match(activeRule[1], /background(?:-color)?:\s*var\(--accent-soft\)/, "tonale Akzentflaeche");
  assert.match(activeRule[1], /color:\s*var\(--accent-text\)/);
  assert.doesNotMatch(activeRule[1], /box-shadow:\s*inset 3px/, "keine Aktivkante mehr");
  assert.doesNotMatch(activeRule[1], /border-left/, "keine linke Akzentkante mehr");

  const labelRule = /\.app-rail-label\s*\{([^}]*)\}/.exec(css);
  assert.ok(labelRule, ".app-rail-label fehlt in globals.css");
  assert.match(labelRule[1], /font-family:\s*var\(--font-mono\)/, "Mono-Label");
});
