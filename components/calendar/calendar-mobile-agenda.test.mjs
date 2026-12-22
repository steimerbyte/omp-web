import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as linkedom from "linkedom";
import React from "react";
import { createJiti } from "jiti";

/**
 * Agenda, mobiles Monatsraster, Bottom-Sheet, 22-px-Raster und die
 * Fokus-Rueckgabe an den tatsaechlichen Ausloeser.
 *
 * Der Harness ist derselbe wie in `calendar-view.test.mjs`: die echte
 * Komponente wird in linkedom montiert, mit `matchMedia` als Schalter fuer
 * die schmale Breite. Geprueft wird, was der Nutzer sieht und wohin der
 * Fokus zurueckkehrt — nicht der Quelltext.
 */

function pad(value) {
  return String(value).padStart(2, "0");
}

const today = new Date();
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
    location: "Raum 2",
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
    start: EVENT_DAY,
    end: EVENT_DAY,
    allDay: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
];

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
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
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

win.document.oninput = null;
win.document.onchange = null;
win.HTMLElement.prototype.attachEvent = function attachEvent(type, handler) {
  this.addEventListener(type.replace(/^on/, ""), handler);
};
win.HTMLElement.prototype.detachEvent = function detachEvent(type, handler) {
  this.removeEventListener(type.replace(/^on/, ""), handler);
};

let focusedElement = null;
Object.defineProperty(win.document, "activeElement", {
  configurable: true,
  get: () => focusedElement,
});
// `this` ist hier das Element: der Stub ersetzt die Browser-Methode.
win.HTMLElement.prototype.focus = function focus() {
  // eslint-disable-next-line @typescript-eslint/no-this-alias
  focusedElement = this;
};
function desktopMatchMedia(query) {
  return {
    matches: false,
    media: query,
    addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {},
    onchange: null,
    dispatchEvent() { return false; },
  };
}
win.matchMedia = desktopMatchMedia;
globalThis.matchMedia = win.matchMedia;

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
  clear: () => { storage.clear(); },
};
win.localStorage = globalThis.localStorage;

let serverEvents = EVENTS;
globalThis.fetch = async (url, init) => {
  if (String(url).includes("/api/calendar/events")) return { ok: true, json: async () => ({}) };
  return { ok: true, json: async () => ({ events: serverEvents, event: serverEvents[0] }) };
};
globalThis.EventSource = class {
  constructor(url) { this.url = url; }
  addEventListener() {}
  removeEventListener() {}
  close() {}
};

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { CalendarView } = await jiti.import("../CalendarView.tsx");
const { deLocale } = await jiti.import("@/lib/i18n/messages/de.ts");
const deMessages = deLocale.messages;
const { buildAgendaGroups, agendaCreateDate } = await jiti.import("./agenda-model.ts");
const { eventChipPalette } = await jiti.import("./calendar-chip.ts");
const { addDays, buildWeekGrid, formatGermanLongDate, formatGermanWeekRange } = await jiti.import("@/lib/calendar.ts");
const { MINUTE_HEIGHT } = await jiti.import("./calendar-model.ts");
const { createRoot } = await import("react-dom/client");
const { act } = await import("react");

async function mount() {
  win.document.body.innerHTML = "";
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(React.createElement(CalendarView)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  return { container, root };
}

async function withMobile(run) {
  const original = win.matchMedia;
  win.matchMedia = (query) => ({
    ...desktopMatchMedia(query),
    matches: query.includes("max-width: 640px"),
  });
  try {
    return await run();
  } finally {
    win.matchMedia = original;
  }
}

const buttonWith = (text) => [...win.document.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const tabs = () => [...win.document.querySelectorAll('[role="tab"]')];
const sheet = () => win.document.querySelector("[data-cal-day-sheet]");
const byId = (id) => win.document.getElementById(id);
const formatDay = (date) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
const focusField = (kind, which) => win.document.querySelector(`[data-picker-open="${kind}"][data-picker-for="${which}"]`);

async function settle(ms = 60) {
  await act(async () => { await new Promise((r) => setTimeout(r, ms)); });
}
async function click(element) {
  assert.ok(element, "das zu klickende Element fehlt");
  await act(async () => { element.click(); });
  await settle();
}
async function showMode(key) {
  const tab = buttonWith(deMessages[key]);
  assert.ok(tab, `der Reiter ${key} fehlt`);
  await click(tab);
}

// ---------------------------------------------- Helfer rechnen und sortieren --

test("buildAgendaGroups gruppiert nach Tagen, laesst leere Tage weg und sortiert Ganztags zuerst", () => {
  const days = buildWeekGrid("2026-03-16");
  const events = [
    { id: "b", title: "Spaet", start: "2026-03-18T15:00", end: "2026-03-18T16:00", allDay: false },
    { id: "a", title: "Ganztags", start: "2026-03-18", end: "2026-03-18", allDay: true },
    { id: "c", title: "Frueh", start: "2026-03-18T09:00", end: "2026-03-18T10:00", allDay: false },
    { id: "d", title: "Zwei Tage", start: "2026-03-19", end: "2026-03-20", allDay: true },
  ];
  const groups = buildAgendaGroups(events, days);
  assert.deepEqual(groups.map((group) => group.date), ["2026-03-18", "2026-03-19", "2026-03-20"]);
  assert.deepEqual(groups[0].events.map((event) => event.id), ["a", "c", "b"]);
  assert.deepEqual(groups[1].events.map((event) => event.id), ["d"]);
  assert.deepEqual(groups[2].events.map((event) => event.id), ["d"]);
  // Doppelte Tage erzeugen keine doppelte Gruppe.
  assert.equal(buildAgendaGroups(events, [days[0], days[0], ...days]).filter((g) => g.date === "2026-03-18").length, 1);
  assert.deepEqual(buildAgendaGroups([], days), []);
});

test("agendaCreateDate waehlt heute oder den ersten Tag der Woche", () => {
  const days = ["2026-03-16", "2026-03-17", "2026-03-18"];
  assert.equal(agendaCreateDate(days, "2026-03-17"), "2026-03-17");
  assert.equal(agendaCreateDate(days, "2026-03-22"), "2026-03-16");
  assert.equal(agendaCreateDate([], "2026-03-22"), "2026-03-22");
});

test("gesetzte Terminfarben bleiben in Agenda, Monat und Tagesuebersicht als Farbscheibe sichtbar", async () => {
  const colored = [
    { ...EVENTS[0], color: "#000000" },
    { ...EVENTS[1], color: "#f0f8ff" },
  ];
  const colorById = Object.fromEntries(colored.map((event) => [event.id, event.color]));
  serverEvents = colored;
  try {
    await withMobile(async () => {
      const { root } = await mount();
      try {
        const agendaRows = [...win.document.querySelectorAll("[data-cal-agenda-event]")];
        assert.deepEqual(
          agendaRows.map((row) => row.getAttribute("data-cal-agenda-event")),
          ["all-1", "timed-1"],
        );
        for (const row of agendaRows) {
          assert.equal(row.style.borderLeft, "", "die Agenda-Zeile traegt keine linke Klammer mehr");
          const dot = row.querySelector('[data-cal-color-dot="true"]');
          assert.ok(dot, "die Farbscheibe der Agenda-Zeile fehlt");
          const expected = colorById[row.getAttribute("data-cal-agenda-event")];
          assert.match(dot.getAttribute("style") ?? "", new RegExp(`background:\\s*${expected}`, "i"));
          assert.match(dot.getAttribute("style") ?? "", /border:\s*1px solid var\(--text-dim\)/);
        }

        await showMode("calendar.month");
        const monthChips = [...win.document.querySelectorAll('[data-cal-chip="true"]')];
        assert.ok(monthChips.length > 0, "die Monats-Chips fehlen");
        for (const chip of monthChips) {
          assert.equal(chip.style.borderLeft, "", "der Monats-Chip traegt keine linke Klammer mehr");
          const dot = chip.querySelector('[data-cal-color-dot="true"]');
          assert.ok(dot, "die Farbscheibe des Monats-Chips fehlt");
          assert.match(dot.getAttribute("style") ?? "", /background:\s*#(f0f8ff|000000)/i);
          assert.match(
            chip.getAttribute("style") ?? "",
            /background:\s*color-mix\(in srgb, #(f0f8ff|000000) 14%, var\(--bg-panel\)\)/i,
          );
        }

        const cell = win.document.querySelector(`[data-cal-cell][data-cal-date="${EVENT_DAY}"]`);
        await click(cell.querySelector("[data-cal-open-day]"));
        const sheetRows = [...sheet().querySelectorAll("[data-cal-sheet-row]")];
        assert.deepEqual(
          sheetRows.map((row) => row.getAttribute("data-cal-sheet-row")),
          ["all-1", "timed-1"],
        );
        for (const row of sheetRows) {
          assert.equal(row.style.borderLeft, "", "die Tagesuebersicht traegt keine linke Klammer mehr");
          const dot = row.querySelector('[data-cal-color-dot="true"]');
          assert.ok(dot, "die Farbscheibe der Tagesuebersicht fehlt");
          const expected = colorById[row.getAttribute("data-cal-sheet-row")];
          assert.match(dot.getAttribute("style") ?? "", new RegExp(`background:\\s*${expected}`, "i"));
        }
      } finally {
        await act(async () => { root.unmount(); });
      }
    });
  } finally {
    serverEvents = EVENTS;
  }
});

test("eventChipPalette nutzt die Chip-Tokens der Presets und mischt nur freie Hex-Farben", () => {
  assert.deepEqual(eventChipPalette({}), {
    background: "var(--chip-accent-bg)",
    ink: "var(--chip-accent-ink)",
    marker: "var(--chip-accent-bar)",
  });
  assert.equal(eventChipPalette({ color: "success" }).background, "var(--chip-sage-bg)");
  assert.equal(eventChipPalette({ color: "warning" }).marker, "var(--chip-amber-bar)");
  assert.equal(eventChipPalette({ color: "violet" }).ink, "var(--chip-indigo-ink)");
  assert.equal(eventChipPalette({ color: "danger" }).background, "var(--chip-red-bg)");
  const custom = eventChipPalette({ color: "#ff00aa" });
  assert.equal(custom.marker, "#ff00aa");
  assert.match(custom.background, /^color-mix\(in srgb, #ff00aa 14%, var\(--bg-panel\)\)$/);
  assert.equal(custom.ink, "var(--text)");
  assert.equal(custom.marker, "#ff00aa", "die Marke traegt den gespeicherten Hex-Wert woertlich");
});

test("das 22-px-Raster: 15 Minuten sind 22 Pixel und eine Stunde 88", () => {
  assert.equal(MINUTE_HEIGHT * 15, 22);
  assert.equal(MINUTE_HEIGHT * 60, 88);
});

// ------------------------------------------- mobil: Agenda ist die Startansicht --

test("mobil startet der Kalender in der Agenda, mit Reitern Agenda/Monat/Woche/Tag und Tages-Feed", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      assert.deepEqual(tabs().map((tab) => tab.textContent.trim()), ["Agenda", "Monat", "Woche", "Tag"]);
      assert.equal(tabs()[0].getAttribute("aria-selected"), "true", "die Agenda ist mobil nicht vorausgewaehlt");
      assert.equal(tabs()[1].getAttribute("aria-selected"), "false");
      assert.equal(win.document.querySelectorAll("[data-cal-cell]").length, 0, "mobil startet noch das Monatsraster");

      const agenda = win.document.querySelector("[data-cal-agenda]");
      assert.ok(agenda, "die Agenda wurde nicht gerendert");
      const week = buildWeekGrid(EVENT_DAY);
      const heading = win.document.querySelector("[data-cal-root] h1");
      assert.equal(heading.textContent.trim(), formatGermanWeekRange(EVENT_DAY));
      // Der Tageskopf nennt das Datum lang und die Terminanzahl; Ganztags zuerst.
      const day = agenda.querySelector(`[data-cal-agenda-day="${EVENT_DAY}"]`);
      assert.ok(day, "der Tageskopf der Agenda fehlt");
      assert.equal(day.querySelector("h2").textContent.trim(), formatGermanLongDate(EVENT_DAY));
      assert.ok(day.textContent.includes(deMessages["calendar.eventCountMany"].replace("{count}", "2")));
      const rows = [...day.querySelectorAll("[data-cal-agenda-event]")];
      assert.deepEqual(rows.map((row) => row.getAttribute("data-cal-agenda-event")), ["all-1", "timed-1"]);
      assert.ok(rows[0].textContent.includes(deMessages["calendar.allDay"]), "der Ganztags-Termin zeigt keine Ganztags-Angabe");
      assert.match(rows[1].textContent, /15:00–16:30/);
      assert.equal(week.length, 7);
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: ein Klick auf eine Agenda-Zeile oeffnet den Termin-Dialog und gibt den Fokus an die Zeile zurueck", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      const row = win.document.querySelector('[data-cal-agenda-event="timed-1"]');
      await click(row);
      const dialog = win.document.querySelector("[data-cal-event-dialog]");
      assert.ok(dialog, "der Termin-Dialog ging nicht auf");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.equal(byId("calendar-title").value, "Teammeeting");
      assert.equal(focusField("date", "start").textContent.trim(), formatDay(EVENT_DAY));

      await click(buttonWith(deMessages["calendar.cancel"]));
      assert.equal(byId("calendar-title"), null, "der Dialog ist nicht geschlossen");
      assert.equal(win.document.activeElement, row, "der Fokus kehrt nicht an die Agenda-Zeile zurueck");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: der Agenda-Knopf legt heute (oder den ersten Tag) an und gibt den Fokus zurueck", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      const add = win.document.querySelector("[data-cal-agenda-add]");
      assert.ok(add, "der Agenda-Knopf „Termin hinzufügen\" fehlt");
      assert.ok(add.textContent.includes(deMessages["calendar.addEvent"]));
      await click(add);
      assert.ok(byId("calendar-title"), "der Termin-Dialog ging nicht auf");
      const week = buildWeekGrid(EVENT_DAY);
      const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
      const expectedDate = week.includes(todayIso) ? todayIso : week[0];
      assert.equal(focusField("date", "start").textContent.trim(), formatDay(expectedDate));
      await click(buttonWith(deMessages["calendar.cancel"]));
      assert.equal(win.document.activeElement, add, "der Fokus kehrt nicht an den Agenda-Knopf zurueck");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: die Agenda folgt dem Wochenwechsel (±7 Tage) und „Heute“ fuehrt zurueck", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      const heading = () => win.document.querySelector("[data-cal-root] h1").textContent.trim();
      const before = heading();
      assert.equal(before, formatGermanWeekRange(EVENT_DAY));
      const nextButton = win.document.querySelector(`button[aria-label="${deMessages["calendar.next"]}"]`);
      await click(nextButton);
      assert.equal(heading(), formatGermanWeekRange(addDays(EVENT_DAY, 7)));
      assert.ok(win.document.querySelector("[data-cal-agenda-empty]"), "die Folgewoche zeigt keinen Leerzustand");
      assert.equal(win.document.querySelector(`[data-cal-agenda-day="${EVENT_DAY}"]`), null);
      await click(buttonWith(deMessages["calendar.today"]));
      assert.equal(heading(), before);
      assert.ok(win.document.querySelector('[data-cal-agenda-event="timed-1"]'), "die Termine der laufenden Woche fehlen");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: die Agenda zeigt bei leerer Woche einen ehrlichen Leerzustand mit CTA", async () => {
  serverEvents = [];
  try {
    await withMobile(async () => {
      const { root } = await mount();
      try {
        const empty = win.document.querySelector("[data-cal-agenda-empty]");
        assert.ok(empty, "der Leerzustand der Agenda fehlt");
        assert.ok(empty.textContent.includes(deMessages["calendar.agendaEmptyTitle"]));
        assert.ok(empty.textContent.includes(deMessages["calendar.agendaEmptyHint"]));
        const add = empty.querySelector("[data-cal-agenda-add]");
        assert.ok(add, "der CTA im Leerzustand fehlt");
        await click(add);
        assert.ok(byId("calendar-title"), "der CTA oeffnet keinen Termin-Dialog");
        await click(buttonWith(deMessages["calendar.cancel"]));
        assert.equal(win.document.activeElement, add);
      } finally {
        await act(async () => { root.unmount(); });
      }
    });
  } finally {
    serverEvents = EVENTS;
  }
});

test("mobil: Monat, Woche und Tag sind ueber die Reiter erreichbar", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      await showMode("calendar.month");
      assert.equal(tabs()[1].getAttribute("aria-selected"), "true");
      assert.equal(win.document.querySelectorAll("[data-cal-cell]").length, 42);
      await showMode("calendar.week");
      assert.equal(tabs()[2].getAttribute("aria-selected"), "true");
      assert.equal(win.document.querySelectorAll("[data-cal-dayhead]").length, 7);
      await showMode("calendar.day");
      assert.equal(tabs()[3].getAttribute("aria-selected"), "true");
      assert.equal(win.document.querySelectorAll("[data-cal-dayhead]").length, 1);
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

// --------------------------- mobil: kompakte Monatszelle, Bottom-Sheet, Fokus --

test("mobil: Monatszelle zeigt einen Chip und „+1 weitere“, keinen Desktop-Plusknopf", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      await showMode("calendar.month");
      const cell = win.document.querySelector(`[data-cal-cell][data-cal-date="${EVENT_DAY}"]`);
      assert.ok(cell, "die Tageszelle fehlt");
      const chips = [...cell.querySelectorAll("[data-cal-chip]")];
      assert.equal(chips.length, 1, "die schmale Zelle zeigt nicht genau einen Chip");
      assert.ok(chips[0].textContent.includes("Urlaub"), "der erste Chip ist nicht der Ganztagestermin");
      const more = [...cell.querySelectorAll("*")].find(
        (element) => element.children.length === 0 && /^\+\d+ weitere$/.test(element.textContent.trim()),
      );
      assert.ok(more, "der Hinweis „+N weitere\" fehlt");
      assert.equal(more.textContent.trim(), "+1 weitere");
      assert.equal(win.document.querySelectorAll("[data-cal-add]").length, 0, "mobil ist der Desktop-Plusknopf sichtbar");
      assert.equal(cell.style.minHeight, "88px");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: die Tagesuebersicht ist ein Bottom-Sheet und gibt den Fokus an die Zelle zurueck", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      await showMode("calendar.month");
      const cell = win.document.querySelector(`[data-cal-cell][data-cal-date="${EVENT_DAY}"]`);
      const cellButton = cell.querySelector("[data-cal-open-day]");
      cellButton.focus();
      await click(cellButton);

      const panel = sheet();
      assert.ok(panel, "die Tagesuebersicht ging nicht auf");
      assert.equal(panel.getAttribute("aria-modal"), "true");
      assert.equal(panel.getAttribute("data-cal-sheet-layout"), "bottom");
      assert.ok(["0", "0px"].includes(panel.style.bottom), `bottom: ${panel.style.bottom}`);
      assert.equal(panel.style.top, "auto");
      assert.ok(["0", "0px"].includes(panel.style.left), `left: ${panel.style.left}`);
      assert.ok(["0", "0px"].includes(panel.style.right), `right: ${panel.style.right}`);
      assert.equal(panel.style.transform, "none");
      assert.equal(panel.style.translate, "none", "Tailwind-translate verschiebt das Bottom-Sheet (D02)");
      assert.equal(panel.style.width, "100%");
      assert.equal(panel.style.maxWidth, "none");
      assert.equal(panel.style.borderRadius, "16px 16px 0 0");
      assert.equal(panel.style.maxHeight, "86dvh");

      const rows = [...panel.querySelectorAll("[data-cal-sheet-row]")];
      assert.deepEqual(rows.map((row) => row.getAttribute("data-cal-sheet-row")), ["all-1", "timed-1"]);
      assert.equal(rows[0].style.minHeight, "56px");

      // Zeile -> Dialog -> Abbrechen: der Fokus kehrt zur Tageszelle zurueck,
      // nicht an die im selben Zug entfernte Sheet-Zeile.
      await click(rows[1]);
      assert.equal(byId("calendar-title").value, "Teammeeting");
      await click(buttonWith(deMessages["calendar.cancel"]));
      assert.equal(win.document.activeElement, cellButton, "der Fokus landete nicht wieder auf der Tageszelle");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: der Day-Sheet-CTA oeffnet den Dialog mit dem Tag der Uebersicht; Fokus zur Zelle, nicht zur entfernten CTA", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      await showMode("calendar.month");
      const cell = win.document.querySelector(`[data-cal-cell][data-cal-date="${EVENT_DAY}"]`);
      const cellButton = cell.querySelector("[data-cal-open-day]");
      cellButton.focus();
      await click(cellButton);
      const create = [...sheet().querySelectorAll("button")]
        .find((button) => button.textContent.trim() === deMessages["calendar.addEvent"]);
      await click(create);
      assert.ok(byId("calendar-title"), "der Termin-Dialog ging nicht auf");
      assert.equal(focusField("date", "start").textContent.trim(), formatDay(EVENT_DAY));
      assert.equal(sheet(), null, "das Sheet blieb hinter dem Dialog offen");
      await click(buttonWith(deMessages["calendar.cancel"]));
      assert.equal(win.document.activeElement, cellButton, "der Fokus haengt an der entfernten Sheet-CTA");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

// --------------------------------------- breit: Plusknopf, CSS, Fokus-Rueckgabe --

test("breit: jede Monatszelle hat einen Plusknopf, sichtbar nur bei Hover/Fokus, mobil ausgeblendet", async () => {
  const css = await readFile(new URL("./calendar.module.css", import.meta.url), "utf8");
  assert.match(css, /\.cell:focus-within \.add/);
  assert.match(css, /\.cell:hover \.add/);
  assert.match(css, /\.cell \.add:focus-visible/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*?\.cell \.add\s*\{[\s\S]*?display:\s*none/);

  const { root } = await mount();
  try {
    assert.deepEqual(tabs().map((tab) => tab.textContent.trim()), ["Monat", "Woche", "Tag"]);
    assert.equal(win.document.querySelectorAll("[data-cal-add]").length, 42);
    const add = win.document.querySelector(`[data-cal-add="${EVENT_DAY}"]`);
    assert.ok(add, "der Plusknopf der Zelle fehlt");
    assert.ok(add.getAttribute("aria-label").includes(formatDay(EVENT_DAY)));
    await click(add);
    assert.equal(sheet(), null, "der Plusknopf oeffnet faelschlich die Tagesuebersicht");
    assert.ok(byId("calendar-title"), "der Plusknopf oeffnet keinen Termin-Dialog");
    assert.equal(focusField("date", "start").textContent.trim(), formatDay(EVENT_DAY));
    await click(buttonWith(deMessages["calendar.cancel"]));
    assert.equal(win.document.activeElement, add, "der Fokus kehrt nicht an den Plusknopf zurueck");
  } finally {
    await act(async () => { root.unmount(); });
  }
});

test("breit: der Toolbar-Knopf „Neuer Termin“ gibt den Fokus nach Abbrechen an sich zurueck", async () => {
  const { root } = await mount();
  try {
    const newButton = buttonWith(deMessages["calendar.newEvent"]);
    assert.ok(newButton, "der Toolbar-Knopf fehlt");
    await click(newButton);
    assert.ok(byId("calendar-title"), "der Termin-Dialog ging nicht auf");
    assert.equal(win.document.querySelector("[data-cal-event-dialog]").getAttribute("aria-modal"), "true");
    await click(buttonWith(deMessages["calendar.cancel"]));
    assert.equal(win.document.activeElement, newButton, "der Fokus kehrt nicht an den Toolbar-Knopf zurueck");
  } finally {
    await act(async () => { root.unmount(); });
  }
});

// -------------------------------------------- mobil: 22-px-Raster & Wochenkopf --

test("mobil: 15-Minuten-Termine sind 22 px hoch, das Raster 2112 px, der Wochenkopf bricht um", async () => {
  const shortEvent = {
    id: "short-1",
    title: "Kurz",
    description: undefined,
    location: undefined,
    start: `${EVENT_DAY}T09:00`,
    end: `${EVENT_DAY}T09:15`,
    allDay: false,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
  serverEvents = [...EVENTS, shortEvent];
  try {
    await withMobile(async () => {
      const { root } = await mount();
      try {
        await showMode("calendar.week");

        const heading = win.document.querySelector("[data-cal-root] h1");
        assert.equal(heading.textContent.trim(), formatGermanWeekRange(EVENT_DAY));
        assert.equal(heading.style.whiteSpace, "normal", "der Wochenkopf bleibt einzeilig abgeschnitten");
        assert.equal(heading.style.overflowWrap, "anywhere");
        assert.equal(heading.style.textOverflow, "");

        const hourGrid = [...win.document.querySelectorAll("div")]
          .find((d) => d.style.gridTemplateColumns?.startsWith("28px repeat(") && d.style.minHeight);
        assert.equal(hourGrid.style.minHeight, "2112px", "das Raster ist nicht 24 x 88 px hoch");
        assert.equal(hourGrid.parentElement.style.minWidth, "760px", "die schmale Woche hat nicht 760 px Innenbreite");

        const shortBlock = [...win.document.querySelectorAll("[title]")]
          .find((element) => element.getAttribute("title") === "Kurz · 09:00–09:15");
        assert.ok(shortBlock, "der 15-Minuten-Block fehlt");
        assert.equal(shortBlock.style.minHeight, "22px", "ein 15-Minuten-Termin ist keine 22 px hoch");
        assert.equal(shortBlock.style.height, "22px");
        assert.equal(shortBlock.style.top, "792px");
        assert.equal(shortBlock.style.background, "var(--chip-accent-bg)");
        assert.equal(shortBlock.style.borderLeft, "", "der Zeitblock traegt keine linke Klammer mehr");
        const shortDot = shortBlock.querySelector('[data-cal-color-dot="true"]');
        assert.ok(shortDot, "die Farbscheibe des Zeitblocks fehlt");
        assert.equal(shortDot.style.background, "var(--chip-accent-bar)");

        const longBlock = [...win.document.querySelectorAll("[title]")]
          .find((element) => element.getAttribute("title") === "Teammeeting · 15:00–16:30");
        assert.ok(longBlock, "der 90-Minuten-Block fehlt");
        assert.equal(longBlock.style.height, "132px");
        assert.equal(longBlock.style.top, "1320px");
        assert.equal(longBlock.style.minHeight, "22px");
      } finally {
        await act(async () => { root.unmount(); });
      }
    });
  } finally {
    serverEvents = EVENTS;
  }
});

test("mobil: Datum- und Zeitwaehler bieten 44-px-Ziele und der Fokus kehrt bis zur Agenda zurueck", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      const add = win.document.querySelector("[data-cal-agenda-add]");
      await click(add);

      // Datumswaehler
      await click(focusField("date", "start"));
      const datePicker = win.document.querySelector('[data-date-picker="true"]');
      assert.ok(datePicker, "der Datumswaehler ging nicht auf");
      assert.equal(datePicker.querySelector("[data-picker-previous]").style.width, "44px");
      assert.equal(datePicker.querySelector("[data-picker-previous]").style.height, "44px");
      assert.equal(datePicker.querySelector("[data-picker-next]").style.width, "44px");
      assert.equal(datePicker.querySelector("[data-picker-text-toggle]").style.width, "44px");
      const dateButtons = [...datePicker.querySelectorAll("button")];
      const day = dateButtons.find((button) => /^\d+$/.test(button.textContent.trim()));
      assert.ok(day, "die Tagesknoepfe fehlen");
      assert.equal(day.style.minHeight, "44px", "ein Tag im Datumswaehler ist mobil kein 44-px-Ziel");
      const dateCancel = dateButtons.find((button) => button.textContent.trim() === deMessages["common.cancel"]);
      assert.equal(dateCancel.style.height, "44px");
      const dateOk = dateButtons.find((button) => button.textContent.trim() === deMessages["common.ok"]);
      assert.equal(dateOk.style.height, "44px");
      await click(dateCancel);
      assert.equal(win.document.querySelector('[data-date-picker="true"]'), null);

      // Zeitwaehler
      await click(focusField("time", "start"));
      const timePicker = win.document.querySelector('[data-time-picker="true"]');
      assert.ok(timePicker, "der Zeitwaehler ging nicht auf");
      assert.equal(timePicker.querySelector("[data-picker-text-toggle]").style.width, "44px");
      assert.equal(timePicker.querySelector("[data-picker-text-toggle]").style.height, "44px");
      const timeValue = timePicker.querySelector("[data-picker-value]");
      assert.ok(timeValue, "die Ziffernknoepfe des Zeitwaehlers fehlen");
      assert.equal(timeValue.style.minWidth, "44px");
      assert.equal(timeValue.style.minHeight, "44px");
      const timeButtons = [...timePicker.querySelectorAll("button")];
      assert.equal(timeButtons.find((button) => button.textContent.trim() === deMessages["common.cancel"]).style.height, "44px");
      assert.equal(timeButtons.find((button) => button.textContent.trim() === deMessages["common.ok"]).style.height, "44px");
      const escape = new win.Event("keydown", { bubbles: true, cancelable: true });
      Object.defineProperty(escape, "key", { value: "Escape" });
      await act(async () => { timePicker.dispatchEvent(escape); });
      await settle();
      assert.equal(win.document.querySelector('[data-time-picker="true"]'), null, "Escape schliesst den Zeitwaehler nicht");

      await click(buttonWith(deMessages["calendar.cancel"]));
      assert.equal(byId("calendar-title"), null);
      assert.equal(win.document.activeElement, add, "der Fokus kehrt nach den Waehlern nicht an den Agenda-Knopf zurueck");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});

test("mobil: Escape schliesst den Termin-Dialog und der Fokus kehrt an den Ausloeser zurueck", async () => {
  await withMobile(async () => {
    const { root } = await mount();
    try {
      const add = win.document.querySelector("[data-cal-agenda-add]");
      await click(add);
      const dialog = win.document.querySelector("[data-cal-event-dialog]");
      assert.ok(dialog, "der Termin-Dialog ging nicht auf");
      const escape = new win.Event("keydown", { bubbles: true, cancelable: true });
      Object.defineProperty(escape, "key", { value: "Escape" });
      await act(async () => { dialog.dispatchEvent(escape); });
      await settle();
      assert.equal(byId("calendar-title"), null, "Escape schliesst den Dialog nicht");
      assert.equal(win.document.activeElement, add, "Escape gibt den Fokus nicht an den Ausloeser zurueck");
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});
