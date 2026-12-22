# Original vs. Atelier v2 — Side-by-Side

Stand: 2026-12-22 · Quellen: `evidence/ist/screenshots/*.png` (35 Original-PNGs), `concepts/atelier-v2/png/*.png` (79 PNGs) + `manifest.json`, `evidence/original-layout/{INVENTORY.md,layout-contract.json}`, `concepts/atelier-v2/CONCEPT.md`.
Methode: Beide Quellen unskaliert nebeneinander (Original links, Atelier v2 rechts), 8-px-Trenner, 26-px-Labelstreifen („Original“ / „Atelier v2“), kein Zuschnitt, keine Retusche; Kompositing offline mit `sharp` aus Repo-`node_modules`. Dateiname: `<viewport>-<screen>-<theme>.png`.
Maße: `desktop-1440` = 2888×926, `desktop-1024` = 2056×794, `mobile-390` = 788×870 (je Quellhöhe + 26 px Label).

## Mapping (Original → Atelier v2 → Side-by-Side)

| Original (`evidence/ist/screenshots/`) | Atelier v2 (`concepts/atelier-v2/png/`) | Side-by-Side (`compare/png/`) |
|---|---|---|
| `chat-session-dark-1440x900.png` | `desktop-chat-dark.png` | `desktop-1440-chat-dark.png` |
| `chat-session-light-1440x900.png` | `desktop-chat-light.png` | `desktop-1440-chat-light.png` |
| `chat-empty-dark-1440x900.png` | `desktop-chat-empty-dark.png` | `desktop-1440-chat-empty-dark.png` |
| `chat-empty-light-1440x900.png` | `desktop-chat-empty-light.png` | `desktop-1440-chat-empty-light.png` |
| `explorer-file-open-dark-1440x900.png` | `desktop-explorer-open-dark.png` | `desktop-1440-explorer-file-open-dark.png` |
| `calendar-month-dark-1440x900.png` | `desktop-calendar-month-dark.png` | `desktop-1440-calendar-month-dark.png` |
| `calendar-month-light-1440x900.png` | `desktop-calendar-month-light.png` | `desktop-1440-calendar-month-light.png` |
| `calendar-week-dark-1440x900.png` | `desktop-calendar-week-dark.png` | `desktop-1440-calendar-week-dark.png` |
| `calendar-event-dialog-dark-1440x900.png` | `desktop-calendar-event-dialog-dark.png` | `desktop-1440-calendar-event-dialog-dark.png` |
| `scheduled-dark-1440x900.png` | `desktop-scheduled-dark.png` | `desktop-1440-scheduled-dark.png` |
| `projects-dark-1440x900.png` | `desktop-projects-dark.png` | `desktop-1440-projects-dark.png` |
| `stats-dark-1440x900.png` | `desktop-stats-dark.png` | `desktop-1440-stats-dark.png` |
| `newsletter-dark-1440x900.png` | `desktop-newsletter-dark.png` | `desktop-1440-newsletter-dark.png` |
| `skills-dark-1440x900.png` | `desktop-skills-dark.png` | `desktop-1440-skills-dark.png` |
| `settings-models-dark-1440x900.png` | `desktop-settings-models-dark.png` | `desktop-1440-settings-models-dark.png` |
| `settings-themes-dark-1440x900.png` | `desktop-settings-themes-dark.png` | `desktop-1440-settings-themes-dark.png` |
| `settings-themes-light-1440x900.png` | `desktop-settings-themes-light.png` | `desktop-1440-settings-themes-light.png` |
| `login-dark-1440x900.png` | `desktop-login-dark.png` | `desktop-1440-login-dark.png` |
| `login-light-1440x900.png` | `desktop-login-light.png` | `desktop-1440-login-light.png` |
| `recover-dark-1440x900.png` | `desktop-recover-dark.png` | `desktop-1440-recover-dark.png` |
| `chat-session-dark-1024x768.png` | `desktop-1024-chat-dark.png` | `desktop-1024-chat-dark.png` |
| `chat-session-dark-390x844.png` | `mobile-chat-dark.png` | `mobile-390-chat-dark.png` |
| `chat-session-light-390x844.png` | `mobile-chat-light.png` | `mobile-390-chat-light.png` |
| `chat-empty-dark-390x844.png` | `mobile-chat-empty-dark.png` | `mobile-390-chat-empty-dark.png` |
| `calendar-month-dark-390x844.png` | `mobile-calendar-month-dark.png` | `mobile-390-calendar-month-dark.png` |
| `calendar-day-sheet-dark-390x844.png` | `mobile-day-sheet-dark.png` | `mobile-390-calendar-day-sheet-dark.png` |
| `scheduled-dark-390x844.png` | `mobile-scheduled-dark.png` | `mobile-390-scheduled-dark.png` |
| `mobile-nav-grid-open-dark-390x844.png` | `mobile-nav-grid-dark.png` | `mobile-390-mobile-nav-grid-dark.png` |
| `sidebar-drawer-open-dark-390x844.png` | `mobile-sidebar-drawer-dark.png` | `mobile-390-sidebar-drawer-dark.png` |
| `settings-models-dark-390x844.png` | `mobile-settings-models-dark.png` | `mobile-390-settings-models-dark.png` |
| `login-dark-390x844.png` | `mobile-login-dark.png` | `mobile-390-login-dark.png` |
| `login-light-390x844.png` | `mobile-login-light.png` | `mobile-390-login-light.png` |

## Was bleibt vs. Was ändert sich (nur visuell/Flow)

| Bereich | Was bleibt (Original) | Was ändert sich (nur visuell/Flow) |
|---|---|---|
| Shell (Desktop) | Rail 72, Sidebar 320, Topbar 48, Main ab x=392; Topbar-Reihenfolge Titel/Pfad → Theme, Sprache, Session-Werkzeuge, Telemetrie, Session-Info, Panel-Toggle | Papier/Nachtstudio-Tokens, Terrakotta, Serif-Titel, Mono-Kicker; Sidebar-Kopf in Nicht-Chat-Views zeigt `omp-audit-project` (MD9/U8) |
| Sidebar/Explorer | Baum, Breadcrumb `tmp / omp-audit-project`, Dateipanel rechts 575 px, Chatspalte 473 px, Tab/Kopf/Source-Preview-Edit | Composer bricht bei 473 px in 2 Zeilen um (MD1); Tab-/Karten-Material; Sidebar-Kopf statt „Projekt auswählen …“ |
| Chat/Composer | 760-px-History, Rollen-/Meta-Zeilen, User-Bubble, Prozessdetails, Antwort-Fold, Quick-Phrases, Composer-Controls | Serif-Antworten, ehrliche Empty-State-Karte (Quick-Phrases zweizeilig), Composer-Material, Fokusringe, Skip-Link |
| Kalender | Toolbar-Reihenfolge (‹ Heute ›, Titel, KW/Termine, MONAT\|WOCHE\|TAG, ICS, Erinnerungen, + Neuer Termin), 7×6-Raster, 00–23-Raster, Day-Sheet, Event-Dialog-Felder | Karten-Inset (gerundete Zellen mit Gaps), Chips 19–20 px/Events ≥22 px, `+` je Zelle nur Hover/Fokus, Wochenkopf ausgeschrieben, volle Monatszellen 88 px (mobil scrollend), Day-Sheet unten verankert mit Kartenzeilen |
| Settings | Modal ~1180×855, 3-spaltig, 21 Nav-Einträge (11 Configuration + 10 OMP settings), Modelle/Anbieter/Rollen | 248/212/1fr, Model-Rollen 9 (Memory/Subtask), Denkmodus-Spalte, Top-× + Footer Abbrechen/Speichern; mobil 96-px-Leiste ohne Provider-Spalte (MD8) |
| Login/Recover | Zentrierte Karte, Header `π omp` / `LOCAL · NO TELEMETRY`, `// SINGLE OPERATOR INSTANCE //`, Felder + SHOW, Sign in, Forgot password?, Footer | Karte 460 px, fokussiertes USERNAME mit Fokusring, Recover „Print a recovery code“ inline + „Back to omp-web“; AA-Kontrast/Touch 44 px |
| Projekte/Geplant/Stats/Newsletter/Skills | Header, Filter-Tabs, Kartenstruktur, Task-Aktionsreihenfolge, Original-Header/Tabs in Stats, Skills-Zweispaltigkeit | „+ Neues Projekt“ in Filterzeile, einzeilige Task-Aktionsreihe + Klartext-Cron, Empty-States als Karten (Newsletter/Stats/Skills), Skills-Auswahlkarte links |
| Mobil | 3×3-Nav-Grid, Drawer, Day-Sheet, Settings, Bottom-Sheet-Flows, 44-px-Ziele | Topbar 2 Zeilen (89 px) mit allen sechs Controls (MD2), Drawer-Tabs oben, Nav-Grid mit Close-Button im Grid (E6), Settings 96-px-Leiste, Monatsraster scrollt, Composer/Quick-Phrases umbrechend |

## Layout-/Flow-Abweichungen (vollständig, CONCEPT.md §4–§5 + eigene Sichtprüfung)

| ID | Abweichung | Begründung |
|---|---|---|
| MD1/U3 | Composer-Footer bricht bei 473 px (Explorer) in 2 Zeilen, im 1024er-Explorer bis 4 Zeilen (Textarea 78 px); Reihenfolge links Bild/Datei/Modell, rechts Thinking/Rolle/Komprimieren/Signalton/Kontext bleibt | Behebt 441/476-px-Überlappung (U3) |
| MD2/U1 | Mobile Topbar 2 Zeilen = 89 px (44+44+1), Telemetrie/Statistik gekürzt (ohne `.tel-extra`/Icons/Pfeile), alle sechs Controls sichtbar | Behebt 770-px-Offscreen (U1) |
| MD3/U2 | 1024: Telemetrie ohne `.tel-extra`, Statistik zweizeilig, Titel max. 140 px, Buttons 34 px; Topbar bleibt 48 px ohne Clipping | Behebt 706 px in 632 px (U2) |
| MD4/U6 | Wochenkopf voll ausgeschrieben („KW 52 · 21.12.2026 – 27.12.2026“); Toolbar darf umbrechen | Behebt abgeschnittenen Wochenkopf (U6) |
| MD5/U6 | Events min. 22 px (15 min), Monat-Chips 19–20 px/11 px; mobile Wochen-Events/Allday-Chips < 44 px (dokumentierte Touch-Ausnahme) | Lesbarkeit 12-px-Events (U6) |
| MD6/U6 | Monatszellen min. 88 px, Desktop-`+` je Zelle nur Hover/Fokus, mobil ausgeblendet (Zelle öffnet Day-Sheet), max. 1 Chip + „+N weitere“ | Behebt 55,7-px-Spalten (U6) |
| MD7/U5 | Sichtbare Ziele ≥ 44×44 px mobil (Chat-Aktionen, Login inkl. Show, Settings, Scheduled, Day-Sheet, Datei-Toolbar, Popover); native Checkbox 16 px in 44-px-Labelzeile | Touch-Ziele (U5) |
| MD8/U7 | Settings 3 Spalten (248 Nav, 212 Anbieter nur Models-Tab, Inhalt); mobil 96-px-Nav mit 12-px-Labels, alle 21 Einträge scrollbar, Schließen unten fixiert, Providerliste mobil komplett ausgeblendet (Inhalt beginnt „Speichern in“) | U7 + QA `settings_window` |
| MD9/U8 | Sidebar-Kopf zeigt in allen Views `omp-audit-project` + Pfad | Behebt „Projekt auswählen …“ (U8) |
| E1 | 1024 mit offenem Explorer: Chat 48 % / Dateipanel 52 % | 575+320+72 passen nicht in 1024 px |
| E2 | Mobil öffnet der Explorer das Dateipanel vollflächig über dem Chat (Topbar bleibt) | Chat wäre sonst 0 px breit |
| E3 | Mobil sind Woche/Tag horizontal scrollbar (Innenbreite 760 px) | 7×55-px-Spalten wären unlesbar |
| E4 | Desktop-Tageszelle öffnet Day-Sheet als Modal; mobil als Bottom-Sheet | Ein Flow für den Click-Dummy |
| E5 | „Neue geplante Aufgabe“/„Bearbeiten“ öffnen einen Task-Dialog | Ohne Editor wäre Bearbeiten tot |
| E6 | Mobile Nav-Grid im Fluss unter der Topbar (kein Scrim), als Overlay mit `inert`/`aria-hidden`, Fokus im Grid (Close 44×44), Tab-Falle, Esc + Fokus-Rückgabe | QA overlay_a11y / A3 |
| A1–A7 | Cron human-readable + Roh-Cron, keine `/`-Zeilenenden, AA-Kontrast, ehrliche Empty-States, Sprachmix belassen, keine 10-px-Daten | Audit A1–A7 |
| Kalender-Karten-Inset | Monat/Woche als gerundete Karten mit Gaps/Innenabstand statt bündigem 1-px-Raster; mobil ragt die 6. Wochenzeile aus dem Viewport (vertikaler Scroll) | MD5/MD6-Lesbarkeit (Sichtprüfung) |
| Day-Sheet mobil | Unten verankertes Bottom-Sheet, X oben rechts, Terminzeilen als Karten mit Farbkante, Footer-Buttons nebeneinander (Original: schwebendes Sheet oben, einfache Zeilen, gestapelte Buttons) | E4/Flow (Sichtprüfung) |
| Mobile Settings | 96-px-Icon-Leiste, Provider-Spalte samt Kopf ausgeblendet, Inhalt beginnt mit „Speichern in“, feste Fußzeile | MD8/U7 (Sichtprüfung) |
| Settings Desktop | Model-Rollen 9 (Memory/Subtask ergänzt), Denkmodus als eigene Spalte, Top-× rechts + Footer Abbrechen/Speichern (Original-Screenshot: Close settings × unten links, 7 Rollen) | QA-Nachbesserung (Sichtprüfung) |
| Event-Dialog | Beginn/Ende Datum+Zeit nebeneinander, Footer rechtsbündig, X oben rechts, runde Farb-Swatches, Kicker im Titel (Original: Datum/Zeit gestapelt, Footer zentriert, keine X) | Material/Flow, Feldreihenfolge bleibt (Sichtprüfung) |
| Empty-States | Newsletter/Stats als zentrierte Karten, Skills als zwei Karten mit Auswahlkarte links + längerem Text (Original: ungerahmt/linksbündig) | A1–A7 (Sichtprüfung) |
| Sidebar-Drawer mobil | Tabs CHATS/DATEIEN + X oben, Projektkopf/Suche darunter, Datei-Explorer im Chat-Tab sichtbar (Original: Projektkopf zuerst, Tabs unter Suche) | Material/Flow (Sichtprüfung) |
| Projekte/Geplant mobil | „+ Neues Projekt“ in Filterzeile; mobil „+ Neue geplante Aufgabe“ links unter Summary statt rechts; Aktionszeile umbrechend | QA-Nachbesserung/Sichtprüfung |
| Recover/Login | Login-Karte 460 px (Original ~420 px); Recover-Button inline + „Back to omp-web“; User-Feld fokussiert | CONCEPT-Maße (Sichtprüfung) |

**Nicht gepaart (Gegenstück fehlt):** Original `chat-overfull-dark-1440x900.png`, `chat-overfull-dark-390x844.png`, `chat-overfull-scrolled-dark-390x844.png` (kein v2-Overfull-PNG); `calendar-month-light-390x844.png` existiert weder im Original noch in v2. Original 35 PNGs = 32 gepaart + 3 ohne Gegenstück; v2-PNGs ohne Original (u. a. `mobile-explorer-dark`, `mobile-image-lightbox-dark`, `desktop-calendar-day-dark`) bleiben ungepaart.

## Bewertung Layout-Treue

- **Desktop hoch:** Shell-Maße (72/320/48/760/575) und Control-Reihenfolgen sind in allen Paaren deckungsgleich; Abweichungen liegen bei Material, Typografie, Kalender-Inset, Settings-Detailzeilen und Empty-State-Karten.
- **Mobil hoch mit bewussten Eingriffen:** Das Original zeigt klare Defekte (geclippte 770-px-Topbar, überlappender Composer, 9-px-Settings-Labels, gequetschte Monatszellen). Atelier v2 behebt sie überwiegend layoutneutral, nimmt dafür 89-px-Topbar, scrollendes Monatsraster und Bottom-Sheet in Kauf.
- **Sichtbare Restpunkte:** Day-Sheet-Position, Drawer-Reihenfolge und Event-Dialog-Feldzeilen sind echte Layoutänderungen ohne eigene MD/E-Nummer; Settings-Fenstergeometrie (~1180×855) und 3-Spalten-Aufbau stimmen mit dem Original überein.
