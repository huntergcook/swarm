// Energy: what it comes from, what the spells cost, and the songs.
// Three rules keep it from running away, whatever else a swarm has going for it:
//  1. Bonuses to energy, and to the strength of spells, add up instead of multiplying, and past a point each adds less.
//  2. Every cast tires whoever sings it: the next one of the same spell costs half as much again, and wears off while they rest.
//  3. No cast skips more than four hours.
// So there is only so much that can be got out of a day, and none of it has to be got by sitting there.

const TIRE = 1.5, SKIP_MOST = 4 * 3600;
// rest: hours until one cast has worn off. cost, by, most: what this game gives for it where that differs from the original.
const SPELLS = {
  larvarush: { rest: 4 }, swarmwarp: { rest: 4, cost: 3000, by: [1800, -1800], most: SKIP_MOST }, meatrush: { rest: 4 }, territoryrush: { rest: 4 },
  clonelarvae: { rest: 8, far: 43200 }, // the most it copies: what comes in half a day
  clonearmy: { rest: 12, cost: 5000 },
};
const NEXUS = { nexus4: 8000, nexus5: 20000 }; // energy for the last two, which the original asks more for
// A song goes on until you change it, and takes a share of the energy for as long as it does. More nexuses, more voices. k: how many.
const SONG_TAKES = 0.4, SONG_FROM = 2;
const SONGS = {
  none: { n: 'None', full: 'Silence', t: () => 'All the energy is kept.' },
  work: { n: 'Work', full: 'Work song', t: k => `The food chain makes ${12 * k}% more.`, fx: k => [['chain', 'prod', 1 + 0.12 * k]] },
  lull: { n: 'Lullaby', full: 'Lullaby', t: k => `Larvae come ${10 * k}% faster.`, fx: k => [['larva', 'prod', 1 + 0.1 * k]] },
  march: { n: 'March', full: 'Marching song', t: k => `Your army takes ${25 * k}% more territory.`, fx: k => [['army', 'prod', 1 + 0.25 * k]] },
  hush: { n: 'Hush', full: 'Hush', t: () => 'Your swarm rests from its spells twice as fast.' },
};
// several bonuses together: they add up, in full to begin with (up to two and a half times), then less and less, and never to more than four times
const together = sum => sum <= 1.5 ? 1 + sum : 2.5 + 1.5 * (1 - Math.exp(-(sum - 1.5) / 1.5));

Object.assign(Rules.prototype, {
  // the prices and the reach of the spells, once, before a save is read. The engine makes its upgrades anew whenever it starts over, so this goes where they are made from.
  wire(inj) {
    const D = this.D, R = this, types = inj.get('upgradetypes').list, up = inj.get('Upgrade').prototype, ef = inj.get('Effect').prototype, { _totalCost: total, sumCost: sum, _addCount: add } = up, power = ef.power;
    for (const t of types) { if (NEXUS[t.name]) for (const c of t.cost) if ((c.unittype.name || c.unittype) === 'energy') c.val = NEXUS[t.name]; const s = SPELLS[t.name]; if (!s) continue; for (const c of t.cost) { c.factor = TIRE; if (s.cost) c.val = s.cost; } if (s.by) t.effect.forEach((e, i) => { e.val = s.by[i]; }); if (s.far) t.effect[0].val2 = s.far; }
    // how many have been cast before makes no difference to the price, only how tired they still are
    up._totalCost = function (...a) { return SPELLS[this.name] ? total.call(this, new D(R.tired(this.name))).map(c => ({ ...c, val: c.val.times(R.dear()) })) : total.apply(this, a); };
    up.sumCost = function (num, from) { return SPELLS[this.name] && from !== undefined ? this.cost.map(c => ({ ...c, val: c.val.times(num) })) : sum.call(this, num, from); }; // from: the engine adds up what has been spent in this world
    up._addCount = function (num) { if (SPELLS[this.name]) R.tire(this.name, +num); return add.call(this, num); };
    ef.power = function () { const k = power.call(this), p = this.parentUpgrade && this.parentUpgrade(), s = p && SPELLS[p.name]; return s && s.most ? D.min(R.mine('worm') ? k.times(1.5) : k, s.most / s.by[0]) : k; };
    const spent = this.g.ascendEnergySpent; this.g.ascendEnergySpent = function () { return spent.call(this).plus(R.st.paid || 0); }; // what being tired cost on top counts as well
  },
  // how many casts are still in them. Goes down by one every few hours, whether or not anybody is here.
  rest_(n) { return SPELLS[n].rest * HOUR / (this.songs().includes('hush') ? 2 : 1); },
  tired(n) { const t = this.st.tired[n]; return t ? Math.max(0, t.n - Math.max(0, this.P.now() - t.at) / this.rest_(n)) : 0; },
  tire(n, num) { const st = this.st, was = this.tired(n), one = +this.g.upgrade(n).cost[0].val; st.paid = (st.paid || 0) + one * (this.dear() * Math.pow(TIRE, was) * (Math.pow(TIRE, num) - 1) / (TIRE - 1) - num); st.tired = { ...st.tired, [n]: { n: was + num, at: this.P.now() } }; this.castAt(n, num); },
  rested(n) { return this.tired(n) * this.rest_(n) / 1000; }, // seconds until it costs what it used to
  // ---- songs
  canSing() { return this.g.unit('nexus').count().greaterThanOrEqualTo(SONG_FROM); },
  songs() { const st = this.st; if (!this.canSing()) return []; return [st.song, this.mine('two') ? st.song2 : null].filter(k => k && k !== 'none' && SONGS[k]); },
  song() { return this.songs()[0] || 'none'; },
  voices() { return Math.min(5, +this.g.unit('nexus').count() || 0); },
  // with room for two, each is taken up or dropped by itself
  sing(k) {
    if (!SONGS[k] || !this.canSing()) return; this.change(() => { const st = this.st, now = this.P.now(), left = Object.keys(st.tired).map(n => [n, this.tired(n)]), l = this.songs();
      if (!this.mine('two') || k === 'none') { st.song = k; st.song2 = 'none'; } else if (l.includes(k)) { st.song = l.find(q => q !== k) || 'none'; st.song2 = 'none'; } else { st.song = l.length ? l[l.length - 1] : k; st.song2 = l.length ? k : 'none'; }
      st.tired = Object.fromEntries(left.filter(q => q[1] > 0).map(([n, v]) => [n, { n: v, at: now }])); });
  },
  songTakes() { return this.mine('mind') ? 0 : [0, SONG_TAKES, SONG_TAKES * 1.5][this.songs().length]; },
  songFx() { const l = this.songs(), k = this.voices() * (this.mine('over') ? 1.5 : 1); return l.length ? [['energy', 'prod', 1 - this.songTakes(), 'Songs'], ...l.flatMap(q => (SONGS[q].fx ? SONGS[q].fx(k) : []).map(f => [...f, SONGS[q].full]))] : []; },
  // the bonuses that add up instead of multiplying: each keeps its share of what they come to together
  tame(list) {
    for (const [who, stat] of [['energy', 'prod'], ['energycap', 'power']]) {
      const at = []; let sum = 0, all = 1; list.forEach((f, i) => { if (i >= PACE.length && f[0] === who && f[1] === stat && f[2] > 1) { at.push(i); sum += f[2] - 1; all *= f[2]; } }); if (at.length < 2 && sum <= 1.5) continue;
      const k = Math.log(together(sum)) / Math.log(all); for (const i of at) list[i] = [who, stat, Math.pow(list[i][2], k), list[i][3]];
    }
    return list;
  },
  // prices go down by themselves, and the engine only works them out again after a purchase
  cool() { const c = this.g.cache; for (const n in SPELLS) if (this.st.tired[n]) { delete c.upgradeTotalCost[n]; for (const k in c.upgradeMaxCostMet) if (k.startsWith(n + ':')) delete c.upgradeMaxCostMet[k]; for (const m of ['upgradeEstimateSecsUntilBuyableCacheSafe', 'upgradeEstimateSecsUntilBuyablePeriodic']) if (c[m]) delete c[m][n]; } },
});
