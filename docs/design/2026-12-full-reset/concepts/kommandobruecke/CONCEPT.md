# Kommandobrücke

**UI-Redesign-Konzept „Kommandobrücke“ · Command-first / Keyboard Launcher**  
Item #114 · Slug `kommandobruecke` · Stand: 21. Dezember 2026

---

## 1. Leitidee in drei Sätzen

omp-web fühlt sich an wie eine Kommandozentrale, die man mit der Tastatur fliegt: eine schmale Icon-Rail, eine permanente Omnibox (`⌘K`) und Sitzungen als Tabs (`⌘1…⌘9`) führen zu jeder Funktion in ein bis zwei Tastendrücken. Der Chat ist kein Prosa-Stream, sondern ein strukturiertes Monospace-Log mit klaren Run-Blöcken (User › Agent › Tool › Output), das jederzeit zeigt, was der Agent tut, was es kostet und was sich geändert hat. Statt eines dauerhaften Dateibaums öffnet „Alles“ (`⌘E`) ein fokussiertes Slide-over mit Projekten, Sitzungen, Orten und Explorer.

Die visuelle Welt ist **Graphit-Navy mit elektrischem Blau** (Dark) und **Blaupausenpapier mit Kobalt** (Light) – präzise, ruhig, hochwertig, ohne Mint und ohne die Hairline-Instrumententafel der alten Werkhalle.

---

## 2. Zielgefühl & Design-These

- **Kontrolliert statt überladen:** Man sieht den aktiven Run, den aktiven Kontext und den nächsten Schritt – nicht sieben gleichzeitig offene Panels.
- **Tastatur als erste Sprache:** Jede sichtbare Aktion hat einen Shortcut, jeder Shortcut ist als Keycap am Ort der Aktion sichtbar (Tooltips, Omnibox, Statuszeile, Einstellungen).
- **Vertrauen durch Lesbarkeit:** Tool-Ausgaben, Diffs, Subagent-Läufe und der Build-Status stehen in einer ruhigen Monospace-Typografie mit echten Exit-Codes, Laufzeiten und Artefaktbezügen.
- **Fokus durch Zurückhaltung:** Eine Akzentfarbe (Blau/Kobalt) führt; Amber bleibt Warnungen und geplanten Läufen vorbehalten; Farbe bedeutet etwas.

---

## 3. Layout- & Navigationsparadigma

| Ebene | Rolle | Maße / Verhalten |
|---|---|---|
| Icon-Rail | Permanente Primärnavigation (Chat, Alles, Kalender, Einstellungen) | 56 px breit, nur Icons, Tooltips mit Keycap; Theme-Umschalter und Avatar unten |
| Topbar | Kontext + Omnibox | 54 px hoch; Projekt-Chip, Breadcrumb, Omnibox („Springen oder Befehl ausführen…“), Branch-Chip, Theme-Button, Avatar |
| Omnibox / Befehlspalette | Globale Sprung- und Aktionsleiste | `⌘K` oder `/`; Gruppen Sitzungen, Ansichten, Aktionen; Pfeiltasten + Enter; 140 ms Scale/Fade |
| Sitzungs-Tabs | Parallele Sessions | `⌘1…⌘9`; Tab mit Status-Punkt, Kürzel-Keycap und Schließen-Hinweis; `+` legt Sitzung 4 an |
| Chat-Hauptfläche | Run-Log + Composer | Run-Blöcke mit Header (Run-Nr., Modell, Status, Dauer, Schritte), User-/Agent-Rows, Tool-Rows (`bash`, `read`, `edit`, `task`) mit aufklappbaren Bodies, Subagent-Blöcke, Stream-Zeile, Composer mit Modell-/Thinking-/Tool-Chips |
| Inspector | Rechte Spalte (nur Chat) | Aktueller Lauf (5 Schritte, Fortschritt 4/5), geänderte Dateien mit Diff-Zählern, Subagenten, Sitzungskontext (Branch, Worktree, Tokens) |
| Statuszeile | Kommando-Leiste unten | Modell · Thinking · Tool-Preset · Kontext-Balken (84k/200k · 42 %) · Branch · `⌘K Befehl` |
| Hintbar | Shortcut-Leiste je Ansicht | `G C`, `G K`, `⌘E`, `⌘,` usw.; auf Mobil ausgeblendet |
| „Alles“-Slide-over | Projekt-/Sitzungs-/Ortsnavigation + Explorer | `⌘E`; links Projekte, Sitzungen, Orte & Werkzeuge; rechts Explorer mit Dateibaum und Datei-Vorschau (AppShell.tsx mit Diff) – ersetzt den permanenten Baum |
| Bottom-Command-Bar (Mobil) | Navigation + Launcher-Zugang | 62 px, vier Ziele: Chat, Kalender, Alles, Einstellungen; Omnibox bleibt in der Topbar |

**Navigationsregeln:** Kein dauerhaft sichtbarer Dateibaum, keine verschachtelte Sidebar. Der Explorer ist ein fokussiertes Panel im Slide-over. Ansichten wechseln über Rail, Bottom-Bar, Palette oder `G`-Präfix (`G C` Chat, `G K` Kalender, `G E` Einstellungen, `G A` Alles, `G T` Theme).

---

## 4. Screen-Inventar

| Ansicht | Zweck | Kernelemente | PNG-Evidenz |
|---|---|---|---|
| **Chat** | Arbeiten mit dem Agenten | Run 05 „Sidebar Split-Pane: Explorer-Overlay mobil“ (läuft): Agent-Text, `bash bun run build` (offen, Exit 0, 8,4 s), `bash bun test components/AppShell*.test.mjs` (3/3, 1,9 s, zu), `task Subagent „mobile-tests“` (offen, 3/3, Viewport 390×844), Stream-Zeile „Diff wird zusammengefasst“ | `desktop-chat-dark/light`, `mobile-chat-dark/light` |
| **Alles (Nav + Explorer)** | Springen, Sitzungen wechseln, Dateien finden | Slide-over 1080 px: Projekte omp-web/StarSearch, 3 Sitzungen, Orte (Explorer, Worktrees, Terminal, Bots, Stats, Newsletter, Skills & Plugins); Explorer-Baum mit Status A/M sowie Vorschau `components/AppShell.tsx` (Zeilen 150–151 hinzugefügt) | `desktop-nav-dark/light` |
| **Kalender** | Tastaturgetriebene Agenda + Wochen-/Monatsraster | Agenda Mo 21. Dez mit 4 Terminen (Standup, Design-Review 10:00–11:00 ausgewählt, Sprint-Planung, Fokusblock Kalender-Wafer), Filter-Chips, Wochenleiste KW 52, 6-Wochen-Raster (30. Nov–10. Jan, 42 Zellen), Termindetails mit Teilnehmenden, Geplante Läufe (Newsletter KI-Tools · Mo 08:00, `0 8 * * 1`, nächste Ausführung Mo 28. Dez 08:00; Weekly Stats Digest, Worktree Cleanup), Freie Slots + Tastatur-Cheatsheet | `desktop-calendar-dark/light`, `mobile-calendar-dark/light` |
| **Einstellungen** | Kommandoliste mit Formularen und Shortcut-Hinweisen | Modelle & Rollen (`default` claude-sonnet-4-5, `smol` gpt-5.2-codex, `plan` claude-sonnet-4-5, `task` deepseek-v4) mit Thinking-Stufen; Darstellung (Theme, Dichte, Bewegung); Quick Phrases (`/review`, `/build`, `/summary`); Zugang (Passwort, Export); Accounts; Skills & Plugins; rechts Tastenkürzel + Konfiguration (Export/Reset) | `desktop-settings-dark/light`, `mobile-settings-dark/light` |
| **Befehlspalette** | Alles erreichen ohne Maus | Vollbild auf Mobil, zentriertes Panel auf Desktop; 14 Befehle in Sitzungen / Ansichten / Aktionen | `mobile-palette-dark/light` (Bonus; auf Desktop interaktiv über `⌘K`) |
| **Login** | Zugang als Kommandozeilen-Karte | Karte mit Caret-Prompt „omp-web · Zugang“, Passwortfeld, Anmelden-Button mit `↵`, Fehlermeldung bei falschem Passwort, Theme-Umschalter | `desktop-login-dark/light` (Bonus) |

---

## 5. Typografie

- **Geist Mono** (100–900, variabel) ist die UI- und Log-Schrift: Navigation, Tabs, Run-Blöcke, Tool-Ausgaben, Keycaps, Labels, Formulare. Sie gibt der Kommandozentrale ihren präzisen, tastaturnahen Charakter.
- **Inter** (100–900, variabel) ist die Prosaschrift: Agent-Antworten, Seitentitel, Fließtexte, Login-Karte.
- **Lokal eingebunden:** `fonts/geistmono-latin-normal.woff2`, `geistmono-latin-ext-normal.woff2`, `geistmono-symbols2-normal.woff2`, `inter-latin-normal.woff2`, `inter-latin-ext-normal.woff2` (Quellen: `docs/design/2026-12-sidebars/fonts/` und `public/fonts/`); Lizenzen als `OFL-geist-mono.txt` und `OFL-inter.txt` beigelegt. Keine externen Font-Requests.

| Rolle | Schrift | Größe / Gewicht |
|---|---|---|
| Basis-UI (Kompakt) | Geist Mono | 13 px / 400–500, Zeilenhöhe 1,45 |
| Basis-UI (Komfortabel, Einstellung) | Geist Mono | 14 px |
| Run-Prosa / Agent-Antwort | Inter | 13,5 px / 400, Zeilenhöhe 1,6 |
| Seitentitel | Inter | 19–20 px / 700, Letter-Spacing −0,02em |
| Panel-Titel | Geist Mono | 12 px / 700 |
| Sekundärtext | Geist Mono | 11–12 px / 400 |
| Labels / Meta | Geist Mono | 10–11 px, teils uppercase, Letter-Spacing 0,06–0,09em |
| Keycaps (`kbd`) | Geist Mono | 10,5 px / 600, 20 px hoch, 4 px Radius, 2 px Unterkante |

---

## 6. Farbsystem (Tokens)

**Dark – Graphit-Navy:** Flächen in abgestuften Navy-Tönen, Text in kühlem Weiß, elektrisches Blau als einziger Führungsakzent, Amber nur für Warnungen/geplante Läufe.

| Token | Dark | Light (Blaupausenpapier) |
|---|---|---|
| `--bg` / `--bg-2` | `#0D1220` / `#0F1626` | `#F1F4FA` / `#E9EEF7` |
| `--surface` / `--surface-2` / `--surface-3` | `#141B2C` / `#1A2338` / `#222D47` | `#FFFFFF` / `#F4F7FC` / `#E6ECF6` |
| `--well` (Log-/Code-Vertiefung) | `#0A0F1B` | `#F3F6FB` |
| `--rail` | `#101727` | `#FFFFFF` |
| `--border` / `--border-strong` | `#26314A` / `#3A496B` | `#C9D3E5` / `#9AABC8` |
| `--text` / `--text-2` / `--text-3` | `#E8EEF9` / `#A9B6CE` / `#8493AD` | `#0E1524` / `#44526B` / `#55647E` |
| `--accent` / `--accent-hover` | `#5AA7FF` / `#7DB8FF` | `#1F4FD8` / `#1A44BE` |
| `--accent-ink` (Text auf Akzent) | `#06101F` | `#FFFFFF` |
| `--accent-text` / `--accent-soft` / `--accent-line` | `#7DB8FF` / `#172A47` / `#2C4A78` | `#1A44BE` / `#E3EAFF` / `#A9BDF2` |
| `--amber` / `--amber-text` / `--amber-soft` | `#FFB454` / `#FFC478` / `#332512` | `#D98A1F` / `#7A4A00` / `#FFF0D6` |
| `--danger` / `--danger-text` | `#FF8A94` / `#FF99A2` | `#B3261E` / `#9A1C16` |
| `--add-bg` / `--add-text` | `#0E2038` / `#7DB8FF` | `#E9F0FF` / `#1A44BE` |
| `--del-bg` / `--del-text` | `#2C161D` / `#FF99A2` | `#FBE9E8` / `#9A1C16` |
| `--focus` (Fokusring) | `#8CC0FF` | `#1F4FD8` |

**Light – Blaupausenpapier:** heller, kühler Papiergrund `#F1F4FA`, weiße Karten, Kobalt `#1F4FD8` als Akzent; dezentes 32-px-Blueprint-Raster nur im Login-Hintergrund. Kein Mint, kein Neon, keine grellen Verläufe.

### Gemessene Kontraste (WCAG 2.x, sRGB)

| Paar | Dark | Light |
|---|---|---|
| `--text` auf `--bg` | 16,03 : 1 | 16,55 : 1 |
| `--text` auf `--surface` | 14,74 : 1 | 18,24 : 1 |
| `--text-2` auf `--surface` | 8,40 : 1 | 7,88 : 1 |
| `--text-3` auf `--surface` | 5,53 : 1 | 5,98 : 1 |
| `--text-3` auf `--rail` | 5,76 : 1 | 5,98 : 1 |
| `--accent` auf `--surface` (Fokus/Icon) | 6,87 : 1 | 6,63 : 1 |
| `--accent-ink` auf `--accent` (Primärbutton) | 7,63 : 1 | 6,63 : 1 |
| `--accent-text` auf `--accent-soft` (Tags/aktiv) | 6,97 : 1 | 6,69 : 1 |
| `--amber-text` auf `--amber-soft` | 9,49 : 1 | 6,66 : 1 |
| `--amber-text` auf `--surface` | 10,97 : 1 | 7,48 : 1 |
| `--danger-text` auf `--surface` | 8,45 : 1 | 8,23 : 1 |
| `--add-text` auf `--add-bg` | 7,93 : 1 | 7,03 : 1 |
| `--del-text` auf `--del-bg` | 8,33 : 1 | 7,02 : 1 |

Hinweis Light: `--amber` (`#D98A1F`) liegt auf Weiß nur bei 2,76 : 1 und wird deshalb **nie als Text** verwendet, sondern nur als Rahmen/Markierung; Amber-Text nutzt `--amber-text` (`#7A4A00`). Im gesamten Dummy liegt der niedrigste gemessene Textkontrast bei **4,63 : 1** (Filter-Zähler „4“ im dunklen Kalender: `#8493AD` auf `#172A47`), alle 3 766 geprüften Textknoten erfüllen AA (in Overlay-Läufen wird nur der aktive Dialog gemessen, der Hintergrund ist inert).

---

## 7. Dichte, Flächen, Radien, Icons

- **Dichte:** „Kompakt“ (Standard, 13 px) und „Komfortabel“ (14 px) sind in den Einstellungen umschaltbar (`html[data-density]`). Zeilenhöhen und Abstände skalieren über Tokens mit; die Komponenten bleiben gleich aufgebaut.
- **Radien 4–8 px:** Keycaps 4 px, Buttons/Chips 6 px, Karten/Panels/Inputs/Composer 8 px, Slide-over 10 px (Rand), mobile Sheets 0 px (Vollbild). Keine 0-px-Hairline-Optik, keine Pill-Übertreibung.
- **Elevation:** Panels nutzen 1-px-Rahmen plus weiche, gerichtete Schatten (`--shadow-card`, `--shadow-float`, `--shadow-modal`); im Light-Theme weiche blaue Schatten, im Dark-Theme tiefe Navy-Schatten. Trennlinien sind 1 px `--border`, nie Dekor.
- **Keycaps:** `<span class="kbd">` mit `--surface-2`, `--border-strong`, 2-px-Unterkante – sichtbar in Tooltips, Rail, Omnibox, Tabs, Statuszeile, Hinweisbar und Einstellungen.
- **Icons:** eigenes Inline-SVG-Sprite (24×24-ViewBox, 1,6 px Stroke, runde Enden/Ecken, `currentColor`, 18 px Standard, 20 px in der Rail, 14–16 px in Metazeilen). Keine Icon-Font, keine externen Assets; Theme-Wechsel per CSS.

---

## 8. Motion

| Token / Einsatz | Wert |
|---|---|
| `--t-fast` (Hover, Farbe, Fokus) | 120 ms |
| `--t-palette` (Palette Scale/Fade `0.985 → 1`, `translateY(-8px → 0)`) | 140 ms |
| `--t-base` (Run-Fade-in, Slide-over) | 160 ms |
| Scrim / Sheet (Desktop) | 140 ms / 160 ms (`translateX(18px → 0)`) |
| Easing überall | `cubic-bezier(0.2, 0, 0, 1)` |
| Endlos-Animation | nur der Caret im Stream (`blink 1,1 s steps(2)`) |

**Reduced Motion:** `@media (prefers-reduced-motion: reduce)` und die Einstellung „Bewegung: Reduziert“ (`html[data-motion="reduced"]`) setzen alle Animationen und Transitions auf 0,001 ms und iterieren einmal; Scroll-Verhalten wird `auto`. Gemessen mit `reducedMotion: 'reduce'`: `matchMedia` wahr, höchste berechnete Dauer 0,001 ms (`.palette`, `.pal-item`, `.run`, `.icon-btn`, `.tab`) – keine wahrnehmbare Bewegung.

---

## 9. Click-Dummy: Bedienung & Interaktion

Rein offline (HTML/CSS/JS, lokale Fonts, keine Abhängigkeiten, keine externen Requests). Start über beliebigen statischen Server, z. B. `node server.mjs` im Ordner (oder `node shoot.mjs` für alle Screenshots). URL-Parameter: `?screen=chat|nav|calendar|settings|palette|login&theme=dark|light`.

**Tastatur (global):**

| Kürzel | Wirkung |
|---|---|
| `⌘K` / `Strg+K` / `/` | Befehlspalette öffnen; Tippen filtert, `↑`/`↓` wählt, `↵` führt aus, `Esc` schließt |
| `⌘1…⌘9` | Sitzung wechseln (1–3 vorhanden, 4 wird bei Bedarf angelegt) |
| `⌘,` / `G E` | Einstellungen |
| `⌘E` / `G A` | „Alles“-Slide-over (Nav + Explorer) |
| `G C` / `G K` / `G P` | Chat / Kalender / Geplante Aufgaben (Kalender, Aufgabenliste fokussiert) |
| `G T` | Theme umschalten (Dark/Light) |
| `⌘N` | Neue Sitzung |
| `⌘S` (in Einstellungen) | Speichern bestätigen („Gespeichert · gerade eben“, Änderungen gelten sofort) |
| `⌘↵` (im Composer) | Nachricht senden; neue Nachricht erzeugt einen Run-Block mit Stream-Caret |
| `Esc` | Palette/Slide-over/Quick-Add schließen, zurück zum Chat |
| Kalender: `J`/`K` oder `↑`/`↓` | Termin auswählen (Details aktualisieren) |
| Kalender: `←`/`→`, `T`, `N` | Tag wechseln, zu heute, neuer Termin |

**Interaktive Funktionen:** Sitzungswechsel mit eigenem Log/Inspector; Befehlspalette mit 14 echten Befehlen (Sitzungen, Ansichten, Theme, Quick Phrases, Zugang, neue Sitzung); „Alles“-Navigation mit Detailansichten (Explorer-Dateibaum inkl. Vorschau, Worktrees, Terminal, Bots, Stats, Newsletter, Skills) und Suchfilter; Tool-Rows auf-/zuklappen; Composer senden, Modell/Thinking/Tools durchschalten; Kalender: Tag/defekter Filter, Terminauswahl mit Detailpanel, Termine anlegen (Quick-Add), duplizieren, löschen, geplante Läufe per Schalter pausieren/aktivieren, freie Slots werden aus den Terminen berechnet; Einstellungen: Theme, Dichte, Bewegung (auch „System“), Modelle durchschalten, Quick Phrases hinzufügen, Passwort einblenden/kopieren, Konfiguration als JSON exportieren, zurücksetzen; Login-Formular mit Fehlermeldung.

**Fokus & Kontrast:** sichtbarer `:focus-visible`-Ring (`--focus`, 2 px, 2 px Offset), alle Icon-Buttons mit `aria-label`, Schalter als `role="switch"` mit `aria-checked`, Tabs als `role="tablist"`.

---

## 10. Mobile 390 × 844

- **Keine Rail:** Die Topbar enthält Logo, Omnibox (44 px) und Theme-Button; die **Bottom-Command-Bar** (62 px) übernimmt die Navigation (Chat, Kalender, Alles, Einstellungen).
- **Sitzungs-Tabs** bleiben als horizontal scrollbare Leiste (44 px hoch) erhalten; der `+`-Button ist 44 px groß.
- **Befehlspalette** wird zum Vollbild-Launcher (`100dvh`), Suchfeld 52 px, Einträge 54 px, Gruppenlabels bleiben.
- **Chat:** Run-Log mit 44-px-Tool-Zeilen, lesbarer Agent-Prosa und einklappbarer Build-Ausgabe; Kontext-Strip über dem Composer (Modell, Thinking, Kontextbalken 42 %); Composer mit 44-px-Chips, Modellname voll lesbar.
- **Kalender:** Agenda + kompakte Wochenleiste; Monatsraster, Freie-Slots-Panel und Tastatur-Panel sind ausgeblendet; Filter-Chips, Termine, Monatsnavigation, „Heute“ und „Neuer Termin“ als 44-px-Ziele.
- **Einstellungen:** horizontale Bereichsleiste (44 px), Formularzeilen umbrechen, alle Buttons/Felder/Schalter ≥ 44 × 44 px.
- **Nachweis:** In allen 12 mobilen Läufen (6 Screens × 2 Themes) wurden 272 sichtbare, nicht-inerte interaktive Controls geprüft: 0 Verstöße gegen 44 × 44 px, minimale Kantenlänge 44 px (in Nav-/Palette-Läufen zählt nur der aktive Dialog, der Hintergrund ist inert).

---

## 11. Stärken & Schwächen

**Stärken**
- Sehr schnelle Orientierung: Run-Log, Inspector und Statuszeile beantworten „Was läuft, was kostet es, was hat sich geändert?“ auf einen Blick.
- Tastatur- und Mausbedienung sind gleichwertig; Shortcuts sind sichtbar und lernbar (Keycaps überall).
- Klare visuelle Identität jenseits der Werkhalle: Navy/Blueprint, Blau/Kobalt, Amber als Bedeutungsträger, echte Typografie-Hierarchie.
- Mobile ist eigenständig gedacht (Bottom-Bar, Vollbild-Palette, Agenda) statt nur geschrumpft.
- Technisch leichtgewichtig: ein HTML/CSS/JS-Dummy, lokale Fonts, keine Build-Kette, keine externen Requests.

**Schwächen**
- Die erste Begegnung verlangt Neugier für `⌘K`; wer klassisch nur klickt, braucht einen Moment, bis Rail, Omnibox und `Alles` sitzen.
- Der Info-Reichtum des Chats (Header, Tool-Metas, Stream-Zeile) kann bei sehr kleinen Displays dicht wirken; das Log scrollt bewusst.
- Der Inspector ist auf < 1180 px ausgeblendet; auf Tablets fehlt die parallele Kontextspalte (bewusste Fokusentscheidung).
- Die helle Blaupausenwelt braucht Disziplin bei Amber (nur als Rahmen, nie als Text).

---

## 12. Aufwand & Risiko

- **Umsetzungsaufwand: mittel.** Die Muster sind Standard-Web-Komponenten (Panels, Tabs, Log, Slide-over, Formulare), gut templatebar in der bestehenden React-App. Aufwand entsteht in der Kalender-Interaktion (Agenda/Woche/Monat, Aufgaben) und in der Tastatur-Schicht (Fokus-Management, Shortcut-Registry, Palette).
- **Hauptrisiken:** (1) Shortcut-Kollisionen mit Browser/OS (`⌘1…9`, `⌘K`, `⌘E`) müssen sauber abgefangen werden; (2) Fokusführung in Slide-over, Palette und Quick-Add (Fokusfalle, Rückgabe); (3) Kontraste in aktiven Zuständen (blau auf blau) müssen als Tokens gepflegt bleiben – im Dummy gemessen und gelöst; (4) die Dichte darf in echten Datenmengen nicht kippen (Tab-Titel, Run-Logs: Ellipsen, Scrollbereiche, „Mehr anzeigen“).
- **Risikoarm:** keine neuen Abhängigkeiten, keine externen Fonts, kein Animations-Overhead; Reduced-Motion ist doppelt abgesichert.

---

## 13. Eignung Alltag & Mobile

- **Alltag (Entwickler:innen, Power-User):** sehr gut. Der Arbeitskreislauf Sitzung → Run beobachten → Datei prüfen → Kalender/Aufgaben → zurück ist kurz und tastaturzentriert. Der Inspector ersetzt mehrere Klicks in Tool-Panels.
- **Gelegenheitsnutzer:** gut, sofern die Rail + sichtbaren Buttons genutzt werden; die Palette ist eine Abkürzung, kein Zwang. Tooltips und Deutschsprachigkeit senken die Schwelle.
- **Mobile:** gut für Beobachten, Freigeben, Termine und schnelles Nachfassen; für längere Diff-Reviews bleibt Desktop die Hauptfläche.

---

## 14. Abgrenzung

- **Zur alten Werkhalle:** Die Werkhalle ist dunkel-monochrom auf `#08090b`, mit 0-px-Hairlines, Mint-Akzent, Instrumententafel-Optik und Stack Sans Notch. Die Kommandobrücke verlässt diese Welt vollständig: Graphit-Navy `#0D1220`/`#141B2C` bzw. Blaupausenpapier `#F1F4FA`, Blau `#5AA7FF`/Kobalt `#1F4FD8`, Amber nur als Warn-/Planungssignal, Radien 4–8 px, Geist Mono + Inter, weiche Elevation statt Hairline-Raster. Kein Mint, keine permanente Sidebar, kein Dauer-Dateibaum.
- **Editorial Paper:** kein Magazin-Layout mit Serifen und Weißraum-Rhythmus – hier ist die Oberfläche ein dichtes Werkzeug mit Monospace-Log.
- **Spatial Glass:** keine schwebenden, transluzenten Glas-Schichten – Panels sind solide, klar begrenzt und funktional geschichtet.
- **Dense Console:** teilt die Informationsdichte, aber nicht die Kälte: Kommandobrücke hat Typografie-Hierarchie, Prosa in Inter, ruhige Flächen und einen geführten Inspector statt endloser Terminal-Spalten.
- **Bento Cards:** kein Kachel-Dashboard – der Chat ist die Bühne, alles andere ordnet sich als Rail, Inspector, Slide-over oder Statuszeile unter.
- **Timeline:** Runs und Sitzungen sind keine chronologische Timeline, sondern ein fokussierter aktueller Arbeitsblock mit aufklappbarer Historie.

---

## 15. Evidenz & QA (`checks.json`, `verify.mjs`)

Gemessen mit **Google Chrome for Testing 157.0.8103.78** (headless, `playwright-core` 1.65.1, `deviceScaleFactor: 1`), Matrix **6 Screens × 3 Viewports (1440×900, 1024×768, 390×844) × 2 Themes = 36 Läufe**, jeweils nach abgeschlossenen endlichen Animationen/Fonts:

| Prüfung | Ergebnis |
|---|---|
| Externe Requests | **0** |
| Konsolenfehler / Page-Errors / HTTP-Fehler | **0 / 0 / 0** |
| Horizontaler Overflow (`scrollWidth > clientWidth`) | **0** Verstöße in 36 Läufen (Root, Body, App) |
| Textkontrast (WCAG AA) | **0** Verstöße bei 3 766 Textknoten; Minimum **4,63 : 1** (Kalender dunkel, Filter-Zähler) |
| Mobile-Touch-Ziele (390×844) | 272 Controls geprüft, **0** Verstöße, Mindestmaß **44 px** |
| Overlay-A11y (Nav-Sheet, Befehlspalette) | **12 / 12** Overlay-Läufe: 256 / 256 Hintergrund-Controls `inert` + `aria-hidden` (100 %), 256 / 256 überdeckte Controls inert, Fokus in allen 12 Läufen im Dialog; Interaktionstest: 32 Tab-Stopps (Tab + Shift+Tab) im Sheet ohne Fokus-Escape, Esc/Backdrop/„Schließen“ schließen und geben den Fokus zurück, Hintergrund danach wieder bedienbar |
| Reduced Motion | `matchMedia` = wahr, max. berechnete Dauer **0,001 ms** |
| PNGs | **18 / 18** vorhanden, exakte Maße (10 × 1440×900, 8 × 390×844), 1×, ohne Geräte-/Browser-Rahmen |

`node verify.mjs` erzeugt `checks.json` mit `status: "pass"` und allen Einzelwerten je Lauf (inkl. Overlay-Fokusfalle und -Rückgabe); `node shoot.mjs` erzeugt die 18 PNGs und `manifest.json` (Slide-, Browser- und Textbeschreibung je Bild). Gegenprüfung mit dem unabhängigen QA-Harness (`evidence/qa/qa.mjs --concept kommandobruecke`): Overall **PASS**, Focus 10 / 10, Overlay-A11y 0 Issues, Offscreen 0, Overlaps 0.

---

## 16. Dateien & Reproduktion

```
kommandobruecke/
├─ CONCEPT.md        dieses Dokument
├─ index.html        Click-Dummy (Screens, Overlays, Sprite, Login)
├─ styles.css        Tokens, Layout, Komponenten, Mobile, Reduced Motion
├─ app.js            Zustand, Palette, Kalender, Shortcuts, Formulare
├─ server.mjs        lokaler 127.0.0.1-Statikserver für Screenshots/Checks
├─ shoot.mjs         erzeugt png/*.png + manifest.json
├─ verify.mjs        erzeugt checks.json (36 Läufe + Overlay-/Motion-/PNG-Prüfung)
├─ manifest.json     18 PNG-Einträge mit Maßen, Theme, Beschreibung
├─ checks.json       Messergebnisse (Status: pass)
├─ fonts/            5 lokale WOFF2 + 2 OFL-Lizenzen
└─ png/              18 Screenshots (10 Desktop, 8 Mobil)
```

**Screenshots im Überblick:** Desktop 1440×900: `desktop-chat-{dark,light}`, `desktop-nav-{dark,light}`, `desktop-calendar-{dark,light}`, `desktop-settings-{dark,light}`, `desktop-login-{dark,light}` (Bonus). Mobil 390×844: `mobile-chat-{dark,light}`, `mobile-calendar-{dark,light}`, `mobile-palette-{dark,light}`, `mobile-settings-{dark,light}` (Bonus). Alle Bilder sind reine Viewport-Aufnahmen (1×) ohne nachträgliche Rahmen oder Montage.

**Offline-Hinweis:** Der Dummy lädt nichts aus dem Netz – keine Font-CDNs, keine Bilder, keine Skripte Dritter. Screenshot- und Prüfskripte benötigen lediglich das lokale Chrome-for-Testing-Binary (`/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome`) und `playwright-core` aus dem Repo; der Dummy selbst läuft in jedem modernen Browser.
