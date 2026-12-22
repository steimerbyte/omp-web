# After-Audit Noctalia Shell 1:1 — 2026-12-22

**Basis:** `/home/steimerbyte/workspace/omp-web-steimerbyte`, `main` @ HEAD
`7d4885a3e72b264869969de9c45b1c9caea317d2`; Arbeitsbaum enthält alle
Änderungen: 107+ Dateien in `app/`, `components/`, `hooks/`, `lib/`
(ca. +3500/−4800), neu `components/projects/ProjectControls.module.css`;
keine Backend-/API-/Auth-/`package`-Änderungen; kein Commit/Push in diesem
Evidenz-Schritt.
**Vorher-Referenz:** `docs/evidence/2026-12-22-noctalia-theme/after/`
(Palette-Umstellung PR #5, vor der 1:1-Button-/Typo-Migration); kein
Laufzeit-Vorher-Screenshot.
**Build/QA:** isolierter Produktionsbuild `.next-noctalia-1to1`, Next.js
16.2.12 (webpack), `BUILD_ID xVbu4enl45uVlckGnr2TC`, 146 s; Server
`scripts/run-next.mjs start -H 127.0.0.1 -p 30143`; Chromium 1255
(`/tmp/omp-web-noctalia-theme/pw-browsers/chromium-1255/chrome-linux64/chrome`),
Playwright 1.65.1; QA-Harness `/tmp/omp-web-noctalia-1to1/qa/`;
QA-Home `/tmp/omp-web-noctalia-theme/qa-home`.
**Artefakte:** `after/` 33 Dateien (28 PNG, 5 JSON), `gates/` 4 Logs;
Pack gesamt 39 Dateien.

## Gates

| Gate | Exit | Dauer | Ergebnis |
|---|---:|---:|---|
| `bun run typecheck` | 0 | 31 s | keine Fehler |
| `bun run lint` | 0 | 76 s | `246 problems (0 errors, 246 warnings)`; 0 Errors, 246 Warnungen (Vorpack 245; +1 nicht blockierend, Lint Exit 0) |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun scripts/test-gate.mjs` | 0 | 244 s | 3714 pass / 0 fail / 3 skip; 3717 Tests in 435 Dateien; Coverage-Gate: 388 Quellen, 368 erreichbar, 20 Debt, 4955/5515 Funktionen (89,8 %), 0 Gate-Verstöße |
| `OMP_WEB_DIST_DIR=.next-noctalia-1to1 bun run build` | 0 | 146 s | Next.js 16.2.12 webpack, `BUILD_ID xVbu4enl45uVlckGnr2TC`; `tsconfig.json`-Includes zurückgenommen (`git diff -- tsconfig.json` leer) |

Alle Gates unter `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`, max.
2 Jobs, `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME`.

## Vorher → Nachher

| Bereich | Vorher (Basis `7d4885a3` / PR #5) | Nachher (Arbeitsbaum) |
|---|---|---|
| **Tokens/Palette** | Palette-Umstellung PR #5 (`2026-12-22-noctalia-theme/after/`), Legacy-Token-Satz | **29 `--nt-*` pro Theme** (28 Rollen exakt + `--nt-outline`); aktive Palette `/tmp/noctalia-active.json`, Kopie `after/noctalia-active.json`: Dark Primary `#DCC66E`/OnPrimary `#3A3000`, Light Primary `#6E5D0E`/OnPrimary `#FFFFFF`; Hover Dark `#2C4E37`/`#C5ECCD`, Light `#C5ECCD`/`#2C4E37` |
| **Legacy-/Theme-Vertrag** | `THEME_CONFIG_VERSION 3` | `THEME_CONFIG_VERSION 3→4`; Legacy-Mapping gemäß PLAN: `--accent-text` Dark `#FAE287`, `--plate-hover ← --nt-hover`, `--focus ← secondary`, `--border` = OutlineVariant, `--border-strong` = Outline; `--accent-hover` bleibt Legacy-Testwert; `--chip-*`/`--violet` unverändert |
| **Radien** | `--radius-control 12px`, `--radius-panel 16px`; 999er-Radien-Reste in Globals | `--radius-control 6px`, `--radius-panel 12px`; `--nt-radius-sm/md/lg/xl` 3/6/9/12px; 999er-Radien-Reste bereinigt |
| **Motion** | `--duration-hover` 120ms; `--ease-standard: cubic-bezier(0.2, 0, 0, 1)` (HEAD) | `--duration-hover`/`--nt-duration-fast 100ms`, `--nt-duration-normal 200ms`, slow 400ms; EaseOutCubic `cubic-bezier(0.333333, 1, 0.666667, 1)`; Button-Transition 100ms |
| **Typografie** | sichtbare Legacy-Typo in Buttons: Quick Phrases, Kalender-Toolbar, Login „Anzeigen“, Settings „Close settings“, Models „+ Anbieter hinzufügen“ | Legacy-Typo entfernt; `--font-button` Adwaita Sans-first; Default Button 14px/400, `.os-btn-sm` 13px/16.25px |
| **Buttons** | Legacy-Button-Mix/Overrides | `.os-btn`-Vertrag: 7 Varianten × 6 Zustände + Größen + aria/Fokus/Touch; Höhen `.os-btn-sm` 32px, `.os-btn` 38px, lg 44px; Touch 44px; Matrix 244 Messungen, 4 Läufe, 0 failures |
| **Controls** | kompakte Legacy-Controls/Overrides | Toggle 40×24, Thumb 18, Inset 3, Travel 16; Input 38px; Popup-Schatten `0 2px 12px rgba(0, 0, 0, 0.55)`; Touch 44px; Globals-Reste bereinigt: toter `.file-viewer-icon-button`, `.mermaid-zoom-stepper`/`.markdown-code-action`-Overrides, 999er-Radien, 3px-Focus-Glow |

## QA-Ergebnis (final)

| Prüfung | Ergebnis | Artefakt |
|---|---|---|
| Button-Matrix | 7 Varianten × 6 Zustände + Größen + aria/Fokus/Touch; **244 Messungen**, **4 Läufe** (1440×900/390×844 × Dark/Light), **4 Screenshots**, **0 failures**, Exit 0 | `after/button-matrix.json`, `after/button-matrix-{1440,390}-{dark,light}.png` |
| Visual Audit | **24 States** (2 Viewports × 2 Themes × 6 Views `login`,`sidebar`,`projects`,`chat`,`calendar`,`settings`); `ok:true`; **0** Context-/Token-/`sharedToken`-Mismatches; **0** Console-/Page-/HTTP-Fehler; Exit 0 | `after/audit.json`, 24 Shots `after/{1440,390}-{dark,light}-{login,sidebar,projects,chat,calendar,settings}.png` |
| Touch-Probe 390×844 Dark | `under44` **0** (Login-Inputs im 316×44-Wrapper; verstecktes ICS-Input 0×0 ausgeschlossen); Exit 0 | `after/touch-probe.json` |
| Hit-Probe | keine auffälligen Buttons; Sidebar `wsName` 229×44, `botCreate`/`refresh`/`addProjectPath` je 44×44, `pseudoAfter:none`; Chat `fixChip` 44×44, `codeCopy` 72.6×44; Login-Wrapper 316×44; Watermark 3/3 ohne Pseudo-Inhalt; ICS-Input `hiddenOrTriggered:true`; Exit 0 | `after/hit-probe.json` |

## QA-Deltas (Erstlauf → final)

| Befund | Erstlauf | Final / Auflösung |
|---|---|---|
| Button-Matrix SM-Erwartung | **8 Fehler**, nur SM-Erwartung 14 vs. geplant 13px/16.25px | Harness auf PLAN §2.2 angepasst; danach **0 failures** (244 Messungen, 4 Läufe) |
| Touch 390×844 | **7 Under-44**: Login-Inneninputs im 44er-Wrapper + Hidden-ICS = Messartefakt; Sidebar 4 echte: `ws-name` 229×22, Bot `26×46`, Refresh/Projektpfad je 24×24 mit 42px-Pseudo | Echte 44er-Buttons umgesetzt; Login-Inputs im 316×44-Wrapper, Hidden-ICS 0×0 ausgeschlossen, Sidebar `wsName` 229×44, `botCreate`/`refresh`/`addProjectPath` je 44×44, `pseudoAfter:none`; **under44 0** |
| Sichtbare Legacy-Typo | Quick Phrases, Kalender-Toolbar, Login „Anzeigen“, Settings „Close settings“, Models „+ Anbieter hinzufügen“ | entfernt; Button-Typo gemäß Vertrag (14px/400 bzw. `.os-btn-sm` 13px/16.25px) |
| Globals-Reste | toter `.file-viewer-icon-button`, `.mermaid-zoom-stepper`/`.markdown-code-action`-Overrides, 999er-Radien, 3px-Focus-Glow | bereinigt |
| Visual-Audit-Ease-Vergleich | führende Null nicht normalisiert (`.333333` vs. `0.333333`; numerisch identisch) | Harness gefixt; `sharedTokenMismatches 0`, 0 Context-/Token-Mismatches, 24 States `ok:true` |

## PR #6 / #122+#123 erhalten

- Dots/Pills: `data-cal-color-dot`, `data-project-priority-pill`,
  `data-project-priority-dot`; `--chip-*` unverändert.
- Volle 1px-Rahmen, kein `borderLeft`, Sheet `16px 16px 0 0`.
- Calendar-/Project-Tests grün (im 3714-pass-/0-fail-Lauf enthalten).

## Abgrenzung & offene Punkte

- **Lint:** 246 Warnungen, 0 Errors; gegenüber Vorpack 245 eine zusätzliche Warnung, Gate nicht blockierend.
- **Vorher-Basis:** kein Laufzeit-Vorher-Screenshot; Vorher-Bezug ist
  `docs/evidence/2026-12-22-noctalia-theme/after/` (PR #5 vor der
  1:1-Button-/Typo-Migration).
- **Live:** Deploy und Verifikation von `https://omp.steimercloud.xyz`
  erfolgen nach Commit/Push und werden separat belegt; nicht Teil dieses
  Packs.
- **Umfang:** keine Backend-/API-/Auth-/`package`-Änderungen; nur der neue
  Ordner `docs/evidence/2026-12-22-noctalia-1to1/` wurde durch diesen
  Evidenz-Pack angelegt; keine Secrets/Cookies/Tokens/Passwörter.
