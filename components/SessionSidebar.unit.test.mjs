import assert from "node:assert/strict";
import test from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as linkedom from "linkedom";
import { createJiti } from "jiti";
import { captureLinkedomPrototypes } from "../lib/test-linkedom.mjs";

/**
 * Die Seitenleiste rendert ihre Zeilen in einem einzigen Scroll
 * (`.c-pane-sessions`); Projektzeilen, SessionItem, Polling, Menues und die
 * Suchpalette laufen unveraendert gegen linkedom.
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

let visibility = "visible";
const storage = new Map();
/** Jeder Schluessel, den die Leiste aus dem Speicher liest oder schreibt. */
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
Object.defineProperty(window.document, "visibilityState", {
  configurable: true,
  get: () => visibility,
});
window.Element.prototype.scrollIntoView = function scrollIntoView() {};
// Radix misst Trigger und Panel; ohne Rechtecke steht das Menue auf NaN.
window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return { top: 0, left: 0, right: 120, bottom: 20, width: 120, height: 20, x: 0, y: 0 };
};
// Der Fokus: Escape muss ihn an den Menueknopf zurueckgeben (Radix' Zusage,
// hier gemessen statt angenommen). linkedom setzt `activeElement` nicht.
let activeElement = window.document.body;
function rememberFocus(element) { activeElement = element; }
Object.defineProperty(window.document, "activeElement", { configurable: true, get: () => activeElement });
window.HTMLElement.prototype.focus = function focus() { rememberFocus(this); };
// linkedom liefert die DOM-Klassen; FileExplorer (Arborist) braucht sie als
// Globals. Jede Zuweisung wird fuer den Restore gemerkt.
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
installGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
installGlobal("requestAnimationFrame", (cb) => setTimeout(() => cb(Date.now()), 0));
installGlobal("cancelAnimationFrame", (id) => clearTimeout(id));
installGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
installGlobal("MutationObserver", class { observe() {} disconnect() {} takeRecords() { return []; } });
installGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });

// `useIsMobile` liest die Media-Query am window-Objekt, und linkedoms window
// teilt `matchMedia` mit dem Global — deshalb erst nach den installGlobal-
// Aufrufen setzen, sonst ueberschreibt der Globale-Stub aus der Testdatei ihn.
window.innerWidth = 1024;
window.innerHeight = 768;
let mobileViewport = false;
window.matchMedia = (query) => ({
  matches: mobileViewport && query === "(max-width: 640px)",
  media: query,
  addEventListener() {},
  removeEventListener() {},
});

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
const OTHER_CWD = "/home/alice/other";
const OTHER_SESSION = {
  ...SESSION,
  id: "s2",
  path: "/tmp/s2.jsonl",
  cwd: OTHER_CWD,
  projectRoot: OTHER_CWD,
  modified: "2026-09-01T00:00:00Z",
  messageCount: 1,
  firstMessage: "other project",
};
const PAGE = {
  entries: [{ name: "notes.txt", isDir: false, size: 1536, modified: "" }],
  path: CWD,
  parentPath: "/home/alice",
  ancestors: ["/", "/home/alice"],
};
const GIT_FILES = [
  { filePath: `${CWD}/notes.txt`, status: "modified", code: "M", indexStatus: "M", worktreeStatus: " " },
];

let runningIds = [];
const requests = [];
/** Die Antwort der Inhaltssuche; jeder Test setzt sie vor dem Tippen. */
let searchAnswer = null;
/** Die Bots des Kontos; die Projektliste filtert ihre Homes heraus. */
let botViews = [];
/** Die Antwort der Update-Route; leer heisst "kein Update". */
let updateAnswer = { updateAvailable: false };
/** Die Sitzungsliste; einzelne Tests haengen Bot-Chats an. */
let sessionList = [SESSION];
/** Ueberschreibt die Git-Antwort der Explorer-Badge ("pending"/"error"/Objekt). */
let gitStatusAnswer = null;
function json(body, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

function installFetch() {
  requests.length = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    requests.push({ url, method: init.method ?? "GET", body: init.body });
    // Vor den Sessions-Pfaden: `/api/sessions/search` beginnt genauso.
    if (url.startsWith("/api/sessions/search?")) {
      if (searchAnswer?.error) return json({ error: searchAnswer.error }, 503);
      return json(searchAnswer ?? { matches: [], truncated: false, scanned: 0 });
    }
    if (url.startsWith("/api/bots")) return json({ bots: botViews, exists: botViews.length > 0 });
    if (url.startsWith("/api/sessions?archived=1")) return json({ sessions: [] });
    if (url.startsWith("/api/sessions")) return json({ sessions: sessionList });
    if (url.startsWith("/api/agent/running")) return json({ runningSessionIds: runningIds });
    // Ein Bot-Home ist kein Git-Projekt; der echte Endpunkt liefert dort keinen
    // projectRoot. Sonst wuerde der Test das Home ueber den Worktree-Zweig
    // wieder zum Projekt machen.
    if (url === "/api/worktrees" && init.method === "POST") {
      const body = JSON.parse(init.body);
      return json({ path: `${CWD}-${body.branch}`, branch: body.branch });
    }
    if (url.startsWith("/api/updates")) return json(updateAnswer);
    if (url === `/api/worktrees?cwd=${BOT_HOME}`) return json({ error: "not a git repository" });
    if (url.startsWith("/api/worktrees?cwd=")) {
      const requestedCwd = decodeURIComponent(url.slice("/api/worktrees?cwd=".length));
      if (requestedCwd === OTHER_CWD) {
        return json({
          projectRoot: OTHER_CWD,
          isGit: true,
          isTopLevel: true,
          worktrees: [{ path: OTHER_CWD, branch: "main", isMain: true }],
        });
      }
      return json({
        projectRoot: CWD,
        isGit: true,
        isTopLevel: true,
        worktrees: [
          { path: CWD, branch: "main", isMain: true },
          { path: `${CWD}-feature`, branch: null, isMain: false },
        ],
      });
    }
    if (url.startsWith("/api/worktrees")) return json({});
    if (url.startsWith("/api/home")) return json({ home: "/home/alice" });
    if (url.includes("/api/git/status")) {
      if (gitStatusAnswer === "pending") return new Promise(() => {});
      if (gitStatusAnswer === "error") return json({ error: "git unavailable" }, 500);
      return json(gitStatusAnswer ?? {
        isGitRepository: true,
        repositoryRoot: CWD,
        files: GIT_FILES,
        additions: 1,
        deletions: 0,
      });
    }
    if (url.includes("type=list")) return json(PAGE);
    return json({});
  };
}

// linkedom kennt weder select() noch setSelectionRange(); der Rename-Effekt
// ruft beides nach dem Mount.
for (const proto of [window.HTMLInputElement?.prototype, window.HTMLTextAreaElement?.prototype]) {
  if (!proto) continue;
  let selectionStart = 0;
  let selectionEnd = 0;
  Object.defineProperty(proto, "selectionStart", { get: () => selectionStart, set: (value) => { selectionStart = value; }, configurable: true });
  Object.defineProperty(proto, "selectionEnd", { get: () => selectionEnd, set: (value) => { selectionEnd = value; }, configurable: true });
  proto.setSelectionRange = function setSelectionRange(start, end) {
    const max = String(this.value ?? "").length;
    selectionStart = Math.min(Math.max(0, start), max);
    selectionEnd = Math.min(Math.max(selectionStart, end), max);
  };
  proto.select = function select() { this.setSelectionRange(0, String(this.value ?? "").length); };
  proto.attachEvent = function attachEvent() {};
  proto.detachEvent = function detachEvent() {};
}

function settle(ms = 50) {
  return act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
}

/** Den React-Handler direkt aufrufen: linkedom fuehrt kein `value`-Setter fuer jedes Feld. */
function reactProps(element) {
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps"));
  return key ? element[key] : null;
}

/** Oeffnet die Palette, tippt die Frage und wartet den Entpreller ab. */
async function search(container, value) {
  if (!container.querySelector("#sidebar-search-palette")) {
    const button = container.querySelector(".sidebar-search-btn");
    assert.ok(button, "der Suchknopf der Leiste fehlt");
    await act(async () => { button.click(); });
  }
  const input = container.querySelector("#sidebar-search-palette input");
  assert.ok(input, "das Eingabefeld der Palette fehlt");
  await act(async () => {
    reactProps(input)?.onChange?.({ target: { value }, currentTarget: input });
  });
  await settle(400);
}

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { SessionSidebar } = await jiti.import("./SessionSidebar.tsx");
const { AppRail } = await jiti.import("./AppRail.tsx");

async function mount(props = {}) {
  installFetch();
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
          ...props,
        })),
    );
  });
  await settle(80);
  return { container, root };
}

function buttonByTitle(scope, title) {
  return [...scope.querySelectorAll("button")].find((node) => (node.getAttribute("title") ?? "").startsWith(title));
}

/** Radix oeffnet auf `pointerdown`, nicht auf `click`. */
function pointerDown(node) {
  const event = new window.Event("pointerdown", { bubbles: true, cancelable: true });
  for (const [key, value] of Object.entries({ button: 0, ctrlKey: false, pointerType: "mouse" })) {
    Object.defineProperty(event, key, { value, configurable: true });
  }
  node.dispatchEvent(event);
}

function keydown(target, key, init = {}) {
  const event = new window.Event("keydown", { bubbles: true, cancelable: true });
  for (const [name, value] of Object.entries({ key, ctrlKey: false, metaKey: false, altKey: false, ...init })) {
    Object.defineProperty(event, name, { value, configurable: true });
  }
  target.dispatchEvent(event);
  return event;
}

/** Oeffnet das Zeilenmenue einer Sitzung und liefert seine Eintraege (Portal am body). */
async function openRowMenu(scope) {
  const trigger = scope.querySelector('[title="Session actions"]');
  assert.ok(trigger, "der Menueknopf der Sessionzeile fehlt");
  await act(async () => { pointerDown(trigger); });
  await settle(30);
  return [...window.document.querySelectorAll('[role="menu"] [role="menuitem"]')];
}

test("Projekt- und Sessionzeilen kommen aus /api/sessions, Kollaps und Entfernen wirken", async () => {
  storage.clear();
  const { container } = await mount();

  assert.match(container.textContent, /hello there/);
  const collapse = buttonByTitle(container, "Collapse project");
  assert.ok(collapse, "der Projekt-Kollaps fehlt");
  await act(async () => { collapse.click(); });
  await settle();
  assert.equal(storage.get("omp-web:collapsed-projects"), JSON.stringify([CWD]));
  assert.ok(buttonByTitle(container, "Expand project"), "der Kollaps wurde nicht umgeschaltet");

  const actions = container.querySelector('[title="Project actions"]');
  assert.ok(actions, "der Projekt-Menueknopf fehlt");
  await act(async () => { actions.click(); });
  await settle();
  // Das Menue oeffnet sich animiert; nach zwei Frames ist der Inhalt da.
  await settle(60);
  // Das Projektmenue haengt in einem Portal am `body`, nicht im Container.
  const remove = [...window.document.querySelectorAll("button")].find((node) => node.textContent.includes("Remove from sidebar"));
  assert.ok(remove, "der Entfernen-Eintrag fehlt im Menue");
  await act(async () => { remove.click(); });
  await settle();
  assert.equal(storage.get("omp-web:removed-projects"), JSON.stringify([CWD]));
  assert.equal(container.textContent.includes("hello there"), false, "die Projektzeile blieb trotz Entfernen stehen");
});

test("der Projektmenue-Knopf steht ohne Hover in der Zeile und das Menue haengt am body", async () => {
  storage.clear();
  const { container } = await mount();
  const actions = container.querySelector('[title="Project actions"]');
  assert.ok(actions, "der Projekt-Menueknopf fehlt");
  // Kein Hover-Halt: auf dem Telefon gibt es kein Hover, dort war der Knopf
  // unsichtbar und nicht tippbar.
  assert.notEqual(actions.style.opacity, "0", "der Knopf ist ohne Hover unsichtbar");
  assert.notEqual(actions.style.pointerEvents, "none", "der Knopf ist ohne Hover nicht tippbar");

  await act(async () => { actions.click(); });
  await settle(60);
  const panel = window.document.querySelector("[data-project-menu]");
  assert.ok(panel, "das Projektmenue ist nicht offen");
  // Portal am `body`: in der virtualisierten Liste schneidet `overflow: auto`
  // das Menue ab, sobald die Zeile nicht mehr weit oben steht.
  assert.equal(container.contains(panel), false, "das Menue steckt noch in der Liste");
  assert.equal(panel.parentElement, window.document.body, "das Menue haengt nicht am body");
  assert.equal(panel.style.position, "fixed", "das Menue positioniert sich im Zeilenfluss");
  assert.ok(
    Number(panel.style.zIndex) > 250,
    `das Menue liegt auf Ebene ${panel.style.zIndex} und damit unter dem Schubfach (200) und dem Datei-Panel (250)`,
  );
  // Ein Druck in das Panel darf es nicht schliessen: der Outside-Klick
  // erkennt es am Merkmal `data-project-menu`, nicht am DOM-Baum (Portal).
  await act(async () => {
    panel.querySelector("button").dispatchEvent(Object.assign(new window.Event("mousedown", { bubbles: true }), {}));
  });
  await settle(20);
  assert.ok(window.document.querySelector("[data-project-menu]"), "der Druck in das Menue hat es geschlossen");

  // Eintraege unveraendert: Worktree-Verwaltung und Projekt entfernen.
  const labels = [...panel.querySelectorAll("button")].map((node) => (node.textContent ?? "").trim());
  assert.ok(labels.some((label) => label.includes("Worktrees")), `der Worktree-Eintrag fehlt: ${JSON.stringify(labels)}`);
  assert.ok(labels.some((label) => label.includes("Remove from sidebar")), `der Entfernen-Eintrag fehlt: ${JSON.stringify(labels)}`);

  // Wieder schliessen, und zwar vor dem naechsten Mount: der Ausblend-Timer
  // des Portals wuerde sonst nach `body.innerHTML = ""` auf einen Knoten
  // zeigen, den React nicht mehr besitzt.
  await act(async () => { window.document.body.dispatchEvent(new window.Event("mousedown", { bubbles: true })); });
  await settle(300);
  assert.equal(window.document.querySelector("[data-project-menu]"), null, "das Menue blieb offen");
});

test("Worktree-Menue zeigt Pfad-Label und Home-Kuerzung", async () => {
  storage.clear();
  const { container } = await mount();
  const actions = container.querySelector('[title="Project actions"]');
  await act(async () => { actions.click(); });
  await settle(60);
  const worktrees = [...window.document.querySelectorAll("button")].find((node) => node.textContent.includes("Worktrees"));
  assert.ok(worktrees, "der Worktree-Eintrag fehlt");
  await act(async () => { worktrees.click(); });
  await settle(60);
  // Auch der Worktree-Eintrag liegt im Portal am `body`.
  assert.match(window.document.body.textContent, /main/);
  assert.match(window.document.body.textContent, /~\/work-feature/, "displayCwd hat das Home-Verzeichnis nicht gekuerzt");
  await act(async () => { window.document.body.dispatchEvent(new window.Event("mousedown", { bubbles: true })); });
  await settle(300);
});

test("Laufende und unbenutzte Sessions zeigen ihre Indikatoren", async () => {
  storage.clear();
  storage.set("omp-web:unread-session-ids", JSON.stringify(["s1"]));
  runningIds = [];
  const { container } = await mount();
  assert.ok(container.querySelector('[title="New activity"]'), "der Unread-Indikator fehlt");

  runningIds = ["s1"];
  await act(async () => {
    visibility = "hidden";
    window.document.dispatchEvent(new window.Event("visibilitychange"));
  });
  await settle();
  await act(async () => {
    visibility = "visible";
    window.document.dispatchEvent(new window.Event("visibilitychange"));
  });
  await settle(80);
  assert.ok(container.querySelector('[title="Agent running…"]'), "der Running-Indikator fehlt");
  assert.equal(container.querySelector('[title="New activity"]'), null);
  storage.clear();
});

test("ohne Animationen steht der Unread-Puls still", async () => {
  storage.clear();
  storage.set("omp-web:unread-session-ids", JSON.stringify(["s1"]));
  storage.set("omp-animations", "off");
  runningIds = [];
  const { container } = await mount();
  assert.ok(container.querySelector('[title="New activity"]'), "der Unread-Indikator fehlt");
  // SMIL kennt weder `data-omp-animations` noch reduced motion — mit
  // abgeschalteten Animationen darf kein <animate> im DOM stehen.
  const smil = [...container.querySelectorAll("*")].filter((node) => /^animate/i.test(node.tagName));
  assert.equal(smil.length, 0);
});

test("Sessionzeile ist per Enter bedienbar und meldet die Auswahl", async () => {
  storage.clear();
  runningIds = [];
  const selected = [];
  const { container } = await mount({ selectedSessionId: "s1", onSelectSession: (session) => selected.push(session.id) });
  const title = [...container.querySelectorAll("div")].find((node) => node.getAttribute("title") === "hello there");
  assert.ok(title, "die Sessionzeile fehlt");
  const row = title.parentElement;
  assert.equal(row.getAttribute("role"), "button");
  assert.equal(row.getAttribute("tabindex"), "0");
  assert.equal(row.getAttribute("aria-current"), "true");
  await act(async () => {
    row.dispatchEvent(Object.assign(new window.Event("keydown", { bubbles: true }), { key: "Enter" }));
  });
  await settle();
  assert.deepEqual(selected, ["s1"]);
});

test("mobil steht ein Menueknopf ohne Hover in der Zeile, nicht drei Einzelknoepfe", async () => {
  storage.clear();
  runningIds = [];
  mobileViewport = true;
  try {
    const { container } = await mount();
    // Kein mouseover: der Knopf entsteht allein aus dem Markup.
    const menu = container.querySelector('[title="Session actions"]');
    assert.ok(menu, "der Menueknopf fehlt mobil");
    // Die Klasse traegt die 44-px-Regel aus globals.css.
    assert.ok(menu.classList.contains("sidebar-row-action"), "die 44-px-Regel haengt an der Klasse");
    for (const gone of ["Rename", "Archive", "Delete"]) {
      assert.equal(
        container.querySelector(`[title^="${gone}"]`),
        null,
        `der Einzelknopf ${gone} ist noch da`,
      );
    }
  } finally {
    mobileViewport = false;
  }
});

test("der Menueknopf ist auch auf dem Desktop ohne Hover da", async () => {
  storage.clear();
  runningIds = [];
  const { container } = await mount();
  assert.ok(container.querySelector('[title="Session actions"]'), "der Menueknopf fehlt ohne Hover");
});

test("Session- und Projektzeilen sind mobil 44px hoch, auf dem Desktop 32/36", async () => {
  storage.clear();
  runningIds = [];
  const desktop = await mount();
  const desktopRow = [...desktop.container.querySelectorAll("div")]
    .find((node) => node.getAttribute("title") === "hello there").parentElement;
  assert.equal(desktopRow.style.height, "32px");
  assert.equal(desktop.container.querySelector(".c-project-head").style.minHeight, "36px");

  mobileViewport = true;
  try {
    const mobile = await mount();
    const mobileRow = [...mobile.container.querySelectorAll("div")]
      .find((node) => node.getAttribute("title") === "hello there").parentElement;
    assert.equal(mobileRow.style.height, "44px");
    assert.equal(mobile.container.querySelector(".c-project-head").style.minHeight, "44px");
  } finally {
    mobileViewport = false;
  }
});

test("U8: aktives Projekt aus selectedCwd steht im Kopf, auch wenn keine Sitzung geladen ist", async () => {
  storage.clear();
  runningIds = [];
  const previousList = sessionList;
  sessionList = [];
  try {
    const { container } = await mount({
      selectedCwd: CWD,
      skipInitialProjectSelection: true,
    });
    assert.equal(container.querySelector(".ws-name").textContent, "work");
    assert.equal(container.querySelector(".ws-path").textContent, "~/work");
    assert.doesNotMatch(container.querySelector(".ws-path").textContent, /Select project/);
    const newSession = container.querySelector(".sidebar-ws-head .ws-icon-btn");
    assert.equal(newSession.disabled, false, "der Neue-Sitzung-Knopf ist ohne Sitzungen aktiv");
  } finally {
    sessionList = previousList;
  }
});

test("D05: skipInitialProjectSelection zeigt das rezenteste Projekt nur als Anzeige-Fallback", async () => {
  storage.clear();
  runningIds = [];
  const previousList = sessionList;
  sessionList = [OTHER_SESSION, SESSION];
  const cwdCalls = [];
  const { container, root } = await mount({
    selectedCwd: null,
    skipInitialProjectSelection: true,
    onCwdChange: (cwd, projectRoot) => cwdCalls.push({ cwd, projectRoot }),
  });
  try {
    assert.equal(container.querySelector(".ws-name").textContent, "work");
    assert.equal(container.querySelector(".ws-path").textContent, "~/work");
    const selectedRow = container.querySelector(".c-project-head.is-selected");
    assert.ok(selectedRow, "die Projektzeile des Anzeige-Fallbacks ist nicht als aktiv markiert");
    assert.equal(selectedRow.parentElement?.getAttribute("data-project"), CWD);
    assert.deepEqual(cwdCalls, [], "der Anzeige-Fallback darf onCwdChange nicht auslösen");
  } finally {
    sessionList = previousList;
    await act(async () => root.unmount());
  }
});

test("D05: selectedCwdProp gewinnt gegen den Anzeige-Fallback", async () => {
  storage.clear();
  runningIds = [];
  const previousList = sessionList;
  sessionList = [OTHER_SESSION, SESSION];
  const cwdCalls = [];
  const { container, root } = await mount({
    selectedCwd: OTHER_CWD,
    skipInitialProjectSelection: true,
    onCwdChange: (cwd) => cwdCalls.push(cwd),
  });
  try {
    assert.equal(container.querySelector(".ws-name").textContent, "other");
    assert.equal(container.querySelector(".ws-path").textContent, "~/other");
    assert.equal(
      container.querySelector(".c-project-head.is-selected")?.parentElement?.getAttribute("data-project"),
      OTHER_CWD,
    );
    assert.equal(cwdCalls.includes(CWD), false, "der neuere Session-Fallback hat den Prop überschrieben");
  } finally {
    sessionList = previousList;
    await act(async () => root.unmount());
  }
});

test("D05: ohne Sessions bleibt trotz skipInitialProjectSelection der Platzhalter", async () => {
  storage.clear();
  runningIds = [];
  const previousList = sessionList;
  sessionList = [];
  const cwdCalls = [];
  const { container, root } = await mount({
    selectedCwd: null,
    skipInitialProjectSelection: true,
    onCwdChange: (cwd) => cwdCalls.push(cwd),
  });
  try {
    assert.match(container.querySelector(".ws-name").textContent, /Select project/);
    assert.match(container.querySelector(".ws-path").textContent, /Select project/);
    assert.equal(container.querySelector(".c-project-head.is-selected"), null);
    assert.deepEqual(cwdCalls, []);
  } finally {
    sessionList = previousList;
    await act(async () => root.unmount());
  }
});

test("D05: manueller Klick auf ein anderes Projekt meldet onCwdChange", async () => {
  storage.clear();
  runningIds = [];
  const previousList = sessionList;
  sessionList = [OTHER_SESSION, SESSION];
  const cwdCalls = [];
  const { container, root } = await mount({
    selectedCwd: null,
    skipInitialProjectSelection: true,
    onCwdChange: (cwd, projectRoot) => cwdCalls.push({ cwd, projectRoot }),
  });
  try {
    assert.deepEqual(cwdCalls, [], "schon der Fallback darf nicht gemeldet werden");
    const otherRow = container.querySelector(`[data-project-row="${OTHER_CWD}"]`);
    assert.ok(otherRow, "die Projektzeile des anderen Projekts fehlt");
    await act(async () => { otherRow.click(); });
    await settle(80);
    assert.deepEqual(cwdCalls.map(({ cwd }) => cwd), [OTHER_CWD]);
  } finally {
    sessionList = previousList;
    await act(async () => root.unmount());
  }
});

test("D05: Klick auf das angezeigte Fallback-Projekt meldet onCwdChange", async () => {
  storage.clear();
  runningIds = [];
  const previousList = sessionList;
  sessionList = [OTHER_SESSION, SESSION];
  const cwdCalls = [];
  const { container, root } = await mount({
    selectedCwd: null,
    skipInitialProjectSelection: true,
    onCwdChange: (cwd, projectRoot) => cwdCalls.push({ cwd, projectRoot }),
  });
  try {
    const fallbackRow = container.querySelector(`[data-project-row="${CWD}"]`);
    assert.ok(fallbackRow, "die Projektzeile des Fallback-Projekts fehlt");
    await act(async () => { fallbackRow.click(); });
    await settle(20);
    assert.deepEqual(cwdCalls.map(({ cwd }) => cwd), [CWD]);
  } finally {
    sessionList = previousList;
    await act(async () => root.unmount());
  }
});

test("das Zeilenmenue bietet genau Rename, Archive und Delete; die Aktionen laufen ueber die API", async () => {
  storage.clear();
  runningIds = [];
  const { container } = await mount();

  const items = await openRowMenu(container);
  assert.deepEqual(
    items.map((item) => item.textContent),
    ["Rename", "Archive (hide from list, restorable)", "Delete"],
    "die Zeile hat genau diese drei Aktionen",
  );

  await act(async () => { items[1].click(); });
  await settle();
  const archiveCall = requests.find((entry) => entry.url === "/api/sessions/s1" && entry.method === "PATCH");
  assert.ok(archiveCall, "der Archiv-Aufruf fehlt");
  assert.match(archiveCall.body, /"archived":true/);

  // Delete oeffnet dieselbe Rueckfrage in der Zeile.
  const second = await openRowMenu(container);
  await act(async () => { second[2].click(); });
  await settle();
  assert.match(container.textContent, /Delete hello there\?/, "die Rueckfrage fehlt");
  const confirm = [...container.querySelectorAll("button")].find((node) => node.textContent === "Delete");
  assert.ok(confirm, "der Bestaetigungsknopf fehlt");
  await act(async () => { confirm.click(); });
  await settle();
  assert.ok(
    requests.some((entry) => entry.url === "/api/sessions/s1" && entry.method === "DELETE"),
    "die Bestaetigung hat nicht geloescht",
  );
});

test("Enter oeffnet das Menue, Pfeiltasten navigieren, Escape gibt den Fokus zurueck", async () => {
  storage.clear();
  runningIds = [];
  const { container } = await mount();
  const trigger = container.querySelector('[title="Session actions"]');
  assert.ok(trigger, "der Menueknopf fehlt");

  await act(async () => { keydown(trigger, "Enter"); });
  await settle(20);
  assert.ok(window.document.querySelector('[role="menu"]'), "Enter hat das Menue nicht geoeffnet");

  await act(async () => { keydown(window.document.activeElement, "ArrowDown"); });
  await settle(10);
  assert.equal(
    window.document.activeElement?.getAttribute("role"),
    "menuitem",
    "die Pfeiltaste hat den Fokus nicht in die Eintraege bewegt",
  );

  await act(async () => { keydown(window.document, "Escape"); });
  await settle(20);
  assert.equal(window.document.querySelector('[role="menu"]'), null, "Escape schliesst das Menue nicht");
  assert.equal(window.document.activeElement, trigger, "der Fokus kehrt nicht zum Menueknopf zurueck");
});

test("das Zeilenmenue liegt ueber dem Schubfach und dem Datei-Panel", async () => {
  storage.clear();
  runningIds = [];
  const { container } = await mount();
  const trigger = container.querySelector('[title="Session actions"]');
  assert.ok(trigger, "der Menueknopf fehlt");

  await act(async () => { pointerDown(trigger); });
  await settle(20);
  const menu = window.document.querySelector('[role="menu"]');
  assert.ok(menu, "das Menue ist nicht offen");
  // Das Menue haengt am `body`. Auf dem Telefon liegt das Schubfach als
  // festes Overlay auf 200 (Backdrop 199), das Datei-Panel auf 250 — auf der
  // Standardebene 50 stand das Menue darunter und war unsichtbar.
  assert.ok(
    Number(menu.style.zIndex) > 250,
    `das Menue liegt auf Ebene ${menu.style.zIndex || "auto"} und damit unter dem Schubfach (200) und dem Datei-Panel (250)`,
  );

  // Das Portal am `body` muss wieder weg, sonst reisst der naechste Mount es
  // React unter den Haenden weg.
  await act(async () => { keydown(window.document, "Escape"); });
  await settle(20);
});

test("Klick auf den Menueknopf und auf einen Eintrag waehlt die Sitzung nicht aus", async () => {
  storage.clear();
  runningIds = [];
  const selected = [];
  const { container } = await mount({ onSelectSession: (session) => selected.push(session.id) });
  const trigger = container.querySelector('[title="Session actions"]');
  assert.ok(trigger, "der Menueknopf fehlt");

  await act(async () => { trigger.click(); });
  await act(async () => { pointerDown(trigger); });
  await settle(20);
  assert.deepEqual(selected, [], "der Klick auf den Menueknopf hat die Sitzung ausgewaehlt");

  const items = [...window.document.querySelectorAll('[role="menu"] [role="menuitem"]')];
  await act(async () => { items[0].click(); });
  await settle();
  assert.deepEqual(selected, [], "der Menueeintrag hat die Sitzung mit ausgewaehlt");
  assert.ok(container.querySelector("input"), "der Eintrag Rename hat das Eingabefeld nicht geoeffnet");
});

test("Kontextmenue-Ereignis ruft refresh; der Explorer ist immer offen und zeigt die Badge", async () => {
  storage.clear();
  storageAccess.length = 0;
  runningIds = [];
  let refreshed = 0;
  const listener = (event) => {
    event.preventDefault();
    event.detail.refresh();
    refreshed += 1;
  };
  window.addEventListener("pi-web:session-row-contextmenu", listener);
  const { container, root } = await mount();
  try {
    const row = [...container.querySelectorAll("div")].find((node) => node.getAttribute("title") === "hello there");
    await act(async () => {
      row.dispatchEvent(Object.assign(new window.Event("contextmenu", { bubbles: true, cancelable: true }), { clientX: 5, clientY: 5 }));
    });
    await settle();
    assert.equal(refreshed, 1, "das Kontextmenue-Ereignis hat refresh nicht gerufen");

    // Der Explorer ist ohne Klick da; die Badge ist kein Umschaltknopf mehr,
    // sondern zeigt Anzahl und Aufschluesselung.
    const head = container.querySelector(".explorer-head-main");
    assert.ok(head, "der Explorer-Kopf fehlt");
    assert.equal(head.getAttribute("aria-expanded"), "true");
    assert.equal(container.querySelector(".explorer-c").id, "explorer-pane");
    assert.equal(container.querySelector('[title="1 changed files"]'), null, "der alte Umschaltknopf ist noch da");
    const badge = container.querySelector(".changed-badge");
    assert.ok(badge, "die Aenderungs-Badge fehlt");
    assert.equal(badge.textContent, "1");
    assert.equal(badge.getAttribute("title"), "1 changed files · 1 modified · 0 added");
    assert.ok(container.querySelector('[role="treeitem"]'), "der Datei-Baum ist nicht gerendert");
    assert.equal(storageAccess.includes("pi-web:file-explorer:open"), false, "der Explorer-Zustand wird noch im Speicher gelesen oder geschrieben");

    await act(async () => {
      window.document.dispatchEvent(Object.assign(new window.Event("mousedown", { bubbles: true }), { target: window.document.body }));
    });
  } finally {
    window.removeEventListener("pi-web:session-row-contextmenu", listener);
    await act(async () => root.unmount());
    gitStatusAnswer = null;
    sessionList = [SESSION];
  }
});

test("Badge-Zustaende: 5 mit Aufschluesselung, 0 sichtbar, laedt, Fehler und ohne cwd", async () => {
  storage.clear();
  runningIds = [];

  // 4 geaenderte + 1 neue Datei = 5, mit Aufschluesselung im Tooltip.
  const modified = ["a.txt", "b.txt", "c.txt", "d.txt"].map((name) => ({
    filePath: `${CWD}/${name}`,
    status: "modified",
    code: "M",
    indexStatus: "M",
    worktreeStatus: " ",
  }));
  const added = [{
    filePath: `${CWD}/new.txt`,
    status: "added",
    code: "A",
    indexStatus: "A",
    worktreeStatus: " ",
  }];
  gitStatusAnswer = { isGitRepository: true, repositoryRoot: CWD, files: [...modified, ...added], additions: 3, deletions: 1 };
  let mounted = await mount();
  try {
    const badge = mounted.container.querySelector(".changed-badge");
    assert.ok(badge, "die Badge fehlt");
    assert.equal(badge.textContent, "5");
    assert.equal(badge.getAttribute("title"), "5 changed files · 4 modified · 1 added");
    assert.equal(badge.getAttribute("data-status"), "ready");
  } finally {
    await act(async () => mounted.root.unmount());
  }

  // Leeres Repository: die Null ist sichtbar, kein Verschwinden.
  gitStatusAnswer = { isGitRepository: true, repositoryRoot: CWD, files: [], additions: 0, deletions: 0 };
  mounted = await mount();
  try {
    const badge = mounted.container.querySelector(".changed-badge");
    assert.ok(badge, "die Badge fehlt bei 0");
    assert.equal(badge.textContent, "0");
    assert.equal(badge.getAttribute("data-status"), "ready");
  } finally {
    await act(async () => mounted.root.unmount());
  }

  // Laedt: ellipsis, solange die Git-Antwort aussteht.
  gitStatusAnswer = "pending";
  mounted = await mount();
  try {
    const badge = mounted.container.querySelector(".changed-badge");
    assert.ok(badge, "die Badge fehlt beim Laden");
    assert.equal(badge.textContent, "…");
    assert.equal(badge.getAttribute("title"), "0 changed files");
    assert.equal(badge.getAttribute("data-status"), "loading");
  } finally {
    await act(async () => mounted.root.unmount());
  }

  // Fehler: Strich statt Absturz oder erfundener Zahl.
  gitStatusAnswer = "error";
  mounted = await mount();
  try {
    const badge = mounted.container.querySelector(".changed-badge");
    assert.ok(badge, "die Badge fehlt im Fehlerfall");
    assert.equal(badge.textContent, "—");
    assert.equal(badge.getAttribute("title"), "0 changed files");
    assert.equal(badge.getAttribute("data-status"), "error");
  } finally {
    await act(async () => mounted.root.unmount());
  }

  // Ohne ausgewaehltes Projekt/Arbeitsverzeichnis: Strich, kein Explorer-Request.
  gitStatusAnswer = null;
  sessionList = [];
  const before = requests.length;
  mounted = await mount();
  try {
    assert.equal(mounted.container.querySelector(".explorer-c").id, "explorer-pane");
    const badge = mounted.container.querySelector(".changed-badge");
    assert.ok(badge, "die Badge fehlt ohne cwd");
    assert.equal(badge.textContent, "—");
    assert.equal(badge.getAttribute("data-status"), "error");
    assert.equal(
      requests.slice(before).some((request) => request.url.includes("/api/git/status")),
      false,
      "ohne cwd darf kein Git-Abruf laufen",
    );
  } finally {
    await act(async () => mounted.root.unmount());
    gitStatusAnswer = null;
    sessionList = [SESSION];
  }
});

test("die Navigations-Knoepfe stehen in der linken Randleiste, in fester Reihenfolge", async () => {
  window.document.body.innerHTML = "";
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let opened = 0;

  await act(async () => {
    root.render(
      React.createElement(I18nProvider, null,
        React.createElement(AppRail, {
          variant: "desktop",
          activeView: "chat",
          isAdmin: false,
          sessionCwd: CWD,
          sidebarOpen: true,
          onNewSession: () => {},
          onSelectView: (view) => { if (view === "newsletters") opened += 1; },
          onOpenSettings: () => {},
        })),
    );
  });
  await settle(20);

  // Acht Ziele: Neue Sitzung, Projekte, Kalender, Zeitplan, Skills, Newsletter,
  // Einstellungen und am Ende der Sidebar-Schalter. Stats fehlt fuer ein
  // Nicht-Admin-Konto.
  const buttons = [...container.querySelectorAll("nav.app-rail button")];
  assert.equal(buttons.length, 8, "die Leiste hat nicht acht Ziele");
  assert.deepEqual(
    buttons.map((node) => node.getAttribute("title")),
    [
      "New session in /home/alice/work",
      "Projects",
      "Kalender öffnen",
      "Open scheduled tasks",
      "Skills",
      "Open newsletters",
      "Settings",
      "Hide sidebar",
    ],
  );

  const newsletter = buttons[5];
  assert.equal(newsletter.getAttribute("aria-pressed"), "false");
  await act(async () => { newsletter.click(); });
  assert.equal(opened, 1);

  await act(async () => { root.unmount(); });
});

// --- Inhaltssuche -----------------------------------------------------------------
//
// Der Filter oben durchsucht die geladenen Titel; die Route durchsucht die
// Transkripte. Beide antworten im selben Feld; die Suchpalette ist die einzige
// Stelle, an der ein Inhaltstreffer landet.

const CONTENT_MATCH = {
  sessionId: "s1",
  title: "hello there",
  cwd: CWD,
  projectRoot: CWD,
  hits: 3,
  snippet: "…the needle sits in the transcript…",
};

test("Inhaltstreffer stehen mit Titel, Pfad und Ausschnitt in der Palette", async () => {
  storage.clear();
  searchAnswer = { matches: [CONTENT_MATCH], truncated: true, scanned: 7 };
  const { container, root } = await mount();

  // Ohne Suchbegriff fragt niemand den Server.
  assert.equal(requests.some((request) => request.url.startsWith("/api/sessions/search")), false);

  await search(container, "needle");

  const palette = container.querySelector("#sidebar-search-palette");
  assert.ok(palette, "die Palette ist nicht offen");
  assert.match(palette.textContent, /Content matches \(1\)/);
  assert.match(palette.textContent, /the needle sits in the transcript/, "der Ausschnitt fehlt");
  // Der Pfad ist um die Home gekuerzt — dieselbe Anzeige wie in der Zeile.
  assert.match(palette.textContent, /~\/work/);
  assert.match(palette.textContent, /Search limit reached/, "der Hinweis auf die Grenze fehlt");
  await act(async () => { root.unmount(); });
});

test("ein Klick auf einen Treffer waehlt genau diese Session und schliesst die Palette", async () => {
  storage.clear();
  searchAnswer = { matches: [CONTENT_MATCH], truncated: false, scanned: 1 };
  const selected = [];
  const { container, root } = await mount({ onSelectSession: (session) => selected.push(session) });

  await search(container, "needle");

  const row = [...container.querySelectorAll("button")].find((node) =>
    (node.textContent ?? "").includes("the needle sits in the transcript"));
  assert.ok(row, "die Trefferzeile fehlt");
  assert.equal(row.getAttribute("title"), "~/work");

  await act(async () => { row.click(); });
  await settle();
  assert.deepEqual(selected.map((session) => session.id), ["s1"]);
  assert.ok(!container.querySelector("#sidebar-search-palette"), "die Palette bleibt offen");
  await act(async () => { root.unmount(); });
});

test("ein Treffer ohne geladene Session wird nicht gezeigt", async () => {
  storage.clear();
  searchAnswer = {
    matches: [{ ...CONTENT_MATCH, sessionId: "ghost", snippet: "…ghost needle…" }],
    truncated: false,
    scanned: 1,
  };
  const { container, root } = await mount();

  await search(container, "needle");

  assert.equal(container.textContent.includes("ghost needle"), false);
  assert.equal(container.textContent.includes("Content matches"), false, "der Block hat kein Ziel");
  await act(async () => { root.unmount(); });
});

test("eine abgelehnte Inhaltssuche ist eine stille Zeile, kein Absturz", async () => {
  storage.clear();
  searchAnswer = { error: "index offline" };
  const { container, root } = await mount();

  await search(container, "needle");

  assert.match(container.textContent, /The content search failed\. index offline/);
  // Die Palette bleibt offen und der Suchknopf steht weiter: ein Fehler der
  // Inhaltssuche ist kein Fehler der Liste.
  assert.ok(container.querySelector("#sidebar-search-palette"), "die Palette ist verschwunden");
  assert.ok(container.querySelector(".sidebar-search-btn"), "der Suchknopf ist verschwunden");
  await act(async () => { root.unmount(); });
});

// --- Bots in der Projektliste -------------------------------------------------------
//
// Ein Bot-Chat ist eine gewoehnliche Sitzung, deren `cwd` das Bot-Home ist. Er
// steht im Bots-Abschnitt; in der Projektliste waere er ein zweites Mal da.

const BOT_HOME = "/home/alice/bots/researcher";
const BOT_CHAT = {
  ...SESSION,
  id: "bot-1",
  path: "/tmp/bot-1.jsonl",
  cwd: BOT_HOME,
  projectRoot: BOT_HOME,
  name: "Bot chat",
  firstMessage: "bot chat",
};
const BOT_VIEW = {
  id: "b1",
  name: "Researcher",
  slug: "researcher",
  purpose: "Reads sources",
  workspace: null,
  model: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  homePath: BOT_HOME,
};

test("eine Sitzung aus einem Bot-Home steht beim Bot, nicht in der Projektliste", async () => {
  storage.clear();
  botViews = [BOT_VIEW];
  sessionList = [SESSION, BOT_CHAT];
  try {
    const { container, root } = await mount();

    assert.match(container.textContent, /Researcher/, "der Bots-Abschnitt fehlt");
    assert.equal(container.textContent.includes("Bot chat"), false, "der Bot-Chat steht schon vor dem Aufklappen in der Liste");
    assert.equal(
      [...container.querySelectorAll("button")].some((node) => node.getAttribute("title") === BOT_HOME),
      false,
      "das Bot-Home steht als Projektzeile in der Liste",
    );

    const botRow = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Researcher");
    assert.ok(botRow, "die Bot-Zeile fehlt");
    await act(async () => { botRow.click(); });
    await settle();

    const chat = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Bot chat");
    assert.ok(chat, "der Chat des Bots fehlt nach dem Aufklappen");
    await act(async () => { chat.click(); });
    await settle();

    // Genau einmal da: der Klick hat die Sitzung geoeffnet, nicht die
    // Projektliste aufgemacht.
    assert.equal([...container.querySelectorAll('[title="Bot chat"]')].length, 1);
    await act(async () => { root.unmount(); });
  } finally {
    botViews = [];
    sessionList = [SESSION];
  }
});

test("ein Bot-Home als gewaehlter Pfad wird keine leere Projektzeile", async () => {
  storage.clear();
  botViews = [BOT_VIEW];
  // Eine fremde Sitzung, deren projectRoot das Bot-Home ist, darf es ebenfalls
  // nicht als Projekt in die Liste tragen.
  const foreign = {
    ...SESSION,
    id: "s2",
    path: "/tmp/s2.jsonl",
    cwd: "/home/alice/elsewhere",
    projectRoot: BOT_HOME,
    name: "Foreign chat",
  };
  sessionList = [SESSION, BOT_CHAT, foreign];
  try {
    // "New session" im Bot setzt dessen Home als gewaelten Pfad; der Chat
    // selbst ist noch keine Sitzung. Ohne den Filter stuende das Home als
    // Projektzeile mit "No sessions found" in der Liste.
    const { container, root } = await mount({ selectedCwd: BOT_HOME });

    const titles = [...container.querySelectorAll("button")].map((node) => node.getAttribute("title"));
    assert.ok(titles.includes(CWD), "die Projektzeile des normalen Arbeitsordners fehlt");
    assert.equal(titles.includes(BOT_HOME), false, "das gewaehlte Bot-Home steht als Projektzeile in der Liste");
    assert.equal(container.textContent.includes("No sessions found"), false, "das Bot-Home rendert als leeres Projekt");

    const botRow = [...container.querySelectorAll("button")].find((node) => node.getAttribute("title") === "Researcher");
    assert.ok(botRow, "die Bot-Zeile fehlt");
    await act(async () => { botRow.click(); });
    await settle();
    assert.ok(
      [...container.querySelectorAll("button")].some((node) => node.getAttribute("title") === "Bot chat"),
      "der Chat des Bots verschwindet mit dem Home aus der Bots-Sektion",
    );
    await act(async () => { root.unmount(); });
  } finally {
    botViews = [];
    sessionList = [SESSION];
  }
});

// --- Werkhalle S5/S7: Kopf, Menue, Strips, Footer -----------------------------

test("Workspace-Kopf zeigt Name, Pfad, Branch-Chip und Aktionen; × nur im Dialog", async () => {
  storage.clear();
  botViews = [];
  runningIds = [];
  updateAnswer = { updateAvailable: false };
  const { container, root } = await mount();
  try {
    const aside = container.querySelector('aside.sidebar-c[data-testid="sidebar-root"]');
    assert.ok(aside, "die Sidebar ist kein aside.sidebar-c");
    const head = container.querySelector(".sidebar-ws-head");
    assert.ok(head, "der Workspace-Kopf fehlt");
    assert.equal(container.querySelector(".ws-name").textContent, "work");
    assert.equal(container.querySelector(".ws-path").textContent, "~/work");
    const trigger = container.querySelector(".ws-name-btn");
    assert.equal(trigger.getAttribute("aria-haspopup"), "menu");
    assert.equal(trigger.getAttribute("aria-controls"), "ws-menu-c");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.equal(trigger.getAttribute("aria-label"), "Switch project…");
    assert.match(container.querySelector(".branch-chip").textContent, /main/);
    const plus = container.querySelector(".ws-actions .ws-icon-btn:not(.ws-close)");
    assert.ok(plus, "der Plus-Knopf fehlt");
    assert.equal(plus.disabled, false);
    assert.match(plus.getAttribute("aria-label"), /New session in/);
    assert.ok(!container.querySelector(".ws-close"), "ohne Dialog gibt es kein ×");
  } finally {
    await act(async () => root.unmount());
  }

  let closed = 0;
  const dialog = await mount({ sidebarDialog: true, onCloseSidebar: () => { closed += 1; } });
  try {
    const close = dialog.container.querySelector('.ws-close[data-sidebar-close="true"]');
    assert.ok(close, "im Dialog fehlt der Schliessen-Knopf");
    assert.equal(close.getAttribute("aria-controls"), "session-sidebar");
    assert.equal(close.getAttribute("aria-label"), "Close sidebar");
    await act(async () => { close.click(); });
    assert.equal(closed, 1);
  } finally {
    await act(async () => dialog.root.unmount());
  }
});

test("der Suchknopf oeffnet und schliesst die Palette; kein natives Suchfeld mehr", async () => {
  storage.clear();
  runningIds = [];
  const { container, root } = await mount();
  try {
    const button = container.querySelector(".sidebar-search-btn");
    assert.ok(button, "der Suchknopf fehlt");
    assert.equal(button.getAttribute("aria-haspopup"), "dialog");
    assert.equal(button.getAttribute("aria-expanded"), "false");
    assert.equal(button.getAttribute("aria-controls"), "sidebar-search-palette");
    assert.equal(button.querySelector("kbd").textContent, "Ctrl+K");
    assert.ok(!container.querySelector(".sidebar-search"), "das alte Suchfeld ist noch da");
    assert.equal(container.querySelector('input[type="search"]'), null, "die Palette nutzt kein input[type=search]");
    await act(async () => { button.click(); });
    assert.ok(container.querySelector('#sidebar-search-palette[data-sidebar-palette="open"]'), "die Palette ist nicht offen");
    assert.equal(button.getAttribute("aria-expanded"), "true");
    const input = container.querySelector("#sidebar-search-palette input");
    assert.equal(window.document.activeElement, input, "der Fokus steht nicht im Eingabefeld");
    await act(async () => { button.click(); });
    assert.ok(!container.querySelector("#sidebar-search-palette"));
    assert.equal(button.getAttribute("aria-expanded"), "false");
    assert.equal(window.document.activeElement, button, "der Fokus kehrt nicht zum Suchknopf zurueck");
  } finally {
    await act(async () => root.unmount());
  }
});

test("das Workspace-Menue haengt am Body, ist tastaturbedienbar und schliesst per Esc/Aussenklick", async () => {
  storage.clear();
  runningIds = [];
  const { container, root } = await mount();
  try {
    const rootEl = container.querySelector('[data-testid="sidebar-root"]');
    rootEl.getBoundingClientRect = () => ({ left: 100, top: 20, right: 420, bottom: 600, width: 320, height: 580, x: 100, y: 20 });
    const trigger = container.querySelector(".ws-name-btn");
    await act(async () => { trigger.click(); });
    await settle(10);
    const menu = window.document.querySelector("#ws-menu-c");
    assert.ok(menu, "das Workspace-Menue ist nicht offen");
    assert.equal(menu.parentElement, window.document.body, "das Menue haengt nicht am body");
    assert.equal(menu.getAttribute("role"), "menu");
    assert.equal(menu.getAttribute("aria-label"), "Switch project…");
    assert.equal(menu.style.position, "fixed");
    assert.equal(menu.style.left, "108px");
    assert.equal(menu.style.top, "76px");
    assert.equal(menu.style.width, "304px");
    assert.equal(menu.style.zIndex, "300");
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    assert.deepEqual(
      items.map((item) => item.textContent),
      ["Switch project…", "Create worktree…", "Refresh worktrees", "Remove from sidebar"],
    );
    assert.ok(menu.querySelector('[role="separator"]'), "der Trenner fehlt");
    assert.equal(window.document.activeElement, items[0], "der Fokus steht nicht auf dem ersten Eintrag");
    await act(async () => { keydown(window.document.activeElement, "ArrowDown"); });
    assert.equal(window.document.activeElement, items[1]);
    await act(async () => { keydown(window.document.activeElement, "ArrowUp"); });
    assert.equal(window.document.activeElement, items[0]);
    let esc;
    await act(async () => { esc = keydown(window.document, "Escape"); });
    assert.equal(esc.defaultPrevented, true);
    assert.ok(!window.document.querySelector("#ws-menu-c"), "Esc schliesst das Menue nicht");
    assert.equal(window.document.activeElement, trigger, "Esc gibt den Fokus nicht an den Trigger zurueck");

    await act(async () => { trigger.click(); });
    await settle(10);
    assert.ok(window.document.querySelector("#ws-menu-c"));
    await act(async () => { window.document.body.dispatchEvent(new window.Event("mousedown", { bubbles: true })); });
    assert.ok(!window.document.querySelector("#ws-menu-c"), "Aussenklick schliesst das Menue nicht");
    assert.equal(window.document.activeElement, trigger);
  } finally {
    await act(async () => root.unmount());
  }
});

test("Projekt wechseln fokussiert die Projektzeile", async () => {
  storage.clear();
  runningIds = [];
  const { container, root } = await mount();
  try {
    const trigger = container.querySelector(".ws-name-btn");
    await act(async () => { trigger.click(); });
    await settle(10);
    const row = container.querySelector('[data-project-row]');
    let scrolledTo = null;
    row.scrollIntoView = () => { scrolledTo = row; };
    const item = [...window.document.querySelectorAll('#ws-menu-c [role="menuitem"]')]
      .find((node) => node.textContent === "Switch project…");
    await act(async () => { item.click(); });
    assert.ok(!window.document.querySelector("#ws-menu-c"));
    assert.equal(scrolledTo, row, "die Projektzeile wurde nicht ins Sichtfeld gerollt");
    assert.equal(window.document.activeElement, row, "der Fokus steht nicht auf der Projektzeile");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Worktree anlegen und aktualisieren laufen ueber das Workspace-Menue", async () => {
  storage.clear();
  runningIds = [];
  const { container, root } = await mount();
  try {
    const trigger = container.querySelector(".ws-name-btn");
    const before = requests.filter((request) => request.url.startsWith("/api/worktrees?cwd=")).length;
    await act(async () => { trigger.click(); });
    await settle(10);
    const createItem = [...window.document.querySelectorAll('#ws-menu-c [role="menuitem"]')]
      .find((node) => node.textContent === "Create worktree…");
    assert.equal(createItem.disabled, false, "Worktree anlegen ist trotz Git-Projekt deaktiviert");
    await act(async () => { createItem.click(); });
    await settle(120);
    const branchInput = window.document.querySelector('[data-project-menu] input[placeholder="branch name"]');
    assert.ok(branchInput, "das Worktree-Formular wurde nicht geoeffnet");
    await act(async () => {
      reactProps(branchInput)?.onChange?.({ target: { value: "feature-x" }, currentTarget: branchInput });
    });
    const createButton = [...window.document.querySelectorAll("[data-project-menu] button")]
      .find((node) => node.textContent.trim() === "Create");
    assert.ok(createButton, "der Anlegen-Knopf fehlt");
    await act(async () => { createButton.click(); });
    await settle(120);
    const post = requests.find((request) => request.url === "/api/worktrees" && request.method === "POST");
    assert.ok(post, "der POST /api/worktrees fehlt");
    assert.deepEqual(JSON.parse(post.body), { cwd: CWD, branch: "feature-x" });

    await act(async () => { window.document.body.dispatchEvent(new window.Event("mousedown", { bubbles: true })); });
    await settle(300);
    await act(async () => { trigger.click(); });
    await settle(10);
    const refreshItem = [...window.document.querySelectorAll('#ws-menu-c [role="menuitem"]')]
      .find((node) => node.textContent === "Refresh worktrees");
    await act(async () => { refreshItem.click(); });
    await settle(80);
    const after = requests.filter((request) => request.url.startsWith("/api/worktrees?cwd=")).length;
    assert.ok(after > before, "das Aktualisieren hat keinen Worktree-Abruf ausgeloest");
    assert.ok(!window.document.querySelector("#ws-menu-c"));
    assert.equal(window.document.activeElement, trigger);
  } finally {
    await act(async () => root.unmount());
  }
});

test("Aus der Seitenleiste entfernen im Workspace-Menue entfernt das Projekt", async () => {
  storage.clear();
  runningIds = [];
  const { container, root } = await mount();
  try {
    const trigger = container.querySelector(".ws-name-btn");
    await act(async () => { trigger.click(); });
    await settle(10);
    const removeItem = [...window.document.querySelectorAll('#ws-menu-c [role="menuitem"]')]
      .find((node) => node.textContent === "Remove from sidebar");
    await act(async () => { removeItem.click(); });
    assert.equal(container.querySelector('[data-project-row]'), null, "die Projektzeile blieb stehen");
    assert.deepEqual(JSON.parse(storage.get("omp-web:removed-projects")), [CWD]);
    assert.ok(!window.document.querySelector("#ws-menu-c"));
  } finally {
    await act(async () => root.unmount());
  }
});

test("Sitzungs-Pane ist der einzige Scroll; Bots-, Projekte- und Archiv-Strips stehen darin", async () => {
  storage.clear();
  runningIds = [];
  const { container, root } = await mount();
  try {
    const pane = container.querySelector('[data-testid="sidebar-scroll"]');
    assert.ok(pane, "die Sitzungs-Pane fehlt");
    assert.ok(pane.classList.contains("c-pane-sessions"));
    assert.equal(container.querySelectorAll('[data-testid="sidebar-scroll"]').length, 1);
    const strips = [...pane.querySelectorAll(".sidebar-plate-strip")];
    assert.ok(strips.length >= 2, "Bots- und Projekte-Plate-Strip fehlen");
    const projectsStrip = strips[1];
    assert.match(projectsStrip.textContent, /Projects/);
    assert.ok(projectsStrip.querySelector('[title="Refresh"]'), "der Aktualisieren-Knopf fehlt im Projects-Strip");
    assert.ok(projectsStrip.querySelector('[title="Add custom project path"]'), "der Hinzufuegen-Knopf fehlt");
    assert.ok(pane.querySelector('[data-project-row]'), "die Projektzeile steht nicht in der Pane");
    assert.ok(pane.querySelector('[data-session-id="s1"]'), "die Sessionzeile steht nicht in der Pane");
    assert.ok(pane.querySelector(".c-rows"), "die Zeilen sind nicht in .c-rows");
  } finally {
    await act(async () => root.unmount());
  }
});

test("Footer-Stack: Update-Streifen 32px ueber dem Running-Footer 28px, ausserhalb des Scrolls", async () => {
  storage.clear();
  runningIds = ["s1"];
  updateAnswer = {
    updateAvailable: true,
    currentAppVersion: "1.0.0",
    latestRelease: {
      version: "1.2.0",
      name: "Release 1.2.0",
      body: "Notes",
      htmlUrl: "https://example.test/releases/1.2.0",
      publishedAt: "2026-11-01T10:00:00Z",
    },
  };
  const { container, root } = await mount();
  try {
    await settle(80);
    const pane = container.querySelector('[data-testid="sidebar-scroll"]');
    const stack = container.querySelector(".sidebar-footer-stack");
    assert.ok(stack, "der Footer-Stack fehlt");
    assert.equal(pane.contains(stack), false, "der Footer-Stack steht im Scroll");
    assert.equal(stack.children.length, 2);
    const updateButton = stack.children[0].querySelector("button");
    assert.ok(updateButton, "der Update-Streifen fehlt");
    assert.match(updateButton.textContent, /1\.2\.0/);
    assert.ok(updateButton.classList.contains("os-btn"), "der Update-Streifen nutzt die Noctalia-Button-Basis");
    assert.ok(updateButton.classList.contains("os-btn-outline"));
    assert.ok(updateButton.classList.contains("os-btn-sm"), "die 32-px-Hoehe kommt aus .os-btn-sm");
    assert.equal(updateButton.style.minHeight, "");
    assert.equal(updateButton.style.height, "");
    const running = stack.children[1];
    assert.equal(running.getAttribute("aria-label"), "Agent running…");
    assert.equal(running.style.height, "28px");
  } finally {
    updateAnswer = { updateAvailable: false };
    runningIds = [];
    await act(async () => root.unmount());
  }
});
