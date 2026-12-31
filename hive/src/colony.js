// The nest, and the map of it. Every room there will ever be is laid out before the first one is dug: each has its own plot,
// with ground kept free round it to grow into, so a room is dug where it is going to stay and nothing ever has to make way.
// The line of descent winds outwards from the egg, one room for each kind, and soldiers' quarters fill an arm of their own
// inside it. Everything here is measured from the egg, in steps that are the same on every screen.

const NEST = 92, SIDES = 8; // the floor kept clear round the egg, and the most side pockets one kind can have
const rough = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const curve = (c, f) => { const g = 1 - f; return [g * g * c.x + 2 * g * f * c.qx + f * f * c.ex, g * g * c.y + 2 * g * f * c.qy + f * f * c.ey]; };
// maps that came out well. A new world has a new one; seen from the side it is another again.
const MAPS = [628, 82, 51, 260, 680, 357, 91, 248], CUTS = [185, 331, 563, 25];

// roof: how high the surface is above the egg, if it is seen from the side
function layout(seed, roof) {
  const rooms = new Map(), list = [], ways = [], old = []; let n = 0; const rnd = () => rough(++n, seed + 0.37);
  if (roof != null) ways.push({ w: 20, pts: Array.from({ length: 12 }, (_, i) => [0, -NEST + (roof + NEST) * i / 11]) }); // the way up and out
  const clear = (x, y, p) => { if (Math.hypot(x, y) < NEST + 16 + p || (roof != null && y - p < roof + 18)) return false; for (const o of list) if (Math.hypot(o.x - x, o.y - y) < o.p + p + 12) return false; for (const w of ways) for (const q of w.pts) if (Math.hypot(q[0] - x, q[1] - y) < p + w.w / 2 + 7) return false; return true; };
  // the tunnel from a room to the one it was dug from, and the part of it that crosses open ground
  const tunnel = (c, up, bend) => { if (up) { c.ex = up.x; c.ey = up.y; } else { const d = Math.hypot(c.x, c.y); c.ex = c.x / d * NEST * 0.8; c.ey = c.y / d * NEST * 0.8; } const dx = c.ex - c.x, dy = c.ey - c.y; c.qx = (c.x + c.ex) / 2 - dy * bend; c.qy = (c.y + c.ey) / 2 + dx * bend; const pts = []; for (let i = 0; i <= 24; i++) { const q = curve(c, i / 24); if (Math.hypot(q[0] - c.x, q[1] - c.y) > c.p - 4 && (up ? Math.hypot(q[0] - up.x, q[1] - up.y) > up.p - 4 : Math.hypot(...q) > NEST)) pts.push(q); } return pts; };
  const free = (pts, w, up) => { for (const q of pts) { if (up && Math.hypot(...q) < NEST + 14) return false; for (const o of list) if (o !== up && Math.hypot(o.x - q[0], o.y - q[1]) < o.p + w / 2 + 6) return false; for (const v of ways) for (const u of v.pts) if (Math.hypot(u[0] - q[0], u[1] - q[1]) < (v.w + w) / 2 + 9) return false; } return true; };
  const put = (key, r, kind, ups, w, cost, next) => {
    const p = r * 1.16 + 8; let best = null, low = Infinity; for (const up of ups) for (const gap of [20, 32, 46, 64, 90, 124]) { const off = rnd() * 6.28; for (let i = 0; i < 40; i++) {
      const a = off + i / 40 * 6.2832, d = (up ? up.p : NEST) + p + gap, c = { key, kind, r, p, w, x: (up ? up.x : 0) + Math.cos(a) * d, y: (up ? up.y : 0) + Math.sin(a) * d, of: up ? up.key : null }, v = cost(c, up, gap); if (v >= low || !clear(c.x, c.y, p)) continue;
      const pts = [0.16, -0.16, 0.3, -0.3, 0.06, -0.06, 0.45, -0.45].some(b => free(c.pts = tunnel(c, up, b), w, up)); if (!pts || (next && !next(c))) continue; low = v; best = c;
    } }
    if (!best) return null; best.seed = rnd() * 6.283; list.push(best); ways.push({ pts: best.pts, w }); rooms.set(key, best); return best;
  };
  const out = c => roof != null ? Math.hypot(c.x * 0.8, (c.y - 60) * 1.05) : Math.hypot(c.x, c.y), way = rnd() < 0.5 ? 1 : -1, chain = [], army = []; let last = null;
  const opens = c => { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; for (const g of [30, 60]) { const d = c.p + 80 + g, x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d; if (clear(x, y, 80) && Math.hypot(x, y) > Math.hypot(c.x, c.y) - 60) return true; } } return false; }; // never dig into a corner
  for (let i = 0; i < 20; i++) {
    const c = put('c' + i, i ? 68 + 13 * rnd() : 90, 'chain', [last], 14, (c, up, gap) => { let t = 0; if (up) { t = (Math.atan2(c.y, c.x) - Math.atan2(up.y, up.x)) * way; t = Math.atan2(Math.sin(t), Math.cos(t)); } return out(c) + gap * 0.25 + (up && t < 0 ? 70 : 0) + 26 * rough(Math.round(c.x), Math.round(c.y)); }, opens); if (!c) continue; chain.push(last = c);
    for (const j of i ? [i] : [0, 20]) put('h' + j, 21, 'annex', [c], 9, (c, up, gap) => out(c) * 0.3 + gap * 2); // a spot beside it, for a special chamber
    if (i & 1 && i < 19) { const k = (i - 1) / 2, reach = Math.max(...chain.map(c => out(c) + c.p)); let best = null, low = Infinity; for (let t = 0; t < 500; t++) { const a = rnd() * 6.2832, d = NEST + 46 + rnd() * (reach - NEST - 40), x = Math.cos(a) * d, y = Math.sin(a) * d, v = Math.abs(d - (NEST + 60 + (reach - NEST) * 0.62 * rough(k, 9))) + (old.some(o => Math.hypot(o.x - x, o.y - y) < 200) ? 200 : 0); if (v < low && clear(x, y, 30)) { low = v; best = { x, y, p: 26 }; } } if (best) { list.push(best); old.push(best); } } // and what somebody else left here
    if (i && i < 12) { const c = put('a' + (i - 1), 46 + 9 * rnd(), 'army', [...chain.slice(-3), ...army.slice(-2)], 11, (c, up, gap) => out(c) * 0.8 + gap * 0.8 + 20 * rough(Math.round(c.x), 3)); if (c) army.push(c); }
  }
  // blind pockets, wherever there is ground to spare beside a room
  const pockets = []; for (const c of [...chain, ...army]) { c.sides = []; for (let t = 0; t < 60 && c.sides.length < (c.kind === 'chain' ? 3 : 1); t++) {
    const a = rnd() * 6.2832, l = 12 + 24 * rnd(), r = 4 + 4.5 * rnd(), b = (rnd() < 0.5 ? -1 : 1) * (8 + 14 * rnd()), e = (rnd() - 0.5) * 1.2 * l, C = Math.cos(a), S = Math.sin(a), d = c.r * 1.1 + l, m = c.r + (d - c.r) * 0.55, g = { x: c.x, y: c.y, qx: c.x + C * m - S * b, qy: c.y + S * m + C * b, ex: c.x + C * d - S * e, ey: c.y + S * d + C * e }, pts = [[g.ex, g.ey, r]]; for (let i = 0; i <= 12; i++) { const q = curve(g, i / 12); if (Math.hypot(q[0] - c.x, q[1] - c.y) > c.p - 6) pts.push(q); }
    if (Math.hypot(g.ex - c.x, g.ey - c.y) < c.p + r - 3 || (roof != null && g.ey - r < roof + 10) || !pts.every(q => { const R = (q[2] || 3) + 5; return Math.hypot(q[0], q[1]) > NEST + 5 + R && list.every(o => o === c || Math.hypot(o.x - q[0], o.y - q[1]) > o.p + R) && ways.every(w => w.pts.every(u => Math.hypot(u[0] - q[0], u[1] - q[1]) > w.w / 2 + R)) && pockets.every(o => Math.hypot(o.x - q[0], o.y - q[1]) > o.r + R + 3); })) continue; const s = { x: g.ex, y: g.ey, qx: g.qx, qy: g.qy, r, a, s: rnd() * 60 }; c.sides.push(s); pockets.push(s);
  } }
  return { rooms, old, roof };
}

class Colony {
  constructor() { this.rooms = new Map(); this.homes = new Map(); this.best = new Map(); this.hours = 0; this.version = 0; this.side = null; this.plan = null; }
  // which map, and whether it is cut down the middle
  chart(world, roof) { const l = roof != null ? CUTS : MAPS, key = l[world % l.length] + (roof != null ? 's' : ''); if (this.key === key) return; this.key = key; this.side = roof; this.plan = layout(l[world % l.length], roof); this.clear(); }
  room(name) { if (!name) return null; return this.rooms.get(name[0] === '#' ? name : this.homes.get(name)) || null; }
  rooms_(name) { const c = this.room(name); return c ? [c] : []; }
  brood(c) { return c.army ? [] : [...this.rooms.values()].filter(q => q.of === c.key && !q.hall && !q.army); }
  clear() { this.version++; this.rooms.clear(); this.homes.clear(); this.best.clear(); }

  // kinds: { name, army, need: how large a room its crowd could use }; halls: { k, by }
  update(dt, kinds, halls, atOnce) {
    if (!this.plan) return; const want = new Map(), last = Math.max(-1, ...kinds.filter(k => !k.army).map(k => CHAIN.indexOf(k.name))), needs = new Map(kinds.map(k => [k.name, k.need]));
    for (let i = 0; i <= last; i++) want.set('c' + i, { name: CHAIN[i], need: needs.get(CHAIN[i]) || 0 }); for (const k of kinds) if (k.army) want.set('a' + ARMY.indexOf(k.name), { name: k.name, need: k.need, army: true });
    const used = new Set(); for (const h of halls) { const i = CHAIN.indexOf(h.by), spot = ['h' + i, ...(i ? [] : ['h20']), ...Array.from({ length: Math.max(0, last) }, (_, j) => 'h' + (last - j))].find(s => !used.has(s) && this.plan.rooms.has(s)); if (spot && i <= last) { used.add(spot); want.set(spot, { name: '#' + h.k, hall: h.k, need: 99 }); } }
    for (const [spot, w] of want) {
      const q = this.plan.rooms.get(spot); if (!q) continue; const key = w.hall ? w.name : spot; let c = this.rooms.get(key); if (c && c.spot !== spot) { this.rooms.delete(key); c = null; }
      if (!c) { this.version++; this.rooms.set(key, c = { key, spot, name: w.name, kinds: w.hall ? [] : [w.name], hall: w.hall, army: !!w.army, x: q.x, y: q.y, qx: q.qx, qy: q.qy, ex: q.ex, ey: q.ey, of: q.of, w: q.w, seed: q.seed, full: q.r, r: 2, k: 0, len: Math.hypot(q.qx - q.x, q.qy - q.y) + Math.hypot(q.ex - q.qx, q.ey - q.qy), sides: (q.sides || []).map(s => ({ ...s, k: 0 })), gone: false }); if (!w.hall) this.homes.set(w.name, key); }
      if (c.gone) { c.gone = false; this.version++; } const to = c.to = Math.max(this.best.get(key) || 0, clamp(w.need, q.r * 0.4, q.r)); this.best.set(key, to); // a room is never filled in again while its kind lives
      c.r = atOnce ? to : c.k < 0.7 ? Math.min(c.r, 6) : c.r + clamp((to - c.r) * 0.5, -10, 10) * dt; c.k = atOnce ? 1 : Math.min(1, c.k + dt / (0.8 + c.len / 60)); // first the way there, then the room
    }
    const has = new Set([...want].map(([s, w]) => w.hall ? w.name : s)); for (const c of [...this.rooms.values()]) if (!has.has(c.key)) { if (!c.gone) { c.gone = true; this.version++; } c.r -= c.r * Math.min(1, dt * 1.2) + dt; c.k = Math.max(0, c.k - dt / 3); if (c.r < 1 || atOnce) { this.rooms.delete(c.key); if (!c.hall) this.homes.delete(c.name); this.best.delete(c.key); this.version++; } }
    // How many pockets there are goes by how long the nest has stood, whether or not anyone was watching.
    const all = [...this.rooms.values()].flatMap(c => c.gone ? [] : c.sides.map((s, i) => [c, s, i + rough(c.seed)])).sort((a, b) => a[2] - b[2]); let left = Math.floor(6 * Math.log2(1 + this.hours)); for (const [c, s] of all) { const on = left-- > 0 && c.r > c.full * 0.72; s.k = on ? atOnce ? 1 : Math.min(1, s.k + dt / 16) : atOnce ? 0 : Math.max(0, s.k - dt / 5); }
  }
  // a place on the tunnel, 0 at the room and 1 at the far end
  along(c, f) { const [x, y] = curve(c, f); return { x, y }; }
  wall(c, a) { return c.r * (1 + 0.07 * Math.sin(3 * a + c.seed) + 0.05 * Math.sin(5 * a - c.seed * 2) + 0.05 * Math.sin(2 * a + c.seed * 1.7)); }

  // ---- remembered between visits: only how large each room has been, since where it is never changes
  keep() { return JSON.stringify({ v: 3, map: this.key, r: [...this.best].map(([k, r]) => [k, Math.round(r)]) }); }
  recall(text) { let v; try { v = JSON.parse(text); } catch (e) { } if (!v || v.v !== 3 || v.map !== this.key || !Array.isArray(v.r)) return false; for (const q of v.r) if (Array.isArray(q) && typeof q[0] === 'string' && typeof q[1] === 'number' && isFinite(q[1])) this.best.set(q[0], clamp(q[1], 0, 90)); return true; }

  // ---- the dug-out floor of it all
  // R: the part of the map that is wanted
  draw(x, colour, fine, edge = 0, R = null) {
    const in_ = (x, y, r) => !R || (x + r > R.x && y + r > R.y && x - r < R.x + R.w && y - r < R.y + R.h);
    x.fillStyle = x.strokeStyle = colour; x.lineCap = 'round'; x.lineJoin = 'round'; const part = (c, k) => { const { x: ax, y: ay, qx, qy, ex, ey } = c; x.beginPath(); x.moveTo(ex, ey); x.quadraticCurveTo(ex + (qx - ex) * k, ey + (qy - ey) * k, (1 - k) * (1 - k) * ex + 2 * (1 - k) * k * qx + k * k * ax, (1 - k) * (1 - k) * ey + 2 * (1 - k) * k * qy + k * k * ay); x.stroke(); };
    if (this.side != null) { x.lineWidth = 17 + edge * 2; x.beginPath(); x.moveTo(0, -NEST * 0.8); x.bezierCurveTo(9, -NEST * 1.2, -9, this.side + 30, 0, this.side - 6); x.stroke(); }
    for (const c of this.rooms.values()) { if (!in_((c.x + c.ex) / 2, (c.y + c.ey) / 2, c.len * 0.6 + 90)) continue; if (c.k > 0.01) { x.lineWidth = c.w + edge * 2; part(c, ease(c.k)); }
      for (const s of c.sides) if (s.k > 0.02) { const e = ease(s.k); x.lineWidth = Math.min(6.5, s.r * 1.1) + edge * 2; part({ x: s.x, y: s.y, qx: s.qx, qy: s.qy, ex: c.x, ey: c.y }, e); if (e > 0.7) { const r = s.r * ease((e - 0.7) / 0.3); x.beginPath(); x.ellipse(s.x, s.y, r * 1.15 + edge, r * 0.9 + edge, s.a + 0.6, 0, 6.2832); x.fill(); } } }
    x.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, r = NEST * (1 + 0.012 * Math.sin(3 * a + 1) + 0.01 * Math.sin(7 * a)) + edge; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill();
    for (const c of this.rooms.values()) if (c.k > 0.6 && in_(c.x, c.y, c.r * 1.3 + 8)) { x.beginPath(); const n = fine ? 140 : 48; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, r = this.wall(c, a) * 1.05 + 2 + edge; x.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); } x.fill(); }
  }
  // the ways across open ground
  trod(x, ways, colour, edge = 0) {
    x.fillStyle = x.strokeStyle = colour; x.lineCap = x.lineJoin = 'round';
    for (const l of ways) { // a trodden way winds off and wears thin
      const n = 22, last = Math.max(1, Math.round(n * l.k)); let [px, py] = [l.x, l.y]; for (let i = 1; i <= last; i++) { const f = Math.min(l.k, i / n), g = 1 - f, X = g * g * l.x + 2 * g * f * l.qx + f * f * l.ex, Y = g * g * l.y + 2 * g * f * l.qy + f * f * l.ey; x.lineWidth = Math.max(0.5, l.w * (1 - 0.72 * f) * Math.min(1, l.k * 2)) + edge * 2; x.beginPath(); x.moveTo(px, py); x.lineTo(X, Y); x.stroke(); px = X; py = Y; }
    }
  }
  // round the rooms, a pair of eggs for every twin upgrade; and in the pockets what has been put by: pupae in some, crumbs of meat in others, nothing in the rest
  stores(x, pale, twins) {
    x.fillStyle = pale; for (const c of this.rooms.values()) { const n = c.hall || c.gone || c.r < 9 ? 0 : Math.min(12, twins(c.name), Math.floor(c.r * 0.42)); if (!n) continue; const mouths = [c, ...[...this.rooms.values()].filter(q => q.of === c.key)].map(q => q === c ? curve(c, Math.min(0.5, c.r / Math.max(1, c.len))) : curve(q, 1 - Math.min(0.5, c.r / Math.max(1, q.len)))).concat(c.sides.filter(s => s.k > 0).map(s => { const a = Math.atan2(s.qy - c.y, s.qx - c.x); return [c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r]; }));
      for (let i = 0, put = 0; i < 40 && put < n; i++) { const a = c.seed * 1.7 + i * 11.5 / c.r, r = this.wall(c, a) * 1.05 + 2, X = c.x + Math.cos(a) * r, Y = c.y + Math.sin(a) * r; if (i * 11.5 / c.r > 6.1 || mouths.some(m => Math.hypot(X - m[0], Y - m[1]) < c.w * 0.5 + 8)) continue; put++; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X - Math.sin(a) * 2.4 * s, Y + Math.cos(a) * 2.4 * s, 2.5, 1.9, a, 0, 6.2832); x.fill(); } } }
    for (const c of this.rooms.values()) for (const g of c.sides) if (g.k >= 1) { const what = rough(g.s, 9), n = 2 + Math.floor(rough(g.s, 11) * 3); if (what > 0.62) continue; for (let i = 0; i < n; i++) { const a = i * 2.4 + g.s, r = g.r * 0.44; x.beginPath(); what < 0.36 ? x.ellipse(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, g.r * 0.36, g.r * 0.21, a * 1.7, 0, 6.2832) : x.arc(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, g.r * (0.16 + 0.1 * rough(i, g.s)), 0, 6.2832); x.fill(); } }
  }
}
