# QA-Bericht Item #114 – omp-web Komplett-Redesign (unabhängige Validierung)

Erstellt: 2026-12-21T21:41:41.052Z · Prüfer: unabhängiger QA-/Render-Validator (nicht Konzept-Autor) · Browser: Google Chrome for Testing 157.0.8103.78 (headless, playwright-core 1.65.1) · Host: Linux x64

Alle Messungen wurden gegen die realen Dateien unter `docs/design/2026-12-full-reset/concepts/<slug>/` bzw. die Root-Galerie erhoben. `checks.json`/`manifest.json` der Konzepte wurden nur auf Existenz/JSON-Gültigkeit und informativ geprüft, nicht als Wahrheit übernommen. Externe Requests wurden per Request-Interception blockiert und protokolliert.

## 1. Gesamtmatrix

| Konzept | Pflichtdateien | PNG-Set | Offline | 0 Errors | Kein Overflow | Touch ≥44px | Kontrast (DOM) | Token-Paare | Tab-Fokus | Reduced Motion | Overlay-A11y | Layout-Stichprobe | Gesamt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| atelier | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | — (n/a) | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |
| kommandobruecke | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | — (n/a) | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |
| studio-noir | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |
| broadsheet | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | — (n/a) | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |
| mosaik | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |
| kairos | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |

**Root-Galerie** (`docs/design/2026-12-full-reset/index.html` + README/COMPARISON/DECISIONS):

| Dateien | Offline | 0 Errors | Kein Overflow | Bilder laden | Links gültig | Touch ≥44px | Kontrast (DOM) | Lightbox Esc | Gesamt |
|---|---|---|---|---|---|---|---|---|---|
| **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |

Legende: **PASS** = Kriterium erfüllt; **FAIL** = mindestens ein Verstoß oder Pflichtteil fehlt; **—** = Konzept nicht prüfbar/fehlt; **— (n/a)** = keine expliziten Hex-Paare in CONCEPT.md deklariert. „Kontrast (DOM)“ ist die maßgebliche DOM-Messung; „Token-Paare“ sind separat nachgerechnete deklarierte Hex-Paare (Palettentabellen Dark|Light werden nie als Paar gewertet). ⚠ bei Kontrast = >10 % der Textknoten wegen Gradient/backdrop-filter nicht sicher berechenbar.

## 3. Detailprüfung je Konzept

### atelier

- Validiert: 2026-12-21T21:34:26.108Z · Dauer: 48.1 s · Snapshot: `052e20ad0bb1`
- Pfad: `docs/design/2026-12-full-reset/concepts/atelier/`

| Pflichtdatei | Status | Größe | Hinweis |
|---|---|---|---|
| CONCEPT.md | PASS | 16.6 KB | # Atelier — Editorial Paper / Calm Workspace |
| index.html | PASS | 49.4 KB | — |
| manifest.json | PASS | 7.8 KB | gültiges JSON |
| checks.json | PASS | 37.9 KB | gültiges JSON (nicht als Wahrheit übernommen) |

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Pflichtdateien | **PASS** | 4/4 vorhanden | JSON-Validität geprüft |
| PNG-Set | **PASS** | 12 PNGs (≥12); Desktop 8/8; Mobil 4/4 (chat + calendar) | Maße: 0 falsch; Größe ≤20 KB: 0; leer/einfarbig: 0 |
| Offline | **PASS** | 0 externe Requests, 0 Websockets | alle Requests 127.0.0.1 / data: / blob: |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Request-Fehler 0, Load-Fehler 0 | 24/24 Loads: ok |
| Kein Overflow | **PASS** | 0/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: 0 px |
| Touch ≥44px | **PASS** | 0 Verstöße (Mobil 390×844, 53 Controls/Load, 0 Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |
| Kontrast AA (DOM, maßgeblich) | **PASS** | 0 Verstöße bei 2508 Textknoten/Placeholders; 0 unbestimmt (0%, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |
| Token-Paare (deklariert) | — (n/a) | keine expliziten Hex-Paare in CONCEPT.md | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |
| Tab-Fokus | **PASS** | 10/10 getestete Loads mit sichtbarem Fokus auf Button/Input | Tab-Fokus + :focus-visible |
| Reduced Motion | **PASS** | 10/10 Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |
| Overlay-A11y | **PASS** | 0 Loads mit offenem Overlay/Drawer; 0 verdeckte Controls (0 inert/aria-hidden); 0 ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |
| Layout-Stichprobe | **PASS** | außerhalb Viewport 0, Überlappungen 0, abgeschnitten 0, kaputte Bilder 0 | Ellipsis-Truncation: 6, bewusste line-clamps: 0 |
| **Gesamt** | **PASS** | alle Kriterien PASS | — |

#### PNG-Prüfung (atelier)

| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |
|---|---|---|---|---|---|---|---|---|
| png/desktop-calendar-dark.png | 1440×900 | 221651 | 31.2 | 21.6 | 487 | nein | calendar/dark | — |
| png/desktop-calendar-light.png | 1440×900 | 223824 | 241.9 | 23.2 | 545 | nein | calendar/light | — |
| png/desktop-chat-dark.png | 1440×900 | 322456 | 33.4 | 31.1 | 425 | nein | chat/dark | — |
| png/desktop-chat-light.png | 1440×900 | 327918 | 236.2 | 31.3 | 491 | nein | chat/light | — |
| png/desktop-nav-dark.png | 1440×900 | 324317 | 31.6 | 27.3 | 422 | nein | nav/dark | — |
| png/desktop-nav-light.png | 1440×900 | 329095 | 237.7 | 27.7 | 453 | nein | nav/light | — |
| png/desktop-settings-dark.png | 1440×900 | 288719 | 32.7 | 23.6 | 371 | nein | settings/dark | — |
| png/desktop-settings-light.png | 1440×900 | 296035 | 241.1 | 24.9 | 452 | nein | settings/light | — |
| png/mobile-calendar-dark.png | 390×844 | 91370 | 34 | 25.4 | 412 | nein | calendar/dark | — |
| png/mobile-calendar-light.png | 390×844 | 89310 | 241.2 | 27.3 | 471 | nein | calendar/light | — |
| png/mobile-chat-dark.png | 390×844 | 120523 | 39.9 | 38.7 | 470 | nein | chat/dark | — |
| png/mobile-chat-light.png | 390×844 | 119312 | 232.7 | 39.7 | 540 | nein | chat/light | — |

_Keine Verstöße gemessen._

#### Messdetails (atelier)

- Fokus-Stichprobe: `1440x900/dark/chat` → `button.icon-btn[aria-label="Befehlspalette öffnen"]`: outline: none 3px → solid 2px rgb(242, 183, 140) (offset 3px); :focus-visible=true · `1440x900/dark/nav` → `button.icon-btn[aria-label="Befehlspalette öffnen"]`: outline: none 3px → solid 2px rgb(242, 183, 140) (offset 3px); :focus-visible=true · `1440x900/dark/calendar` → `button.icon-btn[aria-label="Befehlspalette öffnen"]`: outline: none 3px → solid 2px rgb(242, 183, 140) (offset 3px); :focus-visible=true
- Niedrigste gemessene Kontrast-Paare (Auswahl): #6b5f51/#f2ece1 = 5.28:1 (Soll 4.5:1, 8×) · #6b5f51/#f3ede2 = 5.33:1 (Soll 4.5:1, 10×) · #9e421c/#f8e8da = 5.4:1 (Soll 4.5:1, 10×) · #7d5514/#f4e7cf = 5.4:1 (Soll 4.5:1, 2×) · #9e421c/#f2ece1 = 5.5:1 (Soll 4.5:1, 6×) · #9e421c/#f3ede2 = 5.55:1 (Soll 4.5:1, 3×)
- Deklarierte Token-Paare: keine expliziten Token-Paare in CONCEPT.md gefunden (DOM-Stichprobe maßgeblich)
- checks.json (fremd, nur informativ): Top-Keys slug, title, generatedAt, browser, environment, summary, matrix, contrastViolations, touchTargetViolations, tokenContrast, reducedMotionChecks, interactions, pngs, failures, rawLogs; eigene Messung maßgeblich.
- Style-Stichprobe (1440×900 chat): BG #1b1916 (Alpha 1), Text-Top #afa292/#d4c9b9/#efe7da, Akzente #2c2722/#e5966a/#3d2a1e, Radien-Top 999px/11px/10px/50px, Font Inter, "Helvetica Neue", Arial, sans-serif

### kommandobruecke

- Validiert: 2026-12-21T21:34:26.146Z · Dauer: 45.0 s · Snapshot: `566047d34da4`
- Pfad: `docs/design/2026-12-full-reset/concepts/kommandobruecke/`

| Pflichtdatei | Status | Größe | Hinweis |
|---|---|---|---|
| CONCEPT.md | PASS | 22.9 KB | # Kommandobrücke |
| index.html | PASS | 82.3 KB | — |
| manifest.json | PASS | 6.7 KB | gültiges JSON |
| checks.json | PASS | 43.2 KB | gültiges JSON (nicht als Wahrheit übernommen) |

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Pflichtdateien | **PASS** | 4/4 vorhanden | JSON-Validität geprüft |
| PNG-Set | **PASS** | 18 PNGs (≥12); Desktop 8/8; Mobil 4/4 (chat + calendar) | Maße: 0 falsch; Größe ≤20 KB: 0; leer/einfarbig: 0 |
| Offline | **PASS** | 0 externe Requests, 0 Websockets | alle Requests 127.0.0.1 / data: / blob: |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Request-Fehler 0, Load-Fehler 0 | 24/24 Loads: ok |
| Kein Overflow | **PASS** | 0/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: 0 px |
| Touch ≥44px | **PASS** | 0 Verstöße (Mobil 390×844, 32 Controls/Load, 0 Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |
| Kontrast AA (DOM, maßgeblich) | **PASS** | 0 Verstöße bei 3334 Textknoten/Placeholders; 0 unbestimmt (0%, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |
| Token-Paare (deklariert) | — (n/a) | keine expliziten Hex-Paare in CONCEPT.md | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |
| Tab-Fokus | **PASS** | 10/10 getestete Loads mit sichtbarem Fokus auf Button/Input | Tab-Fokus + :focus-visible |
| Reduced Motion | **PASS** | 10/10 Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |
| Overlay-A11y | **PASS** | 6 Loads mit offenem Overlay/Drawer; 128 verdeckte Controls (128 inert/aria-hidden); 0 ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |
| Layout-Stichprobe | **PASS** | außerhalb Viewport 0, Überlappungen 0, abgeschnitten 0, kaputte Bilder 0 | Ellipsis-Truncation: 74, bewusste line-clamps: 0, offene Overlays: 6 Loads |
| **Gesamt** | **PASS** | alle Kriterien PASS | — |

#### PNG-Prüfung (kommandobruecke)

| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |
|---|---|---|---|---|---|---|---|---|
| png/desktop-calendar-dark.png | 1440×900 | 221705 | 29.8 | 26.7 | 601 | nein | calendar/dark | — |
| png/desktop-calendar-light.png | 1440×900 | 216440 | 242.4 | 30.5 | 605 | nein | calendar/light | — |
| png/desktop-chat-dark.png | 1440×900 | 194355 | 26.4 | 22.2 | 609 | nein | chat/dark | — |
| png/desktop-chat-light.png | 1440×900 | 196022 | 243.5 | 24.3 | 620 | nein | chat/light | — |
| png/desktop-login-dark.png | 1440×900 | 150157 | 20.5 | 13.2 | 277 | nein | settings/dark | — |
| png/desktop-login-light.png | 1440×900 | 146782 | 237.5 | 17 | 312 | nein | settings/light | — |
| png/desktop-nav-dark.png | 1440×900 | 217651 | 26.4 | 19.4 | 592 | nein | nav/dark | — |
| png/desktop-nav-light.png | 1440×900 | 230591 | 218.5 | 52.8 | 677 | nein | nav/light | — |
| png/desktop-settings-dark.png | 1440×900 | 215374 | 29.6 | 25.9 | 531 | nein | settings/dark | — |
| png/desktop-settings-light.png | 1440×900 | 213744 | 243.3 | 29.5 | 551 | nein | settings/light | — |
| png/mobile-calendar-dark.png | 390×844 | 71249 | 40 | 39.8 | 623 | nein | calendar/dark | — |
| png/mobile-calendar-light.png | 390×844 | 71661 | 232.2 | 48.4 | 637 | nein | calendar/light | — |
| png/mobile-chat-dark.png | 390×844 | 76697 | 31.7 | 30.6 | 732 | nein | chat/dark | — |
| png/mobile-chat-light.png | 390×844 | 76345 | 238.3 | 33.2 | 763 | nein | chat/light | — |
| png/mobile-palette-dark.png | 390×844 | 82708 | 36.7 | 31.7 | 438 | nein | ?/dark | Screen/Theme unklar |
| png/mobile-palette-light.png | 390×844 | 81389 | 242.9 | 37.2 | 467 | nein | ?/light | Screen/Theme unklar |
| png/mobile-settings-dark.png | 390×844 | 78728 | 32.9 | 28.3 | 513 | nein | settings/dark | — |
| png/mobile-settings-light.png | 390×844 | 79334 | 241.7 | 31.7 | 590 | nein | settings/light | — |

_Keine Verstöße gemessen._

#### Messdetails (kommandobruecke)

- Fokus-Stichprobe: `1440x900/dark/chat` → `button.rail-logo[aria-label="omp-web · Zum Chat"]`: outline: none 3px → solid 2px rgb(140, 192, 255) (offset 2px); :focus-visible=true · `1440x900/dark/nav` → `input#navSearch`: outline: none 3px → solid 2px rgb(140, 192, 255) (offset 2px); :focus-visible=true · `1440x900/dark/calendar` → `button.rail-logo[aria-label="omp-web · Zum Chat"]`: outline: none 3px → solid 2px rgb(140, 192, 255) (offset 2px); :focus-visible=true
- Niedrigste gemessene Kontrast-Paare (Auswahl): #8493ad/#172a47 = 4.63:1 (Soll 4.5:1, 5×) · #55647e/#e3eaff = 4.98:1 (Soll 4.5:1, 5×) · #8493ad/#1a2338 = 5.04:1 (Soll 4.5:1, 8×) · #55647e/#e9eef7 = 5.14:1 (Soll 4.5:1, 4×) · #55647e/#f1f4fa = 5.43:1 (Soll 4.5:1, 5×) · #55647e/#f3f6fb = 5.52:1 (Soll 4.5:1, 3×)
- Deklarierte Token-Paare: keine expliziten Token-Paare in CONCEPT.md gefunden (DOM-Stichprobe maßgeblich)
- Offene Overlays/Drawer: `1440x900/dark/nav` `div#navScrim.scrim` (cover 1, 9 verdeckte Controls, 9 inert/aria-hidden, Hintergrund 23/47 geschützt) · `1440x900/dark/nav` `aside#navSheet.slideover[aria-label="Alles – Navigation und E"]` (cover 0.73, 14 verdeckte Controls, 14 inert/aria-hidden, Hintergrund 23/23 geschützt) · `1440x900/light/nav` `div#navScrim.scrim` (cover 1, 9 verdeckte Controls, 9 inert/aria-hidden, Hintergrund 23/47 geschützt) · `1440x900/light/nav` `aside#navSheet.slideover[aria-label="Alles – Navigation und E"]` (cover 0.73, 14 verdeckte Controls, 14 inert/aria-hidden, Hintergrund 23/23 geschützt) · `1024x768/dark/nav` `div#navScrim.scrim` (cover 1, 7 verdeckte Controls, 7 inert/aria-hidden, Hintergrund 23/47 geschützt) · `1024x768/dark/nav` `aside#navSheet.slideover[aria-label="Alles – Navigation und E"]` (cover 0.89, 16 verdeckte Controls, 16 inert/aria-hidden, Hintergrund 23/23 geschützt)
- checks.json (fremd, nur informativ): Top-Keys generatedAt, slug, browser, matrix, checks, status, runs; eigene Messung maßgeblich.
- Style-Stichprobe (1440×900 chat): BG #0d1220 (Alpha 1), Text-Top #a9b6ce/#8493ad/#e8eef9, Akzente #7db8ff/#141b2c/#0f1626, Radien-Top 6px/4px/8px/0px, Font "Geist Mono", "Geist Mono Symbols", ui-monospace, "DejaVu Sa

### studio-noir

- Validiert: 2026-12-21T21:35:11.425Z · Dauer: 54.4 s · Snapshot: `b0eacb873946`
- Pfad: `docs/design/2026-12-full-reset/concepts/studio-noir/`

| Pflichtdatei | Status | Größe | Hinweis |
|---|---|---|---|
| CONCEPT.md | PASS | 20.7 KB | # Studio Noir — Spatial Glass / Atmospheric Canvas |
| index.html | PASS | 66.3 KB | — |
| manifest.json | PASS | 6.3 KB | gültiges JSON |
| checks.json | PASS | 90.4 KB | gültiges JSON (nicht als Wahrheit übernommen) |

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Pflichtdateien | **PASS** | 4/4 vorhanden | JSON-Validität geprüft |
| PNG-Set | **PASS** | 14 PNGs (≥12); Desktop 8/8; Mobil 4/4 (chat + calendar) | Maße: 0 falsch; Größe ≤20 KB: 0; leer/einfarbig: 0 |
| Offline | **PASS** | 0 externe Requests, 0 Websockets | alle Requests 127.0.0.1 / data: / blob: |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Request-Fehler 0, Load-Fehler 0 | 24/24 Loads: ok |
| Kein Overflow | **PASS** | 0/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: 0 px |
| Touch ≥44px | **PASS** | 0 Verstöße (Mobil 390×844, 55 Controls/Load, 0 Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |
| Kontrast AA (DOM, maßgeblich) | **PASS** | 0 Verstöße bei 1838 Textknoten/Placeholders; 0 unbestimmt (0%, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |
| Token-Paare (deklariert) | **PASS** | 20 explizite Hex-Paare geprüft, 0 FAIL | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |
| Tab-Fokus | **PASS** | 10/10 getestete Loads mit sichtbarem Fokus auf Button/Input | Tab-Fokus + :focus-visible |
| Reduced Motion | **PASS** | 10/10 Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |
| Overlay-A11y | **PASS** | 6 Loads mit offenem Overlay/Drawer; 10 verdeckte Controls (10 inert/aria-hidden); 0 ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |
| Layout-Stichprobe | **PASS** | außerhalb Viewport 0, Überlappungen 0, abgeschnitten 0, kaputte Bilder 0 | Ellipsis-Truncation: 68, bewusste line-clamps: 18, offene Overlays: 6 Loads |
| **Gesamt** | **PASS** | alle Kriterien PASS | — |

#### PNG-Prüfung (studio-noir)

| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |
|---|---|---|---|---|---|---|---|---|
| png/desktop-calendar-dark.png | 1440×900 | 398468 | 33.7 | 27.8 | 863 | nein | calendar/dark | — |
| png/desktop-calendar-light.png | 1440×900 | 375030 | 242.1 | 30.2 | 793 | nein | calendar/light | — |
| png/desktop-chat-dark.png | 1440×900 | 445726 | 37.9 | 32.1 | 1063 | nein | chat/dark | — |
| png/desktop-chat-light.png | 1440×900 | 419379 | 237.3 | 32.6 | 931 | nein | chat/light | — |
| png/desktop-login-dark.png | 1440×900 | 578168 | 28 | 25.6 | 507 | nein | settings/dark | — |
| png/desktop-login-light.png | 1440×900 | 538176 | 231.5 | 26.7 | 433 | nein | settings/light | — |
| png/desktop-nav-dark.png | 1440×900 | 558373 | 32.8 | 31.5 | 987 | nein | nav/dark | — |
| png/desktop-nav-light.png | 1440×900 | 551460 | 236.2 | 32.3 | 834 | nein | nav/light | — |
| png/desktop-settings-dark.png | 1440×900 | 309989 | 32.5 | 29.1 | 774 | nein | settings/dark | — |
| png/desktop-settings-light.png | 1440×900 | 358783 | 208.5 | 38.1 | 883 | nein | settings/light | — |
| png/mobile-calendar-dark.png | 390×844 | 163858 | 39.5 | 32.9 | 830 | nein | calendar/dark | — |
| png/mobile-calendar-light.png | 390×844 | 155347 | 236 | 36.9 | 758 | nein | calendar/light | — |
| png/mobile-chat-dark.png | 390×844 | 163315 | 45 | 39.1 | 1338 | nein | chat/dark | — |
| png/mobile-chat-light.png | 390×844 | 148671 | 233.5 | 39.5 | 1006 | nein | chat/light | — |

_Keine Verstöße gemessen._

#### Messdetails (studio-noir)

- Fokus-Stichprobe: `1440x900/dark/chat` → `button.dock-logo[aria-label="omp-web Startseite"]`: outline: none 3px → solid 2px rgb(233, 222, 255) (offset 2px); :focus-visible=true · `1440x900/dark/nav` → `button.dock-logo[aria-label="omp-web Startseite"]`: outline: none 3px → solid 2px rgb(233, 222, 255) (offset 2px); :focus-visible=true · `1440x900/dark/calendar` → `button.dock-logo[aria-label="omp-web Startseite"]`: outline: none 3px → solid 2px rgb(233, 222, 255) (offset 2px); :focus-visible=true
- Niedrigste gemessene Kontrast-Paare (Auswahl): #a62c4b/#e4e1ef = 5.31:1 (Soll 4.5:1, 6×) · #116346/#d8deea = 5.36:1 (Soll 4.5:1, 2×) · #116346/#dce3eb = 5.6:1 (Soll 4.5:1, 2×) · #116346/#e4e1ef = 5.65:1 (Soll 4.5:1, 6×) · #a62c4b/#f7e9ee = 5.78:1 (Soll 4.5:1, 5×) · #d9cbff/#4e466d = 5.79:1 (Soll 4.5:1, 3×)
- Deklarierte Token-Paare aus CONCEPT.md (getrennt von DOM-Messung): #f3efff/#322b4e = 11.69:1 (deklariert 11.69:1) PASS [Zeile 132] · #c4bbe4/#322b4e = 7.27:1 (deklariert 7.27:1) PASS [Zeile 133] · #c4bbe4/#574185 = 4.63:1 (deklariert 4.63:1) PASS [Zeile 134] · #d9cbff/#584b81 = 5.09:1 (deklariert 5.09:1) PASS [Zeile 135] · #ffb4c3/#624972 = 4.63:1 (deklariert 4.63:1) PASS [Zeile 136] · #150f2e/#b197fc = 7.64:1 (deklariert 7.64:1) PASS [Zeile 137] · #150f2e/#c4aeff = 9.52:1 (deklariert 9.52:1) PASS [Zeile 138] · #150f2e/#9b7df8 = 5.86:1 (deklariert 5.86:1) PASS [Zeile 139] · #fbf9ff/#6b4be2 = 5.39:1 (deklariert 5.39:1) PASS [Zeile 140] · #f3efff/#2a2348 = 12.99:1 (deklariert 12.99:1) PASS [Zeile 141] · #1b1630/#f8f5fb = 16.15:1 (deklariert 16.15:1) PASS [Zeile 142] · #554b73/#f8f5fb = 7.36:1 (deklariert 7.36:1) PASS [Zeile 143] · #554b73/#d3c0e8 = 4.72:1 (deklariert 4.72:1) PASS [Zeile 144] · #4226b6/#dad2f5 = 6.65:1 (deklariert 6.65:1) PASS [Zeile 145] · #a62c4b/#e4d3e9 = 4.8:1 (deklariert 4.8:1) PASS [Zeile 146] · #ffffff/#5b3fd9 = 6.65:1 (deklariert 6.65:1) PASS [Zeile 147] · #ffffff/#6c4ee8 = 5.39:1 (deklariert 5.39:1) PASS [Zeile 148] · #ffffff/#4b2fbf = 8.54:1 (deklariert 8.54:1) PASS [Zeile 149] · #1b1630/#e3daff = 13.07:1 (deklariert 13.07:1) PASS [Zeile 150] · #1b1630/#ffffff = 17.44:1 (deklariert 17.44:1) PASS [Zeile 151]
- Offene Overlays/Drawer: `1440x900/dark/settings` `aside.settings-layer.panel` (cover 0.58, 0 verdeckte Controls, 0 inert/aria-hidden, Hintergrund 6/6 geschützt) · `1440x900/light/settings` `aside.settings-layer.panel` (cover 0.58, 0 verdeckte Controls, 0 inert/aria-hidden, Hintergrund 6/6 geschützt) · `1024x768/dark/settings` `aside.settings-layer.panel` (cover 0.69, 0 verdeckte Controls, 0 inert/aria-hidden, Hintergrund 6/6 geschützt) · `1024x768/light/settings` `aside.settings-layer.panel` (cover 0.69, 0 verdeckte Controls, 0 inert/aria-hidden, Hintergrund 6/6 geschützt) · `390x844/dark/settings` `aside.settings-layer.panel` (cover 1, 5 verdeckte Controls, 5 inert/aria-hidden, Hintergrund 5/5 geschützt) · `390x844/light/settings` `aside.settings-layer.panel` (cover 1, 5 verdeckte Controls, 5 inert/aria-hidden, Hintergrund 5/5 geschützt)
- checks.json (fremd, nur informativ): Top-Keys concept, generatedAt, browser, method, summary, metrics, checks, derivedPairs, matrix; eigene Messung maßgeblich.
- Style-Stichprobe (1440×900 chat): BG #150f2a (Alpha 1), Text-Top #f3efff/#d8d0f1/#c4bbe4, Akzente #1d1838/#97f0ca/#b197fc, Radien-Top 50px/999px/10px/18px, Font Inter, system-ui, -apple-system, "Segoe UI", sans-serif

### broadsheet

- Validiert: 2026-12-21T21:35:14.407Z · Dauer: 42.7 s · Snapshot: `812b630fd0c4`
- Pfad: `docs/design/2026-12-full-reset/concepts/broadsheet/`

| Pflichtdatei | Status | Größe | Hinweis |
|---|---|---|---|
| CONCEPT.md | PASS | 21.0 KB | # Broadsheet — Dense Pro Console / Newsroom Ops |
| index.html | PASS | 36.5 KB | — |
| manifest.json | PASS | 6.8 KB | gültiges JSON |
| checks.json | PASS | 22.1 KB | gültiges JSON (nicht als Wahrheit übernommen) |

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Pflichtdateien | **PASS** | 4/4 vorhanden | JSON-Validität geprüft |
| PNG-Set | **PASS** | 14 PNGs (≥12); Desktop 8/8; Mobil 4/4 (chat + calendar) | Maße: 0 falsch; Größe ≤20 KB: 0; leer/einfarbig: 0 |
| Offline | **PASS** | 0 externe Requests, 0 Websockets | alle Requests 127.0.0.1 / data: / blob: |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Request-Fehler 0, Load-Fehler 0 | 24/24 Loads: ok |
| Kein Overflow | **PASS** | 0/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: 0 px |
| Touch ≥44px | **PASS** | 0 Verstöße (Mobil 390×844, 25 Controls/Load, 0 Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |
| Kontrast AA (DOM, maßgeblich) | **PASS** | 0 Verstöße bei 3434 Textknoten/Placeholders; 0 unbestimmt (0%, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |
| Token-Paare (deklariert) | — (n/a) | keine expliziten Hex-Paare in CONCEPT.md | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |
| Tab-Fokus | **PASS** | 10/10 getestete Loads mit sichtbarem Fokus auf Button/Input | Tab-Fokus + :focus-visible |
| Reduced Motion | **PASS** | 10/10 Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |
| Overlay-A11y | **PASS** | 0 Loads mit offenem Overlay/Drawer; 0 verdeckte Controls (0 inert/aria-hidden); 0 ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |
| Layout-Stichprobe | **PASS** | außerhalb Viewport 0, Überlappungen 0, abgeschnitten 0, kaputte Bilder 0 | Ellipsis-Truncation: 90, bewusste line-clamps: 0 |
| **Gesamt** | **PASS** | alle Kriterien PASS | — |

#### PNG-Prüfung (broadsheet)

| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |
|---|---|---|---|---|---|---|---|---|
| png/desktop-calendar-dark.png | 1440×900 | 210653 | 38.8 | 24.5 | 461 | nein | calendar/dark | — |
| png/desktop-calendar-light.png | 1440×900 | 210689 | 242.1 | 29.1 | 491 | nein | calendar/light | — |
| png/desktop-chat-dark.png | 1440×900 | 246317 | 40 | 28.2 | 453 | nein | chat/dark | — |
| png/desktop-chat-light.png | 1440×900 | 246518 | 241.2 | 32.8 | 496 | nein | chat/light | — |
| png/desktop-login-dark.png | 1440×900 | 54815 | 32.2 | 18.3 | 222 | nein | settings/dark | — |
| png/desktop-login-light.png | 1440×900 | 55404 | 239.2 | 20.8 | 228 | nein | settings/light | — |
| png/desktop-nav-dark.png | 1440×900 | 244612 | 40.7 | 25.6 | 402 | nein | nav/dark | — |
| png/desktop-nav-light.png | 1440×900 | 243134 | 244.3 | 30.3 | 450 | nein | nav/light | — |
| png/desktop-settings-dark.png | 1440×900 | 185161 | 38.2 | 22.1 | 366 | nein | settings/dark | — |
| png/desktop-settings-light.png | 1440×900 | 186390 | 244.3 | 27.3 | 378 | nein | settings/light | — |
| png/mobile-calendar-dark.png | 390×844 | 63981 | 43.4 | 29.5 | 548 | nein | calendar/dark | — |
| png/mobile-calendar-light.png | 390×844 | 63426 | 238.6 | 35.5 | 558 | nein | calendar/light | — |
| png/mobile-chat-dark.png | 390×844 | 93688 | 46.1 | 38.9 | 476 | nein | chat/dark | — |
| png/mobile-chat-light.png | 390×844 | 93593 | 231.4 | 44.9 | 541 | nein | chat/light | — |

_Keine Verstöße gemessen._

#### Messdetails (broadsheet)

- Fokus-Stichprobe: `1440x900/dark/chat` → `button.side-link`: outline: none 3px → solid 2px rgb(255, 107, 61) (offset -2px); :focus-visible=true · `1440x900/dark/nav` → `button.side-link.active`: outline: none 3px → solid 2px rgb(255, 107, 61) (offset -2px); :focus-visible=true · `1440x900/dark/calendar` → `button.side-link`: outline: none 3px → solid 2px rgb(255, 107, 61) (offset -2px); :focus-visible=true
- Niedrigste gemessene Kontrast-Paare (Auswahl): #c2410c/#edf0f3 = 4.53:1 (Soll 4.5:1, 3×) · #ff6b3d/#2a323b = 4.59:1 (Soll 4.5:1, 2×) · #c2410c/#f4f6f8 = 4.78:1 (Soll 4.5:1, 2×) · #c2410c/#ffffff = 5.18:1 (Soll 4.5:1, 4×) · #ffffff/#c2410c = 5.18:1 (Soll 4.5:1, 9×) · #9aa7b4/#2a323b = 5.29:1 (Soll 4.5:1, 9×)
- Deklarierte Token-Paare: keine expliziten Token-Paare in CONCEPT.md gefunden (DOM-Stichprobe maßgeblich)
- checks.json (fremd, nur informativ): Top-Keys slug, generatedAt, tool, command, environment, summary, overall, checks; eigene Messung maßgeblich.
- Style-Stichprobe (1440×900 chat): BG #171b20 (Alpha 1), Text-Top #9aa7b4/#e7ecf1/#74b9ff, Akzente #1f252c/#74b9ff/#5ad68f, Radien-Top 4px/3px/0px/2px, Font Inter, system-ui, -apple-system, sans-serif

### mosaik

- Validiert: 2026-12-21T21:35:57.453Z · Dauer: 42.3 s · Snapshot: `cf7753ef3d96`
- Pfad: `docs/design/2026-12-full-reset/concepts/mosaik/`

| Pflichtdatei | Status | Größe | Hinweis |
|---|---|---|---|
| CONCEPT.md | PASS | 15.6 KB | # Mosaik — Modular Bento Cards / Widget Workspace |
| index.html | PASS | 63.6 KB | — |
| manifest.json | PASS | 6.5 KB | gültiges JSON |
| checks.json | PASS | 28.0 KB | gültiges JSON (nicht als Wahrheit übernommen) |

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Pflichtdateien | **PASS** | 4/4 vorhanden | JSON-Validität geprüft |
| PNG-Set | **PASS** | 18 PNGs (≥12); Desktop 8/8; Mobil 4/4 (chat + nav) | Maße: 0 falsch; Größe ≤20 KB: 0; leer/einfarbig: 0 |
| Offline | **PASS** | 0 externe Requests, 0 Websockets | alle Requests 127.0.0.1 / data: / blob: |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Request-Fehler 0, Load-Fehler 0 | 24/24 Loads: ok |
| Kein Overflow | **PASS** | 0/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: 0 px |
| Touch ≥44px | **PASS** | 0 Verstöße (Mobil 390×844, 23 Controls/Load, 0 Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |
| Kontrast AA (DOM, maßgeblich) | **PASS** | 0 Verstöße bei 1888 Textknoten/Placeholders; 0 unbestimmt (0%, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |
| Token-Paare (deklariert) | **PASS** | 2 explizite Hex-Paare geprüft, 0 FAIL | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |
| Tab-Fokus | **PASS** | 10/10 getestete Loads mit sichtbarem Fokus auf Button/Input | Tab-Fokus + :focus-visible |
| Reduced Motion | **PASS** | 10/10 Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |
| Overlay-A11y | **PASS** | 0 Loads mit offenem Overlay/Drawer; 0 verdeckte Controls (0 inert/aria-hidden); 0 ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |
| Layout-Stichprobe | **PASS** | außerhalb Viewport 0, Überlappungen 0, abgeschnitten 0, kaputte Bilder 0 | Ellipsis-Truncation: 8, bewusste line-clamps: 16 |
| **Gesamt** | **PASS** | alle Kriterien PASS | — |

#### PNG-Prüfung (mosaik)

| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |
|---|---|---|---|---|---|---|---|---|
| png/desktop-calendar-dark.png | 1440×900 | 136300 | 32.4 | 23.3 | 577 | nein | calendar/dark | — |
| png/desktop-calendar-light.png | 1440×900 | 141609 | 243.5 | 24 | 681 | nein | calendar/light | — |
| png/desktop-chat-dark.png | 1440×900 | 202047 | 35.4 | 30.5 | 543 | nein | chat/dark | — |
| png/desktop-chat-light.png | 1440×900 | 200989 | 241.8 | 31.5 | 699 | nein | chat/light | — |
| png/desktop-login-dark.png | 1440×900 | 64955 | 29.8 | 32.3 | 286 | nein | settings/dark | — |
| png/desktop-login-light.png | 1440×900 | 62102 | 236.1 | 33 | 300 | nein | settings/light | — |
| png/desktop-nav-dark.png | 1440×900 | 217285 | 35.8 | 29.7 | 691 | nein | nav/dark | — |
| png/desktop-nav-light.png | 1440×900 | 212851 | 229.4 | 49 | 809 | nein | nav/light | — |
| png/desktop-settings-dark.png | 1440×900 | 168483 | 40.1 | 41.3 | 578 | nein | settings/dark | — |
| png/desktop-settings-light.png | 1440×900 | 165250 | 234.6 | 41.3 | 688 | nein | settings/light | — |
| png/mobile-calendar-dark.png | 390×844 | 68687 | 36.8 | 35.1 | 676 | nein | calendar/dark | — |
| png/mobile-calendar-light.png | 390×844 | 68837 | 237.5 | 36.4 | 747 | nein | calendar/light | — |
| png/mobile-chat-dark.png | 390×844 | 92256 | 40 | 38.3 | 618 | nein | chat/dark | — |
| png/mobile-chat-light.png | 390×844 | 92279 | 236.4 | 39.7 | 753 | nein | chat/light | — |
| png/mobile-nav-dark.png | 390×844 | 93265 | 41.6 | 37.3 | 771 | nein | nav/dark | — |
| png/mobile-nav-light.png | 390×844 | 91749 | 232.9 | 38.6 | 919 | nein | nav/light | — |
| png/mobile-settings-dark.png | 390×844 | 74904 | 44.1 | 47 | 727 | nein | settings/dark | — |
| png/mobile-settings-light.png | 390×844 | 73284 | 229.9 | 48.6 | 891 | nein | settings/light | — |

_Keine Verstöße gemessen._

#### Messdetails (mosaik)

- Fokus-Stichprobe: `1440x900/dark/chat` → `button#projectSwitcherBtn.switcher.press[aria-label="Workspace wechseln: omp-"]`: outline: none 3px → solid 3px rgb(124, 155, 255) (offset 2px); :focus-visible=true · `1440x900/dark/nav` → `button#projectSwitcherBtn.switcher.press[aria-label="Workspace wechseln: omp-"]`: outline: none 3px → solid 3px rgb(124, 155, 255) (offset 2px); :focus-visible=true · `1440x900/dark/calendar` → `button#projectSwitcherBtn.switcher.press[aria-label="Workspace wechseln: omp-"]`: outline: none 3px → solid 3px rgb(124, 155, 255) (offset 2px); :focus-visible=true
- Niedrigste gemessene Kontrast-Paare (Auswahl): #2f5be0/#e6ebfb = 4.78:1 (Soll 4.5:1, 12×) · #7c9bff/#282b44 = 5.26:1 (Soll 4.5:1, 12×) · #a8410f/#faebe4 = 5.27:1 (Soll 4.5:1, 9×) · #a9335a/#f6e7ec = 5.31:1 (Soll 4.5:1, 8×) · #5e5e6b/#f6e7ec = 5.34:1 (Soll 4.5:1, 5×) · #5e5e6b/#e6ebfb = 5.36:1 (Soll 4.5:1, 10×)
- Deklarierte Token-Paare aus CONCEPT.md (getrennt von DOM-Messung): #111119/#7c9bff = 7.15:1 PASS [Zeile 72] · #2f5be0/#e6ebfb = 4.78:1 (deklariert 4.78:1) PASS [Zeile 74]
- checks.json (fremd, nur informativ): Top-Keys slug, generatedAt, browser, method, viewports, themes, screens, summary, matrices, contrast, touchTargets, unnamedControls, overflow, clippedTexts, ellipsisTruncations; eigene Messung maßgeblich.
- Style-Stichprobe (1440×900 chat): BG #111119 (Alpha 1), Text-Top #a9a9bf/#f1f1f8/#5fc79a, Akzente #1c1c2a/#242436/#7c9bff, Radien-Top 999px/50px/14px/0px, Font Inter, system-ui, -apple-system, "Segoe UI", sans-serif

### kairos

- Validiert: 2026-12-21T21:36:06.081Z · Dauer: 44.5 s · Snapshot: `bdad39036d57`
- Pfad: `docs/design/2026-12-full-reset/concepts/kairos/`

| Pflichtdatei | Status | Größe | Hinweis |
|---|---|---|---|
| CONCEPT.md | PASS | 19.6 KB | # Kairos — Timeline / Activity Ledger („Tagesbuch“) |
| index.html | PASS | 86.6 KB | — |
| manifest.json | PASS | 5.7 KB | gültiges JSON |
| checks.json | PASS | 73.5 KB | gültiges JSON (nicht als Wahrheit übernommen) |

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Pflichtdateien | **PASS** | 4/4 vorhanden | JSON-Validität geprüft |
| PNG-Set | **PASS** | 16 PNGs (≥12); Desktop 8/8; Mobil 4/4 (chat + calendar) | Maße: 0 falsch; Größe ≤20 KB: 0; leer/einfarbig: 0 |
| Offline | **PASS** | 0 externe Requests, 0 Websockets | alle Requests 127.0.0.1 / data: / blob: |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Request-Fehler 0, Load-Fehler 0 | 24/24 Loads: ok |
| Kein Overflow | **PASS** | 0/24 Loads mit scrollWidth > innerWidth+1 | max scrollWidth-Diff: 0 px |
| Touch ≥44px | **PASS** | 0 Verstöße (Mobil 390×844, 16 Controls/Load, 0 Inline-Links ausgenommen) | Toleranz 43,5 px; Checkbox/Radio: zugehöriges Label/Input als Tap-Ziel |
| Kontrast AA (DOM, maßgeblich) | **PASS** | 0 Verstöße bei 2056 Textknoten/Placeholders; 0 unbestimmt (0%, BG-Bild/Gradient/backdrop-filter) | AA 4,5:1 / 3:1 groß; DOM-Messung entscheidet |
| Token-Paare (deklariert) | **PASS** | 1 explizite Hex-Paare geprüft, 0 FAIL | getrennt ausgewiesen; Palettentabellen (Dark|Light) nie als Paar; kein Einfluss auf DOM-Urteil |
| Tab-Fokus | **PASS** | 10/10 getestete Loads mit sichtbarem Fokus auf Button/Input | Tab-Fokus + :focus-visible |
| Reduced Motion | **PASS** | 10/10 Loads unter prefers-reduced-motion ohne Animation/Transition > 0,05 s | Emulation + Reload |
| Overlay-A11y | **PASS** | 6 Loads mit offenem Overlay/Drawer; 90 verdeckte Controls (90 inert/aria-hidden); 0 ungeschützte Befunde | Hintergrund inert/aria-hidden geprüft; verdeckte Controls zählen nicht als Overlap |
| Layout-Stichprobe | **PASS** | außerhalb Viewport 0, Überlappungen 0, abgeschnitten 0, kaputte Bilder 0 | Ellipsis-Truncation: 6, bewusste line-clamps: 0, offene Overlays: 6 Loads |
| **Gesamt** | **PASS** | alle Kriterien PASS | — |

#### PNG-Prüfung (kairos)

| Datei | Maße | Bytes | meanLum | σLum | Farben (quant.) | Blank | Inferenz Screen/Theme | Hinweis |
|---|---|---|---|---|---|---|---|---|
| png/desktop-calendar-dark.png | 1440×900 | 178392 | 27.7 | 21.8 | 426 | nein | calendar/dark | — |
| png/desktop-calendar-light.png | 1440×900 | 181453 | 235.4 | 20.9 | 441 | nein | calendar/light | — |
| png/desktop-chat-dark.png | 1440×900 | 237897 | 31.5 | 28.1 | 419 | nein | chat/dark | — |
| png/desktop-chat-light.png | 1440×900 | 241108 | 235.6 | 27.3 | 460 | nein | chat/light | — |
| png/desktop-login-dark.png | 1440×900 | 122375 | 35.1 | 26.2 | 251 | nein | settings/dark | — |
| png/desktop-login-light.png | 1440×900 | 124039 | 234.1 | 24.8 | 267 | nein | settings/light | — |
| png/desktop-nav-dark.png | 1440×900 | 208710 | 26.2 | 22 | 359 | nein | nav/dark | — |
| png/desktop-nav-light.png | 1440×900 | 223381 | 204.3 | 51.5 | 420 | nein | nav/light | — |
| png/desktop-settings-dark.png | 1440×900 | 156519 | 31.3 | 24.3 | 324 | nein | settings/dark | — |
| png/desktop-settings-light.png | 1440×900 | 155953 | 238.2 | 24.2 | 351 | nein | settings/light | — |
| png/mobile-calendar-dark.png | 390×844 | 79743 | 32.4 | 29.6 | 447 | nein | calendar/dark | — |
| png/mobile-calendar-light.png | 390×844 | 80253 | 233.2 | 28.8 | 459 | nein | calendar/light | — |
| png/mobile-chat-dark.png | 390×844 | 88684 | 37.3 | 38 | 486 | nein | chat/dark | — |
| png/mobile-chat-light.png | 390×844 | 90477 | 230.1 | 37.1 | 554 | nein | chat/light | — |
| png/mobile-register-dark.png | 390×844 | 69436 | 37.3 | 29.7 | 316 | nein | ?/dark | Screen/Theme unklar |
| png/mobile-register-light.png | 390×844 | 68896 | 238.4 | 30.6 | 351 | nein | ?/light | Screen/Theme unklar |

_Keine Verstöße gemessen._

#### Messdetails (kairos)

- Fokus-Stichprobe: `1440x900/dark/chat` → `button#projectBtn.project-switch[aria-label="Projekt wechseln: omp-we"]`: outline: none 3px → solid 2px rgb(255, 176, 136) (offset 2px); :focus-visible=true · `1440x900/dark/nav` → `button.icon-btn.icon-btn--bordered[aria-label="Register schließen"]`: outline: none 3px → solid 2px rgb(255, 176, 136) (offset 2px); :focus-visible=true · `1440x900/dark/calendar` → `button#projectBtn.project-switch[aria-label="Projekt wechseln: omp-we"]`: outline: none 3px → solid 2px rgb(255, 176, 136) (offset 2px); :focus-visible=true
- Niedrigste gemessene Kontrast-Paare (Auswahl): #6b6256/#eee3d6 = 4.72:1 (Soll 4.5:1, 6×) · #faf7f0/#c2410c = 4.84:1 (Soll 4.5:1, 5×) · #a83708/#f5ded1 = 5.06:1 (Soll 4.5:1, 12×) · #6b6256/#f1ece2 = 5.09:1 (Soll 4.5:1, 9×) · #6b6256/#f4efe5 = 5.23:1 (Soll 4.5:1, 11×) · #3f6152/#eee3d6 = 5.44:1 (Soll 4.5:1, 6×)
- Deklarierte Token-Paare aus CONCEPT.md (getrennt von DOM-Messung): #faf7f0/#c2410c = 4.84:1 (deklariert 4.84:1) PASS [Zeile 139]
- Offene Overlays/Drawer: `1440x900/dark/nav` `div#registerOverlay.overlay.overlay--register` (cover 1, 19 verdeckte Controls, 19 inert/aria-hidden, Hintergrund 19/19 geschützt) · `1440x900/light/nav` `div#registerOverlay.overlay.overlay--register` (cover 1, 19 verdeckte Controls, 19 inert/aria-hidden, Hintergrund 19/19 geschützt) · `1024x768/dark/nav` `div#registerOverlay.overlay.overlay--register` (cover 1, 14 verdeckte Controls, 14 inert/aria-hidden, Hintergrund 14/14 geschützt) · `1024x768/light/nav` `div#registerOverlay.overlay.overlay--register` (cover 1, 14 verdeckte Controls, 14 inert/aria-hidden, Hintergrund 14/14 geschützt) · `390x844/dark/nav` `div#registerOverlay.overlay.overlay--register` (cover 1, 12 verdeckte Controls, 12 inert/aria-hidden, Hintergrund 12/12 geschützt) · `390x844/light/nav` `div#registerOverlay.overlay.overlay--register` (cover 1, 12 verdeckte Controls, 12 inert/aria-hidden, Hintergrund 12/12 geschützt)
- checks.json (fremd, nur informativ): Top-Keys slug, generatedAt, browser, thresholds, viewports, matrix, overlays, motion, focus, interactive, pngs, summary, mobile, pngsRequired, interactiveAssertions; eigene Messung maßgeblich.
- Style-Stichprobe (1440×900 chat): BG #181512 (Alpha 1), Text-Top #b9ae9f/#f0e8dc/#9dbfaf, Akzente #ffb088/#211d18/#2a251f, Radien-Top 10px/999px/0px/6px, Font Inter, system-ui, -apple-system, "Segoe UI", sans-serif

## 4. Divergenz-Stichprobe

Automatische Stichprobe aus `CONCEPT.md` (These/Typografie/Hex-Farben) und computierten Styles (1440×900, chat, dark+light): Display-/H1- und Body-Font, dominante Hintergrund-/Text-/Akzentfarben, Radien-Profil, Nav-Muster, Elementdichte.

| Konzept | These (Kurz) | Display-/H1-Font | Body-Font | Dark BG / Akzent | Light BG / Akzent | Radien (mean / Top) | Nav-Muster | Elemente |
|---|---|---|---|---|---|---|---|---|
| atelier | Atelier übersetzt omp-web in einen stillen Arbeitsraum: Eine leise Bibliothek links, eine maximal 760 px breit | P052 (serif) · --font-display: P052 | Inter (sans) | #1b1916 / #2c2722 | #faf6ee / #241f19 | 240.9 px / 999px×8, 11px×8, 10px×5 | sidebar-left | 1124 |
| kommandobruecke | omp-web fühlt sich an wie eine Kommandozentrale, die man mit der Tastatur fliegt: eine schmale Icon-Rail, eine | Inter (sans) | Geist Mono (mono) | #0d1220 / #7db8ff | #f1f4fa / #44526b | 6.3 px / 6px×26, 4px×20, 8px×15 | rail-left | 2018 |
| studio-noir | omp-web ist kein Formular, sondern ein Arbeitsraum: ein Gespräch, wechselnde Sitzungen, ein Kalender und wenig | Space Grotesk (sans) · --font-display: Space Grotesk | Inter (sans) | #150f2a / #1d1838 | #efeaf9 / #1b1630 | 315.7 px / 50px×20, 999px×18, 10px×6 | rail-left | 1294 |
| broadsheet | **Broadsheet** ist das Arbeitspult einer Nachrichtenredaktion, übersetzt in eine Konsole für Coding-Agenten: d | Inter (sans) | Inter (sans) | #171b20 / #1f252c | #edf0f3 / #12171c | 2.8 px / 4px×27, 3px×21, 0px×12 | sidebar-left | 2070 |
| mosaik | **These:** omp-web ist kein Chat-Fenster mit angehängter Toolbar, sondern ein **modulares Bento-Board**: großz | Space Grotesk (sans) · --font-display: Space Grotesk | Inter (sans) | #111119 / #1c1c2a | #f6f3eb / #2f5be0 | 469.7 px / 999px×33, 50px×21, 14px×6 | topbar | 1199 |
| kairos | Kairos (griech. „der rechte Augenblick“) begreift den Workspace nicht als Sammlung von Werkzeugen, sondern als | Kairos Serif (serif) | Inter (sans) | #181512 / #ffb088 | #f1ece2 / #211c16 | 146.6 px / 10px×11, 999px×7, 0px×7 | rail-left | 1607 |

**Paarweise Ähnlichkeit** (0 = maximal verschieden, 1 = identisch). Skin-Verdacht nur bei wirklicher Ähnlichkeit in Display-Typografie UND Layout-/Paradigma-Ähnlichkeit (oder Gesamtwert ≥ 0,78); gemeinsame Body-Schrift (z. B. Inter) ist kein Skin-Indiz, Paletten-/Radien-Ähnlichkeit allein löst keinen Verdacht aus. „These“ = Jaccard der These-Tokens, nur berechnet wenn beide CONCEPT.md-Thesen vorliegen.

| Paar | Display-Typo | Layout | These | Palette | Radien | Gesamt | Skin-Verdacht | Gründe |
|---|---|---|---|---|---|---|---|---|
| studio-noir ↔ mosaik | 1 | 0.385 | 0.058 | 0.814 | 0.939 | 0.618 | nein | gleiche H1-/Display-Schrift (Space Grotesk); ähnliche Palette (BG/Accent-Sim 0.814); ähnliches Radien-Profil (0.939) |
| atelier ↔ kairos | 0.55 | 0.312 | 0.02 | 0.764 | 0.94 | 0.448 | nein | ähnliche Palette (BG/Accent-Sim 0.764); ähnliches Radien-Profil (0.94) |
| kommandobruecke ↔ kairos | 0 | 0.958 | 0 | 0.746 | 0.817 | 0.447 | nein | gleiches Nav-/Layout-Muster (rail-left); ähnliches Radien-Profil (0.817) |
| kommandobruecke ↔ studio-noir | 0.25 | 0.845 | 0.037 | 0.694 | 0.222 | 0.434 | nein | gleiches Nav-/Layout-Muster (rail-left) |
| studio-noir ↔ kairos | 0.15 | 0.879 | 0.02 | 0.721 | 0.425 | 0.433 | nein | gleiches Nav-/Layout-Muster (rail-left) |
| atelier ↔ broadsheet | 0.05 | 0.842 | 0.016 | 0.953 | 0 | 0.382 | nein | gleiches Nav-/Layout-Muster (sidebar-left); ähnliche Palette (BG/Accent-Sim 0.953) |
| broadsheet ↔ mosaik | 0.55 | 0.207 | 0.036 | 0.809 | 0.016 | 0.34 | nein | ähnliche Palette (BG/Accent-Sim 0.809) |
| studio-noir ↔ broadsheet | 0.45 | 0.216 | 0.016 | 0.952 | 0.036 | 0.329 | nein | ähnliche Palette (BG/Accent-Sim 0.952) |
| atelier ↔ studio-noir | 0.05 | 0.31 | 0.061 | 0.926 | 0.595 | 0.293 | nein | ähnliche Palette (BG/Accent-Sim 0.926) |
| kommandobruecke ↔ mosaik | 0.35 | 0.235 | 0.013 | 0.666 | 0.034 | 0.266 | nein | — |
| atelier ↔ mosaik | 0.05 | 0.324 | 0.028 | 0.806 | 0.482 | 0.264 | nein | ähnliche Palette (BG/Accent-Sim 0.806) |
| kommandobruecke ↔ broadsheet | 0.05 | 0.351 | 0 | 0.68 | 0.491 | 0.251 | nein | — |
| atelier ↔ kommandobruecke | 0 | 0.282 | 0.018 | 0.677 | 0.762 | 0.245 | nein | — |
| broadsheet ↔ kairos | 0.05 | 0.31 | 0.016 | 0.743 | 0.053 | 0.209 | nein | — |
| mosaik ↔ kairos | 0.05 | 0.267 | 0.028 | 0.589 | 0.294 | 0.201 | nein | — |

**Ergebnis:** Kein Paar überschreitet die Skin-Verdacht-Schwelle; die 6 Konzepte unterscheiden sich in gemessener Palette, Typografie, Radien und/oder Struktur deutlich.

## 5. Root-Galerie (index.html, README.md, COMPARISON.md, DECISIONS.md)

| Kriterium | Status | Messwert | Details |
|---|---|---|---|
| Dateien | **PASS** | index.html: da, README.md: da, COMPARISON.md: da, DECISIONS.md: da, AUDIT.md: da | — |
| Offline | **PASS** | 0 externe Requests |  |
| 0 Errors | **PASS** | Konsole 0, Page 0, lokale Fehler 0 | — |
| Kein Overflow | **PASS** | 1440x900: 1440/1440 (dark) · 1440/1440 (light); 1024x768: 1024/1024 (dark) · 1024/1024 (light); 390x844: 390/390 (dark) · 390/390 (light) | 1440×900, 1024×768 & 390×844, dark+light |
| Bilder laden | **PASS** | 93 <img>, 0 kaputt, 0 fehlende CSS-Background-URLs | naturalWidth>0 inkl. Lightbox-Bild |
| Links gültig | **PASS** | 31 interne Links, 0 fehlend, 0 Anker fehlend, 0 externe Links, Markdown-Links fehlend 0 | — |
| Touch ≥44px | **PASS** | 150 Controls (390×844, dark+light, max. je Load), 0 Verstöße, 0 Inline-Links ausgenommen | Toleranz 43,5 px |
| Kontrast (DOM) | **PASS** | 0 Verstöße bei 6588 Textknoten/Placeholders; 0 unbestimmt (0.0%) | 3 Viewports × dark+light; AA 4,5:1 / 3:1 groß |
| Lightbox Esc | **PASS** | 3/3 Viewports bestanden (Trigger-Klick öffnet Dialog, Escape schließt) | 1440×900, 1024×768 & 390×844 |
| **Gesamt** | **PASS** | — | — |

- COMPARISON.md erwähnt Konzepte: atelier=ja, kommandobruecke=ja, studio-noir=ja, broadsheet=ja, mosaik=ja, kairos=ja

## 6. Methodik & Grenzen

- **Server/Offline:** lokaler statischer Server auf `127.0.0.1` (Port zufällig), Wurzel `docs/design/2026-12-full-reset`. Jeder Request außerhalb `127.0.0.1:<port>` / `localhost:<port>` / `data:` / `blob:` / `about:` wird per Playwright-Route blockiert und als externer Request gezählt.
- **Loads:** pro Konzept 3 Viewports (1440×900, 1024×768, 390×844) × 2 Themes × 4 Screens (`?screen=chat|nav|calendar|settings&theme=dark|light`) = 24 Loads; nach `load` + `fonts.ready` + Abwarten endlicher Entrance-Animationen inkl. Stagger-Delays (Polling bis max. 2,4 s + 80 ms Ruhe) gemessen.
- **Touch-Targets:** nur 390×844; interaktive Controls inkl. `a[href]`, `button`, `input`, `select`, `textarea`, `[role=…]`, `[tabindex]`, `[onclick]`; Checkbox/Radio wird über alle zugehörigen Klickziele (Input selbst, umschließendes `<label>`, `label[for]`) bewertet – trifft eines ≥44 px, gilt das Control als erfüllt; sichtbare Text-Inline-Links (display inline, kein Padding/Hintergrund, Elterntext länger) ausgenommen; Mindestmaß 44×44 px (Toleranz 43,5 px), unabhängig von Scroll-Clipping im aktuellen Scrollstand.
- **Kontrast:** effektive Textfarbe (inkl. `-webkit-text-fill-color`, Opazität) gegen effektiven Hintergrund (Compositing der Ancestor-Backgrounds, Basis Weiß; opake feste Hintergründe überdecken Ancestor-Gradienten); WCAG-AA 4,5:1 normal, 3:1 für große Texte (≥24 px bzw. ≥18,66 px bold); Platzhaltertexte geprüft; deaktivierte Controls ausgenommen; Texte über sichtbarem `background-image`/Gradient/`backdrop-filter` oder `background-clip:text` werden als „unbestimmt“ gezählt und nicht als FAIL gewertet. Hohe Unbestimmt-Anteile (>10 %) sind in der Matrix mit ⚠ markiert. Die **DOM-Messung ist maßgeblich**; deklarierte Token-Paare werden separat ausgewiesen.
- **Fokus:** Tastatur-Tab-Suche (max. 24 Stops) bis zum ersten Button/Input; Vergleich der Computed Styles (outline, box-shadow, border-, background-, Textfarbe, transform/filter) vor/nach Fokus; `:focus-visible` mit erfasst; 10 Loads pro Konzept (1440×900 alle Screens/Themes + 390×844 chat dark+light).
- **Reduced Motion:** `emulateMedia({ reducedMotion: "reduce" })` + Reload; geprüft werden `animationDuration`/`transitionDuration` > 0,05 s je sichtbarem Element (html, body, body *) sowie laufende Animations aus `document.getAnimations()` mit Dauer > 50 ms (Chrome listet 0,01-ms-Animationen nach Reload teils noch als „running“; die zählen nicht als Verstoß); 10 Loads pro Konzept.
- **Layout-Stichprobe:** horizontaler Overflow (`documentElement.scrollWidth <= innerWidth + 1`); sichtbare Text-/Medien-/interaktive Elemente außerhalb des Viewports (ohne horizontale Clip-/Scroll-Container; absichtlich off-canvas positionierte `position:absolute|fixed`-Elemente wie Skip-Links mit `left:-9999px` oder geschlossene, außerhalb des Viewports liegende Drawer werden ausgeschlossen); überlappende Controls (>25 % der kleineren sichtbaren Fläche, Rects auf Scroll-/Clip-Container geklemmt, ohne Parent/Child-/Label-Geschwister). Controls, deren Mitte von einem offenen Overlay/Drawer/Scrim verdeckt ist, zählen nicht als Überlappung mit darunterliegenden Controls (kleine schwebende Controls wie FABs sind keine Overlays – ihre Kollisionen bleiben echte Überlappungen). Abgeschnittene Texte (overflow hidden/clip ohne Ellipsis; `-webkit-line-clamp` zählt als bewusste Kürzung); kaputte `<img>` (`complete && naturalWidth===0`).
- **Overlay-A11y:** offene Overlays/Drawer/Scrims (modal-artige Klasse/Rolle oder großflächige `position:fixed/absolute`-Ebene mit hohem z-index) werden erkannt; verdeckte Hintergrund-Controls werden nur ausgeschlossen, wenn der Hintergrund `inert` oder `aria-hidden="true"` ist. Fehlt beides, wird dies als eigener Befund „Overlay-A11y“ ausgewiesen (nicht als Überlappung).
- **PNG:** IHDR-Maße; Dekodierung via sharp; Luminanz-Stddev, quantisierte Farbanzahl, Dominanzanteil; Dateien > 20.000 Bytes; blank bei σLum < 2,5 oder < 4 Farben oder Dominanz > 99,2 %; Screen/Theme aus `manifest.json` + Dateinamen inferiert (Login zählt zu Settings). Zusätzlich mtime-Abgleich: PNGs, die älter als die neueste HTML/CSS/JS-Datei sind, werden als Auffälligkeit „PNG-Set älter als Code“ ausgewiesen.
- **Token-Paare (deklariert, getrennt von DOM):** aus `CONCEPT.md` werden nur echte Hex-Kontrastpaare nachgerechnet: Zeilen aus expliziten Kontrasttabellen (Header mit Paar/Kontrast bzw. fg- und bg-Spalte) oder Formulierungen `#fg auf #bg` mit direktem Bezug. Palettentabellen mit zwei Theme-Spalten (`Token | Dark | Light`, `Farbe | Dunkel | Hell`) werden nie als fg/bg-Paar interpretiert. Deklarierte Werte ohne Hex-Bezug (nur Token-Namen) sind maschinell nicht nachrechenbar; Token-Paare beeinflussen das DOM-Kontrasturteil nicht.
- **Divergenz-Stichprobe:** quantitative Heuristik für Skin-Verdacht – vergleicht Display-/H1-Typografie (Familie/Klasse/Skala), Layout-Paradigma (Nav-Muster, Elementdichte), These-Tokens (nur wenn beide CONCEPT.md-Thesen vorliegen), Palette (Akzent gewichtet) und Radien-Profil. Gemeinsame neutrale Body-Schrift (z. B. Inter/system-ui) zählt nicht als Ähnlichkeit; mono-/serif-Body gilt als Paradigma-Unterschied. Skin-Verdacht nur bei Kombination aus Display-Typo + Layout/Paradigma (oder Gesamtwert ≥ 0,78); keine ästhetische Bewertung.
- **Root-Galerie:** 3 Viewports (1440×900, 1024×768, 390×844) × Dark+Light (Theme-Toggle); offline (0 externe Requests/WebSockets), 0 Console-/Page-/Request-Errors, Overflow, Bilder laden (`naturalWidth>0` inkl. Lightbox-Bild), interne Links/Anker + Markdown-Links, sichtbare/fehlende Dateien; Touch ≥44 px auf 390×844 dark+light; Kontrast (DOM, WCAG AA) über alle 3 Viewports dark+light; Lightbox-Test: echter Klick auf ersten sichtbaren `[data-lightbox]`-Trigger öffnet `<dialog id="lightbox">`, Bild lädt, `Escape` schließt den Dialog.
- **Grenzen:** Gradient-/Bild-Hintergründe sind rechnerisch nicht sicher bestimmbar; „unbestimmt“ ist kein PASS für Kontrast, sondern eine manuelle Sichtprüfungslücke. Die Divergenz-Stichprobe ist eine quantitative Heuristik, kein ästhetisches Urteil.
