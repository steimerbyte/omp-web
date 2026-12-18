"use client";

import { useCallback, useSyncExternalStore } from "react";
import { readSidebarOpen, writeSidebarOpen } from "@/lib/sidebar-open";

export type SidebarMode = "fixed" | "overlay" | "mobile";

// Exact media queries from DESIGN 2.1. Keep in sync with app/globals.css.
const FIXED_QUERIES = [
  "(min-width: 1024px) and (orientation: landscape)",
  "(min-width: 1081px)",
] as const;

const OVERLAY_QUERIES = [
  "(min-width: 641px) and (max-width: 1023px)",
  "(min-width: 641px) and (max-width: 1080px) and (orientation: portrait)",
] as const;

const MOBILE_QUERY = "(max-width: 640px)";

const ALL_QUERIES: readonly string[] = [
  ...FIXED_QUERIES,
  ...OVERLAY_QUERIES,
  MOBILE_QUERY,
];

const SERVER_SNAPSHOT = "fixed:1";

const listeners = new Set<() => void>();

/** Modulation: eine Drehung aus dem mobilen Modus (<= 640 px) in den
 *  Overlay-Modus darf die Sidebar nicht ungefragt öffnen — auch wenn der
 *  gespeicherte Default `true` ist. Der Fix-Modus >= 1081 px bleibt unberührt
 *  und liest weiterhin den Speicher. Der Moduswechsel wird ausschliesslich in
 *  Ereignissen/Aktionen verbucht; `getSnapshot` bleibt rein und mutiert nichts. */
let lastObservedMode: SidebarMode | null = null;
let overlayQuietAfterMobile = false;

function resetModeTracking(): void {
  lastObservedMode = null;
  overlayQuietAfterMobile = false;
}

/** Verbucht den aktuellen Viewport-Modus (Media-Change-Listener und Aktionen).
 *  Ein Wechsel mobile -> overlay setzt die Sperre; jede Aktion nutzt das
 *  Ergebnis, auch wenn der naechste React-Snapshot noch nicht lief. */
function observeMode(win: Window): SidebarMode {
  const next = readMode(win);
  if (lastObservedMode === "mobile" && next === "overlay") {
    overlayQuietAfterMobile = true;
  }
  if (next !== "overlay") overlayQuietAfterMobile = false;
  lastObservedMode = next;
  return next;
}

function notify(): void {
  for (const listener of [...listeners]) listener();
}

function matchesQuery(win: Window, query: string): boolean {
  try {
    return win.matchMedia(query).matches === true;
  } catch {
    return false;
  }
}

function readMode(win: Window): SidebarMode {
  if (typeof win.matchMedia !== "function") return "fixed";
  for (const query of FIXED_QUERIES) {
    if (matchesQuery(win, query)) return "fixed";
  }
  for (const query of OVERLAY_QUERIES) {
    if (matchesQuery(win, query)) return "overlay";
  }
  if (matchesQuery(win, MOBILE_QUERY)) return "mobile";
  return "fixed";
}

/** Reine Ableitung des Snapshots: liest nur Viewport, Sperre und Speicher.
 *  Der stille mobile->overlay-Fall wird zusaetzlich ueber `lastObservedMode`
 *  erkannt, falls der Media-Change-Handler noch nicht lief. */
function snapshotFor(win: Window): string {
  const mode = readMode(win);
  const quietAfterMobile = mode === "overlay"
    && (overlayQuietAfterMobile || lastObservedMode === "mobile");
  const sidebarOpen = mode === "mobile"
    ? false
    : quietAfterMobile
      ? false
      : readSidebarOpen(win);
  return `${mode}:${sidebarOpen ? "1" : "0"}`;
}

function subscribe(callback: () => void): () => void {
  const supported = typeof window !== "undefined" && typeof window.matchMedia === "function";
  const mediaQueries = supported ? ALL_QUERIES.map((query) => window.matchMedia(query)) : [];
  if (supported) {
    if (lastObservedMode === null) lastObservedMode = readMode(window);
    listeners.add(callback);
  }
  const handleChange = () => {
    if (supported) observeMode(window);
    callback();
  };
  for (const mediaQuery of mediaQueries) mediaQuery.addEventListener("change", handleChange);
  return () => {
    listeners.delete(callback);
    for (const mediaQuery of mediaQueries) mediaQuery.removeEventListener("change", handleChange);
    if (listeners.size === 0) resetModeTracking();
  };
}

function getSnapshot(): string {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return SERVER_SNAPSHOT;
  }
  return snapshotFor(window);
}

function getServerSnapshot(): string {
  // SSR and the first client paint render fixed/open; no viewport guess.
  return SERVER_SNAPSHOT;
}

export interface SidebarModeState {
  mode: SidebarMode;
  sidebarOpen: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
}

/**
 * Viewport mode ("fixed" | "overlay" | "mobile"), persisted sidebar state for
 * >= 641px, and the three open/close/toggle actions. Mobile is always closed
 * and never touches localStorage (see lib/sidebar-open.ts).
 */
export function useSidebarMode(): SidebarModeState {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const separator = snapshot.indexOf(":");
  const mode = snapshot.slice(0, separator) as SidebarMode;
  const sidebarOpen = snapshot.slice(separator + 1) === "1";

  const setOpen = useCallback((open: boolean) => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mode = observeMode(window);
    if (mode === "mobile") return;
    // Eine bewusste Aktion hebt die Rotations-Sperre des Overlay-Modus auf.
    if (mode === "overlay") overlayQuietAfterMobile = false;
    writeSidebarOpen(window, open);
    notify();
  }, []);

  const openSidebar = useCallback(() => setOpen(true), [setOpen]);
  const closeSidebar = useCallback(() => setOpen(false), [setOpen]);
  const toggleSidebar = useCallback(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mode = observeMode(window);
    if (mode === "mobile") return;
    const currentOpen = mode === "overlay" && overlayQuietAfterMobile
      ? false
      : readSidebarOpen(window);
    if (mode === "overlay") overlayQuietAfterMobile = false;
    writeSidebarOpen(window, !currentOpen);
    notify();
  }, []);

  return { mode, sidebarOpen, openSidebar, closeSidebar, toggleSidebar };
}
