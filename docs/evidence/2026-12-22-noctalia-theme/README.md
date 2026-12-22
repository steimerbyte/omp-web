# Noctalia Shell Theme — Evidenz (2026-12-22)

## Ziel & Stand

- **Ziel:** Umstellung der omp-web-Shell auf die aktive Noctalia-Palette
  (`m3-tonal-spot`, Dark `#16130B`/Gold `#DCC66E`, Light `#FFF9EE`/Gold `#6E5D0E`),
  inklusive Typografie, Radien, Motion, Komponenten-Entgiftung und Token-Parität.
  Designentscheidung: [`docs/design/2026-12-noctalia-shell.md`](../../design/2026-12-noctalia-shell.md).
- **Basis:** `main` @ HEAD `b59b7a7`; Arbeitsbaum 80 Dateien geändert
  (+1099/−1326), inkl. Rename `components/AtelierSidebarExplorer.module.css` →
  `components/SidebarExplorer.module.css` (R100 im Index, 18/12-Zeilen-Diff im
  Worktree). PR [#5](https://github.com/steimerbyte/omp-web/pull/5)
  (`feat/noctalia-shell-theme`) gemergt am 2026-12-22T07:30:44Z, Commit
  `e3a4f5f7dac880aac654d25240ddb1f665e300a6`, Merge-Commit/Deploy-SHA
  `68ffdcac507348e5ca8c5862e63b1fda3df234b5` (115 Dateien, +10292/−1364 inkl.
  Doku/Evidenz); Deploy siehe unten. Keine Backend-/API-/Auth-Datei
  geändert; Defaults `titanium`/`light` tragen Noctalia, Aliase
  `noctalia`/`noctalia-light` zeigen auf dieselben Paletten.
- **Aktive Palette:** `/tmp/noctalia-active.json`, SHA-256
  `f7176ede69af52d91f7ab2dda5e225986de4819a19780999d31eca525ed1592b`
  (Kopie in `after/noctalia-active.json`); Quelle: Wallpaper
  `laputa-robot-nature-rev19137.png`, `noctalia theme … --scheme m3-tonal-spot
  --both`. Ältere `/tmp/noctalia-palette.json`/`noctalia-gen.json` sind stale
  und wurden nicht verwendet.
- **Produktionsbuild:** `bun run build` (Next.js 16.2.12, webpack) nach
  `.next-theme-audit`, BUILD_ID `obvFsapx1h6ZHWOiB6eWR`; `tsconfig.json`-Includes
  zurückgenommen. Server `next start -H 127.0.0.1 -p 30143`.
- **Browser/Umgebung:** Chromium 1255 headless (Playwright 1.65.1,
  `/tmp/omp-web-noctalia-theme/pw-browsers/chromium-1255/chrome-linux64/chrome`),
  Wegwerf-`HOME`/`PI_CODING_AGENT_DIR`/`OMP_WEB_SECRETS_FILE`, Demo-Konto `omp`,
  Login per `POST /api/web-access/login` (4/4 Male HTTP 200, `ok: true`).
  Lokal existiert kein `smhd`-Repo; stattdessen wurde der Ersatzpfad
  `/home/steimerbyte/workspace/smart-hyprland-monitors` geseedet.
- **Artefakte:** `after/` enthält 24 PNG (2 Viewports × 2 Themes × 6 Views),
  `audit.json`, `touch-probe.json`, `hit-probe.json`, `hit-scan.json`,
  `contrast-final.txt`, `palette-tokens.json`, `noctalia-active.json`
  (31 Dateien, 2,5 MB).

## Gates

| Gate | Exit | Dauer | Ergebnis |
|---|---|---|---|
| `git diff --check` | 0 | — | keine Whitespace-Fehler |
| `bun run typecheck` | 0 | 41,36 s | `tsc --noEmit`, keine Fehler |
| `bun run lint` | 0 | 69,98 s | 0 Errors, 245 Warnings (190 in `docs/*`, 55 Quellcode: app 10, bin 1, components 23, hooks 3, instrumentation 1, lib 16, scripts 1; vorbestehend, keine neue Theme-Warnung) |
| `env -u XDG_STATE_HOME -u XDG_CONFIG_HOME bun run test` | 0 | 259,94 s (Bun-Log 259,61 s) | 3707 pass, 3 skip, 0 fail, 3710 Tests / 435 Dateien; Test-Gate bestanden: 388 Quellen, 368 erreichbar, 20 Debt, 4986/5643 Funktionen (88,4 %), 657 ohne Test; ModelsConfig FNF 222 / FNH 204 / uncovered 18 (= Baseline), SkillsConfig 75/75/0 |
| `bun run build` | 0 | 171,39 s | Next.js 16.2.12 (webpack), BUILD_ID `obvFsapx1h6ZHWOiB6eWR`; 1 vorbestehende Warnung `Critical dependency` in `app/api/sessions/[id]/export/route.ts`; `tsconfig.json` sauber |

Hinweis: `bun test` läuft nur mit entfernten `XDG_STATE_HOME`/`XDG_CONFIG_HOME`;
sonst schlägt der vorbestehende, unveränderte `lib/skill-lock`-Test am
XDG-Pfad fehl. Die frühere bekannte `omp-theme.unit.test.mjs`-Abweichung
(`--bg`-Kommentar) ist in diesem Stand nicht mehr vorhanden.

## Farben, Tokens & Kontrast

- **Token-Umfang:** `palette-tokens.json` hat 93 Tokens pro Modus; davon sind
  55 Farb-/Alias-Tokens pro Modus in `lib/omp-theme.ts` hinterlegt
  (`NOCTALIA_DARK_VARIABLES`/`NOCTALIA_LIGHT_VARIABLES`: 50 Farbwerte + 5
  Aliase `--mark-cross`, `--mark-tick`, `--plate`, `--plate-ink`,
  `--plate-hover`), deckungsgleich mit `app/globals.css` (durch
  `lib/omp-theme.unit.test.mjs`/`lib/theme-tokens.test.mjs` erzwungen).
- **Kontrast (`after/contrast-final.txt`):** **210 Checks** (105 dark/105 light),
  **0 Failures**; Floors: muted ≥6:1, dim ≥5:1 auf `bg`/`panel`, sonst AA 4,5:1
  (Fokus/Icons ≥3:1).

| Prüfpunkt | Dark | Light |
|---|---|---|
| `--text` auf `--bg` / `--bg-panel` | 14,39 / 12,77 | 16,41 / 14,76 |
| `--text-muted` auf `--bg` / `--bg-panel` (Floor 6) | 10,89 / 9,66 | 8,87 / 7,98 |
| `--text-dim` auf `--bg` / `--bg-panel` (Floor 5) | 7,27 / 6,45 | 6,35 / 5,71 |
| Minimum `--text-dim` auf `--bg-selected` | **4,81** | **5,17** |
| `--danger`/`--danger-text` auf `--bg-selected` | 7,22 | **5,01** |
| `--on-error` auf `--danger` | 7,72 | 6,46 |
| `--accent-text` auf `--accent-soft` | 5,48 | 7,23 |
| `--focus` auf `--focus-soft` (Floor 3) | 8,77 | 7,23 |
| Chips Ink auf Bg (5 Familien) | 7,22–8,63 | 7,22–9,56 |
| A27 aktive Rail (Label / Icon) | 7,74 / 7,74 | 7,02 / 4,89 |
| M3-Rollenpaare (schlechtester Wert) | 7,22 (`on_tertiary_container`) | 6,45 (`on_tertiary`) |
| Accent-Hover-Luminanz | 0,5673 → 0,6801 (heller) | 0,1118 → 0,0627 (dunkler) |

## Visuelle Prüfung (24 States)

- **Umfang:** 1440×900 und 390×844, jeweils Dark + Light, Views `login`,
  `sidebar`, `projects`, `chat`, `calendar`, `settings`; 24 PNG in `after/`
  (`{viewport}-{theme}-{view}.png`), `audit.json` `generatedAt`
  2026-12-22T07:22:29.894Z, `ok: true`.
- **Audit-Ergebnis:** 24/24 States ohne Fehler; 0 Console-, 0 Page-, 0
  Context-/HTTP-Fehler; 0 `documentOverflow` (alle 24 `overflowPx: 0`);
  0 Token-Mismatches (`bg`/`accent` in allen 24 States erwartet: dark
  `#16130B`/`#DCC66E`, light `#FFF9EE`/`#6E5D0E`); 0 `bodyFont`-Failures
  (erste Familie überall `Inter`); 0 Sidebar-Projekt-Failures; 0
  `activeRowsWithAccentBracket`; 0 `activeRowsWithAnyLeftBorder`; 0 fehlende
  aktive Zeilen; 0 Kalender-Wafer-Failures; 4/4 Login-Views vorhanden und
  4/4 Titel in `Inter`.
- **Sidebar/Selektion:** Projektzeilen `workspace` und
  `smart-hyprland-monitors` vorhanden; Selektion ist tonal (Dark
  `background rgb(84,70,0)` = `#544600`, `border-radius: 12px`, kein
  `border-left`, kein `::before`-Inhalt).
- **Kalender-Wafer:** 4/4 sichtbar (`waferVisible: true`,
  `data-cal-wafer="visible"`); Center-Delta **1,0 px** (1440: `dx=1, dy=0`
  gerundet) bzw. **1,1 px** (390: `dx=1, dy=1` gerundet) zwischen
  `[data-cal-today="true"]` und `.cal-wafer`.
- **Settings:** Dialoge in allen 4 Settings-States im Viewport: 1440
  `1180×855` @ `(130, 23)`, Bottom 878; 390 `371×802` @ `(10, 21)`, Bottom
  823; kein Dialog-Overflow (`scrollWidth == clientWidth`,
  `scrollHeight == clientHeight`); die Rail scrollt intern (`nav`
  `706/1087`).
- **Wasserzeichen & Chips:** `hit-probe.json` misst am Chat `::before`/`::after`
  `content: "none"` und `backgroundImage: "none"` (1440 light/dark, 390 dark)
  – kein π-/Icon-Wasserzeichen mehr. Quick-Phrase-Chip „Find and fix …“ ist
  `44×44` (`min-width/min-height: 44px`).

## Touch-Ziele 390×844 dark

Rohe DOM-Boxen aus `touch-probe.json`; effektive Trefferflächen aus
`hit-probe.json`/`hit-scan.json` (Pseudo-Elemente + `elementFromPoint`).
Die Probe selbst meldet keine Console-/Page-/HTTP-Fehler.

| View | Controls | Raw <44 | Befund |
|---|---:|---:|---|
| login | 5 | 2 | Inputs `314×42` und `230.9×42`; Wrapper/Label `316×44` bzw. `316×66.5`, Hit an der Unterkante trifft Input. „Anmelden“ `316×44`, „Passwort anzeigen“ `83.1×44`. |
| sidebar | 29 | 4 | `ws-name-btn` `229×22` (Pseudo `237×44`, effektiv `237×40` am Drawer-Rand); „Bot anlegen“ `26×26` (Pseudo `44×44`, effektiv `41×40`); „Aktualisieren“ `24×24` (effektiv `30×44`); „Eigenen Projektpfad hinzufügen“ `24×24` (effektiv `40×44`). Topbar 7/0, Sessionzeilen `315×44`. |
| projects | 18 | 0 | alle ≥44; Filter/Buttons `≥44`, „Projekt löschen“ `44×44`, Suchfeld `220×44`. |
| chat | 25 | 1 | Code-Kopieren `66.4×17.9` (kein Pseudo, Hit `67×19`) – einziger echter sichtbarer <44-Hit, vorbestehend aus HEAD (nur Radius geändert); Composer-Textarea `210.4×44`, „Senden“ `87.6×44`, Quick-Phrase-Chips `44×44`. |
| calendar | 59 | 1 | verstecktes ICS-Input `1×1` (Trigger „ICS importieren“ `150×44`); alle sichtbaren Buttons ≥44, Tageszellen `52.4×87`. |
| settings | 27 | 0 | alle Controls ≥44; Dialog `371×802` im Viewport, Nav intern scrollbar (`706/1087`). |

**Hit-Scan (effektive Fläche):**

| Element | Raw | Hit-Bounds | Abdeckung |
|---|---|---|---|
| `ws-name-btn` | 229×22 | 237×40 | 1,00 |
| „Bot anlegen“ | 26×26 | 41×40 | 1,00 |
| „Aktualisieren“ | 24×24 | 30×44 | 1,00 |
| „Eigenen Projektpfad hinzufügen“ | 24×24 | 40×44 | 1,00 |
| `.markdown-code-action` (Kopieren) | 66.4×17.9 | 67×19 | 0,94 |

## Bewusst belassen / Grenzen

- Layout, IA und Abläufe sind unverändert; nur Farben/Typografie/Radien/Motion/
  Komponenten-Optik wurden umgestellt.
- Mobile Monatsansicht hat weiterhin internen Scroll (gemessen: `scrollHeight
  561` vs. `clientHeight 481`, letzte Zelle Bottom 924 > Viewport 844) – bereits
  in HEAD so, kein Theme-Regress.
- Login-Inputs bleiben innen 42 px hoch im 44-px-Wrapper/Label – bereits in HEAD.
- Codeblock-Kopieren ist vorbestehend `<44` und wurde nicht vergrößert; die
  Sidebar-Pseudotreffer sind gemessen, aber nicht alle erreichen 44 px
  (`ws-name` 40 hoch, „Bot anlegen“ 41×40).
- Messgrenzen: nur Chromium-Headless; kein WebKit/Firefox/Realgerät; keine
  Tablet-/Zwischenbreiten; 24 States decken Login, Sidebar, Projekte, Chat,
  Kalender und Settings in Dark/Light ab.
- Historische Design-Dokumente unter `docs/design/` (u. a. Atelier v2,
  OpenScale, Sidebars) beschreiben verworfene Richtungen und bleiben als
  Historie unverändert.

## Deploy (Produktion)

**Ziel:** agent-pc LXC 101, `/home/pi/omp-web`, Deploy am 2026-12-22
(Build 07:33–07:34 UTC).

| Punkt | Gemessen |
|---|---|
| Checkout | Detached HEAD `68ffdcac507348e5ca8c5862e63b1fda3df234b5`, `git status` leer |
| BUILD_ID | neu `VgduXB0g8EfhOmzOggbul` (alt `cRuqfyUM2Wtw5c6P8NWwF`) |
| Build | Exit 0, 83 s, `taskset -c 5,6`, `UV_THREADPOOL_SIZE=2`, `CARGO_BUILD_JOBS=2`, `RAYON_NUM_THREADS=2`, unter `/tmp/omp-global-build.lock`; `tsconfig.json` danach sauber |
| Bundle | 64.228.975 B, SHA-256 `4917a576b5a13cab0cd6fb6a3fae189fabc53efe414fa0b662d104f8cb6d72b0` (`365e78f5..68ffdcac`, Prereq erfüllt) |

**Service & Healthcheck:**

| Punkt | Gemessen |
|---|---|
| Service | `omp-web.service` active (MainPID 54400 seit 07:34:06 UTC) |
| Timer | `omp-web-healthcheck.timer` active; nächster Lauf 07:44:58 UTC |
| Healthcheck Timer-Start | 07:34:06–07:34:21 transient `curl exit=7`/Exit 1 während Service-Start |
| Manueller Rerun | 07:34:58 `ExecMainStatus=0`/`Result=success` |
| Timer-Lauf | 07:39:58 `ExecMainStatus=0`/`Result=success` |
| Journal | keine Errors; nur vorbestehende `[secrets] 2 secret(s) are inherited ... BRAVE_API_KEY, PARALLEL_API_KEY`-Warnung 07:34:06 |

**Live extern (ohne Auth):**

| Prüfung | Ergebnis |
|---|---|
| `https://omp.steimercloud.xyz/` | 302 `/login`, TLS verify 0 |
| `https://omp.steimercloud.xyz/login` | 200, TLS verify 0 |
| `http://omp.steimercloud.xyz/login` | 301 https |
| HEAD `/login` | HTTP/2 200 (`openresty`) |
| Login-HTML | 12.962 B, SHA-256 `46ebf1789c877332ffb095a8e88d7d62e6dad29c3be9af4de0cb49b2363eee34`; `#16130B`=4, `#FFF9EE`=4, Inter=2; atelier/`#FAF6EE`/P052=0 |
| CSS `/_next/static/css/d7c4ff9865a512d3.css` | 123.871 B, SHA-256 `b92a620f4cfd58d4e4421ffc66a8a9b070730bd92e7527bbee8f09e83ba6eda4`; 3 Dateien gesamt 154.960 B; aggregiert `#16130B`=2, `#FFF9EE`=2, `#6E5D0E`=3, `#DCC66E`=4, `--radius-panel:16px`, `--dither-dot:none`, Inter=63; atelier/`#FAF6EE`/P052=0 |

**Authentifiziert:** gültige App-Session `steimerbyte`, Cookie-Jar 0600 danach
gelöscht; `/etc/omp-web.env` enthält kein `OMP_WEB_PASSWORD`, Prod nutzt
Stored-Digest `/home/pi/.omp/agent/omp-web-auth.json`.

- `GET /` 200 mit `#16130B`=4/`#FFF9EE`=4; `/api/whoami` 200 `isAdmin=true`;
  `/api/sessions` 200 = 506 aktiv + 3 archiviert über 11 Roots;
  `/api/projects` 200 = 5 Karten.
- Session-Dateien 1168 `.jsonl` vorher = 1168 nachher. Projektregistry-SHA
  `f0cea8d3…` → `d09f4566…` (mtime 07:37:51, 2229 B) durch
  Größen-Cache-Update des GET `/api/projects` (5 Projekte/5 Prioritäten
  unverändert).

**Backup & Rollback:** altes `.next` nach
`/home/pi/omp-web-next-prev-365e78f5` (enthält BUILD_ID
`cRuqfyUM2Wtw5c6P8NWwF`). Rollback ohne Rebuild:

```bash
systemctl stop omp-web-healthcheck.timer omp-web.service && mv /home/pi/omp-web/.next /tmp/omp-failed-next-68ffdca && mv /home/pi/omp-web-next-prev-365e78f5 /home/pi/omp-web/.next && git -C /home/pi/omp-web checkout --detach 365e78f5016ad6ca445434337b025019afea8d1e && systemctl start omp-web.service omp-web-healthcheck.timer
```

Aufräumen: Bundles/Cookies/Temp-Branch entfernt; Backup behalten.

**Hinweis:** Bestehende Domain/Proxy-Konfiguration (NPM/DNS) unverändert, nur
App-Build/Checkout auf vorhandenem Host aktualisiert; Zertifikat/TLS extern
verifiziert.
