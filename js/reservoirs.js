var SS = globalThis.SS || (globalThis.SS = {});

// Energy bombs ("reservoirs"). Bomb n lives on station n.
// States: secured, targeted, captured, falling, carried, spent, destroyed, lost.
(function () {
  const C = SS.CONFIG, R = C.reservoir, H = C.view.fieldHeight;
  const HELD = 4;          // how far below the ship a carried bomb hangs
  const SHOOTABLE = ['secured', 'targeted', 'captured', 'falling'];

  const restY = (run, st) => SS.stationTopY(run.world, st) - R.h / 2;
  const set = (r, state, extra) => Object.assign(r, { state, timer: 0, by: null }, extra);

  function secure(run, r) {
    const st = run.world.stations[r.id];
    set(r, 'secured', { x: st.x, y: restY(run, st), vy: 0 });
  }

  function destroy(run, r) {
    set(r, 'destroyed', { timer: 1 });
    SS.explode(run, r.x, r.y, 'reservoir', 16);
    SS.emit(run, 'reservoirLost');
  }

  const api = SS.reservoirs = {
    surviving: run => run.reservoirs.filter(r => r.state !== 'lost' && r.state !== 'destroyed').length,

    target(run, e) {
      const free = run.reservoirs.filter(r => r.state === 'secured');
      if (!free.length) return false;
      free.sort((a, b) => Math.abs(SS.dx(a.x, e.x)) - Math.abs(SS.dx(b.x, e.x)));
      const r = free[Math.floor(run.rand() * Math.min(3, free.length))];
      Object.assign(r, { state: 'targeted', by: e });
      e.target = r;
      return true;
    },

    stillTargeted: (run, e) => !!e.target && e.target.by === e && e.target.state === 'targeted',

    capture(run, e) {
      e.target.state = 'captured';
      SS.emit(run, 'capture');
    },

    lose(run, e) {
      if (!e.target || e.target.by !== e) return;
      set(e.target, 'lost');
      SS.emit(run, 'reservoirLost');
    },

    // A player shot that touches a bomb destroys it.
    shoot(run, shot) {
      const r = run.reservoirs.find(o => SHOOTABLE.includes(o.state) && SS.overlap(shot, o));
      if (r) destroy(run, r);
      return !!r;
    },

    // Between waves, restock every bomb that was not destroyed or stolen.
    settle(run) {
      for (const r of run.reservoirs) {
        if (r.state === 'lost' || r.state === 'destroyed') r.state = 'lost';
        else if (r.state !== 'carried') secure(run, r);
      }
    }
  };

  SS.killHooks.push(function (run, e, award) {
    const r = e.target;
    if (!r || r.by !== e) return;
    if (r.state === 'targeted') {
      set(r, 'secured');
      if (award) SS.addScore(run, C.scoring.preventTheft);
    } else if (r.state === 'captured') {
      set(r, 'falling', { x: e.x, y: e.y + 3, vy: 0, fallFrom: e.y + 3 });
    }
  });

  SS.systems.push({
    init(run) {
      run.reservoirs = run.world.stations.map(st => {
        const r = { id: st.id, w: R.w, h: R.h };
        secure(run, r);
        return r;
      });
    },

    step(run, input, dt) {
      const p = run.player;
      const active = p.dead <= 0 && p.hidden <= 0;

      for (const r of run.reservoirs) {
        const takeable = r.state === 'secured' || r.state === 'targeted' || r.state === 'falling';
        if (takeable && active && SS.overlap(r, p) && !run.reservoirs.some(o => o.state === 'carried')) {
          const caught = r.state === 'falling';
          set(r, 'carried', { energy: R.shieldSeconds });
          p.shield = r.energy;
          if (caught) SS.addScore(run, C.scoring.intercept);
          SS.emit(run, caught ? 'recover' : 'recharge');
        }

        if (r.state === 'captured') {
          r.x = r.by.x;
          r.y = r.by.y + r.by.h / 2 + 1;
        } else if (r.state === 'falling') {
          const st = run.world.stations[r.id];
          r.x = SS.wrap(r.x + SS.dx(st.x, r.x) * Math.min(1, 3 * dt));
          r.vy = Math.min(R.maxFall, r.vy + R.gravity * dt);
          r.y += r.vy * dt;
          const floor = restY(run, st);
          if (r.y >= floor) {
            r.x = st.x;
            r.y = floor;
            if (r.fallFrom < H * R.halfway) destroy(run, r);
            else {
              secure(run, r);
              SS.addScore(run, C.scoring.softLanding);
            }
          }
        } else if (r.state === 'carried') {
          r.x = p.x;
          r.y = p.y + HELD;
          r.energy -= dt;
          p.shield = Math.max(0, r.energy);
          if (r.energy <= 0) {
            set(r, 'spent');
            p.invuln = Math.max(p.invuln, 1);     // a moment to get clear
            SS.emit(run, 'shieldDown');
          }
        } else if (r.state === 'destroyed') {
          if ((r.timer -= dt) <= 0) r.state = 'lost';
        }
      }

      if (!run.deepSpace && api.surviving(run) === 0) {
        run.deepSpace = true;
        SS.emit(run, 'deepSpace');
      }
    }
  });
  SS.renderer.layers.push(function (run) {
    const r = SS.renderer, top = C.view.fieldTop;
    for (const res of run.reservoirs) {
      if (res.state === 'lost' || res.state === 'destroyed' || res.state === 'spent') continue;
      const x = r.screenX(run, res.x);
      if (x < -4 || x > C.view.width + 4) continue;
      r.sprite(['###', '#.#', '###'], x, top + res.y, 'reservoir', false,
        ['.####.', '######', '##oo##', '##oo##', '######', '.####.']);
      // A shield ring around the ship while the bomb has energy; it flickers when nearly empty.
      const p = run.player;
      if (res.state === 'carried' && p.hidden <= 0 && (res.energy > 2.5 || r.blink(run.time * 2))) {
        for (let i = 0; i < 40; i++) {
          const a = i / 40 * Math.PI * 2;
          r.rect(r.screenX(run, p.x) + Math.cos(a) * 9, top + p.y + 1 + Math.sin(a) * 5, 0.5, 0.5, 'reservoir');
        }
      }
    }
  });
})();
