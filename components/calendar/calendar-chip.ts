import { isCalendarColorPreset, normalizeCalendarColor, type CalendarColorPreset } from "@/lib/calendar";

/**
 * Die Farbrolle eines Termins als Paar aus Chip-Flaeche, lesbarer Schrift und
 * Farbkante.
 *
 * Die fuenf Presets kommen aus den Noctalia-Chip-Tokens (`--chip-*`). Damit
 * tragen alle Termine in jedem Theme garantierten AA-Kontrast, auch das
 * dunkle. Eine freie Hex-Farbe hat kein Token; fuer sie bleibt die Mischung
 * aus Terminfarbe und Panel-Flaeche mit `var(--text)` als Schrift.
 */
export interface EventChipPalette {
  background: string;
  ink: string;
  bar: string;
}

const PRESET_PALETTE: Record<CalendarColorPreset, EventChipPalette> = {
  accent: { background: "var(--chip-accent-bg)", ink: "var(--chip-accent-ink)", bar: "var(--chip-accent-bar)" },
  success: { background: "var(--chip-sage-bg)", ink: "var(--chip-sage-ink)", bar: "var(--chip-sage-bar)" },
  warning: { background: "var(--chip-amber-bg)", ink: "var(--chip-amber-ink)", bar: "var(--chip-amber-bar)" },
  violet: { background: "var(--chip-indigo-bg)", ink: "var(--chip-indigo-ink)", bar: "var(--chip-indigo-bar)" },
  danger: { background: "var(--chip-red-bg)", ink: "var(--chip-red-ink)", bar: "var(--chip-red-bar)" },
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
    bar: color,
  };
}
