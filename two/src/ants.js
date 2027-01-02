// Every insect there is, one by one: where it is, which way it is facing, what it is doing and what it has done. They walk by
// rooms and ways, carry what they find, bite at the walls, and for the rest stand about, which is what most of them do most of
// the time. Standing about in numbers is where the crowd comes from: each one only makes a little room for itself and turns a
// little towards whoever is next to it, and how much it does of the second decides what the whole of them looks like.
import { SPAN, HALF } from './ground.js';
import { able, RATE } from './life.js';
import { WIDE } from './nest.js';
import { TAU, clamp, hash, turn } from './util.js';

export const MOST = 16384, IDLE = 0, FORAGE = 1, DIG = 2, WIDEN = 3, NURSE = 4, HAUL = 5;
export const FOOD = 1, SOIL = 2, YOUNG = 3, DEAD = 4;
// everyone is counted into squares: small ones to keep clear of each other, larger ones to see which way the others are going. The
// squares shift all the time, so that nobody ever lines up with them.
const Q = 15, W = Math.ceil(SPAN / Q) + 2, q_ = 7.5, w_ = Math.ceil(SPAN / q_) + 4;

export class Ants {
  constructor(colony) {
    this.c = colony; this.n = 0; const F = () => new Float32Array(MOST), I = () => new Int32Array(MOST); Object.assign(this, { x: F(), y: F(), a: F(), v: F(), s: F(), tx: F(), ty: F(), t: F(), lane: F(), age: F(), life: F(), size: F(), tone: F(), walk: F(), kind: new Uint8Array(MOST), job: new Uint8Array(MOST), carry: new Uint8Array(MOST), st: new Uint8Array(MOST), dir: new Int8Array(MOST), home: I(), at: I(), to: I(), id: I(), loads: I(), bites: I(), fed: I(), from: I() });
    this.way = new Array(MOST).fill(null); this.ref = new Array(MOST).fill(null); this.count = new Uint8Array(w_ * w_); this.mx = new Float32Array(W * W); this.my = new Float32Array(W * W); this.ids = 1; this.corpses = []; this.clock = 0; this.sort = 0; this.able = []; this.queen = { x: 0, y: 0, a: 0.6, tx: 0, ty: 0, t: 0 }; this.live = true; this.ox = this.oy = 0;
    colony.onBorn = (c, k) => { for (let i = 0; i < k; i++) this.add(c, true); }; colony.onDied = (c, k) => this.die(c, k); colony.onMove = (a, b, k) => this.rehome(a, b, k); colony.onCut = (o, rest) => { for (let i = 0; i < this.n; i++) if (this.way[i] === o && this.s[i] > o.len) { this.way[i] = rest; this.s[i] -= o.len; } };
    this.fill();
  }
  rnd(a = 1, b) { return b === undefined ? Math.random() * a : a + Math.random() * (b - a); }
  // everybody where they might well be: most of them at home, the rest somewhere along their way
  fill() {
    this.n = 0; this.corpses = []; this.way.fill(null); this.ref.fill(null); for (const c of this.c.rooms_()) for (let i = 0; i < c.pop; i++) this.add(c, false); this.deal(true);
    for (let i = 0; i < this.n; i++) if (this.job[i] === FORAGE) { const s = this.ref[i], f = Math.random(); if (f < 0.35) { this.put(i, s.by, 0.8); this.carry[i] = FOOD; this.st[i] = 2; this.head(i, this.c.larder(s.by).id); } else if (f < 0.55) { this.put(i, this.c.larder(s.by), 0.7); this.st[i] = 0; this.head(i, s.by.id); } else { this.put(i, this.c.larder(s.by), 0.9); this.st[i] = 3; this.t[i] = this.rnd(RATE.rest * 1.6); this.to[i] = this.at[i]; } } else if (this.job[i] === WIDEN) this.put(i, this.ref[i], 0.9); else if (this.job[i] === DIG) this.head(i, this.ref[i].a);
  }
  put(i, c, k = 0.9) { const a = this.rnd(TAU), r = this.c.nest.edge(c, a) * k * Math.sqrt(Math.random()); this.x[i] = c.x + Math.cos(a) * r; this.y[i] = c.y + Math.sin(a) * r; this.at[i] = this.to[i] = c.id; this.way[i] = null; this.a[i] = this.rnd(TAU); this.tx[i] = this.x[i]; this.ty[i] = this.y[i]; }
  add(c, young) { if (this.n >= MOST) return -1; const i = this.n++; this.kind[i] = c.kind; this.home[i] = this.from[i] = c.id; this.job[i] = IDLE; this.ref[i] = null; this.carry[i] = 0; this.st[i] = 0; this.put(i, c); this.id[i] = this.ids++; this.loads[i] = this.bites[i] = this.fed[i] = 0; this.lane[i] = 2.5 + 7 * Math.random(); this.t[i] = this.rnd(8); this.v[i] = 0; this.walk[i] = this.rnd(9); this.life[i] = RATE.life * (0.6 + 0.8 * Math.random()); this.age[i] = young ? 0 : this.life[i] * 0.8 * Math.random(); this.size[i] = young ? 0.3 : 1; this.tone[i] = young ? 1 : 0; if (!young) { const h = this.age[i]; this.loads[i] = Math.floor(h * 4 * Math.random()); this.bites[i] = Math.floor(h * 9 * Math.random() ** 3); } return i; }
  drop(i) { const j = --this.n; if (i === j) return; for (const k of ['x', 'y', 'a', 'v', 's', 'tx', 'ty', 't', 'lane', 'age', 'life', 'size', 'tone', 'walk', 'kind', 'job', 'carry', 'st', 'dir', 'home', 'at', 'to', 'id', 'loads', 'bites', 'fed', 'from']) this[k][i] = this[k][j]; this.way[i] = this.way[j]; this.ref[i] = this.ref[j]; this.way[j] = this.ref[j] = null; }
  die(c, k) { for (let q = 0; q < k; q++) { let best = -1, old = -1; for (let t = 0, i = Math.floor(Math.random() * this.n); t < 900 && this.n; t++, i = (i + 1) % this.n) if (this.home[i] === c.id) { const v = this.age[i] / this.life[i]; if (v > old) { old = v; best = i; } if (t > 120 && best >= 0) break; } if (best < 0) { best = this.home.subarray(0, this.n).indexOf(c.id); if (best < 0) best = this.n - 1; if (best < 0) return; } this.corpses.push({ x: this.x[best], y: this.y[best], a: this.a[best], kind: this.kind[best], t: 0, by: -1, at: this.way[best] ? -1 : this.at[best], id: this.id[best] }); if (this.corpses.length > 160) { const o = this.corpses.shift(); this.c.ground.put('rot', o.x, o.y, 0.01, 1.4); } this.drop(best); } }
  rehome(a, b, k) { for (let t = 0, i = Math.floor(Math.random() * Math.max(1, this.n)); t < this.n && k > 0; t++, i = (i + 1) % this.n) if (this.home[i] === a.id) { this.home[i] = b.id; k--; if (this.job[i] === IDLE) this.head(i, b.id); } }

  // ---- getting somewhere
  head(i, room) { this.to[i] = room; if (!this.way[i]) this.next(i); }
  // standing in a room: on to the next way, if this is not where it was going
  next(i) { const n = this.c.nest, at = this.at[i]; if (at === this.to[i]) return true; const h = n.hop(at, this.to[i]); if (!h || !h.way) { this.to[i] = at; return true; } const w = h.way, r = n.get(at); this.ref_ = w; const s = this.mouth(w, at), [x, y] = n.along(w, s); this.dir[i] = w.a === at ? 1 : -1; this.s[i] = s; if (!r || r.r < 16) { this.way[i] = w; return false; } this.tx[i] = x; this.ty[i] = y; this.nextWay = w; return false; }
  // how far along a way its room ends
  mouth(w, id) { const n = this.c.nest, c = n.get(id); if (!c || c.r < 16) return w.a === id ? 0 : w.len; const k = w.a === id ? 'ma' : 'mb'; if (w[k] && w[k].r === c.r && w[k].l === w.len) return w[k].s; let s = w.a === id ? 0 : w.len; const way = w.a === id ? 1 : -1; for (let q = 0; q < 60; q++) { const [x, y] = n.along(w, s); if (Math.hypot(x - c.x, y - c.y) > n.edge(c, Math.atan2(y - c.y, x - c.x)) * 0.93 || s < 0 || s > w.len) break; s += way * 6; } s = clamp(s, 0, w.len); w[k] = { r: c.r, l: w.len, s }; return s; }
  spot(i, c, k = 0.86) { const a = this.rnd(TAU), r = this.c.nest.edge(c, a) * k * Math.sqrt(Math.random()); this.tx[i] = c.x + Math.cos(a) * r; this.ty[i] = c.y + Math.sin(a) * r; }

  // ---- who does what. Everything that wants doing says how many it could use; whoever is idle and nearest goes.
  deal(now) {
    const c = this.c, n = c.nest, jobs = new Map(), add = (k, job, want, room) => { if (want > 0) jobs.set(k, { job, want, have: 0, room, ref: k }); }; for (const s of c.sites) if (s.by && s.want) add(s, FORAGE, s.want, s.by.id); for (const w of n.ways) if (w.b == null && !w.shut) add(w, DIG, w.want || 0, w.a); for (const r of c.rooms_()) { add(r, WIDEN, r.want || 0, r.id); } const nurse = new Map(); for (const r of c.rooms_()) if (r.nurses) nurse.set(r, { job: NURSE, want: r.nurses, have: 0, room: r.id, ref: r }); const m = c.midden >= 0 ? n.get(c.midden) : null;
    // the sites are worked out anew all the time, so whoever was on its way to one goes by where it was
    const same = new Map(c.sites.map(s => [s.id, s])); let free = [];
    for (let i = 0; i < this.n; i++) { const j = this.job[i]; if (j === IDLE) { if (this.age[i] > 0.12) free.push(i); continue; } let r = this.ref[i]; if (j === FORAGE) { r = this.ref[i] = (r && same.get(r.id)) || null; } const q = r && (j === NURSE ? nurse : jobs).get(r); if (j === HAUL) continue; if (q && q.have < q.want) q.have++; else if (!this.carry[i]) this.stop(i); }
    if (free.length > 900) { const k = Math.floor(Math.random() * free.length); free = free.slice(k, k + 900).concat(free.slice(0, Math.max(0, k + 900 - free.length))); }
    const open = [...jobs.values(), ...nurse.values()].filter(q => q.have < q.want); for (const q of open) { let need = Math.min(q.want - q.have, now ? 1e9 : Math.max(2, Math.ceil((q.want - q.have) * 0.25))); if (!free.length) break; const l = free.map(i => [this.way[i] ? 500 : n.far(this.at[i], q.room) + Math.random() * 90, i]).filter(p => p[0] < 2600).sort((a, b) => a[0] - b[0]); for (const [, i] of l) { if (need-- <= 0) break; this.job[i] = q.job; this.ref[i] = q.ref; this.st[i] = 0; this.head(i, q.room); free.splice(free.indexOf(i), 1); } }
    if (m) for (const o of this.corpses) { if (o.by >= 0 || o.at < 0 || o.at === m.id || o.t < 20 || !free.length) continue; let best = -1, low = 700; for (const i of free.slice(0, 60)) { if (this.way[i]) continue; const d = n.far(this.at[i], o.at); if (d < low) { low = d; best = i; } } if (best < 0) continue; o.by = this.id[best]; this.job[best] = HAUL; this.ref[best] = o; this.st[best] = 0; this.head(best, o.at); free.splice(free.indexOf(best), 1); }
  }
  stop(i) { this.job[i] = IDLE; this.ref[i] = null; this.st[i] = 0; this.carry[i] = 0; this.t[i] = this.rnd(3); this.head(i, this.home[i]); }

  // it is where it was going. What now?
  arrive(i, dt) {
    const c = this.c, n = c.nest, r = this.ref[i], here = n.get(this.at[i]); if (!here) { this.stop(i); return; } this.t[i] -= dt; switch (this.job[i]) {
      case FORAGE: { if (!r || !r.by) { this.stop(i); return; }
        if (this.st[i] === 0) { const a = Math.atan2(r.y - here.y, r.x - here.x) + this.rnd(-0.5, 0.5), e = Math.min(n.edge(here, a) * 0.97, Math.hypot(r.x - here.x, r.y - here.y) - (r.root ? r.root.r * 0.5 : 0)); this.tx[i] = here.x + Math.cos(a) * e; this.ty[i] = here.y + Math.sin(a) * e; this.st[i] = 1; this.t[i] = this.rnd(3, 7); }
        else if (this.st[i] === 1 && this.t[i] < 0) { const k = able(c.kinds[this.kind[i]].g).load; let got = true; if (this.live) { if (r.root) { got = r.root.sap >= k; if (got) r.root.sap -= k; } else got = c.pick(r, k) > k * 0.3; } if (got) { this.carry[i] = FOOD; this.st[i] = 2; this.head(i, c.larder(here).id); } else { this.t[i] = this.rnd(8, 20); this.spot(i, here); } }
        else if (this.st[i] === 2) { if (this.close(i)) { if (this.carry[i]) { if (this.live) c.inbox += able(c.kinds[this.kind[i]].g).load; this.loads[i]++; this.carry[i] = 0; } this.st[i] = 3; this.t[i] = this.rnd(RATE.rest * 0.4, RATE.rest * 1.6); } else if (!this.aimed(i, here)) this.spot(i, here, 0.6); }
        else if (this.st[i] === 3 && this.t[i] < 0) { this.st[i] = 0; this.head(i, r.by.id); } break; }
      case DIG: { if (!r || r.b != null || r.shut) { this.stop(i); return; } if (this.at[i] !== r.a) { this.head(i, r.a); return; } if (this.st[i] === 0) { const s = this.mouth(r, r.a), [x, y] = n.along(r, s); this.tx[i] = x; this.ty[i] = y; if (Math.hypot(this.x[i] - x, this.y[i] - y) < 12) { this.way[i] = r; this.s[i] = s; this.dir[i] = 1; this.st[i] = 1; this.t[i] = 0; } } else if (this.st[i] === 3) { if (this.close(i)) { this.carry[i] = 0; this.st[i] = 0; } } break; }
      case WIDEN: { if (!r || r.r >= r.to - 0.1) { this.stop(i); return; } if (this.st[i] === 0) { const a = this.rnd(TAU), e = n.edge(r, a) * 0.96; this.tx[i] = r.x + Math.cos(a) * e; this.ty[i] = r.y + Math.sin(a) * e; this.st[i] = 1; this.t[i] = 9; } else if (this.st[i] === 1 && (this.close(i) || this.t[i] < 0)) { this.st[i] = 2; this.t[i] = this.rnd(5, 9); } else if (this.st[i] === 2) { if (this.live) n.widen(r, (RATE.dig * able(c.kinds[this.kind[i]].g).dig * 1.45 * dt) / 3600); if (this.t[i] < 0) { this.bites[i] += 3; this.carry[i] = SOIL; this.st[i] = 3; this.spot(i, here, 0.7); this.t[i] = 8; } } else if (this.st[i] === 3 && (this.close(i) || this.t[i] < 0)) { this.carry[i] = 0; this.st[i] = 0; } break; }
      case NURSE: { if (!r || !(r.brood > 0.5)) { this.stop(i); return; } if (this.st[i] === 0) { this.carry[i] = FOOD; this.spot(i, here, 0.6); this.st[i] = 1; this.t[i] = 9; } else if (this.st[i] === 1 && (this.close(i) || this.t[i] < 0)) { this.carry[i] = 0; this.fed[i]++; this.st[i] = 2; this.t[i] = this.rnd(10, 50); } else if (this.st[i] === 2 && this.t[i] < 0) { this.st[i] = 3; this.head(i, c.larder(here).id); } else if (this.st[i] === 3) { this.st[i] = 0; this.carry[i] = FOOD; this.head(i, r.id); } break; }
      case HAUL: { if (!r || (this.st[i] === 0 && !this.corpses.includes(r))) { this.stop(i); return; } if (this.st[i] === 0) { this.tx[i] = r.x; this.ty[i] = r.y; if (this.close(i, 9)) { const k = this.corpses.indexOf(r); if (k >= 0) this.corpses.splice(k, 1); this.carry[i] = DEAD; this.st[i] = 1; this.head(i, c.midden); } } else if (this.close(i, 14) || this.aimedFar(i, here)) { c.ground.put('rot', this.x[i], this.y[i], 0.022, 1.6); this.carry[i] = 0; this.stop(i); } break; }
      default: if (this.at[i] !== this.home[i] && Math.random() < 0.02) this.head(i, this.home[i]);
    }
  }
  close(i, d = 10) { return Math.hypot(this.tx[i] - this.x[i], this.ty[i] - this.y[i]) < d; }
  aimed(i, c) { return Math.hypot(this.tx[i] - c.x, this.ty[i] - c.y) < c.r * 0.7; }
  aimedFar(i, c) { if (!this.aimed(i, c)) this.spot(i, c, 0.5); return false; }

  // ---- a moment goes by
  // see: whether a spot is on the screen. What nobody can see is worked out less often, in longer steps
  step(dt, hours, see, skip = 1) {
    if (this.hold) { for (const k of ['age']) for (let i = 0; i < this.n; i++) this[k][i] += hours; return; }
    const c = this.c, n = c.nest, { x, y, a, v, tx, ty, way, count, mx, my } = this; this.clock += dt; if ((this.sort -= dt) < 0) { this.sort = 0.5; this.deal(false); } this.able.length = 0; for (const k of c.kinds) this.able.push(able(k.g));
    const turn_ = (this.turns = (this.turns || 0) + 1), DT = dt, HO = hours; if (turn_ % 2 || !see) { this.ox = Math.random() * Q; this.oy = Math.random() * Q; count.fill(0); mx.fill(0); my.fill(0); for (let i = 0; i < this.n; i++) { if (way[i]) continue; const q = this.cell(x[i], y[i]); count[this.fine(x[i], y[i])]++; mx[q] += Math.cos(a[i]); my[q] += Math.sin(a[i]); } }
    for (const o of this.corpses) o.t += dt; const follow = c.accord, state = c.state(), T = this.clock;
    for (let i = 0; i < this.n; i++) {
      const every = !see ? 1 : see(x[i], y[i]) ? skip : 4; if (every > 1) { if ((i + turn_) % every) continue; dt = DT * every; hours = HO * every; } else { dt = DT; hours = HO; }
      const k = this.able[this.kind[i]] || this.able[0]; this.age[i] += hours; if (this.size[i] < 1) { this.size[i] = Math.min(1, this.size[i] + dt / 70); this.tone[i] = Math.max(0, 1 - this.size[i]) * 1.4; } const top = RATE.speed * k.speed * (this.carry[i] === DEAD ? 0.55 : this.carry[i] ? 0.86 : 1) * (this.size[i] < 1 ? 0.4 : 1); let w = way[i];
      if (w) { // along a way, keeping to its own side
        let go = this.dir[i]; if (this.job[i] === DIG && w === this.ref[i] && w.b == null && this.st[i] === 1) { const end = w.len - 7 - this.lane[i] * 2.4; if (this.s[i] >= end) { go = 0; this.s[i] = Math.min(this.s[i], w.len - 4); this.t[i] += dt; if (this.live) c.reached(n.dig(w, (RATE.dig * k.dig * 1.5 * dt) / 3600)); if (this.t[i] > 14 + this.lane[i]) { this.bites[i] += 5; this.carry[i] = SOIL; this.st[i] = 2; this.dir[i] = -1; } } } else if (this.job[i] !== DIG && w.b == null) { this.dir[i] = go = -1; }
        if (w.pts.length < 2) { way[i] = null; this.at[i] = this.to[i] = w.a; continue; }
        this.s[i] += top * go * dt; const s = clamp(this.s[i], 0, w.len), p = n.along(w, s), side = this.lane[i] * (this.dir[i] > 0 ? 1 : -1), X = p[0] - Math.sin(p[2]) * side * 0.8, Y = p[1] + Math.cos(p[2]) * side * 0.8, d = Math.hypot(X - x[i], Y - y[i]), f = Math.min(1, dt * (d > 30 ? 2 : 6)); x[i] += (X - x[i]) * f; y[i] += (Y - y[i]) * f; const face = p[2] + (this.dir[i] < 0 ? Math.PI : 0) + (go ? 0 : 0.35 * Math.sin(T * 7 + i)); a[i] += clamp(turn(face - a[i]), -7 * dt, 7 * dt); v[i] = go ? top : 0; this.walk[i] += v[i] * dt;
        const end = this.dir[i] > 0 ? w.b : w.a; if (end == null) continue; const m = this.mouth(w, end); if (this.dir[i] > 0 ? this.s[i] >= m : this.s[i] <= m) { this.at[i] = end; way[i] = null; const r = n.get(end); if (!r) { this.stop(i); continue; } tx[i] = x[i] + Math.cos(a[i]) * 14; ty[i] = y[i] + Math.sin(a[i]) * 14; if (this.job[i] === DIG && this.st[i] === 2) { this.st[i] = 3; this.to[i] = end; this.spot(i, r, 0.8); } else if (end !== this.to[i]) this.next(i); else if (this.job[i] !== IDLE && this.st[i] === 2) this.spot(i, r, 0.6); } continue;
      }
      // in a room
      const r = n.get(this.at[i]); if (!r) { this.at[i] = n.rooms[0].id; continue; } const going = this.to[i] !== this.at[i]; let want = a[i], speed = 0, busy = this.job[i] !== IDLE && !(this.job[i] === FORAGE && this.st[i] === 3) && !(this.job[i] === NURSE && this.st[i] === 2);
      if (going) { const h = n.hop(this.at[i], this.to[i]); if (!h || !h.way) { this.to[i] = this.at[i]; } else { const s = this.mouth(h.way, this.at[i]), p = n.along(h.way, s); tx[i] = p[0]; ty[i] = p[1]; if (Math.hypot(p[0] - x[i], p[1] - y[i]) < 13) { way[i] = h.way; this.s[i] = s; this.dir[i] = h.way.a === this.at[i] ? 1 : -1; continue; } want = Math.atan2(ty[i] - y[i], tx[i] - x[i]); speed = top; } }
      else this.arrive(i, dt); if (way[i]) continue; if (!going && busy) { const d = Math.hypot(tx[i] - x[i], ty[i] - y[i]); if (d > 7) { want = Math.atan2(ty[i] - y[i], tx[i] - x[i]); speed = top * Math.min(1, d / 16); } }
      const q = this.cell(x[i], y[i]), f0 = this.fine(x[i], y[i]), a1 = count[f0 - w_ - 1], a2 = count[f0 - w_ + 1], a3 = count[f0 + w_ - 1], a4 = count[f0 + w_ + 1], L = (a1 + a3 - a2 - a4) * 0.6 + count[f0 - 1] - count[f0 + 1], U = (a1 + a2 - a3 - a4) * 0.6 + count[f0 - w_] - count[f0 + w_], here = count[f0];
      if (!speed) { // nothing to do: make a little room, and turn with the others
        const px = L, py = U, push = Math.hypot(px, py), ax = mx[q] + mx[q - 1] + mx[q + 1] + mx[q - W] + mx[q + W], ay = my[q] + my[q - 1] + my[q + 1] + my[q - W] + my[q + W]; const dx = x[i] - r.x, dy = y[i] - r.y, d = Math.hypot(dx, dy), e = n.edge(r, Math.atan2(dy, dx));
        if (state === 'dust') { this.st[i] === 0 && (this.t[i] -= 0); if (Math.random() < dt * 0.35) v[i] = v[i] > 0 ? 0 : top * this.rnd(0.25, 0.6); want = a[i] + (Math.random() - 0.5) * 2.2 * Math.sqrt(dt) * 3; speed = v[i]; if (push > 1.3 || here > 2) { want = Math.atan2(py, px) + this.rnd(-0.5, 0.5); speed = top * 0.45; } }
        else { const swirl = (hash(r.s, 5) < 0.5 ? 1 : -1) * 0.5, round = Math.atan2(dy, dx) + swirl * Math.PI, f = clamp(follow * 1.3, 0.2, 0.95); let cx = Math.cos(a[i]) * (1.2 - f) + (ax / (Math.hypot(ax, ay) || 1)) * f * 1.6 + Math.cos(round) * 0.5 * f + px * 0.55 - (dx / e) * (d / e) ** 2 * 0.7, cy = Math.sin(a[i]) * (1.2 - f) + (ay / (Math.hypot(ax, ay) || 1)) * f * 1.6 + Math.sin(round) * 0.5 * f + py * 0.55 - (dy / e) * (d / e) ** 2 * 0.7; want = Math.atan2(cy, cx) + (Math.random() - 0.5) * (1.3 - f) * 0.9; const beat = state === 'water' ? 1 : 0.35 + 1.1 * Math.max(0, Math.sin(d * 0.045 - T * 1.15 + r.s)); speed = top * (state === 'thought' ? 0.12 : 0.34 * beat); }
        if (d > e * 0.9) { const inn = Math.atan2(-dy, -dx), k2 = clamp((d / e - 0.9) * 7, 0, 1); want = a[i] + turn(inn - a[i]) * k2 + turn(want - a[i]) * (1 - k2); if (d > e) speed = Math.max(speed, top * 0.5); }
      } else if (here > 1) { want += clamp((L * -Math.sin(a[i]) + U * Math.cos(a[i])) * 0.12, -0.5, 0.5); }
      a[i] += clamp(turn(want - a[i]), -5.5 * dt, 5.5 * dt); v[i] += (speed - v[i]) * Math.min(1, dt * 6); x[i] += Math.cos(a[i]) * v[i] * dt; y[i] += Math.sin(a[i]) * v[i] * dt; this.walk[i] += v[i] * dt;
    }
    dt = DT; const u = this.queen; u.t -= dt; if (u.t < 0) { u.t = this.rnd(5, 16); const e = this.rnd(TAU), f = this.rnd(4, 16); u.tx = Math.cos(e) * f; u.ty = Math.sin(e) * f; } const d = Math.hypot(u.tx - u.x, u.ty - u.y); if (d > 1.5) { u.a += clamp(turn(Math.atan2(u.ty - u.y, u.tx - u.x) - u.a), -0.22 * dt, 0.22 * dt); u.x += Math.cos(u.a) * 3.4 * dt; u.y += Math.sin(u.a) * 3.4 * dt; u.w = (u.w || 0) + 3.4 * dt; }
  }
  fine(x, y) { return clamp(Math.floor((y + HALF + this.oy) / q_), 2, w_ - 3) * w_ + clamp(Math.floor((x + HALF + this.ox) / q_), 2, w_ - 3); }
  cell(x, y) { return clamp(Math.floor((y + HALF + this.oy) / Q), 1, W - 2) * W + clamp(Math.floor((x + HALF + this.ox) / Q), 1, W - 2); }
  // what one of them is up to, in words
  doing(i) { const c = this.c, r = this.ref[i], to = this.c.nest.get(this.to[i]), near = this.way[i] ? 'On its way' : ''; switch (this.job[i]) { case FORAGE: return this.st[i] === 3 ? 'Resting between two trips' : this.carry[i] ? 'Carrying food home' : r && r.root ? 'Going to a root for sap' : 'Going to fetch food'; case DIG: return this.carry[i] ? 'Bringing out soil' : 'Digging a tunnel'; case WIDEN: return 'Making a room larger'; case NURSE: return 'Feeding the young'; case HAUL: return this.carry[i] ? 'Carrying the dead away' : 'Fetching one of the dead'; default: return near ? 'Moving to another room' : this.size[i] < 1 ? 'Only just hatched' : { dust: 'Standing about', water: 'Going along with the others', wave: 'Waiting for the next wave', thought: 'Being part of something' }[c.state()]; } }
  at_(X, Y, r) { let best = -1, low = r; for (let i = 0; i < this.n; i++) { const d = Math.hypot(this.x[i] - X, this.y[i] - Y); if (d < low) { low = d; best = i; } } return best; }
}
