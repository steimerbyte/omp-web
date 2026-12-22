import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { root: process.cwd() });
const {
  HOUR_HEIGHT,
  MINUTE_HEIGHT,
  MINUTES_PER_DAY,
  eventDaySpan,
  eventDurationMinutes,
  eventSegmentForDay,
  eventSpansDay,
  eventsForDay,
  moveEventToDay,
  moveEventToSlot,
  shiftMonth,
  todayDateString,
  waferCenterFor,
} = await jiti.import("@/components/calendar/calendar-model.ts");

/** Ein Termin mit Uhrzeit. */
function timed(overrides = {}) {
  return {
    id: "evt-1",
    title: "Teammeeting",
    start: "2026-03-14T15:00",
    end: "2026-03-14T16:00",
    allDay: false,
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-03-01T09:00:00.000Z",
    ...overrides,
  };
}

/** Ein Ganztagestermin. */
function allDay(overrides = {}) {
  return timed({ allDay: true, start: "2026-03-14", end: "2026-03-14", ...overrides });
}

// --- Das Raster ---------------------------------------------------------------

test("the hour scale has the documented size", () => {
  // Der Wert bestimmt, wie hoch ein Tag in der Wochenansicht ist. Er steht
  // in einer Konstante, weil er an zwei Stellen gebraucht wird — und der
  // Test haelt die Zahl fest, damit sie nicht stillschweigend wandert.
  // 15 Minuten sind 22 Pixel hoch: die kuerzeste lesbare Terminhoehe im
  // Stundenraster (MD5).
  assert.equal(MINUTE_HEIGHT, 22 / 15);
  assert.equal(HOUR_HEIGHT, 88);
  assert.equal(MINUTE_HEIGHT * 15, 22);
  assert.equal(MINUTES_PER_DAY, 1440);
});

// --- Die Monatsnavigation -------------------------------------------------------

test("shifting a month moves to the first of the neighbouring month", () => {
  assert.equal(shiftMonth("2026-03-14", 1), "2026-04-01");
  assert.equal(shiftMonth("2026-03-14", -1), "2026-02-01");
  assert.equal(shiftMonth("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftMonth("2026-01-01", -1), "2025-12-01");
});

test("shifting a month works from the first as well", () => {
  assert.equal(shiftMonth("2026-03-01", 1), "2026-04-01");
  assert.equal(shiftMonth("2026-03-01", -1), "2026-02-01");
});

test("today is the local day, not the UTC day", () => {
  const today = todayDateString();
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  // Der heutige Tag muss der lokale sein. `toISOString()` rechnet in UTC und
  // waere in Mitteleuropa nach 22 Uhr der Vortag.
  const now = new Date();
  assert.equal(today.slice(0, 4), String(now.getFullYear()));
  assert.equal(Number(today.slice(5, 7)), now.getMonth() + 1);
  assert.equal(Number(today.slice(8, 10)), now.getDate());
});

// --- Die Position des Kalender-Wafers --------------------------------------------

test("the wafer center is the middle of today relative to the calendar container", () => {
  const container = { left: 100, top: 40, width: 900, height: 700 };
  // Eine Zelle irgendwo im Raster, nicht in der ersten Zeile.
  const today = { left: 460, top: 240, width: 120, height: 96 };
  assert.deepEqual(waferCenterFor(container, today), { x: 420, y: 248 });
});

test("the wafer center depends only on the offset between container and today", () => {
  const container = { left: -30, top: -120, width: 800, height: 600 };
  const today = { left: 5, top: 42, width: 100, height: 80 };
  const expected = { x: 5 + 50 - (-30), y: 42 + 40 - (-120) };
  assert.deepEqual(waferCenterFor(container, today), expected);
  // Ein Seiten- oder Fensterversatz verschiebt beide Rechtecke gleich: die
  // relative Mitte bleibt dieselbe.
  const shiftedContainer = { ...container, left: 170, top: -20 };
  const shiftedToday = { ...today, left: 205, top: 142 };
  assert.deepEqual(waferCenterFor(shiftedContainer, shiftedToday), expected);
});

test("the wafer center stays on the cell edge instead of clamping to the container", () => {
  // Heute liegt in der fuehrenden Randzelle des Monatsrasters: der Mittelpunkt
  // darf am Rand (oder davor) liegen, damit der Schein wirklich am Tag sitzt.
  const container = { left: 20, top: 10, width: 960, height: 720 };
  const edge = { left: 20, top: 10, width: 137, height: 120 };
  assert.deepEqual(waferCenterFor(container, edge), { x: 68.5, y: 60 });
});

test("the container's own scroll offset is added so the absolute wafer stays on the visual today", () => {
  // Der Wafer sitzt absolut im Scroll-Inhalt des Containers und wandert mit
  // dessen Scrollposition; die Container-Koordinate muss sie deshalb enthalten.
  const container = { left: 0, top: 44, width: 390, height: 800 };
  const today = { left: 168.84375, top: 426.65625, width: 55.71875, height: 104.34375 };
  const base = waferCenterFor(container, today);
  assert.deepEqual(
    waferCenterFor(container, today, { left: 54, top: 12 }),
    { x: base.x + 54, y: base.y + 12 },
  );
});

test("the wafer center is null when today is not rendered or has no box", () => {
  const container = { left: 0, top: 0, width: 800, height: 600 };
  assert.equal(waferCenterFor(container, null), null);
  // Ein Element ohne Layout (0×0, etwa display:none) ist keine Position.
  assert.equal(waferCenterFor(container, { left: 10, top: 10, width: 0, height: 50 }), null);
  assert.equal(waferCenterFor(container, { left: 10, top: 10, width: 50, height: 0 }), null);
  // Auch ein Container ohne Flaeche hat kein Zentrum.
  assert.equal(waferCenterFor({ left: 0, top: 0, width: 0, height: 0 }, { left: 10, top: 10, width: 50, height: 50 }), null);
});

// --- Die Tage eines Termins -------------------------------------------------------

test("an all-day event spans its days inclusive", () => {
  const event = allDay({ start: "2026-03-14", end: "2026-03-16" });
  assert.deepEqual(eventDaySpan(event), { start: "2026-03-14", end: "2026-03-16" });
  assert.equal(eventSpansDay(event, "2026-03-15"), true);
  assert.equal(eventSpansDay(event, "2026-03-17"), false);
});

test("an event ending at midnight ends on the previous day", () => {
  // Ein Termin von 22:00 bis 00:00 endet am *Anfang* des zweiten Tages. Der
  // zweite Tag gehoert also nicht mehr zum Termin — sonst stuende er in der
  // Monatsansicht einen Tag zu lang.
  const event = timed({ start: "2026-03-14T22:00", end: "2026-03-15T00:00" });
  assert.deepEqual(eventDaySpan(event), { start: "2026-03-14", end: "2026-03-14" });
  assert.equal(eventSpansDay(event, "2026-03-15"), false);
});

test("an event crossing midnight without ending at zero spans both days", () => {
  const event = timed({ start: "2026-03-14T23:00", end: "2026-03-15T00:30" });
  assert.deepEqual(eventDaySpan(event), { start: "2026-03-14", end: "2026-03-15" });
  assert.equal(eventSpansDay(event, "2026-03-15"), true);
});

// --- Die Position im Stundenraster ----------------------------------------------------

test("a timed event is placed by its minutes from midnight", () => {
  const segment = eventSegmentForDay(timed({ start: "2026-03-14T15:00", end: "2026-03-14T16:30" }), "2026-03-14");
  assert.equal(segment.top, 900);
  assert.equal(segment.height, 90);
});

test("an all-day event has no segment in the hour grid", () => {
  assert.equal(eventSegmentForDay(allDay(), "2026-03-14"), null);
});

test("an event crossing midnight is split at midnight", () => {
  const event = timed({ start: "2026-03-14T23:00", end: "2026-03-15T00:30" });
  const first = eventSegmentForDay(event, "2026-03-14");
  assert.equal(first.top, 1380);
  assert.equal(first.height, 60);
  // Im zweiten Tag beginnt der Termin um 00:00 und endet um 00:30.
  const second = eventSegmentForDay(event, "2026-03-15");
  assert.equal(second.top, 0);
  assert.equal(second.height, 30);
});

test("an event on another day has no segment", () => {
  assert.equal(eventSegmentForDay(timed(), "2026-03-15"), null);
});

// --- Die Dauer -------------------------------------------------------------------------

test("the duration of a timed event is its real span", () => {
  assert.equal(eventDurationMinutes(timed({ start: "2026-03-14T15:00", end: "2026-03-14T16:30" })), 90);
});

test("the duration of an event crossing midnight counts the whole span", () => {
  const event = timed({ start: "2026-03-14T23:00", end: "2026-03-15T00:30" });
  assert.equal(eventDurationMinutes(event), 90);
});

test("the duration of an all-day event counts its days", () => {
  assert.equal(eventDurationMinutes(allDay({ start: "2026-03-14", end: "2026-03-14" })), MINUTES_PER_DAY);
  assert.equal(eventDurationMinutes(allDay({ start: "2026-03-14", end: "2026-03-16" })), MINUTES_PER_DAY * 3);
});

// --- Das Verschieben ---------------------------------------------------------------------

test("moving a timed event to another day keeps its time of day", () => {
  const moved = moveEventToDay(timed(), "2026-03-16");
  assert.equal(moved.start, "2026-03-16T15:00");
  assert.equal(moved.end, "2026-03-16T16:00");
  assert.equal(moved.allDay, false);
});

test("moving an all-day event keeps its number of days", () => {
  const moved = moveEventToDay(allDay({ start: "2026-03-14", end: "2026-03-16" }), "2026-04-01");
  assert.equal(moved.start, "2026-04-01");
  assert.equal(moved.end, "2026-04-03");
  assert.equal(moved.allDay, true);
});

test("moving a timed event to a slot keeps its duration", () => {
  // Ein Termin, der eine Stunde dauert, dauert nach dem Verschieben immer
  // noch eine Stunde. Waere die Laenge nicht erhalten, wuerde der Nutzer
  // seine eigene Aenderung nicht bemerken.
  const moved = moveEventToSlot(timed(), "2026-03-16", 10 * 60);
  assert.equal(moved.start, "2026-03-16T10:00");
  assert.equal(moved.end, "2026-03-16T11:00");
  assert.equal(moved.allDay, false);
});

test("moving an event to a slot near midnight ends on the next day", () => {
  const event = timed({ start: "2026-03-14T15:00", end: "2026-03-14T16:00" });
  const moved = moveEventToSlot(event, "2026-03-16", 23 * 60 + 30);
  assert.equal(moved.start, "2026-03-16T23:30");
  // Die Stunde laeuft ueber die Mitternacht — das Ende liegt am Folgetag.
  assert.equal(moved.end, "2026-03-17T00:30");
});

test("moving an all-day event to a slot turns it into a timed event", () => {
  const moved = moveEventToSlot(allDay(), "2026-03-16", 9 * 60);
  assert.equal(moved.start, "2026-03-16T09:00");
  assert.equal(moved.end, "2026-03-16T10:00");
  assert.equal(moved.allDay, false);
});

// --- Die Tagesuebersicht ---------------------------------------------------------------

test("the overview of a day holds every event that touches it, sorted by its start", () => {
  const events = [
    timed({ id: "late", start: "2026-03-14T17:00", end: "2026-03-14T18:00" }),
    allDay({ id: "holiday", start: "2026-03-14", end: "2026-03-14" }),
    timed({ id: "early", start: "2026-03-14T09:00", end: "2026-03-14T09:30" }),
    timed({ id: "other-day", start: "2026-03-15T09:00", end: "2026-03-15T09:30" }),
    // Ueber Mitternacht: gehoert zu beiden Tagen, steht an beiden mit seinem
    // eigenen Beginn — hier also vor dem 09:00-Termin und sogar vor dem
    // Ganztagestermin, weil sein Datum das fruehere ist.
    timed({ id: "overnight", start: "2026-03-13T23:00", end: "2026-03-14T01:00" }),
  ];
  // „Ganztags zuerst" ist keine eigene Regel: ein Ganztagestermin traegt
  // `2026-03-14`, ein Termin mit Uhrzeit `2026-03-14T15:00`, und das kuerzere
  // Datum ist das kleinere.
  assert.deepEqual(
    eventsForDay(events, "2026-03-14").map((event) => event.id),
    ["overnight", "holiday", "early", "late"],
    "die Tagesuebersicht sortiert nicht nach Beginn",
  );
  assert.deepEqual(eventsForDay(events, "2026-03-15").map((event) => event.id), ["other-day"]);
  assert.deepEqual(eventsForDay(events, "2026-03-16"), []);
});

test("a multi-day event appears on every day it spans", () => {
  const trip = allDay({ id: "trip", start: "2026-03-14", end: "2026-03-16" });
  assert.deepEqual(
    ["2026-03-13", "2026-03-14", "2026-03-15", "2026-03-16", "2026-03-17"].flatMap((day) =>
      eventsForDay([trip], day).map(() => day),
    ),
    ["2026-03-14", "2026-03-15", "2026-03-16"],
  );
});
