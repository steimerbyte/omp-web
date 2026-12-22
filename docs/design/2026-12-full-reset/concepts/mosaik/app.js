/* Mosaik – Click-Dummy Interaktion (offline, keine Abhängigkeiten) */
(() => {
  'use strict';

  const SCREENS = ['chat', 'nav', 'calendar', 'settings', 'login'];
  const params = new URLSearchParams(location.search);

  const state = {
    screen: SCREENS.includes(params.get('screen')) ? params.get('screen') : 'chat',
    theme: params.get('theme') === 'light' ? 'light' : 'dark',
    project: 'omp-web',
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------------- Theme ---------------- */
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    const use = $('#themeIconUse');
    if (use) use.setAttribute('href', state.theme === 'dark' ? '#ic-sun' : '#ic-moon');
    const btn = $('#themeToggle');
    if (btn) {
      const label = state.theme === 'dark' ? 'Zu hellem Theme wechseln (Paper & Pop)' : 'Zu dunklem Theme wechseln (Night Pop)';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }
    $$('[data-set-theme]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.setTheme === state.theme));
    });
    const chip = $('#themeChip');
    if (chip) chip.textContent = state.theme === 'dark' ? 'Night Pop' : 'Paper & Pop';
  }

  function setTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    applyTheme();
    syncUrl();
  }

  const themeToggleBtn = $('#themeToggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => setTheme(state.theme === 'dark' ? 'light' : 'dark'));
  }

  /* ---------------- Screens ---------------- */
  function syncUrl() {
    try {
      const q = new URLSearchParams(location.search);
      q.set('screen', state.screen);
      q.set('theme', state.theme);
      history.replaceState(null, '', location.pathname + '?' + q.toString());
    } catch (_) {
      /* file:// in manchen Browsern: URL-Sync ist optional */
    }
  }

  function applyScreen(opts = {}) {
    SCREENS.forEach((s) => {
      const el = document.getElementById('screen-' + s);
      if (el) el.hidden = s !== state.screen;
    });
    document.body.dataset.screen = state.screen;
    $$('.tab, .mtab').forEach((b) => {
      if (b.dataset.nav === state.screen) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    syncUrl();
    if (opts.user) {
      window.scrollTo(0, 0);
      const active = document.getElementById('screen-' + state.screen);
      const heading = active && active.querySelector('h1, .page-head .page-title, .login-form h1');
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }
  }

  function setScreen(screen, opts = {}) {
    state.screen = SCREENS.includes(screen) ? screen : 'chat';
    applyScreen({ user: opts.user !== false });
  }

  /* ---------------- Overlays (Fokus-Falle + Esc) ---------------- */
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let activeOverlay = null;
  let lastFocus = null;
  let currentTrigger = null;

  function visibleFocusables(root) {
    return $$(FOCUSABLE, root).filter((el) => {
      if (el.closest('[hidden]')) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return false;
      return el.getClientRects().length > 0;
    });
  }

  function setTriggerExpanded(trigger, expanded) {
    if (trigger && trigger.hasAttribute('aria-expanded')) {
      trigger.setAttribute('aria-expanded', String(expanded));
    }
  }

  function openOverlay(id, trigger) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    if (activeOverlay) closeOverlay(false);
    activeOverlay = overlay;
    currentTrigger = trigger || document.activeElement;
    lastFocus = currentTrigger;
    if (currentTrigger && currentTrigger.setAttribute && !currentTrigger.hasAttribute('aria-expanded')) {
      currentTrigger.setAttribute('aria-expanded', 'true');
      currentTrigger.dataset.mosaikExpanded = 'true';
    }
    setTriggerExpanded(currentTrigger, true);
    overlay.hidden = false;
    document.body.classList.add('overlay-open');
    const target = overlay.querySelector('[data-autofocus]') || visibleFocusables(overlay)[0] || overlay.querySelector('[tabindex="-1"]');
    if (target) target.focus({ preventScroll: true });
  }

  function closeOverlay(restore = true) {
    if (!activeOverlay) return;
    const overlay = activeOverlay;
    overlay.hidden = true;
    document.body.classList.remove('overlay-open');
    if (currentTrigger) {
      if (currentTrigger.dataset.mosaikExpanded === 'true') {
        currentTrigger.removeAttribute('aria-expanded');
        delete currentTrigger.dataset.mosaikExpanded;
      } else {
        setTriggerExpanded(currentTrigger, false);
      }
    }
    activeOverlay = null;
    currentTrigger = null;
    if (restore && lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  document.addEventListener('keydown', (e) => {
    if (!activeOverlay) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeOverlay();
      return;
    }
    if (e.key === 'Tab') {
      const items = visibleFocusables(activeOverlay);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !activeOverlay.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !activeOverlay.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  document.addEventListener('focusin', (e) => {
    if (!activeOverlay) return;
    if (!activeOverlay.contains(e.target)) {
      const items = visibleFocusables(activeOverlay);
      if (items.length) items[0].focus({ preventScroll: true });
    }
  });

  /* ---------------- Event-Dialog ---------------- */
  const EVENTS = {
    review: {
      tone: 'cobalt', chip: 'omp-web',
      title: 'Design-Review omp-web',
      desc: 'Wöchentlicher Check von Layout, Kontrast und offenen Punkten im Mosaik-Redesign.',
      when: 'Mo, 21. Dezember · 14:00–15:00',
      who: 'Benjamin, omp · 4 Personen',
      where: 'Videocall · omp-web',
      prep: 'Screenshots 1440×900 und 390×844 prüfen',
    },
    concept: {
      tone: 'sage', chip: 'Konzept',
      title: 'Konzept-Abnahme Mosaik',
      desc: 'Bento-Redesign „Mosaik“: Tokens, Screens und Kontrastwerte gemeinsam abnehmen.',
      when: 'Mo, 21. Dezember · 16:30–17:10',
      who: 'Benjamin, omp · 3 Personen',
      where: 'Raum 2 · omp-web',
      prep: 'CONCEPT.md und checks.json durchgehen',
    },
    sprint: {
      tone: 'tangerine', chip: 'StarSearch',
      title: 'Sprint-Planung',
      desc: 'Priorisierung der Sitzungen für KW 52 und 53 im Projekt StarSearch.',
      when: 'Di, 22. Dezember · 10:00–11:00',
      who: 'Benjamin, Mara · 3 Personen',
      where: 'Videocall · StarSearch',
      prep: 'Offene Sitzungen aus der Übersicht sammeln',
    },
    qa: {
      tone: 'sage', chip: 'omp-web',
      title: 'Kalender-Wafer QA',
      desc: 'Prüft, ob der heutige Tag im Monatsraster sichtbar bleibt.',
      when: 'Do, 17. Dezember · 11:00–11:30',
      who: 'Benjamin, omp',
      where: 'Videocall · omp-web',
      prep: 'Raster bei 390×844 und 1440×900 vergleichen',
    },
    bento: {
      tone: 'cobalt', chip: 'omp-web',
      title: 'Bento-Konzept',
      desc: 'Workshop für Kartenraster, Tints und Typografie.',
      when: 'Do, 10. Dezember · 15:00–16:30',
      who: 'Benjamin, Mara, omp · 4 Personen',
      where: 'Raum 1 · omp-web',
      prep: 'Referenzen für Paper & Pop mitbringen',
    },
    newsletter: {
      tone: 'rose', chip: 'StarSearch',
      title: 'Newsletter-Redaktion',
      desc: 'Digest der KI-Tools für KW 52 zusammenstellen.',
      when: 'So, 27. Dezember · 18:00–19:00',
      who: 'Benjamin, omp',
      where: 'Asynchron · StarSearch',
      prep: 'Quellenliste prüfen (14 Quellen)',
    },
    retro: {
      tone: 'tangerine', chip: 'omp-web',
      title: 'Jahres-Retro',
      desc: 'Was lief gut, was nehmen wir ins neue Jahr mit?',
      when: 'Do, 31. Dezember · 11:00–12:00',
      who: 'Team · 6 Personen',
      where: 'Videocall · omp-web',
      prep: 'Drei Highlights und einen Wunsch notieren',
    },
    new: {
      tone: 'tangerine', chip: 'Entwurf',
      title: 'Neuer Termin',
      desc: 'Termin im Kalender von omp-web anlegen.',
      when: 'Datum und Uhrzeit wählen',
      who: 'Benjamin',
      where: 'Kalender · omp-web',
      prep: 'Titel, Ort und Erinnerung ergänzen',
    },
  };

  function openEvent(key, trigger) {
    const ev = EVENTS[key] || EVENTS.review;
    const glyph = $('#eventGlyph');
    if (glyph) glyph.className = 'glyph-circle lg ' + ev.tone;
    const chip = $('#eventChip');
    if (chip) {
      chip.className = 'chip ' + ev.tone;
      chip.textContent = ev.chip;
    }
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('eventDialogTitle', ev.title);
    set('eventDialogDesc', ev.desc);
    set('eventWhen', ev.when);
    set('eventWho', ev.who);
    set('eventWhere', ev.where);
    set('eventPrep', ev.prep);
    openOverlay('eventDialog', trigger);
  }

  /* ---------------- Settings-Sheet ---------------- */
  const SHEETS = {
    models: {
      kicker: 'Einstellungen · Modelle', title: 'Modelle & Rollen', sub: 'Weise jedem Aufgabenbereich ein Modell zu.', tone: 'cobalt', icon: '#ic-sliders',
      html: `
        <div class="sheet-list">
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">default</div><div class="sr-d">Alltägliche Coding-Turns</div></div><span class="sr-v">claude-sonnet-4-5</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">smol</div><div class="sr-d">Kleine, schnelle Aufgaben</div></div><span class="sr-v">gpt-5.2-codex</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">plan</div><div class="sr-d">Architektur &amp; Umsetzungsplan</div></div><span class="sr-v">deepseek-v4</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">task</div><div class="sr-d">Subagenten &amp; Tool-Läufe</div></div><span class="sr-v">gpt-5.2-codex</span></div>
        </div>
        <p class="sheet-note">Änderungen greifen für neue Sitzungen in omp-web. Bestehende Sitzungen behalten ihr Modell.</p>`,
    },
    phrases: {
      kicker: 'Einstellungen · Quick Phrases', title: 'Quick Phrases', sub: 'Slash-Befehle für den Composer.', tone: 'sage', icon: '#ic-chat',
      html: `
        <div class="sheet-list">
          <div class="sheet-field"><label for="sp1">Befehl 1</label><input id="sp1" value="/review — Diff prüfen"></div>
          <div class="sheet-field"><label for="sp2">Befehl 2</label><input id="sp2" value="/tests — Tests starten"></div>
          <div class="sheet-field"><label for="sp3">Befehl 3</label><input id="sp3" value="/erkläre — Code erklären"></div>
          <div class="sheet-field"><label for="sp4">Befehl 4</label><input id="sp4" value="/commit — Änderungen sichern"></div>
        </div>
        <p class="sheet-note">Quick Phrases erscheinen als Chips über dem Composer und in der Übersicht.</p>`,
    },
    access: {
      kicker: 'Einstellungen · Zugriff', title: 'Zugriff & Accounts', sub: 'Passwort, Konten und Session-Cookie verwalten.', tone: 'rose', icon: '#ic-lock',
      html: `
        <div class="sheet-list">
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">Access-Passwort</div><div class="sr-d">Aktiv seit 12. Dezember 2026</div></div><span class="sr-v">Ändern</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">Benjamin</div><div class="sr-d">Admin · Vollzugriff</div></div><span class="sr-v">Aktiv</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">Gast</div><div class="sr-d">Nur Lesen · Sitzungen ansehen</div></div><span class="sr-v">Aktiv</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">Session-Cookie</div><div class="sr-d">Sicher · HttpOnly · 30 Tage</div></div><span class="sr-v">OK</span></div>
        </div>
        <p class="sheet-note">Der Zugriff ist nur lokal über 127.0.0.1 erreichbar; Cookies sind HttpOnly und SameSite=Lax.</p>`,
    },
    skills: {
      kicker: 'Einstellungen · Erweiterungen', title: 'Skills & Plugins', sub: 'Lokal geladene Erweiterungen für omp-web.', tone: 'cobalt', icon: '#ic-task',
      html: `
        <div class="sheet-list">
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">functional-design</div><div class="sr-d">Skill · Tokens, Kontrast &amp; Motion</div></div><span class="sr-v">Aktiv</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">steimercloud-url-deploy</div><div class="sr-d">Skill · DNS, Proxy, Verify</div></div><span class="sr-v">Aktiv</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">browser-tools</div><div class="sr-d">Plugin · Screenshots 390×844</div></div><span class="sr-v">Aktiv</span></div>
          <div class="sheet-row"><div class="sr-body"><div class="sr-k">omp-memory</div><div class="sr-d">Plugin · Projektwissen &amp; Notizen</div></div><span class="sr-v">Aktiv</span></div>
        </div>
        <p class="sheet-note">Skills liegen im Workspace, Plugins werden beim Start aus dem Profil geladen.</p>`,
    },
  };

  function openSheet(key, trigger) {
    const data = SHEETS[key] || SHEETS.models;
    const glyph = $('#sheetGlyph');
    if (glyph) {
      glyph.className = 'glyph-circle lg ' + data.tone;
      glyph.innerHTML = '<svg class="ic" aria-hidden="true"><use href="' + data.icon + '"/></svg>';
    }
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('sheetKicker', data.kicker);
    set('sheetTitle', data.title);
    set('sheetSub', data.sub);
    const body = $('#sheetBody');
    if (body) body.innerHTML = data.html;
    openOverlay('settingsSheet', trigger);
  }

  /* ---------------- Tasks ---------------- */
  function syncTasks() {
    const list = $('#taskList');
    if (!list) return;
    const boxes = $$('input[type="checkbox"]', list);
    let done = 0;
    boxes.forEach((box) => {
      const label = box.closest('.task-item');
      if (label) label.classList.toggle('done', box.checked);
      if (box.checked) done += 1;
    });
    const count = $('#taskCount');
    if (count) count.textContent = done + ' von ' + boxes.length + ' erledigt';
    const bar = $('#taskBar');
    if (bar) bar.style.width = Math.round((done / Math.max(1, boxes.length)) * 100) + '%';
  }

  /* ---------------- Delegated clicks ---------------- */
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const themeOpt = t.closest('[data-set-theme]');
    if (themeOpt) {
      setTheme(themeOpt.dataset.setTheme);
      return;
    }

    const closeEl = t.closest('[data-close]');
    if (closeEl) {
      const gotoEl = t.closest('[data-goto]');
      const navEl = t.closest('[data-nav]');
      const projectEl = t.closest('[data-project]');
      if (projectEl) {
        state.project = projectEl.dataset.project;
        const name = $('.switcher-name');
        if (name) name.textContent = state.project;
        const btn = $('#projectSwitcherBtn');
        if (btn) btn.setAttribute('aria-label', 'Workspace wechseln: ' + state.project);
        $$('.pop-item[data-project]').forEach((b) => b.classList.toggle('is-active', b === projectEl));
        closeOverlay(false);
        if (btn) btn.focus({ preventScroll: true });
        return;
      }
      closeOverlay(false);
      if (gotoEl) {
        setScreen(gotoEl.dataset.goto, { user: true });
        return;
      }
      if (navEl) {
        setScreen(navEl.dataset.nav, { user: true });
        return;
      }
      return;
    }

    const sheetEl = t.closest('[data-sheet]');
    if (sheetEl) {
      openSheet(sheetEl.dataset.sheet, sheetEl);
      return;
    }

    const eventEl = t.closest('[data-event]');
    if (eventEl) {
      openEvent(eventEl.dataset.event, eventEl);
      return;
    }

    const projectRow = t.closest('[data-project]');
    if (projectRow) {
      state.project = projectRow.dataset.project;
      const name = $('.switcher-name');
      if (name) name.textContent = state.project;
      $$('.pop-item[data-project]').forEach((b) => b.classList.toggle('is-active', b === projectRow));
      closeOverlay(false);
      return;
    }

    const openId = t.closest('[data-open-overlay]');
    if (openId) {
      openOverlay(openId.dataset.openOverlay, openId);
      return;
    }

    const navEl = t.closest('[data-nav]');
    if (navEl) {
      if (navEl.tagName === 'A') e.preventDefault();
      if (activeOverlay) closeOverlay(false);
      setScreen(navEl.dataset.nav, { user: true });
      return;
    }

    const segBtn = t.closest('.seg-btn');
    if (segBtn) {
      const seg = segBtn.closest('.seg');
      if (seg) {
        $$('.seg-btn', seg).forEach((b) => b.setAttribute('aria-pressed', String(b === segBtn)));
      }
      return;
    }

    const viewBtn = t.closest('.view-switch button');
    if (viewBtn) {
      $$('.view-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b === viewBtn)));
      return;
    }
  });

  /* ---------------- Thinking toggle ---------------- */
  const thinking = $('#thinkingToggle');
  if (thinking) {
    thinking.addEventListener('click', () => {
      const on = thinking.getAttribute('aria-pressed') !== 'true';
      thinking.setAttribute('aria-pressed', String(on));
      const suffix = thinking.querySelector('.think-suffix');
      if (suffix) suffix.textContent = on ? ' · mittel' : ' · aus';
    });
  }

  /* ---------------- Project switcher trigger ---------------- */
  const switcherBtn = $('#projectSwitcherBtn');
  if (switcherBtn) {
    switcherBtn.addEventListener('click', () => openOverlay('projectSwitcher', switcherBtn));
  }

  /* ---------------- Tasks ---------------- */
  const taskList = $('#taskList');
  if (taskList) {
    taskList.addEventListener('change', syncTasks);
    syncTasks();
  }

  /* ---------------- Composer ---------------- */
  const composerForm = $('#composerForm');
  if (composerForm) {
    composerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const ta = $('#composerInput');
      const log = $('#transcript');
      if (!ta || !log) return;
      const text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      const msg = document.createElement('article');
      msg.className = 'msg user';
      const avatar = document.createElement('span');
      avatar.className = 'msg-avatar user';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = 'BS';
      const body = document.createElement('div');
      body.className = 'msg-body';
      const meta = document.createElement('div');
      meta.className = 'msg-meta';
      const strong = document.createElement('strong');
      strong.textContent = 'Benjamin';
      const time = document.createElement('span');
      time.className = 'mono';
      time.textContent = 'jetzt';
      meta.append(strong, time);
      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble';
      bubble.textContent = text;
      body.append(meta, bubble);
      msg.append(avatar, body);
      log.appendChild(msg);
      ta.value = '';
      log.scrollTop = log.scrollHeight;
    });
  }

  /* ---------------- Login ---------------- */
  const loginForm = $('#loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      setScreen('chat', { user: true });
    });
  }

  /* ---------------- Initial state ---------------- */
  applyTheme();
  applyScreen();
  syncTasks();

  window.addEventListener('popstate', () => {
    const p = new URLSearchParams(location.search);
    state.screen = SCREENS.includes(p.get('screen')) ? p.get('screen') : 'chat';
    state.theme = p.get('theme') === 'light' ? 'light' : 'dark';
    applyTheme();
    applyScreen();
  });

  window.__MOSAIK__ = {
    state,
    setScreen,
    setTheme,
    openOverlay,
    closeOverlay,
    openEvent,
    openSheet,
    syncTasks,
  };
})();
