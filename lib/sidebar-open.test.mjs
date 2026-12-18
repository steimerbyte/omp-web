import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const {
  SIDEBAR_OPEN_STORAGE_KEY,
  readSidebarOpen,
  writeSidebarOpen,
} = await jiti.import("./sidebar-open.ts");

const DESKTOP_QUERY = "(min-width: 641px)";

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

function createWindow({ matches, storage = createStorage(), queries = [] } = {}) {
  return {
    queries,
    storage,
    matchMedia(query) {
      queries.push(query);
      return { matches: query === DESKTOP_QUERY ? matches : false, media: query };
    },
    localStorage: storage,
  };
}

test("der Speicherschluessel ist omp-web:sidebar-open", () => {
  assert.equal(SIDEBAR_OPEN_STORAGE_KEY, "omp-web:sidebar-open");
});

test("ohne gespeicherten Wert ist die Seitenleiste offen", () => {
  const win = createWindow({ matches: true });
  assert.equal(readSidebarOpen(win), true);
  assert.deepEqual(win.queries, [DESKTOP_QUERY]);
  assert.equal(win.storage.calls.writes.length, 0);
});

test("true und false werden gelesen, kaputte Werte fallen auf offen zurueck", () => {
  const stored = (value) => {
    const win = createWindow({ matches: true, storage: createStorage({ [SIDEBAR_OPEN_STORAGE_KEY]: value }) });
    return readSidebarOpen(win);
  };
  assert.equal(stored("true"), true);
  assert.equal(stored("false"), false);
  assert.equal(stored(""), true);
  assert.equal(stored("maybe"), true);
  assert.equal(stored("TRUE"), true);
});

test("schreiben speichert true/false und lesen stellt den Zustand wieder her", () => {
  const win = createWindow({ matches: true });
  writeSidebarOpen(win, false);
  assert.deepEqual(win.storage.calls.writes, [[SIDEBAR_OPEN_STORAGE_KEY, "false"]]);
  assert.equal(readSidebarOpen(win), false);

  writeSidebarOpen(win, true);
  assert.deepEqual(win.storage.calls.writes.at(-1), [SIDEBAR_OPEN_STORAGE_KEY, "true"]);
  assert.equal(readSidebarOpen(win), true);
});

test("mobil wird localStorage weder gelesen noch geschrieben", () => {
  const storage = createStorage({ [SIDEBAR_OPEN_STORAGE_KEY]: "false" });
  let storageAccesses = 0;
  const win = {
    queries: [],
    matchMedia(query) {
      this.queries.push(query);
      return { matches: false, media: query };
    },
    get localStorage() {
      storageAccesses += 1;
      return storage;
    },
  };

  assert.equal(readSidebarOpen(win), true);
  writeSidebarOpen(win, false);
  writeSidebarOpen(win, true);
  assert.equal(storageAccesses, 0, "mobil darf localStorage nicht einmal angefasst werden");
  assert.deepEqual(storage.calls.reads, []);
  assert.deepEqual(storage.calls.writes, []);
  assert.deepEqual(win.queries, [DESKTOP_QUERY, DESKTOP_QUERY, DESKTOP_QUERY]);
});

test("Storage-Fehler brechen weder lesen noch schreiben", () => {
  const unavailable = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
  };
  const win = createWindow({ matches: true, storage: unavailable });
  assert.equal(readSidebarOpen(win), true);
  assert.doesNotThrow(() => writeSidebarOpen(win, false));

  const blockedWindow = {
    matchMedia: () => ({ matches: true }),
  };
  Object.defineProperty(blockedWindow, "localStorage", {
    get() { throw new DOMException("blocked", "SecurityError"); },
  });
  assert.equal(readSidebarOpen(blockedWindow), true);
  assert.doesNotThrow(() => writeSidebarOpen(blockedWindow, false));
});

test("ohne Fenster oder matchMedia bleibt der Default offen und schreiben ist ein No-op", () => {
  assert.equal(readSidebarOpen(undefined), true);
  assert.equal(readSidebarOpen(null), true);
  assert.equal(readSidebarOpen({}), true);
  assert.doesNotThrow(() => writeSidebarOpen(undefined, false));

  const throwingStorage = createStorage();
  const throwing = {
    matchMedia() { throw new Error("unsupported"); },
    localStorage: throwingStorage,
  };
  assert.equal(readSidebarOpen(throwing), true);
  assert.doesNotThrow(() => writeSidebarOpen(throwing, false));
  assert.deepEqual(throwingStorage.calls, { reads: [], writes: [] });
});
