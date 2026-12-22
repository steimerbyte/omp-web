import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as linkedom from "linkedom";
import React from "react";
import { createJiti } from "jiti";

/**
 * Die Kalenderansicht — im Browser gemessen, nicht im Quelltext gelesen.
 *
 * ### Warum ein Harness noetig ist
 *
 * Zwei der Befunde liegen in der *Verdrahtung* zwischen Ansicht und
 * Rechenlogik: welche Verschiebung eine Zelle anstoesst, und welches
 * Ereignis der Client abwartet. Beides steht im Quelltext an zwei
 * verschiedenen Stellen, und ein Quelltext-Vergleich beweist nichts: derselbe
 * Aufruf ist in der Monatsansicht richtig und in der Wochenansicht falsch.
 *
 * Der Harness montiert darum die echte Komponente, fuehrt echte
 * Drag-and-Drop-Ereignisse aus und liest danach das, was der Benutzer
 * sieht.
 */

/**
 * Die Termine, die der Server in diesem Test liefert.
 *
 * Die Daten liegen im *heutigen* Monat: die Ansicht zeigt den Monat des
 * heutigen Tages, und ein Termin in einem anderen Monat taucht in ihr gar
 * nicht auf. Der Test rechnet deshalb mit dem heutigen Datum.
 */
function pad(value) {
  return String(value).padStart(2, "0");
}

const today = new Date();

/**
 * Der Tag, an dem der Termin liegt.
 *
 * Es ist der **Mittwoch der aktuellen Woche** — der Mittwoch, weil er in
 * jeder Woche liegt, und die aktuelle Woche, weil die Wochenansicht genau
 * diese sieben Tage zeigt. Der Monatsraster zeigt denselben Monat, also
 * taucht der Termin in beiden Ansichten auf.
 */
const EVENT_DAY = (() => {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const wednesday = new Date(monday);
  wednesday.setDate(wednesday.getDate() + 2);
  return `${wednesday.getFullYear()}-${pad(wednesday.getMonth() + 1)}-${pad(wednesday.getDate())}`;
})();

const EVENTS = [
  {
    id: "timed-1",
    title: "Teammeeting",
    description: undefined,
    location: undefined,
    start: `${EVENT_DAY}T15:00`,
    end: `${EVENT_DAY}T16:30`,
    allDay: false,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "all-1",
    title: "Urlaub",
    description: undefined,
    location: undefined,
    start: `${EVENT_DAY}T00:00:00Z`.slice(0, 10),
    end: `${EVENT_DAY}T00:00:00Z`.slice(0, 10),
    allDay: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
];

/** Die Anfragen, die der Server in diesem Test bekommen hat. */
const requests = [];
const dom = linkedom.parseHTML(`<!doctype html><html><body></body></html>`);
const win = dom.window;
const fakeNavigator = { userAgent: "test", languages: ["de-DE"], language: "de-DE", platform: "linux" };

win.getComputedStyle = () => new Proxy({}, {
  get: (_target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : "0px"),
});

globalThis.window = new Proxy(win, {
  get(target, prop) {
    if (prop === "navigator") return fakeNavigator;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
globalThis.document = win.document;
globalThis.navigator = fakeNavigator;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
/**
 * Die ResizeObserver, die waehrend eines Mounts angelegt wurden.
 *
 * Der Kalender-Wafer haengt an der Rueckmeldung des Beobachters auf Container
 * und heutigem Tag; der Wafer-Test stoesst sie von Hand an, weil linkedom
 * kein Layout und damit keine echten Groessenaenderungen kennt.
 */
const resizeObservers = [];
globalThis.ResizeObserver = class {
  constructor(callback) {
    this.callback = callback;
    this.targets = [];
    resizeObservers.push(this);
  }
  observe(target) {
    if (!this.targets.includes(target)) this.targets.push(target);
  }
  unobserve(target) {
    this.targets = this.targets.filter((entry) => entry !== target);
  }
  disconnect() {
    this.targets = [];
  }
};
globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
for (const [name, value] of Object.entries(linkedom)) {
  if (name === "parseHTML" || name === "default") continue;
  if (typeof value === "function" && /^[A-Z]/.test(name)) globalThis[name] = value;
}
for (const name of Object.keys(win)) {
  if (name === "window") continue;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  if (descriptor && !descriptor.writable) continue;
  globalThis[name] = win[name];
}
globalThis.Event = win.Event;
globalThis.EventTarget = win.EventTarget;
globalThis.NodeFilter = win.NodeFilter ?? { SHOW_ELEMENT: 1 };

// React 19 schaltet seinen `change`-Pfad an der Existenz von `oninput` auf dem
// `document` fest, und er fragt das beim Auswerten von `react-dom` ab — nicht
// beim Dispatchen. linkedom hat `oninput` nicht, also fiel
// `isInputEventSupported` in diesem Harness dauerhaft auf `false` und
// `onChange` an kontrollierten Feldern wurde nie gerufen.
//
// `attachEvent`/`detachEvent` braucht der alte Input-Polyfill, den React
// nimmt, wenn `isInputEventSupported` false ist. Gemessen 2026-10-20 in
// `app/login/login-username-prefill.test.mjs`.
win.document.oninput = null;
win.document.onchange = null;
win.HTMLElement.prototype.attachEvent = function attachEvent(type, handler) {
  this.addEventListener(type.replace(/^on/, ""), handler);
};
win.HTMLElement.prototype.detachEvent = function detachEvent(type, handler) {
  this.removeEventListener(type.replace(/^on/, ""), handler);
};

// linkedom kennt keinen Fokus: `focus()` ist ein Nop, `document.activeElement`
// bleibt leer. Der Test prueft aber, dass die Tagesuebersicht den Fokus an die
// Zelle zurueckgibt — also merkt sich der Harness das zuletzt fokussierte
// Element, so wie ein Browser es taete. Radix' Fokusfalle ruft `focus()`
// waehrend des Oeffnens; genau deshalb ist der letzte Aufruf nach dem
// Schliessen die Aussage.
let focusedElement = null;
Object.defineProperty(win.document, "activeElement", {
  configurable: true,
  get: () => focusedElement,
});
// `this` ist hier das Element: der Stub ersetzt die Browser-Methode, und eine
// Pfeilfunktion kennt ihren Empfaenger nicht.
win.HTMLElement.prototype.focus = function focus() {
  // eslint-disable-next-line @typescript-eslint/no-this-alias
  focusedElement = this;
};
win.matchMedia = () => ({
  matches: false,
  media: "",
  addEventListener() {}, removeEventListener() {},
  addListener() {}, removeListener() {},
  onchange: null,
  dispatchEvent() { return false; },
});
globalThis.matchMedia = win.matchMedia;

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
  clear: () => { storage.clear(); },
};
win.localStorage = globalThis.localStorage;

/**
 * Die Termine, die der Testserver ausliefert.
 *
 * Veraenderlich, damit ein Test eine andere Datenlage stellen kann (etwa
 * zwoelf Termine an einem Tag); `mount()` liest sie beim Start.
 */
let serverEvents = EVENTS;

/**
 * Der Server des Tests.
 *
 * `GET /api/calendar` liefert die Testtermine, `PATCH` merkt sich den
 * Body — an dem liest der Test ab, was die Oberflaeche dem Server wirklich
 * schickt.
 */
globalThis.fetch = async (url, init) => {
  requests.push({ url: String(url), method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body) : null });
  if (String(url).includes("/api/calendar/events")) return { ok: true, json: async () => ({}) };
  return { ok: true, json: async () => ({ events: serverEvents, event: serverEvents[0] }) };
};

/**
 * Der Ereignisstrom des Servers.
 *
 * `EventSource` gibt es in Bun nicht; die Kalenderansicht oeffnet ihn beim
 * Start. Der Ersatz tut nichts — der Test prueft die *Verdrahtung* der
 * Oberflaeche, nicht den Strom.
 */
globalThis.EventSource = class {
  constructor(url) { this.url = url; }
  addEventListener() {}
  removeEventListener() {}
  close() {}
};

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { CalendarView, visibleEventCount } = await jiti.import("../CalendarView.tsx");
// Die deutschen Texte des Kalenders — die Quelle der Beschriftungen. Der Test
// schreibt sie nicht noch einmal hin.
const { deLocale } = await jiti.import("@/lib/i18n/messages/de.ts");
const deMessages = deLocale.messages;
// Das Raster und die Monatsrechnung der Ansicht — der Test baut sie nicht
// nach, er benutzt sie.
const { buildMonthGrid, formatGermanLongDate } = await jiti.import("@/lib/calendar.ts");
const { shiftMonth, todayDateString } = await jiti.import("../calendar/calendar-model.ts");
const { createRoot } = await import("react-dom/client");
const { act } = await import("react");

async function mount() {
  requests.length = 0;
  resizeObservers.length = 0;
  win.document.body.innerHTML = "";
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(React.createElement(CalendarView)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  return { container, root };
}

/** Der Knopf mit dem gegebenen Text. */
const buttonWith = (text) => [...win.document.querySelectorAll("button")].find((b) => b.textContent.trim() === text);

/** Schaltet ueber die Tab-Leiste in eine Ansicht (mobil startet die Agenda). */
async function showMode(key) {
  const tab = buttonWith(deMessages[key]);
  assert.ok(tab, `der Reiter ${key} fehlt`);
  await act(async () => { tab.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
}

/** Ein Element ueber seine Kennung. */
const byId = (id) => win.document.getElementById(id);

/** Ein Eingabefeld ueber seine Beschriftung. */
/**
 * Datums- und Zeitfelder sind Schaltflaechen, die ihre Wahl oeffnen — der
 * Wert steht als Text darin, nicht in einem Eingabefeld.
 */
const feld = (kind, which) => win.document.querySelector(`[data-picker-open="${kind}"][data-picker-for="${which}"]`);
const feldText = (kind, which) => feld(kind, which)?.textContent.trim();

/** Das Datum eines Termintags in der Schreibweise des Dialogs: `TT.MM.JJJJ`. */
const formatDay = (date) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;

/** Die offene Tagesuebersicht. */
const sheet = () => win.document.querySelector("[data-cal-day-sheet]");

/** Der Knopf in der Zelle, der die Tagesuebersicht oeffnet. */
const dayButton = (cell) => cell.querySelector("[data-cal-open-day]");

/** Die Uebersicht eines Tages oeffnen — wie ein Klick auf die Zelle. */
async function openDay(cell) {
  await act(async () => {
    dayButton(cell).click();
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
}

/** Der Chip (der ziehbare Termin) mit dem gegebenen Titel. */
const chipWith = (title) =>
  [...win.document.querySelectorAll("[draggable=true]")].find((c) => c.textContent.includes(title));

/** Ein Drag-and-Drop, wie der Browser ihn erzeugt. */
function dragEvent(type, id) {
  const event = new win.Event(type, { bubbles: true, cancelable: true });
  const store = new Map();
  if (id) store.set("text/plain", id);
  event.dataTransfer = {
    getData: (format) => store.get(format) ?? "",
    setData: (format, value) => { store.set(format, value); },
    effectAllowed: "all",
    dropEffect: "move",
  };
  return event;
}

/** Die PATCH-Anfrage, die der Test gerade ausgeloest hat. */
const patchRequest = () => requests.find((r) => r.method === "PATCH");

test("ein Termin, der in der Monatsansicht auf einen anderen Tag gezogen wird, behaelt seine Uhrzeit", async () => {
  const { root } = await mount();

  const chip = chipWith("Teammeeting");
  assert.ok(chip, "der Termin-Chip wurde nicht gerendert");

  // Das Monatsraster: sechs Zeilen, sieben Spalten.
  const grid = [...win.document.querySelectorAll("div")].find(
    (d) => d.style.gridTemplateRows === "repeat(6, 1fr)",
  );
  assert.ok(grid, "das Monatsraster wurde nicht gerendert");

  // Das Raster beginnt am Montag der Woche vor dem 1. des Monats. Der
  // Zieltag ist der 20. — der Abstand vom 1. bis zum 20. ist 19 Tage, plus
  // der Versatz bis zum Montag.
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const index = offset + 19;
  const target = grid.children[index];
  assert.ok(target, "die Zielzelle wurde nicht gefunden");

  await act(async () => {
    chip.dispatchEvent(dragEvent("dragstart", "timed-1"));
    target.dispatchEvent(dragEvent("dragover", "timed-1"));
    target.dispatchEvent(dragEvent("drop", "timed-1"));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  const patch = patchRequest();
  assert.ok(patch, "es wurde keine PATCH-Anfrage geschickt");
  assert.equal(
    patch.body.start,
    `2026-${pad(today.getMonth() + 1)}-20T15:00`,
    "die Uhrzeit des Termins ging beim Ziehen verloren",
  );

  await act(async () => { root.unmount(); });
});

test("eine Tageszelle nimmt den Zug schon beim Betreten an", async () => {
  // Chromium feuert beim Betreten einer neuen Zelle zuerst `dragenter` und
  // `dragover` erst mit der naechsten Mausbewegung. Der Browser gilt den Zug
  // nur als angenommen, wenn das zuletzt gelieferte Ereignis abgebrochen
  // wurde — ohne diesen Abbruch verweigert Chromium den Fall und es kommt
  // kein `drop` an. Gemessen im Browser: ohne `dragenter` kein `drop`, mit
  // `dragenter` ein `drop`.
  const { root } = await mount();

  const grid = [...win.document.querySelectorAll("div")].find(
    (d) => d.style.gridTemplateRows === "repeat(6, 1fr)",
  );
  assert.ok(grid, "das Monatsraster wurde nicht gerendert");

  const target = grid.children[10];
  assert.ok(target, "die Zielzelle wurde nicht gefunden");

  await act(async () => {
    const entered = dragEvent("dragenter", "timed-1");
    target.dispatchEvent(entered);
    assert.equal(
      entered.defaultPrevented,
      true,
      "die Tageszelle bricht `dragenter` nicht ab — Chromium verweigert dann den Fall",
    );
  });

  await act(async () => { root.unmount(); });
});

test("ein Fehler beim Speichern erscheint nicht als englischer Servertext", async () => {
  // Kein eigener Server fuer diesen Test: er schickt keine Anfrage ab, sondern
  // liest den Quelltext der Ansicht. Ein ausgetauschter `fetch` waere hier
  // nicht nur unnoetig, sondern schaedlich — ein nicht zurueckgesetzter Ersatz
  // laesst alle spaeteren Tests auf einem fremden Datenstand sitzen.
  const { root } = await mount();

  // Die Kette, die ein Serverfehler in der Oberflaeche nimmt: der Hook
  // wirft den Text des Servers weiter, und die Ansicht zeigt ihn an.
  // Geprueft wird deshalb die *Quelle* der Anzeige — im Browser laesst sich
  // der Klickpfad in diesem Harness nicht bis zum Absenden des Formulars
  // durchspielen, und die Kette selbst ist an drei Stellen ablesbar.
  //
  // Geprueft wird die Absicht, nicht die Form: eine Zeile, die den
  // Servertext uebernimmt, ist ein Fehler — unabhaengig davon, ob sie
  // `cause.message`, `cause.toString()` oder einen Umweg ueber eine
  // Zwischenvariable benutzt.
  const viewSource = await readFile(new URL("../CalendarView.tsx", import.meta.url), "utf8");
  const noticeLines = viewSource.split("\n").filter((line) => line.includes("setNotice("));
  assert.ok(noticeLines.length > 0, "es wird ueberhaupt eine Meldung angezeigt");
  // Der Fehler des *offenen Dialogs* hat einen eigenen Zustand: er steht
  // im Dialog, weil die Meldungsleiste der Ansicht hinter dem Radix-Overlay
  // liegt und damit nicht lesbar ist. Auch dort darf der Servertext nicht
  // unuebersetzt erscheinen.
  const dialogErrorLines = viewSource.split("\n").filter((line) => line.includes("setDialogError("));
  assert.ok(dialogErrorLines.length > 0, "der Dialog bekommt keinen Fehler weitergereicht");
  for (const line of [...noticeLines, ...dialogErrorLines]) {
    assert.doesNotMatch(
      line,
      /cause\.message|cause\.toString/,
      `der Servertext wird unuebersetzt angezeigt: ${line.trim()}`,
    );
  }

  // Und der Fehler des Dialogs erreicht den Dialog auch wirklich: ohne
  // dieses Prop koennte die Meldung im Dialog gar nicht erscheinen.
  assert.match(
    viewSource,
    /error=\{dialogError\}/,
    "der Dialog bekommt den Fehler nicht weitergereicht",
  );

  await act(async () => { root.unmount(); });
});

test("ein Termin, der in der Wochenansicht auf eine andere Stunde gezogen wird, behaelt seine Dauer", async () => {
  const { root } = await mount();

  // Auf die Wochenansicht umschalten.
  const weekTab = buttonWith("Woche");
  assert.ok(weekTab, "der Reiter 'Woche' wurde nicht gerendert");
  await act(async () => { weekTab.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  const chip = chipWith("Teammeeting");
  assert.ok(chip, "der Termin-Chip wurde nicht gerendert");

  // Die Zielzelle: die Stundenspalte des Tages, auf die gezogen wird. Das
  // Stundenraster hat eine Spalte je Tag; gesucht wird die Spalte des
  // Ereignistages, und daraus die Zelle der Stunde 9.
  const columns = [...win.document.querySelectorAll("div")].filter(
    (d) => d.style.gridTemplateColumns?.startsWith("56px repeat(") && d.style.minHeight,
  );
  assert.ok(columns.length > 0, "das Stundenraster wurde nicht gerendert");
  const body = columns[columns.length - 1];

  // Die Spalte des Tages, an dem der Termin liegt.
  const dayIndex = (new Date(`${EVENT_DAY}T00:00:00`).getDay() + 6) % 7;
  const column = body.children[dayIndex + 1];
  assert.ok(column, "die Tagespalte wurde nicht gefunden");

  // Die Zelle der Stunde 9 (die elfte Zelle, weil die Stunde 0 die erste ist).
  const hourCell = column.children[9];
  assert.ok(hourCell, "die Stundenzelle wurde nicht gefunden");

  await act(async () => {
    chip.dispatchEvent(dragEvent("dragstart", "timed-1"));
    hourCell.dispatchEvent(dragEvent("dragover", "timed-1"));
    hourCell.dispatchEvent(dragEvent("drop", "timed-1"));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  const patch = patchRequest();
  assert.ok(patch, "es wurde keine PATCH-Anfrage geschickt");
  assert.equal(patch.body.start, `${EVENT_DAY}T09:00`, "der Termin landete nicht auf der Zielstunde");
  assert.equal(patch.body.end, `${EVENT_DAY}T10:30`, "die Dauer des Termins ging beim Ziehen verloren");

  await act(async () => { root.unmount(); });
});

// ------------------------- der Tag mit vielen Terminen als Zwischenschritt --

/**
 * Misst den Test als schmalen Bildschirm.
 *
 * `useIsMobile` liest die Breite ueber `matchMedia`; das ist der einzige Weg,
 * der Ansicht einen 390-Pixel-Bildschirm zu sagen. Der Austausch gilt nur
 * fuer die Dauer des Aufrufs.
 */
async function withMobile(run) {
  const original = win.matchMedia;
  win.matchMedia = (query) => ({
    matches: query.includes("max-width: 640px"),
    media: query,
    addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {},
    onchange: null,
    dispatchEvent() { return false; },
  });
  try {
    return await run();
  } finally {
    win.matchMedia = original;
  }
}

test("schmal: ein Klick auf einen Tag oeffnet die Tagesuebersicht", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    await showMode("calendar.month");

    const chip = chipWith("Urlaub");
    assert.ok(chip, "der Termin-Chip wurde nicht gerendert");
    const cell = chip.closest("[data-cal-cell]");
    assert.ok(cell, "die Tageszelle wurde nicht gefunden");

    await openDay(cell);

    // Der Termin-Dialog ist **nicht** aufgegangen: erst kommt die Uebersicht.
    assert.equal(byId("calendar-title"), null, "der Termin-Dialog ging ohne Zwischenschritt auf");
    assert.ok(sheet(), "die Tagesuebersicht wurde nicht geoeffnet");
    // Schmal ist die Uebersicht ein Bottom-Sheet: volle Breite, unten
    // verankert, oben abgerundet, auf 86dvh gekappt.
    assert.equal(sheet().getAttribute("data-cal-sheet-layout"), "bottom");
    assert.equal(sheet().getAttribute("aria-modal"), "true");
    assert.equal(sheet().style.maxWidth, "none", "das Bottom-Sheet ist nicht volle Breite");
    assert.equal(sheet().style.width, "100%");
    assert.ok(["0", "0px"].includes(sheet().style.bottom), `bottom: ${sheet().style.bottom}`);
    assert.equal(sheet().style.top, "auto");
    assert.ok(["0", "0px"].includes(sheet().style.left), `left: ${sheet().style.left}`);
    assert.ok(["0", "0px"].includes(sheet().style.right), `right: ${sheet().style.right}`);
    assert.equal(sheet().style.translate, "none", "Tailwind-translate verschiebt das Bottom-Sheet (D02)");
    assert.equal(sheet().style.borderRadius, "16px 16px 0 0");
    assert.equal(sheet().style.maxHeight, "86dvh");
    assert.ok(
      sheet().textContent.includes(deMessages["calendar.eventCountMany"].replace("{count}", "2")),
      "die Tagesuebersicht nennt nicht beide Termine",
    );

    // Die Liste nennt beide Termine des Tages und ihre Uhrzeit.
    const rows = [...sheet().querySelectorAll("button")].filter(
      (button) => button.textContent.includes("Teammeeting") || button.textContent.includes("Urlaub"),
    );
    assert.equal(rows.length, 2, "die Liste zeigt nicht alle Termine des Tages");
    const meeting = rows.find((row) => row.textContent.includes("Teammeeting"));
    assert.match(meeting.textContent, /15:00–16:30/, "die Uhrzeit des Termins fehlt in der Liste");

    // Und *daraus* kommt der Dialog, mit dem gewaehlten Termin.
    await act(async () => { meeting.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

    const title = byId("calendar-title");
    assert.ok(title, "der Termin-Dialog ging aus der Liste nicht auf");
    assert.equal(title.value, "Teammeeting", "der Dialog hat nicht den gewaehlten Termin gefuellt");

    await act(async () => { root.unmount(); });
  });
});

test("breit: ein Klick auf einen Tag oeffnet die Uebersicht statt direkt anzulegen", async () => {
  const { root } = await mount();

  const chip = chipWith("Teammeeting");
  assert.ok(chip, "der Termin-Chip wurde nicht gerendert");
  const cell = chip.closest("[data-cal-cell]");
  assert.ok(cell, "die Tageszelle wurde nicht gefunden");

  // Auf dem Desktop gibt es keinen zweiten Weg: der Klick auf die Zelle
  // oeffnet die Uebersicht, auch wenn alle Termine sichtbar sind.
  await openDay(cell);

  assert.ok(sheet(), "die Tagesuebersicht wurde nicht geoeffnet");
  assert.equal(byId("calendar-title"), null, "der Termin-Dialog ging direkt auf");
  const rows = [...sheet().querySelectorAll("button")].filter(
    (button) => button.textContent.includes("Teammeeting") || button.textContent.includes("Urlaub"),
  );
  assert.equal(rows.length, 2, "die Uebersicht zeigt nicht alle Termine des Tages");

  await act(async () => { root.unmount(); });
});

test("breit mit verdeckten Terminen: der Klick auf den Tag oeffnet die Liste", async () => {
  // Ohne Layout misst das Raster keine Hoehen, und `hiddenCount` bliebe 0.
  // Fuer diesen Fall bekommt der Test ein Layout: jede Zelle 50 Pixel hoch,
  // die Tageszeile 20, ein Termin-Chip 16 — damit passt genau ein Chip
  // hinein, und eine Zelle mit zwei Terminen verschluckt einen.
  const proto = win.HTMLElement.prototype;
  const originalRect = win.Element.prototype.getBoundingClientRect;
  Object.defineProperty(proto, "clientHeight", { configurable: true, get() { return 50; } });
  Object.defineProperty(proto, "offsetHeight", { configurable: true, get() { return 20; } });
  win.Element.prototype.getBoundingClientRect = () => ({
    height: 16, width: 100, top: 0, left: 0, right: 100, bottom: 16, x: 0, y: 0,
    toJSON() { return {}; },
  });

  try {
    const { root } = await mount();

    // Der Hinweis ist kein Knopf mehr — er ist ein Hinweis auf die Uebersicht,
    // die der Klick auf die Zelle oeffnet.
    const more = [...win.document.querySelectorAll("[data-cal-cell] *")]
      .find((element) => element.children.length === 0 && /^\+\d+ weitere$/.test(element.textContent.trim()));
    assert.ok(more, "der Hinweis „+N weitere\" wurde nicht gerendert");
    // Zwei Termine, Platz fuer einen: die Zelle verschluckt einen davon.
    assert.equal(more.textContent.trim(), "+2 weitere", "der Hinweis nennt nicht beide verdeckten Termine");
    const cell = more.closest("[data-cal-cell]");
    assert.ok(cell, "die Tageszelle wurde nicht gefunden");

    await openDay(cell);

    assert.equal(byId("calendar-title"), null, "der Termin-Dialog ging ohne Zwischenschritt auf");
    assert.ok(sheet(), "die Tagesuebersicht wurde nicht geoeffnet");
    // Der verdeckte Termin steht in der Liste — vorher war er nur ueber den
    // Wechsel in die Tagesansicht erreichbar.
    const rows = [...sheet().querySelectorAll("button")].filter(
      (button) => button.textContent.includes("Teammeeting") || button.textContent.includes("Urlaub"),
    );
    assert.equal(rows.length, 2, "die Liste zeigt nicht alle Termine des Tages");

    await act(async () => { root.unmount(); });
  } finally {
    delete proto.clientHeight;
    delete proto.offsetHeight;
    win.Element.prototype.getBoundingClientRect = originalRect;
  }
});

test("schmal: ein leerer Tag oeffnet die Uebersicht mit ihrem Leer-Text", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    await showMode("calendar.month");

    const empty = [...win.document.querySelectorAll("[data-cal-cell]")]
      .find((cell) => !cell.querySelector("[data-cal-chip]"));
    assert.ok(empty, "es gibt keine leere Tageszelle im Raster");

    await openDay(empty);

    // Auch ein leerer Tag hat jetzt eine Uebersicht: sie nennt die Leere und
    // traegt den Knopf, der den Termin anlegt. Ein Klick, der je nach
    // Bildschirmbreite etwas anderes tut, war die alte Regel.
    assert.ok(sheet(), "die Tagesuebersicht wurde nicht geoeffnet");
    assert.ok(
      sheet().textContent.includes(deMessages["calendar.emptyDay"]),
      "die Uebersicht nennt die Leere des Tages nicht",
    );
    assert.equal(byId("calendar-title"), null, "der Termin-Dialog ging direkt auf");

    await act(async () => { root.unmount(); });
  });
});

test("ein Klick auf einen leeren Tag oeffnet die Uebersicht, und ihr Knopf legt den Termin an", async () => {
  const { root } = await mount();

  // Die Zelle ohne Chip — dort gibt es nichts auszuwaehlen.
  const empty = [...win.document.querySelectorAll("[data-cal-cell]")]
    .find((cell) => !cell.querySelector("[data-cal-chip]"));
  assert.ok(empty, "es gibt keine leere Tageszelle im Raster");
  const emptyDay = empty.getAttribute("data-cal-date");

  await openDay(empty);

  // Der fette Knopf im Fuss — nicht der in der Kalender-Kopfzeile, der den
  // Termin am gewaehlten Tag des Kalenders anlegt.
  const create = [...sheet().querySelectorAll("button")]
    .find((button) => button.textContent.trim() === deMessages["calendar.addEvent"]);
  assert.ok(create, "der Knopf „Termin hinzufügen\" fehlt in der Uebersicht");
  assert.equal(create.style.minHeight, "48px", "der Knopf ist keine 48 Pixel hoch");
  assert.ok(create.style.flex.length > 0 || create.style.width.length > 0, "der Knopf waechst nicht");

  await act(async () => { create.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const title = byId("calendar-title");
  assert.ok(title, "der Termin-Dialog ging aus der Uebersicht nicht auf");
  assert.equal(title.value, "", "der Dialog ist nicht leer");
  assert.equal(feldText("date", "start"), formatDay(emptyDay), "der neue Termin steht nicht am Tag der Uebersicht");
  // Ein neuer Termin bringt seine Uhrzeit selbst mit: 09:00 bis 10:00.
  assert.equal(
    feldText("time", "start"),
    "09:00",
    "der neue Termin hat keine Beginnzeit",
  );

  await act(async () => { root.unmount(); });
});

test("schmal: die Kopfzeile bricht um und alle Aktionen bleiben als 44-px-Ziele erreichbar", async () => {
  // Der Ueberlauf entstand, als die Aktionskapsel (ICS importieren,
  // Erinnerungen erlauben, Neuer Termin) als eine nicht umbrechende Zeile
  // ueber 440 px breit war und die Aktionsgruppe mit `min-content` nicht
  // schrumpfen durfte. Damit alle drei Knoepfe wirklich gerendert werden,
  // gibt es einen kunftigen Termin und eine noch nicht gefragte
  // Benachrichtigungs-Erlaubnis.
  const previousEvents = serverEvents;
  const previousNotification = win.Notification;
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const tomorrowDay = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
  serverEvents = [
    {
      id: "future-header",
      title: "Zukunft",
      description: undefined,
      location: undefined,
      start: `${tomorrowDay}T12:00`,
      end: `${tomorrowDay}T13:00`,
      allDay: false,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ];
  win.Notification = { permission: "default", requestPermission: async () => "default" };
  try {
    await withMobile(async () => {
      const { root } = await mount();
      try {
        const rootEl = win.document.querySelector("[data-cal-root]");
        const header = rootEl.querySelector("header");
        assert.ok(header, "die Kalender-Kopfzeile fehlt");
        // Sticky-faehig: positioned, ueber dem Inhalt, nicht schrumpfend.
        assert.equal(header.style.position, "relative");
        assert.equal(header.style.zIndex, "2");
        assert.equal(header.style.flexShrink, "0");
        assert.equal(header.style.flexWrap, "wrap", "die Kopfzeile bricht auf schmalen Viewports nicht um");
        const titleBlock = header.querySelector("h1").parentElement;
        assert.equal(
          titleBlock.style.flex,
          "1 1 100%",
          "die Ueberschrift bekommt schmal keine volle Zeile und wuerde abgeschnitten",
        );

        const labelOf = (key) => deMessages[key];
        for (const key of ["calendar.previous", "calendar.today", "calendar.next"]) {
          const button = header.querySelector(`button[aria-label="${labelOf(key)}"]`);
          assert.ok(button, `der Navigationsknopf ${key} fehlt`);
          assert.equal(button.style.height, "44px", `${key} ist kein 44-px-Touchziel`);
          assert.equal(button.style.minWidth, "44px", `${key} ist kein 44-px-Touchziel`);
        }

        const tablist = header.querySelector('[role="tablist"]');
        assert.ok(tablist, "die Ansichtsumschaltung fehlt");
        assert.equal(tablist.style.width, "100%", "die Umschaltung fuellt die Kopfzeile nicht");
        for (const tab of [...tablist.querySelectorAll('[role="tab"]')]) {
          assert.equal(tab.style.height, "44px", "ein Ansichtsreiter ist kein 44-px-Touchziel");
          assert.equal(tab.style.flex, "1 1 0");
        }

        const buttonWithText = (text) =>
          [...header.querySelectorAll("button")].find((button) => button.textContent.trim() === text);
        const importButton = buttonWithText(labelOf("calendar.import.button"));
        const reminderButton = buttonWithText(labelOf("calendar.reminders.enable"));
        const newButton = buttonWithText(labelOf("calendar.newEvent"));
        assert.ok(importButton, "der Import-Knopf fehlt");
        assert.ok(reminderButton, "der Erinnerungs-Knopf fehlt");
        assert.ok(newButton, "der Neuer-Termin-Knopf fehlt");

        const capsule = importButton.parentElement;
        assert.equal(capsule, reminderButton.parentElement, "die Aktionsknoepfe stehen nicht in einer Kapsel");
        assert.equal(capsule, newButton.parentElement, "die Aktionsknoepfe stehen nicht in einer Kapsel");
        assert.equal(capsule.style.flexWrap, "wrap", "die Aktionskapsel bricht nicht um");
        assert.equal(capsule.style.width, "100%");
        assert.equal(capsule.style.flexShrink, "1", "die Aktionskapsel darf nicht auf ihrer Inhaltsbreite stehen bleiben");
        assert.ok(["0", "0px"].includes(capsule.style.minWidth), `unerwartete minWidth: ${capsule.style.minWidth}`);
        for (const button of [importButton, reminderButton, newButton]) {
          assert.equal(button.style.height, "44px", "ein Aktionsknopf ist kein 44-px-Touchziel");
          assert.equal(button.style.flex, "1 1 auto");
        }

        const group = capsule.parentElement;
        assert.equal(group.style.flexDirection, "column", "die Aktionsgruppe steht schmal nicht in einer eigenen Spalte");
        assert.equal(group.style.width, "100%");
        assert.ok(
          ["0", "0px"].includes(group.style.minWidth),
          `die Aktionsgruppe darf nicht ueber ihre Inhaltsbreite hinauswachsen (minWidth: ${group.style.minWidth})`,
        );
        assert.equal(group.style.flex, "1 1 100%", "die Aktionsgruppe nimmt schmal keine eigene Zeile ein");
      } finally {
        await act(async () => { root.unmount(); });
      }
    });
  } finally {
    serverEvents = previousEvents;
    if (previousNotification === undefined) delete win.Notification;
    else win.Notification = previousNotification;
  }
});

test("breit: die Kopfzeile behaelt ihr einzeiliges Desktop-Layout", async () => {
  const { root } = await mount();
  try {
    const rootEl = win.document.querySelector("[data-cal-root]");
    const header = rootEl.querySelector("header");
    const previous = header.querySelector(`button[aria-label="${deMessages["calendar.previous"]}"]`);
    assert.equal(previous.style.height, "28px");
    assert.equal(previous.style.minWidth, "28px");
    const tab = header.querySelector('[role="tab"]');
    assert.equal(tab.style.height, "28px");
    assert.equal(tab.style.flex, "");
    const tablist = header.querySelector('[role="tablist"]');
    assert.equal(tablist.style.width, "");
    const importButton = [...header.querySelectorAll("button")]
      .find((button) => button.textContent.trim() === deMessages["calendar.import.button"]);
    assert.equal(importButton.style.height, "32px");
    assert.equal(importButton.style.flex, "");
    assert.equal(importButton.parentElement.style.flexWrap, "");
    assert.equal(importButton.parentElement.parentElement.style.flexDirection, "row");
    assert.equal(importButton.parentElement.parentElement.style.minWidth, "min-content");
    const titleBlock = header.querySelector("h1").parentElement;
    assert.equal(titleBlock.style.flex, "1 1 120px");
    const chip = chipWith("Teammeeting");
    assert.ok(chip, "der Termin-Chip fehlt auf dem Desktop");
    assert.ok(chip.textContent.includes("15:00"), "desktop zeigt den Chip ohne Uhrzeit");
    assert.equal(chip.style.padding, "1px 5px");
    assert.equal(chip.style.borderLeft, "", "der Desktop-Chip traegt keine linke Klammer mehr");
    const chipDot = chip.querySelector('[data-cal-color-dot="true"]');
    assert.ok(chipDot, "die Farbscheibe des Desktop-Chips fehlt");
    assert.equal(chipDot.style.background, "var(--chip-accent-bar)");
  } finally {
    await act(async () => { root.unmount(); });
  }
});

test("schmal: Monatszellen passen in die Breite, Titel-Chips kuerzen sauber und die Woche scrollt lesbar waagerecht", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    await showMode("calendar.month");

    // Das Monatsraster: sieben Spalten, keine harte Mindestbreite. Beides
    // ist der Unterschied zwischen „alle sieben Tage sichtbar" und 672
    // Pixeln Raster auf 390 Pixeln Bildschirm. Schmal sind die sechs Zeilen
    // mindestens 88 px hoch und scrollen senkrecht statt zu quetschen.
    const month = [...win.document.querySelectorAll("div")].find(
      (d) => d.style.gridTemplateRows === "repeat(6, minmax(88px, 1fr))",
    );
    assert.ok(month, "das Monatsraster wurde nicht gerendert");
    assert.equal(month.style.minHeight, "528px", "die sechs Zeilen sind nicht 6 x 88 px hoch");
    assert.equal(
      month.style.gridTemplateColumns,
      "repeat(7, minmax(0, 1fr))",
      "die Monatsspalten duerfen unter ihre Inhaltsbreite schrumpfen — sonst scrollt die Ansicht",
    );
    const monthBox = month.parentElement;
    assert.ok(
      ["0", "0px", ""].includes(monthBox.style.minWidth),
      `die Mindestbreite ${monthBox.style.minWidth} erzwingt seitliches Scrollen`,
    );
    const monthScroller = monthBox.parentElement;
    assert.equal(monthScroller.style.overflowY, "auto", "das schmale Monatsraster scrollt nicht senkrecht");
    const firstCell = month.querySelector("[data-cal-cell]");
    assert.equal(firstCell.style.minHeight, "88px", "eine Monatszelle ist schmal keine 88 px hoch");

    // Monats-Chips: schmal zeigt die Zelle genau einen Chip, ohne Uhrzeit,
    // damit der Titel die Chipbreite bekommt; er wird ellipsiert und der
    // Tooltip traegt den Volltext.
    const monthChip = chipWith("Urlaub");
    assert.ok(monthChip, "der Monats-Chip fehlt");
    assert.equal(monthChip.textContent.trim(), "Urlaub", "der Monats-Chip verschwendet schmal Platz auf die Uhrzeit");
    assert.ok(monthChip.getAttribute("title").includes("Urlaub"), "der Tooltip fehlt");
    assert.equal(monthChip.style.padding, "0 3px");
    assert.equal(monthChip.style.minHeight, "19px", "der schmale Chip ist nicht 19 px hoch");
    assert.equal(monthChip.style.fontSize, "11px");
    assert.equal(monthChip.style.background, "var(--chip-accent-bg)");
    assert.equal(monthChip.style.borderLeft, "", "der Monats-Chip traegt keine linke Klammer mehr");
    const monthDot = monthChip.querySelector('[data-cal-color-dot="true"]');
    assert.ok(monthDot, "die Farbscheibe des Monats-Chips fehlt");
    assert.equal(monthDot.style.background, "var(--chip-accent-bar)");
    assert.ok(["0", "0px"].includes(monthChip.style.minWidth), `minWidth: ${monthChip.style.minWidth}`);
    assert.equal(monthChip.style.maxWidth, "100%");
    const monthTitle = monthChip.lastElementChild;
    assert.equal(monthTitle.textContent.trim(), "Urlaub");
    assert.equal(monthTitle.style.overflow, "hidden");
    assert.equal(monthTitle.style.textOverflow, "ellipsis");
    assert.equal(monthTitle.style.whiteSpace, "nowrap");
    assert.equal(monthTitle.style.flex, "1 1 auto");
    assert.ok(["0", "0px"].includes(monthTitle.style.minWidth), `minWidth: ${monthTitle.style.minWidth}`);

    const allDayChip = chipWith("Urlaub");
    assert.ok(allDayChip, "der Ganztags-Chip im Monat fehlt");
    assert.equal(allDayChip.style.padding, "0 3px");

    // Die Wochenansicht: Stundenskala 28 statt 56, Innenbreite 760 px; die
    // Flaeche scrollt waagerecht, nicht der Kalender-Wurzelcontainer.
    await act(async () => { buttonWith("Woche").click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

    const week = [...win.document.querySelectorAll("div")].find(
      (d) => d.style.gridTemplateColumns?.startsWith("28px repeat(7,"),
    );
    assert.ok(week, "das Wochenraster nutzt nicht die schmale Stundenskala");
    assert.equal(
      week.style.gridTemplateColumns,
      "28px repeat(7, minmax(96px, 1fr))",
      "die Wochentage sind schmal zu schmal fuer lesbare Termintitel",
    );
    const weekScroller = week.parentElement.parentElement;
    assert.equal(weekScroller.style.overflowX, "auto", "die schmale Woche scrollt nicht waagerecht");
    assert.equal(week.parentElement.style.minWidth, "760px", "der Wocheninhalt hat nicht die Mindestbreite 760 px");
    const dayheads = [...win.document.querySelectorAll("[data-cal-dayhead]")];
    assert.equal(dayheads.length, 7, "die sieben Wochen-Dayheads fehlen");
    for (const head of dayheads) {
      assert.equal(head.style.minHeight, "44px", "ein Wochen-Dayhead ist schmal kein 44-px-Ziel");
      assert.equal(head.style.boxSizing, "border-box", "der Dayhead rechnet seine Polsterung nicht in die 44 px ein");
    }

    const weekTitle = [...win.document.querySelectorAll("div")]
      .find((d) => d.textContent.trim() === "Teammeeting" && d.style.fontWeight === "500");
    assert.ok(weekTitle, "der Termintitel im Stundenraster fehlt");
    assert.equal(weekTitle.style.overflow, "hidden");
    assert.equal(weekTitle.style.textOverflow, "ellipsis");
    assert.equal(weekTitle.style.whiteSpace, "nowrap");

    await act(async () => { root.unmount(); });
  });
});

// ------------------------- Wochenende und senkrechtes Scrollen --

test("schmal: Wochen- und Tagesansicht scrollen senkrecht bis 24:00", async () => {
  // Der gemeldete Mangel: auf dem Handy war der Scrollbereich `hidden` —
  // das Raster endete bei etwa 18 Uhr, und was darunter lag, war nicht
  // erreichbar. Der Bereich muss in *beiden* Ansichten senkrecht scrollen,
  // und das Raster muss weiter 24 Stunden hoch sein.
  await withMobile(async () => {
    const { root } = await mount();

    for (const [tab, overflowX, columns, minWidth] of [
      ["Woche", "auto", "28px repeat(7, minmax(96px, 1fr))", "760px"],
      ["Tag", "hidden", "28px repeat(1, minmax(0, 1fr))", null],
    ]) {
      await act(async () => { buttonWith(tab).click(); });
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

      const scroller = [...win.document.querySelectorAll("div")]
        .find((d) => d.style.overflowY === "auto");
      assert.ok(scroller, `${tab}: der Zeitraster-Bereich scrollt nicht senkrecht`);
      assert.equal(
        scroller.style.overflowX,
        overflowX,
        `${tab}: der schmale Bildschirm scrollt waagerecht in der falschen Ansicht`,
      );

      // 88 Pixel je Stunde, 24 Stunden: 2112 Pixel. Die Zahl steht auch im
      // Kommentar am Scrollbereich — der Test haelt sie fest.
      const hourGrid = [...win.document.querySelectorAll("div")]
        .find((d) => d.style.gridTemplateColumns?.startsWith("28px repeat(") && d.style.minHeight);
      assert.ok(hourGrid, `${tab}: das Stundenraster fehlt`);
      assert.equal(hourGrid.style.gridTemplateColumns, columns, `${tab}: die Spaltenvorlage passt nicht`);
      assert.equal(hourGrid.style.minHeight, "2112px", `${tab}: das Raster ist nicht 24 Stunden hoch`);
      assert.equal(hourGrid.children[0].children.length, 24, `${tab}: die Stundenskala endet vor 24 Uhr`);
      if (minWidth) {
        assert.equal(hourGrid.parentElement.style.minWidth, minWidth, `${tab}: die Mindestbreite fehlt`);
      } else {
        assert.ok(
          ["0", "0px", ""].includes(hourGrid.parentElement.style.minWidth),
          `${tab}: die Tagesansicht erzwingt waagerechtes Scrollen (${hourGrid.parentElement.style.minWidth})`,
        );
      }
    }

    await act(async () => { root.unmount(); });
  });
});

test("das Wochenende ist markiert — Monatskopf, Monatszellen und Wochenansicht", async () => {
  const { root } = await mount();

  // Der Monatskopf: sieben Wochentage, die letzten beiden sind Sa und So.
  const monthHeader = [...win.document.querySelectorAll("div")].find(
    (d) => d.style.gridTemplateColumns === "repeat(7, minmax(0, 1fr))" && !d.style.gridTemplateRows,
  );
  assert.ok(monthHeader, "die Wochentagskopfzeile des Monats fehlt");
  const markedHeaders = [...monthHeader.children]
    .filter((element) => element.getAttribute("data-cal-weekend") === "true");
  assert.equal(markedHeaders.length, 2, "der Monatskopf markiert nicht genau zwei Tage");
  assert.deepEqual(markedHeaders.map((element) => element.textContent), ["Sa", "So"]);

  // Die 42 Monatszellen: markiert ist die sechste und siebte Spalte jeder
  // Woche, keine Zelle eines Wochentags.
  const cells = [...win.document.querySelectorAll("[data-cal-cell]")];
  assert.equal(cells.length, 42, "das Monatsraster hat nicht 42 Zellen");
  cells.forEach((cell, index) => {
    assert.equal(
      cell.getAttribute("data-cal-weekend") === "true",
      index % 7 >= 5,
      `die Monatszelle ${index} traegt die falsche Wochenendmarkierung`,
    );
  });

  // Die Wochenansicht: zwei markierte Tagesspalten und zwei markierte
  // Kopfzellen.
  await act(async () => { buttonWith("Woche").click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const weekHeader = [...win.document.querySelectorAll("div")].find(
    (d) => d.style.gridTemplateColumns?.startsWith("56px repeat(") && !d.style.minHeight,
  );
  assert.ok(weekHeader, "die Datumszeile der Wochenansicht fehlt");
  // Das erste Kind ist die leere Ecke ueber der Stundenskala.
  const weekHeaderDays = [...weekHeader.children].slice(1);
  assert.equal(weekHeaderDays.length, 7);
  assert.equal(
    weekHeaderDays.filter((element) => element.getAttribute("data-cal-weekend") === "true").length,
    2,
    "die Datumszeile markiert nicht genau Sa und So",
  );
  assert.equal(weekHeaderDays[0].style.minHeight, "", "Desktop-Dayheads behalten ihre natuerliche Hoehe");
  assert.equal(weekHeaderDays[0].style.boxSizing, "", "Desktop-Dayheads bleiben ohne erzwungene 44-px-Hoehe");

  const weekGrid = [...win.document.querySelectorAll("div")].find(
    (d) => d.style.gridTemplateColumns?.startsWith("56px repeat(") && d.style.minHeight,
  );
  assert.ok(weekGrid, "das Stundenraster der Wochenansicht fehlt");
  const weekColumns = [...weekGrid.children];
  assert.equal(weekColumns.length, 8, "die Wochenansicht hat nicht sieben Tagesspalten");
  assert.deepEqual(
    weekColumns.map((element) => element.getAttribute("data-cal-weekend") === "true"),
    [false, false, false, false, false, false, true, true],
    "markiert sind nicht die beiden Wochenendspalten",
  );

  await act(async () => { root.unmount(); });
});

// --------------------------------- Der heutige Tag traegt einen Rahmen -----

/**
 * Der heutige Tag ist genau einmal markiert — in jeder Ansicht.
 *
 * Die Markierung ist ein Attribut und keine Klasse, weil sie an *einem* Tag
 * haengt und nicht an einer Gestalt: der Glow-Rahmen in `app/globals.css`
 * haengt sich an `[data-cal-today]`, und die Zelle braucht dafuer keine
 * Klasse, die mit jeder anderen kollidieren koennte.
 */
test("der Monat markiert den heutigen Tag genau einmal — und laesst ihn beim Blaettern los", async () => {
  const { root } = await mount();

  const todayIso = todayDateString();
  const marked = [...win.document.querySelectorAll("[data-cal-today]")];
  assert.equal(marked.length, 1, "die Monatsansicht markiert nicht genau einen Tag");
  assert.equal(marked[0].getAttribute("data-cal-cell"), "true", "die Markierung sitzt nicht in einer Monatszelle");
  assert.ok(
    marked[0].textContent.includes(String(today.getDate())),
    "die markierte Monatszelle zeigt nicht den heutigen Tag",
  );

  // Einen Monat vor. Im naechsten Raster steht heute nur dann, wenn es in die
  // fuehrende Woche des Folgemonats faellt — der 1. des Folgemonats ist nicht
  // immer ein Montag. `buildMonthGrid` ist dieselbe Rechnung, die die Ansicht
  // benutzt; ein festes „null" waere an bis zu vier Tagen im Monat falsch.
  const nextButton = win.document.querySelector(`button[aria-label="${deMessages["calendar.next"]}"]`);
  assert.ok(nextButton, "der Knopf fuer den naechsten Monat fehlt");
  await act(async () => { nextButton.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const stillVisible = buildMonthGrid(shiftMonth(todayIso, 1)).includes(todayIso);
  assert.equal(
    win.document.querySelectorAll("[data-cal-today]").length,
    stillVisible ? 1 : 0,
    stillVisible
      ? "heute steht im naechsten Raster, ist dort aber nicht markiert"
      : "die Markierung bleibt, obwohl heute nicht mehr im Raster steht",
  );

  await act(async () => { root.unmount(); });
});

test("die Wochenansicht markiert den heutigen Tag in der Kopfzeile, nicht in der Stundenspalte", async () => {
  const { root } = await mount();

  await act(async () => { buttonWith(deMessages["calendar.week"]).click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const marked = [...win.document.querySelectorAll("[data-cal-today]")];
  assert.equal(marked.length, 1, "die Wochenansicht markiert nicht genau einen Tag");
  // Die Kopfzelle sitzt in der stehenden Datumszeile; die Stundenspalte
  // darunter traegt weder `position: sticky` noch eine Spaltenvorlage.
  const row = marked[0].parentElement;
  assert.equal(row.style.position, "sticky", "die Markierung sitzt nicht in der stehenden Datumszeile");
  assert.ok(row.style.gridTemplateColumns.includes("repeat(7,"), "die Datumszeile hat keine sieben Tagesspalten");
  assert.equal(marked[0].getAttribute("data-cal-dayhead"), "true", "die Markierung sitzt nicht in einer Kopfzelle");
  // Der erste Kindknoten ist der Knopf, der die Tagesuebersicht oeffnet; die
  // Tageszahl steht im Text der Zelle.
  assert.ok(marked[0].textContent.startsWith(`${today.getDate()}.`), "die markierte Kopfzelle zeigt nicht den heutigen Tag");

  await act(async () => { root.unmount(); });
});

// --------------------------------- Der Wafer hinter dem heutigen Tag ---------

/**
 * Gibt dem Kalender im Test ein messbares Layout.
 *
 * linkedom rechnet kein Layout — jedes Rechteck ist 0×0, und der Wafer wuerde
 * (richtig) ausblenden. Fuer diesen Test bekommt der Container ein festes
 * Rechteck und `[data-cal-today]` das Rechteck aus `layout.today`; alle
 * anderen Elemente bleiben bei 0×0.
 */
async function withWaferLayout(layout, run) {
  const proto = win.Element.prototype;
  const original = proto.getBoundingClientRect;
  const box = (rect) => ({
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    width: rect.width,
    height: rect.height,
    x: rect.left,
    y: rect.top,
    toJSON() { return this; },
  });
  const empty = box({ left: 0, top: 0, width: 0, height: 0 });
  proto.getBoundingClientRect = function getBoundingClientRect() {
    if (this.getAttribute?.("data-cal-root") === "true") return box(layout.container);
    if (this.getAttribute?.("data-cal-today") === "true") return layout.today ? box(layout.today) : empty;
    return empty;
  };
  try {
    return await run();
  } finally {
    proto.getBoundingClientRect = original;
  }
}

test("der Wafer sitzt hinter dem heutigen Tag, folgt Ansicht und Layout und blendet ohne heutigen Tag aus", async () => {
  const layout = {
    container: { left: 100, top: 40, width: 1000, height: 720 },
    // Monatszelle in der dritten Spalte, zweiten Zeile.
    today: { left: 100 + 2 * 140 + 10, top: 40 + 70 + 1 * 110 + 12, width: 140, height: 110 },
  };
  const centerOf = (rect) => ({
    x: rect.left + rect.width / 2 - layout.container.left,
    y: rect.top + rect.height / 2 - layout.container.top,
  });
  const monthRect = layout.today;
  const monthCenter = centerOf(monthRect);

  await withWaferLayout(layout, async () => {
    const { root } = await mount();
    try {
      const rootEl = win.document.querySelector("[data-cal-root]");
      assert.ok(rootEl, "der Kalender-Container fehlt");
      const layer = rootEl.querySelector('[data-cal-wafer-layer="true"]');
      assert.ok(layer, "die Clip-Ebene des Kalender-Wafers fehlt");
      const wafer = layer.querySelector(".cal-wafer");
      assert.ok(wafer, "der Kalender-Wafer fehlt");
      const glow = wafer.querySelector(".os-wafer");
      assert.ok(glow, "der weiche Gradient (.os-wafer) fehlt im Wafer");
      assert.equal(wafer.getAttribute("aria-hidden"), "true", "der Wafer ist nicht aus dem Accessibility-Baum genommen");
      assert.equal(glow.getAttribute("aria-hidden"), "true");
      // Grundform und Groesse bleiben die des bisherigen Wafers. Die
      // Clip-Ebene ist genau so gross wie der Container und schneidet den
      // gedrehten Wafer an derselben Kante wie dessen `overflow: hidden`,
      // ohne den `scrollWidth` des Wurzelcontainers aufzublaehen.
      assert.equal(wafer.style.width, "420px", "die Breite des Wafers hat sich geaendert");
      assert.equal(wafer.style.height, "200px", "die Hoehe des Wafers hat sich geaendert");
      assert.equal(layer.parentElement, rootEl, "die Clip-Ebene haengt nicht direkt am Kalender-Container");
      assert.equal(layer.style.position, "absolute");
      assert.ok(["0", "0px"].includes(layer.style.inset), `unerwartetes inset: ${layer.style.inset}`);
      assert.equal(layer.style.overflow, "hidden");
      assert.equal(layer.style.pointerEvents, "none");
      assert.equal(wafer.closest("[data-cal-today]"), null, "der Wafer steckt in der Tageszelle");
      assert.equal(wafer.closest("[data-cal-cell]"), null, "der Wafer steckt in einer Monatszelle");
      assert.equal(wafer.closest("[data-cal-dayhead]"), null, "der Wafer steckt im Tageskopf");

      assert.equal(wafer.getAttribute("data-cal-wafer"), "visible", "der Wafer ist trotz heutigem Tag unsichtbar");
      assert.equal(wafer.getAttribute("data-cal-wafer-ready"), "true", "die Transition ist nicht nach der ersten Messung freigeschaltet");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-x"), `${monthCenter.x}px`, "der Wafer sitzt nicht auf der Monatszelle");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-y"), `${monthCenter.y}px`);

      // Wochenansicht: der heutige Tag wandert in die Kopfzelle — der Wafer folgt.
      const headerRect = { left: 100 + 56 + 3 * 130, top: 40 + 64, width: 130, height: 34 };
      layout.today = headerRect;
      await act(async () => { buttonWith(deMessages["calendar.week"]).click(); });
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
      const headerMarked = win.document.querySelector("[data-cal-today]");
      assert.ok(headerMarked, "die Wochenansicht markiert den heutigen Tag nicht");
      assert.equal(headerMarked.getAttribute("data-cal-dayhead"), "true");
      const headerCenter = centerOf(headerRect);
      assert.notDeepEqual(headerCenter, monthCenter, "der Test misst in beiden Ansichten dieselbe Stelle");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-x"), `${headerCenter.x}px`, "der Wafer folgt dem Wechsel in die Wochenansicht nicht");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-y"), `${headerCenter.y}px`);
      assert.equal(wafer.getAttribute("data-cal-wafer"), "visible");

      // Layout-Aenderung (Sidebar-Zug, schmaleres Panel): der ResizeObserver
      // des Containers stoesst eine neue Messung an.
      const movedRect = { ...headerRect, left: headerRect.left + 37, top: headerRect.top + 12 };
      layout.today = movedRect;
      const observer = resizeObservers.find((entry) => entry.targets.includes(rootEl));
      assert.ok(observer, "kein ResizeObserver fuer den Kalender-Container");
      await act(async () => {
        observer.callback([]);
        await new Promise((r) => setTimeout(r, 40));
      });
      const movedCenter = centerOf(movedRect);
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-x"), `${movedCenter.x}px`, "der ResizeObserver bewegt den Wafer nicht");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-y"), `${movedCenter.y}px`);

      // Fenster-Resize: derselbe Weg ueber den resize-Listener.
      const resizedRect = { ...movedRect, left: movedRect.left - 25, top: movedRect.top + 18 };
      layout.today = resizedRect;
      await act(async () => {
        win.dispatchEvent(new win.Event("resize"));
        await new Promise((r) => setTimeout(r, 40));
      });
      const resizedCenter = centerOf(resizedRect);
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-x"), `${resizedCenter.x}px`, "der resize-Listener bewegt den Wafer nicht");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-y"), `${resizedCenter.y}px`);

      // Monatsansicht, dann zwei Monate weiter: heute steht in keinem Raster
      // mehr. Der Wafer blendet aus statt an der alten Stelle weiterzuleuchten.
      await act(async () => { buttonWith(deMessages["calendar.month"]).click(); });
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
      const nextLabel = deMessages["calendar.next"];
      await act(async () => { win.document.querySelector(`button[aria-label="${nextLabel}"]`).click(); });
      await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
      await act(async () => { win.document.querySelector(`button[aria-label="${nextLabel}"]`).click(); });
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
      assert.equal(win.document.querySelectorAll("[data-cal-today]").length, 0, "der Test ist nicht in einem Raster ohne heutigen Tag");
      assert.equal(wafer.getAttribute("data-cal-wafer"), "hidden", "der Wafer leuchtet weiter, obwohl der heutige Tag nicht gerendert ist");

      // "Heute" holt den Tag zurueck — und der Wafer steht wieder auf ihm.
      layout.today = monthRect;
      await act(async () => { buttonWith(deMessages["calendar.today"]).click(); });
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
      assert.equal(win.document.querySelectorAll("[data-cal-today]").length, 1, "der Heute-Knopf zeigt den heutigen Tag nicht");
      assert.equal(wafer.getAttribute("data-cal-wafer"), "visible", "der Wafer kommt mit dem heutigen Tag nicht zurueck");
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-x"), `${monthCenter.x}px`);
      assert.equal(wafer.style.getPropertyValue("--cal-wafer-y"), `${monthCenter.y}px`);
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("schmal: der Wafer sitzt in Monat, Woche und Tag exakt am heutigen Tag und folgt Rotation und Scroll", async () => {
  const layout = {
    container: { left: 0, top: 44, width: 390, height: 800 },
    today: { left: 222.84, top: 426.66, width: 55.72, height: 104.34 },
  };
  const centerOf = (rect) => ({
    x: rect.left + rect.width / 2 - layout.container.left,
    y: rect.top + rect.height / 2 - layout.container.top,
  });
  await withMobile(async () => {
    await withWaferLayout(layout, async () => {
      const { root } = await mount();
      try {
        // Mobil startet die Agenda; der Wafer wird in den drei Rastern
        // geprueft — zuerst im Monat.
        await showMode("calendar.month");
        const rootEl = win.document.querySelector("[data-cal-root]");
        const wafer = rootEl.querySelector(".cal-wafer");
        const expectCenter = (rect, message) => {
          const center = centerOf(rect);
          assert.equal(wafer.style.getPropertyValue("--cal-wafer-x"), `${center.x}px`, message);
          assert.equal(wafer.style.getPropertyValue("--cal-wafer-y"), `${center.y}px`, message);
          assert.equal(wafer.getAttribute("data-cal-wafer"), "visible", message);
        };
        expectCenter(layout.today, "der Wafer sitzt schmal nicht exakt auf der Monatszelle");

        // Wochenansicht: heutiger Tag in der Kopfzelle.
        const weekRect = { left: 234.84, top: 193, width: 51.72, height: 43.5 };
        layout.today = weekRect;
        await act(async () => { buttonWith(deMessages["calendar.week"]).click(); });
        await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
        expectCenter(weekRect, "der Wafer folgt schmal nicht in die Wochen-Kopfzelle");

        // Tagesansicht: eine breite Kopfzelle, die Position bleibt exakt.
        const dayRect = { left: 28, top: 193, width: 362, height: 43.5 };
        layout.today = dayRect;
        await act(async () => { buttonWith(deMessages["calendar.day"]).click(); });
        await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
        expectCenter(dayRect, "der Wafer folgt schmal nicht in die Tages-Kopfzelle");

        // Rotation/Resize aendert die Rechtecke; orientationchange misst neu.
        const rotatedRect = { left: 60, top: 180, width: 300, height: 44 };
        layout.today = rotatedRect;
        await act(async () => {
          win.dispatchEvent(new win.Event("orientationchange"));
          await new Promise((r) => setTimeout(r, 40));
        });
        expectCenter(rotatedRect, "der Wafer folgt schmal der Rotation nicht");

        // Scroll-Ereignis am Container misst neu (vertikaler Stunden-Scroll).
        const scrolledRect = { left: 48, top: 176, width: 320, height: 44 };
        layout.today = scrolledRect;
        await act(async () => {
          rootEl.dispatchEvent(new win.Event("scroll"));
          await new Promise((r) => setTimeout(r, 40));
        });
        expectCenter(scrolledRect, "der Wafer folgt schmal dem Scroll-Ereignis nicht");

        // Einen Tag weiter: heute ist nicht gerendert und der Wafer blendet aus.
        const nextLabel = deMessages["calendar.next"];
        await act(async () => { rootEl.querySelector(`button[aria-label="${nextLabel}"]`).click(); });
        await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
        assert.equal(rootEl.querySelectorAll("[data-cal-today]").length, 0);
        assert.equal(wafer.getAttribute("data-cal-wafer"), "hidden", "der Wafer bleibt schmal sichtbar, obwohl heute fehlt");

        // "Heute" holt die Tages-Kopfzelle zurueck.
        await act(async () => { buttonWith(deMessages["calendar.today"]).click(); });
        await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
        expectCenter(scrolledRect, "der Wafer kommt schmal mit dem heutigen Tag nicht zurueck");
      } finally {
        await act(async () => { root.unmount(); });
      }
    });
  });
});

// ------------------------- Uhrzeit im Dialog, aus jeder Ansicht heraus --

test("Monatsansicht: der Klick auf einen Termin-Chip oeffnet die Tagesuebersicht, nicht den Termin", async () => {
  // Der Chip ist bei mehreren Terminen auf einem Tag ein kleines Ziel: wer
  // den Nachbarn trifft, landete frueher im falschen Termin-Dialog. Jeder
  // Klick in den Tag oeffnet deshalb die Uebersicht; der Chip ist dort nur
  // einer von mehreren Eintraegen. Dass die *Zeiten* des gewaehlten Termins
  // im Dialog stehen, prueft der zweite Schritt — jetzt ueber die Liste.
  const { root } = await mount();

  const chip = chipWith("Teammeeting");
  assert.ok(chip, "der Termin-Chip wurde nicht gerendert");

  await act(async () => { chip.dispatchEvent(new win.Event("click", { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  // Die Uebersicht ist aufgegangen, der Termin-Dialog nicht.
  assert.ok(sheet(), "der Klick auf den Chip hat die Tagesuebersicht nicht geoeffnet");
  assert.equal(byId("calendar-title"), null, "der Klick auf den Chip ging direkt in den Termin-Dialog");
  const rows = [...sheet().querySelectorAll("button")].filter(
    (button) => button.textContent.includes("Teammeeting") || button.textContent.includes("Urlaub"),
  );
  assert.equal(rows.length, 2, "die Uebersicht zeigt nicht alle Termine des Tages");

  // Und erst die Zeile fuehrt in den Dialog — mit den Zeiten des Termins.
  const meeting = rows.find((row) => row.textContent.includes("Teammeeting"));
  await act(async () => { meeting.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const title = byId("calendar-title");
  assert.ok(title, "der Termin-Dialog ging aus der Uebersicht nicht auf");
  assert.equal(title.value, "Teammeeting", "der Dialog hat einen anderen Termin geladen");
  assert.equal(feldText("date", "start"), formatDay(EVENT_DAY), "das Startdatum fehlt");
  assert.equal(feldText("time", "start"), "15:00", "die Beginnzeit des Termins fehlt");
  assert.equal(feldText("time", "end"), "16:30", "die Endzeit des Termins fehlt");
  assert.equal(feld("time", "start").disabled, false, "die Beginnzeit ist nicht editierbar");
  assert.equal(feld("time", "end").disabled, false, "die Endzeit ist nicht editierbar");

  await act(async () => { root.unmount(); });
});

test("Wochenansicht: der Klick auf einen Terminblock oeffnet die Tagesuebersicht, nicht den Termin", async () => {
  // Im Zeitraster ist der Block ein duennes Ziel, und der Nachbarblock liegt
  // direkt daneben. Der Klick oeffnet deshalb die Uebersicht des Tages, auf
  // dem der Block liegt — gewaehlt wird in der Liste. Der Block traegt seine
  // Uhrzeit im `title`; darueber wird er gefunden.
  const { root } = await mount();

  await act(async () => { buttonWith("Woche").click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const block = [...win.document.querySelectorAll("[title]")]
    .find((element) => element.getAttribute("title") === "Teammeeting · 15:00–16:30");
  assert.ok(block, "der Termin wurde im Zeitraster nicht gefunden");

  await act(async () => { block.dispatchEvent(new win.Event("click", { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  assert.ok(sheet(), "der Klick auf den Terminblock hat die Tagesuebersicht nicht geoeffnet");
  assert.equal(byId("calendar-title"), null, "der Klick auf den Block ging direkt in den Termin-Dialog");
  const rows = [...sheet().querySelectorAll("button")].filter(
    (button) => button.textContent.includes("Teammeeting") || button.textContent.includes("Urlaub"),
  );
  assert.equal(rows.length, 2, "die Uebersicht zeigt nicht alle Termine des Tages");

  const meeting = rows.find((row) => row.textContent.includes("Teammeeting"));
  await act(async () => { meeting.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const title = byId("calendar-title");
  assert.ok(title, "der Termin-Dialog ging aus der Uebersicht nicht auf");
  assert.equal(title.value, "Teammeeting", "der Dialog hat einen anderen Termin geladen");
  assert.equal(feldText("time", "start"), "15:00", "die Beginnzeit des Termins fehlt");
  assert.equal(feldText("time", "end"), "16:30", "die Endzeit des Termins fehlt");
  assert.equal(feld("time", "start").disabled, false, "die Beginnzeit ist nicht editierbar");

  await act(async () => { root.unmount(); });
});

// ------------------------- die Tagesuebersicht als Zwischenschritt --

test("Tagesuebersicht: die gewaehlte Zeile oeffnet ihren Termin, nicht den ersten", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    await showMode("calendar.month");

    const chip = chipWith("Urlaub");
    const cell = chip.closest("[data-cal-cell]");
    await openDay(cell);

    const rows = [...win.document.querySelectorAll("button")]
      .filter((button) => /Urlaub|Teammeeting/.test(button.textContent));
    assert.equal(rows.length, 2, "die Liste zeigt nicht beide Termine");
    // Der Ganztagestermin beginnt um 00:00 und steht deshalb vorn — die
    // gewaehlte Zeile ist also nicht die erste. Genau das ist der Punkt.
    assert.match(rows[0].textContent, /Urlaub/, "die Liste sortiert nicht nach Beginn");

    await act(async () => { rows[1].click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

    const title = byId("calendar-title");
    assert.ok(title, "der Termin-Dialog ging nicht auf");
    assert.equal(title.value, "Teammeeting", "der Dialog zeigt nicht den gewaehlten Termin");
    assert.equal(feldText("time", "start"), "15:00", "die Uhrzeit gehoert nicht zu diesem Termin");

    await act(async () => { root.unmount(); });
  });
});

test("Tagesuebersicht: „Termin hinzufügen“ oeffnet einen leeren Dialog am Tag der Uebersicht", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    await showMode("calendar.month");

    const chip = chipWith("Urlaub");
    const cell = chip.closest("[data-cal-cell]");
    await openDay(cell);

    // Der Knopf im Fuss der Uebersicht — nicht der in der Kalender-Kopfzeile,
    // der den Termin am gewaehlten Tag des Kalenders anlegt.
    const create = [...sheet().querySelectorAll("button")]
      .find((button) => button.textContent.trim() === deMessages["calendar.addEvent"]);
    assert.ok(create, "der Knopf „Termin hinzufügen\" fehlt in der Uebersicht");

    await act(async () => { create.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

    const title = byId("calendar-title");
    assert.ok(title, "der Termin-Dialog ging nicht auf");
    assert.equal(title.value, "", "der Dialog ist nicht leer");
    assert.equal(
      feldText("date", "start"),
      formatDay(EVENT_DAY),
      "der neue Termin steht nicht am Tag der Liste",
    );

    await act(async () => { root.unmount(); });
  });
});

test("Tagesuebersicht: zwoelf Termine stehen vollstaendig im DOM und die Liste scrollt", async () => {
  // Ein Tag mit mehr Terminen, als auf einen Bildschirm passen: die Liste darf
  // keinen davon verschlucken und muss selbst scrollen, statt den Dialog auf
  // die volle Hoehe wachsen zu lassen.
  const many = Array.from({ length: 12 }, (_, index) => ({
    id: `many-${index}`,
    title: `Termin ${index + 1}`,
    description: undefined,
    location: undefined,
    start: `${EVENT_DAY}T${pad(7 + index)}:00`,
    end: `${EVENT_DAY}T${pad(7 + index)}:30`,
    allDay: false,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  }));
  serverEvents = many;
  try {
    await withMobile(async () => {
      const { root } = await mount();
      await showMode("calendar.month");

      const chip = chipWith("Termin 1");
      assert.ok(chip, "der erste Termin wurde nicht gerendert");
      const cell = chip.closest("[data-cal-cell]");
      await openDay(cell);

      const rows = [...sheet().querySelectorAll("button")]
        .filter((button) => /^Termin \d+/.test(button.textContent.trim()));
      assert.equal(rows.length, 12, "die Liste verschluckt Termine");

      const list = [...sheet().querySelectorAll("div")]
        .find((element) => element.style.overflowY === "auto" || element.style.overflowY === "scroll");
      assert.ok(list, "die Liste hat keinen eigenen Scrollbereich");
      assert.equal(list.style.overflowY, "auto", "die Liste scrollt nicht selbst");

      await act(async () => { root.unmount(); });
    });
  } finally {
    serverEvents = EVENTS;
  }
});

// ------------------------- die Tageszelle als Knopf --

test("die Tageszelle ist ein Knopf, dessen Name Datum und Zahl der Termine nennt", async () => {
  const { root } = await mount();

  const chip = chipWith("Teammeeting");
  assert.ok(chip, "der Termin-Chip wurde nicht gerendert");
  const button = dayButton(chip.closest("[data-cal-cell]"));
  assert.ok(button, "die Tageszelle hat keinen Knopf");
  assert.equal(button.tagName, "BUTTON", "die Tageszelle ist kein Knopf");
  assert.equal(button.getAttribute("type"), "button", "der Knopf hat keinen Typ");
  assert.equal(
    button.getAttribute("aria-label"),
    `${formatGermanLongDate(EVENT_DAY)}, ${deMessages["calendar.eventCountMany"].replace("{count}", "2")}`,
    "der Name des Tagesknopfs nennt nicht Datum und Zahl der Termine",
  );

  // Ein leerer Tag sagt das ebenfalls — in der Einzahl, wenn nur ein Termin da ist.
  const empty = [...win.document.querySelectorAll("[data-cal-cell]")]
    .find((cell) => !cell.querySelector("[data-cal-chip]"));
  assert.ok(empty, "es gibt keine leere Tageszelle im Raster");
  assert.match(
    dayButton(empty).getAttribute("aria-label"),
    new RegExp(`, ${deMessages["calendar.noEvents"]}$`),
    "der Name des leeren Tages nennt die Leere nicht",
  );

  await act(async () => { root.unmount(); });
});

test("die Uebersicht gibt den Fokus an die Tageszelle zurueck", async () => {
  const { root } = await mount();

  const button = dayButton(chipWith("Teammeeting").closest("[data-cal-cell]"));
  button.focus();
  // Erst der Beweis, dass der Harness Fokus kennt — sonst pruefen die beiden
  // assert.equal unten nur zwei `undefined`.
  assert.equal(win.document.activeElement, button, "der Harness kennt keinen Fokus");

  await openDay(button.closest("[data-cal-cell]"));
  assert.ok(sheet(), "die Tagesuebersicht wurde nicht geoeffnet");

  const close = [...sheet().querySelectorAll("button")]
    .find((element) => element.textContent.trim() === deMessages["calendar.close"]);
  assert.ok(close, "der Schliessen-Knopf fehlt in der Uebersicht");
  await act(async () => { close.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  assert.equal(sheet(), null, "die Uebersicht ist nicht geschlossen");
  assert.equal(win.document.activeElement, button, "der Fokus kehrt nicht zur Tageszelle zurueck");

  await act(async () => { root.unmount(); });
});

test("Wochenansicht: die Kopfzelle eines Tages oeffnet dieselbe Tagesuebersicht", async () => {
  const { root } = await mount();

  await act(async () => { buttonWith(deMessages["calendar.week"]).click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  const head = win.document.querySelector(`[data-cal-dayhead][data-cal-date="${EVENT_DAY}"]`);
  assert.ok(head, "die Kopfzelle des Tages fehlt in der Wochenansicht");
  const button = dayButton(head);
  assert.ok(button, "die Kopfzelle hat keinen Knopf");
  assert.match(
    button.getAttribute("aria-label"),
    new RegExp(`, ${deMessages["calendar.eventCountMany"].replace("{count}", "2")}$`),
    "der Name der Kopfzelle nennt nicht beide Termine",
  );

  await act(async () => { button.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });

  assert.ok(sheet(), "die Tagesuebersicht wurde nicht geoeffnet");
  const rows = [...sheet().querySelectorAll("button")]
    .filter((element) => /Urlaub|Teammeeting/.test(element.textContent));
  assert.equal(rows.length, 2, "die Uebersicht zeigt nicht beide Termine");

  await act(async () => { root.unmount(); });
});

// ------------------------- die Kapazitaetsrechnung der Monatszelle --

test("die Kapazitaetsrechnung zeigt, was passt, und meldet den Rest als verdeckt", async () => {
  // 50 px Zelle, 18 px Tageszeile, 16 px Chip: 32 px stehen den Chips zur
  // Verfuegung, also genau zwei. Der Grenzfall ist der Unterschied zwischen
  // "passt" und "einer zu viel".
  assert.deepEqual(
    visibleEventCount(2, 50, 18, 16),
    { shown: 2, hidden: 0 },
    "zwei passende Termine muessen beide gezeigt werden",
  );
  assert.deepEqual(
    visibleEventCount(3, 50, 18, 16),
    { shown: 1, hidden: 2 },
    "bei einem Termin zu viel bleibt eine Zeile fuer den Hinweis frei",
  );

  // Ohne Messung (Zelle noch nicht im Layout) wird nichts abgeschnitten —
  // sonst verschwaende beim ersten Rendern jeder Termin.
  assert.deepEqual(visibleEventCount(3, 0, 18, 16), { shown: 3, hidden: 0 });
});
