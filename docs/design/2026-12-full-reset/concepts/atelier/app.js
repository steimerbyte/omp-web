/* Atelier — Interaktion für den offline Click-Dummy (kein Framework, keine Netzwerkzugriffe). */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var html = document.documentElement;
  var main = $('#main');
  var library = $('#library');
  var mobileTop = $('#mobile-top');
  var mobileQuery = window.matchMedia('(max-width: 860px)');
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  var SCREENS = ['chat', 'nav', 'calendar', 'settings'];
  var TODAY = '2026-12-21';
  var MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  var WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  var currentScreen = 'chat';
  var currentTheme = 'dark';
  var openOverlay = null; // null | 'event' | 'palette'
  var drawerOpen = false;
  var lastFocus = null;
  var currentEvent = null;
  var toastTimer = null;
  var draftCount = 0;

  /* ---------- Helfer ---------- */
  function prefersReduced() {
    return reduceQuery.matches || html.classList.contains('reduce-motion');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad2(m + 1) + '-' + pad2(d); }
  function parseIso(s) {
    var p = s.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function formatDayShort(s) {
    var d = parseIso(s);
    return WEEKDAYS_SHORT[d.getDay()] + ', ' + d.getDate() + '. ' + MONTHS_SHORT[d.getMonth()];
  }
  function formatDayLong(s) {
    var d = parseIso(s);
    return WEEKDAYS_SHORT[d.getDay()] + ', ' + d.getDate() + '. ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function isoWeek(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function timeNow() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function focusables(root) {
    return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter(function (el) {
        return el.getClientRects().length > 0 && !el.closest('[inert]') && !el.hidden;
      });
  }
  function trapTab(e, root) {
    var items = focusables(root);
    if (!items.length) { e.preventDefault(); return; }
    var first = items[0];
    var last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
      e.preventDefault(); first.focus();
    }
  }

  /* ---------- Toast ---------- */
  function showToast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { t.hidden = true; }, 2400);
  }

  /* ---------- URL & Theme ---------- */
  function updateUrl() {
    try {
      var url = new URL(window.location.href);
      url.searchParams.set('screen', currentScreen);
      url.searchParams.set('theme', currentTheme);
      window.history.replaceState(null, '', url.toString());
    } catch (err) { /* file:// in manchen Browsern: URL bleibt dann unverändert. */ }
  }

  function setTheme(theme, opts) {
    opts = opts || {};
    currentTheme = theme === 'light' ? 'light' : 'dark';
    html.setAttribute('data-theme', currentTheme);
    $$('[data-set-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-theme') === currentTheme));
    });
    $$('[data-theme-toggle]').forEach(function (b) {
      var label = currentTheme === 'dark' ? 'Zu hellem Papier wechseln' : 'Zum Nachtstudio wechseln';
      b.setAttribute('aria-label', label);
      b.setAttribute('title', label);
    });
    if (opts.updateUrl !== false) updateUrl();
    if (opts.announce) showToast(currentTheme === 'dark' ? 'Nachtstudio aktiv' : 'Warmes Papier aktiv');
  }
  function toggleTheme() {
    setTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  /* ---------- Overlay-/Inert-Verwaltung ---------- */
  function syncLibraryInert() {
    if (openOverlay) { library.inert = true; return; }
    if (!mobileQuery.matches) { library.inert = false; return; }
    library.inert = !drawerOpen;
  }
  function markBackgroundInert(on) {
    main.inert = on;
    mobileTop.inert = on;
    if (on) library.inert = true; else syncLibraryInert();
  }

  /* ---------- Screen-Wechsel ---------- */
  function setScreen(name, opts) {
    opts = opts || {};
    if (SCREENS.indexOf(name) === -1) name = 'chat';
    if (drawerOpen) closeDrawer(false);
    currentScreen = name;
    document.body.dataset.screen = name;

    SCREENS.forEach(function (n) {
      var sec = document.getElementById('screen-' + n);
      if (!sec) return;
      var active = n === name;
      sec.hidden = !active;
      sec.classList.toggle('is-active', active);
      if (active) {
        sec.classList.remove('is-entering');
        void sec.offsetWidth;
        sec.classList.add('is-entering');
        window.setTimeout(function () { sec.classList.remove('is-entering'); }, 900);
      }
    });

    $$('.area-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-goto') === name;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
    var sessionBtn = $('.session[data-goto="chat"]');
    if (sessionBtn) {
      var chatActive = name === 'chat';
      sessionBtn.classList.toggle('is-active', chatActive);
      if (chatActive) sessionBtn.setAttribute('aria-current', 'true'); else sessionBtn.removeAttribute('aria-current');
    }

    if (opts.updateUrl !== false) updateUrl();
    if (opts.scroll !== false) {
      if (mobileQuery.matches) window.scrollTo(0, 0); else main.scrollTo(0, 0);
    }
    if (opts.focus !== false) {
      var heading = $('#screen-' + name + ' h1');
      if (heading) heading.focus({ preventScroll: true });
    }
  }

  /* ---------- Mobiler Bibliotheks-Drawer ---------- */
  function openDrawer() {
    if (!mobileQuery.matches) return;
    if (openOverlay) return;
    drawerOpen = true;
    document.body.classList.add('drawer-open');
    document.body.classList.add('no-scroll');
    $('#drawer-scrim').hidden = false;
    library.inert = false;
    main.inert = true;
    mobileTop.inert = true;
    $('#btn-menu').setAttribute('aria-expanded', 'true');
    window.requestAnimationFrame(function () {
      var closeBtn = $('[data-close-drawer]', library);
      if (closeBtn) closeBtn.focus();
    });
  }
  function closeDrawer(restore) {
    if (!drawerOpen) return;
    drawerOpen = false;
    document.body.classList.remove('drawer-open');
    document.body.classList.remove('no-scroll');
    $('#drawer-scrim').hidden = true;
    main.inert = false;
    mobileTop.inert = false;
    syncLibraryInert();
    $('#btn-menu').setAttribute('aria-expanded', 'false');
    if (restore !== false) {
      var target = $('#btn-menu');
      if (target) target.focus({ preventScroll: true });
    }
  }

  /* ---------- Befehlspalette ---------- */
  function visibleCommands() {
    return $$('#palette-list .cmd-btn').filter(function (b) { return !b.hidden; });
  }
  function filterPalette(q) {
    var term = String(q || '').trim().toLowerCase();
    var visible = 0;
    $$('#palette-list .cmd-btn').forEach(function (btn) {
      var hay = (btn.textContent + ' ' + (btn.getAttribute('data-keywords') || '')).toLowerCase();
      var match = !term || hay.indexOf(term) !== -1;
      btn.hidden = !match;
      if (match) visible += 1;
    });
    var empty = $('#palette-empty');
    if (empty) empty.hidden = visible > 0;
  }
  function openPalette() {
    if (openOverlay) return;
    if (drawerOpen) closeDrawer(false);
    lastFocus = document.activeElement;
    var ov = $('#palette-overlay');
    ov.hidden = false;
    openOverlay = 'palette';
    document.body.classList.add('no-scroll');
    markBackgroundInert(true);
    var input = $('#palette-input');
    input.value = '';
    filterPalette('');
    window.requestAnimationFrame(function () { input.focus(); });
  }
  function closePalette(restore) {
    if (openOverlay !== 'palette') return;
    $('#palette-overlay').hidden = true;
    openOverlay = null;
    document.body.classList.remove('no-scroll');
    markBackgroundInert(false);
    if (restore !== false && lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
  }
  function runCommand(cmd) {
    closePalette(false);
    if (cmd === 'theme') {
      toggleTheme();
      var heading = $('#screen-' + currentScreen + ' h1');
      if (heading) heading.focus({ preventScroll: true });
      showToast(currentTheme === 'dark' ? 'Nachtstudio aktiv' : 'Warmes Papier aktiv');
    } else if (SCREENS.indexOf(cmd) !== -1) {
      setScreen(cmd, { focus: true });
    }
  }

  /* ---------- Kalender ---------- */
  var EVENTS = {
    '2026-12-21': [
      { id: 'e1', time: '10:00', end: '11:00', title: 'Design-Review omp-web', short: 'Design-Review', cat: 'accent', meta: 'Studio · Videocall', project: 'omp-web', people: 'Ben, Ada, Konzept-Team', desc: 'Atelier-Konzept, Typografie und Kontraste gemeinsam prüfen. Fokus: Lesbarkeit bei langen Sitzungen und ruhige Hierarchie im Transkript.' },
      { id: 'e2', time: '13:30', end: '14:15', title: 'Atelier-Sprechstunde', short: 'Sprechstunde', cat: 'indigo', meta: 'Bibliothek · Raum 2', project: 'omp-web', people: 'Ben, Redaktion', desc: 'Offene Runde für Fragen zur neuen Papierfläche: Abstände, Serifengrößen und der Kalender als Terminheft.' },
      { id: 'e3', time: '16:00', end: '16:30', title: 'Tests & Gates', short: 'Tests & Gates', cat: 'sage', meta: 'Terminal · automatisch', project: 'omp-web', people: 'Ada, Test-Gate', desc: 'Kontraste, Fokus-Ringe, reduzierte Bewegung und mobile Touch-Ziele vor dem Feierabend noch einmal prüfen.' }
    ],
    '2026-12-22': [
      { id: 'e4', time: '09:30', end: '11:00', title: 'Sprint-Planung', cat: 'indigo', meta: 'Studio · großer Tisch', project: 'omp-web', people: 'Ben, Ada, Scout', desc: 'Die nächsten Redesign-Scheiben schneiden: Register, Composer und die Übergänge zwischen den Ausgaben.' }
    ],
    '2026-12-23': [
      { id: 'e5', time: '08:00', end: '08:45', title: 'Redaktionsschluss Newsletter', short: 'Redaktion', cat: 'amber', meta: 'Newsletter KI-Tools', project: 'StarSearch', people: 'Redakteur, Ada', desc: 'RSS-Prüfung, Kuratierung der Top-Meldungen und Versand der Ausgabe „KI-Tools“ um 08:00.' }
    ],
    '2026-12-24': [
      { id: 'e6', time: 'ganztägig', end: '', title: 'Winterpause', cat: 'sage', meta: 'Studio geschlossen', project: 'omp-web', people: 'Alle', desc: 'Ruhige Feiertage. Der Redaktionsplan pausiert bis zum 4. Januar.' }
    ],
    '2026-12-30': [
      { id: 'e7', time: '15:00', end: '16:30', title: 'Jahresrückblick', short: 'Rückblick', cat: 'indigo', meta: 'Studio · am Fenster', project: 'omp-web', people: 'Ben, Ada', desc: 'Was hat 2026 getragen, was kommt mit ins neue Jahr? Notizen für die Januar-Ausgabe sammeln.' }
    ],
    '2027-01-07': [
      { id: 'e8', time: '11:00', end: '12:00', title: 'Konzept-Review', cat: 'accent', meta: 'Studio · Videocall', project: 'omp-web', people: 'Ben, Ada, Konzept-Team', desc: 'Erste Rückmeldung aus dem Alltag mit Atelier: Wo trägt die Ruhe, wo fehlt Dichte?' }
    ],
    '2027-01-11': [
      { id: 'e9', time: '09:00', end: '09:30', title: 'Wochenstart', cat: 'sage', meta: 'Bibliothek', project: 'omp-web', people: 'Team', desc: 'Kurze Runde: Was liegt an, was bleibt bewusst liegen?' }
    ]
  };
  var calView = new Date(2026, 11, 1);
  var calSelected = TODAY;

  function findEvent(id) {
    var dates = Object.keys(EVENTS);
    for (var i = 0; i < dates.length; i += 1) {
      var list = EVENTS[dates[i]];
      for (var j = 0; j < list.length; j += 1) {
        if (list[j].id === id) return { event: list[j], date: dates[i] };
      }
    }
    return null;
  }

  function renderCalendar() {
    var y = calView.getFullYear();
    var m = calView.getMonth();
    var label = MONTHS[m] + ' ' + y;
    $('#cal-kicker').textContent = label;
    $('#cal-month-title').textContent = label;
    var first = new Date(y, m, 1);
    var offset = (first.getDay() + 6) % 7;
    var start = new Date(y, m, 1 - offset);
    var end = new Date(y, m, 1 - offset + 41);
    $('#cal-month-meta').textContent = '6-Wochen-Raster · KW ' + pad2(isoWeek(start)) + '–' + pad2(isoWeek(end));

    var cells = '';
    for (var i = 0; i < 42; i += 1) {
      var d = new Date(y, m, 1 - offset + i);
      var ds = iso(d.getFullYear(), d.getMonth(), d.getDate());
      var dayEvents = EVENTS[ds] || [];
      var outside = d.getMonth() !== m;
      var today = ds === TODAY;
      var selected = ds === calSelected;
      var aria = d.getDate() + '. ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' +
        (dayEvents.length ? dayEvents.length + (dayEvents.length === 1 ? ' Termin' : ' Termine') : 'keine Termine');
      var pills = dayEvents.slice(0, 3).map(function (ev) {
        return '<span class="event-pill cat-' + esc(ev.cat) + '">' + esc(ev.short || ev.title) + '</span>';
      }).join('');
      var dots = dayEvents.slice(0, 3).map(function (ev) {
        return '<span class="day-dot cat-' + esc(ev.cat) + '"></span>';
      }).join('');
      cells += '<button type="button" class="cal-day' + (outside ? ' is-outside' : '') + (today ? ' is-today' : '') + (selected ? ' is-selected' : '') + '"' +
        ' data-date="' + ds + '" aria-pressed="' + (selected ? 'true' : 'false') + '" aria-label="' + esc(aria) + '">' +
        '<span class="day-head"><span class="day-num">' + d.getDate() + '</span>' + (today ? '<span class="today-label">Heute</span>' : '') + '</span>' +
        '<span class="day-events">' + pills + '</span>' +
        '<span class="day-dots" aria-hidden="true">' + dots + '</span>' +
        '</button>';
    }
    $('#cal-grid').innerHTML = cells;
  }

  function agendaPeople(people) {
    return String(people).split(',').slice(0, 2).join(',').trim();
  }
  function renderAgenda(date) {
    var titleEl = $('#agenda-date-title');
    var countEl = $('#agenda-count');
    var listEl = $('#agenda-list');
    if (!date) {
      titleEl.textContent = 'Wähle einen Tag';
      countEl.textContent = '';
      listEl.innerHTML = '<p class="agenda-empty">Wähle einen Tag im Monat, um seine Termine zu sehen.</p>';
      return;
    }
    titleEl.textContent = (date === TODAY ? 'Heute · ' : '') + formatDayShort(date);
    var list = EVENTS[date] || [];
    countEl.textContent = list.length === 1 ? '1 Termin' : list.length + ' Termine';
    if (!list.length) {
      listEl.innerHTML = '<p class="agenda-empty">Keine Termine an diesem Tag. Der Kopf bleibt frei für anderes.</p>';
      return;
    }
    listEl.innerHTML = list.map(function (ev) {
      return '<button type="button" class="event-btn" data-event-id="' + esc(ev.id) + '" data-date="' + esc(date) + '">' +
        '<span class="event-time"><span>' + esc(ev.time) + '</span>' + (ev.end ? '<span class="end">' + esc(ev.end) + '</span>' : '') + '</span>' +
        '<span class="event-title"><span class="event-dot cat-' + esc(ev.cat) + '"></span>' + esc(ev.title) + '</span>' +
        '<span class="event-meta">' + esc(ev.meta) + ' · ' + esc(agendaPeople(ev.people)) + '</span>' +
        '</button>';
    }).join('');
  }

  function selectDay(date, focus) {
    calSelected = date;
    renderCalendar();
    renderAgenda(date);
    if (focus) {
      var btn = $('#cal-grid .cal-day[data-date="' + date + '"]');
      if (btn) btn.focus({ preventScroll: true });
    }
  }
  function jumpToDate(date) {
    var d = parseIso(date);
    calView = new Date(d.getFullYear(), d.getMonth(), 1);
    selectDay(date, true);
  }
  function shiftMonth(delta) {
    calView = new Date(calView.getFullYear(), calView.getMonth() + delta, 1);
    calSelected = null;
    renderCalendar();
    renderAgenda(null);
  }
  function goToday() {
    calView = new Date(2026, 11, 1);
    selectDay(TODAY, true);
  }
  function addNewEvent() {
    var date = calSelected || TODAY;
    var d = parseIso(date);
    calView = new Date(d.getFullYear(), d.getMonth(), 1);
    calSelected = date;
    draftCount += 1;
    var id = 'draft-' + draftCount;
    if (!EVENTS[date]) EVENTS[date] = [];
    EVENTS[date].push({
      id: id, time: '17:00', end: '17:30', title: 'Neuer Termin', cat: 'accent',
      meta: 'Noch ohne Ort', project: 'omp-web', people: 'Ben',
      desc: 'Entwurf für einen neuen Termin. Im Atelier-Dummy bleibt er bis zum Neuladen erhalten.'
    });
    renderCalendar();
    renderAgenda(date);
    openEventDialog(id);
  }

  function openEventDialog(id) {
    var res = findEvent(id);
    if (!res) return;
    currentEvent = res;
    lastFocus = document.activeElement;
    var ev = res.event;
    $('#ev-dot').className = 'event-dot cat-' + ev.cat;
    $('#ev-kicker').textContent = 'Termin · ' + formatDayLong(res.date);
    $('#ev-title').textContent = ev.title;
    $('#ev-desc').textContent = ev.desc;
    $('#ev-time').textContent = ev.end ? ev.time + ' – ' + ev.end : ev.time;
    $('#ev-place').textContent = ev.meta;
    $('#ev-project').textContent = ev.project;
    $('#ev-people').textContent = ev.people;
    $('#event-dialog').hidden = false;
    openOverlay = 'event';
    document.body.classList.add('no-scroll');
    markBackgroundInert(true);
    window.requestAnimationFrame(function () {
      var closeBtn = $('#ev-close');
      if (closeBtn) closeBtn.focus();
    });
  }
  function closeEventDialog(restore) {
    if (openOverlay !== 'event') return;
    $('#event-dialog').hidden = true;
    openOverlay = null;
    document.body.classList.remove('no-scroll');
    markBackgroundInert(false);
    if (restore !== false && lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    currentEvent = null;
  }

  /* ---------- Einstellungen ---------- */
  function markSaved() {
    var el = $('#saved-state');
    if (el) el.textContent = 'Gespeichert · gerade eben';
  }
  function jumpToSection(id, link) {
    var sec = document.getElementById(id);
    if (!sec) return;
    $$('.index-link').forEach(function (l) {
      if (l === link) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
    });
    sec.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' });
    sec.focus({ preventScroll: true });
  }
  function insertPhrase(phrase) {
    var input = $('#composer-input');
    if (!input) return;
    input.value = phrase;
    setScreen('chat', { focus: false });
    input.focus();
    try { input.setSelectionRange(phrase.length, phrase.length); } catch (err) { /* egal */ }
    showToast('Quick Phrase in die Notizleiste gesetzt');
  }

  /* ---------- Composer ---------- */
  var TOOL_PRESETS = ['read · edit · bash', 'read · edit · bash · task', 'Nur lesen'];
  var toolIndex = 0;
  function updateToolsLabel() {
    var t = TOOL_PRESETS[toolIndex];
    var a = $('#tool-label');
    var b = $('#mobile-tools-meta');
    if (a) a.textContent = t;
    if (b) b.textContent = t;
  }
  function sendComposer() {
    var ta = $('#composer-input');
    if (!ta) return;
    var text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    var wrap = document.createElement('div');
    wrap.className = 'turn-user turn-user-new';
    var meta = document.createElement('div');
    meta.className = 'turn-meta';
    var dot = document.createElement('span');
    dot.className = 'meta-dot';
    var label = document.createElement('span');
    label.textContent = 'Du · ' + timeNow();
    meta.appendChild(dot);
    meta.appendChild(label);
    var note = document.createElement('div');
    note.className = 'user-note';
    note.textContent = text;
    wrap.appendChild(meta);
    wrap.appendChild(note);
    $('#chat-transcript').appendChild(wrap);
    ta.value = '';
    ta.focus();
    showToast('Notiz an omp angehängt');
    window.requestAnimationFrame(function () {
      if (mobileQuery.matches) {
        wrap.scrollIntoView({ block: 'center', behavior: prefersReduced() ? 'auto' : 'smooth' });
      } else {
        main.scrollTo({ top: main.scrollHeight, behavior: prefersReduced() ? 'auto' : 'smooth' });
      }
    });
  }

  /* ---------- Globale Klick-Delegation ---------- */
  document.addEventListener('click', function (e) {
    var target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    var goto = target.closest('[data-goto]');
    if (goto) { setScreen(goto.getAttribute('data-goto'), { focus: true }); return; }

    if (target.closest('[data-open-palette]')) { openPalette(); return; }
    if (target.closest('[data-theme-toggle]')) { toggleTheme(); return; }

    var setTh = target.closest('[data-set-theme]');
    if (setTh) { setTheme(setTh.getAttribute('data-set-theme')); markSaved(); return; }

    if (target.closest('[data-close-drawer]')) { closeDrawer(true); return; }
    if (target.closest('#btn-menu')) { openDrawer(); return; }
    if (target.closest('#drawer-scrim')) { closeDrawer(true); return; }

    var cmd = target.closest('[data-cmd]');
    if (cmd) { runCommand(cmd.getAttribute('data-cmd')); return; }

    var evBtn = target.closest('[data-event-id]');
    if (evBtn) { openEventDialog(evBtn.getAttribute('data-event-id')); return; }

    var dayBtn = target.closest('.cal-day');
    if (dayBtn) { selectDay(dayBtn.getAttribute('data-date'), true); return; }
    if (target.closest('#cal-prev')) { shiftMonth(-1); return; }
    if (target.closest('#cal-next')) { shiftMonth(1); return; }
    if (target.closest('#cal-today')) { goToday(); return; }
    if (target.closest('#btn-new-event')) { addNewEvent(); return; }

    if (target.closest('#ev-close') || target.closest('#ev-close-btn')) { closeEventDialog(true); return; }
    if (target.closest('#ev-day-btn')) {
      if (currentEvent) {
        var date = currentEvent.date;
        closeEventDialog(false);
        jumpToDate(date);
      }
      return;
    }

    var phrase = target.closest('[data-phrase]');
    if (phrase) { insertPhrase(phrase.getAttribute('data-phrase')); return; }

    var idx = target.closest('[data-index-target]');
    if (idx) { jumpToSection(idx.getAttribute('data-index-target'), idx); return; }

    if (target.closest('#btn-send')) { sendComposer(); return; }
    if (target.closest('#btn-tools')) {
      toolIndex = (toolIndex + 1) % TOOL_PRESETS.length;
      updateToolsLabel();
      showToast('Tool-Preset: ' + TOOL_PRESETS[toolIndex]);
      return;
    }
    var think = target.closest('#btn-think');
    if (think) {
      think.setAttribute('aria-pressed', think.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      return;
    }
  });

  /* ---------- Overlay-Hintergrund, Paletten-Steuerung, Tastatur ---------- */
  $('#event-dialog').addEventListener('click', function (e) {
    if (e.target === this) closeEventDialog(true);
  });
  $('#palette-overlay').addEventListener('click', function (e) {
    if (e.target === this) closePalette(true);
  });

  $('#palette-input').addEventListener('input', function () { filterPalette(this.value); });
  $('#palette-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      var first = visibleCommands()[0];
      if (first) first.click();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      var cmd = visibleCommands()[0];
      if (cmd) cmd.focus();
    }
  });
  $('#palette-list').addEventListener('keydown', function (e) {
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'ArrowLeft'].indexOf(e.key) === -1) return;
    var btns = visibleCommands();
    if (!btns.length) return;
    var current = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowLeft') {
      if (current === 0) { e.preventDefault(); $('#palette-input').focus(); }
      return;
    }
    e.preventDefault();
    var next = current;
    if (e.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % btns.length;
    else if (e.key === 'ArrowUp') next = current < 0 ? btns.length - 1 : (current - 1 + btns.length) % btns.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = btns.length - 1;
    btns[next].focus();
  });

  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (openOverlay === 'palette') closePalette(true); else if (!openOverlay) openPalette();
      return;
    }
    if (e.key === 'Escape') {
      if (openOverlay === 'palette') { e.preventDefault(); closePalette(true); }
      else if (openOverlay === 'event') { e.preventDefault(); closeEventDialog(true); }
      else if (drawerOpen) { e.preventDefault(); closeDrawer(true); }
      return;
    }
    if (e.key === 'Tab') {
      if (openOverlay === 'palette') trapTab(e, $('#palette-overlay .palette'));
      else if (openOverlay === 'event') trapTab(e, $('#event-dialog .dialog'));
      else if (drawerOpen) trapTab(e, library);
    }
  });

  /* ---------- Formulare & Einstellungen ---------- */
  $$('[data-setting]').forEach(function (el) {
    el.addEventListener('change', markSaved);
  });
  var switchSerif = $('#switch-serif');
  if (switchSerif) {
    switchSerif.addEventListener('change', function () {
      html.classList.toggle('sans-display', !switchSerif.checked);
      markSaved();
    });
  }
  var switchMotion = $('#switch-motion');
  if (switchMotion) {
    switchMotion.addEventListener('change', function () {
      html.classList.toggle('reduce-motion', switchMotion.checked);
      markSaved();
    });
  }
  var composerInput = $('#composer-input');
  if (composerInput) {
    composerInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendComposer();
      }
    });
  }

  /* ---------- Viewport-Wechsel ---------- */
  function handleViewportChange() {
    if (!mobileQuery.matches && drawerOpen) closeDrawer(false);
    syncLibraryInert();
  }
  if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', handleViewportChange);
  else if (mobileQuery.addListener) mobileQuery.addListener(handleViewportChange);

  /* ---------- Initialisierung ---------- */
  var params = new URLSearchParams(window.location.search);
  var requested = params.get('screen');
  currentScreen = SCREENS.indexOf(requested) !== -1 ? requested : 'chat';
  currentTheme = html.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

  setTheme(currentTheme, { updateUrl: false });
  renderCalendar();
  renderAgenda(calSelected);
  updateToolsLabel();
  setScreen(currentScreen, { updateUrl: false, focus: false, scroll: false });
  syncLibraryInert();
})();
