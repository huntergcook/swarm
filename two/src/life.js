// The colony as a whole: who there is, what they live on, who is born where and what becomes of them. It runs in two ways that
// come to the same. While somebody is watching, every load is carried and every bite dug by an insect you can see (ants.js).
// While nobody is, the same work is done by the numbers, an hour's worth at a time.
import { Ground, N, CELL, HALF, GIFTS } from './ground.js';
import { Nest, WIDE } from './nest.js';
import { Dice, TAU, clamp, hash } from './util.js';

// ---- what a body is made of: each part from -1 to 1, 0 being where everybody starts
export const PARTS = ['size', 'leg', 'jaw', 'belly', 'shell', 'feel', 'paddle', 'pale', 'leaf'];
const WORDS = { size: [['Mite', 'small'], ['Giant', 'great']], leg: [['Creeper', 'low'], ['Longleg', 'long-legged']], jaw: [['Softmouth', 'soft-mouthed'], ['Bigjaw', 'big-jawed']], belly: [['Needle', 'thin'], ['Barrel', 'round']], shell: [['Bareback', 'bare'], ['Plateback', 'plated']], feel: [['Blunt', 'blunt'], ['Feeler', 'long-feelered']], paddle: [['Dryfoot', 'dry'], ['Paddler', 'paddle-footed']], pale: [['Inkling', 'dark'], ['Ghost', 'pale']], leaf: [['Cinder', 'ashen'], ['Leafback', 'leaf-backed']] };
// what living somewhere asks of a body
export const suits = (a, hard, crowd, deep) => ({ size: 0.7 * a.sweet - 0.4 * crowd - 0.4 * a.warm, leg: 1.3 * a.warm - 0.5 * a.wet, jaw: 1.8 * (hard - 0.45), belly: 1.6 * a.sweet - 0.15, shell: 1.7 * a.metal - 0.1, feel: 0.7 * deep - 0.25 - 0.8 * a.light, paddle: 2.2 * Math.max(0, a.wet - 0.1), pale: 1.7 * a.dead + 0.2 * deep - 0.5 * a.light - 0.1, leaf: 1.9 * a.light });
// and what such a body can do
export const able = g => ({ speed: 1 + 0.32 * g.leg - 0.18 * g.shell - 0.12 * g.belly, load: 1 + 0.45 * g.belly + 0.3 * g.size, dig: 1 + 0.75 * g.jaw + 0.2 * g.size, life: 1 + 0.45 * g.shell + 0.25 * g.pale - 0.3 * g.leg, eats: 1 + 0.35 * g.size + 0.15 * g.shell, smell: 1 + 0.7 * g.feel, wet: 0.5 + 0.45 * Math.max(0, g.paddle), rot: 0.5 + 0.5 * Math.max(0, g.pale), bulk: 1 + 0.32 * g.size });
// what somebody is called: after what sets them apart the most
export const called = (g, was, taken) => { const by = PARTS.map(p => [p, g[p] - (was ? was[p] : 0)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), word = ([p, v], i) => WORDS[p][v > 0 ? 1 : 0][i], up = s => s.replace(/^./, q => q.toUpperCase()); let n = word(by[0], 0); for (let i = 1; taken.includes(n) && i < 5; i++) n = `${up(word(by[i], 1))} ${word(by[0], 0).toLowerCase()}`; for (let i = 2; taken.includes(n); i++) n = `${word(by[0], 0)} ${i}`; return n; };
export const apart = (a, b) => Math.sqrt(PARTS.reduce((s, k) => s + (a[k] - b[k]) ** 2, 0));

// ---- how fast things go, in hours and loads
export const RATE = { eats: 1, birth: 4, grown: 1.25, life: 36, speed: 46, rest: 150, dig: 620, room: 62, lay: 150 };
export const trips = far => 3600 / ((2 * far) / RATE.speed + RATE.rest + 14);
export const GIFT_EVERY = 3, GIFTS_HELD = 3, MANY = 3000;

export class Colony {
  // from: who founds it, if it is not the first fourteen: { g, n, pop }
  constructor(seed, saved, from = {}) {
    if (saved) { Object.assign(this, { seed: saved.seed, hours: saved.hours, kinds: saved.kinds, food: saved.food, accord: saved.accord, gifts: saved.gifts, log: saved.log, died: saved.died, hatched: saved.hatched, midden: saved.midden, one: saved.one, told: saved.told || {}, throat: saved.throat, ward: saved.ward, walks: saved.walks }); this.dice = new Dice(1); this.dice.s = saved.dice; this.ground = Ground.load(saved.ground); this.nest = Nest.load(saved.nest, this.ground, this.dice); }
    else {
      this.seed = seed; this.hours = 0; this.dice = new Dice(seed); this.ground = new Ground(seed); this.nest = new Nest(this.ground, this.dice); this.food = 70; this.accord = 0; this.died = 0; this.hatched = 0; this.gifts = { n: 2, at: 0, known: ['sweet', 'wet', 'dead'], given: 0 }; this.log = []; this.midden = -1; this.one = null; this.told = {};
      const g = from.g ? { ...from.g } : Object.fromEntries(PARTS.map(k => [k, 0])); this.kinds = [{ id: 0, slot: 0, n: from.n || 'Founder', g, of: -1, at: 0 }]; if (from.g) this.likes(g); const h = this.nest.room(0, 0, 66, 'heart'); h.to = 72; this.live(h, 0); h.pop = from.pop || 14; h.brood = 6; if (from.pop) this.food = from.pop * 5; const r = this.ground.roots[0], w = this.nest.begin(h, { x: r.x, y: r.y, r: r.r + 26, why: 'root', size: 46 }); for (let i = 0; i < 60 && Math.hypot(r.x - w.pts[w.pts.length - 1][0], r.y - w.pts[w.pts.length - 1][1]) > r.r + 39; i++) this.nest.dig(w, 300); // they have only just begun
    }
    this.sites = []; this.corpses = []; this.inbox = 0; this.tally = { in: 0, dug: 0, born: 0, dead: 0 }; this.survey(); if (!saved) this.plan();
  }
  // ground that would have made such a body, for a nest whose insects have that body already
  likes(g) { const d = this.dice, G = this.ground, some = (k, amount, r, n) => { for (let i = 0; i < n; i++) { const a = d.in(0, TAU), q = d.in(160, 1000); G.put(k, Math.cos(a) * q, Math.sin(a) * q, amount, r); } }, up = p => Math.max(0, g[p]); for (const [p, k, v, r] of [['paddle', 'wet', 1.6, 4], ['pale', 'rot', 1.5, 3], ['leaf', 'light', 1.5, 4.5], ['leg', 'warm', 1.5, 4], ['shell', 'metal', 1.3, 2.4], ['belly', 'sweet', 1.4, 2.4]]) if (g[p] > 0.25) { some(k, v, r, Math.round(2 + 6 * up(p))); if (k === 'rot' || k === 'light') some('wet', 0.5, 4, 4); } for (const [k, p] of [['wet', 'paddle'], ['warm', 'leg']]) if (g[p] > 0.3) for (let i = 0; i < 2; i++) { const a = d.in(0, TAU), q = d.in(250, 800); G.springs.push({ k, x: Math.cos(a) * q, y: Math.sin(a) * q, to: 0.8, r: 3 }); } }
  live(c, kind) { c.kind = kind; c.line = { ...this.kinds[kind].g }; c.brood = c.brood || 0; c.pop = c.pop || 0; return c; }
  get pop() { let n = 0; for (const c of this.nest.rooms) n += c.pop || 0; return n; }
  get brood() { let n = 0; for (const c of this.nest.rooms) n += c.brood || 0; return n; }
  count(kind) { let n = 0; for (const c of this.nest.rooms) if (c.kind === kind) n += c.pop || 0; return n; }
  say(k, t, x, y) { this.log.push({ h: this.hours, k, t, x: Math.round(x || 0), y: Math.round(y || 0) }); if (this.log.length > 80) this.log.shift(); }
  once(id, k, t, x, y) { if (!this.told[id]) { this.told[id] = 1; this.say(k, t, x, y); } }
  homes() { return this.nest.rooms.filter(c => c.kind !== 'fork' && c.kind !== 'heart' ? c.line : c.kind === 'heart' || c.line); }
  rooms_() { return this.nest.rooms.filter(c => c.line); }
  space(c) { return (Math.PI * c.r * c.r) / (RATE.room * this.kinds[c.kind_ ?? 0].bulk2 || RATE.room); }

  // ---- what there is to eat, and whether anybody can get at it
  survey() {
    const g = this.ground, B = 5, blocks = []; for (let b = 0; b < N; b += B) for (let a = 0; a < N; a += B) { let sum = 0, sx = 0, sy = 0; for (let y = b; y < b + B; y++) for (let x = a; x < a + B; x++) { const f = g.food(y * N + x); sum += f; sx += f * x; sy += f * y; } if (sum > 60) blocks.push({ id: 'p' + (b * N + a), food: sum, x: (sx / sum + 0.5) * CELL - HALF, y: (sy / sum + 0.5) * CELL - HALF }); }
    const l = g.roots.map((r, i) => ({ id: 'r' + i, root: r, x: r.x, y: r.y, r: r.r + 20, food: r.rate * 9 })); for (const p of blocks.sort((a, b) => b.food - a.food)) if (l.every(o => Math.hypot(o.x - p.x, o.y - p.y) > (o.root ? 70 : 105)) && !g.stone(p.x, p.y, 10)) l.push({ ...p, r: 20 });
    const mine = this.rooms_(); for (const s of l) { let best = null, low = Infinity; for (const c of mine) { const d = Math.hypot(c.x - s.x, c.y - s.y) - c.r - (s.root ? s.root.r : 0); if (d < low) { low = d; best = c; } } s.by = low < 62 ? best : null; s.off = low; s.nearest = best; s.far = s.by ? this.nest.far(s.by.id, this.larder(s.by).id) + s.by.r : Infinity; s.want = 0; } this.sites = l;
  }
  // where food is brought: the closest of the rooms it is kept in
  larder(from) { const n = this.nest; if (this._l !== n.version + this.keepers()) { this._l = n.version + this.keepers(); this._near = new Map(); } let v = this._near.get(from.id); if (!v) this._near.set(from.id, (v = this.larder_(from))); return v; }
  keepers() { let k = 0; for (const c of this.nest.rooms) if (c.keeps) k += 1e6; return k; }
  larder_(from) { const l = this.rooms_().filter(c => c.keeps || c.kind_ === undefined && c.id === this.nest.rooms[0].id); let best = this.nest.rooms[0], low = Infinity; for (const c of l) { const d = this.nest.far(from.id, c.id); if (d < low) { low = d; best = c; } } return best; }

  // ---- deciding. Nobody does: each of these is what comes of many noticing the same thing.
  plan() {
    const n = this.nest, d = this.dice, pop = this.pop, rooms = this.rooms_(), area = rooms.reduce((a, c) => a + (c.wet_ ? 0 : Math.PI * c.r * c.r), 0), full = (pop * RATE.room) / Math.max(1, area), g = this.ground; this.full = full;
    for (const c of rooms) { c.air = this.feel(c); const a = able(this.kinds[c.kind].g), was = c.wet_; c.wet_ = g.at('wet', c.x, c.y) > a.wet + (was ? -0.08 : 0.04); if (c.wet_ && !was && c.r > 20) this.say('flood', `${this.where(c)} is under water`, c.x, c.y); }
    // a crowd makes its own room
    for (const c of rooms) { const cap = (Math.PI * c.to * c.to) / RATE.room; if (!c.wet_ && !c.shut && c.pop > cap * 0.84 && c.to < 190) { const r = Math.min(n.spare(c, 190), Math.sqrt(((c.pop + 8) * 1.3 * RATE.room) / Math.PI), c.to + 26); if (r > c.to + 2) c.to = r; } }
    this.leave(rooms, full); const tips = n.ways.filter(w => w.b == null && !w.shut), most = pop < 20 ? 1 : Math.min(4, 1 + Math.floor(pop / 800) + (full > 0.95 ? 1 : 0)); if (tips.length >= most) return; const aimed = tips.map(w => w.goal), free = s => aimed.every(q => Math.hypot(q.x - s.x, q.y - s.y) > 130);
    // somewhere to live, when there is nowhere left to grow
    if (full > 0.86 && !aimed.some(q => q.why === 'live')) { const spot = this.pleasant(rooms); if (spot) { n.begin(spot.from, { x: spot.x, y: spot.y, why: 'live', size: clamp(Math.sqrt(pop) * 3.2, 46, 96), r: 18 }); return; } }
    // something to eat that they can smell from here, unless the last tunnel there only ran into an older one
    let best = null, top = 0; for (const s of this.sites) { if (s.by || !free(s) || (this.tried || []).some(q => this.hours - q.h < 16 && Math.hypot(q.x - s.x, q.y - s.y) < 110)) continue; const c = s.nearest, far = s.off, nose = (330 + Math.sqrt(pop) * 4) * able(this.kinds[c.kind].g).smell; if (far > nose * (s.root ? 1.25 : 1)) continue; const v = Math.pow(s.food, 0.6) / (far + 130); if (v > top) { top = v; best = s; } }
    if (best) { n.begin(best.nearest, { x: best.x, y: best.y, r: best.r + 6, why: best.root ? 'root' : 'food', size: 46 }); return; }
    // otherwise somebody gets curious: about metal, about something dead or warm, or about nothing at all
    if (this.hours - (this.idle || 0) > (full > 0.7 ? 2.5 : 12) && pop > 30) { this.idle = this.hours; const from = rooms[d.int(rooms.length)], a = Math.atan2(from.y, from.x) + d.in(-1.6, 1.6), r = d.in(300, 560); let x = from.x + Math.cos(a) * r, y = from.y + Math.sin(a) * r, v = -1; for (let i = 0; i < 40; i++) { const b = d.in(0, TAU), q = d.in(200, 620), X = from.x + Math.cos(b) * q, Y = from.y + Math.sin(b) * q; if (Math.hypot(X, Y) > HALF - 190 || g.stone(X, Y, 60) || n.near(X, Y)[1] < 150) continue; const w = g.at('metal', X, Y) * 1.4 + g.at('rot', X, Y) + g.at('warm', X, Y) + d.get() * 0.8; if (w > v) { v = w; x = X; y = Y; } } if (v >= 0) n.begin(n.near(x, y, c => !!c.line)[0], { x, y, why: 'look', size: 46, r: 18 }); }
  }
  // a room that leads nowhere and is no use to anybody any more gets filled in again, and then the way to it
  leave(rooms, full) {
    const n = this.nest, used = new Set(this.sites.map(s => s.by && s.by.id)); for (const c of rooms) { const idle = c.id !== n.rooms[0].id && c.id !== this.midden && !c.keeps && !used.has(c.id) && !(c.brood > 4) && full < 0.8 && n.touching(c.id).length < 2 && c.why !== 'live'; if (!idle) c.idle = this.hours; else if (this.hours - (c.idle ?? this.hours) > 7) c.shut = true; if (c.shut && used.has(c.id)) { c.shut = false; c.to = Math.max(c.r, 40); } }
  }
  pleasant(rooms) { const n = this.nest, g = this.ground, d = this.dice; let best = null, top = -Infinity; for (let i = 0; i < 90; i++) { const c = rooms[d.int(rooms.length)], a = d.in(0, TAU), r = c.r + d.in(110, 260), x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; if (Math.hypot(x, y) > HALF - 200 || g.stone(x, y, 90)) continue; const [o, gap] = n.near(x, y); if (gap < 92 || n.isOpen(x, y) > 0.2) continue; const w = g.at('wet', x, y), v = 0.8 * Math.min(1, g.at('warm', x, y)) + 0.5 * (w > 0.06 && w < 0.4 ? 1 : 0) - 1.6 * Math.max(0, w - 0.4) - 0.7 * g.at('hard', x, y) - 0.0009 * Math.hypot(x, y) - 0.0012 * gap + 0.25 * d.get(); if (v > top) { top = v; best = { from: n.near(x, y, c => !!c.line)[0], x, y }; } } return best; }
  // what it is like to live in a room: what is in it, what comes through the walls, and what those in it live on
  feel(c) { const g = this.ground, a = g.air(c.x, c.y), ring = {}; for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU, r = c.r * 0.8 + (i % 2 ? 24 : 70), b = g.air(c.x + Math.cos(q) * r, c.y + Math.sin(q) * r); for (const k in b) ring[k] = (ring[k] || 0) + b[k] / 8; } for (const k in a) a[k] = Math.min(1, Math.max(a[k], ring[k] * 1.7)); const D = c.diet; if (D) { a.sweet = Math.min(1, a.sweet * 0.5 + D.sweet); a.dead = Math.min(1, a.dead + D.cap * 0.7); a.light = Math.min(1, a.light + D.moss * 0.7); } return a; }
  // a place, in words
  where(c) { if (c.kind_ === 'heart' || c.id === this.nest.rooms[0].id) return 'The first room'; const a = c.air || this.ground.air(c.x, c.y), far = Math.hypot(c.x, c.y), way = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][((Math.round(Math.atan2(c.y, c.x) / (TAU / 8)) % 8) + 8) % 8], w = a.metal > 0.3 ? 'metal ' : a.dead > 0.4 ? 'rotten ' : a.warm > 0.4 ? 'warm ' : a.wet > 0.35 ? 'wet ' : a.light > 0.3 ? 'bright ' : c.why === 'root' ? 'root ' : ''; return `The ${far > 900 ? 'far ' : ''}${w}room to the ${way}`; }

  fill(c, h) { const n = this.nest; c.to = c.r; if (c.pop > 0) { const to = this.round(c).sort((a, b) => a[1] - b[1])[0]; if (!to) return; const k = Math.min(c.pop, this.dice.round(c.pop * h * 2 + h * 8)); if (k > 0) { c.pop -= k; to[0].pop += k; if (this.onMove && !this.quiet) this.onMove(c, to[0], k); } } if (c.pop < 6) { n.shrink(c, h * 14); if (c.r < 15 && c.pop < 1) { const w = n.touching(c.id)[0]; n.remove(c); if (w) { if (w.a === c.id) n.flip(w); w.b = null; w.shut = true; } this.survey(); } } }
  // what was dug has become something
  reached(o) { if (!o) return; if (o.what === 'room') { const c = o.room, from = this.nest.get(o.way.a), kind = from && from.line ? from.kind : 0; this.live(c, this.kindOf(from)); c.pop = 0; if (c.why === 'root') this.say('root', 'They have reached a root', c.x, c.y); else if (c.why === 'food') this.say('food', 'They have found something to eat', c.x, c.y); this.survey(); } else { const g = o.way.goal; (this.tried = (this.tried || []).filter(q => this.hours - q.h < 16)).push({ x: g.x, y: g.y, h: this.hours }); this.survey(); } if (o.cut && this.onCut && !this.quiet) this.onCut(...o.cut); }
  kindOf(c) { for (let i = 0; c && !c.line && i < 20; i++) { const w = this.nest.ways.find(w => w.b === c.id) || this.nest.ways.find(w => w.a === c.id); c = w ? this.nest.get(w.a === c.id ? w.b : w.a) : null; } return c && c.line ? c.kind : 0; }

  // who ought to be doing what. Each site, tip and room gets a number; the insects sort out among themselves who it is.
  share() {
    const pop = this.pop, n = this.nest, rooms = this.rooms_(); let hands = pop * 0.46 * clamp(1.45 - this.food / (pop * 11 + 300), 0.24, 1); const hungry = this.food < pop * 2; for (const s of this.sites) s.want = 0;
    for (const s of this.sites.filter(s => s.by && !s.by.wet_).sort((a, b) => a.far - b.far)) { const k = this.kinds[s.by.kind].g, per = trips(s.far / able(k).speed) * able(k).load, there = s.root ? s.root.rate * 1.15 + s.root.sap * 0.25 : s.food * 0.3; s.per = per; s.want = Math.min(Math.ceil(hands), Math.ceil(there / per), s.root ? 260 : 70); hands -= s.want; if (hands < 1) break; }
    let dig = Math.max(pop < 20 ? 4 : 5, pop * (hungry ? 0.16 : 0.24)); for (const w of n.ways) { w.want = 0; if (w.b == null && !w.shut && dig > 0) { w.want = Math.min(7, Math.ceil(dig / 2)); dig -= w.want; } } for (const c of rooms.slice().sort((a, b) => b.pop / (b.r * b.r) - a.pop / (a.r * a.r))) { c.want = 0; if (c.r < c.to - 0.3 && dig > 0 && !c.wet_) { c.want = Math.min(4 + Math.floor(c.r / 9), Math.ceil(dig / 3)); dig -= c.want; } c.nurses = Math.min(Math.ceil((c.brood || 0) * 0.14), Math.ceil(pop * 0.16)); }
  }

  // ---- h hours go by
  // live: the insects do the carrying and the digging themselves, and what they have brought is in the inbox
  tick(h, live) {
    this.nest.coarse = !live; const d = this.dice, n = this.nest, g = this.ground; this.hours += h; g.step(h); this.due = (this.due || 0) - h; if (this.due <= 0 || !this.shared) { this.due = live ? 0.02 : 0.29; this.survey(); this.plan(); this.share(); this.shared = true; }
    const rooms = this.rooms_(), pop = this.pop; let got = 0;
    if (live) { got = this.inbox; this.inbox = 0; } else {
      for (const s of this.sites) { if (!s.want || !s.by) continue; const can = s.want * s.per * h; if (s.root) { const q = Math.min(s.root.sap, can); s.root.sap -= q; got += q; } else got += this.pick(s, can); }
      for (const w of n.ways.slice()) if (w.b == null && !w.shut && w.want) this.reached(n.dig(w, w.want * RATE.dig * h * able(this.kinds[this.kindOf(n.get(w.a))].g).dig)); for (const c of rooms) if (c.want) n.widen(c, c.want * RATE.dig * h * able(this.kinds[c.kind].g).dig);
    }
    this.food += got; this.tally.in += got;
    for (const c of rooms) if (c.shut) this.fill(c, h); for (const w of n.ways.slice()) if (w.shut) n.shut(w, h * 190);
    this.food -= Math.max(0, this.food - pop * 6) * Math.min(1, h * 0.03); // what is kept too long goes bad
    // everybody eats
    if (pop < 14) this.food += h * 24; // she brings up the first of them on what she has in her, and if it comes to that, the next first
    let eats = 0; for (const c of rooms) eats += c.pop * able(this.kinds[c.kind].g).eats; eats *= RATE.eats * h; this.food -= eats; const starve = this.food < 0 ? Math.min(1, -this.food / Math.max(1, eats)) : 0; if (this.food < 0) { this.food = 0; if (pop > 6) this.once('hunger' + Math.floor(this.hours / 12), 'hunger', 'There is not enough to eat', 0, 0); }
    // she lays as many as can be fed and housed
    const lay = (this.lay = RATE.lay * (0.62 + 0.5 * Math.min(1, this.food / (pop * 9 + 300)) + 0.45 * ((n.rooms[0].air || {}).warm || 0))), cap = rooms.reduce((a, c) => a + (c.wet_ ? 0 : (Math.PI * c.r * c.r) / RATE.room), 0), want = Math.min(lay * h, (clamp(Math.min(this.food / 5, pop * 0.3 + 5, (cap * 1.15 - pop) * 0.8), 0, 4000) - this.brood) * Math.min(1, h * 5)); if (want > 0) { const dry = rooms.filter(c => !c.wet_ && !c.shut && c.r > 24), nice = dry.length ? dry : [n.rooms[0]]; let sum = 0; for (const c of nice) { c.nice = c.r * c.r * (0.3 + 1.4 * (c.air || {}).warm + 0.5 * Math.min(1, (c.air || {}).wet * 4)) * (c.id === n.rooms[0].id ? 1.4 : 1) * (c.fit || 1); sum += c.nice; } for (const c of nice) c.brood += (want * c.nice) / sum; }
    let born = 0; for (const c of rooms) {
      const fed = starve ? 0.25 : 1, b = Math.min(c.brood, (c.brood * h * fed * (1 + 0.9 * ((c.air || {}).warm || 0))) / RATE.grown); c.brood -= b; c.owed = (c.owed || 0) + b; const k = Math.floor(c.owed); if (k > 0) { c.owed -= k; c.pop += k; born += k; this.food = Math.max(0, this.food - k * RATE.birth); if (this.onBorn && !this.quiet) this.onBorn(c, k); }
      // and everybody dies
      const a = able(this.kinds[c.kind].g), bad = (c.wet_ ? 0.5 : 0) + Math.max(0, (c.air || {}).warm - 1.1) + Math.max(0, (c.air || {}).dead - a.rot - 0.3) * 0.05; c.lost = (c.lost || 0) + c.pop * h * (1 / (RATE.life * a.life) + starve * 0.09 + bad); const q = Math.min(c.pop, Math.floor(c.lost), Math.max(0, this.pop - 8)); c.lost -= Math.floor(c.lost); if (q > 0) { c.pop -= q; this.died += q; this.tally.dead += q; const m = (this.midden >= 0 && n.get(this.midden)) || c; if (this.onDied && !this.quiet) this.onDied(c, q); else g.put('rot', m.x, m.y, q * 0.006, 1.8); }
      this.shape(c, h);
    } this.hatched += born; this.tally.born += born;
    if (this.midden < 0 && pop > 70) { const m = rooms.filter(c => c.id !== n.rooms[0].id && c.r < 60).sort((a, b) => b.r - a.r).sort((a, b) => n.far(a.id, n.rooms[0].id) - n.far(b.id, n.rooms[0].id))[0]; if (m) { this.midden = m.id; m.keeps = false; this.say('dead', 'They have begun to carry their dead to one place', m.x, m.y); } } for (const c of rooms) if (!c.keeps && c.r > 60 && c.id !== this.midden && n.far(c.id, this.larder(c).id) > 420) { c.keeps = true; }
    if ((this.roll = (this.roll || 0) + h) > 1) { this.roll = 0; for (const k of this.kinds) if (!k.gone && this.count(k.id) < 1 && this.hours > k.at + 2) { k.gone = this.hours; this.say('gone', `The last of the ${k.n.toLowerCase()}s has died`, 0, 0); } }
    this.restless = (this.restless || 0) + h; if (this.restless > 0.19 || (live && this.restless > 0.03)) { this.move(rooms, this.restless); this.restless = 0; } this.agree(h); for (const e of g.news.splice(0)) if (e.k === 'root') this.say('sprout', 'The moss has taken root', e.x, e.y);
    if (this.ward) return; const G = this.gifts; while (this.hours - G.at > GIFT_EVERY) { G.at += GIFT_EVERY; if (G.n < GIFTS_HELD) G.n++; else { G.at = this.hours; break; } } for (const [k, at, t] of [['warm', 60, 'There is a new gift to leave: warmth'], ['light', 260, 'There is a new gift to leave: light'], ['metal', 900, 'There is a new gift to leave: metal']]) if (pop >= at && !G.known.includes(k)) { G.known.push(k); this.say('gift', t); }
  }
  pick(s, can) { const g = this.ground; let got = 0; for (const [k, worth, leave] of [['sweet', 90, 0], ['cap', 34, 0.55], ['moss', 22, 0.5]]) { if (got >= can) break; const q = g.take(k, s.x, s.y, ((can - got) / worth) * (1 - leave), 3.4); got += q * worth; if (s.by) { const D = s.by.diet || (s.by.diet = { sweet: 0, cap: 0, moss: 0 }); D[k] = Math.min(1, D[k] + (q * worth) / (40 + s.by.pop * 5)); } } s.food -= got; return got; }
  // ---- where they live is what they become
  shape(c, h) {
    if (c.diet) for (const k in c.diet) c.diet[k] *= Math.exp(-h / 7); if (!(c.pop > 0) || !c.air) return; const g = this.ground, K = this.kinds[c.kind], crowd = clamp((c.pop * RATE.room) / (Math.PI * c.r * c.r) - 0.55, 0, 1), to = suits(c.air, g.at('hard', c.x, c.y), crowd, clamp((Math.hypot(c.x, c.y) - 350) / 900, 0, 1)), k = Math.min(0.5, h * 0.06); for (const p of PARTS) c.line[p] += (clamp(to[p], -1, 1) - c.line[p]) * k + (K.g[p] - c.line[p]) * k * 0.16;
    // how well off they are here with the body they have, which is how many young the room is given
    c.fit = clamp(1.5 - 0.8 * Math.sqrt(PARTS.reduce((q, p) => q + (clamp(to[p], -1, 1) - K.g[p]) ** 2, 0)), 0.35, 1.5);
    const own = apart(c.line, K.g); if (c.pop > 24 && own > 0.34) { // there may be a kind it is more like than its own
      let best = null, low = own - 0.16; for (const o of this.kinds) if (o !== K && !o.gone) { const q = apart(c.line, o.g); if (q < low) { low = q; best = o; } } if (best) { c.kind = best.id; if (this.onKind) this.onKind(c, best); return; } }
    const last = this.kinds[this.kinds.length - 1]; if (c.pop > 36 && own > 0.56 && this.hours > Math.max(10, last.at + 5) && this.kinds.filter(o => !o.gone).length < 9) { const n = this.newKind(c.line, c.kind, c); c.kind = n.id; if (this.onKind) this.onKind(c, n); }
    else if (c.pop > 5) { const w = Math.min(0.2, h * 0.02 * (c.pop / Math.max(1, this.count(c.kind)))); for (const p of PARTS) K.g[p] += (c.line[p] - K.g[p]) * w; } // the whole kind drifts after its rooms
  }
  newKind(line, of, c) { const g = { ...line }, k = this.add_(called(g, this.kinds[of].g, this.kinds.map(k => k.n)), g, of); this.say('kind', `A new kind has split off: ${k.n.toLowerCase()}s`, c.x, c.y); return k; }
  add_(n, g, of) { const used = new Set(this.kinds.filter(k => !k.gone).map(k => k.slot)); let slot = 0; while (used.has(slot)) slot++; const k = { id: this.kinds.length, slot, n, g, of, at: this.hours }; this.kinds.push(k); return k; }

  // ---- what comes in from outside, once the nest is somebody and walks about (valley.js)
  // what it eats comes down on the side where its head is, and there is a room there before long
  swallow(k, loads) { const g = this.ground, n = this.nest; let t = this.throat; if (!t || g.stone(t[0], t[1], 20) || n.near(t[0], t[1], c => !!c.line)[1] > 62) { let best = n.rooms[0], top = -Infinity; for (const c of this.rooms_()) { const v = c.x + c.r - Math.abs(c.y) * 0.45; if (!c.shut && c.r > 30 && v > top && c.x + c.r < HALF - 190) { top = v; best = c; } } for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const r = n.edge(best, a) + 44; t = [best.x + Math.cos(a) * r, best.y + Math.sin(a) * r]; if (!g.stone(t[0], t[1], 20) && n.isOpen(...t) < 0.4) break; } this.throat = t.map(Math.round); this.say('throat', 'What it eats out there comes down here', ...this.throat); } if (k === 'rot') { g.put('rot', ...t, loads * 0.0006, 2.4); loads *= 0.8; } if (k === 'moss') g.put('moss', ...t, Math.min(0.5, loads * 0.0005), 2.4); if (k === 'cap') g.put('cap', ...t, Math.min(0.4, loads * 0.0004), 2.2); g.put('sweet', ...t, loads / 900, 2.3); }
  // the weather where it stands gets through its skin
  weather(a, h) { const d = this.dice, g = this.ground, put = (k, v, r) => { const q = d.in(0, TAU), l = Math.sqrt(d.get()) * 1150; g.put(k, Math.cos(q) * l, Math.sin(q) * l, v, r); }; if (a.wet > 0.3) put('wet', a.wet * h * 1.5, 4); if (a.warm > 0.2) put('warm', a.warm * h * 1.5, 5); if (a.light > 0.2) put('light', a.light * h * 1.2, 4.5); if (a.metal > 0.3) put('metal', a.metal * h * 0.5, 2); if (a.dead > 0.3) put('rot', a.dead * h * 0.5, 2.5); }
  // something has bitten into it. part: how many of all of them that costs. They are the ones who lived on that side.
  wound(a, part) { const x = Math.cos(a) * 1300, y = Math.sin(a) * 1300; let left = Math.min(Math.round(this.pop * part), Math.round(this.pop) - 60), all = 0, first = null; for (const c of this.rooms_().sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))) { if (left < 1) break; if (c.pop < 2) continue; const k = Math.min(left, Math.floor(c.pop * 0.7)); c.pop -= k; c.brood *= 0.5; left -= k; all += k; first = first || c; this.ground.put('rot', c.x, c.y, Math.min(1.2, k * 0.006), 2); if (this.onDied && !this.quiet) this.onDied(c, k); } this.died += all; this.tally.dead += all; if (first) this.say('wound', `${this.where(first)} was bitten open, and ${Math.round(all)} died`, first.x, first.y); return all; }
  // somebody from another nest has come to stay
  welcome(n, g) { if (this.kinds.filter(k => !k.gone).length >= 9) return null; const l = this.rooms_().filter(c => c.id !== this.nest.rooms[0].id && !c.wet_ && !c.shut && c.r > 30 && c.id !== this.midden).sort((a, b) => a.pop / (a.r * a.r) - b.pop / (b.r * b.r)), c = l[0]; if (!c) return null; let name = n; for (let i = 2; this.kinds.some(k => k.n === name); i++) name = `${n} ${['', '', 'again', 'once more'][i] || i}`; const k = this.add_(name, { ...g }, -1); k.guest = true; c.kind = k.id; c.line = { ...g }; c.pop += 40; if (this.onCome && !this.quiet) this.onCome(c, 40); this.say('guest', `Strangers have moved in: ${name.toLowerCase()}s`, c.x, c.y); return k; }
  // what the whole of it is like: everybody in it, and a little more so
  whole() { const g = {}, pop = Math.max(1, this.pop), n = this.kinds.map(k => (k.gone ? 0 : this.count(k.id))); for (const p of PARTS) g[p] = clamp(this.kinds.reduce((s, k, i) => s + k.g[p] * n[i], 0) / pop * 1.35, -1, 1); return g; }
  // from rooms that are too full, or under water, to the ones next to them that are not
  // the rooms within reach of each, which only changes when something is dug
  round(c) { const n = this.nest; if (this._rv !== n.version) { this._rv = n.version; this._round = new Map(); } let l = this._round.get(c.id); if (!l) { l = []; const seen = new Map([[c.id, 0]]), todo = [c.id]; while (todo.length) { const at = todo.shift(), d = seen.get(at); for (const w of n.touching(at)) { if (w.b == null) continue; const o = w.a === at ? w.b : w.a, q = d + w.len + 30; if (q > 900 || (seen.has(o) && seen.get(o) <= q)) continue; seen.set(o, q); todo.push(o); } } for (const [id, far] of seen) { const o = n.get(id); if (o && o !== c && o.line) l.push([o, far]); } this._round.set(c.id, l); } return l; }
  move(rooms, h) { const load = c => (c.wet_ ? 9 : (c.pop * RATE.room) / (Math.PI * c.r * c.r)); for (const c of rooms) { if (c.pop < 1) continue; const l = load(c); let best = null, low = l - 0.12; for (const [o, far] of this.round(c)) { if (o.wet_ || o.shut || o.r < 22) continue; const v = load(o) + far / 2600 + (o.id === this.midden ? 0.5 : 0) + (o.kind !== c.kind ? 0.12 : 0); if (v < low) { low = v; best = o; } } if (!best) continue; const k = Math.min(Math.floor(c.pop), this.dice.round(c.pop * Math.min(0.5, h * (c.wet_ ? 6 : 1.1) * Math.min(1, l - load(best))))); if (k > 0) { c.pop -= k; best.pop += k; if (this.onMove && !this.quiet) this.onMove(c, best, k); } } }
  // how far they have come to move as one: it takes many of them, close together, and it takes time
  agree(h) { const pop = this.pop, most = Math.max(...this.kinds.map(k => this.count(k.id)), 1) / Math.max(1, pop), to = clamp((Math.log10(Math.max(1, pop)) - 2.3) / 1.25, 0, 1) * (0.8 + 0.2 * most) * clamp(this.full || 0, 0.6, 1) ** 0.3; this.accord += (to - this.accord) * Math.min(1, h * 0.09); for (const [at, id, t] of [[0.18, 'water', 'In places they have begun to move like water'], [0.45, 'wave', 'Something goes through all of them at once, now and then'], [0.7, 'think', 'They stop, and start again, and it means something']]) if (this.accord > at) this.once(id, 'crowd', t, 0, 0); if (!this.one && this.accord > 0.72 && (pop >= MANY || (this.hours > 90 && pop > MANY / 2))) { this.one = { ready: this.hours }; this.say('one', 'They are about to do something', 0, 0); } }
  state() { const a = this.accord; return a < 0.18 ? 'dust' : a < 0.45 ? 'water' : a < 0.7 ? 'wave' : 'thought'; }
  give(what, x, y) { const G = this.gifts; if (G.n < 1 || !GIFTS[what] || !G.known.includes(what)) return false; if (G.n === GIFTS_HELD) G.at = this.hours; G.n--; G.given++; this.ground.give(what, x, y); this.survey(); return true; }
  nextGift() { const G = this.gifts; return G.n >= GIFTS_HELD ? 0 : Math.max(0, GIFT_EVERY - (this.hours - G.at)); }

  // nobody was here for this many hours
  // it may be done in pieces, so that a slow machine can show how far it has got: each call of the answer does a little more, and gives back what came of it once there is nothing left
  absent(hours) { const was = this.now_(), from = this.hours; let left = hours; this.quiet = true; return (ms, most = Infinity) => { const t = Date.now(), to = left - most; while (left > 1e-6) { const h = Math.min(0.1, left); this.tick(h, false); left -= h; if (Date.now() - t > ms || left < to) break; } if (left > 1e-6) return { part: 1 - left / hours }; this.quiet = false; const now = this.now_(); return { part: 1, hours, was, now, log: this.log.filter(e => e.h > from) }; }; }
  now_() { return { pop: Math.round(this.pop), born: this.hatched, died: this.died, kinds: this.kinds.filter(k => !k.gone).length, rooms: this.rooms_().length }; }
  away(hours) { const f = this.absent(hours); let r; do r = f(1e9); while (r.part < 1); return r; }
  save() { const R = v => Math.round(v * 1000) / 1000; return { v: 1, seed: this.seed, hours: this.hours, dice: this.dice.s, kinds: this.kinds.map(k => ({ ...k, g: Object.fromEntries(PARTS.map(p => [p, R(k.g[p])])) })), food: R(this.food), accord: R(this.accord), gifts: this.gifts, log: this.log, died: this.died, hatched: this.hatched, midden: this.midden, one: this.one, told: this.told, ground: this.ground.save(), nest: this.nest.save(), throat: this.throat, ward: this.ward, walks: this.walks }; }
}
