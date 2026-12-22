# Atelier × Original × Mosaik — Konzept, Layout-Schloss und Nachweise

**Item:** #114 (Full Design Reset, Konzept-Exploration) · **Datum:** 2026-12-21 · **Status:** Offline-Click-Dummy (statisch, keine Build-Kette, keine externen Requests)
**Pfad:** `docs/design/2026-12-full-reset/concepts/atelier-original-mosaik/`
**Layout-Referenz:** `docs/design/2026-12-full-reset/evidence/original-layout/layout-contract.json` (19 Screens, 190 Controls) + `evidence/ist/`
**Basis:** `concepts/atelier-v2/` (Shell, Tokens, Flow, Barrierefreiheit; Stand inkl. v2-Fixes) + additive Mosaik-Schicht (`mix.css`, Bento-Widgets)

## Leitidee

**Original-Shell im Atelier-Papier, mit Mosaik-Modulen im Inhalt.** Der Click-Dummy zeigt die komplette omp-web-Oberfläche — Navigation, Rail, Sidebar, Topbar, Chat, Composer, Kalender-Toolbar, Datei-Explorer, Settings, Login, Mobile-Nav-Grid und Drawer — in exakt der Position, Reihenfolge, Gruppierung, Beschriftung und Funktion des Originals. Die visuelle Sprache und der Flow kommen von **Atelier v2** (Editorial Paper / Night Studio, Terrakotta, P052/Inter/Geist Mono, ruhige Bewegung, sichtbarer Fokus, AA-Kontrast). **Mosaik** steuert additiv modulare Bento-Kacheln und Widgets bei — ausschließlich innerhalb bestehender Content-Flächen (Projekte, Statistik, Geplante Aufgaben, Day-Sheet), nie in der Chrome.

| Token | Light (Editorial Paper) | Dark (Night Studio) |
|---|---|---|
| `--bg` | `#FAF6EE` | `#1B1916` |
| `--surface` / `--surface-2` | `#FFFDF8` / `#F3EDE2` | `#24211D` / `#2C2722` |
| `--ink` / `--muted` | `#241F19` / `#6B5F51` | `#EFE7DA` / `#AFA292` |
| `--accent` / `--on-accent` | `#9E421C` / `#FFFDF8` | `#E5966A` / `#241F19` |
| `--focus` | `#1F5C8A` | `#F2B78C` |

Typografie: **P052/Palatino** (Serif, Titel/Antworten), **Inter** (UI/Fließtext, lokal), **Geist Mono** (Labels/Meta/Chips, lokal). Bewegung 120–220 ms mit `cubic-bezier`, `prefers-reduced-motion: reduce` → 0,01 ms. Alle Textflächen sind solide (keine Verläufe, Bilder, Blur oder Transparenz unter Text).

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Original-Markup in Atelier-v2-Struktur + Mosaik-Content-Blöcke (Widget-Reihe, KPI-Bento, Bento-Task-Liste), `mix.css` nach `styles.css` |
| `styles.css` | Atelier-v2-Tokens/Layout/Komponenten (Basis + Konzept-Fix Kopfstreifen für den mobilen Nav-Schließen-Button) |
| `mix.css` | Additive Mosaik-Schicht: Bento-Grid, Widgets/KPI-Tints, Kartenmaterial, Pfad-Tiles, mobile 44-px-Ziele |
| `app.js` | Zustand, URL-Routing, Kalender, Dialoge, Tasks, Settings, Suche, Fokus-/Overlay-Management (nur Titel angepasst) |
| `fonts.css`, `fonts/` | Lokale Schriften (Inter Variable, Geist Mono, Latin-Ext, OFL-Texte) |
| `render.mjs` | 41 Screenshots (1440×900 + 390×844, dark + light, Mosaik-Showcases) → `png/` + `manifest.json` |
| `verify.mjs` | Automatische Prüfung (Statik, Runtime, Kontrast, Überlauf, Touch, Layout-Invarianten, Interaktionen, Fokus, Motion, Mosaik-Guards, Button-Parität) → `checks.json` |
| `manifest.json` / `checks.json` | Screenshot-Manifest (Bytes/SHA-256/Dimensionen) und Prüfergebnisse |
| `png/` | 41 PNGs (25 Desktop 1440×900, 16 Mobile 390×844; 14 Mosaik-Showcase-Shots auf Projekte/Statistik/Geplant/Kalender-Day-Sheet) |

Aufruf (aus Repo-Root, Build-Lock + 2 Kerne):

```bash
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-original-mosaik/render.mjs'
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-original-mosaik/verify.mjs'
```

## Was bleibt Original

Alle Screens, Flächen und Controls des Originals bleiben in Position, Reihenfolge, Beschriftung und Funktion erhalten. **Kein Original-Button, keine Kalender-Layoutstruktur und keine Navigation wurde verschoben, ersetzt, entfernt oder umgeordnet**; Mosaik ist strikt additiv.

- **Shell:** Rail 72 px links (`#rail`, neue Sitzung + Nav-Icons + Settings), Sidebar 320 px (`#session-sidebar`, Suchen/Bots/Projekte/Sessions), Topbar 48 px; Main beginnt bei x=392. Sidebar-Collapse über `#rail-sidebar-toggle` unverändert.
- **Navigation:** Rail-Reihenfolge Projekte, Kalender, Geplant, Skills, Newsletter, Statistik; alle Session-Einträge, Bots-/Projekt-Gruppen, Settings-Einstieg; aktive Zustände über `aria-pressed`/`is-active`; Deep-Links `?view=…`.
- **Chat:** Transcript-Spalte 760 px zentriert, Rollen-/Meta-Zeilen, Nachrichten-Aktionen (KOPIEREN, AB HIER BEARBEITEN, NEUE SESSION), Composer (bis 840 px, zentriert) mit DEMO PRO / HIGH / DEFAULT-Pillen, KOMPRIMIEREN, Signalton-Schalter, Anhängen (Bild/Datei), Senden; Empty-State „Neue Sitzung“ mit fokussiertem Composer.
- **Explorer:** Datei-Panel rechts (575 px) mit Tab `README.md` + Close (Tab), Kopf mit Dateiname, Source/Preview/Edit-Umschalter, Download, Close, Datei-Body; Chatspalte schrumpft daneben, Composer überlappt nicht.
- **Kalender:** Toolbar-Reihenfolge Zurück · Heute · Weiter · Monat/Woche/Tag · ICS importieren · Erinnerungen erlauben · + Neuer Termin; Monatsraster 7×6 (Mo–So, 42 Zellen), Wochen-/Tagesansicht, Termin-Chips, Day-Sheet (Datum + Terminanzahl, Top-X „Tagesübersicht schließen“, Terminliste, + Termin hinzufügen, Schließen), Event-Dialog (Titel, Ganztägig, Beginn, Ende, Ort, Farbe, Notiz, Abbrechen, Termin speichern; Atelier v2 ergänzt „Löschen“) mit Esc/Fokusfalle.
- **Geplante Aufgaben:** Kopf „Geplante Aufgaben“ + Summary „3 Aufgaben · 2 aktiv · 1 pausiert“ + Button „Neue geplante Aufgabe“; drei Task-Karten in Original-Reihenfolge (Täglicher Build-Check, Wochen-Newsletter KI, Monatliches Backup-Protokoll) mit Aktionszeile (Switch Aktiv/Aktivieren, Bearbeiten, Jetzt ausführen, Kebab-Menü) und Meta-Zeile (Nächster Lauf, Letzter Lauf, Demo-Hinweis); Task-Dialog „Neue geplante Aufgabe“.
- **Projekte:** Kopf „Projekte“ + Suchfeld „Projekte durchsuchen …“; Leiste `.projects-bar` mit Filter-Tabs „Alle 2“ / „Sofort 1“ / „Nice to have 1“ (links) und „+ Neues Projekt“ (rechts); Gruppen, zwei Projektkarten mit Status „Kein Git-Repository“, Kennzahlen (Aufgaben/Chats/Größe), Pfadzeile und Aktionen „Öffnen →“ und Trash.
- **Statistik:** Kopf „Nutzung & Statistik“ und Zeitraum-Tabs „24 Std.“ / „7 Tage“ / „30 Tage“ / „90 Tage“ (Original-Reihenfolge und -Funktion).
- **Skills / Newsletter:** Original-Köpfe, Karten und Leerzustände.
- **Settings:** Fenstergeometrie (Breite min(1180, 95vw), zentriert), 3-spaltig: linke Sidebar (`omp /settings`, Titel „Settings“, Pfad, Suchfeld „Search /settings“, Nav in Original-Reihenfolge Models, Themes, Skills, Plugins, MCP, Access, Accounts, Quick phrases, Scheduled tasks, Chat, Animations + OMP-settings-Gruppe, Top-Close „×“), mittlere Provider-/Rollen-Spalte (im Models-Tab) und Inhalts-Spalte; Footer Abbrechen/Speichern, Theme-Auswahl (2 Karten).
- **Login / Recover:** Auth-Screen mit Marke „π omp“, „Local · No telemetry“, Hero, Username/Password + Show, Sign in, Forgot password?, Footer-Hinweise.
- **Mobil:** Rail/Sidebar ausgeblendet, Mobile-Nav-Grid 3×3 (Chat, Projekte, Kalender, Geplant, Skills, Newsletter, Statistik, Einstellungen, + Neu) mit Schließen-Button im Kopfstreifen, Drawer 320 px mit Tabs Chats/Dateien, Scrim, inert/aria-hidden auf Topbar, Main und File-Pane (Nav) bzw. Rail und Main (Drawer), Fokusfalle und Esc-Rückgabe.

## Was kommt von Atelier v2

Atelier v2 liefert Tokens, Typografie, Material und Flow; Layout und Beschriftungen bleiben dabei unangetastet.

- **Tokens & Themes:** Editorial Paper (`#FAF6EE`) und Night Studio (`#1B1916`), Terrakotta `#9E421C`/`#E5966A`, solide Flächen, `--shadow-1/2`, `--ease`; Theme-Umschalter in der Topbar mit URL-Sync (`?theme=`).
- **Typografie:** P052-Serif für Titel/Antworten, Inter für UI/Fließtext, Geist Mono für Labels/Meta/Buttons (Uppercase per CSS, DOM-Text unverändert), lokale Fonts inkl. Latin-Ext.
- **Alle Screens:** Papier-/Nachtflächen, Terrakotta-Akzente, runde Kanten, warme flache Schatten, ruhige 120–220-ms-Übergänge, AA-Kontraste in Light und Dark, sichtbarer `:focus-visible`-Ring (global + Rail/Sidebar/Kalenderzellen), Skip-Link.
- **Chat & Composer:** Editorial-Transcript (Serif-Antworten, Prozess-/Antwortblöcke), Pillen/Composer-Material (Composer bis 840 px), Lightbox (Dialogrolle, Fokusfalle, Esc-Rückgabe), Quick Search (Ctrl+K, Fokus, Esc-Rückgabe), Toasts.
- **Kalender & Dialoge:** Day-Sheet- und Event-Dialog als fokussierte Overlays mit Fokusfalle, Esc-Schließen, Fokus-Rückgabe; Toolbar-Buttons, Wochen-/Tagesraster und Event-Chips im Atelier-Material; Event-Dialog mit „Löschen“-Aktion.
- **Settings / Login / Recover:** 3-spaltiges Settings-Fenster (Sidebar, Provider-/Rollen-Spalte mit Suchfeld im Kopf, Inhalts-Spalte), Login-Karte (max. 460 px), Formularfelder, Fehlertexte, Footer-Buttons, Overlay inert/aria-hidden für die App, Fokusfalle.
- **Projekte / Geplante Aufgaben:** Projektkarten mit Git-/Statuszeile, Kennzahlen-Sub-Zellen, Pfadzeile und Aktionsfuß; `+ Neues Projekt` rechts in der Filterleiste; Task-Karten mit `task-title-wrap`, Meta-Zeile und einer Aktionszeile (Switch links, Buttons, Kebab rechts).
- **Mobil & A11y-Flow:** 44-px-Touchziele (inkl. Mosaik-Buttons), Drawer mit inert/aria-hidden, Mobile-Nav-Grid mit Schließen-Button und inert/aria-hidden auf Topbar/Main/File-Pane, Esc-Rückgabe, reduzierte Bewegung (`prefers-reduced-motion`) und Settings-Schalter, URL-Zustand (`?view=&theme=&overlay=&cal=&date=&file=&session=`).
- **Stats-Screen:** Original-Kopf + Tabs, darunter der neue KPI-Bento (siehe Mosaik).

## Was kommt von Mosaik

Mosaik ergänzt modulare Bento-Bausteine (12-Spalten-Grid, variable Spannen, Sub-Zellen, KPI-Kacheln, Fortschrittsbalken, Meter) — **additiv nur in bestehenden Content-Bereichen**. Alle Mosaik-Elemente tragen `mix-*`-Klassen in `mix.css`; die Chrome bleibt frei: **keine Mosaik-Widgets in Rail, Sidebar, Topbar, Composer, Kalenderraster, Kalender-Toolbar oder Mobile-Nav-Grid** (per Guard geprüft: 0 `[class*="mix-"]` in diesen Bereichen).

- **Projekte:** Zwischen `.projects-bar` und der Projektliste eine Bento-Widget-Reihe (5 Widgets: Heute „3 Termine“, Sitzungen „3“, Offene Tasks „2“, Nächster Termin „Di, 22.12.“, Status „Ruhig“) mit Tints und Sub-Zellen. Die beiden Original-Projektkarten werden zu Bento-Tiles mit Kopf (Tags, Status, Fortschrittsbalken), Git-Statuszeile, Kennzahlen-Sub-Grid (`.mix-sub-grid` mit Aufgaben/Chats/Größe), Pfad-Tile (`.project-card-path`) und Aktionsfuß (Öffnen → / Trash) — Tints Terra/Sage.
- **Statistik:** KPI-Bento mit 7 Kacheln im 12-Spalten-Raster (Zeile 1: Sitzungen 3, Nachrichten 3, Tokens 4, Kosten 2; Zeile 2: Turns je Sitzung 5, Kontext 4, Geplante Aufgaben 3) inkl. Balken (Werkhalle 4 / Kalender 2 / Lang 6), Kontext-Meter (11 %), Chips und Demo-Hinweis. Werte sind deterministisch aus den 3 Demo-Sitzungen in `app.js` abgeleitet („Demo-Vorschau“) — der Original-Leerzustand „Noch keine Sitzungen“ wird dafür bewusst als Showcase ersetzt (siehe Abweichungen).
- **Geplante Aufgaben:** Task-Karten als Bento-Kacheln (Spannen 7/5/12) mit getöntem `task-title-wrap` (Sage/Indigo/Terra), Sub-Zellen für Nächster Lauf, Letzter Lauf und Demo-Hinweis (`.task-meta`) sowie einer Aktionszeile (`.task-actions`); Switches, Buttons und Kebab bleiben in Original-Reihenfolge und -Funktion.
- **Kalender-Day-Sheet:** Termin-Einträge als Karten mit Farb-Tint je Terminfarbe (Akzent, Sage, Amber, Indigo, Rot) statt schlichter Zeilen; Datum, Terminanzahl, „+ Termin hinzufügen“ und „Schließen“ bleiben.
- **Chat / Settings / Login:** Nur Material (Radien, Kartenkanten, Tints) — keine neuen Widgets, keine verschobenen Controls; `mix.css` fügt dort keine Struktur ein.

## Layout-Mini-Abweichungen (dokumentiert)

Die folgenden Mini-Abweichungen sind bewusst, rein additiv bzw. Darstellungsdetails und ändern keine Position, Reihenfolge oder Funktion von Original-Buttons oder Navigation:

- Mini-Abweichung Day-Sheet: „Datum + Terminanzahl“ steht als Titel („Montag, 21. Dezember 2026“) plus Zähler („3 Termine“) statt als ein Label; die Termine stehen direkt als Mosaik-Karten in der Liste (Original-Terminliste).
- Mini-Abweichung Event-Dialog: Der Fuß enthält zusätzlich den Button „Löschen“ (Atelier-v2-Ergänzung; Original: Abbrechen, Termin speichern). Reihenfolge der Original-Buttons bleibt erhalten.
- Mini-Abweichung Login-Karte: Die Karte ist 460 px breit (Contract-Angabe ca. 420 px), zentriert; mobil volle Breite (Viewport − 24 px). Felder, Show, Sign in und Forgot password? bleiben unverändert in Reihenfolge und Funktion.
- Mini-Abweichung Composer: Transcript bleibt 760 px; der Composer läuft bis 840 px breit und zentriert (Atelier-v2-Maß). Alle Composer-Controls (Pillen, KOMPRIMIEREN, Signalton, Anhängen, Senden) bleiben unverändert in Reihenfolge und Funktion.
- Mini-Abweichung Mobile-Nav-Grid: Das Zellen-Label heißt „Statistik“ statt „STATS“; „+ NEU“ ist als sichtbare Glyphe „+“ (aria-hidden) mit Text „Neu“ und aria-label „+ Neu“ umgesetzt. Ergänzter Schließen-Button („Navigation schließen“) sitzt in einem eigenen 52-px-Kopfstreifen über dem 3×3-Raster, damit er keine Nav-Zelle überlappt (Konzept-Fix; Overlap-Prüfung 0).
- Mini-Abweichung Sidebar-Drawer: Gruppenlabels „// PROJEKTE //“ und „BOTS“ tragen ihre Zähler als Badge (1 bzw. 2); „Sessions“ bleibt als Listenkopf unverändert sichtbar.
- Mini-Abweichung Statistik: Statt des leeren Original-Panels („Noch keine Sitzungen“) zeigt der Screen die additive Mosaik-KPI-Bento mit Demo-Werten und Hinweis „Demo-Vorschau“; die Original-Zeitraum-Tabs (24 Std./7 Tage/30 Tage/90 Tage) schalten weiterhin nur `aria-pressed` und binden keine dynamischen Daten.
- Mini-Abweichung Projekte: Die Mosaik-Widget-Reihe (5 Widgets) sitzt zwischen `.projects-bar` (Filter + „+ Neues Projekt“) und Projektliste; die Projektkarten erhalten zusätzliche Sub-Zellen (Kennzahlen-Sub-Grid, Pfad-Tile, Fortschrittsbalken), blenden aber nichts Originales aus (Filter, Suche, Öffnen →, Trash, Status „Kein Git-Repository“).
- Mini-Abweichung Geplante Aufgaben: Die Karten werden als Bento-Kacheln (7/5/12) gerendert; der `task-title-wrap` ist getönt, die Meta-Zeile bleibt als `.task-meta` mit drei Sub-Zellen erhalten, die Aktionszeile (Switch Aktiv/Aktivieren, Bearbeiten, Jetzt ausführen, Kebab) ist unverändert in Original-Reihenfolge.
- Mini-Abweichung Kalender-Day-Sheet: Die Terminzeilen sind als Karten mit Tint statt als einfache Zeilen gestaltet; Reihenfolge und Bedienung („+ Termin hinzufügen“, „Schließen“, Esc-Rückgabe) bleiben identisch.

## Button-Parität gegen `layout-contract.json`

`verify.mjs` vergleicht die kanonischen Regionen (explorer-file-open, calendar-day-sheet, calendar-event-dialog, scheduled, settings-models, settings-themes, login, mobile-nav-grid, sidebar-drawer) gegen die `buttonLabels` in `evidence/original-layout/layout-contract.json` (inkl. DOM-/Positionsordnung; „Senden“ und „+ Neues Projekt“ sind wie in den Contract-Screenshots positionsflexibel). Fehlende Contract-Labels müssen als Abweichung in diesem Dokument stehen und werden dann als dokumentiert gewertet.

## Verifikation

`verify.mjs` prüft: Pflichtdateien, 0 externe URLs/Assets, 0 Secret-Muster, lokale Fonts, HTML-Integrität (IDs/Icons/`mix.css`-Reihenfolge), `manifest.json` + 41 PNGs (Bytes, SHA-256, Dimensionen, nicht leer, Mosaik-Showcases), `CONCEPT.md`-Struktur; Runtime 3 Viewports × 2 Themes × Screens (106 Loads; 0 externe Requests, 0 Console-/Page-Errors, 0 Overflow 1440×900/1024×768/390×844, 0 Kontrastverstöße + 0 unsichere, 44-px-Touchziele mobil, Theme-Umschalter, Rail-Navigation, Explorer-Dateipane, Kalender-Interaktionen inkl. Fokusfalle/Esc, Geplante Aufgaben (Toggles, Kebab, Dialoge, Bento 7/5/12), Projekte (Filter/Suche/Widgets/Karten), Statistik (KPI-Bento, Balken, Meter, Demo-Hinweis), Settings (Overlay/Esc/Fokus/3-Spalten), Lightbox/Quick Search, Mobile-Nav-Grid, Mobile-Drawer, Fokus-Sichtbarkeit, reduzierte Bewegung, Mosaik-Additiv-Guard); `checks.json` fasst alle Checks, Interaktionen, Parität, Layout-Invarianten und Metriken zusammen.

## Offene Punkte

- Statistik zeigt Demo-Werte aus den 3 Demo-Sitzungen (statisch); die Zeitraum-Tabs filtern nicht dynamisch (Click-Dummy).
- Kebab-Menü-Einträge und einzelne Demo-Aktionen lösen Toast-Hinweise aus, keine echten Serveraktionen; Login/Recover und Settings speichern nichts.
- Mosaik ist eine additive Content-Schicht in `mix.css`; die Original-Chrome bleibt bewusst frei von Mosaik-Widgets.
- `styles.css` entspricht der Atelier-v2-Basis bis auf zwei kleine Konzept-Fixes (Kopfstreifen für den mobilen Nav-Schließen-Button, damit keine Zelle überlappt).

## Side-by-Side: Original vs. Mosaik

Evidenz: [compare/COMPARE.md](compare/COMPARE.md) · [compare/png/](compare/png/) — 29 Paare (Original links, Mosaik rechts) + 4 Dreier-Bilder Original | Atelier v2 | Mosaik (`3way-projects/stats/scheduled/day-sheet-dark.png`), unskaliert, Stand 2026-12-22.
Mosaik-spezifisch: Bento-Widgets/-KPI/-Task-Kacheln, Day-Sheet-Tint-Karten, Panel-Header/Kopfstreifen; Abweichungen und Bewertung in `compare/COMPARE.md`.
