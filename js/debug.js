var SS = globalThis.SS || (globalThis.SS = {});

// Developer mode (F2). Any session that uses it is kept out of the high-score table.
(function () {
  const C = SS.CONFIG, TOP = C.view.fieldTop, app = SS.app, r = SS.renderer;
  const TYPES = ['harvester', 'skimmer', 'carrier', 'wasp', 'ravager', 'mine'];
  let fps = 60, last = 0;

  const update = app.update;
  app.update = function (input, dt) {
    if (input.codes.includes('F2')) {
      app.debug = !app.debug;
      if (app.debug && app.run) app.run.debug = true;
      if (!app.debug && app.run) app.run.invincible = false;
    }
    if (app.debug && app.screen === 'play') {
      const run = app.run;
      run.debug = true;
      for (const code of input.codes) {
        const n = /^Digit([1-6])$/.exec(code);
        if (n) SS.spawnEnemy(run, TYPES[n[1] - 1], { x: run.player.x + run.player.facing * 50, y: 10 });
        if (code === 'KeyR') SS.waves.startWave(run, run.wave);
        if (code === 'KeyN') SS.waves.startWave(run, run.wave + 1);
        if (code === 'KeyI') run.invincible = !run.invincible;
        if (code === 'KeyT') {
          run.deepSpace = false;
          run.reservoirs.forEach((res, i) => Object.assign(res, { state: 'secured', by: null }));
          SS.reservoirs.settle(run);
        }
      }
    }
    update(input, dt);
  };

  function outline(x, y, w, h) {
    r.ctx.strokeStyle = '#ff00ff';
    r.ctx.strokeRect((x - w / 2) * r.ux, (TOP + y - h / 2) * r.uy, w * r.ux, h * r.uy);
  }

  app.overlays.push(function (run) {
    if (!app.debug) return;
    const now = performance.now();
    if (last) fps += (1000 / Math.max(1, now - last) - fps) * 0.05;
    last = now;
    const p = run.player;
    for (const o of [p, ...run.enemies, ...run.shots, ...run.bolts, ...run.reservoirs]) {
      outline(r.screenX(run, o.x), o.y, o.w, o.h);
    }
    for (const e of run.enemies) {
      const x = r.screenX(run, e.x);
      if (x > 0 && x < C.view.width) r.text(e.state, x - 6, TOP + e.y - 8, 'dim');
    }
    [
      'FPS ' + Math.round(fps) + (run.invincible ? '  INVULNERABLE' : ''),
      'POS ' + p.x.toFixed(0) + ',' + p.y.toFixed(0) + ' VEL ' + p.vx.toFixed(0) + ',' + p.vy.toFixed(0),
      'CAM ' + run.camX.toFixed(0) + ' SPEED X' + SS.speedScale(run).toFixed(2),
      'ENEMIES ' + run.enemies.length + ' SHOTS ' + run.shots.length + '+' + run.bolts.length,
      'R REDO N NEXT 1-6 SPAWN T CELLS I GOD'
    ].forEach((line, i) => r.text(line, 1, TOP + 1 + i * 6, 'fg'));
  });
})();
