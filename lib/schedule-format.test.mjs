import assert from "node:assert/strict";
import test from "node:test";

/**
 * Die deutsche Klartext-Beschreibung des Cron-Ausdrucks.
 *
 * Sie steht neben dem Roh-Cron auf der Aufgabenkarte. Die Tests halten die
 * Beispiele aus dem Noctalia-Konzept fest und decken die Cron-Formen ab, die
 * der Parser akzeptiert: `*`, Schritte, Listen, Bereiche, Wochentage, Monate
 * und Tag-des-Monats.
 */

async function loadSubject() {
  return import("./schedule-format.ts");
}

test("formats the reference examples and every preset shape", async () => {
  const { formatSchedule } = await loadSubject();

  assert.equal(formatSchedule("0 7 * * 1-5"), "Werktags um 07:00");
  assert.equal(formatSchedule("0 8 * * 1"), "Montags um 08:00");
  assert.equal(formatSchedule("0 6 1 * *"), "Monatlich am 1. um 06:00");
  assert.equal(formatSchedule("0 8 * * *"), "Täglich um 08:00");
  assert.equal(formatSchedule("0 * * * *"), "Stündlich");
  assert.equal(formatSchedule("*/15 * * * *"), "Alle 15 Minuten");
  assert.equal(formatSchedule(" 0 8 * * 1-5 "), "Werktags um 08:00");
});

test("covers wildcards, steps and minute/hour shapes", async () => {
  const { formatSchedule } = await loadSubject();

  assert.equal(formatSchedule("* * * * *"), "Jede Minute");
  assert.equal(formatSchedule("*/1 * * * *"), "Jede Minute");
  assert.equal(formatSchedule("*/10 * * * *"), "Alle 10 Minuten");
  assert.equal(formatSchedule("15 * * * *"), "Stündlich zur Minute 15");
  assert.equal(formatSchedule("0 */1 * * *"), "Stündlich");
  assert.equal(formatSchedule("0 */2 * * *"), "Alle 2 Stunden");
  assert.equal(formatSchedule("0,30 * * * *"), "Jede Stunde zu den Minuten 0 und 30");
  assert.equal(formatSchedule("0-30 * * * *"), "Jede Stunde von Minute 0 bis 30");
  assert.equal(formatSchedule("0-30/5 * * * *"), "Jede Stunde alle 5 Minuten von 0 bis 30");
  assert.equal(formatSchedule("* 9 * * *"), "Jede Minute in Stunde 09");
  assert.equal(formatSchedule("*/15 9 * * 1-5"), "Werktags um 09:00, 09:15, 09:30 und 09:45");
});

test("covers lists and ranges in hours and minutes", async () => {
  const { formatSchedule } = await loadSubject();

  assert.equal(formatSchedule("0 8,12,18 * * *"), "Täglich um 08:00, 12:00 und 18:00");
  assert.equal(formatSchedule("0 8-18 * * *"), "Täglich stündlich zwischen 08:00 und 18:00");
  assert.equal(formatSchedule("0 8-18/2 * * *"), "Täglich alle 2 Stunden zwischen 08:00 und 18:00");
  assert.equal(formatSchedule("0-30 9 * * *"), "Täglich von Minute 0 bis 30 in Stunde 09");
  assert.equal(formatSchedule("*/5 9-17 * * 1-5"), "Werktags alle 5 Minuten zwischen 09:00 und 17:59");
});

test("covers weekdays, lists, ranges and weekends", async () => {
  const { formatSchedule } = await loadSubject();

  assert.equal(formatSchedule("0 8 * * 0"), "Sonntags um 08:00");
  assert.equal(formatSchedule("0 8 * * 7"), "Sonntags um 08:00");
  assert.equal(formatSchedule("0 9 * * 1,3,5"), "Montags, mittwochs und freitags um 09:00");
  assert.equal(formatSchedule("0 9 * * 1-3"), "Montags bis mittwochs um 09:00");
  assert.equal(formatSchedule("0 9 * * 6,0"), "Am Wochenende um 09:00");
  assert.equal(formatSchedule("0 8 * * */2"), "Dienstags, donnerstags, samstags und sonntags um 08:00");
  assert.equal(formatSchedule("0 9 * * 0-6"), "Täglich um 09:00");
  assert.equal(formatSchedule("0 9 * * */1"), "Täglich um 09:00");
});

test("covers day-of-month, months and combined restrictions", async () => {
  const { formatSchedule } = await loadSubject();

  assert.equal(formatSchedule("0 9 1,15 * *"), "Monatlich am 1. und 15. um 09:00");
  assert.equal(formatSchedule("0 9 1-5 * *"), "Monatlich am 1. bis 5. um 09:00");
  assert.equal(formatSchedule("0 9 */10 * *"), "Monatlich alle 10 Tage um 09:00");
  assert.equal(formatSchedule("0 9 13 * 5"), "Am 13. oder freitags um 09:00");
  assert.equal(formatSchedule("0 9 1 * 1"), "Am 1. oder montags um 09:00");
  assert.equal(formatSchedule("0 9 * 1 *"), "Täglich im Januar um 09:00");
  assert.equal(formatSchedule("0 9 * 1,3 *"), "Täglich im Januar und März um 09:00");
  assert.equal(formatSchedule("0 9 * 1-3 *"), "Täglich von Januar bis März um 09:00");
  assert.equal(formatSchedule("0 9 * */3 *"), "Täglich alle 3 Monate um 09:00");
  assert.equal(formatSchedule("0 9 */1 * *"), "Täglich um 09:00");
  assert.equal(formatSchedule("* * * 1 *"), "Jede Minute im Januar");
});

test("covers dense list fallbacks and multi-hour shapes", async () => {
  const { formatSchedule } = await loadSubject();

  // Five listed weekdays take the `.every()` branch rather than the `1-5` shortcut.
  assert.equal(formatSchedule("0 9 * * 1,2,3,4,5"), "Werktags um 09:00");
  // More than eight clock times fall back to the list descriptions.
  assert.equal(
    formatSchedule("1,2,3 1,2,3 * * *"),
    "Täglich zu den Minuten 1, 2 und 3 in den Stunden 01, 02 und 03",
  );
  // An hour step with several minutes lists those minutes.
  assert.equal(
    formatSchedule("*/5 */2 * * *"),
    "Alle 2 Stunden zu den Minuten 0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50 und 55",
  );
  // A wildcard minute across several hours lists those hours.
  assert.equal(formatSchedule("* 1,2,3 * * *"), "Jede Minute in den Stunden 01, 02 und 03");
});

test("falls back to the trimmed raw expression when it does not parse", async () => {
  const { formatSchedule } = await loadSubject();

  assert.equal(formatSchedule("0 8 L * *"), "0 8 L * *");
  assert.equal(formatSchedule("not a cron"), "not a cron");
  assert.equal(formatSchedule(""), "");
  assert.equal(formatSchedule(null), "");
});
