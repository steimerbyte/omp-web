# Broadsheet — Dense Pro Console / Newsroom Ops

| Feld | Wert |
| --- | --- |
| Slug | `broadsheet` |
| Paradigma | Dense Pro Console / Newsroom Ops |
| Themes | **Slate** (dunkel) · **Newsprint** (hell) |
| Typografie | Inter (variabel, lokal) + Geist Mono (lokal) |
| Flächen | Desktop 1440×900, Laptop 1024×768, Mobil 390×844 |
| Click-Dummy | `index.html` + `styles.css` + `app.js`, vollständig offline |
| Evidenz | `png/` (14 Screenshots), `manifest.json`, `checks.json`, `verify.mjs`, `capture.mjs` |
| Browser | Chrome for Testing 157.0.8103.78 (headless), playwright-core 1.65.1 |

## 1. Leitbild & These

**Broadsheet** ist das Arbeitspult einer Nachrichtenredaktion, übersetzt in eine Konsole für Coding-Agenten: drei Panes gleichzeitig, klare Spaltenraster, tabellarische Zahlen, eine einzige kräftige Akzentfarbe für Handlung und Jetzt-Zustand. Kein Marketing-Dashboard, keine Karten-Kacheln, keine Dekoration – ein Werkzeug, das bei 20 offenen Sitzungen, fünf Scheduled Tasks und einem vollen Kalendertag ruhig bleibt.

Die These: Wer täglich mit Agenten arbeitet, liest und schaltet schneller in **Dichte mit Hierarchie** als in Luft mit Karten. Dichte heißt hier nicht Enge, sondern: jede Zeile hat eine Aufgabe, jeder Wert steht in einer Spalte, jede Farbe bedeutet etwas (Status, Aktion, Fokus). Broadsheet ist deshalb bewusst ein Gegenentwurf zu verspielten Dashboards und zur alten Werkhalle – ein Satzspiegel für Betriebsdaten.

## 2. Zielgefühl

- **„Zeitungssatz trifft Leitstand“**: ruhige, opake Flächen, harte 1-px-Linien, Vermilion nur dort, wo etwas passiert.
- **Sofort lesbar**: Status, Rolle, Modell, Kontextlast und letzter Lauf stehen in festen Spalten und werden nicht bei jedem Render neu erfunden.
- **Werkstatt statt Bühne**: keine Schatten schweben, keine Glaseffekte, keine Verläufe; Elevation nur für Dialog und Drawer.
- **Kontrolliert dicht**: 9–12 px Meta-Text in Geist Mono für Zahlen, Tasten, Cron-Ausdrücke und Dateipfade; Inter 12–13 px für Prosa.
- **Zwei Lichträume**: Slate für lange Abende am Terminal, Newsprint für helle Büros und Ausdrucke – dieselbe Struktur, dieselben Kontraste.

## 3. Layout & Navigation

**Desktop (≥ 1181 px)** – drei feste Panes in einer Zeile:

| Bereich | Breite / Höhe | Inhalt |
| --- | --- | --- |
| Sidebar | 236 px, Masthead 48 px, Foot 44 px | Marke, 11 Hauptlinks mit Zählern, Projektbaum mit Sitzungen, Benutzer/Logout |
| Topbar | 40 px | Breadcrumb, Befehlssuche 252 px (`Strg K`), Status-Chips (Build, Branch), Rail-Schalter, Theme-Schalter |
| Mitte | flexibel (896 px bei 1440) | View-Head, Inhalt, bei Chat: Session-Head, Transkript, Goal-Bar 28 px, Composer |
| Kontext-Rail | 308 px, Kopf 34 px sticky | Sitzungsfakten, Subagenten, geänderte Dateien, nächste Termine (screenabhängig) |
| Statusbar | 24 px | Build-Status, Branch, Diff, Kontext, Run und Datum in Mono |

Der Kalender nutzt in der Mitte ein 5-Spalten-Raster (`44 px` Zeitleiste + 5 Tage) mit einer festen Aufgaben-/Cron-Spalte von 232 px rechts. Einstellungen teilen die Mitte in Kategorien-Pane (196 px) und Formular-Pane.

**Laptop (≤ 1180 px)** – Sidebar 220 px, Befehlssuche und Breadcrumb-Detail entfallen; die Rail wird zum Slide-over-Drawer von rechts (`min(88vw, 340px)`, Schatten, Scrim). Im geschlossenen Zustand ist sie `visibility: hidden` und damit nicht fokussierbar; `#railToggle` öffnet sie, der Fokus wandert hinein, `Esc` schließt und gibt ihn zurück.

**Mobil (≤ 480 px)** – einspaltig, Topbar 52 px (Marke + Screen-Label, Rail- und Theme-Schalter je 44×44), Bottom-Tab-Bar 58 px mit vier Tabs: **Chat · Kalender · Arbeitspult · Einstellungen**. Tabellen werden zu kompakten Karten-Feeds, der Kalender zu Tagesstreifen (Mo–Fr) + Agenda-Feed + Aufgaben + geplanten Läufen, die Rail bleibt als rechter Drawer erreichbar. Das Transkript ist so verdichtet, dass ein kompletter Run (User-Nachricht, Agent, sechs Tool-Calls, Tool-Output, zweite Agent-Antwort, Goal-Bar und Composer) in 390×844 ohne Scrollen sichtbar ist.

**Routen im Dummy**: `?screen=chat|nav|calendar|settings|login` und `?theme=dark|light`, kombiniert als Query-Parameter. Jeder Screen hat eine eigene Rail-Belegung (`chat`: Sitzung, `nav`: Projekt/Betrieb, `calendar`: Tag + Woche, `settings`: Konfiguration + Kontrastwerte).

## 4. Typografie

Beide Schriften liegen lokal in `fonts/` (SIL Open Font License, Lizenztexte daneben) und werden per `@font-face` geladen – keine externen Requests:

- **Inter** – `fonts/inter-latin-normal.woff2`, variabel 100–900, Latin-Subset. Prosa, Titel, Buttons, Labels.
- **Geist Mono** – `fonts/geistmono-latin-normal.woff2`, 400, Latin-Subset. Zahlen, IDs, Dateipfade, Cron, Tasten, Zeitstempel, Status-Meta.

| Rolle | Größe / Gewicht | Schrift |
| --- | --- | --- |
| Marke / Login-Titel | 13 px 700 / 34 px 700 | Inter |
| View-Titel | 16 px 650 | Inter |
| Sitzungstitel | 15 px 650 | Inter |
| Chat-Prosa | 12.5–13 px, Zeilenhöhe 1.5 | Inter |
| Tabellenzellen | 11.5 px | Inter |
| Tabellenkopf / Labels | 9–9.5 px, Versalien, +0.06 em | Geist Mono / Inter 600 |
| Meta, Chips, Zeitstempel | 8.5–10.5 px | Geist Mono (teils Inter 500) |
| KPI-Wert | 21 px 500, `tabular-nums` | Geist Mono |
| Mobil | Prosa 11–12.5 px, Tab-Labels 9.5 px, Meta 8–10 px | beide |

Regel: Zahlen, die man vergleicht, stehen in Geist Mono mit `font-variant-numeric: tabular-nums`; Fließtext bleibt Inter. Kein Text wird unter 8 px gesetzt; die kleinste Kombination (Light-Akzent auf Hintergrund) erreicht 4,53:1.

## 5. Farbsystem

Alle Farben sind Tokens auf `:root` bzw. `html[data-theme="light"]`.

| Token | Slate (dunkel) | Newsprint (hell) | Verwendung |
| --- | --- | --- | --- |
| `--bg` | `#171B20` | `#EDF0F3` | Arbeitsfläche, Eingabefelder, Chips |
| `--panel` | `#1F252C` | `#FFFFFF` | Sidebar, Topbar, Rail, Karten, Tabellen |
| `--raised` | `#2A323B` | `#F4F6F8` | Hover, aktive Zeilen, Kalender-Events, Code |
| `--raised-2` | `#323C47` | `#E4E9EE` | Track/aktive Flächen (z. B. Switches) |
| `--border` | `#343E49` | `#C7D0D9` | 1-px-Trenner, Kartenrahmen |
| `--border-strong` | `#4A5764` | `#98A5B3` | Eingabefelder, Dialoge, Drawer, Schalter |
| `--grid-line` | `#2A323B` | `#DEE4EA` | Kalender-Slots, Feiertags-Hatch |
| `--text` | `#E7ECF1` | `#12171C` | Primärtext |
| `--muted` | `#9AA7B4` | `#4B5563` | Sekundärtext, Meta, Platzhalter |
| `--accent` | `#FF6B3D` | `#C2410C` | Vermilion: Aktion, Aktiv, Jetzt |
| `--accent-ink` | `#171B20` | `#FFFFFF` | Text auf Akzentfläche |
| `--accent-soft` | `#3B241C` | `#FCE9E1` | Akzent-Chips, aktive Events |
| `--accent-soft-text` | `#FFB59C` | `#9A3412` | Text auf Akzent-Chip |
| `--info` | `#74B9FF` | `#1D4ED8` | Info, Links, Sekundärstatus |
| `--info-soft` | `#1C2E42` | `#E3ECFC` | Info-Chips, Info-Events |
| `--info-soft-text` | `#A9D4FF` | `#1E40AF` | Text auf Info-Chip |
| `--success` | `#5AD68F` | `#166534` | Grün: OK, Aktiv, Verbunden |
| `--warn` | `#F2B84B` | `#92400E` | Läuft / Warnung (z. B. `task`) |
| `--danger` | `#FF8080` | `#B91C1C` | Fehler, Blockiert, Löschen |
| `--scrim` | `rgba(8,11,14,.72)` | `rgba(18,23,28,.45)` | Overlay-/Drawer-Hintergrund |
| `--shadow` | `0 16px 44px rgba(0,0,0,.46)` | `0 16px 44px rgba(18,23,28,.20)` | nur Dialog und Drawer |
| `--focus-on-accent` | `#74B9FF` | `#1D4ED8` | Fokusring auf Akzentflächen |

**Berechnete Kontrastwerte (WCAG 2.x, gerundet):**

| Paar | Slate | Newsprint |
| --- | --- | --- |
| Text / Grund | 14,55:1 | 15,76:1 |
| Text / Panel | 13,00:1 | 18,03:1 |
| Text / Raised | 10,92:1 | 16,64:1 |
| Muted / Grund | 7,05:1 | 6,61:1 |
| Muted / Panel | 6,30:1 | 7,56:1 |
| Muted / Raised | 5,29:1 | 6,98:1 |
| Akzent / Grund | 6,11:1 | **4,53:1** |
| Akzent / Panel | 5,46:1 | 5,18:1 |
| Akzent / Raised | 4,59:1 | 4,78:1 |
| Info / Grund | 8,34:1 | 5,86:1 |
| Info / Panel | 7,45:1 | 6,70:1 |
| `accent-ink` / Akzent | 6,11:1 | 5,18:1 |
| `accent-soft-text` / `accent-soft` | 8,48:1 | 6,22:1 |
| `info-soft-text` / `info-soft` | 8,92:1 | 7,34:1 |
| Success / Panel | 8,42:1 | 7,13:1 |
| Warn / Panel | 8,63:1 | 7,09:1 |
| Danger / Panel | 6,36:1 | 6,47:1 |

Der engste Wert ist Newsprint-Akzent auf `--bg` (4,53:1, z. B. „OMP“-Label im Transkript). Deshalb darf `--accent` im hellen Theme nicht weiter aufgehellt werden. Verifiziert wurden 3.646 Textknoten und 42 Eingabewerte über 30 Seiten: **0 Verstöße**, Minimum 4,53:1.

## 6. Dichte & Raster

- Zeilen: Tool-Call 27 px, Tabellenzeile ca. 28–30 px, Sidebar-Sitzung 30 px, KPI-Kachel mit 21-px-Wert, Tages-Agenda 58 px mobil.
- Abstände: 2/4/6/8/10/14 px; vertikale Raster in Kalender und Tabellen mit `minmax(0, 1fr)`, damit nichts überläuft.
- Einheiten: 18-px-Zeilen in Einstellungen, 26–28 px hohe Buttons/Inputs auf Desktop, 44 px auf Mobil.
- Überlauf: Tabellen liegen in `.tbl-wrap` mit horizontalem Scroll (`overflow-x: auto`); Session-Titel werden einzeilig mit Ellipsis + `title` gekürzt.
- Leerraum ist kein Selbstzweck: Die 896-px-Mitte wird bei Chat komplett von Transkript + Composer genutzt, bei Nav/Settings von Tabellen bzw. Formularzeilen.

## 7. Oberflächen, Radien, Elevation

- **Flach und opak**: Panels liegen als 1-px-gerahmte Flächen auf `--bg`; verschachtelte Flächen nutzen `--raised` statt Schatten.
- **Radien 2–6 px**: 2 px für Meter/Feiertags-Badge, 3 px für Chips/Events/Tool-Output, 4 px für Buttons/Inputs/Karten/Tabellen, 6 px für Dialoge. Keine Pillen, keine großen Rundungen.
- **Elevation nur wo nötig**: Dialog (`--panel`, `--border-strong`, `--shadow`) und Rail-Drawer; ansonsten Trennung ausschließlich über Linien und Flächenwechsel.
- **Fokus**: `:focus-visible` mit 2 px solider Outline in `--accent` (Offset 2 px; in Sidebar-/Tab-Zeilen und Kalender-Events nach innen mit −2 px, damit nichts abgeschnitten wird; auf Primärbuttons `--focus-on-accent`). Gemessen: 2 px, solid, sichtbar per Tastatur.
- **Schalter**: 34×18-px-Track, 14-px-Knopf, `role="switch"`/`aria-checked`; Klickfläche auf Mobil 44×44.
- **Kontrastflächen**: Feiertage als 135°-Hatch in `--grid-line`, Hinweis-Badge „Feiertag“; Login-Mast mit minimalem Flächenton.

## 8. Icon-Stil

16×16-px-Inline-SVGs, `viewBox="0 0 16 16"`, `currentColor`, 1,7-px-Stroke mit runden Enden; einige Glyphen (Grid, Chat, Kalender, Folder, Bolt, Mond) sind solide gefüllte Formen. Keine Icon-Font, keine externen Bilder (0 `<img>`-Tags, 92 SVGs allein im Chat-Screen). Icon-Buttons sind 28×28 px auf Desktop und 44×44 px auf Mobil, jeder mit `aria-label`.

## 9. Motion

- Tokens: `--dur: 120ms`, `--ease: cubic-bezier(.2,0,0,1)`.
- Hover/Fokus/Theme-Flächen: 120 ms; Dialog (Opazität + 4-px-Translate) 140 ms; Rail-Drawer 150 ms; Fortschrittsbalken/Chips wechseln ohne Bounce.
- Keine Endlos-Animationen, keine Parallaxe, keine Gradient-Bewegung.
- `prefers-reduced-motion: reduce` setzt `transition/animation: none !important` für alle Elemente; der Dialog schließt dann synchron. Zusätzlich schaltet der Schalter „Bewegung reduzieren“ `html[data-motion="reduced"]` und deaktiviert dieselben Übergänge (im Dummy getestet).

## 10. Screen-Inventar

| Screen | Query | Inhalt | Desktop-PNG | Mobil-PNG |
| --- | --- | --- | --- | --- |
| Chat | `?screen=chat` | Session-Head, Run 04 mit 6 Tool-Calls, Tool-Output, 2 Agent-Antworten, Goal-Bar, Composer mit Chips; Rail: Sitzung, Subagenten, Dateien, Termine | `desktop-chat-{dark,light}.png` | `mobile-chat-{dark,light}.png` |
| Arbeitspult (`nav`) | `?screen=nav` | 4 KPIs, Sitzungstabelle (8), Scheduled-Tasks-Tabelle (5), mobile Karten-Feeds; Rail: Projekt, Worktrees, Bots, Skills/Plugins | `desktop-nav-{dark,light}.png` | — |
| Kalender | `?screen=calendar` | Wochenraster Mo–Fr 08–18 mit 7 Terminen, Jetzt-Linie 11:42, Feiertags-Hatch, Aufgaben + Cron-Spalte; mobil Tagesstreifen + Agenda | `desktop-calendar-{dark,light}.png` | `mobile-calendar-{dark,light}.png` (zweite Mobil-Ansicht) |
| Einstellungen | `?screen=settings` | 7 Kategorien (Modelle, Darstellung, Quick Phrases, Zugriff, Accounts, Skills, Plugins), Rollen-Tabelle, Provider, Kontrast-Rail | `desktop-settings-{dark,light}.png` | — |
| Anmelden | `?screen=login` | Bonus: Masthead links, Formular rechts, lokaler Hinweis | `desktop-login-{dark,light}.png` | — |

Die mobile Rail ist über den Panel-Button in der Topbar in jedem Screen als Slide-over erreichbar (nicht als eigenes PNG, da Zustand statt Screen).

## 11. Click-Dummy & Interaktionen

Der Dummy ist eine einzige statische Seite ohne Build und ohne Abhängigkeiten; das Head-Skript liest `screen` und `theme` vor dem ersten Paint, `app.js` rendert Listen, Tabellen, Kalender, Einstellungen und Rail aus lokalen Daten.

- **Theme**: `#themeToggle` wechselt Slate ↔ Newsprint sofort (`data-theme`, Labels, Kontrastwerte in der Settings-Rail); Segmente in Einstellungen → Darstellung setzen Slate/Newsprint/System (`aria-pressed`). Navigation erhält `?theme=`.
- **Navigation**: Sidebar-Links, mobile Tabs und `[data-go]`-Buttons wechseln den Screen per URL-Parameter; aktive Links/Tabs bekommen `aria-current="page"`.
- **Chat**: Projektbäume klappen ein/aus; Modell-, Rollen- und Tool-Chips rotieren per Klick; Thinking-Chip schaltet `aria-pressed`; „Senden“ hängt die Composer-Nachricht als User-Block plus „RUN 05“-Zeile an, leert das Feld und setzt das Button-Label kurz auf „Gesendet“.
- **Kalender**: Tagesköpfe und mobile Day-Chips wechseln den aktiven Tag; „Heute“, ‹/› blättern; Termin-Klick öffnet den Dialog (Titel, Chip, Zeit, Ort, Teilnehmer, Beschreibung, Agenda). Der Dialog hat `role="dialog"`, `aria-modal="true"`, Fokusfalle (Tab/Shift+Tab), schließt per `Esc`/Button/Backdrop und gibt den Fokus an den Auslöser zurück. „Neuer Termin“ öffnet ein Formular mit 5 Feldern. Task-Namen öffnen den Scheduled-Task-Dialog.
- **Arbeitspult**: Task-Schalter togglen `aria-checked`, Status-Chip („Aktiv“/„Pausiert“) und Cron-Meta; „Aktualisieren“ bestätigt kurz mit „Aktualisiert 11:42“.
- **Einstellungen**: Kategorien wechseln Panes (`role="tab"`/`aria-selected`); Quick Phrases hinzufügen/löschen; Passwort-Button schreibt „Gespeichert · 11:43“ (bzw. „Mindestens 12 Zeichen“); Accounts trennen/verbinden; „Speichern“ bestätigt, „Zurücksetzen“ lädt den Screen neu.
- **Befehlspalette**: `Strg/⌘ + K` oder Klick auf die Topbar-Suche öffnet sie; Eingabe filtert live; `Enter` führt den ersten Treffer aus (Navigation, Theme-Wechsel, Rail); `Esc` schließt.
- **Mobil**: Tab-Bar navigiert; `#railToggle` öffnet den Drawer (Fokus hinein, `aria-expanded`), `Esc`/Scrim schließt und gibt den Fokus zurück; Login-Formular führt per Submit in den Chat.
- **Barrierearmut**: sichtbarer 2-px-Fokusring, `aria-label` an allen Icon-Buttons und Schaltern, `role="status"` an Speicherhinweisen, Fokusfalle in Dialog und Drawer. Keine Speicherung (Reload setzt alles zurück).

## 12. Verifikation (gemessen, nicht geschätzt)

`taskset -c 0,1 node verify.mjs` prüft 3 Viewports (1440×900, 1024×768, 390×844) × 2 Themes × 5 Screens = **30 Seiten** und schreibt `checks.json`:

| Check | Ergebnis |
| --- | --- |
| Externe Requests | 0 (nur `file:`/`data:`) |
| Konsolen-/Seitenfehler, fehlgeschlagene Requests | 0 / 0 / 0 |
| Horizontaler Überlauf | 0 px Abweichung auf allen 30 Seiten |
| Touch-Ziele 390×844 | 160 Controls gemessen, Minimum 44×44 px, 0 Verstöße |
| Kontrast | 3.646 Textknoten + 42 Eingabewerte, 0 unter AA, Minimum 4,53:1 |
| Lokale Schriften | Inter + Geist Mono geladen; per CDP tatsächlich gerendert (Inter 242 Glyphen, Geist Mono 55) |
| Icons | 92 Inline-SVGs, 16×16, 0 `<img>` |
| Accessible Names | 0 unbeschriftete Controls über 30 Seiten |
| Motion | normal 140 ms Dialog / 120 ms Buttons, `cubic-bezier(0.2, 0, 0, 1)`; reduziert 0 s inkl. sofortigem Dialog-Schließen; Settings-Schalter setzt `data-motion="reduced"` |
| Fokus | Tastatur-Tab: 2 px solide Outline, `:focus-visible` |
| Interaktionen | 14/14 (Theme, Settings-Segmente, Kategorien/CRUD, Task-Toggle, Befehlspalette inkl. Filter + Enter, Termin-Dialog inkl. Fokusfalle/Esc, Neuer Termin, Tagesnavigation, Composer, Sidebar-Navigation, mobiler Drawer, mobile Tabs, 1024er Drawer) |
| PNGs | 14/14 vorhanden, exakte Maße, 2.198.381 Bytes gesamt (~2,1 MiB; 55–247 KB je Bild) |

Screenshots wurden mit `capture.mjs` (dasselbe Chrome/Playwright, `deviceScaleFactor: 1`, `taskset -c 0,1`) erzeugt und in `manifest.json` mit Breite, Höhe, Bytes und Beschreibung gelistet. `verify.mjs` prüft die PNG-Header gegen die Sollmaße und den Manifest-Abgleich.

## 13. Stärken & Schwächen

**Stärken**

- Maximale Information pro Pixel bei klarer visueller Hierarchie; Status, Läufe und Termine sind auf einen Blick erfassbar.
- Echte Tabellen und ein echtes Wochenraster statt generischer Karten; `tabular-nums` und feste Spalten machen Vergleiche schnell.
- Farbsystem mit wenigen semantischen Rollen; Kontrastwerte sind berechnet und gemessen (AA überall).
- Ruhige, flache Flächen mit 1-px-Linien; Motion kurz und funktional; Offline-Fähigkeit ohne Build.
- Mobil kein „zusammengeschrumpftes Desktop“, sondern Tages-Feed mit vollständig sichtbarem Run und 44-px-Zielen.

**Schwächen**

- Die Dichte ist für Gelegenheitsnutzer zunächst überwältigend; 8–10-px-Meta-Text ist klein (Kontrast erfüllt AA, aber Sehkomfort ist begrenzt).
- Lange Sitzungstitel werden in Sidebar/Tabellen abgeschnitten (nur per `title`/Screenreader vollständig).
- Mobil gehen Tabellenvergleiche verloren; der Kalender zeigt nur einen Tag, nicht die Woche.
- Das Kalenderraster ist eine feste 5-Tage-Woche; überlappende Termine müssten für echte Daten seitlich aufgeteilt werden (im Dummy nicht nötig).
- Login und Speichern sind Demo-Verhalten ohne Persistenz.

## 14. Aufwand & Risiko

- **Umsetzungsaufwand: mittel.** Das Designsystem ist kompakt (Tokens, Inter/Geist Mono, 1-px-Flächen, Radien 2–6). Der Aufwand liegt in den dichten Komponenten: Tabellen mit Spalten-Prioritäten, Kalenderraster mit Event-Positionierung, Slide-over mit Fokusfalle, 7 Settings-Panes sowie Theme-Umschaltung ohne Layoutsprung. Schätzung für Produktionsreife inkl. Tests: 3–5 Entwicklungstage.
- **Risiken**: (1) Dichte ohne Disziplin kippt schnell in Enge – Abstände und Typo-Skala müssen als Tokens verteidigt werden. (2) Der hellen Akzentfarbe `#C2410C` bleibt wenig Kontrastluft auf `--bg` (4,53:1). (3) Echte Daten bringen lange Titel, viele parallele Events und lange Tool-Ausgaben – dafür braucht es Ellipsis-/Wrap-Regeln und ggf. Virtualisierung. (4) Native `<select>`-Darstellung unterscheidet sich je nach Browser/OS. (5) Kleine Schriftgrößen erfordern sauberes Font-Rendering (Inter hilft, ist aber kein Freibrief).

## 15. Eignung Alltag & Mobil

- **Alltag (Desktop): sehr gut.** Broadsheet ist für Power-User gebaut, die mehrere Sitzungen, Scheduled Tasks und Termine parallel im Blick behalten – insbesondere 1280–1920 px. Bei 1024 px bleibt es mit Drawer-Rail voll funktionsfähig.
- **Mobil: gut für Triage.** Lesen, Status prüfen, kurz antworten, Termine ansehen, Tasks pausieren: alles mit 44-px-Zielen und Bottom-Tabs machbar. Für Tabellenvergleiche, Drag-&-Drop im Kalender oder lange Konfigurationen bleibt Desktop der bessere Ort.

## 16. Abgrenzung

**Zur alten Werkhalle**: Die Werkhalle arbeitet mit Fast-Black `#08090b`, Zero-Radius-Hairlines, Mint `#34e3a0`, Stack Sans Notch, `// LABEL //`-Kommentaren in Geist Mono, Elevation über weiße Alpha-Schichten und Wafer-Gradient-Motion. Broadsheet ersetzt das durch warmes Slate `#171B20` bzw. Newsprint `#EDF0F3`, Vermilion `#FF6B3D` als einzigen Handlungsakzent, echte 1-px-Rahmen mit Radien 2–6 px, Inter für Prosa und Geist Mono nur für Zahlen/Code – ohne Alpha-Stapel, ohne Gradient-Bewegung, ohne Kommentar-Deko.

**Zu den anderen Richtungen**:

- *Editorial Paper*: arbeitet mit Serif-Typografie und redaktionellem Weißraum; Broadsheet bleibt serifenlos, tabellarisch und dicht.
- *Command-first*: stellt die Befehlspalette ins Zentrum; bei Broadsheet ist sie ein Sekundärwerkzeug (`Strg K`), die Panes tragen den Alltag.
- *Spatial Glass*: nutzt Blur, Transluzenz und Tiefe; Broadsheet ist opak, flach und linienbasiert.
- *Bento Cards*: organisiert in unabhängigen Kacheln; Broadsheet in durchgehenden Spalten, Tabellen und Rails mit festen Achsen.
- *Timeline*: erzählt chronologisch in einem Feed; Broadsheet zeigt Chat, Tabelle und Kalender gleichzeitig nebeneinander.

## 17. Offene Lücken (bewusst außerhalb des Dummies)

- Keine Persistenz, kein Backend, keine echten Agenten/Tool-Calls; „Senden“, „Speichern“, „Verbinden“ und Login sind lokale UI-Zustände.
- Kalender: nur 5-Tage-Woche 08–18 Uhr (kein 6-Wochen-Wafer, kein Drag-&-Drop, keine Überlappungs-Lanes, keine Zeitzonenlogik außer dem Label „CET“).
- Befehlspalette kennt sieben Befehle (Navigation, Theme, Rail) – keine Sitzungssuche über den statischen Baum hinaus.
- Keine i18n-Umschaltung (Texte deutsch mit englischen Fachbegriffen), keine RTL-Unterstützung.
- Kein automatisierter Screenreader-Durchlauf und kein axe-Scan; geprüft wurden Kontrast, Fokusring, Fokusfalle, Esc-Rückgabe, `aria-label`-Abdeckung und Touch-Größen.
- Schrift-Subset ist Latin; weitere Schriften (z. B. Kyrillisch, CJK) müssten als zusätzliche lokale WOFF2 ergänzt werden.
