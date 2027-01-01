// How the hive changes, and who changes it. Nothing out here happens by itself: a tunnel is as long as the diggers at its tip
// have made it, a wall is where they last bit into it, the border stands where a soldier pushed it, and a path is only ever
// worn by those who have already walked it.

Object.assign(Field.prototype, {
  // ---- hands for the job
  // somebody from this room's own, if any of them can be told apart; otherwise one steps out of the crowd, and back into it afterwards
  lend(g, room, spare = 0) {
    const free = this.bugs.filter(b => b.g === g && !b.job && !b.leave && !b.dying && !b.route && !b.guest && b.role !== 'patrol' && (!room || Math.hypot(b.x - room.x, b.y - room.y) < Math.max(room.r * 1.15, g.size))); if (free.length > spare) return free[Math.floor(rnd(free.length))];
    if (this.bugs.filter(b => b.temp).length > 26 || this.bugs.filter(b => b.g === g && !b.dying).length >= (g.count || 0)) return null; const b = this.newBug(g, Math.floor(rnd(4096))), a = rnd(TAU), d = (room ? room.r : NEST * 0.5) * 0.7 * Math.sqrt(rnd()); b.x = (room ? room.x : 0) + Math.cos(a) * d; b.y = (room ? room.y : 0) + Math.sin(a) * d; b.guest = b.temp = true; this.bugs.push(b); return b;
  },
  free(b) { const J = b.job; if (J && J.crew) J.crew.delete(b); b.job = b.st = null; b.load = false; b.wx = undefined; },
  // a tunnel being dug: the shape of it, how far it has got, and which end they start from
  bore(J) { const { c, s } = J; return s ? { x: s.x, y: s.y, qx: s.qx, qy: s.qy, ex: c.x, ey: c.y, len: s.len, w: s.w, k: s.k } : { x: c.x, y: c.y, qx: c.qx, qy: c.qy, ex: c.ex, ey: c.ey, len: c.len, w: c.w * 0.7, k: c.k }; },
  beside(T, f, off) { const g = 1 - f, dx = 2 * g * (T.qx - T.x) + 2 * f * (T.ex - T.qx), dy = 2 * g * (T.qy - T.y) + 2 * f * (T.ey - T.qy), l = Math.hypot(dx, dy) || 1, [x, y] = curve(T, f); return [x - dy / l * off, y + dx / l * off]; },

  // ---- digging
  // a few jobs at a time: ways through to new rooms first, then whichever room is most cramped, then the odd pocket
  hire() {
    const { colony } = this, rooms = colony.rooms, busy = (c, s) => this.jobs.find(j => j.c === c && j.s === s);
    this.jobs = this.jobs.filter(J => { const { c, s } = J, over = c.gone || rooms.get(c.key) !== c || (s ? s.k >= 1 || !s.may : c.k >= 1 && (J.t === 'tunnel' || colony.rest(c) < 0.12)); if (over) this.dismiss(J); return !over; });
    // if a great deal has changed at once (another save, say), only the newest rooms are still to be dug
    const late = [...rooms.values()].filter(c => !c.gone && c.k < 1); if (late.length > 3) { for (const c of late.slice(0, -2)) colony.finish(c); if (!this.side) this.survey(0, true); this.staleLand = this.staleDug = true; }
    const next = []; for (const c of rooms.values()) { if (c.gone) continue; const m = c.of && rooms.get(c.of); if (c.k < 1) { if (!busy(c, null) && (!c.of || (m && m.k >= 1))) next.push([0, c, null, 'tunnel']); } else { if (!busy(c, null) && colony.rest(c) > 0.8) next.push([1 + c.r / c.to, c, null, 'room']); for (const s of c.sides) if (s.may && s.k < 1 && !busy(c, s)) next.push([3 + s.len / 1e3, c, s, 'side']); } }
    next.sort((a, b) => a[0] - b[0]); for (const [, c, s, t] of next) if (this.jobs.length < 4 || (t === 'tunnel' && this.jobs.length < 6)) this.jobs.push({ t, c, s, crew: new Set(), fa: rnd(TAU) });
    for (const J of this.jobs) { const { c, s, crew } = J; for (const b of crew) if (b.dying || b.gone || b.job !== J) crew.delete(b); const host = s || J.t === 'room' ? c : c.of && rooms.get(c.of), g = this.groups.get((host || c).name) || this.groups.get(c.name) || [...this.groups.values()].find(q => !q.odd && q.alive); if (!g) continue; const few = J.t === 'room' && (g.count || 0) < 5, most = s ? 2 : few ? 7 : g.size > 30 ? 3 : 7; if (crew.size < most) {
      let b = crew.size > 2 && few ? null : this.lend(g, host, g.size > 30 ? 0 : 1); if (!b && few) { const m = c.of && rooms.get(c.of), q = this.groups.get(m ? m.name : 'drone'); if (q && q !== g) b = this.lend(q, m || null, m ? 1 : 1e9); } if (b) this.enlist(b, J); // the first of a kind cannot dig a hall alone: the small ones next door come and help
    } }
  },
  enlist(b, J) { b.job = J; b.st = 'go'; b.tf = 1; b.leave = null; b.fa = undefined; b.in = J.t === 'room' && b.home === J.c.key ? J.c.key : null; J.crew.add(b); },
  // when it is done, whoever lives elsewhere walks back the way they came
  dismiss(J) { const T = this.bore(J); for (const b of J.crew) { this.free(b); if (b.route && b.route[0] === J.c) b.f = 2 - clamp(b.tf, 0, 1); else if (J.t !== 'room' ? true : b.home !== J.c.key || b.temp) if (J.t !== 'room' || b.g.name !== J.c.name) b.leave = { T, f: J.t === 'room' ? 0 : clamp(b.tf, 0, 1) }; } J.crew.clear(); },
  // one digger's day: up to the face, a few bites, a crumb of soil carried out and dropped over the edge, and back
  labour(b, dt) {
    const J = b.job, { colony } = this, c = J.c, size = b.g.size, near = 5 + size * 0.45, heavy = size > 30 ? 2.4 : 1; b.role = 'dig'; b.wait = (b.wait || 0) - dt; const go = (x, y, k, face) => [x, y, this.gait(b, k), face], there = (x, y, d = near) => Math.hypot(b.x - x, b.y - y) < d;
    if (J.t !== 'room') {
      const T = this.bore(J), tip = 1 - T.k; if (b.st === 'carry') { b.full = true; const [x, y] = this.beside(T, b.df, b.ds * (T.w * 0.5 + 9 + 7 * b.u)); if (there(x, y) || b.wait < -6) { b.st = 'go'; b.tf = b.df; this.puff(b); } return go(x, y, 1.15); }
      const [tx, ty] = this.beside(T, tip, 0); if (b.st === 'bite') {
        if (there(tx, ty, near + T.w)) { if (this.side || this.ashore(tx, ty, -10)) { const by = 0.95 * heavy * Math.max(1, c.full / 80) * dt / T.len; if (J.s) J.s.k = Math.min(1, J.s.k + by); else c.k = Math.min(1, c.k + by); } } if (b.wait < 0) { b.st = 'carry'; b.wait = 0; b.df = clamp(tip + rnd(10, 44) / T.len, 0, 1); b.ds = rnd() < 0.5 ? 1 : -1; }
        const [x, y] = this.beside(T, Math.max(0, tip - 1.5 / T.len), (b.u - 0.5) * T.w * 0.7 + 1.6 * Math.sin(this.t * (6 + 3 * b.u) + b.o * 5)); return go(x + Math.cos(this.t * 5 + b.o) * 1.5, y, 0.7, { x: tx * 2 - b.x, y: ty * 2 - b.y });
      }
      const [x, y] = this.beside(T, b.tf, (b.way > 0 ? 1 : -1) * T.w * 0.18); if (there(x, y)) b.tf = Math.max(tip, b.tf - this.gait(b, 1.2) * 1.1 * dt / T.len); if (b.tf <= tip + 3 / T.len && there(tx, ty, near + 4)) { b.st = 'bite'; b.wait = rnd(1.4, 3.4); } return go(x, y, 1.3);
    }
    if (b.in !== c.key) { if (Math.hypot(b.x - c.x, b.y - c.y) < c.r) b.in = c.key; else { const T = this.bore(J), [x, y] = this.beside(T, b.tf, 0); if (there(x, y)) b.tf = Math.max(0, b.tf - this.gait(b, 1.2) * 1.1 * dt / T.len); return go(x, y, 1.3); } }
    if (b.fa === undefined) { b.fa = colony.face(c, J.fa); J.fa = b.fa; } const at = (a, d) => [c.x + Math.cos(a) * d, c.y + Math.sin(a) * d];
    if (b.st === 'carry') { b.full = true; const [x, y] = at(b.fa + (b.u - 0.5) * 0.3, colony.wall(c, b.fa) * 1.05 + 9 + 8 * b.u); if (there(x, y) || b.wait < -6) { b.st = 'go'; b.fa = undefined; this.puff(b); } return go(x, y, 1.1); }
    const R = Math.max(2, colony.wall(c, b.fa) - size * 0.3), [x, y] = at(b.fa + 0.02 * Math.sin(this.t * (6 + 3 * b.u) + b.o * 5), R); if (b.st === 'bite') { const young = 3.2 * Math.max(0, 1 - c.r / (c.full * 0.42)) + 3 * Math.max(0, 1 - c.r / c.to); if (there(x, y, near + 4) && !colony.bite(c, b.fa, 0.5 * heavy * Math.max(1, c.full / 80) * (1 + young) * dt)) b.fa = undefined; if (b.wait < 0) { b.st = 'carry'; b.wait = 0; } const [X, Y] = at(b.fa || 0, R + 30); return go(x, y, 0.7, { x: X, y: Y }); }
    if (there(x, y)) { b.st = 'bite'; b.wait = rnd(1.3, 3.2); } return go(x, y, 1.1);
  },
  puff(b) { if (b.g.size > 12) this.bit(b.x + Math.cos(b.a) * b.g.size * 0.5, b.y + Math.sin(b.a) * b.g.size * 0.5, b.a + rnd(-0.6, 0.6), rnd(10, 26), rnd(0.8, 1.8), null, true); },

  // ---- food, and the ways to it
  // the nearest room somebody could walk there from without crossing anyone else's
  den(p) {
    const l = [...this.colony.rooms.values()].filter(c => !c.hall && !c.gone && c.k >= 1 && c.r > 14 && this.groups.has(c.name) && !this.trails.some(t => t.key === c.key)).map(c => [Math.hypot(c.x - p.x, c.y - p.y) - c.r, c]).sort((a, b) => a[0] - b[0]); for (const [d, c] of l.slice(0, 6)) if (d > p.r + 14 && d < 420) for (const lean of [0.17, -0.17, 0.28, -0.28, 0.09, -0.09]) { const t = { ax: c.x, ay: c.y, bx: p.x, by: p.y, lean }; this.bend(t); if (this.open_(t, c)) return { ...t, key: c.key }; } return null;
  },
  forage(dt) {
    const { colony } = this; for (const p of this.prey) { if (p.trail || p.gone || p.kind === 'moth' || this.side || p.t < p.seen) continue; const still = p.kind !== 'rival', way = still ? this.den(p) : null, c = way ? colony.rooms.get(way.key) : this.closest(p); if (!c || (still && !way)) { p.seen = p.t + 4; continue; } const l = { key: c.key, p, bare: !still, phase: still ? 1 : 2, since: 0, front: 0, over: 0, wear: new Float32Array(24), at: new Float32Array(24).fill(-1), lean: 0.2, ax: c.x, ay: c.y, bx: p.x, by: p.y, ...way }; if (!way) this.bend(l); p.trail = l; this.trails.push(l); }
    for (const l of this.trails) {
      const c = colony.rooms.get(l.key), g = c && this.groups.get(c.name); if (!c || c.gone || !g) { l.phase = 5; continue; } if (l.bare) { l.bx = l.p.x; l.by = l.p.y; this.bend(l); } l.len = Math.max(20, Math.hypot(l.qx - l.ax, l.qy - l.ay) + Math.hypot(l.bx - l.qx, l.by - l.qy));
      if (l.phase === 1) { if (l.p.gone) l.phase = 5; else if (!l.scout || l.scout.gone || l.scout.dying || !l.scout.job || l.scout.job.l !== l) { const b = this.lend(g, c); if (b) { b.job = { t: 'scout', l }; b.tf = 0; b.wait = 0; l.scout = b; } } continue; }
      l.since += dt; if (l.phase === 2) {
        const crowd = g.dust > 30 ? (13 + this.seen(g) / this.cam.z * 1.3) * 1.15 * this.quick(g) * 1.5 / l.len : 0; if (l.since > 1.2) l.front = Math.min(1, l.front + crowd * dt); for (const b of this.bugs) if (b.on === l && b.f <= 1) l.front = Math.max(l.front, b.f); if (l.p.gone || (l.bare && l.p.t > l.p.life)) { l.phase = 3; l.over = 0; }
      } else if (l.phase === 3) { l.over += dt; if (l.over > Math.max(9, l.len / 11)) { l.phase = 4; l.over = 0; } } else if (l.phase === 4) { l.over += dt; if (l.over > 28) l.phase = 5; }
      // a stretch wears in once the first of them have been over it, and heals when nobody comes any more
      for (let i = 0; i < 24; i++) { if (l.at[i] < 0 && l.front > (i + 0.6) / 24) l.at[i] = l.since; const k = l.at[i] < 0 ? 0 : clamp((l.since - l.at[i] - 1.5) / 22, 0, 1); l.wear[i] = k * (l.phase === 4 ? Math.max(0, 1 - l.over / 26) : 1); }
    }
    for (const l of this.trails) if (l.phase >= 5) { if (l.p.trail === l) l.p.trail = null; if (l.drawn) (this.lost_ || (this.lost_ = [])).push(this.square(Math.min(l.ax, l.qx, l.bx) - 16, Math.min(l.ay, l.qy, l.by) - 16, Math.max(l.ax, l.qx, l.bx) + 16, Math.max(l.ay, l.qy, l.by) + 16)); } this.trails = this.trails.filter(l => l.phase < 5); this.raid = (this.trails.find(l => l.phase === 2) || {}).p || null;
  },
  closest(p) { let best = null, d = Infinity; for (const c of this.colony.rooms.values()) if (!c.hall && !c.gone && c.k >= 1 && c.r > 12 && this.groups.has(c.name)) { const e = Math.hypot(c.x - p.x, c.y - p.y) - c.r; if (e < d) { d = e; best = c; } } return best; },
  // one goes out to look, not very straight; and comes back quicker than it went, to tell the others
  scout(b, dt) {
    const { l } = b.job, T = { x: l.ax, y: l.ay, qx: l.qx, qy: l.qy, ex: l.bx, ey: l.by }, back = b.st === 'back', near = 7 + b.g.size * 0.4; b.role = 'scout'; b.wait -= dt; if (l.p.gone) { b.st = 'back'; }
    if (b.st === 'look') { const a = b.o + this.t * 1.7, d = l.p.r * 0.9 + b.g.size * 0.4; if (b.wait < 0) { b.st = 'back'; b.full = true; } return [l.p.x + Math.cos(a) * d, l.p.y + Math.sin(a) * d, this.gait(b, 1), l.p]; }
    const swing = back ? 3 : Math.min(26, l.len * 0.12) * Math.sin(b.tf * l.len / 17 + b.o) * Math.sin(Math.PI * clamp(b.tf, 0, 1)), [x, y] = this.beside(T, clamp(b.tf, 0, 1), swing); b.full = back && !l.p.gone;
    if (Math.hypot(b.x - x, b.y - y) < near) b.tf += (back ? -1 : 1) * this.gait(b, back ? 1.9 : 1.1) * 1.05 * dt / l.len; if (!back && b.tf >= 0.97) { b.st = 'look'; b.wait = rnd(1.4, 2.6); } if (back && b.tf <= 0.04) { if (l.phase === 1) { l.phase = 2; l.since = 0; } this.free(b); } return [x, y, this.gait(b, back ? 1.9 : 1.2)];
  },
  // and those who follow: out along the same way, a few seconds apart, and home with what they can carry
  follow(b, l, dt) {
    const c = this.colony.rooms.get(l.key), eats = b.j > 0.9; if (b.on !== l) { if (l.phase !== 2 || l.since < b.u * 20 + 0.5) return null; b.on = l; b.f = 0; } b.role = 'forage';
    if (l.phase !== 2 && b.f < 1) b.f = 2 - b.f; if (eats && l.phase === 2 && b.f >= 0.95) { b.f = 0.95; const d = l.p.r * (0.5 + 0.6 * b.u) + b.g.size * 0.45, a = b.o + b.ox * 0.7; b.role = 'hunt'; return [l.p.x + Math.cos(a) * d, l.p.y + Math.sin(a) * d, this.gait(b, 1.6), l.p]; }
    b.full = b.f >= 1 && !l.bare; const p = this.track(b, { ax: l.ax, ay: l.ay, qx: l.qx, qy: l.qy, bx: l.bx, by: l.by, ra: c ? c.r : 10, rb: l.p.r, w: 9 }, dt, 1.4); if (b.f >= 2) { b.f -= 2; if (l.phase !== 2) { b.on = null; return null; } } return [...p, this.gait(b, 1.5)];
  },

  // ---- raiders
  // A few white ones from another colony. They come in one behind the other, mill about where they stop, go for whoever bites them, and run for it when most have fallen. Says when the last of them has gone.
  raiders(p, dt) {
    const S = this.big, up = p.parts.filter(q => q.hp > 0), top = q => this.gait(q, p.st === 'out' ? 2 : 1.25); if (!p.st) { p.st = 'in'; if (!this.side) { let best = null, low = Infinity; for (let i = 0; i < 14; i++) { const c = this.clearing(p.r); let v = Math.hypot(c[0] - p.x, c[1] - p.y); for (let k = 1; k < 14; k++) if (!this.bare(p.x + (c[0] - p.x) * k / 14, p.y + (c[1] - p.y) * k / 14, 10)) v += 60; if (v < low) { low = v; best = c; } } [p.gx, p.gy] = best; } }
    if (p.st === 'in' && up[0] && Math.hypot(up[0].x - p.gx, up[0].y - p.gy) < S * 0.4) p.st = 'stay'; if (p.st !== 'out' && (p.t > p.life || up.length < p.parts.length * 0.34)) p.st = 'out';
    const foes = []; for (const b of this.bugs) if (Math.hypot(b.x - p.x, b.y - p.y) < (p.wide || S) + S) foes.push(b); let sx = 0, sy = 0, n = 0;
    p.parts.forEach((q, i) => {
      if (q.hp <= 0) { q.s = Math.max(0, q.s - dt * 2.2); return; } let x, y, face; const lead = up[0] === q ? null : up[up.indexOf(q) - 1]; q.wait = (q.wait || 0) - dt;
      if (p.st === 'out') { const a = Math.atan2(q.y, q.x) + 0.35 * Math.sin(q.o + this.t * 0.7); x = q.x + Math.cos(a) * 90; y = this.side ? q.y : q.y + Math.sin(a) * 90; if (this.side) x = q.x + (Math.sign(q.x) || 1) * 90; }
      else if (p.st === 'in') { if (!lead) { x = p.gx + (this.side ? 0 : 14 * Math.sin(this.t * 1.3)); y = p.gy; } else { const d = q.g.size * 0.8; x = lead.x - Math.cos(lead.a) * d + Math.sin(q.o + this.t) * 5; y = lead.y - Math.sin(lead.a) * d + Math.cos(q.o * 2 + this.t) * 5; } }
      else { const foe = foes.length && foes.reduce((a, b) => Math.hypot(b.x - q.x, b.y - q.y) < Math.hypot(a.x - q.x, a.y - q.y) ? b : a); if (foe && Math.hypot(foe.x - q.x, foe.y - q.y) < 46 && q.u < 0.7) { x = foe.x + Math.cos(q.o) * 9; y = foe.y + Math.sin(q.o) * 9; face = foe; } else { if (q.wx === undefined || q.wait < 0) { const a = rnd(TAU), d = S * 1.15 * Math.sqrt(rnd()); q.wx = p.gx + Math.cos(a) * d; q.wy = p.gy + Math.sin(a) * d; q.wait = rnd(1.2, 4); } x = q.wx; y = q.wy; } }
      this.tread(q, dt, x, y, top(q), face); if (this.side) q.y = this.surface() - q.g.size * 0.3; sx += q.x; sy += q.y; n++;
    });
    if (n) { p.x = sx / n; p.y = sy / n; } p.wide = Math.max(S * 0.5, ...p.parts.filter(q => q.s > 0.02).map(q => Math.hypot(q.x - p.x, q.y - p.y))); p.r = clamp(p.wide * 0.7, S * 0.5, S * 1.1);
    if (!p.parts.some(q => q.s > 0.02 && (q.hp <= 0 || Math.hypot(q.x, q.y) < (this.side ? this.span + 80 : this.edge(Math.atan2(q.y, q.x)) * REACH + 130)))) { if (p.st === 'out' || !n) { p.gone = true; return true; } } return !n;
  },

  // ---- and some who are only out for a walk
  stroll() {
    const out = this.bugs.filter(b => b.job && b.job.t === 'wander').length, most = this.side || this.form ? 0 : Math.round(clamp(2 + this.span / 65, 3, 12) * (this.calm ? 0.5 : 1)); if (out >= most) return; const l = [...this.groups.values()].filter(g => !g.odd && g.alive && (c => c && c.k >= 1 && c.r > 13 && !c.gone)(this.colony.room(g.name))), some = l.filter(g => g.size > 3), from = some.length && rnd() < 0.75 ? some : l, g = from[Math.floor(rnd(from.length))]; if (!g) return; const c = this.colony.room(g.name), b = this.lend(g, c, 5); if (b) { b.job = { t: 'wander', c, until: this.t + rnd(16, 44), h: rnd(TAU) }; b.wx = undefined; }
  },
  wander(b, dt) {
    const J = b.job, c = J.c, size = b.g.size; b.role = 'wander'; b.wait -= dt; const late = this.t > J.until, home = Math.hypot(b.x - c.x, b.y - c.y); if (c.gone || this.t > J.until + 50) { this.free(b); return [b.x, b.y, 0]; }
    if (late && home < c.full * 1.25 + 26) { if (home < c.r * 0.8) this.free(b); return [c.x, c.y, this.gait(b, 1)]; }
    if (b.wx === undefined || b.wait < 0 || Math.hypot(b.wx - b.x, b.wy - b.y) < 6 + size * 0.35) {
      const first = b.wx === undefined && home < c.full * 1.2, ok = (x, y) => this.ashore(x, y, -14 - size * 0.4) && this.bare(x, y, 6 + size * 0.3); let done = false; for (let i = 0; i < 9 && !done; i++) { const h = first ? rnd(TAU) : late ? Math.atan2(c.y - b.y, c.x - b.x) + rnd(-0.5 - i * 0.25, 0.5 + i * 0.25) : J.h + rnd(-0.9 - i * 0.3, 0.9 + i * 0.3), d = first ? 0 : rnd(22, 58), x = first ? c.x + Math.cos(h) * (c.full * 1.22 + 14 + size * 0.4) : b.x + Math.cos(h) * d, y = first ? c.y + Math.sin(h) * (c.full * 1.22 + 14 + size * 0.4) : b.y + Math.sin(h) * d; if (ok(x, y)) { b.wx = x; b.wy = y; J.h = h; done = true; } } if (!done) { J.h += Math.PI * rnd(0.6, 1.4); if (b.wx === undefined) { this.free(b); return [b.x, b.y, 0]; } } b.wait = rnd(2.5, 5);
    } return [b.wx, b.wy, this.gait(b, 1.05)];
  },

  // ---- the border
  // It moves where somebody pushes it: every soldier shoves the stones nearest to it outwards, and a few others help all the way round.
  push(dt) {
    if (this.side) return; const { rim, rimTo } = this; let most = 0; for (let i = 0; i < RIM; i++) most = Math.max(most, Math.abs(rimTo[i] - rim[i])); if (most * REACH < 0.05) return;
    const shove = (a, by) => { const at = ((a / TAU) % 1 + 1) % 1 * RIM; for (let k = -4; k <= 4; k++) { const i = (Math.round(at) + k + RIM * 2) % RIM, d = Math.round(at) + k - at, step = by * dt / REACH * Math.exp(-d * d / 5), q = rimTo[i] - rim[i]; rim[i] += clamp(q, -step, step); } };
    for (const b of this.bugs) if (b.role === 'patrol') shove(b.o, 20); this.sweep = (this.sweep || 0) + dt * 0.5; for (let q = 0; q < 3; q++) shove(this.sweep + q * TAU / 3, 46);
  },

  // everything above, once a step
  works(dt) {
    if ((this.hiring = (this.hiring || 0) - dt) < 0) { this.hiring = 0.45; this.hire(); this.stroll(); } this.forage(dt); this.push(dt);
    for (const b of this.bugs) if (b.job && (b.dying || b.gone || (b.job.crew && !this.jobs.includes(b.job)))) this.free(b);
  },
});
