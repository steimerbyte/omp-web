# Atelier v2 — Konzept, Layout-Schloss und Nachweise

**Item:** #114 · **Datum:** 2026-12-21 · **Status:** Offline-Click-Dummy (statisch, keine Build-Kette, keine externen Requests)
**Pfad:** `docs/design/2026-12-full-reset/concepts/atelier-v2/`
**Layout-Referenz:** `evidence/original-layout/layout-contract.json` (19 Screens, 190 Controls) + `evidence/ist/`

## 1. Leitidee

**Werkhalle als Redaktionsraum.** Atelier v2 behält die komplette omp-web-Oberfläche — Rail, Sidebar, Topbar, Chat, Composer, Kalender, Datei-Explorer, Settings, Login, Mobile-Nav-Grid, Drawer — in **Position, Reihenfolge, Gruppierung und Benennung** unverändert. Geändert wird nur die Erscheinung (Papier/Terrakotta, Serif-Schlagzeilen, lokale Inter/Geist Mono, ruhigere Dichte, ehrliche Zustände) und die Barrierefreiheit bzw. der Flow (Fokus, Erreichbarkeit, Überlauf-Fixes U1–U8).

Zwei Themes, beide mit **soliden Flächen hinter jedem Text** (keine Verläufe, Bilder, Blur oder Transparenz unter Text):

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#FAF6EE` | `#1B1916` |
| `--surface` | `#FFFDF8` | `#24211D` |
| `--surface-2` | `#F3EDE2` | `#2C2722` |
| `--surface-3` | `#EAE2D4` | `#36302A` |
| `--ink` | `#241F19` | `#EFE7DA` |
| `--muted` | `#6B5F51` | `#AFA292` |
| `--accent` / `--on-accent` | `#9E421C` / `#FFFDF8` | `#E5966A` / `#241F19` |
| `--accent-text` | `#8A3A17` | `#EFAE87` |
| `--focus` | `#1F5C8A` | `#F2B78C` |

Typografie: **P052/Palatino (Serif)** für Titel und Fließtext der Antworten, **Inter** (lokal, `fonts/`) für UI/Fließtext, **Geist Mono** (lokal) für Labels, Metadaten, Chips, Buttons. Mono-Labels werden per CSS `text-transform: uppercase` gesetzt, nie im DOM-Text umbenannt. Bewegung: 120–220 ms, `prefers-reduced-motion` und Settings-Schalter reduzieren auf 0,01 ms.

## 2. Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Alle Views, Modals, Inline-SVG-Sprite, semantische Rollen |
| `styles.css` | Tokens (Light/Dark), Layout, Komponenten, Breakpoints 760/1024/1220/1240 |
| `app.js` | Zustand, Routing via URL-Query, Transcript, Kalender, Dialoge, Tasks, Settings, Suche, Overlay-/Fokus-Management |
| `fonts.css`, `fonts/` | Lokale Schriften (Inter Variable, Geist Mono, Latin-Ext, OFL-Texte) |
| `render.mjs` | 79 Screenshots (Playwright/Chromium headless, 127.0.0.1) → `png/` + `manifest.json` |
| `verify.mjs` | Automatische Prüfung (Kontrast, Überlauf, Touch, Fokus, Motion, Overlays, Parität, Kalender, Manifest) → `checks.json` |
| `manifest.json` / `checks.json` | Screenshot- und Datei-Hashes, Prüfergebnisse |
| `png/` | 79 PNGs, 1440×900 / 1024×768 / 390×844, dark + light |

Aufruf (aus Repo-Root):

```sh
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/render.mjs'
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/verify.mjs'
```

URL-Zustände: `?view=chat|empty|explorer|calendar|scheduled|projects|skills|newsletter|stats|login|recover`, `theme=dark|light`, `session=main|calendar|long`, `file=…`, `cal=month|week|day`, `date=YYYY-MM-DD`, `overlay=settings|day-sheet|event-dialog|lightbox|search|nav|drawer`, `tab=…`.

## 3. Was bleibt (Layout-Schloss)

- **Rail 72 px:** π, Neu (+), Projekte, Kalender, Geplant, Skills, Newsletter; unten Statistik, Einstellungen, Seitenleiste. Trefferfläche 64–68×54 px.
- **Sidebar 320 px:** Projektkopf (Name, Pfad, +), Suche (Ctrl+K), BOTS 2, `// PROJEKTE // 1`, Sessions (3), DATEI-EXPLORER (Badge 4, Toolbar, Nav, Breadcrumb `tmp / omp-audit-project`, Baum). Mobil als 320-px-Drawer mit Tabs CHATS/DATEIEN.
- **Topbar 48 px (Desktop):** links Titel + Pfad; rechts Theme, Sprache, Session-Werkzeuge, Telemetrie CPU/RAM/GPU, Session-Info (↑ ↓ ↻ <$ Kost · Kontext), Panel-Toggle.
- **Chat:** History max-width 760 px zentriert; `// USER //` + Zeit, User-Bubble rechts, PROZESSDETAILS, ANTWORT-Fold (eingeklappt mit Vorschau + Zeit), offener Fold mit `// AGENT // DEMO PRO`, Meta-Zeile, KOPIEREN / AB HIER BEARBEITEN / NEUE SESSION; Quick-Phrases ZUSAMMENFASSEN / TESTS PRÜFEN / REVIEW / NÄCHSTER SCHRITT; Composer mit Textarea, Senden, Bild, Datei, DEMO PRO | HIGH, DEFAULT, KOMPRIMIEREN, Signalton, KONTEXT 14K/128K 11 %.
- **Composer leer:** `// NEW SESSION //`-Karte, π-Wasserzeichen, Quick-Phrases, Composer mittig; Denkmodus-Pill zeigt **AUTO** (Session-Ansicht **HIGH**), wie im Original.
- **Explorer offen:** Dateipanel rechts 575 px, Chat 473 px; Tab-Leiste (Dateiname + Close), Kopf (Name, Meta-Badge, Source/Preview/Edit, Download, Close), Inhalt (Markdown-Preview, Code, Edit).
- **Kalender:** Toolbar links `‹ Heute ›` + Monatstitel + KW/Terminanzahl; rechts MONAT|WOCHE|TAG, ICS IMPORTIEREN, ERINNERUNGEN ERLAUBEN, + NEUER TERMIN. Monat 7×6 Mo–So, Wochen-/Tagesraster 00–23, Ganztags-Zeile, Heute-Markierung; Day-Sheet (Datum, Anzahl, Liste, + Termin hinzufügen, Schließen); Event-Dialog in Reihenfolge Titel, Ganztägig, Beginn, Ende, Ort, Farbe (5 Swatches + Benutzerdefiniert), Notiz, Löschen, Abbrechen, Termin speichern.
- **Geplant:** „Geplante Aufgaben“, „Neue geplante Aufgabe“, Karten mit einer linksbündigen Aktionszeile `[● Aktiv]`/`[○ Aktivieren]` → `Bearbeiten` → `Jetzt ausführen` → Kebab (…) rechts; Meta-Zeilen Nächster Lauf, Letzter Lauf, Demo-Hinweis.
- **Settings-Modal:** `min(1180px, 95vw)` × 95dvh (≈1180×855 bei 1440×900), **3-spaltig** wie Original: (1) Sidebar `omp /settings` mit 21 Nav-Einträgen (11 Configuration + 10 OMP settings) und „Close settings ×“; (2) eigene Anbieter-Spalte 212 px (nur Models-Tab: `MODELLE ~/.omp/agent/models.yml`, „Model-Rollen“ aktiv, `// demo-gateway`, demo-pro/fast/max, `+ Model`, unten `+ Anbieter hinzufügen`); (3) Inhalt (Models: `// Model-Rollen //`, Save-Scope GLOBAL/DIESES PROJEKT + Pfad, Rollen-Tabelle Default/Fast/Thinking/Vision/Architect/Commit/Tiny/Memory/Subtask mit Modell-Select und Denkmodus inherit/off/auto; Themes: Dark/Light-Mapping, Preview, Symbol Preset, Color-Blind Mode). Footer Abbrechen / Speichern in Spalte 3. Keine Top-Tabs im Content.
- **Login/Recover:** zentrierte Karte, Header `π omp` / `LOCAL · NO TELEMETRY`, Eyebrow `// SINGLE OPERATOR INSTANCE //`, H1 „Welcome back“, Karte `// SECURE ACCESS //`, USERNAME, PASSWORD + SHOW, Sign in, Forgot password?, Footer; Recover mit langem Erklärungstext, Code/Passwort/Confirm, Passwort setzen, Back to omp-web.
- **Mobil:** Topbar mit Grid- und Sidebar-Trigger, Theme, Sprache, Session-Werkzeuge, Panel-Toggle + kompakte Telemetrie/Statistik-Zeile; 3×3-Nav-Grid (Chat, Projekte, Kalender, Geplant, Skills, Newsletter, Stats, Einstellungen, + Neu) mit Schließen-Button im Grid; Drawer; Day-Sheet als Bottom-Sheet; Settings mit schmaler Icon-Leiste (96 px), Provider-Spalte mobil ausgeblendet.

## 4. Was sich ändert (nur visuell / Flow)

- **Visuell:** Papier-/Nacht-Palette, Terrakotta-Akzent, Serif-Schlagzeilen, Haarlinien, Mono-Kicker mit `// … //`, Karten mit Rand statt Schatten, Chips mit 3-px-Farbkante, ehrliche Empty-States, konsistente 44-px-Touch-Ziele.
- **Flow-Fixes ohne Layoutänderung (U1–U8, A1–A7):**
  - **U1/MD2:** Mobile Topbar bricht in zwei Zeilen (44 + 44 + 1 px) statt 770 px offscreen; Telemetrie/Statistik gekürzt (ohne `tel-extra`, ohne Stat-Icons/Pfeile), alle sechs Controls in Reihenfolge sichtbar.
  - **U2/MD3:** 1024 px: Telemetrie ohne Zusatzwerte, Statistik zweizeilig gestapelt, Titel max. 140 px, Buttons 34 px; Topbar bleibt 48 px ohne Clipping.
  - **U3/MD1:** Composer-Footer bricht bei 473 px um (keine Überlappung, Hit-Test korrekt).
  - **U4:** Skip-Link als erster Tab-Stop, `:focus-visible`-Ringe auf allen Controls, Fokusfallen in Modals/Drawer, Fokus-Rückgabe an Auslöser.
  - **U5/MD7:** Sichtbare Ziele ≥ 44×44 px mobil.
  - **U6/MD4–MD6:** Wochenkopf voll ausgeschrieben („KW 52 · 21.12.2026 – 27.12.2026“), 15-min-Events min. 22 px, Monatszellen min. 88 px hoch mit Day-Sheet als Drilldown.
  - **U7/MD8:** Settings-Nav mobil 96 px mit 12-px-Labels (statt 9 px), alle 21 Einträge scrollbar, Schließen unten fixiert; Desktop 3 Spalten 248 / 212 / 1fr (Nav, Anbieter, Inhalt) wie Original, Anbieter-Spalte entfällt in anderen Tabs.
  - **U8/MD9:** Sidebar-Kopf zeigt in allen Views `omp-audit-project` + Pfad (kein „Projekt auswählen …“).
  - **A1–A7:** Cron human-readable („Werktags um 07:00“) + Roh-Cron, keine `/`-Zeilenenden, Kontraste AA, Empty-States (Newsletter, Stats, Skills) mit klaren Texten, Sprachmix wie im Original belassen (Labels sind Vertrag), keine 10-px-Daten mehr.
- **Zusätzliche Funktionen im Click-Dummy (ohne Entfernen/Umsortieren von Controls):** funktionierende lokale Interaktionen (Termin anlegen/bearbeiten/löschen mit Validierung, Aufgabe anlegen/bearbeiten/löschen/togglen/ausführen, Settings-Tabs, Theme-Wechsel, Suche mit Tastatur, Composer-Echo, Filter, Login-Validierung).

## 5. Mikro-Abweichungen (dokumentiert, gemäß MD1–MD9)

| ID | Abweichung | Grund | Status |
|---|---|---|---|
| MD1 | Composer-Footer bricht bei 473 px um (2 Zeilen); im 1024er-Explorer (Chat ~303 px) bis 4 Zeilen, Textarea 78 px hoch | U3: 441/476 px Überlappung; Reihenfolge links (Bild, Datei, Modell) / rechts (Thinking, Rolle, Komprimieren, Signalton, Kontext) bleibt | umgesetzt |
| MD2 | Mobile Topbar 2 Zeilen (89 px), Telemetrie/Token ohne Zusatzwerte/Pfeile | U1: 770 px offscreen | umgesetzt |
| MD3 | 1024: Telemetrie gekürzt (`.tel-extra` aus), Statistik 2-zeilig, Titel max. 140 px | U2: 706 px in 632 px | umgesetzt |
| MD4 | Wochenkopf voll ausgeschrieben; Toolbar darf bei schmalen Viewports umbrechen | U6: „– 27…“ abgeschnitten | umgesetzt |
| MD5 | Events min. 22 px hoch (15 min), Monat-Chips 19–20 px, Schrift 11 px; Wochen-Events/Allday-Chips auf Mobil < 44 px (nicht 44-px-Ziel) | U6: 12-px-Event unlesbar; MD5 erlaubt 20–24 px | umgesetzt |
| MD6 | Monat: Desktop-`+` je Zelle nur bei Hover/Fokus sichtbar (opacity/pointer-events, per Tastatur erreichbar); mobil ausgeblendet (Zelle öffnet Day-Sheet mit „+ Termin hinzufügen“), max. 1 Chip + „+N weitere“ | U6: 55,7-px-Spalten | umgesetzt |
| MD7 | Touch-Ziele ≥ 44 px mobil (Chat-Aktionen, Login-Felder inkl. Show, Settings-Nav/Switches/Selects, Scheduled-Aktionen, Day-Sheet, Datei-Toolbar, Popover); native Checkbox 16 px innerhalb 44-px-Label-Zeile | U5 | umgesetzt |
| MD8 | Settings-Modal: 3 Spalten (248 px Nav, 212 px Anbieterliste nur im Models-Tab, Inhalt); mobil 96 px Nav + Inhalt, Providerliste samt -Spaltenkopf mobil komplett ausgeblendet (Inhalt beginnt mit „Speichern in“); Models/Model bleiben getrennt (21 Einträge exakt erhalten) | U7; QA layout_fidelity `settings_window` | umgesetzt |
| MD9 | Sidebar-Kopf zeigt aktives Projekt in Nicht-Chat-Views | U8 | umgesetzt |
| E1 | 1024 mit offenem Explorer: Chat 48 % / Dateipanel 52 % | 575-px-Panel + 320-px-Sidebar + 72-px-Rail passen nicht in 1024 px; Original-Position rechts bleibt | umgesetzt |
| E2 | Mobil öffnet der Explorer das Dateipanel vollflächig über dem Chat (Topbar bleibt) | Lesbarkeit; Chat wäre sonst 0 px breit | umgesetzt |
| E3 | Mobil sind Woche/Tag horizontal scrollbar (Innenbreite 760 px) | 7 Spalten à 55 px wären unlesbar (MD4/MD5) | umgesetzt |
| E4 | Desktop-Tageszelle öffnet ebenfalls das Day-Sheet (Modal) | ein Flow für Klick-Dummy; Mobil Bottom-Sheet | umgesetzt |
| E5 | „Neue geplante Aufgabe“ / „Bearbeiten“ öffnen einen Task-Dialog | ohne Editor wäre Bearbeiten ein toter Button | umgesetzt |
| E6 | Mobile Nav-Grid liegt im Fluss unter der Topbar (kein Scrim), wird aber als Overlay behandelt: `inert` + `aria-hidden` auf Topbar/Main/Dateipanel, Fokus im Grid (Schließen-Button 44×44 innerhalb des Grids), Tab/Shift+Tab gefangen, Esc schließt und gibt Fokus an den Trigger zurück | wie Original (A3), QA overlay_a11y | umgesetzt |

**Nicht geändert (bewusst):** Rail-/Sidebar-/Topbar-/History-/Dateipanel-Maße (72/320/48/760/575), Reihenfolge aller Controls, Labels, Demo-Namen, Login-Copy, 21 Settings-Einträge.

## 6. Button-Parität gegen `layout-contract.json`

`verify.mjs` liest `evidence/original-layout/layout-contract.json` und prüft je Screen die `buttonLabels` (normalisiert: Umlaute transliteriert, Groß/Klein, Satzzeichen/Plus/Pfeile, Icon-Only-Aliase wie `‹`, `›`, `×`, `+ (pro Tag)`, `Kebab (…)`, `Theme-Umschalter`, `Telemetrie CPU/RAM/GPU`, `Token/Kosten/Kontext`, `Panel-Toggle`, `Close (Tab)`). Geordnete Gruppen (Topbar rechts, Composer-Footer, Kalender-Toolbar, Event-Dialog-Felder, Day-Sheet, Settings-Nav, Mobile-Nav-Grid) werden zusätzlich in Reihenfolge geprüft. Ergebnis siehe `checks.json → parity`.

**Bekannte Vertragsabweichung:** `layout-contract.json` nennt für den Kalender „· 21 Termine“; die Ist-Messung `evidence/ist/measurements.json` und die Demodaten (`setup-demo.py`, 10 Events) belegen **„KW 52 · 10 Termine“**. Atelier v2 folgt der Messung/Demolage (10 Termine) und zählt Termine dynamisch.

## 7. Verifikation

```sh
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/atelier-v2/verify.mjs'
```

Geprüft wird über 40 Browser-Zustände (1440×900, 1024×768, 390×844, dark/light, alle Overlays; `checks.json → summary`: 0 Kontrast-/Touch-/Überlauf-Verstöße, 42 Fokus-Stops, 13/13 Overlay-Fälle, 5/5 Smoke-Fälle, 143/143 Parity-Labels, Motion max. 0,00001 s):

- **Kontrast:** WCAG AA (4,5:1 normal, 3:1 große Schrift), inkl. Placeholder; **0 Verstöße, 0 unbestimmbare Fälle** (nur solide `background-color`-Ketten, keine Bilder/Verläufe/Opacity unter Text).
- **Kein Überlauf:** `scrollWidth ≤ innerWidth + 1`, sichtbare Elemente außerhalb des Viewports = 0 (horizontale Scroller ausgenommen).
- **Keine externen Requests, 0 Console-/Page-Errors**, sichtbare `<img>` geladen.
- **Touch:** ≥ 44×44 px bei 390×844 (Ausnahmen nur Checkbox im 44-px-Label, MD5-Events).
- **Fokus:** sichtbarer Fokus an allen Tab-Stops, Skip-Link, Fokusfallen, Esc, Fokus-Rückgabe, `inert` + `aria-hidden` auf `#app` bei Modals, Drawer-Inert auf Rail/Main.
- **Reduced Motion:** `prefers-reduced-motion` und `body.reduce-motion` ≤ 0,05 s (real 0,01 ms).
- **Interaktion:** Theme, Sidebar-Collapse, Termin anlegen/validieren/löschen, Day-Sheet, Task togglen/bearbeiten/ausführen, Lightbox, Schnellsuche, Drawer-Tabs, Nav-Grid, Login/Recover, Composer, Filter.
- **Kalender-Invarianten:** 42 Zellen, 7 Spalten Mo–So, 6 Wochenzeilen, Heute 21.12., 24 Stunden, 7/1 Tagesspalten, Ganztags-Zeile, Mindesthöhen.
- **Geometrie:** Rail 72, Sidebar 320, Topbar 48, History 760, Explorer 473 + 575, Settings-Modal ≈ 1180×855.
- **Manifest/PNGs:** 79 PNGs, Dimensionen, Bytes, SHA-256, Datei-Hashes konsistent.

> Konkrete Kennzahlen stehen in `checks.json` (`summary`) und `manifest.json` (`verification`).

### Nachbesserungen aus QA/Lead-Review (2026-12-21)

- **Settings 3-spaltig:** Anbieterliste ist eigene Grid-Spalte (`.settings-modal.has-providers { grid-template-columns: 248px 212px minmax(0,1fr) }`), Model-Rollen-Tabelle 9 Rollen, Denkmodus inherit/off/auto, keine Top-Tabs.
- **Projekte:** „+ Neues Projekt“ steht in der Filterzeile rechts neben Alle/Sofort/Nice to have; Karten mit Kicker/Status, Name, „KEIN GIT-REPOSITORY“, 3 Kennzahlen, Pfad, Footer „ZULETZT …“, „Öffnen →“, Trash.
- **Geplant:** einzeilige Aktionsreihe (Switch → Bearbeiten → Jetzt ausführen → Kebab rechts), kein Status-Toggle oben rechts, kein „Deaktivieren“-Badge.
- **Kontrast/Touch:** `.bc-sep` nutzt `var(--muted)` (≥ 6:1), `#skill-select` mobil 44 px.
- **Overlays:** Event-Dialog merkt sich den tatsächlichen Auslöser (`#cal-new`, `.cal-add`, Day-Sheet-CTA) für die Fokus-Rückgabe; Drawer fokussiert nach `inert`-Aufhebung; Nav-Grid mit Inert-Hintergrund und Schließen-Button.
- **Parität:** `verify.mjs` prüft Labels innerhalb des jeweiligen Scopes (Settings-Modal, Kalender-View, Mobile-Nav-Grid, Sidebar-Drawer), Explorer prüft Vorhandensein (Composer-DOM-Reihenfolge weicht von Vertragsliste ab); Day-Sheet-Schließen nur noch der Footer-Button (X heißt „Tagesübersicht schließen“).

## 8. Offene Punkte

- Sprachmix DE/EN ist wie im Original belassen (Labels sind Vertrag); eine Übersetzung würde Labels ändern.
- „21 Termine“ im Layout-Vertrag vs. „10 Termine“ in Messung/Demodaten (siehe Abschnitt 6).
- Skills-/Stats-Kartenlabels waren im Vertrag `[screenshot]`/nicht verifiziert; Atelier v2 nutzt eigene, klar benannte Demo-Inhalte („Noch keine Sitzungen“ statt Spinner).
- Click-Dummy-Grenzen: kein Server, kein Modell, keine echte Persistenz (nur URL-Query), ICS/Upload/Benutzerdefinierte Farbe/Anhänge als Toast deaktiviert, Login/Recover simulieren Serverantworten.
- Recover-Labels waren im Vertrag `null`; die gewählten Texte sind sichtbar als Demo gekennzeichnet (Serverkonsole-Hinweis).
- Deaktivierte Controls („Sign in“ ohne Eingabe) sind zusätzlich kontrastgeprüft, obwohl WCAG sie ausnimmt.

## Side-by-Side: Original vs. Atelier v2

Evidenz: [compare/COMPARE.md](compare/COMPARE.md) · [compare/png/](compare/png/) — 32 Paare (Original links, Atelier v2 rechts, unskaliert; 1440×900, 1024×768, 390×844, dark/light), Stand 2026-12-22.
Abweichungen: MD1–MD9, E1–E6, Kalender-Karten-Inset, mobile Topbar 89 px, Composer-Wrap, mobile Settings ohne Provider-Spalte u. a.; vollständige Liste und Bewertung in `compare/COMPARE.md`.
