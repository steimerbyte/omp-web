# Entscheidungen: Redesign der beiden linken Seitenleisten

Stand: **2026-12-18** · Phase: **Design + Umsetzungsstand C** (Umsetzung im Arbeitsbaum, kein Commit/Push/Deploy) ·
Richtung: **C „Werkhalle“** (Owner-Entscheidung 2026-12-18, verbindlich) ·
Verbindliche Spezifikation: [`DESIGN.md`](DESIGN.md) · Umsetzungsplan: [`ROADMAP.md`](ROADMAP.md) ·
Umsetzungs-Evidenz: [`evidence-c/README.md`](evidence-c/README.md) · Abnahmeprotokoll: [`EVIDENCE.md`](EVIDENCE.md)

Dieses Dokument hat drei Teile:

1. **O1–O8** – Owner-Entscheidungen, **entschieden/bestätigt: C „Werkhalle“** (Owner 2026-12-18).
   Die früheren Richtungen A „Leitstand“ und B „Ein Blatt“ sind **historische Vergleichsrichtungen (nicht umgesetzt)**; sie bleiben in den Optionen und im Vergleichsbestand
   (`svg/`, `png/`, `preview/`) erhalten.
2. **D1–D15** – Detailentscheidungen der verbindlichen Richtung C (verbindlich für die Umsetzung).
3. **Abweichungen** – Widersprüche zwischen Code, Brief, Mock und Spezifikation, jeweils mit
   verbindlicher Auflösung. A1–A18 sind auf die C-Auflösung aktualisiert; A19–A30 sind neue
   C-Abweichungen.

Legende: `[INFERENCE]` = nicht im Browser/Test verifiziert, sondern aus Code/Maßen abgeleitet.
Ist-Belege: [`AUDIT.md`](AUDIT.md), [`INVENTORY.md`](INVENTORY.md), [`BRIEF.md`](BRIEF.md).
C-Mock-Belege: [`preview/mock.html`](preview/mock.html), [`preview/mock.css`](preview/mock.css),
[`preview/mock.js`](preview/mock.js), [`preview/README.md`](preview/README.md),
[`gen/direction_c.py`](gen/direction_c.py), [`gen/_workbench.py`](gen/_workbench.py).

**Umsetzungsstand (2026-12-18):** Richtung C ist im Arbeitsbaum umgesetzt; Evidenz in
[`evidence-c/README.md`](evidence-c/README.md) (13 PNGs + `measure-run2.json`) und
[`EVIDENCE.md`](EVIDENCE.md). Umgesetzte Festlegungen/Präzisierungen: Palette-ARIA (Suchbutton
`aria-haspopup="dialog"`, Container `#sidebar-search-palette` `role="search"`, Input
`role="combobox"` mit `aria-controls`/`aria-expanded`/`aria-activedescendant`, Liste
`role="listbox"`, Optionen `role="option"`; keine `.p-kind`-Badges); Workspace-Menü eigenes Portal
`#ws-menu-c` z 300; Explorer-Kopf 32 px Desktop / 44 px mobil, Badge `5`/`0`/`…`/`—` über
`onChangesSummaryChange` (`ChangesSummary`); mobile Tab-Umschaltung `.c-panes[data-tab="chats"|"files"]`
(kein globales `html[data-tab]`); Footer-Stack Update 32 über Running 28 in `SessionSidebar`
(`<OmpUpdateIndicator/>` nicht mehr in `AppShell`); `--duration-sidebar-instant: 0s` nur CSS-Root,
kein `--sidebar-w` in Produktion; `BotsSection` behält optionale `filter`-Prop; i18n-Kataloge
`en`/`de`/`zh-CN` gepflegt. Gates: Typecheck Exit 0 (7 s), Lint Exit 0 (0 Errors/64 Warnings,
64 s), `test:fast` Exit 1 mit 3613 pass/3 skip/2 fail (nur Baseline-Fails), Coverage-Gate Exit 1
mit 4 Baseline-Verstößen in unveränderten Dateien, **Build Exit 0 (123 s, 1 vorbestehende
Warnung)**. Details/offene Evidenz-Lücken: `evidence-c/README.md`. A-Artefakte (`png/a-*`,
`svg/a-*`, `preview/*`) bleiben unangetastet.

---

## Teil 1: Owner-Entscheidungen (O1–O8) – bestätigt auf C

Alle O-Entscheidungen sind am 2026-12-18 vom Owner auf **Richtung C „Werkhalle“** bestätigt.
A „Leitstand“ und B „Ein Blatt“ sind historische Vergleichsrichtungen (nicht umgesetzt).

### O1 – Richtung

| | Inhalt |
|---|---|
| **Frage** | A „Leitstand“ (historische Vergleichsrichtung), B „Ein Blatt“ (historische Vergleichsrichtung) oder C „Werkhalle“? |
| **Optionen** | **C „Werkhalle“:** Label-Rail 72 px + Sidebar 320 px + Split-Pane (Sitzungen/Explorer) + Suchpalette. **A „Leitstand“ (historische Vergleichsrichtung, nicht umgesetzt):** Rail 56 + Sidebar 288 (hist.) + ein Scroll + Bottom-Explorer. **B „Ein Blatt“ (historische Vergleichsrichtung, nicht umgesetzt):** keine Rail, eine 296-px-Spalte mit Tabs `Chats \| Dateien` + Ansichten-Popover. |
| **Entscheidung** | **C „Werkhalle“ ist verbindlich** (Owner 2026-12-18). Die Umsetzung folgt ausschließlich C: Label-Rail 72 px mit sichtbaren Labels, Sidebar 320 px, Split-Pane 64/36, Suchpalette. |
| **Tradeoff** | C zeigt Rail-Labels und einen permanent sichtbaren Explorer, kostet aber 72 px Rail + 320 px Sidebar Chatfläche (1048 px bei 1440) und teilt die Sidebar in zwei Panes. A/B bleiben als Vergleichsbestand erhalten, werden aber nicht implementiert. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); C-Motive in `svg/c-*.svg` (5), `png/c-*.png`, Preview `dir=c`. |

### O2 – Light-Palette

| | Inhalt |
|---|---|
| **Frage** | Bestehende Noctalia-light-Tokens der App oder warmes OpenScale-Stone-Light? |
| **Optionen** | **Noctalia-light** (`#dcddea`, `#cfd2e4`, Akzent `#5058b1`): identisch mit `app/globals.css:124-168`, funktioniert mit `applyOmpPalette`. **Warmes Stone-Light**: Skill-Palette, aber die App kennt keine warme Palette; Paletten werden zur Laufzeit getauscht. |
| **Entscheidung** | **Light = Noctalia-light** (`#dcddea`, `#cfd2e4`, `#5058b1`) beibehalten; **Dark = App-OpenScale** (`#08090b`, `#121212`, Mint `#34e3a0`). **Kein warmes Stone-Light.** |
| **Tradeoff** | Kein visueller Bruch mit der App und den vorhandenen Kontrasttests; warmes Stone-Light bleibt eine spätere Theme-Entscheidung außerhalb dieses Redesigns. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Mock-Spiegelung `preview/mock.css:20-108`; C-Light-SVG `svg/c-light-1440x900.svg`. |

### O3 – Breakpoint- und Overlay-Modell

| | Inhalt |
|---|---|
| **Frage** | Feste Spalte ab ≥ 1024 px quer, Overlay für 641–1023 px und Portrait 641–1080 px, mobil ≤ 640 px mit Drawer? |
| **Optionen** | **Bisher:** Sidebar feste Spalte bis 640/641, Overlay nur hochkant 641–1080 (`globals.css:1665-1695,1910-1967`), mobil 280-px-Overlay mit Drawer-Rail. **C-Modell:** feste Spalte, Overlay mit Rail, Drawer unter Topbar ohne Rail (unten). |
| **Entscheidung** | **Feste Spalte:** `(min-width: 1024px) and (orientation: landscape)` und `(min-width: 1081px)`. **Overlay:** `(min-width: 641px) and (max-width: 1023px)` sowie `(min-width: 641px) and (max-width: 1080px) and (orientation: portrait)`; Sidebar **320 px ab `left: 72px`** (Rail bleibt fix sichtbar), Backdrop, Esc, Schließen-Button, Fokusfang/-rückgabe. **Mobil ≤ 640:** `MobileNavGrid` ist die einzige Navigation, kein Drawer-Rail; Sidebar-Drawer `min(340px, 88vw)` unter der 44-px-Topbar (`top: calc(44px + env(safe-area-inset-top))`, `height: calc(100dvh - 44px - env(safe-area-inset-top))`, Drawer z 200, Backdrop `top: calc(44px + env(safe-area-inset-top)); left: 0; z 199`, Topbar mobil z 210), `×` 44×44. |
| **Tradeoff** | Ein Navigationsmodell pro Viewport; 1024×768 bleibt feste Spalte. Ein Quadrat wie 1080×1080 fällt per CSS-Query ins Overlay `[INFERENCE]` (Query-Definition, nicht im Browser geprüft). |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Medienabfragen exakt `preview/README.md:47-49`, `preview/mock.css:1916,2000`. |

### O4 – Rail

| | Inhalt |
|---|---|
| **Frage** | Rail-Breite und -Form: 56 px ikonisch (A historisch), 72 px mit Labels (C) oder keine Rail (B historisch)? |
| **Optionen** | **C:** Label-Rail **72 px** mit Brand π und sichtbaren Title-Case-Labels. **A (historisch, nicht umgesetzt):** 56 px Icon-Rail mit Custom-Tooltip. **B (historisch, nicht umgesetzt):** 0 px. |
| **Entscheidung** | **C: 72 px Label-Rail.** Brand π; Labels in **Title Case** („Neu“, „Projekte“, „Kalender“, „Geplant“, „Skills“, „Newsletter“, „Statistik“, „Einstellungen“, „Seitenleiste“); Reihenfolge: Brand → Neu (Platte 64×64 stepped) → Sep → Projekte, Kalender, Geplant, Skills, Newsletter (Gruppe „Arbeit“) → Spacer → Sep → Statistik (nur Admin, sonst ausgeblendet), Einstellungen, Seitenleiste-Toggle als **letztes** Element (Gruppe „System“). Item 72 px breit, min-height 64 px, Icon 20 px + Label Mono 9 px/500 lh 1.2, gap 6 px; Hover `--bg-hover` + `--text`; aktiv 10-%-Akzentmix + `--accent` + `inset 3px 0 0 var(--accent)` + `aria-current="page"`/`aria-pressed`; Fokusring 2 px Offset **−2 px** (Mock `preview/mock.css:501`); kein Custom-Tooltip nötig, `title` nur wo Bestand es hat, keine Kürzel-Suffixe; Toggle `aria-expanded`/`aria-controls="session-sidebar"`, `aria-label` aus `sidebar.hide`/`sidebar.show`. |
| **Tradeoff** | 72 px kosten 16 px mehr als A; dafür sind alle Rail-Ziele sichtbar beschriftet und ohne Hover/Screenreader-Trick lesbar. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Belege `preview/mock.html:124-192`, `preview/mock.css:378,468-505`; Title-Case-Abweichung A19, Light-Kontrast A27. |

### O5 – Sidebar, Explorer-Position, Split-Pane und Palette

| | Inhalt |
|---|---|
| **Frage** | Sidebar-Breite, Explorer-Position und Such-/Split-Aufteilung in C? |
| **Optionen** | **C:** Sidebar **320 / 260 / 460 px**, Split-Pane Sitzungen oben (64 %) / Explorer unten (36 %, immer offen), Suchbutton + Suchpalette. **A (historisch, nicht umgesetzt):** Sidebar 288/240/420 px (hist.), Explorer default zu, permanentes Suchfeld. **B (historisch, nicht umgesetzt):** Tab `Dateien`, 296 px. |
| **Entscheidung** | **C:** Default **320 px**, Min **260**, Max **460** (D1); Prozent-Persistenz in `omp-app-shell-panel-layout` (320/1440 = 22,22 %, 320/1366 = 23,43 %); Collapse setzt Breite 0. Kopf **56 px** (`ws-name` 17 px Stack Sans Notch 300, Pfad mono, Branch-Chip, Neue-Sitzung-Button, `×` nur Overlay/Drawer, 44×44 mobil). Workspace-Name öffnet Projektmenü `wsMenuC` („Projekt wechseln …“, „Worktree anlegen …“, „Worktrees aktualisieren“, „Aus der Seitenleiste entfernen“; mappt auf bestehende Aktionen/Handler; Position left 8/top 56, Breite `calc(100 % - 16px)`, mobil top 56, Menü-Ebene 300). **Suchbutton 36 px** „Suchen“ + `⌘K` statt permanentem Suchfeld (`preview/mock.css:861-882`). **Suchpalette** `.palette`: absolut in der Sidebar, left/right 8, top 100, bottom 8, z 75, Input-Zeile 44 px, Esc-Kbd; mobil top 152, left/right 6, bottom 6, Input-Zeile 48 px, `.p-row` min-height 44. Öffnen/Schließen per Button, `⌘K`/`Ctrl+K` (Toggle: offen → Input fokussieren+selektieren, zu → öffnen), Esc, Outside-Click, Esc-Button; Fokus beim Öffnen ins Input, beim Schließen zurück auf Suchbutton. Treffergruppen (Bots, Projekte, Sitzungen, Inhalte) mit Mark-Snippets; Zustände suchen/leer/Fehler/truncated/loading; nutzt bestehende Suchlogik (`useSessionContentSearch`: min 2, max 100, Debounce 300 ms) + lokale Titel-/Projekt-/Bot-Suche. **Split-Pane** `.c-panes` (Desktop): `c-pane-sessions` oben `flex: 0 0 var(--split)` Default **64 %**, min-height 160 px, **ein** eigener Scroll für Bots+Projekte+Sitzungen+Content-Treffer (kein 40-%-Deckel); 5-px-Splitter `h-splitter` (Haarlinie, Akzentlinie bei hover/focus/drag, `role="separator" aria-orientation="horizontal"`, Pointer-Drag, Doppelklick 64 %, ↑/↓ ±4 %, Clamp `minPct = clamp(160px / Höhe, 10 %, 45 %)`, max 85 %, `aria-valuemin/max/now` in Prozent); Explorer-Pane unten `flex: 1 1 0`, min-height 160 px, eigener Scroll, Kopf 32 px mit Badge und `aria-expanded`, in C **immer offen**, Collapse-Button ausgeblendet; `pi-web:file-explorer:open` wird in C **nicht gelesen/geschrieben**. Mobil C: `c-tabs` (`Chats | Dateien`, `role="tablist"`, `aria-selected`, 36 px, volle Breite) **statt** Split-Pane/Splitter; `data-tab="chats"` zeigt Sitzungen, `"files"` zeigt Explorer; Klick auf Explorer-Kopf wechselt mobil nicht in den Chat-Tab; Palette mobil sichtbar. Footer: unterhalb der Split-Panes Update-Streifen **32 px** (`OmpUpdateIndicator`, Popover-Ebene 700) direkt über Running-Footer **28 px**; Update bleibt funktional. |
| **Tradeoff** | Split-Pane zeigt den Explorer immer, verkleinert aber die Sitzungsliste (Default 64/36); die Palette versteckt die Suche hinter einem Klick, ist aber mächtiger und spart eine permanente Zeile. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Belege `preview/mock.html:372-461,449-456`, `preview/mock.css:861-882,1352-1445,1536-1648,2001-2168`, `preview/mock.js:821-836,921-956`. |

### O6 – Suchmodell

| | Inhalt |
|---|---|
| **Frage** | Permanentes Suchfeld (A/B, historisch) oder Suchpalette (C)? |
| **Optionen** | **C:** Suchbutton + Suchpalette. **A/B (historische Vergleichsrichtungen, nicht umgesetzt):** permanentes Suchfeld 36 px. |
| **Entscheidung** | **C: Suchpalette statt permanentem Suchfeld.** Suchbutton 36 px („Suchen“ + `⌘K`) öffnet `.palette`; Treffer aus lokaler Titel-/Projekt-/Bot-Suche und bestehender Inhalts-Suche (`useSessionContentSearch`: min 2, max 100, Debounce 300 ms); Inhalts-Treffer mit Snippet (Produktion maskiert, `<mark>` nur Mock); Zustände laden/leer/truncated/Fehler; Fokus ins Input, Rückgabe auf Suchbutton; Esc/Außenklick/Esc-Button schließen. |
| **Tradeoff** | Die Palette ist erst nach Klick sichtbar; dafür bleiben Listenfläche und Aufmerksamkeit frei und die Suche deckt Bots, Projekte, Sitzungen und Inhalte in einem Ort ab. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Belege `preview/mock.html:409-416,449-456`, `preview/mock.js:821-836,1125-1142,1170-1179`; `hooks/useSessionContentSearch.ts:35-41`. |

### O7 – Persistenz-Umfang

| | Inhalt |
|---|---|
| **Frage** | Welche Zustände werden in C persistiert? |
| **Optionen** | **C:** `omp-web:sidebar-open` + Panel-Layout-Prozente; Explorer-Key in C ungenutzt; Split nicht persistiert. **A/B (historisch, nicht umgesetzt):** Explorer-Key steuert Bottom-Pane/Tab. |
| **Entscheidung** | **`omp-web:sidebar-open`** (`"true"`/`"false"`, Default offen, nur ≥ 641 px gelesen/geschrieben, mobil nicht geschrieben; Legacy-Keys `omp-sidebar-width`/`omp-right-panel-width` bleiben entfernt). **Layout-Prozente** `omp-app-shell-panel-layout` bleibt (320/260/460; 0-Guard bleibt). **`pi-web:file-explorer:open`** wird in C **nicht gelesen/geschrieben** (bleibt unverändert für Bestand/Explorer-Fenster). **Split-Verhältnis** wird in C **nicht** persistiert (Default 64 %, Reset per Doppelklick). Weitere UI-Zustände bleiben bewusst unpersistiert (expandedProjects, collapsedForks, Archiv, Bots-expanded, changesCollapsed). |
| **Tradeoff** | Ein zusätzlicher Key; dafür öffnet die App auf Desktop/Overlay wieder dort, wo der Nutzer sie verlassen hat, und mobil nie mit blockierendem Drawer. Der Explorer ist in C immer offen und braucht keinen eigenen Key. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Belege `AppShell.tsx:283,400-401`, `lib/panel-layout.ts:20,22-24,110-129`, `lib/file-explorer-state.ts:1-38`. |

### O8 – Drawer-Breite

| | Inhalt |
|---|---|
| **Frage** | Mobil `min(340px, 88vw)` unter der 44-px-Topbar? |
| **Optionen** | **C:** Drawer `min(340px, 88vw)` (bei 390 px: 340 px), `left: 0`, unter der 44-px-Topbar, Backdrop, kein Drawer-Rail, Schließen per Button/Backdrop/Esc, Fokusfang und Rückgabe. **Bisher:** 280-px-Overlay mit Drawer-Rail. |
| **Entscheidung** | **C: Drawer `min(340px, 88vw)` unter der 44-px-Topbar**, kein Rail; Topbar mobil z 210, Drawer z 200, Backdrop `top: calc(44px + env(safe-area-inset-top)); left: 0; z 199`; `×` 44×44; Fokusfang/-rückgabe; `MobileNavGrid` bleibt einzige globale Navigation. |
| **Tradeoff** | 340 px ist breiter als das bisherige 280-px-Overlay (bessere Lesbarkeit der Zeilen) und lässt bei 390 px noch 50 px Rand. Die Topbar bleibt sichtbar und bedienbar. |
| **Status** | **entschieden/bestätigt: C** (Owner 2026-12-18); Belege `preview/mock.css:2000-2050,2091-2163`, `preview/README.md:49`; A9. |

---

## Teil 2: Detailentscheidungen (D1–D15) – Richtung C „Werkhalle“

Richtung C „Werkhalle“ ist verbindlich; A/B sind historische Vergleichsrichtungen (nicht
umgesetzt). Alle Maße sind Design-CSS-Werte und keine Browser-Messungen (`[INFERENCE]`, wo nicht
aus Code belegt).

### D1 – Sidebar-Breiten und Testkonstanten

| | Inhalt |
|---|---|
| **Entscheidung** | C **Default 320 / Min 260 / Max 460 px**. Collapse setzt die Breite auf 0 (bestehendes `collapsible`/`collapsedSize={0}`, `AppShell.tsx:1424-1466`). |
| **Code** | `lib/panel-layout.ts:22-24` führt `SIDEBAR_DEFAULT_WIDTH = 260`, `MIN 180`, `MAX 480` → in S2 auf **320 / 260 / 460** ändern und als benannte Konstanten exportieren, damit Tests und Shell dieselben Zahlen lesen. |
| **Testvertrag** | `lib/panel-layout.test.mjs:27-43` pinnt heute 260 px bei 1440 (18,06 %); neu: 320 px = **22,22 %** bei 1440 und **23,43 %** bei 1366, Default-Summe 100. Normalisierte gespeicherte Layouts bleiben gültig (Prozentformat unverändert); die Library klemmt Pixelwerte auf 260–460. Alte Werte bis 480 werden beim Laden auf 460 geklemmt `[INFERENCE]`. |
| **Begründung** | 320 px gibt Workspace-Kopf, Suchbutton, Split-Pane und Palette (left/right 8) genug Breite; 260 px hält Zeile + Menü/Griffe lesbar; 460 px verhindert eine zu breite Leiste auf großen Screens. |

### D2 – Rail C: 72 px Label-Rail

| | Inhalt |
|---|---|
| **Breite/Grund** | **72 px** (`flex: 0 0 72px` / `--rail-w: 72px`), Grund `var(--bg-panel)`, rechte Haarlinie `var(--border)`, `min-height: 0`, `overflow: visible` (Mock `preview/mock.css:363-378`); Desktop **kein z-index** (D13). |
| **Brand** | **π**, 44 px hoch, zentriert, Stack Sans Notch 28 px / 300, `aria-hidden="true"` (`preview/mock.css:379-392`, `preview/mock.html:128`). |
| **Neue Platte** | „Neu“ als **64×64 stepped plate** (`--plate`/`--plate-ink`, 3-px-Staircase-Clip-Path), Icon 18 px, Label „Neu“ Mono 9 px/500; deaktiviert ohne `sessionCwd` (`sidebar.selectProject`), sonst `sidebar.newSessionTitle` (`preview/mock.html:130-135`, `preview/mock.css:503-505`; `AppRail.tsx:123-136`). |
| **Gruppen/Reihenfolge** | Brand → Neu → Sep → Gruppe **„Arbeit“**: Projekte, Kalender, Geplant, Skills, Newsletter → Spacer → Sep → Gruppe **„System“**: Statistik (**nur Admin**, sonst ausgeblendet), Einstellungen, **Seitenleiste-Toggle als letztes Element**. Mock: `preview/mock.html:127-192`; SVG-Generator abweichend historisch (A19). |
| **Sichtbare Labels (Title Case)** | „Neu“ (`sidebar.new`), „Projekte“ (`sidebar.projects`), „Kalender“ (`appRail.calendarLabel`), „Geplant“ (`appRail.scheduledLabel`), „Skills“ (`skills.title`), „Newsletter“ (`newsletters.title`), „Statistik“ (`stats.open`), „Einstellungen“ (`common.settings`), „Seitenleiste“ (`appRail.sidebarLabel`). `aria-label`/`title` bleiben die bestehenden Aktions-Keys (`sidebar.newSessionTitle`/`sidebar.selectProject`, `projects.title`, `calendar.open`, `scheduled.open`, `skills.title`, `newsletters.open`, `stats.open`, `common.settings`, `sidebar.hide`/`sidebar.show`). Keine Uppercase-Transform, keine Kürzel-Suffixe. |
| **Items** | 72 px breit, **min-height 64 px**, Spalte zentriert, gap 6 px, Padding 6/0/4; Icon **20 px**; Label Geist Mono **9 px / 500**, line-height 1.2, **Title Case** ohne `text-transform` (Mock-CSS hat Uppercase → A19); Hover `--bg-hover` + `--text`; aktiv `color-mix(in srgb, var(--accent) 10%, transparent)` + `--accent` + `inset 3px 0 0 var(--accent)` + `aria-current="page"`/`aria-pressed` (A18); Fokusring 2 px `--accent`, Offset **−2 px** (`preview/mock.css:501`); Light-Label-Kontrast: A27. |
| **Ziele/ARIA** | Settings öffnet Settings-Dialog (kein `aria-pressed`); Views `aria-pressed`, aktives Ziel zusätzlich `aria-current="page"`; Toggle `aria-expanded={sidebarOpen}`, `aria-controls="session-sidebar"`, `aria-label` = `sidebar.hide`/`sidebar.show`, sichtbares Label `appRail.sidebarLabel`; `nav aria-label={appRail.label}` mit zwei Gruppen (`appRail.groupWork`/`groupSystem`, D15); kein Custom-Tooltip, `title` nur wo Bestand es hat (Rail-Items behalten `title` aus dem Bestand), keine Kürzel-Suffixe. |
| **Mobil** | Rail entfällt ≤ 640 vollständig; keine Drawer-Rail (`preview/mock.css:2001`; `globals.css:1765-1767` Store-nicht). |

### D3 – Dichte und feste Maße

| Bereich | Wert (C) | Beleg/Quelle |
|---|---|---|
| Rail C | **72 px** breit; Item 72 × min. 64 px, Icon 20 px, Label Mono 9/500 lh 1.2, gap 6 px; Brand π 44 px (28/300); Neu-Platte 64×64 | `preview/mock.css:379-392,468-505`; `preview/mock.html:127-192`; D2 |
| Sidebar C | Default **320**, Min **260**, Max **460 px** | D1; `preview/mock.html:458` (`aria-valuemin="260" aria-valuemax="460"`) |
| Workspace-Kopf | **56 px** hoch; Name Stack Sans Notch 300, **17 px** (Desktop und mobil; Mock-CSS 16,5 px = Rundungsdifferenz, A3); Pfad Mono 10 px; Branch-Chip 22 px (mobil 26 px); „+“ 28×28 (mobil 44×44); `×` nur Overlay/Drawer 28×28 (mobil 44×44) | `preview/mock.css:738-807,2092-2100`; `gen/_workbench.py:423-428`; A3 |
| Suchbutton | **36 px** hoch, volle Breite minus 24 px, `user-bg`, 1-px-Border, Icon 14 px, Label Mono 11 px, `kbd` rechts; mobil 44 px (Mock) / 36-px-Visual mit 44er-Treffer | `preview/mock.css:861-882,2103`; Mock `preview/mock.html:409-416` |
| Sektions-Plate-Strip | **32 px** hoch, `--bg-subtle`, Haarlinien oben/unten, sticky; Explorer-Kopf **32 px** (mobil 44 px) | `preview/mock.css:890-900,1272-1279,2124-2128`; D8 |
| Bot-Zeile | **44 px** (Desktop und Touch) | `preview/mock.css:927-934,2108` |
| Projekt-Zeile | **36 px** Desktop / **44 px** Touch | `preview/mock.css:1026-1032,2114` |
| Session-Zeile | **32 px** Desktop / **44 px** Touch | `preview/mock.css:1081-1087,2120` |
| Explorer-Zeile | **24 px** Desktop / **36 px** Touch (Trefferfläche 44 via `::after`); Mock mobil 44 px = Mock-Abweichung (A10) | `FileExplorer.tsx:1465-1467,1862`; `FileExplorer.unit.test.mjs:442` |
| Splitter | **5 px** (`h-splitter`, Hairline/Akzentlinie), Explorer-Pane min-height **160 px** | `preview/mock.css:1368-1404,1438`; D6; A23 |
| Palette | Input-Zeile **44 px** Desktop / **48 px** mobil; `.p-row` min-height **36 px** Desktop / **44 px** mobil; `.p-content-row` mobil min-height 44 px; mobil top 152, left/right 6, bottom 6 | `preview/mock.css:1551-1599,1613-1643,2160-2163`; D5 |
| Running-Footer | **28 px** | `SessionSidebar.tsx:2138-2168`; `preview/mock.css` `.agent-foot` |
| Update-Streifen | **32 px** (min-height 32, volle Breite), direkt **über** dem Running-Footer; Ist minHeight 34 (`OmpUpdateIndicator.tsx:162`) | D2, A15 |
| Topbar | Desktop 48 px, mobil **44 px** + Safe-Area; mobile Trigger Grid/Sidebar **44×44** (`MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44`); Desktop-Trigger 36×36, Freiraum/Tab-Leiste 36 | `AppShell.tsx:87,1529,1548,1580,1931`; A11 |
| Touch-Ziele | ≥ 44×44 px für alle primären Ziele; sichtbarer Fokusring 2 px `--accent` (Rail Offset −2 px per Mock, übrige Offset 2 px) | Brief §3 Nr. 4; `AUDIT.md:478-486`; `preview/mock.css:501` |

### D4 – Scrollarchitektur: ein Sitzungs-Scroll + ein Explorer-Scroll

- **Entscheidung:** Im Desktop-Split-Pane hat **`c-pane-sessions`** genau **einen** eigenen Scroll
  für Content-Treffer, **BOTS**, **PROJECTS** (Suche, Session-Baum, „Mehr anzeigen“) und
  **Archived** (`preview/mock.css:1355-1366`). Es gibt **keine** `maxHeight: 40%`-Deckel für Bots
  oder Content-Suche (`BotsSection.tsx:179`, `SessionSidebar.tsx:1343`) und keinen eigenen Scroll
  für Bots/Content-Treffer.
- **Explorer-Pane** unten hat einen **eigenen** Scroll im Baum (`explorer-c .tree`,
  `preview/mock.css:1440`); sein Header (32 px) und die Splitter-Fläche liegen außerhalb des
  Sitzungs-Scrolls.
- **Sticky-Header:** Jede Sektion ist eine eigene `<section class="sidebar-section">`; nur ihr
  Plate-Strip ist `position: sticky; top: 0; z-index: 1` (innerhalb des jeweiligen Scrolls). CSS-
  Sticky schiebt den vorherigen Header beim nächsten Abschnitt natürlich heraus; nie zwei
  überlappende Sticky-Header.
- **Fußzeilen** (Update-Streifen 32 px, Running-Footer 28 px) liegen fest außerhalb der Panes
  (`flexShrink: 0`); bei Platzmangel schrumpfen ausschließlich die Panes/Scroller `[INFERENCE]`.
- **Mobil:** `c-tabs` schaltet zwischen Sitzungs-Pane (eigener Scroll) und Explorer-Pane (eigener
  Scroll) um; der Splitter ist ausgeblendet (`preview/mock.css:2003,2150-2159`).
- **Begründung:** Der Ist-Zustand hat sechs konkurrierende Scrollflächen (`AUDIT.md:194-224`,
  Befund 7). Die C-Aufteilung reduziert das auf zwei klar getrennte Scrolls (Sitzungen, Explorer).

### D5 – Suche, Suchpalette und Workspace-Menü

- **Suchbutton (statt permanentem Suchfeld):** 36 px hoch, volle Breite minus 24 px, `background:
  var(--user-bg)`, 1-px-`--border`, 0-Radius, Suchicon links, Text `sidebar.searchButton`
  („Suchen“), `kbd` rechts (`⌘K` auf macOS, `Ctrl+K` sonst; kein Kürzel-Suffix im Label),
  `aria-haspopup="dialog"`/`aria-expanded`/`aria-controls="sidebar-search-palette"`; Klick
  öffnet/schließt die Palette (`preview/mock.css:861-882`; `preview/mock.html:409-416`).
- **Workspace-Menü `wsMenuC`:** Workspace-Name/Chevron (`.ws-name-btn`) öffnet ein Menü mit
  `aria-haspopup="menu"`, `aria-expanded`, `aria-controls="ws-menu-c"`; Einträge: **„Projekt
  wechseln …“** (`sidebar.workspaceSwitch`), **„Worktree anlegen …“** (`sidebar.worktreeCreate`),
  **„Worktrees aktualisieren“** (`sidebar.worktreeRefresh`), Trenner, **„Aus der Seitenleiste
  entfernen“** (`sidebar.removeProject`, bestehend). Alle Einträge mappen auf bestehende
  Aktionen/Handler (`sidebar.selectProject`, Worktree-Anlage/-Refresh, `removeProject`); Position
  `left: 8px; top: 56px; width: calc(100% - 16px)`, mobil `top: 56px`, Menü-Ebene **300**;
  **Umsetzung:** eigenes Portal `#ws-menu-c` mit `zIndex: 300` (`preview/mock.html:378-407`,
  `preview/mock.css:671`); kein `⌘P`-Kürzel (A26).
- **Palette `.palette` (Desktop):** `position: absolute; left: 8px; right: 8px; top: 100px;
  bottom: 8px; z-index: 75;` innerhalb der Sidebar; `background: var(--bg-panel)`, 1-px
  `--border-strong`, `box-shadow: var(--sidebar-popover-shadow)`, 0-Radius; Input-Zeile 44 px mit
  Icon, Input (`type="text"`, `role="combobox"`, `aria-label` = `sidebar.paletteLabel`: „Suche“,
  `aria-controls="sidebar-palette-results"`, `aria-expanded`, `aria-autocomplete="list"`,
  `aria-activedescendant`, `sidebar.searchPlaceholder`: **„Projekte, Sitzungen, Bots,
  Dateiinhalte …“**) und Esc-Button (`kbd` Esc, `sidebar.paletteEsc`). **ARIA umgesetzt:**
  Container `#sidebar-search-palette` `role="search"` + `aria-label=sidebar.paletteLabel`;
  Ergebnisliste `role="listbox"` (`aria-busy`), Optionen `role="option"` mit `aria-selected`;
  Leerzustand `.p-empty-title`. Mobil: `top: 152px; left: 6px; right: 6px; bottom: 6px;`,
  Input-Zeile 48 px, `.p-row`/`.p-content-row` min-height 44 px
  (`preview/mock.css:1536-1571,2160-2163`).
- **Öffnen/Schließen/Fokus:** Öffnen per Suchbutton oder `⌘K`/`Ctrl+K`; Schließen per Esc,
  Außenklick (nicht innerhalb Palette/Suchbutton), Esc-Knopf oder Klick auf Suchbutton. Beim
  Öffnen Fokus ins Input (`focus({preventScroll:true})`), beim Schließen Fokus zurück auf den
  Suchbutton; `⌘K`/`Ctrl+K` bei offener Palette fokussiert/selektiert das Input. Mock:
  `preview/mock.js:821-836,1125-1127,1133,1170-1179`.
- **Treffergruppen:** Bots, Projekte, Sitzungen, Inhalte mit `<mark>`-Snippets (Mock
  `preview/mock.js:465-530`), Gruppen-Labels Mono 10 px uppercase, `.p-row` 36/44 px,
  `.p-content-row` 3-zeilig (Titel, Pfad, Snippet); Tastatur ↑/↓ wählt, Enter öffnet, Esc
  schließt (`preview/mock.js:465-470`; Mock-Hinweis). **Umsetzung:** keine `.p-kind`-Badges in
  der Produktion (nur Mock); Meta-Text `--text-muted` (A30). **Leerzustand ohne Eingabe:**
  `sidebar.searchPlaceholder` als Hinweis; **keine Treffer:** `sidebar.paletteEmpty` („Keine
  Treffer“); **Laden:** `sidebar.paletteSearching`/`sidebar.contentSearching`; **Truncated:**
  `sidebar.contentMatchesTruncated`; **Fehler:** `sidebar.contentSearchFailed` + Fehlertext.
- **Datenlogik:** lokale Titel-/Projekt-/Bot-Suche (wie bestehend `BotsSection.tsx:170`,
  `SessionSidebar.tsx:1010-1024`) + Inhalts-Suche über den bestehenden Hook
  `useSessionContentSearch` (mind. **2** Zeichen, max. **100**, Debounce **300 ms**,
  `hooks/useSessionContentSearch.ts:35-41`; `searching`, `truncated`, `error`, `matches`
  `:58-62`). Kein neuer Endpoint, keine Abhängigkeit. Treffer ohne geladene Session bleiben
  sichtbar, aber nicht navigierbar `[INFERENCE]`; Produktion rendert Snippets maskiert, `<mark>`
  ist Mock-Darstellung (`SessionSidebar.tsx:1414-1416`).
- **Entfallen:** permanentes Suchfeld und der alte Key `sidebar.searchProjectsAndSessions`.

### D6 – Split-Pane Explorer: 64/36, Splitter, Tabs mobil

- **Desktop-Panes `.c-panes`:** `display: flex; flex-direction: column; flex: 1 1 auto;
  min-height: 0` (`preview/mock.css:1354`). **Sitzungen oben:** `flex: 0 0 var(--split)`
  (Default `--split: 64%`), `min-height: 160px`, eigener Scroll (D4). **Explorer unten:**
  `flex: 1 1 0`, `min-height: 160px`, eigener Scroll, Kopf **32 px Desktop / 44 px mobil** mit
  Badge, `aria-expanded="true"` und `aria-controls="explorer-tree-pane"`; in C **immer offen**,
  Collapse-Button ausgeblendet (kein Collapse in C; `preview/mock.css:1438-1445,2132`). Im Mock
  ist der Explorer-Header ohne Toggle-Funktion auf Desktop dargestellt (`preview/mock.js:1049-1058`);
  verbindlich bleibt: in C kein Collapse.
- **Splitter `h-splitter`:** 5 px hohe Fläche, `cursor: row-resize`, `touch-action: none`,
  `role="separator"`, `aria-orientation="horizontal"`, `tabindex="0"`, `aria-label` =
  `sidebar.splitHandle` („Sitzungen und Explorer teilen“), `aria-valuemin`/`aria-valuemax`/
  `aria-valuenow` in **Prozent** (A24). Sichtbar: 1-px-Haarlinie (`--border`); bei Hover/Fokus/
  Drag Akzentlinie 2 px (`--accent`); Fokusring 2 px Offset −1 px; Tooltip `.splitter-tip`
  („Ziehen · Doppelklick = 64 %“, Mono 10 px uppercase, z 60 lokal; Mock `preview/mock.css:
  1368-1437`). **Pointer-Drag:** `pointerdown` mit `setPointerCapture`, `pointermove`/`pointerup`/
  `pointercancel`; `raw = ((clientY - rect.top) / rect.height) * 100`;
  `minPct = clamp(160px / Höhe, 10 %, 45 %)` (also `Math.min(45, Math.max(10, 160 /
  rect.height * 100))`), Clamp auf `[minPct, 85]`; `setPointerCapture` in try/catch
  (`preview/mock.js:921-945`; Mock-klemmt zusätzlich 15–85 % → A24). **Doppelklick** setzt auf
  **64 %** zurück (`preview/mock.js:946-949`). **Tastatur:** `ArrowUp`/`ArrowDown` ±4 %
  (`preview/mock.js:950-955`), mit demselben Clamp. **Nicht persistiert** (O7/A21).
- **`pi-web:file-explorer:open`:** wird in C **nicht gelesen/geschrieben**; der bestehende Key
  bleibt für Bestand/Explorer-Fenster unverändert (A22). Der Explorer ist in C immer offen; der
  Badge-/Changed-Zustand bleibt funktional (D7).
- **Mobil C:** `.c-tabs` (`role="tablist"`, `aria-label` = `sidebar.tabsLabel`, zwei Tabs
  `Chats`/`Dateien` mit `role="tab"`, `aria-selected`, 36 px hoch, volle Breite, 44-px-Touch-
  Treffer) **statt** Split-Pane/Splitter; `.h-splitter` ist ausgeblendet
  (`preview/mock.css:2003,2150-2159`); **Umsetzung:** `.c-panes[data-tab="chats"|"files"]`
  steuert die Panes (kein globales `html[data-tab]`); `chats` zeigt Sitzungen, `files` zeigt
  Explorer (`preview/mock.css:2155-2159`); Klick auf den Explorer-Kopf wechselt mobil **nicht**
  in den Chat-Tab (`preview/mock.js:1049-1052`; A25); Palette bleibt auch mobil sichtbar
  (`.palette` top 152/left 6/right 6/bottom 6).
- **Explorer-Baum:** Zeilen 24 px Desktop / 36 px Touch (Trefferfläche 44 via `::after`;
  `FileExplorer.tsx:1465-1467,1862`); Indent 14 px; Toolbar/Chevron/Menü 24×24 (Touch 44);
  Header-ARIA (`aria-expanded="true"`/`aria-controls="explorer-tree-pane"`) umgesetzt;
  `ChangesSummary` wird über `onChangesSummaryChange` an `SessionSidebar` gemeldet.
  **Explorer-Fenster** bleibt
  Radix-Dialog Ebene 1300, innere Dialoge 1400, Baum-Menü darin 1310, `popupOpen`-Meldung an die
  Shell unverändert (`FileExplorer.tsx:568,1008,2945` (plus `popupOpen`-Callback); `AppShell.tsx:1479-1481`).

### D7 – Explorer-Badge: 5, nicht 3

- **Verbindlich:** Das Changed-Badge zeigt im Default-Zustand **5** mit Tooltip
  „5 geänderte Dateien · M 4 · A 1“ (`files.changedBreakdown`); der sichtbare Baum im Mock enthält
  4× `M` (`SessionSidebar.tsx`, `AppRail.tsx`, `BotsSection.tsx`, `lib/panel-layout.ts`) und 1× `A`
  (Mock-Dateiname `SidebarWorkspace.tsx`, `preview/mock.js:96-101`).
- **Zustandswerte:** `empty` → **0**, `loading` → **…**, `error` → **—** (`preview/mock.js:425`).
  **Umsetzung:** `FileExplorer` liefert `ChangesSummary` (`status`/`count`/`modified`/`added`)
  über `onChangesSummaryChange` an `SessionSidebar`; Badge 18×18 mit `data-status`, Tooltip
  `files.changedBreakdown` (bei `ready`) bzw. `sidebar.changedFiles`.
- **Erledigt:** `svg/variant-board.svg` enthält 2× „5 GEÄNDERT“ (`grep -o '[0-9]* GEÄNDERT'`),
  `png/variant-board@2x.png` neu gerendert; Preview (`preview/mock.js:425`), `preview/README.md`
  und Datenbestand sind auf 5; C-Badge in `preview/mock.html:437`.

### D8 – Plate-Strips 32 px (Sidebar-scoped)

- **Entscheidung:** Sektions-Plate-Strips in der Sidebar sind **32 px** hoch (`--bg-subtle` +
  Haarlinien, `preview/mock.css:890-900`), inklusive Explorer-Kopfzeile.
- **Abweichung zum Code:** `.os-plate-strip` in `app/globals.css:2535-2539` ist **34 px** und wird
  auch außerhalb der Sidebar verwendet. Deshalb wird der Wert **nur** für die Sidebar über eine
  neue Variable `--sidebar-plate-h: 32px` gesetzt (Klasse `.sidebar-plate-strip`), nicht global
  geändert. So bleibt das übrige Layout unangetastet.
- **Touch:** 32-px-Visual bleibt; Buttons darin bekommen 44×44-Trefferflächen (D3).

### D9 – Tastatur: ⌘K/Ctrl+K, Esc-Schichtung, Fokusfalle

- **⌘K / Ctrl+K (neu, nur Suche/Palette):** In C toggelt der Shortcut die Suchpalette: ist sie
  zu → öffnen und Input fokussieren; ist sie offen → Input fokussieren + selektieren. Der
  Shortcut wird in `AppShell` registriert (global, `keydown`), nur ausgelöst, wenn kein
  Dialog/Menü offen ist; `preventDefault`; in Inputs/Textareas nicht abfangen (Ausnahme:
  Palette-Input selbst). Keine weiteren Rail-Shortcuts; `⌘P` aus dem Mock wird **nicht**
  übernommen (A26); bestehend bleibt nur `Ctrl+Alt+N` (`hooks/useKeyboardShortcuts.ts:61-67`).
- **Esc-Schichtung:** Capture-Listener auf `window` schließt in dieser Reihenfolge: (1) Suchpalette
  (Fokus zurück auf Suchbutton), (2) offenes Menü/Dialog (Radix übernimmt selbst), (3) offenes
  Sidebar-Overlay/den Drawer (Fokus zurück an Trigger, `preventDefault` +
  `stopImmediatePropagation`), (4) sonst bleibt Esc = Agent stoppen
  (`hooks/useKeyboardShortcuts.ts:50-59`, `preview/mock.js:1132-1142`).
- **Fokus:** Overlay/Drawer: beim Öffnen Fokus in die Leiste (Schließen-Button) und Fokusfalle
  per Tab/Shift+Tab (`preview/mock.js:1143-1169`); beim Schließen zurück an den auslösenden
  Trigger. Palette: Fokus ins Input, beim Schließen zurück auf den Suchbutton. Menü: Fokus aufs
  erste Menüelement, Esc schließt und gibt Fokus an den Trigger zurück.
- **Reduced Motion:** Übergänge aus; Zustände, Fokus und Sichtbarkeit bleiben erhalten.

### D10 – Rail-Zustände, ARIA und Auswahl

- **Rail-Zustände:** Grund `var(--bg-panel)`; Hover `--bg-hover` + `--text`; aktiv
  **10-%-Akzentmix** `color-mix(in srgb, var(--accent) 10%, transparent)` + Text `--accent` +
  **3-px-Akzentkante links** (`inset 3px 0 0 var(--accent)`) + `aria-current="page"`/`aria-pressed`
  (A18; `preview/mock.css:496-500`); Stats nur Admin; Neu deaktiviert ohne `sessionCwd`;
  Fokusring 2 px Offset −2 px (`preview/mock.css:501-502`); Light-Label-Kontrast: A27 (Label
  `--text`, Icon/Kante `--accent`). **Kein Custom-Tooltip** (Labels sichtbar); `title` nur wo
  Bestand es hat, keine Kürzel-Suffixe.
- **Zeilen-Auswahl:** selektierte Session-/Projektzeilen tragen die 3-px-Kante
  `inset 3px 0 0 var(--accent)` + **`--bg-selected`** (nicht der 10-%-Akzentmix, nicht
  `--bg-subtle`; Begründung DESIGN §6.1/A18) und `aria-current`/`aria-selected` wie im Bestand.
- **Weitere Zeilen:** Hover `--bg-hover` + `--text`; Fokus sichtbar 2 px `--accent`, Offset 2 px
  (bestehend; Mock setzt bei Rail/Splitter negative Offsets, D2/D6); laufend Live-Punkt 14 px,
  ungelesen 6-px-Punkt; Disabled `--text-muted`/`--text-dim`; Skeleton in echter Zeilenhöhe
  (`aria-busy="true"`); Touch 44 px und Aktionen immer sichtbar.
- **Kein z-index** auf der Desktop-Rail (Stapelkontext-Regel, D13).

### D11 – Overlay/Drawer: Geometrie, Schließen, ARIA

- **Overlay (641–1023 quer/hoch, Portrait 641–1080):** Sidebar **320 px ab `left: 72px`**
  (C-Rail bleibt fix sichtbar), `top: 0`, `bottom: 0`, `height: 100dvh`, `z-index: 200`; Backdrop
  `position: fixed`, `left: 72px`, sonst `inset: 0`, `z-index: 199`, `background:
  var(--sidebar-scrim)` (`color-mix(in srgb, #000 40%, transparent)`); Klick auf Backdrop
  schließt (`preview/mock.css:1916-1963`). Schließen per Button `×` **28×28** im Workspace-Kopf
  (mobil 44×44), `aria-label` = `sidebar.close`, `aria-controls="session-sidebar"`, Backdrop und
  `Escape`. Trigger ist der Rail-Toggle (`aria-expanded`/`aria-controls="session-sidebar"`).
- **Mobil ≤ 640:** Drawer `min(340px, 88vw)`, `left: 0`, **unter** der 44-px-Topbar
  (`top: calc(44px + env(safe-area-inset-top))`, `height: calc(100dvh - 44px - env(safe-area-inset-top))`),
  `z-index: 200`, Safe-Area-Padding unten/links; Backdrop `top: calc(44px + env(safe-area-inset-top));
  left: 0; z-index: 199`; Topbar mobil `position: relative; z-index: 210` (nur in der
  ≤-640-Query), damit Trigger über Backdrop/Drawer bleiben (`preview/mock.css:2006-2060`).
  `×`-Button 44×44; **keine Drawer-Rail**; Topbar-Trigger Grid/Sidebar 44×44 (D3, A11);
  `MobileNavGrid` (3×3, 8 Ziele + Neu, Stats nur Admin) bleibt die einzige globale Navigation
  (`MobileNavGrid.tsx:70-225`; `globals.css:2653-2733`).
- **Inhalt im Drawer:** Workspace-Kopf 56, Suchbutton 36, `c-tabs` mobil (Chats/Dateien),
  Sitzungs-Pane bzw. Explorer (immer offen), Update 32, Running 28; alle Zeilen/Aktionen Touch
  44; Palette mobil sichtbar (`top: 152px`).
- **Fokus/ARIA:** Overlay/Drawer-Panel `role="dialog"` + `aria-modal="true"` + `aria-label`
  (Arbeitsbereich); beim Öffnen Fokus auf Schließen-Button, Fokusfalle, beim Schließen zurück an
  Trigger; Backdrop `aria-hidden="true"`; Schließen per Button, Backdrop, Esc (Schichtung D9) und
  bestehende Schließpfade (Session-/Neu-/Datei-Auswahl `AppShell.tsx:826,836,860,1124`).
- **Startzustand:** offen, wenn `omp-web:sidebar-open` fehlt/`"true"`; auf 1080×1920 initial offen
  (Mock); `"false"` → geschlossen; mobil immer geschlossen (D12).

### D12 – Persistenz und Migration

| Schlüssel | Format | Verhalten in C |
|---|---|---|
| `omp-app-shell-panel-layout` (`lib/panel-layout.ts:20`) | JSON `{panelId: percent}` | Bleibt unverändert; Sidebar-Prozente aus neuen Konstanten 320/260/460; 0 wird nicht gespeichert (`lib/panel-layout.ts:110-129`); Pixel außerhalb 260–460 klemmt die Library. |
| `omp-web:sidebar-open` (neu) | `"true"`/`"false"` | Gelesen beim Start nur ≥ 641 px; fehlend = offen; Schreiben nur durch direkte Nutzeraktion (Toggle/Schließen/Öffnen); ≤ 640 wird nicht gelesen und nicht geschrieben. |
| `pi-web:file-explorer:open` (`lib/file-explorer-state.ts:1-38`) | `"true"`/`"false"` | Bleibt für Bestand/Explorer-Fenster unverändert; in C **nicht gelesen/geschrieben** (Explorer immer offen, A22). |
| Split-Verhältnis (kein Key) | – | **Nicht persistiert**; Default 64 %, Reset per Doppelklick; keine neue Storage-Konstante (A21). |
| `omp-web:unread-session-ids`, `omp-web:collapsed-projects`, `omp-web:removed-projects` (`SessionSidebar.tsx:128-132`) | JSON-Arrays | Unverändert. |
| `omp-sidebar-width`, `omp-right-panel-width` | Alt-Pixel-Keys | Werden weiter entfernt (`AppShell.tsx:400-401`). |

- **Neues Modul:** `lib/sidebar-open.ts` analog `lib/file-explorer-state.ts` (Storage-Fehler →
  Default; `try/catch`), plus `lib/sidebar-open.test.mjs`.
- **Alte Prozentwerte:** 19,03 % (260 px bei 1366, alter Default) entspricht exakt dem neuen
  Minimum 260 px und bleibt gültig; 18,06 % (260 px bei 1440) liegt im Bereich [260, 460] `[INFERENCE]`.
  Gespeicherte 480 px werden beim Laden auf 460 px geklemmt `[INFERENCE]` (Library-Clamping,
  nicht im Browser nachgemessen).
- **Kein Schreiben auf mobil:** Drawer startet immer geschlossen; der gespeicherte
  Desktop-/Overlay-Zustand wird nicht überschrieben.

### D13 – Z-Ebenen und Stapelkontext

| Ebene | Element | z-index | Beleg |
|---|---|---|---|
| Flow | Desktop-Rail, Desktop-Sidebar, Group | **kein** `z-index`/`transform` | `AppShell.tsx:1439-1457`; `AppRail.tsx:19-21`; `globals.css:1709-1720` |
| 1 | Sticky Plate-Strip innerhalb der Sektion | `1` | D4/D8; verhindert Überlagerung durch Zeilen |
| 1 | Explorer-Header im eigenen Scroll | `1` | Soll |
| 75 | Suchpalette `.palette` innerhalb der Sidebar | `75` | `preview/mock.css:1536-1550`; kein Konflikt, da absolut in der Sidebar (A20) |
| 199 | Overlay/Drawer-Backdrop | `199` | `AppShell.tsx:1383`; mobil `top: calc(44px + env(safe-area-inset-top)); left: 0` |
| 200 | Sidebar-Overlay/Drawer | `200` | `preview/mock.css:1946,2030`; `globals.css:1677,1991` |
| 210 | Mobile Topbar (nur `max-width: 640px`) | `210` | `preview/mock.css:2052-2060` |
| 220 | Sidebar-Resizer (Desktop) | `220` | `globals.css:1521` |
| 300 | Zeilen-/Projekt-/Bot-/Workspace-Menü / Sidebar-Menüs (Body-Portal) | `300` | `SessionSidebar.tsx:1702`; `preview/mock.css:663` (Workspace-Menü), `FileExplorer.tsx`; Tests pinnen > 250 |
| 500 | Topbar-Panels (bestehend) | `500` | `AppShell.tsx:1941`; Rail-Tooltips entfallen in C (historische A-Lösung) |
| 700 | Update-Popover | `700` | `OmpUpdateIndicator.tsx:201` |
| 1300 / 1310 / 1400 | Explorer-Fenster / Baum-Menü darin / innere Dialoge | `1300` / `1310` / `1400` | `FileExplorer.tsx:568,1008,2945` |

- **Mock-only:** `.sidebar { z-index: 30 }`, `.rail { z-index: 40 }`, `.sec-head { z-index: 6 }`,
  `.h-splitter { z-index: 7 }`, `.splitter-tip { z-index: 60 }`, `.mark { z-index: 65 }`,
  `.popover { z-index: 90 }`, `.tb-menu { z-index: 160 }` (`preview/mock.css:206,374,519,663,733,893,1374,1409,1542`)
  sind reine Mock-Stacking-Werte und werden **nicht** in die Produktion übernommen. Produktion:
  kein z-index auf Desktop-Sidebar/Rail, Sticky-Header 1, Palette 75 innerhalb der Sidebar,
  Menüs 300, Update-Popover 700, Explorer-Fenster 1300/1310/1400.
- Die Palette liegt immer innerhalb der Sidebar (Desktop-Flow, Overlay z 200, Drawer z 200); ihr
  z 75 ordnet sie nur relativ zu Sidebar-Inhalten (Sticky-Header 1) ein, nicht global.

### D14 – Tokens, Motion und Theme-Quelle

- **Farbe:** Dark = App-OpenScale-Tokens (`app/globals.css:216-238`), Light = Noctalia-light
  (`app/globals.css:124-168`), jeweils 1:1 im Mock gespiegelt (`preview/mock.css:20-108`); Light
  = `#dcddea`/`#cfd2e4`/`#5058b1`, Dark = `#08090b`/`#121212`/Mint `#34e3a0`; **kein warmes
  Stone-Light**.
- **CSS-Variablen/Sidebar-Tokens (D14):**
  - `--rail-w: 72px` (C-Rail; Mock `preview/mock.css:113`; in S1 im `globals.css`-Root).
  - `--sidebar-w: 320px` **nur Mock** (`preview/mock.css:113`); Produktion nutzt
    Panel-Layout-Prozente (320/260/460) über `lib/panel-layout.ts`, keine `--sidebar-w`-Quelle.
  - `--split: 64%` Default (Mock `preview/mock.css:64`); Produktion hält das Verhältnis als
    lokalen Split-State/CSS-Variable der Sidebar (nicht persistiert, A21).
  - `--sidebar-plate-h: 32px` (Sidebar-scoped, D8).
  - `--sidebar-scrim: color-mix(in srgb, #000 40%, transparent)`.
  - `--mark-ink` bleibt; `--mark-cross` (Dark 65 % Weiß, Light `var(--mark-ink)`), `--mark-tick`
    (Dark 50 % Weiß, Light `var(--mark-ink)`), `--plate: var(--text)` / `--plate-ink: var(--bg)`
    (Light) bzw. `#ffffff` / `#08090b` (Dark).
  - `--sidebar-popover-shadow: 0 12px 32px -12px #000c` (Produktionsname; Mock nutzt
    `--popover-shadow`, `preview/mock.css:51`; in Produktion für Palette/Popover umgesetzt).
  - **Neu zwingend (Motion):** `--duration-sidebar-hover: 200ms`, `--duration-sidebar-enter:
    300ms`, `--duration-sidebar-exit: 150ms`, `--ease-instrument: cubic-bezier(0.16, 1, 0.3, 1)`
    in `app/globals.css` Root **und** in `components/motion/animations.ts` als
    `DURATION_SIDEBAR_HOVER = 0.2`, `DURATION_SIDEBAR_ENTER = 0.3`, `DURATION_SIDEBAR_EXIT =
    0.15`, `EASE_INSTRUMENT = [0.16, 1, 0.3, 1]`. **Zusätzlich umgesetzt:**
    `--duration-sidebar-instant: 0s` nur im CSS-Root (diskrete `visibility`-Übergangszeit; nicht
    in `animations.ts`).
- **Bestehende App-Tokens bleiben unverändert:** `--duration-hover: 100ms`, `--duration-enter:
  200ms`, `--duration-exit: 100ms` (sowie `--duration-enter-panel`, `--duration-alert`),
  `--ease-standard`, `--ease-emphasized`, `--ease-exit` (`app/globals.css:182-207,244`;
  `animations.ts:30-81`). Die neuen Sidebar-Werte stehen **einmal** im Root (nicht im
  Dark-Block); `components/motion/motion.test.mjs:875-960` rechnet Werte gegeneinander und
  verbietet freie Zeiten/Kurven in `transition:` in `globals.css`/`.tsx`; die Token-Listen
  (`MOTION_TOKENS`/`ALL_DURATIONS`/`EASING_TOKENS`) werden erweitert (S1).
- **Motion-Regeln:** Hover 200 ms, Enter 300 ms, Exit 150 ms, Kurve
  `cubic-bezier(0.16, 1, 0.3, 1)`; ausschließlich `transform`/`opacity`/`filter` animieren.
  Dokumentierte Ausnahmen: bestehende Farb-/Rahmen-/Schatten-Hover-Übergänge (`background-color`,
  `color`, `border-color`) und `@property --tl` (Corner-Tick) laufen über die Tokens/Dauern,
  sofern `motion.test.mjs` sie zulässt; `prefers-reduced-motion: reduce` deaktiviert alle
  Übergänge, Zustände bleiben erhalten. Radius 0 überall (`--radius-control`, `--radius-panel = 0`).
- **Sync-Pflicht:** Werte in `animations.ts` (Sekunden) und `globals.css` (Millisekunden) müssen
  identisch sein (Ausnahme: `--duration-sidebar-instant: 0s` existiert nur in CSS); Tests in
  `lib/theme-tokens.test.mjs` prüfen Theme-Blöcke.

### D15 – i18n und Labels

- **Vorhandene Keys werden wiederverwendet** (nicht neu erfunden): `appRail.label`,
  `sidebar.hide`, `sidebar.show`, `sidebar.new`, `sidebar.newSessionTitle`, `sidebar.refresh`,
  `sidebar.projects`, `sidebar.selectProject`, `sidebar.projectActions`, `sidebar.sessionActions`,
  `sidebar.removeProject` („Aus der Seitenleiste entfernen“), `sidebar.contentMatches`,
  `sidebar.contentMatchesTruncated`, `sidebar.contentSearchFailed`, `sidebar.changedFiles`,
  `sidebar.agentRunning`, `sidebar.archived`, `sidebar.restore`, `sidebar.loading`,
  `sidebar.retry`, `sidebar.filterProjects`, `sidebar.noMatchingProjects`, `sidebar.noSessions`,
  `sidebar.showMore`, `sidebar.showLess`, `sidebar.expandProject`, `sidebar.collapseProject`,
  `projects.title`, `projects.error`, `bots.title`, `bots.new`, `bots.actions`,
  `bots.chatCount`, `bots.empty`, `bots.loading`, `bots.loadFailed`, `calendar.open`,
  `scheduled.open`, `skills.title`, `newsletters.open`, `stats.open`, `common.settings`,
  `files.explorer`, `files.loading`, `files.noFiles`, `files.explorerWindowTitle`,
  `files.changedCount`, `updates.available`, `layout.resizeSidebar`, `mobileNav.open`,
  `mobileNav.close`, `mobileNav.showSidebar`.
  Belege (en.ts/de.ts): `sidebar.hide/show` `:60-61`, `projects.title` `:108`,
  `sidebar.new` `:173`, `sidebar.newSessionTitle` `:174`, `sidebar.projects` `:176`,
  `sidebar.contentMatches`–`sidebar.contentSearchFailed` `:198-200`, `sidebar.removeProject`
  `:205`, `sidebar.worktree*` `:256-266`, `sidebar.changedFiles`–`sidebar.agentRunning`
  `:270-274`, `sidebar.archived`/`sidebar.restore` `:281-282`, `files.explorer` `:309`,
  `files.changedCount` `:310`, `files.explorerWindowTitle` `:349`, `updates.available` `:52`,
  `layout.resizeSidebar` `:170`, `skills.title` `:13`, `common.settings` `:51`,
  `stats.open` `:849`, `newsletters.open` `:898`, `mobileNav.*` `:943-955`, `scheduled.open`
  `:767`; `calendar.open` nur in `de.ts` (Kalender-System, `de.ts:990`).
- **Neue Keys** (umgesetzt in allen drei Katalogen `en.ts`, `de.ts`, `zh-CN.ts` in derselben
  Reihenfolge; `lib/i18n/locale-parity.test.mjs` prüft Vollständigkeit, Reihenfolge und
  Übersetzung für `de` gegen `en`; `zh-CN` wird nach derselben Regel gepflegt; `files.changedBreakdown`
  ist in allen drei Katalogen vorhanden):

| Key | Deutsch | Englisch | zh-CN | Verwendung |
|---|---|---|---|---|
| `sidebar.searchButton` | Suchen | Search | 搜索 | Suchbutton 36 px (löst Palette ab) |
| `sidebar.searchPlaceholder` | Projekte, Sitzungen, Bots, Dateiinhalte … | Projects, sessions, bots, file contents… | 项目、会话、机器人与文件内容… | Palette-Input-Platzhalter |
| `sidebar.paletteLabel` | Suche | Search | 搜索 | `aria-label` Palette/Input (`preview/mock.html:452`) |
| `sidebar.paletteEmpty` | Keine Treffer | No matches | 无匹配结果 | Leerzustand Palette (inkl. Suchbegriff im Mock) |
| `sidebar.paletteSearching` | Suche läuft … | Searching… | 正在搜索… | Lade-/Suchzustand Palette |
| `sidebar.paletteEsc` | Suche schließen | Close search | 关闭搜索 | Esc-Knopf `aria-label` (`preview/mock.html:453`) |
| `sidebar.close` | Seitenleiste schließen | Close sidebar | 关闭侧边栏 | × im Workspace-Kopf (Overlay/Drawer) |
| `sidebar.workspaceSwitch` | Projekt wechseln … | Switch project… | 切换项目… | Projektmenü-Eintrag / Workspace-Kopf `aria-label` |
| `sidebar.worktreeCreate` | Worktree anlegen … | Create worktree… | 创建 worktree… | Projektmenü-Eintrag |
| `sidebar.worktreeRefresh` | Worktrees aktualisieren | Refresh worktrees | 刷新 worktree | Projektmenü-Eintrag |
| `sidebar.tabsLabel` | Bereiche | Sections | 分区 | `aria-label` der mobilen `c-tabs` |
| `sidebar.tabChats` | Chats | Chats | 聊天 | Tab `Chats` mobil (DE = EN → Allowlist) |
| `sidebar.tabFiles` | Dateien | Files | 文件 | Tab `Dateien` mobil |
| `sidebar.splitHandle` | Sitzungen und Explorer teilen | Resize sessions and explorer | 调整会话与文件浏览器 | Splitter `aria-label` |
| `sidebar.contentSearching` | Inhalt wird durchsucht … | Searching content… | 正在搜索内容… | Inhalts-Suche lädt (Palette) |
| `sidebar.contentSearchEmpty` | Keine Treffer im Inhalt | No content matches | 内容中无匹配结果 | Inhalts-Suche leer (Palette) |
| `files.changedBreakdown` | {count} geänderte Dateien · {modified} geändert · {added} hinzugefügt | {count} changed files · {modified} modified · {added} added | {count} 个已更改文件 · {modified} 个修改 · {added} 个新增 | Badge-Tooltip D7 |
| `appRail.calendarLabel` | Kalender | Calendar | 日历 | sichtbares Rail-Label Kalender |
| `appRail.scheduledLabel` | Geplant | Scheduled | 计划 | sichtbares Rail-Label Geplant |
| `appRail.sidebarLabel` | Seitenleiste | Sidebar | 侧边栏 | sichtbares Rail-Label Toggle |
| `appRail.groupWork` | Arbeit | Work | 工作 | Gruppe Arbeitsziele (Rail) |
| `appRail.groupSystem` | System | System | 系统 | Gruppe Systemziele (Rail; EN/DE identisch → Allowlist-Eintrag in `locale-parity.test.mjs` ergänzen) |

- **Nicht benötigt / bewusst nicht erfinden:** `sidebar.explorerAlwaysOpen` entfällt als Key
  (Explorer ist in C immer offen; Kopf nutzt `files.explorer` + `files.changedCount`/
  `files.changedBreakdown`). `sidebar.removeProject` ist vorhanden und wird wiederverwendet.
- **Entfallen:** `sidebar.searchProjectsAndSessions` (wird aus allen Katalogen entfernt);
  `sidebar.searchLabel` und `sidebar.clearSearch` aus der historischen A-Planung entfallen
  (Palette nutzt `sidebar.paletteLabel`/Esc).
- **Label-Konvention:** Sichtbare Rail-Labels in C sind **Title Case** („Neu“, „Projekte“,
  „Kalender“, „Geplant“, „Skills“, „Newsletter“, „Statistik“, „Einstellungen“, „Seitenleiste“,
  `preview/mock.html:128-191`). Keine Uppercase-Kurzlabels, keine Kürzel-Suffixe (A7, A8, A19).
  Sektions-Eyebrows bleiben Uppercase-Mono („BOTS“, „PROJECTS“, „EXPLORER“) wie im Bestand
  (`preview/mock.js:266,334`); Palette-Gruppenlabels ebenfalls Mono-Uppercase (Mock
  `// Projekte //` usw.); Kbd-Hinweise (`⌘K`/`Ctrl+K`) sind Plattform-Shortcuts ohne Zusatztext.

---

## Teil 3: Abweichungen (verbindliche Auflösung)

A1–A18 sind auf die verbindliche C-Richtung aktualisiert; A19–A30 sind neue C-Abweichungen.
A/B-Empfehlungen werden nicht umgesetzt.

| # | Thema | Widerspruch | Verbindliche Auflösung |
|---|---|---|---|
| A1 | Explorer-Badge | **erledigt:** `svg/variant-board.svg` enthält 2× „5 GEÄNDERT“ (`grep -o '[0-9]* GEÄNDERT'` → 2 Treffer), `png/variant-board@2x.png` neu gerendert; Baum/Preview/Datenbestand haben 4× `M` + 1× `A` = **5** (`preview/mock.js:425`, `preview/mock.html:437`, `preview/README.md`). | **5 überall** (C-Badge in der Explorer-Kopfzeile); Zustände 0/…/— (D7). |
| A2 | Plate-Strip-Höhe | Spec/Mock 32 px (`preview/mock.css:890`); bestehende Utility `.os-plate-strip` in `app/globals.css:2535-2539` ist 34 px; `gen/_workbench.py`-Strips sind 32 px. | Sidebar-Strips **32 px** über `--sidebar-plate-h`; globales `.os-plate-strip` bleibt 34 px (D8). |
| A3 | Workspace-Kopf | Mock-CSS `.ws-head` 56 px, `.ws-name` Desktop 16,5 px, mobil 17 px (`preview/mock.css:738-775,2093`); Generator setzt 56 px, Name 17 px (`gen/_workbench.py:423-428`). | **Höhe 56 px, Name 17 px** Stack Sans Notch 300 (Desktop und mobil; Mock-CSS 16,5 px = Rundungsdifferenz); gilt für C unverändert. |
| A4 | Explorer-Höhe | Historische A-Spec verlangte 38 % (140–320 px); C-Mock-CSS nutzt `flex: 0 0 var(--split)` = **64 %** Sitzungen / Rest Explorer mit min-height 160 px (`preview/mock.css:1355-1366,1438`), Generator zeichnet 36 % Explorer (`gen/_workbench.py:1010-1024`). | Für C gilt **Split 64/36** (Default `--split: 64%`), min-height **160 px** je Pane, `flex: 0 0 var(--split)`/`flex: 1 1 0`; `state=explorer-open` setzt im Mock 50/50. Die historische A-Höhe 38 % ist nicht umgesetzt. |
| A5 | Mock-z-index | Mock: `.sidebar{z-index:30}`, `.rail{z-index:40}`, `.sec-head{z-index:6}`, `.palette{z-index:75}`, `.popover{z-index:90}`, `.mark{z-index:65}`, `.tb-menu{z-index:160}` (`preview/mock.css:206,374,519,663,733,893,1542`). Bestand/Spec: Desktop-Sidebar/Rail ohne z-index (`AppShell.tsx:1439-1457`), Sticky-Header 1. | Produktion: **kein z-index** auf Desktop-Rail/Sidebar/Group; Sticky-Plate **1**; Sidebar-Palette **75** (innerhalb Sidebar); Menüs/Popover/Workspace-Menü **300**; Update-Popover **700**; Explorer-Fenster 1300/1310, Dialoge 1400; Drawer 200/Backdrop 199, Topbar mobil 210 (D13). Mock-Werte sind mock-only. |
| A6 | Rail-Reihenfolge | Code/Test: Toggle an erster Stelle (`AppRail.tsx:100-120`, `AppRail.unit.test.mjs:89-111`); Mock C: Reihenfolge Brand → Neu-Platte → Sep → Arbeit (Projekte, Kalender, Geplant, Skills, Newsletter) → Spacer → Sep → System (Statistik, Einstellungen, Toggle zuletzt; `preview/mock.html:127-192`). | **Mock verbindlich:** Toggle ist **letztes Rail-Ziel** (nach Einstellungen) in C; Statistik nur Admin; Neu-Platte oben. Produktion passt `AppRail.tsx` + `AppRail.unit.test.mjs` an (ROADMAP S4); `aria-expanded`/`aria-controls="session-sidebar"` bleiben. |
| A7 | Rail-Tooltips/Kürzel | Historische A-Preview-/Tooltip-Lösung (nicht umgesetzt); App kennt nur `Ctrl+Alt+N` (`hooks/useKeyboardShortcuts.ts:61-67`); Mock-C zeigt Workspace-Menü mit `⌘P` (`preview/mock.html:395`). | C: **keine Custom-Tooltips** (Labels sichtbar); `title` nur wo Bestand es hat; **keine Kürzel-Suffixe**; `⌘K`/`Ctrl+K` neu nur für die Palette (D9); `⌘P` wird nicht übernommen (A26). |
| A8 | C-Rail-Labels | Mock-HTML C: Title Case („Neu“, „Projekte“, …) (`preview/mock.html:128-191`); frühere Planung nannte Uppercase-Kurzlabels; Mock-CSS/SVGs schreiben Uppercase (A19). | **Title Case** = verbindlich (D15); keine Uppercase-Kurzlabels, kein `text-transform: uppercase` in Produktion (A19). |
| A9 | Mobiler Drawer vs. Topbar | Preview korrigiert: `preview/mock.css` ≤ 640: Topbar `z-index: 210`, Drawer `top: calc(44px + env(safe-area-inset-top))`, `height: calc(100dvh - 44px - env(safe-area-inset-top))`, Backdrop ab Topbar-Unterkante `top: calc(44px + env(safe-area-inset-top)); left: 0; z-index: 199`, `×` 44×44 sichtbar; C-Tabs mobil statt Split (`preview/mock.css:2150-2163`); 10 Shots neu gerendert, 26 Kombinationen 0 Fehler. | **Drawer unter Topbar** (wie Spec + SVG + `preview/README.md`); Topbar bleibt über Backdrop/Drawer; in C mobil `c-tabs` (`Chats \| Dateien`) statt Splitter und kein Rail. |
| A10 | Explorer-Zeile Touch | Spec/Tests: 36 px mobil (`FileExplorer.tsx:1466`, `FileExplorer.unit.test.mjs:442`); Mock-CSS setzt mobil `.tree-row { height:44px }` (`preview/mock.css:2131`); Generator variiert 24/26/28 nach Viewport (`gen/_workbench.py:1027`). | **24 px Desktop / 36 px Touch** (visuelle Zeile), Trefferfläche ≥ 44 px via `::after`; Mock 44 px ist verbleibende Mock-Abweichung. |
| A11 | Topbar-Trigger mobil | Ist 36×36 + Test pinnt 36 (`AppShell.tsx:87`, `AppShell.unit.test.mjs:410-411,433`); Spec verlangt Touch-Ziele ≥ 44×44 (`BRIEF.md:124`). | **44×44** mobil (Grid + Sidebar) über `MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44`; Desktop-Trigger 36×36, Topbar-Freiraum/Tab-Leiste 36 bleiben; Topbar bleibt 44 px hoch; Testanpassung S3/S8. |
| A12 | Motion-Tokens | App: 100/200/100 ms und `cubic-bezier(0.33,…)` (`globals.css:182-207`); Mock/Brief: 200/300/150 ms und `cubic-bezier(0.16,1,0.3,1)` (`preview/mock.css:64-68`, `BRIEF.md:152`). `motion.test.mjs` verbietet freie Zeiten/Kurven in `globals.css`. | Bestehende App-Tokens bleiben; **neue** Sidebar-Tokens `--duration-sidebar-hover/-enter/-exit` + `--ease-instrument` in `animations.ts`/`globals.css` (D14); `motion.test.mjs`-Listen erweitern. |
| A13 | 40-%-Deckel | Brief §3 Nr. 5 verbietet 40-%-Deckel (`BRIEF.md:127`); Ist-Code hat `maxHeight:40%` in `BotsSection.tsx:179` und `SessionSidebar.tsx:1343`; vorhandene Kommentare behaupten „ein Scroll“ (`SessionSidebar.tsx:1202-1204`), und die Session-Liste nutzt einen eigenen `react-virtuoso`-Container (`SessionSidebar.tsx:1486-1493`). | **Deckel entfallen**; in C ein Sitzungs-Scroll in `c-pane-sessions` (D4), Bots und Content-Treffer normale Sektionen; der Virtuoso-Container entfällt als eigener Scroll (normale Zeilen im gemeinsamen Scroll, `react-virtuoso` bleibt als Paket unverändert); Explorer eigener Scroll. |
| A14 | `preview/shots/` & `EVIDENCE.md` | `EVIDENCE.md` **vorhanden** (Lead, Designphase); Kopf/Status auf C aktualisiert; `preview/shots/` ist Teil der Lieferung: 41 1×-PNGs (40 Mock + 1 Galerie) + `preview/shots/README.md`; Gesamtbytes **7.035.461**. | Eigene Ordnerzeile in `README.md` (nicht mit `png/` = 21 `@2x`-Motive verwechseln); `EVIDENCE.md` als Abnahmeprotokoll in `README.md`/`index.html` verlinkt. **Produktions-Evidenz (S9) liegt vor:** `evidence-c/` mit 13 PNGs + `measure-run2.json` + `evidence-c/README.md`; `EVIDENCE.md` fortgeschrieben. |
| A15 | Update-Streifen im Mock | Spec: Update-Streifen **32 px über dem Running-Footer**; `OmpUpdateIndicator` Ist minHeight 34 (`OmpUpdateIndicator.tsx:162`); Mock zeigt keinen Update-Streifen (weder HTML noch SVG). | Produktion C: **32 px** (min-height 32, volle Breite, `--bg-subtle`, Warning-Punkt 6 px, öffnet Popover 700), direkt **über** dem 28-px-Running-Footer unterhalb der Split-Panes; Footer-Stack in `SessionSidebar` (`sidebar-footer-stack`), `<OmpUpdateIndicator/>` nicht mehr in `AppShell`; Komponente bleibt funktional. Mock-Nachtrag optional; `updates.available` bleibt Text. |
| A16 | B-Mock-Workspace-Kopf | Historische B-Alternative: Generator B kompakt 48 px/15 px (`gen/_workbench.py:423-428`); Mock-CSS `.ws-head-compact` hat keine eigene Höhenregel, bleibt 56 px. | Nur historische B-Vergleichsrichtung (nicht umgesetzt); für C ohne Belang. |
| A17 | Rail-Item-Größe | Bestand: Desktop-Rail-Buttons 36×36 in 48-px-Rail (`globals.css:1722-1727`); historische A-Rail 44×44 in 56-px-Rail (nicht umgesetzt); C-Mock: `.c-rail-item` 72 px breit × min-height 64 px (`preview/mock.css:468-505`), Neu-Platte 64×64. | **C: Item 72 breit × min. 64 hoch**, Icon 20 px + Label Mono 9/500 lh 1.2, Neu 64×64 stepped; Touch-Ziele ≥ 44 (D2, D3). |
| A18 | Rail-Aktivfläche | Mock C: aktiver Rail-Button mit `color-mix(in srgb, var(--accent) 10%, transparent)` + `color: var(--accent)` + `inset 3px 0 0 var(--accent)` + `aria-current="page"`/`aria-pressed` (`preview/mock.css:496-500`); Bestand: `--bg-subtle` + 3-px-Kante (`globals.css:1740-1756`); Brief §7 nennt `--bg-subtle` + Akzentkante. | **Mock verbindlich:** Rail aktiv = 10-%-Akzentmix + `--accent` + 3-px-Kante + `aria-current="page"`/`aria-pressed`; Zeilen-Auswahl bleibt `--bg-selected` + 3-px-Kante. `--bg-subtle` bleibt für Plate-Strips/ruhige Flächen. Light-Label-Kontrast: A27. |
| A19 | C-Rail-Labels: Title Case vs. Mock-CSS/SVG | Verbindlich laut Owner/D15/A8 ist **Title Case** („Neu“, „Projekte“, …, „Einstellungen“, „Seitenleiste“; `preview/mock.html:128-191`). Mock-CSS `.c-rail-label` setzt `text-transform: uppercase` (`preview/mock.css:486-494`); die 5 C-SVGs und `rail_c` im Generator schreiben Uppercase und unten „OPTIONEN“/„SIDEBAR“ (`gen/_workbench.py:1117-1144`, z. B. `svg/c-1440x900.svg`). | **Produktion: Title Case ohne Uppercase-Transform**, Labels „Einstellungen“/„Seitenleiste“ (`common.settings`, `appRail.sidebarLabel`; Toggle-`aria-label` aus `sidebar.hide/show`); Mock-CSS/SVG-Uppercase ist historischer Mock-Stand und wird nicht nachgezogen. Belege in D2/D15, DESIGN §3/§8.2. |
| A20 | Palette z-index 75 | Mock `.palette { z-index: 75 }` (`preview/mock.css:1536-1550`), `.sidebar { z-index: 30 }` mock-only; Bestand nutzt Menüs 300 (Body-Portal), Overlay/Drawer 200, Update-Popover 700. | **Palette z 75** lokal innerhalb der Sidebar (Desktop-Flow, Overlay z 200, Drawer z 200); kein globales Stacking-Problem, da absolut in der Sidebar; Menüs 300, Dialoge 1300/1400, Update 700 bleiben darüber (D13). |
| A21 | Split-Verhältnis nicht persistiert | Mock startet `--split: 64%` (`preview/mock.css:64`), Splitter-Drag ändert es nur zur Laufzeit (`preview/mock.js:921-956`); A-Doku persistierte den Explorer-Zustand. | **C: Split wird nicht persistiert.** Kein Storage-Key, kein Eintrag in `omp-app-shell-panel-layout`; Default 64 %, Doppelklick setzt auf 64 % zurück, Tastatur ±4 %. Nach Reload gilt wieder 64 %. |
| A22 | `pi-web:file-explorer:open` in C ungenutzt | Bestand `loadExplorerOpen`/`saveExplorerOpen` (`lib/file-explorer-state.ts:1-38`) steuert den Bottom-Explorer (`SessionSidebar.tsx:8,565,2048-2137`). In C ist der Explorer immer offen und nicht einklappbar (`preview/mock.css:1438-1445`). | **C liest/schreibt `pi-web:file-explorer:open` nicht**; Key bleibt unverändert für Bestand/Explorer-Fenster erhalten. Kein Collapse-Button in C; `aria-expanded="true"` bleibt am Explorer-Kopf erhalten. Alte Werte beeinflussen C nicht. |
| A23 | Splitter-Breite/Quelle | Mock-CSS 5 px (`preview/mock.css:1368-1404`), SVG-Generator 4 px (`gen/_workbench.py:969-978`); A4 nannte 36 % Explorer im Generator. | **5 px** (`flex: 0 0 5px`, Haarlinie + Akzentlinie bei Hover/Fokus/Drag, `touch-action: none`, Fokusring 2 px Offset −1 px); 64/36 Default, min-height 160 px je Pane; SVG-Generator 4 px/36 % ist historischer Mock-Stand. |
| A24 | Splitter-ARIA und Klemmung | Mock-HTML: `aria-valuemin="160" aria-valuemax="600" aria-valuenow="64"` (`preview/mock.html:428`, Min/Max in px, Now in %); Mock-JS `setSplit` klemmt hart 15–85 % (`preview/mock.js:593-604`); `onMove` nutzt `minPct = Math.min(45, Math.max(10, 160/rect.height*100))` und `100 - minPct` (`preview/mock.js:931-935`). | **Normativ in Prozent:** `aria-valuemin` = `minPct = clamp(160px/Höhe, 10 %, 45 %)`, `aria-valuemax = 85`, `aria-valuenow` = gerundeter Sitzungsanteil (Default 64). Drag/Keyboard clampen auf `[minPct, 85]`; `ArrowUp/Down` ±4 %, Doppelklick 64 %; CSS `min-height: 160px` sichert die Mindesthöhe zusätzlich. Mock-Hartklemme 15–85 und `100 - minPct` sind mock-only. |
| A25 | Mobile Tabs vs. Explorer-Kopf | Mock: `.c-tabs` nur ≤ 640 sichtbar (`preview/mock.css:1353,2151`), `.h-splitter` mobil ausgeblendet (`:2003`), `explorerHeadC`-Klick auf mobil ignoriert (`preview/mock.js:1049-1052`); Desktop-C hat keinen Collapse. | **Mobil:** Tabs `Chats \| Dateien` (`role="tablist"`, `role="tab"`, `aria-selected`), **`.c-panes[data-tab="chats"\|"files"]`** (kein globales `html[data-tab]`), 36 px volle Breite (44-px-Treffer); Klick auf Explorer-Kopf wechselt nicht in den Chat-Tab. **Desktop:** kein Collapse, Explorer immer offen; Kopf `aria-expanded="true"`. |
| A26 | `⌘P` im Workspace-Menü | Mock-C zeigt im Projektmenü ein `⌘P`-Kbd (`preview/mock.html:395`); die App kennt nur `Ctrl+Alt+N` (`hooks/useKeyboardShortcuts.ts:61-67`). | **Kein `⌘P`** in der Produktion: Menü-Einträge `sidebar.workspaceSwitch`, `sidebar.worktreeCreate`, `sidebar.worktreeRefresh`, `sidebar.removeProject` ohne Kbd-Anzeige; neue Shortcuts nur `⌘K`/`Ctrl+K` (D9). |
| A27 | Light-Kontrast aktives Rail-Label | Owner/Mock: aktiv = 10-%-Akzentmix + Text `--accent` + Kante (`preview/mock.css:496-500`); `--accent` `#5058b1` auf 10-%-Mix über `--bg-panel` `#cfd2e4` erreicht rechnerisch ≈ **3,7:1** (eigene WCAG-Rechnung), unter 4,5:1 für 9-px-Text; auf `--bg-panel` selbst 4,15:1 (DESIGN §10.2). | **Fläche/Mix, 3-px-Kante und Icon bleiben `--accent`**; das 9-px-Label nutzt in **Light `--text`** (≥ 4,5:1), in **Dark `--accent`** (≥ 10:1). Keine Floor-Senkung; `lib/theme-contrast.test.mjs` prüft das Licht-Paar in S1/S8 nach. |
| A28 | Palette-Suche Mock vs. Produktion | Mock-C sucht über Mock-Datenbestand + 3 statische Inhaltstreffer (`preview/mock.js:146-159,465-530`); Produktion hat dynamische Sessions/Projekte/Bots + `useSessionContentSearch` (`min 2, max 100, Debounce 300 ms`). | **Produktion nutzt bestehende Logik:** lokale Bots-/Projekt-/Session-Titel-Suche + `useSessionContentSearch` (limitiert/truncated/error/searching), Treffer ohne geladene Session sichtbar, Snippets maskiert (kein `dangerouslySetInnerHTML`), `<mark>` nur Mock; kein neuer Endpoint, keine neue Abhängigkeit. |
| A29 | Light-Kontrast `--danger` auf Panel/Hover | Eigene WCAG-Rechnung: `--danger` `#a53c59` auf `--bg-panel` `#cfd2e4` = **4,13:1**, auf `--bg-hover` `#c2c6dd` = **3,66:1** (Light; Dark 6,75/6,27). Menü-Zeilen (Workspace-Menü, Zeilenmenüs) zeigen roten Danger-Text auf Panel/Hover; 4,13/3,66 unterschreiten 4,5:1 für 11–12-px-Text. Bestehender Test prüft nur `--danger` auf `--bg` (Light 4,59:1). | **Light:** Danger-Zeilenlabel in `--text` (≥ 7:1), Icon/Kante/Löschhervorhebung `--danger` (≥ 3,66:1, grafisch ≥ 3:1); **Dark:** Label bleibt `--danger` (≥ 6,27:1). Keine Token-Wertänderung; `theme-contrast.test.mjs` ergänzt `--danger`/`--bg-panel` als Symbol-Paar (Floor 3) und `--text`/`--bg-hover` als Textpaar. |
| A30 | `--text-dim` auf Sidebar-Flächen | Mock nutzt `--text-dim` für Meta-Text in der Palette (`.p-group-label`, `.p-row-sub`, `.p-kind`, `.p-content-path`, `preview/mock.css:1574-1641`) auf `--bg-panel`/`--bg-hover`; eigene Rechnung: Light 4,78/4,24, Dark **4,36/4,05** → in Dark auf Panel/Hover und Light auf Hover unter 4,5:1 für 9–10-px-Text. Bestehender Test prüft `--text-dim` nur auf `--bg` (Light 5,32, Dark 4,64). | **Meta-Text in Sidebar/Palette** (Pfade, Untertitel, Gruppenlabels) nutzt `--text-muted` (Light 6,05/5,37, Dark 5,43/5,04 auf Panel/Hover; Selected ≥ 4,61); **keine `.p-kind`-Badges in der Produktion** (Mock nur). `--text-dim` bleibt für dekorative Labels auf `--bg`/Disabled gemäß Bestandstest. Testpaare `--text-muted` auf `--bg-panel`/`--bg-hover`/`--bg-selected` (Floor 4,5) sind ergänzt. |
