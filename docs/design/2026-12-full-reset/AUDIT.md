# Ist-Audit omp-web aus Nutzerperspektive (Item #114, Phase 1)

Stand: 2026-12-21 · Repo-HEAD `6c0e95c` · lokaler Produktionsbuild (`.next-design-audit`) ·
Demodaten im Wegwerf-HOME · Belege: [`evidence/ist/`](evidence/ist/README.md)
(35 PNGs, `measurements.json`, `measurements-extra.json`).

**Kurzfazit:** Der Eindruck „unusable und unansehnlich“ ist an mehreren Stellen
**konkret belegbar** – mobile Topbar-Steuerungen liegen außerhalb des Viewports,
der Composer überlappt bei offenem Dateipanel, 8–11-px-Mikrotypografie und
niedrige Kontraste prägen das Bild, und die Oberfläche fühlt sich wie eine
Debug-Konsole an. Zugleich ist die Detailarbeit an einzelnen Flächen (Projekte,
Skills, Newsletter, Settings-Themes, Tages-Sheet) sauber; das Kernproblem ist
**Überladung + fehlende Robustheit an Bruchstellen**, nicht liebloses Design.

## Management-Summary (wichtigste Befunde)

1. **Mobile Chat-Topbar versteckt vier Steuerungen.** Bei 390×844 liegen Theme,
   Sprache, Session-Werkzeuge und Kontext-Badge komplett außerhalb des Viewports
   (x=438–726); die Topbar ist 770 px breit bei 390 px Viewport und nur unsichtbar
   horizontal scrollbar. Beleg: `chat-session-dark-390x844.png`;
   Ursache: `components/AppShell.tsx:1730,1802–1808` (`overflowX:auto`,
   `scrollbarWidth:none`, Titel `maxWidth:220`, `flexShrink:0`).
2. **Der Composer kollidiert mit dem Dateipanel (1440×900).** Bei geöffneter
   Datei-Vorschau schrumpft der Chat auf 473 px; der Composer-Container hat
   `clientWidth 441` bei `scrollWidth 476`. „DEMO PRO“ (x=492–586) und „HIGH“
   (x=478–541) überlappen ~49 px, „DEFAULT“ zusätzlich ~43 px; ein Klick auf die
   Überlappung trifft „HIGH“ statt des Modellwählers. Beleg:
   `explorer-file-open-dark-1440x900.png`; Ursache: `ChatInput.tsx:2618–2627,2990–3004`.
3. **Mikrotypografie dominiert alles.** 9–11-px-Mono-Labels an fast jeder Kante:
   Chat 20/92 Textknoten <12 px, Settings 72/203 (mobil 87/195), kleinste Schrift
   8 px; statisch 46 CSS-Regeln (9–11 px) plus 404 Inline-`fontSize`-Deklarationen
   in diesem Bereich, 1675 `style={{` in `components/*.tsx`. Dazu `// USER //`,
   `// NEW SESSION //`, `PROZESSDETAILS · 1 NACHRICHT · 1 TOOL-AUFRUF`,
   CPU/RAM/GPU-Telemetrie und Rohdaten-Meta (`2.975 in · 420 out · $0.0018`):
   hohe Informationsdichte, aber kaum Hierarchie – es liest sich wie ein Logviewer.
4. **Kontraste an tragenden Grenzen zu schwach.** `--border` auf `--bg-panel`
   = 1.22:1 (dark) / 1.53:1 (light), `--border-strong` = 1.60 / 2.05 (WCAG 1.4.11
   verlangt 3:1 für UI-Grenzen). `--text-dim` auf Panel/Hover fällt auf 4.05–4.36
   (dark) bzw. 4.24 (light); im Light-Theme liegen `--accent` (4.15), `--danger`
   (4.13) und `--violet` (4.19) auf Panel unter 4.5. Der deaktivierte „Sign in“-CTA
   erreicht nur 4.05 (dark) / 4.24 (light).
5. **Kleine Viewports und Touch sind nur teilweise gelöst.** Monatsraster mobil:
   7 Spalten à 55,7 px, Termin-Chips auf „Releas…“, „Audit-…“, „Wint…“ gekürzt.
   Chat-Aktionen sind 20 px hoch (`KOPIEREN`, `AB HIER BEARBEITEN`, `NEUE SESSION`);
   geplante Aufgaben mobil 10/16 Controls <44 px (z. B. „AKTIV“ 64×24); Login
   durchgehend 36–40 px hoch. Desktop-Wochenkopf wird auf 224 px beschnitten
   („KW 52 · 21.12.2026 – 27…“), ein 15-Minuten-Termin rendert als 137×12-px-Streifen.
6. **Informationsarchitektur: zwei Navigationsebenen, 22 Settings-Punkte.**
   Rail (72 px) + Sidebar (320 px) = 392 px = 27 % bei 1440, 38 % bei 1024 – und
   die Sidebar bleibt in Kalender/Geplant/Skills/Statistik/Newsletter stehen,
   obwohl sie dort nur Chats/Bots/Explorer zeigt; ihr Kopf sagt dort
   „Projekt auswählen …“ statt des aktiven Projekts. Settings mischt 11 fest
   verdrahtete Sektionen mit 11 Server-Tabs zu 22 Einträgen (inkl. „Models“ neben
   „Model“); mobil ist die Schiene 96 px breit mit 9-px-Labels.
7. **Tastatur/Fokus inkonsistent.** Im Chat-Desktop gibt es 76 fokussierbare
   Controls; die Composer-Textarea ist Stop 68 (67 davor), mobil 27 (26 davor).
   Nur die Rail hat einen eigenen 2-px-Cyan-Ring (`#00b4ff`); die übrigen geprüften
   Controls fallen auf den Browser-Default (`auto 1px`, weiß im Dark) zurück.
8. **Einzelne Flächen funktionieren und wirken ruhig:** Projekte-Dashboard,
   Skills-, Newsletter-Empty-States, Settings-Themes, DayEventsSheet und der mobile
   Drawer (44-px-Ziele, klare Tabs) zeigen, dass das Designsystem auch aufgeräumt
   kann. Diese Flächen sind erhaltenswert, taugen aber nicht als Rechtfertigung
   für die Bruchstellen in Chat/Topbar/Composer.

## Bewertung (0–10, 10 = exzellent; Profil, keine Gesamtnote)

| Kategorie | Wert | Begründung (Beleg) |
|---|---:|---|
| Informationsarchitektur | 3 | 392 px Chrome, Sidebar ohne Aufgabenbezug in Neben-Views, 22 Settings-Einträge, Kontext doppelt (Topbar + Composer). |
| Navigationslogik | 3 | Wichtige Topbar-Aktionen mobil offscreen; Dateipanel verdrängt Chat; Settings-Nav aus zwei Quellen; „Projekt auswählen …“ trotz aktivem Projekt. |
| Visuelle Hierarchie | 3 | Alles gleich laut: Mikro-Mono-Labels, Hairlines, Crosshairs, Telemetrie; Inhalte konkurrieren mit Chrome. |
| Typografie | 2 | 8–11-px-Mono-Massen (404 Inline-Token, 46 CSS-Regeln); Fließtext dagegen nur 13–14 px; zu viele Versalien. |
| Abstände/Dichte | 4 | Terminal-Dichte in Chrome/Composer vs. vergeudeter Platz (760-px-Spalte in 1048 px, leere Settings-Flächen); Kollisionen bei 473 px. |
| Kontrast | 4 | Text auf `--bg` gut (17.0 dark / 10.2 light), aber Borders 1.22–2.05:1, Dim 4.05–4.36, Light-Akzente auf Panel 4.13–4.19. |
| Farbe | 6 | Noctalia-Palette mit klaren Rollen, Dark/Light konsistent; Mint als Akzent prägnant; Light wirkt flach/lavendel-blass. |
| Icons | 5 | Strichsymbole (14–20 px) konsistent; Labels darunter nur 9 px, viele 28–36-px-Treffer, Zeichen teils mehrdeutig. |
| Motion | 5 | Theme-Wipe, Kalender-Wafer, ThinkingDots vorhanden; `prefers-reduced-motion` in CSS berücksichtigt; nicht geloadet/vermessen. |
| Fokus/Tastatur | 3 | 67 Tab-Stops vor der Textarea (Desktop); Fokusringe nur punktuell custom, sonst UA-Default; Reihenfolge startet in Rail/Sidebar statt Inhalt. |
| Touch-Targets | 3 | Mobil: Chat-Aktionen 20 px, Scheduled 24–26 px, Login 36–40 px, Off-Toggles 38 px; Rail/Sidebar/Drawer/Kalender dagegen vorbildlich 44 px. |
| Responsive/Overflow | 2 | Topbar 390: 380 px Überhang; 1024: 74 px Überhang (CPU-Badge abgeschnitten); Composer-Überlappung bei 3 Spalten; Seiten-Scrollbreite bleibt durch Clipping verborgen. |
| Lade-/Fehler-/Leerzustände | 4 | Newsletter/Skills sauber; Chat leer ohne Startpunkt (Riesen-π); Statistik hängt bei „Erste Synchronisierung läuft“ (Demo); Explorer-Badge „0“ trotz Dateien. |
| Wahrgenommene Qualität | 3 | Viel Detailkunst, aber als Gesamtprodukt überladen, kleinteilig und an Bruchstellen unzuverlässig – „Werkhalle/Debug-Konsole“ statt Alltags-App. |

## Priorisierte „Unusable/Ugly“-Liste

| ID | Schwere | Befund | Beleg | Ursache | Auswirkung |
|---|---|---|---|---|---|
| U1 | Blocker | Mobile Chat-Topbar: Theme, Sprache, Session-Werkzeuge, Kontext-Badge liegen außerhalb (x=438–726; scrollWidth 770 vs. 390), unsichtbar scrollbar. | `chat-session-dark-390x844.png`, `measurements-extra.json` | `AppShell.tsx:1730` (`overflowX:auto`, `scrollbarWidth:none`), `:1802–1808` (Titel 220 px, `flexShrink:0`) | Funktionen mobil nicht auffindbar; Nutzer halten sie für fehlend. |
| U2 | Hoch | 1024×768: Topbar 706 px in 632 px; CPU/RAM/GPU-Badge (x=774, ~295 px) wird rechts abgeschnitten („…RAM 42% 31.3“). | `chat-session-dark-1024x768.png` | `AppShell.tsx:1730` | Live-Werte und rechte Aktionen wirken abgeschnitten/defekt. |
| U3 | Hoch | Dateipanel offen (1440): Chat 473 px; Composer 441 px mit scrollWidth 476; „DEMO PRO“/„HIGH“ überlappen 49 px, „DEFAULT“ 43 px; Hit-Test trifft „HIGH“. | `explorer-file-open-dark-1440x900.png`, `measurements-extra.json` | `ChatInput.tsx:2618–2627` (Flex-Zeile ohne Wrap), `:2990–3004` (rechte Gruppe `flex:0 0 auto`, `marginLeft:auto`), `:2700–2740` | Falscher Klick targetet Denkstufe statt Modell; Kontrollleiste unlesbar. |
| U4 | Hoch | 67 Tab-Stops bis zur Composer-Textarea (Desktop; 76 Controls), mobil 26 davor; Fokusringe nur an Rail custom, sonst UA-`auto 1px`. | `measurements-extra.json` (`tabOrder`), `measurements.json` (`focus`) | Inline-Flex-Reihenfolge Rail→Sidebar→Chat; nur 27 `:focus-visible`-Regeln für hunderte Controls | Tastaturbedienung des Chats unpraktikabel; Fokus schwer sichtbar. |
| U5 | Hoch | Touch-Ziele <44 px: Chat-Aktionen 20 px hoch; Scheduled „AKTIV“ 64×24, „Bearbeiten“ 78×26, „Jetzt ausführen“ 104×26; Login 36/40 px; Settings mobil Off-Toggle 38×44. | `scheduled-dark-390x844.png`, `measurements.json`, `measurements-extra.json` | Größen in Inline-Styles/CSS (z. B. `SettingsConfig.module.css:328–329`, `login.module.css:471`) | Fehlbedienung auf dem Telefon, besonders bei wiederholten Listenaktionen. |
| U6 | Mittel | Kalender: Desktop-Wochenkopf auf 224 px beschnitten (Text 279 px, „– 27…“); 15-Min-Event = 137×12 px; Monat mobil 55,7-px-Spalten, Chips auf 4–8 Zeichen gekürzt. | `calendar-week-dark-1440x900.png`, `calendar-month-dark-390x844.png`, `measurements-extra.json` | `CalendarView.tsx:550–568` (Titel `flex:1 1 120px` + Ellipsis), `:1826–1850` (Höhe = Minuten×`MINUTE_HEIGHT`), Monatsraster `repeat(7,minmax(0,1fr))` | Terminzeitraum nicht lesbar; kurze Termine kaum les-/klickbar; Monat mobil unbrauchbar dicht. |
| U7 | Mittel | Settings: 22 Nav-Punkte (11 App-Sektionen + 11 Server-Tabs), „Models“ und „Model“ doppelt; mobil 96-px-Schiene mit 9-px-Labels (87/195 Textknoten <12 px); Desktop alle 57 Controls <44 px. | `settings-models-dark-1440x900.png`, `settings-models-dark-390x844.png`, `settings-themes-light-1440x900.png` | `SettingsConfig.tsx:44–56,402–404`; `SettingsConfig.module.css:146–180,546–552` | Suche nach Einstellungen dauert; mobil kaum lesbar; Touch-Ziele klein. |
| U8 | Mittel | In Kalender/Geplant/Skills/Statistik/Newsletter steht im Sidebar-Kopf „Projekt auswählen …“, obwohl ein Projekt aktiv ist; 320-px-Sidebar bleibt ohne Aufgabenbezug stehen. | `calendar-month-dark-1440x900.png`, `scheduled-dark-1440x900.png`, `skills-dark-1440x900.png` | Sidebar an Session-/Chat-Kontext gekoppelt (`SessionSidebar.tsx`), nicht an View-Kontext | Orientierungslosigkeit; ein Drittel des Bildschirms zeigt irrelevanten Chat-Baum. |
| A1 | Hoch | Mikrotypografie/Noise: `// LABEL //`, 9–11-px-Mono, CPU/RAM/GPU dauerhaft in der Topbar, Rohdaten-Meta, rohe Markdown-Asterisken (`**drei**`) in eingeklappten Antwortzeilen. | `chat-session-dark-1440x900.png`, `settings-models-dark-1440x900.png`, `scheduled-dark-1440x900.png` | 404 Inline-`fontSize` 9–11 px, 46 CSS-Regeln 9–11 px; `AppShell.tsx:2016`, `ChatWindow.tsx` Vorschauzeilen | Wirkt wie Debug-Konsole; Hauptinhalt verliert Priorität; Lesbarkeit sinkt. |
| A2 | Hoch | Kontraste: Borders 1.22–2.05:1; `--text-dim` auf Panel/Hover 4.05–4.36 (dark) / 4.24 (light); Light `--accent`/`--danger`/`--violet` auf Panel 4.13–4.19; Disabled-CTA 4.05/4.24. | `measurements.json` (`contrast`), `login-dark-1440x900.png`, `calendar-month-light-1440x900.png` | Tokens gegen `--bg` statt Panels kalibriert (`globals.css:117–160`); UI-Grenzen 1 px Hairline | Schwache Kanten, unlesbare Sekundärinfos (gerade bei 9–11 px); A11y-Verstoß. |
| A3 | Mittel | Chat-Leerraum & leere Session: 760-px-Spalte in 1048 px (=140 px Gutter je Seite); neue Session zeigt riesiges π-Wasserzeichen, 760-px-Karte ohne Startvorschläge; Kontext doppelt (Topbar + Composer). | `chat-empty-light-1440x900.png`, `chat-session-dark-1440x900.png` | `ChatWindow.tsx:627` (`maxWidth:760`), Empty-State in `ChatWindow.tsx:1002` | Leere Session hilft nicht beim Start; verschwendete Fläche; unruhiges Wasserzeichen. |
| A4 | Mittel | Visuelles Rauschen: Hairlines, Eckmarken, Crosshairs, Dither/Wafer, Plaketten und sichtbarer Resize-Hinweis „ZIEHEN · DOPPELKLICK = 64 %“ gleichzeitig. | `chat-session-dark-1440x900.png`, `explorer-file-open-dark-1440x900.png`, `calendar-month-dark-1440x900.png` | OpenScale-Grammatik großflächig ausgerollt (`globals.css:164ff,2713ff`), Tooltip-Text als Label (`de.ts:216`) | Unruhige Oberfläche; Blick findet keine Ruhepunkte; „instrument panel“ kippt in Dekoration. |
| A5 | Mittel | Sprachmix: Rail/Chat-Aktionen/Kalender deutsch; Settings, Login, Recover englisch; „Chats“/„Sitzungen“/„Session“, „Projekt auswählen“ vs. „Choose project“; Zähler „vor 18 Tagen“ neben englischen Settings-Labels. | `login-dark-1440x900.png`, `settings-models-dark-1440x900.png`, `chat-session-dark-1440x900.png` | Hardcodierte englische Labels in `SettingsConfig.tsx:44–56`, Login/Rest nicht i18n; Kalender bewusst immer deutsch (`useCalendarText.ts:6–35`) | Inkonsistent, wirkt zusammengesetzt; mentale Modelle wechseln ständig. |
| A6 | Mittel | Leer-/Ladezustände uneinheitlich: Statistik hängt bei „Erste Synchronisierung läuft“ (trotz 3 Sessions in der Sidebar); Newsletter/Skills aufgeräumt; Chat leer ohne Hilfe; Explorer-Badge „0“ trotz 5 Dateien. | `stats-dark-1440x900.png`, `newsletter-dark-1440x900.png`, `skills-dark-1440x900.png` | Statistik-Loading nicht erklärt (Demo ohne Usage-Historie); Explorer-Zähler separat | Nutzer weiß nicht, ob geladen, leer oder kaputt. |
| A7 | Niedrig | Layout-Kleinigkeiten: „CLOSE SETTINGS“ im Settings-Menü; Scheduled-Metazeilen enden mit „/“ („Noch nie gelaufen /“); rohe Cron-Ausdrücke (`0 6 1 * *`); Datum/Uhrzeit-Texte in 10 px. | `settings-models-dark-1440x900.png`, `scheduled-dark-1440x900.png`, `scheduled-dark-390x844.png` | Text-/Formatierungsdetails in `SettingsConfig`/Scheduled-Views | Ungeschliffener Eindruck, zusätzliche kognitive Last. |

## Messwerte

### Kontraste (WCAG, aus `measurements.json`)

| Token-Paar | Dark | Light | Bewertung |
|---|---:|---:|---|
| `text` auf `bg` | 17.01 | 10.21 | beide gut |
| `text` auf `bg-panel` | 16.00 | 9.17 | beide gut |
| `text-muted` auf `bg` | 5.77 | 6.73 | gut |
| `text-dim` auf `bg` | 4.64 | 5.32 | knapp/ok |
| `text-dim` auf `bg-panel` | **4.36** | 4.78 | Dark unter 4.5 |
| `text-dim` auf `bg-hover` | **4.05** | **4.24** | beide unter 4.5 |
| `accent` auf `bg` | 11.99 | 4.62 | ok |
| `accent` auf `bg-panel` | 11.28 | **4.15** | Light unter 4.5 |
| `accent-fg` auf `accent` | 11.38 | 5.46 | ok |
| `border` auf `bg-panel` | **1.22** | **1.53** | UI-Grenze < 3:1 |
| `border-strong` auf `bg-panel` | **1.60** | **2.05** | UI-Grenze < 3:1 |
| `danger` / `success` / `warning` auf `bg-panel` | 6.75 / 11.28 / 10.06 | **4.13** / 4.50 / 4.51 | Light danger < 4.5 |
| `violet` auf `bg-panel` | 9.81 | **4.19** | Light < 4.5 |
| Disabled „Sign in“ (`text-dim` auf `bg-hover`) | **4.05** | **4.24** | CTA zu blass |

### Layout, Overflow, Clipping (gemessen)

| Messung | 1440×900 | 1024×768 | 390×844 |
|---|---|---|---|
| Rail / Sidebar / Chat | 72 / 320 / 1048 px | 72 / 320 / 632 px | 0 / 0 (Drawer) / 390 px |
| Topbar `scrollWidth / clientWidth` | 1048 / 1048 | **706 / 632** (+74) | **770 / 390** (+380) |
| Topbar-Clipping | keins | CPU-Badge endet x≈1069 | Theme x=438, Sprache 482, Session 526, Kontext 570 (alle offscreen) |
| Chat-Spalte `#chat-history` | 760 px (x=531–1291; ~140 px Gutter) | – | 358 px (x=16–374) |
| Composer bei Dateipanel offen | Chat 473 px; Wrap 441 px, `scrollWidth 476`; „DEMO PRO“×„HIGH“ 49 px Überlappung; Hit-Test = „HIGH“ | – | – |
| Seiten-Overflow `documentElement` | 1440/1440 (Clipping versteckt) | 1024/1024 | 390/390 |
| Dateipanel (Explorer offen) | 575 px ab x=866 (+ Sidebar 392 = 967 px Chrome) | – | – |

### Typografie, Touch, Fokus

- **Textgrößen:** Chat 1440: 20 von 92 Textknoten <12 px; Settings 1440: 72 von 203
  (min. 8 px); Settings mobil: 87 von 195 (min. 8 px). Statisch: 33 CSS-Regeln in
  `globals.css` + 13 in Modulen = 46 Regeln mit 9–11 px; 404 Inline-`fontSize`-Werte
  mit 9–11 px in `components/*.tsx`; 1675 `style={{` in `components/*.tsx`.
- **Touch-Targets <44 px:** Chat mobil 10/26 sichtbare Controls (Aktionen 76×20,
  139×20, 102×20; `PROZESSDETAILS` 317×26); Scheduled mobil 10/16 (`AKTIV` 64×24,
  `Bearbeiten` 78×26, `Jetzt ausführen` 104×26); Login 5/5 (Inputs 36, `SHOW` 52×36,
  `Sign in` 316–370×40, Link 106×15); Settings Desktop 57/57 (Nav 221×34);
  Settings mobil 4/56 (Off-Toggles 38×44). Positiv: Rail 64×64, Sidebar-Zeilen
  44 px, Drawer-Buttons 44×44, Kalender mobil 1/58, Quick-Phrases 44 px.
- **Tastatur:** 76 fokussierbare Controls (Desktop) → Textarea an Index 67;
  mobil 32 → Index 26. Fokusring Rail: `solid 2px rgb(0,180,255)`; Sidebar-/Bots-/
  Mobile-Controls: Browser-Default `auto 1px rgb(238,238,238)` (Dark).
- **Maus/Touch-Flächen:** Desktop-Steuerelemente meist 28–36 px hoch (z. B.
  Theme/Sprache 36×36, Senden 88×28, Composer-Chips 22 px, Settings-Rows 34 px).

## Ursachen im Code (Belege)

- **Fixes Layout-Chrome:** `app/globals.css:1681` (`.sidebar-container`),
  `:1737` (`width:320px !important` in Overlay-Media), `:1796,1842–1872`
  (`.app-rail` 72 px, `.app-rail-button` 64 px, Label 9 px); Default 320 px in
  `lib/panel-layout.ts:22`.
- **Topbar ohne Platzreserve:** `components/AppShell.tsx:1730` (Flex-Zeile,
  `overflowX:auto`, `scrollbarWidth:none`), `:1802–1808` (Titel max. 220/380 px,
  `flexShrink:0`), `:1853,1899` u. a. (36-px-Icons inline), `:2016` SystemStatsBadge.
- **Composer-Kollision:** `components/ChatInput.tsx:2618–2627` (Bottom-Bar als
  Flex ohne Wrap, linke Gruppe `flex:0 1 auto; minWidth:0`), `:2700–2740`
  (Modellwähler), `:2990–3004` (rechte Gruppe `flex:0 0 auto; marginLeft:auto`).
- **Schmale Chat-Spalte:** `components/ChatWindow.tsx:621,627,1002`
  (`maxWidth:760`, zentriert) – bei 1048 px bleiben ~140 px je Seite leer.
- **Kalender:** `components/CalendarView.tsx:550–568` (Wochenkopf
  `flex:1 1 120px` + Ellipsis, 224 px übrig), `:1567–1573` (Spalten-Minima),
  `:1826–1850` (Event-Höhe = `position.height * MINUTE_HEIGHT`, 15 min ⇒ 12 px),
  Monatsraster `repeat(7,minmax(0,1fr))` um `:1190–1240`.
- **Settings-Navigation:** `components/SettingsConfig.tsx:44–56` (11 hartcodierte
  englische `CORE_SECTIONS`), `:402–404` (zusätzlich `settings.tabs` vom Server),
  `components/SettingsConfig.module.css:22–23` (1180×95dvh), `:34–35` (238 px
  Schiene), `:146–180` (34-px-Nav, 12 px), `:546–552` (mobil 96 px, 9-px-Labels).
- **Tokens/Kontrast:** `app/globals.css:117–160` (Dark/Light-Paletten; Kommentare
  belegen Kalibrierung auf `--bg`, z. B. „clear 4.5:1 on --bg“), `:2713–3100`
  (OpenScale-Utilities, Kalender ab `:2821`). Kein Token-Paar für Panel-Grenzen mit 3:1.
- **Inline-Styling & Textmassen:** 4149 Zeilen `app/globals.css`, 75 `!important`;
  Komponenten: `AppShell.tsx` 2743, `ChatInput.tsx` 3548, `SessionSidebar.tsx` 3242,
  `CalendarView.tsx` 1971, `ChatWindow.tsx` 1914 Zeilen; 1675 `style={{`.
- **Login:** `app/login/login.module.css:77` (Titel 36 px), `:414–448`
  (Feld-Wrapper 38 px, Input 36 px, `outline:none` am Input, Fokus am Wrapper), `:466–480`
  (`.primary` 40 px, disabled `--text-dim` auf `--bg-hover`), `:513–547`
  (Fehler 11 px, Aside 12,5 px, Footer 10 px).

## Flow-/Screen-Inventar

| Screen / Flow | Route bzw. Auslöser | Beobachtung | Beleg |
|---|---|---|---|
| Login | `/login` | 420-px-Formular in weiter Fläche; 36–40-px-Controls; englisch; disabled CTA blass (4.05/4.24). | `login-dark/light-1440x900.png`, `login-*-390x844.png` |
| Passwort-Recover | `/recover` | Ruhige 420-px-Karte, langer Erklärungstext 13 px, 10-px-Footer; konsistent mit Login. | `recover-dark-1440x900.png` |
| Chat mit Session | `/?session=…` | 392 px Chrome, 760-px-Spalte; eingeklappte „ANTWORT“-Zeilen (rohe `**…**`), Mikro-Meta; Quick-Phrases 22 px. | `chat-session-{dark,light}-1440x900.png`, `…-1024x768.png`, `…-390x844.png` |
| Chat leer / neue Session | `/?cwd=/tmp/omp-audit-project` | Riesen-π, „// NEW SESSION //“-Karte, große Leere, keine Startvorschläge; mobil volle Breite. | `chat-empty-{dark,light}-1440x900.png`, `chat-empty-dark-390x844.png` |
| Langer/überfüllter Chat | `/?session=3333…` | Vertikales Scrollen funktioniert; Tabellen/Code lesbar bei 1440; mobil Topbar-Clipping, Composer ok. | `chat-overfull-*.png` |
| Datei-Explorer + Preview | Klick `README.md` | Drei Spalten (392 + 473 + 575); Vorschau sauber, aber Composer-Buttons überlappen; Topbar rechts verdeckt. | `explorer-file-open-dark-1440x900.png` |
| Mobiler Sidebar-Drawer | `Sidebar anzeigen` | 327-px-Drawer, Tabs CHATS/DATEIEN, 44-px-Ziele; Header + Suche + Bots + Projekte + Sessions; dicht, aber bedienbar. | `sidebar-drawer-open-dark-390x844.png` |
| Mobiles Nav-Grid | `Navigation öffnen` | 3×3-Kacheln, 9-px-Labels; „NEWSLETTER“ läuft am Kachelrand über; kein Scrim über Chat. | `mobile-nav-grid-open-dark-390x844.png` |
| Kalender Monat | `/?view=calendar` | Sidebar bleibt; Toolbar mit 8 Aktionen; Desktop Chips teils ellipsiert; mobil 55,7-px-Spalten, Chips unleserlich. | `calendar-month-{dark,light}-1440x900.png`, `…-390x844.png` |
| Kalender Woche/Tag, Termin-Dialog, Tages-Sheet | `WOCHE`, `Neuer Termin`, Tageskopf | Desktop-Wochenkopf beschnitten, 15-min-Event 12 px; Event-Dialog kompakt (420 px); Tages-Sheet mobil ruhig mit 3 Terminen und 2 CTAs. | `calendar-week-dark-1440x900.png`, `calendar-event-dialog-dark-1440x900.png`, `calendar-day-sheet-dark-390x844.png` |
| Geplante Aufgaben | `/?view=scheduled` | Kartenliste, rohe Cron-Ausdrücke, „/“ am Zeilenende, 24–26-px-Aktionen; mobil 10/16 <44 px. | `scheduled-dark-1440x900.png`, `scheduled-dark-390x844.png` |
| Newsletter | `/?view=newsletters` | Aufgeräumter Empty-State, klare Typo; Sidebar weiter sichtbar. | `newsletter-dark-1440x900.png` |
| Statistik | `/?view=stats` | „Erste Synchronisierung läuft“ + Spinner (Demo ohne Usage-Historie); Tabs 48×22 px. | `stats-dark-1440x900.png` |
| Projekte-Dashboard | `/?view=projects` | Karten mit Status/Kennzahlen, Suche, „+ Neues Projekt“; dekorativer Farb-Glow oben rechts; Sidebar dupliziert Projektliste. | `projects-dark-1440x900.png` |
| Skills | `/?view=skills` | Zwei Spalten, Empty-State mit CTA; Kopfzeile zeigt Rohpfad `/tmp/omp-audit-agent/skills`. | `skills-dark-1440x900.png` |
| Einstellungen (Modal) | Rail „Einstellungen“ / Nav-Grid | 1180×855, 22 Nav-Punkte, 57/57 Controls <44 px; Themes mit Live-Vorschau; mobil 96-px-Schiene, 9-px-Labels, 371×802. | `settings-models-dark-1440x900.png`, `settings-themes-{dark,light}-1440x900.png`, `settings-models-dark-390x844.png` |

## Stärken / Erhaltenswertes

- **Farb- und Token-System:** Noctalia-Palette mit klaren Rollen und konsistentem
  Dark/Light-Wechsel; Text auf `--bg` sehr kontrastreich (17.0 / 10.2), Mint-Akzent
  prägnant, Auswahlzustände (Rail-Platte, Teal-Tint in Sidebar) erkennbar.
- **Eigenständige OpenScale-Formsprache:** 0-px-Radien, 1-px-Hairlines, Eckmarken
  und Messplatten geben ein unverwechselbares Profil – als Akzent dosiert ein Asset.
- **Vorbildliche mobile Details:** Drawer-Buttons 44×44, Sidebar-Zeilen ≥44 px,
  Quick-Phrases 44 px, Kalender-Buttons großflächig; Nav-Grid-Ideen mit 3×3-Kacheln.
- **Einzelne Screens mit Ruhe und Klarheit:** Projekte-Karten, Skills- und
  Newsletter-Empty-States, Settings-Themes, DayEventsSheet, Event-Dialog,
  Datei-Vorschau (Markdown) wirken gestaltet statt zusammengeklickt.
- **Nützliche Mikro-Interaktionen/Details:** Tabellen-Zahlen mit Tabular-Nums,
  Theme-Wipe, Kalender-Wafer am heutigen Tag, ThinkingDots, `prefers-reduced-motion`
  in CSS, ARIA-Labels an Icon-Buttons.
- **Konsistente Icon-Familie:** 14–20-px-Strichsymbole, gleiche Strichstärke;
  gut erkennbar in Rail, Settings und Mobile-Drawer.

## Lücken & Vorbehalte

- Keine Live-Instanz, keine echten Zugangsdaten/Secrets, keine echten Sessions/Streams.
- Demodaten-Effekte: Session-Zeiten (Mtimes), „Erste Synchronisierung läuft“ in der
  Statistik, rohe Markdown-Asterisken in eingeklappten Antwortzeilen (Fixture mit
  Tool-Runden) und `0`-Badge im Explorer sind mit Demodaten beobachtet und in einer
  produktiven Instanz gegenzuprüfen.
- Nur Chromium 157 headless (Linux) und emulierte Touch-Viewports; kein Firefox/Safari,
  kein echtes Gerät, kein Screenreader, keine Motion-/Performance-Messung.
- `--hide-scrollbars` in den PNGs: tatsächliches horizontales Clipping und
  Scrollbarkeit wurden per DOM (`scrollWidth/clientWidth`, Rects, Hit-Tests) belegt.
- Kalender ist laut Code bewusst immer deutsch (`useCalendarText.ts`); die übrige UI
  ist teilweise deutsch, teilweise englisch – die Bewertung bezieht sich auf den
  sichtbaren Mischzustand, nicht auf eine definierte Zielsprache.
