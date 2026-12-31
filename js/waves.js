var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG, W = C.waves;

  function composition(run) {
    const n = run.wave;
    const base = Object.assign({}, W.table[Math.min(n, W.table.length) - 1]);
    if (n > W.table.length) {
      // Wave 5 onward: grow the mix, then shuffle some of the weight around.
      const extra = n - W.table.length;
      base.harvester += Math.floor(extra * 0.8);
      base.skimmer += Math.floor(extra * 0.6);
      base.carrier += Math.floor(extra * 0.4);
      base.wasp += extra;
      base.mine += extra * 2;
      const types = ['harvester', 'skimmer', 'carrier', 'wasp'];
      base[types[Math.floor(run.rand() * types.length)]] += 2;
    }
    if (run.deepSpace) {
      base.wasp = (base.wasp || 0) + (base.harvester || 0);
      base.harvester = 0;
    }
    const scale = SS.difficultyOf(run).count;
    for (const k of Object.keys(base)) {
      base[k] = Math.min(W.caps[k], base[k] ? Math.max(1, Math.round(base[k] * scale)) : 0);
    }
    return base;
  }

  function begin(run) {
    const mix = composition(run);
    const queue = [];
    for (const type of ['harvester', 'skimmer', 'carrier', 'wasp']) {
      for (let i = 0; i < (mix[type] || 0); i++) queue.push(type);
    }
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(run.rand() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    run.pending = queue;
    run.spawnWait = W.intro;
    run.shots.length = run.bolts.length = 0;
    run.enemies.length = 0;
    for (let i = 0; i < (mix.mine || 0); i++) SS.spawnEnemy(run, 'mine');
    for (const s of SS.systems) if (s.waveStart) s.waveStart(run);
  }

  function cleared(run) {
    return run.pending.length === 0 &&
      run.player.dead <= 0 && run.player.hidden <= 0 &&
      !run.enemies.some(e => e.type !== 'mine') &&
      !run.reservoirs.some(r => r.state === 'captured' || (r.state === 'falling' && !r.grounded));
  }

  function finish(run) {
    const saved = SS.reservoirs.surviving(run);
    const bonus = C.scoring.waveBase * run.wave + C.scoring.perReservoir * saved;
    SS.addScore(run, bonus);
    run.summary = { wave: run.wave, saved, bonus };
    run.phase = 'waveEnd';
    run.phaseTime = W.pause;
    run.pulseFx = null;
    SS.emit(run, 'waveEnd');
  }

  SS.waves = {
    composition, begin,

    startWave(run, n) {
      SS.reservoirs.settle(run);
      run.wave = n;
      run.phase = 'play';
      begin(run);
    },

    // Runs the between-wave break; returns true while combat is stopped.
    paused(run, dt) {
      if (run.phase !== 'waveEnd') return false;
      run.phaseTime -= dt;
      if (run.phaseTime <= 0) this.startWave(run, run.wave + 1);
      return true;
    }
  };

  SS.systems.push({
    init: begin,
    step(run, input, dt) {
      run.spawnWait -= dt;
      if (run.spawnWait <= 0 && run.pending.length) {
        for (const type of run.pending.splice(0, W.groupSize)) SS.spawnEnemy(run, type);
        run.spawnWait = W.groupGap;
      }
      if (run.phase === 'play' && !run.over && cleared(run)) finish(run);
    }
  });
})();
