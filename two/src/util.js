export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, k) => a + (b - a) * k;
export const ease = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
export const hash = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
export const turn = d => Math.atan2(Math.sin(d), Math.cos(d)); // an angle, the short way round
// chance that can be saved and picked up again where it was
export class Dice {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  get() { let t = (this.s = (this.s + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  in(a, b) { return a + (b - a) * this.get(); }
  int(n) { return Math.floor(this.get() * n); }
  // a whole number that comes to v on average
  round(v) { const n = Math.floor(v); return n + (this.get() < v - n ? 1 : 0); }
}
