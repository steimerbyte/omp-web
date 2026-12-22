# Kairos — Timeline / Activity Ledger („Tagesbuch“)

**Item #114 · UI-Full-Reset · Slug `kairos` · Offline-Click-Dummy**
Stand: Montag, 21. Dezember 2026 (KW 52) · Einstieg: `index.html` · `?screen=chat|nav|calendar|settings|login&theme=dark|light`

## 1. Leitbild

Kairos (griech. „der rechte Augenblick“) begreift den Workspace nicht als Sammlung von Werkzeugen,
sondern als **fortlaufendes Protokoll eines Tages**. Jede Sitzung, jeder Agenten-Lauf, jeder Termin
und jeder geplante Task ist ein Eintrag auf demselben Tages-Ledger. Die Zeit ist die primäre
Navigationsachse: links der Tag im Monat, in der Mitte die Zeitachse mit Einträgen und Run-Blöcken,
rechts der Kontext zum gerade betrachteten Moment. Die Metapher ist ein **Tagesbuch mit Register**:
Man blättert durch Zeit, klappt Läufe auf wie Notizen und schlägt hinten im Register nach, wenn
man Sitzungen, Dateien, Bots oder Einstellungen sucht. Alles hat einen Zeitstempel und einen Ort
auf der Achse.

## 2. Design-These

> **Zeit statt Werkzeugkasten.** Ein Workspace, der sich wie ein lesbares Tagesbuch anfühlt:
> Chronologie als Startseite, Runs als aufklappbare Einträge, Kontext als Randnotiz, Navigation
> als Slide-over „Register“, Einstellungen als ruhiges Sheet.

Das Konzept beantwortet die drei Fragen des Full Resets: **Wo war ich / was ist passiert?**
(Tages-Ledger mit Zeitachse, Run-Blöcken und Datums-Schiene), **Was kommt als Nächstes?** (Termine
und Scheduled Tasks stehen als Einträge zwischen den Runs, der Kalenderstreifen zeigt sechs Wochen)
und **Wie komme ich irgendwohin?** („Register“ für Sessions, Explorer, Projekte, Bots, Worktrees,
Terminal, Aufgaben, Statistik, Newsletter, Skills; Einstellungs-Sheet für Konfiguration – beide als
ruhige Overlays, die den Tageskontext erhalten).

## 3. Zielgefühl

Warm, redaktionell, gelassen, **lesbar statt bedienbar**. Papierartige Flächen („Leinen“) bzw.
dunkles Espresso mit Apricot-Akzent statt Neon auf Schwarz. Serif-Display-Titel geben dem Tag
Würde und Rhythmus; Inter hält längere Texte nüchtern; Geist Mono markiert Zeit, Toolnamen und
Dateipfade wie ein sauber gesetztes Protokoll. Ruhe entsteht durch die klare Achse und knappe
Zustandsfarben (Persimmon = Aufmerksamkeit/Handlung, Olive = Termine/Routine).

## 4. Layout- & Navigationsparadigma

**Desktop (≥1180 px):** Dreispaltiges Tagesbuch.
- **Linke Datums-Schiene:** Monatskopf („Dezember 2026 · KW 52“), sieben Tage mit „Heute“-
  Auszeichnung, Wochenzusammenfassung (Einträge, Runs, Termine) und Legende.
- **Mittlerer Activity-Stream:** Tageskopf („Montag, 21. Dezember“, „Heute · 6 Einträge · 2 Runs“),
  durchgehende **Zeitachse** mit Zeitstempeln, Markern und Einträgen: geplante Tasks (gestrichelte
  Karten), User-Notizen, Agent-Runs (Karte mit Schrittliste bash/read/edit/task, Antwort,
  Datei-Chips, Collapse) sowie Termine.
- **Rechte Kontextkarte:** Sitzungsfakten (Projekt, Branch, Modell), nächste Termine, geänderte
  Dateien, Subagenten, fällige Tasks – mit Links in Register/Kalender.

**Top-Bar:** Marke „Kairos“, Projekt-Umschalter (`omp-web`/`StarSearch`), Datumssprung („Heute · Mo, 21. Dez“ → Kalender), Suche (⌘K), Theme-Wechsel (Espresso/Leinen), „Register“ mit Zähler, Avatar.

**Tagesbuch/Kalender:** gleiche Achsenlogik: Monatsstreifen mit sechs Wochen (KW 48–53), aktive
Woche KW 52, Eintragspunkte; Ledger mit geplanten Läufen (03:30 Session Cleanup, 08:00 Newsletter
KI-Tools) und Terminen (14:00 Design-Review omp-web, 16:30 Sprint-Planung); rechts Tagesstatistik
(2 Termine, 2 Läufe, 3,5 h Fokus), nächste Termine und Task-Schalter.

**Navigation & Overlays:** Das „Register“ ist ein **Slide-over von rechts** (`role="dialog"`,
`aria-modal`) mit Register-Schiene (Arbeitsraum / Zeit & Übersicht / System) und Inhalt
(Sitzungsliste nach Tagen, Explorer, Projekte, Bots, Worktrees, Terminal, Aufgaben, Statistik,
Newsletter, Skills & Plugins). Einstellungen sind ein eigenes **Sheet** mit Abschnittsnavigation
(Modelle & Rollen, Darstellung, Quick Phrases, Zugang, Accounts, Skills, Tagesbuch) und Zeilen.
Der **Event-Dialog** vertieft Termine/Tasks (Detailzeilen, Erinnerungsschalter, CTA „Zum Tagesbuch“).

## 5. Screen-Inventar

| # | Ansicht | Parameter | Inhalt / Rolle |
|---|---------|-----------|----------------|
| 1 | **Chat / Session** (Default) | `screen=chat` | Ledger mit 6 Einträgen: 2 Tasks, 2 User-Notizen, 2 Agent-Runs (einer offen, einer eingeklappt), 1 Termin; Composer mit Goal-/Vibe-Bar, Modell-/Rollen-/Tool-Cycles, Thinking-Schalter, Kontextmeter; Kontextkarte rechts. |
| 2 | **Tagesbuch / Kalender** | `screen=calendar` | 6-Wochen-Streifen (KW 48–53), Ledger mit 2 Tasks + 2 Terminen, Tagesübersicht mit Statistik, nächsten Terminen und 3 Task-Schaltern. |
| 3 | **Register** (Slide-over) | `screen=nav` | Sitzungen (7), Explorer, Projekte, Bots, Worktrees, Terminal, Aufgaben, Statistik, Newsletter, Skills; Suche filtert Sitzungen live; Sprung zu Kalender/Einstellungen. |
| 4 | **Einstellungen** (Sheet) | `screen=settings` | 7 Abschnitte: Modelle & Rollen (default/smol/plan/task + Modellkarten), Darstellung (Theme, Dichte, Serif), Quick Phrases, Zugang, Accounts, Skills, Tagesbuch. |
| 5 | **Login** | `screen=login` | Zweispaltig: linke Tagesbuch-Bühne („Jeder Lauf hinterlässt eine Spur.“, Timeline-Auszug), rechts Passwort-Karte mit Anzeigen-Schalter und „Angemeldet bleiben“. |
| 6 | **Event-Dialog** (Modal) | Klick auf Termin/Task | 5 Detailzeilen, Erinnerungsschalter, CTA; schließt per Esc/Backdrop/X. |

**Mobile (≤480 px, geprüft 390×844):** eine Spalte mit kompakter Top-Bar (Marke, Projekt-Chip,
Suche, Theme, Register), Sticky-Tageskopf, Timeline-Feed und **fixiertem Bottom-Composer** im Chat;
Datums-Schiene und Kontextkarte treten im Chat zurück (im Kalender rutscht die Tagesübersicht unter
das Ledger), der Kalenderstreifen scrollt horizontal und zentriert automatisch die aktuelle Woche;
Register ist vollflächig, Einstellungen einspaltig, Dialoge docken unten an.

## 6. Typografie

| Rolle | Schrift | Quelle | Größen & Schnitte |
|-------|---------|--------|-------------------|
| Display & Titel | **Kairos Serif** = Noto Serif Display | `/usr/share/fonts/noto/NotoSerifDisplay-{Regular,Medium,Bold}.ttf` (SIL OFL), lokal in `fonts/` | 52 px Login, 30 px Sheet, 28 px Tageskopf, 22 px Marke, 15–19 px Einträge; 400/500/700, Tracking −0.012 bis −0.022 em, Line-Height 1.04–1.25 |
| Fließtext & UI | **Inter** (Variable) | `public/fonts/inter-variable.woff2` (SIL OFL), lokal | Basis 15 px / 1.55; Sekundär 12–13.5 px; UI-Controls 12–13.5 px; Gewicht 400–600 |
| Zeit, Tools, Pfade | **Geist Mono** | `public/fonts/geist-mono-400.woff2` (SIL OFL), lokal | 8.5–10.5 px, Tracking 0.04–0.14 em, Uppercase für Kicker/Eyebrows |

Alle Schriften liegen lokal unter `fonts/`; **kein externer Request**. Fallbacks: `Noto Serif
Display, DejaVu Serif, Georgia, Liberation Serif, serif` / `Inter, system-ui, sans-serif` /
`Geist Mono, ui-monospace, monospace`.

## 7. Farbsystem & Kontraste

Zwei vollständige Themes über `html[data-theme="dark"|"light"]`, umschaltbar in Top-Bar und
Einstellungen („Leinen“ hell, „Espresso“ dunkel; Default dunkel). Alle Text-/Flächenpaare wurden
im Browser aus berechneten Styles geprüft (WCAG-2.x-Relativluminanz, 4.5:1 normal / 3:1 groß ab
24 px bzw. 18.66 px fett).

| Token | Rolle | Espresso (dunkel) | Leinen (hell) |
|-------|-------|-------------------|---------------|
| `--bg` | Grundfläche | `#181512` | `#F1ECE2` |
| `--surface` | Karten/Sheets | `#211D18` | `#FAF7F0` |
| `--surface-2` | Chips, sekundäre Flächen | `#2A251F` | `#F4EFE5` |
| `--hover` | Hover-Fläche | `#26211B` | `#EAE3D6` |
| `--ink` | Primärtext | `#F0E8DC` | `#211C16` |
| `--ink-2` | Sekundärtext | `#B9AE9F` | `#6B6256` |
| `--line` / `--line-strong` | Trenner / Rahmen | `#3A332B` / `#564B3E` | `#D9CFBF` / `#C2B4A0` |
| `--accent` | Persimmon / Apricot (Handlung) | `#FFB088` | `#C2410C` |
| `--accent-strong` | Akzent kräftiger | `#FFC4A6` | `#A83708` |
| `--accent-ink` | Text auf Akzentfläche | `#2B1508` | `#FAF7F0` |
| `--accent-text` | Akzenttext auf Flächen | `#FFB088` | `#A83708` |
| `--accent-soft` / `--accent-line` | Badges, aktive Zeilen | `#3A2418` / `#7C4C34` | `#F5DED1` / `#E0AF97` |
| `--olive` | Olive (Termine, Routine) | `#9DBFAF` | `#3F6152` |
| `--olive-soft` / `--olive-line` | Termin-/Statusflächen | `#223129` / `#3F5B50` | `#E3EAE3` / `#A9BFB3` |
| `--focus` | Fokusring (`:focus-visible`) | `#FFB088` | `#A83708` |
| `--backdrop` | Overlay-Schleier | `rgba(8,7,6,.64)` | `rgba(33,28,22,.42)` |

`--accent` bleibt im hellen Theme bewusst das spezifizierte Persimmon `#C2410C`; für Akzent**text**
auf hellem Papier wird das dunklere `#A83708` (`--accent-text`) genutzt, um 4.5:1 sicher zu halten.

**Berechnete Kontraste (Auswahl):**

| Paar | Espresso | Leinen | Schwelle |
|------|----------|--------|----------|
| `--ink` auf `--bg` | 14.96:1 | 14.36:1 | 4.5:1 ✓ |
| `--ink` auf `--surface` | 13.79:1 | 15.80:1 | 4.5:1 ✓ |
| `--ink-2` auf `--bg` | 8.33:1 | 5.09:1 | 4.5:1 ✓ |
| `--ink-2` auf `--surface` | 7.67:1 | 5.60:1 | 4.5:1 ✓ |
| `--ink-2` auf `--surface-2` | 6.96:1 | 5.23:1 | 4.5:1 ✓ |
| `--accent-text` auf `--bg` | 10.23:1 | 5.55:1 | 4.5:1 ✓ |
| `--accent-text` auf `--surface` | 9.43:1 | 6.11:1 | 4.5:1 ✓ |
| `--accent-text` auf `--accent-soft` | 8.18:1 | 5.06:1 | 4.5:1 ✓ |
| `--accent-ink` auf `--accent` | 9.74:1 | **4.84:1** | 4.5:1 ✓ |
| `--olive` auf `--bg` | 9.10:1 | 5.86:1 | 4.5:1 ✓ |
| `--olive` auf `--surface` | 8.38:1 | 6.45:1 | 4.5:1 ✓ |
| `--olive` auf `--olive-soft` | 6.82:1 | 5.63:1 | 4.5:1 ✓ |

**Gemessener Minimum-Kontrast: 4.84:1** (Leinen: `#FAF7F0` auf `#C2410C` – „Heute“-Pille im
Kalenderstreifen, Primärbuttons „Fertig“/„Anmelden“). Über alle 2123 automatisch geprüften
Textknoten (36 Seitenladungen + Dialoge + Mobile-Smoke): **0 Kontrastverstöße**.

## 8. Dichte, Radien, Icons, Oberfläche

- **Radien:** 10–16 px (Controls 8–10, Karten/Einträge 12–13, Sheets/Drawer/Dialoge 16, Chips 999);
  keine eckigen Zero-Radius-Flächen.
- **Dichte:** komfortabel (Zeilen ~44–56 px); optional „Kompakt“ über
  `html[data-density="compact"]`. Ziel ist ruhige Lesbarkeit, nicht Zeilenmaximierung.
- **Icons:** eigenes Inline-SVG-Sprite, 1.6 px Linienstärke, runde Caps/Joins, `currentColor`;
  36 Symbole von Suche/Terminal bis Kalender/Newsletter.
- **Oberfläche:** matte, warme Flächen mit feiner Papierkörnung (5-px-Punktraster, sehr niedrige
  Deckkraft) und zwei weichen radialen Papierlichtern (`--paper-glow`); Schatten nur für
  schwebende Ebenen (Drawer/Dialog/Menüs), Karten bleiben flach mit `--line`-Rahmen.

## 9. Motion & Interaktion

- **Easing:** `cubic-bezier(.22,1,.36,1)` durchgängig. **Dauern:** Reveals 300–360 ms, Drawer
  340 ms (22 px TranslateX + Fade), Dialog 320 ms (10 px TranslateY + Scale .985), Hover/Fokus
  200–280 ms. **Stagger:** Timeline 36 ms pro Eintrag, Marker +70 ms, Datums-Schiene 28 ms –
  das Protokoll „schreibt sich“ Zeile für Zeile.
- **Mikrobewegungen:** Marker-Skalierung, Collapse-Chevron 280 ms, Switch-Knopf 260 ms,
  Send-Button-Feedback; keine Dauer-Animationen, keine Parallaxe.
- **Reduzierte Bewegung:** `prefers-reduced-motion: reduce` setzt Animations-/Transitionsdauern
  auf 0.001 ms, schaltet Smooth-Scroll ab und erzwingt `opacity:1; transform:none`. Gemessen:
  max. Dauer ≈ 0 s, Opacity 1, Transform `none`; mit `no-preference`: `entryReveal 0.34s`.

## 10. Interaktiver Click-Dummy

- **Einstieg:** `index.html` (Default `?screen=chat&theme=dark`); `screen=chat|nav|calendar|settings|login`,
  `theme=dark|light`; unbekannte Screens fallen auf `chat` zurück; `nav` öffnet das Register über Chat.
- **Klickbar:** Theme-Umschalter (Top-Bar & Einstellungen), Projekt-Menü, Screen-Wechsel über
  Register und Datumssprung, Register-Tabs, Run auf-/zuklappen, Termin-/Task-Karten öffnen den
  Event-Dialog, Task-Schalter synchronisieren alle Vorkommen, Modell-/Rollen-/Tool-Cycles im
  Composer und in Einstellungen, Quick Phrases hinzufügen/löschen, Theme-/Dichte-Segmente,
  Passwort ein-/ausblenden und „Passwort ändern“, Suche filtert Sitzungen (⌘K/Ctrl+K fokussiert),
  Composer sendet neue User-Einträge (Klick/Enter, Shift+Enter = Umbruch), Login führt in den Chat.
- **Tastatur & Fokus:** Skip-Link, 2-px-Fokusring (`:focus-visible`), Fokusfalle in Overlays,
  Esc schließt Register/Dialog/Projektmenü, Fokus kehrt zum Auslöser zurück; Dialoge
  `role="dialog"` + `aria-modal`, Schalter `role="switch"` mit `aria-checked`.
- **Modalität:** Bei offenem Register/Dialog ist der Hintergrund (`#app` inkl. Skip-Link) `inert`
  und `aria-hidden="true"`; Scrim und Overlay liegen `position:fixed` über dem Viewport
  (`z-index:130`), Hintergrund-Controls sind weder fokussierbar noch klickbar.
- **Zustand:** URL wird per `history.replaceState` synchron gehalten (funktioniert auch unter `file://`).

## 11. Qualitätsnachweis (gemessen)

Browser: **Google Chrome for Testing 157.0.8103.78** (Chromium, headless, playwright-core 1.65.1,
`taskset -c 0,1`). Viewports 1440×900, 1024×768, 390×844 × dunkel/hell ×
chat/nav/calendar/settings/login + Event-Dialoge + Mobile-Smoke.

| Prüfung | Ergebnis |
|---------|----------|
| Externe Requests | **0** (alle Ressourcen lokal `file://`) |
| Konsolenfehler / Page-Errors / fehlgeschlagene Requests | **0 / 0 / 0** |
| Horizontaler Overflow (Dokument + aktive Fläche) | **0 Verstöße** (30 Matrix-Ladungen + 6 Dialoge) |
| Textkontrast | **0 Verstöße** bei 2123 Prüfungen, Minimum **4.84:1** |
| Mobile-Touch-Targets (<44 px, alle Controls inkl. Inline-Links) | **0 Verstöße** bei 231 Prüfungen (390×844; Inline-Links 44 px) |
| Reduced Motion | **bestanden** (≤ 0.001 s, Opacity 1); Normalmodus `entryReveal 0.34s` |
| Interaktions-Assertions | **26/26** (Theme, Collapse, Dialog, Register-Fokusfalle/Esc, Register-Hintergrund inert/aria-hidden, Navigation, Task-Sync, Suche, Phrasen, Modell-Cycle, Composer, Projektmenü, Login) |
| Mobile-Assertions | **9/9** (Overflow, Suche, Senden, Register, Monatsstreifen, Dialog, Settings/Login, Touch) |
| Unabhängige QA-Gegenprüfung (`evidence/qa/qa.mjs`) | **PASS** – 24/24 Loads, 0 Kontrastverstöße (2056 Textknoten), 0 Touch-Verstöße, 0 Overlaps, Overlay-A11y: 100 % der Hintergrund-Controls inert |
| PNG-Screenshots | **16/16** mit exakten Maßen (10 × 1440×900, 6 × 390×844), im `manifest.json` |

## 12. Stärken

- **Eigenständige Metapher mit Nutzen:** Aktivität, Termine und Tasks teilen eine Zeitachse – kein Moduswechsel nötig.
- **Redaktionelle Ruhe:** Serif-Display, warme Papier-Töne und harte Zeitachsen-Führung heben sich klar von dunklen Dev-Tools ab.
- **Lesbare Run-Blöcke:** Tool-Schritte als kompakte Zeilen, Ergebnis-Chips, Dateipfade, Antwortzitat und Collapse halten lange Läufe überschaubar.
- **Konsistente Overlay-Architektur:** Register (Navigation) und Einstellungen (Konfiguration) sind getrennte Ebenen; der Tageskontext bleibt erhalten.
- **Beide Themes vollwertig**, token-basiert, kontrastgeprüft; echte Mobile-Führung mit 44-px-Zielen, fixiertem Composer und Vollbild-Register.

## 13. Schwächen

- **Gewöhnung nötig:** „Chat starten“ führt zuerst in ein Protokoll; Composer präsent, aber nicht dominant; Kalender/Tasks auf zweiter Ansicht.
- **Lange Tage:** Viele Einträge erzeugen eine lange Scrollstrecke; Filter/Sprungmarken („nur Runs“, „nur Termine“) fehlen noch.
- **Kontextkarte fehlt <1180 px:** Auf Tablets entfallen Sitzungsfakten/Dateiänderungen; mobil wandert nur die Kalender-Tagesübersicht nach unten.
- **Mobiler Kalenderstreifen** erfordert horizontales Scrollen; der volle 6-Wochen-Überblick ist dort nicht auf einen Blick möglich.
- **Serif-TTFs sind groß** (~670 KB je Schnitt); für Produktion sind WOFF2-Subsets nötig; der Click-Dummy hält Einträge nur im DOM.

## 14. Aufwand & Risiko

- **Aufwand: mittel bis hoch.** Layout (Datums-Schiene, Timeline, Kontextkarte) ist überschaubar;
  der Aufwand liegt im **Datenmodell**: Aktivitäten, Termine und Scheduled Tasks müssen in eine
  gemeinsame, nach Zeit sortierte Ledger-Struktur (Typ, Status, Dauer, Verknüpfungen) überführt
  werden; Run-Schrittlisten brauchen Tool-Events (Name, Argument, Ergebnis, Dauer) und
  Collapse-Zustände.
- **Wiederverwendbarkeit:** Sidebar, Sessions, Composer-Einstellungen, Kalender und Settings
  lassen sich weitgehend weiterverwenden, müssen aber in Overlay-/Sheet-Architektur und Token-Welt.
- **Risiken:** (1) Performance bei sehr langen Ledgern (Virtualisierung ab Hunderten Einträgen/Tag).
  (2) Fokusführung über mehrere Ebenen (Register über Chat, Dialog über Kalender) – im Dummy
  gelöst, in Produktion mit Tests absichern. (3) Mobile Composer über endlosem Feed
  (Safe-Area/Tastatur-Viewport). (4) Schriftlizenz/-größe der Serif-Dateien. (5) Erwartung „Chat
  zuerst“ – Onboarding und Tastenkürzel können den Einstieg erleichtern.

## 15. Eignung für Alltag & Mobile

- **Alltag:** Sehr gut, wenn Agentenläufe, Termine und Kontextwechsel ineinandergreifen und man
  nachvollziehen will, „was wann passiert ist“. Das Tagesbuch ist natürliche Start- und
  Rückkehransicht; die Kontextkarte beantwortet Nebenfragen ohne Ansichtswechsel. Weniger
  geeignet für Nutzer, die nur einen einzelnen Chat ohne Zeitbezug wollen.
- **Mobile:** Gut für Lesen, Kurzantworten, Termin-/Task-Steuerung und Sitzungswechsel. Fixierter
  Composer mit 48-px-Send-Button, 44-px-Chips, 44-px-Inline-Links und 16-px-Eingabe bleibt auch
  mit Bildschirmtastatur bedienbar; Register und Settings sind vollflächig. Der Kalenderstreifen verliert den
  Wochenüberblick, bleibt als Orientierung und Tagesnavigation aber vollständig nutzbar.

## 16. Abgrenzung

- **Werkhalle / bisheriger Ansatz (OpenScale):** `#08090b`, Zero-Radius, Haarlinien, Mint
  `#34e3a0`, Stack Sans Notch, dicht und technisch. **Kairos** ist das Gegenbild: warmes
  Papier/Espresso, 10–16-px-Radien, Serif-Display, Persimmon/Olive, luftige Lesbarkeit und die
  Metapher „Tagesbuch“.
- **Editorial Paper:** teilt Serif und Papier, bleibt aber statische Lese-/Dokumentfläche. Kairos
  ergänzt Papier um die **Zeitachse als Interaktions- und Navigationsgerüst**.
- **Command-first:** Kommandoleiste/Palette als Primär-UI. Kairos behält ⌘K als Abkürzung, macht
  aber das **Protokoll** zur ersten Fläche.
- **Spatial Glass:** Tiefe, Blur, schwebende Ebenen, räumliche Canvas-Metaphern. Kairos ist flach,
  papierartig und ordnet Ebenen nur funktional (Drawer, Sheet, Dialog).
- **Dense Console:** maximiert Dichte in Tabellen/Panes. Kairos wählt Komfortdichte, Lesbarkeit
  und einen Eintrag pro Moment statt vieler Spalten.
- **Bento Cards:** gleichrangiges Kachelraster. Kairos hat **eine** dominante Achse (Zeit);
  Karten sind Einträge auf der Achse, keine Dashboard-Widgets.

## 17. Offene Punkte & Grenzen

- WOFF2-Subsets und OFL-Lizenztexte der Serif-Fonts sind für die Produktion nachzureichen (für Inter/Geist Mono liegen `OFL-*.txt` in `public/fonts/`).
- Composer-Cycles, Task-Schalter und Quick Phrases sind im Dummy zustandsbehaftet, aber nicht persistiert (Reload setzt zurück).
- `screen=nav` modelliert „Register über Chat“; Deep-Links in einzelne Register-Bereiche (z. B. Explorer) fehlen; „Auto“ folgt `prefers-color-scheme` ohne Live-Reaktion.
- Render-/Prüfskript nutzen den lokalen Chrome-157-Pfad (`CHROME_BIN` überschreibt).

## 18. Dateien & Reproduktion

`CONCEPT.md`, `index.html`, `kairos.css`, `kairos.js`, `render.mjs`, `verify.mjs`,
`manifest.json`, `checks.json`, `fonts/` (3 × Noto Serif Display TTF, Inter-Variable-WOFF2,
Geist-Mono-WOFF2), `png/` (10 × 1440×900, 6 × 390×844).

```
taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/kairos/render.mjs
taskset -c 0,1 node docs/design/2026-12-full-reset/concepts/kairos/verify.mjs
```
