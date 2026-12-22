# QA-Harness — Item #114 / Atelier v2 + atelier-original-mosaik

Eigenständige, unabhängige Prüfung der Konzepte `concepts/atelier-v2/` und `concepts/atelier-original-mosaik/`
gegen den Original-Vertrag (`evidence/original-layout/layout-contract.json`) und die Anforderungen aus Item #114.
Derselbe Harness wird per `--concept <slug>` auf das jeweilige Konzept angewandt (Default `atelier-v2`).
Der Harness schreibt ausschließlich in diesen Ordner; Builder-Dateien (`checks.json`, `manifest.json`,
Builder-PNGs) werden nur als Cross-Check gelesen, nie als Wahrheit übernommen.

## Aufruf

```bash
# Atelier v2 voll inkl. Root-Galerie-Gegenprüfung (finaler Root-Stand, gallery = PASS)
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs --gallery-check'

# Atelier v2 ohne Galerieprüfung (Gallery-Kriterium bleibt AUSSTEHEND)
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs'

# atelier-original-mosaik voll (→ results-mosaik.json, png-mosaik/, checks.json-Eintrag; keine Galerie-Prüfung)
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs --concept atelier-original-mosaik'

# schneller Lauf ohne Screenshots/Galerie
flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs --no-shots --no-gallery'

# Report aus results.json + results-mosaik.json neu rendern (beide Abschnitte)
node docs/design/2026-12-full-reset/evidence/qa/atelier-v2/report.mjs
```

Artefakte: `results.json` (Atelier v2), `results-mosaik.json` (atelier-original-mosaik), `checks.json`
(kombiniert: `concepts["atelier-v2"]` + `concepts["atelier-original-mosaik"]` mit je einem Verdikt),
`report.md` (Abschnitte `## Atelier v2` und `## atelier-original-mosaik`), `png/*.png` (eigene
Kontroll-Screenshots v2), `png-mosaik/*.png` (eigene Kontroll-Screenshots Mosaik), `png-stats.mjs`
(PNG-Decoder/Stats), `qa.mjs`, `report.mjs`.

Parametrisierung: `--concept <slug>` wählt `concepts/<slug>` (oder `QA_CONCEPT_DIR`), schreibt
`results-<key>.json` (`atelier-v2` → `results.json`, `atelier-original-mosaik` → `results-mosaik.json`),
eigene Kontroll-PNGs (`png/` bzw. `png-mosaik/`) und ergänzt/überschreibt den eigenen Eintrag in `checks.json`
(der andere Konzept-Eintrag bleibt erhalten). `meta.conceptDir`/`meta.resultsFile` dokumentieren die Wahl.
Die erforderlichen Screenshots sind die im **Manifest des jeweiligen Konzepts** gelisteten PNGs (kein hartes
79/41): Existenz, Decoder-Maße, Manifest-Maße/-Bytes, nicht leer, keine ungelisteten Dateien.

## Was geprüft wird

1. **Statik:** Pflichtdateien (`index.html`, `manifest.json`, `checks.json`, `CONCEPT.md`; beim Mosaik zusätzlich
   `mix.css`), JSON-Validität, keine externen URLs im Code, keine Secret-Muster, alle im Konzept-Manifest
   gelisteten PNGs (Decoder-Dimensionen vs. Manifest-Bytes/-Dimensionen, nicht leer, keine fehlenden/ungelisteten),
   SHA-256 der Kernartefakte.
2. **Laufzeit offline (Chromium headless via playwright-core):** 127.0.0.1-Server um `concepts/`, alle externen
   Requests per Routing blockiert, WebSockets gezählt, Console-/Page-Errors und lokale Request-Fehler gesammelt.
   Matrix aus Screens (`?view=…` inkl. Probe-Screens `chat-empty`, `explorer-file-open`) × Viewports
   (1440×900, 1024×768, 390×844) × Themes (dark/light).
3. **Layout/Theme:** horizontaler Overflow, Offscreen-Controls (ohne off-canvas Drawer/Skip-Links), abgeschnittene
   Texte (ohne Ellipsis/line-clamp), Overlaps, kaputte Bilder, Theme-Anwendung.
4. **Kontrast (WCAG AA):** komponierte effektive Farben entlang der Elternkette (Alpha, Gradients, Placeholder);
   unbestimmbare Fälle (url()-Bilder, backdrop-filter, background-clip:text) werden als „unbestimmt“ gezählt.
5. **Touch (390×844):** sichtbare Controls ≥ 44×44 px (Toleranz 43,5), Checkbox/Radio über Label, Inline-Links
   im Fließtext ausgenommen.
6. **Fokus & Reduced Motion:** sichtbarer Fokusstil, `prefers-reduced-motion: reduce` (keine Animation/Transition > 0,05 s).
7. **Overlay-A11y:** inert/aria-hidden des Hintergrunds, Fokus im Overlay, Tab-/Shift+Tab-Falle, Esc schließt,
   Fokus-Rückgabe an den Auslöser (Fallback: sichtbarer Fokus, wenn Opener nach Schließen unsichtbar ist).
8. **Interaktionen:** Theme-Toggle, Rail-Navigation/Sidebar-Toggle, Kalender Monat/Woche/Tag + Day-Sheet +
   Event-Dialog, Settings öffnen/schließen/Tab-Wechsel (auch 1024), Explorer-Datei + Composer-U3 (473 px),
   Lightbox (Session `long`), Composer senden/Quick-Phrase, mobile Nav-Grid/Drawer (auch Settings mobil).
9. **Layout-Invarianten:** Rail 72, Sidebar 320, Topbar 48, Chat-Inhaltsspalte 760 (`chatHistory`), Main-Spalte
   (`chatColumn`) inkl. Explorer 473, Kalender 7×6 Mo–So, Settings `min(1180px, 95%)` 3-spaltig mit Footer
   Abbrechen/Speichern, Login-Karte zentriert, mobiles Nav-Grid 3×3, Day-Sheet, Monatsraster erhalten.
   Abweichungen werden nur akzeptiert, wenn `CONCEPT.md` sie als Mini-Abweichung dokumentiert.
10. **Button-/Control-Parity:** je Screen-Key des Vertrags (`buttonLabels`) wird die v2-URL (Query-Parameter)
    geladen und die sichtbaren Controls/Labels im DOM gesammelt; Vergleich normalisiert (Umlaute, Quotes, Alias-Regexe
    für abstrakte Vertrags-Deskriptoren/Marker) inkl. visueller Reihenfolge je Zone (Rail/Sidebar/Main/Datei-Pane).
    Vertrags-Keys, die nur `[screenshot]`-Platzhalter enthalten, werden als `SKIP` ausgewiesen.
11. **Root-Galerie (nur Atelier v2):** `index.html`/`gallery.js`/`gallery.css` gegenprüfen (Offline,
    Console-/Page-Errors, Overflow, Bilder, Links/Anker, Touch, Kontrast, Lightbox öffnen + Esc schließen).
    Die Prüfung läuft mit `--gallery-check`; ohne Flag wird das Kriterium als `AUSSTEHEND` geführt. **Finaler
    Root-Stand (8 Konzepte / 212 Shots, `#auswahl`, Side-by-Side) mit `--gallery-check` geprüft: PASS** —
    3/3 Viewports offen, 0 externe Requests, 0 Console-/Page-Errors, 0 Overflow, 255 Bilder / 0 kaputt,
    46 interne Links / 0 fehlend / 0 extern / 0 fehlende Anker, 652 Touch-Ziele (326 je Theme, 390×844) / 0 Verstöße,
    1.777 Textknoten pro Theme-Load (3×2 = 10.662) / 0 Verstöße / 0 unbestimmt, Lightbox 3/3 geöffnet + 3/3
    per Esc geschlossen. Für das Mosaik-Konzept ist die Root-Galerie kein Kriterium (`--no-gallery`-Semantik).
12. **Mosaik-Guards (nur `--concept atelier-original-mosaik`):** eigener Kriterienpunkt `mosaik_guards` mit 9 Checks
    (Details unten).

## Harness-Annahmen (dokumentiert, um Fehlklassifikationen zu vermeiden)

- **`chatColumn` vs. `chatHistory`:** `chatColumn` ist die Main-Spalte (`#main-content`; Original: 1048 px, mit
  Explorer 473 px), `chatHistory` die Inhalts-Spalte (Original: 760 px). Die Invariante `chat_column_760` misst
  `chatHistory`, die U3-Invariante den Composer in `chatColumn`.
- **Off-canvas / versteckte Controls:** Elemente mit `right <= 0` oder unter `inert`/`aria-hidden` werden nicht als
  Offscreen-/A11y-Verstoß gewertet (mobiler Drawer `translateX(-104%)`).
- **Overlay-verdeckte Controls:** Bei offenem Overlay werden Controls hinter dem Overlay nicht als Overlap gezählt.
- **Dekoration:** rein dekorative `aria-hidden`-Elemente (Watermark, Brand) werden nicht als Text/Kontrast gewertet.
- **Label-Vergleich:** Reine `[screenshot]`-Vertrags-Keys → `SKIP`; abstrakte Deskriptoren (z. B. „Theme-Umschalter“,
  Kebab `…`, Icon-Only `‹`/`›` → aria-label „Zurück“/„Weiter“, `STATS` → „Statistik“) matchen per Alias auf konkrete
  v2-Labels/Marker; doppelte Labels dürfen mehrfach verwendet werden. Deaktivierte Controls (z. B. „Sign in“ ohne
  Eingabe) bleiben im Parity-Set (Präsenz/Label/Reihenfolge), werden als `disabled` geführt. Kurze Vertragslabels
  matchen nicht als Substring in langen Transkript-/Antworttexten.
- **Reihenfolge:** DOM-Reihenfolge je sichtbarer Zone (linke Chrome / Hauptspalte / Dateipane; mobil `all`) statt
  Bildschirm-y, damit Scroll-Position im Transkript die Prüfung nicht verfälscht. `Senden` ist in der Hauptzone
  positionsflexibel: Original-Screenshot zeigt den Button rechts in der Textarea-Zeile (vor dem Footer), während
  `buttonLabels.explorer-file-open` ihn am Listenende führt. Ebenso flexibel: `+ Neues Projekt` (Header rechts; der
  Vertrag listet es nach den Filter-Tabs). Bei doppelten Labels (z. B. Day-Sheet „Schließen“ oben/mitte) wird die
  nächste passende Occurrence nach dem letzten Treffer bevorzugt.
- **Tool-Skripte:** `render.mjs`/`verify.mjs` im Konzeptordner sind Build-/Prüfwerkzeuge, kein ausgelieferter
  Runtime-Code; ihre lokalen `127.0.0.1`-Server-URLs und synthetischen Test-Slugs (`sk-…`) werden nicht als
  externe URLs/Secrets gewertet (`static.scan.toolingSkipped`). `fonts/OFL-*.txt`-URLs sind Doku (nicht Code).
- **Secret-Muster `openai-key`:** wird nur auf echte Schlüsselformen angewandt (legacy `sk-[A-Za-z0-9]{20,}` ohne
  Bindezeichen oder `sk-proj-`/`sk-svcacct-`/`sk-admin-`-Präfix). Bindestrich-Test-IDs wie
  `sk-dialog-open-esc-focus-restore` im Builder-`checks.json` sind keine Schlüssel.
- **Nav-Grid-Kacheln:** Für die 3×3-Invariante zählen die sichtbaren `.mnav-cell`-Kacheln; der dokumentierte
  Schließen-Button („Navigation schließen“, 44 px) im Kopfstreifen über dem Raster ist kein Tile und wird separat
  als Kopfstreifen-Ausnahme (nur Mosaik-/v2-Fix) erfasst.
- **Manifest-gelistete PNGs:** Pflicht-Screenshots = alle `manifest.screenshots`-Dateien des jeweiligen Konzepts
  (v2: 79, Mosaik: 41); `desktop-chat-dark.png` ist nur noch Bestandteil davon, keine separate Hartbedingung.
- **Fokus-Rückgabe:** Wenn der Opener nach Overlay-Schluss unsichtbar ist (z. B. Settings aus schließendem mobilen
  Nav-Grid), gilt Fokus auf einem sichtbaren Nicht-`body`-Fallback als bestanden; Grund wird im Ergebnis vermerkt.
- **Galerie-Lightbox-Probe:** Der Lightbox-Trigger (`button.shot-btn[data-lightbox]`, erstes sichtbares Element)
  wird per DOM-`.click()` ausgelöst (robust gegen `scrollIntoView`-Timing; Mauskoordinaten nur als Fallback).
  Für „geöffnet/geschlossen“ zählen nur Lightbox-Wurzeln (`dialog#lightbox` bzw. Element mit `lightbox`-ID/Klasse
  oder `aria-labelledby="lightboxTitle"`), **nicht** die inneren `.lightbox-*`-Kinder (Wrapper/Close-Button/
  Figure), die nach dem Schließen `display:flex` behalten. Diese Fehlklassifikation (`lightboxEscClosed: 0`
  trotz `dialog.open=false`, `display:none`) wurde behoben; final: 3/3 geöffnet + 3/3 per Esc geschlossen.
  Der Integrator hat `gallery.css` zudem von `scroll-behavior: smooth` bereinigt.
- **Eigene Screenshots:** `png/<vp>-<screen>-<theme>.png` (v2) bzw. `png-mosaik/<vp>-<screen>-<theme>.png`
  (Mosaik) sind Browser-Captures des Harness (kein Kopieren von Builder-PNGs).
- **Kontrast/Touch/Overlay-Härtung Fix-Runde:** `.bc-sep`-Trenner sind jetzt dekorativ/aria-hidden; `#skill-select`
  mobil ≥44 px; Event-Dialog-/Drawer-Fokusrückgabe und Nav-Grid-Dialogfalle sind gefixt; Settings ist 3-spaltig
  (`.settings-modal.has-providers`).

## Mosaik-Guards (`--concept atelier-original-mosaik`)

Der Mosaik-Lauf prüft zusätzlich die Konzept-Ansprüche aus `concepts/atelier-original-mosaik/CONCEPT.md`
(`mosaik_guards` = 9 Checks; alle müssen PASS sein):

1. `mix_css_link_order` — `mix.css` ist im `index.html` nach `styles.css` eingebunden.
2. `mix_css_additive` — geparst werden alle `mix.css`-Regeln (inkl. `@media`): keine Chrome-Regel
   (`#rail`, `#session-sidebar`, `#topbar`, `#composer*`, `#cal-month-grid`, `#cal-week-grid`, `#cal-day-grid`,
   `#mobile-nav-grid`, `#file-pane`, `.rail/.sidebar/.topbar/.composer/.mobile-nav`) darf `.mix-*`-Selektoren
   oder strukturelle/Hide-Properties enthalten; original-getargetete Regeln ohne `.mix-` dürfen nichts verstecken
   (`display:none`, `visibility:hidden`, `opacity:0`). Erlaubt und gelistet: `#cal-month-grid .cal-chip`
   (`border-radius: 6px`, material-only, kein Mix-Widget).
3. `pngs_manifest_complete` — 41 Manifest-Screenshots = 41 Dateien in `png/`, alle vorhanden, Maße/Bytes/Decoder ok,
   keine ungelisteten.
4. `no_mix_in_chrome_dom` — 12 Probe-States (Desktop: projects/stats/scheduled/chat/calendar/day-sheet/explorer/
   settings; Mobil: projects/chat/nav offen/drawer offen): **0** `[class*="mix-"]` in Rail, Sidebar (auch Drawer),
   Topbar, Composer, Kalender-Grids, Settings-Modal, Mobile-Nav-Grid, File-Pane.
5. `mix_only_in_content` — jedes `[class*="mix-"]`-Element liegt in `.view-projects`, `.view-stats`,
   `.view-scheduled` oder `#day-sheet` (0 außerhalb; erwartet 121 Elemente, Verteilung 43/77/1).
6. `mix_blocks_present` — additive Mosaik-Blöcke sichtbar/gerendert: 5 Projekt-Widgets, 7 KPI-Kacheln, 3 Balken,
   Stats-Hinweis, 3 Bento-Task-Karten, 3 Day-Sheet-Karten (`.ds-row`, über `mix.css` gestylt).
7. `mix_css_loaded` — `mix.css` ist im Browser geladen und wirksam (letztes Stylesheet, Regeln > 0) in allen States.
8. `chrome_geometry_claim` — Chrome-Geometrie gegen Konzept-Anspruch: Rail 72, Sidebar 320, Topbar 48, Main x=392,
   Transcript 760, Explorer-Main 473 + Dateipane 575 rechts, Kalender 42 Zellen/7 Spalten/6 Reihen, Composer bis
   840 zentriert (dokumentierte Atelier-v2-Abweichung), Settings 1180 px/3 Spalten mit sichtbarer Provider-Spalte,
   mobiles Nav-Grid 9 `.mnav-cell`/3×3 + Kopfstreifen-Schließen-Button, mobiler Drawer sichtbar.
   `chrome_controls_unchanged` bündelt Button-Parity 16/16, Interaktionen 9/9, Layout-Invarianten 11/11,
   Overlay-A11y 9/9.

Die Guard-Probe nutzt einen eigenen Wegwerf-Browserkontext (Routing blockiert nicht-lokale Requests), damit die
Daten unabhängig vom Matrix-Browser erhoben werden; `probeExternal` dokumentiert blockierte Fremd-Requests.

## Grenzen

- Click-Dummy ohne Backend/Netz; Toasts sind keine Fehler.
- Kontrast wird in geladenen Screens gemessen, nicht in geöffneten Overlays (dort A11y/Interaktion).
- Motion-Prüfung zählt computed Dauern und laufende Web-Animations; Canvas/JS-Timing nicht.
- Browser-E2E über `playwright-core` + lokales Chromium; kein Safari/Firefox.
