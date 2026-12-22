"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bell, Plus } from "lucide-react";
import {
  GERMAN_WEEKDAYS_MIN,
  addDays,
  buildMonthGrid,
  buildWeekGrid,
  formatGermanDate,
  formatGermanLongDate,
  formatGermanMonthYear,
  formatGermanWeekRange,
  germanHolidays,
  isoWeekNumber,
  weekdayIndex,
  type CalendarEvent,
} from "@/lib/calendar";
import {
  HOUR_HEIGHT,
  MINUTE_HEIGHT,
  MINUTES_PER_DAY,
  eventSegmentForDay,
  eventSpansDay,
  eventsForDay,
  moveEventToDay,
  moveEventToSlot,
  shiftMonth,
  todayDateString,
  waferCenterFor,
} from "./calendar/calendar-model";
import { useCalendar, type CalendarEventInput } from "@/hooks/useCalendar";
import { useCalendarReminders } from "@/hooks/useCalendarReminders";
import { useIsMobile } from "@/hooks/useIsMobile";
import { CalendarAgenda } from "./calendar/CalendarAgenda";
import { CalendarEventDialog } from "./calendar/CalendarEventDialog";
import { CalendarImportButton } from "./calendar/CalendarImport";
import { DayEventsSheet } from "./calendar/DayEventsSheet";
import { eventChipPalette } from "./calendar/calendar-chip";
import { useCalendarText } from "./calendar/useCalendarText";
import styles from "./calendar/calendar.module.css";

/**
 * Der Kalender: Monats-, Wochen- und Tagesansicht.
 *
 * ### Die drei Ansichten teilen sich eine Terminfliste
 *
 * Alle drei zeigen dieselben Termine, nur in einer anderen Anordnung. Der
 * Kalender laedt sie deshalb **einmal** — in `hooks/useCalendar.ts` — und
 * rechnet die Ansicht daraus. Drei Ansichten mit drei eigenen Ladevorgaengen
 * waeren drei Staende, die auseinanderlaufen koennen: ein Termin, den der
 * Agent anlegt, muesste in allen dreien erscheinen.
 *
 * ### Die Rechenlogik liegt in `components/calendar/calendar-model.ts`
 *
 * Die Frage "wo liegt dieser Termin auf dem Bildschirm" ist eine reine
 * Darstellung. Sie steht deshalb neben der Oberflaeche und nicht in
 * `lib/calendar.ts` — ein Server, der Bildschirmpixel kennt, ist ein Server
 * mit zwei Aufgaben.
 */

/** Die Ansichten, zwischen denen umgeschaltet wird. */
type CalendarMode = "agenda" | "month" | "week" | "day";

/**
 * Die Mindestbreite des Monatsrasters.
 *
 * Sieben gleich breite Spalten brauchen eine gewisse Breite, damit eine
 * Tageszelle ueberhaupt lesbar ist — ein Tag braucht Platz fuer die Zahl
 * und fuer einen Termin. Darunter ist die Breite der Spalten nicht mehr
 * das Problem, sondern die Frage, ob der Kalender ueberhaupt benutzbar ist.
 *
 * Deshalb hat das Raster eine Mindestbreite, und die Area, in der es
 * liegt, scrollt waagerecht.
 *
 * ### Auf dem Handy faellt sie weg
 *
 * Auf einem 390 Pixel breiten Bildschirm sind 672 Pixel nicht „etwas
 * breiter", sondern fast das Doppelte: man sieht Montag bis Donnerstag und
 * muss fuer Sonntag seitlich scrollen. Dort zeigt das Raster deshalb alle
 * sieben Spalten gleichzeitig (`repeat(7, minmax(0, 1fr))`); die Zelle wird
 * schmaler, und der Termin-Chip kuerzt seinen Titel mit Auslassungspunkten.
 * Eine Woche, die man ganz sieht, ist mehr wert als ein Titel, den man ganz
 * liest.
 */
const MONTH_MIN_WIDTH = 7 * 96;

/**
 * Die Mindestbreite einer Tagespalte in der Wochen- und Tagesansicht.
 *
 * Neben der Stundenskala (`TIME_AXIS_WIDTH` Pixel) braucht ein Tag
 * mindestens so viel Platz, dass ein Termin mit Uhrzeit lesbar ist.
 */
const TIME_COLUMN_MIN_WIDTH = 120;

/** Die Breite der Stundenskala links neben den Tagen. */
const TIME_AXIS_WIDTH = 56;

/**
 * Dieselben Masse fuer den schmalen Bildschirm.
 *
 * `TIME_AXIS_WIDTH_SMALL` traegt noch die zweistellige Stundenzahl. Die
 * Tagesspalte darf schmal nicht auf 51 Pixel zusammengedrueckt werden: darin
 * blieb einem Termintitel nach Rand und Polsterung nur ein Bruchteil seiner
 * Breite. `TIME_COLUMN_MIN_WIDTH_SMALL` haelt eine lesbare Spalte; die
 * Wochenansicht scrollt dafuer waagerecht (die Tagesansicht bleibt bei einer
 * Spalte ohne Scrollen).
 */
const TIME_AXIS_WIDTH_SMALL = 28;
const TIME_COLUMN_MIN_WIDTH_SMALL = 96;

/**
 * Die Innenbreite der mobilen Wochenansicht.
 *
 * 28 px Stundenskala plus sieben lesbare Tagesspalten ergeben rund 760 px;
 * die Flaeche scrollt waagerecht, statt die Spalten auf die Panelbreite zu
 * quetschen. Die Tagesansicht hat nur eine Spalte und bleibt ohne Scrollen.
 */
const WEEK_MIN_WIDTH_MOBILE = 760;

/**
 * Die Mindesthoehe einer Monatszelle auf dem schmalen Bildschirm.
 *
 * Unter 88 px passen Tageszahl, ein Chip und der „+N weitere"-Hinweis nicht
 * mehr hinein; das Raster scrollt dann lieber senkrecht, statt die Zeilen
 * weiter zu quetschen.
 */
const MONTH_CELL_MIN_HEIGHT_MOBILE = 88;

/** Der Innenabstand einer Tageszelle, schmal und breit. */
const CELL_PADDING = "4px 5px";
const CELL_PADDING_SMALL = "3px 3px";

/**
 * Die Flaeche eines Wochenendtages — in allen drei Ansichten dieselbe.
 *
 * Eine Weiss-Alpha-Flaeche (`--bg-subtle`), keine Farbmischung: im
 * OpenScale-Instrumentenbild traegt Mint nur Signal (Live, Aktiv), nie eine
 * Flaeche. Der Wert kommt aus dem Theme, damit das helle Noctalia-Light
 * dieselbe Rolle anders einfaerben kann.
 */
const WEEKEND_BG = "var(--bg-subtle)";

/**
 * Wohin ein Termin gezogen wurde.
 *
 * Die Unterscheidung ist die zwischen einem *Tag* und einer *Stelle*. In der
 * Monatsansicht gibt es keine Zeitachse — ein Termin wandert auf einen anderen
 * Tag und behaelt seine Uhrzeit. In der Wochen- und Tagesansicht gibt es die
 * Zeitachse, und der Termin landet auf der gefallenen Stunde.
 *
 * Ohne diese Unterscheidung braeuchte die Monatsansicht einen Sonderfall
 * ("0 Uhr, wenn der Termin eine Uhrzeit hat"), und der waere genau die
 * Stelle, an der ein Termin seine Uhrzeit verliert.
 */
type MoveTarget =
  | { kind: "day"; date: string }
  | { kind: "slot"; date: string; minute: number };

/** Der Termin, der gerade bearbeitet wird — oder `null`, wenn keiner ist. */
interface EditingState {
  /** Der bestehende Termin, oder `null` fuer einen neuen. */
  event: CalendarEvent | null;
  /** Der vorbelegte Tag und die vorbelegte Uhrzeit eines neuen Termins. */
  preset: { date: string; time: string | null };
}

export function CalendarView() {
  const t = useCalendarText();
  const { events, error, create, update, remove, reload } = useCalendar();
  /**
   * Die Erinnerungen im offenen Tab.
   *
   * Der Hook zeigt die Benachrichtigungen und fragt **nie** von selbst nach
   * der Erlaubnis — dafuer steht der Knopf in der Kopfzeile, und der
   * erscheint nur, solange der Browser noch nicht gefragt hat und es
   * ueberhaupt eine kuenftige Erinnerung gibt.
   */
  const reminders = useCalendarReminders(events);
  /** `true` unter 640 Pixel — dieselbe Schwelle wie `app/globals.css`. */
  const isMobile = useIsMobile();

  /**
   * Die verfuegbaren Ansichten und die gewaehlte.
   *
   * Mobil ist die Agenda die Startansicht: sie zeigt dieselben Termine in
   * lesbarer Liste, statt das Monatsraster auf 390 Pixel zu quetschen. Sobald
   * der Nutzer eine Ansicht waehlt, bleibt diese Wahl; auf dem Desktop gibt
   * es keinen Agenda-Reiter, dort startet der Kalender weiter im Monat.
   */
  const modes: CalendarMode[] = isMobile ? ["agenda", "month", "week", "day"] : ["month", "week", "day"];
  const [chosenMode, setChosenMode] = useState<CalendarMode | null>(null);
  const mode: CalendarMode = chosenMode && modes.includes(chosenMode)
    ? chosenMode
    : isMobile ? "agenda" : "month";
  const [anchor, setAnchor] = useState<string>(todayDateString);
  const [editing, setEditing] = useState<EditingState | null>(null);
  /**
   * Der Tag, dessen Tagesuebersicht gerade offen ist — oder `null`.
   *
   * Ein Klick auf einen Tag oeffnet sie immer, in jeder Ansicht und auf jeder
   * Breite: Datum, jeder Termin, und darunter der Knopf zum Anlegen.
   */
  const [dayList, setDayList] = useState<string | null>(null);
  /**
   * Die Tageszelle, die die Uebersicht geoeffnet hat.
   *
   * Nach dem Schliessen geht der Fokus dorthin zurueck. Beim Wechsel in den
   * Termin-Dialog wird der Ref vorher geleert: sonst zoege das schliessende
   * Sheet den Fokus aus dem gerade geoeffneten Dialog.
   */
  const dayListTrigger = useRef<HTMLElement | null>(null);
  /**
   * Der tatsaechliche Ausloeser des offenen Termin-Dialogs.
   *
   * Nicht der aktive Fokus beim Mounten: oeffnet die Tagesuebersicht den
   * Dialog, wird sie im selben Zug entfernt — ihr Zeilenknopf ist dann ein
   * ausgebauter, „stale" Trigger. Gemerkt wird deshalb die Tageszelle (bzw.
   * der Toolbar- oder Agenda-Knopf), die die Kette gestartet hat.
   */
  const eventTrigger = useRef<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  /**
   * Der Kalender-Wafer.
   *
   * ### Warum er dem heutigen Tag folgt
   *
   * Der weiche Farbverlauf liegt nicht an einer festen Ecke, sondern hinter
   * dem heutigen Tag: seine Mitte ist die Mitte der Bounding-Box von
   * `[data-cal-today="true"]`, relativ zum Kalender-Container gerechnet
   * (`waferCenterFor`). Groesse (420×200), Blur und Verlauf bleiben die des
   * `.os-wafer`; er haengt als eigenes Element am Container und nicht in der
   * Tageszelle, damit er ungeklippt ueber die Zellgrenzen strahlen kann.
   *
   * ### Warum die Position direkt am DOM steht
   *
   * Ein Resize waehrend eines Sidebar-Zugs oder ein Scroll-Frame wuerde mit
   * React-State den ganzen Kalender (42 Monatszellen samt Terminen) pro Frame
   * neu rendern. Die Messung schreibt deshalb nur die CSS-Variablen
   * `--cal-wafer-x`/`--cal-wafer-y` und das Sichtbarkeits-Attribut am Wrapper.
   *
   * Der Layout-Effekt misst nach jedem Commit (Ansichtswechsel, Anker,
   * Termine, Hinweiszeile); `ResizeObserver` auf Container und heutigem
   * Element, Fenster-Resize und Scroll-Ereignisse der inneren Scroller
   * stossen die Messung ueber `requestAnimationFrame` an, damit mehrere
   * Ereignisse im selben Frame nur eine Messung kosten. Die Schreibzugriffe
   * aendern weder Groesse noch Layout von Container oder Tageszelle — daraus
   * entsteht keine Resize-Schleife.
   *
   * Steht der heutige Tag nicht in der aktuellen Ansicht (in einen anderen
   * Monat geblaettert), wird der Wrapper ausgeblendet
   * (`data-cal-wafer="hidden"`): ein Glow an der zuletzt gemessenen Stelle
   * wuerde einen Tag markieren, der gar nicht auf dem Schirm steht.
   */
  const containerRef = useRef<HTMLDivElement | null>(null);
  const waferRef = useRef<HTMLSpanElement | null>(null);
  const waferObserverRef = useRef<ResizeObserver | null>(null);
  const observedTodayRef = useRef<Element | null>(null);
  const waferReadyRef = useRef(false);

  const placeWafer = useCallback(() => {
    const container = containerRef.current;
    const wafer = waferRef.current;
    if (!container || !wafer) return;
    const today = container.querySelector<HTMLElement>('[data-cal-today="true"]');
    const observer = waferObserverRef.current;
    if (observer && observedTodayRef.current !== today) {
      if (observedTodayRef.current) observer.unobserve(observedTodayRef.current);
      if (today) observer.observe(today);
      observedTodayRef.current = today;
    }
    const center = waferCenterFor(
      container.getBoundingClientRect(),
      today ? today.getBoundingClientRect() : null,
      // Ein Test-Harness ohne Layout kennt `scrollLeft` nicht (`undefined`);
      // im Browser ist beides immer eine Zahl.
      { left: container.scrollLeft || 0, top: container.scrollTop || 0 },
    );
    if (!center) {
      wafer.dataset.calWafer = "hidden";
      return;
    }
    wafer.style.setProperty("--cal-wafer-x", `${center.x}px`);
    wafer.style.setProperty("--cal-wafer-y", `${center.y}px`);
    wafer.dataset.calWafer = "visible";
    if (!waferReadyRef.current) {
      waferReadyRef.current = true;
      // Die erste Messung steht vor dem ersten Malen. Erst ab dem naechsten
      // Frame duerfen Positionswechsel gleiten, sonst floege der Wafer beim
      // Oeffnen von der linken oberen Ecke zu seinem Tag.
      requestAnimationFrame(() => {
        wafer.dataset.calWaferReady = "true";
      });
    }
  }, []);

  useLayoutEffect(() => {
    placeWafer();
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame: number | null = null;
    const schedule = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        placeWafer();
      });
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    waferObserverRef.current = observer;
    observer?.observe(container);
    placeWafer();
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    // `scroll` blubbert nicht; in der Capture-Phase erreicht der Listener
    // auch die inneren Scroller (Monatsraster waagerecht, Stundenplan).
    container.addEventListener("scroll", schedule, true);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      observer?.disconnect();
      waferObserverRef.current = null;
      observedTodayRef.current = null;
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      container.removeEventListener("scroll", schedule, true);
    };
  }, [placeWafer]);

  /**
   * Der Fehler des offenen Dialogs.
   *
   * ### Warum ein eigener Zustand und nicht `notice`
   *
   * `notice` steht in der Leiste *unter* der Kalender-Kopfzeile. Diese
   * Leiste liegt hinter dem Radix-Overlay (`fixed inset-0 z-50`), solange
   * der Dialog offen ist — `document.elementFromPoint` auf ihrer Zeile
   * liefert das Overlay, nie die Meldung. Ein Fehler, der zu einem Fehler
   * *im* Dialog gehoert, muss deshalb im Dialog stehen.
   *
   * `notice` bleibt fuer den Erfolgsfall: da ist der Dialog zu, und die
   * Leiste ist sichtbar.
   */
  const [dialogError, setDialogError] = useState<string | null>(null);

  /**
   * Die Feiertage des Jahres, in dem der Anker liegt.
   *
   * Ein `Map` statt einer Liste: die Anzeige fragt fuer jeden Tag der
   * Ansicht nach, und eine Liste wuerde bei jedem Tag linear durchlaufen.
   */
  const holidays = useMemo(
    () => germanHolidays(Number(anchor.slice(0, 4))),
    [anchor],
  );

  const allEvents = events ?? [];

  /** Die Tage, die das Raster der aktuellen Ansicht zeigt. */
  const gridDays = useMemo(() => {
    if (mode === "month") return buildMonthGrid(anchor);
    if (mode === "week" || mode === "agenda") return buildWeekGrid(anchor);
    return [anchor.slice(0, 10)];
  }, [anchor, mode]);

  /** Die Ueberschrift der Ansicht. */
  const heading = useMemo(() => {
    if (mode === "month") return formatGermanMonthYear(anchor);
    if (mode === "week" || mode === "agenda") return formatGermanWeekRange(anchor);
    return formatGermanLongDate(anchor.slice(0, 10));
  }, [anchor, mode]);

  /**
   * Die Mono-Zeile unter der Ueberschrift: Kalenderwoche und die Zahl der
   * Termine, die in der aktuellen Ansicht liegen.
   *
   * In der Wochenansicht steht die KW schon in der Ueberschrift; dort bleibt
   * deshalb nur die Zahl. Die Texte kommen aus dem deutschen Katalog — auch
   * diese Zeile ist Kalendertext, kein Oberflaechenrahmen.
   */
  const weekMeta = useMemo(() => {
    const count = allEvents.filter((event) => gridDays.some((date) => eventSpansDay(event, date))).length;
    const countLabel = t(count === 1 ? "calendar.eventCountOne" : "calendar.eventCountMany", { count });
    if (mode !== "month") return countLabel;
    return `${t("calendar.weekNumber", { week: isoWeekNumber(anchor.slice(0, 10)) })} · ${countLabel}`;
  }, [allEvents, anchor, gridDays, mode, t]);

  /** Geht einen Schritt vor oder zurueck — je nach Ansicht eine andere Einheit. */
  const step = useCallback((direction: 1 | -1) => {
    setAnchor((current) => {
      if (mode === "month") {
        // Der erste des Monats plus 32 Tage landet garantiert im naechsten
        // Monat: der laengste Monat hat 31 Tage, und der 32. Tag des Monats
        // ist damit immer der erste des folgenden.
        return shiftMonth(current, direction);
      }
      if (mode === "week" || mode === "agenda") return addDays(current, direction * 7);
      return addDays(current, direction);
    });
  }, [mode]);

  /** Oeffnet den Dialog fuer einen neuen Termin an einem Tag und einer Zeit. */
  const openCreate = useCallback((date: string, time: string | null, trigger: HTMLElement | null = null) => {
    // Ein neuer Dialog beginnt ohne Fehler: der alte Fehler gehoerte zum
    // letzten Termin, nicht zu diesem.
    eventTrigger.current = trigger;
    setDialogError(null);
    setEditing({ event: null, preset: { date, time } });
  }, []);

  /** Oeffnet den Dialog fuer einen bestehenden Termin. */
  const openEdit = useCallback((event: CalendarEvent, trigger: HTMLElement | null = null) => {
    eventTrigger.current = trigger;
    setDialogError(null);
    setEditing({ event, preset: { date: event.start.slice(0, 10), time: null } });
  }, []);

  /** Oeffnet die Tagesuebersicht eines Tages — aus einer Zelle heraus. */
  const openDayList = useCallback((date: string, trigger: HTMLElement | null) => {
    dayListTrigger.current = trigger;
    setDayList(date);
  }, []);

  /** Speichert den Termin aus dem Dialog. */
  const handleSave = useCallback(async (input: CalendarEventInput, id: string | null) => {
    setBusy(true);
    // Der alte Fehler verschwindet mit dem neuen Versuch: sonst stuende
    // eine alte Meldung da, waehrend der Dialog gerade erfolgreich speichert.
    setDialogError(null);
    try {
      if (id) {
        await update(id, input);
        setNotice(t("calendar.updated"));
      } else {
        await create(input);
        setNotice(t("calendar.created"));
      }
      setEditing(null);
    } catch (cause) {
      // Der Text des Servers ist englisch und bleibt im Protokoll — in die
      // Oberflaeche gehoert eine deutsche Meldung. Die Regel aus
      // `docs/i18n.md` sagt das ausdruecklich: einen API-Fehler uebersetzt man
      // nicht, indem man seinen englischen Text erkennt, sondern indem man
      // den *lokalen* Text darueberlegt.
      console.error("Failed to save the calendar event:", cause);
      // Der Fehler gehoert *in* den Dialog: die Leiste unter der Kopfzeile
      // liegt hinter dem Overlay und waere nicht lesbar.
      setDialogError(t("calendar.saveFailed"));
    } finally {
      setBusy(false);
    }
  }, [create, t, update]);

  /** Loescht einen Termin. */
  const handleDelete = useCallback(async (id: string) => {
    setBusy(true);
    setDialogError(null);
    try {
      await remove(id);
      setNotice(t("calendar.deleted"));
      setEditing(null);
    } catch (cause) {
      // Siehe `handleSave`: der Servertext bleibt im Protokoll, die
      // Oberflaeche zeigt eine deutsche Meldung.
      console.error("Failed to delete the calendar event:", cause);
      setDialogError(t("calendar.deleteFailed"));
    } finally {
      setBusy(false);
    }
  }, [remove, t]);

  /**
   * Verschiebt einen Termin auf ein neues Ziel.
   *
   * `targetDate` ist der Tag, `targetMinute` die Minute des Tages — oder
   * `null` fuer einen Ganztagestermin.
   *
   * ### Warum die Laenge erhalten bleibt
   *
   * Ein verschobener Termin ist derselbe Termin an einem anderen Ort. Wuerde
   * die Laenge dabei veraendert, waere ein zweistuendiger Termin nach dem
   * Ziehen einstuendig — und der Nutzer haette keine Moeglichkeit, das zu
   * merken, weil er es selbst gemacht hat.
   */
  const moveEvent = useCallback(async (
    event: CalendarEvent,
    target: MoveTarget,
  ) => {
    try {
      // Die Rechnung steht in `components/calendar/calendar-model.ts`: sie
      // kennt die Faelle, in denen ein Termin ueber Mitternacht laeuft, und
      // die Faelle, in denen ein Ganztagestermin seine Laenge in Tagen
      // behaelt.
      //
      // Der Unterschied zwischen "Tag" und "Stelle" ist nicht kosmetisch:
      // ein Termin, der in der **Monatsansicht** auf einen anderen Tag
      // gezogen wird, behaelt seine Uhrzeit — 14:00 bleibt 14:00. Erst in
      // der Wochen- und Tagesansicht gibt es eine Zeitachse, auf die man
      // fallen kann, und dort wird der Termin auf die gefallene Stunde
      // gesetzt.
      const moved = target.kind === "day"
        ? moveEventToDay(event, target.date)
        : moveEventToSlot(event, target.date, target.minute);
      await update(event.id, moved);
      setNotice(t("calendar.updated"));
    } catch (cause) {
      console.error("Failed to move the calendar event:", cause);
    }
  }, [t, update]);

  // --- Die Kopfzeile ---------------------------------------------------------

  /**
   * Die Kopfzeile.
   *
   * ### Warum sie umbricht und nicht schrumpft
   *
   * Die Kopfzeile ist eine Zeile aus fuenf Teilen: der Navigationsgruppe,
   * der Ueberschrift, dem Tablist und dem „Neuer Termin"-Knopf. Ein Panel
   * kann beliebig schmal sein — der Nutzer zieht die Trennlinie, und auf dem
   * Handy ist das Panel so breit wie das Display. Ein Knopf, den man
   * wegschiebt, ist ein Knopf, den niemand mehr benutzt.
   *
   * Deshalb ist die Zeile **umbruchbar** (`flexWrap`) und die Ueberschrift
   * darf schrumpfen (`minWidth: 0` plus Auslassungspunkte). Umbruchen
   * schrumpfen ist hier nicht moeglich: die Tablist und der Knopf haben
   * eine Mindestbreite, die ihre Beschriftung nicht abschneiden laesst — und
   * abgeschnittene Beschriftungen sind schlimmer als eine zweite Zeile.
   *
   * Die Aktionsgruppe (`marginLeft: "auto"`) sitzt rechts, wenn alles in
   * eine Zeile passt, und rutscht als *ein* Block auf die zweite Zeile,
   * wenn es nicht passt. So bleibt sie zusammen — ein halb umgebrochener
   * Tablist waere schlimmer als ein zweizeiliger.
   */
  const toolbar = (
    <header
      style={{
        position: "relative",
        // Die Kopfzeile liegt als Inhalt ueber dem Wafer (z-index 0) und
        // traegt die Papierflaeche des Atelier-Panels; der Wafer bleibt
        // unterhalb des Rasters sichtbar.
        zIndex: 2,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        // Schmal: etwas engerer Rand und Gap, damit die 44-px-Ziele in
        // 360/390/430 px ohne Ueberlauf umbrechen koennen.
        gap: isMobile ? 8 : 12,
        rowGap: isMobile ? 8 : 10,
        padding: isMobile ? "10px 12px" : "14px 20px 12px",
        borderBottom: "1px solid var(--border)",
        background: "var(--bg-panel)",
        flexShrink: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 4 : 6, flexShrink: 0 }}>
        <IconButton
          compact={isMobile}
          label={t("calendar.previous")}
          onClick={() => step(-1)}
          path={<polyline points="15 18 9 12 15 6" />}
        />
        <IconButton
          compact={isMobile}
          label={t("calendar.today")}
          onClick={() => setAnchor(todayDateString())}
          text={t("calendar.today")}
        />
        <IconButton
          compact={isMobile}
          label={t("calendar.next")}
          onClick={() => step(1)}
          path={<polyline points="9 18 15 12 9 6" />}
        />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 2,
          minWidth: 0,
          // Die Ueberschrift ist der einzige Teil der Zeile, der schrumpfen
          // darf: sie bricht um (siehe h1), statt die Aktionsgruppe aus dem
          // Panel zu schieben. Ohne `minWidth: 0` weigert sich das
          // Flex-Element zu schrumpfen.
          // Schmal bekommt die Ueberschrift eine eigene volle Zeile: neben
          // den 44-px-Navigationsknoepfen blieben sonst unter 200 px, und
          // die Wochenueberschrift („KW 51 · 14.12.2026 – 20.12.2026“)
          // wuerde abgeschnitten.
          flex: isMobile ? "1 1 100%" : "1 1 120px",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontSize: isMobile ? 22 : 24,
            fontWeight: 500,
            letterSpacing: "-0.01em",
            lineHeight: 1.18,
            color: "var(--text)",
            // Die Wochenueberschrift („KW 52 · 21.12.2026 – 27.12.2026")
            // bricht um, statt am Rand abgeschnitten zu werden.
            whiteSpace: "normal",
            overflowWrap: "anywhere",
          }}
        >
          {heading}
        </h1>
        {/* Die Mono-Meta-Zeile des Plattenkopfs: KW und Terminzahl, tabellarisch. */}
        <span
          className="os-num"
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.6px",
            textTransform: "uppercase",
            color: "var(--text-muted)",
            whiteSpace: "normal",
            overflowWrap: "anywhere",
          }}
        >
          {weekMeta}
        </span>
      </div>

      {/* Die Aktionsgruppe: Umschaltung und „Neuer Termin". */}
      <div
        style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          alignItems: isMobile ? "stretch" : "center",
          gap: isMobile ? 8 : 12,
          rowGap: 8,
          // Sie sitzt rechts, wenn die Zeile passt, und kommt als Block auf
          // die zweite Zeile, wenn sie nicht passt. Umbruch *innerhalb* der
          // Gruppe ist der letzte Ausweg: im schlimmsten Fall rutscht der
          // Knopf „Neuer Termin" unter die Umschaltung.
          flexWrap: "wrap",
          justifyContent: "flex-end",
          // Schmal: eigene volle Zeile unter Navigation und Titel; die
          // Umschaltung und die Aktionsknuepfe teilen sich diese Zeile als
          // Spalte. So kann die Gruppe nicht seitlich aus dem Panel laufen.
          marginLeft: isMobile ? 0 : "auto",
          flex: isMobile ? "1 1 100%" : "0 1 auto",
          width: isMobile ? "100%" : undefined,
          // `min-content` statt `0`: die Gruppe schrumpft nur so weit, wie
          // ihre schmalste Zeile breit ist. Mit `0` wuerde die Umschaltung
          // aus der Gruppe herausquellen, weil sie nicht schrumpft.
          minWidth: isMobile ? 0 : "min-content",
        }}
      >
        {/* Die Umschaltung zwischen den Ansichten: mobil mit Agenda, sonst
            Monat/Woche/Tag. Die aktive Zelle traegt den Terrakotta-Akzent. */}
        <div
          role="tablist"
          aria-label={t("calendar.title")}
          style={{
            display: "inline-flex",
            width: isMobile ? "100%" : undefined,
            border: "1px solid var(--border-strong)",
            borderRadius: "var(--radius-control)",
            overflow: "hidden",
            flexShrink: 0,
            background: "var(--bg-panel)",
          }}
        >
          {modes.map((entry) => (
            <button
              key={entry}
              type="button"
              role="tab"
              aria-selected={mode === entry}
              onClick={() => setChosenMode(entry)}
              style={{
                height: isMobile ? 44 : 28,
                flex: isMobile ? "1 1 0" : undefined,
                padding: isMobile ? "0 8px" : "0 12px",
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                letterSpacing: "0.4px",
                textTransform: "uppercase",
                cursor: "pointer",
                border: "none",
                borderRight: entry === "day" ? "none" : "1px solid var(--border)",
                background: mode === entry ? "var(--accent)" : "transparent",
                color: mode === entry ? "var(--accent-fg)" : "var(--text-muted)",
                fontWeight: mode === entry ? 600 : 500,
                whiteSpace: "nowrap",
                transition: "background-color var(--duration-hover) var(--ease-standard)",
              }}
            >
              {t(`calendar.${entry}`)}
            </button>
          ))}
        </div>

        {/*
          * Die beiden Aktionsknöpfe: Import und „Neuer Termin".
          *
          * Sie stehen in einer *eigenen* Zeile der Gruppe, damit sie immer
          * zusammenbleiben. Ohne diese Kapselung wuerde der Umbruch sie
          * trennen: die Umschaltung faellt mit dem Import auf eine Zeile,
          * „Neuer Termin" auf die naechste — und die beiden Aktionen, die
          * zusammengehoeren, stuenden allein.
          *
          * `flexShrink: 0` heisst: die Knöpfe werden nie schrumpfen. Ihre
          * Beschriftung ist damit nie abgeschnitten — eine halb
          * abgeschnittene Beschriftung ist schlimmer als eine zweite Zeile.
          */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: isMobile ? 8 : 12,
            // Schmal: die Aktionsknuepfe duerfen innerhalb der Kapsel
            // umbrechen, statt eine Zeile zu erzwingen, die breiter als das
            // Panel ist (ICS importieren + Erinnerungen erlauben + Neuer
            // Termin sind zusammen ueber 430 px). Auf dem Desktop bleibt die
            // Kapsel einzeilig wie bisher.
            flexWrap: isMobile ? "wrap" : undefined,
            flexShrink: isMobile ? 1 : 0,
            width: isMobile ? "100%" : undefined,
            minWidth: isMobile ? 0 : undefined,
          }}
        >
          {/*
            * Der Import ist eine Kopfzeilen-Aktion wie „Neuer Termin" — kein
            * eigenes Bedienfeld. Deshalb sitzt er in derselben Gruppe und
            * zwischen der Umschaltung und dem Anlegen-Knopf.
            *
            * `reload` ist der Rueckfall: der Import schreibt ueber die
            * Route, die `notifyCalendarChange` loest, und der SSE-Strom
            * laedt den Kalender nach. Kommt der Strom nicht (der Tab war im
            * Hintergrund, die Verbindung ist weg), laedt `reload` die Termine
            * von Hand. Ohne den Aufruf waere eine importierte Datei erst
            * nach einem Neuladen sichtbar — ein halber Import.
            */}
          <CalendarImportButton compact={isMobile} onImported={() => { void reload(); }} />

          {/*
            * Der Erlaubnis-Knopf.
            *
            * `Notification.requestPermission()` aus dem Nichts blockt Chrome
            * weg — der Nutzer muss klicken. Deshalb gibt es diesen Knopf, und
            * deshalb erscheint er nur, wenn der Browser noch nicht gefragt
            * hat (`default`) und es ueberhaupt etwas zu erinnern gibt: ein
            * Knopf fuer eine Erlaubnis, die nie gebraucht wird, ist ein
            * Knopf, der nur stoert.
            */}
          {reminders.permission === "default" && reminders.hasUpcoming ? (
            <button
              type="button"
              onClick={reminders.requestPermission}
              title={t("calendar.reminders.hint")}
              className="os-corner-ticks"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: isMobile ? 44 : 32,
                flex: isMobile ? "1 1 auto" : undefined,
                padding: "0 12px",
                fontSize: 10,
                fontWeight: 500,
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                fontFamily: "var(--font-mono)",
                borderRadius: "var(--radius-control)",
                cursor: "pointer",
                border: "1px solid var(--border-strong)",
                background: "var(--bg-panel)",
                color: "var(--text-muted)",
                whiteSpace: "nowrap",
                flexShrink: isMobile ? 1 : 0,
              }}
            >
              <Bell size={13} strokeWidth={2} />
              {t("calendar.reminders.enable")}
            </button>
          ) : null}

          <button
            type="button"
            onClick={(clickEvent) => openCreate(anchor.slice(0, 10), null, clickEvent.currentTarget)}
            className="os-btn-primary"
            style={{
              gap: 6,
              height: isMobile ? 44 : 34,
              flex: isMobile ? "1 1 auto" : undefined,
              padding: "0 14px",
              fontSize: 13,
              whiteSpace: "nowrap",
              flexShrink: isMobile ? 1 : 0,
            }}
          >
            <Plus size={13} strokeWidth={2.5} />
            {t("calendar.newEvent")}
          </button>
        </div>
      </div>
    </header>
  );

  // --- Der Kalender ----------------------------------------------------------

  return (
    <div
      ref={containerRef}
      data-cal-root="true"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        // Das Panel kann schmaler sein als der Inhalt. Ohne `minWidth: 0`
        // weigert sich das Flex-Element, schrumpfen zu wollen, und schiebt
        // den Kalender aus dem Panel heraus — die Seite waere dann breiter
        // als das Fenster.
        minWidth: 0,
        overflow: "hidden",
        color: "var(--text)",
        position: "relative",
        // Eigener Stacking-Kontext: der Wafer liegt auf Ebene 0 ueber den
        // Zellflaechen, aber unter allen Inhalten (z-index 1+) und unter der
        // Kopfzeile (z-index 2). Fremde Ebenen ausserhalb koennen ihn nicht
        // ueberlagern.
        isolation: "isolate",
      }}
    >
      {toolbar}

      {notice ? (
        <div
          role="status"
          className="os-num"
          style={{
            position: "relative",
            zIndex: 2,
            padding: "5px 20px",
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.6px",
            textTransform: "uppercase",
            color: "var(--text-muted)",
            background: "var(--bg-subtle)",
            borderBottom: "1px solid var(--border)",
            flexShrink: 0,
          }}
        >
          {notice}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            color: "var(--danger)",
            fontSize: 13,
          }}
        >
          {t("calendar.error")}
        </div>
      ) : mode === "month" ? (
        <MonthGrid
          days={gridDays}
          anchor={anchor}
          events={allEvents}
          holidays={holidays}
          compact={isMobile}
          onMove={moveEvent}
          onCreate={openCreate}
          onOpenDay={openDayList}
        />
      ) : mode === "agenda" ? (
        <CalendarAgenda
          days={gridDays}
          events={allEvents}
          onSelect={openEdit}
          onCreate={openCreate}
        />
      ) : (
        <TimeGrid
          days={gridDays}
          events={allEvents}
          holidays={holidays}
          compact={isMobile}
          onCreate={openCreate}
          onMove={moveEvent}
          onOpenDay={openDayList}
        />
      )}

      {dayList ? (
        <DayEventsSheet
          date={dayList}
          // Alle Termine des Tages, Ganztags zuerst, dann nach Beginn —
          // dieselbe Reihenfolge wie im Raster.
          events={eventsForDay(allEvents, dayList)}
          returnFocus={dayListTrigger}
          onSelect={(event) => {
            // Erst die Liste schliessen, dann den Dialog oeffnen: der Dialog
            // ist modal, und zwei modale Ebenen uebereinander faengt der
            // Fokus falsch ein. Der Ref wird geleert, damit das schliessende
            // Sheet dem Dialog nicht den Fokus entzieht — der Termin-Dialog
            // erbt aber den tatsaechlichen Ausloeser (die Tageszelle).
            const trigger = dayListTrigger.current;
            dayListTrigger.current = null;
            setDayList(null);
            openEdit(event, trigger);
          }}
          onCreate={(date) => {
            const trigger = dayListTrigger.current;
            dayListTrigger.current = null;
            setDayList(null);
            openCreate(date, null, trigger);
          }}
          onClose={() => setDayList(null)}
        />
      ) : null}

      {editing ? (
        <CalendarEventDialog
          event={editing.event}
          preset={editing.preset}
          busy={busy}
          returnFocus={eventTrigger}
          // Der Fehler steht *im* Dialog: die Leiste unter der Kopfzeile
          // liegt hinter dem Overlay und waere nicht lesbar.
          error={dialogError}
          onCancel={() => {
            setEditing(null);
            setDialogError(null);
          }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      ) : null}

      {/* Der eine Wafer des Bildschirms: gedimmtes Licht hinter dem heutigen
          Tag. Der Wrapper traegt Position, Rotation und Sichtbarkeit
          (`.cal-wafer`, `--cal-wafer-x`/`--cal-wafer-y`), das innere
          `.os-wafer` behaelt Verlauf, Groesse und das Atmen. `aria-hidden`
          und `pointer-events: none` halten den Schein aus Baum und Zeigern.

          Die Clip-Ebene ist genau so gross wie der Kalender und schneidet den
          420x200 grossen, gedrehten Wafer an derselben Kante wie das
          `overflow: hidden` des Wurzelcontainers — anders als ein direktes
          absolut positioniertes Kind wuerde, er sonst den `scrollWidth` des
          Wurzelcontainers ueber die Panelbreite hinaus aufblaehen und beim
          Fokussieren ein seitliches Scrollen des ganzen Kalenders ausloesen. */}
      <div
        aria-hidden="true"
        data-cal-wafer-layer="true"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        <span
          ref={waferRef}
          aria-hidden="true"
          className="cal-wafer"
          data-cal-wafer="hidden"
          style={{ width: 420, height: 200 }}
        >
          <span
            aria-hidden="true"
            className="os-wafer"
            style={{ inset: 0, width: "100%", height: "100%" }}
          />
        </span>
      </div>
    </div>
  );
}

/** Ein Knopf in der Kopfzeile. */
function IconButton({
  label,
  onClick,
  path,
  text,
  compact = false,
}: {
  label: string;
  onClick: () => void;
  /** Das Pfad-Element des Icons. */
  path?: React.ReactNode;
  /** Der Text des Knopfes — fuer "Heute". */
  text?: string;
  /** Schmaler Bildschirm: 44-px-Touchziel statt der Desktophoehe. */
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="os-corner-ticks"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        height: compact ? 44 : 28,
        minWidth: compact ? 44 : 28,
        padding: text ? (compact ? "0 12px" : "0 10px") : 0,
        borderRadius: "var(--radius-control)",
        cursor: "pointer",
        border: "1px solid var(--border-strong)",
        background: "var(--bg-panel)",
        color: "var(--text)",
        fontSize: 10,
        fontWeight: 500,
        letterSpacing: "0.5px",
        textTransform: "uppercase",
        fontFamily: "var(--font-mono)",
        whiteSpace: "nowrap",
      }}
    >
      {path ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {path}
        </svg>
      ) : null}
      {text}
    </button>
  );
}

/**
 * Wie viele Termine in eine Zelle des Monatsrasters passen.
 *
 * ### Warum das gerechnet und nicht geraten wird
 *
 * Die Tageszelle schneidet ihren Inhalt ab. Ein Tag mit mehr Terminen, als
 * die Zelle hoch ist, verliert die ueberzaehligen Termine *stillschweigend* —
 * kein Zeichen, kein Tooltip, kein Hinweis. Der Nutzer glaubt, der Tag sei
 * leer.
 *
 * Die Rechnung braucht drei gemessene Groessen:
 *
 * - `cellSpace` — der nutzbare Platz in einer Tageszelle (nach Innenabstand).
 * - `dayRowHeight` — die Hoehe der Zeile mit der Tageszahl.
 * - `chipHeight` — die Hoehe eines Terminchips samt Marge.
 *
 * Der Rest der Zelle steht den Chips zur Verfuegung. Passt ein Termin mehr
 * hinein, wird er gezeigt; passt er nicht, bleibt eine Zeile fuer den
 * Hinweis „N weitere" frei — sonst wuerde der Hinweis selbst abgeschnitten
 * und die Information wieder unsichtbar.
 *
 * Die Rechnung steht offen (`export`): drei Hoehen und eine Zahl sind eine
 * reine Funktion, und ohne Layout kann ein Test die Grenzfaelle nicht ueber
 * das DOM messen.
 */
export function visibleEventCount(
  count: number,
  cellSpace: number,
  dayRowHeight: number,
  chipHeight: number,
): { shown: number; hidden: number } {
  // Ohne belastbare Messung (erster Durchlauf, oder eine Umgebung ohne
  // Layout) gibt es keine verlaessliche Zahl — dann wird nichts
  // abgeschnitten.
  //
  // Der Test auf `Number.isFinite` ist wichtig: eine Umgebung ohne Layout
  // liefert `undefined` fuer `clientHeight`, und daraus wird `NaN`. `NaN`
  // besteht jeden Vergleich mit `<= 0`, und `slice(0, NaN)` liefert eine
  // leere Liste — der Kalender waere dann *leer*, statt zu viel zu zeigen.
  if (!Number.isFinite(cellSpace) || !Number.isFinite(chipHeight)) {
    return { shown: count, hidden: 0 };
  }
  if (cellSpace <= 0 || chipHeight <= 0) return { shown: count, hidden: 0 };

  const available = cellSpace - (Number.isFinite(dayRowHeight) ? dayRowHeight : 0);
  const capacity = Math.floor(available / chipHeight);
  if (count <= capacity) return { shown: count, hidden: 0 };

  // Passt *nicht einmal* ein Termin hinein, ist die Messung unbrauchbar
  // (oder die Zelle ist so niedrig, dass auch der Hinweis nicht hineinpasst).
  // In beiden Faellen wird nichts abgeschnitten: ein leerer Kalender ist
  // schlimmer als ein ueberlaufender.
  if (capacity < 1) return { shown: count, hidden: 0 };

  // Eine Zeile bleibt fuer den Hinweis frei.
  const shown = Math.max(0, capacity - 1);
  return { shown, hidden: count - shown };
}

/**
 * Die Monatsansicht: ein 6×7-Raster.
 *
 * ### Warum ausserhalb des Monats liegende Tage sichtbar bleiben
 *
 * Der Raster hat immer sechs Wochen, und die Tage des Nachbarmonats stehen
 * mit in den Zellen. Sie sind abgedunkelt, aber *da* — weil eine Zelle, die
 * im Vor- oder Folgemonat liegt, dort hingeht. Wer einen Termin auf einen
 * solchen Tag zieht, soll ihn dort sehen, nicht in einem Fenster, das erst
 * beim Wechsel aufgeht.
 */
function MonthGrid({
  days,
  anchor,
  events,
  holidays,
  compact,
  onMove,
  onCreate,
  onOpenDay,
}: {
  days: string[];
  anchor: string;
  events: CalendarEvent[];
  holidays: Map<string, string>;
  /** Schmaler Bildschirm: alle sieben Spalten in der Panelbreite. */
  compact: boolean;
  onMove: (event: CalendarEvent, target: MoveTarget) => void;
  /** Legt einen neuen Termin an einem Tag an (Desktop-`+` je Zelle). */
  onCreate: (date: string, time: string | null, trigger?: HTMLElement | null) => void;
  /** Oeffnet die Tagesuebersicht; `trigger` ist die angeklickte Zelle. */
  onOpenDay: (date: string, trigger: HTMLElement | null) => void;
}) {
  const t = useCalendarText();
  const month = anchor.slice(0, 7);
  const todayDate = todayDateString();

  /**
   * Das Raster, an dem die Zeilenhoehe gemessen wird.
   *
   * Die Zeilenhoehe entscheidet, wie viele Termine in eine Zelle passen —
   * und die ist nicht konstant, sondern haengt von der Hoehe des Panels ab.
   * Deshalb wird sie gemessen und nicht geraten.
   */
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [cellSpace, setCellSpace] = useState(0);
  const [dayRowHeight, setDayRowHeight] = useState(0);
  const [chipHeight, setChipHeight] = useState(0);
  /** Die Zahl der Termine — *nicht* das Array: `events ?? []` ist bei jedem
   *  Rendern ein neues Array, und ein Effekt, der daran haengt, laeuft bei
   *  jedem Rendern erneut. */
  const eventCount = events.length;

  /**
   * Den Platz in einer Tageszelle messen.
   *
   * Drei Zahlen bestimmen, wie viele Termine in eine Zelle passen: der
   * nutzbare Platz in der Zelle, die Hoehe der Zeile mit der Tageszahl und
   * die Hoehe eines Terminchips samt Marge.
   *
   * Sie werden *gemessen* und nicht geraten: die Zeilenhoehe haengt von der
   * Hoehe des Panels ab, und ein geratener Wert stimmt entweder zu gross
   * (dann schneidet die Zelle den letzten Termin ab — der alte Defekt) oder
   * zu klein (dann verschwinden Termine, die Platz haetten).
   *
   * Die Messung laeuft im Layout-Effekt, also *vor* dem ersten Malen: der
   * Nutzer sieht kein Bild mit ueberlaufenden Terminen, das gleich wieder
   * verschwindet.
   */
  useLayoutEffect(() => {
    const node = gridRef.current;
    if (!node) return;
    const measure = () => {
      // Die Messung darf den Kalender nie umwerfen: eine Umgebung ohne
      // Layout (ein Test-Harness) kennt `clientHeight` nicht, und eine
      // Ausnahme hier waere ein leerer Kalender. Deshalb wird jede Zahl
      // einzeln geprueft.
      try {
        const cell = node.querySelector<HTMLElement>("[data-cal-cell]");
        if (!cell) return;
        const style = getComputedStyle(cell);
        const padding = (Number.parseFloat(style.paddingTop) || 0)
          + (Number.parseFloat(style.paddingBottom) || 0);
        // `clientHeight` enthaelt den Innenabstand, aber keinen Rand — der
        // nutzbare Platz der Zelle ist also `clientHeight` minus Innenabstand.
        const space = cell.clientHeight - padding;
        if (Number.isFinite(space)) setCellSpace(space);

        // Die Tageszeile ist in allen Zellen gleich hoch; fuer den Fall, dass
        // ein Feiertagsname sie ein wenig streckt, zaehlt die groesste.
        const rows = node.querySelectorAll("[data-cal-day-row]");
        let dayRow = 0;
        for (let index = 0; index < rows.length; index++) {
          const height = (rows[index] as HTMLElement).offsetHeight;
          if (Number.isFinite(height)) dayRow = Math.max(dayRow, height);
        }
        if (Number.isFinite(dayRow)) setDayRowHeight(dayRow);

        // Die Chiphoehe ist fuer alle Chips gleich, also genuegt ein einziger
        // gemessener Chip. Die Marge gehoert dazu: sie steht *vor* dem Chip
        // und belegt Platz in der Zelle. Fehlt ein Chip (keine Termine), bleibt
        // der zuletzt gemessene Wert stehen.
        const chip = node.querySelector<HTMLElement>("[data-cal-chip]");
        if (chip) {
          const margin = Number.parseFloat(getComputedStyle(chip).marginTop) || 0;
          const height = chip.getBoundingClientRect().height + margin;
          if (Number.isFinite(height) && height > 0) setChipHeight(height);
        }
      } catch {
        // Ohne belastbare Messung zeigt die Zelle alle Termine.
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [eventCount]);

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      {/*
        * Der Bereich, in dem das Raster scrollt.
        *
        * Sieben gleich breite Spalten in einem schmalen Panel ergeben
        * Zellen von wenigen Pixeln — der Kalender wird unbrauchbar. Deshalb
        * hat das Raster eine Mindestbreite, und *diese* Area scrollt
        * waagerecht. Nicht die Seite: eine Seite, die seitlich scrollt,
        * verschiebt beim Scrollen das ganze Fenster, und das Panel waere
        * nicht mehr an seinem Platz.
        *
        * Auf dem schmalen Bildschirm gibt es diese Mindestbreite nicht: dort
        * passt die Woche in die Panelbreite, und es gibt nichts zu scrollen.
        */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          padding: compact ? "8px 8px 10px" : "12px 20px 14px",
          overflowX: compact ? "hidden" : "auto",
          // Schmal sind die Zeilen mindestens 88 px hoch; reicht die Hoehe
          // nicht, scrollt das Raster senkrecht statt die Zellen zu quetschen.
          overflowY: compact ? "auto" : "hidden",
          overscrollBehavior: "contain",
        }}
      >
        <div
          style={{
            minWidth: compact ? 0 : MONTH_MIN_WIDTH,
            minHeight: compact ? 6 * MONTH_CELL_MIN_HEIGHT_MOBILE : 0,
            display: "flex",
            flexDirection: "column",
            flex: 1,
          }}
        >
          {/* Die Wochentagskopfzeile — Montag zuerst. */}
          <div
            style={{
              // Ueber dem Wafer, wie die Tageszahlen: der Schein soll hinter
              // der Schrift liegen, nicht darueber.
              position: "relative",
              zIndex: 1,
              display: "grid",
              // `minmax(0, 1fr)` statt `1fr`: `1fr` ist `minmax(auto, 1fr)`,
              // und `auto` ist die Mindestbreite des Inhalts — die Wochentage
              // wuerden die Kopfzeile ueber die Panelbreite hinaustreiben.
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              borderBottom: "1px solid var(--border)",
              background: "var(--bg-subtle)",
              borderTopLeftRadius: "var(--radius-panel)",
              borderTopRightRadius: "var(--radius-panel)",
              flexShrink: 0,
            }}
          >
            {GERMAN_WEEKDAYS_MIN.map((name, index) => {
              // Die Woche beginnt am Montag, also sind die letzten beiden
              // Eintraege Samstag und Sonntag.
              const weekend = index >= 5;
              return (
                <div
                  key={name}
                  data-cal-weekend={weekend ? "true" : undefined}
                  style={{
                    height: compact ? 24 : 28,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: compact ? "0 2px" : "0 8px",
                    fontFamily: "var(--font-mono)",
                    fontSize: 10,
                    fontWeight: 500,
                    letterSpacing: "0.6px",
                    textTransform: "uppercase",
                    color: "var(--text-muted)",
                    background: "var(--bg-subtle)",
                    textAlign: "center",
                    borderRight: index === 6 ? "none" : "1px solid var(--border)",
                    overflow: "hidden",
                  }}
                >
                  {name}
                </div>
              );
            })}
          </div>

          <div
            ref={gridRef}
            style={{
              flex: 1,
              minHeight: compact ? 6 * MONTH_CELL_MIN_HEIGHT_MOBILE : 0,
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gridTemplateRows: compact
                ? `repeat(6, minmax(${MONTH_CELL_MIN_HEIGHT_MOBILE}px, 1fr))`
                : "repeat(6, 1fr)",
              background: "var(--bg-panel)",
            }}
          >
        {days.map((date) => {
          const dayEvents = eventsForDay(events, date);
          const outside = date.slice(0, 7) !== month;
          const weekend = weekdayIndex(date) >= 5;
          const holiday = holidays.get(date);
          const isToday = date === todayDate;

          /**
           * Wie viele Termine in diese Zelle passen.
           *
           * Die Zelle schneidet ihren Inhalt ab (`overflow: hidden`) — ohne
           * diese Rechnung verliert ein Tag mit vielen Terminen seine
           * Termine *stillschweigend*. Es gibt kein Zeichen, kein Tooltip,
           * nichts: der Termin ist einfach weg.
           *
           * Deshalb wird die Zahl der sichtbaren Termine berechnet und der
           * Rest als „N weitere" ausgewiesen. Der Klick darauf oeffnet die
           * Terminliste dieses Tages — dort stehen alle Termine.
           */
          const visibleEvents = compact
            // Schmal zeigt jede Zelle hoechstens einen Chip und darunter den
            // „+N weitere"-Hinweis; gemessen wird dort nicht, weil die
            // Zellenhoehe fest (mindestens 88 px) ist.
            ? { shown: Math.min(1, dayEvents.length), hidden: Math.max(0, dayEvents.length - 1) }
            : visibleEventCount(
              dayEvents.length,
              cellSpace,
              dayRowHeight,
              chipHeight,
            );
          const shownEvents = dayEvents.slice(0, visibleEvents.shown);
          const hiddenCount = dayEvents.length - visibleEvents.shown;
          const dayLabel = dayEvents.length === 0
            ? t("calendar.noEvents")
            : t(dayEvents.length === 1 ? "calendar.eventCountOne" : "calendar.eventCountMany", { count: dayEvents.length });

          return (
            <div
              key={date}
              data-cal-cell="true"
              data-cal-date={date}
              data-cal-today={isToday ? "true" : undefined}
              data-cal-weekend={weekend ? "true" : undefined}
              className={styles.cell}
              // Der Klick haengt an der Zelle, nicht am Knopf darueber: der
              // Knopf liegt flach unter dem Inhalt, und ein Treffer auf einem
              // Termin-Chip muss dieselbe Uebersicht oeffnen wie ein Treffer
              // daneben. Bei vielen Terminen ist der Chip ein kleines Ziel —
              // wer ihn verfehlt, landete sonst im falschen Termin-Dialog.
              // Gewaehlt wird erst in der Uebersicht. Die Tastatur geht
              // weiterhin ueber den Knopf: sein Klick blubbert hierher.
              onClick={(clickEvent) => {
                onOpenDay(date, clickEvent.currentTarget.querySelector<HTMLElement>("[data-cal-open-day]"));
              }}
              onDragEnter={(event) => {
                // `dragenter` ist das Ereignis, das Chromium beim *Betreten*
                // einer Zelle feuert; `dragover` folgt erst mit der
                // naechsten Mausbewegung. **Beide** muessen abgebrochen
                // werden: nur so gilt der Zug in dieser Zelle als
                // angenommen. Bleibt `dragenter` ungebrochen, ist der
                // Vorgang beim Loslassen "nicht angenommen" und der Browser
                // verweigert den Fall — der Termin bleibt dann einen Tag zu
                // frueh stehen. Gemessen im Browser: `dragover` allein
                // genuegt nicht, es fehlt dann jedes `drop`.
                event.preventDefault();
              }}
              onDragOver={(event) => {
                // `preventDefault` ist, was den Tag zum gueltigen
                // Abholziel macht. Ohne das weigert der Browser den Fall.
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                const id = event.dataTransfer.getData("text/plain");
                const source = events.find((candidate) => candidate.id === id);
                if (!source) return;
                // In der Monatsansicht gibt es keine Zeitachse: der Termin
                // wandert auf den Tag und behaelt seine Uhrzeit.
                void onMove(source, { kind: "day", date });
              }}
              style={{
                position: "relative",
                borderRight: "1px solid var(--border)",
                borderBottom: "1px solid var(--border)",
                padding: compact ? CELL_PADDING_SMALL : CELL_PADDING,
                minHeight: compact ? MONTH_CELL_MIN_HEIGHT_MOBILE : 0,
                boxSizing: "border-box",
                overflow: "hidden",
                // Der heutige Tag ist die aktive Zelle: Terrakotta-Kante
                // links und ein zarter Akzent-Schleier. Wochenenden bleiben
                // ruhig in der zweiten Papierflaeche.
                background: isToday
                  ? "var(--accent-softer)"
                  : weekend
                    ? WEEKEND_BG
                    : outside
                      ? "color-mix(in srgb, var(--bg) 60%, var(--bg-panel))"
                      : "none",
                boxShadow: isToday ? "inset 3px 0 0 var(--accent)" : "none",
                cursor: "pointer",
                transition: "background-color var(--duration-hover) var(--ease-standard)",
              }}
            >
              {/* Der Tag selbst ist ein Knopf: er liegt flach unter allem
                  anderen. Nativ statt `role="button"` auf der Zelle, weil
                  Aktivierung per Enter/Leertaste und die Fokusbarkeit damit
                  mitkommen; sein Klick blubbert in den Zell-Handler oben.
                  Die Zelle behaelt ihre Zieh-Handler; `drop` blubbert vom
                  Knopf hierher. */}
              <button
                type="button"
                data-cal-open-day="true"
                aria-label={`${formatGermanLongDate(date)}, ${dayLabel}`}
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 0,
                  padding: 0,
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                }}
              />
              {/* Die Ecke des heutigen Tages: ein 1px-Kreuz, wie an den
                  Panel-Ecken der Vorlage. Es liegt hinter dem Tag und faengt
                  keinen Klick. */}
              {isToday ? (
                <span aria-hidden="true" className="os-crosshair" style={{ top: 5, right: 5 }} />
              ) : null}
              {/* Die Tageszeile ist ein *Geschwister* des Chips, nicht sein
                  Vorfahr. Sie darf den Zug deshalb nicht auffangen — sonst
                  waere ueber der Tageszahl kein Fall moeglich. */}
              <div
                data-cal-day-row="true"
                style={{
                  display: "flex", alignItems: "baseline", gap: 5, minHeight: 16,
                  position: "relative", zIndex: 1, pointerEvents: "none",
                }}
              >
                <span
                  className="os-num"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: isToday ? 20 : undefined,
                    height: isToday ? 20 : undefined,
                    padding: isToday ? "0 4px" : 0,
                    borderRadius: isToday ? 5 : 0,
                    background: isToday ? "var(--accent)" : "transparent",
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                    fontWeight: isToday ? 600 : 400,
                    letterSpacing: "0.2px",
                    color: isToday
                      ? "var(--accent-fg)"
                      : outside
                        ? "var(--text-dim)"
                        : "var(--text-muted)",
                  }}
                >
                  {Number(date.slice(8, 10))}
                </span>
                {holiday ? (
                  <span
                    title={holiday}
                    style={{
                      fontSize: 10,
                      color: "var(--accent-text)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {holiday}
                  </span>
                ) : null}
              </div>

              {/* Der Zusatzknopf fuer einen neuen Termin direkt am Tag.
                  Desktop: nur bei Hover/Fokus sichtbar (CSS-Modul), aber per
                  Tastatur erreichbar. Mobil wird er nicht gerendert — dort
                  oeffnet ein Klick auf die Zelle die Tagesuebersicht. */}
              {!compact ? (
                <button
                  type="button"
                  data-cal-add={date}
                  aria-label={t("calendar.addEventOn", { date: formatGermanDate(date) })}
                  title={t("calendar.addEventOn", { date: formatGermanDate(date) })}
                  className={styles.add}
                  onClick={(clickEvent) => {
                    clickEvent.stopPropagation();
                    onCreate(date, null, clickEvent.currentTarget);
                  }}
                  style={{
                    position: "absolute",
                    top: 4,
                    right: 4,
                    zIndex: 2,
                    width: 24,
                    height: 24,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                    border: "1px solid var(--border-strong)",
                    borderRadius: "var(--radius-control)",
                    background: "var(--bg-panel)",
                    color: "var(--accent-text)",
                    cursor: "pointer",
                  }}
                >
                  <Plus size={14} strokeWidth={2.4} aria-hidden="true" />
                </button>
              ) : null}

              {shownEvents.map((event) => (
                <EventChip
                  key={`${event.id}-${date}`}
                  event={event}
                  compact={compact}
                  onDragStart={(dragEvent) => {
                    dragEvent.dataTransfer.setData("text/plain", event.id);
                    dragEvent.dataTransfer.effectAllowed = "move";
                  }}
                />
              ))}

              {/* Die Termine, die nicht mehr passen, werden nicht
                  verschwiegen: der Hinweis nennt ihre Zahl. Er ist kein
                  eigener Knopf mehr — ein Klick auf die Zelle oeffnet
                  ohnehin die Uebersicht, und ein zweites Ziel in derselben
                  Zelle waere ein zweiter Tab-Stopp ohne eigene Wirkung. */}
              {hiddenCount > 0 ? (
                <div
                  title={t("calendar.more", { count: hiddenCount })}
                  className="os-num"
                  style={{
                    position: "relative",
                    zIndex: 1,
                    pointerEvents: "none",
                    marginTop: 2,
                    // Die Zelle zeigt die Zahl als „+N weitere“ (dieselbe
                    // Form wie in der Vorlage). Schmal 10 px Monoschrift,
                    // damit der Hinweis in die ~50 px breite Zelle passt.
                    padding: compact ? "1px 0" : "0 5px",
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-mono)",
                    fontSize: compact ? 10 : 10,
                    fontWeight: 500,
                    letterSpacing: compact ? "0" : "0.2px",
                    lineHeight: 1.3,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  +{t("calendar.more", { count: hiddenCount })}
                </div>
              ) : null}

              {dayEvents.length === 0 && !holiday && isToday ? (
                <div
                  style={{
                    position: "relative",
                    zIndex: 1,
                    pointerEvents: "none",
                    fontFamily: "var(--font-mono)",
                    fontSize: 9,
                    letterSpacing: "0.4px",
                    color: "var(--text-dim)",
                  }}
                >
                  {t("calendar.noEvents")}
                </div>
              ) : null}
            </div>
          );
        })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Die Wochen- und die Tagesansicht: eine Stundenskala ueber den Tagen.
 *
 * Die beiden Ansichten unterscheiden sich nur in der Zahl der Spalten — der
 * Rest des Aufbaus ist derselbe. Deshalb sind sie eine Komponente mit einem
 * Schalter, und nicht zwei.
 */
function TimeGrid({
  days,
  events,
  holidays,
  compact,
  onCreate,
  onMove,
  onOpenDay,
}: {
  days: string[];
  events: CalendarEvent[];
  holidays: Map<string, string>;
  /** Schmaler Bildschirm: kompakte Achse, lesbare Spalten, Woche scrollt waagerecht. */
  compact: boolean;
  onCreate: (date: string, time: string | null, trigger?: HTMLElement | null) => void;
  onMove: (event: CalendarEvent, target: MoveTarget) => void;
  /** Oeffnet die Tagesuebersicht: aus der Kopfzelle und aus einem Terminblock eines Tages. */
  onOpenDay: (date: string, trigger: HTMLElement | null) => void;
}) {
  const t = useCalendarText();
  /** Der heutige Tag — die Kopfzelle, die der Schein markiert. */
  const todayDate = todayDateString();
  /** Die Breite der Stundenskala — schmal, wenn der Bildschirm es ist. */
  const axisWidth = compact ? TIME_AXIS_WIDTH_SMALL : TIME_AXIS_WIDTH;
  /**
   * Die Vorlage der Tagesspalten.
   *
   * Schmal und mehr als ein Tag: eine lesbare Mindestspalte und waagerechtes
   * Scrollen im Bereich darunter. Die Tagesansicht hat nur eine Spalte und
   * bleibt ohne Scrollen. Desktop behaelt seine 120-px-Mindestbreite.
   */
  const singleDay = days.length === 1;
  const columnMin = compact ? TIME_COLUMN_MIN_WIDTH_SMALL : TIME_COLUMN_MIN_WIDTH;
  const columnTemplate = compact && singleDay
    ? "minmax(0, 1fr)"
    : `minmax(${columnMin}px, 1fr)`;
  const gridMinWidth = compact
    ? singleDay
      ? 0
      : WEEK_MIN_WIDTH_MOBILE
    : axisWidth + days.length * columnMin;
  /** Die Ganztagestermine eines Tages. */
  const allDayOf = (date: string) =>
    events.filter((event) => event.allDay && eventSpansDay(event, date));

  /**
   * Die Termine mit Uhrzeit, die den Tag beruehren.
   *
   * Geprueft wird der *beruehrte* Tag und nicht der Starttag: ein Termin von
   * 23:00 bis 00:30 gehoert zu beiden Tagen, und im Tagesraster des zweiten
   * Tages muss sein Ende um 24:00 zu sehen sein.
   */
  const timedOf = (date: string) =>
    events.filter((event) => !event.allDay && eventSpansDay(event, date));

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/*
        * Der Bereich, in dem die Ansicht scrollt.
        *
        * Neben der Stundenskala (56 Pixel) braucht jeder Tag eine gewisse
        * Mindestbreite — sonst ist ein Termin mit Uhrzeit nicht lesbar. Bei
        * sieben Tagen ist das in einem schmalen Panel nicht mehr darstellbar.
        *
        * Deshalb hat der Raster eine Mindestbreite, und *diese* Area
        * scrollt waagerecht. Nicht die Seite: eine Seite, die seitlich
        * scrollt, verschiebt beim Scrollen das ganze Fenster.
        *
        * Auf dem schmalen Bildschirm bleibt die Mindestbreite fuer die
        * Wochenansicht erhalten (760 px Innenbreite), damit Termintitel
        * nicht auf wenige Pixel gequetscht werden; die Tagesansicht hat nur
        * eine Spalte und braucht kein Scrollen.
        *
        * Senkrecht scrollt diese Area dagegen **immer**: der Tag ist 24
        * Stunden hoch (88 Pixel je Stunde = 2112 Pixel), und die passt auf
        * kein Display. Auf dem Handy waere `hidden` das Ende des Rasters bei
        * etwa 18 Uhr. Nur die Seite scrollt nicht — die Kopfzeile bleibt
        * stehen.
        */}
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: compact && singleDay ? "hidden" : "auto" }}>
        <div
          style={{
            minWidth: gridMinWidth,
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Die Ganztagestermine stehen ueber dem Raster, nicht darin. */}
          <div
            style={{
              display: "grid",
              // `minmax` statt `1fr`: die Spalte *darf* schrumpfen, aber
              // nicht unter ihre Mindestbreite — sonst ist ein Tag so breit
              // wie ein Pixel und ein Termin unlesbar.
              gridTemplateColumns: `${axisWidth}px repeat(${days.length}, ${columnTemplate})`,
              borderBottom: "1px solid var(--border)",
              flexShrink: 0,
              // Die Datumszeile bleibt beim Scrollen stehen: bei 20 Uhr ist
              // sie sonst laengst aus dem Bild, und die Spalte darunter
              // waere ohne ihren Tag nicht mehr lesbar. `var(--bg)` ist
              // deckend — die Stundenlinien duerfen nicht durchscheinen.
              position: "sticky",
              top: 0,
              zIndex: 2,
              background: "var(--bg-panel)",
            }}
          >
            <div />
            {days.map((date) => {
              const weekend = weekdayIndex(date) >= 5;
              const dayCount = events.filter((event) => eventSpansDay(event, date)).length;
              const dayLabel = dayCount === 0
                ? t("calendar.noEvents")
                : t(dayCount === 1 ? "calendar.eventCountOne" : "calendar.eventCountMany", { count: dayCount });
              return (
                <div
                  key={date}
                  data-cal-dayhead="true"
                  data-cal-date={date}
                  data-cal-today={date === todayDate ? "true" : undefined}
                  data-cal-weekend={weekend ? "true" : undefined}
                  onClick={(clickEvent) => {
                    onOpenDay(date, clickEvent.currentTarget.querySelector<HTMLElement>("[data-cal-open-day]"));
                  }}
                  style={{
                    position: "relative",
                    padding: compact ? "3px 2px" : "5px 6px",
                    // Schmal ist der Tageskopf die einzige Flaeche, die den
                    // Tag in der Woche oeffnet; 44 px sind die kleinste
                    // sichere Touchhoehe. `border-box` haelt die Polsterung
                    // innerhalb der 44 px, statt sie obendrauf zu legen.
                    minHeight: compact ? 44 : undefined,
                    boxSizing: compact ? "border-box" : undefined,
                    borderRight: "1px solid var(--border)",
                    background: date === todayDate
                      ? "var(--accent-softer)"
                      : weekend
                        ? WEEKEND_BG
                        : "var(--bg-panel)",
                    boxShadow: date === todayDate ? "inset 0 -3px 0 var(--accent)" : "none",
                  }}
                >
                  {/* Dieselbe Tagesuebersicht wie in der Monatszelle: die
                      Kopfzelle ist in dieser Ansicht der Tag, und der Klick
                      haengt aus demselben Grund an ihr statt am Knopf — auch
                      ein Ganztags-Chip oeffnet die Uebersicht. Der
                      Stundenklick darunter legt weiterhin direkt an — dort
                      zielt der Nutzer auf eine Stunde, nicht auf einen Tag. */}
                  <button
                    type="button"
                    data-cal-open-day="true"
                    aria-label={`${formatGermanLongDate(date)}, ${dayLabel}`}
                    style={{
                      position: "absolute",
                      inset: 0,
                      zIndex: 0,
                      padding: 0,
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                    }}
                  />
                  <div
                    className="os-num"
                    style={{
                      position: "relative",
                      zIndex: 1,
                      pointerEvents: "none",
                      fontFamily: "var(--font-mono)",
                      fontSize: 11,
                      fontWeight: 500,
                      letterSpacing: "0.2px",
                      color: date === todayDate ? "var(--accent-text)" : "var(--text-muted)",
                    }}
                  >
                    {Number(date.slice(8, 10))}.
                  </div>
                  {holidays.get(date) ? (
                    <div
                      style={{ position: "relative", zIndex: 1, pointerEvents: "none", fontSize: 10, color: "var(--accent-text)" }}
                    >
                      {holidays.get(date)}
                    </div>
                  ) : null}
                  {allDayOf(date).map((event) => (
                    <EventChip
                      key={event.id}
                      event={event}
                      compact={compact}
                      onDragStart={(dragEvent) => {
                        dragEvent.dataTransfer.setData("text/plain", event.id);
                      }}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          {/* Die Stundenskala. */}
          <div style={{ display: "grid", gridTemplateColumns: `${axisWidth}px repeat(${days.length}, ${columnTemplate})`, flex: 1, minHeight: HOUR_HEIGHT * (MINUTES_PER_DAY / 60) }}>
        {/* Skala und Tagesspalten liegen ueber dem Wafer (z-index 0): Stunden-
            zahlen, Linien und Terminbloecke bleiben lesbar, waehrend der Schein
            durch die transparenten Zellen dahinter sichtbar bleibt. */}
        <div style={{ position: "relative", zIndex: 1 }}>
          {Array.from({ length: MINUTES_PER_DAY / 60 }, (_, hour) => (
            <div
              key={hour}
              className="os-num"
              style={{
                height: HOUR_HEIGHT,
                position: "relative",
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                letterSpacing: "0.4px",
                color: "var(--text-dim)",
                textAlign: "right",
                paddingRight: 6,
              }}
            >
              <span style={{ position: "relative", top: "-6px" }}>
                {String(hour).padStart(2, "0")}
              </span>
            </div>
          ))}
        </div>

        {days.map((date) => (
          <div
            key={date}
            data-cal-weekend={weekdayIndex(date) >= 5 ? "true" : undefined}
            style={{
              borderRight: "1px solid var(--border)",
              position: "relative",
              zIndex: 1,
              background: weekdayIndex(date) >= 5 ? WEEKEND_BG : "none",
            }}
          >
            {Array.from({ length: MINUTES_PER_DAY / 60 }, (_, hour) => (
              <div
                key={hour}
                onClick={(clickEvent) => onCreate(date, `${String(hour).padStart(2, "0")}:00`, clickEvent.currentTarget)}
                onDragEnter={(dragEvent) => {
                  // `dragenter` ist das Ereignis, das Chromium beim *Betreten*
                  // der Stundenzelle feuert; `dragover` folgt erst mit der
                  // naechsten Mausbewegung. **Beide** muessen abgebrochen
                  // werden — sonst ist der Vorgang beim Loslassen nicht
                  // angenommen und der Browser verweigert den Fall. Siehe
                  // die gleiche Erklaerung an der Tageszelle der
                  // Monatsansicht.
                  dragEvent.preventDefault();
                }}
                onDragOver={(dragEvent) => {
                  dragEvent.preventDefault();
                  dragEvent.dataTransfer.dropEffect = "move";
                }}
                onDrop={(dropEvent) => {
                  dropEvent.preventDefault();
                  const id = dropEvent.dataTransfer.getData("text/plain");
                  const source = events.find((candidate) => candidate.id === id);
                  if (!source) return;
                  void onMove(source, { kind: "slot", date, minute: hour * 60 });
                }}
                style={{
                  height: HOUR_HEIGHT,
                  borderBottom: "1px solid var(--border)",
                  cursor: "pointer",
                }}
              />
            ))}

            {/* Die Termine mit Uhrzeit liegen absolut ueber dem Raster. */}
            {timedOf(date).map((event) => {
              // `eventSegmentForDay` liefert nur den Teil des Termins, der
              // auf *diesen* Tag liegt: ein Termin ueber Mitternacht endet
              // hier um 24:00 und beginnt im naechsten Tag um 00:00.
              const segment = eventSegmentForDay(event, date);
              if (!segment) return null;
              const position = segment;
              const palette = eventChipPalette(event);
              // 15 Minuten sind 22 px hoch; ein kuerzerer Termin bekommt
              // dieselbe Mindesthoehe, damit Titel und Zeit lesbar bleiben.
              const short = position.height * MINUTE_HEIGHT <= 28;
              return (
                <div
                  key={event.id}
                  draggable
                  onDragStart={(dragEvent) => {
                    dragEvent.dataTransfer.setData("text/plain", event.id);
                    dragEvent.dataTransfer.effectAllowed = "move";
                  }}
                  // Der Block oeffnet die Uebersicht seines Tages, nicht den
                  // Termin: ein kurzer Termin ist im Raster ein duennes Ziel,
                  // und der Nachbarblock liegt daneben. Der Fokus kehrt an
                  // den Tageskopf zurueck — derselbe Weg wie aus der
                  // Monatszelle.
                  onClick={() => {
                    onOpenDay(date, document.querySelector<HTMLElement>(`[data-cal-dayhead][data-cal-date="${date}"] [data-cal-open-day]`));
                  }}
                  title={`${event.title} · ${event.start.slice(11)}–${event.end.slice(11)}`}
                  style={{
                    position: "absolute",
                    top: position.top * MINUTE_HEIGHT,
                    height: position.height * MINUTE_HEIGHT,
                    minHeight: 22,
                    boxSizing: "border-box",
                    left: 2,
                    right: 2,
                    display: short ? "flex" : "block",
                    flexDirection: short ? "row" : undefined,
                    alignItems: short ? "center" : undefined,
                    gap: short ? 4 : undefined,
                    border: "1px solid var(--border)",
                    borderLeft: `3px solid ${palette.bar}`,
                    borderRadius: 4,
                    background: palette.background,
                    color: palette.ink,
                    padding: short ? "0 5px" : "2px 5px",
                    fontSize: 11,
                    lineHeight: 1.25,
                    overflow: "hidden",
                    cursor: "grab",
                  }}
                >
                  <div
                    style={{
                      flex: short ? "1 1 auto" : undefined,
                      minWidth: 0,
                      fontWeight: 500,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {event.title}
                  </div>
                  <div
                    className="os-num"
                    style={{
                      flexShrink: short ? 0 : undefined,
                      fontFamily: "var(--font-mono)",
                      color: "inherit",
                      fontSize: 9.5,
                      letterSpacing: "0.3px",
                    }}
                  >
                    {event.start.slice(11)}–{event.end.slice(11)}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
          </div>
        </div>
      </div>

      {events.length === 0 ? (
        <div
          style={{
            position: "relative",
            zIndex: 1,
            padding: "24px",
            textAlign: "center",
            color: "var(--text-dim)",
            fontSize: 11,
            fontFamily: "var(--font-mono)",
            letterSpacing: "0.4px",
          }}
        >
          {t("calendar.noEventsHint")}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Ein Termin als Chip.
 *
 * Der Chip ist der Griff zum Ziehen. `draggable` auf dem Chip und nicht auf
 * der ganzen Zelle: der Ziehen-Mauszeiger soll nur ueber dem Termin
 * erscheinen.
 *
 * Einen eigenen Klick hat der Chip nicht: sein Klick blubbert in die Zelle
 * der Monatsansicht (oder in den Tageskopf der Wochenansicht) und oeffnet
 * dort die Tagesuebersicht — wie jeder andere Klick in den Tag. Ein Klick auf
 * einen Chip fuehrte frueher direkt in den Termin-Dialog; bei vielen Terminen
 * auf einem Tag traf man dabei leicht den Nachbarn. Gewaehlt wird jetzt erst
 * in der Uebersicht, wo die Zeilen 44 Pixel hoch sind und die Liste scrollt.
 *
 * ### Warum der gezogene Termin im `dataTransfer` reist und nicht im State
 *
 * Der natuerliche Weg waere ein State-Feld "dieser Termin wird gerade
 * gezogen". Er ist aber der falsche: `setDragging` in `onDragStart` loest ein
 * Rendern aus, und Chromium **bricht den Zug ab**, wenn das Quellelement
 * waehrend des Ziehens ersetzt wird. Gemessen im Browser: mit dem State-Feld
 * endete der Zug nach dem ersten `dragover` auf dem Chip, mit dem
 * `dataTransfer` kommt er am Ziel an.
 *
 * Das `dataTransfer` ist ohnehin der richtige Ort: es gehoert zum Zug, nicht
 * zur Oberflaeche, und es ueberlebt ein Rendern.
 */
function EventChip({
  event,
  onDragStart,
  compact = false,
}: {
  event: CalendarEvent;
  onDragStart: (event: React.DragEvent) => void;
  /** Schmal: ohne Uhrzeit und mit knappem Innenabstand, damit der Titel Platz hat. */
  compact?: boolean;
}) {
  const palette = eventChipPalette(event);
  return (
    <div
      draggable
      data-cal-chip="true"
      onDragStart={onDragStart}
      title={`${event.title} · ${formatGermanDate(event.start.slice(0, 10))}`}
      style={{
        // `position: relative` hebt den Chip ueber die Flaeche seiner Zelle —
        // er bleibt klickbar, und beim Ziehen ueber ihn trifft es die Zelle
        // darunter, die das Abholziel ist.
        position: "relative",
        zIndex: 1,
        display: "flex",
        alignItems: "baseline",
        gap: compact ? 0 : 4,
        marginTop: 2,
        padding: compact ? "0 3px" : "1px 5px",
        // Dokumentierte MD5-Ausnahme: Monats-Chips sind 19–20 px hoch und
        // damit kleiner als das 44-px-Touchziel; die Zelle bleibt ein
        // 88-px-Ziel und ein Klick oeffnet die Tagesuebersicht.
        minHeight: compact ? 19 : 20,
        minWidth: compact ? 0 : undefined,
        maxWidth: compact ? "100%" : undefined,
        border: "1px solid var(--border)",
        borderLeft: `3px solid ${palette.bar}`,
        borderRadius: 4,
        background: palette.background,
        color: palette.ink,
        fontSize: 11,
        lineHeight: compact ? "17px" : "14px",
        whiteSpace: "nowrap",
        overflow: "hidden",
        cursor: "grab",
      }}
    >
      {event.allDay || compact ? null : (
        <span
          className="os-num"
          style={{
            flexShrink: 0,
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            letterSpacing: "0.2px",
            color: palette.ink,
          }}
        >
          {event.start.slice(11, 16)}
        </span>
      )}
      <span
        style={{
          minWidth: compact ? 0 : undefined,
          flex: compact ? "1 1 auto" : undefined,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: palette.ink,
        }}
      >
        {event.title}
      </span>
    </div>
  );
}
