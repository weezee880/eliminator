var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG, P = C.player;

  SS.createPlayer = function () {
    return {
      x: C.world.width / 2, y: C.view.fieldHeight / 3,
      w: P.w, h: P.h,
      vx: 0, vy: 0, facing: 1,
      invuln: P.invulnerable, shield: 0, dead: 0, hidden: 0,
      fireWait: 0, jumpWait: 0, pulseWait: 0, thrust: false
    };
  };

  function axis(v, dir, accel, drag, max, dt) {
    if (dir) v += dir * accel * dt;
    else v = v > 0 ? Math.max(0, v - drag * dt) : Math.min(0, v + drag * dt);
    return SS.clamp(v, -max, max);
  }

  SS.movePlayer = function (run, input, dt) {
    const p = run.player;
    const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const v = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (h) p.facing = h;
    p.thrust = h !== 0;
    p.vx = axis(p.vx, h, P.accelX, P.dragX, P.maxSpeedX, dt);
    p.vy = axis(p.vy, v, P.accelY, P.dragY, P.maxSpeedY, dt);
    p.x = SS.wrap(p.x + p.vx * dt);

    const floor = run.deepSpace ? C.view.fieldHeight - p.h / 2 : SS.groundY(run.world, p.x) - p.h / 2;
    const y = p.y + p.vy * dt;
    p.y = SS.clamp(y, p.h / 2, floor);
    if (p.y !== y) p.vy = 0;
  };

  SS.cameraOffsetFor = facing =>
    C.view.width * (facing > 0 ? P.cameraBehind : 1 - P.cameraBehind);

  SS.moveCamera = function (run, dt) {
    const target = SS.cameraOffsetFor(run.player.facing);
    run.camOffset += (target - run.camOffset) * Math.min(1, P.cameraEase * dt);
    run.camX = SS.wrap(run.player.x - run.camOffset);
  };
})();
