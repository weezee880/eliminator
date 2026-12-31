var SS = globalThis.SS || (globalThis.SS = {});

// Touch and gamepad sources. Each poll returns what is held plus new presses.
(function () {
  const input = SS.input, app = SS.app;
  const DIRS = ['left', 'right', 'up', 'down'];

  // ── Gamepad (standard mapping, e.g. Xbox controllers) ──────────────────
  let previous = new Set();
  input.sources.push(function () {
    const held = new Set(), now = new Set(), presses = [];
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const b = i => pad.buttons[i] && pad.buttons[i].pressed;
      const [x = 0, y = 0] = pad.axes;
      if (x < -0.4 || b(14)) now.add('left');
      if (x > 0.4 || b(15)) now.add('right');
      if (y < -0.4 || b(12)) now.add('up');
      if (y > 0.4 || b(13)) now.add('down');
      if (b(0) || b(7)) now.add('fire');
      if (b(0)) now.add('confirm');
      if (b(1)) { now.add('pulse'); now.add('back'); }
      if (b(2)) now.add('jump');
      if (b(9)) now.add('pause');
    }
    for (const a of now) {
      held.add(a);
      if (!previous.has(a)) presses.push(a);
    }
    previous = now;
    return { held, presses };
  });

  // ── Touch ──────────────────────────────────────────────────────────────
  const root = document.getElementById('touch');
  const pad = document.getElementById('pad');
  const nub = document.getElementById('nub');
  const held = new Set();
  let presses = [];
  const press = a => { if (!held.has(a)) presses.push(a); held.add(a); };

  input.sources.push(function () {
    const out = { held: new Set(held), presses };
    presses = [];
    return out;
  });

  let padPointer = null;
  function movePad(e) {
    if (e.pointerId !== padPointer) return;
    const box = pad.getBoundingClientRect();
    const x = SS.clamp((e.clientX - box.left) / box.width * 2 - 1, -1, 1);
    const y = SS.clamp((e.clientY - box.top) / box.height * 2 - 1, -1, 1);
    const want = { left: x < -0.3, right: x > 0.3, up: y < -0.3, down: y > 0.3 };
    for (const d of DIRS) if (want[d]) press(d); else held.delete(d);
    nub.style.transform = `translate(${x * 60}%, ${y * 60}%)`;
  }
  function endPad(e) {
    if (e.pointerId !== padPointer) return;
    padPointer = null;
    for (const d of DIRS) held.delete(d);
    nub.style.transform = '';
  }
  pad.addEventListener('pointerdown', e => {
    e.preventDefault();
    padPointer = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    movePad(e);
  });
  pad.addEventListener('pointermove', movePad);
  pad.addEventListener('pointerup', endPad);
  pad.addEventListener('pointercancel', endPad);

  const ACTIONS = { fire: ['fire', 'confirm'], pulse: ['pulse'], jump: ['jump'], pause: ['pause', 'back'] };
  for (const button of root.querySelectorAll('button')) {
    const actions = ACTIONS[button.dataset.action];
    const release = () => actions.forEach(a => held.delete(a));
    button.addEventListener('pointerdown', e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      actions.forEach(press);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }

  let touched = window.matchMedia('(pointer: coarse)').matches;
  function show() {
    const mode = app.settings.touch;
    document.body.classList.toggle('touching', mode === 'on' || (mode === 'auto' && touched));
  }
  app.settingsHandlers.push(show);
  window.addEventListener('touchstart', () => { if (!touched) { touched = true; show(); } }, { passive: true });

  // Stop the page scrolling or zooming under the player's thumbs.
  for (const type of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) {
    document.addEventListener(type, e => e.preventDefault(), { passive: false });
  }
})();
