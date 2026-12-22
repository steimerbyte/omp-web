# QA-Bericht — Item #114 / Atelier v2 + atelier-original-mosaik

- **Unabhängiger QA-Harness:** `evidence/qa/atelier-v2/qa.mjs` (parametrisiert per `--concept`), eigenes Browser-Profil, eigener PNG-Decoder (`png-stats.mjs`), 127.0.0.1-Server ohne Netz.
- **Schreibscope:** ausschließlich `docs/design/2026-12-full-reset/evidence/qa/atelier-v2/**`; Konzeptdateien unverändert.
- **Erzeugt:** 2026-12-21T23:24:20.486Z · Node v22.24.0

## Übersicht

| Konzept | Verdikt | PASS | FAIL | AUSSTEHEND | Laufzeit | Ergebnisdatei | Konzeptpfad |
|---|---|---|---|---|---|---|---|
| Atelier v2 | PASS | 18 | 0 | 0 | 137.1 s | results.json | `docs/design/2026-12-full-reset/concepts/atelier-v2` |
| atelier-original-mosaik | PASS | 18 | 0 | 0 | 146.0 s | results-mosaik.json | `docs/design/2026-12-full-reset/concepts/atelier-original-mosaik` |

- **Root-Galerie (gallery):** PASS — {"loads":3,"loadsOk":3,"external":0,"failedLocal":0,"consoleErrors":0,"pageErrors":0,"websockets":0,"overflow":0,"touchViolations":0,"contrastViolations":0,"contrastUncertain":0,"brokenImages":0,"missingLinks":0,"externalLinks":0,"lightboxOpened":3,"lightboxEscClosed":3}.
- **Vertrag:** `evidence/original-layout/layout-contract.json`; Builder-`checks.json`/`manifest.json` dienen nur als Cross-Check, nie als Wahrheit.
- **Kriterien je Konzept:** files_json, offline_static, secrets, pngs, offline_runtime, runtime_errors, themes, overflow_viewport, layout_fidelity, button_parity, contrast, touch, focus, reduced_motion, overlay_a11y, interactions, screenshots_control (+ `mosaik_guards` beim Mosaik-Konzept, + `gallery` nur v2).

## Atelier v2

- **Konzept:** `docs/design/2026-12-full-reset/concepts/atelier-v2` (unabhängig geprüft gegen das, was auf der Platte liegt)
- **Vertrag:** `docs/design/2026-12-full-reset/evidence/original-layout/layout-contract.json` (SHA-256 `5934f9110b296581…`, 81491 B)
- **Erzeugt:** 2026-12-21T23:23:42.921Z · Laufzeit 137.1 s · Node v22.24.0 · Ergebnis: `results.json`
- **Befehl:** `/home/steimerbyte/.local/share/nodejs/node-v22.24.0-linux-x64/bin/node /home/steimerbyte/workspace/omp-web-steimerbyte/docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs --gallery-check`
- **Gesamtergebnis:** PASS — 18 PASS / 0 FAIL / 0 AUSSTEHEND

| Kriterium | Status | Detail |
|---|---|---|
| **files_json** — Pflichtdateien + JSON gültig (manifest.json, checks.json, CONCEPT.md, index.html) | PASS | missing=[] manifestValid=true checksValid=true files=9 |
| **offline_static** — Keine externen URLs in Konzeptquellen | PASS | code-external=0, doc-external=4 |
| **secrets** — Keine Secret-Muster in Konzeptquellen | PASS | secrets=0 |
| **pngs** — PNGs vorhanden/nicht leer/Decoder-Dims/manifest-Bytes (alle im Manifest gelisteten) | PASS | count=79, listed=79, errors=0, missing=0, empty=0 |
| **offline_runtime** — 0 externe Requests/WebSockets im Lauf | PASS | external=0, websockets=0 |
| **runtime_errors** — 0 Console-/Page-Errors, 0 Exceptions, 0 lokale Request-Fehler | PASS | console=0, page=0, failedLocal=0, loadErrors=0 |
| **themes** — Dark/Light werden in allen Läden korrekt gesetzt | PASS | mismatches=0 |
| **overflow_viewport** — Kein horizontaler Overflow / keine offscreen Controls / keine abgeschnittenen Texte/Controls / keine Overlaps / keine kaputten Bilder | PASS | overflow=0, offscreen=0, clipped=0, overlaps=0, brokenImgs=0, maxOverflowPx=0 |
| **layout_fidelity** — Layout-Invarianten gegen Original-Vertrag | PASS | 11/11 Invarianten ok; FAIL: - |
| **button_parity** — Button-/Control-Parity gegen layout-contract.json | PASS | 16/16 Screens ok; FAIL: - |
| **contrast** — WCAG-AA-Kontrast Textknoten/Placeholder (0 Verstöße, 0 unbestimmt) | PASS | violations=0, uncertain=0, minRatio=5.33 |
| **touch** — Touch-Ziele ≥44×44 px bei 390×844 | PASS | checked=410, violations=0 |
| **focus** — Sichtbarer Tastaturfokus | PASS | tests=26, failed=0 |
| **reduced_motion** — prefers-reduced-motion: keine Animation/Transition >0,05 s | PASS | tests=28, failed=0 |
| **overlay_a11y** — Overlay-A11y (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe) | PASS | tests=9, passed=9 |
| **interactions** — Interaktionen (Theme, Rail, Kalender, Dialoge, Settings, Explorer/Lightbox, Composer, Mobile Nav/Drawer) | PASS | tests=9, passed=9 |
| **screenshots_control** — Eigene Kontroll-Screenshots erzeugt | PASS | count=28 |
| **gallery** — Root-Galerie (offline, Errors, Overflow, Bilder, Links, Touch, Kontrast, Lightbox) | PASS | {"loads":3,"loadsOk":3,"external":0,"failedLocal":0,"consoleErrors":0,"pageErrors":0,"websockets":0,"overflow":0,"touchViolations":0,"contrastViolations":0,"contrastUncertain":0,"brokenImages":0,"missingLinks":0,"externalLinks":0,"lightboxOpened":3,"lightboxEscClosed":3} |

#### 1. Statische Prüfung

- **Pflichtdateien/JSON:** missing=[] manifestValid=true checksValid=true files=9; Top-Level-Dateien: CONCEPT.md, app.js, checks.json, fonts.css, index.html, manifest.json, render.mjs, styles.css, verify.mjs
- **Externe URLs:** code=0, doc=4; Tool-Skripte vom Scan ausgenommen: 2; Secret-Muster: 0
- **PNGs (Builder):** 79 Dateien, gelistet=79, ungelistet=0, Fehler=0, leer=0, fehlende gelistete=keine
- **Builder-Cross-Check:** manifest.json gültig=ja (47114 B, screens=23, screenshots=79); Builder-checks.json gültig=ja (8740 B, Top-Keys: slug, tool, date, command, contract, summary, checks)
- **Dokumentierte Abweichungen (CONCEPT.md):** 20 Einträge (u. a. 5. Mikro-Abweichungen (dokumentiert, gemäß MD1–MD9) / ID | Abweichung | Grund | Status | / MD1 | Composer-Footer bricht bei 473 px um (2 Zeilen); im 1024er-Explorer (Chat ~303 px) bis 4 Zeilen, Textarea 78 px hoch | U3: 441/476 px Überlappung; Reihenfolge links (Bild, Datei, Modell) / rechts (Thinking, Rolle, Komprimieren, Signalton, Kontext) bleibt | umgesetzt | / MD2 | Mobile Topbar 2 Zeilen (89 px), Telemetrie/To…)

#### 2. Laufzeitprüfung

- **Läden:** 66/66 ok; externe Requests=0; WebSockets=0; Console-Errors=0; Page-Errors=0; lokale Request-Fehler=0
- **Screens aufgelöst (view):** chat, calendar, scheduled, projects, skills, newsletters, stats, recover, login, chat-empty, explorer-file-open

| Screen | Quelle | URL | ok | textLen | activeView |
|---|---|---|---|---|---|
| chat | source-scan | index.html?view=chat | ja | 2309 | chat, chat |
| calendar | source-scan | index.html?view=calendar | ja | 1112 | chat, calendar |
| scheduled | source-scan | index.html?view=scheduled | ja | 1464 | chat, scheduled |
| projects | source-scan | index.html?view=projects | ja | 1000 | chat, projects |
| skills | source-scan | index.html?view=skills | ja | 1110 | chat, skills |
| newsletters | source-scan | index.html?view=newsletters | ja | 786 | chat, newsletters |
| stats | source-scan | index.html?view=stats | ja | 839 | chat, stats |
| recover | source-scan | index.html?view=recover | ja | 541 | recover |
| login | source-scan | index.html?view=login | ja | 288 | login |
| chat-empty | source-scan | index.html?view=empty | ja | 961 | chat, chat |
| explorer-file-open | source-scan | index.html?view=explorer&file=README.md | ja | 2423 | chat, chat |

- **Matrix/Overflow:** Themes-Mismatches=0; Overflow-Läden=0 (max 0 px); offscreen=0; abgeschnitten=0; Overlaps=0; kaputte Bilder=0; auffällige Läden=0

| Viewport | Theme | Läden | ok | theme-mismatch | overflow |
|---|---|---|---|---|---|
| 1440x900 | dark | 11 | 11 | 0 | 0 |
| 1440x900 | light | 11 | 11 | 0 | 0 |
| 1024x768 | dark | 11 | 11 | 0 | 0 |
| 1024x768 | light | 11 | 11 | 0 | 0 |
| 390x844 | dark | 11 | 11 | 0 | 0 |
| 390x844 | light | 11 | 11 | 0 | 0 |

**Kontrast (WCAG AA, sichtbare Textknoten + Placeholder):**

- Textknoten: 4522; Verstöße: **0**; unbestimmt: **0**; kleinster Kontrast: 5.33 (#6b5f51 auf #f3ede2, 4.5:1, 19×)
- **Verstöße:** keine.

**Touch-Ziele (390×844):**

- Geprüft: 410; Verstöße: **0**; Inline-Links ausgenommen: 0.
- **Verstöße:** keine.

**Fokus & Reduced Motion:**

- Fokus-Tests: 26; bestanden=26; fehlgeschlagen=0
- Reduced-Motion-Tests: 28; bestanden=28; fehlgeschlagen=0
- Theme-Strategie: url; Mismatches=0

#### 3. Layout-Treue (Original-Invarianten)

- Status: **PASS** — 11/11 Invarianten ok; FAIL: -

| Invariante | Titel | Status | Messung/Detail |
|---|---|---|---|
| rail_72 | Rail 72 px breit, links (1440/1024 × dark/light) | PASS | val=[{"vp":"1440x900","theme":"dark","w":72,"x":0},{"vp":"1440x900","theme":"light","w":72,"x":0},{"vp":"1024x768","theme":"dark","w":72,"x":0},{"vp":"1024x768","theme":"light","w":72,"x":0}] |
| sidebar_320 | Sidebar 320 px breit (1440/1024 × dark/light) | PASS | val=[{"vp":"1440x900","theme":"dark","w":320,"x":72},{"vp":"1440x900","theme":"light","w":320,"x":72},{"vp":"1024x768","theme":"dark","w":320,"x":72},{"vp":"1024x768","theme":"light","w":320,"x":72}] |
| topbar_48 | Topbar 48 px hoch (1440/1024 × dark/light) | PASS | val=[{"vp":"1440x900","theme":"dark","h":48,"w":1048},{"vp":"1440x900","theme":"light","h":48,"w":1048},{"vp":"1024x768","theme":"dark","h":48,"w":632},{"vp":"1024x768","theme":"light","h":48,"w":632}] |
| chat_column_760 | Chat-Spalte (Inhaltsbreite) ~760 px (1440 × dark/light) | PASS | val=[{"theme":"dark","w":760,"x":536,"source":"selector","maxWidth":"760px","mainW":1048,"mainX":392},{"theme":"light","w":760,"x":536,"source":"selector","maxWidth":"760px","mainW":1048,"mainX":392}] |
| calendar_7x6 | Kalender Monatsraster 7 gleiche Spalten × 6 Zeilen, Header Mo–So (alle Viewports) | PASS | 6 Kalender-Läden geprüft; Beispiel={"cells":42,"cols":7,"rows":6,"headers":["mo","di","mi","do","fr","sa","so"],"colWidths":[143.8,143.9,143.9,143.9,143.9,143.9,143.9]} |
| settings_window | Settings-Fenster ~min(1180px,95%) 3-spaltig inkl. Footer Abbrechen/Speichern | PASS | rect=1180×855 expectedW=1180; gridCols=3 panelCols=3 ([143,389,615]); buttonsHasAbbrechen=true hasSpeichern=true |
| login_card | Login: zentrierte Karte | PASS | {"x":490,"y":374.3,"w":460,"h":283.6} centerOffsetX=0 |
| nav_grid_3x3 | Mobile Nav-Grid 3×3 (9 Kacheln) | PASS | {"count":9,"cols":3,"rows":3} |
| day_sheet | Day-Sheet öffnet als Overlay im Viewport | PASS | rect={"x":510,"y":297.9,"w":420,"h":304.1} |
| composer_explorer_u3 | Composer bei offenem Explorer (Chat ~473 px): keine überlappenden Controls | PASS | chatCol=473 overlaps=0 ([]) |
| calendar_month_kept | Kalender bleibt Monatsraster (kein Agenda-Ersatz) | PASS | erwartet 42 Zellen je Monatsraster |

#### 4. Button-/Control-Parity gegen layout-contract.json

- Status: **PASS** — 16/16 Screens ok; FAIL: -

| Region | Status | erwartet | beobachtet/Matches | fehlend | Reihenfolge | akz. Abweichungen |
|---|---|---|---|---|---|---|
| chat-session | PASS | 23 | 79 / 23 | – | ok | – |
| chat-empty | PASS | 13 | 61 / 13 | – | ok | – |
| explorer-file-open | PASS | 18 | 80 / 18 | – | ok | – |
| calendar-month | PASS | 10 | 80 / 10 | – | ok | – |
| calendar-week | PASS | 9 | 69 / 9 | – | ok | – |
| calendar-day | PASS | 9 | 59 / 9 | – | ok | – |
| calendar-day-sheet | PASS | 2 | 7 / 2 | – | ok | – |
| calendar-event-dialog | PASS | 4 | 18 / 4 | – | ok | – |
| scheduled | PASS | 5 | 59 / 5 | – | ok | – |
| projects | PASS | 6 | 55 / 6 | – | ok | – |
| newsletter | PASS | 2 | 48 / 2 | – | ok | – |
| settings-models | PASS | 14 | 71 / 14 | – | ok | – |
| settings-themes | PASS | 14 | 33 / 14 | – | ok | – |
| login | PASS | 3 | 4 / 3 | – | ok | – |
| mobile-nav-grid | PASS | 9 | 11 / 9 | – | ok | – |
| sidebar-drawer | PASS | 2 | 37 / 2 | – | ok | – |

#### 5. Overlay-A11y (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe)


| Overlay | geöffnet | Status | bg inert | activeInside | Fokusfalle escapes | Esc | return | Checks |
|---|---|---|---|---|---|---|---|---|
| Day-Sheet (Klick auf Tageszelle) | ja | PASS | 96/96 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Event-Dialog (Neuer Termin) | ja | PASS | 96/96 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Settings-Fenster | ja | PASS | 76/76 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Lightbox (Bildansicht, Session long) | ja | PASS | 77/77 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Settings-Fenster @1024 | ja | PASS | 74/74 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Mobile Nav-Grid | ja | PASS | 34/34 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Settings-Fenster mobil (via Nav-Grid) | ja | PASS | 31/31 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Sidebar-Drawer mobil | ja | PASS | 31/31 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Day-Sheet mobil | ja | PASS | 56/56 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |

#### 6. Interaktionen


| Interaktion | Status | Details |
|---|---|---|
| Theme-Umschalter (1440 dark→light) | PASS | {"before":{"attr":"dark","htmlClass":"","bg":"rgb(27, 25, 22)","lum":0.01,"inferred":"dark"},"after":{"attr":"light","htmlClass":"","bg":"rgb(250, 246, 238)","lum":0.924,"inferred":"light"},"clickFound":true,"layout":{"overflowBefore":false,"overflowAfter":false,"scrollWidthBefore":1440,"scrollWidthAfter":1440,"innerWidth":1440,"offscreenCount":0,"offscreen":[],"brokenImages":[]},"errors":{"label":"theme-toggle","co… |
| Theme-Umschalter zurück (1440 light→dark) | PASS | {"clickFound":true,"back":{"attr":"dark","htmlClass":"","bg":"rgb(27, 25, 22)","lum":0.01,"inferred":"dark"}} |
| Rail-Navigation (alle Rail-Items) | PASS | {"items":[{"label":"Neue Session in /tmp/omp-audit-project","clicked":true,"changed":true,"overflow":false,"offscreen":0,"errors":true},{"label":"Projekte","clicked":true,"changed":true,"overflow":false,"offscreen":0,"errors":true},{"label":"Kalender öffnen","clicked":true,"changed":true,"overflow":false,"offscreen":0,"errors":true},{"label":"Geplante Aufgaben öffnen","clicked":true,"changed":true,"overflow":false,"… |
| Composer: Quick-Phrase + Senden | PASS | {"quickPhrase":{"clicked":true,"found":true,"text":"ZUSAMMENFASSEN","composerAfter":{"value":"Fasse den bisherigen Verlauf in fünf Stichpunkten zusammen.","tag":"textarea"}},"send":{"found":true,"sendFound":true,"sendClicked":true,"sendBtn":"Senden","after":{"messageVisible":true,"composerValue":"","transcriptTextLen":2724}},"layout":{"overflowBefore":false,"overflowAfter":false,"scrollWidthBefore":1440,"scrollWidth… |
| Kalender: Monat/Woche/Tag + Day-Sheet + Event-Dialog | PASS | {"views":{"week":{"clicked":true,"found":true,"text":"WOCHE","overflow":false,"offscreen":0,"errors":true},"day":{"clicked":true,"found":true,"text":"TAG","overflow":false,"offscreen":0,"errors":true},"month":{"clicked":true,"found":true,"text":"MONAT","overflow":false,"offscreen":0,"errors":true}},"daySheet":{"opened":true,"pass":true},"eventDialog":{"opened":true,"pass":true},"calMonthSummary":{"cols":7,"rows":6,"… |
| Explorer-Datei öffnen + Composer U3 | PASS | {"explorer":{"found":true,"chatColumn":{"x":392,"y":48,"w":473,"h":852,"selector":"main#main-content.main","contentWidth":473,"paddingLeft":0,"paddingRight":0,"source":"main-column"},"layout":{"overflow":false,"overlapsAll":[],"clipped":[],"offscreen":0},"u3":{"composerFound":true,"controlCount":13,"overlaps":[]},"previewLikely":{"hasPreviewEl":true,"previewCount":4,"textLen":2434},"lightbox":{"opened":false,"note":… |
| Lightbox (Bildansicht): öffnen + Esc + Fokus | PASS | {"lightbox":{"opened":true,"pass":true,"checks":{"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true},"notes":[],"esc":{"closed":true,"stillVisible":false,"focusReturned":true,"focusFallback":null,"activeSelector":"button"}},"errors":{"label":"lightbox","consoleErrors":[],"pageErrors":[],"failedLocal":[],"clean":true}} |
| Mobil: Composer Senden | PASS | {"send":{"found":true,"sendFound":true,"after":{"messageVisible":true,"composerValue":""}},"layout":{"overflow":false,"scrollWidth":390,"innerWidth":390,"offscreenCount":0,"offscreen":[],"brokenImages":[]},"errors":{"label":"mobile-composer","consoleErrors":[],"pageErrors":[],"failedLocal":[],"clean":true}} |
| Mobil: Theme-Umschalter | PASS | {"before":{"attr":"dark","htmlClass":"","bg":"rgb(27, 25, 22)","lum":0.01,"inferred":"dark"},"after":{"attr":"light","htmlClass":"","bg":"rgb(250, 246, 238)","lum":0.924,"inferred":"light"},"layout":{"overflow":false,"scrollWidth":390,"innerWidth":390,"offscreenCount":0,"offscreen":[],"brokenImages":[]},"errors":{"label":"mobile-theme","consoleErrors":[],"pageErrors":[],"failedLocal":[],"clean":true}} |

#### 7. Eigene Kontroll-Screenshots

- Anzahl: 28; Verzeichnis: `png/` (eigene Browser-Captures, keine Builder-PNGs kopiert).

| Datei | Viewport | Screen | Theme | Bytes | w×h | SHA-256 (16) |
|---|---|---|---|---|---|---|
| png/1440x900-chat-dark.png | 1440x900 | chat | dark | 175559 | 1440×900 | a2230696a855c30f |
| png/1440x900-calendar-dark.png | 1440x900 | calendar | dark | 118891 | 1440×900 | 447d7f3efbb6f525 |
| png/1440x900-scheduled-dark.png | 1440x900 | scheduled | dark | 151802 | 1440×900 | aa898ae505633ede |
| png/1440x900-login-dark.png | 1440x900 | login | dark | 38231 | 1440×900 | 4113bbab5042b35e |
| png/1440x900-chat-empty-dark.png | 1440x900 | chat-empty | dark | 113367 | 1440×900 | aea4163006c073b6 |
| png/1440x900-explorer-file-open-dark.png | 1440x900 | explorer-file-open | dark | 165199 | 1440×900 | 23d6c8765b71c435 |
| png/1440x900-chat-light.png | 1440x900 | chat | light | 175220 | 1440×900 | fcbc64cb2aa11785 |
| png/1440x900-calendar-light.png | 1440x900 | calendar | light | 118690 | 1440×900 | 634164216d2917d8 |
| png/1440x900-scheduled-light.png | 1440x900 | scheduled | light | 151516 | 1440×900 | e2fcefdcd33ff77e |
| png/1440x900-login-light.png | 1440x900 | login | light | 38824 | 1440×900 | 17224f7ab8093bac |
| png/1440x900-chat-empty-light.png | 1440x900 | chat-empty | light | 114443 | 1440×900 | 124cb962a0c20b9d |
| png/1440x900-explorer-file-open-light.png | 1440x900 | explorer-file-open | light | 165431 | 1440×900 | ba2ca0342a053da9 |
| png/1024x768-chat-dark.png | 1024x768 | chat | dark | 143238 | 1024×768 | 6db0222d1c062ff2 |
| png/1024x768-calendar-dark.png | 1024x768 | calendar | dark | 106387 | 1024×768 | a27a1b4b73128264 |
| png/1024x768-chat-light.png | 1024x768 | chat | light | 143451 | 1024×768 | afcf211b2f47ca60 |
| png/1024x768-calendar-light.png | 1024x768 | calendar | light | 106286 | 1024×768 | 04364c08de7a85e4 |
| png/390x844-chat-dark.png | 390x844 | chat | dark | 60438 | 390×844 | 265135cb0594194e |
| png/390x844-calendar-dark.png | 390x844 | calendar | dark | 39368 | 390×844 | 239a61f8ae68882e |
| png/390x844-scheduled-dark.png | 390x844 | scheduled | dark | 66518 | 390×844 | e3db37c76a5efd00 |
| png/390x844-login-dark.png | 390x844 | login | dark | 31799 | 390×844 | d46213d83d4ab3f1 |
| png/390x844-chat-empty-dark.png | 390x844 | chat-empty | dark | 47560 | 390×844 | dda9185c7755ff85 |
| png/390x844-explorer-file-open-dark.png | 390x844 | explorer-file-open | dark | 25153 | 390×844 | af517824eea841fe |
| png/390x844-chat-light.png | 390x844 | chat | light | 60176 | 390×844 | 0b93bf956486aad3 |
| png/390x844-calendar-light.png | 390x844 | calendar | light | 38826 | 390×844 | 5af53f49eb7b6896 |
| png/390x844-scheduled-light.png | 390x844 | scheduled | light | 65006 | 390×844 | 920508ade227bfef |
| png/390x844-login-light.png | 390x844 | login | light | 32316 | 390×844 | 17abd420c3773440 |
| png/390x844-chat-empty-light.png | 390x844 | chat-empty | light | 47773 | 390×844 | e93172699accd1a3 |
| png/390x844-explorer-file-open-light.png | 390x844 | explorer-file-open | light | 24843 | 390×844 | 58c84c84f19ce5f1 |

#### 8. Root-Galerie

- Status: **getestet** · Datei: `/home/steimerbyte/workspace/omp-web-steimerbyte/docs/design/2026-12-full-reset/index.html` · existiert: ja · nennt atelier-v2: ja
- Kennzahlen: {"loads":3,"loadsOk":3,"external":0,"failedLocal":0,"consoleErrors":0,"pageErrors":0,"websockets":0,"overflow":0,"touchViolations":0,"contrastViolations":0,"contrastUncertain":0,"brokenImages":0,"missingLinks":0,"externalLinks":0,"lightboxOpened":3,"lightboxEscClosed":3}
- Kriterien: offline=PASS, errors=PASS, overflow=PASS, images=PASS, links=PASS, touch=PASS, contrast=PASS, lightbox=PASS, overall=PASS
- Links intern: 46; fehlend: 0; extern: 0; fehlende Anker: 0
- Bilder: 255; kaputt: 0
- Lightbox: 1440x900: opened=true, esc=true; 1024x768: opened=true, esc=true; 390x844: opened=true, esc=true

#### 9. Methodik, Grenzen, Notizen

- **Unabhängigkeit:** eigener 127.0.0.1-Server um `concepts/` (kein Netz; nicht-lokale Requests werden per Routing blockiert und protokolliert), Wegwerf-Browser-Kontext, eigene Kontrast-/Geometrie-/Fokus-/Motion-Messungen im DOM, eigener PNG-Decoder.
- **Kontrast:** Effektive Farben inkl. Alpha-Blending/Gradient-Stops/Placeholder; nicht auflösbare Hintergründe (`url()`, `backdrop-filter`, `background-clip:text`) zählen als „unbestimmt“ und nicht als PASS. Rein dekorative `aria-hidden`-Wasserzeichen werden nicht als Text gewertet.
- **Touch:** 390×844 (isMobile/hasTouch), Checkboxen/Radios über Label; reine Inline-Links im Fließtext ausgenommen; Toleranz 43,5 px.
- **Overlay-A11y:** Fokusfalle = 14× Tab + 5× Shift+Tab im Overlay; sichtbare Controls außerhalb müssen `inert` oder `aria-hidden="true"` als Vorfahren haben; Esc-Schließen + Fokus-Rückgabe an den Auslöser.
- **Reduced Motion:** Emulation `prefers-reduced-motion: reduce` + Reload; computed `animation-duration`/`transition-duration` > 0,05 s und laufende Web-Animations > 50 ms werden gewertet.
- **Layout-Treue:** Invarianten aus Original/Auftrag (Rail 72, Sidebar 320, Topbar 48, Chat-Spalte 760, Kalender 7×6, Settings 1180/3-spaltig, Login zentriert, Nav-Grid 3×3, Day-Sheet, Composer+Explorer ~473 px). „chatColumn“ = Main-Spalte, „chatHistory“ = Inhalts-Spalte (760). Abweichungen werden nur akzeptiert, wenn sie in `CONCEPT.md` als Mini-Abweichung dokumentiert sind.
- **Button-Parity:** je Contract-Key eigene URL + Live-DOM-Labels (sichtbare Controls + Text-Labels, deaktivierte inklusive); Alias-Normalisierung (`‹`/`›`→Zurück/Weiter, `STATS`→Statistik, `+ Neu`→aria-label), DOM-Reihenfolge je sichtbarer Zone, `Senden`/`+ Neues Projekt` positionsflexibel, kurze Labels nicht in langen Texten; `[screenshot]`-Regionen → SKIP.
- **Grenzen:** Click-Dummy ohne Backend; Klick-Dummy-Toasts sind keine Fehler; 1024-Viewport nur Matrix + Settings/Day-Sheet-Stichprobe; Kontrast wird nicht in geöffneten Overlays gemessen (Overlay-Inhalte über A11y/Interaktionen).

**Harness-Notizen:**
- Screens aufgelöst (view): chat, calendar, scheduled, projects, skills, newsletters, stats, recover, login, chat-empty, explorer-file-open
- Parity-Screens gesammelt: 16

---

## atelier-original-mosaik

- **Konzept:** `docs/design/2026-12-full-reset/concepts/atelier-original-mosaik` (unabhängig geprüft gegen das, was auf der Platte liegt)
- **Vertrag:** `docs/design/2026-12-full-reset/evidence/original-layout/layout-contract.json` (SHA-256 `5934f9110b296581…`, 81491 B)
- **Erzeugt:** 2026-12-21T23:12:30.748Z · Laufzeit 146.0 s · Node v22.24.0 · Ergebnis: `results-mosaik.json`
- **Befehl:** `/home/steimerbyte/.local/share/nodejs/node-v22.24.0-linux-x64/bin/node /home/steimerbyte/workspace/omp-web-steimerbyte/docs/design/2026-12-full-reset/evidence/qa/atelier-v2/qa.mjs --concept atelier-original-mosaik`
- **Gesamtergebnis:** PASS — 18 PASS / 0 FAIL / 0 AUSSTEHEND

| Kriterium | Status | Detail |
|---|---|---|
| **files_json** — Pflichtdateien + JSON gültig (manifest.json, checks.json, CONCEPT.md, index.html) | PASS | missing=[] manifestValid=true checksValid=true files=10 |
| **offline_static** — Keine externen URLs in Konzeptquellen | PASS | code-external=0, doc-external=4 |
| **secrets** — Keine Secret-Muster in Konzeptquellen | PASS | secrets=0 |
| **pngs** — PNGs vorhanden/nicht leer/Decoder-Dims/manifest-Bytes (alle im Manifest gelisteten) | PASS | count=41, listed=41, errors=0, missing=0, empty=0 |
| **offline_runtime** — 0 externe Requests/WebSockets im Lauf | PASS | external=0, websockets=0 |
| **runtime_errors** — 0 Console-/Page-Errors, 0 Exceptions, 0 lokale Request-Fehler | PASS | console=0, page=0, failedLocal=0, loadErrors=0 |
| **themes** — Dark/Light werden in allen Läden korrekt gesetzt | PASS | mismatches=0 |
| **overflow_viewport** — Kein horizontaler Overflow / keine offscreen Controls / keine abgeschnittenen Texte/Controls / keine Overlaps / keine kaputten Bilder | PASS | overflow=0, offscreen=0, clipped=0, overlaps=0, brokenImgs=0, maxOverflowPx=0 |
| **layout_fidelity** — Layout-Invarianten gegen Original-Vertrag | PASS | 11/11 Invarianten ok; FAIL: - |
| **button_parity** — Button-/Control-Parity gegen layout-contract.json | PASS | 16/16 Screens ok; FAIL: - |
| **contrast** — WCAG-AA-Kontrast Textknoten/Placeholder (0 Verstöße, 0 unbestimmt) | PASS | violations=0, uncertain=0, minRatio=5.02 |
| **touch** — Touch-Ziele ≥44×44 px bei 390×844 | PASS | checked=498, violations=0 |
| **focus** — Sichtbarer Tastaturfokus | PASS | tests=32, failed=0 |
| **reduced_motion** — prefers-reduced-motion: keine Animation/Transition >0,05 s | PASS | tests=34, failed=0 |
| **overlay_a11y** — Overlay-A11y (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe) | PASS | tests=9, passed=9 |
| **interactions** — Interaktionen (Theme, Rail, Kalender, Dialoge, Settings, Explorer/Lightbox, Composer, Mobile Nav/Drawer) | PASS | tests=9, passed=9 |
| **mosaik_guards** — Mosaik-Guards (Chrome ohne mix-*, additive Content-Blöcke, mix.css additiv, Manifest-PNGs vollständig) | PASS | 9/9 Guards ok; FAIL: - |
| **screenshots_control** — Eigene Kontroll-Screenshots erzeugt | PASS | count=28 |

#### 1. Statische Prüfung

- **Pflichtdateien/JSON:** missing=[] manifestValid=true checksValid=true files=10; Top-Level-Dateien: CONCEPT.md, app.js, checks.json, fonts.css, index.html, manifest.json, mix.css, render.mjs, styles.css, verify.mjs
- **Externe URLs:** code=0, doc=4; Tool-Skripte vom Scan ausgenommen: 2; Secret-Muster: 0
- **PNGs (Builder):** 41 Dateien, gelistet=41, ungelistet=0, Fehler=0, leer=0, fehlende gelistete=keine
- **Builder-Cross-Check:** manifest.json gültig=ja (23083 B, screens=11, screenshots=41); Builder-checks.json gültig=ja (70363 B, Top-Keys: slug, item, generatedAt, startedAt, durationMs, command, overall, summary, metrics, checks, interactions, parity, layoutInvariants, loads, environment)
- **Dokumentierte Abweichungen (CONCEPT.md):** 15 Einträge (u. a. Statistik: KPI-Bento mit 7 Kacheln im 12-Spalten-Raster (Zeile 1: Sitzungen 3, Nachrichten 3, Tokens 4, Kosten 2; Zeile 2: Turns je Sitzung 5, Kontext 4, Geplante Aufgaben 3) inkl. Balken (Werkhalle 4 / Kalender 2 / Lang 6), Kontext-Meter (11 %), Chips und Demo-Hinweis. Werte sind deterministisch aus den 3 Demo-Sitzung / Layout-Mini-Abweichungen (dokumentiert) / Die folgenden Mini-Abweichungen sind bewusst, rein add…)

#### 2. Laufzeitprüfung

- **Läden:** 84/84 ok; externe Requests=0; WebSockets=0; Console-Errors=0; Page-Errors=0; lokale Request-Fehler=0
- **Screens aufgelöst (view):** chat, empty, calendar, scheduled, projects, stats, skills, newsletter, explorer, login, recover, newsletters, chat-empty, explorer-file-open

| Screen | Quelle | URL | ok | textLen | activeView |
|---|---|---|---|---|---|
| chat | manifest | index.html?view=chat | ja | 2309 | chat, chat |
| empty | manifest | index.html?view=empty | ja | 961 | chat, chat |
| calendar | manifest | index.html?view=calendar | ja | 1112 | chat, calendar |
| scheduled | manifest | index.html?view=scheduled | ja | 1464 | chat, scheduled |
| projects | manifest | index.html?view=projects | ja | 1380 | chat, projects |
| stats | manifest | index.html?view=stats | ja | 1397 | chat, stats |
| skills | manifest | index.html?view=skills | ja | 1110 | chat, skills |
| newsletter | manifest | index.html?view=newsletter | ja | 786 | chat, newsletters |
| explorer | manifest | index.html?view=explorer&file=README.md | ja | 2423 | chat, chat |
| login | manifest | index.html?view=login | ja | 288 | login |
| recover | manifest | index.html?view=recover | ja | 541 | recover |
| newsletters | source-scan | index.html?view=newsletters | ja | 786 | chat, newsletters |
| chat-empty | source-scan | index.html?view=empty | ja | 961 | chat, chat |
| explorer-file-open | source-scan | index.html?view=explorer&file=README.md | ja | 2423 | chat, chat |

- **Matrix/Overflow:** Themes-Mismatches=0; Overflow-Läden=0 (max 0 px); offscreen=0; abgeschnitten=0; Overlaps=0; kaputte Bilder=0; auffällige Läden=0

| Viewport | Theme | Läden | ok | theme-mismatch | overflow |
|---|---|---|---|---|---|
| 1440x900 | dark | 14 | 14 | 0 | 0 |
| 1440x900 | light | 14 | 14 | 0 | 0 |
| 1024x768 | dark | 14 | 14 | 0 | 0 |
| 1024x768 | light | 14 | 14 | 0 | 0 |
| 390x844 | dark | 14 | 14 | 0 | 0 |
| 390x844 | light | 14 | 14 | 0 | 0 |

**Kontrast (WCAG AA, sichtbare Textknoten + Placeholder):**

- Textknoten: 6372; Verstöße: **0**; unbestimmt: **0**; kleinster Kontrast: 5.02 (#6b5f51 auf #f6e4d6, 4.5:1, 1×)
- **Verstöße:** keine.

**Touch-Ziele (390×844):**

- Geprüft: 498; Verstöße: **0**; Inline-Links ausgenommen: 0.
- **Verstöße:** keine.

**Fokus & Reduced Motion:**

- Fokus-Tests: 32; bestanden=32; fehlgeschlagen=0
- Reduced-Motion-Tests: 34; bestanden=34; fehlgeschlagen=0
- Theme-Strategie: url; Mismatches=0

#### 3. Layout-Treue (Original-Invarianten)

- Status: **PASS** — 11/11 Invarianten ok; FAIL: -

| Invariante | Titel | Status | Messung/Detail |
|---|---|---|---|
| rail_72 | Rail 72 px breit, links (1440/1024 × dark/light) | PASS | val=[{"vp":"1440x900","theme":"dark","w":72,"x":0},{"vp":"1440x900","theme":"light","w":72,"x":0},{"vp":"1024x768","theme":"dark","w":72,"x":0},{"vp":"1024x768","theme":"light","w":72,"x":0}] |
| sidebar_320 | Sidebar 320 px breit (1440/1024 × dark/light) | PASS | val=[{"vp":"1440x900","theme":"dark","w":320,"x":72},{"vp":"1440x900","theme":"light","w":320,"x":72},{"vp":"1024x768","theme":"dark","w":320,"x":72},{"vp":"1024x768","theme":"light","w":320,"x":72}] |
| topbar_48 | Topbar 48 px hoch (1440/1024 × dark/light) | PASS | val=[{"vp":"1440x900","theme":"dark","h":48,"w":1048},{"vp":"1440x900","theme":"light","h":48,"w":1048},{"vp":"1024x768","theme":"dark","h":48,"w":632},{"vp":"1024x768","theme":"light","h":48,"w":632}] |
| chat_column_760 | Chat-Spalte (Inhaltsbreite) ~760 px (1440 × dark/light) | PASS | val=[{"theme":"dark","w":760,"x":536,"source":"selector","maxWidth":"760px","mainW":1048,"mainX":392},{"theme":"light","w":760,"x":536,"source":"selector","maxWidth":"760px","mainW":1048,"mainX":392}] |
| calendar_7x6 | Kalender Monatsraster 7 gleiche Spalten × 6 Zeilen, Header Mo–So (alle Viewports) | PASS | 6 Kalender-Läden geprüft; Beispiel={"cells":42,"cols":7,"rows":6,"headers":["mo","di","mi","do","fr","sa","so"],"colWidths":[143.8,143.9,143.9,143.9,143.9,143.9,143.9]} |
| settings_window | Settings-Fenster ~min(1180px,95%) 3-spaltig inkl. Footer Abbrechen/Speichern | PASS | rect=1180×855 expectedW=1180; gridCols=3 panelCols=3 ([143,389,615]); buttonsHasAbbrechen=true hasSpeichern=true |
| login_card | Login: zentrierte Karte | PASS | {"x":490,"y":374.3,"w":460,"h":283.6} centerOffsetX=0 |
| nav_grid_3x3 | Mobile Nav-Grid 3×3 (9 Kacheln) | PASS | {"count":9,"cols":3,"rows":3} |
| day_sheet | Day-Sheet öffnet als Overlay im Viewport | PASS | rect={"x":510,"y":276.9,"w":420,"h":346.1} |
| composer_explorer_u3 | Composer bei offenem Explorer (Chat ~473 px): keine überlappenden Controls | PASS | chatCol=473 overlaps=0 ([]) |
| calendar_month_kept | Kalender bleibt Monatsraster (kein Agenda-Ersatz) | PASS | erwartet 42 Zellen je Monatsraster |

#### 4. Button-/Control-Parity gegen layout-contract.json

- Status: **PASS** — 16/16 Screens ok; FAIL: -

| Region | Status | erwartet | beobachtet/Matches | fehlend | Reihenfolge | akz. Abweichungen |
|---|---|---|---|---|---|---|
| chat-session | PASS | 23 | 79 / 23 | – | ok | – |
| chat-empty | PASS | 13 | 61 / 13 | – | ok | – |
| explorer-file-open | PASS | 18 | 80 / 18 | – | ok | – |
| calendar-month | PASS | 10 | 80 / 10 | – | ok | – |
| calendar-week | PASS | 9 | 69 / 9 | – | ok | – |
| calendar-day | PASS | 9 | 59 / 9 | – | ok | – |
| calendar-day-sheet | PASS | 2 | 7 / 2 | – | ok | – |
| calendar-event-dialog | PASS | 4 | 18 / 4 | – | ok | – |
| scheduled | PASS | 5 | 59 / 5 | – | ok | – |
| projects | PASS | 6 | 55 / 6 | – | ok | – |
| newsletter | PASS | 2 | 48 / 2 | – | ok | – |
| settings-models | PASS | 14 | 71 / 14 | – | ok | – |
| settings-themes | PASS | 14 | 33 / 14 | – | ok | – |
| login | PASS | 3 | 4 / 3 | – | ok | – |
| mobile-nav-grid | PASS | 9 | 11 / 9 | – | ok | – |
| sidebar-drawer | PASS | 2 | 37 / 2 | – | ok | – |

#### 5. Overlay-A11y (inert/aria-hidden, Fokusfalle, Esc, Fokus-Rückgabe)


| Overlay | geöffnet | Status | bg inert | activeInside | Fokusfalle escapes | Esc | return | Checks |
|---|---|---|---|---|---|---|---|---|
| Day-Sheet (Klick auf Tageszelle) | ja | PASS | 96/96 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Event-Dialog (Neuer Termin) | ja | PASS | 96/96 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Settings-Fenster | ja | PASS | 76/76 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Lightbox (Bildansicht, Session long) | ja | PASS | 77/77 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Settings-Fenster @1024 | ja | PASS | 74/74 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Mobile Nav-Grid | ja | PASS | 34/34 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Settings-Fenster mobil (via Nav-Grid) | ja | PASS | 31/31 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Sidebar-Drawer mobil | ja | PASS | 31/31 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |
| Day-Sheet mobil | ja | PASS | 56/56 | ja | 0 (Tab 14, ShiftTab 0) | ok | true | {"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true} |

#### 6. Interaktionen


| Interaktion | Status | Details |
|---|---|---|
| Theme-Umschalter (1440 dark→light) | PASS | {"before":{"attr":"dark","htmlClass":"","bg":"rgb(27, 25, 22)","lum":0.01,"inferred":"dark"},"after":{"attr":"light","htmlClass":"","bg":"rgb(250, 246, 238)","lum":0.924,"inferred":"light"},"clickFound":true,"layout":{"overflowBefore":false,"overflowAfter":false,"scrollWidthBefore":1440,"scrollWidthAfter":1440,"innerWidth":1440,"offscreenCount":0,"offscreen":[],"brokenImages":[]},"errors":{"label":"theme-toggle","co… |
| Theme-Umschalter zurück (1440 light→dark) | PASS | {"clickFound":true,"back":{"attr":"dark","htmlClass":"","bg":"rgb(27, 25, 22)","lum":0.01,"inferred":"dark"}} |
| Rail-Navigation (alle Rail-Items) | PASS | {"items":[{"label":"Neue Session in /tmp/omp-audit-project","clicked":true,"changed":true,"overflow":false,"offscreen":0,"errors":true},{"label":"Projekte","clicked":true,"changed":true,"overflow":false,"offscreen":0,"errors":true},{"label":"Kalender öffnen","clicked":true,"changed":true,"overflow":false,"offscreen":0,"errors":true},{"label":"Geplante Aufgaben öffnen","clicked":true,"changed":true,"overflow":false,"… |
| Composer: Quick-Phrase + Senden | PASS | {"quickPhrase":{"clicked":true,"found":true,"text":"ZUSAMMENFASSEN","composerAfter":{"value":"Fasse den bisherigen Verlauf in fünf Stichpunkten zusammen.","tag":"textarea"}},"send":{"found":true,"sendFound":true,"sendClicked":true,"sendBtn":"Senden","after":{"messageVisible":true,"composerValue":"","transcriptTextLen":2724}},"layout":{"overflowBefore":false,"overflowAfter":false,"scrollWidthBefore":1440,"scrollWidth… |
| Kalender: Monat/Woche/Tag + Day-Sheet + Event-Dialog | PASS | {"views":{"week":{"clicked":true,"found":true,"text":"WOCHE","overflow":false,"offscreen":0,"errors":true},"day":{"clicked":true,"found":true,"text":"TAG","overflow":false,"offscreen":0,"errors":true},"month":{"clicked":true,"found":true,"text":"MONAT","overflow":false,"offscreen":0,"errors":true}},"daySheet":{"opened":true,"pass":true},"eventDialog":{"opened":true,"pass":true},"calMonthSummary":{"cols":7,"rows":6,"… |
| Explorer-Datei öffnen + Composer U3 | PASS | {"explorer":{"found":true,"chatColumn":{"x":392,"y":48,"w":473,"h":852,"selector":"main#main-content.main","contentWidth":473,"paddingLeft":0,"paddingRight":0,"source":"main-column"},"layout":{"overflow":false,"overlapsAll":[],"clipped":[],"offscreen":0},"u3":{"composerFound":true,"controlCount":13,"overlaps":[]},"previewLikely":{"hasPreviewEl":true,"previewCount":4,"textLen":2434},"lightbox":{"opened":false,"note":… |
| Lightbox (Bildansicht): öffnen + Esc + Fokus | PASS | {"lightbox":{"opened":true,"pass":true,"checks":{"bgOk":true,"focusOk":true,"trapOk":true,"escOk":true,"returnOk":true},"notes":[],"esc":{"closed":true,"stillVisible":false,"focusReturned":true,"focusFallback":null,"activeSelector":"button"}},"errors":{"label":"lightbox","consoleErrors":[],"pageErrors":[],"failedLocal":[],"clean":true}} |
| Mobil: Composer Senden | PASS | {"send":{"found":true,"sendFound":true,"after":{"messageVisible":true,"composerValue":""}},"layout":{"overflow":false,"scrollWidth":390,"innerWidth":390,"offscreenCount":0,"offscreen":[],"brokenImages":[]},"errors":{"label":"mobile-composer","consoleErrors":[],"pageErrors":[],"failedLocal":[],"clean":true}} |
| Mobil: Theme-Umschalter | PASS | {"before":{"attr":"dark","htmlClass":"","bg":"rgb(27, 25, 22)","lum":0.01,"inferred":"dark"},"after":{"attr":"light","htmlClass":"","bg":"rgb(250, 246, 238)","lum":0.924,"inferred":"light"},"layout":{"overflow":false,"scrollWidth":390,"innerWidth":390,"offscreenCount":0,"offscreen":[],"brokenImages":[]},"errors":{"label":"mobile-theme","consoleErrors":[],"pageErrors":[],"failedLocal":[],"clean":true}} |

#### 7. Mosaik-Guards (Konzept-Ansprüche)

- Status: **PASS** — 9/9 Guards ok; FAIL: -

| Guard | Status | Detail |
|---|---|---|
| **mix_css_link_order** — mix.css nach styles.css eingebunden | PASS | styles.css@337, mix.css@379 |
| **mix_css_additive** — mix.css additiv: keine Chrome-Regel mit mix-*/Layout/Hide, keine Hide-Regeln auf Original-Selektoren | PASS | selectors=177, mix-*=123, chrome=1, chromeMix=0, chromeStructural=0, hiding=0 |
| **pngs_manifest_complete** — Alle im Manifest gelisteten PNGs vollständig (Existenz/Maße/Bytes/nicht leer, keine ungelisteten) | PASS | manifest=41, dir=41, missing=0, invalid=0 |
| **no_mix_in_chrome_dom** — Chrome-Regionen (Rail/Sidebar/Topbar/Composer/Kalender/Settings/Mobile-Nav) enthalten 0 [class*="mix-"] | PASS | states=12, violations=0, externalProbeRequests=0 |
| **mix_only_in_content** — Alle mix-* Elemente liegen nur in Content-Flächen (.view-projects/.view-stats/.view-scheduled/#day-sheet) | PASS | mixEls=121, inAllowed=121, outsideStates=0, byArea={".view-scheduled":1,".view-projects":43,".view-stats":77} |
| **mix_blocks_present** — Mosaik-Blöcke vorhanden: 5 Projekt-Widgets, 7 KPI-Kacheln, 3 Balken, 3 Bento-Tasks, Day-Sheet-Karten | PASS | widgets=5/5, kpi=7/7, bars=3/3, statsNote=1/1, tasks=3/3, dsRows=3/3 |
| **mix_css_loaded** — mix.css im Browser geladen (letztes Stylesheet) und wirksam | PASS | statesLoaded=12/12, rules=170..170 |
| **chrome_geometry_claim** — Chrome-Geometrie entspricht Konzept-Anspruch (Rail 72/Sidebar 320/Topbar 48/Main x=392/Transcript 760/Dateipane 575/Kalender 7×6/Settings 3-spaltig/Nav 3×3) | PASS | checks=16, failed=0 |
| **chrome_controls_unchanged** — Original-Controls/Chrome unverändert (Button-Parity, Interaktionen, Layout-Invarianten, Overlays) | PASS | parity=PASS (16/16 Screens ok; FAIL: -), interactions=9/9, invariants=11/11, overlays=9/9 |

- **mix.css-Chrome-Selektoren (Audit):** `#cal-month-grid .cal-chip` (material-only: border-radius:6px)

- **Chrome-Geometrie (gemessen):** {"railW":72,"sidebarW":320,"topbarH":48,"mainX":392,"transcriptW":760,"composerW":840,"explorerMainW":473,"explorerPaneW":575,"calendarGrid":{"cells":42,"cols":7,"rows":6},"settingsCols":3,"settingsProvidersVisible":true,"settingsW":1180,"navGrid":{"cells":9,"cols":3,"rows":3,"extraButtons":["Navigation schließen"]}}

| Probe-State | mix-* gesamt | in Content | außerhalb | byArea | Chrome-mix | mix.css Regeln |
|---|---|---|---|---|---|---|
| desktop/projects | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/stats | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/scheduled | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/chat | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/calendar | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/day-sheet | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/explorer | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| desktop/settings | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| mobile/projects | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| mobile/chat | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| mobile/nav | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |
| mobile/drawer | 121 | 121 | 0 | {".view-scheduled":1,".view-projects":43,".view-stats":77} | {} | 170 |

- **Content-Blöcke:** widgets=5, kpi=7, bars=3, statsNote=1, tasks=3, daySheetRows=3

#### 8. Eigene Kontroll-Screenshots

- Anzahl: 28; Verzeichnis: `png-mosaik/` (eigene Browser-Captures, keine Builder-PNGs kopiert).

| Datei | Viewport | Screen | Theme | Bytes | w×h | SHA-256 (16) |
|---|---|---|---|---|---|---|
| png-mosaik/1440x900-chat-dark.png | 1440x900 | chat | dark | 176663 | 1440×900 | 5939faaf49234859 |
| png-mosaik/1440x900-calendar-dark.png | 1440x900 | calendar | dark | 120009 | 1440×900 | 3eb5f3109379be41 |
| png-mosaik/1440x900-scheduled-dark.png | 1440x900 | scheduled | dark | 161752 | 1440×900 | b70d0f4b2caec5d7 |
| png-mosaik/1440x900-login-dark.png | 1440x900 | login | dark | 39272 | 1440×900 | 736645412d55942e |
| png-mosaik/1440x900-chat-empty-dark.png | 1440x900 | chat-empty | dark | 113705 | 1440×900 | 743978ce2b9993fb |
| png-mosaik/1440x900-explorer-file-open-dark.png | 1440x900 | explorer-file-open | dark | 166316 | 1440×900 | 24d242e61086b5a9 |
| png-mosaik/1440x900-chat-light.png | 1440x900 | chat | light | 176422 | 1440×900 | cdf5c64bced8e948 |
| png-mosaik/1440x900-calendar-light.png | 1440x900 | calendar | light | 119778 | 1440×900 | 8ada81e3b91364ac |
| png-mosaik/1440x900-scheduled-light.png | 1440x900 | scheduled | light | 163929 | 1440×900 | ef34de6338fa217c |
| png-mosaik/1440x900-login-light.png | 1440x900 | login | light | 39900 | 1440×900 | b0ec16a6b4cce16b |
| png-mosaik/1440x900-chat-empty-light.png | 1440x900 | chat-empty | light | 114798 | 1440×900 | 2764ae5de0dd9438 |
| png-mosaik/1440x900-explorer-file-open-light.png | 1440x900 | explorer-file-open | light | 166633 | 1440×900 | fb9f2e432e7e7de9 |
| png-mosaik/1024x768-chat-dark.png | 1024x768 | chat | dark | 144302 | 1024×768 | 38c0055c2736c7d9 |
| png-mosaik/1024x768-calendar-dark.png | 1024x768 | calendar | dark | 107566 | 1024×768 | 0bbb45051ac4529f |
| png-mosaik/1024x768-chat-light.png | 1024x768 | chat | light | 144468 | 1024×768 | 7efcd9c9251f0fd8 |
| png-mosaik/1024x768-calendar-light.png | 1024x768 | calendar | light | 107456 | 1024×768 | 1209451b8977f6ea |
| png-mosaik/390x844-chat-dark.png | 390x844 | chat | dark | 61776 | 390×844 | 4166cfe37492b89d |
| png-mosaik/390x844-calendar-dark.png | 390x844 | calendar | dark | 40059 | 390×844 | 17906230c5895732 |
| png-mosaik/390x844-scheduled-dark.png | 390x844 | scheduled | dark | 63261 | 390×844 | ca2b77cce0600732 |
| png-mosaik/390x844-login-dark.png | 390x844 | login | dark | 33009 | 390×844 | 7578715850e9ef7c |
| png-mosaik/390x844-chat-empty-dark.png | 390x844 | chat-empty | dark | 47874 | 390×844 | d0f6094c8220659e |
| png-mosaik/390x844-explorer-file-open-dark.png | 390x844 | explorer-file-open | dark | 25153 | 390×844 | af517824eea841fe |
| png-mosaik/390x844-chat-light.png | 390x844 | chat | light | 61544 | 390×844 | d52825539076281e |
| png-mosaik/390x844-calendar-light.png | 390x844 | calendar | light | 39560 | 390×844 | d9604f66adc22566 |
| png-mosaik/390x844-scheduled-light.png | 390x844 | scheduled | light | 63176 | 390×844 | bcfe421c21868cce |
| png-mosaik/390x844-login-light.png | 390x844 | login | light | 33614 | 390×844 | 9e9af036fb0d4eba |
| png-mosaik/390x844-chat-empty-light.png | 390x844 | chat-empty | light | 48072 | 390×844 | 0e049822035c6cee |
| png-mosaik/390x844-explorer-file-open-light.png | 390x844 | explorer-file-open | light | 24843 | 390×844 | 58c84c84f19ce5f1 |

#### 9. Methodik, Grenzen, Notizen

- **Unabhängigkeit:** eigener 127.0.0.1-Server um `concepts/` (kein Netz; nicht-lokale Requests werden per Routing blockiert und protokolliert), Wegwerf-Browser-Kontext, eigene Kontrast-/Geometrie-/Fokus-/Motion-Messungen im DOM, eigener PNG-Decoder.
- **Kontrast:** Effektive Farben inkl. Alpha-Blending/Gradient-Stops/Placeholder; nicht auflösbare Hintergründe (`url()`, `backdrop-filter`, `background-clip:text`) zählen als „unbestimmt“ und nicht als PASS. Rein dekorative `aria-hidden`-Wasserzeichen werden nicht als Text gewertet.
- **Touch:** 390×844 (isMobile/hasTouch), Checkboxen/Radios über Label; reine Inline-Links im Fließtext ausgenommen; Toleranz 43,5 px.
- **Overlay-A11y:** Fokusfalle = 14× Tab + 5× Shift+Tab im Overlay; sichtbare Controls außerhalb müssen `inert` oder `aria-hidden="true"` als Vorfahren haben; Esc-Schließen + Fokus-Rückgabe an den Auslöser.
- **Reduced Motion:** Emulation `prefers-reduced-motion: reduce` + Reload; computed `animation-duration`/`transition-duration` > 0,05 s und laufende Web-Animations > 50 ms werden gewertet.
- **Layout-Treue:** Invarianten aus Original/Auftrag (Rail 72, Sidebar 320, Topbar 48, Chat-Spalte 760, Kalender 7×6, Settings 1180/3-spaltig, Login zentriert, Nav-Grid 3×3, Day-Sheet, Composer+Explorer ~473 px). „chatColumn“ = Main-Spalte, „chatHistory“ = Inhalts-Spalte (760). Abweichungen werden nur akzeptiert, wenn sie in `CONCEPT.md` als Mini-Abweichung dokumentiert sind.
- **Button-Parity:** je Contract-Key eigene URL + Live-DOM-Labels (sichtbare Controls + Text-Labels, deaktivierte inklusive); Alias-Normalisierung (`‹`/`›`→Zurück/Weiter, `STATS`→Statistik, `+ Neu`→aria-label), DOM-Reihenfolge je sichtbarer Zone, `Senden`/`+ Neues Projekt` positionsflexibel, kurze Labels nicht in langen Texten; `[screenshot]`-Regionen → SKIP.
- **Grenzen:** Click-Dummy ohne Backend; Klick-Dummy-Toasts sind keine Fehler; 1024-Viewport nur Matrix + Settings/Day-Sheet-Stichprobe; Kontrast wird nicht in geöffneten Overlays gemessen (Overlay-Inhalte über A11y/Interaktionen).

**Harness-Notizen:**
- Screens aufgelöst (view): chat, empty, calendar, scheduled, projects, stats, skills, newsletter, explorer, login, recover, newsletters, chat-empty, explorer-file-open
- Parity-Screens gesammelt: 16

---

_Dateien: `results.json`, `results-mosaik.json`, `checks.json`, `report.md`, `qa.mjs`, `report.mjs`, `png-stats.mjs`, `png/`, `png-mosaik/` — alles unter `evidence/qa/atelier-v2/`._
