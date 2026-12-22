# Ist-Evidenz für das UI/UX-Audit (Item #114)

Stand: 2026-12-21. Alle Bilder und Messwerte in diesem Ordner stammen aus einem
**lokalen, isolierten Produktionsbuild** von omp-web (Repo-HEAD `6c0e95c`) mit
**Demodaten in einem Wegwerf-HOME**. Es wurde keine Live-Instanz kontaktiert,
keine echten Zugangsdaten oder Secrets gelesen/gespeichert.

## Aufbau

| Datei | Inhalt |
|---|---|
| `screenshots/*.png` | 35 PNGs, exakt 1440×900, 1024×768 oder 390×844, `deviceScaleFactor=1` |
| `manifest.json` | Datei, Route, Viewport, Theme, Zustand, Maße/Bytes je PNG |
| `measurements.json` | Overflow, Geometrie, Font-Größen, Touch-Targets, Tokens/Kontraste, Fokus-Stichprobe, Console-Errors |
| `measurements-extra.json` | Tiefenmessungen: Topbar-Clipping, Composer-Überlappung, Kalender-Wochenkopf/Events, Settings-Modal, Login-Kontrollen, Tab-Reihenfolge |
| `capture.mjs` | Reproduzierbare Screenshot- und Basismessung (Playwright + Chrome for Testing) |
| `measure-extra.mjs` | Reproduzierbare Tiefenmessung (ohne Screenshots) |

Die Gesamtauswertung steht in [`../../AUDIT.md`](../../AUDIT.md).

## Methode

1. **Build (isoliert, 2 Kerne, globaler Lock):**
   ```sh
   flock /tmp/omp-global-build.lock -c \
     'cd /home/steimerbyte/workspace/omp-web-steimerbyte && \
      OMP_WEB_DIST_DIR=.next-design-audit NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 \
      taskset -c 0,1 bun run build'
   # danach die von Next ergänzten tsconfig.json-Zeilen zurücksetzen:
   git checkout -- tsconfig.json
   ```
2. **Server (Wegwerf-HOME, nur 127.0.0.1:30149):**
   ```sh
   taskset -c 0,1 env HOME=/tmp/omp-audit-home PI_CODING_AGENT_DIR=/tmp/omp-audit-agent \
     OMP_WEB_SECRETS_FILE=/tmp/omp-audit-secrets.env OMP_WEB_DIST_DIR=.next-design-audit \
     NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2 \
     bun run scripts/run-next.mjs start -H 127.0.0.1 -p 30149
   ```
   `/tmp/omp-audit-secrets.env` enthält nur ein Wegwerf-Passwort für den Demo-User
   `omp` (`OMP_WEB_PASSWORD`, `OMP_WEB_ADMINS=omp`); es ist kein echter Zugang:
   ```sh
   printf 'OMP_WEB_PASSWORD=audit-demo-pass\nOMP_WEB_ADMINS=omp\n' > /tmp/omp-audit-secrets.env
   ```
3. **Demo-Daten:** `python3 docs/design/2026-12-full-reset/evidence/ist/setup-demo.py`
   erzeugt `/tmp/omp-audit-agent/` mit `models.yml` (Provider `demo-gateway`,
   Modelle `demo-pro`, `demo-fast`, `demo-max`, Dummy-Key), `config.yml`,
   3 synthetischen Session-JSONLs (kurz, Kalender, langer Verlauf mit Tabellen/Code),
   `omp-web-calendar.json` (10 Termine Dez. 2026), `omp-web-quick-phrases.json`,
   `omp-web-scheduled-tasks.json` (3 Tasks), `omp-web-bots.json` (2 Bots),
   `omp-web-projects.json` sowie `/tmp/omp-audit-project*` mit 5 Demo-Dateien.
   Alle sichtbaren Namen/Inhalte sind erfunden.
4. **Aufnahme:** Chrome for Testing 157.0.8103.78 (headless, Linux, `--hide-scrollbars`,
   `--force-device-scale-factor=1`) über `playwright-core`, Locale `de-DE`,
   Basic-Auth-Header `omp` + Wegwerf-Passwort nur für die App-Seiten.
   Theme über `localStorage` (`pi-theme`/`omp-theme`) = `dark` bzw. `light`.
   Mobile Viewports mit `isMobile:true, hasTouch:true`.
5. **Lauf der Skripte:**
   ```sh
   AUDIT_BASIC=$(printf 'omp:audit-demo-pass' | base64 -w0) \
   OMP_AUDIT_BASE=http://127.0.0.1:30149 taskset -c 0,1 \
     node docs/design/2026-12-full-reset/evidence/ist/capture.mjs
   AUDIT_BASIC=$(printf 'omp:audit-demo-pass' | base64 -w0) \
   OMP_AUDIT_BASE=http://127.0.0.1:30149 taskset -c 0,1 \
     node docs/design/2026-12-full-reset/evidence/ist/measure-extra.mjs
   ```

## Einschränkungen (ehrlich)

- **Keine Live-App:** Login an der echten Instanz war nicht Teil des Auftrags
  (Secrets!). Verhalten mit echten Sessions, echten Provider-Keys, echten
  Nutzerprojekten, SSE-Streaming und langen Tool-Läufen ist nicht abgedeckt.
- **Demo-Fixtures:** Der Inhalt der Sessions (inkl. Tool-Runden) wurde für das Audit
  erzeugt. Darstellungen wie eingeklappte „ANTWORT“-Zeilen mit Markdown-Asterisken
  oder „Erste Synchronisierung läuft“ in der Statistik sind **mit Demodaten
  beobachtet** und können von einer produktiven Instanz mit Usage-Historie abweichen.
- **Kein echtes Gerät/kein Screenreader:** Touch wurde per DOM-Geometrie und
  emuliertem Viewport geprüft, nicht mit Finger/Reader. Browser nur Chromium;
  Firefox/Safari nicht geprüft.
- **Scrollbars ausgeblendet:** `--hide-scrollbars` diente der sauberen Bildkante.
  Horizontales Clipping ist zusätzlich per `scrollWidth/clientWidth` und
  Element-Rects belegt; die Topbar scrollt laut Code horizontal (`overflowX:auto`,
  `scrollbarWidth:none`) – im Screenshot wirkt sie abgeschnitten.
- **Themes:** Nur die integrierten Dark-/Light-Paletten; importierte/benutzerdefinierte
  Themes nicht geprüft. Kontraste gelten für die gemessenen Token-Paare, nicht für
  jede dynamische Mischung.
- **Zeit/Datum:** Aufnahme am 21.12.2026; „heute“ im Kalender ist der 21.12.2026.
  Session-Zeiten „21:24“ im Screenshot sind Datei-Mtimes der Demo-Fixtures.
- **Keine Motion-Messung:** Animationen (Theme-Wipe, Wafer, ThinkingDots) wurden nur
  statisch/visuell beurteilt, nicht geloadet oder auf Ruckeln vermessen.
