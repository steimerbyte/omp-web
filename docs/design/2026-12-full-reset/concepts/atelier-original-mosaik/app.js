/* Atelier v2 — Offline-Click-Dummy für omp-web (Item #114)
 * Kein Server, keine externen Requests, keine Abhängigkeiten.
 * Layout und Bedienreihenfolge folgen dem Original; visuell Atelier.
 */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- utils */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const icon = (name, cls) => `<svg class="ic ${cls || ""}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const pad2 = (n) => String(n).padStart(2, "0");

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function inlineMd(escaped) {
    return escaped
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*\s][^*]*)\*/g, "<em>$1</em>");
  }
  function mdToHtml(md) {
    const lines = String(md).split("\n");
    let html = "";
    let i = 0;
    let listType = null;
    const closeList = () => { if (listType) { html += `</${listType}>`; listType = null; } };
    while (i < lines.length) {
      const line = lines[i];
      if (line.startsWith("```")) {
        closeList();
        const code = [];
        i++;
        while (i < lines.length && !lines[i].startsWith("```")) { code.push(lines[i]); i++; }
        i++;
        html += `<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`;
        continue;
      }
      if (line.trim() === "") { closeList(); i++; continue; }
      if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        closeList();
        const header = line.split("|").slice(1, -1).map((c) => c.trim());
        const rows = [];
        i += 2;
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) {
          rows.push(lines[i].split("|").slice(1, -1).map((c) => c.trim()));
          i++;
        }
        html += `<div class="table-wrap"><table><thead><tr>${header.map((h) => `<th>${inlineMd(escapeHtml(h))}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inlineMd(escapeHtml(c))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        continue;
      }
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        closeList();
        const tag = h[1].length <= 2 ? "h3" : "h4";
        html += `<${tag}>${inlineMd(escapeHtml(h[2]))}</${tag}>`;
        i++;
        continue;
      }
      const ul = line.match(/^\s*[-*]\s+(.*)$/);
      if (ul) {
        if (listType !== "ul") { closeList(); html += "<ul>"; listType = "ul"; }
        html += `<li>${inlineMd(escapeHtml(ul[1]))}</li>`;
        i++;
        continue;
      }
      const ol = line.match(/^\s*\d+\.\s+(.*)$/);
      if (ol) {
        if (listType !== "ol") { closeList(); html += "<ol>"; listType = "ol"; }
        html += `<li>${inlineMd(escapeHtml(ol[1]))}</li>`;
        i++;
        continue;
      }
      closeList();
      const para = [line];
      i++;
      while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,4}\s|```|\s*[-*]\s|\s*\d+\.\s|\|)/.test(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      html += `<p>${inlineMd(escapeHtml(para.join(" ")))}</p>`;
    }
    closeList();
    return html;
  }
  function plainPreview(md) {
    const clean = String(md)
      .replace(/```[\s\S]*?```/g, " ")
      .split("\n")
      .filter((l) => !/^\s*\|/.test(l) && !/^#{1,4}\s/.test(l) && l.trim() !== "")
      .map((l) => l.replace(/^\s*([-*]|\d+\.)\s+/, "").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\*([^*]+)\*/g, "$1"))
      .join(" ");
    return clean.length > 120 ? clean.slice(0, 120).replace(/\s+\S*$/, "") + " …" : clean;
  }

  /* ---------------------------------------------------------------- dates */
  const TODAY = "2026-12-21";
  const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const MONTHS_SHORT = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
  const WEEKDAYS_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const HOLIDAYS = { "2026-12-25": "1. Weihnachtstag", "2026-12-26": "2. Weihnachtstag" };

  const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseYmd = (s) => { const p = String(s || "").split("-").map(Number); if (p.length !== 3 || p.some(isNaN)) return null; const d = new Date(p[0], p[1] - 1, p[2]); return ymd(d) === s ? d : null; };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const ddmm = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
  const longDate = (d) => `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  function mondayOf(d) { const off = (d.getDay() + 6) % 7; return addDays(d, -off); }
  function isoWeek(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }
  function parseGermanDate(s) {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(s || "").trim());
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return (d.getMonth() === +m[2] - 1 && d.getDate() === +m[1]) ? d : null;
  }
  function parseTime(s) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || "").trim());
    if (!m) return null;
    const h = +m[1], mi = +m[2];
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }
  const isMobile = () => window.matchMedia("(max-width: 760px)").matches;

  /* ---------------------------------------------------------------- demo data */
  const PROJECT = "/tmp/omp-audit-project";
  const FILES = {
    "README.md": { lang: "markdown", content: "# Demo-Projekt\n\nBeispielprojekt fuer das UI-Audit.\n", preview: "markdown" },
    "package.json": { lang: "json", content: '{"name":"demo-project","version":"0.1.0"}\n', preview: "code" },
    "src/app.ts": { lang: "typescript", content: "export function main() {\n  console.log('hello');\n}\n", preview: "code" },
    "src/components/Button.tsx": { lang: "tsx", content: "export function Button() { return <button>OK</button>; }\n", preview: "code" },
    "docs/notes.md": { lang: "markdown", content: "# Notes\n\n- Punkt eins\n- Punkt zwei\n", preview: "markdown" }
  };
  const fileBytes = (name) => new Blob([FILES[name].content]).size;
  const fileLines = (name) => FILES[name].content.split("\n").length;

  const MODEL_NAMES = { "demo-pro": "Demo Pro", "demo-fast": "Demo Fast", "demo-max": "Demo Max" };
  const THINKING_NAMES = { inherit: "Aus globaler Konfiguration", off: "Aus", minimal: "Minimal", low: "Niedrig", medium: "Mittel", high: "Hoch", max: "Maximal" };
  const CRON_DESC = { "0 7 * * 1-5": "Werktags um 07:00", "0 8 * * 1": "Montags um 08:00", "0 6 1 * *": "Jeden 1. des Monats um 06:00" };

  let EVENTS = [
    { id: "ev-1", title: "Design-Review Werkhalle", description: "Navigation, Dichte und Kontraste durchgehen.", location: "Raum 3", date: "2026-12-21", endDate: "2026-12-21", start: "10:00", end: "11:30", allDay: false, color: "accent" },
    { id: "ev-2", title: "Winter-Sprint Planung", description: "", location: "", date: "2026-12-22", endDate: "2026-12-22", start: "00:00", end: "23:59", allDay: true, color: "success" },
    { id: "ev-3", title: "Wochen-Sync", description: "Kurzer Statusabgleich", location: "", date: "2026-12-23", endDate: "2026-12-23", start: "09:00", end: "09:30", allDay: false, color: "warning" },
    { id: "ev-4", title: "Jahresabschluss", description: "", location: "Online", date: "2026-12-24", endDate: "2026-12-24", start: "14:00", end: "16:00", allDay: false, color: "violet" },
    { id: "ev-5", title: "Audit-Abgabe", description: "", location: "", date: "2026-12-21", endDate: "2026-12-21", start: "00:00", end: "23:59", allDay: true, color: "danger" },
    { id: "ev-6", title: "1:1 mit Ops", description: "", location: "", date: "2026-12-22", endDate: "2026-12-22", start: "15:00", end: "15:45", allDay: false, color: "accent" },
    { id: "ev-7", title: "Silvester-Vorbereitung", description: "", location: "", date: "2026-12-31", endDate: "2026-12-31", start: "17:00", end: "18:00", allDay: false, color: "warning" },
    { id: "ev-8", title: "Adventskalender Türchen 21", description: "", location: "", date: "2026-12-21", endDate: "2026-12-21", start: "08:00", end: "08:15", allDay: false, color: "success" },
    { id: "ev-9", title: "Team-Frühstück", description: "", location: "", date: "2026-12-18", endDate: "2026-12-18", start: "09:00", end: "10:00", allDay: false, color: "accent" },
    { id: "ev-10", title: "Release omp-web 0.31", description: "", location: "", date: "2026-12-17", endDate: "2026-12-17", start: "00:00", end: "23:59", allDay: true, color: "accent" }
  ];

  let TASKS = [
    { id: "task-1", name: "Täglicher Build-Check", cron: "0 7 * * 1-5", prompt: "Prüfe den Produktionsbuild und melde Fehler.", model: "demo-fast", thinking: "medium", enabled: true, lastRunAt: "21.12.2026 07:00", lastRunRel: "vor 1 Std.", lastRunStatus: "ok", nextRun: "22.12.2026 07:00", nextRunRel: "in 10 Std.", cwd: PROJECT },
    { id: "task-2", name: "Wochen-Newsletter KI", cron: "0 8 * * 1", prompt: "Recherchiere die wichtigsten KI-Meldungen der Woche und schreibe einen Newsletter.", model: "demo-max", thinking: "high", enabled: true, lastRunAt: "15.12.2026 08:00", lastRunRel: "vor 6 Tagen", lastRunStatus: "error", nextRun: "22.12.2026 08:00", nextRunRel: "in 11 Std.", cwd: PROJECT },
    { id: "task-3", name: "Monatliches Backup-Protokoll", cron: "0 6 1 * *", prompt: "Erstelle ein Protokoll über die Backup-Läufe des Monats.", model: "demo-pro", thinking: "inherit", enabled: false, lastRunAt: null, lastRunRel: "", lastRunStatus: null, nextRun: null, nextRunRel: "", cwd: PROJECT }
  ];

  const SESSION_TITLES = {
    main: "Werkhalle: Navigation und Dichte prüfen",
    calendar: "Kalender Dezember planen",
    long: "Langer Verlauf: Überlauf und Dichte"
  };

  // Demo-Screenshot als Data-URI-SVG (kein Netzwerk)
  const DEMO_IMAGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600" role="img" aria-label="Skizze: Mobile Topbar">
  <rect width="960" height="600" fill="#FAF6EE"/>
  <rect x="292" y="64" width="376" height="472" rx="26" fill="#FFFDF8" stroke="#B3A590" stroke-width="3"/>
  <rect x="310" y="88" width="340" height="48" rx="8" fill="#F3EDE2" stroke="#D8CEBD"/>
  <rect x="322" y="100" width="24" height="24" rx="5" fill="#9E421C"/>
  <rect x="356" y="102" width="24" height="24" rx="5" fill="#D8CEBD"/>
  <text x="394" y="106" font-family="Georgia, serif" font-size="13" fill="#241F19">Werkhalle: Navigation</text>
  <rect x="394" y="118" width="160" height="7" rx="3" fill="#D8CEBD"/>
  <rect x="650" y="96" width="70" height="30" rx="6" fill="#F6E4D6" stroke="#9E421C" stroke-dasharray="4 3"/>
  <text x="660" y="116" font-family="monospace" font-size="12" fill="#8A3A17">überläuft →</text>
  <rect x="740" y="96" width="70" height="30" rx="6" fill="#F6E4D6" stroke="#9E421C" stroke-dasharray="4 3"/>
  <text x="750" y="116" font-family="monospace" font-size="12" fill="#8A3A17">abgeschnitten</text>
  <rect x="326" y="166" width="308" height="16" rx="4" fill="#F3EDE2"/>
  <rect x="326" y="192" width="240" height="16" rx="4" fill="#F3EDE2"/>
  <rect x="326" y="230" width="308" height="76" rx="12" fill="#F3EDE2"/>
  <rect x="326" y="322" width="308" height="140" rx="12" fill="#FFFDF8" stroke="#B3A590"/>
  <rect x="342" y="338" width="150" height="9" rx="4" fill="#9E421C"/>
  <rect x="342" y="360" width="252" height="8" rx="4" fill="#D8CEBD"/>
  <rect x="342" y="378" width="220" height="8" rx="4" fill="#D8CEBD"/>
  <rect x="342" y="396" width="240" height="8" rx="4" fill="#D8CEBD"/>
  <rect x="342" y="424" width="276" height="24" rx="7" fill="#3D2A1E" opacity="0.9"/>
  <text x="352" y="440" font-family="monospace" font-size="11" fill="#EFE7DA">Telemetrie · Token · Kontext   →   abgeschnitten</text>
  <text x="480" y="574" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#6B5F51">Ist-Aufnahme: Topbar-Überlauf bei 390 px</text>
</svg>`;
  const DEMO_IMAGE = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(DEMO_IMAGE_SVG);

  const SESSIONS = {
    main: {
      meta: "2.975 in · 420 out · 18.000 cache R · $0.0018",
      turns: [
        {
          time: "10:15", time2: "10:15", expanded: false,
          user: "Bitte prüfe die Navigation der Werkhalle. Wo verstecken sich Aktionen, die man täglich braucht?",
          process: { count: "1 NACHRICHT", tools: "1 TOOL-AUFRUF", rows: [{ name: "read", arg: "components/AppRail.tsx", status: "fertig" }] },
          answer: "Die täglichen Aktionen liegen in **drei** Ebenen verteilt:\n\n1. **AppRail** (72 px): Neue Sitzung, Projekte, Kalender, Geplante Aufgaben, Skills, Newsletter, Einstellungen.\n2. **SessionSidebar** (320 px): Projektkopf, Suche, Bots, Projekte, Sitzungen, Datei-Explorer.\n3. **Topbar** (48 px): Theme, Sprache, Sitzungsaktionen, Telemetrie, Session-Info, Panel-Toggle.\n\n### Erste Beobachtung\n\n| Aktion | Ort | Trefferfläche |\n|---|---|---|\n| Neue Sitzung | AppRail oben | 64×56 px |\n| Einstellungen | AppRail unten | 64×56 px |\n| Sidebar ein/aus | AppRail unten | 64×56 px |\n| Modell wechseln | Topbar | 28 px hoch |\n\n```tsx\nconst NAV = [\"Arbeit\", \"System\"] as const;\nexport function Rail() {\n  return <nav aria-label=\"Hauptnavigation\">{NAV.join(\" / \")}</nav>;\n}\n```"
        },
        {
          time: "10:15", time2: "10:16", expanded: true,
          user: "Vergleiche das mit dem Kalender: wie viele Klicks braucht ein neuer Termin?",
          process: { count: "1 NACHRICHT", tools: "1 TOOL-AUFRUF", rows: [{ name: "bash", arg: "rg -n 'newEvent|onCreate' src", status: "fertig" }] },
          answer: "Ein neuer Termin braucht **zwei** Klicks: erst die Tageszelle öffnen, dann im Sheet „Neuer Termin“. Auf dem Desktop fehlt ein sichtbarer Primär-Button im Kopf; die einzige Beschriftung ist das Plus-Symbol rechts oben im Raster."
        },
        {
          time: "10:16", time2: "10:16", expanded: false,
          user: "Was passiert auf 390 px Breite mit der Topbar?",
          answer: "Auf 390 px rutscht die Topbar in eine horizontal scrollbare Zeile. Modellwahl, Tool-Preset und Kontext-Meter sind dann nur noch durch Wischen erreichbar; der Grid-Trigger und der Sidebar-Trigger bleiben bei 44×44 px. Der Chat verliert rund 120 px Höhe an Kopf- und Fußzeile."
        },
        {
          time: "10:17", time2: "10:18", expanded: true,
          user: "Danke. Fasse die drei wichtigsten Befunde in einem Satz je Punkt zusammen.",
          answer: "1. **Drei Navigationsebenen** konkurrieren um 392 px am linken Rand (72 + 320).\n2. **Kritische Statusanzeigen** (Modell, Kontext, Vibe) sitzen in einer 28-px-Zeile.\n3. **Mobile Topbar** versteckt diese Anzeigen hinter horizontalem Scrollen."
        }
      ]
    },
    calendar: {
      meta: "1.240 in · 310 out · 12.000 cache R · $0.0009",
      turns: [
        {
          time: "14:30", time2: "14:31", expanded: false,
          user: "Lege drei Termine für den 22. bis 24. Dezember an.",
          process: { count: "1 NACHRICHT", tools: "1 TOOL-AUFRUF", rows: [{ name: "calendar_create", arg: "Design-Review", status: "ok" }] },
          answer: "Drei Termine sind eingetragen:\n- **Design-Review** am 22.12. um 10:00\n- **Winter-Sprint Planung** am 23.12. ganztägig\n- **Jahresabschluss** am 24.12. um 14:00"
        },
        {
          time: "14:32", time2: "14:33", expanded: true,
          user: "Welche Termine kollidieren?",
          answer: "Nur am 23.12. überschneidet sich *Winter-Sprint Planung* mit dem Serien-Termin **Wochen-Sync** (09:00–09:30)."
        }
      ]
    },
    long: {
      meta: "4.120 in · 680 out · 24.000 cache R · $0.0026",
      turns: [
        { time: "18:01", time2: "18:02", expanded: false, user: "Runde 1: Analysiere die Ausgabe des Builds und finde die Ursache für den überlangen Zeilenumbruch in der Tabelle.", answer: "Runde 1: Die Messung ergab eine horizontale Überlauflänge von **13 px** bei 390 px Viewport. Der Code-Block ist nicht scrollbar, sondern schiebt die gesamte Seite." },
        { time: "18:04", time2: "18:05", expanded: false, user: "Runde 2: Prüfe dieselbe Tabelle im Explorer-Modus mit 473 px Chatbreite.", answer: "Runde 2: Die Messung ergab eine horizontale Überlauflänge von **26 px** bei 390 px Viewport. Der Code-Block ist nicht scrollbar, sondern schiebt die gesamte Seite." },
        { time: "18:08", time2: "18:09", expanded: false, user: "Runde 3: Wiederhole die Messung mit der Composer-Toolbar.", answer: "Runde 3: Die Messung ergab eine horizontale Überlauflänge von **39 px** bei 390 px Viewport. Der Code-Block ist nicht scrollbar, sondern schiebt die gesamte Seite." },
        {
          time: "18:12", time2: "18:13", expanded: false,
          user: "Runde 5: Analysiere die Ausgabe des Builds und finde die Ursache für den überlangen Zeilenumbruch in der Tabelle. Bitte vollständig begründen.",
          answer: "Die Tabelle ist **breiter** als ihr Container, weil die Zelle mit dem Pfad keine `min-width: 0` besitzt und ein langer Token `omp://sessions/11111111-aaaa-4bbb-8ccc-000000000001/export?format=markdown&includeTools=true&includeThinking=true` nicht umbrechen darf.\n\n| Spalte | Wert |\n|---|---|\n| Container | 342 px |\n| Inhalt | 425 px |\n| Überlauf | 83 px |"
        },
        {
          time: "18:20", time2: "18:21", expanded: true,
          user: "Hier ist der Screenshot der Topbar bei 390 px. Was fällt auf?",
          hasImage: true,
          answer: "Der Screenshot zeigt den **Überlauf** der Topbar bei 390 px: Telemetrie, Token/Kosten und Panel-Toggle liegen außerhalb des Viewports. In Atelier v2 bricht die Topbar in zwei ruhige Zeilen um, sodass alle Controls sichtbar bleiben."
        },
        { time: "18:24", time2: "18:25", expanded: true, user: "Danke. Fasse die Dichte-Regeln für die Werkhalle zusammen.", answer: "1. **Keine horizontale Topbar** auf 390 px: zwei Zeilen, alle Controls bleiben sichtbar.\n2. **Touch-Ziele** nie unter 44 × 44 px, auch für Chat-Aktionen und Schalter.\n3. **Chips und 15-Minuten-Termine** behalten mindestens 11 px Schrift und klare Kontraste." }
      ]
    }
  };

  /* ---------------------------------------------------------------- state */
  const state = {
    view: "chat",
    authView: null,
    theme: "dark",
    session: "main",
    file: "README.md",
    fileMode: "preview",
    calMode: "month",
    calCursor: parseYmd(TODAY),
    calSheetDate: TODAY,
    overlay: null,
    settingsTab: "models",
    settingsReturn: null,
    drawerReturn: null,
    navReturn: null
  };
  let overlayEntry = null; // aktives Modal (immer höchstens eines)
  let popoverState = null;
  let toastTimer = null;
  let daySheetReturn = null;
  let eventDialogState = { mode: "new", eventId: null, date: TODAY, color: "accent" };
  let taskDialogState = { mode: "new", taskId: null };
  let qsActive = -1;
  let reducedMotionFromSystem = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------------- overlays */
  function appIsInert() {
    const app = $("#app");
    app.setAttribute("inert", "");
    app.setAttribute("aria-hidden", "true");
  }
  function appIsActive() {
    const app = $("#app");
    app.removeAttribute("inert");
    app.removeAttribute("aria-hidden");
  }
  function focusables(root) {
    const sel = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return $$(sel, root).filter((el) => {
      if (el.hidden) return false;
      if (el.closest("[hidden]")) return false;
      if (el.closest("[inert]")) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      return true;
    });
  }
  function openModal(name, el, opts) {
    opts = opts || {};
    if (overlayEntry && overlayEntry.name === name) return;
    if (overlayEntry) closeModal(overlayEntry.name, { restore: false, silent: true });
    const returnFocus = opts.returnFocus || document.activeElement;
    overlayEntry = { name, el, returnFocus, onClose: opts.onClose };
    el.hidden = false;
    if (opts.backdrop) opts.backdrop.hidden = false;
    appIsInert();
    const target = opts.initialFocus || focusables(el)[0] || el;
    if (target && target.focus) target.focus({ preventScroll: true });
    if (opts.backdrop) opts.backdrop.scrollTop = 0;
  }
  function closeModal(name, opts) {
    opts = opts || {};
    if (!overlayEntry || overlayEntry.name !== name) return;
    const entry = overlayEntry;
    overlayEntry = null;
    entry.el.hidden = true;
    const bd = name === "settings" ? $("#settings-backdrop") : name === "event" ? $("#event-backdrop") : name === "daysheet" ? $("#daysheet-backdrop") : name === "task" ? $("#task-backdrop") : null;
    if (bd) bd.hidden = true;
    if (name === "search") { $("#scrim").hidden = true; $("#qs-input").value = ""; qsActive = -1; }
    appIsActive();
    if (state.overlay && state.overlay !== "nav" && state.overlay !== "drawer") { state.overlay = null; syncUrl(); }
    if (!opts.silent && typeof entry.onClose === "function") entry.onClose();
    if (opts.restore !== false) {
      const t = entry.returnFocus;
      if (t && document.contains(t) && typeof t.focus === "function" && t.offsetParent !== null) t.focus({ preventScroll: true });
      else {
        const fallback = $("#main-content");
        if (fallback) fallback.focus({ preventScroll: true });
      }
    }
  }
  function trapTab(e) {
    let container = null;
    if (overlayEntry) container = overlayEntry.el;
    else if (!$("#mobile-nav-grid").hidden) container = $("#mobile-nav-grid");
    else if (document.body.classList.contains("drawer-open")) container = $("#session-sidebar");
    if (!container) return;
    const list = focusables(container);
    if (!list.length) { e.preventDefault(); return; }
    const first = list[0], last = list[list.length - 1];
    const active = document.activeElement;
    if (!container.contains(active)) { e.preventDefault(); first.focus(); return; }
    if (e.shiftKey) {
      if (active === first || active === container) { e.preventDefault(); last.focus(); }
    } else if (active === last) {
      e.preventDefault(); first.focus();
    }
  }

  /* ---------------------------------------------------------------- toast & popover */
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
  }
  function closePopover(restoreFocus) {
    if (!popoverState) return;
    const st = popoverState;
    popoverState = null;
    st.pop.hidden = true;
    st.pop.innerHTML = "";
    st.trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("mousedown", st.onOutside, true);
    if (restoreFocus && st.trigger && typeof st.trigger.focus === "function") st.trigger.focus({ preventScroll: true });
  }
  function positionPopover(pop, trigger) {
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    pop.hidden = false;
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = r.right - pw;
    left = Math.max(8, Math.min(left, vw - pw - 8));
    let top = r.bottom + 4;
    if (top + ph > vh - 8) top = Math.max(8, r.top - ph - 4);
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
  }
  function openMenu(trigger, opts) {
    if (popoverState && popoverState.trigger === trigger) { closePopover(true); return; }
    closePopover(false);
    const pop = $("#popover");
    pop.setAttribute("role", "menu");
    pop.className = "popover";
    pop.innerHTML = (opts.title ? `<div class="popover-title">${escapeHtml(opts.title)}</div>` : "") + opts.items.map((it, idx) =>
      `<button type="button" role="menuitemradio" aria-checked="${it.selected ? "true" : "false"}" class="${it.selected ? "is-selected" : ""}" data-pop-index="${idx}"><span>${escapeHtml(it.label)}</span>${it.selected ? '<span class="menu-check" aria-hidden="true">✓</span>' : ""}</button>`
    ).join("");
    pop.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    positionPopover(pop, trigger);
    const onOutside = (ev) => {
      if (pop.contains(ev.target) || trigger.contains(ev.target)) return;
      closePopover(false);
    };
    document.addEventListener("mousedown", onOutside, true);
    popoverState = { trigger, pop, onOutside, type: "menu", onPick: opts.onPick };
    const items = $$("button", pop);
    const sel = pop.querySelector('button[aria-checked="true"]') || items[0];
    if (sel) sel.focus({ preventScroll: true });
    pop.onclick = (ev) => {
      const b = ev.target.closest("button[data-pop-index]");
      if (!b) return;
      const idx = +b.getAttribute("data-pop-index");
      closePopover(true);
      if (opts.onPick) opts.onPick(opts.items[idx], idx);
    };
    pop.onkeydown = (ev) => {
      const list = $$("button", pop);
      const pos = list.indexOf(document.activeElement);
      if (ev.key === "ArrowDown") { ev.preventDefault(); list[(pos + 1 + list.length) % list.length].focus(); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); list[(pos - 1 + list.length) % list.length].focus(); }
      else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); closePopover(true); }
      else if (ev.key === "Tab") { closePopover(false); }
    };
  }
  function openStatsPopover(trigger) {
    if (popoverState && popoverState.trigger === trigger) { closePopover(true); return; }
    closePopover(false);
    const pop = $("#popover");
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Session-Info");
    pop.className = "popover popover-stats";
    pop.innerHTML = `<span class="ps-title">Session-Info</span>
      <div class="ps-row"><span>Tokens</span><strong>↑ 14k · ↓ 2k · ↻ 84k</strong></div>
      <div class="ps-row"><span>Kosten</span><strong>&lt;$0.01</strong></div>
      <div class="ps-row"><span>Kontext</span><strong>11% · 14k/128k</strong></div>
      <div class="ctx-bar" aria-hidden="true"><i style="width:11%"></i></div>`;
    pop.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    positionPopover(pop, trigger);
    pop.tabIndex = -1;
    pop.focus({ preventScroll: true });
    const onOutside = (ev) => {
      if (pop.contains(ev.target) || trigger.contains(ev.target)) return;
      closePopover(false);
    };
    document.addEventListener("mousedown", onOutside, true);
    popoverState = { trigger, pop, onOutside, type: "dialog" };
  }

  /* ---------------------------------------------------------------- quick search */
  function openQuickSearch(returnFocus) {
    if (overlayEntry && overlayEntry.name === "search") return;
    const qs = $("#quick-search");
    const scrim = $("#scrim");
    $$("#qs-list li").forEach((li) => { li.hidden = false; });
    $("#qs-empty").hidden = true;
    $("#qs-input").value = "";
    qsActive = -1;
    scrim.hidden = false;
    openModal("search", qs, {
      returnFocus: returnFocus || document.activeElement,
      initialFocus: $("#qs-input"),
      onClose: () => { state.overlay = null; }
    });
    state.overlay = "search";
    syncUrl();
  }
  function closeQuickSearch() {
    if (!overlayEntry || overlayEntry.name !== "search") return;
    closeModal("search");
  }
  function filterQuickSearch() {
    const q = $("#qs-input").value.trim().toLowerCase();
    let visible = 0;
    $$("#qs-list li").forEach((li) => {
      const match = !q || li.textContent.toLowerCase().includes(q);
      li.hidden = !match;
      li.setAttribute("aria-selected", "false");
      if (match) visible++;
    });
    $("#qs-empty").hidden = visible > 0;
    qsActive = -1;
  }
  function chooseQuickResult(li) {
    if (!li) return;
    const goto = li.getAttribute("data-goto");
    const session = li.getAttribute("data-session");
    const file = li.getAttribute("data-file");
    const tab = li.getAttribute("data-tab");
    closeQuickSearch();
    if (goto === "settings") openSettings(tab || "models");
    else if (goto === "explorer") openExplorer(file || "README.md");
    else if (session) setSession(session);
    else setView(goto);
  }

  /* ---------------------------------------------------------------- mobile nav + drawer */
  function syncNavInert(open) {
    ["#topbar", "#main-content", "#file-pane"].forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      if (open) { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); }
      else { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); }
    });
  }
  function openMobileNav(trigger) {
    if (!isMobile()) return;
    const grid = $("#mobile-nav-grid");
    if (!grid.hidden) return;
    state.navReturn = trigger || $("#mobile-nav-trigger");
    grid.hidden = false;
    grid.removeAttribute("inert");
    grid.removeAttribute("aria-hidden");
    syncNavInert(true);
    const t = $("#mobile-nav-trigger");
    t.setAttribute("aria-expanded", "true");
    t.setAttribute("aria-label", "Navigation schließen");
    t.setAttribute("title", "Navigation schließen");
    const first = focusables(grid)[0];
    if (first) first.focus({ preventScroll: true });
    state.overlay = "nav";
    syncUrl();
  }
  function closeMobileNav(opts) {
    opts = opts || {};
    const grid = $("#mobile-nav-grid");
    if (grid.hidden) return;
    grid.hidden = true;
    syncNavInert(false);
    const t = $("#mobile-nav-trigger");
    t.setAttribute("aria-expanded", "false");
    t.setAttribute("aria-label", "Navigation öffnen");
    t.setAttribute("title", "Navigation öffnen");
    if (state.overlay === "nav") { state.overlay = null; syncUrl(); }
    if (opts.restore !== false) {
      const r = state.navReturn || t;
      if (r && typeof r.focus === "function") r.focus({ preventScroll: true });
    }
  }
  function syncSidebarInert() {
    const sb = $("#session-sidebar");
    if (!sb) return;
    if (isMobile() && !document.body.classList.contains("drawer-open")) sb.setAttribute("inert", "");
    else sb.removeAttribute("inert");
  }
  function openDrawer(trigger) {
    if (!isMobile()) return;
    const sb = $("#session-sidebar");
    state.drawerReturn = trigger || $("#mobile-sidebar-trigger");
    document.body.classList.add("drawer-open");
    $("#scrim").hidden = false;
    $("#rail").setAttribute("inert", "");
    $("#rail").setAttribute("aria-hidden", "true");
    $(".main-wrap").setAttribute("inert", "");
    $(".main-wrap").setAttribute("aria-hidden", "true");
    const st = $("#mobile-sidebar-trigger");
    st.setAttribute("aria-expanded", "true");
    syncSidebarInert();
    const target = $("#drawer-close");
    if (target && target.getClientRects().length) target.focus({ preventScroll: true });
    else { sb.setAttribute("tabindex", "-1"); sb.focus({ preventScroll: true }); }
    state.overlay = "drawer";
    syncUrl();
    void sb;
  }
  function closeDrawer(opts) {
    opts = opts || {};
    if (!document.body.classList.contains("drawer-open")) return;
    document.body.classList.remove("drawer-open");
    document.body.classList.remove("drawer-tab-files");
    $("#scrim").hidden = true;
    $("#rail").removeAttribute("inert");
    $("#rail").removeAttribute("aria-hidden");
    $(".main-wrap").removeAttribute("inert");
    $(".main-wrap").removeAttribute("aria-hidden");
    const st = $("#mobile-sidebar-trigger");
    st.setAttribute("aria-expanded", "false");
    syncSidebarInert();
    setDrawerTab("chats");
    if (state.overlay === "drawer") { state.overlay = null; syncUrl(); }
    if (opts.restore !== false) {
      const r = state.drawerReturn || st;
      if (r && typeof r.focus === "function") r.focus({ preventScroll: true });
    }
  }
  function setDrawerTab(tab) {
    const files = tab === "files";
    document.body.classList.toggle("drawer-tab-files", files);
    const df = $("#drawer-files");
    if (df) df.hidden = !files;
    $$(".drawer-tab").forEach((b) => {
      const on = b.getAttribute("data-drawer-tab") === tab;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  /* ---------------------------------------------------------------- transcript */
  function turnHtml(turn, idx) {
    const sess = SESSIONS[state.session] || SESSIONS.main;
    const meta = turn.meta || sess.meta;
    const imageBlock = turn.hasImage
      ? `<button type="button" class="msg-attachment" data-lightbox="true" aria-label="Bild vergrößern: Screenshot Topbar 390 px"><img src="${DEMO_IMAGE}" alt="Screenshot: Topbar-Überlauf bei 390 px" width="300" height="188"></button>`
      : "";
    const processBlock = turn.process
      ? `<details class="fold fold-process"><summary>${icon("chevron-right", "ic-chev")}<span>Prozessdetails</span><span class="fold-preview">· ${escapeHtml(turn.process.count)} · ${escapeHtml(turn.process.tools)}</span><span class="fold-time">${escapeHtml(turn.time)}</span></summary><div class="fold-body">${turn.process.rows.map((r) => `<div class="tool-row"><span class="tool-name">${escapeHtml(r.name)}</span><code>${escapeHtml(r.arg)}</code><span>${escapeHtml(r.status)}</span></div>`).join("")}</div></details>`
      : "";
    return `<article class="turn" data-turn="${idx}">
      <div class="msg-divider"><span class="msg-tag">// User //</span><span class="msg-rule"></span><span class="msg-time">20. Dez. ${escapeHtml(turn.time)}</span></div>
      <div class="msg-user"><div><p>${escapeHtml(turn.user)}</p>${imageBlock}</div></div>
      ${processBlock}
      <details class="fold fold-answer"${turn.expanded ? " open" : ""}><summary>${icon("chevron-right", "ic-chev")}<span>Antwort</span><span class="fold-preview">${escapeHtml(plainPreview(turn.answer))}</span><span class="fold-time">${escapeHtml(turn.time2 || turn.time)}</span></summary><div class="fold-body">
        <div class="agent-head"><span class="msg-tag">// Agent // Demo Pro</span><span class="msg-rule"></span><span class="msg-time">20. Dez. ${escapeHtml(turn.time2 || turn.time)}</span></div>
        <div class="answer-text">${mdToHtml(turn.answer)}</div>
        <div class="msg-meta">${escapeHtml(meta)}</div>
        <div class="msg-actions">
          <button type="button" data-msg-action="copy">${icon("copy", "ic-small")}Kopieren</button>
          <button type="button" data-msg-action="edit">${icon("fork", "ic-small")}Ab hier bearbeiten</button>
          <button type="button" data-msg-action="new">${icon("new", "ic-small")}Neue Session</button>
        </div>
      </div></details>
    </article>`;
  }
  function renderTranscript(opts) {
    opts = opts || {};
    const sess = SESSIONS[state.session] || SESSIONS.main;
    const tr = $("#transcript");
    tr.innerHTML = sess.turns.map(turnHtml).join("");
    if (opts.scroll !== false) {
      const sc = $("#transcript-scroll");
      const apply = () => { sc.scrollTop = sc.scrollHeight; };
      apply();
      requestAnimationFrame(apply);
    }
  }

  /* ---------------------------------------------------------------- calendar */
  function colorClass(color) {
    return { accent: "accent", success: "sage", warning: "amber", violet: "indigo", danger: "red" }[color] || "accent";
  }
  function eventsOn(dateStr) {
    return EVENTS.filter((e) => e.date <= dateStr && (e.endDate || e.date) >= dateStr)
      .slice()
      .sort((a, b) => (Number(!!b.allDay) - Number(!!a.allDay)) || String(a.start || "").localeCompare(String(b.start || "")) || a.id.localeCompare(b.id));
  }
  function evTimeLabel(ev) {
    return ev.allDay ? "Ganztägig" : `${ev.start}–${ev.end}`;
  }
  function renderMonth() {
    const cur = state.calCursor;
    const first = new Date(cur.getFullYear(), cur.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = addDays(first, -offset);
    const mobile = isMobile();
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i);
      const ds = ymd(d);
      const col = i % 7;
      const outside = d.getMonth() !== cur.getMonth();
      const weekend = col >= 5;
      const isToday = ds === TODAY;
      const holiday = outside ? null : HOLIDAYS[ds] || null;
      const evs = eventsOn(ds);
      const slots = Math.max(1, (mobile ? 2 : 3) - (holiday ? 1 : 0));
      let visibleEvs = evs;
      let more = 0;
      if (evs.length > slots) {
        visibleEvs = slots >= 2 ? evs.slice(0, slots - 1) : [];
        more = evs.length - visibleEvs.length;
      }
      const chips = visibleEvs.map((e) => `<span class="cal-chip c-${colorClass(e.color)}" title="${escapeHtml((e.allDay ? "" : e.start + " ") + e.title)}">${e.allDay ? "" : `<span class="cal-chip-time">${escapeHtml(e.start)}</span>`}<span class="cal-chip-title">${escapeHtml(e.title)}</span></span>`).join("");
      const moreHtml = more > 0 ? `<span class="cal-more">+${more} ${more === 1 ? "weitere" : "weitere"}</span>` : "";
      const cls = ["cal-cell", weekend ? "is-weekend" : "", outside ? "is-outside" : "", isToday ? "is-today" : ""].filter(Boolean).join(" ");
      const aria = `${longDate(d)}, ${evs.length === 0 ? "keine Termine" : evs.length + (evs.length === 1 ? " Termin" : " Termine")}`;
      cells.push(`<div class="${cls}" role="gridcell" tabindex="0" data-cal-day="${ds}" aria-label="${escapeHtml(aria)}"${isToday ? ' aria-current="date"' : ""}>
        <span class="cal-daynum">${d.getDate()}</span>
        ${holiday ? `<span class="cal-holiday">${escapeHtml(holiday)}</span>` : ""}
        <div class="cal-chips">${chips}${moreHtml}</div>
        <button type="button" class="cal-add" data-cal-add="${ds}" aria-label="Termin hinzufügen am ${escapeHtml(ds)}" title="Termin hinzufügen">${icon("plus")}</button>
      </div>`);
    }
    $("#cal-month-grid").innerHTML = cells.join("");
    $("#cal-month-grid").setAttribute("aria-label", `${MONTHS[cur.getMonth()]} ${cur.getFullYear()}, Monatsansicht`);
  }
  function weekGridHtml(days, isDay) {
    const head = `<div class="cal-wk-head"><div class="cal-wk-corner"></div>${days.map((d) => {
      const ds = ymd(d);
      const hol = HOLIDAYS[ds];
      const isToday = ds === TODAY;
      return `<button type="button" class="cal-wk-day${isToday ? " is-today" : ""}${hol ? " is-holiday" : ""}" data-cal-open-day="${ds}" aria-label="Tagesblatt für ${escapeHtml(longDate(d))} öffnen"><span class="dow">${WEEKDAYS_LONG[d.getDay()].slice(0, 2)}</span><span class="dnum">${d.getDate()}</span><span class="dname">${hol || MONTHS_SHORT[d.getMonth()]}</span></button>`;
    }).join("")}</div>`;
    const allday = `<div class="cal-wk-allday"><div class="cal-wk-allday-label">Ganztägig</div>${days.map((d) => {
      const ds = ymd(d);
      const evs = eventsOn(ds).filter((e) => e.allDay);
      return `<div class="cal-wk-allday-cell" data-cal-open-day="${ds}">${evs.map((e) => `<button type="button" class="cal-chip c-${colorClass(e.color)}" data-cal-open-day="${ds}" title="${escapeHtml(e.title)}"><span class="cal-chip-title">${escapeHtml(e.title)}</span></button>`).join("")}</div>`;
    }).join("")}</div>`;
    const gutter = `<div class="cal-wk-gutter">${Array.from({ length: 24 }, (_, h) => `<div class="hour-label">${pad2(h)}:00</div>`).join("")}</div>`;
    const cols = days.map((d) => {
      const ds = ymd(d);
      const weekend = d.getDay() === 0 || d.getDay() === 6;
      const evs = eventsOn(ds).filter((e) => !e.allDay);
      const rows = Array.from({ length: 24 }, () => '<div class="hour-row"></div>').join("");
      const blocks = evs.map((e) => {
        const sm = parseTime(e.start) || 0;
        const em = (e.endDate || ds) === ds ? (parseTime(e.end) ?? sm + 60) : 24 * 60;
        const dur = Math.max(5, em - sm);
        const top = Math.round((sm / 60) * 64);
        const height = Math.max(22, Math.round((dur / 60) * 64) - 2);
        const short = dur <= 20;
        return `<button type="button" class="cal-ev c-${colorClass(e.color)}${short ? " is-short" : ""}" style="top:${top}px;height:${height}px" data-cal-open-day="${ds}" data-ev-id="${e.id}" title="${escapeHtml(e.title)} · ${escapeHtml(evTimeLabel(e))}"><span class="cal-ev-time">${escapeHtml(e.start)}</span><span class="cal-ev-title">${escapeHtml(e.title)}</span></button>`;
      }).join("");
      return `<div class="cal-wk-col${weekend ? " is-weekend" : ""}" data-cal-open-day="${ds}">${rows}${blocks}</div>`;
    }).join("");
    return `<div class="cal-week-inner${isDay ? " is-day" : ""}">${head}${allday}<div class="cal-wk-body">${gutter}${cols}</div></div>`;
  }
  function updateCalHeading() {
    const d = state.calCursor;
    let title, sub;
    if (state.calMode === "month") {
      title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
      const count = EVENTS.filter((e) => e.date.slice(0, 7) === ymd(d).slice(0, 7) || e.endDate.slice(0, 7) === ymd(d).slice(0, 7)).length;
      const today = parseYmd(TODAY);
      const sameMonth = today.getFullYear() === d.getFullYear() && today.getMonth() === d.getMonth();
      const kw = isoWeek(sameMonth ? today : new Date(d.getFullYear(), d.getMonth(), 1));
      sub = `KW ${kw} · ${count} ${count === 1 ? "Termin" : "Termine"}`;
    } else if (state.calMode === "week") {
      const start = mondayOf(d);
      const end = addDays(start, 6);
      title = start.getMonth() === end.getMonth() ? `${MONTHS[start.getMonth()]} ${start.getFullYear()}` : `${MONTHS_SHORT[start.getMonth()]} – ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
      sub = `KW ${isoWeek(start)} · ${ddmm(start)} – ${ddmm(end)}`;
    } else {
      title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
      sub = `KW ${isoWeek(d)} · ${WEEKDAYS_LONG[d.getDay()]}, ${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
    }
    $("#cal-title").textContent = title;
    $("#cal-subtitle").textContent = sub;
  }
  function renderCalendar() {
    const d = state.calCursor;
    const month = $("#cal-month"), week = $("#cal-week"), day = $("#cal-day");
    $$("[data-cal-mode]").forEach((b) => b.setAttribute("aria-pressed", b.getAttribute("data-cal-mode") === state.calMode ? "true" : "false"));
    month.hidden = state.calMode !== "month";
    week.hidden = state.calMode !== "week";
    day.hidden = state.calMode !== "day";
    if (state.calMode === "month") {
      renderMonth();
    } else if (state.calMode === "week") {
      const start = mondayOf(d);
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      $("#cal-week-inner").innerHTML = weekGridHtml(days, false);
      const sc = $("#cal-week-scroll");
      const apply = () => { sc.scrollTop = 7 * 64; };
      apply();
      requestAnimationFrame(apply);
    } else {
      $("#cal-day-inner").innerHTML = weekGridHtml([d], true);
      const sc = $("#cal-day-scroll");
      const apply = () => { sc.scrollTop = 7 * 64; };
      apply();
      requestAnimationFrame(apply);
    }
    updateCalHeading();
  }
  function setCalMode(mode) {
    if (!["month", "week", "day"].includes(mode)) return;
    state.calMode = mode;
    renderCalendar();
    syncUrl();
  }
  function calStep(dir) {
    const d = state.calCursor;
    if (state.calMode === "month") state.calCursor = new Date(d.getFullYear(), d.getMonth() + dir, 1);
    else if (state.calMode === "week") state.calCursor = addDays(d, 7 * dir);
    else state.calCursor = addDays(d, dir);
    renderCalendar();
    syncUrl();
  }

  /* ---------------------------------------------------------------- day sheet */
  function openDaySheet(dateStr) {
    const d = parseYmd(dateStr);
    if (!d) return;
    state.calSheetDate = dateStr;
    const evs = eventsOn(dateStr);
    $("#daysheet-title").textContent = longDate(d);
    $("#daysheet-count").textContent = evs.length === 0 ? "An diesem Tag gibt es keine Termine" : `${evs.length} ${evs.length === 1 ? "Termin" : "Termine"}`;
    $("#daysheet-list").innerHTML = evs.length
      ? evs.map((e) => `<button type="button" class="ds-row" data-ds-event="${e.id}" aria-label="${escapeHtml(e.title)} bearbeiten"><span class="ds-dot c-${colorClass(e.color)}" aria-hidden="true"></span><span class="ds-title">${escapeHtml(e.title)}</span><span class="ds-time">${escapeHtml(evTimeLabel(e))}</span></button>`).join("")
      : `<p class="ds-empty">An diesem Tag gibt es keine Termine</p>`;
    daySheetReturn = overlayEntry && overlayEntry.name === "daysheet" ? overlayEntry.returnFocus : document.activeElement;
    state.overlay = "day-sheet";
    openModal("daysheet", $("#day-sheet"), {
      backdrop: $("#daysheet-backdrop"),
      returnFocus: daySheetReturn,
      initialFocus: $("#daysheet-add"),
      onClose: () => { state.overlay = null; }
    });
    syncUrl();
  }
  function closeDaySheet(opts) {
    opts = opts || {};
    if (!overlayEntry || overlayEntry.name !== "daysheet") return;
    closeModal("daysheet", { restore: opts.restore !== false });
  }

  /* ---------------------------------------------------------------- event dialog */
  function setEventColor(color) {
    eventDialogState.color = color;
    $$("#ev-swatches .swatch").forEach((b) => {
      const on = b.getAttribute("data-color") === color;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("#ev-color-custom").classList.toggle("is-active", false);
    $("#ev-color-custom").setAttribute("aria-pressed", "false");
  }
  function syncAllDayInputs() {
    const allDay = $("#ev-allday").checked;
    ["#ev-start-time", "#ev-end-time"].forEach((sel) => {
      const inp = $(sel);
      inp.readOnly = allDay;
      inp.classList.toggle("is-inactive", allDay);
      inp.setAttribute("aria-disabled", allDay ? "true" : "false");
    });
  }
  function openEventDialog(opts) {
    opts = opts || {};
    const editing = opts.eventId ? EVENTS.find((e) => e.id === opts.eventId) : null;
    eventDialogState = { mode: editing ? "edit" : "new", eventId: editing ? editing.id : null, date: opts.date || state.calSheetDate || TODAY, color: editing ? editing.color : "accent" };
    const baseDate = editing ? parseYmd(editing.date) : parseYmd(opts.date || state.calSheetDate || TODAY) || parseYmd(TODAY);
    $("#event-dialog-title").textContent = editing ? "Termin bearbeiten" : "Neuer Termin";
    $("#event-dialog-kicker").textContent = editing ? "// Termin bearbeiten //" : "// Neuer Termin //";
    $("#ev-title-input").value = editing ? editing.title : "";
    $("#ev-allday").checked = editing ? !!editing.allDay : false;
    const sd = baseDate;
    const ed = editing ? (parseYmd(editing.endDate) || sd) : sd;
    $("#ev-start-date").value = ddmm(sd);
    $("#ev-start-time").value = editing ? (editing.allDay ? "10:00" : editing.start) : "09:00";
    $("#ev-end-date").value = ddmm(ed);
    $("#ev-end-time").value = editing ? (editing.allDay ? "11:00" : editing.end) : "10:00";
    $("#ev-location").value = editing ? (editing.location || "") : "";
    $("#ev-notes").value = editing ? (editing.description || "") : "";
    $("#ev-error").textContent = "";
    $("#ev-delete").hidden = !editing;
    setEventColor(eventDialogState.color);
    syncAllDayInputs();
    state.overlay = "event-dialog";
    openModal("event", $("#event-dialog"), {
      backdrop: $("#event-backdrop"),
      returnFocus: opts.returnFocus || document.activeElement,
      initialFocus: $("#ev-title-input"),
      onClose: () => { state.overlay = null; }
    });
    syncUrl();
  }
  function closeEventDialog(opts) {
    opts = opts || {};
    if (!overlayEntry || overlayEntry.name !== "event") return;
    closeModal("event", { restore: opts.restore !== false });
  }
  function saveEventFromForm(ev) {
    ev.preventDefault();
    const title = $("#ev-title-input").value.trim();
    const allDay = $("#ev-allday").checked;
    const sd = parseGermanDate($("#ev-start-date").value);
    const ed = parseGermanDate($("#ev-end-date").value);
    const sm = parseTime($("#ev-start-time").value);
    const em = parseTime($("#ev-end-time").value);
    const err = $("#ev-error");
    if (!title) { err.textContent = "Bitte einen Titel eingeben."; $("#ev-title-input").focus(); return; }
    if (!sd) { err.textContent = "Beginn-Datum bitte als TT.MM.JJJJ eingeben."; $("#ev-start-date").focus(); return; }
    if (!ed) { err.textContent = "Ende-Datum bitte als TT.MM.JJJJ eingeben."; $("#ev-end-date").focus(); return; }
    if (!allDay && sm === null) { err.textContent = "Beginn-Uhrzeit bitte als HH:MM eingeben."; $("#ev-start-time").focus(); return; }
    if (!allDay && em === null) { err.textContent = "Ende-Uhrzeit bitte als HH:MM eingeben."; $("#ev-end-time").focus(); return; }
    const startDate = ymd(sd), endDate = ymd(ed);
    if (endDate < startDate) { err.textContent = "Das Ende darf nicht vor dem Beginn liegen."; $("#ev-end-date").focus(); return; }
    if (!allDay && endDate === startDate && em <= sm) { err.textContent = "Das Ende muss nach dem Beginn liegen."; $("#ev-end-date").focus(); return; }
    const data = {
      title,
      allDay,
      date: startDate,
      endDate: allDay ? startDate : endDate,
      start: allDay ? "00:00" : `${pad2(Math.floor(sm / 60))}:${pad2(sm % 60)}`,
      end: allDay ? "23:59" : `${pad2(Math.floor(em / 60))}:${pad2(em % 60)}`,
      location: $("#ev-location").value.trim(),
      description: $("#ev-notes").value.trim(),
      color: eventDialogState.color
    };
    if (eventDialogState.mode === "edit" && eventDialogState.eventId) {
      const existing = EVENTS.find((e) => e.id === eventDialogState.eventId);
      if (existing) Object.assign(existing, data);
      toast("Termin gespeichert");
    } else {
      EVENTS.push(Object.assign({ id: "ev-" + Date.now() }, data));
      toast("Termin angelegt");
    }
    renderCalendar();
    closeEventDialog();
  }
  function deleteEvent() {
    if (eventDialogState.mode !== "edit") return;
    const idx = EVENTS.findIndex((e) => e.id === eventDialogState.eventId);
    if (idx >= 0) EVENTS.splice(idx, 1);
    toast("Termin gelöscht");
    renderCalendar();
    closeEventDialog();
  }

  /* ---------------------------------------------------------------- scheduled tasks */
  function renderTasks() {
    const active = TASKS.filter((t) => t.enabled).length;
    const paused = TASKS.length - active;
    const summary = `${TASKS.length} ${TASKS.length === 1 ? "Aufgabe" : "Aufgaben"} · ${active} aktiv · ${paused} pausiert`;
    const sum = $("#scheduled-summary");
    if (sum) sum.textContent = summary;
    const list = $("#task-list");
    list.innerHTML = TASKS.map((t) => {
      const sched = CRON_DESC[t.cron] || t.cron;
      const nextLine = t.enabled
        ? `Nächster Lauf: ${escapeHtml(t.nextRunRel || "")}${t.nextRun ? " · " + escapeHtml(t.nextRun) : ""}`
        : "Nächster Lauf: pausiert";
      const lastLine = t.lastRunAt
        ? `Letzter Lauf: ${escapeHtml(t.lastRunRel || "")} · ${escapeHtml(t.lastRunAt)} · ${t.lastRunStatus === "ok" ? "Gestartet" : "Start fehlgeschlagen"}`
        : "Letzter Lauf: Noch nie gelaufen";
      return `<li><article class="task-card${t.enabled ? "" : " is-disabled"}" data-task-card="${t.id}">
        <div class="task-title-wrap">
          <h2 class="task-name">${escapeHtml(t.name)}</h2>
          <p class="task-schedule">${escapeHtml(sched)} · ${escapeHtml(t.cron)} · ${escapeHtml(MODEL_NAMES[t.model] || t.model)}</p>
        </div>
        <div class="task-meta">
          <span>${nextLine}</span>
          <span>${lastLine}</span>
          <span>Demo-Hinweis: ${t.enabled ? "Läufe werden im Click-Dummy nur simuliert ausgeführt." : "Pausierte Aufgaben werden nicht ausgeführt."}</span>
        </div>
        <div class="task-actions">
          <button type="button" class="switch" role="switch" aria-checked="${t.enabled ? "true" : "false"}" aria-label="Aktiv: ${escapeHtml(t.name)}" data-task-toggle="${t.id}"><span class="track" aria-hidden="true"></span>${t.enabled ? "Aktiv" : "Aktivieren"}</button>
          <button type="button" class="btn" data-task-edit="${t.id}">Bearbeiten</button>
          <button type="button" class="btn" data-task-run="${t.id}">Jetzt ausführen</button>
          <button type="button" class="icon-btn square bordered task-kebab" data-task-menu="${t.id}" aria-label="Weitere Aktionen (…) für ${escapeHtml(t.name)}" title="Weitere Aktionen">${icon("more")}</button>
        </div>
      </article></li>`;
    }).join("");
  }
  function toggleTask(id) {
    const t = TASKS.find((x) => x.id === id);
    if (!t) return;
    t.enabled = !t.enabled;
    renderTasks();
    toast(t.enabled ? `Aufgabe „${t.name}“ aktiviert` : `Aufgabe „${t.name}“ deaktiviert`);
    const btn = $(`[data-task-toggle="${id}"]`);
    if (btn) btn.focus({ preventScroll: true });
  }
  function runTaskNow(id, btn) {
    const t = TASKS.find((x) => x.id === id);
    if (!t) return;
    if (btn) { btn.disabled = true; btn.textContent = "Läuft …"; }
    setTimeout(() => {
      t.lastRunAt = "21.12.2026 21:24";
      t.lastRunRel = "gerade eben";
      t.lastRunStatus = "ok";
      renderTasks();
      toast(`Aufgabe „${t.name}“ wurde gestartet (simuliert)`);
    }, 500);
  }
  function openTaskDialog(opts) {
    opts = opts || {};
    const editing = opts.taskId ? TASKS.find((t) => t.id === opts.taskId) : null;
    taskDialogState = { mode: editing ? "edit" : "new", taskId: editing ? editing.id : null };
    $("#task-dialog-title").textContent = editing ? "Geplante Aufgabe bearbeiten" : "Neue geplante Aufgabe";
    $("#task-name").value = editing ? editing.name : "";
    $("#task-cron").value = editing ? editing.cron : "0 7 * * 1-5";
    $("#task-model").value = editing ? editing.model : "demo-pro";
    $("#task-prompt").value = editing ? editing.prompt : "";
    $("#task-enabled").checked = editing ? !!editing.enabled : true;
    $("#task-error").textContent = "";
    $("#task-delete").hidden = !editing;
    state.overlay = "task-dialog";
    openModal("task", $("#task-dialog"), {
      backdrop: $("#task-backdrop"),
      returnFocus: opts.returnFocus || document.activeElement,
      initialFocus: $("#task-name"),
      onClose: () => { state.overlay = null; }
    });
    syncUrl();
  }
  function closeTaskDialog(opts) {
    opts = opts || {};
    if (!overlayEntry || overlayEntry.name !== "task") return;
    closeModal("task", { restore: opts.restore !== false });
  }
  function saveTaskFromForm(ev) {
    ev.preventDefault();
    const name = $("#task-name").value.trim();
    const cron = $("#task-cron").value.trim();
    const prompt = $("#task-prompt").value.trim();
    const model = $("#task-model").value;
    const enabled = $("#task-enabled").checked;
    const err = $("#task-error");
    if (!name) { err.textContent = "Bitte einen Namen eingeben."; $("#task-name").focus(); return; }
    if (cron.split(/\s+/).length !== 5) { err.textContent = "Cron-Ausdruck braucht fünf Felder (Minute Stunde Tag Monat Wochentag)."; $("#task-cron").focus(); return; }
    if (!prompt) { err.textContent = "Bitte einen Prompt eingeben."; $("#task-prompt").focus(); return; }
    if (taskDialogState.mode === "edit") {
      const t = TASKS.find((x) => x.id === taskDialogState.taskId);
      if (t) Object.assign(t, { name, cron, prompt, model, enabled });
      toast("Aufgabe gespeichert");
    } else {
      TASKS.push({ id: "task-" + Date.now(), name, cron, prompt, model, thinking: "inherit", enabled, lastRunAt: null, lastRunRel: "", lastRunStatus: null, nextRun: "22.12.2026 07:00", nextRunRel: "in 10 Std.", cwd: PROJECT });
      toast("Aufgabe angelegt");
    }
    closeTaskDialog();
    renderTasks();
  }
  function deleteTask() {
    if (taskDialogState.mode !== "edit") return;
    TASKS = TASKS.filter((t) => t.id !== taskDialogState.taskId);
    toast("Aufgabe gelöscht");
    closeTaskDialog();
    renderTasks();
  }

  /* ---------------------------------------------------------------- lightbox */
  function openLightbox(returnFocus) {
    if (overlayEntry && overlayEntry.name === "lightbox") return;
    $("#lightbox-img").src = DEMO_IMAGE;
    $("#lightbox-caption").textContent = "Screenshot · Topbar bei 390 px · Original";
    state.overlay = "lightbox";
    openModal("lightbox", $("#lightbox"), {
      returnFocus: returnFocus || document.activeElement,
      initialFocus: $("#lightbox-close"),
      onClose: () => { state.overlay = null; }
    });
    syncUrl();
  }
  function closeLightbox() {
    if (!overlayEntry || overlayEntry.name !== "lightbox") return;
    closeModal("lightbox");
  }

  /* ---------------------------------------------------------------- file pane */
  function openExplorer(fileName) {
    if (fileName && FILES[fileName]) state.file = fileName;
    const was = state.view;
    setView("explorer", { keepOverlay: true });
    void was;
  }
  function renderFilePane() {
    const name = FILES[state.file] ? state.file : "README.md";
    const f = FILES[name];
    $("#file-tab-name").textContent = name;
    $("#file-title").textContent = name;
    $("#file-meta").textContent = `${f.lang} · ${fileLines(name)} lines · ${fileBytes(name)} B`;
    $$(".file-mode-btn").forEach((b) => b.setAttribute("aria-selected", b.getAttribute("data-file-mode") === state.fileMode ? "true" : "false"));
    $$(".tree-file").forEach((b) => {
      const on = b.getAttribute("data-file") === name;
      b.classList.toggle("is-selected", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    const body = $("#file-body");
    if (state.fileMode === "preview") {
      if (f.preview === "markdown") {
        body.innerHTML = `<div class="md-preview">${mdToHtml(f.content)}</div>`;
      } else {
        const lines = f.content.replace(/\n$/, "").split("\n");
        body.innerHTML = `<pre class="code-view" aria-label="${escapeHtml(name)}">${lines.map((l, i) => `<span class="ln" aria-hidden="true">${i + 1}</span>${escapeHtml(l)}`).join("\n")}</pre>`;
      }
    } else if (state.fileMode === "source") {
      const lines = f.content.replace(/\n$/, "").split("\n");
      body.innerHTML = `<pre class="code-view" aria-label="Quelltext ${escapeHtml(name)}">${lines.map((l, i) => `<span class="ln" aria-hidden="true">${i + 1}</span>${escapeHtml(l)}`).join("\n")}</pre>`;
    } else {
      body.innerHTML = `<label class="field"><span class="sr-label mono-label">Datei bearbeiten: ${escapeHtml(name)}</span><textarea class="file-edit-area" id="file-edit-area" spellcheck="false" aria-label="Dateiinhalt bearbeiten">${escapeHtml(f.content)}</textarea></label><p class="file-edit-note">Änderungen bleiben im Click-Dummy nur lokal, bis die Datei erneut geöffnet wird.</p>`;
      const ta = $("#file-edit-area");
      if (ta) ta.addEventListener("input", () => { f.content = ta.value; });
    }
  }

  /* ---------------------------------------------------------------- settings */
  const SETTINGS_META = {
    models: { label: "Models", icon: "sliders" },
    themes: { label: "Themes", icon: "sun" },
    skills: { label: "Skills", icon: "book" },
    plugins: { label: "Plugins", icon: "projects" },
    mcp: { label: "MCP", icon: "tools" },
    access: { label: "Access", icon: "lock" },
    users: { label: "Accounts", icon: "user" },
    quickPhrases: { label: "Quick phrases", icon: "compress" },
    scheduled: { label: "Scheduled tasks", icon: "clock" },
    chat: { label: "Chat", icon: "book" },
    animations: { label: "Animations", icon: "activity" },
    appearance: { label: "Appearance", icon: "eye" },
    model: { label: "Model", icon: "sliders" },
    interaction: { label: "Interaction", icon: "send" },
    context: { label: "Context", icon: "context" },
    memory: { label: "Memory", icon: "cache" },
    files: { label: "Files", icon: "file" },
    shell: { label: "Shell", icon: "tools" },
    tools: { label: "Tools", icon: "sliders" },
    tasks: { label: "Tasks", icon: "check" },
    providers: { label: "Providers", icon: "projects" }
  };
  const ROLE_META = [
    ["default", "Default", "aus der globalen Konfiguration", "demo-pro", "inherit"],
    ["smol", "Fast", "aus der globalen Konfiguration", "demo-fast", "inherit"],
    ["slow", "Thinking", "aus der globalen Konfiguration", "demo-max", "inherit"],
    ["vision", "Vision", "omp-Standard", "", "inherit"],
    ["plan", "Architect", "omp-Standard", "", "inherit"],
    ["commit", "Commit", "omp-Standard", "", "inherit"],
    ["tiny", "Tiny", "omp-Standard", "", "inherit"],
    ["memory", "Memory", "omp-Standard", "", "inherit"],
    ["task", "Subtask", "aus der globalen Konfiguration", "demo-fast", "inherit"]
  ];
  const QUICK_PHRASES = [
    ["Zusammenfassen", "Fasse den bisherigen Verlauf in fünf Stichpunkten zusammen."],
    ["Tests prüfen", "Prüfe die letzten Änderungen gegen die bestehenden Tests und melde nur echte Regressionen."],
    ["Review", "Reviewe den aktuellen Diff aus Nutzerperspektive: Korrektheit, Lesbarkeit, Risiken."],
    ["Nächster Schritt", "Schlage den nächsten konkreten Schritt vor und begründe ihn kurz."]
  ];
  function modelOptions(selected) {
    const opts = [["", "— nicht gesetzt —"], ["demo-pro", `${MODEL_NAMES["demo-pro"]} — demo-gateway`], ["demo-fast", `${MODEL_NAMES["demo-fast"]} — demo-gateway`], ["demo-max", `${MODEL_NAMES["demo-max"]} — demo-gateway`]];
    return opts.map(([v, l]) => `<option value="${v}"${v === selected ? " selected" : ""}>${l}</option>`).join("");
  }
  function thinkSeg(role, selected) {
    return `<div class="think-seg" role="group" aria-label="Denkmodus für ${role}">${[["inherit", "inherit"], ["off", "off"], ["auto", "auto"]].map(([v, l]) => `<button type="button" aria-pressed="${v === selected ? "true" : "false"}" data-think-role="${role}" data-think-value="${v}">${l}</button>`).join("")}</div>`;
  }
  function thinkingOptions(selected) {
    return ["inherit", "off", "minimal", "low", "medium", "high", "max"].map((k) => `<option value="${k}"${k === selected ? " selected" : ""}>${THINKING_NAMES[k]}</option>`).join("");
  }
  function switchHtml(key, on, label, visibleLabel) {
    return `<button type="button" class="switch" role="switch" aria-checked="${on ? "true" : "false"}" aria-label="${escapeHtml(label)}" data-setting-switch="${key}"><span class="track" aria-hidden="true"></span>${visibleLabel ? `<span>${escapeHtml(visibleLabel)}</span>` : ""}</button>`;
  }
  function settingsFooter() {
    return `<footer class="settings-foot"><button type="button" class="btn" data-settings-cancel>Abbrechen</button><button type="button" class="btn btn-primary" data-settings-save>Speichern</button></footer>`;
  }
  function settingsHead(title, desc) {
    return `<header class="settings-panel-head"><div><h2 class="settings-h">${escapeHtml(title)}</h2>${desc ? `<p class="settings-desc">${escapeHtml(desc)}</p>` : ""}</div><button type="button" class="icon-btn square bordered settings-x" data-settings-close aria-label="Einstellungen schließen" title="Einstellungen schließen">${icon("close")}</button></header>`;
  }
  function modelsPanel() {
    const rows = ROLE_META.map(([role, label, sub, model, think]) => `<tr>
      <td data-col="Rolle"><span class="role-label">${label}</span><span class="role-sub">${sub}</span></td>
      <td data-col="Modell"><select class="select" aria-label="Modell für ${role}">${modelOptions(model)}</select></td>
      <td data-col="Denkmodus">${thinkSeg(role, think)}</td>
    </tr>`).join("");
    return `<div class="settings-panel" data-panel="models">
      <div class="models-mobile-head">
        <span class="mmh-title"><strong>Modelle</strong><span class="mmh-path">~/.omp/agent/models.yml</span></span>
        <button type="button" class="icon-btn square bordered" data-settings-close aria-label="Einstellungen schließen" title="Einstellungen schließen">${icon("close")}</button>
      </div>
      <header class="settings-panel-head no-border models-head">
        <div><span class="roles-heading">// Model-Rollen //</span><p class="roles-desc">omp verteilt Arbeit nach Rolle, nicht nach einem einzigen aktuellen Modell. Weisen Sie jeder Rolle ein Modell zu; omp-web und die omp CLI verwenden es dann.</p></div>
        <button type="button" class="icon-btn square bordered settings-x" data-settings-close aria-label="Einstellungen schließen" title="Einstellungen schließen">${icon("close")}</button>
      </header>
      <div class="settings-body">
        <div class="models-main">
          <div class="save-row">
            <span class="save-label">Speichern in</span>
            <div class="segmented" role="group" aria-label="Speicherort">
              <button type="button" aria-pressed="true" data-save-scope="global">Global (systemweit)</button>
              <button type="button" aria-pressed="false" data-save-scope="project">Dieses Projekt</button>
            </div>
            <span class="save-path" id="save-path">~/.omp/agent/config.yml</span>
          </div>
          <table class="role-table">
            <thead><tr><th scope="col">Rolle</th><th scope="col">Modell</th><th scope="col">Denkmodus</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
      ${settingsFooter()}
    </div>`;
  }
  function themesPanel() {
    const darkActive = state.theme === "dark";
    return `<div class="settings-panel" data-panel="themes">
      ${settingsHead("Themes", "The web interface uses the same dark and light theme mappings as omp. Changes are persisted to ~/.omp/agent/config.yml and applied here immediately.")}
      <div class="settings-body">
        <div class="theme-cards">
          <section class="theme-card" aria-label="Dark Mapping">
            <div class="theme-card-strip"><span class="mono-label">Dark Mapping</span><span class="badge ${darkActive ? "badge-accent" : ""}" data-theme-badge="dark">${darkActive ? "Active on web" : "Nicht aktiv"}</span></div>
            <div class="theme-card-body">
              <div class="theme-preview dark" aria-hidden="true"><span class="tp-bar"></span><span class="tp-line"></span><span class="tp-line short"></span><span class="tp-label">night studio</span></div>
              <label class="field" for="theme-dark-select"><span class="field-label">Zuordnung</span>
                <select class="select" id="theme-dark-select" aria-label="Dark Mapping Theme"><option selected>titanium</option><option>titanium-soft</option><option>graphite</option><option>obsidian</option></select>
              </label>
              <div class="theme-card-actions"><button type="button" class="btn" data-theme-preview="dark">Preview dark</button></div>
            </div>
          </section>
          <section class="theme-card" aria-label="Light Mapping">
            <div class="theme-card-strip"><span class="mono-label">Light Mapping</span><span class="badge ${!darkActive ? "badge-accent" : ""}" data-theme-badge="light">${!darkActive ? "Active on web" : "Nicht aktiv"}</span></div>
            <div class="theme-card-body">
              <div class="theme-preview light" aria-hidden="true"><span class="tp-bar"></span><span class="tp-line"></span><span class="tp-line short"></span><span class="tp-label">paper atelier</span></div>
              <label class="field" for="theme-light-select"><span class="field-label">Zuordnung</span>
                <select class="select" id="theme-light-select" aria-label="Light Mapping Theme"><option selected>light</option><option>paper</option><option>sand</option><option>linen</option></select>
              </label>
              <div class="theme-card-actions"><button type="button" class="btn" data-theme-preview="light">Preview light</button></div>
            </div>
          </section>
        </div>
        <div>
          <p class="roles-heading" style="margin-bottom:8px">// Theme //</p>
          <div class="settings-rows">
            <div class="setting-row">
              <div class="setting-text"><span class="setting-name">Symbol Preset</span><span class="setting-desc">Glyph set for icons and symbols (Unicode, Nerd Font, or ASCII)</span></div>
              <div class="setting-control"><select class="select" aria-label="Symbol Preset"><option selected>Unicode</option><option>Nerd Font</option><option>ASCII</option></select></div>
            </div>
            <div class="setting-row">
              <div class="setting-text"><span class="setting-name">Color-Blind Mode</span><span class="setting-desc">Use blue instead of green for diff additions</span></div>
              <div class="setting-control">${switchHtml("colorBlind", false, "Color-Blind Mode")}</div>
            </div>
          </div>
        </div>
      </div>
      ${settingsFooter()}
    </div>`;
  }
  const GENERIC_PANELS = {
    skills: { desc: "Skills, die omp in deinem Konto und im aktiven Projekt liest.", rows: [{ name: "Skill-Verzeichnis", desc: "Pfad, aus dem Skills geladen werden.", control: `<span class="save-path">/tmp/omp-audit-agent/skills</span>` }, { name: "Nach Änderungen neu laden", desc: "Skills werden beim nächsten Chat neu eingelesen.", control: switchHtml("skillsReload", true, "Nach Änderungen neu laden") }] },
    plugins: { desc: "Plugins erweitern omp um Werkzeuge und Oberflächen.", rows: [{ name: "Installierte Plugins", desc: "In dieser Demo sind keine Plugins installiert.", control: `<span class="badge">0 Plugins</span>` }, { name: "Plugins aktivieren", desc: "Neue Plugins nach dem Ablegen automatisch laden.", control: switchHtml("pluginsEnabled", false, "Plugins aktivieren") }] },
    mcp: { desc: "MCP-Server verbinden omp mit externen Werkzeugen.", rows: [{ name: "filesystem", desc: "Lesezugriff auf den Arbeitsordner.", control: `<span class="badge badge-sage">Bereit</span>` }, { name: "playwright", desc: "Browser-Automatisierung für Screenshots.", control: `<span class="badge">Nicht verbunden</span>` }] },
    access: { desc: "Zugriff auf diese omp-web-Instanz.", rows: [{ name: "Single-Operator-Modus", desc: "Nur ein konfiguriertes Konto darf sich anmelden.", control: `<span class="badge badge-accent">Aktiv</span>` }, { name: "Anmeldung erforderlich", desc: "Ohne Sitzung bleibt die Oberfläche gesperrt.", control: switchHtml("loginRequired", true, "Anmeldung erforderlich") }] },
    users: { desc: "Konten dieser Instanz.", rows: [{ name: "operator", desc: "Admin · lokales Konto", control: `<span class="badge badge-accent">Aktiv</span>` }, { name: "Weitere Konten", desc: "Werden über die Serverkonfiguration angelegt.", control: `<span class="mono-label">1 Konto</span>` }] },
    quickPhrases: { miniTitle: "Quick phrases über dem Composer", items: QUICK_PHRASES.map((p) => [p[0], p[1]]), note: "Die Reihenfolge und Texte entsprechen den vier Schaltflächen über dem Eingabefeld." },
    scheduled: { miniTitle: "Geplante Aufgaben", items: TASKS.map((t) => [t.name, `${CRON_DESC[t.cron] || t.cron} · ${t.enabled ? "Aktiv" : "Pausiert"}`]), note: "Aufgaben werden im Bereich „Geplant“ bearbeitet und ausgeführt." },
    chat: { desc: "Standardverhalten neuer Chats.", rows: [{ name: "Antwort streamen", desc: "Antworten erscheinen während der Generierung.", control: switchHtml("chatStream", true, "Antwort streamen") }, { name: "Automatisch ans Ende scrollen", desc: "Neue Nachrichten bleiben im Blick.", control: switchHtml("chatScroll", true, "Automatisch scrollen") }] },
    animations: { desc: "Bewegung der Oberfläche.", rows: [{ name: "Animationen", desc: "Übergänge für Menüs, Panels und Modale.", control: switchHtml("animations", true, "Animationen", "An") }, { name: "Systemeinstellung beachten", desc: "prefers-reduced-motion reduziert alle Übergänge auf unter 50 ms.", control: switchHtml("animationsSystem", true, "Systemeinstellung beachten") }] },
    appearance: { desc: "Darstellung der Oberfläche.", rows: [{ name: "Serif für Überschriften", desc: "P052/Palatino für Titel und Editorik.", control: switchHtml("appearanceSerif", true, "Serif für Überschriften") }, { name: "Bewegung reduzieren", desc: "Alle Übergänge werden sofort ausgeführt.", control: switchHtml("appearanceMotion", false, "Bewegung reduzieren") }, { name: "Dichte", desc: "Abstand der Listen und Karten.", control: `<select class="select" aria-label="Dichte"><option selected>Komfortabel</option><option>Kompakt</option></select>` }] },
    model: { desc: "Standardmodell und Denkmodus für neue Chats.", rows: [{ name: "Standardmodell", desc: "Wird verwendet, wenn eine Rolle kein Modell vorgibt.", control: `<select class="select" aria-label="Standardmodell"><option selected>DEMO PRO</option><option>DEMO FAST</option><option>DEMO MAX</option></select>` }, { name: "Denkmodus", desc: "Startwert des Denkmodus im Composer.", control: `<select class="select" aria-label="Denkmodus"><option>AUTO</option><option>LOW</option><option>MEDIUM</option><option selected>HIGH</option></select>` }] },
    interaction: { desc: "Wie omp mit Eingaben umgeht.", rows: [{ name: "Enter sendet Nachricht", desc: "Umschalt+Enter fügt eine neue Zeile ein.", control: switchHtml("interactionEnter", true, "Enter sendet Nachricht") }, { name: "Rückfragen", desc: "Wann der Agent vor destruktiven Schritten fragt.", control: `<select class="select" aria-label="Rückfragen"><option selected>Bei destruktiven Aktionen</option><option>Immer</option><option>Nie</option></select>` }] },
    context: { desc: "Kontextfenster und Kompression.", rows: [{ name: "Kontextlimit", desc: "Maximale Tokens pro Chat.", control: `<select class="select" aria-label="Kontextlimit"><option selected>128K</option><option>64K</option><option>200K</option></select>` }, { name: "Automatisch komprimieren", desc: "Fasst den Verlauf ab 90 % Auslastung zusammen.", control: switchHtml("contextCompact", true, "Automatisch komprimieren") }] },
    memory: { desc: "Was sich omp zwischen Chats merkt.", rows: [{ name: "Projekt-Memory lesen", desc: "Gespeicherte Hinweise aus dem Arbeitsordner laden.", control: switchHtml("memoryRead", true, "Projekt-Memory lesen") }, { name: "Memory-Datei", desc: "Ablageort der Notizen.", control: `<span class="save-path">~/.omp/agent/memory.md</span>` }] },
    files: { desc: "Dateien, die omp lesen darf.", rows: [{ name: "Arbeitsordner", desc: "Wurzel des aktiven Projekts.", control: `<span class="save-path">/tmp/omp-audit-project</span>` }, { name: "Dateien hochladen", desc: "Anhänge im Composer erlauben.", control: switchHtml("filesUpload", true, "Dateien hochladen") }] },
    shell: { desc: "Shell-Befehle aus Chats.", rows: [{ name: "Shell-Werkzeug erlauben", desc: "Der Agent darf Befehle im Arbeitsordner ausführen.", control: switchHtml("shellAllow", true, "Shell-Werkzeug erlauben") }, { name: "Zeitlimit", desc: "Maximale Laufzeit eines Befehls.", control: `<select class="select" aria-label="Zeitlimit"><option>30 s</option><option selected>120 s</option><option>300 s</option></select>` }] },
    tools: { desc: "Werkzeuge, die der Agent nutzen darf.", rows: [{ name: "Standard-Preset", desc: "Vorauswahl im Composer.", control: `<select class="select" aria-label="Standard-Preset"><option selected>Standard</option><option>Vollständig</option><option>Keine Tools</option></select>` }, { name: "Bestätigung für Schreibzugriffe", desc: "Vor dem Ändern von Dateien nachfragen.", control: switchHtml("toolsConfirm", false, "Bestätigung für Schreibzugriffe") }] },
    tasks: { desc: "Hintergrundaufgaben in diesem Projekt.", rows: [{ name: "Parallele Aufgaben", desc: "Wie viele geplante Aufgaben gleichzeitig laufen dürfen.", control: `<select class="select" aria-label="Parallele Aufgaben"><option selected>1</option><option>2</option><option>4</option></select>` }, { name: "Erinnerungen", desc: "Benachrichtigung bei Lauffehlern.", control: switchHtml("tasksRemind", true, "Erinnerungen") }] },
    providers: { desc: "Anbieter und Zugangsdaten.", miniTitle: "demo-gateway", items: [["Modelle", "demo-pro · demo-fast · demo-max"], ["Schnittstelle", "openai-completions · lokal"], ["Zugangsdaten", "werden nie im Browser angezeigt"]], note: "Neue Anbieter werden in ~/.omp/agent/models.yml hinterlegt." }
  };
  function genericPanel(tab) {
    const meta = SETTINGS_META[tab];
    const p = GENERIC_PANELS[tab] || { desc: "Einstellungen für diesen Bereich.", rows: [] };
    let body = "";
    if (p.rows && p.rows.length) {
      body += `<div class="settings-rows">${p.rows.map((r) => `<div class="setting-row"><div class="setting-text"><span class="setting-name">${escapeHtml(r.name)}</span><span class="setting-desc">${escapeHtml(r.desc)}</span></div><div class="setting-control">${r.control}</div></div>`).join("")}</div>`;
    }
    if (p.items && p.items.length) {
      body += `<div><p class="roles-heading" style="margin-bottom:8px">${escapeHtml(p.miniTitle || meta.label)}</p><div class="mini-list">${p.items.map((it) => `<div class="mini-item"><span class="mini-item-title">${escapeHtml(it[0])}</span><span class="mini-item-sub">${escapeHtml(it[1])}</span></div>`).join("")}</div></div>`;
    }
    if (p.note) body += `<p class="settings-note">${escapeHtml(p.note)}</p>`;
    return `<div class="settings-panel" data-panel="${tab}">
      ${settingsHead(meta.label, p.desc)}
      <div class="settings-body">${body}</div>
      ${settingsFooter()}
    </div>`;
  }
  function renderSettings(tab) {
    if (!SETTINGS_META[tab]) tab = "models";
    state.settingsTab = tab;
    $$("#settings-nav .settings-nav-btn").forEach((b) => {
      const on = b.getAttribute("data-settings-tab") === tab;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    const modal = $("#settings-modal");
    if (modal) modal.classList.toggle("has-providers", tab === "models");
    const prov = $("#settings-providers");
    if (prov) prov.hidden = tab !== "models";
    const content = $("#settings-content");
    if (tab === "models") content.innerHTML = modelsPanel();
    else if (tab === "themes") content.innerHTML = themesPanel();
    else content.innerHTML = genericPanel(tab);
    const body = $(".settings-body", content);
    if (body) body.scrollTop = 0;
  }
  function openSettings(tab, opts) {
    opts = opts || {};
    renderSettings(tab || state.settingsTab || "models");
    const search = $("#settings-search");
    search.value = "";
    $$("#settings-nav .settings-nav-btn").forEach((b) => { b.hidden = false; });
    $("#settings-search-empty").hidden = true;
    state.overlay = "settings";
    const activeBtn = $(`#settings-nav .settings-nav-btn[data-settings-tab="${state.settingsTab}"]`);
    openModal("settings", $("#settings-modal"), {
      backdrop: $("#settings-backdrop"),
      returnFocus: opts.returnFocus || state.settingsReturn || document.activeElement,
      initialFocus: activeBtn,
      onClose: () => { state.overlay = null; }
    });
    syncUrl();
  }
  function closeSettings(opts) {
    opts = opts || {};
    if (!overlayEntry || overlayEntry.name !== "settings") return;
    closeModal("settings", { restore: opts.restore !== false });
  }
  function filterSettingsNav() {
    const q = $("#settings-search").value.trim().toLowerCase();
    let visible = 0;
    $$("#settings-nav .settings-nav-btn").forEach((b) => {
      const label = (SETTINGS_META[b.getAttribute("data-settings-tab")] || {}).label || b.textContent;
      const match = !q || label.toLowerCase().includes(q);
      b.hidden = !match;
      if (match) visible++;
    });
    $("#settings-search-empty").hidden = visible > 0;
  }
  function updateThemeBadges() {
    $$("[data-theme-panel]").forEach(() => {});
    $$("[data-theme-badge]").forEach((b) => {
      const isDark = b.getAttribute("data-theme-badge") === "dark";
      const active = (state.theme === "dark") === isDark;
      b.textContent = active ? "Active on web" : "Nicht aktiv";
      b.classList.toggle("badge-accent", active);
    });
  }

  document.addEventListener("click", (ev) => {
    const tb = ev.target.closest && ev.target.closest("[data-think-role]");
    if (!tb) return;
    const grp = tb.closest(".think-seg");
    if (!grp) return;
    $$("button", grp).forEach((b) => b.setAttribute("aria-pressed", b === tb ? "true" : "false"));
  });

  /* ---------------------------------------------------------------- calendar/task dialog focus helpers */
  function closeDaySheetForEvent(opts) {
    if (overlayEntry && overlayEntry.name === "daysheet") closeModal("daysheet", { restore: false, silent: true });
    openEventDialog(opts);
  }

  /* ---------------------------------------------------------------- views & url sync */
  const VIEW_SECTION = { chat: "chat", empty: "chat", explorer: "chat", calendar: "calendar", scheduled: "scheduled", projects: "projects", skills: "skills", newsletter: "newsletters", newsletters: "newsletters", stats: "stats" };
  function setView(view, opts) {
    opts = opts || {};
    if (!VIEW_SECTION[view]) view = "chat";
    state.view = view;
    closePopover(false);
    if (!opts.keepOverlay) {
      if (!$("#mobile-nav-grid").hidden) closeMobileNav({ restore: false });
      if (document.body.classList.contains("drawer-open")) closeDrawer({ restore: false });
    }
    const sectionKey = VIEW_SECTION[view];
    $$(".view").forEach((v) => {
      const on = v.getAttribute("data-view") === sectionKey;
      v.hidden = !on;
      v.classList.toggle("is-active", on);
    });
    const isChatish = sectionKey === "chat";
    const isExplorer = view === "explorer";
    const isScheduled = view === "scheduled";
    const isCalendar = view === "calendar";
    // Chat-Bereich
    const empty = view === "empty";
    $("#chat-empty").hidden = !empty;
    $("#transcript").hidden = empty;
    $("#composer-area").hidden = !isChatish ? true : false;
    if (isChatish && !empty) renderTranscript();
    // Topbar
    const topbar = $("#topbar");
    if (topbar) topbar.setAttribute("data-simple", isChatish ? "false" : "true");
    const titleBox = $("#topbar-title");
    titleBox.hidden = !isChatish;
    titleBox.classList.toggle("is-empty", empty);
    $("#tb-title-text").textContent = empty ? "" : (SESSION_TITLES[state.session] || "");
    $("#tb-meta-text").textContent = PROJECT;
    $("#session-tools-btn").hidden = !isChatish;
    $("#session-stats-btn").hidden = !isChatish;
    $("#thinking-label").textContent = empty ? "AUTO" : "HIGH";
    // File pane
    const fileOpen = isExplorer;
    document.body.classList.toggle("has-file-pane", fileOpen);
    $("#file-pane").hidden = !fileOpen;
    $("#panel-toggle").setAttribute("aria-pressed", fileOpen ? "true" : "false");
    $("#panel-toggle").setAttribute("title", fileOpen ? "Dateibereich ausblenden" : "Dateibereich einblenden");
    $("#panel-toggle").setAttribute("aria-label", fileOpen ? "Dateibereich ausblenden" : "Dateibereich einblenden");
    if (fileOpen) renderFilePane();
    // Rail pressed
    const railKey = view === "newsletter" ? "newsletters" : view;
    $$("#rail [data-nav]").forEach((b) => {
      const on = b.getAttribute("data-nav") === railKey;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("is-active", on);
    });
    const mnavKey = isChatish ? "chat" : railKey;
    $$("#mobile-nav-grid [data-nav]").forEach((b) => {
      const on = b.getAttribute("data-nav") === mnavKey;
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // Sidebar Projektkopf (U8: immer aktives Projekt statt „Projekt auswählen …“)
    $("#sidebar-project-name").textContent = "omp-audit-project";
    $("#sidebar-project-path").textContent = PROJECT;
    // Session-Liste
    $$("#session-list .session-btn").forEach((b) => {
      const on = b.getAttribute("data-session") === state.session;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    if (isCalendar) renderCalendar();
    if (isScheduled) renderTasks();
    document.title = `Atelier × Original × Mosaik — omp-web`;
    if (opts.sync !== false) syncUrl();
  }
  function setSession(id) {
    if (!SESSIONS[id]) id = "main";
    state.session = id;
    setView("chat");
  }
  function setTheme(theme, opts) {
    opts = opts || {};
    state.theme = theme === "light" ? "light" : "dark";
    const root = document.documentElement;
    root.setAttribute("data-theme", state.theme);
    document.body.setAttribute("data-theme", state.theme);
    const btn = $("#theme-toggle");
    if (btn) {
      const label = state.theme === "dark" ? "Zu hellem Theme wechseln" : "Zu dunklem Theme wechseln";
      btn.setAttribute("title", label);
      btn.setAttribute("aria-label", label);
    }
    if (overlayEntry && overlayEntry.name === "settings") updateThemeBadges();
    if (opts.sync !== false) syncUrl();
  }
  function togglePanel() {
    if (state.view === "explorer") setView("chat");
    else setView("explorer");
  }
  function syncUrl() {
    const p = new URLSearchParams();
    if (state.authView) {
      p.set("view", state.authView);
      p.set("theme", state.theme);
    } else {
      p.set("view", state.view);
      p.set("theme", state.theme);
      if (["chat", "empty", "explorer"].includes(state.view) && state.session !== "main") p.set("session", state.session);
      if (state.view === "explorer") p.set("file", state.file);
      if (state.view === "calendar") {
        if (state.calMode !== "month") p.set("cal", state.calMode);
        if (ymd(state.calCursor) !== TODAY) p.set("date", ymd(state.calCursor));
      }
      if (state.overlay) {
        p.set("overlay", state.overlay);
        if (state.overlay === "settings") p.set("tab", state.settingsTab);
        if (state.overlay === "day-sheet" || state.overlay === "event-dialog") { p.set("view", "calendar"); p.set("date", state.calSheetDate || ymd(state.calCursor)); }
      }
    }
    const url = "?" + p.toString();
    try { history.replaceState(null, "", url); } catch (err) { /* file:// egal */ }
  }

  /* ---------------------------------------------------------------- auth */
  function showAuth(which) {
    state.authView = which === "recover" ? "recover" : "login";
    state.view = state.authView;
    state.overlay = null;
    closePopover(false);
    if (overlayEntry) closeModal(overlayEntry.name, { restore: false, silent: true });
    $("#app").hidden = true;
    $("#auth-screen").hidden = false;
    $("#auth-login").hidden = state.authView !== "login";
    $("#auth-recover").hidden = state.authView !== "recover";
    document.body.setAttribute("data-view", state.authView);
    syncUrl();
    const focusEl = state.authView === "login" ? $("#login-username") : $("#recover-print");
    if (focusEl) focusEl.focus({ preventScroll: true });
  }
  function updateLoginState() {
    const u = $("#login-username").value.trim();
    const p = $("#login-password").value;
    $("#login-submit").disabled = !(u && p);
  }
  function updateRecoverState() {
    const code = $("#recover-code").value.trim();
    const pw = $("#recover-password").value;
    const cf = $("#recover-confirm").value;
    $("#recover-submit").disabled = !(code && pw && cf);
  }

  /* ---------------------------------------------------------------- boot + bindings */
  function bind() {
    /* Rail + Mobile Nav + Quick search etc. via delegation */
    document.addEventListener("click", (ev) => {
      const toastBtn = ev.target.closest("[data-toast]");
      if (toastBtn) { toast(toastBtn.getAttribute("data-toast")); }
      const navBtn = ev.target.closest("[data-nav]");
      if (navBtn) {
        const nav = navBtn.getAttribute("data-nav");
        if (nav === "chat") setSession(state.session);
        else setView(nav);
        if (!$("#mobile-nav-grid").hidden) closeMobileNav({ restore: false });
        return;
      }
      const actionBtn = ev.target.closest("[data-action]");
      if (actionBtn) {
        const act = actionBtn.getAttribute("data-action");
        const fromMobile = !!actionBtn.closest("#mobile-nav-grid");
        if (fromMobile) closeMobileNav({ restore: false });
        if (act === "new-session") { setView("empty"); $("#composer-input").focus({ preventScroll: true }); }
        else if (act === "open-settings") { state.settingsReturn = actionBtn; openSettings("models"); }
        else if (act === "toggle-sidebar") toggleSidebar();
        return;
      }
    });

    /* Topbar */
    $("#theme-toggle").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
    $("#panel-toggle").addEventListener("click", togglePanel);
    $("#language-btn").addEventListener("click", (ev) => {
      openMenu(ev.currentTarget, {
        title: "Sprache",
        items: [{ label: "Deutsch", selected: true, lang: "de" }, { label: "English", selected: false, lang: "en" }],
        onPick: (it) => toast(it.lang === "de" ? "Sprache: Deutsch" : "English ist im Click-Dummy nicht übersetzt")
      });
    });
    $("#session-tools-btn").addEventListener("click", (ev) => {
      const items = ["Vollständiger Verlauf", "Titel generieren", "Branches", "Terminal", "System Prompt"];
      openMenu(ev.currentTarget, { title: "Sitzungsaktionen", items: items.map((l) => ({ label: l, selected: false })), onPick: (it) => toast(`„${it.label}“ ist im Click-Dummy deaktiviert`) });
    });
    $("#session-stats-btn").addEventListener("click", (ev) => openStatsPopover(ev.currentTarget));

    /* Mobile triggers */
    $("#mobile-nav-trigger").addEventListener("click", (ev) => {
      const grid = $("#mobile-nav-grid");
      if (grid.hidden) openMobileNav(ev.currentTarget); else closeMobileNav();
    });
    $("#mobile-sidebar-trigger").addEventListener("click", (ev) => openDrawer(ev.currentTarget));
    $("#mobile-nav-close").addEventListener("click", () => closeMobileNav());
    $("#settings-providers").addEventListener("click", (ev) => {
      const prov = ev.target.closest("[data-prov]");
      if (prov && prov.getAttribute("data-prov") !== "roles") toast(`Anbieter-/Modellansicht „${prov.getAttribute("data-prov")}“ ist im Click-Dummy statisch`);
    });
    $("#drawer-close").addEventListener("click", () => closeDrawer());
    $("#scrim").addEventListener("click", () => {
      if (document.body.classList.contains("drawer-open")) closeDrawer();
      else if (overlayEntry && overlayEntry.name === "search") closeQuickSearch();
    });
    $$(".drawer-tab").forEach((b) => b.addEventListener("click", () => setDrawerTab(b.getAttribute("data-drawer-tab"))));

    /* Sidebar */
    $("#search-trigger").addEventListener("click", (ev) => openQuickSearch(ev.currentTarget));
    $("#project-switch").addEventListener("click", (ev) => {
      openMenu(ev.currentTarget, {
        title: "Projekt wechseln",
        items: [{ label: "omp-audit-project", selected: true }, { label: "omp-audit-project-2", selected: false }],
        onPick: (it) => { if (it.label !== "omp-audit-project") toast("Projektwechsel ist im Click-Dummy deaktiviert"); }
      });
    });
    $("#sidebar-add-project").addEventListener("click", () => toast("Projekt hinzufügen ist im Click-Dummy deaktiviert"));
    $("#sidebar-project-toggle").addEventListener("click", (ev) => {
      const btn = ev.currentTarget;
      const open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", open ? "false" : "true");
      btn.setAttribute("aria-label", open ? "Projekt ausklappen" : "Projekt einklappen");
      btn.setAttribute("title", btn.getAttribute("aria-label"));
      $("#session-list").classList.toggle("collapsed", open);
      const chev = $(".ic-chev use", btn);
      if (chev) chev.setAttribute("href", open ? "#i-chevron-right" : "#i-chevron-down");
    });
    $("#explorer-toggle").addEventListener("click", (ev) => {
      const btn = ev.currentTarget;
      const open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", open ? "false" : "true");
      btn.setAttribute("aria-label", open ? "Datei-Explorer ausklappen" : "Datei-Explorer einklappen");
      btn.setAttribute("title", btn.getAttribute("aria-label"));
      $("#explorer-body").classList.toggle("collapsed", open);
      const chev = $(".ic-chev use", btn);
      if (chev) chev.setAttribute("href", open ? "#i-chevron-right" : "#i-chevron-down");
    });
    $("#file-tree").addEventListener("click", (ev) => {
      const row = ev.target.closest(".tree-row");
      if (!row) return;
      const folder = row.getAttribute("data-folder");
      if (folder) {
        const li = row.closest('[role="treeitem"]');
        const open = row.getAttribute("aria-expanded") === "true";
        row.setAttribute("aria-expanded", open ? "false" : "true");
        if (li) li.setAttribute("aria-expanded", open ? "false" : "true");
        const children = li ? $(".tree-children", li) : null;
        if (children) children.hidden = open;
        const chev = $(".ic-chev use", row);
        if (chev) chev.setAttribute("href", open ? "#i-chevron-right" : "#i-chevron-down");
        return;
      }
      const f = row.getAttribute("data-file");
      if (f) {
        if (document.body.classList.contains("drawer-open")) closeDrawer({ restore: false });
        openExplorer(f);
      }
    });
    $("#drawer-file-tree").addEventListener("click", (ev) => {
      const row = ev.target.closest(".tree-file");
      if (!row) return;
      const f = row.getAttribute("data-file");
      closeDrawer({ restore: false });
      openExplorer(f);
    });
    $("#session-list").addEventListener("click", (ev) => {
      if (ev.target.closest(".session-more")) return;
      const btn = ev.target.closest(".session-btn");
      if (!btn) return;
      if (document.body.classList.contains("drawer-open")) closeDrawer({ restore: false });
      setSession(btn.getAttribute("data-session"));
    });

    /* Chat transcript */
    $("#transcript").addEventListener("click", (ev) => {
      const lightboxBtn = ev.target.closest('[data-lightbox="true"]');
      if (lightboxBtn) { openLightbox(lightboxBtn); return; }
      const act = ev.target.closest("[data-msg-action]");
      if (!act) return;
      const turnEl = act.closest(".turn");
      const idx = turnEl ? +turnEl.getAttribute("data-turn") : -1;
      const turn = (SESSIONS[state.session] || SESSIONS.main).turns[idx];
      if (!turn) return;
      const kind = act.getAttribute("data-msg-action");
      if (kind === "copy") {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(turn.answer).catch(() => {});
        toast("Antwort kopiert (simuliert)");
      } else if (kind === "edit") {
        const input = $("#composer-input");
        input.value = turn.user;
        input.focus();
        toast("Bearbeitung ab hier: Nachricht in den Composer übernommen");
      } else if (kind === "new") {
        setView("empty");
        $("#composer-input").focus({ preventScroll: true });
      }
    });
    $$(".phrase-btn").forEach((b) => b.addEventListener("click", () => {
      const input = $("#composer-input");
      input.value = b.getAttribute("data-phrase");
      input.focus();
    }));
    $("#composer").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const input = $("#composer-input");
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      const sess = SESSIONS[state.session] || SESSIONS.main;
      sess.turns.push({
        time: "21:24", time2: "21:24", expanded: true,
        user: text,
        answer: "Notiert. Im Click-Dummy wird die Nachricht nur lokal angezeigt — es läuft kein Modell und es verlässt nichts den Browser."
      });
      input.value = "";
      if (state.view === "empty") setView("chat", { sync: false });
      else renderTranscript();
      syncUrl();
      toast("Nachricht lokal angezeigt (Click-Dummy)");
      const sc = $("#transcript-scroll");
      sc.scrollTop = sc.scrollHeight;
    });
    $("#model-btn").addEventListener("click", (ev) => {
      const cur = $("#model-label").textContent;
      const items = ["DEMO PRO", "DEMO FAST", "DEMO MAX"].map((l) => ({ label: l, selected: l === cur }));
      openMenu(ev.currentTarget, { title: "Modell", items, onPick: (it) => { $("#model-label").textContent = it.label; toast(`Modell: ${it.label}`); } });
    });
    $("#thinking-btn").addEventListener("click", (ev) => {
      const cur = $("#thinking-label").textContent;
      const items = ["AUTO", "OFF", "LOW", "MEDIUM", "HIGH"].map((l) => ({ label: l, selected: l === cur }));
      openMenu(ev.currentTarget, { title: "Denkmodus", items, onPick: (it) => { $("#thinking-label").textContent = it.label; toast(`Denkmodus: ${it.label}`); } });
    });
    $("#preset-btn").addEventListener("click", (ev) => {
      const cur = $("#preset-label").textContent;
      const items = ["DEFAULT", "FULL", "KEINE TOOLS"].map((l) => ({ label: l, selected: l === cur }));
      openMenu(ev.currentTarget, { title: "Tool-Preset", items, onPick: (it) => { $("#preset-label").textContent = it.label; toast(`Tool-Preset: ${it.label}`); } });
    });
    $("#compact-btn").addEventListener("click", () => toast("Kontext komprimiert (simuliert): 14k → 3k"));
    $("#sound-btn").addEventListener("click", (ev) => {
      const btn = ev.currentTarget;
      const on = btn.getAttribute("aria-pressed") === "true";
      btn.setAttribute("aria-pressed", on ? "false" : "true");
      const label = on ? "Signalton bei Abschluss aktivieren" : "Signalton bei Abschluss deaktivieren";
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
      toast(on ? "Signalton aus" : "Signalton an");
    });
    $("#attach-image").addEventListener("click", () => toast("Bild anhängen ist im Click-Dummy deaktiviert"));
    $("#attach-file").addEventListener("click", () => toast("Datei anhängen ist im Click-Dummy deaktiviert"));

    /* File pane */
    const closeFile = () => { setView("chat"); $("#panel-toggle").focus({ preventScroll: true }); };
    $("#file-close").addEventListener("click", closeFile);
    $("#file-close-head").addEventListener("click", closeFile);
    $$(".file-mode-btn").forEach((b) => b.addEventListener("click", () => {
      state.fileMode = b.getAttribute("data-file-mode");
      renderFilePane();
    }));

    /* Calendar toolbar */
    $("#cal-prev").addEventListener("click", () => calStep(-1));
    $("#cal-next").addEventListener("click", () => calStep(1));
    $("#cal-today").addEventListener("click", () => {
      state.calCursor = parseYmd(TODAY);
      renderCalendar(); syncUrl();
    });
    $$("[data-cal-mode]").forEach((b) => b.addEventListener("click", () => setCalMode(b.getAttribute("data-cal-mode"))));
    $("#cal-import").addEventListener("click", () => toast("ICS-Import ist im Click-Dummy deaktiviert"));
    $("#cal-remind").addEventListener("click", () => toast("Erinnerungen sind im Click-Dummy nicht verfügbar"));
    $("#cal-new").addEventListener("click", (ev) => openEventDialog({ date: ymd(state.calCursor), returnFocus: ev.currentTarget }));

    /* Month grid */
    const month = $("#cal-month-grid");
    month.addEventListener("click", (ev) => {
      const add = ev.target.closest(".cal-add");
      if (add) { ev.stopPropagation(); openEventDialog({ date: add.getAttribute("data-cal-add"), returnFocus: add }); return; }
      const cell = ev.target.closest(".cal-cell");
      if (cell) openDaySheet(cell.getAttribute("data-cal-day"));
    });
    month.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      const cell = ev.target.closest(".cal-cell");
      if (!cell || ev.target !== cell) return;
      ev.preventDefault();
      openDaySheet(cell.getAttribute("data-cal-day"));
    });
    /* Week + Day grid */
    function gridClick(ev) {
      const btn = ev.target.closest("[data-cal-open-day]");
      if (btn) {
        const evId = btn.getAttribute("data-ev-id");
        if (evId) {
          const evt = EVENTS.find((e) => e.id === evId);
          if (evt) openDaySheet(evt.date);
        } else openDaySheet(btn.getAttribute("data-cal-open-day"));
      }
    }
    $("#cal-week-inner").addEventListener("click", gridClick);
    $("#cal-day-inner").addEventListener("click", gridClick);

    /* Day sheet */
    $("#daysheet-close").addEventListener("click", () => closeDaySheet());
    $("#daysheet-close-x").addEventListener("click", () => closeDaySheet());
    $("#daysheet-add").addEventListener("click", () => {
      const date = state.calSheetDate;
      const ret = daySheetReturn;
      if (overlayEntry && overlayEntry.name === "daysheet") closeModal("daysheet", { restore: false, silent: true });
      openEventDialog({ date, returnFocus: ret });
    });
    $("#daysheet-list").addEventListener("click", (ev) => {
      const row = ev.target.closest("[data-ds-event]");
      if (!row) return;
      const id = row.getAttribute("data-ds-event");
      const evt = EVENTS.find((e) => e.id === id);
      if (!evt) return;
      const ret = daySheetReturn;
      if (overlayEntry && overlayEntry.name === "daysheet") closeModal("daysheet", { restore: false, silent: true });
      openEventDialog({ eventId: id, returnFocus: ret });
    });
    $("#daysheet-backdrop").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) closeDaySheet(); });

    /* Event dialog */
    $("#event-close").addEventListener("click", () => closeEventDialog());
    $("#ev-cancel").addEventListener("click", () => closeEventDialog());
    $("#event-backdrop").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) closeEventDialog(); });
    $("#event-form").addEventListener("submit", saveEventFromForm);
    $("#ev-allday").addEventListener("change", syncAllDayInputs);
    $("#ev-delete").addEventListener("click", deleteEvent);
    $("#ev-swatches").addEventListener("click", (ev) => {
      const sw = ev.target.closest(".swatch");
      if (!sw) return;
      setEventColor(sw.getAttribute("data-color"));
    });
    $("#ev-color-custom").addEventListener("click", () => {
      eventDialogState.color = "accent";
      $$("#ev-swatches .swatch").forEach((b) => { b.classList.remove("is-active"); b.setAttribute("aria-pressed", "false"); });
      const c = $("#ev-color-custom");
      c.classList.add("is-active"); c.setAttribute("aria-pressed", "true");
      toast("Benutzerdefinierte Farbe ist im Click-Dummy nicht editierbar");
    });

    /* Scheduled tasks */
    $("#scheduled-new").addEventListener("click", () => openTaskDialog({}));
    $("#task-list").addEventListener("click", (ev) => {
      const toggle = ev.target.closest("[data-task-toggle]");
      if (toggle) { toggleTask(toggle.getAttribute("data-task-toggle")); return; }
      const edit = ev.target.closest("[data-task-edit]");
      if (edit) { openTaskDialog({ taskId: edit.getAttribute("data-task-edit") }); return; }
      const run = ev.target.closest("[data-task-run]");
      if (run) { runTaskNow(run.getAttribute("data-task-run"), run); return; }
      const menu = ev.target.closest("[data-task-menu]");
      if (menu) {
        const id = menu.getAttribute("data-task-menu");
        const t = TASKS.find((x) => x.id === id);
        openMenu(menu, {
          title: t ? t.name : "Aufgabe",
          items: ["Jetzt ausführen", "Verlauf ansehen", "Duplizieren", "Löschen"].map((l) => ({ label: l, selected: false })),
          onPick: (it) => { if (it.label === "Jetzt ausführen") runTaskNow(id, $(`[data-task-run="${id}"]`)); else toast(`„${it.label}“ ist im Click-Dummy deaktiviert`); }
        });
      }
    });
    $("#task-close-x").addEventListener("click", () => closeTaskDialog());
    $("#task-cancel").addEventListener("click", () => closeTaskDialog());
    $("#task-backdrop").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) closeTaskDialog(); });
    $("#task-form").addEventListener("submit", saveTaskFromForm);
    $("#task-delete").addEventListener("click", deleteTask);

    /* Projects */
    function filterProjects() {
      const q = $("#projects-search").value.trim().toLowerCase();
      const activeFilter = ($(".filter-tab.is-active") || {}).getAttribute ? $(".filter-tab.is-active").getAttribute("data-project-filter") : "all";
      let visible = 0;
      $$(".project-card").forEach((card) => {
        const name = (card.getAttribute("data-name") || "").toLowerCase();
        const prio = card.getAttribute("data-priority");
        const matchQ = !q || name.includes(q);
        const matchF = activeFilter === "all" || prio === activeFilter;
        card.hidden = !(matchQ && matchF);
        if (!card.hidden) visible++;
      });
      $$(".project-group").forEach((g) => {
        const any = $$(".project-card", g).some((c) => !c.hidden);
        g.hidden = !any;
      });
      $("#projects-empty").hidden = visible > 0;
    }
    $("#projects-search").addEventListener("input", filterProjects);
    $$(".filter-tab").forEach((b) => b.addEventListener("click", () => {
      $$(".filter-tab").forEach((x) => {
        const on = x === b;
        x.classList.toggle("is-active", on);
        x.setAttribute("aria-pressed", on ? "true" : "false");
      });
      filterProjects();
    }));

    /* Stats range */
    $$("[data-stats-range]").forEach((b) => b.addEventListener("click", () => {
      $$("[data-stats-range]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
      toast(`Zeitraum: ${b.textContent} (noch keine Sitzungen)`);
    }));

    /* Settings */
    $$("#settings-nav .settings-nav-btn").forEach((b) => {
      const tab = b.getAttribute("data-settings-tab");
      const meta = SETTINGS_META[tab] || { label: b.textContent, icon: "file" };
      b.innerHTML = `${icon(meta.icon, "nav-ic")}<span class="nav-text">${escapeHtml(meta.label)}</span>`;
      b.addEventListener("click", () => {
        renderSettings(tab);
        state.overlay = "settings";
        syncUrl();
      });
    });
    $("#settings-search").addEventListener("input", filterSettingsNav);
    $("#settings-close-rail").addEventListener("click", () => closeSettings());
    $("#settings-backdrop").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) closeSettings(); });
    $("#settings-content").addEventListener("click", (ev) => {
      const closeBtn = ev.target.closest("[data-settings-close]");
      if (closeBtn) { closeSettings(); return; }
      const cancel = ev.target.closest("[data-settings-cancel]");
      if (cancel) { closeSettings(); return; }
      const save = ev.target.closest("[data-settings-save]");
      if (save) { closeSettings(); toast("Einstellungen gespeichert"); return; }
      const prev = ev.target.closest("[data-theme-preview]");
      if (prev) { setTheme(prev.getAttribute("data-theme-preview")); toast(prev.getAttribute("data-theme-preview") === "dark" ? "Dark Mapping angewendet" : "Light Mapping angewendet"); return; }
      const scope = ev.target.closest("[data-save-scope]");
      if (scope) {
        $$("[data-save-scope]").forEach((x) => x.setAttribute("aria-pressed", x === scope ? "true" : "false"));
        const isProject = scope.getAttribute("data-save-scope") === "project";
        const sp = $("#save-path");
        if (sp) sp.textContent = isProject ? "/tmp/omp-audit-project/.omp/config.yml" : "~/.omp/agent/config.yml";
        return;
      }
      const prov = ev.target.closest("[data-prov]");
      if (prov && prov.getAttribute("data-prov") !== "roles") {
        toast(`Anbieter-/Modellansicht „${prov.getAttribute("data-prov")}“ ist im Click-Dummy statisch`);
        return;
      }
      const sw = ev.target.closest("[data-setting-switch]");
      if (sw) {
        const key = sw.getAttribute("data-setting-switch");
        const next = sw.getAttribute("aria-checked") !== "true";
        sw.setAttribute("aria-checked", next ? "true" : "false");
        if (key === "appearanceSerif") document.body.classList.toggle("sans-display", !next);
        if (key === "appearanceMotion") document.body.classList.toggle("reduce-motion", next);
        if (key === "animations") document.body.classList.toggle("reduce-motion", !next);
      }
    });

    /* Lightbox */
    $("#lightbox-close").addEventListener("click", closeLightbox);
    $("#lightbox").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) closeLightbox(); });

    /* Quick search */
    $("#qs-input").addEventListener("input", filterQuickSearch);
    $("#qs-input").addEventListener("keydown", (ev) => {
      const items = $$("#qs-list li").filter((li) => !li.hidden);
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        if (!items.length) return;
        qsActive = (qsActive + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        if (qsActive < 0) qsActive = items.length - 1;
        items.forEach((li, i) => li.setAttribute("aria-selected", i === qsActive ? "true" : "false"));
        items[qsActive].scrollIntoView({ block: "nearest" });
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const pick = items[qsActive >= 0 ? qsActive : 0];
        if (pick) chooseQuickResult(pick);
      }
    });
    $("#qs-list").addEventListener("click", (ev) => {
      const li = ev.target.closest("li");
      if (li) chooseQuickResult(li);
    });
    $("#qs-close").addEventListener("click", closeQuickSearch);

    /* Auth */
    $("#login-username").addEventListener("input", updateLoginState);
    $("#login-password").addEventListener("input", updateLoginState);
    $("#login-reveal").addEventListener("click", () => {
      const inp = $("#login-password");
      const reveal = inp.type === "password";
      inp.type = reveal ? "text" : "password";
      const btn = $("#login-reveal");
      btn.textContent = reveal ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", reveal ? "true" : "false");
      btn.setAttribute("aria-label", reveal ? "Passwort verbergen" : "Passwort anzeigen");
    });
    $("#login-form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const btn = $("#login-submit");
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = "Signing in…";
      $("#login-error").textContent = "";
      setTimeout(() => {
        btn.textContent = "Sign in";
        updateLoginState();
        $("#login-error").textContent = "Anmeldung im Click-Dummy nicht möglich — es ist kein Server verbunden.";
      }, 450);
    });
    $("#forgot-link").addEventListener("click", (ev) => { ev.preventDefault(); showAuth("recover"); });
    $("#back-to-login").addEventListener("click", (ev) => { ev.preventDefault(); showAuth("login"); });
    ["#recover-code", "#recover-password", "#recover-confirm"].forEach((sel) => $(sel).addEventListener("input", updateRecoverState));
    $("#recover-print").addEventListener("click", () => {
      const btn = $("#recover-print");
      const notice = $("#recover-notice");
      if (btn.textContent === "Send another code") {
        notice.textContent = "Ein neuer Code wurde auf der Serverkonsole ausgegeben und gilt 15 Minuten (bis 21:39).";
        toast("Neuer Recovery-Code auf der Serverkonsole ausgegeben (simuliert)");
        return;
      }
      btn.disabled = true;
      btn.textContent = "Requesting…";
      setTimeout(() => {
        btn.disabled = false;
        btn.textContent = "Send another code";
        notice.hidden = false;
        notice.textContent = "A code was printed on the server console and is valid until 21:39 (15 Minuten).";
        $("#recover-code").focus();
      }, 420);
    });
    $("#recover-submit").addEventListener("click", () => {
      const code = $("#recover-code").value.trim();
      const pw = $("#recover-password").value;
      const cf = $("#recover-confirm").value;
      const err = $("#recover-error");
      err.textContent = "";
      if (!/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(code)) { err.textContent = "Bitte den Code im Format XXXX-XXXX-XXXX eingeben."; $("#recover-code").focus(); return; }
      if (pw.length < 8) { err.textContent = "Das neue Passwort muss mindestens 8 Zeichen lang sein."; $("#recover-password").focus(); return; }
      if (pw !== cf) { err.textContent = "Die Passwörter stimmen nicht überein."; $("#recover-confirm").focus(); return; }
      const notice = $("#recover-notice");
      notice.hidden = false;
      notice.textContent = "Passwort gesetzt. Du kannst dich jetzt wieder anmelden.";
      const btn = $("#recover-submit");
      btn.disabled = true;
      btn.textContent = "Passwort gesetzt";
      $(".auth-lead-inline", $("#auth-recover")) .textContent = "omp-web stores your password as a hash and cannot read it back. Das neue Passwort ist im Click-Dummy nur lokal gesetzt.";
      $("#back-to-login").focus();
    });

    /* Global keyboard */
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (popoverState) { ev.preventDefault(); closePopover(true); return; }
        if (overlayEntry) {
          ev.preventDefault();
          if (overlayEntry.name === "settings") closeSettings();
          else if (overlayEntry.name === "event") closeEventDialog();
          else if (overlayEntry.name === "daysheet") closeDaySheet();
          else if (overlayEntry.name === "task") closeTaskDialog();
          else if (overlayEntry.name === "lightbox") closeLightbox();
          else if (overlayEntry.name === "search") closeQuickSearch();
          return;
        }
        if (!$("#mobile-nav-grid").hidden) { ev.preventDefault(); closeMobileNav(); return; }
        if (document.body.classList.contains("drawer-open")) { ev.preventDefault(); closeDrawer(); return; }
      }
      if (ev.key === "Tab") { trapTab(ev); return; }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        if (state.authView) return;
        openQuickSearch($("#search-trigger"));
      }
    });
    window.addEventListener("resize", () => {
      if (!isMobile()) {
        if (document.body.classList.contains("drawer-open")) closeDrawer({ restore: false });
        if (!$("#mobile-nav-grid").hidden) closeMobileNav({ restore: false });
      }
      syncSidebarInert();
    });
    document.addEventListener("mousedown", (ev) => {
      if (popoverState && overlayEntry) closePopover(false);
      if (ev.target.closest("#settings-nav")) return;
    });
    void reducedMotionFromSystem;
  }
  function toggleSidebar() {
    if (isMobile()) {
      if (document.body.classList.contains("drawer-open")) closeDrawer();
      else openDrawer($("#mobile-sidebar-trigger"));
      return;
    }
    const collapsed = document.body.classList.toggle("sidebar-collapsed");
    const btn = $("#rail-sidebar-toggle");
    const label = collapsed ? "Seitenleiste einblenden" : "Seitenleiste ausblenden";
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.classList.toggle("is-active", collapsed);
    btn.setAttribute("aria-pressed", collapsed ? "true" : "false");
  }

  /* ---------------------------------------------------------------- boot */
  function boot() {
    syncSidebarInert();
    const params = new URLSearchParams(location.search);
    state.theme = params.get("theme") === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    document.body.setAttribute("data-theme", state.theme);
    const view = params.get("view") || "chat";
    bind();
    setTheme(state.theme, { sync: false });

    if (view === "login" || view === "recover") {
      showAuth(view);
      return;
    }
    // Session
    const sessParam = params.get("session");
    if (sessParam && SESSIONS[sessParam]) state.session = sessParam;
    if (params.get("file") && FILES[params.get("file")]) state.file = params.get("file");
    // Kalender-Parameter
    const calParam = params.get("cal");
    if (calParam && ["month", "week", "day"].includes(calParam)) state.calMode = calParam;
    const dateParam = params.get("date");
    if (dateParam && parseYmd(dateParam)) { state.calCursor = parseYmd(dateParam); state.calSheetDate = dateParam; }

    const overlay = params.get("overlay") || "";
    if (overlay === "settings") state.settingsTab = params.get("tab") || "models";
    // Erst View rendern
    setView(view === "newsletters" ? "newsletter" : view, { sync: false });
    // Dann Overlay öffnen
    if (overlay === "settings") {
      state.settingsReturn = null;
      openSettings(state.settingsTab, { returnFocus: $("#main-content") });
      state.overlay = "settings";
      syncUrl();
    } else if (overlay === "day-sheet") {
      if (state.view !== "calendar") setView("calendar", { sync: false });
      openDaySheet(dateParam || TODAY);
    } else if (overlay === "event-dialog") {
      if (state.view !== "calendar") setView("calendar", { sync: false });
      openEventDialog({ date: dateParam || TODAY, returnFocus: $("#cal-new") });
      state.overlay = "event-dialog";
      syncUrl();
    } else if (overlay === "lightbox") {
      openLightbox($("#main-content"));
    } else if (overlay === "nav") {
      if (isMobile()) { openMobileNav($("#mobile-nav-trigger")); }
    } else if (overlay === "drawer") {
      if (isMobile()) { openDrawer($("#mobile-sidebar-trigger")); }
    } else if (overlay === "search") {
      openQuickSearch($("#search-trigger"));
    }
    // Reduced-motion Systemeinstellung nur für Info (CSS regelt alles)
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", (e) => { reducedMotionFromSystem = e.matches; });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
