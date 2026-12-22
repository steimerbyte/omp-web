"use client";

import type { RefObject } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/useIsMobile";
import { formatGermanLongDate, type CalendarEvent } from "@/lib/calendar";
import { eventChipPalette, eventColorMarkerStyle } from "./calendar-chip";
import { useCalendarText } from "./useCalendarText";
import styles from "./calendar.module.css";

/**
 * Alle Termine eines Tages — die Tagesuebersicht.
 *
 * ### Was diese Liste ist
 *
 * Ein Klick auf einen Tag (in der Monatszelle, in der Kopfzelle der Wochen-
 * und Tagesansicht) oeffnet *immer* diese Uebersicht: Datum, Zahl der
 * Termine, jeder Termin mit Titel und Uhrzeit, und darunter der fette Knopf
 * „Termin hinzufuegen". Das gilt auch fuer einen Klick auf den Termin selbst
 * (Chip oder Block im Stundenraster): bei vielen Terminen auf einem Tag ist
 * der Nachbar einen Pixel entfernt, und ein direkter Klick in den Dialog
 * landete dann im falschen Termin. Gewaehlt wird erst hier, wo die Zeilen 44
 * Pixel hoch sind und die Liste scrollt. Aus der Uebersicht kommt der
 * Termin-Dialog — er bleibt die einzige Form zum Anlegen und Bearbeiten.
 *
 * Frueher war die Liste ein Zwischenschritt, den nur ein schmaler Bildschirm
 * oder eine abgeschnittene Zelle oeffnete; sonst legte der Klick direkt
 * einen Termin an. Das war eine Regel, die von der Fensterbreite und der
 * Hoehe der Zelle abhing — niemand konnte vorhersagen, was ein Klick tut.
 * Jetzt tut er ueberall dasselbe.
 *
 * ### Warum ein `Dialog` und kein eigenes Popup
 *
 * Fokusfalle, Escape, Klick auf den Hintergrund und `aria-modal` sind die
 * Arbeit, die ein Popup sonst selbst machen muesste. `components/ui/dialog`
 * bringt genau das mit und wird vom Termin-Dialog ohnehin benutzt — ein
 * zweites Popup-Primitiv waere eine zweite Sorte Verhalten im selben
 * Bildschirm. Breit ist es ein zentrierter Dialog; unter 640 Pixeln liegt es
 * als Bottom-Sheet am unteren Rand, mit abgerundeten oberen Ecken, eigener
 * Kappung (86dvh) und sicherem Abstand fuer die Geraeteleiste.
 *
 * ### Warum der Fokus zurueck zur Tageszelle geht
 *
 * Der Knopf, der die Liste geoeffnet hat, ist nach dem Schliessen das
 * naechste sinnvolle Ziel — sonst landet der Fokus im `body`, und die
 * Tastaturbenutzung faengt wieder oben an. `onCloseAutoFocus` ist der Ort,
 * an dem das Popup seinen Fokus zurueckgibt; `returnFocus` traegt die Zelle.
 * Oeffnet die Liste den Termin-Dialog, ist `returnFocus` vorher geleert —
 * sonst zoege das schliessende Sheet den Fokus aus dem gerade geoeffneten
 * Dialog.
 */
export function DayEventsSheet({
  date,
  events,
  returnFocus,
  onSelect,
  onCreate,
  onClose,
}: {
  /** Der Tag, dessen Termine gezeigt werden. */
  date: string;
  /** Die Termine des Tages — bereits nach Beginn sortiert. */
  events: CalendarEvent[];
  /** Die Tageszelle, die die Liste geoeffnet hat. */
  returnFocus: RefObject<HTMLElement | null>;
  /** Ein Termin wurde gewaehlt: die Liste schliesst, der Dialog oeffnet. */
  onSelect: (event: CalendarEvent) => void;
  /** „Termin hinzufuegen" an diesem Tag. */
  onCreate: (date: string) => void;
  onClose: () => void;
}) {
  const t = useCalendarText();
  const compact = useIsMobile();
  const count = events.length;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        aria-modal="true"
        data-cal-day-sheet="true"
        data-cal-sheet-layout={compact ? "bottom" : "center"}
        // Breit zentriert (Klassen des Primaerformulars), schmal ein
        // Bottom-Sheet: inline gewinnt gegen die zentrierenden Klassen.
        style={compact
          ? {
            position: "fixed",
            top: "auto",
            bottom: 0,
            left: 0,
            right: 0,
            // Tailwind v4 setzt `-translate-x-1/2 -translate-y-1/2` ueber die
            // CSS-Property `translate`; `transform: none` allein laesst das
            // Bottom-Sheet um 50 % nach links rutschen (D02).
            transform: "none",
            translate: "none",
            background: "var(--bg-panel)",
            border: "1px solid var(--border-strong)",
            borderBottom: "none",
            borderRadius: "16px 16px 0 0",
            color: "var(--text)",
            maxWidth: "none",
            width: "100%",
            maxHeight: "86dvh",
            paddingBottom: "calc(16px + env(safe-area-inset-bottom))",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            boxShadow: "var(--shadow-2)",
            gap: 12,
          }
          : {
            background: "var(--bg-panel)",
            border: "1px solid var(--border-strong)",
            borderRadius: "var(--radius-panel)",
            color: "var(--text)",
            maxWidth: 420,
            width: "calc(100% - 32px)",
            maxHeight: "calc(100dvh - 32px)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            boxShadow: "var(--shadow-2)",
            gap: 12,
          }}
        onCloseAutoFocus={(event) => {
          const target = returnFocus.current;
          if (!target) return;
          event.preventDefault();
          returnFocus.current = null;
          if (target.isConnected !== false) target.focus();
        }}
      >
        <DialogHeader
          style={{
            flexShrink: 0,
            // Der Plattenkopf sitzt auf der Kante des Dialogs, nicht im
            // Innenabstand: 34-px-Streifen, Mono-Label, Hairline darunter.
            margin: "-16px -16px 2px",
            padding: "10px 16px 11px",
            background: "var(--bg-subtle)",
            borderBottom: "1px solid var(--border)",
            gap: 3,
          }}
        >
          <DialogTitle
            style={{
              fontFamily: "var(--font-display)",
              fontSize: compact ? 22 : 20,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              color: "var(--text)",
            }}
          >
            {formatGermanLongDate(date)}
          </DialogTitle>
          <DialogDescription
            className="os-num"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              fontWeight: 500,
              letterSpacing: "0.6px",
              textTransform: "uppercase",
              color: "var(--text-muted)",
            }}
          >
            {count === 0
              ? t("calendar.emptyDay")
              : t(count === 1 ? "calendar.eventCountOne" : "calendar.eventCountMany", { count })}
          </DialogDescription>
        </DialogHeader>

        {/* Die Liste scrollt, der Fuss bleibt stehen — dieselbe Aufteilung
            wie im Termin-Dialog: ein Fuss, der mitscrollt, ist auf einem
            flachen Bildschirm irgendwann nicht mehr da. Die Hoehe begrenzt
            das Popup selbst, nicht die Liste: ein Tag mit dreissig Terminen
            scrollt, ein Tag mit zweien bleibt klein. */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 0,
            flex: "1 1 auto",
            minHeight: 0,
            overflowY: "auto",
            overscrollBehavior: "contain",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-control)",
            background: "var(--bg-panel)",
          }}
        >
          {events.map((event, index) => {
            const palette = eventChipPalette(event);
            return (
            <button
              key={event.id}
              type="button"
              data-cal-sheet-row={event.id}
              className={styles.sheetRow}
              onClick={() => onSelect(event)}
              // 44 Pixel ist die kleinste Flaeche, die ein Finger
              // zuverlaessig trifft; schmal sind die Zeilen 56 px hoch.
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                minHeight: compact ? 56 : 48,
                width: "100%",
                boxSizing: "border-box",
                padding: "8px 12px",
                // Hairline-Trenner zwischen Zeilen, kein Kasten pro Zeile:
                // die Liste ist eine Platte, nicht eine Reihe von Karten.
                border: "none",
                borderTop: index === 0 ? "none" : "1px solid var(--border)",
                borderRadius: "var(--radius-control)",
                background: "transparent",
                color: "var(--text)",
                fontFamily: "inherit",
                cursor: "pointer",
                textAlign: "left",
                transition: "background-color var(--duration-hover) var(--ease-standard)",
              }}
            >
              <span
                data-cal-color-dot="true"
                aria-hidden="true"
                style={eventColorMarkerStyle(palette, 8)}
              />
              <span style={{ minWidth: 0, flex: "1 1 auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14, fontWeight: 500 }}>
                {event.title}
              </span>
              <span
                className="os-num"
                style={{
                  flexShrink: 0,
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  letterSpacing: "0.4px",
                  color: event.allDay ? "var(--text-muted)" : palette.ink,
                }}
              >
                {event.allDay
                  ? t("calendar.allDay")
                  : `${event.start.slice(11, 16)}–${event.end.slice(11, 16)}`}
              </span>
            </button>
            );
          })}
        </div>

        <DialogFooter
          style={{
            flexShrink: 0,
            display: "flex",
            // Schmal: der fette Knopf steht oben und ueber die volle Breite,
            // „Schliessen" darunter. Breit: nebeneinander, der Knopf waechst.
            flexDirection: compact ? "column-reverse" : "row",
            alignItems: "stretch",
            gap: 8,
            justifyContent: "flex-end",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "0 12px", minHeight: 44, fontSize: 10, fontWeight: 500,
              letterSpacing: "0.5px", textTransform: "uppercase", fontFamily: "var(--font-mono)",
              borderRadius: "var(--radius-control)", cursor: "pointer",
              border: "1px solid var(--border-strong)", background: "var(--bg-panel)", color: "var(--text-muted)",
            }}
          >
            {t("calendar.close")}
          </button>
          <button
            type="button"
            onClick={() => onCreate(date)}
            className="os-btn-primary"
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              flex: "1 1 auto", width: compact ? "100%" : undefined,
              padding: "0 16px",
              // 48 Pixel: der Hauptweg dieses Bildschirms — groesser als die
              // 44-Pixel-Zeilen darueber, weil er das Ziel ist.
              minHeight: 48,
              fontSize: 13, fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M8 3v10M3 8h10" />
            </svg>
            {t("calendar.addEvent")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
