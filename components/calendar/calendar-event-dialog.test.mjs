import assert from "node:assert/strict";
import test from "node:test";
import { restoreLinkedomPrototypesOnExit } from "../../lib/test-linkedom.mjs";
import * as linkedom from "linkedom";
import React from "react";
import { createJiti } from "jiti";

/**
 * Der Dialog des Kalenders — gemessen, nicht im Quelltext nachgeschlagen.
 *
 * ### Warum der Dialog gemessen wird und nicht gelesen
 *
 * Zwei der Fehler, um die es hier geht, sind im Quelltext *kaum* zu sehen:
 * eine Vorbelegung, die Start und Ende auf dieselbe Minute setzt, sieht
 * plausibel aus; und ein Loeschknopf ohne Rueckfrage sieht in einer
 * Oberflaeche aus wie jeder andere. Beide fallen erst auf, wenn man das
 * Formular wirklich ausfuellt und abschickt — also wird hier genau das
 * getan.
 *
 * Der Harness ist der aus `components/DialogFocus.test.mjs` uebernommene:
 * `linkedom` fuehrt kein Layout aus, und Radix fragt beim Einrasten die
 * Breite der Bildlaufleiste ab. Ohne die Ersetzungen dort montiert der
 * Dialog ueberhaupt nicht.
 */

const dom = linkedom.parseHTML(`<!doctype html><html><body></body></html>`);
const win = dom.window;
// linkedom teilt die Prototypen prozessweit; nach dieser Datei zurueckgeben.
restoreLinkedomPrototypesOnExit(win);
const fakeNavigator = { userAgent: "test", languages: ["de-DE"], language: "de-DE", platform: "linux" };

// Ohne `getComputedStyle` wirft `react-remove-scroll-bar` beim Einrasten.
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
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
for (const name of Object.entries(linkedom)) {
  if (name === "parseHTML" || name === "default") continue;
  if (typeof name === "function" && /^[A-Z]/.test(name)) globalThis[name] = name;
}
for (const name of Object.keys(win)) {
  if (name === "window") continue;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  if (descriptor && !descriptor.writable) continue;
  globalThis[name] = win[name];
}
globalThis.Event = win.Event;
globalThis.EventTarget = win.EventTarget;

// Radix' `FocusScope` laeuft ueber einen `TreeWalker` und braucht dafuer
// `NodeFilter`. Ohne die Konstante bricht das Einrasten des Dialogs ab.
globalThis.NodeFilter = win.NodeFilter ?? { SHOW_ELEMENT: 1 };

/**
 * React 19 schaltet seinen `change`-Pfad an der Existenz von `oninput` auf dem
 * `document` fest, und er fragt das beim Auswerten von `react-dom` ab — nicht
 * beim Dispatchen. linkedom hat `oninput` nicht, also fiel
 * `isInputEventSupported` in diesem Harness dauerhaft auf `false` und
 * `onChange` an kontrollierten Feldern wurde nie gerufen: der Knopf blieb
 * `disabled`, es ging nichts raus.
 *
 * `attachEvent`/`detachEvent` braucht der alte Input-Polyfill, den React
 * nimmt, wenn `isInputEventSupported` false ist. Gemessen 2026-10-20 in
 * `app/login/login-username-prefill.test.mjs`.
 */
win.document.oninput = null;
win.document.onchange = null;
win.HTMLElement.prototype.attachEvent = function attachEvent(type, handler) {
  this.addEventListener(type.replace(/^on/, ""), handler);
};
win.HTMLElement.prototype.detachEvent = function detachEvent(type, handler) {
  this.removeEventListener(type.replace(/^on/, ""), handler);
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

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { CalendarEventDialog } = await jiti.import("./CalendarEventDialog.tsx");
// Die deutschen Farbnamen stehen in der Domaene — der Dialog und die
// Werkzeug-Ausgabe nennen dieselben fuenf Woerter, also kommt die Erwartung
// hier auch aus der Domaene und nicht aus einer Abschrift.
const { CALENDAR_COLOR_PRESET_LABELS } = await jiti.import("@/lib/calendar.ts");
// Die deutschen Texte des Kalenders — die **Quelle** der Beschriftungen im
// Dialog. Der Test schreibt sie nicht noch einmal hin.
const { deLocale } = await jiti.import("@/lib/i18n/messages/de.ts");
const deMessages = deLocale.messages;
const { createRoot } = await import("react-dom/client");
const { act } = await import("react");

async function mount(element) {
  win.document.body.innerHTML = "";
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  return { container, root };
}

/**
 * Stellt den Viewport auf schmal (max-width: 640px) — derselbe Weg, den
 * `useIsMobile` ueber `matchMedia` liest. Der Dialog wird danach frisch
 * montiert, damit der erste Snapshot bereits mobil ist.
 */
async function withMobile(run) {
  const original = win.matchMedia;
  const mobile = (query) => ({
    matches: String(query).includes("640"),
    media: String(query),
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent() { return false; },
  });
  win.matchMedia = mobile;
  globalThis.matchMedia = mobile;
  try {
    await run();
  } finally {
    win.matchMedia = original;
    globalThis.matchMedia = original;
  }
}

/**
 * Tippt in ein React-Eingabefeld, wie ein Browser es tut.
 *
 * Der Wert wird ueber den nativen Setter geschrieben und danach ein
 * `input`-Event gesendet — React loest `onChange` an kontrollierten Feldern
 * nur fuer diese Sequenz aus; ein bloss gesetztes `.value` loest nichts aus.
 *
 * Zusaetzlich laufen `focusin` und `keyup` mit. Laedt eine fruehere Testdatei
 * `react-dom` zuerst, ist `isInputEventSupported` dort schon auf `false`
 * gefallen (`oninput` fehlt im linkedom-`document`), und React nimmt fuer
 * Textfelder dann den alten Polyfill-Pfad, der `onChange` ueber `keyup` auf dem
 * gerade aktiven Element ausloest — mit `attachEvent`, das linkedom ebenfalls
 * nicht kennt. Gemessen 2026-10-20: mit `input` allein blieb der Zustand
 * leer; mit `focusin` + `keyup` daneben wird der Zustand in beiden Laeufen
 * gesetzt. Quelle der Messung: `app/login/login-username-prefill.test.mjs`.
 */
async function setInputValue(input, value) {
  await act(async () => {
    input.dispatchEvent(new win.Event("focusin", { bubbles: true }));
  });
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    input.dispatchEvent(new win.Event("keyup", { bubbles: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
}

const byId = (id) => win.document.getElementById(id);
const buttons = () => [...win.document.querySelectorAll("button")];
const buttonWith = (text) => buttons().find((b) => b.textContent.trim() === text);

/**
 * Zaehlt die Netzaufrufe eines Testlaufs ein.
 *
 * Der Dialog kennt keinen Server: er meldet den Fehler nach oben und laesst
 * `onSave` aus. Ein Netzaufruf aus dem Dialog heraus waere deshalb auch dann
 * falsch, wenn er zufaellig nichts veraendert — der Test haelt fest, dass ein
 * abgelehnter Termin die API nicht beruehrt.
 */
async function withFetchSpy(run) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method ?? "GET" });
    throw new Error("kein Netzaufruf aus dem Termin-Dialog erwartet");
  };
  try {
    await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}

/**
 * Das Feld des Beginns und das des Endes.
 *
 * Beide sind die Schaltflaeche, die ihre Wahl oeffnet — es gibt keinen
 * zweiten Knopf daneben, deshalb findet sie auch nur dieses eine Attribut.
 */
const startZeitFeld = () => win.document.querySelector('[data-picker-open="time"][data-picker-for="start"]');
const endZeitFeld = () => win.document.querySelector('[data-picker-open="time"][data-picker-for="end"]');

/** Der Text, der in einem Feld steht: die Felder sind Knoepfe, keine Eingaben. */
const feldWert = (kind, which) =>
  win.document.querySelector(`[data-picker-open="${kind}"][data-picker-for="${which}"]`)?.textContent.trim();

/**
 * Die Minuten zwischen zwei Zeitstempeln (`YYYY-MM-DDTHH:MM`).
 *
 * Der Kalender rechnet in derselben Ebene: `timeToMinutes` macht aus
 * „14:00" die Zahl 840. Der Test rechnet hier selbst, damit er die **Zahl**
 * der Dauer festhaelt und nicht die Zeichenkette.
 */
const minutenZwischen = (von, bis) => {
  const minute = (stamp) => {
    const [, zeit] = stamp.split("T");
    const [stunde, minute] = zeit.split(":").map(Number);
    return stunde * 60 + minute;
  };
  return minute(bis) - minute(von);
};

/** Fuellt den Dialog mit einem Titel und schickt das Formular ab. */
async function submitWithTitle(title) {
  const field = byId("calendar-title");
  assert.ok(field, "das Titelfeld wurde nicht gerendert");
  await setInputValue(field, title);
  const form = win.document.querySelector("form");
  assert.ok(form, "das Formular wurde nicht gerendert");
  await act(async () => {
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
}

test("ein neuer Termin aus der Wochenansicht hat ein Ende nach dem Beginn", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    // Der Klick auf eine freie Stunde liefert genau diese Vorbelegung.
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await submitWithTitle("Teammeeting");

  assert.equal(saved.length, 1, "das Formular wurde nicht abgeschickt");
  const input = saved[0];
  assert.equal(input.start, "2026-03-14T14:00");
  assert.ok(
    input.end > input.start,
    `das Ende (${input.end}) liegt nicht nach dem Beginn (${input.start})`,
  );
});

test("ein bestehender Termin behaelt beim Speichern Beginn und Ende", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await submitWithTitle("Teammeeting");

  assert.equal(saved.length, 1);
  assert.equal(saved[0].start, "2026-03-14T15:00");
  assert.equal(saved[0].end, "2026-03-14T16:30");
});

test("das Loeschen fragt im Dialog nach, bevor der Termin verschwindet", async () => {
  const deleted = [];
  // Der Wächter: `window.confirm` darf in diesem Dialog *nie* aufgerufen
  // werden. Im Tauri-Desktop (wry 0.55.1) fehlt
  // `runJavaScriptConfirmPanel` im `WKUIDelegate`, und Apple dokumentiert
  // fuer diese Lücke: der Webview benimmt sich, als habe der Nutzer
  // "Cancel" gewaehlt. `confirm()` liefert dort also immer `false` — der
  // Knopf waere tot: keine Anfrage, keine Aenderung, keine Meldung.
  // Und im Browser blockiert die native Box den Seitent Thread, bis der
  // Nutzer antwortet.
  const confirmCalls = [];
  win.confirm = (message) => {
    confirmCalls.push(message);
    return true;
  };

  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: (id) => { deleted.push(id); },
  }));

  const remove = buttonWith("Löschen");
  assert.ok(remove, "der Loesch-Knopf wurde nicht gerendert");
  await act(async () => { remove.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  assert.deepEqual(confirmCalls, [], "der Dialog ruft window.confirm auf");
  assert.equal(deleted.length, 0, "der Termin wurde ohne Rueckfrage geloescht");

  // Die Rueckfrage steht im Dialog und nennt den Termin: bei vielen
  // Terminen sagt "Diesen Termin loeschen?" nicht, welcher gemeint ist.
  const question = win.document.body.textContent;
  assert.match(question, /Teammeeting/, "die Rueckfrage nennt den Termin nicht");
  assert.match(question, /wirklich löschen\?/, "die Rueckfrage traegt keinen deutschen Text");

  // Der zweite Klick loescht.
  const confirm = buttonWith("Termin löschen");
  assert.ok(confirm, "der Bestaetigungs-Knopf wurde nicht gerendert");
  await act(async () => { confirm.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  assert.deepEqual(deleted, ["e1"], "der Termin wurde nicht geloescht");
  assert.deepEqual(confirmCalls, [], "der Dialog ruft window.confirm auf");
});

test("das Abbrechen der Loesch-Rueckfrage loescht nichts und stellt den Zustand wieder her", async () => {
  const deleted = [];
  const confirmCalls = [];
  win.confirm = (message) => {
    confirmCalls.push(message);
    return true;
  };

  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: (id) => { deleted.push(id); },
  }));

  const remove = buttonWith("Löschen");
  await act(async () => { remove.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  assert.ok(buttonWith("Termin löschen"), "die Rueckfrage steht nicht im Dialog");

  // "Abbrechen" bricht den Loeschvorgang ab — es schliesst den Dialog nicht.
  const cancel = buttonWith("Abbrechen");
  assert.ok(cancel, "der Abbrechen-Knopf der Rueckfrage wurde nicht gerendert");
  await act(async () => { cancel.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  assert.deepEqual(deleted, [], "der Termin wurde geloescht");
  assert.deepEqual(confirmCalls, [], "der Dialog ruft window.confirm auf");
  // Der vorherige Zustand ist wieder da: der normale Fuss mit „Löschen"
  // und „Termin speichern" — und kein Bestaetigungs-Knopf mehr.
  assert.ok(buttonWith("Löschen"), "der normale Fuss ist nicht wiederhergestellt");
  assert.ok(buttonWith("Termin speichern"), "der normale Fuss ist nicht wiederhergestellt");
  assert.equal(buttonWith("Termin löschen"), undefined, "die Rueckfrage ist noch da");
});

test("der Fehler des Speicherns steht im Dialog", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    // Der Fehler kommt aus der Ansicht, weil dort die Anfrage laeuft. Er
    // wird *im* Dialog angezeigt: die Meldungsleiste der Ansicht liegt
    // hinter dem Radix-Overlay und waere nicht lesbar.
    error: "Der Termin konnte nicht gespeichert werden.",
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const alert = win.document.querySelector('[role="alert"]');
  assert.ok(alert, "der Fehler wurde nicht als role=alert gerendert");
  assert.match(
    alert.textContent,
    /Der Termin konnte nicht gespeichert werden\./,
    "der Fehler traegt keinen deutschen Text",
  );
});

test("die Farbe zeigt fuenf Presets und einen eigenen Knopf", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  // Fuenf Presets, jedes mit seinem deutschen Namen als Beschriftung — die
  // Namen kommen aus der Domaene.
  const presets = Object.values(CALENDAR_COLOR_PRESET_LABELS);
  assert.equal(presets.length, 5);
  for (const name of presets) {
    const swatch = buttons().find((button) => button.getAttribute("aria-label") === name);
    assert.ok(swatch, `das Preset "${name}" fehlt`);
  }

  // Der Termin traegt noch keine eigene Farbe — er wird in der
  // Voreinstellung gezeichnet, also ist *der* Knopf gedrueckt.
  const accentName = CALENDAR_COLOR_PRESET_LABELS.accent;
  const accent = buttons().find((button) => button.getAttribute("aria-label") === accentName);
  assert.equal(accent.getAttribute("aria-pressed"), "true");
  for (const name of presets.filter((entry) => entry !== accentName)) {
    const swatch = buttons().find((button) => button.getAttribute("aria-label") === name);
    assert.equal(swatch.getAttribute("aria-pressed"), "false", `"${name}" ist gedrueckt`);
  }

  // Und der Knopf fuer eine eigene Farbe.
  const custom = buttonWith("Benutzerdefiniert");
  assert.ok(custom, "der Knopf fuer eine eigene Farbe fehlt");
});

test("ein gewaehltes Preset wird als gedrueckt angezeigt und gespeichert", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  const successName = CALENDAR_COLOR_PRESET_LABELS.success;
  const success = buttons().find((button) => button.getAttribute("aria-label") === successName);
  assert.ok(success, `das Preset "${successName}" fehlt`);
  await act(async () => { success.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  // Das gewaehlte Preset ist gedrueckt, die anderen nicht.
  assert.equal(success.getAttribute("aria-pressed"), "true");
  const accent = buttons().find(
    (button) => button.getAttribute("aria-label") === CALENDAR_COLOR_PRESET_LABELS.accent,
  );
  assert.equal(accent.getAttribute("aria-pressed"), "false");

  await submitWithTitle("Teammeeting");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].color, "success", "die gewaehlte Farbe wurde nicht gespeichert");
});

test("ein bestehender Termin zeigt sein Preset als gedrueckt", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
      color: "warning",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const warningName = CALENDAR_COLOR_PRESET_LABELS.warning;
  const warning = buttons().find((button) => button.getAttribute("aria-label") === warningName);
  assert.ok(warning, `das Preset "${warningName}" fehlt`);
  assert.equal(warning.getAttribute("aria-pressed"), "true");
});

test("ein eigener Hex-Code wird gespeichert und der eigene Knopf ist gedrueckt", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  const custom = buttonWith("Benutzerdefiniert");
  assert.ok(custom, "der Knopf fuer eine eigene Farbe fehlt");
  await act(async () => { custom.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  // Der eigene Farbwaehler ist jetzt offen: der Farbcode wird getippt.
  const field = byId("calendar-color-hex");
  assert.ok(field, "das Feld fuer den Hex-Code fehlt");
  await setInputValue(field, "#ff00aa");

  await submitWithTitle("Teammeeting");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].color, "#ff00aa");
});

// ------------------------------------------- die Stunde als Standard-Ende --

test("ein Klick auf eine freie Stunde legt einen Termin einer Stunde an — 14:00 bis 15:00", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await submitWithTitle("Teammeeting");

  assert.equal(saved.length, 1, "das Formular wurde nicht abgeschickt");
  assert.equal(saved[0].start, "2026-03-14T14:00");
  assert.equal(saved[0].end, "2026-03-14T15:00");
  // Die Zahl **60** steht so in `docs/calendar.md` — sie wird hier
  // festgehalten, damit eine Aenderung an der Dauer nicht unbemerkt
  // durchgeht. Die Zahl, nicht die Zeichenkette: der Test rechnet die
  // Dauer selbst aus.
  assert.equal(minutenZwischen(saved[0].start, saved[0].end), 60);
});

test("ein Klick auf eine freie Stunde legt einen Termin einer Stunde an — 16:00 bis 17:00", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "16:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await submitWithTitle("Teammeeting");

  assert.equal(saved.length, 1, "das Formular wurde nicht abgeschickt");
  assert.equal(saved[0].start, "2026-03-14T16:00");
  assert.equal(saved[0].end, "2026-03-14T17:00");
  assert.equal(minutenZwischen(saved[0].start, saved[0].end), 60);
});

test("aendert sich die Beginnzeit, laeuft das Ende mit — nicht nur beim Oeffnen", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  // Das Ende steht am Anfang auf 15:00 — eine Stunde nach dem Beginn.
  assert.equal(endZeitFeld()?.textContent.trim(), "15:00", "das Ende ist nicht die Stunde nach dem Beginn");

  // Jetzt aendert der Nutzer die Beginnzeit — auf 16:00, getippt in der Wahl.
  assert.ok(startZeitFeld(), "das Zeitfeld des Beginns fehlt");
  await eintippen("time", "start", "16:00");

  // Und das Ende wandert mit: 16:00 bis 17:00.
  assert.equal(endZeitFeld()?.textContent.trim(), "17:00", "das Ende laeuft der geaenderten Beginnzeit nicht mit");

  await submitWithTitle("Teammeeting");
  assert.equal(saved.length, 1, "das Formular wurde nicht abgeschickt");
  assert.equal(saved[0].start, "2026-03-14T16:00");
  assert.equal(saved[0].end, "2026-03-14T17:00");
  assert.equal(minutenZwischen(saved[0].start, saved[0].end), 60);
});

// ------------------------------------- die Uhrzeit ist immer einstellbar --

test("ein neuer Termin aus der Monatsansicht hat Uhrzeitfelder — 09:00 bis 10:00", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    // Der Klick auf eine Tageszelle im Monatsraster liefert keine Uhrzeit.
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  const start = startZeitFeld();
  const end = endZeitFeld();
  assert.ok(start, "das Zeitfeld des Beginns fehlt im Monatskontext");
  assert.ok(end, "das Zeitfeld des Endes fehlt im Monatskontext");
  assert.equal(start.disabled, false, "das Zeitfeld des Beginns ist gesperrt");
  assert.equal(end.disabled, false, "das Zeitfeld des Endes ist gesperrt");

  await submitWithTitle("Teammeeting");

  assert.equal(saved.length, 1, "das Formular wurde nicht abgeschickt");
  // Ein Datum **mit** Uhrzeit: der Termin ist damit kein Ganztagestermin.
  assert.equal(saved[0].start, "2026-03-14T09:00");
  assert.equal(saved[0].end, "2026-03-14T10:00");
  assert.equal(saved[0].allDay, false, "der Termin wurde als Ganztagestermin gespeichert");
});

test("ein bestehender Termin mit Uhrzeit zeigt und behaelt seine Zeitfelder", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  assert.equal(startZeitFeld()?.textContent.trim(), "15:00", "die Beginnzeit steht nicht im Feld");
  assert.equal(endZeitFeld()?.textContent.trim(), "16:30", "die Endzeit steht nicht im Feld");
  assert.equal(startZeitFeld()?.disabled, false, "die Beginnzeit ist gesperrt");

  await submitWithTitle("Teammeeting");
  assert.equal(saved[0].start, "2026-03-14T15:00");
  assert.equal(saved[0].end, "2026-03-14T16:30");
});

test("ein Ganztagestermin behaelt seine Uhrzeit beim Umschalten", async () => {
  // Die Felder sind bei einem Ganztagestermin gesperrt, nicht ausgeblendet.
  // Wer das Kaestchen abwaehlt, muss deshalb genau den Wert wiederfinden, den
  // er vorher gesehen hat — und beim erneuten Anhaken derselbe Wert, nur
  // wieder gesperrt. Ein Feld, das beim Umschalten seinen Inhalt verliert,
  // waere die unauffaelligere Form des alten Fehlers.
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Urlaub", allDay: true,
      start: "2026-03-14", end: "2026-03-14",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const kaestchen = win.document.querySelector('input[type="checkbox"]');
  assert.ok(kaestchen, "das Kaestchen „Ganztägig\" fehlt");
  assert.equal(kaestchen.checked, true, "der Ganztagestermin ist nicht als solcher markiert");

  const vorher = { start: startZeitFeld().textContent.trim(), ende: endZeitFeld().textContent.trim() };
  assert.equal(startZeitFeld().disabled, true, "das Zeitfeld des Beginns ist bedienbar");

  // Abwaehlen: bedienbar, aber unveraendert. `checked` wird vor dem Klick
  // gesetzt, weil linkedom den Haekchenzustand nicht selbst umlegt — React
  // liest ihn beim Klick aus dem Element.
  await act(async () => {
    kaestchen.checked = false;
    kaestchen.dispatchEvent(new win.Event("click", { bubbles: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  assert.equal(startZeitFeld().disabled, false, "nach dem Abwaehlen bleibt das Feld gesperrt");
  assert.equal(endZeitFeld().disabled, false, "nach dem Abwaehlen bleibt das Endfeld gesperrt");
  assert.equal(startZeitFeld().textContent.trim(), vorher.start, "der Beginn ging beim Umschalten verloren");
  assert.equal(endZeitFeld().textContent.trim(), vorher.ende, "das Ende ging beim Umschalten verloren");

  // Wieder anhaken: gesperrt, gleicher Wert.
  await act(async () => {
    kaestchen.checked = true;
    kaestchen.dispatchEvent(new win.Event("click", { bubbles: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  assert.equal(kaestchen.checked, true, "das Kaestchen liess sich nicht wieder ankreuzen");
  assert.equal(startZeitFeld().disabled, true, "das Feld blieb nach dem Ankreuzen bedienbar");
  assert.equal(startZeitFeld().textContent.trim(), vorher.start, "der Beginn ging beim zweiten Umschalten verloren");
});

test("ein Ganztagestermin sperrt die Zeitfelder, statt sie zu verstecken", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Urlaub", allDay: true,
      start: "2026-03-14", end: "2026-03-14",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const start = startZeitFeld();
  assert.ok(start, "das Zeitfeld des Beginns ist verschwunden statt gesperrt");
  assert.equal(start.disabled, true, "das Zeitfeld eines Ganztagestermins ist bedienbar");
});

test("ein Ende vor dem Beginn wird im Dialog gemeldet und nicht gespeichert", async () => {
  const saved = [];
  await withFetchSpy(async (calls) => {
    await mount(React.createElement(CalendarEventDialog, {
      event: null,
      preset: { date: "2026-03-14", time: "18:00" },
      busy: false,
      onCancel: () => {},
      onSave: (input) => { saved.push(input); },
      onDelete: () => {},
    }));

    assert.ok(endZeitFeld(), "das Zeitfeld des Endes fehlt");
    // 18:00 bis 17:00 — ein Tippfehler, kein Termin.
    await eintippen("time", "end", "17:00");

    await submitWithTitle("Teammeeting");

    assert.equal(saved.length, 0, "ein Termin mit dem Ende vor dem Beginn wurde gespeichert");
    assert.equal(calls.length, 0, "der abgelehnte Termin hat die API beruehrt");
    assert.match(
      win.document.body.textContent,
      new RegExp(deMessages["calendar.invalidRange"].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      "der Grund steht nicht im Dialog",
    );
  });
});

test("ein Ende gleich dem Beginn wird ebenso abgelehnt", async () => {
  // Ein Termin ohne Dauer ist kein Termin: derselbe Fehler wie beim Ende
  // *vor* dem Beginn, nur auf die Minute genau. Die Grenze ist `>` und nicht
  // `>=`, deshalb braucht sie einen eigenen Fall — ein Vergleich, der nur den
  // groesseren Wert abfaengt, waere hier blind.
  const saved = [];
  await withFetchSpy(async (calls) => {
    await mount(React.createElement(CalendarEventDialog, {
      event: null,
      preset: { date: "2026-03-14", time: "15:00" },
      busy: false,
      onCancel: () => {},
      onSave: (input) => { saved.push(input); },
      onDelete: () => {},
    }));

    assert.equal(startZeitFeld().textContent.trim(), "15:00", "der Beginn ist nicht vorbelegt");
    await eintippen("time", "end", "15:00");

    await submitWithTitle("Teammeeting");

    assert.equal(saved.length, 0, "ein Termin ohne Dauer wurde gespeichert");
    assert.equal(calls.length, 0, "der abgelehnte Termin hat die API beruehrt");
    assert.match(
      win.document.body.textContent,
      new RegExp(deMessages["calendar.invalidRange"].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      "der Grund steht nicht im Dialog",
    );
  });
});

test("ein Termin ueber Mitternacht braucht das Enddatum des naechsten Tages", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "22:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  // Ohne neues Enddatum ist 22:00 bis 02:00 ungueltig …
  await eintippen("time", "end", "02:00");
  await submitWithTitle("Nachtwache");
  assert.equal(saved.length, 0, "der ungueltige Zeitraum wurde gespeichert");

  // … mit dem 15. als Enddatum ist es ein gueltiger Termin ueber Mitternacht.
  await eintippen("date", "end", "15.03.2026");
  const form = win.document.querySelector("form");
  await act(async () => {
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  assert.equal(saved.length, 1, "der Termin ueber Mitternacht wurde nicht gespeichert");
  assert.equal(saved[0].start, "2026-03-14T22:00");
  assert.equal(saved[0].end, "2026-03-15T02:00");
  // Eine Endzeit vor der Beginnzeit ist auf dem Folgetag korrekt — die Meldung
  // darf hier nicht stehen, sonst waere jeder Nachtdienst ein Fehler.
  assert.equal(
    win.document.body.textContent.includes(deMessages["calendar.invalidRange"]),
    false,
    "ein gueltiger Termin ueber Mitternacht wurde als Fehler gemeldet",
  );
});

test("getippte Werte kommen aus der Wahl und stehen in deutscher Form im Feld", async () => {
  // Der Text-Modus der Wahl ist der einzige Tippweg; was er liefert, muss die
  // kanonische Form tragen — „1.3.2026" wird zu „01.03.2026", „9:5" zu „09:05".
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await eintippen("date", "start", "1.3.2026");
  await eintippen("time", "start", "9:5");

  assert.equal(feldWert("date", "start"), "01.03.2026");
  assert.equal(feldWert("time", "start"), "09:05");
  await submitWithTitle("Teammeeting");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].start, "2026-03-01T09:05");
  // Die Zeit des Endes wandert mit, solange sie nicht selbst gesetzt wurde;
  // das Datum nur, wenn es vor dem Beginn laege (hier nicht: der 14. ist
  // spaeter als der 1.).
  assert.equal(saved[0].end, "2026-03-14T10:05");
});

test("das Feld selbst oeffnet die Wahl — kein zweiter Knopf daneben", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const felder = [...win.document.querySelectorAll("[data-picker-open]")];
  assert.equal(felder.length, 4, "es gibt mehr Ausloeser als Felder");
  for (const feld of felder) {
    // Ein Knopf, kein Eingabefeld: Enter und Leertaste oeffnen damit nativ,
    // und der Wert bleibt sichtbar, was beim Tippen niemanden aussperrt.
    assert.equal(feld.tagName, "BUTTON", "das Feld ist keine Schaltflaeche");
    assert.equal(feld.getAttribute("type"), "button");
    assert.equal(feld.getAttribute("aria-haspopup"), "dialog", "der Dialog ist nicht angekuendigt");
    assert.ok(feld.textContent.trim(), "das Feld zeigt keinen Wert");
  }
  assert.equal(feldWert("date", "start"), "14.03.2026");
  assert.equal(feldWert("time", "start"), "15:00");
  assert.equal(feldWert("time", "end"), "16:30");

  // Der Klick auf das Feld oeffnet genau seine Wahl.
  await click(feldWert("date", "start") === "14.03.2026" ? wahlKnopf("date", "start") : null);
  assert.ok(win.document.querySelector('[data-date-picker="true"]'), "die Datumswahl ist nicht aufgegangen");
  assert.equal(win.document.querySelector('[data-time-picker="true"]'), null, "es kam die falsche Wahl");
});

// --- Die beiden Wahlen ------------------------------------------------------
// Der Dialog traegt neben jedem Datums- und Zeitfeld einen Knopf, der die
// Wahl oeffnet. Sie schreibt in dasselbe Feld, das der Nutzer sonst tippt —
// deshalb wird hier nicht der Wert der Wahl geprueft, sondern was am Ende
// **gespeichert** wird. Genau dazwischen liegt der Weg, den ein Fehler
// nehmen wuerde: ein Feld, das den Wert nur anzeigt, aber nicht kennt.

/** Der Knopf, der die Wahl neben einem Feld oeffnet. */
const wahlKnopf = (kind, which) => win.document.querySelector(`[data-picker-open="${kind}"][data-picker-for="${which}"]`);

/** Ein Klick, wie ihn ein Finger ausloest. */
async function click(element) {
  assert.ok(element, "das Element, das geklickt werden soll, gibt es nicht");
  await act(async () => { element.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
}

/**
 * Ein Knopf **innerhalb** der offenen Wahl.
 *
 * „Abbrechen" gibt es zweimal, sobald die Wahl offen ist: im Termin-Dialog
 * und in der Wahl. Gesucht wird hier in der Wahl, sonst klickt der Test den
 * Termin-Dialog zu und die Wahl bleibt stehen.
 */
const wahlButton = (text) =>
  [...win.document.querySelectorAll('[data-time-picker="true"] button, [data-date-picker="true"] button')]
    .find((node) => node.textContent.trim() === text);

/** Das Formular der offenen Wahl abschicken (linkedom kennt die implizite Absendung nicht). */
async function submitPicker() {
  const panel = win.document.querySelector('[data-time-picker="true"], [data-date-picker="true"]');
  assert.ok(panel, "die Wahl ist nicht offen");
  await act(async () => {
    panel.querySelector("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
}

/**
 * Tippen, wie es jetzt geht: in der Wahl, nicht im Feld des Dialogs.
 *
 * Das Feld ist eine Schaltflaeche; seine Tastatureingabe lebt im Text-Modus
 * der Wahl. Der Helfer geht genau den Weg, den ein Nutzer geht — Wahl
 * oeffnen, auf Tippen umschalten, Text eingeben, bestaetigen.
 */
async function eintippen(kind, which, text) {
  await click(wahlKnopf(kind, which));
  const panel = win.document.querySelector(kind === "date" ? '[data-date-picker="true"]' : '[data-time-picker="true"]');
  assert.ok(panel, "die Wahl ist nicht offen");
  await click(panel.querySelector("[data-picker-text-toggle]"));
  await setInputValue(panel.querySelector("[data-picker-text]"), text);
  await submitPicker();
}

test("ein gewaehltes Datum steht im Feld und wird gespeichert", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await click(wahlKnopf("date", "start"));
  assert.ok(win.document.querySelector('[data-date-picker="true"]'), "die Datumswahl ist nicht aufgegangen");
  await click(win.document.querySelector('[data-picker-day="2026-03-20"]'));
  await submitPicker();

  assert.equal(win.document.querySelector('[data-date-picker="true"]'), null, "die Wahl ist nicht zugegangen");
  assert.equal(feldWert("date", "start"), "20.03.2026", "das Feld zeigt nicht den gewaehlten Tag");

  // Das Ende lag auf dem 14. und wandert mit: ein Termin, dessen Ende vor
  // dem Beginn liegt, liesse sich nicht speichern.
  assert.equal(feldWert("date", "end"), "20.03.2026");

  await submitWithTitle("Termin am 20.");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].start, "2026-03-20T14:00");
  assert.equal(saved[0].end, "2026-03-20T15:00");
});

test("eine gewaehlte Beginnzeit zieht das Ende mit", async () => {
  const saved = [];
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    onCancel: () => {},
    onSave: (input) => { saved.push(input); },
    onDelete: () => {},
  }));

  await click(wahlKnopf("time", "start"));
  await click(win.document.querySelector('[data-picker-value="16"]'));
  await click(win.document.querySelector('[data-picker-value="30"]'));
  await submitPicker();

  assert.equal(startZeitFeld().textContent.trim(), "16:30");
  // Das Ende ist nicht gesetzt worden und wandert deshalb mit — dieselbe
  // Regel wie beim Tippen (`defaultEndTime`).
  assert.equal(endZeitFeld().textContent.trim(), "17:30");

  await submitWithTitle("Termin um halb fünf");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].start, "2026-03-14T16:30");
  assert.equal(saved[0].end, "2026-03-14T17:30");
});

test("ein Ganztagestermin oeffnet die Uhrzeitwahl nicht", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: "14:00" },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const ganztaegig = win.document.querySelector('input[type="checkbox"]');
  // `checked` vor dem Klick setzen: linkedom legt den Haekchenzustand nicht
  // selbst um — React liest ihn beim Klick aus dem Element.
  await act(async () => {
    ganztaegig.checked = true;
    ganztaegig.dispatchEvent(new win.Event("click", { bubbles: true }));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });

  assert.equal(wahlKnopf("time", "start").disabled, true, "die Uhrzeitwahl ist trotz Ganztagestermin erreichbar");
  assert.equal(wahlKnopf("time", "end").disabled, true, "die Uhrzeitwahl des Endes ist erreichbar");
  // Das Datum bleibt waehlbar — ein Ganztagestermin hat eines.
  assert.equal(wahlKnopf("date", "start").disabled, false);

  // Und die Wahl des *Endes* oeffnet dasselbe Raster: ein Abbruch laesst
  // alles, wie es war.
  await click(wahlKnopf("date", "end"));
  assert.ok(win.document.querySelector('[data-date-picker="true"]'), "die Datumswahl des Endes ist nicht aufgegangen");
  await click(wahlButton(deMessages["common.cancel"]));
  assert.equal(win.document.querySelector('[data-date-picker="true"]'), null, "die Wahl ist nicht zugegangen");
  assert.equal(feldWert("date", "end"), "14.03.2026", "der Abbruch hat das Feld veraendert");
});

test("die Uhrzeitwahl des Endes laesst sich ohne Aenderung schliessen", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  await click(wahlKnopf("time", "end"));
  assert.ok(win.document.querySelector('[data-time-picker="true"]'), "die Uhrzeitwahl des Endes ist nicht aufgegangen");
  // Die Wahl des Endes zeigt die Endzeit, nicht die des Beginns.
  assert.equal(win.document.querySelector('[data-picker-field="hour"]').textContent.trim(), "16");
  assert.equal(win.document.querySelector('[data-picker-field="minute"]').textContent.trim(), "30");

  await click(wahlButton(deMessages["common.cancel"]));
  assert.equal(win.document.querySelector('[data-time-picker="true"]'), null, "die Wahl ist nicht zugegangen");
  assert.equal(endZeitFeld().textContent.trim(), "16:30", "der Abbruch hat das Feld veraendert");
});

// ------------------------------------- die schmale Touch-Flaeche des Dialogs --

test("schmal: alle Bedienelemente des Termin-Dialogs haben mindestens 44 px und der Fuss stapelt", async () => {
  await withMobile(async () => {
    await mount(React.createElement(CalendarEventDialog, {
      event: {
        id: "e1", title: "Teammeeting", allDay: false,
        start: "2026-03-14T15:00", end: "2026-03-14T16:30",
        color: "#ff00aa",
      },
      preset: { date: "2026-03-14", time: null },
      busy: false,
      onCancel: () => {},
      onSave: () => {},
      onDelete: () => {},
    }));

    // Der Dialog bleibt im Viewport: Breite/Hoehe begrenzt, Inhalt scrollt.
    const content = win.document.querySelector('[data-slot="dialog-content"]');
    assert.ok(content, "der Dialoginhalt fehlt");
    assert.equal(content.style.width, "calc(100% - 32px)");
    assert.equal(content.style.maxHeight, "calc(100dvh - 32px)");
    assert.equal(content.style.overflow, "hidden");

    // Eingabefelder: Titel, Ort, Beschreibung, Hex-Feld (eigener Waehler ist
    // wegen der Hex-Farbe des Termins bereits offen).
    for (const id of ["calendar-title", "calendar-location", "calendar-description", "calendar-color-hex"]) {
      const field = byId(id);
      assert.ok(field, `${id} fehlt`);
      assert.equal(field.style.minHeight, "44px", `${id} ist kein 44-px-Touchziel`);
    }

    const nativeColor = win.document.querySelector('input[type="color"]');
    assert.ok(nativeColor, "der native Farbwaehler fehlt");
    assert.equal(nativeColor.style.width, "44px");
    assert.equal(nativeColor.style.height, "44px");

    // Ganztags-Kaestchen: sichtbar 20×20, das umschliessende Label ist die
    // 44-px-Treffflaeche ueber die volle Zeile.
    const checkbox = win.document.querySelector('input[type="checkbox"]');
    assert.ok(checkbox, "das Ganztags-Kaestchen fehlt");
    assert.equal(checkbox.style.width, "20px");
    assert.equal(checkbox.style.height, "20px");
    const checkboxLabel = checkbox.closest("label");
    assert.ok(checkboxLabel, "das Label des Ganztags-Kaestchens fehlt");
    assert.equal(checkboxLabel.style.minHeight, "44px");
    assert.equal(checkboxLabel.style.width, "100%");

    // Die fuenf Preset-Swatches und „Benutzerdefiniert“.
    for (const name of Object.values(CALENDAR_COLOR_PRESET_LABELS)) {
      const swatch = buttons().find((button) => button.getAttribute("aria-label") === name);
      assert.ok(swatch, `das Preset "${name}" fehlt`);
      assert.equal(swatch.style.width, "44px", `"${name}" ist schmal zu schmal`);
      assert.equal(swatch.style.height, "44px", `"${name}" ist schmal zu niedrig`);
    }
    const custom = buttonWith(deMessages["calendar.customColor"]);
    assert.ok(custom, "der Knopf fuer eine eigene Farbe fehlt");
    assert.equal(custom.style.minHeight, "44px");

    // Datum/Uhrzeit-Trigger sind bereits 44 px hoch und behalten das.
    const pickerFields = [...win.document.querySelectorAll("[data-picker-open]")];
    assert.equal(pickerFields.length, 4, "die vier Datum/Uhrzeit-Trigger fehlen");
    for (const field of pickerFields) {
      assert.equal(field.style.minHeight, "44px", "ein Datum/Uhrzeit-Trigger ist schmal zu niedrig");
    }

    // Normale Fusszeile: Loeschen volle Breite, Abbrechen/Speichern je 44 px
    // in einer eigenen Zeile.
    const footer = content.querySelector('[data-slot="dialog-footer"]');
    assert.ok(footer, "der Dialogfuss fehlt");
    assert.equal(footer.style.flexDirection, "column");
    assert.equal(footer.style.alignItems, "stretch");
    const cancel = buttonWith(deMessages["calendar.cancel"]);
    const save = buttonWith(deMessages["calendar.save"]);
    const remove = buttonWith(deMessages["calendar.delete"]);
    assert.ok(cancel && save && remove, "die Fussknoepfe fehlen");
    assert.equal(remove.style.height, "44px");
    assert.equal(remove.style.width, "100%");
    assert.equal(cancel.style.height, "44px");
    assert.equal(cancel.style.flex, "1 1 0");
    assert.equal(save.style.height, "44px");
    assert.equal(save.style.flex, "1 1 0");
    const actions = cancel.parentElement;
    assert.equal(actions, save.parentElement);
    assert.equal(actions.style.width, "100%");
    assert.equal(actions.style.marginLeft, "0");
    assert.equal(actions.style.flexShrink, "1");

    // Rueckfragezustand: auch die beiden Bestaetigungsknoepfe sind 44 px hoch.
    await click(remove);
    const confirmDelete = buttonWith(deMessages["calendar.deleteEvent"]);
    const confirmCancel = buttonWith(deMessages["calendar.cancel"]);
    assert.ok(confirmDelete && confirmCancel, "die Knoepfe der Loesch-Rueckfrage fehlen");
    assert.equal(confirmDelete.style.height, "44px");
    assert.equal(confirmDelete.style.flex, "1 1 0");
    assert.equal(confirmCancel.style.height, "44px");
    assert.equal(confirmCancel.style.flex, "1 1 0");
    assert.equal(confirmCancel.parentElement.style.width, "100%");
    assert.equal(confirmCancel.parentElement.style.marginLeft, "0");
  });
});

test("breit: der Termin-Dialog behaelt seine kompakten Desktop-Masse", async () => {
  await mount(React.createElement(CalendarEventDialog, {
    event: {
      id: "e1", title: "Teammeeting", allDay: false,
      start: "2026-03-14T15:00", end: "2026-03-14T16:30",
      color: "#ff00aa",
    },
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  assert.equal(byId("calendar-title").style.minHeight, "");
  const checkbox = win.document.querySelector('input[type="checkbox"]');
  assert.equal(checkbox.style.width, "");
  assert.equal(checkbox.style.height, "");
  assert.equal(checkbox.closest("label").style.minHeight, "");
  for (const name of Object.values(CALENDAR_COLOR_PRESET_LABELS)) {
    const swatch = buttons().find((button) => button.getAttribute("aria-label") === name);
    assert.equal(swatch.style.width, "22px");
    assert.equal(swatch.style.height, "22px");
  }
  const custom = buttonWith(deMessages["calendar.customColor"]);
  assert.equal(custom.style.minHeight, "");
  assert.equal(custom.style.padding, "4px 9px");
  const nativeColor = win.document.querySelector('input[type="color"]');
  assert.equal(nativeColor.style.width, "36px");
  assert.equal(nativeColor.style.height, "28px");

  const footer = win.document.querySelector('[data-slot="dialog-footer"]');
  assert.equal(footer.style.flexDirection, "row");
  assert.equal(footer.style.alignItems, "center");
  const cancel = buttonWith(deMessages["calendar.cancel"]);
  const save = buttonWith(deMessages["calendar.save"]);
  const remove = buttonWith(deMessages["calendar.delete"]);
  assert.equal(cancel.style.height, "32px");
  assert.equal(cancel.style.flex, "");
  assert.equal(save.style.height, "34px");
  assert.equal(save.style.flex, "");
  assert.equal(remove.style.height, "32px");
  assert.equal(remove.style.width, "");
  assert.equal(cancel.parentElement.style.marginLeft, "auto");
  assert.equal(cancel.parentElement.style.width, "");
});

test("der Termin-Dialog liegt ueber der mobilen Topbar, seine Picker darueber", async () => {
  const { root } = await mount(React.createElement(CalendarEventDialog, {
    event: null,
    preset: { date: "2026-03-14", time: null },
    busy: false,
    onCancel: () => {},
    onSave: () => {},
    onDelete: () => {},
  }));

  const content = win.document.querySelector('[data-slot="dialog-content"]');
  assert.ok(content, "der Termin-Dialog wurde nicht gerendert");
  assert.equal(content.style.zIndex, "260", "der Dialog muss ueber der mobilen Topbar (210) liegen");

  await click(wahlKnopf("date", "start"));
  const picker = win.document.querySelector('[data-date-picker="true"]');
  assert.ok(picker, "die Datumswahl ist nicht aufgegangen");
  assert.equal(picker.style.zIndex, "270", "die Datumswahl muss ueber dem Termin-Dialog liegen");

  await act(async () => { root.unmount(); });
});
