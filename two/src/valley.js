// Outside. Once a nest acts as one thing it is one: it has a body, and what was dug in it is the pattern on its back. This is
// the next size up, and the same few rules run here. The ground is the same kind of ground. Nests walk about on it, eat what
// suits them, grow, shrink and die; they get to know each other, for better or worse; and where they live is what they become.
// Nothing here knows how any of it is drawn (see.js).
import { Ground, GIFTS, HALF, N, CELL } from './ground.js';
import { PARTS, suits, able, called, apart } from './life.js';
import { Dice, TAU, clamp, hash, turn } from './util.js';

export const SCALE = 34, FAT = 0.62; // how many times as large everything out here is; how much rounder a nest is than an insect
// the body a nest has, and where in it the nest lies: how far behind the middle, and how wide that part is, where a body is 1 long
export const shape = g => ({ ...g, belly: g.belly * 0.35 });
export const inside = g => { const b = g.belly * 0.35, B = b + FAT * 1.1; return { off: 0.16 + clamp(0.19 + 0.035 * B + 0.03 * Math.max(0, -b) + FAT * 0.06, 0.16, 0.33) * 0.72, ry: clamp(0.112 + 0.1 * B, 0.05, 0.3) }; };
export const STD = g => (HALF * 1.04) / inside(g).ry; // how long such a body is, in the units of the ground inside it
export const len = n => (STD(n.g) * n.k) / SCALE; // and in the units of the ground it walks on
export const big = pop => clamp((Math.max(1, pop) / 4500) ** 0.33, 0.5, 1.25);
export const EAT = 60, FULL = 16, MANY_ = 14, FEW = 8; // loads an hour a middling nest lives on; hours until it is hungry; how many nests the valley ever holds, and how few it is happy with
const sum = (l, f) => l.reduce((s, v) => s + f(v), 0), zero = () => Object.fromEntries(PARTS.map(p => [p, 0]));
// what each kind of food is worth to a body
const worth = (g, k) => ({ sap: 1, sweet: 1 + 0.4 * Math.max(0, g.belly), cap: 0.6 + 0.9 * Math.max(0, g.pale), moss: 0.5 + 1.1 * Math.max(0, g.leaf), rot: 0.15 + 1.1 * Math.max(0, g.pale) + 0.5 * Math.max(0, g.jaw) })[k];
const LOADS = { sweet: 90, cap: 34, moss: 22, rot: 40 };
export const GIFTS_OUT = { sweet: 'Fruit, enough for several nests. They will meet over it.', wet: 'Rain. It runs to the low ground and makes a lake.', dead: 'Something huge and dead, for those who can stomach it. Then comes the fungus.', warm: 'The ground warms here, and whoever rests on it takes some of it inside.', light: 'The clouds part here for a few days, and things grow.', metal: 'Something falls out of the sky.' };

export class Valley {
  // house: who looks after the nests you can go into. house(n) gives the colony inside, if it is one of yours
  constructor(seed, saved, house = () => null) {
    this.house = house; this.prints = []; this.fresh = []; if (saved) { Object.assign(this, { seed: saved.seed, hours: saved.hours, ids: saved.ids, nests: saved.nests, husks: saved.husks || [], log: saved.log, next: saved.next, told: saved.told || {} }); this.dice = new Dice(1); this.dice.s = saved.dice; this.ground = Ground.load(saved.ground); for (const n of this.nests) { n.v = 0; n.walk = 0; n.do = null; } this.look(); return; }
    const d = (this.dice = new Dice(seed * 31 + 7)), G = (this.ground = new Ground(seed * 31 + 7)); this.seed = seed; this.hours = 0; this.ids = 1; this.nests = []; this.husks = []; this.log = []; this.next = 3; this.told = {}; G.thin = 0.14; G.keep = 9; for (const r of G.roots) r.sap = r.rate * 0.6; for (let i = 0; i < 3; i++) { const [x, y] = this.any(500, 1500); G.put('light', x, y, 1.4, 5); G.put('wet', x, y, 0.5, 5); G.put('moss', x, y, 0.6, 3); } G.step(3);
    for (let i = 0; i < 400 && this.nests.length < 8; i++) { const [x, y] = this.any(430, 1450); if (this.nests.every(o => Math.hypot(o.x - x, o.y - y) > 480)) this.stranger(x, y); } this.look();
  }
  any(min, max) { const d = this.dice, a = d.in(0, TAU), r = Math.sqrt(d.in(min * min, max * max)); return [Math.cos(a) * r, Math.sin(a) * r]; }
  say(k, t, n) { this.log.push({ h: this.hours, k, t, n: n ? n.id : 0 }); if (this.log.length > 80) this.log.shift(); }
  get(id) { return this.nests.find(n => n.id === id); }
  add(o) { const d = this.dice, n = { id: this.ids++, seed: d.int(1e6), x: 0, y: 0, a: d.in(0, TAU), v: 0, walk: 0, k: 1, full: d.in(0.4, 0.9), age: 0, up: true, ties: {}, met: {}, ate: {}, ...o }; n.was = { ...n.g }; if (!n.home) n.n = n.n || called(n.g, null, this.nests.map(o => o.n)); n.k = big(n.pop); this.nests.push(n); return n; }
  stranger(x, y, pop) { const d = this.dice, a = this.ground.air(x, y), g = zero(), to = suits(a, this.ground.at('hard', x, y), 0, 0.3); for (const p of PARTS) g[p] = clamp(to[p] * 0.6 + d.in(-0.3, 0.3), -1, 1); for (let i = 0; i < 2; i++) { const p = PARTS[1 + d.int(PARTS.length - 1)]; g[p] = d.in(0.35, 0.95); } return this.add({ x, y, g, pop: pop || Math.round(d.in(1800, 6500)), age: d.in(0, 200) }); }
  name(n) { return n.home ? (n.home === 1 ? 'Your nest' : n.n) : `The ${n.n.toLowerCase()} nest`; }
  low(n) { return this.name(n).replace(/^[TY]/, c => c.toLowerCase()); }
  tie(n, o) { return n.ties[o.id] || 0; }
  // some simply do not get on, and nobody knows why. And the friends of friends are friends, and their enemies are not
  taste(n, o) { let v = 0; for (const q of this.nests) if (q !== n && q !== o) v += this.tie(n, q) * this.tie(o, q); return hash(((n.seed + o.seed) % 9973) + 1, 3) * 1.3 - 0.9 + clamp(v * 0.5, -0.7, 0.6); }
  bond(n, o, v) { n.ties[o.id] = clamp(this.tie(n, o) + v, -1, 1); o.ties[n.id] = clamp(this.tie(o, n) + v, -1, 1); }

  // what there is to eat out here, and where
  look() { const { sweet, cap, moss, rot } = this.ground, g = this.ground, B = 5, l = []; for (let b = 0; b < N; b += B) for (let a = 0; a < N; a += B) { let s = 0, c = 0, m = 0, r = 0, sx = 0, sy = 0; for (let y = b; y < b + B; y++) for (let x = a, i = y * N + a; x < a + B; x++, i++) { const v = sweet[i] * 90 + cap[i] * 34 + moss[i] * 22 + rot[i] * 40; if (v < 0.5) continue; s += sweet[i]; c += cap[i]; m += moss[i]; r += rot[i]; sx += v * x; sy += v * y; } const f = { sweet: s * 90, cap: c * 34, moss: m * 22, rot: r * 40 }, all = f.sweet + f.cap + f.moss + f.rot; if (all > 50) l.push({ x: (sx / all + 0.5) * CELL - HALF, y: (sy / all + 0.5) * CELL - HALF, f, all }); } l.sort((a, b) => b.all - a.all); this.spots = l.slice(0, 40).filter(s => Math.hypot(s.x, s.y) < HALF - 130); for (const r of g.roots) if (Math.hypot(r.x, r.y) < HALF - 100) this.spots.push({ x: r.x, y: r.y, root: r }); }
  has(s, g) { if (s.root) return s.root.sap; let v = 0; for (const k in s.f) v += s.f[k] * worth(g, k) * (k === 'rot' && worth(g, k) < 0.3 ? 0 : 1); return v; }
  need(n) { return EAT * (n.pop / 4500) * able(n.g).eats; }
  hold(n) { return FULL * (1 + 0.5 * Math.max(0, n.g.belly)); }

  // ---- what to do next. Hunger, company, a place that suits it, or nothing much
  decide(n) {
    const d = this.dice, L = len(n), H = 1 - n.full, nose = 1000 + 900 * Math.max(0, n.g.feel), here = this.nests.filter(o => o !== n && o.up && !o.on), dread = (x, y) => sum(here, o => { const t = this.tie(n, o); return t < -0.15 && o.pop * (1 + o.g.jaw) > n.pop * 0.7 && Math.hypot(o.x - x, o.y - y) < 420 ? 0.5 : 0; }); let best = { v: 0.16 + 0.1 * d.get(), do: { w: 'rest', x: n.x, y: n.y, t: d.in(0.15, 0.7) } }; const offer = (v, o) => { if (v > best.v) best = { v, do: o }; };
    if (H > 0.25) for (const s of this.spots) { const q = Math.hypot(s.x - n.x, s.y - n.y); if (q > nose) continue; const got = this.has(s, n.g) / (this.need(n) * 5); if (got < 0.08) continue; offer(H * 1.5 * Math.min(1, 0.35 + got) * (800 / (q + 800)) * (0.85 + 0.3 * d.get()) - dread(s.x, s.y), { w: 'eat', x: s.x, y: s.y, near: L * 0.34, t: 1.5, s }); }
    // somebody it is fond of
    for (const o of here) { const t = this.tie(n, o), q = Math.hypot(o.x - n.x, o.y - n.y); if (t > 0.25 && q > L * 1.5) offer(0.5 * t * (0.6 + 0.6 * d.get()) * (1 - H * 0.6), { w: 'join', x: o.x, y: o.y, near: (L + len(o)) * 0.62, t: d.in(0.3, 1), o: o.id }); if (n.g.jaw > 0.3 && H > 0.45 && t < 0.25 && o.pop < n.pop * 1.15 && q < nose && this.hours - (n.bit || -99) > 40 && this.hours - (o.hurt || -99) > 30) offer(H * 0.75 * n.g.jaw * (1 - 0.6 * Math.max(0, o.g.shell)) * (700 / (q + 700)) * (0.7 + 0.6 * d.get()), { w: 'hunt', x: o.x, y: o.y, near: (L + len(o)) * 0.5, t: 0.05, o: o.id }); }
    // somewhere that suits the body it has
    if (best.do.w === 'rest' && d.get() < 0.5) { let top = -1, at = null; for (let i = 0; i < 14; i++) { const a = d.in(0, TAU), q = d.in(L, nose * 0.8), x = n.x + Math.cos(a) * q, y = n.y + Math.sin(a) * q; if (Math.hypot(x, y) > HALF - 200) continue; const A = this.ground.air(x, y), v = A.wet * (n.g.paddle > 0 ? n.g.paddle * 1.5 : -0.7) + A.warm * (0.25 + n.g.leg * 0.5) + A.light * (0.15 + 0.9 * Math.max(0, n.g.leaf)) + A.dead * n.g.pale * 0.5 + 0.35 * d.get() - dread(x, y); if (v > top) { top = v; at = [x, y]; } } if (at) return { w: 'go', x: at[0], y: at[1], near: 20, t: d.in(0.2, 1) }; }
    return best.do;
  }
  speed(n) { const w = this.ground.at('wet', n.x, n.y); return len(n) * 0.055 * able(n.g).speed * (w > 0.4 ? (n.g.paddle > 0.2 ? 1.15 : 0.5) : 1) * (n.riders ? 0.85 : 1); } // in a second

  // ---- h hours go by. live: somebody is looking, and h is a fraction of a second
  step(h, live) {
    this.hours += h; this.owed = (this.owed || 0) + h; if (this.owed > (live ? 0.015 : 0.09)) { this.ground.step(this.owed); this.owed = 0; } for (const e of this.ground.news.splice(0)) if (e.k === 'root') this.once('tree', 'grow', 'A tree has come up where the moss was');
    for (const n of this.nests) if (n.up && !n.on) this.act(n, h, live); this.room(live ? Math.min(1, h * 3600 * 0.5) : 1); for (const n of this.nests) if (n.on) this.ride(n, h);
    this.meetings = (this.meetings || 0) - h; if (this.meetings <= 0) { this.meetings = live ? 0.0005 : 0.09; this.contact(); } this.slow = (this.slow || 0) + h; if (this.slow >= (live ? 0.25 : 0.5)) { this.live_(this.slow); this.slow = 0; this.look(); this.weather(); }
    if (live) { for (const p of this.prints) p[3] += h * 3600; while (this.prints.length && (this.prints[0][3] > 120 || this.prints.length > 900)) this.prints.shift(); }
  }
  once(id, k, t, n) { if (!this.told[id]) { this.told[id] = 1; this.say(k, t, n); } }
  act(n, h, live) {
    let left = h; n.full = Math.max(0, n.full - h / this.hold(n) + h * 0.05 * Math.max(0, n.g.leaf) * Math.min(1, this.ground.at('light', n.x, n.y))); if (n.still) { n.v *= Math.exp(-h * 3600 * 2); return; }
    for (let i = 0; i < 8 && left > 1e-9; i++) {
      const D = n.do || (n.do = this.decide(n)), o = D.o ? this.get(D.o) : null; if (D.o && (!o || (o.on && o.on !== n.id))) { n.do = null; continue; } if (o && (D.w === 'hunt' || D.w === 'join')) { D.x = o.x; D.y = o.y; D.late = (D.late || 0) + left; if (D.late > 1.5) { n.do = null; continue; } }
      const dx = D.x - n.x, dy = D.y - n.y, far = Math.hypot(dx, dy), reach = D.near || 24;
      if (far > reach + 1 && D.w !== 'greet' && D.w !== 'fight') {
        const v = this.speed(n) * (D.w === 'hunt' || D.w === 'flee' ? 1.5 : 1); D.going = true; if (live) { const s = Math.min(1.2, left * 3600); this.walk(n, dx, dy, far - reach, v, s); left -= s / 3600; i -= 0.9; } else { const t = (far - reach + 0.5) / (v * 3600), use = Math.min(t, left), k = (v * 3600 * use) / far; n.x += dx * k; n.y += dy * k; n.a = Math.atan2(dy, dx); left -= Math.max(use, 1e-5); }
      } else { D.going = false; if (live) { n.v += (0 - n.v) * Math.min(1, left * 3600 * 1.5); if (o || D.s) n.a += clamp(turn(Math.atan2(dy, dx) - n.a), -0.1 * left * 3600, 0.1 * left * 3600); } const t = Math.min(left, D.t); this.work(n, D, o, t); D.t -= t; left -= t; if (D.t <= 1e-9) { if (n.do === D) n.do = null; if (D.end) this.end(n, D, o); } }
    }
    const R = Math.hypot(n.x, n.y); if (R > HALF - 90) { n.x *= (HALF - 90) / R; n.y *= (HALF - 90) / R; }
  }
  // nobody stands on anybody
  room(k) { const l = this.nests; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.on || b.on || a.still || b.still) continue; const dx = b.x - a.x, dy = b.y - a.y, r = Math.hypot(dx, dy) || 1, near = (len(a) * (a.up ? 1 : 0.9) + len(b) * (b.up ? 1 : 0.9)) * 0.44; if (r >= near) continue; const q = ((near - r) / r) * k * 0.5, A = a.up ? (b.up ? 1 : 2) : 0, B = b.up ? (a.up ? 1 : 2) : 0; a.x -= dx * q * A; a.y -= dy * q * A; b.x += dx * q * B; b.y += dy * q * B; } }
  // one foot after the other, round whoever is in the way
  walk(n, dx, dy, far, v, s) {
    const L = len(n); let want = Math.atan2(dy, dx); for (const q of this.nests) { if (q === n || q.on || !q.up || (n.do.o === q.id)) continue; const x = q.x - n.x, y = q.y - n.y, r = Math.hypot(x, y), near = (L + len(q)) * 0.55; if (r < near * 0.75 && r > 1) { const k = ((near * 0.75 - r) / r) * 0.4 * s; n.x -= x * k; n.y -= y * k; } if (r < near) { const way = Math.atan2(y, x); if (Math.abs(turn(way - n.a)) < 1.3) want = way + Math.PI * 0.6 * (turn(n.a - way) >= 0 ? 1 : -1); } }
    const off = turn(want - n.a); n.a += clamp(off, -0.3 * s, 0.3 * s); n.v += (v * clamp(far / (L * 0.3), 0.25, 1) * (Math.abs(off) > 1 ? 0.35 : 1) - n.v) * Math.min(1, s * 1.2); n.x += Math.cos(n.a) * n.v * s; n.y += Math.sin(n.a) * n.v * s; n.walk += n.v * s; if (n.walk - (n.last || 0) > L * 0.16) { n.last = n.walk; n.foot = !n.foot; const f = n.foot ? 1 : -1; for (const k of [0.3, 0.05, -0.2]) this.prints.push([n.x + Math.cos(n.a) * L * k - Math.sin(n.a) * L * 0.3 * f, n.y + Math.sin(n.a) * L * k + Math.cos(n.a) * L * 0.3 * f, L * 0.035, 0]); }
  }
  work(n, D, o, t) {
    if (D.w !== 'eat') return; const s = D.s, g = this.ground, c = this.house(n), rate = this.need(n) * 3.4, want = Math.min(rate * t, (1 - n.full) * this.hold(n) * this.need(n)); let got = 0; const ate = (k, q) => { if (q <= 0) return; got += q * worth(n.g, k); n.ate[k] = (n.ate[k] || 0) + q; if (c) c.swallow_ = Object.assign(c.swallow_ || {}, { [k]: ((c.swallow_ || {})[k] || 0) + q * 9 }); }; if (s.root) { const q = Math.min(s.root.sap, want); s.root.sap -= q; ate('sap', q); } else for (const k of Object.keys(s.f).sort((a, b) => worth(n.g, b) - worth(n.g, a))) { if (got >= want * 0.98) break; const w = worth(n.g, k); if (k === 'rot' && w < 0.3) continue; const q = g.take(k, s.x, s.y, (want - got) / w / LOADS[k], 3.6) * LOADS[k]; s.f[k] = Math.max(0, s.f[k] - q); ate(k, q); }
    n.full = Math.min(1, n.full + got / (this.need(n) * this.hold(n))); if (got < want * 0.3 || n.full > 0.97) D.t = 0;
  }

  // ---- two of them in one place
  contact() {
    const l = this.nests.filter(n => n.up && !n.on && !n.still); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const n = l[i], o = l[j], q = Math.hypot(n.x - o.x, n.y - o.y), busy = D => D && (D.w === 'greet' || D.w === 'fight' || D.w === 'flee'); if (q > (len(n) + len(o)) * 0.66 || busy(n.do) || busy(o.do) || (n.met[o.id] || -9) > this.hours - (this.tie(n, o) > 0.4 ? 9 : 5)) continue; n.met[o.id] = o.met[n.id] = this.hours; this.meet(n, o); }
  }
  meet(n, o) {
    const d = this.dice, hunts = (a, b) => (a.do && a.do.w === 'hunt' && a.do.o === b.id ? 0.55 : 0), want = (a, b) => 0.55 * Math.max(0, a.g.jaw) * (1 - a.full) + hunts(a, b); const like = this.tie(n, o) * 0.8 + this.taste(n, o) + 0.25 * (n.g.feel + o.g.feel) + 0.1 * (0.9 - apart(n.g, o.g)) + (n.kin && n.kin === o.kin ? 0.6 : 0) - want(n, o) - want(o, n) + d.in(-0.2, 0.25), D = (w, a, b) => ({ w, x: a.x, y: a.y, t: w === 'fight' ? 0.03 : 0.05, o: b.id });
    // old enemies know who is the stronger, and the other one goes
    const weak = n.pop * (1 + n.g.jaw) < o.pop * (1 + o.g.jaw) ? n : o, strong = weak === n ? o : n; if (like <= 0.02 && (this.hours - (weak.hurt || -99) < 30 || (this.tie(n, o) < -0.15 && d.get() < 0.8))) { this.flee(weak, strong); return; }
    if (like > 0.02) { n.do = { ...D('greet', o, n), o: o.id, end: true }; o.do = { ...D('greet', n, o), o: n.id }; } else if (like < -0.42) { n.do = { ...D('fight', o, n), o: o.id, end: true }; o.do = { ...D('fight', n, o), o: n.id }; } else this.bond(n, o, -0.03);
  }
  end(n, D, o) {
    if (!o) return; const d = this.dice, mine = n.home || o.home, me = n.home ? n : o, you = me === n ? o : n; if (D.w === 'greet') {
      const was = this.tie(n, o); this.bond(n, o, 0.07 + 0.05 * Math.max(0, n.g.feel + o.g.feel)); const now = this.tie(n, o); if (was < 0.45 && now >= 0.45) { for (const [a, b] of [[n, o], [o, n]]) { const c = this.house(a); if (c && !b.home) c.welcome(b.n, b.g); } if (mine && !(n.home && o.home)) this.say('friend', `${this.name(you)} and ${this.low(me)} have begun to keep together, and some of each have moved in with the other`, you); else if (!mine) this.say('friend', `${this.name(n)} and ${this.low(o)} have begun to keep together`, n); }
      else if (mine && was === 0) this.say('greet', `${this.name(me)} has met ${this.low(you)}. They felt each other over, and left it at that`, you);
      const [s, b] = n.pop < o.pop ? [n, o] : [o, n]; if (!s.home && !b.riders && s.pop < b.pop * 0.42 && (s.rode || -99) < this.hours - 60 && s.full < 0.75 && d.get() < 0.6) { s.on = b.id; s.since = this.hours; s.stay = d.in(20, 34); s.took = 0; b.riders = s.id; s.do = null; if (b.home) this.say('ride', `${this.name(s)} has climbed on your back. It eats some of what you eat`.replace('your back', b.home === 1 ? 'your back' : `the back of ${this.low(b)}`), s); }
      if (o.do && o.do.w === 'greet') o.do = null; return; }
    // teeth
    const might = a => a.pop * (1 + 0.8 * a.g.jaw + 0.35 * a.g.size + 0.3 * a.g.shell) * (0.8 + 0.4 * d.get()), A = might(n), B = might(o), [w, l, r] = A > B ? [n, o, A / B] : [o, n, B / A]; const cost = (a, k) => { const part = clamp((0.035 + 0.03 * d.get()) * k * (1 - 0.6 * Math.max(0, a.g.shell)), 0.01, 0.26), c = this.house(a); if (c) { c.wound(turn(Math.atan2((a === n ? o : n).y - a.y, (a === n ? o : n).x - a.x) - a.a), part); a.pop = c.pop; } else a.pop = Math.round(a.pop * (1 - part)); return part; }; const lost = cost(l, Math.min(2.4, 1 + 0.6 * r * (1 + Math.max(0, w.g.jaw)))); cost(w, 0.45); w.full = Math.min(1, w.full + lost * 2.4 * (l.pop / w.pop) + 0.05); this.bond(n, o, -0.45); if (mine) { const lst = l === me; this.say('fight', lst ? `${this.name(you)} has bitten ${this.low(me)}, which got away` : `${this.name(me)} was set upon by ${this.low(you)}, and drove it off`, you); }
    l.hurt = w.bit = this.hours; this.flee(l, w); if (w.do && w.do.w === 'fight') w.do = { w: 'rest', x: w.x, y: w.y, t: 0.3 };
  }
  flee(l, w) { const d = this.dice, a = Math.atan2(l.y - w.y, l.x - w.x) + d.in(-0.5, 0.5), q = d.in(700, 1200); let x = l.x + Math.cos(a) * q, y = l.y + Math.sin(a) * q; const R = Math.hypot(x, y); if (R > HALF - 220) { x *= (HALF - 300) / R; y *= (HALF - 300) / R; } l.do = { w: 'flee', x, y, near: 40, t: 0.3 }; }
  // on somebody's back
  ride(n, h) { const b = this.get(n.on); if (!b || !b.up) return this.off(n); const L = len(b); n.x = b.x - Math.cos(b.a) * L * 0.02; n.y = b.y - Math.sin(b.a) * L * 0.02; n.turn = (n.turn || 0) + h * 3600 * 0.004; n.a = b.a + 0.9 + 0.5 * Math.sin(n.turn); const q = (h / this.hold(b)) * 0.55; if (b.full > q) { b.full -= q; n.took += q * this.need(b) * this.hold(b); n.full = Math.min(1, n.full + (q * this.need(b) * this.hold(b)) / (this.need(n) * this.hold(n))); } if (this.hours - n.since > n.stay || b.full < 0.06) this.off(n, true); }
  // it gets down by itself, and leaves more than it ate; or it is shaken off, and leaves less
  off(n, good) { const b = this.get(n.on); n.on = null; n.rode = this.hours; if (!b) return; b.riders = null; n.y += len(b) * 0.4; n.do = { w: 'flee', x: clamp(n.x + this.dice.in(-500, 500), -1300, 1300), y: clamp(n.y + this.dice.in(-500, 500), -1300, 1300), near: 40, t: 0.2 }; const loads = n.took * (good ? 2.6 : 0.4); this.ground.put('sweet', b.x + Math.cos(b.a) * len(b) * 0.7, b.y + Math.sin(b.a) * len(b) * 0.7, clamp(loads / 700, 0, 3), 2.3); this.bond(n, b, good ? 0.3 : -0.35); n.took = 0; if (b.home) this.say('off', good ? `${this.name(n)} has climbed down again, and left more than it ever ate` : `${this.name(n)} was shaken off`, n); this.look(); }

  // ---- slower things: growing, shrinking, changing, splitting, dying
  live_(h) {
    const d = this.dice, g = this.ground; for (const n of this.nests.slice()) { n.age += h; const c = this.house(n);
      if (c) { n.pop = Math.round(c.pop); if (!n.up) continue; const w = c.whole(); for (const p of PARTS) n.g[p] += (w[p] - n.g[p]) * Math.min(1, h * 0.25); for (const k in c.swallow_ || {}) c.swallow(k, c.swallow_[k]); c.swallow_ = null; c.weather(g.air(n.x, n.y), h); }
      else { n.pop += n.pop * h * (0.011 * (n.full - 0.35) * (1 - n.pop / 9500) - (n.full < 0.03 ? 0.02 : 0)); const a = g.air(n.x, n.y); for (const k in n.ate) n.ate[k] *= Math.exp(-h / 30); const all = 1 + sum(Object.values(n.ate), v => v); a.sweet = Math.min(1, a.sweet * 0.4 + ((n.ate.sweet || 0) / all) * 0.8); a.dead = Math.min(1, a.dead + (((n.ate.cap || 0) + (n.ate.rot || 0)) / all) * 0.7); a.light = Math.min(1, a.light + ((n.ate.moss || 0) / all) * 0.5); const to = suits(a, g.at('hard', n.x, n.y), 0, 0.3); for (const p of PARTS) n.g[p] += (clamp(to[p], -1, 1) - n.g[p]) * h * 0.005; }
      n.k += (big(n.pop) - n.k) * Math.min(1, h * 0.3); for (const id in n.ties) { n.ties[id] *= Math.exp(-h / 260); if (!this.get(+id)) delete n.ties[id]; } for (const id in n.met) if (!this.get(+id)) delete n.met[id];
      if (c || n.on) continue; if (n.pop < 420) { this.die(n); continue; } if (n.pop > 6800 && n.full > 0.5 && this.nests.length < MANY_ && d.get() < h * 0.05) this.split(n); }
    if (this.nests.length < FEW && d.get() < h * 0.06) { const a = d.in(0, TAU), n = this.stranger(Math.cos(a) * (HALF - 160), Math.sin(a) * (HALF - 160), Math.round(d.in(1400, 3600))); n.a = a + Math.PI; n.age = 0; this.say('come', `Somebody has come over the hills: ${this.low(n)}`, n); } for (const q of this.husks) q.t += h; this.husks = this.husks.filter(q => q.t < 110);
  }
  die(n) { const r = this.nests.find(o => o.on === n.id); if (r) this.off(r); this.husks.push({ x: n.x, y: n.y, a: n.a, g: n.g, k: n.k, id: n.id, seed: n.seed, mark: n.mark, t: 0 }); this.ground.put('rot', n.x, n.y, 2.2, 3); this.nests.splice(this.nests.indexOf(n), 1); this.say('die', `${this.name(n)} has died. What is left of it will feed somebody`, null); }
  split(n) { const d = this.dice, a = d.in(0, TAU), L = len(n), k = Math.round(n.pop * 0.36), g = { ...n.g }; n.pop -= k; for (const p of PARTS) g[p] = clamp(g[p] + d.in(-0.22, 0.22), -1, 1); const kin = n.kin || (n.kin = n.id), o = this.add({ x: n.x + Math.cos(a) * L, y: n.y + Math.sin(a) * L, g, pop: k, kin, of: n.id }); this.bond(n, o, 0.5); this.say('split', `${this.name(n)} has split in two`, o); return o; }
  // now and then something happens by itself
  weather() {
    if (this.hours < this.next) return; const d = this.dice, g = this.ground; this.next = this.hours + d.in(5, 13); const [x, y] = this.any(200, 1450), q = d.get(), wet = sum([...Array(40)], () => g.wet[d.int(N * N)]) / 40; if (q < 0.34 && wet < 0.3) { g.put('wet', x, y, 1.5, 6); this.say('rain', 'It has rained'); } else if (q < 0.62) { const r = g.roots[d.int(g.roots.length)]; if (Math.hypot(r.x, r.y) < HALF - 150) { g.put('sweet', r.x + d.in(-60, 60), r.y + d.in(-60, 60), d.in(0.8, 1.8), 2.6); this.say('fruit', 'A tree has dropped its fruit'); } } else if (q < 0.82) { g.put('light', x, y, 1.3, 5); g.put('wet', x, y, 0.25, 5); } else if (q < 0.93) { g.put('warm', x, y, 1.6, 5); } else { g.put('metal', x, y, 1.3, 2.2); this.say('star', 'Something has fallen out of the sky'); }
  }
  give(what, x, y) { for (const [k, amount, r] of GIFTS[what].put) this.ground.put(k, x, y, amount * (k === 'wet' ? 1 : 1.15), r * (k === 'wet' || k === 'light' ? 1.5 : 1.25)); this.look(); }
  // who keeps with whom: the largest lot of them that hang together, by way of each other
  herd() { const l = this.nests.filter(n => n.up); let best = []; const seen = new Set(); for (const n of l) { if (seen.has(n.id)) continue; const q = [n]; seen.add(n.id); for (let i = 0; i < q.length; i++) for (const o of l) if (!seen.has(o.id) && this.tie(q[i], o) > 0.4) { seen.add(o.id); q.push(o); } if (q.length > best.length) best = q; } return best; }
  who(x, y, within = 0.55) { let best = null, low = within; for (const n of this.nests) { const r = Math.hypot(n.x - x, n.y - y) / len(n) - (n.on ? 0.15 : 0); if (r < low) { low = r; best = n; } } return best; }
  save() { const R = v => Math.round(v * 1000) / 1000; return { seed: this.seed, hours: this.hours, ids: this.ids, dice: this.dice.s, next: this.next, log: this.log, told: this.told, husks: this.husks, ground: this.ground.save(), nests: this.nests.map(n => { const o = { ...n, x: Math.round(n.x), y: Math.round(n.y), a: R(n.a), k: R(n.k), full: R(n.full), pop: Math.round(n.pop), g: {}, was: undefined, do: undefined, v: undefined, walk: undefined, last: undefined, still: undefined }; for (const p of PARTS) o.g[p] = R(n.g[p]); return o; }) }; }
}
