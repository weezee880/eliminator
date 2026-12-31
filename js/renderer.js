var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG;
  const VW = C.view.width, VH = C.view.height, TOP = C.view.fieldTop;
  const CANVAS_W = 960, CANVAS_H = 720;   // 4:3

  const r = SS.renderer = {
    ctx: null,
    mode: 'retro',
    layers: [],           // extra playfield painters added by later modules

    init(canvas) {
      canvas.width = CANVAS_W;
      canvas.height = CANVAS_H;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
    },

    // Chooses the coordinate grid: the playfield's, or the coarser one menus are laid out on.
    space(size) {
      this.vw = size.width;
      this.ux = CANVAS_W / size.width;
      this.uy = CANVAS_H / size.height;
    },

    colour(name) {
      const retro = this.mode === 'retro';
      return retro ? (name === 'dim' ? '#1f7a3a' : '#4dff7a') : ({
        fg: '#d8f8ff', dim: '#3f6f7a', player: '#8fe8ff', structure: '#5fa86a', ground: '#8a6a45',
        reservoir: '#ffe35c', harvester: '#d884ff', skimmer: '#ffa24d', carrier: '#ff6464',
        wasp: '#ffd24d', ravager: '#ff4fa0', mine: '#c0c0c0', shot: '#ff7a5c'
      }[name] || '#d8f8ff');
    },

    // Rectangle in grid units, snapped to half units.
    rect(x, y, w, h, colour = 'fg') {
      const px = this.ux / 2, py = this.uy / 2;
      this.ctx.fillStyle = this.colour(colour);
      this.ctx.fillRect(Math.round(x * 2) * px, Math.round(y * 2) * py, Math.round(w * 2) * px, Math.round(h * 2) * py);
    },

    // `rows` matches the collision box; `detail` is the same shape at twice the resolution.
    sprite(rows, cx, cy, colour, flip, detail) {
      const art = detail || rows;
      const scale = detail ? 2 : 1;
      const px = this.ux / scale, py = this.uy / scale;
      const left = Math.round((cx - rows[0].length / 2) * 2) * this.ux / 2;
      const top = Math.round((cy - rows.length / 2) * 2) * this.uy / 2;
      const width = art[0].length;
      for (let j = 0; j < art.length; j++) {
        for (let i = 0; i < width; i++) {
          const ch = art[j][flip ? width - 1 - i : i];
          if (ch === '.') continue;
          this.ctx.fillStyle = this.colour(ch === 'o' ? 'fg' : ch === '+' ? 'dim' : colour);
          this.ctx.fillRect(left + i * px, top + j * py, px, py);
        }
      }
    },

    // World x to screen x.
    screenX(run, x) { return SS.dx(x, run.camX + VW / 2) + VW / 2; },

    clear() {
      this.ctx.fillStyle = this.mode === 'retro' ? '#000000' : '#05070f';
      this.ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    },

    drawField(run) {
      this.space(C.view);
      for (const s of run.world.stars) {
        const x = this.screenX(run, s.x);
        if (x >= 0 && x < VW) this.rect(x, TOP + s.y, 0.5, 0.5, 'dim');
      }
      if (!run.deepSpace) {
        for (let x = 0; x < VW; x += 0.5) {
          const y = TOP + SS.groundY(run.world, run.camX + x);
          this.rect(x, y, 0.5, 0.5, 'ground');
          if (this.mode === 'enhanced') {
            this.ctx.fillStyle = '#2a2018';
            this.ctx.fillRect(x * this.ux, (y + 0.5) * this.uy, this.ux / 2, (VH - y) * this.uy);
          }
        }
        for (const st of run.world.stations) this.drawStation(run, st);
      }
      for (const layer of this.layers) layer(run);
      this.drawPlayer(run);
    },

    drawStation(run, st) {
      const x = this.screenX(run, st.x);
      if (x < -8 || x > VW + 8) return;
      const base = TOP + SS.groundY(run.world, st.x);
      const top = base - st.height;
      // Lattice tower: two legs, cross bracing and a cradle for the reservoir.
      this.rect(x - 3, top, 0.5, st.height, 'structure');
      this.rect(x + 2.5, top, 0.5, st.height, 'structure');
      this.rect(x - 3, top, 6, 0.5, 'structure');
      for (let j = 0.5; j < st.height; j += 0.5) {
        const k = (j % 3) * 2;           // zig-zag bracing
        const across = k < 3 ? k : 6 - k;
        this.rect(x - 2.5 + across * 1.6, top + j, 0.5, 0.5, 'structure');
        this.rect(x + 2 - across * 1.6, top + j, 0.5, 0.5, 'structure');
      }
    },

    drawPlayer(run) {
      const p = run.player;
      if (p.dead > 0 || p.hidden > 0) return;
      if (p.invuln > 0 && !this.reducedFlashing && Math.floor(run.time * 12) % 2) return;
      const x = this.screenX(run, p.x), y = TOP + p.y;
      this.sprite(
        ['##.......', '#######..', '.########'], x, y, 'player', p.facing < 0,
        ['##................', '###...............', '######oo..........', '#########oo.......',
         '++###############.', '..################']);
      if (p.thrust && Math.floor(run.time * 30) % 2) {
        this.rect(x - p.facing * 6 - 1, y, 2, 1, 'reservoir');
      }
    },

    draw(run) {
      this.clear();
      this.drawField(run);
    }
  };
})();
