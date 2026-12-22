# Mosaik — Modular Bento Cards / Widget Workspace

**Konzept-Slug:** `mosaik` · **Item:** #114 (UI-Komplett-Redesign omp-web) · **Status:** Click-Dummy + 18 Screenshots + Messbericht
**Ordner:** `docs/design/2026-12-full-reset/concepts/mosaik/`

## 1. Leitbild & These

**These:** omp-web ist kein Chat-Fenster mit angehängter Toolbar, sondern ein **modulares Bento-Board**: großzügig gerundete Karten (18–24 px) in einem ruhigen, warmen Papier- bzw. tiefen Nachtgrund. Jede Domäne (Chat, Sitzungen, Projekte, Kalender, Dateien, Agenten, Terminal, Planung, Bots, Phrases) bekommt eine eigene Karte mit **kategorischem Farbtint** statt grauer Flächen. Es gibt keine dauerhafte linke Sidebar: die App-Bar oben trägt Brand, Workspace-Switcher, Suche, vier Bereichs-Tabs, Theme-Umschalter und Avatar; auf Mobil rückt eine schwebende Bottom-Dock mit vier Zielen an ihre Stelle.

**Zielgefühl:** freundlich, übersichtlich, „aufgeräumter Schreibtisch mit bunten Modulen“ — schnell erfassbar, angenehm für lange Sessions, ohne die Strenge eines Dashboards oder die Kälte eines Terminals. Farbe dient als **Wegweiser** (Cobalt = Fokus/Navigation, Tangerine = Zeit/Planung, Sage = Erledigt/Dateien, Rose = Schutz/Änderungen), nicht als Dekoration.

## 2. Layout- & Navigationsparadigma

- **App-Bar (60 px) statt Sidebar:** Brand „omp-web“ mit 2×2-Mosaik-Logo, Workspace-Switcher (öffnet Projekt-Popover), Suchfeld (⌘K), `.app-tabs` (Chat · Übersicht · Kalender · Einstellungen), Theme-Button, Avatar „BS“.
- **Übersicht als Bento-Raster (Desktop):** 12-Spalten-Grid, 3 Zeilen mit Gewichtung `1.36fr / 1fr / 0.95fr`. Zeile 1: Sitzungen (span 6, Kacheln mit Projekt-Zeit-Meta, Titel, Modell und Status-Chip) + Projekte (3) + Kalender (3). Zeile 2: Dateien (4) + Agenten (4) + Terminal (4). Zeile 3: Scheduled Tasks (5) + Bots & Newsletter (4) + Quick Phrases (3). Unter 1040 px werden die Reihen automatisch hoch und der Kalender einspaltig (Rail darunter); zwischen 1041 und 1340 px nutzen Event-Pills Kurzlabels, damit nichts abgeschnitten wird.
- **Chat als große Karte + Composer-Karte:** Transcript mit User-Bubble, Assistant-Text, bunten Tool-Chips (`bash`, `read`, `edit`, `task`), aufgeklapptem Diff-Ausschnitt und Typing-Indikator; rechts eine Rail mit Sitzungs-, Modell-/Kontext- und Tool-Metadaten (läuft auf Desktop 1440×900, mobile ausgeblendet).
- **Kalender:** Monatsraster als große Karte (KW-Spalte, Wochenend-Tints, Heute-Zelle mit Termin-Pills), rechte Rail mit „Heute“, Aufgaben-Karte (Checkboxen + Fortschritt) und Scheduled-Task-Karte.
- **Einstellungen als Kachel-Galerie:** Modelle & Rollen (2×2-Rollenboard), Theme-Vorschau (zwei Mini-Bento-Boards), Quick Phrases, Zugriff, Skills & Plugins (Switch-Liste); Detailaktionen öffnen ein Sheet.
- **Mobil (≤ 480 px, Referenz 390×844):** App-Bar ohne Tabs/Suche (Switcher nur als Icon-Pille), schwebende Bottom-Dock mit 4 Zielen (Chat, Übersicht, Kalender, Einstellungen), Karten einspaltig bzw. 2-spaltig. Die Übersicht zeigt kuratiert Sitzungen, Projekte + Kalender, Dateien + Agenten, Scheduled Tasks — alle vier Reihen schließen oberhalb des Docks ab. Chat: Composer wird auf zwei Zeilen verdichtet (Rollen-Segment + Pill-Zeile mit Senden). Kalender: Monat, Heute und Aufgaben passen ohne Anschnitt über den Dock.

## 3. Screens & Zustände

| Screen (`?screen=`) | Rolle | Desktop (1440×900) | Mobil (390×844) |
|---|---|---|---|
| `chat` (Default) | Aktive Sitzung, Transcript, Composer, Sitzungs-Rail | Ja | Ja, ohne Rail; Composer kompakt |
| `nav` | Übersicht / Bento-Board mit 9 Widgets | Ja | Ja, 6 Widgets (Terminal, Bots, Phrases ausgeblendet) |
| `calendar` | Monat, Heute, Aufgaben, Scheduled Task | Ja | Ja, Monat + Heute + Aufgaben (Scheduled Card aus) |
| `settings` | Kachel-Galerie + Detail-Sheets | Ja | Ja, 2-spaltig; Skills unter dem Falz |
| `login` (Bonus) | Anmeldekarte mit Mosaik-Art | Ja | Ja, App-Bar reduziert |

**URL-Steuerung:** `?screen=chat|nav|calendar|settings|login&theme=dark|light` (Default `chat` / `dark`). Der Umschalter schreibt per `history.replaceState` zurück (auf `file://` mit try/catch, falls der Browser das verweigert). Das Theme wird per Inline-Script im `<head>` **vor dem ersten Paint** gesetzt (kein Dark-Flash).

## 4. Typografie

- **Headlines:** Space Grotesk 700 (kompakt, leicht geometrisch, `letter-spacing: -0.02em`), lokal `fonts/space-grotesk.woff2`.
- **Body/UI:** Inter Variable 400–700 (Formulare, Fließtext, Buttons), lokal `fonts/inter-variable.woff2` + `fonts/inter-latin-ext.woff2`.
- **Metadaten/Mono:** Geist Mono 400/500/600 (Zeiten, Datei- und Modellnamen, Kicker, Code/Diff), lokal `fonts/geist-mono-400.woff2` + `fonts/geist-mono-latin-ext.woff2`.
- Lizenzen liegen als `OFL-*.txt` daneben. Keine Google-Fonts-Requests, kein CDN.
- **Skala (Auszug):** Page-Title 34 px / Mobile 24 px; Section/Karten-Titel 18–20 px; Karten-Headlines 16–17 px; Body 14,5 px (Chat), 13,5 px mobil; Meta 10–12 px Mono. Keine Schrift unter 10 px.

## 5. Farbsystem & Tokens

**Dark „Night Pop“:** Grund `#111119`, Karten `#1C1C2A`, Karte-2 `#242436`, Text `#F1F1F8`, Sekundär `#A9A9BF`, Akzente `#7C9BFF` (Cobalt), `#FF8B5C` (Tangerine), `#5FC79A` (Sage), `#F27BA5` (Rose).

**Light „Paper & Pop“:** Grund `#F6F3EB` (warmes Papier), Karten `#FFFFFF`, Karte-2 `#F1EDE3`, Text `#1B1B22`, Sekundär `#5E5E6B`, Akzente `#2F5BE0`, `#D9551F`, `#2F7A57`, `#B83A63`. Für Text auf Tints kommen dunklere Ink-Varianten zum Einsatz: `--tangerine-ink #A8410F`, `--sage-ink #25684B`, `--rose-ink #A9335A`, `--cobalt-ink #2F5BE0`.

### Tint-Tokens (Kartenflächen)

| Rolle | Dark | Light |
|---|---|---|
| Cobalt-Tint | `#282B44` | `#E6EBFB` |
| Tangerine-Tint | `#372930` | `#FAEBE4` |
| Sage-Tint | `#243137` | `#E6EFEB` |
| Rose-Tint | `#362739` | `#F6E7EC` |
| Neutral-Tint | `#262638` | `#F1EDE3` |
| Tracks (Meter) | `#3A4068 / #523B3C / #2F4A49 / #4C3549` | `#C9D5F6 / #F1D3C2 / #C4DED3 / #EFCBD8` |

### Kontrast (WCAG 2.x, berechnet & im Verify gemessen)

| Paar | Light | Dark |
|---|---|---|
| Ink auf Grund | 15,44 | 16,71 |
| Ink auf Karte | 17,12 | 14,96 |
| Sekundär auf Karte | 6,38 | 7,30 |
| Sekundär auf Grund | 5,76 | 8,15 |
| Cobalt auf Karte | 5,69 auf Weiß | 6,40 |
| Cobalt-Ink auf Cobalt-Tint | 4,78 | 5,26 |
| Tangerine-Ink auf Tint | 5,27 | 5,98 |
| Sage-Ink auf Tint | 5,67 | 6,45 |
| Rose-Ink auf Tint | 5,31 | 5,41 |
| Sekundär auf Tint (min.) | 5,3 | 5,81 |
| Primärbutton | Weiß auf `#2F5BE0` = 5,69 | `#111119` auf `#7C9BFF` = 7,15 |

Der **dunkelste gemessene Textkontrast** über alle 30 Seitenzustände (3 Viewports × 2 Themes × 5 Screens, 1.914 Textpaare) ist **4,78:1** (Cobalt-Ink `#2F5BE0` auf Cobalt-Tint `#E6EBFB`, z. B. Tool-Chip „task“, Link „Workspace wechseln“, Chip „Online“ im Light-Theme). Alle Paare erfüllen AA (≥ 4,5:1; große Texte ≥ 3:1), 0 Verstöße.

## 6. Radii, Flächen, Elevation, Dichte

- **Radii:** Karten 22–24 px (Bento), Kacheln 20–22 px, innere Zeilen 12–15 px, Pills/Chips 999 px, Buttons 14–16 px, Dialoge/Sheets 24 px. Kein 0-px-Element außer Trennlinien.
- **Elevation:** Weiche, niedrige Schatten (`--shadow`, `--shadow-lift`, `--shadow-pop`) plus 1-px-Hairline `--line` für Kontur; Tint-Karten tragen oft keine Kontur, sondern nur Fläche + Schatten. Kein Neumorphismus, keine Glas-Effekte.
- **Dichte:** Desktop luftig (16–20 px Karten-Padding, 12–16 px Gaps, 32–44 px Controls, Tabellenzeilen 36–44 px); Mobil kompakter, aber **alle Touch-Ziele ≥ 44×44 px** (Aufgaben-Checkbox: 44×44-Hit-Fläche um das sichtbare 22×22-Kästchen).
- **Icons:** Eigenes 24-px-Linien-Sprite (1,7 px Stroke, runde Caps/Joins, `currentColor`), pro Kontext in farbigen `glyph-circle`-Badges (28–34 px) oder als nacktes Icon in Buttons. Keine Emoji-Icons, keine Icon-Font.

## 7. Motion

- **Easing:** `cubic-bezier(0.34, 1.32, 0.64, 1)` (leichter Pop-Überschwinger) für Karten, Sheets, Pills.
- **Dauern:** 180–260 ms (`--dur-fast 180ms`, `--dur-med 220ms`, `--dur-slow 260ms`); Karten erscheinen per `cardReveal` (240 ms, 28 ms Stagger je `--i`); Hover-Lift −2 px (220 ms); Press-Scale 0.985 (160 ms); Overlays/Switches 180–240 ms.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` setzt `animation: none !important; transition: none !important; scroll-behavior: auto`. Gemessen: `.card`, `.btn`, `.tab`, `.session-tile` → `animation-name: none`, `animation-duration: 0s`, `transition-duration: 0s`.

## 8. Click-Dummy: Interaktionen

- **Navigation:** Desktop-Tabs, mobile Bottom-Dock und alle `data-nav`-Links wechseln Screen + ARIA-Zustand (`aria-current="page"`) und synchronisieren die URL.
- **Theme:** App-Bar-Button toggelt Dark/Light (Icon Sonne/Mond, Label, URL); zusätzlich zwei Theme-Karten in Einstellungen.
- **Projekt-Switcher:** Popover mit Projektliste; Auswahl aktualisiert den Workspace-Namen im Switcher (inkl. `aria-label`) und schließt.
- **Termine:** Alle Event-Pills/Heute-Einträge sowie „+ Termin“ öffnen `#eventDialog` mit Titel, Zeit, Ort, Personen, Vorbereitung; `data-event="new"` als neuer Termin.
- **Einstellungen-Sheets:** „Rollen bearbeiten“, „Bearbeiten“, „Zugriff verwalten“, „Details“ öffnen `#settingsSheet` mit passendem Inhalt; Speichern/Esc/Backdrop schließen.
- **Fokusfallen:** Alle drei Overlays setzen Fokus auf den Schließen-Button, halten Tab/Shift-Tab im Dialog (plus `focusin`-Guard), schließen mit Esc und geben den Fokus an den Auslöser zurück — im Verify auf Desktop und Mobil je 3/3 geprüft.
- **Composer:** Submit hängt die Nachricht als neue User-Bubble an, scrollt ans Ende, leert das Feld; „Thinking“ toggelt `aria-pressed` + Text (mittel/aus); Rollen-Segment, Tool-Preset und Modell-Pill reagieren visuell; Kontext-Meter ist statisch (62 %).
- **Aufgaben:** Checkboxen (44×44-Hit-Fläche, 22×22-Optik, Fokusring am Kästchen) aktualisieren „x von 3 erledigt“, Meter und Header-Chip; Karten-View-Switch (Monat/Woche/Tag) toggelt nur `aria-pressed` (Monatsraster bleibt).
- **Login (Bonus):** Submit wechselt zurück in den Chat (Demo-Session), ohne echte Auth.

## 9. Messwerte & Nachweise (`checks.json`, `verify.mjs`)

Browser: **Google Chrome for Testing 157.0.8103.78**, headless via Playwright-core 1.65.1 (offline `file://`, `taskset -c 0,1`). Matrix: 1440×900, 1024×768, 390×844 × Dark/Light × 5 Screens = **30 Seitenzustände**.

| Prüfung | Ergebnis |
|---|---|
| Externe Requests | **0** |
| Console- / Page-Errors | **0 / 0** |
| Horizontaler Overflow (Root + Elemente) | **0 Verstöße** |
| Abgeschnittene Texte (`scroll > client` ohne bewusste Ellipsis) | **0** (8 bewusste Single-Line-Ellipsis, z. B. mobiler Chat-Titel/Diff-Zeile) |
| Textkontrast (1.898 Paare) | **min. 4,78:1**, 0 Verstöße |
| Mobile Touch-Targets (390×844, 144 Controls) | **0 Verstöße** (alle ≥ 44×44 px; auch Checkbox-Inputs direkt gemessen, keine Label-Umleitung) |
| `:focus-visible` (Tastatur-Tab, Desktop + Mobil) | **bestanden** (3-px-Cobalt-Ring; Suchfeld via `:focus-within`) |
| Fokusfallen / Esc / Fokus-Rückgabe (3 Overlays × 2 Viewports) | **6/6 bestanden** |
| `prefers-reduced-motion` | **respektiert** (0s / `none`) |
| Theme-Toggle + Tab-Navigation | **funktional** (URL-Sync, `aria-current`) |
| PNGs (IHDR/Manifest) | **18/18 gültig**, 10× 1440×900 + 8× 390×844 |
| Fonts geladen | Space Grotesk, Inter, Geist Mono — **ja** (lokal) |

## 10. Stärken, Schwächen, Aufwand, Risiko, Eignung

**Stärken:** sofort verständliche Modul-Metapher; Farbtints stiften Orientierung und heben Zustände (Läuft/Fertig/Geschützt/Heute) ohne visuellen Lärm; Chat, Kalender und Einstellungen teilen dieselbe Kartensprache; exzellente AA-Marge (Minimum 4,78:1); Mobil-Parität ohne Feature-Verlust im Chat; sehr geringe technische Komplexität (reines HTML/CSS/JS, keine Abhängigkeiten).

**Schwächen:** Bento-Raster können bei sehr vielen Widgets oder langen Inhalten schnell höhenkritisch werden (erfordert bewusste Kuration wie im Mobile-Board); viele Farbtints bergen das Risiko der „Bonbon-Optik“, wenn sie unbedacht vermehrt werden; der Pop-Easing-Überschwinger ist bewusst spielerisch und nicht für alle Marken passend; die kräftigen Tints verlangen in Light konsequent dunklere Ink-Farben (deshalb die `*-ink`-Tokens).

**Aufwand / Risiko:** Umsetzung im bestehenden omp-web ist **mittel**: Tokens + Karten-Komponenten + App-Bar/Dock sind überschaubar; der größte Aufwand liegt in der responsiven Kuration (welche Widgets mobil sichtbar bleiben) und der Umstellung bestehender Listen/Tabellen auf Karten. Risiko: gering technisch, mittel gestalterisch (Disziplin bei Tint-Einsatz und Dichte). Kein neues Framework nötig.

**Eignung Alltag / Mobile:** Sehr gut für den Alltag, weil Chat, Sitzungen und Planung gleichzeitig sichtbar bleiben und der Theme-Wechsel (Papier für Tag, Nacht für Abend) angenehm ist. Mobil überzeugt die schwebende Dock + kompakte 2-Spalten-Kacheln; Chat bleibt durch verdichteten Composer und Chips ohne Argumente voll nutzbar. Weniger geeignet für extrem dichte Datenmengen (Logs, große Tabellen) — dafür bräuchte es Detailansichten.

## 11. Abgrenzung

- **Alte „Werkhalle“:** dort Fast-Schwarz, 0-px-Radien, 1-px-Hairlines, Mint-Akzent, Stack Sans Notch, Sidebar-zentriert. Mosaik setzt dagegen auf **runde Karten (18–24 px), warme Tints (Cobalt/Tangerine/Sage/Rose), Space Grotesk/Inter/Geist Mono, App-Bar + Bento-Board** und eine schwebende Mobile-Dock.
- **Editorial Paper:** wäre stark serifig/typografisch und textlastig; Mosaik bleibt UI-modular mit Mono-Metadaten und bunten Zuständen.
- **Command-first:** Paletten-/Tastatur-getrieben mit versteckter Fläche; Mosaik zeigt Inhalte offen als Karten, die App-Bar-Suche ist nur ein Einstieg.
- **Spatial Glass:** Blur/Transluzenz/Ebenen; Mosaik nutzt **opake** Tints und weiche Schatten — besser lesbar, günstiger, kontrastsicher.
- **Dense Console:** kompakte Zeilen und Terminal-Ästhetik; Mosaik gibt dem Terminal nur eine Karte unter vielen.
- **Timeline:** chronologische Strom-Ansicht; Mosaik ordnet nach Domänen-Kacheln, der Kalender liefert die Zeitachse.

## 12. Offene Lücken & bewusste Grenzen

- Reiner **Click-Dummy**: kein Backend, keine Persistenz; Reload setzt Demo-Zustand zurück. Suche, Avatar, Sitzungs-Dots, Tool-Chips, Modell-/Tool-Pills und „Kontext 62 %“ sind ohne Funktion (bewusst dekorativ).
- **Mobile Übersicht** blendet Terminal, Bots und Quick Phrases aus (im DOM vorhanden, per CSS versteckt); **Einstellungen** zeigen „Skills & Plugins“ erst unterhalb des Falzes (scrollbar); die **Scheduled-Task-Karte** im Kalender ist mobil ausgeblendet.
- **Wochen-/Tagesansicht** des Kalenders existiert nur als Umschalter, nicht als eigenes Raster; neue Termine öffnen den Dialog, werden aber nicht ins Raster geschrieben.
- **Login** ist Bonus (vorbelegtes Demo-Passwort, kein Fehlerfall); authentifiziert nicht wirklich.
- **Tooltips/Dropdownmenüs** außer dem Projekt-Popover fehlen; Avatar und Sitzungsoptionen haben keine Menüs.
- Verify misst Textkontrast, Overflow, Touch-Ziele, Fokus und Reduced Motion; Nicht-Text-Kontraste (Borders, Icons, Fokusringe gegen Fläche) und Screenreader-Ansagen wurden nicht automatisiert geprüft (Fokusführung/ARIA im Code und in den Overlay-Tests abgedeckt).

## 13. Dateien

- `index.html` — alle 5 Screens, SVG-Sprite, 3 Overlays, App-Bar, Mobile-Dock
- `styles.css` — Tokens Dark/Light, Komponenten, Breakpoints (1340/1180/1040/900/480 px), Motion, Reduced Motion
- `app.js` — State, URL-Sync, Theme, Overlays mit Fokusfalle, Termine/Sheets/Aufgaben, Composer
- `render.mjs` — erzeugt die 18 PNGs (1440×900 / 390×844, Dark + Light) und `manifest.json`
- `verify.mjs` — 30-Zustände-Messung, schreibt `checks.json`
- `checks.json`, `manifest.json`, `CONCEPT.md`, `png/*.png`, `fonts/*`
