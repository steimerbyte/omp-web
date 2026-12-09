# DESIGN.md — omp-web unter OpenScale-Design (Phase 1)

Stand 2026-12-09. Phase 1 = nur Design: Mockups unter `docs/design/2026-12-openscale/`,
kein App-Code geändert, kein Commit. Quelle der Ästhetik: lokaler Skill
`openscale-design` (gemessen an openscale.so, 2026-12-07), übertragen auf eine dichte
Arbeits-App. Alle Mockups sind codierte SVGs (Generator unter `gen/`), self-contained,
Fonts lokal unter `fonts/` (OFL), PNG @2x unter `png/`.

## 1. Token

### Farbe

| Token | Wert | Verwendung |
|---|---|---|
| `--os-page` | `#08090b` | Seiten-/App-Grund (Rail, Sidebar, Page) |
| `--os-bg` | `#121212` | Hauptfläche (Chat-Spalte, Dialog-Grund) |
| `--os-surface` | `#1a1a1a` | Panels, Buttons, Karten |
| `--os-surface-2/3` | `#222` / `#242424` | Hover-Stufen, aktive Zellen |
| `--os-well` | `#0c0c0c` | Eingabefelder, Code, Terminal (inset-Shadow) |
| `--fg` | `#ededed` | Body-Text (nie reines Weiß) |
| `--muted` | `#ffffff80` | Sekundärtext |
| `--faint` | `#ffffff4d` | Tertiär, Platzhalter, Zeitstempel |
| `--label` | `#ffffffb3` | Mono-Labels, Eyebrows |
| `--border` | `#ffffff14` | 1px-Haarlinie (8% Weiß) — die einzige Rahmenfarbe |
| `--border-strong` | `#ffffff29` | Hover/Aktive-Kanten (16%) |
| `--mint` | `#34e3a0` | Einziger semantischer Akzent: Live-Dots, Erfolg, aktiver Rail |
| `--mint-soft` / `--mint-border` | `#34e3a01f` / `#34e3a040` | Chips, weiche Akzentfläche |
| `--mint-ink` | `#04140d` | Text auf Mint-Fläche |
| `--red` / `--amber` | `#ff6b6b` / `#f5b14b` | Nur Fehler/Warning (Trust-Streifen, Warn-Events) |
| `--ink` | `#08090b` | Text auf weißer Primär-Platte |

Elevation ausschließlich über Weiß-Alpha (Füllung `#ffffff05…0f`, Kanten `8%→16%`),
nie über Schatten. Ausnahmen nur Popups/Dialoge (`0 12px 32px -12px #000c`).

### Typografie

| Rolle | Größe / Höhe | Gewicht | Familie |
|---|---|---|---|
| Display (Screen-Titel, Kennzahl) | 18–40 / 1.1 | 200–300 | Stack Sans Notch |
| Body (Chat, Text) | 13–14 / 1.45 | 400 | Inter |
| UI / Buttons | 13–14 / 1.4 | 500 | Inter, `ls −0.16px` |
| Eyebrow `// LABEL //` | 10–12 / 16 | 500, uppercase | Geist Mono, `ls +0.48px` |
| Mikro-Label (Platten-Strip) | 9–10 / 15 | 400–500, uppercase | Geist Mono, `ls +0.6…0.8px` |
| Code / Terminal / Pfade | 11–13 / 20 | 400 | Geist Mono |
| Zahlen | — | — | überall `tnum 1, lnum 1` (tabellarisch) |

Kein bold-Heading: Display bleibt bei 200–300. Mono-Labels nie > 12px.

### Space, Radius, Motion

- Basis 4px; Skala 4/8/12/16/24/32/48. Dichte: Kontrollhöhe 32–40px,
  Platten-Strips 32–36px, Innenpolsterung 12–20px.
- **Radius 0** everywhere — Buttons, Karten, Chips, Dialoge, Felder.
- Motion: Hover 200–300ms `cubic-bezier(.16,1,.3,1)`; Entrances 850ms mit
  blur(6px)+16px rise, Stagger 90ms; Ambient-Loops ≥ 7s (Wafer 26s).
  `prefers-reduced-motion` deaktiviert alles.
- Instrument-Marks: 1px `#fff`-Crosshairs (7×7) an Panel-Ecken, L-Ticks an Rails,
  Eck-Klammern 4px (Hover 8px) an Buttons. Nie 2px, nie gefärbt, nie frei im Leerraum.

## 2. Komponenten-Grammatik

**Panel/Platte:** `#1a1a1a`-Füllung, 1px `#ffffff14`, Radius 0; optionaler
Plate-Strip (32–36px, `#ffffff05`, Mono-Label links, Status rechts); Crosshairs an
den vier Ecken. Aktive Elemente: Mint-Kante (2px links) + `#ffffff0a`-Füllung.

**Listen (Sidebar, Sessions, Dateien):** Zeilenhöhe 34–40px, Hairline-Trenner
zwischen Zeilen, Mono-Meta rechts (Zeit, Branch, Count, tabular). Auswahl = Füllung
`#ffffff0a` + 2px Mint-Kante links, nie Pill-Form.

**Buttons:** 32–40px hoch, `px 16–20`, Füllung `#1a1a1a`, 1px `w-8`, Radius 0,
Inter 500; Eck-Klammern (4px, Hover 8px). Primär: weiße gestufte Platte
(3px-Staircase-clip), Ink `#08090b`, kein Border. Mint nur für Bestätigung.

**Inputs:** Well `#0c0c0c` + inset-Shadow, 1px `w-8`, Mono-Text 12–13px, Fokus =
1px-Weiß-Ring mit 2px Offset (kein Glow). Placeholder `--faint`.

**Badges/Chips:** Rechteck, 1px Border, Radius 0, Mono 9–10px uppercase.
Mint-soft für Live/OK, Amber-soft für Warnung, Weiß-alpha-soft für neutral.

**Tool-Call-Zeile (Chat-spezifisch):** Mono-Zeile in `#ffffff05`-Fläche, Name links,
Status rechts (MINT `OK` / AMBER `RUN`), Meta (Trefferzahl) als Faint-Mono rechts oben.

**Statuszeile (Chat):** Streifen `#ffffff05` über dem Composer: `RUNNING · <befehl>`
in Mono + Mint-Live-Dot rechts.

## 3. Mapping OpenScale → omp-web

| OpenScale-Merkmal | omp-web-Übertragung |
|---|---|
| Shell-Rahmen (Rails + Hairlines) | App-Rahmen: Rail/Sidebar/Chat/Panel durch 1px-Linien getrennt; Rahmen bleibt auf Mobil |
| Plate-Strips (Kartenköpfe) | Panel-Köpfe: Plate-Strip mit Mono-Label + Status |
| Modell-Preiszeilen (struck + Mint) | Provider-Zeilen in Settings: Status mono rechts, Mint wenn connected |
| Wafer-Gradient (1 pro Seite) | Ein Wafer pro Screen, gedimmt (opacity 0.10–0.22), an Panel-Grenzen statt als Hero-Fläche |
| Crosshairs/Ticks | Panel-Ecken, Rail-Junctions, aktive Zellen (Heute im Kalender) |
| Stepped primary plate | Send-Button, Sign in, + New, Save |
| `// LABEL //`-Eyebrow | Abschnitts-Labels: `// USER //`, `// AGENT //`, `// CONTEXT //`, `// SECURE ACCESS //` |
| Mono-Tabellen | Rollentabelle, Provider-Liste, Kalender-Events, Terminal |

## 4. Bewusste Abweichungen vom Skill

1. **Dichte schlägt Effekt.** Der Skill ist Marketing (Hero 56px, Sektion-Seams 120px).
   omp-web ist eine Arbeits-App: Body 13–14px im Datenbereich (Pflicht), Kontrollhöhen
   32–40px statt 40–72px, keine Sektions-Seams. Die Ästhetik (Hairline, Radius 0, Mono,
   Wafer) bleibt, die Proportionen werden verdichtet.
2. **Kein Announcement-Bar / keine Pricing-Vergleiche / keine Sheen-Headlines.**
   Marketing-Bausteine entfallen; die Sheen-Gradient-Text-Regel wird nicht übernommen
   (zu viele Effekte neben dem Wafer).
3. **Wafer dezent.** Auf openscale.so ist der Wafer der Hero. Hier liegt er an
   Panel-Grenzen mit opacity ≤ 0.22 und blur ≥ 50 — Licht, das durch Undichteinsicht
   scheint, nicht Deko. Ein Wafer pro Screen, nie zwei.
4. **Light Mode bleibt Noctalia-light.** Der Skill definiert ein Warm-Stone-Light
   (`#f5f5f4`/`#0c0a09`). omp-web hat bereits noctalia/noctalia-light als App-Paletten
   (`lib/omp-theme.ts`). Phase 1 designt dunkel; Light bleibt bestehend (Offene Frage 3).
   Der hellmodus-blau Akzent im Kalender (MONAT-Button, Heute-Marker) ist der
   native noctalia-light-Akzent `--accent: #5058b1` — kein fehlender Token und
   kein ungestyltes Native-Control, sondern die dokumentierte Light-Palette.
5. **Mint-Text auf Weiß-Fläche** ist verboten (`--mint-ink` `#04140d` auf Mint,
   `--ink` auf Weiß-Platte). Kontrast: `#ededed` auf `#08090b` ≈ 15.9:1,
   `--muted` (50% Weiß) ≈ 8.9:1, `--faint` nur Deko.
6. **Dither/Dot-Field entfernt (2026-12-09, Abnahme).** Der Nothing-Punkt-
   teppich (`--dither-dot`, 4-px-Raster, 6 % Text) war ein Erbstück der
   Earlier-Nothing-Phase und steht in den OpenScale-Mocks nicht. `--dither-dot` steht jetzt auf
   `none` (eine Definition in `app/globals.css`, dunkel und hell); die
   Flächen-Klassen (`dot-field`, Projektkarte-Band) bleiben als Platzhalter,
   malen aber nichts. `lib/theme-dither.test.mjs` hält die Struktur
   (eine Definition, Flächen nennen die Klasse, nichts animiert).
7. **Dialog-Scrim dunkler.** Der Scrim ist von `bg-black/10` auf `bg-black/40`
   gegangen (Mock: Plate auf fast-schwarzem Grund); die Backdrops der
   Fenster-Dialoge bleiben bei `rgba(0,0,0,0.6)`.
8. **Settings-IA bleibt Tree+Detail.** Der Mock zeigt einen flachen Pane;
   Models/Skills/Plugins behalten ihre bestehende Baum+Detail-Struktur, nur
   die Grammatik (Radius 0, Hairline, Mono, Plate-Strips) ist übernommen.
9. **Kalender View-Switcher: „Tag" statt „Agenda".** Der Mock zeigt Month/
   Week/Agenda; omp-web hat keine Agenda-Ansicht, der dritte Tab bleibt die
   bestehende Tag-Ansicht.
10. **Chat-Transkript-Eyebrows.** `// USER //` / `// AGENT //` wie im Mock
     (Owner-Entscheidung), Tool-Zeilen mono in `--bg-subtle` mit Status
     rechts (OK/RUN/ERR), Streaming-Caret mint, `STREAMING · X.X S` mono.
11. **Rail 48px bleibt** (Owner-Entscheidung), aktive Position = 3px
     Mint-Kante + `--bg-subtle`-Fläche; Icons 1.3–1.5px-Hairline.
12. **π-Wasserzeichen nur im Chat.** Das `omp-icon.svg`-Wasserzeichen
     (`.chat-session-column::before`, opacity 0.08/0.05) ist der Empty-State
     des Chats. Es geboehrt auf den New-Session-Screen, nicht auf Kalender,
     Projekte oder Zeitplan — dort liegt es als Geist hinter den Zellen und
     wirkt wie ein Fehler. `AppShell` setzt `data-view="chat"` nur wenn
     `activeView === "chat"`; `app/globals.css` blendet das Wasserzeichen
     über `.chat-session-column:not([data-view="chat"])::before`
     (`display:none`) in allen anderen Ansichten aus.

## 5. Offene Fragen / Entscheidungen für den Owner

1. **Wafer-Ort.** Empfehlung: an Panel-Grenzen wie in den Mockups (Chat: rechte
   Panel-Kante; Login: hinter der Platte). Alternative: keine Wafer in der App, nur
   im Login.-tradeoff: ohne Wafer verliert die App das Signaturelement, mit Wafer
   besteht das Risiko, es wie Deko zu lesen.
2. **Primär-Button-Form.** Empfehlung: gestufte weiße Platte (Staircase) wie im Mock
   für Send/Sign in/+ New. Alternative: einfache weiße Platte ohne Staircase
   (weniger Code, gleiche Wirkung auf 1px-Distanz).
3. **Light Mode.** Empfehlung: Phase 2 nur Dark (Noctalia-dark); Light bleibt
   noctalia-light und wird nicht an die Token angepasst. Alternative: noctalia-light
   auf die OpenScale-Warm-Stone-TOKEN mappen (mehr Arbeit, Konsistenz-Gewinn).
4. **Mono-Labels im Chat-Transkript.** Empfehlung: `// USER //` / `// AGENT //` wie
   im Mock (ist das stärkste OpenScale-Zeichen im Transcript). Alternative: keine
   Eyebrows im Transcript, nur beim Composer/Prozess-Kopf — weniger Mono-Rauschen
   bei langen Sessions.
5. **Rail-Breite und Icons.** Empfehlung: 48px Rail bleiben, Icons als 1px-Hairline-
   Glyphen (wie im Mock), aktive Position = 3px Mint-Kante + `#ffffff0a`-Fläche.
   Alternative: Rail auf 40px verdichten (mehr Chat-Breite auf 1440).

## 6. Zustände, die im Chat-Mockup abgedeckt sind

- **Null-Zustand:** leeres Transcript — nicht separat gemockt; Empfehlung: zentrierte
  Platte mit `// NO SESSIONS //`-Eyebrow und „New session"-Platte (wie Sidebar-New-Button).
- **Streaming:** Mint-Caret am letzten Token + `STREAMING · X.X S`-Mono-Label
  (im Mock sichtbar).
- **Fehler:** Tool-Call-Status in Amber/Red (`--amber`, `--red`), Fehlerzeile mit
  12%-Rot-Fläche + 1px-Border (nie solide rote Füllung).
- **Loading:** Shimmer-Streifen (7s background-position Sweep, nie Shimmer-Gradient)
  als „RUNNING · <befehl>"-Streifen über dem Composer (im Mock sichtbar).

## 7. Dateien

```
docs/design/2026-12-openscale/
  index.html            Einbettung aller SVGs, Fonts per @font-face (fonts.css)
  fonts.css             Lokale @font-face (Stack Sans Notch, Inter, Geist Mono; OFL)
  fonts/*.woff2         22 Dateien, alle Subsets, kein CDN
  chat.svg              Kernscreen 1440×900
  login.svg             1440×900
  projects.svg          1440×900
  settings.svg          1440×900
  terminal.svg          1440×900
  calendar.svg          1440×900
  chat-mobile.svg       390×844
  login-mobile.svg      390×844
  png/*@2x.png          8 PNG-Exporte (2×)
  gen/                  Python-Generatoren (svgkit.py + 8 Screens)
```
