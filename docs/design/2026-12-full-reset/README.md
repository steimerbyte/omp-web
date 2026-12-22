# omp-web Komplett-Redesign — Item #114 (Konzeptphase)

Stand: 2026-12-22 (Nachtrag zur Owner-Direktfreigabe 2026-12-21) · Status:
Konzeptphase abgeschlossen, Produktionsphase unter Direktfreigabe gestartet ·
Verzeichnis: `docs/design/2026-12-full-reset/`

Dieses Verzeichnis bündelt das Ist-Audit, sechs divergente UI-Konzepte im Archiv sowie
zwei finale Richtungen (Atelier v2 gewählt, Atelier × Original × Mosaik als
Owner-Nachtrag) als offline lauffähige Click-Dummys, deren Messwerte, eine unabhängige
QA-Validierung, die Root-Galerie sowie Vergleich und Entscheidungsgrundlage. Die Galerie
dokumentiert den Konzeptstand; Produktionsänderungen entstehen außerhalb dieses
Verzeichnisses.

## Aktueller Stand (Nachtrag 2026-12-22)

- **Owner-Direktfreigabe 2026-12-21 (Orca `msg_b9e2949c9c38`):** O1 = **Atelier v2**
  ist die gewählte Gesamtrichtung. **Atelier × Original × Mosaik**
  (`concepts/atelier-original-mosaik/`) ist als Owner-Nachtrag eine gleichwertige
  Konzeptoption (Mosaik additiv nur in Content-Flächen, keine Ablösung von Atelier v2).
  O2 = deutsche Login-/Recover-Screens; O3 = mobiler Kalender mit Agenda primär
  (Monat bleibt erreichbar); O4 = Priorisierung wie empfohlen; O5 = inkrementelle
  Tokens/Primitives; O6 = Web/Next.js.
- **Root-Galerie:** 8 Konzepte (2 finale Richtungen oben, 6 Archivkonzepte darunter),
  212 Screenshots (127 Desktop, 85 Mobil), Filter und Lightbox über alle Shots;
  Side-by-Side „Was bleibt vs. was ändert sich“ mit 20 Original↔Atelier-v2-Paaren,
  18 Original↔Mix-Paaren und 4 Dreier-Bildern.
- **Atelier v2** (`concepts/atelier-v2/`): 79 PNGs (44 Desktop inkl. 5× 1024×768,
  35 Mobil), 40 Zustände, Layout-Schloss gegen `layout-contract.json` (143/143
  Button-Labels), 0 Kontrastverstöße (402 Proben), 0 Touch-Verstöße, 0 Overflow,
  42 Fokus-Stops, 13/13 Overlay-Fälle; Quelle: `concepts/atelier-v2/checks.json`.
  Side-by-Side: 32 Paare in `concepts/atelier-v2/compare/COMPARE.md`.
- **Atelier × Original × Mosaik** (`concepts/atelier-original-mosaik/`): 41 PNGs
  (25 Desktop 1440×900, 16 Mobil 390×844; 14 Mosaik-Showcases), 106 Loads, 20/20
  Checks, Kontrast min. 5,02:1 (6.228 Textknoten + 112 Placeholder, 0 Verstöße),
  772 Touch-Ziele 0 Verstöße, 11/11 Layout-Invarianten, 9/9 Button-Parität,
  Mosaik-Guard 0 in der Chrome; Quelle: `concepts/atelier-original-mosaik/checks.json`.
  Side-by-Side: 29 Paare + 4 Dreier-Bilder in
  `concepts/atelier-original-mosaik/compare/COMPARE.md`.
- **Unabhängige QA (`evidence/qa/atelier-v2/checks.json` + `report.md`, QA-Worker
  `qa-atelier-v2`):** eigener, vom Builder getrennter Lauf für beide finalen Richtungen.
  Maßgeblich sind Kriterienstatus und Zeitstempel in `checks.json`/`report.md`;
  Konzept-Selbstcheck und QA werden getrennt ausgewiesen. Stand 2026-12-21:
  - **Atelier × Original × Mosaik:** **18/18 Kriterien PASS** (Lauf
    2026-12-21T23:12:30Z, 146,0 s; u. a. Layout 11/11, Button-Parität 16/16, Kontrast
    min. 5,02:1 mit 0 Verstößen/0 unbestimmt, Touch 498 Ziele 0 Verstöße, 6.372
    Textknoten + 38 Placeholder, Mosaik-Guards 9/9, 84 Matrix-Loads, 28
    Kontroll-Shots).
  - **Atelier v2:** **18/18 Kriterien PASS** (Lauf 2026-12-21T23:23:42Z, 137,1 s;
    u. a. Layout 11/11, Button-Parität 16/16 Screens, Kontrast min. 5,33:1 mit 0
    Verstößen/0 unbestimmt, Touch 410 Ziele 0 Verstöße, 4.550 Textknoten + Placeholder
    (4.522 + 28), Fokus 26/26, Reduced Motion 28/28, Overlay-A11y 9/9, 66 Matrix-Loads,
    28 Kontroll-Shots). Root-Galerie (`gallery`): 3/3 Viewport-Loads, 255 Bilder/0
    kaputt, 46 interne Links/0 fehlend/0 extern, 652 Touch-Ziele/0 Verstöße, 10.662
    Textknoten/0 Verstöße, 0 Errors/Overflow, Lightbox 3/3 geöffnet + 3/3 per Esc
    geschlossen.
- **Produktionsphase & Deploy:** Plan und offene Punkte in
  `evidence/prod-plan/DOSSIER.md`. Deploy-Status: **nicht deployt** —
  `https://omp.steimercloud.xyz` erst nach grünen Produktions-Gates und vollständiger
  Deploy-Kette (DNS → NPM → Env/Container → öffentliche Verifikation).

## Überblick

- **Auftrag:** omp-web aus Nutzerperspektive komplett neu denken (Item #114) — nicht
  Fortschreibung der alten Werkhalle/OpenScale-Entwürfe, sondern sechs eigenständige
  Richtungen mit vergleichbaren, gemessenen Kriterien.
- **Ist-Audit (`AUDIT.md`):** belegt U1–U8 (u. a. mobile Topbar-Steuerungen außerhalb
  des Viewports, Composer-Kollision bei offenem Dateipanel, 22 Settings-Nav-Punkte,
  67 Tab-Stops bis zur Composer-Textarea) sowie A1–A7 (Mikrotypografie, Kontraste,
  Leerzustände, visuelles Rauschen, Sprachmix, ungeschliffene Details) auf Basis eines
  lokalen Produktionsbuilds (`evidence/ist/`).
- **Acht Konzepte (2 finale Richtungen + 6 Archiv):**
  - **Atelier v2** — Werkhalle als Redaktionsraum (gewählt O1, Owner-Direktfreigabe 2026-12-21; 79 PNGs)
  - **Atelier × Original × Mosaik** — Original-Shell + Atelier-v2-Material + additive Mosaik-Bento-Module (Owner-Nachtrag, gleichwertige Konzeptoption; 41 PNGs)
  - **Kommandobrücke** — Command-first / Keyboard Launcher (Archiv; vormals Empfehlung 1; QA 21:41Z: PASS)
  - **Atelier (v1)** — Editorial Paper / Calm Workspace (Archiv; vormals Empfehlung 2; QA 21:41Z: PASS)
  - **Broadsheet** — Dense Pro Console / Newsroom Ops (Archiv; vormals Empfehlung 3; QA 21:41Z: PASS)
  - **Studio Noir** — Spatial Glass / Atmospheric Canvas (Archiv; Alternative; QA 21:41Z: PASS)
  - **Mosaik** — Modular Bento Cards / Widget Workspace (Archiv; Alternative; QA 21:41Z: PASS)
  - **Kairos** — Timeline / Activity Ledger „Tagesbuch“ (Archiv; Alternative; QA 21:41Z: PASS)
- **Unabhängige QA (`evidence/qa/report.md`):** prüft jedes Konzept gegen die realen
  Dateien (nicht gegen die Selbstauskunft) auf Offline-Fähigkeit, Konsole-/Page-Fehler,
  Overflow, Touch-Ziele, Textkontrast, Token-Paare, Fokus, Reduced Motion, Layout,
  PNG-Set und Pflichtdateien. Stand des aktuellen Berichts: 2026-12-21T21:41:41Z
  (**6/6 Konzepte PASS, Root-Galerie PASS**); Zahlen in dieser Galerie nennen Quelle
  und Stand (Konzept-`checks.json` vs. QA).
- **Lead-Empfehlung (historisch, vor der Owner-Entscheidung vom 2026-12-21):**
  **Kommandobrücke** als Gesamtkonzept (Tastatur-/Kommandozentrale,
  QA 21:41Z: 0 Kontrastverstöße bei 3.334 Textknoten/Placeholdern, 0 Touch-Verstöße
  bei 32 Controls/Load, 0 Overflow in 24 Loads, Omnibox ⌘K, 56-px-Rail; alle
  Kriterien PASS inkl. Overlay-A11y mit 128/128 verdeckten Controls
  `inert`/`aria-hidden`); **Atelier** als ruhige Lese-/Schreibalternative (min.
  Kontrast 5,28:1, QA 21:41Z gesamt PASS, PNG-Set frisch mit 12/12 PNGs);
  **Broadsheet** für maximale Ops-Dichte (0 Kontrastverstöße bei 3.646 Textknoten +
  42 Eingaben, QA 21:41Z gesamt PASS; Trade-off: Dichte und 4,53:1-Kontrastreserve).
  Studio Noir, Mosaik und Kairos bleiben als eigenständige, laut QA 21:41Z ebenfalls
  vollständig bestehende Alternativen mit klaren Trade-offs dokumentiert.
  **Nachtrag 2026-12-21:** Die Owner-Direktfreigabe hat stattdessen **Atelier v2** als
  Gesamtkonzept gewählt und **Atelier × Original × Mosaik** als gleichwertige
  Konzeptoption aufgenommen; die frühere Lead-Empfehlung bleibt als historischer Stand
  dokumentiert.

## Verzeichnisstruktur

```
docs/design/2026-12-full-reset/
├─ index.html                  Root-Galerie (offline, eingebettete Manifest-Daten)
├─ gallery.css                 Galerie-Styles, Dark/Light-Tokens, Responsive
├─ gallery.js                  Screenshot-Render, Filter, Theme, Lightbox (<dialog>)
├─ README.md                   diese Übersicht
├─ COMPARISON.md               Vergleichstabelle, „Welches Konzept wann“, Empfehlung
├─ DECISIONS.md                getroffene Festlegungen + offene Owner-Entscheidungen
├─ AUDIT.md                    Ist-Audit omp-web (Phase 1, Repo-HEAD 6c0e95c)
├─ assets/
│  └─ fonts/                   lokale WOFF2 + OFL-Lizenzen, fonts.css (kein CDN)
├─ concepts/
│  ├─ atelier-v2/              gewählt (O1): index.html, CONCEPT.md, manifest.json,
│  │                           checks.json, verify.mjs, render.mjs, png/ (79),
│  │                           compare/COMPARE.md + compare/png/ (32)
│  ├─ atelier-original-mosaik/ Owner-Nachtrag: index.html, app.js, mix.css, styles.css,
│  │                           CONCEPT.md, manifest.json, checks.json, verify.mjs,
│  │                           render.mjs, png/ (41), compare/COMPARE.md + compare/png/ (33)
│  ├─ kommandobruecke/         Archiv: index.html, CONCEPT.md, manifest.json, checks.json,
│  │                           verify.mjs, shoot.mjs, server.mjs, png/ (18)
│  ├─ atelier/                 Archiv: index.html, CONCEPT.md, manifest.json, checks.json,
│  │                           verify.mjs, render.mjs, png/ (12)
│  ├─ broadsheet/              Archiv: index.html, CONCEPT.md, manifest.json, checks.json,
│  │                           verify.mjs, capture.mjs, png/ (14)
│  ├─ studio-noir/             Archiv: index.html, CONCEPT.md, manifest.json, checks.json,
│  │                           verify.mjs, shoot.mjs, png/ (14)
│  ├─ mosaik/                  Archiv: index.html, CONCEPT.md, manifest.json, checks.json,
│  │                           verify.mjs, render.mjs, png/ (18)
│  └─ kairos/                  Archiv: index.html, CONCEPT.md, manifest.json, checks.json,
│                              verify.mjs, render.mjs, png/ (16)
└─ evidence/
   ├─ ist/                     Audit-Belege (35 PNGs, measurements*.json, README)
   ├─ qa/                      unabhängige QA Archiv (report.md, results.json, qa.mjs, …)
   │  └─ atelier-v2/           unabhängige QA Atelier v2 + Mix (report.md, checks.json,
   │                           results.json, results-mosaik.json, qa.mjs, png/, png-mosaik/)
   ├─ original-layout/         Vertrag + Referenzbelege für Layout-Schloss/Parität
   ├─ prod-plan/               Produktions-DOSSIER (Plan, offene Punkte, Deploy-Kette)
   ├─ toolchain/               Toolchain-Probe (Chrome for Testing, playwright-core)
   └─ gallery/                 Galerie-Check (report.md, checks.json, gallery-check.mjs),
                               2 Galerie-Screenshots in png/
```

## Offline öffnen

Alle Artefakte sind rein statisch und laden **nichts** aus dem Netz (keine CDNs, keine
externen Fonts, keine Tracker). Zwei Wege:

1. **Direkt per `file://`:** `docs/design/2026-12-full-reset/index.html` im Browser
   öffnen; die Galerie bettet die Screenshot-Listen aus den `manifest.json`-Dateien ein
   und nutzt keine `fetch()`-Aufrufe. Jedes Konzept lässt sich genauso direkt über
   `concepts/<slug>/index.html` öffnen.
2. **Lokaler statischer Server** (für Parity mit den Prüfskripten), z. B. mit dem
   mitgelieferten Server der Kommandobrücke oder einem beliebigen Static-Server auf
   `127.0.0.1`:

   ```bash
   # Beispiel Kommandobrücke-Server (liefert concepts/kommandobruecke auf 127.0.0.1)
   cd docs/design/2026-12-full-reset/concepts/kommandobruecke
   taskset -c 0,1 node server.mjs
   ```

   Die Root-Galerie wird auch von `evidence/gallery/gallery-check.mjs` über einen
   temporären lokalen Server auf `127.0.0.1` geprüft (siehe unten).

## Checks reproduzieren (exakte Befehle je Konzept)

Voraussetzungen: Node ≥ 22, `playwright-core` aus den Repo-`node_modules` (keine
`npm install`-Schritte nötig), Chrome for Testing unter
`/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome`
(überschreibbar per `CHROME_BIN`). Builds/Checks laufen mit maximal zwei Kernen und
unter dem globalen Build-Lock:

```bash
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 <befehl>'
```

**Hinweis:** Die `verify.mjs`-Läufe schreiben `checks.json` bzw. Screenshots in ihrem
Konzeptordner und überschreiben damit vorhandene Evidenz — für eine reine Prüfung ohne
Überschreiben die Befehle nur in einer Kopie/Worktree ausführen. Die Befehle hier sind
die von den Konzepten dokumentierten Reproduktionswege.

| Konzept | Verifikation (schreibt `checks.json`) | Screenshots (manifest + `png/`) |
|---|---|---|
| atelier-v2 | `cd docs/design/2026-12-full-reset/concepts/atelier-v2 && taskset -c 0,1 node verify.mjs` | `…/atelier-v2 && taskset -c 0,1 node render.mjs` |
| atelier-original-mosaik | `cd docs/design/2026-12-full-reset/concepts/atelier-original-mosaik && taskset -c 0,1 node verify.mjs` | `…/atelier-original-mosaik && taskset -c 0,1 node render.mjs` |
| kommandobruecke | `cd docs/design/2026-12-full-reset/concepts/kommandobruecke && taskset -c 0,1 node verify.mjs` | `…/kommandobruecke && taskset -c 0,1 node shoot.mjs` |
| atelier | `cd docs/design/2026-12-full-reset/concepts/atelier && taskset -c 0,1 node verify.mjs` | `…/atelier && taskset -c 0,1 node render.mjs` |
| broadsheet | `cd docs/design/2026-12-full-reset/concepts/broadsheet && taskset -c 0,1 node verify.mjs` | `…/broadsheet && taskset -c 0,1 node capture.mjs` |
| studio-noir | `cd docs/design/2026-12-full-reset && taskset -c 0,1 node concepts/studio-noir/verify.mjs` | `cd docs/design/2026-12-full-reset && taskset -c 0,1 node concepts/studio-noir/shoot.mjs` |
| mosaik | `cd docs/design/2026-12-full-reset/concepts/mosaik && taskset -c 0,1 node verify.mjs` | `…/mosaik && taskset -c 0,1 node render.mjs` |
| kairos | `cd docs/design/2026-12-full-reset && taskset -c 0,1 node concepts/kairos/verify.mjs` | `cd docs/design/2026-12-full-reset && taskset -c 0,1 node concepts/kairos/render.mjs` |

**Root-Galerie prüfen** (schreibt `evidence/gallery/checks.json`, `report.md` und zwei
Galerie-Screenshots unter `evidence/gallery/png/`):

```bash
cd docs/design/2026-12-full-reset
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node evidence/gallery/gallery-check.mjs'
```

Der Check startet selbst einen lokalen Static-Server auf `127.0.0.1` (ephemerer Port),
blockiert und zählt externe Requests, prüft 1440×900 / 1024×768 / 390×844 in Dark/Light
auf Konsole-/Page-Fehler, Overflow, geladene Bilder, interne Links/Dateien,
WCAG-AA-Kontraste, 44-px-Touch-Ziele, Reduced Motion sowie Öffnen/Schließen der
Lightbox per Esc inklusive Fokusrückgabe. Aktueller Lauf: **18/18 Checks PASS,
0 offene Befunde** — 212/212 Screenshots geladen, 10.656 Textknoten (min.
Kontrast 5,42:1, 0 Verstöße), 650 Touch-Ziele (0 Verstöße), 308 Links (0 defekt,
0 extern), 0 Overflow, 0 Konsole-/Page-Fehler.

## Kurzfassung Audit / QA / Empfehlung

- **Audit (`AUDIT.md`, Stand 2026-12-21, HEAD `6c0e95c`):** Die App wirkt „wie eine
  Debug-Konsole“: mobile Topbar-Steuerungen liegen außerhalb des Viewports (U1, 390 px:
  scrollWidth 770), bei 1024 px läuft die Topbar über (U2, +74 px), der Composer
  kollidiert mit dem Dateipanel (U3, 49 px Überlappung), 67 Tab-Stops vor der
  Composer-Textarea (U4), viele Touch-Ziele unter 44 px (U5), Kalender-Beschnitt mobil
  (U6), 22 Settings-Nav-Punkte (U7), zusätzlich Mikrotypografie (A1), zu schwache
  Kontraste (A2), Leerzustände/Noise/Sprachmix (A3–A5).
- **QA (`evidence/qa/report.md`, Stand 2026-12-21T21:41:41Z):**
  **6/6 Konzepte bestehen alle Kriterien mit Gesamt PASS** (Atelier, Kommandobrücke,
  Studio Noir, Broadsheet, Mosaik, Kairos), 0 offene Verstöße. Kommandobrücke besteht
  auch Overlay-A11y (6 Loads mit offenem Nav-Overlay, 128 verdeckte Controls, 128/128
  `inert`/`aria-hidden`, 0 Befunde). Alle sechs bestehen Offline (0 externe Requests),
  0 Konsole-/Page-Fehler, 0 Overflow in 24 Loads, 0 Touch-Verstöße, 0
  DOM-Kontrastverstöße (0 unbestimmt): Atelier 2.508 Textknoten (min. 5,28:1),
  Kommandobrücke 3.334 (4,63:1), Studio Noir 1.838 (5,31:1; 20 Token-Paare PASS),
  Broadsheet 3.434 (4,53:1), Mosaik 1.888 (4,78:1; 2 Token-Paare PASS), Kairos 2.056
  (4,72:1; 1 Token-Paar PASS). Deklarierte Token-Paare: bei Atelier, Kommandobrücke
  und Broadsheet n/a (keine expliziten Hex-Paare in `CONCEPT.md`). Alle PNG-Sets sind
  frisch; Atelier liefert 12/12 neu erzeugte PNGs (neuestes 21:25Z nach `styles.css`
  21:04Z). Die Root-Galerie selbst besteht die QA (0 externe Requests, 0 Errors, 0
  Overflow, 93 Bilder, 31 interne Links, 150 Controls 0 Verstöße, 6.588 Textknoten,
  Lightbox-Esc 3/3). Die Divergenz-Heuristik meldet **0 Skin-Nähe-Fälle** über alle
  15 Paare.
- **Empfehlung (historisch):** **Kommandobrücke** als Gesamtkonzept; **Atelier** als
  ruhige Lese-/Schreibalternative; **Broadsheet** für maximale Ops-Dichte. Die
  endgültige Auswahl und die offenen Produktfragen stehen in `DECISIONS.md`.
- **Owner-Direktfreigabe 2026-12-21 (Nachtrag):** **Atelier v2** gewählt,
  **Atelier × Original × Mosaik** als gleichwertige Konzeptoption; unabhängige QA für
  beide unter `evidence/qa/atelier-v2/checks.json` und `report.md` (QA-Worker
  `qa-atelier-v2`): Mix 18/18 PASS (2026-12-21T23:12:30Z, 146,0 s), Atelier v2
  18/18 PASS (2026-12-21T23:23:42Z, 137,1 s inkl. `gallery`).
  Produktionsplan: `evidence/prod-plan/DOSSIER.md`; Deploy-Status noch **nicht deployt**.

## Evidenz & Grenzen

- `evidence/ist/` — Ist-Audit: Screenshots des lokalen Produktionsbuilds,
  `measurements.json`, `measurements-extra.json`, `README.md`.
- `evidence/qa/` — unabhängige QA: `report.md`, `results.json`, `qa.mjs`, `report.mjs`,
  `refresh.mjs`, `png-stats.mjs`, `README.md`.
- `evidence/toolchain/` — Nachweis der Chrome-for-Testing-/`playwright-core`-Toolchain.
- `evidence/gallery/` — eigener Galerie-Check: `gallery-check.mjs`, `checks.json`,
  `report.md`, 2 Screenshots (aktueller Lauf 18/18 PASS für 8 Konzepte / 212 Shots).
- `concepts/atelier-v2/compare/` und `concepts/atelier-original-mosaik/compare/` —
  unskalierte Side-by-Side-PNGs (`COMPARE.md` + `png/`), in der Root-Galerie unter
  `#side-by-side` auszugsweise gezeigt (20 + 18 Paare, 4 Dreier-Bilder).
- `evidence/qa/atelier-v2/` — unabhängige QA für Atelier v2 und Mix: `report.md`,
  `checks.json`, `results.json`, `results-mosaik.json`, `qa.mjs`, `report.mjs`,
  Kontroll-Screenshots `png/` und `png-mosaik/`.
- `evidence/original-layout/` — Layout-Vertrag und Referenzbelege; `evidence/prod-plan/` —
  Produktions-DOSSIER (`DOSSIER.md`) mit offenen Punkten und Deploy-Kette.
- **Grenzen:** gemessen wurde headless Chromium 157 unter Linux; kein Firefox/Safari,
  kein echtes Mobilgerät, kein Screenreader, keine Performance-/Motion-Messung. Die
  Konzepte sind Click-Dummys mit festen Beispieldaten (21. Dezember 2026) ohne Backend,
  Persistenz oder echte Authentifizierung. Kontrastmessungen behandeln Farbverläufe/
  Bilder/`backdrop-filter` als „unbestimmt“ (kein PASS); im aktuellen QA-Lauf 21:41:41Z
  waren 0 Textknoten unbestimmt. Die QA-Divergenzstichprobe ist eine quantitative
  Heuristik, kein ästhetisches Urteil.
