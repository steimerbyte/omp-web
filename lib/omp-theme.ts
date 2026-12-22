import {
  getAvailableThemes,
  getResolvedThemeColors,
  getThemeExportColors,
  isLightTheme,
} from "@oh-my-pi/pi-tui/theme";
import { cfgThemeDark, cfgThemeLight } from "@oh-my-pi/pi-coding-agent/modes/settings";
import type { Settings } from "@oh-my-pi/pi-coding-agent";
import type { WebThemeConfig, WebThemePalette } from "@/lib/settings-api";

function firstColor(...values: Array<string | undefined>): string {
  return values.find((value) => typeof value === "string" && value.length > 0) ?? "transparent";
}

type Rgb = [red: number, green: number, blue: number];

function parseHex(value: string): Rgb | null {
  const match = /^#([0-9a-f]{6})$/i.exec(value);
  if (!match) return null;
  const hex = match[1];
  return [Number.parseInt(hex.slice(0, 2), 16), Number.parseInt(hex.slice(2, 4), 16), Number.parseInt(hex.slice(4, 6), 16)];
}

function mixHex(from: string, to: string, amount: number): string {
  const fromRgb = parseHex(from);
  const toRgb = parseHex(to);
  if (!fromRgb || !toRgb) return from;
  const mixed = fromRgb.map((channel, index) => Math.round(channel + (toRgb[index] - channel) * amount));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function relativeLuminance(value: string): number | null {
  const rgb = parseHex(value);
  if (!rgb) return null;
  const [red, green, blue] = rgb.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string): number | null {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  if (foregroundLuminance === null || backgroundLuminance === null) return null;
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function ensureContrast(color: string, target: string, backgrounds: string[], minimum: number): string {
  const hasContrast = (candidate: string) => backgrounds.every((background) => {
    const ratio = contrastRatio(candidate, background);
    return ratio === null || ratio >= minimum;
  });
  if (hasContrast(color)) return color;
  if (!hasContrast(target)) return target;

  let low = 0;
  let high = 1;
  for (let index = 0; index < 12; index += 1) {
    const midpoint = (low + high) / 2;
    if (hasContrast(mixHex(color, target, midpoint))) high = midpoint;
    else low = midpoint;
  }
  return mixHex(color, target, high);
}

/**
 * Contrast repairs for the two default omp palettes (`titanium` dark and
 * `light` light), measured at 360–430 px in the mobile audit.
 *
 * - `titanium`: the upstream selection blue `#0082b3` held `--text` at 3.45:1
 *   and `--text-muted` at 1.71:1; `--text-dim` on `--bg-subtle` (`#2a3038`)
 *   was 3.78:1 and `--danger` there 3.99:1. The selection keeps hue 196° at
 *   14 % lightness, muted/dim are lifted to keep their hierarchy, and danger
 *   moves to 69 % lightness.
 * - `light`: `--bg-hover` came from `borderMuted` (`#b0b0b0`, muted text
 *   2.94:1); muted/dim fell below AA on `--bg-selected` (`#d0d0e0`,
 *   4.19/3.50:1) and dim on `--user-bg`/`--tool-bg` (4.35/4.37:1); accent
 *   `#5a8080` on `--bg-subtle` (`#fffae6`) was 4.15:1 (calendar event times)
 *   and warning/success/danger were 4.33:1 or lower on the panel. Only
 *   lightness changes; hue and saturation stay the same.
 *
 * `lib/omp-theme.unit.test.mjs` measures every pair on every surface, so the
 * palette cannot regress behind these fixes.
 */
const DEFAULT_THEME_PALETTE_FIXES: Record<string, Record<string, string>> = {
  titanium: {
    "--bg-selected": "#003447",
    "--text-muted": "#a7aebb",
    "--text-dim": "#959ba7",
    "--danger": "#ff6370",
  },
  light: {
    "--bg-hover": "#e4e4e4",
    "--text-muted": "#4f4f4f",
    "--text-dim": "#585858",
    "--accent": "#3f5a5a",
    "--success": "#496e49",
    "--danger": "#9b4d4d",
    "--warning": "#7f5f1f",
    "--omp-md-heading": "#7f5f1f",
    "--omp-md-link": "#3d5b7a",
    "--omp-md-code": "#3f5a5a",
  },
};

/**
 * Noctalia Shell palettes (m3-tonal-spot, light + dark).
 *
 * The `--nt-*` roles are the exact Noctalia palette roles (lib/ui/palette.h)
 * and the source of truth for the new button/control surfaces. Every legacy
 * omp token below is a flat alias of one of them, except `--text-dim`,
 * `--accent-hover`, `--accent-softer`, `--violet` and the `--chip-*` palette,
 * which keep their existing legacy values. `--accent-hover` is a legacy omp
 * token only — it is not the Noctalia button hover (`--nt-hover` /
 * `--nt-on-hover` are).
 *
 * `titanium` and `light` are the defaults (`getWebThemeConfig`) and carry the
 * Noctalia values; `noctalia`/`noctalia-light` stay selectable aliases with
 * the same values so an existing setting keeps the new look. `app/globals.css`
 * carries the same token set for the pre-hydration/login paint, and
 * `lib/omp-theme.unit.test.mjs` compares every key/value pair.
 */
const NOCTALIA_DARK_VARIABLES: Record<string, string> = {
  /* 28 Noctalia palette roles — exact source values, never var() aliases. */
  "--nt-primary": "#DCC66E",
  "--nt-on-primary": "#3A3000",
  "--nt-primary-container": "#544600",
  "--nt-on-primary-container": "#FAE287",
  "--nt-secondary": "#D2C6A1",
  "--nt-on-secondary": "#373016",
  "--nt-secondary-container": "#4E462A",
  "--nt-on-secondary-container": "#EFE2BC",
  "--nt-tertiary": "#AAD0B2",
  "--nt-on-tertiary": "#153722",
  "--nt-tertiary-container": "#2C4E37",
  "--nt-on-tertiary-container": "#C5ECCD",
  "--nt-error": "#FFB4AB",
  "--nt-on-error": "#690005",
  "--nt-error-container": "#93000A",
  "--nt-on-error-container": "#FFDAD6",
  "--nt-surface": "#16130B",
  "--nt-on-surface": "#E9E2D4",
  "--nt-on-surface-variant": "#CDC6B4",
  "--nt-surface-container-low": "#1E1B13",
  "--nt-surface-container": "#221F17",
  "--nt-surface-container-high": "#2D2A21",
  "--nt-surface-container-highest": "#38352B",
  "--nt-outline-variant": "#4B4739",
  "--nt-outline": "#969080",
  "--nt-shadow": "#000000",
  "--nt-scrim": "#000000",
  "--nt-hover": "#2C4E37",
  "--nt-on-hover": "#C5ECCD",
  /* Legacy omp aliases (flat hex mirrors app/globals.css). */
  "--bg": "#16130B",
  "--bg-panel": "#221F17",
  "--bg-hover": "#2D2A21",
  "--bg-selected": "#38352B",
  "--border": "#4B4739",
  "--border-strong": "#969080",
  "--text": "#E9E2D4",
  "--text-muted": "#CDC6B4",
  "--text-dim": "#A8A290",
  "--accent": "#DCC66E",
  "--accent-fg": "#3A3000",
  /* Legacy only: never used by .os-btn* hover (Noctalia uses --nt-hover). */
  "--accent-hover": "#F4D657",
  "--accent-text": "#FAE287",
  "--accent-soft": "#544600",
  "--accent-softer": "#2F2911",
  "--focus": "#D2C6A1",
  "--focus-soft": "#4E462A",
  "--user-bg": "#2D2A21",
  "--assistant-bg": "#16130B",
  "--tool-bg": "#221F17",
  "--bg-subtle": "#1E1B13",
  "--success": "#AAD0B2",
  "--danger": "#FFB4AB",
  "--danger-text": "#FFB4AB",
  "--on-error": "#690005",
  "--warning": "#D2C6A1",
  "--git-modified": "#D2C6A1",
  "--git-added": "#AAD0B2",
  "--git-deleted": "#FFB4AB",
  "--git-renamed": "#CDC6B4",
  "--violet": "#C9B8F0",
  "--omp-md-heading": "#DCC66E",
  "--omp-md-link": "#DCC66E",
  "--omp-md-code": "#D2C6A1",
  "--mark-ink": "#4B4739",
  "--mark-cross": "var(--mark-ink)",
  "--mark-tick": "var(--mark-ink)",
  "--plate": "var(--nt-primary)",
  "--plate-ink": "var(--nt-on-primary)",
  "--plate-hover": "var(--nt-hover)",
  "--chip-accent-bg": "#544600",
  "--chip-accent-ink": "#FAE287",
  "--chip-accent-bar": "#DCC66E",
  "--chip-sage-bg": "#2C4E37",
  "--chip-sage-ink": "#C5ECCD",
  "--chip-sage-bar": "#AAD0B2",
  "--chip-amber-bg": "#4E462A",
  "--chip-amber-ink": "#EFE2BC",
  "--chip-amber-bar": "#D2C6A1",
  "--chip-indigo-bg": "#34304A",
  "--chip-indigo-ink": "#D8D0FF",
  "--chip-indigo-bar": "#C9B8F0",
  "--chip-red-bg": "#93000A",
  "--chip-red-ink": "#FFDAD6",
  "--chip-red-bar": "#FFB4AB",
};

const NOCTALIA_LIGHT_VARIABLES: Record<string, string> = {
  /* 28 Noctalia palette roles — exact source values, never var() aliases. */
  "--nt-primary": "#6E5D0E",
  "--nt-on-primary": "#FFFFFF",
  "--nt-primary-container": "#FAE287",
  "--nt-on-primary-container": "#544600",
  "--nt-secondary": "#675E40",
  "--nt-on-secondary": "#FFFFFF",
  "--nt-secondary-container": "#EFE2BC",
  "--nt-on-secondary-container": "#4E462A",
  "--nt-tertiary": "#44664E",
  "--nt-on-tertiary": "#FFFFFF",
  "--nt-tertiary-container": "#C5ECCD",
  "--nt-on-tertiary-container": "#2C4E37",
  "--nt-error": "#BA1A1A",
  "--nt-on-error": "#FFFFFF",
  "--nt-error-container": "#FFDAD6",
  "--nt-on-error-container": "#93000A",
  "--nt-surface": "#FFF9EE",
  "--nt-on-surface": "#1E1B13",
  "--nt-on-surface-variant": "#4B4739",
  "--nt-surface-container-low": "#FAF3E5",
  "--nt-surface-container": "#F4EDDF",
  "--nt-surface-container-high": "#EEE7DA",
  "--nt-surface-container-highest": "#E9E2D4",
  "--nt-outline-variant": "#CDC6B4",
  "--nt-outline": "#7C7767",
  "--nt-shadow": "#000000",
  "--nt-scrim": "#000000",
  "--nt-hover": "#C5ECCD",
  "--nt-on-hover": "#2C4E37",
  /* Legacy omp aliases (flat hex mirrors app/globals.css). */
  "--bg": "#FFF9EE",
  "--bg-panel": "#F4EDDF",
  "--bg-hover": "#EEE7DA",
  "--bg-selected": "#E9E2D4",
  "--border": "#CDC6B4",
  "--border-strong": "#7C7767",
  "--text": "#1E1B13",
  "--text-muted": "#4B4739",
  "--text-dim": "#625C4C",
  "--accent": "#6E5D0E",
  "--accent-fg": "#FFFFFF",
  /* Legacy only: never used by .os-btn* hover (Noctalia uses --nt-hover). */
  "--accent-hover": "#544600",
  "--accent-text": "#544600",
  "--accent-soft": "#FAE287",
  "--accent-softer": "#FDF1CA",
  "--focus": "#675E40",
  "--focus-soft": "#EFE2BC",
  "--user-bg": "#EEE7DA",
  "--assistant-bg": "#FFF9EE",
  "--tool-bg": "#F4EDDF",
  "--bg-subtle": "#FAF3E5",
  "--success": "#44664E",
  "--danger": "#BA1A1A",
  "--danger-text": "#BA1A1A",
  "--on-error": "#FFFFFF",
  "--warning": "#675E40",
  "--git-modified": "#675E40",
  "--git-added": "#44664E",
  "--git-deleted": "#BA1A1A",
  "--git-renamed": "#4B4739",
  "--violet": "#5A4A78",
  "--omp-md-heading": "#6E5D0E",
  "--omp-md-link": "#6E5D0E",
  "--omp-md-code": "#675E40",
  "--mark-ink": "#CDC6B4",
  "--mark-cross": "var(--mark-ink)",
  "--mark-tick": "var(--mark-ink)",
  "--plate": "var(--nt-primary)",
  "--plate-ink": "var(--nt-on-primary)",
  "--plate-hover": "var(--nt-hover)",
  "--chip-accent-bg": "#FAE287",
  "--chip-accent-ink": "#544600",
  "--chip-accent-bar": "#6E5D0E",
  "--chip-sage-bg": "#C5ECCD",
  "--chip-sage-ink": "#2C4E37",
  "--chip-sage-bar": "#44664E",
  "--chip-amber-bg": "#EFE2BC",
  "--chip-amber-ink": "#4E462A",
  "--chip-amber-bar": "#675E40",
  "--chip-indigo-bg": "#E8E2F5",
  "--chip-indigo-ink": "#38305A",
  "--chip-indigo-bar": "#5A4A78",
  "--chip-red-bg": "#FFDAD6",
  "--chip-red-ink": "#93000A",
  "--chip-red-bar": "#BA1A1A",
};

function pickOnColor(background: string, colorScheme: "dark" | "light"): string {
  const white = contrastRatio("#FFFFFF", background);
  const black = contrastRatio("#000000", background);
  if (white === null || black === null) return colorScheme === "light" ? "#FFFFFF" : "#111111";
  return white >= black ? "#FFFFFF" : "#000000";
}

/**
 * Derive the 28 Noctalia role tokens for an imported omp palette. The legacy
 * omp variables are its only source of truth (`pageBg`, `panelBg`, `text`,
 * `accent`, `danger`, `success`, `warning`, …); deriving the roles here keeps
 * `.os-btn*` / `.os-input` on the imported palette instead of falling back to
 * the Noctalia gold. Every ink/container pair is contrast-repaired.
 */
function deriveNoctaliaRoles(
  variables: Record<string, string>,
  colorScheme: "dark" | "light",
): Record<string, string> {
  const surface = variables["--bg"];
  const surfaceLow = variables["--bg-subtle"];
  const surfaceContainer = variables["--bg-panel"];
  const surfaceHigh = variables["--bg-hover"];
  const surfaceHighest = variables["--bg-selected"];
  const onSurface = variables["--text"];
  const onSurfaceVariant = variables["--text-muted"];
  const primary = variables["--accent"];
  const secondary = variables["--warning"];
  const tertiary = variables["--success"];
  const error = variables["--danger"];
  const outlineVariant = variables["--border"];
  const outline = ensureContrast(outlineVariant, onSurfaceVariant, [surface, surfaceContainer], 3);
  const primaryContainer = mixHex(primary, surfaceContainer, 0.78);
  const secondaryContainer = mixHex(secondary, surfaceContainer, 0.78);
  const tertiaryContainer = mixHex(tertiary, surfaceContainer, 0.78);
  const errorContainer = mixHex(error, surfaceContainer, 0.85);
  const hover = surfaceHighest;
  const hoverInk = colorScheme === "light" ? "#000000" : "#FFFFFF";
  return {
    "--nt-primary": primary,
    "--nt-on-primary": pickOnColor(primary, colorScheme),
    "--nt-primary-container": primaryContainer,
    "--nt-on-primary-container": ensureContrast(primary, onSurface, [primaryContainer], 4.5),
    "--nt-secondary": secondary,
    "--nt-on-secondary": pickOnColor(secondary, colorScheme),
    "--nt-secondary-container": secondaryContainer,
    "--nt-on-secondary-container": ensureContrast(secondary, onSurface, [secondaryContainer], 4.5),
    "--nt-tertiary": tertiary,
    "--nt-on-tertiary": pickOnColor(tertiary, colorScheme),
    "--nt-tertiary-container": tertiaryContainer,
    "--nt-on-tertiary-container": ensureContrast(tertiary, onSurface, [tertiaryContainer], 4.5),
    "--nt-error": error,
    "--nt-on-error": pickOnColor(error, colorScheme),
    "--nt-error-container": errorContainer,
    "--nt-on-error-container": ensureContrast(error, onSurface, [errorContainer], 4.5),
    "--nt-surface": surface,
    "--nt-on-surface": onSurface,
    "--nt-on-surface-variant": onSurfaceVariant,
    "--nt-surface-container-low": surfaceLow,
    "--nt-surface-container": surfaceContainer,
    "--nt-surface-container-high": surfaceHigh,
    "--nt-surface-container-highest": surfaceHighest,
    "--nt-outline-variant": outlineVariant,
    "--nt-outline": outline,
    "--nt-shadow": "#000000",
    "--nt-scrim": "#000000",
    "--nt-hover": hover,
    "--nt-on-hover": ensureContrast(onSurface, hoverInk, [hover], 4.5),
  };
}

const APP_THEMES: Record<string, WebThemePalette> = {
  titanium: {
    name: "titanium",
    colorScheme: "dark",
    variables: NOCTALIA_DARK_VARIABLES,
  },
  light: {
    name: "light",
    colorScheme: "light",
    variables: NOCTALIA_LIGHT_VARIABLES,
  },
  noctalia: {
    name: "noctalia",
    colorScheme: "dark",
    variables: NOCTALIA_DARK_VARIABLES,
  },
  "noctalia-light": {
    name: "noctalia-light",
    colorScheme: "light",
    variables: NOCTALIA_LIGHT_VARIABLES,
  },
};

export async function getWebThemePalette(name: string): Promise<WebThemePalette> {
  const appTheme = APP_THEMES[name];
  if (appTheme) return appTheme;
  const [colors, exported] = await Promise.all([
    getResolvedThemeColors(name),
    getThemeExportColors(name),
  ]);
  const colorScheme = isLightTheme(name) ? "light" : "dark";
  const pageBg = firstColor(exported.pageBg, colors.userMessageBg, colorScheme === "light" ? "#ffffff" : "#111318");
  const panelBg = firstColor(exported.cardBg, colors.statusLineBg, colors.toolPendingBg, pageBg);
  const hoverBg = firstColor(colors.borderMuted, colors.border, panelBg);
  const selectedBg = firstColor(colors.selectedBg, colors.borderAccent, hoverBg);
  const text = firstColor(colors.text, colorScheme === "light" ? "#17191d" : "#e5e7eb");
  const rawMuted = firstColor(colors.muted, text);
  const rawDim = firstColor(colors.dim, rawMuted);
  const muted = ensureContrast(rawMuted, text, [pageBg, panelBg], 6);
  const dim = ensureContrast(rawDim, text, [pageBg, panelBg], 5);
  const accent = firstColor(colors.accent, colors.borderAccent, text);

  const variables: Record<string, string> = {
    "--bg": pageBg,
    "--bg-panel": panelBg,
    "--bg-hover": hoverBg,
    "--bg-selected": selectedBg,
    "--border": firstColor(colors.borderMuted, colors.border, hoverBg),
    "--text": text,
    "--text-muted": muted,
    "--text-dim": dim,
    "--accent": accent,
    "--accent-hover": mixHex(accent, text, 0.16),
    "--user-bg": firstColor(colors.userMessageBg, panelBg),
    "--assistant-bg": pageBg,
    "--tool-bg": firstColor(colors.toolPendingBg, panelBg),
    "--bg-subtle": firstColor(exported.infoBg, colors.customMessageBg, hoverBg),
    "--success": firstColor(colors.success, colors.toolDiffAdded, accent),
    "--danger": firstColor(colors.error, colors.toolDiffRemoved, "#dc2626"),
    "--warning": firstColor(colors.warning, "#d97706"),
    "--omp-md-heading": firstColor(colors.mdHeading, accent),
    "--omp-md-link": firstColor(colors.mdLink, accent),
    "--omp-md-code": firstColor(colors.mdCode, colors.syntaxString, accent),
  };
  const fixes = DEFAULT_THEME_PALETTE_FIXES[name];
  if (fixes) {
    Object.assign(variables, fixes);
    if (fixes["--accent"]) {
      variables["--accent-hover"] = mixHex(fixes["--accent"], variables["--text"], 0.16);
    }
  }
  Object.assign(variables, deriveNoctaliaRoles(variables, colorScheme));

  return { name, colorScheme, variables };
}

export async function getWebThemeConfig(settings: Settings): Promise<WebThemeConfig> {
  const dark = cfgThemeDark.get(settings) ?? "titanium";
  const light = cfgThemeLight.get(settings) ?? "light";
  const [darkPalette, lightPalette] = await Promise.all([
    getWebThemePalette(dark),
    getWebThemePalette(light),
  ]);
  return {
    names: { dark, light },
    palettes: { dark: darkPalette, light: lightPalette },
  };
}

export async function getAvailableWebThemes(): Promise<Array<{ name: string; colorScheme: "dark" | "light" }>> {
  const names = await getAvailableThemes();
  return [
    ...Object.values(APP_THEMES).map((theme) => ({ name: theme.name, colorScheme: theme.colorScheme })),
    ...names
      .filter((name) => !(name in APP_THEMES))
      .map((name) => ({ name, colorScheme: isLightTheme(name) ? "light" as const : "dark" as const })),
  ];
}
