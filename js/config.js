var SS = globalThis.SS || (globalThis.SS = {});

// Units are retro pixels (160 x 60 screen; pixels are twice as tall as wide). Speeds are per second.
SS.CONFIG = {
  view: { width: 240, height: 90, fieldTop: 18, fieldHeight: 72 },
  menu: { width: 160, height: 60 },
  world: {
    width: 1440,            // six screen widths
    stations: 8,
    stationHeights: [10, 18, 13, 21, 11, 16, 8, 19],
    terrainStep: 12,
    terrainMin: 3,
    terrainMax: 9,
    stars: 220
  },
  step: 1 / 60,
  player: {
    w: 9, h: 3,
    maxSpeedX: 120, accelX: 280, dragX: 90,
    maxSpeedY: 48, accelY: 240, dragY: 200,
    cameraBehind: 0.38,    // fraction of the screen behind the ship
    cameraEase: 4,
    lives: 4,
    invulnerable: 2.5,
    respawnDelay: 2
  },
  weapon: { interval: 0.16, speed: 280, range: 160, w: 6, h: 1 },
  pulse: { charges: 2, max: 4, radius: 100, duration: 0.45, cooldown: 0.6, bonusEvery: 10000 },
  jump: { cooldown: 5, vanish: 0.35, invulnerable: 1.2, samples: 40 },
  extraLifeEvery: 20000,
  enemies: {
    harvester: { w: 7, h: 4, hp: 1, speed: 22, points: 200 },
    skimmer:   { w: 9, h: 2, hp: 1, speed: 48, points: 300 },
    carrier:   { w: 13, h: 6, hp: 4, speed: 9, points: 800 },
    wasp:      { w: 5, h: 3, hp: 1, speed: 40, points: 100 },
    ravager:   { w: 7, h: 5, hp: 2, speed: 45, points: 400 },
    mine:      { w: 3, h: 3, hp: 1, speed: 3, points: 50 }
  },
  enemyShot: { speed: 60, life: 3, w: 2, h: 1 },
  // An energy bomb dropped from above `halfway` (a fraction of the playfield) implodes.
  reservoir: { w: 3, h: 3, gravity: 22, maxFall: 26, halfway: 0.5, shieldSeconds: 10 },
  scoring: { preventTheft: 100, intercept: 500, softLanding: 100, waveBase: 250, perReservoir: 100 },
  waves: {
    pause: 3.5,
    intro: 1.5,
    table: [
      { harvester: 6 },
      { harvester: 7, skimmer: 3 },
      { harvester: 7, skimmer: 3, carrier: 2 },
      { harvester: 8, skimmer: 4, carrier: 2, wasp: 6, mine: 10 }
    ],
    caps: { harvester: 14, skimmer: 9, carrier: 5, wasp: 14, mine: 24 },
    speedPerWave: 0.05, maxSpeedScale: 1.6,
    groupSize: 4, groupGap: 6,
    spawnClearance: 160,
    deepSpaceScale: 1.25
  },
  difficulty: {
    beginner: { label: 'BEGINNER', speed: 0.75, count: 0.7, fire: 0.5, aim: 0.5 },
    standard: { label: 'STANDARD', speed: 1, count: 1, fire: 1, aim: 0.75 },
    expert:   { label: 'EXPERT',   speed: 1.2, count: 1.3, fire: 1.5, aim: 1 }
  },
  highScores: 10
};
