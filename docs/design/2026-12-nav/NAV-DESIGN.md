# Navigation-Redesign — omp-web (2026-12)

Stand: 2026-12-09 · Phase: Design only — nur SVGs unter `docs/design/2026-12-nav/`,
**kein App-Code**. Quelle: [`BRIEF.md`](BRIEF.md); Entscheidungen: [`gen/DECISIONS.md`](gen/DECISIONS.md).
Die Mockups setzen die dort markierten Empfehlungen (★) um; V1 zeigt die Alternativen.

## Ist-Zustand (gemessen)

- **Topleiste** (`components/AppShell.tsx`): eine Flex-Zeile mit `overflow-x: auto`,
  48 px hoch (Desktop) / 44 px (Mobil). Der Code beziffert den Inhalt selbst:
  **656 px bei 390 px** und **1015 px bei 508 px** Chatbreite — die Leiste scrollt
  waagerecht, auf dem Handy und im schmalen Chatbereich.
- **Rail** (`components/AppRail.tsx`): 48 px breit, Buttons **36×36 px** (unter dem
  44-px-Touch-Ziel). Ziele: Neu, Projects, Kalender, Scheduled, Skills, Newsletters,
  Stats (nur Admin), Settings, Toggle. Unter 640 px dieselbe Komponente als
  waagerechte 44-px-Zeile im Schubfach.
- **Sidebar** (`components/SessionSidebar.tsx`): 300 px, resizable, drei unabhängige
  Blöcke — BOTS, PROJECTS (Suche + Session-Baum), EXPLORER (unten, collapsible).
  Auf dem Telefon fix 280 px / max 85vw mit Backdrop.
- **Breakpoints**: 640 / 480 / 380 px. Für 641–959 px gibt es kein Zwischenmodell;
  dort stehen 48 px Rail **und** 300 px Sidebar neben dem Chat.
- **Vertikal**: bei 1080×1920 bleiben 732 px Chatbreite — die 1015-px-Topleiste
  scrollt auch dort. Genau das ist der gemeldete Schmerz.
- **Drei Navigationssysteme** (Topleiste, Rail, Sidebar) beantworten dieselbe Frage
  „wo bin ich", und fünf dauerhaft sichtbare Textknöpfe (FULL HISTORY, GENERATE
  TITLE, BRANCHES, TERMINAL, SYSTEM) belegen den Rest der Zeile.

## Zielbild

**Ein Navigationsmodell pro Größe, jede Fläche mit genau einer Aufgabe.**

| Größe | Modell | Aufgabe der Flächen |
|---|---|---|
| ≥ 960 px | Rail + Sidebar + Header | Rail = globale Ziele · Sidebar = Arbeitsbereich (Bots, Projects, Explorer) · Header = Kontext + Aktionen + Status |
| 641–959 px | Rail + Sidebar als Overlay | Rail bleibt fix; Sidebar lagert über dem Chat (Toggle im Header) · Header einzeilig, ohne Scroll |
| ≤ 640 px | Bottom-Bar + „Mehr"-Sheet | **eine** Navigation unten; Header 44 px = Zurück/Kontext + Titel + „⋯" · Stats als Chip → Sheet |

Der Header hat auf allen Views dieselben Slots. Keine horizontale Scroll-Zone mehr:
alles, was nicht in die Slots passt, wandert ins „⋯"-Menü.

## Navigationsmodell je Breakpoint

### Desktop (≥ 960 px)

Drei Ebenen, klar getrennt: 48 px Rail am linken Rand (Icons, Tooltips, aktiver
Zustand), 300 px Sidebar als Arbeitsbereich, rechts der Chat mit 48-px-Header.
Der Header trägt links den Kontext (Breadcrumb/Workspace), in der Mitte den Titel
(eine Zeile, Ellipsis), rechts max. zwei primäre Aktionen, „⋯" und den Status-Chip.
D1 zeigt den Normalfall, D2 die Header-Slots im Projects-Kontext, D3 das geöffnete
„⋯"-Menü (ersetzt FULL HISTORY … SYSTEM), D4 das Status-Panel, D5 die eingeklappte
Sidebar (nur Rail).

### Tablet / Portrait (641–959 px)

Die Rail bleibt sichtbar; die Sidebar wird zum **Overlay** über dem Chat und wird
über einen Toggle im Header geöffnet (Scrim dahinter, `Esc`/Backdrop schließt).
Der Header bleibt einzeilig: Kontext, Titel, zwei Aktionen, „⋯", Status-Chip —
ohne Scroll und ohne zweite Zeile. P1 zeigt das bei 1080×1920; der Chat behält
≥ 60 % der Breite, weil die Sidebar nur temporär überlagert.

### Handy (≤ 640 px)

Eine Navigation: die **Bottom-Bar** mit fünf Zielen — Chat, Projects, Kalender,
Bots, Mehr. „Mehr" öffnet ein Sheet mit Scheduled, Skills, Newsletters, Stats und
Settings; die Rail entfällt auf dieser Größe. Der Header ist 44 px hoch und trägt
nur Zurück/Kontext, Titel (eine Zeile, Ellipsis), „⋯" und den Stats-Chip; alle
Session-Werkzeuge liegen im „⋯"-Menü. Touch-Ziele ≥ 44 px (Bottom-Bar 56 px +
Safe-Area unten). M1–M4 zeigen Chat, offene Navigation, Status-Sheet und Drawer.

## Komponenten-Grammatik

**Header** — fixe Slots statt Scroll: links 40 px für Zurück/Kontext, Mitte Titel
(eine Zeile, Ellipsis) mit optionaler Mono-Subline (cwd, nur Desktop), rechts
primäre Aktionen (max. 2), „⋯" und der Status-Chip an fester Position. Unterkante
ist eine Hairline `#ffffff14`; Höhe 48 px Desktop / 44 px Mobil. Radius 0, keine
Schatten — Hierarchie nur über Fläche (`#1a1a1a`) und Hairline.

**Rail** — 48 px breit, Ziele als 48×48-Zonen mit 20-px-Glyphen, Tooltip bei Hover.
Aktiv = 3-px-Mint-Kante links + `#ffffff0a`-Fläche + Mint-Glyph; Hover = nur
`#ffffff08`. Auf Touch (≤ 640) verschwindet die Rail; auf 641–959 bleibt sie fix.
Kein Text, keine Badges außer einem 6-px-Mint-Punkt für ungelesene Newsletters.

**Sidebar** — ein Scroll mit Sticky-Headern (BOTS / PROJECTS / EXPLORER), darüber
ein fester Kopf: Workspace/Bot-Zeile + globale Suche (Projects + Sessions + Files).
Zeilen 32 px hoch, Einrückung 14 px je Tiefe, Meta rechts in Mono (Zeit, Anzahl).
Aktive Zeile = 3-px-Mint-Kante + `#ffffff0a`; Sektionsheader sind Mono-Eyebrows
mit `//`, Zähler rechts in Faint. Der Explorer sitzt als dritte Sektion im selben
Scroll statt am unteren Rand.

**Bottom-Bar** — 56 px + Safe-Area, fünf gleich breite Ziele, Glyph über Mono-Label
(9 px, uppercase). Aktiv = Mint-Glyph + 24×2-px-Mint-Marke an der Oberkante; inaktiv
= Label-Grau. Das „Mehr"-Ziel öffnet ein Sheet mit den restlichen fünf Zielen;
kein Zwei-Ebenen-Zustand innerhalb der Bar.

**Stats-Panel** — eine Platte mit zwei Gruppen: SYSTEM (CPU, RAM, GPU, je mit
Balken) und SESSION (Tokens, Kosten, Context). Jede Zeile 44 px: Mono-Label links,
tabellarischer Wert rechts (`tnum`), Einheit in der Zeile, Hairline als Trenner.
Desktop öffnet es als Popover am Status-Chip, Handy als Bottom-Sheet; identische
Zeilen, nur der Rahmen wechselt.

**Sheet / Drawer / Popover** — dieselbe Platten-Grammatik: Radius 0, Hairline
`#ffffff14`/`#ffffff29`, Surface `#1a1a1a`, Scrim `#000` 55 %. Sheet von unten mit
Grabber (36×3 px) und Mono-Titel; Drawer von links, 280–300 px; Popover mit
Corner-Ticks und optionalem Pfeil am Chip. Alle drei schließen per `Esc`, Backdrop
und denselben Fokus-Rückgabepfad.

## Zustände

- **Aktiv**: 3-px-Mint-Kante + `#ffffff0a`-Fläche + Mint-Glyph; in der Bottom-Bar
  zusätzlich die 24-px-Mint-Marke oben. Nie Fettschrift als einziges Signal.
- **Hover**: Fläche `#ffffff08` (kein Lift, kein Schatten); Glyph wechselt von
  Label-Grau auf `#ededed`. Tooltip in der Rail erst nach 400 ms.
- **Fokus (Tastatur)**: `focus_ring` — 1 px weiße Kontur mit 2 px Offset
  (`rect` 2 px außerhalb der Fläche), kein Glow. Reihenfolge folgt der DOM-Ordnung;
  `Esc` schließt das oberste Overlay und gibt den Fokus an den Auslöser zurück.
- **Leer**: Mono-Eyebrow `// LEER //` plus ein Satz Erklärung und, wo sinnvoll, ein
  Mint-Textknopf („Projekt anlegen"). Keine Illustration, keine zentrierte Box.
- **Ladend**: Zeilen als Skeleton-Flächen `#ffffff08` ohne Shimmer; im Header
  ersetzt ein Mono-Punkt „// LÄDT //" den Status-Chip, die Aktionen bleiben aktiv.
- **Fehler**: Hairline in `#ff6b6b` (nur hier erlaubt), Mono-Zeile mit Ursache und
  ein „Erneut versuchen"-Textknopf; der Rest der Fläche bleibt bedienbar.
- **Leer/Ladend/Fehler** werden hier beschrieben, nicht als eigene Screens gemockt.

## Entscheidungen A–F

Aus [`gen/DECISIONS.md`](gen/DECISIONS.md); die Mockups setzen die ★-Empfehlung um,
V1 zeigt die Alternativen.

| # | Frage | Empfehlung | Tradeoff |
|---|---|---|---|
| A | Handy-Navigation (≤ 640) | Bottom-Bar, 5 Ziele + „Mehr"-Sheet | kostet 56 px Höhe; 5 Ziele reichen nicht für alle 8 Rail-Ziele → „Mehr" |
| B | Header-Aktionen | max. 2 primär inline, Rest im „⋯"-Popover | ein Tap mehr für seltene Aktionen (FULL HISTORY, TITLE, BRANCHES, TERMINAL, SYSTEM) |
| C | Rail | 48 px + Tooltips, aktive 3-px-Mint-Kante | Icons brauchen Hover-Fokus; auf Touch entfällt die Rail |
| D | Sidebar-Struktur | ein Scroll mit Sticky-Headern (Bots/Projects/Explorer) | weniger Kontext bei sehr langem Scroll |
| E | Stats | Chip + Popover (Desktop) / Sheet (Handy) | ein Tap mehr zu den Details |
| F | Portrait/Vertikal | Sidebar als Overlay, Rail bleibt fix | Sidebar okkludiert kurz den Chat |

## Abnahme-Checkliste

- [ ] **390×844**: kein horizontaler Scroll; jedes Ziel in ≤ 2 Taps; Touch-Ziele
      ≥ 44 px; Stats lesbar; Titel einzeilig (Ellipsis erlaubt, kein Abschneiden).
- [ ] **1080×1920**: Chat ≥ 60 % der Breite (≥ 648 px); Header einzeilig; Sidebar
      per Toggle als Overlay.
- [ ] **1440×900**: Header einzeilig; Aktionen gruppiert; keine 1015-px-Zeile.
- [ ] **Tastatur/Fokus**: `focus_ring` sichtbar, Tab-Reihenfolge logisch, `Esc`
      schließt Overlay und stellt den Fokus wieder her.
- [ ] **Backdrop**: Klick auf den Scrim schließt Sheet/Drawer/Popover.
- [ ] **Safe-Area**: Bottom-Bar und Composer respektieren `env(safe-area-inset-bottom)`.
- [ ] **Light + Dark**: beide Paletten geprüft (Light-Mock `chat-desktop-light.svg`),
      Hairlines und Mint in beiden lesbar.

## Dateien

| ID | Datei | Fläche | Größe |
|---|---|---|---|
| D1 | `chat-desktop.svg` | Chat: Rail + Sidebar + Header (Dark) | 1440×900 |
| D2 | `projects-desktop.svg` | Projects: Header-Slots + Sidebar | 1440×900 |
| D3 | `session-menu-desktop.svg` | Session-Aktionen-Menü offen | 1440×900 |
| D4 | `status-desktop.svg` | Status-/Stats-Panel offen | 1440×900 |
| D5 | `sidebar-collapsed-desktop.svg` | Sidebar eingeklappt (nur Rail) | 1440×900 |
| — | `chat-desktop-light.svg` | D1 in Light | 1440×900 |
| M1 | `chat-mobile-nav.svg` | Chat mit kompaktem Header + Bottom-Bar | 390×844 |
| M2 | `mobile-nav-open.svg` | Handy-Navigation offen (Bottom-Bar + Alternative) | 390×844 |
| M3 | `status-sheet-mobile.svg` | Status-Sheet am Handy | 390×844 |
| M4 | `sidebar-drawer-mobile.svg` | Sidebar/Drawer mit Explorer | 390×844 |
| P1 | `portrait-overlay.svg` | Portrait/Vertikal: Sidebar als Overlay | 1080×1920 |
| V1 | `variants.svg` | Varianten-Board A–F | frei |

Dazu: `png/*@2x.png` (Renditions via `gen/render-png.sh`), `index.html`
(Übersicht), `gen/*.py` (Generatoren, `gen/svgkit.py` als gemeinsame Basis).
