// Builds: what kind of hive this is. One choice once there is a nest, and then five steps, each of which comes with a bigger
// creature, so there is never more to understand than the swarm has grown into. Each nature has a rule of its own, something it
// is worse at, a way of digging, an insect, and one white thing beside the egg that shows how it is doing. What is chosen early
// decides what is offered later, and every choice leaves a mark of its own on the nest (organs.js).
//
// What keeps them level: nothing any of them does can bring in more than MOST hours of growth in an hour, and no bonus goes past
// what is written here. test/rules.test.mjs holds them to it, and test/play.mjs plays them against each other.

const STAIRS = [2, 4, 6, 8, 10]; // the creature each step comes with, counted from the drone
const MOST = 2;
const ease_ = h => 1 - Math.exp(-h), share_ = v => Math.max(0, Math.min(1, v || 0));

// fx: always. likes: adaptations it is more often offered. heir: what stays with you for good once you have taken one of these three steps far.
// steps: { id, n, t } simply happens; { two } is a choice, either the same for everybody or one that depends on what was chosen before.
const o_ = (id, n, t) => ({ id, n, t });
const NATURES = {
  garden: {
    n: 'Garden', bug: 'gardener', heart: 'The garden', t: 'Keeps a fungus garden. The longer you leave it alone, the more it gives.', but: 'Soldiers take 40% less territory.', rule: 'The garden ripens over a day, and the food chain makes up to 50% more for it. You can harvest it at any time, for up to two hours of growth, and it starts again.',
    fx: [['army', 'prod', 0.6]], likes: ['blood', 'yolk', 'cathedral', 'thrift'], heir: { t: 'The food chain makes 10% more', fx: [['chain', 'prod', 1.1]] },
    steps: [
      { two: [o_('slow', 'Slow caps', 'They take twice as long to ripen, and do twice as much while they stand.'), o_('quick', 'Quick caps', 'They ripen more than twice as fast, on threads that run through the ground.')] },
      o_('bed', 'A second bed', 'For your larvae, which come up to 40% faster as it ripens.'),
      { two: [o_('compost', 'Compost', 'Every new creature and every nexus ripens it at once.'), o_('moss', 'Moss', 'Every spell you cast ripens it by an hour.')] },
      o_('bloom', 'Bloom', 'Once it is all but ripe it blooms, and does twice as much for as long as it stands.'),
      { two: { slow: [o_('old', 'Old growth', 'It is never harvested again. Instead it goes on ripening for weeks, until it does twice as much.'), o_('glow', 'Glow wood', 'It shines after dark. Between eight at night and six in the morning it does twice as much.')], quick: [o_('seeds', 'Seed bank', 'A harvest takes only half of it, and brings in a third more for what it takes.'), o_('spore', 'Spore cloud', 'Every harvest fills the air with spores. For four hours after it, larvae come twice as fast.')] } },
    ],
  },
  march: {
    n: 'March', bug: 'herald', heart: 'The horn', t: 'Sends its army out to raid, and lives off what comes back.', but: 'Larvae come 20% slower.', rule: 'A raid brings back more than half an hour of growth for every hour it is out. Your soldiers take no territory until they are home again.',
    fx: [['larva', 'prod', 0.8]], likes: ['drums', 'bones', 'debt', 'gods'], heir: { t: 'Soldiers take 20% more territory', fx: [['army', 'prod', 1.2]] },
    steps: [
      { two: [o_('pillage', 'Pillage', 'Raids bring back half as much again.'), o_('hold', 'Hold the line', 'While it is out, your army still takes territory at half speed.')] },
      o_('young', 'Young taken', 'A raid can bring back larvae instead: an hour of them for every hour it is out.'),
      { two: [o_('bones', 'Bone fence', 'Every raid leaves a bone on your border. Each makes the food chain 1% better, up to 50.'), o_('veterans', 'Veterans', 'Every raid scratches a mark in the ground, and makes your soldiers 3% better at taking territory, up to 50.')] },
      o_('long', 'The long march', 'Raids can last a whole day, and those bring back a quarter more.'),
      { two: { pillage: [o_('twice', 'Two columns', 'Every raid brings back both growth and larvae.'), o_('path', 'War path', 'Each raid sent within eight hours of the last brings back 10% more, up to half as much again.')], hold: [o_('fort', 'Fortress', 'Between raids, your soldiers take three times the territory.'), o_('tribute', 'Tribute', 'The beaten pay. For eight hours after every raid, the food chain makes 40% more.')] } },
    ],
  },
  brood: {
    n: 'Brood', bug: 'dam', heart: 'The cradle', t: 'Countless and small. Even the oldest of its kinds go on mattering.', but: 'Energy comes 30% slower.', rule: 'Every kind in the food chain makes 2% more for each tenfold there is of it. Twice a day the brood swells: for three hours, larvae come three times as fast.',
    fx: [['energy', 'prod', 0.7]], likes: ['brood', 'contagion', 'yolk', 'cathedral'], heir: { t: 'Larvae come 10% faster', fx: [['larva', 'prod', 1.1]] },
    steps: [
      { two: [o_('wide', 'Long swell', 'It lasts six hours, at twice the speed.'), o_('hard', 'Hard swell', 'It lasts an hour and a half, at six times the speed.')] },
      o_('pairs', 'Old mothers', 'All but your three newest creatures hatch in pairs.'),
      { two: [o_('elders', 'Elders', 'For your five oldest kinds, every tenfold counts double.'), o_('heirs', 'Young blood', 'Your three newest creatures make twice as much.')] },
      o_('milk', 'Milk', 'During a swell the food chain makes 50% more as well.'),
      { two: { wide: [o_('tide', 'Rising tide', 'Every swell is 5% stronger than the last, until they are twice as strong.'), o_('river', 'River of young', 'It never quite ends. Between swells, larvae still come 60% faster.')], hard: [o_('often', 'Three a day', 'The brood swells every eight hours.'), o_('burst', 'Burst', 'When a swell ends, the whole food chain grows by an hour at once.')] } },
    ],
  },
  choir: {
    n: 'Choir', bug: 'cantor', heart: 'The voice', t: 'Would rather hold its energy than spend it.', but: 'Spells cost half as much again.', rule: 'The more of your energy you hold, the better everybody works: the food chain makes up to 60% more when you can hold no more.',
    fx: [], likes: ['storm', 'choir', 'dream', 'blood'], heir: { t: 'Energy comes 15% faster', fx: [['energy', 'prod', 1.15]] },
    steps: [
      o_('first', 'First voice', 'A nexus of your own, long before you could have afforded one.'),
      { two: [o_('breath', 'Deep breath', 'You can hold twice as much energy.'), o_('voice', 'Full voice', 'Above half full, it counts double.')] },
      o_('two', 'Second song', 'You can keep up two songs at once. The second takes half as much energy as the first.'),
      { two: [o_('over', 'Overtones', 'Songs do half as much again.'), o_('calm', 'Practice', 'Spells cost what they used to.')] },
      { two: { breath: [o_('ring', 'Resonance', 'While you are over nine tenths full, larvae come twice as fast.'), o_('deep', 'Undertow', 'While you are over nine tenths full, the food chain makes half as much again.')], voice: [o_('bell', 'Bell', 'Every spell you cast goes on ringing. For four hours after it, the food chain makes 40% more.'), o_('mass', 'Standing wave', 'For every hour without a spell, the food chain makes 2% more, up to 60%.')] } },
    ],
  },
  forge: {
    n: 'Forge', bug: 'automaton', heart: 'The works', t: 'Turns itself into a machine, one part at a time.', but: 'Everything costs 40% more meat.', rule: 'It makes a part every three hours, and keeps it for as long as this hive lasts. You choose which kind: gears, for the food chain, coils, for energy, or pumps, for larvae. Each is worth 2%, up to sixty parts.',
    fx: [['chain', 'cost.meat', 1.4], ['army', 'cost.meat', 1.4]], likes: ['thrift', 'comb', 'monarch', 'storm'], heir: { t: 'Everything costs 10% less meat', fx: [['chain', 'cost.meat', 0.9], ['army', 'cost.meat', 0.9]] },
    steps: [
      { two: [o_('clock', 'Clockwork', 'Parts are made twice as fast, and are worth three quarters as much.'), o_('circuit', 'Circuitry', 'Parts power each other. While you have at least five of every kind, they are all worth half as much again.')] },
      o_('line', 'Second line', 'Every other part comes with a second one, of whichever kind you have fewest of.'),
      { two: [o_('spark', 'Spark', 'Every spell you cast brings the next part an hour closer.'), o_('heat', 'Night shift', 'Between eight at night and six in the morning, parts are made twice as fast.')] },
      o_('mites', 'Automata', 'Small machines of its own, that look after your larvae. They come 30% faster.'),
      { two: { clock: [o_('engine', 'The great engine', 'Everything it has made is built into one engine round the egg, and is worth half as much again. It makes no more parts.'), o_('orrery', 'Orrery', 'There is no end to it: up to two hundred parts, instead of sixty.')], circuit: [o_('grey', 'Grey swarm', 'Your five oldest kinds are rebuilt in metal, and make three times as much.'), o_('mind', 'Machine mind', 'It sings by itself. Songs take no energy.')] } },
    ],
  },
  signal: {
    n: 'Signal', bug: 'visitor', heart: 'The dish', t: 'Something far away is talking to it.', but: 'Larvae come 20% slower.', rule: 'Every eight hours a message comes in, and writes a circle in the ground. It can mean one of two things. You choose which, and it holds until the next one.',
    fx: [['larva', 'prod', 0.8]], likes: ['dream', 'monarch', 'storm', 'glass'], heir: { t: 'Your biggest creature makes 30% more', fx: [['top', 'prod', 1.3]] },
    steps: [
      { two: [o_('ear', 'Big ear', 'Messages come every five hours.'), o_('mouth', 'Answering', 'What the last three messages meant goes on as well, at a third of its strength.')] },
      o_('dish', 'The array', 'Every circle in the ground makes the food chain 1% better, up to 60.'),
      { two: [o_('third', 'Grammar', 'You choose from three things a message could mean.'), o_('night', 'Clear nights', 'A message that comes between eight at night and six in the morning means half as much again.')] },
      o_('visit', 'Visitors', 'Once a day something comes down to have a look at you, and leaves a find.'),
      { two: { ear: [o_('field', 'Deep field', 'A message means everything it could mean, at two thirds of its strength.'), o_('worm', 'Wormhole', 'A time skip goes half as far again, and every message brings an hour of growth back from later on.')], mouth: [o_('contact', 'First contact', 'Every circle counts double.'), o_('other', 'The other side', 'There is a hive like yours out there. Every six hours it sends you an hour of what you make.')] } },
    ],
  },
  wild: { n: 'Wild', bug: 'queen', t: 'Nothing in particular. Better at nothing, and worse at nothing.', rule: 'A hive like any other.', fx: [], likes: [], steps: [] },
};
const RAIDS = [4, 8, 16], PARTS_ = { gear: { n: 'Gears', fx: k => ['chain', 'prod', 1 + k] }, coil: { n: 'Coils', fx: k => ['energy', 'prod', 1 + k] }, pump: { n: 'Pumps', fx: k => ['larva', 'prod', 1 + k] } };
// what a message can mean, at full strength
const MEANS = {
  grow: { n: 'Grow', t: k => `The food chain makes ${Math.round(70 * k)}% more.`, fx: k => [['chain', 'prod', 1 + 0.7 * k]] }, many: { n: 'Many', t: k => `Larvae come ${Math.round(90 * k)}% faster.`, fx: k => [['larva', 'prod', 1 + 0.9 * k]] },
  wide: { n: 'Wide', t: k => `Soldiers take ${Math.round(200 * k)}% more territory.`, fx: k => [['army', 'prod', 1 + 2 * k]] }, bright: { n: 'Bright', t: k => `Energy comes ${Math.round(70 * k)}% faster.`, fx: k => [['energy', 'prod', 1 + 0.7 * k]] },
  one: { n: 'One', t: k => `Your biggest creature makes ${+(1 + 4 * k).toFixed(1)} times as much.`, fx: k => [['top', 'prod', 1 + 4 * k]] }, less: { n: 'Less', t: k => `Everything costs ${Math.round(40 * Math.min(1.5, k))}% less meat.`, fx: k => [['chain', 'cost.meat', 1 - 0.4 * Math.min(1.5, k)], ['army', 'cost.meat', 1 - 0.4 * Math.min(1.5, k)]] },
  first: { n: 'First', t: k => `Drones and queens make ${+(1 + 2 * k).toFixed(1)} times as much.`, fx: k => [['drone', 'prod', 1 + 2 * k], ['queen', 'prod', 1 + 2 * k]] },
};
const nightly = t => { const h = new Date(t).getHours(); return h >= 20 || h < 6; };

Object.assign(Rules.prototype, {
  // three it could become, and a second three if none of those will do. What comes first is what playing it has brought out; what has never been tried comes before what has.
  couldBe() {
    const st = this.st; if (st.kinds && st.kinds.world === st.trips && st.kinds.l.every(k => NATURES[k])) return st.kinds.l; const m = this.P.s.mood || {}, lean = { garden: 'patient', choir: 'patient', march: 'warlike', rot: 'warlike', brood: 'hungry', forge: 'hungry', signal: 'curious', rite: 'curious', dream: 'patient' }, top = Object.keys(m).sort((a, b) => m[b] - m[a])[0], tried = { ...st.heirs, ...Object.fromEntries((st.been || []).map(k => [k, 1])) };
    const l = Object.keys(NATURES).filter(k => k !== 'wild').map(k => [k, this.rand() + (lean[k] === top && m[top] > 0 ? 0.6 : 0) + (tried[k] ? -0.8 : 0)]).sort((a, b) => b[1] - a[1]).map(q => q[0]); st.kinds = { world: st.trips, l, more: false }; this.hold(); return l;
  },
  offered() { const l = this.couldBe(); return [...(this.st.kinds.more ? l.slice(3, 6) : l.slice(0, 3)), 'wild']; },
  lookFurther() { this.couldBe(); if (this.st.kinds.more) return false; this.change(() => { this.st.kinds = { ...this.st.kinds, more: true }; }); return true; },
  isA(k) { const q = this.st.nature; return !!q && q.k === k; },
  mine(id) { const q = this.st.nature; return !!q && !!q.got[id]; },
  canSettle() { return !this.st.nature && this.owned('nest'); },
  // k: what kind. born: chosen on the way to a new world, so the ground can be dug for it from the start
  settleAs(k, born) { if (!NATURES[k] || this.st.nature) return false; const now = this.P.now(); this.st.nature = { k, at: now, t: now, got: {}, step: 0, born: !!born, raid: null, raids: 0, row: 0, swells: 0, ...(k === 'forge' ? { parts: { gear: 2, coil: 0, pump: 0 }, make: 'gear', done: 0, next: 0 } : k === 'signal' ? { due: now, count: 0, now: null, past: [] } : {}) }; this.st.been = [...new Set([...(this.st.been || []), k])]; this.P.note(`The hive has settled: ${NATURES[k].n}.`); this.natureLive(); return true; },
  // ---- the five steps
  // how many it has come to, whether or not they have been taken
  reached() { const q = this.nature; if (!q) return 0; const top = CHAIN.indexOf(this.top()); return (q.best = Math.max(q.best || 0, top)) < STAIRS[0] ? 0 : STAIRS.filter(t => q.best >= t).length; },
  // a choice that is waiting, if there is one
  fork() { const q = this.nature, s = q && NATURES[q.k].steps[q.step]; return s && s.two && this.reached() > q.step ? this.ways(s, q) : null; },
  ways(s, q = this.nature) { return Array.isArray(s.two) ? s.two : s.two[Object.keys(s.two).find(k => q.got[k])] || Object.values(s.two)[0]; }, // what it is offered depends on what it has become
  branch(id) { const l = this.fork(); if (!l || !l.some(o => o.id === id)) return false; this.change(() => { const q = this.nature; q.got = { ...q.got, [id]: 1 }; q.step++; this.opened_(id); }); this.natureLive(); return true; },
  opened_(id) { const g = this.g; if (id === 'first') { if (!this.owned('nexus')) { g.unit('nexus')._addCount(1); g.upgrade('nexus1')._addCount(1); } g.unit('energy')._addCount(2000); } if (id === 'tide') this.nature.tide0 = this.nature.swells; if (id === 'old') this.nature.old = this.P.now(); if (id === 'mass') this.nature.cast = this.P.now(); },
  // whatever comes by itself: steps without a choice, raids coming home, swells going by
  natureLive() {
    const q = this.nature; if (!q || !NATURES[q.k]) return; const now = this.P.now(), l = NATURES[q.k].steps; this.reached();
    while (l[q.step] && !l[q.step].two && this.reached() > q.step) { const s = l[q.step]; this.change(() => { q.got = { ...q.got, [s.id]: 1 }; q.step++; this.opened_(s.id); }); this.P.tell(NATURES[q.k].n, s.n, s.t); }
    if (q.k === 'garden') { const tier = (q.best || 0) + 100 * (+this.g.unit('nexus').count() || 0); if (q.had !== undefined && tier > q.had && q.got.compost) q.t = Math.min(q.t, now - 3.2 * this.slow_() * HOUR); q.had = tier; }
    if (q.raid && now >= q.raid.to) this.home_(q, now); if (q.k === 'forge') this.work_(q, now); if (q.k === 'signal') this.hear_(q, now);
    if (q.k === 'brood') { const n = Math.floor((now - q.at) / this.every_() / HOUR); if (n > q.swells) q.swells = n; if (q.got.burst) { const e = Math.floor(((now - q.at) / HOUR - this.swell().long) / this.every_()) + 1; if (q.burst === undefined) q.burst = e; if (e > q.burst) { const k = Math.min(3, e - q.burst); q.burst = e; this.change(() => this.growth(k)); } } }
  },

  // ---- the garden
  slow_() { return this.mine('slow') ? 16 : this.mine('quick') ? 3.5 : 8; },
  ripe_() { const q = this.nature; return q && q.k === 'garden' ? ease_(Math.max(0, this.P.now() - q.t) / HOUR / this.slow_()) : 0; },
  blooms() { return this.mine('bloom') && this.ripe_() >= 0.9; },
  standing() { const q = this.nature, old = this.mine('old') ? 1 + ease_(Math.max(0, this.P.now() - (q.old || q.t)) / HOUR / 168) : 1; return this.ripe_() * (this.mine('slow') ? 2 : 1) * (this.blooms() ? 2 : 1) * (this.mine('glow') && nightly(this.P.now()) ? 2 : 1) * old; },
  harvestWorth() { return 2 * this.ripe_() * (this.mine('seeds') ? 0.5 * 4 / 3 : 1); },
  canHarvest() { return this.isA('garden') && !this.mine('old') && this.ripe_() >= 0.25; },
  harvest() { if (!this.canHarvest()) return null; const q = this.nature, h = this.harvestWorth(), now = this.P.now(), left = this.mine('seeds') ? this.ripe_() / 2 : 0; let got; this.change(() => { got = this.growth(h); q.cut = now; q.cuts = (q.cuts || 0) + 1; q.t = now + Math.log(1 - left) * this.slow_() * HOUR; }); return { h, got }; },
  // this many hours of what the food chain is making right now, all at once
  growth(h) { const g = this.g, D = this.D, by = CHAIN.filter(n => this.owned(n)).map(n => [n, g.unit(n).velocity()]), meat = D.max(200, g.unit('meat').velocity().times(3600 * h)); for (const [n, v] of by) if (v.greaterThan(0)) g.unit(n)._addCount(v.times(3600 * h)); g.unit('meat')._addCount(meat); return meat; },

  // ---- raids
  canRaid() { const q = this.nature; return !!q && q.k === 'march' && !q.raid && ARMY.some(n => this.owned(n)); },
  raidHours() { return this.mine('long') ? [...RAIDS, 24] : RAIDS; },
  raid(h, what) { if (!this.canRaid() || !this.raidHours().includes(h) || (what === 'larva' && !this.mine('young'))) return false; const q = this.nature, now = this.P.now(); this.change(() => { q.row = this.mine('path') && q.back && now - q.back < 8 * HOUR ? Math.min(5, (q.row || 0) + 1) : 0; q.raid = { h, what: what === 'larva' ? 'larva' : 'meat', from: now, to: now + h * HOUR }; }); return true; },
  // hours of growth, or of larvae, for the raid that is out
  loot(r) { const k = (this.mine('pillage') ? 1.5 : 1) * (r.h >= 24 ? 1.25 : 1) * (1 + 0.1 * ((this.nature || {}).row || 0)) * r.h; return { meat: r.what === 'meat' || this.mine('twice') ? 0.6 * k : 0, larva: r.what === 'larva' || this.mine('twice') ? k : 0 }; },
  home_(q, now) { const r = q.raid, l = this.loot(r); let got = null, young = null; this.change(() => { q.raid = null; q.back = Math.min(now, r.to); q.raids++; if (l.meat) got = this.growth(l.meat); if (l.larva) { const u = this.g.unit('larva'); young = this.D.max(30, u.velocity().times(3600 * l.larva)); u._addCount(young); } }); q.last = { meat: got && got.toString(), larva: young && young.toString() }; this.P.tell('March', 'Your army is back', `It was out for ${r.h} hours and brings ${[got && 'meat and growth for the whole food chain', young && 'larvae'].filter(Boolean).join(', and ')}.`); },

  // ---- swells
  every_() { return this.mine('often') ? 8 : 12; },
  swell() { const q = this.nature; if (!q || q.k !== 'brood') return null; const every = this.every_(), at = (((this.P.now() - q.at) / HOUR) % every + every) % every, long = this.mine('wide') ? 6 : this.mine('hard') ? 1.5 : 3, by = (this.mine('wide') ? 2 : this.mine('hard') ? 6 : 3) * (this.mine('tide') ? Math.min(2, 1 + 0.05 * Math.max(0, q.swells - (q.tide0 || 0))) : 1); return { on: at < long, left: at < long ? long - at : every - at, part: at < long ? at / long : (at - long) / (every - long), by, long }; },

  // ---- the choir
  // how full of energy it is. Looked at now and then, and kept: what it does to the food chain would otherwise depend on itself.
  hearten() { const e = this.g.unit('energy'), c = this.owned('nexus') && this.isA('choir') ? e.capValue() : null; this.filled = c ? share_(+e.count().dividedBy(c)) : 0; },
  voice() { const f = this.filled || 0; return 0.6 * f + (this.mine('voice') ? 0.6 * Math.max(0, f - 0.5) : 0); },
  castAt(n, num) { const q = this.nature; if (!q) return; q.cast = this.P.now(); if (q.got.moss) q.t -= num * HOUR; if (q.got.spark) q.done += num / this.takes_(); },
  dear() { return this.isA('choir') && !this.mine('calm') ? 1.5 : 1; },

  // ---- the works
  takes_() { return this.mine('clock') ? 1.5 : 3; }, // hours for a part
  most_() { return this.mine('orrery') ? 200 : 60; },
  made() { const p = (this.nature || {}).parts || {}; return Object.values(p).reduce((a, n) => a + n, 0); },
  // done: how many parts' worth of work has been put in and not been used yet
  work_(q, now) { const was = q.t; q.t = now; if (q.got.engine || this.made() >= this.most_()) { q.done = Math.min(q.done, 0.999); return; } const h = Math.min(90 * 24, Math.max(0, now - was) / HOUR); let k = h / this.takes_(); if (q.got.heat) { const n = Math.max(1, Math.min(48, Math.ceil(h))); let dark = 0; for (let i = 0; i < n; i++) if (nightly(was + (i + 0.5) / n * (now - was))) dark++; k *= 1 + dark / n; } q.done += k; if (q.done < 1) return; this.change(() => { while (q.done >= 1 && this.made() < this.most_()) { q.done--; q.parts[q.make]++; q.next = (q.next || 0) + 1; if (q.got.line && q.next % 2 === 0 && this.made() < this.most_()) q.parts[Object.keys(q.parts).sort((a, b) => q.parts[a] - q.parts[b])[0]]++; } q.parts = { ...q.parts }; }); },
  make_(k) { const q = this.nature; if (!q || q.k !== 'forge' || !PARTS_[k]) return; this.change(() => { q.make = k; }); },
  worthOf(k) { const q = this.nature, each = 0.02 * (q.got.clock ? 0.75 : 1) * (q.got.circuit && Object.values(q.parts).every(n => n >= 5) ? 1.5 : 1) * (q.got.engine ? 1.5 : 1); return q.parts[k] * each; },

  // ---- messages
  hears_() { return this.mine('ear') ? 5 : 8; },
  hear_(q, now) {
    const every = this.hears_() * HOUR; if (now >= q.due) { const n = Math.min(40, 1 + Math.floor((now - q.due) / every)), at = q.due + (n - 1) * every; this.change(() => { if (q.now) { q.past = [[q.now.is, q.now.k], ...q.past].slice(0, 3); } q.count += n; const pool = Object.keys(MEANS).filter(k => (k !== 'bright' || this.owned('nexus')) && (k !== 'wide' || this.owned('swarmling')) && !(q.now && q.now.is === k)), l = []; while (l.length < (q.got.third ? 3 : 2)) l.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]); q.now = { l, is: l[0], k: q.got.night && nightly(at) ? 1.5 : 1, at, read: false }; q.due = at + every; if (q.got.worm) this.growth(Math.min(n, 8)); }); }
    if (q.got.visit) { if (!q.came) q.came = now; if (now - q.came > 24 * HOUR) { q.came = now; this.change(() => { this.st.finds = Math.min(this.findMax() + 1, this.st.finds + 1); }); this.P.note('Something came down, looked at everything, and left a find.'); } }
    if (q.got.other) { if (!q.sent) q.sent = now; const n = Math.min(8, Math.floor((now - q.sent) / 6 / HOUR)); if (n > 0) { q.sent = now - ((now - q.sent) % (6 * HOUR)); this.change(() => this.growth(n)); } }
  },
  read_(k) { const q = this.nature; if (!q || !q.now || !q.now.l.includes(k)) return; this.change(() => { q.now = { ...q.now, is: k, read: true }; }); },
  meaning() { const q = this.nature, out = []; if (!q || !q.now) return out; for (const k of q.got.field ? q.now.l : [q.now.is]) out.push([k, q.now.k * (q.got.field ? 2 / 3 : 1)]); if (q.got.mouth) for (const [k, v] of q.past) out.push([k, v / 3]); return out; },

  // ---- what it does to the numbers
  natureFx() { const k = this.g.cache && this.g.cache.stats; if (k && this._fxAt === k) return this._fx; this._fxAt = k; return (this._fx = this.natureFx_()); }, // the same until something is counted anew
  natureFx_() {
    const q = this.nature, N = q && NATURES[q.k], out = []; if (!N) return out; out.push(...N.fx);
    if (q.k === 'garden') { const s = this.standing(); out.push(['chain', 'prod', 1 + 0.5 * s]); if (q.got.bed) out.push(['larva', 'prod', 1 + 0.4 * this.ripe_()]); if (q.got.spore && q.cut && this.P.now() - q.cut < 4 * HOUR) out.push(['larva', 'prod', 2]); }
    if (q.k === 'march') { if (q.raid) out.push(['army', 'prod', q.got.hold ? 0.5 : 0]); else if (q.got.fort) out.push(['army', 'prod', 3]); if (q.got.tribute && q.back && this.P.now() - q.back < 8 * HOUR) out.push(['chain', 'prod', 1.4]); if (q.got.bones) out.push(['chain', 'prod', 1 + 0.01 * Math.min(50, q.raids)]); if (q.got.veterans) out.push(['army', 'prod', 1 + 0.03 * Math.min(50, q.raids)]); }
    if (q.k === 'brood') { const s = this.swell(), mine = CHAIN.filter(n => this.owned(n)); mine.forEach((n, i) => { const l = Math.min(75, Math.max(0, log10(this.g.unit(n).rawCount()))); out.push([n, 'prod', 1 + 0.02 * l * (q.got.elders && i < 5 ? 2 : 1)]); if (q.got.pairs && i < mine.length - 3) out.push([n, 'twin', 2]); if (q.got.heirs && i >= mine.length - 3) out.push([n, 'prod', 2]); }); if (s.on) { out.push(['larva', 'prod', s.by]); if (q.got.milk) out.push(['chain', 'prod', 1.5]); } else if (q.got.river) out.push(['larva', 'prod', 1.6]); }
    if (q.k === 'choir') { out.push(['chain', 'prod', 1 + this.voice()]); if (q.got.breath) out.push(['energycap', 'capMult', 2]); if ((this.filled || 0) > 0.9) { if (q.got.ring) out.push(['larva', 'prod', 2]); if (q.got.deep) out.push(['chain', 'prod', 1.5]); } const h = (this.P.now() - (q.cast || q.at)) / HOUR; if (q.got.bell && q.cast && h < 4) out.push(['chain', 'prod', 1.4]); if (q.got.mass) out.push(['chain', 'prod', 1 + Math.min(0.6, 0.02 * Math.max(0, h))]); }
    if (q.k === 'forge') { for (const k in PARTS_) if (q.parts[k]) out.push(PARTS_[k].fx(this.worthOf(k))); if (q.got.mites) out.push(['larva', 'prod', 1.3]); if (q.got.grey) for (const n of CHAIN.slice(0, 5)) out.push([n, 'prod', 3]); }
    if (q.k === 'signal') { for (const [k, v] of this.meaning()) if (MEANS[k]) out.push(...MEANS[k].fx(v)); if (q.got.dish) out.push(['chain', 'prod', 1 + 0.01 * Math.min(60, q.count) * (q.got.contact ? 2 : 1)]); }
    return out;
  },
  heirFx() { const l = this.st.heirs || {}; return Object.keys(l).filter(k => NATURES[k] && NATURES[k].heir).flatMap(k => NATURES[k].heir.fx); },
  // what the picture needs to know. Rounded, so the ground is only painted again when there is something to see.
  natureLook() {
    const q = this.nature; if (!q || q.k === 'wild' || !NATURES[q.k]) return null; const o = { k: q.k, got: q.got, born: q.born ? q.k : null, m: 0, on: false, n: Math.min(60, q.raids || 0), row: q.row || 0, out: !!q.raid, tide: 0, old: 0 }, ten = v => Math.round(v * 10) / 10;
    if (q.k === 'garden') { o.m = ten(this.ripe_()); o.on = this.blooms(); if (q.got.old) o.old = Math.round(ease_(Math.max(0, this.P.now() - (q.old || q.t)) / HOUR / 168) * 20) / 20; } if (q.k === 'brood') { const s = this.swell(); o.on = s.on; o.m = s.on ? 1 : Math.round(s.part * 5) / 5; o.tide = q.got.tide ? Math.min(20, q.swells - (q.tide0 || 0)) : 0; } if (q.k === 'choir') { o.m = ten(this.filled || 0); o.on = !!q.got.bell && !!q.cast && this.P.now() - q.cast < 4 * HOUR; } if (q.k === 'forge') { o.parts = { ...q.parts }; o.n = this.made(); } if (q.k === 'signal') { o.n = Math.min(60, q.count); o.seed = Math.floor(q.at / 1e3) % 9973; } if (q.got.glow) o.night = nightly(this.P.now()); if (q.got.spore) o.fog = !!q.cut && this.P.now() - q.cut < 4 * HOUR; return o;
  },
  // once a world is left: what has come far enough stays
  bequeath() { const q = this.nature; if (q && NATURES[q.k] && NATURES[q.k].heir && q.step >= 3) this.st.heirs = { ...this.st.heirs, [q.k]: 1 }; },
  // the engine only looks at its bonuses again after a purchase, and these change by the hour
  natureTurn() { const q = this.nature; if (!q || q.k === 'wild') return; this.hearten(); this.g.reify(); this.g.cache.onUpdate(); },
  // the moments between two times at which something changes at once
  natureMarks(from, to) { const q = this.nature, out = []; if (!q) return out; if (q.raid && q.raid.to > from && q.raid.to < to) out.push(q.raid.to); if (q.k === 'brood') { const every = this.every_() * HOUR, s = this.swell(), long = s.long * HOUR; for (let t = q.at + Math.floor((from - q.at) / every) * every, i = 0; t < to && i < 400; t += every, i++) for (const u of [t, t + long]) if (u > from && u < to) out.push(u); }
    for (const t of [q.cut && q.cut + 4 * HOUR, q.back && q.back + 8 * HOUR, q.cast && q.cast + 4 * HOUR]) if (t > from && t < to) out.push(t); if (q.k === 'signal') for (let t = q.due, i = 0; t < to && i < 200; t += this.hears_() * HOUR, i++) if (t > from) out.push(t); return out; },
  // hours of growth an hour that this can come to at most, from what it gives all at once
  burst() { const q = this.nature; if (!q) return 0; if (q.k === 'brood') return q.got.burst ? 1 / this.every_() : 0; if (q.k === 'signal') return q.got.other ? 1 / 6 : q.got.worm ? 1 / this.hears_() : 0; if (q.k === 'march') return Math.max(...this.raidHours().map(h => this.loot({ h, what: 'meat' }).meat / h)); if (q.k !== 'garden' || this.mine('old')) return 0; const s = this.slow_(); return this.mine('seeds') ? 0.25 / 2 * 2 * 4 / 3 / (s * Math.log(0.875 / 0.75)) : 0.5 / (s * -Math.log(0.75)); },
});
