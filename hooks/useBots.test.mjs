// Der Bots-Store ist ein Modul-Singleton; die Faelle laufen deshalb in einer
// Reihenfolge: Laden (single-flight), Anlegen, dann der Fehlerpfad, der die
// zuletzt gesehene Liste stehen laesst.
import assert from "node:assert/strict";
import test from "node:test";
import * as linkedom from "linkedom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { createJiti } from "jiti";

const ROOT = new globalThis.URL("..", import.meta.url).pathname;
const jiti = createJiti(`${ROOT}package.json`, { jsx: { runtime: "automatic" }, tsconfigPaths: true });

const dom = linkedom.parseHTML("<!doctype html><html><body></body></html>");
const win = dom.window;
const ORIGINALS = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };

globalThis.window = win;
globalThis.document = win.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const requests = [];
let handler = async () => ({ ok: true, status: 200, json: async () => ({ bots: [], exists: false }) });
globalThis.fetch = async (url, init = {}) => {
  requests.push({ url: String(url), method: init.method ?? "GET", body: init.body });
  return handler(String(url), init);
};

const { loadBots, createBot, updateBot, deleteBot, useBots } = await jiti.import(`${ROOT}hooks/useBots.ts`);

const settle = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

function json(body, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

function makeBot(id, name, homePath) {
  return {
    id,
    name,
    slug: id,
    purpose: `${name} purpose`,
    workspace: null,
    model: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    homePath,
  };
}

test.after(() => {
  for (const [key, value] of Object.entries(ORIGINALS)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

async function mountProbe() {
  const seen = [];
  function Probe() {
    seen.push(useBots());
    return React.createElement("span", null, String(seen.at(-1).bots.length));
  }
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(React.createElement(Probe)); });
  await act(async () => { await settle(); });
  return { container, root, seen };
}

test("loadBots laedt die Liste genau einmal, auch mit zwei Abonnenten", async () => {
  requests.length = 0;
  const bot = makeBot("b1", "Researcher", "/home/alice/bots/researcher");
  handler = async () => json({ bots: [bot], exists: false });

  const seen = [];
  function Probe() {
    seen.push(useBots());
    return React.createElement("span", null, String(seen.at(-1).bots.length));
  }
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(React.Fragment, null,
      React.createElement(Probe),
      React.createElement(Probe)));
  });
  await act(async () => { await settle(); });

  assert.equal(requests.filter((request) => request.url === "/api/bots").length, 1, "zwei Abonnenten haben zwei GETs ausgeloest");
  assert.equal(seen.at(-1).bots.length, 1);
  assert.equal(seen.at(-1).loaded, true);
  assert.equal(seen.at(-1).error, null);
  await act(async () => { root.unmount(); });
});

test("createBot haengt den neuen Bot an die Liste", async () => {
  const existing = makeBot("b1", "Researcher", "/home/alice/bots/researcher");
  const created = makeBot("b2", "Editor", "/home/alice/bots/editor");
  handler = async (_url, init) => json(init.method === "POST" ? created : { bots: [existing], exists: true }, init.method === "POST" ? 201 : 200);

  const { container, seen, root } = await mountProbe();
  const before = seen.at(-1).bots.length;
  await act(async () => { await createBot({ name: "Editor", purpose: "Edits", workspace: null, model: null }); });
  await act(async () => { await settle(); });

  const post = requests.find((request) => request.method === "POST");
  assert.ok(post, "der POST fehlt");
  assert.deepEqual(JSON.parse(post.body), { name: "Editor", purpose: "Edits", workspace: null, model: null });
  assert.equal(seen.at(-1).bots.length, before + 1);
  assert.equal(container.textContent, String(before + 1));
  await act(async () => { root.unmount(); });
});

test("ein fehlgeschlagener Abruf behaelt die letzte Liste", async () => {
  const lastKnown = 2;
  handler = async () => json({ error: "store unavailable" }, 503);

  await act(async () => { await loadBots(); });
  const { seen, root } = await mountProbe();

  assert.equal(seen.at(-1).bots.length, lastKnown, "die zuletzt gesehene Liste wurde geleert");
  assert.match(seen.at(-1).error, /store unavailable/, "der Fehler wurde nicht gemeldet");
  await act(async () => { root.unmount(); });
});

test("der Server-Snapshot ist der leere Startzustand, nicht der Client-Zustand", () => {
  function Probe() {
    const { bots, loaded } = useBots();
    return React.createElement("span", null, `${bots.length}:${loaded}`);
  }

  const html = renderToString(React.createElement(Probe));
  assert.match(html, />0:false</, "der Server-Snapshot verraet den Client-Zustand");
});

test("updateBot ersetzt den Eintrag und schickt den Patch", async () => {
  const oldBot = makeBot("b1", "Researcher", "/home/alice/bots/researcher");
  const renamed = { ...oldBot, name: "Renamed" };
  handler = async (_url, init) =>
    init.method === "PATCH" ? json(renamed) : json({ bots: [oldBot], exists: true });

  const { seen, root } = await mountProbe();
  await act(async () => { await updateBot("b1", { name: "Renamed", workspace: null }); });
  await act(async () => { await settle(); });

  const patch = requests.find((request) => request.method === "PATCH");
  assert.ok(patch, "der PATCH fehlt");
  assert.equal(patch.url, "/api/bots/b1");
  assert.deepEqual(JSON.parse(patch.body), { name: "Renamed", workspace: null });
  assert.equal(seen.at(-1).bots[0].name, "Renamed", "die Liste traegt den alten Namen");
  await act(async () => { root.unmount(); });
});

test("deleteBot entfernt den Eintrag und fragt deleteFiles nur auf Wunsch an", async () => {
  const first = makeBot("b1", "Researcher", "/home/alice/bots/researcher");
  const second = makeBot("b2", "Editor", "/home/alice/bots/editor");
  handler = async (_url, init) =>
    init.method === "DELETE" ? json({ deleted: true, filesKept: true }) : json({ bots: [first, second], exists: true });

  const { seen, root } = await mountProbe();
  await act(async () => { await deleteBot("b2", true); });
  await act(async () => { await settle(); });

  const remove = requests.find((request) => request.method === "DELETE");
  assert.ok(remove, "der DELETE fehlt");
  assert.equal(remove.url, "/api/bots/b2?deleteFiles=1");
  assert.deepEqual(seen.at(-1).bots.map((bot) => bot.id), ["b1"], "der geloeschte Bot steht noch in der Liste");
  await act(async () => { root.unmount(); });
});

test("ein Fehler ohne JSON-Antwort meldet den Statuscode", async () => {
  handler = async () => ({
    ok: false,
    status: 503,
    json: async () => { throw new Error("no json"); },
  });

  await act(async () => { await loadBots(); });
  const { seen, root } = await mountProbe();

  assert.equal(seen.at(-1).error, "HTTP 503");
  await act(async () => { root.unmount(); });
});

test("eine Antwort ohne bots-Liste ist ein Fehler, kein leerer Zustand", async () => {
  handler = async () => json({ exists: false });

  await act(async () => { await loadBots(); });
  const { seen, root } = await mountProbe();

  assert.equal(seen.at(-1).error, "unexpected response shape");
  await act(async () => { root.unmount(); });
});
