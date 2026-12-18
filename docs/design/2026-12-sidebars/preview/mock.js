/* ==========================================================================
   omp-web · Sidebar-Redesign — Mockup-JS (Richtungen A/B/C)
   Query-Parameter: ?dir=a|b|c&theme=dark|light&state=<name>&embed=1
   Reine Client-Seite, offline, keine Abhängigkeiten, keine Netzwerkrequests.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Daten (einheitlich laut Owner-Nachtrag 2026-12-18) ---------- */
  const DATA = {
    bots: [
      {
        id: 'ada', initial: 'A', name: 'Ada', purpose: 'Recherche-Assistentin', chats: 12, time: 'vor 5 Min', open: true,
        items: [
          { title: 'Sidebar-Layout entwerfen', time: '12:40' },
          { title: 'OpenScale-Instrumente prüfen', time: 'gestern' }
        ]
      },
      { id: 'max', initial: 'M', name: 'Max', purpose: 'Code-Review & Refactor', chats: 4, time: 'vor 2 Std', open: false, items: [] },
      { id: 'luna', initial: 'L', name: 'Luna', purpose: 'Kalender & Planung', chats: 1, time: 'gestern', open: false, items: [] }
    ],
    projects: [
      {
        id: 'omp-web', name: 'omp-web', open: true, count: 23, badges: { running: 1, unread: 1 }, more: 18,
        sessions: [
          { id: 's-leitstand', title: 'Sidebar-Redesign: Leitstand', time: '14:32', active: true, depth: 0 },
          { id: 's-rail-tooltips', title: 'Rail-Tooltips & Fokus', time: '12:05', depth: 1, fork: true },
          { id: 's-crosshairs', title: 'OpenScale Crosshairs prüfen', time: '11:48', depth: 0, running: true },
          { id: 's-drawer', title: 'Mobile Drawer 340px', time: 'gestern', depth: 0, unread: true },
          { id: 's-a11y', title: 'A11y: Fokusrückgabe', time: '12. Dez', depth: 0 }
        ]
      },
      {
        id: 'starsearch', name: 'starsearch', open: false, count: 8, badges: {},
        sessions: [
          { id: 's-starsearch-1', title: 'Suche: Ranking-Tuning', time: '13:10', depth: 0 },
          { id: 's-starsearch-2', title: 'Bot-Panel kompakt', time: 'gestern', depth: 0 }
        ]
      },
      {
        id: 'worktree', name: 'worktree-agent-7f3a9c2e-sidebar-overlay-portrait', open: false, count: 3, badges: {},
        sessions: [
          { id: 's-worktree-1', title: 'Overlay-Test 1080×1920', time: '10:02', depth: 0 }
        ]
      },
      {
        id: 'kundenprojekt', name: 'kundenprojekt-steimercloud-landingpage-2027-redesign', open: false, count: 1, badges: {},
        sessions: [
          { id: 's-review', title: 'Copy Review', time: '12. Dez', depth: 0 }
        ]
      },
      { id: 'infra', name: 'infra', open: false, count: 5, badges: {}, sessions: [] },
      { id: 'notes', name: 'notes', open: false, count: 0, badges: {}, sessions: [] }
    ],
    archive: 3
  };

  const CONTENT_HITS = [
    { path: 'docs/design/2026-12-sidebars/BRIEF.md', snippet: 'Die beiden linken Seitenleisten stehen zum Review: Rail, Sidebar und Explorer werden getrennt neu geordnet.' },
    { path: 'components/BotsSection.tsx', snippet: 'Zweck: Code-Review & Refactor — eine Persönlichkeit mit eigenen Chats, nicht für einen Zeitplan.' },
    { path: 'docs/design/2026-12-nav/NAV-DESIGN.md', snippet: 'Review der Navigationsentscheidungen: Header, Rail, Sidebar und Overlay je Breakpoint.' }
  ];

  const LONG_PROJECTS = [
    {
      id: 'omp-web', name: 'omp-web', open: true, count: 23, badges: { running: 1, unread: 1 }, more: 18,
      sessions: [
        { id: 's-leitstand', title: 'Sidebar-Redesign: Leitstand', time: '14:32', active: true, depth: 0 },
        { id: 's-rail-tooltips', title: 'Rail-Tooltips & Fokus', time: '12:05', depth: 1, fork: true },
        { id: 's-fork-2', title: 'Fork: Fokusfalle im Drawer', time: '12:04', depth: 2, fork: true },
        { id: 's-fork-3', title: 'Fork: Rückgabe an den Toggle', time: '12:03', depth: 3, fork: true },
        { id: 's-fork-4', title: 'Fork: Esc schließt nur die oberste Ebene', time: '12:02', depth: 4, fork: true },
        { id: 's-fork-5', title: 'Fork: Backdrop-Klick und Fokusfalle', time: '12:01', depth: 5, fork: true },
        { id: 's-crosshairs', title: 'OpenScale Crosshairs prüfen', time: '11:48', depth: 0, running: true },
        { id: 's-drawer', title: 'Mobile Drawer 340px', time: 'gestern', depth: 0, unread: true },
        { id: 's-a11y', title: 'A11y: Fokusrückgabe', time: '12. Dez', depth: 0 },
        { id: 's-long-1', title: 'Ein sehr langer Sitzungstitel, der die Zeile bis zum Rand füllt und sauber ellipsiert', time: '12. Dez', depth: 0 },
        { id: 's-long-2', title: 'worktree-agent-7f3a9c2e: Testmatrix 641–1080 px', time: '11. Dez', depth: 0, unread: true }
      ]
    },
    { id: 'p2', name: 'starsearch', open: false, count: 8, badges: { unread: 1 }, sessions: [] },
    { id: 'p3', name: 'worktree-agent-7f3a9c2e-sidebar-overlay-portrait', open: false, count: 3, badges: {}, sessions: [] },
    { id: 'p4', name: 'kundenprojekt-steimercloud-landingpage-2027-redesign', open: false, count: 1, badges: {}, sessions: [] },
    { id: 'p5', name: 'sehr-langer-projektname-für-die-ellipsis-und-tooltip-prüfung-2026', open: false, count: 4, badges: {}, sessions: [] },
    { id: 'p6', name: 'infra', open: false, count: 5, badges: {}, sessions: [] },
    { id: 'p7', name: 'notes', open: false, count: 0, badges: {}, sessions: [] },
    { id: 'p8', name: 'omp-web-legacy', open: false, count: 12, badges: {}, sessions: [] },
    { id: 'p9', name: 'kalender-sync', open: false, count: 4, badges: { running: 1 }, sessions: [] },
    { id: 'p10', name: 'bot-runtime', open: false, count: 7, badges: {}, sessions: [] },
    { id: 'p11', name: 'openscale-theme', open: false, count: 2, badges: {}, sessions: [] },
    { id: 'p12', name: 'newsletter-builder', open: false, count: 3, badges: {}, sessions: [] }
  ];

  const TREE = [
    {
      kind: 'folder', name: 'components', open: true, depth: 0, children: [
        { name: 'SessionSidebar.tsx', badge: 'M', depth: 1 },
        { name: 'AppRail.tsx', badge: 'M', depth: 1 },
        { name: 'BotsSection.tsx', badge: 'M', depth: 1 },
        { name: 'SidebarWorkspace.tsx', badge: 'A', depth: 1 }
      ]
    },
    {
      kind: 'folder', name: 'lib', open: true, depth: 0, children: [
        { name: 'panel-layout.ts', badge: 'M', depth: 1 }
      ]
    },
    { kind: 'folder', name: 'app', open: false, depth: 0 },
    { kind: 'folder', name: 'docs/design/2026-12-sidebars', open: false, depth: 0 }
  ];

  /* ---------- Utilities ---------- */
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const STATES = ['default', 'overlay-closed', 'collapsed', 'row-states', 'search-hits', 'search-empty', 'empty', 'loading', 'error', 'explorer-open', 'files-tab', 'long-list', 'tooltip', 'resize-handle'];
  const DIRS = ['a', 'b', 'c'];
  const params = new URLSearchParams(location.search);

  let dir = DIRS.includes(params.get('dir')) ? params.get('dir') : 'a';
  let theme = params.get('theme') === 'light' ? 'light' : 'dark';
  let state = STATES.includes(params.get('state')) ? params.get('state') : 'default';
  let userToggledDrawer = false;
  let lastDrawerTrigger = null;
  let paletteFromState = false;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function escAttr(s) { return esc(s); }
  function icon(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }
  function highlight(text, q) {
    const safe = esc(text);
    const query = (q || '').trim();
    if (!query) return safe;
    const pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      return safe.replace(new RegExp(pattern, 'gi'), (m) => '<mark>' + m + '</mark>');
    } catch (_e) {
      return safe;
    }
  }

  /* ---------- Suche ---------- */
  function runSearch(q) {
    const query = String(q || '').trim();
    const lower = query.toLowerCase();
    if (!lower) return { query: query, bots: [], projects: [], hits: [] };
    const bots = DATA.bots.filter((b) => (b.name + ' ' + b.purpose).toLowerCase().includes(lower));
    const projects = [];
    DATA.projects.forEach((p) => {
      const nameMatch = p.name.toLowerCase().includes(lower);
      const sessMatches = (p.sessions || []).filter((s) => s.title.toLowerCase().includes(lower));
      if (nameMatch || sessMatches.length) {
        projects.push({
          ...p,
          open: true,
          sessions: sessMatches.length ? sessMatches : (p.sessions || [])
        });
      }
    });
    const hits = CONTENT_HITS.filter((h) => (h.path + ' ' + h.snippet).toLowerCase().includes(lower));
    return { query: query, bots: bots, projects: projects, hits: hits };
  }

  /* ---------- Listen-Rendering ---------- */
  function botHTML(bot, q) {
    const open = !!bot.open;
    const items = bot.items || [];
    const name = q ? highlight(bot.name, q) : esc(bot.name);
    const purpose = q ? highlight(bot.purpose, q) : esc(bot.purpose);
    return (
      '<div class="bot-row' + (open ? ' is-open' : '') + '" data-bot-id="' + escAttr(bot.id) + '">' +
        '<button class="bot-toggle" type="button" aria-expanded="' + open + '">' +
          '<span class="bot-avatar" aria-hidden="true">' + esc(bot.initial) + '</span>' +
          '<span class="bot-text">' +
            '<span class="bot-name">' + name + '</span>' +
            '<span class="bot-purpose" title="' + escAttr(bot.purpose) + '">' + purpose + '</span>' +
          '</span>' +
          '<span class="bot-meta os-num"><span>' + esc(bot.time) + '</span><span class="bot-count">' + bot.chats + (bot.chats === 1 ? ' Chat' : ' Chats') + '</span></span>' +
        '</button>' +
        '<button class="bot-more" type="button" aria-label="Bot-Aktionen für ' + escAttr(bot.name) + '">' + icon('more') + '</button>' +
        '<svg class="ic bot-chev" aria-hidden="true"><use href="#i-chevron-right"/></svg>' +
      '</div>' +
      (items.length
        ? '<div class="bot-chats">' + items.map((it) =>
            '<button class="bot-chat-row" type="button" title="' + escAttr(it.title) + '">' +
              '<span class="bot-chat-title">' + (q ? highlight(it.title, q) : esc(it.title)) + '</span>' +
              '<span class="bot-chat-time os-num">' + esc(it.time) + '</span>' +
            '</button>'
          ).join('') + '</div>'
        : '')
    );
  }

  function sessionHTML(s, q) {
    const depth = s.depth || 0;
    let guides = '';
    for (let i = 1; i <= depth; i++) {
      guides += '<span class="session-guide" style="left:' + (14 + (i - 1) * 12) + 'px" aria-hidden="true"></span>';
    }
    const active = !!s.active;
    const title = q ? highlight(s.title, q) : esc(s.title);
    return (
      '<div class="session-row' + (active ? ' is-active tick-corners' : '') + '" data-row-id="' + escAttr(s.id) + '" data-depth="' + depth + '" style="--depth:' + depth + '">' +
        guides +
        '<button class="session-main" type="button" title="' + escAttr(s.title) + '">' +
          (s.fork ? '<svg class="ic session-fork-icon" aria-hidden="true"><use href="#i-fork"/></svg>' : '') +
          '<span class="session-title">' + title + '</span>' +
        '</button>' +
        '<span class="session-meta">' +
          (s.running ? '<span class="thinking" role="img" aria-label="läuft"><i></i><i></i><i></i></span>' : '') +
          (s.unread ? '<span class="session-unread" role="img" aria-label="ungelesen"></span>' : '') +
          (s.branch ? '<svg class="ic session-branch" aria-hidden="true"><use href="#i-branch"/></svg>' : '') +
          '<span class="session-time os-num">' + esc(s.time) + '</span>' +
        '</span>' +
        '<button class="session-more" type="button" aria-label="Sitzungsaktionen">' + icon('more') + '</button>' +
      '</div>'
    );
  }

  function projectHTML(p, q, forceOpen) {
    const open = forceOpen ? true : !!p.open;
    const sessions = p.sessions || [];
    const badges = [];
    if (p.badges && p.badges.running) {
      badges.push('<span class="badge-running" title="' + p.badges.running + ' läuft"><span class="badge-dot"></span><span class="os-num">' + p.badges.running + '</span></span>');
    }
    if (p.badges && p.badges.unread) {
      badges.push('<span class="badge-unread" title="' + p.badges.unread + ' ungelesen"><span class="badge-dot"></span><span class="os-num">' + p.badges.unread + '</span></span>');
    }
    const name = q ? highlight(p.name, q) : esc(p.name);
    let sessionsHtml = '';
    if (sessions.length) {
      sessionsHtml = '<div class="proj-sessions">' +
        sessions.map((s) => sessionHTML(s, q)).join('') +
        (p.more ? '<button class="row-more" type="button">' + icon('more') + '<span>mehr (' + p.more + ')</span></button>' : '') +
      '</div>';
    }
    return (
      '<div class="proj-row' + (open ? ' is-open' : '') + '" data-proj-id="' + escAttr(p.id) + '">' +
        '<button class="proj-toggle" type="button" aria-expanded="' + open + '">' +
          '<svg class="ic proj-chev" aria-hidden="true"><use href="#i-chevron-right"/></svg>' +
          '<svg class="ic proj-folder" aria-hidden="true"><use href="#i-folder"/></svg>' +
          '<span class="proj-name" title="' + escAttr(p.name) + '">' + name + '</span>' +
        '</button>' +
        '<span class="proj-badges">' + badges.join('') + '</span>' +
        '<span class="proj-count os-num">' + p.count + '</span>' +
        '<span class="proj-actions">' +
          '<button class="proj-action proj-add tick-corners" type="button" aria-label="Neue Sitzung in ' + escAttr(p.name) + '">' + icon('plus') + '</button>' +
          '<button class="proj-action proj-more" type="button" aria-label="Projektaktionen für ' + escAttr(p.name) + '">' + icon('more') + '</button>' +
        '</span>' +
      '</div>' +
      sessionsHtml
    );
  }

  function secBotsHTML(bots, q, countOverride) {
    const count = countOverride !== undefined ? countOverride : bots.length;
    return (
      '<section class="sec sec-bots">' +
        '<div class="sec-head">' +
          '<span class="eyebrow">// Bots //</span>' +
          '<span class="sec-count os-num">' + count + '</span>' +
          '<span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Bot anlegen">' + icon('plus') + '</button>' +
        '</div>' +
        bots.map((b) => botHTML(b, q)).join('') +
      '</section>'
    );
  }

  function secProjectsHTML(projects, q, forceOpen, countOverride) {
    const count = countOverride !== undefined ? countOverride : projects.length;
    return (
      '<section class="sec sec-projects">' +
        '<div class="sec-head">' +
          '<span class="eyebrow">// Projekte //</span>' +
          '<span class="sec-count os-num">' + count + '</span>' +
          '<span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekte aktualisieren">' + icon('refresh') + '</button>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekt hinzufügen">' + icon('plus') + '</button>' +
        '</div>' +
        projects.map((p) => projectHTML(p, q, forceOpen)).join('') +
      '</section>'
    );
  }

  function normalListsHTML(bots, projects) {
    return (
      secBotsHTML(bots) +
      secProjectsHTML(projects) +
      '<button class="row-archive" type="button" aria-expanded="false"><svg class="ic" aria-hidden="true"><use href="#i-chevron-right"/></svg><span>Archiviert (' + DATA.archive + ')</span></button>'
    );
  }

  function searchListsHTML(res) {
    let html = '';
    if (res.bots.length) html += secBotsHTML(res.bots, res.query);
    if (res.projects.length) html += secProjectsHTML(res.projects, res.query, true);
    return html;
  }

  function searchEmptyHTML(q) {
    return (
      '<div class="search-empty">' +
        '<div class="search-empty-title">Keine Treffer für „' + esc(q) + '“</div>' +
        '<div class="search-empty-hint">Prüfe die Schreibweise oder suche nach Projekten, Sitzungen, Bots und Dateiinhalten. Fork-Titel werden mitgefunden.</div>' +
      '</div>'
    );
  }

  function hitsHTML(hits, q) {
    if (!hits.length) return '';
    return (
      '<div class="hits-head">' +
        '<span class="eyebrow">// Treffer im Inhalt //</span>' +
        '<span class="sec-count os-num">' + hits.length + '</span>' +
      '</div>' +
      hits.map((h) =>
        '<button class="hit-row" type="button">' +
          '<span class="hit-path">' + icon('file') + '<span class="hit-path-text">' + highlight(h.path, q) + '</span></span>' +
          '<span class="hit-snippet">' + highlight(h.snippet, q) + '</span>' +
        '</button>'
      ).join('')
    );
  }

  function emptyListsHTML() {
    return (
      '<section class="sec sec-bots">' +
        '<div class="sec-head"><span class="eyebrow">// Bots //</span><span class="sec-count os-num">0</span><span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Bot anlegen">' + icon('plus') + '</button></div>' +
        '<div class="empty-block">' +
          '<div class="empty-title">Noch kein Bot</div>' +
          '<div class="empty-hint">Ein Bot ist eine Persönlichkeit mit eigenen Chats — für eine Aufgabe, nicht für einen Zeitplan.</div>' +
          '<button class="btn-secondary tick-corners" type="button">' + icon('plus') + '<span>Bot anlegen</span></button>' +
        '</div>' +
      '</section>' +
      '<section class="sec sec-projects">' +
        '<div class="sec-head"><span class="eyebrow">// Projekte //</span><span class="sec-count os-num">0</span><span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekte aktualisieren">' + icon('refresh') + '</button>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekt hinzufügen">' + icon('plus') + '</button></div>' +
        '<div class="empty-block">' +
          '<div class="empty-title">Keine Projekte</div>' +
          '<div class="empty-hint">Füge einen Projektordner hinzu, um Sitzungen, Bots und Explorer daran zu binden.</div>' +
          '<button class="btn-secondary tick-corners" type="button">' + icon('plus') + '<span>Projekt hinzufügen</span></button>' +
        '</div>' +
      '</section>'
    );
  }

  function loadingListsHTML() {
    const skelBot = '<div class="skel-row skel-bot"><span class="skel-avatar"></span><span class="skel-bar" style="width:38%"></span><span class="spacer"></span><span class="skel-bar" style="width:48px"></span></div>';
    const skelProj = '<div class="skel-row skel-proj"><span class="skel-bar" style="width:12px"></span><span class="skel-bar" style="width:44%"></span><span class="spacer"></span><span class="skel-bar" style="width:22px"></span></div>';
    const skelSess = (w) => '<div class="skel-row skel-session"><span class="skel-bar" style="width:' + w + '%"></span><span class="spacer"></span><span class="skel-bar" style="width:28px"></span></div>';
    return (
      '<section class="sec sec-bots">' +
        '<div class="sec-head"><span class="eyebrow">// Bots //</span><span class="sec-count os-num">…</span><span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Bot anlegen">' + icon('plus') + '</button></div>' +
        '<div class="loading-note"><span class="os-live-dot" aria-hidden="true"></span><span>Bots lädt …</span></div>' +
        skelBot + skelBot +
      '</section>' +
      '<section class="sec sec-projects">' +
        '<div class="sec-head"><span class="eyebrow">// Projekte //</span><span class="sec-count os-num">…</span><span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekte aktualisieren">' + icon('refresh') + '</button>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekt hinzufügen">' + icon('plus') + '</button></div>' +
        skelProj + skelSess(58) + skelSess(46) + skelProj + skelSess(64) + skelSess(40) +
      '</section>'
    );
  }

  function errorListsHTML() {
    return (
      secBotsHTML(DATA.bots) +
      '<section class="sec sec-projects">' +
        '<div class="sec-head"><span class="eyebrow">// Projekte //</span><span class="sec-count os-num">—</span><span class="spacer"></span>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekte aktualisieren">' + icon('refresh') + '</button>' +
          '<button class="sec-btn tick-corners" type="button" aria-label="Projekt hinzufügen">' + icon('plus') + '</button></div>' +
        '<div class="error-block" role="alert">' +
          '<div class="error-title">' + icon('alert') + '<span>Projekte konnten nicht geladen werden</span></div>' +
          '<div class="error-hint">Der lokale Dienst hat nicht geantwortet. Sitzungen und Explorer bleiben erhalten, sobald die Verbindung wieder steht.</div>' +
          '<button class="btn-secondary tick-corners" type="button">' + icon('refresh') + '<span>Erneut versuchen</span></button>' +
        '</div>' +
      '</section>'
    );
  }

  function contentModeFor(s) {
    if (s === 'long-list') return 'long';
    if (s === 'empty' || s === 'loading' || s === 'error' || s === 'search-hits' || s === 'search-empty') return s;
    return 'normal';
  }

  function listsHTMLForMode(mode) {
    if (mode === 'empty') return emptyListsHTML();
    if (mode === 'loading') return loadingListsHTML();
    if (mode === 'error') return errorListsHTML();
    if (mode === 'long') return normalListsHTML(DATA.bots, LONG_PROJECTS);
    if (mode === 'search-hits') return searchListsHTML(runSearch('review'));
    if (mode === 'search-empty') return searchEmptyHTML('quasar');
    return normalListsHTML(DATA.bots, DATA.projects);
  }

  function hitsHTMLForMode(mode) {
    if (mode === 'search-hits') {
      const res = runSearch('review');
      return hitsHTML(res.hits, res.query);
    }
    return '';
  }

  function renderAll(mode) {
    const listHtml = listsHTMLForMode(mode);
    const hitHtml = hitsHTMLForMode(mode);
    ['listsA', 'listsB', 'listsC'].forEach((id) => {
      const el = $(id);
      if (el) el.innerHTML = listHtml;
    });
    ['hitsA', 'hitsB', 'hitsC'].forEach((id) => {
      const el = $(id);
      if (el) el.innerHTML = hitHtml;
    });
    const badge = mode === 'empty' ? '0' : mode === 'loading' ? '…' : mode === 'error' ? '—' : '5';
    document.querySelectorAll('[data-changed-badge]').forEach((el) => { el.textContent = badge; });
  }

  /* ---------- Baum ---------- */
  function treeHTML() {
    let html = '';
    TREE.forEach((node) => {
      if (node.kind === 'folder') {
        html +=
          '<button class="tree-row is-folder" type="button" style="--depth:' + node.depth + '" aria-expanded="' + node.open + '" title="' + escAttr(node.name) + '">' +
            '<svg class="ic tree-chev" aria-hidden="true"><use href="#i-' + (node.open ? 'chevron-down' : 'chevron-right') + '"/></svg>' +
            '<svg class="ic" aria-hidden="true"><use href="#i-folder"/></svg>' +
            '<span class="tree-name">' + esc(node.name) + '/</span>' +
          '</button>';
        if (node.open) {
          (node.children || []).forEach((child) => {
            const isAdd = child.badge === 'A';
            html +=
              '<div class="tree-row" style="--depth:' + child.depth + '" title="' + escAttr(child.name) + '">' +
                '<svg class="ic' + (isAdd ? ' tree-add' : '') + '" aria-hidden="true"><use href="#i-' + (isAdd ? 'file-plus' : 'file') + '"/></svg>' +
                '<span class="tree-name">' + esc(child.name) + '</span>' +
                (child.badge ? '<span class="tree-badge is-' + child.badge.toLowerCase() + '" aria-label="' + (isAdd ? 'hinzugefügt' : 'geändert') + '">' + child.badge + '</span>' : '') +
              '</div>';
          });
        }
      }
    });
    return html;
  }

  function renderTrees() {
    const html = treeHTML();
    ['treeA', 'treeB', 'treeC'].forEach((id) => {
      const el = $(id);
      if (el) el.innerHTML = html;
    });
  }

  /* ---------- Palette C ---------- */
  function paletteHTML(res) {
    const q = res.query.trim();
    if (!q) {
      return (
        '<div class="p-empty">' +
          '<div class="p-empty-title">Suchen</div>' +
          '<div class="p-empty-hint">Projekte, Sitzungen, Bots und Dateiinhalte durchsuchen. Tippe, um zu filtern.</div>' +
          '<div class="p-hint-row"><kbd>↑</kbd><kbd>↓</kbd> wählen <span>·</span> <kbd>Enter</kbd> öffnen <span>·</span> <kbd>Esc</kbd> schließen</div>' +
        '</div>'
      );
    }
    if (!res.bots.length && !res.projects.length && !res.hits.length) {
      return (
        '<div class="p-empty">' +
          '<div class="p-empty-title">Keine Treffer für „' + esc(res.query) + '“</div>' +
          '<div class="p-empty-hint">Prüfe die Schreibweise oder suche nach Projekten, Sitzungen, Bots und Dateiinhalten. Fork-Titel werden mitgefunden.</div>' +
          '<div class="p-hint-row"><kbd>⌘K</kbd> Palette <span>·</span> <kbd>Esc</kbd> schließen</div>' +
        '</div>'
      );
    }
    let html = '';
    if (res.projects.length) {
      html += '<div class="p-group"><div class="p-group-label"><span>// Projekte //</span><span class="spacer"></span><span class="os-num">' + res.projects.length + '</span></div>';
      res.projects.forEach((p) => {
        html +=
          '<button class="p-row" type="button">' + icon('folder') +
            '<span class="p-row-main">' +
              '<span class="p-row-title">' + highlight(p.name, q) + '</span>' +
              '<span class="p-row-sub">~/workspace/' + esc(p.name) + ' · ' + p.count + ' Sitzungen</span>' +
            '</span>' +
            '<span class="p-kind">Projekt</span>' +
          '</button>';
      });
      html += '</div>';
    }
    const sessions = [];
    res.projects.forEach((p) => (p.sessions || []).forEach((s) => sessions.push({ ...s, project: p.name })));
    if (sessions.length) {
      html += '<div class="p-group"><div class="p-group-label"><span>// Sitzungen //</span><span class="spacer"></span><span class="os-num">' + sessions.length + '</span></div>';
      sessions.forEach((s) => {
        html +=
          '<button class="p-row" type="button">' + icon('fork') +
            '<span class="p-row-main">' +
              '<span class="p-row-title">' + highlight(s.title, q) + '</span>' +
              '<span class="p-row-sub">' + esc(s.project) + ' · ' + esc(s.time) + '</span>' +
            '</span>' +
            '<span class="p-kind">Sitzung</span>' +
          '</button>';
      });
      html += '</div>';
    }
    if (res.bots.length) {
      html += '<div class="p-group"><div class="p-group-label"><span>// Bots //</span><span class="spacer"></span><span class="os-num">' + res.bots.length + '</span></div>';
      res.bots.forEach((b) => {
        html +=
          '<button class="p-row" type="button">' + icon('spark') +
            '<span class="p-row-main">' +
              '<span class="p-row-title">' + highlight(b.name, q) + '</span>' +
              '<span class="p-row-sub">' + highlight(b.purpose, q) + ' · ' + b.chats + ' Chats</span>' +
            '</span>' +
            '<span class="p-kind">Bot</span>' +
          '</button>';
      });
      html += '</div>';
    }
    if (res.hits.length) {
      html += '<div class="p-group"><div class="p-group-label"><span>// Treffer im Inhalt //</span><span class="spacer"></span><span class="os-num">' + res.hits.length + '</span></div>';
      res.hits.forEach((h) => {
        html +=
          '<button class="p-content-row" type="button">' +
            '<span class="p-content-path">' + icon('file') + '<span class="hit-path-text">' + highlight(h.path, q) + '</span></span>' +
            '<span class="p-content-snippet">' + highlight(h.snippet, q) + '</span>' +
          '</button>';
      });
      html += '</div>';
    }
    return html;
  }

  /* ---------- Element-Refs ---------- */
  const backdrop = $('backdrop');
  const gridBtn = $('gridBtn');
  const mobileNavGrid = $('mobileNavGrid');
  const panelTrigger = $('panelTrigger');
  const themeBtn = $('themeBtn');
  const moreBtn = $('moreBtn');
  const tbMenu = $('tbMenu');
  const toggleA = $('toggleA');
  const toggleC = $('toggleC');
  const toggleB = $('toggleB');
  const toggleBExpand = $('toggleBExpand');
  const closeA = $('closeA');
  const closeC = $('closeC');
  const viewsBtnB = $('viewsBtnB');
  const viewsBtnBStrip = $('viewsBtnBStrip');
  const viewsPopoverB = $('viewsPopoverB');
  const wsBtnC = $('wsBtnC');
  const wsMenuC = $('wsMenuC');
  const explorerHeadA = $('explorerHeadA');
  const explorerCollapseA = $('explorerCollapseA');
  const explorerHeadC = $('explorerHeadC');
  const explorerCollapseC = $('explorerCollapseC');
  const searchInputA = $('searchInputA');
  const searchInputB = $('searchInputB');
  const searchBtnC = $('searchBtnC');
  const paletteC = $('paletteC');
  const paletteInputC = $('paletteInputC');
  const paletteEscC = $('paletteEscC');
  const paletteResultsC = $('paletteResultsC');
  const splitterC = $('splitterC');
  const handleA = $('handleA');
  const handleB = $('handleB');
  const handleC = $('handleC');
  const colB = $('colB');
  const sidebarA = $('sidebarA');
  const sidebarC = $('sidebarC');

  /* ---------- Viewport-Modi ---------- */
  const DRAWER_MQ = '(max-width: 1023px) and (min-width: 641px), (min-width: 641px) and (max-width: 1080px) and (orientation: portrait), (max-width: 640px)';
  const MOBILE_MQ = '(max-width: 640px)';
  function isDrawerMode() { return window.matchMedia(DRAWER_MQ).matches; }
  function isMobile() { return window.matchMedia(MOBILE_MQ).matches; }
  function currentSidebar() {
    if (dir === 'a') return sidebarA;
    if (dir === 'c') return sidebarC;
    return colB;
  }

  /* ---------- Split (C) ---------- */
  function setSplit(pct) {
    const clamped = Math.max(15, Math.min(85, pct));
    root.style.setProperty('--split', clamped + '%');
    if (splitterC) {
      splitterC.setAttribute('aria-valuenow', String(Math.round(clamped)));
      const tip = splitterC.querySelector('.splitter-tip');
      if (tip) tip.textContent = 'Ziehen · Doppelklick = ' + Math.round(clamped) + ' %';
    }
  }
  function resetSplit() {
    root.style.removeProperty('--split');
    setSplit(state === 'explorer-open' ? 50 : 64);
  }

  /* ---------- State anwenden ---------- */
  function applyRowStateClasses() {
    document.querySelectorAll('.is-focus, .is-hover').forEach((el) => el.classList.remove('is-focus', 'is-hover'));
    if (state !== 'row-states') return;
    if (dir === 'a' || dir === 'c') {
      const rail = dir === 'a' ? $('railA') : $('railC');
      const items = rail.querySelectorAll('.rail-btn, .c-rail-item');
      items.forEach((btn) => {
        const label = (btn.getAttribute('aria-label') || btn.textContent || '').trim().toLowerCase();
        if (label.startsWith('kalender')) btn.classList.add('is-focus');
        if (label.startsWith('skills')) btn.classList.add('is-hover');
      });
    } else if (dir === 'b') {
      viewsBtnB.classList.add('is-focus');
      viewsBtnBStrip.classList.add('is-focus');
    }
  }

  function syncAria() {
    const drawer = isDrawerMode();
    const open = root.dataset.panel === 'open';
    const collapsed = root.dataset.collapsed === 'true';
    const expanded = drawer ? open : !collapsed;
    const sidebarId = dir === 'a' ? 'sidebarA' : dir === 'c' ? 'sidebarC' : 'colB';
    [panelTrigger, toggleA, toggleC].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute('aria-controls', sidebarId);
      btn.setAttribute('aria-expanded', String(expanded));
      btn.setAttribute('aria-label', expanded ? 'Seitenleiste ausblenden' : 'Seitenleiste einblenden');
    });
    if (toggleB) {
      toggleB.setAttribute('aria-controls', sidebarId);
      toggleB.setAttribute('aria-expanded', String(expanded));
      toggleB.setAttribute('aria-label', drawer
        ? (open ? 'Seitenleiste schließen' : 'Seitenleiste einblenden')
        : (collapsed ? 'Seitenleiste einblenden' : 'Seitenleiste einklappen'));
    }
    if (closeA) closeA.setAttribute('aria-controls', 'sidebarA');
    if (closeC) closeC.setAttribute('aria-controls', 'sidebarC');
    if (toggleBExpand) toggleBExpand.setAttribute('aria-expanded', String(!collapsed));
    if (themeBtn) themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Zu hellem Theme wechseln' : 'Zu dunklem Theme wechseln');
    if (viewsBtnB) viewsBtnB.setAttribute('aria-expanded', String(!viewsPopoverB.hidden));
    if (wsBtnC) wsBtnC.setAttribute('aria-expanded', String(!wsMenuC.hidden));
    if (moreBtn) moreBtn.setAttribute('aria-expanded', String(!tbMenu.hidden));
    const expOpen = root.dataset.explorer === 'open';
    if (explorerHeadA) explorerHeadA.setAttribute('aria-expanded', String(expOpen));
    if (explorerHeadC) explorerHeadC.setAttribute('aria-expanded', String(expOpen));
    document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
      const active = btn.dataset.tabBtn === root.dataset.tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (gridBtn) gridBtn.setAttribute('aria-expanded', String(!mobileNavGrid.hidden));
  }

  function applyState() {
    root.dataset.dir = dir;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.state = state;

    const mode = contentModeFor(state);
    root.dataset.content = mode;

    userToggledDrawer = false;

    const drawer = isDrawerMode();
    const collapsed = state === 'collapsed';
    root.dataset.collapsed = collapsed ? 'true' : 'false';
    let panelOpen;
    if (drawer) panelOpen = !(state === 'overlay-closed' || collapsed);
    else panelOpen = true;
    root.dataset.panel = panelOpen ? 'open' : 'closed';

    let tab = 'chats';
    if (dir === 'b' && (state === 'files-tab' || state === 'explorer-open')) tab = 'files';
    if (dir === 'c' && isMobile() && (state === 'files-tab' || state === 'explorer-open')) tab = 'files';
    root.dataset.tab = tab;
    document.querySelectorAll('.b-panel').forEach((p) => { p.hidden = p.dataset.tabPanel !== tab; });

    let explorer = 'closed';
    if (dir === 'a') explorer = state === 'explorer-open' ? 'open' : 'closed';
    if (dir === 'c') explorer = 'open';
    root.dataset.explorer = explorer;

    if (state === 'explorer-open') setSplit(50); else resetSplit();

    const query = state === 'search-hits' ? 'review' : state === 'search-empty' ? 'quasar' : '';
    if (searchInputA) searchInputA.value = query;
    if (searchInputB) searchInputB.value = query;
    if (paletteInputC) paletteInputC.value = query;

    renderAll(mode);

    paletteFromState = dir === 'c' && (state === 'search-hits' || state === 'search-empty');
    paletteC.hidden = !paletteFromState;
    if (paletteFromState) {
      paletteResultsC.innerHTML = paletteHTML(runSearch(query));
    }
    viewsPopoverB.hidden = !(dir === 'b' && state === 'tooltip');
    wsMenuC.hidden = !(dir === 'c' && state === 'tooltip');
    tbMenu.hidden = true;
    mobileNavGrid.hidden = true;

    applyRowStateClasses();
    syncAria();

    /* Fokus startet im offenen Drawer (Schließen-Button bzw. erster Fokussierbarer) */
    if (drawer && panelOpen && !paletteFromState) {
      requestAnimationFrame(() => {
        if (isDrawerMode() && root.dataset.panel === 'open') focusDrawer();
      });
    }
    if (paletteFromState) {
      requestAnimationFrame(() => {
        try { paletteInputC.focus({ preventScroll: true }); } catch (_e) { paletteInputC.focus(); }
      });
    }
  }

  /* ---------- Drawer / Panel ---------- */
  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function focusablesIn(scope) {
    if (!scope) return [];
    const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [...scope.querySelectorAll(sel)].filter((el) => !el.closest('[hidden]') && isVisible(el));
  }
  function focusDrawer() {
    const el = currentSidebar();
    if (!el) return;
    let target = el;
    if (isDrawerMode()) {
      const closeBtn = dir === 'a' ? closeA : dir === 'c' ? closeC : toggleB;
      if (closeBtn && isVisible(closeBtn)) target = closeBtn;
      else {
        const first = focusablesIn(el)[0];
        if (first) target = first;
      }
    }
    try { target.focus({ preventScroll: true }); } catch (_e) { target.focus(); }
  }
  function focusReturnTarget(preferred) {
    const sb = currentSidebar();
    const candidates = [preferred, lastDrawerTrigger, panelTrigger];
    for (const cand of candidates) {
      if (cand && isVisible(cand) && (!sb || !sb.contains(cand))) return cand;
    }
    return panelTrigger;
  }
  function setPanelOpen(open, restoreEl) {
    userToggledDrawer = true;
    if (isDrawerMode()) {
      root.dataset.panel = open ? 'open' : 'closed';
      if (open) focusDrawer();
      else {
        const target = focusReturnTarget(restoreEl);
        syncAria();
        if (target) { try { target.focus({ preventScroll: true }); } catch (_e) { target.focus(); } }
        return;
      }
    } else {
      root.dataset.collapsed = open ? 'false' : 'true';
      if (open) focusDrawer();
    }
    syncAria();
  }
  function closeDrawer() {
    if (isDrawerMode() && root.dataset.panel === 'open') {
      setPanelOpen(false, lastDrawerTrigger || panelTrigger);
    }
  }
  function togglePanel(trigger) {
    lastDrawerTrigger = trigger || panelTrigger;
    if (isDrawerMode()) {
      setPanelOpen(root.dataset.panel !== 'open', trigger || panelTrigger);
    } else {
      setPanelOpen(root.dataset.collapsed === 'true', trigger || panelTrigger);
    }
  }
  function syncPanelForViewport() {
    if (userToggledDrawer) { syncAria(); return; }
    const drawer = isDrawerMode();
    if (drawer) {
      root.dataset.panel = (state === 'overlay-closed' || state === 'collapsed') ? 'closed' : 'open';
    } else {
      root.dataset.panel = 'open';
    }
    root.dataset.collapsed = state === 'collapsed' ? 'true' : 'false';
    syncAria();
  }

  /* ---------- Popover-Helfer ---------- */
  function closeAllPopovers(except) {
    [[viewsPopoverB, viewsBtnB], [wsMenuC, wsBtnC], [tbMenu, moreBtn]].forEach(([pop, btn]) => {
      if (pop && pop !== except && !pop.hidden) {
        pop.hidden = true;
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }
    });
  }
  function togglePopover(pop, btn) {
    closeAllPopovers(pop);
    const show = pop.hidden;
    pop.hidden = !show;
    if (btn) btn.setAttribute('aria-expanded', String(show));
  }

  /* ---------- Palette ---------- */
  function openPalette() {
    if (dir !== 'c') return;
    closeAllPopovers();
    paletteFromState = false;
    paletteC.hidden = false;
    paletteInputC.value = '';
    paletteResultsC.innerHTML = paletteHTML(runSearch(''));
    try { paletteInputC.focus({ preventScroll: true }); } catch (_e) { paletteInputC.focus(); }
  }
  function closePalette(returnFocus) {
    paletteC.hidden = true;
    paletteFromState = false;
    if (returnFocus !== false && searchBtnC) {
      try { searchBtnC.focus({ preventScroll: true }); } catch (_e) {}
    }
  }

  /* ---------- Suche inline (A/B) ---------- */
  function renderInlineQuery(query) {
    const q = query.trim();
    let mode;
    let html;
    let hits = '';
    if (!q) {
      mode = contentModeFor(state);
      html = listsHTMLForMode(mode);
      hits = hitsHTMLForMode(mode);
    } else {
      const res = runSearch(q);
      const has = res.bots.length || res.projects.length;
      if (has) {
        mode = 'search-hits';
        html = searchListsHTML(res);
        hits = hitsHTML(res.hits, res.query);
      } else {
        mode = 'search-empty';
        html = searchEmptyHTML(q);
      }
    }
    root.dataset.content = mode;
    ['listsA', 'listsB', 'listsC'].forEach((id) => { const el = $(id); if (el) el.innerHTML = html; });
    ['hitsA', 'hitsB', 'hitsC'].forEach((id) => { const el = $(id); if (el) el.innerHTML = hits; });
  }

  /* ---------- Resize-Griffe ---------- */
  const HANDLES = [
    { el: handleA, dirKey: 'a', def: 288, min: 240, max: 420, label: '288 px' },
    { el: handleB, dirKey: 'b', def: 296, min: 248, max: 440, label: '296 px' },
    { el: handleC, dirKey: 'c', def: 320, min: 260, max: 460, label: '320 px' }
  ];
  function currentWidth() {
    const sb = currentSidebar();
    if (!sb) return 288;
    return Math.round(sb.getBoundingClientRect().width);
  }
  function applyWidth(w) {
    root.style.setProperty('--sidebar-w', Math.round(w) + 'px');
  }
  HANDLES.forEach((h) => {
    if (!h.el) return;
    h.el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (dir !== h.dirKey) return;
      if (isDrawerMode()) return;
      e.preventDefault();
      h.el.classList.add('is-dragging');
      const startX = e.clientX;
      const startW = currentWidth();
      try { h.el.setPointerCapture(e.pointerId); } catch (_e) {}
      const onMove = (ev) => {
        const next = Math.max(h.min, Math.min(h.max, startW + (ev.clientX - startX)));
        applyWidth(next);
        h.el.setAttribute('aria-valuenow', String(Math.round(next)));
      };
      const onUp = () => {
        h.el.classList.remove('is-dragging');
        h.el.removeEventListener('pointermove', onMove);
        h.el.removeEventListener('pointerup', onUp);
        h.el.removeEventListener('pointercancel', onUp);
      };
      h.el.addEventListener('pointermove', onMove);
      h.el.addEventListener('pointerup', onUp);
      h.el.addEventListener('pointercancel', onUp);
    });
    h.el.addEventListener('dblclick', () => {
      if (dir !== h.dirKey || isDrawerMode()) return;
      root.style.removeProperty('--sidebar-w');
      h.el.setAttribute('aria-valuenow', String(h.def));
    });
    h.el.addEventListener('keydown', (e) => {
      if (dir !== h.dirKey || isDrawerMode()) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const cur = currentWidth();
      const next = Math.max(h.min, Math.min(h.max, cur + (e.key === 'ArrowRight' ? 16 : -16)));
      applyWidth(next);
      h.el.setAttribute('aria-valuenow', String(next));
    });
  });

  /* ---------- Splitter C ---------- */
  if (splitterC) {
    splitterC.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (isMobile()) return;
      e.preventDefault();
      splitterC.classList.add('is-dragging');
      const panes = $('cPanes');
      const rect = panes.getBoundingClientRect();
      try { splitterC.setPointerCapture(e.pointerId); } catch (_e) {}
      const onMove = (ev) => {
        const raw = ((ev.clientY - rect.top) / rect.height) * 100;
        const minPct = Math.min(45, Math.max(10, (160 / rect.height) * 100));
        setSplit(Math.max(minPct, Math.min(100 - minPct, raw)));
      };
      const onUp = () => {
        splitterC.classList.remove('is-dragging');
        splitterC.removeEventListener('pointermove', onMove);
        splitterC.removeEventListener('pointerup', onUp);
        splitterC.removeEventListener('pointercancel', onUp);
      };
      splitterC.addEventListener('pointermove', onMove);
      splitterC.addEventListener('pointerup', onUp);
      splitterC.addEventListener('pointercancel', onUp);
    });
    splitterC.addEventListener('dblclick', () => {
      root.style.removeProperty('--split');
      setSplit(64);
    });
    splitterC.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const cur = parseFloat(getComputedStyle(root).getPropertyValue('--split')) || 64;
      setSplit(cur + (e.key === 'ArrowUp' ? -4 : 4));
    });
  }

  /* ---------- Events ---------- */
  backdrop.addEventListener('click', () => {
    if (isDrawerMode() && root.dataset.panel === 'open') {
      setPanelOpen(false, lastDrawerTrigger || panelTrigger);
    }
  });
  panelTrigger.addEventListener('click', () => togglePanel(panelTrigger));
  toggleA.addEventListener('click', () => togglePanel(toggleA));
  toggleC.addEventListener('click', () => togglePanel(toggleC));
  toggleB.addEventListener('click', () => togglePanel(toggleB));
  if (closeA) closeA.addEventListener('click', closeDrawer);
  if (closeC) closeC.addEventListener('click', closeDrawer);
  toggleBExpand.addEventListener('click', () => {
    userToggledDrawer = true;
    root.dataset.collapsed = 'false';
    if (isDrawerMode()) root.dataset.panel = 'open';
    syncAria();
    focusDrawer();
  });
  gridBtn.addEventListener('click', () => {
    const show = mobileNavGrid.hidden;
    mobileNavGrid.hidden = !show;
    gridBtn.setAttribute('aria-expanded', String(show));
    if (show) {
      const first = mobileNavGrid.querySelector('.mobile-nav-cell');
      if (first) { try { first.focus({ preventScroll: true }); } catch (_e) {} }
    }
  });
  mobileNavGrid.addEventListener('click', (e) => {
    const cell = e.target.closest('.mobile-nav-cell');
    if (!cell) return;
    mobileNavGrid.querySelectorAll('.mobile-nav-cell').forEach((c) => c.classList.remove('is-active'));
    cell.classList.add('is-active');
    mobileNavGrid.hidden = true;
    gridBtn.setAttribute('aria-expanded', 'false');
    gridBtn.focus({ preventScroll: true });
  });
  themeBtn.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    root.classList.toggle('dark', theme === 'dark');
    syncAria();
  });
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePopover(tbMenu, moreBtn);
  });
  viewsBtnB.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePopover(viewsPopoverB, viewsBtnB);
  });
  viewsBtnBStrip.addEventListener('click', (e) => {
    e.stopPropagation();
    if (root.dataset.collapsed === 'true') {
      root.dataset.collapsed = 'false';
      if (isDrawerMode()) root.dataset.panel = 'open';
      syncAria();
    }
    closeAllPopovers(viewsPopoverB);
    viewsPopoverB.hidden = false;
    viewsBtnB.setAttribute('aria-expanded', 'true');
  });
  wsBtnC.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePopover(wsMenuC, wsBtnC);
  });
  searchBtnC.addEventListener('click', () => {
    if (!paletteC.hidden) closePalette(true);
    else openPalette();
  });
  paletteEscC.addEventListener('click', () => closePalette(true));
  paletteInputC.addEventListener('input', () => {
    paletteResultsC.innerHTML = paletteHTML(runSearch(paletteInputC.value));
    if (paletteC.hidden) {
      paletteC.hidden = false;
    }
  });
  [searchInputA, searchInputB].forEach((inp) => {
    if (!inp) return;
    inp.addEventListener('input', () => renderInlineQuery(inp.value));
  });

  /* Explorer */
  explorerHeadA.addEventListener('click', () => {
    root.dataset.explorer = root.dataset.explorer === 'open' ? 'closed' : 'open';
    syncAria();
  });
  explorerCollapseA.addEventListener('click', (e) => {
    e.stopPropagation();
    root.dataset.explorer = 'closed';
    syncAria();
  });
  explorerHeadC.addEventListener('click', () => {
    if (isMobile()) return;
    root.dataset.explorer = root.dataset.explorer === 'open' ? 'closed' : 'open';
    syncAria();
  });
  explorerCollapseC.addEventListener('click', (e) => {
    e.stopPropagation();
    root.dataset.explorer = 'closed';
    syncAria();
  });

  /* Tabs */
  document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tabBtn;
      root.dataset.tab = tab;
      document.querySelectorAll('.b-panel').forEach((p) => { p.hidden = p.dataset.tabPanel !== tab; });
      syncAria();
    });
  });

  /* Delegierte Klicks in Listen (Bot/Projekt auf-/zuklappen, Sitzung wählen) */
  document.addEventListener('click', (e) => {
    const botToggle = e.target.closest('.bot-toggle');
    if (botToggle) {
      const row = botToggle.closest('.bot-row');
      const open = row.classList.toggle('is-open');
      botToggle.setAttribute('aria-expanded', String(open));
      return;
    }
    const botChev = e.target.closest('.bot-chev');
    if (botChev) {
      const row = botChev.closest('.bot-row');
      const btn = row.querySelector('.bot-toggle');
      const open = row.classList.toggle('is-open');
      if (btn) btn.setAttribute('aria-expanded', String(open));
      return;
    }
    const projToggle = e.target.closest('.proj-toggle');
    if (projToggle) {
      const row = projToggle.closest('.proj-row');
      const open = row.classList.toggle('is-open');
      projToggle.setAttribute('aria-expanded', String(open));
      return;
    }
    const sessionMain = e.target.closest('.session-main');
    if (sessionMain) {
      const row = sessionMain.closest('.session-row');
      const scope = row.closest('.lists');
      if (scope) {
        scope.querySelectorAll('.session-row.is-active').forEach((r) => r.classList.remove('is-active', 'tick-corners'));
        row.classList.add('is-active', 'tick-corners');
      }
      return;
    }
    const moreRow = e.target.closest('.row-more, .row-archive');
    if (moreRow) {
      if (moreRow.classList.contains('row-archive')) {
        const expanded = moreRow.getAttribute('aria-expanded') === 'true';
        moreRow.setAttribute('aria-expanded', String(!expanded));
      }
      return;
    }
    /* Klick außerhalb schließt Popover */
    if (!viewsPopoverB.hidden && !viewsPopoverB.contains(e.target) && !viewsBtnB.contains(e.target)) {
      viewsPopoverB.hidden = true;
      viewsBtnB.setAttribute('aria-expanded', 'false');
    }
    if (!wsMenuC.hidden && !wsMenuC.contains(e.target) && !wsBtnC.contains(e.target)) {
      wsMenuC.hidden = true;
      wsBtnC.setAttribute('aria-expanded', 'false');
    }
    if (!tbMenu.hidden && !tbMenu.contains(e.target) && !moreBtn.contains(e.target)) {
      tbMenu.hidden = true;
      moreBtn.setAttribute('aria-expanded', 'false');
    }
    if (!paletteC.hidden && !paletteFromState && !paletteC.contains(e.target) && !searchBtnC.contains(e.target)) {
      closePalette(false);
    }
  });

  /* Tastatur */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!paletteC.hidden) { closePalette(true); return; }
      if (!viewsPopoverB.hidden) { viewsPopoverB.hidden = true; viewsBtnB.setAttribute('aria-expanded', 'false'); viewsBtnB.focus(); return; }
      if (!wsMenuC.hidden) { wsMenuC.hidden = true; wsBtnC.setAttribute('aria-expanded', 'false'); wsBtnC.focus(); return; }
      if (!tbMenu.hidden) { tbMenu.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); moreBtn.focus(); return; }
      if (!mobileNavGrid.hidden) { mobileNavGrid.hidden = true; gridBtn.setAttribute('aria-expanded', 'false'); gridBtn.focus(); return; }
      if (isDrawerMode() && root.dataset.panel === 'open') {
        setPanelOpen(false, lastDrawerTrigger || panelTrigger);
        return;
      }
    }
    /* Einfache Fokusfalle für den offenen Drawer (angedeutet) */
    if (e.key === 'Tab' && isDrawerMode() && root.dataset.panel === 'open') {
      const sb = currentSidebar();
      const items = focusablesIn(sb);
      if (!items.length) {
        e.preventDefault();
        if (sb) sb.focus();
        return;
      }
      const active = document.activeElement;
      const idx = items.indexOf(active);
      if (idx === -1) {
        e.preventDefault();
        items[0].focus();
        return;
      }
      if (e.shiftKey && idx === 0) {
        e.preventDefault();
        items[items.length - 1].focus();
        return;
      }
      if (!e.shiftKey && idx === items.length - 1) {
        e.preventDefault();
        items[0].focus();
        return;
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dir === 'c') {
        if (paletteC.hidden) openPalette();
        else { paletteInputC.focus(); paletteInputC.select(); }
      } else {
        const inp = dir === 'a' ? searchInputA : searchInputB;
        if (inp) { inp.focus(); inp.select(); }
      }
    }
  });

  /* Viewport-Wechsel (Galerie skaliert den iframe) */
  window.addEventListener('resize', syncPanelForViewport);
  if (window.matchMedia) {
    try {
      const mq = window.matchMedia(DRAWER_MQ);
      if (mq.addEventListener) mq.addEventListener('change', syncPanelForViewport);
    } catch (_e) {}
  }

  /* ---------- Init ---------- */
  if (params.get('embed') === '1') {
    root.dataset.embed = '1';
  }
  renderTrees();
  applyState();
  /* Booting-Flag erst nach dem ersten gerenderten Frame entfernen,
     damit Theme-/State-Wechsel beim Laden keine Übergänge abspielen. */
  if (window.requestAnimationFrame) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { root.removeAttribute('data-booting'); });
    });
  } else {
    root.removeAttribute('data-booting');
  }
})();
