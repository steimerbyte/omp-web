# Mobile-Layout-Audit & Calendar-Wafer-Baseline (HEAD 8b0880c)

**Basis:** Isolierter Produktionsbuild in `/tmp/omp-audit-wt` (Worktree @ `8b0880c`), `next start` auf `:30141`, Chromium 159.0.8154.6, Wegwerf-HOME `/tmp/omp-evidence-home`, 11 Demo-Termine geseedet. Keine App-Code-Änderungen. Hinweis: Der Haupt-Arbeitsbaum enthält inzwischen uncommittete Mobile-Änderungen anderer Worker; dieser Report misst ausschließlich `8b0880c`.
**Umfang:** 8 Kontexte (360×800, 390×844, 430×932, 768×1024; je Dark/Light) + Reduced-Motion; 94 Zustände, 60 Screenshots; Views/Chat/Projekte/Stats/Kalender (Monat/Woche/Tag/Dialog)/Settings/Drawer/Explorer/Palette/Nav-Grid.
**Positiv-Baseline:** Kein Dokument-Horizontaloverflow, keine ungeclippten Elemente außerhalb des Viewports, keine überlappenden Topbars, alle Dialoge im Viewport (360: Termin-Dialog 328×722,7 in 800, Settings 342×760; 390: 358×598,4 / 370,5×801,8), 0 Console-/Page-Errors, 0 Fatals.
**Rohdaten:** `/tmp/mobile-polish-wafer.json`, `/tmp/mobile-polish-audit.json`; Kopien `docs/evidence/2026-12-mobile-polish/before/{wafer-baseline.json,audit-baseline.json}`.

## Priorisierte Befunde

| Schwere | Ansicht | Viewport/Theme | Messwert | Datei + Selektor / Verdacht |
|---|---|---|---|---|
| **Hoch** | Kalender Monat | 360/390/430, dark+light | Termin-Titel-Spans nur **2,42 / 6,7 / 12,42 px** breit (überBy bis 69 px, 10–12 Chips geclippt; z. B. „Design Review“, „Release Vorbereitung“); „2 weitere“ 44,4/53 px (360) | `components/CalendarView.tsx` `EventChip`/`[data-cal-chip]` in 7-Spalten-Grid `repeat(7,minmax(0,1fr))`: Zeit-Span (9 px) + Padding 5 px + Gap 4 px lassen keinen Titelplatz |
| **Hoch** | Kalender Woche | 360/390/430, dark+light | Termin-Titel **29,4 / 33,7 / 39,4 px** (überBy 38–51 px); Ganztags 30,4–40,4 px (bis 71 px over); Header-H1 **185,5/215,5/255,5 px** statt 279 px (überBy 93/63/23 px, „KW 51 · 14.12.2026 – 20…“) | `CalendarView.tsx` Week-Grid `minmax(0,1fr)`, Event-Block `left:2/right:2`, Header-`h1` `flex:1 1 120px` + Ellipsis |
| **Hoch** | Kontrast Dark (titanium) | 360–768 dark | Aktiv/ausgewählt: `#e5e5e7` auf `#0082b3` = **3,45:1** (9–12,5 px: Monat/Woche/Tag, 24 Std., Model-Rollen, Global, Projekt, Update-Streifen); **`06:26` `#9ca3b0` auf `#0082b3` = 1,71:1**; Ferien `#ff4757` auf `#2a3038` 3,99:1; muted/dim `#838994` auf `#2a3038` 3,78:1 | `lib/omp-theme.ts` Default-Dark `"titanium"` + `app/globals.css` `.c-project-head.is-selected`, `.p-row[aria-selected="true"]` und Komponenten mit `background: var(--bg-selected)`; Paletten-Test prüft nur `--bg`/`--bg-panel` |
| **Mittel** | Kontrast Light | 360–768 light | Sidebar-Zeit `06:26` `#5f5f5f` auf `#d0d0e0` **4,19:1**; Kalender-Zeiten `#5a8080` auf `#fffae6` **4,15:1** (9 px) | Light-Palette in `lib/omp-theme.ts`; `CalendarView.tsx` EventChip-Zeit, `.p-row` muted |
| **Hoch** | Touch-Ziele <44 px | 360–430 dark (light identisch), 768 Settings | Kalender-Header: Prev/Next 28×28, Heute 54,5×28, Tabs 46–62×28, ICS 123,5×32, Neu 130×34; Woche-Tagesköpfe 46×43,5. Chat: Schnellphrasen h=22,25, Senden/Modell h=28, More 32×28. Projekte: ± 20×20, Löschen 22×22, Öffnen 55,6×16,5. Explorer: Icons 22×22/24×24, Breadcrumbs h=18,5 (32/39 unter 44). Settings: Close 57×32, × 19×20, Scopes h=26, Selects h=34, Speichern h=34 (768: 35/35 <44). Stats-Segmente h=25, Dialog-Swatches 22×22, Checkbox 13×13, Sidebar-Tabs h=34 | `CalendarView.tsx` Header (feste 28/32/34 px, kein Mobile-Sizing), `ChatInput.tsx` QuickPhrases, `FileExplorer.tsx`/`.explorer-head`, `SettingsConfig.module.css`, `StatsView.tsx`, `SessionSidebar.tsx`; Zählung bei Overlays inkl. Underlay |
| **Mittel** | Sidebar-Kopf | alle 360–768, dark+light | Workspace-Name `werkhalle-demo` sichtbar nur **40,8 / 64 / 64 / 44 px** (Inhalt 126 px; überBy 85/62/62/82) → „werkh…“; Pfad 77,8–101 px von 156 px (überBy 55–78); Branch-Chip 81 px | `components/SessionSidebar.tsx` `.sidebar-ws-head` + `app/globals.css` `.ws-main`/`.ws-name`/`.ws-actions`/`.branch-chip` (Aktionen + Chip quetschen `.ws-main`) |
| **Mittel** | Topbar Chat | 360–430, 768 | `topbar-scroll` scrollWidth **728 vs 360/390/430** (768: **981 vs 696**), `overflow-x:auto`, maxScrollLeft 368/338/298/285; 5 Kinder (mobile) bzw. 2 (768) rechts außerhalb (Pfadblock 220 px, Theme, Sprache, Session-Aktionen, Session-Info); Pfad-Span 191 vs 301 px | `components/AppShell.tsx` `[data-testid="topbar-scroll"]` (`overflowX:auto`; Kommentar nennt 656/390 als bewusst), `data-topbar-fade`; ohne aktive Session 582 vs 390 (Probe) |
| **Mittel** | Rotation Phone→Landscape | 360/390/430 → 800×360 / 844×390 / 932×430 | Overlay-Sidebar öffnet automatisch: `.sidebar-overlay-backdrop.is-open` + `.sidebar-container.sidebar-open`; HitTest auf Backdrop → `hitInsideToday=false`; Wafer-Delta bleibt 0/0 | `lib/sidebar-open.ts` (Default open ≥641 px, mobil kein localStorage), `hooks/useSidebarMode.ts`, `AppShell.tsx` Backdrop |
| **Niedrig** | Settings-Rail | 360–430 | Labels „Quick phrases“ (61/65 px) und „Scheduled tasks“ (61/75 px) ellipsiert, 8 px Schrift | `components/SettingsConfig.module.css` `.navButton span` @≤760 px (82 px Rail) |
| **Niedrig** | Projekte / Pfade | 360–768 | Projektpfad `.omp-project-card` überBy 26–56 px (Ellipsis, z. B. `/tmp/…/starsearch`) | `components/ProjectsDashboard.tsx`, `.omp-project-card` |

## Calendar-Wafer-Baseline (Δ = Wafer-Center − `[data-cal-today="true"]`-Center, px)

Wafer-Rect immer **438,6×242,81 px** (420×200, rotate −6deg), `pointer-events:none`, `aria-hidden="true"` (Wrapper+Inner), `z-index:0`, HitTest nie auf Wafer. Alle Δ = **0,00 / 0,00** in allen Kontexten/Themes und Zuständen (Monat, Woche, Tag, Scroll H/V, Drawer auf/zu, Rotation, zurück, Heute weg/zurück).

| Viewport/Theme | Monat Δx/Δy | Woche Δx/Δy | Tag Δx/Δy | Scroll/Drawer/Rotation Δ | Sichtbarer Wafer-Anteil M/W/T | Clip-Ancestors / Root-Scroll |
|---|---|---|---|---|---|---|
| 360×800 dark+light | 0/0 | 0/0 | 0/0 | 0/0 | 79,3 % / 77,0 % / 82,1 % | 8 / 454–518 vs 360 (overflow hidden) |
| 390×844 dark+light | 0/0 | 0/0 | 0/0 | 0/0 | 81,8 % / 79,5 % / 88,9 % | 8 / 474–492 vs 390 (hidden) |
| 430×932 dark+light | 0/0 | 0/0 | 0/0 | 0/0 | 85,0 % / 82,7 % / 95,8 % | 8 / 499–518 vs 430 (hidden) |
| 768×1024 dark+light | 0/0 | 0/0 | 0/0 | 0/0 | 100 % / 72,8 % / 100 % | Monat/Tag 0 (696/696), Woche 8 (821/696, H-Scroll max 200) |
| 390×844 `prefers-reduced-motion` | 0/0 | 0/0 | 0/0 | — | — | `animation:none`, `duration:0s`, `transition:0s` |

- **Away:** `data-cal-wafer="hidden"`, opacity 0, `todayCount=0`, Δ n/a; **Heute zurück:** sichtbar, Δ 0/0.
- **Drawer offen:** Δ 0/0; Backdrop verdeckt Treffer (erwartet), nach Schließen HitTest wieder in Heute-Zelle.
- **Rotation 390→844×390:** Δ 0/0; an 360/390/430 öffnet Overlay-Sidebar (Backdrop `is-open`, HitTest Backdrop); 768→1024×768 (Fixmodus, vorher Persistenz false) Backdrop aus, HitTest in Heute, Δ 0/0. Zurück-Resize: Δ 0/0.
- **Scroll:** Monat hat keinen Scroller (`scrollInfo=null`); Woche/Dag vertikal max 590/546/458/336 px, 140 px gescrollt, Δ 0/0; 768 Woche horizontal 60 px von max 200, Δ 0/0.

## Screenshots, Fehler, Lücken

- **Screenshots:** `docs/evidence/2026-12-mobile-polish/before/before-<WxH>-<theme>-<state>.png` (60 PNGs; 360-dark+light, 390-dark+light, 430-dark, 768-dark; Key-Views; 390-light voll; u. a. `before-390x844-dark-calendar-month.png`, `-calendar-week.png`, `-calendar-rotated.png`, `before-360x800-dark-calendar-month.png`, `before-768x1024-dark-calendar-month.png`). 430-light/768-light ohne PNG, aber vollständig in JSON gemessen.
- **Console/Page-Errors:** 0/0 in allen 8 Kontexten und 94 Zuständen; 0 FATAL; keine unbehandelten Promise-Rejections.
- **Lücken:** (1) Produktionsbuild statt Dev-Server (Dev-Compile unter 2-Kern-Limit zu langsam); isolierter Worktree, Port 30141. (2) 768×1024: Explorer nicht als separater Tab (`.c-tabs` display:none), Explorer-Pane liegt inline unten in der Sidebar; der „explorer“-State entspricht dort Sidebar. (3) Touch-Zählungen in Overlay-States enthalten sichtbare Elemente der darunterliegenden View; Beispiele wurden gegen DOM/Screenshots geprüft, 1×1 `input[type=file]` ist kein echtes Ziel. (4) Kontrast-Heuristik nur gegen opake, kompositierte Hintergründe; Gradient-Flächen Näherung. (5) Rotation per `setViewportSize`, nicht per realem Orientation-Event; kein WebKit/Firefox/Realgerät. (6) Der – dokumentierte – Topbar-H-Scroll ist im AppShell-Kommentar als bewusst beschrieben; als UX-Risiko gewertet.
