# Produktions-Verifikation Item #114 (Atelier v2) — PASS

Stand: 2026-12-22 02:03 CET (01:03 UTC); Prüflauf 00:56–01:03 UTC (`checks.json.generatedAt` = 2026-12-22T00:56:21Z).
Repo: `/home/steimerbyte/workspace/omp-web-steimerbyte`, Branch `main`, Arbeitsstand mit den uncommitteten Atelier-v2-Änderungen inkl. der Fixes zu D01–D05.
Ergebnis: **PASS** — **13/13 Kriterien PASS**, **0 offene Defekte**, **44 Screenshots** in exakten Viewport-Maßen.
Es wurden keine Produktdateien geändert; nur Artefakte unter `docs/design/2026-12-full-reset/evidence/prod-verify/` geschrieben.

> Diese Datei ersetzt den früheren Zwischenbericht mit den offenen Defekten D01–D05. Der Prüfstand wurde nach den Fixes **frisch neu gebaut** (Build-Exit 0) und die komplette Matrix neu gemessen; die früheren Defekte sind nachweislich behoben (Abschnitt „Zuvor gemeldete Defekte — Nachmessung“).

## Build & Server

- Build-Kommando (globaler Build-Lock, 2 Kerne):
  ```sh
  flock -w 3600 /tmp/omp-global-build.lock -c \
    'cd /home/steimerbyte/workspace/omp-web-steimerbyte && taskset -c 0,1 env \
     OMP_WEB_DIST_DIR=.next-design-audit NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 bun run build'
  ```
- Exit-Code **0** (`BUILD_EXIT=0`), Next.js **16.2.12 (webpack)**, `Compiled with warnings in 52s` (keine Warn-/Fehlerdetails im Log). Vollständiges Log: [`build.log`](build.log).
- `.next-design-audit/` wurde vor dem Build geleert und frisch erzeugt (BUILD_ID `U300VWBpfJr8_RWbBxRsE`), bleibt stehen.
- `tsconfig.json`: Next hat die `include`-Zeilen für `.next-design-audit/types` ergänzt; mit `git checkout -- tsconfig.json` zurückgesetzt → `git status --short -- tsconfig.json` ist leer (`checks.json.build.tsconfigClean=true`).
- Server (nach Build neu gestartet, gleiche Env):
  ```sh
  taskset -c 0,1 env HOME=/tmp/omp-audit-home PI_CODING_AGENT_DIR=/tmp/omp-audit-agent \
    OMP_WEB_SECRETS_FILE=/tmp/omp-audit-secrets.env OMP_WEB_DIST_DIR=.next-design-audit \
    NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 \
    bun run scripts/run-next.mjs start -H 127.0.0.1 -p 30149
  ```
  Health `GET /login` → **200**; nach dem Prüflauf gestoppt, Port 30149 frei.
- Demo-Fixtures (unverändert): `/tmp/omp-audit-home`, `/tmp/omp-audit-agent`, `/tmp/omp-audit-project`; Session `11111111-aaaa-4bbb-8ccc-000000000001` („Werkhalle: Navigation und Dichte prüfen“), 10 Kalendertermine Dez. 2026, 3 Scheduled Tasks, 2 Bots.
- Browser: Chrome 157 headless (`--no-sandbox --hide-scrollbars --force-device-scale-factor=1`), `locale de-DE`, `deviceScaleFactor: 1`; Viewports **1440×900**, **1024×768**, **390×844** (mobil `isMobile:true, hasTouch:true`); App-Seiten mit Basic-Auth `omp:audit-demo-pass`, `/login` und `/recover` ohne; Themes über `localStorage pi-theme`/`omp-theme` (dark/light); Reduced-Motion per `emulateMedia({ reducedMotion: 'reduce' })`.
- Prüflauf: `taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/prod-verify/verify.mjs` → `VERIFY_EXIT=0`, Laufzeit ca. 6,5 min. Der Lauf schreibt `checks.json`, `measurements.json` und `png/` (wird am Start geleert) reproduzierbar neu.
- Einschränkungen: nur Chromium (kein Firefox/Safari), kein Screenreader; Touch-Größen aus DOM-Geometrie/Hit-Testing, keine echten Finger-Events; `--hide-scrollbars` (Scrollbalken in Screenshots unsichtbar, Überlauf per `scrollWidth`/`clientWidth` gemessen). Abgebrochene Kalender-SSE-Verbindungen (`EventSource /api/calendar/events`, `net::ERR_ABORTED`) beim Seitenwechsel werden als browser-normal gezählt und nicht als Fehler gewertet.

## Kriterien (13/13 PASS)

| # | Kriterium | Status | Kernaussage (Rohwerte in `checks.json` / `measurements.json`) |
|---|---|---|---|
| 1 | `overflow` | **PASS** | 66 Messungen (3 Viewports × 2 Themes × 8 Views + Settings): `scrollWidth == clientWidth` überall, 0 ungeclippte rechtsüberstehende Elemente. |
| 2 | `topbar` | **PASS** | 390: 89 px, 7 Controls (6× 44×44 + Stats 108,4×44), Parent `scrollTop 0`; 1024 kompakt 48 px, Titel 137,8 px, kein Clipping, Parent `scrollTop 0` (`scrollHeight 768 = clientHeight 768`); 1440: 48 px, 5 Controls. |
| 3 | `composer_441` | **PASS** | 1440 mit Explorer: Wrapper **441 px** in 473-px-Spalte (maxWidth 760), 8 Controls, 0 Überlappungen, DOM=visuelle Reihenfolge, alle Hit-Tests `self`; 1024 Wrapper 600 px, 0 Überlappungen; 390 zugeklappt 0 Überlappungen, Popover (Denkniveau/Tool/Kontext/Signalton/Einklappen) 0 Überlappungen, alle ≥44 und treffbar, Einklappen stellt Zustand wieder her. |
| 4 | `settings` | **PASS** | 1440 Models: 3 Spuren **248/212/718**, `data-has-providers=true`, Provider-Spalte 212, 21 Nav-Buttons; Themes 2 Spuren 248/930. 1024: 248/212/510,8, Provider 212. 390: 2 Spuren **96/272,5**, Nav 21 Labels à 12 px scrollbar (`scrollHeight 1087 / clientHeight 706`), Provider `display:none`, `models.yml`-Code sichtbar; Schließen-Button „×“ 83×44 bleibt beim Nav-Scroll (`scrollTop 381`) bei y=772 (Flex-Footer, `position:static`, faktisch fixiert). |
| 5 | `calendar` | **PASS** | 390 Agenda: 7 Termine, min. 52 px; Monat: 42 Zellen à 88 px, max. 1 Chip/Zelle, 7 Chips min. 19 px/11 px Schrift, 21.12. „+2 weitere“, 22.12. „+1 weitere“, 0 `[data-cal-add]`; Woche: Scroller `scrollWidth 760 / clientWidth 390`, 7 Dayheads ≥44; Tag: 1 Dayhead ≥44. 1440 Woche: Titel „KW 52 · 21.12.2026 – 27.12.2026“ (224 px, `sw=cw`), 7 Dayheads 141 px ohne Overflow, 15-min-Termin („Adventskalender Türchen 21“, 08:00–08:15) 22 px hoch; Monat 42 Zellen ≥120,8 px. Tag-Sheet 390: **x=0, y=456,7, 390×387,3, right=390, bottom=844**, `translate:none`, `aria-modal=true`, Fokus innen, Esc → Fokus zurück auf Tageszelle 21.12.; Termin-Dialog 420×572 bei (510,164), Fokus innen, Esc → „Neuer Termin“; Weiter → KW 53, Heute → KW 52. |
| 6 | `touch_mobile` | **PASS** | 16 Scans, **282 sichtbare Ziele**, 0 unentschuldigte Verstöße. Ausnahmen: `login-field-wrapper-44`=2 (Login-Inputs 42 px innen in 44-px-Container, Label/`.fieldGroup` 44), `hidden-file-input-ics`=4 (1×1 ICS-Input, Trigger „ICS importieren“ ≥44). |
| 7 | `contrast` | **PASS** | 46 Seiten/Themes, **2097 Textknoten**, **0 Verstöße**, 0 unbekannt. Minimum gemessen **4,83:1** (1440_light_stats „Synchronisierung läuft…“, 11 px/400, rgb(138,95,24) auf rgb(243,237,226)); alle Token-Paare ≥4,5 (min **5,54**, light `warning` auf `bg-panel`). Die frühere Light-Fundstelle „11%“ im ContextUsageMeter (`opacity:0.82`) ist nicht mehr unter den Verstößen. |
| 8 | `focus_dialoge` | **PASS** | Tab 1 = Skip-Link „Zum Hauptinhalt springen“ (y=10, 195×44, `:focus-visible`, Outline 2 px + Schatten 4 px), Enter → `#main-content`; 9 Rail-Stops mit 2-px-Outline + 4-px-Shadow; Fokusfallen: Settings 40×Tab, Event-Dialog 25×Tab, Day-Sheet 20×Tab, Nav-Grid 16×Tab ohne Escape; Esc schließt und gibt Fokus an Auslöser zurück (z. B. Settings → Button „Einstellungen“, Event-Dialog → „Neuer Termin“, Day-Sheet → Tageszelle 21.12.). |
| 9 | `reduced_motion` | **PASS** | `prefers-reduced-motion: reduce` + App-Standard `full`: **0 Elemente >50 ms**, `maxTransition 0,001 s`, `maxAnimation 0`, Settings-Dialog 0/0,001 s; App-Modus `reduced` + OS reduce: 0/0,001 s; nur `off`: 0/0,001 s. Thinking-Dots (4) unter OS reduce `transition/animation 0,001 s`. |
| 10 | `errors_external` | **PASS** | 81 Seiten-Sessions überwacht: **0 Console-Errors, 0 Page-Errors, 0 fehlgeschlagene Requests, 0 4xx/5xx, 0 externe Requests**; erwarteter 401 beim Falschpasswort-Test separat: 1; abgebrochene Kalender-SSE-Verbindungen beim Seitenwechsel/Close: 12 (`EventSource /api/calendar/events`, `net::ERR_ABORTED`, browser-normal, nicht als Fehler gezählt). |
| 11 | `auth_deutsch` | **PASS** | `/login`: `main lang=de`, „Willkommen zurück“, Labels BENUTZERNAME/PASSWORT, „ANZEIGEN“ 83×44, „Anmelden“ 316×44 (leer disabled), Link „Passwort vergessen?“ 147×44; Falschpasswort → Alert „Anmeldung fehlgeschlagen. Prüfen Sie das Passwort und versuchen Sie es erneut.“ und bleibt auf `/login`. `/recover`: `main lang=de`, „Zugang wiederherstellen“, 3 Inputs 316×44, Buttons ≥44. |
| 12 | `sidebar_u8` | **PASS** | Alle 6 Direktaufrufe `?view=calendar|projects|scheduled|skills|newsletters|stats` sowie `?session=…&view=calendar` und SPA-Klick („Kalender öffnen“): `.ws-name` = **omp-audit-project**, `.ws-path` = **/tmp/omp-audit-project**, 1 selektierte Projektzeile, Kopftext „omp-audit-project /tmp/omp-audit-project“ (kein „Projekt auswählen …“ mehr). |
| 13 | `projects_scheduled` | **PASS** | Projects: Button „Neues Projekt“ 136×34 im `<header>` („Projekte 1 PROJEKTE · 3 CHATS Neues Projekt“). Scheduled: 3 Karten, Aktionen DOM=Lesereihenfolge (Aktiv→Bearbeiten→Jetzt ausführen→Aktionen), Cron + deutsche Beschreibung: „Täglicher Build-Check“ (`0 7 * * 1-5` / „Werktags um 07:00“), „Wochen-Newsletter KI“ (`0 8 * * 1` / „Montag um 08:00“), „Monatliches Backup-Protokoll“ (`0 6 1 * *` / „Monatlich am 1. um 06:00“); Aktionshöhen 1440: 30 px, 390: ≥44 px; keine Meta-Zeile endet auf „/“. |

## Zuvor gemeldete Defekte — Nachmessung nach Fix

Offene Defekte: **keine** (`checks.json.defects = []`). Die früheren Befunde D01–D05 sind im neuen Build nicht mehr reproduzierbar:

| Alt | Route / Viewport / Theme | Selektor | Alter Messwert | Neuer Messwert (dieser Lauf) | Screenshot |
|---|---|---|---|---|---|
| D01 Topbar-Clipping | `/?session=…`, 1024×768, dark | `[data-app-topbar]`, `.chat-session-column` | barY -5, scrollTop 5, scrollHeight 780 | barY **0**, Höhe 48, Session-Control y=0, Parent `scrollTop 0`, `scrollHeight 768 = clientHeight 768`; Wafer (bottom 780,3) in `overflow:clip`-Clip-Ebene geklippt; 390/1440 unverändert ok | `png/chat-1024-dark.png` |
| D02 Tag-Sheet verschoben | `/?view=calendar` → Monat → Tag 21.12., 390×844, dark | `[data-cal-day-sheet]` | x=-195, right=195, translate -50% -50% | x **0**, y 456,7, 390×387,3, right **390**, bottom **844**, `translate:none`, `position:fixed`, `aria-modal=true` | `png/calendar-day-sheet-390-dark.png` |
| D03 Kontrast „11%“ | Chat, 1440/390, light (inkl. Settings-Underlay) | ContextUsageMeter-Prozent | 4,06:1 (4 Fundstellen) | **0 Verstöße** über 46 Seiten/2097 Knoten (Minimum 4,83:1); „11%“ im ContextUsageMeter ohne `opacity:0.82` nicht mehr auffällig (vom Fix gemeldet: 6,11:1 light / 6,42:1 dark) | `png/chat-1440-light.png`, `png/chat-390-light.png` |
| D04 Reduced Motion | Chat, 1440×900, dark, OS reduce | `body *` (Transitions) | 55 Elemente >50 ms, max 0,22 s (auch Modus `reduced`) | **0 Elemente >50 ms**, max **0,001 s** in allen drei Varianten (full/ reduced/ off + OS reduce); Settings-Dialog 0/0,001 s | — |
| D05 Sidebar-Kopf leer | `?view=…` (6 Views) und `?session=…&view=calendar`, 1440×900, dark | `.sidebar-ws-head .ws-name / .ws-path` | „Projekt auswählen …“, 0 Projektzeilen | **omp-audit-project** / **/tmp/omp-audit-project**, 1 selektierte Projektzeile; SPA unverändert ok | `png/projects-1440-dark.png`, `png/scheduled-1440-dark.png`, `png/calendar-month-1440-dark.png` |

## Beobachtungen (keine Defekte)

- **Composer 390 Popover**: Geöffnet überdeckt das Panel bewusst `attachImage`/`attachFile`/`model` (Hit-Tests treffen Panel-Controls); „Weitere“ ist darunter `visibility:hidden`. Panel-Controls selbst 0 Überlappungen, alle ≥44 px, alle treffbar; Einklappen stellt den Ausgangszustand wieder her (auch in `checks.json` dokumentiert).
- **Scheduled CWD-Zeile**: Lauf-CWD ist ein einzelnes „/“ (Admin-home `lib/request-identity.ts:141`), keine Meta-Zeile endet auf „/“.
- **Settings Schließen-Button**: Desktop „CLOSE SETTINGS ×“ 223×32, 390 „×“ 83×44; als Flex-Footer der Sidebar (`position:static`) bei Nav-Scroll nicht mitfahrend.
- **Login-Felder**: Inputs innen 42 px hoch in 44-px-Feldcontainern (Label/`.fieldGroup` 44) — als 44-px-Ziel gewertet; `/recover`-Inputs messen direkt 316×44.
- **Login-Sprache**: `<main lang="de">`, `<html lang="en">` (Dokument-Root bleibt englisch).
- **Woche 1440**: 15-min-Termin 22 px hoch liegt bei y=902 (08:00, unterhalb des ersten 900-px-Screens; im DOM gemessen).
- **Composer 1440**: Wrapper y=646..892 (247 hoch) mit 8 Controls; Textarea 294×52, Senden 88×28, Bild/Datei 40×40, Modell 99×28, Denkniveau/Tool/Kontext/Signalton 28 px hoch.
- **Settings 1024**: Dialog 972,8×729,6, Spuren 248/212/510,8, Provider sichtbar (212 px).

## Sichtmatrix (44 PNGs)

Alle unter [`png/`](png/), geprüft in `checks.json` (`screenshots.count=44`, `allExactViewport=true`; 390×844, 1024×768, 1440×900):

- **Login/Recover (8)**: `login-{dark,light}-390`, `login-error-390-dark`, `login-dark-1024`, `login-{dark,light}-1440`, `recover-dark-{390,1440}`.
- **Chat (7)**: `chat-{390,1440}-{dark,light}`, `chat-1024-dark`, `chat-explorer-1440-dark`, `chat-390-controls-open-dark`.
- **Views (10)**: `{projects,scheduled,skills,newsletters,stats}-{1440,390}-dark`.
- **Settings (7)**: `settings-models-1440-{dark,light}`, `settings-themes-1440-dark`, `settings-models-1024-dark`, `settings-models-390-{dark,light}`, `settings-themes-390-dark`.
- **Kalender (12)**: `calendar-{agenda,month,week,day}-390-{dark,light}`, `calendar-month-1440-dark`, `calendar-week-1440-dark`, `calendar-day-sheet-390-dark`, `calendar-event-dialog-1440-dark`.

Lauf-PNG-Metadaten (Datei, Viewport, Theme, Route, State, Bytes) stehen in `checks.json.screenshots.files`; alle Rohmessungen in `measurements.json` (`topbar`, `composer`, `settings`, `calendar`, `touch`, `contrast`, `focus`, `motion`, `sidebarU8`, `views`, `overflow`, `errors`, `auth`, `screenshots`, `meta`).

## Artefakte

| Datei | Inhalt |
|---|---|
| `verify.mjs` | Reproduzierbares Prüfskript (Playwright/Chromium, 13 Kriterien, schreibt `checks.json`, `measurements.json`, `png/`). |
| `checks.json` | Verdikt (`PASS`, 13/13), Kriterien-Summaries, Detail-Evals, `defects: []`, Build-/Server-Angaben, Screenshot-Index. |
| `measurements.json` | Vollständige Rohmessungen aller Sektionen. |
| `png/` | 44 Screenshots in exakten Viewport-Maßen. |
| `build.log` | Frischer Produktionsbuild (Next 16.2.12 webpack, Exit 0). |
| `report.md` | Dieser Bericht. |

Früher hier liegende Zwischenartefakte (`build-failure.log`, `css-module-pure-offenders.txt`) existieren nicht mehr; der frühere BLOCKED-/DEFECT-Bericht ist durch diesen Neubau ersetzt.
