// The swarm on screen. One flat colour, black bugs, and one rule: black eats white.
// It is a picture of the game, not a way to play it: the swarm forages and hunts by itself,
// and nothing that happens here changes a number.
// The biggest kind you own is drawn largest and every older kind half the size of the next,
// so each new creature pulls the view back and turns yesterday's giants into ants.

const GROUNDS = ['#f2b632', '#ef8a3e', '#ea6f5c', '#e0769f', '#ab84da', '#7896ec', '#4baada', '#37b5a2', '#72bb58', '#d9a27c'];
const INK = '#17131a', PALE = '#fff', STEP = 0.5, TAU = Math.PI * 2;
const CAPS = { chain: [15, 52, 190, 420, 800], army: [6, 18, 60] }; // most bugs drawn, by age of the kind
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const turnTo = (a, b, f) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + d * f; };

class Field {
  constructor(canvas) {
    this.cv = canvas; this.x = canvas.getContext('2d', { alpha: false }); this.t = 0; this.w = this.h = 0;
    this.groups = new Map(); this.bugs = []; this.prey = []; this.bits = []; this.pops = []; this.rings = [];
    this.ground = 0; this.wipe = null; this.zoom = 0; this.zoomTo = 0; this.creep = 0; this.creepTo = 0; this.egg = { name: null, part: 0, ready: false, beat: 0, show: 0 };
    this.anchor = { x: 0, y: 0 }; this.raid = null; this.hand = null; this.next = 4; this.load = 1; this.slow = 0; this.calm = false; this.kinds = ['meat'];
    this.marks = Array.from({ length: 80 }, () => ({ a: rnd(TAU), l: rnd(), s: rnd(0.6, 1.4), k: rnd() < 0.5 }));
    this.spots = [0, 1, 2].map(i => ({ a: i * 2.1 + rnd(1), r: rnd(0.8, 1), t: rnd(8, 24) }));
    // touch the ground and the swarm comes to look. It is only for fun.
    const at = e => { const b = canvas.getBoundingClientRect(); this.hand = { x: e.clientX - b.left, y: e.clientY - b.top, down: true, t: 0 }; }, up = () => { if (this.hand) this.hand.down = false; };
    canvas.addEventListener('pointerdown', at); canvas.addEventListener('pointermove', e => { if (this.hand && this.hand.down) at(e); }); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', up);
  }

  resize(w, h, dpr, top, bottom) {
    const first = !this.w; this.w = w; this.h = h; this.dpr = dpr; const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    if (h - top - bottom < 250) { top *= 0.35; bottom *= 0.75; } const free = Math.max(150, h - top - bottom); this.hx = w / 2; this.hy = top + free / 2; this.rx = w / 2 - 14; this.ry = free / 2 - 6; this.big = clamp(Math.min(w, free) * 0.17, 40, 104); this.roomy = clamp(w * h / 330000, 0.7, 2.4);
    if (first) { this.anchor.x = this.hx; this.anchor.y = this.hy; }
  }

  // ---- what the game tells the swarm
  // list: { name, laps (log10 of the count), count, age (0 = newest kind), army }
  set(list, territory) {
    const seen = new Set(), only = list.filter(q => !q.army).length < 2 ? 2.4 : 1;
    for (const q of list) {
      const caps = CAPS[q.army ? 'army' : 'chain']; if (q.age >= caps.length) continue; seen.add(q.name);
      let g = this.groups.get(q.name); if (!g) this.groups.set(q.name, g = { name: q.name, n: 0, size: 0, army: q.army, flash: 0 });
      g.age = q.age; g.want = Math.min(q.count, Math.round(caps[q.age] * (q.age ? 1 : only) * this.roomy * this.load * (0.12 + 0.88 * (1 - Math.exp(-q.laps / 3.2))))); g.sizeTo = this.big * (q.army ? 0.66 : 1) * Math.pow(STEP, q.age); if (!g.size) g.size = g.sizeTo;
    }
    for (const g of this.groups.values()) if (!seen.has(g.name)) { g.want = 0; g.sizeTo = this.big * Math.pow(STEP, 6); }
    this.creepTo = territory > 0 ? 0.3 + 0.055 * territory : 0;
  }
  setEgg(name, part, ready) { const e = this.egg; if (e.name !== name) { e.name = name; e.show = 0; } e.part = part; e.ready = ready; }
  // a few newborns run out of the egg however big the numbers already are
  born(name, n) { const g = this.groups.get(name); if (!g) return; g.burst = Math.min(40, (g.burst || 0) + n); this.egg.beat = 1; }
  evolve(name, stage) { // a bigger creature: new ground, and everything else shrinks a step
    this.wipe = { from: this.ground, t: 0 }; this.ground = stage % GROUNDS.length; this.zoomTo += Math.log(1 / STEP); this.egg.beat = 2; this.egg.show = 0;
    for (let i = 0; i < 26; i++) this.bit(this.hx, this.hy, rnd(TAU), rnd(120, 420), rnd(3, 9), null);
  }
  mutate(names) { this.rings.push({ x: this.hx, y: this.hy, r: 0, names }); }
  pop(x, y, text) { this.pops.push({ x, y, text, t: 0 }); if (this.pops.length > 8) this.pops.shift(); }
  bit(x, y, a, v, r, home) { if (this.bits.length < 160) this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, home, t: 0 }); }
  colour() { return GROUNDS[this.ground]; }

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
  spawnBug(g) {
    const a = rnd(TAU); return { g, x: this.hx + Math.cos(a) * 6, y: this.hy + Math.sin(a) * 6, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, a, s: 0, u: g.army ? rnd(0.6, 1) : rnd(), o: rnd(TAU), way: rnd() < 0.86 ? 1 : -1, agile: rnd(1.6, 4.2), walk: rnd(4), wob: rnd(TAU), hunter: rnd() < (g.age > 1 ? 0.36 : 0.17), trail: !g.army && (g.age > 1 || this.groups.size < 3) && rnd() < 0.17 ? Math.floor(rnd(3)) : -1, out: true, full: false, white: 0 };
  }
  populate() {
    const have = new Map(); for (const b of this.bugs) if (!b.dying) have.set(b.g, (have.get(b.g) || 0) + 1);
    for (const g of this.groups.values()) {
      let n = have.get(g) || 0, add = Math.min(g.want - n, g.burst ? 6 : 10); if (g.burst > 0 && add <= 0) add = Math.min(2, Math.ceil(g.burst / 6)); if (g.burst) g.burst = Math.max(0, g.burst - Math.max(add, 1));
      for (let i = 0; i < add; i++) this.bugs.push(this.spawnBug(g));
      for (let i = 0, over = Math.min(n + Math.max(0, add) - g.want, 6); i < over; i++) { const b = this.bugs.find(q => q.g === g && !q.dying); if (b) b.dying = true; }
      if (!g.want && !n) this.groups.delete(g.name);
    }
  }
  move(dt) {
    const hx0 = this.hx, hy0 = this.hy; let area = 0; for (const b of this.bugs) { const r = b.g.size * 0.6; area += r * r; }
    const hole = this.big * 0.62, home = this.hand ? 0 : 1;
    if (this.hand && !this.hand.down) { this.hand.t += dt; if (this.hand.t > 1.1) this.hand = null; }
    const goal = this.hand || { x: this.hx, y: this.hy }, f = Math.min(1, dt * (home ? 2.2 : 7)); this.anchor.x += (goal.x - this.anchor.x) * f; this.anchor.y += (goal.y - this.anchor.y) * f;
    // the swarm fills an ellipse that grows with it, never past the edges of the field
    const need = Math.sqrt(area * 1.9 / Math.PI) + hole, squeeze = home ? 1 : 0.62, ex = Math.min(this.rx, need) * squeeze, ey = Math.min(this.ry, need * need / Math.min(this.rx, need)) * squeeze; this.spread = Math.max(ex, ey);
    // a third of them go after whatever wanders in
    if (this.raid && this.raid.gone) this.raid = null; if (!this.raid) this.raid = this.prey.find(p => p.kind !== 'moth' && p.t > 2 && p.t < p.life) || null;
    for (const s of this.spots) { s.t -= dt; if (s.t < 0) { s.a = rnd(TAU); s.t = rnd(14, 26); } }
    for (const b of this.bugs) {
      const g = b.g, size = g.size; let tx, ty, top = 60 + 1500 / (size + 9) + (home ? 0 : 150), near = 1;
      b.o += b.way * dt * (0.16 + 0.12 * (1 - b.u)); const wob = Math.sin(this.t * 0.8 + b.wob) * 0.1, r = Math.sqrt(clamp(b.u + wob, 0, 1));
      if (b.trail >= 0 && home && !b.dying) { // foragers walk in lines between the egg and a feeding spot, and carry something white back
        const s = this.spots[b.trail], sx = this.hx + Math.cos(s.a) * (this.w / 2 + 30) * s.r, sy = this.hy + Math.sin(s.a) * (this.ry + 60) * s.r, lane = b.out ? 1 : -1, px = -Math.sin(s.a) * lane * (4 + size * 0.25), py = Math.cos(s.a) * lane * (4 + size * 0.25), zig = Math.sin(this.t * 2 + b.wob) * 5;
        const fx = b.out ? sx : this.hx + Math.cos(s.a) * hole * 0.7, fy = b.out ? sy : this.hy + Math.sin(s.a) * hole * 0.7, dx = fx - b.x, dy = fy - b.y, d = Math.hypot(dx, dy) || 1; if (d < 22) { b.out = !b.out; b.full = !b.out; }
        const along = Math.min(d, 60); tx = b.x + dx / d * along; ty = b.y + dy / d * along; const mid = (b.x - this.hx) * -Math.sin(s.a) + (b.y - this.hy) * Math.cos(s.a); tx += -Math.sin(s.a) * (-mid * 0.6) + px + zig * 0.4; ty += Math.cos(s.a) * (-mid * 0.6) + py + zig * 0.4;
      } else if (b.hunter && this.raid && home) { const q = this.raid, a = b.o * 1.7, d = q.r * (0.5 + 0.7 * b.u) + size * 0.55; tx = q.x + Math.cos(a) * d; ty = q.y + Math.sin(a) * d; top += 60; }
      else { const c = Math.cos(b.o), s = Math.sin(b.o), hr = home ? hole + size * 0.25 : 0; tx = this.anchor.x + c * (hr + Math.max(0, ex - hr) * r); ty = this.anchor.y + s * (hr + Math.max(0, ey - hr) * r); }
      const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1, v = Math.min(top, d * 2.6 * near), k = Math.min(1, dt * b.agile * (home ? 1 : 1.7)); b.vx += (dx / d * v - b.vx) * k; b.vy += (dy / d * v - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 3) b.a = turnTo(b.a, Math.atan2(b.vy, b.vx), Math.min(1, dt * 7)); b.walk += sp * dt / (size * 0.13 + 1.2);
      b.s = b.dying ? b.s - dt * 3 : Math.min(1, b.s + dt * 3.4); if (b.white > 0) b.white -= dt;
    }
    // the big ones give each other room, and nobody sits on the egg
    const large = this.bugs.filter(b => b.g.size > 24 && b.trail < 0), keep = hole * 1.12;
    for (let i = 0; i < large.length; i++) {
      const a = large[i]; for (let j = i + 1; j < large.length; j++) { const b = large[j], dx = b.x - a.x, dy = b.y - a.y, room = (a.g.size + b.g.size) * 0.5, d2 = dx * dx + dy * dy; if (d2 < room * room && d2 > 0.01) { const d = Math.sqrt(d2), push = (room - d) * Math.min(1, dt * 9), ra = b.g.size / (a.g.size + b.g.size); a.x -= dx / d * push * ra; a.y -= dy / d * push * ra; b.x += dx / d * push * (1 - ra); b.y += dy / d * push * (1 - ra); } }
      const ex2 = a.x - hx0, ey2 = a.y - hy0, d = Math.hypot(ex2, ey2) || 1, far = keep + a.g.size * 0.34; if (d < far && a.s >= 1) { const push = (far - d) * Math.min(1, dt * 6); a.x += ex2 / d * push; a.y += ey2 / d * push; }
    }
    if (this.bugs.some(b => b.dying && b.s <= 0)) this.bugs = this.bugs.filter(b => !b.dying || b.s > 0);
  }

  step(dt) {
    if (!this.w) return; dt = Math.min(dt, 0.05) * (this.calm ? 0.45 : 1); this.t += dt; const start = performance.now();
    this.populate(); const e = Math.min(1, dt * 2.6); for (const g of this.groups.values()) g.size += (g.sizeTo - g.size) * e;
    this.zoom += (this.zoomTo - this.zoom) * e; this.zoomTo += dt * 0.012; this.creep += (this.creepTo - this.creep) * Math.min(1, dt); if (this.wipe && (this.wipe.t += dt / 0.9) >= 1) this.wipe = null;
    const g = this.egg; g.beat = Math.max(0, g.beat - dt * 2.4); g.show = Math.min(1, g.show + dt * 1.6);
    this.move(dt); this.chew(dt);
    for (const b of this.bits) { b.t += dt; const pull = b.home ? clamp((b.t - 0.25) * 5, 0, 14) : 0; if (pull) { b.vx += ((this.hx - b.x) * 5 - b.vx) * Math.min(1, dt * pull); b.vy += ((this.hy - b.y) * 5 - b.vy) * Math.min(1, dt * pull); } else { b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; if (b.home && Math.hypot(b.x - this.hx, b.y - this.hy) < 18) { b.t = 9; g.beat = Math.max(g.beat, 0.45); } }
    this.bits = this.bits.filter(b => b.t < (b.home ? 1.6 : 0.8)); for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < 2.2);
    for (const r of this.rings) { const was = r.r; r.r += dt * 620; for (const b of this.bugs) if (r.names.includes(b.g.name)) { const d = Math.hypot(b.x - r.x, b.y - r.y); if (d >= was && d < r.r) b.white = 0.28; } } this.rings = this.rings.filter(r => r.r < Math.max(this.w, this.h));
    this.draw();
    // if this machine is slow, draw fewer bugs
    const ms = performance.now() - start; this.ms = (this.ms || ms) * 0.95 + ms * 0.05; if (this.ms > 11 && this.load > 0.35 && this.t - this.slow > 2) { this.load *= 0.8; this.slow = this.t; }
  }

  draw() {
    const { x, w, h, dpr, hx, hy } = this; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalAlpha = 1;
    x.fillStyle = GROUNDS[this.wipe ? this.wipe.from : this.ground]; x.fillRect(0, 0, w, h);
    if (this.wipe) { const k = this.wipe.t; x.fillStyle = this.colour(); x.beginPath(); x.arc(hx, hy, k * k * (3 - 2 * k) * Math.hypot(w, h) * 0.75, 0, TAU); x.fill(); }
    if (this.creep > 0.01) { x.fillStyle = 'rgba(0,0,0,.075)'; x.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, r = this.creep * (1 + 0.05 * Math.sin(a * 5 + this.t * 0.2) + 0.03 * Math.sin(a * 9 - this.t * 0.13)); x.lineTo(hx + Math.cos(a) * r * w * 0.62, hy + Math.sin(a) * r * this.ry * 1.25); } x.fill(); }
    // specks on the ground slide towards the middle as the swarm outgrows the place
    x.fillStyle = 'rgba(0,0,0,.11)'; const far = Math.hypot(w, h) * 0.6; for (const m of this.marks) { const l = ((m.l * 3.2 - this.zoom) % 3.2 + 3.2) % 3.2, r = far * Math.exp(l - 3.2), s = m.s * (1 + r * 0.011); const px = hx + Math.cos(m.a) * r, py = hy + Math.sin(m.a) * r; if (px < -9 || py < -9 || px > w + 9 || py > h + 9) continue; x.beginPath(); m.k ? x.arc(px, py, s, 0, TAU) : x.ellipse(px, py, s * 2.1, s * 0.75, m.a * 7, 0, TAU); x.fill(); }

    for (const p of this.prey) this.drawPrey(p);
    const groups = [...this.groups.values()].sort((a, b) => a.size - b.size), by = new Map(groups.map(g => [g, []])); for (const b of this.bugs) { const l = by.get(b.g); if (l) l.push(b); }
    let egged = false; for (const g of groups) { if (!egged && g.size > this.big * 0.2) { this.drawEgg(); egged = true; } this.drawGroup(g, by.get(g)); } if (!egged) this.drawEgg();

    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = PALE; for (const b of this.bits) { x.beginPath(); x.arc(b.x, b.y, b.r * (b.home ? 1 : 1 - b.t / 0.8), 0, TAU); x.fill(); }
    x.strokeStyle = PALE; for (const r of this.rings) { x.globalAlpha = clamp(1 - r.r / Math.max(w, h), 0, 1); x.lineWidth = 5; x.beginPath(); x.arc(r.x, r.y, r.r, 0, TAU); x.stroke(); } x.globalAlpha = 1;
    x.textAlign = 'center'; x.lineJoin = 'round'; for (const p of this.pops) { const k = p.t / 2.2, y = clamp(p.y, 130, h - 170) - 46 * (1 - Math.pow(1 - k, 3)), px = clamp(p.x, 84, w - 84); x.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; x.font = '750 21px "Swarm Sans", sans-serif'; x.lineWidth = 6; x.strokeStyle = PALE; x.fillStyle = INK; x.strokeText(p.text, px, y); x.fillText(p.text, px, y); } x.globalAlpha = 1;
  }

  drawGroup(g, list) {
    if (!list || !list.length) return; const { x, dpr } = this, size = g.size;
    if (size < 10.5) { // too small for legs: every one is a short stroke, all drawn at once
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = Math.max(1.3, size * 0.3); x.beginPath(); for (const b of list) { const l = size * 0.42 * b.s, c = Math.cos(b.a) * l, s = Math.sin(b.a) * l; x.moveTo(b.x - c, b.y - s); x.lineTo(b.x + c, b.y + s); } x.stroke();
      if (size > 6) { x.lineWidth = 0.7; x.beginPath(); for (const b of list) { const c = Math.cos(b.a), s = Math.sin(b.a), l = size * 0.4, k = Math.sin(b.walk * 2) * 0.25 * size; x.moveTo(b.x - s * l + c * k, b.y + c * l + s * k); x.lineTo(b.x + s * l - c * k, b.y - c * l - s * k); } x.stroke(); }
    } else {
      const px = [12, 16, 24, 32, 48, 64, 96, 128].find(v => v >= size * 0.95) || 128, ink = Bake.get(g.name, px, dpr, INK, PALE); let pale = null;
      for (const b of list) { const f = (b.white > 0 ? pale || (pale = Bake.get(g.name, px, dpr, PALE, INK)) : ink), s = size / px * (b.s < 1 && !b.dying ? b.s * (1.9 - 0.9 * b.s) : Math.max(0.01, b.s)) * dpr, c = Math.cos(b.a) * s, q = Math.sin(b.a) * s, half = f.box / 2; x.setTransform(c, q, -q, c, b.x * dpr, b.y * dpr); x.drawImage(f[Math.floor(b.walk) & 3], -half, -half, f.box, f.box); }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    x.fillStyle = PALE; x.beginPath(); for (const b of list) if (b.full) { const d = size * 0.5 + 1, r = Math.max(1.7, size * 0.13), cx = b.x + Math.cos(b.a) * d, cy = b.y + Math.sin(b.a) * d; x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, TAU); } x.fill();
  }

  drawPrey(p) {
    const { x, dpr } = this; x.save(); x.translate(p.x, p.y); x.fillStyle = PALE;
    if (p.kind === 'meat') {
      x.rotate(p.a); const n = p.v.length, at = i => { const r = p.v[(i + n) % n], a = (i + 0.5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }; x.beginPath(); for (let i = 0; i <= n; i++) { const [ax, ay] = at(i), [bx, by] = at(i + 1); i ? x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2) : x.moveTo((ax + bx) / 2, (ay + by) / 2); } x.fill();
    } else if (p.kind === 'eggs') { for (const q of p.parts) if (q.hp > 0) { x.beginPath(); x.ellipse(q.x * 1.25, q.y * 1.25, this.big * 0.125, this.big * 0.095, q.a, 0, TAU); x.fill(); x.fillStyle = INK; x.beginPath(); x.arc(q.x * 1.25, q.y * 1.25, this.big * 0.022, 0, TAU); x.fill(); x.fillStyle = PALE; } }
    else { const px = p.kind === 'moth' ? 64 : 48, f = Bake.get(p.kind === 'moth' ? 'moth' : p.name, px, dpr, PALE, INK), size = p.kind === 'moth' ? this.big * 0.62 : this.big * 0.46; const one = (qx, qy, a, i) => { x.save(); x.translate(qx, qy); x.rotate(a); x.scale(size / px, size / px); x.drawImage(f[i & 3], -f.box / 2, -f.box / 2, f.box, f.box); x.restore(); }; if (p.kind === 'moth') one(0, 0, p.a, Math.floor(p.t * 16)); else for (const q of p.parts) if (q.hp > 0) one(q.x, q.y, q.a, Math.floor(q.w)); }
    x.restore();
  }

  drawEgg() {
    const e = this.egg, { x, dpr } = this; if (!e.name) return; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const grow = 0.62 + 0.38 * e.part, R = this.big * 0.5 * grow * (e.show * (1.7 - 0.7 * e.show)) * (1 + 0.1 * e.beat), shake = e.ready ? Math.sin(this.t * 26) * 0.1 * Math.max(0, Math.sin(this.t * 3.1)) : Math.sin(this.t * 1.3) * 0.025;
    x.save(); x.translate(this.hx, this.hy); x.rotate(shake); x.fillStyle = PALE; x.beginPath(); x.moveTo(0, -R * 1.22); x.bezierCurveTo(R * 0.72, -R * 1.22, R * 0.95, -R * 0.1, R * 0.95, R * 0.25); x.bezierCurveTo(R * 0.95, R * 0.78, R * 0.52, R, 0, R); x.bezierCurveTo(-R * 0.52, R, -R * 0.95, R * 0.78, -R * 0.95, R * 0.25); x.bezierCurveTo(-R * 0.95, -R * 0.1, -R * 0.72, -R * 1.22, 0, -R * 1.22); x.fill();
    const s = R * (0.45 + 0.85 * e.part); x.rotate(-Math.PI / 2 + Math.sin(this.t * 0.9) * 0.12); x.scale(s, s); x.globalAlpha = 0.25 + 0.75 * e.part; if (s > 1) drawBug(x, e.name, this.t * (e.ready ? 9 : 2), INK, PALE); x.restore(); x.globalAlpha = 1;
  }
}
