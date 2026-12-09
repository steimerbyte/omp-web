# Decision-Matrix — Navigation-Redesign (Entscheidungen A–F für den Owner)

Jede Entscheidung hat eine Empfehlung (★) und eine Tradeoff-Begründung.
Der Owner entscheidet; die Mockups (V1) zeigen jede Variante nebeneinander.

## A — Handy-Navigation (≤640 px)

| Variante | Beschreibung | Tradeoff |
|---|---|---|
| ★ **Bottom-Bar** | 5 Ziele + „Mehr" unten, Daumen-Nähe, iOS/Android-vertraut | kostet 56 px Höhe; 5 Ziele reichen nicht für alle 8 Rail-Ziele → „Mehr" öffnet Sheet |
| Schubfach | Rail als senkrechte Zeile im Drawer (wie heute, nur senkrecht) | ein Tap mehr zu jedem Ziel; Drawer okkludiert den Chat |
| Rail im Drawer | Rail bleibt horizontal, wie heute | das aktuelle Problem (waagerecht, unbeschriftet) bleibt |

**Empfehlung: Bottom-Bar.** 5 Ziele: Chat, Projects, Kalender, Bots, Mehr.
„Mehr" = Sheet mit den restlichen (Scheduled, Skills, Newsletters, Stats, Settings).
Touch-Ziele 56×56 px (≥44), Safe-Area-Insets unten.

## B — Header-Aktionen

| Variante | Beschreibung | Tradeoff |
|---|---|---|
| ★ **„⋯"-Menü** | max. 2 primäre Aktionen inline, Rest im „⋯" | ein Tap mehr für seltene Aktionen |
| Alle inline | wie heute (FULL HISTORY … SYSTEM) | 1015-px-Zeile, scrollt, unübersichtlich |
| Command-Palette (⌘K) + „⋯" | alle Aktionen über Palette | Learning-Curve; auf dem Handy ohne Tastatur |

**Empfehlung: „⋯"-Menü.** Primär: Send/Abort + Modell. Sekundär (FULL HISTORY,
GENERATE TITLE, BRANCHES, TERMINAL, SYSTEM) im „⋯"-Popover. Desktop: ⌘K als
zusätzlicher Shortcut, nicht als einziger Weg.

## C — Rail

| Variante | Beschreibung | Tradeoff |
|---|---|---|
| ★ **48 px + Tooltips** (Desktop), Labels auf Touch | wie heute, aber Tooltips + aktiver Zustand | Icons brauchen Hover-Fokus |
| 72 px mit Labels | Labels sichtbar | frisst 24 px mehr Breite |
| Ein-/ausklappbar | 48 ↔ 72 px toggle | Zusatz-Zustand, mehr Code |

**Empfehlung: 48 px + Tooltips.** Aktive Position = 3 px Mint-Kante +
`#ffffff0a`-Fläche (wie Openscale-DESIGN.md Punkt 11). Auf Touch (≤640)
verschwindet der Rail (→ Entscheidung A).

## D — Sidebar-Struktur

| Variante | Beschreibung | Tradeoff |
|---|---|---|
| ★ **Ein Scroll mit Sticky-Headern** | BOTS/PROJECTS/EXPLORER in einer Scrollfläche, Header kleben beim Scrollen | weniger Kontext bei langem Scroll |
| Tabs | drei Tabs oben | ein Tap mehr pro Bereich; Tabs okkupieren Höhe |
| Accordion | Bereiche auf-/zuklappbar | Zustands-Matrix (3 bits), unübersichtlich bei 3+ offenen |

**Empfehlung: Ein Scroll mit Sticky-Headern.** Ein Kopf (Workspace + globale
Suche über Projects + Sessions + Files), darunter die drei Sektionen mit
gleichen Mono-Headern; aktive Zeile mit Mint-Kante.

## E — Stats

| Variante | Beschreibung | Tradeoff |
|---|---|---|
| ★ **Chip + Popover/Sheet** | kompakter Status-Chip in der Header-Rechts-Ecke → Popover (Desktop) / Sheet (Handy) | ein Tap mehr zu den Details |
| Sidebar-Fuß | Stats als feste Sektion unten in der Sidebar |/sidebar ist auf dem Handy ein Overlay |
| Eigene Seite | Stats als eigener View | ein Tap mehr; verliert den Live-Kontext |

**Empfehlung: Chip + Popover/Sheet.** Ein „Status"-Panel mit zwei Gruppen
(SYSTEM: CPU/RAM/GPU; SESSION: Tokens, Kosten, Context), 44-px-Zeilen,
Einheiten tabellarisch. Desktop: Popover am Chip. Handy: Sheet vom Chip.

## F — Portrait/Vertikal (1080×1920)

| Variante | Beschreibung | Tradeoff |
|---|---|---|
| ★ **Sidebar als Overlay** | Rail bleibt (48 px), Sidebar überlagert den Chat mit Toggle | Sidebar okkludiert kurz den Chat |
| Push | Sidebar schiebt den Chat zur Seite | bei 1080 px Breite bleibt zu wenig Chat |
| Zwei Spalten | Rail + Sidebar fix, Chat schmal | 48 + 300 = 348 px fix, Chat < 700 px |

**Empfehlung: Sidebar als Overlay.** Bei 1080×1920: Rail 48 px fix, Sidebar
als Overlay (300 px) mit Toggle im Header; Chat behält ≥ 60 % der Breite
(≥ 648 px). Header einzeilig, keine horizontale Scroll.

## Zusammenfassung der Empfehlung

| # | Entscheidung | Empfehlung |
|---|---|---|
| A | Handy-Navigation | Bottom-Bar (5 + Mehr) |
| B | Header-Aktionen | „⋯"-Menü |
| C | Rail | 48 px + Tooltips |
| D | Sidebar-Struktur | Ein Scroll mit Sticky-Headern |
| E | Stats | Chip + Popover/Sheet |
| F | Portrait/Vertikal | Sidebar als Overlay |