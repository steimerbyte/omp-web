/* Kairos — interaktiver Click-Dummy (offline, keine Abhängigkeiten) */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };

  var htmlEl = document.documentElement;
  var bodyEl = document.body;
  var registerOverlay = $('#registerOverlay');
  var eventOverlay = $('#eventOverlay');
  var registerBtn = $('.register-btn');
  var projectBtn = $('#projectBtn');
  var projectMenu = $('#projectMenu');
  var themeToggle = $('#themeToggle');
  var searchInput = $('#searchInput');
  var mobileSearch = $('#mobileSearch');
  var mobileSearchInput = $('#mobileSearchInput');
  var searchToggle = $('#searchToggle');
  var regContent = $('#regContent');
  var setMain = $('#setMain');
  var setPanelTitle = $('#setPanelTitle');
  var streamScroll = $('#streamScroll');
  var composerText = $('#composerText');
  var composer = $('#composer');
  var dlgKicker = $('#dlgKicker');
  var dlgTitle = $('#dlgTitle');
  var dlgRows = $('#dlgRows');
  var dlgToggle = $('#dlgToggle');
  var dlgToggleLabel = $('#dlgToggleLabel');
  var dlgClose = $('#dlgClose');
  var dlgCta = $('#dlgCta');
  var searchEmpty = $('#searchEmpty');

  var SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];
  var BASE_SCREENS = ['chat', 'calendar', 'settings', 'login'];
  var state = { screen: 'chat', baseScreen: 'chat' };
  var activeOverlay = null;
  var currentSetTab = 'models';
  var currentRegTab = 'sessions';
  var currentDialogKey = null;

  var EVENTS = {
    'design-review': {
      kicker: 'Termin · 14:00–15:00 · Arbeit',
      title: 'Design-Review omp-web',
      rows: [
        ['Kalender', 'Arbeit · omp-web'],
        ['Ort', 'Videocall · Jitsi'],
        ['Teilnehmende', 'Benjamin, Ada, qa-validator'],
        ['Notiz', 'Kairos-Tagesbuch abnehmen: Kalenderstreifen, Run-Collapse und Mobile-Composer prüfen.'],
        ['Sitzung', 'Sidebar Split-Pane · Explorer-Overlay mobil']
      ],
      toggle: { key: 'reminder-design', label: 'Erinnerung 15 Minuten vorher', on: true },
      cta: 'Zum Tagesbuch'
    },
    'sprint': {
      kicker: 'Termin · 16:30–17:30 · Planung',
      title: 'Sprint-Planung',
      rows: [
        ['Kalender', 'Arbeit · omp-web'],
        ['Ort', 'Meetingraum 2 / Jitsi'],
        ['Teilnehmende', 'Benjamin, Ada, ops'],
        ['Notiz', 'KW 52–53: Kalender-Wafer, Mobile-Register, Release-Check und Newsletter-Ausgabe 43 planen.']
      ],
      toggle: { key: 'reminder-sprint', label: 'Erinnerung 15 Minuten vorher', on: true },
      cta: 'Zum Tagesbuch'
    },
    'newsletter': {
      kicker: 'Geplanter Lauf · jeden Montag 08:00',
      title: 'Newsletter KI-Tools',
      rows: [
        ['Aufgabe', 'Newsletter KI-Tools'],
        ['Zeitplan', 'Mo 08:00 · Europe/Berlin'],
        ['Letzter Lauf', 'Heute, 08:00–08:02 · erfolgreich'],
        ['Nächster Lauf', 'Mo, 28. Dez · 08:00 · Ausgabe 43'],
        ['Modell', 'claude-sonnet-4-5 · Rolle smol']
      ],
      toggle: { key: 'newsletter', label: 'Wiederholung aktiv', on: true },
      cta: 'Zum Tagesbuch'
    },
    'cleanup': {
      kicker: 'Geplanter Lauf · täglich 03:30',
      title: 'Session-Cleanup',
      rows: [
        ['Aufgabe', 'Session-Cleanup'],
        ['Zeitplan', 'Täglich 03:30 · Europe/Berlin'],
        ['Letzter Lauf', 'Heute, 03:30–03:31 · erfolgreich'],
        ['Nächster Lauf', 'Di, 22. Dez · 03:30'],
        ['Umfang', 'Sitzungen älter als 30 Tage, Logs älter als 14 Tage']
      ],
      toggle: { key: 'cleanup', label: 'Wiederholung aktiv', on: true },
      cta: 'Zum Tagesbuch'
    },
    'digest': {
      kicker: 'Geplanter Lauf · jeden Freitag 17:00',
      title: 'StarSearch Digest',
      rows: [
        ['Aufgabe', 'StarSearch Digest'],
        ['Zeitplan', 'Fr 17:00 · pausiert'],
        ['Letzter Lauf', 'Fr, 18. Dez · 17:00–17:03 · erfolgreich'],
        ['Nächster Lauf', '— (pausiert)'],
        ['Projekt', 'StarSearch · feat/ranking']
      ],
      toggle: { key: 'digest', label: 'Wiederholung aktiv', on: false },
      cta: 'Zum Tagesbuch'
    }
  };
  var TASK_KEYS = ['newsletter', 'cleanup', 'digest'];

  /* ---------- URL & Theme ---------- */
  function updateURL() {
    try {
      var u = new URL(location.href);
      u.searchParams.set('screen', state.screen);
      u.searchParams.set('theme', htmlEl.dataset.theme);
      history.replaceState(null, '', u.pathname + u.search);
    } catch (e) { /* file:// ohne History-API: Zustand bleibt im DOM */ }
  }

  function syncThemeUI() {
    var isDark = htmlEl.dataset.theme === 'dark';
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', isDark ? 'Zu Leinen (hell) wechseln' : 'Zu Espresso (dunkel) wechseln');
      themeToggle.title = isDark ? 'Leinen (hell)' : 'Espresso (dunkel)';
    }
    $$('[data-theme-set]').forEach(function (b) {
      if (b.dataset.themeSet === 'auto') { b.setAttribute('aria-pressed', 'false'); return; }
      b.setAttribute('aria-pressed', String(b.dataset.themeSet === htmlEl.dataset.theme));
    });
  }

  function setTheme(theme) {
    htmlEl.dataset.theme = theme === 'light' ? 'light' : 'dark';
    syncThemeUI();
    updateURL();
  }

  /* ---------- Overlays mit Fokusfalle ---------- */
  function getFocusable(root) {
    return $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', root).filter(function (el) {
      if (el.closest('[hidden]')) return false;
      if (el.checkVisibility) return el.checkVisibility({ checkVisibilityCSS: true });
      return el.offsetWidth > 0 || el.offsetHeight > 0;
    });
  }

  function syncBackgroundInert() {
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'TEMPLATE') continue;
      if (activeOverlay && el !== activeOverlay) {
        el.setAttribute('aria-hidden', 'true');
        el.inert = true;
      } else {
        el.removeAttribute('aria-hidden');
        el.inert = false;
      }
    }
  }

  function openOverlay(ov, focusEl, returnFocusEl) {
    if (!ov) return;
    if (activeOverlay && activeOverlay !== ov) hideOverlayInstant(activeOverlay);
    if (ov._hideTimer) { clearTimeout(ov._hideTimer); ov._hideTimer = null; }
    ov._returnFocus = returnFocusEl || (document.activeElement !== bodyEl ? document.activeElement : null);
    ov.hidden = false;
    ov.removeAttribute('aria-hidden');
    ov.inert = false;
    void ov.offsetWidth;
    requestAnimationFrame(function () { ov.classList.add('is-open'); });
    activeOverlay = ov;
    syncBackgroundInert();
    var target = focusEl || $('[data-autofocus]', ov) || getFocusable(ov)[0];
    setTimeout(function () {
      if (activeOverlay === ov && target && document.contains(target)) {
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    }, 40);
  }

  function closeOverlay(ov, returnFocus) {
    if (!ov) return;
    ov.classList.remove('is-open');
    if (activeOverlay === ov) {
      activeOverlay = null;
      syncBackgroundInert();
    }
    var finish = function () { ov.hidden = true; ov._hideTimer = null; };
    if (reduceMotion()) { finish(); }
    else { ov._hideTimer = setTimeout(finish, 360); }
    if (returnFocus !== false) {
      var rf = ov._returnFocus;
      if (rf && document.contains(rf) && rf !== bodyEl && !rf.closest('[hidden]')) {
        setTimeout(function () {
          try { rf.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
        }, reduceMotion() ? 0 : 30);
      }
    }
  }

  function hideOverlayInstant(ov) {
    if (!ov) return;
    if (ov._hideTimer) { clearTimeout(ov._hideTimer); ov._hideTimer = null; }
    ov.classList.remove('is-open');
    ov.hidden = true;
    if (activeOverlay === ov) {
      activeOverlay = null;
      syncBackgroundInert();
    }
  }

  /* ---------- Register ---------- */
  function activateRegTab(name) {
    currentRegTab = name;
    $$('[data-reg-tab]').forEach(function (b) {
      var on = b.dataset.regTab === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $$('[data-reg-panel]').forEach(function (p) {
      p.classList.toggle('is-active', p.dataset.regPanel === name);
    });
    regContent.scrollTop = 0;
  }

  function openRegister(trigger) {
    if (activeOverlay === registerOverlay) return;
    var base = state.screen === 'nav' ? state.baseScreen : state.screen;
    if (BASE_SCREENS.indexOf(base) === -1) base = 'chat';
    state.baseScreen = base;
    state.screen = 'nav';
    activateBase(base);
    updateURL();
    openOverlay(registerOverlay, $('.register-drawer', registerOverlay), trigger || registerBtn);
  }

  function closeRegister(returnFocus) {
    if (registerOverlay.hidden && activeOverlay !== registerOverlay) return;
    var target = BASE_SCREENS.indexOf(state.baseScreen) !== -1 ? state.baseScreen : 'chat';
    closeOverlay(registerOverlay, returnFocus);
    state.screen = target;
    activateBase(target);
    updateURL();
  }

  /* ---------- Screens ---------- */
  function focusHeading(name) {
    var map = { chat: '.screen-chat .day-title', calendar: '.screen-calendar .day-title', settings: '#setPanelTitle', login: '.screen-login .login-h2' };
    var el = $(map[name]);
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }

  function activateBase(name) {
    $$('.screen').forEach(function (s) { s.classList.toggle('is-active', s.dataset.screen === name); });
    bodyEl.dataset.screen = name;
  }

  function centerStrip() {
    var wrap = $('.month-strip');
    var current = $('.ms-week.is-current');
    if (!wrap || !current) return;
    if (wrap.scrollWidth > wrap.clientWidth + 2) {
      var wr = wrap.getBoundingClientRect();
      var anchor = current.previousElementSibling || current;
      var ar = anchor.getBoundingClientRect();
      var max = wrap.scrollWidth - wrap.clientWidth;
      var target = wrap.scrollLeft + (ar.left - wr.left) - 10;
      wrap.scrollLeft = Math.max(0, Math.min(max, target));
    }
  }

  function showScreen(name, opts) {
    opts = opts || {};
    if (SCREENS.indexOf(name) === -1) name = 'chat';
    hideOverlayInstant(registerOverlay);
    hideOverlayInstant(eventOverlay);
    if (name === 'nav') { openRegister(opts.trigger); return; }
    state.screen = name;
    state.baseScreen = name;
    activateBase(name);
    updateURL();
    if (name === 'chat' && streamScroll) streamScroll.scrollTop = 0;
    if (name === 'calendar') {
      var cs = $('.cal-scroll'); if (cs) cs.scrollTop = 0;
      centerStrip();
    }
    if (name === 'settings' && setMain) setMain.scrollTop = 0;
    if (name === 'login') window.scrollTo(0, 0);
    if (opts.focus) focusHeading(name);
  }

  /* ---------- Event-Dialog ---------- */
  function openEvent(key, trigger) {
    var ev = EVENTS[key];
    if (!ev) return;
    currentDialogKey = key;
    dlgKicker.textContent = ev.kicker;
    dlgTitle.textContent = ev.title;
    dlgRows.innerHTML = '';
    ev.rows.forEach(function (pair) {
      var row = document.createElement('div');
      row.className = 'dlg-row';
      var dt = document.createElement('dt'); dt.textContent = pair[0];
      var dd = document.createElement('dd'); dd.textContent = pair[1];
      row.appendChild(dt); row.appendChild(dd);
      dlgRows.appendChild(row);
    });
    dlgToggleLabel.textContent = ev.toggle.label;
    dlgToggle.setAttribute('aria-checked', String(ev.toggle.on));
    dlgToggle.setAttribute('aria-label', ev.toggle.label);
    dlgCta.textContent = ev.cta || 'Zum Tagesbuch';
    openOverlay(eventOverlay, $('.dialog', eventOverlay), trigger || document.activeElement);
  }

  function closeEventDialog(returnFocus) {
    if (eventOverlay.hidden && activeOverlay !== eventOverlay) return;
    closeOverlay(eventOverlay, returnFocus);
  }

  /* ---------- Project menu ---------- */
  function openProjectMenu() {
    projectMenu.hidden = false;
    projectBtn.setAttribute('aria-expanded', 'true');
    var sel = $('[aria-selected="true"]', projectMenu);
    if (sel) sel.focus();
  }
  function closeProjectMenu(returnFocus) {
    if (projectMenu.hidden) return;
    projectMenu.hidden = true;
    projectBtn.setAttribute('aria-expanded', 'false');
    if (returnFocus) projectBtn.focus();
  }

  /* ---------- Switches & Cycles ---------- */
  function setTask(key, on) {
    $$('[data-task="' + key + '"]').forEach(function (b) { b.setAttribute('aria-checked', String(on)); });
  }

  function toggleRun(btn) {
    var body = document.getElementById(btn.getAttribute('aria-controls'));
    var card = btn.closest('.run-card');
    var next = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(next));
    btn.setAttribute('aria-label', next ? 'Agent-Run zuklappen' : 'Agent-Run aufklappen');
    if (body) body.hidden = !next;
    if (card) card.classList.toggle('is-collapsed', !next);
    var lbl = $('.cl-label', btn);
    if (lbl) lbl.textContent = next ? 'Zuklappen' : 'Aufklappen';
  }

  /* ---------- Settings ---------- */
  function activateSetTab(name) {
    currentSetTab = name;
    var label = name;
    $$('[data-set-tab]').forEach(function (b) {
      var on = b.dataset.setTab === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
      if (on) label = b.textContent.trim();
    });
    $$('[data-set-panel]').forEach(function (p) { p.classList.toggle('is-active', p.dataset.setPanel === name); });
    setPanelTitle.textContent = label || 'Einstellungen';
    if (setMain) setMain.scrollTop = 0;
  }

  /* ---------- Suche ---------- */
  function applySearch(q) {
    q = (q || '').trim().toLowerCase();
    var visible = 0;
    $$('.session-row').forEach(function (row) {
      var hit = !q || row.textContent.toLowerCase().indexOf(q) !== -1;
      row.hidden = !hit;
      if (hit) visible++;
    });
    $$('.reg-session-group').forEach(function (g) {
      var any = $$('.session-row', g).some(function (r) { return !r.hidden; });
      g.hidden = !any;
    });
    if (searchEmpty) searchEmpty.hidden = visible > 0;
  }

  function openSearchFromInput(input) {
    var q = input.value;
    applySearch(q);
    activateRegTab('sessions');
    if (activeOverlay !== registerOverlay) openRegister(input);
  }

  /* ---------- Composer ---------- */
  function sendMessage() {
    if (!composerText) return;
    var val = composerText.value.trim();
    if (!val) return;
    var timeline = $('#chatTimeline');
    if (!timeline) return;
    var entry = document.createElement('article');
    entry.className = 'entry';
    entry.style.setProperty('--i', String(timeline.children.length));
    var time = document.createElement('div'); time.className = 'e-time'; time.textContent = '11:48';
    var axis = document.createElement('div'); axis.className = 'e-axis';
    var mk = document.createElement('span'); mk.className = 'marker marker-user'; mk.setAttribute('aria-hidden', 'true');
    axis.appendChild(mk);
    var body = document.createElement('div'); body.className = 'e-body';
    var note = document.createElement('div'); note.className = 'user-note';
    var lbl = document.createElement('div'); lbl.className = 'note-label'; lbl.textContent = 'Du · gerade eben';
    var p = document.createElement('p'); p.textContent = val;
    note.appendChild(lbl); note.appendChild(p);
    body.appendChild(note);
    entry.appendChild(time); entry.appendChild(axis); entry.appendChild(body);
    timeline.appendChild(entry);
    composerText.value = '';
    composerText.style.height = 'auto';
    var dm = $('.screen-chat .day-meta .mono');
    if (dm) dm.textContent = (timeline.children.length) + ' Einträge · 2 Runs';
    entry.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }

  /* ---------- Click-Delegation ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;

    if (t.closest('#projectBtn')) {
      if (projectMenu.hidden) openProjectMenu(); else closeProjectMenu(true);
      return;
    }
    var pm = t.closest('[data-project]');
    if (pm) {
      var name = pm.dataset.project;
      if (projectBtn) {
        $('.pname', projectBtn).textContent = name;
        projectBtn.setAttribute('aria-label', 'Projekt wechseln: ' + name);
      }
      $$('[data-project]', projectMenu).forEach(function (b) { b.setAttribute('aria-selected', String(b === pm)); });
      closeProjectMenu(true);
      return;
    }
    if (!t.closest('.project-wrap')) closeProjectMenu(false);

    var closeReg = t.closest('[data-close-register]');
    if (closeReg) { closeRegister(true); return; }
    var closeDlg = t.closest('[data-close-dialog]');
    if (closeDlg) { closeEventDialog(true); return; }

    var nav = t.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      var target = nav.dataset.nav;
      if (target === 'nav') openRegister(nav);
      else showScreen(target, { focus: true });
      return;
    }

    var regTab = t.closest('[data-reg-tab]');
    if (regTab) { activateRegTab(regTab.dataset.regTab); return; }

    var setTab = t.closest('[data-set-tab]');
    if (setTab) { activateSetTab(setTab.dataset.setTab); return; }

    var themeBtn = t.closest('[data-theme-set]');
    if (themeBtn) {
      var mode = themeBtn.dataset.themeSet;
      if (mode === 'auto') setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      else setTheme(mode);
      return;
    }

    var densityBtn = t.closest('[data-density-set]');
    if (densityBtn) {
      htmlEl.dataset.density = densityBtn.dataset.densitySet;
      $$('[data-density-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === densityBtn)); });
      return;
    }

    var runBtn = t.closest('[data-toggle-run]');
    if (runBtn) { toggleRun(runBtn); return; }

    var evBtn = t.closest('[data-event]');
    if (evBtn) { openEvent(evBtn.dataset.event, evBtn); return; }

    var taskSw = t.closest('[data-task]');
    if (taskSw) {
      var on = taskSw.getAttribute('aria-checked') !== 'true';
      setTask(taskSw.dataset.task, on);
      var ev = Object.keys(EVENTS).filter(function (k) { return EVENTS[k].toggle.key === taskSw.dataset.task; })[0];
      if (ev) EVENTS[ev].toggle.on = on;
      return;
    }

    var sw = t.closest('[data-switch]');
    if (sw) {
      var next = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(next));
      var key = sw.dataset.switch;
      if (key === 'thinking' || key === 'thinking-setting') {
        $$('[data-switch="thinking"], [data-switch="thinking-setting"]').forEach(function (x) { x.setAttribute('aria-checked', String(next)); });
        $$('.cc-state').forEach(function (s) { s.textContent = next ? 'an' : 'aus'; });
      }
      if (key === 'serif') htmlEl.dataset.serif = next ? 'on' : 'off';
      return;
    }

    var cyc = t.closest('[data-cycle]');
    if (cyc) {
      var vals = (cyc.dataset.values || '').split('|');
      var valEl = $('.cc-val, .val', cyc);
      if (!valEl || !vals.length) return;
      var idx = vals.indexOf(valEl.textContent.trim());
      var nxt = vals[(idx + 1) % vals.length];
      valEl.textContent = nxt;
      if (cyc.classList.contains('cc')) {
        var base = (cyc.getAttribute('aria-label') || '').split(':')[0];
        cyc.setAttribute('aria-label', base + ': ' + nxt);
      }
      return;
    }

    var del = t.closest('[data-phrase-del]');
    if (del) {
      var row = del.closest('.phrase-row');
      if (row) row.remove();
      return;
    }

    var addPhrase = t.closest('#addPhrase');
    if (addPhrase) {
      var list = $('#phraseList');
      if (!list) return;
      var n = list.querySelectorAll('.phrase-row').length + 1;
      var newRow = document.createElement('div');
      newRow.className = 'phrase-row';
      newRow.innerHTML = '<input class="phrase-input" type="text" placeholder="Neue Quick Phrase …" aria-label="Neue Quick Phrase"><span class="phrase-key">⌘' + n + '</span><button class="icon-btn icon-btn--sm icon-btn--danger" type="button" data-phrase-del aria-label="Quick Phrase löschen"><svg class="ic ic--sm" aria-hidden="true"><use href="#i-trash"></use></svg></button>';
      list.appendChild(newRow);
      var inp = $('input', newRow);
      if (inp) inp.focus();
      return;
    }

    var pwChange = t.closest('#pwChange');
    if (pwChange) {
      var formRow = $('#pwFormRow');
      var show = formRow.hidden;
      formRow.hidden = !show;
      pwChange.setAttribute('aria-expanded', String(show));
      if (show) { var pi = $('#pwInput'); if (pi) pi.focus(); } else pwChange.focus();
      return;
    }
    var pwSave = t.closest('#pwSave');
    if (pwSave) {
      var fr = $('#pwFormRow'); if (fr) fr.hidden = true;
      var pc = $('#pwChange'); if (pc) { pc.setAttribute('aria-expanded', 'false'); pc.focus(); }
      var pwi = $('#pwInput'); if (pwi) pwi.value = '';
      var saved = $('#pwSaved');
      if (saved) { saved.hidden = false; setTimeout(function () { saved.hidden = true; }, 2400); }
      return;
    }

    var searchBtn = t.closest('#searchToggle');
    if (searchBtn) {
      var showSearch = mobileSearch.hidden;
      mobileSearch.hidden = !showSearch;
      searchBtn.setAttribute('aria-expanded', String(showSearch));
      if (showSearch && mobileSearchInput) setTimeout(function () { mobileSearchInput.focus(); }, 20);
      return;
    }

    var themeBtnT = t.closest('#themeToggle');
    if (themeBtnT) {
      setTheme(htmlEl.dataset.theme === 'dark' ? 'light' : 'dark');
      return;
    }
  });

  /* Dialog-Toggle */
  if (dlgToggle) {
    dlgToggle.addEventListener('click', function () {
      var on = dlgToggle.getAttribute('aria-checked') !== 'true';
      dlgToggle.setAttribute('aria-checked', String(on));
      if (currentDialogKey && EVENTS[currentDialogKey]) {
        EVENTS[currentDialogKey].toggle.on = on;
        if (TASK_KEYS.indexOf(currentDialogKey) !== -1) setTask(currentDialogKey, on);
      }
    });
  }

  /* ---------- Tastatur: Esc, Fokusfalle, ⌘K ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (activeOverlay === registerOverlay) { e.preventDefault(); closeRegister(true); return; }
      if (activeOverlay === eventOverlay) { e.preventDefault(); closeEventDialog(true); return; }
      if (!projectMenu.hidden) { e.preventDefault(); closeProjectMenu(true); return; }
    }
    if (e.key === 'Tab' && activeOverlay) {
      var f = getFocusable(activeOverlay);
      if (!f.length) { e.preventDefault(); return; }
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !activeOverlay.contains(document.activeElement)) { e.preventDefault(); last.focus(); }
      } else if (document.activeElement === last || !activeOverlay.contains(document.activeElement)) {
        e.preventDefault(); first.focus();
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (window.innerWidth <= 480) {
        mobileSearch.hidden = false;
        searchToggle.setAttribute('aria-expanded', 'true');
        if (mobileSearchInput) { mobileSearchInput.focus(); mobileSearchInput.select(); }
      } else if (searchInput) { searchInput.focus(); searchInput.select(); }
    }
  });

  /* ---------- Formulare & Suche ---------- */
  if (composer) {
    composer.addEventListener('submit', function (e) { e.preventDefault(); sendMessage(); });
  }
  if (composerText) {
    composerText.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); }
    });
  }
  function bindSearch(input) {
    if (!input) return;
    input.addEventListener('input', function () {
      applySearch(input.value);
      var other = input === searchInput ? mobileSearchInput : searchInput;
      if (other && other.value !== input.value) other.value = input.value;
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); openSearchFromInput(input); }
    });
  }
  bindSearch(searchInput);
  bindSearch(mobileSearchInput);

  var loginForm = $('#loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', function (e) { e.preventDefault(); showScreen('chat', { focus: true }); });
  }
  var loginPwToggle = $('#loginPwToggle');
  if (loginPwToggle) {
    loginPwToggle.addEventListener('click', function () {
      var input = $('#loginPw');
      if (!input) return;
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      loginPwToggle.setAttribute('aria-label', show ? 'Passwort verbergen' : 'Passwort anzeigen');
      loginPwToggle.setAttribute('aria-pressed', String(show));
    });
  }

  /* ---------- Init ---------- */
  var tl = $$('.timeline');
  tl.forEach(function (timeline) {
    Array.prototype.forEach.call(timeline.children, function (el, i) { el.style.setProperty('--i', String(i)); });
  });

  var taskKeys = {};
  $$('[data-task]').forEach(function (b) { taskKeys[b.dataset.task] = true; });
  Object.keys(taskKeys).forEach(function (k) {
    var first = $('[data-task="' + k + '"]');
    if (first) setTask(k, first.getAttribute('aria-checked') === 'true');
  });

  syncThemeUI();
  htmlEl.dataset.density = 'mid';
  activateSetTab('models');
  activateRegTab('sessions');
  applySearch('');

  var params = new URLSearchParams(location.search);
  var initial = params.get('screen');
  if (SCREENS.indexOf(initial) === -1) initial = 'chat';
  if (initial === 'nav') {
    state.screen = 'chat';
    state.baseScreen = 'chat';
    activateBase('chat');
    openRegister(registerBtn);
  } else {
    state.screen = initial;
    state.baseScreen = initial;
    activateBase(initial);
    updateURL();
    if (initial === 'login' && loginForm) { /* Login ohne Topbar */ }
    if (initial === 'calendar') { centerStrip(); setTimeout(centerStrip, 80); }
  }
  window.addEventListener('resize', function () { centerStrip(); });
  window.addEventListener('load', function () { setTimeout(centerStrip, 60); });
})();
