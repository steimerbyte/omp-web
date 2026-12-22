# After-Audit Noctalia Shell Theme — 2026-12-22

**Basis:** `/home/steimerbyte/workspace/omp-web-steimerbyte`, `main` @ `b59b7a7`,
80 Dateien geändert (+1099/−1326), 1 Rename
(`components/AtelierSidebarExplorer.module.css` → `components/SidebarExplorer.module.css`),
kein Commit/Push/Deploy, 0 Backend-/API-/Auth-Dateien geändert.
**Build:** Production `.next-theme-audit`, Next.js 16.2.12 (webpack), BUILD_ID
`obvFsapx1h6ZHWOiB6eWR`; Server `next start -H 127.0.0.1 -p 30143`.
**Browser:** Chromium 1255 headless, Playwright 1.65.1; Wegwerf-`HOME`,
`PI_CODING_AGENT_DIR`, `OMP_WEB_SECRETS_FILE`; Demo `omp`.
**Artefakte:** `after/` mit 24 PNG + 7 Rohdateien (31 Dateien, 2,5 MB).

## Gates

| Gate | Exit | Dauer | Ergebnis |
|---|---|---|---|
| `git diff --check` | 0 | — | sauber |
| `bun run typecheck` | 0 | 41,36 s | keine Fehler |
| `bun run lint` | 0 | 69,98 s | 0 Errors, 245 Warnings (190 `docs/*`, 55 Quellcode; vorbestehend, 0 neue Theme-Warnung) |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun run test` | 0 | 259,94 s (Log 259,61 s) | 3707 pass / 3 skip / 0 fail / 3710 Tests in 435 Dateien; Test-Gate: 388 Quellen, 368 erreichbar, 20 Debt, 4986/5643 (88,4 %), 657 uncovered; ModelsConfig FNF 222 / FNH 204 / uncovered 18 (= Baseline), SkillsConfig 75/75/0 |
| `bun run build` | 0 | 171,39 s | Next 16.2.12 webpack, BUILD_ID `obvFsapx1h6ZHWOiB6eWR`; 1 vorbestehende Warnung `Critical dependency` in `app/api/sessions/[id]/export/route.ts`; `tsconfig.json` restored |

`bun test` benötigt entfernte `XDG_STATE_HOME`/`XDG_CONFIG_HOME` (vorbestehender,
unveränderter `lib/skill-lock`-Pfadtest). Die frühere `omp-theme`-Abweichung
zum `--bg`-Kommentar existiert in diesem Stand nicht mehr.

## Farbe, Tokens, Kontrast

- **Palette:** `/tmp/noctalia-active.json`, SHA-256
  `f7176ede69af52d91f7ab2dda5e225986de4819a19780999d31eca525ed1592b`;
  Wallpaper `laputa-robot-nature-rev19137.png`, `m3-tonal-spot`, Dark+Light.
- **Tokens:** `palette-tokens.json` = 93 Tokens/Modus; `lib/omp-theme.ts` =
  55 Farb-/Alias-Tokens/Modus (50 Farbwerte + 5 Aliase); CSS-Parität durch
  `lib/omp-theme.unit.test.mjs` und `lib/theme-tokens.test.mjs` geprüft.
- **Kontrast:** `after/contrast-final.txt`: **210 Checks** (105 dark/105 light),
  **0 Failures**; `TOTAL FAILURES: 0`.
- **Minima:** Dark `--text-dim`/`--bg-selected` **4,81**, Light
  `--danger`/`--danger-text` auf `--bg-selected` **5,01**, Light
  `--text-dim`/`--bg-selected` **5,17**; Dark/Light `--on-error` auf
  `--danger` 7,72 / 6,46; `--focus` auf `--focus-soft` 8,77 / 7,23;
  `--accent-text` auf `--accent-soft` 5,48 / 7,23; Chips 7,22–8,63 /
  7,22–9,56; A27 Label/Icon 7,74/7,74 bzw. 7,02/4,89; M3-Rollenpaare
  schlechtester Wert 7,22 (`on_tertiary_container`) bzw. 6,45 (`on_tertiary`).
- **Floors:** muted ≥6, dim ≥5 auf `--bg`/`--bg-panel`; sonst AA 4,5;
  Fokus/Icons ≥3. Alle 210 Checks PASS. Accent-Hover: Dark heller
  (0,5673→0,6801), Light dunkler (0,1118→0,0627).

## Visuelle States & Spezialprüfungen

**24/24 States** aufgezeichnet (1440×900 + 390×844 × Dark/Light × Login,
Sidebar, Projekte, Chat, Kalender, Settings); `audit.json` `ok: true`,
`generatedAt` 2026-12-22T07:22:29.894Z.

| Prüfung | Messwert | Quelle |
|---|---|---:|
| States ohne Fehler | 24/24; 0 Console-, 0 Page-, 0 HTTP-/Context-Fehler | `audit.json` |
| Token-Mismatches | 0; Dark `#16130B`/`#DCC66E`, Light `#FFF9EE`/`#6E5D0E` | `audit.json` |
| Body-Font | erste Familie `Inter` in allen 24 States; 0 Failures | `audit.json` |
| Login-Titel | 4/4 `Inter`; 4/4 Login-Views; Login-POST 4/4 HTTP 200 `ok:true` | `audit.json` |
| Dokument-Overflow | 0; `overflowPx: 0` in allen 24 States | `audit.json` |
| Sidebar-Projekte | `workspace`, `smart-hyprland-monitors`; 0 Failures; `smhd`-Literal nicht vorhanden | `audit.json` |
| Aktive Zeilen | 0 mit Akzentklammer, 0 mit sichtbarer linker Kante, 0 fehlend; Dark-Selektion `rgb(84,70,0)`, Radius 12 px | `audit.json` |
| Kalender-Wafer | 4/4 sichtbar (`data-cal-wafer="visible"`); Center-Delta 1,0 px (1440, `dx=1,dy=0`) / 1,1 px (390, `dx=1,dy=1`) | `audit.json` |
| Settings-Dialoge | 4/4 im Viewport: 1440 `1180×855` @ `(130,23)`; 390 `371×802` @ `(10,21)`; Overflow 0; Nav intern `706/1087` | `audit.json`, `touch-probe.json` |
| Wasserzeichen | Chat `::before`/`::after`: `content: none`, `backgroundImage: none` (1440 light/dark, 390 dark) | `hit-probe.json` |
| Quick-Phrase-Chip | „Find and fix …“ `44×44`, `min-width/min-height: 44px` | `hit-probe.json` |
| ICS-Input | versteckt `1×1` (Touch-Probe), Trigger `150×44` | `touch-probe.json` |

## Touch 390×844 dark

Rohe DOM-Boxen (`touch-probe.json`): login 2/5, sidebar 4/29, projects 0/18,
chat 1/25, calendar 1/59, settings 0/27 unter 44 px. `hit-probe.json` und
`hit-scan.json` ergänzen Pseudo-Flächen/Treffer.

| Element | Raw | Effektiver Hit | Bewertung |
|---|---|---|---|
| Login-Inputs | 314×42, 230.9×42 | Wrapper/Label 316×44 / 316×66.5, Klick trifft Input | Innenhöhe vorbestehend |
| `ws-name-btn` | 229×22 | `::after` 237×44, Hit-Bounds 237×40 | am Drawer-Rand 40 px hoch |
| „Bot anlegen“ | 26×26 | `::after` 44×44, Hit-Bounds 41×40 | überlappt/geclippt, <44 |
| „Aktualisieren“ | 24×24 | `::after` 44×44, Hit-Bounds 30×44 | Breite <44 |
| „Eigenen Projektpfad hinzufügen“ | 24×24 | `::after` 44×44, Hit-Bounds 40×44 | Breite <44 |
| `.markdown-code-action` (Kopieren) | 66.4×17.9 | 67×19, kein Pseudo | einziger echter sichtbarer <44-Hit, vorbestehend aus HEAD |
| Projects / Settings | alle Controls ≥44 | — | 0 Rest |
| Chat/Topbar/Composer | Buttons/Textarea ≥44 | „Senden“ 87.6×44, Textarea 210.4×44 | 0 Rest außer Kopieren |
| Kalender | Tageszellen 52.4×87, Buttons ≥44 | verstecktes ICS-Input 1×1 | 0 sichtbare Reste |

Touch-Probe-Fehler: `consoleErrors: []`, `pageErrors: []`, `httpErrors: []`.

## Bewusst belassen & Messgrenzen

- **Vorbestehend, nicht Theme-Regress:** interner Monats-Scroll mobil
  (`scrollHeight 561` vs. `clientHeight 481`, letzte Zelle Bottom 924 > 844);
  Login-Input 42 px im 44-px-Wrapper; Codeblock-Kopieren `66.4×17.9`;
  Settings-Rail intern scrollbar.
- **Sidebar-Rest:** `ws-name-btn` effektiv 40 px hoch; „Bot anlegen“ effektiv
  41×40; „Aktualisieren“ 30×44; „Eigenen Projektpfad hinzufügen“ 40×44.
- **Lücken:** nur Chromium-Headless, kein WebKit/Firefox/Realgerät; keine
  Tablet-Zwischenbreiten; 24 States (Login/Sidebar/Projekte/Chat/Kalender/
  Settings, 1440/390, Dark/Light). Kein Vorher-Baseline-Screenshotpacket.
- **Historie:** `docs/design/`-Altstände (Atelier v2, OpenScale, Sidebars)
  bleiben unverändert; neue Designentscheidung steht in
  `docs/design/2026-12-noctalia-shell.md`.
- **Deploy:** ausstehend; Nachtrag mit Prod-SHA, BUILD_ID, Backup,
  Healthcheck, Live-Checks und Rollback folgt nach dem Deploy.
