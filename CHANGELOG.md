# Changelog

All notable changes to this distribution. Versions are independent of the
upstream line — see the Provenance section in the README.

## v0.31.0
Released 2026-12-05.

### Neu

- **Bots: persistente Persönlichkeiten mit eigenen Chats.** Ein Bot ist ein
  Datensatz plus Home `<Agent-Verzeichnis>/omp-web-bots/<slug>/` mit `SOUL.md`
  (Persönlichkeit) und `MEMORY.md` (Gedächtnis); das Home ist die Session-`cwd`.
  Dadurch gehören alle Chats eines Bots eindeutig zu ihm, ohne Buchhaltung über
  Session-IDs, und ein Fork bleibt bei ihm. Die Aufgabe steht als Feld
  `workspace` im Datensatz und im Prompt; der System-Prompt wird angehängt, nicht
  ersetzt (`applyResolvedSystemPromptInputs` bleibt die einzige Setzstelle).
  Routen: `GET`/`POST /api/bots`, `PATCH`/`DELETE /api/bots/[id]`. Im Browser
  steht der Bots-Abschnitt über den Projekten, mit Zweck, letzter Aktivität,
  Chat-Zahl, aufklappbaren Chats und Dialogen für Anlegen, Bearbeiten und
  Löschen; Bot-Chats erscheinen nicht in der Projektliste. Das ist bewusst
  **kein** Automations-Feature: Zeitpläne und Trigger bleiben bei den geplanten
  Aufgaben. Für einen Admin wird das Home beim Anlegen als erlaubte Wurzel
  eingetragen (`allowFileRoot` plus `invalidateWritableRoots`) — ohne das ist ein
  frisches Bot-Home nicht schreibbar und der erste Chat antwortet 403.

- **Die globalen Knöpfe der Seitenleiste stehen in einer schmalen Randleiste.**
  `components/AppRail.tsx` (neu) ist ein 48 px breiter, nicht skalierbarer
  Streifen links neben der skalierbaren Gruppe; `lib/panel-layout.ts` und die
  Layout-Persistenz bleiben unverändert. Reihenfolge: Schalter, Neue Sitzung,
  Projekte, Kalender, Zeitplan, Skills, Newsletter, Stats (nur Admin),
  Einstellungen. Die sechs Knöpfe im Panel und die untere Aktionsleiste sind
  entfernt, der Schalter sitzt auf dem Desktop nur noch in der Randleiste. Auf
  dem Telefon rendert dieselbe Komponente als Icon-Zeile im Drawer (44 px
  Trefferflächen) und enthält keinen Schalter.

- **Ein gemeinsamer „Agent arbeitet"-Indikator ersetzt jeden Spinner und
  jeden Punkt für denselben Zustand.** `components/motion/ThinkingDots.tsx`
  ist ein 7×7-Dither-Raster, dessen 49 Zellen versetzt aufleuchten; die Phase
  kommt aus einem ganzzahligen Hash des Zellindex statt aus `Math.random()`,
  damit Server-Render und erster Client-Render dieselben Zahlen sehen. Er
  steht links vor dem Composer-Textfeld, an der Phasenzeile des Chats
  („Waiting for model", „Running read…", „Running command" — der Text bleibt)
  und in den Session- und Projektzeilen der Seitenleiste. Die Box ist immer
  gemountet und hat eine feste Kante, damit beim Start und Ende der Arbeit
  nichts springt; nur `opacity` animiert, das Glühen ist ein statischer
  `box-shadow` in `var(--accent)`, und mit **Off** oder
  `prefers-reduced-motion` stehen die Zellen still. — Der bisherige
  Verlaufsrand um die Eingabe (Ring, Halo, Presets, Einstellungsgruppe,
  `localStorage`-Schlüssel, sechs Testdateien und ein Prototyp) ist damit
  ersatzlos entfernt.

- **Datei-Uploads gehen bis 10 GB, ohne den Server-Speicher zu füllen.** Die
  Grenze von Composer und Dateiablage steigt von 8 MB auf 10 GiB
  (`MAX_UPLOAD_FILE_BYTES`/`MAX_CHAT_UPLOAD_BYTES`, Meldung „10 GB“), und der
  Body läuft dafür nicht mehr durch den Proxy:
  `experimental.proxyClientMaxBodySize` klont jeden Body in den Speicher und
  schneidet ihn oberhalb der Grenze stillschweigend ab (gemessen: +100 MB RSS
  für einen 100-MB-POST). Ein Upload besteht jetzt aus einem Ticket
  (`POST /api/files/**?type=upload-ticket`, durch den Proxy, mit Identität,
  Schreibgrenze und Konfliktprüfung wie bisher) und einem Streaming-PUT
  `/upload/<token>` außerhalb des Matchers: er schreibt die Bytes chunkweise in
  eine Nachbardatei, bricht bei 10 GiB + 1 Byte ab, löscht sie bei jedem Fehler
  und hängt sie erst am Ende atomar ein. Das Multipart-Parsing im Speicher ist
  damit entfallen; das 30-MiB-Body-Limit der Agent-Routen
  (`readJsonBodyWithinLimit`) bleibt unverändert.

- **Die Bewegung der Oberfläche folgt einer benannten Taktung statt verstreuter
  Zahlen.** `components/motion/animations.ts` führt drei Kurven (Standard für
  Hover und Zustandswechsel, betont für Panels und Dialoge, Abgang für alles,
  was verschwindet), vier Dauern (120 / 180 / 220 / 140 ms), die 360-ms-Rückweisung
  der Anmeldung und `SPRING_PRESS` als Feder für den Tastendruck; die
  Stylesheets lesen dieselben Werte als `--duration-*`/`--ease-*`, und ein Test
  rechnet beide Dateien gegeneinander. Panels, Dialoge, Menüs, Schubladen und
  das Datei-Panel fahren mit getrennten Zeiten herein und hinaus (180 / 220 ms
  hinein, 140 ms hinaus), die Radix-Flächen laufen nicht mehr in 100 ms mit der
  Browser-Kurve. Animationen auf Layout-Eigenschaften sind ersetzt: der
  Mermaid-Zoom und die beiden Fortschrittsbalken fahren `transform: scaleX()`,
  der Schalter-Knopf `translateX`, und der Schatten der Telefon-Schublade wird
  nicht mehr mitanimiert. Die Login-Karte hat genau noch eine Animation (die
  Scanline, linear); ihr Einblend ist entfallen, damit keine zweite Bewegung um
  dieselbe Achse konkurriert. Der Zieh-Hinweis über dem Composer ist ein Ring
  statt drei gestaffelter 720-px-Ringe.

- **Automatisch erzeugte Chat-Titel tragen genau ein Emoji.**
  `withSingleEmoji` in `lib/session-title.ts` setzt vor jeden generierten
  Titel genau ein Emoji: das erste, das das Modell selbst geschrieben hat
  (ZWJ-Familien und Flaggen zählen als eins), sonst eins aus der geordneten
  Schlüsselwort-Tabelle `TITLE_EMOJI_RULES` (Deploy 🚀, Fehler 🐛, Tests ✅,
  Doku 📘, …), sonst 💬. Die 80-Zeichen-Grenze zählt das Emoji mit; ein Titel
  aus nur Emoji bleibt eine Ablehnung, und selbst umbenannte Titel bleiben
  unverändert.

- **Die Newsletter-Ansicht zeigt die neueste Ausgabe als Dashboard.**
  `?view=newsletters` listet die Newsletter des Kontos mit ihren Themen und
  dem Zeitplan (nächster Lauf, letzter Status) und rendert die neueste Ausgabe
  mit ihren Abschnitten; ältere Ausgaben sind als Chips wählbar, „Neueste“
  springt zurück. Angelegt und bearbeitet wird im Dialog mit demselben
  Zeitplan-Editor wie die geplanten Aufgaben (`lib/schedule-editor.ts`, jetzt
  von beiden Ansichten geteilt); der Editor füllt seine Felder aus
  `schedule.cron`, das die Route beim Lesen aus der geplanten Aufgabe
  dazujoint, und schickt den Ausdruck bei jedem Speichern mit — auch wenn
  `schedule` `null` ist, denn dann legt genau dieses Speichern die Aufgabe
  neu an. Das Modell kommt aus `GET /api/models`. Die
  Seite pollt alle 10 s, solange der Tab sichtbar ist — die Ausgabe schreibt
  der geplante Agent erst Minuten nach dem Start, ein SSE-Strom wäre eine
  dauerhafte Verbindung für eine langsame Anzeige. Quellen werden nur als
  `http(s)` verlinkt und in einem neuen Tab geöffnet.

- **Laufende Hintergrundarbeit hat einen einzigen Einstieg: den Roboter-Knopf über dem Composer.**
  Die Spalte neben dem Chat und die Zähler-Pille auf dem Telefon sind weg.
  Rechts in derselben Zeile wie die Vibe-Leiste sitzt ein 40×40-Knopf, der nur
  erscheint, solange Agenten laufen (fertige Einträge sind Historie); er öffnet einen zentrierten Dialog mit der
  Liste laufender und abgeschlossener Subagenten (Zeile anklicken öffnet das
  Live-Transkript) und nennt die Zahl der Vibe-Arbeitssitzungen, die als eigene
  Sessions laufen und deshalb nicht als Subagenten-Zeile erscheinen. Während
  etwas läuft, ist der Knopf in der Akzentfarbe und pulsiert dezent — mit
  abgeschalteten Animationen steht er still. Endet der letzte Lauf, während
  der Dialog offen ist, bleibt er stehen und verschwindet erst mit seinem
  Schließen.

- **Die Suche der Seitenleiste findet Sitzungen auch nach ihrem Inhalt.**
  Der Filter oben durchsucht weiterhin sofort die geladenen Projektnamen und
  Titel; zusätzlich fragt er nach 300 ms Ruhe `GET /api/sessions/search?q=`
  und zeigt die Treffer mit Titel, gekürztem Pfad und Textausschnitt in einem
  eigenen Block über der Liste. Die Route liest die Transkripte als Strom und
  hält an 25 Treffern, 40 Sitzungen, 64 MiB oder 2 s an — ein Hinweis sagt,
  wenn eine Grenze gegriffen hat; nur Nachrichtentext zählt, keine
  Werkzeugaufrufe. Ein neuer Begriff bricht die alte Anfrage ab, und eine
  verspätete Antwort überschreibt nie die neuere.

- **Jeder Newsletter recherchiert in seinem gewählten Arbeitsordner.**
  Der Dialog bietet dieselbe Ordnerwahl wie die geplanten Aufgaben (Home des
  Kontos, die Projekte, ein eigener Pfad); die Route prüft sie mit
  `assertUsableCwd` und legt sie auf der geplanten Aufgabe ab. `schedule.cwd`
  verbindet den Ordner beim Lesen wie `cron` zurück, der Kopf der Ansicht
  zeigt ihn (Home-Prefix als `~`), und `null` bedeutet weiterhin
  „Kontostandard“. Ein späteres `cwd: null` räumt die Wahl wieder ab.

- **Neue Sitzungen bekommen ihren Titel automatisch vom ersten Prompt.**
  `AgentSessionWrapper.send` startet beim ersten `prompt` genau einen
  Titelversuch (`lib/rpc-manager.ts`, `maybeAutoTitle`); Quelle ist der Prompt
  selbst, weil omp die User-Nachricht erst bei `message_end` sichert und der
  Kontext direkt nach `prompt()` noch leer ist. Ein vorhandener Name wird nie
  überschrieben, ein abgelehnter Opener nicht erneut versucht, und ein Fehler
  beim Titeln bricht den Turn nicht ab. Geschrieben wird mit Quelle `"auto"`;
  der Auto-Name-Button bleibt der manuelle Weg für abgelehnte und alte
  Sitzungen und schreibt weiter `"user"` (409, wenn die Session inzwischen
  umbenannt wurde).

- **Der Composer zeigt den Modellnamen immer und hat größere Ziele.**
  Der Modell-Auslöser zeigt den Namen des aktuellen Modells — oder „Modell
  wählen“/„Keine Modelle“ aus dem Katalog — statt eines bloßen Symbols und
  ist 40 px hoch (höchstens 240 px breit, auf dem Telefon volle Breite).
  Bild- und Dateianhang sind je 40×40 mit 18-px-Symbol und `aria-label`, auf
  Berührungsgeräten 44 px. „Weitere Steuerungen“ zeigt auf dem Telefon ein
  Symbol statt des deutschen Textes, der den Modellnamen bei 390 px zu
  „DeepSeek…“ quetschte, und der Kontextzähler steht als letztes Element
  rechts in der Werkzeugleiste statt in einer eigenen zentrierten Zeile; auf
  dem Telefon behält er seine rechte Zeile. Unter etwa 760 px nehmen die
  festen Teile (gemessen ≈652–682 px) die volle Breite ein und der Zähler
  stößt an die rechte Gruppe; eine zweite Umbruchstufe gibt es noch nicht.

- **Eingefügte Bilder werden Dateien in der Sitzung, andere eingefügte
  Dateien gehen den Upload-Weg.** Ein eingefügtes Bild schreibt der Server
  als inhaltsgehashte Datei `<Artefakte>/local/pasted-image-<hash>.<ext>`
  (`wx`, 0600, Endung aus der Whitelist des SDK) und hängt den versteckten
  Quellhinweis mit `local://`-Pfad an den Prompt — wie die TUI, sodass das
  Modell das Bild später erneut lesen kann. Eine Worker-Sitzung eines Kontos
  löst ausgelagerte `blob:sha256:`-Bilder beim Laden gegen ihr eigenes
  Blob-Verzeichnis auf (`resolveSessionBlobRefs` in
  `GET /api/sessions/[id]` und `/[id]/context`); ein Bild ohne nutzbare Daten
  erscheint als beschrifteter Platzhalter statt als kaputtes Bild. Eingefügte
  oder abgelegte PDFs und andere Dateien werden hochgeladen und als `@pfad`
  in die Nachricht übernommen, statt stillschweigend verworfen zu werden;
  Zwischenablage und Ablegen teilen sich dieselbe Trennung (Bild = Anhang,
  alles andere = Upload).

- **Die Oberfläche hat eine Browser-Abnahme vor jedem Release.**
  `bun run ui:audit` startet einen eigenen Dev-Server auf einem freien Port
  (ab 30142) mit einer Wegwerf-Identität — eigenes `HOME`, eigener Agent-Dir,
  eigene Auth- und Session-Dateien, eigenes Home-Root, alles in
  `/tmp/omp-ui-audit-<Zeitstempel>` und nur in der Umgebung des Kindprozesses —
  meldet sich über
  `POST /api/web-access/login` im Browser an und misst bei 390×844 (mit
  Berührung) und 1280×900 in drei Kopfleisten-Zuständen (ohne Sitzung, mit
  Sitzung, mit Trust-Streifen): ob jedes bedienbare Element der Kopfleiste,
  der Composer-Werkzeugleiste und der Seitenleisten-Aktionen an seinem eigenen
  Mittelpunkt getroffen wird (Anfang, Zielmitte und Maximalposition der
  Rollachse), ob auf dem Telefon der Schubladen-Knopf die linke Ecke der
  Leiste hält (kleinstes `left`, höchstens 8 px Abstand zur Leistenkante — ein
  `order` an einem Geschwister verschiebt ihn, ohne die Erreichbarkeit zu
  brechen), ob an der Maximalposition ein anderes bedienbares Element
  darüberliegt, welcher Vorfahr mit `overflow` das Ziel abschneidet, ob jedes
  `aria-haspopup`-Popover vollständig im Viewport liegt und an seiner Mitte
  getroffen wird, ob die Dokumentbreite die Fensterbreite überschreitet, ob
  jede waagerecht rollende Fläche eine Andeutung trägt (`data-*fade` oder eine
  sichtbare Scrollleiste) und wie viele Ziele unter 44×44 px liegen (Hinweis,
  kein Fehler). Jeder `pageerror` und jeder `console.error` lässt den Lauf
  scheitern; er endet bei jedem Befund mit Exit 1 und schreibt
  `report.json`. Die Regeln selbst stehen in `lib/ui-audit.ts` und laufen in
  `bun run test` mit; Playwright ist `playwright-core` ohne
  Browser-Download und startet das System-Chromium
  (`PLAYWRIGHT_CHROMIUM_PATH`). Der Lauf gehört zum Release, nicht zu
  `bun run verify` — er braucht einen Browser und einen eigenen Dev-Server.

### Behoben

- **Chat-Titel bekommen ein Emoji zum Thema statt der Sprechblase.** Auf dem
  Produktionshost trugen 89,01 % der automatischen Titel (81/91) überhaupt kein
  Emoji, und von den 10 Titeln mit Emoji waren 6 💬 — der Rückfall der
  Schlüsselworttabelle, weil das winzige Titelmodell selbst nie eins schrieb.
  Der Titel-Prompt verlangt jetzt genau ein führendes Emoji für das konkrete
  Thema und nennt 💬 ausdrücklich den falschen Griff außer bei echten
  Gesprächsthemen; 💬 zählt außerdem nicht mehr als Wahl des Modells, und der
  Rest-Rückfall ist 📌 statt 💬. Die Tabelle schließt die sechs gemessenen
  Lücken (Skills, Disk/Wartung, Sync, Termine, Modell/Config, Android/APK);
  die sechs Titel ergeben jetzt sechs verschiedene Emoji (🧩 💽 🔄 📅 ⚙️ 📱).
  A/B über 20 echte Eröffnungen: vorher 14/20 💬, nachher 0/20.

- **Auf dem Telefon nahm der CPU/RAM-Badge den ersten Platz der Kopfleiste
  ein und schob den Seitenleisten-Knopf aus der linken Ecke.** Der Badge steht
  per `order: -1` vor den Werkzeugen, der Schalter hatte keinen eigenen Wert —
  in der Flex-Zeile begann `scrollLeft: 0` deshalb beim Badge. Der Schalter
  trägt jetzt `order: -2` (Badge `-1`, beide `0` auf dem Desktop): im Browser
  auf 390×844 gemessen wanderte seine linke Kante von 136,25 px auf 0 px, der
  Badge von 0 auf 36 px, `document.elementFromPoint(12, 18)` trifft den
  Schalter, und die Seitenleiste öffnet sich mit dem Klick in der Ecke.

- **Die Terminal-Geometrie passte nicht zum Panel, und ein erneut geöffnetes
  Terminal zeigte nur den Cursor.** Der Spawn setzt die PTY-Größe jetzt selbst
  (`stty cols/rows` im `script`-Kind; vorher meldete die PTY `0 0`, gemessen),
  und das Menü startet mit den gemessenen 62 Spalten des Panels statt mit 100 —
  die 100 spalteten jede lange Zeile doppelt, weil `script(1)` die PTY-Master-
  Seite hält und eine laufende Shell aus dem Serverprozess nicht umgebricht.
  Der Banner nennt den aufgelösten Shell-Namen und keine Größe mehr (unter
  `script -qfc … /dev/null` ist `$0` leer, die Größe war die Spawn-Größe).
  `TerminalManager.attach` schreibt bis zu 256 KiB Verlauf als gewöhnliche
  `output`-Frames vor die Live-Ausgabe — kein neuer Ereignistyp, und weder
  doppelt noch lückenhaft, weil Verlauf und Zustellung im selben synchronen
  Schritt passieren; der Viewer setzt dafür seinen Bildschirm beim `connected`
  zurück. Der Viewer fitted auf den Container und schickt `/resize` nur noch
  bei echter Größenänderung (150 ms entprellt) statt bei jedem
  ResizeObserver-Tick — zehn POSTs pro Mount waren es vorher.

- **Die Popover der Kopfleiste waren nicht erreichbar, und auf dem Telefon lag
  der System-Badge ausserhalb des Bildes.** Die Leiste schneidet ihre Kinder
  ab (`overflowY: hidden`) und rollt waagerecht; die CPU/RAM-History und das
  Terminal-Menü lagen als absolute Elemente hinter dem 36-px-Streifen, ein
  Klick in ihre Mitte traf die Chat-Spalte. Beide sitzen jetzt fest im
  Viewport, am gemessenen Auslöser verankert und auf beiden Achsen geklemmt
  (`hooks/useFixedPopover.ts`), und werden beim Rollen der Leiste neu
  gemessen. Der System-Badge zeigt unter 640 px nur noch Punkt, Name und
  Prozent (Kerne, RAM-Summe und GPU stehen weiter im Tooltip und im Popover)
  und steht per `order: -1` vor den Werkzeugen: gemessen war die Leiste bei
  390 px 656 px breit, der Badge begann bei 342,66 px; kompakt (≈140 px) und
  vorn sind CPU und RAM im ersten Bild sichtbar, der Rest der Werkzeuge liegt
  weiter im waagerechten Rollweg. Das gesperrte Terminal nennt auf dem Telefon
  den wahren Grund („Terminal gibt es nur auf dem Desktop“) statt eines
  fehlenden Projekts.

- **Ein Transkript konnte vollständig zugeklappt enden.** Die neueste
  zuklappbare Zeile bleibt jetzt immer offen: `outputsAfter === 0` schützt die
  letzte Ausgabe, und `shouldCollapseProcessGroup` in `lib/chat-collapse.ts`
  öffnet die Prozess-Gruppe, sobald ihr keine zuklappbare Zeile mehr folgt.
  Bisher startete jede Gruppe zugeklappt — endete der letzte Turn ohne Antwort
  (Abort, Absturz), bestand die ganze Sitzung aus Zeilen ohne Inhalt.

- **MCP-Aufrufe tragen das Werkzeugsymbol, nicht das Schreibsymbol.** Ein
  MCP-Tool heißt `mcp__<server>_<tool>`; mit `tools.xdev` erreicht das Modell
  es meist als `write` mit `path: "xd://mcp__…"` (auch `read`) und stand
  deshalb gelb als Schreiben da. `lib/tool-names.ts` erkennt beide Formen: der
  violette Schraubenschlüssel trägt den Gerätenamen (`MessageView.tsx`, auch
  in der kollabierten Zeile), `xd://`-Pfade zählen nicht mehr als geschriebene
  Datei (`lib/turn-written-files.ts`).

### Verifiziert

- **Suite und Coverage-Gate sind auf dem Release-Commit grün.**
  `bun run verify` in einem sauberen Worktree des Commits: 3523 pass, 3 skip,
  0 fail (3526 Tests, 420 Dateien), Gate bestanden — 378 Quelldateien, 358
  erreichbar, 20 Debt, 4740 von 5420 Funktionen ausgeführt (87,5 %). Alle acht
  neuen Quelldateien ohne ungedeckte Funktion.

- **Die Oberfläche ist im Browser gemessen.** Gegen eine isolierte Instanz
  (eigenes Agent-Verzeichnis, Wegwerf-Identität): Randleiste auf dem Desktop
  48 px breit, 9 Knöpfe, alte Panel-Knöpfe 0; auf dem Telefon als Icon-Zeile im
  Drawer mit 44-px-Treffern. Bot anlegen über den Dialog: `POST /api/bots` →
  201, Zeile mit Initial-Avatar, Name, Zweck, Alter und Chat-Zahl. Nach „New
  session" im Bot bleibt die Projektliste leer — das Bot-Home wird nicht zur
  Projektzeile.

### Nicht geprüft

- **Der erste Prompt in einem Bot-Chat wurde nicht ausgelöst.** Ein Modellauf
  hätte über die Zugangsdaten des Kontos echte Kosten verursacht. Belegt ist
  die Kette bis dorthin: `POST /api/bots` → 201, Home mit `SOUL.md` und
  `MEMORY.md`, `isWritePathAllowed` für einen Admin wahr, `botByHome(cwd)`
  findet den Bot, `botPromptAppend` liefert `SOUL.md` und `workspace`; im
  Browser öffnet „New session" den leeren Chat mit dem Bot-Home als `cwd`.
  Die Prompt-Einhängung selbst ist damit auf Modulebene belegt, nicht im
  Live-Turn.

- **Mandanten bekommen keinen Bot-Prompt.** Der Tenant-Worker reicht
  `RpcSessionStartOptions` nicht weiter (`lib/rpc-manager.ts`), also greifen
  dort weder Bot-Prompt noch Bot-Modell — dieselbe bestehende Grenze wie bei
  Tool-Preset und Initialmodell. Für einen Admin gilt das nicht.

- **`bun run ui:audit` ist rot, und war es vorher schon.** Der einzige
  inhaltliche FAIL ist `390x844/topbar:session-trust`: der Trust-Streifen
  („Eingeschränkter Modus") fehlt auf dem Telefon, wo er erwartet wird. Auf dem
  unveränderten Baum (`HEAD`) gemessen identisch, also nicht von dieser
  Änderung verursacht; die Ursache ist nicht untersucht. Auf dem Desktop ist er
  im selben Zustand vorhanden.

## v0.30.2
Released 2026-11-14.

### Behoben

- **Die eigene Nachricht stand im Transkript zweimal.** Der Abgleich der
  gelieferten User-Nachricht im Hook lief per Nachbarzeile; landete etwas
  dazwischen — ein abgebrochener Turn (`assistant` mit `content: []` und
  `stopReason: "aborted"`) oder ein `custom_message` —, galt sie als neu und
  wurde ein zweites Mal angehängt. Gematcht wird jetzt per Schlüssel über die
  ganze Liste (`hooks/useAgentSession.ts:1296-1327`). Live gemessen: 2 → 1
  Kopie, 5 Antwortzeilen unverändert, 0 „aborted" im DOM.
- **Ein Anschlag konnte denselben Text ein zweites Mal als Steer absenden.**
  `sendQueued` las den Render-Stand `value` statt `valueRef`; im selben Frame
  sah es den Text, den `clearInput` schon entfernt hatte, und schickte ihn als
  Steer in denselben Turn (`components/ChatInput.tsx:1303-1332`). Jetzt liest
  es `valueRef.current`; `queuedSendRef` hält ein Absenden pro Tastendruck fest
  und deckt auch das Netzfenster von `runBuiltinCommand`, `handleSend` hat
  denselben Guard.
- **Das Steering-Echo von omp ist keine zweite Zeile.** omp reicht den Prompt
  eines abgebrochenen Turns als User-Nachricht mit `steering: true` erneut ein.
  Die reine Regel `isSteeringEcho` (`lib/message-display.ts:83-95`) erkennt das
  und wird beim Laden der Sitzung (`lib/session-reader.ts:576-579`, Eintrag und
  id zusammen übersprungen, damit `entryIds` ausgerichtet bleibt) und im
  Live-Pfad angewendet. Grenze: erkannt wird nur `steering: true` **und**
  identischer Text zur letzten User-Nachricht — ein echtes Queue-Steering mit
  eigenem Wortlaut bleibt sichtbar, ein bewusst gleicher Wortlaut verschwindet.
- **Ein Assistant ohne sichtbaren Block erzeugt keine Zusammenfassungszeile
  mehr.** `lib/chat-collapse.ts:58-66`: ohne Block und ohne Fehlertext gibt es
  nichts zu kollabieren — vorher stand „Antwort · Request was aborted" als
  Systemzeile im Verlauf.
- Beweislage: 1 048 lokale und 669 Sitzungsdateien auf agent-pc gelesen; 16
  Dateien mit doppeltem User-Text, 5 davon mit unter 30 s Abstand, und in 5 von
  5 saß ein abgebrochener Assistant dazwischen.
- Gate: **3133 pass, 3 skip, 0 fail** (3136 Tests in 395 Dateien), Coverage
  4363/5066 Funktionen = 86,1 %. `bun run typecheck` grün.

## v0.30.1
Released 2026-11-14.

### Behoben

- **Der Drei-Punkte-Knopf der Sitzungs- und Baumzeile war auf dem Telefon
  unsichtbar beziehungsweise auf dem PC nicht treffbar.** Zwei Ursachen, beide
  gemessen. Erstens lag das Menü auf der Standardebene 50, während das
  Schubfach auf 200 (Backdrop 199) und das Datei-Panel auf 250 liegen: das Menü
  war offen, aber verdeckt — das oberste Element im Menüpunkt war
  `div.sidebar-overlay-backdrop`, der Tipp traf den Backdrop und schloss die
  Leiste. Zweitens setzt Radix bei offenem Menü `pointer-events: none` auf den
  `body`; der Kompatibilitäts-Klick nach dem Tipp traf den Schubfach-Backdrop
  (inline `auto`) und nahm das eben geöffnete Menü mit. Jetzt liegt das
  Zeilenmenü auf Ebene **300** (im Explorer-Fenster 1310, über dessen Panel
  1300), und `.tree-row-action` behält im Touch-Block `pointer-events: auto`
  (der Nachbarknopf `.sidebar-row-action` hatte die Regel schon).
- **Der Menüknopf der Projektzeile hing am Hover.** Inline `opacity: 0` und
  `pointer-events: none` bis zum Überfahren: auf einem Desktop ohne Hover war
  der Knopf nicht sichtbar und nicht tippbar, `elementFromPoint` in seiner
  Mitte lieferte die Zeile statt des Knopfs. Sein Panel lag als
  `position: absolute` in der virtualisierten Liste (`overflow: auto`), stand
  bei 110 in der Liste, war davon abgeschnitten (`clippedByScroller=true`) und
  lag bei x = -10 außerhalb des Viewports. Jetzt ist der Knopf immer sichtbar,
  das Panel hängt per Portal am `body` mit `position: fixed`, Ebene 300, und
  wird waagerecht in den Viewport geklemmt; der Outside-Klick erkennt es am
  Merkmal `data-project-menu` statt am DOM-Baum. Einträge, Handler und
  Rückfragen sind unverändert.
- Nachher gemessen (390×844 mit Tipp, 1440×900 mit Maus, Sitzungszeile,
  Baumzeile und Projektzeile): Menü offen, Ebene 300, oberstes Element im
  Menüpunkt ist der Menüpunkt, die Leiste bleibt offen, Escape schließt, keine
  Konsolenmeldung.
- `trigger.click()` aus JavaScript öffnet das Menü weiterhin nicht — Radix
  öffnet auf `pointerdown`, nicht auf `click`. Ein echter Klick und Enter tun
  es.
- Gate: **3127 pass, 3 skip, 0 fail** (3130 Tests in 395 Dateien), Coverage
  4358/5061 Funktionen = 86,1 %. Ein erster Lauf war an einem Stream-Test rot
  (`useAgentSession.flow.test.mjs`, der allein 6/6 grün läuft) — Last-Flake,
  nicht diese Commits.

## v0.30.0
Released 2026-11-13.

### Einstellungs-Fenster

- **Das Fenster deckt 95 % jeder Achse, also 2,5 % Rand je Seite.** Es lief auf
  dem Telefon bis auf 8 px an jede Kante; Bedienelemente lagen damit an
  Statusleiste, Gestenrand und Daumen — ein Fenster, das exakt den Viewport
  füllt, legt seine Knöpfe dorthin, wo sie mit dem Finger nicht mehr sicher zu
  treffen sind. `width: min(1180px, 95%)` hält beide Zweige in einer Zeile
  (Prozent statt `vw`: `vw` zählt die Bildlaufleiste mit), `height: 95dvh`
  (die Adressleiste verkleinert die sichtbare Höhe). Die Größe steht direkt in
  `.window`, weil die Klasse genau zwei Nutzer hat und beide dieselbe Größe
  wollen; der Mobile-Block setzt kein `width`/`height` mehr, sonst hätte er die
  95 % bei gleicher Spezifität still überschrieben. Der 1180-px-Deckel bleibt —
  ein Zwischenstand ohne ihn war auf 1440 px 1368 px breit, also größer statt
  kleiner. Gemessen 390×844 (DPR 2,34): 370,5×801,8 bei (9,75 / 21,1) — vorher
  374×828 bei (8 / 8). 1440×900: 1180×855 bei (130 / 22,5) — vorher 1180×860
  bei (130 / 20).
- **Das Bestätigungs-Fenster der Kontenverwaltung nimmt dieselbe Größe.**
  Beide Fenster benutzten `.window`, die Rückfrage stand mobil aber bei 98,1 %
  Höhe (828 von 844 px aus dem 760-px-Block) und auf 1440 bei 860 px. Die
  Hilfsklasse `viewportInset`, die sie vorher ausgenommen hatte, ist entfallen.
  Die Navigationsspalten (238 px, mobil 82 px) sind nach `.withRail` gewandert,
  das nur das Einstellungs-Fenster trägt: die Rückfrage erbte sie und brach
  ihren Text in der 82-px-Spalte auf ein Wort pro Zeile um.
  `components/SettingsConfig.layout.test.mjs` rechnet beide Zweige von `min()`
  aus (390 → 370,5 px, 1440 → 1180 px) und wird rot bei `width: 95%` ohne
  Deckel, bei einem `width` im 760-px-Block, bei fehlendem `withRail` am
  Einstellungs-Fenster und bei `withRail` an der Rückfrage.

### Zeilenmenüs

- **Die Aktionsknöpfe der Sitzungszeile liegen in einem Drei-Punkte-Menü, das
  immer sichtbar ist.** Drei Hover-Knöpfe (Umbenennen, Archivieren, Löschen)
  werden ein Auslöser; der Hover-Halt `hovered || isMobile` war der Mobil-Fehler
  der letzten Runde — auf dem Telefon gibt es kein Darüberfahren, die Aktionen
  waren unsichtbar. Der Fork- und der Kollaps-Knopf bleiben, wo sie waren, und
  die Zeilenhöhe (40/44 px) auch. Die Zeile bleibt ein Knopf im Fokusfluss; der
  Auslöser hält den Klick an, damit er die Sitzung nicht mit auswählt. Die
  Handler sind unverändert. Trefferfläche: 26 px Desktop, 44 px Touch über
  `.sidebar-row-action`.
- **Dasselbe im Explorer.** Aus einem sichtbaren und zwei Hover-Knöpfen wird
  ein Menü mit Mention (nur mit `onAtMention` — das große Fenster kennt keinen
  Chat), Bildvorschau (nur Bilder), Download (nur Dateien, bleibt ein Anker mit
  `download`), Copy path und Delete. Copy path schreibt über `copyText` und
  meldet den vorhandenen Toast; Delete springt über das neue `initialPhase` des
  `FileContextMenu` direkt in dessen Rückfrage — dieselbe Route, derselbe
  Bestätigungsschritt, derselbe Toast. Mit dem Hover-Zustand fallen die
  absoluten Rechte-Kanten (`ROW_ACTION_RIGHT_*`) weg, Git-Badges müssen nicht
  mehr vor dem Hover weichen, der Chevron bei Ordnern bleibt. Trefferfläche
  24 px Desktop, auf Touch 44 px über ein Pseudo-Element außerhalb des Flusses
  (die Zeile bleibt 36 px hoch).
- **Das Menü ist ein eigenes Primitiv: `components/ui/dropdown-menu.tsx`.**
  Root, Trigger, Content (mit Portal und `layer`) und Item, im Stil der übrigen
  `components/ui`-Dateien, ohne neue Abhängigkeit — `radix-ui` 1.8.0 exportiert
  `DropdownMenu` bereits. Der Content hält den Klick an: React-Portale blubbern
  durch den **React**-Baum, ohne den Halt wählt ein Klick auf einen Eintrag die
  Zeile aus, deren Knopf das Menü geöffnet hat. Ebene 50 als Default; das große
  Explorer-Fenster gibt 1310, damit sein Menü über dem eigenen Panel (1300)
  liegt. Tastatur: Enter öffnet, ArrowDown steht auf einem `menuitem`, Escape
  schließt und gibt den Fokus an den Knopf zurück; Tests halten beides fest.
- **Zwei bewusste Abgänge.** Der Shift-Klick-Schnellweg zum Löschen fällt weg —
  ein Menüeintrag trägt keinen `shiftKey`, die Rückfrage ist jetzt immer
  Pflicht (der i18n-Schlüssel `sidebar.deleteWithShiftClick` ist gelöscht).
  Einen Unarchive-Eintrag gibt es nicht: archivierte Sessions haben ihren
  eigenen Restore-Knopf. Das Rechtsklick-Menü der Dateien ist unangetastet.
- Die Titel der beiden Auslöser stehen in allen drei Sprachpaketen
  (`sidebar.sessionActions`, `files.rowActions`).
- Gate: **3123 pass, 3 skip, 0 fail** (3126 Tests in 395 Dateien), Coverage
  4358/5061 Funktionen = 86,1 %. `bun run typecheck` grün.

- Nicht verifiziert: die Menüs sind nicht am Gerät gemessen — die 44 px stehen
  als CSS-Regel und sind im Test gelesen; das Desktop-Bundle (`src-tauri`) ist
  nicht geprüft.

## v0.29.1
Released 2026-11-13.

### Behoben

- **Seit 0.29.0 standen alle Dialoge hinter ihrem eigenen geblurrten
  Hintergrund — man sah nur die Unschärfe, das Fenster nicht.** Ursache:
  `bare` in `components/ui/dialog.tsx` strich Position **und** `z-index`;
  Overlay und Fenster sind Geschwister im Portal, das Overlay behielt seinen
  `z-index`, das Fenster fiel auf `static`/`auto` und verschwand unter
  `backdrop-filter: blur(8px)`. Gemessen bei 390×844 und 1440×900:
  `elementFromPoint` in der Bildmitte war das Overlay. Jetzt besitzt das
  Primitiv die Ebene — neues `layer`-Prop (Default 50), gleicher `z-index` auf
  Overlay **und** Fenster, das Fenster folgt im DOM und gewinnt; `bare`
  zentriert selbst. Aufrufer mit eigenen `layer`-Werten (Settings/UsersConfig
  1000, Skills-Delete 1200, Explorer-Fenster 1300, Bildvorschau 1302,
  Eigenschaften 1400, Confirm/NewProject 200) haben ihre Eigenpositionierung
  abgegeben. Dazu ein Test in `components/DialogFocus.test.mjs`, der Position,
  gleiche Ebene und DOM-Reihenfolge prüft (auf dem alten Stand rot).
- Ein CSS-Test, der den Mobile-Block von `SettingsConfig.module.css` scannte,
  verlangte vor `.window` eine vorangehende Regel — die `.backdrop`-Regel, die
  dieser Fix entfernt hat, war sein Anker. `{` ist jetzt ebenfalls eine Grenze;
  die geprüften Deklarationen sind unverändert.
- Gate: **3117 pass, 3 skip, 0 fail** (3120 Tests in 395 Dateien), Coverage
  4340/5054 Funktionen = 85,9 %. `bun run typecheck` grün.

## v0.29.0
Released 2026-11-13.

### Seitenleiste

- **Session-Zeilen lassen sich mit der Tastatur bedienen.** Die Zeile ist ein
  Knopf im Fokusfluss, Enter/Space wählt die Session, der Fokusring ist
  sichtbar; die Kontextmenü-Aktion bleibt erreichbar, ohne die Zeile erst mit
  der Maus zu treffen.

- **Das Suchfeld der Seitenleiste zeigt seinen Fokus.** Es hatte keinen eigenen
  Fokusring — der Knopf daneben hatte einen. Die Regel liegt jetzt in
  `app/globals.css` neben den übrigen Eingabefeldern.

- **Auf Touch-Geräten bleiben die Session-Aktionen sichtbar.** Umbenennen,
  Löschen und die übrigen Zeilen-Aktionen hingen an `hovered` und waren auf
  einem Gerät ohne Hover damit unerreichbar; mobil rendern sie dauerhaft
  (Desktop unverändert nur beim Überfahren).

- **Laden zeigt Skeletons, ein Fehler einen „Erneut laden"-Knopf.** Sechs
  Zeilen in der echten Zeilenhöhe halten die Höhe der Liste, statt von nichts
  auf N Zeilen zu springen; die Fehlermeldung war vorher eine Sackgasse, jetzt
  holt `sidebar.retry` die Liste neu.

- **Die Session-Indikatoren halten sich an abgeschaltete Animationen.** Der
  laufende Kreis war ein SVG-`animateTransform` und drehte sich auch bei
  „Animationen aus" weiter; er kommt jetzt aus `components/motion` (`Spin`) und
  steht in diesem Modus still.

- **Eine Session-Zeile ist mobil 44 px hoch.** Vorher standen die 44-px-Knöpfe
  in einer 40-px-Zeile und wurden beschnitten. Die Höhe kommt aus einem
  abgeleiteten Wert, den Zeile, Virtuoso-Schätzung und die Lade-Skeletons
  gemeinsam lesen.

### Explorer

- **Baumzeilen sind auf Touch 36 px hoch, auf dem Desktop bleiben es 24.**
  Die Höhe wird einmal in `ExplorerTree` gewählt und an die Zeile
  weitergereicht; Zeilen-Renderer, leere Ordner und Arborists `rowHeight`
  lesen denselben Wert. Ein Dichte-Wechsel steht im Baum-Schlüssel, damit der
  Baum einmal neu aufbaut, statt mit halber Höhe zu rechnen.

- **Die Werkzeuge der Baumzeile haben 24 px Trefferfläche.** Chevron (14 px
  Optik mit unsichtbarem Polster), Mention, Bildvorschau und Download waren
  kleiner als die 24 px, die ein Zeiger braucht; die rechten Kanten der
  absoluten Werkzeuge wandern mit, die Zeilenhöhe bleibt 24 px. Dasselbe für
  das Schließen-Kreuz des Datei-Toasts: 18 → **24 px**, das Kreuz bleibt 12 px.

- **Das Dateifenster trägt keine falsche Listenrolle mehr.** Liste und Raster
  hatten `role="listbox"`, obwohl die Einträge Knöpfe sind und selbst sagen,
  was sie sind — und `aria-selected` gab es nie. Die Pfeiltasten liegen
  weiterhin am Dialog-Container; der Test belegt sie unverändert.

- **Die Tab-Leiste und ihr Schließen-Knopf sind mobil 44 px hoch**
  (`max-sm:h-11`, `max-sm:size-11`). Auf dem Desktop bleibt die 36-px-Leiste.

### Composer

- **Die Composer-Leiste zeigt Fokus, und das Textfeld hat einen Namen.** Das
  Textfeld hat `outline: none`; die Leiste reagiert jetzt über einen
  React-Zustand am Wrapper und färbt ihre 1-px-Kante, die Geometrie des
  Gradient-Rings bleibt unberührt. Das Textfeld heißt im Accessibility-Baum,
  was es ist, statt namenlos zu sein.

- **Die Popups des Composers hängen per ARIA am Textfeld.** Das Feld meldet
  `aria-expanded`/`aria-controls`/`aria-activedescendant`, die Verlaufs-,
  Slash- und @-Listen sind Listboxen mit Optionen und `aria-selected`, und der
  Modell-Knopf kündigt seine Listbox an. Nur Attribute — die Pfeiltasten-Logik
  ist unangetastet.

- **Die letzten englischen Beschriftungen des Composers laufen über den
  Katalog.** Acht Schlüssel in `en`/`de`/`zh-CN` für Modell-Banner,
  Verlaufs-Kopf, Steer-/Follow-up-Hinweise und den Modell-Umschalter, damit
  eine übersetzte Oberfläche nicht mitten im Composer auf Englisch umschlägt.

- **Der Modell-Knopf nennt das aktuelle Modell und reserviert seinen Platz.**
  Die 220-px-Ellipse verdeckte den Namen und der Tooltip nannte nur die Aktion;
  jetzt steht dort „<Modell> — Change model", und während die Liste lädt, hält
  ein 32-px-Skeleton die Zeile, statt dass der Picker zu spät erscheint und die
  Leiste verschiebt.

- **Der Modell-Spinner kommt aus `components/motion`.** Der Inline-String
  `spin 0.8s` funktionierte nur, weil eine andere Komponente die Keyframes
  zufällig mitlieferte, und drehte sich auch bei abgeschalteten Animationen
  weiter. `Spin` besitzt die Drehung und steht in diesem Modus still. Im
  selben Zug bekam das Textfeld `role="combobox"`: der Linter hatte das im
  ARIA-Durchgang ergänzte `aria-expanded` an `role="textbox"` als nicht
  unterstützt gemeldet.

### Querschnitt: Farben & Kontraste

- **59 hartkodierte Farben laufen über Theme-Variablen.** Die vier Flächen und
  der Composer hatten fünf Rot-Töne für eine Bedeutung, eigene Amber-, Grün-
  und Blau-Töne neben `--danger`/`--warning`/`--success` und Indigo-Tints als
  `rgba`. Alle Literale — samt ihrer Transparenz-Washes über `color-mix` aus
  dem Token — sind ersetzt. Die Git-Status-Map bekam vier eigene Variablen je
  Theme (`--git-modified/added/deleted/renamed`), weil die alten Hues im
  dunklen Modus lesbar waren und im hellen nicht; `#0891b2` (ungelesen) und
  `#3b82f6` (neu hochgeladen) hatten keine Semantik in der Palette und teilen
  sich jetzt `--accent`.

- **Die Kontraste der Text- und Symbolpaare sind messbar besser.**
  `--text-dim` lag bei 11-px-Text bei **2,83:1** (hell auf `#ffffff`) bzw.
  **3,67:1** (dunkel auf `#151820`); jetzt sind es **4,83:1** und **5,38:1**,
  und die Farbe bleibt als Icon-Farbe dunkler als vorher statt heller. Das alte
  `#4ade80` maß **1,74:1** auf Weiß; das neue `--git-added` im hellen Theme
  (`#1a7f45`) misst **4,75:1** auf dem Panel-Hintergrund `#f8f8f8`. Im
  Dateifenster bleibt der Primärknopf im Hover auf `--accent`, `--accent-hover`
  (2,34:1 mit weißer Schrift) ist nur noch die Kante. `lib/theme-contrast.test.mjs`
  rechnet die Paare beider Theme-Blöcke mit der WCAG-Luminanz nach und wird rot,
  sobald `--text-dim` wieder aufhellt.

- **Auswahl sieht überall gleich aus: Fläche plus 2-px-Akzentkante.** Das galt
  schon für die Sidebar-Zeile, nicht für den Explorer-Baum und den
  Listeneintrag im Dateifenster. Die nicht gewählte Zeile trägt dieselbe Kante
  in transparent, damit beim Auswählen kein Text springt. In der Tab-Leiste
  ersetzt die Kante unten (Tabs stehen nebeneinander) die Inversion
  `data-active:bg-background`; die Fläche bleibt `--bg-selected`, `h-9` bleibt.

- **Drei Geometrie-Tokens statt 32-mal derselben Zahl.** `--radius-control`
  (6 px, Knöpfe/Eingaben/Zeilen), `--radius-panel` (10 px, Menüs/Dialoge/Cards)
  und `--duration-hover` (120 ms) stehen in beiden Theme-Blöcken; alle zwölf
  Längen in `transition`-Strings laufen jetzt über die Dauer, auch die
  `.sidebar-nav-button`-Regel mit 0,3 s. Zahlen, die an eine Größe statt an eine
  Rolle gebunden sind (4 px in 24/28-px-Zeilen, 1 px Haarlinien, 0 buendige
  Kanten, 14/999 für Leiste und Pillen, 160/150 ms für Transform-Animationen),
  bleiben Zahlen; `lib/theme-tokens.test.mjs` prüft die Tokens in beiden Blöcken.

### Dialoge

- **Das große Explorer-Fenster, der Eigenschaften-Dialog und die Bildvorschau
  laufen über `components/ui/dialog`.** Portal, Fokus beim Öffnen, Escape, die
  Fokusfalle und die Fokus-Rückgabe kommen vom Primitiv; `panelRef`,
  `portalTarget` und die eigenen `document`-Listener entfallen. Die
  Geometrien bleiben (960 px/88vh/32 px Rand für die Vorschau, 360 px für die
  Eigenschaften), der Eigenschaften-Dialog liegt als eigenes Portal über dem
  großen Fenster (z 1400/1401). Nur der Zielordner-Dialog ist noch ein eigenes
  Overlay; für ihn hält `onEscapeKeyDown` das Fenster offen, bis er selbst
  geschlossen ist. Der neue Test misst beide Dialoge an Fokus, Escape und
  Rückgabe sowie an beiden Verschachtelungen.

- **Die Bildvorschau bringt einen Portal-Fund mit.** Radix hängt den Inhalt
  erst im zweiten Render ein, deshalb sehen Mount-Effekte, die die Bühne messen
  oder das Rad-Zoom anhängen, `null` — beides hängt jetzt an einem
  Callback-Ref statt an `stageRef`. Die Markierung `data-nested-overlay` ist an
  der Vorschau gestrichen: im großen Fenster schließt Radix nur die oberste
  Ebene (im Test belegt), der Zielordner-Dialog behält seine Markierung.

- Gate: **3116 pass, 3 skip, 0 fail** (3119 Tests in 395 Dateien), Coverage
  4340/5054 Funktionen = 85,9 %, 18 Debt. `bun run typecheck` grün.

### Was im Einzelnen

- **Seitenleiste**: Session-Zeilen als Knopf im Fokusfluss (`role`, `tabIndex`,
  `aria-current`, Enter/Space); Fokusring am Suchfeld;
  Umbenennen/Archivieren/Löschen auf Touch dauerhaft sichtbar; sechs Skeletons
  statt Textzeile beim Laden und „Erneut laden" bei Fehler; Indikatoren halten
  sich an „Animationen aus" (`Spin` statt SMIL); Session-Zeile mobil 44 px
  (Höhe aus einer abgeleiteten Quelle für Zeile, Virtuoso-Schätzung, Skeletons);
  Tab-Leiste mobil 44 px inklusive Schließen-Knopf.
- **Explorer**: Trefferflächen 14/18/20 → 24 px (Chevron visuell 14); Baumzeilen
  mobil 36 px, Desktop 24; falsche `role="listbox"` mit Knopf-Kindern entfernt;
  Eigenschaften-Dialog, großes Explorer-Fenster und Bildvorschau auf das
  Radix-Dialog-Primitiv (Escape, Fokusfalle, Fokus-Rückgabe); dabei ein echter
  Fehler behoben — das Portal hängt den Inhalt erst im zweiten Render ein,
  Bühnenmessung und Rad-Zoom liefen ins Leere.
- **Composer**: Fokusfarbe am Feld und `aria-label`; ARIA für History-, Slash-
  und `@`-Popup (`listbox`/`option`, `aria-selected`, `aria-activedescendant`,
  `aria-controls`, `aria-haspopup`); acht neue i18n-Schlüssel in en/de/zh;
  Modellname im Tooltip und Skeleton für den 32-px-Slot während des Ladens;
  Spinner aus `components/motion` statt `animation:`-String.
- **Farben und Kontraste**: 59 Literale durch Theme-Tokens ersetzt, vier neue
  `--git-*`-Variablen; `--text-dim` 2,83 → 4,83 (hell) und 3,67 → 5,38
  (dunkel), `#4ade80` 1,74 → 4,75; Auswahl überall `--bg-selected` plus
  2-px-Akzentkante, Tab-Leiste nicht mehr invertiert; Geometrie-Tokens
  `--radius-control` 6 px, `--radius-panel` 10 px, `--duration-hover` 120 ms
  für 54 Radien und 57 Hover-Dauern, mit benannten Ausnahmen (14/999,
  4-px-Zeilen, Composer-Radius 8).
- **Sicherungen**: `lib/theme-contrast.test.mjs` (12 Paare × 2 Themes),
  `lib/theme-tokens.test.mjs` (Tokens in beiden Blöcken),
  `components/FileExplorer.dialogs.test.mjs` (Escape, Fokus, Verschachtelung
  zweier Dialoge).

## v0.28.0
Released 2026-11-13.

### Mobile / Composer

- **Das Textfeld ist auf dem Handy das unterste Element des Composers, die
  Leisten stehen darüber.** Der Composer-Wrapper stapelt mobil um
  (`display: flex; flex-direction: column`), der Container des Textfelds bekommt
  `order: 2`, Bash-Label, Kontext-Anzeige und die Leiste mit Anhänger/Modell
  `order: 1` plus `margin-bottom` statt `margin-top`; auf dem Desktop bleibt die
  Reihenfolge, weil der Wrapper dort kein Flex ist. Die `order` hängt am
  Container des Textfelds und nicht an der Leiste darunter — die ist dessen
  einziges Kind und hätte keine Geschwister zum Sortieren. Alle neun
  `focus()`-Aufrufe im Composer übergeben `preventScroll: true`, damit der
  Fokus das Feld nicht selbst in den Blick scrollt. Gemessen auf einem Nothing
  A059P (Android): die Lücke zwischen Feld und Tastatur fiel von **220 px auf
  52 px**.

- **Ein leerer Chat hält den Composer mobil unten, statt ihn zu zentrieren.**
  Der Leerzustand richtet seinen Inhalt mobil nach unten (`justify-content:
  flex-end`), auf dem Desktop bleibt er zentriert. Vorher saß das Feld mittig
  im sichtbaren Bereich und sprang beim Fokus um die halbe Höhe — gemessen
  **485 px → 52 px** auf demselben Gerät.

- Die restlichen 52 px sind gemessene 22,95 CSS-Pixel Innenabstand des
  Composers und kein Tastatur-Artefakt: `innerHeight` und `clientHeight`
  bleiben bei offener Tastatur gleich, nur `visualViewport.height` fällt — die
  Seite folgt dem Viewport, die App muss nichts kompensieren.

### Dialoge & Tastatur

- **Fünf handgebaute Modals laufen über das Dialog-Primitiv und haben damit
  Escape, Fokusfalle und Fokus-Rückgabe.** Betroffen sind der Bestätigungsdialog
  im Projekt-Dashboard (`projects/ConfirmDialog`), `NewProjectDialog`, die
  Rückfrage in `UsersConfig`, das Einstellungen-Fenster und der Löschdialog der
  Skills. Den Escape-Handler, die Fokusfalle, das Portal und den Rückweg des
  Fokus zum auslösenden Element liefert `components/ui/dialog`; beim Schließen
  landet der Fokus wieder auf dem Knopf, der den Dialog geöffnet hat. Vorher
  trugen alle fünf `aria-modal`, aber keiner kannte Escape oder eine Fokusfalle.
  Während einer laufenden Anfrage (`NewProjectDialog`) und während des Löschens
  (Skills) schließt weder Escape noch der Klick daneben. Boxen und Hintergründe
  bleiben unverändert: die Modul-Klassen liegen weiter auf dem Overlay, die
  Inline-Werte am Panel.

- **Das Primitiv `components/ui/dialog` kann jetzt ohne eigene Panel-Klassen
  und mit eigenem Overlay.** Drei Props — `bare`, `overlayClassName`,
  `overlayStyle` — erlauben den Umbau ohne Optik-Änderung. Es merkt sich den
  Auslöser beim Mounten, weil diese Dialoge von außen gesteuert werden und
  keinen `DialogTrigger` haben.

### Chat-Ansicht

- **Meldungen, die der Harness als `display: false` markiert, erscheinen nicht
  mehr im Transkript.** Das sind Kontext-Meldungen — MCP-Mount-Hinweise,
  Tool-Roster-Hinweise —, die bisher als eingeklappte Box in jeder Sitzung
  standen, lang waren und sich wiederholten. Ein Schalter unter Einstellungen →
  „Chat-Transkript" („Versteckte Meldungen anzeigen") holt sie zurück. Die
  Vorliebe hat keinen Serveranteil und liegt deshalb in `localStorage`
  (`omp-show-hidden-messages`) wie `omp-animations`; `/api/settings`
  projiziert sein Schema aus dem gepinnten SDK, ein neuer Pfad dort hätte eine
  fremde Abhängigkeit gepatcht für einen Wert, den der Server nie liest.

### Kalender

- **Die Tagesübersicht ist auf jeder Breite derselbe zentrierte Dialog.** Das
  Bottom-Sheet, das nur unter 640 px griff, ist weg: die Regel
  `.calendar-day-sheet` in `app/globals.css` ist gelöscht, Breite und Kappung
  (`max-width: 420`, `max-height: calc(100dvh - 32px)`) kommen inline. Unter
  640 px stapelt nur noch der Fuß.

### Aufräumarbeiten

- **Fünf Modals, ein Toggle, ein Icon-Satz weniger.** Der gemeinsame Toggle
  `components/ui/toggle.tsx` ersetzt die zwei Kopien in `PluginsConfig` und
  `SkillsConfig` (je 58 Zeilen auf vier Aufrufe zurückgeschnitten). Elf
  handgeschriebene `<svg>`-Blöcke in zehn Komponenten (Branchen-Symbol, Plus,
  Papierkorb, Menü) sind durch die entsprechenden `lucide-react`-Icons ersetzt,
  inklusive der Stelle, die das Icon als `icon:`-Feld durch den Datei-Baum
  reichte. `react-dnd` und `react-dnd-html5-backend` sind raus — beide hatten
  null Importe —, `shadcn` ist von `dependencies` nach `devDependencies`
  gewandert (es ist ein CLI, keine Laufzeit), `bun.lock` entsprechend neu. Die
  letzten zwei ESLint-Fehler (`no-this-alias` in zwei Testdateien, beide durch
  ein `activeElement = this` im DOM-Stub) sind behoben: `bunx eslint
  components/ app/ lib/` meldet **0 Fehler**.
- Gate: **3093 pass, 3 skip, 0 fail** (3096 Tests in 392 Dateien), Coverage
  4336/5054 Funktionen = 85,8 %, 18 Debt. Ein Lauf parallel zu einem Typecheck
  (167 s statt 90 s) zeigte einen Fehlschlag, der sich im nächsten Lauf nicht
  wiederholte.

## v0.27.0
Released 2026-11-13.

- **Eine Plugin-Statuszeile erscheint nicht mehr unter dem Composer.** Ein
  Plugin wie Ponytail setzte per `ui.setStatus(key, text)` eine Zeile unter das
  Eingabefeld — im TUI ist das die Statuszeile unter dem Editor. Im Browser ist
  `ui.setStatus` jetzt ein No-op wie `setFooter`: der UI-Kontext in
  `lib/rpc-manager.ts` antwortet leer, statt einen `setStatus`-Frame zu senden.
  Der Schnitt liegt an der Quelle, weil es im Browser keine Statuszeile gibt, in
  die der Text gehört; ein Frame, den niemand rendert, hielte nur Zustand und
  Komponente am Leben. Entfernt sind `components/ExtensionStatusBar.tsx` samt
  Test, der Client-Zustand `extensionStatuses`, der `setStatus`-Zweig im
  Event-Handler und der Schlüssel in `get_state`. Dialoge, Toasts, `setWidget`
  (über und unter dem Editor), `setTitle` und `set_editor_text` sind unverändert.
  Nicht verifiziert ist das Desktop-Bundle (`src-tauri`): geprüft ist der
  Web-Pfad über die Unit-Tests und den Gate-Lauf, ein eigener Lauf in einer
  Tauri-Hülle fand nicht statt.

## v0.26.0
Released 2026-11-12.

- **Ein Klick auf einen Kalendertag öffnet die Tagesübersicht, überall.** Die
  Monatszelle und die Kopfzelle der Wochen-/Tagesansicht öffnen bei *jedem*
  Klick die Tagesübersicht — auf die Tageszahl, in die leere Fläche und auf
  einen Termin (Chip oder Block im Stundenraster) gleichermaßen. In der
  Übersicht (`DayEventsSheet`) stehen Datum, Zahl der Termine, jeder Termin des
  Tages und ein 48 px hoher Knopf „Termin hinzufügen", der den bestehenden
  Termin-Dialog mit dem Tag vorbelegt (unter 640 px als Bottom-Sheet); den
  Termin wählt erst die Liste, weil ein Chip bei vielen Terminen leicht der
  falsche ist (der alte Klick landete direkt im Dialog). Die alte Regel — Desktop legt direkt an, Handy und
  abgeschnittene Zelle öffnen eine Liste — hing von Fensterbreite und Zellhöhe
  ab und ist weg; Anlegen bleibt über den Knopf der Übersicht, „Neuer Termin"
  in der Kopfzeile und den Stundenklick in Woche/Tag. Die Termine eines Tages
  kommen aus `eventsForDay` (`calendar-model.ts`) statt aus zwei Kopien der
  Filter-und-Sortier-Logik, und die Übersicht gibt den Fokus an die Zelle
  zurück, von der sie geöffnet wurde.

- **Der Titel-Knopf benennt eine Session jetzt auch dann, wenn die erste
  Nachricht nur „hi" war.** Die Titelquelle ist die erste Äußerung mit Signal,
  sonst die Kompaktierungs-Zusammenfassung, sonst die rohe erste Nachricht; die
  Zusammenfassung wird auf 2000 Zeichen gekürzt (eine 15 749 B lange lieferte
  `null`/`"<chat>"`, ihr Kopf einen Titel in ~200 ms). Ein bewusstes „kein
  Titel" zeigt der Knopf neutral statt als roten Fehler, und ein Schreibversuch
  nach einer manuellen Umbenennung meldet 409 statt stumm 200. Markup-Antworten
  (`<chat>`) werden abgelehnt, statt als Session-Name geschrieben zu werden; ein
  abgelehnter Opener bekommt einen zweiten Versuch mit dem Replan-Kontext
  (`buildReplanTitleContext`), der 18 von 19 sonst namenlosen Sessions einen
  Titel gab (gemessen 2026-11-12).

- **Der heutige Tag im Kalender trägt einen Rahmen statt eines drehenden
  Scheins.** Der Conic-Verlauf füllte die ganze Zelle; seine Drehung wanderte
  als Keil unter Tageszahl und Terminen hindurch und las sich als Bewegung der
  Zelle, nicht als Markierung des Tages. Jetzt liegt ein 1-px-Ring aus
  `var(--accent)` auf der Zellkante plus ein weicher Schein nach außen —
  statisch, ohne Animation und ohne `prefers-reduced-motion`-Sonderfall.

## v0.25.0
Released 2026-11-09.

- **Ein Mandant wird von einem eigenen Prozess gehostet — die Grenze ist jetzt
  eine Prozessgrenze, nicht mehr eine Pfadprüfung.** Ein Nicht-Admin-Konto läuft
  in einem `bwrap`-Kind, gestartet über `planSandboxSpawn` mit dem argv aus
  `docs/plans/tenant-isolation.md` §4 plus zwei zusätzlichen `--ro-bind` (das
  `bun`-Binaerprogramm und die `node_modules` des Repos, beide read-only in das
  Gast-Home). Gehostet wird die Session vom SDK selbst im `--mode rpc`, gefahren
  über den SDK-`RpcClient` — kein nachgebauter Frame-Codec. Der Admin und
  identitätslose interne Starts bleiben im Dienstprozess, unverändert.

  Gemessen im Abnahme-Harness (`scripts/verify-tenant-isolation.mjs`) gegen einen
  Scratch-Server: **27 PASS, 0 FAIL, 0 SKIP**; derselbe Lauf auf unverändertem
  `main` ergab 6 PASS / 19 FAIL. Aus der Mandanten-Session heraus: `ls <homeRoot>`
  → `ENOENT`, fremdes Archiv → `ENOENT`, Sitzungsschlüssel → nicht lesbar,
  `ls /proc` → 2 (Host: 43), 0 fremde lesbare Dateien. Aus dem Host heraus:
  `/proc/<worker>/root/home` enthält nur das eigene Konto, der Worker-`environ`
  trägt 7 Schlüssel und keines der Dienstgeheimnisse.

  **Fail-closed, benannt.** Fehlt `bwrap`, ist die User-Namespace aus, fehlt das
  Konto-Home oder ist die Secrets-Datei nicht maskierbar, endet der Request mit
  **503** und `reason` + `detail` + `remediation` im Körper, und es entsteht
  weder Session noch Worker. 503, weil eine fehlende Grenze ein Zustand des
  Hosts ist und kein Serverfehler — dieselbe Antwort, die
  `POST /api/terminal` für dieselbe Ursache gibt. Ein echter Fehlschlag
  (`tenant-worker-spawn-failed`) bleibt bei 500, damit ihn niemand für
  vorübergehend hält.
  Der einzige Ausweg ist `OMP_WEB_ALLOW_UNSANDBOXED_TENANT=1`, der beim Start
  eine laute Zeile auf **stderr** schreibt und `boundary.enforced` auf `false`
  setzt. Gemessen: `--mode fail-closed` 10 PASS / 0 FAIL / 21 N/A (`reason:
  "bwrap-missing"`), `--mode opt-out` 8 PASS / 0 FAIL / 22 N/A, wobei `6c` die
  Wirkung des Ausstiegs positiv belegt (fremdes Konto, fremdes Archiv und
  Sitzungsschlüssel sichtbar).

  **Der Arbeitsplatz des Mandanten ist sein Home, nicht `/tmp`.** `bwrap
  --chdir /home/<name>` allein genügte nicht: die SDK-CLI zieht aus einem
  Startverzeichnis, das dem Home entspricht, per `maybeAutoChdir` nach `/tmp` um
  (`src/cli/startup-cwd.ts:11-42`). Mit `--allow-home` bleibt es beim Home —
  gemessen dreifach im Worker: `readlink /proc/self/cwd`, `/bin/pwd -P` und
  `$PWD` melden alle `/home/<name>`. Abnahmezeile `A11` prüft das dreifach, weil
  `$PWD` allein eine Behauptung der Shell ist.


  **Lebenszyklus.** Träger Start bei der ersten Agent-Anfrage des Kontos, Abräumen
  nach `OMP_WEB_TENANT_WORKER_IDLE_MS` (Vorgabe 300 000; ungültige Werte und
  Werte unter 10 000 fallen auf diese Vorgabe zurück), harte Obergrenze
  `OMP_WEB_TENANT_WORKER_MAX` (Vorgabe 4) mit LRU-Verdrängung.
  `SessionInfo.boundary` meldet `kind`/`enforced`/`pid`.

  Ein Worker kostet rund 265 MiB resident und 364 MiB Spitze (`VmRSS 271524 kB`
  / `VmHWM 372868 kB` aus `/proc/<pid>/status` am inneren `bun`), ~1,1 s Start;
  die Kerne binden vor dem Speicher. Die Grenze wird auf der **Spitze** geplant,
  nicht auf dem Ruhewert: vier Worker sind rund 1,4 GiB, nicht die ~1,0 GiB, die
  der Ruhewert nahelegt.

  **Der Idle-Timer misst Ruhezeit, nicht Alter.** Er wurde einmal beim Anlegen
  gesetzt und beim Feuern gegen das Alter des Prozesses geprüft, während nur die
  Session-Erzeugung ihn zurücksetzte: mit `OMP_WEB_TENANT_WORKER_IDLE_MS=10000`
  und einem `bash`-Aufruf alle ~6 s war der Worker bei t≈19 s weg, und bei der
  Vorgabe von fünf Minuten verlor jeder Chat mit engeren Turns seinen Prozess
  mitten im Gespräch. Jetzt verschiebt jeder Verkehr das Abräumen, und ein
  Worker mit laufendem Turn wird nie abgeräumt.

  **Der Namespace wird gemessen, nicht aus der PID geschlossen.** Die API meldete
  `boundary.enforced: true`, sobald der Spawn eine PID hatte — ein `bwrap`-
  Wrapper früher im `PATH`, der die Nutzlast ohne `--unshare-*` `exec`t, lieferte
  genau so eine PID, und ein ungegrenzter Mandant stand als eingegrenzt im
  Bericht. Jetzt prüft eine Probe nach dem Start die Mount-Namespace des
  Prozessbaums; schlägt sie fehl, wird der Worker beendet und der Request endet
  mit `reason: "boundary-not-enforced"` (Status 500 — ein erneuter Versuch trifft
  denselben Wrapper) samt `detail` und `remediation`. `boundary.enforced: true`
  steht damit nur nach einer bestandenen Messung.

  **Ein toter Worker vergiftete seine Session dauerhaft.** Ein abgeräumter oder
  mit `kill -9` beendeter Worker ließ einen Wrapper zurück, dessen `isAlive()`
  weiter `true` meldete, sodass jeder Request an der geschlossenen Pipe mit
  `500 {"error":"Client not started"}` scheiterte — bis zum Serverneustart
  (gemessen: drei Requests hintereinander). Jetzt fragt `isAlive()` den Worker,
  ein toter Wrapper wird ersetzt, und die Session wird aus ihrem Archiv unter
  derselben Id neu geöffnet; gemessen antwortet der erste Request nach dem
  `kill -9` mit **200**.

  **Der Provider kommt aus dem eigenen `models.yml` des Kontos.** Der erste echte
  Start scheiterte mit `No default model selected`, weil die Provider-Liste
  konstant leer war. Gelesen wird jetzt über `ModelsConfigFile.relocate`, also mit
  dem Parser des SDK.

  **Zugangsdaten: der eigene `apiKey` des Mandanten, Betreiber-Schlüssel nur auf
  ausdrückliche Freigabe.** Ein Provider-Name in einem `models.yml`, das der
  Mandant selbst schreibt, darf nicht allein darüber entscheiden, welcher Wert
  in seine Umgebung kommt — genau das war ausnutzbar: `providers: { brave: … }`
  ohne `apiKey` löste `BRAVE_API_KEY` aus der Geheimnisdatei des Betreibers auf,
  `--setenv` legte ihn in Umgebung und argv des Workers, und die Bash des
  Mandanten holte ihn mit einem `curl` ab. Jetzt gilt: ohne
  `OMP_WEB_TENANT_PROVIDER_GRANT` erreicht **kein** Betreiber-Schlüssel einen
  Mandanten-Worker, unabhängig davon, was der Mandant schreibt; sein eigener
  `apiKey` im eigenen `models.yml` funktioniert weiterhin, weil das SDK ihn aus
  dem Gast-Home liest. `OMP_WEB_TENANT_PROVIDER_GRANT` (kommagetrennte Namen,
  leer/ungesetzt = keine Freigabe) ist der einzige Weg zum Betreiber-Schlüssel;
  ein nicht gelisteter Name löst nichts auf und schreibt eine Zeile auf stderr.
  Preis einer Freigabe, dokumentiert statt verschwiegen: der Wert steht im argv
  des Workers (`/proc/<pid>/cmdline`) und ist dort für die Dauer des
  Worker-Lebens für jeden Prozess der Dienst-UID lesbar.

  **Zwei Defekte, die erst die Messung zeigte.** Das Transcript einer
  In-Process-Mandanten-Session war `0644` — `persistBashOnlySession` schrieb ohne
  `mode`, und das SDK öffnet die `.jsonl` mit `O_CREAT` ohne Modus; jetzt `0600`
  beim Anlegen plus Nachziehen nach jedem `bash`-Lauf. Und der Ausstiegsmodus war
  grün, ohne zu prüfen, ob das Flag überhaupt wirkt; Zeile `6c` misst jetzt das
  Gegenteil der Abnahmezeilen.

  **Zwei Grenzverletzungen, die beim Abschluss des Branches gefunden und
  geschlossen wurden — beide waren ausnutzbar.** Sie stehen hier, weil sie nicht
  im Entwurf standen, sondern im fertigen Code:

  1. *Eine selbst geschriebene Session-Kopfzeile verschaffte jede Datei-Wurzel.*
     Das Archiv eines Kontos liegt in seinem eigenen Home (0700 — aber von seiner
     eigenen Bash beschreibbar). Eine Datei darin, deren zweite Zeile
     `{"type":"session","cwd":"/"}` ist, trug ihren `cwd` ungefiltert in
     `getAllowedFileRoots` (`lib/file-access.ts`), weil der Besitzfilter nur auf
     den Prozess-Baum angewandt wurde, nicht auf das Mandanten-Archiv
     (`lib/session-reader.ts`). Gemessen an einem Scratch-Server: danach
     antwortete `GET /api/files/etc/passwd?type=read` mit **200**, und dieselbe
     Route gab die 44-Byte-Datei `omp-web-session-key` heraus — aus einem Leser
     wurde die Fälschung beliebiger Cookies, auch des Admins. Geschlossen an
     zwei Stellen: das Archiv filtert seine Sessions jetzt mit derselben
     Besitzregel wie der Prozess-Baum, und `getAllowedFileRoots` nimmt einen
     `cwd` für einen Nicht-Admin nur noch als Wurzel, wenn er in seinem Home
     liegt. Abnahmezeile `A12` schreibt den Angriff und prüft, dass er `403`
     bekommt; zwei Regressionstests in `lib/session-reader.test.mjs` decken
     Ursache und Gegenprobe ab.
  2. *Die Session-Kopfzeile nannte den Quellbaum des Betreibers.* Der Server
     öffnet das Transcript mit `SessionManager.open`; ohne `initialCwd` fällt das
     SDK auf `getProjectDir()` zurück — den cwd des Serverprozesses. Gemessen:
     `"cwd":"/home/pi/workspace/omp-web-iso"` in der Kopfzeile einer
     Mandanten-Session, und `/api/sessions` zeigte ihn als `cwd` **und**
     `projectRoot`. Über denselben Wurzel-Pfad wie (1) wurde daraus eine erlaubte
     Datei-Wurzel. Jetzt geht der Konto-Pfad als `initialCwd` mit; die Kopfzeile
     nennt das Home des Mandanten.

  **Nicht verifiziert und nicht behauptet:** nur ein Host (agent-pc, LXC 101,
  bubblewrap 0.12.0) gemessen — ob `unprivileged_userns_clone` auf einem anderen
  Zielhost gesetzt ist, ist offen, und bis dahin ist der Betrieb dort
  fail-closed (keine Mandanten-Session); Landlock ist dort unbelegt (kein
  `/sys/kernel/security`, kein `landlock` in `/proc/self/status`), also keine
  Zusage; es lief **kein echter Modellaufruf** — alle Zeilen sind modellfrei über
  `ensure_session` und `bash`, ein vollständiger Chat durch einen Worker ist
  nicht gemessen; der Mandant kann **seinen eigenen** Provider-Schlüssel lesen
  (der Modellaufruf passiert im selben Prozess wie die Tool-Shell), aber keinen
  fremden — Betreiber-Schlüssel erreichen ihn nur, soweit
  `OMP_WEB_TENANT_PROVIDER_GRANT` sie ausdrücklich freigibt, und eine Freigabe
  ist eine bewusste Entscheidung des Betreibers, kein Nebeneffekt eines
  Provider-Namens; der Admin-Pfad bleibt ungeschützt; nichts davon ist deployt,
  getaggt oder gepusht. Die beiden Grenzverletzungen oben sind auf diesem Host
  belegt — gegen einen Scratch-Server, nicht gegen einen Host ohne
  User-Namespaces und nicht gegen einen zweiten Host. Das Test-Gate ist grün
  (3012 Tests, 0 Fehlschläge, 85,9 % der Funktionen ausgeführt).

- **Der Deploy lässt einen vom Operator abgeschalteten Healthcheck aus.** Das
  Unit-Drop-in zieht den Timer über `Wants=omp-web-healthcheck.timer` bei jedem
  `systemctl start omp-web.service` wieder herein; war er vor dem Deploy
  inaktiv, merkt sich das Skript den Zustand und stoppt ihn nach dem Start
  erneut.

- **Die Bereitschaftsprüfung nach dem Live-Start ist entfallen.** Sie hat nichts
  abgehalten: der Timer feuert 1,4 ms nach `Started`, lange bevor der Loop das
  erste `curl` macht (gemessen 2026-11-08 auf agent-pc), und kostete nur 1,5 s.

- **Der heutige Tag glüht im Kalender.** Die Monatszelle und die Kopfzelle des
  Tages in der Wochen- und Tagesansicht tragen `data-cal-today`; ein
  Conic-Verlauf aus `var(--accent)` dreht über den bereits registrierten
  `--bg-angle` in 9 s und liegt unter allem Inhalt der Zelle.
  `prefers-reduced-motion` bekommt denselben Schein ohne Drehung.
- **Mandanten bekommen ein eigenes Session-Archiv, und die Geheimdateien sind in
  jeder Grenze verdeckt.** Zwei getrennte Änderungen, die zusammen den ersten
  Schritt aus `docs/plans/tenant-isolation.md` umsetzen:

  Das Archiv eines Nicht-Admins liegt jetzt unter seinem eigenen
  Agent-Verzeichnis (`<home>/.omp/agent/sessions`) statt im Prozess-Verzeichnis,
  mit `0700` auf Verzeichnissen und `0600` auf den Transcripts. Gemessen vorher:
  ein fremdes Transcript lag als `0644` da und ließ sich aus einer
  Mandanten-Session vollständig lesen. Der Admin bleibt bewusst beim
  Prozess-Verzeichnis (§9 des Plans).

  **Die Migration des Bestands läuft jetzt beim Serverstart.** Das Modul gab es
  vorher schon, aufgerufen hat es niemand — der Betreiber hätte beim Upgrade auf
  eine Migration gewartet, die nie lief, und der Bestand wäre still liegen
  geblieben. Jetzt ruft `instrumentation.ts` sie beim Start auf; sie ist
  idempotent (ein zweiter Lauf findet nichts mehr, zusätzlich ein Prozess-Guard)
  und läuft damit **einmal pro Serverstart**, nicht bei jedem Request. Pro Konto
  ein Bucket-Umzug mit sha256-Listen vor und nach, kein Überschreiben eines
  vorhandenen Ziels, und ein Bucket mit einer fremden Session bleibt stehen statt
  halb umzuziehen. Geloggt wird eine Zeile pro umgezogenem Bucket (`<bucket> ->
  <konto> (n files)`) plus eine Zusammenfassung (`moved n buckets, n files,
  skipped n`); ohne Bestand bleibt es bei der Zusammenfassung allein.
  `OMP_WEB_TENANT_ARCHIVE_MIGRATION=dry-run` verschiebt nichts, sondern nennt
  die Buckets, die es täte — der Blick vor dem Upgrade. Ein Fehler wird zu einer
  Zeile auf stderr; der Server startet trotzdem, und ein zweiter Versuch kommt
  erst mit dem nächsten Start — innerhalb eines Prozesses läuft sie genau
  einmal.

  Die vier Geheimdateien (Secrets, `omp-web-auth.json`,
  `omp-web-accounts.json`, `omp-web-session-key`) stehen in einer Liste
  (`lib/secret-mask.ts`) und werden in jeder Grenze verdeckt. Zwei Fehler dabei
  behoben: die Masken standen **vor** dem Home-Bind und wurden von jedem
  späteren Mount aufgehoben, und eine Datei unter dem Konto-Home wurde gar nicht
  maskiert. Gemessen in der echten bwrap-Grenze: `/etc/omp-web.env` 269 B auf
  dem Host, 0 B in der Grenze; die drei Dateien unter `/home/pi/.omp/agent` sind
  dort `ENOENT`.

  **In diesem Schritt** nicht enthalten und nicht behauptet: der Worker-Prozess
  pro Mandant (L1). Damals lief der Agent weiter im Serverprozess, und die Pfad-
  und Modusgrenze war keine Prozessgrenze — ein `bash`-Tool konnte alles lesen,
  was dem Dienstbenutzer gehört, außerhalb der verdeckten Dateien. Der erste
  Eintrag oben holt das nach; was dort weiterhin offen ist, steht dort. Nicht
  verifiziert auf einem zweiten Host: nur agent-pc (LXC 101, bubblewrap 0.12.0)
  gemessen.

## v0.24.3
Released 2026-11-08.

- **Der Klartext-Fallback der Syntax-Hervorhebung behält das Umbruchverhalten
  ab dem ersten Render.** Solange der asynchrone Chunk mit dem Highlighter noch
  unterwegs ist, setzt die Fallback-Komponente jetzt `white-space` aus
  `wrapLongLines` (`pre` bzw. `pre-wrap`) und reicht `codeTagProps` samt
  `className` durch — ein `style` des Aufrufers gewinnt. Vorher zeigte der
  Umbruchmodus der Datei-Vorschau überlaufende Zeilen, bis der 609-KB-Chunk
  eintraf. Drei Assertions decken `pre`, `pre-wrap` und den überschreibenden
  Aufrufer ab.

- **Der Deploy-Watchdog steht während des Live-Rebuilds still.** Ein bewusstes
  `systemctl stop omp-web.service` hinterlässt die Unit als `failed`
  (Status 143), und der `failed)`-Zweig von `omp-web-healthcheck` startete sie
  15 s nach Buildbeginn neu; die Build-Sperre der Unit kollidierte mit dem Build
  des Deploys und `Restart=always` wiederholte das — gemessen am 2026-11-07 auf
  agent-pc: 10 Restart-Versuche, rund 82 s Downtime. Jetzt stoppt der Live-Zweig
  zuerst den Timer und schaltet ihn per `EXIT`-Trap auf jedem Pfad wieder scharf;
  `NRestarts` fiel damit von 10 auf 0, und die Downtime ist die Build-Zeit
  (69,3 s gemessen am 2026-11-08). Weil das Unit-Drop-in
  `Wants=omp-web-healthcheck.timer` trägt, zieht jedes `systemctl start` den Timer
  schon vorher wieder herein: eine sofortige Probe kann die frische Instanz noch
  einmal starten (gemessen 2026-11-08: 171 ms, `NRestarts` bleibt 0).

## v0.24.2
Released 2026-11-07.

- **Die Syntax-Hervorhebung lädt erst nach dem ersten Paint.** Der volle
  Prism-Export von `react-syntax-highlighter` registriert beim Modul-Auswerten
  rund 200 Refractor-Grammatiken — auf einer 7,5-MB-Session 102 ms der Boot-Task,
  bezahlt bevor der Session-Fetch überhaupt startet, bei null Code-Blöcken auf
  dem Schirm. Die drei Aufrufstellen teilen sich jetzt eine lazy Komponente. Ein
  Boot-Profil misst Navigation→letzter Antworttext 528,9 → 367,4 ms und
  →gemalt 603,6 → 452,3 ms (−25,1 %), die größte Einzelaufgabe 186 → 60 ms
  (Median aus 3 Läufen, Chromium 149, 2026-11-07); das initiale Skript-Set
  schrumpft um 495.746 B. Der Preis: ein Code-Block zeigt so lange Klartext, bis
  der Chunk da ist — beim ersten Block einer Seite, danach aus dem Cache.

## v0.24.1
Released 2026-11-07.

- **Zugeklappte Zeilen teilen sich einen `Intl.DateTimeFormat`.** Statt pro
  Zeile und Render einen neuen Formatierer zu bauen — in einer gemessenen
  7,5-MB-Session 199 Aufrufe pro Render — nutzt `CollapsibleMessage` eine
  Modulinstanz; ein voller Re-Render des Transkripts fällt dadurch von 13,8 ms
  auf 7,5 ms (Median, 3×10 Klicks, Chromium 149). Folge-Fix zu v0.24.0.

## v0.24.0
Released 2026-11-07.

- **Alte Chat-Ausgaben kosten nur noch eine Zeile im DOM.** Antworten, sichtbare
  Custom-Nachrichten und Befehls-Ausgaben klappen zu einer Zusammenfassungszeile
  zu, sobald drei jüngere Ausgaben folgen oder sie fünf Minuten alt sind; der
  Inhalt wird erst beim Aufklappen gemountet. Das gilt auch für den laufenden
  Turn — die drei neuesten Ausgaben bleiben offen, der streamende Text und
  Nutzernachrichten klappen nie zu. Die Regel steht rein in
  `lib/chat-collapse.ts` und ist getestet.

- **Prozessdetails starten immer zugeklappt.** Ein Turn, der ohne Antwort
  endete (abgebrochen, unterbrochen), öffnete seine Werkzeughistorie bisher von
  selbst — in einer gemessenen 7,5-MB-Session waren acht aufgeklappte Gruppen
  88 % der DOM-Knoten der ersten Ansicht. Jetzt ist jede Gruppe eine Zeile und
  einen Klick entfernt; der laufende Turn bleibt unverändert sichtbar, weil der
  Live-Schwanz ungruppiert rendert.

## v0.23.1

Released 2026-11-06.

- **Jede Wurzel-Session behauptet nicht mehr den SDK-Singleton `Main`.** Jede
  omp-web-Session läuft als Wurzel in *einem* Prozess, und `createAgentSession`
  registriert jede davon unter derselben Id `Main` in der prozess-globalen
  `AgentRegistry` (letzte gewinnt) — Subagent-Ergebnisse und Workpools, die an
  `Main` adressiert waren, konnten so in der Session eines anderen Projekts
  landen. Jetzt bekommt jede Wurzel ihre eigene Id (`agentId: rootAgentId(...)`
  in `lib/rpc-manager.ts`). Übrig bleiben zwei Ränder: die `agent://Main`-Prosa
  des SDK scheitert nun laut („Unknown agent") statt still umzuleiten, und von
  Platte geladene Subagent-Referenzen, deren `parentId` wörtlich `Main` ist,
  verlinken nicht mehr.

## v0.23.0

Released 2026-11-04.

Test-Harness statt Testlauf: ein Kommando beantwortet, ob die Suite grün ist,
ob eine neue Quelldatei ungetestet ist und ob eine Datei neue ungetestete
Funktionen bekommen hat. Am Laufzeitverhalten ändert sich nichts außer den zwei
Fehlern unten — dieser Release ändert Tests, Skripte und Doku.

### Harness

- **`bun run test` ist das Gate.** Suite mit `--parallel=8 --timeout=30000`,
  Coverage und danach die Regeln aus `scripts/test-coverage-gate.mjs`; ein
  Exit-Code, 41,5 s gemessen. `test:fast` lässt die Coverage weg,
  `test:unit|api|ui` sind Ausschnitte, `verify` ist Typecheck plus Gate.
- **378 Testdateien, 2.901 Fälle (2.900 pass, 1 skip, 0 fail).** Vorher 229
  Dateien, 2.005 Fälle in 57 s seriell, mit zwei reihenfolgeabhängigen
  Fehlschlägen — die Prozess-Isolation durch `--parallel` hat sie beseitigt.
  896 neue Fälle in 149 neuen Dateien.
- **Fünf Regeln, keine Allowlist für rote Tests.** R1 Reichweite (jede
  Quelldatei wird von einem Test transitiv importiert), R2 Ratchet (bezahlte
  Debt muss aus der Baseline), R3 Funktionen (`uncovered = FNF − FNH` darf pro
  Datei nicht steigen), R4 kein `.only`, R5 kein stiller Skip ohne Grund.
- **332 Quelldateien im Gate:** 315 erreichbar, 17 dokumentierter Debt
  (`app/layout.tsx`, Service Worker, CLI-/Build-Skripte samt Harness). 4.849
  Funktionen gefunden, 4.174 ausgeführt (86,1 %), 675 offen.
- `node scripts/coverage-functions.mjs --missing <datei> coverage` nennt für
  eine einzelne Datei `found hit uncovered`; `.test-baseline.json` hält
  Reichweite und Zähler, beide Blöcke werden nur kleiner.

### Fehlerbehebungen

- **Skills mit `disable-model-invocation` wurden dem Modell weiter angeboten.**
  `lib/skills-service.ts` und `app/api/skills/route.ts` lasen den Schlüssel in
  Kebab-Schreibweise, `parseFrontmatter` normalisiert ihn aber auf
  `disableModelInvocation` — der Lookup war immer `undefined`. `PATCH`
  duplizierte den Schlüssel zusätzlich, wenn er schon auf `false` stand. Beide
  Pfade lesen jetzt den normalisierten Schlüssel; ein vorhandenes `false` wird
  ersetzt, statt einen zweiten Schlüssel darüber zu setzen.
- **Quick Phrases aus Leerzeichen werden verworfen.** `lib/quick-phrases.ts`
  nahm `"   "` als Phrase an und erzeugte einen Button ohne Funktion;
  maßgeblich ist jetzt `text.trim() !== ""`.

### Messgrenzen

- Bun 1.4.4 schreibt keine `FN:`/`FNDA:`-Sätze; das Ratchet arbeitet mit
  `FNF`/`FNH` pro Datei. Die 675 offenen Funktionen sind überwiegend anonyme
  Inline-JSX-Callbacks in `FileExplorer`, `SessionSidebar`, `AppShell` und
  `ModelsConfig`; die Zahl soll sinken, sie ist nicht „getestet".
- **Die Baseline hält den kleinsten gemessenen Stand.** 9 Callbacks in
  `skills/check`, `skills/update`, `ModelsConfig`, `rpc-manager` und `npx`
  laufen nur, wenn die Testumgebung Provider-Keys im Env hat (Filter- und
  Sort-Callbacks über `process.env`). Auf dem Deploy-Host ohne diese Keys sind
  es 4.174 von 4.849 Funktionen (86,1 %), 675 offen; in einer Entwickler-Shell
  sind es 4.183/666. Die Baseline wird deshalb auf dem nüchternen Host
  gemessen, sonst urteilt dasselbe Repo auf zwei Maschinen verschieden.
- 67 Einzeiler (Rumpf auf der Deklarationszeile) sind per Zeilen-Coverage nicht
  messbar und zählen weder als gedeckt noch als ungedeckt.

### Deploy

- Keine neue Abhängigkeit, keine Migration, keine Konfiguration. Ein Deploy
  bringt nur die zwei Fixes; Harness und Doku liegen nicht im Laufzeitpfad.

## v0.22.5

Released 2026-11-04.

Härtung der öffentlich erreichbaren Oberfläche nach dem Pentest vom 2026-11-04
gegen die deployte v0.22.4 (`public-app-report.md` PA-01…PA-05,
`public-edge-report.md` E-01…E-19, `app-report.md` P-01…P-08). Dieser Release
behebt den Code-Anteil; Kanten-, DNS- und Router-Befunde stehen als
Betreiber-Schritte in `docs/security-vulnerabilities.md`.

### Anmeldung

- **Ein Fehlversuch blockiert den Server nicht mehr.** Die Prüfung lief über
  `crypto.scryptSync` und belegte den einzigen JS-Thread rund 36 ms pro Versuch
  (gemessen: 36,06 ms gegen 0,10 ms für einen unbekannten Namen, der die
  Rechnung vorher gar nicht bezahlte). Sie läuft jetzt über `crypto.scrypt` im
  Threadpool. Die Kosten pro Versuch bleiben; die Blockade des Event-Loops
  entfällt. Der Pentest maß 24 Fehlversuche an der Login-Route und 18 am
  Basic-Pfad, alle ohne `429` — die Drosselung an der Kante bleibt
  Betreiber-Aufgabe.
- **Das `Secure`-Flag folgt nicht mehr dem Client.** Gemessen: ein
  `DELETE /api/web-access/login` mit `X-Forwarded-Proto: http` lieferte
  `set-cookie: omp_session=; …; Max-Age=0; HttpOnly; SameSite=lax` — ohne den
  Header dagegen mit `Secure`. Die Ursache liegt tiefer als der eine
  Lesevorgang: Next baut `req.url` selbst aus diesem Header. Der Cookie-Helper
  liest ihn deshalb nicht mehr; `Secure` folgt dem Transport oder dem neuen
  `OMP_WEB_TRUST_PROXY=1`. **Deploy-Voraussetzung:** auf jedem Host hinter einer
  TLS-Terminierung muss das Flag gesetzt sein, bevor oder mit diesem Code —
  ohne es hängt `Secure` wieder an `req.url`. Die Kante muss zusätzlich
  `proxy_set_header X-Forwarded-Proto $scheme;` setzen.
- **Ein offener Recovery-Code wird nicht mehr ersetzt.** Gemessen: zwei
  `{"action":"request"}` im Abstand von 30 s lieferten zwei verschiedene
  `expiresAt`; der zuerst am Terminal angezeigte Code war damit ungültig.
  Solange ein Code nicht abgelaufen ist (10 Minuten), antwortet die Route jetzt
  `429` mit `Retry-After` bis 600.
- **Gate-Befund:** die Umstellung auf asynchrones scrypt riss in
  `consumeRecoveryCode` ein Zeitfenster auf — nach dem `await` schrieb die
  Funktion den vor dem Warten gelesenen Konfigurationsstand zurück und konnte
  damit einen verbrauchten Code wieder scharf machen oder ein gleichzeitig
  gesetztes Passwort überschreiben. Der Fehlversuch wird jetzt gegen die Datei
  gezählt, wie sie nach dem Warten aussieht, und nur solange sie noch denselben
  Code trägt; `lib/web-auth-store.test.mjs` hält das fest.

### Antwort-Header

- **CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`,
  `Permissions-Policy`** auf allen Antworten, die Next ausliefert; gemessen war
  keiner der fünf vorhanden. `frame-ancestors 'self'` statt `'none'`, weil die
  Datei-Vorschau same-origin rahmt. `script-src` behält `'unsafe-inline'`: das
  Theme-Bootstrap steht inline in `app/layout.tsx`, und ein Nonce bräuchte einen
  Proxy-Header plus `'strict-dynamic'`; beides ist hier nicht ohne Umbau zu
  haben. Der Header bleibt trotzdem die halbe Miete — `frame-ancestors`,
  `base-uri`, `form-action` und `object-src` greifen vollständig. Der
  Lookahead `/((?!api(?:/|$)).*)` lässt die API-Routen ihre eigenen CSPs
  behalten.
- **`/login` und `/recover` sind nicht mehr ein Jahr shared-cachebar**
  (`s-maxage=31536000` → `private, no-store`).
- **`x-powered-by: Next.js` entfällt** (`poweredByHeader: false`).
- **Der Session-Export läuft in einer Sandbox** (`sandbox allow-scripts`,
  ohne `allow-same-origin`): ein aus dem Transkript eingeschleuster Handler
  läuft zwar, kann aber weder Cookies lesen noch die Admin-API mit Credentials
  rufen.

### App-Schicht

- **`/api/home` liefert die Home des Kontos**, nicht die des Prozessbenutzers
  (gemessen: `sulamith1` bekam `/home/pi` statt `/home/pi/accounts/sulamith1`).
- **`SYSTEM.md` und `APPEND_SYSTEM.md` folgen keinem Symlink mehr aus dem
  Projekt** (Restrisiko aus OMP-007): ein Projekt-Treffer zählt nur, wenn sein
  aufgelöstes Ziel innerhalb des Projekt-Roots liegt — dieselbe Regel wie
  `filterLoads`.

### Deploy

- `OMP_WEB_TRUST_PROXY=1` gehört in die Unit (`Environment=`), nicht in die
  Secrets-Datei; es ist kein Secret, sondern die Aussage „vor diesem Port
  terminiert TLS". Auf einem Port ohne TLS-Terminierung gesetzt, verwirft der
  Browser jeden Cookie — der Login ist dann unmöglich (fail closed, sofort
  sichtbar).
- Die Kante muss `X-Forwarded-Proto $scheme` setzen und die fünf Header
  durchsetzen (Snippets in `docs/security-vulnerabilities.md`). HSTS `preload`
  ohne `includeSubDomains` ist für die Preload-Liste wirkungslos; es bleibt bis
  nach dem Wildcard- und Apex-Abbau so.

### Kompatibilität

- `verifyDigest`, `verifyWebPassword` und `consumeRecoveryCode` in
  `bin/web-auth-store.js` geben jetzt Promises zurück. `verifyCredential`,
  `authorizeWebRequest` und `proxy()` sind ebenfalls asynchron geworden;
  `createDigest` bleibt synchron.

## v0.22.4

Released 2026-11-03.

Sicherheitsrelease. Er behebt die Befunde aus dem Audit vom 2026-11-03
(OMP-001 bis OMP-020, Quellstand `15a24ff`) mit einer Ausnahme: OMP-008 war auf
dem geprüften Pfad widerlegt und ist nicht Teil dieser Änderung. OMP-021 war
bereits im Audit verworfen.

### Modell-Proben

- **Die Proberouten sind admin-only.** `POST /api/models-config/discover` und
  `POST /api/models-config/test` nehmen einen Provider aus dem Request-Body,
  holen den Schlüssel aber aus dem prozessweiten `AuthStorage` und schicken
  ihn an die vom Aufrufer gewählte `baseUrl`. Ein Mandant konnte damit die
  Anmeldedaten des Betreibers an einen fremden Host schicken und die Probe
  dort gegen den Schlüssel laufen lassen. Beide Routen antworten einem
  Nicht-Admin jetzt mit 403, bevor der Body gelesen wird.

- **Ein `!`-Wert im Provider-Objekt wird abgelehnt.** Das SDK führt jeden
  `!`-präfixierten Konfigurationswert über `/bin/sh -c` aus
  (`resolve-config-value.ts`); das ist für handgeschriebene `models.yml`
  gedacht, nicht für ein Objekt aus einem HTTP-Body. `commandConfigValuePath`
  prüft jeden String im Provider- und Modellobjekt — nicht nur Kopfzeilen — und
  antwortet mit 400 samt Pfad (`provider.headers.Authorization`).

### Operator-Scope

- **Die Slash-Brücke bindet den Aufrufer, nicht den Sitzungserzeuger.**
  `send(command, callerIdentity)` bekommt die Identität bei **jedem** Dispatch
  aus den Proxy-Headern, nie aus dem Body, und `execute_slash_command` prüft
  daran die schreibenden Verben. `/mcp add|remove|rm` und `/ssh add|remove|rm`
  werden nur abgelehnt, wenn der effektive Scope `user` ist — ohne `--scope`
  gilt `project`, und den darf ein Mandant; ein unparsebarer Scope wird
  fail-closed als `user` behandelt. Immer abgelehnt werden
  `/mcp enable|disable|reauth`,
  `/marketplace add|remove|rm|update|install|uninstall|upgrade` sowie
  `/plugins|/plugin enable|disable`. Ein Mandant bekommt eine Antwort mit
  Grund statt eines Eintrags in `mcp.json`, `ssh.json` oder der Registry; die
  lesenden Verben (`/mcp list`, `/ssh list`, `/marketplace installed`) bleiben.

- **`POST /api/plugins` ist admin-only.** Jede Aktion schreibt den
  prozessweiten Plugin-Baum, und Install importiert die deklarierten
  Extensions im Serverprozess. Der Guard steht vor jeder Aktion; `GET` bleibt
  hinter der Root-Prüfung offen.

- **Der Projekt-Scope von `/api/mcp` bleibt für Mandanten im Projekt.**
  `<cwd>/.omp` als Symlink auf das Agent-Verzeichnis des Betreibers ließ `GET`
  dessen Server anzeigen und `PUT` seine `mcp.json` überschreiben. Ein Mandant
  löst beide Scopes über `resolvedPathInside` auf; was sein erlaubtes
  Verzeichnis verlässt, ist `Access denied` statt eines stillen Fallbacks. Der
  Admin löst Symlinks ohne Containment auf, damit ein dotfile-verwaltetes
  `mcp.json` wieder funktioniert. Die Discovery verwirft weiterhin
  projektgebundene Einträge, deren echter Pfad das Projekt verlässt.

### Projekt-Trust und Loads

- **Trust gilt für das Projekt, nicht für das Unterverzeichnis.** Die
  Entscheidung fällt an `resolveProjectRoot(cwd)` — dem nächsten `.git`/`.omp`
  ab dem Sitzungsverzeichnis aufwärts, bis unter das Home und die
  Temp-Wurzeln. Eine Sitzung in `repo/src` erbt damit die Trust-Entscheidung
  von `repo`; vorher meldete sie `requiresTrust: false` und lud
  `.agents/skills/...` vom Repository-Root.

- **Symlinks werden aufgelöst, bevor geladen wird.** `isInsideProject`
  vergleicht echte Pfade; ein projektgebundenes Load mit Pfad — Regel oder
  Context-Datei —, dessen Link aus dem Projekt zeigt, wird für **jede**
  Identität verworfen, mit einem `info`-Diagnostic („… not loaded: a path
  resolves outside the project through a symlink"), nicht stillschweigend.

- **Die Code-Allowlist ist `userCodeRoots(agentDir)`, nicht das Home.**
  Extensions und Custom Tools eines untrusted Projekts überleben nur, wenn ihr
  echter Pfad unter dem Agent-Verzeichnis, `~/.claude`, `~/.codex` oder dem
  Plugin-Baum liegt und nicht im Projekt selbst. `os.homedir()` enthält die
  Projekte selbst; `../evil.ts` aus `~/work/repo` lief vorher mit.

### Dateizugriff

- **`omp-cwd-*` ist nur eine Wurzel, wenn es ein echtes Verzeichnis im Home
  ist.** Ein Symlink mit diesem Namen machte sein Ziel (`/etc`) zur
  Lesewurzel. Die Prüfung nutzt `lstat` und den realpath gegen das Home; ein
  Link wird übersprungen.

- **Lesen hängt am Descriptor, nicht am Pfad.** `openAuthorizedFile` öffnet den
  bereits aufgelösten Pfad mit `O_RDONLY | O_NONBLOCK | O_NOFOLLOW`, prüft den
  realpath erneut und verlangt, dass `stat` und `fstat` denselben Inode nennen.
  `O_NONBLOCK` ist für reguläre Dateien wirkungslos, verhindert aber, dass ein
  FIFO im Home den Prozess schon beim `open` blockiert, bevor `fstat` ihn
  ablehnen kann (gemessen: ein Read-only-Open eines FIFO kehrte nie zurück).
  Jeder Lesepfad (`read`, Stream, Download, Vorschau, Meta) liest diesen `fd`;
  `PUT` schreibt die Temp-Datei neben das aufgelöste Ziel. Ein Pfad, der
  zwischen Prüfung und Zugriff ausgetauscht wird, liefert keine Bytes mehr.

- **SVG und andere aktive Typen werden als Download ausgeliefert.**
  `?type=read` lieferte ein SVG inline aus, und ein `<script>` darin lief mit
  der Sitzung des Betrachters. SVG, HTML, XHTML und XML kommen jetzt als
  `attachment` mit `Content-Security-Policy: sandbox; default-src 'none'` und
  `nosniff`; Rasterbilder und PDFs bleiben inline.

- **Löschen entfernt den Link, nicht sein Ziel.** `DELETE /api/file-actions`
  nimmt einen Symlink als Link (`unlink`), löst sonst den echten Pfad auf,
  prüft ihn gegen die Schreibwurzeln und die geschützten Bäume und löscht erst
  dann. `PUT` schreibt die Temp-Datei neben das aufgelöste Ziel, damit ein
  Zwischensymlink den Schreibvorgang nicht zurück durch den Link schickt.

### Git und Auth

- **Nur die git-Treiber, die das Repository selbst schreiben kann.**
  `git config --list --name-only --includes` läuft pro Aufruf mit
  `GIT_CONFIG_NOSYSTEM=1` und `GIT_CONFIG_GLOBAL=/dev/null` und liefert damit
  Repo-Config, deren `include.path`/`includeIf`-Dateien und
  `config.worktree`; jeder dort definierte `filter.*.clean/smudge/process` und
  `diff.*.command/textconv` wird neutralisiert. Globale und System-Treiber
  bleiben absichtlich aktiv: ein neutralisierter, global installierter
  git-lfs-Filter meldete jede LFS-Datei als geändert (gemessen). Schlägt die
  Abfrage fehl, wird der git-Aufruf abgelehnt statt ohne Overrides zu laufen.
  **Bekannte Grenze:** die Abfrage startet einen zusätzlichen
  `git config`-Prozess je git-Aufruf und kann bis zum 5-s-Timeout blockieren.

- **Ein gesetztes, leeres `OMP_WEB_ADMINS` heißt: keine Admins.** Bisher fiel
  der leere Wert auf `pi, omp, steimerbyte` zurück. Jetzt entscheidet die
  gesetzte Variable allein, auch leer; nur ihr Fehlen nimmt die Vorgabeliste.
  Ein Host, der die Variable leer setzt, hat damit wirklich niemanden mit
  Adminrechten.

- **Jeder Fehlschlag zahlt eine scrypt-Prüfung.** Unbekannte Namen,
  abgeschaltete Konten, Umgebungspasswörter und ein fehlender Store kehrten
  vorher ohne Hash zurück (gemessen 0,10 ms gegen 36,06 ms bei einem bekannten
  Namen mit falschem Passwort). `payCredentialCost()` prüft gegen einen festen
  Dummy-Digest, sodass die Antwortzeit nicht mehr verrät, ob ein Name
  existiert. **Bekannte Grenze:** damit kostet jede abgelehnte Prüfung etwa
  36 ms CPU, auch auf dem unauthentifizierten Basic-Auth-Pfad, den `proxy.ts`
  bei jeder Anfrage prüft; ein Auth-Rate-Limit hat omp-web weiterhin nicht.
  Der Fix nimmt die Oracle-Antwort, nicht die CPU-Last.

### Ressourcengrenzen

- **Copy und DELETE laufen asynchron und mit Grenzen.** Ein synchroner
  Baumdurchlauf blockierte den gemeinsamen Event-Loop: gemessen am 2026-11-03
  auf dem Arbeitsrechner (12 Kerne, Last 5,19; 20 200 Einträge; 10-ms-Sonde)
  413 ms Wandzeit und 413 ms maximale Loop-Lücke für Copy, 55 ms/55 ms für
  Delete. Über die Route sind es jetzt 1184 ms Wandzeit bei 34,1 ms Lücke für
  Copy (Leerlauf 6 ms) und 61 ms bei 4,3 ms für Delete (Leerlauf 1,4 ms).
  `lib/file-actions-tree.ts` prüft vor dem ersten Schreibzugriff oder Löschen;
  die Grenzen unterscheiden sich: **Copy** 50 000 Einträge, 64 Ebenen, 512 MiB
  und 10 s, **DELETE** 64 Ebenen und 10 s, ohne Eintrags- und Byte-Deckel — ein
  asynchrones `rm` blockiert den Loop nicht, und der Eintragsdeckel ist ein
  Copy-Budget. Eine Ablehnung antwortet 413 bei Copy-Bytes und 422 bei
  Einträgen (nur Copy), Tiefe und Zeit; FIFOs, Sockets und Geräte werden beim
  Copy abgelehnt.

### Request-Budgets

- **Ein Lauf und ein Goal haben ein Budget.** `lib/session-run-budget.ts`
  zählt einen `turn_start` je Modellanfrage. Pro Prompt-Lauf gelten 400
  Anfragen und 45 Minuten; ein Steer teilt den laufenden Lauf, eine
  `/goal`-Fortsetzung startet einen neuen Lauf, aber kein neues Goal-Budget.
  Für die Goal-Lebensdauer läuft ein zweites Budget mit denselben Grenzen, das
  Fortsetzungen nicht zurücksetzen; `/goal resume` startet ein frisches. Der
  Browser bekommt genau eine `prompt_error`-Meldung — „Run stopped after … Send
  a new message to continue." bzw. „Goal paused after … for this goal. Send
  /goal resume to continue with a fresh budget." — und danach denselben
  Abbruchpfad wie der Abort-Knopf.

- **Der Prompt-Body wird auf den gelesenen Bytes begrenzt.**
  `POST /api/agent/[id]` und `POST /api/agent/new` lesen höchstens 30 MiB; ein
  chunked Request ohne `Content-Length` wird beim Überschreiten abgebrochen,
  statt den ganzen Body zu puffern. Die Antwort bleibt die bekannte
  `prompt_rejected`-Form mit 413. **Bekannte Grenze:** der Reader hält die
  Chunks plus den geparsten Blob, also etwa die doppelte Body-Größe im
  Speicher — bei 30 MiB rund 60 MiB pro gleichzeitigem Request.

- **Login und Recovery lesen höchstens 4 KiB.** `POST /api/web-access/login`
  und `POST /api/web-access/recovery` antworten 413, bevor der
  Credential-Store oder ein Recovery-Code angefasst wird. Der 104-MB-Deckel des
  Proxys ist das nicht: er schneidet den Klon still ab.

## v0.22.3

Released 2026-11-02.

### Korrekturen

- **Kalender: das Zeitraster scrollt auf dem Handy bis 24 Uhr.** Auf einem
  schmalen Bildschirm war der Scrollbereich der Wochen- und Tagesansicht
  `hidden`; das Raster endete bei etwa 18 Uhr, und alles darunter war
  unerreichbar. Der Bereich scrollt jetzt senkrecht (`overflow-y: auto`,
  waagerecht weiterhin `hidden`), und die Datumszeile bleibt als
  `position: sticky` stehen. Gemessen in Chromium mit echten Touch-Events
  bei 390×844 und auf einem Pixel 7: eine Wischgeste erreicht das Ende des
  Rasters (24:00), die Seite selbst scrollt nicht.

- **Kalender: das Wochenende ist markiert.** Samstag und Sonntag tragen in
  allen drei Ansichten dieselbe Fläche; im Monat über die beiden Spalten und
  die Kopfzeile, in Woche und Tag über die ganze Tagesspalte.

## v0.22.2

Released 2026-11-02.

### Korrekturen

- **Slash-Befehle erreichen das Modell nicht mehr als Prosa.** Lief ein Turn,
  ging Enter an den Steer-/Follow-Up-Pfad, und dort wurde `/vibe` (oder
  `/goal`, `/fork`) ungeprüft als Prompt mitgeschickt — der Befehl stand danach
  als Nutzernachricht im Transkript, und der Modus blieb aus. Beide Absendewege
  fragen jetzt denselben Handler (`runBuiltinCommand`); ein unbekannter Befehl
  wird als Fehler gemeldet („Unknown command: /…") statt an das Modell zu
  gehen, und der Text bleibt im Eingabefeld.

- **Das Composer-Modell bleibt nach einem Befehl stehen.** Ein Datei-Laden der
  Sitzung setzte die Anzeige auf `context.model` zurück, das nach einem
  Rollenwechsel noch das alte Standardmodell nennt; `/vibe off` zeigte deshalb
  kurz DeepSeek, obwohl die Sitzung mit Qwen lief. Der Live-Wert aus
  `get_state` ist jetzt der einzige Schreiber, und `/vibe` lädt den Zustand
  mit, sodass auch die Kontextanzeige dem laufenden Modell folgt.

## v0.22.1

Released 2026-11-02.

### Korrekturen

- **`/vibe` in einer brandneuen, noch nicht angelegten Sitzung.** Der Befehl
  legte die Sitzung serverseitig an, die Oberfläche blieb aber im Entwurf — die
  Vibe-Leiste war unsichtbar, obwohl der Modus lief. Der Befehl holt die
  Sitzung jetzt in die Ansicht (`loadSession` + `promoteNewSession`), wie
  `/compact` es schon tat. Dasselbe gilt für `/goal`.

- **Vibe-Leiste auf 390 px.** Die Arbeiterzahl wurde zu „0 work…" abgeschnitten,
  weil der statische Hinweis den Platz beanspruchte. Die Zahl behält ihre
  Breite, der Hinweis wird ellipsiert.

- **Verzeichnis-Picker.** Beim Tippen eines Pfads blieb nur das letzte Zeichen
  stehen, weil die Markierung nach jedem Zeichen die ganze Eingabe
  überschrieb. Sie folgt jetzt der Navigation (`currentPath`) und nicht dem
  Tippen.

- **Mobiles Subagenten-Sheet.** Es war um die halbe Breite nach links
  verschoben, weil die `-translate-x-1/2`-Klasse des Dialog-Primitives
  überlebte. Das Sheet überschreibt beide Transforms und sitzt über die volle
  Breite unten.

- **Composer-Modell nach einem Rollenwechsel und Neuladen.** Die Anzeige fiel
  auf `models.default` aus der Sitzungsdatei zurück, obwohl die Sitzung längst
  mit dem Rollenmodell lief. Sie übernimmt jetzt das Live-Modell aus
  `get_state` — außer während eines laufenden Wechsels.

## v0.22.0

Released 2026-11-02.

Der Abschnitt stand bis hierher unter `Unreleased`; er steht jetzt hier, weil
dieser Release ihn schneidet.

### Vibe im Browser, und Delegationen, die ankommen

**`/vibe` ist in omp eine TUI-Taste — im Browser ist es jetzt ein Befehl.**
Der Eintrag in `src/slash-commands/builtin-modes.ts` trägt ausschließlich ein
`handleTui`, und der ACP-Verteiler führt nur Befehle mit einem Text-Handler aus
und antwortet für alles andere `false`. Ein `/vibe`, das der Browser als
Chattext schickte, käme also als Prosa beim Modell an. omp-web schickt es
darum als Befehl — `{ "type": "vibe", "args": … }` auf dem bestehenden
`POST /api/agent/[id]`, `case "vibe"` in `lib/rpc-manager.ts` — und
`lib/vibe-mode.ts` spielt den Übergang auf der **öffentlichen** Sitzungs-API
des SDK nach: Eigentümer-Scope bilden und `activateScope`, `previousTools` aus
`getEnabledToolNames()` merken, `["read"]` als Grundgerüst plus `todo`, wenn die
Sitzung dieses Werkzeug hat, `activateVibeTools`, dann
`setVibeModeState({ enabled: true })` und ein `mode_change`-Eintrag mit den
alten Werkzeugen — der beim Wiederherstellen entfällt, weil die Datei ihn schon
hat. Läuft beim Eintreten gerade ein Zug, bekommt er einen Steuerungskontext,
damit er den geschrumpften Werkzeugsatz kennt statt ihn weiter zu benutzen. Die
Arbeiter-Registry ist die des SDK: sie schreibt ihre Lebenszyklus-Einträge
(`customType: "vibe-session-lifecycle"`) in dieselbe Sitzungsdatei, die auch das
TUI schreibt.

Der Befehl steht in der Palette, weil `BROWSER_NATIVE_SLASH_COMMANDS` in
`lib/rpc-manager.ts` ihn neben `fork` und `goal` führt, `getAvailableSlashCommands`
ihn zur gefundenen Liste hinzufügt und das vorhandene `get_commands` ihn
ausliefert — die Client-Liste in `components/ChatInput.tsx` führt ihn
zusätzlich, damit er schon vor der ersten Antwort des Servers angeboten wird.
Damit landet ein getipptes `/vibe` beim Handler und nicht beim Modell.

Verlassen läuft über `runModeExitTeardown`: ein laufender Zug wird abgebrochen,
dann beendet `VibeSessionRegistry.global().killAll` die Arbeiter-Sitzungen und
schreibt dabei selbst den Ausstieg in die Sitzungsdatei — `#persistModeExit`
legt die Grabsteine der Arbeiter **und** `mode_change` mit `none` in einem
einzigen `appendEntriesAtomically`-Block ab. Der Browser muss diesen Eintrag
deshalb nicht selbst schreiben und schreibt ihn auch nicht: ein zweites `none`
wäre ein doppelter Eintrag in jeder Datei. Der frühe Ausstieg von `killAll` bei
null Arbeitern liest den Zweig und schreibt nichts, wenn dort schon `none`
steht — auch so entsteht kein zweiter Eintrag. Danach stellt
`deactivateVibeTools` die gemerkten Werkzeuge wieder her, und der Vibe-Zustand
wird gelöscht. Die Arbeiter sterben mit dem Modus, weil niemand sie sonst
beendet. Der Abbruch steht dabei **vor** dem Töten und nicht danach — er
unterdrückt das Abarbeiten der Warteschlange, und ein dort wartender
Steuerungstext hätte den Zug auf dem noch lebenden Vibe-Werkzeugsatz neu
gestartet.

Beim Öffnen einer Sitzung wird der Modus über den **aktiven Zweig** bestimmt,
nicht über die letzte `mode_change`-Zeile der Datei: `buildSessionContext`
läuft den Pfad bis zum aktuellen Blatt entlang und meldet `mode`/`modeData`
vom letzten Eintrag darauf. Das ist wichtig, weil der Browser `navigate_tree`
anbietet — eine Sitzung kann auf einem Zweig stehen, auf dem der Vibe-Modus aus
ist, während ein späterer Geschwisterzweig ihn eingeschaltet hat, und ein
flacher Scan von hinten würde ihn dort wiederbeleben. `restore()` nimmt daher
den zweigaufgelösten Kontext, ruft `rehydrate` auf und stellt den Modus ohne
einen zweiten Eintrag wieder her — die Datei sagt bereits, in welchem Modus die
Sitzung war; den flachen Blick auf die Datei behält es nur als Rückfall für
einen Manager, der keinen Kontext bauen kann. Ein `/vibe` während dieses
Wiederherstellens wartet darauf, statt auf einem halbfertigen Zustand zu
arbeiten.

Zwei `/vibe` gleichzeitig — ein Doppelklick, ein zweiter Tab, ein `/vibe` mit
Eingabe während des ersten Eintretens — laufen nicht beide los: das Eintreten
hängt hinter einem einzigen laufenden Versprechen (wie `#vibeModeEntry` im TUI),
damit der zweite Aufruf nicht den bereits geschrumpften Werkzeugsatz als
„vorher" merkt; sonst würde der Ausstieg den Modus wiederherstellen statt ihn zu
beenden. Die Plan-/Goal-Sperre gilt nur fürs **Eintreten**: `/vibe off` kommt
immer heraus, weil im TUI die Prüfung auf den laufenden Modus vor der auf die
Konflikte kommt, und ein Modus, aus dem man nicht herauskommt, wäre schlimmer
als einer, in den man nicht hineinkommt.

Solange der Modus an ist, zeigt der Chat über dem Eingabefeld eine VIBE-Leiste
mit der Zahl der laufenden Arbeiter, und die Werkzeug-Voreinstellung ist
gesperrt (`vibeEnabled` in `components/ChatInput.tsx`). Ein Wechsel der
Voreinstellung würde mit `set_tools` den vollen Satz zurück über `read` und die
Vibe-Werkzeuge legen; der Modus liefe dann mit einem Werkzeugsatz, den der
Ausstieg nicht mehr zurücknehmen kann, weil die gemerkten Werkzeuge nicht mehr
beschreiben, was läuft. Die Zahl wird nicht eigens abgefragt: `get_state` trägt
`vibe: { enabled, workers } | null` neben `goal`, sodass ein Neuladen der Seite
den Modus so vorfindet wie jeden anderen Sitzungszustand. `/vibe <prompt>`
tritt zuerst ein und schickt die Eingabe danach, damit sie schon unter dem
reduzierten Satz läuft wie der nächste Zug.

Die fünf Vibe-Werkzeuge — `vibe_spawn`, `vibe_send`, `vibe_wait`, `vibe_kill`,
`vibe_list` — bekommen in `components/MessageView.tsx` eine eigene Karte statt
der allgemeinen JSON-Karte: ihre Ergebnisse tragen in `details.screens` den
Zustand jedes Arbeiters, also Kennung, `fast` oder `good`, `running`/`starting`/
`idle`/`dead`, Züge, Warteschlange und die erste Zeile der letzten Aktivität.
In der Rohdarstellung müsste man heraussuchen, welcher Arbeiter steht; die
Zustandsfarben sind Theme-Variablen, damit sie dem importierten Theme folgen.

**Hintergrund-Delegationen gehen nicht mehr verloren.** `task` und die
Vibe-Arbeiter kehren sofort zurück und liefern ihr Ergebnis Minuten später als
Folgezug ab. Solange diese Lieferung aussteht, ist die Sitzung **nicht**
untätig — der Browser schloss seinen SSE-Strom aber, sobald der Server „idle"
meldete, und das Ergebnis landete in einem Strom, den niemand mehr las. Es
erschien nie. `AgentSessionWrapper.isRunning()` in `lib/rpc-manager.ts` zählt
jetzt den eigenen `AsyncJobManager` der Sitzung: `getRunningJobs()` **und**
`hasPendingDeliveries()`, und meldet beim Eintreffen von `onJobSettled` neu.
`GET /api/agent/[id]` meldet den Wert als `running` — „diese Sitzung schuldet
noch Arbeit", nicht „es gibt einen Wrapper". Das ist die ganze Korrektur:
`checkServerIdle` in `hooks/useAgentSession.ts` prüft nach, statt zu schließen,
solange `running` gilt, und schließt den Strom erst, wenn es nicht mehr gilt.
Der Folgezug kommt auf diesem Strom, ein Schließen beim ersten Ende der
Modellantwort verwirft ihn. Beim Neuladen der Seite verbindet derselbe Hook den
Strom für **jeden** laufenden Zustand (`if (agentState?.running)`) statt nur für
einen laufenden Zug oder eine Subagenten-Karte — sonst ginge ein Ergebnis
verloren, das genau während des Neuladens eintrifft. Der Manager wird
pro Sitzung angelegt (`sdk.ts:2326`), und genau das macht die Zählung exakt: sie
kann die Aufträge einer Nachbarsitzung nicht mitzählen, ein Eigentümerfilter
wäre hier eine zweite, ungenauere Regel.

**Verschachtelte Subagenten brauchen den Wurzel-Bus.** Ein Subagent kann selbst
Subagenten starten, und das SDK schickt deren Lebenszyklus- und Fortschritts-
Frames über den **wurzelgebundenen** `subagentEventBus`: `createAgentSession`
legt ihn an (`sdk.ts:1786-1787`), der Executor veröffentlicht jeden Frame auf
dem Sitzungs-Bus *und* auf diesem (`emitSubagentFrame` in
`utils/event-bus.ts`), und oms eigener RPC-Modus hängt seinen Beobachter
dort ein (`rpc-mode.ts:1507`). omp-web hatte seine `RpcSubagentRegistry` an den
sitzungslokalen `eventBus` gebunden — ein Enkel erreichte den Browser nie: er
lief, sein Elternteil wartete auf ihn, und das Panel zeigte nichts.
`startRpcSession` baut den Wrapper jetzt mit `subagentEventBus ?? eventBus`, und
Enkel stehen in der Liste und antworten auf `get_subagents` /
`get_subagent_messages` unter ihrer eigenen Id. Der Rückfall ist kein zweiter
Pfad: eine Sitzung ohne Wurzel-Bus verhält sich wie vorher. Die Momentaufnahme
trägt `parentToolCallId`, aber **keine Tiefe**, und das Protokoll kann
Verschachtelung nicht ausdrücken; das Panel gruppiert deshalb nur die Zeilen,
die sich einen Eltern-Werkzeugaufruf teilen (`groupSubagentRows` aus
`lib/subagent-groups.ts`), und erfindet keinen Baum — für eine Baumansicht
müsste das Snapshot-Feld erst kommen.

**Exklusiv mit dem Goal-Modus, und ein pausiertes Goal zählt mit.** `/goal`
wird abgelehnt, solange Vibe an ist (`case "goal"`), und `/vibe on` wird
abgelehnt, solange ein Goal läuft **oder pausiert** ist: `planOrGoalConflict`
prüft `goalState.enabled || goalState.goal.status === "paused"`, weil ein
pausiertes Goal `enabled: false` meldet und die Sitzung trotzdem besitzt — die
TUI verwendet dasselbe Paar `goalModeEnabled || goalModePaused`
(`interactive-mode.ts:3661-3684`). Ein abgeschlossenes oder verworfenes Goal
blockiert nicht. Der Plan-Modus blockiert ebenfalls, aber der Browser hat
keinen Befehl dafür: `/plan` fehlt in `BROWSER_NATIVE_SLASH_COMMANDS`, der
Einstieg läuft über den Sitzungsmodus im SDK (`acp-agent.ts` hängt den
Plan-Proposal-Handler ein), und `lib/rpc-manager.ts` stellt einen gespeicherten
`plan`-Modus nur wieder her und räumt ihn beim Genehmigen ab. Der reduzierte
Vibe-Werkzeugsatz erreicht diesen Weg nicht, die Sperre gilt also vorerst nur
in eine Richtung.

**Das Eintreten ist ein eigenes Zeitfenster.** Der Werkzeugsatz wird
asynchron neu gebaut, und das SDK reiht jede Werkzeug-Mutation FIFO ein
(`runToolRegistryMutation` in `session-tools.ts:836-848`). Ein `set_tools`, das
*während* des Eintretens ankommt, würde eine `enabled`-Prüfung passieren, die
noch falsch ist, und danach landen — und den vollen Satz über den reduzierten
legen; der Modus liefe dann mit einem Werkzeugsatz, den sein Ausstieg nicht
zurücknehmen kann. `VibeModeController.isPending()` ist deshalb vom ersten
Moment vor dem `activateVibeTools`-Await bis zu dessen Ende wahr, und die Sperre
greift auf `enabled || isPending()`. Dasselbe Versprechen ordnet die Befehle:
`handleCommand` wartet auf `#entry`, bevor es überhaupt parst, damit ein
`/vibe off` während eines langsamen Eintretens gegen den fertigen Zustand
antwortet und nicht gegen den, den es aufheben sollte.

**Ein `vibe_status`-Frame geht über den Sitzungs-Eventstrom**, wie
`goal_status`: `onStatus` im Konstruktor des Controllers sendet ihn, damit ein
im Leerlauf stehender Browser-Tab einen Moduswechsel aus einem anderen Tab
mitbekommt statt eine Leiste zu behalten, die der Sitzung widerspricht.

**Statistik im Browser statt als eigener Server.** Der `/stats`-Befehl des CLI
startet einen eigenen HTTP-Server und öffnet einen Browser; omp-web tut beides
nicht. `@oh-my-pi/omp-stats` ist eine Bibliothek (Daten in `~/.omp/stats.db`,
Aggregation und Rollups), und `lib/stats.ts` liefert eine zwischengespeicherte
Nutzlast daraus — `startServer()` wird nie gerufen, `closeDb()` nie, denn das
Handle ist geteilt und langlebig. `GET /api/stats` ist **nur für Admins**
(`requireAdmin()`), weil diese Datenbank prozessglobal ist und die Sitzungen
aller Konten zusammenfasst: einem Tenant ausgeliefert wäre das die Arbeit des
Betreibers. Die Spannen sind `STATS_RANGES` (`1h`, `24h`, `7d`, `30d`, `90d`,
`all`, Vorgabe `24h`); eine unbekannte Spanne — auch `?range=` — antwortet mit
400 und nennt die erlaubten. `@oh-my-pi/omp-stats` ist **keine direkte
Abhängigkeit**, und das ist ein bewusstes Risiko: es wird über
`@oh-my-pi/pi-coding-agent` aufgelöst, dieselbe Hausgewohnheit wie bei
`@oh-my-pi/pi-catalog`. Ein Upstream-Sprung, der es fallen lässt, macht
`lib/stats.ts` zur Import-Panne im Betrieb; die ehrliche Reparatur wäre ein
direkter Eintrag in `package.json` — hinzugefügt wurde in diesem Änderungssatz
nichts. Die Synchronisierung ist anfragegetrieben und läuft
im Hintergrund — dieselbe Regel wie beim Projekte-Board: Single-Flight pro
Spanne auf `globalThis`, ein TTL und ein `get()`, das nie auf IO wartet. Ein
erster Aufruf darf `stats: null, syncing: true` antworten; eine gescheiterte
Synchronisierung behält die letzten guten Zahlen und vermerkt `error` — ein
Fehler ist eine Antwort, kein leeres Dashboard. `?refresh=1` stößt die
Synchronisierung vor dem Lesen an, die Nutzlast meldet dann bereits `syncing`.
Ein erzwungener Refresh startet eine Synchronisierung — außer der Cache ist
jünger als `STATS_MIN_REFRESH_MS` (5 s). Der TTL entscheidet nur, ob ein
*nicht* erzwungenes Lesen eine braucht. Die Untergrenze ist eine
Ratenbegrenzung, keine TTL-Sperre — deshalb darf eine erzwungene Antwort
`syncing: true` melden, während der Cache noch frisch ist, und deshalb
synchronisiert ein festgehaltener Aktualisieren-Knopf alle 5 s statt die
Datenbank abzulaufen. Die Seite ist
`components/StatsView.tsx` + `hooks/useStats.ts` unter `?view=stats`, über
`lib/initial-navigation.ts` gemerkt; ihr Knopf sitzt im Aktionsstapel der
Seitenleiste **direkt über Settings** (gerendert von `sidebarContent` in
`components/AppShell.tsx`, nicht von `SessionSidebar.tsx`) und wird einem
Nicht-Admin über das vorhandene `isAdmin` aus `/api/whoami` gar nicht erst
angeboten. Diagramme sind Inline-SVG mit den Theme-Variablen — keine
Diagramm-Abhängigkeit, kein Iframe und auch kein Iframe-Rückfall. Die
Abfrageregel ist eine Regel, in `hooks/useStats.ts` und nach dem Vorbild von
`lib/project-size-poll.ts`: 2 s Abstand, 120 s Fenster, Ende sobald der Server
`syncing: false` meldet. **Nicht abgedeckt** sind die Trace-, Frustrations- und
Gain-Ansichten des CLI-Dashboards: sie bräuchten eigene Endpunkte, und
gerendert werden nur Übersicht, Zeitreihe, Modelle, Projekte/Ordner und
Werkzeuge.

**Subagenten auf schmalen Bildschirmen.** Die Momentaufnahmen der Subagenten
werden nach Id zusammengeführt und überlebten damit einen Sitzungswechsel. Dass
das heute nicht auffällt, liegt an `components/AppShell.tsx`: es erhöht in
seinen Wechselpfaden `sessionKey` (Sitzung wählen, Fork, neue Sitzung,
Arbeitsverzeichnis ändern, Löschen, Wiederherstellen), `ChatWindow` wird also
neu eingehängt und kommt mit frischem Zustand hoch. Das Zurücksetzen in
`hooks/useAgentSession.ts` ist deshalb eine **Absicherung, keine Reparatur**: die
Zusicherung liegt am Hook, damit ein späterer Umbau, der nicht mehr neu
einhängt, nicht die Arbeiter von Sitzung A in Sitzung B zeigt. Auffallen würde
das nicht leise, sondern als Fehler: das Panel fragt `get_subagent_messages`,
`resolveSessionFile` wirft *Unknown subagent or session file unavailable*, und
`POST /api/agent/[id]` übersetzt jeden Befehlsfehler in HTTP 500 — die einzige
404 dieser Route ist „Session not found".

Lebendig ist an der Absicherung der Fall, der kein Wechsel ist: eine neue
Sitzung, deren `null`-Id durch die erste echte ersetzt wird, bleibt derselbe
Bereich und darf ein gerade eingetretenes `/vibe` nicht wegwischen. Auf einem
schmalen Bildschirm ist das Panel keine dritte Spalte mehr — dafür ist kein
Platz —, sondern eine Schaltfläche über dem Chat, die die Arbeiterzahl nennt und
das Panel als Blatt öffnet. Vorher war eine laufende Delegation dort unsichtbar.

Betroffen sind `lib/vibe-mode.ts` (neu, mit `lib/vibe-mode.test.mjs`),
`lib/rpc-manager.ts` (mit `lib/rpc-manager.test.mjs`), `lib/omp-types.ts`,
`app/api/agent/[id]/route.ts` (der `running`-Wert), `hooks/useAgentSession.ts`,
`components/ChatWindow.tsx` (VIBE-Leiste, mit
`components/VibeBar.test.mjs`), `components/ChatInput.tsx` (Palette, gesperrte
Voreinstellung), `components/MessageView.tsx`, `components/AppShell.tsx`,
`components/SubagentPanel.tsx` (Umschalter, Zurücksetzen),
`lib/subagent-groups.ts` (neu: `isSubagentActive`, `groupSubagentRows`),
`app/globals.css`, `lib/i18n/messages/{en,de,zh-CN}.ts` — und für die Statistik
`lib/stats.ts` (neu), `app/api/stats/route.ts` (neu, admin-only),
`components/StatsView.tsx` (neu), `hooks/useStats.ts` (neu),
`lib/initial-navigation.ts` und `components/AppShell.tsx` (Knopf im
Aktionsstapel). Am SDK ändert sich nichts.

**Nicht geprüft.** Dieser Änderungssatz ist in keinem Browser und auf keinem
Telefon durchgeklickt worden. Das betrifft jeden der Punkte: Eintreten und
Verlassen über die Palette, die VIBE-Leiste samt gesperrter Voreinstellung, den
Umschalter für die Subagenten, das Erscheinen von Enkeln im Panel und die
Frage, ob ein Delegationsergebnis nach dem Ende des Zuges noch ankommt — auch
nach einem Neuladen der Seite. Die Absätze oben beschreiben, was der Code tun
soll, nicht was beobachtet wurde. Nicht nachgestellt ist auch ein Neustart des
Servers mit einer Sitzung im Vibe-Modus; dass sie ihren Werkzeugsatz
wiederfindet, folgt aus dem zweigaufgelösten `mode`-Wert, gemessen ist es nicht.
**Gegen eine echte Statistik-Datenbank wurde nichts gemessen**: weder die
Antwortzeiten der Synchronisierung noch die Zahlen der Diagramme stammen aus
einem Lauf — und wie breit der Umschalter auf einem Gerät tatsächlich sitzt,
ist ebenfalls nicht gemessen: dafür bräuchte es ein Telefon oder einen
Geräteviewport, und beides war nicht im Spiel.

### Features

**Der Kalender.** Eine eigene Ansicht in omp-web, erreichbar über den Knopf
neben dem Projekt-Dashboard in der Seitenleiste und über `?view=calendar`.
Monats-, Wochen- und Tagesansicht; Termine lassen sich per Klick anlegen,
per Ziehen verschieben, bearbeiten und löschen. Das Löschen fragt vorher nach,
weil es sich nicht zurücknehmen lässt und der Agent vom gelöschten Termin
nichts erfährt: eine Rückfrage kostet einen Klick, ein Versehen kostet den
Termin.

Die Rückfrage steht jetzt **im Dialog selbst**, und sie kostet **zwei Klicks**:
der erste schaltet den Dialog in den Bestätigungszustand, der zweite löscht.
Sie nennt den Termin — „Kunde Meier“ wirklich löschen? —, weil bei vielen
Terminen sonst keiner zu erkennen ist. Vorher stand hier ein natives Fenster
(`window.confirm`), und das hat in der Desktop-App gar nicht gefragt: das
Webview (`wry` 0.55.1) führt `runJavaScriptConfirmPanel` nicht aus, und Apple
dokumentiert für genau diese Lücke, dass sich die WebView verhält, als hätte
der Nutzer abgebrochen. Das Löschen fand dort also nie statt — ohne jede
sichtbare Rückmeldung, der Knopf tat schlicht nichts. Im Browser blockierte
das Fenster außerdem den Seitenthrend, bis der Nutzer antwortet.

Fehler beim Speichern und beim Löschen stehen jetzt **im** Dialog und nicht
mehr in der Meldungsleiste unter der Kalender-Kopfzeile: die Leiste liegt
hinter dem offenen Dialog und war unsichtbar, genau dann, wenn der Nutzer den
Fehler gebraucht hätte. Die Meldungsleiste bleibt für den Erfolgsfall — dort
ist der Dialog zu.

Ein neuer Termin aus einem freien Stundenraster bekommt eine Stunde als
Ende, nicht dieselbe Uhrzeit wie der Beginn — ein Termin, dessen Ende gleich
seinem Beginn wäre, wäre ungültig, und der Nutzer hätte an der freien
Stunde nichts falsch gemacht.

Der Kalender ist deutsch, und das ist mehr als eine Übersetzung: Die Woche
beginnt am Montag, die Kalenderwoche wird nach ISO 8601 gezählt (KW), die neun
bundesweiten Feiertage stehen in der Kopfzeile (Karfreitag, Ostermontag,
Christi Himmelfahrt und Pfingstmontag über die Gauss-Formel für das
Osterdatum berechnet), und das Datum erscheint als `14.03.2026`. Bundesländer-
spezifische Feiertage fehlen — ohne eine Bundesland-Auswahl kann der Kalender
sie nicht zutreffend anzeigen, und ein falscher Feiertag ist schlimmer als
ein fehlender.

Der Kalender ist in *jeder* Oberflächensprache deutsch. Seine Texte
kommen aus dem deutschen Sprachpaket, nicht aus der eingestellten Sprache:
deutsche Monats- und Wochentagsnamen, die ISO-Woche, die deutschen
Feiertagsnamen, das deutsche Datumsformat. Eine Oberfläche, in der der Kalender
„Oktober 2026" und „Tag der Deutschen Einheit" zeigt, aber die Knöpfe „Month"
und „Week" trägt, ist halb übersetzt — und einen englischen Kalender mit
deutschen Feiertagen gibt es nicht. Die `calendar.*`-Schlüssel stehen darum
ausschließlich im deutschen Paket; `lib/i18n/locale-parity.test.mjs` hält das
fest.

**Termine farblich markieren.** Ein Termin kann eine Farbe tragen: fünf
Presets (Akzent, Erfolg, Warnung, Gefahr, Violett) oder ein frei
gewählter Hex-Code über den Knopf „Benutzerdefiniert". Die Presets sind
Theme-Variablen und folgen dem importierten Theme — eine im Quelltext
festgeschriebene Farbe bliebe dort die alte. Violett ist dabei die eine
Ausnahme: die Titanium-Palette hat kein Violett, und `applyOmpPalette` kennt
nur Akzent, Erfolg, Fehler und Warnung. Im importierten Theme folgen die
vier übrigen Presets dem Theme, das Violett bleibt bei der Anwendung; der
Kommentar in `app/globals.css` sagt das ausdrücklich, damit die
Asymmetrie nicht als Versehen gelesen wird. Der eigene Hex-Code wird
wörtlich gespeichert, weil eine Farbe, die der Nutzer gewählt hat, seine
Wahl behalten soll, wenn das Theme wechselt — und nur in einer Schreibweise,
klein und sechs Stellen, damit dieselbe Farbe nicht als zwei Termine in der
Datei steht.

Die deutschen Namen der fünf Presets stehen dabei nicht im Sprachpaket,
sondern in `lib/calendar.ts` neben den Monats- und Wochentagsnamen: es ist
ein festes Vokabular des Kalenders, und Client und Server müssen dieselben
fünf Wörter nennen.

Der Hintergrund eines Termins ist die Terminfarbe, mit der Fläche des Themes
gemischt, und der Text bleibt in der Theme-Farbe. So bleibt ein Termin auch
mit `#ffffff` lesbar — und der Kontrast hängt am Theme, nicht an der Wahl
des Nutzers.

**Datum und Uhrzeit im 24-Stunden-Format.** Der Dialog hat eigene
Textfelder für Datum und Uhrzeit: die Uhrzeit als `15:00`, das Datum als
`14.03.2026`. Gemessen in Chromium mit englischem Browser-Locale zeigt ein
natives `<input type="time">` den Wert `15:00` als `03:00 PM` und ein
natives `<input type="date">` den Wert `2026-10-26` als `10/26/2026` — ein
`lang="de"` am Element ändert daran nichts. Der gespeicherte Wert war dabei
die ganze Zeit richtig; falsch war allein die Anzeige. Die nativen Felder
wurden deshalb ersetzt, nicht umformatiert: ihr Format folgt dem Browser,
nicht der Seite. Die Felder sind uncontrolled, damit „15:3" getippt und
danach „0" nachgetippt werden kann — die Normalisierung sitzt an der Grenze
zum Kalenderformat.

**Import aus einer `.ics`-Datei.** In der Kalender-Kopfzeile steht ein Knopf
„ICS importieren", der eine `.ics`-Datei annimmt. Der Import läuft in zwei
Schritten: die Datei wird gelesen und ausgewertet, und das Ergebnis erscheint
als Vorschau — es wird **nichts** geschrieben. Erst ein Klick auf
„Importieren" legt die Termine an. Zwei Schritte, weil ein Import sich nicht
zurücknehmen lässt: die Vorschau macht den Fehler sichtbar, **bevor**
geschrieben wird, und nicht danach.

Die Vorschau sagt, was importiert würde: die Zahl der Termine, die
**übersprungenen** Termine mit ihrem Grund, die **Warnungen**, die Zahl der
nicht ausgewerteten Wiederholungsregeln und die **Angaben, die nicht übernommen
wurden** — Erinnerungen, Teilnehmer, Kategorien, Organisatoren, Webadressen,
Statusangaben, Durchsichtigkeitsangaben, Zeitzonen und die übrigen Bestandteile
der Datei. Die Vorschau listet dabei nur die Formate auf, die wirklich
vorkommen; eine Liste voller Nullen wäre Rauschen. Eine Datei über 2 MB wird
schon im Browser abgewiesen — sie erzeugt gar keinen Request.

Ein Import kann teilweise gelingen: ein Termin ohne Startdatum oder ohne
brauchbares Ende fällt heraus, und die Datei nennt ihn mit seinem Grund — ein
unbrauchbarer Termin bricht den Import nicht ab. Die Grenzen des Formats
stehen dabei offen in der Vorschau. Eine Regel ohne Ende (kein `COUNT`, kein
`UNTIL`) wird nicht endlos expandiert, sondern liefert nur den ersten Termin
und steht als Meldung im Bericht. `BYSETPOS`, `BYYEARDAY` und andere Teile
der Regel, die der Kalender nicht kennt, werden nicht ausgewertet und ebenso
gemeldet.

Ein Duplikat erkennt der Import auf **zwei** Wegen, und die beiden Wege
unterscheiden sich. **Innerhalb der Datei** entscheidet die UID: zwei
Termine mit derselben UID sind derselbe Termin — der erste gewinnt, der
spätere fällt weg, samt aller seiner Wiederholungen. **Gegenüber dem
bereits vorhandenen Kalender** hilft nur der Inhalt, denn die UID wird nicht
gespeichert: dort entscheiden Titel, Beginn und Ende — für jeden Termin im
Kalender, ob er selbst angelegt oder importiert wurde.

Die Termine liegen in `omp-web-calendar.json` im Agent-Verzeichnis des Kontos:
eine Datei pro Konto, atomar geschrieben, `0o600`. Das ist dieselbe Form wie
bei den Quick Phrases und der Projekt-Registry.

**Der Agent liest und schreibt denselben Kalender.** Zwei neue Werkzeuge,
`calendar_read` und `calendar_write`, sind nativ angemeldet — im selben
`customTools`-Feld wie `present_files`. Nativ, weil der Kalender dem *Konto*
gehört und nicht dem Projekt: eine Datei unter `.omp/extensions` hinge am
Vertrauen in das Projekt, der Kalender an der Identität, die die Sitzung
geöffnet hat. Die Identität wandert deshalb mit der Sitzung
(`RpcSessionStartOptions.identity`), und die Werkzeuge sind daran gebunden —
ohne diese Bindung würde der Agent eines Mandanten den Kalender des
Betreibers lesen und schreiben.

`calendar_write` kann anlegen, ändern, verschieben und löschen. Ein Verschieben
ist ein Ändern von Beginn und Ende; dafür gibt es keinen zweiten Endpunkt.
Die Länge eines Termins bleibt dabei erhalten — wer einen zweistündigen Termin
verschiebt, bekommt keinen einstündigen. Jetzt reicht dafür ein einziger
Wert: ein `update` mit nur einem neuen Beginn berechnet das Ende aus der
bestehenden Dauer, und umgekehrt. Vorher scheiterte der Aufruf immer, sobald
der neue Beginn nach dem alten Ende lag. Auch der Ganztag-Flag folgt jetzt
der Schreibweise — beim Ändern wie beim Anlegen —, sodass der Wechsel zwischen
Ganztag und Uhrzeit keinen ausdrücklichen Flag mehr braucht.

Der Vertrag der Werkzeuge ist englisch, das Ergebnis deutsch: die Beschreibung
liest das Modell, das Ergebnis liest der Nutzer im Chatverlauf. Dasselbe
Muster wie beim anderen nativen Werkzeug `present_files`.

Jede Antwort von `calendar_read` beginnt mit dem heutigen Datum, seinem
Wochentag und den Grenzen der laufenden und der nächsten **Kalenderwoche**
(Montag bis Sonntag). Der Wochentag ist dabei der eigentliche Gewinn: Das
Harness schreibt in die erste User-Nachricht nur `Today: <YYYY-MM-DD>`, ohne
Wochentag, also musste der Agent den Wochentag selbst rechnen — und genau
das war der Anlass für die `bash date`-Aufrufe. Der Anker liefert die zweite,
müllfreie Quelle; er kommt aus dem Kalender, weil das Kalenderformat keine
Zeitzone kennt.

„Kalenderwoche" statt „Woche" ist kein Wortklang, sondern eine gemessene
Fehlerklasse: In der Nach-Messung las ein Agent die Ankerzeile „Nächste
Woche", rief ein zwei Wochen breites Fenster ab und bezeichnete in seiner
Antwort die falsche der beiden Linien als „die nächste Woche". „Kalenderwoche"
ist im Deutschen der etablierte Begriff für die ISO-Woche — die Anwendung
schreibt selbst „KW 11" in die Kopfzeile —, und „diese Woche" meint im
Gespräch die laufende. Der Anker sagt deshalb beide Male „Kalenderwoche".
Fragt der Nutzer nach einer Woche, fragt der Agent genau den Bereich ab, den
der Anker nennt — eine Woche, kein breiteres Fenster — und antwortet mit
demselben Bereich.

Der Anker präzisiert relative Angaben, er löst die Frage „welche Woche meinst
du" nicht: Die Baseline lief sonntags um 23:55, die Nach-Messung montags, und
Prompt 2 („Was steht diese Woche bei mir im Kalender?") war nur deshalb falsch,
weil „diese Woche" an einem Sonntagabend mehrdeutig ist. Ein Kontrolllauf mit
dem alten Vertrag am selben Montag lieferte dieselbe richtige Antwort.

Der Zeitraumfilter prüft Überschneidung, nicht den Beginn: ein Termin, der
nur teilweise im Zeitraum liegt, wird mitgeliefert. Ein Filter nach dem
Beginn würde einen Termin verdecken, der noch läuft.

Die Fehlermeldungen sagen, was zu tun ist: ein unbrauchbares Datum nennt das
erwartete Format und verlangt ein konkretes Datum statt „nächste Woche", eine
fehlende Kennung verweist auf `calendar_read`, ein fehlender Titel sagt, dass
ein Titel gebraucht wird. Gekürzte Felder werden gemeldet — ein Titel über 300
Zeichen und eine Notiz oder ein Ort über 4000 Zeichen werden gekürzt, und
das Ergebnis sagt es dem Nutzer, damit er es nicht am Text bemerkt. Und das
Löschen wird als endgültig gemeldet: es gibt keinen Papierkorb und kein
Rückgängig.

`calendar_write` kann auch die Farbe setzen (`color`): einen Preset-Namen
(`accent`, `success`, `warning`, `danger`, `violet`) oder einen Hex-Code.
Geprüft wird mit derselben Funktion wie in den Routen — was die Route
ablehnt, muss auch das Werkzeug ablehnen.

Zwei Fehler in der Werkzeugausgabe sind dabei aufgefallen und behoben: die
Löschmeldung formatierte einen Termin mit Uhrzeit wie ein reines Datum
(`am 06T15:00.11.2026`), und die Ausgabe eines Termins über Mitternacht
verlor dessen Enddatum (`26.10.2026, 22:00–02:00 Uhr`). Beides steht jetzt
richtig im Ergebnis.

**Der Werkzeug-Vertrag, gemessen.** Elf natürliche deutsche Aufgaben, sieben
aus der Baseline plus vier neue, die genau die geänderten Pfade treffen:
11/11 Agenten nutzten die Kalenderwerkzeuge, 10/11 kamen zu einem korrekten
Ergebnis, 0 erfundene Behauptungen, 0 vom Werkzeug abgelehnte Aufrufe in
beiden Läufen. Die `bash date`-Aufrufe zur Datumsermittlung gingen von 4 auf
1 zurück; wochentagsbereinigt (Kontrolllauf mit dem alten Vertrag am selben
Tag: 2) bleibt es 2 auf 1.

Am Werkzeug selbst gemessen, je eigenes Temp-HOME, alt gegen neu: ein
`update` mit nur `start` nach vorn scheiterte vorher mit „Das Ende liegt vor
dem Beginn." und rechnet jetzt die Dauer fort; nach hinten war er sogar
stillschweigend falsch (3-Tage-Termin) und ist es nicht mehr; der Wechsel
Ganztag ↔ Uhrzeit scheiterte vorher und gelingt jetzt; ein Ende gleich dem
Beginn bekommt jetzt eine eigene Meldung (das Ende muss *nach* dem Beginn
liegen), weil der alte Satz sachlich falsch war; und die Löschmeldung nennt
bei einem Termin mit Uhrzeit jetzt `am 06.11.2026, 15:00 Uhr` statt
`am 06T15:00.11.2026.`.

Die Oberfläche hängt an einem SSE-Strom (`GET /api/calendar/events`). Legt der
Agent einen Termin an, steht er im Kalender im Browser, ohne dass die Seite
neu geladen werden muss. Ohne diesen Strom stünde im Chat „Ich habe einen
Termin angelegt", während der Kalender leer bliebe. Der Strom schickt benannte
Ereignisse (`event: calendar_changed`), und der Browser hört mit
`addEventListener("calendar_changed", …)` darauf: eine SSE-Nachricht ohne
`event:`-Zeile käme als Standard-Ereignis `message` an und der Listener
feuerte nie — die Live-Aktualisierung fände dann stillschweigend nicht statt.

**Drei Mängel der Kalender-Oberfläche.** Die Uhrzeit im Termin-Dialog hing
daran, wo der Termin angelegt wurde: ein Klick auf ein Zeitfenster im
Tagesraster lieferte eine Uhrzeit mit, ein Klick auf einen Tag in der
Monatsansicht nicht — und der Dialog blendete die Zeitfelder dann aus und
speicherte einen Ganztagestermin. Die Felder sind jetzt immer da; bei einem
Ganztagestermin sind sie gesperrt statt versteckt, und ein neuer Termin aus
der Monatsansicht ist 09:00 bis 10:00. Ein Ende vor dem Beginn wird im Dialog
gemeldet, statt als „konnte nicht gespeichert werden" vom Server
zurückzukommen.

Die Monats- und die Wochenansicht waren auf einem Handy breiter als das
Display (672 bzw. 896 Pixel Raster auf 390 Pixel Bildschirm): man sah Montag
bis Donnerstag und musste für Sonntag seitlich scrollen. Unter 640 Pixeln
entfällt die Mindestbreite, und die sieben Spalten teilen sich die
Panelbreite.

Ein Tag mit mehr Terminen, als in eine Monatszelle passen, ist jetzt
auswählbar: ein Klick auf die Tagesfläche öffnet eine scrollbare Terminliste,
und erst aus der Liste kommt der Termin-Dialog. Das gilt für einen Tag mit
Terminen auf dem Handy (dort trifft der Finger keinen 50 Pixel breiten Chip)
und auf dem Desktop dann, wenn die Zelle Termine verschluckt und „N weitere"
dasteht. Sonst legt der Klick auf die Fläche wie bisher direkt einen Termin
an — auch auf einem leeren Tag in der schmalen Ansicht.

**Deutsch als Oberflächensprache.** `lib/i18n/messages/de.ts` ist ein
vollständiges Sprachpaket: es trägt alle 690 Schlüssel des englischen Katalogs
in derselben Reihenfolge und dazu 53 eigene `calendar.*`-Schlüssel, insgesamt
743. Ein deutscher Browser bekommt Deutsch, ohne dass etwas eingestellt werden
muss.

### Updates

**The update check compared this fork against the upstream package.** It asked
`registry.npmjs.org` for the version of `omp-web` and read the latest release
from `ddallabenetta/omp-web`. Both are the *upstream* distribution: the npm
package name belongs to the upstream line and the publish workflow is disabled
in this repository (`docs/release.md`), so the npm `latest` was a version of a
build nobody here ships. The comparison was therefore against a foreign version
line — and against a much lower one: the npm `latest` read 0,5,1 on 2026-10-23,
while this fork's `package.json` says 0,12,0. The result was that
`updateAvailable` was permanently `false` and the indicator rendered nothing.

The worse half was the other direction. `commandForManager()` built
`npm install --global omp-web@latest` (and the `bun add` variant of it), and
`installOmpWebUpdate()` ran that command through `execFile` from
`POST /api/updates`. The plan's `canInstall` was `true` whenever the foreign
package happened to be newer, so the one button in the update panel would have
replaced the running server with the upstream build over the top of it.

The check now reads exactly one source — the latest release of **this**
repository, `https://api.github.com/repos/steimerbyte/omp-web/releases/latest` —
and the npm registry is not consulted at all. Every release link that leaves
the server points at `steimerbyte/omp-web`: a payload whose `html_url` names
another repository has that link replaced rather than forwarded, so an upstream
link cannot travel to the browser through the panel.

There is no automatic install any more, because there is nothing to install:
this distribution ships no artifact a route could install. `install.canInstall`
is permanently `false` and `install.reason` names the reason (`manual`,
`disabled`, `current-version-unknown`). `POST /api/updates` stays admin-only and
answers 409 with the status, whose release link points at this repository; `GET`
stays open. The indicator renders nothing while `updateAvailable` is false, as
before, and when a release *is* newer it now shows the release notes and the
link to the release instead of a command that would have installed a different
build.

`lib/omp-updates.test.mjs` pins this: the status check asks this repository's
release API and nothing else, a foreign npm package with a higher version
yields neither `canInstall: true` nor a foreign release URL, and the module
names neither the upstream repository nor the npm registry.

**`present_files` trug zwölf Dateien, jetzt achtundvierzig — und was es nicht
zeigt, sagt es.** Der Deckel stand als `MAX_PRESENT_ITEMS` in
`lib/present-files.ts`, und gerissen ist er im Normalfall: ein Satz
Screenshots, ein Bericht mit seinen Diagrammen, ein Bündel Testartefakte. Was
darüber lag, fiel ohne ein Wort aus dem Aufruf; `normalizePresentItems()`
verwarf genauso stillschweigend jeden Eintrag, der kein Objekt mit einem
String-Pfad war, dazu leere Pfade und Duplikate.

Jetzt bricht der Aufruf nicht mehr ab, wenn ein Eintrag nicht taugt. Was nicht
zur Karte wird, kommt mit einem Grund zurück — `invalid`, `empty`, `duplicate`,
`overflow`, `missing` —, und der Ergebnistext nennt es beim Namen, neben den
Karten, die es gibt:

    Not shown (2): {"path":42} (not a path), docs/gone.png (missing or unreadable)

Ein Aufruf mit gültigen und ungültigen Pfaden liefert die gültigen. Nur wenn
gar nichts gezeigt werden kann, scheitert er weiterhin laut und nennt dabei
jeden Eintrag. Ein einzelner Pfad oder ein einzelnes Objekt gilt als Aufruf mit
einer Datei statt als leerer Aufruf, weil das Argument über die
`xd://`-Brücke ungeprüft ankommt. Eine Datei über
`MAX_PRESENT_SNIFFABLE_BYTES` behält ihre Karte und bekommt keinen Auszug —
abgelehnt wird sie nicht, die Karte ist der Zweck.

Der Deckel steht an einer Stelle, und `lib/present-files.test.mjs` pinnt die 48
als Zahl: eine spätere Änderung ist damit eine Entscheidung und keine stille
Korrektur.

### Settings

- Draw the navigation entries that are inactive without a project in the
  panel's own muted tone. They were the palest thing in the window at 0.36,
  paler than every other disabled control of the same panel — the switches
  and the reload hint sit at 0.55, the primary button at 0.5 — so it could
  not be told whether an entry was disabled or merely set in a thin weight.
  The contrast against the panel rises from 1.62:1 to 2.16:1 in the light
  theme and from 1.98:1 to 3.05:1 in the dark one.

- Draw the navigation labels at weight 600. At weight 500 the stem of the
  monospace glyphs is narrower than a pixel, the browser spreads it over two
  and mixes it into a lighter grey, so a label was painted in a colour other
  than the one it asked for — measured rgb(141,141,141) instead of
  rgb(108,108,108) — and the last letter of a word read like a different
  one ("Themes" like "Themed"). Nothing was cut off: the label is as wide as
  its text at every width. At weight 600 the stem is a full pixel and the
  label reaches its own colour exactly.

## v0.21.0

Released 2026-10-31.

Die drei Abschnitte standen bis hierher unter `Unreleased`; sie stehen jetzt
hier, weil dieser Release sie schneidet. Der Rest von `Unreleased` bleibt
unverändert stehen, wie in `v0.13.0`, `v0.14.0` und `v0.20.0`.

### Shell-Isolation

**Das Terminal ist fail-closed, und die Umgebung ist eine Allow-Liste.** Vorher
war die Sandbox nur der glückliche Pfad: fehlendes `bwrap`, abgeschaltete
User-Namespaces, ein cwd außerhalb des Homes und ein fehlendes Home öffneten
alle eine **unconfined** Shell, und die Env-Kopie lag innerhalb des
`if (plan.ok)`-Zweigs, sodass `OMP_WEB_PASSWORD` nur auf dem sandboxed Zweig
verschwand. Gemessen standen `BRAVE_API_KEY`, `OPENROUTER_API_KEY` und
`OMP_WEB_PASSWORD` in jeder Mandanten-Shell. Jetzt antwortet
`POST /api/terminal` mit **503**, `reason` und `remediation`, wenn keine Sandbox
gebaut werden kann; es startet kein Prozess. Ein **Admin** läuft bewusst
unconfined (`sandboxed: false`, wie bisher) — eine Entscheidung, kein Versehen,
und seine Umgebung ist dieselbe Allow-Liste.

Die Umgebung kommt aus `TERMINAL_ENV_ALLOWLIST` hinter `--clearenv`
(`PATH`, `LANG`, `LC_ALL`, `LC_CTYPE`, `HOME`, `USER`, `LOGNAME`), auf beiden
Zweigen. Das ist die Umgebung, die der Spawn übergibt, nicht die endgültige: die
interaktive Shell startet über `script(1)` und liest `/etc/profile`, sodass
`/etc/profile.d/*` ergänzt — in einer Mandanten-Shell gemessen (`VSSCRIPT_PATH`,
`VIRTUAL_ENV_DISABLE_PROMPT`, `XDG_DATA_DIRS`). Diese Dateien gehören root und
sind in der Sandbox nur lesbar; ein Dienstgeheimnis kann auf diesem Weg nicht
auftauchen, weil es gar nicht in der Prozessumgebung steht.
Weil `/etc` für eine benutzbare Shell gebunden sein muss, werden die
eigenen Geheimnisdateien des Dienstes darin mit einer leeren Datei maskiert — ein
`/dev/null`-Bind scheitert an `MS_NODEV`, gemessen. Windows bekommt keine
Mandanten-Shell mehr (`unsupported-platform`), statt sie unconfined zu öffnen. Ein `delete env.X` ist weg: gemessen entfernt es den Wert nicht aus
`/proc/self/environ` und nicht aus einem Kind ohne eigene env-Map. Neu im argv:
`--ro-bind /run/systemd/resolve`, weil `/etc/resolv.conf` dorthin zeigt und
Namensauflösung in der Sandbox sonst tot ist (kein `npm install` möglich);
`home-missing` und `admin-home` als eigene Absagegründe, damit ein fehlendes
Konto-Home nicht als bwrap-Fehler erscheint und `/` nie gebunden wird.

**Dienstgeheimnisse stehen nicht mehr in der Prozessumgebung.** `OMP_WEB_PASSWORD`
(und jeder Provider-Key) kommt aus `OMP_WEB_SECRETS_FILE` (Vorgabe
`/etc/omp-web.env`) und liegt in einem Modulwert. Die Unit darf dafür weder
`Environment=` noch `EnvironmentFile=` benutzen — beide vererben den Wert an
jeden Kindprozess, und genau das war der Fund. Der Start loggt die Namen der
Geheimnisse, die er noch geerbt findet. Der mtime-Cache der Anmeldung bleibt
unverändert: die Umgebung ändert nur den Passwortwert, nie `OMP_WEB_AUTH_FILE`.

**`git` führt keinen Code eines Mandanten mehr aus — bis auf Includes.** Jeder
`git`-Aufruf trägt `GIT_ISOLATION_ARGS` (`core.hooksPath=/dev/null`,
`core.fsmonitor=false`, `diff.external=`, `--no-optional-locks`), die
abgeschalteten Treiber aus der Repo-Config (`filter.*.clean/smudge/process`,
`diff.*.textconv/command`) und eine Umgebung ohne Geheimnisse; die beiden Diffs
laufen mit `--no-textconv`. Gemessen bekam ein `core.fsmonitor`-Hook vorher
`BRAVE_API_KEY`, `OMP_WEB_PASSWORD` und `OPENROUTER_API_KEY`, und `git status`
führte den selbst definierten `clean`-Filter des Repos aus. Offen bleibt ein
Treiber, den das Repo über `include.path` in eine andere Datei auslagert — diese
Lösung liest nur die `.git/config`.

**Der Agent-`bash` hat jetzt eine Grenze — mehr gibt das SDK nicht her.**
`lib/session-shell-guard.ts` registriert pro Sitzung einen `tool_call`-Haken
(`CreateAgentSessionOptions.extensions`, in 18.14.0 pro Sitzung gebunden und an
Subagenten vererbt): `bash` wird abgelehnt, wenn die Sitzungswurzel außerhalb
des Kontohomes und der ausdrücklich vergebenen Wurzeln liegt. Das ist die ganze
Grenze, gemessen: das Parameterschema des `bash`-Werkzeugs ist in 18.14.0
`{command, timeout}`, es gibt keinen Arbeitsverzeichnis-Parameter im Aufruf, also
entscheidet der Haken einmal pro Aufruf gegen `ctx.cwd` — ein `cd /` im
Kommandotext sieht er nicht, und die Shell läuft weiter als Dienstbenutzer. Ein
SDK-Spawn-Haken (`BashToolOptions` hat einen, die Sitzung bekommt ihn nicht) oder
ein OS-Benutzer pro Konto wäre nötig; beides gibt es hier nicht.

### Behoben

**Ein Projekt konnte Code von außerhalb laden.** Der Codefilter für nicht
vertraute Projekte war eine Ausschlussregel: alles, was nicht unter dem
Projekt-Root lag, blieb geladen. Ein Projekt kann aber auf einen Pfad
*außerhalb* zeigen, und genau das passierte — eine `.omp/config.yml` mit
`extensions: [/tmp/outside-evil2/ext.ts]` lud dieses Modul, während der
Vertrauensdialog nichts zu fragen hatte, weil die Datei selbst nicht als
vertrauenswürdigende Ressource zählte. Jetzt entscheiden die Wurzeln, die omp
für dieses Konto ohnehin durchsucht: Agent-Verzeichnis und Prozess-Home. Eine
Erweiterung, die der Betreiber unter `/opt/foo.ts` eingetragen hat, lädt in
einem nicht vertrauten Projekt nicht mehr und ist nach einem Vertrauensklick
wieder da — ein Pfad unter den eigenen Wurzeln ist seine Entscheidung, ein
Pfad außerhalb des Projekts ist eine Zahl des Projekts.

`.omp/config.yml`, `.omp/settings.json` und `.claude/settings.json` lösen den
Dialog jetzt selbst aus, weil ihre Schlüssel bestimmen, was omp importiert; ein
Projekt, das nur eine Modell- oder Denkstufen-Einstellung mitbringt, wird
einmal gefragt. Ein nicht vertrautes Projekt lädt außerdem nichts mehr aus
seinem Inneren: keine Regeln, kein `AGENTS.md`, keine Prompt-Templates oder
Slash-Commands, kein eigenes `SYSTEM.md`/`APPEND_SYSTEM.md`. Vorher galten sie
als reine Daten und luden immer — sie sind aber Anweisungen an das Modell, und
wer ein Repository nur öffnet, hat sie nicht geschrieben.

**Ein Mandant erbte den Autorenbestand des Betreibers.** omp liest
`getAgentDir()` und `os.homedir()` aus dem Prozesszustand; jede
Mandantensitzung trug damit die `AGENTS.md`, `RULES.md`, `SYSTEM.md`,
`APPEND_SYSTEM.md`, Prompt-Templates und Slash-Commands des Betreibers. Die
Last-Policy (`lib/load-policy.ts`, ein `resolveSessionLoads` für Sitzung und
Panel) nimmt einer Mandantensitzung genau diese Lasten und lässt, was eine
Sitzung zum Arbeiten braucht: den Provider-Katalog, die Skills, die der
Betreiber installiert hat (die v0.20.0-Entscheidung), seine installierten
Erweiterungen und Werkzeuge, die eigenen Regeln und Prompts unter
`$HOME/.omp/agent` und den Inhalt eines Projekts, das kein Vertrauen verlangt.

MCP ist für einen Mandanten aus, nicht nur für ein nicht vertrautes Projekt:
`enableMCP` ist der einzige Hebel, und ein MCP-Server des Betreibers ist ein
Prozess mit den Rechten dieses Hosts; eine MCP-Verwaltung pro Konto gibt es
nicht. `memory.backend` steht auf `off` und `autolearn.enabled` auf `false`,
festgenagelt über `Settings.overlay` im Speicher, nie geschrieben:
`getMemoryRoot(agentDir, cwd)` und `getManagedSkillsDir()` zeigen auf das
Agent-Verzeichnis des Prozesses, ein Mandant läse sonst den Speicher des
Betreibers und legte seine Skills in dessen Bestand. Speicher für Mandanten
braucht eine Naht im SDK — die Lücke steht in `docs/project-trust.md` statt
einer Umleitung.

Weggelassenes bleibt sichtbar: je Liste eine `info`-Diagnose mit Anzahl, die
`GET /api/skills` mitliefert und der Sitzungsstart mit dem Präfix
`[load-policy]` protokolliert. Ein `/reload` weitet die Liste nicht — Regeln,
Context-Dateien und Prompt-Templates sind beim Anlegen fest, und die
Slash-Commands, die eine Aktualisierung neu aus den Prozesswurzeln liest,
laufen über `subscribeCommandMetadataChanged` und `setSlashCommands` erneut
durch denselben Filter.

**Ein Mandant schaltete hostweite Einstellungen.** `PATCH /api/settings`
prüfte nur, ob überhaupt ein Konto angemeldet ist. `autolearn.enabled` schaltet
`manage_skill` frei, das in den Prozess-Store schreibt, `memory.backend` lässt
eine Sitzung den Speicher des Betreibers lesen, `skills.*` und `commands.*`
verschieben die Discovery — Wirkung für den ganzen Host, geschrieben aus einem
Konto. Diese Schlüssel verlangen jetzt `requireAdmin` und antworten sonst 403;
`GET` markiert dieselben Felder mit `writable: false`, damit die Oberfläche den
Schalter sperrt, statt einen Schreibvorgang anzubieten, den der Server ablehnt.
Theme und Anzeige bleiben pro Konto und offen.

### Behoben: der Link auf dem Handy landete wieder am Login

Auf dem Telefon den Link öffnen, anmelden, den Tab schließen, später wieder
auf die Seite — statt der letzten Sitzung kam die Anmeldeseite. Das waren
**zwei** unabhängige Ursachen, die dieselbe Seite zeigen. Beide sind gemessen
und beide sind behoben.

**1. `SameSite=strict` hielt den Cookie auf dem Link zurück.** „Den Link im
Browser öffnen" heißt: eine Navigation, die in einer anderen App beginnt —
Mail, Messenger, Chat. Das ist eine Cross-Site-Navigation, und `strict` schickt
den Cookie bei genau dieser Anfrage nicht mit. `proxy.ts` sieht dann keine
Identität und antwortet `302 /login`, während im Browser ein voll gültiger
Cookie liegt. Gemessen mit einem echten Cross-Site-Link (anderer Host, gleicher
Browser, `Sec-Fetch-Site: cross-site`, `Sec-Fetch-Mode: navigate`): mit `strict`
landet die Navigation auf `/login`, mit `lax` auf der App — bei identischem
Cookie. `sameSite` ist jetzt `lax`; `lax` hält den Cookie weiterhin auf
Cross-Site-Subrequests und Cross-Site-POSTs zurück, und `isApiRequestAllowed()`
weist `sec-fetch-site: cross-site` ohnehin ab, bevor `proxy.ts` den Cookie
liest. Ein Test hält beides fest: derselbe Cross-Site-POST mit gültigem
Cookie bleibt 403, derselbe POST same-origin 200.

**2. Die Sitzung starb nach einer Stunde, auch ohne Zutun.** `SESSION_TTL_MS`
war eine Stunde, und eine Stunde ist eine *Leerlaufzeit*: der Cookie gleitet nur,
wenn Anfragen kommen. Ein geschlossener Tab stellt keine, also verwirft der
Browser ihn, sobald `Max-Age` abgelaufen ist. Gemessen mit einem
iPhone-14-Viewport gegen einen eigenen Produktionsbuild: ein Cookie, der vor 61
Minuten ausgestellt wurde, liegt im Browser nicht mehr und `GET /` antwortet mit
`302` auf `/login`; bei 40 Minuten landet derselbe Aufruf auf `/`.

Was **nicht** die Ursache war, jeweils gemessen: Login, Gleit-Erneuerung und
Logout schrieben die ganze Zeit dieselben Attribute (inklusive `Max-Age` und
`Expires`) — kein Session-Cookie, keine Verkürzung auf dem Erneuerungspfad; ein
Browserneustart mit demselben Profil kam innerhalb der Lebensdauer auf `/`
zurück, und ein Neustart des Prozesses ebenfalls, weil die Schlüsseldatei da
ist (`0600`, 44 Byte). Die Weiterleitung auf `/login` existiert nur für den
Fall „keine Sitzung" (`proxy.ts`, `decision === "unauthorized"`); mit gültigem
Cookie antwortet `GET /` mit 200.

Die Lebensdauer ist jetzt **30 Tage**, weiterhin gleitend (Erneuerung nach der
Hälfte). Die Zahl ist eine Setzung, keine Messung: sie ist die Zeitspanne, die
ein Telefon ohne Anfrage bleiben darf, und sie ist eine Konstante. Was eine
Sitzung vorzeitig beendet, hängt nicht am Ablaufdatum: Logout dreht die Epoche
des Kontos, ein Passwortwechsel dreht den Schlüssel, Schlüsseldatei löschen
plus Neustart meldet jedes Gerät ab. Der Preis: ein kopierter Cookie ist bis zu
30 Tage eine kopierte Sitzung statt einer Stunde — dokumentiert in
`docs/inventory-auth.md` und `docs/authentication.md`.

`lib/web-auth-session.test.mjs` hält den Tab-Fall fest (ein 61 Minuten alter
Cookie verifiziert), `proxy.session-cookie.test.mjs` prüft ihn am Proxy und
hält den Cross-Site-POST abgewiesen, und `app/api/web-access/login/route.test.mjs`
vergleicht die Attributnamen von Login und Erneuerung direkt miteinander statt
gegen abgeschriebene Literale.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Der Terminal-Knopf in der Oberfläche.** Die Routen sind gefahren, der Klick
  nicht: eine Sitzung braucht ein Modell, und im Wegwerf-Agent-Verzeichnis der
  Messung war keines eingerichtet (`REPORT-shell-isolation.md`, §7). Belegt ist
  damit `POST /api/terminal` und was danach kommt — Spawn-Umgebung, Grenzen,
  `id`/`cat`/`ls`/`curl` —, nicht der Weg vom Knopf dorthin.
- **Nur Chromium.** Jede Browsermessung lief in Chromium. Firefox und Safari
  sind ungemessen, und ein echtes Telefon war nicht im Spiel: der Handy-Fall
  (ein 61 Minuten alter Cookie landet wieder auf `/login`, mit `lax` nicht) ist
  mit einem iPhone-14-Viewport gegen einen eigenen Produktionsbuild gemessen,
  nicht an einem Gerät. Der gemeldete Fehler kam von einem Telefon, also ist
  genau dort nichts nachgestellt.
- **Das Erneuerungsintervall.** Die 30 Tage und die Erneuerung nach der Hälfte
  (15 Tage) sind durch Unit-Tests belegt — `Max-Age=2592000`, `Expires`, die
  Drosselung auf ein `Set-Cookie` pro Halbwertszeit, der abgelehnte Request ohne
  `Set-Cookie`. Dass ein Browser 15 Tage wirklich durchhält, ist nicht gemessen;
  die Zahlen sind Konstanten, keine Beobachtung.
- **Memory, Themes und MCP pro Konto.** `memory.backend` und `autolearn` sind
  für einen Mandanten fest auf `off`/`false` genagelt, MCP ist aus — das ist die
  Absage, nicht die Lösung. Ein Speicher pro Konto braucht eine Naht im SDK
  (`getMemoryRoot` nimmt das Prozess-Agent-Verzeichnis; `docs/project-trust.md`,
  „Known gap"), und eine MCP-Verwaltung pro Konto gibt es nicht. Theme und
  Anzeige bleiben pro Konto und offen, aber nur über den Pfad, den
  `getSettingsForIdentity` auflöst — gemessen ist das an den Skills (v0.20.0)
  und an `GET /api/display-settings`, nicht an jedem Theme-Schlüssel.
- **Die uid-Grenze des Agent-`bash`.** Der Haken prüft die Sitzungswurzel, nicht
  das Kommando: ein `cd /` im Kommandotext sieht er nicht, und die Shell läuft
  als Dienstbenutzer weiter. Ein OS-Benutzer pro Konto wäre die Grenze, die das
  schließt; die gibt es hier nicht, und sie ist nicht gebaut worden.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1770 pass, 1 skip, 0 fail — 1771 tests, 207 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `8w016bl3pj7db6Ruj-R2Q`, 496 files under `.next/static/**/*.js` |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/ bin/` | 0 problems |

## v0.13.0

Released 2026-10-30.

`Unreleased` above stays where it is: its contents are not in `v0.12.0`
either — the calendar work is in the eight commits this release cuts — and
moving them under a version number would claim a shipped state that was never
checked. This section carries only what this release changes. The header
carries no date because no header in this file's own release history does;
the date sits in this line instead.

### Internal

**The app now compiles against `@oh-my-pi/*` 18.14.0.** It was pinned to
18.1.x, and the SDK's internals moved between the two lines: the app did not
merely need a new version number, it named modules and functions that no
longer exist. Five packages move together — `pi-coding-agent`, `pi-ai`,
`pi-tui`, `pi-utils` and `pi-agent-core` — and `bun.lock` carries the same
versions, so an install that ignores the lockfile cannot land on a
half-migrated tree.

**Settings are typed handles, not a schema table.** `Settings.get`,
`Settings.set` and `Settings.getGroup` are gone; each setting is its own
handle that reads and writes a scope (`cfgThemeDark.get(settings)`), and the
handles live next to the domain they belong to
(`session/settings`, `modes/settings`, `extensibility/settings`,
`goals/settings`). `orderedSettings()` replaces the old
`SETTINGS_SCHEMA`/`getType`/`getEnumValues`/`getUi`/`hasUi`/`isCredential`
lookup, and the tab definitions (`SETTING_TABS`, `TAB_GROUPS`,
`TAB_METADATA`) come from `@oh-my-pi/pi-tui/overlays/settings-defs`. The
settings panel keeps the order it had, because `orderedSettings()` is the same
order the schema carried.

**`AuthStorage` is namespaced.** Stored credentials are reached through
`authStorage.credentials.*` and API keys through `authStorage.keys.*`
(`credentials.list`, `credentials.set`, `credentials.remove`, `keys.source`,
`keys.keyless`), and OAuth goes through `authStorage.oauth.login`. The
unnamespaced `set`/`remove`/`login`/`logout` calls and
`listStoredCredentials`/`hasAuth`/`getCredentialOrigin` no longer exist. This
touches `app/api/auth/**` and `lib/provider-listing-runtime.ts`.

**`thinking` and `theme` live in `pi-tui`.** `ConfiguredThinkingLevel` and
`parseConfiguredThinkingLevel` moved from
`pi-coding-agent/thinking` to `pi-tui/thinking`, and the theme functions
(`getResolvedThemeColors`, `getThemeExportColors`, `isLightTheme`) moved from
`pi-coding-agent/modes/theme/theme` to `pi-tui/theme`.

**`Goal` moved to `pi-tui/tools/goal`.** The goal *tool's* type comes from
there now — it carries the tool's own renderer — while `GoalModeState` stays
in `pi-coding-agent/goals/state`, which re-imports the type. The code uses
both paths on purpose; that is not an oversight to be tidied up.

**Runtime floor: bun >= 1.4.4.** All five packages declare `engines.bun:
">=1.4.4"`. Moving `engines.bun` alone was not enough and a test caught it: the
startup gate reads `MIN_BUN_VERSION` from `bin/runtime.js`, so the constant,
`engines.bun` and the boundary fixtures in `lib/runtime.test.mjs` all moved
together. `lib/runtime.test.mjs` asserts that the two agree, so the next bump
cannot update one and forget the other. An older bun is now refused at startup
with a message naming 1.4.4, instead of failing somewhere inside the agent.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **No interactive session was driven against a running instance.** The
  build, the type check and the suite are green (see below), but nobody has
  opened the app in a browser, signed in, and clicked through the settings
  panel and the sign-in and sign-out routes that this release rewrites. That
  happens during deployment, not here. A release that has not been signed into
  is not a verified release (`docs/release.md`).
- **`docs/release.md` also asks for `bunx eslint components/ app/ lib/`
  before tagging.** It was run after the gate below and reported no findings
  (exit 0), but after the tag was pushed — so it did not gate this release, it
  only confirms it. The gate below is typecheck, tests and build.
- **The desktop bundles were not built**, and `src-tauri/Cargo.toml` /
  `src-tauri/tauri.conf.json` still read `0.2.10`. `bun run
  desktop:sync-version` is the step that aligns them, and it runs inside
  `publish-desktop.yml`, not in this checkout.

What was run, with the numbers it produced:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1446 pass, 0 fail, 1 skip — 1447 tests, 172 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `8xWjlexFbq7R3EW26w41g`, 490 files under `.next/static/**/*.js` |

## v0.14.0

Released 2026-10-30.

`Unreleased` above stays where it is, for the same reason as in `v0.13.0`:
its contents are not shipped by any version number yet, and moving them under
one would claim a checked state that does not exist.

### Geplante Aufgaben

**Der Agent kann jetzt zu einem Zeitpunkt laufen, den der Nutzer vorher
bestimmt hat.** Eine geplante Aufgabe besteht aus Name, Zeitplan, Modell und
Prompt; ist sie faellig, startet der Zeitplaner eine **gewoehnliche
omp-Sitzung** mit diesem Prompt. Es gibt keinen zweiten Sitzungstyp und kein
getrenntes Protokoll: der Lauf erscheint im normalen Verlauf des Kontos.

**Jeder Lauf ist eine frische Sitzung, und das ist eine Entscheidung.** Den
Prompt in eine bestehende Sitzung zu schreiben haette zwei Folgen, die beide
falsch sind: er wuerde ein Gespraech unterbrechen, und `send({type:"prompt"})`
wirft sogar, solange dort ein Shell-Befehl laeuft. Der Lauf traegt `owner` und
`identity` mit, weil `startRpcSession` ohne `owner` den Leerstring speichert —
die Sitzung waere dann fuer ihr eigenes Konto unsichtbar, waehrend sie laeuft.
Weil es eine normale Sitzung ist, raeumt sie der vorhandene Leerlauf-Reaper
nach ihrer eigenen Leerlaufzeit ab wie jede andere.

**Der Zeitplan ist ein eigener, strenger Parser** (`lib/schedule.ts`): fuenf
Felder, `*` / Zahl / `a-b` / `a-b/n` / `*/n` / Kommalisten — und nichts
darueber hinaus. `L`, `W`, `#`, `@reboot` und sechs Felder werden mit einem
typisierten Fehler abgelehnt, der Feld und Token nennt, statt interpretiert zu
werden. Tag-des-Monats und Wochentag verknuepfen sich mit ODER, wenn beide
eingeschraenkt sind (POSIX). Die Uhrzeit ist **Serverzeit**: der Agent laeuft
auf derselben Maschine, und selbstgebaute Zeitzonenrechnung ist die Stelle, an
der ein Zeitplan anfaengt, zur falschen Stunde zu feuern. Der Dialog zeigt
`describeSchedule` waehrend des Tippens, damit man den Ausdruck lesen kann
bevor man ihn speichert.

**Ein Timer, nicht einer pro Aufgabe.** Er haengt an `globalThis` — eine
Modulvariable waere nach dem Hot-Reload des Dev-Servers wieder leer, und dann
liefen zwei Timer nebeneinander. Er wird auf den fruehesten faelligen Slot
ueber alle Konten gestellt, nach jedem Tick und nach jeder Aenderung ueber die
API neu berechnet, und auf eine Stunde gedeckelt, damit eine Aufgabe Wochen in
der Zukunft den Prozess nicht daran hindert, eine geaenderte Datei zu
bemerken. Gestartet wird er aus `instrumentation.ts` in einem `try`/`catch`:
ein kaputter Zeitplaner ist ein fehlendes Feature, eine werfende
Instrumentation ist ein Server, der nicht startet.

**Der Claim liegt in der Datei, nicht im Speicher.** `claimRun` vergleicht
`slotMs <= claimedSlotMs` unter einer Sperrdatei (`wx`, nach 30 s per
Rename-and-Verify uebernommen), also ueberlebt der Claim einen Neustart und
deckt eine zweite Instanz auf demselben Dateisystem ab — was hier normal ist,
weil zwei Instanzen dieselben Konten bedienen. Reihenfolge: erst beanspruchen,
dann starten. Zwei Prozesse, die beide starten und es danach merken, sind
genau der Fehler, gegen den der Claim existiert.

**Kein Nachholsturm.** Faellig ist eine Aufgabe, wenn ein Slot in
`(lastTickMs, nowMs]` liegt — hoechstens einmal pro Aufgabe und Fenster, mit
dem **ersten** Slot. Sechs Stunden Ausfall bei einem Viertelstundenplan
ergeben einen Lauf, nicht vierundzwanzig. Es gibt bewusst keine Warteschlange
und keinen Retry. Springt die Uhr rueckwaerts, feuert nichts, bis sie wieder
aufholt: ein verpasster Lauf ist besser als ein doppelter.

**Die Aufgaben liegen pro Konto in `omp-web-scheduled-tasks.json`**, im
Agent-Verzeichnis des Kontos — dieselbe Form, dasselbe `0o600`, derselbe
atomare Schreibvorgang und derselbe Pfadschutz wie Kalender und Quick Phrases.
Ein `schemaVersion`-Vergleich beim Lesen verweigert das Schreiben bei
Abweichung (HTTP 409), statt Felder zu vernichten, die eine neuere Fassung
angelegt hat. Eine unlesbare Zeile wird verworfen und nicht repariert: die App
darf wegen einer kaputten Zeile nicht nicht starten, und ein Normalisierer darf
keine Felder erfinden — ein fehlendes `createdAt` verwirft die Zeile, statt
"jetzt" zu stempeln, weil der Nutzer sonst glaubte, er haette sie heute
angelegt.

**Der `cwd` einer Aufgabe wird beim Schreiben *und* beim Lesen begrenzt.** Die
API prueft ihn gegen die Konto-Home; eine von Hand bearbeitete Datei geht an
dieser Pruefung vorbei, und weil der Besitz einer Sitzung aus ihrem `cwd`
abgeleitet wird, waere ein fremder `cwd` eine Sitzung, die einem anderen Konto
zugerechnet wird. Beim Lesen wird deshalb nur das Feld verworfen, nicht die
Aufgabe; der Lauf faellt auf die Home des Kontos zurueck.

**Modell und Zeitplan werden gegen lebende Quellen geprueft.** Die Route reicht
`modelRegistry.find(provider, modelId)` in den Speicher hinein, statt eine
zweite, veraltende Kopie von `config.yml` zu halten; der Dialog holt seine
Modellliste aus `/api/models`. Ein unbekanntes Modellpaar oder ein
ungueltiger Cron ergibt 400 und erreicht die Datei nicht.

Die Ansicht haengt an `?view=scheduled` neben dem Kalender in der
Seitenleiste. Die Loeschrueckfrage ist ein Zustand im Dialog selbst, nicht
`window.confirm()`, aus demselben Grund wie beim Kalender: im Desktop-Webview
gibt `window.confirm()` immer `false` zurueck, der Knopf taete dort nichts.

**Das stellt die Haltung "Hintergrundarbeit ist request-getrieben" bewusst
wieder her.** Das Projekt-Dashboard misst nur, solange jemand hinsieht; eine
geplante Aufgabe hat per Definition niemanden, der hinsieht. Dies ist damit der
eine Timer im Prozess. Er ist von der Bauart her begrenzt — ein Timer, ein
Weckruf je faelligem Slot, keine Warteschlange, kein Nachholen —, die Last
ohne Request ist also eine Sitzung, die der Nutzer vorher bestellt hat.
`AGENTS.md` traegt den Abschnitt mit dieser Begruendung nach.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Kein Browser-Lauf gegen eine laufende Instanz — auch fuer den Zeitplaner
  nicht.** Die Ansicht, der Dialog, die Modellauswahl und die
  Loeschrueckfrage sind nicht von einem Menschen angeklickt worden.
- **Das Feuern ist nur durch Tests belegt, nicht durch eine echte Uhr.** Was
  geprueft ist: `selectDueTasks` (Fenster, erster Slot, ODER-Regel, gesperrte
  und kaputte Zeilen), `claimRun` (Doppelclaim, Restart, zweite Instanz),
  der Speicher (atomar, Sperre, Pfadschutz, Schema-Abweichung) und der Parser.
  Was **nicht** geprueft ist: dass ein Prozess ueber Stunden mit einem echten
  Timer wirklich zum richtigen Zeitpunkt feuert. Das passiert auf agent-pc
  direkt nach diesem Release.
- **`lastRunStatus: "ok"` heisst "gestartet", nicht "gelungen".** Die Sitzung
  wird angestossen und der Prompt abgeschickt; ob der Lauf danach erfolgreich
  war, zeichnet diese Anzeige nicht auf. Die Oberflaeche nennt es deshalb
  "Gestartet" und nicht "Erfolgreich" — die Beschriftung ist absichtlich
  schwaecher als das Feld. Wer den Ausgang wissen will, oeffnet die Sitzung
  des letzten Laufs.
- **Der Zeitplaner ist an eine einzelne Instanz je Host gebunden, was hier
  genuegt**, aber nicht geprueft ist ein zweiter Host auf demselben
  Netzwerk-Dateisystem — die Sperre ist eine Dateisperre und setzt ein
  Dateisystem mit funktionierendem `wx` und `rename` voraus, nicht NFS-Semantik
  mit ihrem eigenen Verhalten.
- **`enabled` kann auf einer von Hand bearbeiteten Datei fehlen.** Der Parser
  der Datei verwirft eine Zeile ohne boolesches `enabled` (`typeof raw.enabled
  !== "boolean"` → Zeile entfaellt), was bedeutet: von Hand eine Aufgabe ohne
  dieses Feld anzulegen macht sie unsichtbar, statt sie als aktiv zu lesen. Das
  ist die vorsichtige Richtung, aber es ist eine Fußangel fuer den Betreiber.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1540 pass, 0 fail, 1 skip — 176 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `9KCWTVZWFA6hyyldWM_V6`, both `/api/scheduled-tasks` routes in the app-paths manifest |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

`BUILD_ID` is random per build (`next.config.ts` sets no `generateBuildId`); it
identifies the build that was checked, not a reproducible artifact.

## v0.14.1

Released 2026-10-30.

### Geplante Aufgaben

**„Neue geplante Aufgabe" riss die ganze App mit.** Ein Klick auf den Knopf
ersetzte in `v0.14.0` die Oberflaeche durch Next' globale Fehlerseite
(„This page couldn't load"); die Sitzung, die man gerade offen hatte, war
weg. Nur der Dialog war kaputt, aber React verwirft beim Rendern den ganzen
Baum — ein Fehler in einer Komponente sieht aus wie ein Fehler der App.

**Ursache: eine Zuordnung wurde als Liste gelesen.** Der Dialog holte
`/api/models` und rief `.map` auf `body.models` auf. In dieser Antwort ist
`models` aber eine **Zuordnung** `"provider:id" -> Anzeigename`
(`lib/models-cache.ts:ModelsData`); die Liste mit Provider-Angabe heisst
`modelList`. `(models ?? []).map` ist damit `TypeError: ... is not a
function` — mitten im Commit, sobald der Dialog mit einem angemeldeten Konto
aufging. Der Quelltext sah dabei richtig aus; falsch war die Annahme ueber
die Form der Antwort.

**Fix: `modelList` lesen und in die Form der Auswahl bringen.** Der Dialog
liest jetzt `body.modelList` und bildet jeden Eintrag auf seine
`ModelOption` ab (`{ provider, modelId: id, name }`), so wie
`components/ChatInput.tsx` und `components/ModelRolesPanel.tsx` es mit
derselben Antwort schon taten. Der Fehlerpfad liefert bei einer nicht-ok
Antwort `{}` statt `{ models: [] }` — ein leeres Feld, das wie eine Liste
aussieht, war genau die Falle.

**Ein Test, der die echte Komponente gegen die echte Antwortform mountet**
(`components/ScheduledTasksView.models.test.mjs`, 2 Tests). Eine Pruefung des
Quelltextes haette den Fehler nicht gefangen: `body.models ?? []` liest sich
richtig, und der TypeError entsteht erst, wenn ein Objekt durch `.map`
laeuft. Der Test oeffnet deshalb den echten Dialog und liest danach die
Modellauswahl — nicht den Zustand. Gegen den `v0.14.0`-Quelltext laeuft er
in den erwarteten Fehler (`TypeError: (models ?? []).map is not a function`,
`ScheduledTasksView.tsx:735`); mit dem Fix ist er gruen. Der zweite Fall
haelt fest, dass der Dialog bei einer fehlschlagenden Antwort aufgeht und
nur den Platzhalter anbietet — ein Fehler beim Laden der Modelle darf nicht
wieder die App kosten.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Die ausgelieferte Instanz.** Der Fix ist in einem echten Browser geprueft
  (Chromium, Produktionsbuild, angemeldetes Konto, echte Antwort von
  `/api/models`) samt vollem Durchlauf Anlegen/Bearbeiten/Loeschen; die
  Auslieferung auf `agent-pc` passiert im selben Arbeitsschritt direkt nach
  diesem Release. Ein Release, in das niemand hineingeklickt hat, ist kein
  geprueftes Release (`docs/release.md`) — der Browser-Lauf steht deshalb
  hier und nicht im Nachhinein.
- **Die Desktop-Bundles wurden nicht gebaut**, und `src-tauri/Cargo.toml` /
  `src-tauri/tauri.conf.json` stehen weiter auf `0.2.10`.
  `bun run desktop:sync-version` gleicht sie an und laeuft in
  `publish-desktop.yml`, nicht in diesem Checkout.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1542 pass, 0 fail, 1 skip — 1543 tests, 177 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `cPvUt6zxPOfG3q9cDC8hn`, 492 files under `.next/static/**/*.js` |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.14.2

Released 2026-10-30.

### Zeitplaner

**Der Dialog spricht jetzt die Sprache der Oberflaeche.** In `v0.14.0`/`v0.14.1`
war seine Beschriftung deutsch und zwar in *jeder* Sprache: Presets
("Stündlich", "Werktags um 08:00"), die Feldnamen des einfachen Editors
("Minute", "Stunde", "Wochentag"), die Wochentagsnamen und die Beschreibung
unter dem Cron-Feld kamen als fertige deutsche Saetze aus dem Quelltext. Wer
die Oberflaeche auf Englisch oder Chinesisch stellte, bekam einen deutschen
Dialog. Die Texte stehen jetzt als Katalogschluessel in `de`, `en` und `zh-CN`;
`lib/schedule.ts` ist **sprachfrei** und liefert statt eines Satzes einen
Deskriptor (`{ kind: "daily", hour: 8, minute: 0 }`, `{ kind: "weekly", weekday }`
mit `Date#getDay`), den die Ansicht uebersetzt. Der rohe Cron-Ausdruck bleibt
die Rueckfallbeschreibung fuer Formen, die kein Mensch so sagen wuerde.

**Ein Fehlschlag von `/api/models` ist sichtbar.** Vorher wurde er verschluckt:
der Dialog zeigte eine leere Modellauswahl und ein gesperrtes Speichern, ohne
Grund. Fuer den Nutzer sah das aus wie "es ist kein Modell eingerichtet" — ein
Zustand, gegen den er nichts tun kann. Der Grund steht jetzt unter der
Auswahl, als `role="alert"`, mit dem uebersetzten Satz davor und dem
Servertext als Detail. `null` (noch nicht geladen) und `[]` (geladen, aber
leer) sind dafuer getrennte Zustaende.

**Sonntag ist als `7` waehlbar.** `parseSchedule` akzeptiert `0` und `7` als
Sonntag, das Auswahlfeld kannte nur `0`. Ein `<select>` ohne passende
`<option>` zeigt in Chromium den ersten Eintrag: eine gespeicherte Aufgabe mit
`0 8 * * 7` oeffnete den Editor auf "taeglich", und ein Speichern daraus machte
den Sonntag stillschweigend zu "jeden Tag". Beide Schreibweisen stehen jetzt
im Feld, und das Feld wird beim Speichern unveraendert uebernommen.

**`400`/`409`/`503` werden zu Saetzen statt zu Entwicklertext.** Der Server
antwortet im Fehlerfall mit englischem Text ("written by another version and
this build writes 1"). Fuer `409` (andere Schemafassung) und `503` (Datei
gerade gesperrt) gibt es jetzt einen uebersetzten Satz, weil das Zustaende
sind und keine gewoehnlichen Fehlschlaege. Die Zuordnung laeuft ueber den
HTTP-Status, nicht ueber den Text: `docs/i18n.md` verbietet, einen API-Fehler
an seiner Formulierung zu uebersetzen. Andere Fehler behalten den Servertext,
weil er das Feld nennt.

**Die Zuordnung Preset → Cron ist festgeschrieben.** Ein Test vergleicht die
vollstaendige Liste (fuenf Eintraege, Ausdruck und Reihenfolge) mit dem
Literal. Sie ist eine Zusicherung und keine Beschriftung: ein Preset, das
etwas anderes erzeugt als sein Name sagt, legt eine Aufgabe fuer eine Zeit an,
die niemand gewaehlt hat.

**Gefunden beim Zusammenbauen: die Live-Pruefung des Cron-Ausdrucks war
stumm.** `describeSchedule` meldet einen ungueltigen Ausdruck seit diesem
Release mit `null` statt mit einem Wurf — der Dialog hing aber noch am alten
Vertrag (`try { describeSchedule(…) } catch`), und dieser `catch` ging nie mehr
in Betrieb. Folge: `ok` blieb immer `true`, Speichern war fuer `0 8 L * *`
freigegeben, kein roter Rand, keine Meldung. Die Rueckmeldung, fuer die die
Pruefung existiert, war still verschwunden. Feld und Token kommen jetzt aus
`parseSchedule`, das `ScheduleError` wirft; ein neuer Test haelt beides fest
(Speichern gesperrt, `role="alert"`, `aria-invalid`, Feld und Token im Text,
und wieder frei nach der Korrektur). Gegen den unkorrigierten Baum faellt er
mit genau dieser Zusicherung.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Die ausgelieferte Instanz.** Der Dialog ist in Chromium gegen einen
  Produktionsbuild in allen drei Sprachen geprueft (Presets, Editor-Felder,
  Wochentagsnamen, Beschreibung), samt Umschalten der Sprache und einem
  erzwungenen Fehlschlag von `/api/models`; die Auslieferung auf `agent-pc`
  passiert im selben Arbeitsschritt direkt nach diesem Release.
- **Die Uebersetzung selbst ist nicht gegengelesen.** Die chinesischen Texte
  sind gesetzt, aber niemand mit der Sprache als Muttersprache hat sie
  freigegeben; sie sind eine Uebersetzung, keine Zusicherung.
- **Die Desktop-Bundles wurden nicht gebaut**, und `src-tauri/Cargo.toml` /
  `src-tauri/tauri.conf.json` stehen weiter auf `0.2.10`.
  `bun run desktop:sync-version` gleicht sie an und laeuft in
  `publish-desktop.yml`, nicht in diesem Checkout.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1549 pass, 0 fail, 1 skip — 1550 tests, 177 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `HR0h0lqWlHtem0O5urRzi`, 492 files under `.next/static/**/*.js` |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.14.3

Released 2026-10-30.

### Zeitplaner

**Ein Knopf „Jetzt ausführen" an jeder Aufgabe.** Bis hierher liess sich eine
geplante Aufgabe nur abwarten: man tippte einen Cron-Ausdruck, speicherte und
sah dann zu, ob der Takt sie zur richtigen Zeit startet. Wer den Prompt
ausprobieren wollte, musste ihn in eine gewoehnliche Sitzung kopieren — und
damit etwas anderes testen als das, was der Zeitplaner tut. Der Knopf startet
die Aufgabe mit genau demselben Weg, den der Takt nimmt: gleiche
Session-Kennung, gleicher Besitzer, gleiches Modell, gleicher Cache.

**Eine neue Route `POST /api/scheduled-tasks/[id]/run`.** Sie antwortet mit
`{ sessionId }`. Die Waechter stehen in derselben Reihenfolge wie beim
Nachbarn `[id]/route.ts`: erst der Ursprung (`403` bei fremdem Host oder
fehlendem Origin), dann die Identitaet (`401` ohne Konto, `403` wenn das
Konto die Aufgabendatei nicht lesen darf), dann die Existenz. Eine unbekannte
**und** eine fremde Kennung ergeben beide `404`: die Aufgaben liegen pro Konto
in getrennten Dateien, eine fremde existiert in dieser Datei nicht, und ein
`403` wuerde verraten, dass es sie anderswo gibt.

**Ein Handstart beansprucht keinen Slot — das ist die Zusicherung, an der der
Knopf haengt.** `runTaskNow` ruft `claimRun` nicht auf. `claimedSlotMs` ist die
Behauptung „diesen faelligen Slot hat schon jemand gestartet"; ein Klick um
07:59 darf den Slot um 08:00 nicht verschlucken. Deshalb bleiben `nextRun` und
`cron` einer Aufgabe nach einem Handstart, was sie vorher waren, und der
naechste geplante Lauf feuert regulaer. Ein Test haelt das fest, indem er
*nach* dem Handstart denselben Slot wirklich beansprucht: er muss noch zu
haben sein, und ein zweites `claimRun` muss ihn dann ablehnen.

**Eine deaktivierte Aufgabe darf laufen, und das ist eine Entscheidung.**
`enabled` sagt „der Zeitplan soll sie starten", nicht „sie darf ueberhaupt
nicht laufen". Wer deaktiviert und dann klickt, hat den Lauf ausdruecklich
bestellt; ihn mit `409` abzuweisen hiesse, den ausdruecklichen Befehl gegen die
eigene fruehere Einstellung auszuspielen. Die Aufgabe bleibt danach
deaktiviert, und der Takt ist davon unberuehrt — ein Test prueft beides.

**Ein gescheiterter Start wird sichtbar, nicht geschluckt.** Der Takt schluckt
Fehler, weil ein einzelner kaputter Eintrag nicht den ganzen Durchlauf beenden
darf; der Handstart reicht sie weiter, damit die Route einen Status liefern
kann. Vermerkt wird der Fehlschlag in beiden Faellen als
`lastRunStatus: "error"` — das ist die Wahrheit ueber den Lauf, auch wenn er
nicht fahrplanmaessig war. In der Zeile steht der Grund unter der Aufgabe
(`role="alert"`), nicht in der Meldungsleiste der Ansicht: bei mehreren
Aufgaben waere eine gemeinsame Zeile nicht zuzuordnen.

**Ein Test fuer den Durchlauf selbst.** Bisher war „ein Fehler beendet den Tick
nicht" nur eine Absicht im Kommentar. Der neue Test legt zwei Aufgaben in
dasselbe Fenster, laesst die erste werfen und prueft drei Dinge: die zweite
wird trotzdem gestartet, der Tick wirft nicht, und gezaehlt wird nur der
erfolgreiche Start. Der Fehler wird aus `selectDueTasks` genommen und nicht aus
der Anlagereihenfolge — welche zuerst kommt, entscheidet die zufaellige UUID,
und ein Test, der daran haengt, ist ein Test, der irgendwann grundlos rot wird.

**Zwei Test-Naehte, die im Betrieb niemand uebergibt.** `runTaskNow` und
`runSchedulerTick` nehmen `starter` und `identities` als Parameter mit dem
echten Start beziehungsweise allen Konten als Vorgabe. Ein `mock.module` waere
hier falsch: es ist prozessweit und laesst sich nicht zuruecknehmen, also
vergiftet es Testdateien, die dasselbe Modul spaeter brauchen. Kein Aufrufer im
Produktionscode setzt sie.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Die ausgelieferte Instanz.** Der Knopf ist gegen einen Produktionsbuild
  geklickt worden, und die gestartete Sitzung wurde danach zurueckgelesen; die
  Auslieferung auf `agent-pc` passiert im selben Arbeitsschritt direkt nach
  diesem Release.
- **Der Start ueber Minuten hinweg.** Geprueft ist, dass eine Sitzung mit dem
  Prompt des Tasks entsteht und dass der Klick den Takt nicht verschiebt. Nicht
  geprueft ist, dass der Agent die Aufgabe danach auch *erledigt* — das haengt
  am Modell und am Prompt, nicht an diesem Knopf.
- **Die Desktop-Bundles wurden nicht gebaut**, und `src-tauri/Cargo.toml` /
  `src-tauri/tauri.conf.json` stehen weiter auf `0.2.10`.
  `bun run desktop:sync-version` gleicht sie an und laeuft in
  `publish-desktop.yml`, nicht in diesem Checkout.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1564 pass, 0 fail, 1 skip — 1565 tests, 178 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `r3XAnmMxcimau1286CC-V`, 493 files under `.next/static/**/*.js`, `/api/scheduled-tasks/[id]/run` in the app-paths manifest |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.15.0

Released 2026-10-30.

### Neu: Arbeitsordner fuer geplante Aufgaben

**Eine Aufgabe darf in einem anderen Ordner starten als der Home des Kontos.**
Bisher lief jeder geplante Lauf in der Home des Kontos. Fuer einen Prompt, der
in einem Projekt arbeitet, ist das der falsche Ort: der Agent oeffnete die
Home, sah dort Unterordner und musste den Pfad im Prompt erraten. Jetzt hat
jede Aufgabe ein Feld *Arbeitsordner*, und die Einstellungen haben denselben
Wert als Voreinstellung fuer das ganze Konto.

**Die Aufloesung ist `task.cwd` → Kontostandard → Home.** Die Angabe an *dieser*
Aufgabe schlaegt den Kontostandard, und erst wenn beides fehlt, die Home. Damit
ist die Konto-Einstellung ein Default im Wortsinn: sie aendert jede Aufgabe,
die keine eigene Angabe hat, und keine, die eine hat. Beide Wege — der
Zeitplaner-Durchlauf und der Handstart — rufen dieselbe Funktion `runCwd`. Ein
zweiter Aufloeser haette frueher oder spaeter eine andere Reihenfolge, und dann
startete der Handstart in einem anderen Verzeichnis als der Zeitplan.

**Die Pruefung ist serverseitig und in dieser Reihenfolge: absolut → innerhalb
der Konto-Home → existiert → ist ein Verzeichnis → auch aufgeloest innerhalb
der Home.** Ein abgelehnter Ordner antwortet als `400` mit `field: "cwd"`, in
derselben Form wie `name` und `cron`. Die letzte Stufe faengt den Symlink, der
lexikalisch drinnen und echt draussen liegt. Die Grenze steht bewusst **vor**
der Bestandspruefung: andernfalls verriete der Unterschied zwischen "gibt es
nicht" und "ist kein Verzeichnis", was ausserhalb der Home liegt.

**Warum die Grenze genau die Konto-Home ist und nicht weiter.** Der Besitz
einer Sitzung wird aus ihrem `cwd` abgeleitet (`lib/session-reader.ts`); ein
Lauf in fremder Home waere eine Sitzung eines anderen Kontos. `assertCwd` im
Aufgabenspeicher zieht dieselbe Grenze und wirft beim Lesen jeden `cwd`
ausserhalb davon weg. Eine *weitere* Grenze — etwa `getAllowedFileRoots`, das
auch Projektordner ausserhalb der Home kennt — wuerde einen Pfad speichern, den
der Speicher beim naechsten Lesen stillschweigend verwirft: der Lauf fiele ohne
Meldung auf die Home zurueck, obwohl der Nutzer einen Ordner gewaehlt und
"gespeichert" gesehen hat. Es gibt deshalb eine Grenze, nicht zwei.

**Der Standard liegt in `omp-web-scheduled-settings.json`, nicht in
`config.yml`.** `config.yml` gehoert omp; ein Feld dort waere eine Einstellung,
die omp beim naechsten Speichern nicht kennt und weglaesst. Dieselbe
Begruendung und derselbe Ort wie bei `omp-web-quick-phrases.json`. Die Datei
wird atomar und mit `0o600` geschrieben, und auch beim *Lesen* wird die Grenze
geprueft: eine von Hand bearbeitete Datei geht an jeder API-Pruefung vorbei, und
ein `defaultCwd` ausserhalb der Home faellt deshalb auf `null` zurueck statt
einen Lauf in fremder Home zu starten. Eine unlesbare *Vorliebe* darf einen
Durchlauf nicht beenden.

**Im Dialog bleibt ein gespeicherter Ordner sichtbar, auch wenn er nicht in der
Liste steht.** Die Auswahl bietet Home, die Projektordner und "Custom path…".
Ein Pfad, der in keiner dieser Listen ist (Projekt entfernt, von Hand gesetzt),
wird als eigener Eintrag angezeigt statt stillschweigend auf
"Voreinstellung" zurueckzuspringen — sonst wuerde das blosse Oeffnen des
Dialogs die Angabe loeschen. Das Feld "Custom path…" aendert nichts, bis ein
Pfad getippt ist; ein sofortiges `null` waere eine Loeschung, die niemand
bestellt hat.

### Behoben: EXPLORER zeigte „Failed to load files (HTTP 404)"

`encodeFilePathForApi("/")` gab den **leeren String** zurueck: `"/".split("/")`
ergibt zwei leere Segmente, und beide fielen durch `.filter(Boolean)`. Der
Client fragte damit `/api/files/?type=list` — eine URL ohne Pfad. Next leitet
sie mit `308` auf `/api/files` um, und dort greift keine Route: `[...path]` ist
ein nicht-optionaler Catch-all, also matcht `/api/files` gar nichts, und die
Antwort war `404`. Sichtbar wurde das in der Seitenleiste als „Failed to load
files (HTTP 404)" statt der Ordnerliste — fuer jedes Konto, dessen Home `/`
ist, also fuer Administratoren.

Der Fix ist eine Zeile: ein Pfad aus lauter Schraegstrichen kodiert jetzt als
das **eine** Segment `%2F`, das die Route zu `/` zurueckdekodiert. Alle anderen
Pfade bleiben byte-identisch, und das steht als Gegenprobe im Test
(`/home/me/workspace` kodiert weiter zu `home/me/workspace`, ein Dateiname mit
Leerzeichen und Prozentzeichen weiter zu `tmp/a%20b%25c`). Dazu kommt ein Test,
dass die Allowlist unveraendert bleibt — `<home-root>` und `/etc` werden
weiterhin mit `403` abgelehnt, der Fix hat die Grenze nicht verschoben — und
drei Komponenten-Tests, die ihren Pfad aus der URL ableiteten, falten fuehrende
Schraegstriche jetzt genauso wie `filePathFromSegments`.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Die ausgelieferte Instanz.** Beide Aenderungen sind gegen einen
  Produktionsbuild in Chromium geprueft (Explorer listet und navigiert, das
  Feld steht im Dialog, der Kontostandard greift, die Aufgabenangabe schlaegt
  ihn); die Auslieferung auf `agent-pc` passiert im selben Arbeitsschritt
  direkt nach diesem Release.
- **Ein Lauf in einem Ordner ausserhalb der Konto-Home ist nicht vorgesehen**,
  und das ist eine Grenze und kein Versehen (siehe oben, Sitzungsbesitz). Wer
  das braucht, braucht zuerst eine andere Besitzregel.
- **Die Desktop-Bundles wurden nicht gebaut**, und `src-tauri/Cargo.toml` /
  `src-tauri/tauri.conf.json` stehen weiter auf `0.2.10`.
  `bun run desktop:sync-version` gleicht sie an und laeuft in
  `publish-desktop.yml`, nicht in diesem Checkout.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1585 pass, 0 fail, 1 skip — 1586 tests, 180 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `XhlGSZR1KxkQ1P7groG2F`, 494 files under `.next/static/**/*.js`, `/api/scheduled-settings` in the app-paths manifest |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.16.0

Released 2026-10-30.

### Neu: Doppel-Enter steuert sofort

**Ein einzelnes Enter hat schon gesteuert — nur die Geste fehlte.** Laeuft ein
Turn, schickt `ChatInput` die Eingabe bereits als Steer (`case "steer"` →
`inner.steer()`), und der Text steht im Transkript, waehrend der Turn noch
laeuft. Der Schalter war also vorhanden; was fehlte, war die *Geste*, mit der
man ihn ohne Nachdenken trifft.

**Was wirklich kaputt war: zwei schnelle Enter haben den Entwurf zweimal
gesendet.** Am unveraenderten Build gemessen: zweimal Enter im Abstand von
wenigen Millisekunden ergab zwei Nachrichten mit demselben Text. Der zweite
Anschlag las noch den alten `value` — der Zustand aus dem Abschluss des letzten
Renderns —, weil beide Anschlaege im selben Frame liegen. Genau daran ist die
Geste vorher gescheitert.

**Die Regel steht in `lib/chat-input-enter.ts`, nicht im Handler.**
`DOUBLE_ENTER_WINDOW_MS = 400`, und die Grenze ist **einschliesslich**
(`nowMs - previous <= DOUBLE_ENTER_WINDOW_MS`): zwei Anschlaege bei genau
400 ms sind eine Geste, bei 401 ms sind es zwei Eingaben. `classifyEnter` ist
ein reiner Zeitvergleich ohne DOM und gibt den Zustand fuer den naechsten Druck
zurueck, damit ein Test ihn ohne Timer nachstellen kann, indem er `nowMs`
vorgibt. Der Handler bleibt eine Uebersetzung von Tasten in Aufrufe.

**Das erste Enter geht unveraendert seinen Weg, das zweite wird verbraucht.**
Laeuft ein Turn, steuert das erste Enter wie bisher; ohne Turn sendet es wie
bisher. In beiden Faellen ist das Feld danach leer, und der zweite Anschlag
findet nichts mehr vor — er wird konsumiert statt gesendet. Damit sind zwei
Fehler mit einem Griff weg: der doppelte Versand im Leerlauf und der zweite
Steer waehrend eines Turns. Gelesen wird `valueRef.current`, nicht `value`;
`clearInput` pflegt `valueRef` synchron, deshalb sieht der zweite Anschlag
schon das leere Feld.

**`Shift+Enter` und ein laufender IME bleiben unberuehrt.** `Shift+Enter` macht
weiter einen Zeilenumbruch, und ein Zeichen, das ein IME gerade zusammensetzt
(`nativeEvent.isComposing`, `keyCode 229`), ist keine Eingabe: es bestaetigt
einen Kandidaten. Solche Anschlaege setzen den Zeitstempel zurueck, statt die
halbe Geste einer spaeteren Eingabe zu werden.

**Gemessen an einer laufenden Sitzung.** Steer-Text in
`queuedMessages.steering` nach **106 ms**, im Transkript angekommen bei
**2701 ms**, waehrend der Turn noch streamte, das Modell antwortete im selben
Turn — und genau **eine** Nutzernachricht mit der Markierung.

### Sicherheit: ein Mandant schrieb die globale Modellkonfiguration

`PUT /api/model-roles` mit `scope: "global"` schreibt in die `config.yml` des
**Prozesskontos**, nicht in die des Aufrufers. Ein Mandant konnte damit den
Standard des Betreibers verschieben — und mit ihm den jeder anderen Sitzung.
Gefunden im Mehrbenutzer-Audit (Zeile 30, Befund G1), nachgestellt mit zwei
Mandanten: `bob PUT … scope:"global"` antwortete **200**, danach lasen `alice`
und `admin` **bobs** Selector.

Die Sperre sitzt **vor** dem Schreiben (`app/api/model-roles/route.ts:77-79`):
`scope === "global"` und keine Admin-Identitaet ergibt **403**. Der eigene Satz
eines Mandanten ist `scope: "project"` unter einem `cwd`, das er benutzen darf,
und bleibt erlaubt. Auch ein Aufruf **ohne** `scope` gilt als `global` — der
Default der Route darf nicht das Loch sein, das die Pruefung uebersieht.

Geprueft mit der Datei, die danach auf der Platte liegt, nicht mit einer
Attrappe: vier neue Tests laden die Route als echtes Modul und stellen eine
isolierte `Settings` auf ein Wegwerf-Verzeichnis. `bob` global **403** bei
byte-gleicher Prozess-`config.yml`, `admin` global **200**, `bob` eigenes
`project` **200** und nur in seiner eigenen Datei.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Die ausgelieferte Instanz.** Beide Aenderungen werden gegen einen
  Produktionsbuild in Chromium geprueft; die Auslieferung auf `agent-pc`
  passiert im selben Arbeitsschritt direkt nach diesem Release.
- **Der IME ist nur im Unit-Test geprueft**, nicht an einer echten
  Eingabemethode: Zwei Wege sind abgedeckt (`isComposing`, `keyCode 229`), aber
  welcher Browser ihn wann setzt, ist damit nicht belegt. Auf einer
  Tastatur ohne IME ist der Zweig unerreichbar und die Geste unberuehrt.
- **Die Desktop-Bundles wurden nicht gebaut**, und `src-tauri/Cargo.toml` /
  `src-tauri/tauri.conf.json` stehen weiter auf `0.2.10`.
  `bun run desktop:sync-version` gleicht sie an und laeuft in
  `publish-desktop.yml`, nicht in diesem Checkout.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1607 pass, 0 fail, 1 skip — 1608 tests, 182 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `TerkEl6PVU82TcXRvCvwn`, 494 files under `.next/static/**/*.js`, `/api/model-roles/route` in the app-paths manifest |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.17.0

Released 2026-10-30.

### Layout

**Die Wortmarke verlaesst die Kopfzeile.** Sie stand in der Seitenleiste ueber
den vier Knoepfen und kostete genau die Breite, die denen fehlte. Jetzt stehen
die vier als beschriftetes Raster: zwei Spalten, zwei Reihen, **116,5 x 44 px**
je Knopf — gemessen bei 1440x900 und bei 390x844, in beiden Faellen dieselben
Masse, weil das Raster an der Spalte haengt und nicht am Fenster. Ein Knopf ist
damit 44 px hoch, das ist die kleinste Flaeche, die ein Finger zuverlaessig
trifft.

**Der Grund fuer den waagerechten Ueberlauf war ein Selektor, nicht ein
Wert.** `.sidebar-container > *` erbte die Breite des Elternelements, und ein
Element, das breiter ist als seine Spalte, macht die Spalte scrollbar statt
sich zu kuerzen. Die Regel ist jetzt auf `width: 100%` und `min-width: 0`
gesetzt; `min-width` ist der Teil, der das Kuerzen erlaubt, `width` allein
haette den Ueberlauf nur verschoben.

**Das OMP-Zeichen steht als Wasserzeichen hinter dem Gespraech.** Zentriert,
`min(42%, 22rem)` gross, Deckkraft **0,08** im hellen und **0,05** im dunklen
Schema, `pointer-events: none` — es ist Hintergrund, kein Ziel. Die niedrigeren
Werte als zuerst geplant sind Absicht: bei 0,12 war das Zeichen hinter Text mit
zwei Zeilen Abstand noch als Kontur zu lesen.

**Trefferflaechen unter 44 px sind auf Touch-Geraeten angehoben.** Unter
`@media (max-width: 640px), (hover: none)` werden die Werkzeugknoepfe der Zeile
und die Zeilenaktionen auf 44x44 px gebracht und die Aktionen dauerhaft
eingeblendet, statt erst beim Ueberfahren zu erscheinen — auf einem Geraet ohne
Zeiger gibt es kein Ueberfahren.

### Modellwechsel

**Der Modellwaehler in einem Gespraech mit Verlauf war tot oder langsam.** Drei
Ursachen, jede gemessen, jede einzeln behoben:

**Ein Klick, der waehrend eines laufenden Wechsels kam, wurde verworfen.**
`if (modelSwitchPendingRef.current) return` warf jeden zweiten Klick weg, und
der Ausloeser war waehrend der Anfrage `disabled`. Jetzt gibt es eine
Warteschlange, in der der **letzte** Klick gewinnt — nicht der erste, nicht
beide — und die Anfrage bricht nach **20 s** ab, statt den Knopf fuer immer
gesperrt zu lassen.

**Nach jedem Wechsel wurde das ganze Transkript neu geladen.** Die Route gibt
jetzt die geaenderten Felder zurueck — Modell, Thinking-Level und den neuen
Leaf — und der Client uebernimmt sie, statt `GET /api/sessions/<id>` zu rufen.
Gemessen an einer Sitzung mit **2000 Nachrichten**: **0** `GET
/api/sessions/<id>` nach dem Wechsel (vorher einer), und die Beschriftung
wechselt in **585 ms** statt **708 ms**. Die 123 ms sind der Request, der
wegfaellt; der Rest ist die Antwort der Route.

**Eine kalte Sitzung wurde innerhalb des POST gestartet.** Der Wechsel in einer
Sitzung, die noch nicht geladen war, baute sie im Request auf und oeffnete dabei
einen `EventSource` — der Client wartete auf ein Ereignis, das er selbst
ausgeloest hatte. Jetzt schreibt der Wechsel den Journal-Eintrag direkt:
**528 ms**, kein `EventSource`.

### Zeitplaner-Haertung

**Ein Cron-Ausdruck, der nie zutrifft, kostete einen Durchlauf durch die
Jahre.** `0 0 31 2 *` — der 31. Februar — wurde Minute fuer Minute vorwaerts
gesucht, **246,7 ms** je Aufruf, synchron, im Request. `isUnsatisfiable` prueft
jetzt die Feldmasken: ein Monat, dessen Tage im Tagesfeld nicht vorkommen, oder
ein Wochentag, der im Monatsraster nicht existiert, ist in **0,1 ms** erkannt,
und die Antwort ist `null` statt eines Datums im Jahr 2400.

**Ein nie zutreffender Ausdruck sieht jetzt anders aus als ein abgeschalteter
Task.** Beides ergab vorher „kein naechster Lauf"; das eine heisst „du hast ihn
ausgeschaltet", das andere „dieser Ausdruck wird nie wahr". Die Zeile sagt
welches (`scheduled.neverMatches`), und `nextRun` ist nicht mehr optional,
sondern `null` mit Grund.

**Der Modelldialog fragt die Liste jetzt fuer das Projekt der Aufgabe ab.**
`/api/models` ohne `cwd` loest auf `process.cwd()` des Servers auf; fuer einen
Mandanten, dessen erlaubte Wurzeln das nicht enthalten, antwortet die Route
**403** und die Liste kam leer zurueck — ein leerer Katalog sah wie „es gibt
keine Modelle" aus. Der Aufruf traegt jetzt `?cwd=<Projekt der Aufgabe>` und
laedt neu, wenn das Arbeitsverzeichnis im Dialog wechselt. Schlaegt er fehl,
steht der Fehler da, statt einer erfundenen leeren Liste.

### Upstream-Port

Fuenf Stuecke aus `ddallabenetta/omp-web` uebernommen, jedes einzeln geprueft
und mit seinem Test:

- **Die `.jl`-Sprachzuordnung** im Dateibetrachter
  (`app/api/files/[...path]/route.ts`, `route.language.test.mjs`).
- **`BROWSER_NATIVE_DESCRIPTIONS`** fuer `/fork` — der Browser beschreibt die
  Gabelung selbst, statt sie dem Modell zu ueberlassen (`lib/agent-client.ts`).
- **`SessionIdentity`, `RuntimeSessionBinding` und
  `canApplySessionIdentity`** (`lib/types.ts`) — die Typen, an denen die
  Sitzungsbindung haengt.
- **Die Fortsetzungs-API von `workspace-memory`**
  (`lib/workspace-memory.ts`, `workspace-memory.test.mjs`).
- **PR #106: `ModelsConfigFile.invalidate()`** in `invalidateOmpRuntime`
  (`lib/omp-runtime.ts`, `omp-runtime.test.mjs`) — eine geaenderte
  `models.yml` wird jetzt auch dann gesehen, wenn der Prozess sie schon einmal
  gelesen hat.

### README

**Die README beschreibt jetzt das Produkt, das hier laeuft.** Die alte Fassung
sagte „this fork adds: …" und listete fuenf Punkte; tatsaechlich sind
Konten, Zeitplaner, Kalender, Terminal, Dateiarbeit und Steuerung eigenes
Arbeitsgebiet, und `docs/inventory-api.md` zaehlt 69 Routen. Neu sind ein
Abschnitt *What is in flight* fuer das Unveroeffentlichte, die gemessenen
Zahlen aus frueheren Releases, und Korrekturen an Stellen, an denen der Text
dem Code widersprach — der Kalender bot `PUT` an, die Route kennt nur `PATCH`;
ein Thinking-Block wird nicht mitgestreamt, sondern per `blockIndex` geholt;
und der `#quick-start`-Anker, auf den `docs/docker.md` zeigt, existierte nicht.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Der IME ist nur im Unit-Test geprueft**, nicht an einer echten
  Eingabemethode. Aus der Steuerungs-Geste in v0.16.0 sind zwei Wege abgedeckt
  (`isComposing`, `keyCode 229`); welcher Browser ihn wann setzt, ist damit
  nicht belegt.
- **Kein echtes Telefon und kein Touch-Geraet.** Die 44-px-Regeln sind bei
  390x844 im Browser gemessen, aber mit der Maus und ohne echte Touch-Eingabe;
  wie sich die Ziele unter einem Finger verhalten, ist damit nicht belegt.
- **Die Tauri-Desktop-Shell wurde nicht gebaut.** `src-tauri/` steht weiter auf
  `0.2.10`; `bun run desktop:sync-version` gleicht sie an und laeuft in
  `publish-desktop.yml`, nicht in diesem Checkout.
- **Die `runtimeId`-Familie aus Upstream (PR #134, 20 Commits) wurde bewusst
  nicht uebernommen.** Sie ordnet Sitzungen einer Laufzeit-Kennung zu, waehrend
  unsere Mandantentrennung auf dem Eigentuemer der Sitzung beruht; beides
  nebeneinander ergaebe zwei Wahrheiten darueber, wem eine Sitzung gehoert. Das
  ist eine Architekturentscheidung, kein Port.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1646 pass, 0 fail, 1 skip — 1647 tests, 187 files (two consecutive runs) |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `f_buZIGYXKA5umDsBzB57`, 494 files under `.next/static/**/*.js`, `/api/model-roles/route` and `/api/agent/[id]/route` in the app-paths manifest |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.18.0

Released 2026-10-30.

### Dateianhang im Chat

**Eine Papierklammer im Composer legt beliebige Dateien in das
Arbeitsverzeichnis der Sitzung.** Sie steht neben dem Bildknopf, nimmt eine
Datei auf einmal, und was ankommt, landet genau dort, wo der Agent sucht — kein
Unterordner, kein Umweg.

**Ein zweiter Endpunkt waere ein zweiter Fehlerpfad gewesen.** Der Upload
existiert seit langem als `POST /api/files/**?type=upload`; die Klammer benutzt
ihn unveraendert, mit `conflict=skip` und dem Feld `files`. Damit gibt es eine
Stelle, an der Schreibrechte, Symlink-Aufloesung und Groessengrenzen entschieden
werden, und nicht zwei, die auseinanderlaufen koennen.

**`skip` statt `rename`.** Eine gleichnamige Datei bleibt unveraendert, der
Server meldet sie in `skipped`, und der Composer sagt das. Ein clientseitig
geratener Suffix waere ein Name, den der Agent nicht kennt — der Chip zeigte
dann auf `bericht-2.pdf`, waehrend in `cwd` `bericht.pdf` liegt.

**Der Chip ist eine Referenz, keine Kopie.** Beim Senden haengt der Composer
`@<name>` an den Prompt, und die SDK loest die Erwaehnung relativ zum `cwd` auf
und liest die Datei. Ein Zeilenbereich (`@name:12-14`) wird dabei nicht
aufgeloest und darf nicht angehaengt werden. Steht die Erwaehnung schon im
Entwurf — auch gequotet —, kommt keine zweite dazu; verglichen wird der aus der
Erwaehnung ausgepackte Pfad, exakt so, wie die SDK ihn liest.

**8 MB je Datei, clientseitig geprueft** (`lib/file-upload-client.ts`). Das ist
eine Produktentscheidung und keine Notwendigkeit: ein Anhang soll in den Prompt
passen und nicht minutenlang hochladen. Die Route selbst traegt seit diesem
Release ihre eigenen Grenzen (siehe unten).

Der Chip laesst sich entfernen, ohne die Datei zu loeschen — er ist ein Verweis,
kein Besitz. Deutsche, englische und chinesische Beschriftung, Fehlermeldungen
eingeschlossen; auf Touch-Geraeten ist der Knopf 44x44 px gross.

### Upload-Grenzen

**Der Proxy hat Bodies abgeschnitten, statt sie abzulehnen.** `next.config.ts`
setzte `experimental.proxyClientMaxBodySize` auf 32 MB. Dieser Wert ist keine
Ablehnung: Next beendet den Body-Klon stillschweigend
(`node_modules/next/dist/server/body-streams.js`, `cloneBodyStream`, pusht `null`
in beide Passthroughs), und der Handler liest einen mitten im Teil endenden
Body. Die dokumentierten Grenzen der Route — 25 MB je Datei, 100 MB gesamt,
101 MB je Request — waren damit oberhalb von etwa 32 MB **nicht erreichbar**,
und ein zu grosser Multipart-Upload antwortete mit **500**
`FormData parse error missing final boundary` statt mit einer Ablehnung.

**Vorher und nachher, am Produktionsbuild gemessen:**

| Fall | vorher | nachher |
| --- | --- | --- |
| roher 40-MB-POST | 33,4 MB kamen an, 8 MB still verloren, **200** | 40 MB vollstaendig |
| Multipart 40 MB | **500** (Parserfehler) | **413** mit der Meldung der Route |
| 3x20 MB in einem 60-MB-Request | unmoeglich (Klon-Grenze) | angenommen, alle sha256 gleich |
| 120 MB gesamt | — | **413**, nichts geschrieben |

**Die Klon-Grenze steht jetzt ueber der Route-Grenze, nicht darunter.** 104 MB
(109 051 904 Bytes) gegen 105 906 176 Bytes Request-Limit der Route — 3 MB
Luft, damit die Grenze, die der Code selbst zieht, die ist, die der Aufrufer
sieht.

**Ein abgeschnittener Body wird erkannt, nicht hingenommen.**
`lib/bounded-form-data.ts` prueft die gelesene Laenge gegen `Content-Length`;
ein zu kurzer Body wirft `RequestBodyTruncatedError`, und die Route antwortet
**413** mit beiden Byte-Zahlen, statt einen halben Multipart-Body als
Parserfehler zu melden. Eine Datei wird dabei nicht geschrieben.

**Zwei Dokumente sagten das Gegenteil.** `lib/image-attachments.ts:5-24` und
`docs/inventory-api.md:416-457` behaupteten, die Route-Grenzen seien oberhalb
von 32 MB nicht durchsetzbar und der Proxy lehne ab — beides falsch, und beides
jetzt korrigiert. `lib/write-access.ts:32-33` behauptete, das Home eines
Mandanten sei grundsaetzlich nicht beschreibbar; auch das stimmt nicht, und der
Test deckt jetzt eine Mandanten-Identitaet ab.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Kein echtes Touch-Geraet.** Die 44x44-px-Flaeche ist im Browser bei 390x844
  gemessen, aber mit der Maus; wie sie sich unter einem Finger verhaelt, ist
  damit nicht belegt.
- **Der IME ist weiterhin nur im Unit-Test geprueft**, nicht an einer echten
  Eingabemethode (aus v0.16.0, unveraendert).
- **Die Tauri-Desktop-Shell wurde nicht gebaut.** `src-tauri/` steht weiter auf
  `0.2.10`.
- **Chips ueberleben keinen Remount.** Der Entwurf kennt Text und Bilder, keine
  Dateiverweise; nach einem Neuladen der Ansicht ist der Chip weg, die Datei
  liegt aber weiterhin in `cwd` und laesst sich per `@name` nennen. Das ist eine
  Grenze des Entwurfs-Speichers, nicht des Uploads.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1661 pass, 0 fail, 1 skip — 1662 tests, 189 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `U4S1OEsbMbebZ-m3xHrQy`, 494 files under `.next/static/**/*.js` |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.20.0

Released 2026-10-31.

Die Skill-Abschnitte standen bis hierher unter `Unreleased`; sie stehen jetzt
hier, weil dieser Release sie schneidet. Der Rest von `Unreleased` bleibt
unverändert stehen, wie in `v0.13.0` und `v0.14.0`.

### Skills

**Die Skills-Verwaltung.** Ein fünfter Knopf in der Kopfzeile der Seitenleiste
öffnet `?view=skills`: der eigene Skill-Bestand als Liste, daneben der Editor
für die `SKILL.md`, mit Speichern, Verwerfen und Löschen (Rückfrage im Dialog).
Dazu zwei Wege in einen Chat: **Neuen Skill anlegen** öffnet einen neuen Chat
mit dem vorausgefüllten Recherche-Prompt, und **Mit KI bearbeiten** öffnet einen
Chat, der die Skill-Datei über einen absoluten `@`-Pfad referenziert. Beides
schreibt nur den Entwurf, sendet nichts und setzt den Fokus in den Composer.

Der Bestand ist **pro Konto**: Der Betreiber behält `~/.omp/agent/skills`, ein
Mandant bekommt `<sein Agent-Verzeichnis>/skills`. `startRpcSession` behält das
Prozess-Agent-Verzeichnis (der Loader ignoriert `agentDir` für Skills, und ein
Wechsel würde Credentials, Memory und `agent.db` abspalten), löst aber die
**Settings** nach der Identität auf. Der Ordner wird idempotent als absoluter
`skills.customDirectories`-Eintrag in der eigenen `config.yml` eingetragen —
ohne diesen Eintrag sieht `loadSkills()` den Ordner nicht. Folge: der Bestand
des Betreibers bleibt für Mandanten lesbar; eigene Skills kommen additiv dazu.

Die neuen Routen (`/api/skills/user`, `/api/skills/user/[name]`) adressieren
einen Namen, nie einen Pfad, validieren `^[a-z0-9][a-z0-9-]{0,63}$`, lehnen
Symlinks ab und schreiben atomar. Die gemeinsame `.omp`-Sperre
(`protectedRootReason`, 403 `omp-runtime`) bleibt unangetastet — die Verwaltung
umgeht sie, indem sie keinen Pfad annimmt und genau einen Unterbaum besitzt.
Ein fremder Name antwortet 404. `PATCH /api/skills` bleibt admin-only.
Die Registrierung schreibt **nur die globale Ebene** der Konto-`config.yml`
fort: `cfgSkills.get()` mischt die Projektebene des Prozess-Arbeitsverzeichnisses
ein, und dieser Pfad darf nicht als Benutzer-Eintrag im Konto landen — sonst
überlebt er jeden Projekt-Vertrauensfilter.

**Projekt-Skills folgen dem Projekt-Vertrauen.** Ein nicht vertrautes Projekt
lädt seine eigenen Skills nicht mehr: `trustedProjectSkills` entfernt jeden
Eintrag mit `level: "project"` **und** jeden, dessen Datei unter dem
Projekt-Root liegt (`customDirectories` trägt `custom:user`, also fängt nur die
Pfadprüfung eine Projekt-`config.yml`, die auf sich selbst zeigt). Globale
Skills bleiben geladen — ein nicht vertrautes Projekt ist eine verengte, keine
lahmgelegte Sitzung. Panel und Sitzung rufen denselben Loader
(`loadSessionSkills`); was wegfällt, nennt eine `info`-Diagnose. Ein Projekt,
das nur eine `SKILL.md` mitbringt, verlangt jetzt den Vertrauensdialog.

Dazu gehörte ein Fix am Sitzungsstart: `/api/agent/new` und die Folge-Routen
setzen jetzt den **Eigentümer** der Sitzung. Ohne ihn war eine frisch gestartete
Sitzung für ihren eigenen Event-Stream unsichtbar (404), und ein Mandant konnte
den gerade vorausgefüllten Chat gar nicht absenden — der Admin sah das nie, weil
der Filter Admins durchlässt.

### Behoben

**Ein Schalter, der nur für den Betreiber schaltete.** `GET
/api/display-settings` las `hideThinkingBlock` über die Prozess-`Settings`.
Geschrieben wird der Wert über `PUT /api/settings` in die `config.yml` des
Aufrufers, gelesen aber wurde die des Betreibers — für jeden Mandanten war der
Schalter damit ein Blindschalter. Die Route löst ihre Settings jetzt mit
`getSettingsForIdentity` auf, wie die schreibende Seite es längst tat.

**Ein fremdes Projekt in der `config.yml` eines Kontos.** Die Registrierung des
Skill-Ordners baute ihre Liste aus `cfgSkills.get()`, und das mischt die
Projektebene des Prozess-Arbeitsverzeichnisses ein. Ein Projekt-Pfad wäre damit
als Benutzer-Eintrag im Konto gelandet und hätte jeden
Projekt-Vertrauensfilter überlebt, weil er dann als `custom:user` gilt. Die
Registrierung liest und schreibt nur noch `getGlobalSettings().skills`.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Nur Chromium.** Jede Messung an der Verwaltung — Laden, Speichern, Löschen,
  der vorausgefüllte Composer — lief in Chromium. Firefox und Safari sind
  ungemessen, und mobil ist die Ansicht nur über die schmale Leiste im selben
  Chromium geprüft, nicht auf einem Gerät.
- **Die Antwort des Recherche-Prompts ist ungemessen.** Belegt ist, dass der
  Text vollständig im Entwurf steht, `{{topic}}` stehen bleibt, der absolute
  Bestandspfad im Prompt steht, der Fokus im Composer landet und nichts gesendet
  wird. Nicht belegt ist, dass ein Modell den Prompt bis zum Ende durchläuft und
  dabei eine brauchbare `SKILL.md` schreibt.
- **`/reload` weitet eine nicht vertraute Sitzung nicht.** Die Skill-Liste wird
  beim Sitzungsstart gefiltert; `reload` ruft `refreshSkills()` der Sitzung, und
  ob das den Trust-Filter erneut anwendet, ist nicht gemessen. Wer ein Projekt
  nachträglich vertraut, soll einen neuen Chat öffnen.
- **Der Trust-Speicher bleibt prozessweit.** Er liegt in der
  Prozess-Agent-Wurzel (`omp-web-trusted-projects.json`), nicht pro Konto. Ein
  Vertrauensklick für ein Verzeichnis gilt damit für jedes andere Konto, das
  dasselbe `cwd` öffnet. Das ist die bisherige Semantik und keine neue Lücke,
  aber es ist eine Aussage über alle Konten und nicht über eines.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1717 pass, 0 fail, 1 skip — 1718 tests, 200 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `UCSVUspSRaf33mqdpGg1R`, 496 files under `.next/static/**/*.js` |
| `bunx eslint components/ app/ lib/ instrumentation.ts hooks/` | 0 problems |

## v0.19.0

Released 2026-10-30.

### Sitzung

**Eine Stunde, gleitend.** `SESSION_TTL_MS` ist von 24 h auf 1 h gefallen, und
`proxy.ts` stellt den Cookie neu aus, sobald mehr als die Haelfte davon
(`SESSION_RENEW_AFTER_MS`, 30 min) seit `issuedAt` vergangen ist. Damit ist die
Stunde die **Leerlaufzeit** und nicht die Sitzungslaenge: wer die Seite offen
haelt, bleibt angemeldet, wer sie eine Stunde nicht anfasst, faellt heraus.

**Was als Aktivitaet zaehlt, ist jede authentifizierte Anfrage** — jeder
Seitenaufruf, jede API-Antwort, jedes `EventSource`-Wiederaufnehmen. Es gibt
keinen eigenen Keepalive und keinen Timer: das Cookie traegt seinen
Ausstellungszeitpunkt selbst, also braucht die Drosselung keinen Serverzustand.
Ein Vordergrund-Tab mit 36 authentifizierten Requests pro Minute bekommt
deshalb nicht 36 `Set-Cookie`, sondern hoechstens eines pro halbe Stunde. Nur
die Cookie-Tuer erneuert: Basic Auth hat keine Sitzung zu verlaengern, und ein
abgelehnter Request erreicht die Zeile nicht — ein gestohlener Cookie laesst
sich also nicht durch Klopfen an ein 401 am Leben halten.

**Die Attribute kommen aus einem Helper**, den Login, Erneuerung und Logout
gemeinsam nutzen: `SameSite=strict`, `HttpOnly`, `Path=/` und host-only bleiben,
`Secure` folgt jetzt der Anfrage. Hinter TLS-Terminierung an — auf dem internen
Klartext-Port `:8788` aus, weil ein `secure`-Cookie dort bei jedem Request
verworfen worden waere. Vorher hat kein Test die Attribute geprueft; jetzt schon.

### Sicherheit

**Der Schluessel der Sitzung ueberlebt einen Neustart.** Bis hierher war er ein
`randomBytes(32)` auf Modulebene, also zog jeder Kaltstart einen neuen und jede
lebende Anmeldung war tot. Das war kein theoretischer Fall: `omp-web.service`
laeuft mit `Restart=always` und einem Healthcheck alle fuenf Minuten, und im
`journalctl` vom 30.10.2026 stehen **zehn** Stopping+Started-Paare an einem Tag
(00:39, 01:18, 01:19, 06:33, 08:03, 09:00, 10:01, 11:01, 13:37, 21:30 UTC) —
mehrere davon im Stundenraster, jeder davon hat jeden offenen Tab abgemeldet.
Das war die Ursache des Symptoms „nach zehn Minuten abgemeldet"; im Code gibt es
keine Zehn-Minuten-Frist fuer das Cookie (die beiden 10-Minuten-Werte im Repo
sind ein Recovery-Code und der Idle-Timeout der Agent-Session).

**Was das kostet, klar benannt:** wer die Schluesseldatei lesen kann, kann
Cookies fuer jedes Konto muenzen, ohne das Passwort zu kennen — der Schluessel
ist ein zweites Geheimnis neben `omp-web-auth.json`. Das ist die Umkehr einer
bewusst getroffenen Entscheidung, und der Preis steht hier, weil er der Grund
dafuer ist, wie die Datei liegt: `0600`, im Verzeichnis der Credential-Datei
(`OMP_WEB_SESSION_KEY_FILE` verschiebt sie), dessen `0700` schon das Passwort
schuetzt. Wer sie lesen kann, ist derselbe Dienstbenutzer, der auch die
Kontendatei und jedes Mandanten-Home lesen kann — es kommt keine neue
Rechteklasse hinzu, nur ein zweites Secret an einem Ort, an dem schon eines
liegt.

**Rotation ist ein `rm` und ein Neustart.** Jeder lebende Cookie stirbt damit,
was der alte Dauerzustand war. `OMP_WEB_SESSION_KEY_EPHEMERAL=1` stellt das alte
Verhalten wieder her: kein File, Salz pro Prozess, Neustart = Logout. Es ist
dokumentiert und getestet, aber nicht der Default.

**Ein Logout widerruft endlich etwas.** Gemessen war der alte Cookie nach
`DELETE /api/web-access/login` weiterhin `200`: es gab keinen Server-Record,
also nichts zu widerrufen. Jetzt haengt der Schluessel an einer
Widerrufs-Epoche je Benutzer (`omp-web-sessions.json`), die der Logout erhoeht;
jede Kopie, die vorher entstanden ist, faellt damit durch die Signatur — auf
jedem Geraet dieses Benutzers. Was weiterhin nicht geht, und was hier nicht
behauptet wird: Basic Auth laesst sich nicht abmelden (es ist ein Header, keine
Sitzung), und die Epoche ist kein Sitzungsprotokoll — es gibt weiterhin keinen
Datensatz pro Login und keine Replay-Sperre.

**Dieses Deploy meldet jeden offenen Browser genau einmal ab.** Die heute
gueltigen Cookies sind mit dem alten, prozessgebundenen Schluessel signiert;
der erste Start mit persistiertem Schluessel kann sie nicht pruefen. Danach
ueberlebt eine Anmeldung die Neustarts, die sie vorher gekostet hat — das ist
der Zweck des Release.

### Nicht geprüft

Stated plainly, because a release note that claims more than what was run is
worse than one that admits the gap:

- **Kein echtes Telefon.** Die Sitzungs- und Erneuerungsmessungen laufen im
  Browser, nicht auf einem Geraet; wie ein mobiler Browser den Cookie ueber
  einen echten Netzwechsel haelt, ist damit nicht belegt.
- **Der IME ist weiterhin nur im Unit-Test geprueft**, nicht an einer echten
  Eingabemethode (unveraendert seit v0.16.0).
- **Die Tauri-Desktop-Shell wurde nicht gebaut.** `src-tauri/` steht weiter auf
  `0.2.10`.
- **Kein Test fuer einen Schluessel, der von einem anderen Benutzer geschrieben
  wurde.** Die Datei wird mit `0600` angelegt und ein `EACCES` beim Lesen ist
  nicht als eigener Fall gemessen — nur der Normalfall und der fehlende Fall.

What was run, in this checkout, on the tree that was committed:

| check | result |
| --- | --- |
| `bun run typecheck` (`tsc --noEmit`) | 0 errors |
| `bun test` (`NODE_ENV=test bun test`) | 1681 pass, 0 fail, 1 skip — 1682 tests, 193 files |
| `bun run build` (`scripts/run-next.mjs build --webpack`) | exit 0, `BUILD_ID` `v-JIHe6I8Y7asOh-4tJfz`, 494 files under `.next/static/**/*.js` |
| `bunx eslint components/ app/ lib/ bin/ proxy.ts test/` | 0 problems |

## v0.11.0

### Layout

**Every project card drew its path backwards.** The path sits in a
`direction: rtl` box, which is what makes the truncation happen at the *start*
so the informative end of the path stays on screen. That same directive
reorders the glyphs: measured in Chromium on 2026-10-21, the leading `/` was
painted at the **end** of the string, so every card in every viewport read
`home/steimmerbyte/workspace/omp-web/` instead of
`/home/steimmerbyte/workspace/omp-web`. Read back per character, the `/` sat at
x=533.1 while the `h` behind it sat at x=302.1 — about 231px out of place.

The path is now wrapped in `<bdi dir="ltr">`, which isolates it as
left-to-right while the box around it stays RTL and keeps truncating at the
start. Measured after the change on the same long path: the visible run is a
contiguous substring of the logical text in the right order (was: not a
substring at all) and it is a suffix of it, so the tail — the part that
identifies the project — is what stays visible. The full path is still in the
`title` attribute, and the DOM text carries no bidi control character, so
copying a path out of a card yields the path.

A LEFT-TO-RIGHT MARK (U+200E) prefix renders identically and was the first
candidate. It was rejected: it is an invisible character in the source, and it
copies into anything the user selects from the card.

**The board rearranged itself after a thirty-second wait.** `GET /api/projects`
measures folder sizes synchronously and can take up to 30 seconds. The skeleton
and the real grid asked for different column rules — the skeleton for a fixed
`repeat(3, minmax(0, 1fr))`, the real grid for
`repeat(auto-fill, minmax(258px, 1fr))` — so the columns could not agree:

| viewport | skeleton | after loading |
| --- | --- | --- |
| 390x844 | 3 × 106px | 1 × 342px |
| 768x1024 | 3 × 145.3px | 1 × 460px |
| 1440x900 | 3 × 369.3px | 4 × 274px |

Both grids now take one shared rule, and the `columns` parameter is gone: it
was a number that had nothing to do with the rule and could therefore drift
away from it. The card's own height moved into `ProjectCard` as
`PROJECT_CARD_HEIGHT` and the skeleton imports it, so the placeholder reserves
the box the card declares rather than a number copied out of a comment.

The loading state also stopped claiming things it did not know. It said
"0 projects · 0 chats" for the whole wait, which reads as an empty board
rather than a slow one; it now shows a bar of the header's own line height, and
the header measures 81.5px in both states.

The category chips are one scrolling strip instead of a wrapping row. The
names are account data from the registry (`GET /api/projects` returns
`file.priorities`, renameable per account), so their width is not known before
the answer arrives — and it is what decided how many rows the chips took.
Measured at 390x844, five categories wrapped the chips into two rows and put
the first card 38px lower than it had been a moment earlier; at 768x1024 the
same happened at a different name length than anyone would have predicted. The
strip is `flex-wrap: nowrap` and scrolls sideways when the chips do not fit, so
its height is one line whatever the data says. Measured after the change at
390x844, 320x800, 768x1024 and 1440x900, with one, three and five categories
in use: the bar's height, the search field's position and the first card's
position are identical before and after the load in all twelve combinations.
Nothing is reserved for categories that are not in use.

The skeleton cannot know how many *groups* there will be — `priorities` is
empty until the same response that brings the projects — so the board shows two
groups while loading and up to five afterwards. The first group stands still;
the content below it grows because the answer was longer than the placeholder,
not because two rules disagreed. That is what `ProjectGridSkeleton`'s docstring
says now, replacing a sentence that claimed the opposite of what the code did.

All of it is pinned by `components/projects/ProjectCard.path-order.test.mjs`,
which mounts the components in jsdom and asserts what they produced. It fails
on the pre-fix code — checked by re-introducing each defect: 0 pass, 4 fail.
Two of its assertions are about properties of the DOM and not of the layout
(the path's character order, the identity of the two grid rules); the ones that
are layout — where the first card stands, how tall the strip is — are proved in
a browser, because jsdom has no line boxes.

**Still open: the thirty seconds themselves.** `GET /api/projects` measures
folder sizes with `du` synchronously, eight at a time, before it answers
(`lib/project-size.ts`: 10s per project, `ceil(n/8) * 10s` worst case). The
board now looks the same throughout that wait, but it is still a wait: nothing
in this change shortens it. Moving the measurement off the request is a
different piece of work.

### Settings

**The settings window cut off part of its own content, with no scrollbar to
show for it.** `.window` is `display: grid` with `grid-template-columns` but no
`grid-template-rows`, so its single row was an implicit `auto` row — sized by
its content — while the box was bounded by `height`. The row grew past the box
and `overflow: hidden` cut it away. `.content` reported `scrollHeight ==
clientHeight` and therefore believed it was complete, so nothing scrolled.

Measured 2026-10-21 on a production build, Chromium 1237, with the Models
section open:

| Viewport | `grid-template-rows` | `clientHeight` | Cut off | Buttons below the bottom edge |
|---|---|---|---|---|
| 390x844 | 967px | 826px | **141px** | **28** |
| 1440x900 | 910.5px | 858px | **53px** | **7** |

`document.elementFromPoint` on the centre of one of those buttons returned the
`SettingsConfig_backdrop`, not the button — on the phone the hit point was
outside the viewport entirely. The affected controls are the model reasoning
selectors (`inherit`, `off`, `auto`, `minimal`, `low`, `medium`, `high`) and
the nav entries at the foot of the sidebar.

`grid-template-rows: minmax(0, 1fr)` bounds the row to the window. After it the
same two viewports measure 826px and 858px, `.content` ends exactly on the
window's bottom edge, 0 buttons lie below it, the window itself no longer
scrolls (`clientHeight == scrollHeight`), and `.content` scrolls internally.
`.sidebar` and `.nav` need no `min-height: 0` for this — they are grid items
stretched onto the bounded row, and `.nav` measures `clientHeight` 730 against
`scrollHeight` 871 and scrolls. Adding it changed nothing measurable.

### Data loss

**A change made while the folder sizes were measured was lost.** `GET
/api/projects` measured the sizes inside the request and wrote the result back
afterwards — but it wrote back the registry it had read *at the start* of the
request. A `PUT` in between, a changed priority, a todo counter or a status,
was silently overwritten by that stale snapshot. The window was as wide as the
measurement: 20,5 s for the 18 roots of a real registry (measured 2026-10-22),
and up to 90 s when the 30 s per-folder budget is hit in all three serial pool
rounds (a calculation from the constants, not a measurement).

The measurement now runs in the background, and the run reads the registry
**again** immediately before it writes and applies the measurement to that
state — `applySizeMeasurements` touches the size fields (`sizeBytes`,
`sizeMeasuredAt`, `sizeIsLowerBound`) and nothing else. The window between read
and write is milliseconds instead of
twenty seconds, and a project that was deleted in between is not written back
at all. The regression test was written first and was red against the old code
(`'now' !== 'later'`): `app/api/projects/size-race.test.mjs`.

**Deleting a project could destroy the omp installation.** On 2026-10-20 a test
ran `DELETE /api/projects/home/steimerbyte/.omp` against the dev server and lost
130 chats. `isProtectedProjectRoot` did not fire, and the reason was structural:
`getUserHome()` returns `/` for an **admin**, so every home-derived rule was
evaluated against the filesystem root, where `/home/steimerbyte/.omp` sits at
depth 3 — outside the depth-1 rule that normally protects `~/.omp`. Measured
before the fix: `isProtectedProjectRoot("/home/steimerbyte/.omp", "/")` was
`false`; for a non-admin it was `true`. The protection was a coincidence of the
identity's home pointing at the right tree.

- The omp runtime directories are now refused **by their resolved path**, from
  `getAgentDir()` / `getConfigRootDir()` / `getSessionsDir()` and from any path
  passing through a `.omp` segment — for every identity, admin or not. The
  answer no longer depends on what `getUserHome()` returned. Both the resolved
  config-dir name and omp's default `.omp` are matched, because
  `getConfigDirName()` follows `PI_CONFIG_DIR`.
- An **ancestor** of the home and **any account's home directory** are refused
  too. `/home` measured `false` before: it is nobody's home, and no rule
  reached it.
- `protectedRootReason()` gained `omp-runtime`, `home-ancestor` and
  `account-home`, and `DELETE /api/projects/…` reports the reason next to
  `code: "protected"`. "Pick a different folder" and "this is the running
  installation's own state" are different sentences and the UI now tells them
  apart.

**Every other write on a protected folder is refused as well.** Delete, create
directory, rename, move and copy under the file explorer ran their filesystem
call first and only asked afterwards — so a rename that would have landed on the
agent directory was already irreversible once the guard answered. Each of those
handlers now asks before touching anything, and asks twice where it takes a
source and a target.

**Deleting a project now states what it would destroy first.** `GET
/api/projects/[…root]` returns the chat count, the recursive entry count and
whether a confirmation is required, under the same guards in the same order as
the delete. At ten or more chats the delete is refused with `409
confirmation-required` until the request repeats that number in
`x-omp-delete-confirm`; a number that no longer matches answers `409
confirmation-stale`. A boolean "confirmed" cannot tell "the user saw 3" from
"the folder holds 130".

### Sign-in

**The native Basic-Auth dialog is gone.** A browser without a valid session
cookie now gets a `302` to `/login` and the styled form, and nothing else.
Two things caused the dialog and both are removed from `proxy.ts`:

- The inline NGINX-style page that `unauthorizedPage()` returned as the
  non-navigation fallback is deleted. Nothing referenced it outside the branch
  that answered with it.
- `WWW-Authenticate` can no longer reach a browser. It is withheld from any
  request carrying Fetch Metadata — `Sec-Fetch-Mode` or `Sec-Fetch-Site`, which
  every browser sends on any request and no CLI sends — so a header that
  cannot arrive in a browser cannot open a dialog, whatever a future engine
  does with a `401` on an XHR.

**What did not change, for scripting clients.** An unauthenticated `/api/*`
request is still refused with `401` and the same body:

```bash
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/api/whoami   # 401
curl -s http://127.0.0.1:8080/api/whoami | jq -r .error                 # Authentication required
curl -u omp:'…' http://127.0.0.1:8080/api/whoami                          # 200
```

The challenge header itself is still sent to callers without Fetch Metadata, so
`curl --anyauth` and the Go/Java/Rust stacks keep working unchanged. Two
behaviours are worth knowing when a script reads a *page* URL rather than an
API one:

- `curl -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/` now answers
  `302`, not `401` — bare curl sends no fetch metadata and is read as a
  navigation. Use `-L` to follow it, or point the check at an `/api/*` route.
- `unavailable` still answers `503` and still answers `503` on `/api/*`, and a
  rejected request still refuses the same paths as before. Only the *form* of
  the refusal moved.

### Animations

- **The login scanline ran once and then went quiet for good.** Reported as
  "the animation on the login card is broken". It was not broken — it was a
  mis-timed loop, and the two read the same to the person looking at it.
  Measured in Chromium against production (card 470×410, the band's pixels
  compared against the parked state, both themes):

  | animTime | before | after |
  | --- | --- | --- |
  | 0 – 2400 ms | travelling, peak deviation 396 (light) / 366 (dark) | travelling, 3 runs of 2100 ms each |
  | 2400 – 3200 ms | — | rest, 1100 ms |
  | 3200 – 5600 ms | **nothing to see**, deviation 0 | travelling |
  | 5600 – 6400 ms | — | rest |
  | 6400 – 8800 ms | **nothing to see**, deviation 0 | travelling |
  | 8800 – 9600 ms | — | rest |
  | after | finished, `fill: both`, still forever | finished, still |

  The old cycle was 2.4 s travel against 4.8 s rest at
  `iteration-count: 1`, so 4.8 s of a 7.2 s cycle — two thirds — showed
  nothing, and after the single run nothing ever again. The rest was not calm:
  the parked band measures 15 (light) and 10 (dark) against 255 against bare
  panel, so a viewer got a card that stood still and read it as a failure. The
  cycle is now 3.2 s at 75 % travel and 25 % rest — the same ratio
  `@keyframes omp-shimmer-wash` uses — and runs three times, so 20 of the 20
  sampled frames in the first two seconds after page load are moving, in both
  themes.

  What did not change, and was checked rather than assumed: the card still
  stands still. The band is on `::after`, which carries `pointer-events: none`
  and changes no box, so the bounding box is **one** value over 591 sampled
  frames across 9.8 s — `425.72,250,482.56,400`, identical while the band is
  in motion — and all 15 `locator.click()` calls across the cycle pass in
  69–78 ms. It is also still finite: `iteration-count: 3`, never `infinite`,
  because the card standing still at the end was the point of the original
  change. The reported break was not in production either: the CSS module
  hashes served there (`login_scanline__BO0D1`, `login_login-scanline__CMDUD`)
  are identical to the local build's, and the runtime behaviour matched frame
  for frame.

**`motion` is now the single animation source.** The `.omp-*` classes and their
eighteen `@keyframes` are gone from `app/globals.css`; every moving surface now
runs through `components/motion/`. The duplicated `session-info-pop` keyframes
that lived in an inline `<style>` block inside `AppShell` are gone with them.

- **A global switch: Settings → Animations.** Full, Reduced or Off. It is stored
  as `omp-animations` in `localStorage`, deliberately not as a `/api/settings`
  key — that route projects a schema out of the pinned
  `@oh-my-pi/pi-coding-agent`, so a new path there would mean patching a
  foreign package for a value the server never reads. Off stands still
  regardless of the OS setting; Reduced defers to `prefers-reduced-motion`.
  Changing it takes effect without a reload, and `hooks/useTheme.ts` reads the
  same attribute so a theme change does not wipe while everything else stands
  still.
- **Loading states are no longer blank text or nothing at all.**
  - A session that is still loading shows three skeleton lines instead of a
    bare "Loading session" string.
  - The file explorer shows ten skeleton rows instead of "Loading files…", and
    the gear that appears while a directory opens now turns. It was rendered
    without any animation before, on a path the user takes on every folder
    click.
  - The terminal's "connecting…" chip runs as a shimmer, and the status dot in
    the terminal menu pulses while a session is running instead of standing
    still. Its colour is now `var(--success)` rather than a hard-coded hex, so
    an imported theme applies to it.
  - The models, skills and plugins detail panels render skeletons instead of
    leaving the whole area empty.
  - While the agent writes a message, a three-dot shimmer runs under it. That
  separates "the agent is thinking" from "the agent is writing" — previously
  only the first was visible.
- **The press feedback lost a distinction that no longer exists.**
  `.omp-press-scale` was needed because a CSS keyframe overwrote `transform`
  outright and clobbered an element's own rotation. Motion composes transforms,
  so it is now the same `whileTap` as the plain variant.
- SMIL `<animateTransform>` on the subagent spinner is replaced by motion.
  SMIL and motion on the same node fight each other.
- **The shimmer is on every surface now, for loading and for pop-up.** Two
  things had to be fixed for that to be true, and neither showed up in the code
  review:
  - The loading placeholder set `background` as a shorthand, which overwrote
    `background-image` — the gradient itself — so the shimmer rendered as a
    flat block. It is `backgroundColor` now.
  - The wash ran at 26 % accent and was invisible against the panel colour in
    both themes. It runs at 46 % with a light core, and it follows the active
    theme either way.
  - A panel that pops up now plays a one-shot wash on the way in. Rising and
    un-blurring alone says "it appeared"; the sweep says "it arrived". The
    endless variant belongs to loading surfaces only — on a finished panel it
    would never stop.
  - The plugins list, the access and account panels, and the two top-bar
    panels (system prompt and language) showed plain text or rendered as bare
    elements with no entrance at all. They shimmer now.
  - **The endless wash now ends.** It circles once, runs out, and only then
    begins again — on the login page and on every panel, since they share the
    one rule. The cause was not the looping but `background-repeat`, which the
    rule never set and which therefore defaulted to `repeat`. The band is a tile
    twice the element's width whose gradient is transparent over its outer 10 %
    at each end, which paints [20, 180] of each tile and leaves a clear gap of
    40 percentage points before the next tile's paint begins. The element's own
    window is 100 points wide, and a 100-point window cannot fit inside a
    40-point gap — so the neighbouring tile always closed in behind the band
    and refilled what it vacated, and the old travel had no empty moment
    anywhere in it. Travelling further could not have helped. The darkest point
    of that run was 0.19 against the band's 0.46, at 150 % of the way through,
    and that is a dim position rather than a cleared one.
    `background-repeat: no-repeat` is the condition for the run's endpoints
    being empty at all, and therefore for a rest existing between two runs: the
    run is now 190 % → -90 %, measured peak 0.0000 at both ends against 0.4600
    at the midpoint. The fade is the gradient's own transparent tail, measured
    decaying 0.38 → 0.27 → 0.16 → 0.05 → 0 across the last quarter of the run, so
    it needs no second `opacity` claim on the same pixels. The last quarter of
    the 1.6 s cycle is a rest: at 0.4 s it reads as a deliberate beat between
    passes, where a shorter one would be integrated back into continuous motion
    and a longer one would read as finished. Only the band rests — the surface
    underneath is the skeleton, the badge or the label, so a loading panel is
    never an empty one. `SHIMMER_DURATION` still rules the timing: the 75 % is a
    share of the cycle, not a second duration.

**Not verified in this release.** Stated plainly, because a release note that
claims more than was tested is worse than one that admits the gap:

- The sandbox was exercised on one host, on Linux, with `bubblewrap` present
  and unprivileged user namespaces enabled. The `userns-disabled` and
  Windows branches are covered by type and by the refusal contract, not by a
  run.
- The Docker image was built and `command -v bwrap` was confirmed inside it.
  The container was not started against a real multi-account setup.
- A working directory outside the account's home is now refused. If a
  deployment relied on opening a terminal in such a directory — an
  `~/omp-cwd-*` grant, for instance — that terminal will now be refused with a
  remediation instead of opening. Bind it deliberately rather than expecting it
  to keep working.
- The animation switch itself has **not** been exercised through a browser. The
  mode mapping, the fallback on an invalid stored value and the storage/DOM
  round trip are covered by `components/motion/motion.test.mjs`; the rendered
  motion is not. Verify it on a real session before relying on it.

### Gradient border

**The chat input can wear a rotating gradient border while an agent works.**
The ring is drawn around the composer bar, its colours turn, and it is gone
the moment the agent stops. It is a new look, so it is **off by default** and
the user switches it on in **Settings → Animations**, where the whole group
lives: a switch, five colour presets, four colour pickers, a slider for the
width, one for the rotation speed and one for the glow.

The defaults are a **6 px** ring, a **2.4 s** turn, the **Omphie** palette
(amber, green, blue, violet) and a glow at **0.25** with a **4 px** blur. The
rotation runs **only while an agent is working** — a running shell command
does not light it up, because the busy state of the surface and the state of
the agent are not the same thing. The colours, the width, the speed and the
glow are stored in `localStorage` under `omp-gradient-border`, in this browser
only, next to the other surface preferences.

The ring is a band, not a frame. It lies outside the bar and covers the one
pixel border the bar has, and it reaches **no pixel into the padding** the
text lives in, at any width — the bar's box is the same with and without the
ring, measured. That took the geometry apart: the containing block of an
absolutely positioned layer is the **padding box** of its positioned ancestor
and not the border box, so the offsets have to be the width plus the border
on both sides. The formula lives in
`components/motion/gradient-border-settings.ts` and
`components/motion/gradient-border-settings.test.mjs` holds it down.

**A colour that vanishes on white is a colour that is not there.** The first
palette was measured against the two surfaces the bar stands on, and its green
reaches **1.34:1** against white — invisible as a line. A second palette,
**Omphie Light**, carries the same hues with depth: the four colours reach
3.19:1 at the weakest against white and keep 3.11:1 against the dark
surface. The glow was pulled back to 0.25 and its blur to 4 px for the same
reason: at the earlier values the halo, not the ring, was what the eye saw.

The rendered motion was measured in Chromium: two frames 1.5 s apart differ in
**4 411 of 17 661** pixels of the ring zone and in **none** of the 22 230
pixels of the surface inside the bar.

### Terminal

**Tenant shells run in a user namespace.** `lib/sandbox.ts` builds a
`bubblewrap` argv whose only bind is the account's own home, and
`lib/terminal-manager.ts` replaces the shell command with it. Measured: a
foreign home answers `No such file or directory` rather than `Permission
denied`, `/etc/shadow` stays unreadable, and `uid=0` inside the namespace is
not host root. The OS-user-per-account route was measured and is unavailable
on the target host — no root, no sudo, `setpriv` answers `setresuid failed` —
and the namespace has the property that route would have broken: an
unprivileged namespace maps the fake uid back onto the service account, so the
service can still read and clean up after a tenant.

- `sandboxed` is now part of `GET /api/terminal` and `GET /api/terminal/<id>`.
  Without `bubblewrap` or with user namespaces disabled the shell still opens,
  unconfined, and the flag is `false` — the key is always present, never
  absent, so a client does not have to tell "not isolated" from "unknown".
- A working directory outside the account's home is refused as
  `cwd-outside-home` with a remediation, rather than passed through to fail
  later as `[Process exited with code 1]` in the SSE stream. A username that
  would escape its path segment is refused as `bad-username` instead of
  borrowing the unrelated `no-home` reason.
- Bind sources that the host does not have are skipped. `bwrap` aborts on a
  missing `--ro-bind` source rather than ignoring it, so a host without
  `/lib64` previously lost the terminal entirely.
- The Docker image installs `bubblewrap`. It is the one host where every
  terminal otherwise took the `bwrap-missing` branch.

### Quick phrases

**Saved texts are one click deep in the composer.** A phrase carries a button
label and, separately, the text to insert. Each configured phrase renders as a
button row above the input field; one click inserts its text **at the cursor
position**, keeping the text to the left and right of the caret untouched. The
full text is the button's tooltip, so a short caption can carry a long or
multi-line insertion.

- Managed in Settings → Quick phrases. The list is the button order; there is
  no separate sorting, grouping or shortcut layer, by design.
- **The list is stored on the server, one file per account.**
  `app/api/quick-phrases/route.ts` (GET/PUT) follows the `models-config` route:
  `requireIdentity`, `403` in both handlers, `415` without a JSON content type.
  The file is `omp-web-quick-phrases.json` inside
  `resolveTenantAgentDir(identity)` — the same directory the trust store uses —
  written with `writePrivateFileAtomicSync` (`0o600`, temp file plus rename).
  The path is checked with `isPathWithinRoots` **before** the directory is
  created, so a refused request leaves nothing behind in a foreign home.
  A `localStorage` list followed the browser, not the account: a second browser,
  a private window or a different workstation showed a different set, and
  changing machine lost it silently. The agent never reads these phrases, so
  they still do **not** go through `/api/settings` — that endpoint projects a
  schema owned by a pinned package, and extending it would mean patching
  `node_modules`.
- **Existing phrases migrate without loss.** At the first server fetch, if no
  file exists yet, the phrases from `omp-quick-phrases` move to the file. The
  defaults are seeded only when *both* legacy keys are absent — the same rule
  the old seed used, and for the same reason: overwriting a list the user
  wrote, at the moment of the first read, before they ever see it, is the worst
  thing a seed can do. The legacy keys are cleared after the `PUT` succeeds, so
  a server that goes down in between leaves the phrases in the browser to be
  offered again.
- A phrase without a non-empty `text` is dropped on read and on write: a button
  that inserts nothing is a silent malfunction. An empty label is allowed and
  falls back to the text, shortened to one line.
- The row does not wrap. On a 390 px screen with twenty phrases it stays a
  single 18 px-tall line that scrolls horizontally (measured: `scrollWidth`
  1540 vs `clientWidth` 330), so every phrase remains one click deep instead of
  costing three rows of transcript height.
- **Typing writes once, not once per letter.** The settings section debounces
  400 ms and additionally writes on field blur and on dialog close, so closing
  without touching anything else still persists. Delete and Add bypass the
  timer: a delete that waits for a debounce window looks to the user like the
  row came back.
- A failing server does not clear or freeze the view. The last list the user
  saw stays on screen and the settings section says what went wrong; a failed
  request is retried on the next load. The first fetch is single-flight, so
  composer and dialog mounted together cause one request, not two.
- The button label is user content and is never translated; only the settings
  section's own strings are.
- Seven defaults are seeded on the first fetch when there is nothing to
  migrate: `Research`, `Compare`, `Verify`, `Explain`, `Review`, `Tests`,
  `Fix`. The first three reach outward — they research a topic or compare
  options instead of talking about the code in the window, which is why they
  work with an empty input field. **Seen once, never again:** the existence of
  the file is what decides, not the list contents. Delete all seven and they
  stay gone, on every tab, every browser and across reloads. A file that exists
  but is empty is a decision, and an unreadable file counts as existing too —
  neither is topped up.

### Accounts

- Uploads in the file explorer land in the directory the user is looking at,
  not in the project root. `cwd` was passed down the upload chain where the
  current browse position was meant.
- Account creation checks `OMP_WEB_HOME_ROOT` before it creates anything, so a
  failure names the variable to set instead of surfacing a raw `EACCES` from
  `mkdir`. An existing, writable root is accepted even when its parent is
  read-only, and a root writable through group ownership is no longer
  refused.

### Interface

**The file explorer's separator line no longer crosses the tree on a phone.**
Reported as "the separator lines are too far up, and as long as I navigate
they should not be there at all". Measured in Chromium at 390×844 against the
big explorer window, the tree area was 120px tall — the minimum from
`TREE_MIN_HEIGHT` — and the section's `border-bottom` landed at y=305, which
is inside the sixth tree row (302–326), so the line ran straight through its
text. The cause was a feedback loop: on narrow viewports the section was
content-sized (`flex: 0 0 auto`, `max-height: 40vh`), so its height depended
on the tree and the tree's own height measurement (`measure()` in
`FileExplorer.tsx`) depended on the section. The loop settled at the
minimum, and the line moved with the tree whenever the listing changed.

The section now takes the space it has (`flex: 1 1 auto`) instead of the
space its content needs, and the line is gone. Measured after the change at
the same viewport: the tree is 611px tall, all 20 rows are inside it, and no
border crosses any row. The line also had nothing to separate — the tree is
the content of its own tab, and the two-column arrangement on a desktop puts
no line between tree and file view either. The desktop layout is unchanged.

**The download button in the file explorer is always there.** It was rendered
only while the row was hovered and positioned absolutely over it, so a
download was reachable by pointer but not discoverable, and the overlay could
cover the file name it belonged to. Every file row now renders the anchor in
the normal flow with `flexShrink: 0`, and the row text gives way with an
ellipsis instead. The remaining hover-only buttons (image preview, mention)
derive their right offset from the same row-action constants, so they keep
their place without a second hardcoded inset, and the dead archive-specific
branch is gone.

### Projects

**The dashboard measured the folder sizes inside the request, and the board was
empty for twenty seconds.** `GET /api/projects` ran `du -sb` per project before
it answered — eight at a time. One measurement of the 18 roots of a real
registry takes **6,9 s to 20,5 s** (three runs over identical paths on
2026-10-22 on the dev host: 3 pool rounds, 11 of 18 folders measured, 7
without a size, 51,97 GB in the measured folders; the spread is the page cache
of the filesystem, not the code), and the endpoint answered only after it. The
board showed nothing at all for those seconds: not a spinner, not a partial
board.

The measurement runs in the background now (`lib/projects-sizes.ts`). The
request answers with the last known size at once, the run replaces it when it
is done, and the client picks it up from the new `GET /api/projects/sizes` — a
cheap endpoint that reads one small JSON file instead of starting a git
process per project. The same route answers in 0,13 s to 4,39 s now (median
1,21 s over ten requests, same server, same registry), 0,69 s to 1,37 s while
a background measurement is running. The old code answered in 5,0 s with a warm
cache and 52,0 s with a cold one.

**The same change, verified in production.** Deployed on agent-pc and measured
there, with five projects and the same commands before and after: the cold run
answered in **2073,3 ms** before the change — the measurement ran inside the
request — and the route answers with a **median of 2,95 ms** now. The sizes are
in the payload either way, with the same values, none of them marked as a lower
bound. A deliberately forced stale cold run on the new build was **not** taken —
the sizes were only 54 s old at first access — so the numbers show the request
without a measurement step, not a cold run measured end to end. The full
numbers, the measurement environment and what was *not* verified are in
`docs/spec.md`.

**The size cache expired faster than it could be filled — and it never
expiryed at all.** `SIZE_TTL_MS` was 30 seconds against a measurement that
takes 6,9 s to 20,5 s, so every request found the previous result already
expired and started a new `du` swarm — per request and per open tab. It is
five minutes now. The run is not on a timer but request-triggered, so the load
is not "every TTL" but "every time somebody opens the dashboard": one run
costs up to 20,5 s of eight parallel `du` processes, 6,8 % of the five
minutes, and a closed dashboard costs nothing at all, because no request comes
in and no run starts. With the old 30 s it would have been 68 % on every open
inside a minute. The number stands in the comment above the constant, with the
measurement and the calculation, and `lib/projects-schema.test.mjs` asserts the
same value.

The old rule that decided this was worse than the TTL: "no size" counted as
"stale", and seven of the eighteen folders have no size. So `stale.length` was
never zero, the TTL was never reached, and every single request measured
again. The rule now looks at the timestamp — a measurement that failed has a
timestamp, and it is an answer, not a promise.

**The four biggest folders had no size at all, and now they do.** The
per-folder budget was 10 seconds, and in the measurement above four of the 18
roots hit it: `workspace/omp-web` (10 115,9 ms), `workspace/AGENT`
(10 032,5 ms), `tmp` (10 006,8 ms) and `workspace` (10 004,7 ms) — among them
the project that was being worked on. The budget used to protect the *request*,
which waited for the measurement; nobody waits for it any more, so the budget
now only bounds the background work, and what it costs is the size of the
biggest folders. It is 30 seconds now, which turns a cold run of 18 roots
into up to 90 s (three serial pool rounds of 30 s) — the client's poll window
covers that, and it is derived from the budget rather than guessed next to it
— while a warm run is unaffected (0,16-4,81 s per folder). **16 of the 18
folders have a number now**; the two that have none are roots that do not
exist on the disk, and one of the sixteen is a lower bound. The number is
asserted in `lib/project-size.test.mjs`.

**What makes the measurement expensive is the number of tree entries, not the
number of bytes.** The comment in `lib/project-size.ts` used to say that a
2,4 GB folder takes visibly longer to measure than a 40 MB one. Measured over
15 folders on 2026-10-22, with a linear fit each:

```
t(Bytes)  = 924,95 ms + 2,085e-7 ms/Byte * S      r2 = 0,334
t(Inodes) = 270,13 ms + 0,0212 ms/Inode * I        r2 = 0,919
```

`tmp` holds 20,82 GB and is measured in 0,52 s, because it has 27.518 tree
entries. `omp-web` holds 2,41 GB and needs 4,47 s, because it has 131.766.
`du` walks the tree and stats the entries; it does not read the contents. And
because 11 of the 18 roots lie inside other roots, the workspace tree is
walked **nine times** — nine passes over 487.348 entries. That is also the
argument for the traversal that was rejected: one pass instead of nine saves
not bytes but inode traversals.

**"No size" is an answer, and the card says which one it is.** A folder that
could not be measured is not "not measured yet": the attempt happened, the
answer is "no size", and the next attempt is due when its TTL expires. The
card draws the states apart: "Measuring..." while the number is still owed,
"Size unavailable" when there will never be one, and a "≥" when the number
is a lower bound because `du` could not read part of the tree.

With the 30 s budget, **16 of the 18 folders of the measured registry have a
number and 2 have none** (two roots that do not exist on the disk). "Seven
without a size" was the state of the old 10 s budget, not of this one.

**A folder with an unreadable subdirectory kept the number `du` had computed
and threw it away.** `du` cannot list one subdirectory, prints the error on
stderr and exits 1 — and still prints the total of what it could read.
`execFile` throws on the non-zero exit and throws the stdout away with it, so
every folder with one unreadable subdirectory lost its size even though `du`
had measured it; `/tmp` was only the everyday case. On this host `du -sb
/tmp` exits 1, prints `16830164\t/tmp` on stdout and the permission error on
stderr. The number is kept now,
and it is kept as what it is: a **lower bound**, because the unreadable part
was not counted. The registry carries that as its own field
(`sizeIsLowerBound`), and the card shows a "≥" and a tooltip. A number that
looks exact and is not would be worse than no number.

**The poll window is derived from the measurement, it does not stand next to
it.** The poll has to outlast the measurement it waits for, and the worst case
of a measurement is `ceil(projects / 8) * 30 s`, because the pool rounds are
serial. With a fixed 60 polls of 2 s the window was 120 s and the worst case
of 40 projects was 150 s: the client gave up while the measurement was still
running, and the card kept the old value — and nothing noticed, because the
two numbers were tested separately. The window is now a function of the
project count (`sizePollLimitFor`), derived from the same constants the
measurement uses, and `lib/project-size-poll.test.mjs` holds the *relation*:
it derives the worst case from `MAX_PARALLEL` and `SIZE_TIMEOUT_MS` and
checks that the window covers it. For the 18 projects of the measured
registry that is 3 rounds of 30 s = 90 s = 45 polls plus the reserve of 15 =
60 polls — the number the design named, as the outcome of the derivation
rather than its input.

**After the poll ends, the size stands, and the card says how old it is.** The
poll does not continue in a slower rhythm: that would trigger server-side
measurement runs again, so the same `du` load as before, only in another
cadence. One run costs 6,9 s to 20,5 s of eight parallel `du` processes; a
poll every minute would mean one run per TTL for as long as the tab is open —
6,8 % of the filesystem, continuously, for a number nobody is looking at. The
old code measured on *every* request, so this is still far below that, but
"far below" is not a reason to keep reading. The size on the card is
therefore the size of the last measurement, and once it is older than the TTL
the metric says so ("Size · 2 h ago").

**The rest of the request was never the expensive part.** Measured with 211
sessions on 2026-10-22: the session list 1492,9-3823,6 ms cold and 0,1-0,2 ms
warm, reading the registry 1,8-2,3 ms, `resolveProject` 0,2-0,3 ms (2 git
processes), `isVisibleTo` 0,4-0,6 ms; 16 git processes in all, 14 of them from
the session list. The floor of `GET /api/projects` is the session list — cold
~1498,8 ms, warm ~2,9 ms — and the sizes were 20,5 s on top of it.

**The sizes endpoint answered about folders the board hides.** `GET
/api/projects` filters its cards to the folders the account may see, and
`GET /api/projects/sizes` did not: it read the same registry and reported
the size and the measurement time of every root in it, including the ones the
board deliberately hides — and the client could not tell that the folder
exists at all. The filter now lives in one place (`visibleProjectRoots`,
`lib/projects-guards.ts`) and both routes use it. It also applies to
`pending`: a hidden folder that owes a measurement no longer keeps the client
polling for two minutes for a number it will never be shown. Measured cost:
about 1,7 ms per request (30 requests in 60 s against the dev server: median
0,0840 s with the filter, 0,0835 s without).

**The poll window was two seconds short at every wave boundary.** The window
has to outlast the measurement it waits for, and the worst case of a
measurement is `ceil(projects / 8) * 30 s` because the pool rounds are serial.
The derivation counted the polls instead of the span — the first poll fires
at t = 0, so 60 polls cover 59 intervals, 118 s, not 120 s. At 25 projects
the run needs 4 rounds (120 s) and the client gave up while it was still
running; nothing noticed, because `pending` was never asked again. The window
is now derived from the span, with a reserve of one whole wave (the project
count can grow while the run is in flight) and one interval: 18 projects get
**62 polls** (122 s of span) instead of 60 (118 s). The test holds the
relation itself, including the wave boundaries — the wave count jumps at 9,
17, 25, 33, … projects, and at every one of those the window of the count
below still carries the count above.

**A failing poll said nothing.** The poller reported its errors to an
`onError` that nobody had passed, so a 500 from the sizes endpoint produced
60 silent polls over two minutes and cards that sat on "Measuring..." with no
explanation. The dashboard now hears the error: the board shows it and the
cards name it instead of waiting in silence.

**The sizes on the cards overlap, and that is not a bug.** `du -sb` on a
parent counts the bytes of its children: `workspace` (20,37 GB) contains the
bytes of the 8 project roots below it, and `.omp` (4,95 GB) contains
`.omp/plugins` (1,21 GB). The sum of the sizes on the cards is therefore
counted twice and is not a total of anything. The semantics stay as they are —
the card shows the size of *that folder* — and `docs/spec.md` says so now for
the reader. A single traversal for the whole tree (`du -sb --max-depth=1`)
would remove the cost driver: the tree is walked nine times, because 11 of the
18 roots lie inside other roots. It would change what the number *means*,
though, which is a decision about the card and not a refactoring.

**A project view instead of a folder browser.** A new top-level view lists the
projects an account works on, with size, priority and todo progress, and can
create, rename and delete them. The registry is a JSON file per account in the
agent directory, following the existing `omp-web-quick-phrases.json` pattern and
the same atomic private write, so one account never sees another's list.
`GET`/`PUT /api/projects` reads and writes it, `DELETE /api/projects/[root]`
removes one entry.

- Deleting a project **checks the protection rule before the first write** and
  then hands session and folder removal to the existing handlers rather than
  reimplementing their cascade. Re-implementing it would duplicate
  `requireSessionAccess` and its deliberate 404-on-foreign-session answer, and
  the identity headers have to travel with the delegated request or the handler
  sees an anonymous one.

**The Projects button now shows the Projects view.** Clicking it pressed the
button and then rendered nothing. The view was gated behind "no chat is open",
but the sidebar adopts a working directory at startup, so a chat is open from
the first moment and that condition was never true again — the panel was dead
code behind a live button. Loading `?view=projects` fell back into the chat for
the same reason after a moment. The view now depends only on the active view,
and the directory chosen at startup no longer steals the initial selection away
from the URL. Choosing a session, starting a new chat or switching the working
directory returns to the chat explicitly instead of by accident.

**Creating a project no longer answers 405.** "New project" posted to
`/api/projects`, which only had a read and an update handler, so the dialog's
submit always failed. The create handler exists now, behind the same identity,
path and protection checks a delete gets, and refuses a name or target that is
already taken instead of silently writing over it. Creating a folder is an
ordinary per-account action, so it needs no admin role.

### Sign-in

The login field no longer arrives pre-filled with `omp`. The value was a
hardcoded state initial value, so the form suggested one account name to
everyone and a user had to clear it before typing their own.

## v0.9.0

The first release of the independent distribution. 98 files, +13,793/−352,
43 commits. Everything below exists only here.

### Security

**A client-supplied header granted full admin access.** `proxy.ts` set the
identity headers on a path that only ran when an identity already existed, so
on an unlocked server — the default, and the state of the machine this was
found on — the client-supplied `x-omp-admin: 1` survived into the route and
`owner-guard.ts` let it through without an ownership check. A forged header
plus an arbitrary username gave arbitrary write via another account's shell.
Found by execution, not by reading: `curl -H 'x-omp-user: root' -H 'x-omp-admin: 1'`
listed `/etc` with status 200.

**A refusal that had two causes.** The write boundary that keeps an admin from
writing `/etc` was verified by mutation, not by watching refusals. Such a file
is refused for two independent reasons — the root filter and the fact that it
sits in no project — so a test that only checks the refusal sees neither. The
coverage asserts the filtered *set* instead.

**Account names are validated before any directory is created**, so `../etc`
never becomes a path segment.

### Accounts

- Real per-account access replacing the single credential: an admin creates
  accounts, each gets its own home, `models.yml`, `config.yml`, sessions, and
  terminals.
- File access is a per-account root set rather than one process-wide allowlist.
  `/` and `OMP_WEB_ALLOWED_ROOTS` are added in the admin branch only.
- Admins can read `/etc` but not write to it — the write boundary is
  deliberately narrower than the read one.
- A foreign session or terminal answers `404`, not `403`, so a probe learns
  nothing about whether the id exists. The `agent/running` snapshot and its SSE
  stream filter too; they publish the ids the rest of the API addresses things
  by.
- A new account's config starts empty on purpose. Copying the operator's
  `models.yml` would hand his API key to the first tenant.
- `OMP_WEB_HOME_ROOT` documented. It is the one variable account creation
  needs, and it was in no documentation at all — the default `/home` is not
  writable by a service account, and the mkdir has no permission check, so
  account creation failed with a raw system error naming the server's path.

### Files

- The explorer tree became a permanent first tab: never closable, files open
  beside it, a button hands the tree back. Previously the tree was a fixed
  column and a preview rendered as a layer underneath it.
- The window portal-renders out of the sidebar. The sidebar sets `overflow-x:
  hidden` on the explore container, and `position: fixed` does not escape a
  clipping ancestor — on a phone the panel was cut in half down the middle.
  `DirectoryPicker` and `FileContextMenu` had always portalled for this reason;
  the explorer was the one overlay that did not.
- Write operations behind a guard: create, rename, move, copy, delete, upload.
- Context menu on tree rows, with a reusable target-folder dialog.
- Image preview with zoom and grid/list modes.

### Terminal

- PTY-backed shell in a browser tab, session-scoped, with input, resize, and a
  stream. On mobile the layout switches to a 90vh overlay.

### Interface

- Live CPU and RAM badge with a sparkline popover, reporting the container's
  actual limits rather than what the host kernel advertises.
- Cookie sessions on top of Basic Auth, a login page with a looping entrance
  animation, and a recovery flow.
- Opening a new tab scrolls it into view. The strip could already scroll;
  nothing asked it to, so on a narrow window the tab you just opened hung past
  the edge and looked clipped.

### Fixes

- A refocused dialog could sit in the background with no focus, taking no
  keypresses: the focus effect ran once against a panel that was not mounted.
- The context menu rendered 84px off.
- Long session titles in a tab appeared mid-component, as if truncated.
- CPU percent read from `os.cpus()` counted idle as busy and pinned at 100%.

### Documentation

- `AGENTS.md` now carries the per-account rules, the owner filter, and the
  statement that none of it is containment. The architecture diagram described
  `/api/sessions` with no ownership condition, which reads as "the tree is
  everyone's" — and it is, one tree owned by the service account.
- `docs/authentication.md` gained a section on where account homes live.

### Provenance

The upstream remote has been removed. There is no merge path and no automatic
tracking; pulling upstream changes in is now a deliberate operation. The npm
publish workflow inherited from the fork is disabled. Releases are GitHub
releases only, installed from a checkout or a release tarball.

### Internal

- `components/motion/animation-mode.ts` holds the animation-mode rules without
  React or JSX, so they can be tested directly instead of inferred from
  component source. `AnimationProvider.tsx` is only the React binding.
- Every primitive in `components/motion/` forwards its ref and the remaining
  motion props. Several popovers measure their own box to decide which way to
  open; a primitive that cannot hand back a ref gets reimplemented inline, and
  that is how the duplicated `session-info-pop` keyframes ended up in
  `AppShell` in the first place.
- `AGENTS.md` gained an "Animations" section recording the same decision, so
  the next animation does not go back to a keyframe or to `/api/settings`.
