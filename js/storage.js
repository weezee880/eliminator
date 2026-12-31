var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const SCORES = 'sectorSentinel.scores', SETTINGS = 'sectorSentinel.settings';

  // Storage can be unavailable (private browsing), so fall back to memory.
  const memory = {};
  function load(key, fallback) {
    try {
      const v = JSON.parse(globalThis.localStorage.getItem(key));
      return v ?? fallback;
    } catch (e) { return memory[key] ?? fallback; }
  }
  function save(key, value) {
    memory[key] = value;
    try { globalThis.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* kept in memory */ }
  }

  SS.storage = {
    defaults: {
      mode: 'retro', difficulty: 'standard', volume: 7, muted: false,
      reducedFlashing: false, scanlines: true, glow: true, scale: 100, touch: 'auto', bindings: null
    },
    settings() {
      const v = load(SETTINGS, {});
      return Object.assign({}, this.defaults, typeof v === 'object' ? v : {});
    },
    saveSettings: s => save(SETTINGS, s),

    scores() {
      const v = load(SCORES, []);
      return Array.isArray(v) ? v.filter(e => e && typeof e.score === 'number') : [];
    },
    qualifies(run) {
      if (run.practice || run.debug || run.score <= 0) return false;
      const list = this.scores();
      return list.length < SS.CONFIG.highScores || run.score > list[list.length - 1].score;
    },
    addScore(entry) {
      const list = this.scores();
      list.push(entry);
      list.sort((a, b) => b.score - a.score);
      save(SCORES, list.slice(0, SS.CONFIG.highScores));
    },
    best() { const l = this.scores(); return l.length ? l[0].score : 0; }
  };
})();
