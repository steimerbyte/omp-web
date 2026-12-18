# DESIGN.md – Redesign der linken Seitenleisten: Richtung C „Werkhalle“

Stand: **2026-12-18** · Phase: **Design + Umsetzungsstand C** · Verbindliche Richtung: **C „Werkhalle“**
(Owner-Entscheidung 2026-12-18, [`DECISIONS.md`](DECISIONS.md) O1) ·
Verbindliche Spezifikation dieses Dokuments · Umsetzung: [`ROADMAP.md`](ROADMAP.md) ·
Umsetzungs-Evidenz: [`evidence-c/README.md`](evidence-c/README.md)

Die Richtungen A „Leitstand“ und B „Ein Blatt“ sind **historische Vergleichsrichtungen (nicht umgesetzt)**; ihre Bezüge in `svg/`, `png/` und `preview/` dienen nur dem Vergleich. Verbindlich ist ausschließlich Richtung C. Wo Code, Brief, Mock und diese Spezifikation voneinander abweichen, gilt
die Auflösung in `DECISIONS.md` Teil 3 (A1–A30); Abweichungen sind hier an der Stelle als `A<n>`
markiert.

**Belege:** Ist-Zustand mit Zeilenbelegen in [`AUDIT.md`](AUDIT.md), Ziele/Aktionen in
[`INVENTORY.md`](INVENTORY.md), Anforderungen in [`BRIEF.md`](BRIEF.md). C-Mock:
[`preview/mock.html`](preview/mock.html), [`preview/mock.css`](preview/mock.css),
[`preview/mock.js`](preview/mock.js), Breakpoints in [`preview/README.md`](preview/README.md:47-49),
C-Generator [`gen/direction_c.py`](gen/direction_c.py) und
[`gen/_workbench.py`](gen/_workbench.py) (`compose_c:1282`, `rail_c:1117`, `sidebar_c:980`,
`splitter:969`, `layout_metrics:1148`). Maße ohne direkten Codebeleg sind in der Umsetzung zu
messen und hier als Festlegung markiert; aus Geometrie abgeleitete Aussagen sind `[INFERENCE]`.

---

## 1. Zielbild

### 1.1 Leitidee „Werkhalle“

Die beiden linken Seitenleisten werden zu einem zusammenhängenden Arbeitsbereich:

1. **Label-Rail (72 px):** eine schmale, immer sichtbare Spalte links mit Brand π, der
   „Neu“-Platte und neun beschrifteten Zielen in zwei Gruppen („Arbeit“ und „System“). Keine
   Icon-Rätsel, keine Tooltip-Abhängigkeit: jedes Ziel trägt sein Title-Case-Label.
2. **Sidebar (320 px Default):** ein Workspace-Kopf mit Projektname und Branch, ein einzelner
   Suchbutton, darunter zwei Panes — Sitzungen/Bots/Projekte oben, Datei-Explorer unten — getrennt
   durch einen greifbaren 5-px-Splitter (Default 64/36). Der Explorer ist in C immer offen.
3. **Suchpalette:** die Suche ist keine Dauerzeile mehr, sondern eine Palette, die per Klick oder
   `⌘K`/`Ctrl+K` über die Sidebar gelegt wird und Bots, Projekte, Sitzungen und Dateiinhalte
   durchsucht.
4. **Mobil (≤ 640 px):** kein Rail, kein Split — die Sidebar klappt als Drawer unter der
   44-px-Topbar herein; in ihr wechseln zwei Tabs (`Chats | Dateien`) zwischen Sitzungen und
   Explorer. `MobileNavGrid` bleibt die einzige globale Navigation.
5. **Fußzeile:** unter den Panes stehen der Update-Streifen (32 px) direkt über dem
   Running-Footer (28 px); beide bleiben funktional.

Die Werkhalle ist dicht, aber nicht gedrängt: 32/36/44-px-Zeilen, 32-px-Plate-Strips, Mono-Labels
für Instrumente, Stack Sans Notch für den Workspace-Namen, klare Haarlinien statt Karten/Schatten.
Die visuelle Sprache des bestehenden OpenScale-Dark und Noctalia-Light bleibt unverändert.

### 1.2 Gestaltungsprinzipien

| # | Prinzip | Umsetzung in C |
|---|---|---|
| P1 | **Sichtbar statt versteckt** | Rail-Labels sind permanent sichtbar; der Explorer ist immer offen; der Splitter zeigt seinen Zustand (Haarlinie → Akzentlinie + Tooltip). |
| P2 | **Ein Ort pro Aufgabe** | Globale Views in der Rail; Arbeiten am Workspace in der Sidebar (Kopf, Suche, Sitzungen, Explorer); Inhalt im Chat. Mobil übernimmt der Drawer die Sidebar-Aufgaben, das Grid die globalen Ziele. |
| P3 | **Dichte mit klarer Hierarchie** | Mono-Eyebrows (9–10 px) für Sektionen, Inter/Stack Sans für Inhalte, 0-px-Radien, 1-px-Haarlinien; Zeilenhöhen 32/36/44 px Desktop, Touch-Ziele ≥ 44×44 px. |
| P4 | **Instrument statt Dekoration** | Marken-Crosshairs und Corner-Ticks nur an echten Ecken (Junction Rail/Topbar, Rail/Sidebar, Sidebar-Fuß); `--plate`-Streifen in Sektionsköpfen; Motion nur als Zustandswechsel. |
| P5 | **Kein Zustandsverlust** | Alle bestehenden Aktionen, Menüs, Dialoge, Zustände und Tastenkürzel bleiben erhalten (Abschnitt 6.2/6.3); die Palette ist ein neuer Zugang zur vorhandenen Suche, kein neuer Endpoint. |
| P6 | **Barrierearm und übersetzbar** | Fokus sichtbar, Fokusfang in Overlay/Drawer, Esc-Schichtung, Fokus-Rückgabe, ARIA-Attribute, Labels in Title Case, alle neuen Texte in `en`/`de`/`zh-CN` mit Schlüsselparität. |
| P7 | **Reduziert, wo es zählt** | Kein warmes Stone-Light (O2), keine neuen Abhängigkeiten, keine Backend-Änderung, keine Deko-Animation, `prefers-reduced-motion` deaktiviert Übergänge. |

### 1.3 Geltungsbereich

**Im Scope:** `AppRail` (Desktop + Overlay-Rail; nicht mobil), `SessionSidebar` (Kopf,
Workspace-Menü, Suchbutton, Suchpalette, Bots-/Projekt-/Sitzungs-/Archiv-Sektionen, Content-Treffer,
Split-Pane, Explorer-Pane, Running-Footer), `OmpUpdateIndicator` (Höhe/Position), `AppShell`
(Overlay, Drawer, Topbar-Trigger mobil, Persistenz, Splitter-/Fokusverhalten), `MobileNavGrid`
(unverändert in Aufbau/Zielen, nur Einbindung), Explorer-Fenster (bleibt), Tokens/Motion,
i18n, Tests und Dokumentation.

**Nicht im Scope (bleibt funktional und optisch unverändert, soweit nicht unten genannt):**
Chat-Composer, Nachrichtenliste, Topbar-Inhalte (Desktop-Höhe 48, mobile 44, Freiraum/Tab-Leiste
36), rechtes Panel (`--right-panel`-Logik), Terminal, Settings-/Bots-/Newsletter-/Kalender-/
Scheduled-Dialoge, Explorer-Fenster (Radix-Dialog 1300/1400), `MobileNavGrid`-Ziele, Bots-Dialoge,
Backend/API, Theme-Umschalter der App (Themes bleiben `applyOmpPalette`-kompatibel).

### 1.4 Verbindliche Kurzfassung (C)

| Bereich | Festlegung | Referenz |
|---|---|---|
| Richtung | **C „Werkhalle“** (Owner 2026-12-18); A/B historische Vergleichsrichtungen (nicht umgesetzt) | O1, `DECISIONS.md` |
| Rail | **72 px** Label-Rail; Brand π; „Neu“-Platte 64×64; Items 72 × min. 64; Icon 20 + Label Mono 9/500; Title Case; Toggle **zuletzt**; Statistik nur Admin | O4, D2, §3 |
| Sidebar | Default **320**, Min **260**, Max **460** px; Collapse 0; Kopf 56; Workspace-Name 17 px Stack Sans Notch 300 | D1, §4.1–4.2 |
| Suche | Suchbutton **36 px** („Suchen“ + `⌘K`) öffnet Palette (Desktop top 100, left/right 8, bottom 8, z 75; mobil top 152, 6 px Ränder, Input 48; mobil `.p-row` 44) | O5/O6, D5, §4.3–4.5 |
| Split-Pane | `.c-panes`; Sitzungen `flex: 0 0 var(--split)` Default **64 %**, Explorer `flex: 1 1 0`; min-height **160 px** je Pane; **5-px-Splitter**; Doppelklick 64 %; ↑/↓ ±4 %; Klemmung `minPct = clamp(160px/Höhe, 10 %, 45 %)` bis 85 % | O5, D6, §5.1 |
| Explorer | In C **immer offen**, Collapse-Button ausgeblendet, eigener Scroll; `pi-web:file-explorer:open` ungenutzt; Baum 24/36 px (Touch 44) | D6, A10, A22, §5.2–5.3 |
| Mobil | ≤ 640: kein Rail/Splitter, `MobileNavGrid` (3×3) einzige Navigation; Drawer `min(340px, 88vw)` unter 44-px-Topbar; Tabs `Chats \| Dateien` (36 px) statt Split; Palette sichtbar | O3/O8, D11, §7 |
| Overlay | 641–1023 quer/hoch + Portrait 641–1080: Sidebar 320 px ab `left: 72px`, Rail fix, Backdrop, Esc, ×, Fokusfang/-rückgabe | O3, D11, §7.1 |
| Footer | Update-Streifen **32 px** direkt über Running-Footer **28 px**; Update-Popover Ebene 700 | O5, D3, §5.4 |
| Persistenz | `omp-app-shell-panel-layout` (Prozente, 320/260/460); neu `omp-web:sidebar-open` (`"true"`/`"false"`, nur ≥ 641); Explorer-Key in C ungenutzt; Split **nicht** persistiert | O7, D12, §7 |
| Tokens/Motion | Dark OpenScale (`#08090b`/`#121212`/`#34e3a0`), Light Noctalia-light (`#dcddea`/`#cfd2e4`/`#5058b1`); Sidebar-Motion 200/300/150 ms + `cubic-bezier(0.16,1,0.3,1)`; bestehende App-Tokens bleiben; reduced motion aus | O2, D14, §8 |
| i18n | Bestehende Keys wiederverwenden, neue Keys für Palette/Projektmenü/Tabs/Splitter/Rail-Labels; DE/EN/zh-CN paritätisch; keine Kürzel-Suffixe | D15, §9.2 |

---

## 2. Layout und Breakpoints

### 2.1 Verbindliche Medienabfragen

Exakt wie im Mock (`preview/mock.css:1905,1916,2000`) und in `preview/README.md:47-49`:

```css
/* 1) Fixe Spalte: Rail + Sidebar nebeneinander, Chat nimmt den Rest */
@media (min-width: 1024px) and (orientation: landscape),
       (min-width: 1081px) { ... }

/* 2) Overlay: Sidebar liegt über dem Chat, Rail bleibt fest sichtbar */
@media (min-width: 641px) and (max-width: 1023px),
       (min-width: 641px) and (max-width: 1080px) and (orientation: portrait) { ... }

/* 3) Mobil: kein Rail, Drawer unter der 44-px-Topbar, Tabs statt Split */
@media (max-width: 640px) { ... }
```

Folgen daraus:

- **1024×768** ist `min-width: 1024px` und `landscape` → **fixe Spalte** (nicht Overlay).
- **1080×1920** ist `max-width: 1080px` und `portrait` → **Overlay**; die Sidebar ist im
  Startzustand offen (Mock; in der Produktion abhängig von `omp-web:sidebar-open`, Default offen).
- **1080×1080** erfüllt weder `landscape` (CSS: `height >= width` gilt als `portrait`) noch
  `min-width: 1081px` → **Overlay** `[INFERENCE]` (reine CSS-Abfragefolge, nicht im Browser
  gemessen).
- **≤ 640 px** (z. B. 390×844): Mobilmodus; das Rail wird nicht gerendert, der Drawer startet
  geschlossen und schreibt nicht in `omp-web:sidebar-open` (D12).
- Die Abfrage 1 und 2 schließen sich im Bereich 1024–1080 quer nicht aus (Abfrage 1 greift,
  Abfrage 2 hat `max-width: 1023px` bzw. `portrait`). Breiten ≥ 1024 quer sind immer fix.
- **Overlay-Rail** ist die Desktop-Rail (72 px) und bleibt sichtbar; nur die Sidebar wird zum
  Overlay.

### 2.2 Viewport-Matrix

| Viewport | Modus | Rail | Sidebar | Explorer | Topbar | Navigation in der Sidebar |
|---|---|---|---|---|---|---|
| 1440×900 | fix (`≥1024 landscape`) | 72 px sichtbar | 320 px (Default), min 260, max 460 | Split unten, 36 % / min 160 px, 5-px-Splitter, immer offen | 48 px | Kopf, Suchbutton, ein Sitzungs-Scroll + Explorer-Scroll |
| 1024×768 | fix (`≥1024 landscape`) | 72 px | 320 px | Split 64/36 | 48 px | wie 1440×900; Chatfläche 632 px |
| 641–1023 quer/hoch | Overlay | 72 px fix | 320 px ab `left:72px`, `z-index:200` | Split 64/36 | 48 px | wie fix; Backdrop links 72 px; × im Kopf |
| 641–1080 hochkant (z. B. 1080×1920) | Overlay | 72 px fix | 320 px ab `left:72px`, initial offen (Mock) | Split 64/36 | 48 px | wie fix; Chatspalte 1008 px, 688 px unbedeckt |
| ≤ 640 (z. B. 390×844) | Mobil | **entfällt** | Drawer `min(340px, 88vw)`, `left:0`, unter 44-px-Topbar, z 200 | `c-tabs` `Chats \| Dateien`; je eigener Scroll | 44 px + Safe-Area; Trigger 44×44; z 210 | Suchbutton, Tabs, Sitzungen bzw. Explorer, Palette, Footer |

### 2.3 Geometrie und Chatflächen

- **1440×900 fix:** Rail `0–72`, Sidebar `72–392` (320), Chat `392–1440` → **1048 px** Chatbreite.
  Marken-Crosshairs sitzen an den echten Ecken `(72,48)`, `(392,48)`, `(392,900-4)`
  (`gen/_workbench.py:1282-1317`; `preview/mock.css:200-209`).
- **1024×768 fix:** Rail `0–72`, Sidebar `72–392`, Chat `392–1024` → **632 px**.
- **1080×1920 Overlay:** Rail `0–72`; Sidebar `72–392` (320) liegt über der Chatspalte; die
  Chatspalte hinter Sidebar+Backdrop ist `72–1080` = **1008 px** breit; sichtbar/unbedeckt bleiben
  **688 px** (`1080 − 392`), solange das Overlay offen ist `[INFERENCE]` (Arithmetik der
  Mock-Geometrie `gen/_workbench.py:1296-1308`).
- **390×844 mobil:** Topbar 44 px (mit `env(safe-area-inset-top)`), Drawer
  `min(340px, 88vw)` = **340 px** breit, Höhe `100dvh − 44px − safe-area` = **800 px** bei 844 px,
  `left: 0`; Backdrop beginnt unter der Topbar (`top: calc(44px + env(safe-area-inset-top));
  left: 0; z-index: 199`). Kein Rail, kein Splitter (`preview/mock.css:2006-2062`).
- **Sidebar-interne Breiten:** Kopf 56 px; Suchbutton volle Breite minus 24 px (Padding 8/12);
  Palette Desktop `left/right 8, top 100, bottom 8` → Breite 304 px bei 320; mobil `top 152,
  left/right 6, bottom 6` (`preview/mock.css:835-882,1536-1550,2160-2163`).
- **Resize-Griffe:** Desktop-Sidebar nutzt einen vertikalen `resize-handle` am rechten Rand
  (`role="separator" aria-orientation="vertical"`, `aria-valuemin=260`, `aria-valuemax=460`,
  `aria-valuenow=320`; `preview/mock.html:458`), unsichtbar im Overlay/Drawer (`preview/mock.css:1925`).
  Er ist der Ersatz für die entfernten Pixel-Legacy-Keys (D12).

### 2.4 ASCII-Wireframes (C)

**A) 1440×900, fixe Spalte, Default**

```text
┌──────┬──────────────────────────────┬───────────────────────────────────────────────┐
│ Rail │ Sidebar 320                  │ Chat                                          │
│ 72   │ ┌──────────────────────────┐ │ Topbar 48                                     │
│ π    │ │ omp-web            +  ×  │ │                                               │
│      │ │ ~/workspace/omp-web   main││                                               │
│ [Neu]│ ├──────────────────────────┤ │                                               │
│ ──── │ │ [🔍 Suchen          ⌘K]  │ │ 1048 px                                       │
│ Proj │ ├──────────────────────────┤ │                                               │
│ Kal  │ │ ▾ BOTS (2)               │ │                                               │
│ Gepl │ │   Bot-Zeile 44           │ │                                               │
│ Skil │ │ ▾ PROJEKTE (3)           │ │                                               │
│ News │ │   Projekt 36 / Session 32│ │                                               │
│      │ │ ▸ ARCHIVIERT             │ │                                               │
│ (sp) │ │                          │ │                                               │
│ ──── │ ├══════════════════════════┤ │                                               │
│ Stat │ │ // EXPLORER //        (5)│ │  ← Splitter 5 px (Default: Sitzungen 64 %)    │
│ Einst│ │ ▾ components             │ │                                               │
│ Seite│ │   SessionSidebar.tsx  M  │ │                                               │
│      │ │   … (eigener Scroll)     │ │                                               │
│      │ ├──────────────────────────┤ │                                               │
│      │ │ Update-Streifen 32       │ │                                               │
│      │ │ ● Agent läuft · 1   28   │ │                                               │
└──────┴──────────────────────────────┴───────────────────────────────────────────────┘
```

**B) 1080×1920, Overlay (Rail fix, Sidebar 320 ab left 72)**

```text
┌──────┬──────────────────────────────────────────────────────────────────────┐
│ Rail │ Chatspalte 72…1080 (1008 px); 688 px rechts unbedeckt                 │
│ 72   │ ┌──────────────────────────────────────────────────────────────────┐ │
│      │ │ Topbar 48                                                        │ │
│      │ │                                                                  │ │
│      │ │   ┌──────────────────────────────┐                               │ │
│      │ │   │ Sidebar-Overlay 320          │  ← left:72; z-index:200       │ │
│      │ │   │ (fix unter Rail/Topbar)      │    Backdrop ab left:72, z:199 │ │
│      │ │   │ … Kopf, Suche, Split, Foot … │                               │ │
│      │ │   └──────────────────────────────┘                               │ │
│      │ │                                                                  │ │
└──────┴──────────────────────────────────────────────────────────────────────┘
```

**C) 390×844, Mobil (Topbar 44, Drawer 340, Tabs)**

```text
┌───────────────────────────────────────┐
│ ☰   omp-web                    ⋯   44  │ ← Topbar mobil z 210, Trigger 44×44
├───────────────────────────────────────┤
│ ┌───────────────────────────────────┐ │
│ │ omp-web                +   × 44   │ │ ← Drawer min(340px,88vw)=340, top 44,
│ │ ~/workspace/omp-web          main │ │   height 100dvh−44, z 200; kein Rail
│ ├───────────────────────────────────┤ │
│ │ [🔍 Suchen                   ⌘K]  │ │
│ │ [ Chats ] [ Dateien ]        36   │ │ ← c-tabs, aria-selected
│ ├───────────────────────────────────┤ │
│ │ Sitzungen (ein Scroll)            │ │   data-tab="chats"
│ │ … Palette top 152 …               │ │
│ ├───────────────────────────────────┤ │
│ │ Update 32 / Running 28            │ │
│ └───────────────────────────────────┘ │
│ Backdrop top 44, left 0, z 199 (50px)  │
└───────────────────────────────────────┘
```

### 2.5 Scroll-Ownership

| Bereich | Scroll in C | Hinweis |
|---|---|---|
| Sitzungs-Pane (Desktop/Overlay) | **ein** `overflow-y: auto` in `.c-pane-sessions` (`preview/mock.css:1355-1366`) | Enthält Content-Treffer, Bots, Projekte/Sessions, Archiv; **kein** `max-height: 40%` (A13) |
| Explorer-Pane | eigener `overflow-y: auto` auf `.explorer-c .tree` (`preview/mock.css:1440`) | Kopf und Splitter außerhalb dieses Scrolls |
| Sidebar gesamt | kein zusätzlicher Scroll | `.c-panes` ist `flex: 1; min-height: 0`; Footer fest darunter |
| Palette | eigener Scroll auf `.palette-results` (`preview/mock.css:1572`) | max. 100 Inhaltstreffer (`useSessionContentSearch`) |
| Mobil | Sitzungs-Pane bzw. Explorer-Pane — jeweils der aktive Tab scrollt | Splitter ausgeblendet (`preview/mock.css:2003,2150-2159`) |
| Seite/Chat | unverändert | Sidebar ist feste Spalte (Desktop) bzw. Overlay/Drawer |

**Ist-Bestand → C:** Die Session-Liste liegt heute in einem eigenen `react-virtuoso`-Container (`SessionSidebar.tsx:1486-1493`, absolut in einem eigenen Flex-Bereich); C ersetzt ihn durch normale Zeilen im gemeinsamen `.c-pane-sessions`-Scroll. Der äußere `sidebar-scroll` (`:1173`) wird zum flexiblen Rahmen ohne eigenen Scroll; `react-virtuoso` bleibt als Paket unverändert und wird in `SessionSidebar.tsx` nicht mehr importiert/verwendet.

---

## 3. AppRail (C)

### 3.1 Konstruktion und Reihenfolge

Die Rail ist 72 px breit, volle Höhe, Spalte, Grund `var(--bg-panel)`, rechte Haarlinie
`var(--border)`, Padding unten 6 px, `overflow: visible` (`preview/mock.css:363-378`). Desktop kein
z-index (D13). Aufbau von oben nach unten (Mock `preview/mock.html:124-192`):

| Pos. | Element | Sichtbares Label | Label-Key (sichtbar) | `aria-label`/`title` (Bestand) | Verhalten/ARIA |
|---:|---|---|---|---|---|
| 0 | Brand **π** | – | – | – | `aria-hidden="true"`, 44 px hoch, Stack Sans Notch 28/300 (`preview/mock.css:379-392`) |
| 1 | **Neu**-Platte | Neu | `sidebar.new` | `sidebar.newSessionTitle` (mit `{path}`) bzw. `sidebar.selectProject` | 64×64 stepped plate, Icon 18; `disabled` wenn `!sessionCwd`; `title` = aria-label |
| 2 | Trenner | – | – | `aria-hidden="true"` | 24×1 px Haarlinie |
| 3 | Gruppe **Arbeit** (`nav aria-label=appRail.groupWork`) | Projekte | `sidebar.projects` | `projects.title` | `aria-pressed={activeView==="projects"}` + `aria-current="page"` wenn aktiv |
| | | Kalender | `appRail.calendarLabel` | `calendar.open` (Kalender-System, `useCalendarText`) | `aria-pressed`; deutsches Kalendersystem |
| | | Geplant | `appRail.scheduledLabel` | `scheduled.open` | `aria-pressed` |
| | | Skills | `skills.title` | `skills.title` | `aria-pressed` |
| | | Newsletter | `newsletters.title` | `newsletters.open` | `aria-pressed` |
| 4 | Spacer | – | – | – | `flex: 1 1 auto; min-height: 8px` |
| 5 | Trenner | – | – | `aria-hidden="true"` | Wie Pos. 2 |
| 6 | Gruppe **System** (`nav aria-label=appRail.groupSystem`) | Statistik | `stats.open` | `stats.open` | **nur `isAdmin`**; sonst nicht gerendert; `aria-pressed` |
| | | Einstellungen | `common.settings` | `common.settings` | öffnet Settings-Dialog; kein `aria-pressed` |
| | | **Seitenleiste** (Toggle, **letztes Element**) | `appRail.sidebarLabel` | `sidebar.hide`/`sidebar.show` | `aria-expanded={sidebarOpen}`, `aria-controls="session-sidebar"`, `aria-label` = Ein-/Ausblenden; kein `aria-pressed` |

- **Reihenfolge ist verbindlich (A6):** Toggle ans Ende der System-Gruppe verschieben (Bestand:
  Toggle zuerst, `AppRail.tsx:100-120`). Statistik bleibt nur für Admins sichtbar.
- **Toggle nur in der Rail (Desktop + Overlay):** Im Drawer gibt es keine Rail; der mobile
  Topbar-Trigger (D11) übernimmt das Öffnen/Schließen.
- **Gruppen:** Die Rail-Buttons liegen in zwei `<nav class="rail-group">` (Arbeit, System) mit
  `aria-label={t("appRail.groupWork")}`/`{t("appRail.groupSystem")}`; das äußere `<nav>` trägt
  `aria-label={t("appRail.label")}`. Bei fehlendem Admin/ohne Statistik bleibt die System-Gruppe
  mit Einstellungen + Toggle bestehen.
- **Sichtbare Labels:** Die Labels sind **Title Case** ohne `text-transform` (A19). Die
  bestehenden Aktions-Keys (`calendar.open`, `scheduled.open`, `newsletters.open`, `sidebar.hide`,
  `sidebar.show`) bleiben als `aria-label`/`title` erhalten, damit Screenreader- und Tooltip-Text
  die Aktion beschreiben; die sichtbaren Kurzlabels kommen aus den neuen Keys in §9.2.

### 3.2 Maße, Typografie, Oberflächen

| Element | Wert | Quelle |
|---|---|---|
| Rail-Breite | **72 px**, `--rail-w: 72px` | `preview/mock.css:113,377`; D14 |
| Brand π | 44 px hohe Zeile, 28 px Stack Sans Notch 300, zentriert, Farbe `--text` | `preview/mock.css:379-392` |
| Gruppen | Spalte, gap 4 px, volle Breite | `preview/mock.css:393` |
| Neu-Platte | **64×64**, 3-px-Staircase-Clip-Path (`.stepped`), Fläche `--plate`, Schrift/Icon
`--plate-ink`, Icon 18 px, Hover `--plate-hover`, margin-top 2 px | `preview/mock.css:236-268,503-505`; `preview/mock.html:130-135` |
| Rail-Item | Breite **72 px**, **min-height 64 px**, Spalte, zentriert, gap 6 px, Padding 6/0/4 px | `preview/mock.css:468-483` |
| Icon | **20 px**, Strichstärke wie bestehend (1.3–1.6) | `preview/mock.css:484`; `AppRail.tsx:128-223` |
| Label | Geist Mono **9 px / 500**, lh 1.2, letter-spacing 0, nowrap, **Title Case** | `preview/mock.css:486-494`; A19 |
| Item-Flächen | Ruhe transparent; Hover `--bg-hover` + `--text`; aktiv 10-%-Akzentmix + `--accent` (Light-Label `--text`, A27) + `inset 3px 0 0 var(--accent)` | `preview/mock.css:495-500`; A18 |
| Fokus | `outline: 2px solid var(--accent); outline-offset: -2px` | `preview/mock.css:501` |
| Trenner | 24×1 px `--border`, `aria-hidden` | `preview/mock.css:395` |
| Rail-Padding | `0 0 6px`, gap 6 px | `preview/mock.css:370-371` |

- Die aktive Fläche ist auf 10-%-Akzentmix über dem Rail-Grund (`--bg-panel`) definiert. In
  **Light** ist das Label `--text` (8,15:1), Icon und 3-px-Kante bleiben `--accent` (3,69:1 ≥ 3:1
  Grafik); in **Dark** bleibt das Label `--accent` (9,41:1) (A27, §10.3).
- **Keine Custom-Tooltips** in C; die bestehenden `title`-Attribute an Rail-Items bleiben, weil
  der Bestand sie hat (A7). Es werden keine Kürzel-Suffixe („⌘K“ etc.) in Labels gehängt; `⌘K`
  erscheint nur am Suchbutton/Input.

### 3.3 Zustände

| Zustand | Darstellung | Verhalten/ARIA |
|---|---|---|
| Ruhe (inaktiv) | Icon + Label `--text-muted` auf `--bg-panel` (Light 6,05:1, Dark 5,43:1) | `aria-pressed="false"` (Views) |
| Hover | Fläche `--bg-hover`, Icon+Label `--text`; Übergang 200 ms | – |
| Aktiv (View) | 10-%-Akzentmix, Icon `--accent`, Label Light `--text`/Dark `--accent`, 3-px-Kante `--accent` links; `aria-current="page"` + `aria-pressed="true"` | Wechselt die Hauptansicht (`onSelectView`) |
| Fokus sichtbar | 2-px-Ring `--accent`, Offset −2 px | Tastaturfokus; kein Ring bei Mausklick (`:focus-visible`) |
| Neu deaktiviert | Kein `sessionCwd`: `disabled`, keine Hover-Fläche, `--plate` gedimmt/aus; Label bleibt sichtbar | `aria-label` = `sidebar.selectProject` |
| Statistik (Nicht-Admin) | Nicht im DOM | Kein Platzhalter, kein leerer Button |
| Toggle geschlossen/offen | Icon zeigt Panel/Liste; `aria-expanded` true/false; `aria-label` wechselt `sidebar.hide`/`sidebar.show`; sichtbares Label bleibt „Seitenleiste“ | Klick toggelt Sidebar/Overlay/Drawer (je Modus) |
| Settings | Kein `aria-pressed`; Fokusring; Settings-Dialog öffnet modal | Fokusfalle/Dialog obliegt Settings |
| Touch | Auf Mobil entfällt die Rail; Overlay/Desktop haben ≥ 64 px Höhe (≥ 44) | – |

### 3.4 Tastatur und Fokus

- Tab-Reihenfolge = DOM-Reihenfolge: Brand (nicht fokussierbar) → Neu → Projekte → Kalender →
  Geplant → Skills → Newsletter → (Spacer) → Statistik (Admin) → Einstellungen → Seitenleiste.
  Der Toggle ist das **letzte** fokussierbare Rail-Ziel.
- Enter/Leertaste aktivieren; Views setzen `aria-pressed`; Escape schließt keine Rail-Aktion
  (keine Menüs in der Rail; das Workspace-Menü liegt in der Sidebar, §4.2).
- Shortcuts: `Ctrl+Alt+N` (Neu, bestehend) bleibt; `⌘K`/`Ctrl+K` nur für die Palette (D9);
  keine Rail-Shortcuts, kein `⌘P` (A26).

### 3.5 Mapping und Änderungen (S4)

| Ist (`AppRail.tsx`) | C-Änderung |
|---|---|
| `RailButton` (`:57-76`) rendert nur Icon, `title`/`aria-label` = Label | Sichtbares `<span class="c-rail-label">` **und** Icon 20 px; `RailButton` erhält `visibleLabel` + `label` (aria/title); aktive Klasse `.is-active` (`aria-current="page"`), `disabled`-Zustand |
| `nav`-Reihenfolge (`:88-226`): Toggle oben, dann Neu, Views, Statistik, Settings | Neu-Platte oben, Sep, Gruppe Arbeit, Spacer, Sep, Gruppe System (Statistik nur Admin), Settings, Toggle **zuletzt** |
| Toggle (`:100-120`) erster Button | Letzter Button in Gruppe System; `aria-expanded`/`aria-controls="session-sidebar"` bleiben; `aria-label` aus `sidebar.hide`/`sidebar.show`; sichtbares Label `appRail.sidebarLabel` |
| 16-px-Icons, 48-px-Rail in `globals.css:1709-1790` | 20-px-Icons, 72-px-Rail (`.app-rail`), 72×min-64-Items, brand/neu-Platten-Styles; **kein** z-index auf Desktop-Rail |
| Statistik nur Admin (`:200-214`) | bleibt; `aria-pressed` ergänzen, `aria-current="page"` wenn aktiv |
| Tests `AppRail.unit.test.mjs:87-166` pinnen `title`-Array und 16-px-Icons | Erwartungen auf sichtbare Labels (Title Case), `aria-label`-Bestand, Reihenfolge (Toggle zuletzt), Admin-Sichtbarkeit, Neu-disabled, Fokus/ARIA umstellen |

---

## 4. SessionSidebar und Suchpalette (C)

### 4.1 Struktur und Maße

Die Sidebar ist eine 320-px-Spalte (Default), `height: 100%`, `background: var(--bg)`,
Haarlinie rechts `--border`, `--sidebar-w` nur Mock; Produktion nutzt Panel-Layout-Prozente
(D14). Sie besteht aus:

1. **Workspace-Kopf** (56 px, `flex: 0 0 56px`): Name/Chevron (öffnet Projektmenü), Pfad,
   Branch-Chip, Aktionen „+“ (Neue Sitzung) und „×“ (nur Overlay/Drawer).
2. **Suchbutton** (36 px hoch, volle Breite minus 24 px) mit `⌘K`-Kbd.
3. **Mobil `c-tabs`** (`Chats | Dateien`, nur ≤ 640, 36 px).
4. **`.c-panes`** (`flex: 1 1 auto; min-height: 0`): oben **Sitzungs-Pane** (ein Scroll),
   **Splitter** 5 px, unten **Explorer-Pane** (immer offen, eigener Scroll).
5. **Suchpalette** `.palette` (absolut in der Sidebar, verborgen bis geöffnet).
6. **Fußzeile:** Update-Streifen 32 px + Running-Footer 28 px (außerhalb der Panes).

Quellen: `preview/mock.html:372-461`, `preview/mock.css:724-882,1352-1445,1536-1648,2000-2163`.
Die bestehende Sidebar (`SessionSidebar.tsx:1173` `sidebar-scroll`, `:1187` BotsSection,
`:1337-1375` Content-Treffer, `:2041-2045` Archiv, `:2048-2137` Explorer, `:2138-2168`
Running-Footer) wird in diese Struktur überführt; die Sektionen bleiben inhaltlich erhalten.

### 4.2 Workspace-Kopf und Projektmenü

- **Höhe 56 px**, Padding `0 8px 0 12px`, gap 8 px, Haarlinie unten (`preview/mock.css:738-748`).
  Inhalt: `.ws-main` (Name-Zeile + Pfad-Zeile), Branch-Chip, Aktionen rechts.
- **Name-Zeile:** Button `.ws-name-btn` (Höhe 22 px) mit Workspace-Name **17 px Stack Sans Notch
  300** (`line-height 1.15`, Farbe `--text`), Icon 14 px und Chevron 11 px; Hover Name
  `--accent`; Fokusring 2 px Offset 2 px; `aria-haspopup="menu"`, `aria-expanded`,
  `aria-controls="ws-menu-c"`, `aria-label` = `sidebar.workspaceSwitch` (`preview/mock.css:750-775`;
  A3/A25).
- **Pfad:** Mono 10 px, `--text-muted`, Ellipsis; in der Mock-CSS `--text-muted`, auf `--bg` 6,73:1
  (Light) / 5,77:1 (Dark) (`preview/mock.css:776-786`).
- **Branch-Chip:** Höhe 22 px, Mono 10 px, 1-px-`--border`, Fläche `--bg-subtle`, Farbe
  `--text-muted`, Icon 11 px; mobil 26 px hoch (`preview/mock.css:793-807,2098` [mobil Teil]).
  Zeigt den aktuellen Worktree-/Branch-Kontext; bleibt wie im Bestand gekoppelt an die bestehende
  Worktree-Logik.
- **Aktionen:** „+“ (`icon-btn-28`, 28×28; mobil 44×44) startet eine neue Sitzung; `title`/
  `aria-label` = `sidebar.newSessionTitle` (mit `{path}`) bzw. `sidebar.selectProject`, deaktiviert
  ohne `sessionCwd` (`preview/mock.html:387`; `SessionSidebar.tsx:1187-1300`). `×` (`ws-close`)
  ist **nur** im Overlay/Drawer sichtbar (Desktop `display:none`), 28×28, mobil 44×44,
  `aria-label` = `sidebar.close`, `aria-controls="session-sidebar"`, schließt Overlay/Drawer
  (`preview/mock.css:788-791,2096`; `preview/mock.html:388`).
- **Projektmenü `ws-menu` (Mock `wsMenuC`, `preview/mock.html:392-407`):** öffnet unter dem
  Workspace-Namen, `left: 8px; top: 56px; width: calc(100% - 16px)`, mobil `top: 56px`,
  `role="menu"`, `aria-label` = `sidebar.workspaceSwitch`, Menü-Ebene **300** (Body-Portal),
  Schließen per Esc/Außenklick/Auswahl; Fokus auf erstes Item und zurück an den Trigger. Einträge
  und Mapping:

| Menü-Eintrag | Key | Mappt auf bestehende Aktion |
|---|---|---|
| Projekt wechseln … | `sidebar.workspaceSwitch` | bestehende Projektauswahl (`sidebar.selectProject`, Projektliste/BotsProject-Auswahl) |
| Worktree anlegen … | `sidebar.worktreeCreate` | bestehende Worktree-Anlage (`sidebar.newWorktree`/`sidebar.createWorktreeTitle`) |
| Worktrees aktualisieren | `sidebar.worktreeRefresh` | bestehendes Refresh (`sidebar.refresh`/Worktree-Liste) |
| (Trenner) | – | – |
| Aus der Seitenleiste entfernen | `sidebar.removeProject` | bestehendes Entfernen/Undo (danger; Light-Label `--text`, Icon/Kante `--danger` per A29) |

  Kein `⌘P`-Badge in der Produktion (A26); die App kennt nur `Ctrl+Alt+N` und neu `⌘K`/`Ctrl+K`.
  Bestehende Funktionen (Projekt hinzufügen, Worktree-Liste/Wechsel, Branch-Wechsel, Session-
  Aktionen, Inline-Rename, Delete-Bestätigung) bleiben unverändert erreichbar (Abschnitt 6.3).

### 4.3 Suchbutton

- Ersetzt das permanente Suchfeld (O6). Höhe **36 px**, volle Breite (Container-Padding 8/12),
  Fläche `var(--user-bg)`, 1-px-`var(--border)`, 0-Radius, Hover `--bg-hover` + `--text` +
  `--border-strong`, Padding `0 8px 0 10px`, gap 8 px; Suchicon 14 px; Text `sidebar.searchButton`
  („Suchen“) Mono 11 px in `--text-muted` (Hover `--text`); rechts `kbd` `⌘K`/`Ctrl+K` (Mono,
  transparent auf dem Button); Fokusring 2 px Offset 1 px (`preview/mock.css:861-882`;
  `preview/mock.html:409-416`); mobil 44 px hoch (`preview/mock.css:2103` [44er-Regel],
  A10/A11-Touch-Logik; sichtbar 36-px-Optik ist Desktop).
- Attribute: `type="button"`, `aria-haspopup="dialog"`, `aria-expanded={paletteOpen}`,
  `aria-controls="sidebar-search-palette"`, sichtbarer Text + Kbd `aria-hidden="true"`;
  Klick öffnet die Palette bzw. schließt sie, wenn offen (Toggle).
- Der Button bleibt sichtbar, wenn die Palette geöffnet ist (die Palette liegt top 100 darunter).

### 4.4 Suchpalette

**Geometrie und Aufbau:** `.palette` liegt absolut in der Sidebar:

| Eigenschaft | Desktop (≥ 641) | Mobil (≤ 640) | Quelle |
|---|---|---|---|
| Position | `left: 8px; right: 8px; top: 100px; bottom: 8px` | `left: 6px; right: 6px; top: 152px; bottom: 6px` | `preview/mock.css:1536-1550,2160-2163` |
| z-index | **75** (lokal in der Sidebar; A20) | 75 | D13 |
| Fläche | `--bg-panel`, 1-px `--border-strong`, 0-Radius, `--popover-shadow` | dito | `preview/mock.css:1536-1550` |
| Input-Zeile | **44 px** hoch, Icon 15 px, Input 12 px, Esc-Kbd | **48 px** hoch | `preview/mock.css:1551-1571,2161-2163` |
| Ergebnisliste | eigener Scroll (`flex: 1 1 auto; min-height: 0`), Padding 4/0/8 | dito | `preview/mock.css:1572` |
| Zeilen | `.p-row` min-height **36 px**; `.p-content-row` 3-zeilig | `.p-row`, `.p-content-row` min-height **44 px** | `preview/mock.css:1587-1643,2163` |
| Gruppenlabel | 26 px hoch, Mono 10 px uppercase, Meta-Farbe `--text-muted` (A30) | dito | `preview/mock.css:1574-1586`; A30 |

**Inhalt:**

- **Input (umgesetzt):** `type="text"` (nicht `search`; die Palette ist keine native Suchleiste),
  `role="combobox"`, `aria-label` = `sidebar.paletteLabel` („Suche“), `placeholder` =
  `sidebar.searchPlaceholder` („Projekte, Sitzungen, Bots, Dateiinhalte …“), `autocomplete="off"`,
  `spellcheck="false"`, `aria-controls="sidebar-palette-results"`, `aria-expanded={paletteOpen}`,
  `aria-autocomplete="list"`, `aria-activedescendant` für die markierte Zeile. Container
  `#sidebar-search-palette`: `role="search"` + `aria-label=sidebar.paletteLabel`, Liste
  `role="listbox"`, Optionen `role="option"` mit `aria-selected`; der Suchbutton trägt
  `aria-haspopup="dialog"`/`aria-expanded`/`aria-controls="sidebar-search-palette"`. Fokusring der
  Zeile: `:focus-within` 2 px Offset −2 px (`preview/mock.css:1568-1571`).
- **Esc-Knopf:** `.palette-esc`, sichtbar `kbd` „Esc“, `aria-label` = `sidebar.paletteEsc`
  („Suche schließen“), schließt die Palette und gibt den Fokus an den Suchbutton zurück
  (`preview/mock.html:453`).
- **Treffergruppen** in fester Reihenfolge, nur nicht-leere Gruppen:
  1. **Bots** (`bots.title`): Icon `spark`, Titel (Bot-Name), Untertitel (`bots.chatCount`/purpose),
     Kind „Bot“.
  2. **Projekte** (`projects.title`): Icon `folder`, Titel (Projektname), Untertitel Pfad +
     Sitzungszahl (`sidebar.projects`/`projects.title`), Kind „Projekt“; Enter wechselt das
     Projekt bzw. öffnet das Projekt-View.
  3. **Sitzungen** (`sidebar.sessions`/— vorhandene Session-Titel-Suche): Icon `fork`, Titel
     (Session-Titel), Untertitel `<project> · <relative Zeit>`, Kind „Sitzung“; Enter öffnet die
     Sitzung (bestehende `onSelectSession`-Logik).
  4. **Inhalte** (`sidebar.contentMatches`): Treffer aus `useSessionContentSearch`, 3-zeilig
     (Dateipfad, Snippet, Session-Titel), `<mark>`-Hervorhebung nur im Mock; in der Produktion
     werden Snippets als Text mit markierten Bereichen gerendert (kein `dangerouslySetInnerHTML`,
     `SessionSidebar.tsx:1414-1416`).
  Gruppenlabels Mono 10 px uppercase; Meta-Text (`Untertitel`, Gruppe, Pfad) verwendet
  **`--text-muted`** (A30). Keine `.p-kind`-Badges in der Produktion (der Mock zeigt `.p-kind`
  Mono 9 px uppercase; Mock-Vorlage: `preview/mock.js:465-530`).
- **Zustände:**
  - **Leer ohne Eingabe:** Überschrift `sidebar.paletteLabel`, Hinweis
    `sidebar.searchPlaceholder` als Erklärung, Kbd-Hinweis `↑ ↓ Enter Esc` (Mock
    `preview/mock.js:471-484`).
  - **Suchen/laden:** `sidebar.paletteSearching` („Suche läuft …“) bzw. für Inhalte
    `sidebar.contentSearching`; Spinner/Skeleton in Zeilenhöhe, `aria-busy="true"` auf der Liste.
  - **Keine Treffer:** `sidebar.paletteEmpty` („Keine Treffer“), bei Inhalts-Suche
    `sidebar.contentSearchEmpty` („Keine Treffer im Inhalt“); im Mock mit Suchbegriff
    („Keine Treffer für „quasar““); kein Aktions-CTA.
  - **Truncated:** `sidebar.contentMatchesTruncated` als Hinweiszeile (bestehende Semantik,
    max. 100 Treffer, `hooks/useSessionContentSearch.ts:38`).
  - **Fehler:** `sidebar.contentSearchFailed` + Fehlertext, `role="alert"`/`role="status"` wie im
    Bestand (`SessionSidebar.tsx:1337-1375`), keine Palette-Schließung; lokale Treffer bleiben
    sichtbar.
  - **Markierung/Tastatur:** ↑/↓ bewegen die aktive Zeile (Skip über Gruppenlabels, Wrap),
    Enter öffnet die markierte Zeile, Esc schließt; Maus-Hover setzt die Markierung nicht
    zwangsweise (Tastaturfokus bleibt) `[INFERENCE]`.

**Datenlogik:** Zwei Quellen, keine neue Abhängigkeit (A28):
1. **Lokal:** Bot-Namen, Projektnamen + deren Session-Titel (wie heute `BotsSection.tsx:170`,
   `SessionSidebar.tsx:1010-1024`, Session-Liste der Sidebar), case-insensitiv, ab 1 Zeichen.
2. **Inhalt:** bestehender Hook `useSessionContentSearch` mit min. **2** Zeichen, max. **100**
   Treffern, Debounce **300 ms** (`hooks/useSessionContentSearch.ts:35-41`), liefert `matches`,
   `searching`, `truncated`, `error` (`:58-62`); Abort/Generation übernimmt der Hook. Der Hook
   wird nur aktiv, solange die Palette offen ist und mindestens 2 Zeichen eingegeben sind.
   Netzwerk-/Server-Fehler bleiben sichtbar; keine neue API.

### 4.5 Öffnen, Schließen, Fokus, Esc (Palette)

| Aktion | Verhalten | Quelle |
|---|---|---|
| Suchbutton Klick | Palette toggeln (zu → offen, offen → zu) | `preview/mock.js:1023-1031` |
| `⌘K` / `Ctrl+K` | global, wenn kein Dialog/Menü offen: zu → öffnen, offen → Input fokussieren + Text selektieren; `preventDefault`; in Textfeldern nur, wenn die Palette offen ist (D9) | `preview/mock.js:1170-1179` |
| Öffnen | `paletteOpen=true`, Fokus ins Input (`focus({preventScroll:true})`, Fallback `focus()`); `aria-expanded="true"` | `preview/mock.js:720-724,821-836` |
| Esc (im Input oder Fenster) | Capture-Listener schließt die Palette **vor** Menüs/Overlay/Agent; Fokus zurück auf Suchbutton; `stopPropagation`/`preventDefault` | `preview/mock.js:1133`; D9 |
| Esc-Knopf | schließt wie Esc, Fokus zurück auf Suchbutton | `preview/mock.js:1022-1031` |
| Außenklick | Klick außerhalb `.palette` und Suchbutton schließt die Palette, Fokus zurück auf Suchbutton; Klick innerhalb (auch Scrollbar/Ergebnis) schließt nicht | `preview/mock.js:1125-1127` |
| Treffer Enter/Klick | Palette schließen, Ziel öffnen (Session/Projekt/Bot/Datei-Inhalt), Fokus folgt dem Zielzustand der App | `preview/mock.js:465-470`; bestehende Handler |
| Mobiler Drawer/Overlay zu | Palette schließt mit; kein Zustand bleibt offen | `AppShell`/D9 |
| Rendering | Palette nur öffnen, wenn Sidebar sichtbar (Desktop, Overlay offen, Drawer offen); `hidden`/nicht im DOM, `aria-hidden` nie auf fokussierbarem Inhalt | Festlegung |

Mock-Grenze: Die Mock-Palette nutzt statische Treffer (`preview/mock.js:146-159`); die Produktion
nutzt die oben beschriebene dynamische Logik (A28).

### 4.6 Sektionen und Zeilen (Sitzungs-Pane)

Reihenfolge im einen Scroll (`c-pane-sessions`): **Content-Treffer** (nur bei aktiver Inhaltssuche),
**BOTS**, **PROJEKTE** (inkl. Session-Baum), **ARCHIVIERT** (wenn nicht leer). Jede Sektion ist eine
`<section>` mit **Plate-Strip 32 px** (`--sidebar-plate-h`, sticky, `z-index:1` innerhalb des
Scrolls): Eyebrow Mono 10 px uppercase, Zähler, Aktionen (Chevron/Bots-New/„Mehr anzeigen“),
`background: linear-gradient(var(--bg-subtle), var(--bg-subtle)), var(--bg)`, Haarlinien oben/
unten (`preview/mock.css:890-905`; D8).

| Element | Höhe/Desktop | Touch (≤ 640) | Verhalten/Zustände |
|---|---|---|---|
| Bot-Zeile | **44 px** | 44 px | Icon 20/22, Name 12 px, Meta 10–11 px, More-Button 24×24 (Touch 44); Hover `--bg-hover`; expandiert Bot-Chats (`aria-expanded`); Chats-Zeile 26–28 px Text mit 44-px-Treffer (Mock 44, Brief-Anpassung) |
| Bot-Chat-Zeile | Textzeile 26–28 px, Treffer 44 px | 44 px | Eintrag unter Bot; Fokusring; Klick öffnet Chat/Session |
| Projekt-Zeile | **36 px** | **44 px** | Chevron 12, Ordner/Icon, Name 12, Pfad/Aktionen; expandiert Session-Baum; `aria-expanded`; Hover/Fokus/Selected (Kante 3 px + `--bg-selected`) |
| Session-Zeile | **32 px** (Bestand 40 → S5) | **44 px** | Titel 12–13 px, Zeit/Meta 10 px `--text-muted`, Live-Punkt 14 px bzw. ungelesen 6 px; aktiv: 3-px-Kante `--accent` + `--bg-selected` + `aria-current`; Hover `--bg-hover` |
| Session-More | 24×24 (Desktop) | 44×44 | Öffnet Zeilenmenü (Ebene 300; Body-Portal); Aktionen unverändert (Fork, Umbenennen, Löschen, Terminal, Kopieren …) |
| Content-Treffer | Zeile min. 36 px (mobil 44) | 44 px | Titel, Pfad, Snippet (maskiert), `<mark>`-Hervorhebung; Klick öffnet Session |
| Archiv-Zeile | 40 px (Bestand) / Touch 44 | 44 px | `sidebar.archived`, „Restore“ (`sidebar.restore`); best-effort Fehlerpfad bleibt |
| Skeleton | 44 / 36 / 32 px je Zeilentyp | 44 | `aria-busy="true"`; keine Layoutsprünge |
| Leerzustand | – | – | `sidebar.noSessions`, `sidebar.noMatchingProjects`, `bots.empty` etc. mit Icon/Hinweis |

- **Kein 40-%-Deckel:** `maxHeight:"40%"` in `SessionSidebar.tsx:1343` und
  `BotsSection.tsx:179` entfallen (A13); die Sektionen scrollen im Pane.
- **Auswahl:** Session-/Projekt-Auswahl nutzt `--bg-selected` + 3-px-Kante `--accent` (nicht den
  10-%-Rail-Mix); Fokussierung 2 px `--accent` Offset 2 px (A18/D10).
- „Mehr anzeigen“ (`sidebar.showMore`/`showLess`) begrenzt lange Projekt-/Session-Listen im DOM
  (bestehende `visibleCount`-Logik), nicht per Scroll-Deckel.
- Inline-Rename, Delete-Bestätigung, Worktree-Liste (dirty/force), Projekt-Pfad hinzufügen,
  Session-Fork/Terminal/Kopieren, Archivieren/Wiederherstellen bleiben in Aussehen/Verhalten
  erhalten (bestehende Codeblöcke `SessionSidebar.tsx:1400-2040,2173-2390`; Testtabelle §11).

### 4.7 Bestehende Aktionen (müssen erhalten bleiben)

| Bereich | Aktionen/Zustände | Belege |
|---|---|---|
| Bot-Zeile | Auf-/Zuklappen, Bot-Chat öffnen, Bot-Menü (Bearbeiten, Löschen, Neuer Chat), `bots.new`, Fehler/Retry | `BotsSection.tsx:160-260`; `BotsSection.unit.test.mjs` |
| Projekt-Zeile | Projekt öffnen/wechseln, Session-Baum expandieren, Session öffnen, Session-Menü (Fork, Rename, Delete/Bestätigung, Terminal, Kopieren), Worktree-Wechsel, „Mehr anzeigen“ | `SessionSidebar.tsx:1400-2040`; `SessionSidebar.unit.test.mjs` |
| Workspace-Kopf | Projekt-Pfad hinzufügen (Dialog), Worktree anlegen/wechseln/refresh, Projekt entfernen, neue Sitzung | `SessionSidebar.tsx:1173-1330`; Tests |
| Suche | Inhaltssuche-Treffer öffnen, truncated/error/loading, Titel-/Projekt-Suche | `SessionSidebar.tsx:1337-1435`; `hooks/useSessionContentSearch.test.*` |
| Archiv | Archivierte Sessions laden (best effort), Restore, Zähler | `SessionSidebar.tsx:2041-2045,2173-2390` |
| Explorer | Baum expandieren/kollabieren, Datei öffnen, Git-Status `M/A/D/R`, Changed-Badge 5 (0/…/—), Explorer-Fenster öffnen (Dialog 1300), Kontextmenü (1310), `onPopupOpenChange` | `FileExplorer.tsx:568,1008,1465-1467,1862,2945` (`popupOpen`-Callback); `FileExplorer.unit.test.mjs` |
| Footer | Running-Footer (Agent läuft), Update-Streifen (Update verfügbar, Popover 700, Restart-Hinweis) | `SessionSidebar.tsx:2138-2168`; `OmpUpdateIndicator.tsx:162,201`; Tests |
| Persistenz | Unread-IDs, eingeklappte/entfernte Projekte, Panel-Layout, Sidebar offen (neu) | `SessionSidebar.tsx:128-132`; `AppShell.tsx:283,400-401`; D12 |

### 4.8 Mapping und Änderungen (S5)

| Ist | C-Änderung |
|---|---|
| `SessionSidebar.tsx:1173` ein äußerer `sidebar-scroll` mit `overflowY:auto`; Kopf/Sektionen/Explorer nacheinander | Kopf 56 fest; Suchbutton; `.c-panes` mit `c-pane-sessions` (ein Scroll), Splitter, `.explorer-c` (eigener Scroll, immer offen); Footer außerhalb; Palette absolut |
| Suchfeld `:1309-1322` (`type="search"`, placeholder/aria `sidebar.searchProjectsAndSessions`) | Entfällt; Suchbutton 36 + Palette (D5); alter Key wird entfernt |
| Content-Treffer `:1337-1435` mit `maxHeight:"40%"` `:1343` | Kein Deckel; im Sitzungs-Scroll; Zustände laden/leer/truncated/Fehler in Palette und Sektion |
| BotsSection `:179` `maxHeight:40%` | Entfällt; Bots im Sitzungs-Scroll; Zeile 44 px unverändert; Bot-Chat-Zeile 26–28 Text / 44 Treffer |
| Session-Zeile `SESSION_ROW_HEIGHT = 40` (`:392`), mobil 44 (`:410`) | Desktop 32, Touch 44 (D3); Projekt 36/44; Menüs auf 300 bleiben |
| Session-Liste `Virtuoso` (`:1486-1493`, eigener absoluter Scrollbereich) | Eigener Scroll entfällt; normale Zeilen im gemeinsamen `.c-pane-sessions`-Scroll; `Virtuoso`-Import/`sessionListRef`-Anbindung aus `SessionSidebar.tsx` entfernen; „Mehr anzeigen“ (`visibleCount`) bleibt DOM-begrenzend |
| Explorer-Block `:2048-2137`, `loadExplorerOpen`/`saveExplorerOpen` | In Split-Pane `.explorer-c` verschieben; immer offen, Collapse-Button ausblenden; Explorer-Key in C **nicht** lesen/schreiben (A22) |
| Kopf enthält Projektauswahl/Worktree/New + Suchfeld | Kopf 56 mit Name 17/Menü, Pfad, Branch-Chip, „+“, × (Overlay/Drawer); Menü mappt auf bestehende Handler (D5) |
| Running-Footer `:2138-2168` | Bleibt 28 px unter Update-Streifen 32 (S7) |
| i18n `messages/{en,de,zh-CN}.ts` | Neue Keys + Entfernen von `sidebar.searchProjectsAndSessions`; Parität aktualisieren (D15/§9.2) |
| Tests `SessionSidebar.unit.test.mjs`, `BotsSection.unit.test.mjs`, `lib/ui-audit.test.mjs` | Auf C-Struktur/Geometrie/neue Keys/Palette/Split umstellen (ROADMAP §4) |

---

## 5. Split-Pane, Explorer und Footer-Stack

### 5.1 Split-Pane und Splitter (Desktop/Overlay)

- **Container `.c-panes`:** `display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0`
  (`preview/mock.css:1354`).
- **Sitzungs-Pane:** `flex: 0 0 var(--split)` mit `--split: 64%` Default, `min-height: 160px`,
  `overflow-y: auto`, `padding: 4px 0 8px`; Scrollbar 6 px `--border-strong`
  (`preview/mock.css:1355-1366`, `:64`; D4). Enthält Content-Treffer, Bots, Projekte/Sessions,
  Archiv.
- **Explorer-Pane `.explorer-c`:** `flex: 1 1 0`, `min-height: 160px`, `overflow: hidden`; Kopf
  32 px, Baum `flex: 1; min-height: 0; overflow-y: auto` (`preview/mock.css:1438-1440`). In C
  **immer offen**; kein Collapse-Button (`.explorer-collapse` ausgeblendet, A22). Die
  Mock-Regeln `[data-explorer="closed"]` werden in C nicht verwendet. Der Kopf trägt
  `aria-expanded="true"` und `aria-controls` auf den Baum (Badge und Chevron rein informativ).
- **Splitter `.h-splitter`** (zwischen den Panes, `preview/mock.css:1368-1437`):
  - **5 px** hoch (`flex: 0 0 5px`), volle Breite, `cursor: row-resize`, `touch-action: none`,
    `position: relative`, `z-index: 7` (lokal), `role="separator"`,
    `aria-orientation="horizontal"`, `tabindex="0"`, `aria-label` = `sidebar.splitHandle`.
    (Mock-HTML nutzt `aria-valuemin="160" aria-valuemax="600" aria-valuenow="64"`; normativ sind
    alle drei **Prozent** → A24.)
  - **Visuell:** 1-px-Haarlinie `--border` bei `top: 2px` (`::before`), 2-px-Akzentlinie
    `--accent` (`::after`, `top:1px`, Höhe 2, opacity 0 → 1 bei Hover/Fokus/`.is-dragging`,
    `preview/mock.css:1377-1404`); Fokus `outline: 2px solid var(--accent); outline-offset: -1px`
    (`:1403`); Tooltip `.splitter-tip` („Ziehen · Doppelklick = 64 %“, Mono 10 px uppercase,
    `left:12px; top:10px`, z 60 lokal, sichtbar bei Hover/Fokus/Drag) mit i18n-Texten/Prozentwert
    (`:1405-1437`).
  - **Maus/Touch:** `pointerdown` (nur Primärbutton/links, nicht auf Tooltip), `setPointerCapture`
    (try/catch), Klasse `is-dragging`, `pointermove`: `raw = ((clientY - rect.top) / rect.height) * 100`;
    `minPct = Math.min(45, Math.max(10, (160 / rect.height) * 100))` (entspricht
    `clamp(160px/Höhe, 10 %, 45 %)`); `pct = Math.max(minPct, Math.min(85, raw))`; setzt `--split`,
    sichtbaren Handle und `aria-valuenow`; `pointerup`/`pointercancel` beendet Drag
    (`preview/mock.js:921-945`; Mock klemmt 15–85 % → A24).
  - **Doppelklick:** setzt auf **64 %** zurück (`preview/mock.css`-Default, `preview/mock.js:946-949`;
    A21/A23).
  - **Tastatur:** `ArrowUp` → −4 %, `ArrowDown` → +4 % (Clamp wie oben,
    `preview/mock.js:950-955`), `Home`/`End` nicht erforderlich; Doppelklick-Reset ist Maus/Touch.
  - **ARIA live:** `aria-valuemin` = aktueller `minPct` (gerundet), `aria-valuemax = 85`,
    `aria-valuenow` = gerundeter Sitzungsanteil (Default 64); Werte werden bei Resize/Drag/Key
    aktualisiert (A24).
  - **Nicht persistiert:** kein Storage-Key; beim Neuladen gilt wieder 64 % (A21).
  - **Reduced Motion:** Drag/Resize bleiben direkt (kein Transition auf `flex-basis`); Übergänge
    der Akzentlinie entfallen.

### 5.2 Explorer-Pane (C)

- **Kopf 32 px Desktop / 44 px mobil:** `.explorer-head`, Button `.explorer-head-main` mit Chevron
  (dekorativ, zeigt „offen“), Eyebrow `// EXPLORER //` (`files.explorer`), Changed-Badge rechts
  (D7: Default **5**, Tooltip `files.changedBreakdown`), `aria-expanded="true"` (in C immer),
  `aria-controls="explorer-tree-pane"`. Collapse-Button `.explorer-collapse` ist in C ausgeblendet
  (`preview/mock.css:2132`); `data-explorer`/`collapsed` wird für den Explorer in C nicht verwendet.
- **Baum:** eigener Scroll; Zeilen Desktop **24 px**, Touch **36 px** (Trefferfläche ≥ 44 px via
  `::after`; A10); Padding/Indent 14 px; Icons 14–16 px; Git-Statusbuchstaben (`M/A/D/R`) in
  `--git-*` (11 px, bestehende Kontraste); Fokus/Hover `--bg-hover`; ausgewählte Zeile
  `--bg-selected` + 3-px-Kante `--accent`; Fokusring 2 px `--accent`.
- **Badge-Zustände (umgesetzt):** Default `5`; `0`; `loading` → `…`; `error` → `—`
  (`preview/mock.js:425`); Badge 18×18 px, Mono 10–11 px, `os-num`. Der Explorer meldet
  `ChangesSummary` (`status`/`count`/`modified`/`added`) über `onChangesSummaryChange` an die
  Sidebar; der Tooltip nutzt `files.changedBreakdown` (bei `ready`) bzw. `sidebar.changedFiles`.
- **Mobil:** kein eigener Split; der Explorer erscheint über `c-tabs` → `Dateien` (§7.3).
- **`pi-web:file-explorer:open`:** wird in C **nicht gelesen/geschrieben**; der Key und
  `lib/file-explorer-state.ts` bleiben für Bestand/Explorer-Fenster unverändert (A22).
- **Klick auf Explorer-Kopf:** mobil wechselt er **nicht** in den Chat-Tab (A25); auf Desktop ist
  er kein Collapse-Toggle in C (nur informativ/ARIA).

### 5.3 Explorer-Fenster (Bestand, unverändert)

Das bestehende Explorer-Fenster (`FileExplorer` als Radix-Dialog, Ebene 1300; Baum-Menü 1310;
innere Dialoge 1400; `popupOpen`-Meldung an die Shell, `FileExplorer.tsx:568,1008,2945` (`popupOpen`-Callback);
`AppShell.tsx:1479-1481`) bleibt vollständig erhalten. Die C-Sidebar-Pane ist eine zweite,
immer offene Darstellung desselben Baums; beide nutzen dieselben Datei-/Git-Daten und Aktionen.
Die Zeilen 24/36 px gelten für die Sidebar-Pane; das Fenster behält seine bestehenden Maße und
seinen eigenen Scroll.

### 5.4 Footer-Stack (Update 32 + Running 28)

Unterhalb der Split-Panes (nicht innerhalb des Sitzungs-/Explorer-Scrolls) liegen zwei feste
Streifen in dieser Reihenfolge:

| Reihenfolge | Element | Höhe | Inhalt/Verhalten |
|---:|---|---|---|
| oben | **Update-Streifen** (`OmpUpdateIndicator`) | **32 px** (min-height 32; Ist 34, `OmpUpdateIndicator.tsx:162`; A15) | volle Breite, `--bg-subtle` + Haarlinie oben, Warning-Punkt 6 px, Text `updates.available`; Klick öffnet Popover (Ebene 700, `:201`, max-height `min(72vh, 620px)`), Update funktional (Download/Restart-Hinweis) |
| unten | **Running-Footer** | **28 px** | Live-Punkt + `sidebar.agentRunning` („Agent läuft · 1“); bestehende Klicks/Stoppen unverändert (`SessionSidebar.tsx:2138-2168`) |

- Beide Streifen sind `flex-shrink: 0`; bei wenig Höhe schrumpfen die Panes (`min-height: 160px`
  bleibt, bis der Platz aufgebraucht ist; darunter scrollt der Sidebar-Inhalt nicht zusätzlich)
  `[INFERENCE]`.
- Mobil: gleiche Reihenfolge, 32 + 28 px innerhalb des Drawers; Topbar/Backdrop unberührt.
- **Umsetzung:** Der Footer-Stack liegt in `SessionSidebar` (`.sidebar-footer-stack`,
  `flex-shrink: 0`) mit `<OmpUpdateIndicator />` oben und Running-Footer unten;
  `<OmpUpdateIndicator />` ist **nicht** mehr in `AppShell`. Der Update-Streifen ist im Mock nicht
  gezeichnet (A15); die Produktion platziert ihn **über** dem Running-Footer.

### 5.5 Code-Mapping (S6/S7)

| Bereich | Ist | C-Änderung |
|---|---|---|
| Pane-Layout | `SessionSidebar.tsx` ein Scroll (`:1173`), Explorer am Ende (`:2048-2137`) | `.c-panes` mit `c-pane-sessions`, `h-splitter`, `.explorer-c`; Explorer aus dem Sitzungs-Scroll lösen; Split-State `splitPct` (Default 64, kein Storage) |
| Splitter | existiert nicht | Neue Komponente `SidebarSplitter` (oder lokal in `SessionSidebar.tsx`), Pointer-/Keyboard-/Dblclick-Handler, ARIA-Prozent, Tooltip |
| Explorer-Block | `loadExplorerOpen`/`saveExplorerOpen`, Collapse | Immer offen; Collapse-Button ausblenden; Key-Aufrufe in C entfernen; `aria-expanded="true"`; Badge 5/0/…/— via `onChangesSummaryChange`; Kopf 32/44 |
| Mobile Tabs | `SessionSidebar` ohne Tabs | `c-tabs` mit `role="tablist"`/`role="tab"`/`aria-selected`/`aria-controls`; `.c-panes[data-tab="chats"\|"files"]` (kein globales `html[data-tab]`); mobil Panes umschalten; Splitter ausblenden |
| Explorer-Test | `FileExplorer.unit.test.mjs:442` 36 px mobil | Touch 24/36 + 44er-Treffer; Badge 5; Fenster-Ebenen 1300/1310/1400 bleiben gepinnt |
| Update | `OmpUpdateIndicator.tsx:162` `minHeight:34`, Popover 700 | `minHeight:32`; Footer-Stack in `SessionSidebar` (`.sidebar-footer-stack`), `<OmpUpdateIndicator />` nicht mehr in `AppShell`; Tests anpassen |

---

## 6. Zustände und Interaktionen

### 6.1 Zustandsmatrix (Mock-States und Produktion)

Die 14 Mock-Zustände (`preview/mock.js:115`; `preview/mock.js:663-725`) und ihre C-Bedeutung:

| `state=` | Mock-Wirkung (C) | Produktion (C) |
|---|---|---|
| `default` | Split 64 %, Explorer offen, Palette zu; Overlay/Drawer (mobil) offen | Standardzustand: Sidebar offen (≥641, Default), Explorer offen, Split 64, Palette zu |
| `overlay-closed` | Im Overlay/Drawer schließt die Sidebar; Desktop bleibt offen | `omp-web:sidebar-open="false"` (Overlay/Desktop); mobil Drawer zu |
| `collapsed` | Sidebar eingeklappt (Breite 0), Rail bleibt (Desktop); im Drawer geschlossen | bestehendes `collapsed`-Verhalten; Sidebar 0 px, Rail sichtbar |
| `row-states` | Demonstrationszeilen mit Hover/Fokus/Selected; C zeigt Fokus auf Rail „Kalender“/Sessions | echte Hover-/Fokus-/Selected-Zustände (§6.3) |
| `search-hits` | Palette offen, Query „review“, Treffergruppen mit `<mark>`, Fokus im Input | Palette öffnen + Suchlogik (A28), Zustände wie §4.4/4.5 |
| `search-empty` | Palette offen, Query „quasar“, „Keine Treffer“-Block | Palette mit `sidebar.paletteEmpty`/`contentSearchEmpty` |
| `empty` | Keine Bots/Projekte/Sessions/Dateien, Badge 0 | Bestehende Leerzustände der Sektionen/Explorer |
| `loading` | Skeleton-Zeilen in echter Höhe, Badge … | `sidebar.loading`/`files.loading`, Skeletons, `aria-busy` |
| `error` | Fehlerblöcke mit Retry, Badge — | Fehlertexte/Retry der Sektionen, `role=status/alert`, Content-Fehler |
| `explorer-open` | Split 50/50; mobil Tab `Dateien` | Kein Sonderzustand nötig: Explorer immer offen; mobil Tab `Dateien`; Split bleibt 64 (Mock 50 nur Demo) `[INFERENCE]` |
| `files-tab` | Mobil Tab `Dateien`; Desktop ohne Wirkung | Mobiler Tab `Dateien` (`data-tab="files"`) |
| `long-list` | Lange Bots-/Projektliste im einen Sitzungs-Scroll (kein Deckel) | Langer Bestand scrollt im Pane; „Mehr anzeigen“ bleibt |
| `tooltip` | C: Projektmenü `wsMenuC` sichtbar | Workspace-Menü (§4.2); kein Custom-Tooltip |
| `resize-handle` | Sidebar-Resize-/Splitter-Tooltips sichtbar | Hover/Fokus/Drag-Zustände von Sidebar-Resizer und Splitter |

### 6.2 Interaktionsmatrix

| Auslöser | Ergebnis | Tastatur/ARIA | Test (S-Slice) |
|---|---|---|---|
| Rail-Item (Projekte/Kalender/Geplant/Skills/Newsletter/Statistik) | `onSelectView(view)`; aktive Fläche wandert | `aria-pressed`, `aria-current="page"`; Enter/Space | `AppRail.unit.test.mjs` (S4) |
| Rail „Neu“ | neue Sitzung im aktiven Projekt; ohne `sessionCwd` deaktiviert | `disabled`, aria-label `sidebar.selectProject` | S4 |
| Rail Einstellungen | Settings-Dialog öffnet | Fokus in Dialog | S4 |
| Rail „Seitenleiste“ (Toggles) | Sidebar öffnen/schließen (Desktop: collapse; Overlay: öffnen/schließen; persistiert ≥641) | `aria-expanded`, `aria-controls="session-sidebar"`; Fokus bleibt am Trigger | S3/S4 |
| Workspace-Name/Kopf | Projektmenü öffnen; Esc/Außenklick schließt; Fokus zurück | `aria-haspopup="menu"`, `aria-expanded`, `aria-controls`; Menü `role=menu` | S5 |
| Suchbutton / `⌘K` / `Ctrl+K` | Palette öffnen/toggeln; Input fokussieren (+ selektieren bei offen) | `aria-expanded`, `aria-controls`; Fokusrückgabe | S5 |
| Paletten-Eingabe (≥ 1 Zeichen lokal, ≥ 2 Inhalt) | Treffergruppen/Leer/Suchen/Truncated/Fehler | `aria-busy`, `role=status`/`alert`, ↑/↓/Enter/Esc | S5 |
| Paletten-Esc/Außenklick/Esc-Knopf | Palette schließen, Fokus zurück auf Suchbutton | Esc-Schichtung D9 | S5 |
| Sitzung/Projekt/Bot klicken | öffnet/expandiert (bestehende Handler); im mobilen Drawer ggf. schließen | `aria-current`/`aria-expanded`, Enter/Space | S5 |
| Zeilen-Menüs | öffnen Ebene 300; Klick außerhalb/Esc schließt | `aria-haspopup="menu"`; Fokusrückgabe | S5 |
| Splitter Drag | Sitzungsanteil ändern, `--split` + `aria-valuenow` live | Pointer-Capture; `role=separator` | S6 |
| Splitter ↑/↓ | ±4 % mit Clamp | Fokus auf Splitter | S6 |
| Splitter Doppelklick | 64 % | – | S6 |
| Explorer-Zeile/Kopf | Datei öffnen/expandieren; Kopf mobil kein Tab-Wechsel | `aria-expanded` (Baum), `aria-current` | S6 |
| Mobile Tabs | `data-tab` wechselt Sitzungen/Explorer | `role=tablist/tab`, `aria-selected`, `aria-controls`, Pfeiltasten optional `[INFERENCE]` | S6/S8 |
| Overlay/Drawer ×/Backdrop/Esc | schließen; Fokus zurück an Trigger; Persistenz (≥641) | `role=dialog`, `aria-modal`, Fokusfalle | S3/S8 |
| Topbar mobil Grid/Sidebar | Grid öffnet `MobileNavGrid`; Sidebar öffnet Drawer | 44×44, `aria-expanded` | S3/S8 |
| MobileNavGrid-Ziel | Hauptansicht wählen, Grid schließen, Drawer schließen | bestehende ARIA | S8 |
| Update-Streifen | Popover öffnen (700), Update/Neustart | `aria-expanded`/Dialog | S7 |
| Resize-Handle Sidebar | Breite 260–460 px (Prozent gespeichert), Doppelklick Default 320 | `role=separator` vertikal, Pfeiltasten ±16 px | S2/S3 |

### 6.3 Zustandsvarianten (Zeilen, Sektionen, Rail)

- **Hover:** Fläche `--bg-hover`, Text `--text` (200 ms). Meta-Texte bleiben `--text-muted`
  (A30), nicht `--text-dim`.
- **Selected:** `--bg-selected` + `inset 3px 0 0 var(--accent)` (links); in der Rail dagegen
  10-%-Akzentmix + `aria-current="page"` (A18); Selected-Zeile nicht mit Rail-Aktivfläche
  verwechseln (D10).
- **Fokus:** 2-px-`--accent`-Ring; Rail/Splitter mit Offset −2/−1 px laut Mock, übrige Elemente
  Offset +2 px (bestehend), sichtbar via `:focus-visible`.
- **Running:** Live-Punkt 14 px (`--accent`, pulsierend nur bei erlaubter Motion; sonst statisch);
  Zeile/Footer-Text `sidebar.agentRunning`.
- **Ungelesen:** 6-px-Punkt `--accent` am Session-Ende; kein Layout-Shift.
- **Disabled:** `--text-muted`/`--text-dim` + `disabled`, keine Hover-Fläche; aria-disabled/disabled.
- **Skeleton:** echte Zeilenhöhen (Bot 44, Projekt 36, Session 32, Explorer 24/36), keine
  Spinner-Ersetzung; `aria-busy="true"` am Container.
- **Fehler:** Text `--danger` (Label in Light `--text` bei Menü-/Danger-Zeilen, A29), Retry-
  Button 24×24 (Touch 44), `role="alert"` für sofortige Fehler.
- **Leer:** Eyebrow/Icon + Hinweis + ggf. Aktion (z. B. „Projekt hinzufügen“), zentriert/linksbündig
  nach Bestand; keine Deko-Illustrationen.

### 6.4 Reduced Motion

`@media (prefers-reduced-motion: reduce)` deaktiviert alle Sidebar-/Drawer-/Palette-Übergänge
(Opacity/Transform/Visibility sofort); Zustände, Fokus und Sichtbarkeit bleiben erhalten
(`preview/mock.css:2192-2199`; bestehende `globals.css`-Regel). Der innere Puls des Live-Punkts
und der Update-Streifen bleiben statisch sichtbar. Kein automatisches Scrollen/Springen.

---

## 7. Overlay, Drawer, Mobil, Fokus und Esc

### 7.1 Overlay (641–1023 quer/hoch, Portrait 641–1080)

- **Geometrie:** Sidebar `position: fixed; top: 0; bottom: 0; left: 72px; width: 320px;
  height: 100dvh; z-index: 200; border-right: 1px solid var(--border-strong)`. Die Rail bleibt
  links fest sichtbar (72 px). Geschlossen: `transform: translateX(calc(-100% - 72px));
  visibility: hidden; pointer-events: none`; offen: `translateX(0)`; Übergang Enter 300 ms mit
  `--ease-instrument`, Exit 150 ms mit `--ease-exit`, `visibility` entsprechend verzögert
  (`preview/mock.css:1938-1963`).
- **Backdrop:** `position: fixed; top: 0; right: 0; bottom: 0; left: 72px; z-index: 199;
  background: var(--sidebar-scrim)` (Mock `--scrim` = `color-mix(in srgb, #000 40%, transparent)`);
  Opacity 0→1 bei offen, Enter-/Exit-Dauer; Klick schließt; `aria-hidden="true"`
  (`preview/mock.css:1930-1937`; `AppShell.tsx:1383`).
- **Übrige Flächen:** Chatspalte, Topbar (Desktop 48), Composer bleiben bedienbar, sofern nicht
  vom Backdrop verdeckt (Backdrop fängt Klicks ab, solange offen). Sidebar-Resize-Handle ist im
  Overlay ausgeblendet (`preview/mock.css:1925`).
- **Schließen:** × 28×28 im Kopf (`aria-label=sidebar.close`), Backdrop, Esc (D9); nach Auswahl
  einer Session/„Neu“/Datei bleibt das bestehende Schließverhalten (`AppShell.tsx:826,836,860,1124`).
- **Startzustand:** offen bei fehlendem/`"true"` `omp-web:sidebar-open`; geschlossen bei
  `"false"`; 1080×1920 Mock initial offen (Mock-Setup; Produktion folgt D12).

### 7.2 Mobiler Drawer (≤ 640)

- **Topbar:** `position: relative; z-index: 210; height: 44px` (mit Safe-Area), Grid-/Sidebar-/
  Mehr-Trigger **44×44** (`MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44`, A11;
  `preview/mock.css:2052-2062`).
- **Drawer:** `display: flex; position: fixed; top: calc(44px + env(safe-area-inset-top));
  left: 0; width: min(340px, 88vw); height: calc(100dvh - 44px - env(safe-area-inset-top));
  z-index: 200; border-right: 1px solid var(--border-strong); padding-bottom:
  env(safe-area-inset-bottom); padding-left: env(safe-area-inset-left)`; geschlossen
  `translateX(-100%)`, offen `translateX(0)` (`preview/mock.css:2020-2035`). Kein Rail im
  Drawer (`preview/mock.css:2001`).
- **Backdrop:** `position: fixed; top: calc(44px + env(safe-area-inset-top)); left: 0; right: 0;
  bottom: 0; z-index: 199; background: var(--sidebar-scrim)` (`preview/mock.css:2006-2013`).
- **Kein Rail, kein Splitter:** `.rail`/`.h-splitter` sind ≤ 640 ausgeblendet
  (`preview/mock.css:2001-2003`); die Sidebar-Panes werden über `c-tabs` gewechselt.
- **Kopf:** `×` 44×44 sichtbar (`sidebar.close`, `aria-controls="session-sidebar"`); Name 17 px;
  Pfad mono 10; Branch-Chip; „+“ 44×44.
- **Startzustand:** Drawer immer geschlossen, unabhängig von `omp-web:sidebar-open`; mobil wird
  der Key nicht gelesen/geschrieben (D12).
- **Schließen:** ×, Backdrop, Esc, Auswahl einer Session/Datei (bestehende Pfade).
- **Fokus:** beim Öffnen Fokus auf den Schließen-Button, Fokusfalle im Drawer (Tab/Shift+Tab
  zyklisch über alle fokussierbaren Elemente), beim Schließen zurück an den auslösenden Trigger
  (Topbar-Button bzw. „mehr? nein: Sidebar-Trigger“) (`preview/mock.js:1143-1169`; D11).

### 7.3 Mobile Tabs, Topbar und Navigation

- **`c-tabs`** (nur ≤ 640 sichtbar, `preview/mock.css:1353,2150-2159`): `role="tablist"`,
  `aria-label` = `sidebar.tabsLabel`, zwei `<button role="tab">` `Chats` (`sidebar.tabChats`) und
  `Dateien` (`sidebar.tabFiles`), je mit `id`, `aria-controls` (`c-pane-sessions`/`explorer-pane`),
  `aria-selected`, `tabindex` (roving: aktiver Tab 0, anderer −1); Höhe 36 px, volle Breite,
  Trefferfläche ≥ 44 px; **Umsetzung:** `.c-panes[data-tab="chats"|"files"]` steuert die Panes
  (kein globales `html[data-tab]`), `"chats"` zeigt Sitzungen (`.c-pane-sessions`), `"files"` zeigt
  Explorer (`.explorer-c`), Splitter ausgeblendet; `ArrowLeft`/`ArrowRight`/`Home`/`End` wechseln
  und fokussieren den Tab, Klick/Tap ebenso.
- **Mobil Start-Tab:** `chats` („Chats“) — beim Öffnen des Drawers ist die Sitzungsliste aktiv
  (Mock; `preview/mock.js:677-680`).
- **Explorer-Kopf mobil:** ein Klick wechselt **nicht** in den Chat-Tab; der Explorer bleibt im
  aktiven Tab `Dateien` (`preview/mock.js:1049-1052`; A25).
- **Suche mobil:** Suchbutton 36-px-Optik mit 44er-Treffer; Palette top 152/left 6/right 6/bottom
  6, Input 48, Zeilen 44; Esc/Außenklick/Esc-Knopf schließen; Palette liegt über Sitzungen und
  Explorer im Drawer (z 75 lokal).
- **Topbar mobil:** 44 px hoch, Trigger 44×44 (Grid links, Sidebar, Mehr rechts), `z-index: 210`
  nur in der ≤-640-Query; Freiraum/Tab-Leiste 36 px bleiben (`AppShell.tsx:1931`).
- **MobileNavGrid:** 3×3-Grid mit 8 Zielen + „Neu“ (9 Zellen), Stats nur Admin; öffnet/schließt per Grid-Button, `aria-modal`/Fokusfang wie bestehend
  (`MobileNavGrid.tsx:70-225`; `globals.css:2653-2733`). Es bleibt die **einzige** globale
  Navigation auf Mobil; der Drawer enthält nur die Sidebar-Funktionen (Workspace, Suche,
  Sitzungen, Explorer, Update/Running).

### 7.4 Fokusfalle, Fokus-Rückgabe und Esc-Schichtung

- **Fokusfalle (Overlay/Drawer):** Beim Öffnen wird der Fokus in das Panel gesetzt (erster
  Fokussierbarer bzw. Schließen-Button); `Tab` am letzten Element springt zum ersten,
  `Shift+Tab` am ersten zum letzten; Fokus außerhalb des Panels wird bei `focusin` zurückgeholt;
  das Hintergrund-DOM ist `aria-hidden`/`inert`-artig nicht erreichbar (Radix-Fokus-Guard oder
  eigener Handler; Mock `preview/mock.js:1143-1169`).
- **Fokus-Rückgabe:** Schließen per Esc/×/Backdrop gibt den Fokus an den auslösenden Trigger
  zurück (Rail-Toggle im Overlay; Topbar-Trigger im Drawer). Palette: an den Suchbutton. Menüs:
  an ihren Trigger.
- **Esc-Reihenfolge (Capture, `window.keydown`, D9):**
  1. Suchpalette offen → schließen, Fokus → Suchbutton, `preventDefault` + stoppen.
  2. Offenes Menü/Popover/Dialog (Radix) → dessen eigener Esc-Handler schließt.
  3. Sidebar-Overlay/Drawer offen → schließen, Fokus → Trigger, `preventDefault` +
     `stopImmediatePropagation`.
  4. Sonst: bestehendes Verhalten (Esc stoppt den laufenden Agenten, außer in Input/Textarea;
     `hooks/useKeyboardShortcuts.ts:50-59`).
- **Radix-Dialoge** (Explorer-Fenster 1300, Settings, Delete-Bestätigung) behalten ihre eigene
  Fokusfalle/Esc-Behandlung; die Sidebar-Palette ist kein modaler Dialog und schließt bei
  Außenklick, solange kein Dialog offen ist.

### 7.5 ARIA-Übersicht

| Element | Rolle/Attribute | Hinweis |
|---|---|---|
| Rail | `<nav aria-label={appRail.label}>`; Gruppen `<nav aria-label=groupWork/groupSystem>` | zwei Gruppen; Toggle zuletzt |
| Rail-Item (View) | `aria-pressed`, aktiv zusätzlich `aria-current="page"`; sichtbarer Text + Icon (`aria-hidden` am Icon) | sichtbarer Name = zugänglicher Name, `aria-label`/`title` aus Bestand |
| Rail-Neu | `disabled` ohne Projekt; `aria-label` = `sidebar.newSessionTitle`/`sidebar.selectProject` | stepped plate |
| Rail-Toggle | `aria-expanded`, `aria-controls="session-sidebar"`, `aria-label=sidebar.hide/show` | sichtbares Label `appRail.sidebarLabel` |
| Sidebar | `<aside id="session-sidebar" aria-label=…>` | Fokus-Ziel und `aria-controls` |
| Workspace-Name | `aria-haspopup="menu"`, `aria-expanded`, `aria-controls="ws-menu-c"` | Menü `role="menu"`, Items `role="menuitem"`; eigenes Portal `#ws-menu-c`, z 300 |
| Suchbutton | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls="sidebar-search-palette"` | Kbd `aria-hidden` |
| Palette | Container `#sidebar-search-palette`: `role="search"` + `aria-label=sidebar.paletteLabel` (nicht modal); Input `role="combobox"`, `aria-controls`, `aria-expanded`, `aria-autocomplete="list"`, `aria-activedescendant`; Liste `role="listbox"`, Optionen `role="option"` `aria-selected` | Esc-Knopf `aria-label=sidebar.paletteEsc`; Ergebnisse `role="status"`/`alert` |
| Zeilen | Buttons/Links mit `aria-current`/`aria-expanded`; Menü `aria-haspopup="menu"` | Touch 44 |
| Sektionsköpfe | `aria-expanded` wo aufklappbar; `aria-controls`; Sticky-Header ohne `aria-hidden` | dekorative Chevrons `aria-hidden` |
| Splitter | `role="separator"`, `aria-orientation="horizontal"`, `tabindex="0"`, `aria-label=sidebar.splitHandle`, `aria-valuemin/max/now` in % | A24 |
| Resize-Handle | `role="separator"`, `aria-orientation="vertical"`, `aria-label`, 260/460/320 | D1/D12 |
| Explorer-Kopf | `aria-expanded="true"`, `aria-controls="explorer-tree-pane"`; Badge-Tooltip `files.changedBreakdown` | 32 px Desktop / 44 px mobil; kein Collapse in C |
| Mobile Tabs | `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, roving `tabindex` | 36 px, 44er-Treffer |
| Overlay/Drawer | `role="dialog"`, `aria-modal="true"`, `aria-label`; Schließen-Button `aria-label=sidebar.close`; Backdrop `aria-hidden` | Fokusfalle/-rückgabe |
| Running/Update | Live-Status `role="status"` (bestehend); Update `aria-expanded`/Dialog | Popover 700 |
| Touch-Ziele | ≥ 44×44 px (inkl. unsichtbarer Trefferflächen) | A11 |

---

## 8. Visuelle Sprache, Tokens, Typografie, Dichte, Motion

### 8.1 Theme-Quelle und Farbtokens

**Dark = App-OpenScale** (`app/globals.css:216-238`), **Light = Noctalia-light**
(`app/globals.css:124-168`); der Mock spiegelt beide Exakt (`preview/mock.css:20-108`). Kein
warmes Stone-Light (O2). Neue Tokens stehen im `:root` (Light) und werden im Dark nicht
überschrieben, sofern sie nicht themeabhängig sind.

| Token | Light (Noctalia-light) | Dark (OpenScale) | Verwendung in C |
|---|---|---|---|
| `--bg` | `#dcddea` | `#08090b` | Seite, Sidebar-/Kopf-Grund, Sektionen |
| `--bg-panel` | `#cfd2e4` | `#121212` | Rail, Palette, Popover (Menüs) |
| `--bg-hover` | `#c2c6dd` | `#1a1a1a` | Hover Zeilen/Items, `search-btn:hover`, `p-row:hover` |
| `--bg-selected` | `#b5bad5` | `#222222` | Selektierte Projekt-/Session-Zeilen |
| `--bg-subtle` | `rgba(41,43,69,.05)` | `rgba(237,237,237,.04)` | Plate-Strips (über `--bg`), Branch-Chip-Fläche, `kbd` |
| `--border` | `#a4aac9` | `#252525` | Haarlinien, Trennlinien, Rail-Kante |
| `--border-strong` | `#8b91b5` | `#383838` | Palette-/Overlay-Kante, Scrollbar-Daumen, Hover-Border |
| `--text` | `#292b45` | `#ededed` | Primärtext, Titel, aktives Light-Rail-Label (A27) |
| `--text-muted` | `#414765` | `#8a8a8a` | Meta-Text in Sidebar/Palette (A30), Eyebrows, Pfade, Icons in Ruhe |
| `--text-dim` | `#505675` | `#7a7a7a` | nur dekorative Labels auf `--bg`/Disabled (A30) |
| `--accent` | `#5058b1` | `#34e3a0` | Aktivkante/-icon, Fokusringe, Links, Live-Punkt, Rail-Aktiv (Dark-Label) |
| `--accent-fg` | `#f0eff7` | `#04140d` | Text auf Akzentfüllung (bestehende Buttons) |
| `--accent-hover` | `#373b91` | `#25c98a` | Hover auf Akzentfüllung (bestehend) |
| `--user-bg` | `#d5d7e7` | `#0c0c0c` | Suchbutton-Grund |
| `--danger` | `#a53c59` | `#ff6b6b` | Danger-Kante/-Icon, Fehlertexte auf `--bg`; Light-Menülabel `--text` (A29) |
| `--success` | `#4b6056` | `#34e3a0` | Status (bestehend) |
| `--warning` | `#685b1b` | `#f5b14b` | Update-Punkt/Warnungen (bestehend) |
| `--mark-ink` | `#6f6862` | `#ffffff` | Crosshairs/Ticks |
| `--mark-cross` | `var(--mark-ink)` | `65 %` Weiß (color-mix) | Crosshair-Linien |
| `--mark-tick` | `var(--mark-ink)` | `50 %` Weiß (color-mix) | Corner-Ticks |
| `--plate` | `var(--text)` | `#ffffff` | „Neu“-Platte |
| `--plate-ink` | `var(--bg)` | `#08090b` | Icon/Label auf der Platte |
| `--plate-hover` | `88 % --text + --bg` | `#e6e8ec` | Platte Hover |
| `--sidebar-scrim` (neu; Mock `--scrim`) | `color-mix(in srgb, #000 40%, transparent)` | dito | Overlay-/Drawer-Backdrop |
| `--sidebar-popover-shadow` (neu; Mock `--popover-shadow`) | `0 12px 32px -12px #000c` | dito | Palette (und Popover) |
| `--rail-w` (neu) | `72px` | `72px` | C-Rail |
| `--sidebar-w` | nur Mock: `320px` (`html[data-dir="c"]`) | – | **nicht in Produktion**; Panel-Layout-Prozente über `lib/panel-layout.ts` (320/260/460, D1/D14) |
| `--split` | Mock/DOM: `64%` Default | – | Laufzeit-Split-State der Sidebar (nicht persistiert) |
| `--sidebar-plate-h` (neu) | `32px` | `32px` | Sidebar-Plate-Strips; Explorer-Kopf hat eigene 32/44-px-Höhe |

Quellen: `preview/mock.css:20-113`; `app/globals.css:124-168,216-238`; D14. Theme-unabhängige
Geometrie-Tokens werden in beiden Theme-Blöcken deklariert, damit `theme-tokens.test.mjs` sie in
beiden findet (bestehende Konvention). Keine freien Farbwerte in C-Komponenten außer den
bestehenden Token-Referenzen; `#000c` im Schatten ist Bestand.

### 8.2 Typografie

| Rolle | Schrift | Größe/Gewicht | Einsatz |
|---|---|---|---|
| Display/Workspace-Name | Stack Sans Notch | 28/300 Brand π; **17 px/300** Workspace-Name (lh 1.15–1.2); | `preview/mock.css:379-392,763-775`; A3 |
| Body/UI | Inter (App) | 12–13 px, 400–600; Zeilentitel 12–13/550 | Zeilen, Leerzustände |
| Mono/Eyebrow | Geist Mono | 9 px/500 Rail-Label (Title Case, lh 1.2); 10 px uppercase Sektions-Eyebrows, Pfade, Untertitel, Branch-Chip, `kbd`; 11 px Suchbutton | `preview/mock.css:486-494,776-807,861-882,894-904` |
| Kenngrößen | Geist Mono (tabular) | Zähler 9–10 px; Badge 10–11 px | `os-num` beibehalten |
| Titel/Überschriften | Inter | 13–17 px; Workspace-Name Stack Sans Notch | – |

- **Title Case** für sichtbare Rail-Labels („Projekte“, „Kalender“, „Geplant“, „Einstellungen“,
  „Seitenleiste“); **Uppercase** ausschließlich für Eyebrows/Plate-Strips („BOTS“, „PROJECTS“,
  „EXPLORER“) und Paletten-Gruppenlabels (`// BOTS //`-Stil bleibt Mono-Uppercase; Mock). Keine
  `.p-kind`-Badges in der Produktion.
- Keine Kursiv-/Deko-Schriften, keine Emojis, kein Text in Icons; Zahlen in Mono
  (`font-variant-numeric: tabular-nums` beibehalten).

### 8.3 Dichte und Abstände

- **Höhen:** Rail-Item min. 64; Platte 64×64; Brand 44; Kopf 56; Suchbutton 36 (mobil 44);
  Sektions-Strip 32; Bot 44; Projekt 36/44; Session 32/44; Explorer 24/36 (Touch 44); Splitter 5;
  Palette-Input 44/48; `.p-row` 36/44; `.p-content-row` 44 mobil; Content-3-zeilig; Running 28;
  Update 32; Topbar 48 Desktop / 44 mobil; Sidebar-Tabs 36; Resize-/Menü-Griffe 24/28 (Touch 44).
- **Abstände:** Sidebar-Padding 8/12 (Kopf 0 8 0 12; Such-Container 8/12); List Padding 4/0/8;
  Palette 8/8/8/8 (mobil 6); Sektionen 0; Rail gap 6 (Brand/Sep/Group), Group gap 4;
  Menü-Zeile 36 (Touch 44), Menü-Padding 4, Menü-Breite `calc(100% - 16px)` am Kopf.
- **Radien:** 0 px überall (`--radius-control: 0px`, `--radius-panel: 0px`); Ausnahme:
  Live-Punkt/Ungelesen-Punkt rund (Bestand).
- **Keine Karten/Schatten** in der Sidebar; Schatten nur für Popover/Palette
  (`--sidebar-popover-shadow`), 1-px-Haarlinien für Trennung.

### 8.4 Motion

| Token (CSS) | Wert | TS-Konstante (`components/motion/animations.ts`) | Einsatz |
|---|---|---|---|
| `--duration-sidebar-hover` | **200 ms** | `DURATION_SIDEBAR_HOVER = 0.2` | Hover-Flächen/Farben in Rail/Sidebar/Palette |
| `--duration-sidebar-enter` | **300 ms** | `DURATION_SIDEBAR_ENTER = 0.3` | Sidebar-Overlay/Drawer ein, Palette ein |
| `--duration-sidebar-exit` | **150 ms** | `DURATION_SIDEBAR_EXIT = 0.15` | Sidebar-Overlay/Drawer aus, Palette aus |
| `--duration-sidebar-instant` | **0 s** | – (nur CSS) | diskrete `visibility`-Übergangszeit für Ein-/Ausblenden (damit keine rohe Zeit im Motion-Scan steht) |
| `--ease-instrument` | `cubic-bezier(0.16, 1, 0.3, 1)` | `EASE_INSTRUMENT = [0.16, 1, 0.3, 1]` | alle Sidebar-Bewegungen/Hover |
| bestehend: `--duration-hover` (100 ms), `--duration-enter` (200 ms), `--duration-exit` (100 ms), `--duration-enter-panel` (400 ms), `--duration-alert` (360 ms), `--ease-standard`, `--ease-emphasized`, `--ease-exit` | unverändert | bestehende Konstanten | übrige App/Bestand |

- **Regeln:** Neue Werte stehen **einmal** im `:root` von `app/globals.css` (nicht im Dark-Block)
  und in `animations.ts`; `components/motion/motion.test.mjs` verbietet freie Zeiten/Kurven in
  `transition:` (`:944-960`) und prüft Token-Gleichheit (`MOTION_TOKENS`/`ALL_DURATIONS`/
  `EASING_TOKENS` `:875-889` → in S1 um die neuen Werte erweitern). `lib/theme-tokens.test.mjs`
  prüft, dass die Theme-Blöcke vollständig sind.
- **Animierbar:** ausschließlich `transform`, `opacity`, `filter`. Dokumentierte Ausnahmen aus dem
  Bestand/Mock: Farb-/Rahmen-/Schatten-Hover (`background-color`, `color`, `border-color`,
  `box-shadow`) mit den Tokens; `@property --tl` (Corner-Ticks, Mock) nur wenn `motion.test.mjs`
  die Syntax zulässt; keine Layout-Animationen (`flex-basis`, `width`, `height` springen direkt
  beim Resize/Drag).
- **Overlay/Drawer:** `transform` + `opacity` (Backdrop) + `visibility` (Exit-Verzögerung), wie
  `preview/mock.css:1938-1963,2029-2046`; **Palette:** Erscheinen über `opacity`/`transform`
  (max. 200/300 ms), kein Layout-Shift des Inhalts.
- **`prefers-reduced-motion: reduce`:** `transition: none`/`animation: none` für alle
  Sidebar-Elemente; Zustandswechsel erfolgen sofort; Puls des Live-Punkts statisch.

### 8.5 Marken- und Instrumentelemente

- **Crosshairs/Ticks:** `--mark-cross` an den Sidebar-/Rail-/Topbar-Junctions, `--mark-tick` an
  den Ecken von Buttons/Platten (`tick-corners`); Light `#6f6862`, Dark `#ffffff` (Mock
  `preview/mock.css:40-46,101-102`; bestehende Tokens `globals.css:2492-2518`). Keine
  zusätzlichen dekorativen Linien in Zeilen.
- **Plate-Strips:** 32-px-Streifen mit `--bg-subtle`-Gradient über `--bg`, Haarlinien oben/unten,
  Eyebrow links, Zähler/Aktionen rechts; sticky top 0, z 1 innerhalb des Scrolls (D8).
- **Stepped Platte:** 3-px-Staircase-Clip-Path an der „Neu“-Platte, Fläche `--plate`, Icon/Label
  `--plate-ink`, Hover `--plate-hover` (`preview/mock.css:236-268,503-505`).

### 8.6 Z-Ebenen

| Ebene | Element | z-index |
|---|---|---|
| Flow | Desktop-Rail, Desktop-Sidebar, Group | **kein** `z-index`/`transform` |
| 1 | Sticky Plate-Strip, Explorer-Header im Scroll | `1` |
| 75 | Suchpalette (absolut in der Sidebar) | `75` (A20) |
| 199 | Backdrop (Overlay links 72; mobil top 44 + left 0) | `199` |
| 200 | Sidebar-Overlay/Drawer | `200` |
| 210 | Mobile Topbar (nur ≤ 640) | `210` |
| 220 | Sidebar-Resizer (Desktop) | `220` |
| 300 | Menüs/Popover/Workspace-Menü/Zeilenmenüs (Body-Portal) | `300` |
| 500 | Topbar-Panels (bestehend) | `500` |
| 700 | Update-Popover | `700` |
| 1300/1310/1400 | Explorer-Fenster / Baum-Menü darin / innere Dialoge | unverändert |

Mock-only-Werte (Sidebar 30, Rail 40, Sec-Head 6, Splitter 7, Tooltip 60, Mark 65, Popover 90,
Topbar-Menü 160) werden nicht in die Produktion übernommen (D13/A5). Rail-Tooltips entfallen in C
(kein Custom-Tooltip, A7).

---

## 9. Barrierefreiheit und i18n

### 9.1 Anforderungen

1. **Fokus sichtbar:** 2-px-`--accent`-Ring an jedem interaktiven Element (`:focus-visible`);
   negative Offsets nur Rail (−2 px) und Splitter (−1 px) gemäß Mock; Fokus nie durch Container-
   `overflow: hidden` abgeschnitten.
2. **Tastaturbedienung:** Alle Ziele per Tab erreichbar; Rail-Items Enter/Space; Palette ↑/↓/
   Enter/Esc; Splitter ↑/↓; mobile Tabs per Klick/Tap (Pfeiltasten optional); Menüs mit
   Pfeiltasten/Esc (Radix/Bestand); Fokusfallen in Overlay/Drawer/Dialogen.
3. **Namen und Rollen:** Siehe §7.5; Icons `aria-hidden="true"`; sichtbare Labels sind die
   zugänglichen Namen; `aria-pressed` für View-Toggles, `aria-current="page"` für die aktive
   Ansicht, `aria-expanded`/`aria-controls` für Menüs/Palette/Overlay/Drawer/Explorer.
4. **Statusmeldungen:** Suche/Leer/Fehler/Truncated mit `role="status"`/`alert`, nicht nur Farbe;
   Live-Punkt mit Text `sidebar.agentRunning`; Badge mit Tooltip und zugänglichem Text.
5. **Kontraste:** Text 4,5:1, grafische Objekte 3:1 (§10); Light-Label-Regeln A27/A29/A30.
6. **Touch:** ≥ 44×44 px Trefferfläche für alle primären Ziele auf ≤ 640 (auch wenn die visuelle
   Zeile 24/32/36 px hoch ist); Abstände zwischen Zielen ≥ 2 px.
7. **Zoom/Reflow:** Bei 200 %/320 px Breite bleibt die Sidebar bedienbar (Desktop-Sidebar kann
   per Resize auf 260 px verkleinert werden; Palette passt sich mit left/right 8 an; Texte
   ellipsen, kein horizontales Scrollen der Sidebar).
8. **Reduced Motion:** §6.4/§8.4.
9. **Sprache:** `lang`-Attr der App bleibt; alle neuen Strings über `useI18n`/Kataloge, keine
   hartkodierten deutschen Texte in Komponenten (Ausnahme bestehendes Kalendersystem).

### 9.2 i18n-Keys

**Vorhandene Keys (wiederverwendet; nicht umbenennen):**

| Bereich | Keys |
|---|---|
| Rail | `appRail.label`; sichtbar: `sidebar.new`, `sidebar.projects`, `skills.title`, `newsletters.title`, `stats.open`, `common.settings`; `aria-label`/`title`: `sidebar.newSessionTitle`, `sidebar.selectProject`, `projects.title`, `calendar.open` (deutsches Kalendersystem, `useCalendarText`; nur `de.ts:990`), `scheduled.open`, `skills.title`, `newsletters.open`, `stats.open`, `common.settings`, `sidebar.hide`, `sidebar.show` |
| Sidebar allgemein | `sidebar.hide`, `sidebar.show`, `sidebar.refresh`, `sidebar.selectProject`, `sidebar.projectActions`, `sidebar.sessionActions`, `sidebar.removeProject`, `sidebar.archived`, `sidebar.restore`, `sidebar.loading`, `sidebar.retry`, `sidebar.filterProjects`, `sidebar.noMatchingProjects`, `sidebar.noSessions`, `sidebar.showMore`, `sidebar.showLess`, `sidebar.expandProject`, `sidebar.collapseProject`, `sidebar.agentRunning`, `sidebar.addProject`, `sidebar.worktrees`, `sidebar.newWorktree`, `sidebar.createWorktreeTitle`, `sidebar.switchWorktree` |
| Suche | `sidebar.contentMatches`, `sidebar.contentMatchesTruncated`, `sidebar.contentSearchFailed` (ersetzt durch Palette-Zustände, siehe neu); **entfällt:** `sidebar.searchProjectsAndSessions` |
| Sektionen | `projects.title`, `projects.error`, `bots.title`, `bots.new`, `bots.actions`, `bots.chatCount`, `bots.empty`, `bots.loading`, `bots.loadFailed`, `scheduled.open`, `newsletters.open`, `stats.open`, `calendar.open` |
| Explorer/Footer | `files.explorer`, `files.loading`, `files.noFiles`, `files.explorerWindowTitle`, `files.changedCount`, `updates.available`, `layout.resizeSidebar`, `mobileNav.open`, `mobileNav.close`, `mobileNav.showSidebar` |

**Neue Keys** (umgesetzt in allen drei Katalogen `en.ts`/`de.ts`/`zh-CN.ts` an derselben Stelle
und in derselben Reihenfolge; Platzhalter identisch; `locale-parity.test.mjs` prüft Reihenfolge/
Werte/Übersetzung für `de` gegen `en` und die `zh-CN`-Parität; Allowlist am Dateiende ergänzt:
`appRail.groupSystem` DE=EN „System“, `sidebar.tabChats` DE=EN „Chats“):

| Key | Deutsch | Englisch | zh-CN | Verwendung |
|---|---|---|---|---|
| `sidebar.searchButton` | Suchen | Search | 搜索 | Suchbutton 36 px (ersetzt das permanente Suchfeld) |
| `sidebar.searchPlaceholder` | Projekte, Sitzungen, Bots, Dateiinhalte … | Projects, sessions, bots, file contents… | 项目、会话、机器人与文件内容… | Palette-Input-Platzhalter (Mock `preview/mock.html:452`) |
| `sidebar.paletteLabel` | Suche | Search | 搜索 | `aria-label` Palette/Input |
| `sidebar.paletteEmpty` | Keine Treffer | No matches | 无匹配结果 | Leerzustand Palette |
| `sidebar.paletteSearching` | Suche läuft … | Searching… | 正在搜索… | Lade-/Suchzustand Palette |
| `sidebar.paletteEsc` | Suche schließen | Close search | 关闭搜索 | Esc-Knopf `aria-label` (Mock `:453`) |
| `sidebar.close` | Seitenleiste schließen | Close sidebar | 关闭侧边栏 | × im Workspace-Kopf (Overlay/Drawer) |
| `sidebar.workspaceSwitch` | Projekt wechseln … | Switch project… | 切换项目… | Projektmenü / Workspace-Kopf `aria-label` |
| `sidebar.worktreeCreate` | Worktree anlegen … | Create worktree… | 创建 worktree… | Projektmenü |
| `sidebar.worktreeRefresh` | Worktrees aktualisieren | Refresh worktrees | 刷新 worktree | Projektmenü |
| `sidebar.tabsLabel` | Bereiche | Sections | 分区 | `aria-label` der mobilen `c-tabs` |
| `sidebar.tabChats` | Chats | Chats | 聊天 | Mobiler Tab `Chats` (DE=EN → Allowlist) |
| `sidebar.tabFiles` | Dateien | Files | 文件 | Mobiler Tab `Dateien` |
| `sidebar.splitHandle` | Sitzungen und Explorer teilen | Resize sessions and explorer | 调整会话与文件浏览器 | Splitter `aria-label` |
| `sidebar.contentSearching` | Inhalt wird durchsucht … | Searching content… | 正在搜索内容… | Inhalts-Suche lädt (Palette) |
| `sidebar.contentSearchEmpty` | Keine Treffer im Inhalt | No content matches | 内容中无匹配结果 | Inhalts-Suche leer (Palette) |
| `files.changedBreakdown` | {count} geänderte Dateien · {modified} geändert · {added} hinzugefügt | {count} changed files · {modified} modified · {added} added | {count} 个已更改文件 · {modified} 个修改 · {added} 个新增 | Badge-Tooltip (Default „5“) |
| `appRail.calendarLabel` | Kalender | Calendar | 日历 | sichtbares Rail-Label Kalender |
| `appRail.scheduledLabel` | Geplant | Scheduled | 计划 | sichtbares Rail-Label Geplant |
| `appRail.sidebarLabel` | Seitenleiste | Sidebar | 侧边栏 | sichtbares Rail-Label Toggle |
| `appRail.groupWork` | Arbeit | Work | 工作 | `aria-label` Gruppe Arbeit |
| `appRail.groupSystem` | System | System | 系统 | `aria-label` Gruppe System (DE=EN → Allowlist) |

- **Entfallen:** `sidebar.searchProjectsAndSessions` (alle Kataloge; `en.ts:201`), historische
  A-Keys `sidebar.searchLabel`/`sidebar.clearSearch` (nie angelegt); nicht anlegen:
  `sidebar.explorerAlwaysOpen`.
- **Platzhalter:** `{count}`, `{modified}`, `{added}`, `{path}` in allen Sprachen identisch halten
  (`locale-parity.test.mjs` prüft Platzhalter). `files.changedBreakdown` mit Zahlen aus dem
  Explorer-Datenbestand (Default 5 = 4 M + 1 A; A1/D7). Der Tooltip-Text „5 geänderte Dateien ·
  M 4 · A 1“ wird aus `files.changedBreakdown` mit `{count:5, modified:4, added:1}` gebildet.
- **Titel/Labels:** Sichtbare Rail-Labels Title Case (D15); Sektions-Eyebrows bleiben Uppercase
  (CSS/Format, kein eigener Key). Kürzel (`⌘K`, `Strg+K`, `Esc`, `↑ ↓ Enter`) werden nicht in
  Label-Keys gehängt, sondern als `<kbd aria-hidden="true">` bzw. Plattform-Formatierung gerendert.
- **Doku-Beispiele in diesem Paket** sind deutschsprachig; die Schlüsselwerte in der Tabelle sind
  die verbindlichen Katalogwerte.

---

## 10. Kontraste (eigene WCAG-Rechnung)

Methode: relative Luminanz nach WCAG 2.x (sRGB, Schwelle 0,04045), Kontrast `(L1+0,05)/(L2+0,05)`;
Werte auf Basis der Token-Hexwerte aus `preview/mock.css:20-108`/`app/globals.css:124-168,216-238`.
Gerundet auf zwei Nachkommastellen; keine Browser-/Automatik-Messung. **Text-Floor 4,5:1,
Grafik-Floor 3:1** (wie `lib/theme-contrast.test.mjs:78-100`).

### 10.1 Bestehende und neue Paare (Auswahl)

| Paar (Vordergrund / Hintergrund) | Light | Dark | Floor | Status |
|---|---:|---:|---:|---|
| `--text` / `--bg` | 10,21 | 17,01 | 4,5 | ok |
| `--text` / `--bg-panel` | 9,17 | 16,00 | 4,5 | ok |
| `--text` / `--bg-hover` | 8,14 | 14,87 | 4,5 | ok (neu geprüft) |
| `--text` / `--bg-selected` | 7,18 | 13,59 | 4,5 | ok (neu geprüft) |
| `--text-muted` / `--bg` | 6,73 | 5,77 | 4,5 | ok |
| `--text-muted` / `--bg-panel` | 6,05 | 5,43 | 4,5 | ok (neu geprüft, A30) |
| `--text-muted` / `--bg-hover` | 5,37 | 5,04 | 4,5 | ok (neu geprüft, A30) |
| `--text-muted` / `--bg-selected` | 4,73 | 4,61 | 4,5 | ok (neu geprüft, A30) |
| `--text-dim` / `--bg` (Bestandstest) | 5,32 | 4,64 | 4,5 | ok |
| `--text-dim` / `--bg-panel` | 4,78 | **4,36** | 4,5 | Dark unter Floor → A30 (Meta-Text `--text-muted`) |
| `--text-dim` / `--bg-hover` | **4,24** | **4,05** | 4,5 | unter Floor → A30 |
| `--danger` / `--bg` (Bestandstest) | 4,59 | 7,18 | 4,5 | ok |
| `--danger` / `--bg-panel` | **4,13** | 6,75 | 4,5 Text / 3 Grafik | Text Light unter Floor → A29 (Label `--text`); als Icon/Kante ≥ 3 ok |
| `--danger` / `--bg-hover` | **3,66** | 6,27 | 3 Grafik | Icon/Kante ok; Light-Text → A29 |
| `--success` / `--bg` | 5,01 | 11,99 | 3 (Grafik) | ok |
| `--warning` / `--bg-panel` | 4,51 | 10,06 | 4,5 | ok |
| `--accent` / `--bg` | 4,62 | 11,99 | 3 (Grafik) | ok |
| `--accent` / `--bg-panel` | 4,15 | 11,28 | 3 (Grafik) | ok als Icon/Kante |
| `--accent-fg` / `--accent` | 5,46 | 11,38 | 4,5 | ok |

### 10.2 Rail-Label und Aktivfläche

| Paar | Light | Dark | Bewertung |
|---|---:|---:|---|
| Rail-Label in Ruhe: `--text-muted` / `--bg-panel` | 6,05 | 5,43 | ok |
| Rail aktiv Dark: `--accent` / 10-%-Akzentmix auf `--bg-panel` (`#152720`) | – | 9,41 | ok |
| Rail aktiv Light: `--accent` / 10-%-Akzentmix auf `--bg-panel` (`#c2c6df`) | **3,69** | – | unter 4,5 → A27 |
| Rail aktiv Light: `--text` / 10-%-Akzentmix (`#c2c6df`) | **8,15** | – | verbindlich A27 (Label `--text`) |
| Rail-Icon/Kante `--accent` / 10-%-Mix | 3,69 | 9,41 | Grafik-Floor 3 ok |
| Rail-Item Hover: `--text` / `--bg-hover` | 8,14 | 14,87 | ok |
| Suchbutton Ruhe: `--text-muted` / `--user-bg` | 6,35 | 5,67 | ok |
| Suchbutton Hover: `--text` / `--bg-hover` | 8,14 | 14,87 | ok |

### 10.3 Verbindliche Regeln und Testausbau (S1/S8)

1. **A27:** Aktives Rail-Label in Light = `--text`, in Dark = `--accent`; Fläche (10-%-Mix),
   3-px-Kante und Icon bleiben `--accent`.
2. **A29:** Danger-Zeilenlabel in Light = `--text`, Icon/Kante = `--danger`; Dark = `--danger`.
   `--danger`/`--bg-panel` und `--danger`/`--bg-hover` werden als Grafik-Paare (Floor 3) geprüft.
3. **A30:** Meta-Text in Sidebar/Palette (`.p-group-label`, `.p-row-sub`, `.p-content-path`,
   Pfade/Untertitel) = `--text-muted`; keine `.p-kind`-Badges in der Produktion (Mock-Klasse
   `.p-kind` entfällt); `--text-dim` bleibt auf `--bg`/dekorativ (Bestandstest). Neue Testpaare:
   `--text-muted` auf `--bg-panel`, `--bg-hover`, `--bg-selected` (Floor 4,5) in beiden Themes.
4. **Kontrasttest:** `lib/theme-contrast.test.mjs:78-120` wird um die neuen Paare erweitert;
   `lib/theme-tokens.test.mjs` prüft die Sidebar-Motion-/Geometrie-Tokens in beiden Theme-Blöcken.
   Die Werte in §10.1/10.2 sind die erwarteten Sollwerte (Toleranz ±0,02 durch Rundung).
5. **Keine Floor-Senkung:** Einzelne Light-Paare (z. B. `--text` auf `--border-strong` 4,47) sind
   keine Textflächen und werden nicht als solche verwendet.

---

## 11. Komponenten- und Code-Mapping

### 11.1 Dateien → C-Änderungen

| Datei/Bereich | Ist (Zeilen) | C-Änderung | Slice |
|---|---|---|---|
| `lib/panel-layout.ts` | Key `:20`; Default/Min/Max 260/180/480 `:22-24`; Normalisierung `:110-129` | Default **320**, Min **260**, Max **460**; Prozente unverändert; 0-Guard; benannte Konstanten exportieren | S2 |
| `lib/panel-layout.test.mjs` | `:27-43` (1366→19,03 %, 1440→260 px) | Erwartungen 1440→22,22 %, 1366→23,43 %, Default-Summe 100, Clamping 260–460 | S2 |
| `lib/sidebar-open.ts` (neu) | – | Storage-Key `omp-web:sidebar-open`, Default offen, nur ≥ 641 lesen/schreiben, try/catch | S3 |
| `lib/sidebar-open.test.mjs` (neu) | – | Default, „false“, Mobile-Gate, kaputte Werte | S3 |
| `hooks/useSidebarMode.ts` (neu) + Test | verstreute Modus-Logik | Viewport-Modus (`fixed`/`overlay`/`mobile`) via `matchMedia`-Queries §2.1, `sidebarOpen`, Toggle/Close; `matchMedia`-Stub im Test | S3 |
| `components/AppShell.tsx` | `TOP_BAR_ICON_BUTTON_SIZE=36` `:87`; Sidebar-Panel `:1361,1426-1466`; Backdrop `:1383`; Mobile-Topbar `:1529,1548,1580`; Freiraum 36 `:1931`; z 500 `:1941`; Legacy-Keys `:400-401` | Zusätzliche Konstante `MOBILE_TOP_BAR_ICON_BUTTON_SIZE=44`; Overlay/Drawer-Geometrie §7; Trigger 44 mobil; Focus-Falle/Esc-Kette; Palette-Shortcut; Panel-Layout-Konstanten; **keine `<OmpUpdateIndicator/>`-Montage mehr** (Footer-Stack in `SessionSidebar`) | S3 |
| `components/AppShell.sidebar-mode.test.mjs` (neu) | – | Breakpoint-Modi, Overlay `left:72`/320, Drawer, Persistenz-Gate, Schließpfade | S3 |
| `components/AppShell.unit.test.mjs` | `:410-411,433` 36 px mobil | 44 px mobil, Desktop 36 | S3 |
| `components/AppShell.panel-resize.test.mjs` | 260/180/480-Erwartungen | 320/260/460; gespeicherte 480→460 | S2/S3 |
| `components/AppRail.tsx` | `RailButton` `:57-76` (Icon-only, title/aria); Toggle oben `:100-120`; Items `:123-226`; Statistik Admin `:200-214` | 72-px-Label-Rail: sichtbare Title-Case-Labels, Icons 20, Neu-Platte 64×64, Gruppen Arbeit/System, Toggle zuletzt, `aria-current` bei aktiv, Settings ohne pressed; kein Desktop-z-index | S4 |
| `components/AppRail.unit.test.mjs` | `:87-166` `title`-Array/Icon-only | Sichtbare Labels, `aria-label`-Bestand, Reihenfolge, Admin/Disabled, Toggle-ARIA | S4 |
| `app/globals.css` | Root/Dark `:120-245`; Motion `:182-207,244`; `.app-rail` `:1709-1790`; Chrome-Breakpoints `:1633-1700`; Plate-Strip `:2535-2539`; MobileNavGrid `:2653-2733` | Neue Tokens (`--rail-w`, `--sidebar-plate-h`, `--sidebar-scrim`, `--sidebar-popover-shadow`, Sidebar-Motion/`--ease-instrument`); `.app-rail` C; Sidebar-Overlay/Drawer/Breakpoints; `.c-panes`/Splitter/Palette; mobile Tabs/44er-Ziele; bestehende Tokens unverändert | S1/S5/S6/S8 |
| `components/SessionSidebar.tsx` | `SESSION_ROW_HEIGHT=40` `:392`; mobil 44 `:410`; `sidebar-scroll` `:1173`; Bots `:1187`; Suchfeld `:1309-1322`; Content-Treffer `:1337-1435`; Kopf/Body `:1187-2040`; Archiv `:2041-2045,2173-2390`; Explorer `:2048-2137`; Running `:2138-2168` | Kopf 56 / Menü (Portal `#ws-menu-c`, z 300) / Suchbutton 36 / Palette / ein Sitzungs-Scroll (ohne 40-%-Deckel) / Splitter / Explorer-Pane immer offen (eigener Scroll) / Zeilen 32/44 / Tabs mobil (`.c-panes[data-tab]`) / Footer-Stack `sidebar-footer-stack`; Explorer-Key in C ungenutzt; bestehende Dialoge/Handler erhalten | S5/S6 |
| `components/BotsSection.tsx` | `maxHeight:40%` `:179`; Zeilen/Bot-Menüs | Deckel entfernen; Bot-Zeile 44, Bot-Chat-Zeile 26–28 mit 44er-Treffer; Menüs Ebene 300; optionale `filter`-Prop bleibt erhalten; Aktionen erhalten | S5 |
| `components/FileExplorer.tsx` | Zeilen 36 mobil `:1465-1467,1862`; Dialog 1400 `:568`; Fenster 1300 `:1008`; Baum-Menü 1310 `:2945`; `popupOpen`-Callback | In Sidebar-Pane: Zeilen 24/36 + 44er-Treffer, Badge 5, `aria-expanded="true"`, `onChangesSummaryChange` (`ChangesSummary`), Kopf 32/44; Fenster/Dialoge unverändert | S6 |
| `components/OmpUpdateIndicator.tsx` | `minHeight:34` `:162`; Popover 700 `:201` | `minHeight:32`; Footer-Stack in `SessionSidebar` (`.sidebar-footer-stack`), nicht mehr in `AppShell` | S7 |
| `components/motion/animations.ts` | Konstanten `:30-92` | `DURATION_SIDEBAR_HOVER=0.2`, `_ENTER=0.3`, `_EXIT=0.15`, `EASE_INSTRUMENT=[0.16,1,0.3,1]`; Sync mit CSS (`--duration-sidebar-instant: 0s` nur CSS, nicht TS) | S1 |
| `components/motion/motion.test.mjs` | Token-Listen `:875-889`; Verbote `:944-960` | Neue Tokens in `MOTION_TOKENS`/`ALL_DURATIONS`/`EASING_TOKENS`; Transition-/Easing-Prüfung deckt C-Styles | S1 |
| `lib/theme-tokens.test.mjs` | prüft `--duration-hover` in Theme-Blöcken | Prüft neue Sidebar-Tokens in beiden Theme-Blöcken | S1 |
| `lib/theme-contrast.test.mjs` | `PAIRS` `:78-100`; Rechner `:32-120` | A27/A29/A30-Paare ergänzen; `--danger` Panel/Hover Floor 3, `--text-muted` auf Panel/Hover/Selected Floor 4,5 | S1/S8 |
| `components/MobileNavGrid.tsx` + Test | Bestand 3×3, 9 Zellen | Keine Zieländerung; nur Shell-Einbindung/Topbar-Trigger 44; Test um 44er-Trigger ergänzen | S8 |
| `hooks/useKeyboardShortcuts.ts` | Esc Agent `:50-59`; `Ctrl+Alt+N` `:61-67` | Esc-Schichtung/Palette-Toggle (D9) in `AppShell`/Sidebar; `Ctrl+Alt+N` bleibt; Tests erweitern | S3/S5 |
| `hooks/useSessionContentSearch.ts` | min 2/max 100/Debounce 300 `:35-41`; Zustände `:58-62` | Unverändert nutzen in der Palette (A28) | S5 |
| `components/SessionSidebar*.test.mjs`, `BotsSection.unit.test.mjs`, `lib/ui-audit.test.mjs` | bisherige Suchfeld-/Scroll-/Explorer-/MaxHeight-Erwartungen | C-Struktur: Suchbutton+Palette, Split-Pane/Splitter, Explorer immer offen, Zeilenhöhen, neue Keys, keine 40-%-Deckel; neue Tests `SessionSidebar.palette.test.mjs`, `SessionSidebar.split.test.mjs`, `SessionSidebar.tabs.test.mjs`, `AppShell.sidebar-mode.test.mjs`, `SidebarSplitter.tsx` | S5/S6 |
| `lib/i18n/messages/{en,de,zh-CN}.ts` + `lib/i18n/locale-parity.test.mjs` | `sidebar.searchProjectsAndSessions` `:201`; Allowlist am Dateiende | Neue Keys §9.2 in allen drei Katalogen in gleicher Reihenfolge umgesetzt; alten Key entfernen; Allowlist `appRail.groupSystem`, `sidebar.tabChats` | S5 |
| `docs/design/2026-12-sidebars/*` | Designpaket (C) | S0-Status/Slices/Evidenz `evidence-c/` mit 13 PNGs + `measure-run2.json` + README | S0/S9 |

### 11.2 Erhaltene Bausteine (nicht umbauen)

- BotsSection: Bot-Dialoge, Bot-Chat-Baum, Aktionen (New/Edit/Delete/New chat), Fehler/Retry,
  `aria-expanded` des Bots.
- Session-/Projekt-Baum: Inline-Rename, Session-Menü (Fork, Rename, Delete mit Bestätigung,
  Terminal, Kopieren), Worktree-Liste mit dirty/force, Projekt hinzufügen, Projekt entfernen mit
  Undo, Session-Archiv/Restore, „Mehr anzeigen“.
- Explorer: Dateibaum, Git-Status, Datei öffnen, Explorer-Fenster (1300) samt Menüs (1310) und
  Dialogen (1400).
- Content-Suche-Hook und seine Fehlergrenzen (2/100/300, Abort, truncated/error).
- Running-Footer/Agent-Stopp (Esc außerhalb von Inputs), Update-Indikator samt Popover/Neustart.
- `MobileNavGrid`, Topbar-Panels (Ebene 500), rechtes Panel, Composer, Terminal, Settings,
  Kalender/Scheduled/Newsletters/Bots-Views, Theme-Umschalter.
- Persistenz-Keys: `omp-app-shell-panel-layout`, `omp-web:unread-session-ids`,
  `omp-web:collapsed-projects`, `omp-web:removed-projects`, `pi-web:file-explorer:open`
  (außerhalb der C-Sidebar), Legacy-Keys bleiben entfernt.

---

## 12. Grenzen, Abweichungen und Abnahme

### 12.1 Was dieses Design nicht liefert

Hinweis: Die folgenden Abgrenzungen beschreiben den Designumfang. Die Umsetzung selbst ist in
§12.4 und in `evidence-c/README.md` belegt.

- Keine Umsetzung, kein Produktionscode, keine Commits, keine neuen Abhängigkeiten, keine
  Backend-Änderungen.
- Keine Umsetzung der historischen Vergleichsrichtungen A „Leitstand“ / B „Ein Blatt“ (nicht umgesetzt); ihre Screens/Shots bleiben Vergleichsbestand.
- Kein warmes Stone-Light (O2); kein neues Theme-System.
- Kein Umbau von Chat, Composer, Topbar-Inhalten (Desktop), rechtem Panel, Dialogen und
  Explorer-Fenster über die genannten Maße/Trigger hinaus.
- Kein neuer Such-Endpoint, keine Vektor-/Backend-Suche; die Palette nutzt lokale Titel- sowie
  die bestehende Content-Suche (A28).
- Keine Persistenz des Split-Verhältnisses (A21); keine Verwendung von
  `pi-web:file-explorer:open` in der C-Sidebar (A22).

### 12.2 Übersicht der C-Auflösungen (Kurzform)

| # | Thema | Auflösung |
|---|---|---|
| A1 | Badge | 5 (4 M + 1 A) überall; Zustände 0/…/— |
| A2 | Plate-Strip | 32 px Sidebar via `--sidebar-plate-h`; global 34 unverändert |
| A3 | Workspace-Kopf | 56 px, Name 17 px (Desktop + mobil) |
| A4 | Explorer-Höhe | 64/36 Default, min 160 je Pane (keine 38-%-Historie) |
| A5 | z-index | Produktion ohne Desktop-z-index auf Rail/Sidebar; Sticky 1; Palette 75; Menüs 300; Update 700 |
| A6 | Rail-Reihenfolge | Toggle **zuletzt**; Statistik nur Admin; Neu oben |
| A7 | Tooltips/Kürzel | Keine Custom-Tooltips, keine Kürzel-Suffixe; `⌘K`/`Ctrl+K` nur Palette |
| A8 | Rail-Labels | Title Case |
| A9 | Mobiler Drawer | Unter 44-px-Topbar, Topbar z 210, Backdrop top 44, × 44, Tabs mobil |
| A10 | Explorer-Zeile | 24/36 px visuell, 44er-Treffer (Mock 44 mobil) |
| A11 | Mobile Trigger | 44×44 via `MOBILE_TOP_BAR_ICON_BUTTON_SIZE=44`; Desktop 36 |
| A12 | Motion | Neue Sidebar-Tokens 200/300/150 + `--duration-sidebar-instant: 0s` (nur CSS) + Instrument-Kurve; bestehende Tokens bleiben |
| A13 | 40-%-Deckel | Entfällt; ein Sitzungs-Scroll + Explorer-Scroll |
| A14 | Shots/EVIDENCE | 41 Shots + README; EVIDENCE-Kopf C; Produktions-Evidenz S9 vorhanden: `evidence-c/` (13 PNGs + `measure-run2.json` + README), `EVIDENCE.md` fortgeschrieben |
| A15 | Update-Streifen | 32 px über Running 28; im Mock nicht gezeichnet; funktional; Footer-Stack in `SessionSidebar` (nicht mehr `AppShell`) |
| A16 | B-Kopf | Historische Vergleichsrichtung (nicht umgesetzt) |
| A17 | Rail-Item | 72 × min 64; Platte 64×64; Icon 20 + Label 9/500 |
| A18 | Rail-Aktiv | 10-%-Mix + Akzent + 3-px-Kante + `aria-current`/`aria-pressed`; Zeilen `--bg-selected` |
| A19 | Uppercase vs. Title Case | Produktion Title Case ohne Transform; SVG/Mock-CSS-Uppercase historisch |
| A20 | Palette-z | 75 lokal in der Sidebar |
| A21 | Split-Persistenz | Kein Key; Default 64 %; Doppelklick 64 % |
| A22 | Explorer-Key | `pi-web:file-explorer:open` in C ungenutzt, für Bestand erhalten |
| A23 | Splitter-Maß | 5 px (Mock-CSS); Generator 4 px historisch; 64/36 Default |
| A24 | Splitter-ARIA/Clamp | Prozent-ARIA; `minPct = clamp(160/H,10 %,45 %)` bis 85 %; ↑/↓ ±4 %; Dblclick 64 % |
| A25 | Mobile Tabs | `Chats \| Dateien` statt Split (`.c-panes[data-tab="chats"\|"files"]`, kein globales `html[data-tab]`); Explorer-Kopf wechselt mobil nicht Tab; Desktop kein Collapse |
| A26 | `⌘P` | Nicht übernommen; nur `Ctrl+Alt+N` und `⌘K`/`Ctrl+K` |
| A27 | Light Rail-Label | Label Light `--text`, Dark `--accent`; Icon/Kante `--accent` |
| A28 | Palette-Daten | Lokale Suche + `useSessionContentSearch`; `<mark>` nur Mock; maskierte Snippets |
| A29 | Light `--danger` | Danger-Label in Light `--text`, Icon/Kante `--danger`; Dark `--danger` |
| A30 | Meta-Text | `--text-muted` statt `--text-dim` auf Panel/Hover/Selected; Testpaare ergänzt; keine `.p-kind`-Badges in der Produktion |

### 12.3 Abnahmekriterien (C, Kurzform; Details `ROADMAP.md` §3/§6)

1. **Layout:** Fixe Spalte ≥ 1024 quer/≥ 1081; Overlay 641–1023 + Portrait 641–1080 mit Rail 72
   und Sidebar 320 ab `left:72`; mobil ≤ 640 ohne Rail mit Drawer unter 44-px-Topbar; Chatbreiten
   1048 (1440) / 632 (1024) / 688 unbedeckt (1080 Overlay) `[INFERENCE]`.
2. **Rail:** 72 px, Brand π, Neu-Platte 64×64, Title-Case-Labels, Gruppen Arbeit/System, Toggle
   zuletzt, Statistik nur Admin, Fokus Offsets, aktive Fläche A18/A27, keine Tooltips/Kürzel.
3. **Sidebar:** 320/260/460, Kopf 56/Name 17, Branch-Chip, Projektmenü mit vier Aktionen,
   Suchbutton 36, Palette-Geometrie inkl. mobil, Treffergruppen/Zustände/Fokus/Outside-Click,
   ein Sitzungs-Scroll ohne 40-%-Deckel, Zeilenhöhen 32/36/44.
4. **Split/Explorer:** `.c-panes`, 64/36, min 160, 5-px-Splitter mit Pointer/Keyboard/Dblclick,
   ARIA-Prozent/Clamp, Explorer immer offen, eigener Scroll, 24/36-Baum, 44er-Touch, Badge 5,
   `pi-web:file-explorer:open` ungenutzt, kein Collapse, mobil Tabs.
5. **Footer:** Update 32 über Running 28, Popover 700, funktional.
6. **Overlay/Drawer/Fokus:** Geometrie, Backdrop, ×, Esc-Kette, Fokusfalle/-rückgabe,
   `omp-web:sidebar-open` (nur ≥ 641), kein Schreiben mobil, Legacy-Keys entfernt.
7. **Tokens/Motion:** O2-Farben, neue Tokens in `globals.css` + `animations.ts` synchron
   (`--duration-sidebar-instant: 0s` nur CSS), `motion.test.mjs`-Listen erweitert, keine freien
   Zeiten/Kurven, reduced motion aus, Kontraste §10 inkl. A27/A29/A30.
8. **i18n:** Alle Keys §9.2 in `en`/`de`/`zh-CN`, gleiche Reihenfolge, keine leeren Werte,
   Platzhalter gleich, Allowlist `appRail.groupSystem`/`sidebar.tabChats`, alter Suchkey entfernt.
9. **Erhalt:** Alle Aktionen aus §4.7/§11.2 funktionieren; Explorer-Fenster/Ebenen; bestehende
   Tests angepasst, neue Tests für Modus, Persistenz, Palette, Splitter, Tabs, Fokus, Kontraste.
10. **S0–S9:** Evidenz unter `evidence-c/`, `EVIDENCE.md`-Status durch den Lead fortgeschrieben;
    `bun run verify`, `lint`, `test:fast`, `test` im globalen Build-Lock mit ≤ 2 Jobs.

### 12.4 Umsetzungsstand C (2026-12-18)

Richtung C ist im Arbeitsbaum umgesetzt (kein Commit/Push/Deploy). Evidenz:
[`evidence-c/README.md`](evidence-c/README.md) mit 13 PNGs, [`evidence-c/measure-run2.json`](evidence-c/measure-run2.json)
und fortgeschriebenem [`EVIDENCE.md`](EVIDENCE.md). Gegenüber dem Designstand festgehaltene
Umsetzungsdetails:

- **Palette/ARIA:** Suchbutton `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls="sidebar-search-palette"`;
  Container `#sidebar-search-palette` `role="search"` + `aria-label=sidebar.paletteLabel`; Input
  `type="text"`, `role="combobox"`, `aria-controls="sidebar-palette-results"`, `aria-expanded`,
  `aria-autocomplete="list"`, `aria-activedescendant`; Ergebnisliste `role="listbox"` (`aria-busy`),
  Optionen `role="option"` mit `aria-selected`; Leerzustand `.p-empty-title`; keine `.p-kind`-Badges.
- **Workspace-Menü:** eigenes Portal `#ws-menu-c`, `zIndex: 300` (weitere Zeilenmenü-Portale
  ebenfalls 300); Trigger `aria-controls="ws-menu-c"`; Esc schließt.
- **Explorer-Kopf/Badge:** 32 px Desktop / 44 px mobil; `FileExplorer` meldet `ChangesSummary`
  (`status`/`count`/`modified`/`added`) über `onChangesSummaryChange` an `SessionSidebar`; Badge
  18×18 mit `5`/`0`/`…`/`—` und `data-status`; Tooltip `files.changedBreakdown`/`sidebar.changedFiles`.
- **Mobile Tabs:** `.c-panes[data-tab="chats"|"files"]` schaltet die Panes (kein globales
  `html[data-tab]`), Tabs `role="tablist"`/`role="tab"` mit Roving-Tabindex und Pfeil/Home/End;
  Splitter mobil `display: none`.
- **Footer-Stack:** in `SessionSidebar` (`.sidebar-footer-stack`), `<OmpUpdateIndicator />` oben,
  Running-Footer unten; `<OmpUpdateIndicator />` ist nicht mehr in `AppShell`.
- **Tokens/Motion:** `--duration-sidebar-instant: 0s` nur im CSS-Root (diskrete
  `visibility`-Übergangszeit; nicht in `animations.ts`); kein `--sidebar-w` in Produktion
  (Panel-Prozente 320/260/460); `--sidebar-plate-h: 32px` für Plate-Strips, Explorer-Kopf hat
  eigene 32/44-Höhe.
- **Erhalt/Bestand:** optionale `BotsSection`-Prop `filter` bleibt; i18n-Kataloge `en`, `de`,
  `zh-CN` gepflegt (inkl. `files.changedBreakdown`); `locale-parity.test.mjs` ist Bestandteil von
  `test:fast` (nur die 2 vorbestehenden Baseline-Fails).
- **Neue Dateien:** `components/SidebarSplitter.tsx`, `hooks/useSidebarMode.ts`,
  `lib/sidebar-open.ts`; neue Tests `components/AppShell.sidebar-mode.test.mjs`,
  `components/SessionSidebar.palette.test.mjs`, `components/SessionSidebar.split.test.mjs`,
  `components/SessionSidebar.tabs.test.mjs`, `hooks/useSidebarMode.test.mjs`,
  `lib/sidebar-open.test.mjs`.
- **A/B-Artefakte:** `svg/`, `png/` (inkl. `a-*`-Motive) und `preview/` bleiben als Historie
  unangetastet; kein URL-Deploy/Commit in dieser Runde.
- **Gates (letzter Code-Stand):** Typecheck Exit 0 (7 s); Lint Exit 0 (0 Errors, 64 Warnings,
  64 s); `test:fast` Exit 1 (3613 pass / 3 skip / 2 fail, 254 s, 3618 Tests/429 Dateien; nur
  vorbestehende Fails `lib/omp-theme.unit.test.mjs:130`, `lib/skill-lock.test.mjs:28`);
  Coverage-Lauf Exit 1 (3613/3/2, 235 s, dieselben 2 Fails); Coverage-Gate Exit 1 (4888/5557
  Funktionen = 88,0 %, 669 ohne Test; 4 Baseline-Verstöße in unveränderten Dateien:
  `ChatWindow.tsx 15→16`, `MessageView.tsx 20→21`, `hooks/useAgentSession.ts 29→30`,
  `lib/rpc-manager.ts 50→53`; Verbesserungen `AppShell 86→84`, `SessionSidebar 66→54`; neu
  `SidebarSplitter 12/12`, `useSidebarMode 14/14`, `sidebar-open 3/3`; unverändert
  `FileExplorer 85=85`, `AppRail 8/8`, `BotsSection 31/31`, `OmpUpdateIndicator 17/17`);
  **Build** Exit 0 (123 s; `Compiled with warnings` mit vorbestehender Warnung `Critical
  dependency: the request of a dependency is an expression` in
  `app/api/sessions/[id]/export/route.ts`).
- **Offene Evidenz-Lücken:** siehe `evidence-c/README.md` §3 (390/Update nur Lauf 1 protokolliert,
  260/460 nicht im Browser gemessen, mobiler Shortcut/Fokus nicht separat, Mobile-Shots vor
  Explorer-Ready-Wait/mit Dev-Pill).
