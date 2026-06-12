var terrain = [];
var towers   = [];

function genWorld() {
  // Terrain — cosmetic bumps painted below the ground line
  terrain = [];
  var h = 20;
  var n = Math.ceil(WW / SEG_W) + 2;
  for (var i = 0; i < n; i++) {
    h = Math.max(10, Math.min(38, h + (Math.random() - 0.5) * 14));
    terrain.push(Math.round(h));
  }

  // Towers — evenly spaced across the world
  towers = [];
  for (var j = 0; j < N_TOWERS; j++) {
    towers.push({
      wx:     Math.round((j + 0.5) * (WW / N_TOWERS)),
      height: 50 + Math.floor(Math.random() * 60),
      en: {
        alive:   true,
        falling: false,
        fy:      0,      // centre-y when falling (game-area coords)
        fvy:     0,
        carrier: null    // ref to enemy when carried
      }
    });
  }
}

function restoreEnergizers() {
  for (var i = 0; i < towers.length; i++) {
    var t = towers[i];
    t.en.alive   = true;
    t.en.falling = false;
    t.en.carrier = null;
    t.en.fy      = 0;
    t.en.fvy     = 0;
  }
}

function terrainH(worldX) {
  var seg = Math.floor(wrapX(worldX) / SEG_W) % terrain.length;
  return terrain[seg] || 20;
}

// Top of tower in game-area coords (lower number = higher up the screen)
function towerTopY(t) {
  return GROUND - t.height;
}

// Centre-y of energizer when resting on tower
function enRestY(t) {
  return towerTopY(t) - 8;   // 8 px above tower top
}
