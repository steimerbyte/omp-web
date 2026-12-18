# Sidebar-Redesign — Mockup-Paket (Stand 2026-12-18)

Statisches, vollständig offline lauffähiges HTML/CSS/JS-Mockup für das Redesign der beiden linken Seitenleisten von omp-web. Kein Produktionscode, kein Build, keine Netzabhängigkeiten (keine externen URLs, Fonts oder CDNs).

## Öffnen

- **Galerie:** `index.html` direkt per Doppelklick (`file://`) öffnen. Steuerung für Richtung (A/B/C), Theme (Dark/Light), Viewport (1440×900, 1024×768, 1080×1920, 390×844), Zustand und Overlay-Toggle. Das Mock läuft in einem exakt viewportgroßen `<iframe>` und wird per CSS-Transform auf die Bühne skaliert.
- **Einzelansicht:** `mock.html?dir=a&theme=dark&state=default&embed=1` — funktioniert ebenfalls direkt per `file://`.
- **Richtungen:**
  - **A „Leitstand“** — Rail 56 px + Sidebar 288 px, ein Scrollbereich mit unten angedocktem Explorer-Pane.
  - **B „Ein Blatt“** — eine Spalte 296 px mit Tabs `Chats | Dateien`, eingeklappt 48-px-Streifen.
  - **C „Werkhalle“** — Label-Rail 72 px + Sidebar 320 px, Split-Pane (Sitzungen oben, Explorer unten, 5-px-Splitter) + Suchpalette (`⌘K` / `Ctrl+K`).
- Import in eine eigene Seite (iframe): `mock.html?dir=a&theme=dark&state=default&embed=1`.

## Query-Parameter

| Parameter | Werte | Default | Bedeutung |
|---|---|---|---|
| `dir` | `a` \| `b` \| `c` | `a` | Richtung / Layout |
| `theme` | `dark` \| `light` | `dark` | App-Theme (Light = echte Noctalia-light-App-Tokens) |
| `state` | siehe unten | `default` | Mock-Zustand (Daten, Sichtbarkeit, Overlays) |
| `embed` | `1` | — | Setzt `data-embed="1"` am `<html>`; die Galerie nutzt das immer |

## Zustände (`state=`)

| Zustand | Wirkung |
|---|---|
| `default` | Desktop feste Spalte; 1080×1920: Overlay offen; 390×844: Drawer **unter der 44-px-Topbar offen** mit Backdrop; A Explorer zu; B Tab Chats; C Split-Pane sichtbar; A/B Inline-Suche leer; C Palette zu |
| `overlay-closed` | Overlay/Drawer geschlossen; auf Desktop identisch zu `default` |
| `collapsed` | Feste Spalte eingeklappt (A/C nur Rail, B 48-px-Streifen); im Drawer-Modus geschlossen |
| `row-states` | Zeilen-, Fokus- & Hover-Zustände: fokussierter Rail-Button (Kalender) + Fokusring, Hover-Zeile (Rail-Tooltips & Fokus) mit 8-px-Corner-Ticks, Fokusring auf A11y-Zeile, Ring am Suchfeld/Such-Button, B Ansichten-Button fokussiert |
| `search-hits` | Suche „review“: Bots (Max), Projekt `kundenprojekt-…` mit Sitzung `Copy Review`, Treffer im Inhalt mit `<mark>`-Snippets; A/B Inline-Liste, C Palette mit Fokus im Feld |
| `search-empty` | Suche „quasar“: „Keine Treffer“-Block in A/B bzw. Palette in C |
| `empty` | Leere Bots- und Projekte-Sektionen mit Empty-States und Aktionen; Explorer-Badge 0 |
| `loading` | Skelette in echten Zeilenhöhen (Bots 44, Projekte 36, Sitzungen 32) + „Bots lädt …“; Explorer-Badge … |
| `error` | „Projekte konnten nicht geladen werden“ mit „Erneut versuchen“; Bots bleiben nutzbar; Explorer-Badge — |
| `explorer-open` | A: Explorer-Pane offen; B: Tab Dateien; C: Splitter auf 50/50; C mobil: Tab Dateien |
| `files-tab` | B: Tab Dateien aktiv; C mobil: Tab Dateien (`Dateien`); auf A/Destkop-C ohne Wirkung |
| `long-list` | 12 Projekte, tiefe Fork-Kette (Einrückung bis Depth 5), lange Titel/Projektnamen mit Ellipsis + `title`-Tooltip |
| `tooltip` | A: Rail-Tooltip („Kalender“) forciert; B: Ansichten-Popover; C: Workspace-Menü |
| `resize-handle` | A/B/C: Resize-Griff-Tooltip sichtbar (C zusätzlich Splitter-Tooltip) |

Zusätzlich interaktiv (ohne State): Klick auf Rail-Buttons, Toggle, „+ Neuer Chat“, Ansichten-Popover (B), Workspace-Menü (C), Suche/Palette (`⌘K`/`Ctrl+K`, Esc), Bot-/Projektzeilen auf-/zuklappen (Bot-`⋯`-Menü und Projekt-`⋯` sind immer sichtbar, Projekt-`+` erscheint auf Desktop bei Hover/Fokus und beim offenen Projekt, auf Touch immer), Explorer-Header ein-/ausklappen, Schließen-Button `×` im Workspace-Kopf von A/C im Overlay/Drawer (B nutzt den Collapse-Button im Top-Streifen), Breiten-Griffe ziehen (Doppelklick = Default, Pfeiltasten ±16 px), C-Splitter ziehen (Doppelklick = 64 %, ↑/↓ ±4 %), Theme-Umschalter, Mobiles 3×3-Nav-Grid über das Grid-Icon. Im offenen Drawer startet der Fokus auf dem Schließen-Button (B: Collapse-Button), Tab bleibt im Drawer, Esc/Backdrop/`×`/Trigger schließen und geben den Fokus an den Auslöser zurück (Fokusfalle im Mock angedeutet).

## Breakpoints (echte Media Queries in `mock.css`)

- **Feste Spalte:** `(min-width: 1024px) and (orientation: landscape)`, `(min-width: 1081px)` — 1440×900 und 1024×768.
- **Overlay/Drawer:** `(max-width: 1023px) and (min-width: 641px)` sowie `(min-width: 641px) and (max-width: 1080px) and (orientation: portrait)` — z. B. 1080×1920; Sidebar 320 px ab Railkante (A/C) bzw. 320 px (B), Backdrop, Fokusfalle, Esc/Backdrop-Rückgabe.
- **Mobil:** `(max-width: 640px)` — 390×844; Topbar 44 px (`position: relative; z-index: 210`, bleibt über Backdrop/Drawer); Drawer `min(340px, 88vw)` **unter** der Topbar (`top: calc(44px + env(safe-area-inset-top))`, `height: calc(100dvh - 44px - env(safe-area-inset-top))`, z 200; Backdrop ab Topbar-Unterkante `top: calc(44px + env(safe-area-inset-top))`, `left: 0`, z 199), Safe-Area unten/links, 44-px-Touch-Ziele, `×` im Workspace-Kopf von A/C 44×44 sichtbar (B: Collapse im Top-Streifen), 3×3-Nav-Grid, Composer 40 px, C-Tabs `Chats | Dateien` statt Split-Pane.

## Datenbestand

Einheitlich laut Owner-Nachtrag 2026-12-18:

- **Bots:** Ada / Recherche-Assistentin / 12 Chats / vor 5 Min (aufgeklappt: `Sidebar-Layout entwerfen`, `OpenScale-Instrumente prüfen`), Max / Code-Review & Refactor / 4 Chats / vor 2 Std, Luna / Kalender & Planung / 1 Chat / gestern.
- **Projekte:** `omp-web` (offen, 23; aktiv `Sidebar-Redesign: Leitstand` 14:32, Fork `Rail-Tooltips & Fokus` 12:05, `OpenScale Crosshairs prüfen` 11:48 running, `Mobile Drawer 340px` gestern unread, `A11y: Fokusrückgabe` 12. Dez, `⋯ mehr (18)`), `starsearch` (8; `Suche: Ranking-Tuning` 13:10, `Bot-Panel kompakt` gestern), `worktree-agent-7f3a9c2e-sidebar-overlay-portrait` (3; `Overlay-Test 1080×1920` 10:02), `kundenprojekt-steimercloud-landingpage-2027-redesign` (1; `Copy Review` 12. Dez), `infra` (5), `notes` (0), `Archiviert (3)`.
- **Explorer-Baum:** `components/` offen (`SessionSidebar.tsx` M, `AppRail.tsx` M, `BotsSection.tsx` M, `SidebarWorkspace.tsx` A), `lib/panel-layout.ts` M, `app/` zu, `docs/design/2026-12-sidebars/` zu. **Badge = 5 überall** (passend zu 4× M + 1× A im sichtbaren Baum; Entscheidung final), in den Zuständen `empty`/`loading`/`error` entsprechend `0`/`…`/`—`.
- **Status-Fuß:** `Agent läuft · 1` (genau eine Sitzung running: `OpenScale Crosshairs prüfen`).
- **Chat:** Topbar-Titel `Sidebar-Redesign: Leitstand`, Subline `~/workspace/omp-web · main`, Status-Chip `42 % · 18k`; User-Nachricht „Bitte die beiden linken Seitenleisten neu ordnen: Rail, Sidebar und Explorer sollen klarer getrennt sein und auf 1024 px mehr Fläche für den Chat lassen.“; Assistant-Absatz, Tool-Zeile `read components/AppRail.tsx` OK, Absatz; Composer mit Modell-Chip `DeepSeek V4 · high` und Senden. Genau ein Wafer (`.os-wafer.chat-wafer`) pro Screen, nur im Chat.

## Owner-Nachtrag 2026-12-18 (umgesetzt)

- **Instrument Marks:** 7×7-Crosshairs an den Kantentreffpunkten Rail/Sidebar × Topbar-Unterkante, Sidebar/Chat × Topbar-Höhe und unten (`.mark-j1/j2/j3`), `--mark-cross` Dark 65 % Weiß, Light `#6f6862`. In Overlay/Mobil ausgeblendet.
- **Stepped Primary Plate:** „+ Neuer Chat“ (`#fff` Dark / `--text` Light, Tinte `#08090b`/`--bg`, 3-px-Staircase-Clip-Path, `.stepped::before`; auch Rail- und Streifen-„+“).
- **Corner-Ticks:** 4-px-L-Klammern an Rail-Buttons, Suchfeld, „+“-Buttons und aktiven Zeilen; Hover wächst auf 8 px (`.tick-corners::after`, `@property --tl`). Touch: 8 px dauerhaft, Aktionen sichtbar.
- **Sektionsheader:** 32-px-Plate-Strip (`--bg-subtle`, Haarlinien oben/unten), klebend beim Scrollen.
- **Workspace-Kopf:** Projektname in Stack Sans Notch 300, 16–17 px.
- **Fokusring:** 2 px Akzent; sichtbar auf Tastatur-/Zustandsfokus.
- **Explorer:** A als unten angedocktes Pane (32-px-Header, 24-px-Zeilen, geänderte Dateien mit M/A-Badge), B als Tab `Dateien`, C als unteres Split-Pane.
- **Bot-Zeilen:** `⋯`-Menü (28×28 Desktop, 44×44 Touch) immer sichtbar zwischen Meta-Spalte und Chevron; passt in 288/296/320 px und im 340-px-Drawer.
- **Projektzeilen:** `⋯` immer sichtbar (offen und eingeklappt); `+` ist Desktop-Hover-/Fokus-Affordance, in Default-Screens nur bei `omp-web` sichtbar (offenes Projekt); auf Touch (≤640 px) sind `+` und `⋯` immer sichtbar (44×44).
- **Schließen-Button:** `×` im Workspace-Kopf von A/C (rechts neben `+`, `aria-label="Seitenleiste schließen"`), 28×28 im Portrait-Overlay, 44×44 mobil (im Drawer unter der Topbar sichtbar), nur im Overlay/Drawer sichtbar, nie in festen Desktop-Spalten; B nutzt den Collapse-Button im Top-Streifen (mobil 44×44). Fokus startet im Drawer, Tab bleibt darin, Schließen gibt den Fokus an den Auslöser zurück.
- **Rail-Tooltips:** reine Labelwerte ohne erfundene Kürzel (`Neuer Chat`, `Projekte`, `Kalender`, `Geplant`, `Skills`, `Newsletter`, `Statistik`, `Einstellungen`, `Seitenleiste`); keine Kürzel-Zusätze in Tooltip-/Title-Texten (die verbleibenden `· M 4 · A 1` sind Git-Statuszähler).
- **Such-Platzhalter A/B:** `Sitzungen, Projekte, Bots …`; voller Text `Sitzungen, Projekte, Bots und Inhalte suchen` nur als `aria-label`. C bleibt bei `Suchen` + `⌘K`.
- **Status-Fuß:** `Agent läuft · 1` (eine laufende Sitzung).

## Screenshots (`shots/`)

41 dauerhafte Referenz-Screenshots (40 Mock + 1 Galerie) unter `shots/`, exakt 1× in Viewportgröße, gerendert mit Firefox 162 headless (WebDriver BiDi, `mock.html?...&embed=1`). Vollständige Tabelle mit Bytes und Metriken pro Shot: `shots/README.md`. Nacharbeit 2026-12-18: 10 Shots neu gerendert (5 mobile offene Drawer, 2 Tooltip-Shots, 3 mobile Overlay-closed; mobiler Drawer unter Topbar, Tooltips ohne Kürzel).

- **A:** 1440×900 alle 13 Zustände Dark + Light-Default; 1024×768 Dark/Light Default; 1080×1920 Dark Default/Overlay-closed + Light Default; 390×844 Dark Default/Overlay-closed/Long-list + Light Default.
- **B:** 1440×900 Dark/Light Default, Dark Collapsed, Dark Files-Tab; 1024×768 und 1080×1920 Dark Default; 390×844 Dark Default/Overlay-closed.
- **C:** 1440×900 Dark/Light Default, Dark Collapsed, Dark Tooltip, Dark Search-Hits; 1024×768 und 1080×1920 Dark Default; 390×844 Dark Default/Overlay-closed.
- **Galerie:** `index-1440x900.png`.
- **Verifikation:** 41/41 PNG-IHDR exakt Soll-Viewport (1×), 0 horizontaler Overflow, 0 `console.error`, 0 externe Requests.

## Motion

- Hover: **200 ms**, `cubic-bezier(0.16, 1, 0.3, 1)`.
- Enter (Drawer, Popover, Palette, Menüs, Grid): **300 ms**, `cubic-bezier(0.16, 1, 0.3, 1)`.
- Exit: **150 ms**.
- `prefers-reduced-motion: reduce` deaktiviert alle Übergänge und Animationen (inkl. Stagger, `@property --tl`-Übergänge, Live-Puls) vollständig. Die Zustände selbst bleiben erhalten.

## Tokens & Fonts

- **Tokens:** 1:1 aus `app/globals.css` übernommen (Light in `:root`, Dark unter `html.dark`). Light ist **bewusst das echte Noctalia-light der App**, nicht das warme Stein-Light des Gestaltungs-Skills — das Mockup soll die reale App-Farbe zeigen; die Skill-Abweichung (falls gewünscht) ist ein eigenes Produktions-Thema und keine Mock-Entscheidung. `--mark-cross` folgt dem Owner-Nachtrag (Dark 65 % Weiß, Light `#6f6862`). Zusätzliche Mock-Variablen: `--plate`, `--plate-ink`, `--wafer-op`, `--scrim`, `--popover-shadow`, `--topbar-h`, `--split`, `--duration-hover/enter/exit`, `--ease-emphasized`.
- **Fonts:** lokal in `fonts/` (Inter, Geist Mono, Stack Sans Notch als WOFF2 inkl. latin-ext; Inter zusätzlich griechisch für „π“), eingebunden über `fonts/fonts.css` mit relativen URLs. Keine externen Font-Requests.

## Was der Mock ist — und was nicht

- **Ist:** eigenständiges, klickbares HTML/CSS/JS- Mockup zur visuellen und verhaltensnahen Abstimmung (alle Zustände, Breakpoints, Themes, Tastaturpfade inkl. angedeuteter Drawer-Fokusfalle, echte DOM-Semantik mit `aria-*`).
- **Ist nicht:** Produktionscode, React-Komponente, i18n-Integration, Backend-Logik, echte Suche, vollständige Fokusfalle der App, Persistenz, vollständiges Screenreader-Audit. `mock.js` rendert die Listen aus statischen Mock-Daten; Interaktionen (Suche, Tabs, Drawer, Splitter, Breiten-Griffe) wirken nur im Mock.
- **Bekannte Grenzen:** Die B-Tabs und der Zeilen-Hover sind bewusst einfach gehalten; die C-Palette sucht über den Mock-Datenbestand (Bots/Projekte/Sitzungen + drei statische Inhaltstreffer) und nicht über Dateien. `state=row-states` fokussiert den Rail-Button „Kalender“ visuell per Klasse, nicht per echtem Fokus (damit Screenshots deterministisch bleiben).
