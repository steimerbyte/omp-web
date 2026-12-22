"use client";
import { useI18n } from "@/hooks/useI18n";
import type { ReactNode } from "react";

// Ein Intl.DateTimeFormat pro Aufruf kostet gemessen ~33 µs (Chromium 149, 2026-11-07); diese Zeile laeuft 199x pro Render (7,5-MB-Transkript, 6,3 von 13,8 ms). Eine Instanz.
const TIME_FORMAT = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

/**
 * Eine Ausgabe im Transkript als einzeilige Offenlegung. `children` wird nur
 * gemountet, wenn die Zeile offen ist — der ganze Punkt der Uebung: ein
 * zugeklapptes Transkript kostet kein Layout und kein Markdown-Rendering.
 * Der Auf-/Zu-Zustand gehoert dem Aufrufer (ChatWindow), damit er weder einen
 * Stream-Neurender noch das Nachladen alter Seiten verliert.
 */
export function CollapsibleMessage({ id, open, onToggle, label, preview, meta = [], timestamp, children }: {
  id: string;
  open: boolean;
  onToggle: () => void;
  label: string;
  preview: string;
  /** Kleine Meta-Teile rechts an der Zeile, mit " · " verbunden. */
  meta?: string[];
  timestamp?: number;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const parts = [...meta];
  if (timestamp) parts.push(TIME_FORMAT.format(timestamp));

  return (
    <div style={{ marginBottom: 14 }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        title={open ? t("chat.collapseOutput") : t("chat.expandOutput")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          minWidth: 0,
          minHeight: 30,
          padding: "4px 10px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-control)",
          background: "var(--bg-subtle)",
          color: "var(--text-muted)",
          cursor: "pointer",
          fontSize: 11,
          textAlign: "left",
          fontFamily: "var(--font-mono)",
        }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: open ? "rotate(90deg)" : "none" }}>
          <polyline points="4 2.5 7.5 6 4 9.5" />
        </svg>
        <span style={{ flexShrink: 0, color: "var(--text-muted)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}>{label}</span>
        {!open && preview && (
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text-dim)", fontSize: 12 }}>
            {preview}
          </span>
        )}
        {parts.length > 0 && (
          <span className="os-num" style={{ marginLeft: "auto", flexShrink: 0, color: "var(--text-dim)", fontSize: 11, letterSpacing: "0.4px" }}>
            {parts.join(" · ")}
          </span>
        )}
      </button>
      <div id={id} style={{ marginTop: open ? 10 : 0 }}>
        {open && children}
      </div>
    </div>
  );
}
