var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG, H = C.view.fieldHeight;
  const behaviours = SS.behaviours = {};

  SS.difficultyOf = run => C.difficulty[run.difficulty];
  SS.speedScale = run =>
    SS.difficultyOf(run).speed *
    Math.min(C.waves.maxSpeedScale, 1 + (run.wave - 1) * C.waves.speedPerWave) *
    (run.deepSpace ? C.waves.deepSpaceScale : 1);

  SS.spawnEnemy = function (run, type, pos = {}) {
    const def = C.enemies[type];
    let x = pos.x, y = pos.y;
    if (x === undefined) {
      const span = C.world.width - 2 * C.waves.spawnClearance;
      x = run.player.x + C.waves.spawnClearance + run.rand() * span;
    }
    if (y === undefined) y = 3 + run.rand() * (H * 0.45);
    const e = {
      type, x: SS.wrap(x), y, w: def.w, h: def.h, hp: def.hp,
      vx: 0, vy: 0, state: 'new', timer: 0, hurt: 0,
      cool: 2 + run.rand() * 3, phase: run.rand() * Math.PI * 2
    };
    run.enemies.push(e);
    return e;
  };

  // Turn towards a point; vertical speed is halved because retro pixels are tall.
  SS.steer = function (e, tx, ty, speed, dt, agility = 3) {
    const dx = SS.dx(tx, e.x), dy = (ty - e.y) * 2;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, agility * dt);
    e.vx += (dx / d * speed - e.vx) * k;
    e.vy += (dy / d * speed * 0.5 - e.vy) * k;
    return d;
  };

  // Fire at the player, if visible and in range. `aim` below 1 adds scatter.
  SS.shootAtPlayer = function (run, e, interval, dt) {
    const p = run.player, diff = SS.difficultyOf(run);
    e.cool -= dt * diff.fire;
    if (e.cool > 0) return;
    const dx = SS.dx(p.x, e.x), dy = p.y - e.y;
    if (p.dead > 0 || p.hidden > 0 || Math.abs(dx) > 85) { e.cool = 0.5; return; }
    e.cool = interval * (0.7 + run.rand() * 0.6);
    const scatter = (run.rand() - 0.5) * (1 - diff.aim);
    const a = Math.atan2(dy * 2, dx) + scatter;
    const speed = C.enemyShot.speed * Math.min(1.4, SS.speedScale(run));
    run.bolts.push({
      x: e.x, y: e.y, w: C.enemyShot.w, h: C.enemyShot.h,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.5, life: C.enemyShot.life
    });
    SS.emit(run, 'enemyFire');
  };

  function wander(run, e, speed, dt) {
    e.phase += dt;
    const dir = Math.cos(e.phase * 0.21) >= 0 ? 1 : -1;
    SS.steer(e, e.x + dir * 30, H * 0.3 + Math.sin(e.phase) * 8, speed, dt, 1.5);
  }

  // searching -> approaching -> harvesting -> escaping -> transforming (into a ravager)
  behaviours.harvester = function (run, e, speed, dt) {
    const res = SS.reservoirs;
    if (e.state === 'new') e.state = 'searching';

    if (e.state === 'searching') {
      wander(run, e, speed * 0.7, dt);
      e.timer -= dt;
      if (res && !run.deepSpace && e.timer <= 0) {
        e.timer = 1 + run.rand() * 2;
        if (res.target(run, e)) e.state = 'approaching';
      }
      if (run.deepSpace) SS.steer(e, run.player.x, run.player.y, speed, dt);
    } else if (e.state === 'approaching') {
      if (!res.stillTargeted(run, e)) { e.state = 'searching'; return; }
      const st = run.world.stations[e.target.station];
      const top = SS.stationTopY(run.world, st) - 4;
      // Cross the world at cruising height, then drop onto the station.
      const far = Math.abs(SS.dx(st.x, e.x)) > 12;
      const d = SS.steer(e, st.x, far ? Math.min(e.y, H * 0.35) : top, speed, dt);
      if (!far && d < 2.5) { e.state = 'harvesting'; e.timer = 1.8; }
    } else if (e.state === 'harvesting') {
      if (!res.stillTargeted(run, e)) { e.state = 'searching'; return; }
      e.vx = 0; e.vy = 0;
      e.timer -= dt;
      if (e.timer <= 0) { res.capture(run, e); e.state = 'escaping'; }
    } else if (e.state === 'escaping') {
      e.vx *= 0.9;
      e.vy = -speed * 0.22;
      if (e.y <= e.h / 2 + 0.5) {
        res.lose(run, e);
        e.state = 'transforming';
        e.timer = 1.2;
      }
    } else if (e.state === 'transforming') {
      e.vx = 0; e.vy = 0;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.gone = true;
        SS.spawnEnemy(run, 'ravager', { x: e.x, y: e.y + 2 });
      }
    }
    if (run.wave >= 2) SS.shootAtPlayer(run, e, 5, dt);
  };

  SS.systems.push({
    step(run, input, dt) {
      const scale = SS.speedScale(run);
      for (const e of run.enemies.slice()) {
        if (e.gone) continue;
        e.hurt = Math.max(0, e.hurt - dt);
        const act = behaviours[e.type];
        if (act) act(run, e, C.enemies[e.type].speed * scale, dt);
        e.x = SS.wrap(e.x + e.vx * dt);
        const floor = run.deepSpace ? H - e.h / 2 : SS.groundY(run.world, e.x) - e.h / 2;
        e.y = SS.clamp(e.y + e.vy * dt, e.h / 2, floor);
      }
      run.enemies = run.enemies.filter(e => !e.gone);
    }
  });
})();
