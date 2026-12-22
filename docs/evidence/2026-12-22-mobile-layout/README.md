# Mobile-Layout: Sidebar oben links + Mobil-Audit — Evidenz (2026-12-22)

## Ziel & Stand

- **Ziel:** Item #125 — Mobil-Layouts verbessern; Sidebar-Button wieder oben
  links als erstes Control der mobilen Topbar (≥44×44 px, korrektes
  `aria-label`/`aria-expanded`, öffnet und schließt in allen Ansichten, keine
  Doppel-Icons/Überlagerung), belegte Mobil-Fixes, Tests, Gates, Evidenz,
  Deploy und Live-Verifikation.
- **Basis:** `main` @ `d79825439ccddcb6c8cca60447b44d201f5df6f8`;
  Arbeitsbaum enthält 36 geänderte Dateien (`AGENTS.md`, `app/globals.css`,
  `components/**`, `lib/i18n/messages/**`, `scripts/ui-audit.mjs`) plus diesen
  Evidenz-Ordner. Keine Backend-, API-, Auth- oder `package`-Änderungen.
- **Erhalten:** Noctalia-1:1-Tokens/Buttons (#124), Kalender-Farbpunkte und
  Projekt-Prioritäts-Punkte (#122/#123), Desktop-Layout, Flow und Daten.
- **Fixes:**
  1. **Sidebar-Schalter** (`components/AppShell.tsx`): steht als erstes
     Control oben links (`data-mobile-sidebar-trigger`,
     `data-topbar-control="sidebar"`), 44×44 px, toggelt den Drawer in beiden
     Richtungen, dynamisches `aria-label`/`title` („Seitenleiste einblenden“ /
     „Seitenleiste ausblenden“), `aria-controls="session-sidebar"`,
     `aria-expanded`, Panel-Icon bei offen, Hamburger bei zu; der
     Navigations-Grid-Zugang bleibt direkt rechts daneben. Tests:
     `components/AppShell.mobile-topbar.test.mjs`,
     `components/AppShell.sidebar-mode.test.mjs`,
     `components/AppShell.unit.test.mjs`, `components/MobilePwaLayout.test.mjs`,
     `lib/i18n/locale-parity.test.mjs`, `scripts/ui-audit.mjs`.
  2. **Dialog-Layer** (`components/ui/dialog.tsx` Default `260`,
     `components/projects/{ConfirmDialog,NewProjectDialog}.tsx`,
     `components/SubagentPanel.tsx` 120→260,
     `components/calendar/{CalendarEventDialog,DatePickerDialog,TimePickerDialog}.tsx`):
     Modale liegen über der Topbar (210) und unter Zeilenmenüs (300);
     Datums-/Zeit-Picker liegen auf 270 über dem Termindialog (260). Tests:
     `components/DialogFocus.test.mjs`, `components/SubagentPanel.test.mjs`,
     `components/NewsletterView.unit.test.mjs`,
     `components/ScheduledTasksView.unit.test.mjs`,
     `components/projects/{ConfirmDialog,NewProjectDialog}.unit.test.mjs`,
     `components/calendar/calendar-event-dialog.test.mjs`.
  3. **Projekte** (`ProjectsDashboard.tsx`, `ProjectCard.tsx`,
     `PriorityFilterBar.tsx/.module.css`): Dashboard ohne horizontalen
     Überlauf (`overflowX: hidden`), Name-Button linksbündig, Prioritäts-Strip
     als eigener Scroller mit linkem/rechtem Fade (`data-priority-fade`,
     `syncFade` auf scroll/resize). Tests in
     `components/projects/ProjectCard.path-order.test.mjs`.
  4. **Settings** (`SettingsConfig.module.css/.tsx`, `SkillsConfig.tsx`,
     `ModelRolesPanel.tsx`, `PluginsConfig.tsx`, `CwdPicker.tsx`,
     `app/globals.css`): `min-width: 0`/`max-width: 100%` für Choice-Controls,
     umbrechende Scope-Tabs, mobil 44 px Touch-Ziele (`.os-input`,
     `[data-cwd-picker]`, `.os-toggle::before` Hit-Area, Plugin-Doku-Link),
     `aria-label="Close settings"`; Tests in `ModelRolesPanel.unit.test.mjs`
     und laufendes Audit.

## Quelle & Umgebung

- **Gates:** `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`, max. 2 Jobs,
  `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME`, `UV_THREADPOOL_SIZE=2`,
  `CARGO_BUILD_JOBS=2`, `RAYON_NUM_THREADS=2`.
- **Isolierter Produktionsbuild:** `OMP_WEB_DIST_DIR=.next-mobile-layout`,
  Next.js 16.2.12 (webpack), 71,35 s, `BUILD_ID VJJQEN-uEbpxH1kwsxeRW`;
  `tsconfig.json`-Includes zurückgenommen (`git diff -- tsconfig.json` leer).
- **QA-Server:** `bun run start -- -p 30145 -H 127.0.0.1` mit Wegwerf-Home
  `/tmp/omp-web-mobile-layout/qa-home`, Agent-Dir
  `/tmp/omp-web-mobile-layout/agent`, `OMP_WEB_ADMINS=omp`; QA-Passwort nur in
  einer temporären 0600-Datei unter `/tmp`, nicht in diesem Pack.
- **Browser:** Chromium 1255 headless
  `/home/steimerbyte/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  Playwright aus `node_modules/playwright-core`.
- **Vorher-Referenz:** `before/` (erste Runde des Arbeitsbaums: Sidebar-Toggle
  bereits vorhanden, übrige Mobil-Fixes noch offen): `audit.json` mit 40
  Ergebnissen (10 Views × 2 Viewports × 2 Themes), `inspect-before-log*.txt`
  und `probe-dialogs-before.txt`; Screenshots der Detailansichten.
- **Keine Zugangsdaten oder Tokens** in diesem Pack.

## Gates

| Gate | Exit | Dauer | Ergebnis | Log |
|---|---:|---:|---|---|
| `bun run typecheck` | 0 | 23 s | keine Fehler | `gates/typecheck.log` |
| `bun run lint` | 0 | 50 s | `246 problems (0 errors, 246 warnings)` | `gates/lint.log` |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME OMP_TEST_PARALLEL=2 bun scripts/test-gate.mjs` | 1 | 186 s | **3718 pass / 3 skip / 0 fail**, 3721 Tests in 435 Dateien; Coverage 388 Quellen / 368 erreichbar / 20 Debt, 4961/5519 Funktionen (89,9 %); 1 Gate-Verstoß: `lib/system-resources.ts` 1 Funktion ohne Test (1 → 2), unabhängig von diesem Auftrag | `gates/test-gate.log` |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun scripts/test-gate.mjs` (8 Worker) | 1 | 191 s | gleiche Suite **3718 pass / 3 skip / 0 fail**, 4966/5528 (89,8 %); 2 Gate-Verstöße: zusätzlich `bin/runtime.js` (8 Funktionen ohne Test, 0 → 8) durch Bun-Parallel-Coverage über zwei Testdateien; `lib/system-resources.ts` wie oben | `gates/test-gate-8x-parallel.log` |
| `OMP_WEB_DIST_DIR=.next-mobile-layout bun run build` | 0 | 71 s | Next.js 16.2.12 (webpack), `BUILD_ID VJJQEN-uEbpxH1kwsxeRW`; `tsconfig.json`-Includes zurückgenommen | `gates/build.log` |

**Einordnung Test-Gate:** Die Suite selbst ist vollständig grün (0 fail). Die
beiden Coverage-Ratchet-Meldungen betreffen ausschließlich nicht von diesem
Auftrag geänderte Dateien:

- `lib/system-resources.ts`: Der reale GPU-Probe-Test ruft auf dieser
  Intel-iGPU-Maschine (`/sys/class/drm/card1/device/vendor` = `0x8086`) weder
  `realGpuProbeDeps.readFile` noch `run` auf; die Baseline unterstellt 17/18
  Treffer (AMD/NVIDIA-Host). Deterministisch 16/18, unverändert durch diesen
  Diff. Kein Fix im Auftrag (fremde Datei/Baseline).
- `bin/runtime.js`: Unter `--parallel=8` lädt Bun `bin/runtime.js` in zwei
  Test-Worker-Prozessen (`lib/runtime.test.mjs` 9/9 und
  `lib/tenant-worker.test.mjs` 1/9) und summiert im lcov 18 Found / 10 Hit;
  mit `OMP_TEST_PARALLEL=2` (wie im Vorpack, 2 Kerne) 9/9 und 0 Verstoß.
  Kein Quelltextfehler, keine Änderung an `bin/runtime.js`.

Alle Gates liefen unter `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`
und maximal 2 Jobs.

## QA-Ergebnisse (final)

- **Mobil-Audit `audit.cjs`:** **60 Ergebnisse** (15 Views × 2 Viewports
  360×800/390×844 × 2 Themes Dark/Light), **0 Fehler**, Exit 0.
  Views: `login`, `chat-closed`, `sidebar`, `chat`, `projects`,
  `calendar-agenda`, `calendar-month`, `calendar-sheet`, `calendar-dialog`,
  `settings`, `settings-sections`, `scheduled`, `scheduled-dialog`,
  `newsletters`, `newsletters-dialog`. Dateien: `after/audit.json` plus
  Screenshots `{360,390}-{dark,light}-{view}.png`.
- **Topbar-Trigger:** in allen **52** Topbar-Messungen (60 minus 8 Login)
  44×44 px, `first: true`, `cornerDeltaLeft/Top: 0`, `overlaps: []`,
  `controls: "session-sidebar"`, `aria-expanded` und Label passend zum
  Sidebar-Zustand. `hitSelf: true` in allen **32** nicht-modalen Kontexten;
  in den **24** Modal-Kontexten (Settings, Kalender-Sheet/-Dialog,
  Scheduled-/Newsletter-Dialog) liegt das Modal absichtlich über der Topbar.
- **Sidebar öffnen/schließen:** `sidebarToggle` in 16 Messungen (Projects,
  Calendar-Month, Scheduled, Newsletters × 4): `opened: true` und
  `closed: true` 16/16; `expandedOpen: "true"`/`expandedClosed: "false"`
  explizit 4/4 in Projects. Chat: 4× `toggleClosesFromTopbar: true`,
  `expandedAfterClose: "false"`, `chatToggleOpen/Closed: true`.
  Drawer-Rect bei offen `left: 0`, `top: 89`, `right: 316.8` (360×800) bzw.
  `right: 340` (390×844).
- **Seiten ohne Dokument-Überlauf:** `docScrollWidth == innerWidth` in allen
  60 Ergebnissen (360 bzw. 390). Bewusste horizontale Scroller:
  Chat-Codeblöcke (`pre`, z. B. 564/326) und der Prioritäts-Strip
  (`398/320` bei 360, `398/350` bei 390; Fades über `data-priority-fade`).
- **Dialoge (`probe-dialogs.txt`, 360×800):** `project-new` z=260, top 121,7,
  `overlapsTopbar: false`; `scheduled-new`, `newsletter-new`, `calendar-event`
  z=260, top 16, `overlapsTopbar: true` (volle Höhe, über Topbar 210);
  `calendar-sheet` z=260, top 412,72, `overlapsTopbar: false`; `settings`
  z=1000. Vorher: `scheduled-new`/`newsletter-new`/`calendar-event` z=50,
  `project-new` z=200.
- **Settings-Sektionen:** alle **21** Labels in 4 Kontexten:
  `overflowing: []`, `scrollers: []`, `small: []`;
  `.scrollContent` 244/244 (360) und 273/273 (390). Der Pfad-`code` im
  Skills-/Plugins-Header ist absichtlich ellipsiert (`textOverflow: ellipsis`,
  `whiteSpace: nowrap`, `overflowRight: false`; rechts 292 ≤ 350 bei 360,
  321,3 ≤ 379,3 bei 390).
- **Login:** 2 Inputs mit 42 px Höhe (`.input height: 100%`), aber ihre
  Wrapper `.login_control`/`.login_fieldGroup` sind 44 px hoch
  (`border: 1px`), daher als 44-px-Ziel gewertet; keine Ausnahme nötig.
- **Projekte:** nur der Prioritäts-Strip horizontal scrollbar
  (`scrollWidth 398` / `clientWidth 320` bei 360, 350 bei 390); Dashboard-
  Wurzel `docScrollWidth 360/390`. Fade-Zustände (`none/right/both/left`)
  durch `ProjectCard.path-order.test.mjs` abgedeckt.
- **Unit-Tests:** 3718 pass / 3 skip / 0 fail in 435 Dateien; 4 zusätzliche
  Tests für Fade, Dialog-Layer und Picker-Layer sind enthalten.

## Artefakte

- **`before/` — 39 Dateien (2,22 MB):** `audit.json` (40 Ergebnisse),
  35 PNGs (24 Audit-Shots
  `{360,390}-{dark,light}-{login,sidebar,chat,projects,calendar,settings}.png`
  plus 11 Detail-Shots: 6 Settings, 4 Kalender, 1 Projekte),
  `inspect-before-log.txt`, `inspect-before-log2.txt`,
  `probe-dialogs-before.txt`.
- **`after/` — 82 Dateien (4,46 MB):** `audit.json` (60 Ergebnisse),
  `probe-dialogs.txt`, 80 PNGs (19 Zustände × 4 Kontexte aus dem Audit –
  u. a. 15 Views plus `settings-{context,mcp,model,models,plugins,skills}` –
  und 4 Detail-Dialog-PNGs `360-dialog-*.png`).
- **`gates/` — 5 Dateien (156 KB):** `typecheck.log`, `lint.log`,
  `test-gate.log`, `test-gate-8x-parallel.log`, `build.log`.
- **Pack gesamt:** 130 Dateien (`README.md`, `AUDIT.md`, `DEPLOY.md`,
  `REPORT.md`, `before/`, `after/`, `gates/`); Verzeichnisse 755, Dateien 644.
  Keine anderen Repo-Dateien durch diesen Evidenz-Pack geändert.

## Reproduktion

Gates (jeweils unter globalem Build-Lock, `taskset -c 5,6`, max. 2 Jobs):

```bash
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun run typecheck'
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun run lint'
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME OMP_TEST_PARALLEL=2 bun scripts/test-gate.mjs'
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME OMP_WEB_DIST_DIR=.next-mobile-layout bun run build'
```

Nach dem Build `git checkout -- tsconfig.json` und `git diff -- tsconfig.json`
leer prüfen. QA-Server mit Wegwerf-Home starten:

```bash
env -u XDG_STATE_HOME -u XDG_CONFIG_HOME \
  HOME=/tmp/omp-web-mobile-layout/qa-home \
  PI_CODING_AGENT_DIR=/tmp/omp-web-mobile-layout/agent \
  OMP_WEB_USERNAME=omp OMP_WEB_ADMINS=omp \
  OMP_WEB_SECRETS_FILE=/tmp/omp-web-mobile-layout/no-secrets.env \
  OMP_WEB_HOME_ROOT=/tmp/omp-web-mobile-layout/homes \
  OMP_WEB_DIST_DIR=.next-mobile-layout UV_THREADPOOL_SIZE=2 \
  taskset -c 5,6 bun run start -- -p 30145 -H 127.0.0.1
```

Das QA-Passwort lag nur in der temporären 0600-Datei `no-secrets.env` unter
`/tmp` und wurde nicht in den Pack kopiert.

`audit.cjs` und `probe-dialogs.cjs` lagen im temporären QA-Ordner unter
`/tmp/omp-web-mobile-layout/qa/` (nicht Teil des Packs; Erkenntnis-Quelle für
`after/audit.json` und `after/probe-dialogs.txt`). Die finale Evidenz stammt
aus Build 4 nach der letzten Code-Änderung.
