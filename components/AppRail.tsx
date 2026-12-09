"use client";

import { Pressable } from "./motion/Pressable";
import { useCalendarText } from "./calendar/useCalendarText";
import { useI18n } from "@/hooks/useI18n";
import type { InitialNavigation } from "@/lib/initial-navigation";

/**
 * Die schmale Leiste ganz links: die globalen Ziele, die vorher im Panel
 * standen. Sie liegt ausserhalb der resizable `Group` und behaelt ihre 48px,
 * egal wie breit die Seitenleiste gezogen ist.
 *
 * Auf dem Telefon ist dieselbe Komponente eine waagerechte Zeile im
 * Schubfach — der Unterschied ist die Klasse `app-rail--drawer` und steht in
 * `globals.css`. Den Schubfach-Schalter gibt es dort nicht: auf dem Telefon
 * bleibt er in der Kopfzeile, weil die Leiste selbst im Schubfach liegt und
 * sich sonst nicht schliessen liesse.
 *
 * Kein `z-index`: die Leiste ist `position: relative`, und `position` plus
 * `z-index` wuerde einen Stapelkontext erzeugen, in dem das grosse
 * Explorer-Fenster (1300) gefangen bliebe. Siehe `AppShell.tsx`.
 */

type AppView = InitialNavigation["requestedView"];

interface Props {
  variant: "desktop" | "drawer";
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
  pressed,
  disabled,
  drawer,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  /** Im Schubfach sitzt die Mint-Kante unten statt links. */
  drawer?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      className="app-rail-button"
      // Desktop-Kante kommt aus globals.css (inset 3px 0). Im Schubfach steht
      // die Kante unten, deshalb ueberschreibt sie die Box-Shadow dort.
      style={drawer && pressed ? { boxShadow: "inset 0 -2px 0 var(--accent)" } : undefined}
    >
      <span aria-hidden="true" style={{ display: "flex" }}>{children}</span>
    </Pressable>
  );
}

export function AppRail({
  variant,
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
  const showToggle = variant === "desktop";
  const isDrawer = variant === "drawer";

  return (
    <nav
      aria-label={t("appRail.label")}
      className={`app-rail${isDrawer ? " app-rail--drawer" : " app-rail--desktop"}`}
      // Desktop: dunkler Grund (#08090b) wie Seite und Sidebar. Im Schubfach
      // ist die Leiste die Kopfzeile des Panels und bleibt #121212.
      style={{ background: isDrawer ? "var(--bg-panel)" : "var(--bg)" }}
    >
      {showToggle && (
        <Pressable
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? t("sidebar.hide") : t("sidebar.show")}
          aria-label={sidebarOpen ? t("sidebar.hide") : t("sidebar.show")}
          aria-expanded={sidebarOpen}
          aria-controls="session-sidebar"
          className="app-rail-button app-rail-toggle"
        >
          <span aria-hidden="true" style={{ display: "flex" }}>
            {sidebarOpen ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" /><line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </span>
        </Pressable>
      )}

      <RailButton
        drawer={isDrawer}
        label={sessionCwd ? t("sidebar.newSessionTitle", { path: sessionCwd }) : t("sidebar.selectProject")}
        disabled={!sessionCwd}
        onClick={onNewSession}
      >
        <svg width="16" height="16" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <line x1="6" y1="1" x2="6" y2="11" />
          <line x1="1" y1="6" x2="11" y2="6" />
        </svg>
      </RailButton>

      <RailButton
        drawer={isDrawer}
        label={t("projects.title")}
        pressed={activeView === "projects"}
        onClick={() => onSelectView("projects")}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
        </svg>
      </RailButton>

      <RailButton
        drawer={isDrawer}
        label={calendarText("calendar.open")}
        pressed={activeView === "calendar"}
        onClick={() => onSelectView("calendar")}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="16" y1="2" x2="16" y2="6" />
        </svg>
      </RailButton>

      <RailButton
        drawer={isDrawer}
        label={t("scheduled.open")}
        pressed={activeView === "scheduled"}
        onClick={() => onSelectView("scheduled")}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      </RailButton>

      <RailButton
        drawer={isDrawer}
        label={t("skills.title")}
        pressed={activeView === "skills"}
        onClick={() => onSelectView("skills")}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      </RailButton>

      <RailButton
        drawer={isDrawer}
        label={t("newsletters.open")}
        pressed={activeView === "newsletters"}
        onClick={() => onSelectView("newsletters")}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9" />
          <path d="M18 14h-8" />
          <path d="M15 18h-5" />
          <path d="M10 6h8v4h-8V6z" />
        </svg>
      </RailButton>

      <div className="app-rail-spacer" />

      {isAdmin && (
        <RailButton
          drawer={isDrawer}
        label={t("stats.open")}
          pressed={activeView === "stats"}
          onClick={() => onSelectView("stats")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 12 7 12 10 5 14 19 17 12 21 12" />
          </svg>
        </RailButton>
      )}

      <RailButton drawer={isDrawer}
        label={t("common.settings")} onClick={onOpenSettings}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.09A1.7 1.7 0 0 0 4.6 8.5a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.09A1.7 1.7 0 0 0 15.5 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.12.39.33.74.6 1 .3.28.69.42 1.1.4h.09v4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
        </svg>
      </RailButton>
    </nav>
  );
}
