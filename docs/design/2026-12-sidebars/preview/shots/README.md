# Dauerhafte Screenshots — Sidebar-Redesign (Stand 2026-12-18)

Gerendert mit Firefox 162.0 headless (WebDriver BiDi, `browsingContext.setViewport`, `devicePixelRatio: 1`) direkt aus `../mock.html?dir=…&theme=…&state=…&embed=1` (bzw. `../index.html` für die Galerie). PNG 1×, 8-bit RGBA; alle Dateien liegen neben dieser README.

## Gesamtzahlen

- **Shots:** 41 (40 Mock + 1 Galerie) — A: 23, B: 8, C: 9, Galerie: 1; **Fehler: 0**
- **PNG-IHDR (`python3`/`struct`):** 41/41 exakt Soll-Viewport (1440×900: 24, 1024×768: 4, 1080×1920: 5, 390×844: 8), 1×
- **innerWidth×innerHeight:** 41/41 exakt = Viewport
- **Horizontaler Overflow:** 0 (alle Shots `scrollWidth <= innerWidth`, max. Overflow 0 px)
- **`console.error`:** 0 (zusätzlich 0 Page-/Resource-/Rejection-Fehler)
- **Externe Requests:** 0 (alle geladenen Ressourcen sind `file://`; keine `http(s)`-/`ws(s)`-URLs, keine fetch/XHR-Aufrufe; 11 lokale Ressourcen pro Mock-Shot)
- **Gesamtgröße:** 7.035.461 Bytes (6,71 MiB)

## Pro Shot

| Datei | Richtung | Theme | Zustand | Viewport | innerWidth×innerHeight | scrollWidth ≤ innerWidth | console.error | ext. Requests | Bytes |
|---|---|---|---|---|---|---|---|---|---|
| `a-1440x900-dark-default.png` | A | Dark | default | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 207049 |
| `a-1440x900-dark-overlay-closed.png` | A | Dark | overlay-closed | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 207414 |
| `a-1440x900-dark-collapsed.png` | A | Dark | collapsed | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 144914 |
| `a-1440x900-dark-row-states.png` | A | Dark | row-states | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 206728 |
| `a-1440x900-dark-search-hits.png` | A | Dark | search-hits | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 195330 |
| `a-1440x900-dark-search-empty.png` | A | Dark | search-empty | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 165324 |
| `a-1440x900-dark-empty.png` | A | Dark | empty | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 175601 |
| `a-1440x900-dark-loading.png` | A | Dark | loading | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 161987 |
| `a-1440x900-dark-error.png` | A | Dark | error | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 189383 |
| `a-1440x900-dark-explorer-open.png` | A | Dark | explorer-open | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 210070 |
| `a-1440x900-dark-long-list.png` | A | Dark | long-list | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 220540 |
| `a-1440x900-dark-tooltip.png` | A | Dark | tooltip | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 207963 |
| `a-1440x900-dark-resize-handle.png` | A | Dark | resize-handle | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 208335 |
| `a-1440x900-light-default.png` | A | Light | default | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 241830 |
| `a-1024x768-dark-default.png` | A | Dark | default | 1024×768 | 1024×768 | ✓ (1024 ≤ 1024) | 0 | 0 | 188672 |
| `a-1024x768-light-default.png` | A | Light | default | 1024×768 | 1024×768 | ✓ (1024 ≤ 1024) | 0 | 0 | 219678 |
| `a-1080x1920-dark-default.png` | A | Dark | default | 1080×1920 | 1080×1920 | ✓ (1080 ≤ 1080) | 0 | 0 | 173467 |
| `a-1080x1920-dark-overlay-closed.png` | A | Dark | overlay-closed | 1080×1920 | 1080×1920 | ✓ (1080 ≤ 1080) | 0 | 0 | 155497 |
| `a-1080x1920-light-default.png` | A | Light | default | 1080×1920 | 1080×1920 | ✓ (1080 ≤ 1080) | 0 | 0 | 199296 |
| `a-390x844-dark-default.png` | A | Dark | default | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 65086 |
| `a-390x844-dark-overlay-closed.png` | A | Dark | overlay-closed | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 91407 |
| `a-390x844-dark-long-list.png` | A | Dark | long-list | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 67978 |
| `a-390x844-light-default.png` | A | Light | default | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 73966 |
| `b-1440x900-dark-default.png` | B | Dark | default | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 204510 |
| `b-1440x900-light-default.png` | B | Light | default | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 239548 |
| `b-1440x900-dark-collapsed.png` | B | Dark | collapsed | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 141962 |
| `b-1440x900-dark-files-tab.png` | B | Dark | files-tab | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 170300 |
| `b-1024x768-dark-default.png` | B | Dark | default | 1024×768 | 1024×768 | ✓ (1024 ≤ 1024) | 0 | 0 | 184643 |
| `b-1080x1920-dark-default.png` | B | Dark | default | 1080×1920 | 1080×1920 | ✓ (1080 ≤ 1080) | 0 | 0 | 173281 |
| `b-390x844-dark-default.png` | B | Dark | default | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 66149 |
| `b-390x844-dark-overlay-closed.png` | B | Dark | overlay-closed | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 91407 |
| `c-1440x900-dark-default.png` | C | Dark | default | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 218149 |
| `c-1440x900-light-default.png` | C | Light | default | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 254281 |
| `c-1440x900-dark-collapsed.png` | C | Dark | collapsed | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 151511 |
| `c-1440x900-dark-tooltip.png` | C | Dark | tooltip | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 218311 |
| `c-1440x900-dark-search-hits.png` | C | Dark | search-hits | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 202356 |
| `c-1024x768-dark-default.png` | C | Dark | default | 1024×768 | 1024×768 | ✓ (1024 ≤ 1024) | 0 | 0 | 195233 |
| `c-1080x1920-dark-default.png` | C | Dark | default | 1080×1920 | 1080×1920 | ✓ (1080 ≤ 1080) | 0 | 0 | 197851 |
| `c-390x844-dark-default.png` | C | Dark | default | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 63733 |
| `c-390x844-dark-overlay-closed.png` | C | Dark | overlay-closed | 390×844 | 390×844 | ✓ (390 ≤ 390) | 0 | 0 | 91453 |
| `index-1440x900.png` | Galerie | Dark | Galerie (Default) | 1440×900 | 1440×900 | ✓ (1440 ≤ 1440) | 0 | 0 | 193268 |

**Hinweise:** `index-1440x900.png` zeigt `../index.html` (Default: A, Dark, 1440×900); die Metriken umfassen Top-Dokument und den eingebetteten Mock-iframe (iframe: 1440×900, `scrollWidth` 1440, 0 Console-Fehler, 0 externe Requests). Die 40 Mock-Shots laden 11 lokale `file://`-Ressourcen (HTML, CSS, JS, `fonts/fonts.css` + 7 WOFF2, Base-URL); die Galerie 21 inkl. iframe. Externe Requests: 0. IHDR aller PNGs mit `python3` `struct` (`>IIBBBBB` ab Byte 16) gegen den Soll-Viewport verifiziert: 41/41 korrekt, 1×.

**Nacharbeit 2026-12-18:** Mobiler Drawer unter der 44-px-Topbar (Topbar `z-index: 210`, Drawer `top: calc(44px + env(safe-area-inset-top))`, Backdrop ab Topbar-Unterkante `z-index: 199`), `×` in A/C mobil 44×44 sichtbar; Rail-Tooltips ohne Kürzel (reine Labels). Neu gerendert: 5 offene 390×844-Shots (A default/long-list/light, B default, C default), 2 1440×900-Tooltip-Shots (A/C) sowie die 3 390×844-overlay-closed-Shots (Byte-Vergleich alt/neu unterschiedlich → mitgerendert).
