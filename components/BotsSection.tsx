"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { MoreVertical } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useI18n } from "@/hooks/useI18n";
import { createBot, deleteBot, updateBot, useBots } from "@/hooks/useBots";
import { formatRelativeTime } from "@/lib/i18n/format";
import type { BotView } from "@/lib/bots";
import type { SessionInfo } from "@/lib/types";
import styles from "./SidebarExplorer.module.css";

/**
 * Die Bots im Panel: eine Persoenlichkeit pro Zeile, ihre Chats darunter.
 *
 * Ein Bot ist keine Automation — geplante Aufgaben liegen in
 * `lib/scheduled-tasks-store.ts`. Seine Chats sind gewoehnliche Sitzungen,
 * deren `cwd` das Bot-Home ist; deshalb steht in der Projektliste der
 * Seitenleiste keine davon doppelt.
 *
 * Der Abschnitt ist nicht virtualisiert: Bots sind wenige, und eine
 * aufklappbare Zeile braucht eine Hoehe, die eine Liste messen muesste.
 * Er rollt nicht selbst — die Sitzungs-Pane der Sidebar ist der eine Scroll.
 */

interface Props {
  /** Alle geladenen Sitzungen, inklusive derer, die in einem Bot-Home leben. */
  sessions: SessionInfo[];
  onSelectSession: (session: SessionInfo) => void;
  onNewSession: (cwd: string) => void;
  /**
   * Entscheidung D: der Header klebt beim Scrollen der gesamten Seiten-
   * leiste. Der Prop ist optional, damit die isolierten BotsSection-Tests
   * unveraendert bleiben.
   */
  stickyHeader?: boolean;
  /**
   * Entscheidung D (globale Suche): filtert die Bots nach Name und Zweck.
   * `undefined` oder leer bedeutet "alle".
   */
  filter?: string;
}

type DialogState =
  | { kind: "create" }
  | { kind: "edit"; bot: BotView }
  | { kind: "delete"; bot: BotView };

const labelStyle = {
  display: "block",
  fontSize: 11,
  fontFamily: "var(--font-mono)",
  fontWeight: 600,
  letterSpacing: "0.07em",
  textTransform: "uppercase" as const,
  color: "var(--text-muted)",
  marginBottom: 4,
} as const;

const inputStyle = {
  width: "100%",
  minWidth: 0,
  padding: "6px 8px",
  fontSize: 13,
  fontFamily: "var(--font-mono)",
  color: "var(--text)",
  background: "var(--bg)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-control)",
  boxSizing: "border-box",
} as const;

const secondaryButton = {
  height: 30,
  padding: "0 12px",
  fontSize: 12,
  fontFamily: "var(--font-body, inherit)",
  cursor: "pointer",
  border: "1px solid var(--border)",
  background: "none",
  color: "var(--text)",
  borderRadius: "var(--radius-control)",
} as const;

/** Die eine Bestaetigung des Dialogs: Noctalia-Primaerplatte, Tinte. */
const primaryButtonStyle = {
  height: 30,
  padding: "0 14px",
  fontSize: 12,
  fontWeight: 500,
  fontFamily: "var(--font-body, inherit)",
  cursor: "pointer",
  border: "none",
  borderRadius: "var(--radius-control)",
} as const;

/** Zerstören ist eine Fehlerflaeche, keine solide rote Platte. */
const dangerButton = {
  ...secondaryButton,
  color: "var(--danger)",
  border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)",
  background: "color-mix(in srgb, var(--danger) 12%, transparent)",
} as const;

const dialogPanel = {
  background: "var(--bg-panel)",
  border: "1px solid var(--border)",
  color: "var(--text)",
  width: "calc(100% - 32px)",
  maxHeight: "calc(100dvh - 32px)",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  borderRadius: "var(--radius-panel)",
  boxShadow: "var(--shadow-2)",
} as const;

function sessionLabel(session: SessionInfo): string {
  return session.name || session.firstMessage.slice(0, 50) || session.id.slice(0, 12);
}

export function BotsSection({ sessions, onSelectSession, onNewSession, stickyHeader, filter }: Props) {
  const { t, locale } = useI18n();
  const { bots, loaded, error } = useBots();
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const chatsByHome = useMemo(() => {
    const map = new Map<string, SessionInfo[]>();
    for (const session of sessions) {
      const list = map.get(session.cwd);
      if (list) list.push(session);
      else map.set(session.cwd, [session]);
    }
    for (const list of map.values()) list.sort((a, b) => b.modified.localeCompare(a.modified));
    return map;
  }, [sessions]);

  const toggleExpanded = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Entscheidung D (globale Suche): filtert nach Name und Zweck.
  const normalizedFilter = (filter ?? "").trim().toLowerCase();
  const visibleBots = normalizedFilter
    ? bots.filter((bot) =>
        bot.name.toLowerCase().includes(normalizedFilter) ||
        bot.purpose.toLowerCase().includes(normalizedFilter))
    : bots;
  /* Ein leerer Bots-Abschnitt bleibt eine Zeile: auf dem Telefon frisst eine
     Karte sonst genau den Platz, den die Sitzungsliste braucht. */
  const isEmpty = loaded && error === null && visibleBots.length === 0;

  return (
    <section
      aria-label={t("bots.title")}
      style={{
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        minHeight: 0,
      }}
    >
      <header className={stickyHeader ? "sidebar-plate-strip" : "sidebar-plate-strip sidebar-plate-strip-static"}>
        <h2 style={{ margin: 0, color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", lineHeight: 1.2, textTransform: "uppercase" }}>
          {t("bots.title")}
        </h2>
        <span className="os-num" style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: 11, background: "var(--bg-panel)", border: "1px solid var(--border)", borderRadius: 999, padding: "0 6px", lineHeight: 1.45 }}>{visibleBots.length}</span>
        {isEmpty && (
          <span
            title={t("bots.emptyHint")}
            style={{
              minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              color: "var(--text-muted)", fontSize: 11.5,
            }}
          >
            {t("bots.empty")}
          </span>
        )}
        <div style={{ flex: 1 }} />
        <button
          type="button"
          onClick={() => setDialog({ kind: "create" })}
          title={t("bots.new")}
          aria-label={t("bots.new")}
          className="sidebar-icon-button"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 24,
            height: 24,
            boxSizing: "content-box",
            padding: 0,
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-control)",
            background: "transparent",
            color: "var(--text-muted)",
            cursor: "pointer",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" aria-hidden="true">
            <line x1="6" y1="1.5" x2="6" y2="10.5" />
            <line x1="1.5" y1="6" x2="10.5" y2="6" />
          </svg>
        </button>
      </header>

      <div style={{ minHeight: 0, padding: "4px 8px 6px" }}>
        {error !== null && (
          <p role="status" style={{ margin: "4px 6px", fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--danger)" }}>
            {t("bots.loadFailed")} {error}
          </p>
        )}
        {!loaded && error === null && (
          <p style={{ margin: "4px 6px", fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>{t("bots.loading")}</p>
        )}

        {visibleBots.map((bot) => {
          const chats = chatsByHome.get(bot.homePath) ?? [];
          const isOpen = expanded.has(bot.id);
          const lastActivity = chats[0]?.modified ?? bot.updatedAt;
          return (
            <div key={bot.id} style={{ borderTop: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                <button
                  type="button"
                  onClick={() => toggleExpanded(bot.id)}
                  aria-expanded={isOpen}
                  title={bot.name}
                  className="bots-row-button"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flex: 1,
                    minWidth: 0,
                    minHeight: 44,
                    padding: "6px 2px",
                    border: "none",
                    background: "transparent",
                    color: "var(--text)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: 28,
                      height: 28,
                      flexShrink: 0,
                      borderRadius: "var(--radius-control)",
                      border: "1px solid var(--border)",
                      background: "var(--bg-hover)",
                      color: "var(--accent-text)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {Array.from(bot.name.trim())[0]?.toUpperCase() ?? "?"}
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
                    <span style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 600, lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {bot.name}
                    </span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {bot.purpose}
                    </span>
                  </span>
                  <span style={{ flexShrink: 0, textAlign: "right", color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: 11, lineHeight: 1.4 }}>
                    <span style={{ display: "block" }}>{formatRelativeTime(lastActivity, locale)}</span>
                    <span className="os-num" style={{ display: "block" }}>{t("bots.chatCount", { count: chats.length })}</span>
                  </span>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      title={t("bots.actions")}
                      aria-label={t("bots.actions")}
                      className="sidebar-row-action"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 24,
                        height: 24,
                        padding: 0,
                        border: "none",
                        borderRadius: "var(--radius-control)",
                        background: "transparent",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <MoreVertical size={14} aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" layer={300}>
                    <DropdownMenuItem onSelect={() => setDialog({ kind: "edit", bot })}>
                      {t("bots.edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onNewSession(bot.homePath)}>
                      {t("bots.newChat")}
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => setDialog({ kind: "delete", bot })}>
                      {t("bots.delete")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {isOpen && (
                chats.length > 0 ? (
                  <ul style={{ listStyle: "none", margin: "0 0 6px", padding: "0 0 0 11px", borderLeft: "1px solid var(--border)", marginLeft: 11 }}>
                    {chats.map((chat) => (
                      <li key={chat.id}>
                        <button
                          type="button"
                          onClick={() => onSelectSession(chat)}
                          title={sessionLabel(chat)}
                          className="bots-chat-button"
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "4px 6px",
                            border: "none",
                            background: "transparent",
                            color: "var(--text-muted)",
                            cursor: "pointer",
                            textAlign: "left",
                            fontSize: 12.5,
                            lineHeight: 1.35,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {sessionLabel(chat)}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: "0 0 6px", padding: "2px 6px 2px 23px", fontSize: 12, color: "var(--text-muted)" }}>
                    {t("sidebar.noSessions")}
                  </p>
                )
              )}
            </div>
          );
        })}
      </div>

      {dialog !== null && dialog.kind !== "delete" && (
        <BotFormDialog
          bot={dialog.kind === "edit" ? dialog.bot : null}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog !== null && dialog.kind === "delete" && (
        <BotDeleteDialog bot={dialog.bot} onClose={() => setDialog(null)} />
      )}
    </section>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label style={labelStyle} htmlFor={htmlFor}>{label}</label>
      {children}
      {hint ? <p style={{ margin: "2px 0 0", fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>{hint}</p> : null}
    </div>
  );
}

function BotFormDialog({ bot, onClose }: { bot: BotView | null; onClose: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(bot?.name ?? "");
  const [purpose, setPurpose] = useState(bot?.purpose ?? "");
  const [soul, setSoul] = useState("");
  const [workspace, setWorkspace] = useState(bot?.workspace ?? "");
  const [model, setModel] = useState(bot?.model ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSave = !busy && name.trim() !== "" && purpose.trim() !== "";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    // Leere optionale Felder sind `null`, nicht "nicht gesetzt": die Route
    // unterscheidet beides, und ein leerer Soul-Text ist ungueltig. Beim
    // Bearbeiten bleibt ein leeres Soul-Feld deshalb weg — der gespeicherte
    // Text ist ueber `BotView` nicht lesbar.
    const input = {
      name: name.trim(),
      purpose: purpose.trim(),
      workspace: workspace.trim() === "" ? null : workspace.trim(),
      model: model.trim() === "" ? null : model.trim(),
      ...(soul.trim() === "" ? {} : { soul: soul.trim() }),
    };
    try {
      if (bot) await updateBot(bot.id, input);
      else await createBot(input);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent layer={300} showCloseButton={false} style={{ ...dialogPanel, maxWidth: 460 }}>
        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto" }}>
          <DialogHeader style={{ flexShrink: 0 }}>
            <DialogTitle style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em", color: "var(--text)" }}>
              {bot ? t("bots.editTitle") : t("bots.new")}
            </DialogTitle>
            <DialogDescription style={{ fontSize: 13, color: "var(--text-muted)" }}>
              {t("bots.formHint")}
            </DialogDescription>
          </DialogHeader>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8, flex: "1 1 auto", minHeight: 0, overflow: "auto", paddingRight: 2 }}>
            <Field label={t("bots.name")} htmlFor="bot-name">
              <input
                id="bot-name"
                type="text"
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={styles.botInput}
                style={inputStyle}
              />
            </Field>
            <Field label={t("bots.purpose")} htmlFor="bot-purpose">
              <input
                id="bot-purpose"
                type="text"
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                className={styles.botInput}
                style={inputStyle}
              />
            </Field>
            <Field label={t("bots.soul")} htmlFor="bot-soul" hint={t("bots.soulHint")}>
              <textarea
                id="bot-soul"
                value={soul}
                rows={4}
                onChange={(event) => setSoul(event.target.value)}
                className={styles.botInput}
                style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }}
              />
            </Field>
            <Field label={t("bots.workspace")} htmlFor="bot-workspace" hint={t("bots.workspaceHint")}>
              <input
                id="bot-workspace"
                type="text"
                value={workspace}
                placeholder={t("bots.workspacePlaceholder")}
                spellCheck={false}
                onChange={(event) => setWorkspace(event.target.value)}
                className={styles.botInput}
                style={{ ...inputStyle, fontFamily: "var(--font-mono)" }}
              />
            </Field>
            <Field label={t("bots.model")} htmlFor="bot-model" hint={t("bots.modelHint")}>
              <input
                id="bot-model"
                type="text"
                value={model}
                placeholder={t("bots.modelPlaceholder")}
                spellCheck={false}
                onChange={(event) => setModel(event.target.value)}
                className={styles.botInput}
                style={{ ...inputStyle, fontFamily: "var(--font-mono)" }}
              />
            </Field>
          </div>

          {error !== null && (
            <p role="alert" style={{ margin: "8px 0 0", fontSize: 12, color: "var(--danger)" }}>{error}</p>
          )}

          <DialogFooter style={{ flexShrink: 0, marginTop: 12 }}>
            <button type="button" onClick={onClose} disabled={busy} className={styles.botDialogBtn} style={secondaryButton}>
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className={`${styles.botDialogBtn} ${styles.botPrimaryBtn}`}
              style={{
                ...primaryButtonStyle,
                cursor: canSave ? "pointer" : "not-allowed",
                opacity: canSave ? 1 : 0.6,
              }}
            >
              {busy ? t("bots.saving") : t("bots.save")}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BotDeleteDialog({ bot, onClose }: { bot: BotView; onClose: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      // Ohne `deleteFiles`: das Home ist Nutzerinhalt, und ein Loeschen des
      // Bots soll die Chats nicht mitnehmen. Dafuer gibt es keinen zweiten
      // Schalter in der Oberflaeche.
      await deleteBot(bot.id);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent layer={300} showCloseButton={false} style={{ ...dialogPanel, maxWidth: 420 }}>
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em", color: "var(--text)" }}>{t("bots.deleteTitle")}</DialogTitle>
          <DialogDescription style={{ fontSize: 13, color: "var(--text-muted)" }}>
            {t("bots.deleteConfirm", { name: bot.name })}
          </DialogDescription>
        </DialogHeader>
        {error !== null && (
          <p role="alert" style={{ margin: "8px 0 0", fontSize: 12, color: "var(--danger)" }}>{error}</p>
        )}
        <DialogFooter style={{ marginTop: 12 }}>
          <button type="button" onClick={onClose} disabled={busy} className={styles.botDialogBtn} style={secondaryButton}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={busy}
            className={styles.botDialogBtn}
            style={{
              ...dangerButton,
              cursor: busy ? "not-allowed" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            {busy ? t("bots.deleting") : t("bots.delete")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
