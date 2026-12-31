// The shape of the colony. Every kind of creature digs a chamber as big as its crowd needs, and
// treads a path from there to whatever it makes: queens to the drones, drones to the meat, soldiers
// to the border. Chambers pull towards the ones they feed and push away the ones they touch, so
// the whole nest rearranges itself as numbers change and new kinds arrive.
// Positions are measured from the egg.

class Colony {
  constructor() { this.rooms = new Map(); this.t = 0; }
  room(name) { return this.rooms.get(name); }

  // wants: { name, area (ground its crowd needs), makes, army }; lx, ly: half the land; nest: radius kept clear round the egg
  // at once: skip the oozing, for a nest that was already there when the page opened
  update(dt, wants, lx, ly, nest, atOnce) {
    this.t += dt; this.nest = nest; this.lx = lx; this.ly = ly; const roof = this.side; const { rooms } = this, names = new Set(wants.map(w => w.name)), gap = Math.max(5, Math.min(lx, ly) * 0.055 * Math.min(1, 9 / (wants.length + 1)));
    const free = (roof != null ? 2 * lx * (ly - roof) : Math.PI * lx * ly) * 0.93 - Math.PI * nest * nest, all = wants.reduce((a, w) => a + w.area, 0), k = Math.sqrt(Math.min(1, free * 0.7 / Math.max(1, all)));
    const most = Math.min(Math.min(lx, ly) * 0.74, (Math.max(lx, ly) * 0.97 - nest) * 0.72); // no chamber so wide that it buries the egg
    const full = Math.min(1, Math.max(0, all / free * 2.2 - 0.5));
    for (const w of wants) {
      let c = rooms.get(w.name);
      if (!c) { // a new kind digs next to what it feeds
        const by = rooms.get(w.makes), a = by ? Math.atan2(by.y, by.x) + (Math.random() - 0.5) * 1.2 : w.army ? Math.random() * 6.283 : Math.PI, d = by ? Math.hypot(by.x, by.y) + by.r : w.army ? Math.min(lx, ly) * 0.8 : nest; rooms.set(w.name, c = { name: w.name, x: Math.cos(a) * d, y: Math.sin(a) * d, r: 2, seed: Math.random() * 6.283 });
      }
      c.army = w.army; c.makes = w.makes; c.gone = false; c.to = Math.max(9, Math.min(most, Math.sqrt(w.area / Math.PI) * k)); c.r = atOnce ? c.to : c.r + (c.to - c.r) * Math.min(1, dt * 1.4);
    }
    for (const c of rooms.values()) if (!names.has(c.name)) { c.r -= c.r * Math.min(1, dt * 1.5) + dt; if (c.r < 1) rooms.delete(c.name); }

    // a packed nest can never please every chamber, so it settles for what it has until something has really changed
    const list = [...rooms.values()], f = Math.min(1, dt * 60), key = lx + ly + nest * 2; if (list.length !== this.count || Math.abs(key / (this.key || 1) - 1) > 0.03 || list.some(c => Math.abs(c.to / (c.was || 1) - 1) > 0.08)) { this.count = list.length; this.key = key; this.heat = 1; for (const c of list) c.was = c.to; }
    this.heat = atOnce ? 0 : this.heat * Math.exp(-dt / 2.5); if (!atOnce && this.heat < 0.03) { for (const c of list) { c.vx = c.vy = 0; this.tread(c, gap); } return; }
    for (const c of list) { c.wx = c.x; c.wy = c.y; }
    for (let turn = 0; turn < 4; turn++) {
      for (const c of list) {
        const mate = !c.army && rooms.get(c.makes); if (mate) { const dx = mate.x - c.x, dy = mate.y - c.y, d = Math.hypot(dx, dy) || 1, over = d - (c.r + mate.r + gap * 1.6); if (over > 0) { const p = Math.min(over, 60) * 0.008 * f; c.x += dx / d * p; c.y += dy / d * p; mate.x -= dx / d * p * 0.4; mate.y -= dy / d * p * 0.4; } }
        else if (!c.army) { const dx = -nest - c.r - gap - c.x, dy = -c.y; c.x += dx * 0.012 * f; c.y += dy * 0.012 * f; } // drones settle beside the meat
        else { const d = Math.hypot(c.x / lx, c.y / ly) || 1; c.x += c.x / d * 0.006 * f; c.y += c.y / d * 0.006 * f; }
      }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, room = a.r + b.r + gap, d = Math.hypot(dx, dy) || 0.01;
        if (full > 0 && d < room * 1.7) { const p = (room * 1.7 - d) * 0.022 * full * f; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; } // a crowded nest spreads out into whatever room is left
        if (d < room) { const p = (room - d) * 0.13 * f, wa = b.r / (a.r + b.r); a.x -= dx / d * p * wa * 2; a.y -= dy / d * p * wa * 2; b.x += dx / d * p * (1 - wa) * 2; b.y += dy / d * p * (1 - wa) * 2; }
      }
      for (const c of list) {
        const d = Math.hypot(c.x, c.y) || 0.01, near = nest + c.r + gap; if (d < near) { const p = (near - d) * 0.25 * f; c.x += c.x / d * p; c.y += c.y / d * p; }
        const ex = Math.max(8, lx * 0.95 - c.r), ey = Math.max(8, ly * 0.95 - c.r), e = roof != null ? 0 : Math.hypot(c.x / ex, c.y / ey); if (roof != null) { const k = 0.3 * f, top = roof + c.r + gap * (c.army ? 1 : 2.4); if (c.y < top) c.y += (top - c.y) * k; if (c.y > ey) c.y += (ey - c.y) * k; if (Math.abs(c.x) > ex) c.x += (Math.sign(c.x) * ex - c.x) * k; if (c.army) c.y += (top - c.y) * 0.02 * f; } if (e > 1) { const p = Math.min(1, 0.3 * f); c.x += (c.x / e - c.x) * p; c.y += (c.y / e - c.y) * p; }
      }
    }
    // chambers ooze, they never jump; and once things fit, they lie still
    if (atOnce) for (const c of list) c.vx = c.vy = 0; else for (const c of list) { const dx = c.x - c.wx, dy = c.y - c.wy, d = Math.hypot(dx, dy), fast = (d > 3 && c.r < 12 ? 400 : 34) * dt, move = d < 0.05 * dt * 60 ? 0 : Math.min(1, fast / (d || 1)) * 0.6 * Math.min(1, this.heat * 2); c.vx = (c.vx || 0) * 0.86 + dx * move * 0.14; c.vy = (c.vy || 0) * 0.86 + dy * move * 0.14; c.x = c.wx + c.vx; c.y = c.wy + c.vy; }
    for (const c of list) { if (atOnce) c.qx = undefined; this.tread(c, gap); }
  }

  // where this chamber's path ends, and the bend that keeps it clear of the egg
  tread(c, gap) {
    const mate = !c.army && this.rooms.get(c.makes); let ex, ey; if (mate) { ex = mate.x; ey = mate.y; } else if (c.army && this.side != null) { ex = c.x * 1.06; ey = this.side; } else if (c.army) { const a = Math.atan2(c.y / this.ly, c.x / this.lx); ex = Math.cos(a) * this.lx; ey = Math.sin(a) * this.ly; } else { ex = -this.nest * 0.72; ey = 0; }
    const mx = (c.x + ex) / 2, my = (c.y + ey) / 2, dx = ex - c.x, dy = ey - c.y, len = Math.hypot(dx, dy) || 1, bend = Math.sin(c.seed * 3) * 0.16; let qx = mx - dy * bend, qy = my + dx * bend;
    if (mate) { const d = Math.hypot(mx, my) || 1, keep = this.nest + gap; if (d < keep) { const out = (keep - d) * 2.1; qx = mx + mx / d * out; qy = my + my / d * out; } }
    const f = c.qx === undefined ? 1 : 0.08; c.qx = f === 1 ? qx : c.qx + (qx - c.qx) * f; c.qy = f === 1 ? qy : c.qy + (qy - c.qy) * f; c.ex = ex; c.ey = ey; c.len = Math.hypot(c.qx - c.x, c.qy - c.y) + Math.hypot(ex - c.qx, ey - c.qy);
  }
  // a place on the path, 0 at the chamber and 1 at the far end, and which way it runs
  along(c, f) { const g = 1 - f; return { x: g * g * c.x + 2 * g * f * c.qx + f * f * c.ex, y: g * g * c.y + 2 * g * f * c.qy + f * f * c.ey, dx: 2 * g * (c.qx - c.x) + 2 * f * (c.ex - c.qx), dy: 2 * g * (c.qy - c.y) + 2 * f * (c.ey - c.qy) }; }
  wall(c, a) { return c.r * (1 + 0.07 * Math.sin(3 * a + c.seed) + 0.05 * Math.sin(5 * a - c.seed * 2)); }

  // the dug-out floor of it all, as one shape
  draw(x, colour, exits, fine) {
    x.fillStyle = x.strokeStyle = colour; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const c of this.rooms.values()) { x.lineWidth = Math.max(5, Math.min(24, c.r * 0.5)); x.beginPath(); x.moveTo(c.x, c.y); x.quadraticCurveTo(c.qx, c.qy, c.ex, c.ey); x.stroke(); }
    for (const [ex, ey, k] of exits) if (k > 0.02) { x.lineWidth = 11 * Math.min(1, k * 2); x.beginPath(); x.moveTo(0, 0); x.lineTo(ex * k, ey * k); x.stroke(); }
    x.beginPath(); x.arc(0, 0, this.nest * 1.02, 0, 7); x.fill();
    for (const c of this.rooms.values()) { x.beginPath(); const n = fine ? 140 : 36; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, r = this.wall(c, a) * 1.05 + 2; x.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); } x.fill(); }
  }
}
