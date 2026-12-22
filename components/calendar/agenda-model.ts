import type { CalendarEvent } from "@/lib/calendar";
import { eventsForDay } from "./calendar-model";

/**
 * Die Terminliste der Agenda: ein Eintrag je Tag, an dem mindestens ein
 * Termin liegt.
 *
 * Die Reihenfolge der Tage kommt vom Aufrufer (die Woche des Ankers, Montag
 * zuerst); innerhalb eines Tages gilt dieselbe Sortierung wie im Raster und
 * in der Tagesuebersicht — Ganztagestermine zuerst, dann nach Beginn.
 */
export interface AgendaGroup {
  date: string;
  events: CalendarEvent[];
}

export function buildAgendaGroups(events: CalendarEvent[], days: string[]): AgendaGroup[] {
  const seen = new Set<string>();
  const groups: AgendaGroup[] = [];
  for (const date of days) {
    if (seen.has(date)) continue;
    seen.add(date);
    const dayEvents = eventsForDay(events, date);
    if (dayEvents.length > 0) groups.push({ date, events: dayEvents });
  }
  return groups;
}

/**
 * Der Tag, mit dem „+ Termin hinzufuegen" in der Agenda vorbelegt wird:
 * heute, wenn heute in der gezeigten Woche liegt, sonst der erste Tag.
 */
export function agendaCreateDate(days: string[], today: string): string {
  if (days.includes(today)) return today;
  return days[0] ?? today;
}
