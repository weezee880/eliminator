var SS = globalThis.SS || (globalThis.SS = {});

(function () {
  const C = SS.CONFIG, VW = C.view.width, TOP = C.view.fieldTop;
  const r = SS.renderer;

  // 3x5 pixel font: each glyph is five rows of three bits, written in octal.
  const FONT = {
    A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755',
    I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644',
    Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
    Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616',
    6: '34757', 7: '71222', 8: '75757', 9: '75716',
    '.': '00002', ',': '00024', ':': '02020', '-': '00700', '+': '02720', '/': '11244', '!': '22202',
    '?': '61202', '(': '12221', ')': '42224', '>': '42124', '<': '12421', '=': '07070', '%': '51245',
    '_': '00007'
  };

  // Font cells are square device pixels, so text stays small on either grid.
  const CELL = 4;
  r.text = function (str, x, y, colour = 'fg', scale = 1, slant = 0) {
    const size = CELL * scale;
    let left = Math.round(x * this.ux);
    const top = Math.round(y * this.uy);
    this.ctx.fillStyle = this.colour(colour);
    for (const ch of String(str).toUpperCase()) {
      const g = FONT[ch];
      if (g) {
        for (let row = 0; row < 5; row++) {
          const bits = +g[row];
          const lean = slant ? Math.round((4 - row) * slant * size) : 0;
          for (let col = 0; col < 3; col++) {
            if (bits & (4 >> col)) this.ctx.fillRect(left + col * size + lean, top + row * size, size, size);
          }
        }
      }
      left += 4 * size;
    }
  };
  r.textWidth = function (str, scale = 1) { return (String(str).length * 4 - 1) * scale * CELL / this.ux; };
  r.centre = function (str, y, colour, scale = 1, slant = 0) {
    this.text(str, (this.vw - this.textWidth(str, scale)) / 2, y, colour, scale, slant);
  };
  r.box = function (x, y, w, h) {
    this.rect(x, y, w, h, 'fg');
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(x * this.ux + 4, y * this.uy + 4, w * this.ux - 8, h * this.uy - 8);
  };
  r.blink = run => r.reducedFlashing || Math.floor(run * 3) % 2 === 0;

  const pad = n => String(n).padStart(6, '0');
  r.pad = pad;

  const DOTS = { harvester: [1, 1], skimmer: [2, 1], carrier: [3, 2], wasp: [1, 1], ravager: [1, 2], mine: [1, 1] };

  // The radar shows the whole circular world, centred on the current view.
  r.radarX = (run, x) => SS.wrap(x - run.camX - VW / 2 + C.world.width / 2) * VW / C.world.width;

  r.drawRadar = function (run) {
    const top = 9, bottom = TOP - 1;
    const ry = y => top + 1 + y / C.view.fieldHeight * (bottom - top - 2);
    this.rect(0, top, VW, 1, 'dim');
    this.rect(0, bottom, VW, 1, 'fg');

    const left = this.radarX(run, run.camX), right = this.radarX(run, run.camX + VW);
    for (const x of [left, right]) {
      this.rect(x, top, 1, 2, 'fg');
      this.rect(x, bottom - 1, 1, 1, 'fg');
    }
    if (!run.deepSpace) {
      for (const s of run.world.stations) this.rect(this.radarX(run, s.x), bottom - 2, 1, 2, 'structure');
    }
    for (const res of run.reservoirs) {
      if (res.state === 'lost' || res.state === 'destroyed') continue;
      const loose = res.state === 'captured' || res.state === 'falling' || res.state === 'carried';
      if (loose && !this.blink(run.time * 2)) continue;
      const y = loose ? ry(res.y) : bottom - 3;
      this.rect(this.radarX(run, res.x) - 1, y, 3, 1, 'reservoir');
    }
    for (const e of run.enemies) {
      const [w, h] = DOTS[e.type];
      this.rect(this.radarX(run, e.x), ry(e.y), w, h, e.type);
    }
    const p = run.player;
    if (p.dead <= 0 && p.hidden <= 0 && this.blink(run.time * 2)) {
      this.rect(this.radarX(run, p.x) - 1, ry(p.y), 3, 1, 'player');
      this.rect(this.radarX(run, p.x), ry(p.y) - 1, 1, 3, 'player');
    }
  };

  r.drawHud = function (run, info) {
    const p = run.player;
    this.text((info.players > 1 ? 'P' + info.player + ' ' : '') + pad(run.score), 1, 1);
    this.centre('HI ' + pad(Math.max(info.best, run.score)), 1);
    this.text('WAVE ' + run.wave, VW - this.textWidth('WAVE ' + run.wave) - 1, 1);
    this.text('SHIPS:' + (run.practice ? '-' : Math.max(0, run.lives)), 1, 5);
    this.text('PULSE:' + run.pulses, 36, 5);
    this.text('BOMBS:' + SS.reservoirs.surviving(run), 71, 5, 'reservoir');
    this.text(p.jumpWait > 0 ? 'JUMP ' + Math.ceil(p.jumpWait) : 'JUMP OK', 108, 5, p.jumpWait > 0 ? 'dim' : 'fg');
    if (p.shield > 0) {
      this.text('SHIELD', 160, 5, 'reservoir');
      this.rect(188, 5.5, 40 * p.shield / C.reservoir.shieldSeconds, 1.5, 'reservoir');
    }
    this.drawRadar(run);
    if (run.deepSpace && this.blink(run.time)) this.centre('DEEP SPACE', TOP + 1, 'carrier');
  };

  r.drawWaveEnd = function (run) {
    this.space(C.menu);
    const s = run.summary;
    this.box(28, 27, 104, 27);
    this.centre('WAVE ' + s.wave + ' COMPLETE', 30);
    this.centre(s.saved + ' BOMBS SAVED', 37, 'reservoir');
    this.centre('BONUS ' + s.bonus, 43);
    this.centre('NEXT: WAVE ' + (s.wave + 1), 49, 'dim');
  };
})();
