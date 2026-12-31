var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG, TOP = C.view.fieldTop, H = C.view.fieldHeight;
  const r = SS.renderer;

  r.layers.push(function (run) {
    for (const e of run.enemies) {
      const x = r.screenX(run, e.x);
      if (x < -10 || x > C.view.width + 10) continue;
      if (e.state === 'transforming' && Math.floor(run.time * (r.reducedFlashing ? 2 : 10)) % 2) continue;
      const art = SS.SPRITES[e.type];
      r.sprite(art.lo, x, TOP + e.y, e.hurt > 0 ? 'fg' : e.type, e.vx < 0, art.hi);
    }
    for (const s of run.shots) r.rect(r.screenX(run, s.x) - s.w / 2, TOP + s.y, s.w, s.h, 'fg');
    for (const b of run.bolts) r.rect(r.screenX(run, b.x) - 1, TOP + b.y, b.w, b.h, 'shot');
    for (const f of run.fx) {
      const x = r.screenX(run, f.x);
      if (f.y >= 0 && f.y < H - 1) r.rect(x, TOP + f.y, 0.5, 0.5, f.colour);
    }
    if (run.pulseFx) {
      const { x, y, t } = run.pulseFx;
      const rad = C.pulse.radius * t / C.pulse.duration;
      const cx = r.screenX(run, x);
      for (let i = 0; i < 120; i++) {
        const a = i / 120 * Math.PI * 2;
        const py = y + Math.sin(a) * rad * 0.5;
        if (py >= 0 && py < H) r.rect(cx + Math.cos(a) * rad, TOP + py, 0.5, 0.5, 'fg');
      }
    }
  });
})();
