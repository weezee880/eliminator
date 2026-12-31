// Loads the game's browser scripts into a fresh context, without a DOM.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const LOGIC = ['config', 'world', 'player', 'game', 'combat', 'enemies', 'waves', 'renderer', 'reservoirs', 'hud', 'storage'];

function load(store = {}) {
  const context = {
    console,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    }
  };
  vm.createContext(context);
  for (const name of LOGIC) {
    const file = path.join(__dirname, '..', 'js', name + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return context.SS;
}

// A run with no enemies arriving, so each test controls the scene.
function quietRun(SS, opts = {}) {
  const run = SS.createRun({ seed: 1, ...opts });
  run.enemies.length = 0;
  run.pending = [];
  run.phase = 'test';
  run.player.invuln = 0;
  return run;
}

function play(SS, run, seconds, input = {}) {
  const held = { left: false, right: false, up: false, down: false, fire: false, ...input };
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    SS.step(run, { ...held, pressed: new Set(i === 0 ? input.press || [] : []) }, 1 / 60);
  }
}

module.exports = { load, quietRun, play };
