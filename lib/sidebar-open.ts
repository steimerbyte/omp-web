export const SIDEBAR_OPEN_STORAGE_KEY = "omp-web:sidebar-open";

const SIDEBAR_DESKTOP_QUERY = "(min-width: 641px)";

export interface SidebarOpenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SidebarOpenWindow {
  matchMedia?: (query: string) => { matches: boolean };
  readonly localStorage?: SidebarOpenStorage;
}

/** Nur ab 641px gibt es einen gespeicherten Zustand. Mobil bleibt die
 *  Seitenleiste ein Drawer und darf localStorage weder lesen noch schreiben. */
function isDesktopViewport(win: SidebarOpenWindow | null | undefined): boolean {
  if (!win || typeof win.matchMedia !== "function") return false;
  try {
    return win.matchMedia(SIDEBAR_DESKTOP_QUERY).matches === true;
  } catch {
    return false;
  }
}

/** Default open: a missing, broken or unreadable value keeps the sidebar open. */
export function readSidebarOpen(win: SidebarOpenWindow | null | undefined): boolean {
  if (!isDesktopViewport(win)) return true;
  try {
    const stored = win?.localStorage?.getItem(SIDEBAR_OPEN_STORAGE_KEY);
    return stored !== "false";
  } catch {
    return true;
  }
}

export function writeSidebarOpen(
  win: SidebarOpenWindow | null | undefined,
  open: boolean,
): void {
  if (!isDesktopViewport(win)) return;
  try {
    win?.localStorage?.setItem(SIDEBAR_OPEN_STORAGE_KEY, open ? "true" : "false");
  } catch {
    // Persistence is best-effort; privacy mode and storage quotas must not break the sidebar.
  }
}
