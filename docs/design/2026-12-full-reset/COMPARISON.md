# Vergleich der Redesign-Konzepte — Item #114 (6 Archiv + 2 finale Richtungen)

Stand: 2026-12-22 (Nachtrag 2026-12-21/22; Archivstand 2026-12-21) ·
**Design-/Konzeptphase ohne Produktionscode in diesem Verzeichnis**. Grundlage:
`AUDIT.md` (Repo-HEAD `6c0e95c`), Konzept-Selbstchecks `concepts/<slug>/checks.json`
(Archiv 20:50Z–21:33Z; Atelier v2 und Mix 2026-12-21),
`evidence/qa/report.md` (Archiv, Stand 2026-12-21T21:41:41Z),
`evidence/qa/atelier-v2/report.md` (Atelier v2 + Mix, QA-Worker `qa-atelier-v2`) und
die jeweiligen `CONCEPT.md`/`manifest.json`.

> **Lesehinweis zu den Zahlen:** „Selbstcheck“ sind die vom jeweiligen Konzept mit
> `verify.mjs` erzeugten Messwerte. „QA 21:41Z“ sind die unabhängig erhobenen Werte aus
> `evidence/qa/report.md` vom 2026-12-21T21:41:41Z. Beide Messreihen unterscheiden sich
> methodisch (z. B. Textknoten-Zählung, Token-Paar-Extraktion aus `CONCEPT.md`,
> Inline-Link-Ausnahmen) und werden deshalb getrennt ausgewiesen. Die unabhängige QA
> bewertet **alle 6 Archivkonzepte mit Gesamt PASS** (0 offene Verstöße) und auch die
> Root-Galerie mit Gesamt PASS.
>
> **Nachtrag 2026-12-22:** Die Owner-Direktfreigabe vom 2026-12-21 hat **Atelier v2**
> als Gesamtkonzept gewählt und **Atelier × Original × Mosaik** als gleichwertige
> Konzeptoption (Owner-Nachtrag) aufgenommen. Die Abschnitte 1–4 beschreiben
> unverändert den Archivvergleich der sechs ursprünglichen Konzepte; die finalen
> Richtungen und der Nachtrag zu Empfehlung und Quellen stehen in Abschnitt 0, 3 und 5.

## 0. Finale Richtungen (Owner-Direktfreigabe 2026-12-21)

Quelle der Entscheidung: Orca `msg_b9e2949c9c38` (O1–O6); Details in `DECISIONS.md`.
Beide Richtungen stehen in der Root-Galerie gleichwertig oben; die sechs ursprünglichen
Konzepte folgen als Archiv (`#archiv`).

| Richtung | Rolle | Paradigma / Material | Layout / Navigation | Stärken | Schwächen / Trade-offs | Selbstcheck-Zahlen (Quelle `checks.json`) |
|---|---|---|---|---|---|---|
| **Atelier v2** (`concepts/atelier-v2/`) | **Gewählt (O1)** | Werkhalle als Redaktionsraum; Editorial Paper `#FAF6EE`/Terrakotta `#9E421C`, Night Studio `#1B1916`/Apricot `#E5966A`; P052/Palatino-Serif (Fallback-Kette), Inter + Geist Mono lokal | Layout-Schloss: Rail 72, Sidebar 320, Topbar 48, Main ab x=392, History 760, Explorer 473+575, Kalender 7×6, Settings ≈1180×855 (248/212/1fr); mobil Topbar 2 Zeilen (89 px), 3×3-Nav-Grid, Drawer, Bottom-Sheets, 96-px-Settings-Leiste | 40 Zustände; 402 Kontrastproben 0 Verstöße; 0 Touch-Verstöße; 0 Overflow; 42 Fokus-Stops; 13/13 Overlay-A11y; 143/143 Button-Parität; 79 PNGs; Motion max. 0,00001 s | P052 Systemschrift (Fallback nötig); Sprachmix DE/EN + Vertrag „10 statt 21 Termine“ bleiben; Click-Dummy ohne Backend/Persistenz | 40 Zustände · 0 Kontrastverstöße (402 Proben) · 0 Touch-Verstöße · 0 Overflow · 42 Fokus-Stops · 13/13 Overlays · 143/143 Labels · 79 PNGs (44 Desktop inkl. 5×1024×768, 35 Mobil) |
| **Atelier × Original × Mosaik** (`concepts/atelier-original-mosaik/`) | **Owner-Nachtrag · gleichwertige Konzeptoption** (keine Ablösung) | Original-Shell + Atelier-v2-Material + additive Mosaik-Bento-Module in Content-Flächen (`mix.css`); gleiche Tokens wie Atelier v2 | Original-Shell unverändert; Mosaik nur in Projekte (Bento-Widgets + Projektkacheln), Statistik (7er-KPI-Bento), Geplante Aufgaben (Bento-Task-Kacheln 7/5/12), Day-Sheet (Tint-Karten); Guard 0 `mix-*` in der Chrome; Nav-Grid mit 52-px-Kopfstreifen | 106 Loads; 20/20 Checks; Kontrast min. 5,02:1 (6.228 Textknoten + 112 Placeholder, 0 Verstöße); 772 Touch-Ziele 0 Verstöße; 11/11 Layout-Invarianten; 9/9 Button-Parität; 41 PNGs (14 Mosaik-Showcases) | Content-Umbau in 4 Flächen sichtbar; Statistik zeigt Demo-Werte statt Leerzustand; 6 Original-Screens ohne Mix-PNG; 14 Showcase-Shots ohne Original; erbt P052/Sprachmix/„10 statt 21 Termine“ | 20/20 Checks · 106 Loads · min. 5,02:1 · 772 Touch-Ziele 0 Verstöße · 11/11 Layout · 9/9 Button-Parität · Guard 0 · 41 PNGs (25 Desktop 1440×900, 16 Mobil 390×844) |

**Was bleibt vs. was ändert sich (Kurzfassung; vollständig in der Root-Galerie unter
`#side-by-side` und in den beiden `compare/COMPARE.md`):**

- **Bleibt:** Shell-Maße (72/320/48/392), Sidebar-Collapse, History 760, Explorer
  473+575, Kalender-Toolbar und 7×6-Raster, Settings-Struktur (21 Einträge), Login/
  Recover, Projekte-Kopf/Suche/Filter, Aktionsreihenfolge Geplante Aufgaben, Skills,
  Newsletter, Stats sowie Mobil-Nav-Grid/Drawer/Bottom-Sheets; Button-Parität
  143/143 (Atelier v2) bzw. 9/9 Regionen (Mix).
- **Ändert sich:** Papier/Terrakotta bzw. Night Studio/Apricot, Serif-Titel, lokale
  Inter/Geist Mono, AA-Kontraste, 44-px-Touchziele, Fokus-/Overlay-A11y, Flow-Fixes
  U1–U8/MD1–MD9 (mobile Topbar 89 px, 1024-Kürzungen, Composer-Umbruch bei 473 px,
  lesbare Kalender-Events, 3-spaltige Settings, Sidebar-Kopf mit aktivem Projekt);
  additiv im Mix: Bento-Widgets/-Kacheln, 7er-KPI-Bento, Bento-Tasks und
  Day-Sheet-Tint-Karten.
- **Bewusste Abweichungen:** Mixed DE/EN bleibt (O2 ist Produktionsentscheidung);
  „10 Termine“ statt Vertrags-„21 Termine“; Mix-Statistik mit Demo-Werten; fehlende
  Paarungen (6 Original-Screens ohne Mix-PNG, 14 Showcase-Shots ohne Original).
- **Side-by-Side-Bilder:** `concepts/atelier-v2/compare/COMPARE.md` (32 Paare:
  2888×926 Desktop-1440, 2056×794 Desktop-1024, 788×870 Mobil) und
  `concepts/atelier-original-mosaik/compare/COMPARE.md` (29 Paare + 4 Dreier-Bilder:
  `3way-day-sheet-dark.png` 1186×870, `3way-{projects,stats,scheduled}-dark.png`
  4336×926). In der Galerie gezeigt: 20 + 18 Paare und alle 4 Dreier-Bilder.
- **Unabhängige QA:** `evidence/qa/atelier-v2/checks.json` + `report.md` (QA-Worker
  `qa-atelier-v2`) prüft beide finalen Richtungen getrennt gegen
  `evidence/original-layout/layout-contract.json`. Stand 2026-12-21:
  **Mix 18/18 Kriterien PASS** (Lauf 2026-12-21T23:12:30Z, 146,0 s; u. a. Layout
  11/11, Button-Parität 16/16, Kontrast min. 5,02:1, Touch 498 Ziele 0 Verstöße,
  Mosaik-Guards 9/9, 28 Kontroll-Shots). **Atelier v2 18/18 Kriterien PASS**
  (Lauf 2026-12-21T23:23:42Z, 137,1 s; u. a. Layout 11/11, Button-Parität 16/16
  Screens, Kontrast min. 5,33:1, Touch 410 Ziele 0 Verstöße, Fokus 26/26, Reduced
  Motion 28/28, 28 Kontroll-Shots; `gallery`: 3/3 Viewport-Loads, 255 Bilder/0
  kaputt, 46 interne Links/0 fehlend/0 extern, 652 Touch-Ziele/0 Verstöße, 10.662
  Textknoten/0 Verstöße, 0 Errors/Overflow, Lightbox 3/3 geöffnet + 3/3 per Esc
  geschlossen). Die Root-Galerie selbst besteht `evidence/gallery/report.md` mit
  18/18 Checks.

## 1. Vergleichstabelle der Archivkonzepte (Stand 2026-12-21)

| Konzept | Paradigma | Typografie | Farbwelt | Layout / Navigation | Stärken | Schwächen | Messbare QA-Zahlen | Adressierte Audit-Befunde | Power-User vs. Gelegenheitsnutzer | Migrationsnähe zu app/components/lib |
|---|---|---|---|---|---|---|---|---|---|---|
| **Kommandobrücke** (Empfehlung 1) | Command-first / Keyboard Launcher | Geist Mono (UI/Log 13–14 px, Labels 10–11 px, Keycaps) + Inter (Prosa 13,5 px, Titel 19–20 px) | Dark Graphit-Navy `#0D1220` / Blau `#5AA7FF`, Light Blaupausenpapier `#F1F4FA` / Kobalt `#1F4FD8`; Amber nur Warnung | 56-px-Icon-Rail, 54-px-Topbar mit Omnibox ⌘K, Sitzungs-Tabs ⌘1–9, Run-Log + Inspector, Statuszeile, „Alles“-Slide-over (⌘E), mobile Bottom-Command-Bar | Schnellste Tastaturwege; Inspector beantwortet Status/Kosten/Diff; konsistente 44-px-Touch-Ziele; kein permanenter Dateibaum; starke Fokus- und Shortcut-Führung | Lernkurve für ⌘K/Shortcuts; Geist Mono als UI-Schrift bleibt dicht (A1); Inspector <1180 px weg; 74 Ellipsis-Kürzungen; 10–11-px-Labels | **Selbstcheck (21:32Z):** 36 Läufe; 3.766 Textknoten, min. 4,63:1, 0 Verstöße; 272 Touch-Controls, 0 Verstöße; 0/36 Overflow; 0/0 Fehler; 0 externe Requests; 18 PNGs. **QA 21:41Z:** 24/24 Loads ok; 0/24 Overflow; 0 Touch-Verstöße (32 Controls/Load); 0 Kontrastverstöße bei 3.334 Textknoten/Placeholdern (0 unbestimmt, min. 4,63:1); Token-Paare n/a; 74 Ellipsis; Tab/Motion/Layout PASS; Overlay-A11y PASS (6 Loads, 128/128 verdeckte Controls `inert`/`aria-hidden`, 0 Befunde) | U1–U8, A1–A5 (sehr breit) | Power-User (Tastatur) | Mittel (Standard-Web-Komponenten, dichte Log-/Inspector-Logik) |
| **Atelier** (Empfehlung 2) | Editorial Paper / Calm Workspace | P052/Palatino-Serife für Titel (28–40 px), Inter 15–16,5 px Fließtext, Geist Mono 8–11 px Meta | Hell Papier `#FAF6EE` / Terrakotta `#9E421C`; dunkel Nachtstudio `#1B1916` / Apricot `#E5966A`; Indigo/Sage/Amber | 288-px-Bibliothek, 760-px-Lesespalte + 146-px-Randnotizen, Composer-Dock; Register, Terminheft, Settings-Doppelseite; mobil Drawer + Composer-Pille | Ruhigste Leseoberfläche; hohe Kontrastmarge (min. 5,28:1); klare Typohierarchie; 23/23 Interaktionen; starke Alltagsflächen für lange Sitzungen | Weniger dicht für Power-User; Register braucht ~900 px; P052 Systemschrift; Meta weiter 8–11 px; 6 Ellipsis | **Selbstcheck (21:26Z):** 24 Zustände; 2.584 Textknoten, min. 5,28:1, 0 Verstöße; 190 Touch-Ziele, 0 Verstöße; 0/24 Overflow; 0/0 Fehler; 0 externe Requests; 12 PNGs (neu 21:25Z); 23/23 Interaktionen. **QA 21:41Z:** 24/24 ok; 0/24 Overflow; 0 Touch-Verstöße (53 Controls/Load); 0 Kontrastverstöße bei 2.508 Textknoten/Placeholdern (0 unbestimmt, min. 5,28:1); Token-Paare n/a; 6 Ellipsis; Tab/Motion/Layout PASS; PNG-Set PASS und frisch (12/12, neuestes 21:25Z nach `styles.css` 21:04Z) | U1–U8, A1–A5 (ruhige Variante) | Gelegenheitsnutzer & Power-User | Mittel |
| **Broadsheet** (Empfehlung 3) | Dense Pro Console / Newsroom Ops | Inter 12–13 px Prosa, 9–15 px UI; Geist Mono 8,5–10,5 px für Zahlen/Cron/Pfade; `tabular-nums` | Slate `#171B20` / Newsprint `#EDF0F3`; Vermilion `#FF6B3D` / `#C2410C` als einziger Handlungsakzent | 3 feste Panes: Sidebar 236 px, Mitte 896 px, Kontext-Rail 308 px; 40-px-Topbar, 24-px-Statusbar; Rail-Drawer ≤1180 px; mobil 4-Tab-Bottom-Bar + Tages-Feed | Maximale Information pro Pixel mit echter Tabellenhierarchie; 0 Kontrastverstöße bei 3.646 Textknoten + 42 Eingaben; 0 Touch-Verstöße; 14/14 Interaktionen; echtes Wochenraster | Überwältigt Gelegenheitsnutzer; 8–10-px-Meta klein; lange Titel ellipsiert (90 Fälle in QA); mobil nur Tageskalender; feste 5-Tage-Woche; Light-Akzent nur 4,53:1 | **Selbstcheck (20:50Z):** 30 Seiten; 3.646 Textknoten + 42 Eingaben, min. 4,53:1, 0 Verstöße; 160 Touch-Controls, 0 Verstöße; 0/30 Overflow; 0/0 Fehler; 0 externe Requests; 14 PNGs; 14/14 Interaktionen. **QA 21:41Z:** 24/24 ok; 0/24 Overflow; 0 Kontrastverstöße bei 3.434 Textknoten/Placeholdern (0 unbestimmt, min. 4,53:1); 0 Touch-Verstöße (25 Controls/Load); Token-Paare n/a; 90 Ellipsis; Tab/Motion/Layout PASS | U1–U8, A1–A5 (dichte Variante) | Power-User | Mittel–hoch (dichte Tabellen/Raster) |
| **Studio Noir** (Alternative) | Spatial Glass / Atmospheric Canvas | Space Grotesk 500/700 (H1 34 px, mobil 27 px), Inter 13–14,5 px, Geist Mono 11 px; lokal | Dark „Mitternacht“ `#0B0914`→`#150F2A`→`#1A1330`, Violett `#B197FC` + Koralle `#FFB4C3`; Light `#EFEAF9`, Violett `#5B3FD9`; solide Glas-Trägerflächen, Sheen/Blur dekorativ | 76-px-Glas-Dock (mobil 62-px-Pill), Chat-Platte + 324-px-Kontextplatte (mobil Bottom-Sheet), Sitzungen als Deck mit FAB im Fluss, 6-Wochen-Glasraster + Tageskarte, Settings-Slide-over (420 px), ⌘K-Palette | Fokussiertes Gesprächserlebnis; eigenständige Atmosphäre; 68 Zustände, 11/11 Checks; 2.614 Textknoten min. 4,56:1, 0 unbestimmt; 362 Touch-Ziele 0 Verstöße; 12/12 Interaktionen; 0 Overflow/Errors; Settings als Slide-over | GPU-intensiv (Glas/Blur, Orbs); Token-Disziplin nötig; viele Zustände; 68 Ellipsis/18 line-clamps; teilt Space Grotesk/Palette mit Mosaik (Layout unähnlich, 0,618) | **Selbstcheck (21:20:38Z):** 11/11 Checks, 68 Zustände; 2.614 Textknoten/Placeholder, min. 4,56:1, 0 Verstöße, 0 unbestimmt; 60 Token-Paare min. 4,63:1; 362 Touch-Ziele, 0 Verstöße; 0 Overflow, 0 Überlappungen; 0/0 Fehler; 0 externe Requests; 14 PNGs; 12/12 Interaktionen. **QA 21:41Z:** 24/24 ok; 0/24 Overflow; 0 Kontrastverstöße bei 1.838 Textknoten/Placeholdern (0 unbestimmt, min. 5,31:1); 20 Token-Paare PASS; 0 Touch-Verstöße (55 Controls/Load); 0 Überlappungen; Overlay-A11y PASS (6 Loads, 10/10 verdeckte Controls `inert`); Tab/Motion PASS | U1–U8, A1–A5 (Atmosphäre) | Gelegenheitsnutzer & Design-affine Power-User | Hoch (Glas/Blur, eigenes Vokabular) |
| **Mosaik** (Alternative) | Modular Bento Cards / Widget Workspace | Space Grotesk 700 Headlines (34 px, mobil 24 px), Inter 14,5 px Body, Geist Mono 10–12 px Meta | Dark „Night Pop“ `#111119` / Cobalt `#7C9BFF` + Tangerine/Sage/Rose; Light „Paper & Pop“ `#F6F3EB` / Kobalt `#2F5BE0`; Tint-Karten | App-Bar 60 px statt Sidebar; 12-Spalten-Bento-Board; Chat-Karte + Rail; Kalender-Bento; Settings-Kacheln + Detail-Sheet; mobile Bottom-Dock | Sofort verständliche Modul-Metapher; hohe Kontrastmarge (min. 4,78:1); 6/6 Fokusfallen; keine Sidebar; 18 PNGs; 0 externe Requests/Errors/Overflow; 1.898 Paare | Bento-Höhen kritisch; Bonbon-Optik-Gefahr; Pop-Easing; wenig geeignet für dichte Logs/Tabellen; 16 line-clamps/8 Ellipsis; teilt Space Grotesk/Palette mit Studio Noir (Layout unähnlich, 0,618) | **Selbstcheck (21:10Z):** 30 Seiten; 1.898 Textpaare, min. 4,78:1, 0 Verstöße; 144 Touch-Controls, 0 Verstöße; 0 abgeschnittene Texte; 0 Overflow; 0/0 Fehler; 0 externe Requests; 18 PNGs; Fokusfallen 6/6. **QA 21:41Z:** 24/24 ok; 0/24 Overflow; 0 Kontrastverstöße bei 1.888 Textknoten/Placeholdern (0 unbestimmt, min. 4,78:1); 2 Token-Paare PASS; 0 Touch-Verstöße (23 Controls/Load); 0 abgeschnitten; 0 Overlays; Tab/Motion PASS | U1–U8, A1–A5 (modular) | Gelegenheitsnutzer | Mittel |
| **Kairos** (Alternative) | Timeline / Activity Ledger („Tagesbuch“) | Kairos Serif (Noto Serif Display 15–52 px), Inter 15 px, Geist Mono 8,5–10,5 px | Espresso `#181512` / Leinen `#F1ECE2`; Persimmon/Apricot `#FFB088`/`#C2410C`; Olive `#9DBFAF`/`#3F6152` | Datums-Schiene, Activity-Stream, Kontextkarte; Kalenderstreifen + Tages-Ledger; „Register“ als Slide-over; Settings-Sheet; mobil Vollbild-Register + fixer Composer | Eigenständige Zeitmetapher; Termine + Tasks auf einem Ledger; Run-Blöcke lesbar; getrennte Overlay-Ebenen; Selbstcheck 26/26 + 9/9 Assertions; QA 90/90 verdeckte Controls `inert` | Gewöhnung nötig; lange Tage ohne Filter; Serif-TTFs ~670 KB je Schnitt; Datenmodell-Aufwand; 6 Ellipsis | **Selbstcheck (21:09Z):** 36 Läufe (+6 Dialoge); 2.123 Kontrastprüfungen, min. 4,84:1, 0 Verstöße; 231 Touch-Prüfungen, 0 Verstöße; 0 Overflow; 0/0 Fehler; 0 externe Requests; 16 PNGs; 30 Interaktionen (26/26 Assertions, 9/9 mobil). **QA 21:41Z:** 24/24 ok; 0/24 Overflow; 0 Kontrastverstöße bei 2.056 Textknoten/Placeholdern (0 unbestimmt, min. 4,72:1); 1 Token-Paar PASS; 0 Touch-Verstöße (16 Controls/Load); 0 Überlappungen/außerhalb; Overlay-A11y PASS (6 Loads, 90/90 verdeckte Controls `inert`); Tab/Motion PASS | U1–U8, A1–A5 (zeitlich) | Power-User & Gelegenheitsnutzer (Verlauf) | Hoch (Ledger-Datenmodell) |

## 2. Welches Konzept wann?

> Abschnitt 2–4 dokumentieren den Archivvergleich vor der Owner-Entscheidung vom
> 2026-12-21. Die Entscheidung ist bereits getroffen: **Atelier v2** (gewählt) bzw.
> **Atelier × Original × Mosaik** (gleichwertige Option); die Tabelle bleibt als
> Begründungsgrundlage erhalten, ist aber keine offene Empfehlung mehr.

| Situation / Ziel | Empfohlenes Konzept | Begründung |
|---|---|---|
| **Gesamtprodukt (entschieden O1, 2026-12-21)** | **Atelier v2** | Layout-Schloss bei vollständiger Shell, AA/Touch/Fokus/Flow-Fixes U1–U8, 143/143 Button-Parität, 79 PNGs; P052-Fallback-Kette beachten. |
| **Gleichwertige Option mit Mosaik-Bento in Content-Flächen** | **Atelier × Original × Mosaik** | Original-Shell + Atelier-v2-Material, Mosaik additiv in Projekte/Statistik/Geplante Aufgaben/Day-Sheet; 20/20 Checks, 11/11 Layout, 9/9 Button-Parität, Guard 0. |
| **Gesamtprodukt für tägliche Arbeit von Entwickler:innen** | **Kommandobrücke** | Tastatur-/Kommandozentrale mit schlanker Rail, Omnibox, Run-Log + Inspector; löst U1–U7 am breitesten und besteht QA 21:41Z in allen Kriterien (0 Verstöße, Overlay-A11y 128/128 geschützt, 32 Controls/Load 0 Touch-Verstöße). |
| **Ruhige Lese- und Schreibalternative, Onboarding, lange Sitzungen** | **Atelier** | Papierflächen, Serifentitel, 760-px-Lesespalte, minimale Chrome; höchste gemessene Kontrastmarge (5,28:1); QA 21:41Z gesamt PASS (0 Verstöße, 0 unbestimmt); PNG-Set frisch (12/12). |
| **Ops-Leitstand mit vielen parallelen Sitzungen, Tasks und Terminen** | **Broadsheet** | Drei feste Panes, Tabellen, `tabular-nums`, Wochenraster; maximale Dichte bei 0 gemessenen Textkontrastverstößen und 0 Touch-Verstößen; QA 21:41Z gesamt PASS; nur für Nutzer geeignet, die Dichte mögen. |
| **Visuell atmosphärisches, gesprächsfokussiertes Produkt** | **Studio Noir** | Glasplatten über Farbraum, Sitzungen als Deck, Settings als Slide-over; QA 21:41Z gesamt PASS (0 Verstöße, 0 unbestimmt, 20 Token-Paare PASS, 10/10 verdeckte Controls `inert`); GPU-intensiv. |
| **Freundliche, modulare Alltags-App mit hoher Wiedererkennbarkeit** | **Mosaik** | Bento-Karten mit Farbtints, App-Bar, mobile Dock; hohe AA-Marge (min. 4,78:1); QA 21:41Z gesamt PASS (0 Touch-Verstöße, 0 abgeschnittene Texte, 2 Token-Paare PASS). |
| **Zeit- und Verlaufsorientierung („was wann passiert ist“) als Produktkern** | **Kairos** | Activity-Ledger mit Terminen und Tasks auf einer Achse; starke Metapher; QA 21:41Z gesamt PASS (0 Verstöße, 90/90 verdeckte Controls `inert`); verlangt neues Ledger-Datenmodell und Serif-Subsets. |
| **Möglichst geringe Migration** | **Atelier / Mosaik / Kommandobrücke** | Alle drei sind mit Standard-Web-Komponenten beschreibbar; Broadsheet ist ähnlich nahe, aber wegen dichter Tabellen/Raster aufwändiger; Studio Noir (Glas) und Kairos (Ledger-Datenmodell) sind am weitesten vom Bestand entfernt. |
| **Gelegenheitsnutzer im Vordergrund** | **Atelier / Mosaik** | Ruhige Flächen, klare Karten/Spalten, keine Pflicht zu Shortcuts. |
| **Power-User im Vordergrund** | **Kommandobrücke / Broadsheet** | Tastatur-first bzw. maximale Dichte mit Tabellen und Panes. |

## 3. Lead-Empfehlung (historisch, vor Owner-Entscheidung 2026-12-21)

> **Nachtrag:** Die Owner-Direktfreigabe 2026-12-21 (Orca `msg_b9e2949c9c38`) ist der
> Lead-Empfehlung nicht gefolgt, sondern hat **Atelier v2** als Gesamtkonzept gewählt
> und **Atelier × Original × Mosaik** als gleichwertige Konzeptoption bestimmt
> (O1–O6 in `DECISIONS.md`). Die folgenden Empfehlungen bleiben als historischer
> Begründungsstand erhalten.

1. **Kommandobrücke als Gesamtkonzept.** Sie adressiert die Audit-Bruchstellen U1–U7 am
   konsequentesten (56-px-Rail, Omnibox ⌘K, Slide-over statt Dauer-Sidebar, Run-Log mit
   Inspector). Selbstcheck 21:32Z: 0 Kontrastverstöße (3.766 Textknoten, min. 4,63:1),
   0 Touch-Verstöße (272 Controls), 0 Overflow in 36 Läufen, 0 Fehler. Die unabhängige
   QA 21:41Z bestätigt 0 Overflow, 0 Errors, 0 Touch-Verstöße (32 Controls/Load) und
   0 Kontrastverstöße bei 3.334 Textknoten/Placeholdern (0 unbestimmt, min. 4,63:1);
   Token-Paare sind n/a (keine expliziten Hex-Paare in `CONCEPT.md`). Overlay-A11y ist
   bestätigt behoben: 6 Loads mit offenem Nav-Overlay, 128/128 verdeckte Controls
   `inert`/`aria-hidden`, 0 Befunde. Trade-off bleibt die Lernkurve der
   Tastaturführung und die dichte Mono-Typografie (74 Ellipsis-Kürzungen).
2. **Atelier als ruhige Lese-/Schreibalternative.** Selbstcheck 21:26Z: min. Kontrast
   5,28:1 bei 2.584 Textknoten, 0 Verstöße; QA 21:41Z: Gesamt PASS (0 Verstöße, 0
   unbestimmt, 2.508 Textknoten, 53 Controls/Load 0 Touch-Verstöße, 0 Overflow, Tab/
   Motion 10/10, 6 Ellipsis, Token-Paare n/a). PNG-Set ist frisch: 12/12 neu erzeugte
   PNGs, neuestes 21:25Z nach `styles.css` (21:04Z).
3. **Broadsheet für maximale Ops-Dichte.** 0 Kontrastverstöße bei 3.646 Textknoten +
   42 Eingaben (min. 4,53:1); QA 21:41Z: Gesamt PASS (3.434 Textknoten/Placeholder, 0
   Verstöße, 0 unbestimmt, 25 Controls/Load 0 Touch-Verstöße, 0 Overflow, 90 Ellipsis,
   Token-Paare n/a). Trade-off: 8–10-px-Meta, hohe Dichte und mobil nur Tages-Feed;
   niedrigstes gemessenes Paar 4,53:1 — etwas mehr Kontrastreserve wäre wünschenswert.
4. **Studio Noir, Mosaik und Kairos** sind als eigenständige Alternativen (Spatial Glass,
   Bento Cards, Timeline-Ledger) vollständig dokumentiert und gemessen; alle drei bestehen
   die QA 21:41Z mit **Gesamt PASS**: Studio Noir (1.838 Textknoten, 0 Verstöße, 0
   unbestimmt, 20 Token-Paare PASS, 55 Controls/Load 0 Verstöße, 10/10 verdeckte
   Controls `inert`; Trade-off GPU-intensives Glas), Mosaik (1.888 Textknoten, 0
   Verstöße, 0 unbestimmt, 2 Token-Paare PASS, 23 Controls/Load 0 Verstöße, 0
   abgeschnittene Texte; Trade-off Bento-Höhen/Bonbon-Optik) und Kairos (2.056
   Textknoten, 0 Verstöße, 0 unbestimmt, 1 Token-Paar PASS, 16 Controls/Load 0
   Verstöße, 90/90 verdeckte Controls `inert`; Trade-off Ledger-Datenmodell und
   Serif-Subsets). Die Divergenz-Heuristik meldet über alle 15 Paare **0
   Skin-Nähe-Fälle**; die ähnlichsten Paare `studio-noir ↔ mosaik` (0,618, gleiche
   Display-Schrift/Palette/Radien, Layout 0,385) und `atelier ↔ kairos` (0,448) bleiben
   unter der Schwelle.

## 4. Querschnitts-Beobachtungen der unabhängigen QA (Stand 21:41:41Z)

- **Offline, Fehlerfreiheit, Overflow:** Alle sechs Konzepte bestehen in der QA mit
  0 externen Requests, 0 Konsole-/Page-Fehlern und 0 Overflow in den 24 geprüften
  Ladezuständen (3 Viewports × 2 Themes × 4 Screens).
- **Kontrast:** Alle sechs haben 0 DOM-Kontrastverstöße und 0 unbestimmte Textknoten
  (Atelier 2.508, Kommandobrücke 3.334, Studio Noir 1.838, Broadsheet 3.434, Mosaik
  1.888, Kairos 2.056). Die Token-Paar-Extraktion aus `CONCEPT.md` ist nur bei Studio
  Noir (20 Paare, 0 Verstöße), Mosaik (2, 0 Verstöße) und Kairos (1, 0 Verstöße)
  anwendbar; für Atelier, Kommandobrücke und Broadsheet n/a (keine expliziten
  Hex-Paare in `CONCEPT.md`).
- **Touch:** Alle sechs bestehen die QA mit 0 Verstößen (Controls/Load: Atelier 53,
  Kommandobrücke 32, Studio Noir 55, Broadsheet 25, Mosaik 23, Kairos 16); die
  Selbstchecks prüfen zusätzlich umfangreicher (z. B. Atelier 190, Kommandobrücke 272,
  Studio Noir 362, Kairos 231 Ziele).
- **Fokus, Reduced Motion, Layout:** Alle sechs bestehen Tab-Fokus 10/10, Reduced
  Motion 10/10; 0 Überlappungen/außerhalb/abgeschnittene Texte (Mosaik 0 abgeschnitten,
  Kairos 0 Überlappungen/außerhalb). Ellipsis-Kürzungen: Broadsheet 90,
  Kommandobrücke 74, Studio Noir 68 (plus 18 line-clamps), Mosaik 8 (plus 16
  line-clamps), Atelier 6, Kairos 6.
- **Overlay-A11y:** Kommandobrücke (6 Loads, 128/128 verdeckte Controls `inert`/
  `aria-hidden`, 0 Befunde), Studio Noir (6 Loads, 10/10 `inert`) und Kairos (6 Loads,
  90/90 `inert`) bestehen; Atelier, Broadsheet und Mosaik haben keine offenen Overlays.
- **Divergenz-Heuristik:** Kein Paar überschreitet die Schwelle; **0 Skin-Nähe-Fälle**
  über alle 15 Paare. Am ähnlichsten: `studio-noir ↔ mosaik` (0,618; gleiche
  Display-Schrift Space Grotesk, Palette/Radien ähnlich, Layout 0,385) und
  `atelier ↔ kairos` (0,448, nur Palette/Radien ähnlich). Das ist eine quantitative
  Heuristik, kein ästhetisches Urteil.
- **Pflichtdateien / PNG-Sets:** Bei allen sechs Konzepten 4/4 Pflichtdateien und
  PNG-Sets PASS; alle PNG-Sets sind frisch (Atelier 12 PNGs neu 21:25Z, Kommandobrücke
  18, Studio Noir 14, Broadsheet 14, Mosaik 18, Kairos 16). Die Root-Galerie besteht
  die QA ebenfalls (0 externe Requests, 0 Errors, 0 Overflow, 93 Bilder, 31 interne
  Links, 150 Controls 0 Verstöße, 6.588 Textknoten, Lightbox-Esc 3/3).

## 5. Quellen & Stand

- `AUDIT.md` (Ist-Audit, 2026-12-21, Repo-HEAD `6c0e95c`) und `evidence/ist/`.
- `concepts/<slug>/checks.json`: Kommandobrücke 21:32:43Z · Atelier 21:26:00Z ·
  Broadsheet 20:50:57Z · Studio Noir 21:20:38Z · Mosaik 21:10:57Z · Kairos 21:09:52Z
  (Archiv); **Atelier v2** 2026-12-21 (79 Screenshots, 40 Zustände); 
  **atelier-original-mosaik** 2026-12-21 (41 Screenshots, 20/20 Checks).
- `evidence/qa/report.md`: 2026-12-21T21:41:41Z (unabhängige Validierung der sechs
  Archivkonzepte; 6/6 PASS, Root-Galerie PASS, 0 offene Verstöße, Divergenz 0
  Skin-Nähe-Fälle).
- `evidence/qa/atelier-v2/report.md` + `checks.json` + `results.json` /
  `results-mosaik.json`: unabhängige QA für **Atelier v2** und
  **atelier-original-mosaik** (QA-Worker `qa-atelier-v2`, gegen
  `evidence/original-layout/layout-contract.json`). Stand 2026-12-21:
  **Mix 18/18 PASS** (Lauf 2026-12-21T23:12:30Z, 146,0 s, 9/9 Mosaik-Guards);
  **Atelier v2 18/18 PASS** (Lauf 2026-12-21T23:23:42Z, 137,1 s; `gallery`: 3/3
  Viewport-Loads, 255 Bilder/0 kaputt, 46 interne Links/0 fehlend/0 extern, 652
  Touch-Ziele/0 Verstöße, 10.662 Textknoten/0 Verstöße, Lightbox 3/3 geöffnet +
  3/3 per Esc geschlossen).
- `evidence/gallery/report.md`: Root-Galerie-Check **18/18 PASS**, 0 offene Befunde,
  212/212 Screenshots, 10.656 Textknoten (min. Kontrast 5,42:1, 0 Verstöße),
  650 Touch-Ziele (0 Verstöße), 308 Links (0 defekt, 0 extern), 0 Overflow.
- `concepts/atelier-v2/compare/COMPARE.md` und
  `concepts/atelier-original-mosaik/compare/COMPARE.md` (Side-by-Side-Paare).
- `evidence/prod-plan/DOSSIER.md` (Produktionsphase, offene Punkte, Deploy-Kette;
  Deploy-Status: nicht deployt). `concepts/<slug>/CONCEPT.md` und `manifest.json`
  (Profil, Thesen, Screenshotlisten). Galerie und Detailansichten: `index.html`;
  Entscheidungen: `DECISIONS.md`.
