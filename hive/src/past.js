// What there was and how fast it came, written down every few seconds so that it can be drawn. The last few minutes are kept
// in full, and the further back something is the fewer moments of it are left: a month takes no more room than an hour.
// It is this browser's own memory and no part of the save. Time away is filled in from what the game works out on the way back.

const KEPT = ['meat', 'larva', 'territory', 'energy'];

class Past {
  constructor(R) { this.R = R; this.l = null; this.of = ''; this.due = 60; this.keptAt = -1e9; }
  whose() { const s = this.R.s.state; return `${+new Date((s.date || {}).started || 0)}.${this.R.st.trips}`; } // another swarm or another world has another past
  // moments: [when, then how much and how much a second for each of KEPT, as powers of ten]
  open() {
    const of = this.whose(); if (this.l && this.of === of) return this.l; this.of = of; this.l = []; try { const v = JSON.parse(localStorage.getItem('swarm-to-scale:past')); if (v && v.v === 1 && v.of === of && Array.isArray(v.l)) this.l = v.l.filter((q, i, l) => Array.isArray(q) && q.length === 1 + KEPT.length * 2 && q.every(x => typeof x === 'number' && isFinite(x)) && (!i || q[0] > l[i - 1][0])); } catch (e) { } return this.l;
  }
  // every ten seconds, and at once when a good deal has been spent
  note() {
    const g = this.R.g, now = g.now.getTime(), l = this.open(), put = d => d.greaterThan(0) ? Math.round(Math.max(-9, log10(d)) * 1e4) / 1e4 : -9; while (l.length && l[l.length - 1][0] > now) l.pop(); const last = l[l.length - 1], gone = last ? now - last[0] : Infinity; if (gone < 1000) return;
    if (gone < 1e4 && !KEPT.some((n, i) => put(g.unit(n).count()) < last[1 + i * 2] - 0.015)) return; const q = [now]; for (const n of KEPT) { const u = g.unit(n); q.push(put(u.count()), put(u.velocity())); } l.push(q); if (l.length > this.due) this.thin(now);
    if (!this.R.when && Date.now() - this.keptAt > 6e4) this.keep();
  }
  thin(now) { const l = this.l, out = [l[0]]; for (let i = 1; i < l.length - 1; i++) if (l[i + 1][0] - out[out.length - 1][0] > (now - l[i][0]) / 42) out.push(l[i]); if (l.length > 1) out.push(l[l.length - 1]); this.l = out; this.due = out.length + 30; }
  keep() { if (!this.l || !this.l.length) return; this.keptAt = Date.now(); try { localStorage.setItem('swarm-to-scale:past', JSON.stringify({ v: 1, of: this.of, l: this.l })); } catch (e) { } }
  // one of them over the last `span` milliseconds (or all there is): [when, power of ten], starting with the last moment before that
  line(n, rate, span) { const l = this.open(), k = 1 + KEPT.indexOf(n) * 2 + (rate ? 1 : 0), to = this.R.g.now.getTime(), from = span ? to - span : -Infinity; let i = 0; while (i < l.length - 1 && l[i + 1][0] <= from) i++; return l.slice(i).map(q => [q[0], q[k]]); }
}
