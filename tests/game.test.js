const test = require('node:test');
const assert = require('node:assert');
const { load, quietRun, play } = require('./helpers');

const SS = load();
const C = SS.CONFIG;

test('the ship moves, reverses and fires at the same time', () => {
  const run = quietRun(SS);
  play(SS, run, 0.6, { right: true, fire: true });
  assert.ok(run.player.vx > 0 && run.shots.length > 0);
  play(SS, run, 1.2, { left: true, fire: true });
  assert.ok(run.player.vx < 0);
  assert.strictEqual(run.player.facing, -1);
  assert.ok(run.shots.some(s => s.vx < 0));
});

test('momentum carries the ship, then drag slows it', () => {
  const run = quietRun(SS);
  play(SS, run, 1, { right: true });
  const speed = run.player.vx;
  play(SS, run, 0.3);
  assert.ok(run.player.vx > 0 && run.player.vx < speed);
  assert.ok(speed <= C.player.maxSpeedX);
});

test('the world wraps horizontally', () => {
  const run = quietRun(SS);
  run.player.x = C.world.width - 1;
  play(SS, run, 0.3, { right: true });
  assert.ok(run.player.x < 50);
  assert.strictEqual(SS.dx(5, C.world.width - 5), 10);
});

test('the camera keeps more view ahead, with no jumps when turning', () => {
  const run = quietRun(SS);
  let previous = run.camX;
  for (let i = 0; i < 240; i++) {
    play(SS, run, 1 / 60, i < 120 ? { right: true } : { left: true });
    assert.ok(Math.abs(SS.dx(run.camX, previous)) < 4);
    previous = run.camX;
  }
  assert.ok(SS.dx(run.player.x, run.camX) > C.view.width / 2);
});

test('radar positions match world positions, including across the seam', () => {
  const run = quietRun(SS);
  const r = SS.renderer, centre = run.camX + C.view.width / 2;
  const scale = C.view.width / C.world.width;
  assert.strictEqual(r.radarX(run, centre), C.view.width / 2);
  for (const offset of [-300, -60, 60, 300]) {
    assert.ok(Math.abs(r.radarX(run, centre + offset) - (C.view.width / 2 + offset * scale)) < 1e-6);
  }
});

test('every enemy type moves differently', () => {
  const paths = ['harvester', 'skimmer', 'carrier', 'wasp', 'ravager', 'mine'].map(type => {
    const run = quietRun(SS);
    run.invincible = true;
    const e = SS.spawnEnemy(run, type, { x: run.player.x + 200, y: 10 });
    play(SS, run, 2);
    return Math.round(SS.dx(e.x, run.player.x)) + ',' + Math.round(e.y);
  });
  assert.strictEqual(new Set(paths).size, paths.length);
});

function theft(run) {
  const start = run.world.stations[0];
  const e = SS.spawnEnemy(run, 'harvester', { x: start.x, y: 8 });
  play(SS, run, 0.1);
  const res = e.target;
  assert.strictEqual(res.state, 'targeted');
  for (let i = 0; i < 2400 && res.state === 'targeted'; i++) play(SS, run, 1 / 60);
  assert.strictEqual(res.state, 'captured');
  return { res, e };
}

test('an energy bomb can be taken off a tower, shields the ship, then runs out', () => {
  const run = quietRun(SS);
  const res = run.reservoirs[0];
  Object.assign(run.player, { x: res.x, y: res.y });
  play(SS, run, 1 / 60);
  assert.strictEqual(res.state, 'carried');
  run.bolts.push({ x: run.player.x, y: run.player.y, w: 2, h: 1, vx: 0, vy: 0, life: 1 });
  play(SS, run, 1 / 60);
  assert.strictEqual(run.lives, C.player.lives);
  play(SS, run, C.reservoir.shieldSeconds);
  assert.strictEqual(res.state, 'spent');
  assert.strictEqual(run.player.shield, 0);
  SS.waves.startWave(run, 2);
  assert.strictEqual(res.state, 'secured');
});

test('your own fire destroys an energy bomb', () => {
  const run = quietRun(SS);
  const res = run.reservoirs[0];
  Object.assign(run.player, { x: res.x - 40, y: res.y, facing: 1 });
  play(SS, run, 0.3, { fire: true });
  assert.ok(res.state === 'destroyed' || res.state === 'lost');
});

test('shooting a thief drops the bomb, which can be caught', () => {
  const run = quietRun(SS);
  run.invincible = true;
  run.player.x = 700;
  const { res, e } = theft(run);
  SS.destroyEnemy(run, e);
  assert.strictEqual(res.state, 'falling');
  const before = run.score;
  Object.assign(run.player, { x: res.x, y: res.y, vx: 0, vy: 0 });
  play(SS, run, 1 / 60);
  assert.strictEqual(res.state, 'carried');
  assert.strictEqual(run.score - before, C.scoring.intercept);
});

test('a bomb dropped above half-way implodes; lower down it lands on its tower', () => {
  const half = C.view.fieldHeight * C.reservoir.halfway;
  for (const [y, expected] of [[half - 2, 'lost'], [half + 2, 'secured']]) {
    const run = quietRun(SS);
    run.player.x = 700;
    const res = run.reservoirs[0];
    Object.assign(res, { state: 'falling', y, fallFrom: y, vy: 0 });
    play(SS, run, 6);
    assert.strictEqual(res.state, expected, 'dropped from ' + y);
  }
});

test('an escaped Harvester loses the reservoir and becomes a Ravager', () => {
  const run = quietRun(SS);
  run.invincible = true;
  run.player.x = 500;
  const { res } = theft(run);
  play(SS, run, 12);
  assert.strictEqual(res.state, 'lost');
  assert.ok(run.enemies.some(e => e.type === 'ravager'));
});

test('losing every reservoir starts deep space', () => {
  const run = quietRun(SS);
  run.reservoirs.forEach(r => { r.state = 'lost'; });
  play(SS, run, 0.1);
  assert.ok(run.deepSpace);
  assert.ok(!SS.waves.composition(run).harvester);
});

test('mines and enemy projectiles kill the player, but not during invulnerability', () => {
  for (const hazard of ['mine', 'bolt']) {
    const run = quietRun(SS);
    const add = () => hazard === 'mine'
      ? SS.spawnEnemy(run, 'mine', { x: run.player.x, y: run.player.y })
      : run.bolts.push({ x: run.player.x, y: run.player.y, w: 2, h: 1, vx: 0, vy: 0, life: 1 });
    run.player.invuln = 1;
    add();
    play(SS, run, 1 / 60);
    assert.strictEqual(run.lives, C.player.lives, hazard);
    run.enemies.length = run.bolts.length = 0;
    run.player.invuln = 0;
    add();
    play(SS, run, 1 / 60);
    assert.strictEqual(run.lives, C.player.lives - 1, hazard);
  }
});

test('pulse charges are limited and clear nearby hostiles only', () => {
  const run = quietRun(SS);
  run.invincible = true;
  const near = SS.spawnEnemy(run, 'wasp', { x: run.player.x + 40, y: 10 });
  const far = SS.spawnEnemy(run, 'wasp', { x: run.player.x + 400, y: 10 });
  play(SS, run, 0.02, { press: ['pulse'] });
  assert.ok(near.gone && !far.gone);
  for (let i = 0; i < 3; i++) play(SS, run, 1, { press: ['pulse'] });
  assert.strictEqual(run.pulses, 0);
});

test('emergency jump moves the ship and has a cooldown', () => {
  const run = quietRun(SS);
  const x = run.player.x;
  play(SS, run, 1, { press: ['jump'] });
  assert.notStrictEqual(run.player.x, x);
  const landed = run.player.x;
  play(SS, run, 1, { press: ['jump'] });
  assert.strictEqual(run.player.x, landed);
  play(SS, run, C.jump.cooldown, {});
  play(SS, run, 1, { press: ['jump'] });
  assert.notStrictEqual(run.player.x, landed);
});

test('waves progress and introduce enemy types in order', () => {
  const run = SS.createRun({ seed: 3 });
  const types = () => new Set(run.pending);
  assert.deepStrictEqual([...types()], ['harvester']);
  for (let wave = 1; wave <= 12; wave++) {
    assert.strictEqual(run.wave, wave);
    if (wave === 2) assert.ok(types().has('skimmer') && !types().has('carrier'));
    if (wave === 3) assert.ok(types().has('carrier'));
    const mix = SS.waves.composition(run);
    for (const [type, n] of Object.entries(mix)) assert.ok(n <= C.waves.caps[type]);
    run.pending.length = 0;
    run.enemies.length = 0;
    run.player.invuln = 99;
    play(SS, run, 0.1);
    assert.strictEqual(run.phase, 'waveEnd');
    play(SS, run, C.waves.pause + 0.1);
  }
  assert.ok(run.score > 0);
});

test('enemies are never faster than the player', () => {
  const run = quietRun(SS, { difficulty: 'expert' });
  run.wave = 99;
  run.deepSpace = true;
  const fastest = C.enemies.wasp.speed * 1.6 * SS.speedScale(run);
  assert.ok(fastest < C.player.maxSpeedX * 1.6);
  assert.ok(C.enemies.ravager.speed * SS.speedScale(run) < C.player.maxSpeedX);
});

test('the last ship ends the game; a new run starts fresh; practice never ends', () => {
  const run = quietRun(SS);
  run.lives = 1;
  SS.killPlayer(run);
  play(SS, run, C.player.respawnDelay + 0.1);
  assert.ok(run.over);
  const again = SS.createRun({ seed: 2 });
  assert.deepStrictEqual([again.score, again.lives, again.wave, again.pulses, again.over], [0, 4, 1, 2, false]);

  const practice = quietRun(SS, { practice: true });
  for (let i = 0; i < 8; i++) {
    practice.player.invuln = 0;
    SS.killPlayer(practice);
    play(SS, practice, C.player.respawnDelay + 0.1);
  }
  assert.ok(!practice.over);
});

test('high scores keep the best ten, persist, and exclude practice and debug', () => {
  const store = {};
  const first = load(store);
  for (let i = 1; i <= 12; i++) first.storage.addScore({ name: 'AAA', score: i * 100, wave: 1, difficulty: 'standard' });
  const reloaded = load(store);
  assert.strictEqual(reloaded.storage.scores().length, 10);
  assert.strictEqual(reloaded.storage.best(), 1200);
  assert.ok(reloaded.storage.qualifies({ score: 5000 }));
  assert.ok(!reloaded.storage.qualifies({ score: 5000, practice: true }));
  assert.ok(!reloaded.storage.qualifies({ score: 5000, debug: true }));
  assert.ok(!reloaded.storage.qualifies({ score: 100 }));
});

test('game speed does not depend on the display refresh rate', () => {
  for (const hz of [30, 60, 75, 144, 240]) {
    let steps = 0;
    const advance = SS.fixedStepper(1 / 60, () => steps++);
    for (let i = 0; i < hz * 2; i++) advance(1 / hz);
    assert.ok(Math.abs(steps - 120) <= 1, hz + 'Hz gave ' + steps);
  }
});

test('long random sessions stay consistent on every difficulty', () => {
  for (const difficulty of Object.keys(C.difficulty)) {
    const run = SS.createRun({ seed: 11, difficulty, practice: true });
    const rand = SS.rng(5);
    for (let i = 0; i < 400; i++) {
      play(SS, run, 0.5, {
        left: rand() < 0.3, right: rand() < 0.5, up: rand() < 0.3, down: rand() < 0.3, fire: true,
        press: i % 8 === 0 ? ['pulse', 'jump'] : []
      });
      if (i % 40 === 39) {
        for (const e of run.enemies.slice()) SS.destroyEnemy(run, e);
        run.pending.length = 0;
      }
      for (const o of [run.player, ...run.enemies, ...run.reservoirs]) {
        assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y));
      }
      run.events.length = 0;
    }
    assert.ok(run.wave > 3, difficulty + ' stalled at wave ' + run.wave);
  }
});
