// Looking around. Drag to move, pinch, scroll or double-tap to zoom.
// x, y is the point of the ground in the middle of the screen, z how many times larger it is shown.
// Left alone, the view stays at home: the egg and the newest of the swarm, as large as will fit. `home` says where that is.

class Camera {
  constructor(surface, on) {
    this.x = this.y = 0; this.z = this.zTo = 1; this.z0 = 1; this.min = 0.2; this.max = 16; this.w = this.h = 0; this.pin = null; this.fingers = new Map(); this.on = on; this.resting = true; this.home = { x: 0, y: 0, z: 1 }; this.land = [-200, -200, 200, 200]; this.free = { w: 0, h: 0, dy: 0 }; this.push = [0, 0]; let far = 0, tapAt = 0, tapX = 0, tapY = 0, was_ = 0;
    const at = e => { const b = surface.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    surface.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = at(e); this.to(this.zTo * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.012 : 0.0022)), sx, sy); }, { passive: false });
    surface.addEventListener('pointerdown', e => {
      surface.setPointerCapture(e.pointerId); const p = at(e); this.fingers.set(e.pointerId, p); far = 0; this.push = [0, 0]; was_ = e.timeStamp; if (this.fingers.size > 1) { this.on.stop(); return; }
      if (e.timeStamp - tapAt < 320 && Math.hypot(p[0] - tapX, p[1] - tapY) < 28) { tapAt = 0; this.on.stop(); this.closer() ? this.rest() : this.to(this.z0 * 4, ...p); return; } tapAt = e.timeStamp; [tapX, tapY] = p; this.on.press(p, e.pointerType);
    });
    surface.addEventListener('pointermove', e => {
      const was = this.fingers.get(e.pointerId); if (!was) return; const p = at(e), others = [...this.fingers].filter(([id]) => id !== e.pointerId); this.fingers.set(e.pointerId, p); far += Math.hypot(p[0] - was[0], p[1] - was[1]);
      if (others.length) { const o = others[0][1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); this.pan((p[0] - was[0]) / 2, (p[1] - was[1]) / 2); if (a > 8) this.to(this.zTo * b / a, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2, true); }
      else if (!this.on.drag(p) && far > 6) { const dx = p[0] - was[0], dy = p[1] - was[1], dt = Math.max(1, e.timeStamp - was_); this.pan(dx, dy); this.push = [this.push[0] * 0.6 + dx / dt * 400, this.push[1] * 0.6 + dy / dt * 400]; } was_ = e.timeStamp;
    });
    const up = e => { this.fingers.delete(e.pointerId); if (e.timeStamp - was_ > 70) this.push = [0, 0]; if (!this.fingers.size) this.on.release(); }; surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  }
  // nearer than usual: near enough for names, and for time to slow down
  closer() { return this.zTo > this.z0 * 1.25; }
  get near() { return Math.max(1, this.z / this.z0); }
  size(w, h) { this.w = w; this.h = h; if (!this.resting) this.hold(); } // at rest it is on its way home already
  // the screen got wider or narrower on the right: the picture stays where it was, and glides to where it belongs from there
  slid(dw) { this.x += dw / 2 / this.z; if (this.resting) this.back = true; }
  // back to where it was
  rest() { this.resting = this.back = true; this.pin = null; this.push = [0, 0]; this.zTo = this.home.z; }
  // zoom to z, keeping whatever is under (sx, sy) where it is
  to(z, sx = this.w / 2, sy = this.h / 2, now) { this.resting = false; this.push = [0, 0]; this.pin = { sx, sy, wx: this.x + (sx - this.w / 2) / this.z, wy: this.y + (sy - this.h / 2) / this.z }; this.zTo = clamp(z, this.min, this.max); if (now) { this.z = this.zTo; this.step(0); } }
  look(x, y, z) { this.resting = false; this.pin = null; this.push = [0, 0]; this.x = x; this.y = y; if (z) this.z = this.zTo = z; this.hold(); }
  pan(dx, dy) { if (!dx && !dy) return; this.resting = false; this.x -= dx / this.z; this.y -= dy / this.z; if (this.pin) { this.pin.wx -= dx / this.z; this.pin.wy -= dy / this.z; } this.hold(); }
  // the land can be pushed about, but not out of sight; once all of it is in view it stays there. free: the part of the screen nothing else covers.
  hold() {
    const [x0, y0, x1, y1] = this.land, { w, h, dy } = this.free, keep = (at, a, b, room) => { const half = room / 2 / this.z, L = (b - a) / 2, far = L < half ? half - L : L - half + half * 0.6 * clamp((L / half - 1) * 2, 0, 1); return clamp(at, (a + b) / 2 - far, (a + b) / 2 + far); }; this.x = keep(this.x, x0, x1, w || this.w); this.y = keep(this.y + dy / this.z, y0, y1, h || this.h) - dy / this.z;
  }
  step(dt) {
    if (this.resting) { // home drifts as the nest grows, too slowly to notice; the way back to it is quick
      const h = this.home, l = Math.log(h.z / this.z), dx = h.x - this.x, dy = h.y - this.y, far = Math.abs(l) * 300 + Math.hypot(dx, dy) * this.z; if (far < 0.4) { this.x = h.x; this.y = h.y; this.z = this.zTo = h.z; return; } const k = Math.min(1, dt * (this.back ? 5 : 1.1)); if (far < 4) this.back = false; this.x += dx * k; this.y += dy * k; this.z *= Math.exp(l * k); this.zTo = h.z; return;
    }
    this.back = false; this.zTo = clamp(this.zTo, this.min, this.max); const l = Math.log(this.zTo / this.z); this.z = Math.abs(l) < 0.002 ? this.zTo : this.z * Math.exp(l * Math.min(1, dt * 9));
    if (this.pin) { this.x = this.pin.wx - (this.pin.sx - this.w / 2) / this.z; this.y = this.pin.wy - (this.pin.sy - this.h / 2) / this.z; if (this.z === this.zTo && !this.fingers.size) this.pin = null; }
    if (!this.fingers.size && (this.push[0] || this.push[1])) { const [px, py] = this.push; this.x -= px * dt / this.z; this.y -= py * dt / this.z; const k = Math.exp(-dt * 4.2); this.push = Math.hypot(px, py) < 8 ? [0, 0] : [px * k, py * k]; } this.hold();
  }
  // screen position of a point on the ground
  see(x, y) { return [(x - this.x) * this.z + this.w / 2, (y - this.y) * this.z + this.h / 2]; }
}
