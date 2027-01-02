// New rules, layered on the original engine without editing it.
// All state lives in the save under session.state.hive. Every bonus is a multiplier
// applied where the engine works out a unit's stats.

const CHAIN = ['drone', 'queen', 'nest', 'greaterqueen', 'hive', 'hivequeen', 'empress', 'prophet', 'goddess', 'pantheon', 'pantheon2', 'pantheon3', 'pantheon4', 'pantheon5', 'overmind', 'overmind2', 'overmind3', 'overmind4', 'overmind5', 'overmind6'];
const ARMY = ['swarmling', 'stinger', 'spider', 'mosquito', 'locust', 'roach', 'giantspider', 'centipede', 'wasp', 'devourer', 'goon'];

// log10 of a Decimal, safe far beyond the range of a double
const log10 = (d) => {
  if (!d || d.isZero()) return -Infinity;
  const lead = d.d ? d.d[0] : 0;
  return lead ? d.e + Math.log10(lead) - Math.floor(Math.log10(lead)) : 99;
};

// The new game runs a little faster than the original: [who, stat, multiplier]
const PACE = [['energy', 'prod', 1.5], ['larva', 'prod', 1.5], ['mutagen', 'ascendCost', 0.32]];

// Adaptations. fx entries are [who, stat, multiplier]; "who" is a unit or a group (see reaches).
const TRAITS = {
  blood: { n: 'Thick blood', t: 'The whole food chain makes 35% more.', max: 6, fx: [['chain', 'prod', 1.35]] },
  brood: { n: 'Restless brood', t: 'Hatcheries make 50% more larvae.', max: 6, fx: [['larva', 'prod', 1.5]] },
  thrift: { n: 'Lean recipes', t: 'Everything costs 20% less meat.', max: 4, fx: [['chain', 'cost.meat', 0.8], ['army', 'cost.meat', 0.8]] },
  drums: { n: 'War drums', t: 'Your army takes 60% more territory.', max: 6, fx: [['army', 'prod', 1.6]] },
  bones: { n: 'Hollow bones', t: 'Soldiers cost half as much meat.', max: 2, fx: [['army', 'cost.meat', 0.5]] },
  yolk: { n: 'Double yolks', t: 'Drones, queens and nests hatch in pairs.', max: 2, fx: [['drone', 'twin', 2], ['queen', 'twin', 2], ['nest', 'twin', 2]] },
  cathedral: { n: 'Drone cathedral', t: 'Drones gather three times as much meat.', max: 3, fx: [['drone', 'prod', 3]] },
  favour: { n: "Queen's favour", t: 'Queens and greater queens make three times as much.', max: 2, fx: [['queen', 'prod', 3], ['greaterqueen', 'prod', 3]], need: 'queen' },
  comb: { n: 'Endless comb', t: 'Hives and hive queens make four times as much.', max: 2, fx: [['hive', 'prod', 4], ['hivequeen', 'prod', 4]], need: 'hive' },
  dream: { n: 'Shared dream', t: 'Neuroprophets and everything above them make five times as much.', max: 3, fx: CHAIN.slice(7).map(n => [n, 'prod', 5]), need: 'prophet' },
  gods: { n: 'Small gods', t: 'Swarmlings and stingers take 40 times more territory.', max: 1, fx: [['swarmling', 'prod', 40], ['stinger', 'prod', 40]], need: 'swarmling' },
  storm: { n: 'Storm glands', t: 'Nexuses make 50% more energy, and hold half as much again.', max: 3, fx: [['energy', 'prod', 1.5], ['energycap', 'capMult', 1.5]], need: 'nexus' },
  choir: { n: 'Choir of bats', t: 'Spells are 50% stronger.', max: 3, fx: [['energycap', 'power', 1.5]], need: 'nexus' },
  monarch: { n: 'Monarch', t: 'The biggest creature in your food chain makes six times as much.', max: 1, fx: [['top', 'prod', 6]] },
  contagion: { n: 'Contagion', t: 'Every kind of creature you own adds 6% to the food chain.', max: 2 },
  glass: { n: 'Glass swarm', t: 'The food chain makes three times as much. Larvae come half as fast.', max: 1, fx: [['chain', 'prod', 3], ['larva', 'prod', 0.5]] },
  debt: { n: 'Blood debt', t: 'Soldiers take three times the territory, and cost twice the meat.', max: 1, fx: [['army', 'prod', 3], ['army', 'cost.meat', 2]] },
};

// Worlds: one thing better, one thing worse
const GOOD = {
  rain: { t: 'The food chain makes 4 times as much', fx: [['chain', 'prod', 4]] },
  soil: { t: 'Larvae come 2.5 times as fast', fx: [['larva', 'prod', 2.5]] },
  night: { t: 'Twice the energy', fx: [['energy', 'prod', 2]] },
  open: { t: 'Five times the territory', fx: [['army', 'prod', 5]] },
  warm: { t: 'Everything in the food chain hatches in pairs', fx: [['chain', 'twin', 2]] },
  thin: { t: 'Everything costs 40% less meat', fx: [['chain', 'cost.meat', 0.6], ['army', 'cost.meat', 0.6]] },
};
const BAD = {
  cold: { t: 'Larvae come at half speed', fx: [['larva', 'prod', 0.5]] },
  lean: { t: 'The food chain makes 40% less', fx: [['chain', 'prod', 0.6]] },
  walls: { t: 'Half the territory', fx: [['army', 'prod', 0.5]] },
  dim: { t: '40% less energy', fx: [['energy', 'prod', 0.6]] },
  heavy: { t: 'Everything costs 60% more meat', fx: [['chain', 'cost.meat', 1.6], ['army', 'cost.meat', 1.6]] },
};
const CLASH = { rain: 'lean', soil: 'cold', night: 'dim', open: 'walls', thin: 'heavy', warm: 'cold' };

const FIND_EVERY = 4 * 3600e3, FIND_MAX = 3;

class Rules {
  constructor(inj, D) {
    this.g = inj.get('game'); this.s = inj.get('session'); this.root = inj.get('$rootScope');
    this.D = D; this.rand = Math.random; this.clock = 0;
    // The engine counts the whole swarm anew before and after every purchase. When no time has passed since the last count there is nothing to count.
    const g = this.g, reify = g.reify; g.reify = function (...a) { if (this.now && this.diffMillis() === 0) { this.session.state.date.reified = this.now; this.cache.onUpdate(); } else return reify.apply(this, a); };
    this.P = new Parts(this); this.past = new Past(this); const R = this, proto = inj.get('Unit').prototype, original = proto.stats;
    proto.stats = function () {
      const cache = this.game.cache.stats; if (cache[this.name]) return cache[this.name];
      const s = original.call(this); R.apply(this.name, s); return s;
    };
    this.wire(inj);
  }

  get st() {
    const s = this.s.state, h = s.hive || (s.hive = {}), fresh = { traits: {}, earned: 0, drafts: 0, offer: null, world: null, worlds: null, instinct: {}, auto: false, finds: 0, scouted: 0,
      strains: {}, choice: {}, awake: {}, memory: {}, habits: {}, seen: { strains: {}, bonds: {} }, unread: 0, rest: 0, opened: 0, days: 0, day: '', trips: 0, tired: {}, paid: 0, song: 'none', nature: null, heirs: {} };
    for (const k in fresh) if (!(k in h)) h[k] = fresh[k];
    return h;
  }
  get p() { return this.P.s; }
  get nature() { return this.st.nature || null; } // what kind of hive it is (builds.js)
  has(t) { return this.st.traits[t] || 0; }
  makesOf(n) { const p = this.g.unit(n).prod[0]; return p && CHAIN.includes(p.unit.name) ? p.unit.name : null; }
  // how much land you hold, as a power of ten. Buying expansions spends territory, but the border stays where it was.
  land() { const t = this.g.unit('territory'); return Math.max(0, log10(this.D.max(t.count(), t.velocity().times(6 * 3600)))); }
  // how far the swarm has come: every factor of ten, of every kind, counts once
  far() { return CHAIN.concat(ARMY).reduce((a, n) => a + Math.max(0, log10(this.g.unit(n).count())), 0); }
  owned(n) { return !this.g.unit(n).rawCount().lessThan(1); }
  top() { for (let i = CHAIN.length - 1; i >= 0; i--) if (this.owned(CHAIN[i])) return CHAIN[i]; return 'drone'; }
  reaches(who, n) {
    return who === n || (who === 'chain' && CHAIN.includes(n)) || (who === 'army' && ARMY.includes(n))
      || (who === 'larva' && n === 'invisiblehatchery') || (who === 'energy' && n === 'nexus')
      || (who === 'energycap' && n === 'energy') || (who === 'top' && n === this.top());
  }

  // everything currently bending the numbers: [who, stat, by how much], and with `tell` what it is called
  bonuses(tell) {
    const st = this.st, out = [], add = (fx, name) => { for (const f of fx || []) out.push(tell ? [f[0], f[1], f[2], name] : f); }; add(PACE, 'The pace of this game');
    for (const k in st.traits) for (let i = 0; i < st.traits[k]; i++) add((TRAITS[k] || {}).fx, (TRAITS[k] || {}).n);
    if (st.world) { add((GOOD[st.world.good] || {}).fx, 'This world'); add((BAD[st.world.bad] || {}).fx, 'This world'); }
    for (const n in st.strains) for (const k of st.strains[n]) for (const [who, stat, by] of (STRAINS[k] || {}).fx || []) out.push([who === 'self' ? n : who, stat, by, `${(STRAINS[k] || {}).n} strain`]);
    for (const k of this.bonds()) add(BONDS[k].fx, BONDS[k].n); for (const k in st.habits) add((HABITS[k] || {}).fx, (HABITS[k] || {}).n);
    out.push(...this.P.fx(tell)); out.push(...this.songFx()); add(this.natureFx(), `Nature: ${((NATURES[(this.nature || {}).k]) || {}).n}`); add(this.heirFx(), 'What past hives left you'); if (st.traits.contagion) out.push(['chain', 'prod', Math.pow(1 + 0.06 * CHAIN.concat(ARMY).filter(n => this.owned(n)).length, st.traits.contagion), TRAITS.contagion.n]);
    return this.tame(out);
  }
  // ---- where things come from
  // Who brings in meat, larvae, territory or energy, and how much each of them will have brought in this many seconds from now if nothing is
  // changed. Only drones gather meat, but most of tomorrow's will be gathered by drones that are not born yet: that share belongs to whoever makes them.
  sources(n, secs = 1) {
    const g = this.g, D = this.D, out = []; if (n === 'meat') { let each = new D(1), t = new D(1); CHAIN.forEach((c, i) => { const u = g.unit(c), to = i ? CHAIN[i - 1] : 'meat'; each = each.times(u.eachProduction()[to] || 0); t = t.times(secs).dividedBy(i + 1); const v = u.count().floor().times(each).times(t); if (v.greaterThan(0)) out.push({ n: c, v }); }); }
    else for (const u of g.unitlist()) { const v = u.totalProduction()[n]; if (v && v.greaterThan(0)) out.push({ n: u.name, v: v.times(secs) }); }
    const sum = out.reduce((a, q) => a.plus(q.v), new D(0)); for (const q of out) q.part = +q.v.dividedBy(sum) || 0; return { sum, list: out.sort((a, b) => b.part - a.part) };
  }
  // and what makes them faster, or slower: [name, how many times]
  named(n) {
    const u = this.g.unit(n === 'meat' ? 'drone' : n === 'larva' ? 'invisiblehatchery' : n === 'energy' ? 'nexus' : ARMY.slice().reverse().find(a => this.owned(a)) || 'swarmling'), D = this.D, all = new Map(), add = (name, by) => all.set(name, (all.get(name) || new D(1)).times(by)); let own = new D(1); for (const [who, stat, by, name] of this.bonuses(true)) if (stat === 'prod' && this.reaches(who, u.name)) { add(name, by); own = own.times(by); }
    if (n === 'larva') add('Hatcheries', new D(u.stats().base || 0).plus(1)); const list = u.upgrades.list; for (const p of list) for (const e of p.effect) if (e.type.name === 'multStat' && e.stat === 'prod' && e.unit === u && p.count().greaterThan(0)) { const by = D.pow(e.val, p.count()); add(p.name === 'expansion' ? 'Expansions' : p.type.label, by); own = own.times(by); }
    const rest = own.isZero() ? new D(1) : new D(u.stats().prod || 1).dividedBy(own); if (rest.minus(1).abs().greaterThan(0.005)) add(n === 'larva' ? 'Achievements and mutations' : 'Other upgrades', rest); return { u: u.name, list: [...all].filter(([, by]) => by.minus(1).abs().greaterThan(0.0005)).sort((a, b) => b[1].cmp(a[1])) };
  }
  apply(n, stats) {
    if (n === 'meat' || n === 'larva' || n === 'territory') return;
    for (const [who, stat, by] of this.bonuses()) if (this.reaches(who, n)) stats[stat] = new this.D(stats[stat] == null ? 1 : stats[stat]).times(by);
  }
  // many purchases, one save
  once(fn) { const s = this.s, own = Object.prototype.hasOwnProperty.call(s, 'save') ? s.save : null; let due = false; s.save = () => { due = true; }; try { return fn(); } finally { if (own) s.save = own; else delete s.save; if (due) s.save(); } }
  // what you are offered is written down at once, so that it is still the same after a reload
  hold() { if (this._hold) return; this._hold = true; Promise.resolve().then(() => { this._hold = false; this.s.save(); }); }

  // the clock was set back. What there is stays, and time goes on from here.
  rewind() { const g = this.g, now = new Date(), d = this.s.state.date; if (!(now < g.now)) return; g.reify(); g.now = now; d.reified = now; this.here = now.getTime(); if (this.p.at > now) this.p.at = now.getTime(); if (this.st.scouted > now) this.st.scouted = now.getTime(); for (const k in this.st.tired) this.st.tired[k].at = Math.min(this.st.tired[k].at, now.getTime()); g.cache.onUpdate(); this.s.save(); }

  // ---- catching up with the clock
  // Nobody was here: the page was closed, or hidden, or the computer asleep. What was made in the meantime is worked out stretch by stretch,
  // each with the bonuses of its own hour, and automatic hatching goes on as if the page had been open.
  // since: when somebody was last here. Says how long that was and what there is more of, once it is long enough to mention.
  catchUp(since) {
    const g = this.g, date = this.s.state.date, to = g.now.getTime(), from = date.reified.getTime(), at = t => { this.when = t === null ? null : new Date(t); }, passing = this.passing; since = Math.min(to, Math.max(since || 0, from)); this.here = to; if (!(to - from > 6e4)) return null;
    const secs = (to - since) / 1000, had = {}, marks = new Set([to]), news = new Set(); const busy = this.st.auto || Object.keys(this.st.instinct).length > 0; let own = null;
    try { // the hours at which a bonus changes
      this.passing = true; const step = Math.max(HOUR, (to - from) / 400), sign = t => { at(t); return JSON.stringify(this.P.fx()); }; let a = from, was = null; for (let b = Math.ceil((from + 1) / step) * step; a < to; b += step) { const e = Math.min(b, to), now = sign((a + e) / 2); if (was !== null && now !== was) marks.add(a); was = now; a = e; }
      if (secs > 90) { marks.add(since); for (let i = 1; i < 14; i++) marks.add(Math.round(since + (to - since) * i / 14)); } const hatch = []; if (busy && secs > 60) { const n = Math.min(40, Math.floor(secs / 60)); for (let i = 1; i < n; i++) { const t = Math.round(since + (to - since) * i / n); marks.add(t); hatch.push(t); } }
      if (secs > 3 * 3600 && this.owned('queen')) { const n = Math.min(60, Math.floor(secs / 3600)); for (let i = 1; i < n; i++) { const t = Math.round(since + (to - since) * i / n); marks.add(t); news.add(t); } } // rivals, giants, guests and the rest keep to their own times
      for (const t of this.natureMarks(from, to)) marks.add(t); own = Object.prototype.hasOwnProperty.call(this.s, 'save') ? this.s.save : null; this.s.save = () => { }; const long = news.size > 0; let last = from, cost = 0, done = 0; const l = [...marks].filter(t => t > from).sort((p, q) => p - q);
      const count = () => { for (const u of g.unitlist()) if (!u.unittype.disabled && u.isVisible()) had[u.name] = u.count(); }; if (since <= from) { at(from); g.cache.onUpdate(); g.now = new Date(from); count(); }
      for (const t of l) { at((last + t) / 2); this.hearten(); g.cache.onUpdate(); g.now = new Date(t); g.reify(); last = t; this.past.note(); if (t === since) count(); if (t <= since || t >= to) continue; if (news.has(t)) { at(t); this.P.pass(true); } if (!hatch.length || t < hatch[0]) continue; while (hatch.length && hatch[0] <= t) hatch.shift();
        // a slow machine hatches in fewer, larger steps, but never stops before the end
        const a0 = performance.now(); this.act(); cost += performance.now() - a0; done++; const afford = Math.max(2, Math.floor((1400 - cost) / (cost / done))); if (done >= 3 && hatch.length > afford) { const keep = new Set(); for (let i = 0; i < afford; i++) keep.add(hatch[Math.floor((i + 0.5) * hatch.length / afford)]); hatch.splice(0, hatch.length, ...hatch.filter(q => keep.has(q))); } }
      this.hearten(); const say = this.p.say; if (long && say.length > 2) say.splice(0, say.length - 2); // the diary has the rest
    } finally { at(null); if (own) this.s.save = own; else delete this.s.save; g.now = new Date(to); g.cache.onUpdate(); this.passing = passing; } this.s.save();
    if (secs <= 90) return null; const gains = []; for (const n in had) { const d = g.unit(n).count().minus(had[n]); if (d.greaterThan(0)) gains.push({ n, d }); } return { secs, gains };
  }
  change(fn) { this.touch(); return this.g.withSave(fn); }
  // the player did this, not the passing of time: it counts as having played here
  touch() { if (this.onTouch && !this.passing && performance.now() - (this.clicked || -1e9) < 1000) this.onTouch(); }
  many(n, count) { return this.g.unit(n).count().greaterThanOrEqualTo(count); }
  kinds() { return CHAIN.concat(ARMY).filter(n => this.owned(n)).length; }

  // what hatching all you can of a kind would do to what it makes: 2.4 means 2.4 times as much a second
  worth(n) {
    const u = this.g.unit(n), p = u.prod[0]; if (!p || !u.cost.length || !u.isCostMet()) return null; const many = this.D.max(1, u.maxCostMet(1).floor()).times(u.twinMult()), v = p.unit.velocity(), add = many.times(u.eachProduction()[p.unit.name]); return { many, makes: p.unit.name, add, by: v.greaterThan(0) ? v.plus(add).dividedBy(v) : null };
  }
  // what runs out first: the ingredient that decides how many you can hatch, or keeps you from hatching one
  limit(n) {
    let low = null; for (const c of this.g.unit(n).eachCost()) { const have = c.unit.count(), of = have.dividedBy(c.val); if (!low || of.lessThan(low.of)) low = { n: c.unit.name, of, have, need: c.val }; } return low && { ...low, short: low.of.lessThan(1) };
  }
  // the soldier that brings in the most territory for the meat and larvae you have right now
  bestSoldier() { let best = null, top = null; for (const n of ARMY) { const u = this.g.unit(n); if (!u.isVisible() || !u.isBuyButtonVisible()) continue; const w = this.worth(n); if (w && (!top || w.add.greaterThan(top))) { top = w.add; best = n; } } return best; }

  // ---- strains: every upgrade bought for a creature is a level, and at certain levels it changes
  level(n) { return 1 + this.g.unit(n).upgrades.list.reduce((a, p) => /(prod|twin|empower)$/.test(p.name) ? a + (+p.count() || 0) : a, 0); }
  strains(n) { return this.st.strains[n] || []; }
  ripe() { return CHAIN.concat(ARMY).filter(n => this.owned(n) && this.strains(n).length < STRAIN_AT.filter(l => this.level(n) >= l).length); }
  // three to choose from, the same three until you do
  offerFor(n) {
    const st = this.st, kind = ARMY.includes(n) ? 'army' : 'chain', fits = k => STRAINS[k] && (!STRAINS[k].only || STRAINS[k].only === kind) && !this.strains(n).includes(k); if (st.choice[n] && st.choice[n].every(fits)) return st.choice[n];
    const pool = Object.keys(STRAINS).filter(k => fits(k) && (!STRAINS[k].need || this.owned(STRAINS[k].need))), offer = []; while (offer.length < 3 && pool.length) offer.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]); this.hold(); return (st.choice[n] = offer);
  }
  become(n, k) {
    const st = this.st; if (!this.ripe().includes(n) || !this.offerFor(n).includes(k)) return false;
    this.change(() => { st.strains[n] = this.strains(n).concat(k); this.P.lean('curious', 4); delete st.choice[n]; st.seen.strains[k] = 1; }); return true;
  }
  // how many kinds carry each strain
  lines(st = this.st) { const c = {}; for (const n in st.strains) for (const k of st.strains[n]) c[k] = (c[k] || 0) + 1; return c; }

  // ---- bonds: awake for as long as what they need is there
  bonds(st = this.st) {
    const c = this.lines(st); return Object.keys(BONDS).filter(k => { const b = BONDS[k]; return b.two ? Object.keys(b.two).every(t => (st.traits[t] || 0) >= b.two[t]) : b.line ? c[b.line] >= 4 : Object.keys(c).length >= b.all; });
  }
  // what a choice would wake, if anything: an adaptation, or a strain for a creature
  stirs(k, n) {
    const { traits, strains } = this.st, then = this.bonds(n ? { traits, strains: { ...strains, [n]: this.strains(n).concat(k) } } : { traits: { ...traits, [k]: (traits[k] || 0) + 1 }, strains }), now = this.bonds(); return then.find(b => !now.includes(b)) || null;
  }

  // ---- noticing: at most one thing at a time, and never two in a hurry
  notice() {
    const st = this.st, now = this.g.now.getTime(), day = this.g.now.toDateString(); if (st.day !== day) { st.day = day; st.days++; }
    if (!st.ruled) { st.ruled = 1; if (this.owned('nexus')) this.p.say.unshift({ h: 'Something changed', n: 'Energy has new rules', t: 'You make less of it, and each cast makes the next one of that spell cost more until your swarm has rested. With two nexuses it can also keep up a song.' }); }
    if (now - (this.told || 0) < 40000) return null; const up = this.bonds(), k = up.find(b => !st.awake[b]); for (const b in st.awake) if (!up.includes(b)) delete st.awake[b];
    if (k) { const first = !st.seen.bonds[k]; this.told = now; this.change(() => { st.awake[k] = st.seen.bonds[k] = 1; if (first) st.unread++; }); return { kind: 'bond', first, ...BONDS[k] }; }
    const said = this.p.say.shift(); if (said) { this.told = now; return { kind: 'part', first: true, ...said }; }
    const h = Object.keys(HABITS).find(q => !st.habits[q] && HABITS[q].is(this)); if (h) { this.told = now; this.change(() => { st.habits[h] = 1; st.unread++; }); return { kind: 'habit', first: true, ...HABITS[h] }; } return null;
  }
  // something nobody has found yet, to wonder about; a new one every day
  hint() {
    const st = this.st, l = [...Object.keys(BONDS).filter(k => !st.seen.bonds[k]).map(k => BONDS[k]), ...Object.keys(HABITS).filter(k => !st.habits[k]).map(k => HABITS[k])]; return l.length ? l[(st.days * 7 + 3) % l.length].hint : '';
  }
  found() { const st = this.st, n = o => Object.keys(o).length; return [n(st.seen.strains) + n(st.seen.bonds) + n(st.habits) + n(this.p.strays), n(STRAINS) + n(RARE) + n(BONDS) + n(HABITS) + n(STRAYS)]; }

  // ---- adaptations: one at a million meat, then one for every thousandfold after that
  grow() {
    const st = this.st, reached = Math.max(0, Math.floor((log10(this.g.unit('meat').count()) - 3) / 3 + 1e-9));
    const got = reached - st.earned; if (!(got > 0)) return 0;
    st.earned = reached; st.drafts += got; return got;
  }
  // how many more times this one can be taken, how many that makes together, and how many of those are due now.
  // There is an end to them: once you have them all, more meat brings no more of them.
  room(k) { const t = TRAITS[k]; return t && (!t.need || this.owned(t.need)) ? Math.max(0, t.max - this.has(k)) : 0; }
  spare() { return Object.keys(TRAITS).reduce((a, k) => a + this.room(k), 0); }
  left() { return Object.keys(TRAITS).reduce((a, k) => a + Math.max(0, TRAITS[k].max - this.has(k)), 0); } // the same, with those that wait for a creature you do not have yet
  due() { const st = this.st; return Math.min(Math.max(st.drafts, st.offer ? 1 : 0), this.spare()); }
  draft() {
    const st = this.st; if (st.offer && st.offer.length && st.offer.every(k => TRAITS[k] && this.has(k) < TRAITS[k].max)) return st.offer; if (this.due() < 1) return null;
    const pool = Object.keys(TRAITS).filter(k => this.room(k)), offer = [];
    while (offer.length < (st.habits.path ? 4 : 3) && pool.length) offer.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
    // a hive with a nature of its own is always offered something that suits it, while there is anything
    const suits = this.nature ? NATURES[this.nature.k].likes : [], more = pool.filter(k => suits.includes(k)); if (more.length && !offer.some(k => suits.includes(k))) offer[Math.floor(this.rand() * offer.length)] = more[Math.floor(this.rand() * more.length)];
    this.hold(); return (st.offer = offer);
  }
  adapt(k) {
    const st = this.st; if (!st.offer || !st.offer.includes(k)) return false;
    this.change(() => { st.traits[k] = (st.traits[k] || 0) + 1; st.offer = null; st.drafts = Math.max(0, st.drafts - 1); });
    return true;
  }

  // ---- ascending: pick one of three worlds
  worldName() {
    const pick = l => l[Math.floor(this.rand() * l.length)];
    return pick(['Vel', 'Tho', 'Kar', 'Osh', 'Mir', 'Zan', 'Ul', 'Bre', 'Ix', 'Nar', 'Qua', 'Sel', 'Dro', 'Ome', 'Pha']) + pick(['ra', 'lo', 'ven', 'thi', 'mu', 'ka', 'dri', 'sha', 'ne', 'gor']) + pick(['x', 'n', 'th', 's', 'ria', 'dune', 'mar', 'ion', 'a', 'us']);
  }
  worlds() {
    const st = this.st; if (st.worlds && st.worlds.every(w => GOOD[w.good] && (!w.bad || BAD[w.bad]))) return st.worlds;
    const good = Object.keys(GOOD), bad = Object.keys(BAD), take = l => l.splice(Math.floor(this.rand() * l.length), 1)[0];
    st.worlds = [0, 0.25, 0.6].map((bonus, i) => {
      const g = take(good), b = i ? take(bad.filter(k => k !== CLASH[g])) : null; if (b) bad.splice(bad.indexOf(b), 1);
      return { name: this.worldName(), good: g, bad: b, bonus };
    });
    this.hold(); return st.worlds;
  }
  // the usual three, and one with rules of its own once that has opened
  choices() { const l = this.worlds().slice(), st = this.st; if (this.P.has('dare')) { const d = DARES[st.trips % DARES.length]; if (!st.dared || st.dared.dare !== d.id) { st.dared = { name: this.worldName(), dare: d.id, bonus: 1.2 }; this.hold(); } l.push(st.dared); } return l; }
  // keep: one adaptation the swarm will remember in every world after this one
  keepable() { return Object.keys(this.st.traits).filter(k => TRAITS[k] && (this.st.memory[k] || 0) < TRAITS[k].max); }
  ascend(i, commands, keep, kind) {
    const g = this.g, w = this.choices()[i], from = this.st.world;
    if (!g.unit('energy').count().greaterThanOrEqualTo(g.ascendCost())) throw new Error('We require more resources');
    const extra = g.unit('premutagen').count().times(w.bonus).floor();
    this.P.left(from); this.bequeath(); commands.ascend({ game: g });
    this.change(() => {
      if (!extra.isZero()) g.unit('mutagen')._addCount(extra);
      const st = this.st; if (keep && this.keepable().includes(keep)) st.memory[keep] = (st.memory[keep] || 0) + 1;
      Object.assign(st, { world: w, worlds: null, dared: null, traits: { ...st.memory }, strains: {}, choice: {}, awake: {}, trips: st.trips + 1, founded: Date.now(), offer: null, drafts: 1, earned: 0, tired: {}, paid: 0, nature: null }); if (kind) this.settleAs(kind, true);
    });
    return w;
  }

  // ---- finds: scouts bring something back every four hours and hold up to three, so a few
  // visits a day miss nothing. Each is worth an hour of whatever it turns out to be.
  findMax() { return FIND_MAX + (this.st.habits.sleep ? 1 : 0); }
  findEvery() { return this.bonds().includes('road') ? FIND_EVERY * 0.75 : FIND_EVERY; }
  findWorth() { const st = this.st; let k = 1; for (const n in st.strains) for (const s of st.strains[n]) k += (STRAINS[s] || {}).find || 0; for (const h in st.habits) k += (HABITS[h] || {}).find || 0; return k + this.P.find(); }
  scout() {
    const st = this.st, now = this.g.now.getTime(), every = this.findEvery(), max = this.findMax(); if (!st.scouted) st.scouted = now - every + 180e3; // the first comes after three minutes
    if (st.finds >= max || !this.owned('drone')) { st.scouted = Math.max(st.scouted, now - every + 180e3); if (st.finds >= max) st.scouted = now; return 0; }
    const n = Math.min(max - st.finds, Math.floor((now - st.scouted) / every)); if (n < 1) return 0;
    st.finds += n; st.scouted = st.finds >= max ? now : st.scouted + n * every; return n;
  }
  openFind() {
    const st = this.st, g = this.g, D = this.D; if (st.finds < 1) return null;
    const kinds = ['meat', 'larva']; if (this.owned('swarmling')) kinds.push('territory'); if (this.owned('nexus')) kinds.push('energy');
    const kind = kinds[Math.floor(this.rand() * kinds.length)], hour = n => g.unit(n).velocity().times(3600 * this.findWorth()); let got;
    this.change(() => {
      if (kind === 'meat') { got = D.max(200, hour('meat')); for (const n of CHAIN) if (this.owned(n)) { const v = hour(n); if (v.greaterThan(0)) g.unit(n)._addCount(v); } g.unit('meat')._addCount(got); }
      else if (kind === 'energy') { const e = g.unit('energy'), room = e.capValue() ? D.max(0, e.capValue().minus(e.count())) : new D(1e9); got = D.min(room, D.max(20, hour('energy'))); e._addCount(got); }
      else { got = D.max(kind === 'larva' ? 30 : 20, hour(kind)); g.unit(kind)._addCount(got); }
      st.finds -= 1; st.opened += 1; this.P.lean('curious', 5);
    });
    return { kind, got };
  }

  // Upgrades worth taking without a second thought. Many are paid for in creatures, the same
  // ones the next egg needs, so this leaves out any that cost over a fifth of a kind you own,
  // or over half your meat, and any that gives up your soldiers for stronger ones. Evolve lists
  // those separately, for the player to decide.
  easyShare(u) {
    return Math.min(...u.cost.map(c => CHAIN.includes(c.unit.name) || ARMY.includes(c.unit.name) ? 0.2 : c.unit.name === 'meat' ? 0.5 : 1));
  }
  easyCount(u) { return u.maxCostMet(this.easyShare(u)).floor(); }
  // Silenced upgrades are left out of Evolve and of automatic buying. They can still be bought in the Hive.
  // Twins can be silenced for older creatures only: the main screen's three newest and two newest soldiers keep theirs.
  recent(n) { const own = l => l.filter(k => this.owned(k)); return own(CHAIN).slice(-3).includes(n) || own(ARMY).slice(-2).includes(n); }
  twins() { const v = (this.st.hush || {}).twins; return v === 'old' || v === 'all' ? v : ''; }
  hushed(name) { const q = this.st.hush || {}, one = q[name], v = this.twins(); return typeof one === 'boolean' ? one : !!v && /twin$/.test(name) && (v === 'all' || !this.recent(this.g.upgrade(name).unit.name)); }
  setTwins(v) { this.change(() => { const q = { ...this.st.hush }; for (const k in q) if (/twin$/.test(k)) delete q[k]; if (v) q.twins = v; else delete q.twins; this.st.hush = q; }); }
  setHush(name, on) { this.change(() => { const q = { ...this.st.hush }; delete q[name]; this.st.hush = q; if (this.hushed(name) !== on) q[name] = on; }); }
  // The engine answers "can I afford one" by working out how many you could afford, with logarithms. Comparing the price is enough.
  canAfford(u, share = 1) { if (u.type.maxlevel && u.count().greaterThanOrEqualTo(u.type.maxlevel)) return false; for (const c of u.totalCost()) if (c.unit.count().times(share).lessThan(c.val)) return false; return true; }
  within() { return this.g.upgradelist().filter(u => u.type.class === 'upgrade' && u.cost.length && u.isVisible() && u.isAutobuyable()); }
  easyUpgrades() { return this.within().filter(u => !/empower$/.test(u.name) && !this.hushed(u.name) && this.canAfford(u, this.easyShare(u))); }

  // ---- automatic hatching: every 8 seconds, with a fifth of what you can afford
  canInstinct(n) { return !!this.st.instinct[n] || this.g.unit(n).count().greaterThanOrEqualTo(100); }
  setInstinct(n, on) { this.change(() => { if (on) this.st.instinct[n] = true; else delete this.st.instinct[n]; }); }
  setAuto(on) { this.change(() => { this.st.auto = on; }); }
  act() { return this.once(() => this.act_()); }
  act_() {
    const g = this.g, st = this.st, done = [], tell = (c) => this.root.$emit('command', { quiet: true, elapsed: g.elapsedStartMillis(), ...c });
    for (const n in st.instinct) {
      const u = g.unit(n); if (!u || !u.isVisible() || !u.isBuyButtonVisible() || u.maxCostMet(1).lessThan(1)) continue;
      const k = this.P.budget(u.eachCost()); if (!k || u.maxCostMet(k).lessThan(1)) continue; const b = u.buyMax(k); tell({ name: 'buyMaxUnit', unitname: n, num: b.num, twinnum: b.twinnum, percent: k }); done.push(n);
    }
    if (st.auto) for (const u of this.easyUpgrades()) {
      if (!this.P.budget(u.totalCost())) continue;
      const n = this.easyCount(u); if (n.lessThan(1)) continue; /* the ones before it may have used up what it costs */ try { const num = u.buy(n); tell({ name: 'buyMaxUpgrade', upgradename: u.name, num }); done.push(u.name); } catch (e) { }
    }
    return done;
  }
  tick(dt) {
    if ((this.warm = (this.warm || 0) + dt) > 3) { this.warm = 0; this.cool(); this.natureLive(); if ((this.turns = (this.turns || 0) + 1) % 5 === 0) this.natureTurn(); } this.clock += dt; if (this.clock < 8) return null; this.clock = 0;
    return this.st.auto || Object.keys(this.st.instinct).length ? this.act() : null;
  }
}
