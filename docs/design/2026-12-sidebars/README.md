# Designpaket: Redesign der beiden linken Seitenleisten (AppRail + SessionSidebar)

Stand: **2026-12-18** · Phase: **Design + Umsetzungsstand C** (Umsetzung im Arbeitsbaum, kein Commit/Push/Deploy) ·
Gegenstand: Redesign der beiden linken Seitenleisten von omp-web (Item 74) ·
Verbindliche Richtung: **C „Werkhalle“** (Owner-Entscheidung 2026-12-18, `DECISIONS.md` O1) ·
Verbindliche Spezifikation: [`DESIGN.md`](DESIGN.md) · Entscheidungen: [`DECISIONS.md`](DECISIONS.md) ·
Umsetzungs-Evidenz: [`evidence-c/README.md`](evidence-c/README.md)

Die Richtungen **A „Leitstand“** und **B „Ein Blatt“** sind **historische Vergleichsrichtungen (nicht umgesetzt)**; ihre Screens, Shots und Mock-Regler bleiben als Vergleichsbestand erhalten.
Verbindlich für die Umsetzung ist ausschließlich Richtung **C „Werkhalle“** (Label-Rail 72 px +
Sidebar 320 px, Split-Pane Sitzungen/Explorer, Suchpalette).

Dieses README ist die Karte des Pakets: was wo liegt, in welcher Reihenfolge man es liest, wie die
interaktive Preview zu bedienen ist, welche 21 SVG-Screens es gibt (davon **5 C-Motive**) und wie
A/B/C verglichen werden. Alle Dateien sind offline nutzbar (relative Links, keine externen URLs).

---

## 1. Dateikarte

| Pfad | Art | Stand | Inhalt |
|---|---|---|---|
| [`BRIEF.md`](BRIEF.md) | Markdown | vorhanden | Auftrag, Anforderungen 1–15, Viewports, Akzeptanzkriterien, Constraints, Owner-Nachtrag |
| [`AUDIT.md`](AUDIT.md) | Markdown | vorhanden | Ist-Analyse der Seitenleisten mit Datei-/Zeilenbelegen (Breiten, Zeilen, Breakpoints, Zustände, A11y) |
| [`INVENTORY.md`](INVENTORY.md) | Markdown | vorhanden | Inventar aller Ziele, Aktionen, Menüs, Zustände, i18n-Keys und Datenquellen |
| [`DECISIONS.md`](DECISIONS.md) | Markdown | **aktualisiert auf C** | O1–O8 (C bestätigt, Owner 2026-12-18), D1–D15 (C), Abweichungen A1–A18 mit C-Auflösung + A19–A30 neu; A/B als historische Vergleichsrichtung markiert |
| [`DESIGN.md`](DESIGN.md) | Markdown | **aktualisiert auf C** | 12 nummerierte Abschnitte: Zielbild, Layout/Breakpoints, Rail 72, Sidebar 320 + Palette + Split-Pane, Explorer/Footer, Zustände/Interaktionen, Overlay/Drawer/Mobil, visuelle Sprache/Tokens/Motion, A11y/i18n, selbst berechnete WCAG-Kontraste, Code-Mapping, Grenzen/Abnahme |
| [`ROADMAP.md`](ROADMAP.md) | Markdown | **aktualisiert auf C** | Titel „Umsetzung Richtung C ‚Werkhalle‘“: Annahmen, Slices S0–S9 auf C-Dateien, Testtabelle, Gates, Akzeptanzmatrix A1–A15 (C), Rollback, Nicht-Ziele, Risiken |
| [`README.md`](README.md) | Markdown | **aktualisiert auf C** | Diese Datei: Dateikarte, Leseordnung, Query-Parameter, 21 SVG-Screens inkl. 5 C-SVGs, A/B/C-Vergleich, Shots |
| [`index.html`](index.html) | HTML | vorhanden | Galerie aller 21 SVGs mit Links zu Markdown, Preview, PNGs |
| `svg/` | Ordner | 21 Dateien | 20 Viewport-Screens (A/B/C, Dark/Light, Sonderzustände) + `variant-board.svg`; **C:** `c-1440x900`, `c-1024x768`, `c-1080x1920`, `c-390x844`, `c-light-1440x900` |
| `png/` | Ordner | 21 Dateien | dieselben 21 Motive als `@2x`-PNGs (Dateiname + `@2x.png`), inkl. der 5 `c-*@2x.png` |
| `gen/` | Ordner | vorhanden | Generatoren `_workbench.py` (`compose_c:1282`, `rail_c:1117`, `sidebar_c:980`, `splitter:969`), `direction_a.py` (historisch), `direction_b.py` (historisch), `direction_c.py` (5 C-Screens, `1-19`), `variant_board.py`, `svgkit.py`, `render-png.sh` |
| `fonts/` | Ordner | vorhanden | lokale Schriften für die Galerie (WOFF2, keine externen Requests) |
| `preview/` | Ordner | vorhanden | interaktive Offline-Preview: `index.html`, `mock.html`, `mock.css`, `mock.js`, `README.md`, `fonts/` |
| **`preview/shots/`** | **Ordner** | **Teil der Lieferung** | **41 Referenz-Screenshots (40 Mock + 1 Galerie) als 1×-PNG + [`preview/shots/README.md`](preview/shots/README.md) mit Bytes/Metriken pro Shot** (A/B/C inkl. C-Shots) |
| [`EVIDENCE.md`](EVIDENCE.md) | Markdown | **vorhanden (Lead; fortgeschrieben)** | Evidenz-/Abnahmeprotokoll (Design-/Mock-Bestand + Abschnitt „Umsetzungs-Evidenz C (2026-12-18)“ mit Messwerten, Gates, Lücken) |
| [`evidence-c/`](evidence-c/README.md) | Ordner | **vorhanden (S9)** | Produktions-Evidenz C: **13 PNG-Screenshots** (9 Lauf 2, 4 Lauf 1) + [`measure-run2.json`](evidence-c/measure-run2.json) + [`evidence-c/README.md`](evidence-c/README.md) (Messwerte, Checks, Lücken, Reproduktion, Gates) |

Hinweis: `EVIDENCE.md` liegt als Abnahmeprotokoll der Designphase vor und wurde um die
Umsetzungs-Evidenz C ergänzt; `preview/shots/` (41 Referenzshots + README) und `preview/README.md`
sind Teil der Lieferung. Die Produktions-Evidenz der Umsetzung (S9) liegt in `evidence-c/README.md`
mit 13 PNGs (9 aus Lauf 2, 4 aus Lauf 1) und `measure-run2.json`; das Build-Gate ist Exit 0
(123 s, vorbestehende Warnung), offene Evidenz-Lücken sind dort dokumentiert.

---

## 2. Leseordnung

1. **Auftrag verstehen:** `BRIEF.md` (besonders §3 Anforderungen, §5/§6 Viewports & Empfehlung, §7
   Akzeptanzkriterien, §9 Owner-Nachtrag).
2. **Ist-Zustand:** `AUDIT.md` (Belege mit `Pfad:Zeile`) und `INVENTORY.md` (was erhalten bleiben muss).
3. **Entscheidungen:** `DECISIONS.md` – zuerst O1–O8 (**entschieden/bestätigt: C**, Owner
   2026-12-18), dann D1–D15 (C), zuletzt Abweichungen A1–A18 (C-Auflösung) und A19–A30 (neu).
   A/B erscheinen dort nur als historische Vergleichsrichtung (nicht umgesetzt).
4. **Spezifikation:** `DESIGN.md` – Abschnitte 1–12 in Reihenfolge; Kontrastregeln in §10.3,
   Zustände in §6, Palette in §4, Splitter/Explorer in §5 und Mapping in §11 sind für die Umsetzung verbindlich.
5. **Umsetzung:** `ROADMAP.md` – Slices S0–S9 auf C-Dateien, Testanpassungen, Gates,
   Akzeptanzmatrix A1–A15, Rollback auf C.
6. **Anschauen:** `index.html` (Galerie) bzw. `preview/index.html` (interaktiv) öffnen; für C
   `preview/mock.html?dir=c&theme=dark&state=default&embed=1`; danach `preview/shots/` und
   `preview/shots/README.md` prüfen.
7. **Abnahme:** `EVIDENCE.md` gegen `ROADMAP.md` §6 und `DESIGN.md` §12; die Produktions-Evidenz
   liegt unter `evidence-c/` (`evidence-c/README.md`, 13 PNGs, `measure-run2.json`).

---

## 3. Query-Parameter der Preview

`preview/mock.html` ist vollständig per `file://` nutzbar; keine externen Requests, keine
Build-Abhängigkeit. Die Galerie `preview/index.html` lädt das Mock in einem exakt viewportgroßen
`<iframe>` (Parameter `embed=1`).

| Parameter | Werte | Default | Bedeutung |
|---|---|---|---|
| `dir` | `a` \| `b` \| `c` | `a` (Mock-Default, historisch) | Layout-Variante der Preview; **verbindlich für das Produkt ist `c` (C „Werkhalle“)**, `a`/`b` sind historische Vergleichsstände |
| `theme` | `dark` \| `light` | `dark` | App-Theme; Light = echtes Noctalia-light der App (`#dcddea`, `#cfd2e4`, `#5058b1`), Dark = OpenScale-Dark (`#08090b`, `#121212`, Mint `#34e3a0`) |
| `state` | 14 Werte (unten) | `default` | Daten-/Sichtbarkeitszustand des Mocks |
| `embed` | `1` | – | Setzt `data-embed="1"` am `<html>`; die Galerie nutzt das immer |

**Zustände (`state=`):** `default`, `overlay-closed`, `collapsed`, `row-states`, `search-hits`,
`search-empty`, `empty`, `loading`, `error`, `explorer-open`, `files-tab`, `long-list`, `tooltip`,
`resize-handle` (`preview/mock.js:115`; Wirkung je State: `preview/README.md`).

**C-Wirkung der Zustände** (`preview/mock.js:663-725`, `preview/README.md`):

- `default`: C Split-Pane sichtbar (Sitzungen oben, Explorer unten, Splitter), Explorer immer
  offen, Palette zu; 1080×1920 Overlay offen; 390×844 Drawer unter der 44-px-Topbar offen.
- `search-hits`: C-Palette offen mit Fokus im Eingabefeld, Suche „review“ (Bots, Projekte,
  Sitzungen, Inhalte mit `<mark>`-Snippets; Mock-Datenbestand).
- `search-empty`: C-Palette offen, Suche „quasar“ → „Keine Treffer“-Block.
- `explorer-open`: C Splitter auf 50/50; C mobil Tab `Dateien`.
- `files-tab`: C mobil Tab `Dateien`; auf Desktop-C ohne Wirkung.
- `tooltip`: C Workspace-Menü (`wsMenuC`) sichtbar.
- `resize-handle`: C Splitter-Tooltip zusätzlich sichtbar.

**Beispiele (C):**

- Einzelansicht C, Dark, Standard: `preview/mock.html?dir=c&theme=dark&state=default&embed=1`
- Einzelansicht C, Light, Long-List: `preview/mock.html?dir=c&theme=light&state=long-list&embed=1`
- C-Suche mit Treffern: `preview/mock.html?dir=c&state=search-hits&embed=1`
- C mobil Dateien-Tab: `preview/mock.html?dir=c&state=files-tab&embed=1`
- Galerie: `preview/index.html`

**Interaktiv ohne State (C):** Rail-Klicks, Toggle (letztes Rail-Ziel), „Neu“-Platte,
Workspace-Name öffnet das Projektmenü (`wsMenuC`), Suchbutton öffnet die Palette (`⌘K`/`Ctrl+K`,
Esc, Außenklick, Esc-Knopf), Bots-/Projektzeilen auf-/zuklappen, Sitzung wählen, C-Splitter
ziehen (Doppelklick = 64 %, ↑/↓ ±4 %), C-Tabs `Chats | Dateien` mobil, Schließen-Button `×` im
Overlay/Drawer (Fokusfalle, Esc, Backdrop), Breiten-Griffe der Sidebar (Doppelklick = Default,
Pfeiltasten ±16 px), Theme-Umschalter, mobiles 3×3-Nav-Grid.

**Mock-Grenze:** Bestandszustände (Menüs, Inline-Rename, Delete-Bestätigung, Worktree
dirty/force, Bots-Dialoge, Explorer-Fenster, Update-Indikator) sind im Mock nicht interaktiv
nachgebildet; sie bleiben im Produkt erhalten (`DESIGN.md` §6.2/§11.2, `ROADMAP.md` §1). Der
Update-Streifen (32 px über dem Running-Footer) ist im Mock nicht dargestellt; die C-Palette
sucht im Mock nur über den Mock-Datenbestand statt über die bestehende Inhalts-Suche
(`useSessionContentSearch`).

---

## 4. 21 SVG-Screens

Alle 21 Dateien liegen in `svg/` und haben ein `@2x`-Pendant in `png/` (gleicher Basisname +
`@2x.png`). Viewports: **1440×900**, **1024×768**, **1080×1920**, **390×844**.
Dark = OpenScale-Dark (Default), Light = Noctalia-light.

**Die 5 verbindlichen C-Motive:** `c-1440x900.svg`, `c-1024x768.svg`, `c-1080x1920.svg`,
`c-390x844.svg`, `c-light-1440x900.svg` (erzeugt von `gen/direction_c.py:1-19` über
`compose_c` in `gen/_workbench.py:1282`). Die C-SVGs zeigen den historischen Mock-Stand mit
**Uppercase-Rail-Labels** und den Generator-Beschriftungen „OPTIONEN“/„SIDEBAR“; verbindlich ist
die Title-Case-Fassung aus `preview/mock.html:128-191`/D15 (Abweichung A19). Der Generator zeichnet
den Splitter 4 px und 36 % Explorer (`gen/_workbench.py:969-1024`); verbindlich sind 5 px und
64/36 (A23).

| # | Datei (`svg/…`) | Richtung | Viewport | Theme | Variante / Zustand |
|---:|---|---|---|---|---|
| 1 | `a-1440x900.svg` | A (historisch, nicht umgesetzt) | 1440×900 | Dark | Default: Rail 56 + Sidebar 288 (hist.), Explorer zu |
| 2 | `a-1024x768.svg` | A (historisch, nicht umgesetzt) | 1024×768 | Dark | Fixe Spalte (≥1024 quer), Chat 680 px |
| 3 | `a-1080x1920.svg` | A (historisch, nicht umgesetzt) | 1080×1920 | Dark | Portrait-Overlay 320 ab `left:56`, initial offen |
| 4 | `a-390x844.svg` | A (historisch, nicht umgesetzt) | 390×844 | Dark | Mobil: Drawer `min(340, 88vw)`, kein Rail |
| 5 | `a-collapsed-1440x900.svg` | A (historisch, nicht umgesetzt) | 1440×900 | Dark | Eingeklappt: nur Rail 56 |
| 6 | `a-explorer-open-1440x900.svg` | A (historisch, nicht umgesetzt) | 1440×900 | Dark | Explorer-Pane offen (unten, 38 %) |
| 7 | `a-light-1440x900.svg` | A (historisch, nicht umgesetzt) | 1440×900 | Light | Default Light |
| 8 | `a-light-1024x768.svg` | A (historisch, nicht umgesetzt) | 1024×768 | Light | Fixe Spalte Light |
| 9 | `a-light-1080x1920.svg` | A (historisch, nicht umgesetzt) | 1080×1920 | Light | Portrait-Overlay Light |
| 10 | `a-light-390x844.svg` | A (historisch, nicht umgesetzt) | 390×844 | Light | Mobiler Drawer Light |
| 11 | `b-1440x900.svg` | B (historisch, nicht umgesetzt) | 1440×900 | Dark | Default: eine Spalte 296, Tabs Chats/Dateien |
| 12 | `b-1024x768.svg` | B (historisch, nicht umgesetzt) | 1024×768 | Dark | Fixe Spalte 296 |
| 13 | `b-1080x1920.svg` | B (historisch, nicht umgesetzt) | 1080×1920 | Dark | Overlay 320 |
| 14 | `b-390x844.svg` | B (historisch, nicht umgesetzt) | 390×844 | Dark | Mobil: Drawer `min(340, 88vw)` |
| 15 | `b-light-1440x900.svg` | B (historisch, nicht umgesetzt) | 1440×900 | Light | Default Light |
| 16 | **`c-1440x900.svg`** | **C (verbindlich)** | 1440×900 | Dark | Default: Label-Rail 72 + Sidebar 320 + Split 64/36 |
| 17 | **`c-1024x768.svg`** | **C (verbindlich)** | 1024×768 | Dark | Fixe Spalte (≥1024 quer), Chat 632 px |
| 18 | **`c-1080x1920.svg`** | **C (verbindlich)** | 1080×1920 | Dark | Portrait-Overlay 320 ab `left:72`, initial offen |
| 19 | **`c-390x844.svg`** | **C (verbindlich)** | 390×844 | Dark | Mobil: Drawer unter 44-px-Topbar, Tabs `Chats \| Dateien`, kein Rail |
| 20 | **`c-light-1440x900.svg`** | **C (verbindlich)** | 1440×900 | Light | Default Light (Noctalia-light) |
| 21 | `variant-board.svg` | – | Board | Dark | Übersichtsboard A/B/C, Zustände, Instrument-Marks; Badge **5 GEÄNDERT** (A1 erledigt) |

Zusätzlich zu den 21 statischen Motiven gibt es **41 Referenzshots** in `preview/shots/` (40
Mock-Zustände über A/B/C/Viewports/Themes + `index-1440x900.png` der Galerie), exakt 1× in
Viewportgröße, gerendert mit Firefox 162 headless; Details/Bytes/Metriken in
[`preview/shots/README.md`](preview/shots/README.md). `png/` enthält dagegen die 21 `@2x`-Motive,
darunter die 5 C-Motive `c-1440x900@2x.png`, `c-1024x768@2x.png`, `c-1080x1920@2x.png`,
`c-390x844@2x.png`, `c-light-1440x900@2x.png`.

---

## 5. A/B/C-Vergleich

| Merkmal | **C „Werkhalle“ (verbindlich, Owner 2026-12-18)** | A „Leitstand“ (historische Vergleichsrichtung, nicht umgesetzt) | B „Ein Blatt“ (historische Vergleichsrichtung, nicht umgesetzt) |
|---|---|---|---|
| Grundidee | Label-Rail + breite Sidebar + Split-Pane + Suchpalette | Rail + Sidebar + Bottom-Explorer (hist., nicht umgesetzt) | Alles in einer Spalte mit Tabs `Chats \| Dateien` und Ansichten-Popover (hist., nicht umgesetzt) |
| Rail | **72 px** Label-Rail, π-Brand, sichtbare Labels (Title Case), 72×min. 64-px-Ziele | 56 px ikonisch (hist.), mobil entfällt sie | 0 px; eingeklappt 48-px-Streifen (hist.) |
| Sidebar Default / Min / Max | **320 / 260 / 460 px** | 288 / 240 / 420 px (historisch) | 296 / 248 / 440 px (historisch) |
| Suchmodell | **Suchbutton 36 px + Suchpalette** (`.palette`), `⌘K`/`Ctrl+K`, Esc, Außenklick | permanentes Feld 36 px (historisch) | permanentes Feld 36 px (historisch) |
| Explorer | **Split-Pane unten, immer offen**, Sessions 64 % / Explorer 36 % (min. je 160 px), 5-px-Splitter | unten angedockt, Default zu, 38 % (140–320 px) (historisch) | Tab `Dateien` (historisch) |
| Scrollmodell | **ein** eigener Scroll für Sitzungen/Bots/Projekte/Content-Treffer + eigener Explorer-Scroll | BOTS/PROJECTS/Archiv in einem Scroll, Bottom-Explorer eigener Scroll (hist.) | BOTS/PROJECTS in einem Scroll, Tabs für Dateien (hist.) |
| Mobil ≤ 640 | `MobileNavGrid` einzige Navigation, Drawer `min(340px,88vw)` unter 44-px-Topbar, kein Rail; **Tabs `Chats \| Dateien`** statt Split-Pane | dito ohne Tab-Zwang (historisch) | dito + Tabs (historisch) |
| Vorteile | sichtbare Labels, Palette mit Inhaltssuche, Explorer standardmäßig sichtbar, ein Sitzungs-Scroll | breite Chatfläche 1096 px bei 1440 (hist.) | schmalste Navigation (hist.) |
| Nachteile | 72 px + 320 px Sidebar kosten Chatfläche (1048 px bei 1440); Split verkleinert die Sitzungsliste | Rail ohne Labels braucht Tooltips (hist.) | Explorer/Suche hinter Tabs (hist.) |
| Statische SVGs / PNGs | **4 Dark + 1 Light = 5 C-Motive** (+ gemeinsames Board) | 6 Dark + 4 Light = 10 Motive (hist.) | 4 Dark + 1 Light = 5 (hist.) |
| Status | **verbindlich (O1, bestätigt)** | Vergleichsrichtung, nicht umgesetzt | Vergleichsrichtung, nicht umgesetzt |

---

## Umsetzungsstand C (2026-12-18)

Richtung C ist im Arbeitsbaum umgesetzt (uncommittet; kein Commit/Push/Deploy). Belege:
[`evidence-c/README.md`](evidence-c/README.md) (13 PNGs, 9 aus Lauf 2 + 4 aus Lauf 1;
[`measure-run2.json`](evidence-c/measure-run2.json)), [`EVIDENCE.md`](EVIDENCE.md) und
[`DESIGN.md`](DESIGN.md) §12.4. Festgehaltene Umsetzungsdetails:

- Palette-ARIA: Suchbutton `aria-haspopup="dialog"`, Container `#sidebar-search-palette`
  `role="search"`, Input `role="combobox"` (`aria-controls`/`aria-expanded`/`aria-activedescendant`),
  Liste `role="listbox"`, Optionen `role="option"`; keine `.p-kind`-Badges in der Produktion.
- Workspace-Menü als eigenes Portal `#ws-menu-c` (`zIndex: 300`); Esc schließt.
- Explorer-Kopf 32 px Desktop / 44 px mobil; Badge `5`/`0`/`…`/`—` über `ChangesSummary` und
  `onChangesSummaryChange` von `FileExplorer` an `SessionSidebar`.
- Mobile Tabs über `.c-panes[data-tab="chats"|"files"]` (kein globales `html[data-tab]`).
- Footer-Stack (Update 32 über Running 28) in `SessionSidebar` (`.sidebar-footer-stack`);
  `<OmpUpdateIndicator/>` nicht mehr in `AppShell`.
- `--duration-sidebar-instant: 0s` nur im CSS-Root (diskrete `visibility`-Übergangszeit);
  kein `--sidebar-w` in Produktion (Panel-Prozente 320/260/460).
- `BotsSection` behält die optionale `filter`-Prop; i18n-Kataloge `en`/`de`/`zh-CN` gepflegt.
- Neue Dateien: `components/SidebarSplitter.tsx`, `hooks/useSidebarMode.ts`, `lib/sidebar-open.ts`
  sowie Tests `AppShell.sidebar-mode`, `SessionSidebar.palette`, `SessionSidebar.split`,
  `SessionSidebar.tabs`, `useSidebarMode`, `sidebar-open`.
- Gates: Typecheck Exit 0 (7 s); Lint Exit 0 (0 Errors, 64 Warnings, 64 s); `test:fast` Exit 1
  (3613 pass / 3 skip / 2 fail, 254 s; nur vorbestehende Fails `lib/omp-theme.unit.test.mjs:130`,
  `lib/skill-lock.test.mjs:28`); Coverage-Gate Exit 1 (4 Baseline-Verstöße in unveränderten
  Dateien, 4888/5557 = 88,0 %); **Build Exit 0 (123 s; `Compiled with warnings`, 1 vorbestehende
  Warnung in `app/api/sessions/[id]/export/route.ts`)**. Kein Dev-Server aktiv, Port 30141 frei.
- Offene Evidenz-Lücken (390/Update nur Lauf 1 protokolliert, 260/460 nicht im Browser, mobiler
  Shortcut/Fokus nicht separat, Mobile-Shots vor Explorer-Ready-Wait/mit Dev-Pill) stehen in
  [`evidence-c/README.md`](evidence-c/README.md) §3. A/B-Artefakte (`svg/`, `png/`, `preview/`)
  bleiben unangetastet.

---

## 6. Shots, Grenzen und Pflegehinweise

- **`preview/shots/`** enthält 41 1×-PNGs (40 Mock + 1 Galerie) + `README.md` mit
  Viewport-, Metrik- und Byte-Tabelle (0 horizontaler Overflow, 0 `console.error`, 0 externe
  Requests, Stand 2026-12-18). Die C-Einzelansicht ist über
  `preview/mock.html?dir=c&theme=…&state=…&embed=1` reproduzierbar; die Galerie-Ansicht über
  `preview/index.html`. Die Shots enthalten weiterhin die historischen A/B-Varianten; die
  C-Produktions-Evidenz (S9) wurde in `docs/design/2026-12-sidebars/evidence-c/` erzeugt:
  13 PNGs (9 Lauf 2, 4 Lauf 1) + `measure-run2.json` + `README.md`; Einzelheiten und offene
  Lücken in [`evidence-c/README.md`](evidence-c/README.md).
- **`png/`** enthält die 21 `@2x`-Motive der statischen Screens (nicht identisch mit den 41 1×-Shots),
  inklusive der 5 C-Motive.
- **Mock-Grenze (kein Feature-Verlust):** Die Preview zeigt die neuen C-Sidebar-Zustände; Menüs,
  Inline-Rename, Delete-Bestätigung, Worktree dirty/force, Bots-Dialoge, Explorer-Fenster und der
  Update-Indikator sind Bestand und werden über bestehende Tests und S9 abgesichert. Der
  Update-Streifen (32 px über dem Running-Footer) ist im Mock nicht dargestellt (`DECISIONS.md`
  A15, `DESIGN.md` §5.2/§12).
- **Verbleibende Unterschiede Mock ↔ Spezifikation (C):**
  - C-Rail-Labels: Mock-HTML Title Case (`preview/mock.html:128-191`), Mock-CSS `.c-rail-label`
    `text-transform: uppercase` (`preview/mock.css:486-494`), C-SVGs Uppercase und Generatortexte
    „OPTIONEN“/„SIDEBAR“ (`gen/_workbench.py:1117-1144`) → normativ **Title Case** ohne
    Uppercase-Transform, Labels „Einstellungen“/„Seitenleiste“ (A19).
  - Mock-z-index 30/40/6/75/90/160/65 (`preview/mock.css:374,519,663,733,893,1542`) ist mock-only;
    Produktion: kein z-index auf Desktop-Rail/Sidebar, Sticky-Plate 1, Menüs 300, Palette 75,
    Update-Popover 700, Explorer-Fenster 1300/1310, Dialoge 1400 (A5, D13).
  - Workspace-Name: Mock-CSS 16,5 px (`preview/mock.css:763-775`), SVG/Generator/Mobil 17 px
    (`gen/_workbench.py:423-428`) → normativ **17 px** Stack Sans Notch 300 (A3).
  - Sidebar-Splitter: Mock-CSS **5 px** (`preview/mock.css:1368-1404`), SVG-Generator **4 px**
    (`gen/_workbench.py:969-978`), Default 64 % (`preview/mock.css:64`); normativ **5 px, 64/36**
    mit Min/Max 160 px, Klemmung `minPct = clamp(160px/Höhe, 10 %, 45 %)` bis 85 % (A23/A24).
  - Splitter-ARIA: Mock-HTML `aria-valuemin="160" aria-valuemax="600" aria-valuenow="64"`
    (`preview/mock.html:428`); normativ `aria-valuemin/max/now` in **Prozent** (A24).
  - Mock-`setSplit` klemmt hart auf 15–85 % (`preview/mock.js:593-604`); normativ gilt die
    höhenabhängige `minPct`-Klemmung bis 85 % (A24).
  - Explorer-Baumzeile: Mock-CSS mobil 44 px (`preview/mock.css:2131`); normativ 24 px Desktop /
    36 px Touch mit 44-px-Trefferfläche (A10).
  - Touch-Baumzeile und Bot-Chat-Zeile im Mock mobil 44 px (`preview/mock.css:2111,2131`);
    normativ 24/36 bzw. 26/28 px Textzeile mit 44-px-Treffern (D2).
  - Update-Streifen fehlt im Mock (A15); globale Plate-Strip-Utility bleibt 34 px vs. Sidebar 32
    (A2); Mock-Motion 200/300/150 ms vs. bestehende App-Tokens + neue Sidebar-Tokens (A12).
  - Workspace-Menü im Mock zeigt `⌘P` (`preview/mock.html:395`); die App kennt nur `Ctrl+Alt+N`
    (`hooks/useKeyboardShortcuts.ts:61-67`), kein `⌘P` (A26).
  - C-Palette im Mock sucht über den Mock-Datenbestand und drei statische Inhaltstreffer
    (`preview/mock.js:146-159,465-530`); Produktion nutzt die bestehende Inhalts-Suche
    (`useSessionContentSearch`: min. 2, max. 100, Debounce 300 ms) + lokale Titel-/Projekt-/Bot-
    Suche (A28).
  - Light-Kontrast des aktiven Rail-Labels: rechnerisch ~3,7:1 bei 9 px auf 10-%-Akzentmix →
    verbindliche Auflösung A27 (Label in Light `--text`, Icon/Kante `--accent`).
  - Light-Kontrast `--danger` auf Panel/Hover: rechnerisch 4,13:1 bzw. 3,66:1 → Auflösung A29
    (Danger-Label in Light `--text`, Icon/Kante `--danger`; Dark bleibt `--danger`).
  - `--text-dim` als Meta-Text in der Palette auf Panel/Hover: Dark 4,36/4,05, Light 4,24 auf
    Hover → Auflösung A30 (Meta-Text `--text-muted`; `--text-dim` nur dekorativ auf `--bg`).
  - Erledigt und verbindlich: Board-Badge **5** (A1), keine Kürzel-Suffixe (A7), mobiler Drawer
    unter Topbar (A9), Rail-Aktivfläche 10-%-Akzentmix + Kante (A18), Rail-Toggle unten (A6,
    Mock verbindlich), Title-Case-Labels (A8/A19), Explorer-Key in C ungenutzt (A22), Split nicht
    persistiert (A21), Palette z 75 (A20).
  - Verbindlich ist stets `DESIGN.md` bzw. `DECISIONS.md` Teil 3.
- **Pflege:** Neue Erkenntnisse zuerst in `DECISIONS.md` Teil 3 (Abweichung) und `ROADMAP.md`
  (Akzeptanz/Tests) nachführen; `DESIGN.md` ist die einzige verbindliche Spezifikation. Der
  Status der Owner-Entscheidungen O1–O8 ist auf „entschieden/bestätigt: C“ gesetzt (S0).
  `EVIDENCE.md` ist das Abnahmeprotokoll der Designphase und wurde um den Abschnitt
  „Umsetzungs-Evidenz C (2026-12-18)“ fortgeschrieben; die Produktions-Evidenz (S9, `evidence-c/`)
  liegt mit 13 PNGs und `measure-run2.json` vor.
