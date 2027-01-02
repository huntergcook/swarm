// A body, drawn from what it is made of. Nobody designed these one by one: every part is as long, as round or as armed as the
// numbers in its kind say, so wherever a kind drifts to, this is what it looks like when it gets there.
import { Pen } from './pen.js';
import { clamp, hash } from './util.js';

export const REACH = 0.86; // how far from the middle any of it ever gets, where a body is 1 long
const up = v => Math.max(0, v), down = v => Math.max(0, -v);
// ink and pale: the two colours it is drawn in. Those that have lived with the dead for long enough are the other way round.
export function drawBug(x, kind, walk, px, { ink = '#17131a', pale = '#fff', queen = 0, plain = false } = {}) {
  const g = kind.g, ghost = g.pale > 0.3; if (ghost) [ink, pale] = [pale, ink]; const p = new Pen(x, ink, pale, walk, px, 1), s = kind.id, small = px < 30, style = Math.floor(hash(s + 1, 3) * 4), J = up(g.jaw), B = g.belly + queen * 1.1, S = up(g.shell), F = g.feel, P = up(g.paddle), L = up(g.leaf), bold = small ? 1.25 : 1;
  const ry = clamp(0.112 + 0.1 * B, 0.05, 0.3), rx = clamp(0.19 + 0.035 * B + 0.03 * down(g.belly) + queen * 0.06, 0.16, 0.33), bx = -0.16 - rx * 0.72, tx = 0.07, tr = 0.062 + 0.02 * S + 0.012 * J, hx = 0.245, hr = 0.078 + 0.04 * J - 0.012 * up(F), reach = clamp(0.33 + 0.2 * g.leg - 0.05 * S, 0.17, 0.56), w = clamp(0.05 - 0.014 * g.leg + 0.008 * S, 0.03, 0.07) * bold;
  // leaves first: they lie under everything else
  if (L > 0.12) { const n = 2 + Math.round(L * 3); for (let i = 0; i < n; i++) { const u = bx + rx * (0.75 - (1.7 * i) / n); p.both(() => p.leaf(u, ry * 0.3, (100 + i * 14) * (Math.PI / 180), 0.14 + 0.2 * L + ry * 0.7, 0.045 + 0.05 * L, 26)); } }
  p.legs([[tx - 0.045, 0.045, 140 + 6 * g.leg, reach * 1.14], [tx, 0.05, 98, reach * 0.94], [tx + 0.05, 0.045, 46 - 6 * g.leg, reach]], { w, bend: 0.3 + 0.1 * g.leg, paddle: P > 0.15 ? 0.5 + P * 0.7 : 0, spurs: S > 0.5 });
  if (!small || F > 0) { const len = clamp(0.24 + 0.3 * F, 0.08, 0.52); p.feelers(hx + hr * 0.5, hr * 0.4, len, { club: F < -0.3, plume: F > 0.6, wide: 0.42 }); }
  if (J > 0.22) { const l = 0.1 + 0.27 * J, o = hr * 0.75 + 0.13 * J; p.both(() => { const q = p.whip(hx + hr * 0.55, hr * 0.62, hx + hr * 0.7 + l * 0.55, o * 1.5, hx + hr * 0.7 + l, 0.012, 0.052 + 0.03 * J, 0.008, 9); if (px > 30) for (const j of [4, 6]) p.thorn(q[j][0], q[j][1] - q[j][2] * 0.3, -1.75, 0.045, 0.03); }); } else p.jaws(hx + hr * 0.7, hr * 0.62, 0.075 - 0.03 * down(g.jaw));
  p.limb([bx + rx * 0.8, 0, 0.05], [tx, 0, 0.07], [hx, 0, 0.06]); p.egg(tx, 0, 0.105 + 0.02 * S, tr * 1.05); p.skull(hx, hr * 1.02, hr);
  if (S > 0.3 && !plain) { p.mail(bx, rx, ry, 4 + Math.round(S * 2), 0.02 + 0.05 * S, px > 20 ? 0.02 : 0); p.shield(tx, 0.11 + 0.02 * S, tr * 1.5, 0.03 * S, px > 24 ? 1 : 0); } else p.drop(bx, rx, ry, 1.08 + 0.25 * down(g.belly));
  if (px < 11 || plain) { if (plain) p.eye(hx + hr * 0.16, hr * 0.62, 0.028); return; }
  // marks: each kind has its own. The dark ones have next to none.
  const mark = clamp(1 - down(g.pale) * 1.8, 0, 1); if (S <= 0.3 && mark > 0.25) { if (style === 0) p.bands(bx, rx, ry, 2 + Math.round(up(B) * 2 + (rx > 0.2 ? 1 : 0)), -0.66, 0.42, 0.8 * mark); else if (style === 1) p.plates(bx, rx, ry, 3 + Math.round(up(B) * 2), 0.026 * bold * mark); else if (style === 2) { p.pale(); const n = 3 + Math.round(up(B) * 2); if (small) p.egg(bx - rx * 0.15, 0, rx * 0.5, ry * 0.42); else p.both(() => { for (let i = 0; i < n; i++) { const u = -0.6 + (1.15 * i) / (n - 1); p.egg(bx + u * rx, Math.sqrt(1 - u * u) * ry * 0.5, 0.022 + ry * 0.12, 0.016 + ry * 0.1); } }); p.ink(); } else { p.pale(); p.egg(bx - rx * 0.12, 0, rx * 0.44, ry * 0.5); p.ink(); p.egg(bx - rx * 0.06, 0, rx * 0.25, ry * 0.28); if (px > 40) { p.pale(); p.egg(bx + rx * 0.02, 0, rx * 0.07); p.ink(); } } }
  if (px > 24) { p.eye(hx + hr * 0.16, hr * 0.62, clamp(0.024 - 0.01 * F, 0.008, 0.036)); if (px > 40 && mark > 0.4 && S <= 0.3) { p.pale(); p.egg(tx - 0.01, 0, 0.032, 0.013); p.ink(); } }
}
