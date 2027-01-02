// The nest, and the map of it. Every room there will ever be is laid out before the first one is dug: each has its own plot,
// with ground kept free round it to grow into, so a room is dug where it is going to stay and nothing ever has to make way.
// No two nests are alike: each has a way of its own of spreading, forking and going round the stones it meets. A room is mostly
// dug from the one before it, so families stay together, but now and then a new gallery starts somewhere else. What is on the map is only where things may go: how far each room and tunnel has got is up to whoever is digging
// it (works.js), a bite at a time. Everything here is measured from the egg, in steps that are the same on every screen.

// How much ground each kind is given: a little more than the one before it, so every new one needs a larger room.
const girth = i => 40 * Math.pow(1.062, Math.max(0, i)), brawn = j => 30 * Math.pow(1.055, Math.max(0, j)); // the food chain, and soldiers
// And how big everyone is. Every kind is somewhat bigger than the one it came after, never more than STEP times, whatever the numbers:
// a new creature is plainly the next one in the family, not a giant among specks. As a kind multiplies it gets finer, very slowly
// (a twentieth for every ten times as many), so the older ones are the densest. kinds: { i, laps } from the oldest up; army: soldiers.
const STEP = 1.42, FINE = 0.02;
const sizes = (kinds, army) => { let p = 0, at = -1; return kinds.map(({ i, laps }) => { const whole = army ? Math.min(brawn(i), 15 * Math.pow(1.11, i)) : Math.min(girth(i), 20 * Math.pow(1.12, i)); let s = Math.max(whole * Math.pow(10, -FINE * laps), 5 * Math.pow(1.045, i)); if (p) s = clamp(s, p * 1.04, p * Math.pow(STEP, i - at)); p = s; at = i; return s; }); };
const DEN = 138, TOP = -250; // the egg chamber grows from NEST to this as its eggs do; and where the surface is when the nest is seen from the side
const NEST = 92, SIDES = 8, WALL = 32; // the floor kept clear round the egg, the most side ways one kind can have, and the directions a wall is dug in
const rough = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const curve = (c, f) => { const g = 1 - f; return [g * g * c.x + 2 * g * f * c.qx + f * f * c.ex, g * g * c.y + 2 * g * f * c.qy + f * f * c.ey]; };
// a number for this swarm's nest in this world: always the same for the same save, on any device
const mapOf = (land, world, go = 0) => { let q = (Math.floor(Math.abs(land) / 1000) % 1e9 + world * 7919 + go * 104729) >>> 0; q = Math.imul(q ^ q >>> 15, 0x2c1b3c6d); q = Math.imul(q ^ q >>> 12, 0x297a2d39); return ((q ^ q >>> 15) >>> 0) % 999983 + 1; };

// roof: how high the surface is above the egg, if it is seen from the side
// dig: how this kind of hive goes about it, if it is of a kind (DIGS in organs.js)
function layout(seed, roof, dig) {
  const rooms = new Map(), list = [], ways = [], old = [], stones = []; let n = 0; const rnd = () => rough(++n, (seed % 9973) * 0.61803 + 0.37);
  const lay = (pts, w) => { const a = pts[0] || [1e9, 1e9], b = pts[pts.length - 1] || a, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; ways.push({ pts, w, x, y, far: pts.reduce((m, q) => Math.max(m, Math.hypot(q[0] - x, q[1] - y)), 0) }); }, by = (w, x, y, d) => { const X = w.x - x, Y = w.y - y, D = w.far + d; return X * X + Y * Y < D * D; }; // a way, and whether it comes anywhere near
  if (roof != null) lay(Array.from({ length: 12 }, (_, i) => [0, -DEN + (roof + DEN) * i / 11]), 20); // the way up and out
  const clear = (x, y, p) => { if (Math.hypot(x, y) < DEN + 16 + p || (roof != null && y - p < roof + 18)) return false; for (const o of list) { const X = o.x - x, Y = o.y - y, D = o.p + p + 12; if (X * X + Y * Y < D * D) return false; } for (const w of ways) if (by(w, x, y, p + w.w / 2 + 7)) for (const q of w.pts) { const X = q[0] - x, Y = q[1] - y, D = p + w.w / 2 + 7; if (X * X + Y * Y < D * D) return false; } return true; };
  // the tunnel from a room to the one it was dug from, and the part of it that crosses open ground
  const tunnel = (c, up, bend) => { if (up) { c.ex = up.x; c.ey = up.y; } else { const d = Math.hypot(c.x, c.y); c.ex = c.x / d * NEST * 0.8; c.ey = c.y / d * NEST * 0.8; } const dx = c.ex - c.x, dy = c.ey - c.y; c.qx = (c.x + c.ex) / 2 - dy * bend; c.qy = (c.y + c.ey) / 2 + dx * bend; const pts = []; for (let i = 0; i <= 24; i++) { const q = curve(c, i / 24); if (Math.hypot(q[0] - c.x, q[1] - c.y) > c.p - 4 && (up ? Math.hypot(q[0] - up.x, q[1] - up.y) > up.p - 4 : Math.hypot(...q) > DEN)) pts.push(q); } return pts; };
  const free = (pts, w, up) => { for (const q of pts) { if (up && Math.hypot(...q) < DEN + 14) return false; for (const o of list) if (o !== up && Math.hypot(o.x - q[0], o.y - q[1]) < o.p + w / 2 + 6) return false; for (const v of ways) if (by(v, q[0], q[1], (v.w + w) / 2 + 9)) for (const u of v.pts) if (Math.hypot(u[0] - q[0], u[1] - q[1]) < (v.w + w) / 2 + 9) return false; } return true; };
  // what this one is like: the way it is longest, how much it minds going that way, how often it forks, how uneven its rooms are
  const like = { lean: rnd() * 3.1416, long: 1 + 0.45 * rnd() * rnd(), pull: 30 + 140 * rnd(), fork: 0.22 + 0.3 * rnd(), lumpy: 0.45 + 0.9 * rnd(), loose: 20 + 70 * rnd(), near: 0.1 + 0.5 * rnd() }; let way = rnd() * 6.2832; if (dig) { Object.assign(like, dig(rnd)); like.turn = rnd() * 6.2832; }
  // No two rooms come out the same: some long, some lobed, none round. No wall reaches further than 1.16 times what the room is called, and it has as much floor as a round one that is `plot` across.
  const form = k => { const A = [[2, 0.04 + 0.2 * rnd()], [3, 0.03 + 0.15 * rnd()], [4, 0.02 + 0.07 * rnd()], [5, 0.055 * rnd()], [7, 0.025 * rnd()]].map(([n, a]) => [n, a * k, rnd() * 6.283]), f = Array.from({ length: WALL }, (_, i) => A.reduce((v, [n, a, p]) => v + a * Math.sin(n * i / WALL * 6.2832 + p), 1)).map((v, i) => like.face ? v * 0.94 / Math.cos((i / WALL * 6.2832 + like.turn) % (6.2832 / like.face) - 3.1416 / like.face) : v), m = 1.16 / Math.max(1.16, ...f); return f.map(v => Math.max(0.5, v * m)); };
  const put = (key, plot, kind, ups, w, cost, next) => {
    const f = form(kind === 'annex' ? 0.5 : like.lumpy), even = f.reduce((a, v) => a + v, 0) / WALL, r = plot / Math.sqrt(f.reduce((a, v) => a + v * v, 0) / WALL), p = r * 1.16 + 8; let best = null, low = Infinity; for (const up of ups) for (const gap of [20, 32, 46, 64, 90, 124, 170]) { const off = rnd() * 6.28; for (let i = 0; i < 40; i++) {
      const a = off + i / 40 * 6.2832, d = (up ? up.p : DEN) + p + gap, c = { key, kind, r, plot, even, form: f, p, w, x: (up ? up.x : 0) + Math.cos(a) * d, y: (up ? up.y : 0) + Math.sin(a) * d, of: up ? up.key : null }, v = cost(c, up, gap); if (v >= low || !clear(c.x, c.y, p)) continue;
      const turn = rough(i, gap) < 0.5 ? 1 : -1, pts = (like.snap ? [0.05, -0.05, 0.16, -0.16, 0.3, -0.3, 0.45, -0.45] : [0.16, -0.16, 0.34, -0.34, 0.06, -0.06, 0.5, -0.5]).some(b => free(c.pts = tunnel(c, up, b * turn), w, up)); if (!pts || (next && !next(c))) continue; low = v; best = c;
    } }
    if (!best) return null; best.seed = rnd() * 6.283; list.push(best); lay(best.pts, w); rooms.set(key, best); return best;
  };
  const C0 = Math.cos(like.lean), S0 = Math.sin(like.lean), out = c => roof != null ? Math.hypot(c.x * 0.8, (c.y - 60) * 1.05) : Math.hypot((c.x * C0 + c.y * S0) / like.long, (c.y * C0 - c.x * S0) * Math.sqrt(like.long)) + (like.ring ? 1.5 * Math.abs((Math.hypot(c.x, c.y) / like.ring + 0.35) % 1 - 0.5) * like.ring : 0), chain = [], army = []; let last = null;
  // stones too big to move: whatever is dug has to go round them
  for (let t = 0, most = 4 + Math.floor(rnd() * 6); t < 90 && stones.length < most; t++) { const a = rnd() * 6.2832, d = 330 + 1150 * Math.sqrt(rnd()), q = 34 + 92 * rnd() * rnd(), x = Math.cos(a) * d, y = Math.sin(a) * d; if (roof != null && y - q < roof + 40) continue; if (stones.some(o => Math.hypot(o.x - x, o.y - y) < o.r + q + 190)) continue; const o = { x, y, r: q, p: q + 10, s: Math.floor(rnd() * 999) }; stones.push(o); list.push(o); }
  const opens = c => { const q = c.p * 1.1 + 6; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; for (const g of [34, 70]) { const d = c.p + q + g, x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d; if (clear(x, y, q) && Math.hypot(x, y) > Math.hypot(c.x, c.y) - 60) return true; } } return false; }; // never dig into a corner
  for (let i = 0; i < 20; i++) {
    // mostly on from the last room; sometimes off an older one, or straight out of the egg chamber. Which way it is heading wanders, and now and then turns right round.
    way += (rnd() - 0.5) * 1.9; if (rnd() < 0.2) way = rnd() * 6.2832; const t = rnd(), fork = chain.slice(-4, -1), from = i < 2 || t > like.fork ? [last] : t > like.fork * 0.4 && fork.length ? fork : [null, ...chain.slice(0, 3)], size = i ? girth(i) * (1.86 + 0.4 * rnd() + (rnd() < 0.12 ? 0.35 : 0)) : 92;
    const worth = (c, up, gap) => out(c) + (like.snap ? like.snap * Math.abs(Math.sin(3 * (Math.atan2(c.y - (up ? up.y : 0), c.x - (up ? up.x : 0)) - like.turn))) : 0) + gap * like.near + like.pull * (1 - Math.cos(Math.atan2(c.y, c.x) - way)) + like.loose * rough(Math.round(c.x), Math.round(c.y)), c = put('c' + i, size, 'chain', from, 30, worth, opens) || put('c' + i, size, 'chain', chain.slice().reverse(), 30, worth); if (!c) continue; chain.push(last = c);
    for (const j of i ? [i] : [0, 20]) put('h' + j, 21 + 0.7 * i, 'annex', [c], 10, (c, up, gap) => out(c) * 0.3 + gap * 2); // a spot beside it, for a special chamber
    if (i & 1 && i < 19) { const k = (i - 1) / 2, reach = Math.max(...chain.map(c => out(c) + c.p)); let best = null, low = Infinity; for (let t = 0; t < 500; t++) { const a = rnd() * 6.2832, d = DEN + 46 + rnd() * (reach - DEN - 40), x = Math.cos(a) * d, y = Math.sin(a) * d, v = Math.abs(d - (DEN + 60 + (reach - DEN) * 0.62 * rough(k, 9))) + (old.some(o => Math.hypot(o.x - x, o.y - y) < 240) ? 240 : 0); if (v < low && clear(x, y, 30)) { low = v; best = { x, y, p: 26 }; } } if (best) { list.push(best); old.push(best); } } // and what somebody else left here
    if (i && i < 12) { const c = put('a' + (i - 1), brawn(i - 1) * (1.6 + 0.3 * rnd()), 'army', [...chain.slice(-3), ...army.slice(-2)], 17, (c, up, gap) => out(c) * 0.8 + gap * 0.8 + 20 * rough(Math.round(c.x), 3)); if (c) army.push(c); }
  }
  // An old nest is not a string of rooms but a web: neighbours dig through to each other, wherever nothing is in the way.
  const links = [], pairs = [], live = [...chain, ...army]; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j], gap = Math.hypot(a.x - b.x, a.y - b.y) - a.p - b.p; if (gap > 12 && gap < 190 && a.of !== b.key && b.of !== a.key) pairs.push([gap, a, b]); } pairs.sort((a, b) => a[0] - b[0]);
  for (const [, a, b] of pairs) { if (links.length >= 11 || [a, b].some(c => links.filter(l => l.a === c.key || l.b === c.key).length > 1)) continue; for (const bend of [0.12, -0.12, 0.26, -0.26, 0.42, -0.42]) { const c = { x: a.x, y: a.y, p: a.p }, pts = tunnel(c, b, bend); if (!pts.length || !pts.every(q => Math.hypot(...q) > DEN + 16 && (roof == null || q[1] > roof + 14) && list.every(o => o === a || o === b || Math.hypot(o.x - q[0], o.y - q[1]) > o.p + 10) && ways.every(v => !by(v, q[0], q[1], (v.w + 11) / 2 + 10) || v.pts.every(u => Math.hypot(u[0] - q[0], u[1] - q[1]) > (v.w + 11) / 2 + 10)))) continue; links.push({ a: a.key, b: b.key, x: b.x, y: b.y, qx: c.qx, qy: c.qy, w: 11 }); lay(pts, 11); break; } }
  // blind pockets, wherever there is ground to spare beside a room
  const pockets = []; for (const c of [...chain, ...army]) { const S = Math.max(0.9, c.r / 78); c.sides = []; for (let t = 0; t < 60 && c.sides.length < (c.kind === 'chain' ? 3 : 1); t++) {
    const a = rnd() * 6.2832, l = (12 + 24 * rnd()) * S, r = (4 + 4.5 * rnd()) * S, b = (rnd() < 0.5 ? -1 : 1) * (8 + 14 * rnd()) * S, e = (rnd() - 0.5) * 1.2 * l, C = Math.cos(a), Z = Math.sin(a), d = c.r * 1.1 + l, m = c.r + (d - c.r) * 0.55, g = { x: c.x, y: c.y, qx: c.x + C * m - Z * b, qy: c.y + Z * m + C * b, ex: c.x + C * d - Z * e, ey: c.y + Z * d + C * e }, pts = [[g.ex, g.ey, r]]; for (let i = 0; i <= 12; i++) { const q = curve(g, i / 12); if (Math.hypot(q[0] - c.x, q[1] - c.y) > c.p - 6) pts.push(q); }
    if (Math.hypot(g.ex - c.x, g.ey - c.y) < c.p + r - 3 || (roof != null && g.ey - r < roof + 10) || !pts.every(q => { const R = (q[2] || 3) + 5; return Math.hypot(q[0], q[1]) > DEN + 5 + R && list.every(o => o === c || Math.hypot(o.x - q[0], o.y - q[1]) > o.p + R) && ways.every(w => !by(w, q[0], q[1], w.w / 2 + R) || w.pts.every(u => Math.hypot(u[0] - q[0], u[1] - q[1]) > w.w / 2 + R)) && pockets.every(o => Math.hypot(o.x - q[0], o.y - q[1]) > o.r + R + 3); })) continue; const s = { x: g.ex, y: g.ey, qx: g.qx, qy: g.qy, r, a, s: rnd() * 60 }; c.sides.push(s); pockets.push(s);
  } }
  return { rooms, old, links, roof, stones, like };
}

class Colony {
  constructor() { this.rooms = new Map(); this.homes = new Map(); this.best = new Map(); this.hours = 0; this.version = 0; this.side = null; this.plan = null; this.nest = NEST; this.passes = 0; }
  // which map, and whether it is cut down the middle
  chart(land, world, roof, kind) { const dig = kind && DIGS[kind], k = mapOf(land, world) + (roof != null ? 's' : '') + (dig ? kind : ''); if (this.key === k) return; this.key = k; this.side = roof; for (let go = 0; go < 6; go++) { this.plan = layout(mapOf(land, world, go), roof, dig); if (this.plan.rooms.size > 48 && Array.from({ length: 20 }, (_, i) => 'c' + i).every(q => this.plan.rooms.has(q))) break; } this.clear(); }
  room(name) { if (!name) return null; return this.rooms.get(name[0] === '#' ? name : this.homes.get(name)) || null; }
  rooms_(name) { const c = this.room(name); return c ? [c] : []; }
  brood(c) { return c.army ? [] : [...this.rooms.values()].filter(q => q.of === c.key && !q.hall && !q.army); }
  clear() { this.version++; this.rooms.clear(); this.homes.clear(); this.best.clear(); }

  // Which rooms there ought to be, and how large. Digging them is up to the diggers; atOnce: a nest that was already here.
  // kinds: { name, army, need: how large a room its crowd could use }; halls: { k, by }
  update(dt, kinds, halls, atOnce) {
    if (!this.plan) return; const want = new Map(), last = Math.max(-1, ...kinds.filter(k => !k.army).map(k => CHAIN.indexOf(k.name))), needs = new Map(kinds.map(k => [k.name, k.need]));
    for (let i = 0; i <= last; i++) want.set('c' + i, { name: CHAIN[i], need: needs.get(CHAIN[i]) || 0 }); for (const k of kinds) if (k.army) want.set('a' + ARMY.indexOf(k.name), { name: k.name, need: k.need, army: true });
    const biggest = last < 0 ? 0 : girth(last) * 0.24, wide = q => q.kind === 'chain' ? clamp(Math.max(biggest, girth(+q.key.slice(1)) * 0.42), 14, q.w) : q.kind === 'army' ? clamp(brawn(+q.key.slice(1)) * 0.32, 11, q.w) : q.w; // a tunnel is as wide as the biggest who has to get through it
    // where the way to somebody's room leads through one that nobody lives in yet, that one is dug as well, as small as it gets
    for (const k of [...want.keys()]) for (let q = this.plan.rooms.get(k); q && q.of && !want.has(q.of);) { const o = q.of, army = o[0] === 'a'; want.set(o, { name: (army ? ARMY : CHAIN)[+o.slice(1)], need: 0, army }); q = this.plan.rooms.get(o); }
    const used = new Set(); for (const h of halls) { const i = CHAIN.indexOf(h.by), spot = ['h' + i, ...(i ? [] : ['h20']), ...Array.from({ length: Math.max(0, last) }, (_, j) => 'h' + (last - j))].find(s => !used.has(s) && this.plan.rooms.has(s)); if (spot && i <= last) { used.add(spot); want.set(spot, { name: '#' + h.k, hall: h.k, need: 99 }); } }
    for (const [spot, w] of want) {
      const q = this.plan.rooms.get(spot); if (!q || (q.of && !want.has(q.of))) continue; const key = w.hall ? w.name : spot; let c = this.rooms.get(key); if (c && c.spot !== spot) { this.rooms.delete(key); c = null; }
      if (!c) {
        this.version++; this.rooms.set(key, c = { key, spot, name: w.name, kinds: w.hall ? [] : [w.name], hall: w.hall, army: !!w.army, x: q.x, y: q.y, qx: q.qx, qy: q.qy, ex: q.ex, ey: q.ey, of: q.of, w: wide(q), seed: q.seed, full: q.r, form: q.form, even: q.even, r: 3, k: 0, dug: new Float32Array(WALL).fill(3), len: Math.hypot(q.qx - q.x, q.qy - q.y) + Math.hypot(q.ex - q.qx, q.ey - q.qy), sides: (q.sides || []).map(s => ({ ...s, k: 0, w: Math.min(6.5, s.r * 1.1), len: Math.hypot(s.qx - q.x, s.qy - q.y) + Math.hypot(s.x - s.qx, s.y - s.qy) })), gone: false }); if (!w.hall) this.homes.set(w.name, key);
        for (const l of this.plan.links) if (l.a === key) c.sides.push({ ...l, link: l.b, r: 0, a: 0, s: q.seed * 9, k: 0, len: Math.hypot(l.qx - q.x, l.qy - q.y) + Math.hypot(l.x - l.qx, l.y - l.qy) }); const m = this.memory && this.memory.get(key); if (m) this.restore(c, m); else if (atOnce && !this.memory) c.k = 1;
      }
      c.w += clamp(wide(q) - c.w, -dt, atOnce ? 99 : dt * 0.12); if (c.gone) { c.gone = false; this.version++; } c.to = Math.max(this.best.get(key) || 0, clamp(w.need * q.r / q.plot, q.r * 0.4, q.r)); this.best.set(key, c.to); // a room is never filled in again while its kind lives
      if (atOnce && !this.memory) this.finish(c);
    }
    const has = new Set([...want].map(([s, w]) => w.hall ? w.name : s)); for (const c of [...this.rooms.values()]) if (!has.has(c.key)) { if (!c.gone) { c.gone = true; this.version++; } for (let i = 0; i < WALL; i++) c.dug[i] = Math.max(0, c.dug[i] - (c.dug[i] * 0.8 + 1) * dt); this.size(c); if (c.r < 5) c.k = Math.max(0, c.k - dt / 4); if (c.k <= 0 || atOnce) { this.rooms.delete(c.key); if (!c.hall) this.homes.delete(c.name); this.best.delete(c.key); this.version++; } }
    // How many side ways there may be goes by how long the nest has stood, whether or not anyone was watching: a pocket now and then, and a way through to the neighbours.
    const open = c => !c.gone && c.k >= 1 && c.r > c.full * 0.6, all = [...this.rooms.values()].flatMap(c => open(c) ? c.sides.map((s, i) => [c, s, i % 3 + rough(c.seed + i)]) : []).sort((a, b) => a[2] - b[2]), age = Math.log2(1 + this.hours); let left = Math.floor(6 * age), through = Math.floor(1.7 * age);
    for (const [, s] of all) { const to = s.link && this.rooms.get(s.link); s.may = s.link ? !!to && open(to) && through-- > 0 : left-- > 0; if (atOnce && s.may && !this.memory) s.k = 1; }
  }
  // ---- digging
  finish(c) { c.k = 1; for (let i = 0; i < WALL; i++) c.dug[i] = c.to * c.form[i]; this.size(c); }
  size(c) { let sum = 0; for (let i = 0; i < WALL; i++) sum += c.dug[i]; c.r = sum / WALL; }
  // a bite out of the wall in this direction. Says whether there was anything to take.
  bite(c, a, by) { const at = ((a / 6.2832) % 1 + 1) % 1 * WALL; let took = false; for (let k = -3; k <= 3; k++) { const i = (Math.round(at) + k + WALL * 2) % WALL, d = Math.round(at) + k - at, to = c.to * c.form[i]; if (c.dug[i] < to) { c.dug[i] = Math.min(to, c.dug[i] + by * Math.exp(-d * d / 2.2)); took = true; } } if (took) this.size(c); return took; }
  // how much is still to be dug, as an average all the way round; and where the most of it is, of a few places tried
  rest(c) { let sum = 0; for (let i = 0; i < WALL; i++) sum += Math.max(0, c.to * c.form[i] - c.dug[i]); return sum / WALL; }
  face(c, near) { let best = 0, most = -Infinity; for (let t = 0; t < 7; t++) { const i = Math.floor(Math.random() * WALL), a = i / WALL * 6.2832, d = near === undefined ? 0 : Math.abs(Math.atan2(Math.sin(a - near), Math.cos(a - near))), v = c.to * c.form[i] - c.dug[i] - d * 2.5; if (v > most) { most = v; best = a; } } return best + (Math.random() - 0.5) * 0.12; }
  // the same work, done while nobody was looking: this many seconds of it
  pass(seconds) { for (const c of this.rooms.values()) { if (c.gone) continue; let left = seconds; if (c.k < 1) { const need = (1 - c.k) * c.len / 5; const t = Math.min(left, need); c.k = t >= need ? 1 : c.k + t * 5 / c.len; left -= t; } if (c.k >= 1 && left > 0) { const by = left * 0.12 * Math.max(1, c.full / 70); for (let i = 0; i < WALL; i++) c.dug[i] = Math.min(Math.max(c.dug[i], c.to * c.form[i]), c.dug[i] + by * (0.8 + 0.4 * rough(i, c.seed))); this.size(c); } for (const s of c.sides) if (s.may && s.k < 1) s.k = Math.min(1, s.k + left * 1.5 / s.len); } }
  // the wall in this direction, as far as it has been dug
  wall(c, a) { const t = ((a / 6.2832) % 1 + 1) % 1 * WALL, i = Math.floor(t) % WALL, f = t - Math.floor(t), d = c.dug, p = d[(i + WALL - 1) % WALL], q = d[i], u = d[(i + 1) % WALL], v = d[(i + 2) % WALL]; return q + 0.5 * f * (u - p + f * (2 * p - 5 * q + 4 * u - v + f * (3 * (q - u) + v - p))); }

  // ---- remembered between visits: how far every room, tunnel and pocket has got. Where they are never changes.
  keep() { return JSON.stringify({ v: 5, map: this.key, at: Date.now(), r: [...this.rooms.values()].filter(c => !c.gone).map(c => [c.key, Math.round(c.to), +c.k.toFixed(3), [...c.dug].map(d => Math.round(d)).join(' '), c.sides.map(s => +s.k.toFixed(2)).join(' ')]) }); }
  recall(text) {
    this.memory = null; let v; try { v = JSON.parse(text); } catch (e) { } if (!v || v.v !== 5 || v.map !== this.key || !Array.isArray(v.r) || !(v.at > 0)) return 0; const memory = new Map(), ok = q => typeof q === 'number' && isFinite(q);
    for (const q of v.r) if (Array.isArray(q) && typeof q[0] === 'string' && ok(q[1]) && ok(q[2]) && typeof q[3] === 'string' && typeof q[4] === 'string') memory.set(q[0], { to: clamp(q[1], 0, 400), k: clamp(q[2], 0, 1), dug: q[3].split(' ').map(Number), sides: q[4].split(' ').map(Number) }); if (!memory.size) return 0; this.memory = memory; return Math.max(1, (Date.now() - v.at) / 1000);
  }
  restore(c, m) { this.best.set(c.key, m.to); c.k = m.k; if (m.dug.length === WALL && m.dug.every(d => isFinite(d) && d >= 0)) for (let i = 0; i < WALL; i++) c.dug[i] = Math.min(m.dug[i], c.full * c.form[i]); this.size(c); c.sides.forEach((s, i) => { if (m.sides[i] > 0) s.k = Math.min(1, m.sides[i]); }); }

  // ---- the dug-out floor of it all
  // R: the part of the map that is wanted
  draw(x, colour, fine, edge = 0, R = null) {
    const in_ = (x, y, r) => !R || (x + r > R.x && y + r > R.y && x - r < R.x + R.w && y - r < R.y + R.h); x.fillStyle = x.strokeStyle = colour; x.lineCap = 'round'; x.lineJoin = 'round';
    if (this.side != null) { x.lineWidth = 17 + edge * 2; x.beginPath(); x.moveTo(0, -NEST * 0.8); x.bezierCurveTo(9, -this.nest * 1.2, -9, this.side + 30, 0, this.side - 6); x.stroke(); }
    for (const c of this.rooms.values()) { if (!in_((c.x + c.ex) / 2, (c.y + c.ey) / 2, c.len * 0.6 + 90) && !c.sides.some(s => s.k > 0 && in_((c.x + s.x) / 2, (c.y + s.y) / 2, s.len * 0.6 + 20))) continue; const m = c.of && this.rooms.get(c.of);
      if (c.k > 0.005) this.tube(x, c, c.w * (0.62 + 0.38 * Math.min(1, c.r / c.full)), c.k, edge, m ? m.r : this.nest, c.r, c.seed);
      for (const s of c.sides) if (s.k > 0.01) { const o = s.link && this.rooms.get(s.link); this.tube(x, { x: s.x, y: s.y, qx: s.qx, qy: s.qy, ex: c.x, ey: c.y, len: s.len }, s.w, s.k, edge, c.r, o ? o.r : 0, s.s); if (!s.link && s.k > 0.7) { const r = s.r * ease((s.k - 0.7) / 0.3); x.beginPath(); x.ellipse(s.x, s.y, r * 1.15 + edge, r * 0.9 + edge, s.a + 0.6, 0, 6.2832); x.fill(); } } }
    x.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, r = this.nest * (1 + 0.02 * Math.sin(3 * a + 1) + 0.014 * Math.sin(7 * a) + 0.012 * Math.sin(4 * a + 2)) + edge; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill();
    for (const c of this.rooms.values()) if (c.k >= 0.97 && in_(c.x, c.y, c.full * 1.3 + 8)) { x.beginPath(); const n = fine ? 160 : 64; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, r = this.wall(c, a) * 1.05 + 2 + edge + (fine ? 0.35 * Math.sin(a * 37 + c.seed) + 0.25 * Math.sin(a * 61) : 0); x.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); } x.fill(); }
  }
  // A tunnel, dug from the far end of c towards c itself, and so far (k). Uneven along its length, and wider at the mouths.
  tube(x, c, w, k, edge, from, to, seed) {
    const n = Math.max(5, Math.ceil(c.len * k / 9)), L = [], P = []; for (let i = 0; i <= n; i++) { const f = 1 - k * i / n, g = 1 - f, dx = 2 * g * (c.qx - c.x) + 2 * f * (c.ex - c.qx), dy = 2 * g * (c.qy - c.y) + 2 * f * (c.ey - c.qy), l = Math.hypot(dx, dy) || 1, [X, Y] = curve(c, f), d = f * c.len, u = (d - to) / w, v = (c.len - d - from) / w, h = w / 2 * (1 + 0.13 * Math.sin(d * 0.11 + seed * 5) + 0.09 * Math.sin(d * 0.23 + seed * 9) + 0.75 * Math.exp(-u * u) * (to > 6 ? 1 : 0) + 0.75 * Math.exp(-v * v)) + edge; L.push([X - dy / l * h, Y + dx / l * h]); P.push([X + dy / l * h, Y - dx / l * h]); if (i === n) { x.beginPath(); x.arc(X, Y, h, 0, 6.2832); x.fill(); } }
    x.beginPath(); for (const [a, b] of L) x.lineTo(a, b); for (let i = P.length - 1; i >= 0; i--) x.lineTo(...P[i]); x.fill();
  }
  // the ways across open ground
  // l.wear: how worn each stretch of it is, 0 to 1; shade(k) gives the colour for that
  trod(x, l, shade, edge = 0) {
    x.lineCap = x.lineJoin = 'round'; const n = l.wear.length, at = i => { const [X, Y] = curve(l, 1 - i / n), a = 2.2 * Math.sin(i * 1.9 + l.lean * 40); return [X + a * 0.7, Y + a * 0.5]; }; for (let i = 0; i < n; i++) { const k = l.wear[i]; if (k <= 0.02) continue; const [ax, ay] = at(i), [bx, by] = at(i + 1); x.strokeStyle = shade(k); x.lineWidth = 2 + 6.5 * k * (1 - 0.35 * i / n) + edge * 2; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); }
  }
  // round the rooms, a pair of eggs for every twin upgrade; and in the pockets what has been put by: pupae in some, crumbs of meat in others, nothing in the rest
  stores(x, pale, twins) {
    x.fillStyle = pale; for (const c of this.rooms.values()) { const n = c.hall || c.gone || c.r < 16 ? 0 : Math.min(12, twins(c.name), Math.floor(c.r * 0.42)); if (!n) continue; const mouths = [c, ...[...this.rooms.values()].filter(q => q.of === c.key)].map(q => q === c ? curve(c, Math.min(0.5, c.r / Math.max(1, c.len))) : curve(q, 1 - Math.min(0.5, c.r / Math.max(1, q.len)))).concat(c.sides.filter(s => s.k > 0).map(s => { const a = Math.atan2(s.qy - c.y, s.qx - c.x); return [c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r]; }));
      for (let i = 0, put = 0; i < 40 && put < n; i++) { const a = c.seed * 1.7 + i * 11.5 / c.r, r = this.wall(c, a) * 1.05 + 2, X = c.x + Math.cos(a) * r, Y = c.y + Math.sin(a) * r; if (i * 11.5 / c.r > 6.1 || mouths.some(m => Math.hypot(X - m[0], Y - m[1]) < c.w * 0.5 + 8)) continue; put++; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X - Math.sin(a) * 2.4 * s, Y + Math.cos(a) * 2.4 * s, 2.5, 1.9, a, 0, 6.2832); x.fill(); } } }
    for (const c of this.rooms.values()) for (const g of c.sides) if (g.k >= 1 && !g.link) { const what = rough(g.s, 9), n = 2 + Math.floor(rough(g.s, 11) * 3); if (what > 0.62) continue; for (let i = 0; i < n; i++) { const a = i * 2.4 + g.s, r = g.r * 0.44; x.beginPath(); what < 0.36 ? x.ellipse(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, g.r * 0.36, g.r * 0.21, a * 1.7, 0, 6.2832) : x.arc(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, g.r * (0.16 + 0.1 * rough(i, g.s)), 0, 6.2832); x.fill(); } }
  }
}
