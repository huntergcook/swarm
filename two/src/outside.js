// How the valley is seen, and how one gets from it into any of the nests in it. Whichever nest was last gone into is the one the
// view hangs on: its ground lies still, and the valley is drawn round it, larger than it by as much as a nest is larger than what
// is in it. Seen from out here every nest has its own tunnels on its back, and they are really its own.
import { HALF, N } from './ground.js';
import { Colony, PARTS } from './life.js';
import { SCALE, FAT, STD, shape, inside, len } from './valley.js';
import { drawBug, REACH } from './bug.js';
import { TAU, clamp, ease, hash } from './util.js';

// ---- where things are. v: in the units of the nest the view hangs on, its middle at 0,0. U: in those of the valley
export const back = n => (n.up ? inside(n.g).off * len(n) : 0); // how far behind the middle of its body the nest lies
export const nestAt = n => [n.x - Math.cos(n.a) * back(n), n.y - Math.sin(n.a) * back(n)];
export const turned = far => ease((far - 0.25) / 0.7);
export function frame(n, far) { const S = SCALE / n.k, [px, py] = nestAt(n), a = n.up ? n.a : 0, t = a * turned(far), da = t - a, c = Math.cos(da), s = Math.sin(da); return { S, turn: t, da, view: (x, y) => { x -= px; y -= py; return [(x * c - y * s) * S, (x * s + y * c) * S]; }, world: (x, y) => { x /= S; y /= S; return [x * c + y * s + px, -x * s + y * c + py]; }, cam: C => ({ x: px * c - py * s + C.x / S, y: px * s + py * c + C.y / S }) }; }

// ---- what was dug, as a drawing: rooms and the ways between them
export const pattern = c => ({ r: c.nest.rooms.filter(r => r.line && r.r > 20).map(r => [Math.round(r.x), Math.round(r.y), Math.round(r.r)]), w: c.nest.ways.filter(w => w.b != null && w.pts.length > 2).map(w => w.pts.filter((_, i) => i % 4 === 0 || i === w.pts.length - 1).map(p => [Math.round(p[0]), Math.round(p[1])]).flat()) });
// into a picture where the ground of a nest is 1 wide
export function drawMark(x, m, colour) { if (!m) return; const u = 1 / (HALF * 2.08); x.fillStyle = x.strokeStyle = colour; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 46 * u; for (const w of m.w) { x.beginPath(); for (let i = 0; i < w.length; i += 2) i ? x.lineTo(w[i] * u, w[i + 1] * u) : x.moveTo(w[i] * u, w[i + 1] * u); x.stroke(); } for (const [a, b, r] of m.r) { x.beginPath(); x.arc(a * u, b * u, Math.max(50, r * 1.18) * u, 0, TAU); x.fill(); } }
// one that has not got up yet: a low hill, with what has been dug so far showing
export function drawHill(x, m, { ink = '#000', tone = '#0f0' } = {}) { const blob = (r, k) => { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, q = r * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5 + k)); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); }; x.fillStyle = ink; x.globalAlpha = 0.45; blob(0.315, 2); x.globalAlpha = 1; x.fillStyle = tone; blob(0.3, 2); x.fillStyle = ink; x.globalAlpha = 0.16; blob(0.225, 3); x.globalAlpha = 1; if (!m) return; let far = 300; for (const [a, b, r] of m.r) far = Math.max(far, Math.hypot(a, b) + r); x.save(); const k = Math.min(3, (0.25 * HALF * 2.08) / far); x.scale(k, k); x.fillStyle = x.strokeStyle = ink; const u = 1 / (HALF * 2.08); x.lineCap = 'round'; x.lineWidth = (64 * u) / k + 20 * u; for (const w of m.w) { x.beginPath(); for (let i = 0; i < w.length; i += 2) i ? x.lineTo(w[i] * u, w[i + 1] * u) : x.moveTo(w[i] * u, w[i + 1] * u); x.stroke(); } for (const [a, b, r] of m.r) { x.beginPath(); x.arc(a * u, b * u, Math.max(60 / k + 20, r * 1.1) * u, 0, TAU); x.fill(); } x.restore(); }
// a whole nest, where its body is 1 long
export function drawNest(x, n, walk, px, { ink = '#17131a', pale = '#fff', tone = '#8886' } = {}) { if (!n.up) { x.save(); x.scale(1.5, 1.5); drawHill(x, n.mark, { ink, tone }); x.restore(); return; } const g = shape(n.g), ghost = g.pale > 0.3; drawBug(x, { id: n.id, g }, walk, px, { ink, pale, queen: FAT, plain: true }); if (n.mark) { x.save(); x.translate(-inside(n.g).off, 0); const d = (HALF * 2.08) / STD(n.g); x.scale(d, d); drawMark(x, n.mark, ghost ? ink : pale); x.restore(); } }

const SLOTS = 16;
export class Outside {
  constructor(view) { this.view = view; this.reset(); }
  reset() { this.body = new Map(); this.free = [...Array(SLOTS).keys()]; this.job = null; this.kept = new Map(); this.stacks = null; }
  // ---- what is inside the others. Each of them is a nest like yours that grew on ground of its own, from a seed of its own, so it
  // can be grown again whenever somebody wants to look. It is done a little at a time, behind everything else.
  start(n) { const c = new Colony(n.seed, null, { g: n.was || n.g, n: n.n, pop: 24 }); c.hue = this.view.colony.hue; c.ward = true; c.gifts = { n: 0, at: 0, known: [], given: 0 }; return { n, c, f: c.absent(44 + 22 * hash(n.seed, 4)) }; }
  // yours are drawn from what is really in them, as it changes
  mine(W, now) { for (const c of W.homes) { const n = W.nest(c); if (n && (now || !n.mark)) n.mark = pattern(c); } }
  grow(V, ms) { if (!this.job) { const n = V.nests.find(n => !n.home && !n.mark); if (!n) return; this.job = this.start(n); } const j = this.job; if (j.f(ms).part < 1) return; this.job = null; j.n.mark = pattern(j.c); this.keep(j.n, j.c); }
  keep(n, c) { const all = c.pop, k = clamp(n.pop / Math.max(1, all), 0.2, 3); for (const r of c.rooms_()) { r.pop = Math.round(Math.min(r.pop * k, (Math.PI * r.r * r.r) / 56)); } c.one = { ready: 1, done: 1 }; c.accord = Math.max(c.accord, 0.72); c.log = []; c.walks = true; this.kept.delete(n.id); this.kept.set(n.id, c); while (this.kept.size > 2) this.kept.delete(this.kept.keys().next().value); }

  // ---- the drawings: a body for each, in eight steps of its walk, and the pattern on it
  slot(n) { const { view } = this; if (!this.stacks) this.stacks = { body: view.stack(224, SLOTS * 8), mark: view.stack(256, SLOTS) }; let b = this.body.get(n.id); if (!b) { let i = this.free.pop(); if (i === undefined) { const [id, o] = this.body.entries().next().value; this.body.delete(id); i = o.i; } this.body.set(n.id, (b = { i, g: null, m: undefined })); } const far = b.g ? Math.sqrt(PARTS.reduce((s, p) => s + (b.g[p] - n.g[p]) ** 2, 0)) : 9; if (far > 0.09) { b.g = { ...n.g }; const g = shape(n.g); for (let s = 0; s < 8; s++) view.etch(this.stacks.body, b.i * 8 + s, x => drawBug(x, { id: n.id, g }, (s / 8) * TAU, 190, { ink: '#000', pale: '#f00', queen: FAT, plain: true }), REACH * 2); b.m = undefined; }
    const m = n.mark || null, ghost = n.g.pale > 0.3, key = (m ? m.r.length * 1000 + m.w.length + (m.r.length ? m.r[m.r.length - 1][2] : 0) : 0) + (n.up ? 0.5 : 0) + (ghost ? 0.25 : 0); if (b.m !== key) { b.m = key; view.etch(this.stacks.mark, b.i, x => (n.up ? drawMark(x, m, ghost ? '#000' : '#f00') : drawHill(x, m)), 1); } return b.i; }

  // ---- everything out there, except the ground of the nest the view hangs on. o: root, far, t, rise
  draw(V, C, z, o) {
    const { view } = this, { root, far, t } = o, F = frame(root, far), cam = F.cam(C), zz = z * F.S, rot = [Math.cos(F.da), Math.sin(F.da)], R = Math.hypot(view.canvas.width, view.canvas.height) / 2 / zz; view.land(view.outer, V.ground, o.dt); view.soil(view.outer, view.blank, cam, zz, rot, { t, ring: o.ring }); view.begin(cam, zz, rot); const seen = (x, y, m = 0) => Math.hypot(x * rot[0] - y * rot[1] - cam.x, x * rot[1] + y * rot[0] - cam.y) < R + 60 + m;
    view.list(view.big, view.outer.bigs, seen, 1, 0, 1, 220); view.list(view.things, view.outer.deco, seen, 1, 0.5, 1, 0); const d = view.grow(1200); let n = 0; const put = (x, y, a, size, layer, tone = 0, fade = 1) => { const j = n++ * 8; d[j] = x; d[j + 1] = y; d[j + 2] = a; d[j + 3] = size; d[j + 4] = layer; d[j + 5] = tone; d[j + 6] = fade; d[j + 7] = 1; };
    for (const [x, y, size, age] of V.prints) if (n < 1100) put(x, y, 0, size * 2.4, 7, 0, 0.45 * clamp(1.2 - age / 100, 0, 1)); view.send(view.things, n, 0.5, 0);
    for (const q of V.husks) if (seen(q.x, q.y, 300)) this.one({ ...q, up: true, pop: 0, mark: q.mark }, put, () => { const m = n; n = 0; return m; }, -0.6, clamp((110 - q.t) / 30, 0, 1) * 0.8, t);
    const l = V.nests.slice().sort((a, b) => (a.up ? 1 : 0) - (b.up ? 1 : 0) || (a.on ? 1 : 0) - (b.on ? 1 : 0) || b.k - a.k), flush = () => { const m = n; n = 0; return m; }; for (const q of l) if (q !== root && q.on !== root.id && seen(q.x, q.y, 300)) this.one(q, put, flush, 0, 1, t);
    if (!root.up) this.hill = ease(far * 2 - 1) * (1 - (o.rise || 0)); if (root.up || o.rise) this.one({ ...root, up: true, do: root.do }, put, flush, 0, (o.rise ?? 1) * ease(far * 2.5), t, true, o.rise ?? 1); this.after = !root.up && this.hill > 0.01 ? () => { view.begin(cam, zz, rot); this.one({ ...root, up: false }, put, flush, 0, this.hill, t); } : l.filter(q => q.on === root.id).length ? () => { view.begin(cam, zz, rot); for (const q of l) if (q.on === root.id) this.one(q, put, flush, 0, ease((far - 0.4) * 2), t); } : null;
  }
  one(n, put, flush, tone, fade, t, bare, rise = 1) {
    const { view } = this, L = len(n), i = this.slot(n), D = n.do || {}, at = !D.going, act = at ? D.w : ''; let x = n.x, y = n.y, a = n.a, walk = n.walk / (L * 0.5); if (act === 'fight') { const q = Math.sin(t * 7 + n.id * 2) * L * 0.05; x += Math.cos(a) * q; y += Math.sin(a) * q; a += Math.sin(t * 5 + n.id) * 0.07; walk = t * 1.3 + n.id; } else if (act === 'greet') { a += Math.sin(t * 1.1 + n.id) * 0.03; walk = Math.sin(t * 0.7 + n.id) * 0.2; } else if (act === 'eat') { const q = Math.sin(t * 2.1 + n.id) * L * 0.012; x += Math.cos(a) * q; y += Math.sin(a) * q; }
    if (n.up) { const breath = 1 + 0.01 * Math.sin(t * 1.6 + n.id), f = ((Math.floor(walk * 8) % 8) + 8) % 8; put(x, y, a, L * breath * (0.94 + 0.06 * rise), i * 8 + f, tone, fade); view.send(this.stacks.body, flush(), REACH, 2); } if (!bare && (n.mark || !n.up)) { const b = back(n); put(x - Math.cos(a) * b, y - Math.sin(a) * b, n.up ? a : 0, ((HALF * 2.08) / SCALE) * (n.up ? n.k : 1.5), i, tone, fade); view.send(this.stacks.mark, flush(), 0.5, n.up ? 2 : 0.3); }
  }
}
export { N };
