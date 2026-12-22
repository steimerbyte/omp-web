/* Studio Noir — Click-Dummy Interaktion (vanilla, offline, keine Abhängigkeiten) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const html = document.documentElement;
  const body = document.body;
  const stage = $('#stage');
  const dock = $('.dock');
  const utility = $('.utility');
  const settingsLayer = $('.settings-layer');
  const rail = $('#facts-sheet');
  const toastEl = $('#toast');
  const mqMobile = window.matchMedia('(max-width: 860px)');

  const VALID_SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];
  const VALID_THEMES = ['dark', 'light'];
  const params = new URLSearchParams(location.search);

  const state = {
    screen: VALID_SCREENS.includes(params.get('screen')) ? params.get('screen') : 'chat',
    theme: VALID_THEMES.includes(params.get('theme')) ? params.get('theme') : 'dark',
    canvas: 'chat',
    lastNonSettings: 'chat',
    factsOpen: false,
    activeOverlay: null,
    overlayTrigger: null,
    daySelected: '2026-12-21',
  };
  let trapContainer = null;

  /* ---------- Helpers ---------- */
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastTimer = null;
  function toast(message) {
    if (!toastEl) return;
    toastEl.innerHTML = '<span class="dot" aria-hidden="true"></span><span></span>';
    toastEl.lastElementChild.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function syncURLState() {
    try {
      const p = new URLSearchParams(location.search);
      p.set('screen', state.screen);
      p.set('theme', state.theme);
      history.replaceState(null, '', `${location.pathname}?${p.toString()}${location.hash}`);
    } catch (_) { /* file:// in manchen Browsern: URL-Sync optional */ }
  }

  /* ---------- Theme ---------- */
  const THEME_NAMES = { dark: 'Mitternacht', light: 'Tageslicht' };
  function applyTheme(theme, { sync = true } = {}) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    html.dataset.theme = state.theme;
    $$('.theme-label').forEach((el) => { el.textContent = THEME_NAMES[state.theme]; });
    const label = `Theme wechseln, aktuell ${THEME_NAMES[state.theme]}`;
    const tgl = $('#theme-toggle');
    if (tgl) tgl.setAttribute('aria-label', label);
    $$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-label', label));
    $$('[data-theme-choice]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === state.theme)));
    if (sync) syncURLState();
  }
  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    toast(`Theme: ${THEME_NAMES[state.theme]}`);
  }

  /* ---------- Focus trap ---------- */
  function getFocusable(root) {
    return $$('button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter((el) => !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]'));
  }
  function trapTab(container, e) {
    const items = getFocusable(container);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !container.contains(active)) { e.preventDefault(); last.focus(); }
    } else if (active === last || !container.contains(active)) {
      e.preventDefault(); first.focus();
    }
  }

  /* ---------- Overlays (Event-Dialog, Befehlspalette) ---------- */
  function openOverlay(el, trigger) {
    if (state.activeOverlay && state.activeOverlay !== el) closeOverlay(true);
    state.activeOverlay = el;
    state.overlayTrigger = trigger || document.activeElement;
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('open');
    stage.inert = true;
    dock.inert = true;
    utility.inert = true;
    if (state.screen === 'settings') settingsLayer.inert = true;
    const target = el.querySelector('[data-autofocus]') || getFocusable(el)[0];
    if (target) setTimeout(() => { if (state.activeOverlay === el) target.focus({ preventScroll: true }); }, 30);
  }
  function closeOverlay(silent = false) {
    const el = state.activeOverlay;
    if (!el) return;
    state.activeOverlay = null;
    el.classList.remove('open');
    setTimeout(() => { if (!el.classList.contains('open')) el.hidden = true; }, 280);
    const settingsOpen = state.screen === 'settings';
    if (settingsOpen) settingsLayer.inert = false;
    stage.inert = settingsOpen;
    dock.inert = settingsOpen;
    utility.inert = settingsOpen;
    const trig = state.overlayTrigger;
    state.overlayTrigger = null;
    if (!silent && trig && typeof trig.focus === 'function' && document.contains(trig)) trig.focus({ preventScroll: true });
  }

  /* ---------- Mobile facts sheet (context rail) ---------- */
  function syncRail() {
    if (mqMobile.matches) {
      if (state.factsOpen && state.screen === 'chat') {
        rail.inert = false;
        rail.removeAttribute('aria-hidden');
        rail.setAttribute('role', 'dialog');
        rail.setAttribute('aria-modal', 'true');
      } else {
        rail.inert = true;
        rail.setAttribute('aria-hidden', 'true');
        rail.removeAttribute('role');
        rail.removeAttribute('aria-modal');
      }
    } else {
      rail.inert = false;
      rail.removeAttribute('aria-hidden');
      rail.removeAttribute('role');
      rail.removeAttribute('aria-modal');
    }
  }
  function openFacts() {
    if (!mqMobile.matches) return;
    state.factsOpen = true;
    body.classList.add('facts-open');
    rail.setAttribute('tabindex', '-1');
    syncRail();
    trapContainer = rail;
    const tgl = $('#facts-toggle');
    if (tgl) tgl.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => rail.focus({ preventScroll: true }));
  }
  function closeFacts(restore = true) {
    if (!state.factsOpen) return;
    state.factsOpen = false;
    body.classList.remove('facts-open');
    syncRail();
    if (trapContainer === rail) trapContainer = null;
    const tgl = $('#facts-toggle');
    if (tgl) tgl.setAttribute('aria-expanded', 'false');
    if (restore && tgl) tgl.focus({ preventScroll: true });
  }

  /* ---------- Navigation ---------- */
  function setScreen(screen) {
    if (!VALID_SCREENS.includes(screen)) screen = 'chat';
    if (screen === 'settings' && state.screen !== 'settings') {
      state.canvas = (state.screen === 'login' || state.screen === 'settings') ? 'chat' : state.screen;
    }
    const leavingSettings = state.screen === 'settings' && screen !== 'settings';
    state.screen = screen;
    if (screen !== 'settings') state.lastNonSettings = screen;
    body.dataset.screen = screen;
    if (screen === 'settings') body.dataset.canvas = state.canvas;

    const under = screen === 'settings' ? state.canvas : null;
    $$('.screen').forEach((sec) => {
      const v = sec.dataset.view;
      const active = screen === 'settings' ? v === under : v === screen;
      sec.classList.toggle('is-active', active);
      sec.classList.toggle('is-under', screen === 'settings' && v === under);
    });

    $$('.dock [data-nav]').forEach((btn) => {
      const target = btn.dataset.nav;
      if (target === screen) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (screen !== 'settings') {
      state.factsOpen = false;
      body.classList.remove('facts-open');
      trapContainer = null;
    } else {
      if (state.activeOverlay) closeOverlay(true);
      trapContainer = settingsLayer;
      settingsLayer.setAttribute('tabindex', '-1');
      stage.inert = true;
      dock.inert = true;
      utility.inert = true;
      requestAnimationFrame(() => settingsLayer.focus({ preventScroll: true }));
    }
    if (screen !== 'settings') {
      stage.inert = false;
      dock.inert = false;
      utility.inert = false;
      settingsLayer.inert = false;
    }
    if (leavingSettings) {
      const dockBtn = $(`.dock [data-nav="${screen}"]`);
      if (dockBtn) requestAnimationFrame(() => dockBtn.focus({ preventScroll: true }));
    }
    syncRail();
    syncURLState();
  }
  function closeSettings() {
    const target = (state.lastNonSettings === 'login' || state.lastNonSettings === 'settings') ? 'chat' : (state.lastNonSettings || 'chat');
    setScreen(target);
  }

  /* ---------- Session data ---------- */
  const SESSION_INFO = {
    side: { title: 'Sidebar Split-Pane: Explorer-Overlay mobil', project: 'omp-web', model: 'claude-sonnet-4-5' },
    cal: { title: 'Kalender-Wafer: 6-Wochen-Raster', project: 'omp-web', model: 'gpt-5.2-codex' },
    set: { title: 'Richtung C Werkhalle: Settings-Slide-over', project: 'omp-web', model: 'deepseek-v4' },
    search: { title: 'StarSearch: Kandidaten-Dedup prüfen', project: 'StarSearch', model: 'claude-sonnet-4-5' },
    news: { title: 'Newsletter KI-Tools: Ausgabe 42', project: 'StarSearch', model: 'deepseek-v4' },
  };
  function applySession(key) {
    const info = SESSION_INFO[key];
    if (!info) return;
    $$('[data-session-title]').forEach((el) => { el.textContent = info.title; });
    $$('[data-session-project]').forEach((el) => { el.textContent = info.project; });
    $$('[data-session-model]').forEach((el) => { el.textContent = info.model; });
  }
  function openSession(key) {
    applySession(key);
    setScreen('chat');
    const tr = $('#transcript');
    if (tr) tr.scrollTop = 0;
    toast(`Sitzung geöffnet: ${SESSION_INFO[key] ? SESSION_INFO[key].title : key}`);
  }

  /* ---------- Calendar ---------- */
  const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const WD_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const MON_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const TODAY = '2026-12-21';
  const EVENTS = {
    '2026-12-03': [
      { time: '09:30', dur: '30 Min', title: 'Wochen-Review', cal: 'violet', loc: 'Worktree main · offene Punkte', desc: 'Offene Punkte aus dem Voll-Redesign durchgehen.' },
    ],
    '2026-12-08': [
      { time: '10:00', dur: '45 Min', title: 'Design-Review omp-web', cal: 'violet', loc: 'Worktree feature/sidebar-split · Raum Studio', desc: 'Studio-Noir-Konzept, Kontraste und Mobile-Touch-Targets prüfen.' },
    ],
    '2026-12-10': [
      { time: '14:00', dur: '60 Min', title: 'Sprint-Planung', cal: 'coral', loc: 'Projekt omp-web · Kalender-Wafer + Settings-Slide-over', desc: 'Umfang für Sprint 52 schneiden: Kalender-Wafer und Settings-Slide-over.' },
    ],
    '2026-12-15': [
      { time: '08:00', dur: 'Scheduled', title: 'Newsletter KI-Tools', cal: 'success', loc: 'Scheduled Task · Mo 08:00', desc: 'Automatischer Lauf: Newsletter KI-Tools zusammenstellen und zustellen.' },
    ],
    '2026-12-17': [
      { time: '16:00', dur: '30 Min', title: 'Konzept-Abgabe #114', cal: 'violet', loc: 'docs/design/2026-12-full-reset/concepts', desc: 'Konzepte, Screenshots und Checks einreichen.' },
    ],
    '2026-12-21': [
      { time: '08:00', dur: 'Scheduled', title: 'Newsletter KI-Tools', cal: 'success', loc: 'Scheduled Task · Mo 08:00', desc: 'Automatischer Lauf: Newsletter KI-Tools zusammenstellen und zustellen.' },
      { time: '10:00', dur: '45 Min', title: 'Design-Review omp-web', cal: 'violet', loc: 'Worktree feature/sidebar-split · Raum Studio', desc: 'Studio-Noir-Konzept, Kontraste und Mobile-Touch-Targets prüfen.' },
      { time: '14:00', dur: '60 Min', title: 'Sprint-Planung', cal: 'coral', loc: 'Projekt omp-web · Kalender-Wafer + Settings-Slide-over', desc: 'Umfang für Sprint 52 schneiden: Kalender-Wafer und Settings-Slide-over.' },
    ],
    '2026-12-29': [
      { time: '11:00', dur: '60 Min', title: 'Jahresrückblick & Roadmap', cal: 'violet', loc: 'Projekt omp-web · StarSearch', desc: 'Rückblick auf das Voll-Redesign und Ausblick 2027.' },
    ],
    '2027-01-05': [
      { time: '09:00', dur: '45 Min', title: 'Retro Voll-Redesign', cal: 'coral', loc: 'Team · omp-web', desc: 'Was hat Studio Noir gebracht?' },
    ],
  };
  const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function dateFromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function formatLong(key) {
    const d = dateFromKey(key);
    return `${WD_LONG[d.getDay()]}, ${d.getDate()}. ${MON_LONG[d.getMonth()]}`;
  }
  function renderCalendar() {
    const grid = $('#cal-grid');
    if (!grid) return;
    let out = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(2026, 10, 30 + i); // Montag, 30. November 2026 + 41 Tage
      const key = keyOf(d);
      const evs = EVENTS[key] || [];
      const other = key.startsWith('2026-12') ? '' : 'other';
      const isToday = key === TODAY;
      const selected = key === state.daySelected;
      const countLabel = evs.length ? `, ${evs.length} ${evs.length === 1 ? 'Termin' : 'Termine'}` : ', keine Termine';
      const label = `${d.getDate()}. ${MON_LONG[d.getMonth()]} ${d.getFullYear()}${countLabel}`;
      const evHtml = evs.map((ev) => `<span class="ev ev-${ev.cal}"><span class="ev-label">${escapeHtml(ev.title)}</span></span>`).join('')
        + (evs.length > 2 ? `<span class="more">+${evs.length - 2}</span>` : '');
      out += `<button type="button" class="day ${other}${isToday ? ' today' : ''}${selected ? ' selected' : ''}" data-date="${key}" aria-pressed="${selected}" aria-label="${escapeHtml(label)}">`
        + `<span class="num">${d.getDate()}</span><span class="evs">${evHtml}</span></button>`;
    }
    grid.innerHTML = out;
    $$('.day', grid).forEach((btn) => btn.addEventListener('click', () => selectDay(btn.dataset.date)));
  }
  function renderDay(key) {
    const d = dateFromKey(key);
    const evs = EVENTS[key] || [];
    const titleEl = $('#day-title');
    if (!titleEl) return;
    titleEl.textContent = formatLong(key);
    const sched = evs.filter((e) => e.cal === 'success').length;
    const parts = [evs.length ? `${evs.length} ${evs.length === 1 ? 'Termin' : 'Termine'}` : 'Keine Termine'];
    if (sched) parts.push(`${sched} Scheduled Task`);
    $('#day-sub').textContent = parts.join(' · ');
    const chip = $('#day-chip');
    chip.textContent = key === TODAY ? 'Heute' : WD_SHORT[d.getDay()];
    chip.className = 'chip ' + (key === TODAY ? 'chip-soft-violet' : '');
    const wrap = $('#day-events');
    if (!evs.length) {
      wrap.innerHTML = '<div class="empty-day"><span>Keine Termine an diesem Tag.</span>'
        + '<button class="chip-btn" type="button" data-new-event><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>Termin hinzufügen</button></div>';
      return;
    }
    wrap.innerHTML = evs.map((ev, idx) => `
      <button class="event-row" type="button" data-event-idx="${idx}">
        <span class="ev-bar ${ev.cal === 'violet' ? '' : ev.cal}" aria-hidden="true"></span>
        <span class="ev-time"><b>${escapeHtml(ev.time)}</b><span>${escapeHtml(ev.dur)}</span></span>
        <span class="ev-body"><span class="ev-title">${escapeHtml(ev.title)}</span><span class="ev-loc">${escapeHtml(ev.loc)}</span></span>
        <svg class="ic chev" aria-hidden="true"><use href="#i-right"/></svg>
      </button>`).join('');
    $$('.event-row', wrap).forEach((row) => row.addEventListener('click', () => {
      const list = EVENTS[state.daySelected] || [];
      openEventDialog(list[Number(row.dataset.eventIdx)] || null, row);
    }));
  }
  function selectDay(key) {
    state.daySelected = key;
    $$('#cal-grid .day').forEach((b) => {
      const sel = b.dataset.date === key;
      b.classList.toggle('selected', sel);
      b.setAttribute('aria-pressed', String(sel));
    });
    renderDay(key);
  }

  /* ---------- Event dialog ---------- */
  function addMinutes(hhmm, mins) {
    const [h, m] = (hhmm || '10:00').split(':').map(Number);
    const total = (h * 60 + m + mins) % (24 * 60);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  function openEventDialog(ev, trigger) {
    const overlay = $('#event-overlay');
    const year = state.daySelected.slice(0, 4);
    $('#event-eyebrow').textContent = ev ? 'Termin bearbeiten' : 'Neuer Termin';
    $('#event-title').textContent = ev ? ev.title : 'Neuer Termin';
    $('#event-date').textContent = `${formatLong(state.daySelected)} ${year}`;
    $('#ev-title').value = ev ? ev.title : '';
    const start = ev && /^\d{2}:\d{2}$/.test(ev.time) ? ev.time : '16:00';
    $('#ev-start').value = start;
    $('#ev-end').value = ev && /\d+ Min/.test(ev.dur || '') ? addMinutes(start, parseInt(ev.dur, 10)) : addMinutes(start, 30);
    $('#ev-loc').value = ev ? ev.loc : 'Projekt omp-web';
    $('#ev-desc').value = ev ? ev.desc : '';
    const cal = ev ? ev.cal : 'violet';
    $$('.cal-pick').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cal === cal)));
    openOverlay(overlay, trigger);
  }

  /* ---------- Command palette ---------- */
  const PALETTE_ITEMS = [
    { group: 'Sitzungen', label: 'Sidebar Split-Pane: Explorer-Overlay mobil', sub: 'omp-web · claude-sonnet-4-5 · läuft', icon: 'i-chat', tone: 'violet', action: () => openSession('side') },
    { group: 'Sitzungen', label: 'Kalender-Wafer: 6-Wochen-Raster', sub: 'omp-web · gpt-5.2-codex · Review', icon: 'i-cal', tone: 'violet', action: () => openSession('cal') },
    { group: 'Sitzungen', label: 'StarSearch: Kandidaten-Dedup prüfen', sub: 'StarSearch · claude-sonnet-4-5 · pausiert', icon: 'i-search', tone: 'success', action: () => openSession('search') },
    { group: 'Ansichten', label: 'Chat öffnen', sub: 'Sitzung & Composer', icon: 'i-chat', tone: 'violet', action: () => setScreen('chat') },
    { group: 'Ansichten', label: 'Sitzungen (Deck)', sub: 'Karten & Projekte', icon: 'i-deck', tone: 'violet', action: () => setScreen('nav') },
    { group: 'Ansichten', label: 'Kalender', sub: 'Dezember 2026 · 6-Wochen-Raster', icon: 'i-cal', tone: 'coral', action: () => setScreen('calendar') },
    { group: 'Ansichten', label: 'Einstellungen', sub: 'Modelle, Rollen, Darstellung', icon: 'i-sliders', tone: 'success', action: () => setScreen('settings') },
    { group: 'Aktionen', label: 'Theme wechseln', sub: 'Mitternacht ↔ Tageslicht', icon: 'i-moon', tone: 'violet', action: () => toggleTheme() },
    { group: 'Aktionen', label: 'Anmeldung ansehen (/login)', sub: 'Login-Screen öffnen', icon: 'i-lock', tone: 'coral', action: () => setScreen('login') },
  ];
  function renderPalette(query = '') {
    const list = $('#palette-list');
    const q = query.trim().toLowerCase();
    const items = PALETTE_ITEMS.filter((it) => !q || `${it.label} ${it.sub} ${it.group}`.toLowerCase().includes(q));
    if (!items.length) {
      list.innerHTML = '<p class="pal-empty">Keine Treffer. Versuche „Kalender“, „Sitzung“ oder „Theme“.</p>';
      return;
    }
    let lastGroup = '';
    list.innerHTML = items.map((it) => {
      const g = it.group !== lastGroup ? `<div class="pal-group">${escapeHtml(it.group)}</div>` : '';
      lastGroup = it.group;
      const idx = PALETTE_ITEMS.indexOf(it);
      return `${g}<button class="pal-item" type="button" role="option" data-pal-idx="${idx}">`
        + `<span class="pal-ico ${it.tone === 'violet' ? '' : it.tone}" aria-hidden="true"><svg class="ic"><use href="#${it.icon}"/></svg></span>`
        + `<span class="pal-txt">${escapeHtml(it.label)}<br><span class="pal-sub">${escapeHtml(it.sub)}</span></span><kbd>↵</kbd></button>`;
    }).join('');
    $$('.pal-item', list).forEach((btn) => btn.addEventListener('click', () => runPaletteItem(PALETTE_ITEMS[Number(btn.dataset.palIdx)])));
  }
  function runPaletteItem(item) {
    if (!item) return;
    closeOverlay(true);
    item.action();
  }
  function openPalette() {
    const input = $('#palette-input');
    input.value = '';
    renderPalette('');
    openOverlay($('#palette-overlay'), document.activeElement);
    setTimeout(() => { if (state.activeOverlay === $('#palette-overlay')) input.focus({ preventScroll: true }); }, 50);
  }

  /* ---------- Menus ---------- */
  function closeAllMenus(except = null) {
    $$('.menu-wrap').forEach((wrap) => {
      const menu = $('.menu', wrap);
      const btn = $(':scope > .chip-btn', wrap);
      if (menu && menu !== except) {
        menu.hidden = true;
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Settings tabs ---------- */
  const tabs = $$('.tab');
  function selectTab(name) {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    $$('.tab-panel').forEach((p) => p.classList.toggle('is-active', p.dataset.panel === name));
    closeAllMenus();
    const sb = $('.settings-body');
    if (sb) sb.scrollTop = 0;
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      selectTab(next.dataset.tab);
    });
  });

  /* ---------- Quick phrases ---------- */
  function updatePhraseCount() {
    const rows = $$('#phrase-list .phrase-row').length;
    const label = $('#panel-phrases .sec-label span');
    if (label) label.textContent = `${rows} gespeichert`;
  }
  function addPhraseRow(value = '') {
    const list = $('#phrase-list');
    if (!list) return;
    const n = $$('.phrase-row', list).length + 1;
    const row = document.createElement('div');
    row.className = 'phrase-row';
    row.innerHTML = `<span class="phrase-key">⌘${n}</span><input class="phrase-input" value="${escapeHtml(value)}" placeholder="Neue Quick Phrase …" aria-label="Quick Phrase ${n}"><button class="ic-btn" type="button" aria-label="Quick Phrase löschen" data-del-phrase><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg></button>`;
    list.appendChild(row);
    updatePhraseCount();
    const input = $('.phrase-input', row);
    input.focus({ preventScroll: true });
  }
  function renumberPhrases() {
    $$('#phrase-list .phrase-row').forEach((row, i) => {
      const k = $('.phrase-key', row);
      if (k) k.textContent = `⌘${i + 1}`;
      const input = $('.phrase-input', row);
      if (input) input.setAttribute('aria-label', `Quick Phrase ${i + 1}`);
    });
    updatePhraseCount();
  }

  /* ---------- Composer ---------- */
  function sendComposer() {
    const input = $('#composer-input');
    const transcript = $('#transcript');
    if (!input || !transcript) return;
    const text = input.value.trim();
    if (!text) { toast('Schreibe zuerst eine Nachricht.'); input.focus(); return; }
    const msg = document.createElement('div');
    msg.className = 'msg';
    const bubble = document.createElement('div');
    bubble.className = 'bubble-user';
    bubble.textContent = text;
    const meta = document.createElement('p');
    meta.className = 'msg-meta';
    meta.textContent = 'Du · jetzt';
    msg.append(bubble, meta);
    transcript.appendChild(msg);
    input.value = '';
    transcript.scrollTop = transcript.scrollHeight;
    toast('Nachricht an omp gesendet (Demo)');
  }

  /* ---------- Delegated clicks ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target;

    // theme controls
    const themeBtn = t.closest('#theme-toggle, [data-theme-toggle]');
    if (themeBtn) { toggleTheme(); return; }

    // theme choice cards in settings
    const themeChoice = t.closest('[data-theme-choice]');
    if (themeChoice) {
      applyTheme(themeChoice.dataset.themeChoice);
      toast(`Theme: ${THEME_NAMES[state.theme]}`);
      return;
    }

    // navigation
    const navBtn = t.closest('.dock [data-nav]');
    if (navBtn) {
      const target = navBtn.dataset.nav;
      if (target === 'settings') setScreen('settings');
      else { setScreen(target); const tr = $('#transcript'); if (target === 'chat' && tr) tr.scrollTop = 0; }
      return;
    }
    const goBtn = t.closest('[data-goto]');
    if (goBtn) { setScreen(goBtn.dataset.goto); return; }

    // palette triggers
    if (t.closest('[data-action="palette"]')) { openPalette(); return; }

    // settings close/done + scrim
    if (t.closest('#settings-close, #settings-done')) { closeSettings(); return; }
    if (t === $('#scrim')) { if (state.factsOpen) closeFacts(); else if (state.screen === 'settings') closeSettings(); return; }

    // facts sheet
    if (t.closest('#facts-toggle')) { if (state.factsOpen) closeFacts(); else openFacts(); return; }

    // overlays
    const closeBtn = t.closest('[data-close-overlay]');
    if (closeBtn) { closeOverlay(); return; }
    if (t.classList && t.classList.contains('overlay')) { closeOverlay(); return; }

    // tool cards
    const toolHead = t.closest('.tool-head');
    if (toolHead) {
      const tool = toolHead.closest('.tool');
      const open = tool.classList.toggle('open');
      toolHead.setAttribute('aria-expanded', String(open));
      return;
    }

    // thinking toggle
    if (t.closest('#thinking-toggle')) {
      const btn = $('#thinking-toggle');
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      toast(on ? 'Denken aktiviert' : 'Denken deaktiviert');
      return;
    }

    // dropdown triggers
    const pickBtn = t.closest('.chip-btn[aria-haspopup="listbox"]');
    if (pickBtn) {
      const wrap = pickBtn.closest('.menu-wrap');
      const menu = wrap ? $('.menu', wrap) : null;
      if (!menu) return;
      const willOpen = menu.hidden;
      closeAllMenus(menu);
      menu.hidden = !willOpen;
      pickBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        const sel = $('.menu-item[aria-selected="true"]', menu) || $('.menu-item', menu);
        if (sel) setTimeout(() => sel.focus({ preventScroll: true }), 20);
      }
      return;
    }

    // dropdown items
    const menuItem = t.closest('.menu-item');
    if (menuItem) {
      const menu = menuItem.closest('.menu');
      const wrap = menu.closest('.menu-wrap');
      const btn = $(':scope > .chip-btn', wrap);
      $$('.menu-item', menu).forEach((i) => i.setAttribute('aria-selected', String(i === menuItem)));
      const label = $('.pick-label', btn);
      const value = menuItem.dataset.value;
      if (label) label.textContent = value;
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (btn.classList.contains('model-pick')) toast(`Rolle ${btn.dataset.role} → ${value} (Demo)`);
      else if (btn.id === 'opt-model') toast(`Modell: ${value} (Demo)`);
      else if (btn.id === 'opt-role') toast(`Rolle: ${value} (Demo)`);
      else if (btn.id === 'opt-preset') toast(`Tool-Preset: ${value} (Demo)`);
      btn.focus({ preventScroll: true });
      return;
    }
    if (!t.closest('.menu-wrap')) closeAllMenus();

    // switches
    const sw = t.closest('[data-switch]');
    if (sw) {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      const type = sw.dataset.switch;
      if (type === 'breath') {
        html.classList.toggle('calm', !on);
        toast(on ? 'Atmosphäre atmet wieder' : 'Atmosphäre pausiert');
      } else if (type === 'reduce') {
        html.classList.toggle('reduce-motion', on);
        toast(on ? 'Bewegung reduziert' : 'Bewegung wieder aktiv');
      } else if (type === 'glass') {
        toast('Glas-Trägerfläche bleibt für AA-Kontrast fest');
      } else {
        toast(on ? 'Aktiviert (Demo)' : 'Deaktiviert (Demo)');
      }
      return;
    }

    // segmented controls (non-tab)
    const segBtn = t.closest('.seg button[aria-pressed]');
    if (segBtn) {
      const group = segBtn.closest('.seg');
      const isView = group && group.getAttribute('aria-label') === 'Kalenderansicht';
      if (isView) {
        if (segBtn.dataset.toast) { toast(segBtn.dataset.toast); return; }
        $$('button', group).forEach((b) => b.setAttribute('aria-pressed', String(b === segBtn)));
      } else {
        $$('button', group).forEach((b) => b.setAttribute('aria-pressed', String(b === segBtn)));
        toast(segBtn.dataset.mode === 'ask' ? 'Standardmodus: Fragen (Demo)' : 'Standardmodus: Umsetzen (Demo)');
      }
      return;
    }

    // sessions
    const sessionBtn = t.closest('[data-session-open]');
    if (sessionBtn) { openSession(sessionBtn.dataset.sessionOpen); return; }

    // calendar: new event (static + dynamic)
    const newEvent = t.closest('[data-new-event]');
    if (newEvent) { openEventDialog(null, newEvent); return; }
    if (t.closest('#cal-today-btn, [data-today]')) { selectDay(TODAY); toast('Heute: 21. Dezember 2026'); return; }

    // calendar color picks
    const calPick = t.closest('.cal-pick');
    if (calPick) {
      $$('.cal-pick').forEach((b) => b.setAttribute('aria-pressed', String(b === calPick)));
      return;
    }

    // password visibility
    const pwToggle = t.closest('[data-pw-toggle]');
    if (pwToggle) {
      const input = document.getElementById(pwToggle.dataset.pwToggle);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pwToggle.setAttribute('aria-pressed', String(show));
      pwToggle.setAttribute('aria-label', show ? 'Passwort verbergen' : 'Passwort anzeigen');
      const use = $('use', pwToggle);
      if (use) use.setAttribute('href', show ? '#i-eye-off' : '#i-eye');
      return;
    }

    // quick phrases
    if (t.closest('#add-phrase')) { addPhraseRow(''); return; }
    const delPhrase = t.closest('[data-del-phrase]');
    if (delPhrase) {
      const row = delPhrase.closest('.phrase-row');
      if (row) row.remove();
      renumberPhrases();
      toast('Quick Phrase gelöscht');
      return;
    }

    // generic toast action
    const toastBtn = t.closest('[data-toast]');
    if (toastBtn) { toast(toastBtn.dataset.toast); return; }
  });

  /* ---------- Forms ---------- */
  const composer = $('#composer');
  if (composer) {
    composer.addEventListener('submit', (e) => { e.preventDefault(); sendComposer(); });
    const ta = $('#composer-input');
    if (ta) {
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendComposer(); }
      });
    }
  }
  const eventForm = $('#event-form');
  if (eventForm) {
    eventForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = ($('#ev-title').value || '').trim() || 'Neuer Termin';
      closeOverlay();
      toast(`„${title}“ gespeichert (Demo)`);
    });
  }
  const loginForm = $('#login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      setScreen('chat');
      toast('Angemeldet als Benjamin Steimer (Demo)');
    });
  }

  /* ---------- Palette input ---------- */
  const palInput = $('#palette-input');
  if (palInput) {
    palInput.addEventListener('input', () => renderPalette(palInput.value));
    palInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = $('#palette-list .pal-item');
        if (first) first.click();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = $$('#palette-list .pal-item');
        if (!items.length) return;
        const cur = document.activeElement;
        const idx = items.indexOf(cur);
        if (idx === -1) { (e.key === 'ArrowDown' ? items[0] : items[items.length - 1]).focus(); return; }
        const next = (idx + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
        items[next].focus();
      }
    });
    $('#palette-list').addEventListener('keydown', (e) => {
      const items = $$('#palette-list .pal-item');
      if (!items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = items.indexOf(document.activeElement);
        const next = (idx + (e.key === 'ArrowDown' ? 1 : items.length - 1) + items.length) % items.length;
        items[next].focus();
      }
    });
  }

  /* ---------- Global keyboard ---------- */
  document.addEventListener('keydown', (e) => {
    if (state.activeOverlay) {
      if (e.key === 'Escape') { e.preventDefault(); closeOverlay(); return; }
      if (e.key === 'Tab') { trapTab(state.activeOverlay, e); }
      return;
    }
    if (e.key === 'Escape') {
      const openMenu = $$('.menu').find((m) => !m.hidden);
      if (openMenu) {
        e.preventDefault();
        closeAllMenus();
        const btn = $(':scope > .chip-btn', openMenu.closest('.menu-wrap'));
        if (btn) btn.focus({ preventScroll: true });
        return;
      }
      if (state.factsOpen) { e.preventDefault(); closeFacts(); return; }
      if (state.screen === 'settings') { e.preventDefault(); closeSettings(); return; }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (state.screen !== 'settings' || true) openPalette();
      return;
    }
    if (e.key === 'Tab' && trapContainer) trapTab(trapContainer, e);
  });

  /* ---------- Media query changes ---------- */
  mqMobile.addEventListener('change', () => {
    if (!mqMobile.matches) {
      state.factsOpen = false;
      body.classList.remove('facts-open');
    }
    syncRail();
  });

  /* ---------- Init ---------- */
  function init() {
    applyTheme(state.theme, { sync: false });
    renderCalendar();
    renderDay(state.daySelected);
    if (state.screen === 'settings') {
      state.canvas = 'chat';
      state.lastNonSettings = 'chat';
    } else if (state.screen !== 'chat' && state.screen !== 'login') {
      state.lastNonSettings = state.screen;
    }
    setScreen(state.screen);
    syncRail();
    syncURLState();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { html.dataset.fonts = 'ready'; });
    }
  }
  init();
})();
