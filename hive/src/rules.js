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
const PACE = [['energy', 'prod', 4], ['larva', 'prod', 1.5]];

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
  storm: { n: 'Storm glands', t: 'Nexus make twice the energy, and hold half as much again.', max: 3, fx: [['energy', 'prod', 2], ['energycap', 'capMult', 1.5]], need: 'nexus' },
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
  night: { t: 'Three times the energy', fx: [['energy', 'prod', 3]] },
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
    const R = this, proto = inj.get('Unit').prototype, original = proto.stats;
    proto.stats = function () {
      const cache = this.game.cache.stats; if (cache[this.name]) return cache[this.name];
      const s = original.call(this); R.apply(this.name, s); return s;
    };
  }

  get st() {
    const s = this.s.state, h = s.hive || (s.hive = {}), fresh = { traits: {}, earned: 0, drafts: 0, offer: null, world: null, worlds: null, instinct: {}, auto: false, finds: 0, scouted: 0 };
    for (const k in fresh) if (!(k in h)) h[k] = fresh[k];
    return h;
  }
  has(t) { return this.st.traits[t] || 0; }
  owned(n) { return !this.g.unit(n).rawCount().lessThan(1); }
  top() { for (let i = CHAIN.length - 1; i >= 0; i--) if (this.owned(CHAIN[i])) return CHAIN[i]; return 'drone'; }
  reaches(who, n) {
    return who === n || (who === 'chain' && CHAIN.includes(n)) || (who === 'army' && ARMY.includes(n))
      || (who === 'larva' && n === 'invisiblehatchery') || (who === 'energy' && n === 'nexus')
      || (who === 'energycap' && n === 'energy') || (who === 'top' && n === this.top());
  }

  // everything currently bending the numbers
  bonuses() {
    const st = this.st, out = PACE.slice();
    for (const k in st.traits) for (let i = 0; i < st.traits[k]; i++) out.push(...((TRAITS[k] || {}).fx || []));
    if (st.world) out.push(...((GOOD[st.world.good] || {}).fx || []), ...((BAD[st.world.bad] || {}).fx || []));
    if (st.traits.contagion) out.push(['chain', 'prod', Math.pow(1 + 0.06 * CHAIN.concat(ARMY).filter(n => this.owned(n)).length, st.traits.contagion)]);
    return out;
  }
  apply(n, stats) {
    if (n === 'meat' || n === 'larva' || n === 'territory') return;
    for (const [who, stat, by] of this.bonuses()) if (this.reaches(who, n)) stats[stat] = new this.D(stats[stat] == null ? 1 : stats[stat]).times(by);
  }
  change(fn) { return this.g.withSave(fn); }

  // ---- adaptations: one at a million meat, then one for every thousandfold after that
  grow() {
    const st = this.st, reached = Math.max(0, Math.floor((log10(this.g.unit('meat').count()) - 3) / 3 + 1e-9));
    const got = reached - st.earned; if (!(got > 0)) return 0;
    st.earned = reached; st.drafts += got; return got;
  }
  draft() {
    const st = this.st; if (st.offer && st.offer.every(k => TRAITS[k])) return st.offer; if (st.drafts < 1) return null;
    const pool = Object.keys(TRAITS).filter(k => this.has(k) < TRAITS[k].max && (!TRAITS[k].need || this.owned(TRAITS[k].need))), offer = [];
    while (offer.length < 3 && pool.length) offer.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
    if (!offer.length) { st.drafts = 0; return null; }
    return (st.offer = offer);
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
    return st.worlds;
  }
  ascend(i, commands) {
    const g = this.g, w = this.worlds()[i];
    if (!g.unit('energy').count().greaterThanOrEqualTo(g.ascendCost())) throw new Error('We require more resources');
    const extra = g.unit('premutagen').count().times(w.bonus).floor();
    commands.ascend({ game: g });
    this.change(() => {
      if (!extra.isZero()) g.unit('mutagen')._addCount(extra);
      Object.assign(this.st, { world: w, worlds: null, traits: {}, offer: null, drafts: 1, earned: 0 });
    });
    return w;
  }

  // ---- finds: scouts bring something back every four hours and hold up to three, so a few
  // visits a day miss nothing. Each is worth an hour of whatever it turns out to be.
  scout() {
    const st = this.st, now = this.g.now.getTime(); if (!st.scouted) st.scouted = now - FIND_EVERY + 180e3; // the first comes after three minutes
    if (st.finds >= FIND_MAX || !this.owned('drone')) { st.scouted = Math.max(st.scouted, now - FIND_EVERY + 180e3); if (st.finds >= FIND_MAX) st.scouted = now; return 0; }
    const n = Math.min(FIND_MAX - st.finds, Math.floor((now - st.scouted) / FIND_EVERY)); if (n < 1) return 0;
    st.finds += n; st.scouted = st.finds >= FIND_MAX ? now : st.scouted + n * FIND_EVERY; return n;
  }
  openFind() {
    const st = this.st, g = this.g, D = this.D; if (st.finds < 1) return null;
    const kinds = ['meat', 'larva']; if (this.owned('swarmling')) kinds.push('territory'); if (this.owned('nexus')) kinds.push('energy');
    const kind = kinds[Math.floor(this.rand() * kinds.length)], hour = n => g.unit(n).velocity().times(3600); let got;
    this.change(() => {
      if (kind === 'meat') { got = D.max(200, hour('meat')); for (const n of CHAIN) if (this.owned(n)) { const v = hour(n); if (v.greaterThan(0)) g.unit(n)._addCount(v); } g.unit('meat')._addCount(got); }
      else if (kind === 'energy') { const e = g.unit('energy'), room = e.capValue() ? D.max(0, e.capValue().minus(e.count())) : new D(1e9); got = D.min(room, D.max(20, hour('energy'))); e._addCount(got); }
      else { got = D.max(kind === 'larva' ? 30 : 20, hour(kind)); g.unit(kind)._addCount(got); }
      st.finds -= 1;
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
  easyUpgrades() { return this.g.availableAutobuyUpgrades().filter(u => u.cost.length && !/empower$/.test(u.name) && !this.easyCount(u).lessThan(1)); }

  // ---- automatic hatching: every 8 seconds, with a fifth of what you can afford
  canInstinct(n) { return !!this.st.instinct[n] || this.g.unit(n).count().greaterThanOrEqualTo(100); }
  setInstinct(n, on) { this.change(() => { if (on) this.st.instinct[n] = true; else delete this.st.instinct[n]; }); }
  setAuto(on) { this.change(() => { this.st.auto = on; }); }
  act() {
    const g = this.g, st = this.st, done = [], tell = (c) => this.root.$emit('command', { quiet: true, elapsed: g.elapsedStartMillis(), ...c });
    for (const n in st.instinct) {
      const u = g.unit(n); if (!u || !u.isVisible() || !u.isBuyButtonVisible() || u.maxCostMet(0.2).lessThan(1)) continue;
      const b = u.buyMax(0.2); tell({ name: 'buyMaxUnit', unitname: n, num: b.num, twinnum: b.twinnum, percent: 0.2 }); done.push(n);
    }
    if (st.auto) for (const u of this.easyUpgrades()) {
      try { const num = u.buy(this.easyCount(u)); tell({ name: 'buyMaxUpgrade', upgradename: u.name, num }); done.push(u.name); } catch (e) { }
    }
    return done;
  }
  tick(dt) {
    this.clock += dt; if (this.clock < 8) return null; this.clock = 0;
    return this.st.auto || Object.keys(this.st.instinct).length ? this.act() : null;
  }
}
