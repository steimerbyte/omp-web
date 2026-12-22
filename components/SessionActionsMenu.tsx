"use client";

import { useEffect, useRef, useState } from "react";
import { Pressable } from "./motion/Pressable";
import { useI18n } from "@/hooks/useI18n";

/**
 * Das „⋯"-Menü der Session-Werkzeuge (Entscheidung B).
 *
 * Ersetzt die fünf dauerhaft sichtbaren Textknöpfe der Topleiste
 * (Vollständiger Verlauf, Titel generieren, Branches, Terminal, System).
 * Auf dem Desktop ist es ein Popover am Auslöser, auf dem Telefon ein
 * Bottom-Sheet. Maximal zwei primäre Aktionen bleiben inline; der Rest
 * liegt hier.
 *
 * Die Werkzeuge selbst bleiben ihre bestehenden Komponenten/Handler —
 * das Menü ist nur die Präsentation, nicht die Logik.
 */

export type SessionAction = {
  key: string;
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
  /** Aktive状态 (z. B. System-Prompt geladen) — faerbt das Icon. */
  active?: boolean;
  onClick: () => void;
};

const ICON_PROPS = {
  width: 15,
  height: 15,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function SessionActionsMenu({
  actions,
  isMobile,
  compact = false,
  anchorRef,
}: {
  actions: SessionAction[];
  isMobile: boolean;
  /** Kompaktes Desktop-Band (1024): 34-px-Ausloeser statt 36 px. */
  compact?: boolean;
  anchorRef?: React.RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Position des Popovers unter dem Ausloeser (Desktop).
  useEffect(() => {
    if (!open || isMobile) return;
    const anchor = anchorRef?.current ?? triggerRef.current;
    if (!anchor) return;
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      setPos({ top: rect.bottom + 4, left: Math.max(8, rect.right - 260) });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, isMobile, anchorRef]);

  // Schliessen bei aussen-click oder Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const trigger = (
    <Pressable
      ref={triggerRef}
      type="button"
      onClick={() => setOpen((cur) => !cur)}
      title={t("sessionActions.label")}
      aria-label={t("sessionActions.label")}
      aria-expanded={open}
      aria-haspopup="menu"
      data-topbar-control="session"
      className="session-actions-trigger"
      style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        width: isMobile ? 44 : compact ? 34 : 36,
        height: isMobile ? 44 : compact ? 34 : 36,
        padding: 0,
        background: open ? "var(--bg-selected)" : "none",
        border: "none", borderTop: open ? "2px solid var(--accent)" : "2px solid transparent",
        color: open ? "var(--text)" : "var(--text-muted)",
        cursor: "pointer", flexShrink: 0,
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    </Pressable>
  );

  const menuRows = (
    <div role="menu" aria-label={t("sessionActions.label")} className="session-actions-menu">
      {actions.map((action) => (
        <button
          key={action.key}
          type="button"
          role="menuitem"
          disabled={action.disabled}
          onClick={() => { action.onClick(); setOpen(false); }}
          className="session-actions-row"
          style={{
            display: "flex", alignItems: "center", gap: 10,
            width: "100%", padding: "0 14px", height: 44,
            background: "none", border: "none",
            borderBottom: "1px solid var(--border)",
            color: action.disabled ? "var(--text-dim)" : action.active ? "var(--accent)" : "var(--text-muted)",
            cursor: action.disabled ? "not-allowed" : "pointer",
            opacity: action.disabled ? 0.45 : 1,
            fontFamily: "var(--font-sans)", fontSize: 13,
            textAlign: "left", whiteSpace: "nowrap",
          }}
        >
          <span aria-hidden="true" style={{ display: "flex", color: action.active ? "var(--accent)" : "inherit" }}>
            {action.icon}
          </span>
          {action.label}
        </button>
      ))}
    </div>
  );

  return (
    <div ref={rootRef} className="session-actions-root" style={{ display: "flex", height: isMobile ? 44 : "100%", flexShrink: 0 }}>
      {trigger}
      {open && isMobile && (
        <div className="session-actions-scrim" onClick={() => setOpen(false)} />
      )}
      {open && !isMobile && pos && (
        <div
          className="session-actions-popover"
          style={{
            position: "fixed", top: pos.top, left: pos.left,
            width: 260, zIndex: 500,
            background: "var(--bg-panel)", border: "1px solid var(--border-strong)",
            boxShadow: "0 12px 32px -12px #000c",
          }}
        >
          {menuRows}
        </div>
      )}
      {open && isMobile && (
        <div className="session-actions-sheet">
          <div className="session-actions-sheet-grabber" aria-hidden="true" />
          <div className="session-actions-sheet-title">{t("sessionActions.label")}</div>
          {menuRows}
        </div>
      )}
    </div>
  );
}