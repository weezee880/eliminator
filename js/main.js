var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const app = SS.app;
  const canvas = document.getElementById('screen');
  const wrap = document.getElementById('screen-wrap');
  SS.renderer.init(canvas);
  SS.input.attach(window);

  // Keep hard pixel edges when there is room; smooth when shrinking so no detail drops out.
  function sharpen() {
    canvas.style.imageRendering = canvas.clientWidth * window.devicePixelRatio >= canvas.width ? 'pixelated' : 'auto';
  }
  new ResizeObserver(sharpen).observe(canvas);

  app.settingsHandlers.push(s => {
    wrap.style.setProperty('--scale', s.scale / 100);
    wrap.classList.toggle('scanlines', s.scanlines);
    wrap.classList.toggle('glow', s.glow);
  });
  app.applySettings();

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    window.focus();
    canvas.focus({ preventScroll: true });
    const box = canvas.getBoundingClientRect();
    app.tap((e.clientX - box.left) / box.width * SS.CONFIG.menu.width,
            (e.clientY - box.top) / box.height * SS.CONFIG.menu.height);
  });

  window.addEventListener('blur', () => app.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(); });

  // Fixed-timestep simulation, drawn once per display refresh.
  let last = null, state = null;
  const advance = SS.fixedStepper(SS.CONFIG.step, dt => {
    app.update(state, dt);
    state.pressed = new Set();
    state.codes = [];
  });
  function frame(now) {
    const elapsed = last === null ? 0 : (now - last) / 1000;
    last = now;
    const fresh = SS.input.read();
    // Keep one-off presses until a simulation step has consumed them.
    if (state) for (const a of state.pressed) fresh.pressed.add(a);
    if (state) fresh.codes = state.codes.concat(fresh.codes);
    state = fresh;
    advance(elapsed);
    app.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  canvas.focus({ preventScroll: true });
})();
