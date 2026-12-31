var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const canvas = document.getElementById('screen');
  SS.renderer.init(canvas);
  SS.input.attach(window);
  canvas.addEventListener('pointerdown', () => window.focus());
  

  const app = SS.app = {
    run: SS.createRun(),
    screen: 'play',
    update(input, dt) { SS.step(app.run, input, dt); app.run.events.length = 0; },
    draw() { SS.renderer.draw(app.run); }
  };

  let last = null, pending = 0, state = null;
  function frame(now) {
    pending += last === null ? 0 : Math.min(0.25, (now - last) / 1000);
    last = now;
    const fresh = SS.input.read();
    // Keep one-off presses until a simulation step has consumed them.
    if (state) for (const a of state.pressed) fresh.pressed.add(a);
    if (state) fresh.codes = state.codes.concat(fresh.codes);
    state = fresh;
    while (pending >= SS.CONFIG.step) {
      app.update(state, SS.CONFIG.step);
      state.pressed = new Set();
      state.codes = [];
      pending -= SS.CONFIG.step;
    }
    app.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
for (let i = 0; i < 6; i++) SS.spawnEnemy(SS.app.run, 'harvester');
