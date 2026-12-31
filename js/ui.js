var SS = globalThis.SS || (globalThis.SS = {});

// Screens: title, menu, instructions, settings, keys, scores, play, pause, entry, gameover.
(function () {
  const C = SS.CONFIG, r = SS.renderer, store = SS.storage;
  const DIFFS = Object.keys(C.difficulty);
  const LINE = 6;

  const app = SS.app = {
    screen: 'title',
    settings: store.settings(),
    run: null, session: null,
    cursor: 0, time: 0, banner: 0,
    debug: false,
    eventHandlers: [],
    settingsHandlers: []
  };

  app.go = function (screen) { app.screen = screen; app.cursor = 0; app.time = 0; app.waiting = null; SS.input.capture = null; };

  app.applySettings = function () {
    const s = app.settings;
    r.mode = s.mode;
    r.reducedFlashing = s.reducedFlashing;
    SS.input.bindings = Object.assign(JSON.parse(JSON.stringify(SS.input.DEFAULT_KEYS)), s.bindings || {});
    for (const h of app.settingsHandlers) h(s);
  };
  function set(key, value) { app.settings[key] = value; store.saveSettings(app.settings); app.applySettings(); }
  const cycle = (list, value, step) => list[(list.indexOf(value) + step + list.length) % list.length];

  app.start = function (players, practice) {
    const runs = [];
    const seed = Date.now();
    for (let i = 0; i < players; i++) {
      runs.push(SS.createRun({ seed: seed + i, difficulty: app.settings.difficulty, practice }));
    }
    app.session = { runs, current: 0 };
    app.run = runs[0];
    app.run.debug = app.debug;
    app.banner = players > 1 ? 2 : 0;
    app.go('play');
  };

  function endOfGame() {
    app.entries = app.session.runs
      .map((run, i) => ({ run, player: i + 1 }))
      .sort((a, b) => b.run.score - a.run.score);
    nextEntry();
  }

  function nextEntry() {
    const next = app.entries.find(e => !e.done && store.qualifies(e.run));
    if (!next) return app.go('gameover');
    app.entry = next;
    app.name = ['A', 'A', 'A'];
    app.letter = 0;
    app.go('entry');
  }

  function turnOver() {
    const s = app.session;
    const other = s.runs.findIndex((run, i) => i !== s.current && !run.over);
    if (other >= 0) {
      s.current = other;
      app.run = s.runs[other];
      app.run.debug = app.run.debug || app.debug;
      app.banner = 2.5;
    } else if (app.run.over) {
      endOfGame();
    }
  }

  // ── Menus ────────────────────────────────────────────────────────────────
  const item = (label, action, left, right) => ({ label, action, left, right });
  const choice = (label, key, list, show = v => v) => item(
    () => label + ': ' + show(app.settings[key]),
    () => set(key, cycle(list, app.settings[key], 1)),
    () => set(key, cycle(list, app.settings[key], -1)),
    () => set(key, cycle(list, app.settings[key], 1)));
  const onOff = (label, key) => choice(label, key, [true, false], v => v ? 'ON' : 'OFF');
  const back = to => item(() => 'BACK', () => app.go(to));

  const MENUS = {
    menu: [
      item(() => '1 PLAYER', () => app.start(1, false)),
      item(() => '2 PLAYERS', () => app.start(2, false)),
      item(() => 'PRACTICE', () => app.start(1, true)),
      choice('SKILL', 'difficulty', DIFFS, v => C.difficulty[v].label),
      item(() => 'HOW TO PLAY', () => app.go('instructions')),
      item(() => 'HIGH SCORES', () => app.go('scores')),
      item(() => 'SETTINGS', () => app.go('settings'))
    ],
    pause: [
      item(() => 'RESUME', () => app.go('play')),
      item(() => 'QUIT TO MENU', () => app.go('menu'))
    ],
    settings: [
      choice('GRAPHICS', 'mode', ['retro', 'enhanced'], v => v.toUpperCase()),
      choice('VOLUME', 'volume', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
      onOff('MUTE', 'muted'),
      onOff('REDUCED FLASHING', 'reducedFlashing'),
      onOff('CRT SCANLINES', 'scanlines'),
      onOff('PHOSPHOR GLOW', 'glow'),
      choice('SCREEN SIZE', 'scale', [50, 60, 70, 80, 90, 100], v => v + '%'),
      choice('TOUCH CONTROLS', 'touch', ['auto', 'on', 'off'], v => v.toUpperCase()),
      item(() => 'REMAP KEYS', () => app.go('keys')),
      back('menu')
    ],
    keys: Object.keys(SS.input.DEFAULT_KEYS).map(action => item(
      () => action.toUpperCase() + ': ' + (app.waiting === action ? 'PRESS A KEY' : SS.input.bindings[action].map(keyName).join(' ')),
      () => {
        app.waiting = action;
        SS.input.capture = code => {
          app.waiting = null;
          if (code === 'Escape' && action !== 'pause') return;
          const bindings = JSON.parse(JSON.stringify(SS.input.bindings));
          for (const a of Object.keys(bindings)) bindings[a] = bindings[a].filter(c => c !== code);
          bindings[action] = [code];
          set('bindings', bindings);
        };
      })).concat([
        item(() => 'RESET TO DEFAULTS', () => set('bindings', null)),
        back('settings')
      ]),
    scores: [back('menu')],
    instructions: [
      item(() => 'NEXT PAGE', () => { app.page = (app.page + 1) % PAGES.length; }),
      back('menu')
    ],
    gameover: [
      item(() => 'MAIN MENU', () => app.go('menu')),
      item(() => 'HIGH SCORES', () => app.go('scores'))
    ]
  };

  function keyName(code) {
    return code.replace(/^Key|^Digit|^Arrow/, '').replace('NumpadEnter', 'NUM ENT').replace('Escape', 'ESC').toUpperCase();
  }

  const PAGES = [
    ['GUARD THE ENERGY BOMBS ON THE', 'TOWERS FROM HARVESTERS.', '',
     'FLY INTO A BOMB TO CARRY IT.', 'IT SHIELDS YOU UNTIL ITS ENERGY', 'RUNS OUT.'],
    ['ARROWS / WASD : FLY', 'SPACE : FIRE', 'ENTER : PULSE, HITS ALL NEARBY', 'H : EMERGENCY JUMP',
     'P OR ESC : PAUSE   M : SOUND', 'TOUCH AND GAMEPAD ALSO WORK'],
    ['HARVESTER 200  STEALS CELLS', 'SKIMMER   300  DROPS MINES', 'CARRIER   800  LAUNCHES WASPS',
     'WASP      100  HUNTS YOU', 'RAVAGER   400  BORN OF A THEFT', 'MINE       50  DO NOT TOUCH'],
    ['YOUR FIRE DESTROYS BOMBS TOO!', 'SHOOT A THIEF AND ITS BOMB FALLS.', 'FROM THE TOP HALF IT IMPLODES,',
     'LOWER DOWN IT LANDS SAFELY.', 'CATCH IT FOR BONUS POINTS.', 'LOSE ALL EIGHT: DEEP SPACE.']
  ];

  function layout(menu) {
    const top = { menu: 17, pause: 30, settings: 12, keys: 10, scores: 53, instructions: 48, gameover: 42 }[app.screen];
    const visible = Math.min(menu.length, Math.floor((60 - top) / LINE));
    const first = SS.clamp(app.cursor - visible + 1, 0, menu.length - visible);
    return { top, visible, first };
  }

  // Mouse and touch: act on the row that was hit, given in retro-pixel coordinates.
  app.tap = function (x, y) {
    if (app.screen === 'title') return app.go('menu');
    if (app.screen === 'entry' && app.time < 0.6) return;
    if (app.screen === 'entry') {
      if (y >= 50) return confirmName();
      const i = Math.floor((x - 56) / 16);
      if (i < 0 || i > 2) return;
      app.letter = i;
      return spin(y < 36 ? 1 : -1);
    }
    const menu = MENUS[app.screen];
    if (!menu) return;
    const { top, visible, first } = layout(menu);
    const row = Math.floor((y - top + 1) / LINE);
    if (y < top - 1) { if (first > 0) app.cursor = first - 1; return; }
    if (row >= visible) return;
    app.cursor = first + row;
    app.emit('menu');
    const it = menu[app.cursor];
    if (it.left && x < 30) it.left(); else it.action();
  };

  app.emit = type => { for (const h of app.eventHandlers) h({ type }); };

  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function spin(step) {
    const i = LETTERS.indexOf(app.name[app.letter]);
    app.name[app.letter] = LETTERS[(i + step + LETTERS.length) % LETTERS.length];
  }
  function confirmName() {
    const { run, player } = app.entry;
    store.addScore({ name: app.name.join(''), score: run.score, wave: run.wave, difficulty: run.difficulty, player });
    app.entry.done = true;
    app.emit('menu');
    nextEntry();
  }

  function updateEntry(input) {
    let typed = false;
    for (const code of input.codes) {
      const m = /^(?:Key|Digit)([A-Z0-9])$/.exec(code);
      if (m) {
        app.name[app.letter] = m[1];
        app.letter = Math.min(2, app.letter + 1);
        typed = true;
      }
      if (code === 'Backspace') app.letter = Math.max(0, app.letter - 1);
    }
    if (!typed) {
      const p = input.pressed;
      if (p.has('up')) spin(1);
      if (p.has('down')) spin(-1);
      if (p.has('left')) app.letter = Math.max(0, app.letter - 1);
      if (p.has('right')) app.letter = Math.min(2, app.letter + 1);
    }
    if (input.codes.includes('Enter') || input.pressed.has('confirm')) confirmName();
  }

  function updateMenu(input) {
    const menu = MENUS[app.screen];
    const has = (action, ...codes) => input.pressed.has(action) || codes.some(c => input.codes.includes(c));
    if (has('back', 'Escape') || (app.screen === 'pause' && input.pressed.has('pause'))) {
      if (app.screen === 'pause') app.go('play');
      else if (app.screen === 'keys') app.go('settings');
      else if (app.screen !== 'menu') app.go('menu');
      return;
    }
    const move = has('down', 'ArrowDown') ? 1 : has('up', 'ArrowUp') ? -1 : 0;
    if (move) { app.cursor = (app.cursor + move + menu.length) % menu.length; app.emit('menu'); }
    const it = menu[app.cursor];
    if (has('left', 'ArrowLeft') && it.left) { it.left(); app.emit('menu'); }
    else if (has('right', 'ArrowRight') && it.right) { it.right(); app.emit('menu'); }
    else if (has('confirm', 'Enter', 'NumpadEnter', 'Space')) { app.emit('menu'); it.action(); }
  }

  app.pause = function () { if (app.screen === 'play') app.go('pause'); };

  app.update = function (input, dt) {
    app.time += dt;
    if (input.pressed.has('mute') && app.screen !== 'entry' && app.screen !== 'keys') set('muted', !app.settings.muted);

    if (app.screen === 'title') {
      if (input.codes.length || input.pressed.size) app.go('menu');
    } else if (app.screen === 'play') {
      if (input.pressed.has('pause')) return app.go('pause');
      r.space(C.menu);
      if (app.banner > 0) { app.banner -= dt; return; }
      const run = app.run;
      SS.step(run, input, dt);
      const events = run.events.splice(0);
      for (const e of events) for (const h of app.eventHandlers) h(e);
      if (events.some(e => e.type === 'turnOver')) turnOver();
    } else if (app.screen === 'entry') {
      if (app.time > 0.6) updateEntry(input);   // ignore keys still being mashed from play
    } else if (!SS.input.capture && app.time > (app.screen === 'gameover' ? 0.6 : 0)) {
      updateMenu(input);
    }
  };

  // ── Drawing ──────────────────────────────────────────────────────────────
  function drawMenu() {
    const menu = MENUS[app.screen];
    const { top, visible, first } = layout(menu);
    for (let i = 0; i < visible; i++) {
      const it = menu[first + i], y = top + i * LINE;
      const label = it.label();
      const chosen = first + i === app.cursor;
      r.centre(chosen ? '> ' + label + ' <' : label, y, chosen ? 'fg' : 'dim');
    }
    if (first > 0) r.text('MORE', 143, top, 'dim');
    if (first + visible < menu.length) r.text('MORE', 143, top + (visible - 1) * LINE, 'dim');
  }

  function heading(text) { r.centre(text, 2, 'fg', 1); r.rect(20, 8, 120, 1, 'dim'); }

  const SCREENS = {
    title() {
      r.box(0, 0, 160, 60);
      r.centre('SECTOR', 9, 'fg', 4, 0.6);
      r.centre('SENTINEL', 19, 'fg', 4, 0.6);
      r.centre('A PLANETARY DEFENCE GAME', 36, 'dim');
      if (r.blink(app.time / 2)) r.centre('PRESS ANY KEY OR TAP', 48);
    },
    menu() { r.centre('SECTOR SENTINEL', 1, 'fg'); r.centre('BEST ' + r.pad(store.best()), 9, 'dim'); r.rect(20, 15, 120, 1, 'dim'); drawMenu(); },
    instructions() {
      heading('HOW TO PLAY ' + (app.page + 1) + '/' + PAGES.length);
      PAGES[app.page].forEach((line, i) => r.text(line, (160 - r.textWidth(PAGES[app.page].reduce((a, b) => a.length > b.length ? a : b))) / 2, 11 + i * LINE));
      drawMenu();
    },
    settings() { heading('SETTINGS'); drawMenu(); },
    keys() { heading('REMAP KEYS'); drawMenu(); },
    scores() {
      heading('HIGH SCORES');
      const list = store.scores();
      if (!list.length) r.centre('NO SCORES YET', 24, 'dim');
      list.forEach((e, i) => {
        r.text(String(i + 1).padStart(2) + ' ' + String(e.name).slice(0, 3) + ' ' + r.pad(e.score) + ' W' + String(e.wave).padEnd(3) + String(e.difficulty)[0],
          i < 5 ? 2 : 82, 14 + (i % 5) * 7, i === 0 ? 'fg' : 'dim');
      });
      drawMenu();
    },
    entry() {
      heading('NEW HIGH SCORE');
      r.centre((app.session.runs.length > 1 ? 'PLAYER ' + app.entry.player + '  ' : '') + r.pad(app.entry.run.score), 13);
      r.centre('ENTER YOUR INITIALS', 21, 'dim');
      app.name.forEach((ch, i) => {
        const x = 61 + i * 16;
        if (i === app.letter) { r.text('+', x, 28); r.text('-', x, 44); r.rect(x - 1, 41, 5, 1); }
        r.text(ch, x - 1, 33, 'fg', 2);
      });
      r.centre('OK (ENTER)', 52);
    },
    gameover() {
      r.centre('GAME OVER', 8, 'fg', 3);
      app.session.runs.forEach((run, i) => {
        const who = app.session.runs.length > 1 ? 'PLAYER ' + (i + 1) + '  ' : run.practice ? 'PRACTICE  ' : '';
        r.centre(who + r.pad(run.score) + '  WAVE ' + run.wave, 27 + i * 6);
      });
      drawMenu();
    }
  };
  app.page = 0;

  app.draw = function () {
    r.clear();
    if (app.screen === 'play' || app.screen === 'pause') {
      const run = app.run;
      r.drawField(run);
      r.drawHud(run, { best: store.best(), player: app.session.current + 1, players: app.session.runs.length });
      if (run.phase === 'waveEnd') r.drawWaveEnd(run);
      if (app.banner > 0) { r.box(40, 33, 80, 13); r.centre('PLAYER ' + (app.session.current + 1) + ' READY', 37); }
      r.space(C.view);
      for (const layer of app.overlays) layer(run);
      r.space(C.menu);
      if (app.screen === 'pause') { r.box(36, 22, 88, 24); r.centre('PAUSED', 24); drawMenu(); }
    } else {
      r.space(C.menu);
      SCREENS[app.screen]();
    }
  };
  app.overlays = [];
})();
