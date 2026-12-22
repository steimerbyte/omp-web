import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as linkedom from "linkedom";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

const { window } = linkedom.parseHTML('<!doctype html><html><body><div id="root"></div></body></html>');
const restorePrototypes = captureLinkedomPrototypes(window);
window.getComputedStyle = () => new Proxy({}, { get: (_target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : "0px") });
window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return { top: 0, left: 0, right: 120, bottom: 20, width: 120, height: 20, x: 0, y: 0 };
};
window.HTMLElement.prototype.focus = function focus() {};

const ORIGINALS = {
  window: globalThis.window,
  document: globalThis.document,
  navigator: globalThis.navigator,
  localStorage: globalThis.localStorage,
  fetch: globalThis.fetch,
  Event: globalThis.Event,
  CustomEvent: globalThis.CustomEvent,
  FocusEvent: globalThis.FocusEvent,
  KeyboardEvent: globalThis.KeyboardEvent,
  MouseEvent: globalThis.MouseEvent,
  PointerEvent: globalThis.PointerEvent,
  NodeFilter: globalThis.NodeFilter,
  Element: globalThis.Element,
  HTMLElement: globalThis.HTMLElement,
  Node: globalThis.Node,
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
// Radix erzeugt Focus-, Pointer- und Custom-Events; nativ sind deren Felder
// readonly und linkedoms `dispatchEvent` schreibt sie. Also die linkedom-
// Klassen global setzen, nicht nur `Event`.
for (const name of ["Event", "CustomEvent", "FocusEvent", "KeyboardEvent", "MouseEvent", "PointerEvent", "NodeFilter", "Element", "HTMLElement", "Node"]) {
  if (window[name]) globalThis[name] = window[name];
}
// `NodeFilter` haengt in linkedom am Modul, nicht am Fenster.
if (!globalThis.NodeFilter && linkedom.NodeFilter) globalThis.NodeFilter = linkedom.NodeFilter;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };

test.after(() => {
  restorePrototypes();
  for (const [key, value] of Object.entries(ORIGINALS)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { BotsSection } = await jiti.import("./BotsSection.tsx");

const HOME = "/home/alice/bots/researcher";
const BOT = {
  id: "b1",
  name: "Researcher",
  slug: "researcher",
  purpose: "Reads sources and writes notes",
  workspace: null,
  model: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  homePath: HOME,
};
const OTHER_BOT = { ...BOT, id: "b2", name: "Editor", slug: "editor", purpose: "Edits drafts", homePath: "/home/alice/bots/editor" };
const CHAT = {
  id: "c1",
  path: "/tmp/c1.jsonl",
  cwd: HOME,
  projectRoot: HOME,
  created: "2026-01-01T00:00:00.000Z",
  modified: "2026-01-03T00:00:00.000Z",
  messageCount: 1,
  firstMessage: "hello bot",
  name: "Bot chat",
};

const requests = [];
let botsAnswer = { bots: [BOT, OTHER_BOT], exists: true };
let created = null;
/** Ein Test kann Antworten je Methode/Pfad ersetzen; `null` heisst Standard. */
let route = null;
globalThis.fetch = async (url, init = {}) => {
  requests.push({ url: String(url), method: init.method ?? "GET", body: init.body });
  if (route) {
    const overridden = await route(String(url), init);
    if (overridden) return overridden;
  }
  if (String(url) === "/api/bots" && (init.method ?? "GET") === "GET") {
    return { ok: true, status: 200, json: async () => botsAnswer };
  }
  if (String(url) === "/api/bots" && init.method === "POST") {
    created = { ...BOT, ...JSON.parse(init.body), id: "b3", slug: "new", homePath: "/home/alice/bots/new", createdAt: "2026-01-04T00:00:00.000Z", updatedAt: "2026-01-04T00:00:00.000Z" };
    return { ok: true, status: 201, json: async () => created };
  }
  return { ok: true, status: 200, json: async () => ({}) };
};

const settle = async (ms = 40) => {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
};

async function mount(props = {}) {
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => {
    root.render(
      React.createElement(I18nProvider, null,
        React.createElement(BotsSection, {
          sessions: [CHAT],
          onSelectSession: () => {},
          onNewSession: () => {},
          ...props,
        })),
    );
  });
  await settle();
  return { container, root };
}

test("die Zeilen kommen aus GET /api/bots, mit Zweck und Chat-Zahl", async () => {
  requests.length = 0;
  botsAnswer = { bots: [BOT, OTHER_BOT], exists: true };
  const { container, root } = await mount();

  assert.equal(requests.filter((request) => request.url === "/api/bots" && request.method === "GET").length, 1);
  assert.match(container.textContent, /Researcher/);
  assert.match(container.textContent, /Reads sources and writes notes/);
  assert.match(container.textContent, /Editor/);
  assert.match(container.textContent, /1 chats/, "die Chat-Zahl des ersten Bots fehlt");
  assert.match(container.textContent, /0 chats/, "die Chat-Zahl des zweiten Bots fehlt");
  assert.match(container.textContent, /Bots/);
  assert.equal(container.querySelector("h2").textContent, "Bots");
  assert.equal(container.textContent.includes("Bot chat"), false, "ein Chat steht ohne Aufklappen in der Liste");

  await act(async () => { root.unmount(); });
});

test("Werkhalle S5: Plate-Strip-Kopf, kein Hoehen-Cap/Scroll und 44px-Zeilen", async () => {
  botsAnswer = { bots: [BOT, OTHER_BOT], exists: true };
  const { container, root } = await mount();
  try {
    const section = container.firstElementChild;
    assert.equal(section.style.maxHeight, "", "die Sektion hat noch ein maxHeight");
    assert.equal(section.style.overflowY, "", "die Sektion scrollt selbst");
    const header = container.querySelector("header");
    assert.ok(header.classList.contains("sidebar-plate-strip"));
    assert.equal(container.querySelector("h2").style.fontSize, "11px");
    const list = header.nextElementSibling;
    assert.ok(list, "die Bot-Liste fehlt");
    assert.equal(list.style.overflowY, "", "die Liste hat einen eigenen Scroll");
    assert.equal(list.style.padding, "4px 8px 6px");
    const row = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Researcher");
    assert.ok(row);
    assert.equal(row.style.minHeight, "44px");
    const add = header.querySelector("button.sidebar-icon-button.os-corner-ticks");
    assert.ok(add, "der Bot-Plus traegt Eckwinkel und Icon-Klasse");
  } finally {
    await act(async () => root.unmount());
  }
});

test("CSS: Bot-Plus behaelt die Eckwinkel und bekommt eine eigene 44-px-Trefferflaeche", () => {
  const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.doesNotMatch(
    css,
    /\.sidebar-plate-strip \.sidebar-icon-button::after/,
    "die generische Regel darf den Corner-Tick-::after nicht ueberschreiben",
  );
  assert.match(
    css,
    /\.sidebar-plate-strip \.sidebar-icon-button:not\(\.os-corner-ticks\)::after,\s*\.sidebar-plate-strip \.sidebar-plate-action::after \{[^}]*inset:\s*-10px;/s,
  );
  assert.match(
    css,
    /\.sidebar-plate-strip \.sidebar-icon-button\.os-corner-ticks::before \{[^}]*inset:\s*-11px;[^}]*pointer-events:\s*auto;/s,
    "22-px-Padding-Box + 2x11 px = 44-px-Trefferflaeche",
  );
  assert.match(css, /\.os-corner-ticks::after \{[^}]*inset:\s*0;/s, "die Eckwinkel bleiben am 24-px-Kaestchen");
});

test("ohne stickyHeader ist der Plate-Strip statisch", async () => {
  botsAnswer = { bots: [BOT], exists: true };
  const { container, root } = await mount({ stickyHeader: false });
  try {
    const header = container.querySelector("header");
    assert.ok(header.classList.contains("sidebar-plate-strip-static"));
  } finally {
    await act(async () => root.unmount());
  }
});

test("der globale Filter (Entscheidung D) zeigt nur Bots mit passendem Namen oder Zweck", async () => {
  botsAnswer = { bots: [BOT, OTHER_BOT], exists: true };
  const { container, root } = await mount({ filter: "research" });

  assert.match(container.textContent, /Researcher/);
  assert.equal(container.textContent.includes("Editor"), false, "der nicht passende Bot ist noch da");
  await act(async () => { root.unmount(); });
});

test("der globale Filter trifft auch den Zweck, nicht nur den Namen", async () => {
  botsAnswer = { bots: [BOT, OTHER_BOT], exists: true };
  const { container, root } = await mount({ filter: "edits drafts" });

  assert.equal(container.textContent.includes("Researcher"), false, "der Bot mit anderem Zweck ist noch da");
  assert.match(container.textContent, /Editor/);
  await act(async () => { root.unmount(); });
});

test("Aufklappen zeigt die Chats und ein Klick oeffnet die Sitzung", async () => {
  const opened = [];
  const { container, root } = await mount({ onSelectSession: (session) => opened.push(session.id) });

  const row = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Researcher");
  assert.ok(row, "die Bot-Zeile fehlt");
  assert.equal(row.getAttribute("aria-expanded"), "false");
  await act(async () => { row.click(); });
  await settle();
  assert.equal(row.getAttribute("aria-expanded"), "true");

  const chat = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Bot chat");
  assert.ok(chat, "der Chat des Bots fehlt nach dem Aufklappen");
  await act(async () => { chat.click(); });
  assert.deepEqual(opened, ["c1"]);

  await act(async () => { root.unmount(); });
});

test("das Plus oeffnet den Anlegen-Dialog", async () => {
  const { container, root } = await mount();

  const add = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "New bot");
  assert.ok(add, "der Anlegen-Knopf fehlt");
  await act(async () => { add.click(); });
  await settle();

  const dialog = window.document.querySelector('[role="dialog"]');
  assert.ok(dialog, "der Dialog ist nicht offen");
  assert.match(dialog.textContent, /New bot/);
  assert.ok(window.document.querySelector("#bot-name"), "das Namensfeld fehlt");
  assert.ok(window.document.querySelector("#bot-purpose"), "das Zweckfeld fehlt");
  assert.ok(window.document.querySelector("#bot-soul"), "das Soul-Feld fehlt");
  assert.ok(window.document.querySelector("#bot-workspace"), "das Workspace-Feld fehlt");
  assert.ok(window.document.querySelector("#bot-model"), "das Model-Feld fehlt");

  await act(async () => { root.unmount(); });
});

const respond = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

/** Ein Druck auf den Menueknopf: Radix oeffnet auf `pointerdown`. */
async function openMenu(container) {
  const trigger = container.querySelector('button[title="Bot actions"]');
  assert.ok(trigger, "der Menueknopf fehlt");
  await act(async () => {
    const down = new window.Event("pointerdown", { bubbles: true, cancelable: true });
    for (const [key, value] of Object.entries({ button: 0, ctrlKey: false, pointerType: "mouse" })) {
      Object.defineProperty(down, key, { value, configurable: true });
    }
    trigger.dispatchEvent(down);
  });
  await settle(20);
  return [...window.document.querySelectorAll('[role="menu"] [role="menuitem"]')];
}

async function clickDialogButton(label) {
  const dialog = window.document.querySelector('[role="dialog"]');
  assert.ok(dialog, "der Dialog ist nicht offen");
  const button = [...dialog.querySelectorAll("button")].find((node) => node.textContent?.trim() === label);
  assert.ok(button, `der Knopf ${label} fehlt im Dialog`);
  await act(async () => { button.click(); });
  await settle();
}

async function setField(selector, value) {
  const field = window.document.querySelector(selector);
  assert.ok(field, `das Feld ${selector} fehlt`);
  // linkedom traegt Reacts polyfilltes `change`-Ereignis nicht aus; der
  // `onChange`-Prop ist die oeffentliche Schnittstelle des Feldes. React haengt
  // ihn als `__reactProps$…` an den Knoten.
  const key = Object.keys(field).find((name) => name.startsWith("__reactProps"));
  const props = key ? field[key] : null;
  const onChange = props && typeof props.onChange === "function" ? props.onChange : null;
  assert.equal(typeof onChange, "function", `${selector} hat keinen onChange-Handler`);
  await act(async () => {
    onChange({ target: { value }, currentTarget: field, preventDefault() {}, stopPropagation() {} });
  });
}

async function submitDialog() {
  const form = window.document.querySelector('[role="dialog"] form');
  assert.ok(form, "das Formular fehlt");
  await act(async () => {
    form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  });
  await settle();
}

async function pressEscape() {
  await act(async () => {
    const event = new window.Event("keydown", { bubbles: true });
    Object.defineProperty(event, "key", { value: "Escape" });
    window.document.dispatchEvent(event);
  });
  await settle(20);
}

test("ein Bot ohne Chat zeigt den leeren Zustand, nicht einen Fehler", async () => {
  botsAnswer = { bots: [BOT], exists: true };
  const { container, root } = await mount({ sessions: [] });

  const row = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Researcher");
  await act(async () => { row.click(); });
  await settle();

  assert.match(container.textContent, /No sessions found/);
  await act(async () => { root.unmount(); });
});

test("die Chats stehen neueste zuerst", async () => {
  botsAnswer = { bots: [BOT], exists: true };
  const older = { ...CHAT, id: "c0", name: "Older chat", modified: "2026-01-01T00:00:00.000Z" };
  const { container, root } = await mount({ sessions: [older, CHAT] });

  const row = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Researcher");
  await act(async () => { row.click(); });
  await settle();

  const labels = [...container.querySelectorAll("ul button")].map((node) => node.getAttribute("title"));
  assert.deepEqual(labels, ["Bot chat", "Older chat"], "die Chats sind nicht nach letzter Aktivitaet sortiert");
  await act(async () => { root.unmount(); });
});

test("ein fehlgeschlagener Abruf zeigt den Ladefehler", async () => {
  botsAnswer = { bots: [], exists: false };
  route = async (url, init) => {
    if (url === "/api/bots" && (init.method ?? "GET") === "GET") return respond({ error: "store offline" }, 503);
    return null;
  };
  try {
    const { container, root } = await mount();
    assert.match(container.textContent, /The bots could not be loaded\. store offline/);
    await act(async () => { root.unmount(); });
  } finally {
    route = null;
  }
});

test("das Zeilenmenue oeffnet Neuer Chat im Bot-Home", async () => {
  botsAnswer = { bots: [BOT], exists: true };
  const opened = [];
  const { container, root } = await mount({ onNewSession: (cwd) => opened.push(cwd) });

  const items = await openMenu(container);
  assert.deepEqual(items.map((node) => node.textContent), ["Edit", "New session", "Delete"]);
  const newChat = items.find((node) => node.textContent === "New session");
  await act(async () => { newChat.click(); });
  await settle(20);

  assert.deepEqual(opened, [HOME]);
  await act(async () => { root.unmount(); });
});

test("Bearbeiten: Felder sind vorbelegt, PATCH schickt sie und der Dialog schliesst", async () => {
  botsAnswer = { bots: [BOT], exists: true };
  route = async (url, init) => {
    if (url === "/api/bots/b1" && init.method === "PATCH") {
      return respond({ ...BOT, ...JSON.parse(init.body) });
    }
    return null;
  };
  try {
    const { container, root } = await mount();

    const items = await openMenu(container);
    await act(async () => { items.find((node) => node.textContent === "Edit").click(); });
    await settle();

    assert.equal(window.document.querySelector("#bot-name").value, "Researcher");
    assert.equal(window.document.querySelector("#bot-purpose").value, "Reads sources and writes notes");

    await setField("#bot-name", "Researcher 2");
    await setField("#bot-purpose", "Reads deeper");
    await setField("#bot-soul", "Calm and precise");
    await setField("#bot-workspace", "/tmp/workspace");
    await setField("#bot-model", "provider/model");
    await submitDialog();

    const patch = requests.find((request) => request.method === "PATCH");
    assert.ok(patch, "der PATCH fehlt");
    assert.equal(patch.url, "/api/bots/b1");
    assert.deepEqual(JSON.parse(patch.body), {
      name: "Researcher 2",
      purpose: "Reads deeper",
      workspace: "/tmp/workspace",
      model: "provider/model",
      soul: "Calm and precise",
    });
    assert.equal(window.document.querySelector('[role="dialog"]'), null, "der Dialog bleibt nach dem Speichern offen");
    assert.match(container.textContent, /Researcher 2/);

    await act(async () => { root.unmount(); });
  } finally {
    route = null;
  }
});

test("Anlegen: ein Fehler bleibt im Dialog, der zweite Versuch haengt den Bot an", async () => {
  botsAnswer = { bots: [], exists: true };
  let attempts = 0;
  route = async (url, init) => {
    if (url === "/api/bots" && init.method === "POST") {
      attempts += 1;
      if (attempts === 1) return respond({ error: "a bot with that name exists", field: "name" }, 409);
      return respond({ ...BOT, id: "b9", slug: "fresh", name: "Fresh", purpose: "Fresh purpose", homePath: "/home/alice/bots/fresh" }, 201);
    }
    return null;
  };
  try {
    const { container, root } = await mount();
    const add = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "New bot");
    await act(async () => { add.click(); });
    await settle();

    await setField("#bot-name", "Fresh");
    await setField("#bot-purpose", "Fresh purpose");
    assert.equal(window.document.querySelector('[role="dialog"] button[type="submit"]').disabled, false, "der Speichern-Knopf blieb deaktiviert");
    await submitDialog();

    assert.ok(window.document.querySelector('[role="dialog"]'), "der Dialog schliesst trotz Fehler");
    assert.match(window.document.querySelector('[role="dialog"]').textContent, /a bot with that name exists/);
    assert.equal(attempts, 1);

    await submitDialog();
    assert.equal(attempts, 2);
    assert.equal(window.document.querySelector('[role="dialog"]'), null, "der Dialog schliesst nach dem Erfolg nicht");
    assert.match(container.textContent, /Fresh/);
    const post = requests.find((request) => request.method === "POST");
    assert.deepEqual(JSON.parse(post.body), { name: "Fresh", purpose: "Fresh purpose", workspace: null, model: null });

    await act(async () => { root.unmount(); });
  } finally {
    route = null;
  }
});

test("Loeschen fragt im Dialog nach, meldet Fehler und entfernt erst nach Bestaetigung", async () => {
  botsAnswer = { bots: [BOT, OTHER_BOT], exists: true };
  const deletes = [];
  route = async (url, init) => {
    if (init.method === "DELETE") {
      deletes.push(url);
      if (url === "/api/bots/b2" && deletes.length === 2) return respond({ error: "cannot delete" }, 500);
      return respond({ deleted: true, filesKept: true });
    }
    return null;
  };
  try {
    const { container, root } = await mount();

    // b1: Oeffnen, Abbrechen, erneut oeffnen und bestaetigen.
    let items = await openMenu(container);
    await act(async () => { items.find((node) => node.textContent === "Delete").click(); });
    await settle();
    assert.match(window.document.querySelector('[role="dialog"]').textContent, /Delete “Researcher”\?/);
    await clickDialogButton("Cancel");
    assert.equal(window.document.querySelector('[role="dialog"]'), null, "Abbrechen schliesst den Dialog nicht");

    items = await openMenu(container);
    await act(async () => { items.find((node) => node.textContent === "Delete").click(); });
    await settle();
    await clickDialogButton("Delete");
    assert.deepEqual(deletes, ["/api/bots/b1"]);
    assert.equal(window.document.querySelector('[role="dialog"]'), null, "der Dialog bleibt nach dem Loeschen offen");
    assert.equal(container.textContent.includes("Researcher"), false, "der geloeschte Bot steht noch in der Liste");

    // b2: erster Versuch scheitert, der zweite geht.
    items = await openMenu(container);
    await act(async () => { items.find((node) => node.textContent === "Delete").click(); });
    await settle();
    await clickDialogButton("Delete");
    assert.match(window.document.querySelector('[role="dialog"]').textContent, /cannot delete/);
    await clickDialogButton("Delete");
    assert.equal(window.document.querySelector('[role="dialog"]'), null);
    assert.equal(container.textContent.includes("Editor"), false, "der zweite Bot steht noch in der Liste");
    assert.deepEqual(deletes, ["/api/bots/b1", "/api/bots/b2", "/api/bots/b2"]);

    await act(async () => { root.unmount(); });
  } finally {
    route = null;
  }
});

test("Escape schliesst Anlegen und Loeschen ohne Speichern", async () => {
  botsAnswer = { bots: [BOT], exists: true };
  try {
    const { container, root } = await mount();

    const add = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "New bot");
    await act(async () => { add.click(); });
    await settle();
    assert.ok(window.document.querySelector('[role="dialog"]'));
    await pressEscape();
    assert.equal(window.document.querySelector('[role="dialog"]'), null, "Escape schliesst den Anlegen-Dialog nicht");

    const items = await openMenu(container);
    const deletesBefore = requests.filter((request) => request.method === "DELETE").length;
    await act(async () => { items.find((node) => node.textContent === "Delete").click(); });
    await settle();
    assert.ok(window.document.querySelector('[role="dialog"]'));
    await pressEscape();
    assert.equal(window.document.querySelector('[role="dialog"]'), null, "Escape schliesst den Loesch-Dialog nicht");
    assert.equal(
      requests.filter((request) => request.method === "DELETE").length,
      deletesBefore,
      "Escape hat geloescht",
    );

    await act(async () => { root.unmount(); });
  } finally {
    route = null;
  }
});
