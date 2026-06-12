// ── Helpers ───────────────────────────────────────────────────────────────────
function wrapX(x) { return ((x % WW) + WW) % WW; }
function wdx(ax, bx) {           // signed shortest delta in wrapped world
  var d = wrapX(ax) - wrapX(bx);
  if (d >  WW / 2) d -= WW;
  if (d < -WW / 2) d += WW;
  return d;
}
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// ── Player ────────────────────────────────────────────────────────────────────
var player;

function createPlayer() {
  player = {
    wx:     WW / 2,
    gy:     GROUND - 120,
    vx:     2,              // start moving right
    vy:     0,
    facing: 1,
    w:      28,
    h:      10,
    inv:    120
  };
}

var MIN_SPEED = 1.8;   // minimum forward speed

function updatePlayer() {
  var ACCEL = 0.42, MAXVX = 6.0, MAXVY = 4.0, FRIC = 0.88;

  if (KEYS['ArrowLeft'])  { player.vx -= ACCEL; player.facing = -1; }
  if (KEYS['ArrowRight']) { player.vx += ACCEL; player.facing =  1; }
  if (KEYS['ArrowUp'])    { player.vy -= ACCEL; }
  if (KEYS['ArrowDown'])  { player.vy += ACCEL; }

  // Apply friction only when not thrusting horizontally
  if (!KEYS['ArrowLeft'] && !KEYS['ArrowRight']) player.vx *= FRIC;
  if (!KEYS['ArrowUp']   && !KEYS['ArrowDown'])  player.vy *= FRIC;

  // Continuous forward movement — always push toward minimum speed
  if (player.vx * player.facing < MIN_SPEED) {
    player.vx += player.facing * 0.20;
  }

  player.vx = clamp(player.vx, -MAXVX, MAXVX);
  player.vy = clamp(player.vy, -MAXVY, MAXVY);

  player.wx = wrapX(player.wx + player.vx);
  player.gy = clamp(player.gy + player.vy,
                    CEIL  + player.h / 2,
                    GROUND - player.h / 2 - 4);

  if (player.inv > 0) player.inv--;
}

// ── Bullets ───────────────────────────────────────────────────────────────────
var bullets = [];
var shootCD = 0;

function resetBullets() { bullets = []; shootCD = 0; }

function updateBullets() {
  shootCD = Math.max(0, shootCD - 1);

  if (KEYS[' '] && shootCD === 0) {
    bullets.push({
      wx: wrapX(player.wx + player.facing * (player.w / 2 + 2)),
      gy: player.gy,
      vx: player.facing * 13,
      w: 16, h: 3
    });
    SND.shoot();
    shootCD = 9;
  }

  for (var i = bullets.length - 1; i >= 0; i--) {
    bullets[i].wx = wrapX(bullets[i].wx + bullets[i].vx);
    if (Math.abs(wdx(bullets[i].wx, player.wx)) > SW + 40) {
      bullets.splice(i, 1);
    }
  }
}

// ── Tower energizer pickup ─────────────────────────────────────────────────────
// Returns { pts, recharged } — call each frame during playing state
function collectTowerEnergizers() {
  var pts = 0, recharged = 0;
  if (player.inv > 0) return { pts: 0, recharged: 0 };
  for (var i = 0; i < towers.length; i++) {
    var t = towers[i];
    if (!t.en.alive) continue;
    if (Math.abs(wdx(t.wx, player.wx)) < 22 &&
        Math.abs(enRestY(t) - player.gy) < 26) {
      t.en.alive = false;
      pts += 150;
      recharged++;
      SND.catch_();
      spawnBurst(t.wx, enRestY(t), C_YELLOW, 12);
    }
  }
  return { pts: pts, recharged: recharged };
}

// ── Enemies ───────────────────────────────────────────────────────────────────
var enemies = [];

function resetEnemies() { enemies = []; }

function spawnWave(wave) {
  enemies = [];
  var nDis   = clamp(wave + 2, 1, 12);
  var nDrone = wave >= 2 ? clamp(wave,     1,  8) : 0;
  var nTDU   = wave >= 3 ? clamp(wave - 1, 1,  5) : 0;

  for (var i = 0; i < nDis; i++) {
    var t    = towers[i % N_TOWERS];
    var offX = (Math.random() - 0.5) * 900;
    enemies.push({
      type: 'dis',
      wx: wrapX(t.wx + offX),
      gy: 50 + Math.random() * 100,
      vx: 0, vy: 0,
      w: 20, h: 12,
      target: t,
      state: 'seek',
      frame: 0, ftick: 0,
      hp: 1, pts: 150
    });
  }

  for (var j = 0; j < nDrone; j++) {
    enemies.push({
      type: 'drone',
      wx: Math.floor(Math.random() * WW),
      gy: 60 + Math.random() * (GROUND - 130),
      vx: (Math.random() < 0.5 ? 1 : -1) * (1.5 + Math.random() * 1.5),
      vy: 1.2 + Math.random() * 0.8,
      vyDir: 1,
      w: 18, h: 10,
      frame: 0, ftick: 0,
      hp: 1, pts: 250
    });
  }

  for (var k = 0; k < nTDU; k++) {
    var bgy = 60 + Math.random() * 110;
    enemies.push({
      type: 'tdu',
      wx: Math.floor(Math.random() * WW),
      gy: bgy, baseGY: bgy,
      vx: (Math.random() - 0.5) * 1.2,
      phase: Math.random() * Math.PI * 2,
      w: 24, h: 18,
      frame: 0, ftick: 0,
      hp: 2, pts: 1000
    });
  }
}

function updateEnemies(wave) {
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    e.ftick++;
    if (e.ftick >= 10) { e.ftick = 0; e.frame ^= 1; }

    if      (e.type === 'dis')    _updateDis(e, wave);
    else if (e.type === 'drone')  _updateDrone(e);
    else if (e.type === 'tdu')    _updateTDU(e);
    else if (e.type === 'tracer') _updateTracer(e);
  }
}

function _updateDis(e, wave) {
  var spd = 1.2 + wave * 0.07;

  if (e.state === 'seek') {
    var t = e.target;
    if (!t.en.alive && !t.en.falling) {
      var avail = towers.filter(function(tw) { return tw.en.alive && !tw.en.carrier; });
      if (avail.length === 0) { e.state = 'swarm'; return; }
      e.target = avail[Math.floor(Math.random() * avail.length)];
      return;
    }
    if (t.en.carrier && t.en.carrier !== e) {
      var avail2 = towers.filter(function(tw) { return tw.en.alive && !tw.en.carrier; });
      if (avail2.length === 0) { e.state = 'swarm'; return; }
      e.target = avail2[Math.floor(Math.random() * avail2.length)];
      return;
    }
    var tx = t.wx, ty = enRestY(t);
    var dx = wdx(tx, e.wx), dy = ty - e.gy;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 10) {
      if (t.en.alive && !t.en.carrier) {
        t.en.alive   = false;
        t.en.carrier = e;
        e.state      = 'ascend';
        SND.grab();
      } else {
        e.state = 'seek';
      }
    } else {
      e.wx = wrapX(e.wx + (dx / dist) * spd);
      e.gy += (dy / dist) * spd;
      e.gy  = clamp(e.gy, CEIL + e.h / 2, GROUND - e.h / 2);
    }

  } else if (e.state === 'ascend') {
    e.gy -= spd * 0.9;
    if (e.gy < CEIL + e.h / 2 + 4) {
      if (e.target) { e.target.en.carrier = null; }
      e.state = 'pulsate';
      e.hp    = 3;
      e.gy    = CEIL + e.h / 2 + 6;
      SND.grab();
    }

  } else if (e.state === 'pulsate') {
    e.wx = wrapX(e.wx + (Math.random() - 0.47) * 5);
    e.gy = clamp(e.gy + (Math.random() - 0.47) * 4,
                 CEIL + e.h / 2, GROUND - e.h / 2 - 20);

  } else if (e.state === 'swarm') {
    var dx2 = wdx(player.wx, e.wx), dy2 = player.gy - e.gy;
    var dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2) + 0.001;
    var s = 1.8 + wave * 0.1;
    e.wx = wrapX(e.wx + (dx2 / dist2) * s);
    e.gy = clamp(e.gy + (dy2 / dist2) * s, CEIL + e.h / 2, GROUND - e.h / 2 - 4);
  }
}

function _updateDrone(e) {
  e.wx  = wrapX(e.wx + e.vx);
  e.gy += e.vy * e.vyDir;
  if (e.gy < CEIL + e.h / 2 + 5 || e.gy > GROUND - e.h / 2 - 30) e.vyDir *= -1;
  e.gy = clamp(e.gy, CEIL + e.h / 2, GROUND - e.h / 2);
}

function _updateTDU(e) {
  e.phase += 0.018;
  e.gy     = e.baseGY + Math.sin(e.phase) * 34;
  e.wx     = wrapX(e.wx + e.vx);
  if (Math.random() < 0.004) e.vx = (Math.random() - 0.5) * 1.4;
}

function _updateTracer(e) {
  if (e.chaseDelay > 0) {
    e.chaseDelay--;
  } else {
    var dx = wdx(player.wx, e.wx), dy = player.gy - e.gy;
    var dist = Math.sqrt(dx * dx + dy * dy) + 0.001;
    e.vx = e.vx * 0.80 + (dx / dist) * 3.5 * 0.20;
    e.vy = e.vy * 0.80 + (dy / dist) * 3.5 * 0.20;
    if (Math.random() < 0.025) {
      e.vx += (Math.random() - 0.5) * 2;
      e.vy += (Math.random() - 0.5) * 2;
    }
  }
  e.wx = wrapX(e.wx + e.vx);
  e.gy = clamp(e.gy + e.vy, CEIL + e.h / 2, GROUND - e.h / 2);
}

function spawnTracers(wx_, gy_) {
  for (var i = 0; i < 5; i++) {
    var ang = (i / 5) * Math.PI * 2;
    enemies.push({
      type: 'tracer',
      wx: wx_, gy: gy_,
      vx: Math.cos(ang) * 2.5,
      vy: Math.sin(ang) * 2.5,
      chaseDelay: 20 + i * 12,
      w: 9, h: 9,
      frame: 0, ftick: 0,
      hp: 1, pts: 150
    });
  }
  SND.tracers();
}

function releaseEnergizer(e) {
  if (e.state === 'ascend' && e.target) {
    var t = e.target;
    t.en.carrier = null;
    t.en.falling = true;
    t.en.fy      = e.gy - 16;
    t.en.fvy     = 0;
  }
}

// ── Falling energizers ────────────────────────────────────────────────────────
function updateFallingEnergizers() {
  var pts = 0;
  for (var i = 0; i < towers.length; i++) {
    var t  = towers[i];
    var en = t.en;
    if (!en.falling) continue;

    en.fvy = Math.min(en.fvy + 0.28, 5.5);
    en.fy  = Math.min(en.fy + en.fvy, enRestY(t));

    if (player.inv === 0 &&
        Math.abs(wdx(t.wx, player.wx)) < 24 &&
        Math.abs(en.fy - player.gy)    < 24) {
      en.alive = true; en.falling = false; en.fvy = 0;
      pts += 500;
      SND.catch_();
      spawnBurst(t.wx, en.fy, C_YELLOW, 12);
      continue;
    }

    if (en.fy >= enRestY(t)) {
      en.alive = true; en.falling = false; en.fy = 0; en.fvy = 0;
      pts += 250;
      SND.land();
      spawnBurst(t.wx, enRestY(t), C_GREEN, 7);
    }
  }
  return pts;
}

// ── Particles ─────────────────────────────────────────────────────────────────
var particles = [];

function resetParticles() { particles = []; }

function spawnBurst(wx_, gy_, color, n) {
  for (var i = 0; i < n; i++) {
    var ang = Math.random() * Math.PI * 2;
    var spd = 0.6 + Math.random() * 3.5;
    particles.push({
      wx: wx_, gy: gy_,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 10 + Math.floor(Math.random() * 22),
      maxLife: 32,
      color: color,
      size: 1.5 + Math.random() * 2.5
    });
  }
}

function updateParticles() {
  for (var i = particles.length - 1; i >= 0; i--) {
    var p = particles[i];
    p.wx = wrapX(p.wx + p.vx);
    p.gy += p.vy;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// ── Collision checks ──────────────────────────────────────────────────────────
function doBulletEnemyCollisions(onKill) {
  for (var bi = bullets.length - 1; bi >= 0; bi--) {
    var b = bullets[bi];
    var hit = false;
    for (var ei = enemies.length - 1; ei >= 0; ei--) {
      var e = enemies[ei];
      if (Math.abs(wdx(b.wx, e.wx)) < (e.w + b.w) / 2 &&
          Math.abs(b.gy - e.gy)     < (e.h + b.h) / 2) {
        hit = true;
        e.hp--;
        if (e.hp <= 0) {
          onKill(e, ei);
        } else {
          SND.hit();
          spawnBurst(e.wx, e.gy, C_ORANGE, 4);
        }
        break;
      }
    }
    if (hit) bullets.splice(bi, 1);
  }
}

function playerTouchingEnemy() {
  if (player.inv > 0) return false;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (Math.abs(wdx(e.wx, player.wx)) < (e.w + player.w) / 2 - 3 &&
        Math.abs(e.gy - player.gy)     < (e.h + player.h) / 2 - 2) {
      return true;
    }
  }
  return false;
}
