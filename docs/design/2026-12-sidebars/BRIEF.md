# Brief: Redesign der beiden linken Seitenleisten (OpenScale-Phase)

Stand: **2026-12-18** · Phase: **Design only** (kein Produktionscode, kein
Commit, kein Push, kein Deploy bis zur Owner-Freigabe) · Ordner:
`docs/design/2026-12-sidebars/`

## 0. Owner-Auftrag

> „komplettes Redesign des Layouts der beiden linken Seitenleisten — zuerst
> Planung/Design, kein Produktionscode, kein Push, kein Deploy bis zur
> Owner-Freigabe“ — Owner, 2026-12-18 (Auftrag dieses Designpakets; „dann go“
> für die Designphase).

Owner-Nachtrag 2026-12-18 (dieser Auftrag): `INVENTORY.md` zusätzlich anlegen;
OpenScale Design Skill und `docs/design/2026-12-openscale/` als Vorlage nutzen;
`openscale-redesign-phase` ist Ablauf- und Liefervorlage (INVENTORY,
hand-codierte SVGs, PNG@2x, index.html, DESIGN.md, DECISIONS.md, Variant Board).

## 1. Fokus, Scope und Zielkomponenten

In Scope sind **beide linken Leisten** und ihre Wechselwirkung mit der Shell:

| Fläche | Reale Komponenten | Beleg |
|---|---|---|
| Linke Icon-Leiste | `components/AppRail.tsx` (Desktop-Rail 48 px **und** Drawer-Variante 44 px), Stile `app/globals.css:1709-1793` | `AppShell.tsx:1314-1326,1396-1408` |
| Arbeitsleiste | `components/SessionSidebar.tsx` mit `BotsSection` (`components/BotsSection.tsx`), PROJECTS-Suche + Content-Suche, virtuelle Projekt-/Session-Liste, Worktree-Menüs, `ArchivedSessionsSection`, FileExplorer-Pane (`components/FileExplorer.tsx` inkl. `FileExplorerWindow`), Running-Footer, `OmpUpdateIndicator` | `SessionSidebar.tsx:1173-2292`; `AppShell.tsx:1327-1350` |
| Shell-Rahmen | `AppShell.tsx`: Outer-Flex, Backdrop, Desktop-Rail, `Group`/`Panel`/`Separator`, Sidebar-Panel, mobile Topbar-Trigger (Grid + Sidebar), Topbar-Höhe, `MobileNavGrid`, Explorer-Fenster-Zustand, Panel-Persistenz | `AppShell.tsx:1367-1500,1525-1593,2191-2201,2396-2414` |
| Mobile-Navigation | `components/MobileNavGrid.tsx` (3×3-Grid, nur ≤ 640) | `MobileNavGrid.tsx:70-225`; `globals.css:2653-2733` |
| Zustände/Stores | `lib/panel-layout.ts`, `lib/file-explorer-state.ts`, Unread-/Collapsed-/Removed-Projekte in `SessionSidebar.tsx`, `hooks/useIsMobile.ts`, `useIsSplitViewport` in `AppShell.tsx`, `hooks/useBots.ts`, `hooks/useSessionContentSearch.ts`, `hooks/useKeyboardShortcuts.ts`, `lib/session-row-context-menu.ts` | siehe [`INVENTORY.md`](INVENTORY.md) |

**Nicht in Scope:** Chat-Inhalt, Topbar-Werkzeuge (außer den mobilen
Triggern und ihrer Beziehung zu den Leisten), rechter Datei-Panel-Inhalt,
Server-Routen/API, Auth, Security-Findings (`docs/known-findings.md`), andere
Views (Kalender/Stats/Settings usw. nur als Ziele/aktive Zustände).

**Basis:** [`AUDIT.md`](AUDIT.md) (Ist-Zustand, gemessen aus Code) und
[`INVENTORY.md`](INVENTORY.md) (jede Komponente, Aktion, Zustand, Token, Test).
Die Nav-Dokumente `docs/design/2026-12-nav/NAV-DESIGN.md`,
`docs/design/2026-12-nav/BRIEF.md`, `docs/design/2026-12-nav/gen/DECISIONS.md`
sind **Baseline, nicht bindend**; sie sind teilweise älter als der Code.

## 2. Ist-Kurzfassung (was die Planung wissen muss)

Vollständige Belege in [`AUDIT.md`](AUDIT.md). Die wichtigsten Punkte:

- **Sidebar ist 260 px, nicht 300 px:** `SIDEBAR_DEFAULT_WIDTH = 260`,
  `MIN 180`, `MAX 480` (`lib/panel-layout.ts:22-24`); 300 px steht nur im
  Portrait-Overlay (`globals.css:1674-1675`), nicht in der Spalte. Doku
  `NAV-DESIGN.md:17,45` und `BRIEF.md:25` nennen 300 px.
- **Mobil existieren zwei Navigationen:** Die 44-px-Drawer-Rail ist auf ≤ 640
  sichtbar im Schubfach (`globals.css:1768-1792`, `AppShell.tsx:1314-1326`),
  obwohl daneben das 3×3-`MobileNavGrid` als Ersatz dokumentiert ist
  (`MobileNavGrid.tsx:10-16`, `globals.css:2647-2651`, „Rail entfällt ≤ 640“ in
  `NAV-DESIGN.md:65`). Der Drawer-Inhalt (7–8 Buttons à 44 px = 320/378 px) ist
  breiter als das 280-px-Schubfach → horizontales Scrollen
  (`globals.css:1783`).
- **Touch-Ziele:** Rail 36×36 Desktop (`globals.css:1722-1727`), mobile
  Topbar-Knöpfe 36×36 (`AppShell.tsx:87,1548,1580`), Session-Menü 26×26,
  Projekt-Aktionen 28×28, Fork-Collapse 20×20, Bots-Plus/Menü 24×24,
  Explorer-Toolbar 22×22, Baum-Menü/Chevron 24×24, Restore 24 px hoch. Die
  Touch-Regeln heben nur bestimmte Klassen an (`globals.css:1835-1893`).
- **Scrollmodell:** Äußerer Scroll (`SessionSidebar.tsx:1173`), dazu Bots
  (max. 40 %), Content-Suche (max. 40 %), Virtuoso-Liste (eigener Scroll),
  Explorer (eigener Scroll) und Worktree-Liste (max. 300 px hoch). Mehrere
  Header sind `position:sticky; top:0; z-index:2` (`BotsSection.tsx:191`;
  `SessionSidebar.tsx:1205-1207,2063-2065,2232-2234`), obwohl die Kommentare
  „ein Scroll mit Sticky-Headern“ nennen (`SessionSidebar.tsx:1202-1204`).
- **Overlay/Drawer:** Backdrop-Klick schließt (`AppShell.tsx:1379`), außerdem
  Session-/Neu-/Datei-Auswahl (`AppShell.tsx:826,836,860,1124`); kein
  Esc-Schließen, kein Fokusfang/-rückweg, kein Schließen-Knopf im Drawer.
  Portrait 641–1080 hochkant: Sidebar ist 300-px-Overlay, Toggle nur im 48-px-
  Rail (Topbar-Knöpfe existieren nur ≤ 640), Sidebar startet offen (`AppShell.tsx:283,384-386`,
  `globals.css:1665-1695`).
- **Breakpoints:** `useIsMobile` = ≤ 640 (`hooks/useIsMobile.ts:6`),
  `useIsSplitViewport` = ≥ 960 (`AppShell.tsx:118`). Portrait-Overlay =
  641–1080 hochkant (`globals.css:1665`). 641–959 quer: Sidebar feste Spalte,
  File-Panel Overlay (`globals.css:1910-1967`). Die 480-/380-Queries betreffen
  die Leisten nicht (`globals.css:1208,1346`).
- **Zustände:** Sidebar offen/zu ist nicht persistiert; Panel-Layout schon
  (`omp-app-shell-panel-layout`, `lib/panel-layout.ts:20`). Persistiert sind
  außerdem Explorer-Open (`pi-web:file-explorer:open`,
  `lib/file-explorer-state.ts:1`), Unread, collapsed/removed Projekte
  (`SessionSidebar.tsx:128-132`). Nicht persistiert: expandedProjects,
  collapsedForks, Bot-expanded, Archiv-offen, changesCollapsed.
- **Hält bereits gut:** klare Tokens/Theme-Kontrasttest
  (`lib/theme-contrast.test.mjs:109-124`), 0-Radius/Haarlinien, OpenScale-Dark-
  Palette (`globals.css:210-244`), Menüs über Backdrop (Ebene 300), Explorer-
  Fenster als Dialog (1300), Panel-Persistenz mit 0-Guard, Menü-/Tastaturtests.
- **Doku-Drift 641–1080:** `NAV-DESIGN.md:35` verspricht „641–959 Sidebar als
  Overlay, Toggle im Header“; Code macht Overlay nur hochkant (641–1080) und
  hat dort keinen Header-Toggle, sondern den Rail-Toggle. `NAV-DESIGN.md:22`
  („732 px Chatbreite bei 1080×1920“) entspricht der unbedeckten Fläche bei
  offenem 300-px-Overlay, nicht der Chat-Spalte (1032 px).

## 3. Nummerierte Anforderungen an das Design

Die finale Empfehlungsbasis steht in §6; Optionen/Tradeoffs und die
Owner-Entscheidungen dazu in [`DECISIONS.md`](DECISIONS.md).

1. **Ein Navigationsmodell pro Größe.** Keine zwei sichtbaren
   Navigationselemente für dieselben Ziele: feste Spalte ab ≥ 1024 px im
   Landscape; Overlay für 641–1023 px (quer und hoch) sowie Portrait
   641–1080 px mit 320-px-Sidebar, fixer Rail, Backdrop, Esc, Schließen-Button,
   Fokusfang und Fokus-Rückgabe; ≤ 640 bleibt das `MobileNavGrid` die einzige
   globale Navigation, die Drawer-Rail entfällt, der Sidebar-Drawer
   `min(340px, 88vw)` öffnet **unter** der 44-px-Topbar (Trigger bleiben
   erreichbar) mit Backdrop.
2. **Rail als Instrument:** Die Breite legt das Design fest (A „Leitstand“
   56 px, B „Ein Blatt“ keine Rail, C „Werkhalle“ 72 px mit Labels). Die Rail
   trägt die 7 bzw. 8 Ziele (Reihenfolge: Neu, Projects, Kalender, Scheduled,
   Skills, Newsletters, [Stats nur Admin], Settings) + Toggle; aktive View mit
   2–3-px-Akzentkante, `aria-pressed`, sichtbarem Fokus und `aria-label`;
   in A ersetzt ein Custom-Tooltip das native `title`; auf Touch-Geräten
   Ziele ≥ 44×44 px.
3. **Sidebar als Arbeitsbereich:** BOTS, PROJECTS (Suche + Session-Baum),
   EXPLORER, Archived, Running-Footer, Update-Indikator; alle Zustände aus
   [`INVENTORY.md`](INVENTORY.md) sind gestaltet, keine Vereinfachung von
   Labels/Aktionen.
4. **Breiten und Dichte:** Default/Min/Max der Sidebar je Richtung:
   **A 288 / 240 / 420 px**, **B 296 / 248 / 440 px**, **C 320 / 260 / 460 px**;
   Collapse setzt die Breite auf 0; schmale Breiten (am Minimum) und Overlays
   (Portrait 320 px, mobil `min(340px, 88vw)`) sind dargestellt. Zeilenhöhen:
   Sitzung 32 px Desktop / 44 px Touch, Projekt 36 / 44, Bot 44,
   Explorer-Zeile 24 / 36; Touch-Ziele ≥ 44×44 px, Fokusring sichtbar.
5. **Scroll-Architektur:** Ein primärer Scroll für Bots + Projekte + Sitzungen
   + Inhaltstreffer; der Explorer ist ein eigener einklappbarer Bereich unten
   mit eigenem Scroll; **keine 40-%-Deckel** für Bots/Content-Suche.
   Long-Content-Fälle (viele Bots, viele Projekte, viele Sessions, offener
   Explorer, Update-Banner, Running-Footer) bei 1440×900 und 390×844
   durchspielen.
6. **Overlay/Drawer-Interaktion:** Schließen per Button, Backdrop und Esc;
   Fokus beim Öffnen in die Leiste, beim Schließen zurück auf den Auslöser;
   Fokusfalle im Overlay; `aria-expanded`/`aria-controls` an allen Triggern;
   der mobile Drawer öffnet unter der 44-px-Topbar, damit die Trigger sichtbar
   und erreichbar bleiben.
7. **Zustände vollständig:** Default, hover, aktiv/ausgewählt (`--bg-subtle` +
   Akzentkante), laufend/ungelesen, disabled, loading/error/empty (Bots, Liste,
   Content-Suche, Explorer, Update), Menü offen, Inline-Rename, Delete-
   Bestätigung, Worktree dirty/force, Filter aktiv/leer, Explorer-Fenster offen.
   Content-Suche braucht einen sichtbaren Lade-Zustand (Ist fehlt).
8. **OpenScale-Sprache (Skill als Vorlage, keine starre Pflicht):** Dark nutzt
   die App-OpenScale-Tokens (`#08090b`, `#121212`, Mint `#34e3a0`); **Light
   nutzt die bestehenden Noctalia-light-Tokens der App** (`#dcddea`, `#cfd2e4`,
   Akzent `#5058b1`), weil Paletten zur Laufzeit getauscht werden
   (`applyOmpPalette`) und die App keine warm-stone-Palette kennt. Das warme
   OpenScale-Stone-Light ist eine offene Owner-Alternative
   (siehe [`DECISIONS.md`](DECISIONS.md)); die Abweichung ist bewusst und
   begründet. Aus dem Skill als Vorlage übernommen: 0-Radius, 1-px-Haarlinien
   mit Eck-Ticks/Crosshairs, White-Alpha-Elevation (keine schwarzen Schatten),
   Stack Sans Notch 200–300 für Display, Inter für UI/Text, Geist Mono
   uppercase `// LABEL //` für Eyebrows, Mint nur semantisch/aktiv,
   Tabular-Numerals (`tnum`), 300 ms `cubic-bezier(.16,1,.3,1)` für Hover/
   Interaktion, sparsamer Wafer/Sheen, lokale Fonts.
9. **Echte Markup-/Interaktionsnähe:** Mockups nutzen die realen Komponenten-
   namen, Tokens und Labels (z. B. „Hide sidebar“, „PROJECTS“, „BOTS“,
   „EXPLORER“, „Archived“, „Agent running…“, „Update available“) und benennen
   Implementierungsziele; keine erfundenen Features.
10. **Konsistenz mit dem Rest:** Topbar/File-Panel/Explorer-Fenster-Ebenen
    (Menü 300, Explorer 1300, Dialog 1400, Update 700) und die
    Stapelkontext-Regel (kein `z-index` auf Sidebar/Rail/Group auf dem Desktop)
    werden respektiert bzw. im Design dokumentiert.

## 4. Ziel-Viewports und Mockup-Matrix

Alle Mockups sind hand-codierte SVGs + PNG@2x, self-contained, mit lokalen
Fonts (kein CDN). Die drei Richtungen sind **A „Leitstand“**, **B „Ein Blatt“**
und **C „Werkhalle“**; die finale Empfehlung ist A (Details in
[`DECISIONS.md`](DECISIONS.md) und [`DESIGN.md`](DESIGN.md)). Der tatsächliche
SVG-Bestand umfasst **21 Dateien** unter `svg/`:

| Viewport | Was die Mockups zeigen | Abdeckung |
|---|---|---|
| **1440×900** (Desktop) | A: 56-px-Rail + 288-px-Sidebar + Chat, Bots/PROJECTS/Explorer/Update, Custom-Tooltip und offene Menüs; B/C als Vergleichsrichtungen (B 296-px-Einzelspalte mit Tabs, C 72-px-Label-Rail + 320-px-Sidebar mit Split-Pane) | A/B/C Dark; A, B, C Light (je 1440×900); zusätzlich `a-collapsed-1440x900` und `a-explorer-open-1440x900` |
| **1024×768** (Desktop quer, ≥ 1024) | feste Spalte (kein Overlay): Rail + Sidebar (A 288 px) + Chat, File-Panel/Split, Dichte und Breiten an der Untergrenze des festen Modells | A/B/C Dark; A Light |
| **1080×1920** (Portrait-Tablet) | Overlay-Modell: Sidebar 320 px über dem Chat, fixe Rail, Backdrop, Esc/Schließen/Fokusfang-Rahmen, offen + geschlossen, Update/Running unten | A/B/C Dark; A Light |
| **390×844** (Handy) | Topbar 44 px mit Grid- und Sidebar-Trigger; MobileNavGrid als einzige globale Navigation; Sidebar-Drawer `min(340px, 88vw)` **unter** der Topbar, ohne Drawer-Rail; Bots/PROJECTS/Listen/Explorer/Update, Backdrop, Scroll und Touch-Flächen | A/B/C Dark; A Light |

Die 21 SVGs setzen sich zusammen aus 12 Dark-SVGs (A/B/C × vier Viewports),
4 Light-SVGs für A (alle vier Viewports), je 1 Light-SVG für B und C
(1440×900), `a-collapsed-1440x900`, `a-explorer-open-1440x900` und
`variant-board.svg`.
Zustands-Screenshots aus der interaktiven Preview (Sidebar
leer/loading/error, Bots leer/aufgeklappt/Filter/Dialoge, Projekt-/Worktree-
Menü, Session-Rename/Delete-Bestätigung, Content-Suche mit Treffer/truncated/
Fehler/laden, Explorer offen/Changes/Popup-Fenster, Update-Popover usw.)
liegen unter `preview/shots/*.png` (Playwright) und sind in `EVIDENCE.md`
belegt.

## 5. Deliverables (tatsächlicher Paketstand)

Der Sidebar-Designordner `docs/design/2026-12-sidebars/` hat folgende reale
Struktur:

| Artefakt | Inhalt |
|---|---|
| `AUDIT.md` | Ist-Audit mit Datei-/Zeilenbelegen (dieses Paket) |
| `BRIEF.md` | dieser Brief (dieses Paket) |
| `INVENTORY.md` | vollständige Komponenten-/Aktions-/Zustands-/Token-/Testtabelle (dieses Paket) |
| `DESIGN.md` | verbindliche Design-Spezifikation der empfohlenen Richtung A „Leitstand“: Layout, IA, Interaktion, visuelle Tokens, A11y, Komponenten-/Code-Mapping, Devianzen und Begründungen; ersetzt das früher geplante `SPEC.md` |
| `DECISIONS.md` | Richtungs- und Detailentscheidungen mit Optionen/Tradeoffs/Empfehlung + offene Owner-Entscheidungen |
| `ROADMAP.md` | priorisierter Umsetzungsplan nach Owner-Freigabe: Slices, Dateien, Tests/Gates, Rollout/Rollback |
| `EVIDENCE.md` | Prüfbelege: Dateiliste, SVG-XML/IHDR, PNG@2x, Preview-Screenshots, Overflow-/Konsolen-/Font-Checks, Kontraste |
| `README.md` | Einstieg, Leseordnung und Dateikarte des Pakets |
| `svg/` | **21 hand-codierte SVGs**: Richtung A/B/C × 1440×900, 1024×768, 1080×1920, 390×844 in Dark (12); A in Light für alle 4 Viewports (4); B und C in Light je 1440×900 (2); `a-collapsed-1440x900`, `a-explorer-open-1440x900`, `variant-board.svg` (3) |
| `png/` | PNG@2x aller SVGs unter `png/<screen>@2x.png` (z. B. 1440×900 → 2880×1800, 390×844 → 780×1688) |
| `gen/` | Python-Generator (nur stdlib) + `render-png.sh` |
| `fonts/` | lokale WOFF2-Dateien + `fonts.css` |
| `index.html` (Paketwurzel) | Galerie mit allen SVGs/PNGs und Variant Board, Links auf `preview/index.html` und die Dokumente |
| `preview/` | interaktive HTML/CSS/JS-Preview: `index.html`, `mock.html`, `mock.css`, `mock.js`, `fonts/`, `README.md` |
| `preview/shots/*.png` | Playwright-Screenshots der Zustände, Viewports und Themes |
| Variant Board | `svg/variant-board.svg` + `png/variant-board@2x.png` |

Die früher geplante separate `SPEC.md` entfällt: `DESIGN.md` übernimmt die
verbindliche Spezifikation. Das Designpaket ist in dieser Phase vollständig
vorhanden; es wird **nicht** committet, gepusht oder deployt.

## 6. Finale Empfehlungsbasis (Details in DECISIONS.md)

Die folgende Empfehlungsbasis ist im Designpaket umgesetzt und in
[`DECISIONS.md`](DECISIONS.md) mit Optionen/Tradeoffs begründet; offene
Owner-Entscheidungen stehen dort und in §10.

| Thema | Finale Empfehlung |
|---|---|
| **Richtung** | **A „Leitstand“ (empfohlen):** Rail 56 px + Sidebar 288 px + ein Scroll + Bottom-Explorer. **B „Ein Blatt“:** eine 296-px-Spalte mit Tabs Chats\|Dateien + Ansichten-Popover. **C „Werkhalle“:** Label-Rail 72 px + Sidebar 320 px mit Split-Pane + Suchpalette. |
| **Mobile ≤ 640** | `MobileNavGrid` bleibt die einzige globale Navigation; die Drawer-Rail entfällt. Sidebar-Drawer `min(340px, 88vw)` **unter** der 44-px-Topbar (Topbar-Trigger bleiben erreichbar), mit Backdrop. |
| **Breite / Resize** | A Default **288**, Min **240**, Max **420** px (B 296/248/440, C 320/260/460); Prozent-Persistenz in `omp-app-shell-panel-layout`; Collapse setzt die Breite auf 0; Persistenz von offen/zu neu über `omp-web:sidebar-open`. |
| **Overlay-Modell** | Feste Spalte ab ≥ 1024 px im Landscape; Overlay für 641–1023 px (quer und hoch) sowie Portrait 641–1080 px (Sidebar 320 px, Rail fix, Backdrop, Esc, Schließen-Button, Fokusfang + Rückgabe); mobil Drawer 340 px unter der Topbar. |
| **Dichte** | Sitzung 32 px Desktop / 44 px Touch, Projekt 36 / 44, Bot 44, Explorer-Zeile 24 / 36; Touch-Ziele ≥ 44×44 px; Fokusring sichtbar. |
| **Suchen** | Permanentes Suchfeld in A/B (Titel + Inhaltstreffer; ehrlicher Placeholder), Suchpalette in C. |
| **Explorer** | A: unten einklappbar (Default zu, persistiert); B: eigener Tab; C: fester Split (Default 64/36). |

## 7. Akzeptanzkriterien (messbar)

- **Deliverables vollständig:** alle Artefakte aus §5 vorhanden, nicht leer,
  untereinander konsistent (Labels/States gegen `INVENTORY.md` und
  [`DESIGN.md`](DESIGN.md)); die verbindliche Spezifikation liegt in
  `DESIGN.md`.
- **Viewport-/Richtungsabdeckung:** 21 SVGs gemäß §4/§5 (A/B/C in Dark für
  1440×900, 1024×768, 1080×1920, 390×844; A in Light für alle vier Viewports;
  B/C in Light je 1440×900; `a-collapsed-1440x900`,
  `a-explorer-open-1440x900`, `variant-board.svg`); zusätzlich
  `preview/shots/*.png` für Zustände/Viewports/Themes.
- **Keine doppelte Navigation:** auf jedem Mockup ist je Breakpoint genau ein
  Weg zu den globalen Zielen sichtbar; ≤ 640 ist `MobileNavGrid` die einzige
  globale Navigation, die Drawer-Rail entfällt, der Drawer öffnet
  `min(340px, 88vw)` unter der 44-px-Topbar.
- **Dichte/Touch:** Sitzung 32 px Desktop / 44 px Touch, Projekt 36 / 44, Bot
  44, Explorer-Zeile 24 / 36; alle interaktiven Ziele auf Touch ≥ 44×44 px,
  soweit nicht begründet ausgenommen; Fokusring sichtbar.
- **Scroll:** ein primärer Scroll für Bots + Projekte + Sitzungen +
  Inhaltstreffer; Explorer als eigener einklappbarer Bereich unten mit eigenem
  Scroll; keine 40-%-Deckel für Bots/Content-Suche; Long-Content-Fälle
  dargestellt.
- **A11y:** Overlay-Dialog hat Schließen-Button + Esc + Fokusfang und
  Fokus-Rückgabe; alle Toggles mit `aria-expanded`/`aria-controls`; Kontrast
  ≥ 4.5:1 Text / 3:1 Icons in beiden Themes auf effektiven Flächen.
- **OpenScale-Vorlage + Themes:** Skill-Grammatik als Vorlage verwendet
  (0-Radius, Haarlinien, Eck-Ticks/Crosshairs, Stack Sans Notch 200–300,
  Geist Mono `// LABEL //`, Tabular-Numerals, Motion, lokale Fonts, kein CDN);
  Dark = App-OpenScale-Tokens (`#08090b`, `#121212`, Mint `#34e3a0`), **Light
  = bestehende Noctalia-light-Tokens der App** (`#dcddea`, `#cfd2e4`, Akzent
  `#5058b1`); warm-stone Light ist eine dokumentierte offene Alternative in
  `DECISIONS.md`, keine Pflicht.
- **SVG/PNG/Preview:** SVGs valide und hand-codiert; PNGs @2x mit exakten
  Maßen (z. B. 1440×900 → 2880×1800, 390×844 → 780×1688) unter `png/`;
  `index.html` in der Paketwurzel verlinkt alle SVGs/PNGs, das Variant Board,
  `preview/index.html` und die Dokumente; die interaktive Preview ist
  self-contained mit lokalen Fonts.
- **Implementierbarkeit:** jedes Mockup nennt die reale Komponente/Datei und
  Tokens; keine erfundenen Routen/Features; Code-Mapping in `DESIGN.md`.

## 8. Constraints (Verbindlich)

- **Designphase:** kein Produktionscode, keine Build-/Install-/Testläufe nötig,
  **kein Commit (auch kein Designordner-Commit), kein Push, kein Deploy** ohne
  ausdrückliche Owner-Freigabe. Der Designordner ist die Quelle für
  Tokens/Layout (vgl. `openscale-redesign-phase/SKILL.md:68-69`).
- **Lead-Betrieb (Owner-Regel):** Der Design-Lead läuft ausschließlich im
  OMP-Vibe-Mode (interaktives TUI, `/vibe`), Start über
  `orca agent launch --agent omp --worktree <worktree> --surface terminal`,
  kein strukturierter Worker/ACP für Leads. Worker/Subagents im Design dürfen
  strukturiert laufen; sie schreiben nur in den Designordner.
- **Builds:** Falls doch ein Werkzeug/Skript kompiliert oder rendert, gelten
  global maximal 2 parallele Jobs und der globale Build-Lock
  `flock /tmp/omp-global-build.lock -c '<befehl mit job-cap>'` (Rust:
  `CARGO_BUILD_JOBS=2`/`-j 2`, andere: `-j 2`/`*_JOBS=2`); nie zwei Builds
  gleichzeitig. Reine Laufzeit-Tests/Render-Skripte ohne Compile sind frei.
- **Lokale Fonts:** nur selbst gehostete Dateien (im Paket `fonts/` mit
  `fonts.css`, bezogen aus `docs/design/2026-12-openscale/fonts/`), keine
  Google-Fonts/CDN-Requests in HTML/SVG/Mockups.
- **Keine Netzwerk-/Deploy-Aktionen**, keine Secrets/Keys in Dateien oder
  Logs; keine anderen Designordner/Dateien überschreiben.
- **Belege:** Jede Zahl in Design-Dokumenten mit `Datei:Zeile` oder Messung +
  Datum; Unklarheiten als „unklar“ markieren, nicht raten.
- **Handoff:** Design-Lead verifiziert eigene Artefakte (SVG-Validität,
  PNG-Maße, Geometrie, Konsistenz) und berichtet Evidenz; ADA/Orchestrierung
  öffnet keine PNG/SVG-Previews (`openscale-redesign-phase/SKILL.md:19,56-59`).

## 9. Vorlagen & Addendum (Owner-Nachtrag 2026-12-18)

- **OpenScale Design Skill (Vorlage, Owner-Klarstellung; keine starre
  Pflicht):** `/home/steimerbyte/.omp/agent/managed-skills/openscale-design/SKILL.md`.
  Daraus übernommen: `#08090b` Ground / `#121212` Sections für Dark,
  `#1a1a1a`–`#242424` Panels, Weiß `#ededed` statt `#fff`, White-Alpha-
  Elevation, **Radius 0**, 1-px-Haarlinien (8 %/16 % Weiß) mit Crosshairs und
  Corner Ticks, Stack Sans Notch 200–300 für Display, Inter für UI, Geist Mono
  uppercase `// LABEL //`-Eyebrows, Mint `#34e3a0` als einziger semantischer
  Akzent, Rot `#ff6b6b` / Amber `#f5b14b` nur für Fehler/Warnung, Tabular-
  Numerals, Motion ~300 ms `cubic-bezier(.16,1,.3,1)` mit sparsamem Wafer/
  Sheen (`SKILL.md:18-100`). **Light:** Statt der warm-stone Light-Tokens des
  Skills gelten die bestehenden Noctalia-light-Tokens der App (`#dcddea`,
  `#cfd2e4`, Akzent `#5058b1`), weil Paletten zur Laufzeit über
  `applyOmpPalette` getauscht werden und die App keine warm-stone-Palette
  kennt; warmes OpenScale-Stone-Light bleibt eine offene Owner-Alternative
  (siehe `DECISIONS.md`).
- **Repo-Referenzimplementierung:** `docs/design/2026-12-openscale/` mit
  `DESIGN.md` (Tokens/Typo/Raum/Motion/Komponenten-Grammatik, Stand 2026-12-09),
  `fonts/` (lokale WOFF2: Inter, Stack Sans Notch, Geist Mono), `gen/`
  (SVG-Generator), `png/` (`@2x`-PNGs), `shots/`, `index.html`, hand-codierten
  SVGs (`chat.svg`, `projects.svg`, `settings.svg`, `login.svg`, …). Diese
  Dateien sind Vorlage für Tokens/Fonts/Grammatik und lokale Einbindung, nicht
  blind zu kopieren — die Leisten haben eigene Zustände und Interaktionen.
- **Ablauf-/Liefervorlage:** `openscale-redesign-phase`
  (`/home/steimerbyte/.omp/agent/managed-skills/openscale-redesign-phase/SKILL.md`).
  Sie verlangt: zuerst **INVENTORY.md** aller Routen/Screens/Komponenten im
  Scope; dann hand-codierte SVGs (einer pro Screen/Zustand/Viewport), PNG@2x,
  `index.html`, `DESIGN.md`, `DECISIONS.md`, Variant Board; parallele Worker,
  echte Labels, lokale Fonts, kein App-Code in der Designphase
  (`SKILL.md:47`); Lead verifiziert selbst, ADA öffnet keine Previews
  (`SKILL.md:56-59`); nach Owner-Entscheid getrennte Implementierungsphase mit
  Gates/Deploy (`SKILL.md:68-69`).
- **Nav-Audit als Baseline:** `docs/design/2026-12-nav/NAV-DESIGN.md`,
  `docs/design/2026-12-nav/BRIEF.md`, `docs/design/2026-12-nav/gen/DECISIONS.md`
  dokumentieren den älteren Planungsstand (Bottom-Bar, 300 px, Rail entfällt
  mobil, 641–959 Overlay, Entscheidungen A–F) — als Kontext lesen; die
  Abweichungen zum Ist (`AUDIT.md`) und die finalen Richtungs-/Detailentscheidungen
  stehen in `DECISIONS.md` dieses Pakets.

## 10. Offene Owner-Entscheidungen (Details in DECISIONS.md)

Die Empfehlungsbasis ist umgesetzt; der Owner bestätigt bzw. wählt:

1. **Richtung A/B/C:** A „Leitstand“ (empfohlen) oder B „Ein Blatt“ / C
   „Werkhalle“?
2. **Light-Palette:** bestehende Noctalia-light-Tokens der App (`#dcddea`,
   `#cfd2e4`, Akzent `#5058b1`; umgesetzt) oder warmes OpenScale-Stone-Light
   als Alternative?
3. **Breakpoint-Overlay:** feste Spalte ab ≥ 1024 px landscape, Overlay für
   641–1023 px und Portrait 641–1080 px (Sidebar 320 px) — bestätigen?
4. **Rail-Breite:** 56 px in A (empfohlen) vs. 72 px mit Labels in C /
   keine Rail in B?
5. **Explorer-Position:** A unten einklappbar (Default zu, persistiert), B
   eigener Tab oder C fester Split (Default 64/36)?
6. **Suchmodell:** permanentes Suchfeld in A/B (Titel + Inhaltstreffer) oder
   Suchpalette in C?
7. **Persistenz-Umfang:** Sidebar-offen/zu neu über `omp-web:sidebar-open`
   plus Explorer/einklappbarer Zustand — gewünscht?
8. **Drawer-Breite:** mobil `min(340px, 88vw)` unter der 44-px-Topbar —
   bestätigen?

Alle Punkte mit Optionen/Tradeoffs und Empfehlung stehen in
[`DECISIONS.md`](DECISIONS.md).
