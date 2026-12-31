var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const DEFAULT_KEYS = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    fire: ['Space'], pulse: ['Enter', 'NumpadEnter'], jump: ['KeyH'],
    pause: ['KeyP', 'Escape'], mute: ['KeyM']
  };
  const HELD = ['left', 'right', 'up', 'down', 'fire'];

  const input = SS.input = {
    DEFAULT_KEYS,
    bindings: JSON.parse(JSON.stringify(DEFAULT_KEYS)),
    down: new Set(),
    presses: [],          // key codes and virtual button names since the last frame
    sources: [],          // extra pollers (touch, gamepad) returning {held, presses}
    capture: null,        // set while remapping a key

    actionFor(code) {
      return Object.keys(this.bindings).find(a => this.bindings[a].includes(code)) || null;
    },

    attach(target) {
      target.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const code = e.code || e.key;
        if (this.actionFor(code) || code.startsWith('Arrow') || code === 'Space' || code === 'F2') e.preventDefault();
        if (this.capture) {
          const done = this.capture; this.capture = null; done(code);
          return;
        }
        if (!e.repeat) this.presses.push(code);
        this.down.add(code);
      });
      target.addEventListener('keyup', e => this.down.delete(e.code || e.key));
      target.addEventListener('blur', () => this.down.clear());
    },

    // Returns the state for this frame and forgets one-off presses.
    read() {
      const state = { pressed: new Set(), codes: this.presses.slice() };
      for (const a of HELD) state[a] = this.bindings[a].some(c => this.down.has(c));
      for (const code of this.presses) {
        const a = this.actionFor(code);
        if (a) state.pressed.add(a);
      }
      this.presses.length = 0;
      for (const poll of this.sources) {
        const s = poll();
        for (const a of HELD) state[a] = state[a] || s.held.has(a);
        for (const a of s.presses) state.pressed.add(a);
      }
      return state;
    }
  };
})();
