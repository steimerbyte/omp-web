"use client";

import type { ReactNode } from "react";
import { Pressable } from "./motion/Pressable";
import { useCalendarText } from "./calendar/useCalendarText";
import { useI18n } from "@/hooks/useI18n";
import type { InitialNavigation } from "@/lib/initial-navigation";

/**
 * Die 72-px-Leiste ganz links (Richtung C „Werkhalle“): Brand, Neu-Platte,
 * die Gruppe „Arbeit“ und die Gruppe „System“. Sie liegt ausserhalb der
 * resizable `Group` und behaelt ihre Breite, egal wie breit die Seitenleiste
 * gezogen ist.
 *
 * Kein `z-index`: die Leiste ist `position: relative`, und `position` plus
 * `z-index` wuerde einen Stapelkontext erzeugen, in dem das grosse
 * Explorer-Fenster (1300) gefangen bliebe. Siehe `AppShell.tsx`. Auf dem
 * Telefon ist die Leiste ausgeblendet (`globals.css`, max-width 640px); den
 * Drawer oeffnet der Topbar-Trigger. Es gibt nur diese eine Rail.
 */

type AppView = InitialNavigation["requestedView"];

interface Props {
  activeView: AppView;
  isAdmin: boolean;
  /** Das cwd, in dem eine neue Sitzung startet; `null` deaktiviert den Knopf. */
  sessionCwd: string | null;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onNewSession: () => void;
  onSelectView: (view: Exclude<AppView, "chat">) => void;
  onOpenSettings: () => void;
}

function RailButton({
  label,
  visibleLabel,
  pressed,
  disabled,
  className,
  onClick,
  children,
}: {
  /** aria-label und title: die bestehende Aktionsbeschreibung. */
  label: string;
  /** Sichtbares Title-Case-Label unter dem Icon. */
  visibleLabel: string;
  pressed?: boolean;
  disabled?: boolean;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const active = pressed === true;
  return (
    <Pressable
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={active ? "page" : undefined}
      disabled={disabled}
      className={`app-rail-button${active ? " is-active" : ""}${className ? ` ${className}` : ""}`}
    >
      <span aria-hidden="true" className="app-rail-icon">{children}</span>
      <span className="app-rail-label">{visibleLabel}</span>
    </Pressable>
  );
}

export function AppRail({
  activeView,
  isAdmin,
  sessionCwd,
  sidebarOpen,
  onToggleSidebar,
  onNewSession,
  onSelectView,
  onOpenSettings,
}: Props) {
  const { t } = useI18n();
  // Der Kalender ist ein deutsches Kalendersystem — auch dieser Knopf heisst
  // auf Deutsch. Siehe `components/calendar/useCalendarText.ts`.
  const calendarText = useCalendarText();
  const newLabel = sessionCwd
    ? t("sidebar.newSessionTitle", { path: sessionCwd })
    : t("sidebar.selectProject");
  const toggleLabel = sidebarOpen ? t("sidebar.hide") : t("sidebar.show");

  return (
    <nav aria-label={t("appRail.label")} className="app-rail">
      <div className="app-rail-brand" aria-hidden="true">π</div>

      <RailButton
        className="app-rail-new"
        label={newLabel}
        visibleLabel={t("sidebar.new")}
        disabled={!sessionCwd}
        onClick={onNewSession}
      >
        <svg width="18" height="18" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <line x1="6" y1="1" x2="6" y2="11" />
          <line x1="1" y1="6" x2="11" y2="6" />
        </svg>
      </RailButton>

      <div className="app-rail-sep" aria-hidden="true" />

      <nav className="app-rail-group" aria-label={t("appRail.groupWork")}>
        <RailButton
          label={t("projects.title")}
          visibleLabel={t("sidebar.projects")}
          pressed={activeView === "projects"}
          onClick={() => onSelectView("projects")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
          </svg>
        </RailButton>

        <RailButton
          label={calendarText("calendar.open")}
          visibleLabel={t("appRail.calendarLabel")}
          pressed={activeView === "calendar"}
          onClick={() => onSelectView("calendar")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <line x1="3" y1="10" x2="21" y2="10" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="16" y1="2" x2="16" y2="6" />
          </svg>
        </RailButton>

        <RailButton
          label={t("scheduled.open")}
          visibleLabel={t("appRail.scheduledLabel")}
          pressed={activeView === "scheduled"}
          onClick={() => onSelectView("scheduled")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15.5 14" />
          </svg>
        </RailButton>

        <RailButton
          label={t("skills.title")}
          visibleLabel={t("skills.title")}
          pressed={activeView === "skills"}
          onClick={() => onSelectView("skills")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </RailButton>

        <RailButton
          label={t("newsletters.open")}
          visibleLabel={t("newsletters.title")}
          pressed={activeView === "newsletters"}
          onClick={() => onSelectView("newsletters")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9" />
            <path d="M18 14h-8" />
            <path d="M15 18h-5" />
            <path d="M10 6h8v4h-8V6z" />
          </svg>
        </RailButton>
      </nav>

      <div className="app-rail-spacer" />

      <div className="app-rail-sep" aria-hidden="true" />

      <nav className="app-rail-group" aria-label={t("appRail.groupSystem")}>
        {isAdmin && (
          <RailButton
            label={t("stats.open")}
            visibleLabel={t("stats.open")}
            pressed={activeView === "stats"}
            onClick={() => onSelectView("stats")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 12 7 12 10 5 14 19 17 12 21 12" />
            </svg>
          </RailButton>
        )}

        <RailButton
          label={t("common.settings")}
          visibleLabel={t("common.settings")}
          onClick={onOpenSettings}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.09A1.7 1.7 0 0 0 4.6 8.5a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.09A1.7 1.7 0 0 0 15.5 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.12.39.33.74.6 1 .3.28.69.42 1.1.4h.09v4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
          </svg>
        </RailButton>

        <Pressable
          type="button"
          onClick={onToggleSidebar}
          title={toggleLabel}
          aria-label={toggleLabel}
          aria-expanded={sidebarOpen}
          aria-controls="session-sidebar"
          data-sidebar-toggle="true"
          className="app-rail-button app-rail-toggle"
        >
          <span aria-hidden="true" className="app-rail-icon">
            {sidebarOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" /><line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </span>
          <span className="app-rail-label">{t("appRail.sidebarLabel")}</span>
        </Pressable>
      </nav>
    </nav>
  );
}
