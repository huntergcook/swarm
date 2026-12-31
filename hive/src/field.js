// The swarm on screen. One flat colour, black bugs, and one rule: black eats white.
// It is a picture of the game, not a way to play it: the swarm forages and hunts by itself,
// and nothing that happens here changes a number.
// One bug on screen for each one you own, until the ground is full. Then the view pulls back a
// little for every one hatched, until the newest kind is so small and so many that a bigger one
// takes its place, and yesterday's giants are ants.
// Zoom in and it runs the other way: ants become giants, and time slows so you can watch them.

const GROUNDS = ['#f2b632', '#ef8a3e', '#ea6f5c', '#e0769f', '#ab84da', '#7896ec', '#4baada', '#37b5a2', '#72bb58', '#bccd3f'];
const WILDS = ['#dfa01f', '#dc7528', '#d55946', '#cc608b', '#966cc9', '#6281dc', '#3696c7', '#26a08d', '#5ea644', '#a6b82e']; // the same earth a shade darker: dug out, or past the border
const INK = '#17131a', PALE = '#fff', STEP = 0.42, TAU = Math.PI * 2;
// bugs with a mind of their own, by age of the kind: with the crowd drawn by the graphics card, and without
const CAPS = { chain: [40, 90, 130], army: [8, 18] }, CAPS_ALONE = { chain: [40, 120, 260, 420, 700], army: [8, 24, 60] };
// one for one up to here; past it, twice as many on screen for every five times as many in the swarm
const EACH = 500, due = (count, laps) => count <= EACH ? count : EACH * Math.pow(10, Math.min(12, (laps - Math.log10(EACH)) * 0.42));
// how the ground is shared out when there is not enough of it, by age of the kind
const slice = (age, army) => (army ? 0.4 : 1) * (age < 2 ? 0.3 : age === 2 ? 0.27 : 0.23 * Math.pow(0.86, age - 3));
// the ground one bug takes when they stand shoulder to shoulder
const foot = (size) => size >= 7 ? 0.34 * size * size : Math.max(1.4, 0.33 * size * size);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const turnTo = (a, b, f) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + d * f; };

class Field {
  // three layers: the ground and what lies on it, the crowd, and the bugs you can tell apart
  constructor(canvas, crowd, front) {
    this.cv = canvas; this.x = this.back = canvas.getContext('2d', { alpha: false }); this.fv = front; this.front = front.getContext('2d'); this.dust = new Dust(crowd); canvas = front;
    this.colony = new Colony(); this.gather = { x: 0, y: 0, r: 60, k: 0 }; this.lines = new Float32Array(12); this.hunt = { x: 0, y: 0, r: 1, k: 0, p: null }; this.wave = null; this.budget = 90000; this.ceiling = 1e6; this.pace = { ms: [], sum: 0, t: 0, wait: 2 };
    try { this.budget = clamp(+localStorage.getItem('swarm-to-scale:crowd') || 90000, 15000, 1e6); } catch (e) { } this.t = 0; this.w = this.h = 0;
    this.groups = new Map(); this.bugs = []; this.prey = []; this.bits = []; this.pops = []; this.rings = [];
    this.ground = 0; this.wipe = null; this.zoom = 0; this.zoomTo = 0; this.creep = this.creepTo = 0.76; this.egg = { name: null, part: 0, ready: false, beat: 0, show: 0 };
    this.raid = null; this.hand = null; this.next = 4; this.load = 1; this.slow = 0; this.calm = false; this.kinds = ['meat'];
    this.stock = { meat: { name: '@meat', from: 0.7, at: Math.PI, n: 0, to: 0, items: [] }, larva: { name: '@larva', from: 0.7, at: 0, n: 0, to: 0, items: [] } }; this.nest = 0; this.landX = this.landY = 0;
    this.marks = Array.from({ length: 80 }, () => ({ a: rnd(TAU), l: rnd(), s: rnd(0.6, 1.4), k: rnd() < 0.5 }));
    this.spots = [0, 1, 2].map(i => ({ a: i * 2.1 + rnd(1), r: rnd(0.8, 1), t: rnd(8, 24) }));
    this.extra = {}; this.side = false; this.followed = null; this.onTap = () => { };
    this.cam = new Camera(canvas, { press: (p, by) => this.press(p, by), drag: p => this.drag(p), stop: () => this.lift(true), release: () => this.lift() }); this.down = null; this.eyed = null; this.onLook = () => { };
  }

  resize(w, h, dpr, top, bottom) {
    this.w = w; this.h = h; this.dpr = dpr; const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = this.fv.width = W; this.cv.height = this.fv.height = H; }
    if (h - top - bottom < 250) { top *= 0.35; bottom *= 0.75; } const free = Math.max(150, h - top - bottom); this.hx = w / 2; this.hy = top + free / 2; this.rx = w / 2 - 14; this.ry = free / 2 - 6; this.speck = this.speck || 2.6; this.big = clamp(Math.min(w, free) * 0.14, 36, 88); this.roomy = clamp(w * h / 330000, 0.7, 2.4);
    this.cam.size(w, h); this.cam.max = this.dust.gl ? clamp(this.dust.max / (1.7 * this.big * 0.25 * dpr), 6, 20) : 14;
  }

  // ---- a finger or a mouse on the ground
  // Hold still on an insect to read about it. Touch bare ground, or drag, and the swarm comes to look: that part is only for fun.
  come(p) { this.hand = this.cam.closer() ? null : { x: p[0], y: p[1] }; }
  press(p, by) {
    const d = this.down = { p, t: performance.now(), far: false, mode: by === 'mouse' ? 'come' : 'wait' }; this.followed = null; if (d.mode === 'come') { this.onLook(null); this.come(p); return; }
    d.wait = setTimeout(() => { if (this.down !== d || d.mode !== 'wait') return; const it = this.at(p); d.mode = it ? 'look' : 'come'; if (it) this.onLook(it, p); else { this.onLook(null); this.come(p); } }, 330);
  }
  // says whether the finger is busy with something other than moving the view
  drag(p) {
    const d = this.down; if (!d) return false; if (Math.hypot(p[0] - d.p[0], p[1] - d.p[1]) > 8) d.far = true; if (d.mode === 'wait' && Math.hypot(p[0] - d.p[0], p[1] - d.p[1]) > 12) { d.mode = 'come'; this.onLook(null); }
    if (d.mode === 'look') { const it = this.at(p); if (it) this.onLook(it, p); } else if (d.mode === 'come') this.come(p); return d.mode === 'look';
  }
  lift(stopped) { const d = this.down; if (d && !stopped && performance.now() - d.t < 300 && !d.far) this.onTap(d.p); this.down = null; this.hand = null; if (d) { clearTimeout(d.wait); if (stopped || d.mode === 'wait') this.onLook(null); else if (d.mode === 'look') this.onLook(null, null, true); } }
  // what is at this point of the screen: { name, bug } for an insect, or the meat or the larvae
  at([sx, sy]) {
    const { cam } = this, x = cam.x + (sx - this.w / 2) / cam.z, y = cam.y + (sy - this.h / 2) / cam.z, dx = x - this.hx, dy = y - this.hy, d = Math.hypot(dx, dy); let best = null, near = 0; const odd = this.oddAt(x, y); if (odd) return odd;
    for (const b of this.bugs) { const s = this.seen(b.g) / cam.z; if (s * cam.z < 13 || b.dying) continue; const q = Math.hypot(b.x - x, b.y - y) / (s * 0.5 + 5 / cam.z), k = s * (1.3 - q); if (q < 1 && k > near) { near = k; best = b; } } if (best) return best.g.odd ? { what: best.g.name.slice(1), bug: best } : { name: best.g.name, bug: best };
    if (d < this.nest) return d > this.big * 0.6 && Math.abs(dx) > Math.abs(dy) * 0.4 ? { name: dx < 0 ? 'meat' : 'larva' } : null;
    let room = null, in_ = 1.12; for (const c of this.colony.rooms.values()) { const q = Math.hypot(dx - c.x, dy - c.y) / c.r; if (q < in_) { in_ = q; room = c; } } if (room) return room.name[0] === '#' ? { what: 'hall', k: room.name.slice(1), name: room.name } : { name: room.name }; const deep = this.deepAt(x, y); if (deep) return deep; if (this.side) return null;
    const rim = Math.hypot(dx / this.landX, dy / this.landY) / this.edge(Math.atan2(dy / this.landY, dx / this.landX)); if (Math.abs(rim - 1) * Math.min(this.landX, this.landY) < 12) { const l = [...this.groups.values()].filter(g => g.army).sort((a, b) => a.age - b.age); if (l.length) return { name: l[l.length - 1].name }; } return null;
  }
  // a line round whatever you are reading about
  drawEyed(x) {
    const e = this.eyed; if (!e) return; const z = this.cam.z, b = e.bug, c = !b && this.colony.room(e.name); x.strokeStyle = PALE; x.lineWidth = 3 / z; x.lineCap = 'round'; x.setLineDash([]);
    if (b) { if (b.dying || b.s <= 0) { this.eyed = { name: e.name }; return; } x.beginPath(); x.arc(b.x, b.y, this.seen(b.g) / z * 0.62 + 4 / z, 0, TAU); x.stroke(); }
    else if (c) { x.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = this.colony.wall(c, a) * 1.05 + 4 / z; x.lineTo(this.hx + c.x + Math.cos(a) * r, this.hy + c.y + Math.sin(a) * r); } x.stroke(); }
  }

  // ---- what the game tells the swarm
  // list: { name, laps (log10 of the count), count, age (0 = newest kind), army, makes, label, sum }
  set(list, territory) {
    const gpu = this.dust.ready(), table = gpu ? CAPS : CAPS_ALONE, land = Math.max(1, Math.PI * (this.landX * this.landY || this.rx * this.ry * 0.6) - Math.PI * this.nest * this.nest), seen = new Set();
    // how far the swarm has come: every factor of ten, of every kind, counts once
    const far = list.reduce((a, q) => a + q.laps, 0), ground = land * (0.55 + 1.75 * (1 - Math.exp(-far / 50))); this.speck = Math.max(2 / this.dpr, 1.45 + 1.35 * Math.exp(-far / 60));
    // the newest kind pulls the view back as it multiplies
    const top = list.find(q => !q.army && !q.age), alone = list.filter(q => !q.army).length < 2; this.pull = top ? clamp(Math.sqrt(ground * (alone ? 0.85 : 0.3) / (due(top.count, top.laps) * foot(this.big))), STEP, 1) : 1;
    for (const q of list) { q.size = this.big * (q.army ? 0.66 : 1) * this.pull * Math.pow(STEP, q.age); q.foot = foot(Math.max(this.speck, q.size)); q.due = due(q.count, q.laps); q.n = 0; }
    // everyone gets a slice of the ground, and what one kind cannot fill goes to the rest
    let left = ground, open = list.slice(); for (let i = 0; i < 6 && open.length && left > 1; i++) { const all = open.reduce((a, q) => a + slice(q.age, q.army), 0), had = left; open = open.filter(q => { const n = Math.min(q.due - q.n, had * slice(q.age, q.army) / all / q.foot); q.n += n; left -= n * q.foot; return q.n < q.due * 0.999; }); }
    let asked = 0; for (const q of list) {
      let cap = table[q.army ? 'army' : 'chain'][q.age] || 0; if (!cap && !gpu) continue; if (gpu && q.size < 9 && q.n > 40) cap = 0; // too small to tell apart: all of them go to the crowd
       seen.add(q.name);
      let g = this.groups.get(q.name); if (!g) this.groups.set(q.name, g = { name: q.name, size: 0, dust: 0, front: 0, dustTo: 0, army: q.army, hatch: this.settled ? 4 : 0, guests: 0 });
      const n = Math.max(1, Math.round(q.n)); Object.assign(g, { age: q.age, makes: q.makes, label: q.label, sum: q.sum, skin: q.skin || q.name, want: Math.min(n, Math.round(cap * this.roomy * this.load)) });
      g.sizeTo = q.size; if (!g.size) g.size = g.sizeTo; g.ask = gpu ? n - g.want : 0; asked += g.ask;
    }
    for (const o of this.oddOnes()) { seen.add(o.name); let g = this.groups.get(o.name); if (!g) this.groups.set(o.name, g = { name: o.name, size: o.size, dust: 0, front: 0, dustTo: 0, army: false, hatch: 0, guests: 0, odd: true }); Object.assign(g, { age: 0, sizeTo: o.size, skin: o.skin, want: o.want, light: o.light, ask: 0 }); }
    this.asked = asked; for (const g of this.groups.values()) if (!seen.has(g.name)) { g.want = 0; g.ask = 0; } this.fit();
    if (gpu && !this.crowded) { this.crowded = true; if (this.t < 8) this.settled = false; } // the graphics card has just come up: put everyone in place again
    this.creepTo = 0.76 + 0.24 * (1 - Math.exp(-territory / 13));
  }
  // on a device that cannot draw them all, every kind gives up the same share
  fit() { const share = Math.min(1, this.budget / Math.max(1, this.asked)); for (const g of this.groups.values()) g.dustTo = (g.ask || 0) * share; }
  setEgg(name, part, ready) { const e = this.egg; if (e.name !== name) { e.name = name; e.show = 0; } e.part = part; e.ready = ready; }
  // only the newly hatched come out of the egg. If there are already too many to draw one more,
  // a few newborns run to their chamber and disappear into the crowd there.
  born(name, n) { const g = this.groups.get(name); this.egg.beat = 1; if (!g) return; g.hatch = 3; g.guests = clamp(1 + Math.round(Math.log10(Math.max(1, n))), 1, 7); }
  evolve(name, stage) { // a bigger creature: new ground, and everything else shrinks a step
    this.wipe = { from: this.ground, t: 0 }; this.ground = stage % GROUNDS.length; this.zoomTo += Math.log(1 / STEP); this.egg.beat = 2; this.egg.show = 0;
    this.wave = { r: 0, w: 70, push: 46, white: 0 }; for (let i = 0; i < 26; i++) this.bit(this.hx, this.hy, rnd(TAU), rnd(120, 420), rnd(3, 9), null);
  }
  mutate(names) { this.rings.push({ x: this.hx, y: this.hy, r: 0, names }); this.wave = { r: 0, w: 46, push: 14, white: 1.3 }; }
  pop(x, y, text) { this.pops.push({ x, y, text, t: 0 }); if (this.pops.length > 8) this.pops.shift(); }
  bit(x, y, a, v, r, home) { if (this.bits.length < 160) this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, home, t: 0 }); }
  // how large a kind looks on screen: true to scale, but never too small to notice
  seen(g) { return Math.max(g.size * this.cam.z, this.speck * Math.pow(this.cam.z, 0.62)); }

  // ---- the nest: meat heaped above the egg, larvae curled up below it
  // One for one while there are few; after that every factor of ten adds a handful.
  store(name, count, laps) { const s = this.stock[name]; s.to = count < 1 ? 0 : count <= 12 ? Math.floor(count) : 12 + 130 * (1 - Math.exp(-(laps - 1.08) / 15)); }
  heap(dt) {
    let reach = 0; for (const s of Object.values(this.stock)) {
      s.n += (s.to - s.n) * Math.min(1, dt * 3); if (Math.abs(s.to - s.n) < 0.02) s.n = s.to; const n = Math.ceil(s.n - 0.01), size = this.big * clamp(0.34 * Math.pow(Math.max(1, s.n) / 6, -0.34), 0.1, 0.34), from = this.big * s.from;
      while (s.items.length < n) s.items.push({ x: 0, y: 0, a: rnd(TAU), s: 0, w: rnd(4), jx: rnd(-0.16, 0.16), jy: rnd(-0.16, 0.16), fresh: true });
      let row = 0, slot = 0, r = from + size * 0.5, slots = Math.max(1, Math.floor(2.1 * r / (size * 0.86)));
      for (let i = 0; i < s.items.length; i++) {
        const q = s.items[i]; if (i < n) {
          if (slot >= slots) { row++; slot = 0; r += size * 0.8; slots = Math.max(1, Math.floor(2.1 * r / (size * 0.86))); }
          const side = slot % 2 ? -1 : 1, k = Math.ceil(slot / 2) * side + (row % 2 ? 0.5 : 0), a = s.at + k * size * 0.86 / r, tx = Math.cos(a) * r + q.jx * size, ty = Math.sin(a) * r + q.jy * size; slot++;
          if (q.fresh) { q.fresh = false; q.x = s.name === '@larva' ? 0 : tx * 1.5; q.y = s.name === '@larva' ? 0 : ty * 1.5; } const f = Math.min(1, dt * 6); q.x += (tx - q.x) * f; q.y += (ty - q.y) * f; q.s += (size - q.s) * f; reach = Math.max(reach, r + size * 0.6);
        } else q.s -= dt * size * 5;
      }
      s.items = s.items.filter((q, i) => i < n || q.s > 0.5);
    }
    const nest = Math.max(this.big * 0.62, reach + this.big * 0.08); this.nest = this.nest ? this.nest + (nest - this.nest) * Math.min(1, dt * 2) : nest;
  }
  drawNest() {
    const { x, dpr } = this, z = this.cam.z; for (const s of Object.values(this.stock)) for (const q of s.items) {
      const [sx, sy] = this.cam.see(this.hx + q.x, this.hy + q.y), size = q.s * z; if (sx < -size || sy < -size || sx > this.w + size || sy > this.h + size) continue; const grub = s.name === '@larva', walk = this.t * 2.2 + q.w, c = Math.cos(q.a) * dpr, d = Math.sin(q.a) * dpr;
      if (size > 64) { x.setTransform(c * size, d * size, -d * size, c * size, sx * dpr, sy * dpr); drawBug(x, s.name, walk * TAU / 4, grub ? INK : this.floor(), PALE); continue; }
      const px = [12, 24, 48, 64].find(v => v >= size) || 64, f = Bake.get(s.name, px, dpr, grub ? INK : this.floor(), PALE), k = size / px; x.setTransform(c * k, d * k, -d * k, c * k, sx * dpr, sy * dpr); x.drawImage(f[grub ? Math.floor(walk) & 3 : 0], -f.box / 2, -f.box / 2, f.box, f.box);
    }
    this.base(x);
  }
  // ---- the land you hold, out to a border that soldiers walk
  edge(a) { const d = this.dent(), r = this.extra.rival; let k = 0; if (d) { const q = Math.atan2(Math.sin(a - r.side), Math.cos(a - r.side)) / 0.42; k = d * Math.exp(-q * q); } return 1 + 0.05 * Math.sin(a * 5 + this.t * 0.2) + 0.03 * Math.sin(a * 9 - this.t * 0.13) - k; }
  drawLand() {
    const { x, w, h, hx, hy } = this; if (this.creep < 0.01) return;
    if (this.side) { // a cut through the ground: the surface, and the tunnels below it, lit from inside
      const s = hy + this.surface(), top = new Path2D(); for (let i = 0; i <= 60; i++) top.lineTo(i / 60 * w, s + 5 * Math.sin(i * 0.5) + 3 * Math.sin(i * 1.3)); const under = new Path2D(top); under.lineTo(w + 9, h + 9); under.lineTo(-9, h + 9); under.closePath(); if (!this.wipe) { x.fillStyle = this.earth(); x.fill(under); }
      this.drawUnder(x); x.save(); x.translate(hx, hy); this.colony.draw(x, this.colour(), this.spots.map((q, i) => [this.lines[i * 4] - hx, this.lines[i * 4 + 1] - hy, this.lines[i * 4 + 2]]), this.cam.z > 2.5); x.restore(); this.drawGlow(x); this.drawHalls(x); const thin = Math.pow(this.cam.z, 0.6); x.strokeStyle = PALE; x.lineWidth = 3.4 / thin; x.lineCap = 'round'; x.setLineDash([0.5, 10 / thin]); x.stroke(top); x.setLineDash([]); return;
    } const path = new Path2D(); for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU, r = this.edge(a); path.lineTo(hx + Math.cos(a) * r * this.landX, hy + Math.sin(a) * r * this.landY); } path.closePath();
    const wild = new Path2D(path); wild.rect(-9, -9, w + 18, h + 18); if (!this.wipe) { x.fillStyle = this.earth(); x.fill(wild, 'evenodd'); }
    if (!this.wipe) { x.save(); x.translate(hx, hy); this.colony.draw(x, this.floor(), this.spots.map((s, i) => [this.lines[i * 4] - hx, this.lines[i * 4 + 1] - hy, this.lines[i * 4 + 2]]), this.cam.z > 2.5); x.restore(); }
    this.drawUnder(x); this.drawGlow(x); this.drawHalls(x); const fine = Math.pow(this.cam.z, 0.6); x.strokeStyle = PALE; x.lineWidth = 3.4 / fine; x.setLineDash([0.5, 10 / fine]); x.lineCap = 'round'; x.stroke(path); x.setLineDash([]);
  }

  // ---- white things
  spawn(kind) {
    const side = rnd(TAU), S = this.big, size = [1, 1, 1, 1.5, 2][Math.floor(rnd(5))], p = { kind, size, x: this.hx + Math.cos(side) * (this.w / 2 + 50), y: this.hy + Math.sin(side) * (this.ry + 90), a: rnd(TAU), t: 0, hp: 1, life: rnd(24, 34), gone: false };
    const goal = rnd(TAU), far = rnd(0.55, 0.9); p.gx = this.hx + Math.cos(goal) * this.rx * far; p.gy = this.hy + Math.sin(goal) * this.ry * far;
    if (kind === 'meat') { p.r = S * (0.34 + 0.16 * size); p.v = Array.from({ length: 18 }, (_, i) => p.r * (0.82 + 0.16 * Math.sin(i * 1.05 + p.a) + rnd(0.1))); }
    if (kind === 'eggs') { p.r = S * 0.42; p.parts = Array.from({ length: Math.round(4 + size * 2) }, (_, i) => { const a = i * 2.4, r = S * 0.115 * Math.sqrt(i + 0.3); return { x: Math.cos(a) * r, y: Math.sin(a) * r, a: rnd(TAU), hp: 1 }; }); }
    if (kind === 'rival') { const n = Math.round(5 + size * 4), name = this.enemy || 'swarmling'; p.r = S * 0.75; p.name = name; p.parts = Array.from({ length: n }, () => ({ x: rnd(-1, 1) * S * 0.6, y: rnd(-1, 1) * S * 0.6, a: rnd(TAU), hp: 1, o: rnd(TAU), d: rnd(0.35, 1), w: rnd(TAU) })); p.life += 10; }
    if (kind === 'moth') { p.r = S * 0.34; p.size = 1; p.life = 16; }
    this.prey.push(p); return p;
  }
  finish(p) { p.gone = true; for (let i = 0; i < 10 + p.size * 6; i++) this.bit(p.x, p.y, rnd(TAU), rnd(40, 220), rnd(2, 5), true); }
  chew(dt) {
    const all = Math.max(6, this.bugs.length), S = this.big;
    for (const p of this.prey) {
      if (p.gone) continue; p.t += dt; const leaving = p.t > p.life;
      if (p.kind === 'moth') { p.a += Math.sin(p.t * 2.3 + p.life) * dt * 3.4; const pull = Math.atan2(this.hy - p.y, this.hx - p.x), far = Math.hypot((p.x - this.hx) / this.rx, (p.y - this.hy) / this.ry); if (far > 0.85 && !leaving) p.a = turnTo(p.a, pull, Math.min(1, dt * 5)); p.x += Math.cos(p.a) * 130 * dt; p.y += Math.sin(p.a) * 130 * dt; }
      else { if (leaving) { p.gx = this.hx + (p.gx - this.hx) * 1.04; p.gy = this.hy + (p.gy - this.hy) * 1.04; } const f = Math.min(1, dt * (p.kind === 'rival' ? 0.5 : 0.9)); p.x += (p.gx - p.x) * f; p.y += (p.gy - p.y) * f; if (p.kind === 'rival' && rnd() < dt * 0.4 && !leaving) { const a = rnd(TAU); p.gx = this.hx + Math.cos(a) * this.rx * rnd(0.5, 0.85); p.gy = this.hy + Math.sin(a) * this.ry * rnd(0.5, 0.85); } }
      if (leaving && (p.x < -120 || p.y < -160 || p.x > this.w + 120 || p.y > this.h + 160)) { p.gone = true; continue; }
      // who is touching it
      const near = []; let weight = 0; for (const b of this.bugs) { const dx = b.x - p.x, dy = b.y - p.y, r = p.r + b.g.size * 0.3; if (dx * dx + dy * dy < r * r) { near.push(b); weight += 1; } }
      if (!near.length) continue; const rate = clamp(weight / (all * 0.3), 0.12, 1) / (0.75 + 0.45 * p.size) * dt, one = () => near[Math.floor(rnd(near.length))];
      if (p.kind === 'meat') {
        for (let i = 0; i < 9; i++) { const b = one(), k = Math.floor((((Math.atan2(b.y - p.y, b.x - p.x) - p.a) / TAU) % 1 + 1) % 1 * p.v.length); p.v[k] = Math.max(0, p.v[k] - p.r * rate * p.v.length / 9 * rnd(0.6, 1.4)); }
        p.hp = p.v.reduce((a, v) => a + v * v, 0) / (p.v.length * p.r * p.r * 0.75); if (rnd() < 0.35) { const b = one(); this.bit(b.x, b.y, rnd(TAU), rnd(20, 90), rnd(1.5, 3.5), true); } if (p.hp < 0.16) this.finish(p);
      } else if (p.kind === 'moth') { p.hp -= rate * 2.4; if (p.hp <= 0) this.finish(p); }
      else {
        let left = 0; const damage = rate * p.parts.length; let pick = p.parts.filter(q => q.hp > 0).sort((a, b) => a.hp - b.hp)[0]; if (pick) { pick.hp -= damage; if (pick.hp <= 0) for (let i = 0; i < 4; i++) this.bit(p.x + pick.x, p.y + pick.y, rnd(TAU), rnd(40, 160), rnd(2, 4), true); }
        for (const q of p.parts) if (q.hp > 0) left++; if (!left) this.finish(p);
      }
    }
    this.prey = this.prey.filter(p => !p.gone);
    this.next -= dt; if (this.next <= 0 && this.bugs.length) { this.next = rnd(5, 11); if (this.prey.length < 3) { const l = this.kinds; this.spawn(l[Math.floor(rnd(l.length))]); } }
    // rivals mill about, and turn on whoever is biting them
    for (const p of this.prey) if (p.kind === 'rival') for (const q of p.parts) { q.o += dt * 0.7; const gx = Math.cos(q.o) * q.d * S * 0.75, gy = Math.sin(q.o * 1.3) * q.d * S * 0.75; const dx = gx - q.x, dy = gy - q.y; q.x += dx * Math.min(1, dt * 1.6); q.y += dy * Math.min(1, dt * 1.6); q.a = turnTo(q.a, Math.atan2(dy, dx), Math.min(1, dt * 5)); q.w += dt * 9; }
  }

  // ---- the bugs
  spawnBug(g, fromEgg) {
    const a = rnd(TAU), job = rnd(), alone = this.groups.size < 3; let role = g.odd ? 'roam' : 'room';
    if (g.odd) role = 'roam'; else if (g.army) role = job < 0.7 ? 'patrol' : 'room'; else if (g.age === 0 && !alone) role = job < 0.6 ? 'roam' : 'room'; else role = job < 0.14 ? 'forage' : job < 0.44 ? 'walk' : job < 0.66 ? 'hunt' : 'room';
    const b = { g, role, x: this.hx + Math.cos(a) * 6, y: this.hy + Math.sin(a) * 6, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, a, s: 0, u: rnd(), o: rnd(TAU), way: rnd() < 0.86 ? 1 : -1, agile: rnd(1.6, 4.2), walk: rnd(4), wob: rnd(TAU), line: Math.floor(rnd(3)), f: rnd(), out: rnd() < 0.5, full: false, white: 0, to: null, stay: 0, guest: false, t: 0 };
    if (!fromEgg) { const hand = this.hand; this.hand = null; const [x, y] = this.heading(b, 0); this.hand = hand; b.x = x; b.y = y; b.vx = b.vy = 0; } return b;
  }
  populate(dt) {
    const have = new Map(); for (const b of this.bugs) if (!b.dying && !b.guest) have.set(b.g, (have.get(b.g) || 0) + 1);
    for (const g of this.groups.values()) {
      const n = have.get(g) || 0, egg = g.hatch > 0 || this.flood; g.hatch -= dt; if (!egg && g.want && !g.odd && !this.colony.room(g.name)) continue; // its chamber is not dug yet
      const add = Math.max(0, Math.min(g.want - n, egg ? 6 : 10)); for (let i = 0; i < add; i++) this.bugs.push(this.spawnBug(g, egg)); g.guests = Math.max(0, g.guests - add);
      if (egg && !add && g.guests > 0 && (g.wait = (g.wait || 0) - dt) <= 0) { g.wait = 0.09; g.guests--; const b = this.spawnBug(g, true); b.guest = true; b.role = 'room'; this.bugs.push(b); }
      for (let i = 0, over = Math.min(n - g.want, 6); i < over; i++) { const b = this.bugs.find(q => q.g === g && !q.dying && !q.guest); if (b) b.dying = true; }
      if (!g.want && !n && g.dust < 1 && !g.dustTo) this.groups.delete(g.name);
    }
    for (const b of this.bugs) if (b.guest) { b.t += dt; const c = this.colony.room(b.g.name); if (b.t > 7 || (b.t > 0.8 && c && Math.hypot(b.x - this.hx - c.x, b.y - this.hy - c.y) < Math.max(14, c.r * 0.8))) b.dying = true; }
  }
  // a colony that was already here when the page opened is found in place, not hatched all over again
  arrive() {
    this.settled = true; this.creep = this.creepTo; this.land(); this.nest = 0; for (const s of Object.values(this.stock)) { s.n = s.to; for (let i = 0; i < 24; i++) this.heap(0.2); }
    for (const g of this.groups.values()) { g.size = g.sizeTo; g.hatch = g.guests = 0; } const wants = this.wants(); for (let i = 0; i < 320; i++) this.colony.update(0.05, wants, this.landX, this.landY, this.nest, true);
    this.fit(); this.bugs = []; for (const g of this.groups.values()) { g.dust = g.dustTo; g.front = g.dust * 1.5 + 80; for (let i = 0; i < g.want; i++) { const b = this.spawnBug(g, false); b.s = 1; this.bugs.push(b); } }
  }
  land() { this.landX = this.side ? this.w * 0.49 : this.creep * this.w * 0.5; this.landY = this.side ? this.ry + 6 : this.creep * (this.ry + 6); this.colony.side = this.side ? this.surface() : null; }
  // each kind asks for the ground its crowd needs
  wants() {
    const l = []; for (const h of this.extra.halls || []) if (this.groups.has(h.by)) l.push({ name: '#' + h.k, army: false, makes: h.by, area: Math.PI * Math.pow(this.big * 0.42, 2) }); for (const g of this.groups.values()) if (!g.odd && (g.want || g.dustTo > 1)) l.push({ name: g.name, army: g.army, makes: g.makes, area: (g.want * (g.army ? 0.3 : g.age === 0 && this.groups.size > 2 ? 0.5 : 0.9) + g.dustTo * (g.army ? 0.4 : 0.75)) * foot(Math.max(this.speck, g.sizeTo)) * 1.15 + 60 }); return l;
  }

  // where a bug is heading: x, y, and how fast it may go
  heading(b, dt) {
    const g = b.g, size = g.size, { hx, hy, colony } = this, c = colony.room(g.name), top = 60 + 1500 / (size + 9);
    if (this.hand) { const r = this.gather.r * Math.sqrt(b.u); b.o += b.way * dt * 0.4; return [this.gather.x + Math.cos(b.o) * r, this.gather.y + Math.sin(b.o) * r, top + 170]; }
    if (this.form && this.form.k > 0.25 && !g.odd) { const q = this.shapeAt(this.form.shape, (b.u * 7.31 + b.f * 0.0 + b.wob) % 1, (b.wob * 1.7) % 1, b.u); return [hx + q[0], hy + q[1], top + 120]; }
    if (b.role === 'patrol') { b.o += b.way * dt * 46 / Math.max(60, this.landX); const e = this.edge(b.o); if (this.side) return [hx + Math.cos(b.o) * this.w * 0.55, hy + this.surface() - size * 0.45, top]; return [hx + Math.cos(b.o) * e * this.landX, hy + Math.sin(b.o) * e * this.landY, top]; }
    if (b.role === 'hunt' && this.raid) { const q = this.raid, d = q.r * (0.5 + 0.7 * b.u) + size * 0.5; b.o += b.way * dt * 0.5; return [q.x + Math.cos(b.o) * d, q.y + Math.sin(b.o) * d, top + 60]; }
    // along a line or a path, keeping to one side, and home again
    const lane = (at, len) => { b.f += (b.out ? 1 : -1) * dt * Math.min(top * 0.62, 62) / Math.max(30, len); if (b.f > 1) { b.f = 1; b.out = false; } else if (b.f < 0) { b.f = 0; b.out = true; } const p = at(b.f), l = Math.hypot(p.dx, p.dy) || 1, side = (b.out ? 1 : -1) * (2 + size * 0.34) + Math.sin(this.t * 1.7 + b.wob) * 3; return [hx + p.x - p.dy / l * side, hy + p.y + p.dx / l * side, top]; };
    if (b.role === 'forage') { const i = b.line * 4, ex = this.lines[i] - hx, ey = this.lines[i + 1] - hy; if (this.lines[i + 2] > 0.25) { b.full = !b.out; return lane(f => ({ x: ex * (0.12 + 0.88 * f), y: ey * (0.12 + 0.88 * f), dx: ex, dy: ey }), Math.hypot(ex, ey)); } b.full = false; }
    if (c && b.role === 'walk') { b.full = (g.makes === 'meat' && b.out) || (!b.out && /~nurse/.test(g.skin)); return lane(f => colony.along(c, f), c.len); }
    if (b.role === 'roam') { // the giants go from chamber to chamber
      b.stay -= dt; if (!b.to || !colony.room(b.to) || b.stay < 0) { const l = [...colony.rooms.values()].filter(q => !q.army && q.name[0] !== '#'); b.to = l.length ? l[Math.floor(rnd(l.length))].name : null; b.stay = rnd(7, 16); }
      const q = b.to && colony.room(b.to); if (q) { b.o += b.way * dt * 0.35; const r = q.r * 0.8 * Math.sqrt(b.u); return [hx + q.x + Math.cos(b.o) * r, hy + q.y + Math.sin(b.o) * r, top * 0.8]; }
    }
    if (!c) return [hx + Math.cos(b.o) * this.nest * 1.3, hy + Math.sin(b.o) * this.nest * 1.3, top];
    const r = Math.max(4, c.r * Math.sqrt(clamp(b.u + Math.sin(this.t * 0.8 + b.wob) * 0.1, 0, 1)) - size * 0.1); b.o += b.way * dt * (0.12 + 16 / (r + 30)); return [hx + c.x + Math.cos(b.o) * r, hy + c.y + Math.sin(b.o) * r, top];
  }
  move(dt) {
    this.colony.update(dt, this.wants(), this.landX, this.landY, this.nest); this.reach(dt);
    const G = this.extra.giant; if (G && G.will === 'hunt' && !this.side) { const [gx, gy] = this.giantAt(), q = this.big_ || (this.big_ = { kind: 'giant', t: 9, life: 1e9, gone: false }); q.x = gx; q.y = gy; q.r = this.big * 0.85; q.gone = this.t % 70 > 44; if (!q.gone && !this.raid) this.raid = q; } else if (this.big_) this.big_.gone = true;
    if (this.raid && this.raid.gone) this.raid = null; if (!this.raid) this.raid = this.prey.find(p => p.kind !== 'moth' && p.t > 2 && p.t < p.life) || null;
    const hx0 = this.hx, hy0 = this.hy, hole = this.nest;
    for (const b of this.bugs) {
      const g = b.g, [tx, ty, top] = this.heading(b, dt), dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1, v = Math.min(top, d * 2.6), k = Math.min(1, dt * b.agile * (this.hand ? 1.7 : 1)); b.vx += (dx / d * v - b.vx) * k; b.vy += (dy / d * v - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 3) b.a = turnTo(b.a, Math.atan2(b.vy, b.vx), Math.min(1, dt * 7)); b.walk += sp * dt / (g.size * 0.13 + 1.2);
      b.s = b.dying ? b.s - dt * 3 : Math.min(1, b.s + dt * 3.4); if (b.white > 0) b.white -= dt;
    }
    // the big ones give each other room, and nobody sits on the egg
    const large = this.bugs.filter(b => b.g.size > 22 && b.role !== 'forage'), keep = hole * 1.02;
    for (let i = 0; i < large.length; i++) {
      const a = large[i]; for (let j = i + 1; j < large.length; j++) { const b = large[j], dx = b.x - a.x, dy = b.y - a.y, room = (a.g.size + b.g.size) * 0.46, d2 = dx * dx + dy * dy; if (d2 < room * room && d2 > 0.01) { const d = Math.sqrt(d2), push = (room - d) * Math.min(1, dt * 9), ra = b.g.size / (a.g.size + b.g.size); a.x -= dx / d * push * ra; a.y -= dy / d * push * ra; b.x += dx / d * push * (1 - ra); b.y += dy / d * push * (1 - ra); } }
      const ex2 = a.x - hx0, ey2 = a.y - hy0, d = Math.hypot(ex2, ey2) || 1, far = keep + a.g.size * 0.34; if (d < far && a.s >= 1) { const push = (far - d) * Math.min(1, dt * 6); a.x += ex2 / d * push; a.y += ey2 / d * push; }
    }
    if (this.bugs.some(b => b.dying && b.s <= 0)) this.bugs = this.bugs.filter(b => !b.dying || b.s > 0);
  }

  // the finger, the hunt, and the lines out to where the food is
  reach(dt) {
    const q = this.gather, area = this.bugs.reduce((a, b) => a + b.g.size * b.g.size * 0.36, 0) + [...this.groups.values()].reduce((a, g) => a + g.dust * foot(Math.max(this.speck, g.size)), 0); if (this.hand) { const f = q.k < 0.05 ? 1 : Math.min(1, dt * 8); q.x += (this.hand.x - q.x) * f; q.y += (this.hand.y - q.y) * f; } q.r = Math.min(Math.min(this.w, this.h) * 0.36, Math.sqrt(area * 1.7 / Math.PI) + 20); q.k = clamp(q.k + (this.hand ? dt * 0.9 : -dt * 0.8), 0, 1);
    const h = this.hunt; if (h.p && h.p.gone) h.p = null; if (!h.p && h.k < 0.02 && this.raid) h.p = this.raid; if (h.p) { h.x = h.p.x; h.y = h.p.y; h.r = h.p.r; } h.k = clamp(h.k + (h.p ? dt * 0.5 : -dt * 0.65), 0, 1);
    this.spots.forEach((s, i) => { const l = this.lines; s.t -= dt; if (s.t < 0) { s.a = rnd(TAU); s.t = rnd(16, 30); } l[i * 4 + 2] = clamp(l[i * 4 + 2] + (s.t < 3 ? -dt * 0.42 : dt * 0.3), 0, 1); if (l[i * 4 + 2] < 0.02 || s.shown === s.a) { s.shown = s.a; l[i * 4] = this.hx + Math.cos(s.a) * (this.w / 2 + 40) * s.r; l[i * 4 + 1] = this.side ? this.hy + this.surface() : this.hy + Math.sin(s.a) * (this.ry + 70) * s.r; } });
  }
  // as many as this device keeps up with: grow while every frame is on time, back off when they are not
  keepUp(real) {
    const p = this.pace; if (!this.dust.ok || real > 0.25 || document.hidden) { p.ms.length = 0; p.sum = 0; return; } p.ms.push(real * 1000); p.wait -= real; p.sum += real; if (p.sum < 1.2 || p.ms.length < 12) return; p.sum = 0;
    const sorted = p.ms.slice().sort((a, b) => a - b), beat = clamp(sorted[Math.floor(sorted.length / 5)], 4, 17.5), late = sorted.filter(m => m > Math.max(20, beat * 1.5)).length / sorted.length, mean = sorted.reduce((a, m) => a + m, 0) / sorted.length; p.ms.length = 0; this.fps = 1000 / mean; if (p.wait > 0) return;
    if (late > 0.12 || mean > 20) { this.ceiling = this.budget = Math.max(15000, Math.min(this.budget, this.dust.drawn * 1.1) * clamp(15 / mean, 0.3, 0.72)); p.wait = 2.5; p.t = this.t; } else if (late < 0.05 && this.asked > this.budget && (this.budget * 1.3 < this.ceiling || this.t - p.t > 300)) { this.budget = Math.min(1e6, this.budget * 1.3); if (this.t - p.t > 300) this.ceiling = 1e6; p.wait = 0.5; } else return;
    try { localStorage.setItem('swarm-to-scale:crowd', String(Math.round(this.budget))); } catch (e) { }
  }

  step(dt) {
    if (!this.w) return; this.keepUp(dt); const real = Math.min(dt, 0.05); this.cam.step(real); this.trail(real); this.shape(real); dt = real * (this.calm ? 0.45 : 1) * Math.pow(this.cam.z, -0.72); this.t += dt; const start = performance.now();
    if (!this.settled && this.groups.size) this.arrive();
    this.populate(dt); const e = Math.min(1, dt * 2.6); for (const g of this.groups.values()) {
      g.size += (g.sizeTo - g.size) * e; g.dust = g.dustTo > g.dust ? Math.min(g.dustTo, g.dust + Math.max(20, (g.dustTo - g.dust) * 1.7, g.dustTo * 0.08) * dt) : g.dust + (g.dustTo - g.dust) * Math.min(1, dt * 2);
      const full = g.dust * 1.5 + 80; g.front = Math.min(full, Math.max(g.front, g.dust * 0.8) + (full * 0.5 + 60) * dt);
    }
    if (this.wave) { this.wave.r += dt * 620; if (this.wave.r > Math.hypot(this.w, this.h) * 0.75) this.wave = null; }
    this.zoom += (this.zoomTo - this.zoom) * e; this.zoomTo += dt * 0.012; this.creep += (this.creepTo - this.creep) * Math.min(1, dt); if (this.wipe && (this.wipe.t += dt / 0.9) >= 1) this.wipe = null;
    const g = this.egg; g.beat = Math.max(0, g.beat - dt * 2.4); g.show = Math.min(1, g.show + dt * 1.6);
    this.land(); this.heap(dt); this.move(dt); this.chew(dt);
    for (const b of this.bits) { b.t += dt; const pull = b.home ? clamp((b.t - 0.25) * 5, 0, 14) : 0; if (pull) { b.vx += ((this.hx - b.x) * 5 - b.vx) * Math.min(1, dt * pull); b.vy += ((this.hy - b.y) * 5 - b.vy) * Math.min(1, dt * pull); } else { b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; if (b.home && Math.hypot(b.x - this.hx, b.y - this.hy) < 18) { b.t = 9; g.beat = Math.max(g.beat, 0.45); } }
    this.bits = this.bits.filter(b => b.t < (b.home ? 1.6 : 0.8)); for (const p of this.pops) p.t += real; this.pops = this.pops.filter(p => p.t < 2.2);
    for (const r of this.rings) { const was = r.r; r.r += dt * 620; for (const b of this.bugs) if (r.names.includes(b.g.name)) { const d = Math.hypot(b.x - r.x, b.y - r.y); if (d >= was && d < r.r) b.white = 0.28; } } this.rings = this.rings.filter(r => r.r < Math.max(this.w, this.h));
    this.draw();
    // if this machine is slow, draw fewer bugs
    const ms = performance.now() - start; this.ms = (this.ms || ms) * 0.95 + ms * 0.05; if (this.ms > 11 && this.load > 0.35 && this.t - this.slow > 2) { this.load *= 0.8; this.slow = this.t; }
  }

  // everything on the ground is drawn in its own coordinates, through the camera
  base(x) { const { dpr, w, h, cam } = this, k = dpr * cam.z; x.setTransform(k, 0, 0, k, (w / 2 - cam.x * cam.z) * dpr, (h / 2 - cam.y * cam.z) * dpr); }
  draw() {
    const { w, h, dpr, hx, hy } = this, z = this.cam.z; let x = this.x = this.back; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalAlpha = 1;
    x.fillStyle = this.shade(GROUNDS[this.wipe ? this.wipe.from : this.ground]); x.fillRect(0, 0, w, h); this.base(x);
    if (this.wipe) { const k = this.wipe.t; x.fillStyle = this.colour(); x.beginPath(); x.arc(hx, hy, k * k * (3 - 2 * k) * Math.hypot(w, h) * 0.75, 0, TAU); x.fill(); }
    this.drawLand();
    // specks on the ground slide towards the middle as the swarm outgrows the place
    x.fillStyle = x.strokeStyle = 'rgba(0,0,0,.1)'; const kind = this.extra.ground || 0, far = Math.hypot(w, h) * 0.6; for (const m of this.marks) { const l = ((m.l * 3.2 - this.zoom) % 3.2 + 3.2) % 3.2, r = far * Math.exp(l - 3.2), s = m.s * (1 + r * 0.011) / Math.sqrt(z); const px = hx + Math.cos(m.a) * r, py = hy + Math.sin(m.a) * r; this.mark(x, px, py, s, m, kind); }

    this.drawVisitors(x); for (const p of this.prey) this.drawPrey(p);
    const groups = [...this.groups.values()].sort((a, b) => a.size - b.size); if (this.dust.ok) this.dust.draw(this, groups);
    x = this.x = this.front; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const by = new Map(groups.map(g => [g, []])); for (const b of this.bugs) { const l = by.get(b.g); if (l) l.push(b); }
    this.drawNest();
    let egged = false; for (const g of groups) { if (!egged && g.size > this.big * 0.2) { this.drawEgg(); egged = true; } this.drawGroup(g, by.get(g)); } if (!egged) this.drawEgg();

    this.base(x); this.drawEyed(x); x.fillStyle = PALE; for (const b of this.bits) { x.beginPath(); x.arc(b.x, b.y, b.r * (b.home ? 1 : 1 - b.t / 0.8), 0, TAU); x.fill(); }
    x.strokeStyle = PALE; for (const r of this.rings) { x.globalAlpha = clamp(1 - r.r / Math.max(w, h), 0, 1); x.lineWidth = 5 / z; x.beginPath(); x.arc(r.x, r.y, r.r, 0, TAU); x.stroke(); } x.globalAlpha = 1;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = PALE; x.fillStyle = INK; this.drawWeather(x); x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = PALE; x.fillStyle = INK; this.drawNames();
    for (const p of this.pops) { const k = p.t / 2.2, y = clamp(p.y, 130, h - 170) - 46 * (1 - Math.pow(1 - k, 3)), px = clamp(p.x, 84, w - 84); x.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; x.font = '750 21px "Swarm Sans", sans-serif'; x.lineWidth = 6; x.strokeText(p.text, px, y); x.fillText(p.text, px, y); } x.globalAlpha = 1;
  }
  // a little closer in, chambers and stores say what they are
  drawNames() {
    const { x, cam } = this, on = clamp((cam.z - 1.25) * 3, 0, 1); if (!on) return; x.globalAlpha = on;
    const put = (wx, wy, r, name, sum) => { const [sx, sy] = cam.see(wx, wy), R = r * cam.z; if (R < 30 || R > this.w * 1.1 || sx < -60 || sy < -20 || sx > this.w + 60 || sy > this.h + 20) return; const size = clamp(R * 0.3, 14, 24); x.lineWidth = size * 0.34; x.font = `800 ${size}px "Swarm Sans", sans-serif`; x.strokeText(name, sx, sy); x.fillText(name, sx, sy); x.font = `650 ${size * 0.8}px "Swarm Sans", sans-serif`; x.strokeText(sum, sx, sy + size * 1.02); x.fillText(sum, sx, sy + size * 1.02); };
    for (const g of this.groups.values()) { const c = this.colony.room(g.name); if (c && g.label && !g.odd) put(this.hx + c.x, this.hy + c.y, c.r, g.label, g.sum); }
    for (const s of Object.values(this.stock)) if (s.items.length > 3 && s.sum) put(this.hx + Math.cos(s.at) * this.nest * 0.85, this.hy, this.nest * 0.45, s.label, s.sum); x.globalAlpha = 1;
  }
  // the chamber in the middle of the view
  lookingAt() { let best = null, near = Infinity; for (const c of this.colony.rooms.values()) { const d = Math.hypot(this.hx + c.x - this.cam.x, this.hy + c.y - this.cam.y) - c.r; if (d < near) { near = d; best = c.name; } } const nest = Math.hypot(this.hx - this.cam.x, this.hy - this.cam.y) - this.nest; return nest < near ? 'nest' : best; }

  drawGroup(g, list) {
    if (!list || !list.length) return; const { x, dpr, cam, w, h } = this, z = cam.z, size = g.size * z, hal = this.floor(), near = z > 1.05 ? 1 - clamp((size - 230) / 200, 0, 1) : 1; if (near <= 0) return; x.globalAlpha = near; // look past the giants to see the small
    if (size < (this.dust.ok ? 7 : 10.5)) { // too small for legs: every one is a short stroke, all drawn at once
      this.base(x); const s0 = g.size; x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = Math.max(1.3 / z, s0 * 0.3); x.beginPath(); for (const b of list) { const l = s0 * 0.42 * b.s, c = Math.cos(b.a) * l, s = Math.sin(b.a) * l; x.moveTo(b.x - c, b.y - s); x.lineTo(b.x + c, b.y + s); } x.stroke();
      if (size > 6) { x.lineWidth = 0.7 / z; x.beginPath(); for (const b of list) { const c = Math.cos(b.a), s = Math.sin(b.a), l = s0 * 0.4, k = Math.sin(b.walk * 2) * 0.25 * s0; x.moveTo(b.x - s * l + c * k, b.y + c * l + s * k); x.lineTo(b.x + s * l - c * k, b.y - c * l - s * k); } x.stroke(); }
    } else {
      const px = [12, 16, 24, 32, 48, 64, 96, 128].find(v => v >= size * 0.95), ink = px && Bake.get(g.skin, px, dpr, g.light ? PALE : INK, g.light ? INK : PALE, hal); let pale = null;
      for (const b of list) {
        const sx = (b.x - cam.x) * z + w / 2, sy = (b.y - cam.y) * z + h / 2; if (sx < -size || sy < -size || sx > w + size || sy > h + size) continue; const s = (b.s < 1 && !b.dying ? b.s * (1.9 - 0.9 * b.s) : Math.max(0.01, b.s)) * dpr * (px ? size / px : size), c = Math.cos(b.a) * s, q = Math.sin(b.a) * s;
        if (!px) { x.setTransform(c, q, -q, c, sx * dpr, sy * dpr); drawBug(x, g.skin, b.walk * TAU / 4, b.white > 0 || g.light ? PALE : INK, b.white > 0 || g.light ? INK : PALE); continue; } // close enough to draw properly
        const f = b.white > 0 ? pale || (pale = Bake.get(g.skin, px, dpr, PALE, INK, hal)) : ink, half = f.box / 2; x.setTransform(c, q, -q, c, sx * dpr, sy * dpr); x.drawImage(f[Math.floor(b.walk) & 3], -half, -half, f.box, f.box);
      }
      this.base(x);
    }
    // looked at closely, nurses carry larvae and drones carry meat
    if (this.extra.close && size > 15 && !g.odd) { const what = /~nurse/.test(g.skin) ? '@larva' : '@meat', q = Math.max(6, size * 0.34), at = [12, 24, 48].find(v => v >= q) || 48, f = Bake.get(what, at, dpr, what === '@larva' ? INK : hal, PALE); for (const b of list) if (b.full) { const d = size * 0.56, sx = (b.x - cam.x) * z + w / 2 + Math.cos(b.a) * d, sy = (b.y - cam.y) * z + h / 2 + Math.sin(b.a) * d, k = q / at * dpr, c = Math.cos(b.a) * k, s = Math.sin(b.a) * k; x.setTransform(c, s, -s, c, sx * dpr, sy * dpr); x.drawImage(f[0], -f.box / 2, -f.box / 2, f.box, f.box); } this.base(x); x.globalAlpha = 1; return; }
    x.fillStyle = PALE; x.beginPath(); for (const b of list) if (b.full) { const d = g.size * 0.5 + 1 / z, r = Math.max(1.7 / z, g.size * 0.13), cx = b.x + Math.cos(b.a) * d, cy = b.y + Math.sin(b.a) * d; x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, TAU); } x.fill(); x.globalAlpha = 1;
  }

  drawPrey(p) {
    const { x, dpr } = this, z = this.cam.z; x.save(); x.translate(p.x, p.y); x.fillStyle = PALE;
    if (p.kind === 'meat') {
      x.rotate(p.a); const n = p.v.length, at = i => { const r = p.v[(i + n) % n], a = (i + 0.5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }; x.beginPath(); for (let i = 0; i <= n; i++) { const [ax, ay] = at(i), [bx, by] = at(i + 1); i ? x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2) : x.moveTo((ax + bx) / 2, (ay + by) / 2); } x.fill(); if (p.hp > 0.6) { x.strokeStyle = this.colour(); x.lineWidth = p.r * 0.13; x.beginPath(); x.arc(p.r * 0.2, -p.r * 0.12, p.r * 0.23, 0, TAU); x.stroke(); }
    } else if (p.kind === 'eggs') { for (const q of p.parts) if (q.hp > 0) { x.beginPath(); x.ellipse(q.x * 1.25, q.y * 1.25, this.big * 0.125, this.big * 0.095, q.a, 0, TAU); x.fill(); x.fillStyle = INK; x.beginPath(); x.arc(q.x * 1.25, q.y * 1.25, this.big * 0.022, 0, TAU); x.fill(); x.fillStyle = PALE; } }
    else {
      const moth = p.kind === 'moth', name = moth ? 'moth' : p.name, size = this.big * (moth ? 0.62 : 0.46), big = size * z > 100, px = moth ? 96 : 64, f = big ? null : Bake.get(name, px, dpr, PALE, INK);
      const one = (qx, qy, a, walk) => { x.save(); x.translate(qx, qy); x.rotate(a); if (big) { x.scale(size, size); drawBug(x, name, walk * TAU / 4, PALE, INK); } else { x.scale(size / px, size / px); x.drawImage(f[Math.floor(walk) & 3], -f.box / 2, -f.box / 2, f.box, f.box); } x.restore(); }; if (moth) one(0, 0, p.a, p.t * 16); else for (const q of p.parts) if (q.hp > 0) one(q.x, q.y, q.a, q.w);
    }
    x.restore();
  }

  drawEgg() {
    const e = this.egg, { x } = this; if (!e.name) return; this.base(x);
    const grow = 0.62 + 0.38 * e.part, R = this.big * 0.5 * grow * (e.show * (1.7 - 0.7 * e.show)) * (1 + 0.1 * e.beat), shake = e.ready ? Math.sin(this.t * 26) * 0.1 * Math.max(0, Math.sin(this.t * 3.1)) : Math.sin(this.t * 1.3) * 0.025;
    x.save(); x.translate(this.hx, this.hy); x.rotate(shake); x.fillStyle = PALE; x.beginPath(); x.moveTo(0, -R * 1.22); x.bezierCurveTo(R * 0.72, -R * 1.22, R * 0.95, -R * 0.1, R * 0.95, R * 0.25); x.bezierCurveTo(R * 0.95, R * 0.78, R * 0.52, R, 0, R); x.bezierCurveTo(-R * 0.52, R, -R * 0.95, R * 0.78, -R * 0.95, R * 0.25); x.bezierCurveTo(-R * 0.95, -R * 0.1, -R * 0.72, -R * 1.22, 0, -R * 1.22); x.fill();
    const s = R * (0.45 + 0.85 * e.part); x.rotate(-Math.PI / 2 + Math.sin(this.t * 0.9) * 0.12); x.scale(s, s); x.globalAlpha = 0.25 + 0.75 * e.part; if (s > 1) drawBug(x, e.name, this.t * (e.ready ? 9 : 2), INK, PALE); x.restore(); x.globalAlpha = 1;
  }
}
