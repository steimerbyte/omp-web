# QA / Render-Validator – Item #114 (omp-web Komplett-Redesign)

Unabhängige Prüfung aller Konzepte unter `docs/design/2026-12-full-reset/concepts/<slug>/`
sowie der Root-Galerie (`index.html`, `README.md`, `COMPARISON.md`, `DECISIONS.md`).
Der Validator nutzt ausschließlich lokale Dateien, einen temporären Server auf `127.0.0.1`
und blockiert/protokolliert jeden externen Request. Er ändert keine Konzept- oder Root-Dateien.

## Dateien

| Datei | Zweck |
|---|---|
| `qa.mjs` | Headless-Prüfung (Chrome for Testing + playwright-core 1.65.1) inkl. lokalem Statik-Server, Request-Blocking, DOM-Messungen, Fokus-/Reduced-Motion-Tests, PNG-/manifest-Prüfung, Galerie-Check |
| `png-stats.mjs` | PNG-IHDR + Pixel-Statistik via `sharp` (Luminanz-Stddev, Farbanzahl, Dominanz, Blank-Erkennung) |
| `refresh.mjs` | aktualisiert Datei-/Token-Paar-/PNG-Aktualitäts-/Runtime-Zusammenfassungen und `criteria` in vorhandenen Rohdaten ohne Browser-Neulauf (meldet `RUNTIME CHANGED` bei Hash-Abweichung) |
| `report.mjs` | erzeugt `results.json` und `report.md` aus den Rohläufen unter `/tmp/omp-web-reset/qa-scratch/` |
| `results.json` | maschinenlesbare Ergebnisse (Kriterien, Messwerte, Verstöße, Divergenz, Galerie) |
| `report.md` | deutscher Prüfbericht (Gesamtmatrix, Details je Konzept, Verstöße, Divergenz, Galerie) |

Rohdaten je Lauf: `/tmp/omp-web-reset/qa-scratch/raw-<slug>.json`, `raw-gallery.json`
(Snapshot-Hash erlaubt Erkennung nachträglicher Änderungen).

## Voraussetzungen

- Node.js ≥ 20 (getestet: v22.24.0), keine Installation nötig.
- `playwright-core` 1.65.1 und `sharp` aus Repo-`node_modules`.
- Chrome/Chromium: `/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome`
  (Fallback `CHROME_BIN`; siehe `../toolchain/probe.md`). Kein Browser-Download.

## Ausführung (aus dem Repo-Root)

```bash
# Ein Konzept vollständig prüfen (24 Loads + Fokus + Reduced Motion + PNGs):
taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --concept atelier

# Root-Galerie prüfen:
taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --gallery

# Alles prüfen:
taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --all --gallery

# Status der Konzepte anzeigen (keine Browserstarts):
node docs/design/2026-12-full-reset/evidence/qa/qa.mjs --list

# Bericht + results.json neu erzeugen:
node docs/design/2026-12-full-reset/evidence/qa/report.mjs
```

`taskset -c 0,1` hält die CPU-Last auf 2 Kernen (Hausregel). Es findet kein Build/Compile statt;
der globale Build-Lock ist daher nicht erforderlich. Laufzeit: ca. 55–110 s pro Konzept (24 Loads + Fokus/Motion).
Die QA-Schreibausgaben beschränken sich auf `evidence/qa/` und `/tmp/omp-web-reset/qa-scratch/`.

Test gegen ein Fixture außerhalb des Repos: `QA_RESET_ROOT=/tmp/... node .../qa.mjs --concept <slug>`.

## Prüfkriterien

1. **Pflichtdateien:** `CONCEPT.md`, `index.html`, `manifest.json`, `checks.json` vorhanden; JSON gültig.
2. **PNG-Set:** ≥ 12 PNGs unter `png/`; Desktop 1440×900 für `chat`, `nav`, `calendar`, `settings` je dark+light;
   Mobil 390×844 für `chat` dark+light + zweite Ansicht dark+light; alle > 20.000 Bytes; keine leeren/
   einfarbigen Bilder (σLum, Farbanzahl, Dominanzanteil über `sharp`-Dekodierung). Screen/Theme werden aus
   `manifest.json` + Dateinamen inferiert (Login zählt zu Settings).
3. **Offline:** Jeder Request muss `127.0.0.1:<port>`, `localhost:<port>`, `data:`, `blob:` oder `about:` sein;
   andere Requests werden per Route blockiert und als Verstoß gelistet (inkl. Websockets).
4. **Errors:** 0 Console-Errors, 0 Page-Errors, 0 fehlgeschlagene lokale Requests/HTTP ≥ 400, 24/24 Loads ok.
5. **Overflow:** `documentElement.scrollWidth <= innerWidth + 1` in allen 24 Loads (3 Viewports × 2 Themes × 4 Screens).
6. **Mobile-Touch-Targets:** 390×844, interaktive Controls ≥ 44×44 CSS-px (Toleranz 43,5 px), unabhängig vom
   aktuellen Scroll-Clipping; Checkbox/Radio wird über Input selbst, umschließendes `<label>` und `label[for]`
   bewertet (größtes zugehöriges Klickziel); textuelle Inline-Links im Fließtext ausgenommen; Verstöße mit
   Selektor + Maß.
7. **Kontrast (DOM, maßgeblich):** WCAG AA 4,5:1 (3:1 für ≥ 24 px bzw. ≥ 18,66 px bold) für sichtbare
   Textknoten/Placeholders gegen effektiven (compositing) Hintergrund (opake feste Descendant-Hintergründe
   überdecken Ancestor-Gradienten); Texte über sichtbarem `background-image`/Gradient/`backdrop-filter` werden
   als „unbestimmt“ ausgewiesen und nicht als FAIL gewertet; Unbestimmt-Anteil > 10 % wird in der Matrix mit ⚠
   markiert. **Token-Paare (deklariert)** werden separat nachgerechnet und ausgewiesen: nur Zeilen aus expliziten
   Kontrasttabellen (Header `Paar`/`Kontrast` bzw. fg- und bg-Spalte) oder Formulierungen `#fg auf #bg`;
   Palettentabellen mit zwei Theme-Spalten (`Token | Dark | Light`, `Farbe | Dunkel | Hell`) werden **nie** als
   fg/bg-Paar interpretiert. Token-Paare fließen nicht in das DOM-Gesamturteil ein.
8. **Tab-Fokus:** Tastatur-Tab bis zum ersten Button/Input; sichtbarer Stil (outline/box-shadow/border/bg/color)
   im Vergleich vor/nach Fokus; 10 Loads pro Konzept.
9. **prefers-reduced-motion:** Emulation `reduce` + Reload; keine `animationDuration`/`transitionDuration` > 0,05 s
   und keine laufenden Animationen (`document.getAnimations()`, nur Dauer > 50 ms; 0,01-ms-Reset-Transitions zählen
   nicht); 10 Loads pro Konzept.
10. **Layout-Stichprobe:** Elemente außerhalb des Viewports (ohne Scroll-/Clip-Container; absichtlich off-canvas
    positionierte `position:absolute|fixed`-Elemente wie Skip-Links mit `left:-9999px` oder geschlossene Drawer
    außerhalb des Viewports ausgenommen), überlappende Controls (sichtbare, auf Scroll-Container geklemmte Rects;
    ohne Parent/Child-/Label-Geschwister; Controls, deren Mitte von einem offenen Overlay/Drawer/Scrim verdeckt
    ist, zählen nicht als Überlappung – kleine FABs sind keine Overlays und bleiben echte Überlappungen),
    abgeschnittene Texte (ohne Ellipsis; `-webkit-line-clamp` zählt als bewusste Kürzung), kaputte `<img>`.
11. **Overlay-A11y:** offene Overlays/Drawer/Scrims (modal-artige Klasse/Rolle oder großflächige
    `position:fixed|absolute`-Ebene mit hohem z-index) werden erkannt; verdeckte Hintergrund-Controls werden nur
    bei `inert` oder `aria-hidden="true"` ausgeschlossen; fehlt beides, eigener Befund (nicht Überlappung).
12. **PNG-Aktualität:** mtime-Abgleich — PNGs älter als die neueste HTML/CSS/JS-Datei werden als Auffälligkeit
    „PNG-Set älter als Code“ ausgewiesen (kein Formatfehler, aber Drift-Risiko).
13. **Root-Galerie:** 3 Viewports (1440×900, 1024×768, 390×844) × Dark+Light (Theme-Toggle): offline,
    0 Errors, kein Overflow, alle `<img>` laden (`naturalWidth > 0`, inkl. Lightbox-Bild), alle relativen Links
    (HTML + Markdown) zeigen auf existierende Dateien, keine externen Links; Touch ≥ 44 px (390, dark+light),
    Kontrast nach WCAG AA über alle 3 Viewports dark+light; Lightbox-Test: echter Klick auf sichtbaren
    `[data-lightbox]`-Trigger öffnet `<dialog id="lightbox">`, Bild lädt, `Escape` schließt.
14. **Divergenz-Stichprobe:** quantitative Heuristik für Skin-Verdacht aus Display-/H1-Typografie
    (Familie/Klasse/Skala), Layout-Paradigma (Nav-Muster/Dichte), These-Jaccard (nur bei beidseitiger
    CONCEPT.md), Palette (Akzent gewichtet) und Radien. Gemeinsame neutrale Body-Schrift (Inter/system-ui)
    zählt nicht als Ähnlichkeit; Skin-Verdacht nur bei Display-Typo + Layout/Paradigma (oder Gesamt ≥ 0,78).

## Hinweise

- Konzepteigene `checks.json`/`manifest.json` werden nur auf Existenz/JSON-Gültigkeit und informativ geprüft;
  maßgeblich ist ausschließlich die eigene Messung.
- `manifest.json`-Metadaten werden best-effort gelesen; falls Screen/Theme nicht ableitbar sind, wird dies
  als Hinweis gemeldet (keine stillschweigende Annahme).
- Der Bericht wird nach Abschluss aller Prüfläufe mit `report.mjs` erzeugt.
