var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG;
  const VW = C.view.width, VH = C.view.height, TOP = C.view.fieldTop;
  const SX = 4, SY = 8;   // device pixels per retro pixel: a 640x480 (4:3) canvas

  const r = SS.renderer = {
    ctx: null,
    mode: 'retro',
    layers: [],           // extra playfield painters added by later modules

    init(canvas) {
      canvas.width = VW * SX;
      canvas.height = VH * SY;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
    },

    colour(name) {
      const retro = this.mode === 'retro';
      return retro ? (name === 'dim' ? '#1f7a3a' : '#4dff7a') : ({
        fg: '#d8f8ff', dim: '#3f6f7a', player: '#8fe8ff', structure: '#5fa86a', ground: '#8a6a45',
        reservoir: '#ffe35c', harvester: '#d884ff', skimmer: '#ffa24d', carrier: '#ff6464',
        wasp: '#ffd24d', ravager: '#ff4fa0', mine: '#c0c0c0', shot: '#ff7a5c'
      }[name] || '#d8f8ff');
    },

    // Rectangle in retro pixels, snapped to the pixel grid.
    rect(x, y, w, h, colour = 'fg') {
      this.ctx.fillStyle = this.colour(colour);
      this.ctx.fillRect(Math.round(x) * SX, Math.round(y) * SY, Math.round(w) * SX, Math.round(h) * SY);
    },

    // Sprite rows use '#' for lit pixels. `detail` draws at twice the resolution in enhanced mode.
    sprite(rows, cx, cy, colour, flip, detail) {
      const fine = this.mode === 'enhanced' && detail;
      const art = fine ? detail : rows;
      const scale = fine ? 2 : 1;
      const px = SX / scale, py = SY / scale;
      const left = Math.round(cx - rows[0].length / 2) * SX;
      const top = Math.round(cy - rows.length / 2) * SY;
      const width = art[0].length;
      for (let j = 0; j < art.length; j++) {
        for (let i = 0; i < width; i++) {
          const ch = art[j][flip ? width - 1 - i : i];
          if (ch === '.') continue;
          this.ctx.fillStyle = ch === 'o' ? '#ffffff' : ch === '+' ? this.colour('dim') : this.colour(colour);
          this.ctx.fillRect(left + i * px, top + j * py, px, py);
        }
      }
    },

    // World x to screen x.
    screenX(run, x) { return SS.dx(x, run.camX + VW / 2) + VW / 2; },

    clear() {
      this.ctx.fillStyle = this.mode === 'retro' ? '#000000' : '#05070f';
      this.ctx.fillRect(0, 0, VW * SX, VH * SY);
    },

    drawField(run) {
      for (const s of run.world.stars) {
        const x = this.screenX(run, s.x);
        if (x >= 0 && x < VW) this.rect(x, TOP + s.y, 1, 1, 'dim');
      }
      if (!run.deepSpace) {
        for (let x = 0; x < VW; x++) {
          const y = TOP + SS.groundY(run.world, run.camX + x);
          this.rect(x, y, 1, 1, 'ground');
          if (this.mode === 'enhanced') {
            this.ctx.fillStyle = '#2a2018';
            this.ctx.fillRect(x * SX, (Math.round(y) + 1) * SY, SX, (VH - y) * SY);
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
      this.rect(x - 3, top, 1, st.height, 'structure');
      this.rect(x + 2, top, 1, st.height, 'structure');
      this.rect(x - 3, top, 6, 1, 'structure');
      for (let j = 1; j < st.height; j++) {
        const k = j % 4;
        this.rect(x - 2 + k, top + j, 1, 1, 'structure');
        this.rect(x + 1 - k, top + j, 1, 1, 'structure');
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
