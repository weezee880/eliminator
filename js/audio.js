var SS = globalThis.SS || (globalThis.SS = {});

// Original sounds synthesised from oscillators and noise.
(function () {
  const app = SS.app;
  let ctx = null, master = null, noiseBuffer = null;

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      volume();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function volume() {
    if (master) master.gain.value = app.settings.muted ? 0 : app.settings.volume / 10;
  }

  function envelope(source, level, start, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(g);
    g.connect(master);
    source.start(start);
    source.stop(start + length);
  }
  function tone(from, to, length, level = 0.12, type = 'square', delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    envelope(o, level, t, length);
  }
  function noise(length, level, cutoff) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    f.connect(master);
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    s.connect(g);
    g.connect(f);
    s.start(t);
    s.stop(t + length);
  }
  const run = (notes, gap, level, type) => notes.forEach((n, i) => tone(n, n, gap * 1.4, level, type, i * gap));

  const SOUNDS = {
    fire: () => tone(1400, 260, 0.09, 0.07),
    hit: () => tone(300, 180, 0.05, 0.1),
    enemyDown: () => { noise(0.22, 0.3, 2600); tone(420, 60, 0.18, 0.08, 'sawtooth'); },
    playerDown: () => { noise(0.9, 0.45, 900); tone(330, 35, 0.9, 0.18, 'sawtooth'); },
    enemyFire: () => tone(190, 520, 0.08, 0.05, 'triangle'),
    capture: () => run([520, 390, 260], 0.08, 0.12),
    reservoirLost: () => run([220, 165, 110, 82], 0.12, 0.14, 'sawtooth'),
    recover: () => run([523, 784, 1047], 0.06, 0.1),
    recharge: () => run([392, 587, 880], 0.05, 0.08, 'triangle'),
    bonus: () => run([659, 880, 659, 880, 1319], 0.06, 0.08),
    pulse: () => { tone(60, 900, 0.3, 0.2, 'sawtooth'); noise(0.45, 0.3, 5000); },
    jump: () => { tone(200, 2400, 0.18, 0.1, 'triangle'); tone(2400, 200, 0.18, 0.1, 'triangle', 0.2); },
    shieldDown: () => run([700, 500, 300], 0.07, 0.1),
    deploy: () => tone(130, 90, 0.2, 0.1),
    waveEnd: () => run([330, 415, 494, 659, 831], 0.1, 0.1),
    deepSpace: () => run([98, 147, 98, 147, 98], 0.18, 0.15, 'sawtooth'),
    menu: () => tone(660, 660, 0.04, 0.07)
  };

  app.eventHandlers.push(e => {
    if (ctx && ctx.state === 'running' && SOUNDS[e.type]) SOUNDS[e.type]();
  });
  app.settingsHandlers.push(volume);
  for (const type of ['keydown', 'pointerdown', 'touchend']) window.addEventListener(type, unlock);
})();
