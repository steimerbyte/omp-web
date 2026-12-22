"use client";

import { useEffect, useRef } from "react";
import { Pressable } from "./motion/Pressable";
import { useI18n } from "@/hooks/useI18n";
import { useCalendarText } from "./calendar/useCalendarText";
import type { InitialNavigation } from "@/lib/initial-navigation";

/** Fokussierbare Ziele im Grid (Schliessen-Knopf und Kacheln). */
function getGridFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("button, a[href], [tabindex]")).filter((element) => {
    if (element.hasAttribute("disabled") || element.hasAttribute("hidden")) return false;
    if (element.getAttribute("aria-hidden") === "true") return false;
    const tabIndex = element.getAttribute("tabindex");
    if (tabIndex !== null && Number(tabIndex) < 0) return false;
    if (element.tagName === "A" && !element.hasAttribute("href")) return false;
    return true;
  });
}

type AppView = InitialNavigation["requestedView"];

/**
 * Die Handy-Navigation als 3×3-Grid OBEN (Entscheidung A, Owner-Änderung).

 * Keine Bottom-Bar: acht globale Ziele plus „Neu" in einem 3×3-Raster grosser
 * Icons. Der Grid liegt unter dem Header und schiebt den Inhalt nach unten;
 * er ist keins der drei konkurrierenden Navigationssysteme, sondern ersetzt
 * auf dem Telefon die waagerecht scrollende Randleiste im Schubfach.
 *
 * Animationen (Spec in `docs/design/2026-12-nav/mobile-top-grid.svg`):
 * - Öffnen: Stagger 40 ms pro Zelle, opacity 0→1 + translateY 8→0, 220 ms.
 * - Schliessen: umgekehrter Stagger, 160 ms, kein translateY.
 * - Hover/Press: kommt aus `Pressable` (scale 0.96) — hier nicht doppelt.
 * - Aktiv: 3 px Mint-Kante links + Mint-soft-Fläche.
 * - `prefers-reduced-motion`: kein Stagger, Grid erscheint sofort.
 */

const GRID_STAGGER_MS = 0.04;
const GRID_ENTER_MS = 0.22;
const GRID_EXIT_MS = 0.16;

type GridTarget = {
  key: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
};

const ICON_PROPS = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function MobileNavGrid({
  open,
  activeView,
  isAdmin,
  sessionCwd,
  onSelectView,
  onNewSession,
  onOpenSettings,
  onClose,
}: {
  open: boolean;
  activeView: AppView;
  isAdmin: boolean;
  sessionCwd: string | null;
  onSelectView: (view: Exclude<AppView, "chat">) => void;
  onNewSession: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const calendarText = useCalendarText();
  const navRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // E6: Das Grid bleibt im Fluss (kein Scrim), wird aber als Overlay bedient:
  // Fokus startet auf dem Schliessen-Knopf, Tab/Shift+Tab bleiben im Grid und
  // Escape schliesst. Die uebrige Shell ist waehrenddessen `inert`/`aria-hidden`.
  useEffect(() => {
    if (!open) return;
    const closeButton = closeButtonRef.current;
    if (closeButton && typeof closeButton.focus === "function") closeButton.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
      const root = navRef.current;
      if (!root) return;
      const focusables = getGridFocusableElements(root);
      if (focusables.length === 0) {
        event.preventDefault();
        closeButtonRef.current?.focus();
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (!active || active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open]);

  const targets: GridTarget[] = [
    {
      key: "chat",
      label: t("mobileNav.chat"),
      active: activeView === "chat",
      onClick: () => onSelectView("chat" as Exclude<AppView, "chat">),
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      key: "projects",
      label: t("mobileNav.projects"),
      active: activeView === "projects",
      onClick: () => onSelectView("projects"),
      icon: (
        <svg {...ICON_PROPS}>
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
        </svg>
      ),
    },
    {
      key: "calendar",
      label: t("mobileNav.calendar"),
      active: activeView === "calendar",
      onClick: () => onSelectView("calendar"),
      icon: (
        <svg {...ICON_PROPS}>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="16" y1="2" x2="16" y2="6" />
        </svg>
      ),
    },
    {
      key: "scheduled",
      label: t("mobileNav.scheduled"),
      active: activeView === "scheduled",
      onClick: () => onSelectView("scheduled"),
      icon: (
        <svg {...ICON_PROPS}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      ),
    },
    {
      key: "skills",
      label: t("mobileNav.skills"),
      active: activeView === "skills",
      onClick: () => onSelectView("skills"),
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      ),
    },
    {
      key: "newsletters",
      label: t("mobileNav.newsletters"),
      active: activeView === "newsletters",
      onClick: () => onSelectView("newsletters"),
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9" />
          <path d="M18 14h-8" />
          <path d="M15 18h-5" />
          <path d="M10 6h8v4h-8V6z" />
        </svg>
      ),
    },
    ...(isAdmin
      ? [{
          key: "stats",
          label: t("mobileNav.stats"),
          active: activeView === "stats",
          onClick: () => onSelectView("stats"),
          icon: (
            <svg {...ICON_PROPS}>
              <polyline points="3 12 7 12 10 5 14 19 17 12 21 12" />
            </svg>
          ),
        }]
      : []),
    {
      key: "settings",
      label: t("mobileNav.settings"),
      active: false,
      onClick: onOpenSettings,
      icon: (
        <svg {...ICON_PROPS}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.09A1.7 1.7 0 0 0 4.6 8.5a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.09A1.7 1.7 0 0 0 15.5 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.12.39.33.74.6 1 .3.28.69.42 1.1.4h.09v4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
        </svg>
      ),
    },
    {
      key: "new",
      label: t("mobileNav.new"),
      active: false,
      disabled: !sessionCwd,
      onClick: onNewSession,
      icon: (
        <svg {...ICON_PROPS}>
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      ),
    },
  ];

  // Entscheidung A (Owner): 3×3-Raster mit 8 globalen Zielen + „Neu" als
  // 9. Zelle. Der Schubfach-Zugang ist ein eigener Topbar-Knopf, keine
  // Grid-Zelle.
  const cells: GridTarget[] = targets;

  return (
    <nav
      ref={navRef}
      aria-label={t("mobileNav.label")}
      className="mobile-nav-grid"
      data-open={open ? "true" : "false"}
      style={{ position: "relative" }}
    >
      {cells.map((cell, index) => (
        <Pressable
          key={cell.key}
          type="button"
          onClick={cell.onClick}
          disabled={cell.disabled}
          title={cell.label}
          aria-label={cell.label}
          aria-pressed={cell.active}
          className={`mobile-nav-cell${cell.active ? " is-active" : ""}`}
          style={{
            // Stagger: jede Zelle erscheint 40 ms spaeter als die vorherige.
            animationDelay: open ? `${index * GRID_STAGGER_MS}s` : undefined,
            animationDuration: open
              ? `${GRID_ENTER_MS}s`
              : `${GRID_EXIT_MS}s`,
          }}
        >
          <span className="mobile-nav-cell-icon" aria-hidden="true">
            {cell.icon}
          </span>
          <span className="mobile-nav-cell-label">{cell.label}</span>
        </Pressable>
      ))}
      {/* 10. Element im Grid: Schliessen-Knopf (44x44) innerhalb der Flaeche. */}
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        title={t("mobileNav.close")}
        aria-label={t("mobileNav.close")}
        data-mobile-nav-close="true"
        className="mobile-nav-close"
        style={{
          position: "absolute",
          top: 6,
          right: 6,
          zIndex: 2,
          width: 44,
          height: 44,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          border: "1px solid var(--border-strong)",
          borderRadius: 999,
          background: "var(--bg-panel)",
          color: "var(--text)",
          boxShadow: "var(--shadow-1)",
          cursor: "pointer",
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <line x1="5" y1="5" x2="19" y2="19" />
          <line x1="19" y1="5" x2="5" y2="19" />
        </svg>
      </button>
    </nav>
  );
}