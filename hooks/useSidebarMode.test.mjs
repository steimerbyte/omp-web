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

const ORIGINALS = {
  window: globalThis.window,
  document: globalThis.document,
  HTMLElement: globalThis.HTMLElement,
  matchMedia: globalThis.matchMedia,
  IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
};

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { reads: [], writes: [] };
  return {
    values,
    calls,
    getItem(key) {
      calls.reads.push(key);
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      calls.writes.push([key, String(value)]);
      values.set(key, String(value));
    },
  };
}

/** A matchMedia fake that actually evaluates min/max-width and orientation. */
function createMatchMedia(initialWidth, initialHeight) {
  let width = initialWidth;
  let height = initialHeight;
  const lists = new Map();
  const matches = new Map();

  function evaluate(query, w = width, h = height) {
    const clauses = query.split(" and ").map((part) => part.trim());
    return clauses.every((clause) => {
      const match = /^\((min-width|max-width|orientation):\s*([^)]+)\)$/.exec(clause);
      assert.ok(match, `unexpected media clause in "${query}"`);
      const [, feature, value] = match;
      if (feature === "min-width") return w >= Number.parseInt(value, 10);
      if (feature === "max-width") return w <= Number.parseInt(value, 10);
      return value === "landscape" ? w > h : h >= w;
    });
  }

  function list(query) {
    if (!lists.has(query)) {
      const listeners = new Set();
      lists.set(query, {
        media: query,
        get matches() {
          return evaluate(query);
        },
        addEventListener(type, callback) {
          if (type === "change") listeners.add(callback);
        },
        removeEventListener(type, callback) {
          if (type === "change") listeners.delete(callback);
        },
        listeners,
      });
      matches.set(query, evaluate(query));
    }
    return lists.get(query);
  }

  return {
    matchMedia: (query) => list(query),
    setViewport(nextWidth, nextHeight, { notify = true } = {}) {
      const changed = [];
      for (const [query, entry] of lists) {
        const after = evaluate(query, nextWidth, nextHeight);
        if (after !== matches.get(query)) changed.push(entry);
      }
      width = nextWidth;
      height = nextHeight;
      for (const query of lists.keys()) matches.set(query, evaluate(query));
      if (!notify) return;
      for (const entry of changed) {
        for (const callback of [...entry.listeners]) {
          callback({ matches: entry.matches, media: entry.media });
        }
      }
    },
    queries() {
      return [...lists.keys()].sort();
    },
  };
}

let media = createMatchMedia(1440, 900);
let storage = createStorage();
let storageAccesses = 0;
let matchMediaAvailable = true;

const windowProxy = new Proxy(win, {
  get(target, property) {
    if (property === "matchMedia") {
      return matchMediaAvailable ? (query) => media.matchMedia(query) : undefined;
    }
    if (property === "localStorage") {
      storageAccesses += 1;
      return storage;
    }
    const value = Reflect.get(target, property);
    return typeof value === "function" ? value.bind(target) : value;
  },
  has(target, property) {
    return property === "matchMedia" || property === "localStorage" || Reflect.has(target, property);
  },
});

globalThis.window = windowProxy;
globalThis.document = win.document;
globalThis.HTMLElement = win.HTMLElement;
globalThis.matchMedia = (query) => media.matchMedia(query);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { useSidebarMode } = await jiti.import(`${ROOT}hooks/useSidebarMode.ts`);

test.after(() => {
  for (const [key, value] of Object.entries(ORIGINALS)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

async function mountHook() {
  let latest;
  function Probe() {
    latest = useSidebarMode();
    return null;
  }
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(Probe));
  });
  return {
    get state() {
      return latest;
    },
    async run(action) {
      await act(async () => {
        action(latest);
      });
    },
    async unmount() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

const EXPECTED_QUERIES = [
  "(max-width: 640px)",
  "(min-width: 1024px) and (orientation: landscape)",
  "(min-width: 1081px)",
  "(min-width: 641px) and (max-width: 1023px)",
  "(min-width: 641px) and (max-width: 1080px) and (orientation: portrait)",
  "(min-width: 641px)",
].sort();

test("die Queries sind exakt die aus DESIGN 2.1, 1440x900 ist fixed und offen", async () => {
  media = createMatchMedia(1440, 900);
  storage = createStorage();
  const view = await mountHook();
  assert.equal(view.state.mode, "fixed");
  assert.equal(view.state.sidebarOpen, true);
  assert.deepEqual(media.queries(), EXPECTED_QUERIES);
  await view.unmount();
});

test("die Viewport-Matrix trifft fixed, overlay und mobile", async () => {
  const cases = [
    [1440, 900, "fixed"],
    [1024, 768, "fixed"],
    [1081, 900, "fixed"],
    [1024, 1024, "overlay"],
    [1023, 800, "overlay"],
    [641, 900, "overlay"],
    [1080, 1920, "overlay"],
    [1080, 1080, "overlay"],
    [640, 800, "mobile"],
    [390, 844, "mobile"],
  ];
  for (const [width, height, expected] of cases) {
    media = createMatchMedia(width, height);
    storage = createStorage();
    const view = await mountHook();
    assert.equal(view.state.mode, expected, `${width}x${height} muss ${expected} sein`);
    assert.equal(view.state.sidebarOpen, expected !== "mobile", `${width}x${height}: offener Zustand`);
    await view.unmount();
  }
});

test("lesen, oeffnen, schliessen und toggeln persistieren ab 641px", async () => {
  media = createMatchMedia(1440, 900);
  storage = createStorage({ "omp-web:sidebar-open": "false" });
  const view = await mountHook();
  assert.equal(view.state.mode, "fixed");
  assert.equal(view.state.sidebarOpen, false);

  await view.run((api) => api.openSidebar());
  assert.equal(view.state.sidebarOpen, true);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "true");
  assert.deepEqual(storage.calls.writes.at(-1), ["omp-web:sidebar-open", "true"]);

  await view.run((api) => api.closeSidebar());
  assert.equal(view.state.sidebarOpen, false);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "false");

  await view.run((api) => api.toggleSidebar());
  assert.equal(view.state.sidebarOpen, true);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "true");

  await view.run((api) => api.toggleSidebar());
  assert.equal(view.state.sidebarOpen, false);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "false");
  await view.unmount();

  // Overlay is a >= 641 mode too and persists the same way.
  media = createMatchMedia(1080, 1920);
  storage = createStorage();
  const overlay = await mountHook();
  assert.equal(overlay.state.mode, "overlay");
  assert.equal(overlay.state.sidebarOpen, true);
  await overlay.run((api) => api.closeSidebar());
  assert.equal(overlay.state.sidebarOpen, false);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "false");
  await overlay.unmount();
});

test("mobil ist die Seitenleiste zu und localStorage bleibt unberuehrt", async () => {
  media = createMatchMedia(390, 844);
  storage = createStorage({ "omp-web:sidebar-open": "false" });
  storageAccesses = 0;
  const view = await mountHook();
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);
  assert.equal(storageAccesses, 0, "mobil darf localStorage nicht einmal lesen");

  await view.run((api) => api.openSidebar());
  await view.run((api) => api.toggleSidebar());
  await view.run((api) => api.closeSidebar());
  assert.equal(view.state.sidebarOpen, false);
  assert.equal(storageAccesses, 0);
  assert.deepEqual(storage.calls, { reads: [], writes: [] });
  await view.unmount();
});

test("ein Wechsel auf mobil schliesst und zurueck auf Desktop liest wieder den Speicher", async () => {
  media = createMatchMedia(1440, 900);
  storage = createStorage({ "omp-web:sidebar-open": "false" });
  storageAccesses = 0;
  const view = await mountHook();
  assert.equal(view.state.mode, "fixed");
  assert.equal(view.state.sidebarOpen, false);

  const readsBefore = storage.calls.reads.length;
  const accessesBefore = storageAccesses;
  await act(async () => {
    media.setViewport(390, 844);
  });
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);
  assert.equal(storage.calls.reads.length, readsBefore, "mobil liest nicht aus dem Speicher");
  assert.equal(storageAccesses, accessesBefore, "mobil fasst localStorage nicht an");
  assert.deepEqual(storage.calls.writes, []);

  await act(async () => {
    media.setViewport(1080, 1920);
  });
  assert.equal(view.state.mode, "overlay");
  assert.equal(view.state.sidebarOpen, false, "zurueck aus dem Speicher gelesen");

  await view.run((api) => api.toggleSidebar());
  assert.equal(view.state.sidebarOpen, true);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "true");

  const writesBefore = storage.calls.writes.length;
  await act(async () => {
    media.setViewport(390, 844);
  });
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);
  assert.equal(storage.calls.writes.length, writesBefore, "Moduswechsel schreibt nicht");

  await act(async () => {
    media.setViewport(1440, 900);
  });
  assert.equal(view.state.mode, "fixed");
  assert.equal(view.state.sidebarOpen, true, "zurueck auf Desktop gilt der gespeicherte Zustand");
  await view.unmount();
});

test("Drehung aus mobil (<=640) in den Overlay-Modus oeffnet die Sidebar nicht automatisch", async () => {
  media = createMatchMedia(390, 844);
  storage = createStorage();
  const view = await mountHook();
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);

  await act(async () => {
    media.setViewport(844, 390);
  });
  assert.equal(view.state.mode, "overlay");
  assert.equal(view.state.sidebarOpen, false, "aus mobil darf Overlay nicht ungefragt aufgehen");
  assert.deepEqual(storage.calls.writes, [], "die Drehung schreibt nicht in den Speicher");

  await view.run((api) => api.toggleSidebar());
  assert.equal(view.state.sidebarOpen, true, "der Rail-Toggle oeffnet das Overlay danach");
  assert.equal(storage.values.get("omp-web:sidebar-open"), "true");

  await act(async () => {
    media.setViewport(390, 844);
  });
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);

  await act(async () => {
    media.setViewport(844, 390);
  });
  assert.equal(view.state.mode, "overlay");
  assert.equal(view.state.sidebarOpen, false, "jede Rueckkehr aus mobil bleibt zugesperrt");
  await view.unmount();
});

test("Rotation + sofortiger Toggle oeffnet die Sidebar, auch ohne vorherigen Snapshot", async () => {
  media = createMatchMedia(390, 844);
  storage = createStorage();
  const view = await mountHook();
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);

  // Der Viewport ist bereits im Overlay, der Media-Change-Listener steht aber
  // noch aus (Browser-Ereignis asynchron): Toggle muss trotzdem oeffnen.
  media.setViewport(844, 390, { notify: false });
  assert.deepEqual(storage.calls.writes, [], "der stille Wechsel schreibt nicht in den Speicher");
  await view.run((api) => api.toggleSidebar());
  assert.equal(view.state.mode, "overlay");
  assert.equal(view.state.sidebarOpen, true, "Toggle direkt nach der Drehung oeffnet");
  assert.deepEqual(storage.calls.writes.at(-1), ["omp-web:sidebar-open", "true"]);
  assert.equal(storage.values.get("omp-web:sidebar-open"), "true");
  await view.unmount();
});

test("Rotation + Toggle im selben Task oeffnet die Sidebar", async () => {
  media = createMatchMedia(390, 844);
  storage = createStorage();
  const view = await mountHook();
  await act(async () => {
    media.setViewport(844, 390);
    view.state.toggleSidebar();
  });
  assert.equal(view.state.mode, "overlay");
  assert.equal(view.state.sidebarOpen, true);
  assert.deepEqual(storage.calls.writes.at(-1), ["omp-web:sidebar-open", "true"]);
  await view.unmount();
});

test("Drehung aus mobil auf Desktop-Fixmodus >=1081 liest den Speicher wie bisher", async () => {
  media = createMatchMedia(390, 844);
  storage = createStorage();
  const view = await mountHook();
  assert.equal(view.state.mode, "mobile");
  assert.equal(view.state.sidebarOpen, false);

  await act(async () => {
    media.setViewport(1440, 900);
  });
  assert.equal(view.state.mode, "fixed");
  assert.equal(view.state.sidebarOpen, true, "fixed bleibt beim gespeicherten Default offen");
  await view.unmount();
});

test("ohne window.matchMedia rendert der Hook fixed/open und Aktionen sind no-op", async () => {
  media = createMatchMedia(390, 844);
  storage = createStorage({ "omp-web:sidebar-open": "false" });
  storageAccesses = 0;
  matchMediaAvailable = false;
  try {
    const view = await mountHook();
    assert.equal(view.state.mode, "fixed");
    assert.equal(view.state.sidebarOpen, true);

    await view.run((api) => api.openSidebar());
    await view.run((api) => api.closeSidebar());
    await view.run((api) => api.toggleSidebar());
    assert.equal(view.state.mode, "fixed");
    assert.equal(view.state.sidebarOpen, true);
    assert.equal(storageAccesses, 0, "ohne matchMedia darf localStorage nicht angefasst werden");
    assert.deepEqual(storage.calls, { reads: [], writes: [] });
    assert.deepEqual(media.queries(), [], "ohne matchMedia werden keine Queries ausgewertet");

    await view.unmount();
  } finally {
    matchMediaAvailable = true;
  }
});

test("SSR und Erstrender sind fixed/open ohne innerWidth-Fallback", () => {
  media = createMatchMedia(390, 844);
  storage = createStorage({ "omp-web:sidebar-open": "false" });
  win.innerWidth = 390;
  storageAccesses = 0;
  function Probe() {
    const state = useSidebarMode();
    return React.createElement("span", null, `${state.mode}:${state.sidebarOpen}`);
  }
  const html = renderToString(React.createElement(Probe));
  assert.match(html, /fixed:true/);
  assert.equal(storageAccesses, 0, "SSR fasst localStorage nicht an");
  assert.deepEqual(storage.calls, { reads: [], writes: [] });
  assert.deepEqual(media.queries(), [], "SSR wertet keine Media Queries aus");
});
