"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { AgentMessage, SubagentSnapshot, ToolResultMessage } from "@/lib/types";
import { useI18n } from "@/hooks/useI18n";
import { normalizeToolCalls } from "@/lib/normalize";
import { groupSubagentRows, isSubagentActive } from "@/lib/subagent-groups";
import { sendAgentCommand } from "@/lib/agent-client";
import { MessageView } from "./MessageView";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { motion } from "motion/react";
import { PULSE_TRANSITION, SPIN_TRANSITION } from "./motion/animations";
import { useAnimationMode } from "./motion/hooks";

type SubagentTranscriptEntry = {
  id: string;
  message: AgentMessage;
};

type SubagentTranscriptResult = {
  fromByte: number;
  nextByte: number;
  reset: boolean;
  entries: Array<{ id?: string; type?: string; message?: AgentMessage }>;
};

function formatSubagentDuration(durationMs = 0): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds.toString().padStart(2, "0")}s` : `${seconds}s`;
}

function statusColor(subagent: SubagentSnapshot): string {
  if (subagent.progress?.retryState) return "var(--warning)";
  if (isSubagentActive(subagent)) return "var(--accent)";
  if (subagent.status === "failed") return "var(--danger)";
  if (subagent.status === "aborted") return "var(--warning)";
  return "var(--success)";
}

function SubagentStatusGlyph({ subagent }: { subagent: SubagentSnapshot }) {
  const color = statusColor(subagent);
  const mode = useAnimationMode();
  if (isSubagentActive(subagent)) {
    return (
      <motion.svg
        width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"
        style={{ color, transformOrigin: "center" }}
        // A raw `motion.svg` bypasses the mode check that `Spin` (Enter.tsx)
        // does. `MotionConfig reducedMotion` cannot catch this either: in
        // node_modules/motion-dom/dist/cjs/index.js `shouldReduceMotion` is
        // evaluated at exactly two places — line ~3753, when an `animate`
        // target is resolved, and there only for `positionalKeys`
        // (x/y/scale/rotate), and line ~8997 for layout animations. The
        // repeat itself is not a layout animation and is not part of that
        // check, so `repeat: Infinity` keeps turning with the setting on
        // "Off". The mode is read here instead, same as `Spin`.
        animate={mode === "off" ? undefined : { rotate: 360 }}
        transition={SPIN_TRANSITION}
      >
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.8" strokeDasharray="22 13" />
      </motion.svg>
    );
  }
  return <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: color, boxShadow: `0 0 0 3px color-mix(in srgb, ${color} 12%, transparent)` }} />;
}

function subagentTitle(subagent: SubagentSnapshot, fallback: string): string {
  return subagent.task ?? subagent.assignment ?? subagent.description ?? fallback;
}

function subagentActivity(subagent: SubagentSnapshot, t: (key: string, params?: Record<string, string | number>) => string): string {
  const progress = subagent.progress;
  if (progress?.retryState) return t("subagents.retrying", { attempt: progress.retryState.attempt, max: progress.retryState.maxAttempts });
  if (isSubagentActive(subagent)) {
    if (progress?.currentTool) return t("subagents.usingTool", { tool: progress.currentTool });
    return progress?.lastIntent || t("subagents.running");
  }
  if (subagent.status === "failed") return t("subagents.failed");
  if (subagent.status === "aborted") return t("subagents.aborted");
  return t("subagents.finished");
}

function SubagentDetail({
  sessionId,
  cwd,
  subagent,
  onBack,
}: {
  sessionId: string;
  cwd?: string;
  subagent: SubagentSnapshot;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const active = isSubagentActive(subagent);
  const [entries, setEntries] = useState<SubagentTranscriptEntry[]>([]);
  const [loadingTranscript, setLoadingTranscript] = useState(true);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const followTailRef = useRef(true);

  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    let nextByte = 0;
    setEntries([]);
    setLoadingTranscript(true);
    setTranscriptError(null);
    followTailRef.current = true;

    const loadTranscript = async () => {
      if (inFlight || disposed) return;
      inFlight = true;
      try {
        const result = await sendAgentCommand<SubagentTranscriptResult>(sessionId, {
          type: "get_subagent_messages",
          subagentId: subagent.id,
          fromByte: nextByte,
        });
        if (disposed) return;
        const chunk = result.entries.flatMap((entry, index) =>
          entry.type === "message" && entry.message
            ? [{
                id: entry.id ?? `${result.fromByte}:${index}`,
                message: normalizeToolCalls(entry.message),
              }]
            : []);
        setEntries((current) => result.reset || result.fromByte === 0 ? chunk : [...current, ...chunk]);
        nextByte = result.nextByte;
        setTranscriptError(null);
      } catch (error) {
        if (!disposed) setTranscriptError(error instanceof Error ? error.message : String(error));
      } finally {
        if (!disposed) setLoadingTranscript(false);
        inFlight = false;
      }
    };

    void loadTranscript();
    const interval = active ? setInterval(() => void loadTranscript(), 1000) : undefined;
    return () => {
      disposed = true;
      clearInterval(interval);
    };
  }, [active, sessionId, subagent.id]);

  useEffect(() => {
    if (!followTailRef.current) return;
    const frame = requestAnimationFrame(() => {
      const transcript = transcriptRef.current;
      if (transcript) transcript.scrollTop = transcript.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [entries.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onBack]);

  const toolResults = useMemo(() => {
    const resultMap = new Map<string, ToolResultMessage>();
    for (const entry of entries) {
      if (entry.message.role === "toolResult") resultMap.set(entry.message.toolCallId, entry.message);
    }
    return resultMap;
  }, [entries]);

  const color = statusColor(subagent);
  const progress = subagent.progress;

  return (
    <div role="dialog" aria-label={t("subagents.details")} style={{ display: "flex", flexDirection: "column", minHeight: 0, height: "100%" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 9, padding: "11px 12px", borderBottom: "1px solid var(--border)", background: "var(--bg-panel)" }}>
        <button
          type="button"
          onClick={onBack}
          title={t("subagents.back")}
          aria-label={t("subagents.back")}
          style={{ display: "grid", placeItems: "center", width: 25, height: 25, padding: 0, border: "1px solid var(--border)", borderRadius: "var(--radius-control)", background: "var(--bg)", color: "var(--text-muted)", cursor: "pointer", flexShrink: 0 }}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10.5 3 5.5 8l5 5" />
          </svg>
        </button>
        <span style={{ width: 8, height: 8, marginTop: 6, borderRadius: "50%", background: color, boxShadow: `0 0 0 3px color-mix(in srgb, ${color} 12%, transparent)`, flexShrink: 0 }} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500 }}>{subagent.id}</span>
            <span style={{ padding: "1px 5px", border: "1px solid var(--border)", borderRadius: 999, color: "var(--text-dim)", fontSize: 9 }}>{subagent.agent}</span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 11px", padding: "7px 12px", borderBottom: "1px solid var(--border)", color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 9, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ color }}>{active ? t("subagents.running") : subagentActivity(subagent, t)}</span>
        <span>{formatSubagentDuration(progress?.durationMs)}</span>
        <span>{t("subagents.tools", { count: progress?.toolCount ?? 0 })}</span>
        <span>{t("subagents.tokens", { count: progress?.tokens ?? 0 })}</span>
        {progress?.resolvedModel && <span>{progress.resolvedModel}</span>}
        {progress?.currentTool && <span style={{ color: "var(--text-muted)" }}>{t("subagents.usingTool", { tool: progress.currentTool })}</span>}
      </div>

      <div
        ref={transcriptRef}
        onScroll={(event) => {
          const element = event.currentTarget;
          followTailRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        }}
        style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 12px 16px" }}
      >
        {entries.length > 0 ? entries.map((entry, index) => (
          <MessageView
            key={entry.id}
            message={entry.message}
            toolResults={toolResults}
            cwd={cwd}
            showTimestamp
            prevTimestamp={entries[index - 1]?.message.timestamp}
          />
        )) : (
          <div style={{ padding: "24px 8px", color: "var(--text-muted)", fontSize: 10.5, lineHeight: 1.6, textAlign: "center" }}>
            {loadingTranscript
              ? t("subagents.loadingTranscript")
              : progress?.recentOutput?.length
                ? <pre style={{ margin: 0, textAlign: "left", whiteSpace: "pre-wrap", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>{progress.recentOutput.join("\n")}</pre>
                : t("subagents.noTranscript")}
          </div>
        )}
        {transcriptError && (
          <div role="status" style={{ marginTop: 8, padding: "7px 9px", border: "1px solid color-mix(in srgb, var(--warning) 35%, var(--border))", borderRadius: "var(--radius-control)", color: "var(--warning)", fontSize: 9.5, overflowWrap: "anywhere" }}>
            {t("subagents.transcriptUnavailable")}
          </div>
        )}
      </div>
    </div>
  );
}

function SubagentRow({ subagent, selected, onSelect }: { subagent: SubagentSnapshot; selected: boolean; onSelect: () => void }) {
  const { t } = useI18n();
  const progress = subagent.progress;
  const active = isSubagentActive(subagent);
  const color = statusColor(subagent);
  const activity = subagentActivity(subagent, t);
  return (
    <button
      type="button"
      role="listitem"
      onClick={onSelect}
      title={subagentTitle(subagent, subagent.id)}
      style={{
        display: "grid",
        gridTemplateColumns: "18px minmax(0, 1fr) auto",
        columnGap: 7,
        rowGap: 2,
        alignItems: "center",
        width: "100%",
        minHeight: 44,
        padding: "6px 7px",
        border: selected ? "1px solid color-mix(in srgb, var(--accent) 38%, var(--border))" : "1px solid transparent",
        borderRadius: "var(--radius-control)",
        background: selected ? "var(--accent-soft)" : "transparent",
        color: selected ? "var(--accent-text)" : "var(--text)",
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <span style={{ gridRow: "1 / span 2", display: "grid", placeItems: "center", width: 18, height: 18 }}><SubagentStatusGlyph subagent={subagent} /></span>
      <span style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11, fontWeight: 650 }}>{subagent.id}</span>
        <span style={{ padding: "1px 4px", border: "1px solid var(--border)", borderRadius: 999, color: "var(--text-dim)", fontSize: 8.5, lineHeight: 1.3 }}>{subagent.agent}</span>
      </span>
      <span style={{ color: "var(--text-dim)", fontSize: 9, fontVariantNumeric: "tabular-nums" }}>{formatSubagentDuration(progress?.durationMs)}</span>
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: progress?.retryState ? "var(--warning)" : active ? "var(--text-muted)" : color, fontSize: 9.5 }}>{activity}</span>
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--text-dim)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 2 7 5 3 8" /></svg>
    </button>
  );
}

export function SubagentPanel({ sessionId, cwd, subagents, collapsible = true }: { sessionId: string | null; cwd?: string; subagents: SubagentSnapshot[]; collapsible?: boolean }) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const running = groupSubagentRows(subagents.filter(isSubagentActive));
  const finished = groupSubagentRows(subagents.filter((subagent) => !isSubagentActive(subagent)));
  const selected = selectedId ? subagents.find((subagent) => subagent.id === selectedId) ?? null : null;
  // A collapsed sheet would keep the close button and drop everything else,
  // so only the desktop column may fold; the sheet always shows its list.
  const isCollapsed = collapsible && collapsed;

  useEffect(() => {
    setSelectedId(null);
    setCollapsed(false);
  }, [sessionId]);

  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selected, selectedId]);

  if (!sessionId || subagents.length === 0) return null;

  const headerContent = (
    <>
      {collapsible && (
        <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: isCollapsed ? "none" : "rotate(90deg)", transition: "transform var(--duration-hover) var(--ease-standard)" }}><polyline points="3 2 7 5 3 8" /></svg>
      )}
      <span style={{ fontSize: 10, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}>{t("subagents.title")}</span>
      <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 7, fontSize: 9.5, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ color: running.length > 0 ? "var(--accent)" : "var(--text-dim)" }}>{t("subagents.runningCount", { count: running.length })}</span>
        <span style={{ color: "var(--text-dim)" }}>{t("subagents.finishedCount", { count: finished.length })}</span>
      </span>
    </>
  );
  const headerStyle: CSSProperties = { display: "flex", alignItems: "center", gap: 7, width: "100%", minHeight: 42, padding: "0 11px", border: "none", borderBottom: isCollapsed ? "none" : "1px solid var(--border)", background: "transparent", color: "var(--text-muted)", cursor: collapsible ? "pointer" : "default", textAlign: "left" };

  return (
    <aside
      className="subagent-panel"
      aria-label={t("subagents.title")}
      style={{
        display: "flex",
        flex: "1 1 auto",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        background: "var(--bg-panel)",
      }}
    >
      {selected ? (
        <SubagentDetail sessionId={sessionId} cwd={cwd} subagent={selected} onBack={() => setSelectedId(null)} />
      ) : (
        <>
          {collapsible ? (
            <button type="button" onClick={() => setCollapsed((current) => !current)} aria-expanded={!collapsed} className="os-plate-strip" style={headerStyle}>
              {headerContent}
            </button>
          ) : (
            <div className="os-plate-strip" style={headerStyle}>{headerContent}</div>
          )}

          {!isCollapsed && (
            <div style={{ minHeight: 0, overflowY: "auto", padding: "7px 6px 8px" }}>
              {running.length > 0 && (
                <div role="list" aria-label={t("subagents.running")}>
                  <div style={{ padding: "0 7px 4px", color: "var(--accent)", fontFamily: "var(--font-mono)", fontSize: 9, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}>{t("subagents.running")}</div>
                  {running.map((subagent) => <SubagentRow key={subagent.id} subagent={subagent} selected={false} onSelect={() => setSelectedId(subagent.id)} />)}
                </div>
              )}
              {finished.length > 0 && (
                <div role="list" aria-label={t("subagents.history")} style={{ marginTop: running.length > 0 ? 8 : 0, paddingTop: running.length > 0 ? 8 : 0, borderTop: running.length > 0 ? "1px solid var(--border)" : "none" }}>
                  <div style={{ padding: "0 7px 4px", color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 9, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}>{t("subagents.history")}</div>
                  {finished.map((subagent) => <SubagentRow key={subagent.id} subagent={subagent} selected={false} onSelect={() => setSelectedId(subagent.id)} />)}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
}

/**
 * Der eine Einstieg in laufende Hintergrundarbeit: ein Roboter-Knopf in der
 * Zeile ueber dem Composer.
 *
 * ### Warum ein Knopf und keine Spalte mehr
 *
 * Die Spalte neben dem Chat kostete auf jedem Desktop dauerhaft Breite fuer
 * eine Flaeche, die meistens leer ist; auf dem Telefon gab es dafuer eine
 * Pille ueber der Liste. Beides ist derselbe Gedanke an zwei Orten. Der Knopf
 * erscheint nur, solange es Arbeit gibt, und oeffnet einen Dialog — der Chat
 * behaelt seine Breite, und die Delegation ist auf jedem Geraet am selben Ort.
 *
 * ### Was der Dialog ehrlich sagen muss
 *
 * Subagenten sind adressierbar: jede Zeile oeffnet ihr Live-Transkript.
 * Vibe-Arbeitssitzungen sind es nicht (sie laufen als eigene Sessions hinter
 * den `vibe_*`-Werkzeugen, nicht als `SubagentSnapshot`), deshalb bekommt der
 * Dialog fuer sie eine Zeile Text und keine tote Zeile in der Liste.
 */
export function SubagentAgentButton({ sessionId, cwd, subagents, vibeWorkers = 0 }: {
  sessionId: string | null;
  cwd?: string;
  subagents: SubagentSnapshot[];
  /** Arbeitssitzungen des Vibe-Modus; sie erscheinen nicht als Subagenten. */
  vibeWorkers?: number;
}) {
  const { t } = useI18n();
  const mode = useAnimationMode();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const running = subagents.filter(isSubagentActive).length;
  const active = running > 0 || vibeWorkers > 0;
  // Der Knopf zaehlt, was er oeffnen kann: laufende Subagenten und Vibe-Arbeiter.
  const count = running + vibeWorkers;

  // Sichtbar nur waehrend Arbeit — fertige Zeilen sind Historie, kein Grund fuer
  // einen Knopf. Ein offener Dialog bleibt stehen: wer gerade ein Transkript
  // liest, wird nicht unter den Fingern ausgeblendet, wenn der letzte Lauf endet.
  if (!sessionId || (!active && !open)) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-label={t("subagents.open", { count })}
        title={t("subagents.open", { count })}
        onClick={() => setOpen(true)}
        style={{
          position: "relative",
          display: "grid",
          placeItems: "center",
          width: 40,
          height: 40,
          padding: 0,
          flexShrink: 0,
          border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
          borderRadius: "var(--radius-control)",
          background: "var(--bg-hover)",
          color: active ? "var(--accent)" : "var(--text-muted)",
          cursor: "pointer",
        }}
      >
        {/* Der Puls liegt auf einer eigenen Ebene und aendert nur die
            Deckkraft: die Farbe kaeme sonst als `color-mix()`-String in die
            Animation, den kein Animations-Backend interpolieren kann. */}
        <motion.span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: -3,
            borderRadius: "var(--radius-control)",
            boxShadow: "0 0 0 2px color-mix(in srgb, var(--accent) 45%, transparent)",
            pointerEvents: "none",
          }}
          animate={active && mode !== "off" ? { opacity: [0.25, 1, 0.25] } : { opacity: 0 }}
          transition={PULSE_TRANSITION}
        />
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="7" width="16" height="12" rx="3.5" />
          <path d="M12 7V4" />
          <circle cx="12" cy="3" r="1.2" />
          <circle cx="9" cy="12.5" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="12.5" r="1.1" fill="currentColor" stroke="none" />
          <path d="M9 16h6" />
        </svg>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          bare
          layer={120}
          showCloseButton={false}
          // Kein Trigger am Primitiv (der Dialog wird von hier geoeffnet), also
          // nimmt der Aufrufer den Fokus selbst mit zurueck.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            buttonRef.current?.focus();
          }}
          style={{
            width: "min(780px, 92vw)",
            height: "min(72dvh, 640px)",
            display: "flex",
            flexDirection: "column",
            gap: 0,
            padding: 0,
            overflow: "hidden",
            outline: "none",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-panel)",
            boxShadow: "var(--shadow-2)",
            background: "var(--bg-panel)",
            color: "var(--text)",
          }}
        >
          <div className="os-plate-strip" style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, padding: "4px 6px 4px 14px", borderBottom: "1px solid var(--border)" }}>
            <DialogTitle className="os-eyebrow" style={{ flex: 1, minWidth: 0 }}>
              {t("subagents.title")}
            </DialogTitle>
            <button
              type="button"
              onClick={() => setOpen(false)}
              title={t("i18n.close")}
              aria-label={t("i18n.close")}
              style={{ display: "grid", placeItems: "center", width: 44, height: 44, padding: 0, border: "none", borderRadius: "var(--radius-control)", background: "transparent", color: "var(--text-muted)", cursor: "pointer", flexShrink: 0 }}
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="m4 4 8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>

          {vibeWorkers > 0 ? (
            <p style={{ margin: 0, padding: "7px 14px", borderBottom: "1px solid var(--border)", color: "var(--text-muted)", fontSize: 10.5, lineHeight: 1.5 }}>
              {t("subagents.vibeWorkers", { count: vibeWorkers })}
            </p>
          ) : null}

          <div style={{ display: "flex", flex: "1 1 auto", minHeight: 0 }}>
            <SubagentPanel sessionId={sessionId} cwd={cwd} subagents={subagents} collapsible={false} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
