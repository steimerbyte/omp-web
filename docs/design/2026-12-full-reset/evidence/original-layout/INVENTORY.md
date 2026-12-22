# Original-Layout-Inventar (Item #114)

Stand: 2026-12-21 · Referenz-Build `6c0e95c` (Produktionsbuild, Demodaten, Wegwerf-HOME) · Quellen: `AUDIT.md`, `evidence/ist/*`, 35 PNGs in `evidence/ist/screenshots/`, gezielte Source-Greps (`SettingsConfig.tsx`, `ChatInput.tsx`, `CalendarView.tsx`, `ScheduledTasksView.tsx`). Maschinenlesbarer Vertrag: [`layout-contract.json`](layout-contract.json).

**Layout-Schloss:** Atelier v2 und `atelier-original-mosaik` dürfen Oberfläche, Kontraste, Typo-Größen, Abstände, Zustände und Flow ändern — **nicht** aber Position, Reihenfolge, Gruppierung oder Rolle der hier inventarisierten Elemente. Jede Ausnahme steht in `minimalDeviationsNeeded` (MD1–MD9) und braucht Begründung + QA-Parity-Nachweis.

## Original-Viewports

| ID | Maße | Rolle |
|---|---|---|
| desktop | 1440×900, DPR 1, dark/light | primäre Parity-Referenz |
| laptop | 1024×768, dark | Engpass Topbar/Clipping (U2) |
| mobile | 390×844, DPR 1, dark/light, Touch | Topbar 44 px, Nav-Grid, Drawer, Day-Sheet, Settings 371×802 |

## Globale Shell (Desktop)

- **Rail 72 px** links, volle Höhe. Oben: `π` (Logo), **Neu (+)**, **Projekte**, **Kalender**, **Geplant**, **Skills**, **Newsletter**. Unten: **Statistik**, **Einstellungen**, **Seitenleiste** (Toggle). Item-Trefferfläche 64×56 px.
- **Sidebar 320 px** links. Kopf: in Chat-Sessions Projektname + Chevron + `+` + Pfad; in Nicht-Chat-Views `Projekt auswählen …` + Pfad (Defekt U8). Danach in Reihenfolge: Suche (`Suchen` + `Ctrl+K`) → `BOTS 2` + `+` (Recherche-Bot, Release-Wächter) → `// PROJEKTE // 1` + Refresh + `+` → Projektzeile `omp-audit-project` (3, `+`, `…`) mit Sessions → `DATEI-EXPLORER` (Zähler 0, Collapse) mit Toolbar (Neu-Ordner, Refresh, Upload, Collapse), Breadcrumb `tmp / omp-audit-project`, Baum (`docs`, `src`, `package.json`, `README.md`).
- **Chat-Topbar 48 px** über der Main-Spalte. Links Titel + Pfad `/tmp/omp-audit-project`. Rechts in fester Reihenfolge: **Theme**, **Sprache**, **Session-Werkzeuge**, **Telemetrie CPU/RAM/GPU** (`CPU 47% 8c RAM 44% 31.3 GB GPU 48%`), **Token/Kosten/Kontext** (`14k 2k 84k <$0.01 11% · 14k/128k`), **Panel-Toggle**.
- **Dateipanel offen:** rechts 575 px (x=866, y=36, 864 hoch); Chat schrumpft auf 473 px.

## Globale Shell (Mobil 390)

- **Topbar 44 px:** links Grid-Menü (`Navigation öffnen`, 44×44) + Sidebar-Toggle (`Sidebar anzeigen`, 44×44); Mitte Titel/Pfad + kompakte Telemetrie/Kontext; rechts Theme, Sprache, Session-Werkzeuge, Panel-Toggle. Ist: scrollWidth 770 → Theme/Sprache/Session-Werkzeuge/Kontext offscreen (U1).
- **Nav-Grid 3×3:** CHAT, PROJEKTE, KALENDER, GEPLANT, SKILLS, NEWSLETTER, STATS, EINSTELLUNGEN, + NEU (9-px-Labels; NEWSLETTER läuft über; kein Scrim).
- **Sidebar-Drawer 327 px:** Tabs `CHATS` / `DATEIEN`; Header, Suche, Bots, Projekte, Sessions; 44-px-Ziele.

## Screen-für-Screen

### 1. Chat mit Session (`/?session=…`)

Shell 72 + 320 + 1048. Topbar 48 px mit obiger Rechts-Reihenfolge. Chat-Scroll 1048×718, **History max-width 760 px zentriert** (x=531, 140 px Gutter je Seite). Transkript: `// USER //` + Zeit → rechtsbündige User-Bubble → `PROZESSDETAILS · 1 NACHRICHT · 1 TOOL-AUFRUF` → `ANTWORT` + Zeit → `// AGENT // DEMO PRO` → Markdown-Body → Meta `2.975 in · 420 out · 18.000 cache R · $0.0018` → Aktionen **KOPIEREN** / **AB HIER BEARBEITEN** / **NEUE SESSION** → Quick-Phrases ZUSAMMENFASSEN, TESTS PRÜFEN, REVIEW, NÄCHSTER SCHRITT. Composer: Textarea (`Nachricht … Mit / für Befehle, mit @ für Dateien`), Button **Senden**; Footer links Bild-Anhang, Datei-Anhang, Modell `DEMO PRO`; rechts Thinking-Level `HIGH` (Session), Rolle `DEFAULT`, `KOMPRIMIEREN`, Signalton (28×28, title „Signalton bei Abschluss“), Kontext-Meter `KONTEXT` + `14K / 128K · 11%`.

### 2. Chat leer (`/?cwd=/tmp/omp-audit-project`)

Gleiche Shell; Sidebar zeigt aktives Projekt. Empty-State: `// NEW SESSION //` + `web v0.31.0 · omp v18.14.0`, Karte `π omp`, Quick-Phrases, Composer mittig-oben; Thinking-Level `AUTO`. Mobil: Composer 2-zeilig + Senden + Toolbar.

### 3. Explorer offen (Datei `README.md`)

Rail 72 + Sidebar 320 + Chat 473 + Dateipanel 575. Panel: Tab-Leiste (`README.md` + Close) / Kopf (Dateiname, Badge `MARKDOWN · 4 LINES · 51 B`, **Source** / **Preview** / **Edit**, **Download**, **Close**) / Inhalt. Composer 441 px mit `scrollWidth 476`: `DEMO PRO`/`HIGH` überlappen, `DEFAULT` ebenso; Hit-Test trifft `HIGH` (U3).

### 4. Kalender

- **Monat:** Toolbar links `‹` · `Heute` · `›` · `Dezember 2026` · `KW 52` · `· 21 Termine`; rechts `MONAT | WOCHE | TAG` (Segmented), `ICS IMPORTIEREN`, `ERINNERUNGEN ERLAUBEN`, `+ NEUER TERMIN`. Raster 7 Spalten Mo–So × 6 Wochen, Tageszahlen, gekürzte Event-Chips, Heute-Zelle 21.12. markiert, `+` pro Zelle (aria-label Datum + Tag). Mobil 55,7-px-Spalten, Chips 4–8 Zeichen (U6).
- **Woche:** gleiche Toolbar; Wochenkopf `KW 52 · 21.12.2026 – 27.12.2026` (x=546, 224 px breit, Text 279 px → abgeschnitten, U6); 7 Tagesspalten à 142 px (y=115, 48 px hoch); Ganztags-Zeile; Stundenraster 00–23; Heute-Spalte markiert; 15-min-Event `Adventskalender Türchen 21 · 08:00–08:15` = 137×12 px (U6).
- **Tag:** gleiche Toolbar (TAG aktiv), Tageskopf, Ganztags-Bereich + Stundenraster. Kein eigenes Desktop-Screenshot.
- **Day-Sheet mobil:** Datum, Terminanzahl, Terminliste (21.12.: 3 Termine), `+ Termin hinzufügen`, `SCHLIESSEN`.
- **Event-Dialog:** kompakt ~420 px, Titel `Neuer Termin`; Felder in Reihenfolge `TITEL`, `GANZTÄGIG`, `BEGINN`, `ENDE` (Datum/Zeit), `ORT`, `FARBE` (Farbpunkte + `BENUTZERDEFINIERT`), `NOTIZ`; Footer `ABBRECHEN` + `Termin speichern`.

### 5. Geplante Aufgaben (`/?view=scheduled`)

Header `Geplante Aufgaben` + rechts `Neue geplante Aufgabe`. Task-Karten: Status `AKTIV` (64×24), `Bearbeiten` (78×26), `Jetzt ausführen` (104×26), Kebab; Meta nächster/letzter Lauf. Demo: Täglicher Build-Check, Wochen-Newsletter KI, Monatliches Backup-Protokoll (deaktiviert). Defekte: rohe Cron-Ausdrücke, `/` am Zeilenende, kleine Touch-Ziele.

### 6. Projekte (`/?view=projects`)

Header `Projekte` + Suche `Projekte durchsuchen …` + `+ Neues Projekt`. Filter-Tabs `ALLE 2`, `SOFORT 1`, `NICE TO HAVE 1`; Sektionen `SOFORT 1`, `NICE TO HAVE 1`. Karten: Kicker, Status-Punkt, Name, `KEIN GIT-REPOSITORY`, AUFGABEN/CHATS/GRÖSSE, Pfad, `ZULETZT vor …`, `Öffnen →`, Trash.

### 7. Newsletter (`/?view=newsletters`)

Header `Newsletter` + `Neuer Newsletter`; Empty-State `Noch kein Newsletter` + Button `Neuer Newsletter`.

### 8. Skills (`/?view=skills`)

Kopf mit Rohpfad `/tmp/omp-audit-agent/skills`; zweispaltige Skill-Karten/Liste mit Toggle; Empty-State mit CTA (Demo). Exakte Karten-Labels nicht im gezielten Grep bestätigt → `[screenshot]`.

### 9. Statistik (`/?view=stats`)

KPI-Kacheln/Charts; Tabs 48×22 px; Demo-Ladezustand `Erste Synchronisierung läuft` + Spinner. Tab-Labels `[screenshot]`.

### 10. Einstellungen (Modal)

Fenster `min(1180px, 95%)` × 95 % (≈1180×855), 3-spaltig (Haupt-Nav | Unter-Nav/Sektionen | Inhalt), Top-Schließen `×`, Footer `Abbrechen` / `Speichern`. Haupt-Nav (Source-bestätigt): **Models**, **Themes**, **Skills**, **Plugins**, **MCP**, **Access**, **Accounts**, **Quick phrases**, **Scheduled tasks**, **Chat**, **Animations**. Zusätzlich 11 Server-Tabs (22 Nav-Punkte gesamt), u. a. `Model` (Dopplung zu Models), `Appearance`, `Interaction`, `Context` (Icons in `SettingsConfig.tsx` vorhanden; Einzelzuordnung nicht separat verifiziert). Kopf: `omp /settings`, Titel `Settings`, Suche `Search /settings`. Mobil: 371×802, 96-px-Schiene, 9-px-Labels (U7).

### 11. Login (`/login`) und Recover (`/recover`)

Zentrierte ~420-px-Karte. Header `π omp` links + `LOCAL · NO TELEMETRY` rechts; Eyebrow `// SINGLE OPERATOR INSTANCE //`; H1 `Welcome back`; Text; Karte `// SECURE ACCESS //` mit `USERNAME`, `PASSWORD` + `SHOW`, `Sign in`, `Forgot password?`; Footer `SINGLE OPERATOR INSTANCE` / `NO TELEMETRY · LOCAL SESSIONS ONLY`. Recover: gleiche ruhige Karte, langer Erklärungstext 13 px, 10-px-Footer; exakte Recover-Labels nicht verifiziert → `null`/`[screenshot]`.

## Element-Tabelle (Layout-Schloss)

| Element | Maß / Position / Reihenfolge | v2 darf nur visuell/Flow ändern |
|---|---|---|
| Rail | 72 px links; oben π, Neu, Projekte, Kalender, Geplant, Skills, Newsletter; unten Statistik, Einstellungen, Seitenleiste | Farben, Icons, Hover/Fokus, Trefferflächen ≥44 px; Reihenfolge/Items fix |
| Sidebar | 320 px; Kopf, Suche+Ctrl+K, BOTS 2, // PROJEKTE // 1, Sessions, DATEI-EXPLORER | Kopf in Nicht-Chat-Views auf aktives Projekt korrigieren (MD9); Blöcke/Reihenfolge fix |
| Chat-Topbar | 48 px; links Titel+Pfad; rechts Theme, Sprache, Session-Werkzeuge, Telemetrie, Token/Kosten/Kontext, Panel-Toggle | Kompaktierung/Kürzung bei 1024/mobil (MD2/MD3); Reihenfolge fix |
| Chat-History | max-width 760 px zentriert; User rechts, Agent links | Typo, Abstände, Markdown-Rendering, Wasserzeichen dezenter |
| Aktionen | KOPIEREN, AB HIER BEARBEITEN, NEUE SESSION; Quick-Phrases wie inventarisiert | ≥44-px-Hitboxen, Kontrast, Fokus; Labels/Reihenfolge fix |
| Composer | Textarea + Senden; Footer links Bild, Datei, Modell; rechts Thinking, Rolle, Komprimieren, Signalton, Kontext | 2-Zeilen-Umbruch bei 473 px (MD1), Abstände, Kontraste; Reihenfolge fix |
| Dateipanel | rechts 575 px; Tab, Name+Badge, Source/Preview/Edit, Download/Close, Inhalt | Typo, Kontraste, Panel-Breite nur via MD; Position fix |
| Kalender-Toolbar | links ‹, Heute, ›, Monatstitel, KW, Anzahl; rechts MONAT/WOCHE/TAG, ICS, Erinnerungen, + NEUER TERMIN | Icons/Typo/Kontraste, Tooltips; Reihenfolge fix |
| Kalender-Raster | Monat 7×6 Mo–So; Woche 7 Tage + Ganztags + 00–23; Tag; Day-Sheet; Event-Dialog | Wochenkopf-Umbruch (MD4), Event-Mindesthöhe (MD5), Monat-mobil-Kompaktierung (MD6); Struktur fix |
| Scheduled/Projekte/Newsletter/Skills/Stats | Header + Karten/Listen/Tabs/Empty-States wie oben | Touch-Ziele, Cron human-readable, Empty-State-Texte, Kontraste; Reihenfolge fix |
| Settings-Modal | 1180×855, 3-spaltig, 11 App-Sektionen + Server-Tabs, ×, Abbrechen/Speichern | Lesbarkeit, Gruppierung Models/Model, mobil breitere Nav (MD8); Rahmen/Sektionen fix |
| Login/Recover | ~420-px-Karte, Copy wie oben | Farben, Kontraste, 44-px-Felder, i18n, Fokus; Struktur/Copy fix |
| Mobil | Topbar 44 px; Nav-Grid 3×3; Drawer 327 px; Day-Sheet; Settings 371×802 | Kompaktierung (MD2), Labelgrößen, Scrim, Hitboxen; Reihenfolge/Items fix |

## Kalender-Invarianten

1. **Monat:** 7 Spalten Mo–So × 6 Wochen, Tageszahlen, Event-Chips in der Zelle, Heute-Zelle 21.12. markiert, `+` pro Zelle. Überlauf `+N` (title `t("calendar.more")`). Mobil bleibt das Day-Sheet der Tagesdrilldown.
2. **Woche:** Wochenkopf `KW · Start – Ende` (darf umbrechen, MD4), 7 Tagesspalten, Ganztags-Zeile, Stundenraster 00–23, Heute-Spalte markiert, Events proportional zur Dauer (Mindesthöhe MD5).
3. **Tag:** Toolbar identisch; Ganztags-Bereich + Stundenraster; Tag/Ganztags bleiben getrennt.
4. **Day-Sheet mobil:** Datum, Terminanzahl, Terminliste, `+ Termin hinzufügen`, `SCHLIESSEN` — Reihenfolge fix.
5. **Event-Dialog:** `Neuer Termin`; Feldreihenfolge TITEL, GANZTÄGIG, BEGINN, ENDE, ORT, FARBE (inkl. BENUTZERDEFINIERT), NOTIZ; Footer `ABBRECHEN` | `Termin speichern`.
6. **Toolbar:** links `‹`, `Heute`, `›`, Monatstitel, KW, Terminanzahl; rechts `MONAT|WOCHE|TAG`, `ICS IMPORTIEREN`, `ERINNERUNGEN ERLAUBEN`, `+ NEUER TERMIN`. Keine Umgruppierung.

## Button-Inventar (Parity-Check)

Flache, geordnete Label-Listen je Screen stehen in `layout-contract.json` → `buttonLabels` (identisch zu den `controls[].label`). Kurzüberblick:

- **chat-session:** Theme, Sprache, Session-Werkzeuge, Telemetrie, Token/Kosten/Kontext, Panel-Toggle · PROZESSDETAILS · KOPIEREN, AB HIER BEARBEITEN, NEUE SESSION · ZUSAMMENFASSEN, TESTS PRÜFEN, REVIEW, NÄCHSTER SCHRITT · Senden · Bild, Datei, DEMO PRO · HIGH, DEFAULT, KOMPRIMIEREN, Signalton, KONTEXT.
- **chat-empty:** // NEW SESSION //, Quick-Phrases, Senden, Bild, Datei, DEMO PRO, AUTO, DEFAULT, KOMPRIMIEREN, KONTEXT.
- **explorer-file-open:** README.md, Tab-Close, Source, Preview, Edit, Download, Close + Chat-Aktionen + Composer-Footer.
- **calendar-*:** ‹, Heute, ›, MONAT, WOCHE, TAG, ICS IMPORTIEREN, ERINNERUNGEN ERLAUBEN, + NEUER TERMIN (+ `+` pro Zelle); Day-Sheet: + Termin hinzufügen, SCHLIESSEN; Dialog: GANZTÄGIG, BENUTZERDEFINIERT, ABBRECHEN, Termin speichern.
- **scheduled:** Neue geplante Aufgabe, AKTIV, Bearbeiten, Jetzt ausführen, Kebab.
- **projects:** ALLE 2, SOFORT 1, NICE TO HAVE 1, + Neues Projekt, Öffnen →, Trash.
- **newsletter:** Neuer Newsletter (Header + Empty-CTA).
- **settings:** Models, Themes, Skills, Plugins, MCP, Access, Accounts, Quick phrases, Scheduled tasks, Chat, Animations, ×, Abbrechen, Speichern.
- **login:** SHOW, Sign in, Forgot password? · **mobile-nav-grid:** CHAT, PROJEKTE, KALENDER, GEPLANT, SKILLS, NEWSLETTER, STATS, EINSTELLUNGEN, + NEU · **sidebar-drawer:** CHATS, DATEIEN.
- **skills / stats:** `[screenshot]` (Labels nicht gezielt verifiziert). **recover:** `null` (nicht erfinden).

## Layout-Fallen (U1–U8) und zulässige Gegenmittel

| ID | Falle (Ist) | Ohne Layoutänderung machbar | Minimale Abweichung |
|---|---|---|---|
| U1 | Mobile Topbar 770 px in 390 px; 4 Controls offscreen | Fade/Scroll-Hinweis, Touch-/Fokus-Scroll | MD2: Topbar kompaktieren, Reihenfolge bleibt |
| U2 | 1024: Topbar 706 in 632; Telemetrie abgeschnitten | Ellipsis + Tooltip | MD3: Telemetrie kürzen |
| U3 | Explorer offen: Composer 441/476; Modell/Thinking überlappen | Abstände/Padding reduzieren, Hit-Test fixen | MD1: Footer bricht in 2 Zeilen um |
| U4 | 67 Tab-Stops bis Textarea; UA-Fokusringe | Skip-Link, Roving-Tabindex, `:focus-visible` | keine |
| U5 | Touch-Ziele 20–40 px (Chat, Scheduled, Login, Settings) | Padding/unsichtbare Hitboxen ≥44 px | MD7: sichtbare Ziele dürfen wachsen |
| U6 | Wochenkopf 224/279; 15-min-Event 137×12; Monat mobil 55,7 px | Tooltips, Day-Sheet-Lesbarkeit | MD4–MD6 (Umbruch, Mindesthöhe, Kompaktierung) |
| U7 | Settings: 22 Nav-Punkte, Models/Model doppelt, mobil 96 px/9 px, 57 Controls <44 px | Typo/Hitboxen, Gruppenlabel | MD8: mobil breitere Nav, Models/Model gruppiert |
| U8 | Sidebar-Kopf „Projekt auswählen …“ trotz aktivem Projekt | Kopf zeigt aktives Projekt | MD9 (Flow-Fix, Struktur bleibt) |

**A1–A7** (Mikrotypografie/Noise, Kontraste, Empty-Chat-Leerraum, visuelles Rauschen, Sprachmix, Leer-/Ladezustände, Textdetails wie `/`, rohe Cron, 10-px-Daten) sind vollständig ohne Positions-/Reihenfolge-/Labeländerung behebbar; Details je ID in `layout-contract.json` → `fixableWithoutLayoutChange`.

## Demo-Inhalte (Parity-Fixtures)

Projekt `omp-audit-project` (`/tmp/omp-audit-project`) + `omp-audit-project-2`; Dateien `docs`, `src`, `package.json`, `README.md` (`MARKDOWN · 4 LINES · 51 B`); Sessions „Werkhalle: Navigation und Dichte prüfen“ (Sidebar gekürzt, 21:24), „Kalender Dezember planen“, „Langer Verlauf: Überlauf und Dichte“; Bots Recherche-Bot, Release-Wächter; Modelle `demo-pro`/`demo-fast`/`demo-max` (Anzeige `DEMO PRO`); Quick-Phrases Zusammenfassen/Tests prüfen/Review/Nächster Schritt; Kalender Dezember 2026, heute 21.12., KW 52, 21 Termine (u. a. Design-Review Werkhalle, Winter-Sprint Planung, Audit-Abgabe, Adventskalender Türchen 21, 1. Weihnachtstag als Feiertag/Terminbezeichnung, Release omp-web 0.31); Tasks Täglicher Build-Check, Wochen-Newsletter KI, Monatliches Backup-Protokoll; Stats „Erste Synchronisierung läuft“; Newsletter leer. Vollständige Event-/Task-Daten: `layout-contract.json` → `demoContent`.
