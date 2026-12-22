import type { CSSProperties } from "react";
import { isCalendarColorPreset, normalizeCalendarColor, type CalendarColorPreset } from "@/lib/calendar";

/**
 * Die Farbrolle eines Termins als Paar aus Chip-Flaeche, lesbarer Schrift und
 * Farbmarke.
 *
 * Die fuenf Presets kommen aus den Noctalia-Chip-Tokens (`--chip-*`). Damit
 * tragen alle Termine in jedem Theme garantierten AA-Kontrast, auch das
 * dunkle. Eine freie Hex-Farbe hat kein Token; fuer sie bleibt die Mischung
 * aus Terminfarbe und Panel-Flaeche mit `var(--text)` als Schrift. Die volle
 * Terminfarbe traegt die Farbmarke (Punkt) am Zeilenanfang.
 */
export interface EventChipPalette {
  background: string;
  ink: string;
  /** Die volle Terminfarbe der Marke — bei Hex-Farben der gespeicherte Wert. */
  marker: string;
}

const PRESET_PALETTE: Record<CalendarColorPreset, EventChipPalette> = {
  accent: { background: "var(--chip-accent-bg)", ink: "var(--chip-accent-ink)", marker: "var(--chip-accent-bar)" },
  success: { background: "var(--chip-sage-bg)", ink: "var(--chip-sage-ink)", marker: "var(--chip-sage-bar)" },
  warning: { background: "var(--chip-amber-bg)", ink: "var(--chip-amber-ink)", marker: "var(--chip-amber-bar)" },
  violet: { background: "var(--chip-indigo-bg)", ink: "var(--chip-indigo-ink)", marker: "var(--chip-indigo-bar)" },
  danger: { background: "var(--chip-red-bg)", ink: "var(--chip-red-ink)", marker: "var(--chip-red-bar)" },
};

export function eventChipPalette(event: { color?: unknown }): EventChipPalette {
  const color = normalizeCalendarColor(event?.color);
  // Ohne (gueltige) Farbe gilt das Standard-Preset — dasselbe wie in
  // `resolveEventColor`, nicht die Mischung auf `var(--accent)`.
  if (color === undefined) return PRESET_PALETTE.accent;
  if (isCalendarColorPreset(color)) return PRESET_PALETTE[color];
  return {
    background: `color-mix(in srgb, ${color} 14%, var(--bg-panel))`,
    ink: "var(--text)",
    marker: color,
  };
}

/**
 * Die Farbscheibe eines Termins in Monats-Chip, Zeitblock, Agenda und
 * Tagesuebersicht.
 *
 * Der neutrale Ring (`--text-dim`) haelt auch extreme Hex-Werte wie `#000000`
 * im dunklen und `#f0f8ff` im hellen Theme sichtbar, ohne die Terminfarbe zu
 * ersetzen: die Flaeche bleibt exakt der gespeicherte Wert. Die frueher
 * benutzte linke Farbkante ist entfernt, weil sie an der abgerundeten Pille
 * wie eine offene Klammer wirkte.
 */
export function eventColorMarkerStyle(palette: EventChipPalette, size = 8): CSSProperties {
  return {
    width: size,
    height: size,
    boxSizing: "border-box",
    borderRadius: "50%",
    background: palette.marker,
    border: "1px solid var(--text-dim)",
    flexShrink: 0,
  };
}
