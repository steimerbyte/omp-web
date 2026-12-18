# Umsetzung Richtung C ‚Werkhalle‘

Stand: **2026-12-18** · Phase: **Umsetzung + Evidenz C** (Umsetzung im Arbeitsbaum, kein Commit/Push/Deploy) ·
Richtung: **C „Werkhalle“ – verbindlich** (Owner-Entscheidung 2026-12-18, `DECISIONS.md` O1) ·
Spezifikation: [`DESIGN.md`](DESIGN.md) · Entscheidungen: [`DECISIONS.md`](DECISIONS.md) ·
Designpaket-Karte: [`README.md`](README.md) · Evidenz: [`EVIDENCE.md`](EVIDENCE.md) ·
Umsetzungs-Evidenz: [`evidence-c/README.md`](evidence-c/README.md)

Die Richtungen A „Leitstand“ und B „Ein Blatt“ sind **historische Vergleichsrichtungen (nicht umgesetzt)**; ihre Screens/Shots in `svg/`, `png/`, `preview/` bleiben Vergleichsbestand und
werden nicht implementiert. Dieser Plan setzt ausschließlich C um.

---

## 1. Annahmen, Status und Arbeitsregeln

### 1.1 Status

- **Designphase abgeschlossen:** Das Paket liegt vollständig vor: `BRIEF.md`, `AUDIT.md`,
  `INVENTORY.md` (Ist), `DECISIONS.md` (O1–O8 bestätigt C; D1–D15; A1–A30), `DESIGN.md`
  (§1–§12), `ROADMAP.md` (diese Datei), `README.md`, `EVIDENCE.md` (Kopf/Status C),
  21 SVG-Screens + 21 `@2x`-PNGs inkl. der 5 C-Motive `c-1440x900`, `c-1024x768`, `c-1080x1920`,
  `c-390x844`, `c-light-1440x900`, interaktive Preview (`preview/`), 41 Referenzshots
  (`preview/shots/` + README).
- **Umsetzungsstand (2026-12-18):** S0–S9 sind umgesetzt; Code und Tests liegen uncommittet im
  Arbeitsbaum. Die Produktions-Evidenz liegt in `docs/design/2026-12-sidebars/evidence-c/README.md`
  mit 13 PNGs (9 Lauf 2, 4 Lauf 1) und `measure-run2.json`; `EVIDENCE.md` ist fortgeschrieben.
  Umgesetzte Feinheiten: Palette-ARIA (Suchbutton `aria-haspopup="dialog"`, Container
  `#sidebar-search-palette` `role="search"`, Input `role="combobox"`, Liste `role="listbox"`,
  Optionen `role="option"`; keine `.p-kind`-Badges); Workspace-Menü eigenes Portal `#ws-menu-c`
  (z 300); Explorer-Kopf 32 px Desktop / 44 px mobil, Badge `5`/`0`/`…`/`—` über
  `onChangesSummaryChange` (`ChangesSummary`); mobile Tab-Umschaltung
  `.c-panes[data-tab="chats"|"files"]` (kein globales `html[data-tab]`); Footer-Stack Update 32
  über Running 28 in `SessionSidebar` (`<OmpUpdateIndicator/>` nicht mehr in `AppShell`);
  `--duration-sidebar-instant: 0s` nur CSS-Root; kein `--sidebar-w` in Produktion; `BotsSection`
  behält optionale `filter`-Prop; i18n-Kataloge `en`/`de`/`zh-CN` gepflegt.
- **Gates (letzter Code-Stand):** Typecheck Exit 0 (7 s); Lint Exit 0 (0 Errors, 64 Warnings,
  64 s); `test:fast` Exit 1 mit 3613 pass / 3 skip / 2 fail (254 s, 3618 Tests/429 Dateien; nur
  vorbestehende Fails `lib/omp-theme.unit.test.mjs:130`, `lib/skill-lock.test.mjs:28`);
  Coverage-Lauf Exit 1 (235 s, dieselben 2 Fails); Coverage-Gate Exit 1 (4888/5557 Funktionen =
  88,0 %, 669 ohne Test, 4 Baseline-Verstöße in unveränderten Dateien `ChatWindow.tsx 15→16`,
  `MessageView.tsx 20→21`, `hooks/useAgentSession.ts 29→30`, `lib/rpc-manager.ts 50→53`;
  Verbesserungen `AppShell 86→84`, `SessionSidebar 66→54`; neu `SidebarSplitter 12/12`,
  `useSidebarMode 14/14`, `sidebar-open 3/3`; unverändert `FileExplorer 85=85`, `AppRail 8/8`,
  `BotsSection 31/31`, `OmpUpdateIndicator 17/17`); **Build Exit 0 (123 s; `Compiled with
  warnings` mit vorbestehender Warnung `Critical dependency: the request of a dependency is an
  expression` in `app/api/sessions/[id]/export/route.ts`)**; kein Dev-Server aktiv, Port 30141 frei.
- **Evidenz-Lücken:** offen laut `evidence-c/README.md` §3 (390/Update nur Lauf 1 protokolliert;
  260/460 nicht im Browser gemessen; mobiler Shortcut/Fokus nicht separat; Mobile-Shots vor
  Explorer-Ready-Wait/mit Dev-Pill).
- **A/B-Artefakte:** `svg/`, `png/` (inkl. `a-*`) und `preview/` bleiben als Historie unangetastet;
  kein Commit/Push/Deploy.

### 1.2 Annahmen

1. **C ist verbindlich** (Owner 2026-12-18); bei Konflikt gilt `DECISIONS.md` Teil 3 (A1–A30),
   danach `DESIGN.md`. A/B werden nicht umgesetzt.
2. **Bestehende Architektur bleibt:** Next.js/React-App mit `bun`-Skripten, `node:test`-Tests in
   `components/`, `lib/`, `hooks/`; UI-Texte über `lib/i18n/messages/{en,de,zh-CN}.ts` und
   `useI18n`; keine neuen Abhängigkeiten, keine Backend-/API-Änderungen.
3. **Bestehende UI-Zustände/Aktionen bleiben erhalten** (`DESIGN.md` §4.7/§11.2): Bots-Dialoge,
   Session-/Projekt-Menüs (Fork/Rename/Delete/Terminal/Kopieren), Worktree-Wechsel/-Anlage,
   Inline-Rename, Archiv/Restore, Explorer-Fenster (1300/1310/1400), Update-Popover, Running-
   Footer, `MobileNavGrid`, `MobileNavGrid`-Ziele.
4. **Theme-Quellen unverändert:** Dark = OpenScale (`#08090b`/`#121212`/`#34e3a0`), Light =
   Noctalia-light (`#dcddea`/`#cfd2e4`/`#5058b1`), kein warmes Stone-Light (O2); bestehende
   Tokens bleiben, neue Sidebar-Tokens kommen hinzu (D14/A12).
5. **Persistenz-Kompatibilität:** `omp-app-shell-panel-layout` bleibt im Prozentformat; alte
   gespeicherte Pixelwerte bis 480 werden auf 460 geklemmt (Library-Clamping `[INFERENCE]`);
   `omp-web:sidebar-open` ist neu; `pi-web:file-explorer:open` bleibt für Bestand/Explorer-Fenster
   unverändert, wird in der C-Sidebar aber nicht gelesen/geschrieben; Legacy-Keys bleiben entfernt.
6. **Mock ≠ Produktion:** Mock-Daten (inkl. `SidebarWorkspace.tsx` als A-Datei im Baum), statische
   Palette-Treffer, Mock-z-indizes und Uppercase-Rail-Labels sind Demo/Historik; normativ sind
   `DESIGN.md` und A19–A30 (z. B. Title Case, echte `useSessionContentSearch`-Logik,
   Sidebar-Panels).
7. **Browser-/Tooling-Voraussetzungen:** Tests laufen mit `node`/`bun` gemäß `package.json`;
   bestehende Tests pinnen teils alte C-Zustände (`AppRail.unit.test.mjs`, `AppShell.unit.test.mjs`,
   `AppShell.panel-resize.test.mjs`, `lib/panel-layout.test.mjs`, `FileExplorer.unit.test.mjs`,
   `lib/i18n/locale-parity.test.mjs`, `lib/ui-audit.test.mjs`, `motion.test.mjs`) und werden in den
   jeweiligen Slices **aktualisiert**, nicht gelöscht.
8. **Build-Regeln (Owner, global):** Jeder Build-/Compile-/Codegen-/Test-Gate-Lauf nutzt höchstens
   **2** parallele Jobs und liegt im globalen Lock
   `flock /tmp/omp-global-build.lock -c '<befehl>'`; nie zwei Builds gleichzeitig. Reine statische
   Prüfungen sind frei.
9. **Design-Inhalte sind offline** (relative Pfade, keine externen URLs); C-Motive sind die 5
   genannten `c-*`-SVGs/PNGs.

### 1.3 Arbeitsregeln für die Umsetzung

- Erst `DECISIONS.md` Teil 3 lesen, dann `DESIGN.md` §2–§10 zur betroffenen Datei; jede Abweichung
  wird als Test oder dokumentierte Auflösung (A-Nummer) belegt.
- **Eine Quelle pro Wert:** Layout-Prozente/Konstanten in `lib/panel-layout.ts`; Modus/Queries in
  `hooks/useSidebarMode.ts`; Persistenz in `lib/sidebar-open.ts`; Motion-Werte in
  `components/motion/animations.ts` + CSS-Root; i18n in den drei Katalogen.
- **Keine toten Pfade:** Entfernte Keys/Altlogik (`sidebar.searchProjectsAndSessions`,
  `loadExplorerOpen`/`saveExplorerOpen` in der C-Sidebar, 40-%-Deckel, Collapse-Button) werden
  vollständig entfernt (Re-Exporte/Shims/Kommentar-Reste vermeiden).
- **Keine freien Zeiten/Kurven** in `transition:`; nur Tokens; `prefers-reduced-motion` beachten.
- **Barrierefreiheit ist Testvertrag:** Fokus, ARIA, Touch-Ziele, Kontraste (§10) werden über
  `theme-contrast.test.mjs`, `AppShell.sidebar-mode.test.mjs`, `SessionSidebar.*test.mjs`,
  `MobilePwaLayout.test.mjs` abgedeckt.

---

## 2. Slices S0–S9 (Überblick)

| Slice | Ziel | Kern-Dateien | Tests |
|---|---|---|---|
| **S0** | Doku/Status C | `docs/design/2026-12-sidebars/{DECISIONS,DESIGN,ROADMAP,README,EVIDENCE}.md`; `index.html` | manuelle Link-/Zitatprüfung (`test -s`, Greps) |
| **S1** | Tokens & Motion | `app/globals.css`, `components/motion/animations.ts` | `components/motion/motion.test.mjs`, `lib/theme-tokens.test.mjs`, `lib/theme-contrast.test.mjs` (Teil) |
| **S2** | Layout-Vertrag 320/260/460 | `lib/panel-layout.ts` | `lib/panel-layout.test.mjs`, `components/AppShell.panel-resize.test.mjs` |
| **S3** | Shell, Modi, Persistenz, Footer-Stack | `lib/sidebar-open.ts` (neu), `hooks/useSidebarMode.ts` (neu), `components/AppShell.tsx`, `app/globals.css` | `lib/sidebar-open.test.mjs` (neu), `hooks/useSidebarMode.test.mjs` (neu), `components/AppShell.sidebar-mode.test.mjs` (neu), `AppShell.unit.test.mjs`, `AppShell.panel-resize.test.mjs`, `hooks/useKeyboardShortcuts.*` |
| **S4** | Rail C (72 px, Labels, Reihenfolge) | `components/AppRail.tsx`, `app/globals.css`, i18n-Keys | `components/AppRail.unit.test.mjs` |
| **S5** | Sidebar C + Palette + Projektmenü + i18n | `components/SessionSidebar.tsx`, `components/BotsSection.tsx`, `lib/i18n/messages/{en,de,zh-CN}.ts`, `app/globals.css` | `SessionSidebar.unit.test.mjs`, `SessionSidebar.test.mjs`, `SessionSidebar.palette.test.mjs` (neu), `BotsSection.unit.test.mjs`, `lib/i18n/locale-parity.test.mjs`, `lib/ui-audit.test.mjs`, `hooks/useKeyboardShortcuts.behavior.test.mjs` |
| **S6** | Split-Pane + Explorer + mobile Tabs | `components/SessionSidebar.tsx`, `components/FileExplorer.tsx`, `components/SidebarSplitter.tsx` (neu, oder lokal), `app/globals.css` | `FileExplorer.unit.test.mjs`, `SessionSidebar.split.test.mjs` (neu), `SessionSidebar.tabs.test.mjs` (neu), `FileExplorer.explorer-tab-order.test.mjs` |
| **S7** | Update-Streifen 32 + Footer-Stack | `components/OmpUpdateIndicator.tsx`, `components/SessionSidebar.tsx`/`AppShell.tsx`, `app/globals.css` | `components/OmpUpdateIndicator.unit.test.mjs`, `components/OmpUpdateIndicator.status.test.mjs`, `SessionSidebar.unit.test.mjs` |
| **S8** | Mobil/Drawer/Fokus/A11y/Kontraste | `components/AppShell.tsx`, `hooks/useSidebarMode.ts`, `app/globals.css`, `lib/theme-contrast.test.mjs` | `MobileNavGrid.unit.test.mjs`, `MobilePwaLayout.test.mjs`, `AppShell.sidebar-mode.test.mjs`, `lib/theme-contrast.test.mjs`, `components/motion/motion.test.mjs` |
| **S9** | QA/Abnahme/Evidenz | `docs/design/2026-12-sidebars/evidence-c/`, `EVIDENCE.md` (Lead) | `bun run verify`, `bun run lint`, `bun run test:fast`, `bun run test` (Lock, ≤ 2 Jobs) |

Abhängigkeiten: S1 → S2 → S3 → S4/S5/S6/S7; S8 nach S3/S5/S6; S9 zuletzt. S4/S5 können nach S3
parallel geplant, aber wegen geteilter `globals.css`/i18n nacheinander integriert werden.

---

## 3. Slice-Details

### S0 – Doku/Status C

**Ziel:** Das Designpaket ist vollständig auf C umgestellt; A/B sind klar historisch markiert;
alle Zahlen/Quellen stimmen mit `preview/mock.css|html|js`, `preview/README.md` und dem Ist-Code
überein.

**Dateien/Änderungen:**

- `README.md`: Einstieg C verbindlich, A/B historische Vergleichsrichtungen (nicht umgesetzt),
  Leseordnung, Dateikarte (5 C-SVGs, 21 SVGs/PNGs, 41 Shots), Zustände, A/B/C-Vergleich,
  Mock↔Spez-Ecken inkl. A19–A30.
- `DECISIONS.md`: O1–O8 auf „entschieden/bestätigt: C“ (Owner 2026-12-18); D1–D15 C; A1–A18 mit
  C-Auflösung; A19–A30 neu; A/B nur historisch.
- `DESIGN.md`: §1–§12 C (siehe dieses Paket); jede Zahl mit Quelle oder Festlegung; A27/A29/A30
  Kontrastregeln.
- `ROADMAP.md`: dieser Plan (Titel „Umsetzung Richtung C ‚Werkhalle‘“); Slices S0–S9; Testtabelle;
  Gates; Akzeptanzmatrix A1–A15; Rollback; Nicht-Ziele; Risiken.
- `EVIDENCE.md`: Kopf/Status auf C aktualisiert und um „Umsetzungs-Evidenz C (2026-12-18)“
  fortgeschrieben; Produktions-Evidenz liegt in `evidence-c/` (13 PNGs + `measure-run2.json` +
  `README.md`); Body/Einzelbelege der Designphase bleiben als Historie.
- `index.html`: C-Motive verlinkt/bevorzugt; keine externen Ressourcen.
- Nicht anfassen: `BRIEF.md`, `AUDIT.md`, `INVENTORY.md`, `preview/`-Code/Shots, `svg/`, `png/`,
  `gen/`, `fonts/`.

**Abnahme:** `test -s` aller fünf Markdown-Dateien; Grep-Prüfung auf unqualifizierte A/B-Zahlen und -Namen in `DECISIONS.md`/`DESIGN.md`/`ROADMAP.md`/`README.md` (jede Erwähnung ist als historische Vergleichsrichtung gekennzeichnet) = 0 offene Treffer. Der Designphasen-Stand „`git status --short` zeigt nur `?? docs/design/2026-12-sidebars/`“ gilt vor der Umsetzung; jetzt liegen zusätzlich die uncommitteten C-Code-/Test-Änderungen im Arbeitsbaum (kein Commit/Push/Deploy).

### S1 – Tokens und Motion

**Ziel:** C-Tokens und Sidebar-Motion sind in CSS/TS synchron definiert, bestehende Tokens
unverändert, Tests kennen die neuen Werte.

**Dateien:**

- `app/globals.css`:
  - Root-Tokens ergänzen: `--rail-w: 72px`, `--sidebar-plate-h: 32px`,
    `--sidebar-scrim: color-mix(in srgb, #000 40%, transparent)`,
    `--sidebar-popover-shadow: 0 12px 32px -12px #000c` (bzw. vorhandenes `--popover-shadow`
    aliasen, falls bereits vorhanden — keine Doppelung mit widersprüchlichen Werten),
    `--duration-sidebar-hover: 200ms`, `--duration-sidebar-enter: 300ms`,
    `--duration-sidebar-exit: 150ms`, `--duration-sidebar-instant: 0s` (nur CSS; diskrete
    `visibility`-Übergangszeit), `--ease-instrument: cubic-bezier(0.16, 1, 0.3, 1)`.
  - **Nicht ändern:** bestehende `--duration-hover: 100ms`, `--duration-enter: 200ms`,
    `--duration-exit: 100ms`, `--duration-enter-panel`, `--duration-alert`, `--ease-standard`,
    `--ease-emphasized`, `--ease-exit`, Theme-Farben.
  - `--mark-cross`/`--mark-tick`/`--plate`/`--plate-ink` gegen Bestand prüfen; Dark-Werte
    (65 %/50 % Weiß, `#ffffff`/`#08090b`) und Light (`--mark-ink` `#6f6862`, `--plate: var(--text)`,
    `--plate-ink: var(--bg)`) in den Theme-Blöcken führen, ohne bestehende Werte zu überschreiben.
  - `--sidebar-w` wird **nicht** als Produktionsquelle eingeführt (nur Mock; Produktion nutzt
    `panel-layout`-Prozente).
- `components/motion/animations.ts`: `DURATION_SIDEBAR_HOVER = 0.2`,
  `DURATION_SIDEBAR_ENTER = 0.3`, `DURATION_SIDEBAR_EXIT = 0.15`,
  `EASE_INSTRUMENT = [0.16, 1, 0.3, 1]` (Sekunden), bestehende Exporte unverändert.
- `components/motion/motion.test.mjs`: `MOTION_TOKENS`/`ALL_DURATIONS`/`EASING_TOKENS`
  (`:875-889`) um die neuen Tokens erweitern; die Verbote freier Zeiten/Kurven (`:944-960`) gelten
  auch für die C-Styles (S4–S8).
- `lib/theme-tokens.test.mjs`: prüft Theme-Blöcke; neue gemeinsame Tokens in Light **und** Dark
  (bzw. Root + Dark-Differenz) absichern.
- `lib/theme-contrast.test.mjs`: erster Teil der A27/A29/A30-Paare (Rest in S8), siehe S8.

**Tests:** `components/motion/motion.test.mjs`, `lib/theme-tokens.test.mjs`; `bun run lint`
(keine freien Hex-/Zeitwerte in C-Komponenten).

**Risiko:** `motion.test.mjs` scannt `globals.css`/`.tsx` auf `transition: … ms/s` und
`cubic-bezier` (außer Token-Definitionen); alle C-Übergänge müssen Tokens verwenden.

### S2 – Layout-Vertrag (320/260/460)

**Ziel:** Sidebar-Breiten sind konsistent 320/260/460 in Library, Shell und Tests.

**Dateien:**

- `lib/panel-layout.ts`: `SIDEBAR_DEFAULT_WIDTH = 320`, `SIDEBAR_MIN_WIDTH = 260`,
  `SIDEBAR_MAX_WIDTH = 460` (Datei `:22-24`, aktuell 260/180/480) und als benannte Exporte
  bereitstellen; `PANEL_LAYOUT_STORAGE_KEY = "omp-app-shell-panel-layout"` (`:20`) bleibt;
  Prozent-Normalisierung (`:110-129`) und 0-Guard bleiben.
- `lib/panel-layout.test.mjs` (`:27-43`): Erwartungen umstellen:
  - Default 320 px; bei 1440 → **22,22 %**; bei 1366 → **23,43 %**; Summe der Defaults = 100;
    (alt: 260 px → 19,03 % bei 1366).
  - Gespeicherte Prozentwerte werden auf 260–460 geklemmt; 480 → 460 `[INFERENCE]`;
    Pixel-/Prozent-Rundungslogik unverändert.
- `components/AppShell.panel-resize.test.mjs`: Konstanten/Erwartungen 320/260/460; Drag-Clamping
  auf 260–460; Doppelklick auf 320 (Default) — bestehende Handler bleiben, nur Werte ändern.
- Sichtbare Konstante im Mock `aria-valuemin="260" aria-valuemax="460" aria-valuenow="320"`
  (`preview/mock.html:458`) als Referenz in den Tests/Resize-Handle-Props.

**Tests:** `lib/panel-layout.test.mjs`, `components/AppShell.panel-resize.test.mjs`.

### S3 – Shell, Modi, Persistenz, Footer-Stack

**Ziel:** Breakpoint-/Overlay-/Drawer-Modi, `omp-web:sidebar-open`, Fokus/Esc/Backdrop,
mobile Topbar-Trigger 44 und der Footer-Stack (Update 32 + Running 28) sind implementiert und
getestet.

**Dateien/Änderungen:**

- **`lib/sidebar-open.ts` (neu):**
  - Key `"omp-web:sidebar-open"`; Werte `"true"`/`"false"`; Default offen (kein Key/kaputter Wert →
    `true`), Storage-Fehler nie werfen (`try/catch`).
  - API z. B. `readSidebarOpen(win)`/`writeSidebarOpen(win, open)`; Gate: nur bei
    `win.matchMedia("(min-width: 641px)").matches` lesen/schreiben; ≤ 640 geben Default `true`
    zurück ohne Storage-Zugriff und schreiben nie.
  - Modul nach dem Muster `lib/file-explorer-state.ts:1-38` (dieses bleibt unverändert).
- **`lib/sidebar-open.test.mjs` (neu):** Default, `"false"`, `"true"`, ungültige Werte, Mobile-Gate
  (kein `getItem`/`setItem`), Storage-Exception.
- **`hooks/useSidebarMode.ts` (neu):**
  - Bestimmt Modus aus den drei exakten Queries (`DESIGN.md` §2.1):
    `fixed`: `(min-width: 1024px) and (orientation: landscape)`, `(min-width: 1081px)`;
    `overlay`: `(min-width: 641px) and (max-width: 1023px)`,
    `(min-width: 641px) and (max-width: 1080px) and (orientation: portrait)`;
    `mobile`: `(max-width: 640px)`.
  - `sidebarOpen` startet je Modus: mobil `false`, ≥ 641 aus `readSidebarOpen`; Toggle/Close
    schreibt `writeSidebarOpen` nur ≥ 641; re-evaluieren bei `matchMedia`-`change`.
  - `matchMedia`-Stubs in Tests: Breakpoint-Matrix inkl. 1024×768 (fixed), 1023/641-Quer,
    1080×1920 (overlay), 1080×1080 (overlay `[INFERENCE]`), 640×800 (mobile), 640×640, 1440×900.
- **`results` in `components/AppShell.tsx`:**
  - Sidebar-Panel (`:1361,1426-1466`) nutzt Modus: `fixed` = 320/260/460 + Collapse 0;
    `overlay` = fixe Position `left: 72px; width: 320px; height: 100dvh; z-index: 200` +
    Backdrop `left: 72px; z-index: 199` + Schließen-Button; `mobile` = Drawer §7.2
    (`top/height/left/width` wie DESIGN §7.2, `z-index: 200`, Backdrop top 44/left 0/z 199).
  - **Mobile Topbar-Trigger:** neue Konstante `MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44` neben
    `TOP_BAR_ICON_BUTTON_SIZE = 36` (`:87`); Grid-/Sidebar-Trigger mobil 44×44 (A11), Desktop
    bleibt 36×36; Freiraum/Tab-Leiste 36 (`:1931`) bleibt.
  - Topbar mobil `z-index: 210` nur in der ≤-640-Query (`globals.css`, Mock `:2052-2060`).
  - **Fokusfalle/Fokus-Rückgabe/Esc-Kette:** Öffnen setzt Fokus auf Schließen-Button (Drawer/
    Overlay), Tab-Falle, Schließen gibt Fokus an Trigger zurück; Esc-Reihenfolge Palette → Menü/
    Dialog → Overlay/Drawer → Agent (`hooks/useKeyboardShortcuts.ts:50-59` bleibt für Agent;
    Capture-Handler in Shell/Sidebar koordiniert, D9). Schließpfade bei Session-/Neu-/Datei-
    Auswahl (`:826,836,860,1124`) bleiben.
  - **Footer-Stack:** unter den Panes Update-Streifen 32 direkt über Running-Footer 28; in der
    Umsetzung liegt der Stack in `SessionSidebar` (`.sidebar-footer-stack`), `<OmpUpdateIndicator/>`
    ist nicht mehr in `AppShell`.
  - **Persistenz:** `omp-web:sidebar-open` über `useSidebarMode`; Legacy-Keys bleiben entfernt
    (`:400-401`); `pi-web:file-explorer:open` in der C-Sidebar nicht mehr lesen/schreiben (S6).
- **`app/globals.css`:** Overlay-/Drawer-/Topbar-Queries und Sidebar-Panel-CSS nach DESIGN §7;
  Breakpoint-Queries ersetzen die alten `max-width:640`/`641-1080`-Regeln für die Sidebar, ohne
  rechte Panels/Topbar-Inhalte zu verändern; `MOBILE_TOP_BAR_ICON_BUTTON_SIZE`-Werte 44.
- **`components/AppShell.sidebar-mode.test.mjs` (neu):** Modi/Breakpoints, `left:72`/320,
  Drawer-Top/Height/`min(340px,88vw)`, Backdrop-Positionen, Topbar z 210, Trigger 44, Focus-Trap/
  Return, Esc-Kette, Schließpfade, Persistenz-Gate (≥ 641/mobil).
- **`components/AppShell.unit.test.mjs`:** `:410-411,433` 36 → 44 für mobile Trigger; Desktop-
  Trigger 36 bleibt; Topbar-Höhen 48/44.
- **`components/AppShell.panel-resize.test.mjs`:** 320/260/460 (S2) + Verhalten im Overlay/Drawer
  (kein Resize-Handle).
- **`hooks/useKeyboardShortcuts.behavior.test.mjs`:** Esc stoppt Agent nur noch, wenn keine
  Palette/kein Menü/kein Overlay offen; `Ctrl+Alt+N` unverändert; ggf. Gast-Tests für `⌘K`/`Ctrl+K`
  (Implementierung in S5, Test hier oder dort).

**Tests:** neue/aktualisierte Tests oben; `bun run test:ui`/`test:unit` (Lock, ≤ 2 Jobs) erst in S9
bzw. als Slice-Check durch den Lead.

### S4 – Rail C (72 px Label-Rail)

**Ziel:** Rail entspricht C: 72 px, Brand π, sichtbare Title-Case-Labels, Gruppen „Arbeit“/
„System“, Toggle zuletzt, ARIA und Fokus korrekt.

**Dateien/Änderungen:**

- `components/AppRail.tsx`:
  - `RailButton` (`:57-76`): nimmt `label` (aria/title, bestehende Aktions-Keys) und
    `visibleLabel` (sichtbarer Text) sowie `pressed`/`current`; rendert 20-px-Icon (`aria-hidden`)
    + `<span class="c-rail-label">{visibleLabel}</span>`; Klasse `is-active` + `aria-current="page"`
    wenn `pressed` und View; `disabled`-Styling; keine 16-px-Icons.
  - Struktur: Brand `<div class="rail-brand" aria-hidden="true">π</div>`; **Neu**-Platte
    (`.c-rail-item.c-rail-new.stepped`, 64×64, Icon 18, Label `sidebar.new`, aria-label
    `sidebar.newSessionTitle`/`sidebar.selectProject`, disabled ohne `sessionCwd`); Sep; `<nav
    class="rail-group" aria-label={t("appRail.groupWork")}>` mit Projekte, Kalender, Geplant,
    Skills, Newsletter; Spacer; Sep; `<nav class="rail-group" aria-label={t("appRail.groupSystem")}>`
    mit Statistik (nur `isAdmin`), Einstellungen, **Toggle zuletzt**.
  - Toggle: `aria-expanded={sidebarOpen}`, `aria-controls="session-sidebar"`, `aria-label` aus
    `sidebar.hide`/`sidebar.show`, sichtbarer Text `appRail.sidebarLabel`; kein `aria-pressed`.
  - Settings: kein `aria-pressed`; öffnet Settings-Dialog wie bisher.
  - Kein Custom-Tooltip; `title`/`aria-label` aus Bestand beibehalten; keine Kürzel-Suffixe.
- `app/globals.css` (`.app-rail` `:1709-1790` → C):
  - 72 px Breite (`--rail-w`), Spalte, Grund `--bg-panel`, rechte `--border`-Kante, Padding unten
    6, gap 6; **kein z-index** auf Desktop; Brand 44 px/28 px Stack Sans Notch 300; Gruppen gap 4;
    Sep 24×1; Item 72 × min-height 64, gap 6, Padding 6/0/4; Icon 20; Label Geist Mono 9/500 lh 1.2
    **ohne `text-transform`**; Hover `--bg-hover`/`--text`; aktiv 10-%-Akzentmix + `--accent` +
    `inset 3px 0 0 var(--accent)` (Light-Label `--text` per A27); Fokusring 2 px Offset −2 px;
    Neu-Platte 64×64 stepped (`--plate`/`--plate-ink`/`--plate-hover`); Hover-/Motion-Tokens
    (`--duration-sidebar-hover`, `--ease-instrument`).
  - Mobil ≤ 640: Rail vollständig `display:none`; keine Drawer-Rail.
- i18n: sichtbare Rail-Labels und Gruppen-Keys gemäß §9.2 (Katalogänderungen in S5 integriert;
  S4 kann die Keys vorbereiten, muss sie aber in allen drei Katalogen anlegen — Abhängigkeit mit
  S5 abgestimmt).
- `components/AppRail.unit.test.mjs` (`:87-166`): `title`-Array/Icon-only-Erwartungen ersetzen
  durch: sichtbare Title-Case-Labels, bestehende `aria-label`-Werte, Reihenfolge (Toggle letztes
  Kind der System-Gruppe, Statistik nur Admin, Neu disabled), `aria-pressed`/`aria-current`,
  `aria-expanded`/`aria-controls`, 20-px-Icons/72-px-Klasse; kein `text-transform: uppercase`.

**Tests:** `components/AppRail.unit.test.mjs`.

### S5 – Sidebar C, Suchpalette, Projektmenü, i18n

**Ziel:** Sidebar-Struktur (Kopf 56, Suchbutton, Palette, ein Sitzungs-Scroll, Zeilen 32/36/44,
Strips 32), Projektmenü, Palette-Logik und alle i18n-Keys sind umgesetzt; der 40-%-Deckel ist weg.

**Dateien/Änderungen:**

- `components/SessionSidebar.tsx`:
  - Kopf 56 px: Workspace-Name-Button (17 px Stack Sans Notch 300, Chevron), Pfad mono 10,
    Branch-Chip, „+“ 28×28 (mobil 44), `×` nur Overlay/Drawer (28/44, `sidebar.close`,
    `aria-controls="session-sidebar"`). Kopf-Hintergrund `--bg`, Haarlinie unten.
  - Projektmenü `ws-menu`: `role="menu"`, `aria-label={t("sidebar.workspaceSwitch")}`, `left:8;
    top:56; width:calc(100% - 16px)`, mobil top 56, Ebene 300; **Umsetzung:** eigenes Portal
    `#ws-menu-c` (`zIndex: 300`); Einträge
    `sidebar.workspaceSwitch`, `sidebar.worktreeCreate`, `sidebar.worktreeRefresh`, Trenner,
    `sidebar.removeProject` (danger: Light-Label `--text`/Icon `--danger`, A29; Dark `--danger`);
    mapping auf bestehende Handler (Projektauswahl, Worktree-Anlage, Refresh, Entfernen/Undo);
    Fokus/ARIA/Esc/Außenklick wie bestehende Menüs; **kein `⌘P`** (A26).
  - Suchbutton 36 px (Desktop) gemäß §4.3; ersetzt das alte `<input type="search">`-Feld
    (`:1309-1322`) und entfernt `sidebar.searchProjectsAndSessions`; mobil 44-px-Treffer.
  - **Suchpalette** `.palette`: Desktop/mobile Geometrie (§4.4), Input 44/48, Esc-Knopf,
    ARIA: Suchbutton `aria-haspopup="dialog"`, Container `#sidebar-search-palette` `role="search"`,
    Input `role="combobox"` (`aria-controls`/`aria-expanded`/`aria-activedescendant`), Liste
    `role="listbox"`, Optionen `role="option"`, Leerzustand `.p-empty-title`; keine `.p-kind`-Badges;
    Treffergruppen Bots/Projekte/Sitzungen/Inhalte, Meta-Text `--text-muted` (A30), Zustände
    leer/suchen/keine Treffer/Inhalts-leer/truncated/Fehler; lokale Suche (Bots-/Projekt-/Session-
    Titel) + `useSessionContentSearch` (2/100/300 ms, `:35-41,58-62`) nur bei offener Palette;
    Snippets maskiert (kein `dangerouslySetInnerHTML`), `<mark>`-Optik nur Mock; Tastatur ↑/↓/
    Enter/Esc, Outside-Click, Fokus ins Input/Rückgabe auf Suchbutton, `⌘K`/`Ctrl+K`-Toggle
    (D9; Registrierung in Shell/`useKeyboardShortcuts` koordinieren), Esc-Kette vor Menü/Overlay/
    Agent.
  - Ein Sitzungs-Scroll: `.c-pane-sessions` (zunächst ohne Splitter, falls S6 separat landet;
    Struktur so anlegen, dass S6 nur Splitter/Explorer-Pane einhängt); Content-Treffer, Bots,
    Projekte, Archiv; `maxHeight: "40%"` bei Content-Treffern (`:1343`) und in
    `BotsSection.tsx:179` entfernen; `maxHeight` der Worktree-Liste (`:1783`) prüfen (im Pane
    scrollen statt internem Deckel, `[INFERENCE]`).
  - **Virtuoso-Container ersetzen:** Die Session-Liste liegt heute in einem eigenen
    `react-virtuoso`-Container (`:1486-1493`, absolut positioniert in einem eigenen Flex-Bereich).
    Er entfällt als eigener Scroll; Sitzungen werden als normale Zeilen im gemeinsamen
    `.c-pane-sessions`-Scroll gerendert. `Virtuoso`-Import, `sessionListRef`/`sidebarRows`- und
    `handleVisibleRangeChange`-Anbindung aus `SessionSidebar.tsx` entfernen; `react-virtuoso`
    bleibt als Paket unverändert (keine Dependency-Änderung, andere Nutzer nicht anfassen),
    „Mehr anzeigen“ (`visibleCount`) bleibt DOM-begrenzend.
  - Plate-Strips 32 via `--sidebar-plate-h` (`.sidebar-plate-strip`), sticky top 0, z 1; Eyebrow/
    Zähler/Aktionen.
  - Zeilen: Session `SESSION_ROW_HEIGHT = 32` Desktop / 44 mobil (`:392,410`); Projekt 36/44;
    Bot 44; Bot-Chat-Zeile 26–28 Text / 44 Treffer; Selected `--bg-selected` + 3-px-Akzentkante;
    Fokus/Hover/Meta-Farben (A30); alle bestehenden Menüs/Dialoge/Handler erhalten.
  - Kopf/Suche-Hintergrund `--bg`; Sidebar-Grund `--bg`; Palette `--bg-panel`.
- `components/BotsSection.tsx`: `maxHeight:40%` (`:179`) entfernen; Zeilenmaße/Touch/A11y wie
  oben; optionale Prop `filter` bleibt erhalten; Bot-Menüs Ebene 300 und alle Aktionen erhalten.
- `lib/i18n/messages/en.ts`, `de.ts`, `zh-CN.ts` (umgesetzt):
  - Alle neuen Keys aus `DESIGN.md` §9.2 in derselben Reihenfolge anlegen (DE/EN/zh-CN-Werte wie
    dort; `files.changedBreakdown` in allen drei Katalogen vorhanden);
    `sidebar.searchProjectsAndSessions` (`en.ts:201`) in allen drei Katalogen entfernen.
  - Werte der Rail-Label-Keys (`appRail.calendarLabel`, `appRail.scheduledLabel`,
    `appRail.sidebarLabel`, `appRail.groupWork`, `appRail.groupSystem`) + `sidebar.tabChats` etc.
  - Placeholder-Parität (`{count}`, `{modified}`, `{added}`, `{path}`) beibehalten.
- `lib/i18n/locale-parity.test.mjs`: Allowlist am Dateiende um `appRail.groupSystem` (DE=EN
  „System“) und `sidebar.tabChats` (DE=EN „Chats“) ergänzen; ggf. weitere unvermeidbare
  Gleichheiten prüfen/prüfen lassen; Reihenfolge-/Übersetzungs-/Platzhalter-Checks bleiben.
- `app/globals.css`: Sidebar-Kopf, Suchbutton, Palette, Plate-Strips, Zeilenmaße, Workspace-Menü;
  `--sidebar-plate-h`/`--sidebar-scrim`/`--sidebar-popover-shadow` nutzen; Motion-Tokens.
- Tests:
  - `components/SessionSidebar.unit.test.mjs`, `components/SessionSidebar.test.mjs`: auf neue
    Struktur/Keys/Zeilen/Suchbutton/Palette umstellen; alte Suchfeld-Erwartungen entfernen.
  - `components/SessionSidebar.palette.test.mjs` (neu): Öffnen/Schließen per Klick/Esc/Außenklick/
    Esc-Knopf, Fokusrückgabe, Input-Fokus, lokale Treffer + Inhalts-Hook-Zustände (gemockter Hook:
    searching/empty/truncated/error), ↑/↓/Enter, keine Treffer, `<mark>`-Maskierung.
  - `components/BotsSection.unit.test.mjs`: kein 40-%-Deckel, Zeilen 44, Bot-Chat 26–28/44,
    bestehende Aktionen/Menüs.
  - `lib/i18n/locale-parity.test.mjs`: grün mit neuen Keys/Allowlist.
  - `lib/ui-audit.test.mjs`: neue Strings/Touch-Ziele/Fokusringe/Forbidden-Werte prüfen;
    Erwartungen an C anpassen.
  - `hooks/useKeyboardShortcuts.behavior.test.mjs`: Esc-Reihenfolge inkl. Palette; `⌘K`/`Ctrl+K`.
- i18n-Werte in `DESIGN.md` §9.2 sind die Referenz; bei abweichender Wortwahl zuerst Doku
  aktualisieren (S0-Regel).

**Tests:** siehe oben.

### S6 – Split-Pane, Splitter, Explorer, mobile Tabs

**Ziel:** Desktop/Overlay zeigen `.c-panes` mit Sitzungen (64 %), 5-px-Splitter und immer offenem
Explorer (36 %, eigener Scroll); mobil ersetzen Tabs `Chats | Dateien` den Split; Explorer-Key ist
in C ungenutzt.

**Dateien/Änderungen:**

- `components/SessionSidebar.tsx` (bzw. neue Komponente `SidebarSplitter.tsx`):
  - `.c-panes` (`flex column; flex:1; min-height:0`), `.c-pane-sessions` (`flex: 0 0 var(--split);
    min-height:160px; overflow-y:auto; padding:4px 0 8px`), `.explorer-c` (`flex:1 1 0;
    min-height:160px; overflow:hidden`) mit eigenem Baum-Scroll.
  - Splitter: 5 px, `role="separator" aria-orientation="horizontal" tabindex="0"`,
    `aria-label={t("sidebar.splitHandle")}`, `aria-valuemin` = `minPct`, `aria-valuemax = 85`,
    `aria-valuenow` = gerundeter Sitzungsanteil (Default 64); Pointer-Drag mit `setPointerCapture`
    in try/catch, `raw = ((clientY-rect.top)/rect.height)*100`, Clamp `minPct = clamp(160/Höhe,
    10 %, 45 %)` bis 85; Doppelklick 64 %; `ArrowUp/Down` ±4 %; Tooltip mit aktuellem Prozentwert;
    kein Storage (A21); `aria-valuenow` live; Fokusring 2 px Offset −1 px; `touch-action:none`.
  - Explorer-Pane: immer offen; Collapse-Button ausblenden (nicht rendern); Kopf **32 px Desktop /
    44 px mobil**, `aria-expanded="true"`, `aria-controls="explorer-tree-pane"`, Badge 5/0/…/—
    mit `files.changedBreakdown`; **umgesetzt:** `FileExplorer` meldet `ChangesSummary` über
    `onChangesSummaryChange`; `loadExplorerOpen`/`saveExplorerOpen` (`SessionSidebar.tsx:2048-2137`)
    in der C-Sidebar entfernen; bestehende `lib/file-explorer-state.ts` bleibt für
    Explorer-Fenster/Altverhalten (A22).
  - Mobile `c-tabs`: `role="tablist"`/`role="tab"`/`aria-selected`/`aria-controls`/roving
    `tabindex`, `aria-label={t("sidebar.tabsLabel")}`, Tabs `sidebar.tabChats`/`sidebar.tabFiles`,
    36 px hoch (44er-Treffer), **`.c-panes[data-tab="chats"|"files"]`** (kein globales
    `html[data-tab]`); mobil Splitter und Rail aus, Sitzungen/Explorer umschalten;
    Explorer-Kopf-Klick wechselt mobil nicht in Chat-Tab; Start-Tab `chats`.
- `components/FileExplorer.tsx`:
  - Zeilen in der Sidebar-Pane 24/36 px mit 44er-Trefferfläche (Touch), Badge 5, `aria-expanded`
    am Kopf, `onChangesSummaryChange`; Explorer-Fenster (1300) / Menü (1310) / Dialoge (1400) /
    `popupOpen` unverändert.
  - Keine Änderung an der Explorer-Datenlogik.
- `app/globals.css`: `.c-tabs` (Desktop `display:none`, ≤ 640 `display:flex`), `.c-panes`,
  `.c-pane-sessions`, `.h-splitter`/`::before`/`::after`/Tooltip, `.explorer-c`/`.tree`,
  mobile Tab-Umschaltung über `.c-panes[data-tab="chats"|"files"]` (kein globales
  `html[data-tab]`), Explorer-Kopf mobil 44 (A10: sichtbare Zeile 36, Treffer 44), Collapse aus;
  Splitter-Tooltip-Text „Ziehen · Doppelklick = 64 %“ (i18n-fähig; Mock-Text als Vorlage).
- Tests:
  - `components/SessionSidebar.split.test.mjs` (neu): Layout-Klassen/Ownership, Default-Split 64,
    Pointer-Drag (mit gestubbtem `getBoundingClientRect`/`setPointerCapture`), Clamp bei kleiner
    Höhe (Höhe 400 → minPct 40; Höhe 600 → minPct 26,67; große Höhe → 10; Kappe 45),
    `aria-valuemin/max/now` in Prozent, Doppelklick 64 %, ↑/↓ ±4 % (Clamp), kein Storage-Zugriff,
    Tooltip-Update.
  - `components/SessionSidebar.tabs.test.mjs` (neu): mobiler Tab-Wechsel, `aria-selected`/
    `aria-controls`, Splitter mobil aus, Explorer-Kopf wechselt nicht, Start-Tab `chats`.
  - `components/FileExplorer.unit.test.mjs` (`:442` 36 px mobil): Touch-Zeile 36 visuell/44
    Treffer, Badge 5, bestehende Fenster-/Ebenen-Tests 1300/1310/1400 grün.
  - `components/FileExplorer.explorer-tab-order.test.mjs`: auf C-Tabs/Ordnung prüfen/anpassen.
  - `components/SessionSidebar.unit.test.mjs`: Explorer immer offen, kein `saveExplorerOpen` in C,
    `pi-web:file-explorer:open` wird nicht gelesen/geschrieben (Storage-Spy), eigener Scroll.
  - `lib/file-explorer-state.test.mjs` bleibt grün (Modul unverändert).

**Tests:** siehe oben.

### S7 – Update-Streifen 32 px + Footer-Stack

**Ziel:** Der Update-Streifen ist 32 px hoch und liegt direkt über dem 28-px-Running-Footer;
Update-Funktion bleibt.

**Dateien/Änderungen:**

- `components/OmpUpdateIndicator.tsx`: `minHeight: 34` (`:162`) → **32**; Höhe/Padding so, dass
  der Inhalt einzeilig bleibt (Punkt 6, Text 11–12, volle Breite); Popover z 700 (`:201`) und
  Verhalten unverändert; optional `data-testid`/Rolle beibehalten.
- `components/SessionSidebar.tsx` (`.sidebar-footer-stack`, `flexShrink: 0`) + `app/globals.css`:
  Footer-Stack unterhalb `.c-panes`: Update 32 oben, Running 28 unten; im Drawer/Overlay gleiche
  Reihenfolge; kein Update-Streifen im Sitzungs-/Explorer-Scroll. **Umgesetzt:** `<OmpUpdateIndicator/>`
  liegt im Footer-Stack von `SessionSidebar` und nicht mehr in `AppShell`.
- Tests: `components/OmpUpdateIndicator.unit.test.mjs` (minHeight/32, Popover-Ebenen, Text),
  `components/OmpUpdateIndicator.status.test.mjs`; `components/SessionSidebar.unit.test.mjs`
  (Reihenfolge Update vor Running, beide außerhalb der Panes).
- Mock-Nachtrag nicht erforderlich (A15); Doku-Referenzen in `DESIGN.md` §5.4.

### S8 – Mobil, Drawer, Fokus, A11y und Kontraste

**Ziel:** Mobile Topbar-Trigger 44, Drawer-Geometrie, Fokusfalle/-rückgabe, Esc-Kette,
`MobileNavGrid`, 44er-Touchziele und die Kontrastpaare A27/A29/A30 sind vollständig getestet.

**Dateien/Änderungen:**

- `components/AppShell.tsx` / `hooks/useSidebarMode.ts` / `app/globals.css`: letzte Feinheiten
  der Overlay-/Drawer-Geometrie und der mobilen Topbar (44, z 210), Safe-Area, Fokusfalle,
  Fokus-Rückgabe, Backdrop; `MobileNavGrid`-Einbindung unverändert (nur Trigger 44).
- `components/AppShell.sidebar-mode.test.mjs` (aus S3 erweitert): Drawer-Fokusfalle (Tab/Shift+Tab),
  Fokus-Rückgabe an Trigger, Esc-Kette, Backdrop-Klick, `omp-web:sidebar-open` nicht schreiben
  mobil, `aria-modal`/Rolle.
- `lib/theme-contrast.test.mjs`: Paare/Auflösungen A27, A29, A30 ergänzen:
  - `--text-muted` auf `--bg-panel`, `--bg-hover`, `--bg-selected` (Floor 4,5; beide Themes).
  - `--danger` auf `--bg-panel`/`--bg-hover` (Floor 3 Grafik; beide Themes).
  - A27-Rail-Label-Regel: Light `--text` auf 10-%-Mix (kann als Hex-Mix im Test berechnet
    werden; Floor 4,5) bzw. Dark `--accent` auf Mix (Floor 4,5); Icon/Kante `--accent` auf Mix
    (Floor 3).
  - Ggf. bestehende Paare/Helper erweitern (Color-Mix-Parsing nötig; sonst Werte als `[INFERENCE]`
    dokumentieren und im Test über die Token-Hexwerte rechnen).
- `components/MobileNavGrid.unit.test.mjs`, `components/MobilePwaLayout.test.mjs`: Trigger 44,
  Drawer unter Topbar (kein Rail), Tabs statt Split, `MobileNavGrid`-Ziele unverändert, 44er-
  Touchziele, `aria-expanded`/`aria-controls`.
- `components/motion/motion.test.mjs`: C-Transitions nutzen Tokens; `prefers-reduced-motion`-
  Regeln decken Sidebar/Drawer/Palette ab; keine Layout-Animationen.
- Optional `lib/ui-audit.test.mjs` um C-Touch-/Fokus-/Label-Regeln erweitern.

**Tests:** oben genannte Dateien.

### S9 – QA, Abnahme und Evidenz

**Ziel:** Alle Gates laufen im Build-Lock, ≤ 2 Jobs; Evidenz dokumentiert C objektiv; `EVIDENCE.md`
wird durch den Lead fortgeschrieben.

**Artefakte (`docs/design/2026-12-sidebars/evidence-c/`) – Stand 2026-12-18 umgesetzt:**

- **13 PNG-Screenshots** der Produktion in `evidence-c/`: 9 aus Lauf 2 (`dark-1440x900-default`,
  `-ws-menu-open`, `-palette-open`, `-palette-results`, `-palette-empty`; `light-1440x900-default`;
  `dark-1024x768-fixed`; `dark-1080x1920-overlay-open`, `-overlay-closed`) und 4 aus Lauf 1
  (`dark-390x844-drawer-closed`, `-drawer-open`, `-tabs-files`; `dark-1440x900-update-strip`);
  Übersicht/Herkunft in [`evidence-c/README.md`](evidence-c/README.md).
- **Messwerte:** [`evidence-c/measure-run2.json`](evidence-c/measure-run2.json) (Lauf 2; Lauf-1-
  Werte für 390 und Update-Streifen in `evidence-c/README.md` protokolliert). Kernwerte: Rail 72,
  Sidebar 320 (Default; min 260/max 460 nur per Unit-Test, nicht im Browser gemessen), Kopf 56,
  Suchbutton 36, Splitter 5, Explorer-Kopf 32 (mobil 44), Topbar 48/44 mobil, Trigger 44×44 mobil,
  Drawer 340 (`min(340px,88vw)`), 0 horizontaler Overflow bei 390/1024/1080/1440,
  Palette-/Workspace-Menü-Fokus/Esc-Checks (Desktop); Overlay 1080×1920: Sidebar fixed 320 ab
  x=72 z 200, Backdrop z 199, Esc schließt, Fokus auf Schließen-Button/Rückgabe an Rail-Toggle.
  Offene Lücken: `evidence-c/README.md` §3 (390/Update nicht in Lauf-2-JSON, 260/460 nicht im
  Browser, mobiler Shortcut/Fokus nicht separat, Mobile-Shots vor Explorer-Ready-Wait/mit Dev-Pill).
- Kontrast-Messwerte/Testergebnisse für A27/A29/A30 und bestehende Paare; i18n-Paritätstest
  (`lib/i18n/locale-parity.test.mjs` in `test:fast` grün, nur 2 vorbestehende Baseline-Fails).
- Befehlsprotokoll (Lock, Dauer, Exit-Code) für `bun run verify`, `bun run lint`, `bun run
  test:fast`, `bun run test` (jeweils `flock /tmp/omp-global-build.lock -c '…'`; keine zwei
  Builds gleichzeitig; keine `--parallel`-Werte über 2 neu einführen; die Skripte selbst bleiben
  unverändert). Ergebnisse: Typecheck Exit 0 (7 s); Lint Exit 0 (0 Errors, 64 Warnings, 64 s);
  `test:fast` Exit 1 (3613 pass/3 skip/2 fail, 254 s, 3618 Tests/429 Dateien); Coverage-Lauf
  Exit 1 (235 s, dieselben 2 Fails); Coverage-Gate Exit 1 (4888/5557 = 88,0 %, 669 ohne Test,
  4 Baseline-Verstöße in unveränderten Dateien; Details `evidence-c/README.md` §4); **Build Exit 0
  (123 s)**.
- Abnahme-Checkliste gegen `ROADMAP.md` §6 und `DESIGN.md` §12.3; offene Punkte/Abweichungen
  (A19–A30) mit Status.

**Gates (unverändert):**

| Gate | Befehl | Regel |
|---|---|---|
| Typecheck + Test-Gate | `bun run verify` (`bun run typecheck && node scripts/test-gate.mjs`) | Build-Lock, ≤ 2 Jobs |
| Lint | `bun run lint` | Build-Lock, ≤ 2 Jobs |
| Schnelle Tests | `bun run test:fast` | Build-Lock, ≤ 2 Jobs |
| Volle Tests | `bun run test` (`node scripts/test-gate.mjs`) | Build-Lock, ≤ 2 Jobs |
| Browser-Evidenz | Produktion mit Chromium/Playwright (`/tmp/omp-evidence-shots.mjs`) | kein Build; Screenshots/ARIA/Messwerte belegen |
| Build (Abschlusskontrolle) | `bun run build` (mit `UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 CARGO_BUILD_JOBS=2 NEXT_TELEMETRY_DISABLED=1`) | Build-Lock; Ergebnis: Exit 0 (123 s), `Compiled with warnings` (1 vorbestehende Warnung) |

**Build:** Ursprünglich war kein `bun run build` in diesem Redesign geplant; zur Abschlusskontrolle
wurde er im Build-Lock ausgeführt: **Exit 0, Dauer 123 s**, `Compiled with warnings` mit der
vorbestehenden Warnung `Critical dependency: the request of a dependency is an expression` in
`app/api/sessions/[id]/export/route.ts`. Kein Dev-Server aktiv, Port 30141 frei. `bun run
verify`/`test`-Skripte wurden nicht verändert; der Lead führt sie einmal am Join aus.

**Rollback auf C (wenn ein Slice zurückgerollt werden muss):** siehe §7.

---

## 4. Testtabelle (C-Erwartungen)

| Testdatei | C-Erwartung / Anpassung |
|---|---|
| `lib/panel-layout.test.mjs` | Default 320; 1440 → 22,22 %; 1366 → 23,43 %; Min/Max 260/460; Default-Summe 100; gespeicherte Werte clamped (480 → 460); 0-Guard bleibt |
| `components/AppShell.panel-resize.test.mjs` | Resize 260–460, Default 320, Doppelklick 320; Overlay/Drawer ohne Resize-Handle |
| `lib/sidebar-open.test.mjs` (neu) | Key `omp-web:sidebar-open`, Default offen, `"false"`, kaputte Werte → Default, Mobile-Gate (kein Storage-Zugriff), Storage-Fehler |
| `hooks/useSidebarMode.test.mjs` (neu) | Queries exakt §2.1; 1024×768 fixed, 1023 quer overlay, 641×900 overlay, 1080×1920 overlay, 1080×1080 overlay, 640×800 mobile, ≥1081 fixed; Toggle/Persistenz-Gate; `matchMedia`-Change |
| `components/AppShell.sidebar-mode.test.mjs` (neu) | Overlay: Sidebar 320 ab `left:72`, Backdrop links 72, z 199/200; Drawer: top 44+Safe, height `100dvh − 44 − Safe`, `min(340px,88vw)`, Backdrop top 44/left 0, Topbar 44/z 210; Focus-Trap/Return; Esc-Kette Palette→Menü→Overlay/Drawer→Agent; Schließpfade; kein Schreiben mobil |
| `components/AppShell.unit.test.mjs` | Mobile Trigger 44×44 (`:410-411,433` umstellen); Desktop 36; Topbar 48/44; Freiraum 36 bleibt |
| `components/AppRail.unit.test.mjs` | 72-px-Rail, Brand π, Titel „Neu“/„Projekte“/… Title Case (kein Uppercase-Transform), 20-px-Icons, Neu 64×64/disabled, Gruppen Arbeit/System, Statistik nur Admin, Toggle **zuletzt**, `aria-label`-Bestand, `aria-pressed`/`aria-current`, Toggle-`aria-expanded`/`aria-controls`, Fokusring-Tokens |
| `components/SessionSidebar.unit.test.mjs` | Kopf 56/Name 17, Suchbutton 36 statt Suchfeld, ein Sitzungs-Scroll ohne 40-%-Deckel und ohne eigenen Virtuoso-Scroll, Bot 44/Projekt 36-44/Session 32-44, Strips 32, Explorer immer offen/kein `saveExplorerOpen` in C, Update 32 über Running 28, alle Bestandsaktionen/Menüs |
| `components/SessionSidebar.test.mjs` | Bestehende Integration (Session-/Projekt-Menüs, Rename/Delete/Archiv) an C-Struktur/Keys; keine Suchfeld-Erwartungen mehr |
| `components/SessionSidebar.palette.test.mjs` (neu) | Suchbutton-Toggle; `⌘K`/`Ctrl+K` Input-Fokus+Select; Esc/Esc-Knopf/Außenklick schließt + Fokusrückgabe; Treffergruppen; Hook-Zustände searching/empty/truncated/error/loading; Maskierung; ↑/↓/Enter |
| `components/BotsSection.unit.test.mjs` | Kein `maxHeight:40%`; Bot-Zeile 44, Bot-Chat 26–28 Text mit 44er-Treffer; Menüs/Aktionen erhalten |
| `components/SessionSidebar.split.test.mjs` (neu) | 64/36, min 160; Splitter 5 px, `role=separator`, ARIA in % (minPct/max 85/now 64); Pointer-Drag-Clamp (minPct clamp(160/H,10 %,45 %)); Doppelklick 64 %; ↑/↓ ±4 %; kein Storage; Tooltip |
| `components/SessionSidebar.tabs.test.mjs` (neu) | Mobile `c-tabs`: `role=tablist/tab`, `aria-selected`, `aria-controls`, `data-tab`, Start `chats`; Explorer-Kopf wechselt mobil nicht; Splitter/Rail mobil aus |
| `components/FileExplorer.unit.test.mjs` | Baumzeilen 24/36 (Touch 44 via Trefferfläche); Badge 5; Explorer-Fenster-Ebenen 1300/1310/1400 unverändert; bestehende Tests grün |
| `components/FileExplorer.explorer-tab-order.test.mjs` | Tab-/Fokus-Reihenfolge in C-Sidebar/Mobile-Tabs |
| `lib/file-explorer-state.test.mjs` | Modul/Key unverändert grün; C-Sidebar nutzt ihn nicht (separater Spy-Test) |
| `lib/i18n/locale-parity.test.mjs` | Neue Keys §9.2 in `en`/`de`/`zh-CN` gleiche Reihenfolge; `sidebar.searchProjectsAndSessions` entfernt; Allowlist `appRail.groupSystem`, `sidebar.tabChats`; Platzhalter/Übersetzungen/keine leeren Werte |
| `hooks/useKeyboardShortcuts.behavior.test.mjs` | `⌘K`/`Ctrl+K`-Palette-Toggle; Esc-Schichtung (Palette vor Overlay/Drawer vor Agent); `Ctrl+Alt+N` unverändert; Agent-Stopp nicht in Inputs |
| `hooks/useSessionContentSearch.test.mjs` | Unverändert (min 2/max 100/Debounce 300) grün; Palette nutzt Hook |
| `components/OmpUpdateIndicator.unit.test.mjs` | minHeight 32; Popover 700; Text/Aktionen; im Footer-Stack über Running |
| `components/OmpUpdateIndicator.status.test.mjs` | Update-Status/Interaktion unverändert |
| `components/MobileNavGrid.unit.test.mjs` | 8 Ziele + Neu (9 Zellen), Stats nur Admin, Fokus/ARIA, Trigger 44 mobil |
| `components/MobilePwaLayout.test.mjs` | Drawer unter 44-px-Topbar, kein Rail, `min(340px,88vw)`, Topbar z 210, Backdrop top 44/left 0/z 199, 44×44-Trigger, C-Tabs statt Split |
| `components/motion/motion.test.mjs` | Neue Sidebar-Tokens in Listen; keine freien Zeiten/Kurven in C-Styles; nur transform/opacity/filter (dok. Ausnahmen); reduced motion |
| `lib/theme-tokens.test.mjs` | Neue Sidebar-Tokens in beiden Theme-Blöcken; bestehende Tokens unverändert |
| `lib/theme-contrast.test.mjs` | A27/A29/A30-Paare (Floor 4,5 Text / 3 Grafik); bestehende Paare grün; `--text-muted` auf Panel/Hover/Selected; `--danger` Panel/Hover als Grafik; Light-Label-Rail-Mix |
| `lib/ui-audit.test.mjs` | Neue Strings/ARIA/Touch-Ziele/Forbidden Styles (kein Uppercase-Transform auf Rail-Label, kein 40-%-Deckel, keine Legacy-Keys) |

**Nicht relevente/entfallende Erwartungen:** alle Assertions auf das permanente Suchfeld
(`sidebar.searchProjectsAndSessions`, `type="search"` in der Sidebar), `maxHeight: 40%`,
Explorer-`collapsed`/Collapse-Button in C, 36-px-Topbar-Trigger mobil, 16-px-Rail-Icons,
`title`-Array in `AppRail.unit.test.mjs`, `pi-web:file-explorer:open`-Aufrufe der C-Sidebar.

---

## 5. Gates und Arbeitsreihenfolge

1. **S0** (Doku) – Prüfung mit `wc -l`, `test -s`, Greps (kein Build).
2. **S1/S2** – Tokens/Motion + Layout-Vertrag; Tests `motion.test.mjs`, `theme-tokens.test.mjs`,
   `panel-layout.test.mjs`, `AppShell.panel-resize.test.mjs`.
3. **S3/S4** – Shell/Modi/Persistenz + Rail; Tests `sidebar-open.test.mjs`,
   `useSidebarMode.test.mjs`, `AppShell.sidebar-mode.test.mjs`, `AppShell.unit.test.mjs`,
   `AppRail.unit.test.mjs`.
4. **S5/S6/S7** – Sidebar/Palette/i18n, Split/Explorer/Tabs, Update; Tests gemäß §4.
5. **S8** – A11y/Kontraste/Touch/Motion rund; `theme-contrast.test.mjs`, `MobilePwaLayout.test.mjs`,
   `MobileNavGrid.unit.test.mjs`, `motion.test.mjs`.
6. **S9** – Lead: Evidenz + Gates (`verify`, `lint`, `test:fast`, `test`) im Build-Lock, ≤ 2 Jobs;
   `EVIDENCE.md`-Fortschreibung; keine zwei Builds gleichzeitig; reine Statik/Preview-Render sind
   kein Build.

**Build-Lock-Beispiel:**

```bash
flock /tmp/omp-global-build.lock -c 'CARGO_BUILD_JOBS=2 UV_THREADPOOL_SIZE=2 bun run verify'
flock /tmp/omp-global-build.lock -c 'CARGO_BUILD_JOBS=2 UV_THREADPOOL_SIZE=2 bun run lint'
flock /tmp/omp-global-build.lock -c 'CARGO_BUILD_JOBS=2 UV_THREADPOOL_SIZE=2 bun run test:fast'
flock /tmp/omp-global-build.lock -c 'CARGO_BUILD_JOBS=2 UV_THREADPOOL_SIZE=2 bun run test'
```

---

## 6. Akzeptanzmatrix A1–A15 (Richtung C)

| # | Kriterium (C) | Nachweis |
|---|---|---|
| A1 | **Navigation & Ansichten:** Rail (Desktop/Overlay) und `MobileNavGrid` (Mobil) erreichen alle bestehenden Ziele; „Neu“, Projekte, Kalender, Geplant, Skills, Newsletter, Statistik (Admin), Einstellungen, Toggle; mobil Drawer ohne Rail, Tabs `Chats \| Dateien` | `AppRail.unit.test.mjs`; `MobileNavGrid.unit.test.mjs`; `MobilePwaLayout.test.mjs`; `AppShell.sidebar-mode.test.mjs`; `svg/c-*`/Preview `dir=c` |
| A2 | **Breakpoints & Modi:** fix `(min-width:1024px) and (orientation:landscape)`, `(min-width:1081px)`; Overlay 641–1023 + Portrait 641–1080 mit Sidebar 320 ab `left:72` + Rail 72 + Backdrop; mobil ≤ 640 Drawer `min(340px,88vw)` unter 44-px-Topbar, Topbar z 210, Backdrop top 44/left 0/z 199, × 44; 1024×768 fixed, 1080×1920 overlay, 390×844 mobile | `hooks/useSidebarMode.test.mjs`; `AppShell.sidebar-mode.test.mjs`; `MobilePwaLayout.test.mjs`; `AppShell.unit.test.mjs`; CSS/Preview-Abgleich (`preview/README.md:47-49`, `preview/mock.css:1905-2062`) |
| A3 | **C-Maße:** Rail 72 (Item 72×min 64, Brand 44, Platte 64×64, Icon 20, Label 9/500); Sidebar 320/260/460; Kopf 56/Name 17; Suchbutton 36; Plate-Strips 32; Split 64/36 (min 160); Splitter 5; Update 32; Running 28; Topbar 48/44; Trigger 36 Desktop/44 mobil | `lib/panel-layout.test.mjs`; `AppShell.panel-resize.test.mjs`; `AppRail.unit.test.mjs`; `SessionSidebar.unit.test.mjs`; `SessionSidebar.split.test.mjs`; `OmpUpdateIndicator.unit.test.mjs`; `AppShell.unit.test.mjs`; `lib/theme-tokens.test.mjs`; Screenshots S9 |
| A4 | **Split-Pane & Scroll:** `.c-panes`; **ein** eigener Scroll für Content-Treffer/Bots/Projekte/Sessions/Archiv im Sitzungs-Pane (kein 40-%-Deckel); Explorer-Pane unten mit eigenem Scroll, immer offen, min 160; Long-List ohne Deckel; Footer außerhalb | `SessionSidebar.split.test.mjs`; `SessionSidebar.unit.test.mjs`; `BotsSection.unit.test.mjs`; `FileExplorer.unit.test.mjs`; `lib/ui-audit.test.mjs` (kein `maxHeight: "40%"`) |
| A5 | **Dichte & Touch:** Session 32/44, Projekt 36/44, Bot 44, Explorer 24/36 (Treffer 44), Bot-Chat 26–28 Text (Treffer 44), Palette-Input 44/48, `.p-row` 36/44, Touch-Ziele ≥ 44×44, Topbar-Trigger 44, Tabs 36 (Treffer 44) | `SessionSidebar.unit.test.mjs`; `BotsSection.unit.test.mjs`; `FileExplorer.unit.test.mjs`; `MobilePwaLayout.test.mjs`; `AppShell.unit.test.mjs`; `AppShell.sidebar-mode.test.mjs` |
| A6 | **Auswahl & Rail-Aktiv:** Rail aktiv = 10-%-Akzentmix + `--accent` (Light-Label `--text`) + 3-px-Kante + `aria-current`/`aria-pressed`; Zeilen-Auswahl = `--bg-selected` + 3-px-Kante; Hover/Fokus/Disabled/Skeleton/Unread/Running | `AppRail.unit.test.mjs`; `SessionSidebar.unit.test.mjs`; `lib/theme-contrast.test.mjs` (A27); `lib/ui-audit.test.mjs` |
| A7 | **Bestandszustände & Aktionen:** Bots (expand/Menüs/Dialoge), Projekte/Sessions (Menüs, Rename, Delete-Bestätigung, Fork, Terminal, Kopieren), Worktrees (dirty/force/switch), Projekt hinzufügen/entfernen, Archiv/Restore, Explorer-Fenster (1300/1310/1400), Workspace-Menü (4 Einträge, ohne `⌘P`), Suchpalette (7 Zustände), Update/Running, Kontextmenüs Ebene 300 | `SessionSidebar.unit.test.mjs`; `SessionSidebar.test.mjs`; `SessionSidebar.palette.test.mjs`; `BotsSection.unit.test.mjs`; `FileExplorer.*test.mjs`; `OmpUpdateIndicator.*test.mjs`; `lib/ui-audit.test.mjs` |
| A8 | **Overlay/Drawer/Fokus/Esc:** Schließen per ×/Backdrop/Esc/Auswahl; Fokusfalle und Fokus-Rückgabe an Trigger; Palette-Fokus ins Input/Rückgabe an Suchbutton; Esc-Reihenfolge Palette → Menü/Dialog → Overlay/Drawer → Agent; `aria-modal`/`role=dialog`, `aria-expanded`/`aria-controls`; `aria-controls="session-sidebar"` | `AppShell.sidebar-mode.test.mjs`; `SessionSidebar.palette.test.mjs`; `hooks/useKeyboardShortcuts.behavior.test.mjs`; `AppShell.unit.test.mjs`; manuelle Evidenz S9 |
| A9 | **Persistenz:** `omp-app-shell-panel-layout` bleibt (Prozente, 320/260/460; alte Werte bis 480 → 460; 0-Guard); neu `omp-web:sidebar-open` (`"true"`/`"false"`, Default offen, nur ≥ 641 lesen/schreiben, mobil nie schreiben); Split nicht persistiert (Default 64 %, Dblclick 64 %); `pi-web:file-explorer:open` in C ungenutzt/erhalten; Legacy-Keys weiter entfernt | `lib/panel-layout.test.mjs`; `lib/sidebar-open.test.mjs`; `AppShell.sidebar-mode.test.mjs`; `AppShell.panel-resize.test.mjs`; `SessionSidebar.split.test.mjs`; `SessionSidebar.unit.test.mjs` (Storage-Spy); `lib/file-explorer-state.test.mjs` |
| A10 | **Kontraste & A11y:** Text ≥ 4,5:1, Grafik ≥ 3:1; A27 (Light-Rail-Label `--text`), A29 (Light-Danger-Label `--text`), A30 (Meta `--text-muted`); Fokusringe sichtbar; ARIA-Namen/-Rollen §7.5; keine Farb-only-Status; Palette-Fokus/Outside-Click; Live-Regionen | `lib/theme-contrast.test.mjs`; `SessionSidebar.palette.test.mjs`; `AppShell.sidebar-mode.test.mjs`; `lib/ui-audit.test.mjs`; manuelle Tastatur-/Screenreader-Evidenz S9 |
| A11 | **Tokens & Motion:** Dark OpenScale (`#08090b`/`#121212`/`#34e3a0`), Light Noctalia (`#dcddea`/`#cfd2e4`/`#5058b1`), kein Stone-Light; `--duration-sidebar-hover/-enter/-exit` 200/300/150 ms + `--ease-instrument` in CSS-Root und `animations.ts`; bestehende Tokens unverändert; `motion.test.mjs`-Listen erweitert; keine freien Zeiten/Kurven; nur transform/opacity/filter (dok. Farb-Hover); reduced motion aus | `components/motion/motion.test.mjs`; `lib/theme-tokens.test.mjs`; `lib/theme-contrast.test.mjs`; `SessionSidebar.split.test.mjs`; grep-Audit `lib/ui-audit.test.mjs` |
| A12 | **i18n:** Alle neuen Keys §9.2 in `en`/`de`/`zh-CN` gleiche Reihenfolge; keine leeren Werte; Platzhalter gleich; Allowlist `appRail.groupSystem`, `sidebar.tabChats`; `sidebar.searchProjectsAndSessions` entfernt; sichtbare Rail-Labels Title Case; keine Kürzel-Suffixe; `aria-label`-Bestandskey | `lib/i18n/locale-parity.test.mjs`; `AppRail.unit.test.mjs`; `SessionSidebar.unit.test.mjs`; `SessionSidebar.palette.test.mjs` |
| A13 | **Keine neuen Features/Abhängigkeiten:** Palette/Splitter/Workspace-Menü nutzen bestehende Logik (`useSessionContentSearch`, bestehende Handler/Aktionen); kein neuer Endpoint; keine neuen Pakete/Lockfile-Änderungen; kein warmes Stone-Light; kein A/B-Code; Backend unverändert; `bun run build` nicht Teil des Plans | Review `git diff --stat` (Slices), `package.json`/Lockfile unverändert; `hooks/useSessionContentSearch.test.mjs` grün; `lib/ui-audit.test.mjs`; Lead-Review S9 |
| A14 | **Mock/Doku-Konsistenz:** 21 SVG-Screens (21 `@2x`-PNGs) inkl. **5 C-Motiven** (`c-1440x900`, `c-1024x768`, `c-1080x1920`, `c-390x844`, `c-light-1440x900`); 41 Shots; README/Dateikarte/States/Query-Parameter §3 aktuell; Abweichungen A19–A30 dokumentiert (Title Case vs. SVG/Mock-CSS-Uppercase, Palette-z 75, Split nicht persistiert, Explorer-Key ungenutzt, Splitter 5 px/ARIA/Klemmung, `⌘P`, Motion, 40-%-Deckel, Update-Streifen) | Dateizählung (`ls svg`, `ls png`, `ls preview/shots`), README-Abgleich, `test -s`; Lead-Review S0/S9 |
| A15 | **Keine Regression, Gates:** Bestehende Test-Suite/Typecheck/Lint grün; neue Tests decken C ab; Evidenz unter `evidence-c/`; `EVIDENCE.md` durch Lead fortgeschrieben; alle Builds/Tests im Lock mit ≤ 2 Jobs; keine zwei Builds gleichzeitig; keine Aufweichung von Test-Gates/Baselines | S9-Protokoll: `flock /tmp/omp-global-build.lock -c '… bun run verify'`, `lint`, `test:fast`, `test` mit Exit-Code 0; Evidenz-Dateien + `EVIDENCE.md`-Update |

---

## 7. Rollback (C → vorheriges Verhalten)

Der Rollback ist slice-weise möglich, ohne Datenverlust und ohne Backend-Änderung:

1. **Code-Rollback:** Commits der Slices S1–S8 zurücknehmen (Tokens/Animationen, Layout-Konstanten,
   Shell/Modi/Persistenz, Rail, Sidebar/Palette/i18n, Split/Explorer/Tabs, Update, A11y/CSS). Es
   gibt keine Backend-/Datenbank-Migration.
2. **Persistenz:**
   - `omp-app-shell-panel-layout`: bleibt kompatibel. In C gespeicherte Prozente (320/260–460)
     liegen im neuen und im alten gültigen Bereich (alter Max 480 war); beim Rollback greift die
     alte Klemme 180–480, gespeicherte 320/260/460 bleiben gültig. Umgekehrt werden alte Werte
     bis 480 beim Laden auf 460 geklemmt (`[INFERENCE]`).
   - `omp-web:sidebar-open`: neuer Key; beim Rollback kann er stehen bleiben (wird von der alten
     App ignoriert) oder entfernt werden; kein Migrationszwang.
   - `pi-web:file-explorer:open`: unverändert; nach Rollback steuert er wieder den Bottom-Explorer
     (alte Logik), sofern die C-Sidebar-Änderung zurückgenommen ist.
   - Legacy-Keys `omp-sidebar-width`/`omp-right-panel-width` bleiben entfernt (kein Rollback).
   - Split-Verhältnis: nie persistiert, daher kein Rollback nötig (Default 64 %).
3. **Doku/Design:** `docs/design/2026-12-sidebars/*` bleibt C-Dokumentation; Rollback-Status wird
   in `EVIDENCE.md` vermerkt (Lead).
4. **Sichtbare Rückwirkung:** A/B werden weiterhin nicht umgesetzt; ein Rollback stellt das
   vorherige A-ähnliche Verhalten des Codes wieder her (nicht die historische A-Spezifikation).

---

## 8. Nicht-Ziele

- Keine Umsetzung von A „Leitstand“ oder B „Ein Blatt“ (historische Vergleichsrichtungen, nicht umgesetzt); keine Mischlösungen aus A/B/C.
- Keine neuen Features (keine neue Suche/API/Shortcuts außer `⌘K`/`Ctrl+K` Toggle, keine
  Persistenz des Splits, keine Explorer-Automatik, kein neues Theme, keine neuen Ansichten).
- Keine neuen Abhängigkeiten/Pakete, keine Änderung an `package.json`/Lockfile, keine
  Backend-/Server-/DB-Änderung.
- Kein warmes Stone-Light (O2); keine Änderung der bestehenden Theme-Tokens (nur neue Sidebar-
  Tokens/Derivate gemäß §10).
- Kein Umbau von Chat, Composer, Topbar-Inhalten (Desktop), rechtem Panel, Terminal, Dialogen,
  Explorer-Fenster über die genannten Maße/Trigger hinaus.
- Kein `bun run build` in diesem Redesign; keine Änderung der Test-Gates/Baselines außer der
  fachlichen Anpassung der genannten Tests.
- Kein Commit/Push/Deploy in der Designphase; keine Produktions-Evidenz ohne die S9-Gates.

---

## 9. Risiken und Gegenmaßnahmen

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| **Esc/Agent-Konflikt** | Esc schließt Palette/Overlay nicht oder stoppt den Agenten versehentlich | Capture-Handler mit fester Reihenfolge (D9), `preventDefault`/`stopImmediatePropagation`, Tests in `useKeyboardShortcuts.behavior.test.mjs` + `AppShell.sidebar-mode.test.mjs` |
| **`motion.test.mjs`-Scan** | Neue CSS-Transitions lassen Tests scheitern (freie Zeiten/Kurven oder nicht erlaubte Eigenschaften) | Nur Tokens (`--duration-sidebar-*`, `--ease-instrument`), Listen in S1 erweitern; Ausnahmen dokumentieren; Test schon in S1 laufen lassen |
| **`AppShell.panel-resize.test.mjs`-Regex/Erwartungen** | Alte Pixel-/Prozentwerte oder Regex-Treffer schlagen fehl | S2 aktualisiert Konstanten + Tests gemeinsam; Prozentformat bleibt; 480→460-Klemme testen |
| **`matchMedia`-Stubs** | Modus-Erkennung in Tests unvollständig (nur ein Breakpoint) | `useSidebarMode.test.mjs` mit voller Matrix (§3 S3) und `change`-Events; Fallback `window.innerWidth` vermeiden |
| **`locale-parity.test.mjs`** | Neue Keys in falscher Reihenfolge/übersetzt/leer oder DE=EN nicht in Allowlist | Keys in fester Reihenfolge §9.2 in allen drei Katalogen anlegen; Allowlist `appRail.groupSystem`, `sidebar.tabChats`; Platzhalter prüfen |
| **Kontraste A27/A29/A30** | Text auf Akzentmix/Panel/Hover unter 4,5:1; Testlücken | `theme-contrast.test.mjs` erweitern (Mix-/Hex-Berechnung), Light-Label/Danger-Regeln in CSS umsetzen, `--text-muted` für Meta-Text |
| **Mobile 44-px-Tests** | `AppShell.unit.test.mjs` erwartet noch 36; Touch-Ziele in Layout-Tests | S3/S8 aktualisieren Erwartungen; 44er-Konstante zentral; Touch-Trefferflächen testbar (`::after`/Box) |
| **Palette-Fokus/Outside-Click** | Fokus bleibt im Input, Außenklick schließt zu früh (z. B. Klick auf Scrollbar/Ergebnis) | Outside-Click-Handler prüft `palette.contains(target) || searchButton.contains(target)`; Fokusrückgabe nur bei echtem Schließen; Tests in `SessionSidebar.palette.test.mjs` |
| **Splitter-Pointer in Tests** | `setPointerCapture`/`getBoundingClientRect` fehlen in jsdom | Stubs in Tests; try/catch im Handler; Clamping/ARIA direkt testen; Drag über `clientY`/rechteckiges Pane |
| **Explorer-Key/Collapse-Altlogik** | Tests oder Aufrufer erwarten `pi-web:file-explorer:open`/Collapse in der Sidebar | `SessionSidebar`-Aufrufe entfernen, `lib/file-explorer-state.ts` unverändert lassen, Spy-Test „wird in C nicht gelesen/geschrieben“; Explorer-Fenster-Tests grün |
| **Bestehende Aktionen brechen** | Umbau des Scrolls/Kopfes verliert Menüs, Rename/Delete, Worktree, Bots-Dialoge | Sektionen/Aktionsblöcke erhalten, nur in neue Struktur verschieben; Testtabelle §4 + manuelle Evidenz S9 |
| **i18n-Hardcodes** | Neue Strings nur deutsch/hartkodiert | Alle neuen Texte §9.2; `ui-audit.test.mjs`/`locale-parity.test.mjs`; `calendar.open`-Sonderfall (deutsches Kalendersystem) dokumentiert |
| **Virtuoso-Entfall / lange Listen** | Ohne Virtualisierung kann eine sehr lange Session-Liste DOM-Kosten/Darstellungszeit erhöhen | C verlangt einen gemeinsamen Scroll; `visibleCount`/„Mehr anzeigen“ begrenzt das DOM, Zeilen memoisieren/konstante Höhen; wenn die Messung das Budget reißt, neuer Entscheid A31 statt stiller Wiedereinführung eines eigenen Scrolls |
| **Mock↔Produktion-Verwechslung** | Uppercase-Labels, 15–85-%-Klemme, 4-px-Splitter, `⌘P` oder Mock-z-Indizes landen in der Produktion | A19–A30 in `DECISIONS.md`; Test-/Audit-Punkte in §4; Review-Checkliste S9 |
| **Stale Doku/Zitate** | Zahlen/Zeilen in Markdown veralten während der Umsetzung | S0-Regel: jede Änderung an Maßen/Konventionen zuerst in `DECISIONS.md`/`DESIGN.md`/`ROADMAP.md` nachführen; S9 prüft `test -s`/Greps |
| **Test-/Build-Last** | Parallele Builds oder volle Läufe verlangsamen die Maschine | Globaler Lock + ≤ 2 Jobs; nur gezielte Tests pro Slice, volle Gates einmal am Join (S9) |

---

## 10. Offene Punkte / Übergabe an den Lead

1. **S0–S9 ausgeführt (Stand 2026-12-18):** Umsetzung gemäß Slices im Arbeitsbaum (uncommittet);
   Gates-Ergebnisse in `evidence-c/README.md` §4 und `EVIDENCE.md` (Typecheck/Lint Exit 0,
   `test:fast`/Coverage Exit 1 mit nur vorbestehenden Baseline-Fails, Coverage-Gate Exit 1 mit
   4 Baseline-Verstößen in unveränderten Dateien, Build Exit 0 123 s).
2. **Evidenz:** `docs/design/2026-12-sidebars/evidence-c/` liegt vor: 13 PNG-Screenshots (9 Lauf 2,
   4 Lauf 1), `measure-run2.json`, `README.md` mit Maßen, ARIA-/Fokus-Checks, Lücken und Gates;
   `EVIDENCE.md` ist fortgeschrieben (Abschnitt „Umsetzungs-Evidenz C (2026-12-18)“). Offene
   Lücken: `evidence-c/README.md` §3.
3. **Abweichungen beobachten:** A19–A30 sind die bekannten Auflösungen. Neue Widersprüche während
   der Umsetzung werden in `DECISIONS.md` Teil 3 als A31+ mit verbindlicher Auflösung dokumentiert
   und in `DESIGN.md`/`ROADMAP.md` nachgeführt.
4. **Mock-Stand:** Uppercase-Rail-Labels in Mock-CSS/SVGs (A19) und 4-px-Splitter im Generator
   (A23) bleiben historischer Mock-Stand; die Produktion folgt `DESIGN.md` (Title Case, 5 px,
   64/36). Ein optionales Mock-Update ist nicht Teil dieses Plans.
5. **Nicht vergessen:** `pi-web:file-explorer:open` bleibt für Explorer-Fenster/Bestand
   unverändert; in der C-Sidebar wird er nicht gelesen/geschrieben (A22).
