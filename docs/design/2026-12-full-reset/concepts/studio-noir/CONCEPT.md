# Studio Noir — Spatial Glass / Atmospheric Canvas

**Item #114 · UI-Komplett-Redesign omp-web** · Slug `studio-noir` · Konzept + offline Click-Dummy Stand: 2026-12-21 · Browser-Evidenz: Google Chrome for Testing 157.0.8103.78 (headless, Playwright-core 1.65.1)

## 1. These

omp-web ist kein Formular, sondern ein Arbeitsraum: ein Gespräch, wechselnde Sitzungen, ein Kalender und wenige Einstellungen. **Studio Noir** gibt diesem Raum eine Bühne aus Licht. Über einem langsamen Farbraum aus Plasma-Violett und warmem Koralle schweben Glasplatten mit weichen Kanten, leuchtenden Innenkanten und tiefen, farbigen Schatten. Die aktive Arbeit — der Chat — liegt als größte Platte in der Mitte; Kontext (Dateien, Subagenten, Session-Fakten) liegt als zweite Platte daneben. Alles andere ist bewusst leiser: Sitzungen stapeln sich als Deck, Einstellungen schieben sich als Slide-over über den abgedimmten Canvas, der Kalender ist ein ruhiges Glasraster mit einer Tageskarte. Das Gegenstück ist kein zweites Theme, sondern ein Tageslicht: „Tageslicht“ tauscht Mitternachts-Violett gegen milchig-weiße Glasflächen auf zartem Lavendel und hält Kontraste, Radien und Hierarchie identisch. Umschalten oben rechts.

## 2. Zielgefühl & Prinzipien

- **Ruhig konzentriert:** großer Titel, klare Typo-Hierarchie, ein zentraler Fokus, keine Tabellenwüste.
- **Taktil:** Glasflächen reagieren mit sanftem Lift, der Dock mit Hover-Scale, Karten mit weichen Schatten.
- **Elegant statt verspielt:** Violett als Arbeitsfarbe, Koralle nur für Aufmerksamkeit und Sekundäres.
- **Atmosphärisch:** drei langsame Drift-Orbs (26 s, 32 s, 38 s) halten den Canvas lebendig, ohne zu stören.
- **Klar verortet:** Dock links (mobil unten), Theme-Toggle oben rechts, Slides und Dialoge schieben sich aus der Kante.

## 3. Layout- & Navigationsparadigma

### Canvas und Dock
Der Canvas ist eine volle Fläche mit Farbverlauf (Tokens `--bg-0`, `--bg-1`, `--bg-2`) und drei geclippten Orbs (`.atmos`, `pointer-events: none`). Darüber liegt `.stage` mit 116 px linkem Dock-Abstand (20 px Rand). Der **Desktop-Dock** ist eine vertikale Glas-Pill (76 px breit, links zentriert) mit Logo, Sitzungen, Chat, Kalender, Suche, Einstellungen und Avatar; 48×48-Icon-Buttons, Tooltip per `data-label`, Hover-Scale 1.08, aktiver Eintrag als Violett-Verlauf mit `aria-current="page"`. **Mobil** wird er zur horizontalen Pill unten (62 px hoch, 46×46 Buttons, `bottom: 12px`, ohne Tooltips). Der **Theme-Toggle** ist eine Utility-Pill oben rechts, mobil ein runder 44×44-Button (Sonne/Mond) ohne Label.

### Sitzungen — Deck-Karten
Der Screen „Sitzungen“ ist ein Deck: eine große Hero-Karte (`.session-card`, Radius 28 px, radialer Violett- Schein oben rechts) mit Projekt-Chips, Live-Pill, Titel, Beschreibung, Metadaten und Progress; darunter „Weitere Sitzungen“ als gestapelte Glas-Deck-Karten (`.session-row`, mobil 64 px), dahinter zwei schräge Deck-Blätter (`.deck-stack::before/::after`). Rechts steht eine Rail mit Projekten, Werkzeugen, Bots und „Heute“-Statistiken. Mobil entfällt die Rail, die Liste scrollt unter dem Header; der FAB steht nach einem 24-px-Freiraum (`.nav-fab-space`) im Fluss der Liste (rechtsbündig, überlagert auch am Listenende keine Zeile).

### Chat — zentrale Glasplatte + Kontextplatte
- **Zentrale Platte (`.chat-plate`):** Kopf mit Sitzungstitel, Branch/Modell/Nachrichten/Läuft-Pill; Vibe-Ziel-Banner
  Banner mit Fortschritt (72 %); Transkript mit User-Bubble, Assistenten-Run, aufklappbaren Tool-Karten (`bash`, `read`, `edit`, `task`); Composer mit Modell-/Rollen-/Tool-Picks, Denken-Switch, Kontext-Meter und Senden-Button.
- **Kontextplatte (`.context-rail`):** rechts, 324 px, drei Glasplatten: Dateien (6 geändert, aktive Zeile
  hervorgehoben), Subagenten (2 aktiv, Fortschritt), Session-Fakten (Branch, Worktree, Modell, Tokens, Kosten, Diff).
- **Mobil:** Die Kontextplatte wird zum Bottom-Sheet (`#facts-sheet`) über Scrim; Toggle „Fakten“ im Chat-Kopf,
  Fokus-Trap, Escape schließt und gibt den Fokus zurück. Das Transkript scrollt intern.

### Kalender — Glasraster + Tageskarte + Event-Dialog
- **Raster:** 6-Wochen-Glasplatte (42 Tage, Mo–So), Tageszellen mit Nummer, Today-Punkt, farbigen Event-Pills
  (Violett/Koralle/Erfolg) und „+n“-Zähler; gewählter Tag mit violetter Soft-Fläche.
- **Tageskarte:** rechts (mobil unter dem Raster), „Montag, 21. Dezember“, 3 Termine + 1 Scheduled Task, Event-Zeilen mit Zeit, Farbbalken, Titel, Untertitel und Chevron; darunter Sitzungs-/Review-Karten, Tagesfokus und „Scheduled Tasks“ mit zwei Switches.
- **Event-Dialog:** `.overlay` mit Scrim + Blur, zentriertes Glas-Modal (28 px Radius), Felder für Titel/Zeit/Tag/
  Ort, Farbwahl, Notiz, „Speichern (Demo)“ und „Abbrechen“; Fokus-Trap, Escape schließt, Fokus kehrt zur Event-Zeile zurück; „Heute“ springt inline auf den 21.12.

### Settings — Slide-over
Einstellungen sind ein rechtes Slide-over (`.settings-layer.panel`, 420 px breit, Radius links 28 px) über abgedimmtem Canvas (`#scrim` + `backdrop-filter`, Canvas zusätzlich `blur(2.5px)`). Öffnen fokussiert das Panel (`role="dialog"`), der Hintergrund wird `inert`, Escape/Scrim/X schließen, Fokus kehrt zum Dock-Button zurück. Fünf Tabs: Modelle & Rollen (4 Rollen-Karten, Sitzungsstart-Switch), Darstellung (Theme-Karten, Reduce-Motion- Switch), Quick Phrases (Editor), Zugang (Passwort-Toggle), Skills & Plugins (Liste). Mobil ein Vollbild-Sheet.

### Login (Bonus)
Zentrierte Glas-Karte mit Logo, „Willkommen zurück“, E-Mail-/Passwort-Feldern (Toggle), „Angemeldet bleiben“- Option, primärem Anmelden-Button und dekorativen Peek-Platten; Submit zeigt einen Toast.

## 4. Screen-Inventar & Click-Dummy

| Screen | Query | Kernelemente | Overlays |
|---|---|---|---|
| Chat | `?screen=chat` | Chat-Platte, Tool-Karten, Composer, Kontextplatte | Command-Palette, mobiles Facts-Sheet |
| Sitzungen | `?screen=nav` | Hero-Deck-Karte, Sitzungsliste, Rail (Projekte/Werkzeuge/Bots/Heute), FAB | Command-Palette |
| Kalender | `?screen=calendar` | 6-Wochen-Raster, Tageskarte, Scheduled Tasks, FAB | Event-Dialog (bestehend + neu) |
| Einstellungen | `?screen=settings` | Slide-over mit 5 Tabs, Switches, Theme-Karten, Phrasen | — |
| Login | `?screen=login` | Login-Karte, Passwort-Toggle, Peek-Platten | — |

`?theme=dark|light` erzwingt das Theme (URL-Parameter hat Vorrang). Interaktionen: Theme-Toggle · Dock-Navigation · Command-Palette (Ctrl/⌘+K, Filter, Pfeiltasten, Enter, Escape) · Composer-Senden (Enter, User-Bubble + Toast) · Settings-Tabs, Phrasen hinzufügen/löschen, Reduce-Motion-Schalter · Kalender-Tagesauswahl, „Heute“, Event-Dialog öffnen/speichern, Farbwahl · mobiles Facts-Sheet · Login-Submit · `:focus-visible`, `inert`-Hintergrund, Fokus-Rückgabe.

## 5. Typografie

Drei lokale Variable-Fonts (keine externen Requests, `@font-face` mit `font-display: swap`, Latin + Latin-Ext- Subsets für Inter und Geist Mono; OFL-Texte in `fonts/`).

| Rolle | Font | Schnitte | Einsatz |
|---|---|---|---|
| Display | Space Grotesk | 500/700 | H1 34 px (mobil 27 px), H2 24–28 px, Sitzungstitel, Zahlen |
| Body | Inter | 400–600 | Fließtext 13–14,5 px, Buttons/Chips 11,5–13,5 px, Labels 10–12,5 px |
| Mono | Geist Mono | 400–600 | Eyebrows (11 px, Tracking .09em, uppercase), Metadaten, Zeiten, Code, Kürzel |

## 6. Farb- & Kontrastsystem

Zwei vollständige Token-Sätze auf `html[data-theme]`. **AA-Trägerflächen:** Glasplatten liegen als solide `background-color` vor (Dark `rgba(29,24,56,0.86)`, Light `rgba(255,255,255,0.84)`); Sheen-Verlauf und `backdrop-filter` sind in eine separate `::before`-Deko-Ebene ausgelagert. Dadurch bleibt Text auf Glas, Chip, Soft-Stapeln, Karten und Akzentflächen auch rechnerisch als solide Farbfläche messbar (0 von 2602 Textelementen unbestimmt, 0,00 %). Worst-Case-Canvas (alle Orbs überlagert):
Dark `#574185`,
Light `#D3C0E8`. Weitere Flächen-Tokens: `--glass` (Spec-Token, Deckkraft 0.80, nur Deko), `--glass-2`, `--chip`, `--chip-2`, `--menu-bg`, `--toast-bg`, `--bubble-bg`, `--avatar-bg`, `--scrim`; Soft-Stufen `--accent-soft`/`--coral-soft`/`--success-soft`.

### Dark „Mitternacht“

| Token | Wert | Rolle |
|---|---|---|
| `--bg-0` | `#0B0914` | Canvas Start |
| `--bg-1` | `#150F2A` | Canvas Mitte / Body |
| `--bg-2` | `#1A1330` | Canvas Ende |
| `--ink` | `#F3EFFF` | Primärtext |
| `--ink-2` | `#D8D0F1` | Sekundärtext |
| `--ink-3` | `#C4BBE4` | Metadaten/Tertiär |
| `--accent` | `#B197FC` | Plasma-Violett (Fläche) |
| `--accent-text` | `#D9CBFF` | Violetter Text auf Soft/Chip |
| `--accent-hi` | `#C4AEFF` | Verlauf hell |
| `--accent-lo` | `#9B7DF8` | Verlauf dunkel |
| `--on-accent` | `#150F2E` | Text auf Violett |
| `--coral-text` | `#FFB4C3` | Koraller Text auf Soft |
| `--success-text` | `#97F0CA` | Erfolgstext auf Soft/Code |
| `--glass-fill` | `rgba(29,24,56,0.86)` | AA-Trägerfläche Glas |
| `--menu-bg` | `#2A2348` | Menü (opak) |
| `--bubble-bg` | `#5E41D4` | User-Bubble Basis |
| `--bubble-hi` | `#6B4BE2` | Bubble-Verlauf hell |
| `--bubble-lo` | `#5234C6` | Bubble-Verlauf dunkel |
| `--bubble-ink` | `#FBF9FF` | Text in Bubble |
| `--avatar-bg` | `#FF8FA3` | Avatar |
| `--avatar-ink` | `#2B0A12` | Avatar-Initialen |
| `--focus` | `#E9DEFF` | Fokusring |

### Light „Tageslicht“

| Token | Wert | Rolle |
|---|---|---|
| `--bg-0` | `#F4F1FB` | Canvas Start |
| `--bg-1` | `#EFEAF9` | Canvas Mitte / Body |
| `--bg-2` | `#E8E2F8` | Canvas Ende |
| `--ink` | `#1B1630` | Primärtext (Ink) |
| `--ink-2` | `#3D3457` | Sekundärtext |
| `--ink-3` | `#554B73` | Metadaten/Tertiär |
| `--accent` | `#5B3FD9` | Violett (Fläche) |
| `--accent-text` | `#4226B6` | Violetter Text auf Soft/Chip |
| `--accent-hi` | `#6C4EE8` | Verlauf hell |
| `--accent-lo` | `#4B2FBF` | Verlauf dunkel |
| `--on-accent` | `#FFFFFF` | Text auf Violett |
| `--coral-text` | `#A62C4B` | Koraller Text auf Soft |
| `--success-text` | `#116346` | Erfolgstext auf Soft/Code |
| `--glass-fill` | `rgba(255,255,255,0.84)` | AA-Trägerfläche Glas |
| `--menu-bg` | `#FFFFFF` | Menü (opak) |
| `--bubble-bg` | `#E3DAFF` | User-Bubble Basis |
| `--bubble-hi` | `#EFE9FF` | Bubble-Verlauf hell |
| `--bubble-lo` | `#E3DAFF` | Bubble-Verlauf dunkel |
| `--bubble-ink` | `#1B1630` | Text in Bubble |
| `--avatar-bg` | `#B03050` | Avatar |
| `--avatar-ink` | `#FFFFFF` | Avatar-Initialen |
| `--focus` | `#4226B6` | Fokusring |

### Gemessene Kontrastpaare (Auswahl, alle ≥ 4.5:1)

| Theme | Paar | Hex-Werte | Messwert |
|---|---|---|---|
| Dark | --ink auf Glas (worst) | #F3EFFF auf #322B4E | 11.69:1 |
| Dark | --ink-3 auf Glas (worst) | #C4BBE4 auf #322B4E | 7.27:1 |
| Dark | --ink-3 auf Canvas (worst) | #C4BBE4 auf #574185 | 4.63:1 |
| Dark | --accent-text auf Akzent-Soft² | #D9CBFF auf #584B81 | 5.09:1 |
| Dark | --coral-text auf Koralle-Soft² | #FFB4C3 auf #624972 | 4.63:1 |
| Dark | --on-accent auf --accent | #150F2E auf #B197FC | 7.64:1 |
| Dark | --on-accent auf --accent-hi | #150F2E auf #C4AEFF | 9.52:1 |
| Dark | --on-accent auf --accent-lo | #150F2E auf #9B7DF8 | 5.86:1 |
| Dark | --bubble-ink auf --bubble-hi | #FBF9FF auf #6B4BE2 | 5.39:1 |
| Dark | --ink auf --menu-bg | #F3EFFF auf #2A2348 | 12.99:1 |
| Light | --ink auf Glas (worst) | #1B1630 auf #F8F5FB | 16.15:1 |
| Light | --ink-3 auf Glas (worst) | #554B73 auf #F8F5FB | 7.36:1 |
| Light | --ink-3 auf Canvas (worst) | #554B73 auf #D3C0E8 | 4.72:1 |
| Light | --accent-text auf Akzent-Soft² | #4226B6 auf #DAD2F5 | 6.65:1 |
| Light | --coral-text auf Koralle-Soft² | #A62C4B auf #E4D3E9 | 4.80:1 |
| Light | --on-accent auf --accent | #FFFFFF auf #5B3FD9 | 6.65:1 |
| Light | --on-accent auf --accent-hi | #FFFFFF auf #6C4EE8 | 5.39:1 |
| Light | --on-accent auf --accent-lo | #FFFFFF auf #4B2FBF | 8.54:1 |
| Light | --bubble-ink auf --bubble-lo | #1B1630 auf #E3DAFF | 13.07:1 |
| Light | --ink auf --menu-bg | #1B1630 auf #FFFFFF | 17.44:1 |

**Verifikationswerte:** 60 abgeleitete Token-Paare (Minimum 4.63:1) und 2614 gerenderte Textknoten/Placeholder in 68 Zuständen (Minimum 4.56:1, 0 Verstöße) geprüft; 0 von 2602 Textelementen unbestimmt (0,00 %). Die „Neuer Termin“-Primärbuttons nutzen im Light-Theme weißen Text auf solider Violettfläche (6.65:1) und im Dark-Theme dunklen Text auf heller Violettfläche (7.64:1).

## 7. Oberflächen, Radien, Elevation, Icons

- **Radien:** 10/14/18/24/28/32 px (`--r-xs` bis `--r-2xl`), Buttons/Chips 999 px (Pill), Dock 34 px.
- **Glasformel:** solide `--glass-fill` + 1-px-Innenkante (`inset 0 0 0 1px var(--edge)`) + helle Oberkante
  (`inset 0 1px 0 var(--edge-hi)`) + weicher farbiger Außenschatten (`--shadow-panel`, `--shadow-soft`, `--shadow-dock`) + Sheen/Blur in `::before`; Buttons/aktive Tabs nutzen denselben Trägerflächen-Trick.
- **Chips/Pills:** 28–30 px hoch, `--chip` (7 % Weiß dark / 7 % Violett light), Hover `--chip-2`.
- **Code-/Diff-Flächen:** dunkle bzw. helle Overlay-Fläche mit Mono-Text; Diff-Zeilen grün/rot getönt.
- **Icons:** 34 Inline-SVG-Symbole in einem Sprite (`<symbol id="i-…">`), 1,7-px-Strichstärke, `currentColor`,
  keine Icon-Fonts; dekorative Icons `aria-hidden="true"`, Icon-Buttons mit `aria-label`.

## 8. Motion

- **Tokens:** `--t-fast: 220ms` (Hover, Chips, Fokus), `--t-med: 320ms` (Slides, Panels), `--t-slow: 420ms`
  (Screen-Einstieg), Easing durchgängig `cubic-bezier(.16,1,.3,1)` (`--ease`).
- **Einstieg:** `.screen.is-active > *` mit `panelRise` (16 px hoch, Scale .985 → 1, 420 ms, 60 ms Versatz).
- **Canvas:** Orbs driften 26 s/32 s/38 s alternierend, `html.calm` pausiert sie.
- **Mikro-Interaktion:** Dock-Buttons Scale 1.08, Karten-Lift −1 bis −2 px, Theme-Toggle Scale 1.03, Send-Button
  Lift + Scale 1.05, Overlays 260 ms Fade + 340 ms Rise.
- **Reduzierte Bewegung:** `@media (prefers-reduced-motion: reduce)` setzt Animationen aus (`animation-name: none`,
  Dauer 0.01 ms) und Transitions auf 0 s; der Reduce-Motion-Switch setzt zusätzlich `html.reduce-motion` (alles aus). Geprüft: unter `reduce` sind Orb-Animation und Transitions aus, Dock-Navigation bleibt bedienbar; unter `no-preference` sind 220/320/420 ms, `drift-a` und `panelRise` aktiv.

## 9. Dichte & Abstände

- **Desktop (1440×900):** Stage-Padding 20 px, Dock 76 px + 20 px, Spaltenabstand 18 px; Chat 1fr + 324 px Rail;
  Sitzungen/Kalender 1fr + 352 px Rail; Karten-Padding 16–22 px, Listen-Gap 8–14 px.
- **Tablet (1024×768):** Stage 16 px, Dock 72 px, Rail 310 px, Sitzungstitel 28 px, Settings 400 px.
- **Mobil (≤ 860 px):** Stage 12 px mit 92 px Bottom-Freiraum für die Dock-Pill; einspaltig, Header-Padding rechts
  54 px für den Theme-Button; Touch-Höhen 44–48 px; Sitzungstitel 22 px; Kalender-Tageszellen 44 px hoch, 6-Wochen-Raster mit 4 px Gap; Facts-Sheet max. 80dvh mit internem Scroll.

## 10. Interaktion, Fokus & Semantik

- Sichtbarer `:focus-visible`-Ring (2,5 px `--focus`, Offset 2 px) auf allen interaktiven Elementen.
- Overlays (Event-Dialog, Command-Palette) setzen `.stage`, Dock und Utility auf `inert`, fokussieren das erste
  Feld (30–50 ms verzögert), halten den Fokus per Trap und stellen ihn beim Schließen zurück.
- Settings-Slide-over: `role="dialog"`, `aria-modal`, Fokus auf Panel, `inert` für den Canvas, Escape/Scrim/X
  schließen, Fokus zurück auf den Dock-Button des vorherigen Screens.
- Command-Palette: `role="dialog"`, Suchfeld mit `aria-label`, gefilterte Liste mit Rollen/Gruppen, Pfeiltasten/
  Enter, Escape; `aria-expanded`/`aria-pressed` auf Picks/Switches.
- Live-Feedback: Toast (`.toast`, `aria-live="polite"`) für Demo-Aktionen (Senden, Speichern, Login, Sitzung);
  Status-Pills mit Punkt und Text (nicht nur Farbe); Labels sichtbar, Passwort-Toggle mit `aria-pressed`.

## 11. Mobile-Eignung

Der Click-Dummy ist ab 390×844 vollständig bedienbar: Dock wird zur unteren Pill, die Sitzungsliste scrollt unter dem Header (FAB im Listenfluss), der Chat zeigt Header, Vibe-Ziel, Transkript und Composer ohne Überlappung, die Kontextplatte wird als Bottom-Sheet geöffnet, der Kalender zeigt Raster plus Tageskarte (Inline-„Heute“, Tages- auswahl aktualisiert die Karte), Einstellungen werden zum Vollbild-Sheet, der Login bleibt zentriert. Gemessen auf 390×844: 362 interaktive Ziele geprüft, 0 Verstöße gegen 44×44 CSS-px (textuelle Inline-Links ausgenommen), kein horizontales Overflow, FAB überlappt keine Sitzungszeile (weder initial noch am Listenende; letzte Zeile endet 52 px über dem FAB). Zweite mobile Ansicht ist `mobile-calendar`; zusätzlich ist `desktop-login` als Bonus-Screen gerendert.

## 12. Verifikation & Evidenz

Skripte: `shoot.mjs` (rendert 14 PNGs 1× via Playwright/Chrome, `file://`, `animations: 'disabled'`, schreibt `manifest.json` inkl. Bytes/Maßen) und `verify.mjs` (68 Zustände: 3 Viewports × 2 Themes × 5 Screens + 4 Settings- Tabs + Command-Palette + Event-Dialog + mobiles Facts-Sheet; Reduced-Motion- und Interaktionsläufe). Aufruf:

```
taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/studio-noir/shoot.mjs
taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/studio-noir/verify.mjs
```

Ergebnis `checks.json`: **11/11 Checks PASS, Exit 0**.

| Messgröße | Ergebnis |
|---|---|
| Externe Requests | 0 (Matrix, Interaktionen, Reduced Motion; nur `file://`, Fonts lokal) |
| Console-Errors / Page-Errors | 0 / 0 |
| Horizontales Overflow | 0 von 68 Zuständen (max. Scroll-Width-Diff 0 px) |
| Text-Kontrast | 2614 Textknoten/Placeholder, Minimum 4.56:1, 0 Verstöße; 60 Token-Paare, Minimum 4.63:1 |
| Unbestimmte Trägerflächen | 0 von 2602 Textelementen (0,00 %, Ziel < 10 %) |
| Mobile Touch-Targets | 362 geprüft, 0 Verstöße (390×844) |
| Interaktionen | 12/12 PASS (Theme, Palette, Composer, Settings-Flow, Reduce-Motion-Switch, Fokus sichtbar, Kalender/Dialog, Facts-Sheet, Dock-Nav, Tagesauswahl, FAB-Clearance, Login) |
| Reduced Motion | `reduce`: Animation/Transition 0 s, Bedienung intakt; Default: 220/320/420 ms + `drift-a` + `panelRise` aktiv |
| Screenshots | 14 PNGs valide, exakte Maße 1440×900 (10) / 390×844 (4), Bytes konsistent zu `manifest.json` |
| Layout-Überlappung | 0 (FAB-Clearance: letzte Zeile 646.3 px, FAB-Top 698.3 px, `overlap: false`; auch initial 0) |
| Browser | Google Chrome for Testing 157.0.8103.78, Playwright-core 1.65.1, headless |

## 13. Abgrenzung

- **Nicht Werkhalle:** kein dunkler `#08090b`-Look, keine Zero-Radius-Hairlines, keine Stack-Sans-Notch-Typo;
  Studio Noir ist weich, rund (18–28 px), violett/korall und atmosphärisch.
- **Nicht Werkhalle-Mint:** kein Mint `#34e3a0`; Akzentfarben sind Plasma-Violett und Koralle.
- **Nicht Editorial Paper:** kein Papier-Layout, keine Serif-Überschriften, keine Spaltenraster-Dokumentik.
- **Nicht Command-first:** Die Palette ist ein Sekundär-Werkzeug (Ctrl/⌘+K), nicht der Hauptnavigationsweg.
- **Nicht Dense Console:** großzügige Abstände, große Titel, keine Tabellen-/Log-Dichte; Tool-Ausgaben sind
  aufklappbare Karten.
- **Nicht Bento Cards:** ein führendes Zentrum (Chat) plus ruhige Rail statt gleichgewichtiger Kacheln.
- **Nicht Timeline:** Sitzungen sind stapelbare Deck-Karten, keine chronologische Zeitachse.

## 14. Stärken, Schwächen, Aufwand & Risiko

**Stärken:** Klare visuelle Identität mit zwei vollwertigen Themes und konsistentem Glas-Token-System; AA-Kontraste sind für 2614 gerenderte Textknoten und 60 Token-Paare inklusive Worst-Case-Hintergründen belegt; Trägerflächen sind solide und messbar (0 % unbestimmt); hohe Bedienbarkeit (Fokus-Trap, `inert`, Fokus-Rückgabe, 44-px-Touchziele, Reduced Motion); lebendig, ohne die Arbeit zu stören — Tool-Karten, Deck-Karten und Slide-over erzählen die omp-web- Domäne (Sitzungen, Subagenten, Dateien, Kalender, Rollen/Modelle, Quick Phrases).

**Schwächen / Grenzen:** Viele `backdrop-filter`-Ebenen (Glasplatten, Dock, Overlay, Sheet) können auf schwacher GPU teuer sein; `html.calm`/Reduced Motion mindert das, eine Produktionsumsetzung sollte Blur-Radien und Anzahl der blurrenden Ebenen messen. Der Glas-Look hängt an sorgfältig gepflegten Tokens (Trägerflächen-Deckkraft, Text-Tokens); neue Komponenten müssen die Solid-Fläche + `::before`-Deko-Konvention einhalten. Viele Zustände (Tabs, Menüs, Palette, Dialoge, Sheet) bedeuten mehr Pflegeaufwand in Tests. Die Kontrastmessung ist eine Worst-Case-Rechnung über Token- Schichten, kein Pixel-Sampling des Screenshots.

**Aufwand & Risiko:** Implementierung mittel–hoch — das Designsystem (Tokens, Glas-Primitiven, Radien, Motion, Fokus) ist überschaubar; der Aufwand liegt in der Umstellung bestehender Screens auf Dock-Navigation, Chat-Platte + Kontext- platte, Kalender-Dialog und Settings-Slide-over. Risiken: Performance von Blur/Verschachtelung, Kontrastdrift bei neuen Flächen, Fokus-Handling in verschachtelten Overlays, Mobile-Touchziele in dichten Listen — alle vier sind im Dummy adressiert und automatisiert prüfbar. Offene Punkte: echte Persistenz (Theme/Sitzungen/Phrasen), echte Datenanbindung statt Demo-JS, High-Contrast-Forced-Colors-Feinschliff, Lastmessung auf Ziel-Hardware.
