// ---------------------------------------------------------------- new rules, layered on the original engine without editing it
// All state lives in the save under session.state.hive. Every bonus is a multiplier applied where the engine computes unit stats.
const CHAIN = ['drone', 'queen', 'nest', 'greaterqueen', 'hive', 'hivequeen', 'empress', 'prophet', 'goddess', 'pantheon', 'pantheon2', 'pantheon3', 'pantheon4', 'pantheon5', 'overmind', 'overmind2', 'overmind3', 'overmind4', 'overmind5', 'overmind6'];
const ARMY = ['swarmling', 'stinger', 'spider', 'mosquito', 'locust', 'roach', 'giantspider', 'centipede', 'wasp', 'devourer', 'goon'];
const rl10 = (d) => { if (!d || d.isZero()) return -Infinity; const s = d.d ? d.d[0] : 0; if (!s) return 99; return d.e + Math.log10(s) - Math.floor(Math.log10(s)); };
// who a bonus reaches: chain, army, larva, energy, one species, or the biggest one you own
const PACE = [['energy', 'prod', 4], ['larva', 'prod', 1.5]];
const TRAITS = {
  jaws: { n: 'Bigger jaws', ic: 'centipede', t: 'Everything you hunt feeds you 60% more.', max: 4 },
  venom: { n: 'Venom', ic: 'stinger', t: 'Every bite on prey hits twice as hard.', max: 2 },
  scouts: { n: 'Scouts', ic: 'wasp', t: 'Prey turns up twice as often.', max: 2 },
  webs: { n: 'Sticky webs', ic: 'spider', t: 'Prey takes twice as long to get away.', max: 2 },
  fever: { n: 'Fever', ic: 'roach', t: 'Frenzies are one step stronger.', max: 4 },
  lungs: { n: 'Deep lungs', ic: 'moth', t: 'Frenzies last 8 seconds longer.', max: 3 },
  stomach: { n: 'Second stomach', ic: 'larva', t: 'Eating prey also gives a minute of larvae.', max: 3 },
  appetite: { n: 'Growing appetite', ic: 'devourer', t: 'Each prey eaten on this world adds 3% meat production, forever here.', max: 3 },
  blood: { n: 'Thick blood', ic: 'queen', t: 'The whole food chain makes 35% more.', max: 6, fx: [['chain', 'prod', 1.35]] },
  brood: { n: 'Restless brood', ic: 'hatchery', t: 'Hatcheries make 50% more larvae.', max: 6, fx: [['larva', 'prod', 1.5]] },
  thrift: { n: 'Lean recipes', ic: 'meat', t: 'Everything costs 20% less meat.', max: 4, fx: [['chain', 'cost.meat', 0.8], ['army', 'cost.meat', 0.8]] },
  drums: { n: 'War drums', ic: 'territory', t: 'Your army takes 60% more territory.', max: 6, fx: [['army', 'prod', 1.6]] },
  bones: { n: 'Hollow bones', ic: 'locust', t: 'Soldiers cost half as much meat.', max: 2, fx: [['army', 'cost.meat', 0.5]] },
  yolk: { n: 'Double yolks', ic: 'nest', t: 'Drones, queens and nests hatch in pairs.', max: 2, fx: [['drone', 'twin', 2], ['queen', 'twin', 2], ['nest', 'twin', 2]] },
  cathedral: { n: 'Drone cathedral', ic: 'drone', t: 'Drones gather three times as much meat.', max: 3, fx: [['drone', 'prod', 3]] },
  favour: { n: "Queen's favour", ic: 'queen', t: 'Queens and greater queens make three times as much.', max: 2, fx: [['queen', 'prod', 3], ['greaterqueen', 'prod', 3]], need: 'queen' },
  comb: { n: 'Endless comb', ic: 'hive', t: 'Hives and hive queens make four times as much.', max: 2, fx: [['hive', 'prod', 4], ['hivequeen', 'prod', 4]], need: 'hive' },
  dream: { n: 'Shared dream', ic: 'goddess', t: 'Everything that thinks makes five times as much.', max: 3, fx: CHAIN.slice(7).map(n => [n, 'prod', 5]), need: 'prophet' },
  gods: { n: 'Small gods', ic: 'swarmling', t: 'Swarmlings and stingers take 40 times more territory.', max: 1, fx: [['swarmling', 'prod', 40], ['stinger', 'prod', 40]], need: 'swarmling' },
  storm: { n: 'Storm glands', ic: 'nexus', t: 'Nexus make twice the energy, and hold half as much again.', max: 3, fx: [['energy', 'prod', 2], ['energycap', 'capMult', 1.5]], need: 'nexus' },
  choir: { n: 'Choir of bats', ic: 'bat', t: 'Spells are 50% stronger.', max: 3, fx: [['energycap', 'power', 1.5]], need: 'nexus' },
  monarch: { n: 'Monarch', ic: 'empress', t: 'The biggest creature you own makes six times as much.', max: 1, fx: [['top', 'prod', 6]] },
  contagion: { n: 'Contagion', ic: 'mutagen', t: 'Every kind of creature you own adds 6% to the food chain.', max: 2 },
  glass: { n: 'Glass swarm', ic: 'crystal', t: 'The food chain makes three times as much. Larvae come half as fast.', max: 1, fx: [['chain', 'prod', 3], ['larva', 'prod', 0.5]] },
  fever2: { n: 'Blood debt', ic: 'mosquito', t: 'Soldiers take three times the territory, and cost twice the meat.', max: 1, fx: [['army', 'prod', 3], ['army', 'cost.meat', 2]] },
};
const GOOD = {
  rain: { t: 'Meat falls from the sky: the food chain makes 4 times as much', fx: [['chain', 'prod', 4]] }, soil: { t: 'Rich soil: larvae come 2.5 times as fast', fx: [['larva', 'prod', 2.5]] }, night: { t: 'Endless aurora: 3 times the energy', fx: [['energy', 'prod', 3]] }, open: { t: 'No defenders: 5 times the territory', fx: [['army', 'prod', 5]] }, game: { t: 'Teeming with game: prey turns up 3 times as often' }, soft: { t: 'Soft bodies: prey takes half the bites' }, warm: { t: 'Warm nests: everything in the food chain hatches in pairs', fx: [['chain', 'twin', 2]] }, thin: { t: 'Light gravity: everything costs 40% less meat', fx: [['chain', 'cost.meat', 0.6], ['army', 'cost.meat', 0.6]] } };
const BAD = {
  cold: { t: 'Bitter cold: larvae come at half speed', fx: [['larva', 'prod', 0.5]] }, lean: { t: 'Lean pickings: the food chain makes 40% less', fx: [['chain', 'prod', 0.6]] }, walls: { t: 'Fortified: half the territory', fx: [['army', 'prod', 0.5]] }, dim: { t: 'Dim sun: 40% less energy', fx: [['energy', 'prod', 0.6]] }, wary: { t: 'Wary prey: it runs in half the time' }, heavy: { t: 'Crushing gravity: everything costs 60% more meat', fx: [['chain', 'cost.meat', 1.6], ['army', 'cost.meat', 1.6]] }, calm: { t: 'Calm air: frenzies are one step weaker' } };
// a blessing never arrives with the curse that cancels it
const CLASH = { rain: 'lean', soil: 'cold', night: 'dim', open: 'walls', thin: 'heavy', soft: 'wary', game: 'wary', warm: 'cold' };
const EDIBLE = ['ref_nickel', 'ref_ball', 'ref_chicken', 'ref_car', 'ref_whale', 'ref_eiffel', 'ref_ship', 'ref_pyramid', 'ref_comet', 'ref_phobos', 'ref_ceres', 'ref_moon', 'ref_earth', 'ref_neptune', 'ref_sun', 'ref_galaxy', 'ref_universe'];

class Rules {
  constructor(inj, D, mass) { this.g = inj.get('game'); this.s = inj.get('session'); this.root = inj.get('$rootScope'); this.D = D; this.mass = mass; this.rand = Math.random; this.fren = null; this.clock = 0; this.patch(inj.get('Unit')); }
  get st() { const s = this.s.state; return (s.hive = s.hive || { traits: {}, best: -1, drafts: 0, offer: null, world: null, worlds: null, museum: {}, hunts: 0, here: 0, instinct: {}, auto: false }); }
  has(t) { return this.st.traits[t] || 0; } mod(m) { const w = this.st.world; return !!w && (w.good === m || w.bad === m); }
  owned(n) { return !this.g.unit(n).rawCount().lessThan(1); }
  patch(Unit) { const R = this, orig = Unit.prototype.stats; Unit.prototype.stats = function () { const c = this.game.cache.stats; if (c[this.name]) return c[this.name]; const s = orig.call(this); R.apply(this.name, s); return s; }; }
  topOf() { for (let i = CHAIN.length - 1; i >= 0; i--) if (this.owned(CHAIN[i])) return CHAIN[i]; return 'drone'; }
  reaches(sel, n) { return sel === n || (sel === 'chain' && CHAIN.includes(n)) || (sel === 'army' && ARMY.includes(n)) || (sel === 'larva' && n === 'invisiblehatchery') || (sel === 'energy' && n === 'nexus') || (sel === 'energycap' && n === 'energy') || (sel === 'top' && n === this.topOf()); }
  // everything that is currently bending the numbers, as [who, stat, multiplier]
  bonuses() {
    const o = PACE.slice(), st = this.st; for (const k in st.traits) { const t = TRAITS[k]; if (t && t.fx) for (let i = 0; i < st.traits[k]; i++) o.push(...t.fx); } const w = st.world; if (w) { if (GOOD[w.good] && GOOD[w.good].fx) o.push(...GOOD[w.good].fx); if (BAD[w.bad] && BAD[w.bad].fx) o.push(...BAD[w.bad].fx); }
    const m = this.museumBonus(); if (m > 1) o.push(['chain', 'prod', m]); if (st.traits.appetite && st.here) o.push(['chain', 'prod', Math.pow(1 + 0.03 * st.here, st.traits.appetite)]); if (st.traits.contagion) { const k = CHAIN.concat(ARMY).filter(n => this.owned(n)).length; o.push(['chain', 'prod', Math.pow(1 + 0.06 * k, st.traits.contagion)]); } return o;
  }
  apply(n, stats) { if (n === 'meat' || n === 'larva' || n === 'territory') return; for (const [who, stat, v] of this.bonuses()) if (this.reaches(who, n)) stats[stat] = new this.D(stats[stat] == null ? 1 : stats[stat]).times(v); }
  change(fn) { return this.g.withSave(fn); }
  // ---- museum: the first of each thing you eat is kept forever
  museumBonus() { let b = 1; const m = this.st.museum; for (const k in m) b *= 1 + 0.10 * (1 + Math.floor(Math.log10(Math.max(1, m[k])))); return b; }
  // ---- growing past something famous earns an adaptation
  reach() { const L = rl10(this.g.unit('meat').count()) - 3; let i = -1; this.mass.forEach((m, k) => { if (m.L <= L) i = k; }); const last = this.mass[this.mass.length - 1].L; return i + (L > last ? Math.floor((L - last) / 7) : 0); }
  grow() { const i = this.reach(), st = this.st; if (i <= st.best) return null; const got = Math.max(0, i - Math.max(st.best, 1)); st.best = i; st.drafts += got; return { i, got }; }
  draft() { const st = this.st; if (st.offer) return st.offer; if (st.drafts < 1) return null; const pool = Object.keys(TRAITS).filter(k => this.has(k) < TRAITS[k].max && (!TRAITS[k].need || this.owned(TRAITS[k].need))); const o = []; while (o.length < 3 && pool.length) o.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]); if (!o.length) { st.drafts = 0; return null; } st.offer = o; return o; }
  adapt(k) { const st = this.st; if (!st.offer || !st.offer.includes(k)) return false; this.change(() => { st.traits[k] = (st.traits[k] || 0) + 1; st.offer = null; st.drafts = Math.max(0, st.drafts - 1); }); return true; }
  // ---- worlds
  worldName(r) { const a = ['Vel', 'Tho', 'Kar', 'Osh', 'Mir', 'Zan', 'Ul', 'Bre', 'Ix', 'Nar', 'Qua', 'Sel', 'Dro', 'Ome', 'Pha'], b = ['ra', 'lo', 'ven', 'thi', 'mu', 'ka', 'dri', 'sha', 'ne', 'gor'], c = ['x', 'n', 'th', 's', 'ria', 'dune', 'mar', 'ion', 'a', 'us']; const p = l => l[Math.floor(r() * l.length)]; return p(a) + p(b) + p(c); }
  worldsOffer() { const st = this.st; if (st.worlds) return st.worlds; const g = Object.keys(GOOD), b = Object.keys(BAD), pick = l => l.splice(Math.floor(this.rand() * l.length), 1)[0]; const w = [0, 1, 2].map(i => { const good = pick(g), fair = b.filter(k => k !== CLASH[good]); const bad = i === 0 ? null : pick(fair); if (bad) b.splice(b.indexOf(bad), 1); return { name: this.worldName(this.rand), hue: Math.round((0.5 + this.rand() * 5.2) * 100) / 100, good, bad, bonus: [0, 0.25, 0.6][i] }; }); return (st.worlds = w); }
  ascend(i, cmd) { const w = this.worldsOffer()[i], g = this.g; if (!g.unit('energy').count().greaterThanOrEqualTo(g.ascendCost())) throw new Error('We require more resources'); const extra = g.unit('premutagen').count().times(w.bonus).floor(); cmd.ascend({ game: g }); this.change(() => { const st = this.st; if (!extra.isZero()) g.unit('mutagen')._addCount(extra); Object.assign(st, { world: w, worlds: null, traits: {}, offer: null, drafts: 1, best: -1, here: 0 }); }); this.fren = null; return w; }
  // ---- hunts: 1 meat is 1 gram, so prey pays exactly what it weighs
  preyWait() { let w = 34 + this.rand() * 34; w /= Math.pow(2, this.has('scouts')); if (this.mod('game')) w /= 3; return w; }
  preyStay() { return 20 * Math.pow(2, this.has('webs')) * (this.mod('wary') ? 0.5 : 1); }
  prey() {
    const v = rl10(this.g.unit('meat').velocity()), have = rl10(this.g.unit('meat').count()); const secs = 40 + this.rand() * 150; let L = Math.max(v + Math.log10(secs), Math.min(have - 0.6, v + 2.6), 0.7) - 3; if (!isFinite(L)) L = -2.3; const list = EDIBLE.map(k => this.mass.find(m => m.k === k)).filter(m => m.L <= L + 0.02); if (!list.length) list.push(this.mass[0]); let r = list[list.length - 1]; if (list.length > 1 && this.rand() < 0.22) r = list[list.length - 2]; const n = Math.max(0, L - r.L); const jelly = this.rand() < 0.05;
    return { k: r.k, ref: r, ln: n < 0.17 ? 0 : n, bites: Math.max(3, Math.ceil((7 + Math.floor(this.rand() * 4)) / Math.pow(2, this.has('venom')) / (this.mod('soft') ? 2 : 1))), hit: 0, stay: this.preyStay(), jelly };
  }
  preyCount(p) { return this.D.pow(10, p.ln).toDecimalPlaces(0, 0).times(1); }
  worth(p) { const n = p.ln ? this.D.max(1, this.D.pow(10, p.ln).round()) : new this.D(1); return n.times(this.D.pow(10, p.ref.L + 3)).times(Math.pow(1.6, this.has('jaws'))).round(); }
  eat(p) {
    const st = this.st, g = this.g, w = this.worth(p), first = !st.museum[p.k]; let larvae = null; this.change(() => { g.unit('meat')._addCount(w); st.museum[p.k] = (st.museum[p.k] || 0) + 1; st.hunts++; st.here++; if (p.jelly) st.drafts++; if (this.has('stomach')) { larvae = g.unit('larva').velocity().times(60 * this.has('stomach')).floor(); g.unit('larva')._addCount(larvae); } });
    const base = 3 + this.has('fever') - (this.mod('calm') ? 1 : 0), dur = 12 + 8 * this.has('lungs'); const on = this.fren && this.fren.left > 0; this.fren = { m: Math.min(base + 6, on ? this.fren.m + 1 : base), left: dur, dur }; return { w, first, larvae, fren: this.fren };
  }
  // ---- instincts: let the swarm look after itself
  canInstinct(n) { return !!this.st.instinct[n] || this.g.unit(n).count().greaterThanOrEqualTo(100); }
  setInstinct(n, v) { this.change(() => { if (v) this.st.instinct[n] = true; else delete this.st.instinct[n]; }); }
  setAuto(v) { this.change(() => { this.st.auto = v; }); }
  act() { const g = this.g, st = this.st, done = []; for (const n in st.instinct) { const u = g.unit(n); if (!u || !u.isVisible() || !u.isBuyButtonVisible()) continue; if (u.maxCostMet(0.2).lessThan(1)) continue; const b = u.buyMax(0.2); this.root.$emit('command', { name: 'buyMaxUnit', quiet: true, unitname: n, num: b.num, twinnum: b.twinnum, percent: 0.2, elapsed: g.elapsedStartMillis() }); done.push(n); } if (st.auto) for (const u of g.availableAutobuyUpgrades()) { try { const k = u.buyMax(1 / u.watchedDivisor()); this.root.$emit('command', { name: 'buyMaxUpgrade', quiet: true, upgradename: u.name, num: k, elapsed: g.elapsedStartMillis() }); done.push(u.name); } catch (e) { } } return done; }
  tick(dt) { let done = null; const f = this.fren; if (f) { const v = this.g.unit('meat').velocity(); if (!v.isZero()) this.g.unit('meat')._addCount(v.times((f.m - 1) * Math.min(dt, f.left))); f.left -= dt; if (f.left <= 0) this.fren = null; } this.clock += dt; if (this.clock >= 8) { this.clock = 0; if (this.st.auto || Object.keys(this.st.instinct).length) done = this.act(); } return done; }
}
