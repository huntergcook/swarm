// The growth graphic. Every kind of creature is one ribbon wound around the centre, and each
// full lap means ten times as many. New kinds wind on outside the old ones, so the figure starts
// as a single short arc and ends as a dense disc. Plain canvas 2D, repainted only when it moves.

const TURN = Math.PI * 2;
// jewel beetle: old creatures sink into violet, the newest is bright green
const RAMPS = {
  light: [[84, 42, 122], [66, 76, 148], [38, 114, 152], [20, 146, 134], [58, 178, 106], [134, 204, 62]],
  dark: [[124, 82, 176], [92, 104, 190], [54, 138, 184], [32, 168, 154], [72, 194, 118], [156, 220, 84]],
};
const rampAt = (ramp, t) => {
  const x = Math.max(0, Math.min(1, t)) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(x));
  return ramp[i].map((v, k) => Math.round(v + (ramp[i + 1][k] - v) * (x - i)));
};
// place of a creature in the ramp, counted from the newest of n
const shade = (fromTop, n) => 1 - fromTop * Math.min(0.2, 1 / Math.max(1, n - 1));

class Growth {
  constructor(canvas, onPick) {
    this.cv = canvas; this.x = canvas.getContext('2d'); this.bands = []; this.size = 0; this.dirty = true; this.picked = null; this.calm = false;
    this.ramp = RAMPS.light;
    canvas.addEventListener('click', e => { const id = this.hit(e); if (id) onPick(id); });
    canvas.addEventListener('pointermove', e => { canvas.style.cursor = this.hit(e) ? 'pointer' : ''; });
  }

  resize(size, dpr) { this.size = size; this.cv.width = this.cv.height = Math.round(size * dpr); this.x.setTransform(dpr, 0, 0, dpr, 0, 0); this.dirty = true; }
  theme(dark, ground, quiet) { this.ramp = dark ? RAMPS.dark : RAMPS.light; this.ground = ground; this.quiet = quiet; this.dirty = true; }
  pick(id) { if (this.picked !== id) { this.picked = id; this.dirty = true; } }
  pulse(id) { const b = this.bands.find(q => q.id === id); if (b && !this.calm) b.glow = 1; }

  // list runs from the innermost ribbon outwards: { id, laps }
  set(list, restart) {
    const old = new Map(restart ? [] : this.bands.map(b => [b.id, b])), n = list.length;
    this.bands = list.map((q, i) => {
      const t = shade(n - 1 - i, n), b = old.get(q.id) || { id: q.id, v: 0, t, glow: 0 };
      b.goal = q.laps; b.tone = t; return b;
    });
    this.dirty = this.dirty || !!restart || old.size !== n;
  }

  step(dt) {
    let moved = this.dirty; const ease = this.calm ? 1 : 1 - Math.exp(-dt * 5);
    for (const b of this.bands) {
      const lap = Math.floor(b.v), dv = b.goal - b.v, dc = b.tone - b.t;
      if (Math.abs(dv) > 0.0006) { b.v += Math.abs(dv) < 0.002 ? dv : dv * ease; moved = true; if (Math.floor(b.v) > lap && lap > 0 && !this.calm) b.glow = 1; }
      if (Math.abs(dc) > 0.002) { b.t += dc * ease; moved = true; }
      if (b.glow > 0) { b.glow = Math.max(0, b.glow - dt * 1.6); moved = true; }
    }
    if (moved) { this.dirty = false; this.draw(); }
    return moved;
  }

  // where each ribbon starts, and how thick a lap is, so that everything fits the frame
  layout() {
    const n = this.bands.length, hole = this.size * 0.225, room = this.size / 2 - 6 - hole, gap = n > 8 ? 2 : 4;
    const laps = this.bands.reduce((a, b) => a + b.v + 1, 0), lap = Math.min(this.size / 30, (room - gap * (n - 1)) / Math.max(1, laps));
    let r = hole; for (const b of this.bands) { b.r = r; r += (b.v + 1) * lap; b.end = r; r += gap; }
    return lap;
  }

  draw() {
    const { x, size } = this, lap = this.layout(), mid = size / 2;
    x.clearRect(0, 0, size, size); x.lineCap = 'round';
    // before the first lap is done, show the track it will run on
    if (this.bands.length < 2 && !(this.bands[0] && this.bands[0].v > 1)) { x.strokeStyle = this.quiet; x.lineWidth = size / 30 * 0.72; x.beginPath(); x.arc(mid, mid, size * 0.225 + size / 60, 0, TURN); x.stroke(); }
    const heads = [];
    for (const b of this.bands) {
      if (b.v < 0.004) continue;
      const rgb = rampAt(this.ramp, b.t).map(v => Math.round(v + (255 - v) * 0.45 * b.glow)), dim = this.picked && this.picked !== b.id;
      x.strokeStyle = x.fillStyle = `rgba(${rgb},${dim ? 0.22 : 1})`;
      const fill = lap > 4.5 ? 0.72 : lap < 2.5 ? 1 : 1 - 0.28 * (lap - 2.5) / 2, solid = fill === 1 ? Math.max(0, Math.floor(b.v) - 1) : 0;
      if (solid) { x.beginPath(); x.arc(mid, mid, b.r + solid * lap, 0, TURN); x.arc(mid, mid, b.r, 0, TURN, true); x.fill(); }
      x.lineWidth = Math.max(2, lap * fill); x.beginPath();
      const step = 1 / 72;
      for (let p = solid; ; p += step) {
        const q = Math.min(p, b.v), r = b.r + (q + 0.5) * lap, a = (q - 0.25) * TURN; x.lineTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r);
        if (p >= b.v) break;
      }
      x.stroke();
      // once laps are too fine to follow by eye, a dot marks where each ribbon is winding
      if (lap < 4.5 && b.v >= 1) heads.push([b, `rgb(${rgb})`, dim]);
    }
    for (const [b, colour, dim] of heads.slice(this.bands.length > 8 ? -3 : -6)) {
      const r = b.r + (b.v + 0.5) * lap, a = (b.v - 0.25) * TURN; x.globalAlpha = dim ? 0.22 : 1; x.fillStyle = colour; x.strokeStyle = this.ground; x.lineWidth = 2;
      x.beginPath(); x.arc(mid + Math.cos(a) * r, mid + Math.sin(a) * r, 4.2, 0, TURN); x.fill(); x.stroke();
    }
    x.globalAlpha = 1;
  }

  hit(e) {
    const box = this.cv.getBoundingClientRect(), r = Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2) * this.size / box.width;
    let best = null, near = 9; for (const b of this.bands) { const d = r < b.r ? b.r - r : r > b.end ? r - b.end : 0; if (d < near) { near = d; best = b.id; } }
    return best;
  }
}
