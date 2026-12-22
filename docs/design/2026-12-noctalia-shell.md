# Noctalia Shell — Theme-Design für omp-web (2026-12-22)

**Entscheidung:** Atelier v2 ist vollständig verworfen (P052-Serif, Terrakotta,
Papierkorn, OpenScale-Klammern, Treppen, Regenbogen-Wafer). Die neue Shell
übernimmt die **aktuell aktive Noctalia-Palette** (`mode="dark"`,
`source="wallpaper"`, `wallpaper_scheme="m3-tonal-spot"`); Light wird aus
demselben Generator als eigenes M3-Rollenpaar erzeugt, nicht invertiert.
Dieses Dokument beschreibt die Designentscheidung; Umsetzung und Messwerte
stehen in `docs/evidence/2026-12-22-noctalia-theme/`.

## Quellen

| Quelle | Stand / Beleg |
|---|---|
| Noctalia-Doku | [Theming](https://docs.noctalia.dev/noctalia/theming/) · [Palette](https://docs.noctalia.dev/noctalia/theming/palette/) (28 Rollen, v2-JSON) · [Templates](https://docs.noctalia.dev/noctalia/theming/templates/) (`hover`/`on_hover` bei Wallpaper-Paletten) · [Appearance](https://docs.noctalia.dev/noctalia/configuration/appearance/) (System-Sans, Radius, Shadow 12 px/0.55) |
| Lokale Noctalia-Konfiguration | `~/.config/noctalia/config.toml`: `[theme] mode="dark"`, `source="wallpaper"`, `wallpaper_scheme="m3-tonal-spot"`; `ui_scale=1.20`; Bar-Radius 12; Capsule-Gruppen `on_secondary`/`on_primary` |
| Wallpaper | `~/Bilder/Wallpapers/laputa-robot-nature-rev19137.png` (aus `~/.local/state/noctalia/settings.toml`, `[wallpaper.last]`) |
| Aktive Palette | `/tmp/noctalia-active.json`, SHA-256 `f7176ede69af52d91f7ab2dda5e225986de4819a19780999d31eca525ed1592b`; Kopie in `after/noctalia-active.json` |
| Erzeugung | `noctalia theme <wallpaper> --scheme m3-tonal-spot --both` (Exit 0, ca. 1,4 s) |
| Lokale Gegenprobe | GTK 3/4, Kitty, Alacritty, Qt5/Qt6, btop, KDE-Farbschema bestätigen `#dcc66e`/`#16130b`/`#e9e2d4`/`#221f17` |
| Stale, nicht verwendet | `/tmp/noctalia-palette.json` (Blaulicht `#a8afff`) und `/tmp/noctalia-gen.json` |

## 28 Noctalia-Rollen → omp-web-Tokens

Alle 28 Rollen stammen aus `palette-tokens.json` (93 Tokens pro Modus; 55
Farb-/Alias-Tokens pro Modus in `lib/omp-theme.ts`: 50 Farbwerte + 5 Aliase).
Abgeleitete, nicht im Noctalia-JSON stehende Tokens sind markiert.

| # | Noctalia-Rolle | Dark | Light | omp-web-Token(s) |
|---|---|---|---|---|
| 1 | `primary` | `#DCC66E` | `#6E5D0E` | `--accent`; `--accent-text` (dark); `--focus` (dark); `--omp-md-link` (light); `--plate`; `--chip-accent-bar` |
| 2 | `on_primary` | `#3A3000` | `#FFFFFF` | `--accent-fg`; `--plate-ink` |
| 3 | `primary_container` | `#544600` | `#FAE287` | `--accent-soft`; `--chip-accent-bg`; `--focus-soft` (light); Basis `--accent-softer` (abgeleitet) |
| 4 | `on_primary_container` | `#FAE287` | `#544600` | `--chip-accent-ink`; `--accent-text` (light); `--accent-hover` (light); `--focus` (light); `--omp-md-heading` (light) |
| 5 | `secondary` | `#D2C6A1` | `#675E40` | `--warning`; `--chip-amber-bar`; `--omp-md-code` (light); `--git-modified` (light) |
| 6 | `on_secondary` | `#373016` | `#FFFFFF` | reserviert für gefüllte Warning-/Amber-Badges (kein Token; 7,72 / 6,46) |
| 7 | `secondary_container` | `#4E462A` | `#EFE2BC` | `--chip-amber-bg` |
| 8 | `on_secondary_container` | `#EFE2BC` | `#4E462A` | `--chip-amber-ink` |
| 9 | `tertiary` | `#AAD0B2` | `#44664E` | `--success`; `--git-added`; `--chip-sage-bar` |
| 10 | `on_tertiary` | `#153722` | `#FFFFFF` | reserviert für gefüllte Success-/Sage-Badges (kein Token; 7,73 / 6,45) |
| 11 | `tertiary_container` | `#2C4E37` | `#C5ECCD` | `--chip-sage-bg`; entspricht Palette-`hover` |
| 12 | `on_tertiary_container` | `#C5ECCD` | `#2C4E37` | `--chip-sage-ink`; entspricht `on_hover` |
| 13 | `error` | `#FFB4AB` | `#BA1A1A` | `--danger`; `--danger-text`; `--git-deleted`; `--chip-red-bar` |
| 14 | `on_error` | `#690005` | `#FFFFFF` | `--on-error` (**neu**) |
| 15 | `error_container` | `#93000A` | `#FFDAD6` | `--chip-red-bg` |
| 16 | `on_error_container` | `#FFDAD6` | `#93000A` | `--chip-red-ink` |
| 17 | `surface` | `#16130B` | `#FFF9EE` | `--bg`; `--assistant-bg` |
| 18 | `on_surface` | `#E9E2D4` | `#1E1B13` | `--text` |
| 19 | `on_surface_variant` | `#CDC6B4` | `#4B4739` | `--text-muted`; `--git-renamed` (dark); Basis `--text-dim` (abgeleitet) |
| 20 | `surface_container_low` | `#1E1B13` | `#FAF3E5` | `--bg-subtle` |
| 21 | `surface_container` | `#221F17` | `#F4EDDF` | `--bg-panel`; `--tool-bg` |
| 22 | `surface_container_high` | `#2D2A21` | `#EEE7DA` | `--bg-hover`; `--user-bg` |
| 23 | `surface_container_highest` | `#38352B` | `#E9E2D4` | `--bg-selected` |
| 24 | `outline_variant` | `#4B4739` | `#CDC6B4` | `--border-strong`; `--mark-ink`; Basis `--border` (abgeleitet) |
| 25 | `shadow` | `#000000` | `#000000` | `--shadow-1`; `--shadow-2`; `--sidebar-popover-shadow` (Alpha/Tint je Modus) |
| 26 | `scrim` | `#000000` | `#000000` | `--scrim`; `--sidebar-scrim` (dark `rgba(0,0,0,.66)`, light warm `rgba(30,27,19,.42)` abgeleitet) |
| 27 | `hover` | `#2C4E37` | `#C5ECCD` | `--chip-sage-bg` (Palette-Hover-Tint; Zeilen-Hover bleibt `--bg-hover`) |
| 28 | `on_hover` | `#C5ECCD` | `#2C4E37` | `--chip-sage-ink` |

Weitere abgeleitete Tokens: `--border` (Mix `outline_variant`/`surface_container`),
`--accent-softer`, `--focus-soft` (dark), `--violet`/`--chip-indigo-*`
(einzige Nicht-Gold/Sage-Familie, `#C9B8F0`/`#5A4A78`), warmer Light-Scrim/Shadow.

## Begründete Abweichungen

- **`--on-error` ist neu:** M3 paart `error` mit `on_error`, nicht mit `surface`.
  Text auf `--danger`-Flächen nutzt künftig `--on-error` (dark 7,72:1, light
  6,46:1). Der bisherige `--bg` auf `--danger` bestand zwar (10,93 / 6,16),
  ist aber semantisch falsch; `--on-error` steht in beiden Paletten und im
  Kontrasttest (`--on-error` auf `--danger` und `--chip-red-bar`).
- **`--text-dim` angehoben:** Die exakten Terminal-Werte (`#969080` / `#7C7767`)
  verfehlen AA auf `--bg-selected` (dark 3,85:1); gewählt sind `#A8A290` dark
  (bg 7,27, panel 6,45, hover 5,62, selected 4,81) und `#625C4C` light (bg 6,35,
  panel 5,71, hover 5,41, selected 5,17). Die Hierarchie text > muted > dim
  bleibt auf allen Flächen erhalten.
- **Accent-Hover-Richtung:** dark wird heller (`#DCC66E → #F4D657`, Luminanz
  0,5673 → 0,6801), light dunkler (`#6E5D0E → #544600`, 0,1118 → 0,0627);
  `--accent-fg` erreicht auf `accent`/`accent-hover` 7,70/9,11 bzw. 6,49/9,32.
- **Chips:** fünf Familien mit `bg`/`ink`/`bar`:
  accent `#544600/#FAE287/#DCC66E` · sage `#2C4E37/#C5ECCD/#AAD0B2` ·
  amber `#4E462A/#EFE2BC/#D2C6A1` · indigo `#34304A/#D8D0FF/#C9B8F0` ·
  red `#93000A/#FFDAD6/#FFB4AB` (dark); light accent `#FAE287/#544600/#6E5D0E` ·
  sage `#C5ECCD/#2C4E37/#44664E` · amber `#EFE2BC/#4E462A/#675E40` ·
  indigo `#E8E2F5/#38305A/#5A4A78` · red `#FFDAD6/#93000A/#BA1A1A`.
  Ink-auf-Bg: dark 7,22–8,63, light 7,22–9,56.
- **Markdown:** heading `#F4D657/#544600`, link `#DCC66E/#6E5D0E`, code
  `#E6D7A3/#675E40`.
- **Git:** modified `#E6D7A3/#675E40`, added `#AAD0B2/#44664E`, deleted
  `#FFB4AB/#BA1A1A`, renamed `#CDC6B4/#625C4C`.
- **Fokus:** Ring 2 px `--focus` (`#F4D657/#544600`) + 4-px-Halo
  `--focus-soft` (`#3B330C/#FAE287`) in `@layer base`; Kontrast 8,77:1 dark /
  7,23:1 light. `::selection` nutzt `--accent` auf `--accent-fg`.

## Typografie, Radien, Bewegung

- **Typografie:** `--font-body` und `--font-display` = `"Inter", "Adwaita Sans",
  "Noto Sans", system-ui, sans-serif`; Display 600, `letter-spacing: -0.01em`,
  Login-/Recover-Titel 36 px (mobil 28 px). `--font-mono` bleibt Geist Mono.
  P052/`--font-serif` und Stack Sans Notch entfallen; Skala bleibt
  11/13/14/16/20 px (Root 14 px, kein globales `ui_scale`).
- **Radien/Elevation:** `--radius-control: 12px`, `--radius-panel: 16px`,
  Pills/Capsules `999px`, Avatare/Dots `50%`, Bottom-Sheets `20px 20px 0 0`.
  Tonale Flächen statt dekorativer 1-px-Rahmen; `--shadow-1` für Karten,
  `--shadow-2` für Popover/Dialoge.
- **Motion (CSS = `components/motion/animations.ts`):**

| Token | Wert | Token | Wert |
|---|---|---|---|
| `--duration-hover` | 120 ms | `--duration-enter` | 180 ms |
| `--duration-enter-panel` | 220 ms | `--duration-exit` | 140 ms |
| `--duration-alert` | 220 ms | `--duration-sidebar-hover` | 120 ms |
| `--duration-sidebar-enter` | 220 ms | `--duration-sidebar-exit` | 140 ms |
| `--duration-sidebar-instant` | 0 s | `SPRING_PRESS` | Dauer 0,16 / Bounce 0,22 |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | `--ease-emphasized` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | `--ease-instrument` | `cubic-bezier(0.16, 1, 0.3, 1)` |

## Namen, Cache und Grenzen des Umbaus

- **Defaults und Aliase:** `titanium` (dark) und `light` (light) bleiben die
  Defaults in `getWebThemeConfig`; `noctalia`/`noctalia-light` zeigen auf
  dieselben beiden Palettenobjekte. Keine Settings-Migration.
- **Cache:** `THEME_CONFIG_VERSION = 3` in `hooks/useTheme.ts` und im
  SSR-Bootstrap in `app/layout.tsx`; versionlose und v2-Caches malen nicht
  mehr, Fallback `#16130B`/`#FFF9EE`. `manifest.ts`/`themeColor` nutzen
  `#16130B`. Terminal-Farben folgen den exportierten Noctalia-Rollen.
- **Entfernt:** Papierkorn (`body::after`), Crosshair, Corner-Ticks,
  Treppen-`clip-path`, Regenbogen-/iriserender Wafer (jetzt Token-Gold/Sage),
  π-Chat-Wasserzeichen (`.chat-session-column::before`), 3-px-Akzentklammern,
  `//`-Eyebrow-Glyphen, P052/`--font-serif`, Stack Sans Notch, Quadrat-Ecken
  (`border-radius: 0`), `.atelier-*` → `.omp-*`, Modul-Rename
  `AtelierSidebarExplorer.module.css` → `SidebarExplorer.module.css`.
- **Unverändert:** Layout, Informationsarchitektur und Abläufe; Rail 72 px und
  64-px-Buttons; mobile Topbar 89 px; explizite 44-px-Touchziele (Tailwind
  `min-h-11` wäre bei 14-px-Root nur 38,5 px); Kalender-Wafer-Vertrag
  `[data-cal-today]`/`.cal-wafer`/`data-cal-wafer` inkl. Zentrierung auf heute;
  Login-Scanline; `.dot-field` mit `--dither-dot: none`/`--dither-tile: 4px 4px`;
  importierte omp-Paletten überschreiben weiterhin inline (`applyOmpPalette`);
  Fallback-Mapper und `DEFAULT_THEME_PALETTE_FIXES` bleiben; keine
  Backend-/API-/Auth-Änderung. Historische Design-Dokumente unter
  `docs/design/` bleiben als Historie unangetastet.
