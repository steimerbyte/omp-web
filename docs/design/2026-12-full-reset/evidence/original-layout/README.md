# Original-Layout-Vertrag (Item #114)

Layout-Schloss des **Original-omp-web** für Atelier v2 und das Mischkonzept `atelier-original-mosaik` sowie für Parity-Checks der QA.

## Dateien

- `layout-contract.json` — maschinenlesbarer Vertrag: `originalViewports`, `globalShell`, `screens` (19 Screens mit `routeOrTrigger`, `referenceScreenshots`, `layout`, `controls[]`, `invariants`), `buttonLabels`, `fixableWithoutLayoutChange` (U1–U8, A1–A7), `minimalDeviationsNeeded` (MD1–MD9), `forbiddenChanges`, `demoContent`.
- `INVENTORY.md` — lesbare Beschreibung je Screen, Element-Tabelle („Element | Maß/Position/Reihenfolge | v2 darf nur visuell/Flow ändern“), Kalender-Invarianten, Button-Inventar, Layout-Fallen, Demo-Inhalte.
- `README.md` — diese Methode/Grenzen.

## Methode

1. **Quellen (Ist-Evidenz):** `docs/design/2026-12-full-reset/AUDIT.md`, `evidence/ist/README.md`, `measurements.json`, `measurements-extra.json`, `manifest.json`, `setup-demo.py`; 35 PNGs in `evidence/ist/screenshots/` (1440×900, 1024×768, 390×844; DPR 1; dark/light; Chromium headless; de-DE; Demodaten im Wegwerf-HOME; kein Live-System, keine echten Secrets).
2. **Gezielte Source-Bestätigung:** Grep in `SettingsConfig.tsx` (CORE_SECTIONS: 11 App-Sektionen) und `ChatInput.tsx` / `CalendarView.tsx` / `ScheduledTasksView.tsx` (aria-label/title/placeholder). Keine Volltext-Lektüre von `app/globals.css` o. Ä.
3. **Konsolidierung:** bereits belegte Ist-Fakten (Shell, Chat, Explorer, Kalender, Scheduled, Projekte, Newsletter, Skills, Stats, Settings, Login/Recover, Mobil) übernommen; unbekannte Labels als `null`, `"[screenshot]"` oder `"[source]"` mit `note` markiert, nichts erfunden.
4. **Abnahme:** `node -e "JSON.parse(require('fs').readFileSync('docs/design/2026-12-full-reset/evidence/original-layout/layout-contract.json','utf8')); console.log('json ok')"`.

## Nutzung als Layout-Schloss

- Erlaubt: visuelle Änderungen (Farbe/Kontrast, Typo-Größen, Abstände, Ikonografie, Zustände, Motion) und Flow-Fixes (Fokus/Tastatur, Erreichbarkeit, Lade-/Leerzustände, Textbereinigung) bei **gleicher Position, Reihenfolge, Gruppierung, Rolle und Labels**.
- Nur mit dokumentierter Begründung (`minimalDeviationsNeeded` MD1–MD9): Composer-Footer-Umbruch bei 473 px (U3), mobile Topbar-Kompaktierung (U1), 1024-Topbar-Kürzung (U2), Wochenkopf-Umbruch (U6), Event-Mindesthöhe (U6), Monat-mobil-Kompaktierung (U6), ≥44-px-Touch-Ziele (U5), breitere mobile Settings-Nav/Gruppierung Models/Model (U7), Sidebar-Kopf aktives Projekt in Nicht-Chat-Views (U8).
- Verboten (`forbiddenChanges`): Desktop-Maße (Rail 72, Sidebar 320, Topbar 48, History 760, Dateipanel 575 rechts), Reihenfolge der Rail-/Topbar-/Composer-/Kalender-Toolbar-Controls, Entfernen von Settings-Sektionen, Login-Copy, Nav-Grid/Drawer-Struktur, Demo-Namen still umbenennen.

## Grenzen & Unsicherheiten

- **Keine Live-Instanz:** Verhalten mit echten Sessions/Provider-Keys/SSE/ langen Tool-Läufen nicht abgedeckt; Demo-Fixtures (inkl. „Erste Synchronisierung läuft“ in Stats) können von produktiver Nutzung abweichen.
- **Sichtprobe nur Chromium**, kein echtes Touch-Gerät/Screenreader; Scrollbars im Audit ausgeblendet.
- **Nicht separat verifizierte Labels:** `skills`-/`stats`-Karten/Tabs (`[screenshot]`), `recover`-Formular/CTAs (`null`), Zuordnung der 11 Server-Tabs in Settings (u. a. `Model`, `Appearance`, `Interaction`, `Context` — Icons in `SettingsConfig.tsx` vorhanden; `Model`-Dopplung via U7 belegt), exakte Schreibweise des Composer-Platzhalters (aus i18n/AUDIT), Trash-/Kebab-aria-Labels.
- **Zeitbezug:** Aufnahme 21.12.2026; „heute“ = 21.12.2026, Session-Zeit 21:24 = Datei-Mtime der Fixtures.
- **Masse:** aus `measurements*.json` (1440×900 / 1024×768 / 390×844); andere Viewports können abweichen, ohne den Vertrag zu ändern.
