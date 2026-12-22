"use client";

import { Plus } from "lucide-react";
import { formatGermanLongDate, type CalendarEvent } from "@/lib/calendar";
import { agendaCreateDate, buildAgendaGroups } from "./agenda-model";
import { eventChipPalette, eventColorMarkerStyle } from "./calendar-chip";
import { todayDateString } from "./calendar-model";
import { useCalendarText } from "./useCalendarText";

/**
 * Die mobile Agenda: die Termine der Woche als Tages-Feed.
 *
 * Auf einem schmalen Display ist das Monatsraster ein Kompromiss aus sieben
 * Spalten auf ~390 Pixeln; die Agenda zeigt dieselben Termine in einer
 * lesbaren Liste — nach Tagen gruppiert, mit Tageskopf, Ganztagesterminen
 * zuerst und einem Knopf zum Anlegen. Der Klick auf eine Zeile oeffnet den
 * Termin-Dialog; der Fokus kehrt an die angeklickte Zeile zurueck.
 */
export function CalendarAgenda({
  days,
  events,
  onSelect,
  onCreate,
}: {
  days: string[];
  events: CalendarEvent[];
  onSelect: (event: CalendarEvent, trigger: HTMLElement | null) => void;
  onCreate: (date: string, time: string | null, trigger?: HTMLElement | null) => void;
}) {
  const t = useCalendarText();
  const today = todayDateString();
  const groups = buildAgendaGroups(events, days);
  const createDate = agendaCreateDate(days, today);

  return (
    <div
      data-cal-agenda="true"
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        overscrollBehavior: "contain",
        padding: "14px 16px 24px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      {groups.length === 0 ? (
        <div
          data-cal-agenda-empty="true"
          style={{
            margin: "16px auto",
            maxWidth: 420,
            width: "100%",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            padding: "24px 18px",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-panel)",
            background: "var(--bg-panel)",
            textAlign: "center",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              color: "var(--text)",
            }}
          >
            {t("calendar.agendaEmptyTitle")}
          </h2>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--text-muted)" }}>
            {t("calendar.agendaEmptyHint")}
          </p>
          <button
            type="button"
            data-cal-agenda-add="true"
            onClick={(clickEvent) => onCreate(createDate, null, clickEvent.currentTarget)}
            className="os-btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              marginTop: 4,
              minHeight: 48,
              width: "100%",
              maxWidth: 320,
              padding: "0 16px",
              fontSize: 13,
              fontWeight: 500,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
            {t("calendar.addEvent")}
          </button>
        </div>
      ) : (
        groups.map((group) => (
          <section
            key={group.date}
            data-cal-agenda-day={group.date}
            style={{ display: "flex", flexDirection: "column", gap: 8 }}
          >
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "var(--font-display)",
                  fontSize: 20,
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                  color: "var(--text)",
                }}
              >
                {formatGermanLongDate(group.date)}
              </h2>
              <span
                className="os-num"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  fontWeight: 500,
                  letterSpacing: "0.6px",
                  textTransform: "uppercase",
                  color: "var(--text-muted)",
                  flexShrink: 0,
                }}
              >
                {group.date === today ? `${t("calendar.today")} · ` : ""}
                {t(group.events.length === 1 ? "calendar.eventCountOne" : "calendar.eventCountMany", {
                  count: group.events.length,
                })}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-panel)",
                background: "var(--bg-panel)",
                overflow: "hidden",
              }}
            >
              {group.events.map((event, index) => {
                const palette = eventChipPalette(event);
                return (
                  <button
                    key={`${event.id}-${group.date}`}
                    type="button"
                    data-cal-agenda-event={event.id}
                    onClick={(clickEvent) => onSelect(event, clickEvent.currentTarget)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      width: "100%",
                      minHeight: 52,
                      boxSizing: "border-box",
                      padding: "8px 12px",
                      textAlign: "left",
                      fontFamily: "inherit",
                      cursor: "pointer",
                      border: "none",
                      borderTop: index === 0 ? "none" : "1px solid var(--border)",
                      borderRadius: "var(--radius-control)",
                      background: "transparent",
                      color: "var(--text)",
                    }}
                  >
                    <span
                      data-cal-color-dot="true"
                      aria-hidden="true"
                      style={eventColorMarkerStyle(palette, 8)}
                    />
                    <span
                      className="os-num"
                      style={{
                        flexShrink: 0,
                        minWidth: 78,
                        fontFamily: "var(--font-mono)",
                        fontSize: 10,
                        fontWeight: 500,
                        letterSpacing: "0.4px",
                        color: palette.ink,
                      }}
                    >
                      {event.allDay
                        ? t("calendar.allDay")
                        : `${event.start.slice(11, 16)}–${event.end.slice(11, 16)}`}
                    </span>
                    <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2, flex: "1 1 auto" }}>
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          fontSize: 14,
                          fontWeight: 500,
                          color: "var(--text)",
                        }}
                      >
                        {event.title}
                      </span>
                      {event.location ? (
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            fontSize: 11,
                            color: "var(--text-muted)",
                          }}
                        >
                          {event.location}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}

      {groups.length > 0 ? (
        <button
          type="button"
          data-cal-agenda-add="true"
          onClick={(clickEvent) => onCreate(createDate, null, clickEvent.currentTarget)}
          className="os-btn-primary"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            minHeight: 48,
            width: "100%",
            padding: "0 16px",
            fontSize: 13,
            fontWeight: 500,
            fontFamily: "inherit",
            cursor: "pointer",
          }}
        >
          <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
          {t("calendar.addEvent")}
        </button>
      ) : null}
    </div>
  );
}
