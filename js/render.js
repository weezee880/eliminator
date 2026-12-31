var CV = document.getElementById('gameCanvas');
var CX = CV.getContext('2d');

var camX = 0;   // world-x at left edge of screen

function toSX(worldX) {
  var d = wrapX(worldX) - wrapX(camX);
  if (d >  WW / 2) d -= WW;
  if (d < -WW / 2) d += WW;
  return d;
}
function toSY(gy) { return GT + gy; }

function fx(x, y, w, h, col) {
  CX.fillStyle = col;
  CX.fillRect(x, y, w, h);
}

// ── Main render dispatcher ─────────────────────────────────────────────────────
function renderFrame(gs, wave, score, hiScore, lives, disChrg, introTimer, flashTimer) {
  if (gs === 'title')    { renderTitle(); return; }
  if (gs === 'gameover') { renderGameOver(score, hiScore); return; }

  // Clear game area
  fx(0, GT, SW, GH, C_BLACK);
  fx(0,  0, SW, GT, '#000a00');

  renderStars();
  renderTerrain();
  renderTowers();
  renderFallingEnergizersGfx();
  renderBullets();
  renderEnemies();
  renderPlayerGfx(gs);
  renderParticlesGfx();

  if (flashTimer > 0) {
    CX.fillStyle = 'rgba(50,255,50,' + ((flashTimer / 36) * 0.38) + ')';
    CX.fillRect(0, GT, SW, GH);
  }

  renderRadar(score, hiScore, lives, disChrg, wave);

  if (gs === 'wave-intro') renderWaveIntro(wave, introTimer);
  if (gs === 'dead')       renderDeadScreen(lives);
}

// ── Starfield ─────────────────────────────────────────────────────────────────
function renderStars() {
  for (var i = 0; i < 80; i++) {
    var swx = (i * 137 + 29) % WW;
    var sgy = (i * 89  + 11) % (GROUND - 20) + 8;
    var sx  = toSX(swx);
    if (sx >= 0 && sx < SW) {
      CX.fillStyle = i % 6 === 0 ? '#2a4a2a' : '#183018';
      var sz = i % 7 === 0 ? 2 : 1;
      CX.fillRect(sx, GT + sgy, sz, sz);
    }
  }
}

// ── Terrain ───────────────────────────────────────────────────────────────────
function renderTerrain() {
  var start = Math.floor(camX / SEG_W) * SEG_W - SEG_W;
  for (var wx0 = start; wx0 <= camX + SW + SEG_W; wx0 += SEG_W) {
    var h  = terrainH(wx0);
    var sx = toSX(wrapX(wx0));
    fx(sx, GT + GROUND - h, SEG_W + 1, h, '#0d4d0d');
    fx(sx, GT + GROUND,     SEG_W + 1, 60, '#0b3d0b');
  }
  fx(0, GT + GROUND, SW, 2, C_GREEN);
}

// ── Towers & Energizers ───────────────────────────────────────────────────────
function renderTowers() {
  for (var i = 0; i < towers.length; i++) {
    var t   = towers[i];
    var sx  = toSX(t.wx);
    if (sx < -20 || sx > SW + 20) continue;

    var topY  = GT + towerTopY(t);
    var baseY = GT + GROUND;

    // Body
    fx(sx - 6, topY, 12, baseY - topY, '#0b3d0b');
    fx(sx - 6, topY, 2,  baseY - topY, C_GREEN);   // left edge
    fx(sx + 4, topY, 2,  baseY - topY, C_GREEN);   // right edge
    fx(sx - 6, topY, 12, 2,            C_GREEN);   // cap
    // Braces
    CX.fillStyle = '#1a5a1a';
    for (var y = topY + 14; y < baseY - 8; y += 18) {
      CX.fillRect(sx - 5, y, 10, 1);
    }
    // Energizer resting on tower
    if (t.en.alive) {
      drawEnergizer(sx, GT + enRestY(t));
    }
  }
}

function renderFallingEnergizersGfx() {
  for (var i = 0; i < towers.length; i++) {
    var t = towers[i];
    if (t.en.falling) {
      var sx = toSX(t.wx);
      if (sx > -12 && sx < SW + 12) {
        drawEnergizer(sx, GT + t.en.fy);
      }
    }
  }
}

function drawEnergizer(sx, sy) {
  // sy = screen-y of centre; capsule is 8×16 px
  fx(sx - 4, sy - 8, 8, 16, C_WHITE);
  fx(sx - 3, sy - 6, 6,  2, C_YELLOW);
  fx(sx - 3, sy - 1, 6,  2, C_YELLOW);
  fx(sx - 3, sy + 4, 6,  2, C_YELLOW);
}

// ── Bullets ───────────────────────────────────────────────────────────────────
function renderBullets() {
  CX.fillStyle = C_WHITE;
  for (var i = 0; i < bullets.length; i++) {
    var b  = bullets[i];
    var sx = toSX(b.wx) - b.w / 2;
    if (sx > -b.w && sx < SW) {
      CX.fillRect(sx, GT + b.gy - b.h / 2, b.w, b.h);
    }
  }
}

// ── Enemies ───────────────────────────────────────────────────────────────────
function renderEnemies() {
  for (var i = 0; i < enemies.length; i++) {
    var e  = enemies[i];
    var sx = toSX(e.wx);
    if (sx < -32 || sx > SW + 32) continue;
    var sy = GT + e.gy;

    if      (e.type === 'dis')    drawDisruptoid(sx, sy, e);
    else if (e.type === 'drone')  drawDrone(sx, sy, e);
    else if (e.type === 'tdu')    drawTDU(sx, sy, e);
    else if (e.type === 'tracer') drawTracer(sx, sy, e);

    // Energizer rides above ascending disruptoid
    if (e.type === 'dis' && e.state === 'ascend') {
      drawEnergizer(sx, sy - 20);
    }
  }
}

function drawDisruptoid(sx, sy, e) {
  var col = (e.state === 'pulsate') ? (e.frame ? C_YELLOW : C_RED) : C_GREEN;
  fx(sx - 10, sy - 6,  20, 12, col);   // body
  fx(sx -  7, sy - 10, 14,  4, col);   // top fin
  fx(sx - 16, sy -  3,  6,  6, col);   // left wing
  fx(sx + 10, sy -  3,  6,  6, col);   // right wing
  fx(sx -  4, sy -  3,  8,  6, C_BLACK);
  fx(sx -  2, sy -  1,  4,  2, e.state === 'pulsate' ? C_RED : '#006600');
}

function drawDrone(sx, sy, e) {
  var oy = e.frame ? 1 : -1;
  fx(sx -  9, sy - 5 + oy, 18,  8, C_LTGRN);
  fx(sx -  6, sy - 8 + oy, 12,  4, C_LTGRN);
  fx(sx - 14, sy - 3 + oy,  5,  4, C_GREEN);
  fx(sx +  9, sy - 3 + oy,  5,  4, C_GREEN);
  fx(sx -  3, sy - 2 + oy,  6,  4, C_BLACK);
}

function drawTDU(sx, sy, e) {
  var col = e.hp > 1 ? C_ORANGE : C_RED;
  fx(sx - 12, sy -  9, 24, 18, col);
  fx(sx -  8, sy - 14, 16,  5, col);
  fx(sx -  5, sy +  9,  4,  5, col);
  fx(sx +  1, sy +  9,  4,  5, col);
  fx(sx -  8, sy -  5,  7,  8, C_BLACK);
  fx(sx +  1, sy -  5,  7,  8, C_BLACK);
  fx(sx -  5, sy -  3,  3,  4, e.frame ? '#ff6600' : '#aa3300');
  fx(sx +  2, sy -  3,  3,  4, e.frame ? '#ff6600' : '#aa3300');
}

function drawTracer(sx, sy, e) {
  fx(sx - 5, sy - 5, 10, 10, C_RED);
  if (e.frame) fx(sx - 3, sy - 3, 6, 6, C_YELLOW);
  else         fx(sx - 2, sy - 2, 4, 4, C_ORANGE);
}

// ── Player ────────────────────────────────────────────────────────────────────
function renderPlayerGfx(gs) {
  if (gs !== 'playing') return;
  if (player.inv > 0 && Math.floor(player.inv / 5) % 2 === 0) return;

  var sx = Math.round(SW / 2);
  var sy = Math.round(GT + player.gy);
  var f  = player.facing;
  var th = KEYS['ArrowLeft'] || KEYS['ArrowRight'];

  fx(sx - 14*f, sy - 5,  10, 10, C_GREEN);   // rear hull
  fx(sx -  4*f, sy - 5,  14, 10, C_GREEN);   // main body
  fx(sx + 10*f, sy - 2,   6,  4, C_GREEN);   // nose
  fx(sx +  1*f, sy - 3,   7,  6, C_DKGRN);  // cockpit surround
  fx(sx +  2*f, sy - 2,   5,  4, '#001a00'); // cockpit glass
  if (th) {
    fx(sx - 17*f, sy - 2, 4, 5, C_YELLOW);
    if (Math.random() < 0.5) fx(sx - 20*f, sy - 1, 3, 3, C_ORANGE);
  }
}

// ── Particles ─────────────────────────────────────────────────────────────────
function renderParticlesGfx() {
  for (var i = 0; i < particles.length; i++) {
    var p  = particles[i];
    var sx = toSX(p.wx);
    if (sx < -8 || sx > SW + 8) continue;
    CX.globalAlpha = p.life / p.maxLife;
    CX.fillStyle   = p.color;
    var s = p.size;
    CX.fillRect(sx - s / 2, GT + p.gy - s / 2, s, s);
  }
  CX.globalAlpha = 1;
}

// ── Radar / HUD ───────────────────────────────────────────────────────────────
function renderRadar(score, hiScore, lives, disChrg, wave) {
  fx(0, 0, SW, GT, '#000a00');

  var scale = SW / WW;

  // Ground strip
  fx(0, GT - 8, SW, 6, '#0b3d0b');
  fx(0, GT - 8, SW, 1, C_GREEN);

  // Towers
  for (var i = 0; i < towers.length; i++) {
    var t  = towers[i];
    var rx = Math.round(wrapX(t.wx) * scale);
    fx(rx, GT - 16, 1, 8, '#1a5a1a');
    if (t.en.alive || t.en.falling || t.en.carrier) {
      fx(rx - 1, GT - 19, 3, 3, C_WHITE);
    }
  }

  // Enemies
  for (var j = 0; j < enemies.length; j++) {
    var e  = enemies[j];
    var rx2 = Math.round(wrapX(e.wx) * scale);
    var ry  = Math.round(4 + (e.gy / GROUND) * (GT - 14));
    var col = e.type === 'tracer' ? C_RED :
              e.type === 'tdu'    ? C_ORANGE :
              e.type === 'drone'  ? C_LTGRN : C_GREEN;
    fx(rx2 - 1, ry - 1, 3, 3, col);
  }

  // Player dot
  var prx = Math.round(wrapX(player.wx) * scale);
  fx(prx - 2, GT / 2 - 2, 5, 5, C_WHITE);

  // View window indicator
  CX.strokeStyle = '#1a4a1a';
  CX.lineWidth   = 1;
  CX.strokeRect(Math.round(wrapX(camX) * scale), 2,
                Math.round(SW * scale), GT - 4);

  // Text
  CX.font = '11px "Courier New", monospace';
  CX.fillStyle = C_GREEN;
  CX.textAlign = 'left';
  CX.fillText('SCORE ' + pad6(score), 6, 13);
  CX.textAlign = 'center';
  CX.fillText('HI ' + pad6(hiScore), SW / 2, 13);
  CX.textAlign = 'right';
  CX.fillText('WAVE ' + wave + '  ♥' + lives + '  D:' + disChrg, SW - 6, 13);

  var enRem = 0;
  for (var k = 0; k < towers.length; k++) {
    var en = towers[k].en;
    if (en.alive || en.falling || en.carrier) enRem++;
  }
  CX.fillStyle   = enRem <= 3 ? C_RED : enRem <= 6 ? C_YELLOW : C_GREEN;
  CX.textAlign   = 'left';
  CX.fillText('ENERGIZERS: ' + enRem + '/10', 6, 26);
}

function pad6(n) { return String(n).padStart(6, '0'); }

// ── Overlays ──────────────────────────────────────────────────────────────────
function renderWaveIntro(wave, introTimer) {
  CX.fillStyle = 'rgba(0,0,0,0.55)';
  CX.fillRect(70, GT + 82, SW - 140, 126);
  CX.strokeStyle = C_GREEN;
  CX.lineWidth   = 1;
  CX.strokeRect(70, GT + 82, SW - 140, 126);

  CX.fillStyle = C_GREEN;
  CX.font      = 'bold 26px "Courier New", monospace';
  CX.textAlign = 'center';
  CX.fillText('WAVE  ' + wave, SW / 2, GT + 130);

  CX.font      = '11px "Courier New", monospace';
  CX.fillStyle = C_WHITE;
  CX.fillText('PROTECT YOUR ENERGIZERS!', SW / 2, GT + 154);

  if (introTimer < 80 || Math.floor(Date.now() / 450) % 2 === 0) {
    CX.fillStyle = C_DKGRN;
    CX.fillText('PRESS ENTER TO LAUNCH', SW / 2, GT + 178);
  }
}

function renderDeadScreen(lives) {
  CX.fillStyle = 'rgba(0,0,0,0.5)';
  CX.fillRect(0, GT, SW, GH);
  CX.fillStyle = C_RED;
  CX.font      = 'bold 22px "Courier New", monospace';
  CX.textAlign = 'center';
  CX.fillText('SHIP DESTROYED', SW / 2, GT + GH / 2 - 14);
  CX.fillStyle = C_GREEN;
  CX.font      = '13px "Courier New", monospace';
  CX.fillText(lives + ' SHIP' + (lives !== 1 ? 'S' : '') + ' REMAINING', SW / 2, GT + GH / 2 + 16);
}

function renderTitle() {
  fx(0, 0, SW, SH, C_BLACK);
  for (var i = 0; i < 100; i++) {
    CX.fillStyle = '#1a341a';
    CX.fillRect((i * 139) % SW, (i * 97) % SH, 1 + (i % 4 === 0 ? 1 : 0), 1);
  }

  CX.fillStyle = C_GREEN;
  CX.font      = 'bold 36px "Courier New", monospace';
  CX.textAlign = 'center';
  CX.fillText('THE ELIMINATOR', SW / 2, 82);

  CX.fillStyle = C_WHITE;
  CX.font      = '11px "Courier New", monospace';
  CX.fillText('ADVENTURE INTERNATIONAL  ·  TRS-80  ·  1981', SW / 2, 104);

  var rows = [
    [C_GREEN,  ' DISRUPTOID    150 PTS', 'STEALS ENERGIZERS — SHOOT BEFORE IT REACHES TOP'],
    [C_LTGRN,  ' DRONE         250 PTS', 'ZIGZAGS DIAGONALLY — APPEARS FROM WAVE 2'],
    [C_ORANGE, ' TDU          1000 PTS', 'RELEASES 5 TRACERS WHEN DESTROYED — WAVE 3+'],
    [C_RED,    ' TRACER        150 PTS', 'SEMI-INTELLIGENT PURSUIT']
  ];
  for (var r = 0; r < rows.length; r++) {
    CX.fillStyle = rows[r][0];
    CX.font      = 'bold 12px "Courier New", monospace';
    CX.textAlign = 'left';
    CX.fillText(rows[r][1], SW / 2 - 210, 156 + r * 30);
    CX.fillStyle = '#556655';
    CX.font      = '10px "Courier New", monospace';
    CX.fillText(rows[r][2], SW / 2 - 210, 169 + r * 30);
  }

  var tips = [
    'ENERGIZER LANDS BACK: 250 PTS    YOU CATCH IT: 500 PTS',
    'DISRUPTOR CHARGE  [D] : DESTROYS ALL NEARBY ENEMIES',
    'RECHARGE  [D]  BY FLYING THROUGH ENERGIZERS ON TOWERS',
    'HYPERSPACE  [H] : RANDOM TELEPORT'
  ];
  CX.fillStyle = C_WHITE;
  CX.font      = '11px "Courier New", monospace';
  CX.textAlign = 'center';
  for (var t = 0; t < tips.length; t++) {
    CX.fillText(tips[t], SW / 2, 278 + t * 18);
  }

  var blink = Math.floor(Date.now() / 500) % 2;
  CX.fillStyle = blink ? C_GREEN : C_BLACK;
  CX.font      = 'bold 15px "Courier New", monospace';
  CX.fillText('PRESS  ENTER  TO  START', SW / 2, 360);
}

function renderGameOver(score, hiScore) {
  fx(0, 0, SW, SH, C_BLACK);
  CX.fillStyle = C_GREEN;
  CX.font      = 'bold 34px "Courier New", monospace';
  CX.textAlign = 'center';
  CX.fillText('GAME  OVER', SW / 2, SH / 2 - 28);
  CX.font      = '14px "Courier New", monospace';
  CX.fillText('SCORE : ' + pad6(score), SW / 2, SH / 2 + 12);
  CX.fillStyle = C_WHITE;
  CX.font      = '12px "Courier New", monospace';
  CX.fillText('HI-SCORE : ' + pad6(hiScore), SW / 2, SH / 2 + 36);
  var blink    = Math.floor(Date.now() / 500) % 2;
  CX.fillStyle = blink ? C_GREEN : C_BLACK;
  CX.font      = '13px "Courier New", monospace';
  CX.fillText('PRESS ENTER TO PLAY AGAIN', SW / 2, SH / 2 + 68);
}
