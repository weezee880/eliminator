var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG;
  const W = C.world.width;

  SS.wrap = x => ((x % W) + W) % W;
  // Signed shortest horizontal distance from b to a.
  SS.dx = (a, b) => {
    const d = SS.wrap(a - b);
    return d > W / 2 ? d - W : d;
  };
  SS.clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  SS.overlap = (a, b) =>
    Math.abs(SS.dx(a.x, b.x)) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

  SS.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  SS.createWorld = function (rand) {
    const { terrainStep: step, terrainMin: lo, terrainMax: hi } = C.world;
    const n = Math.ceil(W / step);
    const heights = [];
    for (let i = 0; i < n; i++) heights.push(lo + rand() * (hi - lo));

    const spacing = W / C.world.stations;
    const stations = [];
    for (let i = 0; i < C.world.stations; i++) {
      stations.push({
        id: i,
        x: (i + 0.5) * spacing,
        height: C.world.stationHeights[i % C.world.stationHeights.length]
      });
    }
    const stars = [];
    for (let i = 0; i < C.world.stars; i++) {
      stars.push({ x: rand() * W, y: rand() * (C.view.fieldHeight - 8) });
    }
    return { heights, stations, stars };
  };

  // Height of the ground above the bottom of the playfield.
  SS.groundHeight = function (world, x) {
    const h = world.heights, step = C.world.terrainStep;
    const p = SS.wrap(x) / step;
    const i = Math.floor(p) % h.length;
    const f = p - Math.floor(p);
    return h[i] + (h[(i + 1) % h.length] - h[i]) * f;
  };

  SS.groundY = (world, x) => C.view.fieldHeight - SS.groundHeight(world, x);

  SS.stationTopY = (world, st) => SS.groundY(world, st.x) - st.height;
})();
