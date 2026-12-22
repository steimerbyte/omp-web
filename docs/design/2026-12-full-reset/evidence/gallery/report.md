# Galerie-Evidenz — Root-Galerie Item #114

Stand: **2026-12-21T23:18:27.793Z** (Lauf 2026-12-21T23:18:14.250Z – 2026-12-21T23:18:27.793Z) ·
Ergebnis: **PASS** (18/18 Checks bestanden, 0 offene Befunde)

Dieser Bericht wird von `evidence/gallery/gallery-check.mjs` erzeugt und beschreibt die
Prüfung der Root-Galerie (`index.html`, `gallery.css`, `gallery.js`) im Verzeichnis
`docs/design/2026-12-full-reset/`. Er prüft die Galerie, nicht die acht Konzepte selbst
(deren Messwerte stehen in `concepts/<slug>/checks.json`, `evidence/qa/report.md` für das Archiv und `evidence/qa/atelier-v2/report.md` für Atelier v2 und Mix).

## Aufruf & Toolchain

```bash
cd docs/design/2026-12-full-reset
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node evidence/gallery/gallery-check.mjs'
```

- Node v22.24.0, `playwright-core` 1.65.1, Chrome for Testing 157.0.8103.78 (headless, /home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome)
- Statischer Server: `http://127.0.0.1:46281` (nur `127.0.0.1`, ephemerer Port); alle Requests außerhalb dieser Origin/`data:`/`blob:`/`about:` werden per Route-Interception blockiert und gezählt
- Viewports: 1440×900 (Desktop), 1024×768 (Tablet), 390×844 (Mobil); Themes: Dark, Light (Galerie-Theme-Umschalter); Reduced-Motion-Pässe: 1440×900 Dark und 390×844 Light
- Screenshot-PNGs der Galerie: 1440×900 und 390×844 (Viewport-Screenshots, `fullPage: false`)

## Ergebnis der Checks

| Check | Status | Messung / Detail |
|---|---|---|
| Offline: 0 externe Requests (Galerie) | **PASS** | 0 externe Requests blockiert/gezählt; nur 127.0.0.1:46281, data:, blob:, about: erlaubt |
| Konsole: 0 Errors | **PASS** | 0 console.error-Einträge |
| Page: 0 uncaught Errors | **PASS** | 0 pageerror-Events |
| Laden: 0 fehlgeschlagene Requests / HTTP ≥ 400 | **PASS** | 0 requestfailed, 0 HTTP-Fehler |
| Kein horizontaler Overflow (1440×900, 1024×768, 390×844) | **PASS** | max. Overflow 0.00 px über 6 Szenarien |
| Alle 212 Screenshots im DOM und geladen | **PASS** | desktop-dark:212/212, desktop-light:212/212, tablet-dark:212/212, tablet-light:212/212, mobile-dark:212/212, mobile-light:212/212 |
| Semantik: lang=de, ein h1, 8 Konzept-H2, Skip-Link, Alt-Texte, benannte Controls | **PASS** | h1="omp-web Komplett-Redesign", 8 Sektionen, 0 unbeschriftete Controls |
| WCAG AA Textkontrast (≥4,5:1 normal, ≥3:1 groß) | **PASS** | 10656 Textknoten über 6 Szenarien geprüft, min. 5.42:1, 0 Verstöße |
| Touch-Ziele ≥44×44 px bei 390×844 | **PASS** | 650 Controls in 2 mobilen Szenarien geprüft, 0 Verstöße, min. 83.6×44 px |
| Interne Links/Dateien/Anker gültig, keine externen Links | **PASS** | 308 eindeutige Referenzen geprüft (DOM href/src inkl. CSS/JS/212 PNGs und Markdown-Links), 0 defekt, 0 extern |
| Galerie-Theme-Umschalter (dark ↔ light, Label, aria-label) | **PASS** | {"initialDark":true,"toggledLight":true,"labelLight":"Galerie-Theme: Hell","toggledBackDark":true,"labelDark":"Galerie-Theme: Dunkel","ariaLight":"Theme der Galerie wechseln (aktuell: Hell)"} |
| Screenshot-Filter Alle/Desktop/Mobil (212/127/85, aria-pressed, Status) | **PASS** | {"initialStatus":"212 von 212 Screenshots sichtbar.","initialVisible":212,"mobile":[85,"85 von 212 Screenshots sichtbar."],"desktop":[127,"127 von 212 Screenshots sichtbar."],"all":[212,"212 von 212 Screenshots sichtbar."]} |
| Lightbox: öffnen, Bild/Titel/Alt, Esc/Button/Backdrop, Fokusrückgabe, Pfeiltasten, Fokusfalle | **PASS** | {"opened":true,"titleMatches":true,"srcMatches":true,"altMatches":true,"captionMatches":true,"imgLoaded":true,"closeRect":{"width":48,"height":48},"focusOnClose":true,"closedByEsc":true,"escFocusRestored":true,"closedByButton":true,"buttonFocusRestored":true,"disappearedByBackdrop":true,"arrowTitleMatches":true,"arrowFocusRestored":true,"focusTrapOk":true} |
| Lightbox-Textkontraste (Titel, Beschreibung, Schließen) | **PASS** | [{"id":"lightboxTitle","ratio":15.66,"required":4.5,"fontSize":16,"color":"rgb(238, 243, 250)","background":"rgb(18, 26, 39)"},{"id":"lightboxCaption","ratio":9.8,"required":4.5,"fontSize":14.5,"color":"rgb(183, 195, 214)","background":"rgb(18, 26, 39)"},{"id":"lightboxClose","ratio":15.66,"required":3,"fontSize":26,"color":"rgb(238, 243, 250)","background":"rgb(18, 26, 39)"}] |
| Skip-Link per Tab erreichbar, sichtbar fokussiert, Fokusring | **PASS** | {"focused":{"tag":"a","cls":"skip-link","top":8,"left":8,"width":185.3,"height":45.6,"outlineStyle":"solid","outlineWidth":3},"visibleOnFocus":true,"focusRingVisible":true,"secondFocus":{"tag":"button","cls":"theme-toggle","text":"Galerie-Theme: Dunkel"}} |
| Mobil (390×844, Light): Theme, Filter Mobil, Lightbox geöffnet/geschlossen, kein Overflow | **PASS** | {"theme":"light","themeLabel":"Galerie-Theme: Hell","filter":{"visible":85,"desktopHidden":true,"mobileShown":true,"status":"85 von 212 Screenshots sichtbar."},"trigger":{"title":"Atelier v2 — Chat / Sitzung (Mobil, Dark)","src":"concepts/atelier-v2/png/mobile-chat-dark.png","caption":"Chat mit Session · Zustand ?view=chat&theme=dark"},"opened":true,"title":"Atelier v2 — Chat / Sitzung (Mobil, Dark)","titleMatches":true,"srcMatches":true,"imgLoaded":true,"closeRect":{"width":48,"height":48},"closeInViewport":true,"overflowPxOpen":0,"closedByEsc":true,"focusRestored":true} |
| prefers-reduced-motion: Animationen/Transitions ≤50 ms, scroll-behavior auto | **PASS** | {"motionMax":0,"motionViolations":0,"results":[{"key":"desktop-dark","maxMs":0,"violations":[],"violatingElements":0,"scrollBehavior":"auto","animations":0},{"key":"mobile-light","maxMs":0,"violations":[],"violatingElements":0,"scrollBehavior":"auto","animations":0}]} |
| 2 Galerie-Screenshots erzeugt und PNG-Maße geprüft | **PASS** | [{"file":"png/gallery-desktop-dark-1440x900.png","width":1440,"height":900,"bytes":213231,"viewport":"1440x900","theme":"dark"},{"file":"png/gallery-mobile-light-390x844.png","width":390,"height":844,"bytes":81323,"viewport":"390x844","theme":"light"}] |

## Matrix: Viewports × Themes

| Szene | Viewport | Theme | Overflow | Textknoten | Kontrast min. | Verstöße | Screenshots geladen | Touch geprüft / Verstöße | Min. Touch |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| desktop-dark | 1440x900 | dark | 0 px | 1776 | 6.72:1 | 0 | 212/212 | 0 / 0 | — |
| desktop-light | 1440x900 | light | 0 px | 1776 | 5.42:1 | 0 | 212/212 | 0 / 0 | — |
| tablet-dark | 1024x768 | dark | 0 px | 1776 | 6.72:1 | 0 | 212/212 | 0 / 0 | — |
| tablet-light | 1024x768 | light | 0 px | 1776 | 5.42:1 | 0 | 212/212 | 0 / 0 | — |
| mobile-dark | 390x844 | dark | 0 px | 1776 | 6.72:1 | 0 | 212/212 | 325 / 0 | 83.6×44 px |
| mobile-light | 390x844 | light | 0 px | 1776 | 5.42:1 | 0 | 212/212 | 325 / 0 | 83.6×44 px |

Kontrast-Minimum insgesamt: **5.42:1** bei „Konzeptstand: 2026-12-21 · Galerie: 2026-12-22“ (header, 14.5px/400, rgb(101, 90, 76) auf rgb(236, 230, 218), benötigt 4.5:1).

## Interaktionen

- **Theme-Umschalter:** initial Dark (PASS), Klick → Light + Label „Galerie-Theme: Hell“ (PASS), Klick → Dark + Label „Galerie-Theme: Dunkel“ (PASS).
- **Filter:** initial 212 sichtbar („212 von 212 Screenshots sichtbar.“); Mobil → 85 („85 von 212 Screenshots sichtbar.“, aria-pressed {"all":"false","desktop":"false","mobile":"true"}); Desktop → 127 („127 von 212 Screenshots sichtbar.“); Alle → 212 („212 von 212 Screenshots sichtbar.“, aria-pressed {"all":"true","desktop":"false","mobile":"false"}).
- **Lightbox (<dialog>):** öffnen PASS, Titel/Bild/Alt/Caption passend PASS, Bild geladen PASS (naturalWidth 2056), Fokus auf Schließen-Button PASS (48×48 px), Esc schließt PASS + Fokusrückgabe PASS, Button schließt PASS + Fokusrückgabe PASS, Backdrop-Klick schließt PASS, Pfeiltaste rechts PASS („Original ↔ Atelier v2 — Chat (Desktop 1440 · Dark)“) + Fokusfalle über 6 Tab-Schritte PASS.
- **Lightbox-Kontraste:** #lightboxTitle 15.66:1 (≥4.5:1), #lightboxCaption 9.8:1 (≥4.5:1), #lightboxClose 15.66:1 (≥3:1).
- **Skip-Link:** nach Tab fokussiert PASS, sichtbar (185.3×45.6 px, top 8 px) PASS, Fokusring 3px solid PASS; nächster Tab-Stopp: button.theme-toggle „Galerie-Theme: Dunkel“.
- **Mobil (390×844, Light):** Theme light („Galerie-Theme: Hell“), Filter Mobil 85 sichtbar, Desktop verborgen=true, Lightbox geöffnet PASS („Atelier v2 — Chat / Sitzung (Mobil, Dark)“), Schließen 48×48 px, Overflow offen 0 px, Esc schließt PASS, Fokusrückgabe PASS.

## Reduced Motion

- desktop-dark: max. Animations-/Transition-Dauer **0 ms**, scroll-behavior `auto`, laufende Web-Animations 0, Elemente >50 ms: 0
- mobile-light: max. Animations-/Transition-Dauer **0 ms**, scroll-behavior `auto`, laufende Web-Animations 0, Elemente >50 ms: 0

## Links, Dateien und Quellen

- Interne Referenzen geprüft: **308** (DOM-`href`/`src` inkl. CSS, JS, lokaler Fonts, 212 PNGs, Markdown-Dokumente, Anker); defekt: **0**, externe Links: **0**.
- Manifest-Abgleich: atelier-v2 79, atelier-original-mosaik 41, kommandobruecke 18, atelier 12, broadsheet 14, studio-noir 14, mosaik 18, kairos 16 → Summe 212; DOM-Container mit desktop-dark geprüft.
- Galerie-Screenshots:
  - `evidence/gallery/png/gallery-desktop-dark-1440x900.png` — 1440×900 px, 213231 Bytes (Viewport 1440x900, Theme dark)
  - `evidence/gallery/png/gallery-mobile-light-390x844.png` — 390×844 px, 81323 Bytes (Viewport 390x844, Theme light)
- Datenquellen der Galerie: `concepts/<slug>/manifest.json` (eingebettet in `gallery.js`), `concepts/<slug>/checks.json` (Archiv 2026-12-21; Atelier v2 und Mix 2026-12-21), `evidence/qa/report.md` (Archiv, Stand 2026-12-21T21:41:41Z), `evidence/qa/atelier-v2/report.md` (Atelier v2 + Mix), `AUDIT.md`.

## Methodik

- **Offline:** Jeder Request wird per Playwright-Route abgefangen. Erlaubt sind nur `http://127.0.0.1:<port>/…`, `data:`, `blob:` und `about:`; alles andere wird blockiert und als externer Request gezählt.
- **Kontrast:** Für jeden sichtbaren Textknoten (TreeWalker über `document.body`, ohne `script/style/svg/hidden/geschlossenes dialog`, mit nicht-leeren Client-Rects und `bottom > 0`) werden berechnete Textfarbe und effektiver Hintergrund (erster opaker Vorfahren-Hintergrund, halbtransparente Schichten komponiert) bestimmt und mit der WCAG-2.x-Relativluminanz ins Verhältnis gesetzt. Schwellen: 4,5:1 für normalen Text, 3:1 für großen Text (≥24 px oder ≥18,66 px bei Gewicht ≥700); Alpha von Textfarben wird über den Hintergrund komponiert. Es gab in der Galerie keine Farbverläufe, Hintergrundbilder oder `backdrop-filter`-Flächen im Textpfad; der Lightbox-Bildinhalt selbst (Screenshot-PNGs) wird nicht auf Kontrast geprüft.
- **Touch:** Bei 390×844 werden alle sichtbaren Treffer von `a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]` (nicht in `[hidden]`, geschlossenem Dialog oder off-canvas; Client-Rects mit `bottom > 0`) mit Mindestgröße 44×44 px (Toleranz 43,5 px) geprüft. Der Skip-Link wird im nicht fokussierten Zustand nicht als Touch-Ziel gewertet; im fokussierten Zustand ist er ≥44 px.
- **Overflow:** `max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth`; erlaubte Toleranz 1 px.
- **Bilder:** Alle `img[data-shot-img]` müssen im DOM vorhanden, `complete`, `naturalWidth > 0` und maßgleich mit den `width`/`height`-Angaben des jeweiligen Manifests sein (Atelier v2 enthält 5× 1024×768, die übrigen Desktop-Shots 1440×900, Mobil 390×844); zusätzlich müssen alle Manifest-Dateien und `data-count`-Werte abgedeckt sein.
- **Reduced Motion:** Emulation `prefers-reduced-motion: reduce`; für alle Elemente werden berechnete `animation-duration`/`transition-duration` (inkl. Listen) geparst; max. 50 ms erlaubt, `scroll-behavior: auto`, 0 laufende Web-Animations.
- **Links:** Alle `href`/`src` werden gegen das Wurzelverzeichnis der Galerie aufgelöst (Data-/Blob-URIs ausgenommen); Anker müssen auf existierende `id`s zeigen; externe URLs oder Nicht-Datei-Schemata gelten als Verstoß gegen die Offline-Anforderung. `evidence/gallery/report.md`, `checks.json` und die beiden PNGs werden von diesem Lauf selbst erzeugt und daher als gültige Ziele akzeptiert.
- **Lightbox:** Natives `<dialog>` wird per Klick auf eine Screenshot-Kachel geöffnet; geprüft werden Titel, Bild-`src`/`alt`/Ladezustand, Caption, Fokus auf den Schließen-Button, Esc (`cancel`/`close`), Schließen-Button, Backdrop-Klick, Pfeiltaste rechts, Fokusrückgabe an den Auslöser und Fokusverbleib im Dialog über 6 Tab-Schritte.

## Grenzen

- Gemessen wurde **headless Chromium** (Chrome for Testing 157, Linux) mit emulierten Viewports und `deviceScaleFactor: 1`; kein Firefox/Safari, kein echtes Mobilgerät, kein Screenreader, keine echte Tastatur-/Touch-Hardware.
- Keine Performance-/LCP-/Speicher-Messung; 212 PNGs werden eager geladen, was auf dem Host unkritisch ist, aber keine Produkt-Messung ersetzt.
- Kontrastprüfung deckt sichtbare Textknoten im DOM ab; Text in Screenshot-PNGs, Canvas/SVG-Grafik, Pseudo-Element-Inhalte (keine vorhanden) und Nicht-Text-Kontraste (z. B. Rahmen) sind nicht Teil der AA-Textprüfung. Die Galerie nutzt dafür getrennte Tokens; Rahmen-/Flächenkontraste sind nicht als WCAG-1.4.11-Nachweis erhoben.
- Die Offline-Blockade prüft die Galerie; die Konzepte haben eigene `checks.json` und die unabhängigen QA-Berichte (`evidence/qa/report.md` für das Archiv, `evidence/qa/atelier-v2/report.md` für Atelier v2 und Mix).
- Der QA-Bericht für das Archiv liegt in der Fassung 2026-12-21T21:41:41Z vor (6/6 Konzepte PASS); die unabhängige QA für Atelier v2 und Mix liegt unter `evidence/qa/atelier-v2/checks.json` + `report.md` vor (QA-Worker `qa-atelier-v2`): Mix 18/18 PASS (Lauf 2026-12-21T23:12:30Z), Atelier v2 17/18 PASS (Lauf 2026-12-21T23:14:52Z), offen nur `gallery` (Galerie-Probe öffnete die Lightbox wegen `scroll-behavior: smooth` nicht; Smooth-Scroll in `gallery.css` entfernt, Galerie-Nachlauf durch `qa-atelier-v2` läuft).

## Offene Befunde

Keine — alle Checks der Galerie bestanden.

## Artefakte

- `evidence/gallery/checks.json` — maschinenlesbares Ergebnis (Summary, Checks, Szenarien, Interaktionen, Reduced Motion, Links, Issues)
- `evidence/gallery/report.md` — dieser Bericht
- `evidence/gallery/png/gallery-desktop-dark-1440x900.png`, `evidence/gallery/png/gallery-mobile-light-390x844.png` — Galerie-Screenshots
- `evidence/gallery/gallery-check.mjs` — Prüfskript (dieser Lauf)
