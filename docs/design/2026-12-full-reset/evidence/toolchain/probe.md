# Headless-Browser- & Font-Probe (Item #114, Toolchain-Evidenz)

Datum: 2026-12-21 · Host: Linux x64 · Repo: `/home/steimerbyte/workspace/omp-web-steimerbyte`

## 1. Gefundener Browser (getestet)

| Kandidat | Ergebnis |
|---|---|
| `which chromium chromium-browser google-chrome google-chrome-stable chrome` | nicht gefunden |
| `~/.cache/ms-playwright`, `~/.cache/google-chrome-for-testing-headless` | kein Binary (letzteres nur Profil-Cache) |
| `/usr/bin/firefox` | vorhanden: `Mozilla Firefox 162.0.1` (nicht für Playwright-CDP genutzt) |
| **`/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome`** | **funktioniert**, `--version` → `Google Chrome for Testing 157.0.8103.78` |

`playwright-core` 1.65.1 liegt in `node_modules/playwright-core` (Repo-Root). Da der
Playwright-Browser-Cache fehlt, muss `chromium.launch({ executablePath, headless: true })`
mit dem absoluten Chrome-Pfad (oder `CHROME_BIN=...`) verwendet werden. Kein Download nötig.

## 2. Screenshot-Rendering (erprobt, exakt 1440×900 und 390×844)

### Variante A – Playwright (empfohlen: Theme-Umschaltung + Font-Beweis)

```bash
cd /home/steimerbyte/workspace/omp-web-steimerbyte
taskset -c 0,1 node docs/design/2026-12-full-reset/evidence/toolchain/probe.mjs
```

- Lädt `probe.html` per `file://` (CSS + WOFF2 relativ, kein Server, kein Netz).
- `page.screenshot({ path, fullPage: false })`, `viewport` exakt gesetzt, `deviceScaleFactor: 1`.
- Theme-Umschaltung: `page.evaluate(() => window.__setTheme('dark'))` (setzt `data-theme="dark"` auf `<html>`, CSS-Variablen wechseln) – alternativ `page.emulateMedia({ colorScheme: 'dark' })` mit `@media (prefers-color-scheme: dark)`.
- Wartet auf `document.fonts.ready` + 100 ms Paint-Settle.
- Prüft PNG-IHDR (Bytes 16..24, Big-Endian uint32) gegen Sollgröße.
- Beweist per CDP `CSS.getPlatformFontsForNode`, dass jeder Sample-Text mit dem Custom-WOFF2
  gerendert wird (`isCustomFont: true`), nicht mit Fallback.

### Variante B – Chrome-CLI (ohne Playwright, Theme per URL-Hash `#dark`)

```bash
CH=/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome
cd /home/steimerbyte/workspace/omp-web-steimerbyte/docs/design/2026-12-full-reset/evidence/toolchain
U="file://$(pwd)/probe.html#dark"
taskset -c 0,1 timeout 60 "$CH" --headless=new --no-sandbox --disable-gpu \
  --hide-scrollbars --force-device-scale-factor=1 --window-size=1440,900 \
  --screenshot="$PWD/probe-cli-1440x900.png" --virtual-time-budget=3000 "$U"
# analog --window-size=390,844 für Mobile
```

## 3. Gemessene PNG-Maße (2026-12-21)

| Datei | Soll | Gemessen (IHDR) | Größe |
|---|---|---|---|
| `probe-desktop-light.png` | 1440×900 | **1440×900** | 77.540 B |
| `probe-desktop-dark.png` | 1440×900 | **1440×900** | 84.913 B |
| `probe-mobile-light.png` | 390×844 | **390×844** | 54.976 B |
| `probe-mobile-dark.png` | 390×844 | **390×844** | 61.568 B |
| `probe-cli-1440x900.png` (#dark) | 1440×900 | **1440×900** | 84.913 B (byte-identisch zu Playwright dark) |
| `probe-cli-390x844.png` (#dark) | 390×844 | **390×844** | 61.568 B (byte-identisch zu Playwright dark) |

PNG-Prüfung ohne Zusatzpaket:

```bash
python3 -c "import struct; d=open('probe-desktop-light.png','rb').read(); print(struct.unpack('>II', d[16:24]))"
```

## 4. Font-Rendering-Nachweis (lokale WOFF2 via `@font-face`)

- `failedRequests=0` in beiden Viewports (alle Font-Requests erfolgreich).
- `document.fonts.size = 12`, Status `loaded` für alle 6 Familien.
- CDP `CSS.getPlatformFontsForNode` auf `.sample` (Desktop 1440×900):
  - `Stack Sans Notch` → `Stack Sans Notch ExtraLight` (custom: true, 30 glyphs)
  - `Inter` → `Inter-Regular` (custom: true, 32 glyphs)
  - `Geist Mono` → `GeistMono-Regular` (custom: true, 32 glyphs)
  - `Space Grotesk` → `Space Grotesk Light` (custom: true, 30 glyphs)
  - `Space Mono` → `Space Mono` / `SpaceMono-Regular` (custom: true, 27 glyphs)
  - `Doto` → `Doto Black` / `DotoBlack-Regular` (custom: true, 27 glyphs)
- Sichtprüfung via `read` auf `probe-desktop-light.png` und `probe-mobile-dark.png`: alle sechs
  Schriften deutlich unterscheidbar, Light/Dark-Theme wechselt korrekt.

Fallstricke:
- `file://`-Seiten liefern keine `performance.getEntriesByType('resource')`-Einträge für
  Fonts (`resources: []`) – kein Fehler; `document.fonts` + CDP sind der belastbare Nachweis.
- `document.fonts.check()` allein ist schwach (true auch ohne passende Face); auf `status === 'loaded'`
  in `document.fonts` bzw. CDP `isCustomFont` setzen.
- `fc-scan` zeigt bei Variablen-Fonts die Default-Instanznamen (z. B. `Doto Black`, `Stack Sans Notch ExtraLight`,
  `Space Grotesk Light`), obwohl die Dateien variable `wght`-Achsen enthalten.
- Chrome-CLI rendert `#dark` nur, wenn das HTML den Hash auswertet (in `probe.html` implementiert);
  Playwright kann Themes dynamisch umschalten und CSS-Medien emulieren.
- CLI- und Playwright-Dark-PNGs sind byte-identisch → CLI-Screenshot ist deterministisch.
- Immer `taskset -c 0,1` nutzen; kein Build, aber CPU-Limit-Regel gilt analog.
- `--hide-scrollbars --force-device-scale-factor=1` verhindern Scrollbar-/DPR-Abweichungen.

## 5. Kopierte lokale Fonts (`assets/fonts/`)

Kopiert (ohne Download/Netz):
- aus `public/fonts/`: 10 WOFF2 + 6 OFL-Lizenzen (`OFL-doto/geist-mono/inter/space-grotesk/space-mono/stack-sans-notch.txt`)
- aus `docs/design/2026-12-sidebars/fonts/`: 22 WOFF2 (Inter-Subsets inkl. Italic, Geist-Mono-Subsets, Stack-Sans-Notch-Latin/Ext)
- gesamt: 32 WOFF2 + 6 Lizenzen, 1,3 MB, alles flach in `assets/fonts/`.

`assets/fonts/fonts.css` definiert `@font-face` (relative URLs, alle Familien):

| Familie | Gewichte (deklariert) | Stil | Dateien (Latin / Ext) |
|---|---|---|---|
| **Stack Sans Notch** | 200–700 (variabel) | normal | `stacksansnotch-latin-normal.woff2`, `...-latin-ext-normal.woff2` |
| **Inter** | 100–900 (variabel) | normal + italic | `inter-variable.woff2` / `inter-latin-ext.woff2`, `inter-latin-italic.woff2` / `inter-latin-ext-italic.woff2` |
| **Geist Mono** | 100–900 (variabel) | normal | `geist-mono-400.woff2`, `geist-mono-latin-ext.woff2` |
| **Space Grotesk** | 300–700 (variabel) | normal | `space-grotesk.woff2` |
| **Space Mono** | 400, 700 | normal | `space-mono-400.woff2`, `space-mono-700.woff2` |
| **Doto** | 100–900 (variabel) | normal | `doto.woff2` |

Weitere Dateien (Subsets) liegen im Ordner, sind aber in `fonts.css` nicht deklariert:
Inter cyrillic/greek/vietnamese (normal+italic), Geist-Mono cyrillic/symbols2/vietnamese,
`stack-sans-notch-400.woff2`, `space-mono-*`, `stacksansnotch-*`, `geistmono-*` (Duplikate/Alternativnamen der Sidebars-Quelle).

Einbindung in eigene Mock-HTML:

```html
<link rel="stylesheet" href="<relativer-pfad>/assets/fonts/fonts.css">
```

## 6. Systemschriften (`fc-list : family | sort -u`, gekürzt)

Gesamt: 630 Familien (Großteil Noto-Skript-Fonts). Relevante lokale Sans/Serif/Mono-Familien:

```
Adwaita Mono, Adwaita Sans, Bitstream Vera Sans, Bitstream Vera Sans Mono, Bitstream Vera Serif,
C059, Cantarell, DejaVu Sans, DejaVu Sans Mono, DejaVu Serif,
FantasqueSansM Nerd Font, FantasqueSansM Nerd Font Mono, FantasqueSansM Nerd Font Propo,
Liberation Mono, Liberation Sans, Liberation Serif,
MesloLGL/GSDZ/LGMDZ/LGSDZ Nerd Font (Mono/Propo),
Nimbus Mono PS, Nimbus Roman, Nimbus Sans, Nimbus Sans Narrow,
Noto Color Emoji, Noto Sans, Noto Serif (sowie viele Noto-Skript-Varianten),
Open Sans, Open Sans Condensed, P052, Pomodoro, URW Bookman, URW Gothic, Z003,
icomoon, octicons
```

## 7. Git-Status nach Toolchain-Arbeit

`git status --short`:
```
?? docs/design/2026-12-full-reset/
```
(Keine Änderung an getrackten Dateien; alle neuen Dateien liegen unter `docs/design/2026-12-full-reset/`.)
