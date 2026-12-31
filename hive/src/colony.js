// The nest. It is dug the way a family grows: the newest kind has a chamber by the egg, whatever it makes
// lives in chambers off that one, and so on out to the drones, so every branch is one line of descent and
// the young are always next door to their mother. The smallest kinds share a pit at the end of each branch.
// Chambers split as their crowds grow, move slowly, and are remembered between visits, and the longer the
// nest has stood the more side galleries it has. Everything here is measured from the egg.

const DEPTH = 5, LODGES = 10, SIDES = 8; // levels of chamber, chambers for one kind, and side galleries off them
// Which of m chambers someone lives in. When one more is dug, half of a single chamber moves out and nobody else does.
const half = m => 1 << (31 - Math.clz32(m));
const lodge = (id, m) => { if (m < 2) return 0; const L = half(m), b = id % (2 * L); return b >= m ? b - L : b; };
const share = (b, m) => { if (m < 2) return 1; const L = half(m); return b < m - L || b >= L ? 0.5 / L : 1 / L; };
const rough = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

class Colony {
  constructor() { this.rooms = new Map(); this.m = new Map(); this.where = new Map(); this.t = 0; this.wait = 0; this.hours = 0; this.turn = 0; }
  // the chambers a kind lives in, and which part of them: { host, m, r0, r1 }. Nearly always the whole of each.
  lives(name) { return this.where.get(name); }
  rooms_(name) { const w = this.where.get(name), l = []; if (w) for (let i = 0; i < w.m; i++) { const c = this.rooms.get(`${w.host}.${i}`); if (c) l.push(c); } return l; }
  // the largest of them, for whoever needs just one
  room(name) { if (this.rooms.has(name)) return this.rooms.get(name); let best = null; for (const c of this.rooms_(name)) if (!best || c.r > best.r) best = c; return best; }
  homeOf(name, id) { const w = this.where.get(name); return w ? this.rooms.get(`${w.host}.${lodge(id, w.m)}`) || this.room(name) : null; }
  brood(c) { return c.army ? [] : [...this.rooms.values()].filter(q => q.of === c.key && !q.hall); }
  clear() { this.rooms.clear(); this.m.clear(); this.where.clear(); }

  // kinds: { name, area, laps, count, army }, eldest first; cap: how many chambers there is room for
  plan(kinds, halls, cap, atOnce) {
    const chain = kinds.filter(k => !k.army), army = kinds.filter(k => k.army), tiers = l => (n => [...l.slice(0, n - 1).map(k => [k]), ...(l.length >= n ? [l.slice(n - 1)] : [])]);
    const deep = tiers(chain)(DEPTH), camp = tiers(army)(3), levels = [...deep.map((l, j) => ({ l, j, army: false })), ...camp.map((l, j) => ({ l, j, army: true }))];
    for (const v of levels) { v.host = v.l[v.l.length - 1].name; v.area = v.l.reduce((a, k) => a + k.area, 0); v.m = 1; const laps = Math.max(...v.l.map(k => k.laps)); v.most = v.army ? (v.l.length > 2 ? 2 : 1) : v.j ? Math.min(LODGES, 1 + Math.floor(Math.max(0, laps - 0.3) * 0.85)) : Math.min(3, Math.max(1, Math.floor(v.l[0].count)), 1 + Math.floor(laps * 0.9)); }
    let left = cap - levels.length - halls.length; const ok = v => v.m < v.most && (v.army || ((!v.j || v.m < deepOf(v.j - 1).m * 3) && (v.j === deep.length - 1 || v.m < deepOf(v.j + 1).m))), deepOf = j => levels[j];
    while (left-- > 0) { const l = levels.filter(ok).sort((a, b) => b.area / b.m - a.area / a.m); if (!l.length || l[0].area / l[0].m < 700) break; l[0].m++; }
    // one new chamber at a time, unless the nest was already standing. A chamber once dug stays, while there is room.
    const spare = cap + 4 - halls.length - levels.reduce((a, v) => a + Math.max(v.m, this.m.get(v.host) || 0), 0); let dug = false; for (const v of levels) { const had = this.m.get(v.host); if (!had) this.m.set(v.host, v.m); else if (v.m > had && !dug && (atOnce || this.wait <= 0)) { this.m.set(v.host, atOnce ? v.m : had + 1); dug = !atOnce; } else if (v.m < had && (spare < 0 || had > v.most)) this.m.set(v.host, v.m); v.m = this.m.get(v.host); } if (dug) this.wait = 7;
    for (const h of this.m.keys()) if (!levels.some(v => v.host === h)) this.m.delete(h);
    // who lives where. In a pit the elders have the middle and the youngest the rim.
    this.where.clear(); for (const v of levels) { let sum = 0; for (const k of v.l) { const r0 = Math.sqrt(sum / v.area); sum += k.area; this.where.set(k.name, { host: v.host, m: v.m, r0, r1: Math.sqrt(sum / v.area) }); } }
    const want = new Map(); for (const v of levels) for (let i = 0; i < v.m; i++) { const up = v.army || !v.j ? null : levels[v.j - 1]; want.set(`${v.host}.${i}`, { host: v.host, i, lvl: v.j, army: v.army, area: v.area * share(i, v.m), of: up ? `${up.host}.${lodge(i, up.m)}` : null, kinds: v.l.map(k => k.name) }); }
    for (const h of halls) { const by = this.where.get(h.by); if (by) want.set('#' + h.k, { host: '#' + h.k, hall: h.k, i: 0, lvl: 9, army: false, area: h.area, of: `${by.host}.0`, kinds: [] }); }
    // each branch keeps to its own side of the egg
    const fan = (key, a, wide, d) => { const w = want.get(key); w.at = a; const kids = [...want].filter(([, q]) => q.of === key), n = kids.length; kids.forEach(([k], i) => fan(k, a + (n > 1 ? (i + 0.5) / n - 0.5 : 0) * wide * (d ? 1 : 0.8), wide / Math.max(1, n), d + 1)); }; const tops = [...want].filter(([, q]) => !q.army && !q.of); tops.forEach(([k], i) => fan(k, Math.PI / 2 + i / tops.length * 6.2832, 6.2832 / tops.length, 0));
    return want;
  }

  // lx, ly: half the land; nest: the radius kept clear round the egg; atOnce: a nest that was already here when the page opened
  update(dt, kinds, halls, cap, lx, ly, nest, atOnce) {
    this.t += dt; this.wait -= dt; this.nest = nest; this.lx = lx; this.ly = ly; const roof = this.side, { rooms } = this, want = this.plan(kinds, halls, cap, atOnce), gap = clamp(Math.min(lx, ly) * 0.045, 5, 15); this.gap = gap;
    const free = (roof != null ? 2 * lx * (ly - roof) : Math.PI * lx * ly) * 0.93 - Math.PI * nest * nest; let all = 0; for (const w of want.values()) all += w.area; this.tight = clamp((this.tight ?? 1) + dt * (this.over ? -0.05 : 0.012), 0.72, 1); const k = Math.sqrt(Math.min(1, free * 0.6 / Math.max(1, all))) * this.tight, most = Math.min(Math.min(lx, ly) * 0.72, (Math.max(lx, ly) * 0.97 - nest) * 0.7), full = clamp(all / free * 2.2 - 0.5, 0, 1);
    for (const [key, w] of want) {
      let c = rooms.get(key); if (!c) { // a new chamber starts as a scrape in the wall of the one it splits from, or of its mother's
        const from = w.i ? rooms.get(`${w.host}.${w.i - half(w.i)}`) : null, by = from || rooms.get(w.of), a = from ? w.at ?? Math.atan2(from.y, from.x) + 1.2 : by ? w.at * 0.5 + Math.atan2(by.y, by.x) * 0.5 : w.army ? rough(key.length, 5) * 6.283 : w.at ?? Math.PI / 2, d = by ? by.r : w.army ? Math.min(lx, ly) * 0.8 : nest; rooms.set(key, c = { key, x: (by ? by.x : 0) + Math.cos(a) * d, y: (by ? by.y : 0) + Math.sin(a) * d, r: 2, seed: rough([...key].reduce((q, ch) => (q * 31 + ch.charCodeAt(0)) % 9973, 7), 3) * 6.283, k: 0, sides: [] });
      }
      if (c.of !== undefined && c.of !== w.of && c.qx !== undefined) { c.old = { qx: c.qx, qy: c.qy, ex: c.ex, ey: c.ey, k: c.k }; c.k = 0; c.qx = undefined; } // a daughter moves in with another mother: the old way fills in while the new one is dug
      Object.assign(c, w); c.name = w.kinds[w.kinds.length - 1] || key; c.gone = false; c.to = clamp(Math.sqrt(w.area / Math.PI) * k, 9, most); c.r = atOnce ? c.to : c.r + clamp(c.to - c.r, -14 * dt, 14 * dt) * 0.6 + (c.to - c.r) * Math.min(1, dt * 0.35); c.k = atOnce ? 1 : Math.min(1, c.k + dt / 3.5); if (c.old && (c.old.k -= dt / 5) <= 0) c.old = null;
    }
    for (const c of rooms.values()) if (!want.has(c.key)) { c.gone = true; c.k = Math.max(0, c.k - dt / 4); c.r -= c.r * Math.min(1, dt * 0.5) + dt; if (c.r < 1 || atOnce) rooms.delete(c.key); }

    // a packed nest can never please every chamber, so it settles for what it has until something has really changed
    const list = [...rooms.values()], f = Math.min(1, dt * 60), key = lx + ly + nest * 2; if (list.length !== this.count || Math.abs(key / (this.key || 1) - 1) > 0.03 || list.some(c => Math.abs(c.to / (c.was || 1) - 1) > 0.08)) { this.count = list.length; this.key = key; this.heat = 1; for (const c of list) c.was = c.to; }
    this.heat = atOnce ? 0 : this.heat * Math.exp(-dt / 6); if (!atOnce && this.heat < 0.03) { for (const c of list) { c.vx = c.vy = 0; this.tread(c, gap); } this.galleries(dt, list, atOnce); return; }
    for (const c of list) { c.wx = c.x; c.wy = c.y; }
    for (let turn = 0; turn < 4; turn++) {
      for (const c of list) {
        const mate = c.of && rooms.get(c.of); if (mate) { const dx = mate.x - c.x, dy = mate.y - c.y, d = Math.hypot(dx, dy) || 1, over = d - (c.r + mate.r + gap * 1.5); if (over > 0) { const p = Math.min(over, 70) * 0.014 * f; c.x += dx / d * p; c.y += dy / d * p; mate.x -= dx / d * p * 0.35; mate.y -= dy / d * p * 0.35; } }
        else if (!c.army) { const d = Math.hypot(c.x, c.y) || 1, p = (d - nest - c.r - gap) * 0.03 * f; if (p > 0) { c.x -= c.x / d * p; c.y -= c.y / d * p; } }
        else { const d = Math.hypot(c.x / lx, c.y / ly) || 1; c.x += c.x / d * 0.05 * f; c.y += c.y / d * 0.05 * f; }
        if (c.at !== undefined && !c.army) { const a = Math.atan2(c.y, c.x), q = Math.atan2(Math.sin(c.at - a), Math.cos(c.at - a)) * 0.0045 * f, s = Math.sin(q), o = Math.cos(q), X = c.x * o - c.y * s; c.y = c.x * s + c.y * o; c.x = X; }
      }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, room = a.r + b.r + gap, d = Math.hypot(dx, dy) || 0.01, kin = a.of === b.key || b.of === a.key ? 1.15 : 1.6;
        if (full > 0 && d < room * kin) { const p = (room * kin - d) * 0.018 * full * f; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; } // a crowded nest spreads out into whatever room is left
        if (d < room) { const p = (room - d) * 0.13 * f, wa = b.r / (a.r + b.r); a.x -= dx / d * p * wa * 2; a.y -= dy / d * p * wa * 2; b.x += dx / d * p * (1 - wa) * 2; b.y += dy / d * p * (1 - wa) * 2; }
      }
      for (const c of list) {
        const d = Math.hypot(c.x, c.y) || 0.01, near = nest + c.r + gap; if (d < near) { const p = (near - d) * 0.25 * f; c.x += c.x / d * p; c.y += c.y / d * p; }
        const ex = Math.max(8, lx * 0.95 - c.r), ey = Math.max(8, ly * 0.95 - c.r); if (roof != null) { const k = 0.3 * f, top = roof + c.r + gap * (c.army ? 1 : 2.4); if (c.y < top) c.y += (top - c.y) * k; if (c.y > ey) c.y += (ey - c.y) * k; if (Math.abs(c.x) > ex) c.x += (Math.sign(c.x) * ex - c.x) * k; if (c.army) c.y += (top - c.y) * 0.02 * f; } else { const e = Math.hypot(c.x / ex, c.y / ey); if (e > 1 && ey > ex) { const q = (c.y < 0 ? -1 : 1) * Math.min(3, (e - 1) * 14) * f; c.y += q; } if (e > 1) { const p = Math.min(1, 0.3 * f); c.x += (c.x / e - c.x) * p; c.y += (c.y / e - c.y) * p; } }
      }
    }
    this.over = roof == null && list.some(c => !c.army && Math.hypot(c.x / Math.max(8, lx * 0.95 - c.r), c.y / Math.max(8, ly * 0.95 - c.r)) > 1.07);
    // chambers creep, they never jump; and once things fit, they lie still
    if (atOnce) for (const c of list) c.vx = c.vy = 0; else for (const c of list) { const dx = c.x - c.wx, dy = c.y - c.wy, d = Math.hypot(dx, dy), fast = 16 * dt, move = d < 0.05 * dt * 60 ? 0 : Math.min(1, fast / (d || 1)) * Math.min(1, this.heat * 2.5); c.vx = (c.vx || 0) * 0.92 + dx * move * 0.08; c.vy = (c.vy || 0) * 0.92 + dy * move * 0.08; c.x = c.wx + c.vx; c.y = c.wy + c.vy; }
    for (const c of list) { if (atOnce) c.qx = undefined; this.tread(c, gap); } this.galleries(dt, list, atOnce);
  }

  // where this chamber's tunnel ends, the bend that keeps it clear of the egg, and how wide it is
  tread(c, gap) {
    const mate = c.of && this.rooms.get(c.of); let ex, ey; if (mate) { ex = mate.x; ey = mate.y; } else if (c.army && this.side != null) { ex = c.x * 1.06; ey = this.side; } else if (c.army) { const a = Math.atan2(c.y / this.ly, c.x / this.lx); ex = Math.cos(a) * this.lx; ey = Math.sin(a) * this.ly; } else { const d = Math.hypot(c.x, c.y) || 1; ex = c.x / d * this.nest * 0.8; ey = c.y / d * this.nest * 0.8; }
    const mx = (c.x + ex) / 2, my = (c.y + ey) / 2, dx = ex - c.x, dy = ey - c.y, bend = Math.sin(c.seed * 3) * 0.2; let qx = mx - dy * bend, qy = my + dx * bend;
    if (mate) { const d = Math.hypot(mx, my) || 1, keep = this.nest + gap; if (d < keep) { const out = (keep - d) * 2.1; qx = mx + mx / d * out; qy = my + my / d * out; } }
    const f = c.qx === undefined ? 1 : 0.08; c.qx = f === 1 ? qx : c.qx + (qx - c.qx) * f; c.qy = f === 1 ? qy : c.qy + (qy - c.qy) * f; c.ex = ex; c.ey = ey; c.len = Math.hypot(c.qx - c.x, c.qy - c.y) + Math.hypot(ex - c.qx, ey - c.qy); c.w = clamp(Math.min(c.r, mate ? mate.r : 99) * 0.5, 6, 20);
  }
  // a place on the tunnel, 0 at the chamber and 1 at the far end, and which way it runs
  along(c, f) { const g = 1 - f; return { x: g * g * c.x + 2 * g * f * c.qx + f * f * c.ex, y: g * g * c.y + 2 * g * f * c.qy + f * f * c.ey, dx: 2 * g * (c.qx - c.x) + 2 * f * (c.ex - c.qx), dy: 2 * g * (c.qy - c.y) + 2 * f * (c.ey - c.qy) }; }
  wall(c, a) { return c.r * (1 + 0.07 * Math.sin(3 * a + c.seed) + 0.05 * Math.sin(5 * a - c.seed * 2)); }

  // ---- side galleries: blind tunnels with a pocket at the end, where something may be put by.
  // How many there are goes by how long the nest has stood, whether or not anyone was watching.
  galleries(dt, list, atOnce) {
    const homes = list.filter(c => !c.army && !c.hall && !c.gone), n = homes.length; if (!n) return; const all = Math.min(Math.round(n * 2.4), Math.floor(7 * Math.log2(1 + this.hours))), many = new Map(); homes.sort((a, b) => a.seed - b.seed);
    homes.forEach((c, i) => { const room = SIDES - (many.get(c.host) || 0), want = Math.min(4, Math.max(0, room), Math.floor(all / n) + (i < all % n ? 1 : 0)); many.set(c.host, (many.get(c.host) || 0) + want); while (c.sides.length < want) c.sides.push({ s: c.seed * 10 + c.sides.length * 3.7, k: 0, try: 0, a: null }); c.many = want; });
    let look = atOnce ? Infinity : 3; const every = homes.flatMap(c => c.sides.map((g, i) => [c, g, i])), N = every.length; for (let q = 0; q < N; q++) {
      const [c, g, i] = every[(q + this.turn) % N], idle = i >= c.many; if (look-- > 0) { g.ok = !idle && g.a !== null && this.clear_(c, g, list, g.k < 0.05 ? 3 : -1); if (!g.ok && g.k <= 0 && !idle) this.site(c, g, list); }
      g.k = g.ok ? (atOnce ? 1 : Math.min(1, g.k + dt / 16)) : Math.max(0, g.k - dt / 5); if (idle && g.k <= 0) c.sides.splice(i, 1); this.lay(c, g);
    } this.turn = (this.turn + 3) % Math.max(1, N);
  }
  lay(c, g) { if (g.a === null) { g.x = c.x; g.y = c.y; g.qx = c.x; g.qy = c.y; return; } const d = c.r + g.l, C = Math.cos(g.a), S = Math.sin(g.a); g.x = c.x + C * d; g.y = c.y + S * d; const m = c.r * 0.7 + (d - c.r * 0.7) * 0.5; g.qx = c.x + C * m - S * g.b; g.qy = c.y + S * m + C * g.b; }
  site(c, g, list) { let best = -1; for (let t = 0; t < 18; t++) { const j = g.try++, q = { ...g, a: rough(g.s, j + 1) * 6.283, l: 8 + 26 * rough(g.s, j + 40), b: (rough(g.s, j + 80) - 0.5) * 26, r: 3.6 + 4.4 * rough(g.s, j + 120) }; this.lay(c, q); const v = q.l; if (v > best && this.clear_(c, q, list, 4)) { best = v; g.a = q.a; g.l = q.l; g.b = q.b; g.r = q.r; } } g.ok = best > 0; }
  clear_(c, g, list, more) {
    const r = g.r + 4 + more; if (g.x * g.x + g.y * g.y < Math.pow(this.nest + r, 2) || Math.hypot(g.x / this.lx, g.y / this.ly) > 0.94 || (this.side != null && g.y < this.side + r + 4)) return false; if (Math.hypot((g.x + g.qx) / 2, (g.y + g.qy) / 2) < this.nest + 5) return false;
    for (const o of list) { if (o !== c && (Math.hypot(o.x - g.x, o.y - g.y) < o.r * 1.1 + r || Math.hypot(o.x - g.qx, o.y - g.qy) < o.r * 1.08 + 4)) return false; for (let i = 1; i < 6; i++) { const p = this.along(o, i / 6); if (Math.hypot(p.x - g.x, p.y - g.y) < r + o.w * 0.5) return false; } for (const q of o.sides) if (q.s !== g.s && q.a !== null && q.k > 0 && Math.hypot(q.x - g.x, q.y - g.y) < r + q.r) return false; } return true;
  }

  // ---- remembered between visits, in shares of the land so that it fits a screen of another shape
  keep(lx, ly) { return JSON.stringify({ v: 2, h: Math.round(this.hours * 10) / 10, m: [...this.m], r: [...this.rooms.values()].filter(c => !c.gone).map(c => [c.key, +(c.x / lx).toFixed(3), +(c.y / ly).toFixed(3), +c.seed.toFixed(3), c.of, c.sides.filter(g => g.a !== null).map(g => [g.s, g.a, g.l, g.b, g.r, g.k].map(v => +v.toFixed(2)))]) }); }
  recall(text, lx, ly) {
    let v; try { v = JSON.parse(text); } catch (e) { } if (!v || v.v !== 2 || !Array.isArray(v.r) || !Array.isArray(v.m)) return false; this.clear(); const num = q => typeof q === 'number' && isFinite(q);
    for (const [h, m] of v.m) if (typeof h === 'string' && num(m)) this.m.set(h, clamp(Math.round(m), 1, LODGES)); for (const q of v.r) if (Array.isArray(q) && typeof q[0] === 'string' && [q[1], q[2], q[3]].every(num)) this.rooms.set(q[0], { key: q[0], x: q[1] * lx, y: q[2] * ly, r: 12, seed: q[3], k: 1, of: q[4], sides: (Array.isArray(q[5]) ? q[5] : []).filter(g => Array.isArray(g) && g.length === 6 && g.every(num)).map(([s, a, l, b, r, k]) => ({ s, a, l, b, r, k, try: 0, old: true })) }); this.then = v.h || 0; return this.rooms.size > 0;
  }

  // ---- the dug-out floor of it all
  draw(x, colour, ways, fine, edge = 0) {
    x.fillStyle = x.strokeStyle = colour; x.lineCap = 'round'; x.lineJoin = 'round'; const part = (c, k) => { const { x: ax, y: ay, qx, qy, ex, ey } = c; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(ax + (qx - ax) * k, ay + (qy - ay) * k, (1 - k) * (1 - k) * ax + 2 * (1 - k) * k * qx + k * k * ex, (1 - k) * (1 - k) * ay + 2 * (1 - k) * k * qy + k * k * ey); x.stroke(); };
    for (const c of this.rooms.values()) {
      x.lineWidth = c.w * (c.gone ? c.k : 1) + edge * 2; if (c.k > 0.01) part(c, c.gone ? 1 : ease(c.k)); if (c.old) { x.lineWidth = c.w * c.old.k + edge * 2; part({ x: c.x, y: c.y, ...c.old }, 1); }
      for (const g of c.sides) if (g.k > 0.02 && g.a !== null) { const e = ease(g.k); x.lineWidth = Math.min(6.5, g.r * 1.1) + edge * 2; part({ x: c.x, y: c.y, qx: g.qx, qy: g.qy, ex: g.x, ey: g.y }, e); if (e > 0.7) { const r = g.r * ease((e - 0.7) / 0.3); x.beginPath(); x.ellipse(g.x, g.y, r * 1.15 + edge, r * 0.9 + edge, g.a + 0.6, 0, 6.2832); x.fill(); } }
    }
    for (const { ax, ay, bx, by, k, w } of ways) if (k > 0.02) { x.lineWidth = w * Math.min(1, k * 2) + edge * 2; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); x.stroke(); }
    x.beginPath(); x.arc(0, 0, this.nest * 1.02 + edge, 0, 7); x.fill();
    for (const c of this.rooms.values()) { x.beginPath(); const n = fine ? 140 : 40; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, r = this.wall(c, a) * 1.05 + 2 + edge; x.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); } x.fill(); }
  }
  // what has been put by in the pockets: pupae in some, crumbs of meat in others, nothing in the rest
  // and round the chambers, a pair of eggs for every twin upgrade
  stores(x, pale, twins) {
    x.fillStyle = pale; for (const c of this.rooms.values()) { const n = c.hall || c.gone || c.r < 9 ? 0 : Math.min(12, twins(c.name), Math.floor(c.r * 0.42)), mouth = this.along(c, Math.min(0.5, c.r / Math.max(1, c.len))); for (let i = 0; i < n; i++) { const a = c.seed * 1.7 + (i - n / 2) * 11.5 / c.r, r = this.wall(c, a) * 1.05 + 2, X = c.x + Math.cos(a) * r, Y = c.y + Math.sin(a) * r; if (Math.hypot(X - mouth.x, Y - mouth.y) < c.w * 0.5 + 6) continue; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X - Math.sin(a) * 2.4 * s, Y + Math.cos(a) * 2.4 * s, 2.5, 1.9, a, 0, 6.2832); x.fill(); } } }
    for (const c of this.rooms.values()) for (const g of c.sides) if (g.k >= 1 && g.a !== null) { const what = rough(g.s, 9), n = 2 + Math.floor(rough(g.s, 11) * 3); if (what > 0.62) continue; for (let i = 0; i < n; i++) { const a = i * 2.4 + g.s, r = g.r * 0.44; x.beginPath(); what < 0.36 ? x.ellipse(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, g.r * 0.36, g.r * 0.21, a * 1.7, 0, 6.2832) : x.arc(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, g.r * (0.16 + 0.1 * rough(i, g.s)), 0, 6.2832); x.fill(); } }
  }
}
