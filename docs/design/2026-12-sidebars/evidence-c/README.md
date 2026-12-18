# Evidenz C „Werkhalle“ – Browser-Messungen, Screenshots und Gates

Stand: **2026-12-18** · Richtung: **C „Werkhalle“ – verbindlich** ·
Designspezifikation: [`../DESIGN.md`](../DESIGN.md) · Entscheidungen: [`../DECISIONS.md`](../DECISIONS.md) ·
Abnahmeprotokoll: [`../EVIDENCE.md`](../EVIDENCE.md)

Dieser Ordner enthält die Produktions-Evidenz der umgesetzten Richtung C: **13 PNG-Screenshots**
(+ 1 Referenzmessung als JSON), aufgenommen gegen den Dev-Server mit Demo-HOME
`/tmp/omp-evidence-home`. In dieser Runde wurden **keine neuen Läufe** gestartet und **keine
Datei gelöscht**; bestehende PNGs und das aktuelle `/tmp/omp-evidence-measure.json` wurden
unverändert übernommen.

**Herkunft der Dateien (zwei Läufe):**

- **Lauf 2 (aktuell):** 9 der 13 PNGs sowie die aktuelle Messdatei
  [`measure-run2.json`](measure-run2.json) (Kopie von `/tmp/omp-evidence-measure.json`,
  `generatedAt: 2026-12-18T07:39:49.595Z`, 106.756 B, 9 Screenshot-Einträge, Viewports
  `1440x900` Dark/Light, `1024x768` Dark, `1080x1920` Dark, `390x844` Dark mit Fehler).
- **Lauf 1 (früherer, vollständiger Lauf):** die 4 PNGs
  `dark-390x844-drawer-closed.png`, `dark-390x844-drawer-open.png`,
  `dark-390x844-tabs-files.png` und `dark-1440x900-update-strip.png`. Das JSON von Lauf 1 wurde
  durch den Lauf 2 überschrieben; die zugehörigen Messwerte sind unten als „Lauf 1, protokolliert“
  festgehalten (kein erneuter Lauf in dieser Runde).

---

## 1. Übersicht der 13 PNGs

Alle Dateien liegen direkt in `docs/design/2026-12-sidebars/evidence-c/`.

| # | Datei | Zustand | Viewport | Theme | Lauf / Herkunft |
|---:|---|---|---|---|---|
| 1 | `dark-1440x900-default.png` | Fix, Default: Rail 72, Sidebar offen (320), Split-Pane 64/36, Explorer offen, Badge „5“ | 1440×900 | Dark | Lauf 2 |
| 2 | `dark-1440x900-ws-menu-open.png` | Fix, Workspace-Menü offen (`#ws-menu-c`, 4 Einträge, z 300) | 1440×900 | Dark | Lauf 2 |
| 3 | `dark-1440x900-palette-open.png` | Fix, Suchpalette offen, leeres Input (Fokus im Input) | 1440×900 | Dark | Lauf 2 |
| 4 | `dark-1440x900-palette-results.png` | Fix, Suchpalette mit Treffern (Eingabe „Sidebar“, 2 Optionen) | 1440×900 | Dark | Lauf 2 |
| 5 | `dark-1440x900-palette-empty.png` | Fix, Suchpalette ohne Treffer (Eingabe „quasarxyz“) | 1440×900 | Dark | Lauf 2 |
| 6 | `light-1440x900-default.png` | Fix, Default in Light (Noctalia-light) | 1440×900 | Light | Lauf 2 |
| 7 | `dark-1024x768-fixed.png` | Fix (Breakpoint 1024 quer), Default | 1024×768 | Dark | Lauf 2 |
| 8 | `dark-1080x1920-overlay-open.png` | Overlay offen: Sidebar fix 320 ab x=72, Rail sichtbar, Backdrop, Fokus auf Schließen-Button | 1080×1920 | Dark | Lauf 2 |
| 9 | `dark-1080x1920-overlay-closed.png` | Overlay per Esc geschlossen: Sidebar x=−320, Fokus auf Rail-Toggle | 1080×1920 | Dark | Lauf 2 |
| 10 | `dark-390x844-drawer-closed.png` | Mobil, Drawer zu (Startzustand), Topbar 44 | 390×844 | Dark | Lauf 1 |
| 11 | `dark-390x844-drawer-open.png` | Mobil, Drawer offen (340 = `min(340px, 88vw)`), Tabs `Chats`/`Dateien` | 390×844 | Dark | Lauf 1 |
| 12 | `dark-390x844-tabs-files.png` | Mobil, Tab `Dateien` aktiv (Explorer-Pane), Splitter ausgeblendet | 390×844 | Dark | Lauf 1 |
| 13 | `dark-1440x900-update-strip.png` | Fix, Update-Streifen 32 px über Running-Footer; `/api/updates` per Playwright gefakt | 1440×900 | Dark | Lauf 1 |

**Bild-Hinweise zu den 4 Lauf-1-PNGs (bekannt, nicht bereinigt):**

- Die mobilen Aufnahmen (10–12) stammen aus Lauf 1 **vor** dem Explorer-Ready-Wait; im Bild
  `dark-390x844-tabs-files.png` ist daher die Stelle „Keine Dateien gefunden“ zu sehen (Explorer
  noch nicht bereit). Zusätzlich ist die Next-Dev-Pill „Compiling …“ im mobilen Bild sichtbar
  (Dev-Server).
- `dark-1440x900-update-strip.png` zeigt den mit Playwright gefakten `/api/updates`-Response
  (Update-Streifen 32 px sichtbar; `updateRouteFaked: true`, `updateStripHeight32: true` aus
  Lauf 1).

---

## 2. Messwerte mit Quelle

Quellen: `measure-run2.json` = Lauf 2 (sofern nicht anders markiert); „Lauf 1, protokolliert“ =
Werte aus dem vollständigen Lauf 1, dessen JSON durch Lauf 2 überschrieben wurde.

### 2.1 1440×900 Dark/Light und 1024×768 Dark (Lauf 2, `measure-run2.json`)

| Messwert | 1440×900 Dark | 1440×900 Light | 1024×768 Dark | Quelle (`measure-run2.json`) |
|---|---|---|---|---|
| Modus | fixed | fixed | fixed | `.viewports["1440x900"].*.defaultMetrics.mode` / `.metrics.mode`; 1024 `.viewports["1024x768"].dark.metrics.mode` |
| Theme | `dark` (htmlClassDark true, `titanium`) | `light` (htmlClassDark false, `light`) | `dark` (`titanium`) | `…theme` |
| Rail | 72 px, `[0, 0, 72, 900]` | 72 px, `[0, 0, 72, 900]` | 72 px, `[0, 0, 72, 768]` | `rects.appRail` |
| Sidebar-Container | 320 px (gemessen 319,97), `[72, 0, 319.97, 900]` | 320 px (319,97), `[72, 0, 319.97, 900]` | 320 px (319,97), `[72, 0, 319.97, 768]` | `rects.sidebarContainer` |
| Kopf (`sidebarHead`) | 56 px | 56 px | 56 px | `rects.sidebarHead.height` |
| Suchbutton | 36 px, `[84, 64, 294.97, 36]` | 36 px, `[84, 64, 294.97, 36]` | 36 px, `[84, 64, 294.97, 36]` | `rects.searchButton` |
| Splitter (`h-splitter`) | 5 px, `[72, 614.88, 318.97, 5]` | 5 px, `[72, 614.88, 318.97, 5]` | 5 px, `[72, 530.39, 318.97, 5]` | `rects.splitter` |
| Explorer-Kopf | 32 px | 32 px | 32 px | `rects.explorerHead.height` |
| Changed-Badge | Text „5“, 18×18 px | Text „5“, 18×18 px | Text „5“, 18×18 px | `changedBadgeText`, `rects.explorerBadge` |
| Topbar | 48 px | 48 px | 48 px | `rects.topbar.height` |
| Rail-Toggle | 72×64 px | 72×64 px | 72×64 px | `rects.sidebarToggle` |
| Overflow horizontal / vertikal | 0 / 0 | 0 / 0 | 0 / 0 | `horizontalOverflow`, `verticalOverflow` |
| Console- / PageErrors | 0 / 0 | 0 / 0 | 0 / 0 | `consoleErrors`, `pageErrors` |

**Interaktions-Checks (1440×900 Dark, `.viewports["1440x900"].dark.checks` / `.palette` / `.wsMenu`):**

- Palette: `paletteOpensWithInputFocused: true` (Fokus im Input, `role="combobox"`,
  `aria-label="Suche"`), `paletteEscCloses: true`, `paletteEscRestoresSearchFocus: true`
  (Fokus zurück auf den Suchbutton), `gotResults: true` (2 Optionen bei „Sidebar“),
  Leerzustand `paletteEmptyVisible: true` (bei „quasarxyz“), Palette-Geometrie `x=80, y=100,
  width=302.97, height=792`, `zIndex: "75"`.
- Workspace-Menü: `wsMenuHasFourItems: true` (`wsMenuItemCount: 4`), `wsMenuZIndexIs300: true`
  (`zIndex: "300"`), `wsMenuEscCloses: true`; Menü öffnet als eigenes Portal `#ws-menu-c`.
- Default-Check: `changedBadgeIs5: true` (`changedBadgeText: "5"`).
- Light-Lauf (1440×900): Default-Geometrie gemessen (`metrics`, Theme `light`); die Interaktions-
  Checks (Palette/Workspace-Menü) wurden nur im Dark-Lauf desselben Viewports erhoben.

### 2.2 1080×1920 Dark – Overlay (Lauf 2, `measure-run2.json`)

Quelle: `.viewports["1080x1920"].dark` (`open`, `closed`, `checks`).

| Messwert | Offen | Geschlossen | Quelle |
|---|---|---|---|
| Modus | overlay (`fixed:false, overlay:true, mobile:false`) | overlay | `open.mode`, `closed.mode` |
| Rail | 72 px, `[0, 0, 72, 1920]` | 72 px | `open.rects.appRail` |
| Sidebar | **fixed 320 px**, x=72, z=200 | x=−320, 320 px, `visibility: hidden` | `open.rects.sidebarContainer`, `closed.rects.sidebarContainer` |
| Kopf | 56 px | – | `open.rects.sidebarHead.height` |
| Suchbutton | 36 px | – | `open.rects.searchButton.height` |
| Splitter | 5 px | – | `open.rects.splitter.height` |
| Explorer-Kopf | 32 px | – | `open.rects.explorerHead.height` |
| Topbar | 48 px | 48 px | `open.rects.topbar.height`, `closed.rects.topbar.height` |
| Backdrop | x=72, Breite 1008, z=199 | x=72, Breite 1008, z=199, opacity 0 | `open.rects.overlayBackdrop`, `closed.rects.overlayBackdrop` |
| Overflow horizontal / vertikal | 0 / 0 | 0 / 0 | `horizontalOverflow`, `verticalOverflow` |
| Fokus | Schließen-Button (`ws-icon-btn ws-close`, `aria-label="Seitenleiste schließen"`) | Rail-Toggle (`app-rail-button app-rail-toggle`, `aria-label="Seitenleiste einblenden"`) | `open.activeElement`, `closed.activeElement` |
| Console- / PageErrors | 0 / 0 | – | `consoleErrors`, `pageErrors` |

**Checks:** `startedOpen: true`, `escClosedOverlay: true` (Esc schließt das Overlay; Fokus kehrt
an den Rail-Toggle zurück).

### 2.3 390×844 Dark – Mobil (Lauf 1, protokolliert; nicht in `measure-run2.json`)

Die 4 Lauf-1-PNGs (3 mobil + Update-Streifen) wurden im früheren vollständigen Lauf gemessen.
Werte wie protokolliert:

| Messwert | Wert | Hinweis |
|---|---|---|
| Modus | mobile (≤ 640) | Drawer-Modus, kein Rail im Drawer |
| Topbar | 44 px | mobil |
| Trigger | 44×44 px | `MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44` |
| Drawer / Sidebar | **340 px** (`min(340px, 88vw)`; 88vw bei 390 = 343,2 → 340) | C-konform |
| Kopf | 56 px | Workspace-Kopf im Drawer |
| Search | 44 px | mobil |
| Tabs | 36 px (`Chats`/`Dateien`) | mobil, 44er-Trefferflächen |
| Explorer-Kopf | 44 px | mobil |
| Splitter | `display: none` | mobil ausgeblendet |
| Overflow | 0 | kein horizontaler Overflow |
| Checks | `drawerStartsClosed`, `triggerOpensDrawer`, `tabsFilesShowsExplorer`, `tabsChatsShowsSessions`, `splitterHiddenOnMobile`, `escClosesDrawer` = **alle true** | Lauf 1 |
| Console- / PageErrors | 0 / 0 | Lauf 1 |
| Update-Streifen (1440) | 32 px; `/api/updates` per Playwright gefakt (`updateStripHeight32: true`, `updateRouteFaked: true`) | Lauf 1, `dark-1440x900-update-strip.png` |

Hinweis: In `measure-run2.json` steht für `390x844` nur ein Fehlerobjekt
(`"page.waitForFunction: Target page, context or browser has been closed"` beim Laden; leere
Console-/PageError-Listen). Die mobilen Werte in dieser Tabelle sind daher aus Lauf 1
protokolliert, nicht aus `measure-run2.json` ablesbar.

---

## 3. Offene Lücken (bekannt und dokumentiert)

1. **390×844 und Update-Streifen fehlen in `measure-run2.json`:** Lauf 2 brach bei `390x844` mit
   geschlossenem Browser/Kontext ab (Fehlerobjekt in `measure-run2.json`) und erreichte den
   Update-Streifen-Szenario nicht mehr; die 4 Lauf-1-PNGs sind vorhanden, die Rohdaten liegen nur
   protokolliert vor (Abschnitt 2.3).
2. **Min/Max-Breiten 260/460 nicht im Browser gemessen:** nur über Unit-Tests
   `components/AppShell.panel-resize.test.mjs` (und `lib/panel-layout.test.mjs`) abgedeckt; keine
   Browser-Screenshots für 260 px / 460 px.
3. **`⌘K`-Shortcut/Fokus im mobilen Drawer nicht separat gemessen:** `⌘K`/`Ctrl+K` und
   Palette-Fokus sind im Desktop-Lauf (1440) belegt; der mobile Drawer wurde auf Öffnen/Schließen,
   Tabs und Esc geprüft, nicht auf den Shortcut/Fokusfokus separat.
4. **Mobile-Screenshots vor Explorer-Ready-Wait:** `dark-390x844-tabs-files.png` zeigt
   „Keine Dateien gefunden“ (Explorer noch nicht bereit); die Checks in Lauf 1 prüften die
   Tab-Sichtbarkeit, nicht den fertig geladenen Baum im Bild.
5. **Dev-Overlay im Bild:** Die mobilen Aufnahmen zeigen die Next-Dev-Pill „Compiling …“
   (Dev-Server), kein Produktions-Build-UI. (Das Build-Gate selbst ist Exit 0, siehe
   Abschnitt 4; es lief nach den Evidenz-Shots und hinterlässt keinen laufenden Dev-Server,
   Port 30141 ist frei.)

---

## 4. Gates (nach letztem Code-Stand)

| Gate | Ergebnis | Details |
|---|---|---|
| Typecheck | **Exit 0** (7 s) | `bun run typecheck` |
| Lint | **Exit 0** (64 s) | 0 Errors, 64 Warnings |
| `test:fast` | **Exit 1** (254 s) | **3613 pass / 3 skip / 2 fail** (3618 Tests / 429 Dateien); nur vorbestehende Fails: `lib/omp-theme.unit.test.mjs:130`, `lib/skill-lock.test.mjs:28` |
| Coverage-Lauf | **Exit 1** (235 s) | 3613 pass / 3 skip / 2 fail; dieselben 2 Fails |
| Coverage-Gate | **Exit 1** | 4888/5557 Funktionen (88,0 %), 669 ohne Test; 4 Verstöße in **unveränderten** Dateien: `ChatWindow.tsx 15→16`, `MessageView.tsx 20→21`, `hooks/useAgentSession.ts 29→30`, `lib/rpc-manager.ts 50→53`; Verbesserungen: `AppShell 86→84`, `SessionSidebar 66→54`; neu: `SidebarSplitter 12/12`, `useSidebarMode 14/14`, `sidebar-open 3/3`; unverändert grün: `FileExplorer 85=85`, `AppRail 8/8`, `BotsSection 31/31`, `OmpUpdateIndicator 17/17` |
| Build | **Exit 0** (123 s) | `bun run build` (Wrapper: `scripts/run-next.mjs build --webpack`) mit `UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 CARGO_BUILD_JOBS=2 NEXT_TELEMETRY_DISABLED=1` im Lock; **`Compiled with warnings`** (vorbestehend: `Critical dependency: the request of a dependency is an expression` in `app/api/sessions/[id]/export/route.ts`). Kein Dev-Server aktiv, Port 30141 frei |

Die beiden Test-Fails (`omp-theme.unit.test.mjs:130`, `skill-lock.test.mjs:28`) sind
vorbestehende Baseline-Fails, keine C-Regressionen; die 4 Coverage-Verstöße liegen in
unveränderten Dateien (Baseline). Die Gate-Befehle liefen im globalen Build-Lock mit ≤ 2 Jobs
(gemäß Owner-Regel). Build-Befehl:

```bash
flock /tmp/omp-global-build.lock -c 'UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 \
  CARGO_BUILD_JOBS=2 NEXT_TELEMETRY_DISABLED=1 bun run build'
```

Build-Ergebnis: **Exit 0, Dauer 123 s**; `Compiled with warnings` mit der vorbestehenden Warnung
`Critical dependency: the request of a dependency is an expression` in
`app/api/sessions/[id]/export/route.ts`. Kein Dev-Server aktiv, Port 30141 frei.

---

## 5. Reproduktion

**Demo-Umgebung:**

- Demo-HOME: `/tmp/omp-evidence-home` (mit Demo-Workspace `/tmp/omp-evidence-home/workspace/werkhalle-demo`).
- Demo-Auth: Benutzer **`omp`** / Demo-Passwort. Das Demo-Passwort steht **nicht im Klartext** in
  diesem Repository; es stammt aus der lokalen Demo-Einrichtung (`/tmp/omp-evidence-home`, u. a.
  `OMP_WEB_ADMINS=omp`). Login über das `/login`-Formular (Playwright `loadApp()`).
- `OMP_WEB_SECRETS_FILE=/tmp/omp-evidence-home/empty.env` (leere Secrets-Datei).

**Startbefehl des Dev-Servers (unter globalem Build-Lock, wie ausgeführt):**

```bash
flock /tmp/omp-global-build.lock -c 'HOME=/tmp/omp-evidence-home \
  PI_CODING_AGENT_DIR=/tmp/omp-evidence-home/.omp/agent \
  OMP_WEB_ADMINS=omp \
  OMP_WEB_SECRETS_FILE=/tmp/omp-evidence-home/empty.env \
  bun run dev'
```

Der Server lauscht standardmäßig auf `http://127.0.0.1:30141` (in `measure-run2.json` als
`baseUrl`); der Base-URL kann per `EVIDENCE_BASE_URL` überschrieben werden.

**Mess-/Screenshot-Skript:**

```bash
# Server läuft bereits; Skript startet keinen Server.
EVIDENCE_BASE_URL=http://127.0.0.1:30141 \
  node /tmp/omp-evidence-shots.mjs
```

- Skript: `/tmp/omp-evidence-shots.mjs` (Playwright/`playwright-core`, Chromium unter
  `/home/steimerbyte/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, Locale `de-DE`).
- Ausgabe: PNGs direkt nach `docs/design/2026-12-sidebars/evidence-c/`, Messdatei
  `/tmp/omp-evidence-measure.json` (Kopie als [`measure-run2.json`](measure-run2.json)).
- Abgedeckte Viewports/Themes:
  - **1440×900 Dark:** Default, Workspace-Menü, Palette offen/leer/Treffer/geschlossen, Checks;
  - **1440×900 Light:** Default;
  - **1024×768 Dark:** Fix-Breakpoint;
  - **1080×1920 Dark:** Overlay offen (initial) → Esc → geschlossen;
  - **390×844 Dark (mobil):** Drawer zu/offen, Tabs `Dateien`/`Chats`, Esc;
  - **1440×900 Dark Update-Streifen:** `/api/updates` per `page.route("**/api/updates**", …)` mit
    Fake-Antwort (`updateAvailable: true`, Version 0.31.0) gefakt, damit `OmpUpdateIndicator`
    sichtbar wird. Dieser Teil lief nur in Lauf 1 vollständig.
- Alle Läufe erfolgten über `flock /tmp/omp-global-build.lock` mit höchstens 2 parallelen Jobs
  (Build-/Test-Regel); Browser-Läufe selbst benötigen keinen Build.
- Nach den Evidenz-Shots wurde der Produktions-Build (Abschnitt 4) ausgeführt: **Exit 0**, 123 s;
  danach kein Dev-Server aktiv, Port 30141 frei.

---

## 6. Verweise

- Screenshot-/Messdetails: [`measure-run2.json`](measure-run2.json) (Lauf 2; Lauf-1-Werte nur in
  Abschnitt 2.3 protokolliert).
- Umsetzungsstand und Abweichungsauflösungen: [`../DESIGN.md`](../DESIGN.md) §12.4,
  [`../DECISIONS.md`](../DECISIONS.md), [`../ROADMAP.md`](../ROADMAP.md), [`../EVIDENCE.md`](../EVIDENCE.md).
- Designphasen-Bestand (historische A/B-Motive bleiben unangetastet): `../svg/`, `../png/`,
  `../preview/`.
