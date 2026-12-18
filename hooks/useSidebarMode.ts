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

function snapshotFor(win: Window): string {
  const mode = readMode(win);
  const sidebarOpen = mode === "mobile" ? false : readSidebarOpen(win);
  return `${mode}:${sidebarOpen ? "1" : "0"}`;
}

function subscribe(callback: () => void): () => void {
  const supported = typeof window !== "undefined" && typeof window.matchMedia === "function";
  const mediaQueries = supported ? ALL_QUERIES.map((query) => window.matchMedia(query)) : [];
  for (const mediaQuery of mediaQueries) mediaQuery.addEventListener("change", callback);
  if (supported) listeners.add(callback);
  return () => {
    listeners.delete(callback);
    for (const mediaQuery of mediaQueries) mediaQuery.removeEventListener("change", callback);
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
    if (readMode(window) === "mobile") return;
    writeSidebarOpen(window, open);
    notify();
  }, []);

  const openSidebar = useCallback(() => setOpen(true), [setOpen]);
  const closeSidebar = useCallback(() => setOpen(false), [setOpen]);
  const toggleSidebar = useCallback(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    if (readMode(window) === "mobile") return;
    writeSidebarOpen(window, !readSidebarOpen(window));
    notify();
  }, []);

  return { mode, sidebarOpen, openSidebar, closeSidebar, toggleSidebar };
}
