// All of it: the nests that are yours, with everybody in them, and the valley they stand in, once there is one.
import { Colony, apart } from './life.js';
import { Valley, GIFTS_OUT, len } from './valley.js';
import { clamp, TAU } from './util.js';

export const MOST_HOMES = 3; // nests of your own that are followed down to the last insect
export class World {
  constructor(seed, saved) {
    if (!saved) { this.homes = [new Colony(seed)]; this.valley = null; this.at = 0; return; }
    const o = saved.v === 1 ? { homes: [saved], valley: null, at: 0 } : saved; this.homes = o.homes.map(s => new Colony(0, s)); for (const c of this.homes.slice(1)) { c.gifts = this.first.gifts; c.ward = true; } this.at = o.at || 0; this.valley = o.valley ? new Valley(0, o.valley, n => this.house(n)) : null; if (!this.valley && this.first.one && this.first.one.done) this.open();
  }
  get first() { return this.homes[0]; }
  house(n) { return n.home ? this.homes[n.home - 1] : null; }
  nest(c) { return this.valley && this.valley.nests.find(n => n.home === this.homes.indexOf(c) + 1); }
  // the first of them has got up, and there is a valley
  open() { const c = this.first; this.valley = new Valley(c.seed, null, n => this.house(n)); this.valley.hours = 0; const n = this.valley.add({ x: 0, y: 0, a: 0, home: 1, n: 'Your nest', g: c.whole(), pop: c.pop, full: 0.75, kin: 'you' }); this.up(c); return n; }
  up(c) { c.walks = true; c.ground.thin = 0.62; const n = this.nest(c); if (n) { n.up = true; n.full = 0.75; } }
  tick(h) { this.others(h, null); if (this.valley) this.valley.step(h, false); }
  // the nests nobody is looking into, and what comes of them
  others(h, live) { for (const c of this.homes) { if (c === live) continue; c.quiet = true; c.tick(h, false); c.quiet = false; const n = this.nest(c); if (c.one && !c.one.done && n && !n.up) { c.one.done = c.hours; this.up(c); this.valley.say('up', `${this.valley.name(n)} has got up, and walks about`, n); } } if (this.valley) this.mothers(h); }
  // a second mother may leave, and take some of them with her
  mothers(h) {
    if ((this.soon = (this.soon ?? 1) - h) > 0) return; this.soon = 1; const V = this.valley, d = V.dice; for (const c of this.homes.slice()) { const n = this.nest(c); if (!n || !n.up || n.on || c.pop < 3300 || n.full < 0.5 || c.hours - (c.one.done || 0) < 24 || c.hours - (c.left || 0) < 60 || V.nests.length > 13 || d.get() > 0.12) continue; c.left = c.hours;
      const from = c.rooms_().filter(r => r.pop > 60).sort((a, b) => apart(c.kinds[b.kind].g, c.kinds[c.nest.rooms[0].kind].g) - apart(c.kinds[a.kind].g, c.kinds[c.nest.rooms[0].kind].g))[0]; if (!from) continue; const kind = c.kinds[from.kind]; let take = Math.round(c.pop * 0.1), took = 0; for (const r of c.rooms_()) { const k = Math.min(Math.floor(r.pop * (r.kind === from.kind ? 0.3 : 0.05)), take - took); if (k > 0) { r.pop -= k; took += k; if (c.onLeft && !c.quiet) c.onLeft(r, k); } } const a = d.in(0, TAU), q = len(n) * 1.5; let x = n.x + Math.cos(a) * q, y = n.y + Math.sin(a) * q; const R = Math.hypot(x, y); if (R > 1400) { x *= 1400 / R; y *= 1400 / R; }
      if (this.homes.length < MOST_HOMES) { const o = new Colony(d.int(1e6), null, { g: kind.g, n: kind.n, pop: Math.min(200, took) }); o.ward = true; o.gifts = this.first.gifts; this.homes.push(o); const m = V.add({ x, y, a: 0, home: this.homes.length, n: `The ${kind.n.toLowerCase()} daughter`, g: o.whole(), pop: o.pop, up: false, kin: 'you', of: n.id }); V.bond(n, m, 0.6); V.say('mother', `A second mother has walked out of ${V.low(n)} with ${took} ${kind.n.toLowerCase()}s, and has begun to dig`, m); }
      else { const m = V.add({ x, y, g: { ...kind.g }, pop: 1500, kin: 'you', of: n.id }); V.bond(n, m, 0.55); V.say('mother', `A second mother has walked out of ${V.low(n)}. Her nest will be its own`, m); } }
  }
  absent(hours) { const V = this.valley, was = this.first.now_(), all = this.all(), from = this.first.hours, vf = V ? V.hours : 0; let left = hours; const pace = v => { for (const g of [...this.homes, V].filter(Boolean)) g.ground.piece = v; }; return (ms, most = Infinity) => { pace(hours > 48 ? 0.3 : 0); const t = Date.now(), to = left - most; while (left > 1e-6) { const h = Math.min(hours > 48 ? 0.3 : hours > 10 ? 0.15 : 0.1, left); this.tick(h, null); left -= h; if (Date.now() - t > ms || left < to) break; } if (left > 1e-6) return { part: 1 - left / hours }; pace(0); return { part: 1, hours, was, now: this.first.now_(), all, log: this.first.log.filter(e => e.h > from), out: V ? V.log.filter(e => e.h > vf) : [] }; }; }
  away(hours) { const f = this.absent(hours); let r; do r = f(1e9); while (r.part < 1); return r; }
  all() { return this.homes.reduce((s, c) => s + c.pop, 0); }
  give(what, x, y, where) { const G = this.first.gifts; if (where === this.valley) { if (G.n < 1 || !G.known.includes(what)) return false; if (G.n === 3) G.at = this.first.hours; G.n--; G.given++; this.valley.give(what, x, y); return true; } const c = where, at = this.first.hours; if (!c.ward) return c.give(what, x, y); const was = c.hours; c.hours = at; const ok = c.give(what, x, y); c.hours = was; return ok; }
  save() { return { v: 2, homes: this.homes.map(c => c.save()), valley: this.valley ? this.valley.save() : null, at: this.at }; }
}
export { GIFTS_OUT };
