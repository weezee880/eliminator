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

(function () {
  const C = SS.CONFIG, H = C.view.fieldHeight;
  const B = SS.behaviours;
  const count = (run, type) => run.enemies.filter(e => e.type === type && !e.gone).length;

  // cruising <-> shifting altitude, laying mines behind it
  B.skimmer = function (run, e, speed, dt) {
    if (e.state === 'new') {
      Object.assign(e, { state: 'cruising', dir: run.rand() < 0.5 ? -1 : 1, targetY: e.y, timer: 1 + run.rand() * 2, mineWait: 2 + run.rand() * 3 });
    }
    e.timer -= dt;
    if (e.timer <= 0) {
      if (e.state === 'cruising') {
        e.state = 'shifting';
        e.targetY = 3 + run.rand() * (H - 18);
        e.timer = 1;
      } else {
        e.state = 'cruising';
        e.timer = 1 + run.rand() * 2.5;
        if (run.rand() < 0.2) e.dir = -e.dir;
      }
    }
    e.vx = e.dir * speed;
    e.vy = e.state === 'shifting' ? SS.clamp((e.targetY - e.y) * 3, -speed * 0.4, speed * 0.4) : 0;
    e.mineWait -= dt * SS.difficultyOf(run).fire;
    if (e.mineWait <= 0) {
      e.mineWait = Math.max(2, 6 - run.wave * 0.3) * (0.7 + run.rand() * 0.6);
      if (count(run, 'mine') < C.waves.caps.mine) SS.spawnEnemy(run, 'mine', { x: e.x - e.dir * 6, y: e.y });
    }
  };

  // drifting <-> deploying wasps when the player is close or it has been damaged
  B.carrier = function (run, e, speed, dt) {
    if (e.state === 'new') Object.assign(e, { state: 'drifting', dir: run.rand() < 0.5 ? -1 : 1, baseY: SS.clamp(e.y, 6, H * 0.45), wait: 2 });
    e.phase += dt;
    e.vx = e.dir * speed;
    e.vy = (e.baseY + Math.sin(e.phase * 0.8) * 3 - e.y) * 1.5;
    e.wait -= dt;
    const threatened = e.hp < C.enemies.carrier.hp || Math.abs(SS.dx(run.player.x, e.x)) < 70;
    if (e.state === 'drifting' && e.wait <= 0 && threatened && count(run, 'wasp') < C.waves.caps.wasp) {
      Object.assign(e, { state: 'deploying', timer: 0.6 });
    } else if (e.state === 'deploying') {
      e.vx *= 0.2;
      if ((e.timer -= dt) <= 0) {
        for (const side of [-1, 1]) {
          const w = SS.spawnEnemy(run, 'wasp', { x: e.x + side * 4, y: e.y + 4 });
          w.vx = side * 30;
          w.vy = 8;
        }
        SS.emit(run, 'deploy');
        Object.assign(e, { state: 'drifting', wait: Math.max(2.5, 6 - run.wave * 0.25) });
      }
    }
  };

  // homing <-> darting: weaves towards a point ahead of the player, then lunges
  B.wasp = function (run, e, speed, dt) {
    if (e.state === 'new') Object.assign(e, { state: 'homing', timer: 1.5 + run.rand() * 2 });
    const p = run.player;
    e.phase += dt * 6;
    e.timer -= dt;
    const lead = SS.difficultyOf(run).aim * 0.4;
    if (e.state === 'homing') {
      const d = SS.steer(e, p.x + p.vx * lead, p.y + Math.sin(e.phase) * 5, speed, dt, 1.8);
      if (e.timer <= 0 && d < 60) Object.assign(e, { state: 'darting', timer: 0.5 });
    } else if (e.timer <= 0) {
      Object.assign(e, { state: 'homing', timer: 1.5 + run.rand() * 2 });
    } else {
      SS.steer(e, p.x, p.y, speed * 1.6, dt, 5);
    }
  };

  // stalking -> winding up -> charging, firing between runs
  B.ravager = function (run, e, speed, dt) {
    if (e.state === 'new') Object.assign(e, { state: 'stalking', timer: 2 });
    const p = run.player;
    e.timer -= dt;
    if (e.state === 'stalking') {
      const side = SS.dx(e.x, p.x) < 0 ? -1 : 1;
      SS.steer(e, p.x + side * 40, p.y, speed, dt, 2);
      SS.shootAtPlayer(run, e, 2.2, dt);
      if (e.timer <= 0) Object.assign(e, { state: 'winding', timer: 0.5 });
    } else if (e.state === 'winding') {
      e.vx *= 0.85;
      e.vy *= 0.85;
      if (e.timer <= 0) {
        SS.steer(e, p.x, p.y, speed * 1.8, 1, 1);   // commit to a straight charge
        Object.assign(e, { state: 'charging', timer: 0.9 });
      }
    } else if (e.timer <= 0) {
      Object.assign(e, { state: 'stalking', timer: 2 + run.rand() * 2 });
    }
  };

  B.mine = function (run, e, speed, dt) {
    if (e.state === 'new') Object.assign(e, { state: 'drifting', dir: run.rand() < 0.5 ? -1 : 1 });
    e.phase += dt;
    e.vx = e.dir * speed;
    e.vy = Math.sin(e.phase) * speed * 0.5;
  };
})();
