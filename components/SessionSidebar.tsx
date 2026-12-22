"use client";

import { Fragment, useEffect, useLayoutEffect, useState, useCallback, useMemo, useRef, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, FileText, Folder, GitBranch, MoreVertical, Plus, RefreshCw, Search, Sparkles, Trash2, X } from "lucide-react";
import type { SessionInfo } from "@/lib/types";
import type { BotView } from "@/lib/bots";
import { dispatchSessionRowContextMenu } from "@/lib/session-row-context-menu";
import { skillExpansionToCommand } from "@/lib/slash-display";
import { formatRelativeTime } from "@/lib/i18n/format";
import { useI18n } from "@/hooks/useI18n";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  CONTENT_SEARCH_MAX_LENGTH,
  CONTENT_SEARCH_MIN_LENGTH,
  useSessionContentSearch,
  type SessionContentMatch,
} from "@/hooks/useSessionContentSearch";
import { useBots } from "@/hooks/useBots";
import { BotsSection } from "./BotsSection";
import { OmpUpdateIndicator } from "./OmpUpdateIndicator";
import { Pressable } from "./motion/Pressable";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Skeleton } from "./motion/Skeleton";
import { ThinkingDots } from "./motion/ThinkingDots";
import { useAnimationPreference } from "./motion/AnimationProvider";
import { DURATION_EXIT } from "./motion/animations";
import { DirectoryPicker } from "./DirectoryPicker";
import { FileExplorer, type ChangesSummary, type FileExplorerHandle } from "./FileExplorer";
import { SidebarSplitter } from "./SidebarSplitter";
import styles from "./AtelierSidebarExplorer.module.css";

const SIDEBAR_ROOT_CLASS = styles.sidebarScope ? `sidebar-c ${styles.sidebarScope}` : "sidebar-c";
const WS_MENU_CLASS = styles.wsMenu ? `ws-menu-c ${styles.wsMenu}` : "ws-menu-c";

declare global {
  interface Window {
    piDesktop?: {
      selectDirectory: () => Promise<string | null>;
    };
  }
}

interface Props {
  selectedSessionId: string | null;
  optimisticSession?: SessionInfo | null;
  onSelectSession: (session: SessionInfo, isRestore?: boolean) => void;
  onNewSession?: (sessionId: string, cwd: string) => void;
  initialSessionId?: string | null;
  skipInitialProjectSelection?: boolean;
  onInitialRestoreDone?: () => void;
  refreshKey?: number;
  onSessionDeleted?: (sessionId: string) => void;
  selectedCwd?: string | null;
  onCwdChange?: (cwd: string | null, projectRoot?: string | null) => void;
  onOpenFile?: (filePath: string, fileName: string, options?: { sourceSessionId?: string | null; modeHint?: "diff" | "edit" }) => void;
  explorerRefreshKey?: number;
  onExplorerRefresh?: () => void;
  /**
   * Meldet, ob der Explorer der Seitenleiste gerade im grossen Fenster offen
   * ist. `AppShell` braucht das fuer seine Resizer-Trennlinien, die waehrend
   * des Fensters weder sichtbar sein noch bedienbar duerfen.
   */
  onExplorerPopupOpenChange?: (open: boolean) => void;
  onAtMention?: (relativePath: string, isDir: boolean) => void;
  onAtMentions?: (relativePaths: string[]) => void;
  /** Fired when a session that is not currently selected finishes running.
   *  Lets the app play a cross-workspace completion tone. */
  onBackgroundTaskDone?: () => void;
  /** Overlay/Drawer: der Kopf zeigt den Schliessen-Knopf. */
  sidebarDialog?: boolean;
  /** False, wenn die Sidebar gerade zugeklappt/geschlossen ist. */
  sidebarVisible?: boolean;
  /** Schliesst Overlay/Drawer ueber den ×-Knopf im Workspace-Kopf. */
  onCloseSidebar?: () => void;
}

interface WorktreeEntry {
  path: string;
  branch: string | null;
  isMain: boolean;
}

interface WorktreeState {
  /** The cwd this data was fetched for — guards against stale responses */
  forCwd: string;
  projectRoot: string;
  isGit: boolean;
  /** False when forCwd is a repo subdirectory — the switcher is hidden there
   *  because subdir sessions keep their own project identity */
  isTopLevel: boolean;
  worktrees: WorktreeEntry[];
}

const UNREAD_SESSIONS_STORAGE_KEY = "omp-web:unread-session-ids";
const RUNNING_SESSIONS_POLL_MS = 2500;
const PROJECT_SESSION_LIMIT = 5;
const COLLAPSED_PROJECTS_STORAGE_KEY = "omp-web:collapsed-projects";
const REMOVED_PROJECTS_STORAGE_KEY = "omp-web:removed-projects";

function normalizeProjectKey(project: string): string {
  const normalized = project.replace(/\\/g, "/");
  return /^[a-zA-Z]:\//.test(normalized) ? normalized.toLowerCase() : normalized;
}

function loadRemovedProjects(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(REMOVED_PROJECTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((project): project is string => typeof project === "string").map(normalizeProjectKey))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveRemovedProjects(projects: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    if (projects.size === 0) window.localStorage.removeItem(REMOVED_PROJECTS_STORAGE_KEY);
    else window.localStorage.setItem(REMOVED_PROJECTS_STORAGE_KEY, JSON.stringify([...projects]));
  } catch {
    // Ignore storage quota and privacy-mode errors.
  }
}




function loadUnreadSessionIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(UNREAD_SESSIONS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return new Set(parsed.filter((id): id is string => typeof id === "string"));
    return new Set();
  } catch {
    return new Set();
  }
}

function saveUnreadSessionIds(ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    if (ids.size === 0) window.localStorage.removeItem(UNREAD_SESSIONS_STORAGE_KEY);
    else window.localStorage.setItem(UNREAD_SESSIONS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore storage quota / privacy-mode errors
  }
}
function loadCollapsedProjects(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(COLLAPSED_PROJECTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((path): path is string => typeof path === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveCollapsedProjects(projects: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    if (projects.size === 0) window.localStorage.removeItem(COLLAPSED_PROJECTS_STORAGE_KEY);
    else window.localStorage.setItem(COLLAPSED_PROJECTS_STORAGE_KEY, JSON.stringify([...projects]));
  } catch {
    // Ignore storage quota and privacy-mode errors.
  }
}



/**
 * Return all projects (deduped by projectRoot so worktrees collapse into their
 * main repo) sorted by most recent session activity.
 */
function getRecentProjects(sessions: SessionInfo[]): string[] {
  const latestByRoot = new Map<string, string>(); // projectRoot -> most recent modified
  for (const s of sessions) {
    const root = s.projectRoot ?? s.cwd;
    if (!root) continue;
    const prev = latestByRoot.get(root);
    if (!prev || s.modified > prev) {
      latestByRoot.set(root, s.modified);
    }
  }
  return [...latestByRoot.entries()]
    .sort((a, b) => b[1].localeCompare(a[1]))
    .map(([root]) => root);
}

/** Substitute the home dir prefix with ~ (no path truncation — see PathLabel) */
function displayCwd(cwd: string, homeDir?: string): string {
  return (homeDir && cwd.startsWith(homeDir)) ? "~" + cwd.slice(homeDir.length) : cwd;
}

function projectBaseName(path: string): string {
  const segments = path.replace(/[\\/]+$/, "").split(/[\\/]/);
  return segments.at(-1) || path;
}

function paletteSessionTitle(session: SessionInfo): string {
  const first = skillExpansionToCommand(session.firstMessage) ?? session.firstMessage;
  return session.name || first.slice(0, 50) || session.id.slice(0, 12);
}


/**
 * Path label that ellipsizes on the LEFT, keeping the (most relevant) trailing
 * segments visible: "…orkspace/omp-web". Shows as much of the path as fits
 * instead of a fixed number of segments. The rtl container moves the ellipsis
 * to the left edge; the inner plaintext bidi isolation keeps the path itself
 * rendered strictly left-to-right (no punctuation reordering).
 */
function PathLabel({ text, style }: { text: string; style?: CSSProperties }) {
  return (
    <span
      style={{
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        display: "block",
        minWidth: 0,
        lineHeight: 1.35,
        direction: "rtl",
        textAlign: "left",
        ...style,
      }}
    >
      <span style={{ unicodeBidi: "plaintext" }}>{text}</span>
    </span>
  );
}

/**
 * Der Abgang des Menüs in Millisekunden, aus dem Token statt aus einer Zahl.
 *
 * Der Wert ist doppelt belastet: er ist die Transition des Ausblendens UND der
 * Unmount-Timer. Stünde dort eine eigene Zahl, könnte sie kürzer sein als der
 * Abgang, und das Menü würde mitten im Ausfahren verschwinden — genau der
 * Fehler, den eine Animation nicht verzeiht. `DURATION_EXIT` ist die eine
 * Quelle für beide.
 */
const DROPDOWN_ANIMATION_MS = DURATION_EXIT * 1000;

function AnimatedDropdown({ open, children, style }: { open: boolean; children: ReactNode; style: CSSProperties }) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    let frame: number | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    if (open) {
      setMounted(true);
      setVisible(false);
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => setVisible(true));
      });
    } else {
      setVisible(false);
      timeout = setTimeout(() => setMounted(false), DROPDOWN_ANIMATION_MS);
    }

    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      if (timeout) clearTimeout(timeout);
    };
  }, [open]);

  if (!mounted) return null;

  return (
    <div
      /* Der Projektmenue-Inhalt liegt in einem Portal; der Outside-Klick in
         dieser Datei erkennt ihn an diesem Merkmal statt am DOM-Baum. */
      data-project-menu=""
      style={{
        ...style,
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0) scale(1)" : "translateY(-8px) scale(0.96)",
        transformOrigin: "top center",
        /* Ein- und Abgang getrennt: herein 180 ms auf der Standardkurve,
           hinaus 140 ms beschleunigt. `visible` ist im selben Commit schon der
           neue Zustand, deshalb greift beim Schließen sofort die Abgangsregel. */
        transition: visible
          ? `opacity var(--duration-enter) var(--ease-standard), transform var(--duration-enter) var(--ease-standard)`
          : `opacity var(--duration-exit) var(--ease-exit), transform var(--duration-exit) var(--ease-exit)`,
        pointerEvents: open ? "auto" : "none",
      }}
    >
      {children}
    </div>
  );
}



interface SessionTreeNode {
  session: SessionInfo;
  children: SessionTreeNode[];
}

function buildSessionTree(sessions: SessionInfo[]): SessionTreeNode[] {
  const byId = new Map<string, SessionTreeNode>();
  for (const s of sessions) {
    byId.set(s.id, { session: s, children: [] });
  }

  // Build a map of parentSessionId chains so we can resolve missing ancestors
  const parentOf = new Map<string, string>();
  for (const s of sessions) {
    if (s.parentSessionId) parentOf.set(s.id, s.parentSessionId);
  }

  // Walk up the parentSessionId chain to find the nearest ancestor that exists in byId
  function resolveAncestor(id: string): string | null {
    let cur = parentOf.get(id);
    const visited = new Set<string>();
    while (cur) {
      if (visited.has(cur)) return null; // cycle guard
      visited.add(cur);
      if (byId.has(cur)) return cur;
      cur = parentOf.get(cur);
    }
    return null;
  }

  const roots: SessionTreeNode[] = [];
  for (const node of byId.values()) {
    const ancestor = resolveAncestor(node.session.id);
    if (ancestor) {
      byId.get(ancestor)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  // Sort each level by modified desc
  const sort = (nodes: SessionTreeNode[]) => {
    nodes.sort((a, b) => b.session.modified.localeCompare(a.session.modified));
    nodes.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
}

/** One rendered row of the session list. Projects, their flattened session
 *  trees and the "show more" toggle share the one pane scroll. */
type SidebarRow =
  | { kind: "project"; key: string; project: string; name: string }
  | { kind: "empty"; key: string }
  | { kind: "session"; key: string; session: SessionInfo; depth: number; hasChildren: boolean; collapsed: boolean }
  | { kind: "more"; key: string; project: string };

type PaletteOption =
  | { id: string; kind: "bot"; bot: BotView; chatCount: number }
  | { id: string; kind: "project"; project: string; name: string; count: number }
  | { id: string; kind: "session"; session: SessionInfo }
  | { id: string; kind: "content"; match: SessionContentMatch; session: SessionInfo };

/** Desktop density; mobile rows grow to 44px so the 44px row buttons fit. */
const SESSION_ROW_HEIGHT = 32;
const PROJECT_ROW_HEIGHT = 36;

export function SessionSidebar({ selectedSessionId, optimisticSession, onSelectSession, onNewSession, initialSessionId, skipInitialProjectSelection, onInitialRestoreDone, refreshKey, onSessionDeleted, selectedCwd: selectedCwdProp, onCwdChange, onOpenFile, explorerRefreshKey, onExplorerRefresh, onExplorerPopupOpenChange, onAtMention, onAtMentions, onBackgroundTaskDone, sidebarDialog = false, sidebarVisible = true, onCloseSidebar }: Props) {
  const { t, locale } = useI18n();
  // `.sidebar-row-action` is 44px on touch (globals.css), so the desktop row
  // height would clip it there. One derived value feeds the row CSS and the
  // loading skeletons.
  const isMobile = useIsMobile();
  const rowHeight = isMobile ? 44 : SESSION_ROW_HEIGHT;
  const projectRowHeight = isMobile ? 44 : PROJECT_ROW_HEIGHT;
  const [allSessions, setAllSessions] = useState<SessionInfo[]>([]);
  // Chats eines Bots sind gewoehnliche Sitzungen mit dem Bot-Home als `cwd`.
  // Sie stehen im Bots-Abschnitt; in der Projektliste waeren sie ein zweites
  // Mal da. `allSessionsForDisplay` ist die ungefilterte Sicht fuer den
  // Bots-Abschnitt, `sessionsForDisplay` die Projektliste.
  const allSessionsForDisplay = useMemo(
    () => (optimisticSession && !allSessions.some((session) => session.id === optimisticSession.id)
      ? [optimisticSession, ...allSessions]
      : allSessions),
    [optimisticSession, allSessions],
  );
  const { bots } = useBots();
  const botHomes = useMemo(() => new Set(bots.map((bot) => bot.homePath)), [bots]);
  /** Bot-Homes in der Normalform, in der Projektpfade verglichen werden. */
  const botHomeKeys = useMemo(
    () => new Set([...botHomes].map((home) => normalizeProjectKey(home))),
    [botHomes],
  );
  // Memoized so the derived lists below keep a stable identity across the many
  // renders a running-session poll causes.
  const sessionsForDisplay = useMemo(
    () => allSessionsForDisplay.filter((session) => !botHomes.has(session.cwd)),
    [allSessionsForDisplay, botHomes],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Der erste Render kennt das aktive Projekt bereits aus dem Prop (z. B. in
  // Kalender/Geplant/Skills/Stats ohne offene Sitzung), statt erst nach dem
  // Sync-Effekt oder der Auto-Auswahl zu springen.
  const [selectedCwd, setSelectedCwd] = useState<string | null>(selectedCwdProp || null);
  const [homeDir, setHomeDir] = useState<string>("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteActiveIndex, setPaletteActiveIndex] = useState(0);
  const [isMac, setIsMac] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [wsMenuPosition, setWsMenuPosition] = useState({ left: 8, top: 56, width: 0 });
  /**
   * Die Inhaltssuche laeuft nur, solange die Palette offen ist. Die lokalen
   * Gruppen filtern synchron; die Route sucht die Transkripte.
   */
  const contentSearch = useSessionContentSearch(paletteOpen ? paletteQuery : "");
  const paletteTrimmed = paletteQuery.trim();
  const contentQueryActive = paletteOpen
    && paletteTrimmed.length >= CONTENT_SEARCH_MIN_LENGTH
    && paletteTrimmed.length <= CONTENT_SEARCH_MAX_LENGTH;
  /**
   * Nur Treffer, zu denen es eine geladene Zeile gibt: ein Klick springt auf
   * die Session, und eine, die die Liste nicht kennt, haette kein Ziel.
   */
  const contentMatches = useMemo(() => {
    const byId = new Map(sessionsForDisplay.map((session) => [session.id, session]));
    return contentSearch.matches.flatMap((match) => {
      const session = byId.get(match.sessionId);
      return session ? [{ match, session }] : [];
    });
  }, [contentSearch.matches, sessionsForDisplay]);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(() => new Set());
  // Fork collapse lives here instead of inside a per-node component: the rows
  // are flattened, so the list itself has to decide which children of a node
  // are emitted.
  const [collapsedForks, setCollapsedForks] = useState<Set<string>>(() => new Set());
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(() => new Set());
  const [projectMenuOpen, setProjectMenuOpen] = useState<string | null>(null);
  /* Das Projektmenue haengt am `body` (siehe unten), also braucht es seine
     Lage in Fensterkoordinaten statt einer Position im Zeilenfluss. */
  const [projectMenuPosition, setProjectMenuPosition] = useState({ top: 0, left: 0 });
  /* Mobil wird das Menue (max. 360 px hoch) an der Unterkante geklemmt, damit
     es auch bei einer Projektzeile am Drawer-Ende nicht aus dem Viewport
     laeuft; `maxHeight` im Menue-Stil macht den Rest scrollbar. */
  const placeProjectMenu = (rect: DOMRect) => {
    const width = Math.min(260, window.innerWidth - 24);
    const below = Math.round(rect.bottom) + 4;
    const maxHeight = Math.min(360, window.innerHeight - 16);
    setProjectMenuPosition({
      top: isMobile ? Math.min(below, Math.max(8, window.innerHeight - maxHeight - 8)) : below,
      left: Math.round(Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width))),
    });
  };
  const [removedProjects, setRemovedProjects] = useState<Set<string>>(() => new Set());
  const [wtFilter, setWtFilter] = useState("");
  const [customPathOpen, setCustomPathOpen] = useState(false);
  const [customPathError, setCustomPathError] = useState<string | null>(null);
  const [customPathValidating, setCustomPathValidating] = useState(false);
  // Worktree switcher state
  const [worktreeState, setWorktreeState] = useState<WorktreeState | null>(null);
  const [wtDropdownOpen, setWtDropdownOpen] = useState(false);
  const [wtNewOpen, setWtNewOpen] = useState(false);
  const [wtNewBranch, setWtNewBranch] = useState("");
  const [wtError, setWtError] = useState<string | null>(null);
  const [wtBusy, setWtBusy] = useState(false);
  const [wtConfirmRemove, setWtConfirmRemove] = useState<string | null>(null);
  const wtDropdownRef = useRef<HTMLDivElement>(null);
  const wtNewInputRef = useRef<HTMLInputElement>(null);
  const sidebarRootRef = useRef<HTMLElement>(null);
  const wsMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const wsMenuRef = useRef<HTMLDivElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);
  const [explorerKey, setExplorerKey] = useState(0);
  const [splitPct, setSplitPct] = useState(64);
  const [mobileTab, setMobileTab] = useState<"chats" | "files">("chats");
  const panesRef = useRef<HTMLDivElement>(null);
  const [changesSummary, setChangesSummary] = useState<ChangesSummary>(() => ({
    status: selectedCwdProp || selectedCwd ? "loading" : "error",
    count: 0,
    modified: 0,
    added: 0,
  }));
  const [sessionRefreshDone, setSessionRefreshDone] = useState(false);
  const [runningSessionIds, setRunningSessionIds] = useState<Set<string>>(() => new Set());
  const [unreadSessionIds, setUnreadSessionIds] = useState<Set<string>>(() => loadUnreadSessionIds());
  const previousRunningSessionIdsRef = useRef<Set<string>>(new Set());
  // Once polling has delivered a snapshot it is the source of truth for
  // running state; late /api/sessions responses must not overwrite it.
  const runningPollAuthoritativeRef = useRef(false);
  const sessionRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileExplorerRef = useRef<FileExplorerHandle>(null);
  useEffect(() => {
    setCollapsedProjects(loadCollapsedProjects());
    setRemovedProjects(loadRemovedProjects());
  }, []);


  const loadSessions = useCallback(async (showLoading = false, force = false) => {
    try {
      if (showLoading) setLoading(true);
      const res = await fetch(force ? "/api/sessions?force=1" : "/api/sessions", {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { sessions: SessionInfo[]; runningSessionIds?: string[] };
      setAllSessions(data.sessions);
      // Treat the fetched running set as an initial fallback only. Once the
      // lightweight poll is live, a slow session-list fetch cannot overwrite it.
      if (!runningPollAuthoritativeRef.current) {
        setRunningSessionIds(new Set(data.runningSessionIds ?? []));
      }
      // Drop unread markers for sessions that no longer exist (e.g. deleted).
      const existingIds = new Set(data.sessions.map((s) => s.id));
      setUnreadSessionIds((prev) => {
        if (prev.size === 0) return prev;
        const next = new Set([...prev].filter((id) => existingIds.has(id)));
        return next.size === prev.size ? prev : next;
      });
      setError(null);
      if (!showLoading) {
        setSessionRefreshDone(true);
        if (sessionRefreshTimerRef.current) clearTimeout(sessionRefreshTimerRef.current);
        sessionRefreshTimerRef.current = setTimeout(() => setSessionRefreshDone(false), 2000);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  // Bumped whenever a session is archived/restored so the Archived section
  // refetches; the main list simply reloads (archived rows are now hidden).
  const [archiveRefreshKey, setArchiveRefreshKey] = useState(0);
  const handleSessionArchived = useCallback(() => {
    setArchiveRefreshKey((k) => k + 1);
    loadSessions();
  }, [loadSessions]);

  const initialLoadDone = useRef(false);
  useEffect(() => {
    const isFirst = !initialLoadDone.current;
    initialLoadDone.current = true;
    loadSessions(isFirst, !isFirst);
  }, [loadSessions, refreshKey]);

  // Persist unread markers so they survive a browser refresh before the user
  // has actually opened the completed session.
  useEffect(() => {
    saveUnreadSessionIds(unreadSessionIds);
  }, [unreadSessionIds]);

  // Ein Projektwechsel setzt die Explorer-Badge zurueck in den Ladezustand,
  // statt bis zur ersten neuen Git-Antwort die Zahl des alten Projekts zu zeigen.
  useEffect(() => {
    setChangesSummary({ status: "loading", count: 0, modified: 0, added: 0 });
  }, [selectedCwdProp, selectedCwd]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const clearTimer = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };

    const schedule = () => {
      clearTimer();
      if (stopped || document.visibilityState !== "visible") return;
      timer = setTimeout(() => void poll(), RUNNING_SESSIONS_POLL_MS);
    };

    const poll = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      const current = new AbortController();
      controller?.abort();
      controller = current;
      try {
        const res = await fetch("/api/agent/running", {
          cache: "no-store",
          signal: current.signal,
        });
        if (!res.ok) return;
        const data = await res.json() as { runningSessionIds?: string[] };
        if (stopped || controller !== current) return;
        runningPollAuthoritativeRef.current = true;
        setRunningSessionIds(new Set(data.runningSessionIds ?? []));
      } catch {
        // Keep the last known state; the next visible-tab poll retries.
      } finally {
        if (controller === current) controller = null;
        schedule();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void poll();
        return;
      }
      clearTimer();
      controller?.abort();
      controller = null;
    };

    void poll();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      clearTimer();
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const previous = previousRunningSessionIdsRef.current;
    const completedInBackground = [...previous].filter((id) => !runningSessionIds.has(id) && id !== selectedSessionId);
    const newlyRunning = [...runningSessionIds].filter((id) => !previous.has(id));

    if (completedInBackground.length > 0 || newlyRunning.length > 0) {
      setUnreadSessionIds((prev) => {
        const next = new Set(prev);
        runningSessionIds.forEach((id) => next.delete(id));
        completedInBackground.forEach((id) => next.add(id));
        return next;
      });
    }
    const hasUnlistedRunningSession = newlyRunning.some(
      (id) => !allSessions.some((session) => session.id === id),
    );
    if (completedInBackground.length > 0 || hasUnlistedRunningSession) {
      loadSessions(false, true);
    }
    if (completedInBackground.length > 0) {
      onBackgroundTaskDone?.();
    }

    previousRunningSessionIdsRef.current = runningSessionIds;
  }, [runningSessionIds, selectedSessionId, allSessions, loadSessions, onBackgroundTaskDone]);

  useEffect(() => {
    if (!selectedSessionId) return;
    setUnreadSessionIds((prev) => {
      if (!prev.has(selectedSessionId)) return prev;
      const next = new Set(prev);
      next.delete(selectedSessionId);
      return next;
    });
  }, [selectedSessionId]);

  useEffect(() => {
    if (explorerRefreshKey !== undefined) setExplorerKey((k) => k + 1);
  }, [explorerRefreshKey]);

  useEffect(() => {
    fetch("/api/home").then((r) => r.json()).then((d: { home?: string }) => {
      if (d.home) setHomeDir(d.home);
    }).catch(() => {});
  }, []);

  const restoredRef = useRef(false);

  /** Resolve the project root for a cwd from the freshest data available */
  const projectRootFor = useCallback((cwd: string | null): string | null => {
    if (!cwd) return null;
    if (worktreeState && worktreeState.forCwd === cwd) return worktreeState.projectRoot;
    // Any path in the loaded worktree list belongs to that project — covers
    // worktrees without sessions, so switching to them keeps the row mounted.
    if (worktreeState?.worktrees.some((w) => w.path === cwd)) return worktreeState.projectRoot;
    const match = sessionsForDisplay.find((s) => s.cwd === cwd);
    return match?.projectRoot ?? cwd;
  }, [worktreeState, sessionsForDisplay]);

  // Notify parent only when the effective cwd actually changes (not when
  // projectRootFor identity changes due to session/worktree refreshes).
  const lastNotifiedCwdRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastNotifiedCwdRef.current === selectedCwd) return;
    lastNotifiedCwdRef.current = selectedCwd;
    onCwdChange?.(selectedCwd, projectRootFor(selectedCwd));
  }, [selectedCwd, onCwdChange, projectRootFor]);

  // Merkt sich, ob selectedCwd nur eine reine Anzeige-Fallback-Auswahl ist
  // (Dashboard-Views ohne Session). Ein spaeterer expliziter Klick auf genau
  // dieses Projekt muss den Parent trotzdem benachrichtigen.
  const displayFallbackCwdRef = useRef<string | null>(null);
  const handleSelectProjectClick = useCallback((project: string) => {
    const clickedFallback = displayFallbackCwdRef.current === project && project === selectedCwd;
    displayFallbackCwdRef.current = null;
    if (clickedFallback) {
      lastNotifiedCwdRef.current = project;
      onCwdChange?.(project, projectRootFor(project));
      return;
    }
    setSelectedCwd(project);
  }, [selectedCwd, onCwdChange, projectRootFor]);

  // Sync the worktree switcher to the selected session's cwd. Sessions of all
  // worktrees in a project share one list, so clicking a session from another
  // worktree should move the effective cwd there. Only fires when the prop
  // value changes, so a manual switcher change is not snapped back.
  const lastSyncedCwdPropRef = useRef<string | null>(null);
  useEffect(() => {
    if (selectedCwdProp && selectedCwdProp !== lastSyncedCwdPropRef.current) {
      lastSyncedCwdPropRef.current = selectedCwdProp;
      setSelectedCwd(selectedCwdProp);
    }
  }, [selectedCwdProp]);

  // Load worktrees for the current effective cwd
  const [wtRefreshKey, setWtRefreshKey] = useState(0);
  useLayoutEffect(() => {
    if (!selectedCwd) {
      setWorktreeState(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/worktrees?cwd=${encodeURIComponent(selectedCwd)}`)
      .then((r) => r.json())
      .then((d: { projectRoot?: string; isGit?: boolean; isTopLevel?: boolean; worktrees?: WorktreeEntry[]; error?: string }) => {
        if (cancelled) return;
        if (d.error || !d.projectRoot) {
          setWorktreeState(null);
          return;
        }
        setWorktreeState({
          forCwd: selectedCwd,
          projectRoot: d.projectRoot,
          isGit: d.isGit ?? false,
          isTopLevel: d.isTopLevel ?? false,
          worktrees: d.worktrees ?? [],
        });
      })
      .catch(() => {
        if (!cancelled) {
          setWorktreeState(null);
        }
      });
    return () => { cancelled = true; };
  }, [selectedCwd, wtRefreshKey, refreshKey]);

  // Auto-select cwd and restore session from URL on first load
  useEffect(() => {
    if (allSessions.length === 0) return;

    if (skipInitialProjectSelection) {
      // Direktaufrufe wie `/?view=calendar` duerfen die View nicht ueber
      // `onCwdChange` in den Chat schalten. Kopf und Projektzeile brauchen
      // trotzdem ein aktives Projekt: das rezenteste ohne entfernte Projekte
      // rein lokal fuer die Anzeige uebernehmen und als bereits gemeldet
      // merken, damit der onCwdChange-Effekt nicht feuert.
      if (selectedCwd !== null || selectedCwdProp) return;
      const projects = getRecentProjects(allSessions)
        .filter((project) => !removedProjects.has(normalizeProjectKey(project)));
      if (projects.length === 0) return;
      const fallbackProject = projects[0];
      displayFallbackCwdRef.current = fallbackProject;
      lastNotifiedCwdRef.current = fallbackProject;
      setSelectedCwd(fallbackProject);
      return;
    }

    if (selectedCwd === null) {
      // If restoring a session, set cwd to match that session
      if (initialSessionId && !restoredRef.current) {
        restoredRef.current = true;
        const target = allSessions.find((s) => s.id === initialSessionId);
        if (target) {
          setSelectedCwd(target.cwd);
          onSelectSession(target, true);
          return;
        }
        // Session not found — notify parent so it can show the placeholder
        onInitialRestoreDone?.();
      }
      const projects = getRecentProjects(allSessions)
        .filter((project) => !removedProjects.has(normalizeProjectKey(project)));
      if (projects.length > 0) setSelectedCwd(projects[0]);
    }
  }, [allSessions, selectedCwd, selectedCwdProp, initialSessionId, skipInitialProjectSelection, onSelectSession, onInitialRestoreDone, removedProjects]);

  const commitCustomPath = useCallback(async (candidate: string) => {
    const path = candidate.trim();
    if (!path || customPathValidating) return;

    setCustomPathValidating(true);
    setCustomPathError(null);
    try {
      const res = await fetch("/api/cwd/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cwd: path }),
      });
      const data = await res.json().catch(() => ({})) as { cwd?: string; error?: string };
      if (!res.ok || data.error) {
        setCustomPathError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      const selectedPath = data.cwd ?? path;
      setRemovedProjects((current) => {
        const key = normalizeProjectKey(selectedPath);
        if (!current.has(key)) return current;
        const next = new Set(current);
        next.delete(key);
        saveRemovedProjects(next);
        return next;
      });
      setSelectedCwd(selectedPath);
      setCustomPathOpen(false);
    } catch (error) {
      setCustomPathError(error instanceof Error ? error.message : String(error));
    } finally {
      setCustomPathValidating(false);
    }
  }, [customPathValidating]);

  const handleCustomPathClick = useCallback(() => {
    setCustomPathOpen(true);
    setCustomPathError(null);
  }, []);

  const handleCreateWorktree = useCallback(async () => {
    const branch = wtNewBranch.trim();
    if (!branch || wtBusy || !worktreeState) return;
    setWtBusy(true);
    setWtError(null);
    try {
      const res = await fetch("/api/worktrees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cwd: worktreeState.projectRoot, branch }),
      });
      const data = await res.json().catch(() => ({})) as { path?: string; error?: string };
      if (!res.ok || data.error || !data.path) {
        setWtError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      setWtNewOpen(false);
      setWtNewBranch("");
      setWtDropdownOpen(false);
      // Optimistically register the new worktree so projectRootFor() resolves
      // it to the main repo before the refetch lands (keeps AppShell from
      // treating the new cwd as a different project).
      setWorktreeState((prev) => prev ? {
        ...prev,
        forCwd: data.path!,
        worktrees: [...prev.worktrees, { path: data.path!, branch, isMain: false }],
      } : prev);
      setSelectedCwd(data.path);
      setWtRefreshKey((k) => k + 1);
    } catch (e) {
      setWtError(e instanceof Error ? e.message : String(e));
    } finally {
      setWtBusy(false);
    }
  }, [wtNewBranch, wtBusy, worktreeState, setWtError, setWtNewOpen, setWtNewBranch, setWtDropdownOpen]);

  const handleRemoveWorktree = useCallback(async (path: string, force: boolean) => {
    if (!worktreeState || wtBusy) return;
    setWtBusy(true);
    setWtError(null);
    try {
      const res = await fetch("/api/worktrees", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cwd: worktreeState.projectRoot, path, force }),
      });
      const data = await res.json().catch(() => ({})) as { error?: string; dirty?: boolean };
      if (!res.ok) {
        if (data.dirty && !force) {
          // Dirty worktree — ask the user to confirm a force removal
          setWtConfirmRemove(path);
          return;
        }
        setWtError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      setWtConfirmRemove(null);
      if (selectedCwd === path) setSelectedCwd(worktreeState.projectRoot);
      setWtRefreshKey((k) => k + 1);
    } catch (e) {
      setWtError(e instanceof Error ? e.message : String(e));
    } finally {
      setWtBusy(false);
    }
  }, [worktreeState, wtBusy, selectedCwd, setWtError, setWtConfirmRemove]);

  // Close the project actions menu on outside click.
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Element | null;
      // Das Panel haengt in einem Portal am `body`; `contains` auf der Zeile
      // sieht es nicht mehr. Das Merkmal `data-project-menu` schon.
      if (
        wtDropdownRef.current?.contains(target as Node)
        || target?.closest?.("[data-project-menu]")
        || target?.closest?.("[data-ws-menu]")
      ) return;
      setProjectMenuOpen(null);
      setWtDropdownOpen(false);
      setWtNewOpen(false);
      setWtNewBranch("");
      setWtError(null);
      setWtConfirmRemove(null);
      setWtFilter("");
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Clicking a session moves the effective cwd to that session's worktree.
  // Done on the click path (not via the selectedCwd prop sync) so it also
  // works when the prop value won't change — e.g. re-clicking the already
  // open session after manually switching worktrees.
  const handleSelectSessionFromList = useCallback((s: SessionInfo) => {
    if (s.cwd) setSelectedCwd(s.cwd);
    onSelectSession(s);
  }, [onSelectSession]);

  const handleNewSession = useCallback((project = selectedCwd) => {
    if (!project) return;
    // Generate a temporary UUID client-side — no backend call needed.
    // Pi will be spawned lazily when the user sends the first message.
    const tempId = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    setSelectedCwd(project);
    onNewSession?.(tempId, project);
  }, [selectedCwd, onNewSession]);

  const toggleProjectCollapsed = useCallback((project: string) => {
    setCollapsedProjects((current) => {
      const next = new Set(current);
      if (next.has(project)) next.delete(project);
      else next.add(project);
      saveCollapsedProjects(next);
      return next;
    });
  }, []);

  const toggleForkCollapsed = useCallback((sessionId: string) => {
    setCollapsedForks((current) => {
      const next = new Set(current);
      if (next.has(sessionId)) next.delete(sessionId);
      else next.add(sessionId);
      return next;
    });
  }, []);

  const toggleProjectExpanded = useCallback((project: string) => {
    setExpandedProjects((current) => {
      const next = new Set(current);
      if (next.has(project)) next.delete(project);
      else next.add(project);
      return next;
    });
  }, []);

  const selectedProject = projectRootFor(selectedCwd);
  const projectPaths = useMemo(() => {
    // Ein Bot-Home ist kein Projekt: die Chats stehen im Bots-Abschnitt, und
    // eine Projektzeile bliebe dort leer. Das gilt fuer den gewaehlten Pfad
    // (nach "New session" im Bot) genauso wie fuer einen `projectRoot`, den
    // eine fremde Sitzung mitbringt.
    const isBotHome = (project: string) => botHomeKeys.has(normalizeProjectKey(project));
    const paths = getRecentProjects(sessionsForDisplay)
      .filter((project) => !isBotHome(project) && !removedProjects.has(normalizeProjectKey(project)));
    if (
      selectedProject
      && !isBotHome(selectedProject)
      && !removedProjects.has(normalizeProjectKey(selectedProject))
      && !paths.includes(selectedProject)
    ) {
      paths.unshift(selectedProject);
    }
    return paths;
  }, [sessionsForDisplay, removedProjects, selectedProject, botHomeKeys]);
  const handleRemoveProject = (project: string) => {
    const key = normalizeProjectKey(project);
    setRemovedProjects((current) => {
      if (current.has(key)) return current;
      const next = new Set(current);
      next.add(key);
      saveRemovedProjects(next);
      return next;
    });
    setProjectMenuOpen(null);
    setWtDropdownOpen(false);
    setWtNewOpen(false);
    setWtNewBranch("");
    setWtError(null);
    setWtConfirmRemove(null);
    setWtFilter("");
    if (selectedProject && normalizeProjectKey(selectedProject) === key) {
      setSelectedCwd(null);
    }
  };

  const sessionsByProject = useMemo(() => {
    const byProject = new Map<string, SessionInfo[]>();
    for (const session of sessionsForDisplay) {
      const project = session.projectRoot ?? session.cwd;
      if (!project) continue;
      const projectSessions = byProject.get(project);
      if (projectSessions) projectSessions.push(session);
      else byProject.set(project, [session]);
    }
    return byProject;
  }, [sessionsForDisplay]);

  // Per-project activity counts (running / unread) for the project rows, keyed
  // the same way as getRecentProjects (projectRoot ?? cwd). Small data set —
  // cheap to recompute.
  const projectActivity = useMemo(() => {
    const counts = new Map<string, { running: number; unread: number }>();
    for (const session of sessionsForDisplay) {
      const key = session.projectRoot ?? session.cwd;
      if (!key) continue;
      let entry = counts.get(key);
      if (!entry) { entry = { running: 0, unread: 0 }; counts.set(key, entry); }
      if (runningSessionIds.has(session.id)) entry.running++;
      if (unreadSessionIds.has(session.id)) entry.unread++;
    }
    return counts;
  }, [sessionsForDisplay, runningSessionIds, unreadSessionIds]);

  const projectGroups = useMemo(() => projectPaths.map((project) => ({
    project,
    name: projectBaseName(project),
    sessions: sessionsByProject.get(project) ?? [],
  })), [projectPaths, sessionsByProject]);

  /** Flatten projects, their session trees and their "show more" toggle into
   *  one ordered row array for the pane scroll: project header, optional
   *  "no sessions" note, the sessions, the toggle. */
  const sidebarRows = useMemo(() => {
    const rows: SidebarRow[] = [];
    const appendTree = (nodes: SessionTreeNode[], depth: number) => {
      for (const node of nodes) {
        const collapsed = collapsedForks.has(node.session.id);
        rows.push({
          kind: "session",
          key: `session:${node.session.id}`,
          session: node.session,
          depth,
          hasChildren: node.children.length > 0,
          collapsed,
        });
        if (node.children.length > 0 && !collapsed) appendTree(node.children, depth + 1);
      }
    };

    for (const { project, name, sessions } of projectGroups) {
      rows.push({ kind: "project", key: `project:${project}`, project, name });
      if (collapsedProjects.has(project)) continue;
      if (sessions.length === 0 && project === selectedProject) {
        rows.push({ kind: "empty", key: `empty:${project}` });
      }
      appendTree(
        buildSessionTree(expandedProjects.has(project) ? sessions : sessions.slice(0, PROJECT_SESSION_LIMIT)),
        0,
      );
      if (sessions.length > PROJECT_SESSION_LIMIT) {
        rows.push({ kind: "more", key: `more:${project}`, project });
      }
    }
    return rows;
  }, [projectGroups, collapsedProjects, expandedProjects, collapsedForks, selectedProject]);

  // A session selected from outside the list (URL restore, archived section,
  // palette) scrolls its row into view when the pane has rendered it.
  useEffect(() => {
    if (!selectedSessionId) return;
    const rows = sidebarRootRef.current?.querySelectorAll<HTMLElement>("[data-session-id]");
    if (!rows) return;
    for (const row of Array.from(rows)) {
      if (row.dataset.sessionId !== selectedSessionId) continue;
      if (typeof row.scrollIntoView === "function") row.scrollIntoView({ block: "nearest" });
      break;
    }
  }, [selectedSessionId, sidebarRows, loading]);

  const showWorktreeSwitcher = Boolean(
    worktreeState?.isGit
    && worktreeState.isTopLevel
    && selectedCwd
    && selectedProject === worktreeState.projectRoot
  );
  const currentWt = worktreeState?.worktrees.find((worktree) => worktree.path === selectedCwd)
    ?? worktreeState?.worktrees.find((worktree) => worktree.isMain);
  const showWtFilter = (worktreeState?.worktrees.length ?? 0) >= 8;
  const visibleWorktrees = showWtFilter && wtFilter.trim()
    ? (worktreeState?.worktrees ?? []).filter((worktree) =>
        (worktree.branch ?? displayCwd(worktree.path, homeDir)).toLowerCase().includes(wtFilter.trim().toLowerCase()))
    : (worktreeState?.worktrees ?? []);

  // --- Workspace-Kopf und Suchpalette ---------------------------------------
  const focusPaletteInput = useCallback(() => {
    const input = paletteInputRef.current;
    if (!input) return;
    try {
      input.focus({ preventScroll: true });
    } catch {
      input.focus();
    }
    if (typeof input.select === "function") input.select();
  }, []);

  const closePalette = useCallback((restoreFocus = true) => {
    setPaletteOpen(false);
    setPaletteQuery("");
    setPaletteActiveIndex(0);
    if (restoreFocus) searchButtonRef.current?.focus();
  }, []);

  const openPalette = useCallback(() => {
    if (sidebarVisible === false) return;
    setPaletteQuery("");
    setPaletteActiveIndex(0);
    setPaletteOpen(true);
  }, [sidebarVisible]);

  const normalizedPaletteQuery = paletteTrimmed.toLowerCase();
  const paletteBotOptions = useMemo(() => {
    if (!normalizedPaletteQuery) return [];
    return bots.flatMap((bot) => {
      const purpose = bot.purpose ?? "";
      if (!bot.name.toLowerCase().includes(normalizedPaletteQuery) && !purpose.toLowerCase().includes(normalizedPaletteQuery)) {
        return [];
      }
      const homeKey = normalizeProjectKey(bot.homePath);
      const chatCount = allSessionsForDisplay.filter((session) => normalizeProjectKey(session.cwd) === homeKey).length;
      return [{ id: `bot:${bot.id}`, kind: "bot" as const, bot, chatCount }];
    }).slice(0, 8);
  }, [bots, normalizedPaletteQuery, allSessionsForDisplay]);

  const paletteProjectOptions = useMemo(() => {
    if (!normalizedPaletteQuery) return [];
    return projectPaths.flatMap((project) => {
      const name = projectBaseName(project);
      if (!name.toLowerCase().includes(normalizedPaletteQuery) && !project.toLowerCase().includes(normalizedPaletteQuery)) {
        return [];
      }
      return [{
        id: `project:${project}`,
        kind: "project" as const,
        project,
        name,
        count: sessionsByProject.get(project)?.length ?? 0,
      }];
    }).slice(0, 8);
  }, [projectPaths, sessionsByProject, normalizedPaletteQuery]);

  const paletteSessionOptions = useMemo(() => {
    if (!normalizedPaletteQuery) return [];
    return sessionsForDisplay.flatMap((session) => {
      const title = paletteSessionTitle(session);
      if (!title.toLowerCase().includes(normalizedPaletteQuery) && !session.id.toLowerCase().includes(normalizedPaletteQuery)) {
        return [];
      }
      return [{ id: `session:${session.id}`, kind: "session" as const, session }];
    }).slice(0, 8);
  }, [sessionsForDisplay, normalizedPaletteQuery]);

  const paletteContentOptions = useMemo<PaletteOption[]>(() => {
    if (!contentQueryActive) return [];
    return contentMatches.slice(0, 100).map(({ match, session }) => ({
      id: `content:${match.sessionId}`,
      kind: "content",
      match,
      session,
    }));
  }, [contentQueryActive, contentMatches]);

  const paletteOptions = useMemo<PaletteOption[]>(
    () => [...paletteBotOptions, ...paletteProjectOptions, ...paletteSessionOptions, ...paletteContentOptions],
    [paletteBotOptions, paletteProjectOptions, paletteSessionOptions, paletteContentOptions],
  );
  const paletteActiveOptionIndex = paletteOptions.length === 0
    ? -1
    : Math.min(Math.max(paletteActiveIndex, 0), paletteOptions.length - 1);
  const showContentGroup = contentQueryActive && (
    paletteContentOptions.length > 0
    || contentSearch.searching
    || contentSearch.error !== null
    || contentSearch.truncated
  );
  const paletteIsSearching = contentQueryActive && contentSearch.searching;
  const paletteNoResults = paletteTrimmed.length > 0
    && paletteOptions.length === 0
    && !paletteIsSearching
    && contentSearch.error === null
    && !(contentQueryActive && contentSearch.truncated);

  const activatePaletteOption = useCallback((option: PaletteOption) => {
    closePalette(false);
    if (option.kind === "bot") {
      const homeKey = normalizeProjectKey(option.bot.homePath);
      const chats = allSessionsForDisplay
        .filter((session) => normalizeProjectKey(session.cwd) === homeKey)
        .sort((a, b) => b.modified.localeCompare(a.modified));
      if (chats[0]) handleSelectSessionFromList(chats[0]);
      else handleNewSession(option.bot.homePath);
      return;
    }
    if (option.kind === "project") {
      setSelectedCwd(option.project);
      return;
    }
    handleSelectSessionFromList(option.session);
  }, [closePalette, allSessionsForDisplay, handleSelectSessionFromList, handleNewSession]);

  const handlePaletteInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePalette(true);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (paletteOptions.length === 0) return;
      const current = paletteActiveOptionIndex < 0 ? 0 : paletteActiveOptionIndex;
      const next = event.key === "ArrowDown"
        ? (current + 1) % paletteOptions.length
        : (current - 1 + paletteOptions.length) % paletteOptions.length;
      setPaletteActiveIndex(next);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const option = paletteOptions[paletteActiveOptionIndex];
      if (option) activatePaletteOption(option);
    }
  };

  // Fokus ins Eingabefeld, sobald die Palette oeffnet; Cmd/Ctrl+K bei
  // bereits offener Palette fokussiert und selektiert direkt im Handler.
  useEffect(() => {
    if (paletteOpen) focusPaletteInput();
  }, [paletteOpen, focusPaletteInput]);

  useEffect(() => {
    if (!paletteOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      closePalette(true);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [paletteOpen, closePalette]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key?.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (sidebarVisible === false) return;
      if (wsMenuOpen && !paletteOpen) return;
      const target = event.target as HTMLElement | null;
      const editable = Boolean(target && (
        target.tagName === "INPUT"
        || target.tagName === "TEXTAREA"
        || target.tagName === "SELECT"
        || target.isContentEditable
      ));
      if (editable && !paletteOpen) return;
      if (!paletteOpen) {
        const openLayer = document.querySelector(
          '[role="dialog"][data-state="open"], [role="menu"][data-state="open"]',
        );
        if (openLayer) return;
      }
      event.preventDefault();
      if (paletteOpen) {
        focusPaletteInput();
        return;
      }
      openPalette();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [paletteOpen, sidebarVisible, wsMenuOpen, focusPaletteInput, openPalette]);

  useEffect(() => {
    if (!paletteOpen) return;
    const handleOutside = (event: Event) => {
      const target = event.target as Node | null;
      if (paletteRef.current?.contains(target)) return;
      if (searchButtonRef.current?.contains(target)) return;
      closePalette(true);
    };
    document.addEventListener("pointerdown", handleOutside, true);
    document.addEventListener("mousedown", handleOutside, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutside, true);
      document.removeEventListener("mousedown", handleOutside, true);
    };
  }, [paletteOpen, closePalette]);

  useEffect(() => {
    if (!sidebarVisible && paletteOpen) {
      setPaletteOpen(false);
      setPaletteQuery("");
      setPaletteActiveIndex(0);
    }
  }, [sidebarVisible, paletteOpen]);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || ""));
  }, []);

  // --- Workspace-Menue -------------------------------------------------------
  const closeWsMenu = useCallback((restoreFocus: boolean) => {
    setWsMenuOpen(false);
    if (restoreFocus) wsMenuTriggerRef.current?.focus();
  }, []);

  const openWsMenu = () => {
    const root = sidebarRootRef.current;
    const rect = root?.getBoundingClientRect();
    const headRect = root?.querySelector<HTMLElement>(".sidebar-ws-head")?.getBoundingClientRect();
    // Der Kopf ist Desktop 56 px hoch, in der schmalen Sidebar zweizeilig
    // (71/82 px). Layoutlose Testumgebungen melden kleine Fake-Rechtecke;
    // erst ab der realen Mindesthoehe gilt der gemessene Wert.
    const headHeight = headRect && headRect.height >= 56 ? headRect.height : 56;
    setWsMenuPosition({
      left: rect ? Math.round(rect.left) + 8 : 8,
      top: rect ? Math.round(rect.top + headHeight) : 56,
      width: rect ? Math.max(0, Math.round(rect.width) - 16) : 0,
    });
    setWsMenuOpen(true);
  };

  const handleWsMenuSwitchProject = () => {
    const target = selectedProject ?? projectPaths[0] ?? null;
    if (target && target !== selectedCwd) setSelectedCwd(target);
    closeWsMenu(false);
    const rows = sidebarRootRef.current?.querySelectorAll<HTMLElement>("[data-project-row]");
    const row = target
      ? Array.from(rows ?? []).find((element) => element.getAttribute("data-project-row") === target)
      : null;
    if (row) {
      if (typeof row.scrollIntoView === "function") row.scrollIntoView({ block: "nearest" });
      row.focus();
    } else {
      searchButtonRef.current?.focus();
    }
  };

  const handleWsMenuCreateWorktree = () => {
    if (!selectedProject || !showWorktreeSwitcher) return;
    const rows = sidebarRootRef.current?.querySelectorAll<HTMLElement>("[data-project]");
    const matchingRow = Array.from(rows ?? []).find((element) => element.dataset.project === selectedProject);
    const actionsButton = matchingRow?.querySelector<HTMLElement>("[data-project-action]") ?? null;
    const rect = actionsButton?.getBoundingClientRect();
    if (rect) placeProjectMenu(rect);
    setProjectMenuOpen(selectedProject);
    setWtDropdownOpen(true);
    setWtNewOpen(true);
    setWtError(null);
    setWtFilter("");
    closeWsMenu(false);
    setTimeout(() => wtNewInputRef.current?.focus(), 0);
  };

  const handleWsMenuRefreshWorktrees = () => {
    setWtRefreshKey((k) => k + 1);
    closeWsMenu(true);
  };

  const handleWsMenuRemoveProject = () => {
    const target = selectedProject;
    closeWsMenu(true);
    if (target) handleRemoveProject(target);
  };

  useEffect(() => {
    if (!wsMenuOpen) return;
    const first = wsMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    if (first) first.focus();
  }, [wsMenuOpen]);

  useEffect(() => {
    if (!wsMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        closeWsMenu(true);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const items = Array.from(wsMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
      if (items.length === 0) return;
      event.preventDefault();
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const nextIndex = currentIndex < 0
        ? 0
        : (currentIndex + delta + items.length) % items.length;
      items[nextIndex].focus();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [wsMenuOpen, closeWsMenu]);

  useEffect(() => {
    if (!wsMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (wsMenuRef.current?.contains(target)) return;
      if (wsMenuTriggerRef.current?.contains(target)) return;
      closeWsMenu(true);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [wsMenuOpen, closeWsMenu]);

  /** Renders every row except the project header, which stays inline in
   *  `itemContent` because it needs a dozen pieces of worktree menu state. */
  const renderSidebarRow = (row: SidebarRow) => {
    if (row.kind === "session") {
      return (
        <div data-session-id={row.session.id} style={{ position: "relative", paddingLeft: 12 }}>
          {row.depth > 0 && (
            <div style={{
              position: "absolute",
              left: row.depth * 12 + 6,
              top: 0, bottom: 0,
              width: 1,
              background: "var(--border)",
              pointerEvents: "none",
            }} />
          )}
          <SessionItem
            rowHeight={rowHeight}
            session={row.session}
            isSelected={row.session.id === selectedSessionId}
            isRunning={runningSessionIds.has(row.session.id)}
            isUnread={unreadSessionIds.has(row.session.id)}
            onClick={() => handleSelectSessionFromList(row.session)}
            onRenamed={loadSessions}
            onDeleted={(id) => {
              onSessionDeleted?.(id);
              loadSessions();
            }}
            onArchived={handleSessionArchived}
            depth={row.depth}
            hasChildren={row.hasChildren}
            collapsed={row.collapsed}
            onToggleCollapse={() => toggleForkCollapsed(row.session.id)}
          />
        </div>
      );
    }

    if (row.kind === "empty") {
      return (
        <div style={{ padding: "6px 12px 7px 32px", color: "var(--text-muted)", fontSize: 12 }}>
          {t("sidebar.noSessions")}
        </div>
      );
    }

    if (row.kind === "more") {
      return (
        <button
          type="button"
          className="sidebar-show-more"
          onClick={() => toggleProjectExpanded(row.project)}
          style={{
            display: "block",
            margin: "3px 0 3px 32px",
            padding: "5px 8px",
            border: "none",
            background: "transparent",
            color: "var(--text-muted)",
            cursor: "pointer",
            fontSize: 12,
            textAlign: "left",
          }}
        >
          {expandedProjects.has(row.project) ? t("sidebar.showLess") : t("sidebar.showMore")}
        </button>
      );
    }

    return null;
  };

  const workspacePath = selectedProject || selectedCwd || selectedCwdProp || "";
  const workspaceName = workspacePath ? projectBaseName(workspacePath) : t("sidebar.selectProject");
  const paletteEntries = paletteOptions.map((option, index) => ({ option, index }));
  const botPaletteEntries = paletteEntries.filter(({ option }) => option.kind === "bot");
  const projectPaletteEntries = paletteEntries.filter(({ option }) => option.kind === "project");
  const sessionPaletteEntries = paletteEntries.filter(({ option }) => option.kind === "session");
  const contentPaletteEntries = paletteEntries.filter(({ option }) => option.kind === "content");
  const explorerCwd = selectedCwdProp || selectedCwd || null;
  const effectiveChangesSummary: ChangesSummary = explorerCwd
    ? changesSummary
    : { status: "error", count: 0, modified: 0, added: 0 };
  const changesBadgeText = effectiveChangesSummary.status === "loading"
    ? "…"
    : effectiveChangesSummary.status === "error"
      ? "—"
      : String(effectiveChangesSummary.count);
  const changesBadgeTitle = effectiveChangesSummary.status === "ready"
    ? t("files.changedBreakdown", {
        count: effectiveChangesSummary.count,
        modified: effectiveChangesSummary.modified,
        added: effectiveChangesSummary.added,
      })
    : t("sidebar.changedFiles", { count: effectiveChangesSummary.count });

  return (
    <aside
      ref={sidebarRootRef}
      className={SIDEBAR_ROOT_CLASS}
      data-testid="sidebar-root"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minWidth: 0,
        position: "relative",
        overflow: "hidden",
        background: "var(--bg-panel)",
      }}
    >
      {customPathOpen && (
        <DirectoryPicker
          busy={customPathValidating}
          error={customPathError}
          onCancel={() => {
            setCustomPathOpen(false);
            setCustomPathError(null);
          }}
          onSelect={(path) => void commitCustomPath(path)}
        />
      )}

      <header className="sidebar-ws-head">
        <div className="ws-main">
          <button
            ref={wsMenuTriggerRef}
            type="button"
            className="ws-name-btn"
            onClick={() => (wsMenuOpen ? closeWsMenu(true) : openWsMenu())}
            aria-haspopup="menu"
            aria-expanded={wsMenuOpen}
            aria-controls="ws-menu-c"
            aria-label={t("sidebar.workspaceSwitch")}
          >
            <Folder size={14} aria-hidden="true" />
            <span className="ws-name">{workspaceName}</span>
            <ChevronDown size={11} aria-hidden="true" className="ws-chev" />
          </button>
          <div className="ws-path os-num" title={workspacePath || undefined}>
            {workspacePath ? displayCwd(workspacePath, homeDir) : t("sidebar.selectProject")}
          </div>
        </div>
        <div className="ws-actions">
          {showWorktreeSwitcher && currentWt && (
            <span className="branch-chip" title={currentWt.path}>
              <GitBranch size={11} aria-hidden="true" />
              <span>{currentWt.branch ?? displayCwd(currentWt.path, homeDir)}</span>
            </span>
          )}
          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => handleNewSession()}
            disabled={!selectedCwd}
            title={selectedCwd ? t("sidebar.newSessionTitle", { path: selectedCwd }) : t("sidebar.selectProject")}
            aria-label={selectedCwd ? t("sidebar.newSessionTitle", { path: selectedCwd }) : t("sidebar.selectProject")}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
          {sidebarDialog && onCloseSidebar && (
            <button
              type="button"
              className="ws-icon-btn ws-close"
              data-sidebar-close="true"
              onClick={onCloseSidebar}
              aria-label={t("sidebar.close")}
              aria-controls="session-sidebar"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {wsMenuOpen && typeof document !== "undefined" && createPortal(
        <div
          id="ws-menu-c"
          ref={wsMenuRef}
          className={WS_MENU_CLASS}
          data-ws-menu=""
          data-state="open"
          role="menu"
          aria-label={t("sidebar.workspaceSwitch")}
          style={{
            position: "fixed",
            left: wsMenuPosition.left,
            top: wsMenuPosition.top,
            width: wsMenuPosition.width > 0 ? wsMenuPosition.width : "calc(100vw - 16px)",
            zIndex: 300,
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="menu-row"
            onClick={handleWsMenuSwitchProject}
          >
            <Folder size={14} aria-hidden="true" />
            <span className="menu-row-label">{t("sidebar.workspaceSwitch")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-row"
            onClick={handleWsMenuCreateWorktree}
            disabled={!selectedProject || !showWorktreeSwitcher}
          >
            <GitBranch size={14} aria-hidden="true" />
            <span className="menu-row-label">{t("sidebar.worktreeCreate")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-row"
            onClick={handleWsMenuRefreshWorktrees}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span className="menu-row-label">{t("sidebar.worktreeRefresh")}</span>
          </button>
          <div className="menu-sep" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="menu-row menu-row-danger"
            onClick={handleWsMenuRemoveProject}
            disabled={!selectedProject}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span className="menu-row-label">{t("sidebar.removeProject")}</span>
          </button>
        </div>,
        document.body,
      )}

      <div className="search-wrap">
        <button
          ref={searchButtonRef}
          type="button"
          className="sidebar-search-btn"
          aria-haspopup="dialog"
          aria-expanded={paletteOpen}
          aria-controls="sidebar-search-palette"
          aria-label={t("sidebar.searchButton")}
          onClick={() => (paletteOpen ? closePalette(true) : openPalette())}
        >
          <Search size={14} aria-hidden="true" />
          <span>{t("sidebar.searchButton")}</span>
          <span style={{ flex: 1 }} />
          <kbd aria-hidden="true">{isMac ? "⌘K" : "Ctrl+K"}</kbd>
        </button>
      </div>

      <div
        className="c-tabs"
        role="tablist"
        aria-label={t("sidebar.tabsLabel")}
        onKeyDown={(event) => {
          const tabs = ["chats", "files"] as const;
          const current = tabs.indexOf(mobileTab);
          let next: "chats" | "files";
          if (event.key === "ArrowRight") next = tabs[(current + 1) % tabs.length];
          else if (event.key === "ArrowLeft") next = tabs[(current - 1 + tabs.length) % tabs.length];
          else if (event.key === "Home") next = "chats";
          else if (event.key === "End") next = "files";
          else return;
          event.preventDefault();
          setMobileTab(next);
          event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
        }}
      >
        <button
          type="button"
          role="tab"
          id="sidebar-tab-chats"
          data-tab="chats"
          aria-controls="c-pane-sessions"
          aria-selected={mobileTab === "chats"}
          tabIndex={mobileTab === "chats" ? 0 : -1}
          onClick={() => setMobileTab("chats")}
        >
          {t("sidebar.tabChats")}
        </button>
        <button
          type="button"
          role="tab"
          id="sidebar-tab-files"
          data-tab="files"
          aria-controls="explorer-pane"
          aria-selected={mobileTab === "files"}
          tabIndex={mobileTab === "files" ? 0 : -1}
          onClick={() => setMobileTab("files")}
        >
          {t("sidebar.tabFiles")}
        </button>
      </div>

      {paletteOpen && sidebarVisible !== false && (
        <div
          id="sidebar-search-palette"
          ref={paletteRef}
          className="palette"
          data-sidebar-palette="open"
          role="search"
          aria-label={t("sidebar.paletteLabel")}
        >
          <div className="palette-input-row">
            <Search size={15} aria-hidden="true" />
            <input
              ref={paletteInputRef}
              type="text"
              role="combobox"
              autoComplete="off"
              spellCheck={false}
              value={paletteQuery}
              onChange={(event) => {
                setPaletteQuery(event.target.value);
                setPaletteActiveIndex(0);
              }}
              onKeyDown={handlePaletteInputKeyDown}
              placeholder={t("sidebar.searchPlaceholder")}
              aria-label={t("sidebar.paletteLabel")}
              aria-controls="sidebar-palette-results"
              aria-expanded={paletteOpen}
              aria-autocomplete="list"
              aria-activedescendant={paletteActiveOptionIndex >= 0 ? `sidebar-palette-opt-${paletteActiveOptionIndex}` : undefined}
            />
            <button
              type="button"
              className="palette-esc"
              aria-label={t("sidebar.paletteEsc")}
              onClick={() => closePalette(true)}
            >
              <kbd>Esc</kbd>
            </button>
          </div>
          <div
            id="sidebar-palette-results"
            role="listbox"
            className="palette-results"
            aria-busy={paletteIsSearching ? "true" : undefined}
          >
            {paletteTrimmed.length === 0 && (
              <div className="p-empty">
                <div className="p-empty-title">{t("sidebar.paletteLabel")}</div>
                <div className="p-empty-hint">{t("sidebar.searchPlaceholder")}</div>
                <div className="p-hint-row">
                  <kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd> <kbd>Esc</kbd>
                </div>
              </div>
            )}

            {botPaletteEntries.length > 0 && (
              <div className="p-group">
                <div className="p-group-label">
                  <span>{`// ${t("bots.title")} //`}</span>
                  <span style={{ flex: 1 }} />
                  <span className="os-num">{botPaletteEntries.length}</span>
                </div>
                {botPaletteEntries.map(({ option, index }) => (
                  option.kind === "bot" ? (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      id={`sidebar-palette-opt-${index}`}
                      tabIndex={-1}
                      aria-selected={index === paletteActiveOptionIndex}
                      className="p-row"
                      onClick={() => activatePaletteOption(option)}
                    >
                      <Sparkles size={14} aria-hidden="true" className="p-row-icon" />
                      <span className="p-row-main">
                        <span className="p-row-title">{option.bot.name}</span>
                        <span className="p-row-sub">
                          {[option.bot.purpose, t("bots.chatCount", { count: option.chatCount })]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </button>
                  ) : null
                ))}
              </div>
            )}

            {projectPaletteEntries.length > 0 && (
              <div className="p-group">
                <div className="p-group-label">
                  <span>{`// ${t("sidebar.projects")} //`}</span>
                  <span style={{ flex: 1 }} />
                  <span className="os-num">{projectPaletteEntries.length}</span>
                </div>
                {projectPaletteEntries.map(({ option, index }) => (
                  option.kind === "project" ? (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      id={`sidebar-palette-opt-${index}`}
                      tabIndex={-1}
                      aria-selected={index === paletteActiveOptionIndex}
                      className="p-row"
                      onClick={() => activatePaletteOption(option)}
                    >
                      <Folder size={14} aria-hidden="true" className="p-row-icon" />
                      <span className="p-row-main">
                        <span className="p-row-title">{option.name}</span>
                        <span className="p-row-sub">
                          {`${displayCwd(option.project, homeDir)} · ${option.count} ${t("sidebar.sessions")}`}
                        </span>
                      </span>
                    </button>
                  ) : null
                ))}
              </div>
            )}

            {sessionPaletteEntries.length > 0 && (
              <div className="p-group">
                <div className="p-group-label">
                  <span>{`// ${t("sidebar.sessions")} //`}</span>
                  <span style={{ flex: 1 }} />
                  <span className="os-num">{sessionPaletteEntries.length}</span>
                </div>
                {sessionPaletteEntries.map(({ option, index }) => (
                  option.kind === "session" ? (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      id={`sidebar-palette-opt-${index}`}
                      tabIndex={-1}
                      aria-selected={index === paletteActiveOptionIndex}
                      className="p-row"
                      onClick={() => activatePaletteOption(option)}
                    >
                      <GitBranch size={14} aria-hidden="true" className="p-row-icon" />
                      <span className="p-row-main">
                        <span className="p-row-title">{paletteSessionTitle(option.session)}</span>
                        <span className="p-row-sub">
                          {`${projectBaseName(option.session.projectRoot ?? option.session.cwd)} · ${formatRelativeTime(new Date(option.session.modified), locale)}`}
                        </span>
                      </span>
                    </button>
                  ) : null
                ))}
              </div>
            )}

            {showContentGroup && (
              <div className="p-group">
                <div className="p-group-label">
                  <span>{`// ${t("sidebar.contentMatches", { count: paletteContentOptions.length })} //`}</span>
                  <span style={{ flex: 1 }} />
                  <span className="os-num">{paletteContentOptions.length}</span>
                </div>
                {contentSearch.searching && (
                  <div className="p-hint-row" role="status">{t("sidebar.contentSearching")}</div>
                )}
                {contentSearch.error !== null && (
                  <div className="p-hint-row p-hint-error" role="alert">
                    {t("sidebar.contentSearchFailed")} {contentSearch.error}
                  </div>
                )}
                {contentPaletteEntries.map(({ option, index }) => (
                  option.kind === "content" ? (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      id={`sidebar-palette-opt-${index}`}
                      tabIndex={-1}
                      aria-selected={index === paletteActiveOptionIndex}
                      className="p-row p-content-row"
                      title={displayCwd(option.match.cwd, homeDir)}
                      onClick={() => activatePaletteOption(option)}
                    >
                      <span className="p-content-path">
                        <FileText size={13} aria-hidden="true" />
                        <span>{displayCwd(option.match.cwd, homeDir)}</span>
                      </span>
                      <span className="p-content-snippet">{option.match.snippet}</span>
                      <span className="p-content-session">{paletteSessionTitle(option.session)}</span>
                    </button>
                  ) : null
                ))}
                {contentSearch.truncated && (
                  <div className="p-hint-row">{t("sidebar.contentMatchesTruncated")}</div>
                )}
              </div>
            )}

            {paletteTrimmed.length > 0 && paletteIsSearching && paletteOptions.length === 0 && (
              <div className="p-empty">
                <div className="p-empty-title">{t("sidebar.paletteSearching")}</div>
              </div>
            )}

            {paletteNoResults && (
              <div className="p-empty">
                <div className="p-empty-title">{t("sidebar.paletteEmpty")}</div>
                {contentQueryActive && (
                  <div className="p-empty-hint">{t("sidebar.contentSearchEmpty")}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div
        className="c-panes"
        ref={panesRef}
        data-tab={mobileTab}
        style={{ "--split": `${splitPct}%` } as CSSProperties}
      >
        <div className="c-pane-sessions" id="c-pane-sessions" data-testid="sidebar-scroll">
        <BotsSection
          sessions={allSessionsForDisplay}
          onSelectSession={handleSelectSessionFromList}
          onNewSession={handleNewSession}
          stickyHeader
        />

        {/* Eigene Sektion, damit ihr Sticky-Strip beim Scrollen vom
            Archiv-Abschnitt herausgeschoben wird statt sich mit ihm zu
            überlagern (D4/D8). */}
        <section className="sidebar-section">
        <div className="sidebar-plate-strip">
          <h2 className="os-eyebrow" style={{ margin: 0, flex: "0 0 auto", lineHeight: 1.2 }}>
            {t("sidebar.projects")}
          </h2>
          <span className="os-num" style={{ color: "var(--text-muted)", fontSize: 11, background: "var(--bg-panel)", border: "1px solid var(--border)", borderRadius: 999, padding: "0 6px", lineHeight: 1.45 }}>
            {projectPaths.length}
          </span>
          <span style={{ flex: 1 }} />
          <button
            onClick={() => loadSessions(false, true)}
            className="sidebar-icon-button sidebar-plate-action"
            aria-label={t("sidebar.refresh")}
            title={t("sidebar.refresh")}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              background: sessionRefreshDone ? "color-mix(in srgb, var(--success) 18%, transparent)" : "none",
              border: "none",
              color: sessionRefreshDone ? "var(--success)" : "var(--text-muted)",
              cursor: "pointer",
              padding: 0,
              flexShrink: 0,
              transition: "background var(--duration-hover), color var(--duration-hover)",
            }}
          >
            {sessionRefreshDone ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleCustomPathClick}
            className="sidebar-icon-button sidebar-plate-action"
            title={t("sidebar.addProject")}
            aria-label={t("sidebar.addProject")}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              border: "none",
              background: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              flexShrink: 0,
              transition: "background var(--duration-hover), color var(--duration-hover)",
            }}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="c-rows" style={{ padding: "0 6px" }}>
        {loading || error || projectGroups.length === 0 ? (
          <div style={{ padding: "0 6px 10px" }}>
            {loading && (
              // Six rows at the real row height: the list keeps its height
              // instead of jumping from nothing to N rows.
              <div style={{ padding: "4px 8px", display: "flex", flexDirection: "column", gap: 2 }} aria-hidden>
                {Array.from({ length: 6 }, (_, index) => (
                  <Skeleton key={index} height={rowHeight} />
                ))}
              </div>
            )}
            {error && (
              <div style={{ padding: "10px 8px", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ color: "var(--danger)", fontSize: 12 }}>{error}</div>
                <button
                  type="button"
                  onClick={() => loadSessions(true)}
                  className="sidebar-text-button"
                  style={{ justifyContent: "center" }}
                >
                  {t("sidebar.retry")}
                </button>
              </div>
            )}
            {!loading && !error && projectGroups.length === 0 && (
              <div style={{ padding: "12px 10px", color: "var(--text-muted)", fontSize: 13 }}>
                {t("sidebar.noSessions")}
              </div>
            )}
          </div>
        ) : (
          sidebarRows.map((row) => {
            if (row.kind !== "project") {
              return <Fragment key={row.key}>{renderSidebarRow(row)}</Fragment>;
            }
            const { project, name } = row;
            const isSelectedProject = project === selectedProject;
            const isCollapsed = collapsedProjects.has(project);
            return (
              <section
                key={row.key}
                data-project={project}
                className="c-project-row"
                style={{ marginBottom: isCollapsed ? 3 : 9, borderTop: "1px solid var(--border)" }}
              >
                <div
                  ref={projectMenuOpen === project ? wtDropdownRef : undefined}
                  className={`c-project-head${isSelectedProject ? " is-selected" : ""}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    minHeight: projectRowHeight,
                    position: "relative",
                    borderRadius: "var(--radius-control)",
                  }}
                >
                <Pressable
                  type="button"
                  onClick={() => toggleProjectCollapsed(project)}
                  title={isCollapsed ? t("sidebar.expandProject") : t("sidebar.collapseProject")}
                  aria-label={isCollapsed ? t("sidebar.expandProject") : t("sidebar.collapseProject")}
                  aria-expanded={!isCollapsed}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: isMobile ? 44 : 22,
                    height: projectRowHeight,
                    marginLeft: isMobile ? 0 : 2,
                    padding: 0,
                    border: "none",
                    background: "transparent",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ transform: isCollapsed ? "rotate(-90deg)" : "rotate(0deg)", transition: "transform var(--duration-hover)" }}
                  >
                    <polyline points="2.5 4 6 7.5 9.5 4" />
                  </svg>
                </Pressable>
                <button
                  type="button"
                  data-project-row={project}
                  onClick={() => handleSelectProjectClick(project)}
                  title={project}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flex: 1,
                    minWidth: 0,
                    minHeight: projectRowHeight,
                    padding: "4px 4px",
                    border: "none",
                    background: "transparent",
                    color: isSelectedProject ? "var(--text)" : "var(--text-muted)",
                    cursor: "pointer",
                    textAlign: "left",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, color: isSelectedProject ? "var(--accent)" : "var(--text-muted)" }}>
                    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-9Z" />
                  </svg>
                  {/* Zwei Zeilen statt einer abgeschnittenen: auf dem Telefon
                      teilen sich zwei 44px-Knoepfe die Zeile, und "work..."
                      sagt nicht, welches Projekt gemeint ist. */}
                  <span style={{
                    display: "-webkit-box",
                    WebkitBoxOrient: "vertical",
                    WebkitLineClamp: 2,
                    minWidth: 0,
                    overflow: "hidden",
                    overflowWrap: "anywhere",
                    lineHeight: 1.25,
                  }}>{name}</span>
                  {showProjectActivity(projectActivity.get(project), t)}
                </button>
                <span
                  className="os-num"
                  style={{
                    flexShrink: 0,
                    fontFamily: "var(--font-mono)",
                    fontSize: 11,
                    color: "var(--text-muted)",
                    padding: "0 4px",
                  }}
                >
                  {sessionsByProject.get(project)?.length ?? 0}
                </span>

                <button
                  type="button"
                  onClick={() => handleNewSession(project)}
                  title={t("sidebar.newSessionTitle", { path: project })}
                  aria-label={t("sidebar.newSessionTitle", { path: project })}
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
                    transition: "background var(--duration-hover), color var(--duration-hover)",
                    flexShrink: 0,
                  }}
                  onMouseEnter={(event) => {
                    event.currentTarget.style.background = "var(--bg-selected)";
                    event.currentTarget.style.color = "var(--accent)";
                  }}
                  onMouseLeave={(event) => {
                    event.currentTarget.style.background = "transparent";
                    event.currentTarget.style.color = "var(--text-muted)";
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <line x1="6" y1="1.5" x2="6" y2="10.5" />
                    <line x1="1.5" y1="6" x2="10.5" y2="6" />
                  </svg>
                </button>
                {(
                  <div style={{ position: "static", flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={(event) => {
                        const nextOpen = projectMenuOpen === project ? null : project;
                        /* `position: fixed` unter dem Portal: rechte Kante an der
                           Knopfkante, aber in den Viewport geklemmt — sonst
                           steht das 260-px-Panel links 10 px ausserhalb. */
                        placeProjectMenu(event.currentTarget.getBoundingClientRect());
                        setProjectMenuOpen(nextOpen);
                        setWtDropdownOpen(false);
                        setWtNewOpen(false);
                        setWtError(null);
                        if (!isSelectedProject) setSelectedCwd(project);
                      }}
                      data-project-action=""
                      title={t("sidebar.projectActions")}
                      aria-label={t("sidebar.projectActions")}
                      aria-expanded={projectMenuOpen === project}
                      className="sidebar-row-action"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 24,
                        height: 24,
                        marginRight: 2,
                        padding: 0,
                        border: "none",
                        borderRadius: "var(--radius-control)",
                        background: projectMenuOpen === project ? "var(--bg-selected)" : "transparent",
                        color: isSelectedProject && currentWt && !currentWt.isMain ? "var(--accent)" : "var(--text-muted)",
                        cursor: "pointer",
                        /* Immer sichtbar und tippbar: der Hover-Halt war auf
                           dem Telefon der Fehler, dort gibt es kein Hover —
                           dieselbe Entscheidung wie am Menueknopf der
                           Sitzungszeile. */
                        transition: "background var(--duration-hover), color var(--duration-hover)",
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                        <circle cx="3" cy="7" r="1.1" />
                        <circle cx="7" cy="7" r="1.1" />
                        <circle cx="11" cy="7" r="1.1" />
                      </svg>
                    </button>
                    {typeof document !== "undefined" && createPortal(
                    <AnimatedDropdown
                      open={projectMenuOpen === project}
                      style={{
                        position: "fixed",
                        top: projectMenuPosition.top,
                        left: projectMenuPosition.left,
                        width: "min(260px, calc(100vw - 24px))",
                        /* Ueber Schubfach (200) und Datei-Panel (250), wie die
                           Menues der Sitzungs- und Baumzeilen (300). */
                        zIndex: 300,
                        background: "var(--bg-panel)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-panel)",
                        boxSizing: "border-box",
                        overflow: "hidden",
                        ...(isMobile
                          ? {
                              maxHeight: "min(360px, calc(100dvh - 16px))",
                              overflowY: "auto" as const,
                              overscrollBehavior: "contain" as const,
                            }
                          : {}),
                      }}
                    >
                      {showWorktreeSwitcher && worktreeState && (
                        <>
                          <button
                            type="button"
                            onClick={() => setWtDropdownOpen((open) => !open)}
                            title={currentWt ? t("sidebar.switchWorktreeTitle", { path: currentWt.path }) : t("sidebar.switchWorktree")}
                            aria-label={t("sidebar.worktrees")}
                            aria-expanded={wtDropdownOpen}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              width: "100%",
                              minHeight: 34,
                              padding: "0 10px",
                              border: "none",
                              borderBottom: wtDropdownOpen ? "1px solid var(--border)" : "none",
                              background: wtDropdownOpen ? "var(--bg-selected)" : "transparent",
                              color: "var(--text-muted)",
                              cursor: "pointer",
                              textAlign: "left",
                              fontSize: 12,
                            }}
                          >
                            <GitBranch size={14} strokeWidth={2} />
                            <span style={{ flex: 1 }}>{t("sidebar.worktrees")}</span>
                            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="4 2.5 8 6 4 9.5" />
                            </svg>
                          </button>
                          <AnimatedDropdown
                open={wtDropdownOpen}
                            style={{
                              position: "static",
                              width: "auto",
                              zIndex: 100,
                              background: "var(--bg)",
                              border: "none",
                              borderTop: "1px solid var(--border)",
                              borderRadius: 0,
                              boxShadow: "none",
                              boxSizing: "border-box",
                              overflow: "hidden",
                            }}
              >
                  {showWtFilter && (
                    <div style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>
                      <input
                        value={wtFilter}
                        onChange={(e) => setWtFilter(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setWtFilter("");
                            setWtDropdownOpen(false);
                          }
                        }}
                        placeholder={t("sidebar.filterWorktrees")}
                        autoFocus
                        style={{
                          width: "100%",
                          fontSize: 12,
                          fontFamily: "var(--font-mono)",
                          padding: "5px 8px",
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius-control)",
                          background: "var(--bg)",
                          color: "var(--text)",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                  )}
                  <div style={{ maxHeight: "min(40vh, 300px)", overflowY: "auto" }}>
                    {visibleWorktrees.map((wt) => {
                      const isCurrent = wt.path === selectedCwd || (wt.isMain && !worktreeState.worktrees.some((w) => w.path === selectedCwd));
                      if (wtConfirmRemove === wt.path) {
                        return (
                          <div key={wt.path} style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 10px", borderBottom: "1px solid var(--border)", background: "color-mix(in srgb, var(--danger) 6%, transparent)" }}>
                            <span style={{ flex: 1, fontSize: 12, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {t("sidebar.forceRemoveCheckout")}
                            </span>
                            <button
                              onClick={() => void handleRemoveWorktree(wt.path, true)}
                              disabled={wtBusy}
                              style={{ padding: "3px 9px", background: "var(--danger)", border: "none", borderRadius: "var(--radius-control)", color: "var(--bg)", fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0 }}
                            >
                              {t("sidebar.force")}
                            </button>
                            <button
                              onClick={() => setWtConfirmRemove(null)}
                              style={{ padding: "3px 9px", background: "var(--bg-hover)", border: "1px solid var(--border)", borderRadius: "var(--radius-control)", color: "var(--text-muted)", fontSize: 12, cursor: "pointer", flexShrink: 0 }}
                            >
                              {t("sidebar.cancel")}
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={wt.path}
                          className="wt-row"
                          style={{ display: "flex", alignItems: "center", borderBottom: "1px solid var(--border)" }}
                        >
                          <button
                            onClick={() => {
                              setSelectedCwd(wt.path);
                              setWtDropdownOpen(false);
                              setWtError(null);
                              setWtFilter("");
                            }}
                            title={wt.path}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              display: "flex",
                              alignItems: "center",
                              gap: 7,
                              padding: "8px 10px",
                              background: "var(--bg)",
                              border: "none",
                              color: isCurrent ? "var(--text)" : "var(--text-muted)",
                              cursor: "pointer",
                              textAlign: "left",
                              fontSize: 12,
                              fontFamily: "var(--font-mono)",
                            }}
                          >
                            {isCurrent ? (
                              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                                <polyline points="1.5 5 4 7.5 8.5 2.5" />
                              </svg>
                            ) : (
                              <span style={{ width: 10, flexShrink: 0 }} />
                            )}
                            <PathLabel text={wt.branch ?? displayCwd(wt.path, homeDir)} style={{ flex: 1 }} />
                            {wt.isMain && <span style={{ flexShrink: 0, color: "var(--text-muted)", fontSize: 11 }}>{t("sidebar.main")}</span>}
                          </button>
                          {!wt.isMain && (
                            <button
                              onClick={() => void handleRemoveWorktree(wt.path, false)}
                              disabled={wtBusy}
                               title={t("sidebar.removeWorktreeTitle", { path: wt.path })}
                              style={{
                                display: "flex", alignItems: "center", justifyContent: "center",
                                width: 34, height: 28, padding: 0, marginRight: 4,
                                background: "none", border: "none",
                                color: "var(--text-muted)", cursor: "pointer",
                                borderRadius: "var(--radius-control)", flexShrink: 0,
                                transition: "color var(--duration-hover), background var(--duration-hover)",
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; e.currentTarget.style.background = "color-mix(in srgb, var(--danger) 8%, transparent)"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "none"; }}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                <path d="M10 11v6M14 11v6" />
                                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                              </svg>
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {showWtFilter && visibleWorktrees.length === 0 && wtFilter.trim() && (
                      <div style={{ padding: "8px 10px", fontSize: 12, color: "var(--text-muted)" }}>{t("sidebar.noMatchingWorktrees")}</div>
                    )}
                  </div>

                  {!wtNewOpen ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setWtNewOpen(true);
                        setWtError(null);
                        setTimeout(() => wtNewInputRef.current?.focus(), 0);
                      }}
                      title={t("sidebar.createWorktreeTitle")}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        width: "100%",
                        padding: "8px 10px",
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        textAlign: "left",
                        fontSize: 12,
                      }}
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" style={{ flexShrink: 0 }}>
                        <line x1="5" y1="1" x2="5" y2="9" />
                        <line x1="1" y1="5" x2="9" y2="5" />
                      </svg>
                       <span>{t("sidebar.newWorktree")}</span>
                    </button>
                  ) : (
                    <div style={{ padding: "6px 8px" }}>
                      <input
                        ref={wtNewInputRef}
                        value={wtNewBranch}
                        onChange={(e) => {
                          setWtNewBranch(e.target.value);
                          setWtError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleCreateWorktree();
                          }
                          if (e.key === "Escape") {
                            setWtNewOpen(false);
                            setWtNewBranch("");
                            setWtError(null);
                          }
                        }}
                         placeholder={t("sidebar.branchName")}
                        style={{
                          width: "100%",
                          fontSize: 12,
                          fontFamily: "var(--font-mono)",
                          padding: "5px 8px",
                          border: "1px solid var(--accent)",
                          borderRadius: "var(--radius-control)",
                          background: "var(--bg)",
                          color: "var(--text)",
                          boxSizing: "border-box",
                        }}
                      />
                      <div style={{ display: "flex", gap: 5, marginTop: 5 }}>
                        <button
                          onClick={() => void handleCreateWorktree()}
                          disabled={wtBusy || !wtNewBranch.trim()}
                          style={{
                            flex: 1,
                            padding: "4px 0",
                            background: "var(--accent)",
                            border: "none",
                            borderRadius: "var(--radius-control)",
                            color: "var(--bg)",
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: wtBusy || !wtNewBranch.trim() ? "not-allowed" : "pointer",
                            opacity: wtBusy || !wtNewBranch.trim() ? 0.65 : 1,
                          }}
                        >
                           {wtBusy ? t("sidebar.creating") : t("sidebar.create")}
                        </button>
                        <button
                          onClick={() => { setWtNewOpen(false); setWtNewBranch(""); setWtError(null); }}
                          style={{
                            flex: 1,
                            padding: "4px 0",
                            background: "var(--bg-hover)",
                            border: "1px solid var(--border)",
                            borderRadius: "var(--radius-control)",
                            color: "var(--text-muted)",
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                           {t("sidebar.cancel")}
                        </button>
                      </div>
                    </div>
                  )}
                  {wtError && (
                    <div style={{
                      padding: "5px 10px 8px",
                      color: "var(--danger)",
                      fontSize: 12,
                      lineHeight: 1.35,
                      overflowWrap: "anywhere",
                    }}>
                      {wtError}
                    </div>
                  )}
              </AnimatedDropdown>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveProject(project)}
                          title={t("sidebar.removeProjectTitle")}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            width: "100%",
                            minHeight: 34,
                            padding: "0 10px",
                            border: "none",
                            borderTop: "1px solid var(--border)",
                            background: "transparent",
                            color: "var(--danger)",
                            cursor: "pointer",
                            textAlign: "left",
                            fontSize: 12,
                          }}
                          onMouseEnter={(event) => {
                            event.currentTarget.style.background = "color-mix(in srgb, var(--danger) 10%, transparent)";
                          }}
                          onMouseLeave={(event) => {
                            event.currentTarget.style.background = "transparent";
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
                          {t("sidebar.removeProject")}
                        </button>
                      </AnimatedDropdown>,
                      document.body,
                    )}
                  </div>
                )}
              </div>
              </section>
            );
          })
        )}
        </div>
        </section>

        <ArchivedSessionsSection
          refreshKey={archiveRefreshKey}
          selectedSessionId={selectedSessionId}
          onSelectSession={handleSelectSessionFromList}
          onRestored={handleSessionArchived}
        />
        </div>

        <SidebarSplitter value={splitPct} onChange={setSplitPct} containerRef={panesRef} />

        <section className="explorer-c" id="explorer-pane" aria-label={t("files.explorer")}>
          <div className="explorer-head">
            <button
              type="button"
              className="explorer-head-main"
              aria-expanded="true"
              aria-controls="explorer-tree-pane"
            >
              <svg
                width="10" height="10" viewBox="0 0 10 10" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true"
                style={{ transform: "rotate(90deg)", flexShrink: 0 }}
              >
                <polyline points="3 2 7 5 3 8" />
              </svg>
              <span className="eyebrow">{t("files.explorer")}</span>
              <span
                className="changed-badge os-num"
                data-status={effectiveChangesSummary.status}
                title={changesBadgeTitle}
              >
                {changesBadgeText}
              </span>
            </button>
          </div>
          <div id="explorer-tree-pane">
            {explorerCwd && (
              /* changesCollapsed=true haelt die Aenderungsliste zugeklappt;
                 der Baum bleibt im Pane sichtbar. */
              <FileExplorer
                ref={fileExplorerRef}
                cwd={explorerCwd}
                onOpenFile={onOpenFile ?? (() => {})}
                refreshKey={explorerKey}
                onAtMention={onAtMention}
                onAtMentions={onAtMentions}
                onRefresh={() => {
                  if (onExplorerRefresh) onExplorerRefresh();
                  else setExplorerKey((k) => k + 1);
                }}
                changesCollapsed
                onChangesSummaryChange={setChangesSummary}
                onPopupOpenChange={onExplorerPopupOpenChange}
              />
            )}
          </div>
        </section>
      </div>

      <div className="sidebar-footer-stack" style={{ flexShrink: 0 }}>
        <OmpUpdateIndicator />
        {runningSessionIds.size > 0 && (
        <div
          aria-label={t("sidebar.agentRunning")}
          style={{
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            gap: 8,
            height: 28,
            padding: "0 12px",
            borderTop: "1px solid var(--border)",
            background: "var(--bg-subtle)",
            color: "var(--accent)",
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          <span aria-hidden="true" className="os-live-dot" style={{ flexShrink: 0 }} />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
            {t("sidebar.agentRunning")}
          </span>
          <span className="os-num" style={{ marginLeft: "auto", color: "var(--text)" }}>
            {runningSessionIds.size}
          </span>
        </div>
        )}
      </div>
    </aside>
  );
}

function ArchivedSessionsSection({
  refreshKey,
  selectedSessionId,
  onSelectSession,
  onRestored,
}: {
  refreshKey: number;
  selectedSessionId: string | null;
  onSelectSession: (s: SessionInfo) => void;
  onRestored: (id: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/sessions?archived=1", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json() as { sessions: SessionInfo[] };
        if (!cancelled) setSessions(data.sessions);
      } catch {
        // Archived section is best-effort; a failed fetch just leaves it stale.
      }
    })();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const restore = useCallback(async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: false }),
      });
      onRestored(id);
    } catch {
      // ignore
    }
  }, [onRestored]);

  if (sessions.length === 0 && !open) return null;

  return (
    <section className="c-archive-row" style={{ marginTop: 4 }}>
      <div className="sidebar-plate-strip">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            width: "100%", height: "100%", padding: 0,
            background: "transparent", border: "none",
            color: "var(--text-muted)", cursor: "pointer",
            fontSize: 11, fontWeight: 600, letterSpacing: "0.07em",
            textTransform: "uppercase", textAlign: "left",
            fontFamily: "var(--font-mono)",
          }}
        >
          <svg
            width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
            style={{ transform: open ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform var(--duration-hover)" }}
          >
            <polyline points="2 3.5 5 6.5 8 3.5" />
          </svg>
          {t("sidebar.archived")} ({sessions.length})
        </button>
      </div>
      {open && (
        <div style={{ padding: "0 6px" }}>
          {sessions.length === 0 && (
            <div style={{ padding: "4px 12px 8px 14px", color: "var(--text-muted)", fontSize: 12 }}>
              {t("sidebar.noArchivedSessions")}
            </div>
          )}
          {sessions.map((s) => {
            const firstMessage = skillExpansionToCommand(s.firstMessage) ?? s.firstMessage;
            const title = s.name || firstMessage.slice(0, 50) || s.id.slice(0, 12);
            return (
              <div
                key={s.id}
                className="archive-row"
                onClick={() => onSelectSession(s)}
                style={{
                  display: "flex", alignItems: "center",
                  paddingLeft: 14, paddingRight: 4, gap: 4,
                  cursor: "pointer", overflow: "hidden",
                  borderLeft: s.id === selectedSessionId ? "3px solid var(--accent)" : "3px solid transparent",
                  background: s.id === selectedSessionId ? "var(--accent-soft)" : "transparent",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {title}
                </div>
                <button
                  className="archive-restore"
                  onClick={(e) => restore(e, s.id)}
                  title={t("sidebar.restore")}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center",
                    height: 24, padding: "0 8px", flexShrink: 0,
                    background: "var(--bg)", border: "1px solid var(--border)",
                    borderRadius: "var(--radius-control)", color: "var(--text-muted)",
                    cursor: "pointer", fontSize: 12, fontWeight: 500,
                  }}
                >
                  {t("sidebar.restore")}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function RunningSessionIndicator() {
  const { t } = useI18n();
  return (
    <span
      title={t("sidebar.agentRunning")}
      aria-label={t("sidebar.agentRunning")}
      style={{
        width: 14,
        height: 14,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        color: "var(--accent)",
      }}
    >
      <ThinkingDots isWorking size={12} />
    </span>
  );
}

function UnreadSessionIndicator() {
  const { t } = useI18n();
  // SMIL kennt weder `data-omp-animations` noch reduced motion; mit
  // abgeschalteten Animationen bleibt deshalb nur der stehende Punkt.
  const animationsOff = useAnimationPreference() === "off";
  return (
    <span
      title={t("sidebar.newActivity")}
      aria-label={t("sidebar.newSessionActivity")}
      style={{
        width: 14,
        height: 14,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        color: "var(--accent)",
      }}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" style={{ display: "block" }}>
        <circle cx="7" cy="7" r="2.5" fill="currentColor" />
        <circle cx="7" cy="7" r="3" stroke="currentColor" strokeWidth="1.4" opacity="0.32">
          {!animationsOff && (
            <>
              <animate attributeName="r" values="3;6;3" dur="1.6s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.32;0;0.32" dur="1.6s" repeatCount="indefinite" />
            </>
          )}
        </circle>
      </svg>
    </span>
  );
}

/**
 * Compact per-project activity badges for the workspace selector dropdown items:
 * a spinning running icon + count and an unread dot + count. Renders nothing
 * when the project has no activity. Both counts use the accent colour of the
 * per-session indicators so the two stay visually consistent.
 */
function showProjectActivity(
  activity: { running: number; unread: number } | undefined,
  t: (key: string) => string,
): ReactNode {
  if (!activity || (activity.running === 0 && activity.unread === 0)) return null;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0, marginLeft: 6 }}>
      {activity.running > 0 && (
        <span
          title={t("sidebar.agentRunning")}
          aria-label={`${t("sidebar.agentRunning")} (${activity.running})`}
          style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--accent)", fontSize: 11, fontFamily: "var(--font-mono)" }}
        >
          <ThinkingDots isWorking size={12} />
          {activity.running}
        </span>
      )}
      {activity.unread > 0 && (
        <span
          title={t("sidebar.newSessionActivity")}
          aria-label={`${t("sidebar.newSessionActivity")} (${activity.unread})`}
          style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--accent)", fontSize: 11, fontFamily: "var(--font-mono)" }}
        >
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor", display: "inline-block" }} />
          {activity.unread}
        </span>
      )}
    </span>
  );
}

function SessionItem({
  session,
  rowHeight,
  isSelected,
  isRunning,
  isUnread,
  onClick,
  onRenamed,
  onDeleted,
  onArchived,
  depth = 0,
  hasChildren = false,
  collapsed = false,
  onToggleCollapse,
}: {
  session: SessionInfo;
  rowHeight: number;
  isSelected: boolean;
  isRunning?: boolean;
  isUnread?: boolean;
  onClick: () => void;
  onRenamed?: () => void;
  onDeleted?: (id: string) => void;
  onArchived?: (id: string) => void;
  depth?: number;
  hasChildren?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const { locale, t } = useI18n();
  const [hovered, setHovered] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Select the whole name once the rename input is mounted (startRename's
  // immediate setTimeout can fire before the input exists).
  useEffect(() => {
    if (renaming) {
      const id = requestAnimationFrame(() => inputRef.current?.select());
      return () => cancelAnimationFrame(id);
    }
  }, [renaming]);

  // A stored first message may be an SDK-expanded <skill> block; collapse it
  // back to the compact /skill:name args command the user typed before using
  // it as the auto-name fallback, mirroring MessageView's rendering.
  const displayFirstMessage = skillExpansionToCommand(session.firstMessage) ?? session.firstMessage;
  const title = session.name || displayFirstMessage.slice(0, 50) || session.id.slice(0, 12);
  // Mono-Meta rechts wie im Mock: Uhrzeit fuer heute, Monat/Tag sonst.
  const modifiedDate = new Date(session.modified);
  const modifiedLabel = Number.isNaN(modifiedDate.getTime())
    ? ""
    : new Intl.DateTimeFormat(
        locale,
        modifiedDate.toDateString() === new Date().toDateString()
          ? { hour: "2-digit", minute: "2-digit" }
          : { month: "short", day: "numeric" },
      ).format(modifiedDate);

  const startRename = useCallback(() => {
    // Transient sessions have no file yet, so renaming would fail.
    if (session.transient) return;
    setRenameValue(session.name || displayFirstMessage.slice(0, 50) || session.id.slice(0, 12));
    setRenaming(true);
  }, [session.name, session.transient, displayFirstMessage, session.id]);

  const commitRename = useCallback(async () => {
    const name = renameValue.trim();
    setRenaming(false);
    // No-op when unchanged: the fallback title (first message / id) isn't a
    // real stored name, so don't persist it as one. (The rename input seeds
    // from the same collapsed displayFirstMessage, so an untouched rename of
    // a skill-invoked session stays a no-op instead of persisting raw XML.)
    if (renameValue === title || name === (session.name ?? "")) return;
    try {
      await fetch(`/api/sessions/${encodeURIComponent(session.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      onRenamed?.();
    } catch {
      // ignore
    }
  }, [renameValue, session.id, session.name, onRenamed, title]);

  const performDelete = useCallback(async () => {
    if (session.transient) return;
    setConfirmDelete(false);
    setDeleting(true);
    try {
      await fetch(`/api/sessions/${encodeURIComponent(session.id)}`, { method: "DELETE" });
      onDeleted?.(session.id);
    } catch {
      setDeleting(false);
    }
  }, [session.id, session.transient, onDeleted]);

  const performArchive = useCallback(async () => {
    if (session.transient) return;
    try {
      await fetch(`/api/sessions/${encodeURIComponent(session.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: true }),
      });
      onArchived?.(session.id);
    } catch {
      // ignore
    }
  }, [session.id, session.transient, onArchived]);

  const handleDeleteConfirm = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    void performDelete();
  }, [performDelete]);

  const handleDeleteCancel = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDelete(false);
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const handled = dispatchSessionRowContextMenu({
      id: session.id,
      path: session.path,
      cwd: session.cwd,
      name: session.name,
      clientX: e.clientX,
      clientY: e.clientY,
      refresh: () => { onRenamed?.(); },
    });
    if (!handled) return;
    e.preventDefault();
    e.stopPropagation();
  }, [onRenamed, session.cwd, session.id, session.name, session.path]);

  const handleRowKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    // Only the row itself: Enter on a nested button must not select as well.
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      // Space would otherwise scroll the sessions pane.
      e.preventDefault();
      onClick();
    }
  }, [onClick]);

  // Fixed height keeps hover and confirmation states from reflowing the list.

  return (
    <div
      role="button"
      tabIndex={0}
      aria-current={isSelected ? "true" : undefined}
      onClick={confirmDelete || renaming ? undefined : onClick}
      onContextMenu={confirmDelete || renaming ? undefined : handleContextMenu}
      onKeyDown={confirmDelete || renaming ? undefined : handleRowKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); }}
      style={{
        height: rowHeight,
        display: "flex",
        alignItems: "center",
        paddingLeft: depth > 0 ? depth * 10 + 8 : 8,
        paddingRight: 4,
        cursor: confirmDelete || renaming ? "default" : "pointer",
        background: confirmDelete
          ? "color-mix(in srgb, var(--danger) 6%, transparent)"
          : isSelected ? "var(--accent-soft)" : hovered ? "var(--bg-hover)" : "transparent",
        borderLeft: confirmDelete
          ? "3px solid var(--danger)"
          : isSelected ? "3px solid var(--accent)" : "3px solid transparent",
        borderBottom: "1px solid var(--border)",
        transition: "background var(--duration-hover)",
        opacity: deleting ? 0.5 : 1,
        gap: 4,
        overflow: "hidden",
      }}
    >
      {confirmDelete ? (
        /* ── Delete confirmation: same height, two flat buttons ── */
        <>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {t("sidebar.deleteSession", { title: title.slice(0, 22) + (title.length > 22 ? "…" : "") })}
          </div>
          <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
            <button
              onClick={handleDeleteConfirm}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                height: rowHeight >= 44 ? 44 : 30, padding: "0 11px",
                background: "var(--danger)", border: "none",
                borderRadius: "var(--radius-control)", color: "var(--bg)",
                cursor: "pointer", fontSize: 12, fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
              {t("sidebar.delete")}
            </button>
            <button
              onClick={handleDeleteCancel}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                height: rowHeight >= 44 ? 44 : 30, padding: "0 11px",
                background: "var(--bg)", border: "1px solid var(--border)",
                borderRadius: "var(--radius-control)", color: "var(--text-muted)",
                cursor: "pointer", fontSize: 12, fontWeight: 500,
                whiteSpace: "nowrap",
              }}
            >
              {t("sidebar.cancel")}
            </button>
          </div>
        </>
      ) : renaming ? (
        /* ── Rename: input fills the same row ── */
        <input
          ref={inputRef}
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitRename();
            if (e.key === "Escape") setRenaming(false);
          }}
          autoFocus
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 13,
            padding: "5px 8px",
            border: "1px solid var(--accent)",
            borderRadius: "var(--radius-control)",
            background: "var(--bg)",
            color: "var(--text)",
            height: rowHeight >= 44 ? 38 : 30,
          }}
        />
      ) : (
        /* ── Normal view ── */
        <>
          {/* Fork indicator for child sessions */}
          {depth > 0 && (
            <GitBranch size={10} strokeWidth={2} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          )}
          <div
            title={title}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              flex: 1,
              minWidth: 0,
              color: "var(--text)",
              fontSize: 13,
              fontWeight: isSelected ? 600 : 400,
              lineHeight: 1.35,
            }}
          >
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {title}
            </span>
            {modifiedLabel && (
              <span
                className="os-num"
                title={modifiedDate.toLocaleString(locale)}
                style={{
                  flexShrink: 0,
                  paddingLeft: 4,
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  letterSpacing: "0.02em",
                  color: isSelected ? "var(--accent-text)" : "var(--text-muted)",
                }}
              >
                {modifiedLabel}
              </span>
            )}
            {isRunning && <RunningSessionIndicator />}
            {!isRunning && isUnread && <UnreadSessionIndicator />}
            {session.worktreeBranch && (
              <span title={t("sidebar.worktreePath", { path: session.cwd })} style={{ display: "flex", color: "var(--accent)", flexShrink: 0 }}>
                <GitBranch size={10} strokeWidth={2.4} />
              </span>
            )}
          </div>

          {/* Collapse toggle — always visible when has children */}
          {hasChildren && (
            <Pressable
              onClick={(e) => { e.stopPropagation(); onToggleCollapse?.(); }}
              title={collapsed ? t("sidebar.expandForks") : t("sidebar.collapseForks")}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                width: rowHeight >= 44 ? 44 : 20, height: rowHeight >= 44 ? 44 : 20, padding: 0, flexShrink: 0,
                background: "none", border: "none",
                color: "var(--text-muted)", cursor: "pointer",
                transform: collapsed ? "rotate(-90deg)" : "none",
                transition: "transform var(--duration-hover)",
              }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="2 3.5 5 6.5 8 3.5" />
              </svg>
            </Pressable>
          )}

          {/* Ein Menue statt dreier Knoepfe: immer sichtbar (der Hover-Halt
              war auf dem Telefon der Fehler), 26 px auf dem Desktop und
              44 px auf Touch ueber `.sidebar-row-action`. */}
          {!session.transient && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="sidebar-row-action"
                  title={t("sidebar.sessionActions")}
                  aria-label={t("sidebar.sessionActions")}
                  // Die Zeile ist selbst ein Knopf: ohne den Halt waehlt der
                  // Klick auf den Ausloeser die Sitzung mit aus.
                  onClick={(event) => event.stopPropagation()}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center",
                    width: 24, height: 24, padding: 0, flexShrink: 0,
                    background: "transparent", border: "none",
                    borderRadius: "var(--radius-control)", color: "var(--text-muted)",
                    cursor: "pointer",
                    transition: "background var(--duration-hover), color var(--duration-hover)",
                  }}
                  onMouseEnter={(event) => {
                    event.currentTarget.style.background = "var(--bg-selected)";
                    event.currentTarget.style.color = "var(--accent)";
                  }}
                  onMouseLeave={(event) => {
                    event.currentTarget.style.background = "transparent";
                    event.currentTarget.style.color = "var(--text-muted)";
                  }}
                >
                  <MoreVertical size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              {/* Ebene 300: das Menue haengt am `body`, das Schubfach liegt
                  auf dem Telefon als festes Overlay auf 200 (Backdrop 199) und
                  das Datei-Panel auf 250. Auf der Standardebene 50 stand das
                  Menue darunter — der Tipp traf den Backdrop. */}
              <DropdownMenuContent align="end" layer={300} className="min-w-44">
                <DropdownMenuItem onSelect={startRename}>{t("sidebar.rename")}</DropdownMenuItem>
                <DropdownMenuItem onSelect={performArchive}>{t("sidebar.archive")}</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                  {t("sidebar.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      )}
    </div>
  );
}
