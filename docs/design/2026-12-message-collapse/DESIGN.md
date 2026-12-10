# Nachrichten-Collapse — omp-web (2026-12)

Stand: 2026-12-10 · Phase: umgesetzt — vier SVGs unter
`docs/design/2026-12-message-collapse/` plus `lib/history-collapse.ts` und
`components/ChatWindow.tsx` (Verifikation: Desktop 1440×900 und 390×844).
Stil-Referenz: [`docs/design/2026-12-nav`](../2026-12-nav) (Palette, Typo,
Rail/Sidebar/Composer). Owner-Freigabe für die Implementierung steht aus.

## Ziel

Der Verlauf einer langen Session bekommt einen **Listenkopf**: die letzten
`N` Nachrichten bleiben offen, alles davor liegt hinter einem Button. Der
Kopf nennt die Zahl der **versteckten** Nachrichten und schaltet sie ein und
aus. Eine Nachricht, die dem Nutzer eine Datei zeigt — Anhang, Bild,
Artefakt, Dateikarte —, wird **nie** versteckt.

## Entscheidung (eine Empfehlung, keine Optionsliste)

| Feld | Wert |
|---|---|
| Schwelle `N` | **8 Nachrichten** (user + assistant gezählt), alles davor liegt hinter dem Kopf |
| Zählung im Button | die **versteckten** Nachrichten; sichtbare Datei-Nachrichten zählen nicht mit |
| Ort | oberster Eintrag der Transkriptspalte, in der Spalte des Verlaufs (Desktop 980 px, Handy 358 px) |
| Form | Disclosure-Button, volle Spaltenbreite, **36 px** hoch (Desktop) / **44 px** (Handy, Touch-Ziel) |
| Text eingeklappt | Chevron ↓ · `12 ältere Nachrichten` · rechts `EINBLENDEN` |
| Text aufgeklappt | Chevron ↑ · `12 ältere Nachrichten` · rechts `AUSBLENDEN` |
| Zustand | **pro Session**, initial eingeklappt; kein `localStorage`, kein Serverfeld |
| Schwelle unterschritten | kein Kopf (die Liste ist bereits kurz) |

Das Wort „Dropdown" ist hier ein **Disclosure**, kein Menü: es gibt genau eine
Aktion (ein-/ausblenden), keine Einträge. Mockup und Implementierung nennen
den Button deshalb nicht „Menü".

## Die Ausnahme: was eine „präsentierte Datei" ist

Eine Nachricht bleibt sichtbar, wenn sie mindestens eines zeigt:

- einen **Anhang** des Nutzers (Bild oder Datei, `image/*` oder Upload),
- ein **Bild** im Nachrichteninhalt,
- eine **Dateikarte** aus `present_files` (Artefakt, geöffnete Datei),
- eine **Artefakt-Karte** (Design-/Export-Element) mit Dateibezug.

Nicht ausreichend — diese Nachrichten dürfen versteckt werden:

- ein Dateipfad, der nur im Fließtext vorkommt,
- ein `read`/`write`/`bash`-Tool-Call ohne Präsentation,
- ein Tool-Result ohne Datei (Text, Exit-Code, Messwert).

Im Mockup tragen beide Fälle ein gemeinsames Mono-Tag **`MIT DATEI`**
(Mint, 16 px). Es markiert die Nachricht in **beiden** Zuständen, weil es den
Datei-Bezug beschreibt, nicht den Collapse-Zustand. Kein zweites Icon, kein
Pin, kein „angepinnt"-Konzept.

## Zählung (Beispiel aus den Mockups)

Der Verlauf hat 22 Nachrichten. Die letzten 8 bleiben offen; 14 sind älter,
davon zeigen 2 eine Datei (ein Bild, zwei Dateikarten). Sichtbar bleiben
also 8 + 2 = 10, versteckt werden 12 — und genau 12 nennt der Button.
Die Reihenfolge bleibt chronologisch: Kopf, Nachricht 7 (Datei), Nachricht 10
(Datei), Nachrichten 15–22. Eine Datei-Nachricht wird nicht nach oben
sortiert, sie fällt nur nicht heraus.

## Interaktion und Barrierefreiheit

- Das Element ist ein `<button type="button">` mit `aria-expanded` und
  `aria-controls` auf den Listencontainer; der sichtbare Text ist das Label.
- Eingeklappt sind die versteckten Nachrichten **nicht gerendert** (nicht nur
  `display: none`): die älteren Markdown-/Tool-Karten sind der teure Teil des
  DOM. Das Aufklappen rendert sie neu.
- Beim Umschalten bleibt der Scroll-Anker an der ersten sichtbaren Nachricht
  stehen (die Liste wächst nach oben, der Viewport springt nicht).
- Kein Höhen-Tween: eine animierte Höhe wäre eine Layout-Property-Animation
  und ist in dieser App ausgeschlossen. Der Wechsel ist ein Sprung, der Fokus
  bleibt auf dem Button.
- Touch: 44 px Zeilenhöhe auf dem Handy, 36 px auf dem Desktop; der Button
  ist nie hover-only.

## Abgrenzung

- Die bestehende **Zeilen-Collapse** (`CollapsibleMessage`,
  `COLLAPSE_AFTER_OUTPUTS = 3`) bleibt unverändert. Dieses Feature arbeitet
  eine Ebene höher, auf Nachrichten, nicht auf Ausgaben.
- Kein Serverfeld, keine Migration, kein neuer Endpunkt.
- Keine Änderung an der Sidebar, am Header oder am Composer.

## Prüfpunkte für die Implementierung

1. Bei ≤ 8 Nachrichten existiert kein Kopf.
2. Versteckte Zahl = Nachrichten älter als die letzten 8, **minus** die
   sichtbar bleibenden Datei-Nachrichten.
3. `aria-expanded` wechselt, der fokussierte Button bleibt fokussiert.
4. Eine Datei-Nachricht in der älteren Gruppe ist im eingeklappten Zustand
   sichtbar und trägt `MIT DATEI`.
5. Zwei Sessions mit unterschiedlichem Zustand: jede behält ihren eigenen.
6. `Collapsed`-DOM enthält keinen der älteren Markdown-Blöcke (gemessen am
   Knoten-Zähler, nicht an der Sichtbarkeit).

## Rückweg

Die Änderung ist rein clientseitig. Ein Revert entfernt den Kopf, die
Schwelle und die Ausnahme; der Verlauf rendert wieder vollständig.
