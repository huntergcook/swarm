// The second pen. It takes the same drawings as bugs.js, untouched, and carves them instead of filling them in: every egg
// becomes a dome, every limb a jointed tube with a height at each joint, every white mark a cut. What comes out is two small
// pictures per step of the walk, with no light in them at all:
//   s0: which way the surface faces (x, y), how high its top is, how high its underside is
//   s1: white or black, covered or not, how deep in a crevice it lies, which layer it belongs to (1 = glass: an eye)
// It runs in a worker of its own (see build.mjs), so carving never holds up the game. light.js puts the light on.

const BOX = 1.9, HIGH = 0.5; // width of the picture in body lengths; the height that 255 stands for
const SHEET = Math.fround(0.36), OVER_SHEET = Math.fround(0.33);
const MID = 0.125, SQUASH = 0.62; // how high a body is carried, and how much flatter than round it is

class Block {
  constructor(n) {
    this.n = n; this.k = n / BOX; this.Z = new Float32Array(n * n); this.B = new Float32Array(n * n).fill(9); this.L = new Uint8Array(n * n); this.P = new Float32Array(n * n); this.add = new Float32Array(n * n); this.keep = new Uint8Array(n * n);
    this.c = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true }); this.c.setTransform(this.k, 0, 0, this.k, n / 2, n / 2);
  }
  // f gets each pixel within r of the box a..b (already in pixels)
  each(x0, y0, x1, y1, f) { const n = this.n, a = Math.max(0, Math.floor(x0)), b = Math.min(n - 1, Math.ceil(x1)), c = Math.max(0, Math.floor(y0)), d = Math.min(n - 1, Math.ceil(y1)); for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) f(x + 0.5, y + 0.5, y * n + x); }
  // Only one slab can be kept for each point: where a leg passes well above something else, the leg is kept, and if that something is a wing, a note of it (OVER_SHEET).
  put(i, top, under, layer, card) {
    const { Z, B, P, L } = this; if (layer && !L[i]) { Z[i] = Math.max(top, P[i] === SHEET ? 0 : Z[i]); B[i] = Math.min(B[i], under); L[i] = 1; P[i] = card; return; } if (!layer && L[i]) return;
    if (!layer && P[i] && under > Z[i] + 0.004) { const sheet = P[i] === SHEET || P[i] === OVER_SHEET; Z[i] = top; B[i] = under; P[i] = sheet ? OVER_SHEET : card; return; } if (!layer && P[i] && top < B[i] - 0.004) return;
    Z[i] = Math.max(Z[i], top); B[i] = Math.min(B[i], under); P[i] = Math.max(P[i], card);
  }
  // a tube through [x, y, width, height] joints, given in pixels and body lengths
  tube(q, layer, card) {
    const k = this.k; for (let j = 1; j < q.length; j++) {
      const [ax, ay, aw, az] = q[j - 1], [bx, by, bw, bz] = q[j], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-6, R = Math.max(aw, bw) / 2 * k + 1;
      this.each(Math.min(ax, bx) - R, Math.min(ay, by) - R, Math.max(ax, bx) + R, Math.max(ay, by) + R, (x, y, i) => { const t = clamp01(((x - ax) * dx + (y - ay) * dy) / L), r = Math.max((aw + (bw - aw) * t) / 2, 0.55 / k), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) / k; if (d < r + 0.5 / k) { const h = Math.sqrt(Math.max(0, r * r - d * d)), z = az + (bz - az) * t; this.put(i, z + h, z - h, layer, card); } });
    }
  }
  // blow a flat shape up like a cushion: the smooth surface that is zero on its outline (a Poisson problem), square-rooted, so a circle gives a ball
  swell(mask, x0, y0, w, h) {
    let levels = [{ m: mask, w, h }]; while (Math.min(levels[0].w, levels[0].h) > 24) { const a = levels[0], W = a.w >> 1, H = a.h >> 1, m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * a.w + x * 2; m[y * W + x] = a.m[i] + a.m[i + 1] + a.m[i + a.w] + a.m[i + a.w + 1] > 2 ? 1 : 0; } levels.unshift({ m, w: W, h: H }); }
    let u = null; levels.forEach((l, n) => { const v = new Float32Array(l.w * l.h), cell = Math.pow(2, levels.length - 1 - n), f = 4 * cell * cell; if (u) { const p = levels[n - 1]; for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (l.m[y * l.w + x]) { const X = Math.min(p.w - 1.001, Math.max(0, x / 2 - 0.25)), Y = Math.min(p.h - 1.001, Math.max(0, y / 2 - 0.25)), i = Math.floor(Y) * p.w + Math.floor(X), a = X % 1, b = Y % 1; v[y * l.w + x] = (u[i] * (1 - a) + u[i + 1] * a) * (1 - b) + (u[i + p.w] * (1 - a) + u[i + p.w + 1] * a) * b; } }
      const turns = n ? 14 : 80, o = n ? 1.3 : 1.6; for (let t = 0; t < turns; t++) for (let red = 0; red < 2; red++) for (let y = 1; y < l.h - 1; y++) for (let x = 1 + ((y + red) & 1); x < l.w - 1; x += 2) { const i = y * l.w + x; if (l.m[i]) v[i] += o * ((v[i - 1] + v[i + 1] + v[i - l.w] + v[i + l.w] + f) / 4 - v[i]); } u = v; }); return u;
  }
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

// stands in for the canvas: keeps the paths, and carves where the canvas would fill
class Chisel {
  constructor(block, ink) { this.b = block; this.c = block.c; this.inkC = ink; this.isInk = true; this.alpha = 1; }
  set fillStyle(v) { this.isInk = v === this.inkC; } set strokeStyle(v) { this.isInk = v === this.inkC; } set globalAlpha(v) { this.alpha = v; } get globalAlpha() { return this.alpha; }
  set lineWidth(v) { this.c.lineWidth = v; } get lineWidth() { return this.c.lineWidth; } set lineCap(v) { this.c.lineCap = v; } set lineJoin(v) { this.c.lineJoin = v; }
  mask(how) { const { c } = this, n = this.b.n; c.save(); const t = c.getTransform(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n); c.setTransform(t); c.fillStyle = c.strokeStyle = '#000'; how === 'stroke' ? c.stroke() : c.fill(); c.restore(); return c.getImageData(0, 0, n, n).data; }
  fill() { if (this.isInk) this.pen.solid(this.mask('fill')); } stroke() { if (this.isInk) this.pen.thread(this.mask('stroke')); }
}
for (const m of ['save', 'restore', 'scale', 'rotate', 'translate', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'getTransform']) Chisel.prototype[m] = function (...a) { return this.c[m](...a); };

class CarvePen extends Pen {
  constructor(block, ink, pale, walk, px, k) { const x = new Chisel(block, ink); super(x, ink, pale, walk, px, k); x.pen = this; this.b = block; this.z = MID; this.layer = 0; this.card = 0.42; this.cut = false; }
  at(x, y) { const t = this.x.getTransform(); return [t.a * x + t.c * y + t.e, t.b * x + t.d * y + t.f]; }
  pale() { this.cut = true; return super.pale(); }
  low(x, y) { const [u, v] = this.at(x, y), n = this.b.n, i = Math.floor(v) * n + Math.floor(u); return this.b.L[i] ? this.b.Z[i] : 0; }
  // a dome on whatever is there already: what sits in a cell, a pupil, a facet
  bead(cx, cy, rx, ry, a, high) { const b = this.b, [x, y] = this.at(cx, cy), t = this.x.getTransform(), g = Math.atan2(t.b, t.a) + a * Math.sign(t.a * t.d - t.b * t.c), c = Math.cos(g), s = Math.sin(g), R = Math.max(rx, ry) * b.k + 1; b.each(x - R, y - R, x + R, y + R, (X, Y, i) => { const u = ((X - x) * c + (Y - y) * s) / (rx * b.k), v = ((Y - y) * c - (X - x) * s) / (ry * b.k), q = u * u + v * v; if (q < 1) { b.add[i] = Math.max(b.add[i], high * Math.sqrt(1 - q)); b.keep[i] |= 1; } }); }
  egg(cx, cy, rx, ry = rx, a = 0) {
    if (!this.x.isInk) return; const small = Math.max(rx, ry) < 0.06; if (this.cut && small && this.low(cx, cy)) return this.bead(cx, cy, rx, ry, a, Math.min(rx, ry) * 0.55);
    const b = this.b, [x, y] = this.at(cx, cy), t = this.x.getTransform(), g = Math.atan2(t.b, t.a) + a * Math.sign(t.a * t.d - t.b * t.c), c = Math.cos(g), s = Math.sin(g), R = Math.max(rx, ry) * b.k + 1, high = Math.min(rx, ry) * SQUASH * 1.05, body = Math.min(rx, ry) > 0.032 ? 1 : 0; if (body) this.card = Math.min(0.78, this.card + 0.05);
    b.each(x - R, y - R, x + R, y + R, (X, Y, i) => { const u = ((X - x) * c + (Y - y) * s) / (rx * b.k), v = ((Y - y) * c - (X - x) * s) / (ry * b.k), q = u * u + v * v; if (q < 1.02) { const h = high * Math.sqrt(Math.max(0, 1 - q)); b.put(i, this.z + h, Math.max(0.03, this.z - h * 0.7), body, body ? this.card : 0.3); } });
  }
  // any other black shape
  solid(d) {
    const b = this.b, n = b.n; let x0 = n, y0 = n, x1 = 0, y1 = 0, area = 0; for (let i = 0; i < n * n; i++) if (d[i * 4 + 3] > 127) { const x = i % n, y = (i / n) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; area++; } if (!area) return;
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); const w = Math.min(n, x1 + 3) - x0, h = Math.min(n, y1 + 3) - y0, m = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = d[((y + y0) * n + x + x0) * 4 + 3] > 127 ? 1 : 0;
    const u = b.swell(m, x0, y0, w, h), body = area > b.k * b.k * 0.012 ? 1 : 0; if (body) this.card = Math.min(0.78, this.card + 0.05); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { const q = SQUASH * Math.sqrt(Math.max(0, u[y * w + x])) / b.k * (body ? 0.92 : 1.1); b.put((y + y0) * n + x + x0, this.z + q, Math.max(0.03, this.z - q * 0.7), body, body ? this.card : 0.3); }
  }
  thread(d) { const b = this.b, n = b.n; for (let i = 0; i < n * n; i++) if (d[i * 4 + 3] > 127) { if (b.L[i]) b.keep[i] |= 1; else b.put(i, this.z + 0.012, this.z - 0.012, 0, 0.3); } }
  tube(q, card = 0.3) { this.b.tube(q.map(([x, y, w, z]) => [...this.at(x, y), w, z ?? this.z]), 0, card); }
  limb(...q) { if (this.x.isInk) this.tube(q); }
  line(w, ...p) { if (!this.x.isInk) return; if (this.low(p[0], p[1])) return super.line(w, ...p); const q = []; for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1], this.w(w)]); this.tube(q); }
  bow(w, ax, ay, cx, cy, bx, by) { if (this.x.isInk) super.bow(w, ax, ay, cx, cy, bx, by); }
  poly(...p) { if (this.x.isInk) super.poly(...p); }
  ring(...a) { if (this.x.isInk) super.ring(...a); }
  hex(...a) { if (this.x.isInk) super.hex(...a); }
  // horns rise, tails and tentacles come down to the ground
  whip(ax, ay, cx, cy, bx, by, w, end = 0, n = 9) {
    const up = this.lift ?? (bx > 0.38 && Math.hypot(bx, by) > Math.hypot(ax, ay) ? [this.z, this.z + 0.08, this.z + 0.12] : [this.z, this.z + 0.02, 0.035]), q = []; for (let i = 0; i <= n; i++) { const t = i / n, g = 1 - t; q.push([g * g * ax + 2 * g * t * cx + t * t * bx, g * g * ay + 2 * g * t * cy + t * t * by, w + (end - w) * t, g * g * up[0] + 2 * g * t * up[1] + t * t * up[2]]); } if (this.x.isInk) this.tube(q); return q;
  }
  thorn(ax, ay, a, len, w) { if (!this.x.isInk) return; const z = this.z + 0.004, rise = this.flatThorn ? 0 : len * 0.35; this.tube([[ax, ay, w, z], [ax + Math.cos(a) * len, ay + Math.sin(a) * len, 0.004, z + rise]]); }
  leaf(ax, ay, a, len, w) { if (!this.x.isInk) return; const c = Math.cos(a) * len, s = Math.sin(a) * len, z = this.z; this.tube([[0, 0.7], [0.22, 1.4], [0.45, 1.62], [0.72, 1.0], [1, 0.1]].map(([u, k], i) => [ax + c * u, ay + s * u, w * k, z + 0.012 * Math.sin(u * 3)]), 0.32); }
  arms(n, from, len, o = {}) { const was = this.lift; this.lift = [MID, 0.17, 0.03]; const z = this.z; super.arms(n, from, len, o); this.lift = was; this.z = z; }
  feelers(...a) { const z = this.z, was = this.lift; this.z = MID + 0.03; this.lift = [this.z, this.z + 0.05, this.z + 0.02]; super.feelers(...a); this.z = z; this.lift = was; }
  jaws(...a) { const z = this.z; this.z = MID - 0.02; this.flatThorn = true; super.jaws(...a); this.z = z; this.flatThorn = false; }
  // hip, knee, ankle, foot: the same place on the ground as in the drawing, now with the knee in the air
  leg(hx, hy, deg, reach, side, i, o = {}) {
    const c = ((this.walk / TAU + ((i + (side > 0 ? 0 : 1)) & 1) * 0.5) % 1 + 1) % 1, A = o.stride ?? 0.13, t = c < 0.55 ? c / 0.55 : (c - 0.55) / 0.45, off = c < 0.55 ? A * (1 - 2 * t) : A * (2 * t * t * (3 - 2 * t) - 1), a = deg * RAD, long = reach * (c < 0.55 ? 1 : 1 + 0.07 * Math.sin(t * Math.PI)), air = c < 0.55 ? 0 : 0.05 * Math.sin(t * Math.PI);
    const fx = hx + Math.cos(a) * long + off, fy = hy + Math.sin(a) * long, b = (90 + (deg - 90) * (o.bend ?? 0.3)) * RAD, kx = hx + Math.cos(b) * reach * 0.5 + off * 0.3, ky = hy + Math.sin(b) * reach * 0.5, w = o.w ?? 0.055, ax = kx + (fx - kx) * 0.66, ay = ky + (fy - ky) * 0.74, hip = MID - 0.01, knee = MID + 0.03 + 0.24 * reach + air * 0.5, ank = 0.035 + air;
    this.tube([[hx, hy, w * 0.85, hip], [(hx + kx) / 2, (hy + ky) / 2, w * 1.15, (hip + knee) / 2 + 0.012], [kx, ky, w * 0.8, knee]]); this.tube([[kx, ky, w * 0.86, knee], [ax, ay, w * 0.42, ank]]); this.tube([[ax, ay, w * 0.42, ank], [fx, fy, w * 0.26, 0.012 + air]]);
    const g0 = Math.atan2(fy - ay, fx - ax); for (const s of [0.7, -0.7]) this.tube([[fx, fy, 0.012, 0.01 + air], [fx + Math.cos(g0 + s) * 0.03, fy + Math.sin(g0 + s) * 0.03, 0.01, 0.006 + air]]);
    if (this.rank >= 1 || o.spurs) { const g = Math.atan2(ay - ky, ax - kx), n = 1 + Math.min(3, this.rank), z = this.z; for (let k = 1; k <= n; k++) { const u = k / (n + 1); this.z = knee + (ank - knee) * u; this.thorn(kx + (ax - kx) * u, ky + (ay - ky) * u, g - (deg > 88 ? -1 : 1) * 0.9, 0.05, 0.022); } this.z = z; }
    return [kx, ky, fx, fy];
  }
  // a thin sheet over the back, a little domed, with the veins standing up from it
  wing(hx, hy, len, w, deg, beat = 0.05) {
    const { x, b } = this, c = b.c, a = (deg + Math.sin(this.walk * 2) * beat * 57) * RAD; x.save(); x.translate(hx, hy); x.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.3, -w * 0.9, len * 0.85, -w * 1.25, len, -w * 0.1); c.bezierCurveTo(len * 0.98, w * 0.8, len * 0.45, w, 0, 0); const d = x.mask('fill'), n = b.n, o = c.getTransform(), k2 = b.k * b.k; x.restore();
    this.sheets = (this.sheets || 0) + 1; for (let i = 0; i < n * n; i++) if (d[i * 4 + 3] > 90) { const X = i % n + 0.5 - o.e, Y = Math.floor(i / n) + 0.5 - o.f, u = (X * o.a + Y * o.b) / k2 / len, v = (X * o.c + Y * o.d) / k2 / w, z = MID - 0.02 + 0.055 * u + 0.012 * Math.cos(v * 2.2) + 0.007 * Math.cos(v * 11); if (!b.L[i] && z > b.Z[i]) { b.Z[i] = z; b.B[i] = Math.min(b.B[i], z - 0.028); b.P[i] = SHEET; } }
  }
  // eyes stand out from the head
  eye(ex, ey, r) { this.both(() => { this.glass(ex, ey, r * 1.22, r * 0.8, 0.6, r * 0.55); }); }
  glass(cx, cy, rx, ry, a, high, card = 1) { this.bead(cx, cy, rx, ry, a, high); const b = this.b, [x, y] = this.at(cx, cy), t = this.x.getTransform(), g = Math.atan2(t.b, t.a) + a * Math.sign(t.a * t.d - t.b * t.c), c = Math.cos(g), s = Math.sin(g), R = Math.max(rx, ry) * b.k + 1; b.each(x - R, y - R, x + R, y + R, (X, Y, i) => { const u = ((X - x) * c + (Y - y) * s) / (rx * b.k), v = ((Y - y) * c - (X - x) * s) / (ry * b.k); if (u * u + v * v < 1) { b.keep[i] = 3; b.P[i] = card; } }); }
  orb(cx, cy, r) { this.glass(cx, cy, r, r, 0, r * 0.5, 0.92); }
}

// 1 well inside a mark, a half on its edge: the mask, blurred three times over r pixels
function dips(m, n, r) { let a = Float32Array.from(m), b = new Float32Array(n * n); const w = 2 * r + 1; for (let t = 0; t < 3; t++) { for (const [step, line] of [[1, n], [n, 1]]) { for (let y = 0; y < n; y++) { let s = 0; const at = i => i < 0 || i >= n ? 0 : a[y * line + i * step]; for (let i = -r; i < r; i++) s += at(i); for (let i = 0; i < n; i++) { s += at(i + r); b[y * line + i * step] = s / w; s -= at(i - r); } } [a, b] = [b, a]; } } return a; }
// the drawing is a hair wider than the carving in places: those pixels take after their nearest neighbour
function spread(F, P, Z, B, n) { let todo = []; for (let i = 0; i < n * n; i++) if (F[i * 4 + 3] > 8 && !P[i]) todo.push(i); for (let t = 0; t < 12 && todo.length; t++) { const got = [], left = []; for (const i of todo) { let j = -1; for (const q of [i - 1, i + 1, i - n, i + n]) if (q >= 0 && q < n * n && P[q]) { j = q; break; } j < 0 ? left.push(i) : got.push([i, Z[j], B[j], P[j]]); } if (!got.length) break; for (const [i, z, b, p] of got) { Z[i] = z; B[i] = b; P[i] = p; } todo = left; } for (const i of todo) { Z[i] = MID; B[i] = MID - 0.02; P[i] = 0.3; } }

// one step of the walk. Returns { s0, s1 }: RGBA bytes, n x n
function carve(name, walk, n) {
  const px = n <= 128 ? 24 : n <= 256 ? 90 : 170, ink = '#000', pale = '#fff', [kind, ...all] = name.split('~'), base = BUGS[kind] || BUGS.drone, grown = grownBy(name), fit = fitOf(kind, grown), marks = all.filter(m => !/^lv\d/.test(m));
  // black, white and outline come straight from the drawing the game has today, so the two always line up
  const f = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true }); f.setTransform(n / BOX, 0, 0, n / BOX, n / 2, n / 2); drawBug(f, name, walk, ink, pale, px); const F = f.getImageData(0, 0, n, n).data;
  const block = new Block(n), p = new CarvePen(block, ink, pale, walk, px, grown), x = p.x, b = base.form ? { ...base, ...base.form(p) } : base; block.c.scale(fit, fit); block.k *= fit; for (const m of marks) if (UNDER[m]) { p.ink(); UNDER[m](x, b, walk); }
  p.ink(); p.cut = false; base.art(p, b); for (const [ex, ey, r] of b.eyes || []) p.eye(ex, ey, r); (b.big || []).forEach(([ex, ey, r]) => p.orb(ex, ey, r));
  const { Z, B, P, add, keep } = block, N = n * n, k = n / BOX, cut = new Uint8Array(N); spread(F, P, Z, B, n); for (let i = 0; i < N; i++) cut[i] = keep[i] < 2 && ((F[i * 4 + 3] > 127 && F[i * 4] > 127 && P[i] !== SHEET && P[i] !== OVER_SHEET) || keep[i] & 1) ? 1 : 0;
  const deep = dips(cut, n, Math.max(1, Math.round(k * 0.0045))); for (let i = 0; i < N; i++) { if (cut[i]) Z[i] = Math.max(0.02, Z[i] - 0.05 * Math.max(0, deep[i] - 0.45)); if (add[i]) Z[i] += add[i]; } // white is what is cut into it
  return finish(F, Z, B, P, n);
}
// heights to facings, and how shut in every point is; then pack it all into bytes
function finish(F, Z, B, P, n) {
  const N = n * n, k = n / BOX;
  soften(Z, P, n);
  // how shut in a point is: compare it with what stands round it, near and further off
  const shut = new Float32Array(N), dirs = Array.from({ length: 12 }, (_, i) => [Math.cos(i * TAU / 12), Math.sin(i * TAU / 12)]), far = [0.012, 0.028, 0.055, 0.1].map(v => v * k); for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) { const i = y * n + X; if (!P[i]) continue; let sum = 0; for (const [c, s] of dirs) { let up = 0; for (const r of far) { const u = Math.round(X + c * r), v = Math.round(y + s * r); if (u < 0 || v < 0 || u >= n || v >= n) continue; const q = (Z[v * n + u] - Z[i]) / (r / k); if (q > up) up = q; } sum += up / Math.sqrt(1 + up * up); } shut[i] = 1 - sum / dirs.length; }
  const s0 = new Uint8Array(N * 4), s1 = new Uint8Array(N * 4), z = (i, j) => P[j] ? Z[j] : Z[i];
  for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) {
    const i = y * n + X, o = i * 4, l = X ? i - 1 : i, r = X < n - 1 ? i + 1 : i, u = y ? i - n : i, d = y < n - 1 ? i + n : i, gx = -(z(i, r) - z(i, l)) * k / 2, gy = -(z(i, d) - z(i, u)) * k / 2, m = 1 / Math.sqrt(1 + gx * gx + gy * gy);
    s0[o] = 128 + 127 * gx * m; s0[o + 1] = 128 + 127 * gy * m; s0[o + 2] = Math.min(255, (P[i] ? Z[i] : 0) / HIGH * 255); s0[o + 3] = P[i] ? Math.min(255, Math.max(0, B[i]) / HIGH * 255) : 255;
    s1[o] = F[o]; s1[o + 1] = F[o + 3]; s1[o + 2] = shut[i] * 255; s1[o + 3] = Math.min(1, P[i]) * 255;
  }
  bleed(s0, s1, n); return { s0, s1 };
}
// takes the stair-steps out of the cuts
function soften(Z, P, n) { const w = Z.slice(); for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; if (!P[i]) continue; let s = w[i] * 4, k = 4; for (const [j, g] of [[i - 1, 2], [i + 1, 2], [i - n, 2], [i + n, 2], [i - n - 1, 1], [i - n + 1, 1], [i + n - 1, 1], [i + n + 1, 1]]) if (P[j] && Math.abs(w[j] - w[i]) < 0.05) { s += w[j] * g; k += g; } Z[i] = s / k; } }
// colour just outside the outline is the colour just inside it, or the edges go grey when the picture is made small
function bleed(s0, s1, n) { for (let t = 0; t < 7; t++) { const was = s1.slice(), w0 = s0.slice(); for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = (y * n + x) * 4; if (was[i + 3]) continue; for (const j of [i - 4, i + 4, i - n * 4, i + n * 4]) if (was[j + 3]) { s0[i] = w0[j]; s0[i + 1] = w0[j + 1]; s0[i + 2] = w0[j + 2]; s0[i + 3] = w0[j + 3]; s1[i] = was[j]; s1[i + 2] = was[j + 2]; s1[i + 3] = was[j + 3]; break; } } } }

// name, size and an id come in; eight steps of the walk go out one by one
if (typeof document === 'undefined') onmessage = e => { const { id, name, n } = e.data; for (let i = 0; i < 8; i++) { const { s0, s1 } = carve(name, i / 8 * TAU, n); postMessage({ id, i, s0, s1 }, [s0.buffer, s1.buffer]); } };
