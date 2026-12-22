/* Root-Galerie Item #114 — Interaktion: Screenshot-Render aus eingebetteten
 * manifest.json-Daten, Filter, Galerie-Theme, Lightbox (<dialog>).
 * Bewusst ohne fetch(), damit die Galerie auch per file:// vollständig offline läuft.
 */
(function () {
  "use strict";

  // Eingebettete Screenshot-Liste, generiert aus concepts/<slug>/manifest.json.
  var GALLERY_DATA = {"kommandobruecke":{"name":"Kommandobrücke","count":18,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat: Run-Blöcke (User › Agent › Tool › Output), Inspector, Composer und Statuszeile; Icon-Rail + Omnibox + Sitzungs-Tabs."},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat im Light-Theme (Blaupausenpapier, Kobalt)."},{"f":"desktop-nav-dark.png","s":"nav","v":"desktop","t":"dark","w":1440,"h":900,"d":"„Alles“-Slide-over: Projekte, Sitzungen, Orte & Werkzeuge links; Explorer mit Dateibaum und Datei-Vorschau rechts."},{"f":"desktop-nav-light.png","s":"nav","v":"desktop","t":"light","w":1440,"h":900,"d":"„Alles“-Slide-over im Light-Theme."},{"f":"desktop-calendar-dark.png","s":"calendar","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender: tastaturgetriebene Agenda (Design-Review omp-web ausgewählt), kompakte Wochenleiste, 6-Wochen-Raster, Termindetails und geplante Läufe (Newsletter KI-Tools · Mo 08:00)."},{"f":"desktop-calendar-light.png","s":"calendar","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender im Light-Theme."},{"f":"desktop-settings-dark.png","s":"settings","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen: Modelle & Rollen (default/smol/plan/task), Darstellung, Quick Phrases, Zugang, Accounts, Skills & Plugins;Aside mit Tastenkürzeln."},{"f":"desktop-settings-light.png","s":"settings","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen im Light-Theme."},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Bonus: Login (/login) als Kommandozeilen-Karte mit Theme-Umschalter."},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Bonus: Login im Light-Theme."},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil Chat: kein Rail, Bottom-Command-Bar, lesbares Run-Log, Composer mit 44-px-Zielen und Kontext-Strip."},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil Chat im Light-Theme."},{"f":"mobile-calendar-dark.png","s":"calendar","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil Kalender: Agenda + kompakte Wochenleiste, Monatsraster ausgeblendet, Termine und geplante Läufe untereinander."},{"f":"mobile-calendar-light.png","s":"calendar","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil Kalender im Light-Theme."},{"f":"mobile-palette-dark.png","s":"palette","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil Befehlspalette als Vollbild-Launcher (⌘K) mit Suche, Gruppen und 44-px-Zielen."},{"f":"mobile-palette-light.png","s":"palette","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil Befehlspalette im Light-Theme."},{"f":"mobile-settings-dark.png","s":"settings","v":"mobile","t":"dark","w":390,"h":844,"d":"Bonus: Mobil Einstellungen mit horizontaler Bereichsleiste und 44-px-Formularzielen."},{"f":"mobile-settings-light.png","s":"settings","v":"mobile","t":"light","w":390,"h":844,"d":"Bonus: Mobil Einstellungen im Light-Theme."}]},"atelier":{"name":"Atelier — Editorial Paper / Calm Workspace","count":12,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Sitzung 114 (Sidebar Split-Pane) in Nachtstudio: leise Bibliothek, Lesespalte mit Nutzernotiz, Assistentenantwort, Tool-Zeilen und Randnotizen, schwebender Composer."},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Sitzung 114 in warmem Papierlicht: gleiche Lesespalte, Randnotizen mit Kontext 62 %, Dateiliste und Befehlspaletten-Hinweis, Composer mit Modell-, Rollen- und Tool-Wahl."},{"f":"desktop-nav-dark.png","s":"nav","v":"desktop","t":"dark","w":1440,"h":900,"d":"Register / Übersicht in Nachtstudio: Sitzungen in omp-web mit Status, Explorer-Karte, Bots, Terminal-Schnipsel, Kennzahlen, Redaktionsplan, Newsletter und Werkzeugkasten."},{"f":"desktop-nav-light.png","s":"nav","v":"desktop","t":"light","w":1440,"h":900,"d":"Register / Übersicht auf warmem Papier: dreispaltige Redaktionsfläche mit Sitzungen, Dateibaum, Bots & Terminal, Statistiken, geplanten Aufgaben und Skills."},{"f":"desktop-calendar-dark.png","s":"calendar","v":"desktop","t":"dark","w":1440,"h":900,"d":"Terminheft im Nachtstudio: Agenda mit heutigen Terminen (21. Dez) und Demnächst-Liste links, Monatsblatt Dezember 2026 mit 6-Wochen-Raster, warmem Heute-Feld und Terminpillen."},{"f":"desktop-calendar-light.png","s":"calendar","v":"desktop","t":"light","w":1440,"h":900,"d":"Terminheft auf warmem Papier: Agenda mit Design-Review, Sprechstunde, Tests & Gates, Vorschau auf Demnächst und Monatsblatt mit KW-Angabe, Legende und Terminpillen."},{"f":"desktop-settings-dark.png","s":"settings","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen im Nachtstudio als aufgeschlagene Doppelseite: Inhaltsindex links, linke Seite Modelle & Rollen, Darstellung und Quick Phrases, rechte Seite Zugang, Accounts, Skills & Plugins."},{"f":"desktop-settings-light.png","s":"settings","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen auf warmem Papier: zweispaltige Buchseite mit Falz, Inhaltsindex, Theme-Segment Hell/Dunkel, Serifen- und Bewegungsschalter, Quick Phrases, Zugang und Accountliste."},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobile Sitzung in Nachtstudio (390×844): Topbar mit Menü, Palette und Theme; einspaltiges Transkript mit gekürzter Nutzernotiz, Antwort, Tool-Zeile und schwebender Composer-Pille."},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Mobile Sitzung auf warmem Papier: Topbar, einspaltiges Transkript ohne horizontales Scrollen, 44-px-Bedienelemente und schwebende Composer-Pille mit Modell, Rolle, Denken und Senden."},{"f":"mobile-calendar-dark.png","s":"calendar","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobiles Terminheft in Nachtstudio: Monatskopf mit Navigation und Neu-Termin-Knopf, 6-Wochen-Raster mit 44-px-Tagesfeldern und Punkten, darunter die Agenda des gewählten Tages."},{"f":"mobile-calendar-light.png","s":"calendar","v":"mobile","t":"light","w":390,"h":844,"d":"Mobiles Terminheft auf warmem Papier: Monatsblatt mit warmem Heute-Feld, Terminpunkten, Tageswechsel und Agenda mit drei Terminen für Mo, 21. Dez."}]},"broadsheet":{"name":"Broadsheet","count":14,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Sitzungs-Workspace: links Projekt-/Sitzungsbaum (236 px), Mitte Transkript mit Run-Struktur und Tool-Call-Zeilen, rechts Kontext-Rail (308 px) mit Sitzungsfakten, Subagenten, geänderten Dateien und nächsten Terminen; Composer mit Modell-/Rollen-/Tool-Chips, Thinking, Kontext-Meter und Vibe-/Goal-Bar."},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Sitzungs-Workspace: links Projekt-/Sitzungsbaum (236 px), Mitte Transkript mit Run-Struktur und Tool-Call-Zeilen, rechts Kontext-Rail (308 px) mit Sitzungsfakten, Subagenten, geänderten Dateien und nächsten Terminen; Composer mit Modell-/Rollen-/Tool-Chips, Thinking, Kontext-Meter und Vibe-/Goal-Bar."},{"f":"desktop-nav-dark.png","s":"nav","v":"desktop","t":"dark","w":1440,"h":900,"d":"Arbeitspult: KPI-Streifen, dichte Sitzungstabelle (8 Sitzungen), Scheduled-Tasks-Tabelle mit Aktiv-Toggles, rechte Rail mit Projektfakten, Worktrees, Bots und Skills/Plugins."},{"f":"desktop-nav-light.png","s":"nav","v":"desktop","t":"light","w":1440,"h":900,"d":"Arbeitspult: KPI-Streifen, dichte Sitzungstabelle (8 Sitzungen), Scheduled-Tasks-Tabelle mit Aktiv-Toggles, rechte Rail mit Projektfakten, Worktrees, Bots und Skills/Plugins."},{"f":"desktop-calendar-dark.png","s":"calendar","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender: Wochen-Ressourcenraster Mo–Fr 08:00–18:00 mit Zeit-Slots, Jetzt-Linie 11:42, Feiertagsspalten, Aufgaben-/Cron-Spalte und Tagesübersicht in der Rail."},{"f":"desktop-calendar-light.png","s":"calendar","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender: Wochen-Ressourcenraster Mo–Fr 08:00–18:00 mit Zeit-Slots, Jetzt-Linie 11:42, Feiertagsspalten, Aufgaben-/Cron-Spalte und Tagesübersicht in der Rail."},{"f":"desktop-settings-dark.png","s":"settings","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen: zweigeteiltes Formular-Pane mit Kategorien links und Rollen-/Modell-Tabelle, Providern und Formularzeilen rechts; Konfigurations- und Kontrast-Rail."},{"f":"desktop-settings-light.png","s":"settings","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen: zweigeteiltes Formular-Pane mit Kategorien links und Rollen-/Modell-Tabelle, Providern und Formularzeilen rechts; Konfigurations- und Kontrast-Rail."},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Bonus: Login mit Broadsheet-Masthead, Passwortfeld, Angemeldet-bleiben-Schalter und lokalem Hinweis."},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Bonus: Login mit Broadsheet-Masthead, Passwortfeld, Angemeldet-bleiben-Schalter und lokalem Hinweis."},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Sitzungs-Workspace: links Projekt-/Sitzungsbaum (236 px), Mitte Transkript mit Run-Struktur und Tool-Call-Zeilen, rechts Kontext-Rail (308 px) mit Sitzungsfakten, Subagenten, geänderten Dateien und nächsten Terminen; Composer mit Modell-/Rollen-/Tool-Chips, Thinking, Kontext-Meter und Vibe-/Goal-Bar. Mobil 390×844: Topbar, Feed, Composer und 4er-Bottom-Tab-Bar (Kalender als Tages-Feed mit Wochenstreifen)."},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Sitzungs-Workspace: links Projekt-/Sitzungsbaum (236 px), Mitte Transkript mit Run-Struktur und Tool-Call-Zeilen, rechts Kontext-Rail (308 px) mit Sitzungsfakten, Subagenten, geänderten Dateien und nächsten Terminen; Composer mit Modell-/Rollen-/Tool-Chips, Thinking, Kontext-Meter und Vibe-/Goal-Bar. Mobil 390×844: Topbar, Feed, Composer und 4er-Bottom-Tab-Bar (Kalender als Tages-Feed mit Wochenstreifen)."},{"f":"mobile-calendar-dark.png","s":"calendar","v":"mobile","t":"dark","w":390,"h":844,"d":"Kalender: Wochen-Ressourcenraster Mo–Fr 08:00–18:00 mit Zeit-Slots, Jetzt-Linie 11:42, Feiertagsspalten, Aufgaben-/Cron-Spalte und Tagesübersicht in der Rail. Mobil 390×844: Topbar, Feed, Composer und 4er-Bottom-Tab-Bar (Kalender als Tages-Feed mit Wochenstreifen)."},{"f":"mobile-calendar-light.png","s":"calendar","v":"mobile","t":"light","w":390,"h":844,"d":"Kalender: Wochen-Ressourcenraster Mo–Fr 08:00–18:00 mit Zeit-Slots, Jetzt-Linie 11:42, Feiertagsspalten, Aufgaben-/Cron-Spalte und Tagesübersicht in der Rail. Mobil 390×844: Topbar, Feed, Composer und 4er-Bottom-Tab-Bar (Kalender als Tages-Feed mit Wochenstreifen)."}]},"studio-noir":{"name":"Studio Noir","count":14,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat/Session-Workspace: zentrale Glasplatte mit Transkript, Tool-Calls (bash/read/edit/task), Composer und kontextueller Glasplatte (Dateien, Subagenten, Session-Fakten)."},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat/Session-Workspace: zentrale Glasplatte mit Transkript, Tool-Calls (bash/read/edit/task), Composer und kontextueller Glasplatte (Dateien, Subagenten, Session-Fakten)."},{"f":"desktop-nav-dark.png","s":"nav","v":"desktop","t":"dark","w":1440,"h":900,"d":"Sitzungen als Deck: gestapelte Hero-Karte mit Vibe-Ziel, weitere Sitzungen, Projekte, Werkzeuge, Bots und Heute-Statistiken."},{"f":"desktop-nav-light.png","s":"nav","v":"desktop","t":"light","w":1440,"h":900,"d":"Sitzungen als Deck: gestapelte Hero-Karte mit Vibe-Ziel, weitere Sitzungen, Projekte, Werkzeuge, Bots und Heute-Statistiken."},{"f":"desktop-calendar-dark.png","s":"calendar","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender: schwebendes 6-Wochen-Glasraster Dezember 2026 mit Tageskarte (21. Dez) und Scheduled-Task-Liste."},{"f":"desktop-calendar-light.png","s":"calendar","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender: schwebendes 6-Wochen-Glasraster Dezember 2026 mit Tageskarte (21. Dez) und Scheduled-Task-Liste."},{"f":"desktop-settings-dark.png","s":"settings","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen als rechte Slide-over-Schicht über abgedimmtem Canvas: Rollen default/smol/plan/task, Tabs, Modellwahl."},{"f":"desktop-settings-light.png","s":"settings","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen als rechte Slide-over-Schicht über abgedimmtem Canvas: Rollen default/smol/plan/task, Tabs, Modellwahl."},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Login /login (Bonus): zentrale Glaskarte mit Access-Passwort über atmosphärischem Canvas."},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Login /login (Bonus): zentrale Glaskarte mit Access-Passwort über atmosphärischem Canvas."},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobiles Chat-Layout (390×844): gestapelte Glasplatte, kompakter Composer als Glas-Pille, schwebendes Bottom-Dock."},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Mobiles Chat-Layout (390×844): gestapelte Glasplatte, kompakter Composer als Glas-Pille, schwebendes Bottom-Dock."},{"f":"mobile-calendar-dark.png","s":"calendar","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobile Kalenderansicht (390×844): 6-Wochen-Raster mit Event-Punkten, Tageskarte, runder FAB, schwebendes Bottom-Dock."},{"f":"mobile-calendar-light.png","s":"calendar","v":"mobile","t":"light","w":390,"h":844,"d":"Mobile Kalenderansicht (390×844): 6-Wochen-Raster mit Event-Punkten, Tageskarte, runder FAB, schwebendes Bottom-Dock."}]},"mosaik":{"name":"Mosaik","count":18,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat/Session-Workspace: große Chat-Karte mit bunten Tool-Chips (bash/read/edit/task), Composer als eigene Karte, Sitzungs-, Ziel- und Subagenten-Karten im Rail."},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat/Session-Workspace in „Paper & Pop“: Paper-Grund, weiße Karten, Kobalt-/Tangerine-/Salbei-/Rose-Tints."},{"f":"desktop-nav-dark.png","s":"nav","v":"desktop","t":"dark","w":1440,"h":900,"d":"Übersicht: Bento-Board mit Sitzungen, Projekten, Kalender, Dateien, Subagenten, Terminal, Scheduled Tasks, Bots und Quick Phrases („Night Pop“)."},{"f":"desktop-nav-light.png","s":"nav","v":"desktop","t":"light","w":1440,"h":900,"d":"Übersicht: Bento-Board in „Paper & Pop“ mit getönten Kategorie-Karten."},{"f":"desktop-calendar-dark.png","s":"calendar","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender: Bento-Monat Dezember 2026 mit KW-Spalte, heutigem Tag (21.) und Termin-Pills, Tages-Karten, Aufgaben-Karten und Scheduled Task."},{"f":"desktop-calendar-light.png","s":"calendar","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender in „Paper & Pop“ mit farbigen Termin-Karten."},{"f":"desktop-settings-dark.png","s":"settings","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen: Kachel-Galerie mit Modellen & Rollen (default/smol/plan/task), Theme, Quick Phrases, Zugriff und Skills & Plugins."},{"f":"desktop-settings-light.png","s":"settings","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen in „Paper & Pop“ mit getönten Kacheln."},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Bonus: Login (/login) mit geteilter Mosaik-Karte und Passwortfeld."},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Bonus: Login in „Paper & Pop“."},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Chat als Vollbild-Sheet mit Composer-Karte (Rollen-Segment, Thinking, Senden) und Bottom-Tab-Bar."},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Chat als Vollbild-Sheet in „Paper & Pop“."},{"f":"mobile-calendar-dark.png","s":"calendar","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Kalender mit kompaktem Monatsraster (Event-Punkte), Tages-Karten und Aufgaben."},{"f":"mobile-calendar-light.png","s":"calendar","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Kalender in „Paper & Pop“."},{"f":"mobile-nav-dark.png","s":"nav","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Übersicht als 2-spaltiges Widget-Raster (Sitzungen, Projekte, Kalender, Dateien, Subagenten)."},{"f":"mobile-nav-light.png","s":"nav","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Übersicht in „Paper & Pop“."},{"f":"mobile-settings-dark.png","s":"settings","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Einstellungen als 2-spaltige Kachel-Galerie mit Theme-Umschalter."},{"f":"mobile-settings-light.png","s":"settings","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Einstellungen in „Paper & Pop“."}]},"kairos":{"name":"Kairos","count":16,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat/Session-Workspace: Datums-Schiene, Activity-Stream mit User-Einträgen, aufgeklapptem Agent-Run (bash/read/edit/task) und eingeklapptem zweiten Run, Kontextkarte rechts, Composer mit Goal-/Vibe-Bar."},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat/Session-Workspace im Leinen-Theme (hell)."},{"f":"desktop-nav-dark.png","s":"nav","v":"desktop","t":"dark","w":1440,"h":900,"d":"Navigation als Slide-over „Register“ über der Sitzung: Sitzungsliste nach Tagen, Register-Schiene mit Explorer, Projekten, Bots, Worktrees, Terminal, Aufgaben, Kalender, Statistik, Newsletter, Skills & Plugins, Einstellungen."},{"f":"desktop-nav-light.png","s":"nav","v":"desktop","t":"light","w":1440,"h":900,"d":"Register-Slide-over im Leinen-Theme."},{"f":"desktop-calendar-dark.png","s":"calendar","v":"desktop","t":"dark","w":1440,"h":900,"d":"Tagesbuch: Kalenderstreifen mit 6-Wochen-Raster (KW 48–53, aktive KW 52), Tages-Ledger mit geplanten Läufen und Terminen, rechte Tagesübersicht mit Aufgaben-Schaltern."},{"f":"desktop-calendar-light.png","s":"calendar","v":"desktop","t":"light","w":1440,"h":900,"d":"Tagesbuch/Kalender im Leinen-Theme."},{"f":"desktop-settings-dark.png","s":"settings","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungs-Sheet: Abschnittsnavigation und Modell-/Rollen-Zeilen (default, smol, plan, task)."},{"f":"desktop-settings-light.png","s":"settings","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungs-Sheet im Leinen-Theme."},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Login (/login): linke Tagesbuch-Bühne mit Timeline-Auszug, rechts Access-Passwort-Formular."},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Login im Leinen-Theme."},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobile Chat-Ansicht (390×844): kompakte Top-Bar, Sticky-Tageskopf, Timeline-Feed mit Run-Karte, fixierter Bottom-Composer."},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Mobile Chat-Ansicht im Leinen-Theme."},{"f":"mobile-calendar-dark.png","s":"calendar","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobile Tagesbuch-Ansicht: Sticky-Tageskopf, horizontaler Kalenderstreifen mit aktiver KW 52, Ledger mit geplanten Läufen und Terminen."},{"f":"mobile-calendar-light.png","s":"calendar","v":"mobile","t":"light","w":390,"h":844,"d":"Mobile Tagesbuch-Ansicht im Leinen-Theme."},{"f":"mobile-register-dark.png","s":"nav","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobiles Register als Vollbild-Slide-over: horizontale Bereichs-Tabs, Sitzungsliste."},{"f":"mobile-register-light.png","s":"nav","v":"mobile","t":"light","w":390,"h":844,"d":"Mobiles Register im Leinen-Theme."}]}};

  // Finale Richtungen (Item #114, Stand 2026-12-21): Atelier v2 (gewählt, O1) und
  // Atelier × Original × Mosaik (Owner-Nachtrag/Konzeptoption), generiert aus den Manifesten.
  Object.assign(GALLERY_DATA, {"atelier-v2":{"name":"Atelier v2","count":79,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat mit Session · Zustand ?view=chat&theme=dark"},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat mit Session · Zustand ?view=chat&theme=light"},{"f":"desktop-chat-empty-dark.png","s":"chat-empty","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat leer · Zustand ?view=empty&theme=dark"},{"f":"desktop-chat-empty-light.png","s":"chat-empty","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat leer · Zustand ?view=empty&theme=light"},{"f":"desktop-explorer-open-dark.png","s":"explorer-file-open","v":"desktop","t":"dark","w":1440,"h":900,"d":"Datei-Explorer mit offener Datei · Zustand ?view=explorer&file=README.md&theme=dark"},{"f":"desktop-explorer-open-light.png","s":"explorer-file-open","v":"desktop","t":"light","w":1440,"h":900,"d":"Datei-Explorer mit offener Datei · Zustand ?view=explorer&file=README.md&theme=light"},{"f":"desktop-calendar-month-dark.png","s":"calendar-month","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender — Monat · Zustand ?view=calendar&theme=dark"},{"f":"desktop-calendar-month-light.png","s":"calendar-month","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender — Monat · Zustand ?view=calendar&theme=light"},{"f":"desktop-calendar-week-dark.png","s":"calendar-week","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender — Woche · Zustand ?view=calendar&cal=week&theme=dark"},{"f":"desktop-calendar-week-light.png","s":"calendar-week","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender — Woche · Zustand ?view=calendar&cal=week&theme=light"},{"f":"desktop-calendar-day-dark.png","s":"calendar-day","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender — Tag · Zustand ?view=calendar&cal=day&date=2026-12-21&theme=dark"},{"f":"desktop-calendar-day-sheet-light.png","s":"calendar-day-sheet","v":"desktop","t":"light","w":1440,"h":900,"d":"Day-Sheet · Zustand ?view=calendar&overlay=day-sheet&date=2026-12-21&theme=light"},{"f":"desktop-calendar-day-sheet-dark.png","s":"calendar-day-sheet","v":"desktop","t":"dark","w":1440,"h":900,"d":"Day-Sheet · Zustand ?view=calendar&overlay=day-sheet&date=2026-12-21&theme=dark"},{"f":"desktop-calendar-event-dialog-light.png","s":"calendar-event-dialog","v":"desktop","t":"light","w":1440,"h":900,"d":"Termin-Dialog · Zustand ?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light"},{"f":"desktop-calendar-event-dialog-dark.png","s":"calendar-event-dialog","v":"desktop","t":"dark","w":1440,"h":900,"d":"Termin-Dialog · Zustand ?view=calendar&overlay=event-dialog&date=2026-12-21&theme=dark"},{"f":"desktop-scheduled-dark.png","s":"scheduled","v":"desktop","t":"dark","w":1440,"h":900,"d":"Geplante Aufgaben · Zustand ?view=scheduled&theme=dark"},{"f":"desktop-scheduled-light.png","s":"scheduled","v":"desktop","t":"light","w":1440,"h":900,"d":"Geplante Aufgaben · Zustand ?view=scheduled&theme=light"},{"f":"desktop-task-dialog-dark.png","s":"scheduled-dialog","v":"desktop","t":"dark","w":1440,"h":900,"d":"Aufgabe bearbeiten/neu · Zustand ?view=scheduled&theme=dark · Klick #scheduled-new"},{"f":"desktop-projects-dark.png","s":"projects","v":"desktop","t":"dark","w":1440,"h":900,"d":"Projekte · Zustand ?view=projects&theme=dark"},{"f":"desktop-projects-light.png","s":"projects","v":"desktop","t":"light","w":1440,"h":900,"d":"Projekte · Zustand ?view=projects&theme=light"},{"f":"desktop-skills-dark.png","s":"skills","v":"desktop","t":"dark","w":1440,"h":900,"d":"Skills · Zustand ?view=skills&theme=dark"},{"f":"desktop-skills-light.png","s":"skills","v":"desktop","t":"light","w":1440,"h":900,"d":"Skills · Zustand ?view=skills&theme=light"},{"f":"desktop-newsletter-dark.png","s":"newsletter","v":"desktop","t":"dark","w":1440,"h":900,"d":"Newsletter · Zustand ?view=newsletter&theme=dark"},{"f":"desktop-newsletter-light.png","s":"newsletter","v":"desktop","t":"light","w":1440,"h":900,"d":"Newsletter · Zustand ?view=newsletter&theme=light"},{"f":"desktop-stats-dark.png","s":"stats","v":"desktop","t":"dark","w":1440,"h":900,"d":"Statistik · Zustand ?view=stats&theme=dark"},{"f":"desktop-stats-light.png","s":"stats","v":"desktop","t":"light","w":1440,"h":900,"d":"Statistik · Zustand ?view=stats&theme=light"},{"f":"desktop-settings-models-dark.png","s":"settings-models","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen — Models · Zustand ?view=chat&overlay=settings&tab=models&theme=dark"},{"f":"desktop-settings-models-light.png","s":"settings-models","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen — Models · Zustand ?view=chat&overlay=settings&tab=models&theme=light"},{"f":"desktop-settings-themes-dark.png","s":"settings-themes","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen — Themes · Zustand ?view=chat&overlay=settings&tab=themes&theme=dark"},{"f":"desktop-settings-themes-light.png","s":"settings-themes","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen — Themes · Zustand ?view=chat&overlay=settings&tab=themes&theme=light"},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Login · Zustand ?view=login&theme=dark"},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Login · Zustand ?view=login&theme=light"},{"f":"desktop-recover-dark.png","s":"recover","v":"desktop","t":"dark","w":1440,"h":900,"d":"Recover · Zustand ?view=recover&theme=dark"},{"f":"desktop-recover-light.png","s":"recover","v":"desktop","t":"light","w":1440,"h":900,"d":"Recover · Zustand ?view=recover&theme=light"},{"f":"desktop-image-lightbox-dark.png","s":"lightbox","v":"desktop","t":"dark","w":1440,"h":900,"d":"Bild-Lightbox · Zustand ?view=chat&session=long&overlay=lightbox&theme=dark"},{"f":"desktop-search-dark.png","s":"search","v":"desktop","t":"dark","w":1440,"h":900,"d":"Schnellsuche · Zustand ?view=chat&overlay=search&theme=dark"},{"f":"desktop-stats-popover-dark.png","s":"popover","v":"desktop","t":"dark","w":1440,"h":900,"d":"Popover · Zustand ?view=chat&theme=dark · Klick #session-stats-btn"},{"f":"desktop-sidebar-collapsed-dark.png","s":"sidebar-collapsed","v":"desktop","t":"dark","w":1440,"h":900,"d":"Seitenleiste eingeklappt · Zustand ?view=chat&theme=dark · Klick #rail-sidebar-toggle"},{"f":"desktop-files-tab-edit-light.png","s":"files-tab-edit","v":"desktop","t":"light","w":1440,"h":900,"d":"Datei-Tab im Editiermodus · Zustand ?view=explorer&file=package.json&theme=light · Klick [data-file-mode=\"edit\"]"},{"f":"desktop-1024-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1024,"h":768,"d":"Chat mit Session (1024×768) · Zustand ?view=chat&theme=dark","vl":"Desktop 1024"},{"f":"desktop-1024-chat-light.png","s":"chat","v":"desktop","t":"light","w":1024,"h":768,"d":"Chat mit Session (1024×768) · Zustand ?view=chat&theme=light","vl":"Desktop 1024"},{"f":"desktop-1024-calendar-dark.png","s":"calendar-month","v":"desktop","t":"dark","w":1024,"h":768,"d":"Kalender — Monat (1024×768) · Zustand ?view=calendar&theme=dark","vl":"Desktop 1024"},{"f":"desktop-1024-explorer-open-dark.png","s":"explorer-file-open","v":"desktop","t":"dark","w":1024,"h":768,"d":"Datei-Explorer mit offener Datei (1024×768) · Zustand ?view=explorer&file=README.md&theme=dark","vl":"Desktop 1024"},{"f":"desktop-1024-settings-dark.png","s":"settings-models","v":"desktop","t":"dark","w":1024,"h":768,"d":"Einstellungen — Models (1024×768) · Zustand ?view=chat&overlay=settings&tab=models&theme=dark","vl":"Desktop 1024"},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Chat mit Session · Zustand ?view=chat&theme=dark"},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Chat mit Session · Zustand ?view=chat&theme=light"},{"f":"mobile-chat-empty-dark.png","s":"chat-empty","v":"mobile","t":"dark","w":390,"h":844,"d":"Chat leer · Zustand ?view=empty&theme=dark"},{"f":"mobile-chat-empty-light.png","s":"chat-empty","v":"mobile","t":"light","w":390,"h":844,"d":"Chat leer · Zustand ?view=empty&theme=light"},{"f":"mobile-explorer-dark.png","s":"explorer-file-open","v":"mobile","t":"dark","w":390,"h":844,"d":"Datei-Explorer mit offener Datei · Zustand ?view=explorer&file=README.md&theme=dark"},{"f":"mobile-calendar-month-dark.png","s":"calendar-month","v":"mobile","t":"dark","w":390,"h":844,"d":"Kalender — Monat · Zustand ?view=calendar&theme=dark"},{"f":"mobile-calendar-month-light.png","s":"calendar-month","v":"mobile","t":"light","w":390,"h":844,"d":"Kalender — Monat · Zustand ?view=calendar&theme=light"},{"f":"mobile-calendar-week-dark.png","s":"calendar-week","v":"mobile","t":"dark","w":390,"h":844,"d":"Kalender — Woche · Zustand ?view=calendar&cal=week&theme=dark"},{"f":"mobile-calendar-day-dark.png","s":"calendar-day","v":"mobile","t":"dark","w":390,"h":844,"d":"Kalender — Tag · Zustand ?view=calendar&cal=day&date=2026-12-21&theme=dark"},{"f":"mobile-day-sheet-dark.png","s":"calendar-day-sheet","v":"mobile","t":"dark","w":390,"h":844,"d":"Day-Sheet · Zustand ?view=calendar&overlay=day-sheet&date=2026-12-21&theme=dark"},{"f":"mobile-day-sheet-light.png","s":"calendar-day-sheet","v":"mobile","t":"light","w":390,"h":844,"d":"Day-Sheet · Zustand ?view=calendar&overlay=day-sheet&date=2026-12-21&theme=light"},{"f":"mobile-event-dialog-dark.png","s":"calendar-event-dialog","v":"mobile","t":"dark","w":390,"h":844,"d":"Termin-Dialog · Zustand ?view=calendar&overlay=event-dialog&date=2026-12-21&theme=dark"},{"f":"mobile-event-dialog-light.png","s":"calendar-event-dialog","v":"mobile","t":"light","w":390,"h":844,"d":"Termin-Dialog · Zustand ?view=calendar&overlay=event-dialog&date=2026-12-21&theme=light"},{"f":"mobile-nav-grid-dark.png","s":"mobile-nav","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobile Navigation (Nav-Grid) · Zustand ?view=chat&overlay=nav&theme=dark"},{"f":"mobile-nav-grid-light.png","s":"mobile-nav","v":"mobile","t":"light","w":390,"h":844,"d":"Mobile Navigation (Nav-Grid) · Zustand ?view=chat&overlay=nav&theme=light"},{"f":"mobile-sidebar-drawer-dark.png","s":"mobile-drawer","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobiler Sidebar-Drawer · Zustand ?view=chat&overlay=drawer&theme=dark"},{"f":"mobile-sidebar-drawer-light.png","s":"mobile-drawer","v":"mobile","t":"light","w":390,"h":844,"d":"Mobiler Sidebar-Drawer · Zustand ?view=chat&overlay=drawer&theme=light"},{"f":"mobile-sidebar-drawer-files-dark.png","s":"mobile-drawer","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobiler Drawer — Dateien · Zustand ?view=chat&overlay=drawer&theme=dark · Klick [data-drawer-tab=\"files\"]"},{"f":"mobile-scheduled-dark.png","s":"scheduled","v":"mobile","t":"dark","w":390,"h":844,"d":"Geplante Aufgaben · Zustand ?view=scheduled&theme=dark"},{"f":"mobile-scheduled-light.png","s":"scheduled","v":"mobile","t":"light","w":390,"h":844,"d":"Geplante Aufgaben · Zustand ?view=scheduled&theme=light"},{"f":"mobile-task-dialog-dark.png","s":"scheduled-dialog","v":"mobile","t":"dark","w":390,"h":844,"d":"Aufgabe bearbeiten/neu · Zustand ?view=scheduled&theme=dark · Klick #scheduled-new"},{"f":"mobile-settings-models-dark.png","s":"settings-models","v":"mobile","t":"dark","w":390,"h":844,"d":"Einstellungen — Models · Zustand ?view=chat&overlay=settings&tab=models&theme=dark"},{"f":"mobile-settings-models-light.png","s":"settings-models","v":"mobile","t":"light","w":390,"h":844,"d":"Einstellungen — Models · Zustand ?view=chat&overlay=settings&tab=models&theme=light"},{"f":"mobile-settings-themes-dark.png","s":"settings-themes","v":"mobile","t":"dark","w":390,"h":844,"d":"Einstellungen — Themes · Zustand ?view=chat&overlay=settings&tab=themes&theme=dark"},{"f":"mobile-settings-themes-light.png","s":"settings-themes","v":"mobile","t":"light","w":390,"h":844,"d":"Einstellungen — Themes · Zustand ?view=chat&overlay=settings&tab=themes&theme=light"},{"f":"mobile-login-dark.png","s":"login","v":"mobile","t":"dark","w":390,"h":844,"d":"Login · Zustand ?view=login&theme=dark"},{"f":"mobile-login-light.png","s":"login","v":"mobile","t":"light","w":390,"h":844,"d":"Login · Zustand ?view=login&theme=light"},{"f":"mobile-recover-dark.png","s":"recover","v":"mobile","t":"dark","w":390,"h":844,"d":"Recover · Zustand ?view=recover&theme=dark"},{"f":"mobile-projects-light.png","s":"projects","v":"mobile","t":"light","w":390,"h":844,"d":"Projekte · Zustand ?view=projects&theme=light"},{"f":"mobile-skills-dark.png","s":"skills","v":"mobile","t":"dark","w":390,"h":844,"d":"Skills · Zustand ?view=skills&theme=dark"},{"f":"mobile-newsletter-light.png","s":"newsletter","v":"mobile","t":"light","w":390,"h":844,"d":"Newsletter · Zustand ?view=newsletter&theme=light"},{"f":"mobile-stats-light.png","s":"stats","v":"mobile","t":"light","w":390,"h":844,"d":"Statistik · Zustand ?view=stats&theme=light"},{"f":"mobile-image-lightbox-dark.png","s":"lightbox","v":"mobile","t":"dark","w":390,"h":844,"d":"Bild-Lightbox · Zustand ?view=chat&session=long&overlay=lightbox&theme=dark"},{"f":"mobile-search-dark.png","s":"search","v":"mobile","t":"dark","w":390,"h":844,"d":"Schnellsuche · Zustand ?view=chat&overlay=search&theme=dark"},{"f":"mobile-model-popover-dark.png","s":"popover","v":"mobile","t":"dark","w":390,"h":844,"d":"Popover · Zustand ?view=chat&theme=dark · Klick #model-btn"}]},"atelier-original-mosaik":{"name":"Atelier × Original × Mosaik","count":41,"images":[{"f":"desktop-chat-dark.png","s":"chat","v":"desktop","t":"dark","w":1440,"h":900,"d":"Chat-Sitzung (Original-Shell, Atelier-Papier, Material an Prozess-/Antwortblöcken)"},{"f":"desktop-chat-light.png","s":"chat","v":"desktop","t":"light","w":1440,"h":900,"d":"Chat-Sitzung hell (Editorial Paper)"},{"f":"desktop-chat-empty-dark.png","s":"empty","v":"desktop","t":"dark","w":1440,"h":900,"d":"Neue Sitzung / Empty-State (Original-Layout, Materialkanten)"},{"f":"desktop-explorer-dark.png","s":"explorer","v":"desktop","t":"dark","w":1440,"h":900,"d":"Explorer mit Datei-Panel rechts (Original 3-Spalten-Layout)"},{"f":"desktop-calendar-month-dark.png","s":"calendar-month","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender Monat (Original-Toolbar, 7×6-Raster, Mosaik nur als Chip-/Kartenmaterial)"},{"f":"desktop-calendar-month-light.png","s":"calendar-month","v":"desktop","t":"light","w":1440,"h":900,"d":"Kalender Monat hell"},{"f":"desktop-calendar-week-dark.png","s":"calendar-week","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender Woche"},{"f":"desktop-calendar-day-dark.png","s":"calendar-day","v":"desktop","t":"dark","w":1440,"h":900,"d":"Kalender Tag"},{"f":"desktop-day-sheet-dark.png","s":"calendar-day-sheet","v":"desktop","t":"dark","w":1440,"h":900,"d":"Day-Sheet mit Mosaik-Karten pro Termin (Tints je Terminfarbe)"},{"f":"desktop-day-sheet-light.png","s":"calendar-day-sheet","v":"desktop","t":"light","w":1440,"h":900,"d":"Day-Sheet hell mit Mosaik-Karten"},{"f":"desktop-event-dialog-dark.png","s":"calendar-event-dialog","v":"desktop","t":"dark","w":1440,"h":900,"d":"Event-Dialog (Original-Felder und Footer)"},{"f":"desktop-projects-dark.png","s":"projects","v":"desktop","t":"dark","w":1440,"h":900,"d":"Projekte: Bento-Widget-Reihe + Bento-Projektkacheln mit Sub-Zellen"},{"f":"desktop-projects-light.png","s":"projects","v":"desktop","t":"light","w":1440,"h":900,"d":"Projekte hell: Bento-Widgets + Projektkacheln"},{"f":"desktop-stats-dark.png","s":"stats","v":"desktop","t":"dark","w":1440,"h":900,"d":"Statistik: KPI-Bento-Grid aus Demo-Sitzungen"},{"f":"desktop-stats-light.png","s":"stats","v":"desktop","t":"light","w":1440,"h":900,"d":"Statistik hell: KPI-Bento-Grid"},{"f":"desktop-scheduled-dark.png","s":"scheduled","v":"desktop","t":"dark","w":1440,"h":900,"d":"Geplante Aufgaben: modulare Bento-Task-Kacheln mit Sub-Zellen"},{"f":"desktop-scheduled-light.png","s":"scheduled","v":"desktop","t":"light","w":1440,"h":900,"d":"Geplante Aufgaben hell: Bento-Task-Kacheln"},{"f":"desktop-skills-dark.png","s":"skills","v":"desktop","t":"dark","w":1440,"h":900,"d":"Skills (Original-Layout, Atelier-Papier)"},{"f":"desktop-newsletter-dark.png","s":"newsletter","v":"desktop","t":"dark","w":1440,"h":900,"d":"Newsletter (Original-Leerzustand)"},{"f":"desktop-settings-models-dark.png","s":"settings-models","v":"desktop","t":"dark","w":1440,"h":900,"d":"Einstellungen (Original-Fenstergeometrie, Mosaik nur Kartenmaterial)"},{"f":"desktop-settings-themes-light.png","s":"settings-themes","v":"desktop","t":"light","w":1440,"h":900,"d":"Einstellungen Themes hell"},{"f":"desktop-login-dark.png","s":"login","v":"desktop","t":"dark","w":1440,"h":900,"d":"Login (zentrierte Original-Karte, Mosaik-Kartenkante + Tint-Streifen)"},{"f":"desktop-login-light.png","s":"login","v":"desktop","t":"light","w":1440,"h":900,"d":"Login hell"},{"f":"desktop-recover-dark.png","s":"recover","v":"desktop","t":"dark","w":1440,"h":900,"d":"Passwort wiederherstellen"},{"f":"desktop-lightbox-dark.png","s":"lightbox","v":"desktop","t":"dark","w":1440,"h":900,"d":"Lightbox (Esc schließt, Original-Overlay)"},{"f":"mobile-chat-dark.png","s":"chat","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Chat mit Original-Topbar (2 Zeilen) und Drawer-Trigger"},{"f":"mobile-chat-light.png","s":"chat","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Chat hell"},{"f":"mobile-chat-empty-dark.png","s":"empty","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Neue Sitzung"},{"f":"mobile-calendar-dark.png","s":"calendar-month","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Kalender Monat (7×6-Raster, Day-Sheet als Drilldown)"},{"f":"mobile-day-sheet-dark.png","s":"calendar-day-sheet","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Day-Sheet mit Mosaik-Karten"},{"f":"mobile-projects-dark.png","s":"projects","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Projekte mit Bento-Widgets (2 Spalten) und Bento-Projektkacheln"},{"f":"mobile-projects-light.png","s":"projects","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Projekte hell"},{"f":"mobile-stats-dark.png","s":"stats","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Statistik KPI-Bento"},{"f":"mobile-stats-light.png","s":"stats","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Statistik hell"},{"f":"mobile-scheduled-dark.png","s":"scheduled","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Geplante Aufgaben als Bento-Task-Kacheln"},{"f":"mobile-scheduled-light.png","s":"scheduled","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Geplante Aufgaben hell"},{"f":"mobile-nav-dark.png","s":"mobile-nav","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: 3×3-Navigationsgrid (Original)"},{"f":"mobile-drawer-dark.png","s":"mobile-drawer","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Sidebar-Drawer (Original)"},{"f":"mobile-settings-dark.png","s":"settings","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Einstellungen"},{"f":"mobile-login-dark.png","s":"login","v":"mobile","t":"dark","w":390,"h":844,"d":"Mobil: Login"},{"f":"mobile-login-light.png","s":"login","v":"mobile","t":"light","w":390,"h":844,"d":"Mobil: Login hell"}]}});

  var SCREEN_LABELS = {
    chat: "Chat / Sitzung",
    nav: "Übersicht / Navigation",
    calendar: "Kalender",
    settings: "Einstellungen",
    login: "Login",
    palette: "Befehlspalette",
    "chat-empty": "Chat leer / Neue Sitzung",
    empty: "Neue Sitzung (Empty-State)",
    "explorer-file-open": "Datei-Explorer (Datei offen)",
    explorer: "Datei-Explorer",
    "calendar-month": "Kalender — Monat",
    "calendar-week": "Kalender — Woche",
    "calendar-day": "Kalender — Tag",
    "calendar-day-sheet": "Kalender — Day-Sheet",
    "calendar-event-dialog": "Kalender — Termin-Dialog",
    scheduled: "Geplante Aufgaben",
    "scheduled-dialog": "Geplante Aufgaben — Task-Dialog",
    projects: "Projekte",
    skills: "Skills",
    newsletter: "Newsletter",
    stats: "Statistik",
    "settings-models": "Einstellungen — Models",
    "settings-themes": "Einstellungen — Themes",
    recover: "Passwort wiederherstellen (Recover)",
    lightbox: "Bild-Lightbox",
    search: "Schnellsuche",
    popover: "Popover",
    "sidebar-collapsed": "Seitenleiste eingeklappt",
    "files-tab-edit": "Datei-Tab im Editiermodus",
    "mobile-nav": "Mobile Navigation (Nav-Grid)",
    "mobile-drawer": "Mobiler Drawer (Sidebar/Dateien)"
  };

  var THEME_LABELS = { dark: "Dark", light: "Light" };
  var VIEWPORT_LABELS = { desktop: "Desktop", mobile: "Mobil" };

  function label(map, key) {
    return map[key] || key;
  }

  var shotsContainers = Array.prototype.slice.call(document.querySelectorAll("[data-shots]"));
  var allFigures = [];
  var currentFilter = "all";
  var lastTrigger = null;

  var dialog = document.getElementById("lightbox");
  var dialogImg = document.getElementById("lightboxImg");
  var dialogTitle = document.getElementById("lightboxTitle");
  var dialogCaption = document.getElementById("lightboxCaption");
  var dialogClose = document.getElementById("lightboxClose");

  function buildGallery(container) {
    var slug = container.getAttribute("data-shots");
    var concept = GALLERY_DATA[slug];
    if (!concept) return;

    var frag = document.createDocumentFragment();
    concept.images.forEach(function (item) {
      var screenLabel = label(SCREEN_LABELS, item.s);
      var viewportLabel = label(VIEWPORT_LABELS, item.v);
      var themeLabel = label(THEME_LABELS, item.t);
      var title = concept.name + " — " + screenLabel + " (" + viewportLabel + ", " + themeLabel + ")";
      var alt = title + ": " + item.d;
      var src = "concepts/" + slug + "/png/" + item.f;

      var figure = document.createElement("figure");
      figure.className = "shot";
      figure.setAttribute("data-viewport", item.v);
      figure.setAttribute("data-theme", item.t);
      figure.setAttribute("data-screen", item.s);
      figure.setAttribute("data-concept", slug);

      var button = document.createElement("button");
      button.type = "button";
      button.className = "shot-btn";
      button.setAttribute("data-lightbox", "");
      button.setAttribute("data-src", src);
      button.setAttribute("data-alt", alt);
      button.setAttribute("data-title", title);
      button.setAttribute("data-caption", item.d);
      button.setAttribute("aria-label", "Screenshot in Lightbox öffnen: " + title);

      var frame = document.createElement("span");
      frame.className = "shot-frame";

      var img = document.createElement("img");
      img.src = src;
      img.alt = alt;
      img.width = item.w || (item.v === "mobile" ? 390 : 1440);
      img.height = item.h || (item.v === "mobile" ? 844 : 900);
      img.decoding = "async";
      img.setAttribute("data-shot-img", "");

      var meta = document.createElement("span");
      meta.className = "shot-meta";

      var screenEl = document.createElement("span");
      screenEl.className = "shot-screen";
      screenEl.textContent = screenLabel;

      var tagsEl = document.createElement("span");
      tagsEl.className = "shot-tags";
      tagsEl.textContent = (item.vl || viewportLabel) + " · " + themeLabel;

      meta.appendChild(screenEl);
      meta.appendChild(tagsEl);
      frame.appendChild(img);
      button.appendChild(frame);
      button.appendChild(meta);
      figure.appendChild(button);
      frag.appendChild(figure);
      allFigures.push(figure);
    });
    container.appendChild(frag);

    var heading = container.parentNode.querySelector(".shots-head h3");
    if (heading) {
      var countSpan = document.createElement("span");
      countSpan.className = "shot-count";
      countSpan.setAttribute("data-count-for", slug);
      countSpan.style.fontFamily = "var(--font-mono)";
      countSpan.style.fontSize = "14px";
      countSpan.style.fontWeight = "600";
      countSpan.style.marginLeft = "8px";
      countSpan.style.color = "var(--muted)";
      heading.appendChild(countSpan);
    }
  }

  function updateCounts() {
    var visibleTotal = 0;
    shotsContainers.forEach(function (container) {
      var slug = container.getAttribute("data-shots");
      var figures = container.querySelectorAll(".shot");
      var visible = 0;
      Array.prototype.forEach.call(figures, function (fig) {
        var show = currentFilter === "all" || fig.getAttribute("data-viewport") === currentFilter;
        fig.hidden = !show;
        if (show) visible += 1;
      });
      visibleTotal += visible;
      var countEl = document.querySelector('[data-count-for="' + slug + '"]');
      if (countEl) {
        countEl.textContent = "(" + visible + " / " + figures.length + ")";
      }
    });
    var status = document.getElementById("filterStatus");
    if (status) {
      status.textContent = visibleTotal + " von " + allFigures.length + " Screenshots sichtbar.";
    }
  }

  function initFilter() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll(".filter-btn"));
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentFilter = btn.getAttribute("data-filter") || "all";
        buttons.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        updateCounts();
      });
    });
  }

  function initTheme() {
    var toggle = document.getElementById("themeToggle");
    var labelEl = document.getElementById("themeToggleLabel");
    if (!toggle) return;
    function sync() {
      var theme = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      if (labelEl) labelEl.textContent = "Galerie-Theme: " + (theme === "light" ? "Hell" : "Dunkel");
      toggle.setAttribute("aria-label", "Theme der Galerie wechseln (aktuell: " + (theme === "light" ? "Hell" : "Dunkel") + ")");
    }
    toggle.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      sync();
    });
    sync();
  }

  function openLightbox(trigger) {
    if (!dialog || typeof dialog.showModal !== "function") return;
    lastTrigger = trigger;
    var src = trigger.getAttribute("data-src") || "";
    if (dialogImg) {
      dialogImg.src = src;
      dialogImg.alt = trigger.getAttribute("data-alt") || "";
    }
    if (dialogTitle) dialogTitle.textContent = trigger.getAttribute("data-title") || "Screenshot";
    if (dialogCaption) dialogCaption.textContent = trigger.getAttribute("data-caption") || "";
    if (!dialog.open) {
      dialog.showModal();
    }
    if (dialogClose) dialogClose.focus();
  }

  function closeLightbox() {
    if (dialog && dialog.open) dialog.close();
  }

  function restoreFocus() {
    if (lastTrigger && typeof lastTrigger.focus === "function" && document.contains(lastTrigger)) {
      lastTrigger.focus();
    }
    lastTrigger = null;
  }

  function initLightbox() {
    if (!dialog || !dialogImg) return;

    document.addEventListener("click", function (event) {
      var trigger = event.target.closest ? event.target.closest("[data-lightbox]") : null;
      if (trigger) {
        event.preventDefault();
        openLightbox(trigger);
      }
    });

    if (dialogClose) {
      dialogClose.addEventListener("click", function () {
        closeLightbox();
      });
    }

    // Klick auf den Backdrop (außerhalb des Inhalts) schließt die Lightbox.
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) {
        closeLightbox();
      }
    });

    // Esc wird nativ über cancel/close behandelt; Fokus explizit zurückgeben.
    dialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeLightbox();
    });

    dialog.addEventListener("close", function () {
      restoreFocus();
    });

    // Fokusfalle: solange die Lightbox offen ist, bleibt Tab innerhalb des Dialogs.
    dialog.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      var focusables = Array.prototype.slice.call(dialog.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"))
        .filter(function (el) {
          return !el.disabled && el.getClientRects().length > 0;
        });
      if (!focusables.length) {
        event.preventDefault();
        return;
      }
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      var active = document.activeElement;
      var inside = dialog.contains(active);
      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    });

    // Pfeiltasten wechseln zwischen den sichtbaren Screenshots desselben Konzepts.
    dialog.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      if (!lastTrigger) return;
      var container = lastTrigger.closest(".shots, .compare-grid");
      if (!container) return;
      var buttons = Array.prototype.slice.call(container.querySelectorAll(".shot-btn")).filter(function (btn) {
        var card = btn.closest(".shot, .compare-card");
        return !card || !card.hidden;
      });
      var idx = buttons.indexOf(lastTrigger);
      if (idx === -1) return;
      var nextIdx = event.key === "ArrowRight" ? (idx + 1) % buttons.length : (idx - 1 + buttons.length) % buttons.length;
      var nextTrigger = buttons[nextIdx];
      if (!nextTrigger) return;
      event.preventDefault();
      lastTrigger = nextTrigger;
      dialogImg.src = nextTrigger.getAttribute("data-src") || "";
      dialogImg.alt = nextTrigger.getAttribute("data-alt") || "";
      if (dialogTitle) dialogTitle.textContent = nextTrigger.getAttribute("data-title") || "Screenshot";
      if (dialogCaption) dialogCaption.textContent = nextTrigger.getAttribute("data-caption") || "";
    });
  }

  function init() {
    shotsContainers.forEach(buildGallery);
    initFilter();
    initTheme();
    initLightbox();
    updateCounts();
    document.documentElement.setAttribute("data-gallery-ready", "1");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
