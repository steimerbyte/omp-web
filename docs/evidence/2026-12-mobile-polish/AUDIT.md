# Final After-Audit Mobile-Polish – 2026-12-18

**Worktree:** `/home/steimerbyte/workspace/omp-web-steimerbyte`, HEAD `8b0880c`, 51 Dateien geändert + `?? docs/evidence/2026-12-mobile-polish/`, kein Commit, keine Code-Änderung durch das Audit. Produktions-`.next`: 13:02:06, BUILD_ID `0raJ9do2BBLdd6BvPVpxS` → **kein Rebuild**. Chromium 159.0.8154.6 headless; Demo `omp`, Session `01a287ea…52`.
**Umfang/Ergebnis:** 94 States in 8 Kontexten (12/12/12/12/12/12/11/11) + 4 Rotationen, Reduced Motion (4), Desktop 1440×1440 dark (3), Archiv-Toggle; 98 PNG + 2 JSON in `after/`; **0 Console-/Page-Errors**, **0 Dokument-/Viewport-Overflow**, **0 Dialoge außerhalb Viewport** (Overflow 0), **0 von 4006 Kontrastchecks geflaggt**.
## Kernfixes

- **Kalender-Header:** root=viewport 360/390/430 (rootSW/CW 360/360, 390/390, 430/430; 390 rect x0 y44 390×800; 768 696×976); Toolbar h271; **alle 9 Buttons 44 hoch** (Zurück 44, Heute 58.5, MONAT/WOCHE/TAG 121.66, ICS 150, ERINNERUNGEN 208, Neuer Termin 366), buttonsOutside/clipped 0; H1 Monat 144.81 / Woche 280.09 / Tag 165.38 in 336/366/406/522, overBy 0. Desktop 1440 nur Woche weiter Ellipsis 224/280.09 (overBy 56.09), Toolbar 28.
- **Monats-Chips:** 360/390 42 Zellen/7 Chips, Titel 40.7–40.72 (vs. H1 144.81), overByMax 60 mit Ellipsis, Tooltips 7/7 (missing 0), collisionCount 0, chipPairOverlaps 0, hiddenCount 1; 430: 8 Chips/46.42–46.44, 8 Tooltips; 768: 10 Chips, 10 Tooltips, hidden 0.
- **Wochenraster:** 360/390/430 Tagesspalten 96 px, Scroller 700/360–430 (overflowX/Y auto, maxScrollLeft 340/310/270), 390 scrollHeight/client 1197/529, timedBlocks 1 Titel 78; 768 120 px, 896/696 maxScroll 200, All-Day 2 Titel 52.45–95 (Ellipsis), H1 überall overBy 0.
- **Sidebar-Kopf:** Header 83 px @y44 (768: 72), Name 127/127, Pfad 229/229 (768: 241), Chip 110×26 @12/94 (Text 81/102 mit title), overlapPairs [], actionsDisplay contents; Workspace-Menü gap 0/kein Header-Overlap; Palette x6 y232 327×606, gap 105 (768: 51), kein Overlap.
- **Settings:** Dialog 370.5×801.8 im Viewport; Close 71×44; Nav 83×45 (Scheduled 45.69); Rail-Labels Quick phrases 73/73, Scheduled 73/73 (768: 94/94, 108/108), overByY 1–2 (Line-Height-Rundung), **clipped:false**; Footer ABBRECHEN 88.5×44, Speichern 106.77×44.
- **CalendarEventDialog:** 390 rect x16 y62.93 358×718.14 im Viewport/Overflow 0 (360: 328×768, 430: 398×718); Inputs 328×44, Checkbox 20×20 in 328×44-Label „Ganztägig“, 5 Swatches 44×44, Benutzerdefiniert 136.5×44, Abbrechen 163×44, Speichern 157×44.
- **Rotation/Drawer:** 360/390/430 rotiert (800×360/844×390/932×430) root 728/772/860, Δ0/0, Portion .9133/.9853/1, Today-Hit; Backdrop zu (opacity 0, pointer-events none), Sidebar hidden, Toggle öffnet/schließt (768 fixed Toggle ok), 0 Fehler. Drawer `month-drawer-open`: rootScroll 360/390/430/768 = 360/390/430/696 = Viewport, Backdrop offen, Δ0/0.
- **Messwerte Controls (390):** CPU 129.81×44, Textarea 210.42×44, Ausgabe 348×44, Sidebar-Tabs 169.5×46, „Mehr anzeigen“ 100.45×44, „Bot anlegen“ 26×26 mit `::before` 46×46 (Hit), Palette-Esc 44×44.
## Touch 390×844 dark (sichtbar interaktiv / unter 44; Vorher → After1 → Final)
| State | Vorher → After1 → Final | State | Vorher → After1 → Final |
|---|---|---|---|
| chat | 17/13 → 17/3 → **17/0** | sidebar-drawer | 55/19 → 53/7 → **53/0** (raw 4, Pseudo) |
| projects | 23/21 → 20/15 → **20/0** | explorer | 39/32 → 39/10 → **39/2** (top 2, raw 7) |
| stats | 10/8 → 10/1 → **10/0** | palette | 41/33 → 41/11 → **41/2** (top 0, raw 7) |
| calendar-month | 57/13 → 57/1 → **57/0** | nav-grid | 26/13 → 26/3 → **26/0** |
| calendar-week | 22/20 → 19/5 → **19/0** | settings | 31/13 → 29/3 → **29/0** |
| calendar-day | 16/14 → 16/2 → **16/0** | calendar-event-dialog | 16/11 → 16/11 → **16/1** (top 1, raw 1) |

Zählung: sichtbare interaktive inkl. deaktivierter, effektive Pseudo-Flächen (`::before`/`::after`); `under44` effektiv <43.95; Vorher-Scanner ohne Pseudo → Sidebar/Explorer/Palette vorher nicht 1:1. Final topmost = 2 Explorer-Reste, 1 Checkbox; Palette 0 (Overlay okkludiert 2), raw 4/7/7/1.
**Weitere Breiten (Final):** 360: chat/projects/stats/month/week/day/nav/settings 0, event 1, sidebar 0 (raw 4), explorer 2 (top 2/raw 7), palette 2 (top 0/raw 7). 430: chat 1 (FIX 36.91×44), event 1, sidebar 1 (top 0/raw 5), explorer 3 (top 2/raw 8), palette 3 (top 0/raw 8), nav 1 (FIX), Rest 0. 768 Pointer-Dichte: chat 14, projects 3, stats 3, Monat/Woche/Tag 12, event 11, sidebar/explorer 66 (top 53), palette 68 (top 8), settings 22 (mobile Regeln inaktiv, kein Mobile-Regress).

## Kontrast & Kalender-Wafer

**Kontrast:** 4006 Checks in 8 Kontexten/94 States, **0 geflaggt** (After1: 4024 – 18 weniger Textkandidaten durch finale UI/DOM, beide 0); gewählt 10.55 dark / 13.78 light (Stats/Monat/Woche/Tag), Sidebar „CHATS“ 14.11/19.77, „Update-Streifen“ 10.55/13.78, Zeit auf Auswahl 5.95/5.38; Min. kuratiert 5.38 (Sidebar-Zeit light auf Auswahl; leere Swatch-Icon-Einträge 1.86/2.82 ausgenommen); Dark/Light alle 0.
**Wafer:** 8 Kontexte / 104 sichtbare States **Δ0/0**, 0 rootScroll-Mismatches (rootScroll=Viewport); 8× `month-away`: attr hidden, opacity 0, todayCount 0, Δ null; `month-back-today` Δ0/0; `pointer-events:none` + `aria-hidden:true` in allen 104. Sichtbare Anteile 390: Monat .8176 / Woche .3404 (Heute x460 außerhalb) → scroll-h .614 / Tag .8892; 360 .7932/.272→.5456/.8208; 430 .8502/.4316→.7052/.9583; 768 1/.728→1/1. Hit-Test 104: 90× `hitInsideToday:true`, 14× erwartet false (6× Woche initial Heute x460 offscreen + 8× Drawer offen), `hitIsWafer` 0.
**Rotation/Reduced:** Rotation 360/390/430/768 Δ0/0, Portion .9133/.9853/1/.6876, todayCount 1, hitInsideToday true, 0 Fehler; Reduced Motion (4 States): reducedMotion true, animationName none, animationDuration/transition 0s, Δ0/0, pointer-events none.

## Restbefunde (Final)

- **Niedrig – Rest 390:** Explorer-Kopf `DATEI-EXPLORER 5` 329×42 (Höhe <44) und Breadcrumb `tmp` 29.81×44 (schmal, `/tmp`-Segment); dieselben 2 im Palette-State okkludiert (top 0); Event-Dialog Checkbox 20×20 als einziges under44-DOM-Control, Klickziel Label „Ganztägig“ 328×44. **430:** Quick-Phrase „FIX“ 36.91×44 (Breite <44, Höhe 44; im Sidebar/Palette okkludiert). Keine Mittel/Hoch-Reste.
- **Niedrig – 768 Desktop-Dichte:** Pointer-Layout unverändert (Topbar 36×36, Kalender-Toolbar 28/32/34, Settings-Rail 34, Composer 26–40, Dialog-Inputs 31.14/Swatches 22/Checkbox 13); Desktop 1440 Woche H1 Ellipsis 224/280.09 overBy 56.09, Toolbar 28.
- **Niedrig/Info – Layout:** Archiv-Toggle `ARCHIVIERT (1)` 321×30 (<44, 32-px-Streifen minus 2×1-px-Border); Topbar-Chat scrollWidth 764 vs 360/390/430 (5 Kinder außerhalb, beabsichtigter Streifen; 768: 986/696, 2 außerhalb), `Dateibereich einblenden` fixed 44×44 z300; Branch-Chip Ellipsis 81/102 mit title; Settings-Label overByY 1–2 unclipped.

## Artefakte & Lücken

- Belege: `docs/evidence/2026-12-mobile-polish/after/` (100 Dateien: 98 PNG inkl. `390x844-dark-calendar-rotated.png` + 3× 1440, `audit-after.json` 2.70 MB, `wafer-after.json` 1.25 MB; generatedAt 2026-12-18T12:09:45Z, gitHead `8b0880c`, dirty true, 13:09:45+0100); `before/` unverändert (62 Dateien, 11:53:53).
- Logs: `/tmp/mobile-final-run.log` (DONE states=94 shots=98 consoleErrors=0 contexts=8), `/tmp/mobile-final-server.log`; Report: `/tmp/mobile-polish-audit-final.md`.
- Aufräumen: Server `mobile-final-server` + Chromium beendet, Port `:30141` frei, Probe-/Test-Temps gelöscht; `git status --short` = 52 Zeilen (51 ` M` + Evidence-Ordner), kein Commit, keine Repo-Temp-Dateien.
- Lücken: Rotations-Screenshot nur 390; Desktop nur 1440 dark; Reduced Motion nur 390 dark; 768 = Pointer-Dichte; Touch-Vorher ohne Pseudo-Flächen; Kontrast 4006 vs. After1 4024 (0 geflaggt).
