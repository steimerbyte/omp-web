# Atelier — Editorial Paper / Calm Workspace

**Item:** #114 · **Slug:** `atelier` · **Stand:** 21. Dezember 2026
**Richtung:** Ruhiger redaktioneller Arbeitsplatz auf warmem Papier (hell) und im Nachtstudio (dunkel).

## Kurzthese

Atelier übersetzt omp-web in einen stillen Arbeitsraum: Eine leise Bibliothek links, eine
maximal 760 px breite Lesespalte in der Mitte, Randnotizen wie Bleistift am Blattrand und ein
schwebender Composer unten. Kalender wird zum **Terminheft** aus Agenda und Monatsblatt,
Einstellungen zur **aufgeschlagenen Doppelseite** mit Inhaltsindex. Die Ruhe entsteht aus
Papierflächen, Serifenüberschriften, Abstand und weichen warmen Schatten — nicht aus
Werkzeugleisten, Kartenrastern, Neon oder Fast-Schwarz.

## Ziele und Haltung

- **Lesen vor Bedienen.** Das Gespräch ist die Hauptfläche; Werkzeuge treten zurück und
  erscheinen als leise Registerzeilen, Randnotizen oder eine Zeile im Composer.
- **Redaktionelle Hierarchie.** P052-Serife für Überschriften und Sitzungstitel, Inter für
  Fließtext, Geist Mono nur für Metadaten, Nummern, Tasten und Status.
- **Wärme statt Härte.** Warmes Papier (`#FAF6EE`) und warmes Nachtstudio (`#1B1916`)
  statt kühlem Schwarz/Weiß; Akzent ist gebranntes Terrakotta, kein Mint.
- **Ein Ort für alles.** Sitzungen, Dateibaum, Bots, Terminal, Redaktionsplan, Newsletter
  und Skills liegen im Register wie auf einem Schreibtisch nebeneinander.
- **Mobile ist kein Schrumpf-Desktop.** Bibliothek wird Drawer, Composer wird Pille,
  Monatspillen werden zu Punkten, Inhalte kürzen sich respektvoll.

## Abgrenzung zu den anderen Richtungen

- **Nicht alte Werkhalle / OpenScale:** kein Fast-Schwarz, keine Nullradien, keine
  Haarlinien-Ästhetik, kein Mint; hier 13–22 px Radien, warme Schatten, Papierflächen.
- **Nicht Command-first:** Befehle sind eine Palette (`Strg K`), nicht die Hauptfläche;
  Tastatur ist Einladung, kein Zwang.
- **Nicht Spatial Glass:** keine schwebenden Glas-Layer, kein Blur; Materialien sind
  Papier, Bucheinband, Shelf und Tinte.
- **Nicht Dense Console:** kein Terminal-Look als Grundfläche; Datendichte bleibt lesbar
  und wird durch Register, Tabellen und ruhige Abstände gegliedert.
- **Nicht Bento Cards:** keine gleichförmige Kartenkachel; das Register ist eine
  redaktionelle Seite mit Spalten und Gewichtung.
- **Nicht Timeline:** der Verlauf ist ein Transkript mit Randnotizen, keine ereignis-
  zentrierte Zeitleisten-Visualisierung; der Kalender ist ein Terminheft.

## Aufbau und Navigationsparadigma

**Desktop (≥ 861 px):** Fixe Bibliothek links (288 px, ab 1220 px 264 px) mit
Projektwahl, Sitzungen, Bereichen (Sitzung, Register, Kalender, Einstellungen) und
Accountfuß. Rechts scrollt die Hauptfläche unabhängig. Der Chat nutzt eine zentrierte
Lesespalte (`min(760px, 100%)`), rechts daneben eine Randnotizspalte (146 px, sichtbar
ab 1361 px) für Kontext, Subagenten, geänderte Dateien und Palettenhinweis. Der Composer
ist als Dock am unteren Rand verankert (`left: var(--lib-w)`) und schwebt als Papierbogen
über dem Fluss; `padding-bottom` hält das Transkript frei.

**Register:** Kopf mit Kicker, Titel, Deck und Kennzahlen; oben links Sitzungen in omp-web
mit Status und Nummer, rechts die Explorer-Karte; darunter drei Spalten mit Bots, Terminal
und Statistik, dann Redaktionsplan, Newsletter und Werkzeugkasten.

**Terminheft:** Links Agenda des gewählten Tages plus „Demnächst“, rechts das Monatsblatt
als 6-Wochen-Raster (Montag zuerst, 42 Tage, KW-Angabe, Legende, warmes Heute-Feld).
Unter 1241 px rückt das Monatsblatt nach oben und die Agenda wird zweispaltig; mobil wird
sie einspaltig, „Demnächst“ entfällt.

**Einstellungen:** Inhaltsindex links (mobil horizontal scrollbar), rechts eine
Doppelseite mit Falz: linke Seite Modelle & Rollen, Darstellung, Quick Phrases; rechte
Seite Zugang, Accounts, Skills & Plugins. Unter 981 px wird die Doppelseite einspaltig.

**Mobile (≤ 860 px):** 60 px hohe Topbar mit Menü, `omp Atelier`, Palette und Theme.
Bibliothek liegt als Drawer (max. 304 px bzw. 86vw) mit Scrim, Fokusfalle und `inert` für
den Hintergrund bereit. Composer ist eine schwebende Pille über dem unteren Rand.

## Screens und Screenshots (12 PNGs, 1×, ohne Browserrahmen)

| Datei | Screen | Theme | Maße | Bytes |
|---|---|---|---|---:|
| `png/desktop-chat-dark.png` | Chat / Sitzung 114 | dunkel | 1440×900 | 322.456 |
| `png/desktop-chat-light.png` | Chat / Sitzung 114 | hell | 1440×900 | 327.918 |
| `png/desktop-nav-dark.png` | Register | dunkel | 1440×900 | 324.317 |
| `png/desktop-nav-light.png` | Register | hell | 1440×900 | 329.095 |
| `png/desktop-calendar-dark.png` | Terminheft | dunkel | 1440×900 | 221.651 |
| `png/desktop-calendar-light.png` | Terminheft | hell | 1440×900 | 223.824 |
| `png/desktop-settings-dark.png` | Einstellungen | dunkel | 1440×900 | 288.719 |
| `png/desktop-settings-light.png` | Einstellungen | hell | 1440×900 | 296.035 |
| `png/mobile-chat-dark.png` | Sitzung mobil | dunkel | 390×844 | 120.523 |
| `png/mobile-chat-light.png` | Sitzung mobil | hell | 390×844 | 119.312 |
| `png/mobile-calendar-dark.png` | Terminheft mobil | dunkel | 390×844 | 91.370 |
| `png/mobile-calendar-light.png` | Terminheft mobil | hell | 390×844 | 89.310 |

Die Screens sind über `index.html?screen=chat|nav|calendar|settings&theme=dark|light`
direkt anwählbar und zusätzlich über die Bibliothek, die Befehlspalette und die mobilen
Drawer-Links verbunden. Login war optional und ist nicht Teil dieses Entwurfs.

## Typografie und lokale Schriften

- **Display / Titel:** `"P052", "Palatino Linotype", Palatino, "URW Palladio L", "Noto Serif", Georgia, serif`.
  P052 ist eine lokale Systemschrift (Ghostscript-Familie, auf diesem Rechner unter
  `/usr/share/fonts/gsfonts/` vorhanden) und wird **nicht** als Datei mitgeliefert; der
  Stack fällt robust auf Palatino/Noto Serif/Georgia zurück. Titel 28–40 px, Gewicht 400,
  enge Laufweite; Sitzungstitel 22–34 px; kleine Serifentitel 17–22 px.
- **Fließtext:** `Inter` (variable, 100–900), 15–16,5 px, Zeilenhöhe 1,56–1,64; mobil
  15 px. Nutzernotiz 15–16 px. Keine externen Font-URLs.
- **Metadaten:** `Geist Mono` (400), 8–11 px, Laufweite 0,02–0,11em für Kicker, Status,
  Nummern, Datei- und Kalenderangaben.
- **Lokale Quellen:** `fonts/inter-variable.woff2`, `fonts/inter-latin-ext.woff2`,
  `fonts/geist-mono-400.woff2`, `fonts/geist-mono-latin-ext.woff2` aus dem Repo
  (`public/fonts/`), Lizenzen als `fonts/OFL-inter.txt` und `fonts/OFL-geist-mono.txt`.
  `fonts.css` definiert beide Familien lokal; der Browser bestätigte im Test
  `document.fonts`: „Inter 100 900 normal“ und „Geist Mono 100 900 normal“ geladen.
- **Einstellung:** „Serif für Überschriften“ schaltet `--font-serif` auf Inter um
  (`.sans-display`), ohne Layoutsprung.

## Farben und Material

| Token | Hell (Warmes Papier) | Dunkel (Nachtstudio) |
|---|---|---|
| `--paper` | `#FAF6EE` | `#1B1916` |
| `--shelf` | `#F2ECE1` | `#151310` |
| `--surface` | `#FFFDF8` | `#24211D` |
| `--surface-2` | `#F3EDE2` | `#2C2722` |
| `--surface-3` | `#EAE2D4` | `#35302A` |
| `--ink` | `#241F19` | `#EFE7DA` |
| `--ink-2` | `#473E34` | `#D4C9B9` |
| `--muted` | `#6B5F51` | `#AFA292` |
| `--line` | `#E2D8C7` | `#38322B` |
| `--accent` | `#9E421C` | `#E5966A` |
| `--accent-strong` | `#843414` | `#F0A77C` |
| `--accent-soft` | `#F8E8DA` | `#3D2A1E` |
| `--on-accent` | `#FFF9F2` | `#21140C` |
| `--indigo` / `--indigo-soft` | `#354675` / `#E8EAF2` | `#B3C1EE` / `#272B3B` |
| `--sage` / `--sage-soft` | `#45613B` / `#E5EBDE` | `#AECBA2` / `#263024` |
| `--amber` / `--amber-soft` | `#7D5514` / `#F4E7CF` | `#E8BB73` / `#362B1A` |
| `--today` / `--today-wash` | `#F1DDC6` / `#E8B183` | `#3A2B20` / `#E5966A` |
| `--danger` / `--focus` | `#93372F` / `#1F5C8A` | `#F0A29A` / `#F2B78C` |

**Gemessene Token-Kontraste (WCAG 2.x, aus den echten CSS-Variablen):**

| Paar | Hell | Dunkel |
|---|---:|---:|
| Tinte / Papier | 15,16 | 14,29 |
| Tinte / Shelf | 13,90 | 15,11 |
| Tinte / Fläche | 16,08 | 13,06 |
| Zweittinte / Fläche | 10,30 | 9,81 |
| Gedämpft / Papier | 5,76 | 7,02 |
| Gedämpft / Shelf | 5,28 | 7,42 |
| Gedämpft / Fläche 2 | 5,33 | 5,92 |
| Akzent / Papier | 5,99 | 7,44 |
| Akzent / Fläche | 6,36 | 6,79 |
| Akzent / Akzent-soft | 5,40 | 5,75 |
| On-Accent / Akzent | 6,18 | 7,61 |
| Indigo / Indigo-soft | 7,65 | 7,88 |
| Salbei / Salbei-soft | 5,71 | 7,75 |
| Bernstein / Bernstein-soft | 5,40 | 7,77 |
| Tinte / Heute | 12,37 | 11,07 |
| Gedämpft / Heute | 4,70 | 5,44 |
| Gefahr / Papier | 6,89 | 8,64 |
| Fokus / Papier | 6,59 | 9,96 |

**Browser-Kontrastmessung:** 2.584 sichtbare Textknoten in 24 Zuständen (3 Viewports ×
2 Themes × 4 Screens), effektive Hintergründe inklusive Alpha-Komposition, gemessen im
stabilen Endzustand nach abgeschlossenen Transitions. **Minimum 5,28:1** (Markenzeile
„Atelier · Ausgabe 12“ in `--muted` auf `--shelf`, hell), große Schrift minimum
6,18:1; **0 Verstöße** gegen 4,5:1 (normal) bzw. 3:1 (groß). Der Heute-Wash im
Kalender liegt hinter dem Inhalt: Auf dem Wash stehen ausschließlich Tinte-Texte
(Tageszahl, „Heute“-Label; selbst im ungünstigsten Vollüberlagerungsfall 10,80:1 hell
bzw. 5,41:1 dunkel), Terminpillen tragen eigene opake Soft-Flächen.

**Material:** Papierbögen mit 20 px Radius (Dialoge 22 px, Composer 20 px, mobil 22 px),
weiche warme Schatten (`--shadow-paper`, `--shadow-composer`), dünne Linien nur als
Falz, Trenner oder Fokus. Icons sind ein einziges Inline-SVG-Sprite mit 1,6 px Strich;
keine Icon-Fonts, keine externen Bilder.

## Dichte, Bewegung und reduzierte Bewegung

- **Dichte:** großzügig, aber nicht leer. Desktop-Chatfläche 760 px bei 16,5 px/1,64;
  Register dreispaltig; Einstellungen als Buchseite. Mobil 16 px Rand, 44 px Ziele.
- **Bewegung:** Standard-Easing `cubic-bezier(0.22, 0.61, 0.36, 1)`.
  Auftritt `.reveal` 280 ms mit 45 ms Staffelung; Composer-Übergänge 240 ms; Hover/
  Farbe 180–220 ms; Live-Puls 2,8 s. Der Composer eiert nicht mit, sondern bleibt ruhig.
- **`prefers-reduced-motion: reduce`:** globale Regel setzt Animationen und Transitions
  auf 0,01 ms, Iteration 1, Scrollverhalten auto. Zusätzlich Schalter „Bewegung
  reduzieren“ (`.reduce-motion`), der Theme/Schrift- und Motion-Einstellungen sofort
  anwendet. Browserprüfung: 6 emulierte Reduce-Läufe, maximal 0,01 ms für Animation und
  Transition, alle eingehalten; im Normalmodus 280 ms Reveal, 240 ms Composer-Transition,
  2.800 ms Puls.

## Interaktion im Offline-Click-Dummy

- **Bereiche & Theme:** Bibliotheksknöpfe wechseln Sitzung, Register, Terminheft und
  Einstellungen; `data-goto`-Links ebenso. Kopf-Theme-Schalter und Segment „Hell/Dunkel“
  setzen `data-theme`; URL-Query wird per `history.replaceState` versucht zu aktualisieren.
- **Befehlspalette:** `Strg K` (oder Lupe) öffnet; Suchfeld filtert Befehle nach Titel und
  Keywords (z. B. „kalender“), Pfeiltasten/Home/End navigieren, Enter führt aus, Escape
  schließt und stellt den Fokus wieder her; Tab bleibt in der Palette; Hintergrund `inert`.
- **Terminheft:** Monat wechseln (`‹ ›`), „Heute“ springt zu 21. Dez 2026; Tagesknopf
  wählt Tag und aktualisiert Agenda mit Fokus auf dem gewählten Tag. Termineinträge
  (Agenda und „Demnächst“) öffnen den Event-Dialog; Escape schließt mit Fokusrückgabe,
  „Zum Tag“ schließt, springt zum Tag und fokussiert das Tagesfeld. „+ Neuer Termin“ legt einen
  bearbeitbaren Dummy-Termin an und öffnet ihn.
- **Mobiler Drawer:** Menü öffnet die Bibliothek, fokussiert den Schließen-Knopf, setzt
  Hauptbereich/Topbar auf `inert` und zeigt Scrim; Tab/Shift+Tab bleiben im Drawer;
  Escape, Scrim-Klick, Schließen oder eine Bereichswahl schließen ihn und setzen den
  Fokus auf den Auslöser bzw. die neue Überschrift.
- **Einstellungen:** Inhaltsindex springt per Smooth-Scroll (bei reduzierter Bewegung
  sofort) zum Abschnitt und fokussiert ihn; Theme-Segment, Serifen- und Bewegungsschalter
  sowie Zugangs-Schalter zeigen „Gespeichert · gerade eben“. Eine Quick Phrase füllt die
  Notizleiste des Composers und wechselt zur Sitzung.
- **Composer:** Enter (ohne Shift) oder Senden hängt eine neue Nutzernotiz mit Uhrzeit an
  das Transkript an, leert das Feld und zeigt einen Toast. Tool-Schalter rotiert die
  Presets `read · edit · bash` → `… · task` → `Nur lesen`; Denken-Schalter wechselt
  `aria-pressed`. Formularauswahl für Modell/Rolle ist gestaltet, aber im Dummy ohne
  Backend.
- **Tastatur & Fokus:** Sichtbarer 2-px-`focus-visible`-Ring in `--focus`, Skip-Link,
  `aria-current`, `aria-pressed`, `aria-expanded`, `aria-modal` mit Fokusfallen für
  Palette, Event-Dialog und Drawer, Fokuswiederherstellung nach Schließen.

## Responsive und Touch

- Getestete Viewports: 1440×900, 1024×768 und 390×844 in beiden Themes, jeweils alle vier
  Screens. **0 horizontale Overflow-Fälle** (Dokument, Body, Hauptfläche, sichtbare
  Elemente außerhalb absichtlich horizontal scrollbarer Index-Leiste).
- Bibliothek: 288 px → 264 px unter 1220 px → Drawer unter 861 px.
- Chat: Randnotizen unter 1361 px ausgeblendet; mobil gekürzte Nutzernotiz, dritte
  Aufzählungszeile und `read`/`edit`-Toolzeilen ausgeblendet, `task`-Zeile bleibt.
- Kalender: 1241 px stapelt Monat über Agenda; mobil 44 px hohe Tagesfelder mit Punkten
  statt Pillen, „Demnächst“ ausgeblendet, damit der erste Bildschirm vollständig wirkt.
- Einstellungen: Index unter 1181 px horizontal, Doppelseite unter 981 px einspaltig,
  mobil 44 px hohe Selects, Segmente, Schalter und Phrase-Knöpfe; klickbare
  `set-row-label`-Zeilen dehnen sich auf 48 px Höhe (inkl. 44-px-Minimum + Polster).
- **Touch-Messung (390×844):** 190 sichtbare Bedienelemente geprüft, inklusive
  klickbarer `label[for]`-Ziele (Inline-Textlinks ausgenommen), kleinste Breite/Höhe
  **44 × 44 px**, **0 Verstöße**.

## Stärken, Schwächen, Aufwand und Risiken

**Stärken:** klare Leseführung und hohe Wiedererkennbarkeit; deutlicher Gegenentwurf zu
Werkhalle/OpenScale; starke Alltagsflächen für lange Sitzungen; Terminheft und
Einstellungs-Doppelseite fühlen sich eigenständig an; Kontrast, Fokus und mobile
Touch-Ziele sind gemessen sauber. Alles läuft offline mit lokalen Schriften.

**Schwächen:** Für Power-User ist die luftige Papierfläche weniger dicht als eine
Konsole; das Register braucht 900 px Höhe, um ganz zu passen (darunter scrollt es).
Die Monatspillen kürzen auf schmalen Spalten (Kurztexte „Redaktion“, „Rückblick“,
„Konzept-Review“), und im mobilen Kalender entfällt „Demnächst“. P052 ist eine
Systemschrift und nicht eingebettet; für Produktion sollte eine lizenzierte Serife als
WOFF2 gebündelt oder der Fallback bewusst geprüft werden.

**Umsetzungsaufwand:** mittel. Tokens, Typografie und Layouts sind klar strukturiert und
auf bestehende Komponenten übertragbar; der größte Aufwand liegt in Fokus-/`inert`-Logik
für Drawer und Dialoge, der echten Kalenderdaten-Anbindung sowie visuellen Regressionstests.
Risiken: Serifen-Fallback je Betriebssystem, dynamische Termindichte im 42-Tage-Raster,
Composer-Overlay mit variablen Transkriptlängen. Die Dummy-Interaktionen sind vollständig
geprüft (23/23), ersetzen aber keine echte Persistenz.

**Alltag & Mobil:** Der Entwurf eignet sich für lange Lesephasen, ruhiges Nachbereiten und
Planung; das Register bündelt Betriebswerkzeuge ohne Unruhe. Mobil bleibt die
Kernschleife (lesen, antworten, Termin prüfen) einhändig bedienbar; Sekundärlisten und
optionale Metadaten weichen bewusst.

## Verifikation, Dateien und Reproduktion

- **Browser:** Google Chrome for Testing **157.0.8103.78** (Chromium, headless),
  Playwright-core 1.65.1, Device-Scale 1, `--hide-scrollbars`.
- **Messung:** 24 Seitenzustände; **0 externe Requests**, 198 lokale Requests,
  0 fehlgeschlagene Requests, 0 Konsolenfehler, 0 Seitenfehler, 0 Overflow-Fälle,
  Kontrastminimum 5,28:1 mit 0 Verstößen, 190 Touch-Ziele (min. 44×44 px) mit
  0 Verstößen, 12/12 PNGs mit exakten Maßen, 23/23 Interaktionen bestanden.
- **Dateien:** `index.html`, `styles.css`, `app.js`, `fonts.css`, `fonts/` (4 WOFF2 +
  2 OFL-Lizenzen), `CONCEPT.md`, `manifest.json`, `checks.json`, `verify.mjs`,
  `render.mjs`, 12 PNGs in `png/`.
- **Reproduktion:** `taskset -c 0,1 node verify.mjs` startet einen lokalen Server auf
  127.0.0.1 und prüft alle Zustände; `index.html` läuft auch direkt per `file://` ohne
  Netz. `render.mjs` erzeugt die PNGs gegen einen lokalen Server.
- **Grenzen:** Der Click-Dummy nutzt feste Beispieldaten (21. Dez 2026) und persistiert
  Schalter/Theme nicht über Neuladen hinweg; Login und Backend sind nicht Teil des
  Entwurfs. Die automatische Kontrastmessung modelliert keine Farbverläufe; auf dem
  Heute-Wash stehen nur Tinte-Texte und opake Terminpillen, der Worst-Case für Tinte ist
  oben dokumentiert.
