# Festlegungen und offene Entscheidungen — Item #114

Stand: 2026-12-22 (Nachtrag zur Owner-Direktfreigabe 2026-12-21) · Phase:
Konzeptphase abgeschlossen, Produktionsphase unter Direktfreigabe gestartet ·
Verzeichnis: `docs/design/2026-12-full-reset/`

Dieses Dokument hält fest, was im Rahmen von Item #114 bereits verbindlich entschieden
wurde (Abschnitt 1) und was der Owner entscheiden muss, bevor eine Produktionsumsetzung
beginnt (Abschnitt 2). Jede Festlegung nennt Ziel/Ort, Wert, Wirkung/Scope, Abgrenzung,
Prüfung und Rückweg.

## 0. Nachtrag 2026-12-22 — Owner-Direktfreigabe 2026-12-21

Der Owner hat am 2026-12-21 per direktem Auftrag (Orca `msg_b9e2949c9c38`) entschieden;
die Open-Source-Konzeptphase ist damit abgeschlossen, die Produktionsphase läuft unter
Direktfreigabe. Der bisherige Text von D1–D11 und O1–O6 bleibt als historischer
Begründungsstand erhalten; die Statusfelder und Nachträge dokumentieren den aktuellen
Stand.

- **O1 — entschieden:** **Atelier v2** (`concepts/atelier-v2/`) ist die gewählte
  Gesamtrichtung. **Atelier × Original × Mosaik**
  (`concepts/atelier-original-mosaik/`) ist als **Owner-Nachtrag** eine gleichwertige
  Konzeptoption (Mosaik-Bento-Module strikt additiv in Content-Flächen; keine Ablösung
  von Atelier v2). Beide stehen in der Root-Galerie gleichwertig oben; die sechs
  ursprünglichen Konzepte bleiben als Archiv (`#archiv`).
- **O2 — entschieden:** Deutsche Login-/Recover-Screens im Produktkonzept (44-px-Ziele,
  AA-Kontrast); im Konzept weiterhin als Demo gekennzeichnet.
- **O3 — entschieden:** Mobiler Kalender mit Agenda als Primäransicht; Monatsansicht
  bleibt erreichbar; Day-Sheet/Bottom-Sheet aus dem Bestand wird einbezogen.
- **O4 — entschieden:** Priorisierung der Audit-Befunde wie empfohlen (zuerst U1/U2/U3/U5
  und U4, parallel A1/A2; danach U6/U7/U8 und A3–A7), übernommen über die Flow-Fixes
  U1–U8/MD1–MD9 in Atelier v2 und Mix.
- **O5 — entschieden:** Inkrementelle Tokens- und Primitives-Migration (Farben, Typo,
  Radien, Abstände, Fokus, Touch zuerst; dann Screen für Screen).
- **O6 — entschieden:** Web/Next.js als Zielplattform.
- **Weitere Festlegungen aus der Direktfreigabe:** R2 „+ Neues Projekt“ bleibt im Header
  (Layout-Wahrheit); R4/O3 werden als dokumentierte Abweichung geführt; der globale
  Breakpoint 640 px bleibt „mobil“; P052-Fontsystem mit Fallback-Kette
  `"P052","Palatino Linotype",Palatino,"URW Palladio L","Noto Serif",Georgia,serif`
  (P052 auf Build-/Zielhost prüfen, sonst Fallback).
- **D8/D11 — Nachtrag:** Konzeptphase abgeschlossen, Produktionsphase gestartet. Die
  Produktionsänderungen entstehen außerhalb dieses Verzeichnisses (u. a. `app/`,
  `components/`); die Root-Galerie dokumentiert den Konzeptstand und enthält keinen
  Produktionscode. Maßgebliche neue Evidenz: `concepts/atelier-v2/checks.json`,
  `concepts/atelier-original-mosaik/checks.json`,
  `concepts/atelier-v2/compare/COMPARE.md`,
  `concepts/atelier-original-mosaik/compare/COMPARE.md`,
  `evidence/qa/atelier-v2/report.md` (QA-Worker `qa-atelier-v2`),
  `evidence/gallery/report.md` (Root-Galerie: 18/18 Checks PASS, 212/212 Screenshots,
  10.656 Textknoten min. 5,42:1/0 Verstöße, 650 Touch-Ziele/0 Verstöße, 308 Links/0
  defekt/0 extern, 0 Overflow) und `evidence/prod-plan/DOSSIER.md`.
- **Deploy-Status:** **nicht deployt.** `https://omp.steimercloud.xyz` wird erst nach
  grünen Produktions-Gates und vollständiger Deploy-Kette ausgerollt (Cloudflare-DNS →
  Nginx Proxy Manager → Env/Container → öffentliche Verifikation). Laut
  `evidence/prod-plan/DOSSIER.md` (§5 OFFEN) sind dafür u. a. realer Host/Betriebsart,
  DNS/Proxy/TLS, Env/Secrets und P052 auf dem Zielhost zu klären.
- **Unabhängige QA (Stand 2026-12-21):** QA-Worker `qa-atelier-v2` prüft Atelier v2
  und Mix getrennt gegen `evidence/original-layout/layout-contract.json`; die
  Kriterien und Zeitstempel stehen in `evidence/qa/atelier-v2/checks.json` und
  `report.md`. **Mix: 18/18 Kriterien PASS** (Lauf 2026-12-21T23:12:30Z, 146,0 s;
  u. a. Layout 11/11, Button-Parität 16/16, Kontrast min. 5,02:1, Touch 498 Ziele 0
  Verstöße, Mosaik-Guards 9/9, 28 Kontroll-Shots). **Atelier v2: 18/18 Kriterien
  PASS** (Lauf 2026-12-21T23:23:42Z, 137,1 s; u. a. Layout 11/11, Button-Parität
  16/16 Screens, Kontrast min. 5,33:1, Touch 410 Ziele 0 Verstöße, Fokus 26/26,
  Reduced Motion 28/28, 28 Kontroll-Shots; `gallery`: 3/3 Viewport-Loads, 255
  Bilder/0 kaputt, 46 interne Links/0 fehlend/0 extern, 652 Touch-Ziele/0 Verstöße,
  10.662 Textknoten/0 Verstöße, 0 Errors/Overflow, Lightbox 3/3 geöffnet + 3/3 per
  Esc geschlossen). Die Konzept-Selbstchecks bleiben getrennt ausgewiesen.

## 1. Getroffene Festlegungen

### D1 — Scope: nur `docs/design/2026-12-full-reset/`

- **Ziel/Ort:** Alle Artefakte der Konzeptphase liegen ausschließlich unter
  `docs/design/2026-12-full-reset/`.
- **Wert:** Neu/geändert werden nur `index.html`, `gallery.css`, `gallery.js`,
  `README.md`, `COMPARISON.md`, `DECISIONS.md`, `concepts/**` (von den Konzept-Autoren),
  `evidence/**` und `assets/fonts/` innerhalb dieses Verzeichnisses.
- **Wirkung/Scope:** Keine Änderungen an `app/`, `components/`, `lib/`, `hooks/`,
  `package.json`, `tsconfig.json`; keine neuen Laufzeitabhängigkeiten; kein `npm install`.
- **Abgrenzung:** Repro-Schritte der `verify.mjs`/`render.mjs`-Skripte sind dokumentiert,
  werden aber nicht gegen die Evidenz ausgeführt, wenn sie `checks.json`/PNGs
  überschreiben würden.
- **Prüfung:** `git status --short` zeigt ausschließlich
  `?? docs/design/2026-12-full-reset/`; `git diff` ist leer.
- **Rückweg:** Verzeichnis ist unversioniert; vollständiger Rückweg durch Löschen des
  Verzeichnisses (bzw. Verwerfen des ungetrackten Ordners), ohne Spuren im Produktionscode.

### D2 — Sechs divergente Richtungen statt Fortschreibung alter Entwürfe

- **Ziel/Ort:** `concepts/{kommandobruecke,atelier,broadsheet,studio-noir,mosaik,kairos}/`.
- **Wert:** Sechs eigenständige Paradigmen: Command-first / Keyboard Launcher (Kommandobrücke),
  Editorial Paper / Calm Workspace (Atelier), Dense Pro Console / Newsroom Ops
  (Broadsheet), Spatial Glass / Atmospheric Canvas (Studio Noir), Modular Bento Cards /
  Widget Workspace (Mosaik), Timeline / Activity Ledger (Kairos). Jedes Konzept liefert
  Click-Dummy (`index.html` + CSS/JS), `CONCEPT.md`, `manifest.json`, `checks.json`,
  `verify.mjs`, Render-Skript und `png/`-Screenshots.
- **Wirkung/Scope:** Die alte Werkhalle/OpenScale-Grammatik (Fast-Black, 0-px-Hairlines,
  Mint, Stack Sans Notch, `// LABEL //`) wird nicht fortgeschrieben; jedes Konzept
  definiert eine eigene Typo-, Farb-, Radien- und Navigationswelt und grenzt sich in
  `CONCEPT.md` von den anderen ab.
- **Abgrenzung:** Keine „Skin“-Variante desselben Layouts; die QA-Divergenz-Heuristik
  markiert dennoch zwei ähnliche Paare (`studio-noir ↔ mosaik`, `atelier ↔ kairos`) als
  Prüfhinweis, nicht als Ausschluss.
- **Prüfung:** `checks.json` je Konzept (Offline, Fehler, Overflow, Kontrast, Touch,
  Fokus, Reduced Motion, PNGs); unabhängige QA `evidence/qa/report.md` inkl.
  Divergenz-Stichprobe; Root-Galerie vergleicht alle sechs.
- **Rückweg:** Einzelne Konzepte können verworfen werden, ohne andere zu beeinflussen;
  die Galerie bleibt als Dokumentation erhalten oder wird auf die verbleibende Auswahl
  reduziert.

### D3 — Toolchain: Chrome for Testing + `playwright-core` aus dem Repo

- **Ziel/Ort:** Alle Prüf- und Render-Skripte (`concepts/*/verify.mjs`, `render.mjs`,
  `capture.mjs`, `shoot.mjs`, `evidence/qa/*`, `evidence/gallery/gallery-check.mjs`).
- **Wert:** Google Chrome for Testing **157.0.8103.78** unter
  `/home/steimerbyte/.omp/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome`
  (überschreibbar per `CHROME_BIN`), `playwright-core` **1.65.1** aus den
  Repo-`node_modules`; Node 22.24.0; headless, `deviceScaleFactor: 1`.
- **Wirkung/Scope:** Keine Browser- oder Paketinstallation, keine Änderung an
  `package.json`/Lockfile; reproduzierbare Messumgebung für Konzepte, QA und Galerie.
- **Abgrenzung:** Kein Firefox/Safari, kein echtes Mobilgerät, kein Screenreader; die
  Messungen sind Chromium-Headless-Befunde.
- **Prüfung:** `evidence/toolchain/` belegt die Toolchain; alle `checks.json` nennen
  Browser/Playwright-Version; `gallery-check.mjs` nutzt denselben Chrome-Pfad.
- **Rückweg:** Skripte akzeptieren `CHROME_BIN`; Wechsel auf eine andere
  Chromium-/Playwright-Version erfordert nur neue Messläufe, keine Codeänderung am
  Konzept.

### D4 — Unabhängige QA ist eigenständig und maßgeblich

- **Ziel/Ort:** `evidence/qa/report.md`, `results.json`, `qa.mjs`, `refresh.mjs`.
- **Wert:** Ein vom Konzept-Autor getrennter Prüfer misst gegen die realen Dateien
  (nicht gegen `checks.json`/`manifest.json` als Wahrheit) und blockiert/protokolliert
  externe Requests. Die QA bewertet Pflichtdateien, PNG-Set, Offline, Fehler, Overflow,
  Touch, Kontrast (inkl. unbestimmter Fälle), Token-Paare, Fokus, Reduced Motion,
  Layout-Stichprobe und Divergenz.
- **Wirkung/Scope:** Bei Abweichungen zwischen Konzept-Selbstcheck und QA gilt der
  unabhängige QA-Befund; „unbestimmt“ ist kein PASS. Zahlen in Galerie und Vergleich
  nennen beide Quellen getrennt mit Stand/Datum.
- **Abgrenzung:** Die QA ersetzt keine manuelle ästhetische Bewertung und keine
  Screenreader-/Geräteprüfung; die Divergenz-Heuristik ist kein Urteil.
- **Prüfung:** `evidence/qa/report.md` (Gesamtmatrix + Detailprüfung je Konzept +
  Methodik/Grenzen; aktueller Stand 2026-12-21T21:41:41Z: 6/6 Konzepte PASS,
  Root-Galerie PASS, 0 offene Verstöße); Galerie zeigt pro Konzept Selbstcheck und
  QA getrennt.
- **Rückweg:** QA-Skripte können jederzeit erneut gegen die Konzepte laufen; der
  QA-Bericht wird aus `results.json`/`qa.mjs` reproduziert.

### D5 — Token-Kontraste: WCAG AA, „unbestimmt“ zählt nicht als bestanden

- **Ziel/Ort:** Konzept-Tokens (Dark/Light) und Messung in `verify.mjs` / QA.
- **Wert:** Text ≥ 4,5:1 (normal) bzw. ≥ 3:1 (groß: ≥ 24 px oder ≥ 18,66 px fett);
  UI-Grenzen/Fokusindikatoren sichtbar; Texte über Verläufen/Bildern/
  `backdrop-filter` werden als „unbestimmt“ gezählt und nicht als PASS gewertet.
- **Wirkung/Scope:** Kontrast wird pro gerendertem Textknoten und zusätzlich als
  Token-Paare geprüft; das aktuelle Ist-Audit nennt Verstöße (Borders 1,22–2,05:1,
  `--text-dim` 4,05–4,36, Light-Akzente 4,13–4,19). Konzepte müssen ihre Tokens
  dokumentieren und nachweisen.
- **Abgrenzung:** Keine automatische Prüfung von Nicht-Text-Kontrasten (Icons,
  Borders) in allen Konzept-Selbstchecks; die QA-Extraktion von Token-Paaren aus
  `CONCEPT.md` erfasst teils auch Flächen-/Rahmenpaare und ist deshalb manuell zu
  sichten.
- **Prüfung:** `checks.json` (Textknoten, Minimum, Verstöße), QA-Abschnitt „Kontrast“;
  Galerie nennt Minimum, geprüfte Knoten und Verstöße je Konzept.
- **Rückweg:** Token-Werte sind CSS-Variablen; Korrekturen erfolgen zentral in den
  Tokens und werden durch erneuten `verify.mjs`/QA-Lauf bestätigt.

### D6 — Touch-Ziele ≥ 44 × 44 px bei 390 × 844

- **Ziel/Ort:** Alle mobilen Bedienelemente in `concepts/*` und in der Root-Galerie.
- **Wert:** Sichtbare interaktive Controls (`button`, `a[href]`, `input`, `select`,
  `textarea`, `[role=…]`, `[tabindex]`) bei 390 × 844 mindestens 44 × 44 CSS-px
  (Toleranz 43,5 px); Checkbox/Radio zählt über Input oder zugehöriges Label als
  Tap-Ziel; rein textuelle Inline-Links sind in der QA-Methodik ausgenommen.
- **Wirkung/Scope:** Behebt Audit-Befund U5 (Chat-Aktionen 20 px, Scheduled-Aktionen
  24–26 px, Login 36–40 px, Settings-Toggles 38 px). Galerie: alle Buttons, Links,
  Filter, Theme-Umschalter, Screenshot-Kacheln und Lightbox-Schließen ≥ 44 px.
- **Abgrenzung:** Desktop-Dichte darf kleinere Controls zeigen (z. B. Broadsheet
  26–28 px), sofern 390 × 844 die 44-px-Regel einhält; Inline-Textlinks in Fließtexten
  sind von der QA ausgenommen, werden aber in der Galerie vorsorglich ≥ 44 px hoch
  gebaut.
- **Prüfung:** Konzept-Checks (Anzahl geprüfter Controls, Verstöße), QA-Matrix
  „Touch ≥44px“, `evidence/gallery/gallery-check.mjs` (mobile Touch-Ziele).
- **Rückweg:** Größen sind Token-/CSS-Regeln; Rücknahme auf kleinere Ziele würde einen
  erneuten QA-Lauf mit dokumentierter Ausnahme erfordern.

### D7 — Offline-Anforderung: 0 externe Requests, keine CDNs

- **Ziel/Ort:** Root-Galerie (`index.html`, `gallery.css`, `gallery.js`,
  `assets/fonts/`) und alle acht Konzepte (6 Archiv + 2 finale Richtungen).
- **Wert:** Keine externen Requests, WebSockets, CDNs oder Remote-Fonts; alle Schriften,
  Bilder und Skripte liegen lokal. Die Galerie bettet die Screenshot-Listen aus den
  `manifest.json`-Dateien direkt in `gallery.js` ein (kein `fetch()`), damit sie auch
  per `file://` vollständig funktioniert; Favicon ist ein Data-URI.
- **Wirkung/Scope:** Konzepte und Galerie sind ohne Netz nutzbar; QA und
  Galerie-Check blockieren und zählen jeden Request außerhalb `127.0.0.1`/`localhost`/
  `data:`/`blob:`/`about:`.
- **Abgrenzung:** Die Prüfskripte selbst starten lokale Server bzw. laden lokale
  Chrome-Binaries; das ist keine Netzabhängigkeit der Artefakte. Markdown-Links auf
  `AUDIT.md`/`README.md` usw. sind lokale Dateilinks.
- **Prüfung:** `checks.json` (externalRequests = 0), `evidence/qa/report.md` (Offline),
  `evidence/gallery/checks.json` (externe Requests = 0, alle Bilder/Karten/Fonts lokal).
- **Rückweg:** Bei Bedarf kann ein späteres Produktkonzept Remote-Ressourcen bewusst
  freigeben; für diese Konzeptphase gilt die Offline-Regel verbindlich.

### D8 — Keine Produktionsänderung in dieser Phase

- **Ziel/Ort:** Gesamtes Repository außerhalb `docs/design/2026-12-full-reset/`.
- **Wert:** Die Konzepte sind Click-Dummys mit festen Beispieldaten (21. Dezember 2026),
  ohne Backend, Persistenz oder echte Authentifizierung. Produktionscode und
  Konfiguration bleiben unverändert.
- **Wirkung/Scope:** Kein Merge in `app/`/`components/`/`lib/`, kein neues Paket, keine
  Änderung an `package.json`/`tsconfig.json`, kein `git commit`/`push` im Rahmen der
  Integrationsaufgabe.
- **Abgrenzung:** Die Single-File-Dummys sind keine Prototypen der bestehenden
  React-Komponenten; Migrationsaufwand ist in `COMPARISON.md` als Einschätzung
  ausgewiesen, nicht als Umsetzung.
- **Prüfung:** `git status --short` → nur `?? docs/design/2026-12-full-reset/`;
  Stichprobe der geänderten Dateien liegt vollständig im Designordner.
- **Rückweg:** Keine Produktionsänderung vorhanden → kein Rollback nötig; Konzeptordner
  kann unabhängig vom Produktcode verworfen oder archiviert werden.
- **Nachtrag 2026-12-22:** Die Konzeptphase ist abgeschlossen; die **Produktionsphase**
  wurde per Owner-Direktfreigabe 2026-12-21 gestartet. Produktionsänderungen (u. a. in
  `app/`, `components/`) entstehen außerhalb dieses Verzeichnisses und außerhalb der
  Integrationsaufgabe der Root-Galerie; die historische Aussage „keine
  Produktionsänderung“ gilt für die Konzeptphase/den Konzeptordner, nicht mehr für das
  gesamte Repository während der laufenden Produktionsphase. Der Designordner selbst
  bleibt frei von Produktionscode.

### D9 — Builds/Checks: maximal 2 Kerne und globaler Build-Lock

- **Ziel/Ort:** Alle Node-/Chrome-/Render-Läufe (Konzept-Checks, QA, Galerie-Check).
- **Wert:** `flock /tmp/omp-global-build.lock -c 'taskset -c 0,1 <befehl>'`; keine
  parallelen Builds über Projekte hinweg; keine npm-Installationen.
- **Wirkung/Scope:** Schont Host-Ressourcen, verhindert konkurrierende Chrome-/Build-
  Last; Messläufe bleiben deterministisch (headless, ein Browser).
- **Abgrenzung:** Reine Laufzeit-Tests ohne Compile sind frei; hier laufen dennoch alle
  Checks unter dem Lock, weil Chrome-Screenshots/Verifikation CPU-lastig sind.
- **Prüfung:** Jeder dokumentierte Befehl in `README.md` und
  `evidence/gallery/gallery-check.mjs` ist mit Lock und `taskset -c 0,1` ausführbar.
- **Rückweg:** Lock-/CPU-Beschränkung ist nur Aufrufkonvention, nicht im Code
  festgeschrieben; bei Bedarf anpassbar, ohne Artefakte zu ändern.

### D10 — Root-Galerie als statisches, zugängliches Offline-Artefakt

- **Ziel/Ort:** `index.html`, `gallery.css`, `gallery.js` im Wurzelverzeichnis.
- **Wert:** Semantisches HTML mit Kopf („omp-web Komplett-Redesign — Item #114“, Datum
  2026-12-21, Links zu AUDIT/README/COMPARISON/DECISIONS/QA-Bericht), prominenter
  Lead-Empfehlung, sechs Konzeptprofilen mit Selbstcheck + QA (Stand 21:41:41Z) + Stärken/
  Schwächen/Audit-Bezug, Screenshot-Galerien aus den Manifesten, Desktop/Mobil-Filter,
  Dark/Light-Umschalter der Galerie (CSS-Variablen), Anker-Navigation und Lightbox als
  natives `<dialog>` mit Esc-Schließen, Fokusrückgabe und Pfeiltasten-Navigation.
- **Wirkung/Scope:** Ein Ort für Owner-Entscheidung und Nachvollziehbarkeit aller
  Zahlen; keine erfundenen Werte — jede Zahl stammt aus `checks.json`, `CONCEPT.md`
  oder QA-Report und nennt Quelle/Stand. WCAG-AA-Farben, sichtbarer Fokus, Alt-Texte,
  `prefers-reduced-motion`, Touch ≥ 44 px, kein horizontaler Overflow bei 1440×900,
  1024×768 und 390×844.
- **Abgrenzung:** Die Galerie ist kein Produkt-UI-Entwurf, sondern Dokumentations- und
  Vergleichswerkzeug; Screenshot-Theme-Filter (dark/light der Bilder) ist nicht
  gefordert, die Bilder zeigen beide Themes.
- **Prüfung:** `evidence/gallery/gallery-check.mjs` (Offline, Fehler, Overflow, Bilder,
  Links, Kontrast, Touch, Reduced Motion, Lightbox-Esc, 2 Screenshots) →
  `evidence/gallery/checks.json` + `report.md`.
- **Rückweg:** Galerie-Dateien sind statisch und unabhängig von den Konzepten; sie
  können neu generiert oder entfernt werden, ohne Konzepte oder Evidenz zu berühren.
- **Nachtrag 2026-12-22:** Die Galerie zeigt **8 Konzepte / 212 Screenshots**
  (127 Desktop, 85 Mobil): oben die Sektionen `#auswahl` (Atelier v2 „Gewählt (O1)“ und
  Atelier × Original × Mosaik „Owner-Nachtrag · Gleichwertige Konzeptoption“,
  Entscheidungen/Deploy-Status) und `#side-by-side` („Was bleibt vs. was ändert sich“,
  20 Original↔Atelier-v2-Paare, 18 Original↔Mix-Paare, 4 Dreier-Bilder), danach die
  sechs Archivkonzepte unter `#archiv` mit unveränderten IDs. Header, Footer und
  Quellen verweisen auf `evidence/qa/atelier-v2/report.md` und
  `evidence/prod-plan/DOSSIER.md`. Galerie-Check: **18/18 PASS** (212/212 Shots,
  10.656 Textknoten min. 5,42:1, 650 Touch-Ziele 0 Verstöße, 308 Links 0 defekt/0
  extern, 0 Overflow, Lightbox-Esc inkl. Fokusrückgabe; `evidence/gallery/report.md`).

### D11 — Zahlenquellen, Stand und Nachvollziehbarkeit

- **Ziel/Ort:** Galerie, `COMPARISON.md`, `README.md`, `evidence/gallery/`.
- **Wert:** Jede Messzahl trägt Quelle (Konzept-`checks.json`, `evidence/qa/report.md`,
  Audit) und Stand (ISO-Zeitstempel bzw. Datum); Selbstcheck- und QA-Werte werden
  getrennt ausgewiesen. Während der Parallelarbeit nachgelieferte Fixes (Atelier
  21:26Z, Kommandobrücke 21:32Z, Studio-Noir-`checks.json` 21:20:38Z, Kairos 21:09Z,
  Mosaik 21:10Z) werden als solche benannt; maßgeblich ist der aktuelle QA-Bericht
  vom 2026-12-21T21:41:41Z: **6/6 Konzepte PASS, Root-Galerie PASS, 0 offene
  Verstöße**. Darin bestätigt: Kommandobrücke Overlay-A11y 128/128 verdeckte Controls
  `inert`/`aria-hidden` (0 Befunde), Atelier-PNGs frisch (12/12, neuestes 21:25Z nach
  `styles.css` 21:04Z), Token-Paare Studio Noir 20 / Mosaik 2 / Kairos 1 (jeweils 0
  Verstöße; für Atelier, Kommandobrücke und Broadsheet n/a) und Divergenz 0
  Skin-Nähe-Fälle über alle 15 Paare.
- **Wirkung/Scope:** Keine erfundenen oder geschätzten Zahlen; Abweichungen zwischen
  Selbstcheck und QA bleiben sichtbar statt geglättet.
- **Abgrenzung:** Redaktionelle Einschätzungen (z. B. Migrationsnähe, Eignung) sind als
  Einschätzung gekennzeichnet und stammen aus `CONCEPT.md` bzw. Vergleichsanalyse.
- **Prüfung:** Stichproben gegen `checks.json`/`report.md`; Galerie-Check prüft
  Existenz der verlinkten Dateien; eigene `git status`-Änderungen liegen nur im
  Designordner (Produktionsänderungen in `app/`/`components/`/`lib/`/`hooks/` stammen
  aus der parallelen Produktionsphase außerhalb dieses Auftrags).
- **Rückweg:** Bei aktualisierten Konzept-/QA-Ständen werden die betroffenen Zahlen und
  Zeitstempel in Galerie/Vergleich/README nachgezogen; keine historische Evidenz wird
  gelöscht.
- **Nachtrag 2026-12-22:** Für die finalen Richtungen gilt zusätzlich: Konzept-Selbstcheck
  aus `concepts/atelier-v2/checks.json` (40 Zustände, 402 Kontrastproben 0 Verstöße,
  0 Touch-Verstöße, 0 Overflow, 42 Fokus-Stops, 13/13 Overlays, 143/143 Button-Labels,
  79 PNGs) und `concepts/atelier-original-mosaik/checks.json` (106 Loads, 20/20 Checks,
  min. 5,02:1 bei 6.228 Knoten + 112 Placeholdern, 772 Touch-Ziele 0 Verstöße, 11/11
  Layout-Invarianten, 9/9 Button-Parität, 41 PNGs; Bewertung des Mosaik-Guards durch die
  unabhängige QA gemäß `evidence/qa/atelier-v2/checks.json`/`report.md`). Unabhängige
  QA: `evidence/qa/atelier-v2/checks.json` + `report.md` (QA-Worker `qa-atelier-v2`),
  Stand 2026-12-21: Mix 18/18 PASS (Lauf 2026-12-21T23:12:30Z, 146,0 s, 9/9
  Mosaik-Guards); Atelier v2 18/18 PASS (Lauf 2026-12-21T23:23:42Z, 137,1 s;
  `gallery`: 3/3 Viewport-Loads, 255 Bilder/0 kaputt, 46 interne Links/0 fehlend/0
  extern, 652 Touch-Ziele/0 Verstöße, 10.662 Textknoten/0 Verstöße, Lightbox 3/3
  geöffnet + 3/3 per Esc geschlossen). Root-Galerie:
  `evidence/gallery/report.md` (18/18 PASS, 212/212 Screenshots, 10.656 Textknoten min.
  5,42:1, 650 Touch-Ziele 0 Verstöße, 308 Links 0 defekt/0 extern).

## 2. Offene Owner-Entscheidungen (Fragenstand; Status siehe Abschnitt 0)

### O1 — Konzeptauswahl (Gesamtkonzept)

- **Frage:** Welche Richtung wird Produktgrundlage — Kommandobrücke, Atelier,
  Broadsheet oder eine der Alternativen (Studio Noir, Mosaik, Kairos), ggf. mit
  Elementen aus einem Zweitkonzept?
- **Empfehlung des Integrations-Leads:** **Kommandobrücke** als Gesamtkonzept
  (Tastatur-/Kommandozentrale, 0 gemessene Textkontrast-/Touch-/Overflow-Verstöße im
  Selbstcheck, Omnibox ⌘K, 56-px-Rail). Atelier als ruhige Lese-/Schreibalternative,
  Broadsheet für maximale Ops-Dichte; Studio Noir, Mosaik und Kairos als Alternativen.
- **Entscheidungsbedarf:** vor Beginn der Produktionsmigration; beeinflusst alle
  folgenden Fragen (Tokens, Komponenten, Datenmodell, Mobile-Kalender).
- **Status:** entschieden (Owner-Direktfreigabe 2026-12-21, Orca `msg_b9e2949c9c38`):
  **Atelier v2** gewählt; **Atelier × Original × Mosaik** als Owner-Nachtrag
  gleichwertige Konzeptoption (Bento additiv, keine Ablösung). Die historische
  Lead-Empfehlung Kommandobrücke/Atelier/Broadsheet bleibt als Begründungsstand oben
  erhalten.

### O2 — Login/Recover im späteren Produktkonzept

- **Frage:** Müssen Login (`/login`) und Passwort-Recover (`/recover`) im späteren
  Produktkonzept enthalten sein, und in welcher Sprache? Im Ist-Audit sind Login/Recover
  englisch, 36–40-px-Controls, blasser Disabled-CTA; die Konzepte liefern Login teils
  als Bonus (Kommandobrücke, Broadsheet, Studio Noir, Mosaik, Kairos), Recover fehlt
  durchweg, Authentifizierung ist überall Demo.
- **Optionen:** (a) Login + Recover als Pflicht-Screens mit 44-px-Zielen und
  konsistenter Sprache; (b) Login ja, Recover später; (c) Auth aus dem UI-Konzept
  ausklammern (SSO/extern).
- **Empfehlung:** Mindestens Login und Recover als Pflichtscreens im gewählten
  Designsystem mitdenken (deutsch, 44-px-Ziele, AA-Kontrast), auch wenn der Dummy sie
  nicht vollständig abbildet.
- **Status:** entschieden (Owner-Direktfreigabe 2026-12-21): Login und Recover deutsch,
  als Pflicht-Screens im Produktkonzept mit 44-px-Zielen und AA-Kontrast; in den
  Konzepten weiterhin als Demo gekennzeichnet.

### O3 — Umgang mit dem mobilen Kalender/Agenda

- **Frage:** Wie soll der Kalender bei 390 × 844 funktionieren? Das Ist-Audit zeigt ein
  7-Spalten-Monatsraster mit 55,7-px-Spalten und unleserlichen Chips (U6); die Konzepte
  lösen es unterschiedlich: Kommandobrücke Agenda + Wochenleiste (Monatsraster
  ausgeblendet), Broadsheet Tages-Feed + Wochenstreifen, Atelier 44-px-Monatsraster +
  Agenda (ohne „Demnächst“), Studio Noir 6-Wochen-Raster + Tageskarte + FAB, Mosaik
  kompaktes Monatsraster + Tageskarten, Kairos horizontal scrollender Monatsstreifen +
  Tages-Ledger.
- **Optionen:** (a) Agenda/Tages-Feed mobil als Standard (Kommandobrücke/Broadsheet);
  (b) kompaktes Monatsraster mit Tageskarte als Zusatz; (c) Wochenstreifen mit
  horizontalem Scroll (Kairos) — nur mit klarer Affordance.
- **Empfehlung:** Agenda/Tages-Feed als mobile Primäransicht, Monatsüberblick nur als
  Sekundäransicht; Tages-Sheet aus dem Bestand (erhaltenswert) einbeziehen.
- **Status:** entschieden (Owner-Direktfreigabe 2026-12-21): mobiler Kalender mit
  Agenda als Primäransicht; Monatsansicht bleibt erreichbar; Day-Sheet/Bottom-Sheet
  einbeziehen; R4/O3 als dokumentierte Abweichung geführt.

### O4 — Priorisierung der Audit-Befunde U1–U7 (und A1–A7)

- **Frage:** In welcher Reihenfolge werden die Befunde behoben, falls nicht das
  Gesamtkonzept in einem Zug migriert wird?
- **Empfehlung:** Zuerst die Blocker/Bruchstellen U1 (mobile Topbar), U2 (1024-Overflow),
  U3 (Composer-Kollision), U5 (Touch-Ziele) und U4 (Fokus/Tab-Reihenfolge); parallel
  A2 (Token-Kontraste) und A1 (Mikrotypografie) als Designsystem-Grundlage; danach
  U6 (Kalender), U7 (Settings-Nav), U8 (Sidebar-Kontext) sowie A3–A7 (Leerzustände,
  Noise, Sprachmix, Details). Die QA vom 2026-12-21T21:41:41Z bestätigt alle sechs
  Konzepte mit PASS (0 offene Verstöße), einschließlich Kommandobrückes Overlay-A11y
  (128/128 verdeckte Controls `inert`/`aria-hidden`), frischer PNG-Sets (Atelier
  12/12) und 0 Skin-Nähe-Fällen in der Divergenz-Heuristik.
- **Status:** entschieden (Owner-Direktfreigabe 2026-12-21): Priorisierung wie
  empfohlen; Umsetzung über die Flow-Fixes U1–U8/MD1–MD9 in Atelier v2 und Mix.

### O5 — Migrationsstrategie Design-Tokens / CSS-Komponenten

- **Frage:** Wie werden Tokens und Komponenten aus dem gewählten Konzept in die
  bestehende React-App (`app/globals.css`, `components/*.tsx`, CSS Modules, 404 Inline-
  `fontSize`-Werte, 1.675 `style={{`) überführt?
- **Optionen:** (a) Big-Bang-Redesign je Screen; (b) inkrementell: zuerst Tokens
  (Farben/Typo/Radien/Abstände/Fokus/Touch) + Grundkomponenten (Button, Panel, Input,
  Dialog, Sheet), dann Screen für Screen; (c) Parallel-Shell mit Feature-Flag.
- **Empfehlung:** Inkrementell mit Token-Fundament und Komponenten-Primitives zuerst;
  Inline-Styles und Mikrotypografie-Regeln (9–11 px) im selben Zug abbauen; Fokus- und
  Touch-Regeln als wiederkehrende Prüfungen (Lint/Test/QA) verankern; Migrationsnähe
  aus `COMPARISON.md` beachten (Kommandobrücke/Atelier/Mosaik/Broadsheet mittel,
  Studio Noir hoch, Kairos mittel–hoch wegen Ledger-Datenmodell).
- **Status:** entschieden (Owner-Direktfreigabe 2026-12-21): inkrementelle Tokens- und
  Primitives-Migration (Tokens zuerst, dann Screen für Screen); R2 „+ Neues Projekt“
  bleibt im Header, Breakpoint 640 px bleibt global „mobil“.

### O6 — Desktop-Tauri-/.next-Bezug

- **Frage:** Welche Zielplattformen und Build-Wege muss das Produktkonzept abdecken —
  Web via Next.js (`.next`), Desktop-Wrapper (Tauri) oder beides? Müssen
  Tastatur-Shortcuts (⌘K, ⌘1…⌘9, ⌘E, G-Präfixe) mit OS-/Browser-Shortcuts und
  Tauri-Menüs abgeglichen werden? Gibt es abweichende Layout-/Navigationsanforderungen
  im Desktop-Fenster (z. B. Rail/Inspector, Fenstergrößen, Offline-Betrieb)?
- **Empfehlung:** Zielplattformen vor der Migrationsplanung festlegen; Shortcut-Registry
  und Fokusführung plattformübergreifend testen; die Offline-Fähigkeit der Konzepte
  (lokale Fonts/Assets, keine CDNs) als Chance für den Desktop-Betrieb prüfen.
- **Status:** entschieden (Owner-Direktfreigabe 2026-12-21): Web/Next.js als
  Zielplattform; Tauri-/`.next`-Fragen bleiben außerhalb dieses Konzeptauftrags.

## 3. Prüfung dieses Dokuments

- Alle Festlegungen D1–D11 sind aus dem Auftrag, den Regeln (2 Kerne, Build-Lock,
  Offline, keine Produktionsänderung) und der tatsächlichen Verzeichnisstruktur
  abgeleitet; die Belege liegen in `AUDIT.md`, `evidence/qa/report.md`,
  `evidence/qa/atelier-v2/report.md`, `evidence/gallery/report.md` und
  `concepts/*/checks.json`.
- Die ursprünglich offenen Entscheidungen O1–O6 sind seit der Owner-Direktfreigabe vom
  2026-12-21 entschieden (Abschnitt 0); die Fragen, Optionen und Empfehlungen bleiben
  als Begründungsstand erhalten, Empfehlungen sind als solche markiert.
- Nachtrag 2026-12-22: Aktueller Deploy-Status ist **nicht deployt**; die vollständige
  Deploy-Kette (Cloudflare-DNS → Nginx Proxy Manager → Env/Container → öffentliche
  Verifikation) ist erst nach grünen Produktions-Gates auszuführen (siehe
  `evidence/prod-plan/DOSSIER.md`).
