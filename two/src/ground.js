// The ground. Every spot of it holds a little of everything, and it moves and reacts by itself, slowly, whether or not
// anybody is looking. Nothing in here knows about insects: they only take from it, add to it, and live with what it does.
import { Dice, clamp, hash, TAU } from './util.js';

export const SPAN = 3600, N = 150, CELL = SPAN / N, HALF = SPAN / 2; // how wide it is, in how many spots
export const KINDS = ['wet', 'warm', 'rot', 'cap', 'sweet', 'metal', 'light', 'moss'];
// what can be left in it: how much of what, and how wide it lands
export const GIFTS = {
  sweet: { n: 'Something sweet', t: 'Food, for as long as it lasts.', put: [['sweet', 1.5, 2.2]] },
  wet: { n: 'Water', t: 'It sinks in, runs to the lowest ground and pools there. Fungus and moss need it. Nobody can live under it.', put: [['wet', 2.6, 3.6]] },
  dead: { n: 'Something dead', t: 'It rots. Where that is damp, fungus comes up.', put: [['rot', 1.7, 2.6]] },
  warm: { n: 'Warmth', t: 'It spreads and fades. Young grow faster in it, and water dries up.', put: [['warm', 1.9, 3.4]] },
  light: { n: 'Light', t: 'Moss grows where there is light and water, and given time it takes root.', put: [['light', 1.5, 4.2]] },
  metal: { n: 'Metal', t: 'It does nothing at all. It only lies there, until somebody has lived beside it for long enough.', put: [['metal', 1.4, 2.2]] },
};

const smooth = (G, times) => { const B = new Float32Array(G.length); for (let k = 0; k < times; k++) { B.set(G); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; G[i] = (B[i] * 2 + B[x ? i - 1 : i] + B[x < N - 1 ? i + 1 : i] + B[y ? i - N : i] + B[y < N - 1 ? i + N : i]) / 6; } } };
const level = G => { let a = Infinity, b = -Infinity; for (const v of G) { a = Math.min(a, v); b = Math.max(b, v); } for (let i = 0; i < G.length; i++) G[i] = (G[i] - a) / (b - a || 1); };

// thin: how much of what its roots could give comes through. keep: how many hours of it they hold
// for each row, from where to where there is any of it; most of the ground has none of most things, and need not be gone through
const LO = [new Int16Array(N), new Int16Array(N)], HI = [new Int16Array(N), new Int16Array(N)];
const spans = (k, l, min) => { const lo = LO[k], hi = HI[k]; for (let y = 0; y < N; y++) { let a = N, b = -1; for (const G of l) { const o = y * N; let p = 0, q = N - 1; while (p < a && G[o + p] <= min) p++; if (p < a) a = p; while (q > b && G[o + q] <= min) q--; if (q > b) b = q; } lo[y] = a; hi[y] = b; } return [lo, hi]; };
const from = (lo, y) => Math.max(1, Math.min(lo[y - 1], lo[y], lo[y + 1]) - 1), to = (hi, y) => Math.min(N - 2, Math.max(hi[y - 1], hi[y], hi[y + 1]) + 1);

export class Ground {
  constructor(seed) {
    this.seed = seed; for (const k of KINDS) this[k] = new Float32Array(N * N); this.spare = new Float32Array(N * N); const d = (this.dice = new Dice(seed * 7 + 3)); this.hours = 0; this.news = []; this.thin = 1; this.keep = 3;
    // how hard it is, which is also how high: water runs to where it is soft
    const broad = new Float32Array(N * N), fine = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { broad[i] = d.get(); fine[i] = d.get(); } smooth(broad, 120); level(broad); smooth(fine, 14); level(fine); this.hard = broad.map((v, i) => v * 0.68 + fine[i] * 0.32); level(this.hard);
    const far = (min, max) => { const a = d.in(0, TAU), r = Math.sqrt(d.in(min * min, max * max)); return [Math.cos(a) * r, Math.sin(a) * r]; }, clear = (x, y, r, l) => l.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r);
    // stones, which nobody can move
    this.stones = []; for (let t = 0; t < 200 && this.stones.length < 13; t++) { const [x, y] = far(330, 1650), r = d.in(30, 96); if (clear(x, y, r + 170, this.stones)) this.stones.push({ x, y, r, s: d.int(999) }); }
    // roots. Sap gathers in them by the hour; the further out, the thicker they are.
    this.roots = []; const root = (x, y, rate) => this.roots.push({ x, y, r: 16 + Math.sqrt(rate) * 1.1, rate, sap: rate * 1.5, s: d.int(9999) }); { const a = d.in(0, TAU); root(Math.cos(a) * 235, Math.sin(a) * 235, 70); const b = a + d.in(1.6, 4.6); root(Math.cos(b) * 430, Math.sin(b) * 430, 130); }
    for (let t = 0; t < 400 && this.roots.length < 17; t++) { const [x, y] = far(520, 1560), q = Math.hypot(x, y); if (clear(x, y, 60, this.stones) && this.roots.every(o => Math.hypot(o.x - x, o.y - y) > 330)) root(x, y, d.in(0.7, 1.4) * (80 + q * 0.42)); }
    // what was already here: wet veins, a warm one, old dead things, sweet pockets, a seam of metal
    this.springs = []; for (let i = 0; i < 4; i++) { const [x, y] = far(420, 1500); this.springs.push({ k: 'wet', x, y, to: d.in(0.5, 1.1), r: 3 }); } for (let i = 0; i < 2; i++) { const [x, y] = far(500, 1400); this.springs.push({ k: 'warm', x, y, to: d.in(0.7, 1.2), r: 2.6 }); }
    for (let i = 0; i < 5; i++) { const [x, y] = far(380, 1500); this.put('rot', x, y, d.in(0.8, 1.6), 2.4); if (i < 2) this.put('wet', x, y, 1.6, 3); } for (let i = 0; i < 6; i++) { const [x, y] = far(300, 1500); this.put('sweet', x, y, d.in(0.7, 1.4), d.in(1.5, 2.6)); } for (let i = 0; i < 3; i++) { const [x, y] = far(450, 1500); for (let k = 0; k < 4; k++) this.put('metal', x + d.in(-90, 90), y + d.in(-90, 90), 1.2, 1.7); }
    for (const s of this.springs) this.put(s.k, s.x, s.y, s.to * 1.6, s.r);
  }
  spot(x, y) { return clamp(Math.floor((y + HALF) / CELL), 0, N - 1) * N + clamp(Math.floor((x + HALF) / CELL), 0, N - 1); }
  place(i) { return [((i % N) + 0.5) * CELL - HALF, (Math.floor(i / N) + 0.5) * CELL - HALF]; }
  // between the spots as well
  at(k, x, y) { const G = this[k], u = clamp((x + HALF) / CELL - 0.5, 0, N - 1.001), v = clamp((y + HALF) / CELL - 0.5, 0, N - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, i = b * N + a; return (G[i] * (1 - p) + G[i + 1] * p) * (1 - q) + (G[i + N] * (1 - p) + G[i + N + 1] * p) * q; }
  // amount at the middle, thinning out over r spots
  put(k, x, y, amount, r) { const G = this[k], u = (x + HALF) / CELL - 0.5, v = (y + HALF) / CELL - 0.5; for (let b = Math.ceil(v - r * 1.6); b <= v + r * 1.6; b++) for (let a = Math.ceil(u - r * 1.6); a <= u + r * 1.6; a++) { if (a < 1 || b < 1 || a > N - 2 || b > N - 2) continue; const q = Math.exp((-((a - u) ** 2 + (b - v) ** 2) / (r * r)) * 1.6); G[b * N + a] = Math.max(0, G[b * N + a] + amount * q); } }
  take(k, x, y, amount, r) { const G = this[k], u = (x + HALF) / CELL - 0.5, v = (y + HALF) / CELL - 0.5; let got = 0; for (let b = Math.ceil(v - r); b <= v + r && got < amount; b++) for (let a = Math.ceil(u - r); a <= u + r && got < amount; a++) { if (a < 0 || b < 0 || a >= N || b >= N) continue; const i = b * N + a, q = Math.min(G[i], amount - got); G[i] -= q; got += q; } return got; }
  give(what, x, y) { for (const [k, amount, r] of GIFTS[what].put) this.put(k, x, y, amount, r); }
  stone(x, y, r = 0) { for (const o of this.stones) if (Math.hypot(o.x - x, o.y - y) < o.r + r) return o; return null; }

  // h hours go by. Up to ten minutes at a time; longer is done in pieces.
  step(h) { const most = this.piece || 0.16; while (h > most + 1e-4) { this.step(most); h -= most; } if (!(h > 0)) return; this.hours += h; const d = this.dice, { wet, warm, rot, cap, sweet, light, moss, hard, spare: B } = this;
    for (const s of this.springs) { const i = this.spot(s.x, s.y), G = this[s.k]; if (G[i] < s.to) this.put(s.k, s.x, s.y, (s.to - G[i]) * Math.min(1, h * 1.5), s.r); }
    // water runs to the lowest of its neighbours
    const run = Math.min(0.8, h * 5); B.set(wet); let [lo, hi] = spans(0, [B], 0); for (let y = 1; y < N - 1; y++) for (let x = from(lo, y), x1 = to(hi, y); x <= x1; x++) { const i = y * N + x; if (B[i] < 0.004 && B[i - 1] < 0.004 && B[i + 1] < 0.004 && B[i - N] < 0.004 && B[i + N] < 0.004) { wet[i] = 0; continue; } const me = B[i] + hard[i] * 1.5; let q = 0; for (let w = 0; w < 4; w++) { const j = w === 0 ? i - 1 : w === 1 ? i + 1 : w === 2 ? i - N : i + N, you = B[j] + hard[j] * 1.5; q += you > me ? Math.min(B[j] * 0.24, (you - me) * 0.17) : -Math.min(B[i] * 0.24, (me - you) * 0.17); } wet[i] = Math.max(0, B[i] + q * run - B[i] * h * (0.008 + 0.05 * warm[i])); }
    // warmth spreads to all sides
    const k = Math.min(0.2, h * 1.1); B.set(warm); [lo, hi] = spans(0, [B, cap], 0.0015); for (let y = 1; y < N - 1; y++) for (let x = from(lo, y), x1 = to(hi, y); x <= x1; x++) { const i = y * N + x; warm[i] = Math.max(0, B[i] + (B[i - 1] + B[i + 1] + B[i - N] + B[i + N] - 4 * B[i]) * k - B[i] * h * 0.028 + h * 0.035 * cap[i]); }
    // the living things in it
    B.set(cap); [lo, hi] = spans(0, [B, rot, light, moss], 0.0005); for (let y = 1; y < N - 1; y++) for (let x = from(lo, y), x1 = to(hi, y); x <= x1; x++) { const i = y * N + x; if (rot[i] > 0) rot[i] = Math.max(0, rot[i] - h * rot[i] * (0.004 + 0.02 * B[i])); if (light[i] > 0) light[i] = Math.max(0, light[i] - h * light[i] * 0.011 - h * 0.0008);
      const good = rot[i] > 0.05 && wet[i] > 0.05 && warm[i] < 1.5, c = B[i], near = Math.max(B[i - 1], B[i + 1], B[i - N], B[i + N]); if (c > 0.001) cap[i] = clamp(c + h * (good ? 0.24 * c * (1 - c) * Math.min(1, rot[i] * 1.6 + 0.3) : -0.05 * c - 0.002), 0, 1); if (good && near > 0.3 && c < 0.05) cap[i] += h * 0.03 * near; if (good && c < 0.02 && rot[i] > 0.35 && d.get() < h * 0.012) cap[i] = 0.06;
      if (moss[i] > 0.001 || (light[i] > 0.12 && wet[i] > 0.05)) { const m = moss[i], ok = light[i] > 0.1 && wet[i] > 0.04; moss[i] = clamp(m + h * (ok ? 0.14 * (m + 0.03) * (1 - m) : -0.03 * m - 0.002), 0, 1); if (ok && m > 0.82 && d.get() < h * 0.006 && this.roots.length < 30) { const [x, y_] = this.place(i); if (this.roots.every(o => Math.hypot(o.x - x, o.y - y_) > 150) && !this.stone(x, y_, 30)) { this.roots.push({ x, y: y_, r: 20, rate: 30, sap: 0, grows: 260, s: d.int(9999) }); this.news.push({ k: 'root', x, y: y_ }); } } } }
    for (const r of this.roots) { if (r.grows && r.rate < r.grows) { r.rate = Math.min(r.grows, r.rate + h * 9); r.r = 16 + Math.sqrt(r.rate) * 1.1; } const dry = 0.55 + 0.45 * Math.min(1, this.at('wet', r.x, r.y) * 4); r.sap = Math.min(r.rate * this.keep * this.thin, r.sap + r.rate * dry * h * this.thin); }
  }
  // how much there is to eat here, in loads
  food(i) { return this.sweet[i] * 90 + this.cap[i] * 34 + this.moss[i] * 22; }
  // what it is like to live here, each about 0 to 1
  air(x, y) { return { wet: Math.min(1, this.at('wet', x, y)), warm: Math.min(1, this.at('warm', x, y)), dead: Math.min(1, this.at('rot', x, y) + this.at('cap', x, y) * 0.6), sweet: Math.min(1, this.at('sweet', x, y) + this.at('moss', x, y)), metal: Math.min(1, this.at('metal', x, y)), light: Math.min(1, this.at('light', x, y)) }; }
  // the fields, in 64 steps each, packed: a byte below 128 is a run of the next one, above it that many bytes as they are
  save() { const pack = G => { let s = '', lit = []; const q = new Uint8Array(N * N), out = () => { for (let i = 0; i < lit.length; i += 128) { const l = lit.slice(i, i + 128); s += String.fromCharCode(127 + l.length, ...l); } lit = []; }; for (let i = 0; i < q.length; i++) q[i] = Math.round(Math.sqrt(Math.min(1, G[i] / 4)) * 85); for (let i = 0; i < q.length;) { let n = 1; while (i + n < q.length && q[i + n] === q[i] && n < 127) n++; if (n > 2) { out(); s += String.fromCharCode(n, q[i]); } else for (let k = 0; k < n; k++) lit.push(q[i]); i += n; } out(); return btoa(s); }; return { seed: this.seed, hours: this.hours, thin: this.thin, keep: this.keep, dice: this.dice.s, p: 2, g: KINDS.map(k => pack(this[k])), roots: this.roots.map(r => [r.x, r.y, r.r, r.rate, r.sap, r.grows || 0, r.s].map(v => Math.round(v * 10) / 10)) }; }
  static load(o) { const g = new Ground(o.seed); g.hours = o.hours; g.thin = o.thin ?? 1; g.keep = o.keep ?? 3; g.dice.s = o.dice; KINDS.forEach((k, n) => { const s = atob(o.g[n]), G = g[k]; let i = 0; if (o.p === 2) { for (let p = 0; p < s.length;) { const n = s.charCodeAt(p++); if (n < 128) { const v = (s.charCodeAt(p++) / 85) ** 2 * 4; for (let q = n; q > 0; q--) G[i++] = v; } else for (let q = n - 127; q > 0; q--) G[i++] = (s.charCodeAt(p++) / 85) ** 2 * 4; } } else for (let p = 0; p < s.length; p += 2) { const v = (s.charCodeAt(p) / 255) ** 2 * 4; for (let q = s.charCodeAt(p + 1); q > 0; q--) G[i++] = v; } }); g.roots = o.roots.map(([x, y, r, rate, sap, grows, s]) => ({ x, y, r, rate, sap, grows, s })); return g; }
}
export { hash };
