var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG, H = C.view.fieldHeight;

  SS.killHooks = [];

  SS.explode = function (run, x, y, colour, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = run.rand() * Math.PI * 2, s = 8 + run.rand() * 30;
      run.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5, life: 0.25 + run.rand() * 0.45, colour });
    }
  };

  SS.destroyEnemy = function (run, e, award = true) {
    if (e.gone) return;
    e.gone = true;
    SS.explode(run, e.x, e.y, e.type);
    SS.emit(run, 'enemyDown', { kind: e.type });
    if (award) SS.addScore(run, C.enemies[e.type].points);
    for (const hook of SS.killHooks) hook(run, e, award);
  };

  SS.damageEnemy = function (run, e, amount) {
    e.hp -= amount;
    e.hurt = 0.15;
    if (e.hp <= 0) SS.destroyEnemy(run, e);
    else SS.emit(run, 'hit');
  };

  SS.killPlayer = function (run) {
    const p = run.player;
    if (p.dead > 0 || p.hidden > 0 || p.invuln > 0 || p.shield > 0 || run.invincible) return false;
    p.dead = C.player.respawnDelay;
    if (!run.practice) run.lives--;
    SS.explode(run, p.x, p.y, 'player', 30);
    SS.emit(run, 'playerDown');
    for (const hook of SS.playerDownHooks) hook(run);
    return true;
  };
  SS.playerDownHooks = [];

  function respawn(run) {
    const p = run.player;
    Object.assign(p, { y: H / 3, vx: 0, vy: 0, invuln: C.player.invulnerable, dead: 0, hidden: 0 });
    run.bolts.length = 0;
    // Clear the area: mines vanish and other hostiles are pushed well away.
    for (const e of run.enemies) {
      if (Math.abs(SS.dx(e.x, p.x)) > 100) continue;
      if (e.type === 'mine') e.gone = true;
      else if (e.state !== 'escaping') e.x = SS.wrap(p.x + (SS.dx(e.x, p.x) < 0 ? -130 : 130));
    }
  }

  function safeSpot(run) {
    let best = null, bestScore = -1;
    for (let i = 0; i < C.jump.samples; i++) {
      const x = run.rand() * C.world.width;
      const y = 4 + run.rand() * (H - 16);
      let near = 1e9;
      for (const list of [run.enemies, run.bolts]) {
        for (const e of list) near = Math.min(near, Math.hypot(SS.dx(e.x, x), (e.y - y) * 2));
      }
      if (near > bestScore) { bestScore = near; best = { x, y }; }
    }
    return best;
  }

  function fire(run) {
    const p = run.player;
    run.shots.push({
      x: SS.wrap(p.x + p.facing * 7), y: p.y, w: C.weapon.w, h: C.weapon.h,
      vx: p.facing * C.weapon.speed, travelled: 0
    });
    p.fireWait = C.weapon.interval;
    SS.emit(run, 'fire');
  }

  function pulse(run) {
    const p = run.player;
    run.pulses--;
    p.pulseWait = C.pulse.cooldown;
    run.pulseFx = { x: p.x, y: p.y, t: 0 };
    SS.emit(run, 'pulse');
    const inRange = o => Math.hypot(SS.dx(o.x, p.x), o.y - p.y) <= C.pulse.radius;
    for (const e of run.enemies.slice()) if (!e.gone && inRange(e)) SS.damageEnemy(run, e, 4);
    run.bolts = run.bolts.filter(b => !inRange(b));
  }

  SS.systems.push({
    init(run) {
      Object.assign(run, { enemies: [], shots: [], bolts: [], fx: [], pulseFx: null, invincible: false });
    },

    step(run, input, dt) {
      const p = run.player;
      p.fireWait -= dt;
      p.jumpWait = Math.max(0, p.jumpWait - dt);
      p.pulseWait = Math.max(0, p.pulseWait - dt);

      if (p.dead > 0) {
        p.dead -= dt;
        if (p.dead <= 0) {
          if (run.lives <= 0 && !run.practice) { p.dead = 1; run.over = true; }
          else respawn(run);
          SS.emit(run, 'turnOver');
        }
      } else if (p.hidden > 0) {
        p.hidden -= dt;
        if (p.hidden <= 0) {
          Object.assign(p, safeSpot(run), { vx: 0, vy: 0, invuln: C.jump.invulnerable, hidden: 0 });
          SS.explode(run, p.x, p.y, 'player', 10);
        }
      } else {
        p.invuln = Math.max(0, p.invuln - dt);
        if (input.fire && p.fireWait <= 0) fire(run);
        if (input.pressed.has('pulse') && run.pulses > 0 && p.pulseWait <= 0) pulse(run);
        if (input.pressed.has('jump') && p.jumpWait <= 0) {
          SS.explode(run, p.x, p.y, 'player', 10);
          p.hidden = C.jump.vanish;
          p.jumpWait = C.jump.cooldown;
          SS.emit(run, 'jump');
        }
      }

      for (const s of run.shots) {
        s.x = SS.wrap(s.x + s.vx * dt);
        s.travelled += Math.abs(s.vx) * dt;
        for (const e of run.enemies) {
          if (!e.gone && SS.overlap(s, e)) { SS.damageEnemy(run, e, 1); s.gone = true; break; }
        }
        // Your own fire also destroys energy bombs.
        if (!s.gone && SS.reservoirs && SS.reservoirs.shoot(run, s)) s.gone = true;
      }
      run.shots = run.shots.filter(s => !s.gone && s.travelled < C.weapon.range);

      for (const b of run.bolts) {
        b.x = SS.wrap(b.x + b.vx * dt);
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.y < 0 || b.y > H || b.life <= 0) b.gone = true;
        else if (p.dead <= 0 && SS.overlap(b, p) && SS.killPlayer(run)) b.gone = true;
      }
      run.bolts = run.bolts.filter(b => !b.gone && !(p.shield > 0 && SS.overlap(b, p)));

      if (p.dead <= 0) {
        for (const e of run.enemies) {
          if (e.gone || !SS.overlap(e, p)) continue;
          if (SS.killPlayer(run)) {
            if (e.type !== 'carrier') SS.destroyEnemy(run, e, false);
            break;
          }
        }
      }
      run.enemies = run.enemies.filter(e => !e.gone);

      for (const f of run.fx) {
        f.x = SS.wrap(f.x + f.vx * dt);
        f.y += f.vy * dt;
        f.life -= dt;
      }
      run.fx = run.fx.filter(f => f.life > 0);
      if (run.pulseFx && (run.pulseFx.t += dt) > C.pulse.duration) run.pulseFx = null;
    }
  });
})();
