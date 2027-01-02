// Plays the game for weeks in a few seconds, on the real engine and rules, to see how fast it goes and whether anything runs away.
//   node test/play.mjs days=14 visits=6 seeds=3 spells=smart leave=1
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { JSDOM } from 'jsdom';
const here = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(here, f), 'utf8');
export const HOURS = 3600e3;
export function begin({ root = '..', seed = 1, at = Date.UTC(2027, 0, 4, 12), saved } = {}) {
  const src = f => rd(`${root}/${f}`), dom = new JSDOM('<!DOCTYPE html><body></body>', { runScripts: 'outside-only', url: 'http://localhost/', pretendToBeVisual: true }), w = dom.window; w.__T = at; if (saved) w.localStorage.setItem('swarm-to-scale', saved);
  w.eval(`{ const D = Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(window.__T); } static now() { return window.__T; } }; let s = ${seed >>> 0} + 1; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`); w.performance.now = () => 0;
  const extra = fs.existsSync(path.join(here, root, 'src/builds.js')) ? src('src/builds.js') : ''; w.eval(src('dist/engine.js')); w.eval(`(()=>{${src('src/life.js') + src('src/parts.js') + src('src/past.js') + src('src/rules.js') + (fs.existsSync(path.join(here, root, 'src/energy.js')) ? src('src/energy.js') : '') + extra}\nObject.assign(window,{Rules,log10,TRAITS,STRAINS,CHAIN,ARMY});})()`);
  const E = w.startEngine(inj => (w.R = new w.Rules(inj, w.Decimal))); E.session.save = () => { }; E.session.state.options = E.session.state.options || {};
  return { w, g: E.game, R: w.R, D: w.Decimal, cmd: E.inj.get('commands'), CHAIN: w.CHAIN, ARMY: w.ARMY, TRAITS: w.TRAITS, close: () => w.close() };
}
const lg = d => (d.greaterThan(0) ? +d.log10?.() || Math.log10(+d) : 0), L10 = d => { const s = String(d), m = /^(-?[\d.]+)e\+?(-?\d+)$/.exec(s); return m ? Math.log10(+m[1]) + +m[2] : +s > 0 ? Math.log10(+s) : 0; };
// how somebody plays. visits: times a day they look in. spells: none, smart (saves for the useful ones) or spam (casts whatever it can, over and over)
export class Player {
  constructor(W, o = {}) { this.W = W; this.o = { visits: 6, sleep: 8, spells: 'smart', leave: false, like: null, strain: null, ...o }; this.start = W.w.__T; this.log = []; this.casts = {}; this.skipped = 0; this.runs = []; this.runAt = W.w.__T; this.energy = 0; this.peak = 0; }
  get days() { return (this.W.w.__T - this.start) / 864e5; }
  pass(ms) { const { w, g, R } = this.W, end = w.__T + ms; while (w.__T < end) { const e0 = g.unit('energy').count(); w.__T = Math.min(end, w.__T + Math.min(HOURS, end - w.__T)); g.now = new Date(w.__T); g.now = new w.Date(w.__T); g.reify(); R.P.pass(true); R.grow(); R.scout(); const d = +g.unit('energy').count().minus(e0); if (d > 0) this.energy += d; } }
  tier() { const { R, CHAIN } = this.W; return CHAIN.indexOf(R.top()); }
  buy() {
    const { g, R, D, CHAIN, ARMY } = this.W; let did = 0; const up = (p, share) => { if (!p || !p.isVisible() || p.type.class !== 'upgrade' || !p.cost.length) return; const n = p.maxCostMet(share).floor(); if (n.lessThan(1)) return; try { p.buy(n); did++; } catch (e) { } };
    for (const n of ['nexus1', 'nexus2', 'nexus3', 'nexus4', 'nexus5']) up(g.upgrade(n), 1); up(g.upgrade('expansion'), 1); up(g.upgrade('hatchery'), 0.6);
    for (const p of g.upgradelist()) if (!/^(nexus|expansion|hatchery|mutate)/.test(p.name)) up(p, /empower$/.test(p.name) ? 0.5 : /prod$/.test(p.name) ? 0.25 : 0.5);
    for (const n of CHAIN.slice().reverse()) { const u = g.unit(n); if (!u.isVisible() || !u.isBuyButtonVisible() || !u.isCostMet()) continue; try { u.buyMax(new D(0.5)); did++; } catch (e) { } }
    const s = R.bestSoldier(); if (s) { const u = g.unit(s); try { u.buyMax(new D(0.3)); did++; } catch (e) { } } return did;
  }
  choose() {
    const { R, TRAITS } = this.W, like = this.o.like; for (let i = 0; i < 60; i++) { const o = R.draft(); if (!o) break; const k = like ? o.slice().sort((a, b) => like(b) - like(a))[0] : o[Math.floor(R.rand() * o.length)]; if (!R.adapt(k)) break; }
    for (let i = 0; i < 60; i++) { const n = R.ripe()[0]; if (!n) break; const o = R.offerFor(n), k = this.o.strain && o.includes(this.o.strain) ? this.o.strain : o[Math.floor(R.rand() * o.length)]; if (!R.become(n, k)) break; } if (R.build && this.o.build) this.o.build(R);
  }
  // smart: saves up for the next nexus, puts some into moths, bats and nightbugs, and casts what is rested. spam: whatever it can, as long as it can.
  cast() {
    const { g, R, D } = this.W; if (!R.owned('nexus') || this.o.spells === 'none') return; const spam = this.o.spells === 'spam', names = this.o.only ? this.o.only.split(',') : ['swarmwarp', 'larvarush', 'clonelarvae', 'clonearmy', 'territoryrush', 'meatrush'], have = () => +g.unit('energy').count();
    const nx = +g.unit('nexus').count(), keep = nx < 5 ? (c => c ? +c.val : 0)(g.upgrade('nexus' + (nx + 1)).totalCost().find(c => c.unit.name === 'energy')) : this.o.leave && this.o.save !== false && +g.ascendCost() < +g.unit('energy').capValue() ? 1e12 : 0; if (this.o.song && R.sing && R.song() !== this.o.song) R.sing(this.o.song);
    if (this.o.bugs !== false) for (const [n, most] of [['moth', 2500], ['nightbug', 800], ['bat', 1200]]) { const u = g.unit(n), c = +u.count(), put = (have() - keep) * 0.3; if (c >= most || put < 100 || !u.isVisible()) continue; const k = Math.floor(Math.min(most - c, put / (n === 'bat' ? 100 : 10))); if (k >= 1) try { u.buy(new D(k)); } catch (e) { } }
    for (let k = 0; k < (this.o.casts || 40); k++) { let any = false; const l = names.slice(); this.turn = (this.turn || 0) + 1; if (!spam) l.push(...l.splice(0, this.turn % l.length)); for (const n of l) { const p = g.upgrade(n); if (!p.isVisible() || (!spam && R.tired && R.tired(n) > (this.o.tired ?? 0.4))) continue; if (have() - keep < +p.totalCost()[0].val || !p.isCostMet()) continue; const s0 = g.session.state.skippedMillis || 0; try { p.buy(1); } catch (e) { continue; } this.skipped += (g.session.state.skippedMillis || 0) - s0; this.casts[n] = (this.casts[n] || 0) + 1; any = true; } if (!any) break; }
  }
  visit() { const { R, g, cmd } = this.W; while (R.st.finds > 0) if (!R.openFind()) break; this.choose(); for (let i = 0; i < 6; i++) if (!this.buy()) break; this.cast(); this.choose(); for (let i = 0; i < 3; i++) if (!this.buy()) break; const e = g.unit('energy').count(); this.peak = Math.max(this.peak, +e);
    if (this.canLeave === undefined && R.owned('nexus') && e.greaterThanOrEqualTo(g.ascendCost())) this.canLeave = (this.W.w.__T - this.runAt) / 864e5;
    if (this.o.leave && R.owned('nexus') && e.greaterThanOrEqualTo(g.ascendCost())) { this.runs.push({ days: (this.W.w.__T - this.runAt) / 864e5, tier: this.tier(), meat: L10(g.unit('meat').count()) }); R.ascend(Math.floor(R.rand() * 3), cmd, R.keepable()[0]); this.runAt = this.W.w.__T; if (this.onNew) this.onNew(); } }
  note() { const { g, R } = this.W, v = n => L10(g.unit(n).velocity()), c = n => L10(g.unit(n).count()); this.log.push({ day: +this.days.toFixed(2), tier: this.tier(), meat: +c('meat').toFixed(1), larva: +v('larva').toFixed(2), land: +c('territory').toFixed(1), kinds: R.kinds(), nexus: +g.unit('nexus').count(), perHour: Math.round(+g.unit('energy').velocity() * 3600), cap: +(g.unit('energy').capValue() || 0), casts: Object.values(this.casts).reduce((a, b) => a + b, 0), skippedH: +(this.skipped / HOURS).toFixed(1), adapt: Object.values(R.st.traits).reduce((a, b) => a + b, 0) }); return this.log[this.log.length - 1]; }
  // the first hour is played, and after that it is looked in on
  play(days, every = 1) { let next = this.days + every; const first = this.days < 0.01; if (first) for (let i = 0; i < 40; i++) { this.visit(); this.pass(90e3); } const end = this.days + days, gap = (24 - this.o.sleep) / this.o.visits * HOURS; while (this.days < end) { for (let i = 0; i < this.o.visits && this.days < end; i++) { this.visit(); this.pass(gap); if (this.days >= next) { this.note(); next += every; } } if (this.o.sleep) this.pass(this.o.sleep * HOURS); if (this.days >= next) { this.note(); next += every; } } return this.log; }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const o = Object.fromEntries(process.argv.slice(2).map(a => a.split('='))), days = +(o.days || 14);
  for (let s = 1; s <= +(o.seeds || 1); s++) { const W = begin({ seed: s * 7919, root: o.root || '..' }), P = new Player(W, { visits: +(o.visits || 6), sleep: +(o.sleep ?? 8), spells: o.spells || 'smart', leave: !!+(o.leave || 0), only: o.only, casts: +(o.casts || 200), strain: o.strain, song: o.song, bugs: o.bugs !== '0', tired: o.tired && +o.tired, like: o.like && (k => (o.like.split(',').includes(k) ? 1 : 0)) }), t = Date.now(); P.play(days, +(o.every || Math.max(1, days / 14))); console.log(`seed ${s}, ${Date.now() - t} ms, casts`, JSON.stringify(P.casts), 'could leave after', P.canLeave && P.canLeave.toFixed(1), 'days, worlds', JSON.stringify(P.runs.map(r => [+r.days.toFixed(1), r.tier, +r.meat.toFixed(0)]))); console.table(P.log); W.close(); }
}
