var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG;

  // Each system may provide init(run), step(run, input, dt) and waveStart(run).
  SS.systems = [];

  SS.createRun = function (opts = {}) {
    const rand = SS.rng(opts.seed ?? Date.now());
    const run = {
      rand,
      world: SS.createWorld(rand),
      player: SS.createPlayer(),
      difficulty: opts.difficulty || 'standard',
      practice: !!opts.practice,
      score: 0, lives: C.player.lives, wave: 1,
      pulses: C.pulse.charges,
      phase: 'play', phaseTime: 0, time: 0,
      deepSpace: false, over: false,
      events: []
    };
    run.camOffset = SS.cameraOffsetFor(1);
    run.camX = SS.wrap(run.player.x - run.camOffset);
    for (const s of SS.systems) if (s.init) s.init(run);
    return run;
  };

  SS.emit = (run, type, data) => run.events.push({ type, ...data });

  SS.addScore = function (run, points) {
    const before = run.score;
    run.score += points;
    const crossed = n => Math.floor(run.score / n) > Math.floor(before / n);
    if (crossed(C.extraLifeEvery)) { run.lives++; SS.emit(run, 'bonus'); }
    if (crossed(C.pulse.bonusEvery) && run.pulses < C.pulse.max) { run.pulses++; SS.emit(run, 'bonus'); }
  };

  // Turns uneven display frames into a whole number of fixed simulation steps.
  SS.fixedStepper = function (step, tick) {
    let pending = 0;
    return function (elapsed) {
      pending += Math.min(0.25, elapsed);
      while (pending >= step - 1e-9) { tick(step); pending -= step; }
    };
  };

  SS.step = function (run, input, dt) {
    if (run.over) return;
    run.time += dt;
    if (SS.waves && SS.waves.paused(run, dt)) return;
    const p = run.player;
    if (p.dead <= 0) SS.movePlayer(run, input, dt);
    SS.moveCamera(run, dt);
    for (const s of SS.systems) if (s.step) s.step(run, input, dt);
  };
})();
