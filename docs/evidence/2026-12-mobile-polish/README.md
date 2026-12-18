# Mobile-Layout-Polish & Kalender-Wafer – Evidenz (2026-12-18)

## Ziel & Stand

- **Ziel:** Mobile-Layout-Polish (360–430 px Touch, 768×1024, Rotation) und Kalender-Wafer auf dem Produktionsstand.
- **Basis:** HEAD `8b0880c` (`feat(calendar): center the wafer glow on today`). Die Code-Änderungen (51 Dateien) bauen auf dieser Basis auf; kein Push, kein Deploy. Keine Backend-/API-/Auth-Änderungen; Designrichtung C/OpenScale bleibt erhalten.
- **Finale Evidenz:** Production-Build `.next`, BUILD_ID `0raJ9do2BBLdd6BvPVpxS` (13:02:06, 2026-12-18), kein Rebuild während des Audits. Haupt-Repo `/home/steimerbyte/workspace/omp-web-steimerbyte`.
- **Baseline:** isolierter Worktree `/tmp/omp-audit-wt` auf `8b0880c` mit eigenem Produktionsbuild.
- **Ergebnis:** 0 Console-/Page-Errors, 0 Dokument-/Viewport-Overflow, 0 Dialoge außerhalb des Viewports, 0 von 4006 Kontrastchecks geflaggt.

## Methodik & Messumfang

- **Laufzeit:** Wegwerf-`HOME=/tmp/omp-evidence-home` (keine echten Nutzerdaten), eigenes `PI_CODING_AGENT_DIR`, `OMP_WEB_SECRETS_FILE=.../empty.env`, `OMP_WEB_ADMINS=omp`; Demo-Konto `omp` mit Demo-Passwort (kein Klartext in dieser Doku), 11 Demo-Termine vorab geseedet.
- **Browser/Server:** Chromium 159.0.8154.6 headless; `next start -H 127.0.0.1 -p 30141` gegen den Production-Build.
- **Umfang Final:** 8 Kontexte (360×800, 390×844, 430×932, 768×1024; jeweils Dark+Light), 94 States (12/12/12/12/12/12/11/11) + 4 Rotationen + Reduced Motion (4 States) + Desktop 1440×1440 dark (3 States) + Archiv-Toggle. Views: Chat, Projekte, Stats, Kalender (Monat/Woche/Tag/Event-Dialog), Settings, Sidebar-Drawer, Explorer, Palette, Nav-Grid.
- **Artefakte Final:** 98 PNG + 2 JSON (`audit-after.json`, `wafer-after.json`) in `after/`.
- **Umfang Baseline:** dieselben 8 Kontexte + Reduced Motion, 94 Zustände, 60 PNG + 2 JSON (`audit-baseline.json`, `wafer-baseline.json`) in `before/`; 430-light/768-light ohne PNG, aber vollständig in JSON gemessen.
- **Hinweis:** `after/`-JSON trägt `generatedAt` 2026-12-18T12:09:45Z, `gitHead` `8b0880c`, `dirty:true` (Arbeitsbaum-Änderungen).
- **Kontrast-Methodik:** 4006 Checks in 8 Kontexten/94 States (After1: 4024 – 18 Textkandidaten weniger durch finale UI/DOM; beide 0 geflaggt). Heuristik prüft gegen opake, kompositierte Hintergründe; Gradient-Flächen sind Näherung; leere Swatch-Icon-Einträge (1,86/2,82) sind ausgenommen.
- **Messgrenzen:** Rotation per `setViewportSize`, nicht per realem Orientation-Event; kein WebKit/Firefox/Realgerät; 768×1024 wird als Pointer-Dichte gemessen (Mobile-Regeln dort nur für Settings/Dialoge/Views); Baseline-Scanner erfasste keine Pseudo-Flächen.

## State-Abdeckung

- **Kontexte:** 360×800, 390×844, 430×932, 768×1024 – jeweils Dark+Light (8); 768 dark/light mit Kalender-Woche inkl. horizontalem Scroll (maxScroll 200).
- **Views/States:** Chat, Projekte, Stats, Kalender Monat/Woche/Tag, Event-Dialog, Settings, Sidebar-Drawer, Explorer, Palette, Nav-Grid; zusätzlich `month-away`, `month-back-today`, `month-drawer-open`, reduzierte Bewegung, Rotation.
- **Sondermessungen Final:** Rotation 360/390/430/768 (4), Reduced Motion (4 States, 390 dark), Desktop 1440×1440 dark (Monat/Woche/Tag), Archiv-Toggle.
- **Sondermessungen Baseline:** dieselben 8 Kontexte + Reduced Motion; 60 PNG (430-light/768-light nur JSON).

## Kalender-Wafer (Kern)

- **Elemente:** `.cal-wafer`/`.os-wafer`; Clip-Ebene `[data-cal-wafer-layer]` mit `inset: 0`, `overflow: hidden`, `pointer-events: none`, `aria-hidden="true"`. Wafer-Rect konstant 438,6×242,81 px (420×200, rotate −6deg).
- **Delta:** Wafer-Mitte − `[data-cal-today="true"]`-Mitte = **0,00 / 0,00 px** in allen **104 sichtbaren States** über 8 Kontexte (Monat/Woche/Tag, Dark+Light, 360/390/430/768) – inkl. horizontalem Scroll der mobilen Woche (`scrollLeft`), vertikalem Scroll, Drawer auf/zu, Rotation 360/390/430/768 und zurück zu Heute.
- **Away/Back:** `month-away` 8×: `data-cal-wafer="hidden"`, `opacity: 0`, `todayCount: 0`, Delta n/a; `month-back-today` Δ0/0.
- **Hit-Test (104):** 90× in Today, 14× erwartet außerhalb (6× Woche initial Heute x460 außerhalb des Sichtbereichs, 8× Drawer offen); `hitIsWafer` nie true. `pointer-events: none` und `aria-hidden: true` in allen 104 States erhalten.
- **Reduced Motion (4 States, 390 dark):** `animationName: none`, `animationDuration: 0s`, `transition: 0s`, Δ0/0, `pointer-events: none`.
- **Sichtbare Anteile (Monat/Woche/Tag):** 390: .8176 / .3404 (Heute x460 außerhalb) → nach H-Scroll .614 / Tag .8892; 360: .7932/.272 → .5456/.8208; 430: .8502/.4316 → .7052/.9583; 768: 1/.728 → 1/1.
- **Mobile Wochen-Scroller:** 700 px Inhalt bei 390 (maxScrollLeft 310; 360: 340, 430: 270), `overflowX/Y: auto`; 768: Spalten 120 px, Scroller 896/696, maxScroll 200.
- **Root-Scroll:** vorher bis 518 px bei 360–430 px Viewport (Woche 768: 821/696); nachher `rootScroll = Viewport` (360/390/430/696), auch bei offenem Drawer (`month-drawer-open`).
- **Rotation & Drawer:** Rotation 360/390/430/768 Δ0/0, sichtbare Portion .9133/.9853/1/.6876, `todayCount: 1`, `hitInsideToday: true`, 0 Fehler; Drawer offen: Backdrop verdeckt Treffer (erwartet), nach Schließen wieder Today-Hit, Δ0/0; `month-away` zeigt `hidden`, `opacity: 0`, `todayCount: 0`; `month-back-today` Δ0/0.
- **Scroll-Details:** Monat ohne eigenen Scroller; Woche/Tag vertikal max 590/546/458/336 px, 140 px gescrollt, Δ0/0; 768 Woche horizontal 60 von max 200 px, Δ0/0; Clip-Ancestors 8 (360–430), 768 Monat/Tag 0 (696/696), Woche 8 (821/696).

## Befunde & Fixes (gefunden → behoben/verworfen)

| Bereich | Gefunden (Baseline) | Behoben/Ergebnis (Final) |
|---|---|---|
| Kalender-Header | Überlauf 478 vs 390; feste 28/32/34-px-Controls, H-Scroll | `root=viewport` (360/360, 390/390, 430/430; 768 696×976), 390 rect x0 y44 390×800; Toolbar h271; alle 9 Buttons 44 hoch (Zurück 44, Heute 58,5, MONAT/WOCHE/TAG 121,66, ICS 150, ERINNERUNGEN 208, Neuer Termin 366); buttonsOutside/clipped 0 |
| Monats-Chips | Titel 2,42–12,42 px, 10–12 geclippt, „2 weitere“ 44,4/53 px | Titel 40,7–40,72 px (H1 144,81), Ellipsis + Tooltip 7/7, `collisionCount` 0, `chipPairOverlaps` 0, hiddenCount 1; 430: 8 Chips/46,42–46,44, 8 Tooltips; 768: 10 Chips/10 Tooltips, hidden 0 |
| Wochenraster | Titel 29,4–39,4 px, Ganztags 30,4–40,4 px, H1 185,5–255,5 von 279 px (überBy 23–93) | 96-px-Spalten, 700-px-Scroller, Titel 78 px, H1 280,09 in 522, überall `overBy: 0`; 768: Spalten 120 px, All-Day-Titel 52,45–95 (Ellipsis) |
| Kontrast Dark (titanium) | Auswahl `#e5e5e7` auf `#0082b3` 3,45:1; Zeit 1,71:1; Ferien 3,99:1; muted 3,78:1 | Palette-Fixes in `lib/omp-theme.ts`; 4006 Checks, 0 geflaggt; Auswahl 10,55/13,78, Zeit auf Auswahl 5,95/5,38, „CHATS“ 14,11/19,77, Update-Streifen 10,55/13,78 |
| Kontrast Light | Sidebar-Zeit 4,19:1, Kalender-Zeiten 4,15:1 (9 px) | Light-Zeiten 5,68:1; Min. kuratiert 5,38 (Sidebar-Zeit light auf Auswahl; leere Swatch-Icon-Einträge 1,86/2,82 ausgenommen); Dark/Light alle 0 |
| Sidebar-Kopf | Workspace-Name 40,8–64 px (Inhalt 126), Pfad 78–101 von 156, Chip 81 px | Name 127/127, Pfad 229/229 (768: 241), Chip 110×26 @12/94 (Text 81/102 mit title), Kopf 71/83 px (768: 72); Workspace-Menü gap 0, Palette x6 y232 327×606, gap 105 (768: 51) |
| Rotation Phone→Landscape | Overlay-Sidebar öffnete automatisch, Backdrop blockierte Today-Hit | `overlayQuietAfterMobile`: Backdrop zu (opacity 0, pointer-events none), Sidebar hidden, Toggle öffnet/schließt; 360/390/430 rotiert root 728/772/860, Δ0/0, Portion .9133/.9853/1, Today-Hit; 768 fixed Toggle ok, 0 Fehler; Tests ergänzt |
| Drawer/Update-Popover | `translateX(0)` als Containing-Block, `100dvh` unzuverlässig | `transform: none`; `--app-viewport-height` statt `100dvh` |
| Settings-Rail | Labels bei 8 px ellipsiert („Quick phrases“ 61/65, „Scheduled tasks“ 61/75) | 96-px-Rail, zweizeilige 9-px-Labels 73/73, `clipped: false` (768: 94/94, 108/108, overByY 1–2 Line-Height-Rundung); Touch-Media bis 768; Dialog 370,5×801,8 im Viewport, Close 71×44, Nav 83×45, Footer 88,5×44/106,77×44 |
| Pseudo-Kollision | `.sidebar-icon-button::after` kollidierte mit `.os-corner-ticks::after` | `.sidebar-icon-button:not(.os-corner-ticks)` + `::before { inset: -11px }`; „Bot anlegen“ 26×26 mit effektiver 46×46-Hit-Fläche |
| Weitere Views | QuickPhrases h=22/25, Composer-Textarea 25,59, Projects ±/Löschen/Öffnen, Explorer-Icons 22×22, Settings-Scopes/Selects h=26–34, Stats-Segmente h=25, Dialog-Swatches 22×22/Checkbox 13×13, Sidebar-Tabs h=34 | QuickPhrases → 44, Composer-Textarea → 44; Projects/Settings/Explorer/FileBrowser/Models/ModelRoles/BranchNavigator/FileViewer/CalendarEventDialog u. a. auf 44er-Flächen (390: CPU 129,81×44, Textarea 210,42×44, Ausgabe 348×44, Sidebar-Tabs 169,5×46, „Mehr anzeigen“ 100,45×44, 5 Swatches 44×44, Inputs 328×44, Footer-Buttons 163/157×44) |
| Tailwind-rem | `min-h-11` ergab 38,5 px bei Root 14 px | Explizite `[44px]`-Angaben statt rem-Skalen |

### Touch-Ziele 390×844 dark (sichtbar interaktiv / unter 44; Vorher → After1 → Final)

| State | Vorher → After1 → Final | State | Vorher → After1 → Final |
|---|---|---|---|
| chat | 17/13 → 17/3 → **17/0** | sidebar-drawer | 55/19 → 53/7 → **53/0** (raw 4, Pseudo) |
| projects | 23/21 → 20/15 → **20/0** | explorer | 39/32 → 39/10 → **39/2** (top 2, raw 7) |
| stats | 10/8 → 10/1 → **10/0** | palette | 41/33 → 41/11 → **41/2** (top 0, raw 7) |
| calendar-month | 57/13 → 57/1 → **57/0** | nav-grid | 26/13 → 26/3 → **26/0** |
| calendar-week | 22/20 → 19/5 → **19/0** | settings | 31/13 → 29/3 → **29/0** |
| calendar-day | 16/14 → 16/2 → **16/0** | calendar-event-dialog | 16/11 → 16/11 → **16/1** (top 1, raw 1) |

- **Zählung:** sichtbare interaktive Elemente inkl. deaktivierter und effektiver Pseudo-Flächen (`::before`/`::after`); `under44` effektiv < 43,95 px; Hover-only-Aktionen (z. B. Kopieren) zählen nicht als Touch-Ziel. Baseline-Scanner erfasste keine Pseudo-Flächen → Sidebar/Explorer/Palette vorher nicht 1:1; Final topmost = 2 Explorer-Reste, 1 Checkbox; Palette 0 (Overlay okkludiert 2), raw 4/7/7/1.
- **Weitere Breiten (Final):** 360: Rest event 1, explorer 2 (top 2/raw 7), palette 2 (top 0/raw 7), Rest 0; 430: chat 1 (FIX 36,91×44), event 1, sidebar 1 (top 0/raw 5), explorer 3 (top 2/raw 8), palette 3 (top 0/raw 8), nav 1 (FIX), Rest 0; 768 Pointer-Dichte: chat 14, projects 3, stats 3, Monat/Woche/Tag 12, event 11, sidebar/explorer 66 (top 53), palette 68 (top 8), settings 22 (Mobile-Regeln inaktiv, kein Mobile-Regress).

## Weitere Messwerte (Final)

- **Kalender:** H1 Monat 144,81 / Woche 280,09 / Tag 165,38 in 336/366/406/522, überall `overBy: 0`; 390 Woche scrollHeight/client 1197/529, timedBlocks 1 Titel 78; 768 Spalten 120 px, Scroller 896/696 (max 200), All-Day 2 Titel 52,45–95 (Ellipsis).
- **CalendarEventDialog:** 390 rect x16 y62,93 358×718,14 im Viewport, Overflow 0 (360: 328×768; 430: 398×718); Inputs 328×44, Checkbox 20×20 im 328×44-Label „Ganztägig“, 5 Swatches 44×44, Benutzerdefiniert 136,5×44, Abbrechen 163×44, Speichern 157×44.
- **Sidebar/Controls (390):** Workspace-Menü gap 0/kein Header-Overlap; Palette x6 y232 327×606, gap 105 (768: 51), kein Overlap; CPU 129,81×44, Textarea 210,42×44, Ausgabe 348×44, Sidebar-Tabs 169,5×46, „Mehr anzeigen“ 100,45×44, „Bot anlegen“ 26×26 mit `::before` 46×46 (Hit), Palette-Esc 44×44.
- **Desktop 1440×1440 dark:** Monat/Woche/Tag ohne Overflow; Wochen-H1 Ellipsis 224/280,09 (overBy 56,09), Toolbar 28; 3 PNG in `after/`.
- **768×1024:** Header 72 px, Pfad 241 px, Rail-Labels 94/94 und 108/108; Pointer-Dichte (siehe Restbefunde).

## Positiv-Baseline (unverändert gültig)

- Kein Dokument-Horizontaloverflow, keine ungeclippten Elemente außerhalb des Viewports, keine überlappenden Topbars, alle Dialoge im Viewport (360: Termin-Dialog 328×722,7 in 800, Settings 342×760; 390: 358×598,4 / 370,5×801,8), 0 Console-/Page-Errors, 0 Fatals.

## Bewusst verworfen / belassen

- **Topbar-Horizontal-Scroll:** `topbar-scroll` 764 vs 390 (768: 986/696, 2 Kinder außerhalb) – Designentscheidung (feste Controls > 360, alle 44 px), im AppShell-Kommentar dokumentiert. Kein Fix.
- **Hover-only-Kopieren:** nicht als Touch-Ziel gezählt (kein sichtbares Always-on-Control).
- **Archiv-Header-Toggle:** 321×30 px – eine 44er-Fläche würde die Archive-Zeile überlappen; bewusst belassen.
- **768×1024:** Pointer-/Desktop-Dichte bleibt; Touch-Medien greifen dort nur für Settings/Dialoge/Views nach Bedarf. Desktop-Optik bleibt erhalten.
- **Desktop-Wochen-H1:** Ellipsis 224/280,09 (overBy 56,09) bei 1440×1440 – vorbestehend, nicht durch Mobile-Polish verursacht.
- **GoalBar-paused-Opacity:** ~3,12/3,36 – nicht in den Mess-States, als offener Kontrast-Hinweis notiert (kein Bestandteil dieses Polish).

## Restbefunde (niedrig)

- **390:** Explorer-Kopf `DATEI-EXPLORER 5` 329×42 (Höhe < 44); Breadcrumb `tmp` 29,81×44 (schmales `/tmp`-Segment; im Palette-State okkludiert, top 0). Event-Dialog-Checkbox sichtbar 20×20 – einziges under44-DOM-Control, Klickziel Label „Ganztägig“ 328×44.
- **430:** Quick-Phrase „FIX“ 36,91×44 (Breite < 44, Höhe 44; im Sidebar/Palette okkludiert).
- **768:** unveränderte Desktop-Dichte (Topbar 36×36, Kalender-Toolbar 28/32/34, Settings-Rail 34, Composer 26–40, Dialog-Inputs 31,14, Swatches 22, Checkbox 13).
- **Layout/Info:** Archiv-Toggle 321×30; Topbar-Streifen; Desktop-Wochen-H1-Ellipsis 224/280,09; Branch-Chip-Ellipsis 81/102 mit title; Settings-Label-overByY 1–2 (unclipped).
- **Keine Mittel- oder Hoch-Reste.**

## Gates

- **typecheck:** Exit 0 (29,92 s).
- **lint:** Exit 0 – 0 Errors / 64 Warnings (43,67 s).
- **`test:fast`:** Exit 0 – **3636 pass / 3 skip / 0 fail**, 3639 Tests in 429 Dateien (163,33 s).
- **`bun run build`:** Exit 0 (65 s, Next 16.2.12); 1 vorbestehende Warnung `Critical dependency` in `app/api/sessions/[id]/export/route.ts`; 11 Next-Worker intern.
- **Laufzeitbedingungen:** alle Läufe unter `flock /tmp/omp-global-build.lock` mit `UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 CARGO_BUILD_JOBS=2 OMP_TEST_PARALLEL=2`; Host-Node defekt → Bun 1.4.5.
- **Altfails:** bekannte Altfails traten nicht mehr auf; `lib/omp-theme.unit.test.mjs` durch Kommentar-Strip im Test gefixt, `lib/skill-lock.test.mjs` grün.

## Evidenz-Dateien

- `before/`: 60 PNG + `audit-baseline.json` + `wafer-baseline.json` (62 Dateien) + `AUDIT-baseline.md` (63 Dateien im Ordner).
- `after/`: 98 PNG (inkl. `390x844-dark-calendar-rotated.png` und 3× Desktop 1440×1440) + `audit-after.json` (2,70 MB) + `wafer-after.json` (1,25 MB) (100 Dateien).
- `AUDIT.md`: finaler After-Audit (Kopie von `/tmp/mobile-polish-audit-final.md`, 1:1); `README.md`: diese Übersicht.
- Screenshots: Dark/Light für 390×844, 360×800, 430×932, 768×1024 sowie Desktop 1440×1440 dark (Monat/Woche/Tag).
- Lücken der Messung: Rotations-Screenshot nur 390; Desktop nur 1440 dark; Reduced Motion nur 390 dark; 768 = Pointer-Dichte; Touch-Baseline ohne Pseudo-Flächen; Kontrastumfang 4006 vs. After1 4024 (18 Textkandidaten durch finale UI/DOM weniger, beide 0 geflaggt).

## Reproduktion (ohne Secrets)

1. Wegwerf-Umgebung anlegen: `HOME=/tmp/omp-evidence-home`, leeres `PI_CODING_AGENT_DIR`, leere Secrets-Datei (`OMP_WEB_SECRETS_FILE=.../empty.env`).
2. Demo-Termine (11) über die lokale API mit Demo-Konto `omp` anlegen; Zugangsdaten nur lokal/ ephemer, nicht in Doku oder Logs.
3. Build: `flock /tmp/omp-global-build.lock -c 'UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 CARGO_BUILD_JOBS=2 OMP_TEST_PARALLEL=2 bun run build'`.
4. Server: `HOME=... PI_CODING_AGENT_DIR=... OMP_WEB_SECRETS_FILE=... OMP_WEB_ADMINS=omp bunx next start -H 127.0.0.1 -p 30141`.
5. Login: `POST /api/web-access/login` als `omp` (Demo-Passwort, nicht im Klartext).
6. Mess-Harness (Playwright-Core + Chromium 1255 headless): Viewports 360×800, 390×844, 430×932, 768×1024 (Dark+Light), Reduced Motion, Rotationen, Desktop 1440×1440 dark; States über die 10 genannten Views; Wafer-/Kontrast-/Hit-Test-Erhebungen wie in `AUDIT.md` beschrieben.
7. Baseline analog in isoliertem Worktree auf `8b0880c` mit eigenem Build/Port; `docs/evidence/.../after|before` sind die Rohbelege.
