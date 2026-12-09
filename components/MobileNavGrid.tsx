"use client";

import { Pressable } from "./motion/Pressable";
import { useI18n } from "@/hooks/useI18n";
import { useCalendarText } from "./calendar/useCalendarText";
import type { InitialNavigation } from "@/lib/initial-navigation";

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
  onOpenSidebar,
}: {
  open: boolean;
  activeView: AppView;
  isAdmin: boolean;
  sessionCwd: string | null;
  onSelectView: (view: Exclude<AppView, "chat">) => void;
  onNewSession: () => void;
  onOpenSettings: () => void;
  onOpenSidebar: () => void;
}) {
  const { t } = useI18n();
  const calendarText = useCalendarText();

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
      label: t("projects.title"),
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
      label: calendarText("calendar.open"),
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
      label: t("scheduled.open"),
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
      label: t("skills.title"),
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
      label: t("newsletters.open"),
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
          label: t("stats.open"),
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
      label: t("common.settings"),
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
      label: t("i18n.newSession"),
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

  // Die neunte Zelle: Sidebar öffnen (Projects/Sessions/Explorer).
  const cells: GridTarget[] = [...targets];
  cells.push({
    key: "sidebar",
    label: t("sidebar.show"),
    active: false,
    onClick: onOpenSidebar,
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <line x1="9" y1="3" x2="9" y2="21" />
      </svg>
    ),
  });

  return (
    <nav
      aria-label={t("mobileNav.label")}
      className="mobile-nav-grid"
      data-open={open ? "true" : "false"}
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
    </nav>
  );
}