# Evidenz- und Abnahmeprotokoll: Redesign der beiden linken Seitenleisten

Stand: **2026-12-18** · Phase: **Design + Umsetzungs-Evidenz C** (kein Commit/Push/Deploy) ·
Richtung: **C „Werkhalle“ – verbindlich** (Owner-Entscheidung 2026-12-18; A „Leitstand“ und B „Ein Blatt“ sind historische Vergleichsrichtungen, nicht umgesetzt) ·
Verbindliche Spezifikation: [`DESIGN.md`](DESIGN.md) · Entscheidungen: [`DECISIONS.md`](DECISIONS.md) ·
Umsetzungsplan: [`ROADMAP.md`](ROADMAP.md) · Paketübersicht: [`README.md`](README.md) ·
Umsetzungs-Evidenz: [`evidence-c/README.md`](evidence-c/README.md)

Hinweis: Die Abschnitte 1–13 dieses Protokolls dokumentieren den Designphasen-Bestand (inklusive
der historischen A/B-Vergleichsmotive); die dortigen O1–O8-Formulierungen sind durch die
Owner-Bestätigung auf C überholt. Für die Umsetzung verbindlich ist ausschließlich Richtung C
gemäß `DESIGN.md`/`DECISIONS.md`. Die Produktions-Evidenz C ist im folgenden Abschnitt
„Umsetzungs-Evidenz C (2026-12-18)“ und in [`evidence-c/README.md`](evidence-c/README.md)
dokumentiert.

Legende: `[INFERENCE]` = aus Code/Maßen abgeleitet oder von einem anderen Ablauf berichtet, in
dieser Runde nicht neu ausgeführt.

---

## Umsetzungs-Evidenz C (2026-12-18)

**Richtung C „Werkhalle“ ist umgesetzt.** Belege: [`evidence-c/README.md`](evidence-c/README.md)
(Übersicht, Reproduktion, offene Lücken), [`evidence-c/measure-run2.json`](evidence-c/measure-run2.json)
(Kopie des aktuellen `/tmp/omp-evidence-measure.json`, Lauf 2) sowie 13 PNGs in `evidence-c/`
(9 aus Lauf 2, 4 aus Lauf 1; keine Datei gelöscht, keine neuen Läufe in dieser Runde).

### Kern-Messwerte

- **1440×900 Dark/Light und 1024×768 Dark (Lauf 2):** Modus `fixed`; Rail **72 px**
  (`[0,0,72,900]` bzw. `[0,0,72,768]`), Sidebar-Container **320 px** (`[72,0,319.97,900]` bzw.
  `[72,0,319.97,768]`), Kopf **56 px**, Suchbutton **36 px** (`[84,64,294.97,36]`), Splitter
  **5 px** (`[72,614.88,318.97,5]` @1440; `[72,530.39,318.97,5]` @1024), Explorer-Kopf **32 px**,
  Badge **„5“** (18×18), Topbar **48 px**, Rail-Toggle **72×64 px**; Overflow horizontal/vertikal
  **0/0**, Console-/PageErrors **0/0**. 1440 Dark: Palette öffnet mit Fokus im Input, Esc schließt
  und gibt Fokus an den Suchbutton zurück, 2 Treffer bei „Sidebar“, Leerzustand bei „quasarxyz“;
  Workspace-Menü 4 Einträge, z **300**, Esc schließt (`checks` alle `true`). 1440 Light: Theme
  `light`, gleiche Default-Geometrie (Interaktions-Checks nur im Dark-Lauf erhoben).
- **1080×1920 Dark – Overlay (Lauf 2):** Modus `overlay`; Rail **72 px**; Sidebar **fixed 320 px**
  (x=72, z=200); Kopf 56, Suchbutton 36, Splitter 5, Explorer-Kopf 32, Topbar 48; Backdrop x=72,
  Breite 1008, z=199; Overflow **0/0**, Console-/PageErrors **0/0**. Offen: `startedOpen: true`,
  Fokus auf Schließen-Button (`aria-label="Seitenleiste schließen"`); Esc:
  `escClosedOverlay: true`, geschlossen x=−320 (`visibility: hidden`), Fokus zurück auf
  Rail-Toggle (`aria-label="Seitenleiste einblenden"`).
- **390×844 Dark – Mobil (Lauf 1, protokolliert; nicht in `measure-run2.json`):** Topbar **44 px**,
  Trigger **44×44**, Drawer/Sidebar **340 px** (`min(340px,88vw)` = C-konform), Kopf 56, Search
  **44 px**, Tabs **36 px**, Explorer-Kopf **44 px**, Splitter `display: none`, Overflow **0**;
  Checks `drawerStartsClosed`, `triggerOpensDrawer`, `tabsFilesShowsExplorer`,
  `tabsChatsShowsSessions`, `splitterHiddenOnMobile`, `escClosesDrawer` alle `true`; Console-/
  PageErrors **0/0**. `dark-1440x900-update-strip.png` (Lauf 1): Update-Streifen **32 px** mit per
  Playwright gefaktem `/api/updates` (`updateStripHeight32`/`updateRouteFaked` `true`).
- **Screenshots (13):** `dark-1440x900-default`, `-ws-menu-open`, `-palette-open`,
  `-palette-results`, `-palette-empty`; `light-1440x900-default`; `dark-1024x768-fixed`;
  `dark-1080x1920-overlay-open`, `-overlay-closed` (Lauf 2); `dark-390x844-drawer-closed`,
  `-drawer-open`, `-tabs-files`, `dark-1440x900-update-strip` (Lauf 1). Details/Lauf-Zuordnung:
  [`evidence-c/README.md`](evidence-c/README.md).

### Gates und Baseline-Fails (nach letztem Code-Stand)

| Gate | Ergebnis | Details |
|---|---|---|
| Typecheck | Exit 0 (7 s) | – |
| Lint | Exit 0 (64 s) | 0 Errors, 64 Warnings |
| `test:fast` | Exit 1 (254 s) | 3613 pass / 3 skip / 2 fail (3618 Tests/429 Dateien); nur vorbestehende Fails: `lib/omp-theme.unit.test.mjs:130`, `lib/skill-lock.test.mjs:28` |
| Coverage-Lauf | Exit 1 (235 s) | 3613 pass / 3 skip / 2 fail; dieselben 2 Fails |
| Coverage-Gate | Exit 1 | 4888/5557 Funktionen (88,0 %), 669 ohne Test; 4 Verstöße in unveränderten Dateien (`ChatWindow.tsx 15→16`, `MessageView.tsx 20→21`, `hooks/useAgentSession.ts 29→30`, `lib/rpc-manager.ts 50→53`); Verbesserungen `AppShell 86→84`, `SessionSidebar 66→54`; neu `SidebarSplitter 12/12`, `useSidebarMode 14/14`, `sidebar-open 3/3`; unverändert `FileExplorer 85=85`, `AppRail 8/8`, `BotsSection 31/31`, `OmpUpdateIndicator 17/17` |
| Build | **Exit 0** (123 s) | `bun run build` mit `UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 CARGO_BUILD_JOBS=2 NEXT_TELEMETRY_DISABLED=1` im Lock; `Compiled with warnings` (vorbestehend: `Critical dependency: the request of a dependency is an expression` in `app/api/sessions/[id]/export/route.ts`); kein Dev-Server aktiv, Port 30141 frei |

Die Gate-Befehle liefen im globalen Build-Lock mit ≤ 2 Jobs. Die beiden Test-Fails und die 4
Coverage-Verstöße sind vorbestehende Baseline-Punkte (unveränderte Dateien), keine C-Regression.
Der Build (Exit 0) lief nach den Evidenz-Shots; kein Dev-Server aktiv, Port 30141 frei.

### Offene Lücken

- 390×844 und Update-Streifen fehlen im aktuellen `measure-run2.json` (Lauf 2 brach bei 390 mit
  geschlossenem Browser/Kontext ab; Lauf-1-Werte nur protokolliert); die 4 Lauf-1-PNGs existieren.
- Min/Max-Breiten **260/460** nicht im Browser gemessen (nur Unit-Test
  `AppShell.panel-resize.test.mjs`); `⌘K`-Shortcut/Fokus im mobilen Drawer nicht separat gemessen.
- Mobile Screenshots (Lauf 1) entstanden vor dem Explorer-Ready-Wait: in
  `dark-390x844-tabs-files.png` steht „Keine Dateien gefunden“ (Explorer noch nicht bereit);
  die Next-Dev-Pill „Compiling …“ (Dev-Server) ist in den mobilen Bildern sichtbar.
- Die Build-Warnung (`Critical dependency: the request of a dependency is an expression`) ist
  vorbestehend und kein C-Fehler; das Build-Gate selbst ist Exit 0 (123 s).

---

## 1. Zweck, Scope und Status

- **Zweck:** Beleg, dass das Designpaket `docs/design/2026-12-sidebars/` vollständig, in sich
  konsistent und abnahmefähig ist (Dateibestand, SVG/XML, PNG-Auflösungen, Preview-Zustände,
  Referenzshots, WCAG-Gegenrechnung, Korrekturen, offene Punkte).
- **Scope:** nur `docs/design/2026-12-sidebars/`; keine Änderung an Produktionscode,
  `package.json`, Build-/Testkonfiguration oder anderen Verzeichnissen.
- **Kein Commit/Push/Deploy:** Branch `main`; Arbeitsbaum enthält nur das unversionierte
  Verzeichnis `docs/design/2026-12-sidebars/` (Befund §12).
- **Status:** Designphase abgeschlossen; Richtung C „Werkhalle“ am 2026-12-18 vom Owner bestätigt
  (O1–O8) und umgesetzt. Die Produktions-Evidenz C liegt unter `evidence-c/` und im Abschnitt
  „Umsetzungs-Evidenz C (2026-12-18)“ vor; Build-Gate Exit 0 (123 s, vorbestehende Warnung).
  Die Scope-/Arbeitsbaum-Angaben in §1/§12 beschreiben den Stand der Designphase (vor der Umsetzung).

---

## 2. Lieferumfang und Dateigrößen

Messung nach Redaktionsschluss (2026-12-18, `wc -lc` bzw. `find -printf '%s'`):

| Pfad / Gruppe | Art | Umfang | Zeilen / Bytes |
|---|---|---|---|
| [`BRIEF.md`](BRIEF.md) | Markdown | Auftrag | 363 Z. / 25.337 B |
| [`AUDIT.md`](AUDIT.md) | Markdown | Ist-Analyse | 644 Z. / 49.391 B |
| [`INVENTORY.md`](INVENTORY.md) | Markdown | Inventar | 248 Z. / 59.302 B |
| [`DECISIONS.md`](DECISIONS.md) | Markdown | O1–O8, D1–D15, A1–A18 (redigiert) | 398 Z. / 35.404 B |
| [`DESIGN.md`](DESIGN.md) | Markdown | Spezifikation §1–§12 (redigiert) | 651 Z. / 51.722 B |
| [`ROADMAP.md`](ROADMAP.md) | Markdown | S0–S9, Tests, Gates, Matrix (redigiert) | 411 Z. / 33.478 B |
| [`README.md`](README.md) | Markdown | Dateikarte, Leseordnung, Hinweise (redigiert) | 169 Z. / 12.862 B |
| [`EVIDENCE.md`](EVIDENCE.md) | Markdown | dieses Abnahmeprotokoll | 255 Z. / 14440 B |
| [`index.html`](index.html) | HTML | Galerie aller 21 SVGs | 271 Z. / 20.501 B |
| `svg/` | Ordner | 21 SVG-Motive | 21 Dateien / 868.217 B |
| `png/` | Ordner | 21 `@2x`-PNGs | 21 Dateien / 7.231.337 B |
| `gen/` | Ordner | Generatoren + `render-png.sh` | 7 Dateien / 105.542 B |
| `fonts/` | Ordner | 22 WOFF2 + `fonts.css` | 23 Dateien / 831.116 B |
| `preview/` (Root) | Ordner | `index.html` 19.084 B, `mock.html` 34.393 B, `mock.css` 71.801 B, `mock.js` 53.669 B, `README.md` 12.970 B | 5 Dateien / 191.917 B |
| `preview/fonts/` | Ordner | 7 WOFF2 + `fonts.css` | 8 Dateien / 323.013 B |
| `preview/shots/` | Ordner | 41 1×-PNGs (7.035.461 B) + `README.md` (7.175 B) | 42 Dateien / 7.042.636 B |
| `preview/` gesamt | Ordner | Root + `fonts/` + `shots/` | 55 Dateien / 7.557.566 B |

Summen:

- **Ohne `EVIDENCE.md`:** 135 Dateien, **16.881.775 B**.
- **Mit `EVIDENCE.md`:** 136 Dateien (Bytes siehe Zeile `EVIDENCE.md` oben).
- Hinweis zu `preview/mock.html`: gemessen 34.393 B (förmliche Vorgabe ~34.442 B; die Differenz
  entstand durch die Preview-Korrekturen A7/A9 und ist unkritisch).

---

## 3. SVG-Bestand (21 Dateien)

| Prüfung | Verfahren | Ergebnis |
|---|---|---|
| XML-Wohlgeformtheit | Python `xml.etree.ElementTree.parse` | **21/21 ok**, 0 Parse-Fehler |
| `viewBox` | Attributprüfung je Datei | **21/21 vorhanden** |
| Dateityp | `file` | **0 Abweichungen** von „SVG Scalable“ |
| URLs | `grep -oE 'https?://[^\" ]+'` | **21×** `http://www.w3.org/2000/svg`, **0 weitere URLs** |
| Umfang | `find svg -type f` | 21 Dateien / 868.217 B |
| Badge-Korrektur A1 | `grep -o '[0-9]* GEÄNDERT' svg/variant-board.svg` | **2× „5 GEÄNDERT“**, kein Treffer mit 3 |

Regeneration (dokumentiert, in dieser Runde nicht erneut ausgeführt, da keine SVG geändert wurde):

```bash
cd gen && python3 direction_a.py && python3 direction_b.py && python3 direction_c.py && python3 variant_board.py
flock /tmp/omp-global-build.lock -c 'bash gen/render-png.sh'
```

Der PNG-Lauf (`svg-mock`, 2026-12-18) endete mit Exit 0 `[INFERENCE]`.

---

## 4. PNG `@2x`-Bestand (21 Dateien)

| Prüfung | Verfahren | Ergebnis |
|---|---|---|
| IHDR vs. `viewBox` | PNG-IHDR lesen; `width == 2×viewBox.width`, `height == 2×viewBox.height` | **21/21 exakt**, 0 Abweichungen |
| Verteilung | IHDR-Größen | 2880×1800: **9**, 2048×1536: **4**, 2160×3840: **4**, 780×1688: **4** |
| Umfang | `find png -type f` | 21 Dateien / 7.231.337 B |
| A1 | `png/variant-board@2x.png` | nach Korrektur neu gerendert (Badge 5) |

---

## 5. Preview und Browser-Prüfungen

- **Zustände:** 14 `state=`-Werte in `preview/mock.js:115`: `default`, `overlay-closed`,
  `collapsed`, `row-states`, `search-hits`, `search-empty`, `empty`, `loading`, `error`,
  `explorer-open`, `files-tab`, `long-list`, `tooltip`, `resize-handle`.
- **Query:** `preview/mock.html?dir=a|b|c&theme=dark|light&state=<name>&embed=1`;
  Galerie `preview/index.html`.
- **Offline:** **0 externe URLs** in `preview/*.{html,css,js}` (Grep 2026-12-18); lokale
  Schriften in `preview/fonts/` (7 WOFF2 + CSS, 323.013 B).
- **Syntax:** `node --check preview/mock.js` → OK (Exit 0).
- **Browser:** Firefox **162.0** headless/WebDriver BiDi; kein Playwright/Chromium
  (`playwright-core` in `package.json:106` deklariert, nicht in `node_modules` installiert).
- **Browser-Historie (vom Preview-/Lead-Ablauf berichtet, `[INFERENCE]`, in dieser Runde nicht
  neu ausgeführt):**
  - Initiale Vollmatrix: **201 Kombinationen, 0 Fehler**; Interaktionsläufe 0 Fehler (vor den
    Korrekturen).
  - Nach den Korrekturen fokussierte Matrix: **26 Kombinationen, 0 Fehler** — 18 mobil
    (`a|b|c × dark|light × 390×844 × default|long-list|overlay-closed`) + 8 Desktop
    (`a|c × dark|light × 1440×900 × tooltip|default`), dazu 3 Interaktionsläufe (`×`/Esc/Backdrop)
    mit 0 Fehlern.
  - Alle Läufe im globalen Lock mit 2 Kernen: `flock -w 300 /tmp/omp-global-build.lock -c
    'taskset -c 0,1 …'`; Firefox danach beendet, `/tmp` aufgeräumt.
- **In dieser Runde selbst geprüft:** `node --check`, URL-Grep (0 externe), Zustandsliste (14),
  SVG-XML-Parse, PNG-IHDR, Linkprüfung `index.html` (48/48 nach Anlage dieser Datei).

---

## 6. Referenzshots `preview/shots/` (41 PNGs + README)

- **Bestand:** 40 Mock-Shots (A/B/C, Dark/Light, Viewports 1440×900, 1024×768, 1080×1920,
  390×844, Zustände inkl. `long-list`/`tooltip`/`overlay-closed`) + 1 Galerie-Shot
  (`index-1440x900.png`) = **41 1×-PNGs**, Gesamt **7.035.461 B**, dazu
  [`preview/shots/README.md`](preview/shots/README.md) (7.175 B, Byte-Tabelle pro Shot).
- **IHDR-Verteilung (in dieser Runde unabhängig nachgeprüft):** 1440×900: **24**, 1024×768: **4**,
  1080×1920: **5**, 390×844: **8**; Summe 41, 21+20 = 41 gemäß README.
- **Nach den Korrekturen (A7 Tooltips, A9 mobiler Drawer) neu gerendert (10 Shots):** 5 offene
  390×844-Shots (A default/long-list/light, B default, C default), 2 Tooltip-Shots 1440×900
  (A/C), 3 mobile `overlay-closed`.
- **Metriken (Erstlauf, berichtet, `[INFERENCE]`, Quelle `preview/shots/README.md`):**
  41/41 `scrollWidth <= innerWidth` (0 horizontaler Overflow), 0 `console.error`, 0 externe
  Requests, 0 Page-Errors; nach den Korrekturen 41/41 IHDR exakt, 0 Overflow, 0 Console-/Page-
  Fehler, 0 externe Requests.
- **Byte-Tabelle:** 41/41 Zeilen in `preview/shots/README.md` ohne Abweichung zur Summe
  7.035.461 B (in dieser Runde Summe und IHDR-Verteilung nachgeprüft).

---

## 7. WCAG-Gegenrechnung

- **Referenz:** [`DESIGN.md`](DESIGN.md) §10 (Methode WCAG 2.x, relative Leuchtdichte,
  Kontrastverhältnis `(L1+0,05)/(L2+0,05)`); Schwellen: Text **≥ 4,5:1**, Grafik/UI **≥ 3:1**;
  Regeln für `--text-dim`/`--accent` in §10.3.
- **Unabhängige Python-Prüfung:** **58 Zellen** geprüft — Dark **31**, Light **27** —,
  **0 Abweichungen** gegen die Tabellenwerte (±0,01 Rundung); 24 Zellen ohne Zahlenwert
  (✗/–/Kommentar) übersprungen.
- **Bewertung:** Alle relevanten Paare erfüllen die Schwellen; Fokusring 2 px Offset 2,
  Rail-Aktivfläche (10-%-Akzentmix + `--accent`-Text + 3-px-Kante) und Auswahlzeile
  (`--bg-selected` + Kante) sind in Dark und Light abgedeckt.

---

## 8. Korrekturen und verbleibende Abweichungen

**In den Preview-/Mock-Dateien erledigt (2026-12-18):**

| Punkt | Korrektur |
|---|---|
| A1 | `svg/variant-board.svg` 2× „5 GEÄNDERT“, `png/variant-board@2x.png` neu gerendert |
| A3 | Workspace-Name verbindlich **17 px** Stack Sans Notch 300 (Desktop & Mobil); Mock-CSS Desktop 0,5 px darunter als Rundungsdifferenz belassen |
| A6 | Rail-Toggle in A/C **unten** (letztes Rail-Ziel nach Settings); B behält Strip-Toggle; Preview + SVGs konsistent |
| A7 | 9 `.rail-tip`-Labels **ohne Kürzel** (`preview/mock.html:64-119`); keine dynamischen Tooltip-Texte in `preview/mock.js`; SVGs ohne Tooltips |
| A9 | `preview/mock.css` ≤ 640: Topbar `z-index: 210`, Drawer `top: calc(44px + env(safe-area-inset-top))`, `height: calc(100dvh - 44px - env(safe-area-inset-top))`, Backdrop ab Topbar-Unterkante, `×` in A/C 44×44 sichtbar |
| A14 | `preview/shots/` 41 PNGs + `README.md`; 10 Shots neu gerendert (7.035.461 B); `EVIDENCE.md` ist dieses Protokoll |
| A18 | Rail aktiv = 10-%-Akzentmix `color-mix(in srgb, var(--accent) 10%, transparent)` + `color: var(--accent)` + `inset 3px 0 0 var(--accent)` + `aria-pressed`/`aria-current`; Zeilen-Auswahl bleibt `--bg-selected` + 3-px-Kante |

**Verbleibende Unterschiede Mock ↔ Spezifikation (dokumentiert in `DESIGN.md` §12,
`README.md` §6, `DECISIONS.md` A2–A18):**

- **A3:** Desktop-Mock-CSS 0,5 px unter 17 px (Rundungsdifferenz, nicht sichtbar).
- **A4:** Explorer im Mock 38 % ohne Klemmung; normativ 140–320 px.
- **A5:** Mock-z-index 30/40/6 ist mock-only; Produktion ohne z-index auf Desktop-Rail/Sidebar,
  Sticky-Plate 1.
- **A10:** Touch-Baumzeile im Mock 44 px statt 36 px; normativ 36 px + 44er-Trefferfläche.
- **A15:** Update-Streifen fehlt im Mock; Produktion 32 px über Running-Footer.
- **A2 (Bestand):** globale `.os-plate-strip`-Utility bleibt 34 px, Sidebar-Strips 32 px.
- **A12 (Motion):** Mock-Timings 200/300/150 ms vs. bestehende App-Tokens 100/200/100 ms +
  neue Sidebar-Tokens in S1.

Verbindlich ist stets [`DESIGN.md`](DESIGN.md) bzw. [`DECISIONS.md`](DECISIONS.md) Teil 3; in
den per A6/A9/A18 als verbindlich erklärten Mock-Punkten gilt der Mock.

---

## 9. Lead-Prüfung (manuell)

- **Gelesen:** `README.md`, `DECISIONS.md`, `DESIGN.md` (vollständige Durchsicht), `index.html`
  (Link-/Platzhalterprüfung), `preview/README.md`, `preview/shots/README.md`.
- **Bildansicht `svg/`:** `a-1080x1920`, `a-390x844`, `a-light-1440x900`, `a-1440x900`,
  `a-1024x768`, `a-light-390x844`, `a-explorer-open-1440x900`, `b-1080x1920`, `b-390x844`,
  `c-390x844`, `variant-board`.
- **Bildansicht `preview/shots/`:** `a-1440x900-dark-default`, `a-1440x900-light-default`,
  `a-1440x900-dark-row-states`, `a-390x844-dark-default`, `a-390x844-dark-long-list`; nach den
  Korrekturen `a-390x844-dark-default` und `a-1440x900-dark-tooltip`.
- **Ergebnis:** keine sichtbaren Brüche in Rail, Drawer unter Topbar, Tooltips ohne Kürzel,
  Board-Badge 5, aktiver Rail-Fläche und Tabellenkonsistenz.

---

## 10. Grenzen und Nicht-Ziele

- Kein Produktionscode, keine Builds/Tests/Lints in der Designphase; die Gates (`motion.test`,
  `theme-tokens`, `theme-contrast`, `panel-layout`, `AppRail`, `SessionSidebar`, `FileExplorer`,
  `OmpUpdateIndicator`, `locale-parity`, übrige Suite) laufen in der Umsetzung (S1–S9,
  `ROADMAP.md` §5).
- Kein Commit/Push/Deploy; keine Änderung außerhalb `docs/design/2026-12-sidebars/`.
- Mock-Grenzen: Bestandszustände (Menüs, Inline-Rename, Delete, Worktree, Explorer-Fenster,
  Bots-Dialoge, Update-Indikator) sind nicht vollständig interaktiv; Update-Streifen fehlt im
  Mock (A15).
- Layoutwerte ohne klassische Scrollbar/Safe-Area sind aus Code/CSS gerechnet und als
  `[INFERENCE]` markiert; echte Browser-/Gerätemessungen folgen in S8/S9.
- Browser-Matrixläufe (201/26 Kombinationen) sind berichtet, nicht in dieser Runde wiederholt
  (`[INFERENCE]`).

---

## 11. Offene Owner-Entscheidungen (O1–O8)

Alle Empfehlungen sind im Paket umgesetzt und warten auf Bestätigung (`DECISIONS.md` Teil 1):

| ID | Thema | Empfehlung |
|---|---|---|
| O1 | Richtung | **A „Leitstand“**: Rail 56 + Sidebar 288 + ein Scroll + Bottom-Explorer |
| O2 | Light-Palette | **Noctalia light** beibehalten (`#dcddea`/`#cfd2e4`, Akzent `#5058b1`); Dark OpenScale |
| O3 | Breakpoints/Overlay | Feste Spalte ≥ 1024 quer bzw. ≥ 1081; Overlay 641–1023 / Portrait 641–1080; Mobil ≤ 640 nur `MobileNavGrid` |
| O4 | Rail-Breite | **56 px** in A (44×44-Ziele, Custom-Tooltip) |
| O5 | Explorer-Position | **Unten** angedockt, Default zu, 38 % geklemmt 140–320 px, eigener Scroll |
| O6 | Suchmodell | Permanentes Suchfeld 36 px mit Content-Treffern; `⌘K`/`Ctrl+K` fokussiert |
| O7 | Persistenz | `omp-web:sidebar-open` (≥ 641 px) + bestehender Explorer-Key; mobil kein Schreiben |
| O8 | Drawer-Breite | `min(340px, 88vw)` unter der 44-px-Topbar, kein Drawer-Rail |

Umsetzung erst nach Freigabe (S0 → S1–S9); offene Status bleiben „offen – Owner bestätigt“.

---

## 12. Repository- und Prozessstatus

- Branch: `main`.
- `git status --short`: nur `?? docs/design/2026-12-sidebars/`; `git diff --stat` leer.
- Keine laufenden Firefox-/Next-/Marionette-Prozesse (`pgrep -a firefox` leer).
- Kein Playwright/Chromium in `node_modules` (`playwright-core` nur in `package.json:106`);
  Firefox 162.0 vorhanden.
- `index.html`-Links: **48/48** relative Datei-Ziele existieren (vor Anlage dieser Datei fehlte
  nur `EVIDENCE.md`; jetzt geschlossen). Keine externen URLs, keine Platzhaltertexte.

---

## 13. Fazit

Das Designpaket ist vollständig und widerspruchsfrei: 21 SVGs (XML 21/21, `viewBox` 21/21, Badge
5), 21 `@2x`-PNGs (IHDR 21/21), 14 Preview-Zustände, 41 Referenzshots (7.035.461 B, 10 nach den
Korrekturen neu gerendert), WCAG-Gegenrechnung 58 Zellen / 0 Abweichungen, alle A1–A18 verbindlich
aufgelöst, O1–O8 offen zur Owner-Bestätigung. Empfehlung: Richtung A „Leitstand“ freigeben und
`ROADMAP.md` S0–S9 starten.
