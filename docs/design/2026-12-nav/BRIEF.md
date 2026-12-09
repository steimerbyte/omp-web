# Brief: Navigation-Redesign — Topleiste, beide Seitenleisten, Stats-Menü

Owner-Auftrag (2026-12-09, wörtlich): "Bitte beginne nun mit der Instruktion für das Redesign der
gesamten Topleiste und beiden Seitenleisten. Die sind unübersichtlich, vor allem auf dem Handy und
vertikalen Screens. Bitte überarbeite auch das Spots Menü. Rendere wie immer mock ups und lass mich
entscheiden."

"Spots Menü" ist als **Stats-/Status-Menü** zu lesen: das Popover des `SystemStatsBadge`
(CPU/RAM/GPU) plus die Session-Werte (Tokens, Kosten, Context). Falls der Owner etwas anderes meint,
wird das nach der Präsentation korrigiert; die Topleiste wird ohnehin komplett neu gemockt.

## Ist-Zustand (gemessen, nicht geschätzt)

- **Topleiste** `components/AppShell.tsx` ~1506–1990: eine Flex-Zeile mit `overflow-x: auto`,
  Höhe 48 px (Desktop) / 44 px (Mobil), `topbar-scroll`, Fade-Kanten, 36 px Clearance am Ende.
  Der Code nennt die Messung selbst: **656 px Inhalt bei 390 px**, **1015 px Inhalt bei 508 px**
  Chatbreite — auf dem Handy und im schmalen Chatbereich scrollt die Leiste waagerecht.
  Inhalt: Menü-Knopf (nur mobil), System-Stats (mobil `order: -1`), Titel + cwd (abgeschnitten),
  Theme, Sprache, Uhr (History), FULL HISTORY, GENERATE TITLE, BRANCHES, TERMINAL, SYSTEM,
  Session-Stats (Tokens/Cost/Context, nur Desktop), 4 Top-Panels (`branches|system|session|language`).
- **Rail** `components/AppRail.tsx`: 48 px, Buttons 36×36 px (unter 44 px Touch-Ziel), Ziele:
  Neu, Projects, Kalender, Scheduled, Skills, Newsletters, Stats (nur Admin), Settings, Toggle.
  Ab ≤640 px liegt dieselbe Komponente als **waagerechte 44-px-Zeile** im 280-px-Schubfach
  (`app-rail--drawer`, `globals.css` 1725–1755).
- **Sidebar** `components/SessionSidebar.tsx`: 300 px, resizable; drei unabhängige Blöcke —
  BOTS, PROJECTS (Suche + Session-Baum), EXPLORER (collapsible unten). Auf dem Telefon fix
  280 px / max 85vw mit Backdrop und eigenem `z-index` (`globals.css` ~1930).
- **Breakpoints**: 640 / 480 / 380 px. Kein Zwischenmodell für 641–959 px; dort stehen 48 + 300 px
  Sidebar neben dem Chat.
- **Vertikal**: bei 1080×1920 (rotiert) bleiben 732 px Chatbreite — die 1015-px-Topleiste scrollt
  auch dort. Genau das ist der gemeldete Schmerz.
- Referenz-Screenshots (Ist): `docs/design/2026-12-openscale/shots/chat-transcript-dark-desktop.png`,
  `chat-transcript-dark-mobile.png`, `e2e-app-desktop.png`, `explorer-01-tree.png`.

## Probleme

1. Drei Navigationssysteme (Topleiste, Rail, Sidebar) beantworten dieselbe Frage „wo bin ich" —
   keine Fläche hat eine eindeutige Aufgabe.
2. Handy: Topleiste scrollt waagerecht, die Werkzeuge liegen außerhalb des Sichtbereichs, der
   Titel wird abgeschnitten, der Stats-Block konkurriert mit Menü und Titel.
3. Handy: die Rail ist als **waagerechte Icon-Zeile** im Schubfach gezeichnet, obwohl sie senkrecht
   gemeint ist; acht gleichrangige, unbeschriftete Icons.
4. Vertikal/Schmal: 48 + 300 px fressen ein Drittel der Breite; Sidebar, Rail und Header bilden
   drei konkurrierende Rahmen, die Topleiste passt nicht in den Chatbereich.
5. Sidebar: drei gestapelte Bereiche ohne gemeinsamen Kopf, ohne „wo bin ich"; Suche nur für
   Projects; der Explorer sitzt unten und ist auf dem Handy kaum erreichbar.
6. Stats: CPU/RAM/GPU-Popover und Session-Stats (Tokens/Cost/Context) sind getrennt; auf dem Handy
   fehlt der Platz für beides.
7. Fünf dauerhaft sichtbare Textknöpfe (FULL HISTORY … SYSTEM), obwohl sie selten gebraucht werden.

## Zielbild

- **Ein Navigationsmodell pro Größe, jede Fläche mit genau einer Aufgabe.**
  - ≥960 px: Rail = globale Ziele; Sidebar = Arbeitsbereich (Bots, Projects, Explorer); Header =
    Kontext (Titel/Breadcrumb) + Aktionen + Status. Drei Ebenen, klar getrennt.
  - 641–959 px (Tablet/Portrait): Rail bleibt; Sidebar wird **Overlay** mit Toggle; Header bleibt
    einzeilig, ohne Scroll.
  - ≤640 px (Handy): **eine** Navigation — Entscheidung A (Bottom-Bar empfohlen, Alternative
    Schubfach). Header 44 px: Zurück/Kontext + Titel + „⋯"; alle Session-Werkzeuge im „⋯"-Menü;
    Stats als kompakter Chip → Sheet.
- **Header-Slots** (auf allen Views gleich): links Kontext/Back, Mitte Titel/Breadcrumb (eine
  Zeile, Ellipsis), rechts max. 2 primäre Aktionen + „⋯", Status-Chip an fester Position.
  **Keine horizontale Scroll-Zone mehr.**
- **Sidebar**: ein Kopf (Workspace/Bot + globale Suche), darunter Sektionen mit gleichen Headern
  (Bots, Projects, Explorer); aktive Zeile mit Mint-Kante; Suche über Projects + Sessions + Files.
- **Stats**: ein „Status"-Panel mit zwei Gruppen (System: CPU/RAM/GPU; Session: Tokens, Kosten,
  Context), Einheiten und 44-px-Zeilen — Popover am Desktop, Sheet am Handy.
- **OpenScale-Grammatik bleibt**: Hairlines, Radius 0, Mono-Eyebrows mit `//`, Mint als einziger
  Akzent, Dark + Light. Tokens aus `DESIGN.md` / `app/globals.css`; keine neuen Farben.

## Deliverables

`docs/design/2026-12-nav/` — handgecodete SVGs, `png/*@2x.png`, `index.html`, `NAV-DESIGN.md`:

| ID | Fläche | Größe |
|----|--------|-------|
| D1 | Chat: Rail + Sidebar + Header (Dark) | 1440×900 |
| D2 | Projects: Header-Slots + Sidebar | 1440×900 |
| D3 | Session-Aktionen-Menü offen (ersetzt FULL HISTORY … SYSTEM) | 1440×900 |
| D4 | Status-/Stats-Panel offen | 1440×900 |
| D5 | Sidebar eingeklappt (nur Rail) | 1440×900 |
| M1 | Chat mit kompaktem Header | 390×844 |
| M2 | Handy-Navigation offen (gewähltes Modell + Alternative) | 390×844 |
| M3 | Status-Sheet am Handy | 390×844 |
| M4 | Sidebar/Drawer mit Explorer am Handy | 390×844 |
| P1 | Portrait/Vertikal: Sidebar als Overlay | 1080×1920 |
| V1 | Varianten-Board für die Entscheidungen A–F | frei |

Zusätzlich: Light-Variante von D1 oder M1; Zustände (aktiv/hover/fokus, leer, Ladend, Fehler) in
`NAV-DESIGN.md` beschreiben, nicht als eigene Screens.

## Entscheidungen für den Owner (je mit Empfehlung)

- **A Handy-Navigation**: Bottom-Bar mit 5 Zielen + „Mehr" (empf.) / ein Schubfach / Rail im Drawer.
- **B Header-Aktionen**: „⋯"-Menü (empf.) / alle inline / Command-Palette (⌘K) + „⋯".
- **C Rail**: 48-px-Icons + Tooltips (empf. Desktop) und Labels auf Touch / 72 px mit Labels / ein-/ausklappbar.
- **D Sidebar-Struktur**: ein Scroll mit Sticky-Headern (empf.) / Tabs / Accordion.
- **E Stats**: Chip + Popover/Sheet (empf.) / Sidebar-Fuß / eigene Seite.
- **F Portrait/Vertikal**: Sidebar als Overlay (empf.) / Push / zwei Spalten.

## Abnahme

- 390×844: kein horizontaler Scroll; jedes Ziel in ≤2 Taps erreichbar; Touch-Ziele ≥44 px;
  Stats lesbar; Titel nicht abgeschnitten (Ellipsis erlaubt, aber nur eine Zeile).
- 1080×1920: Chat ≥60 % der Breite; Header einzeilig; Sidebar per Toggle.
- 1440×900: Header einzeilig; Aktionen gruppiert; keine 1015-px-Zeile.
- Tastatur/Fokus, `Esc`, Backdrop, Safe-Area-Insets; Light + Dark.

## Nicht in Scope

App-Logik, Datenmodelle, neue Features; **kein App-Code in dieser Phase** — nur
`docs/design/2026-12-nav/`. Keine Änderungen an `DESIGN.md` der Openscale-Phase.
