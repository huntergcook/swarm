// ---------------------------------------------------------------- art
// Every creature is drawn in code, facing +x, inside a box of roughly -90..90.
const TAU = Math.PI * 2;
const INK = '#2b1435';
const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, abs(rx), abs(ry), rot || 0, 0, TAU); }
function part(c, x, y, rx, ry, fill, hi, rot) {
  ell(c, x, y, rx, ry, rot); c.fillStyle = fill; c.fill();
  if (hi) {
    c.save(); ell(c, x, y, rx, ry, rot); c.clip();
    c.fillStyle = hi; ell(c, x + rx * 0.12, y - ry * 0.42, rx * 0.62, ry * 0.36, rot); c.globalAlpha *= 0.75; c.fill(); c.restore();
  }
  ell(c, x, y, rx, ry, rot); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
}
function line(c, pts, w, col) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.lineWidth = w; c.strokeStyle = col || INK; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
function curve(c, x0, y0, cx, cy, x1, y1, w, col) {
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1);
  c.lineWidth = w; c.strokeStyle = col || INK; c.lineCap = 'round'; c.stroke();
}
function legs(c, t, o) {
  const n = o.n || 3, L = o.len || 34, w = o.w || 5, x0 = o.x0 == null ? 14 : o.x0, x1 = o.x1 == null ? -14 : o.x1;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const f = n > 1 ? i / (n - 1) : 0.5, bx = lerp(x0, x1, f);
    const sw = sin(t * TAU + i * PI + (s > 0 ? PI : 0)) * (o.amp == null ? 0.22 : o.amp);
    const a = lerp(o.a0 == null ? 0.75 : o.a0, o.a1 == null ? 2.4 : o.a1, f) + sw;
    const k = L * (o.taper ? lerp(1, o.taper, f) : 1);
    const kx = bx + cos(a) * k * 0.55, ky = s * ((o.by || 8) + sin(a) * k * 0.62);
    const fx = bx + cos(a + (f < 0.5 ? -0.25 : 0.25)) * k * 1.15, fy = s * ((o.by || 8) + sin(a) * k * 1.12);
    line(c, [bx, s * (o.by || 8) * 0.6, kx, ky, fx, fy], w);
  }
}
function wing(c, x, y, len, wid, ang, fill, vein) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-len * 0.3, -wid, -len, -wid * 0.9, -len, 0); c.bezierCurveTo(-len, wid * 0.5, -len * 0.35, wid * 0.5, 0, 0);
  c.fillStyle = fill; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  if (vein) { line(c, [-4, 0, -len * 0.85, -wid * 0.25], 2, vein); line(c, [-len * 0.3, -wid * 0.1, -len * 0.75, wid * 0.15], 2, vein); }
  c.restore();
}
function insect(c, t, o) {
  if (o.legs !== null) legs(c, t, o.legs || {});
  if (o.under) o.under(c, t);
  const A = o.abd, T = o.tho, H = o.head;
  if (A) {
    part(c, A.x, 0, A.rx, A.ry, A.f, A.h);
    if (A.bands) { c.save(); ell(c, A.x, 0, A.rx - 2, A.ry - 2); c.clip(); for (let i = 0; i < A.bands; i++) { const bx = A.x - A.rx + (A.rx * 2) * ((i + 0.7) / (A.bands + 0.4)); curve(c, bx, -A.ry, bx - 9, 0, bx, A.ry, A.bw || 5, A.bc || INK); } c.restore(); }
    if (A.spots) for (const p of A.spots) { ell(c, A.x + p[0] * A.rx, p[1] * A.ry, p[2], p[2]); c.fillStyle = A.sc || '#fff3'; c.fill(); }
  }
  if (T) part(c, T.x, 0, T.rx, T.ry, T.f, T.h);
  if (o.mid) o.mid(c, t);
  if (H) {
    if (o.ant) for (const s of [-1, 1]) curve(c, H.x + H.rx * 0.6, s * 5, H.x + H.rx + o.ant * 0.5, s * (6 + o.ant * 0.2 + sin(t * TAU) * 2), H.x + H.rx + o.ant * 0.8, s * (o.ant * 0.55 + sin(t * TAU + s) * 3), 3.5);
    if (o.mand) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(H.x + H.rx * 0.5, s * H.ry * 0.7); c.quadraticCurveTo(H.x + H.rx + o.mand * 0.9, s * (H.ry + 2), H.x + H.rx + o.mand, s * (2 + 3 * abs(sin(t * PI)))); c.quadraticCurveTo(H.x + H.rx + o.mand * 0.4, s * H.ry * 0.5, H.x + H.rx * 0.7, s * 2); c.fillStyle = o.mandc || '#5b2a3a'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
    part(c, H.x, 0, H.rx, H.ry, H.f, H.h);
    const e = o.eye || 3.6; for (const s of [-1, 1]) { ell(c, H.x + H.rx * 0.35, s * H.ry * 0.55, e, e); c.fillStyle = o.eyec || '#fff1c9'; c.fill(); c.lineWidth = 2; c.stroke(); }
  }
  if (o.over) o.over(c, t);
}
function blobPath(c, x, y, r, wob, n, ph) {
  c.beginPath(); const p = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU; const q = r * (1 + wob * sin(i * 2.7 + ph) * 0.6 + wob * sin(i * 1.3 - ph * 0.7) * 0.4); p.push([x + cos(a) * q, y + sin(a) * q]); }
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!i) { const z = p[n - 1]; c.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } c.quadraticCurveTo(a[0], a[1], mx, my); }
  c.closePath();
}
// brain-like mass for the "mind" tiers
function mind(c, t, o) {
  const pulse = 1 + 0.03 * sin(t * TAU);
  for (let i = 0; i < o.tend; i++) { const a = i / o.tend * TAU + 0.2, l = o.r + 20 + 6 * sin(t * TAU + i * 1.7); curve(c, cos(a) * o.r * 0.8, sin(a) * o.r * 0.8, cos(a + 0.35) * l * 0.95, sin(a + 0.35) * l * 0.95, cos(a + 0.1) * l * 1.12, sin(a + 0.1) * l * 1.12, 5); }
  c.save(); c.scale(pulse, pulse);
  blobPath(c, 0, 0, o.r, 0.07, 12, o.seed || 1); c.fillStyle = o.f; c.fill(); c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke();
  c.save(); blobPath(c, 0, 0, o.r - 2, 0.07, 12, o.seed || 1); c.clip();
  c.fillStyle = o.h; c.globalAlpha = 0.7; ell(c, o.r * 0.1, -o.r * 0.5, o.r * 0.7, o.r * 0.35); c.fill(); c.globalAlpha = 1;
  line(c, [-o.r, 0, o.r, 0], 4, o.d);
  for (let i = 0; i < o.folds; i++) for (const s of [-1, 1]) { const x = lerp(-o.r * 0.75, o.r * 0.6, i / max(1, o.folds - 1)); curve(c, x, s * 3, x + 14, s * o.r * 0.42, x - 2, s * o.r * 0.78, 4, o.d); }
  c.restore();
  if (o.spark) for (let i = 0; i < o.spark; i++) { const k = (t + i / o.spark) % 1, a = i * 2.4 + 0.6; ell(c, cos(a) * o.r * 0.55 * k * 1.6, sin(a) * o.r * 0.55 * k * 1.6, 4 * (1 - k) + 1.5, 4 * (1 - k) + 1.5); c.fillStyle = '#fff4b8'; c.fill(); }
  c.restore();
  if (o.sat) for (let i = 0; i < o.sat; i++) { const a = i / o.sat * TAU + t * TAU / o.sat, R = o.r + 21; part(c, cos(a) * R, sin(a) * R, 9, 9, o.sf || '#ffd772', '#fff3c4'); }
}
function neuron(c, x, y, r, arms, f, h, t, seed) {
  const R = rng(seed);
  for (let i = 0; i < arms; i++) {
    const a = i / arms * TAU + R() * 0.5, l = r * (2 + R() * 0.7), bx = x + cos(a + 0.18) * l * 0.62, by = y + sin(a + 0.18) * l * 0.62;
    curve(c, x, y, x + cos(a) * l * 0.35, y + sin(a) * l * 0.35, bx, by, 6); line(c, [bx, by, x + cos(a - 0.12) * l, y + sin(a - 0.12) * l], 4); line(c, [bx, by, x + cos(a + 0.5) * l * 0.95, y + sin(a + 0.5) * l * 0.95], 4);
    const k = (t + i / arms) % 1; ell(c, lerp(x, bx, k), lerp(y, by, k), 3.4, 3.4); c.fillStyle = '#fff0a8'; c.fill();
  }
  part(c, x, y, r, r * 0.92, f, h);
}
function meatChunk(c, r, seed) {
  const R = rng(seed || 3); blobPath(c, 0, 0, r, 0.16, 9, R() * 6); c.fillStyle = '#c93a4c'; c.fill(); c.lineWidth = max(2, r * 0.13); c.strokeStyle = INK; c.stroke();
  c.save(); blobPath(c, 0, 0, r * 0.94, 0.16, 9, R() * 6); c.clip(); curve(c, -r, -r * 0.2, 0, -r * 0.7, r, -r * 0.1, r * 0.18, '#f3b6a8'); curve(c, -r, r * 0.45, 0, r * 0.1, r, r * 0.55, r * 0.14, '#e88d86'); c.restore();
}
function gem(c, x, y, h, w, f, hi, lo) {
  c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y - h * 0.45); c.lineTo(x + w * 0.8, y + h * 0.5); c.lineTo(x, y + h * 0.7); c.lineTo(x - w * 0.8, y + h * 0.5); c.lineTo(x - w, y - h * 0.45); c.closePath(); c.fillStyle = f; c.fill();
  c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y - h * 0.45); c.lineTo(x + w * 0.8, y + h * 0.5); c.lineTo(x, y + h * 0.7); c.closePath(); c.fillStyle = lo; c.fill();
  c.beginPath(); c.moveTo(x, y - h); c.lineTo(x - w, y - h * 0.45); c.lineTo(x - w * 0.2, y - h * 0.3); c.closePath(); c.fillStyle = hi; c.fill();
  c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y - h * 0.45); c.lineTo(x + w * 0.8, y + h * 0.5); c.lineTo(x, y + h * 0.7); c.lineTo(x - w * 0.8, y + h * 0.5); c.lineTo(x - w, y - h * 0.45); c.closePath(); c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
}
function grub(c, t, f, h) {
  for (let i = 6; i >= 0; i--) { const x = -44 + i * 14, y = sin(t * TAU + i * 0.9) * 7, r = [12, 16, 19, 20, 19, 17, 14][i]; part(c, x, y, r * 0.82, r, f, i % 2 ? h : null); }
  const hy = sin(t * TAU + 6.3) * 7; part(c, 52, hy, 12, 11, '#b56a43', '#d99a6a'); for (const s of [-1, 1]) { ell(c, 57, hy + s * 5, 2.4, 2.4); c.fillStyle = INK; c.fill(); }
}
function mutPod(c, t, inner) {
  c.save(); const p = 1 + 0.025 * sin(t * TAU); c.scale(p, p);
  blobPath(c, 0, 0, 66, 0.05, 11, 2 + sin(t * TAU) * 0.2); c.fillStyle = '#e9c9f7'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.save(); c.scale(0.6, 0.6); inner(c, t); c.restore();
  curve(c, -44, -24, -34, -48, -8, -54, 6, '#fff'); c.restore();
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4; curve(c, cos(a) * 64, sin(a) * 64, cos(a + 0.2) * 78, sin(a + 0.2) * 78, cos(a) * 84, sin(a) * 84, 5, '#7b3fa3'); }
}
const S = {}; // name -> {k:kind, z:size in world units, v:speed, d:draw}
const sp = (n, k, z, v, d) => { S[n] = { k, z, v, d }; };

// meat chain
sp('drone', 'walk', 40, 26, (c, t) => insect(c, t, { legs: { len: 36 }, abd: { x: -30, rx: 25, ry: 18, f: '#b7472f', h: '#e27f52', bands: 3, bw: 4, bc: '#7c2622' }, tho: { x: 4, rx: 15, ry: 12, f: '#a23d2c', h: '#d87449' }, head: { x: 30, rx: 14, ry: 13, f: '#b7472f', h: '#e27f52' }, ant: 30, mand: 9 }));
sp('queen', 'walk', 66, 9, (c, t) => insect(c, t, { legs: { len: 32, x0: 32, x1: 8 }, abd: { x: -36, rx: 46, ry: 30, f: '#8a2f52', h: '#c8607d', bands: 5, bw: 5, bc: '#5a1d3c' }, tho: { x: 20, rx: 17, ry: 14, f: '#7a2848', h: '#b9526f' }, head: { x: 46, rx: 14, ry: 13, f: '#8a2f52', h: '#c8607d' }, ant: 28, mand: 8, over: (c) => { for (const s of [-1, 0, 1]) line(c, [42, s * 8, 34, s * 12], 5, '#ffcf5c'); } }));
sp('nest', 'still', 74, 0, (c, t) => { const p = [[-34, 18, 20], [0, 26, 23], [34, 16, 20], [-18, -8, 22], [18, -10, 22], [0, -32, 19]]; for (const [x, y, r] of p) { const b = 1 + 0.03 * sin(t * TAU + x); part(c, x, y, r * b, r * 1.12 * b, '#f1dfae', '#fffbe6'); ell(c, x + 2, y + 5, r * 0.34, r * 0.42); c.fillStyle = '#c0653f88'; c.fill(); } curve(c, -62, 34, 0, 72, 62, 32, 8, '#8b5a3c'); curve(c, -58, 42, 0, 78, 56, 42, 5); });
sp('greaterqueen', 'walk', 78, 8, (c, t) => insect(c, t, { legs: { len: 36, x0: 34, x1: 4, w: 6 }, abd: { x: -36, rx: 48, ry: 33, f: '#5b2a7a', h: '#9a62bd', bands: 5, bw: 6, bc: '#d9a23f' }, tho: { x: 22, rx: 20, ry: 17, f: '#4c2369', h: '#8751a8' }, head: { x: 50, rx: 15, ry: 14, f: '#5b2a7a', h: '#9a62bd' }, ant: 26, mand: 12, over: (c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(20, s * 14); c.lineTo(8, s * 34); c.lineTo(32, s * 15); c.fillStyle = '#d9a23f'; c.fill(); c.lineWidth = 3; c.stroke(); } } }));
sp('hive', 'still', 84, 0, (c, t) => { blobPath(c, 0, 0, 70, 0.05, 12, 1); c.fillStyle = '#a8662c'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); const h = 15.5; for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) { const x = (q + (r & 1 ? 0.5 : 0)) * h * 1.75, y = r * h * 1.52; if (x * x + y * y > 54 * 54) continue; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; c[i ? 'lineTo' : 'moveTo'](x + cos(a) * h * 0.92, y + sin(a) * h * 0.92); } c.closePath(); const g = 0.5 + 0.5 * sin(t * TAU + q * 1.7 + r * 2.3); c.fillStyle = g > 0.55 ? '#ffce5a' : '#5e2f22'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); } });
sp('hivequeen', 'walk', 88, 7, (c, t) => insect(c, t, { legs: { len: 40, n: 4, x0: 38, x1: 0, w: 6 }, abd: { x: -36, rx: 50, ry: 34, f: '#b3702a', h: '#f1b851', bands: 6, bw: 6, bc: '#5e2f22' }, tho: { x: 24, rx: 22, ry: 18, f: '#8c4a24', h: '#cf8a43' }, head: { x: 54, rx: 15, ry: 14, f: '#b3702a', h: '#f1b851' }, ant: 24, mand: 14, over: (c) => { c.beginPath(); c.moveTo(48, -14); c.lineTo(40, -22); c.lineTo(44, -6); c.lineTo(34, 0); c.lineTo(44, 6); c.lineTo(40, 22); c.lineTo(48, 14); c.closePath(); c.fillStyle = '#fff0b0'; c.fill(); c.lineWidth = 3; c.stroke(); } }));
sp('empress', 'walk', 96, 6, (c, t) => insect(c, t, { legs: { len: 40, n: 4, x0: 38, x1: -4, w: 6 }, under: (c) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = PI - s * (0.35 + i * 0.28); line(c, [-24, 0, -24 + cos(a) * 66, sin(a) * 58], 5, '#c93a4c'); part(c, -24 + cos(a) * 68, sin(a) * 60, 6, 6, '#ffcf5c'); } }, abd: { x: -32, rx: 46, ry: 32, f: '#9c1f3d', h: '#e25b62', bands: 5, bw: 5, bc: '#ffcf5c' }, tho: { x: 24, rx: 22, ry: 18, f: '#7c1833', h: '#c8455a' }, head: { x: 53, rx: 16, ry: 15, f: '#9c1f3d', h: '#e25b62' }, ant: 26, mand: 12, over: (c) => { for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) line(c, [48, sin(a) * 10, 48 - cos(a) * 20, sin(a) * 27], 5, '#ffcf5c'); } }));
sp('prophet', 'float', 82, 6, (c, t) => { for (let i = 0; i < 7; i++) { const s = (i - 3) / 3; curve(c, -20, s * 18, -52, s * 26 + sin(t * TAU + i) * 9, -80, s * 30 - sin(t * TAU + i) * 9, 5, '#7a4a9c'); } part(c, 4, 0, 44, 34, '#d58fc0', '#f7cfe4'); c.save(); ell(c, 4, 0, 42, 32); c.clip(); line(c, [-40, 0, 48, 0], 4, '#8d3f7e'); for (const s of [-1, 1]) for (const x of [-22, 2, 26]) curve(c, x, s * 3, x + 12, s * 15, x, s * 28, 4, '#8d3f7e'); c.restore(); for (const s of [-1, 1]) { ell(c, 40, s * 9, 5, 5); c.fillStyle = '#fff4b8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); } });
sp('goddess', 'still', 80, 0, (c, t) => neuron(c, 0, 0, 26, 7, '#4f8fa8', '#a5dbe0', t, 5));
sp('pantheon', 'still', 90, 0, (c, t) => { for (const [x, y, s] of [[-32, -20, 2], [34, -16, 7], [0, 32, 11]]) neuron(c, x, y, 17, 6, '#3f7f9a', '#9ed6db', t, s); });
sp('pantheon2', 'still', 96, 0, (c, t) => { const n = [[-48, -28], [0, -48], [48, -26], [52, 24], [4, 0], [-50, 22], [-14, 50], [28, 52]]; const l = [[0, 1], [1, 2], [2, 3], [4, 0], [4, 1], [4, 2], [4, 3], [4, 5], [5, 6], [6, 7], [7, 3], [4, 6], [0, 5]]; l.forEach(([a, b], i) => { line(c, [...n[a], ...n[b]], 5); const k = (t + i * 0.23) % 1; ell(c, lerp(n[a][0], n[b][0], k), lerp(n[a][1], n[b][1], k), 4, 4); c.fillStyle = '#fff0a8'; c.fill(); }); n.forEach(([x, y], i) => part(c, x, y, i === 4 ? 17 : 11, i === 4 ? 17 : 11, i === 4 ? '#e2914c' : '#3f7f9a', i === 4 ? '#ffd28a' : '#9ed6db')); });
sp('pantheon3', 'still', 88, 0, (c, t) => mind(c, t, { r: 44, tend: 8, folds: 4, f: '#d98aa4', h: '#f9cdd6', d: '#8d3f64', seed: 2 }));
sp('pantheon4', 'still', 98, 0, (c, t) => mind(c, t, { r: 52, tend: 10, folds: 5, f: '#c5678f', h: '#f3b0c6', d: '#762b57', seed: 3, spark: 3 }));
sp('pantheon5', 'still', 104, 0, (c, t) => { c.save(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * TAU / 6; c.beginPath(); c.moveTo(cos(a - 0.14) * 52, sin(a - 0.14) * 52); c.lineTo(cos(a) * 82, sin(a) * 82); c.lineTo(cos(a + 0.14) * 52, sin(a + 0.14) * 52); c.fillStyle = '#ffcf5c'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); } c.restore(); mind(c, t, { r: 52, tend: 0, folds: 5, f: '#a84f93', h: '#e3a3d3', d: '#5f2360', seed: 4, spark: 4 }); });
['overmind', 'overmind2', 'overmind3', 'overmind4', 'overmind5', 'overmind6'].forEach((n, i) => sp(n, 'still', 104 + i * 3, 0, (c, t) => { ell(c, 0, 0, 73, 73); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); ell(c, 0, 0, 73, 73); c.lineWidth = 2; c.strokeStyle = '#ffcf5c'; c.stroke(); mind(c, t, { r: 52, tend: 0, folds: 6, f: ['#7f4bb0', '#6a55bd', '#4f6abf', '#3d82b0', '#39907f', '#b0803a'][i], h: ['#c9a2ea', '#b9aef2', '#a7bdf3', '#9fd3ee', '#a0e0cd', '#f3d591'][i], d: ['#41206a', '#372a74', '#253a78', '#1c4b6e', '#184f45', '#694414'][i], seed: 5 + i, spark: 4, sat: i + 1 }); }));

// military
sp('swarmling', 'walk', 40, 46, (c, t) => insect(c, t, { legs: { len: 32, amp: 0.4 }, abd: { x: -24, rx: 21, ry: 14, f: '#5f6b27', h: '#a7b24d' }, tho: { x: 4, rx: 15, ry: 12, f: '#4d5820', h: '#8f9a3f' }, head: { x: 28, rx: 15, ry: 14, f: '#5f6b27', h: '#a7b24d' }, mand: 24, mandc: '#e8d9a8', eyec: '#ff8a4a' }));
sp('stinger', 'walk', 48, 30, (c, t) => insect(c, t, { legs: { len: 30, n: 4, x0: 18, x1: -18 }, under: (c, t) => { const w = sin(t * TAU) * 5; let x = -30, y = 0; for (let i = 0; i < 5; i++) { const nx = x - 10 + i * 2.5, ny = y - (i > 1 ? 7 : 1) + w * 0.12 * i; part(c, nx, ny, 9 - i * 0.7, 8 - i * 0.7, '#a8742a', '#e0b45c'); x = nx; y = ny; } c.beginPath(); c.moveTo(x - 4, y - 5); c.quadraticCurveTo(x - 2, y - 24, x + 16, y - 20); c.quadraticCurveTo(x + 4, y - 14, x + 5, y - 3); c.fillStyle = '#7c2622'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); for (const s of [-1, 1]) { line(c, [22, s * 8, 40, s * 26, 56, s * 20], 6); part(c, 62, s * 18, 12, 8, '#a8742a', '#e0b45c', -s * 0.3); line(c, [66, s * 18, 78, s * 14], 3); } }, abd: { x: -10, rx: 25, ry: 16, f: '#a8742a', h: '#e0b45c', bands: 4, bw: 3.5, bc: '#6d4318' }, head: { x: 20, rx: 14, ry: 13, f: '#96651f', h: '#d3a24b' } }));
const spider = (f, h, big) => (c, t) => insect(c, t, { legs: { len: 50, n: 4, x0: 22, x1: 0, a0: 0.45, a1: 2.6, w: big ? 7 : 5, amp: 0.16 }, abd: { x: -28, rx: 30, ry: 26, f, h, spots: big ? [[-0.3, -0.4, 5], [-0.3, 0.4, 5], [0.25, -0.35, 5], [0.25, 0.35, 5], [0, 0, 6]] : [[0, 0, 7]], sc: big ? '#ff9c5a' : '#ffe3a0' }, head: { x: 12, rx: 17, ry: 15, f, h }, mand: 10, eye: 3, eyec: '#ffdf7a', over: (c) => { for (const s of [-1, 1]) { ell(c, 14, s * 3.4, 2.4, 2.4); c.fillStyle = '#ffdf7a'; c.fill(); } } });
sp('spider', 'walk', 50, 34, spider('#6b3f52', '#ad7487', false));
sp('mosquito', 'fly', 54, 40, (c, t) => insect(c, t, { legs: { len: 52, w: 3, a0: 0.9, a1: 2.3, amp: 0.05 }, abd: { x: -30, rx: 28, ry: 9, f: '#8b4a55', h: '#d68a8a', bands: 5, bw: 3, bc: '#4d2030' }, tho: { x: 4, rx: 13, ry: 11, f: '#6a5a6b', h: '#a594a6' }, head: { x: 23, rx: 9, ry: 9, f: '#6a5a6b', h: '#a594a6' }, over: (c, t) => { line(c, [30, 0, 66, 0], 3.5); const f = sin(t * TAU * 2) * 0.35; for (const s of [-1, 1]) wing(c, 4, s * 6, 56, 13, -s * (0.75 + f), '#ffffffb0', '#8a7a90'); } }));
sp('locust', 'walk', 52, 38, (c, t) => insect(c, t, { legs: { len: 26, n: 2, x0: 24, x1: 8 }, under: (c, t) => { for (const s of [-1, 1]) { const k = sin(t * TAU + s) * 4; line(c, [0, s * 8, -34, s * (32 + k), -14, s * (40 + k)], 7); line(c, [0, s * 8, -32, s * (30 + k)], 4, '#9ab04a'); } }, abd: { x: -30, rx: 40, ry: 13, f: '#7d9434', h: '#c6d66f', bands: 5, bw: 3, bc: '#4a5a1c' }, tho: { x: 14, rx: 18, ry: 14, f: '#69802a', h: '#adc05a' }, head: { x: 38, rx: 13, ry: 13, f: '#7d9434', h: '#c6d66f' }, ant: 26, eye: 4.6, eyec: '#d6573a', over: (c) => { for (const s of [-1, 1]) wing(c, 10, s * 4, 72, 11, -s * 0.07, '#d9cf8ec8', '#7d7638'); } }));
sp('roach', 'walk', 50, 44, (c, t) => insect(c, t, { legs: { len: 40, amp: 0.35 }, abd: { x: -10, rx: 46, ry: 26, f: '#6e3a1f', h: '#b3703a', bands: 4, bw: 3, bc: '#42200f' }, tho: { x: 26, rx: 20, ry: 24, f: '#85492a', h: '#c98650' }, head: { x: 45, rx: 9, ry: 12, f: '#6e3a1f', h: '#b3703a' }, ant: 44, mid: (c) => line(c, [-54, 0, 12, 0], 3.5) }));
sp('giantspider', 'walk', 70, 20, spider('#3d3350', '#7a6c93', true));
sp('centipede', 'walk', 66, 26, (c, t) => { const N = 9; const P = i => [-62 + i * 14, sin(t * TAU + i * 0.75) * 9]; for (let i = 0; i < N; i++) { const [x, y] = P(i); for (const s of [-1, 1]) { const k = sin(t * TAU * 1 + i * 1.6 + (s > 0 ? PI : 0)) * 7; line(c, [x, y + s * 8, x + k * 0.5, y + s * 20, x + k - 4, y + s * 30], 4); } } for (let i = 0; i < N; i++) { const [x, y] = P(i); part(c, x, y, 10, 13, i % 2 ? '#a83a2c' : '#c9612f', i % 2 ? '#dc7453' : '#f0a05c'); } const [hx, hy] = P(N); part(c, hx, hy, 13, 13, '#8c2a28', '#cf5e4c'); for (const s of [-1, 1]) { curve(c, hx + 8, hy + s * 6, hx + 22, hy + s * 16, hx + 26, hy + s * 4, 5); ell(c, hx + 5, hy + s * 6, 3, 3); c.fillStyle = '#ffdf7a'; c.fill(); } });
sp('wasp', 'fly', 58, 48, (c, t) => insect(c, t, { legs: { len: 26, w: 3.5, amp: 0.08 }, under: (c) => { c.beginPath(); c.moveTo(-58, -5); c.lineTo(-80, 0); c.lineTo(-58, 5); c.fillStyle = INK; c.fill(); }, abd: { x: -34, rx: 28, ry: 17, f: '#f0b32e', h: '#ffe07a', bands: 4, bw: 8, bc: '#3a1a30' }, tho: { x: 4, rx: 15, ry: 14, f: '#5a2a3a', h: '#94546a' }, head: { x: 28, rx: 12, ry: 14, f: '#f0b32e', h: '#ffe07a' }, ant: 24, eye: 5, eyec: '#5a2a3a', over: (c, t) => { const f = sin(t * TAU * 2) * 0.3; for (const s of [-1, 1]) { wing(c, 6, s * 8, 62, 16, -s * (0.7 + f), '#fff4d2b8', '#a8874a'); wing(c, 0, s * 8, 42, 12, -s * (0.35 + f), '#fff4d2b8', '#a8874a'); } } }));
sp('devourer', 'walk', 74, 16, (c, t) => insect(c, t, { legs: { len: 40, n: 4, x0: 16, x1: -30, w: 7 }, abd: { x: -22, rx: 46, ry: 32, f: '#35605a', h: '#74a698', bands: 4, bw: 6, bc: '#1e3b3b' }, over: (c, t) => { const g = 0.36 + 0.16 * sin(t * TAU); c.beginPath(); c.moveTo(30, 0); c.arc(34, 0, 34, g, TAU - g); c.closePath(); c.fillStyle = '#457a70'; c.fill(); c.lineWidth = 4.5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.save(); c.clip(); ell(c, 36, 0, 22, 18); c.fillStyle = '#8c2438'; c.fill(); c.restore(); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const a = s * (g + 0.02), r = 14 + i * 8; c.save(); c.translate(34 + cos(a) * r, sin(a) * r); c.rotate(a); c.beginPath(); c.moveTo(-4, 0); c.lineTo(0, -s * 8); c.lineTo(4, 0); c.fillStyle = '#fff3d0'; c.fill(); c.lineWidth = 2; c.stroke(); c.restore(); } ell(c, 26, s * 20, 4.5, 4.5); c.fillStyle = '#ffd45a'; c.fill(); c.lineWidth = 2.5; c.stroke(); } } }));
sp('goon', 'walk', 82, 12, (c, t) => insect(c, t, { legs: { len: 42, w: 10, x0: 24, x1: -26, amp: 0.16 }, abd: { x: -18, rx: 46, ry: 38, f: '#4a3a78', h: '#8d78c2' }, tho: { x: 24, rx: 24, ry: 32, f: '#3b2d63', h: '#7763aa' }, head: { x: 48, rx: 15, ry: 17, f: '#4a3a78', h: '#8d78c2' }, eyec: '#ff8a4a', mid: (c) => { line(c, [-62, 0, 4, 0], 4); for (const s of [-1, 1]) for (const x of [-40, -18, 2]) { c.beginPath(); c.moveTo(x - 7, s * 20); c.lineTo(x, s * 33); c.lineTo(x + 7, s * 20); c.fillStyle = '#d9c9a0'; c.fill(); c.lineWidth = 3; c.stroke(); } }, over: (c) => { c.beginPath(); c.moveTo(52, -7); c.quadraticCurveTo(76, -8, 88, 4); c.quadraticCurveTo(74, 6, 52, 7); c.fillStyle = '#d9c9a0'; c.fill(); c.lineWidth = 4; c.stroke(); } }));

// resources, energy, mutagen
sp('larva', 'crawl', 38, 9, (c, t) => grub(c, t, '#f2e0b4', '#fffbe9'));
sp('cocoon', 'still', 48, 0, (c, t) => { c.save(); c.rotate(PI / 2 + sin(t * TAU) * 0.05); part(c, 0, 0, 48, 27, '#efe3c4', '#ffffff'); c.save(); ell(c, 0, 0, 46, 25); c.clip(); for (let i = -4; i < 5; i++) curve(c, i * 14 - 12, -30, i * 14 + 8, 0, i * 14 - 6, 30, 3, '#b49a72'); c.restore(); c.restore(); });
sp('meat', 'still', 40, 0, (c) => { c.save(); meatChunk(c, 46, 9); c.restore(); });
sp('territory', 'still', 60, 0, (c, t) => { line(c, [-18, 66, -18, -62], 11); line(c, [-18, 66, -18, -62], 5, '#e6cf96'); c.beginPath(); c.moveTo(-16, -60); const w = sin(t * TAU) * 6; c.bezierCurveTo(10, -72 + w, 26, -46 - w, 56, -56 + w); c.lineTo(40, -34 + w * 0.5); c.lineTo(56, -12 + w); c.bezierCurveTo(26, -2 - w, 10, -26 + w, -16, -14); c.closePath(); c.fillStyle = '#93a63c'; c.fill(); c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke(); ell(c, 14, -37, 8, 8); c.fillStyle = '#e8f0a4'; c.fill(); c.lineWidth = 3; c.stroke(); curve(c, -52, 66, -18, 48, 20, 66, 8, '#7a5a3c'); });
sp('energy', 'still', 60, 0, (c, t) => { const g = 1 + 0.04 * sin(t * TAU); part(c, 0, 0, 46 * g, 46 * g, '#4fb0bf', '#c9f4ee'); c.beginPath(); c.moveTo(8, -32); c.lineTo(-18, 6); c.lineTo(-2, 6); c.lineTo(-8, 32); c.lineTo(18, -8); c.lineTo(2, -8); c.closePath(); c.fillStyle = '#fffbd6'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); });
sp('nexus', 'still', 66, 0, (c, t) => { gem(c, 0, 4, 62, 24, '#5fc0cb', '#dffaf4', '#2f8396'); c.save(); c.translate(0, 8 + sin(t * TAU) * 5); ell(c, 0, 0, 46, 14); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); ell(c, 0, 0, 46, 14); c.lineWidth = 4; c.strokeStyle = '#ffd772'; c.stroke(); c.restore(); });
sp('crystal', 'still', 60, 0, (c) => { gem(c, -28, 14, 34, 15, '#9fd8f0', '#eefcff', '#5a9ec7'); gem(c, 28, 16, 30, 14, '#9fd8f0', '#eefcff', '#5a9ec7'); gem(c, 0, 0, 52, 19, '#b8e6f7', '#ffffff', '#6fb0d4'); });
sp('nightbug', 'fly', 50, 26, (c, t) => insect(c, t, { legs: { len: 24, w: 3.5, amp: 0.05 }, under: (c, t) => { const g = 0.35 + 0.35 * abs(sin(t * PI)); const G = c.createRadialGradient(-30, 0, 4, -30, 0, 52); G.addColorStop(0, `rgba(255,240,120,${g + 0.2})`); G.addColorStop(1, 'rgba(255,240,120,0)'); c.fillStyle = G; ell(c, -30, 0, 52, 52); c.fill(); }, abd: { x: -28, rx: 26, ry: 19, f: '#ffe25e', h: '#fffbd6', bands: 2, bw: 3, bc: '#c69a2a' }, tho: { x: 4, rx: 15, ry: 14, f: '#2f4f6b', h: '#6f97b5' }, head: { x: 26, rx: 11, ry: 11, f: '#2f4f6b', h: '#6f97b5' }, ant: 22, over: (c, t) => { const f = sin(t * TAU * 2) * 0.25; for (const s of [-1, 1]) wing(c, 8, s * 8, 46, 14, -s * (0.85 + f), '#456b8ae0', '#203a52'); } }));
sp('moth', 'fly', 66, 18, (c, t) => { const f = 0.78 + 0.22 * sin(t * TAU); for (const s of [-1, 1]) { c.save(); c.scale(1, s * f); c.beginPath(); c.moveTo(12, 6); c.bezierCurveTo(30, 40, 34, 82, 6, 78); c.bezierCurveTo(-14, 76, -18, 40, -8, 8); c.closePath(); c.fillStyle = '#7fc4c9'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.moveTo(-6, 8); c.bezierCurveTo(-14, 34, -52, 62, -58, 38); c.bezierCurveTo(-60, 20, -34, 8, -14, 4); c.closePath(); c.fillStyle = '#4d93a6'; c.fill(); c.stroke(); ell(c, 10, 54, 11, 12); c.fillStyle = '#fff3c4'; c.fill(); c.lineWidth = 3; c.stroke(); ell(c, 10, 54, 4.5, 5); c.fillStyle = '#c4527a'; c.fill(); ell(c, -36, 34, 6, 7); c.fillStyle = '#ffd772'; c.fill(); c.restore(); } part(c, -10, 0, 30, 9, '#e8dcc0', '#fffdf2'); part(c, 20, 0, 9, 9, '#e8dcc0', '#fffdf2'); for (const s of [-1, 1]) curve(c, 26, s * 3, 40, s * 6, 46, s * 18, 4); });
sp('bat', 'fly', 64, 34, (c, t) => { const f = sin(t * TAU); for (const s of [-1, 1]) { c.save(); c.scale(1, s); const L = 74 + f * 8; c.beginPath(); c.moveTo(14, 4); c.lineTo(34 - f * 8, 36); c.lineTo(10 - f * 6, L); c.quadraticCurveTo(-2, 58, -16, 58); c.quadraticCurveTo(-12, 40, -28, 34); c.quadraticCurveTo(-18, 20, -20, 4); c.closePath(); c.fillStyle = '#6a4a8c'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); line(c, [28 - f * 8, 34, -14, 56], 3, '#3f2a5e'); line(c, [28 - f * 8, 34, -26, 33], 3, '#3f2a5e'); c.restore(); } part(c, 0, 0, 26, 12, '#4a3268', '#8567a8'); part(c, 26, 0, 13, 12, '#5a3e7c', '#977ab8'); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(20, s * 8); c.lineTo(16, s * 24); c.lineTo(30, s * 11); c.closePath(); c.fillStyle = '#5a3e7c'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); ell(c, 32, s * 5, 2.8, 2.8); c.fillStyle = '#ffd45a'; c.fill(); } });
const helix = (c, t) => { for (let i = 0; i <= 10; i++) { const x = -56 + i * 11.2, a = i * 0.62 + t * TAU; const y = sin(a) * 26; line(c, [x, y, x, -y], 4, '#8d57b8'); } for (const p of [0, PI]) { c.beginPath(); for (let i = 0; i <= 40; i++) { const x = -56 + i * 2.8, y = sin(i * 0.155 + t * TAU + p) * 26; c[i ? 'lineTo' : 'moveTo'](x, y); } c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = p ? '#e35fa0' : '#7ad0c3'; c.stroke(); } };
sp('mutagen', 'still', 66, 0, helix);
sp('premutagen', 'still', 52, 0, (c, t) => { c.save(); c.globalAlpha = 0.55; helix(c, 0.2 + 0.05 * sin(t * TAU)); c.restore(); });
const chev = (c, t) => { for (let i = 0; i < 3; i++) { const x = -36 + i * 30, a = 0.4 + 0.6 * abs(sin(t * PI - i * 0.7)); c.globalAlpha = a; line(c, [x, -34, x + 28, 0, x, 34], 13); line(c, [x, -34, x + 28, 0, x, 34], 7, '#ffcf5c'); } c.globalAlpha = 1; };
const mut = { mutanthatchery: (c, t) => S.larva.d(c, t), mutantbat: (c, t) => S.bat.d(c, t), mutantclone: (c, t) => { c.save(); c.scale(0.72, 0.72); c.translate(0, -30); S.larva.d(c, t); c.translate(0, 60); c.globalAlpha = 0.55; S.larva.d(c, t); c.restore(); }, mutantswarmwarp: (c, t) => { c.beginPath(); for (let i = 0; i < 70; i++) { const a = i * 0.24 - t * TAU, r = 4 + i * 0.95; c[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } c.lineWidth = 12; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#7ad0c3'; c.stroke(); }, mutantrush: chev, mutanteach: helix, mutantfreq: (c, t) => { for (let k = 0; k < 3; k++) { const r = ((t + k / 3) % 1) * 62 + 6; ell(c, 0, 0, r, r); c.globalAlpha = 1 - r / 72; c.lineWidth = 9; c.strokeStyle = '#7b3fa3'; c.stroke(); } c.globalAlpha = 1; part(c, 0, 0, 14, 14, '#e35fa0', '#ffc4dd'); }, mutantnexus: (c, t) => S.moth.d(c, t), mutantarmy: (c, t) => S.swarmling.d(c, t), mutantmeat: () => { } };
mut.mutantmeat = (c) => meatChunk(c, 48, 4);
for (const n in mut) sp(n, 'still', 92, 0, (c, t) => mutPod(c, t, mut[n]));

// sprite cache: frames rendered once per species and size bucket
const FR = 10; const spriteCache = new Map();
function sprite(name, px) {
  const b = px < 24 ? 24 : px < 40 ? 40 : px < 64 ? 64 : px < 100 ? 100 : px < 160 ? 160 : 256, k = name + b;
  let s = spriteCache.get(k);
  if (!s) { s = { f: [], b }; spriteCache.set(k, s); }
  return s;
}
function spriteFrame(name, px, t) {
  const s = sprite(name, px), i = ((t * FR) | 0) % FR; let f = s.f[i];
  if (!f) {
    const d = Math.ceil(s.b * 1.12); f = document.createElement('canvas'); f.width = f.height = d; const c = f.getContext('2d');
    c.translate(d / 2, d / 2); c.scale(s.b / 180, s.b / 180); c.lineCap = 'round'; c.lineJoin = 'round'; S[name].d(c, i / FR); s.f[i] = f;
  }
  return f;
}
// draw species centred at x,y with a body box of `size` px
function stamp(c, name, x, y, size, rot, t, flip) {
  const f = spriteFrame(name, size * 1.0, t - Math.floor(t)), d = size * 1.12;
  if (!rot && !flip) { c.drawImage(f, x - d / 2, y - d / 2, d, d); return; }
  c.save(); c.translate(x, y); c.rotate(rot || 0); if (flip) c.scale(1, -1); c.drawImage(f, -d / 2, -d / 2, d, d); c.restore();
}
