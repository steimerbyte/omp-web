/* omp-web · Konzept „Kommandobrücke“ – Interaktionen für den Click-Dummy (offline, ohne Abhängigkeiten) */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMobile = () => window.matchMedia('(max-width: 760px)').matches;
  const motionReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';

  const html = document.documentElement;
  const app = $('#app');

  const state = {
    baseScreen: 'chat',
    session: 1,
    navOpen: false,
    paletteOpen: false,
    login: false,
    themePref: 'dark',
    theme: 'dark',
    density: 'compact',
    motion: 'system',
    filter: 'all',
    weekOffset: 0,
    selectedDay: '2026-12-21',
    selectedEvent: 'design-review',
    palIndex: 0,
    palVisible: [],
    prevFocus: null,
    prevNavFocus: null,
    pendingG: false,
    gTimer: null,
  };

  /* ------------------------------------------------------------------ */
  /* Theme / Darstellung                                                 */
  /* ------------------------------------------------------------------ */
  function resolveTheme(pref) {
    if (pref === 'system') return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    return pref;
  }
  function setThemePref(pref, opts = {}) {
    state.themePref = pref;
    state.theme = resolveTheme(pref);
    html.dataset.theme = state.theme;
    const target = state.theme === 'dark' ? 'hellem' : 'dunklem';
    $$('.js-theme-toggle').forEach((b) => {
      b.setAttribute('aria-label', `Zu ${target} Theme wechseln`);
      b.title = `Zu ${target} Theme wechseln`;
    });
    $$('#themeSeg .seg-btn').forEach((b) => b.classList.toggle('is-on', b.dataset.themeSet === pref));
    if (!opts.silent) renderView();
  }
  function toggleTheme() {
    setThemePref(state.theme === 'dark' ? 'light' : 'dark');
  }
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (state.themePref === 'system') setThemePref('system');
  });

  /* ------------------------------------------------------------------ */
  /* Sitzungen                                                           */
  /* ------------------------------------------------------------------ */
  const SESSIONS = {
    1: { title: 'Sidebar Split-Pane: Explorer-Overlay mobil', branch: 'feat/explorer-overlay', model: 'claude-sonnet-4-5', ctx: '84k/200k · 42%', ctxPct: 42 },
    2: { title: 'Kalender-Wafer: 6-Wochen-Raster', branch: 'fix/kalender-wafer', model: 'gpt-5.2-codex', ctx: '31k/200k · 16%', ctxPct: 16 },
    3: { title: 'Newsletter-Pipeline: KI-Tools', branch: 'main', model: 'deepseek-v4', ctx: '18k/200k · 9%', ctxPct: 9 },
  };
  let session4Created = false;
  let runSeq = 5;

  function ensureSession4() {
    if (session4Created) return;
    session4Created = true;
    SESSIONS[4] = { title: 'Neue Sitzung', branch: 'main', model: state.model, ctx: '0k/200k · 0%', ctxPct: 0 };
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab is-idle';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    tab.dataset.session = '4';
    tab.innerHTML = '<span class="tab-dot"></span><span class="tab-title">Neue Sitzung</span>';
    $('#tabAdd').before(tab);

    const pane = document.createElement('div');
    pane.className = 'log session-pane';
    pane.dataset.sessionPane = '4';
    pane.hidden = true;
    pane.innerHTML = `<article class="run">
      <header class="run-head"><span class="run-id">RUN 01</span><span class="run-model">${esc(state.model)}</span><span class="run-meta">· bereit</span><span class="pill pill--run"><span class="pill-dot"></span> Bereit</span></header>
      <div class="run-body">
        <div class="msg"><div class="msg-tag msg-tag--agent"><span class="m">◆ AGENT</span><span class="msg-time">jetzt</span></div>
          <p class="prose">Neue Sitzung in <code>omp-web</code> auf <code>main</code>. Beschreibe die Aufgabe im Composer oder springe mit <code>⌘K</code> zu einer bestehenden Sitzung.</p></div>
      </div>
    </article>`;
    $('#logScroll').appendChild(pane);

    const insp = document.createElement('div');
    insp.className = 'insp-pane';
    insp.dataset.inspPane = '4';
    insp.hidden = true;
    insp.innerHTML = `<div class="insp-card"><div class="insp-head"><span class="insp-title"><svg class="ic" aria-hidden="true"><use href="#i-branch"/></svg> Sitzung</span><span class="insp-meta">omp-web</span></div>
      <div class="kv-row"><span class="k">Branch</span><span class="v"><code>main</code></span></div>
      <div class="kv-row"><span class="k">Kontext</span><span class="v">0k / 200k · 0%</span></div></div>`;
    $('.inspector').appendChild(insp);
  }

  function switchSession(n, opts = {}) {
    if (n === 4) ensureSession4();
    const meta = SESSIONS[n];
    if (!meta) return;
    state.session = n;
    state.model = meta.model;
    $$('.tab[data-session]').forEach((t) => {
      const on = Number(t.dataset.session) === n;
      t.classList.toggle('is-active', on);
      t.classList.toggle('is-idle', !on && t.dataset.session !== '1');
      t.setAttribute('aria-selected', String(on));
    });
    $$('.session-pane').forEach((p) => { p.hidden = Number(p.dataset.sessionPane) !== n; });
    $$('.insp-pane').forEach((p) => { p.hidden = Number(p.dataset.inspPane) !== n; });
    updateContext();
    const sbm = $('#sbModel'); if (sbm) sbm.textContent = meta.model;
    const sbb = $('#sbBranch'); if (sbb) sbb.textContent = meta.branch;
    const sbc = $('#sbCtx'); if (sbc) sbc.textContent = meta.ctx;
    const fill = $('.sb-ctx-fill'); if (fill) fill.style.width = meta.ctxPct + '%';
    const mc = $('#modelChipLabel'); if (mc) mc.textContent = meta.model;
    const mctx = $('.mobile-ctx'); if (mctx) {
      mctx.querySelector('.ctx-model').textContent = meta.model;
      mctx.querySelector('.ctx-bar > span').style.width = meta.ctxPct + '%';
      mctx.querySelector('.ctx-pct').textContent = meta.ctxPct + '%';
    }
    if (!opts.silent) scrollToCurrentRun(n);
  }

  function scrollToCurrentRun(n) {
    requestAnimationFrame(() => {
      const sc = $('#logScroll');
      const pane = $(`.session-pane[data-session-pane="${n}"]`);
      if (!sc || !pane) return;
      const runs = pane.querySelectorAll('.run');
      const last = runs[runs.length - 1];
      if (!last) return;
      const delta = last.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8;
      sc.scrollTop = Math.max(0, sc.scrollTop + delta);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Ansichten / URL                                                     */
  /* ------------------------------------------------------------------ */
  function syncUrl() {
    try {
      const sp = new URLSearchParams();
      let scr = state.baseScreen;
      if (state.login) scr = 'login';
      else if (state.navOpen) scr = 'nav';
      else if (state.paletteOpen) scr = 'palette';
      sp.set('screen', scr);
      sp.set('theme', state.theme);
      history.replaceState(null, '', location.pathname + '?' + sp.toString());
    } catch (_) { /* file:// erlaubt evtl. kein replaceState */ }
  }

  function updateContext() {
    const crumb = $('#crumbTitle');
    const bc = $('#branchChip');
    if (!crumb || !bc) return;
    if (state.baseScreen === 'chat') {
      const meta = SESSIONS[state.session];
      if (meta) { crumb.textContent = meta.title; bc.textContent = meta.branch; }
    } else if (state.baseScreen === 'calendar') {
      crumb.textContent = 'Kalender'; bc.textContent = 'main';
    } else if (state.baseScreen === 'settings') {
      crumb.textContent = 'Einstellungen'; bc.textContent = 'main';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Overlay-A11y: Hintergrund inert + aria-hidden, Fokusfalle, -rückgabe */
  /* ------------------------------------------------------------------ */
  const BG_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);
  const bgInertSaved = new Map();

  function activeDialog() {
    if (state.login) return null;
    if (state.paletteOpen) return $('#paletteLayer');
    if (state.navOpen) return $('#navSheet');
    return null;
  }

  function activeOverlayRoots() {
    if (state.login) return [];
    if (state.paletteOpen) {
      const layer = $('#paletteLayer');
      return layer ? [layer] : [];
    }
    if (state.navOpen) {
      const roots = [];
      const scrim = $('#navScrim');
      const sheet = $('#navSheet');
      if (scrim) roots.push(scrim);
      if (sheet) roots.push(sheet);
      return roots;
    }
    return [];
  }

  function syncOverlayInert() {
    const roots = activeOverlayRoots();
    const active = roots.length > 0;
    for (const el of Array.from(bgInertSaved.keys())) {
      if (!active || !document.body.contains(el) || el.parentElement !== document.body || roots.includes(el)) {
        const prev = bgInertSaved.get(el);
        el.inert = prev.inert;
        if (prev.inert) el.setAttribute('inert', ''); else el.removeAttribute('inert');
        if (prev.ariaHidden === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', prev.ariaHidden);
        bgInertSaved.delete(el);
      }
    }
    if (!active) return;
    for (const el of Array.from(document.body.children)) {
      if (BG_SKIP_TAGS.has(el.tagName) || roots.includes(el)) continue;
      if (!bgInertSaved.has(el)) bgInertSaved.set(el, { inert: !!el.inert, ariaHidden: el.getAttribute('aria-hidden') });
      el.inert = true;
      el.setAttribute('aria-hidden', 'true');
    }
    for (const el of roots) {
      el.inert = false;
      el.removeAttribute('inert');
      el.removeAttribute('aria-hidden');
    }
  }

  function focusableIn(root) {
    if (!root) return [];
    return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter((el) => !el.closest('[hidden]') && !el.disabled && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
  }

  function focusDialogTarget() {
    if (state.paletteOpen) {
      const input = $('#paletteInput');
      if (input) { try { input.focus({ preventScroll: true }); } catch (_) {} }
      return;
    }
    if (!state.navOpen) return;
    const el = isMobile() ? $('#navClose') : $('#navSearch');
    if (el) { try { el.focus({ preventScroll: true }); } catch (_) {} }
  }

  function navFallbackFocus() {
    const list = [isMobile() ? $('.bb-btn[data-nav="nav"]') : $('.rail-btn[data-nav="nav"]'), $('#omniboxBtn'), $('#topProjectBtn')];
    return list.find((el) => el && !el.closest('[hidden]') && el.getClientRects().length > 0) || null;
  }

  function restoreFocus(el) {
    if (el && document.contains(el) && !el.closest('[hidden]') && el.getClientRects().length > 0) {
      try { el.focus({ preventScroll: true }); return true; } catch (_) {}
    }
    return false;
  }

  function renderView() {
    $$('.screen').forEach((s) => { s.hidden = s.id !== 'screen-' + state.baseScreen; });
    $('#loginLayer').hidden = !state.login;
    document.body.classList.toggle('is-login', state.login);
    const navVisible = state.navOpen && !state.login;
    const palVisible = state.paletteOpen && !state.login;
    $('#navSheet').hidden = !navVisible;
    $('#navScrim').hidden = !navVisible;
    $('#paletteLayer').hidden = !palVisible;
    app.dataset.view = state.baseScreen;
    const railTarget = navVisible ? 'nav' : state.baseScreen;
    $$('.rail-btn[data-nav]').forEach((b) => {
      const on = b.dataset.nav === railTarget;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.bb-btn[data-nav]').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === railTarget));
    syncOverlayInert();
    syncUrl();
  }

  function setBaseScreen(name) {
    if (!['chat', 'calendar', 'settings'].includes(name)) return;
    state.baseScreen = name;
    if (name !== 'chat') state.login = false;
    if (name !== 'calendar') hideQuickAdd();
    updateContext();
    if (name === 'calendar') renderCalendar();
    renderView();
  }

  /* ------------------------------------------------------------------ */
  /* Befehlspalette                                                      */
  /* ------------------------------------------------------------------ */
  let PALETTE = [];
  function buildPalette() {
    const isMac = false; // Konzept zeigt ⌘; Tastatur akzeptiert ⌘ und Ctrl
    PALETTE = [
      { group: 'Sitzungen', title: 'Sidebar Split-Pane: Explorer-Overlay mobil', sub: 'läuft · Run 05 · claude-sonnet-4-5', kind: 'Sitzung', kbd: '⌘1', icon: 'chat', kw: 'session explorer overlay mobil', run: () => { closeNav(); setBaseScreen('chat'); switchSession(1); } },
      { group: 'Sitzungen', title: 'Kalender-Wafer: 6-Wochen-Raster', sub: 'fertig · 18/18 Tests · gpt-5.2-codex', kind: 'Sitzung', kbd: '⌘2', icon: 'chat', kw: 'session kalender wafer raster', run: () => { closeNav(); setBaseScreen('chat'); switchSession(2); } },
      { group: 'Sitzungen', title: 'Newsletter-Pipeline: KI-Tools', sub: 'geplant · Mo 08:00 · deepseek-v4', kind: 'Sitzung', kbd: '⌘3', icon: 'clock', kw: 'session newsletter ki tools scheduled', run: () => { closeNav(); setBaseScreen('chat'); switchSession(3); } },
      { group: 'Ansichten', title: 'Chat öffnen', sub: 'Aktive Sitzung mit Run-Blöcken', kind: 'Ansicht', kbd: 'G C', icon: 'chat', kw: 'chat session conversation', run: () => { closeNav(); setBaseScreen('chat'); } },
      { group: 'Ansichten', title: 'Alles & Explorer', sub: 'Slide-over mit Orten, Sitzungen und Dateibaum', kind: 'Ansicht', kbd: '⌘E', icon: 'grid', kw: 'alles explorer dateibaum navigation slideover projekte', run: () => { if (state.baseScreen !== 'chat') setBaseScreen('chat'); openNav(); } },
      { group: 'Ansichten', title: 'Kalender', sub: 'Agenda, Wochenleiste und geplante Läufe', kind: 'Ansicht', kbd: 'G K', icon: 'calendar', kw: 'kalender termin agenda woche monat scheduled tasks', run: () => { closeNav(); setBaseScreen('calendar'); } },
      { group: 'Ansichten', title: 'Geplante Aufgaben', sub: 'Scheduled Tasks: Newsletter KI-Tools · Mo 08:00', kind: 'Ansicht', kbd: 'G P', icon: 'clock', kw: 'tasks cron scheduled newsletter läufe', run: () => { closeNav(); setBaseScreen('calendar'); const el = $('#tasksPanel'); if (el) el.scrollIntoView({ block: 'center' }); } },
      { group: 'Ansichten', title: 'Einstellungen', sub: 'Modelle, Rollen, Theme, Quick Phrases, Zugang', kind: 'Ansicht', kbd: '⌘,', icon: 'sliders', kw: 'settings einstellungen modelle rollen theme zugang accounts skills', run: () => { closeNav(); setBaseScreen('settings'); } },
      { group: 'Aktionen', title: 'Theme wechseln', sub: 'Zwischen Dunkel und Hell umschalten', kind: 'Aktion', kbd: 'G T', icon: 'moon', kw: 'theme dark light hell dunkel wechseln', run: () => { toggleTheme(); } },
      { group: 'Aktionen', title: 'Quick Phrase: Review starten', sub: '„Prüfe die letzten Änderungen auf Korrektheit, Randfälle und Tests.“', kind: 'Aktion', kbd: '/review', icon: 'spark', kw: 'quick phrase review prompt', run: () => { insertQuickPhrase('Prüfe die letzten Änderungen auf Korrektheit, Randfälle und Tests.'); } },
      { group: 'Aktionen', title: 'Quick Phrase: Build & Tests', sub: '„Führe Build und betroffene Tests aus und melde nur Abweichungen.“', kind: 'Aktion', kbd: '/build', icon: 'terminal', kw: 'quick phrase build tests prompt', run: () => { insertQuickPhrase('Führe Build und betroffene Tests aus und melde nur Abweichungen.'); } },
      { group: 'Aktionen', title: 'Zugang: Passwortfeld fokussieren', sub: 'Einstellungen → Zugang', kind: 'Aktion', kbd: '', icon: 'key', kw: 'passwort access login zugang fokus', run: () => { closeNav(); setBaseScreen('settings'); const el = $('#pwInput'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } } },
      { group: 'Aktionen', title: 'Neue Sitzung', sub: 'Leere Sitzung in omp-web auf main starten', kind: 'Aktion', kbd: '⌘N', icon: 'plus', kw: 'new session neue sitzung', run: () => { closeNav(); setBaseScreen('chat'); switchSession(4); $('#composerInput').focus(); } },
      { group: 'Aktionen', title: 'Sitzung schließen / Esc', sub: 'Overlays schließen und zur Sitzung zurückkehren', kind: 'Aktion', kbd: 'Esc', icon: 'x', kw: 'close schließen esc', run: () => { closeNav(); setBaseScreen('chat'); } },
    ];
  }

  function insertQuickPhrase(text) {
    closeNav();
    setBaseScreen('chat');
    const ta = $('#composerInput');
    ta.value = text;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  function renderPalette() {
    const input = $('#paletteInput');
    const list = $('#paletteList');
    const q = norm(input.value.trim());
    const filtered = PALETTE.filter((c) => !q || norm(`${c.title} ${c.sub} ${c.kind} ${c.group} ${c.kw}`).includes(q));
    state.palVisible = filtered;
    if (!filtered.length) {
      state.palIndex = -1;
      list.innerHTML = `<div class="pal-empty">Kein Befehl gefunden für „${esc(input.value.trim())}“.<br>Versuche <span class="kbd">Esc</span> zum Schließen.</div>`;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    if (state.palIndex < 0 || state.palIndex >= filtered.length) state.palIndex = 0;
    let markup = '';
    let lastGroup = null;
    filtered.forEach((cmd, i) => {
      if (cmd.group !== lastGroup) {
        markup += `<div class="pal-group-label label">${esc(cmd.group)}</div>`;
        lastGroup = cmd.group;
      }
      markup += `<button type="button" class="pal-item" id="pal-opt-${i}" role="option" data-index="${i}" aria-selected="${i === state.palIndex}">
        <span class="pi-ic"><svg class="ic" aria-hidden="true"><use href="#i-${cmd.icon}"/></svg></span>
        <span class="pi-main"><span class="pi-title">${esc(cmd.title)}</span><span class="pi-sub">${esc(cmd.sub)}</span></span>
        <span class="pi-kind">${esc(cmd.kind)}</span>
        ${cmd.kbd ? `<span class="kbd">${esc(cmd.kbd)}</span>` : ''}
      </button>`;
    });
    list.innerHTML = markup;
    input.setAttribute('aria-activedescendant', `pal-opt-${state.palIndex}`);
  }

  function updatePalSelection() {
    $$('#paletteList .pal-item').forEach((el) => {
      const on = Number(el.dataset.index) === state.palIndex;
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
    $('#paletteInput').setAttribute('aria-activedescendant', `pal-opt-${state.palIndex}`);
  }

  function movePal(delta) {
    if (!state.palVisible.length) return;
    state.palIndex = (state.palIndex + delta + state.palVisible.length) % state.palVisible.length;
    updatePalSelection();
  }

  function executePaletteIndex(i) {
    const cmd = state.palVisible[i];
    if (!cmd) return;
    closePalette({ restore: false });
    cmd.run();
  }

  function openPalette(opts = {}) {
    if (state.paletteOpen) return;
    const active = document.activeElement;
    state.prevFocus = active && active !== document.body ? active : null;
    state.paletteOpen = true;
    state.palIndex = 0;
    const input = $('#paletteInput');
    input.value = '';
    renderPalette();
    renderView();
    if (opts.focus !== false) {
      requestAnimationFrame(() => { if (state.paletteOpen) { try { input.focus({ preventScroll: true }); } catch (_) {} } });
      setTimeout(() => { if (state.paletteOpen) { try { input.focus({ preventScroll: true }); } catch (_) {} } }, 30);
    }
  }

  function closePalette(opts = {}) {
    if (!state.paletteOpen) return;
    state.paletteOpen = false;
    const target = state.prevFocus;
    state.prevFocus = null;
    renderView();
    if (opts.restore !== false) {
      const fb = target || $('#omniboxBtn');
      const go = () => { if (!restoreFocus(fb)) restoreFocus($('#omniboxBtn')); };
      requestAnimationFrame(go);
      setTimeout(go, 30);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Slide-over „Alles“ + Explorer                                       */
  /* ------------------------------------------------------------------ */
  const FILE_PREVIEWS = {
    'app-shell': {
      name: 'AppShell.tsx', sub: 'components · 1.284 Zeilen · TSX', status: 'M', foot: 'Zuletzt geändert vor 4 Min · feat/explorer-overlay',
      lines: [
        [144, '<span class="kw">export function</span> AppShell({ children }: Props) {'],
        [145, '  <span class="kw">const</span> [explorerOpen, setExplorerOpen] = useState(<span class="kw">false</span>);'],
        [146, '  <span class="kw">const</span> isMobile = useMedia(<span class="str">"(max-width: 900px)"</span>);'],
        [147, '  <span class="kw">const</span> sheetRef = useRef&lt;HTMLDivElement&gt;(<span class="kw">null</span>);'],
        [148, ''],
        [149, '  <span class="cm">// Mobil liegt der Explorer als Overlay über dem Chat</span>'],
        [150, '  useFocusTrap(sheetRef, isMobile &amp;&amp; open);', true],
        [151, '  useEscape(isMobile &amp;&amp; open, close);', true],
        [152, ''],
        [153, '  <span class="kw">return</span> isMobile ? ('],
        [154, '    &lt;Overlay ref={sheetRef} open={open}&gt;'],
        [155, '      &lt;FileExplorer onClose={close} /&gt;'],
        [156, '    &lt;/Overlay&gt;'],
        [157, '  ) : ('],
        [158, '    &lt;Split panel={&lt;FileExplorer /&gt;}&gt;{children}&lt;/Split&gt;'],
        [159, '  );'],
        [160, '}'],
      ],
    },
    'calendar-view': {
      name: 'CalendarView.tsx', sub: 'components/calendar · 612 Zeilen · TSX', status: 'M', foot: 'Zuletzt geändert vor 26 Min · fix/kalender-wafer',
      lines: [
        [42, '<span class="kw">export function</span> CalendarView({ cursor, events }: Props) {'],
        [43, '  <span class="kw">const</span> isMobile = useMedia(<span class="str">"(max-width: 760px)"</span>);'],
        [44, '  <span class="kw">const</span> weeks = buildMonthGrid(cursor, <span class="str">6</span>);'],
        [45, '  <span class="kw">const</span> week = buildWeekStrip(cursor, events);'],
        [46, ''],
        [47, '  <span class="cm">// Mobil: Agenda + kompakte Wochenleiste statt 6-Wochen-Raster</span>'],
        [48, '  <span class="kw">if</span> (isMobile) <span class="kw">return</span> &lt;Agenda day={cursor} events={week} /&gt;;'],
        [49, '  <span class="kw">return</span> &lt;MonthGrid weeks={weeks} events={events} /&gt;;', true],
        [50, '}'],
      ],
    },
    'chat-input': {
      name: 'ChatInput.tsx', sub: 'components · 487 Zeilen · TSX', status: '', foot: 'Zuletzt geändert vor 2 Std · main',
      lines: [
        [88, '<span class="kw">export function</span> ChatInput({ onSend }: Props) {'],
        [89, '  <span class="kw">const</span> [value, setValue] = useState(<span class="str">""</span>);'],
        [90, '  <span class="kw">const</span> send = () =&gt; { <span class="kw">if</span> (!value.trim()) <span class="kw">return</span>; onSend(value.trim()); setValue(<span class="str">""</span>); };'],
        [91, '  <span class="kw">return</span> ('],
        [92, '    &lt;form onSubmit={(e) =&gt; { e.preventDefault(); send(); }}&gt;'],
        [93, '      &lt;textarea value={value} onChange={(e) =&gt; setValue(e.target.value)} /&gt;'],
        [94, '    &lt;/form&gt;'],
        [95, '  );'],
        [96, '}'],
      ],
    },
    'chat-window': {
      name: 'ChatWindow.tsx', sub: 'components · 743 Zeilen · TSX', status: '', foot: 'Zuletzt geändert vor 3 Std · main',
      lines: [
        [120, '<span class="kw">export function</span> ChatWindow({ session }: Props) {'],
        [121, '  <span class="kw">const</span> runs = useRuns(session.id);'],
        [122, '  <span class="kw">return</span> ('],
        [123, '    &lt;div className=<span class="str">"log-scroll"</span> role=<span class="str">"log"</span>&gt;'],
        [124, '      {runs.map((run) =&gt; &lt;RunBlock key={run.id} run={run} /&gt;)}'],
        [125, '    &lt;/div&gt;'],
        [126, '  );'],
        [127, '}'],
      ],
    },
    'app-rail': {
      name: 'AppRail.tsx', sub: 'components · 96 Zeilen · TSX', status: 'A', foot: 'Neu · vor 4 Min · feat/explorer-overlay',
      lines: [
        [1, '<span class="kw">const</span> ITEMS = [', true],
        [2, '  { id: <span class="str">"chat"</span>, kbd: <span class="str">"⌘1"</span> },'], true,
        [3, '  { id: <span class="str">"all"</span>, kbd: <span class="str">"⌘E"</span> },'], true,
        [4, '  { id: <span class="str">"calendar"</span>, kbd: <span class="str">"G K"</span> },'], true,
        [5, '  { id: <span class="str">"settings"</span>, kbd: <span class="str">"⌘,"</span> },'], true,
        [6, '];'],
        [7, ''],
        [8, '<span class="kw">export function</span> AppRail() { <span class="kw">return</span> &lt;nav className=<span class="str">"rail"</span> aria-label=<span class="str">"Hauptnavigation"</span> /&gt;; }'],
      ],
    },
    concept: {
      name: 'CONCEPT.md', sub: 'concepts/kommandobruecke · Markdown', status: 'A', foot: 'Neu · Konzept Item #114 · 2026-12-21',
      lines: [
        [1, '# Kommandobrücke'], [2, ''], [3, '> Command-first / Keyboard Launcher'], [4, ''],
        [5, '- Icon-Rail 56 px, Omnibox ⌘K, Sitzungen als Tabs'], [6, '- Chat als Monospace-Log mit Run-Blöcken'], [7, '- „Alles“ als Slide-over, Explorer als fokussiertes Panel'], [8, '- Kalender: Agenda + kompakte Wochenleiste + geplante Läufe'],
      ],
    },
    'session-store': {
      name: 'session-store.ts', sub: 'lib · 214 Zeilen · TS', status: '', foot: 'Zuletzt geändert vor 5 Std · main',
      lines: [
        [31, '<span class="kw">export const</span> sessionStore = createStore(() =&gt; ({'],
        [32, '  activeId: <span class="str">"sidebar-split-pane"</span>,'],
        [33, '  order: [<span class="str">"sidebar-split-pane"</span>, <span class="str">"kalender-wafer"</span>, <span class="str">"newsletter-ki-tools"</span>],'],
        [34, '  runs: <span class="kw">new</span> Map&lt;string, Run[]&gt;(),'],
        [35, '}));'],
      ],
    },
    newsletter: {
      name: 'newsletter-schedule.ts', sub: 'lib · 58 Zeilen · TS', status: 'A', foot: 'Neu · vor 41 Min · main',
      lines: [
        [1, '<span class="kw">export const</span> newsletterRun = {', true],
        [2, '  id: <span class="str">"newsletter-ki-tools"</span>,'], true,
        [3, '  cron: <span class="str">"0 8 * * 1"</span>,'], true,
        [4, '  nextRun: <span class="str">"2026-12-28T08:00:00+01:00"</span>,'], true,
        [5, '  requiresApproval: <span class="kw">true</span>,'], true,
        [6, '};'],
      ],
    },
  };

  const DETAIL_VIEWS = {
    explorer: { title: 'Explorer', crumb: 'omp-web / components', metaHtml: '<span class="tag tag--accent">main</span> 2 geändert', icon: 'code' },
    stars: {
      title: 'StarSearch', crumb: 'Worktree feat/vector-index', metaHtml: '<span class="tag tag--amber">Worktree</span> 1 Sitzung', icon: 'star',
      body: `<div class="d-grid">
        <div class="d-card d-card--wide"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>StarSearch · feat/vector-index</div>
          <div class="d-row"><span class="grow">Sitzung: Vektor-Index auf SQLite umstellen</span><span class="muted">gestern · 14 Schritte</span></div>
          <div class="d-row"><span class="grow">Offene Punkte: 2 (Benchmark, Migration)</span><span class="muted">gpt-5.2-codex</span></div>
          <div class="d-note">StarSearch liegt in einem eigenen Worktree. Sitzungen werden über ⌘K oder den Sitzungs-Switcher geöffnet.</div>
        </div>
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-branch"/></svg>Worktree</div>
          <div class="d-row"><span class="grow">../StarSearch-vector-index</span><span class="muted">feat/vector-index</span></div>
          <div class="d-row"><span class="grow">Letzter Commit</span><span class="muted">vor 3 Tg</span></div></div>
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-calendar"/></svg>Nächster Termin</div>
          <div class="d-row"><span class="grow">Sprint-Planung</span><span class="muted">Mo · 14:00</span></div>
          <div class="d-row"><span class="grow">Redaktionsschluss Newsletter</span><span class="muted">Di · 16:00</span></div></div>
      </div>`,
    },
    worktrees: {
      title: 'Worktrees', crumb: 'omp-web', metaHtml: '<span class="tag tag--accent">2 aktiv</span>', icon: 'branch',
      body: `<div class="d-grid">
        <div class="d-card d-card--wide"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-branch"/></svg>omp-web</div>
          <div class="d-row"><span class="grow">/home/steimerbyte/workspace/omp-web-steimerbyte</span><span class="muted">main · sauber</span></div>
          <div class="d-row"><span class="grow">../omp-web-overlay</span><span class="muted">feat/explorer-overlay · 3 Dateien</span></div>
          <div class="d-row"><span class="grow">../omp-web-wafer</span><span class="muted">fix/kalender-wafer · fertig</span></div>
        </div>
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-branch"/></svg>StarSearch</div>
          <div class="d-row"><span class="grow">../StarSearch-vector-index</span><span class="muted">feat/vector-index</span></div></div>
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>Geplante Bereinigung</div>
          <div class="d-row"><span class="grow">Worktree Cleanup</span><span class="muted">So 03:30 · pausiert</span></div></div>
      </div>`,
    },
    terminal: {
      title: 'Terminal', crumb: 'omp-web-overlay', metaHtml: '<span class="tag tag--accent">1 aktiv</span>', icon: 'terminal',
      body: `<div class="d-grid"><div class="d-card d-card--wide"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-terminal"/></svg>zsh · omp-web-overlay</div>
        <pre class="d-pre"><span class="cmd">$ git status --short</span>
 M components/AppShell.tsx
 M components/AppRail.tsx
 A components/AppShell.sidebar-mode.test.mjs
<span class="ok">$ bun test components/AppShell*.test.mjs</span>
 3 Dateien · 26 bestanden · 0 fehlgeschlagen · 1,9 s</pre>
        <div class="d-note">Terminal-Sitzungen laufen im Worktree der aktiven Sitzung. Schließen mit <span class="kbd">Ctrl</span>+<span class="kbd">D</span>.</div></div></div>`,
    },
    bots: {
      title: 'Bots', crumb: 'Orca · omp-web', metaHtml: '<span class="tag tag--accent">2 online</span>', icon: 'bot',
      body: `<div class="d-grid">
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-bot"/></svg>ops · fast</div>
          <div class="d-row"><span class="grow">Status</span><span class="muted">online · idle</span></div>
          <div class="d-row"><span class="grow">Rolle</span><span class="muted">Checks &amp; Toolchain</span></div></div>
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-bot"/></svg>qa-validator</div>
          <div class="d-row"><span class="grow">Status</span><span class="muted">online · prüft</span></div>
          <div class="d-row"><span class="grow">Auftrag</span><span class="muted">Konzepte A–E validieren</span></div></div>
      </div>`,
    },
    stats: {
      title: 'Stats', crumb: 'Heute · 21. Dez 2026', metaHtml: '<span class="tag tag--accent">Live</span>', icon: 'chart',
      body: `<div class="d-grid">
        <div class="d-card d-card--wide"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-chart"/></svg>Läufe heute</div>
          <div class="d-kpis"><div class="d-kpi"><div class="num">41</div><div class="lab">Runs</div></div><div class="d-kpi"><div class="num">318</div><div class="lab">Tool-Calls</div></div><div class="d-kpi"><div class="num">2,4M</div><div class="lab">Tokens</div></div><div class="d-kpi"><div class="num">96%</div><div class="lab">Grün</div></div></div></div>
        <div class="d-card d-card--wide"><div class="d-card-title">Verteilung nach Rolle</div>
          <div class="bar-row"><span style="width:64px">default</span><span class="grow"><span style="width:68%"></span></span><span class="num">28</span></div>
          <div class="bar-row"><span style="width:64px">task</span><span class="grow"><span style="width:22%"></span></span><span class="num">9</span></div>
          <div class="bar-row"><span style="width:64px">smol</span><span class="grow"><span style="width:10%"></span></span><span class="num">4</span></div>
        </div>
      </div>`,
    },
    newsletter: {
      title: 'Newsletter', crumb: 'KI-Tools · Entwurf 12/21', metaHtml: '<span class="tag tag--amber">Freigabe offen</span>', icon: 'mail',
      body: `<div class="d-grid"><div class="d-card d-card--wide"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg>Newsletter KI-Tools · Montag 08:00</div>
        <div class="d-row"><span class="grow">Top-5: Coding-Agents, Modell-Releases, Toolchain, Compute-Deals, Regulierung</span><span class="muted">5 Einträge</span></div>
        <div class="d-row"><span class="grow">Quellenprüfung</span><span class="muted">2 Quellen pro Eintrag</span></div>
        <div class="d-row"><span class="grow">Versand</span><span class="muted">erst nach Freigabe</span></div>
        <pre class="d-pre"><span class="ok">✓</span> Entwurf geladen · 2.480 Wörter · 9 Quellen
<span class="warn">⏳</span> Freigabe ausstehend · letzter Lauf: Mo, 14. Dez · 08:00</pre>
      </div></div>`,
    },
    skills: {
      title: 'Skills & Plugins', crumb: '12 installiert · 11 aktiv', metaHtml: '<span class="tag tag--accent">omp-web</span>', icon: 'puzzle',
      body: `<div class="d-grid">
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-puzzle"/></svg>Skills</div>
          <div class="d-row"><span class="grow">functional-design</span><span class="muted">aktiv</span></div>
          <div class="d-row"><span class="grow">sdd-apply</span><span class="muted">aktiv</span></div>
          <div class="d-row"><span class="grow">newsletter-draft</span><span class="muted">aktiv</span></div></div>
        <div class="d-card"><div class="d-card-title"><svg class="ic" aria-hidden="true"><use href="#i-plug"/></svg>Plugins &amp; Tools</div>
          <div class="d-row"><span class="grow">browser</span><span class="muted">aktiv</span></div>
          <div class="d-row"><span class="grow">calendar-sync</span><span class="muted">aktiv</span></div>
          <div class="d-row"><span class="grow">whatsapp-proxy</span><span class="muted">pausiert</span></div></div>
      </div>`,
    },
  };

  let explorerBodyHtml = '';
  let explorerHeadHtml = '';
  let currentDetail = 'explorer';

  function setDetail(id, opts = {}) {
    if (id === 'explorer') {
      currentDetail = 'explorer';
      $('#soDetailHead').innerHTML = explorerHeadHtml;
      $('#soDetailBody').innerHTML = explorerBodyHtml;
      bindTreeRows();
    } else {
      const d = DETAIL_VIEWS[id];
      if (!d) return;
      currentDetail = id;
      $('#soDetailHead').innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${d.icon}"/></svg><span class="so-detail-title">${esc(d.title)}</span><span class="so-detail-crumb">${esc(d.crumb)}</span><span class="so-detail-meta">${d.metaHtml}</span>`;
      $('#soDetailBody').innerHTML = d.body;
    }
    $$('#soNav [data-detail]').forEach((b) => b.classList.toggle('is-active', b.dataset.detail === id));
    $$('#soNav [data-project]').forEach((b) => {
      const on = id === 'stars' ? b.dataset.project === 'stars' : b.dataset.project === 'omp-web';
      b.classList.toggle('is-active', on);
    });
    if (opts.resetSearch !== false) {
      const search = $('#navSearch');
      if (search && search.value) { search.value = ''; applyNavFilter(''); }
    }
  }

  function bindTreeRows() {
    const tree = $('#fileTree');
    if (!tree) return;
    tree.addEventListener('click', (e) => {
      const row = e.target.closest('[data-file]');
      if (!row) return;
      selectFile(row.dataset.file);
    });
  }

  function selectFile(id) {
    const f = FILE_PREVIEWS[id];
    if (!f) return;
    $$('#fileTree [data-file]').forEach((r) => {
      const on = r.dataset.file === id;
      r.classList.toggle('is-sel', on);
      if (on) r.setAttribute('aria-selected', 'true'); else r.removeAttribute('aria-selected');
    });
    $('#previewName').textContent = f.name;
    $('#previewSub').textContent = f.sub;
    const st = $('#previewStatus');
    st.textContent = f.status || '';
    st.className = 'st ' + (f.status === 'A' ? 'st--a' : f.status === 'M' ? 'st--m' : '');
    st.style.marginLeft = 'auto';
    $('#previewCode').innerHTML = f.lines.map(([ln, code, isAdd]) => `<span class="code-line${isAdd ? ' is-add' : ''}"><span class="ln">${ln}</span><span>${code}</span></span>`).join('\n');
    $('#previewFoot').textContent = f.foot;
  }

  function openNav(opts = {}) {
    if (state.navOpen) return;
    const active = document.activeElement;
    state.prevNavFocus = active && active !== document.body ? active : null;
    state.navOpen = true;
    renderView();
    if (opts.focus !== false) {
      requestAnimationFrame(focusDialogTarget);
      setTimeout(focusDialogTarget, 40);
    }
  }

  function closeNav(opts = {}) {
    if (!state.navOpen) return;
    state.navOpen = false;
    const search = $('#navSearch');
    if (search) { search.value = ''; applyNavFilter(''); }
    const target = state.prevNavFocus;
    state.prevNavFocus = null;
    renderView();
    if (!opts || opts.restore !== false) {
      const fb = target && document.contains(target) && !target.closest('[hidden]') ? target : navFallbackFocus();
      const go = () => { if (!restoreFocus(fb)) restoreFocus(navFallbackFocus()); };
      requestAnimationFrame(go);
      setTimeout(go, 30);
    }
  }

  function applyNavFilter(qRaw) {
    const q = norm(qRaw.trim());
    const nav = $('#soNav');
    let anyVisibleInGroup = true;
    Array.from(nav.children).forEach((el) => {
      if (el.classList.contains('so-group-label')) {
        el.dataset.groupVisible = 'pending';
        el.hidden = false;
        return;
      }
      const match = !q || norm(el.textContent).includes(q);
      el.hidden = !match;
    });
    // Gruppenlabels ausblenden, wenn kein Item sichtbar
    let labels = $$('.so-group-label', nav);
    labels.forEach((label) => {
      let n = label.nextElementSibling;
      let any = false;
      while (n && !n.classList.contains('so-group-label')) {
        if (!n.hidden) any = true;
        n = n.nextElementSibling;
      }
      label.hidden = !any;
    });
    // Baum filtern
    $$('#fileTree [data-file]').forEach((row) => {
      row.hidden = q ? !norm(row.textContent).includes(q) : false;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Kalender + geplante Läufe                                           */
  /* ------------------------------------------------------------------ */
  const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const WD_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const BASE_MONDAY = '2026-12-21';
  const TODAY = '2026-12-21';

  let EVENT_SEQ = 100;
  const EVENTS = [
    { id: 'standup', day: '2026-12-21', start: '09:00', end: '09:15', title: 'Standup omp-web', project: 'omp-web', kind: 'omp', dur: '15 Min', loc: 'Matrix', tags: ['Team'], people: ['BS', 'MK', 'JL', '+1'], desc: 'Kurzer Sync: Was ist seit gestern fertig, was blockiert? Fokus auf Explorer-Overlay und Mobile-Tests.' },
    { id: 'design-review', day: '2026-12-21', start: '10:00', end: '11:00', title: 'Design-Review omp-web', project: 'omp-web', kind: 'omp', dur: '60 Min', loc: 'Raum Lichtung', tags: ['Review', 'Item #114'], people: ['BS', 'MK', 'AL'], desc: 'Konzept „Kommandobrücke“ vorstellen: Icon-Rail, Omnibox, Run-Blöcke und Statuszeile. Entscheidung zu Theme-Tokens und Mobile-Palette.' },
    { id: 'sprint', day: '2026-12-21', start: '14:00', end: '15:30', title: 'Sprint-Planung', project: 'StarSearch', kind: 'star', dur: '90 Min', loc: 'Raum Werft', tags: ['Planung'], people: ['BS', 'MK', 'TR', '+2'], desc: 'Sprint 52 planen: offene Punkte aus dem UI-Redesign, Priorisierung von Mobile und Kalender-Wafer.' },
    { id: 'fokus', day: '2026-12-21', start: '16:30', end: '17:30', title: 'Fokusblock: Kalender-Wafer', project: 'omp-web', kind: 'omp', dur: '60 Min', loc: 'Fokus / stumm', tags: ['Fokus'], people: ['BS'], desc: '6-Wochen-Raster für Mobile prüfen und die Wochenleiste kompaktieren. Keine Meetings.' },
    { id: 'codereview', day: '2026-12-22', start: '09:30', end: '10:15', title: 'Code-Review: Explorer-Overlay', project: 'omp-web', kind: 'omp', dur: '45 Min', loc: 'Meet', tags: ['Review'], people: ['BS', 'MK'], desc: 'Diff von AppShell.tsx und AppRail.tsx durchgehen, Fokus-Falle und Esc-Handling prüfen.' },
    { id: 'redaktion', day: '2026-12-22', start: '16:00', end: '16:30', title: 'Redaktionsschluss Newsletter', project: 'StarSearch', kind: 'star', dur: '30 Min', loc: 'Async', tags: ['Newsletter'], people: ['BS', 'TR'], desc: 'Top-5 KI-Tools für den Montagslauf festklopfen und Quellen gegenprüfen.' },
    { id: 'fokus2', day: '2026-12-23', start: '09:00', end: '11:00', title: 'Fokusblock: Kommandobrücke', project: 'omp-web', kind: 'omp', dur: '120 Min', loc: 'Fokus / stumm', tags: ['Fokus'], people: ['BS'], desc: 'Befehlspalette, Run-Blöcke und Statuszeile für den Click-Dummy finalisieren.' },
    { id: 'freigabe', day: '2026-12-23', start: '11:30', end: '12:00', title: 'Newsletter KI-Tools: Freigabe', project: 'StarSearch', kind: 'star', dur: '30 Min', loc: 'Raum Werft', tags: ['Freigabe'], people: ['BS', 'TR'], desc: 'Entwurf für den Newsletter-Lauf am Montag freigeben.' },
    { id: 'heilig', day: '2026-12-24', start: '—', end: '', title: 'Heiligabend', project: 'Persönlich', kind: 'pers', dur: 'Ganztägig', loc: '—', tags: ['Feiertag'], people: ['BS'], desc: 'Ruhiger Tag – keine Runs, keine Termine.' },
  ];

  const TASKS = [
    { id: 'newsletter', title: 'Newsletter KI-Tools', schedule: 'Mo 08:00', cron: '0 8 * * 1', next: 'in 7 Tg 18 Std', on: true },
    { id: 'weekly', title: 'Weekly Stats Digest', schedule: 'Fr 17:00', cron: '0 17 * * 5', next: 'in 4 Tg 3 Std', on: true },
    { id: 'cleanup', title: 'Worktree Cleanup', schedule: 'So 03:30', cron: '30 3 * * 0', next: 'in 6 Tg 13 Std', on: false },
  ];

  const parseDate = (ds) => {
    const [y, m, d] = ds.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  };
  const fmtDate = (d) => d.toISOString().slice(0, 10);
  const addDays = (ds, n) => { const d = parseDate(ds); d.setUTCDate(d.getUTCDate() + n); return fmtDate(d); };
  const dayDiff = (a, b) => Math.round((parseDate(a) - parseDate(b)) / 86400000);
  const eventsOn = (day) => EVENTS.filter((e) => e.day === day).sort((a, b) => a.start.localeCompare(b.start));
  const kindMatches = (e, f) => f === 'all' || e.kind === f;
  const longDay = (ds) => { const d = parseDate(ds); return `${WD_SHORT[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`; };
  const shortDay = (ds) => { const d = parseDate(ds); return `${d.getUTCDate()}. ${MONTHS_SHORT[d.getUTCMonth()]}`; };
  function isoWeek(ds) {
    const d = parseDate(ds);
    const t = new Date(d.getTime());
    const dayNr = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - dayNr + 3);
    const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round((t - firstThu) / (7 * 86400000));
  }

  function visibleAgendaEvents() {
    return eventsOn(state.selectedDay).filter((e) => kindMatches(e, state.filter));
  }

  function renderCalendar() {
    const dayEvs = eventsOn(state.selectedDay);
    const vis = dayEvs.filter((e) => kindMatches(e, state.filter));
    if (!vis.some((e) => e.id === state.selectedEvent)) {
      state.selectedEvent = vis.length ? vis[0].id : null;
    }
    // Kopf
    $('#agendaDayLabel').textContent = longDay(state.selectedDay);
    $('#agendaTodayTag').hidden = state.selectedDay !== TODAY;
    const todayCount = eventsOn(TODAY).length;
    $('#calPageSub').textContent = `Agenda · Dezember 2026 · ${todayCount} Termine heute`;
    // Filter-Chips + Zähler
    const counts = { all: dayEvs.length, omp: 0, star: 0, pers: 0 };
    dayEvs.forEach((e) => { counts[e.kind] = (counts[e.kind] || 0) + 1; });
    $$('#filterRow .filter-chip').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.filter === state.filter);
      const c = b.querySelector('[data-count]');
      if (c) c.textContent = counts[b.dataset.filter] ?? 0;
    });

    // Wochenleiste
    const monday = addDays(BASE_MONDAY, state.weekOffset * 7);
    const sunday = addDays(monday, 6);
    $('#weekRangeLabel').textContent = `KW ${isoWeek(monday)} · ${parseDate(monday).getUTCDate()}.–${parseDate(sunday).getUTCDate()}. ${MONTHS_SHORT[parseDate(sunday).getUTCMonth()]}`;
    let weekHtml = '';
    for (let i = 0; i < 7; i++) {
      const ds = addDays(monday, i);
      const d = parseDate(ds);
      const evs = eventsOn(ds);
      const bars = evs.slice(0, 3).map((e) => `<span class="wd-bar${e.kind === 'star' ? ' wd-bar--amber' : ''}${e.kind === 'pers' || e.dur === '15 Min' ? ' wd-bar--sm' : ''}"></span>`).join('');
      const cls = ['week-day', ds === state.selectedDay ? 'is-sel' : '', ds === TODAY ? 'is-today' : ''].filter(Boolean).join(' ');
      weekHtml += `<button type="button" class="${cls}" data-day="${ds}" aria-pressed="${ds === state.selectedDay}" aria-label="${WD_LONG[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]} – ${evs.length} Termine">
        <span class="wd-name">${WD_SHORT[d.getUTCDay()]}</span><span class="wd-num">${d.getUTCDate()}</span><span class="wd-bars">${bars}</span></button>`;
    }
    $('#weekGrid').innerHTML = weekHtml;

    // Monatsraster (6 Wochen, 30. Nov 2026 – 10. Jan 2027)
    const monthStart = '2026-11-30';
    const head = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<div class="mo-head">${w}</div>`).join('');
    let monthHtml = head;
    for (let i = 0; i < 42; i++) {
      const ds = addDays(monthStart, i);
      const d = parseDate(ds);
      const evs = eventsOn(ds);
      const dots = evs.slice(0, 3).map((e) => `<span class="mo-dot${e.kind === 'star' ? ' mo-dot--amber' : ''}${e.kind === 'pers' ? ' mo-dot--muted' : ''}"></span>`).join('');
      const out = d.getUTCMonth() !== 11 ? ' is-out' : '';
      const cls = `mo-day${out}${ds === TODAY ? ' is-today' : ''}${ds === state.selectedDay ? ' is-sel' : ''}`;
      monthHtml += `<button type="button" class="${cls}" data-day="${ds}" aria-pressed="${ds === state.selectedDay}" aria-label="${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]} – ${evs.length} Termine"><span>${d.getUTCDate()}</span><span class="mo-dots">${dots}</span></button>`;
    }
    $('#monthGrid').innerHTML = monthHtml;

    // Agenda
    const list = $('#eventList');
    if (!vis.length) {
      list.innerHTML = `<div class="agenda-empty"><svg class="ic" aria-hidden="true"><use href="#i-calendar"/></svg><span>Keine Termine an diesem Tag${state.filter !== 'all' ? ' in diesem Kalender' : ''}.</span><span style="color:var(--text-3);font-size:11px">Mit <span class="kbd">N</span> neuen Termin anlegen oder mit <span class="kbd">T</span> zu heute springen.</span></div>`;
    } else {
      list.innerHTML = vis.map((e) => {
        const sel = e.id === state.selectedEvent;
        const tags = e.tags.slice(0, 1).map((t) => `<span class="tag${e.kind === 'star' ? ' tag--amber' : e.kind === 'omp' ? ' tag--accent' : ''}">${esc(t)}</span>`).join('');
        return `<button type="button" class="event-row${sel ? ' is-sel' : ''}" data-event="${e.id}" aria-pressed="${sel}">
          <span class="ev-time">${esc(e.start)}<span class="ev-end">${esc(e.end || '')}</span></span>
          <span class="ev-bar ev-bar--${e.kind}"></span>
          <span class="ev-main"><span class="ev-title">${esc(e.title)}</span><span class="ev-meta"><span>${esc(e.dur)}</span><span class="dotsep">·</span><span>${esc(e.project)}</span><span class="dotsep">·</span><span>${esc(e.loc)}</span></span></span>
          <span class="ev-side">${tags}<svg class="ic" aria-hidden="true"><use href="#i-chev-r"/></svg></span>
        </button>`;
      }).join('');
    }
    renderCalDetail();
    renderFreeSlots();
  }

  function renderFreeSlots() {
    const box = $('#freeSlots');
    if (!box) return;
    const evs = eventsOn(state.selectedDay).filter((e) => /^\d{2}:\d{2}$/.test(e.start)).sort((a, b) => a.start.localeCompare(b.start));
    const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    let cursor = toMin('09:00');
    const end = toMin('18:00');
    const slots = [];
    for (const e of evs) {
      const s = toMin(e.start);
      const en = e.end ? toMin(e.end) : s;
      if (s > cursor) slots.push([cursor, s]);
      cursor = Math.max(cursor, en);
    }
    if (cursor < end) slots.push([cursor, end]);
    const long = slots.filter(([a, b]) => b - a >= 45);
    if (!long.length) { box.innerHTML = '<div class="slot-empty">Keine freien Slots ab 45 Min an diesem Tag.</div>'; return; }
    box.innerHTML = long.map(([a, b]) => {
      const len = b - a;
      const h = Math.floor(len / 60);
      const m = len % 60;
      const label = h ? `${h} Std${m ? ' ' + m + ' Min' : ''}` : `${m} Min`;
      return `<div class="slot-row"><span class="slot-time">${fmt(a)} – ${fmt(b)}</span><span class="slot-len">${label} frei</span></div>`;
    }).join('');
  }

  function renderCalDetail() {
    const box = $('#calDetail');
    const ev = EVENTS.find((e) => e.id === state.selectedEvent);
    $('#detailIdLabel').textContent = ev ? `#${ev.id}` : '—';
    if (!ev) {
      box.innerHTML = `<div class="agenda-empty" style="padding:18px 8px"><svg class="ic" aria-hidden="true"><use href="#i-list"/></svg><span>Kein Termin ausgewählt.</span></div>`;
      return;
    }
    const tagCls = ev.kind === 'star' ? 'tag--amber' : ev.kind === 'omp' ? 'tag--accent' : '';
    const tags = ev.tags.map((t) => `<span class="tag ${tagCls}">${esc(t)}</span>`).join('');
    const people = ev.people.map((p) => `<span class="person" title="${esc(p)}">${esc(p)}</span>`).join('');
    box.innerHTML = `
      <h3 class="detail-title">${esc(ev.title)}</h3>
      <div class="detail-time"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>${esc(ev.start)}${ev.end ? ' – ' + esc(ev.end) : ''} · ${esc(ev.dur)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${tags}</div>
      <p class="detail-desc">${esc(ev.desc)}</p>
      <div class="detail-kv">
        <div class="kv-row"><span class="k">Kalender</span><span class="v">${esc(ev.project)}</span></div>
        <div class="kv-row"><span class="k">Ort</span><span class="v">${esc(ev.loc)}</span></div>
        <div class="kv-row"><span class="k">Tag</span><span class="v">${esc(longDay(ev.day))} 2026</span></div>
        <div class="kv-row"><span class="k">Termin-ID</span><span class="v"><code>${esc(ev.id)}</code></span></div>
      </div>
      <div class="detail-people"><span class="label" style="margin-right:2px">Teilnehmende</span>${people}</div>
      <div class="detail-actions">
        <button type="button" class="btn btn--sm" data-act="dup"><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg> Duplizieren</button>
        <button type="button" class="btn btn--sm btn--danger" data-act="del"><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg> Löschen</button>
      </div>`;
  }

  function renderTasks() {
    const box = $('#tasksList');
    box.innerHTML = TASKS.map((t) => `<div class="task-row${t.on ? '' : ' is-paused'}" data-task-row="${t.id}">
      <button type="button" class="switch" role="switch" aria-checked="${t.on}" data-task="${t.id}" aria-label="${esc(t.title)} ${t.on ? 'aktiv' : 'pausiert'}"><span class="switch-track"><span class="switch-knob"></span></span></button>
      <div class="task-main">
        <div class="task-title">${esc(t.title)} · ${esc(t.schedule)}</div>
        <div class="task-meta"><span class="cron">${esc(t.cron)}</span><span>·</span><span class="next">${t.on ? esc(t.next) : 'pausiert'}</span></div>
      </div>
    </div>`).join('');
  }

  function selectDay(day) {
    state.selectedDay = day;
    state.weekOffset = Math.floor(dayDiff(day, BASE_MONDAY) / 7);
    const evs = eventsOn(day).filter((e) => kindMatches(e, state.filter));
    state.selectedEvent = evs.length ? evs[0].id : null;
    hideQuickAdd();
    renderCalendar();
  }

  function goToday() {
    state.weekOffset = 0;
    state.selectedDay = TODAY;
    state.selectedEvent = 'design-review';
    hideQuickAdd();
    renderCalendar();
  }

  function openQuickAdd() {
    const qa = $('#quickAdd');
    qa.hidden = false;
    $('#quickAddInput').focus();
  }
  function hideQuickAdd() {
    const qa = $('#quickAdd');
    if (qa) qa.hidden = true;
    const inp = $('#quickAddInput');
    if (inp) inp.value = '';
  }

  /* ------------------------------------------------------------------ */
  /* Events: Kalender                                                    */
  /* ------------------------------------------------------------------ */
  $('#eventList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-event]');
    if (!row) return;
    state.selectedEvent = row.dataset.event;
    renderCalendar();
    const sel = $(`.event-row[data-event="${state.selectedEvent}"]`);
    if (sel) sel.focus({ preventScroll: true });
  });
  $('#weekGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-day]');
    if (b) selectDay(b.dataset.day);
  });
  $('#monthGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-day]');
    if (b) selectDay(b.dataset.day);
  });
  $('#filterRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    state.filter = b.dataset.filter;
    renderCalendar();
  });
  $('#calPrev').addEventListener('click', () => {
    state.weekOffset -= 1;
    const mon = addDays(BASE_MONDAY, state.weekOffset * 7);
    const evs = eventsOn(mon).filter((e) => kindMatches(e, state.filter));
    state.selectedDay = mon;
    state.selectedEvent = evs.length ? evs[0].id : null;
    renderCalendar();
  });
  $('#calNext').addEventListener('click', () => {
    state.weekOffset += 1;
    const mon = addDays(BASE_MONDAY, state.weekOffset * 7);
    const evs = eventsOn(mon).filter((e) => kindMatches(e, state.filter));
    state.selectedDay = mon;
    state.selectedEvent = evs.length ? evs[0].id : null;
    renderCalendar();
  });
  $('#calToday').addEventListener('click', goToday);
  $('#newEventBtn').addEventListener('click', openQuickAdd);
  $('#quickAddCancel').addEventListener('click', () => { hideQuickAdd(); $('#newEventBtn').focus(); });
  $('#quickAddInput').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); hideQuickAdd(); }
  });
  $('#quickAdd').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#quickAddInput');
    const title = inp.value.trim();
    if (!title) { inp.focus(); return; }
    const id = 'evt-' + (++EVENT_SEQ);
    EVENTS.push({ id, day: state.selectedDay, start: '18:00', end: '18:30', title, project: 'omp-web', kind: 'omp', dur: '30 Min', loc: '—', tags: ['Neu'], people: ['BS'], desc: 'Neu angelegt im Click-Dummy – Titel und Zeit können später im Event-Dialog verfeinert werden.' });
    state.filter = 'all';
    state.selectedEvent = id;
    hideQuickAdd();
    renderCalendar();
  });
  $('#calDetail').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const ev = EVENTS.find((x) => x.id === state.selectedEvent);
    if (!ev) return;
    if (btn.dataset.act === 'dup') {
      const id = 'evt-' + (++EVENT_SEQ);
      const copy = { ...ev, id, title: ev.title + ' (Kopie)', tags: ['Kopie'] };
      EVENTS.push(copy);
      state.selectedEvent = id;
      renderCalendar();
    } else if (btn.dataset.act === 'del') {
      const i = EVENTS.findIndex((x) => x.id === ev.id);
      if (i >= 0) EVENTS.splice(i, 1);
      const evs = eventsOn(state.selectedDay).filter((x) => kindMatches(x, state.filter));
      state.selectedEvent = evs.length ? evs[0].id : null;
      renderCalendar();
    }
  });
  $('#tasksList').addEventListener('click', (e) => {
    const btn = e.target.closest('.switch[data-task]');
    if (!btn) return;
    const t = TASKS.find((x) => x.id === btn.dataset.task);
    if (!t) return;
    t.on = !t.on;
    btn.setAttribute('aria-checked', String(t.on));
    btn.setAttribute('aria-label', `${t.title} ${t.on ? 'aktiv' : 'pausiert'}`);
    const row = btn.closest('.task-row');
    row.classList.toggle('is-paused', !t.on);
    row.querySelector('.next').textContent = t.on ? t.next : 'pausiert';
  });

  /* ------------------------------------------------------------------ */
  /* Events: Navigation, Overlays, Tabs                                  */
  /* ------------------------------------------------------------------ */
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      const nav = navBtn.dataset.nav;
      if (nav === 'nav') {
        if (state.navOpen) closeNav();
        else {
          if (state.baseScreen !== 'chat') setBaseScreen('chat');
          openNav();
        }
      } else {
        closeNav();
        setBaseScreen(nav);
      }
      return;
    }
    const sessionTab = e.target.closest('.tab[data-session]');
    if (sessionTab) {
      switchSession(Number(sessionTab.dataset.session));
      return;
    }
    const themeToggle = e.target.closest('.js-theme-toggle');
    if (themeToggle) { toggleTheme(); return; }
  });

  $('#tabAdd').addEventListener('click', () => { switchSession(4); $('#composerInput').focus(); });
  $('#topProjectBtn').addEventListener('click', () => openNav());
  $('#omniboxBtn').addEventListener('click', () => openPalette());
  $('#navScrim').addEventListener('click', closeNav);
  $('#navClose').addEventListener('click', closeNav);
  $('#paletteScrim').addEventListener('click', () => closePalette());
  $('#paletteClose').addEventListener('click', () => closePalette());
  $('#logMoreBtn').addEventListener('click', () => {
    const older = $('#olderRun');
    if (older) older.hidden = false;
    $('#logMoreBtn').hidden = true;
  });

  // Tool-Zeilen auf-/zuklappen
  document.addEventListener('click', (e) => {
    const head = e.target.closest('.tool-head');
    if (!head) return;
    const open = head.getAttribute('aria-expanded') === 'true';
    head.setAttribute('aria-expanded', String(!open));
  });

  // Composer
  const MODELS = ['claude-sonnet-4-5', 'gpt-5.2-codex', 'deepseek-v4'];
  const THINKING = ['aus', 'niedrig', 'mittel', 'hoch'];
  const TOOLS = ['Minimal', 'Standard', 'Voll'];
  function setModel(model) {
    state.model = model;
    const l = $('#modelChipLabel'); if (l) l.textContent = model;
    const mctx = $('.mobile-ctx .ctx-model'); if (mctx) mctx.textContent = model;
    const sb = $('#sbModel'); if (sb) sb.textContent = model;
  }
  $('#modelChip').addEventListener('click', () => {
    setModel(MODELS[(MODELS.indexOf(state.model) + 1) % MODELS.length]);
  });
  $('#thinkingChip').addEventListener('click', () => {
    state.thinking = THINKING[(THINKING.indexOf(state.thinking) + 1) % THINKING.length];
    const label = `Thinking: ${state.thinking}`;
    $('#thinkingChipLabel').textContent = label;
    $('#thinkingChip').setAttribute('aria-label', label);
    $('#sbThinking').textContent = label;
    const mctx = $('.mobile-ctx span:nth-child(2)'); if (mctx) mctx.textContent = `Thinking ${state.thinking}`;
  });
  $('#toolsChip').addEventListener('click', () => {
    state.tools = TOOLS[(TOOLS.indexOf(state.tools) + 1) % TOOLS.length];
    const label = `Tools: ${state.tools}`;
    $('#toolsChipLabel').textContent = label;
    $('#toolsChip').setAttribute('aria-label', label);
    $('#sbTools').textContent = label;
  });
  $('#composerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const ta = $('#composerInput');
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    const pane = $(`.session-pane[data-session-pane="${state.session}"]`);
    if (!pane) return;
    runSeq += 1;
    const art = document.createElement('article');
    art.className = 'run';
    art.innerHTML = `<header class="run-head">
        <span class="run-id">RUN ${String(runSeq).padStart(2, '0')}</span>
        <span class="run-model">${esc(state.model)}</span>
        <span class="run-meta">· gerade eben</span>
        <span class="pill pill--run"><span class="pill-dot"></span> Läuft</span>
      </header>
      <div class="run-body">
        <div class="msg"><div class="msg-tag msg-tag--user"><span class="m">› USER</span><span class="msg-time">jetzt</span></div><p class="prose">${esc(text)}</p></div>
        <div class="stream"><span class="caret" aria-hidden="true"></span><span>Agent arbeitet … Antwort wird vorbereitet</span><span class="stream-meta">0 Tools · Thinking ${esc(state.thinking)} · Tools ${esc(state.tools)}</span></div>
      </div>`;
    pane.appendChild(art);
    ta.value = '';
    const scroll = $('#logScroll');
    scroll.scrollTop = scroll.scrollHeight;
  });

  // Nav-Sheet: Suche, Items
  $('#navSearch').addEventListener('input', (e) => applyNavFilter(e.target.value));
  $('#soNav').addEventListener('click', (e) => {
    const item = e.target.closest('.so-item');
    if (!item) return;
    if (item.dataset.navSession) {
      switchSession(Number(item.dataset.navSession));
      closeNav();
      setBaseScreen('chat');
      return;
    }
    if (item.dataset.project === 'omp-web') { setDetail('explorer'); return; }
    if (item.dataset.project === 'stars') { setDetail('stars'); return; }
    if (item.dataset.detail) {
      setDetail(item.dataset.detail);
      return;
    }
    if (item.dataset.nav) {
      closeNav();
      setBaseScreen(item.dataset.nav);
    }
  });

  // Palette: Input, Liste, Tastatur
  $('#paletteInput').addEventListener('input', () => {
    state.palIndex = 0;
    renderPalette();
  });
  $('#paletteList').addEventListener('click', (e) => {
    const item = e.target.closest('.pal-item');
    if (item) executePaletteIndex(Number(item.dataset.index));
  });
  $('#paletteList').addEventListener('mousemove', (e) => {
    const item = e.target.closest('.pal-item');
    if (!item) return;
    const idx = Number(item.dataset.index);
    if (idx !== state.palIndex) { state.palIndex = idx; updatePalSelection(); }
  });

  /* ------------------------------------------------------------------ */
  /* Events: Einstellungen                                               */
  /* ------------------------------------------------------------------ */
  const screenSettings = $('#screen-settings');
  $('#setNav').addEventListener('click', (e) => {
    const btn = e.target.closest('.set-nav-btn');
    if (!btn) return;
    $$('.set-nav-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    const target = $('#' + btn.dataset.target);
    if (target) target.scrollIntoView({ block: 'start', behavior: 'auto' });
  });
  $('#themeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-set]');
    if (b) setThemePref(b.dataset.themeSet);
  });
  $('#densitySeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-density-set]');
    if (!b) return;
    state.density = b.dataset.densitySet;
    html.dataset.density = state.density;
    $$('#densitySeg .seg-btn').forEach((x) => x.classList.toggle('is-on', x === b));
  });
  $('#motionSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-motion-set]');
    if (!b) return;
    state.motion = b.dataset.motionSet;
    html.dataset.motion = state.motion;
    $$('#motionSeg .seg-btn').forEach((x) => x.classList.toggle('is-on', x === b));
  });
  $$('.model-cycle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const opts = btn.dataset.models.split('|');
      const label = btn.querySelector('.model-label');
      const cur = opts.indexOf(label.textContent);
      const next = opts[(cur + 1) % opts.length];
      label.textContent = next;
    });
  });
  let qpCount = 3;
  $('#qpAddBtn').addEventListener('click', () => {
    qpCount += 1;
    const row = document.createElement('div');
    row.className = 'qp-row';
    row.innerHTML = `<span class="qp-code">/neu</span>
      <div class="qp-main"><div class="qp-title">Neue Quick Phrase</div><input class="field" type="text" placeholder="Prompt-Text eingeben…" aria-label="Prompt-Text der neuen Quick Phrase"></div>
      <span class="qp-keys"><span class="kbd">Alt</span><span class="kbd">${qpCount}</span></span>`;
    $('#qpList').appendChild(row);
    row.querySelector('input').focus();
  });
  $('#pwReveal').addEventListener('click', () => {
    const inp = $('#pwInput');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    $('#pwRevealLabel').textContent = show ? 'Verbergen' : 'Anzeigen';
    $('#pwReveal').setAttribute('aria-label', show ? 'Passwort verbergen' : 'Passwort anzeigen');
  });
  $('#pwCopy').addEventListener('click', async () => {
    const inp = $('#pwInput');
    const label = $('#pwCopyLabel');
    try {
      await navigator.clipboard.writeText(inp.value);
      label.textContent = 'Kopiert';
    } catch (_) {
      inp.focus(); inp.select();
      label.textContent = 'Markiert';
    }
    setTimeout(() => { label.textContent = 'Kopieren'; }, 1600);
  });
  $('#exportConfig').addEventListener('click', () => {
    const cfg = {
      version: '1.8.2',
      theme: state.theme,
      density: state.density,
      motion: state.motion,
      roles: {
        default: { model: 'claude-sonnet-4-5', thinking: 'mittel' },
        smol: { model: 'gpt-5.2-codex', thinking: 'aus' },
        plan: { model: 'claude-sonnet-4-5', thinking: 'hoch' },
        task: { model: 'deepseek-v4', thinking: 'mittel' },
      },
      quickPhrases: [
        { key: '/review', title: 'Review starten' },
        { key: '/build', title: 'Build & Tests' },
        { key: '/summary', title: 'Kontext zusammenfassen' },
      ],
      scheduledTasks: TASKS.map((t) => ({ id: t.id, title: t.title, cron: t.cron, enabled: t.on })),
    };
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'omp-web-kommandobruecke-config.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  });
  $('#resetSettings').addEventListener('click', () => {
    setThemePref('dark');
    state.density = 'compact'; html.dataset.density = 'compact';
    state.motion = 'system'; html.dataset.motion = 'system';
    $$('#densitySeg .seg-btn').forEach((b) => b.classList.toggle('is-on', b.dataset.densitySet === 'compact'));
    $$('#motionSeg .seg-btn').forEach((b) => b.classList.toggle('is-on', b.dataset.motionSet === 'system'));
    $$('.model-cycle').forEach((b) => { b.querySelector('.model-label').textContent = b.dataset.models.split('|')[0]; });
    $$('.switch[role="switch"]').forEach((sw) => {
      const target = sw.closest('.set-row')?.querySelector('.set-label')?.textContent === 'whatsapp-proxy' ? 'false' : 'true';
      sw.setAttribute('aria-checked', target);
    });
  });

  /* ------------------------------------------------------------------ */
  /* Login (Bonus)                                                       */
  /* ------------------------------------------------------------------ */
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = $('#loginPw').value;
    if (!val) {
      $('#loginError').textContent = 'Bitte zuerst das Access-Passwort eingeben.';
      $('#loginError').hidden = false;
      $('#loginPw').focus();
      return;
    }
    $('#loginError').hidden = true;
    state.login = false;
    $('#loginPw').value = '';
    setBaseScreen('chat');
    renderView();
  });
  $('#loginBack').addEventListener('click', () => {
    state.login = false;
    setBaseScreen('chat');
    renderView();
  });

  /* ------------------------------------------------------------------ */
  /* Globale Tastatur                                                    */
  /* ------------------------------------------------------------------ */
  function calendarKey(e) {
    if (state.baseScreen !== 'calendar') return;
    const k = e.key;
    if (k === 'j' || k === 'ArrowDown') {
      const vis = visibleAgendaEvents();
      if (!vis.length) return;
      e.preventDefault();
      const i = vis.findIndex((x) => x.id === state.selectedEvent);
      const next = vis[Math.min(vis.length - 1, (i + 1 + vis.length) % vis.length)];
      state.selectedEvent = next.id; renderCalendar();
    } else if (k === 'k' || k === 'ArrowUp') {
      const vis = visibleAgendaEvents();
      if (!vis.length) return;
      e.preventDefault();
      const i = vis.findIndex((x) => x.id === state.selectedEvent);
      const next = vis[Math.max(0, (i - 1 + vis.length) % vis.length)];
      state.selectedEvent = next.id; renderCalendar();
    } else if (k === 'ArrowLeft') {
      e.preventDefault(); selectDay(addDays(state.selectedDay, -1));
    } else if (k === 'ArrowRight') {
      e.preventDefault(); selectDay(addDays(state.selectedDay, 1));
    } else if (k === 't' || k === 'T') {
      e.preventDefault(); goToday();
    } else if (k === 'n' || k === 'N') {
      e.preventDefault(); openQuickAdd();
    }
  }

  document.addEventListener('focusin', (e) => {
    const dlg = activeDialog();
    if (!dlg || !dlg.isConnected) return;
    const t = e.target;
    if (t && t !== document.body && !dlg.contains(t)) {
      const f = focusableIn(dlg);
      if (f.length) { try { f[0].focus({ preventScroll: true }); } catch (_) {} }
    }
  });

  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const t = e.target;
    const inField = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

    if (mod && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (state.paletteOpen) closePalette(); else openPalette();
      return;
    }

    if (e.key === 'Escape') {
      if (state.paletteOpen) { e.preventDefault(); closePalette(); return; }
      if (state.navOpen) { e.preventDefault(); closeNav(); return; }
      if (!$('#quickAdd').hidden) { e.preventDefault(); hideQuickAdd(); return; }
      if (state.baseScreen !== 'chat' && !state.login) { e.preventDefault(); setBaseScreen('chat'); return; }
      return;
    }

    if (e.key === 'Tab') {
      const dlg = activeDialog();
      if (dlg) {
        const f = focusableIn(dlg);
        if (f.length) {
          e.preventDefault();
          const i = f.indexOf(document.activeElement);
          if (e.shiftKey) f[(i <= 0 ? f.length : i) - 1].focus();
          else f[(i < 0 ? 0 : (i + 1) % f.length)].focus();
          return;
        }
      }
    }

    if (state.paletteOpen) {
      if (e.key === 'ArrowDown') { e.preventDefault(); movePal(1); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); movePal(-1); return; }
      if (e.key === 'Enter') { e.preventDefault(); executePaletteIndex(state.palIndex); return; }
      return;
    }

    if (state.login) return;

    if (mod && e.key.toLowerCase() === 's' && state.baseScreen === 'settings') {
      e.preventDefault();
      const tag = $('#savedTag');
      if (tag) {
        tag.textContent = 'Gespeichert · gerade eben';
        setTimeout(() => {
          tag.innerHTML = '<svg class="ic" style="width:12px;height:12px" aria-hidden="true"><use href="#i-check"/></svg> Alles gespeichert';
        }, 1600);
      }
      return;
    }

    if (mod && e.key === 'Enter') {
      if (state.baseScreen === 'chat') { e.preventDefault(); $('#composerForm').requestSubmit(); }
      return;
    }
    if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) {
      const n = Number(e.key);
      if (n <= 3 || (n === 4 && session4Created)) {
        e.preventDefault();
        closeNav();
        if (state.baseScreen !== 'chat') setBaseScreen('chat');
        switchSession(n);
      }
      return;
    }
    if (mod && e.key === ',') {
      e.preventDefault(); closeNav(); setBaseScreen('settings'); return;
    }
    if (mod && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      if (state.navOpen) closeNav();
      else { if (state.baseScreen !== 'chat') setBaseScreen('chat'); openNav(); }
      return;
    }
    if (mod && e.key.toLowerCase() === 'n') {
      e.preventDefault(); closeNav(); setBaseScreen('chat'); switchSession(4); $('#composerInput').focus(); return;
    }

    if (!mod && !e.altKey && !inField) {
      if (state.pendingG) {
        state.pendingG = false;
        clearTimeout(state.gTimer);
        const k = e.key.toLowerCase();
        if (k === 'c') { closeNav(); setBaseScreen('chat'); return; }
        if (k === 'k') { closeNav(); setBaseScreen('calendar'); return; }
        if (k === 'e') { closeNav(); setBaseScreen('settings'); return; }
        if (k === 'a') { if (state.baseScreen !== 'chat') setBaseScreen('chat'); openNav(); return; }
        if (k === 'p') { closeNav(); setBaseScreen('calendar'); const el = $('#tasksPanel'); if (el) el.scrollIntoView({ block: 'center' }); return; }
        if (k === 't') { toggleTheme(); return; }
      }
      if (e.key === 'g') {
        state.pendingG = true;
        clearTimeout(state.gTimer);
        state.gTimer = setTimeout(() => { state.pendingG = false; }, 900);
        return;
      }
      if (e.key === '/') { e.preventDefault(); openPalette(); return; }
      calendarKey(e);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */
  function init() {
    const params = new URLSearchParams(location.search);
    const qTheme = (params.get('theme') || '').toLowerCase();
    const qScreen = (params.get('screen') || 'chat').toLowerCase();

    setThemePref(qTheme === 'light' ? 'light' : 'dark', { silent: true });

    if (qScreen === 'calendar') state.baseScreen = 'calendar';
    else if (qScreen === 'settings') state.baseScreen = 'settings';
    else if (qScreen === 'login') { state.baseScreen = 'chat'; state.login = true; }
    else if (qScreen === 'nav') { state.baseScreen = 'chat'; state.navOpen = true; }
    else if (qScreen === 'palette') { state.baseScreen = 'chat'; state.paletteOpen = true; }
    else state.baseScreen = 'chat';

    explorerHeadHtml = $('#soDetailHead').innerHTML;
    explorerBodyHtml = $('#soDetailBody').innerHTML;
    bindTreeRows();

    buildPalette();
    renderPalette();
    renderTasks();
    switchSession(1, { silent: true });
    renderCalendar();
    renderView();
    scrollToCurrentRun(1);

    if (state.navOpen) {
      // Beim Direktaufruf ?screen=nav den Dialog-Container fokussieren (nicht das Suchfeld):
      // so bleibt der Fokus im Sheet und der erste Tab-Stopp ist sichtbar fokussierbar.
      const focusSheet = () => {
        if (!state.navOpen) return;
        const sheet = $('#navSheet');
        if (sheet) { try { sheet.focus({ preventScroll: true }); } catch (_) {} }
      };
      requestAnimationFrame(focusSheet);
      setTimeout(focusSheet, 40);
    } else if (state.paletteOpen) {
      requestAnimationFrame(focusDialogTarget);
      setTimeout(focusDialogTarget, 40);
    }
  }

  init();
})();
