# Kalender-Wafer folgt dem heutigen Tag — Evidenz (2026-12-18)

Messung im echten Browser (Chromium 1255, headless) gegen einen isolierten
Produktionsbuild (`next start`, `OMP_WEB_DIST_DIR=.next-wafer-evidence`) mit
Wegwerf-`HOME`, Wegwerf-Agent-Dir und eigener `OMP_WEB_SECRETS_FILE`; Konto
`omp`, Login über `POST /api/web-access/login`, zehn Termine über
`POST /api/calendar` angelegt. Heutiger Tag der Messung: **2026-12-18**.

## Aufnahmen

| Datei | Zustand |
|---|---|
| `desktop-dark-month.png` | Desktop 1440×900, Dark, Monatsansicht |
| `desktop-light-month.png` | Desktop 1440×900, Light, Monatsansicht |
| `desktop-dark-week.png` | Desktop 1440×900, Dark, Wochenansicht |
| `desktop-light-week.png` | Desktop 1440×900, Light, Wochenansicht |
| `desktop-dark-week-scrolled.png` | Desktop 1100×820, Dark, Wochenansicht waagerecht gescrollt (`scrollLeft = 128`) |
| `desktop-light-week-scrolled.png` | Desktop 1100×820, Light, Wochenansicht waagerecht gescrollt (`scrollLeft = 128`) |
| `desktop-dark-away.png` | Desktop 1440×900, Dark, zwei Monate weitergeblättert (kein heutiger Tag) |
| `desktop-light-away.png` | Desktop 1440×900, Light, zwei Monate weitergeblättert |
| `mobile-dark-month.png` | Mobil 390×844, Dark, Monatsansicht |
| `mobile-dark-week.png` | Mobil 390×844, Dark, Wochenansicht |
| `mobile-dark-away.png` | Mobil 390×844, Dark, zwei Monate weitergeblättert |

Die Aufnahmen zeigen den Wafer als weichen Farbverlauf hinter dem heutigen
Feld (18.) in Monats-, Wochen- und Tagesansicht; er strahlt über die
Zellgrenzen, während Tageszahl, Terminchips und Kopfzeile darüber lesbar
bleiben.

## Gemessene Geometrie

Alle Werte sind `getBoundingClientRect()`-Messungen aus dem laufenden DOM
(CSS-Pixel bei `deviceScaleFactor: 1`). `Delta` ist
`Wafer-Mitte − Mitte([data-cal-today="true"])`.

| Zustand | Heute-Rechteck (x, y, w, h) | Wafer-Mitte − Heute-Mitte | Sichtbarkeit |
|---|---|---|---|
| Desktop Dark Monat (1440×900) | 990,84 / 396 / 149,72 / 126 | **0,00 / 0,00 px** | `opacity 1`, `data-cal-wafer="visible"` |
| Desktop Light Monat (1440×900) | 990,84 / 396 / 149,72 / 126 | **0,00 / 0,00 px** | `opacity 1` |
| Mobil Dark Monat (390×844) | 222,84 / 426,66 / 55,72 / 104,34 | **0,00 / 0,00 px** | `opacity 1` |
| Desktop Dark Woche | 1014,84 / 115 / 141,72 / 47,50 | **0,00 / 0,00 px** | `opacity 1`, `data-cal-dayhead="true"` |
| Desktop Dark Woche, `scrollTop = 416` | unverändert (sticky Kopfzeile) | **0,00 / 0,00 px** | `opacity 1` |
| Desktop Tag | Kopfzelle | **0,00 / 0,00 px** | `opacity 1` |
| Desktop 1200×820 (Resize) | 829,64 / 398,66 / 123,45 / 105,34 | **0,00 / 0,00 px** | `opacity 1` |
| Desktop 1100×820 Woche, `scrollLeft = 128` (max. 896−768) | 740 / 159 / 120 / 47,50 | **0,00 / 0,00 px** | `opacity 1` |
| Mobil Dark Woche | 234,84 / 193 / 51,72 / 43,50 | **0,00 / 0,00 px** | `opacity 1` |
| Mobil Dark Tag | Kopfzelle | **0,00 / 0,00 px** | `opacity 1` |
| Mobil Dark, Container `scrollLeft = 42` (Scrollbreite 478, Client 390) | 180,84 / 426,66 / 55,72 / 104,34 (um 42 px gescrollt) | **0,00 / 0,00 px** | `opacity 1` |
| Zwei Monate weiter (alle drei Kontexte) | kein `[data-cal-today]` (`todayCount = 0`) | — | `opacity 0`, `data-cal-wafer="hidden"` |
| Zurück zu „Heute“ | heutige Zelle wieder da | **0,00 / 0,00 px** | `opacity 1` |

Weitere gemessene Werte im Monatszustand (identisch in Dark, Light und Mobil):

- Wrapper `.cal-wafer`: Inline-Größe `420px × 200px`, `rotate: -6deg`,
  `z-index: 0`, `pointer-events: none`; gedrehte Bounding-Box
  `438,60 × 242,81 px` (Mitte unverändert am Tageszentrum).
- Inneres `.os-wafer`: `420px × 200px`, `filter: blur(56px)`,
  `animation-name: os-wafer-breathe`.
- Container: `isolation: isolate`, `overflow: hidden`; Wafer ist **kein**
  Nachfahre von `[data-cal-today]` (`waferInsideToday === false`), Tageszelle
  hat `overflow: hidden`.
- Trefferprobe in der Tagesmitte (`document.elementFromPoint`): trifft ein
  Element innerhalb der Tageszelle (`hitInsideToday === true`), nie den Wafer.
- Wafer-Mittelpunkt relativ zum Container: Desktop Dark
  `673,73 / 411,00 px`; Mobil Dark `250,70 / 434,83 px`.

## Reproduktion der Messung

1. Produktionsbuild in eigenes Verzeichnis:
   `OMP_WEB_DIST_DIR=.next-wafer-evidence NEXT_TELEMETRY_DISABLED=1 bun run build`
   (Next schreibt `.next-wafer-evidence/...` in `tsconfig.json`; die zwei
   ergänzten `include`-Zeilen danach zurücknehmen).
2. `next start -H 127.0.0.1 -p <freier Port>` mit Wegwerf-Umgebung
   (`HOME`, `PI_CODING_AGENT_DIR`, `OMP_WEB_*_FILE`, `OMP_WEB_PASSWORD`,
   `OMP_WEB_DIST_DIR=.next-wafer-evidence`).
3. Login im Browser-Kontext per `POST /api/web-access/login`, Termine per
   `POST /api/calendar`, dann `/?view=calendar`.
4. Pro Kontext `pi-theme` (`dark`/`light`) setzen, `[data-cal-root]` und
   `[data-cal-today="true"]` abwarten, 500 ms nach jedem Wechsel warten und
   Rechtecke messen; Screenshots bei 1440×900 (Dark/Light), 390×844 (Dark,
   `isMobile`/`hasTouch`), 1100×820 für den waagerechten Wochen-Scroll.

Hinweis: Die Kopfzeile des Kalenders ist auf 390 px Breite bereits vor dieser
Änderung breiter als das Panel (Scrollbreite des Wurzel-Containers 478 px bei
390 px Clientbreite, sichtbar an den abgeschnittenen Aktionsknöpfen). Das ist
nicht Teil dieser Änderung; der Wafer bleibt auch dann exakt am Tag, wenn ein
fokussierter Reiter diesen Überlauf zur Seite schiebt (letzte Zeile der
Tabelle).
