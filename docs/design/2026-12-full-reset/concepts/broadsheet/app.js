/* Broadsheet — Dense Pro Console click dummy (offline, no dependencies) */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  };

  /* ---------- Icons (16 px, currentColor) ---------- */
  var ICONS = {
    grid: '<rect x="2" y="2" width="5" height="5" rx="1" fill="currentColor" stroke="none"/><rect x="9" y="2" width="5" height="5" rx="1" fill="currentColor" stroke="none"/><rect x="2" y="9" width="5" height="5" rx="1" fill="currentColor" stroke="none"/><rect x="9" y="9" width="5" height="5" rx="1" fill="currentColor" stroke="none"/>',
    chat: '<path d="M2.5 2h11A1.5 1.5 0 0 1 15 3.5v6A1.5 1.5 0 0 1 13.5 11H8.2L4 14v-3H2.5A1.5 1.5 0 0 1 1 9.5v-6A1.5 1.5 0 0 1 2.5 2z" fill="currentColor" stroke="none"/>',
    calendar: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M3 2h1.5v1.5h7V2H13v1.5h.5A1.5 1.5 0 0 1 15 5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 13V5a1.5 1.5 0 0 1 1.5-1.5H3V2zm-1.2 4.5v1.4h12.4V6.5H1.8zm2.4 2.6v1.7h2.2V9.1H4.2zm3.6 0v1.7h2.2V9.1H7.8zm3.6 0v1.7h2.2V9.1h-2.2z"/>',
    tasks: '<rect x="2" y="2" width="5.6" height="5.6" rx="1.2"/><path d="M3.4 4.8l1.2 1.2 2.3-2.6"/><path d="M10 4.2h3.5M10 7h3.5M2.2 11.6h11.6"/>',
    bot: '<rect x="2.8" y="5" width="10.4" height="8" rx="2"/><path d="M8 2v3M5.7 9.2h.01M10.3 9.2h.01M6.2 13l-1 1.4M9.8 13l1 1.4"/>',
    folder: '<path d="M1.5 4A1.5 1.5 0 0 1 3 2.5h3.2l1.6 1.8H13A1.5 1.5 0 0 1 14.5 5.8V12a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12V4z" fill="currentColor" stroke="none"/>',
    terminal: '<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M4.2 6l2.2 2.1-2.2 2.1M8.2 10.4h3.6"/>',
    stats: '<rect x="2" y="8" width="2.6" height="6" rx=".6" fill="currentColor" stroke="none"/><rect x="6.7" y="4" width="2.6" height="10" rx=".6" fill="currentColor" stroke="none"/><rect x="11.4" y="6" width="2.6" height="8" rx=".6" fill="currentColor" stroke="none"/>',
    mail: '<rect x="1.5" y="3" width="13" height="10" rx="1.5"/><path d="M2.2 4.4l5.8 4.2 5.8-4.2"/>',
    bolt: '<path d="M9.4 1.4L2.9 9h4.1l-.8 5.6L13.1 7H8.7l.7-5.6z" fill="currentColor" stroke="none"/>',
    sliders: '<path d="M2 4h12M2 8h12M2 12h12"/><circle cx="5" cy="4" r="1.7" fill="currentColor" stroke="none"/><circle cx="10.6" cy="8" r="1.7" fill="currentColor" stroke="none"/><circle cx="6.6" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    search: '<circle cx="7" cy="7" r="4.4"/><path d="M10.4 10.4L14 14"/>',
    panel: '<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M10 2.5v11"/>',
    sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M12.8 3.2l-1.1 1.1M4.3 11.7l-1.1 1.1"/>',
    moon: '<path d="M13.3 10.3A5.7 5.7 0 0 1 5.7 2.7a5.8 5.8 0 1 0 7.6 7.6z" fill="currentColor" stroke="none"/>',
    close: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>',
    'chev-d': '<path d="M4 6l4 4 4-4"/>',
    'chev-r': '<path d="M6 3.5L10.5 8 6 12.5"/>',
    'chev-l': '<path d="M10 3.5L5.5 8 10 12.5"/>',
    check: '<path d="M3 8.4l3.2 3.2L13 4.6"/>',
    clock: '<circle cx="8" cy="8" r="5.8"/><path d="M8 4.6V8l2.3 1.5"/>',
    branch: '<circle cx="4.5" cy="3.6" r="1.6"/><circle cx="4.5" cy="12.4" r="1.6"/><circle cx="11.5" cy="5.6" r="1.6"/><path d="M4.5 5.2v5.6M11.5 7.2c0 2.5-2.8 2.9-7 3.5"/>',
    plus: '<path d="M8 3v10M3 8h10"/>',
    send: '<path d="M2.4 13.6L14 8 2.4 2.4l2 5.6-2 5.6z"/>',
    play: '<path d="M4.6 2.8L13 8l-8.4 5.2V2.8z" fill="currentColor" stroke="none"/>',
    pencil: '<path d="M2.5 13.5l.6-2.8L10.8 3a1.2 1.2 0 0 1 1.7 0l.5.5a1.2 1.2 0 0 1 0 1.7l-7.7 7.7-2.8.6z"/>',
    trash: '<path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 9h5.8l.6-9"/>',
    lock: '<rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/>',
    user: '<circle cx="8" cy="5" r="2.8"/><path d="M2.5 14c.6-2.8 2.8-4 5.5-4s4.9 1.2 5.5 4"/>',
    logout: '<path d="M6 2.5H3.5A1.5 1.5 0 0 0 2 4v8a1.5 1.5 0 0 0 1.5 1.5H6M10.5 11l3-3-3-3M13.2 8H6"/>',
    refresh: '<path d="M13.5 6A5.8 5.8 0 1 0 14 9.5M13.5 2.5V6H10"/>',
    file: '<path d="M3.5 2h5.3L12.5 5.7V14h-9V2z"/><path d="M8.8 2v3.7h3.7"/>',
    alert: '<path d="M8 2l6 11H2L8 2z"/><path d="M8 6.2V9M8 11h.01"/>',
    dot: '<circle cx="8" cy="8" r="4" fill="currentColor" stroke="none"/>'
  };
  function ic(name) {
    return '<span class="ic">' + svg(name) + '</span>';
  }
  function svg(name) {
    return '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.dot) + '</svg>';
  }

  /* ---------- Data ---------- */
  var STATUS = {
    'aktiv': { label: 'Aktiv', short: 'läuft', chip: 'accent', dot: 'accent' },
    'review': { label: 'Review', short: 'review', chip: 'info', dot: 'info' },
    'prüfen': { label: 'Prüfen', short: 'prüfen', chip: 'info', dot: 'info' },
    'fertig': { label: 'Fertig', short: 'fertig', chip: 'ok', dot: 'success' },
    'geplant': { label: 'Geplant', short: 'geplant', chip: 'neutral', dot: 'muted' },
    'blockiert': { label: 'Blockiert', short: 'blockiert', chip: 'danger', dot: 'danger' }
  };

  var SESSIONS = [
    { id: 248, title: 'Sidebar Split-Pane: Explorer-Overlay mobil', status: 'aktiv', role: 'default', model: 'claude-sonnet-4-5', ctx: 61, tokens: '121,4k', time: '11:34', tags: ['ui', 'mobil'] },
    { id: 247, title: 'Kalender-Wafer: 6-Wochen-Raster', status: 'review', role: 'plan', model: 'gpt-5.2-codex', ctx: 44, tokens: '88,1k', time: '10:12', tags: ['kalender'] },
    { id: 246, title: 'Scheduled-Tasks-Tabelle verdichten', status: 'aktiv', role: 'task', model: 'deepseek-v4', ctx: 72, tokens: '144,0k', time: '09:48', tags: ['ops'] },
    { id: 245, title: 'Tool-Preset-Leiste im Composer', status: 'prüfen', role: 'smol', model: 'claude-sonnet-4-5', ctx: 38, tokens: '76,2k', time: 'Gestern', tags: ['chat'] },
    { id: 244, title: 'Quick-Phrases Import aus Markdown', status: 'fertig', role: 'default', model: 'gpt-5.2-codex', ctx: 29, tokens: '58,4k', time: 'Gestern', tags: ['settings'] },
    { id: 243, title: 'Access-Passwort Rotation dokumentieren', status: 'fertig', role: 'task', model: 'deepseek-v4', ctx: 18, tokens: '36,0k', time: 'Fr', tags: ['security'] },
    { id: 242, title: 'Newsletter KI-Tools: Ausgabe 42', status: 'geplant', role: 'plan', model: 'claude-sonnet-4-5', ctx: 52, tokens: '104,3k', time: 'Fr', tags: ['newsletter'] },
    { id: 241, title: 'Worktree-Cleanup nach Merge', status: 'blockiert', role: 'task', model: 'deepseek-v4', ctx: 24, tokens: '48,6k', time: 'Do', tags: ['git'] }
  ];

  var PROJECTS = [
    { name: 'omp-web', total: 8, sessions: SESSIONS.slice(0, 4) },
    {
      name: 'StarSearch', total: 2, sessions: [
        { id: 112, title: 'Provider-Ranking neu gewichten', status: 'aktiv', role: 'default', model: 'gpt-5.2-codex', time: '11:02', tags: ['ranking'] },
        { id: 111, title: 'Crawl-Fehler 429: Backoff', status: 'fertig', role: 'task', model: 'deepseek-v4', time: 'Gestern', tags: ['crawler'] }
      ]
    },
    {
      name: 'Infra', total: 1, sessions: [
        { id: 87, title: 'Deploy-Check tune.steimercloud.xyz', status: 'fertig', role: 'smol', model: 'claude-sonnet-4-5', time: 'Fr', tags: ['deploy'] }
      ]
    }
  ];

  var DAYS = [
    { key: 'mon', dow: 'Mo', date: '21.12.', dayNum: '21', full: 'Montag, 21.12.2026', shortFull: 'Mo 21.12.' },
    { key: 'tue', dow: 'Di', date: '22.12.', dayNum: '22', full: 'Dienstag, 22.12.2026', shortFull: 'Di 22.12.' },
    { key: 'wed', dow: 'Mi', date: '23.12.', dayNum: '23', full: 'Mittwoch, 23.12.2026', shortFull: 'Mi 23.12.' },
    { key: 'thu', dow: 'Do', date: '24.12.', dayNum: '24', full: 'Donnerstag, 24.12.2026', shortFull: 'Do 24.12.', holiday: 'Feiertag · Heiligabend' },
    { key: 'fri', dow: 'Fr', date: '25.12.', dayNum: '25', full: 'Freitag, 25.12.2026', shortFull: 'Fr 25.12.', holiday: 'Feiertag · 1. Weihnachtstag' }
  ];

  var EVENTS = {
    mon: [
      {
        id: 'standup', start: 9, end: 9.5, title: 'Weekly Standup', kind: 'neutral', tag: 'Team',
        place: 'Jitsi · omp-web', who: 'Team omp-web · 4 Teilnehmer',
        desc: 'Kurzer Wochenstart: Blocker, Prioritäten für Item #114 und Übergaben an die Worker.',
        agenda: ['Rückblick Kalender-Wafer', 'Sidebar Split-Pane mobil', 'Build-Status main']
      },
      {
        id: 'triage', start: 11, end: 12, title: 'Build-Triage omp-web', kind: 'info', tag: 'Ops',
        place: 'Terminal · Worktree main', who: 'ops, qa-validator',
        desc: 'Log des Nightly Build prüfen, fehlgeschlagene Tests triagieren und eine Fix-Sitzung anlegen.',
        agenda: ['Log /tmp/omp-build.log sichten', 'Test 24/24 Sidebar verifizieren', 'Nightly Build wieder aktivieren']
      },
      {
        id: 'review', start: 14, end: 15, title: 'Design-Review omp-web', kind: 'accent', tag: 'Design',
        place: 'Meetingraum 2 · Jitsi', who: 'Owner, Lead, Konzept-Worker',
        desc: 'Vergleich der Konzeptrichtungen für das UI-Redesign (Broadsheet, Editorial Paper, Command-first, Spatial Glass, Bento, Timeline).',
        agenda: ['Leitbild & These je Richtung', 'Kontrast- und Dichte-Messwerte', 'Entscheidung Shortlist für Item #114']
      }
    ],
    tue: [
      {
        id: 'wafer', start: 10, end: 11, title: 'Kalender-Wafer Abstimmung', kind: 'info', tag: 'UI',
        place: 'Jitsi · omp-web', who: 'Lead, Konzept Kalender',
        desc: '6-Wochen-Raster gegen Wochen-Ansicht abwägen, Scrollverhalten auf 390 px und Feiertags-Spalten klären.',
        agenda: ['Rasterbreite 6 vs. 7 Spalten', 'Mobile Tages-Feed', 'Leerraum & Feiertage']
      },
      {
        id: 'newsletter-red', start: 15, end: 16, title: 'Newsletter KI-Tools Redaktion', kind: 'accent', tag: 'Newsletter',
        place: 'Newsroom · Raum 1', who: 'ada, Redaktion',
        desc: 'Ausgabe 42 finalisieren: Top-Meldungen, Quellenprüfung und Versandplan für Montag 08:00.',
        agenda: ['Cluster prüfen', 'Faktencheck-Abweichungen', 'Betreffzeile & Versandliste']
      }
    ],
    wed: [
      {
        id: 'oneone', start: 10, end: 10.75, title: '1:1 mit Lead', kind: 'neutral', tag: 'Team',
        place: 'Jitsi · 2 Personen', who: 'Owner, Lead',
        desc: 'Wochenstand, Prioritäten nach dem Redesign-Review und Ausblick auf die nächste Iteration.',
        agenda: ['Arbeitsstand Item #114', 'Risiken Mobile-Dichte', 'Nächste Schritte']
      },
      {
        id: 'sprint', start: 14, end: 15.5, title: 'Sprint-Planung', kind: 'accent', tag: 'Planung',
        place: 'Meetingraum 2 · Jitsi', who: 'Team omp-web · 6 Teilnehmer',
        desc: 'Sprint 24 planen: Design-Umsetzung Broadsheet, Kalender-Feinschliff, Scheduled-Tasks-Tabelle und Settings-Panes.',
        agenda: ['Kapazität & Feiertage', 'Schnitt Designsystem und Komponenten', 'Definition of Done & Gates']
      }
    ],
    thu: [],
    fri: []
  };
  var ALL_EVENTS = [];
  DAYS.forEach(function (d) {
    (EVENTS[d.key] || []).forEach(function (ev) { ev.dayKey = d.key; ALL_EVENTS.push(ev); });
  });

  var TASKS = [
    { id: 'newsletter', name: 'Newsletter KI-Tools · Mo 08:00', cron: '0 8 * * 1', schedule: 'Mo 08:00', last: 'Mo 21.12. 08:02 · ok · 42,1 s', next: 'Mo 28.12. 08:00', active: true, model: 'claude-sonnet-4-5', role: 'plan', cmd: 'bun scripts/newsletter.ts --send', desc: 'Sammelt KI-Tool-Releases der letzten 7 Tage, prüft Quellen und versendet die Ausgabe an 148 Abonnenten.' },
    { id: 'calsync', name: 'Kalender-Sync · täglich 06:00', cron: '0 6 * * *', schedule: 'täglich 06:00', last: 'Mo 21.12. 06:00 · ok · 3,8 s', next: 'Di 22.12. 06:00', active: true, model: 'deepseek-v4', role: 'task', cmd: 'orca calendar sync --source weekly.ics', desc: 'Spiegelt Termine aus dem Team-Kalender in den omp-web Kalender und meldet Konflikte.' },
    { id: 'audit', name: 'Dependency-Audit · Fr 17:30', cron: '30 17 * * 5', schedule: 'Fr 17:30', last: 'Fr 18.12. 17:30 · 2 Updates', next: 'Fr 25.12. 17:30', active: true, model: 'gpt-5.2-codex', role: 'task', cmd: 'bun audit --json', desc: 'Prüft package.json auf veraltete Abhängigkeiten und öffnet bei Major-Updates eine Sitzung.' },
    { id: 'nightly', name: 'Nightly Build · täglich 02:00', cron: '0 2 * * *', schedule: 'täglich 02:00', last: 'Mo 21.12. 02:04 · ok · 18,4 s', next: 'Di 22.12. 02:00', active: false, model: 'claude-sonnet-4-5', role: 'smol', cmd: 'bun run build', desc: 'Baut omp-web im Produktionsmodus und schreibt das Ergebnis nach /tmp/omp-build.log.' },
    { id: 'cleanup', name: 'Session-Cleanup · So 03:00', cron: '0 3 * * 0', schedule: 'So 03:00', last: 'So 20.12. 03:00 · 6 entfernt', next: 'So 27.12. 03:00', active: true, model: 'deepseek-v4', role: 'task', cmd: 'omp sessions prune --older-than 30d', desc: 'Entfernt abgeschlossene Sitzungen älter als 30 Tage aus dem lokalen Speicher.' }
  ];

  var TODAY_ITEMS = [
    { title: 'Sidebar-Overlay 390 px testen', time: '11:15', done: false },
    { title: 'Build-Log prüfen', time: '11:38', done: true },
    { title: 'Design-Review vorbereiten', time: '13:30', done: false }
  ];

  var UPCOMING = [
    { id: 'review', when: 'Heute 14:00', today: true },
    { id: 'wafer', when: 'Di 10:00' },
    { id: 'newsletter-red', when: 'Di 15:00' },
    { id: 'oneone', when: 'Mi 10:00' },
    { id: 'sprint', when: 'Mi 14:00' }
  ];

  var ROLES = [
    { name: 'default', model: 'claude-sonnet-4-5', think: true, max: '16 000' },
    { name: 'smol', model: 'gpt-5.2-codex', think: false, max: '4 000' },
    { name: 'plan', model: 'claude-sonnet-4-5', think: true, max: '32 000' },
    { name: 'task', model: 'deepseek-v4', think: true, max: '12 000' }
  ];
  var MODELS = ['claude-sonnet-4-5', 'gpt-5.2-codex', 'deepseek-v4', 'claude-haiku-4-5'];

  var PHRASES = [
    { k: '/fix', p: 'Finde die Ursache und behebe sie mit einem Test.', role: 'default' },
    { k: '/review', p: 'Prüfe den Diff auf Korrektheit, Lesbarkeit und Risiken.', role: 'plan' },
    { k: '/test', p: 'Führe nur die betroffenen Tests aus und fasse das Ergebnis zusammen.', role: 'task' },
    { k: '/ship', p: 'Prüfe alle Gates und committe die Änderung mit sprechender Nachricht.', role: 'default' },
    { k: '/news', p: 'Recherchiere die wichtigsten KI-Tool-Releases der letzten 24 Stunden.', role: 'plan' }
  ];

  var PROVIDERS = [
    { name: 'Anthropic', key: 'sk-ant-····4f2a · Messages API' },
    { name: 'OpenAI', key: 'sk-proj-····9c1e · Responses API' },
    { name: 'DeepSeek', key: 'sk-····7b30 · Chat Completions' }
  ];

  var ACCOUNTS = [
    { name: 'GitHub', detail: '@steimerbyte · Repo steimerbyte/omp-web', connected: true },
    { name: 'Cloudflare', detail: 'steimercloud.xyz · DNS + Tunnel', connected: true },
    { name: 'Anthropic Console', detail: 'API-Key sk-ant-····4f2a', connected: true },
    { name: 'OpenAI Platform', detail: 'API-Key sk-proj-····9c1e', connected: true },
    { name: 'MiniMax', detail: 'Kein API-Key hinterlegt', connected: false }
  ];

  var SKILLS = [
    { name: 'functional-design', desc: 'Designregeln, Tokens und Kontrastprüfung', scope: 'Projekt', on: true },
    { name: 'steimercloud-url-deploy', desc: 'DNS-, NPM- und Deploy-Verifikation', scope: 'Global', on: true },
    { name: 'ki-news-aggregator', desc: 'Newsletter-Recherche und Clusterung', scope: 'Projekt', on: true },
    { name: 'news-research-v001', desc: 'Quellenprüfung mit Web-Suche', scope: 'Global', on: false }
  ];

  var PLUGINS = [
    { name: 'github', ver: '2.4.1', desc: 'Issues, Pull Requests, Actions', on: true },
    { name: 'cloudflare', ver: '1.8.0', desc: 'DNS-Records und Tunnels', on: true },
    { name: 'minimax', ver: '3.2.0', desc: 'Bild-, Video- und Audio-Generierung', on: true },
    { name: 'browser-relay', ver: '0.9.4', desc: 'Chrome-Tabs über CDP steuern', on: false }
  ];

  var ATTEMPTS = [
    { when: '21.12. 08:12', who: 'Firefox 162 · 192.168.179.12', res: 'Erfolgreich', ok: true },
    { when: '20.12. 22:41', who: 'Chromium 157 · 192.168.179.40', res: 'Erfolgreich', ok: true },
    { when: '19.12. 03:12', who: 'Unbekannt · 91.198.174.22', res: 'Blockiert', ok: false }
  ];

  var THEME_UI = {
    dark: { name: 'Slate', full: 'Slate (Dunkel)', ct: '14,55:1', ca: '6,11:1', cm: '7,05:1', cs: '8,48:1' },
    light: { name: 'Newsprint', full: 'Newsprint (Hell)', ct: '15,76:1', ca: '4,53:1', cm: '6,61:1', cs: '6,22:1' }
  };

  var CYCLES = {
    model: ['claude-sonnet-4-5', 'gpt-5.2-codex', 'deepseek-v4'],
    role: ['default', 'smol', 'plan', 'task'],
    tools: ['Workspace', 'Nur Lesen', 'Freigabe']
  };
  var cycleIdx = { model: 0, role: 0, tools: 0 };
  var state = { day: 'mon', themeAuto: false };
  var railLastFocus = null;
  var overlayLastFocus = null;
  var overlayTimer = null;

  /* ---------- Helpers ---------- */
  function hm(h) {
    var total = Math.round(h * 60);
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
  function fmtRange(ev) { return hm(ev.start) + '–' + hm(ev.end); }
  function eventsFor(key) { return EVENTS[key] || []; }
  function findEvent(id) {
    for (var i = 0; i < ALL_EVENTS.length; i++) if (ALL_EVENTS[i].id === id) return ALL_EVENTS[i];
    return null;
  }
  function findTask(id) {
    for (var i = 0; i < TASKS.length; i++) if (TASKS[i].id === id) return TASKS[i];
    return null;
  }
  function dayByKey(key) {
    for (var i = 0; i < DAYS.length; i++) if (DAYS[i].key === key) return DAYS[i];
    return DAYS[0];
  }
  function dayLabelFor(key) { return dayByKey(key).shortFull; }
  function hoursLabel(evs) {
    var sum = 0;
    evs.forEach(function (e) { sum += e.end - e.start; });
    var s = sum.toFixed(2).replace('.', ',') + ' h';
    return evs.length ? s : '';
  }

  /* ---------- Icons init ---------- */
  function initIcons() {
    $$('[data-ic]').forEach(function (el) {
      if (!el.querySelector('svg')) el.innerHTML = svg(el.dataset.ic);
    });
  }

  /* ---------- Sidebar ---------- */
  function sessHtml(s) {
    var m = STATUS[s.status];
    var on = s.id === 248;
    return '<button class="sess' + (on ? ' active' : '') + '" data-go="chat" title="' + esc(s.title) + '"' + (on ? ' aria-current="true"' : '') + '>' +
      '<span class="sess-title">' + esc(s.title) + '</span>' +
      '<span class="sess-meta"><span class="dot c-' + m.dot + '"></span><span>' + m.short + '</span><span>' + esc(s.time) + '</span><span class="s-tag">#' + esc(s.tags[0] || '') + '</span></span>' +
      '</button>';
  }
  function renderProjects() {
    $('#projectTree').innerHTML = PROJECTS.map(function (p) {
      return '<div class="proj" data-proj>' +
        '<button class="proj-head" data-proj-toggle aria-expanded="true" aria-label="Projekt ' + esc(p.name) + ' ein- oder ausklappen">' +
        ic('folder') + '<span>' + esc(p.name) + '</span><span class="proj-count mono">' + p.total + '</span><span class="ic ph-chev">' + svg('chev-d') + '</span>' +
        '</button><div class="proj-body">' + p.sessions.map(sessHtml).join('') + '</div></div>';
    }).join('');
  }

  /* ---------- Rail: chat ---------- */
  function upcomingHtml() {
    return UPCOMING.map(function (u) {
      var ev = findEvent(u.id);
      if (!ev) return '';
      return '<button class="rail-appt' + (u.today ? ' today' : '') + '" data-event="' + ev.id + '">' +
        '<span class="ra-time mono">' + esc(u.when) + '</span>' +
        '<span class="ra-body"><span class="ra-title">' + esc(ev.title) + '</span><span class="ra-meta">' + esc(ev.place) + '</span></span></button>';
    }).join('');
  }
  function renderRailChat() {
    $('#railChat').innerHTML =
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Sitzung</h2><span class="chip accent"><span class="dot"></span>Aktiv</span></div>' +
        '<dl class="kv">' +
          '<dt>Projekt</dt><dd>omp-web</dd>' +
          '<dt>Branch</dt><dd class="mono">main · 3 geändert</dd>' +
          '<dt>Worktree</dt><dd class="mono">omp-web-steimerbyte</dd>' +
          '<dt>Rolle</dt><dd class="mono" id="railRoleVal">default</dd>' +
          '<dt>Modell</dt><dd class="mono" id="railModelVal">claude-sonnet-4-5</dd>' +
          '<dt>Läuft seit</dt><dd class="mono num">00:50:12</dd>' +
          '<dt>Kontext</dt><dd><div class="kv-meter"><span class="meter"><i style="width:61%"></i></span><span class="mono">61 %</span></div><div class="kv-sub mono">121,4k / 200k Tokens</div></dd>' +
          '<dt>Kosten</dt><dd class="mono num">$0.84</dd>' +
        '</dl>' +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Subagenten</h2><span class="mono">2</span></div>' +
        '<div class="sub-row running"><span class="sub-ic">' + svg('bot') + '</span><div class="sub-body"><div class="sub-title">task · Kalender-Wafer 390 px</div><div class="sub-meta">läuft · 01:12 · deepseek-v4</div><span class="meter info"><i style="width:62%"></i></span></div></div>' +
        '<div class="sub-row"><span class="sub-ic c-success">' + svg('check') + '</span><div class="sub-body"><div class="sub-title">scout · Tool-Preset-Leiste</div><div class="sub-meta">fertig · 0:41 · 12 Funde</div></div></div>' +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Geänderte Dateien</h2><span class="mono">3</span></div>' +
        '<div class="file-row"><span class="f-badge m">M</span><span class="f-path">components/sidebar/ProjectExplorer.tsx</span><span class="f-stat"><b>+38</b> <i>-12</i></span></div>' +
        '<div class="file-row"><span class="f-badge m">M</span><span class="f-path">components/chat/SplitPane.tsx</span><span class="f-stat"><b>+6</b> <i>-4</i></span></div>' +
        '<div class="file-row"><span class="f-badge a">A</span><span class="f-path">app/globals.css</span><span class="f-stat"><b>+1</b> <i>-0</i></span></div>' +
        '<div class="rail-foot"><span>45 + / 16 -</span><span>nicht committet</span></div>' +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Nächste Termine</h2><span class="mono">5</span></div>' +
        upcomingHtml() +
      '</section>';
  }

  /* ---------- Rail: nav ---------- */
  function renderRailNav() {
    var branches = [
      ['main', 'aktiv · 3 geändert', 'warn'],
      ['feat/explorer-overlay', 'sauber', 'ok'],
      ['fix/calendar-wafer', '2 geändert', 'warn'],
      ['chore/broadsheet-docs', 'sauber', 'ok']
    ];
    var bots = [
      ['ada', 'Master · Koordination', 'online', 'on'],
      ['ops', 'Toolchain & Build', 'läuft', 'run'],
      ['qa-validator', 'Checks & Gates', 'idle', ''],
      ['review', 'Code-Review', 'idle', '']
    ];
    $('#railNav').innerHTML =
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Projekt</h2><span class="chip info">omp-web</span></div>' +
        '<dl class="kv">' +
          '<dt>Stack</dt><dd>Next.js 16 · React 19</dd>' +
          '<dt>Styling</dt><dd>Tailwind 4.1 · Radix</dd>' +
          '<dt>Paketmanager</dt><dd class="mono">Bun 1.3</dd>' +
          '<dt>Tests</dt><dd><span class="c-success">128 grün</span> · 0 rot</dd>' +
          '<dt>Build main</dt><dd><span class="c-success">grün</span> · <span class="mono">18,4 s</span></dd>' +
          '<dt>Branch</dt><dd class="mono">main · 3 geändert</dd>' +
          '<dt>Letzter Commit</dt><dd class="mono">b8393f4 · 10:18</dd>' +
        '</dl>' +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Worktrees</h2><span class="mono">4</span></div>' +
        branches.map(function (b) {
          return '<div class="rail-branch">' + ic('branch') + '<span class="rb-name">' + b[0] + '</span><span class="rb-stat ' + (b[2] === 'ok' ? 'ok' : 'warn') + '">' + b[1] + '</span></div>';
        }).join('') +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Bots</h2><span class="mono">4</span></div>' +
        bots.map(function (b) {
          var dotCls = b[3] === 'on' ? 'success' : b[3] === 'run' ? 'info' : 'muted';
          return '<div class="rail-bot"><span class="dot c-' + dotCls + '"></span><span class="rb-name">' + b[0] + '</span><span class="rb-role">' + b[1] + '</span><span class="rb-state ' + b[3] + '">' + b[2] + '</span></div>';
        }).join('') +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Skills &amp; Plugins</h2><span class="mono">17</span></div>' +
        '<div class="pack-row"><span class="label">Skills</span><span class="mono">12 aktiv</span></div>' +
        ['functional-design', 'steimercloud-url-deploy', 'ki-news-aggregator', 'news-research-v001'].map(function (s) {
          return '<div class="pack-row">' + ic('bolt') + '<span>' + s + '</span></div>';
        }).join('') +
        '<div class="pack-row" style="margin-top:5px"><span class="label">Plugins</span><span class="mono">5 aktiv</span></div>' +
        [['github', '2.4.1'], ['cloudflare', '1.8.0'], ['minimax', '3.2.0'], ['browser-relay', '0.9.4']].map(function (p) {
          return '<div class="pack-row">' + ic('grid') + '<span>' + p[0] + '</span><span class="mono">' + p[1] + '</span></div>';
        }).join('') +
      '</section>';
  }

  /* ---------- Nav view ---------- */
  function renderSessionTable() {
    $('#sessionTbody').innerHTML = SESSIONS.map(function (s) {
      var m = STATUS[s.status];
      return '<tr>' +
        '<td class="mono muted">#' + s.id + '</td>' +
        '<td><span class="t-title" title="' + esc(s.title) + '">' + esc(s.title) + '</span></td>' +
        '<td><span class="chip ' + m.chip + '">' + m.label + '</span></td>' +
        '<td>' + s.role + '</td>' +
        '<td class="mono" style="font-size:10.5px">' + s.model + '</td>' +
        '<td><span class="cell-meter"><span class="meter"><i style="width:' + s.ctx + '%"></i></span><span class="mono">' + s.ctx + '%</span></span></td>' +
        '<td class="num mono hide-md">' + s.tokens + '</td>' +
        '<td class="col-time">' + s.time + '</td>' +
        '<td class="col-tags hide-md">' + s.tags.map(function (t) { return '#' + t; }).join(' ') + '</td>' +
        '</tr>';
    }).join('');

    $('#sessionFeed').innerHTML = SESSIONS.slice(0, 4).map(function (s) {
      var m = STATUS[s.status];
      return '<div class="m-card"><div class="m-card-top"><span class="m-card-title">#' + s.id + ' ' + esc(s.title) + '</span><span class="chip ' + m.chip + '">' + m.label + '</span></div>' +
        '<div class="m-card-meta"><span>' + s.role + '</span><span>' + s.model + '</span><span>Kontext ' + s.ctx + '%</span><span>' + s.time + '</span><span>' + s.tags.map(function (t) { return '#' + t; }).join(' ') + '</span></div></div>';
    }).join('');
  }

  function taskRowsHtml() {
    return TASKS.map(function (t) {
      return '<tr>' +
        '<td><button class="switch" role="switch" aria-checked="' + t.active + '" data-task-toggle="' + t.id + '" aria-label="' + esc(t.name) + ' aktivieren"><span class="track"><i></i></span></button></td>' +
        '<td><button class="task-link" data-task-open="' + t.id + '">' + esc(t.name) + '</button><span class="t-sub">' + esc(t.cmd) + '</span></td>' +
        '<td class="mono muted" style="font-size:10px">' + esc(t.cron) + '</td>' +
        '<td class="mono muted hide-md" style="font-size:9.5px">' + esc(t.last) + '</td>' +
        '<td class="mono" style="font-size:9.5px" data-task-next="' + t.id + '">' + esc(t.next) + '</td>' +
        '<td><span class="chip ' + (t.active ? 'ok' : 'neutral') + '" data-task-status="' + t.id + '">' + (t.active ? 'Aktiv' : 'Pausiert') + '</span></td>' +
        '</tr>';
    }).join('');
  }
  function renderTaskTable() {
    $('#taskTbody').innerHTML = taskRowsHtml();
  }
  function renderTaskFeed() {
    $('#taskFeed').innerHTML = TASKS.map(function (t) {
      return '<div class="m-task">' +
        '<button class="switch" role="switch" aria-checked="' + t.active + '" data-task-toggle="' + t.id + '" aria-label="' + esc(t.name) + ' aktivieren"><span class="track"><i></i></span></button>' +
        '<button class="task-link" data-task-open="' + t.id + '"><span class="tl-name">' + esc(t.name) + '</span><span class="tl-meta mono" data-task-next="' + t.id + '">' + esc(t.cron) + ' · ' + (t.active ? ('nächster Lauf ' + t.next) : 'pausiert') + '</span></button>' +
        '<span class="chip ' + (t.active ? 'ok' : 'neutral') + '" data-task-status="' + t.id + '">' + (t.active ? 'Aktiv' : 'Pausiert') + '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------- Calendar ---------- */
  function renderCalendarHead() {
    $('#calHead').innerHTML = '<div class="cal-corner">CET</div>' + DAYS.map(function (d) {
      var n = eventsFor(d.key).length;
      var sub = d.holiday ? 'Feiertag' : (n + (n === 1 ? ' Termin' : ' Termine'));
      return '<button class="day-head' + (state.day === d.key ? ' active' : '') + '" data-day="' + d.key + '" aria-pressed="' + (state.day === d.key) + '">' +
        '<span class="dh-dow">' + d.dow + '</span><span class="dh-date">' + d.date + '</span><span class="dh-sub">' + sub + '</span></button>';
    }).join('');
  }
  function renderCalendarBody() {
    var html = '<div class="times">';
    for (var h = 8; h < 18; h++) html += '<div class="tlabel">' + String(h).padStart(2, '0') + ':00</div>';
    html += '</div>';
    DAYS.forEach(function (d) {
      var evs = eventsFor(d.key);
      html += '<div class="day-col' + (d.holiday ? ' holiday' : '') + (state.day === d.key ? ' sel' : '') + '">';
      for (var s = 0; s < 10; s++) html += '<div class="slot"></div>';
      evs.forEach(function (ev) {
        var top = ((ev.start - 8) / 10) * 100;
        var dur = (ev.end - ev.start) / 10 * 100;
        var short = (ev.end - ev.start) <= 0.5;
        html += '<button class="ev ev-' + ev.kind + (short ? ' short' : '') + '" data-event="' + ev.id + '" style="top:calc(' + top + '% + 2px);height:calc(' + dur + '% - 4px)" title="' + esc(ev.title) + ' · ' + fmtRange(ev) + '">' +
          '<span class="ev-time">' + fmtRange(ev) + '</span>' +
          '<span class="ev-title">' + esc(ev.title) + '</span>' +
          (short ? '' : '<span class="ev-meta">' + esc(ev.place) + '</span>') +
          '</button>';
      });
      if (d.key === 'mon') {
        var nowTop = ((11 + 42 / 60 - 8) / 10) * 100;
        html += '<div class="now-line" style="top:' + nowTop + '%"><span class="now-flag">11:42</span></div>';
      }
      html += '</div>';
    });
    $('#calBody').innerHTML = html;
  }
  function renderCalendar() {
    renderCalendarHead();
    renderCalendarBody();
  }
  function renderCalendarMobile() {
    var d = dayByKey(state.day);
    var evs = eventsFor(state.day);
    var html = '<div class="mcal-days">' + DAYS.map(function (x) {
      return '<button class="day-chip' + (x.key === state.day ? ' active' : '') + '" data-day="' + x.key + '" aria-pressed="' + (x.key === state.day) + '">' +
        '<span class="dc-dow">' + x.dow + '</span><span class="dc-num">' + x.dayNum + '</span><span class="dc-dot"></span></button>';
    }).join('') + '</div>';
    html += '<div class="mcal-scroll">';
    html += '<div class="mcal-head"><div><h2>' + d.full + '</h2><div class="mono muted">' +
      (d.holiday ? d.holiday : evs.length + (evs.length === 1 ? ' Termin' : ' Termine') + ' · ' + hoursLabel(evs) + ' belegt') +
      '</div></div>' + (d.key === 'mon' ? '<span class="now-pill mono">JETZT 11:42</span>' : '') + '</div>';
    if (evs.length) {
      html += evs.map(function (ev) {
        return '<button class="agenda-ev ev-' + ev.kind + '" data-event="' + ev.id + '">' +
          '<span class="ae-time mono">' + fmtRange(ev) + '</span>' +
          '<span class="ae-body"><span class="ae-title">' + esc(ev.title) + '</span><span class="ae-meta">' + esc(ev.place) + ' · ' + esc(ev.tag) + '</span></span>' +
          '<span class="ic">' + svg('chev-r') + '</span></button>';
      }).join('');
    } else {
      html += '<div class="mcal-empty"><span class="label">' + (d.holiday || 'Keine Termine') + '</span><p>Keine Termine geplant. Scheduled Tasks laufen nach Cron weiter.</p></div>';
    }
    html += '<div class="m-sec-head"><span class="label">Aufgaben heute</span><span class="mono muted">2 offen · 1 erledigt</span></div>';
    html += '<div class="m-today">' + TODAY_ITEMS.map(function (t) {
      return '<div class="mt-row">' + ic(t.done ? 'check' : 'clock', t.done ? 'c-success' : 'c-muted') +
        '<span class="mt-title' + (t.done ? ' done' : '') + '">' + esc(t.title) + '</span><span class="mono">' + t.time + '</span></div>';
    }).join('') + '</div>';
    html += '<div class="m-sec-head"><span class="label">Geplante Läufe</span><span class="mono muted">' + TASKS.filter(function (t) { return t.active; }).length + ' aktiv · ' + TASKS.length + ' Jobs</span></div>';
    html += '<div class="m-tasks">' + TASKS.map(function (t) {
      return '<div class="m-task">' +
        '<button class="switch" role="switch" aria-checked="' + t.active + '" data-task-toggle="' + t.id + '" aria-label="' + esc(t.name) + ' aktivieren"><span class="track"><i></i></span></button>' +
        '<button class="task-link" data-task-open="' + t.id + '"><span class="tl-name">' + esc(t.name) + '</span><span class="tl-meta mono" data-task-next="' + t.id + '">' + esc(t.cron) + ' · ' + (t.active ? ('nächster Lauf ' + t.next) : 'pausiert') + '</span></button>' +
        '<span class="chip ' + (t.active ? 'ok' : 'neutral') + '" data-task-status="' + t.id + '">' + (t.active ? 'Aktiv' : 'Pausiert') + '</span></div>';
    }).join('') + '</div>';
    html += '</div>';
    $('#calMobile').innerHTML = html;
  }
  function renderCalTasks() {
    $('#todayTasks').innerHTML = TODAY_ITEMS.map(function (t) {
      return '<div class="tt-row">' + ic(t.done ? 'check' : 'clock', t.done ? 'c-success' : 'c-muted') +
        '<span class="tt-title' + (t.done ? ' done' : '') + '">' + esc(t.title) + '</span><span class="mono">' + t.time + '</span></div>';
    }).join('');
    $('#cronTasks').innerHTML = TASKS.map(function (t) {
      return '<div class="cron-row">' +
        '<button class="switch" role="switch" aria-checked="' + t.active + '" data-task-toggle="' + t.id + '" aria-label="' + esc(t.name) + ' aktivieren"><span class="track"><i></i></span></button>' +
        '<div class="cron-body"><button class="task-link" data-task-open="' + t.id + '">' + esc(t.name) + '</button>' +
        '<div class="cron-meta mono"><span class="muted">' + esc(t.cron) + '</span><span class="' + (t.active ? 'c-info' : 'muted') + '" data-task-next="' + t.id + '">' + (t.active ? ('nächster Lauf ' + esc(t.next)) : 'pausiert') + '</span></div></div></div>';
    }).join('');
  }
  function renderRailCalendar() {
    var d = dayByKey(state.day);
    var evs = eventsFor(state.day);
    var el = $('#railCalendar');
    var agenda = evs.length
      ? evs.map(function (ev) {
          return '<button class="rail-appt" data-event="' + ev.id + '">' +
            '<span class="ra-time mono">' + fmtRange(ev) + '</span>' +
            '<span class="ra-body"><span class="ra-title">' + esc(ev.title) + '</span><span class="ra-meta">' + esc(ev.tag) + ' · ' + esc(ev.place) + '</span></span></button>';
        }).join('')
      : '<div class="rail-empty">' + esc(d.holiday || 'Keine Termine') + ' – keine Einträge.</div>';
    el.innerHTML =
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Tagesübersicht</h2><span class="mono">' + d.shortFull + '</span></div>' +
        '<h3 class="rail-day-title">' + d.full + '</h3>' + agenda +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Aufgaben heute</h2><span class="mono">2 offen · 1 erledigt</span></div>' +
        '<div class="rail-todo">' + TODAY_ITEMS.map(function (t) {
          return '<div class="tt-row">' + ic(t.done ? 'check' : 'clock', t.done ? 'c-success' : 'c-muted') +
            '<span class="tt-title' + (t.done ? ' done' : '') + '">' + esc(t.title) + '</span><span class="mono">' + t.time + '</span></div>';
        }).join('') + '</div>' +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Woche 52</h2><span class="mono">Mo–Fr</span></div>' +
        '<dl class="kv kv-compact">' +
          '<dt>Termine</dt><dd class="mono">7</dd>' +
          '<dt>Belegt</dt><dd class="mono">6,75 h</dd>' +
          '<dt>Freie Blöcke</dt><dd class="mono">4</dd>' +
          '<dt>Nächster Lauf</dt><dd class="mono">Di 22.12. 06:00</dd>' +
        '</dl>' +
      '</section>' +
      '<section class="rsec">' +
        '<div class="rsec-head"><h2 class="label">Nächste Termine</h2><span class="mono">5</span></div>' + upcomingHtml() +
      '</section>';
  }
  function setDay(key) {
    if (state.day === key) return;
    state.day = key;
    renderCalendar();
    renderCalendarMobile();
    renderRailCalendar();
  }

  /* ---------- Settings ---------- */
  function renderRoles() {
    $('#roleTbody').innerHTML = ROLES.map(function (r) {
      return '<tr>' +
        '<td><span class="mono role-name">' + r.name + '</span></td>' +
        '<td><select class="select" aria-label="Modell für Rolle ' + r.name + '" data-role-model="' + r.name + '">' +
          MODELS.map(function (m) { return '<option' + (m === r.model ? ' selected' : '') + '>' + m + '</option>'; }).join('') +
        '</select></td>' +
        '<td><button class="switch" role="switch" aria-checked="' + r.think + '" aria-label="Thinking für Rolle ' + r.name + '" data-role-think="' + r.name + '"><span class="track"><i></i></span></button></td>' +
        '<td class="num mono">' + r.max + '</td>' +
        '<td><span class="chip ok">Aktiv</span></td>' +
        '</tr>';
    }).join('');
  }
  function phraseHtml(p) {
    return '<div class="phrase-row" data-phrase>' +
      '<span class="mono phrase-key">' + esc(p.k) + '</span>' +
      '<span class="phrase-text">' + esc(p.p) + '</span>' +
      '<span class="mono phrase-role">' + esc(p.role) + '</span>' +
      '<button class="icon-btn" data-del-phrase aria-label="Phrase ' + esc(p.k) + ' entfernen"><span class="ic">' + svg('trash') + '</span></button>' +
      '</div>';
  }
  function renderPhrases() {
    $('#phraseList').innerHTML = PHRASES.map(phraseHtml).join('');
  }
  function renderProviders() {
    $('#providerList').innerHTML = PROVIDERS.map(function (p) {
      return '<div class="rrow"><div class="rr-main"><div class="rr-name">' + esc(p.name) + '</div><div class="rr-sub">' + esc(p.key) + '</div></div>' +
        '<div class="rr-actions"><span class="chip ok"><span class="dot"></span>Verbunden</span></div></div>';
    }).join('');
  }
  function renderAccounts() {
    $('#accountList').innerHTML = ACCOUNTS.map(function (a, i) {
      return '<div class="rrow"><div class="rr-main"><div class="rr-name">' + esc(a.name) + '</div><div class="rr-sub">' + esc(a.detail) + '</div></div>' +
        '<div class="rr-actions"><span class="chip ' + (a.connected ? 'ok' : 'neutral') + '">' + (a.connected ? 'Verbunden' : 'Getrennt') + '</span>' +
        '<button class="btn btn-sm" data-acct-toggle="' + i + '">' + (a.connected ? 'Trennen' : 'Verbinden') + '</button></div></div>';
    }).join('');
  }
  function renderSkills() {
    $('#skillList').innerHTML = SKILLS.map(function (s) {
      return '<div class="rrow"><div class="rr-main"><div class="rr-name">' + esc(s.name) + '</div><div class="rr-sub">' + esc(s.desc) + '</div></div>' +
        '<div class="rr-actions"><span class="chip neutral">' + esc(s.scope) + '</span>' +
        '<button class="switch" role="switch" aria-checked="' + s.on + '" aria-label="' + esc(s.name) + ' aktivieren"><span class="track"><i></i></span></button></div></div>';
    }).join('');
  }
  function renderPlugins() {
    $('#pluginList').innerHTML = PLUGINS.map(function (p) {
      return '<div class="rrow"><div class="rr-main"><div class="rr-name">' + esc(p.name) + ' <span class="rr-ver">v' + esc(p.ver) + '</span></div><div class="rr-sub">' + esc(p.desc) + '</div></div>' +
        '<div class="rr-actions"><span class="chip ' + (p.on ? 'ok' : 'neutral') + '">' + (p.on ? 'Aktiv' : 'Pausiert') + '</span>' +
        '<button class="switch" role="switch" aria-checked="' + p.on + '" aria-label="' + esc(p.name) + ' aktivieren"><span class="track"><i></i></span></button></div></div>';
    }).join('');
  }
  function renderAttempts() {
    $('#attemptList').innerHTML = ATTEMPTS.map(function (a) {
      return '<div class="login-row-item"><span class="mono">' + a.when + '</span><span>' + esc(a.who) + '</span><span class="chip ' + (a.ok ? 'ok' : 'danger') + '">' + a.res + '</span></div>';
    }).join('');
  }

  /* ---------- Theme ---------- */
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    var info = THEME_UI[t];
    $('#themeLabel').textContent = info.name;
    $('#themeToggle').setAttribute('aria-label', 'Theme wechseln, aktuell ' + info.full);
    $('#sideTheme').textContent = info.name;
    $('#railTheme').textContent = info.full;
    $('#railContraText').textContent = info.ct;
    $('#railContraAccent').textContent = info.ca;
    $('#railContraMuted').textContent = info.cm;
    $('#railContraSoft').textContent = info.cs;
    $$('[data-theme-set]').forEach(function (b) {
      var v = b.dataset.themeSet;
      var on = v === 'system' ? state.themeAuto : (!state.themeAuto && v === t);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setTheme(t) {
    state.themeAuto = false;
    applyTheme(t === 'light' ? 'light' : 'dark');
  }

  /* ---------- Screen ---------- */
  var SCREEN_META = {
    chat: { label: 'Chat', crumb: 'Sitzungen', item: '#248 Sidebar Split-Pane', m: 'Chat' },
    nav: { label: 'Arbeitspult', crumb: 'Arbeitspult', item: 'Übersicht', m: 'Arbeitspult' },
    calendar: { label: 'Kalender', crumb: 'Kalender', item: 'Woche 52 · 21.–25.12.', m: 'Kalender' },
    settings: { label: 'Einstellungen', crumb: 'Einstellungen', item: 'Modelle & Rollen', m: 'Einstellungen' },
    login: { label: 'Anmelden', crumb: 'Anmelden', item: 'Zugang', m: 'Anmelden' }
  };
  function applyScreen() {
    var s = document.documentElement.dataset.screen;
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.dataset.view === s); });
    $$('.rail-body').forEach(function (v) { v.classList.toggle('active', v.dataset.rail === s); });
    $$('.tab-btn').forEach(function (b) {
      var on = b.dataset.go === s;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.side-link').forEach(function (b) {
      var on = b.dataset.match === s;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    var meta = SCREEN_META[s] || SCREEN_META.chat;
    $('#crumbScreen').textContent = meta.crumb;
    $('#crumbItem').textContent = meta.item;
    $('#mScreenLabel').textContent = meta.m;
    document.title = 'OMP Broadsheet — ' + meta.label;
  }
  function navigate(screen) {
    var p = new URLSearchParams(location.search);
    p.set('screen', screen);
    p.set('theme', document.documentElement.dataset.theme);
    location.href = location.pathname + '?' + p.toString();
  }

  /* ---------- Rail drawer ---------- */
  function railIsOverlay() { return window.matchMedia('(max-width: 1180px)').matches; }
  function openRail() {
    if (!railIsOverlay()) return;
    railLastFocus = document.activeElement;
    $('#rail').classList.add('open');
    $('#railScrim').classList.add('open');
    $('#railToggle').setAttribute('aria-expanded', 'true');
    var c = $('#railClose');
    if (c) c.focus();
  }
  function closeRail(silent) {
    var rail = $('#rail');
    if (!rail.classList.contains('open')) return;
    rail.classList.remove('open');
    $('#railScrim').classList.remove('open');
    $('#railToggle').setAttribute('aria-expanded', 'false');
    if (!silent && railLastFocus && railLastFocus.isConnected) railLastFocus.focus();
    railLastFocus = null;
  }

  /* ---------- Overlay ---------- */
  var COMMANDS = [
    { label: 'Zu Sitzungen wechseln', hint: 'Chat', go: 'chat', icon: 'chat' },
    { label: 'Kalender öffnen', hint: 'Woche 52', go: 'calendar', icon: 'calendar' },
    { label: 'Arbeitspult öffnen', hint: 'Übersicht', go: 'nav', icon: 'grid' },
    { label: 'Einstellungen öffnen', hint: 'Konfiguration', go: 'settings', icon: 'sliders' },
    { label: 'Theme wechseln', hint: 'Slate / Newsprint', action: 'theme', icon: 'moon' },
    { label: 'Kontext-Rail öffnen', hint: 'Sitzungsfakten', action: 'rail', icon: 'panel' },
    { label: 'Abmelden', hint: 'Login', go: 'login', icon: 'logout' }
  ];

  function eventDialogHtml(ev) {
    var d = dayByKey(ev.dayKey);
    return '<div class="dlg-title-row"><h2 id="dialogTitle">' + esc(ev.title) + '</h2><span class="chip ' + (ev.kind === 'accent' ? 'accent' : ev.kind === 'info' ? 'info' : 'neutral') + '">' + esc(ev.tag) + '</span></div>' +
      '<div class="dlg-sub mono">' + esc(d.full) + ' · ' + fmtRange(ev) + ' · ' + hoursLabel([ev]) + '</div>' +
      '<dl class="dlg-grid">' +
        '<dt>Ort</dt><dd>' + esc(ev.place) + '</dd>' +
        '<dt>Teilnehmer</dt><dd>' + esc(ev.who) + '</dd>' +
        '<dt>Kalender</dt><dd>omp-web · Woche 52</dd>' +
        '<dt>Status</dt><dd>Bestätigt · Erinnerung 10 Min. vorher</dd>' +
      '</dl>' +
      '<p class="dlg-desc">' + esc(ev.desc) + '</p>' +
      '<div class="label">Agenda</div><ul class="dlg-list">' + ev.agenda.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
      '<div class="dlg-actions"><button class="btn" data-go="chat">Zum Transkript</button><button class="btn btn-primary" data-close-overlay data-autofocus>Schließen</button></div>';
  }
  function taskDialogHtml(t) {
    return '<div class="dlg-title-row"><h2 id="dialogTitle">' + esc(t.name) + '</h2><span class="chip ' + (t.active ? 'ok' : 'neutral') + '" data-task-status="' + t.id + '">' + (t.active ? 'Aktiv' : 'Pausiert') + '</span></div>' +
      '<div class="dlg-sub mono">SCHEDULED TASK · ' + esc(t.cron) + ' · ' + esc(t.schedule) + '</div>' +
      '<dl class="dlg-grid">' +
        '<dt>Cron</dt><dd class="mono">' + esc(t.cron) + '</dd>' +
        '<dt>Zeitplan</dt><dd>' + esc(t.schedule) + '</dd>' +
        '<dt>Letzter Lauf</dt><dd>' + esc(t.last) + '</dd>' +
        '<dt>Nächster Lauf</dt><dd class="mono">' + esc(t.next) + '</dd>' +
        '<dt>Rolle / Modell</dt><dd class="mono">' + esc(t.role) + ' · ' + esc(t.model) + '</dd>' +
        '<dt>Befehl</dt><dd class="mono">' + esc(t.cmd) + '</dd>' +
      '</dl>' +
      '<p class="dlg-desc">' + esc(t.desc) + '</p>' +
      '<div class="dlg-actions"><button class="btn" data-go="chat">Log im Chat öffnen</button><button class="btn btn-primary" data-close-overlay data-autofocus>Schließen</button></div>';
  }
  function newEventDialogHtml() {
    return '<h2 id="dialogTitle">Neuer Termin</h2>' +
      '<div class="dlg-sub mono">KALENDER OMP-WEB · WOCHE 52 · ENTWURF</div>' +
      '<div class="dlg-form">' +
        '<label class="dlg-field"><span class="f-label">Titel</span><input class="input" value="Fokusblock omp-web" data-autofocus aria-label="Titel"></label>' +
        '<div class="dlg-field-row">' +
          '<label class="dlg-field"><span class="f-label">Datum</span><input class="input" type="date" value="2026-12-22" aria-label="Datum"></label>' +
          '<label class="dlg-field"><span class="f-label">Ort</span><input class="input" value="Jitsi · omp-web" aria-label="Ort"></label>' +
        '</div>' +
        '<div class="dlg-field-row">' +
          '<label class="dlg-field"><span class="f-label">Von</span><input class="input" type="time" value="13:00" aria-label="Von"></label>' +
          '<label class="dlg-field"><span class="f-label">Bis</span><input class="input" type="time" value="14:00" aria-label="Bis"></label>' +
        '</div>' +
      '</div>' +
      '<div class="dlg-actions"><button class="btn" data-close-overlay>Abbrechen</button><button class="btn btn-primary" data-close-overlay>Termin speichern</button></div>';
  }
  function commandDialogHtml() {
    return '<h2 id="dialogTitle">Befehlspalette</h2>' +
      '<input class="cmd-input" id="cmdInput" placeholder="Befehl oder Sitzung suchen…" aria-label="Befehl suchen" autocomplete="off" data-autofocus>' +
      '<div class="cmd-list" id="cmdList">' + COMMANDS.map(function (c, i) {
        return '<button class="cmd-item" data-cmd="' + i + '">' + ic(c.icon) + '<span class="ci-label">' + esc(c.label) + '</span><span class="ci-hint">' + esc(c.hint) + '</span></button>';
      }).join('') + '</div>';
  }
  function openOverlay(kind, payload) {
    overlayLastFocus = document.activeElement;
    var kicker = 'Termin', body = '';
    if (kind === 'event') { kicker = 'Termin · Kalender'; body = eventDialogHtml(payload); }
    else if (kind === 'task') { kicker = 'Scheduled Task · Cron'; body = taskDialogHtml(payload); }
    else if (kind === 'newEvent') { kicker = 'Kalender · Neu'; body = newEventDialogHtml(); }
    else if (kind === 'command') { kicker = 'Befehl · Strg K'; body = commandDialogHtml(); }
    $('#dialogKicker').textContent = kicker;
    $('#dialogBody').innerHTML = body;
    var ov = $('#overlay');
    if (overlayTimer) { clearTimeout(overlayTimer); overlayTimer = null; }
    ov.hidden = false;
    requestAnimationFrame(function () { ov.classList.add('open'); });
    var target = ov.querySelector('[data-autofocus]') || ov.querySelector('.dialog button, .dialog input') || ov.querySelector('.dialog');
    setTimeout(function () { if (target && target.isConnected) target.focus(); }, 20);
  }
  function closeOverlay() {
    var ov = $('#overlay');
    if (ov.hidden) return;
    ov.classList.remove('open');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
    var finish = function () {
      ov.hidden = true;
      $('#dialogBody').innerHTML = '';
      overlayTimer = null;
    };
    clearTimeout(overlayTimer);
    if (reduced) finish(); else overlayTimer = setTimeout(finish, 140);
    if (overlayLastFocus && overlayLastFocus.isConnected) overlayLastFocus.focus();
    overlayLastFocus = null;
  }
  function trapFocus(e, root) {
    var sel = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    var nodes = $$(sel, root).filter(function (n) { return n.offsetParent !== null || n === document.activeElement; });
    if (!nodes.length) { e.preventDefault(); return; }
    var first = nodes[0], last = nodes[nodes.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  }

  /* ---------- Composer ---------- */
  function cycleChip(kind) {
    var arr = CYCLES[kind];
    cycleIdx[kind] = (cycleIdx[kind] + 1) % arr.length;
    var val = arr[cycleIdx[kind]];
    if (kind === 'model') {
      $('#valModel').textContent = val;
      $('#chipModel').setAttribute('aria-label', 'Modell wechseln, aktuell ' + val);
      var rv = $('#railModelVal'); if (rv) rv.textContent = val;
    } else if (kind === 'role') {
      $('#valRole').textContent = val;
      $('#chipRole').setAttribute('aria-label', 'Rolle wechseln, aktuell ' + val);
      var rr = $('#railRoleVal'); if (rr) rr.textContent = val;
    } else if (kind === 'tools') {
      $('#valTools').textContent = val;
      $('#chipTools').setAttribute('aria-label', 'Tool-Preset wechseln, aktuell ' + val);
    }
  }
  function sendDraft() {
    var ta = $('#composerInput');
    var text = ta.value.trim();
    if (!text) return;
    var tr = $('#transcript');
    var art = document.createElement('article');
    art.className = 'msg user';
    var head = document.createElement('div');
    head.className = 'msg-head';
    head.innerHTML = '<span class="who">USER</span><span class="msg-meta">11:43 · gerade gesendet</span>';
    var p = document.createElement('p');
    p.textContent = text;
    art.appendChild(head);
    art.appendChild(p);
    tr.appendChild(art);
    var note = document.createElement('div');
    note.className = 'run-summary';
    note.textContent = 'RUN 05 · WARTET AUF AGENT · 0 TOOL-CALLS';
    tr.appendChild(note);
    ta.value = '';
    tr.scrollTop = tr.scrollHeight;
    var btn = $('#sendBtn');
    btn.classList.add('sent');
    btn.querySelector('.send-label').textContent = 'Gesendet';
    setTimeout(function () {
      btn.classList.remove('sent');
      btn.querySelector('.send-label').textContent = 'Senden';
    }, 1400);
  }

  /* ---------- Global click delegation ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var closeEl = t.closest('[data-close-overlay]');
    if (closeEl) { closeOverlay(); return; }

    var goEl = t.closest('[data-go]');
    if (goEl) {
      closeRail(true);
      navigate(goEl.dataset.go);
      return;
    }

    if (t.closest('#railToggle')) { openRail(); return; }
    if (t.closest('#railClose') || t.closest('#railScrim')) { closeRail(); return; }

    var themeBtns = t.closest('[data-theme-set]');
    if (themeBtns) {
      var v = themeBtns.dataset.themeSet;
      if (v === 'system') {
        state.themeAuto = true;
        applyTheme(window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
      } else {
        setTheme(v);
      }
      return;
    }
    if (t.closest('#themeToggle')) {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
      return;
    }

    var seg = t.closest('.seg-btn');
    if (seg) {
      var group = seg.parentElement;
      $$('.seg-btn', group).forEach(function (b) { b.setAttribute('aria-pressed', String(b === seg)); });
      return;
    }

    var sw = t.closest('.switch');
    if (sw) {
      var newOn = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(newOn));
      if (sw.id === 'motionSwitch') {
        if (newOn) document.documentElement.dataset.motion = 'reduced';
        else delete document.documentElement.dataset.motion;
      }
      var roleThink = sw.dataset.roleThink;
      if (roleThink) {
        var r = ROLES.filter(function (x) { return x.name === roleThink; })[0];
        if (r) r.think = newOn;
        if (roleThink === 'default') {
          var rt = $('#railDefaultThink'); if (rt) rt.textContent = newOn ? 'an' : 'aus';
        }
      }
      var taskId = sw.dataset.taskToggle;
      if (taskId) {
        var task = findTask(taskId);
        if (task) {
          task.active = newOn;
          $$('[data-task-status="' + taskId + '"]').forEach(function (el) {
            el.textContent = newOn ? 'Aktiv' : 'Pausiert';
            el.className = 'chip ' + (newOn ? 'ok' : 'neutral');
          });
          $$('[data-task-next="' + taskId + '"]').forEach(function (el) {
            if (el.classList.contains('tl-meta')) {
              el.textContent = task.cron + ' · ' + (newOn ? ('nächster Lauf ' + task.next) : 'pausiert');
            } else if (el.closest('.cron-meta')) {
              el.classList.remove('c-info', 'muted');
              el.classList.add(newOn ? 'c-info' : 'muted');
              el.textContent = newOn ? ('nächster Lauf ' + task.next) : 'pausiert';
            }
          });
        }
      }
      return;
    }

    var catBtn = t.closest('[data-cat]');
    if (catBtn) {
      var cat = catBtn.dataset.cat;
      $$('.cat-btn').forEach(function (b) {
        var on = b === catBtn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      $$('.cat-panel').forEach(function (p) { p.classList.toggle('active', p.dataset.panel === cat); });
      return;
    }

    var projToggle = t.closest('[data-proj-toggle]');
    if (projToggle) {
      var proj = projToggle.closest('.proj');
      if (proj) {
        var collapsed = proj.classList.toggle('collapsed');
        projToggle.setAttribute('aria-expanded', String(!collapsed));
      }
      return;
    }

    var dayEl = t.closest('[data-day]');
    if (dayEl) { setDay(dayEl.dataset.day); return; }

    var evEl = t.closest('[data-event]');
    if (evEl) {
      var ev = findEvent(evEl.dataset.event);
      if (ev) openOverlay('event', ev);
      return;
    }

    var taskOpen = t.closest('[data-task-open]');
    if (taskOpen) {
      var task2 = findTask(taskOpen.dataset.taskOpen);
      if (task2) openOverlay('task', task2);
      return;
    }

    var cycleEl = t.closest('[data-cycle]');
    if (cycleEl) { cycleChip(cycleEl.dataset.cycle); return; }

    if (t.closest('#chipThink')) {
      var th = $('#chipThink');
      var on = th.getAttribute('aria-pressed') !== 'true';
      th.setAttribute('aria-pressed', String(on));
      $('#valThink').textContent = on ? 'an' : 'aus';
      return;
    }

    if (t.closest('#sendBtn')) { sendDraft(); return; }
    if (t.closest('#cmdBtn')) { if (document.documentElement.dataset.screen !== 'login') openOverlay('command'); return; }
    if (t.closest('#newEventBtn')) { openOverlay('newEvent'); return; }

    if (t.closest('#dayPrev')) {
      var i = DAYS.map(function (d) { return d.key; }).indexOf(state.day);
      setDay(DAYS[Math.max(0, i - 1)].key);
      return;
    }
    if (t.closest('#dayNext')) {
      var j = DAYS.map(function (d) { return d.key; }).indexOf(state.day);
      setDay(DAYS[Math.min(DAYS.length - 1, j + 1)].key);
      return;
    }
    if (t.closest('#calToday')) { setDay('mon'); return; }

    if (t.closest('#refreshNav')) {
      var rb = t.closest('#refreshNav');
      rb.innerHTML = ic('check') + 'Aktualisiert 11:42';
      setTimeout(function () { rb.innerHTML = ic('refresh') + 'Aktualisieren'; }, 1400);
      return;
    }

    var delPhrase = t.closest('[data-del-phrase]');
    if (delPhrase) {
      var row = delPhrase.closest('[data-phrase]');
      if (row) row.remove();
      return;
    }
    if (t.closest('#addPhrase')) {
      var list = $('#phraseList');
      var tmp = document.createElement('div');
      tmp.innerHTML = phraseHtml({ k: '/daily', p: 'Fasse den aktuellen Stand des Arbeitspults in fünf Stichpunkten zusammen.', role: 'smol' });
      if (tmp.firstChild) list.appendChild(tmp.firstChild);
      return;
    }
    if (t.closest('#updatePw')) {
      var pw = $('#newPassword');
      var note = $('#pwNote');
      if (pw && pw.value.length >= 12) note.textContent = 'Gespeichert · 11:43';
      else note.textContent = 'Mindestens 12 Zeichen';
      return;
    }
    if (t.closest('#logoutOthers')) {
      var lo = t.closest('#logoutOthers');
      lo.textContent = 'Alle abgemeldet';
      return;
    }
    if (t.closest('#saveSettings')) {
      var sn = $('#saveNote');
      if (sn) sn.textContent = 'Gespeichert · 11:43';
      return;
    }
    if (t.closest('#resetSettings')) {
      var u = new URLSearchParams(location.search);
      u.set('screen', 'settings');
      u.set('theme', document.documentElement.dataset.theme);
      location.href = location.pathname + '?' + u.toString();
      return;
    }

    var acctToggle = t.closest('[data-acct-toggle]');
    if (acctToggle) {
      var idx = parseInt(acctToggle.dataset.acctToggle, 10);
      if (ACCOUNTS[idx]) ACCOUNTS[idx].connected = !ACCOUNTS[idx].connected;
      renderAccounts();
      var nb = document.querySelector('[data-acct-toggle="' + idx + '"]');
      if (nb) nb.focus();
      return;
    }

    var cmdItem = t.closest('[data-cmd]');
    if (cmdItem) {
      var c = COMMANDS[parseInt(cmdItem.dataset.cmd, 10)];
      if (!c) return;
      if (c.go) { navigate(c.go); return; }
      closeOverlay();
      if (c.action === 'theme') setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
      else if (c.action === 'rail') openRail();
      return;
    }
  });

  /* ---------- Change events ---------- */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.dataset) return;
    if (t.dataset.roleModel) {
      var r = ROLES.filter(function (x) { return x.name === t.dataset.roleModel; })[0];
      if (r) {
        r.model = t.value;
        if (r.name === 'default') {
          var el = $('#railDefaultModel');
          if (el) el.textContent = t.value;
        }
      }
    }
  });

  /* ---------- Command palette filtering ---------- */
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || t.id !== 'cmdInput') return;
    var q = t.value.toLowerCase().trim();
    $$('#cmdList .cmd-item').forEach(function (b) {
      var hay = b.textContent.toLowerCase();
      b.hidden = !!q && hay.indexOf(q) < 0;
    });
  });

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      if (document.documentElement.dataset.screen !== 'login') {
        e.preventDefault();
        if ($('#overlay').hidden) openOverlay('command');
      }
      return;
    }
    if (e.key === 'Escape') {
      if (!$('#overlay').hidden) { e.preventDefault(); closeOverlay(); return; }
      if ($('#rail').classList.contains('open')) { e.preventDefault(); closeRail(); return; }
      return;
    }
    if (!$('#overlay').hidden) {
      if (e.key === 'Tab') { trapFocus(e, $('#overlay .dialog')); return; }
      if (e.key === 'Enter' && e.target && e.target.id === 'cmdInput') {
        var first = $$('#cmdList .cmd-item').filter(function (b) { return !b.hidden; })[0];
        if (first) { e.preventDefault(); first.click(); }
      }
      return;
    }
    if (e.key === 'Tab' && $('#rail').classList.contains('open') && railIsOverlay()) {
      trapFocus(e, $('#rail'));
    }
  });

  /* ---------- Login form ---------- */
  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'loginForm') {
      e.preventDefault();
      navigate('chat');
    }
  });

  /* ---------- Init ---------- */
  function init() {
    initIcons();
    renderProjects();
    renderRailChat();
    renderRailNav();
    renderSessionTable();
    renderTaskTable();
    renderTaskFeed();
    renderCalendar();
    renderCalendarMobile();
    renderCalTasks();
    renderRailCalendar();
    renderRoles();
    renderPhrases();
    renderProviders();
    renderAccounts();
    renderSkills();
    renderPlugins();
    renderAttempts();
    applyScreen();
    applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  }
  init();
})();
