var SS = globalThis.SS || (globalThis.SS = {});

// Reservoir states: secured, targeted, captured, falling, carried, recovered, destroyed, lost.
(function () {
  const C = SS.CONFIG, R = C.reservoir;
  const AT_STATION = ['secured', 'targeted', 'recovered'];
  const HELD = 4;          // how far below the ship a carried reservoir hangs

  const restY = (run, st) => SS.stationTopY(run.world, st) - R.h / 2;
  const occupied = (run, id) => run.reservoirs.some(r => r.station === id && AT_STATION.includes(r.state));
  const set = (r, state, extra) => Object.assign(r, { state, timer: 0, by: null }, extra);

  function secure(run, r, st, state = 'secured') {
    set(r, state, { station: st.id, x: st.x, y: restY(run, st), vy: 0, grounded: false });
  }

  function drop(run, r, x, y) {
    set(r, 'falling', { station: null, x: SS.wrap(x), y, vy: 0, fallFrom: y, grounded: false });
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
      Object.assign(e.target, { state: 'captured', station: null });
      SS.emit(run, 'capture');
    },

    lose(run, e) {
      if (!e.target || e.target.by !== e) return;
      set(e.target, 'lost', { station: null });
      SS.emit(run, 'reservoirLost');
    },

    // Return every surviving reservoir to a station (used between waves).
    settle(run) {
      for (const r of run.reservoirs) {
        if (r.state === 'lost' || r.state === 'destroyed') { r.state = 'lost'; continue; }
        if (r.station !== null) { secure(run, r, run.world.stations[r.station]); continue; }
        const st = run.world.stations.find(s => !occupied(run, s.id));
        if (st) secure(run, r, st);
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
      drop(run, r, e.x, e.y + 3);
    }
  });

  SS.playerDownHooks.push(function (run) {
    for (const r of run.reservoirs) if (r.state === 'carried') drop(run, r, r.x, r.y);
  });

  SS.systems.push({
    init(run) {
      run.reservoirs = run.world.stations.map(st => {
        const r = { id: st.id, w: R.w, h: R.h };
        secure(run, r, st);
        return r;
      });
    },

    step(run, input, dt) {
      const p = run.player;
      const active = p.dead <= 0 && p.hidden <= 0;

      for (const r of run.reservoirs) {
        const carrying = run.reservoirs.some(o => o.state === 'carried');
        const touching = active && SS.overlap(r, p);

        if (r.state === 'captured') {
          r.x = r.by.x;
          r.y = r.by.y + r.by.h / 2 + 1;
        } else if (r.state === 'falling') {
          if (touching && !carrying) {
            set(r, 'carried', { station: null });
            SS.addScore(run, C.scoring.intercept);
            SS.emit(run, 'recover');
          } else if (!r.grounded) {
            r.vy = Math.min(R.maxFall, r.vy + R.gravity * dt);
            r.y += r.vy * dt;
            const st = run.world.stations.find(s => Math.abs(SS.dx(s.x, r.x)) < 5 && !occupied(run, s.id));
            const floor = st ? restY(run, st) : SS.groundY(run.world, r.x) - r.h / 2;
            if (r.y >= floor) {
              r.y = floor;
              if (floor - r.fallFrom > R.safeDrop) {
                set(r, 'destroyed', { timer: 1 });
                SS.explode(run, r.x, r.y, 'reservoir', 16);
                SS.emit(run, 'reservoirLost');
              } else {
                if (st) secure(run, r, st);
                else r.grounded = true;
                SS.addScore(run, C.scoring.softLanding);
              }
            }
          }
        } else if (r.state === 'carried') {
          r.x = p.x;
          r.y = p.y + HELD;
          const st = active && run.world.stations.find(s =>
            !occupied(run, s.id) && Math.abs(SS.dx(s.x, r.x)) < 6 && Math.abs(restY(run, s) - r.y) < 7);
          if (st) {
            secure(run, r, st, 'recovered');
            r.timer = 1;
            SS.addScore(run, C.scoring.deliver);
            SS.emit(run, 'recover');
          }
        } else if (r.state === 'recovered') {
          if ((r.timer -= dt) <= 0) r.state = 'secured';
        } else if (r.state === 'destroyed') {
          if ((r.timer -= dt) <= 0) r.state = 'lost';
        } else if (r.state === 'secured' && touching && C.pulse.stationRecharge) {
          // Flying into a charged station tops up one pulse, once per station per wave.
          const st = run.world.stations[r.station];
          if (st.usedWave !== run.wave && run.pulses < C.pulse.max) {
            st.usedWave = run.wave;
            run.pulses++;
            SS.emit(run, 'recharge');
          }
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
      if (res.state === 'lost' || res.state === 'destroyed') continue;
      const x = r.screenX(run, res.x);
      if (x < -4 || x > C.view.width + 4) continue;
      r.sprite(['###', '#.#', '###'], x, top + res.y, 'reservoir', false,
        ['.####.', '######', '##oo##', '##oo##', '######', '.####.']);
    }
  });
})();
