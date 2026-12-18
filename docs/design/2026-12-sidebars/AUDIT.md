# Audit: Die beiden linken Seitenleisten (AppRail, SessionSidebar, Shell-Wechselwirkung)

Stand: **2026-12-18**. Auftrag: Owner-Entscheid zum Redesign der beiden linken
Seitenleisten (Designphase, kein Produktionscode). Grundlage: Quelltext aus dem
Arbeitsbaum `/home/steimerbyte/workspace/omp-web-steimerbyte`; **keine
Browser-Messung**, keine Builds, keine Tests ausgeführt. Alle Zahlen sind
Code-Werte (CSS/TSX) oder mit `[berechnet]` markierte Ableitungen daraus; wo
etwas nur aus dem Code folgt und nicht im Browser geprüft ist, steht `[unklar]`.
Die vollständige Komponenten-, Aktions-, Zustands-, Token- und Testliste steht
in [`INVENTORY.md`](INVENTORY.md); die Designvorgaben in [`BRIEF.md`](BRIEF.md).

Basisdokumente (nicht bindend, als Vergleich):
`docs/design/2026-12-nav/NAV-DESIGN.md` (2026-12-09, Design only),
`docs/design/2026-12-nav/BRIEF.md`, `docs/design/2026-12-nav/gen/DECISIONS.md`,
`docs/design/2026-12-openscale/DESIGN.md` (2026-12-09),
`docs/design/2026-12-nav/NAV-DESIGN.md:1-2` (Stand/Phase),
`docs/known-findings.md`, `docs/spec.md`.

## 1. Ist-Struktur

Die linke Seite besteht aus **zwei** eigenständigen Leisten plus Shell-Rahmen:

1. **AppRail** (`components/AppRail.tsx`): 48 px breite, nicht skalierbare
   Icon-Leiste **außerhalb** der resizbaren `Group` (`AppShell.tsx:1396-1408`,
   `globals.css:1709-1721`). Sie hat zwei Varianten derselben Komponente:
   - `variant="desktop"`: neben der `Group`, ≥ 641 px sichtbar
     (`AppShell.tsx:1398-1408`; `globals.css:1633-1635`, `1768-1771`).
   - `variant="drawer"`: **innerhalb** des Sidebar-Panels als erstes Kind von
     `sidebarContent` (`AppShell.tsx:1314-1326`), auf ≤ 640 px eine waagerechte
     44-px-Zeile mit `overflow-x: auto` (`globals.css:1765-1793`); auf ≥ 641 px
     `display: none` (`globals.css:1765-1767`).
2. **SessionSidebar** (`components/SessionSidebar.tsx`): innerhalb des
   resizbaren `Panel id="session-sidebar"` (`AppShell.tsx:1424-1469`), Inhalt
   `sidebarContent` (`AppShell.tsx:1314-1350`): AppRail (Drawer) →
   `SessionSidebar` → `OmpUpdateIndicator` in einem 8-px-Rand-Wrapper
   (`AppShell.tsx:1347-1349`). `SessionSidebar` ist eine Spalte
   (`height:100%; overflow-y:auto`, `SessionSidebar.tsx:1173`) mit:
   `DirectoryPicker` (nur bei Klick auf „Add project"), `BotsSection`
   (`SessionSidebar.tsx:1187-1193`), PROJECTS-Header + Refresh/Add
   (`1195-1292`), Suchfeld (`1293-1334`), Content-Suche-Block (`1336-1437`),
   virtualisierte Projekt-/Session-Liste (`1439-2039`), Archived-Sessions
   (`2041-2046`, `2173-2292`), FileExplorer-Pane (`2048-2137`), Running-Footer
   (`2138-2168`).
3. **Shell-Rahmen** (`components/AppShell.tsx`): Outer-Flexzeile
   (`1367-1375`) mit Backdrop (`1377-1394`), Desktop-Rail (`1398-1408`),
   `Group id="app-shell-split"` (`1413-1422`) mit Panel `session-sidebar`
   (`1424-1469`), Sidebar-`Separator` (`1476-1491`), Panel `chat` (`1494-1500`),
   File-Panel + eigener Separator (`2396-2414`, `2381-2395`).
4. **Mobile-Navigation**: `MobileNavGrid` (`components/MobileNavGrid.tsx`) wird
   nur bei `isMobile && mobileNavOpen` im Chat-Panel gerendert
   (`AppShell.tsx:2191-2201`) und ist auf ≥ 641 px `display: none`
   (`globals.css:2653-2655`). Auf ≤ 640 px ist sie ein 3-spaltiges Raster
   (`globals.css:2657-2665`). Die mobile Topbar hat **zwei** eigene 36-px-Knöpfe:
   Grid-Toggle (`AppShell.tsx:1533-1568`) und Sidebar-Öffner
   (`AppShell.tsx:1571-1593`), beide `order: -2` und
   `TOP_BAR_ICON_BUTTON_SIZE = 36` (`AppShell.tsx:87`).
5. **Explorer-Fenster**: `FileExplorerWindow` wird als Radix-`Dialog` mit
   `layer={1300}` aus dem Sidebar-Explorer heraus geportalt
   (`FileExplorer.tsx:1004-1015`, `3653-3665`); `onPopupOpenChange` meldet
   seinen Zustand an `AppShell` (`FileExplorer.tsx:2884-2893`,
   `AppShell.tsx:295-302`), das beide Resizer dann ausblendet/deaktiviert
   (`AppShell.tsx:1479-1481`, `2381-2383`; `globals.css:1584-1587`).

**Abweichung zur Doku:** `NAV-DESIGN.md:13-17` und `BRIEF.md:21-25` beschreiben
die Rail korrekt (48 px, Buttons 36×36, darunter 44-px-Drawer-Zeile), nennen
die Sidebar aber **300 px** und „Breakpoints 640/480/380" (`NAV-DESIGN.md:17,
20-21`; `BRIEF.md:25-30`). Der Code setzt `SIDEBAR_DEFAULT_WIDTH = 260`,
`SIDEBAR_MIN_WIDTH = 180`, `SIDEBAR_MAX_WIDTH = 480`
(`lib/panel-layout.ts:22-24`). Die 300 px existieren nur als Overlay-Breite im
Portrait-Media-Query (`globals.css:1674-1675`), nicht als Spaltenbreite. Die
Queries bei 480 px und 380 px betreffen nicht die Seitenleisten
(`globals.css:1208-1220` Mermaid-Zoom; `1346-1355` Datei-Viewer-Toolbar).

## 2. Gemessene Geometrie (Code-Werte)

| Bereich | Wert | Beleg |
|---|---|---|
| AppRail Desktop | Breite 48 px, `flex: 0 0 48px`, Spalte, `gap: 2px`, `padding: 6px`; `position: relative`, kein `z-index` | `globals.css:1709-1721` |
| Rail-Buttons Desktop | 36×36 px, `border-radius: var(--radius-control)` = 0 | `globals.css:1722-1727, 180-181` |
| Rail-Zustände | Hover `--bg-hover`; `aria-pressed="true"`: `--bg-subtle` + `inset 3px 0 0 var(--accent)` + Akzentfarbe; disabled `--text-dim`; `:focus-visible` 2 px Akzent, Offset 2 px | `globals.css:1740-1756` |
| Rail-Glyphen | Toggle 16×16 (offen) / 18×18 (zu); übrige Ziele 16×16 | `AppRail.tsx:111,115,129,...` (alle 16 px außer Toggle) |
| AppRail Drawer | `display:none` > 640; ≤ 640: Zeile, `width:100%`, `gap:2px`, `padding:6px`, `border-bottom`, `overflow-x:auto`; Buttons **44×44**, Spacer ausgeblendet | `globals.css:1765-1793` |
| Drawer-Inhaltsbreite | Non-Admin 7 Buttons: 7×44 + 6×2 + 12 = **320 px**; Admin 8: 8×44 + 7×2 + 12 = **378 px** (kein Toggle im Drawer) `[berechnet]` | `AppRail.tsx:88` (`showToggle = variant === "desktop"`), `globals.css:1782-1789` |
| Desktop-Rail-Inhaltsbreite | Non-Admin 8 Buttons (inkl. Toggle): 8×36 + 7×2 + 12 = **314 px**; Admin 9: **352 px** `[berechnet]` | `AppRail.tsx:88-222`, `globals.css:1710-1727` |
| Topbar mobil | Höhe 44 px (+ Safe-Area), Desktop 48 px (+ Safe-Area), `overflow-x:auto`, `scrollbar-width:none` | `AppShell.tsx:1529` |
| Topbar-Knöpfe mobil | Grid-Toggle und Sidebar-Öffner je **36×36 px** (`TOP_BAR_ICON_BUTTON_SIZE`), `order:-2`; System-Badge `order:-1` | `AppShell.tsx:87,1546-1548,1578-1580` |
| Sidebar-Panel | Library-Panel `id="session-sidebar"`, `collapsible`, `collapsedSize={0}`, `minSize=180`, `maxSize=480`, `defaultSize` aus Prozent | `AppShell.tsx:1424-1466`; `lib/panel-layout.ts:22-24` |
| Sidebar Standardbreite | 260 px; `getDefaultPanelLayout` rechnet `260 / viewportWidth × 100` | `lib/panel-layout.ts:22,68-80` |
| Sidebar Standard-Prozent (Laufzeit) | Bei 1440 Viewport ist die `Group` 1392 px breit → 260/1392 = **18,68 %**; Chat 81,32 % = 1132 px `[berechnet]` | `AppShell.tsx:1413-1421,412-424`; `lib/panel-layout.ts:68-80` |
| Sidebar Standard-Prozent (Nominal/Test) | `getDefaultPanelLayout(1440,false)`: Sidebar **18,06 %** = 260 px, Chat 81,94 %; Test prüft exakt das | `lib/panel-layout.ts:51,68-80`; `lib/panel-layout.test.mjs:27-43` |
| Chat-Mindestbreite | 420 px im Split (≥ 960), 320 px kompakt (< 960) | `lib/panel-layout.ts:39-40,87-89`; `AppShell.tsx:1499` |
| File-Panel | Standard 42 %, Min 300 px, Max 1200 px, `collapsible`, `disabled={!isSplitViewport}` | `lib/panel-layout.ts:30-32`; `AppShell.tsx:2396-2414` |
| Sidebar mobil (≤ 640) | `position: fixed`, Breite `280px !important`, `max-width: 85vw`, `z-index: 200`; bei 390 px → 280 px, bei 320 px → 272 px `[berechnet]` | `globals.css:1974-1982` |
| Sidebar Portrait (641–1080 quer nicht, hochkant schon) | `position: fixed !important`, Breite `300px !important`, `max-width: 85vw`, `z-index: 200`, Transform-Transition Exit/Enter | `globals.css:1665-1695` |
| Backdrop | `position: fixed; inset: 0; z-index: 199; background: color-mix(#000 40%, transparent); opacity/pointerEvents an sidebarOpen` | `AppShell.tsx:1377-1394` |
| Mobile-Schubfach wartet auf Hydration | `sidebar-mobile-pending` blendet Sidebar/Backdrop aus, bis `mobileSidebarReady` | `AppShell.tsx:286,388-390,1355-1366,1378,1426` |
| Resize-Handle | 12 px breit, `margin: 0 -6px`, `flex: 0 0 12px`, `z-index: 220`, 2-px-Linie links 5 px; Hover/Focus/Aktiv `color-mix(text-muted 70%, border)` | `globals.css:1519-1550` |
| Resize-Handle mobil | `.panel-resize-handle` und `.right-panel-overlay-backdrop` `display:none` ≤ 640 | `globals.css:2039-2042` |
| Projekt-Header | `minHeight:42`, Padding `6px 8px 4px 14px`, sticky `top:0`, `z-index:2`; Icons 28×28 | `SessionSidebar.tsx:1195-1209,1226-1230,1265-1270` |
| Projektzeile | `minHeight:34`, Collapse-Knopf 24×28, Neue-Sitzung 28×28 (Hover/Focus-only), Menü 28×28, Zähler Mono 10 px | `SessionSidebar.tsx:1508,1525-1527,1612-1613,1669-1670,1593-1595` |
| Session-Zeile | `rowHeight` = **40 px** Desktop, **44 px** mobil; `paddingLeft = depth>0 ? depth×10+8 : 8`, `paddingRight:4`; Menüknopf 26×26; Fork-Collapse 20×20; Indikatoren 14×14 | `SessionSidebar.tsx:392,410,2549-2553,2718,2689,2301,2325` |
| Virtuoso-Liste | `defaultItemHeight={rowHeight}`, List-Padding links/rechts 6, Footer 10 | `SessionSidebar.tsx:396-403,1486-1493` |
| Bots-Sektion | `maxHeight: "40%"`, Padding `8px 8px 6px`, eigener Scroll (`overflowY:auto`), Header sticky `top:0 z-index:2`; Plus-Button 24×24; Zeile Padding `6px 2px`, Avatar 22×22, Menü 24×24; Touch-Zeilen `min-height:44px` | `BotsSection.tsx:175-192,209-227,265,278-279,312-317`; `globals.css:1847-1854` |
| Content-Suche | Block `maxHeight:"40%"`, eigener Scroll; Trefferzeile Padding `5px 6px`, 3 Textzeilen; erscheint erst ab 2 Zeichen und nur bei Treffer/Fehler | `SessionSidebar.tsx:1336-1437`; `hooks/useSessionContentSearch.ts:35-41` |
| Explorer-Pane | `flex: explorerOpen ? "1 1 0" : "0 0 auto"`, Header sticky `top:0 z-index:2`; Toggle Padding `6px 10px`, 10 px uppercase; Changed-Button 26×26 | `SessionSidebar.tsx:2050-2116` |
| FileExplorer-Baum | Zeilenhöhe 24 px Desktop / 36 px mobil; Chevron 24×24; Menü 24×24 (Touch-Trefferfläche 44 via `::after inset:-10px`); Toolbar-Buttons 22×22; Change-Zeile 26 px hoch | `FileExplorer.tsx:1465-1470,1862,1160-1172,1626,1693-1706,2376-2405`; `globals.css:1862-1877` |
| Explorer-Fenster | Radix-Dialog `layer={1300}`, innere Dialoge `layer={1400}`, Backdrop `rgba(0,0,0,0.6)`, Panel 90vw × 90vh, Header 34 px, Icon-Button 24×24 | `FileExplorer.tsx:568,1008,1017-1027`; `FileExplorerWindow.module.css:53,59-61,87,110-111` |
| Archived-Sessions | Header sticky Padding `7px 12px`, 10 px uppercase; Zeilen 40 px; Restore 24 px hoch | `SessionSidebar.tsx:2220-2245,2261,2277` |
| Running-Footer | 28 px hoch, Padding `0 12px`, `borderTop`, `--bg-subtle`, Akzentfarbe, Mono 10 px | `SessionSidebar.tsx:2138-2168` |
| Update-Indikator | Wrapper `padding: 0 8px`; Button `minHeight: 34`, volle Breite, Warning-Rand; Popover `position:fixed; z-index:700; width:min(430px, vw−24); maxHeight:min(72vh,620px)` | `AppShell.tsx:1347-1349`; `OmpUpdateIndicator.tsx:67-73,160-210` |
| MobileNavGrid | 3 Spalten, `gap:8px`, `padding:12px`; Zelle `min-height:76px`, `padding:8px 4px`, Radius 0; Label Mono 9 px; Admin 9 / Non-Admin 8 Zellen | `globals.css:2657-2717`; `MobileNavGrid.tsx:70-186` |
| Zellbreite 390 px | `(390 − 2×12 − 2×8) / 3 = 116,7 px` `[berechnet]` | `globals.css:2657-2666` |
| Topbar-Inhalt | Code-Kommentar nennt gemessene Inhaltsbreiten **656 px bei 390 px** und **1015 px bei 508 px** (Datum der Messung nicht im Kommentar); Topbar rollt waagerecht | `AppShell.tsx:1518-1529` |
| Schriften | Stack Sans Notch, Inter, Geist Mono lokal (kein CDN) | `app/globals.css:5-54` |

### Tokens (Ist, `app/globals.css`)

- Farbe Light (`:root`, `globals.css:117-168`): `--bg #dcddea`,
  `--bg-panel #cfd2e4`, `--bg-hover #c2c6dd`, `--bg-selected #b5bad5`,
  `--border #a4aac9`, `--border-strong #8b91b5`, `--text #292b45`,
  `--text-muted #414765`, `--text-dim #505675`, `--accent #5058b1`,
  `--accent-fg #f0eff7`, `--accent-hover #373b91`, `--user-bg #d5d7e7`,
  `--bg-subtle rgba(41,43,69,0.05)`, `--success #4b6056`, `--danger #a53c59`,
  `--warning #685b1b`, Git-Status-Tokens `:156-159`, `--violet #555e88`,
  `--mark-ink #6f6862`.
- Farbe Dark (`html.dark`, `globals.css:210-245`, OpenScale-Palette):
  `--bg #08090b`, `--bg-panel #121212`, `--bg-hover #1a1a1a`,
  `--bg-selected #222222`, `--border #252525`, `--border-strong #383838`,
  `--text #ededed`, `--text-muted #8a8a8a`, `--text-dim #7a7a7a`,
  `--accent #34e3a0`, `--accent-fg #04140d`, `--accent-hover #25c98a`,
  `--user-bg #0c0c0c`, `--assistant-bg #08090b`, `--tool-bg #0c0c0c`,
  `--bg-subtle rgba(237,237,237,0.04)`, `--success #34e3a0`,
  `--danger #ff6b6b`, `--warning #f5b14b`, Git-Tokens `:235-238`,
  `--mark-ink #ffffff`.
- Geometrie/Motion (beide Themes, `globals.css:180-207,242-244`):
  `--radius-control: 0px`, `--radius-panel: 0px`, `--duration-hover: 100ms`,
  `--duration-enter: 200ms`, `--duration-enter-panel: 400ms`,
  `--duration-exit: 100ms`, `--duration-alert: 360ms`,
  `--ease-standard: cubic-bezier(0.33,0.66,0.66,1)`,
  `--ease-emphasized: cubic-bezier(0.33,1,0.68,1)`,
  `--ease-exit: cubic-bezier(0.4,0,1,1)`.
- Kontrast: `lib/theme-contrast.test.mjs:109-124` prüft Text-/Icon-Paare beider
  Themes gegen 4.5:1 (Text) / 3:1 (Icons), Schwelle ab `:73-90`; die konkreten
  Paarlisten liegen in derselben Datei (nicht neu ausgeführt).

## 3. Breakpoints und Wirkung auf die beiden Leisten

| Media Query | Datei:Zeile | Wirkung |
|---|---|---|
| `max-width: 640px` | `globals.css:1768-1793` | `.app-rail--desktop` aus, `.app-rail--drawer` als 44-px-Zeile an |
| `min-width: 641px` | `globals.css:1633-1659` | Backdrop `display:none !important`; Sidebar `position:relative; overflow:hidden`; `.sidebar-closed` entfernt `border-right`; Kinder `width:100%; min-width:0` |
| `min-width:641px and max-width:1080px and orientation:portrait` | `globals.css:1665-1695` | Sidebar als festes Overlay 300 px / 85vw, `z-index:200`; Slide-in/out; Sidebar- und File-Panel auf `flex-grow:0; flex-basis:0` gezwungen |
| `min-width: 960px` | `globals.css:1895-1907`; `AppShell.tsx:118,131-133` | File-Panel nimmt am Split teil; `useIsSplitViewport()` = true; Chat-Minimum 420 px |
| `min-width: 641px and max-width: 959px` | `globals.css:1910-1967` | File-Panel als Overlay (`z-index:250`, Backdrop 240); Sidebar bleibt (außer Portrait oben) feste Spalte; `useIsSplitViewport()` = false, Chat-Minimum 320 px |
| `max-width: 640px` | `globals.css:1970-2060` | Sidebar als festes Overlay 280 px / 85vw, `z-index:200`; File-Panel fixed inset 0 `z-index:250`; Resize-Handles aus; Inputs 16 px; `.chat-stats-center` aus |
| `max-width: 640px`, `(hover: none)` | `globals.css:1835-1893` | Touch-Trefferflächen: `.sidebar-icon-button`, `.sidebar-row-action` 44×44 `!important` + sichtbar; `.bots-row-button/.bots-chat-button` min-height 44; `.tree-row-action::after` +10 px |
| `max-width: 640px` | `globals.css:2657-2733` | MobileNavGrid als 3-Spalten-Grid; Zellen 76 px min-height; Animation 220/160 ms, Stagger 40 ms; reduced-motion aus |
| `prefers-reduced-motion: reduce` | `globals.css:2304,2447,2464,2637,2727,2795` | Animationen/Transitions der Sidebar, des Wafers, der Live-Dots, Corner-Ticks und Grid-Zellen aus |
| `max-width: 480px` / `380px` | `globals.css:1208-1220,1346-1355` | betreffen **nicht** die beiden Leisten (Mermaid-Zoom, Datei-Viewer-Toolbar) |

**Die 641–1080-Lücke:** Es gibt kein einheitliches „Tablet"-Modell. Bei
641–959 px ist die Sidebar nur dann Overlay, wenn das Gerät **hochkant** ist;
quer bleibt sie feste Spalte, während das File-Panel zum Overlay wird
(`globals.css:1665,1910`). 960–1080 quer: feste Sidebar + File-Panel im Split.
641–1080 hochkant: Sidebar-Overlay + File-Panel im Split (wenn ≥ 960) bzw.
File-Panel-Overlay (wenn < 960). Die Doku-Behauptung „641–959: Sidebar als
Overlay" (`NAV-DESIGN.md:35`) stimmt also nur für Hochkant; `NAV-DESIGN.md:20-21`
(„kein Zwischenmodell") ist insofern veraltet, als das Portrait-Overlay und die
File-Panel-Overlay-Regel existieren, aber kein zusammenhängendes Modell bilden.

## 4. Tatsächliches Layout bei den vier Ziel-Viewports

Annahmen: `safe-area-inset-* = 0`, keine sichtbare klassische Scrollbar,
kein gespeichertes Panel-Layout, Standardzustände. `[berechnet]` aus CSS/TSX.

| Viewport | Greifende Queries | Leisten | Breiten / sichtbare Fläche |
|---|---|---|---|
| **1440×900** | `min-width:641`, `min-width:960`; kein Portrait, kein ≤640 | Rail 48 px fix; Sidebar feste Spalte (Standard **260 px**); Resize-Handle 12 px (kostet 0 netto durch −6-px-Margins); Desktop-Rail-Toggle sichtbar | Group = 1392 px; Default-Layout: Sidebar 18,68 % = 260 px, Chat 81,32 % = **1132 px**, File-Panel zu (0 %). Mit offenem File-Panel (Standard 42 % = 585 px): Chat = 1392 − 260 − 585 = **547 px** (≥ 420 min) `[berechnet]`. Topbar 48 px. |
| **1024×768** | `min-width:641`, `min-width:960`; `orientation:portrait` falsch (Breite > Höhe) | Rail 48 px fix; Sidebar feste Spalte (kein Overlay), Standard 260 px; Desktop-Rail-Toggle sichtbar | Group = 976 px; Default: Sidebar 260 px (26,64 %), Chat = **716 px** (73,36 %) `[berechnet]`. File-Panel ist Split (≥960) und standardmäßig zu; beim Öffnen ist der Default 42 %, wird aber auf `100 − sidebarShare − chatReserve` = 100 − 26,64 − 43,03 = **30,33 % (≈ 296 px)** gekappt (`AppShell.tsx:456-477`); das liegt unter `RIGHT_PANEL_MIN_WIDTH = 300` (30,74 %) — wie die Library die 4-px-Differenz auflöst, ist `[unklar]` (nicht im Browser geprüft). |
| **1080×1920 (hochkant)** | `min-width:641`, `min-width:960`, **Portrait-Query 641–1080** | Rail 48 px fix; Sidebar **Overlay** 300 px / 85vw (`z-index:200`); Backdrop sichtbar (`z-index:199`); Sidebar wird mit `sidebarOpen=true` initialisiert (nur `isMobile` setzt sie auf false) → **Overlay beim Laden offen** (`AppShell.tsx:283,384-386`); Toggle nur im Rail (Desktop-Topbar hat keinen Sidebar-Knopf) | Chat-Spalte = 1080 − 48 = **1032 px** (CSS zwingt Sidebar/File auf `flex:0`); vom offenen 300-px-Overlay bleiben **732 px** unbedeckt `[berechnet: 1080−48−300]` — deckt sich zahlenmäßig mit der Doku (`NAV-DESIGN.md:22`), ist aber Overlay-, keine Spaltenbreite. Sekundär/Sidebar-Höhe `100dvh`. File-Panel im Split (≥960, Standard zu); wenn offen 42 % = 433 px, Chat-Spalte 599 px `[berechnet]`, unklar ob die Library bei gespeicherten Layouts die 25,19-%-Sidebar trotz `flex-basis:0` herausrechnet (`[unklar]`). |
| **390×844** | `max-width:640`; `useIsMobile()` true; `useIsSplitViewport()` false | Desktop-Rail aus; Backdrop fixed; Sidebar **Overlay 280 px** / max 85vw, initial nach Hydration **zu** (`AppShell.tsx:384-386`); im Drawer oben die horizontale **AppRail-Drawer-Zeile** (44-px-Buttons; Inhalt 320 px Non-Admin / 378 px Admin > 280 px → horizontales Scrollen); **zusätzlich** MobileNavGrid im Chat (wenn Grid-Toggle offen); Topbar 44 px mit zwei 36-px-Knöpfen | Sidebar-Overlay 280 px; Chat = **390 px** (Sidebar/File per CSS flex 0). Grid-Zellen = 116,7 × min. 76 px `[berechnet]`. Sichtbarer Drawer-Inhalt: Drawer-Rail (44 px + Padding) + Bots + PROJECTS + Liste + Explorer + Update; die Panel-Höhe ist `100dvh − safe-area`. Content-Suche/Bots können je 40 % kappen; die Liste bekommt `minHeight:80` (`SessionSidebar.tsx:1447`). |

**Zusätzliche Height-/Overflow-Falle auf ≤ 640:** `sidebarContent` sind drei
Kinder im `Panel` (`AppRail drawer`, `SessionSidebar` mit `height:100%`,
Update-Wrapper). `SessionSidebar` hat `height:100%`
(`SessionSidebar.tsx:1173`), das Panel hat `flex-direction: column` und
`overflow: hidden` (`AppShell.tsx:1432-1438`). Ob `height:100%` plus
Drawer-Rail plus ggf. 34-px-Update-Button die verfügbare Höhe überschreitet oder
die Flex-Kinder schrumpfen, ist ohne Browser nicht eindeutig; die Drawer-Rail
erhöht die inhärente Summe um 56 px (44 + 12). `[unklar]`

## 5. Scrollen, Resize, Collapse und Persistenz

### 5.1 Scrollmodell (mehrere konkurrierende Bereiche)

- Äußerer Scroll: `div[data-testid="sidebar-scroll"]` mit
  `height:100%; overflow-y:auto; overflow-x:hidden` (`SessionSidebar.tsx:1173`).
- Darin scrollen unabhängig:
  - `BotsSection`-Innenteil: `overflow-y:auto`, Sektion `maxHeight:40 %`
    (`BotsSection.tsx:179,236`).
  - Content-Suche: `maxHeight:40%`, Liste `overflow-y:auto`
    (`SessionSidebar.tsx:1343,1378`).
  - Virtuoso-Liste: eigener Scrollcontainer, absolut positioniert
    (`SessionSidebar.tsx:1486-1493`), umgeben von `flex: 1 1 auto; minHeight:80;
    overflow:hidden` (`1439-1450`).
  - FileExplorer: eigener `overflow-y:auto`-Container (`2117-2118`), darin
    virtuosierter Baum mit eigener Höhenmessung (`FileExplorer.tsx:1885-1922`).
  - Worktree-Liste: `maxHeight:min(40vh,300px); overflow-y:auto`
    (`SessionSidebar.tsx:1783`).
- Die Kommentare sprechen mehrfach von „Entscheidung D: ein Scroll mit
  Sticky-Headern" (`SessionSidebar.tsx:1202-1204,2062-2065`;
  `BotsSection.tsx:45-48`). Tatsächlich sind **BOTS-Header, PROJECTS-Header,
  Explorer-Header und Archived-Header alle `position:sticky; top:0; z-index:2`**
  (`BotsSection.tsx:191`; `SessionSidebar.tsx:1205-1207,2063-2065,2232-2234`).
  Bots-Header und Explorer-Header sind keine Scroll-Kinder ihres eigenen
  Scrollcontainers (der Scrollcontainer liegt jeweils daneben/darunter), sondern
  sticky gegenüber dem äußeren `.sidebar-scroll`; dort teilen sie sich `top:0`
  mit PROJECTS/Archived. Welcher Header wann welchen überdeckt, wurde nicht im
  Browser gemessen `[unklar]`; die Kollisionsmöglichkeit folgt aus identischem
  `top`/`z-index`.
- Die Projekt-/Session-Liste scrollt **nicht** mit dem äußeren Scroll: der
  PROJECTS-Header bleibt außerhalb von Virtuoso stehen; gescrollt wird innerhalb
  der Liste. Der geplante „ein Scroll" ist damit nicht erreicht.

### 5.2 Resize-Handle (`Separator`)

- Gerendert nur wenn `sidebarOpen` (`AppShell.tsx:1476-1491`), unabhängig von
  Viewport; auf ≤ 640 per CSS ausgeblendet (`globals.css:2039-2042`). Im
  Portrait-Overlay (641–1080 hochkant) wird der Handle **nicht** ausgeblendet
  und nicht `disabled` gesetzt; die Sidebar ist dort aber `flex-grow:0;
  flex-basis:0` und `position:fixed`. Ob der 12-px-Griff im Layout/Fokus sichtbar
  bleibt, ist `[unklar]` (nicht im Browser geprüft).
- `aria-label = "Resize sidebar"` (`lib/i18n/messages/en.ts:170`),
  `title = "Resize sidebar: Drag to resize. Double-click or press Enter to
  reset."` (`en.ts:172`), `data-resize-handle="sidebar"`
  (`AppShell.tsx:1480`). `disabled={explorerWindowOpen}` und Klasse
  `overlay-blocked-resizer` (`1479-1481`; `globals.css:1584-1587`).
- Tastatur: `onKeyDownCapture` (`AppShell.tsx:1487,158-193`): ArrowRight/Left
  ändern die Breite des Sidebar-Panels um 12 px (Shift 32 px), konvertiert über
  die Summe aller drei Panelbreiten (`:173-176`) in einen **Prozent-String** an
  `panel.resize()` (`:183`); `preventDefault` + `stopPropagation` in der
  Capture-Phase, damit die Library nicht zusätzlich 5 % springt (`:180-182`).
  Home/End/Enter/F6 werden absichtlich durchgelassen (`:155,188`). Tests:
  `AppShell.panel-resize.test.mjs:18,29,43`.
- Drag setzt `panelDragActive` (Klasse `is-dragging`), Pointer-Up/Cancel/Lost/
  KeyUp/Blur räumen auf (`AppShell.tsx:1483-1489`). Die CSS-Regel für
  `is-dragging` liegt in `globals.css` (Transition aus).
- 0-Guard: `handleFilePanelResize` ignoriert `<= 0` vor dem Speichern
  (`AppShell.tsx:350`); `handleSidebarPanelResize` speichert `asPercentage`
  (`:339-341`). Test `AppShell.panel-resize.test.mjs:55`.

### 5.3 Persistenz

- Panel-Layout: Key `omp-app-shell-panel-layout` (`lib/panel-layout.ts:20`),
  Format `{ session-sidebar: %, chat: %, file-panel: % }` (Prozent der Group,
  IDs stabil `:11-18`). Gelesen in `useIsoLayoutEffect` (`AppShell.tsx:412-424`);
  `parsePanelLayout` akzeptiert nur drei endliche Zahlen `0 < x ≤ 100`
  (`lib/panel-layout.ts:136-151`), sonst `null` → Default. Alte Pixel-Keys
  `omp-sidebar-width` / `omp-right-panel-width` werden entfernt
  (`AppShell.tsx:398-405`).
- Geschrieben nur bei `meta.isUserInteraction` (`AppShell.tsx:358-371`);
  `normalizePanelLayout` ersetzt 0-Werte durch letzte bekannte oder Default-Werte
  (`lib/panel-layout.ts:110-129`). Auffällig: `getDefaultPanelPercent` liefert
  für **alle** Panels außer Sidebar 42 (`lib/panel-layout.ts:96-99`); der Test
  hält `{sidebar:19.03, chat:42, file:42}` = 103,03 % fest
  (`lib/panel-layout.test.mjs:51-54`). Die Library normalisiert das intern
  (`[unklar]`, ob das je sichtbar schiefgeht).
- Sidebar offen/zu: **nicht persistiert**. `sidebarOpen` ist lokaler State,
  Initialwert `true` (`AppShell.tsx:283`); `isMobile`-Effekt setzt auf `false`
  (`:384-386`). Kein localStorage-Key dafür (Grep `localStorage` in
  `AppShell.tsx`: nur Panel-Layout und Altkeys). Öffnen/Schließen per
  `panel.expand()/collapse()` (`:426-433`). Wechsel von Mobil zu Desktop setzt
  den Zustand nicht zurück: wer auf dem Telefon mit offenem/geschlossenem
  Drawer auf Desktop-Größe wechselt, behält den Zustand `[Code-belegt]`.
- Collapse/Expand-Projekte: `omp-web:collapsed-projects` (Array von Pfaden,
  `SessionSidebar.tsx:131,139-210`), geladen erst im Mount-Effekt (`:507-510`),
  gespeichert bei jedem Toggle (`:921-930`). Bei aktivem Filter ignoriert
  (`:1048,1498`).
- Entfernte Projekte: `omp-web:removed-projects` (normalisierte Keys,
  `SessionSidebar.tsx:132,469-472,964-988`); Entfernen aus dem Menü schreibt und
  setzt `selectedCwd=null`, wenn das Projekt selektiert war (`:979-981`).
- Unread: `omp-web:unread-session-ids` (`:128`), initial per
  `useState(() => loadUnreadSessionIds())` (`:494`), gespeichert per Effekt
  (`:570-572`); Logik: fertige Hintergrund-Sessions werden unread, ausgewählte
  werden gelesen (`:633-667`); Poll `/api/agent/running` alle 2500 ms
  (`RUNNING_SESSIONS_POLL_MS`, `:129,579-631`) nur bei sichtbarem Tab
  (`visibilitychange`), Test `SessionSidebar.test.mjs:31`.
- Explorer offen/zu: `pi-web:file-explorer:open`, Default `false`
  (`lib/file-explorer-state.ts:1,17-26`), `saveExplorerOpen` best-effort
  (`:28-38`), Toggle `SessionSidebar.tsx:2068-2074`.
- Nicht persistiert (nur Speicher): `expandedProjects` (mehr als 5 Sessions,
  `SessionSidebar.tsx:458,955-962`), `collapsedForks` (`:462,935-943`),
  Archiv-Sektion offen (`:2185`), Bots aufgeklappt (`BotsSection.tsx:138`),
  Worktree-Filter/-Anlage/-Dirty-Bestätigung (`SessionSidebar.tsx:714-...`),
  `changesCollapsed` (Default `true`, `SessionSidebar.tsx:...`),
  Explorer-Popup-Blick (`FileExplorer.tsx:3654-3662`).
- Session-/Archiv-Aktionen: Rename PATCH `/api/sessions/:id {name}`
  (`SessionSidebar.tsx:2464-2468`), Archive PATCH `{archived:true}`
  (`:2490-2494`), Delete DELETE (`:2480`), Restore PATCH `{archived:false}`
  (`:2206-2210`); Delete immer mit Inline-Bestätigung (`:2568-2607`, Test
  `SessionSidebar.test.mjs:8`); `transient`-Sessions sperren Disk-Aktionen
  (`:2450,2476,2488,2705`).

### 5.4 Öffnen/Schließen auf Mobil und im Portrait

- Öffnen auf ≤ 640: Topbar-Knopf „Show sidebar" (`AppShell.tsx:1571-1593`)
  setzt `sidebarOpen(true)`; Drawer schließt per Backdrop-Klick
  (`AppShell.tsx:1379`), per Session-Auswahl (`:826,836`), per Neu-Sitzung
  (`:860`), per Datei-Öffnen (`:1124`), per View-/Topbar-Panel-Aktionen
  (`:582,587,627,633,638`). Kein Schließen-Knopf in der Drawer-Rail
  (`AppRail.tsx:88`), kein Esc-Listener für Sidebar/Drawer (`useKeyboardShortcuts.ts:47-71`
  nutzt Esc nur zum Abbrechen des Agenten; das globale Esc in
  `AppShell.tsx:883-885` ruft denselben Hook), kein Fokusfang/Fokus-Rückweg im
  Drawer (`[Code-belegt]`).
- Portrait 641–1080: Toggle ist der Desktop-Rail-Toggle
  (`AppRail.tsx:99-121`, `aria-expanded`, `aria-controls="session-sidebar"`),
  da die Topbar-Knöpfe nur bei `isMobile` gerendert werden
  (`AppShell.tsx:1533,1571`). Backdrop schließt auch hier
  (`AppShell.tsx:1377-1394`, `globals.css:1666-1668`), aber ebenfalls kein
  Esc/Fokus-Rückweg.
- MobileNavGrid: Toggle im Topbar (`AppShell.tsx:1533-1568`), offen nur im DOM
  bei `isMobile && mobileNavOpen` (`:2191-2201`). Jedes Ziel schließt das Grid:
  `onSelectView`/`onNewSession`/`onOpenSettings` setzen `setMobileNavOpen(false)`
  (`AppShell.tsx:2197-2199`). `handleSidebarToggle` schließt es auf Mobil
  (`:591-593`); die Topbar-Panel-Handler ebenfalls (`:582,587`). Kein Esc für
  das Grid, kein Backdrop (es ist ein Inline-Push); Fokusführung nicht
  implementiert (`[Code-belegt]`).

## 6. Ziele-Inventur (Kurzfassung; Details in INVENTORY.md)

- **AppRail-Ziele** (feste Reihenfolge): Toggle (nur Desktop; „Hide sidebar"/
  „Show sidebar"), Neu (disabled ohne `sessionCwd`, Label „Select project…"
  sonst „New session in <path>"), Projects, Kalender, Scheduled, Skills,
  Newsletters, [Stats nur Admin], Settings. Datengetriebene Konfiguration:
  `AppRail.tsx:88-222`; Tests `AppRail.unit.test.mjs:89-180`.
- **SessionSidebar PROJECTS**: Refresh, Add Project (DirectoryPicker +
  `/api/cwd/validate`), Suche (Titel/Projektname) + Content-Suche, pro Projekt:
  Collapse/Expand, Projekt wählen, Neu-Sitzung, Menü (Worktrees,
  „Remove from sidebar"), Worktree-Untermenü (Wechsel, Filter ab 8, Anlage mit
  Branch-Input, Entfernen inkl. Dirty-Bestätigung), Session-Baum (Kinder/Fork-
  Collapse, max. 5 + „Show more/less"), pro Session: öffnen, Menü (Rename,
  Archive, Delete mit Bestätigung), Fork-Kontextmenü-Event, Unread-/Running-
  Indikatoren.
- **BotsSection**: Filter nach Name/Zweck; Plus → Anlegen-Dialog; Zeile →
  aufklappen (Chats, neueste zuerst); Chat öffnen; Menü → Edit / Neuer Chat /
  Delete; Dialoge mit Fehleranzeige, Escape schließt (nicht während busy),
  Delete ohne Dateien (`deleteFiles` bewusst nicht angeboten).
- **ArchivedSessionsSection**: Header `Archived (n)`, öffnen/schließen,
  Session öffnen, Restore; best-effort GET `?archived=1`.
- **Explorer-Pane**: Header-Toggle (persistiert), Changed-Files-Toggle (nur
  wenn offen und `changesCount>0`), FileExplorer: Toolbar (Neuer Ordner,
  Refresh, Upload, Großes Fenster, Copy/Move to, Download, Properties,
  Auswahl löschen), Breadcrumb (Zurück, Vor, Home, Hoch, Pfadsegmente),
  Baumzeilen (Ordner auf/zu, Datei öffnen, Strg/Cmd-Auswahl, Kontextmenü,
  Drag-&-Drop Move, Bildvorschau, Mention), Zeilenmenü (Mention, Bild groß,
  Download, Copy path, Delete), Change-Liste (Zeile öffnet Diff), Dialoge
  (Ordner/Umbenennen, Delete-Bestätigung, Properties, Bildvorschau,
  FileBrowserDialog), Upload-Progress/-Konflikt/-Ergebnis/Fehler, großes
  Explorer-Fenster mit Tabs.
- **Update-Indikator**: Button „Update verfügbar vX" (nur bei `updateAvailable`
  und OK-Antwort; 403/404/nicht vorhanden = nichts), Popover role=dialog mit
  Changelog, Release-Link, manueller Update-Hinweis; Schließen per Esc/Außenklick.
- **MobileNavGrid**: Chat, Projects, Kalender, Scheduled, Skills, Newsletters,
  [Stats nur Admin], Settings, Neu (disabled ohne cwd); feste Reihenfolge,
  `aria-pressed` für aktive View.
- **AppShell**: Sidebar-Toggle/Tastatur-Shortcut (Ctrl+Alt+N für Neu; Esc
  stoppt Agent), Mobile Grid-Toggle, Sidebar-Drawer-Öffner, Backdrop,
  `Separator`-Tastatur, Explorer-Fenster blockiert Resizer, Panel-Persistenz,
  `?view=`-Query-Sync.

## 7. Zustände (vollständig)

- Shell: `sidebarOpen` (default true, mobil nach Effekt false), `mobileNavOpen`,
  `rightPanelOpen`, `explorerWindowOpen`, `mobileSidebarReady`,
  `startingLayoutSettled`, `panelDragActive`, `activeView` (chat/projects/
  calendar/scheduled/skills/stats/newsletters), `isMobile` (≤640),
  `isSplitViewport` (≥960, SSR true), Panel-Layout gespeichert.
- Sidebar: `loading` (6 Skeleton-Zeilen in `rowHeight`), `error` (Meldung +
  Retry), leerer Zustand (`noSessions`/`noMatchingProjects`), `selectedCwd`/
  `selectedProject`, `projectFilter` (Titel/Projektname), Content-Suche
  (`searching` intern, Treffer, `truncated`, `error`; Block nur bei Treffern/
  Fehler sichtbar), `hoveredProject`, `projectMenuOpen` + Position,
  `wtDropdownOpen`, `wtFilter`, `wtNewOpen`, `wtBusy`, `wtError`,
  `wtConfirmRemove`, `collapsedProjects`, `removedProjects`, `expandedProjects`,
  `collapsedForks`, `selectedSessionId`, `unreadSessionIds`,
  `runningSessionIds`, `sessionRefreshDone` (2 s Haken), `archiveRefreshKey`,
  `explorerOpen` (persistiert), `changesCollapsed`, `changesCount`, Worktree-
  Ladezustand (`worktreeState` null/Objekt).
- Session-Zeile: normal/hover/selected (`--bg-subtle`, 2-px-Akzentkante),
  `renaming` (Input, Enter/Esc/Blur), `confirmDelete` (2 Buttons, Danger-Tint
  + Danger-Kante), `deleting` (Opacity 0.5), unread/running/selected Indicators,
  `hasChildren`/`collapsed` (Fork-Chevron), `transient` (kein Menü),
  Worktree-Branch-Markierung (Akzent-Branch-Icon + Tooltip).
- Projektzeile: selected (bg-subtle + Akzentkante), collapsed (Chevron −90°,
  Sessions ausgeblendet), hoveredProject steuert Sichtbarkeit des Neu-Knopfs
  (Inline `opacity 0/1`, `pointerEvents none/auto`, `onFocus` aktiviert),
  Menü offen, Remove-Bestätigung nur Worktree-dirty.
- Bots: Laden, Fehler (`role=status`), leer (`isEmpty` auch bei leerem Filter,
  einzeiliger Hinweis), Bot expanded, Dialog create/edit/delete, busy, Fehler
  im Dialog (`role=alert`), Chat-Liste leer.
- Explorer: Laden (Skeleton 10×18 px), Fehler, leer (`files.noFiles`), Auswahl
  (Mehrfach), Upload (checking/uploading mit Prozent/Fortschritt, Konflikt mit
  Replace/Skip/Cancel, Fehler dismissbar, Summary mit Zählern, Mention-Button),
  Kontextmenü-Phasen, Inline-Ordner/Rename, Delete-Bestätigung, Properties-
  Laden/Fehler, Bildvorschau, großes Fenster (Tabs, leerer Tab, Pfad-Suche).
- Mobile: Sidebar pending-Boot, Grid offen/zu (Animation), Topbar scroll +
  Fade; Sidebar-Overlay offen/zu mit Transform-Transition; Drawer-Rail
  horizontal gescrollt.
- Update: idle/loading/ready + outcome ok/unauthorized/missing/unavailable,
  Popover offen/zu.

## 8. Tests und Invarianten (Übersicht, Namen in INVENTORY.md)

- `components/AppShell.unit.test.mjs`: mobile Topbar-Reihenfolge (Grid-Toggle
  zuerst, `order:-2`, Badge `-1`), Grid nicht im DOM wenn zu, kein
  Desktop-Topbar-Sidebar-Toggle, Rail-Toggle mit
  `aria-controls="session-sidebar"`, Drawer-Topbar-Knopf 36×36 öffnet Sidebar,
  Topbar-Freiraum/Fade, Newsletter-View, Separator-Taste + Ctrl+Alt+N
  (`:291,342,397,423,469,488`).
- `components/AppShell.panel-resize.test.mjs`: Prozent-Strings, Capture-Phase,
  Home/End/Enter durchgelassen, 0-Guard (`:18,29,43,55`; Quelle wird per Regex
  aus `AppShell.tsx` gelesen `:12-16`).
- `lib/panel-layout.test.mjs`: Chat-Minima 420/320, Default-Prozente ohne
  Speicher (19,03/42 bei 1366), 1440 summiert 100 und hält Sidebar 260 px,
  Collapse merkt letzte Größe, ungültige/0/Pixel-Layouts abgelehnt
  (`:16,21,27,45,57`).
- `lib/file-explorer-state.test.mjs`: Default zu, Speichern/Laden, Storage-
  Fehler ⇒ zu.
- `components/AppRail.unit.test.mjs`: feste Zielreihenfolge + Labels,
  `aria-pressed` nur aktive View, Stats nur Admin, Neu disabled ohne cwd,
  Drawer ohne Toggle, jeder Handler (`:89,112,119,136,143`).
- `components/MobileNavGrid.unit.test.mjs`: 3×3-Grid mit 8 Zielen + Neu,
  fehlende Stats ohne Admin, Neu disabled/aktiv, Handler (`:88,107,124,132`).
- `components/SessionSidebar.test.mjs`: Delete immer mit Bestätigung,
  tastaturbedienbare Zeilen ohne Delete-Shortcut, Running-Poll nur sichtbar,
  Subagents nicht in Sidebar, Projekt-Aktivität in aria-labels, Rename-No-op,
  Kontextmenü-Hook nur normale Zeile, Refresh `force=1`/`no-store`, keine
  Disk-Aktionen bei transient (`:8,20,31,38,42,53,59,66,74`).
- `components/SessionSidebar.unit.test.mjs`: Projekt-/Sessionzeilen aus
  `/api/sessions`, Kollaps/Entfernen mit Storage, Projektmenü ohne Hover und als
  body-Portal mit `z-index>250` (`:308,335`), Worktree-Menü (`:379`),
  Indikatoren (`:396`), Unread-Puls aus bei `omp-animations=off` (`:419`),
  Enter-Auswahl (`:432`), mobil/Desktop Menüknopf ohne Hover (`:450,473`),
  Zeilenhöhe 44/40 (`:480`), Zeilenmenü genau Rename/Archive/Delete + API
  (`:501`), Tastaturmenü + Esc-Fokus (`:534`), Ebene > 250 (`:559`), Klick
  dedupliziert Auswahl (`:584`), Kontextmenü + Explorer-Changes (`:604`),
  AppRail-Reihenfolge 8 Ziele (`:648`), Content-Treffer (`:714,739,758,774`),
  Bot-Home nicht in Projektliste (`:815,850`).
- `components/BotsSection.unit.test.mjs`: GET `/api/bots`, Filter Name/Zweck,
  Aufklappen/Öffnen, Plus-Dialog, leer ohne Chat, neueste zuerst, Ladefehler,
  Menü „Neuer Chat", Edit-PATCH, Anlegen-Fehler + zweiter Versuch, Löschen mit
  Bestätigung/Fehler, Escape ohne Speichern (`:154,172,181,190,209,288,300,314,
  329,344,388,427,474`).
- `components/FileExplorer.unit.test.mjs`: Baum/Change-Liste, Zeilenmenü ohne
  Hover, 24-px-Trefferflächen, Menüklick wählt nicht, mobil 36 px, Ctrl-Klick/
  Properties/Esc, Upload-Fehler/Erfolg, großes Fenster (`:290,336,374,398,442,
  467,514,560,574`); weitere Explorer-Tests (`FileExplorer.crumbs`,
  `dialogs`, `empty-list`, `archive-download`, `explorer-tab-order`).
- `components/AppShell.projects-view.test.mjs`: `?view=projects`.
- `lib/theme-contrast.test.mjs`: Kontrast-Floors beider Themes
  (`:109-124`; nicht neu ausgeführt).

## 9. Befunde und Probleme (belegt)

1. **Doku/Code-Drift Sidebar-Breite:** Doku sagt 300 px
   (`NAV-DESIGN.md:17,45`; `BRIEF.md:25`), Code default 260, Min 180, Max 480
   (`lib/panel-layout.ts:22-24`); 300 px nur als Portrait-Overlay
   (`globals.css:1674-1675`). Tests pinnen 260 px (`panel-layout.test.mjs:27-43`).
2. **Mobile hat effektiv zwei Navigationsflächen übereinander:** Der Drawer
   enthält weiterhin die waagerechte 44-px-`AppRail` (`globals.css:1768-1792`,
   `AppShell.tsx:1314-1326`), obwohl `MobileNavGrid` als Ersatz dokumentiert ist
   (`MobileNavGrid.tsx:10-16`, `globals.css:2647-2651`) und die Doku „Rail
   entfällt ≤640" sagt (`NAV-DESIGN.md:65`). Inhalt des Drawers: 320 px
   (Non-Admin) bzw. 378 px (Admin) auf 280 px Breite → horizontales Scrollen im
   Schubfach (`overflow-x:auto`, `globals.css:1783`).
3. **Touch-Ziele unter 44 px:** Rail-Buttons Desktop 36×36
   (`globals.css:1722-1727`), Topbar-Knöpfe mobil 36×36 (`AppShell.tsx:87,
   1548,1580`; Test pinnt 36 px `AppShell.unit.test.mjs:397-421`), Projekt-
   Collapse 24×28, Session-Menü 26×26, Fork-Collapse 20×20, Bot-Plus/Menü
   24×24, Tree-Toolbar 22×22, Chevron 24×24, Archived-Restore 24 px hoch,
   Session-Rename/Delete 30 px hoch; Touch-Regeln heben nur `.sidebar-icon-
   button`, `.sidebar-row-action`, `.bots-row-button`, `.bots-chat-button`,
   `.tree-row-action` an (`globals.css:1835-1893`); Topbar/Rail/Tree-Toolbar/
   Restore fallen nicht darunter. Session-Suche 30 px hoch
   (`SessionSidebar.tsx:1324`).
4. **Nicht persistierte UI-Zustände:** Sidebar offen/zu (`AppShell.tsx:283`),
   `expandedProjects`, `collapsedForks`, Archiv offen, Bots expanded,
   `changesCollapsed` (auch Default `true`), Explorer-Fenster-Blick; nur
   Panel-Layout, Explorer-Open, collapsed/removed Projects, Unread persistiert
   (`lib/panel-layout.ts:20`; `lib/file-explorer-state.ts:1`;
   `SessionSidebar.tsx:128-132`).
5. **Fokus/Esc im Overlay fehlt:** Backdrop schließt per Klick, Session-Wahl
   schließt (`AppShell.tsx:1379,826,836`), aber kein Esc-Listener und keine
   Fokusverlagerung/-rückgabe für Sidebar-Overlay oder Drawer (global Esc
   stoppt Agent, `hooks/useKeyboardShortcuts.ts:49-60`). Portrait hat den
   Sidebar-Toggle nur im Rail, nicht in der Topbar (`AppShell.tsx:1533,1571`);
   Sidebar startet im Portrait offen (`AppShell.tsx:283,384-386`).
6. **Portrait-Overlay ohne eigene Höhen-/Scroll-Strategie:** feste 300 px,
   `100dvh`, `sidebarContent` mit Drawer-Rail (auf >640 `display:none`, also
   hier nicht sichtbar), `SessionSidebar height:100%` + Update-Wrapper in
   `overflow:hidden`-Panel (`AppShell.tsx:1427-1438,1314-1350`;
   `SessionSidebar.tsx:1173`). Update-Indikator min-height 34 + 0/8px Wrapper
   kann bei wenig Höhe Inhalt abschneiden; nicht im Browser geprüft `[unklar]`.
7. **Scrollmodell widersprüchlich:** Kommentare „ein Scroll mit Sticky-Headern"
   (`SessionSidebar.tsx:1202-1204`), Code hat aber fünf Scrollbereiche und
   mehrere Header mit identischem `position:sticky; top:0; z-index:2`
   (`BotsSection.tsx:191`; `SessionSidebar.tsx:1205,2063,2232`). Bots und
   Content-Suche sind je auf `maxHeight:40%` gedeckelt
   (`BotsSection.tsx:179`, `SessionSidebar.tsx:1343`), die Sessionliste bekommt
   `minHeight:80` (`SessionSidebar.tsx:1447`). Auf 280 px Breite konkurrieren
   Drawer-Rail + Bots + Header + Suche + Liste + Explorer + Update + Footer.
8. **Content-Suche ohne Lade-/Leerzustand:** `searching` wird im Ergebnis
   geführt (`useSessionContentSearch.ts:58-62`), aber im UI nicht verwendet;
   der Block erscheint nur bei Treffern oder Fehler
   (`SessionSidebar.tsx:1336-1337`), d. h. während der 300-ms-Debounce-Phase
   und laufender Anfrage gibt es keine sichtbare Rückmeldung. Fehler zeigt
   `role=status` (`:1374`), `truncated`-Hinweis existiert (`:1366-1370`).
   Treffer ohne geladene Session werden gefiltert (`:453-458`), nicht gezeigt.
9. **Kontrast/Textgrößen:** Mehrere Mono-Labels 9–9,5 px
   (`BotsSection.tsx:193`; `MobileNavGrid` Label 9 px `globals.css:2709-2717`;
   Avatar-Initiale 10 px), Listen-Meta 9–10 px (`BotsSection.tsx:299-301`),
   Session-Titel 12,5 px (`SessionSidebar.tsx:2649`). Kontrast-Test deckt
   Tokens ab, nicht die effektiven Mix-Flächen (`color-mix` in z. B.
   `--bg-subtle`, Hover/Auswahl). Keine Messung der konkreten Kombinationen
   hier (`[unklar]`).
10. **Interaktions-Flächen mit `pointerEvents:none`:** Projekt-„Neu"-Knopf ist
    ohne Hover/Fokus unsichtbar und nicht klickbar (`SessionSidebar.tsx:1620-
    1621`), auf Touch per Media-Query überschrieben (`globals.css:1841-1844`);
    der Test prüft nur den Menü-Knopf (`SessionSidebar.unit.test.mjs:335-343`),
    nicht den Neu-Knopf. Bei 180 px Sidebar-Minimum konkurrieren Collapse (24),
    Name, Zähler, Neu (28) und Menü (28) plus Paddings in einer 34-px-Zeile
    (`SessionSidebar.tsx:1508-1670`) — Enge ist aus den Maßen ableitbar.
11. **Z-Stacking/Stapelkontext:** Desktop-Sidebar bewusst ohne `position+z-index`
    im Panel (`AppShell.tsx:1439-1457`), `Separator` z-index 220, Menüs 300,
    Popover 499/500, Explorer-Fenster 1300, innere Dialoge 1400, Update-Popover
    700, mobile Sidebar 200/Backdrop 199, File-Panel 250. Jede zukünftige
    Änderung, die `z-index`/`transform` auf Sidebar/Rail/Group legt, fängt das
    Explorer-Fenster oder Menüs ein; Tests pinnen Menü-Ebene > 250
    (`SessionSidebar.unit.test.mjs:335-357,559-576`).
12. **Mobile-Schubfach-Dimensionen:** 280 px / 85vw
    (`globals.css:1981-1982`) vs. Portrait 300 px / 85vw
    (`globals.css:1674-1675`); verbreitete Drawer-Grammatik in NAV-DESIGN
    nennt 280–300 px (`NAV-DESIGN.md:103`). Kein Schließen-Button im Drawer
    (`AppRail.tsx:88`, Drawer-Test `AppRail.unit.test.mjs:136-141`).
13. **Bots-Leerzustand bei Filter:** `isEmpty = loaded && error===null &&
    visibleBots.length===0` (`BotsSection.tsx:170`) blendet auch bei aktivem
    Filter den allgemeinen Empty-Hinweis ein; Filter-Reset nicht angeboten.
    Bots-Header und Liste: Sektion maxHeight 40 %, eigener Scroll; Bot-Zeilen
    sind Buttons mit `aria-expanded` (`:253-258`), aber keine Tastatur-
    Pfeilnavigation (nicht nötig, Standard-Buttons).
14. **Doppelte/dreifache `OmpUpdateIndicator`-Höhe:** Button minHeight 34
    (`OmpUpdateIndicator.tsx:161-162`) sitzt unter SessionSidebar + optional
    28-px-Running-Footer + Update-Wrapper; bei offenem Explorer (`flex:1 1 0`)
    bleibt die Liste derweil `flex:1 1 auto; minHeight:80`. Zusammen mit oben
    genannter `height:100%`-Falle ist das ein Engpass-Kandidat (`[unklar]`
    ohne Browser).
15. **Fehlende `aria-expanded`/`aria-controls` an zwei Toggles:** Explorer-Pane-
    Toggle (`SessionSidebar.tsx:2068-2090`) und Archived-Header
    (`:2221-2245`) setzen kein `aria-expanded`/`aria-controls`; Session-Row-
    Menü und Projektmenü haben `aria-expanded`, Bot-Zeile ebenfalls. Der
    Explorer-Toggle ist ein `Pressable` ohne `title` (nur Text).

## 10. Ziele, Nicht-Ziele und messbare Erfolgskriterien (abgeleitet)

Der Owner-Auftrag ist ein **Redesign der beiden linken Seitenleisten**, zuerst
Planung/Design, kein Produktionscode, kein Push/Deploy vor Freigabe. Daraus für
den Design-Brief abgeleitet (im Brief als Design-Ziele formuliert, vom Owner zu
bestätigen):

**Ziele**
- Ein eindeutiges Navigationsmodell pro Viewport-Größe für `AppRail` (links
  fix) und `SessionSidebar` (Arbeitsbereich: BOTS / PROJECTS / EXPLORER) mit
  klarer Abgrenzung zur mobilen Navigation (`MobileNavGrid`) — keine doppelten
  oder konkurrierenden Leisten.
- OpenScale-Grammatik (SKILL + `docs/design/2026-12-openscale/`) auf beide
  Leisten und ihre Shell-Wechselwirkung übertragen: `#08090b`-Grund, 0-Radius,
  1-px-Haarlinien/Eck-Ticks, White-Alpha-Elevation, Stack Sans Notch 200–300,
  Inter, Geist Mono `// LABEL //`, Mint `#34e3a0` nur semantisch/aktiv,
  tabular numerals, 300 ms `cubic-bezier(.16,1,.3,1)`, sparsamer Wafer/Sheen,
  Dark + warm-stone Light.
- Lesbarkeit/Dichte: Zeilenhöhen, Hierarchie, klare Zustände (hover, aktiv,
  ausgewählt, läuft, unread, disabled, loading/error/empty) und definierte
  Scroll-/Sticky-Struktur statt mehrerer 40-%-Kästen.
- Touch- und Tastaturbedienbarkeit: sichtbare Fokuszustände, ≥ 44 px auf Touch,
  Esc/Schließen/Fokus-Rückweg für Overlays und Dialoge, korrekte ARIA-Zustände.
- Robuste Viewport-Matrix inkl. 641–1080 hochkant und 390×844; keine
  horizontalen Überläufe; Drawer schließt/öffnet deterministisch.
- Alle realen Komponenten, Labels, Zustände und Interaktionen bleiben
  funktional abgebildet (keine Mockup-Vereinfachung, siehe INVENTORY.md).

**Nicht-Ziele (in dieser Phase)**
- Kein Produktionscode, keine Build-/Test-/Deploy-Läufe, kein Commit außer im
  Designordner, kein Push/Deploy vor Owner-Freigabe.
- Kein Redesign von Chat-Inhalt, Topbar-Werkzeugen (außer den mobilen
  Triggern/ihrem Verhältnis zu den Leisten), rechtem Datei-Panel-Inhalt,
  Server-Routen, Auth, Security-Findings (`docs/known-findings.md`).
- Keine Backend-/API-Änderungen, keine neuen Dependencies.

**Messbare Erfolgskriterien (Vorschlag für die Designabnahme)**
1. Vier Ziel-Viewports vollständig gemockt: **1440×900, 1024×768, 1080×1920
   (portrait), 390×844**; je Zustand mindestens Default + relevante Overlays
   (Sidebar offen/zu, Mobil-Grid offen, Bots-/Projekt-/Explorer-Zustände) in
   Dark und Light.
2. Keine zwei sichtbaren Navigationsflächen übereinander auf ≤ 640 px (entweder
   Drawer-Rail **oder** MobileNavGrid im Drawer; Entscheidung im Brief).
3. Sichtbare Touch-Ziele ≥ 44×44 px auf `(max-width:640px)`, `(hover:none)` und
   für alle primären Topbar-/Drawer-/Rail-Ziele; Desktop-Mindestflächen
   dokumentiert und getestet.
4. Genau eine dokumentierte Scroll-Architektur pro Zustand (z. B. äußerer
   Sidebar-Scroll mit definierten sticky Headern; kein konkurrierendes
   `maxHeight:40%` ohne Begründung); Header überlappen sich nachweislich nicht.
5. Sidebar-Overlay/Drawer hat Schließen per Button und Esc, setzt Fokus auf ein
   sinnvolles Ziel und gibt ihn beim Schließen zurück; `aria-expanded`/
   `aria-controls` an allen Toggles.
6. Panel-Dimensionen und Persistenz sind entschieden und dokumentiert:
   Default/Min/Max der Sidebar (Klärung 260 vs. 300), Verhalten bei
   Collapse/Expand und über Viewportwechsel; kein unbemerkter Zustandsverlust.
7. Kontrast mindestens 4.5:1 für Text, 3:1 für Icons in beiden Themes auf den
   effektiven Flächen (nicht nur Token-Paaren).
8. SVG-Mockups valide, self-contained mit lokalen Fonts; PNG @2x mit exakten
   Pixelmaßen; Previews unter `preview/` ohne CDN; alle sichtbaren Labels/States
   aus `INVENTORY.md` abgedeckt.

## 11. Offene Unklarheiten (nicht raten)

- **Keine Browser-Messung:** Alle Layout-Zahlen in §4/§5 sind Code-/CSS-Werte;
  reale Breiten (insbesondere gespeicherte Prozent-Layouts im Portrait, das
  Verhalten der Library bei `flex-basis:0` und beim 1024-px-File-Panel-Konflikt
  296 vs. 300 px) sind `[unklar]`.
- **Portrait-Resizer:** `.panel-resize-handle` ist im Portrait-Media-Query nicht
  ausgeblendet; ob der Griff visuell/fokal erscheint, ist `[unklar]`.
- **Sticky-Header-Überlagerung:** gleiche `top:0`/`z-index:2` in mehreren
  Sektionen; tatsächliche Überdeckung im Browser nicht gemessen.
- **MobileNavGrid-Fokus:** Das Grid schließt sich bei jeder Zielwahl
  (`AppShell.tsx:2197-2199`), aber Fokus-Rückgabe nach dem Schließen und
  Esc-Verhalten sind nicht implementiert; visuelles Verhalten nicht im Browser
  geprüft.
- **`OmpUpdateIndicator`-Zustände:** 403/404/unavailable werden als leer
  gerendert; UI-Texte/Position des Popovers nur aus Code (`OmpUpdateIndicator.tsx`)
  gelesen, kein visueller Abgleich.
- **Doku-Stand:** `NAV-DESIGN.md`/`BRIEF.md` (2026-12-09) beschreiben einen
  früheren Planungsstand (Bottom-Bar, 300 px, Rail entfällt mobil,
  641–959 Overlay); aktuelle Implementierung weicht ab (Grid, 260 px,
  Drawer-Rail bleibt, Portrait-Overlay). Vor Designbeginn mit Owner abgleichen.
