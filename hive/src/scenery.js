// Everything on the ground that is not the swarm itself: what is buried, what sleeps under the egg,
// a rival at the border, a giant on its way across, guests, special chambers, weather and nightfall.
// The page fills in `field.extra`; nothing here decides anything.

const mixHex = (a, b, k) => k <= 0 ? a : '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
// the same ground after dark, still light enough to read black on
const NIGHT_GROUNDS = ['#c99115', '#cb6619', '#dd4e38', '#d15283', '#976bcd', '#5579e0', '#2c87b5', '#319082', '#599743', '#97a531'];
const NIGHT_WILDS = ['#b18120', '#ab5d23', '#c24734', '#bd4575', '#885cbd', '#496bcf', '#30789c', '#237e6f', '#4d823a', '#85922a'];
const hash = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

Object.assign(BUGS, {
  mantis: { body: [[-0.28, 0.27, 0.1], [0.14, 0.2, 0.055], [0.38, 0.06, 0.12]], art: (p) => { p.legs([[-0.06, 0.05, 142, 0.42], [0.02, 0.05, 104, 0.36]], { w: 0.045 }); p.both(() => p.wing(0.02, 0.03, 0.56, 0.08, 170, 0.02)); p.feelers(0.42, 0.03, 0.26); p.both(s => { const g = Math.sin(p.walk + s) * 0.02; p.limb([0.24, 0.04, 0.05], [0.34, 0.2, 0.07], [0.52, 0.24 + g, 0.055]); p.whip(0.52, 0.24 + g, 0.42, 0.12, 0.34, 0.12 + g, 0.05, 0.008, 6); if (p.fine(30)) for (let i = 0; i < 4; i++) p.thorn(0.37 + i * 0.04, 0.2 + i * 0.01 + g, -1.4, 0.035, 0.018); }); p.drop(-0.28, 0.27, 0.1, 1.15); p.egg(0.14, 0, 0.2, 0.055); p.poly(0.33, 0.12, 0.33, -0.12, 0.47, 0); p.plates(-0.28, 0.25, 0.09, 4, 0.018); }, eyes: [[0.36, 0.1, 0.036]] },
  dragonfly: { body: [[-0.3, 0.34, 0.045], [0.14, 0.13, 0.1], [0.3, 0.07, 0.1]], art: (p) => { p.both(() => { p.wing(0.16, 0.06, 0.62, 0.085, 98, 0.07); p.wing(0.08, 0.06, 0.6, 0.1, 118, 0.07); }); p.limb([-0.66, 0, 0.07], [-0.5, 0, 0.055], [-0.1, 0, 0.085], [0.05, 0, 0.12]); p.egg(0.14, 0, 0.13, 0.1); p.egg(0.3, 0, 0.07, 0.1); p.pale(); for (let i = 0; i < 7; i++) p.line(0.016, -0.6 + i * 0.085, -0.022, -0.6 + i * 0.085, 0.022); if (p.fine(36)) p.both(() => p.bow(0.012, 0.06, 0.05, 0.14, 0.075, 0.22, 0.04)); p.ink(); }, eyes: [[0.32, 0.062, 0.05]] },
  snail: { body: [[-0.12, 0.3, 0.27], [0.28, 0.2, 0.1]], art: (p) => { const { x } = p, k = Math.sin(p.walk) * 0.02; p.limb([-0.5, 0, 0.02], [-0.2, 0, 0.16], [0.2, 0, 0.18], [0.42 + k, 0, 0.13]); p.both(() => { p.limb([0.44 + k, 0.04, 0.03], [0.62 + k, 0.12, 0.02]); p.egg(0.63 + k, 0.125, 0.026); p.limb([0.46 + k, 0.02, 0.02], [0.54 + k, 0.05, 0.012]); }); p.egg(-0.12, 0, 0.3, 0.27); p.pale(); x.lineWidth = p.w(0.036); x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 14.4, r = 0.006 + 0.0165 * a; x.lineTo(-0.1 + Math.cos(a) * r * 1.08, Math.sin(a) * r); } x.stroke(); if (p.fine(40)) for (let i = 0; i < 9; i++) p.egg(0.2 + i * 0.022, (i % 3 - 1) * 0.045, 0.008); p.ink(); }, eyes: [] },
  stick: { body: [[-0.05, 0.5, 0.035], [0.42, 0.09, 0.045]], art: (p) => { p.legs([[-0.26, 0.02, 128, 0.46], [0.08, 0.02, 100, 0.42], [0.36, 0.02, 40, 0.46]], { w: 0.032, bend: 0.5 }); p.feelers(0.5, 0.02, 0.32, { wide: 0.2 }); p.limb([-0.58, 0, 0.03], [-0.3, 0, 0.055], [-0.24, 0, 0.07], [0.06, 0, 0.055], [0.1, 0, 0.07], [0.34, 0, 0.05], [0.4, 0, 0.08], [0.5, 0, 0.05]); p.pale(); for (const u of [-0.44, -0.24, -0.04, 0.1, 0.24]) p.line(0.014, u, -0.02, u, 0.02); p.ink(); }, eyes: [[0.45, 0.025, 0.018]] },
  scarab: { body: [[-0.14, 0.3, 0.27], [0.2, 0.12, 0.22]], art: (p) => { p.legs(six(0.02, 0.14, 0.4), { w: 0.07, spurs: 1 }); p.whip(0.28, 0, 0.5, 0.02, 0.58, 0.1 * Math.sin(p.walk) * 0.2, 0.1, 0.012, 7); p.egg(-0.14, 0, 0.31, 0.275); p.egg(0.2, 0, 0.13, 0.225); p.both(() => { for (let i = 0; i < 3; i++) p.thorn(0.27, 0.05 + i * 0.05, 0.25 + i * 0.25, 0.1, 0.05); }); p.pale(); p.line(0.02, -0.44, 0, 0.07, 0); p.both(() => { for (const k of [0.38, 0.7]) p.bow(0.013, 0.05, 0.25 * k, -0.16, 0.3 * k, -0.38, 0.14 * k); p.bow(0.02, 0.14, 0.17, 0.25, 0.1, 0.24, 0.02); }); p.ink(); }, eyes: [[0.26, 0.13, 0.028]] },
  weevil: { body: [[-0.14, 0.27, 0.21], [0.16, 0.13, 0.14]], art: (p) => { p.legs(six(0.02, 0.12, 0.34)); p.limb([0.24, 0, 0.09], [0.42, 0.01, 0.05], [0.58, 0.03, 0.036]); p.both(() => p.whip(0.42, 0.02, 0.44, 0.12, 0.54, 0.13, 0.02, 0.026, 5)); p.drop(-0.14, 0.27, 0.21, 1.05); p.egg(0.16, 0, 0.13, 0.145); p.pale(); for (let i = 0; i < 4; i++) for (const v of [-0.12, -0.04, 0.04, 0.12]) if (Math.abs(v) < 0.1 || (i && i < 3)) p.egg(-0.31 + i * 0.1, v, 0.017); if (p.fine(40)) p.bow(0.014, 0.12, -0.09, 0.16, 0, 0.12, 0.09); p.ink(); }, eyes: [[0.21, 0.075, 0.026]] },
});
Object.assign(UNDER, {
  crown: (x, b) => { const e = b.body[b.body.length - 1]; for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { x.beginPath(); x.moveTo(e[0] + Math.cos(a + 0.2) * e[1], Math.sin(a + 0.2) * e[2]); x.lineTo(e[0] + Math.cos(a) * (e[1] + 0.2), Math.sin(a) * (e[2] + 0.2)); x.lineTo(e[0] + Math.cos(a - 0.2) * e[1], Math.sin(a - 0.2) * e[2]); x.fill(); } },
  crowned: (x, b) => { const [cx, rx, ry] = b.body[0]; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; x.beginPath(); x.arc(cx + Math.cos(a) * (rx + 0.07), Math.sin(a) * (ry + 0.07), 0.045, 0, 7); x.fill(); } },
});
Object.assign(OVER, {
  glass: (x, b, walk, ink, pale) => { x.fillStyle = pale; for (const [cx, rx, ry] of b.body) { x.beginPath(); x.ellipse(cx, 0, rx * 0.74, ry * 0.7, 0, 0, 7); x.fill(); } },
  hollow: (x, b, walk, ink, pale) => { const [cx, rx, ry] = b.body[0]; x.strokeStyle = pale; x.lineWidth = 0.035; for (const k of [0.75, 0.45, 0.15]) { x.beginPath(); x.ellipse(cx, 0, rx * k, ry * k, 0, 0, 7); x.stroke(); } },
  sick: (x, b, walk, ink, pale) => { x.fillStyle = pale; for (const [cx, rx, ry] of b.body) for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(cx + (hash(i, cx) - 0.5) * rx * 1.5, (hash(i + 9, cx) - 0.5) * ry * 1.4, 0.018 + 0.03 * hash(i, 3), 0, 7); x.fill(); } },
  scars: (x, b, walk, ink, pale, on, n) => { const [cx, rx, ry] = b.body[0]; x.strokeStyle = pale; x.lineWidth = 0.022; for (let i = 0; i < n; i++) { const u = cx + (i / Math.max(1, n - 1) - 0.5) * rx * 1.1, s = i % 2 ? 1 : -1; x.beginPath(); x.moveTo(u - 0.04, s * ry * 0.75); x.lineTo(u + 0.05, s * ry * 0.2); x.stroke(); } },
});

Object.assign(Field.prototype, {
  // ---- colours, after dark
  shade(c) { const k = this.extra.night || 0; if (!k) return c; const g = GROUNDS.indexOf(c), w = WILDS.indexOf(c); return mixHex(c, g >= 0 ? NIGHT_GROUNDS[g] : w >= 0 ? NIGHT_WILDS[w] : c, k); },
  colour() { return this.shade(GROUNDS[this.ground]); },
  earth() { return this.shade(WILDS[this.ground]); },
  floor() { return this.side ? this.colour() : mixHex(this.earth(), INK, 0.09); }, // what has been dug out is a shade deeper than the earth around it
  floorRGB() { const i = this.wipe && this.wipe.t < 0.4 ? this.wipe.from : this.ground, q = this.shade((this.side ? GROUNDS : WILDS)[i]), c = this.side ? q : mixHex(q, INK, 0.09); return [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16) / 255); },

  // ---- where things are
  // the border bends in towards you while a rival is ahead, and out again as it gives way
  dent() { const r = this.extra.rival; return r ? (50 - r.line) / 50 * 0.24 : 0; },
  rivalAt() { const r = this.extra.rival, k = 1.1 + (r.line - 50) / 50 * 0.16, m = this.big * 0.72; if (this.side) return [this.hx + (Math.cos(r.side) > 0 ? 1 : -1) * (this.w / 2 - m), this.hy + this.surface() - m * 0.5]; return [clamp(this.hx + Math.cos(r.side) * this.landX * k, m, this.w - m), clamp(this.hy + Math.sin(r.side) * this.landY * k, this.hy - this.ry - m * 0.2, this.hy + this.ry - m * 0.2)]; },
  giantAt() { const g = this.extra.giant, t = g.part * 2 - 1, c = Math.cos(g.side), s = Math.sin(g.side), far = 1.12; if (this.side) return [this.hx + (c > 0 ? 1 : -1) * t * this.w * 0.62, this.hy + this.surface() - this.big * 0.7, c > 0 ? 0 : Math.PI]; return [this.hx + (c * t * far - s * g.wide) * this.landX * 1.1, this.hy + (s * t * far + c * g.wide) * this.landY * 1.1, Math.atan2(s * this.landY, c * this.landX)]; },
  buriedAt(i) { const a = i * 2.4 + 0.9, r = 0.44 + 0.055 * i; return [this.hx + Math.cos(a) * r * this.landX, this.hy + Math.sin(a) * r * this.landY * (this.side ? 0.9 : 1) + (this.side ? this.landY * 0.1 : 0)]; },
  paleAt() { const p = this.extra.pale, c = p && this.colony.room(p.n), g = p && this.groups.get(p.n); if (!c || !g) return null; const a = p.a + this.t * 0.02, r = c.r * p.d; return { x: this.hx + c.x + Math.cos(a) * r + Math.sin(this.t * 0.7) * g.size * 0.6, y: this.hy + c.y + Math.sin(a) * r + Math.cos(this.t * 0.53) * g.size * 0.6, a: a + 1.6 + Math.sin(this.t * 0.6), size: Math.max(g.size, this.speck), g }; },
  surface() { return -this.landY * 0.74; },
  // what is under this point, other than the swarm
  oddAt(x, y) {
    const e = this.extra, z = this.cam.z, near = (q, r) => q && Math.hypot(q[0] - x, q[1] - y) < r; const p = this.paleAt(); if (p && p.size * z >= 6 && Math.hypot(p.x - x, p.y - y) < p.size * 0.6 + 7 / z) return { what: 'pale' };
    if (e.giant && near(this.giantAt(), this.big * 0.95)) return { what: 'giant' }; if (e.rival && near(this.rivalAt(), this.big * 0.75)) return { what: 'rival' }; return null;
  },
  deepAt(x, y) { const e = this.extra; for (let i = 0; i < (e.dug || 0); i++) { const [bx, by] = this.buriedAt(i); if (Math.hypot(bx - x, by - y) < this.big * 0.42) return { what: 'buried', i }; } return null; },

  // ---- under everything
  drawUnder(x) {
    const e = this.extra, { hx, hy, big } = this, dark = k => `rgba(12,6,24,${k})`; x.lineCap = 'round'; x.lineJoin = 'round';
    if (e.sleeper > 0.01) { // one long shape, wound round the nest. You see as much of it as you have dug.
      const R0 = this.nest * 1.25, R1 = Math.max(this.landX, this.landY) * 1.02, turns = 2.15, at = k => { const a = 0.6 + k * turns * TAU, r = R0 + (R1 - R0) * Math.pow(k, 0.85); return [hx + Math.cos(a) * r * Math.min(1, this.landX / R1 + 0.25), hy + Math.sin(a) * r * Math.min(1, this.landY / R1 + 0.25)]; };
      const n = Math.ceil(110 * e.sleeper), breath = 1 + 0.05 * Math.sin(this.t * 0.5); x.strokeStyle = dark(0.075); x.lineWidth = big * 0.62 * breath; x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo(...at(i / 110)); x.stroke();
      x.lineWidth = big * 0.07; for (let i = 2; i < n; i += 2) { const [ax, ay] = at(i / 110), [bx, by] = at((i + 0.6) / 110), l = Math.hypot(bx - ax, by - ay) || 1, u = -(by - ay) / l, v = (bx - ax) / l, w = big * 0.27 * breath; x.beginPath(); x.moveTo(ax - u * w, ay - v * w); x.quadraticCurveTo(ax + v * w * 0.5, ay - u * w * 0.5, ax + u * w, ay + v * w); x.stroke(); }
    }
    for (let i = 0; i < Math.min(9, Math.ceil(e.buried || 0)); i++) { const k = clamp(e.buried - i, 0, 1), [bx, by] = this.buriedAt(i); x.save(); x.translate(bx, by); x.rotate(i * 1.7); x.scale(big * 0.78, big * 0.78); x.globalAlpha = 0.2 * k; x.strokeStyle = x.fillStyle = '#0c0618'; x.lineWidth = 0.09; OLD[i](x); x.restore(); } x.globalAlpha = 1;
    const days = Math.min(70, e.rings || 0); x.strokeStyle = dark(0.09); let r = this.nest * 1.07; for (let i = 0; i < days; i++) { x.lineWidth = i % 7 === 6 ? 2 : 1; x.beginPath(); for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU, q = r * (1 + 0.012 * Math.sin(a * 4 + i * 0.4)); x.lineTo(hx + Math.cos(a) * q, hy + Math.sin(a) * q); } x.stroke(); r += Math.max(1.7, 4.4 * Math.exp(-i / 22)); }
  },
  // the floor of a special chamber
  drawHalls(x) {
    for (const h of this.extra.halls || []) {
      const c = this.colony.room('#' + h.k); if (!c) continue; const s = c.r, X = this.hx + c.x, Y = this.hy + c.y, dots = (n, f) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = s * 0.82 * Math.sqrt((i + 0.4) / n); f(X + Math.cos(a) * r, Y + Math.sin(a) * r, i, a); } }; x.fillStyle = x.strokeStyle = PALE; x.lineWidth = s * 0.05;
      if (h.k === 'nexus') { const n = h.n || 1; x.lineCap = 'round'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 1.57 + this.t * 0.05, on = i < n, q = s * 0.6; x.globalAlpha = on ? 1 : 0.3; x.beginPath(); x.arc(X + Math.cos(a) * q, Y + Math.sin(a) * q, s * (on ? 0.15 + 0.02 * Math.sin(this.t * 2 + i) : 0.07), 0, TAU); x.fill(); if (on) { x.beginPath(); x.moveTo(X + Math.cos(a) * q * 0.72, Y + Math.sin(a) * q * 0.72); x.lineTo(X + Math.cos(a) * q * 0.42, Y + Math.sin(a) * q * 0.42); x.stroke(); } } x.globalAlpha = 1; x.beginPath(); x.arc(X, Y, s * 0.2, 0, TAU); x.fill(); }
      if (h.k === 'garden') dots(13, (a, b, i) => { const q = s * (0.1 + 0.07 * hash(i)) * (1 + 0.05 * Math.sin(this.t + i)); x.fillStyle = PALE; x.beginPath(); x.arc(a, b, q, 0, TAU); x.fill(); x.fillStyle = this.floor(); x.beginPath(); x.arc(a, b, q * 0.42, 0, TAU); x.fill(); });
      if (h.k === 'nursery') dots(16, (a, b, i, t) => { x.beginPath(); x.ellipse(a, b, s * 0.13, s * 0.09, t, 0, TAU); x.fill(); });
      if (h.k === 'armory') { x.fillStyle = INK; dots(11, (a, b, i, t) => { const q = s * 0.17; x.save(); x.translate(a, b); x.rotate(t); x.beginPath(); x.moveTo(q * 1.3, 0); x.lineTo(-q * 0.7, q * 0.42); x.lineTo(-q * 0.35, 0); x.lineTo(-q * 0.7, -q * 0.42); x.fill(); x.restore(); }); }
      if (h.k === 'larder') dots(12, (a, b, i, t) => { const q = s * 0.12; x.save(); x.translate(a, b); x.rotate(t * 0.4); x.beginPath(); x.roundRect(-q, -q, q * 2, q * 2, q * 0.5); x.fill(); x.restore(); });
    }
  },
  // lanterns, after dark
  drawGlow(x) {
    const k = this.extra.night || 0; if (k < 0.05) return; for (const g of this.groups.values()) if (/~lantern/.test(g.skin)) { for (const c of this.colony.rooms_(g.name)) { const r = c.r * 1.9, X = this.hx + c.x, Y = this.hy + c.y, q = x.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, GROUNDS[this.ground] + 'cc'); q.addColorStop(1, GROUNDS[this.ground] + '00'); x.globalAlpha = k * (0.75 + 0.1 * Math.sin(this.t * 1.7 + c.seed)); x.fillStyle = q; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); } }
    x.globalAlpha = 1;
  },
  // one mark on the ground, in the manner of this world
  mark(x, px, py, s, m, kind) {
    if (kind === 1) { x.beginPath(); x.ellipse(px, py, s * 5, s * 0.5, 0.18, 0, TAU); x.fill(); } // ripples in sand
    else if (kind === 2) { for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(px + Math.cos(m.a + i * 2.1) * s * 1.9, py + Math.sin(m.a + i * 2.1) * s * 1.9, s * 0.95, 0, TAU); x.fill(); } } // moss
    else if (kind === 3) { x.lineWidth = s * 0.6; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(m.a + i * 2.1) * s * 4, py + Math.sin(m.a + i * 2.1) * s * 4); x.stroke(); } } // cracks
    else if (kind === 4) { x.lineWidth = s * 0.55; x.beginPath(); x.arc(px, py, s * 2, 0, TAU); x.stroke(); } // bubbles in mud
    else if (kind === 5) { x.lineWidth = s * 0.55; for (const o of [-1, 0, 1]) { x.beginPath(); x.moveTo(px + o * s, py); x.lineTo(px + o * s * 2.2, py - s * 3.4); x.stroke(); } } // grass
    else { x.beginPath(); m.k ? x.arc(px, py, s, 0, TAU) : x.ellipse(px, py, s * 2.1, s * 0.75, m.a * 7, 0, TAU); x.fill(); }
  },

  // ---- over the ground, under the front bugs
  drawVisitors(x) {
    const e = this.extra, { big, t } = this;
    if (e.rival) { // white bugs round a white mound: fewer as they give way
      const [X, Y] = this.rivalAt(), R = big * 0.34, n = Math.round(6 + 20 * (1 - e.rival.line / 100)), size = big * 0.4; x.fillStyle = this.earth(); x.beginPath(); x.arc(X, Y, big * 0.66, 0, TAU); x.fill(); x.fillStyle = PALE; x.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU; x.lineTo(X + Math.cos(a) * R * (1 + 0.1 * Math.sin(a * 3 + 1)), Y + Math.sin(a) * R * (1 + 0.1 * Math.sin(a * 3 + 1))); } x.fill();
      const f = Bake.get(e.rival.skin, 48, this.dpr, PALE, INK), s = size / 48; for (let i = 0; i < n; i++) { const way = i % 3 ? 1 : -1, a = i * 2.4 + way * t * (0.16 + 0.1 * hash(i)), r = big * (0.36 + 0.42 * hash(i, 2)) * (1 + 0.08 * Math.sin(t + i)); x.save(); x.translate(X + Math.cos(a) * r, Y + Math.sin(a) * r); x.rotate(a + way * 1.57); x.scale(s, s); x.drawImage(f[Math.floor(t * 14 + i) & 7], -f.box / 2, -f.box / 2, f.box, f.box); x.restore(); }
    }
    if (e.giant) { const [X, Y, a] = this.giantAt(), s = big * 2; x.save(); x.translate(X, Y); x.rotate(a + 0.05 * Math.sin(t * 0.8)); x.scale(s, s); drawBug(x, e.giant.bug, t * 1.1, PALE, this.floor()); x.restore(); if (e.giant.will === 'hunt') { x.fillStyle = this.earth(); const n = Math.round(e.giant.part * 9); for (let i = 0; i < n; i++) { const q = big * (0.05 + 0.05 * hash(i, 5)), u = (hash(i, 7) - 0.6) * big * 0.9, v = (hash(i, 8) - 0.5) * big * 0.5; x.beginPath(); x.arc(X + Math.cos(a) * u - Math.sin(a) * v, Y + Math.sin(a) * u + Math.cos(a) * v, q, 0, TAU); x.fill(); } } }
    const p = this.paleAt(); if (p && p.size * this.cam.z >= 4.5) { const s = p.size; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(s, s); drawBug(x, p.g.skin, t * 5, PALE, INK); x.restore(); }
  },
  // ---- weather, over everything and barely there
  drawWeather(x) {
    const k = this.extra.season; if (k == null || this.calm) return; const { w, h, t } = this; x.fillStyle = x.strokeStyle = k === 1 ? '#0c0618' : PALE; x.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const u = hash(i, 1), v = hash(i, 2), sp = 0.6 + 0.8 * hash(i, 3), W = w + 80, H = h + 80; x.globalAlpha = 0.5;
      if (k === 0) { const X = (u * W + t * 14 * sp) % W - 40, Y = (v * H + t * 9 * sp + 14 * Math.sin(t * 0.7 + i)) % H - 40; x.beginPath(); x.ellipse(X, Y, 3.4, 1.7, t * 0.5 + i, 0, TAU); x.fill(); }
      else if (k === 1) { x.globalAlpha = 0.13; const X = (u * W + t * 90 * sp) % W - 40, Y = v * H - 40; x.beginPath(); x.ellipse(X, Y + 5 * Math.sin(t + i), 9 * sp, 0.9, 0, 0, TAU); x.fill(); }
      else if (k === 2) { x.lineWidth = 1.3; const X = (u * W - t * 60 * sp + W * 9) % W - 40, Y = (v * H + t * 420 * sp) % H - 40; x.beginPath(); x.moveTo(X, Y); x.lineTo(X - 2, Y + 13); x.stroke(); }
      else { const X = (u * W + 20 * Math.sin(t * 0.3 + i)) % W - 40, Y = (v * H + t * 16 * sp) % H - 40; x.beginPath(); x.arc(X, Y, 1.3 + sp, 0, TAU); x.fill(); }
    } x.globalAlpha = 1;
  },

  // the odd ones out: the Matriarch, guests and rare insects. They have no chamber and go where they like.
  oddOnes() {
    const e = this.extra, l = []; if (e.queen) l.push({ name: '!queen', skin: `queen~crown~scars${e.queen.scars}`, size: this.big * 0.82, want: 1 }); if (e.guest) l.push({ name: '!guest', skin: e.guest, size: this.big * 0.3, want: 4, light: true }); for (const k of e.strays || []) l.push({ name: '!' + k, skin: k, size: this.big * 0.5, want: 1 }); return l;
  },
  // now and then the crowd makes a shape: a few seconds to gather, a while to hold it, and home again
  shape(dt) { const f = this.form; if (!f) return; f.t += dt; const hold = f.long || 8; f.k = f.t < 4 ? f.t / 4 : f.t < 4 + hold ? 1 : 1 - (f.t - 4 - hold) / 4; if (f.k <= 0 && f.t > 4) this.form = null; },
  shapeAt(s, u, v, w) {
    const r = Math.min(this.landX, this.landY) * 0.82, t = this.t, a = u * TAU + t * 0.06; if (s === 0) return [Math.cos(a) * r * (0.86 + 0.14 * v), Math.sin(a) * r * (0.86 + 0.14 * v)]; if (s === 1) { const q = u * 15.7 + t * 0.25, k = r * (0.12 + 0.88 * u); return [Math.cos(q) * k, Math.sin(q) * k]; }
    if (s === 2) { if (v < 0.45) return [Math.cos(a) * r, Math.sin(a) * r * 0.5]; const k = r * 0.3 * Math.sqrt(w); return [Math.cos(a) * k, Math.sin(a) * k]; } if (s === 3) return [(u * 2 - 1) * r * 1.1, Math.sin(u * 12.6 + t * 0.8) * r * 0.28 + (Math.floor(v * 3) - 1) * r * 0.42]; const k = r * (1 - 0.5 * Math.abs(Math.cos(a * 2.5))) * (0.8 + 0.2 * v); return [Math.cos(a) * k, Math.sin(a) * k];
  },
  // keep the view on one insect
  watch(b) { this.followed = b || null; if (b) { this.cam.pin = null; this.cam.zTo = Math.min(this.cam.max, Math.max(3.2, clamp(90 / b.g.size, 2.5, 12))); } },
  trail(dt) { const b = this.followed; if (!b) return; if (b.dying || !this.bugs.includes(b) || this.cam.zTo < 1.3) { this.followed = null; return; } const k = Math.min(1, dt * 4); this.cam.x += (b.x - this.cam.x) * k; this.cam.y += (b.y - this.cam.y) * k; this.cam.hold(); },
});

// what lies buried, drawn in a square one unit wide
const OLD = [
  x => { x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 15, r = 0.03 + 0.031 * a; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); },
  x => { x.beginPath(); x.moveTo(-0.5, 0); x.quadraticCurveTo(0, -0.12, 0.5, 0); x.stroke(); x.lineWidth = 0.065; for (let i = 0; i < 7; i++) { const u = -0.4 + i * 0.13; x.beginPath(); x.moveTo(u, -0.05); x.quadraticCurveTo(u + 0.12, 0.2, u - 0.02, 0.4 - Math.abs(i - 3) * 0.04); x.stroke(); } },
  x => { x.beginPath(); x.moveTo(0, -0.5); x.bezierCurveTo(0.42, -0.2, 0.36, 0.42, 0, 0.5); x.bezierCurveTo(-0.36, 0.42, -0.42, -0.2, 0, -0.5); x.stroke(); x.beginPath(); x.moveTo(0, -0.3); x.lineTo(0, 0.34); x.stroke(); },
  x => { for (const r of [0.44, 0.27]) { x.beginPath(); x.arc(0, 0, r, 0.4, 5.9); x.stroke(); } },
  x => { x.lineWidth = 0.06; for (const [u, v] of [[0, 0], [0.31, 0.18], [0.31, -0.18], [-0.31, 0.18], [-0.31, -0.18], [0, 0.36], [0, -0.36]]) { x.beginPath(); for (let i = 0; i <= 6; i++) x.lineTo(u + Math.cos(i * 1.0472) * 0.18, v + Math.sin(i * 1.0472) * 0.18); x.stroke(); } },
  x => { x.beginPath(); x.ellipse(0, 0.06, 0.32, 0.4, 0, 0.9, 5.4); x.stroke(); x.beginPath(); x.moveTo(0.2, -0.26); x.lineTo(0.05, -0.08); x.lineTo(0.24, 0.02); x.lineTo(0.12, 0.2); x.stroke(); },
  x => { x.lineWidth = 0.14; x.beginPath(); x.moveTo(-0.45, -0.1); x.lineTo(0.7, 0.1); x.stroke(); for (const s of [-0.12, 0.1]) { x.beginPath(); x.arc(-0.5, s - 0.09, 0.1, 0, 7); x.fill(); } },
  x => { x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = i % 2 ? 0.18 : 0.48; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); },
  x => { x.beginPath(); x.moveTo(-0.3, 0.46); x.lineTo(-0.3, -0.12); x.arc(0, -0.12, 0.3, Math.PI, 0); x.lineTo(0.3, 0.46); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(0, -0.42); x.lineTo(0, 0.46); x.stroke(); },
];

// a low hum that deepens as the swarm grows. Nothing is made until it is switched on.
class Hum {
  constructor() { this.on = false; }
  set(on) {
    this.on = on; if (on && !this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), out = this.out = c.createGain(); out.gain.value = 0; out.connect(c.destination); const low = this.low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 300; low.connect(out); this.tones = [1, 1.503, 2.01].map((k, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i ? 'sine' : 'triangle'; g.gain.value = [0.5, 0.22, 0.12][i]; o.connect(g).connect(low); o.start(); return [o, k]; });
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = v * 0.985 + (Math.random() - 0.5) * 0.12; d[i] = v; } const s = c.createBufferSource(); s.buffer = n; s.loop = true; const g = this.rustle = c.createGain(); g.gain.value = 0.25; s.connect(g).connect(low); s.start(); }
    if (this.c) { if (on) this.c.resume(); this.out.gain.setTargetAtTime(on ? 0.07 : 0, this.c.currentTime, 0.6); }
  }
  // far: how far the swarm has come; busy: something is happening
  tune(far, busy) { if (!this.on || !this.c) return; const t = this.c.currentTime, f = 118 * Math.pow(0.5, Math.min(1.35, far / 260)); for (const [o, k] of this.tones) o.frequency.setTargetAtTime(f * k * (1 + 0.004 * Math.sin(t * 0.7 * k)), t, 1.5); this.low.frequency.setTargetAtTime(220 + 260 * busy, t, 1); this.rustle.gain.setTargetAtTime(0.12 + Math.min(0.5, far / 700), t, 2); }
  hush(h) { if (this.c && this.on) h ? this.c.suspend() : this.c.resume(); }
}
