// Every creature is one flat silhouette seen from above, facing right, built from a few parts:
// legs that walk, a body of ellipses, and pale markings. A body is about one unit long.

const BUGS = {
  // the food chain
  drone: { body: [[-0.24, 0.2, 0.13], [0.03, 0.1, 0.08], [0.24, 0.13, 0.12]], legs: [3, -0.06, 0.12, 0.3], jaw: 0.12, feel: 0.2, eyes: [[0.27, 0.06, 0.035]] },
  queen: { body: [[-0.24, 0.3, 0.19], [0.1, 0.11, 0.1], [0.3, 0.13, 0.13]], legs: [3, 0, 0.2, 0.34], jaw: 0.1, feel: 0.24, eyes: [[0.33, 0.065, 0.036]], bands: [[-0.36, 0.15], [-0.24, 0.17], [-0.12, 0.15]] },
  nest: { body: [[0, 0.42, 0.36]], legs: [5, -0.3, 0.28, 0.24], eyes: [[0.3, 0.09, 0.045]], holes: [[-0.2, 0, 0.085], [0.02, 0.17, 0.065], [0.02, -0.17, 0.065], [-0.17, 0.2, 0.04], [-0.17, -0.2, 0.04]] },
  greaterqueen: { body: [[-0.28, 0.32, 0.24], [0.08, 0.12, 0.13], [0.3, 0.15, 0.15]], legs: [4, -0.06, 0.22, 0.38], jaw: 0.16, feel: 0.3, eyes: [[0.34, 0.075, 0.042]], bands: [[-0.48, 0.14], [-0.37, 0.2], [-0.26, 0.21], [-0.15, 0.18]], horns: [[0.36, 0.13, 0.13]] },
  hive: { body: [[-0.26, 0.2, 0.24], [-0.06, 0.24, 0.32], [0.16, 0.22, 0.27], [0.33, 0.13, 0.16]], legs: [6, -0.34, 0.26, 0.26], eyes: [[0.38, 0.07, 0.04]], bands: [[-0.26, 0.2], [-0.12, 0.26], [0.04, 0.27], [0.19, 0.22]] },
  hivequeen: { body: [[-0.3, 0.34, 0.26], [0.1, 0.13, 0.15], [0.32, 0.15, 0.16]], legs: [4, 0, 0.22, 0.4], jaw: 0.18, feel: 0.34, wings: [[0.06, 0.62, 0.15, 2.5]], eyes: [[0.36, 0.085, 0.045]], holes: [[-0.48, 0, 0.045], [-0.36, 0.09, 0.045], [-0.36, -0.09, 0.045], [-0.22, 0, 0.06], [-0.2, 0.14, 0.035], [-0.2, -0.14, 0.035]], horns: [[0.4, 0.12, 0.16]] },
  empress: { body: [[-0.32, 0.33, 0.3], [0.06, 0.15, 0.19], [0.3, 0.19, 0.22]], legs: [5, -0.1, 0.22, 0.42], jaw: 0.22, eyes: [[0.36, 0.1, 0.045], [0.26, 0.15, 0.028]], bands: [[-0.52, 0.17], [-0.4, 0.25], [-0.28, 0.27], [-0.16, 0.24]], horns: [[0.36, 0.17, 0.24], [0.22, 0.21, 0.17], [0.46, 0.08, 0.17]] },
  prophet: { body: [[-0.3, 0.17, 0.11], [0.12, 0.34, 0.32]], legs: [4, -0.36, -0.12, 0.34], arms: [5, 0.38, 0.26], eyes: [[0.36, 0.1, 0.045]], folds: [0.1, 0, 0.2] },
  goddess: { body: [[0, 0.2, 0.2]], arms: [9, 0.16, 0.42], big: [[0.03, 0, 0.1]] },
  pantheon: { body: [[-0.2, 0.17, 0.17], [0.12, 0.17, 0.17]], extra: [[-0.02, 0.21, 0.15], [-0.02, -0.21, 0.15]], arms: [11, 0.3, 0.26], eyes: [], holes: [[-0.2, 0, 0.06], [0.13, 0, 0.08], [-0.02, 0.21, 0.055], [-0.02, -0.21, 0.055]] },
  pantheon2: { body: [[0, 0.36, 0.36]], arms: [12, 0.33, 0.2], web: [6, 0.27] },
  pantheon3: { body: [[-0.03, 0.4, 0.33]], arms: [7, 0.34, 0.2], folds: [-0.05, 0, 0.24], eyes: [[0.27, 0.08, 0.05]] },
  pantheon4: { body: [[-0.03, 0.42, 0.37]], arms: [10, 0.36, 0.24], folds: [-0.08, 0, 0.27], eyes: [[0.27, 0.08, 0.05], [0.18, 0.2, 0.035]] },
  pantheon5: { body: [[-0.03, 0.44, 0.41]], arms: [14, 0.38, 0.24], folds: [-0.1, 0, 0.3], eyes: [[0.29, 0.07, 0.05], [0.22, 0.18, 0.04], [0.1, 0.28, 0.03]] },
  overmind: { body: [[0, 0.36, 0.36]], arms: [8, 0.32, 0.3], big: [[0.08, 0, 0.2]] },
  overmind2: { body: [[0, 0.38, 0.38]], arms: [10, 0.34, 0.3], big: [[0.1, 0.15, 0.13], [0.1, -0.15, 0.13]] },
  overmind3: { body: [[0, 0.4, 0.4]], arms: [12, 0.36, 0.28], big: [[0.18, 0, 0.13], [-0.1, 0.18, 0.12], [-0.1, -0.18, 0.12]] },
  overmind4: { body: [[0, 0.42, 0.42]], arms: [14, 0.38, 0.28], big: [[0.09, 0, 0.17], [-0.2, 0.2, 0.07], [-0.2, -0.2, 0.07], [0.12, 0.28, 0.06], [0.12, -0.28, 0.06]] },
  overmind5: { body: [[0, 0.44, 0.44]], arms: [18, 0.4, 0.26], big: [[0, 0, 0.14], [0.27, 0, 0.09], [0.08, 0.26, 0.09], [0.08, -0.26, 0.09], [-0.22, 0.16, 0.09], [-0.22, -0.16, 0.09]] },
  overmind6: { body: [[0, 0.46, 0.46]], arms: [24, 0.42, 0.26], big: [[0.05, 0, 0.27]], crown: [16, 0.38, 0.022] },
  // the army
  swarmling: { body: [[-0.2, 0.18, 0.1], [0.12, 0.2, 0.12]], legs: [3, -0.1, 0.12, 0.28], jaw: 0.2, eyes: [[0.2, 0.055, 0.032]] },
  stinger: { body: [[-0.12, 0.2, 0.14], [0.16, 0.16, 0.13]], legs: [4, -0.12, 0.2, 0.32], tail: [0.42, 0.1], claws: [0.3, 0.13], eyes: [[0.22, 0.05, 0.03]] },
  spider: { body: [[-0.22, 0.22, 0.19], [0.12, 0.13, 0.12]], legs: [4, 0, 0.2, 0.52], eyes: [[0.19, 0.04, 0.026], [0.15, 0.085, 0.018]], holes: [[-0.24, 0, 0.05]] },
  mosquito: { body: [[-0.2, 0.24, 0.06], [0.08, 0.11, 0.09], [0.24, 0.07, 0.07]], legs: [3, 0, 0.14, 0.48], wings: [[0.06, 0.46, 0.09, 2.3]], spear: 0.32, eyes: [[0.26, 0.045, 0.026]] },
  locust: { body: [[-0.16, 0.32, 0.1], [0.2, 0.12, 0.12]], legs: [2, 0.1, 0.24, 0.26], kick: 0.44, feel: 0.16, wings: [[0.06, 0.5, 0.06, 2.85]], eyes: [[0.24, 0.085, 0.034]] },
  roach: { body: [[-0.06, 0.38, 0.22], [0.28, 0.11, 0.14]], legs: [3, -0.16, 0.18, 0.32], feel: 0.46, eyes: [[0.33, 0.07, 0.028]], seam: [-0.42, 0.18] },
  giantspider: { body: [[-0.26, 0.28, 0.26], [0.13, 0.16, 0.15]], legs: [4, 0, 0.22, 0.6], jaw: 0.14, eyes: [[0.22, 0.05, 0.03], [0.17, 0.1, 0.022]], bands: [[-0.36, 0.17], [-0.22, 0.2]] },
  centipede: { body: [[-0.52, 0.09, 0.07], [-0.38, 0.1, 0.09], [-0.24, 0.1, 0.1], [-0.1, 0.1, 0.105], [0.04, 0.1, 0.105], [0.18, 0.1, 0.1], [0.33, 0.12, 0.12]], legs: [8, -0.5, 0.24, 0.2], jaw: 0.16, feel: 0.22, eyes: [[0.37, 0.055, 0.03]] },
  wasp: { body: [[-0.3, 0.24, 0.13], [0.06, 0.13, 0.12], [0.26, 0.09, 0.11]], legs: [3, 0, 0.14, 0.3], wings: [[0.08, 0.5, 0.1, 2.45], [0.02, 0.36, 0.08, 2.75]], spear2: 0.14, feel: 0.16, eyes: [[0.29, 0.07, 0.032]], bands: [[-0.42, 0.09], [-0.32, 0.12], [-0.21, 0.12]] },
  devourer: { body: [[-0.22, 0.28, 0.23], [0.16, 0.26, 0.27]], legs: [4, -0.3, 0.1, 0.34], maw: 0.2, eyes: [[0.12, 0.17, 0.035]] },
  goon: { body: [[-0.2, 0.26, 0.25], [0.14, 0.24, 0.3], [0.36, 0.1, 0.12]], legs: [3, -0.28, 0.02, 0.34], claws: [0.34, 0.2], eyes: [[0.38, 0.06, 0.032]], bands: [[-0.26, 0.19], [-0.12, 0.2]] },
  // energy
  nightbug: { body: [[-0.16, 0.26, 0.2], [0.16, 0.12, 0.13]], legs: [3, -0.12, 0.12, 0.26], feel: 0.16, eyes: [[0.2, 0.06, 0.03]], holes: [[-0.26, 0, 0.09]] },
  moth: { body: [[-0.14, 0.24, 0.07], [0.12, 0.09, 0.08]], wings: [[0.06, 0.52, 0.2, 2.0], [-0.02, 0.38, 0.16, 2.6]], feel: 0.2, eyes: [[0.15, 0.045, 0.026]] },
  bat: { body: [[-0.06, 0.2, 0.11], [0.16, 0.1, 0.1]], wings: [[0.06, 0.56, 0.2, 1.85]], horns: [[0.2, 0.07, 0.1]], eyes: [[0.19, 0.045, 0.026]] },
};

// what the swarm keeps: a cut of meat with a ring of bone, and a curled grub
const STOCK = {
  '@meat': (x, walk, ink, pale) => { x.fillStyle = pale; x.beginPath(); x.moveTo(-0.44, 0.02); x.bezierCurveTo(-0.48, -0.36, -0.1, -0.44, 0.14, -0.36); x.bezierCurveTo(0.44, -0.3, 0.52, -0.02, 0.36, 0.18); x.bezierCurveTo(0.24, 0.34, 0.12, 0.26, -0.02, 0.36); x.bezierCurveTo(-0.2, 0.46, -0.42, 0.34, -0.44, 0.02); x.fill(); x.strokeStyle = ink; x.lineWidth = 0.07; x.beginPath(); x.arc(0.1, -0.08, 0.12, 0, Math.PI * 2); x.stroke(); },
  '@larva': (x, walk, ink, pale) => {
    const curl = 0.16 * Math.sin(walk), a0 = -2.5 - curl, a1 = 1.35 + curl, r = 0.27; x.lineCap = 'round'; x.strokeStyle = pale; x.lineWidth = 0.34; x.beginPath(); x.arc(0, 0, r, a0, a1); x.stroke();
    x.strokeStyle = ink; x.lineWidth = 0.035; for (let i = 1; i < 6; i++) { const a = a0 + (a1 - a0) * i / 6; x.beginPath(); x.moveTo(Math.cos(a) * (r + 0.13), Math.sin(a) * (r + 0.13)); x.lineTo(Math.cos(a) * (r + 0.01), Math.sin(a) * (r + 0.01)); x.stroke(); }
    x.fillStyle = ink; x.beginPath(); x.arc(Math.cos(a1 + 0.35) * r, Math.sin(a1 + 0.35) * r, 0.065, 0, Math.PI * 2); x.fill();
  },
};

// the marks of each strain. A name with a strain looks like "drone~nurse".
const BACKS = ['worker', 'breeder', 'nurse'];
const UNDER = {
  guard: (x, b) => { const [cx, rx, ry] = b.body[0]; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.56 + i * 0.147), c = Math.cos(a), s = Math.sin(a), px = -s, py = c, w = 0.045; x.beginPath(); x.moveTo(cx + c * rx * 0.9 + px * w, s * ry * 0.9 + py * w); x.lineTo(cx + c * (rx + 0.17), s * (ry + 0.17)); x.lineTo(cx + c * rx * 0.9 - px * w, s * ry * 0.9 - py * w); x.fill(); } },
  scout: (x, b, walk) => { const e = b.body[b.body.length - 1], hx = e[0] + e[1] * 0.6; x.lineWidth = 0.03; for (const s of [1, -1]) { const w = Math.sin(walk * 0.7 + s) * 0.04; x.beginPath(); x.moveTo(hx, s * e[2] * 0.4); x.quadraticCurveTo(hx + 0.3, s * 0.1, hx + 0.36, s * (0.3 + w)); x.stroke(); } },
};
const OVER = {
  worker: (x, b, walk, ink, pale, [cx, rx, ry]) => { x.fillStyle = ink; x.beginPath(); x.ellipse(cx, 0, rx * 0.84, ry * 0.84, 0, 0, 7); x.fill(); x.strokeStyle = pale; x.lineWidth = Math.max(0.045, ry * 0.26); for (const s of [1, -1]) { x.beginPath(); x.moveTo(cx - rx * 0.55, s * ry * 0.36); x.lineTo(cx + rx * 0.55, s * ry * 0.36); x.stroke(); } },
  breeder: (x, b, walk, ink, pale, [cx, rx, ry]) => { x.fillStyle = ink; x.beginPath(); x.ellipse(cx, 0, rx * 0.84, ry * 0.84, 0, 0, 7); x.fill(); x.fillStyle = pale; const r = Math.max(0.045, Math.min(rx, ry) * 0.34); for (const [u, v] of [[-0.42, 0], [0.24, 0.46], [0.24, -0.46]]) { x.beginPath(); x.ellipse(cx + u * rx, v * ry, r * 1.2, r, 0, 0, 7); x.fill(); } },
  nurse: (x, b, walk, ink, pale, [cx, rx, ry]) => { x.fillStyle = ink; x.beginPath(); x.ellipse(cx, 0, rx * 0.84, ry * 0.84, 0, 0, 7); x.fill(); x.strokeStyle = pale; x.lineWidth = Math.max(0.045, Math.min(rx, ry) * 0.26); x.beginPath(); x.ellipse(cx, 0, rx * 0.5, ry * 0.52, 0, 0, 7); x.stroke(); },
  scout: (x, b, walk, ink, pale) => { const e = b.body[b.body.length - 1], hx = e[0] + e[1] * 0.6; x.fillStyle = pale; for (const s of [1, -1]) { const w = Math.sin(walk * 0.7 + s) * 0.04; x.beginPath(); x.arc(hx + 0.36, s * (0.31 + w), 0.055, 0, 7); x.fill(); } },
  butcher: (x, b, walk, ink, pale) => { const e = b.body[b.body.length - 1], hx = e[0] + e[1] * 0.5, y = e[2] * 0.7; x.fillStyle = pale; for (const s of [1, -1]) { const g = Math.sin(walk + s) * 0.03; x.beginPath(); x.moveTo(hx, s * y); x.quadraticCurveTo(hx + 0.22, s * (y + 0.22 + g), hx + 0.36, s * (0.05 + g)); x.quadraticCurveTo(hx + 0.2, s * (y + 0.06 + g), hx, s * y); x.fill(); } },
  lantern: (x, b, walk, ink, pale) => { const [cx, rx, ry] = b.body[0], r = Math.min(0.12, Math.max(0.075, ry * 0.55)), at = cx - rx - r * 0.2; x.fillStyle = x.strokeStyle = pale; x.beginPath(); x.arc(at, 0, r, 0, 7); x.fill(); x.lineWidth = 0.03; const k = 1 + 0.12 * Math.sin(walk * 0.5); for (let i = 0; i < 5; i++) { const a = Math.PI * (0.64 + i * 0.18); x.beginPath(); x.moveTo(at + Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4); x.lineTo(at + Math.cos(a) * r * 2 * k, Math.sin(a) * r * 2 * k); x.stroke(); } },
};

function drawBug(x, name, walk, ink, pale) {
  if (STOCK[name]) { STOCK[name](x, walk, ink, pale); return; }
  const [kind, ...marks] = name.split('~'), b = BUGS[kind] || BUGS.drone, TAU = Math.PI * 2, blob = (cx, cy, rx, ry, a = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, TAU); x.fill(); };
  const mirror = (f) => { f(1); f(-1); };
  x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = ink;
  const wide = Math.max(...b.body.map(s => s[2]));

  if (b.arms) { // tentacles, all the way round
    const [n, from, len] = b.arms; x.lineWidth = 0.035;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * TAU, sway = Math.sin(walk + i * 2.1) * 0.22, c = Math.cos(a), s = Math.sin(a), L = len * (0.85 + 0.15 * Math.sin(i * 5.3)), m = from + L * 0.55, e = from + L;
      x.beginPath(); x.moveTo(c * from * 0.8, s * from * 0.8); x.quadraticCurveTo(Math.cos(a - sway) * m, Math.sin(a - sway) * m, Math.cos(a + sway) * e, Math.sin(a + sway) * e); x.stroke(); blob(Math.cos(a + sway) * e, Math.sin(a + sway) * e, 0.032, 0.032);
    }
  }
  if (b.legs) {
    const [n, back, front, len] = b.legs;
    for (let i = 0; i < n; i++) mirror(side => {
      const t = n > 1 ? i / (n - 1) : 0.5, hx = back + (front - back) * t, fan = (t - 0.5) * 1.5, step = Math.sin(walk + (i + (side > 0 ? 0 : 1)) * Math.PI) * 0.2, a = Math.PI / 2 - fan - step, y0 = Math.min(wide * 0.5, 0.12);
      const kx = hx + Math.cos(a) * len * 0.5, ky = y0 + Math.sin(a) * len * 0.62, fx = kx + Math.cos(a + 0.35 - fan * 0.5) * len * 0.62, fy = ky + Math.sin(a + 0.35 - fan * 0.5) * len * 0.5;
      x.lineWidth = 0.04; x.beginPath(); x.moveTo(hx, side * y0 * 0.6); x.lineTo(kx, side * ky); x.stroke(); x.lineWidth = 0.028; x.beginPath(); x.moveTo(kx, side * ky); x.lineTo(fx, side * fy); x.stroke();
    });
  }
  if (b.kick) mirror(s => { x.lineWidth = 0.055; x.beginPath(); x.moveTo(0, s * 0.07); x.lineTo(-0.2, s * 0.27); x.stroke(); x.lineWidth = 0.03; x.beginPath(); x.moveTo(-0.2, s * 0.27); x.lineTo(-b.kick, s * 0.13); x.stroke(); });
  if (b.wings) for (const [wx, len, w, a] of b.wings) mirror(s => { const beat = Math.sin(walk * 1.5) * 0.1; x.save(); x.translate(wx, s * 0.05); x.rotate(s * (a + beat)); x.globalAlpha *= 0.62; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * 0.5, -w * 1.15, len, 0); x.quadraticCurveTo(len * 0.5, w * 1.15, 0, 0); x.fill(); x.restore(); });
  if (b.tail) { const [len, r] = b.tail; x.lineWidth = 0.075; const sw = Math.sin(walk * 0.5) * 0.06; x.beginPath(); x.moveTo(-0.25, 0); x.quadraticCurveTo(-len - 0.06, sw, -len, 0.12 + sw); x.stroke(); blob(-len + 0.02, 0.14 + sw, 0.06, 0.05); x.beginPath(); x.moveTo(-len, 0.12 + sw); x.lineTo(-len + 0.17, 0.2 + sw); x.lineTo(-len + 0.05, 0.19 + sw); x.fill(); }
  if (b.feel) mirror(s => { x.lineWidth = 0.022; const h = b.body[b.body.length - 1], hx = h[0] + h[1] * 0.7, w = Math.sin(walk * 0.7 + s) * 0.03; x.beginPath(); x.moveTo(hx, s * h[2] * 0.4); x.quadraticCurveTo(hx + b.feel * 0.5, s * (h[2] * 0.4 + b.feel * 0.15), hx + b.feel * 0.9, s * (h[2] * 0.5 + b.feel * 0.55 + w)); x.stroke(); });
  if (b.horns) for (const [hx, hy, len] of b.horns) mirror(s => { x.beginPath(); x.moveTo(hx - 0.06, s * hy * 0.8); x.quadraticCurveTo(hx + len * 0.4, s * (hy + len * 0.6), hx + len, s * (hy + len * 0.35)); x.quadraticCurveTo(hx + len * 0.4, s * hy, hx + 0.04, s * hy * 0.5); x.fill(); });
  if (b.jaw) mirror(s => { const h = b.body[b.body.length - 1], jx = h[0] + h[1] * 0.75, j = b.jaw; x.beginPath(); x.moveTo(jx - 0.03, s * h[2] * 0.7); x.quadraticCurveTo(jx + j * 0.9, s * (h[2] * 0.9), jx + j, s * 0.012); x.quadraticCurveTo(jx + j * 0.5, s * h[2] * 0.45, jx - 0.02, s * h[2] * 0.2); x.fill(); });
  if (b.spear) { const h = b.body[b.body.length - 1]; x.lineWidth = 0.022; x.beginPath(); x.moveTo(h[0], 0); x.lineTo(h[0] + b.spear, 0); x.stroke(); }
  if (b.spear2) { const h = b.body[0]; x.beginPath(); x.moveTo(h[0] - h[1] * 0.8, 0.05); x.lineTo(h[0] - h[1] - b.spear2, 0); x.lineTo(h[0] - h[1] * 0.8, -0.05); x.fill(); }
  if (b.claws) mirror(s => { const [cx, r] = b.claws, g = Math.sin(walk * 0.6 + s) * 0.1; x.lineWidth = 0.05; x.beginPath(); x.moveTo(0.16, s * 0.08); x.lineTo(cx, s * (0.16 + r * 0.7)); x.stroke(); x.save(); x.translate(cx + r * 0.5, s * (0.14 + r * 0.7)); x.scale(1, s); x.rotate(-0.5); x.beginPath(); x.arc(0, 0, r * 0.62, 0.5 + g, TAU - 0.15 - g); x.lineTo(r * 0.08, 0); x.fill(); x.restore(); });

  for (const m of marks) if (UNDER[m]) UNDER[m](x, b, walk);
  for (const [cx, rx, ry] of b.body) blob(cx, 0, rx, ry);
  if (b.extra) for (const [cx, cy, r] of b.extra) blob(cx, cy, r, r);

  x.fillStyle = x.strokeStyle = pale;
  if (b.bands) for (const [cx, h] of b.bands) { x.lineWidth = 0.034; x.beginPath(); x.moveTo(cx - 0.03, -h * 0.78); x.quadraticCurveTo(cx + 0.045, 0, cx - 0.03, h * 0.78); x.stroke(); }
  if (b.holes) for (const [cx, cy, r] of b.holes) blob(cx, cy, r, r);
  if (b.seam) { x.lineWidth = 0.022; x.beginPath(); x.moveTo(b.seam[0], 0); x.lineTo(b.seam[1], 0); x.stroke(); }
  if (b.folds) { const [cx, cy, r] = b.folds; x.lineWidth = 0.03; for (let i = 0; i < 4; i++) mirror(s => { const o = r * (0.25 + i * 0.24), sx = cx - r * 0.95 + i * r * 0.18; x.beginPath(); x.moveTo(sx, s * o * 0.35); x.bezierCurveTo(sx + r * 0.3, s * (o + 0.05), sx + r * 0.55, s * (o - 0.09), sx + r * (1.1 - i * 0.2), s * o * 0.8); x.stroke(); }); }
  if (b.web) { const [n, r] = b.web; x.lineWidth = 0.022; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.26, c = (i + 2) / n * TAU + 0.26; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(c) * r, Math.sin(c) * r); x.stroke(); blob(Math.cos(a) * r, Math.sin(a) * r, 0.05, 0.05); } blob(0, 0, 0.07, 0.07); }
  if (b.crown) { const [n, r, s] = b.crown; for (let i = 0; i < n; i++) blob(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, s, s); }
  if (b.maw) { const r = b.maw; x.beginPath(); x.moveTo(0.46, -r * 0.95); x.quadraticCurveTo(0.14, 0, 0.46, r * 0.95); x.lineTo(0.36, r * 0.5); x.lineTo(0.42, r * 0.28); x.lineTo(0.3, 0); x.lineTo(0.42, -r * 0.28); x.lineTo(0.36, -r * 0.5); x.closePath(); x.fill(); }
  // a second mark on the same insect goes on its shoulders instead of its back, and round ones wear theirs behind the eyes
  let back = 0; for (const m of marks) if (OVER[m]) { const [cx, rx, ry] = b.body[0], one = b.body.length === 1, seg = i => one ? [cx + rx * (i ? 0.3 : -0.48), rx * 0.48, ry * 0.5] : b.body[i ? b.body.length - 1 : 0]; OVER[m](x, b, walk, ink, pale, BACKS.includes(m) ? seg(back++) : null); } else if (/^scars\d/.test(m)) OVER.scars(x, b, walk, ink, pale, null, +m.slice(5));
  x.fillStyle = x.strokeStyle = pale;
  for (const [ex, ey, r] of b.eyes || []) mirror(s => blob(ex, s * ey, r, r));
  for (const [ex, ey, r] of b.big || []) { x.fillStyle = pale; blob(ex, ey, r, r); x.fillStyle = ink; blob(ex + r * 0.22, ey, r * 0.48, r * 0.48); x.fillStyle = pale; blob(ex + r * 0.36, ey - r * 0.16, r * 0.13, r * 0.13); }
}

// Baked frames: name, size in pixels, four steps of a walk
const Bake = {
  store: new Map(),
  // halo is an outline in the colour of the ground, so a bug stands out from the crowd under it
  get(name, px, dpr, ink, pale, halo) {
    const key = `${name}|${px}|${dpr}|${ink}|${halo || ''}`; let f = this.store.get(key); if (f) return f;
    if (this.store.size > 160) this.store.clear();
    const box = Math.ceil(px * 1.7 * dpr); f = [0, 1, 2, 3].map(i => { const c = document.createElement('canvas'); c.width = c.height = box; const x = c.getContext('2d'); x.translate(box / 2, box / 2); x.scale(px * dpr, px * dpr);
      if (halo) { const e = Math.min(0.055, 2.2 / px); for (let k = 0; k < 8; k++) { x.save(); x.translate(Math.cos(k * 0.785) * e, Math.sin(k * 0.785) * e); drawBug(x, name, i / 4 * Math.PI * 2, halo, halo); x.restore(); } }
      drawBug(x, name, i / 4 * Math.PI * 2, ink, pale); return c; });
    f.box = px * 1.7; this.store.set(key, f); return f;
  },
};
