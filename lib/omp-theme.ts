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
 * Atelier v2 palettes (docs/design/2026-12-full-reset/concepts/atelier-v2).
 *
 * `titanium` and `light` are the defaults (`getWebThemeConfig`) and now carry
 * the Atelier values; `noctalia`/`noctalia-light` stay selectable aliases with
 * the same values so an existing setting keeps the new look. `app/globals.css`
 * carries the same token set for the pre-hydration/login paint, and
 * `lib/omp-theme.unit.test.mjs` compares every key/value pair.
 */
const ATELIER_DARK_VARIABLES: Record<string, string> = {
  "--bg": "#1B1916",
  "--bg-panel": "#24211D",
  "--bg-hover": "#2C2722",
  "--bg-selected": "#36302A",
  "--border": "#3B342D",
  "--border-strong": "#574C40",
  "--text": "#EFE7DA",
  "--text-muted": "#AFA292",
  "--text-dim": "#AFA292",
  "--accent": "#E5966A",
  "--accent-fg": "#241F19",
  "--accent-hover": "#F0A778",
  "--accent-text": "#EFAE87",
  "--accent-soft": "#3D2A1E",
  "--accent-softer": "#33241B",
  "--focus": "#F2B78C",
  "--focus-soft": "#4A382A",
  "--user-bg": "#2C2722",
  "--assistant-bg": "#1B1916",
  "--tool-bg": "#24211D",
  "--bg-subtle": "#2C2722",
  "--success": "#AECBA2",
  "--danger": "#F0A29A",
  "--danger-text": "#F0A29A",
  "--warning": "#E8BB73",
  "--git-modified": "#EDC98C",
  "--git-added": "#AECBA2",
  "--git-deleted": "#F0A29A",
  "--git-renamed": "#AFA292",
  "--violet": "#B3C1EE",
  "--omp-md-heading": "#EFAE87",
  "--omp-md-link": "#EFAE87",
  "--omp-md-code": "#EFAE87",
  "--mark-ink": "#574C40",
  "--chip-accent-bg": "#3D2A1E",
  "--chip-accent-ink": "#F2C0A0",
  "--chip-accent-bar": "#E5966A",
  "--chip-sage-bg": "#263024",
  "--chip-sage-ink": "#C6DCBB",
  "--chip-sage-bar": "#AECBA2",
  "--chip-amber-bg": "#362B1A",
  "--chip-amber-ink": "#EDC98C",
  "--chip-amber-bar": "#E8BB73",
  "--chip-indigo-bg": "#272B3B",
  "--chip-indigo-ink": "#CAD4F5",
  "--chip-indigo-bar": "#B3C1EE",
  "--chip-red-bg": "#3B231F",
  "--chip-red-ink": "#F4B4AD",
  "--chip-red-bar": "#F0A29A",
};

const ATELIER_LIGHT_VARIABLES: Record<string, string> = {
  "--bg": "#FAF6EE",
  "--bg-panel": "#FFFDF8",
  "--bg-hover": "#F3EDE2",
  "--bg-selected": "#EAE2D4",
  "--border": "#D8CEBD",
  "--border-strong": "#B3A590",
  "--text": "#241F19",
  "--text-muted": "#6B5F51",
  "--text-dim": "#6B5F51",
  "--accent": "#9E421C",
  "--accent-fg": "#FFFDF8",
  "--accent-hover": "#853515",
  "--accent-text": "#8A3A17",
  "--accent-soft": "#F6E4D6",
  "--accent-softer": "#FBEFE5",
  "--focus": "#1F5C8A",
  "--focus-soft": "#D9E6F0",
  "--user-bg": "#F3EDE2",
  "--assistant-bg": "#FAF6EE",
  "--tool-bg": "#FFFDF8",
  "--bg-subtle": "#F3EDE2",
  "--success": "#45613B",
  "--danger": "#8A322B",
  "--danger-text": "#8A322B",
  "--warning": "#8A5F18",
  "--git-modified": "#69470F",
  "--git-added": "#45613B",
  "--git-deleted": "#93372F",
  "--git-renamed": "#6B5F51",
  "--violet": "#354675",
  "--omp-md-heading": "#853515",
  "--omp-md-link": "#8A3A17",
  "--omp-md-code": "#853515",
  "--mark-ink": "#B3A590",
  "--chip-accent-bg": "#F6E4D6",
  "--chip-accent-ink": "#853515",
  "--chip-accent-bar": "#9E421C",
  "--chip-sage-bg": "#E4EBDD",
  "--chip-sage-ink": "#365030",
  "--chip-sage-bar": "#45613B",
  "--chip-amber-bg": "#F3E7CF",
  "--chip-amber-ink": "#69470F",
  "--chip-amber-bar": "#8A5F18",
  "--chip-indigo-bg": "#E6E9F1",
  "--chip-indigo-ink": "#2C3B66",
  "--chip-indigo-bar": "#354675",
  "--chip-red-bg": "#F6E1DB",
  "--chip-red-ink": "#7C2C25",
  "--chip-red-bar": "#93372F",
};

const APP_THEMES: Record<string, WebThemePalette> = {
  titanium: {
    name: "titanium",
    colorScheme: "dark",
    variables: ATELIER_DARK_VARIABLES,
  },
  light: {
    name: "light",
    colorScheme: "light",
    variables: ATELIER_LIGHT_VARIABLES,
  },
  noctalia: {
    name: "noctalia",
    colorScheme: "dark",
    variables: ATELIER_DARK_VARIABLES,
  },
  "noctalia-light": {
    name: "noctalia-light",
    colorScheme: "light",
    variables: ATELIER_LIGHT_VARIABLES,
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
