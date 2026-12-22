# Original vs. Atelier × Original × Mosaik — Side-by-Side

Stand: 2026-12-22 · Quellen: `evidence/ist/screenshots/*.png` (35 Original-PNGs), `concepts/atelier-original-mosaik/png/*.png` (41 PNGs) + `manifest.json`, `concepts/atelier-v2/png/*.png` (für 3er-Bilder), `evidence/original-layout/{INVENTORY.md,layout-contract.json}`, `CONCEPT.md` (Mosaik + Atelier v2).
Methode: Unskaliert nebeneinander, 8-px-Trenner, 26-px-Labelstreifen; kein Zuschnitt, keine Retusche; Kompositing offline mit `sharp` (Repo-`node_modules`). Paare: Original links, Mosaik rechts (`compare/png/<viewport>-<screen>-<theme>.png`, 2888×926 / 788×870). 3er: Original | Atelier v2 | Mosaik (`3way-<screen>-<theme>.png`).
3er-Maße: `3way-projects/stats/scheduled-dark.png` = 4336×926 (3×1440 + 2×8 px Trenner), `3way-day-sheet-dark.png` = 1186×870 (3×390 + 2×8 px). Hinweis: „unskaliert“ und „Gesamtbreite ≤ ~3600 px“ sind bei 3×1440 px nicht gemeinsam erfüllbar; hier gilt unskaliert (Breite = Summe der Quellen + Trenner).

## Mapping (Original → Mosaik → Side-by-Side)

| Original (`evidence/ist/screenshots/`) | Mosaik (`concepts/atelier-original-mosaik/png/`) | Side-by-Side (`compare/png/`) |
|---|---|---|
| `chat-session-dark-1440x900.png` | `desktop-chat-dark.png` | `desktop-1440-chat-dark.png` |
| `chat-session-light-1440x900.png` | `desktop-chat-light.png` | `desktop-1440-chat-light.png` |
| `chat-empty-dark-1440x900.png` | `desktop-chat-empty-dark.png` | `desktop-1440-chat-empty-dark.png` |
| `explorer-file-open-dark-1440x900.png` | `desktop-explorer-dark.png` | `desktop-1440-explorer-file-open-dark.png` |
| `calendar-month-dark-1440x900.png` | `desktop-calendar-month-dark.png` | `desktop-1440-calendar-month-dark.png` |
| `calendar-month-light-1440x900.png` | `desktop-calendar-month-light.png` | `desktop-1440-calendar-month-light.png` |
| `calendar-week-dark-1440x900.png` | `desktop-calendar-week-dark.png` | `desktop-1440-calendar-week-dark.png` |
| `calendar-event-dialog-dark-1440x900.png` | `desktop-event-dialog-dark.png` | `desktop-1440-calendar-event-dialog-dark.png` |
| `scheduled-dark-1440x900.png` | `desktop-scheduled-dark.png` | `desktop-1440-scheduled-dark.png` + `3way-scheduled-dark.png` |
| `projects-dark-1440x900.png` | `desktop-projects-dark.png` | `desktop-1440-projects-dark.png` + `3way-projects-dark.png` |
| `stats-dark-1440x900.png` | `desktop-stats-dark.png` | `desktop-1440-stats-dark.png` + `3way-stats-dark.png` |
| `newsletter-dark-1440x900.png` | `desktop-newsletter-dark.png` | `desktop-1440-newsletter-dark.png` |
| `skills-dark-1440x900.png` | `desktop-skills-dark.png` | `desktop-1440-skills-dark.png` |
| `settings-models-dark-1440x900.png` | `desktop-settings-models-dark.png` | `desktop-1440-settings-models-dark.png` |
| `settings-themes-light-1440x900.png` | `desktop-settings-themes-light.png` | `desktop-1440-settings-themes-light.png` |
| `login-dark-1440x900.png` | `desktop-login-dark.png` | `desktop-1440-login-dark.png` |
| `login-light-1440x900.png` | `desktop-login-light.png` | `desktop-1440-login-light.png` |
| `recover-dark-1440x900.png` | `desktop-recover-dark.png` | `desktop-1440-recover-dark.png` |
| `chat-session-dark-390x844.png` | `mobile-chat-dark.png` | `mobile-390-chat-dark.png` |
| `chat-session-light-390x844.png` | `mobile-chat-light.png` | `mobile-390-chat-light.png` |
| `chat-empty-dark-390x844.png` | `mobile-chat-empty-dark.png` | `mobile-390-chat-empty-dark.png` |
| `calendar-month-dark-390x844.png` | `mobile-calendar-dark.png` | `mobile-390-calendar-month-dark.png` |
| `calendar-day-sheet-dark-390x844.png` | `mobile-day-sheet-dark.png` | `mobile-390-calendar-day-sheet-dark.png` + `3way-day-sheet-dark.png` |
| `scheduled-dark-390x844.png` | `mobile-scheduled-dark.png` | `mobile-390-scheduled-dark.png` |
| `mobile-nav-grid-open-dark-390x844.png` | `mobile-nav-dark.png` | `mobile-390-mobile-nav-grid-dark.png` |
| `sidebar-drawer-open-dark-390x844.png` | `mobile-drawer-dark.png` | `mobile-390-sidebar-drawer-dark.png` |
| `settings-models-dark-390x844.png` | `mobile-settings-dark.png` | `mobile-390-settings-models-dark.png` |
| `login-dark-390x844.png` | `mobile-login-dark.png` | `mobile-390-login-dark.png` |
| `login-light-390x844.png` | `mobile-login-light.png` | `mobile-390-login-light.png` |

**Nicht gepaart (Gegenstück fehlt):** Original `chat-overfull-*` (3), `chat-empty-light-1440x900.png` (Mosaik fehlt), `settings-themes-dark-1440x900.png` (Mosaik hat nur Themes hell), `chat-session-dark-1024x768.png` (Mosaik nur 1440/390) = 6 von 35 Originalen ungepaart; `calendar-month-light-390x844.png` fehlt in Original und Mosaik. Mosaik-41er-Set enthält zusätzlich 14 Showcase-/Theme-Varianten ohne Original-PNG (u. a. `mobile-projects-dark/light`, `mobile-stats-dark/light`, `desktop-projects-light`, `desktop-stats-light`, `desktop-day-sheet-light`, `desktop-scheduled-light`, `mobile-calendar`-Light-Varianten).

## Was bleibt Original / Was kommt von Atelier v2 / Was kommt von Mosaik

| Bereich | Was bleibt Original | Was kommt von Atelier v2 | Was kommt von Mosaik |
|---|---|---|---|
| Shell & Navigation | Rail 72, Sidebar 320, Topbar 48, Main ab x=392; Menü-/Rail-Reihenfolge, aktive Zustände, 3×3-Mobile-Nav | Papier/Nachtstudio-Tokens, Serif/Terrakotta, Fokus, AA, Motion, 89-px-Mobil-Topbar, Nav-Close-Button | Keine Widgets in Rail/Sidebar/Topbar/Composer/Kalenderraster (Guard: 0 `mix-*`); Kopfstreifen für Nav-Close |
| Sidebar/Explorer | Projektkopf, Suche, Bots, Projekte, Sessions, Datei-Explorer; Dateipanel 575 px rechts | Kopf zeigt `omp-audit-project` (MD9), Material, Drawer-Tabs oben, Composer-Wrap (MD1) | Nur Kartenmaterial in Panels; Drawer-Gruppenzähler als Badge |
| Chat/Composer | 760-px-History, Rollen/Meta, Aktionen, Composer-Controls, Empty-State | Serif-Antworten, Kartenkanten, Fokus, Lightbox/Suche-Flow | Nur Material an Prozess-/Antwortblöcken, Tints, Radien (keine Struktur) |
| Kalender & Day-Sheet | Toolbar-Reihenfolge, 7×6-Raster, Wochen/Tag, Event-Dialog, Day-Sheet-Felder + Buttons | Karten-Inset, Chips/Events ≥ 22 px, Wochenkopf, Hover-`+`, mobil Bottom-Sheet, X + Löschen im Event-Dialog | Day-Sheet-Termine als Tint-Karten je Terminfarbe; Monats-Chips mit ruhiger Kante; Raster/Toolbar unverändert |
| Settings | Modal ~1180×855, 3 Spalten, 21 Nav-Einträge, Modelle/Themes/Provider | 248/212/1fr, 9 Rollen, Denkmodus-Spalte, Top-× + Footer, mobil 96-px-Leiste ohne Provider-Spalte (MD8) | Kartenmaterial an Settings-Karten/Blöcken; Provider-Spalte nur Desktop Models-Tab |
| Login/Recover | Zentrierte Karte, Header, Felder, SHOW, Sign in, Forgot password?, Footer | 460-px-Karte, Fokusring, Recover-Inline-Button + „Back to omp-web“ | Kartenkante + Tint-Streifen an der Auth-Karte |
| Projekte | Header, Suche, Filter-Tabs, „+ Neues Projekt“, Karten/Status/Kennzahlen/Pfad, Öffnen →/Trash | Filterzeile mit „+ Neues Projekt“ rechts, Karten-Material | 5 Bento-Widgets zwischen Filterleiste und Liste; Projektkarten als Bento-Tiles (2-spaltig), Kennzahlen-Sub-Grid, Pfad-Tile, Fortschrittsbalken |
| Statistik | Kopf „Nutzung & Statistik“, Tabs 24 Std./7 Tage/30 Tage/90 Tage | Empty-State-Karte statt Spinner-Text | 7er-KPI-Bento (12-Spalten), Balken, Kontext-Meter, Demo-Hinweis; Demo-Werte ersetzen Leerzustand |
| Geplante Aufgaben | Kopf, Summary, „Neue geplante Aufgabe“, 3 Tasks, Aktionsreihenfolge, Task-Dialog | Klartext-Cron + Roh-Cron, einzeilige Aktionsreihe Desktop, Material | Bento-Task-Kacheln (7/5/12) mit getöntem Titelblock, Meta-Sub-Zellen, Aktionszeile |
| Mobil | 3×3-Nav, Drawer, Day-Sheet, Settings, Monatsraster, Login | 89-px-Topbar, Drawer-Tabs oben, Nav-Close im Grid (E6), 96-px-Settings-Leiste, Composer/Quick-Phrases umbrechend | Drawer-Badges, Day-Sheet-Tint-Karten, Bento-Task-Kacheln (Kebab umbricht mobil), 2-spaltige Widgets mobil |

## Abweichungen (Mosaik-spezifisch + geerbt)

| Bereich | Abweichung | Begründung |
|---|---|---|
| Projekte (Bento) | Widget-Reihe (Heute, Sitzungen, Offene Tasks, Nächster Termin, Status) + Bento-Projektkacheln statt gestapelter Vollbreite-Karten; zusätzliche Sub-Zellen/Fortschrittsbalken/Pfad-Tile | Additive Mosaik-Schicht in bestehenden Content-Flächen (MANIFEST `mosaikInfluence`) |
| Statistik (Bento) | KPI-Bento mit 7 Kacheln, Balken, Meter, Chips; ersetzt den leeren Original-Panel „Noch keine Sitzungen“ durch Demo-Werte („Demo-Vorschau“); Zeitraum-Tabs filtern nicht dynamisch | Mosaik-Showcase, bewusst dokumentiert |
| Geplant (Bento) | Task-Kacheln mit Spannen 7/5/12 (Desktop 2 Zeilen: 7+5, dann 12), getöntem Titelblock und 3 Meta-Sub-Zellen (Nächster/Letzter Lauf, Demo-Hinweis) | Mosaik; Reihenfolge/Funktion der Aktionen bleibt |
| Day-Sheet | Terminzeilen als Karten mit Tint je Terminfarbe (Akzent/Sage/Amber/Indigo/Rot), Zeit als Chip/Pill | Mosaik-Kartenmaterial; Ablauf/Buttons unverändert |
| Chat/Settings/Login | Nur Kartenmaterial (Radien, Tints, Kanten); keine neuen Widgets | Additiv, keine Struktur |
| Mobile Nav | Eigener 52-px-Kopfstreifen über dem 3×3-Raster für den Schließen-Button (Overlap 0); Labels „Statistik“/„+ Neu“ in Satzschreibung | Konzept-Fix gegenüber v2 (Close im Grid); Overlap-Prüfung |
| Drawer | Zähler als Badge an `// PROJEKTE //` (1) und `BOTS` (2); „Sessions“ bleibt Listenkopf; Tabs + X oben; Datei-Explorer sichtbar | Sichtprüfung (Mosaik + v2) |
| Provider/Bento | Provider-Spalte nur im Desktop-Models-Tab (248/212/1fr), mobil ausgeblendet; `mix.css` nur Content-flächig | Geerbt von v2/MD8 + Mosaik-Guard |
| Geerbt v2 | MD1 Composer-Wrap, MD2 mobile Topbar 89 px, MD3 1024-Kürzungen (nur CONCEPT, kein 1024-PNG), MD4 Wochenkopf, MD5 Events/Chips, MD6 Monatszellen 88 px + Karten-Inset, MD7 Touch 44 px, MD8 Settings, MD9 Sidebar-Kopf, E1–E6, Event-Dialog (Datum/Zeit inline, Footer rechts, X, Löschen), Empty-State-Karten, Recover-Karte | CONCEPT.md Mosaik („Was kommt von Atelier v2“ + Mini-Abweichungen) |
| Sichtprüfung mobil | Mosaik-Monatsraster: 6. Wochenzeile ragt aus 390×844 (Scroll); Chips mehrzeilig/dicht in Zelle 21; Scheduled: Kebab rutscht in 2. Aktionszeile, CTA links; Drawer-Tabs oben; Day-Sheet unten verankert | Abgeleitet aus v2-MD4/MD5/MD6 + Bento-Material |
| 41 PNGs | 25 Desktop + 16 Mobil; 14 Showcase-Shots (Projekte/Stats/Geplant/Day-Sheet inkl. Light-Varianten), mehr als die 35 Original-PNGs | Mosaik manifest.json |

## Bewertung Layout-Treue

- **Chrome sehr hoch:** Rail/Sidebar/Topbar/Explorer/Kalender-Toolbar/Settings/Login/Nav-Grid sind gegenüber Original und Atelier v2 deckungsgleich; kein Original-Button verschoben oder entfernt (Button-Parität via `verify.mjs`).
- **Content-Flächen bewusst umgebaut:** Projekte, Statistik, Geplante Aufgaben und Day-Sheet weichen als Bento-Flächen sichtbar vom Original ab — additiv im Content, aber nicht mehr layoutgleich. Wer strikte 1:1-Treue außerhalb der Chrome braucht, liegt bei Atelier v2 näher; Mosaik liefert dafür die klarsten modularen Flächen.
- **Risiken:** Statistik zeigt Demo-Werte statt Original-Leerzustand; mobile Bento-Kacheln und Monats-Chips sind dicht (Umbruch/Scroll); 6 Original-Screens haben kein Mosaik-PNG, 14 Mosaik-PNGs kein Original.
