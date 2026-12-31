// The ground. Flat paper, cut and laid in layers: the wild earth steps down in terraces round your land, chambers are
// sunk into it with their top edge in shadow, and loose soil lies where it was thrown out. One colour, a few shades of it.
//
// It is painted on two sheets, the land and what has been dug into it, larger than the screen so that they can be slid about
// under it, and each is only painted again when something on it has changed. In between, a frame costs next to nothing here.
// Every grain has a place of its own on the map and keeps it.

const tint = (c, k) => k >= 0 ? mixHex(c, '#ffffff', k) : mixHex(c, INK, -k);

// things lying about, by kind of ground. a: shaded side, b: body, c: lit side. One unit is about a pebble.
const LITTER = [
  (x, i, a, b, c) => { // loam: stones, dead leaves, bits of root
    const q = i % 5; if (q < 3) { for (let n = 0; n < 2 + i % 3; n++) { const u = n * 1.75 - 1.2 + hash(i, n), v = 0.8 * hash(i, n + 5) + (n & 1) * 0.5, r = 0.75 + 0.7 * hash(i, n + 9); stone(x, u, v, r, i + n, a, b, c); } }
    else if (q === 3) { x.rotate(hash(i, 3) * 6); x.fillStyle = a; leaf(x, 3.2, 1.25); x.translate(-0.2, -0.35); x.fillStyle = b; leaf(x, 3.2, 1.25); x.strokeStyle = a; x.lineWidth = 0.18; x.beginPath(); x.moveTo(-3, 0); x.lineTo(2.6, 0); for (const s of [1, -1]) for (const u of [-1.4, -0.2, 1]) { x.moveTo(u, 0); x.lineTo(u + 0.8, s * 0.75); } x.stroke(); }
    else { x.strokeStyle = a; x.lineCap = 'round'; root(x, 0, 0, hash(i, 2) * 6, 4.4, 0.85, i, 3); } },
  (x, i, a, b, c) => { // sand: dunes one behind the other, and the odd shell
    if (i % 5 < 4) { x.rotate(-0.12 + 0.24 * hash(i, 1)); for (let n = 0; n < 2 + i % 3; n++) { const w = 7 - n * 1.3 + 2 * hash(i, n), y = n * 1.9, u = (hash(i, n + 4) - 0.5) * 3; x.fillStyle = a; crescent(x, u, y + 0.35, w, 1.5); x.fillStyle = c; crescent(x, u, y, w, 1.05); } }
    else { x.rotate(hash(i, 1) * 6); for (const [k, y] of [[a, 0.3], [c, 0]]) { x.fillStyle = k; x.beginPath(); x.moveTo(0, 1.6 + y); for (let n = 0; n <= 6; n++) { const g = Math.PI * (1.12 + n / 6 * 0.76); x.quadraticCurveTo(Math.cos(g - 0.06) * 2.5, Math.sin(g - 0.06) * 2.5 + y, Math.cos(g) * 2.1, Math.sin(g) * 2.1 + y); } x.fill(); } x.strokeStyle = a; x.lineWidth = 0.16; for (let n = 1; n < 6; n++) { const g = Math.PI * (1.12 + n / 6 * 0.76); x.beginPath(); x.moveTo(0, 1.3); x.lineTo(Math.cos(g) * 1.9, Math.sin(g) * 1.9); x.stroke(); } } },
  (x, i, a, b, c) => { // moss: cushions, and here and there a stalk with its spores
    const n = 3 + i % 4, at = k => [Math.cos(k * 2.4) * Math.sqrt(k) * 1.35, Math.sin(k * 2.4) * Math.sqrt(k) * 0.95, 1.5 + 0.7 * hash(i, k)]; for (const [t, d, m] of [[a, 0.55, 1], [b, 0, 1], [c, -0.3, 0.62]]) { x.fillStyle = t; for (let k = 0; k < n; k++) { const [u, v, r] = at(k); x.beginPath(); x.ellipse(u + (m < 1 ? -0.25 : 0), v + d, r * m, r * 0.82 * m, 0, 0, TAU); x.fill(); } }
    x.fillStyle = a; for (let k = 0; k < 9; k++) { x.beginPath(); x.arc((hash(i, k + 20) - 0.5) * 4.2, (hash(i, k + 40) - 0.5) * 2.6, 0.15, 0, TAU); x.fill(); } if (i % 3 === 0) { x.strokeStyle = x.fillStyle = a; x.lineWidth = 0.2; for (const u of [-0.8, 0.5, 1.4]) { x.beginPath(); x.moveTo(u, 0); x.quadraticCurveTo(u + 0.2, -1.8, u + 0.7, -2.6 - u * 0.3); x.stroke(); x.beginPath(); x.ellipse(u + 0.75, -2.7 - u * 0.3, 0.32, 0.2, 0.9, 0, TAU); x.fill(); } } },
  (x, i, a, b, c) => { // clay: plates of it, dried and curling at the edges
    x.rotate(hash(i, 1) * 6); for (let k = 0; k < 4 + i % 3; k++) { const g = k * 2.4 + 0.4, d = k ? 1.75 * Math.sqrt(k) : 0, u = Math.cos(g) * d, v = Math.sin(g) * d, r = 1.45 + 0.4 * hash(i, k), n = 5 + k % 2; for (const [t, dy, m] of [[a, 0.32, 1], [b, 0, 1], [c, -0.14, 0.72]]) { x.fillStyle = t; x.beginPath(); for (let j = 0; j < n; j++) { const e = j / n * TAU + k, q = r * m * (0.78 + 0.34 * hash(i * 7 + k, j)); x.lineTo(u + Math.cos(e) * q, v + Math.sin(e) * q + dy); } x.closePath(); x.fill(); } } },
  (x, i, a, b, c) => { // mud: still pools, with bubbles coming up
    const r = 2.4 + 1.6 * hash(i, 1), blob = (m, dy) => { x.beginPath(); for (let k = 0; k <= 28; k++) { const e = k / 28 * TAU, q = r * m * (1 + 0.12 * Math.sin(e * 3 + i) + 0.07 * Math.sin(e * 5 - i)); x.lineTo(Math.cos(e) * q * 1.35, Math.sin(e) * q * 0.85 + dy); } x.fill(); }; x.fillStyle = c; blob(1.1, 0.3); x.fillStyle = a; blob(1, 0); x.fillStyle = b; blob(0.8, 0.28); for (let k = 0; k < 2 + i % 3; k++) { const u = (hash(i, k + 3) - 0.5) * r * 1.5, v = (hash(i, k + 7) - 0.4) * r * 0.7, q = 0.35 + 0.4 * hash(i, k + 11); x.fillStyle = a; x.beginPath(); x.arc(u, v + 0.12, q, 0, TAU); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(u, v, q * 0.8, 0, TAU); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(u + q * 0.18, v + q * 0.18, q * 0.55, 0, TAU); x.fill(); } },
  (x, i, a, b, c) => { // grass: tufts leaning one way, and a flower now and then
    const n = 5 + i % 4, lean = 0.5 + 0.5 * hash(i, 1); for (const [t, d] of [[a, 0.4], [b, 0]]) { x.fillStyle = t; for (let k = 0; k < n; k++) { const u = (k - n / 2) * 0.55 + d, l = 2.6 + 2.2 * hash(i, k), e = u * 0.75 + lean * (0.5 + hash(i, k + 6)); x.beginPath(); x.moveTo(u - 0.27, 0.2); x.quadraticCurveTo(u - 0.1 + e * 0.2, -l * 0.6, u + e, -l); x.quadraticCurveTo(u + 0.34 + e * 0.2, -l * 0.55, u + 0.27, 0.2); x.fill(); } } if (i % 4 === 0) { const u = lean + 0.4; x.strokeStyle = b; x.lineWidth = 0.22; x.beginPath(); x.moveTo(0.2, 0); x.quadraticCurveTo(0.4, -2.6, u, -4.4); x.stroke(); x.fillStyle = c; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(u + Math.cos(k * 1.257) * 0.55, -4.5 + Math.sin(k * 1.257) * 0.55, 0.48, 0.34, k * 1.257, 0, TAU); x.fill(); } x.fillStyle = a; x.beginPath(); x.arc(u, -4.5, 0.3, 0, TAU); x.fill(); } },
];
function stone(x, u, v, r, i, a, b, c) { const shape = (m, dx, dy) => { x.beginPath(); for (let k = 0; k <= 9; k++) { const e = k / 9 * TAU, q = r * m * (0.86 + 0.24 * hash(i * 3, k % 9)); x.lineTo(u + dx + Math.cos(e) * q * 1.15, v + dy + Math.sin(e) * q * 0.86); } x.fill(); }; x.fillStyle = a; shape(1.04, 0.1, 0.3); x.fillStyle = b; shape(1, 0, 0); x.fillStyle = c; shape(0.55, -0.16 * r, -0.2 * r); }
function leaf(x, l, w) { x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(-l * 0.2, -w * 1.6, l, 0); x.quadraticCurveTo(-l * 0.2, w * 1.6, -l, 0); x.fill(); }
function crescent(x, u, y, w, h) { x.beginPath(); x.moveTo(u - w, y); x.quadraticCurveTo(u, y - h * 1.9, u + w, y + 0.2); x.quadraticCurveTo(u, y - h * 0.45, u - w, y); x.fill(); }
function root(x, ax, ay, a, l, w, i, n) { const b = a + (hash(i, n) - 0.5) * 1.3, mx = ax + Math.cos(a) * l * 0.55, my = ay + Math.sin(a) * l * 0.55, ex = mx + Math.cos(b) * l * 0.6, ey = my + Math.sin(b) * l * 0.6; x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(mx, my, ex, ey); x.stroke(); if (n > 0) { root(x, mx, my, b + 0.8, l * 0.55, w * 0.6, i + 7, n - 1); root(x, ex, ey, b - 0.4, l * 0.6, w * 0.65, i + 3, n - 1); } }

// What lies buried, in a square one unit wide: a dark body with the detail cut back out of it, worn and half covered.
const FOSSILS = [
  (x, d, l) => { // a coiled shell, ribbed
    x.fillStyle = d; x.beginPath(); const R = a => 0.045 * Math.exp(0.155 * a); for (let i = 0; i <= 90; i++) { const a = i / 90 * 15.2; x.lineTo(Math.cos(a) * R(a), Math.sin(a) * R(a)); } for (let i = 90; i >= 0; i--) { const a = i / 90 * 15.2, r = R(a) * 0.52; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); x.strokeStyle = l; x.lineWidth = 0.02; for (let i = 0; i < 34; i++) { const a = 5 + i * 0.3, r = R(a); x.beginPath(); x.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); x.quadraticCurveTo(Math.cos(a + 0.12) * r * 0.8, Math.sin(a + 0.12) * r * 0.8, Math.cos(a + 0.04) * r * 0.95, Math.sin(a + 0.04) * r * 0.95); x.stroke(); } },
  (x, d, l) => { // a spine, and ribs down one side of it
    x.fillStyle = x.strokeStyle = d; for (let i = 0; i < 10; i++) { const u = -0.48 + i * 0.105, y = -0.16 + 0.07 * Math.sin(i * 0.5); x.beginPath(); x.ellipse(u, y, 0.047, 0.06, 0.2, 0, TAU); x.fill(); x.beginPath(); x.moveTo(u - 0.02, y); x.lineTo(u - 0.035, y - 0.12); x.lineTo(u + 0.03, y - 0.02); x.fill(); if (i > 0 && i < 9) { const n = 0.46 - Math.abs(i - 4) * 0.045; x.beginPath(); x.moveTo(u - 0.02, y + 0.04); x.bezierCurveTo(u + 0.12, y + n * 0.35, u + 0.12, y + n * 0.75, u - 0.02, y + n); x.bezierCurveTo(u + 0.07, y + n * 0.7, u + 0.065, y + n * 0.35, u + 0.03, y + 0.03); x.fill(); } } x.fillStyle = l; for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(-0.48 + i * 0.105, -0.16 + 0.07 * Math.sin(i * 0.5), 0.016, 0, TAU); x.fill(); } },
  (x, d, l) => { // a seed, with its seam and grain
    x.fillStyle = d; x.beginPath(); x.moveTo(0, -0.54); x.bezierCurveTo(0.44, -0.24, 0.36, 0.42, 0.03, 0.5); x.bezierCurveTo(-0.38, 0.44, -0.44, -0.22, 0, -0.54); x.fill(); x.strokeStyle = l; x.lineCap = 'round'; for (const [k, w] of [[0, 0.03], [0.5, 0.016], [-0.5, 0.016], [0.82, 0.012], [-0.82, 0.012]]) { x.lineWidth = w; x.beginPath(); x.moveTo(k * 0.05, -0.42); x.bezierCurveTo(k * 0.36, -0.2, k * 0.34, 0.24, k * 0.1, 0.4); x.stroke(); } x.strokeStyle = d; x.lineWidth = 0.05; x.beginPath(); x.moveTo(0, -0.52); x.quadraticCurveTo(0.02, -0.62, 0.12, -0.66); x.stroke(); },
  (x, d, l) => { // a ring someone wore, with its stone
    x.strokeStyle = d; x.lineWidth = 0.13; x.beginPath(); x.arc(0, 0.08, 0.32, 0, TAU); x.stroke(); x.fillStyle = d; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52; x.lineTo(Math.cos(a) * 0.2, -0.33 + Math.sin(a) * 0.17); } x.fill(); x.fillStyle = l; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52; x.lineTo(Math.cos(a) * 0.12, -0.33 + Math.sin(a) * 0.1); } x.fill(); for (let i = 0; i < 11; i++) { const a = 0.1 + i * 0.29; x.beginPath(); x.arc(Math.cos(a) * 0.32, 0.08 + Math.sin(a) * 0.32, 0.018, 0, TAU); x.fill(); } },
  (x, d, l) => { // a slab of comb, broken along two sides
    x.fillStyle = d; x.beginPath(); for (const [u, v] of [[-0.5, -0.12], [-0.34, -0.42], [0, -0.46], [0.14, -0.34], [0.42, -0.36], [0.52, 0.04], [0.36, 0.2], [0.3, 0.44], [-0.06, 0.4], [-0.16, 0.5], [-0.42, 0.34]]) x.lineTo(u, v); x.closePath(); x.fill(); x.fillStyle = l; const r = 0.083; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const u = i * r * 2.05 + (j & 1 ? r : 0), v = j * r * 1.78; if (Math.abs(u) + Math.abs(v) * 0.8 > 0.44 || hash(i + 9, j + 5) < 0.14) continue; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(u + Math.cos(k * 1.0472 + 0.5236) * r * 0.8, v + Math.sin(k * 1.0472 + 0.5236) * r * 0.8); x.fill(); } },
  (x, d, l) => { // an egg, broken open, the pieces beside it
    x.fillStyle = d; x.beginPath(); x.moveTo(-0.33, 0.02); x.lineTo(-0.2, -0.1); x.lineTo(-0.1, 0.04); x.lineTo(0.02, -0.12); x.lineTo(0.13, 0.03); x.lineTo(0.24, -0.09); x.lineTo(0.33, 0.04); x.bezierCurveTo(0.36, 0.34, 0.16, 0.5, 0, 0.5); x.bezierCurveTo(-0.16, 0.5, -0.36, 0.34, -0.33, 0.02); x.fill(); x.beginPath(); x.moveTo(0.05, -0.2); x.lineTo(0.17, -0.3); x.lineTo(0.3, -0.2); x.quadraticCurveTo(0.34, -0.42, 0.18, -0.52); x.quadraticCurveTo(0.03, -0.46, 0.05, -0.2); x.fill(); x.beginPath(); x.moveTo(-0.42, -0.2); x.lineTo(-0.3, -0.32); x.lineTo(-0.2, -0.24); x.fill(); x.fillStyle = l; for (const [u, v, r] of [[-0.14, 0.2, 0.035], [0.1, 0.3, 0.045], [0, 0.14, 0.022], [0.2, 0.17, 0.026], [-0.08, 0.38, 0.026], [0.19, -0.4, 0.022]]) { x.beginPath(); x.arc(u, v, r, 0, TAU); x.fill(); } },
  (x, d, l) => { // a long bone
    x.fillStyle = d; x.beginPath(); x.moveTo(-0.42, -0.07); x.bezierCurveTo(-0.44, -0.24, -0.64, -0.2, -0.6, -0.06); x.bezierCurveTo(-0.72, 0.0, -0.66, 0.18, -0.52, 0.12); x.bezierCurveTo(-0.46, 0.2, -0.38, 0.14, -0.38, 0.06); x.quadraticCurveTo(0.1, 0.02, 0.82, 0.17); x.lineTo(0.84, 0.05); x.quadraticCurveTo(0.14, -0.1, -0.42, -0.07); x.fill(); x.strokeStyle = l; x.lineWidth = 0.02; x.lineCap = 'round'; for (const [a, b, c, e] of [[-0.3, -0.02, 0.1, -0.015], [0.2, 0.0, 0.42, 0.035], [-0.1, 0.022, 0.06, 0.02]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, e); x.stroke(); } x.fillStyle = l; x.beginPath(); x.arc(-0.53, -0.02, 0.03, 0, TAU); x.fill(); },
  (x, d, l) => { // a star with five arms, and suckers down each
    x.fillStyle = d; x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 1.57, b = a + 0.628; x.quadraticCurveTo(Math.cos(a - 0.12) * 0.36, Math.sin(a - 0.12) * 0.36, Math.cos(a) * 0.54, Math.sin(a) * 0.54); x.quadraticCurveTo(Math.cos(a + 0.12) * 0.36, Math.sin(a + 0.12) * 0.36, Math.cos(b) * 0.16, Math.sin(b) * 0.16); } x.fill(); x.fillStyle = l; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 1.57; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(Math.cos(a) * (0.13 + k * 0.08), Math.sin(a) * (0.13 + k * 0.08), 0.024 - k * 0.0028, 0, TAU); x.fill(); } } x.beginPath(); x.arc(0, 0, 0.045, 0, TAU); x.fill(); },
  (x, d, l) => { // a door, in its frame
    x.fillStyle = d; x.beginPath(); x.moveTo(-0.38, 0.5); x.lineTo(-0.38, -0.12); x.arc(0, -0.12, 0.38, Math.PI, 0); x.lineTo(0.38, 0.5); x.fill(); x.strokeStyle = l; x.lineWidth = 0.022; x.beginPath(); x.moveTo(-0.28, 0.5); x.lineTo(-0.28, -0.12); x.arc(0, -0.12, 0.28, Math.PI, 0); x.lineTo(0.28, 0.5); x.stroke(); for (let i = 1; i < 6; i++) { const a = Math.PI + i / 6 * Math.PI; x.beginPath(); x.moveTo(Math.cos(a) * 0.28, -0.12 + Math.sin(a) * 0.28); x.lineTo(Math.cos(a) * 0.38, -0.12 + Math.sin(a) * 0.38); x.stroke(); } for (const v of [0.08, 0.29]) for (const u of [-0.38, 0.28]) { x.beginPath(); x.moveTo(u, v); x.lineTo(u + 0.1, v); x.stroke(); } x.beginPath(); x.moveTo(0, -0.36); x.lineTo(0, 0.5); x.stroke(); x.fillStyle = l; for (const u of [-0.06, 0.06]) { x.beginPath(); x.arc(u, 0.16, 0.027, 0, TAU); x.fill(); } },
];

Object.assign(Field.prototype, {
  // a wavy ring round the land, so far out from the border
  terrace(off, seed) { const p = new Path2D(); for (let i = 0; i <= 180; i++) { const a = i / 180 * TAU, r = this.edge(a) * REACH + off * (1 + 0.24 * Math.sin(a * 3 + seed) + 0.16 * Math.sin(a * 5 - seed * 2) + 0.1 * Math.sin(a * 9 + seed * 3)); p.lineTo(Math.cos(a) * r, Math.sin(a) * r); } p.closePath(); return p; },
  // squares of the map of this size that lie in the part being painted: f(x, y, number)
  squares(R, size, f) { for (let j = Math.floor(R.y / size); j * size < R.y + R.h; j++) for (let i = Math.floor(R.x / size); i * size < R.x + R.w; i++) f(i * size, j * size, i * 613 + j * 2287); },
  // loose grains, all in one go. where: true on the land, false off it
  // Where they lie never changes, so it is worked out once for each patch of ground and remembered.
  grains(x, R, colour, seed, share, where) {
    const all = this.grit || (this.grit = new Map()); if (all.size > 900) all.clear(); x.fillStyle = colour; x.beginPath();
    this.squares(R, 184, (X, Y, n) => {
      const key = seed * 1e7 + n; let q = all.get(key); if (!q) { const l = []; for (let i = 0; i < 64; i++) { const m = n * 64 + i; if (hash(m, seed) > share) continue; const px = X + 23 * (i % 8 + hash(m, seed + 1)), py = Y + 23 * ((i >> 3) + hash(m, seed + 2)); l.push(px, py, 0.5 + 1.1 * Math.pow(hash(m, seed + 3), 3), Math.hypot(px, py), Math.atan2(py, px)); } all.set(key, q = new Float32Array(l)); }
      const far = Math.hypot(X + 92, Y + 92), sure = where === undefined || far + 131 < this.low * REACH ? where !== false : far - 131 > this.high * REACH ? where === false : null; if (sure === false) return;
      for (let i = 0; i < q.length; i += 5) { const px = q[i], py = q[i + 1], r = q[i + 2]; if (px < R.x || py < R.y || px > R.x + R.w || py > R.y + R.h || (sure === null && (q[i + 3] < this.edge(q[i + 4]) * REACH) !== where)) continue; x.moveTo(px + r, py); x.arc(px, py, r, 0, TAU); }
    }); x.fill();
  },
  ashore(x, y, more = 0) { const d = Math.hypot(x, y); return d < this.edge(Math.atan2(y, x)) * REACH + more; },
  // what was thrown out of a hole: which way, how far, how large
  spill(s) { const all = this.spilt || (this.spilt = new Map()); let q = all.get(s); if (!q) { if (all.size > 200) all.clear(); all.set(s, q = new Float32Array(180)); for (let i = 0; i < 60; i++) { q[i * 3] = hash(i, s) * TAU; q[i * 3 + 1] = 3 + 15 * Math.pow(hash(i, s + 1), 2.2); q[i * 3 + 2] = 1.5 * Math.pow(hash(i, s + 2), 2); } } return q; },
  // and what lies about on the floor of a room of this size
  crumbs(full, n, s) { const all = this.spilt || (this.spilt = new Map()), key = -s - full * 1e3; let q = all.get(key); if (!q) { if (all.size > 200) all.clear(); all.set(key, q = new Float32Array(n * 4)); for (let i = 0; i < n; i++) { const a = hash(i, s) * TAU, d = Math.sqrt(hash(i, s + 1)) * full; q[i * 4] = Math.cos(a) * d; q[i * 4 + 1] = Math.sin(a) * d; q[i * 4 + 2] = d; q[i * 4 + 3] = 0.5 + 0.8 * Math.pow(hash(i, s + 2), 3); } } return q; },
  // is this spot clear of every room?
  bare(x, y, r) { if (Math.hypot(x, y) < NEST + r) return false; for (const c of this.colony.rooms.values()) if (Math.hypot(c.x - x, c.y - y) < c.r * 1.2 + r) return false; return true; },

  // ---- the first sheet: the land, and the wild round it
  landscape(x, R) {
    const G = this.colour(), W = this.earth(), kind = this.extra.ground || 0; this.low = Math.min(...this.rim); this.high = Math.max(...this.rim); x.globalAlpha = 1; x.fillStyle = tint(W, -0.13); x.fillRect(R.x, R.y, R.w, R.h);
    const drop = (path, shade, fill, by) => { x.save(); x.translate(0, by); x.fillStyle = shade; x.fill(path); x.restore(); x.fillStyle = fill; x.fill(path); };
    if (this.side) { this.section(x, G, W, drop, R); return; }
    for (const [off, t, seed] of [[210, -0.095, 1], [118, -0.058, 2.6], [46, -0.025, 4.4]]) drop(this.terrace(off, seed), tint(W, t - 0.075), tint(W, t), 3);
    this.grains(x, R, tint(W, -0.2), 11, 0.2, false); this.grains(x, R, tint(W, 0.13), 21, 0.11, false);
    const lying = (size, base, scale, on) => { const a = tint(base, -0.17), b = tint(base, -0.055), c = tint(base, 0.13); this.squares(R, size, (X, Y, n) => { if (hash(n, 5) > (on ? 0.42 : 0.6)) return; const px = X + size * (0.15 + 0.7 * hash(n, 6)), py = Y + size * (0.15 + 0.7 * hash(n, 7)); if (on ? !this.ashore(px, py, -16) || !this.bare(px, py, 12) : this.ashore(px, py, 20)) return; const s = scale * (0.7 + 0.8 * hash(n, 8)); x.save(); x.translate(px, py); x.scale(s, s); LITTER[kind](x, Math.abs(n) % 997, a, b, c); x.restore(); }); }; lying(128, W, 2.7, false);
    const land = this.terrace(0, 0); drop(land, tint(W, -0.24), G, 5); x.save(); x.clip(land);
    this.squares(R, 210, (X, Y, n) => { if (hash(n, 31) > 0.62) return; const q = 46 + 60 * hash(n, 32), px = X + 210 * hash(n, 33), py = Y + 210 * hash(n, 34); x.fillStyle = tint(G, hash(n, 35) < 0.5 ? 0.05 : -0.035); x.beginPath(); for (let k = 0; k <= 30; k++) { const e = k / 30 * TAU, p = q * (1 + 0.2 * Math.sin(e * 2 + n) + 0.12 * Math.sin(e * 5 + n * 3)); x.lineTo(px + Math.cos(e) * p * 1.3, py + Math.sin(e) * p); } x.fill(); }); // paler and darker patches
    this.grains(x, R, tint(G, -0.15), 41, 0.3, true); this.grains(x, R, tint(G, 0.32), 51, 0.14, true); lying(104, G, 1.6, true); this.drawUnder(x);
    // the earth that came out of every hole lies round it
    for (const [t, seed] of [[-0.2, 61], [0.26, 71]]) { x.fillStyle = tint(G, t); x.beginPath(); const throwOut = (X, Y, wall, n, s) => { if (X + 140 < R.x || Y + 140 < R.y || X - 140 > R.x + R.w || Y - 140 > R.y + R.h) return; const q = this.spill(s + seed); for (let i = 0; i < n; i++) { const a = q[i * 3], w = wall(a), d = w + q[i * 3 + 1], r = 0.6 + q[i * 3 + 2] * (1.2 - d / (w + 24)), px = X + Math.cos(a) * d, py = Y + Math.sin(a) * d; x.moveTo(px + r, py); x.arc(px, py, r, 0, TAU); } }; for (const c of this.colony.rooms.values()) if (!c.gone && c.r > 6) throwOut(c.x, c.y, a => this.colony.wall(c, a) * 1.05, Math.round(8 + c.r * 0.5), c.seed * 7); throwOut(0, 0, () => NEST, 46, 3); x.fill(); }
    x.restore();
  },
  // the same, cut down the middle
  section(x, G, W, drop, R) {
    const s = this.surface(), wave = (y, amp, seed) => { const p = new Path2D(); p.moveTo(R.x - 20, R.y + R.h + 20); for (let q = Math.floor(R.x / 12) * 12 - 12; q <= R.x + R.w + 24; q += 12) p.lineTo(q, y + amp * (Math.sin(q * 0.022 + seed) + 0.5 * Math.sin(q * 0.057 - seed * 2) + 0.25 * Math.sin(q * 0.12 + seed))); p.lineTo(R.x + R.w + 20, R.y + R.h + 20); p.closePath(); return p; };
    x.fillStyle = G; x.fillRect(R.x, R.y, R.w, R.h); drop(wave(s - 26, 7, 3), G, tint(G, -0.05), 0); drop(wave(s, 3.4, 1), tint(W, 0.12), W, -2); for (let i = 1; i < 9; i++) drop(wave(s + 40 + i * 118, 5 + i, i * 1.7), tint(W, -0.036 * i + 0.09), tint(W, -0.036 * i), -2.5);
    const base = tint(W, -0.07), a = tint(base, -0.17), b = tint(base, -0.04), c = tint(base, 0.12); this.squares(R, 96, (X, Y, n) => { const px = X + 96 * hash(n, 81), py = Y + 96 * hash(n, 82); if (hash(n, 84) < 0.34 && py > s + 18 && this.bare(px, py, 8)) stone(x, px, py, 2 + 4 * Math.pow(hash(n, 83), 2), n, a, b, c); });
    const deep = { x: R.x, y: Math.max(R.y, s + 8), w: R.w, h: Math.max(0, R.y + R.h - Math.max(R.y, s + 8)) }; this.grains(x, deep, a, 91, 0.24); this.grains(x, deep, c, 95, 0.11);
    const kind = this.extra.ground || 0; for (let i = Math.floor(R.x / 34); i * 34 < R.x + R.w; i++) { x.save(); x.translate((i + 0.2 + 0.6 * hash(i, 86)) * 34, s + 1); const q = 1.6 + 1.3 * hash(i, 87); x.scale(q, q); LITTER[kind === 1 || kind === 3 ? 0 : kind || 5](x, Math.abs(kind || i % 2 ? i : i * 4), tint(W, -0.22), tint(W, -0.06), tint(G, 0.2)); x.restore(); }
    this.drawUnder(x);
  },

  // ---- the second sheet: everything dug into it, and the border
  diggings(x, R) {
    const G = this.colour(), floor = this.floor(), fine = this.cam.near > 2.5, all = [...this.colony.rooms.values()]; x.save();
    const deep = this.side ? tint(this.earth(), -0.34) : tint(floor, -0.3); this.colony.draw(x, deep, fine, 1.4, R); x.globalCompositeOperation = 'source-atop'; x.save(); x.translate(0, 3.4); this.colony.draw(x, floor, fine, 1.4, R); x.restore(); // the near wall throws its shadow in
    for (const [t, seed, big] of [[-0.13, 5, 1.1], [0.1, 9, 0.8]]) { x.fillStyle = tint(floor, t); x.beginPath(); const strew = (X, Y, most, full, n, s) => { if (X + full < R.x || Y + full < R.y || X - full > R.x + R.w || Y - full > R.y + R.h) return; const q = this.crumbs(full, n, s + seed); for (let i = 0; i < n; i++) { if (q[i * 4 + 2] > most) continue; const px = X + q[i * 4], py = Y + q[i * 4 + 1], r = q[i * 4 + 3] * big; x.moveTo(px + r, py); x.arc(px, py, r, 0, TAU); } }; for (const c of all) strew(c.x, c.y, c.r, c.full, Math.round(c.full * 0.9), c.seed * 5); strew(0, 0, NEST, NEST, 90, 2); x.fill(); }
    x.globalCompositeOperation = 'destination-over'; x.save(); x.translate(0, 2.4); this.colony.draw(x, this.side ? tint(this.earth(), 0.16) : tint(G, 0.24), fine, 1.4, R); x.restore(); x.globalCompositeOperation = 'source-over'; // and the far edge catches the light
    this.colony.stores(x, PALE, n => (this.groups.get(n) || {}).twins || 0); x.restore(); this.drawGlow(x); this.drawHalls(x); this.border(x);
  },
  // White stones, set a pace apart. Each keeps its own bearing from the egg, and moves out when the border does.
  border(x) {
    const thin = Math.pow(this.cam.z / this.scale, 0.4), stones = (n, at) => { for (const [colour, dy, m] of [[this.side ? tint(this.earth(), -0.25) : tint(this.earth(), -0.22), 1.1, 1.12], [PALE, 0, 1]]) { x.fillStyle = colour; x.beginPath(); for (let i = 0; i < n; i++) { const [px, py] = at(i), r = (1.2 + 1.05 * hash(i, 13)) / thin * m, a = hash(i, 15) * 3; x.moveTo(px + Math.cos(a) * r * 1.2, py + dy / thin + Math.sin(a) * r * 1.2); x.ellipse(px, py + dy / thin, r * 1.2, r * 0.92, a, 0, TAU); } x.fill(); } };
    if (this.side) { const s = this.surface(), n = Math.floor(this.span * 2.4 / 10); stones(n, i => { const q = (i - n / 2) * 10 + 4 * hash(i, 14); return [q, s + 3.4 * (Math.sin(q * 0.022 + 1) + 0.5 * Math.sin(q * 0.057 - 2) + 0.25 * Math.sin(q * 0.12 + 1))]; }); }
    else { const n = 105 * Math.pow(2, Math.max(0, Math.round(Math.log2(TAU * this.span / 9.5 / 105 / thin)))); stones(n, i => { const a = (i + 0.3 * (hash(i, 14) - 0.5)) / n * TAU, r = this.edge(a) * REACH; return [Math.cos(a) * r, Math.sin(a) * r]; }); }
    this.drawMounds(x);
  },

  // ---- putting the sheets on screen
  // has anything changed enough since it was painted for anyone to see?
  drift() {
    const was = this.painted || (this.painted = { rooms: new Map(), rim: new Float32Array(RIM) }), { rooms } = this.colony; let edge = false, most = rooms.size !== was.rooms.size ? 9 : 0; for (let i = 0; i < RIM && !edge; i++) if (Math.abs(this.rim[i] - was.rim[i]) * REACH > 0.6) edge = true;
    for (const [k, c] of rooms) { const p = was.rooms.get(k); if (!p) { most = 9; break; } most = Math.max(most, Math.abs(c.r - p[0]), Math.abs(c.k + c.sides.reduce((a, q) => a + q.k, 0) - p[1]) * 40, c.gone !== p[2] ? 9 : 0); }
    if (edge) this.staleLand = true; if (edge || most > 0.4) this.staleDug = true; else return; was.rim.set(this.rim); was.rooms = new Map([...rooms].map(([k, c]) => [k, [c.r, c.k + c.sides.reduce((a, q) => a + q.k, 0), c.gone]]));
    this.moved = (this.moved || 0) + most; if (this.moved > 4) { this.moved = 0; this.staleLand = true; } // the loose earth round a hole can wait a little
  },
  // the same for the ways across open ground: the squares of screen where one has changed
  strayed() {
    const all = []; for (const l of [...this.lines, this.hunt]) {
      const w = l.was || (l.was = [0, 0, 0, 0, 0]), n = [l.k * 60, l.ax || 0, l.ay || 0, l.bx || 0, l.by || 0]; if (l.k < 0.02 && w[0] < 1.2) continue; if (!n.some((v, i) => Math.abs(v - w[i]) > 0.7) && (l.k === 1) === (w[0] === 60) && (l.k === 0) === (w[0] === 0)) continue; l.was = n;
      const us = [l.ax, l.qx, l.bx], vs = [l.ay, l.qy, l.by], [x0, y0] = this.cam.see(Math.min(...us) - 14, Math.min(...vs) - 14), [x1, y1] = this.cam.see(Math.max(...us) + 14, Math.max(...vs) + 14), box = [Math.floor(x0 * this.dpr), Math.floor(y0 * this.dpr), Math.ceil(x1 * this.dpr), Math.ceil(y1 * this.dpr)]; all.push(box); if (l.box) all.push(l.box); l.box = box;
    }
    return all.map(([x0, y0, x1, y1]) => { const X = Math.max(0, x0), Y = Math.max(0, y0); return [X, Y, Math.min(this.cv.width, x1) - X, Math.min(this.cv.height, y1) - Y]; }).filter(q => q[2] > 0 && q[3] > 0);
  },
  // the part of the map worth painting: the land, a good way round it, and whatever else is in view from home. Past that it is all one colour.
  frame(more) { const [l, t, r, b] = this.cam.land, { home, w, h } = this.cam, W = w / home.z / 2 * 1.06, H = h / home.z / 2 * 1.06, x = Math.min(l - more, home.x - W), y = Math.min(t - more, home.y - H); return { x, y, w: Math.max(r + more, home.x + W) - x, h: Math.max(b + more, home.y + H) - y }; },
  view(k = 1) { const { cam, w, h } = this, W = w / cam.z * k, H = h / cam.z * k; return { x: cam.x - W / 2, y: cam.y - H / 2, w: W, h: H }; },
  meet(a, b) { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) }; },
  // paints a sheet again if it has to be. All of the map if that is not too much, or else what is in view and some way round it.
  renew(name, stale, every, clear, paint) {
    const s = this[name] || (this[name] = { c: document.createElement('canvas'), at: -9, old: true, k: 0 }), { dpr, cam, clock } = this, k = cam.z * dpr, need = this.meet(this.view(), this.frame(150)), covers = s.R && need.x >= s.R.x - 0.5 && need.y >= s.R.y - 0.5 && need.x + need.w <= s.R.x + s.R.w + 0.5 && need.y + need.h <= s.R.y + s.R.h + 0.5, off = Math.abs(k / (s.k || 1) - 1);
    if (!(s.old || !covers || off > 0.6 || (off > 1e-4 && clock - s.at > 0.12) || (stale && clock - s.at > Math.max(every, (s.took || 0) * 0.008)))) return false; const began = performance.now();
    let R = this.frame(230); if (R.w * k > 4090 || R.h * k > 4090 || R.w * k * R.h * k > 9e6) { const v = this.view(1.5), [px, py] = cam.push; v.x -= clamp(px / cam.z * 0.12, -v.w * 0.14, v.w * 0.14); v.y -= clamp(py / cam.z * 0.12, -v.h * 0.14, v.h * 0.14); R = this.meet(v, R); if (!R.w || !R.h) R = this.view(1.1); }
    const W = Math.max(1, Math.ceil(R.w * k)), H = Math.max(1, Math.ceil(R.h * k)); if (s.c.width !== W || s.c.height !== H) { s.c.width = W; s.c.height = H; } const x = s.c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); if (clear) x.clearRect(0, 0, W, H); x.setTransform(k, 0, 0, k, -R.x * k, -R.y * k); paint(x, R); s.took = performance.now() - began; s.R = R; s.k = k; s.at = clock; s.old = false; return true;
  },
  // returns what has changed on screen: all of it, some squares, or nothing
  lay(x, real) {
    this.clock = (this.clock || 0) + real; const { cam, dpr } = this, seen = `${cam.x},${cam.y},${cam.z}`, shifted = seen !== this.seenFrom; this.seenFrom = seen;
    const a = this.renew('landS', this.staleLand, 0.1, false, (x, R) => { this.staleLand = false; this.landscape(x, R); }), b = this.renew('dugS', this.staleDug, 0.06, true, (x, R) => { this.staleDug = false; this.diggings(x, R); });
    const ways = this.strayed(), all = a || b || shifted || this.wipe || this.relay; if (!all && !ways.length) return null; this.relay = !!this.wipe;
    const put = s => { const [px, py] = cam.see(s.R.x, s.R.y), k = cam.z * dpr / s.k; if (Math.abs(k - 1) < 1e-4) x.setTransform(1, 0, 0, 1, Math.round(px * dpr), Math.round(py * dpr)); else x.setTransform(k, 0, 0, k, px * dpr, py * dpr); x.drawImage(s.c, 0, 0); };
    x.globalAlpha = 1; x.save(); if (!all) { x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); for (const q of ways) x.rect(...q); x.clip(); }
    if (this.wipe && this.before) { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.before, 0, 0); this.base(x); const k = this.wipe.t, far = Math.hypot(this.w, this.h) / cam.z * 0.5 + Math.hypot(cam.x, cam.y); x.save(); x.beginPath(); x.arc(0, 0, k * k * (3 - 2 * k) * far * 1.05, 0, TAU); x.clip(); } else this.before = null;
    if (all) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = this.side ? this.colour() : tint(this.earth(), -0.13); x.fillRect(0, 0, x.canvas.width, x.canvas.height); } put(this.landS); this.base(x); this.trodden(x); put(this.dugS); if (this.wipe && this.before) x.restore(); x.restore(); return all ? [[0, 0, this.cv.width, this.cv.height]] : ways;
  },
  // the ways out to food, and after prey: worn into the ground, not dug
  trodden(x) {
    const h = this.hunt, put = (l, k, w) => ({ x: l.ax, y: l.ay, qx: l.qx, qy: l.qy, ex: l.bx, ey: l.by, k, w }), ways = this.lines.filter(l => l.k > 0.02).map(l => put(l, l.k, 10)); if (h.key && h.k > 0.02 && h.ax !== undefined) ways.push(put(h, ease(h.k * 1.4), 8)); if (!ways.length) return;
    const f = this.floor(), s = this.side ? this.earth() : this.colour(); x.save(); x.translate(0, 1.6); this.colony.trod(x, ways, tint(s, 0.16), 0.6); x.translate(0, -1.6); this.colony.trod(x, ways, mixHex(s, f, 0.6), 0.6); x.restore();
  },
  // the picture as it is, kept so that the next ground can spread over it
  hold() { if (!this.cv.width || !this.settled) return; const c = this.before || (this.before = document.createElement('canvas')); c.width = this.cv.width; c.height = this.cv.height; c.getContext('2d').drawImage(this.cv, 0, 0); },
});
