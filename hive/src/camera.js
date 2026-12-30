// Looking closer. Pinch, scroll or double-tap to zoom, drag to look around.
// x, y is the point of the ground in the middle of the screen, z how many times larger it is shown.

class Camera {
  constructor(surface, on) {
    this.x = this.y = 0; this.z = this.zTo = 1; this.max = 16; this.w = this.h = 0; this.pin = null; this.fingers = new Map(); this.on = on; let far = 0, tapAt = 0, tapX = 0, tapY = 0;
    const at = e => { const b = surface.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    surface.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = at(e); this.to(this.zTo * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.012 : 0.0022)), sx, sy); }, { passive: false });
    surface.addEventListener('pointerdown', e => {
      surface.setPointerCapture(e.pointerId); const p = at(e); this.fingers.set(e.pointerId, p); far = 0; if (this.fingers.size > 1) { this.on.hand(null); return; }
      if (e.timeStamp - tapAt < 320 && Math.hypot(p[0] - tapX, p[1] - tapY) < 28) { tapAt = 0; this.on.hand(null); this.to(this.zTo > 1.6 ? 1 : 5, ...p); return; } tapAt = e.timeStamp; [tapX, tapY] = p; if (!this.closer()) this.on.hand(p);
    });
    surface.addEventListener('pointermove', e => {
      const was = this.fingers.get(e.pointerId); if (!was) return; const p = at(e), others = [...this.fingers].filter(([id]) => id !== e.pointerId); this.fingers.set(e.pointerId, p); far += Math.hypot(p[0] - was[0], p[1] - was[1]);
      if (others.length) { const o = others[0][1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); this.pan((p[0] - was[0]) / 2, (p[1] - was[1]) / 2); if (a > 8) this.to(this.zTo * b / a, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2, true); }
      else if (this.closer()) this.pan(p[0] - was[0], p[1] - was[1]); else this.on.hand(p);
    });
    const up = e => { this.fingers.delete(e.pointerId); if (!this.fingers.size) this.on.release(); }; surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  }
  closer() { return this.zTo > 1.05; }
  size(w, h) { if (!this.w) { this.x = w / 2; this.y = h / 2; } else { this.x *= w / this.w; this.y *= h / this.h; } this.w = w; this.h = h; this.hold(); }
  // zoom to z, keeping whatever is under (sx, sy) where it is
  to(z, sx = this.w / 2, sy = this.h / 2, now) { this.pin = { sx, sy, wx: this.x + (sx - this.w / 2) / this.z, wy: this.y + (sy - this.h / 2) / this.z }; this.zTo = clamp(z, 1, this.max); if (this.zTo < 1.05) this.zTo = 1; if (now) { this.z = this.zTo; this.step(0); } }
  pan(dx, dy) { this.x -= dx / this.z; this.y -= dy / this.z; if (this.pin) { this.pin.wx -= dx / this.z; this.pin.wy -= dy / this.z; } this.hold(); }
  hold() { const mx = this.w / 2 / this.z, my = this.h / 2 / this.z; this.x = clamp(this.x, mx, this.w - mx); this.y = clamp(this.y, my, this.h - my); }
  step(dt) {
    if (this.zTo > this.max) this.zTo = this.max; const l = Math.log(this.zTo / this.z); this.z = Math.abs(l) < 0.002 ? this.zTo : this.z * Math.exp(l * Math.min(1, dt * 9));
    if (this.pin) { this.x = this.pin.wx - (this.pin.sx - this.w / 2) / this.z; this.y = this.pin.wy - (this.pin.sy - this.h / 2) / this.z; if (this.z === this.zTo && !this.fingers.size) this.pin = null; } this.hold();
  }
  // screen position of a point on the ground
  see(x, y) { return [(x - this.x) * this.z + this.w / 2, (y - this.y) * this.z + this.h / 2]; }
}
