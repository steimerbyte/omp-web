/**
 * Deutsche Klartext-Beschreibung fuer Cron-Ausdruecke.
 *
 * Rein und ohne Locale-Abhaengigkeit: die Aufgabenkarte zeigt den Satz neben
 * dem Roh-Cron. Ungueltige Ausdruecke fallen auf den getrimmten Eingabetext
 * zurueck, statt einen Zeitplan zu erfinden.
 */
import { parseSchedule } from "./schedule";

const WEEKDAYS = [
  "sonntags",
  "montags",
  "dienstags",
  "mittwochs",
  "donnerstags",
  "freitags",
  "samstags",
] as const;

/** Montag zuerst, wie im deutschen Kalender. */
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
] as const;

type TimePhrase = { kind: "recurring" | "clock"; text: string };

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function clock(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`;
}

function capitalize(text: string): string {
  return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}

function joinGermanList(items: readonly string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} und ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} und ${items[items.length - 1]}`;
}

/** Die konkreten Werte eines Feldes (inkl. `*`, Schritten, Bereichen, Listen). */
function expandField(raw: string, min: number, max: number): number[] {
  const values = new Set<number>();
  for (const token of raw.split(",")) {
    if (token === "*") {
      for (let value = min; value <= max; value += 1) values.add(value);
      continue;
    }
    const starStep = /^\*\/(\d+)$/.exec(token);
    if (starStep) {
      const step = Number(starStep[1]);
      if (step > 0) for (let value = min; value <= max; value += step) values.add(value);
      continue;
    }
    const rangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(token);
    if (rangeStep) {
      const start = Number(rangeStep[1]);
      const end = Number(rangeStep[2]);
      const step = Number(rangeStep[3]);
      if (step > 0) for (let value = start; value <= end; value += step) values.add(value);
      continue;
    }
    const range = /^(\d+)-(\d+)$/.exec(token);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      for (let value = start; value <= end; value += 1) values.add(value);
      continue;
    }
    if (/^\d+$/.test(token)) values.add(Number(token));
  }
  return [...values].filter((value) => value >= min && value <= max).sort((a, b) => a - b);
}

function describeWeekday(dow: string): string {
  if (dow === "*") return "Täglich";
  if (dow === "1-5") return "Werktags";

  const selected = new Set(expandField(dow, 0, 7).map((value) => value % 7));
  if (selected.size === 7) return "Täglich";
  if (selected.size === 5 && [1, 2, 3, 4, 5].every((day) => selected.has(day))) return "Werktags";
  if (selected.size === 2 && selected.has(0) && selected.has(6)) return "Am Wochenende";

  const range = /^(\d+)-(\d+)$/.exec(dow);
  if (range) {
    const start = Number(range[1]) % 7;
    const end = Number(range[2]) % 7;
    return `${capitalize(WEEKDAYS[start])} bis ${WEEKDAYS[end]}`;
  }

  const ordered = WEEKDAY_ORDER.filter((day) => selected.has(day));
  return capitalize(joinGermanList(ordered.map((day) => WEEKDAYS[day])));
}

function describeDayOfMonth(dom: string): string {
  const step = /^\*\/(\d+)$/.exec(dom);
  if (step) {
    const days = Number(step[1]);
    return days <= 1 ? "jeden Tag" : `alle ${days} Tage`;
  }
  const range = /^(\d+)-(\d+)$/.exec(dom);
  if (range) return `am ${Number(range[1])}. bis ${Number(range[2])}.`;
  const rangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(dom);
  if (rangeStep) {
    return `alle ${Number(rangeStep[3])} Tage vom ${Number(rangeStep[1])}. bis ${Number(rangeStep[2])}.`;
  }
  const days = expandField(dom, 1, 31);
  if (days.length === 0) return `am ${dom}`;
  return `am ${joinGermanList(days.map((day) => `${day}.`))}`;
}

function describeMonths(month: string): string {
  if (month === "*") return "";
  const step = /^\*\/(\d+)$/.exec(month);
  if (step) {
    const months = Number(step[1]);
    return months <= 1 ? "" : ` alle ${months} Monate`;
  }
  const range = /^(\d+)-(\d+)$/.exec(month);
  if (range) {
    return ` von ${MONTHS[Number(range[1]) - 1]} bis ${MONTHS[Number(range[2]) - 1]}`;
  }
  const rangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(month);
  if (rangeStep) {
    return ` alle ${Number(rangeStep[3])} Monate von ${MONTHS[Number(rangeStep[1]) - 1]} bis ${MONTHS[Number(rangeStep[2]) - 1]}`;
  }
  const months = expandField(month, 1, 12).map((value) => MONTHS[value - 1]);
  return months.length === 0 ? "" : ` im ${joinGermanList(months)}`;
}

function describeDayBase(dom: string, dow: string): string {
  if (dom === "*" && dow === "*") return "Täglich";
  if (dom === "*") return describeWeekday(dow);
  const domPhrase = describeDayOfMonth(dom);
  if (dow === "*") return `Monatlich ${domPhrase}`;
  const weekdayPhrase = describeWeekday(dow);
  return `${capitalize(domPhrase)} oder ${weekdayPhrase[0].toLowerCase()}${weekdayPhrase.slice(1)}`;
}

function describeMinutePart(raw: string, minutes: readonly number[]): string {
  if (/^\d+$/.test(raw)) return `zur Minute ${Number(raw)}`;
  const step = /^\*\/(\d+)$/.exec(raw);
  if (step) return Number(step[1]) <= 1 ? "jede Minute" : `alle ${Number(step[1])} Minuten`;
  const range = /^(\d+)-(\d+)$/.exec(raw);
  if (range) return `von Minute ${Number(range[1])} bis ${Number(range[2])}`;
  const rangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(raw);
  if (rangeStep) {
    return `alle ${Number(rangeStep[3])} Minuten von ${Number(rangeStep[1])} bis ${Number(rangeStep[2])}`;
  }
  return `zu den Minuten ${joinGermanList(minutes.map((minute) => String(minute)))}`;
}

function describeHourPart(raw: string, hours: readonly number[]): string {
  if (/^\d+$/.test(raw)) return `in Stunde ${pad2(Number(raw))}`;
  const step = /^\*\/(\d+)$/.exec(raw);
  if (step) return Number(step[1]) <= 1 ? "jede Stunde" : `alle ${Number(step[1])} Stunden`;
  const range = /^(\d+)-(\d+)$/.exec(raw);
  if (range) return `zwischen ${clock(Number(range[1]), 0)} und ${clock(Number(range[2]), 59)}`;
  const rangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(raw);
  if (rangeStep) {
    return `alle ${Number(rangeStep[3])} Stunden zwischen ${clock(Number(rangeStep[1]), 0)} und ${clock(Number(rangeStep[2]), 59)}`;
  }
  return `in den Stunden ${joinGermanList(hours.map((hour) => pad2(hour)))}`;
}

function describeTime(minute: string, hour: string): TimePhrase {
  if (minute === "*" && hour === "*") return { kind: "recurring", text: "jede Minute" };

  const minuteStep = /^\*\/(\d+)$/.exec(minute);
  if (minuteStep && hour === "*") {
    const step = Number(minuteStep[1]);
    return { kind: "recurring", text: step <= 1 ? "jede Minute" : `alle ${step} Minuten` };
  }

  if (hour === "*") {
    if (/^\d+$/.test(minute)) {
      const value = Number(minute);
      return { kind: "recurring", text: value === 0 ? "stündlich" : `stündlich zur Minute ${value}` };
    }
    const range = /^(\d+)-(\d+)$/.exec(minute);
    if (range) {
      return {
        kind: "recurring",
        text: `jede Stunde von Minute ${Number(range[1])} bis ${Number(range[2])}`,
      };
    }
    const rangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(minute);
    if (rangeStep) {
      return {
        kind: "recurring",
        text: `jede Stunde alle ${Number(rangeStep[3])} Minuten von ${Number(rangeStep[1])} bis ${Number(rangeStep[2])}`,
      };
    }
    const minutes = expandField(minute, 0, 59);
    return {
      kind: "recurring",
      text: `jede Stunde zu den Minuten ${joinGermanList(minutes.map((value) => String(value)))}`,
    };
  }

  const hourStep = /^\*\/(\d+)$/.exec(hour);
  if (hourStep) {
    const step = Number(hourStep[1]);
    if (step <= 1) return describeTime(minute, "*");
    const minutes = /^\d+$/.test(minute) ? [Number(minute)] : expandField(minute, 0, 59);
    if (minutes.length === 1) {
      return {
        kind: "recurring",
        text: minutes[0] === 0 ? `alle ${step} Stunden` : `alle ${step} Stunden zur Minute ${minutes[0]}`,
      };
    }
    return {
      kind: "recurring",
      text: `alle ${step} Stunden zu den Minuten ${joinGermanList(minutes.map((value) => String(value)))}`,
    };
  }

  const singleMinute = /^\d+$/.test(minute) ? Number(minute) : null;
  const hourRange = /^(\d+)-(\d+)$/.exec(hour);
  if (singleMinute !== null && hourRange) {
    const stem = singleMinute === 0 ? "stündlich" : `stündlich zur Minute ${singleMinute}`;
    return {
      kind: "clock",
      text: `${stem} zwischen ${clock(Number(hourRange[1]), singleMinute)} und ${clock(Number(hourRange[2]), singleMinute)}`,
    };
  }
  const hourRangeStep = /^(\d+)-(\d+)\/(\d+)$/.exec(hour);
  if (singleMinute !== null && hourRangeStep) {
    const step = Number(hourRangeStep[3]);
    const stem = singleMinute === 0 ? `alle ${step} Stunden` : `alle ${step} Stunden zur Minute ${singleMinute}`;
    return {
      kind: "clock",
      text: `${stem} zwischen ${clock(Number(hourRangeStep[1]), singleMinute)} und ${clock(Number(hourRangeStep[2]), singleMinute)}`,
    };
  }

  if (minute === "*") {
    const hours = expandField(hour, 0, 23);
    if (hours.length === 1) {
      return { kind: "recurring", text: `jede Minute in Stunde ${pad2(hours[0])}` };
    }
    if (hourRange) {
      return {
        kind: "recurring",
        text: `jede Minute zwischen ${clock(Number(hourRange[1]), 0)} und ${clock(Number(hourRange[2]), 59)}`,
      };
    }
    return {
      kind: "recurring",
      text: `jede Minute in den Stunden ${joinGermanList(hours.map((value) => pad2(value)))}`,
    };
  }

  const minutes = expandField(minute, 0, 59);
  const hours = expandField(hour, 0, 23);
  const total = minutes.length * hours.length;
  if (total > 0 && total <= 8) {
    const times: string[] = [];
    for (const h of hours) {
      for (const m of minutes) times.push(clock(h, m));
    }
    return { kind: "clock", text: `um ${joinGermanList(times)}` };
  }
  return {
    kind: "clock",
    text: `${describeMinutePart(minute, minutes)} ${describeHourPart(hour, hours)}`,
  };
}

/**
 * Wandelt einen Cron-Ausdruck in einen deutschen Klartext-Satz um
 * (z. B. `0 7 * * 1-5` → `Werktags um 07:00`). Ungueltige Ausdruecke bleiben
 * als getrimmter Rohtext stehen.
 */
export function formatSchedule(cron: string): string {
  if (typeof cron !== "string") return "";
  let expression: string;
  try {
    expression = parseSchedule(cron).expression;
  } catch {
    return cron.trim();
  }
  const [minute, hour, dom, month, dow] = expression
    .split(" ")
    .map((field) => (field === "*/1" ? "*" : field));
  const dayBase = describeDayBase(dom, dow);
  const monthSuffix = describeMonths(month);
  const time = describeTime(minute, hour);
  if (time.kind === "recurring") {
    if (dayBase === "Täglich") return `${capitalize(time.text)}${monthSuffix}`;
    return `${dayBase} ${time.text}${monthSuffix}`;
  }
  return `${dayBase}${monthSuffix} ${time.text}`;
}
