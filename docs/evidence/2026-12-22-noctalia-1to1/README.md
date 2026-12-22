# Noctalia Shell 1:1 — Evidenz (2026-12-22)

## Ziel & Stand

- **Ziel:** Item #124 — 1:1-Noctalia-Shell-Theming, CSS und Buttons in omp-web.
- **Quelle:** Noctalia-Upstream `/tmp/omp-web-noctalia-1to1/upstream/noctalia`
  @ `75033b4d2ff1c60dec51aee3301e7f4e8bd452ae`; aktive Palette
  `/tmp/noctalia-active.json` (Kopie `after/noctalia-active.json`) mit
  28 Rollen exakt plus `--nt-outline`. Dark Primary `#DCC66E`/OnPrimary
  `#3A3000`; Light Primary `#6E5D0E`/OnPrimary `#FFFFFF`; Hover Dark
  `#2C4E37`/`#C5ECCD`, Light `#C5ECCD`/`#2C4E37`.
- **Basis:** `main` @ HEAD `7d4885a3e72b264869969de9c45b1c9caea317d2`;
  Arbeitsbaum enthält alle Änderungen: 107+ Dateien in `app/`, `components/`,
  `hooks/`, `lib/` (ca. +3500/−4800), neu
  `components/projects/ProjectControls.module.css`; keine Backend-, API-,
  Auth- oder `package`-Änderungen. Kein Commit/Push in diesem
  Evidenz-Schritt.
- **Token-Vertrag:** 29 `--nt-*` pro Theme (28 Rollen + `--nt-outline`);
  `--radius-control 6px`, `--radius-panel 12px`, `--nt-radius-sm/md/lg/xl`
  3/6/9/12px; `--duration-hover`/`--nt-duration-fast 100ms`,
  `--nt-duration-normal 200ms`, slow 400ms; EaseOutCubic
  `cubic-bezier(0.333333, 1, 0.666667, 1)`; `--font-button` Adwaita Sans-first;
  Default Button 14px/400, `.os-btn-sm` 13px/16.25px; Höhen 32/38/44px
  (`.os-btn-sm`/`.os-btn`/lg); Touch 44px; Toggle 40×24, Thumb 18, Inset 3,
  Travel 16; Input 38px; Popup-Schatten `0 2px 12px rgba(0, 0, 0, 0.55)`;
  `THEME_CONFIG_VERSION 3→4`.
- **Legacy-Mapping:** gemäß PLAN: `--accent-text` Dark `#FAE287`,
  `--plate-hover ← --nt-hover`, `--focus ← secondary`, `--border` =
  OutlineVariant, `--border-strong` = Outline; `--accent-hover` bleibt
  Legacy-Testwert; `--chip-*`/`--violet` unverändert.
- **Vorher-Referenz:** `docs/evidence/2026-12-22-noctalia-theme/after/`
  (Palette-Umstellung PR #5, vor der 1:1-Button-/Typo-Migration); kein
  Laufzeit-Vorher-Screenshot.
- **PR #6 / #122+#123 erhalten:** Dots/Pills (`data-cal-color-dot`,
  `data-project-priority-pill`, `data-project-priority-dot`), `--chip-*`
  unverändert, volle 1px-Rahmen, kein `borderLeft`, Sheet
  `16px 16px 0 0`; Calendar-/Project-Tests grün.

## Quelle & Umgebung

- **Gates:** `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`, max. 2
  Jobs, `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME`.
- **Isolierter Produktionsbuild:** `OMP_WEB_DIST_DIR=.next-noctalia-1to1`,
  Next.js 16.2.12 (webpack), `BUILD_ID xVbu4enl45uVlckGnr2TC`;
  `tsconfig.json`-Includes zurückgenommen (`git diff -- tsconfig.json` leer).
- **QA-Server:** `scripts/run-next.mjs start -H 127.0.0.1 -p 30143` mit
  Wegwerf-QA-Home `/tmp/omp-web-noctalia-theme/qa-home`.
- **Browser:** Chromium 1255 headless
  `/tmp/omp-web-noctalia-theme/pw-browsers/chromium-1255/chrome-linux64/chrome`,
  Playwright 1.65.1.
- **QA-Harness:** `/tmp/omp-web-noctalia-1to1/qa/` (`button-matrix`,
  `visual-audit`, `touch-probe`, `hit-probe`); Ergebnisse in `after/`.
- **Keine Secrets/Cookies/Tokens/Passwörter** in diesem Pack.

## Gates

| Gate | Exit | Dauer | Ergebnis | Log |
|---|---:|---:|---|---|
| `bun run typecheck` | 0 | 31 s | keine Fehler | `gates/typecheck.log` |
| `bun run lint` | 0 | 76 s | `246 problems (0 errors, 246 warnings)`; 0 Errors, 246 Warnungen (Vorpack 245; +1 nicht blockierend, Lint Exit 0) | `gates/lint.log` |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun scripts/test-gate.mjs` | 0 | 244 s | **3714 pass / 0 fail / 3 skip**, 3717 Tests in 435 Dateien; Coverage-Gate: 388 Quellen, 368 erreichbar, 20 Debt, 4955/5515 Funktionen (89,8 %), 0 Gate-Verstöße | `gates/test-gate.log` |
| `OMP_WEB_DIST_DIR=.next-noctalia-1to1 bun run build` | 0 | 146 s | Next.js 16.2.12 (webpack), `BUILD_ID xVbu4enl45uVlckGnr2TC`; `tsconfig.json`-Includes zurückgenommen | `gates/build.log` |

Alle Gates liefen unter `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`
und maximal 2 Jobs.

## QA-Ergebnisse

- **Button-Matrix (7 Varianten × 6 Zustände + Größen + aria/Fokus/Touch):**
  **244 Messungen**, **4 Läufe** (1440×900 / 390×844 × Dark/Light),
  **4 Screenshots**, **0 failures**, Exit 0. Dateien:
  `after/button-matrix.json`,
  `after/button-matrix-{1440,390}-{dark,light}.png`.
- **Visual Audit:** **24 States** (1440×900 / 390×844 × Dark/Light ×
  `login`, `sidebar`, `projects`, `chat`, `calendar`, `settings`);
  `ok: true`, **0 Context-/Token-/`sharedToken`-Mismatches**, **0 Console-/
  Page-/HTTP-Fehler**, Exit 0. Dateien: `after/audit.json` und
  `after/{1440,390}-{dark,light}-{login,sidebar,projects,chat,calendar,settings}.png`
  (24 PNG).
- **Touch-Probe 390×844 Dark:** `under44` **0** (Login-Inputs im 316×44-Wrapper;
  verstecktes ICS-Input 0×0 ausgeschlossen), Exit 0; `after/touch-probe.json`.
- **Hit-Probe:** keine auffälligen Buttons; Sidebar `wsName` 229×44,
  `botCreate`/`refresh`/`addProjectPath` je 44×44, `pseudoAfter:none`;
  Chat `fixChip` 44×44, `codeCopy` 72.6×44; Login-Wrapper 316×44;
  Watermark 3/3 ohne Pseudo-Inhalt; ICS-Input `hiddenOrTriggered:true`;
  Exit 0; `after/hit-probe.json`.

## Artefakte

- **`after/` — 33 Dateien, 3.342.765 B (ca. 3,34 MB):**
  - 28 PNG: 24 Visual-Audit-Shots
    `{1440,390}-{dark,light}-{login,sidebar,projects,chat,calendar,settings}.png`
    plus 4 Matrix-Shots
    `button-matrix-{1440,390}-{dark,light}.png`;
  - 5 JSON: `button-matrix.json`, `audit.json`, `touch-probe.json`,
    `hit-probe.json`, `noctalia-active.json`.
- **`gates/` — 4 Dateien, 92.792 B:**
  - `typecheck.log` ← `qa/typecheck-final.log`;
  - `lint.log` ← `qa/lint-final.log`;
  - `test-gate.log` ← `qa/test-full-final.log`;
  - `build.log` ← `qa/build-final.log`.
- **Pack gesamt:** 39 Dateien (`after/` 33 + `gates/` 4 + `README.md` +
  `AUDIT.md`); Verzeichnisse 755, Dateien 644. Keine anderen Repo-Dateien
  durch diesen Evidenz-Pack geändert.

## Reproduktion

Gates (jeweils unter globalem Build-Lock, `taskset -c 5,6`, max. 2 Jobs):

```bash
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun run typecheck'
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun run lint'
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun scripts/test-gate.mjs'
flock /tmp/omp-global-build.lock -c 'taskset -c 5,6 env -u XDG_STATE_HOME -u XDG_CONFIG_HOME OMP_WEB_DIST_DIR=.next-noctalia-1to1 bun run build'
```

Nach dem Build `tsconfig.json`-Includes zurücknehmen und mit
`git diff -- tsconfig.json` prüfen. QA-Server mit Wegwerf-Home starten:

```bash
scripts/run-next.mjs start -H 127.0.0.1 -p 30143
```

Die vier QA-Skripte aus `/tmp/omp-web-noctalia-1to1/qa/` (Button-Matrix,
Visual-Audit, Touch-Probe, Hit-Probe) mit Chromium 1255/Playwright 1.65.1
gegen `http://127.0.0.1:30143` ausführen; finale JSONs und PNGs entsprechen
`after/`. Vorher-Vergleich: `docs/evidence/2026-12-22-noctalia-theme/after/`.

## PUSH-Hinweis

Dieser Pack dokumentiert den Arbeitsbaum auf Basis-HEAD
`7d4885a3e72b264869969de9c45b1c9caea317d2`; für den Evidenz-Pack wurden
kein Commit/Push und kein Build ausgeführt. Ein Commit/Push der
Implementierungsänderungen inklusive dieses neuen Ordners steht aus. Die
Live-Deploy-/Verifikationskette für `https://omp.steimercloud.xyz` erfolgt
nach Commit/Push und wird separat belegt (nicht Teil dieses Packs).
