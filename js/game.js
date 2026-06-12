// ── Game state ────────────────────────────────────────────────────────────────
var gs         = 'title';
var score      = 0;
var hiScore    = 0;
var lives      = 3;
var wave       = 1;
var disChrg    = 3;
var MAX_DISCHRG = 5;    // cap for disruptor charges
var introTimer = 0;
var deadTimer  = 0;
var flashTimer = 0;
var allEnLost  = false;
var got50k     = false;

function startGame() {
  score = 0; lives = 3; wave = 1; disChrg = 3;
  flashTimer = 0; allEnLost = false; got50k = false;
  clearJust();

  genWorld();
  createPlayer();
  resetBullets();
  resetEnemies();
  resetParticles();
  camX = wrapX(player.wx - SW / 2);

  enterWaveIntro();
}

function enterWaveIntro() {
  gs         = 'wave-intro';
  introTimer = 150;
  allEnLost  = false;
  restoreEnergizers();
  resetBullets();
  resetEnemies();
  resetParticles();
}

// ── Main update ───────────────────────────────────────────────────────────────
function update() {
  if (gs === 'title' || gs === 'gameover') {
    if (popKey('Enter')) startGame();
    return;
  }

  if (gs === 'wave-intro') {
    introTimer--;
    if (introTimer <= 0 || popKey('Enter')) {
      spawnWave(wave);
      gs = 'playing';
    }
    return;
  }

  if (gs === 'dead') {
    deadTimer--;
    updateParticles();
    if (deadTimer <= 0) {
      if (lives > 0) {
        createPlayer();
        camX = wrapX(player.wx - SW / 2);
        gs   = 'playing';
      } else {
        gs = 'gameover';
      }
    }
    return;
  }

  // ── PLAYING ──────────────────────────────────────────────────────────────────
  flashTimer = Math.max(0, flashTimer - 1);

  updatePlayer();
  camX = wrapX(player.wx - SW / 2);

  updateBullets();

  // Abilities (single-press)
  if (popKey('d') || popKey('D')) {
    if (disChrg > 0) { disChrg--; fireDisruptor(); }
  }
  if (popKey('h') || popKey('H')) { fireHyperspace(); }

  // Collect energizers directly from towers — restores disruptor charge
  var pickup = collectTowerEnergizers();
  if (pickup.pts > 0) {
    addScore(pickup.pts);
    disChrg = Math.min(disChrg + pickup.recharged, MAX_DISCHRG);
  }

  // Bullet vs enemy
  doBulletEnemyCollisions(function(e, ei) {
    SND.hit();
    spawnBurst(e.wx, e.gy, e.type === 'tracer' ? C_RED : C_GREEN, 14);
    if (e.type === 'tdu') spawnTracers(e.wx, e.gy);
    if (e.type === 'dis') releaseEnergizer(e);
    enemies.splice(ei, 1);
    addScore(e.pts);
  });

  updateEnemies(wave);

  var enPts = updateFallingEnergizers();
  if (enPts > 0) addScore(enPts);

  // All energizers lost?
  if (!allEnLost) {
    var any = false;
    for (var i = 0; i < towers.length; i++) {
      var en = towers[i].en;
      if (en.alive || en.falling || en.carrier) { any = true; break; }
    }
    if (!any) {
      allEnLost = true;
      for (var j = 0; j < enemies.length; j++) {
        if (enemies[j].type === 'dis') enemies[j].state = 'swarm';
      }
      SND.grab();
    }
  }

  if (playerTouchingEnemy()) {
    SND.die();
    spawnBurst(player.wx, player.gy, C_YELLOW, 24);
    lives--;
    gs        = 'dead';
    deadTimer = 120;
    return;
  }

  updateParticles();

  if (!got50k && score >= 50000) {
    got50k = true;
    lives++;
    SND.wave();
  }

  if (enemies.length === 0) {
    wave++;
    SND.wave();
    enterWaveIntro();
  }
}

// ── Disruptor charge ──────────────────────────────────────────────────────────
function fireDisruptor() {
  flashTimer = 36;
  SND.disrupt();
  var RANGE = 340;
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    if (Math.abs(wdx(e.wx, player.wx)) < RANGE &&
        Math.abs(e.gy - player.gy)     < RANGE) {
      if (e.type === 'dis') releaseEnergizer(e);
      spawnBurst(e.wx, e.gy, C_YELLOW, 18);
      addScore(e.pts);
      enemies.splice(i, 1);
    }
  }
}

// ── Hyperspace ────────────────────────────────────────────────────────────────
function fireHyperspace() {
  player.wx  = Math.floor(Math.random() * WW);
  player.gy  = 80 + Math.random() * (GROUND - 200);
  player.vx  = player.facing * MIN_SPEED;  // maintain direction after jump
  player.vy  = 0;
  player.inv = 60;
  camX       = wrapX(player.wx - SW / 2);
  SND.hyper();
  spawnBurst(player.wx, player.gy, C_CYAN, 20);
}

function addScore(pts) {
  score += pts;
  if (score > hiScore) hiScore = score;
}

// ── Main loop ─────────────────────────────────────────────────────────────────
function loop() {
  update();
  renderFrame(gs, wave, score, hiScore, lives, disChrg, introTimer, flashTimer);
  requestAnimationFrame(loop);
}

loop();
