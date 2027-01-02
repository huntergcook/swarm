// The swarm on screen. One flat colour, black bugs, and one rule: black eats white.
// It is a picture of the game, not a way to play it: the swarm forages and hunts by itself,
// and nothing that happens here changes a number.
// Every kind is somewhat bigger than the one before it, and nobody changes size because something new
// has hatched (see sizes in colony.js). A new kind needs a bigger room, wider tunnels and more land,
// and the view steps back to take all of that in.
// Zoom in and it runs the other way: ants become giants, and time slows so you can watch them.

const GROUNDS = ['#f2b632', '#ef8a3e', '#ea6f5c', '#e0769f', '#ab84da', '#7896ec', '#4baada', '#37b5a2', '#72bb58', '#bccd3f'];
const WILDS = ['#dfa01f', '#dc7528', '#d55946', '#cc608b', '#966cc9', '#6281dc', '#3696c7', '#26a08d', '#5ea644', '#a6b82e']; // the same earth a shade darker: dug out, or past the border
// bugs with a mind of their own, by age of the kind: with the crowd drawn by the graphics card, and without
const CAPS = { chain: [60, 90, 60], army: [8, 18] }, CAPS_ALONE = { chain: [40, 120, 260, 420, 700], army: [8, 24, 60] };
// one for one up to here; past it, twice as many on screen for every five times as many in the swarm
const EACH = 900, due = (count, laps) => count <= EACH ? count : EACH * Math.pow(10, Math.min(14, (laps - Math.log10(EACH)) * 0.46));
// the ground one bug takes when they stand shoulder to shoulder
const foot = (size) => size >= 7 ? 0.27 * size * size : Math.max(0.5, 0.3 * size * size);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const turnTo = (a, b, f) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + d * f; };

const RIM = 96, BIG = 54, REACH = 300; // directions the border is worked out for; the newest creature at full size; and what the border is measured in
// how much of a room is taken up when it is full: the small stand closer than the large
const packed = size => clamp(1.02 - size / 78, 0.38, 0.96);

class Field {
  // three layers: the ground and what lies on it, the crowd, and the bugs you can tell apart
  constructor(canvas, crowd, front) {
    this.cv = canvas; this.x = this.back = canvas.getContext('2d', { alpha: false }); this.fv = front; this.front = front.getContext('2d'); this.dust = new Dust(crowd); canvas = front;
    this.colony = new Colony(); this.hx = this.hy = 0; this.big = BIG; this.nest = NEST; this.landX = this.landY = REACH; this.span = 200; this.scale = 1; this.jobs = []; this.trails = []; this.greet = 0; this.wave = null; this.budget = 160000; this.ceiling = CROWD_MOST; this.pace = { ms: [], sum: 0, t: 0, wait: 2 };
    try { this.budget = clamp(+localStorage.getItem('swarm-to-scale:crowd3') || 160000, 15000, CROWD_MOST); } catch (e) { } this.t = 0; this.w = this.h = 0;
    this.groups = new Map(); this.bugs = []; this.prey = []; this.bits = []; this.pops = []; this.rings = [];
    this.ground = 0; this.wipe = null; this.creep = this.creepTo = 0.76; this.egg = { name: null, part: 0, ready: false, beat: 0, show: 0 };
    this.raid = null; this.next = 4; this.load = 1; this.slow = 0; this.calm = false; this.kinds = ['meat'];
    this.stock = { meat: { name: '@meat', from: 0.63, at: Math.PI, n: 0, to: 0, items: [] }, larva: { name: '@larva', from: 0.63, at: 0, n: 0, to: 0, items: [] } }; this.rim = new Float32Array(RIM).fill(1); this.rimTo = new Float32Array(RIM).fill(1); this.rimFar = new Float32Array(RIM).fill(0.5);
    this.extra = {}; this.side = false; this.followed = null; this.onTap = () => { };
    this.cam = new Camera(canvas, { press: (p, by) => this.press(p, by), drag: p => this.drag(p), stop: () => this.lift(true), release: () => this.lift() }); this.down = null; this.eyed = null; this.onLook = this.onMove = () => { };
    // if the browser has thrown the pictures away, paint them again
    const again = () => { Bake.forget(); this.afresh(); }; for (const c of [this.cv, this.fv]) c.addEventListener('contextrestored', again); crowd.addEventListener('webglcontextrestored', again); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.staleLand = this.staleDug = this.relay = true; });
  }

  // The ground is the same size on every screen, and only the view of it differs.
  resize(w, h, dpr, top, bottom) {
    this.w = w; this.h = h; this.dpr = dpr; const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = this.fv.width = W; this.cv.height = this.fv.height = H; this.soft = null; }
    if (h - top - bottom < 250) { top *= 0.35; bottom *= 0.75; } this.open = [top, Math.max(top + 150, h - bottom)]; const free = this.open[1] - top, was = this.scale; this.scale = clamp(Math.min(w, free) * 0.14, 36, 88) / BIG; this.speck = this.speck || 2.6; this.roomy = clamp(w * h / 330000, 0.7, 2.4); this.relay = true; if (was !== this.scale) this.staleLand = this.staleDug = true;
    this.cam.max = this.dust.gl ? clamp(this.dust.max / (1.7 * 27 * dpr), 4.5, 16) * this.scale : 12; this.cam.size(w, h); this.aimed = null; this.aim();
  }
  afresh() { this.haste = true; this.paved = this.paving = this.sketch = this.spare_ = this.plates = this.pile = this.before = null; this.relay = true; }
  // Where the view rests: the whole of the land while that fits, and after that the newest room, with as much of the way back to the egg as there is space for.
  aim(now) {
    const { cam, colony, w, scale } = this; if (!w) return; const [top, end] = this.open; if (!colony.rooms.size) { cam.home = this.veer || { x: 0, y: -((top + end) / 2 - this.h / 2) / scale, z: scale }; cam.z0 = scale; cam.min = Math.min(cam.home.z, scale * 0.6) * 0.95; if (now) { cam.resting = true; cam.pin = null; cam.x = cam.home.x; cam.y = cam.home.y; cam.z = cam.zTo = cam.home.z; } return; } const fw = w - 16, fh = end - top, box = this.bounds(), W = box[2] - box[0], H = box[3] - box[1], fit = Math.min(fw / W, fh / H);
    const n = [...colony.rooms.values()].filter(c => !c.army && !c.hall && !c.gone).sort((a, b) => CHAIN.indexOf(b.name) - CHAIN.indexOf(a.name))[0] || { x: 0, y: 0, full: NEST }, R = n.full * 1.2 + 8, E = this.nest * 0.72, both = Math.min(fw / (Math.max(E, n.x + R) - Math.min(-E, n.x - R)), fh / (Math.max(E, n.y + R) - Math.min(-E, n.y - R))), tier = Math.max(0, CHAIN.indexOf(n.name)), one = scale * BIG / girth(tier), least = one * (0.53 + 0.014 * tier), z = clamp(fit, clamp(both, least, least * 1.2), one), axis = (i, room) => { const a = box[i], b = box[i + 2], half = room / z / 2, me = i ? n.y : n.x; if (b - a <= half * 2) return (a + b) / 2; const mid = (Math.min(-E, me - R) + Math.max(E, me + R)) / 2, lo = me + R - half, hi = me - R + half; return clamp(clamp(mid, Math.min(lo, hi), Math.max(lo, hi)), a + half, b - half); };
    const x = axis(0, fw), y = axis(1, fh) - ((top + end) / 2 - this.h / 2) / z, was = this.aimed; cam.land = box; cam.free = { w: fw, h: fh, dy: (top + end) / 2 - this.h / 2 }; cam.min = Math.min(z * 0.98, fit * 0.94); if (!now && !this.veer === !this.veered && was && Math.abs(z / was.z - 1) < 0.025 && Math.hypot(x - was.x, y - was.y) * z < 9) return; this.veered = this.veer; this.aimed = cam.home = this.veer || { x, y, z }; cam.z0 = z; if (this.veer) cam.min = Math.min(cam.min, this.veer.z * 0.95); if (now) { cam.resting = true; cam.pin = null; cam.x = x; cam.y = y; cam.z = cam.zTo = z; }
  }
  // how far the land goes: left, top, right, bottom
  bounds() {
    if (this.side) { let l = -this.nest, r = this.nest, b = this.nest; for (const c of this.colony.rooms.values()) { const q = c.full * 1.2 + 12; l = Math.min(l, c.x - q); r = Math.max(r, c.x + q); b = Math.max(b, c.y + q); } const m = 34 + 60 * (this.creep - 0.76) / 0.24; this.span = Math.max(-l, r) + m; return [l - m, this.surface() - 70, r + m, b + m]; }
    let l = 0, t = 0, r = 0, b = 0; for (let i = 0; i < RIM; i++) { const a = i / RIM * TAU, x = Math.cos(a) * this.rimFar[i] * REACH, y = Math.sin(a) * this.rimFar[i] * REACH; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } return [l - 18, t - 18, r + 18, b + 18];
  }

  // ---- a finger or a mouse on the ground
  // Hold still on an insect to read about it, tap something for more, drag to look around once you are closer in.
  // Nothing you do here moves anybody.
  press(p, by) { const d = this.down = { p, t: performance.now(), far: false, mode: by === 'mouse' ? 'none' : 'wait' }; this.followed = null; if (d.mode === 'wait') d.wait = setTimeout(() => { if (this.down !== d || d.mode !== 'wait') return; const it = this.at(p); d.mode = it ? 'look' : 'none'; this.onLook(it, p); }, 330); }
  // says whether the finger is busy with something other than moving the view
  drag(p) { const d = this.down; if (!d) return false; const far = Math.hypot(p[0] - d.p[0], p[1] - d.p[1]); if (far > 8) d.far = true; if (d.mode === 'wait' && far > 12) { d.mode = 'none'; this.onLook(null); } if (d.mode === 'look') { const it = this.at(p); if (it) this.onLook(it, p); } return d.mode === 'look'; }
  lift(stopped) { const d = this.down; if (d && !stopped && performance.now() - d.t < 300 && !d.far) this.onTap(d.p); this.down = null; if (d) { clearTimeout(d.wait); if (d.mode === 'look') this.onLook(null, null, !stopped); else if (d.mode === 'wait' || (stopped && d.mode !== 'none')) this.onLook(null); } }
  // what is at this point of the screen: { name, bug } for an insect, or the meat or the larvae
  at([sx, sy]) {
    const { cam } = this, x = cam.x + (sx - this.w / 2) / cam.z, y = cam.y + (sy - this.h / 2) / cam.z, dx = x - this.hx, dy = y - this.hy, d = Math.hypot(dx, dy); let best = null, near = 0; const odd = this.oddAt(x, y); if (odd) return odd;
    for (const b of this.bugs) { const s = this.seen(b.g) / cam.z; if (s * cam.z < 13 || b.dying) continue; const q = Math.hypot(b.x - x, b.y - y) / (s * 0.5 + 5 / cam.z), k = s * (1.3 - q); if (q < 1 && k > near) { near = k; best = b; } } if (best) return best.g.odd ? { what: best.g.name.slice(1), bug: best } : { name: best.g.name, bug: best };
    if (d < this.nest) return d > this.big * 0.6 && Math.abs(dx) > Math.abs(dy) * 0.4 ? { name: dx < 0 ? 'meat' : 'larva' } : null;
    let room = null, in_ = 1.12; for (const c of this.colony.rooms.values()) { const q = Math.hypot(dx - c.x, dy - c.y) / c.r; if (q < in_) { in_ = q; room = c; } } if (room) return room.hall ? { what: 'hall', k: room.hall, name: room.key } : { name: room.name }; const deep = this.deepAt(x, y); if (deep) return deep; if (this.side) return null;
    if (Math.abs(d - this.edge(Math.atan2(dy, dx)) * REACH) < 14) { const l = [...this.groups.values()].filter(g => g.army).sort((a, b) => a.age - b.age); if (l.length) return { name: l[l.length - 1].name }; } return null;
  }
  // a line round whatever you are reading about
  drawEyed(x) {
    const e = this.eyed; if (!e) return; const z = this.cam.z, b = e.bug, own = b ? [] : this.colony.rooms.has(e.name) ? [this.colony.rooms.get(e.name)] : this.colony.rooms_(e.name); x.strokeStyle = PALE; x.lineWidth = 3 / z; x.lineCap = 'round'; x.setLineDash([]);
    if (b) { if (b.dying || b.s <= 0) { this.eyed = { name: e.name }; return; } x.beginPath(); x.arc(b.x, b.y, this.seen(b.g) / z * 0.62 + 4 / z, 0, TAU); x.stroke(); }
    for (const c of own) { x.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = this.colony.wall(c, a) * 1.05 + 4 / z; x.lineTo(this.hx + c.x + Math.cos(a) * r, this.hy + c.y + Math.sin(a) * r); } x.stroke(); }
  }

  // ---- what the game tells the swarm
  // list: { name, laps (log10 of the count), count, age (0 = newest kind), army, makes, label, sum }
  set(list, territory) {
    this.told = [list, territory]; if (!this.w) return; // no ground to stand on yet
    if (!this.settled || !this.colony.plan) this.colony.chart(this.extra.land || 0, this.extra.world || 0, this.side ? this.surface() : null, (this.extra.nature || {}).born);
    const gpu = this.dust.ready(), table = gpu ? CAPS : CAPS_ALONE, seen = new Set(), plan = this.colony.plan.rooms, border = this.side ? this.span * 2 : TAU * this.span;
    // how far the swarm has come: every factor of ten, of every kind, counts once
    const far = this.far = list.reduce((a, q) => a + q.laps, 0); this.speck = Math.max(1.9 / this.dpr, 1.5 + 1.15 * Math.exp(-far / 32));
    const plot = q => { const p = plan.get(q.army ? 'a' + ARMY.indexOf(q.name) : 'c' + CHAIN.indexOf(q.name)); return p ? p.plot : 50; }, holds = (q, size) => Math.PI * q.plot * q.plot * packed(size) / this.ground_(size, q.bulk);
    const top = list.find(q => !q.army && !q.age); this.tier = top ? CHAIN.indexOf(top.name) : 0; this.grownTo = 1 + (DEN / NEST - 1) * this.tier / (CHAIN.length - 1); if (!this.settled) this.grow(99);
    const big = new Map(); for (const army of [false, true]) { const names = army ? ARMY : CHAIN, l = list.filter(q => !!q.army === army).map(q => ({ name: q.name, i: names.indexOf(q.name), laps: q.laps })).sort((a, b) => a.i - b.i); sizes(l, army).forEach((v, k) => big.set(l[k].name, v)); }
    let asked = 0; for (const q of list) {
      // everyone lives in a room made to measure. When it is full, the rest are not drawn.
      q.plot = plot(q); q.due = due(q.count, q.laps); const size = q.size = (big.get(q.name) || 20) * (q.bulk || 1), walk = q.army ? border * 7 * Math.pow(0.75, q.age) : 0; q.n = Math.min(q.due, holds(q, size) + walk / this.ground_(size, q.bulk));
      let cap = table[q.army ? 'army' : 'chain'][q.age] || 0; if (q.size > 30) cap = Math.max(cap, 140); if (gpu && q.size < 9 && q.n > 40) cap = 0; // too small to tell apart: all of them go to the crowd
      seen.add(q.name);
      let g = this.groups.get(q.name); if (!g) this.groups.set(q.name, g = { name: q.name, size: 0, dust: 0, front: 0, dustTo: 0, army: q.army, hatch: this.settled ? 4 : 0, guests: 0, space: this.settled ? 0 : 1 });
      const n = Math.max(1, Math.round(q.n)); g.alive = true; g.flow = size * 12 < q.plot; g.need = Math.max(size * 1.1, q.plot * (q.army ? 0.42 + 0.58 * (1 - Math.exp(-q.laps / 4)) : 0.45 + 0.55 * (1 - Math.exp(-q.laps / 4))), Math.sqrt(Math.min(n * (q.army ? 0.45 : 1), holds(q, size)) * this.ground_(size, q.bulk) / Math.PI / packed(size))); const drop = g.count !== undefined && q.count < g.count * 0.98; if (drop) g.leave = true; else if (q.count > (g.count || 0)) g.leave = false; Object.assign(g, { age: q.age, bulk: q.bulk || 1, count: q.count, laps: q.laps, fast: q.fast || 0, twins: q.twins || 0, makes: q.makes, label: q.label, sumOf: q.sumOf, skin: q.skin || q.name, want: Math.min(n, Math.round(cap * this.roomy * this.load)) });
      g.sizeTo = q.size; if (!g.size) g.size = g.sizeTo; g.ask = gpu ? n - g.want : 0; asked += g.ask;
    }
    for (const o of this.oddOnes()) { seen.add(o.name); let g = this.groups.get(o.name); if (!g) this.groups.set(o.name, g = { name: o.name, size: o.size, dust: 0, front: 0, dustTo: 0, army: false, hatch: 0, guests: 0, odd: true }); Object.assign(g, { age: 0, sizeTo: o.size, skin: o.skin, want: o.want, light: o.light, ask: 0 }); }
    this.asked = asked; for (const g of this.groups.values()) if (!seen.has(g.name)) { g.want = 0; g.ask = 0; g.alive = false; } this.fit();
    if (gpu && !this.crowded) { this.crowded = true; this.greet = 1; for (const g of this.groups.values()) g.dust = g.dustTo; } // the graphics card has just come up, and finds everyone at home
    if (!gpu) this.crowded = false;
    this.creepTo = 0.76 + 0.24 * (1 - Math.exp(-territory / 13));
  }
  // the egg chamber, and everything in it, grows with what hatches there
  grow(dt) { const was = this.grown || 1; this.grown = this.grownTo > was && dt < 50 ? Math.min(this.grownTo, was + dt * 0.0012) : this.grownTo || 1; this.nest = this.colony.nest = NEST * this.grown; this.big = BIG * this.grown; }
  // on a device that cannot draw them all, every kind gives up the same share
  fit() { const share = Math.min(1, this.budget / Math.max(1, this.asked)); for (const g of this.groups.values()) g.dustTo = (g.ask || 0) * share * (g.space ?? 1); }
  setEgg(name, part, ready) { const e = this.egg; if (e.name !== name) { e.name = name; e.show = 0; } e.part = part; e.ready = ready; }
  // Only the newly hatched come out of the egg, and take the tunnels home: past their grandmothers, past their mother,
  // to their own chamber. If there are already too many to draw one more, a few make the trip and join the crowd there.
  // an upgrade has been bought, and the ground shows it: a new brood cell by the larvae, or a mound on the border
  built(what) { if (what === 'hatchery') { this.stir = 1; for (let i = 0; i < 8; i++) this.bit(this.hx + this.nest * 0.8, this.hy + rnd(-0.4, 0.4) * this.nest, Math.PI + rnd(-0.7, 0.7), rnd(60, 170), rnd(2, 4), null); } }
  // faster creatures are faster on their feet, and show off when it happens
  hurry(names) { for (const n of names) { const g = this.groups.get(n); if (g) g.dash = 3; } }
  quick(g) { return (1 + Math.min(0.7, 0.05 * (g.fast || 0))) * (g.dash > 0 ? 1.7 : 1); }
  born(name, n) { const g = this.groups.get(name); this.egg.beat = 1; if (!g) return; g.hatch = 3; g.guests = clamp(1 + Math.round(Math.log10(Math.max(1, n))), 1, 7); }
  evolve(name, stage) { // a bigger creature: new ground, and more of it to dig
    this.hold(); this.wipe = { from: this.ground, t: 0, r: 0, wait: 0 }; this.laid = false; this.staleLand = this.staleDug = this.oldGround = true; this.ground = stage % GROUNDS.length; this.egg.beat = 2; this.egg.show = 0;
    this.wave = { r: 0, w: 60, white: 0.9, edge: true }; // along the edge of the new ground for (let i = 0; i < 26; i++) this.bit(this.hx, this.hy, rnd(TAU), rnd(120, 420), rnd(3, 9), null);
  }
  mutate(names) { this.rings.push({ x: this.hx, y: this.hy, r: 0, names }); this.wave = { r: 0, w: 46, white: 1.3 }; }
  pop(x, y, text) { this.pops.push({ x, y, text, t: 0 }); if (this.pops.length > 8) this.pops.shift(); }
  bit(x, y, a, v, r, home, soil) { if (this.bits.length < 160) this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, home, soil, t: 0 }); }
  // how large a kind looks on screen: true to scale, but never too small to notice
  seen(g) { return Math.max(g.size * this.cam.z, this.speck * Math.pow(this.cam.z, 0.62)); }

  // ---- the nest: meat heaped above the egg, larvae curled up below it
  // One for one while there are few; after that every factor of ten adds a handful.
  store(name, count, laps) { const s = this.stock[name]; s.to = count < 1 ? 0 : count <= 12 ? Math.floor(count) : 12 + 72 * (1 - Math.exp(-(laps - 1.08) / 15)); }
  heap(dt) {
    this.restless = this.stir > 0; for (const s of Object.values(this.stock)) {
      s.n += (s.to - s.n) * Math.min(1, dt * 3); if (Math.abs(s.to - s.n) < 0.02) s.n = s.to; const n = Math.ceil(s.n - 0.01), size = this.big * clamp(0.32 * Math.pow(Math.max(1, s.n) / 6, -0.36), 0.095, 0.32), from = this.big * s.from;
      while (s.items.length < n) s.items.push({ x: 0, y: 0, a: rnd(TAU), s: 0, w: rnd(4), jx: rnd(-0.16, 0.16), jy: rnd(-0.16, 0.16), fresh: true });
      let row = 0, slot = 0, r = from + size * 0.5, slots = Math.max(1, Math.floor(2.1 * r / (size * 0.86)));
      for (let i = 0; i < s.items.length; i++) {
        const q = s.items[i]; if (i < n) {
          if (slot >= slots) { row++; slot = 0; r += size * 0.8; slots = Math.max(1, Math.floor(2.1 * r / (size * 0.86))); }
          const side = slot % 2 ? -1 : 1, k = Math.ceil(slot / 2) * side + (row % 2 ? 0.5 : 0), a = s.at + k * size * 0.86 / r, tx = Math.cos(a) * r + q.jx * size, ty = Math.sin(a) * r + q.jy * size; slot++;
          if (q.fresh) { q.fresh = false; q.x = s.name === '@larva' ? 0 : tx * 1.5; q.y = s.name === '@larva' ? 0 : ty * 1.5; } const f = Math.min(1, dt * 6); if (Math.abs(tx - q.x) + Math.abs(ty - q.y) + Math.abs(size - q.s) > 0.6) this.restless = true; q.x += (tx - q.x) * f; q.y += (ty - q.y) * f; q.s += (size - q.s) * f;
        } else q.s -= dt * size * 5;
      }
      s.items = s.items.filter((q, i) => i < n || q.s > 0.5);
    }
    // a brood cell for every hatchery, up to a point, along the edge behind the larvae
    const cells = this.cells || (this.cells = []), many = this.extra.hatch || 0, n = many <= 8 ? many : Math.min(13, 8 + Math.floor(Math.log2(many / 8) * 1.5)), size = this.cell = this.big * 0.135; while (cells.length < n) cells.push(this.settled && this.t > 1 ? 0 : 1); if (cells.length > n) cells.length = n; for (let i = 0; i < n; i++) cells[i] += (1 - cells[i]) * Math.min(1, dt * 3); this.stir = Math.max(0, (this.stir || 0) - dt * 0.7);
  }
  drawNest() {
    const { cam, dpr } = this, x = this.front, z = cam.z; if (z > 1.6) { this.pileUp(x, (a, b) => cam.see(this.hx + a, this.hy + b), true); this.base(x); return; }
    const side = Math.ceil((this.nest * 2 + this.big * 0.6) * z), P = this.pile || (this.pile = { c: document.createElement('canvas'), t: -9, z: 0 }), px = Math.ceil(side * dpr); if (P.c.width !== P.c.height || P.c.width < px || P.c.width > px * 1.5) { P.c.width = P.c.height = Math.ceil(px * 1.1); P.t = -9; }
    const now = performance.now() / 1000; if (now - P.t > (this.restless ? 0.03 : 0.11) || P.z !== z) { P.t = now; P.z = z; const y = P.c.getContext('2d'), m = P.c.width / dpr / 2; y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, P.c.width, P.c.height); this.pileUp(y, (a, b) => [m + a * z, m + b * z]); }
    const [sx, sy] = cam.see(this.hx, this.hy), m = P.c.width / 2; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(P.c, Math.round(sx * dpr - m), Math.round(sy * dpr - m)); this.base(x);
  }
  pileUp(x, see, cull) {
    const { dpr } = this, z = this.cam.z; if (this.cells) this.cells.forEach((k, i) => { // brood cells
      const r = this.nest - this.cell * 1.35, a = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * this.cell * 2.25 / r, [sx, sy] = see(Math.cos(a) * r, Math.sin(a) * r), size = this.cell * 2.2 * k * (1 + 0.22 * Math.sin((this.stir || 0) * 12 + i) * (this.stir || 0)) * z, px = [12, 24, 48, 64].find(v => v >= size); if (size < 1) return; x.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr); if (!px) { x.scale(size, size); drawBug(x, '@hatchery', this.t * 1.4 + i, INK, PALE); return; } const f = Bake.get('@hatchery', px, dpr, INK, PALE), q = size / f.px; x.scale(q, q); f.put(x, Math.floor(this.t * 1.8 + i * 3) & 7); });
    let at = 0; for (const s of Object.values(this.stock)) for (const q of s.items) { at++;
      const [sx, sy] = see(q.x, q.y), size = q.s * z; if (cull && (sx < -size || sy < -size || sx > this.w + size || sy > this.h + size)) continue; const grub = s.name === '@larva', silk = grub && (at * 0.618) % 1 < (this.extra.cocoons || 0), face = silk ? '@cocoon' : s.name, walk = this.t * 2.2 + q.w, c = Math.cos(q.a) * dpr, d = Math.sin(q.a) * dpr;
      if (size > 64) { x.setTransform(c * size, d * size, -d * size, c * size, sx * dpr, sy * dpr); drawBug(x, face, walk * TAU / 4, grub ? INK : this.floor(), PALE); continue; }
      const px = [12, 24, 48, 64].find(v => v >= size) || 64, f = Bake.get(face, px, dpr, grub ? INK : this.floor(), PALE), k = size / f.px; x.setTransform(c * k, d * k, -d * k, c * k, sx * dpr, sy * dpr); f.put(x, grub ? Math.floor(walk * 2) & 7 : 0);
    }
  }
  // ---- the land you hold, out to a border that soldiers walk
  // It is worked out a few times a second for ninety-six directions, and everyone who has to know reads it from there.
  edge(a) { const t = ((a / TAU) % 1 + 1) % 1 * RIM, i = Math.floor(t), f = t - i, r = this.rim, p = r[(i + RIM - 1) % RIM], q = r[i % RIM], u = r[(i + 1) % RIM], v = r[(i + 2) % RIM]; return q + 0.5 * f * (u - p + f * (2 * p - 5 * q + 4 * u - v + f * (3 * (q - u) + v - p))); }
  // It goes round every room with a little to spare, more of it the more territory there is, and only ever grows outwards.
  survey(dt, atOnce) {
    const goal = this.rimTo, d = this.dent(), rival = this.extra.rival, spare = 36 + 62 * (this.creep - 0.76) / 0.24, rooms = [...this.colony.rooms.values()].filter(c => !c.gone), key = this.colony.version + ' ' + rooms.length + ' ' + spare.toFixed(1), hoop = (plots, to) => {
      for (let i = 0; i < RIM; i++) { const a = i / RIM * TAU, C = Math.cos(a), S = Math.sin(a); let most = 0; for (const [x, y, r] of plots) { const R = r + spare, q = R * R - (x * S - y * C) * (x * S - y * C); if (q > 0) most = Math.max(most, x * C + y * S + Math.sqrt(q)); } to[i] = most / REACH; }
      for (let n = 0; n < 22; n++) { let was = to[RIM - 1]; for (let i = 0; i < RIM; i++) { const q = to[i], mid = (was + to[(i + 1) % RIM]) / 2; was = q; if (mid > q) to[i] = q + (mid - q) * 0.9; } } // no bays, no corners
    };
    // the border goes round what has been dug so far; the view takes in what is planned, so that it holds still in the meantime
    if (key !== this.rimKey || atOnce) { this.rimKey = key; hoop([[0, 0, DEN + 6], ...rooms.map(c => [c.x, c.y, c.full * 1.16 + 8])], this.rimFar); }
    const plots = [[0, 0, this.nest + 10]]; for (const c of rooms) { if (c.k >= 1) plots.push([c.x, c.y, Math.min(c.full * 1.16 + 8, c.r * 1.16 + 24)]); if (c.k < 1 || c.r < c.full * 0.6) for (let f = 0.25; f <= c.k + 0.01; f += 0.25) plots.push([...curve(c, 1 - f), 16]); if (c.k < 1) plots.push([...curve(c, 1 - c.k), 22]); } hoop(plots, goal);
    let sum = 0; for (let i = 0; i < RIM; i++) { const a = i / RIM * TAU; let k = 1 + 0.014 * Math.sin(a * 5 + 1) + 0.01 * Math.sin(a * 9 + 2); if (d) { const q = Math.atan2(Math.sin(a - rival.side), Math.cos(a - rival.side)) / 0.42; k -= Math.min(0.09, d * 0.4) * Math.exp(-q * q); } goal[i] *= k; sum += goal[i]; } this.span = sum / RIM * REACH;
    if (atOnce) this.rim.set(goal);
  }
  // brings a point back inside, if it has strayed
  inside(x, y, most = 0.94) { const m = Math.hypot(x, y), e = m > 100 ? this.edge(Math.atan2(y, x)) * REACH * most : 100; return m <= e ? [x, y] : [x / m * e, y / m * e]; }
  stones() { return this.colony.plan ? this.colony.plan.stones : []; }
  // somewhere with nothing dug, for whatever turns up
  clearing(r) { let best = null, room = -Infinity; for (let i = 0; i < 40; i++) { const a = rnd(TAU), e = this.side ? 0 : this.edge(a) * REACH, d = rnd(this.nest + r + 6, Math.max(this.nest + r + 7, e - r * 1.2 - 16)), x = Math.cos(a) * d, y = Math.sin(a) * d; let q = Infinity; for (const c of this.colony.rooms.values()) q = Math.min(q, Math.hypot(c.x - x, c.y - y) - c.r * 1.15 - r); for (const p of this.prey) if (!p.gone) q = Math.min(q, Math.hypot(p.gx - x, p.gy - y) - p.r - r - 12); for (const o of this.stones()) q = Math.min(q, Math.hypot(o.x - x, o.y - y) - o.r - r); q -= Math.max(0, d - 260) * 0.05; if (q > room) { room = q; best = [x, y]; } if (q > 14) break; } return best || [0, this.nest * 1.4]; }
  rise(dt) { const list = this.mounds || (this.mounds = []), n = Math.min(this.extra.mounds || 0, 24); while (list.length < n) list.push(this.t > 1 ? 0 : 1); for (let i = 0; i < list.length; i++) if (list[i] < 1) { list[i] = Math.min(1, list[i] + dt * 0.9); const a = i * 2.399963 + 0.9, e = this.edge(a) * REACH; if (this.side) this.staleDug = true; else this.touch('dugS', Math.cos(a) * e, Math.sin(a) * e, Math.cos(a) * e, Math.sin(a) * e, this.big * 0.5); } }
  // every expansion has its mound on the border. When there are too many to count, they get bigger instead.
  drawMounds(x) {
    const many = this.extra.mounds || 0, n = Math.min(many, 24), list = this.mounds || (this.mounds = []); if (list.length > n) list.length = n; for (let i = 0; i < n; i++) { if (list[i] === undefined) list[i] = 1; const a = i * 2.399963 + 0.9, e = this.edge(a), tier = Math.min(4, Math.floor(Math.log2(1 + Math.max(0, many - 1 - i) / 24))), s = this.big * (0.25 + 0.035 * tier) * ease(list[i]), X = this.side ? this.hx + ((i * 0.618034 + 0.2) % 1 * 2 - 1) * this.w * 0.47 : this.hx + Math.cos(a) * e * this.landX, Y = this.side ? this.hy + this.surface() : this.hy + Math.sin(a) * e * this.landY; x.fillStyle = this.floor(); x.beginPath(); x.arc(X, Y, s * 0.66, 0, TAU); x.fill(); x.save(); x.translate(X, Y); x.rotate(a * 3); x.scale(s, s); STOCK['@mound'](x, 0, INK, PALE); x.restore(); }
  }

  // ---- white things
  spawn(kind) {
    const side = rnd(TAU), S = this.big, size = [1, 1, 1, 1.5, 2][Math.floor(rnd(5))], from = this.side ? 0 : this.edge(side) * REACH + 150, p = { kind, size, x: this.side ? (rnd() < 0.5 ? -1 : 1) * (this.span + 90) : Math.cos(side) * from, y: this.side ? this.surface() - 20 : Math.sin(side) * from, a: rnd(TAU), t: 0, hp: 1, life: rnd(24, 34), gone: false, seen: rnd(2.5, 7) };
    if (kind === 'meat') { p.r = S * (0.34 + 0.16 * size); p.v = Array.from({ length: 18 }, (_, i) => p.r * (0.82 + 0.16 * Math.sin(i * 1.05 + p.a) + rnd(0.1))); }
    if (kind === 'eggs') { p.r = S * 0.42; p.parts = Array.from({ length: Math.round(4 + size * 2) }, (_, i) => { const a = i * 2.4, r = S * 0.115 * Math.sqrt(i + 0.3); return { x: Math.cos(a) * r, y: Math.sin(a) * r, a: rnd(TAU), hp: 1 }; }); }
    if (kind === 'rival') { const n = Math.round(5 + size * 4), name = this.enemy || 'swarmling'; p.r = S * 0.75; p.name = name; const g = { name: '*raid', size: S * 0.46, dash: 0 }, c = this.side ? Math.sign(p.x) : Math.cos(side), d = this.side ? 0 : Math.sin(side); p.parts = Array.from({ length: n }, (_, i) => Object.assign(this.newBug(g, i), { hp: 1, s: 1, x: p.x + c * i * g.size * 0.8 - d * rnd(-9, 9), y: p.y + d * i * g.size * 0.8 + c * rnd(-9, 9) * (this.side ? 0 : 1), a: Math.atan2(-d, -c) })); p.life += 22; }
    if (kind === 'moth') { p.r = S * 0.34; p.size = 1; p.life = 16; }
    [p.gx, p.gy] = this.side ? [rnd(-0.7, 0.7) * this.span, this.surface() - p.r * 0.5] : this.clearing(p.r); if (kind === 'meat' || kind === 'eggs') { for (let i = 0; i < 10 && !this.side && !this.den({ x: p.gx, y: p.gy, r: p.r }); i++) { if (i === 9) return null; [p.gx, p.gy] = this.clearing(p.r); } p.x = p.gx; p.y = p.gy; p.life = 1e9; p.falls = true; } this.prey.push(p); return p;
  }
  finish(p) { p.gone = true; if (p.falls || p.kind === 'rival') return; for (let i = 0; i < 10 + p.size * 6; i++) this.bit(p.x, p.y, rnd(TAU), rnd(40, 220), rnd(2, 5), true); }
  chew(dt) {
    const all = Math.max(6, this.bugs.length), S = this.big;
    for (const p of this.prey) {
      if (p.gone) continue; const up = p.t < 0.55; p.t += dt; if (p.falls && up && p.t >= 0.55) for (let i = 0; i < 9; i++) this.bit(p.x, p.y, rnd(TAU), rnd(40, 110), rnd(1, 2.6), null, true); const leaving = p.t > p.life;
      if (p.kind === 'moth') { p.a += Math.sin(p.t * 2.3 + p.life) * dt * 3.4; const pull = Math.atan2(this.hy - p.y, this.hx - p.x), far = Math.hypot(p.x, p.y) / this.span; if (far > 0.8 && !leaving) p.a = turnTo(p.a, pull, Math.min(1, dt * 5)); p.x += Math.cos(p.a) * 130 * dt; p.y += Math.sin(p.a) * 130 * dt; }
      else if (p.kind === 'rival') { if (this.raiders(p, dt)) continue; }
      else if (!p.falls) { if (leaving) { const q = Math.hypot(p.gx, p.gy) || 1, out = (this.span + 400) / q; if (!p.off) { p.off = true; p.gx *= out; if (!this.side) p.gy *= out; } } const dx = p.gx - p.x, dy = p.gy - p.y, d = Math.hypot(dx, dy) || 1, f = Math.min(d * 0.9, p.kind === 'rival' ? 60 : 130) * dt / d; p.x += dx * f; p.y += dy * f; if (p.kind === 'rival' && rnd() < dt * 0.4 && !leaving) { if (rnd() < 0.2) [p.gx, p.gy] = this.side ? [rnd(-0.7, 0.7) * this.span, p.gy] : this.clearing(p.r); } }
      if (leaving && p.kind !== 'rival' && (Math.hypot(p.x, p.y) > this.span + 160 || p.t > p.life + 14)) { p.gone = true; continue; }
      // who is touching it
      const near = []; let weight = 0; for (const b of this.bugs) { const dx = b.x - p.x, dy = b.y - p.y, r = p.r + b.g.size * 0.3; if (dx * dx + dy * dy < r * r) { near.push(b); weight += 1; } }
      const l = p.trail, crowd = l && l.phase === 2 && l.front >= 1 && (this.groups.get((this.colony.rooms.get(l.key) || {}).name) || {}).dust > 30; if (!near.length && !crowd && !(p.falls && this.side && p.t > 20)) continue; const rate = Math.max(clamp(weight / (all * 0.3), 0.12, 1), crowd ? 0.35 : 0) / (0.75 + 0.45 * p.size) * dt * (p.falls ? 0.11 : 0.6), one = () => near.length ? near[Math.floor(rnd(near.length))] : { x: p.x + rnd(-1, 1) * p.r, y: p.y + rnd(-1, 1) * p.r };
      if (p.kind === 'meat') {
        for (let i = 0; i < 9; i++) { const b = one(), k = Math.floor((((Math.atan2(b.y - p.y, b.x - p.x) - p.a) / TAU) % 1 + 1) % 1 * p.v.length); p.v[k] = Math.max(0, p.v[k] - p.r * rate * p.v.length / 9 * rnd(0.6, 1.4)); } for (let i = 0, n = p.v.length; i < n; i++) p.v[i] = Math.min(p.v[i], (p.v[(i + n - 1) % n] + p.v[(i + 1) % n]) / 2 + p.r * 0.07);
        p.hp = p.v.reduce((a, v) => a + v * v, 0) / (p.v.length * p.r * p.r * 0.75); if (rnd() < 0.05) { const b = one(); this.bit(b.x, b.y, rnd(TAU), rnd(16, 50), rnd(1, 2.4), null); } if (p.hp < 0.04) this.finish(p);
      } else if (p.kind === 'moth') { p.hp -= rate * 2.4; if (p.hp <= 0) this.finish(p); }
      else {
        let left = 0; const damage = rate * p.parts.length; let pick = p.parts.filter(q => q.hp > 0).sort((a, b) => a.hp - b.hp)[0]; if (pick) { pick.hp -= damage; if (pick.hp <= 0) for (let i = 0; i < 4; i++) this.bit(p.kind === 'rival' ? pick.x : p.x + pick.x, p.kind === 'rival' ? pick.y : p.y + pick.y, rnd(TAU), rnd(40, 160), rnd(2, 4), true); }
        for (const q of p.parts) if (q.hp > 0) left++; if (!left && p.kind !== 'rival') this.finish(p);
      }
    }
    this.prey = this.prey.filter(p => !p.gone);
    this.next -= dt; if (this.next <= 0 && this.bugs.length) { this.next = rnd(9, 20); if (this.prey.length < 3) { const l = this.kinds; this.spawn(l[Math.floor(rnd(l.length))]); } }
  }

  // ---- the bugs
  // Everyone you can tell apart has a chamber, a mother and habits of their own, and gets about on foot:
  // they turn, they walk, they stop. The crowd on the graphics card lives by the same rules (dust.js).
  newBug(g, id) { return { g, id, j: (0.5 + id * 0.5497004779) % 1, x: this.hx, y: this.hy, a: rnd(TAU), v: 0, vx: 0, vy: 0, s: 0, u: rnd(), o: rnd(TAU), q: rnd(0.7, 1.35), way: rnd() < 0.86 ? 1 : -1, walk: rnd(4), f: rnd(2), rest: rnd(5), ox: 0, oy: 0, role: 'room', full: false, white: 0, route: null, t: 0, guest: false, dying: false, job: null, st: null, leave: null, temp: false, on: null, load: false, bu: 1, bt: 0 }; }
  spawnBug(g, id, fromEgg) {
    const b = this.newBug(g, id);
    if (fromEgg === 'here') { b.out = true; const [x, y] = this.goal(b, 0); b.x = x; b.y = y; b.s = 1; return b; }
    if (g.odd) { const [x, y] = this.goal(b, 0); b.x = x; b.y = y; return b; } const up = this.path(g); // newly made: out of the egg, or out of its mother's chamber
    if (fromEgg || !up || up.length < 2 || !this.colony.rooms.has(up[up.length - 1].of)) { const d = this.nest * 0.35 * Math.sqrt(rnd()); b.x += Math.cos(b.a) * d; b.y += Math.sin(b.a) * d; b.route = this.side && g.army && b.j < 0.7 ? null : up || null; } else if (this.side && g.army && b.j < 0.7) b.route = null; else { const c = up[up.length - 1], m = this.colony.rooms.get(c.of); b.route = [c]; b.x = this.hx + m.x + Math.cos(b.o) * m.r * 0.5 * b.u; b.y = this.hy + m.y + Math.sin(b.o) * m.r * 0.5 * b.u; } b.f = 1; return b;
  }
  // the chambers from the egg down to this one's home
  path(g) { const l = []; let c = this.colony.room(g.name); while (c && l.length < 40) { l.unshift(c); c = c.of && this.colony.rooms.get(c.of); } return l.length ? l : null; }
  populate(dt) {
    const have = new Map(); for (const b of this.bugs) if (!b.dying && !b.guest) { const l = have.get(b.g); l ? l.push(b) : have.set(b.g, [b]); }
    for (const g of this.groups.values()) {
      const l = have.get(g) || [], n = l.length, egg = g.hatch > 0 || this.flood; g.hatch -= dt; if (g.want && !g.odd && !this.colony.room(g.name)) continue; // it has nowhere to go yet
      const fits = this.fits(g), add = Math.max(0, Math.min(Math.min(g.want, fits) - n, egg ? 6 : 10)); if (add) { const used = new Set(l.map(b => b.id)); let id = 0; for (let i = 0; i < add; i++) { while (used.has(id)) id++; used.add(id); this.bugs.push(this.spawnBug(g, id, egg)); } } g.guests = Math.max(0, g.guests - add);
      if (egg && !add && g.guests > 0 && fits >= g.want && (g.wait = (g.wait || 0) - dt) <= 0) { g.wait = 0.16; g.guests--; const b = this.spawnBug(g, Math.floor(rnd(4096)), true); b.guest = true; this.bugs.push(b); }
      if (n > g.want) { l.sort((a, b) => b.id - a.id); for (let i = 0; i < Math.min(n - g.want, 12); i++) { if (!g.odd && g.dustTo > 0 && !g.leave && this.dust.adopt(g.name, l[i])) l[i].gone = true; else l[i].dying = true; } }
      if (!g.alive && !g.odd && !n && g.dust < 1 || g.odd && !g.want && !n) this.groups.delete(g.name);
    }
    for (const b of this.bugs) if (b.guest && !b.dying && !b.job && !b.leave) { b.t += dt; if (!b.route || b.t > 70) { if (this.dust.adopt(b.g.name, b)) b.gone = true; else b.dying = 'here'; } }
    if (this.bugs.some(b => b.gone)) this.bugs = this.bugs.filter(b => !b.gone);
  }
  // the ground one of them stands on: horns and tails reach over the neighbours
  ground_(size, bulk) { return foot(Math.max(this.speck, size / Math.pow(bulk || 1, 0.7))); }
  // how many of a kind there is room for yet
  fits(g) { if (g.odd) return Infinity; const c = this.colony.room(g.name); if (!c || c.k < 1) return g.size > 30 ? 2 : 4; const n = Math.floor(Math.PI * c.r * c.r * packed(g.size) / this.ground_(g.size, g.bulk)); return Math.max(1, g.army ? n + 4 + Math.round(g.want * 0.5) : n); }
  // a colony that was already here when the page opened is found at home, in the nest it left, not hatched all over again
  arrive() {
    this.settled = true; const { colony } = this; this.creep = this.creepTo; for (let i = 0; i < 2; i++) this.set(...this.told); this.grow(99); for (const s of Object.values(this.stock)) { s.n = s.to; for (let i = 0; i < 24; i++) this.heap(0.2); } for (const g of this.groups.values()) { g.size = g.sizeTo; g.hatch = g.guests = 0; g.born = false; g.dust = 0; }
    colony.clear(); this.jobs = []; this.trails = []; let was = null; try { was = localStorage.getItem(this.nestKey()); } catch (e) { } colony.hours = this.extra.hours || 0; const away = colony.recall(was); for (let i = 0; i < 2; i++) this.dig(0.05, true); if (away) { colony.pass(away); colony.memory = null; } for (const g of this.groups.values()) this.space(g); this.survey(1, true); this.set(...this.told); this.aim(true); this.keepIn = 6; this.staleLand = this.staleDug = this.oldGround = this.haste = true; this.raid = null; this.prey = [];
    this.fit(); this.dust.empty(); this.greet = 1; this.bugs = []; for (const g of this.groups.values()) { g.dust = g.dustTo; for (let i = 0, n = Math.min(g.want, this.fits(g)); i < n; i++) this.bugs.push(this.spawnBug(g, i, 'here')); }
  }
  nestKey() { return `swarm-to-scale:nest${this.extra.world || 0}${this.side ? 's' : ''}`; }
  // the nest, as far as it has been dug. The last world's stays a while, in case you undo leaving it
  remember() { const world = this.extra.world || 0; if (!this.settled || !this.colony.rooms.size) return; try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); const n = /^swarm-to-scale:nest(\d+)s?$/.exec(k); if (n && +n[1] !== world && +n[1] !== world - 1) localStorage.removeItem(k); } localStorage.setItem(this.nestKey(), this.colony.keep()); } catch (e) { } }
  // each kind asks for a room its crowd would fill
  dig(dt, atOnce) {
    const l = []; for (const g of this.groups.values()) if (!g.odd && g.alive) l.push({ name: g.name, army: g.army, need: g.need });
    this.colony.update(dt, l, this.extra.halls || [], atOnce); if (!atOnce && !this.side) this.survey(dt); this.aim(); if (!atOnce) { let grew = false; for (const g of this.groups.values()) grew = this.space(g) || grew; if (grew) this.fit(); }
  }
  // the share of a kind that its room has space for, so that a crowd moves in as the room is dug
  space(g) { const c = g.odd ? null : this.colony.room(g.name), was = g.space ?? 1, x = !c || c.k < 1 ? 0 : Math.min(1, Math.pow(c.r / Math.max(1, c.to * c.even), 2)), k = g.odd ? 1 : !c || c.k < 1 ? 0 : g.army ? 0.5 + 0.5 * x : x; if (Math.abs(k - was) < 0.02 && !(k === 1 && was < 1)) return false; g.space = k; return true; }

  homeOf(b) { if (b.seen !== this.colony.version || (b.c && b.c.gone)) { b.seen = this.colony.version; b.c = this.colony.room(b.g.name); } return b.c; }
  // How many of those who would like to are on their way through the tunnel. The small ones pour through it in a heap; large ones go one behind the other, in both directions, and the rest wait at home.
  file(g, many) { const c = this.colony.room(g.name); if (!c || many < 1) return 1; const size = Math.max(this.speck, g.size); return clamp(2 * c.len / (size * 1.25) * (1 + 2.2 * clamp((24 - size) / 12, 0, 1)) / many, 0.06, 1); }
  // how fast something this size gets about
  gait(b, k = 1) { return (13 + Math.min(60, b.g.size) * 1.02) * b.q * k * this.quick(b.g); }
  // along a tunnel and back, keeping to one side of it: f runs 0 to 1 out and 1 to 2 home. Says where to be right now.
  track(b, w, dt, k) {
    const { ax, ay, qx, qy, bx, by, ra, rb } = w, size = b.g.size, len = Math.max(8, Math.hypot(qx - ax, qy - ay) + Math.hypot(bx - qx, by - qy)), at = f => { const q = f < 1 ? f : 2 - f, g = 1 - q; let dx = 2 * g * (qx - ax) + 2 * q * (bx - qx), dy = 2 * g * (qy - ay) + 2 * q * (by - qy); const l = Math.hypot(dx, dy) || 1, i = ease(1 - q * len / Math.max(ra * 0.9, 1)) * ra * 0.6 * Math.sqrt(b.u), j = ease(1 - g * len / Math.max(rb * 0.9, 1)) * rb * 0.6 * Math.sqrt(1 - b.u), side = (f < 1 ? 1 : -1) * Math.min(w.w * 0.46, 1 + size * 0.3); return [g * g * ax + 2 * g * q * qx + q * q * bx - dy / l * side + Math.cos(b.o) * i + Math.sin(b.o * 1.7) * j, g * g * ay + 2 * g * q * qy + q * q * by + dx / l * side + Math.sin(b.o) * i + Math.cos(b.o * 1.7) * j]; };
    let [x, y] = at(b.f); if (Math.hypot(x - b.x, y - b.y) < 8 + size * 0.7) { b.f += this.gait(b, k) * 1.15 * dt / len; [x, y] = at(Math.min(b.f, 2)); } return [x, y];
  }
  tunnel(c) { const { hx, hy } = this, m = c.of && this.colony.rooms.get(c.of); return { ax: hx + c.x, ay: hy + c.y, qx: hx + c.qx, qy: hy + c.qy, bx: hx + c.ex, by: hy + c.ey, ra: c.r, rb: m ? m.r : this.nest * 0.5, w: c.w }; }
  way(l, r = 12) { return { ax: l.ax, ay: l.ay, qx: l.qx, qy: l.qy, bx: l.bx, by: l.by, ra: l.r || 10, rb: r, w: 9 }; }
  // nothing out here runs straight
  bend(l) { const dx = l.bx - l.ax, dy = l.by - l.ay; l.qx = (l.ax + l.bx) / 2 - dy * l.lean; l.qy = (l.ay + l.by) / 2 + dx * l.lean; }

  // where one of them is heading: x, y, how fast it may go, and what it faces once there
  goal(b, dt) {
    const g = b.g, size = g.size, { hx, hy, colony } = this, j = b.j; b.full = false; b.role = 'room'; b.rest -= dt; if (b.rest < 0) { b.rest = rnd(2.5, 9); const a = rnd(TAU), r = Math.sqrt(rnd()); b.ox = Math.cos(a) * r; b.oy = Math.sin(a) * r; }
    if (b.job && !b.dying) return b.job.t === 'wander' ? this.wander(b, dt) : b.job.t === 'scout' ? this.scout(b, dt) : this.labour(b, dt);
    if (b.leave && !b.dying) { const L = b.leave, [x, y] = this.beside(L.T, L.f, 0); b.role = 'walk'; if (Math.hypot(b.x - x, b.y - y) < 8 + size * 0.6) L.f += this.gait(b, 1.2) * 1.1 * dt / L.T.len; if (L.f >= 0.99) b.leave = null; return [x, y, this.gait(b, 1.3)]; }
    if (b.dying) { b.role = 'leave'; if (b.dying === 'here') return [b.x, b.y, 0]; const c = !b.lost && colony.room(g.name); if (c && !b.route) { b.route = this.path(g).reverse(); b.f = 0; } const c2 = b.route && b.route[0]; if (c2 && colony.rooms.has(c2.key)) { const [x, y] = this.track(b, this.tunnel(c2), dt, 2); if (b.f >= 0.97) { b.route.shift(); b.f = 0; if (!b.route.length) { b.route = null; b.lost = true; } } return [x, y, this.gait(b, 2)]; } return [hx + b.ox * this.nest * 0.3, hy + b.oy * this.nest * 0.3, this.gait(b, 2)]; }
    if (this.form && this.form.k > 0.25 && !g.odd) { const q = this.shapeAt(this.form.shape, (b.u * 7.31 + b.o) % 1, (b.o * 1.7) % 1, b.u); return [hx + q[0], hy + q[1], this.gait(b, 2.2)]; }
    if (b.route) { // on the way home from where it hatched, one tunnel after another
      const c = b.route[0]; if (!c || !colony.rooms.has(c.key) || c.gone) { b.route = null; } else if (c.k < 1) { // as far as anyone has dug: lend a hand, or wait where it starts
        const J = this.jobs.find(j => j.c === c && !j.s), m = c.of && colony.rooms.get(c.of); if (J && J.crew.size < 11 && !b.guest) { this.enlist(b, J); return this.labour(b, dt); } b.f = 1; return m ? [m.x + b.ox * m.r * 0.6, m.y + b.oy * m.r * 0.6, this.gait(b)] : [b.ox * this.nest * 0.4, b.oy * this.nest * 0.4, this.gait(b)]; } else { b.role = 'new'; const far = 1.6 + Math.min(1.4, b.route.length * 0.14), [x, y] = this.track(b, this.tunnel(c), dt, far); if (b.f >= 1.96) { b.route.shift(); b.f = 1; if (!b.route.length) { b.route = null; b.f = 0; } } return [x, y, this.gait(b, far + 0.1)]; }
    }
    const c = g.odd ? null : this.homeOf(b), alone = this.groups.size < 2;
    if (g.odd) { // guests and strays have no chamber: they call on other people's
      if (!b.to || !colony.rooms.has(b.to) || rnd() < dt * 0.06) { const l = [...colony.rooms.values()].filter(q => !q.army && !q.hall); b.to = l.length ? l[Math.floor(rnd(l.length))].key : null; } const q = b.to && colony.rooms.get(b.to), r = q ? q.r : this.nest * 1.4; b.role = 'roam'; return [hx + (q ? q.x : 0) + (Math.cos(b.o) * 0.4 + b.ox * 0.5) * r, hy + (q ? q.y : 0) + (Math.sin(b.o) * 0.4 + b.oy * 0.5) * r, this.gait(b)];
    }
    if (g.army && j < 0.7) { b.role = 'patrol';
      if (!this.side) { const r = this.edge(b.o) * REACH; if (dt && Math.hypot(Math.cos(b.o) * r - b.x + hx, Math.sin(b.o) * r - b.y + hy) > 170 + size * 3) b.o = Math.atan2(b.y - hy, b.x - hx); } // from wherever they are, straight out to the nearest stretch of the border
      else if (!b.out) { const top = this.surface() - size * 0.45; if (Math.abs(b.x - hx) < 16 + size * 0.3 && b.y < top + 10 + size * 0.5) { b.out = true; b.o = Math.PI / 2; } else return [hx, Math.abs(b.x - hx) < 14 ? top - size * 0.2 : hy - this.nest * 0.6, this.gait(b, 1.3)]; } // or up the shaft
      const e = this.side ? 1 : this.edge(b.o), R = this.side ? this.span * 1.1 : e * REACH - size * 0.3, x = Math.cos(b.o) * R, y = this.side ? this.surface() - size * 0.45 : Math.sin(b.o) * R; if (Math.hypot(x - b.x, y - b.y) < 6 + size * 0.5) b.o += b.way * this.gait(b) * 1.1 * dt / R; return [x, y, this.gait(b, 1.15)]; }
    if (!c) return [hx + Math.cos(b.o) * this.nest * 1.3 + b.ox * 9, hy + Math.sin(b.o) * this.nest * 1.3 + b.oy * 9, this.gait(b)];
    if (j > 0.82 || j < 0.1 || (alone && j < 0.32)) { const l = b.on || this.trails.find(l => l.key === c.key && l.phase === 2); if (l && l.phase < 4 && l.key === c.key) { const to = this.follow(b, l, dt); if (to) return to; } else b.on = null; }
    if (j < 0.1) ;
    else if (j < 0.42 && c.k >= 1 && (j < 0.1 + 0.32 * this.file(g, g.want * 0.32) || (b.under && b.f > 0.03 && b.f < 1.97))) { b.under = true; b.role = 'walk'; b.full = (g.makes === 'meat' && b.f < 1) || (b.f < 1 && /~nurse/.test(g.skin)); const p = this.track(b, this.tunnel(c), dt, 1.2); if (b.f >= 2) b.f -= 2; return [...p, this.gait(b, 1.25)]; }
    else if (j < 0.62 && !g.army) { const up = this.motherOf(c); let m = b.mum; if (up && (!m || m.dying || m.gone || m.met !== this.met || m.home !== up.key)) { const l = this.elders && this.elders.get(up.key); m = b.mum = l && l.length ? l[Math.floor(b.u * l.length)] : null; b.in = b.in === up.key ? up.key : null; } if (up && m) { b.role = 'court'; // through the tunnel to her mother's room, and then beside her
        if (b.in !== up.key) { if (Math.hypot(b.x - up.x, b.y - up.y) < up.r) b.in = up.key; else { if (b.f < 1 || b.f > 1.99) b.f = 1; return [...this.track(b, this.tunnel(up), dt, 1.4), this.gait(b, 1.5)]; } }
        const d = m.g.size * 0.52 + size * (0.6 + 0.5 * b.u), a = b.o + b.ox * 0.6; const X = m.mx + Math.cos(a) * d - up.x + (b.dx || 0), Y = m.my + Math.sin(a) * d - up.y + (b.dy || 0), q = Math.min(1, Math.max(4, colony.wall(up, Math.atan2(Y, X)) - size * 0.42) / (Math.hypot(X, Y) || 1)); return [up.x + X * q, up.y + Y * q, this.gait(b, 1.5), { x: m.mx, y: m.my }]; } }
    // at home: a spot of its own among the others
    b.under = false;
    const n = Math.max(1, g.want), a = (0.5 + b.id * 0.8191725134) % 1 * TAU + c.seed, e = Math.sqrt((0.5 + b.id * 0.6710436067) % 1 * Math.min(1, (n + 0.6) / 7)), room = Math.min(c.r * 0.6 / Math.sqrt(n), size * 0.9), R = Math.max(2, colony.wall(c, a) - size * 0.46 - room * 0.4); const X = Math.cos(a) * R * e + (b.ox + Math.cos(b.o * 5) * b.u) * room + (b.dx || 0), Y = Math.sin(a) * R * e + (b.oy + Math.sin(b.o * 5) * b.u) * room + (b.dy || 0), q = b.dx || b.dy ? Math.min(1, Math.max(2, colony.wall(c, Math.atan2(Y, X)) - size * 0.46) / (Math.hypot(X, Y) || 1)) : 1; return [hx + c.x + X * q, hy + c.y + Y * q, this.gait(b)];
  }
  // the room of whoever makes this kind: the next one along
  motherOf(c) { const i = CHAIN.indexOf(c.name), m = i < 0 ? null : this.colony.room(CHAIN[i + 1]); return m && m.of === c.key ? m : null; } // if she lives next door
  // one step on foot towards there: turn as fast as the legs allow, and only ever go forwards
  tread(b, dt, x, y, top, face) {
    if ((b.bt -= dt) < 0) { b.bt = rnd(0.25, 1.2) * (1 + b.g.size / 60); b.bu = rnd() < 0.13 ? 0.06 : rnd(0.62, 1.32); } // in bursts, with a stop now and then to feel about
    const size = b.g.size, walks = b.role !== 'room' && b.role !== 'court', dx = x - b.x + (walks && b.sx || 0), dy = y - b.y + (walks && b.sy || 0), far = Math.hypot(dx, dy), near = (1 + size * 0.1) * (b.calm ? 2.4 : 1); b.calm = far < near; let go = far < near ? 0 : Math.min(top * (1 + clamp((far - 40) / 90, 0, 0.9)), (62 + size * 1.5) * (0.8 + 0.4 * b.u) * (b.g.dash > 0 ? 1.7 : 1)) * Math.min(1, far / (6 + size * 0.45)) * b.bu, to = go ? Math.atan2(dy, dx) + 0.3 * Math.sin(this.t * (4 + 4 * b.u) + b.o * 9) * Math.min(1, far / 26) / (1 + size / 40) : face ? Math.atan2(face.y - b.y, face.x - b.x) : b.a;
    const q = Math.atan2(Math.sin(to - b.a), Math.cos(to - b.a)); b.a += clamp(q, -1, 1) * Math.min(1, dt * (4.5 + 26 / (size + 4))); go *= Math.max(0.1, Math.cos(q)); b.v += (go - b.v) * Math.min(1, dt * 6); b.vx = Math.cos(b.a) * b.v; b.vy = Math.sin(b.a) * b.v; b.x += b.vx * dt; b.y += b.vy * dt; b.walk += b.v * dt / (size * 0.13 + 0.35);
  }
  move(dt) {
    this.dug = (this.dug || 0) + dt; if (this.dug > 0.07) { this.grow(this.dug); this.dig(this.dug); this.dug = 0; this.drift(); } this.works(dt);
    const G = this.extra.giant; if (G && G.will === 'hunt' && !this.side) { const [gx, gy] = this.giantAt(), [ix, iy] = this.inside(gx, gy, 0.98), q = this.big_ || (this.big_ = { kind: 'giant', t: 0, life: 40, gone: true }); q.x = gx; q.y = gy; q.r = this.huge() * 0.43; q.t += dt; if (q.gone && q.t > 70 && ix === gx && iy === gy) { q.gone = false; q.t = 0; } if (q.t > q.life) q.gone = true; if (!q.gone && !q.trail) { const c = this.closest(q); if (c) { q.trail = { key: c.key, p: q, bare: true, phase: 2, since: 0, front: 0, over: 0, wear: new Float32Array(24), at: new Float32Array(24).fill(-1), lean: 0.2, ax: c.x, ay: c.y, bx: gx, by: gy }; this.bend(q.trail); this.trails.push(q.trail); } } } else if (this.big_) this.big_.gone = true;
    this.elders = new Map(); this.met = (this.met || 0) + 1; for (const b of this.bugs) { const c = !b.g.odd && !b.g.army && !b.dying && !b.guest && this.homeOf(b); b.home = c ? c.key : null; if (c && !b.route) { b.met = this.met; if (Math.hypot(b.x - c.x, b.y - c.y) < c.r * 0.96 || b.mx === undefined || b.mk !== c.key) { b.mk = c.key; b.mx = b.x; b.my = b.y; } // while she is out, her court waits where she was
      const l = this.elders.get(c.key); l ? l.push(b) : this.elders.set(c.key, [b]); } }
    for (const b of this.bugs) { const to = this.goal(b, dt); if (!this.side && b.role !== 'patrol') [to[0], to[1]] = this.inside(to[0], to[1], 0.95); this.tread(b, dt, ...to); if (b.dying) { b.t += b.t > 100 ? dt : 100 + dt; const home = Math.hypot(b.x - this.hx, b.y - this.hy) < this.nest * 0.6; if (b.dying === 'here' || home || b.t > 112 || !b.g.leave) b.s -= dt * 1.8; } else b.s = Math.min(1, b.s + dt * 1.8); if (b.white > 0) b.white -= dt; }
    // The big ones make room for each other, and nobody stands on the egg. They do it on foot: whoever is on the way somewhere
    // walks round, and whoever stands in somebody's place finds another spot close by and stays there.
    const large = this.bugs.filter(b => b.g.size > 20 && b.role !== 'forage' && !b.route && !b.job).sort((a, b) => a.x - b.x), widest = large.reduce((m, b) => Math.max(m, b.g.size), 0), keep = this.big * 0.95, shove = (b, x, y) => { b.px = (b.px || 0) + x; b.py = (b.py || 0) + y; };
    for (let i = 0; i < large.length; i++) {
      const a = large[i]; for (let j = i + 1; j < large.length; j++) { const b = large[j], dx = b.x - a.x; if (dx > (a.g.size + widest) * 0.47) break; const dy = b.y - a.y, room = (a.g.size + b.g.size) * 0.47; if (dy > room || dy < -room) continue; const d2 = dx * dx + dy * dy; if (d2 < room * room && d2 > 0.01) { const d = Math.sqrt(d2), p = room - d, ra = b.g.size / (a.g.size + b.g.size); shove(a, -dx / d * p * ra, -dy / d * p * ra); shove(b, dx / d * p * (1 - ra), dy / d * p * (1 - ra)); } }
      if (a.route || a.dying || a.guest) continue; const ex2 = a.x - this.hx, ey2 = a.y - this.hy, d = Math.hypot(ex2, ey2) || 1, far = keep + a.g.size * 0.34; if (d < far) shove(a, ex2 / d * (far - d), ey2 / d * (far - d));
    }
    const quick = Math.min(1, dt * 5), slow = Math.min(1, dt * 1.6), back = 1 - Math.min(1, dt * 0.02); for (const b of large) { const px = b.px || 0, py = b.py || 0; b.px = b.py = 0; b.sx = (b.sx || 0) + (px * 1.5 - (b.sx || 0)) * quick; b.sy = (b.sy || 0) + (py * 1.5 - (b.sy || 0)) * quick; if (b.role !== 'room' && b.role !== 'court') { b.dx = b.dy = 0; continue; } b.dx = (b.dx || 0) * back + px * slow; b.dy = (b.dy || 0) * back + py * slow; const d = Math.hypot(b.dx, b.dy), most = b.g.size * 1.1; if (d > most) { b.dx *= most / d; b.dy *= most / d; } }
    if (this.bugs.some(b => b.dying && b.s <= 0)) this.bugs = this.bugs.filter(b => !b.dying || b.s > 0);
  }

  // ---- what the crowd on the graphics card has to know
  // the mothers you can tell apart, by chamber: x, y, size. Four rows, one for each age.
  mothers(out) {
    const rows = new Map(), at = [0, 0, 0, 0]; for (const [key, l] of this.elders || []) for (const b of l) { const g = b.g, a = g.age; if (a > 3 || at[a] >= MUMS) continue; let by = rows.get(a); if (!by) rows.set(a, by = new Map()); let r = by.get(key); if (!r) by.set(key, r = [at[a], 0]); r[1]++; const i = (a * MUMS + at[a]++) * 4; out[i] = b.mx; out[i + 1] = b.my; out[i + 2] = g.size; } return rows;
  }
  // where a kind lives and which way it goes, laid out for the shader
  crowdOf(g, rows) {
    const { colony, trails } = this, c = colony.room(g.name); if (!c) return null; const o = g.c || (g.c = { room: new Float32Array(4), way: new Float32Array(4), wayK: new Float32Array(4), mum: new Float32Array(2), up: new Float32Array(4), upWay: new Float32Array(4), upWall: new Float32Array(WALL), side: new Float32Array(32), sideK: new Float32Array(32), trail: new Float32Array(4), trailK: new Float32Array(4), wall: new Float32Array(WALL), food: new Float32Array(4) }), up = !g.army && g.age > 0 && this.motherOf(c), by = up && rows.get(g.age - 1), q = by && by.get(up.key), m = c.of && colony.rooms.get(c.of), put = (a, i, p, q, r, t) => { a[i] = p; a[i + 1] = q; a[i + 2] = r; a[i + 3] = t; };
    o.row = Math.max(0, g.age - 1); o.sides = 0; for (let i = 0; i < WALL; i++) o.wall[i] = c.dug[i] / Math.max(1, c.r); o.carry = g.makes === 'meat' ? 1 : 0; put(o.room, 0, c.x, c.y, c.r, c.seed); put(o.way, 0, c.qx, c.qy, c.ex, c.ey); put(o.wayK, 0, m ? m.r : this.nest * 0.5, c.k, c.len, c.w); o.mum[0] = q ? q[0] : 0; o.mum[1] = q ? q[1] : 0; if (up) { put(o.up, 0, up.x, up.y, up.r, 0); put(o.upWay, 0, up.qx, up.qy, up.w, 0); for (let i = 0; i < WALL; i++) o.upWall[i] = up.dug[i] / Math.max(1, up.r); }
    for (const s of c.sides) if (o.sides < SIDES && s.k >= 1) { const to = s.link && colony.rooms.get(s.link); put(o.side, o.sides * 4, s.x, s.y, s.qx, s.qy); put(o.sideK, o.sides * 4, 0, s.link && !to ? 0 : 1, to ? to.r : s.r, 0); o.sides++; }
    const l = trails.find(l => l.key === c.key && l.phase > 1 && l.phase < 4); put(o.trail, 0, l ? l.ax : 0, l ? l.ay : 0, l ? l.bx : 0, l ? l.by : 0); put(o.trailK, 0, l ? l.phase === 2 ? 1 : 0.5 : 0, l ? l.since : 0, l ? l.qx : 0, l ? l.qy : 0); put(o.food, 0, l ? l.p.x : 0, l ? l.p.y : 0, l ? l.p.r : 1, l && l.bare ? 1 : 0); return o;
  }
  // is any of this kind where it could be seen? Those who are not hold still until somebody looks.
  watched(g) {
    if (g.army || (this.form && this.form.k > 0)) return true; const { cam, w, h } = this, c = this.colony.room(g.name); if (!c) return true; const X = w / 2 / cam.z, Y = h / 2 / cam.z, sees = (x, y, r) => Math.abs(x - cam.x) < X + r && Math.abs(y - cam.y) < Y + r; if (sees(c.x, c.y, c.r + 60) || sees((c.x + c.qx) / 2, (c.y + c.qy) / 2, 80) || sees(c.ex, c.ey, 70)) return true;
    const up = this.motherOf(c); if (up && sees(up.x, up.y, up.r + 30)) return true; if (c.sides.some(s => s.link && s.k >= 1 && sees(s.x, s.y, 90))) return true; return this.trails.some(l => l.key === c.key && l.phase > 1 && l.phase < 4);
  }

  // does a way cross open ground from one end to the other, clear of every other room and tunnel?
  open_(l, from) {
    for (let i = 1; i <= 16; i++) { const [x, y] = curve({ x: l.ax, y: l.ay, qx: l.qx, qy: l.qy, ex: l.bx, ey: l.by }, i / 16); if (Math.hypot(x - from.x, y - from.y) < from.full * 1.15) continue; if (Math.hypot(x, y) < this.nest + 14 || Math.hypot(x, y) > this.edge(Math.atan2(y, x)) * REACH) return false; if (this.stones().some(o => Math.hypot(o.x - x, o.y - y) < o.r + 8)) return false; for (const c of this.colony.rooms.values()) { if (c !== from && Math.hypot(c.x - x, c.y - y) < c.full * 1.16 + 12) return false; for (let k = 1; k < 10; k++) { const q = curve(c, k / 10); if (Math.hypot(q[0] - x, q[1] - y) < 14) return false; } for (const s of c.sides) if (s.k > 0 || s.may) for (let k = 0; k < 9; k++) { const q = curve({ x: s.x, y: s.y, qx: s.qx, qy: s.qy, ex: c.x, ey: c.y }, k / 9); if ((c !== from || k < 5) && Math.hypot(q[0] - x, q[1] - y) < 13) return false; } } } return true;
  }
  // as many as this device keeps up with: grow while every frame is on time, back off when they are not
  // nobody is moving the view, and it is not on its way anywhere
  calmView() { const c = this.cam; return !c.fingers.size && !this.wipe && !this.paving && Math.abs(c.push[0]) + Math.abs(c.push[1]) < 2 && (c.resting || Math.abs(Math.log(c.z / c.zTo)) < 1e-3) && Math.abs(Math.log(c.z / c.zTo)) < 0.02; }
  keepUp(real) {
    const p = this.pace; if (!this.dust.ok || real > 1 || document.hidden) { p.ms.length = 0; p.sum = 0; return; } p.wait -= real;
    // only what is seen while nothing else is going on says anything about the crowd: not a moving view, new ground, or a page that is busy with itself
    p.quiet = this.busy || !this.calmView() || (this.spent > 9 && real * 1000 - this.spent < 8) ? 0 : (p.quiet || 0) + real; if (p.quiet < 0.25) { this.interrupted = false; return; } p.sum += real; if (this.interrupted && !p.skipped) p.skipped = true; else { p.skipped = false; p.ms.push(real * 1000); } this.interrupted = false; if (p.sum < 1 || p.ms.length < 12) return; p.sum = 0;
    const sorted = p.ms.slice().sort((a, b) => a - b), at = q => sorted[Math.floor((sorted.length - 1) * q)], most = p.most || 17.5, beat = clamp(Math.min(at(0.2), this.beat || 99), 4, most), usual = at(0.6), late = sorted.filter(m => m > Math.max(20, beat * 1.5)).length / sorted.length, card = this.dust.gpu; p.ms.length = 0; this.fps = 1000 / usual; if (p.wait > 0) return;
    // a phone saving its battery shows thirty pictures a second whatever it is asked to draw, and some are held up by something else.
    // If a much smaller crowd changes nothing, the crowd was not the reason, and everyone can come back.
    if (usual < 19) { p.tries = 0; p.most = 17.5; } if (p.tries >= 2 && usual > p.slow * 0.88 && usual < 55) { p.most = usual * 1.04; p.tries = 0; this.budget = p.had; this.dust.dim = false; this.ceiling = CROWD_MOST; p.wait = 1; this.fit(); return; }
    // the card says how long it needs, if the browser lets it. Half of every frame is as much as the crowd should take.
    // A card that cannot manage even a small crowd does without the light.
    const heavy = card !== null && card > beat * 0.62, easy = card !== null && card < beat * 0.42; if (!easy && (late > 0.14 || usual > most * 1.2 || heavy)) { if (!p.tries || usual < p.slow * 0.88) { p.had = this.budget; p.slow = usual; p.tries = 0; } p.tries++; if (this.budget <= 20000 && !this.dust.dim) { this.dust.dim = true; p.dims = (p.dims || 0) + 1; } this.budget = Math.max(15000, Math.min(this.budget, this.dust.drawn * 1.1) * (heavy && late < 0.14 ? clamp(beat * 0.5 / card, 0.5, 0.92) : clamp(most * 0.86 / usual, 0.35, 0.8))); if (!heavy || late > 0.14) this.ceiling = this.budget * 1.15; p.wait = 1.6; p.hold = this.t - (p.t || -99) < 60 ? Math.min(240, (p.hold || 20) * 2) : 20; p.t = this.t; }
    else if ((late < 0.07 || easy) && this.asked > this.budget * 0.98 && (this.budget < this.ceiling || this.t - p.t > (p.hold || 20))) { this.budget = Math.min(CROWD_MOST, this.budget * (easy ? clamp(beat * 0.45 / card, 1.1, 2) : 1.35)); if (this.t - p.t > (p.hold || 20)) this.ceiling = CROWD_MOST; p.wait = 0.4; if (this.dust.dim && this.budget > 9e4 && p.dims < 3) { this.dust.dim = false; this.dust.light.dawn(); } } else return; this.fit();
    try { if (!p.tries) localStorage.setItem('swarm-to-scale:crowd3', String(Math.round(this.budget))); } catch (e) { }
  }

  // Fewer of the large ones where the page itself cannot keep up with them, and all of them again once it can. New ground does not count.
  ease(ms) { this.spent = ms; if (this.busy || !this.calmView()) return; this.ms = (this.ms || ms) * 0.95 + ms * 0.05; const since = this.t - this.slow; if (this.ms > 11 && this.load > 0.35 && since > 2) { this.load *= 0.8; this.slow = this.t; } else if (this.load < 1 && this.ms < 7.5 && since > 5) { this.load = Math.min(1, this.load * 1.2); this.slow = this.t; } }
  step(dt) {
    if (!this.w) return; this.keepUp(dt); const real = Math.min(dt, 0.05); this.cam.step(real); this.trail(real); this.shape(real); dt = real * (this.calm ? 0.45 : 1) * Math.pow(this.cam.near, -0.72); this.t += dt; const start = performance.now();
    if (!this.settled && this.told) this.arrive(); if (!this.dust.ok) this.crowded = false; this.colony.hours = this.extra.hours || 0; if ((this.keepIn = (this.keepIn ?? 6) - real) < 0) { this.keepIn = 20; this.remember(); }
    this.populate(dt); const e = Math.min(1, dt * 2.6); for (const g of this.groups.values()) {
      g.size += (g.sizeTo - g.size) * e; if (g.dash > 0) g.dash -= dt; g.dust = g.dustTo >= g.dust ? Math.min(g.dustTo, g.dust + Math.max(12, (g.dustTo - g.dust) * 0.5, g.dustTo * 0.03) * dt) : g.dustTo;
    }
    if (this.wave) { if (this.wave.edge && this.wipe) this.wave.r = this.wipe.t ? this.wipe.r : -400; else this.wave.r += dt * 620; if (this.wave.r > this.span * 1.4 + 200) this.wave = null; }
    this.creep += (this.creepTo - this.creep) * Math.min(1, dt); if (this.wipe && (this.laid || (this.wipe.wait += real) > 0.9) && (this.wipe.t += dt / 0.9) >= 1) this.wipe = null; // the new ground waits until it is painted, and then spreads
    const g = this.egg; g.beat = Math.max(0, g.beat - dt * 2.4); g.show = Math.min(1, g.show + dt * 1.6);
    this.rise(dt); this.heaped = (this.heaped || 0) + dt; if (this.heaped > 0.045 || this.restless) { this.heap(this.heaped); this.heaped = 0; } this.move(dt); this.chew(dt); if (this.dust.ok) { this.dust.step(this, [...this.groups.values()], dt, real); this.greet = Math.max(0, this.greet - dt); }
    for (const b of this.bits) { b.t += dt; const pull = b.home ? clamp((b.t - 0.25) * 5, 0, 14) : 0; if (pull) { b.vx += ((this.hx - b.x) * 5 - b.vx) * Math.min(1, dt * pull); b.vy += ((this.hy - b.y) * 5 - b.vy) * Math.min(1, dt * pull); } else { b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; if (b.home && Math.hypot(b.x - this.hx, b.y - this.hy) < 18) { b.t = 9; g.beat = Math.max(g.beat, 0.45); } }
    this.bits = this.bits.filter(b => b.t < (b.home ? 1.6 : 0.8)); for (const p of this.pops) p.t += real; this.pops = this.pops.filter(p => p.t < 2.2);
    for (const r of this.rings) { const was = r.r; r.r += dt * 620; for (const b of this.bugs) if (r.names.includes(b.g.name)) { const d = Math.hypot(b.x - r.x, b.y - r.y); if (d >= was && d < r.r) b.white = 0.28; } } this.rings = this.rings.filter(r => r.r < this.span * 1.4 + 200);
    this.draw(real); const at = `${this.cam.x.toFixed(1)} ${this.cam.y.toFixed(1)} ${this.cam.z.toFixed(4)} ${this.cam.resting}`; if (at !== this.shown) { this.shown = at; this.onMove(); }
    // if this machine is slow, draw fewer bugs
    this.ease(performance.now() - start);
  }

  // everything on the ground is drawn in its own coordinates, through the camera
  base(x) { const { dpr, w, h, cam } = this, k = dpr * cam.z; x.setTransform(k, 0, 0, k, (w / 2 - cam.x * cam.z) * dpr, (h / 2 - cam.y * cam.z) * dpr); }
  draw(real) {
    const { w, h, dpr, hx, hy, cam } = this, z = cam.z; let x = this.x = this.back; const e = this.extra; Bake.turn(Math.abs(Math.log(z / cam.zTo)) > 0.02);
    // what walks about on the ground, under the crowd: only the patches it was in and is in now are painted again
    const spots = this.prey.map(p => [p.x, p.y, p.falls && p.t < 0.8 ? 260 : p.wide ? p.wide + this.big * 0.6 : p.r * 1.3 + this.big * 0.75]), pale = e.pale && this.paleAt(); if (e.rival) spots.push([...this.rivalAt(), this.big * 1.25]); if (e.giant) spots.push([...this.giantAt().slice(0, 2), this.huge()]); if (pale) spots.push([pale.x, pale.y, pale.size + 4]);
    const W = this.cv.width, H = this.cv.height, gone = (this.patches || []).map(([px, py, q]) => { const ax = Math.max(0, px), ay = Math.max(0, py); return [ax, ay, Math.min(W, px + q) - ax, Math.min(H, py + q) - ay]; }).filter(q => q[2] > 0 && q[3] > 0); this.lay(x, real, gone);
    this.patches = spots.map(([a, b, r]) => { const [sx, sy] = cam.see(a, b), R = r * z * dpr; return [Math.floor(sx * dpr - R), Math.floor(sy * dpr - R), Math.ceil(R * 2) + 2]; }); if (spots.length) { this.base(x); this.drawVisitors(x); for (const p of this.prey) this.drawPrey(p); }
    const groups = [...this.groups.values()].sort((a, b) => a.size - b.size), by = new Map(groups.map(g => [g, []])); for (const b of this.bugs) { const l = by.get(b.g); if (l) l.push(b); }
    const look = this.dust.lit(e.look) ? e.look : 0, few = []; for (const g of groups) { const size = g.size * z, near = z > 1.05 ? 1 - clamp((size - 230) / 200, 0, 1) : 1, list = by.get(g), s = look && !g.odd && !g.light && near > 0 && list.length && size >= 7 && this.dust.light.shape(g.skin, size * dpr); g.solid = !!s; if (s) few.push({ g, list, s, near }); }
    if (this.dust.ok) this.dust.draw(this, groups, few, e.look || 0);
    x = this.x = this.front; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    this.drawNest(); if (e.nature || e.fork || e.ghost) { x.save(); this.base(x); this.drawGhost(x); this.drawHeart(x); this.drawBuds(x); x.restore(); }
    let egged = false; for (const g of groups) { if (!egged && g.size > this.big * 0.2) { this.drawEgg(); egged = true; } this.drawGroup(g, by.get(g)); } if (!egged) this.drawEgg();

    this.base(x); this.drawEyed(x); const soil = tint(this.earth(), -0.3); for (const b of this.bits) { x.fillStyle = b.soil ? soil : PALE; x.beginPath(); x.arc(b.x, b.y, b.r * (b.home ? 1 : 1 - b.t / 0.8), 0, TAU); x.fill(); }
    x.strokeStyle = PALE; for (const r of this.rings) { x.globalAlpha = clamp(1 - r.r / (this.span * 1.4 + 200), 0, 1); x.lineWidth = 5 / z; x.beginPath(); x.arc(r.x, r.y, r.r, 0, TAU); x.stroke(); } x.globalAlpha = 1;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = PALE; x.fillStyle = INK; this.drawWeather(x); x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = PALE; x.fillStyle = INK; this.drawNames();
    for (const p of this.pops) { const k = p.t / 2.2, y = clamp(p.y, 130, h - 170) - 46 * (1 - Math.pow(1 - k, 3)), px = clamp(p.x, 84, w - 84); x.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; x.font = '750 21px "Swarm Sans", sans-serif'; x.lineWidth = 6; x.strokeText(p.text, px, y); x.fillText(p.text, px, y); } x.globalAlpha = 1;
  }
  // a little closer in, chambers and stores say what they are
  drawNames() {
    const { x, cam } = this, on = clamp((cam.near - 1.25) * 3, 0, 1); if (!on) return; x.globalAlpha = on; const plates = this.plates || (this.plates = new Map()), going = Math.abs(Math.log(cam.z / cam.zTo)) > 0.004; let writes = 1;
    // each name is written once and then only stamped. While the view zooms it is stretched, and written anew at the right size afterwards.
    const plate = (key, name, sum, size) => {
      let q = plates.get(key); if (q && q.name === name && q.dpr === this.dpr && ((q.sum === sum && (going || Math.abs(q.size - size) < 0.3)) || writes <= 0)) return q; if (writes-- <= 0) return null; if (!q) { const c = document.createElement('canvas'); plates.set(key, q = { c, x: c.getContext('2d') }); }
      const p = q.x, a = `800 ${size}px "Swarm Sans", sans-serif`, b = `650 ${size * 0.8}px "Swarm Sans", sans-serif`; p.font = a; let wide = p.measureText(name).width; p.font = b; wide = Math.ceil(Math.max(wide, p.measureText(sum).width) + size * 0.6); const W = Math.ceil(wide * this.dpr), H = Math.ceil(size * 2.6 * this.dpr); if (q.c.width < W || q.c.width > W * 1.5 || q.c.height !== H) { q.c.width = W; q.c.height = H; } else { p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, q.c.width, H); }
      p.setTransform(this.dpr, 0, 0, this.dpr, q.c.width / 2, size * 1.1 * this.dpr); p.textAlign = 'center'; p.lineJoin = 'round'; p.strokeStyle = PALE; p.fillStyle = INK; p.lineWidth = size * 0.34; p.font = a; p.strokeText(name, 0, 0); p.fillText(name, 0, 0); p.font = b; p.strokeText(sum, 0, size * 1.02); p.fillText(sum, 0, size * 1.02); return Object.assign(q, { name, sum, size, dpr: this.dpr });
    };
    const put = (wx, wy, r, name, sum) => { const [sx, sy] = cam.see(wx, wy), R = r * cam.z; if (R < 30 || R > this.w * 1.1 || sx < -60 || sy < -20 || sx > this.w + 60 || sy > this.h + 20) return; const size = clamp(R * 0.3, 14, 24), q = plate(name, name, sum(), size); if (!q) return; const k = size / q.size, W = q.c.width / this.dpr * k, H = q.c.height / this.dpr * k, at = v => going ? v : Math.round(v * this.dpr) / this.dpr; x.drawImage(q.c, at(sx - W / 2), at(sy - size * 1.1), W, H); };
    for (const g of this.groups.values()) { const c = this.colony.room(g.name); if (c && g.label && !g.odd) put(c.x, c.y, Math.max(c.r, 40), g.label, g.sumOf); }
    for (const s of Object.values(this.stock)) if (s.items.length > 3 && s.sumOf) put(this.hx + Math.cos(s.at) * this.nest * 0.5, this.hy, this.nest * 0.45, s.label, s.sumOf); x.globalAlpha = 1; if (plates.size > 60) plates.clear();
  }
  // the chamber in the middle of the view
  lookingAt() { let best = null, near = Infinity; const { cam, hx, hy } = this; for (const c of this.colony.rooms.values()) { if (c.hall || !this.groups.has(c.name)) continue; const q = Math.hypot(hx + c.x - cam.x, hy + c.y - cam.y), d = q - c.r; if (d < near) { near = d; best = c.name; } } const nest = Math.hypot(hx - cam.x, hy - cam.y) - this.nest; return nest < near ? 'nest' : best; }

  // the picture of a kind has just been changed for one with more detail, or less: what it was, and how far it has faded into the new one
  turned(g, f) { const t = this.clock || 0; if (g.face !== f) { g.was = g.face && g.face.px !== f.px && g.face.c.width ? g.face : null; g.face = f; g.turnedAt = t; } const k = (t - g.turnedAt) / 0.3; if (!g.was || k >= 1 || !g.was.c.width) { g.was = null; return null; } return { f: g.was, k }; }
  drawGroup(g, list) {
    if (!list || !list.length) return; const { x, dpr, cam, w, h } = this, z = cam.z, size = g.size * z, hal = this.floor(), near = z > 1.05 ? 1 - clamp((size - 230) / 200, 0, 1) : 1; if (near <= 0) return; x.globalAlpha = near; // look past the giants to see the small
    if (g.solid) this.base(x); // the graphics card has drawn them
    else if (size < (this.dust.ok ? Math.min(7, 9 / dpr) : 10.5)) { // too small for legs: every one is a short stroke, all drawn at once
      this.base(x); const s0 = this.seen(g) / z; x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = Math.max(1.3 / z, s0 * 0.3); x.beginPath(); for (const b of list) { const l = s0 * 0.42 * b.s, c = Math.cos(b.a) * l, s = Math.sin(b.a) * l; x.moveTo(b.x - c, b.y - s); x.lineTo(b.x + c, b.y + s); } x.stroke();
      if (size * dpr > 6) { x.lineWidth = 0.7 / z; x.beginPath(); for (const b of list) { const c = Math.cos(b.a), s = Math.sin(b.a), l = s0 * 0.4, k = Math.sin(b.walk * 2) * 0.25 * s0; x.moveTo(b.x - s * l + c * k, b.y + c * l + s * k); x.lineTo(b.x + s * l - c * k, b.y - c * l - s * k); } x.stroke(); }
    } else {
      const px = [12, 16, 24, 32, 48, 64, 96, 128].find(v => v >= size * 0.95), ink = px && Bake.get(g.skin, px, dpr, g.light ? PALE : INK, g.light ? INK : PALE, hal), W = this.wipe, was = W && px && Bake.get(g.skin, px, dpr, g.light ? PALE : INK, g.light ? INK : PALE, this.floorOf(W.from)), fade = ink && this.turned(g, ink); let pale = null;
      for (const b of list) {
        const sx = (b.x - cam.x) * z + w / 2, sy = (b.y - cam.y) * z + h / 2; if (sx < -size || sy < -size || sx > w + size || sy > h + size) continue; const f = px && (b.white > 0 ? pale || (pale = Bake.get(g.skin, px, dpr, PALE, INK, hal)) : was && Math.hypot(b.x - this.hx, b.y - this.hy) > W.r ? was : ink), s = Math.max(0.01, b.s) * dpr * (px ? size / f.px : size), c = Math.cos(b.a) * s, q = Math.sin(b.a) * s;
        if (!px) { x.setTransform(c, q, -q, c, sx * dpr, sy * dpr); drawBug(x, g.skin, b.walk * TAU / 4, b.white > 0 || g.light ? PALE : INK, b.white > 0 || g.light ? INK : PALE); continue; } // close enough to draw properly
        const step = Math.floor(b.walk * 2) & 7; if (fade && f === ink) { const e = s * f.px / fade.f.px, v = Math.cos(b.a) * e, u = Math.sin(b.a) * e; x.setTransform(v, u, -u, v, sx * dpr, sy * dpr); fade.f.put(x, step); x.globalAlpha = near * fade.k; } x.setTransform(c, q, -q, c, sx * dpr, sy * dpr); f.put(x, step); if (fade) x.globalAlpha = near;
      }
      this.base(x);
    }
    // looked at closely, nurses carry larvae and drones carry meat
    if (this.extra.close && size > 15 && !g.odd && !list.some(b => b.role === 'dig')) { const what = /~nurse/.test(g.skin) ? '@larva' : '@meat', q = Math.max(6, size * 0.34), at = [12, 24, 48].find(v => v >= q) || 48, f = Bake.get(what, at, dpr, what === '@larva' ? INK : hal, PALE); for (const b of list) if (b.full) { const d = size * 0.56, sx = (b.x - cam.x) * z + w / 2 + Math.cos(b.a) * d, sy = (b.y - cam.y) * z + h / 2 + Math.sin(b.a) * d, k = q / f.px * dpr, c = Math.cos(b.a) * k, s = Math.sin(b.a) * k; x.setTransform(c, s, -s, c, sx * dpr, sy * dpr); f.put(x, 0); } this.base(x); x.globalAlpha = 1; return; }
    for (const dirt of [false, true]) { x.fillStyle = dirt ? tint(this.earth(), -0.34) : PALE; x.beginPath(); for (const b of list) if (b.full && (b.role === 'dig') === dirt) { const s = this.seen(g) / z, d = s * 0.5 + 1 / z, r = Math.max(1.7 / z, s * 0.13), cx = b.x + Math.cos(b.a) * d, cy = b.y + Math.sin(b.a) * d; x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, TAU); } x.fill(); } x.globalAlpha = 1;
  }

  // something white, r across: flat to begin with, and rounder as the swarm turns solid. a: how far it has been turned already
  chalk(r, a) { const k = clamp(((this.extra.look || 0) - 1.4) / 4, 0, 1); if (!k || !(r > 0)) return PALE; const G = this.colour(), c = Math.cos(-a), s = Math.sin(-a), X = -0.34 * r, Y = -0.42 * r, g = this.x.createRadialGradient(X * c - Y * s, X * s + Y * c, r * 0.1, 0, 0, r * 1.35); g.addColorStop(0, PALE); g.addColorStop(0.55, mixHex('#ffffff', G, 0.1 * k)); g.addColorStop(1, mixHex('#ffffff', G, 0.62 * k)); return g; }
  drawPrey(p) {
    const { x, dpr } = this, z = this.cam.z; x.save(); x.translate(p.x, p.y); if (p.falls && p.t < 0.55) { const k = 1 - p.t / 0.55, h = k * k; x.fillStyle = 'rgba(12,6,24,.16)'; x.beginPath(); x.ellipse(0, 0, p.r * (1 - 0.4 * h), p.r * 0.86 * (1 - 0.4 * h), 0, 0, TAU); x.fill(); x.translate(-60 * h, -190 * h); x.scale(1 + 0.7 * h, 1 + 0.7 * h); x.globalAlpha = Math.min(1, p.t * 6); } x.fillStyle = PALE;
    if (p.kind === 'meat') {
      const n = p.v.length, lit = Math.min(1, this.extra.look || 0), at = i => { const r = p.v[(i + n) % n], a = (i + 0.5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }, lump = () => { x.beginPath(); for (let i = 0; i <= n; i++) { const [ax, ay] = at(i), [bx, by] = at(i + 1); i ? x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2) : x.moveTo((ax + bx) / 2, (ay + by) / 2); } x.fill(); }; if (lit && !(p.t < 0.55)) { const d = 2.6 * lit; x.save(); x.translate(d * 0.8, d); x.rotate(p.a); x.fillStyle = `rgba(12,6,24,${0.2 * lit})`; lump(); x.restore(); } x.rotate(p.a); x.fillStyle = this.chalk(p.r, p.a); lump(); if (p.hp > 0.6) { x.strokeStyle = this.colour(); x.lineWidth = p.r * 0.13; x.beginPath(); x.arc(p.r * 0.2, -p.r * 0.12, p.r * 0.23, 0, TAU); x.stroke(); }
    } else if (p.kind === 'eggs') { const lit = Math.min(1, this.extra.look || 0); if (lit && !(p.t < 0.55)) { x.fillStyle = `rgba(12,6,24,${0.2 * lit})`; x.beginPath(); for (const q of p.parts) if (q.hp > 0) { const X = q.x * 1.25 + 1.4 * lit, Y = q.y * 1.25 + 1.8 * lit; x.moveTo(X + this.big * 0.12, Y); x.ellipse(X, Y, this.big * 0.12, this.big * 0.1, 0, 0, TAU); } x.fill(); x.fillStyle = PALE; } for (const q of p.parts) if (q.hp > 0) { x.save(); x.translate(q.x * 1.25, q.y * 1.25); x.fillStyle = this.chalk(this.big * 0.125, 0); x.beginPath(); x.ellipse(0, 0, this.big * 0.125, this.big * 0.095, q.a, 0, TAU); x.fill(); x.restore(); x.fillStyle = INK; x.beginPath(); x.arc(q.x * 1.25, q.y * 1.25, this.big * 0.022, 0, TAU); x.fill(); x.fillStyle = PALE; } }
    else {
      const moth = p.kind === 'moth', name = moth ? 'moth' : p.name, size = this.big * (moth ? 0.62 : 0.46), big = size * z > 100, px = moth ? 96 : 64, f = big ? null : Bake.get(name, px, dpr, PALE, INK);
      const one = (qx, qy, a, walk, s = 1) => { x.save(); x.translate(qx, qy); x.rotate(a); x.scale(s, s); if (big) { x.scale(size, size); drawBug(x, name, walk * TAU / 4, PALE, INK); } else { x.scale(size / f.px, size / f.px); f.put(x, Math.floor(walk * 2) & 7); } x.restore(); }; if (moth) one(0, 0, p.a, p.t * 16); else { const lit = Math.min(1, this.extra.look || 0); if (lit && !big) { const sh = Bake.get(name, px, dpr, INK, INK); x.globalAlpha = 0.26 * lit; for (const q of p.parts) if (q.s > 0.02) { x.save(); x.translate(q.x - p.x + size * 0.05, q.y - p.y + size * 0.065); x.rotate(q.a); x.scale(size / sh.px * q.s, size / sh.px * q.s); sh.put(x, Math.floor(q.walk) & 7); x.restore(); } x.globalAlpha = 1; } for (const q of p.parts) if (q.s > 0.02) one(q.x - p.x, q.y - p.y, q.a, q.walk / 2, q.s); }
    }
    x.restore();
  }

  // what the egg remembers: a band for each step of ancestry, a spot for each mutation
  shell(x, R) {
    const { bands = 0, spots = 0 } = this.extra; if (!bands && !spots) return; x.save(); x.clip(); x.strokeStyle = x.fillStyle = INK; x.lineWidth = R * 0.05; x.lineJoin = 'round'; for (let i = 0; i < Math.min(5, bands); i++) { const y = R * (0.86 - i * 0.12); x.beginPath(); for (let k = -8; k <= 8; k++) x.lineTo(k * R * 0.125, y + (k & 1 ? -1 : 1) * R * 0.035); x.stroke(); }
    for (let i = 0; i < spots; i++) { const a = i * 2.4, r = R * (0.62 + 0.24 * ((i * 0.618) % 1)); x.beginPath(); x.arc(Math.cos(a) * r * 0.9, -R * 0.15 + Math.sin(a) * r, R * (0.045 + 0.03 * ((i * 0.37) % 1)), 0, TAU); x.fill(); } x.restore();
  }
  drawEgg() {
    const e = this.egg, { x } = this; if (!e.name) return; this.base(x);
    const grow = 0.62 + 0.38 * e.part, R = this.big * 0.5 * grow * (e.show * (1.7 - 0.7 * e.show)) * (1 + 0.1 * e.beat), shake = e.ready ? Math.sin(this.t * 26) * 0.1 * Math.max(0, Math.sin(this.t * 3.1)) : Math.sin(this.t * 1.3) * 0.025;
    const oval = () => { x.beginPath(); x.moveTo(0, -R * 1.22); x.bezierCurveTo(R * 0.72, -R * 1.22, R * 0.95, -R * 0.1, R * 0.95, R * 0.25); x.bezierCurveTo(R * 0.95, R * 0.78, R * 0.52, R, 0, R); x.bezierCurveTo(-R * 0.52, R, -R * 0.95, R * 0.78, -R * 0.95, R * 0.25); x.bezierCurveTo(-R * 0.95, -R * 0.1, -R * 0.72, -R * 1.22, 0, -R * 1.22); x.fill(); }, lit = Math.min(1, this.extra.look || 0);
    x.save(); x.translate(this.hx, this.hy); if (lit) { x.save(); x.translate(3 * lit, 4 * lit); x.rotate(shake); x.fillStyle = `rgba(12,6,24,${0.2 * lit})`; oval(); x.restore(); } x.rotate(shake); x.fillStyle = this.chalk(R, 0); oval();
    this.shell(x, R); const s = R * (0.45 + 0.85 * e.part); x.rotate(-Math.PI / 2 + Math.sin(this.t * 0.9) * 0.12); x.scale(s, s); x.globalAlpha = 0.25 + 0.75 * e.part; if (s > 1) drawBug(x, e.name, this.t * (e.ready ? 9 : 2), INK, PALE); x.restore(); x.globalAlpha = 1;
  }
}
