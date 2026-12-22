"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MoreVertical, Plus } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { useScheduledTasks, type ScheduledTaskView } from "@/hooks/useScheduledTasks";
import { useScheduledSettings } from "@/hooks/useScheduledSettings";
import { CwdPicker } from "./CwdPicker";
import { describeSchedule, parseSchedule, SCHEDULE_PRESETS, ScheduleError, type ScheduleDescription } from "@/lib/schedule";
import { formatSchedule } from "@/lib/schedule-format";
import {
  toCron,
  toEditorValue,
  WEEKDAY_VALUES,
  weekdayLabelKey,
  type EditorValue,
} from "@/lib/schedule-editor";
import { MAX_TASK_NAME_LENGTH, MAX_TASK_PROMPT_LENGTH } from "@/lib/scheduled-task-limits";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Die Ansicht der geplanten Aufgaben.
 *
 * ### Was hier bewusst nicht steht
 *
 * Kein Zeitplan-Builder mit Wochenraster und keiner mit Ziehen. Ein Cron-
 * Ausdruck mit fuenf Feldern ist die einzige Form, die der Speicher kennt, und
 * die Voreinstellungen plus ein Feld dafuer sind der ganze Editor. Eine
 * aufwendigere Oberflaeche muesste die Ausdruecke *erzeugen*, die sie spaeter
 * wieder *liest* — und dann gaebe es zwei Wahrheiten ueber denselben Lauf.
 *
 * Die relative Zeit ("in 12 Min.") wird *im Browser* aus dem serverseitigen
 * `nextRun` gerechnet: die absolute Zeit kommt vom Server (dessen Zone gilt),
 * die relative ist eine Anzeige, die ohnehin jede Sekunde anders lautet.
 */

/** Der Zustand des Dialogs: `null` heisst geschlossen. */
type DialogState = { mode: "create" } | { mode: "edit"; task: ScheduledTaskView } | null;

/**
 * Ein Eintrag aus `modelList` — der Liste mit Provider-Angabe.
 *
 * `models` in derselben Antwort ist ein `Record<string, string>`
 * (`"provider:id" → Anzeigename`) und **keine** Liste; wer es als Liste
 * behandelt, bekommt `.map is not a function` beim Rendern. Dieselbe
 * Aufteilung wie in `components/ChatInput.tsx` und
 * `components/ModelRolesPanel.tsx`.
 */
interface ModelsResponse {
  modelList?: { id: string; name: string; provider: string }[];
}

/** Ein Modell, wie die Auswahl im Dialog es braucht. */
interface ModelOption {
  provider: string;
  modelId: string;
  name: string;
}

/**
 * "in 12 Min." / "vor 3 Std." / "gleich".
 *
 * `null` heisst nicht "unbekannt", sondern "es gibt keinen naechsten Lauf" —
 * und das sagt der Aufrufer anders.
 */
function relativeTime(targetMs: number, nowMs: number, t: (key: string, params?: Record<string, string | number>) => string): string {
  const deltaMs = targetMs - nowMs;
  const future = deltaMs >= 0;
  const minutes = Math.round(Math.abs(deltaMs) / 60_000);
  if (minutes < 1) return future ? t("scheduled.timeNow") : t("scheduled.timePastMinutes", { count: 0 });
  if (minutes < 60) return future ? t("scheduled.timeMinutes", { count: minutes }) : t("scheduled.timePastMinutes", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return future ? t("scheduled.timeHours", { count: hours }) : t("scheduled.timePastHours", { count: hours });
  const days = Math.round(hours / 24);
  return future ? t("scheduled.timeDays", { count: days }) : t("scheduled.timePastDays", { count: days });
}

/**
 * Ein `ScheduleDescription` in der Sprache der Oberflaeche.
 *
 * `lib/schedule.ts` ist sprachlos und liefert nur die Form; die Woerter stehen
 * im Katalog. Die Uhrzeit bleibt `HH:MM` — sie ist eine Zeit, kein Satz, und
 * wird in jeder Sprache gleich gelesen. `weekday` ist `Date#getDay`, also
 * `0` = Sonntag, und wird ueber dieselbe Tabelle benannt wie das Auswahlfeld.
 */
function describeIn(
  description: ScheduleDescription | null,
  t: (key: string, params?: Record<string, string | number>) => string,
  locale: string,
): string | null {
  if (description === null) return null;
  const clock = (hour: number, minute: number) =>
    `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  switch (description.kind) {
    case "everyMinute": return t("scheduled.describeEveryMinute");
    case "everyMinutes": return t("scheduled.describeEveryMinutes", { count: description.step });
    // Minute 0 heisst "jede Stunde"; jede andere Minute ist eine eigene Zeile,
    // weil "stuendlich" sie nicht nennt.
    case "hourly": return description.minute === 0
      ? t("scheduled.describeHourly")
      : t("scheduled.describeHourlyAtMinute", { count: description.minute });
    case "daily": return t("scheduled.describeDaily", { time: clock(description.hour, description.minute) });
    case "weekdays": return t("scheduled.describeWeekdays", { time: clock(description.hour, description.minute) });
    case "weekly": return t("scheduled.describeWeekly", {
      weekday: t(weekdayLabelKey(String(description.weekday))),
      time: clock(description.hour, description.minute),
    });
    // Der Katalog deckt die einfachen Formen ab; die uebrigen Cron-Formen
    // bekommen auf Deutsch einen Klartext-Satz, anderssprachig bleibt der
    // Ausdruck stehen.
    case "custom": return (locale === "de" ? formatSchedule(description.expression) : null) ?? description.expression;
  }
}

/** Eine absolute Zeit in der Zone des Browsers — dieselbe Form wie im Kalender. */
function absoluteTime(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const inputStyle = {
  width: "100%",
  minWidth: 0,
  padding: "8px 10px",
  fontSize: 12.5,
  fontFamily: "var(--font-body, inherit)",
  color: "var(--text)",
  background: "var(--bg)",
  border: "1px solid var(--border-strong)",
  borderRadius: "var(--radius-control)",
  boxSizing: "border-box" as const,
};

const labelStyle = {
  display: "block",
  fontSize: 11,
  fontWeight: 600,
  fontFamily: "var(--font-mono)",
  letterSpacing: "0.06em",
  textTransform: "uppercase" as const,
  color: "var(--text-muted)",
  marginBottom: 5,
};

/** Ein Handlungsknopf der Zeile oder des Dialogs: Haarlinie, Inter 500. */
const ghostButton = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  height: 32,
  padding: "0 12px",
  fontSize: 12.5,
  fontWeight: 500,
  fontFamily: "var(--font-body, inherit)",
  cursor: "pointer",
  border: "1px solid var(--border-strong)",
  background: "var(--bg-panel)",
  color: "var(--text)",
  borderRadius: "var(--radius-control)",
  whiteSpace: "nowrap" as const,
} as const;

/** Der Primaerknopf: Akzentplatte mit Tastenkontrast, Kontrollradius. */
const primaryPlate = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  height: 34,
  padding: "0 14px",
  fontSize: 12.5,
  fontWeight: 600,
  fontFamily: "var(--font-body, inherit)",
  cursor: "pointer",
  border: "1px solid var(--plate)",
  background: "var(--plate)",
  color: "var(--plate-ink)",
  borderRadius: "var(--radius-control)",
  whiteSpace: "nowrap" as const,
} as const;

/** Loeschen ist eine Fehlerflaeche (12 % Rot + Haarlinie), keine rote Platte. */
const dangerPlate = {
  ...ghostButton,
  color: "var(--danger)",
  border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)",
  background: "color-mix(in srgb, var(--danger) 12%, transparent)",
} as const;

/** Ein Eintrag im Kebab-Menue der Aufgabenkarte. */
const menuItemStyle = {
  display: "flex",
  alignItems: "center",
  width: "100%",
  height: 34,
  padding: "0 8px",
  border: "none",
  background: "none",
  color: "var(--text)",
  fontFamily: "var(--font-body, inherit)",
  fontSize: 12.5,
  fontWeight: 500,
  textAlign: "left" as const,
  cursor: "pointer",
  borderRadius: "var(--radius-control)",
  whiteSpace: "nowrap" as const,
} as const;

export function ScheduledTasksView({ onOpenSession }: {
  /**
   * Eine Sitzung im normalen Chat oeffnen.
   *
   * Der Link "Sitzung oeffnen" fuehrt in die Ansicht, in der der Lauf
   * tatsaechlich steht — es gibt keinen zweiten Ort, an dem man eine Sitzung
   * ansieht.
   */
  onOpenSession?: (sessionId: string) => void;
}) {
  const { t } = useI18n();
  const { tasks, error, reload, create, update, remove, runNow } = useScheduledTasks();
  /**
   * Die Ordnerliste und die Konto-Home fuer das Auswahlfeld im Dialog.
   *
   * Aus den *Einstellungen* und nicht aus `/api/projects`: die Einstellungen
   * liefern schon genau die Ordner, die `assertUsableCwd` akzeptiert, und ein
   * zweiter Aufruf waere eine zweite Liste mit einem zweiten Cache.
   */
  const { settings: cwdSettings } = useScheduledSettings();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  /**
   * Die Kennung der Aufgabe, die gerade von Hand laeuft — `null`, wenn keine.
   *
   * Nur eine gleichzeitige Anfrage: ein zweiter Klick auf dieselbe Zeile
   * waehrend des Starts wuerde eine zweite Session oeffnen, und das ist nicht,
   * was der Klick bedeutet.
   */
  const [runningId, setRunningId] = useState<string | null>(null);
  /**
   * Der Grund eines gescheiterten Handstarts, pro Aufgabe.
   *
   * Er steht an der Zeile und nicht in der Meldungsleiste der Ansicht: die
   * Zeile ist der Ort, an dem geklickt wurde, und bei mehreren Aufgaben waere
   * eine gemeinsame Zeile nicht zuzuordnen.
   */
  const [runError, setRunError] = useState<{ id: string; text: string } | null>(null);


  /**
   * Der Fehler eines Schreibvorgangs in der Sprache der Oberflaeche.
   *
   * `409` und `503` sind keine gewoehnlichen Fehlschläge, sondern Zustaende:
   * die Datei stammt aus einer anderen Schemafassung, oder ein anderer Prozess
   * haelt gerade die Sperre. Fuer beide gibt es einen uebersetzten Satz, weil
   * der Servertext eine Entwicklerzeile ist ("written by another version and
   * this build writes 1") und dem Nutzer nicht sagt, was er tun kann.
   *
   * Alles andere — ein unbekanntes Modell, ein zu langer Prompt — behaelt den
   * Servertext: er nennt das Feld, und `docs/i18n.md` verbietet, ihn ueber
   * seine Formulierung zu uebersetzen. Diese Funktion bildet deshalb den
   * Status ab und sucht nicht im Text.
   */
  const failureText = useCallback((cause: unknown, fallback = "scheduled.saveFailed"): string => {
    const status = (cause as { status?: number } | null)?.status;
    if (status === 409) return t("scheduled.saveFailedVersion");
    if (status === 503) return t("scheduled.saveFailedLock");
    const detail = cause instanceof Error ? cause.message : String(cause);
    return status === undefined ? t(fallback) : `${t(fallback)} ${detail}`;
  }, [t]);

  /**
   * "Jetzt ausfuehren" — derselbe Weg wie der Zeitplan, nur von Hand.
   *
   * Der Status der Antwort wird genauso abgebildet wie beim Speichern
   * (`failureText`): `503` heisst "gerade gesperrt", alles andere behaelt den
   * Servertext als Detail. Der Start scheitert zum Beispiel an einem Modell,
   * das die Registrierung nicht mehr kennt.
   */
  const handleRunNow = useCallback(async (task: ScheduledTaskView) => {
    setActionError(null);
    setRunError(null);
    setRunningId(task.id);
    try {
      await runNow(task.id);
    } catch (cause) {
      setRunError({ id: task.id, text: failureText(cause, "scheduled.runFailed") });
    } finally {
      setRunningId(null);
    }
  }, [runNow, failureText]);

  /**
   * "Jetzt" fuer die relativen Zeiten, jede halbe Minute neu.
   *
   * Ohne diesen Takt stuende "in 1 Min." auch noch eine Stunde spaeter da.
   * Ein Intervall und nicht ein Timer pro Zeile: die Anzeige ist eine
   * Eigenschaft der Ansicht, nicht der einzelnen Aufgabe.
   */
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const toggleEnabled = useCallback(async (task: ScheduledTaskView) => {
    setActionError(null);
    try {
      await update(task.id, { enabled: !task.enabled });
    } catch (cause) {
      setActionError(failureText(cause));
    }
  }, [update, failureText]);

  const handleDelete = useCallback(async (task: ScheduledTaskView) => {
    setActionError(null);
    setBusy(true);
    try {
      await remove(task.id);
      setDialog(null);
    } catch (cause) {
      setActionError(failureText(cause));
    } finally {
      setBusy(false);
    }
  }, [remove, failureText]);

  /** Die Aufgabenliste — `null` heisst "noch nicht geladen". */
  const list = tasks;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        background: "var(--bg)",
        color: "var(--text)",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          padding: "16px 20px 12px",
          borderBottom: "1px solid var(--border)",
          background: "var(--bg-panel)",
          flexShrink: 0,
        }}
      >
        <h1 className="omp-page-title">{t("scheduled.title")}</h1>
        <button
          type="button"
          onClick={() => { setActionError(null); setDialog({ mode: "create" }); }}
          className="max-sm:min-h-[44px]"
          style={{
            marginLeft: "auto",
            ...primaryPlate,
          }}
        >
          <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
          {t("scheduled.newTask")}
        </button>
      </header>

      {actionError ? (
        <p style={{ margin: 0, padding: "8px 20px", fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--danger)", borderBottom: "1px solid color-mix(in srgb, var(--danger) 40%, transparent)", background: "color-mix(in srgb, var(--danger) 8%, transparent)" }} role="alert">
          {actionError}
        </p>
      ) : null}

      <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", padding: "16px 20px 28px" }}>
        {error && list === null ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: "var(--danger)" }} role="alert">
              {t("scheduled.loadFailed")}
            </p>
            <button
              type="button"
              onClick={() => void reload()}
              className="max-sm:min-h-[44px]"
              style={ghostButton}
            >
              {t("scheduled.retry")}
            </button>
          </div>
        ) : list === null ? (
          <p className="omp-meta" style={{ margin: 0 }}>{t("scheduled.loading")}</p>
        ) : list.length === 0 ? (
          <div
            className="omp-card"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              gap: 10,
              padding: "52px 24px",
              maxWidth: 620,
              margin: "28px auto 0",
              width: "100%",
            }}
          >
            <p style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em", lineHeight: 1.2 }}>
              {t("scheduled.empty")}
            </p>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)", maxWidth: "56ch", lineHeight: 1.6 }}>
              {t("scheduled.emptyHint")}
            </p>
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {list.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                nowMs={nowMs}
                onToggle={() => void toggleEnabled(task)}
                onEdit={() => { setActionError(null); setDialog({ mode: "edit", task }); }}
                onRunNow={() => void handleRunNow(task)}
                onDelete={() => void handleDelete(task)}
                running={runningId === task.id}
                runError={runError?.id === task.id ? runError.text : null}
                runCwd={task.cwd ?? cwdSettings?.defaultCwd ?? cwdSettings?.home ?? ""}
                onOpenSession={onOpenSession}
              />
            ))}
          </ul>
        )}
      </div>

      {dialog ? (
        <TaskDialog
          task={dialog.mode === "edit" ? dialog.task : null}
          busy={busy}
          error={actionError}
          home={cwdSettings?.home ?? ""}
          folders={cwdSettings?.folders ?? []}
          defaultCwd={cwdSettings?.defaultCwd ?? null}
          onCancel={() => { setActionError(null); setDialog(null); }}
          onSave={async (input, id) => {
            setActionError(null);
            setBusy(true);
            try {
              if (id === null) await create(input);
              else await update(id, input);
              setDialog(null);
            } catch (cause) {
              setActionError(failureText(cause));
            } finally {
              setBusy(false);
            }
          }}
          onDelete={async (id) => {
            const task = list?.find((entry) => entry.id === id);
            if (task) await handleDelete(task);
          }}
        />
      ) : null}
    </div>
  );
}

/** Eine Aufgabe als Aufgabenkarte mit einer Aktionsreihe. */
function TaskRow({ task, nowMs, onToggle, onEdit, onRunNow, onDelete, running, runError, runCwd, onOpenSession }: {
  task: ScheduledTaskView;
  nowMs: number;
  onToggle: () => void;
  onEdit: () => void;
  onRunNow: () => void;
  onDelete: () => void;
  /** Der Start dieser Aufgabe laeuft gerade. */
  running: boolean;
  /** Warum der letzte Handstart dieser Aufgabe gescheitert ist. */
  runError: string | null;
  /** Wo der Lauf startet: eigener Ordner, sonst Standardordner, sonst Home. */
  runCwd: string;
  onOpenSession?: (sessionId: string) => void;
}) {
  const { t, locale } = useI18n();
  const nextRun = task.nextRun;
  const lastRunMs = task.lastRunAt ? Date.parse(task.lastRunAt) : null;
  const localized = describeIn(describeSchedule(task.cron), t, locale);
  const readableSchedule = localized && localized !== task.cron ? localized : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const menuRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnPointerDown = (event: Event) => {
      if (menuRootRef.current && !menuRootRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const closeOnKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnKeyDown);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnKeyDown);
    };
  }, [menuOpen]);

  return (
    <li style={{ listStyle: "none" }}>
      <article
        className="omp-card"
        data-scheduled-task={task.id}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          minWidth: 0,
          padding: "14px 16px 12px",
          background: task.enabled ? "var(--bg-panel)" : "var(--bg-hover)",
          borderStyle: task.enabled ? "solid" : "dashed",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 }}>
          <h2 style={{ margin: 0, minWidth: 0, fontFamily: "var(--font-display)", fontSize: 19, fontWeight: 600, letterSpacing: "-0.01em", lineHeight: 1.2, color: "var(--text)", overflowWrap: "anywhere" }}>
            {task.name}
          </h2>
          {!task.enabled ? (
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 500,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
                border: "1px solid var(--border-strong)",
                borderRadius: 999,
                padding: "2px 8px",
              }}
            >
              {t("scheduled.disable")}
            </span>
          ) : null}
        </div>

        <p style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", fontFamily: "var(--font-mono)", fontSize: 11.5, lineHeight: 1.5, color: "var(--text-muted)" }}>
          {readableSchedule ? (
            <>
              <span style={{ fontWeight: 500 }}>{readableSchedule}</span>
              <span aria-hidden="true">{" · "}</span>
            </>
          ) : null}
          <code style={{ fontFamily: "var(--font-mono)", fontSize: 11.5, color: "var(--text-muted)" }}>{task.cron}</code>
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 2, fontFamily: "var(--font-mono)", fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
          <span className="os-num">
            {t("scheduled.nextRun")}:{" "}
            {nextRun === null
              ? task.enabled
                // Ein eingeschalteter Plan ohne naechsten Lauf ist kein
                // ausgeschalteter: der Ausdruck trifft nie (31. Februar). Ohne
                // diesen Unterschied sahen "ich habe es abgeschaltet" und "der
                // Plan ist tot" gleich aus, und der Nutzer suchte den Fehler an
                // der falschen Stelle.
                ? t("scheduled.neverMatches")
                : t("scheduled.noNextRun")
              : `${relativeTime(nextRun, nowMs, t)} · ${absoluteTime(nextRun)}`}
          </span>
          <span className="os-num">
            {t("scheduled.lastRun")}:{" "}
            {lastRunMs === null ? t("scheduled.neverRun") : `${relativeTime(lastRunMs, nowMs, t)} · ${absoluteTime(lastRunMs)}`}
            {task.lastRunStatus === "ok"
              ? ` · ${t("scheduled.statusOk")}`
              : task.lastRunStatus === "error"
                ? ` · ${t("scheduled.statusError")}`
                : ""}
          </span>
          {/* Der Ordner steht an der Karte, nicht nur im Dialog: "in welchem
              Verzeichnis laeuft das" ist die Frage, die man sich beim Ansehen
              einer Liste stellt, und die Antwort darf nicht zwei Klicks
              entfernt sein. */}
          <span style={{ color: "var(--text-dim)", minWidth: 0, overflowWrap: "anywhere" }}>{runCwd}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
          {/* Der Schalter: Pill, Mono-Label, Akzent nur im aktiven Zustand. */}
          <button
            type="button"
            role="switch"
            aria-checked={task.enabled}
            aria-label={`${t("scheduled.enabled")}: ${task.name}`}
            onClick={onToggle}
            className="max-sm:min-h-[44px]"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              height: 30,
              padding: "0 10px",
              fontSize: 11,
              fontWeight: 500,
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              cursor: "pointer",
              border: `1px solid ${task.enabled ? "var(--accent)" : "var(--border-strong)"}`,
              background: task.enabled ? "var(--accent-soft)" : "var(--bg-panel)",
              color: task.enabled ? "var(--accent-text)" : "var(--text-muted)",
              borderRadius: 999,
              whiteSpace: "nowrap",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "relative",
                width: 28,
                height: 16,
                borderRadius: 999,
                background: task.enabled ? "var(--accent)" : "var(--border-strong)",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 2,
                  left: 2,
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background: "var(--bg-panel)",
                  transform: task.enabled ? "translateX(12px)" : "none",
                }}
              />
            </span>
            {task.enabled ? t("scheduled.enabled") : t("scheduled.enable")}
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="max-sm:min-h-[44px]"
            style={ghostButton}
          >
            {t("scheduled.edit")}
          </button>

          {/* Ein Handstart fragt nicht nach dem Zeitplan: `enabled` sagt, ob der
              Takt die Aufgabe startet, nicht ob ein Mensch sie starten darf. */}
          <button
            type="button"
            onClick={onRunNow}
            disabled={running}
            aria-busy={running}
            className="max-sm:min-h-[44px]"
            style={{
              ...ghostButton,
              cursor: running ? "default" : "pointer",
              color: running ? "var(--text-dim)" : "var(--text)",
              opacity: running ? 0.7 : 1,
            }}
          >
            {running ? <span aria-hidden="true" className="os-live-dot" /> : null}
            {running ? t("scheduled.running") : t("scheduled.runNow")}
          </button>

          <div ref={menuRootRef} style={{ marginLeft: "auto", position: "relative", flexShrink: 0 }}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t("files.contextLabel", { name: task.name })}
              title={t("files.contextLabel", { name: task.name })}
              onClick={() => { setConfirmingDelete(false); setMenuOpen((open) => !open); }}
              className="max-sm:min-h-[44px] max-sm:min-w-[44px]"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 32,
                height: 32,
                padding: 0,
                cursor: "pointer",
                border: "1px solid var(--border-strong)",
                background: "var(--bg-panel)",
                color: "var(--text-muted)",
                borderRadius: "var(--radius-control)",
              }}
            >
              <MoreVertical size={15} strokeWidth={2} aria-hidden="true" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                aria-label={t("files.contextLabel", { name: task.name })}
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 6px)",
                  zIndex: 30,
                  minWidth: 230,
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  padding: 6,
                  background: "var(--bg-panel)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "var(--radius-control)",
                  boxShadow: "var(--shadow-2)",
                }}
              >
                {confirmingDelete ? (
                  <>
                    <p style={{ margin: "2px 4px 6px", fontFamily: "var(--font-mono)", fontSize: 11, lineHeight: 1.45, color: "var(--danger)", whiteSpace: "normal" }}>
                      {t("scheduled.deleteConfirm", { name: task.name })}
                    </p>
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setConfirmingDelete(false); setMenuOpen(false); }}
                        className="max-sm:min-h-[44px]"
                        style={{ ...ghostButton, height: 30, padding: "0 10px", fontSize: 11.5 }}
                      >
                        {t("scheduled.cancel")}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setMenuOpen(false); setConfirmingDelete(false); onDelete(); }}
                        className="max-sm:min-h-[44px]"
                        style={{ ...dangerPlate, height: 30, padding: "0 10px", fontSize: 11.5 }}
                      >
                        {t("scheduled.deleteTask")}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {task.lastRunSessionId && onOpenSession ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setMenuOpen(false); onOpenSession(task.lastRunSessionId!); }}
                        className="max-sm:min-h-[44px]"
                        style={menuItemStyle}
                      >
                        {t("scheduled.openLastRun")}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setConfirmingDelete(true)}
                      className="max-sm:min-h-[44px]"
                      style={{ ...menuItemStyle, color: "var(--danger)" }}
                    >
                      {t("scheduled.deleteTask")}
                    </button>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {runError ? (
          <p style={{ margin: 0, fontFamily: "var(--font-mono)", fontSize: 11.5, color: "var(--warning)" }} role="alert">
            {runError}
          </p>
        ) : null}
      </article>
    </li>
  );
}

/**
 * Der Dialog zum Anlegen und Bearbeiten.
 *
 * ### Warum die Loesch-Rueckfrage im Dialog steht
 *
 * Wie beim Kalender: `window.confirm()` liefert im Desktop-Shell der Anwendung
 * immer `false` (die Webansicht implementiert `runJavaScriptConfirmPanel`
 * nicht und verhaelt sich laut Apple wie "Abbrechen"), und im Browser blockiert
 * sie den Hauptthread. Der erste Klick schaltet deshalb in einen
 * Bestaetigungszustand, der zweite loescht.
 */
function TaskDialog({ task, busy, error, onCancel, onSave, onDelete, home, folders, defaultCwd }: {
  task: ScheduledTaskView | null;
  busy: boolean;
  error?: string | null;
  onCancel: () => void;
  onSave: (input: {
    name: string;
    cron: string;
    prompt: string;
    provider: string;
    modelId: string;
    cwd: string | null;
    enabled: boolean;
  }, id: string | null) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  /** Die waehlbaren Ordner und die Home — dieselbe Quelle wie die Einstellungen. */
  home: string;
  folders: string[];
  /** Der Standardordner des Kontos; `null` heisst "die Home". */
  defaultCwd: string | null;
}) {
  const { t, locale } = useI18n();

  const [name, setName] = useState(task?.name ?? "");
  const [prompt, setPrompt] = useState(task?.prompt ?? "");
  const [cron, setCron] = useState(task?.cron ?? "0 8 * * *");
  const [provider, setProvider] = useState(task?.provider ?? "");
  const [modelId, setModelId] = useState(task?.modelId ?? "");
  const [enabled, setEnabled] = useState(task?.enabled ?? true);
  /**
   * Der Arbeitsordner dieser Aufgabe; `null` heisst "Standardordner des Kontos".
   *
   * `undefined` in der gespeicherten Aufgabe und `null` in diesem Zustand sind
   * dasselbe: keine eigene Angabe. Der Dialog braucht die Unterscheidung nicht,
   * die API schon — deshalb wird beim Speichern `null` geschickt und nicht
   * `undefined`, wenn der Nutzer "Standardordner" gewaehlt hat.
   */
  const [cwd, setCwd] = useState<string | null>(task?.cwd ?? null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [models, setModels] = useState<ModelOption[] | null>(null);
  /**
   * Warum die Modellliste leer ist — oder `null`, wenn sie geladen wurde.
   *
   * `null` und `[]` sind nicht dasselbe: eine geladene Liste ohne Eintraege
   * heisst "es ist kein Modell konfiguriert", eine gescheiterte heisst "wir
   * wissen es nicht". Ohne diesen Zustand sahen beide gleich aus, und der
   * Grund war unsichtbar — dieselbe Anzeige wie `ModelErrorBanner` im
   * Composer (`components/ChatInput.tsx`).
   */
  const [modelsError, setModelsError] = useState<string | null>(null);

  /**
   * Die Modellliste — dieselbe Quelle wie der Composer.
   *
   * Sie wird erst beim Oeffnen des Dialogs geladen: wer nie eine Aufgabe
   * anlegt, soll die Registrierung nicht anfassen.
   *
   * Gelesen wird `modelList`, nicht `models`: letzteres ist in der Antwort
   * von `/api/models` eine Zuordnung `"provider:id" → Name`, und `.map`
   * darauf ist ein TypeError mitten im Rendern — der Dialog ersetzt dann die
   * ganze App durch Next' Fehlerseite. Die Form steht in
   * `lib/models-cache.ts:ModelsData`.
   *
   * Ein Fehlschlag wird **angezeigt** und nicht verschluckt: `modelError` aus
   * einer 200-Antwort (die Registrierung konnte nicht geladen werden), `error`
   * aus einer Fehlerantwort (400 fremdes `cwd`, 403 ausserhalb der erlaubten
   * Wurzel, 401/503 der Sperre). Beide sind Servertext und bleiben als Detail
   * stehen; davor steht der uebersetzte Satz aus dem Katalog.
   */
  /**
   * Der Ordner, dessen Modelle gelten — **dieselbe Auflösung wie der Zeitplaner**.
   *
   * `task.cwd ?? Kontostandard ?? Home`, also exakt die Reihenfolge aus
   * `lib/scheduler.ts:runCwd`. Sie steht hier nachgebaut und nicht importiert,
   * weil dieser Wert nur fuer die Modellliste gebraucht wird (welche Modelle
   * sind in *diesem* Projekt sichtbar) — aber sie muss mit dem Lauf
   * uebereinstimmen, sonst zeigt der Dialog Modelle an, die der Lauf nicht
   * bekommt, oder umgekehrt.
   *
   * `null` nur, solange die Einstellungen noch nicht geladen sind: dann wird
   * ohne `?cwd=` gefragt, was die Route auf `process.cwd()` fallen laesst —
   * derselbe Zustand wie vor dieser Aenderung, und der naechste Lauf der
   * Effekte holt es nach.
   */
  const modelsCwd = cwd ?? defaultCwd ?? home ?? "";

  /**
   * **Ein** Ort fuer die Modellliste, und sie wird neu geladen, wenn sich der
   * Ordner aendert.
   *
   * Ohne `?cwd=` loest die Route `process.cwd()` auf — das Verzeichnis des
   * Servers, nicht des Projekts. Fuer einen Nicht-Administrator, dessen
   * erlaubte Wurzeln diese nicht enthaelt, ist die Antwort dann `403`, und
   * die Liste bleibt leer, egal wie oft man es erneut versucht (Befund #3).
   * Der Composer (`hooks/useAgentSession.ts`) und `ModelRolesPanel` schicken
   * den Ordner laengst mit; hier fehlte er.
   *
   * Ein Fehlschlag wird **angezeigt** und nicht ersetzt: es gibt keine
   * Antwort von `/api/models`, die ein Feld `models` traegt — alle Fehlerkoerper
   * sind `{error}`. Eine erfundene leere Liste an dieser Stelle war der zweite
   * Teil des Befunds (#2): der Grund verschwand, und uebrig blieb ein leeres
   * Auswahlfeld ohne Erklaerung.
   *
   * Beim Ordnerwechsel bleibt eine bereits gewaehlte Modellkennung stehen: ob
   * sie im neuen Projekt noch existiert, sagt erst die neue Liste, und der
   * Hinweis darunter (`:989`) zeigt es an. Sie hier zu loeschen waere ein
   * Datenverlust auf Verdacht.
   */
  useEffect(() => {
    let cancelled = false;
    const query = modelsCwd ? `?cwd=${encodeURIComponent(modelsCwd)}` : "";
    void fetch(`/api/models${query}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({})) as ModelsResponse & { error?: string; modelError?: string };
        if (cancelled) return;
        if (!response.ok) {
          setModels([]);
          setModelsError(`${t("scheduled.modelsFailed")} ${body.error ?? `HTTP ${response.status}`}`);
          return;
        }
        setModels((body.modelList ?? []).map((model) => ({ provider: model.provider, modelId: model.id, name: model.name })));
        setModelsError(body.modelError ? `${t("scheduled.modelsFailed")} ${body.modelError}` : null);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setModels([]);
        setModelsError(`${t("scheduled.modelsFailed")} ${cause instanceof Error ? cause.message : String(cause)}`);
      });
    return () => {
      cancelled = true;
    };
  }, [t, modelsCwd]);

  /** Die drei Felder des einfachen Editors — `null`, wenn der Ausdruck sie nicht hergibt. */
  const [editor, setEditor] = useState<EditorValue | null>(() => toEditorValue(task?.cron ?? "0 8 * * *"));

  /** Ein Preset fuellt die drei Felder; das Rohfeld zeigt das Ergebnis. */
  const applyPreset = (presetCron: string) => {
    setCron(presetCron);
    setEditor(toEditorValue(presetCron));
  };

  /**
   * Der gepruefte Ausdruck — oder der Grund, warum er nicht geht.
   *
   * Die Pruefung laeuft live beim Tippen: wer `0 8 L * *` eingibt, sieht den
   * Fehler, bevor er speichert. Der Server prueft denselben Ausdruck noch
   * einmal — die Pruefung hier ist die Rueckmeldung, nicht die Absicherung.
   *
   * Gemeldet wird `scheduled.invalidCron` und **nicht** der Satz aus
   * `ScheduleError.message`: der ist englisch, nennt interne Feldnamen
   * (`dayOfMonth`) und wuerde in einer deutschen Oberflaeche als fremder Text
   * stehen (`docs/i18n.md`, "Do not translate an API error"). Das abgelehnte
   * Feld und der Token bleiben trotzdem sichtbar, weil sie die eigentliche
   * Auskunft sind: sie sagen, *wo* der Ausdruck klemmt.
   *
   * `describeSchedule` **wirft nicht** — es liefert `null` fuer einen
   * ungueltigen Ausdruck. Feld und Token kommen deshalb aus `parseSchedule`,
   * das `ScheduleError` wirft. Ein `try`/`catch` nur um `describeSchedule`
   * ginge nie in den `catch`, `ok` bliebe immer `true`, und Speichern waere
   * fuer `0 8 L * *` freigegeben: die Rueckmeldung, fuer die es diese Pruefung
   * gibt, waere still verschwunden.
   */
  const parsed = useMemo(() => {
    try {
      const schedule = parseSchedule(cron);
      return { ok: true as const, description: describeSchedule(schedule.expression) };
    } catch (cause) {
      if (cause instanceof ScheduleError) {
        return { ok: false as const, field: cause.field, token: cause.token };
      }
      return { ok: false as const, field: null, token: String(cause) };
    }
  }, [cron]);

  const modelValue = provider && modelId ? `${provider}\u0000${modelId}` : "";
  const nameInvalid = name.trim() === "" || name.trim().length > MAX_TASK_NAME_LENGTH;
  const promptInvalid = prompt.trim() === "" || prompt.length > MAX_TASK_PROMPT_LENGTH;
  const canSave = !busy && parsed.ok && !nameInvalid && !promptInvalid && modelValue !== "";

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    const [nextProvider, nextModelId] = modelValue.split("\u0000");
    void onSave({ name: name.trim(), cron: cron.trim(), prompt, provider: nextProvider, modelId: nextModelId, cwd, enabled }, task?.id ?? null);
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent
        showCloseButton={false}
        style={{
          background: "var(--bg-panel)",
          border: "1px solid var(--border-strong)",
          color: "var(--text)",
          maxWidth: 520,
          width: "calc(100% - 32px)",
          maxHeight: "calc(100dvh - 32px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: "var(--radius-panel)",
          boxShadow: "var(--shadow-2)",
        }}
      >
        <form
          onSubmit={handleSubmit}
          noValidate
          style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto" }}
        >
          <DialogHeader style={{ flexShrink: 0 }}>
            <DialogTitle style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em", lineHeight: 1.2, color: "var(--text)" }}>
              {task ? t("scheduled.editTask") : t("scheduled.newTask")}
            </DialogTitle>
            <DialogDescription style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--text-muted)" }}>
              {t("scheduled.emptyHint")}
            </DialogDescription>
          </DialogHeader>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              marginTop: 4,
              flex: "1 1 auto",
              minHeight: 0,
              overflowY: "auto",
              overflowX: "hidden",
              overscrollBehavior: "contain",
            }}
          >
            <div>
              <label style={labelStyle} htmlFor="scheduled-name">{t("scheduled.name")}</label>
              <input
                id="scheduled-name"
                type="text"
                autoFocus
                value={name}
                maxLength={MAX_TASK_NAME_LENGTH}
                onChange={(event) => setName(event.target.value)}
                placeholder={t("scheduled.namePlaceholder")}
                className="max-sm:min-h-[44px]"
                style={inputStyle}
              />
            </div>

            <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
              <legend style={{ ...labelStyle, padding: 0 }}>{t("scheduled.schedule")}</legend>
              {/* Ein Klick auf ein Preset fuellt die Felder darunter. Die
                  Beschriftung ist die deutsche Beschreibung des Ausdrucks —
                  dieselbe, die die Liste zeigt. */}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                {SCHEDULE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.cron)}
                    aria-pressed={cron.trim() === preset.cron}
                    className="max-sm:min-h-[44px]"
                    style={{
                      height: 30,
                      padding: "0 10px",
                      fontSize: 11,
                      fontWeight: cron.trim() === preset.cron ? 600 : 500,
                      fontFamily: "var(--font-mono)",
                      letterSpacing: "0.03em",
                      cursor: "pointer",
                      border: `1px solid ${cron.trim() === preset.cron ? "var(--accent)" : "var(--border-strong)"}`,
                      background: cron.trim() === preset.cron ? "var(--accent-soft)" : "var(--bg-panel)",
                      color: cron.trim() === preset.cron ? "var(--accent-text)" : "var(--text-muted)",
                      borderRadius: 999,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {t(`scheduled.${preset.labelKey}`)}
                  </button>
                ))}
              </div>

              {/* Die drei Felder des einfachen Editors. Sie schreiben in
                  dasselbe `cron`-Feld wie das Rohfeld — es gibt keinen zweiten
                  Zustand, der auseinanderlaufen koennte. */}
              {editor ? (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 8 }}>
                  <div style={{ width: 64 }}>
                    <label style={labelStyle} htmlFor="scheduled-minute">{t("scheduled.minute")}</label>
                    <input
                      id="scheduled-minute"
                      type="number"
                      min={0}
                      max={59}
                      value={editor.minute}
                      onChange={(event) => {
                        const next = { ...editor, minute: event.target.value };
                        setEditor(next);
                        setCron(toCron(next));
                      }}
                      className="max-sm:min-h-[44px]"
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ width: 64 }}>
                    <label style={labelStyle} htmlFor="scheduled-hour">{t("scheduled.hour")}</label>
                    <input
                      id="scheduled-hour"
                      type="number"
                      min={0}
                      max={23}
                      value={editor.hour}
                      onChange={(event) => {
                        const next = { ...editor, hour: event.target.value };
                        setEditor(next);
                        setCron(toCron(next));
                      }}
                      className="max-sm:min-h-[44px]"
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ minWidth: 120 }}>
                    <label style={labelStyle} htmlFor="scheduled-weekday">{t("scheduled.weekday")}</label>
                    <select
                      id="scheduled-weekday"
                      value={editor.weekday}
                      onChange={(event) => {
                        const next = { ...editor, weekday: event.target.value };
                        setEditor(next);
                        setCron(toCron(next));
                      }}
                      className="max-sm:min-h-[44px]"
                      style={inputStyle}
                    >
                      {WEEKDAY_VALUES.map((value) => (
                        <option key={value} value={value}>{t(weekdayLabelKey(value))}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <label style={labelStyle} htmlFor="scheduled-cron">{t("scheduled.cron")}</label>
              <input
                id="scheduled-cron"
                type="text"
                value={cron}
                spellCheck={false}
                onChange={(event) => {
                  setCron(event.target.value);
                  setEditor(toEditorValue(event.target.value));
                }}
                placeholder={t("scheduled.cronPlaceholder")}
                aria-invalid={!parsed.ok}
                aria-describedby="scheduled-cron-help"
                className="max-sm:min-h-[44px]"
                style={{
                  ...inputStyle,
                  fontFamily: "var(--font-mono, monospace)",
                  borderColor: parsed.ok ? "var(--border-strong)" : "var(--danger)",
                }}
              />
              <p
                id="scheduled-cron-help"
                style={{
                  margin: "4px 0 0",
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  color: parsed.ok ? "var(--text-muted)" : "var(--danger)",
                }}
                role={parsed.ok ? undefined : "alert"}
              >
                {parsed.ok
                  ? describeIn(parsed.description, t, locale)
                  : `${t("scheduled.invalidCron")}${parsed.field ? ` (${parsed.field}: ${parsed.token})` : ""}`}
              </p>
              <p style={{ margin: "4px 0 0", fontSize: 11, lineHeight: 1.45, color: "var(--text-dim)" }}>
                {t("scheduled.cronHint")}
              </p>
            </fieldset>

            <div>
              <label style={labelStyle} htmlFor="scheduled-model">{t("scheduled.model")}</label>
              <select
                id="scheduled-model"
                value={modelValue}
                onChange={(event) => {
                  const [nextProvider, nextModelId] = event.target.value.split("\u0000");
                  setProvider(nextProvider);
                  setModelId(nextModelId);
                }}
                className="max-sm:min-h-[44px]"
                style={inputStyle}
              >
                <option value="">{t("scheduled.modelPlaceholder")}</option>
                {(models ?? []).map((model) => (
                  <option key={`${model.provider}\u0000${model.modelId}`} value={`${model.provider}\u0000${model.modelId}`}>
                    {model.name}
                  </option>
                ))}
                {/* Das gespeicherte Modell bleibt waehlbar, auch wenn die
                    Registrierung es gerade nicht fuehrt: sonst wuerde ein
                    Oeffnen des Dialogs das Modell stillschweigend leeren. */}
                {provider && modelId && !(models ?? []).some((model) => model.provider === provider && model.modelId === modelId) ? (
                  <option value={`${provider}\u0000${modelId}`}>{`${provider}/${modelId}`}</option>
                ) : null}
              </select>
              {/* Der Grund steht unter dem Feld, nicht in der Meldungsleiste
                  der Ansicht: die liegt hinter dem Overlay und waere von hier
                  aus unerreichbar. */}
              {modelsError ? (
                <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--warning)" }} role="alert">
                  {modelsError}
                </p>
              ) : null}
            </div>

            <div>
              <label style={labelStyle} htmlFor="scheduled-prompt">{t("scheduled.prompt")}</label>
              <textarea
                id="scheduled-prompt"
                value={prompt}
                rows={5}
                maxLength={MAX_TASK_PROMPT_LENGTH}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder={t("scheduled.promptPlaceholder")}
                className="max-sm:min-h-[44px]"
                style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }}
              />
            </div>

            <div>
              <label style={labelStyle} htmlFor="scheduled-cwd">{t("scheduled.cwd")}</label>
              {/* Die Wahl "Standardordner" ist der Leerwert des Auswahlfelds und
                  nicht ein Feld ohne Wert: ein leeres Feld in der Aufgabe ist
                  genau das, was "kein eigener Ordner" bedeutet. */}
              <div className="max-sm:[&_input]:min-h-[44px] max-sm:[&_select]:min-h-[44px]">
                <CwdPicker
                  id="scheduled-cwd"
                  value={cwd}
                  home={home}
                  folders={folders}
                  inheritLabel={t("scheduled.cwdInherit")}
                  onChange={setCwd}
                  disabled={busy}
                />
              </div>
              <p style={{ margin: "4px 0 0", fontSize: 11, lineHeight: 1.45, color: "var(--text-dim)" }}>
                {t("scheduled.cwdHint")}
              </p>
            </div>

            <label className="max-sm:min-h-[44px]" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-muted)", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                className="max-sm:h-5 max-sm:w-5"
                style={{ accentColor: "var(--accent)" }}
              />
              {t("scheduled.enabled")}
            </label>

            {/* Der Fehler des Servers steht im Dialog, nicht in der Ansicht:
                eine Meldungsleiste hinter dem Overlay waere unerreichbar. */}
            {error ? (
              <p style={{ margin: 0, fontSize: 11, color: "var(--danger)" }} role="alert">{error}</p>
            ) : null}
          </div>

          <DialogFooter
            style={{
              marginTop: 16,
              gap: 8,
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "flex-start",
              flexShrink: 0,
              ...(confirmingDelete
                ? {
                  background: "color-mix(in srgb, var(--danger) 9%, transparent)",
                  borderTop: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)",
                }
                : {}),
            }}
          >
            {confirmingDelete ? (
              <>
                <div style={{ flexBasis: "100%", marginBottom: 2, fontFamily: "var(--font-mono)", fontSize: 11.5, lineHeight: 1.45, letterSpacing: "0.02em", color: "var(--danger)" }}>
                  {t("scheduled.deleteConfirm", { name: task?.name?.trim() || t("scheduled.title") })}
                </div>
                <div style={{ display: "flex", gap: 8, marginLeft: "auto", flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={busy}
                    className="max-sm:min-h-[44px]"
                    style={{ ...ghostButton, cursor: busy ? "not-allowed" : "pointer" }}
                  >
                    {t("scheduled.cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setConfirmingDelete(false); if (task) void onDelete(task.id); }}
                    disabled={busy}
                    className="max-sm:min-h-[44px]"
                    style={{ ...dangerPlate, cursor: busy ? "not-allowed" : "pointer", opacity: busy ? 0.6 : 1 }}
                  >
                    {t("scheduled.deleteTask")}
                  </button>
                </div>
              </>
            ) : (
              <>
                {task ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    disabled={busy}
                    className="max-sm:min-h-[44px]"
                    style={{ ...dangerPlate, flexShrink: 0, background: "none", cursor: busy ? "not-allowed" : "pointer" }}
                  >
                    {t("scheduled.deleteTask")}
                  </button>
                ) : null}

                <div style={{ display: "flex", gap: 8, marginLeft: "auto", flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={onCancel}
                    className="max-sm:min-h-[44px]"
                    style={ghostButton}
                  >
                    {t("scheduled.cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={!canSave}
                    className="max-sm:min-h-[44px]"
                    style={{ ...primaryPlate, cursor: canSave ? "pointer" : "not-allowed", opacity: canSave ? 1 : 0.6 }}
                  >
                    {busy ? t("scheduled.saving") : t("scheduled.save")}
                  </button>
                </div>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
