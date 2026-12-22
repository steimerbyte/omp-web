# After-Audit Mobile-Layout (Item #125) — 2026-12-22

**Basis:** `/home/steimerbyte/workspace/omp-web-steimerbyte`, `main` @ HEAD
`d79825439ccddcb6c8cca60447b44d201f5df6f8`; Arbeitsbaum mit 36 geänderten
Dateien (Mobile-Topbar/Sidebar, Dialog-Layer, Settings/Projekte-Überläufe,
Tests, `AGENTS.md`, `scripts/ui-audit.mjs`) und diesem Evidenzpack.
**Vorher-Referenz:** `before/` (erste Runde des Arbeitsbaums: Sidebar-Toggle
vorhanden, übrige Mobil-Fixes noch offen), `after/` (finaler Build 4).
**Build/QA:** isolierter Produktionsbuild `.next-mobile-layout`, Next.js
16.2.12 (webpack), `BUILD_ID VJJQEN-uEbpxH1kwsxeRW`, 71,35 s; Server
`bun run start -- -p 30145 -H 127.0.0.1` mit Wegwerf-Home
`/tmp/omp-web-mobile-layout/qa-home`; Chromium 1255 headless
(`/home/steimerbyte/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`),
Playwright aus `node_modules/playwright-core`.
**Artefakte:** `before/` 39 Dateien (35 PNG, 1 JSON, 3 Textlogs), `after/`
82 Dateien (80 PNG, 1 JSON, 1 Textlog), `gates/` 5 Logs; Pack gesamt 130
Dateien (inkl. `README.md`, `AUDIT.md`, `DEPLOY.md`, `REPORT.md`).

## Gates

| Gate | Exit | Dauer | Ergebnis |
|---|---:|---:|---|
| `bun run typecheck` | 0 | 23 s | keine Fehler |
| `bun run lint` | 0 | 50 s | `246 problems (0 errors, 246 warnings)` |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME OMP_TEST_PARALLEL=2 bun scripts/test-gate.mjs` | 1 | 186 s | 3718 pass / 3 skip / 0 fail; 3721 Tests in 435 Dateien; Coverage 388 Quellen / 368 erreichbar / 20 Debt, 4961/5519 Funktionen (89,9 %); einziger Gate-Verstoß: `lib/system-resources.ts` 1 Funktion ohne Test (1 → 2), fremde Datei |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun scripts/test-gate.mjs` (8 Worker) | 1 | 191 s | gleiche Suite 3718 pass / 3 skip / 0 fail; 4966/5528 (89,8 %); zusätzlich `bin/runtime.js` 8 Funktionen ohne Test (0 → 8) durch Bun-Parallel-Coverage über zwei Testdateien; `lib/system-resources.ts` wie oben |
| `OMP_WEB_DIST_DIR=.next-mobile-layout bun run build` | 0 | 71,35 s | Next.js 16.2.12 webpack, `BUILD_ID VJJQEN-uEbpxH1kwsxeRW`; `tsconfig.json`-Includes zurückgenommen (`git diff -- tsconfig.json` leer) |

Alle Gates unter `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`, max.
2 Jobs, `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME`, `UV_THREADPOOL_SIZE=2`,
`CARGO_BUILD_JOBS=2`, `RAYON_NUM_THREADS=2`.

**Einordnung der Coverage-Verstöße:** Die Tests sind vollständig grün
(0 fail). Beide Meldungen stammen aus Dateien, die dieser Auftrag nicht
berührt:

- `lib/system-resources.ts` (18 Found / 16 Hit): Der Real-Hardware-Test
  `reading the real machine's GPU stays inside the latency budget` läuft auf
  dieser Maschine mit Intel-iGPU (`/sys/class/drm/card1/device/vendor` =
  `0x8086`); `readGpuStats()` nimmt den Intel-Zweig und ruft weder
  `realGpuProbeDeps.readFile` noch `run` auf. Die Baseline erwartet 17/18 aus
  einer Umgebung mit AMD/NVIDIA-Pfad. Unabhängig vom Diff reproduzierbar
  (`bun test --coverage lib/system-resources.test.mjs app/api/system-stats/route.test.mjs`
  → 18/16).
- `bin/runtime.js`: `lib/runtime.test.mjs` (9/9) und
  `lib/tenant-worker.test.mjs` (Import von `resolveBunPath`, 1/9) laden die
  Datei in getrennten Workern; Bun 1.4.5 summiert die lcov-Zähler unter
  `--parallel=8` zu 18 Found / 10 Hit. Mit `OMP_TEST_PARALLEL=2` (2 Kerne, wie
  der Vorpack-Lauf) 9/9 und kein Verstoß. Keine Änderung an `bin/runtime.js`
  oder am Baseline-Eintrag.

## Vorher → Nachher

| Bereich | Vorher (`before/`) | Nachher (`after/`) |
|---|---|---|
| **Sidebar-Trigger Topbar** | In der ersten Arbeitsbaum-Runde bereits als erstes Control, 44×44; Audit 32 Topbar-Zeilen, 28× `hitSelf` (4 Settings-Modal-Kontexte), 32× `expanded`/Label passend | 52 Topbar-Zeilen: alle 44×44, `first: true`, `controls: "session-sidebar"`, `overlaps: []`, `cornerDelta 0`, Label/`aria-expanded` 52/52 passend; 32/32 `hitSelf` in nicht-modalen Kontexten; 24 Modal-Kontexte absichtlich überdeckt |
| **Sidebar öffnen/schließen** | `sidebarToggle` 12 Zeilen (Projects, Calendar-Month, Scheduled), `opened/closed` 12/12 | 16 Zeilen (+ Newsletters), `opened: true` 16/16, `closed: true` 16/16; `expandedOpen: "true"`/`expandedClosed` in Projects 4/4; Chat 4× `toggleClosesFromTopbar: true`, `expandedAfterClose: "false"` |
| **Projekte-Überlauf** | Dashboard-Scroller `426/360` (360×800) bzw. `456/390` (390×844), Prioritäts-Strip `398/320` bzw. `398/350`; `.os-wafer` 567,3 px breit; Name-Button `justify-content: center` | Dashboard-Root `docScrollWidth == innerWidth` (360/390); nur der Prioritäts-Strip scrollt horizontal (`398/320` bzw. `398/350`) und zeigt Fades via `data-priority-fade`; Name-Button `flex-start` |
| **Settings-Sektionen** | `content.scrollWidth` Skills 336/244, Plugins 337/244, MCP 339/244, Model 340/244 (360×800); `.scrollContent` Model 272/244; Scope-Tabs rechts 366,5 > Parent 336; Choice-Toggles Imgur 35,4×44 / Flickr 33,9×44 | 21 Labels in 4 Kontexten: `overflowing: []`, `scrollers: []`, `small: []`; `.scrollContent` 244/244 (360) und 273/273 (390); Scope-Tabs umbrechen, Choices min-width 0, 44-px-Ziele |
| **Dialoge (360×800)** | `project-new` z=200; `scheduled-new`, `newsletter-new`, `calendar-event` z=50, Topbar 210 → `overlapsTopbar: true` mit falscher Stapelung | `project-new` z=260 (top 121,7, `overlapsTopbar: false`); `scheduled-new`/`newsletter-new`/`calendar-event` z=260 (top 16, `overlapsTopbar: true` = über Topbar 210); `calendar-sheet` z=260 (top 412,72, kein Overlap); `settings` z=1000; Picker 270 über Termindialog 260 (Unit-Test) |
| **Touch-Ziele** | Login-Inputs 42 px im 44-px-Wrapper; Settings-Toggle/Plugin-Link unter 44 px (in `inspect-before` bzw. CSS gemessen) | Audit `small`: nur Login-Inputs (2, 42 px) im 44-px-Wrapper (`height: 44px`, `border: 1px`, Input `height: 100%`) – gewertet als 44-px-Ziel; alle übrigen Views `small: []`; `.os-toggle::before` Hit-Area 52×50 |
| **Dokument-Überlauf** | `docScrollWidth == innerWidth` bereits 40/40, aber innere Scroller wie oben | 60/60 `docScrollWidth == innerWidth` (360/390); `offRight: []` überall |

## QA-Ergebnis (final)

| Prüfung | Ergebnis | Artefakt |
|---|---|---|
| Mobil-Audit | **60 Ergebnisse** (15 Views × 2 Viewports × 2 Themes), **0 Fehler**, `errors: []`; Views: `login`, `chat-closed`, `sidebar`, `chat`, `projects`, `calendar-agenda`, `calendar-month`, `calendar-sheet`, `calendar-dialog`, `settings`, `settings-sections`, `scheduled`, `scheduled-dialog`, `newsletters`, `newsletters-dialog` | `after/audit.json` + 76 Screenshots |
| Topbar-Trigger | 52/52: 44×44, `first`, `controls`, `cornerDelta 0`, `overlaps []`, Label/Expanded passend; `hitSelf` 32/32 in nicht-modalen Kontexten | `after/audit.json` |
| Sidebar-Toggle | 16/16 öffnen+schließen (Projects, Calendar-Month, Scheduled, Newsletters); `aria-expanded`-Wechsel in Projects 4/4 explizit, Chat 4/4 `expandedAfterClose: "false"`; Topbar-Trigger 52/52 passend | `after/audit.json` |
| Dialog-Stack | `probe-dialogs`: 6 Dialoge + Overlays gemessen; `z` 260/270/1000, Topbar 210, Menüs 300; `project-new` top 121,7; Vollflächen-Dialoge top 16; Sheet top 412,72 | `after/probe-dialogs.txt`, `after/360-dialog-*.png`, `before/probe-dialogs-before.txt` |
| Settings | 21 Labels × 4 Kontexte: 0 Überläufe, 0 Scroller, 0 unter 44 px; Header-Pfadcode ellipsiert (`overflowRight: false`) | `after/audit.json`, `after/360-dark-settings-*.png` |
| Login | 2 Inputs 42 px im 44-px-Wrapper (`.login_control`/`.login_fieldGroup` 44 px, Border 1 px); keine Ausnahme | `after/audit.json` |
| Unit-Tests | 3718 pass / 3 skip / 0 fail (435 Dateien), inkl. neuer Fade-, Dialog- und Picker-Tests | `gates/test-gate.log` |

## Bewusste Eigenheiten (keine Fehler)

- **Horizontale Scroller nur innerhalb von Inhaltsflächen:** Chat-Codeblöcke
  (`pre`, z. B. 564/326 bei 360×800) und Prioritäts-Strip (`398/320` bzw.
  `398/350`); die Dokumentbreite bleibt überall gleich der Viewportbreite.
- **`hitSelf: false` in Modal-Kontexten:** Settings (z=1000), Kalender-Sheet
  und -Dialog, Scheduled-/Newsletter-Dialog (z=260) liegen absichtlich über
  der Topbar (z=210); die Trigger-Messung ist in diesen 24 Kontexten
  erwartungsgemäß verdeckt.
- **Vollflächen-Dialoge `overlapsTopbar: true`:** `scheduled-new`,
  `newsletter-new`, `calendar-event` starten bei top 16 und liegen mit
  z=260 über der Topbar; `project-new` (top 121,7) und `calendar-sheet`
  (top 412,72) überdecken sie nicht.
- **Settings-Header-Pfad:** In Skills/Plugins wird der Pfad-`code` mit
  Ellipsis gekürzt (`textOverflow: ellipsis`, `whiteSpace: nowrap`); sichtbar
  rechts 292 bei mainRect.right 350 (360) und 321,3 bei 379,3 (390), kein
  Überlauf (`overflowRight: false`).
- **Login-Inputs:** 42 px hohe Input-Fläche in 44-px-Wrapper; Audit-Small-Liste
  enthält nur diese zwei Inputs (Login), keine anderen Views.
- **Test-Gate:** Suite 0 Fail; Ratchet-Meldungen ausschließlich in
  `lib/system-resources.ts` (Intel-iGPU/Realprobe, unabhängig vom Diff) und
  unter 8-Worker-Parallelität zusätzlich `bin/runtime.js` (Bun-Coverage-Summe
  über zwei Testdateien). Mit `OMP_TEST_PARALLEL=2` bleibt nur
  `lib/system-resources.ts`.
- **Lint:** 246 Warnungen, 0 Errors (unverändert zum Vorpack).

## Abgrenzung & offene Punkte

- **Umfang:** keine Backend-, API-, Auth- oder `package`-Änderungen; keine
  Änderung an `bin/runtime.js`, `lib/system-resources.ts` oder
  `.test-baseline.json`. Noctalia-Tokens/Buttons (#124) und
  Kalender-/Projekt-Farbpunkte (#122/#123) unverändert.
- **Vorher-Basis:** `before/` ist die erste Runde des Arbeitsbaums, nicht
  `main` @ `d798254`; der Sidebar-Toggle war dort bereits als erstes Control
  vorhanden. Die übrigen Mobil-Fixes sind gegen diesen Stand gemessen.
- **Live-Deploy:** LXC 101 Deploy und Verifikation von
  `https://omp.steimercloud.xyz` sind in `DEPLOY.md` belegt (PR #7, Merge-SHA
  `1e0dab53`, Prod-`BUILD_ID N9hQE_fzllOWaNSOL3XFk`, Healthcheck
  `status=0/SUCCESS`, TLS/Redirect, Asset-Hash-Gleichheit mit Container).
- **Keine Zugangsdaten** in diesem Pack; QA-Zugangsdaten lagen nur in einer
  temporären 0600-Datei unter `/tmp` und wurden nicht kopiert (die Datei wird
  mit dem temporären QA-Ordner gelöscht).
