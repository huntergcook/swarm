// The parts that open one at a time as a swarm grows. Each stands alone and can be switched off.
// Rules only: what they look like is in scenery.js, and the sheets are in app.js.
// Everything runs on elapsed time, so an hour with the page closed counts the same as an hour with it open.

const HOUR = 3600e3, DAY = 24 * HOUR, GAP = 5 * HOUR; // never two new parts within five hours

// The order they open in. quiet: opens without a word. when: what the swarm needs first.
// The swarm turns solid over some months (see light.js). Each look needs so many days, of which time away counts one a visit at most,
// and something the colony has done once, in any world. Between looks it creeps, never faster than one in a day and a half.
const SOLID_AT = [0, 1.5, 5, 12, 24, 40, 60, 90], SOLID_FOR = [r => r.owned('greaterqueen'), r => r.owned('hivequeen'), r => r.st.trips > 0 || CHAIN.concat(ARMY).some(n => r.owned(n) && r.level(n) >= 30), r => r.st.trips >= 1, r => r.owned('prophet'), r => ['hatchery', 'bat', 'clone', 'swarmwarp', 'rush', 'each', 'freq', 'nexus', 'army', 'meat'].some(k => +(r.g.upgrade('mutate' + k) || { count: () => 0 }).count() > 0), r => r.st.trips >= 5];
const PARTS = {
  // things that simply are there
  diary: { n: 'Diary', t: 'A few lines about what happened while you were gone.', quiet: 1, when: () => true },
  goal: { n: 'Goals', t: 'Pick something to save for. Automatic hatching leaves what it needs alone, and it is hatched when it is ready.', quiet: 1, when: () => true },
  solid: { n: 'Light', t: 'Over some months your insects turn from flat paper into something solid. Switch it off and they stay flat.', quiet: 1, when: () => true },
  auto: { n: 'Smarter automation', t: 'Say how much automatic hatching may spend, and how many larvae to keep.', quiet: 1, when: () => true },
  snaps: { n: 'Daily snapshots', t: 'One picture of your swarm a day, played back in a minute.', quiet: 1, when: () => true },
  tree: { n: 'Family tree', t: 'A portrait of every colony you leave.', quiet: 1, when: () => true },
  night: { n: 'Day and night', t: 'The ground darkens with your clock, and Lanterns light it.', quiet: 1, when: () => true },
  close: { n: 'Life up close', t: 'Zoom in to see nurses carrying larvae and drones bringing meat home.', quiet: 1, when: () => true },
  ground: { n: 'Different ground', t: 'Each world has its own.', quiet: 1, when: () => true },
  rings: { n: 'Growth rings', t: 'One around the nest for every day you look in.', quiet: 1, when: () => true },
  follow: { n: 'Follow one insect', t: 'The view goes along with it.', quiet: 1, when: () => true },
  still: { n: 'Just watch', t: 'Hides every number and button.', quiet: 1, when: () => true },
  sound: { n: 'Sound', t: 'A low hum that deepens as you grow. Off until you turn it on.', quiet: 1, when: () => true },
  side: { n: 'Side view', t: 'A cut through the ground, with the tunnels below.', quiet: 1, when: r => r.owned('queen') },
  // things worth saying
  buried: { n: 'Buried things', t: 'Your border has reached something old. Hold a finger on it to see what it is.', when: r => r.land() >= 2 },
  matriarch: { n: 'The Matriarch', t: 'One of your queens has outlived the others. She will stay with you in every world.', when: r => r.level('queen') >= 4 },
  orders: { n: 'Orders', t: 'You can now tell the swarm what to put first. Look under Swarm in the Hive.', when: r => r.owned('nest') },
  season: { n: 'Seasons', t: 'The weather turns once a week, and suits some strains better than others.', when: r => Object.keys(r.st.strains).length >= 2 },
  chamber: { n: 'A special chamber', t: 'There is room to dig one. Adapt lets you choose what for.', when: r => r.level('nest') >= 4 },
  rival: { n: 'A rival colony', t: 'Another swarm has settled past your border. Your soldiers will deal with it in time.', when: r => r.owned('stinger') && r.land() >= 3.7 },
  trek: { n: 'Expeditions', t: 'Soldiers can now go further than the border. Send some from Swarm in the Hive.', when: r => r.owned('spider') },
  guest: { n: 'A guest', t: 'Something would like to move in. Adapt lets you decide.', when: r => r.owned('greaterqueen') },
  relic: { n: 'Relics', t: 'Expeditions, rivals and giants can leave something behind. You have room for three.', when: r => r.p.trips > 0 || r.p.beaten > 0 },
  temper: { n: 'Temperament', t: 'Your swarm is growing a character of its own, and you gave it that.', when: r => r.st.days >= 3 },
  hybrid: { n: 'Crossbreeds', t: 'Two strains in one creature have become something new.', when: r => Object.values(r.st.strains).some(l => l.length > 1) },
  giant: { n: 'A giant', t: 'Something enormous is crossing your land. Tap it to decide what to do.', when: r => r.owned('hive') },
  hidden: { n: 'Rare insects', t: 'Some only turn up in certain company.', when: r => r.kinds() >= 9 },
  pale: { n: 'The pale one', t: 'One of them hatched white. It is in there somewhere, if you look closely.', when: r => r.many('drone', 1e6) },
  blight: { n: 'Blight', t: 'One of your creatures is unwell. Nurses help.', when: r => r.kinds() >= 11 },
  form: { n: 'Patterns', t: 'Sometimes the crowd makes a shape. Nobody asks it to.', when: r => r.kinds() >= 8 },
  molt: { n: 'Molting', t: 'A creature can shed its strain and hope for a rarer one. The button is on its page.', when: r => Object.keys(r.st.strains).length >= 6 },
  sleeper: { n: 'Something under the egg', t: 'You have dug deep enough to see part of it.', when: r => r.far() > 60 },
  whisper: { n: 'Whispers', t: 'There are lines in the diary you do not remember.', when: r => r.far() > 120 && r.st.days >= 4 },
  map: { n: 'Worlds you left', t: 'They still think of you, and send something every day.', when: r => r.st.trips >= 1 },
  dare: { n: 'Harder worlds', t: 'When you leave, there is now a fourth world to choose. It plays by its own rules.', when: r => r.st.trips >= 1 },
  end: { n: 'The last egg', t: 'It has been under you the whole time.', when: r => r.p.shown >= 1 },
};

// the four things a strain, a rival or a mood can be good for
const DOMAIN = { worker: ['chain', 'prod'], breeder: ['larva', 'prod'], nurse: ['larva', 'prod'], scout: ['find'], guard: ['army', 'prod'], butcher: ['chain', 'prod'], lantern: ['energy', 'prod'], glass: ['chain', 'prod'], hollow: ['chain', 'prod'], crowned: ['chain', 'prod'] };

const SEASONS = [
  { n: 'Bloom', t: 'Breeders and Nurses do twice as well.', good: ['breeder', 'nurse'] },
  { n: 'Dry weeks', t: 'Workers do twice as well.', good: ['worker'] },
  { n: 'Rain', t: 'Scouts and Lanterns do twice as well.', good: ['scout', 'lantern'] },
  { n: 'Cold', t: 'Guards and Butchers do twice as well.', good: ['guard', 'butcher'] },
];
const ORDERS = {
  none: { n: 'As they like', t: 'Nothing in particular comes first.', fx: [] },
  gather: { n: 'Gather', t: 'The food chain makes 25% more. Soldiers take 20% less territory.', fx: [['chain', 'prod', 1.25], ['army', 'prod', 0.8]] },
  guard: { n: 'Guard', t: 'Soldiers take 40% more territory. The food chain makes 10% less.', fx: [['army', 'prod', 1.4], ['chain', 'prod', 0.9]] },
  grow: { n: 'Grow', t: 'Larvae come 25% faster. The food chain makes 10% less.', fx: [['larva', 'prod', 1.25], ['chain', 'prod', 0.9]] },
  explore: { n: 'Explore', t: 'Finds are worth half as much again. Larvae come 10% slower.', fx: [['larva', 'prod', 0.9]], find: 0.5 },
};
const TEMPERS = {
  hungry: { n: 'Hungry', t: 'the food chain makes more', is: ['chain', 'prod'] }, warlike: { n: 'Warlike', t: 'soldiers take more territory', is: ['army', 'prod'] },
  patient: { n: 'Patient', t: 'larvae come faster', is: ['larva', 'prod'] }, curious: { n: 'Curious', t: 'finds are worth more', is: ['find'] },
};
// beside: what the creature next to it gets
const CHAMBERS = {
  garden: { n: 'Fungus garden', t: 'The food chain makes 10% more, and the creature beside it 50% more.', fx: [['chain', 'prod', 1.1]], beside: ['prod', 1.5] },
  nursery: { n: 'Nursery hall', t: 'Larvae come 15% faster, and twice as many of the creature beside it hatch.', fx: [['larva', 'prod', 1.15]], beside: ['twin', 2] },
  armory: { n: 'Armory', t: 'Soldiers take 30% more territory, and the creature beside it costs a quarter less meat.', fx: [['army', 'prod', 1.3]], beside: ['cost.meat', 0.75] },
  larder: { n: 'Cold larder', t: 'Finds are worth 40% more, and the creature beside it makes 20% more.', fx: [], find: 0.4, beside: ['prod', 1.2] },
};
const GUESTS = {
  beetle: { n: 'Dung beetles', bug: 'roach', t: 'Drones gather 40% more. Everything costs 8% more meat.', fx: () => [['drone', 'prod', 1.4], ['chain', 'cost.meat', 1.08], ['army', 'cost.meat', 1.08]] },
  moths: { n: 'Moths', bug: 'moth', t: 'Energy comes 70% faster at night, and 20% slower by day.', fx: (p, h) => [['energy', 'prod', h >= 20 || h < 6 ? 1.7 : 0.8]] },
  cuckoo: { n: 'Cuckoo wasps', bug: 'wasp', t: 'A tenth of your larvae are theirs. Your biggest creature makes twice as much.', fx: () => [['larva', 'prod', 0.9], ['top', 'prod', 2]] },
  mites: { n: 'Mites', bug: 'spider', t: 'Finds are worth 70% more. Larvae come 10% slower.', find: 0.7, fx: () => [['larva', 'prod', 0.9]] },
  mold: { n: 'Slime mold', bug: 'pantheon', t: 'The food chain makes 2% more for every day it stays, up to 40%.', fx: (p, h, days) => [['chain', 'prod', 1 + Math.min(0.4, 0.02 * days)]] },
  fire: { n: 'Firebugs', bug: 'nightbug', t: 'Soldiers take 50% more territory. Energy comes 15% slower.', fx: () => [['army', 'prod', 1.5], ['energy', 'prod', 0.85]] },
};
const RELICS = {
  jaw: { n: 'Old jaw', t: 'Soldiers take 30% more territory.', fx: [['army', 'prod', 1.3]] }, seed: { n: 'Black seed', t: 'Larvae come 15% faster.', fx: [['larva', 'prod', 1.15]] },
  comb: { n: 'Stone comb', t: 'The food chain makes 25% more.', fx: [['chain', 'prod', 1.25]] }, amber: { n: 'Amber', t: 'Energy comes 25% faster.', fx: [['energy', 'prod', 1.25]] },
  spiral: { n: 'Spiral shell', t: 'Finds are worth half as much again.', find: 0.5 }, tooth: { n: 'Milk tooth', t: 'Drones gather twice as much.', fx: [['drone', 'prod', 2]] },
  thread: { n: 'Long thread', t: 'Expeditions bring back half as much again.', trek: 0.5 }, mirror: { n: 'Beetle mirror', t: 'Your biggest creature makes 60% more.', fx: [['top', 'prod', 1.6]] },
  ash: { n: 'Warm ash', t: 'Everything costs 12% less meat.', fx: [['chain', 'cost.meat', 0.88], ['army', 'cost.meat', 0.88]] }, bell: { n: 'Seed bell', t: 'Rivals give way a third faster.', push: 0.33 },
  lens: { n: 'Dew lens', t: 'You can hold 30% more energy.', fx: [['energycap', 'capMult', 1.3]] }, husk: { n: 'Paper husk', t: 'Queens and nests make twice as much.', fx: [['queen', 'prod', 2], ['nest', 'prod', 2]] },
};
// "an old jaw", "amber"
const aRelic = k => { const n = RELICS[k].n.toLowerCase(); return (k === 'amber' || k === 'ash' ? '' : /^[aeiou]/.test(n) ? 'an ' : 'a ') + n; };
const BURIED = [
  { n: 'A spiral', t: 'Pressed flat by something heavy.', at: 2 }, { n: 'Ribs', t: 'Too many of them, and all on one side.', at: 4 }, { n: 'A seed', t: 'As big as a nest. It never opened.', at: 6.5 },
  { n: 'An old ring', t: 'Someone dug here before you.', at: 9.5 }, { n: 'A comb', t: 'The cells are the wrong size for anything you know.', at: 13 }, { n: 'An empty egg', t: 'It was opened from the outside.', at: 17 },
  { n: 'A long bone', t: 'It carries on past your border.', at: 22 }, { n: 'A star', t: 'It fell, or it was put here.', at: 28 }, { n: 'A door', t: 'There is nothing behind it but more ground.', at: 35 },
];
const STRAYS = {
  mantis: { n: 'Mantis', t: 'It came for the guards and stayed for the butchers.', is: r => { const c = r.lines(); return c.guard >= 2 && c.butcher >= 1; } },
  dragonfly: { n: 'Dragonfly', t: 'It follows the lanterns.', is: r => r.lines().lantern >= 3 },
  snail: { n: 'Snail', t: 'It likes a place where nobody hurries.', is: r => r.p.mood.patient > 60 },
  stick: { n: 'Stick insect', t: 'It was here for days before anyone noticed.', is: r => r.st.opened >= 12 && r.lines().scout >= 1 },
  scarab: { n: 'Scarab', t: 'It rolled in from somewhere with a great deal of meat.', is: r => r.p.hunted >= 1 && r.level('drone') >= 30 },
  weevil: { n: 'Weevil', t: 'Two nurses and a breeder were enough to make it feel at home.', is: r => { const c = r.lines(); return c.nurse >= 2 && c.breeder >= 1; } },
};
const RARE = {
  glass: { n: 'Glass', t: 'Each one makes four times as much. Half as many hatch.', fx: [['self', 'prod', 4], ['self', 'twin', 0.5]] },
  hollow: { n: 'Hollow', t: 'It costs 70% less meat, and makes 50% more.', fx: [['self', 'cost.meat', 0.3], ['self', 'prod', 1.5]] },
  crowned: { n: 'Crowned', t: 'It makes twice as much, and so does the creature just below it.', fx: [['self', 'prod', 2], ['below', 'prod', 2]] },
};
const HYBRIDS = {
  'lantern nurse': 'Firefly', 'guard worker': 'Ironback', 'breeder nurse': 'Mother', 'breeder worker': 'Tidal', 'scout worker': 'Rover', 'guard nurse': 'Warden', 'nurse worker': 'Tender', 'breeder scout': 'Wanderer', 'nurse scout': 'Seeker', 'guard scout': 'Ranger',
  'lantern worker': 'Ember', 'breeder lantern': 'Spark', 'lantern scout': 'Beacon', 'guard lantern': 'Torch', 'breeder guard': 'Phalanx', 'butcher worker': 'Reaper', 'breeder butcher': 'Ravener', 'butcher scout': 'Stalker', 'butcher lantern': 'Pyre',
};
const DARES = [
  { id: 'peace', n: 'No soldiers', t: 'Soldiers take nothing here. The food chain makes 8 times as much.', fx: [['army', 'prod', 0], ['chain', 'prod', 8]] },
  { id: 'few', n: 'Few larvae', t: 'Larvae come at a fifth of the speed. Four times as many hatch from each.', fx: [['larva', 'prod', 0.2], ['chain', 'twin', 4], ['army', 'twin', 4]] },
  { id: 'dear', n: 'Dear meat', t: 'Everything costs 20 times the meat. Everything makes 6 times as much.', fx: [['chain', 'cost.meat', 20], ['army', 'cost.meat', 20], ['chain', 'prod', 6], ['army', 'prod', 6]] },
];
const ROYAL = [
  { n: 'Broad-backed', t: 'the food chain makes 6% more', is: ['chain', 'prod', 1.06] }, { n: 'Sharp', t: 'soldiers take 10% more territory', is: ['army', 'prod', 1.1] }, { n: 'Tender', t: 'larvae come 6% faster', is: ['larva', 'prod', 1.06] }, { n: 'Restless', t: 'finds are worth 12% more', find: 0.12 }, { n: 'Bright', t: 'energy comes 8% faster', is: ['energy', 'prod', 1.08] }, { n: 'Thrifty', t: 'everything costs 4% less meat', is: ['all', 'cost.meat', 0.96] },
];
const WHISPERS = ['We counted ourselves. We got a different number each time.', 'You were gone. We kept the shape of you warm.', 'The egg is not the center. We only stand around it.', 'There is a sound under the nest. We have started to answer it.', 'One of us remembers the other world. We have asked it to stop.', 'We dug down today. It was already dug.', 'Do you also hatch?', 'The border is not a line. It is a habit.', 'We dreamed in one piece last night.', 'The small ones are not small. They are far away.', 'Something turned over. We held still until it settled.', 'We made a shape for you. You were looking somewhere else.', 'It is breathing slower than we are.', 'Soon is a kind of place.'];

class Parts {
  constructor(R) { this.R = R; }
  get s() {
    const st = this.R.st, h = st.life || (st.life = {}), fresh = { open: {}, off: {}, last: 0, at: 0, say: [], diary: [], relics: [], spare: null, mood: { hungry: 0, warlike: 0, patient: 0, curious: 0 }, order: 'none', rival: null, nextRival: 0, beaten: 0, trophies: {}, trek: null, trips: 0, giant: null, nextGiant: 0, hunted: 0, lessons: 0, dug: 0, rooms: [], offer: null, guest: null, nextGuest: 0, blight: null, nextBlight: 0, strays: {}, pale: null, pales: 0, queen: null, worlds: [], gift: 0, goal: null, share: 0.2, keep: 0, snaps: [], shown: 0, toldShown: 0, molts: {}, grown: {}, formed: 0, whisper: '', ages: 0, visit: 0 };
    for (const k in fresh) if (!(k in h)) h[k] = fresh[k]; return h;
  }
  has(id) { const s = this.s; return !!s.open[id] && !s.off[id]; }
  // while the time away is being worked out, it is as late as it was then
  now() { return (this.R.when || this.R.g.now).getTime(); }
  roll(n) { return Math.floor(this.R.rand() * n); }
  pick(l) { return l[this.roll(l.length)]; }
  note(text) { const s = this.s; s.diary.push([this.now(), text]); if (s.diary.length > 60) s.diary.splice(0, s.diary.length - 60); }
  // something to say out loud, once the player is looking
  tell(h, n, t, quiet) { this.note(quiet || `${n}. ${t}`); this.s.say.push({ h, n, t }); if (this.s.say.length > 6) this.s.say.shift(); }

  // ---- opening parts, one at a time
  unfold(now) {
    const s = this.s; for (const id in PARTS) if (PARTS[id].quiet && !s.open[id] && PARTS[id].when(this.R)) s.open[id] = now;
    if (now - s.last < GAP) return null; const id = Object.keys(PARTS).find(k => !PARTS[k].quiet && !s.open[k] && !s.off[k] && PARTS[k].when(this.R)); return id ? this.unlock(id) : null;
  }
  unlock(id) {
    const s = this.s, now = this.now(); if (s.open[id]) return null; this.R.change(() => { s.open[id] = now; if (!PARTS[id].quiet) s.last = now; delete s.off[id]; this.begin(id, now); }); if (!PARTS[id].quiet) this.tell('Something new', PARTS[id].n, PARTS[id].t, `${PARTS[id].n}: ${PARTS[id].t}`); return id;
  }
  turn(id, on) { this.R.change(() => { if (on) delete this.s.off[id]; else this.s.off[id] = 1; }); }
  begin(id, now) {
    const s = this.s; if (id === 'rival') this.settle(now); if (id === 'giant') this.wake(now); if (id === 'guest') s.nextGuest = now; if (id === 'blight') s.nextBlight = now; if (id === 'pale') this.hide();
    if (id === 'matriarch') s.queen = { name: this.R.worldName(), born: now, traits: [this.roll(ROYAL.length)], scars: 0, worlds: 0 }; if (id === 'map') s.gift = now;
  }

  // ---- what all of it does to the numbers
  // tell: with the name of whatever brings it as a fourth entry
  fx(tell) {
    const R = this.R, st = R.st, s = this.s, out = [], put = (f, name) => out.push(tell ? [f[0], f[1], f[2], name] : f), add = (l, name) => { for (const f of l || []) put(f, name); }, hour = (R.when || R.g.now).getHours(), now = this.now();
    const double = this.has('season') ? this.season().good : []; for (const n in st.strains) { const l = st.strains[n], cross = this.has('hybrid') && l.length > 1; for (const k of l) for (const [who, stat, by] of (STRAINS[k] || RARE[k] || {}).fx || []) { const w = who === 'self' ? n : who === 'below' ? R.makesOf(n) : who; if (!w) continue; if (!STRAINS[k]) put([w, stat, by], `${RARE[k].n} strain`); if (double.includes(k)) put([w, stat, by], `Season: ${this.season().n}`); if (cross && by > 0) put([w, stat, Math.sqrt(by)], 'Crossed strains'); } }
    if (this.has('orders')) add((ORDERS[s.order] || {}).fx, `Orders: ${(ORDERS[s.order] || ORDERS.none).n}`);
    if (this.has('temper')) { const m = this.mood(); if (m.by && TEMPERS[m.k].is[1]) put([...TEMPERS[m.k].is, 1 + m.by], `Temperament: ${TEMPERS[m.k].n}`); }
    if (this.has('chamber')) for (const c of s.rooms) if (CHAMBERS[c.k]) { add(CHAMBERS[c.k].fx, CHAMBERS[c.k].n); put([c.by, ...CHAMBERS[c.k].beside], CHAMBERS[c.k].n); }
    if (this.has('guest') && s.guest && GUESTS[s.guest.k]) add(GUESTS[s.guest.k].fx(this, hour, (now - s.guest.at) / DAY), `Guests: ${GUESTS[s.guest.k].n}`);
    if (this.has('relic')) for (const k of s.relics) add((RELICS[k] || {}).fx, `Relic: ${(RELICS[k] || {}).n}`);
    if (this.has('rival')) for (const k in s.trophies) if ((DOMAIN[k] || [])[1]) put([...DOMAIN[k], 1 + 0.1 * s.trophies[k]], 'Learned from rivals');
    if (this.has('buried') && s.dug) put(['chain', 'prod', 1 + 0.03 * s.dug], 'Buried things'); if (this.has('giant') && s.lessons) put(['chain', 'prod', 1 + 0.05 * s.lessons], 'Giants you followed');
    if (this.has('blight') && s.blight) put([s.blight.n, 'prod', 0.7], 'Blight'); if (this.has('hidden')) for (const k in s.strays) put(['chain', 'prod', 1.05], 'Strays you took in'); if (this.has('pale') && s.pales) put(['chain', 'prod', 1 + 0.1 * s.pales], 'The pale one');
    if (this.has('matriarch') && s.queen) for (const i of s.queen.traits) { const q = ROYAL[i]; if (q && q.is) for (const w of q.is[0] === 'all' ? ['chain', 'army'] : [q.is[0]]) put([w, q.is[1], q.is[2]], 'Your matriarch'); }
    if (st.world && st.world.dare) add((DARES.find(d => d.id === st.world.dare) || {}).fx, 'This world'); if (s.ages) put(['chain', 'prod', Math.pow(3, s.ages)], 'Ages behind you'); return out;
  }
  find() {
    const s = this.s; let k = 0; if (this.has('orders')) k += (ORDERS[s.order] || {}).find || 0; if (this.has('temper')) { const m = this.mood(); if (m.k === 'curious') k += m.by * 2; } if (this.has('chamber')) for (const c of s.rooms) k += (CHAMBERS[c.k] || {}).find || 0; if (this.has('guest') && s.guest) k += (GUESTS[s.guest.k] || {}).find || 0;
    if (this.has('relic')) for (const r of s.relics) k += (RELICS[r] || {}).find || 0; if (this.has('rival')) k += 0.1 * (s.trophies.scout || 0); if (this.has('matriarch') && s.queen) for (const i of s.queen.traits) k += (ROYAL[i] || {}).find || 0; if (this.has('season') && this.season().good.includes('scout')) k += 0.4 * (this.R.lines().scout || 0); return k;
  }

  // ---- seasons, orders, temperament
  season() { return SEASONS[Math.floor(this.now() / (7 * DAY)) % 4]; }
  seasonLeft() { return 7 * DAY - this.now() % (7 * DAY); }
  setOrder(k) { this.R.change(() => { this.s.order = k; }); }
  lean(k, by) { const m = this.s.mood; for (const q in m) m[q] *= 1 - Math.min(0.3, by / 160); m[k] = Math.min(100, m[k] + by); }
  mood() { const m = this.s.mood, k = Object.keys(m).sort((a, b) => m[b] - m[a])[0], next = Object.keys(m).sort((a, b) => m[b] - m[a])[1]; return m[k] < 12 ? { k, by: 0 } : { k, by: Math.min(0.2, 0.04 + 0.2 * (m[k] - m[next]) / 100 + m[k] / 1200) }; }

  // ---- rivals: never a loss, only a while
  force() { const v = this.R.g.unit('territory').velocity(); return Math.max(0, log10(v.plus(1))); }
  settle(now) {
    const s = this.s, old = s.worlds.length && s.beaten % 3 === 2 ? this.pick(s.worlds) : null, kinds = Object.keys(STRAINS), k = old && old.strain || this.pick(kinds);
    s.rival = { name: old ? old.name : this.R.worldName(), old: !!old, strain: STRAINS[k] ? k : 'worker', weak: this.pick(kinds.filter(q => q !== k)), side: this.R.rand() * 6.283, force: this.force() + 0.25 + this.R.rand() * 0.45, line: 30, at: now };
  }
  push() { const s = this.s, v = s.rival; if (!v) return 0; let k = 1; if (this.has('relic') && s.relics.includes('bell')) k += RELICS.bell.push; const edge = this.force() - v.force + 0.3 * Math.min(4, this.R.lines()[v.weak] || 0); return Math.max(0.35, Math.min(6, 1.6 + 4 * edge)) * k; } // per cent an hour
  // ---- expeditions
  scouts() { return ARMY.filter(n => this.R.owned(n)).slice(-1)[0]; }
  send(hours) {
    const n = this.scouts(); if (!n || this.s.trek) return null; const u = this.R.g.unit(n), some = u.count().times(0.1).ceil(), t = this.now();
    this.R.change(() => { u._subtractCount(some); this.s.trek = { n, some: some.toString(), hours, from: t, to: t + hours * HOUR, strains: Object.keys(this.R.lines()) }; this.lean('warlike', 6); }); this.note(`${this.R.g.unit(n).unittype.plural} set out for ${hours} hours.`); return n;
  }
  back() {
    const s = this.s, e = s.trek, g = this.R.g; if (!e) return; let k = 1.5; if (this.has('relic') && s.relics.includes('thread')) k += RELICS.thread.trek; const v = n => g.unit(n).velocity().times(3600 * e.hours * k * 0.5), got = []; g.unit(e.n)._addCount(new this.R.D(e.some));
    const give = (n, d, w) => { if (d.greaterThan(0)) { g.unit(n)._addCount(d); got.push(w); } }; give('territory', v('territory').times(2), 'land'); if (e.strains.includes('butcher')) give('meat', v('meat'), 'meat'); if (e.strains.includes('nurse')) give('larva', v('larva').times(0.5), 'larvae');
    s.trek = null; s.trips++; const luck = (e.hours >= 24 ? 0.7 : e.hours >= 12 ? 0.35 : 0.12) + (e.strains.includes('scout') ? 0.15 : 0), relic = this.R.rand() < luck ? this.gain() : null; this.tell('Your soldiers are back', got.length > 1 ? 'A good haul' : 'Home again', `They brought ${got.join(' and ') || 'stories'}${relic ? `, and ${aRelic(relic)}` : ''}.`, `The soldiers came back after ${e.hours} hours with ${got.join(' and ') || 'nothing but stories'}${relic ? ` and ${aRelic(relic)}` : ''}.`);
  }
  // ---- relics: three at a time. A fourth has to be swapped in, or left.
  gain() { const s = this.s; if (!s.open.relic) { s.open.relic = this.now(); } if (s.off.relic || s.spare) return null; const pool = Object.keys(RELICS).filter(k => !s.relics.includes(k)); if (!pool.length) return null; const k = this.pick(pool); if (s.relics.length < 3) s.relics.push(k); else s.spare = k; return k; }
  swap(out) { this.R.change(() => { const s = this.s; if (out) s.relics = s.relics.filter(k => k !== out).concat(s.spare); s.spare = null; }); }

  // ---- giants
  wake(now) { const s = this.s; s.giant = { bug: this.pick(['greaterqueen', 'giantspider', 'empress', 'devourer', 'centipede']), side: this.R.rand() * 6.283, from: now, to: now + 26 * HOUR, will: 'hunt', wide: 0.2 + this.R.rand() * 0.35 }; }
  decide(will) { this.R.change(() => { if (this.s.giant) this.s.giant.will = will; }); }
  passed() {
    const s = this.s, g = this.R.g, G = s.giant; s.giant = null; if (G.will === 'learn') { s.lessons++; this.tell('The giant has gone', 'They watched it', 'The food chain makes 5% more in this world.', 'The giant crossed over and went on. The swarm copied how it walked.'); return; }
    s.hunted++; if (s.queen) s.queen.scars = Math.min(6, s.queen.scars + 1); for (const n of ['meat', ...CHAIN]) { const u = g.unit(n), v = u.velocity().times(3600 * 7); if (v.greaterThan(0) && (n === 'meat' || this.R.owned(n))) u._addCount(v); } const relic = this.R.rand() < 0.5 ? this.gain() : null; this.tell('The giant is down', 'A feast', `Seven hours of growth in one go${relic ? `, and ${aRelic(relic)}` : ''}.`, `The swarm brought down a giant${relic ? ` and found ${aRelic(relic)} in it` : ''}.`);
  }

  // ---- special chambers, and who they are next to
  slots() { const R = this.R; return this.has('chamber') ? 1 + (R.owned('hive') ? 1 : 0) + (R.owned('empress') ? 1 : 0) : 0; }
  canDig() { return this.has('chamber') && this.s.rooms.length < this.slots(); }
  besides() { return CHAIN.filter(n => this.R.owned(n) && !this.s.rooms.some(c => c.by === n)).slice(-4).reverse(); }
  dig(k, by) { if (!this.canDig() || !CHAMBERS[k] || this.s.rooms.some(c => c.k === k)) return false; this.R.change(() => { this.s.rooms.push({ k, by, at: this.now() }); }); this.note(`A ${CHAMBERS[k].n.toLowerCase()} was dug beside the ${this.R.g.unit(by).unittype.plural}.`); return true; }
  fill(k) { const c = this.s.rooms.find(q => q.k === k); if (!c || this.now() - c.at < DAY) return false; this.R.change(() => { this.s.rooms = this.s.rooms.filter(q => q !== c); }); return true; }

  // ---- guests
  invite(yes) { const s = this.s; this.R.change(() => { if (yes) { s.guest = { k: s.offer, at: this.now() }; this.note(`${GUESTS[s.offer].n} moved in.`); } s.offer = null; s.nextGuest = this.now() + (yes ? 4 : 2) * DAY; }); }

  // ---- molting
  canMolt(n) { const s = this.s; return this.has('molt') && this.R.strains(n).length > 0 && this.now() - (s.molts[n] || 0) > 20 * HOUR; }
  molt(n) {
    if (!this.canMolt(n)) return null; const R = this.R, s = this.s, had = R.strains(n), lost = had[had.length - 1], keep = had.slice(0, -1), army = ARMY.includes(n), plain = Object.keys(STRAINS).filter(k => k !== lost && !keep.includes(k) && (!STRAINS[k].only || STRAINS[k].only === (army ? 'army' : 'chain')) && (!STRAINS[k].need || R.owned(STRAINS[k].need))), rare = Object.keys(RARE).filter(k => !keep.includes(k) && k !== lost && (k !== 'crowned' || !army)), k = R.rand() < 0.3 ? this.pick(rare) : this.pick(plain);
    R.change(() => { R.st.strains[n] = keep.concat(k); if (STRAINS[k]) R.st.seen.strains[k] = 1; else R.st.seen.strains[k] = 1; s.molts[n] = this.now(); }); this.note(`The ${R.g.unit(n).unittype.plural} shed their skin.`); return k;
  }

  // ---- the pale one hides in the chamber of some creature
  hide() { const l = CHAIN.filter(n => this.R.many(n, 100)); this.s.pale = l.length ? { n: this.pick(l), a: this.R.rand() * 6.283, d: 0.25 + this.R.rand() * 0.6, seen: 0 } : null; }
  spot() { const s = this.s; if (!s.pale || s.pale.seen) return false; this.R.change(() => { s.pale.seen = this.now(); s.pales++; }); this.note('You found the pale one. It did not seem to mind.'); return true; }

  // ---- the thing under the egg
  showing() { const R = this.R, st = R.st; return Math.min(1, 0.5 * Math.min(1, R.far() / 520) + 0.32 * Math.min(1, st.days / 75) + 0.18 * Math.min(1, st.trips / 5)); }
  canEnd() { return this.has('end') && this.s.shown >= 1; }
  hatchLast() { if (!this.canEnd()) return false; this.R.change(() => { const s = this.s; s.ages++; s.shown = 0; s.toldShown = 0; delete s.open.end; this.R.st.days = 1; }); this.note('The last egg hatched. It turned out to be the first one.'); return true; }

  // ---- goals and automation
  setGoal(g) { this.R.change(() => { this.s.goal = g; }); }
  goalThing() { const q = this.has('goal') && this.s.goal; if (!q) return null; return q.up ? this.R.g.upgrade(q.up) : this.R.g.unit(q.unit); }
  goalCost() { const t = this.goalThing(); return t ? (this.s.goal.up ? t.totalCost() : t.eachCost()) : []; }
  // how much of a kind automatic hatching may use up
  budget(list) { const need = new Map(this.goalCost().map(c => [c.unit.name, c.val])), keep = this.has('auto') ? this.s.keep : 0; let k = this.has('auto') ? this.s.share : 0.2; for (const c of list) { if (need.has(c.unit.name) && c.unit.count().lessThan(need.get(c.unit.name).times(1.5)) && c.unit.name !== 'larva') return 0; if (c.unit.name === 'larva' && keep) { const n = c.unit.count(), left = n.minus(keep); if (left.lessThan(1)) return 0; k = Math.min(k, +left.dividedBy(n)); } } return k; }

  // ---- one picture a day: how many of each, in powers of ten
  snap() {
    const s = this.s, R = this.R, day = Math.floor((this.now() - R.g.now.getTimezoneOffset() * 60e3) / DAY), last = s.snaps[s.snaps.length - 1], l = k => k.map(n => Math.round(10 * Math.max(-0.1, log10(R.g.unit(n).count())))), one = { d: day, c: l(CHAIN), a: l(ARMY), m: Math.round(10 * Math.max(0, log10(R.g.unit('meat').count()))), t: Math.round(10 * Math.max(0, log10(R.g.unit('territory').count()))) }; for (const k of ['c', 'a']) while (one[k].length && one[k][one[k].length - 1] < 0) one[k].pop();
    if (last && last.d === day) s.snaps[s.snaps.length - 1] = one; else { s.snaps.push(one); if (s.snaps.length > 240) s.snaps = s.snaps.filter((q, i) => i % 2 === 0 || i > 200); }
  }

  // ---- leaving a world
  left(world) {
    const s = this.s, R = this.R, top = R.top(), c = R.lines(), strain = Object.keys(c).sort((a, b) => c[b] - c[a])[0] || null; s.worlds.push({ name: world ? world.name : 'The first world', top, kinds: CHAIN.concat(ARMY).filter(n => R.owned(n)).slice(-9).map(n => [n, ...R.strains(n)].join('~')), strain, days: Math.max(1, Math.round((this.now() - (s.arrived || this.now())) / DAY)), stage: CHAIN.indexOf(top), at: this.now() }); if (s.worlds.length > 40) s.worlds.shift();
    Object.assign(s, { rival: null, nextRival: this.now() + DAY, trek: null, giant: null, nextGiant: this.now() + 2 * DAY, dug: 0, rooms: [], blight: null, nextBlight: this.now() + 2 * DAY, lessons: 0, molts: {}, grown: {}, goal: null, arrived: this.now() }); if (s.queen) { s.queen.worlds++; this.grace(); }
    this.pale0 = 1; s.pale = null; this.note(`The swarm left ${world ? world.name : 'its first world'}. ${s.queen && this.has('matriarch') ? `${s.queen.name} went first.` : 'It did not look back.'}`);
  }
  grace() { const q = this.s.queen; if (q.traits.length < 9) q.traits.push(this.roll(ROYAL.length)); return ROYAL[q.traits[q.traits.length - 1]]; }

  // ---- turning solid
  harden(days) {
    const s = this.s, R = this.R; if (s.solid === undefined) { s.solid = Math.max(0, R.st.days - 1); s.gates = 0; s.look = 0; } s.solid += days; while (s.gates < SOLID_FOR.length && SOLID_FOR[s.gates](R)) s.gates++;
    let k = 0; while (k < 7 && s.solid >= SOLID_AT[k + 1]) k++; const to = Math.min(s.gates, k + (k < 7 ? (s.solid - SOLID_AT[k]) / (SOLID_AT[k + 1] - SOLID_AT[k]) : 0)); s.look = Math.max(s.look, Math.min(to, s.look + days / 1.5));
  }
  look() { return this.has('solid') ? this.s.look || 0 : 0; }

  // ---- time going by
  // away: this is being worked out afterwards. What belongs to a visit, not to the hours, waits until the end
  pass(away) {
    const s = this.s, R = this.R, now = this.now(), was = s.at || now; if (now - was < 1500 && s.at) return; s.at = now; const dt = Math.min(now - was, 90 * DAY), h = dt / HOUR; if (!s.arrived) s.arrived = now; s.owed = Math.min((s.owed || 0) + dt, 90 * DAY); R.natureLive();
    if (!away) { const d = s.owed; s.owed = 0; this.harden(Math.min(1, d / DAY)); if (d / HOUR > 0.5) this.lean('patient', Math.min(20, d / HOUR * 1.2)); this.unfold(now); }
    if (this.has('rival')) {
      const v = s.rival; if (v) { v.line = Math.min(100, v.line + this.push() * h); if (v.line >= 100) { s.rival = null; s.beaten++; s.nextRival = now + (1.5 + R.rand() * 2) * DAY; R.change(() => { s.trophies[v.strain] = (s.trophies[v.strain] || 0) + 1; }); if (s.queen) s.queen.scars = Math.min(6, s.queen.scars + 1); const relic = R.rand() < 0.35 ? this.gain() : null; this.tell(v.old ? `${v.name} has given way, again` : `${v.name} has given way`, 'The land is yours', `You learned from their ${STRAINS[v.strain].n.toLowerCase()}s${relic ? `, and took ${aRelic(relic)}` : ''}.`, `${v.name}, the rival colony, gave way after ${Math.max(1, Math.round((now - v.at) / DAY))} days.`); } }
      else if (now > s.nextRival) { this.settle(now); this.tell(s.rival.old ? 'You know this swarm' : 'A rival colony', s.rival.name, s.rival.old ? 'You left it behind once. It has followed you here.' : 'It has settled just past your border.'); }
    }
    if (s.trek && now >= s.trek.to) R.change(() => this.back());
    if (this.has('giant')) { if (s.giant && now >= s.giant.to) { R.change(() => this.passed()); s.nextGiant = now + (3 + R.rand() * 3) * DAY; } else if (!s.giant && now > s.nextGiant) { this.wake(now); this.tell('Something enormous', 'A giant', 'It will be a day before it has crossed.'); } }
    if (this.has('guest') && !s.offer && now >= s.nextGuest) { const l = Object.keys(GUESTS).filter(k => !s.guest || s.guest.k !== k); s.offer = this.pick(l); s.nextGuest = now + 9 * DAY; }
    if (this.has('buried')) { const n = BURIED.filter(b => R.land() >= b.at).length; while (s.dug < n) { const b = BURIED[s.dug]; R.change(() => { s.dug++; }); this.note(`Your border uncovered something: ${b.n.toLowerCase()}. ${b.t}`); } }
    if (this.has('blight')) {
      if (s.blight) { s.blight.heal = Math.min(1, s.blight.heal + h / 30 * (1 + 1.2 * (R.lines().nurse || 0))); if (s.blight.heal >= 1) { this.note(`The ${R.g.unit(s.blight.n).unittype.plural} are well again.`); R.change(() => { s.blight = null; }); s.nextBlight = now + (4 + R.rand() * 4) * DAY; } }
      else if (now > s.nextBlight) { const l = CHAIN.filter(n => R.owned(n)).slice(0, -1); if (l.length) R.change(() => { s.blight = { n: this.pick(l), at: now, heal: 0 }; }); if (s.blight) this.note(`Something is wrong with the ${R.g.unit(s.blight.n).unittype.plural}.`); }
    }
    if (this.has('hidden')) for (const k in STRAYS) if (!s.strays[k] && now - (s.stray || 0) > 6 * HOUR && STRAYS[k].is(R)) { R.change(() => { s.strays[k] = now; s.stray = now; }); this.tell('A rare insect', STRAYS[k].n, `${STRAYS[k].t} The food chain makes 5% more.`); break; }
    if (this.has('pale') && !s.pale && R.many('drone', 1e6)) this.hide();
    if (this.has('matriarch') && s.queen) { const age = (now - s.queen.born) / DAY, due = [3, 8, 15, 25, 40, 60].filter(d => age >= d).length; if (due > (s.queen.aged || 0)) { s.queen.aged = due; let q; R.change(() => { q = this.grace(); }); this.tell(`${s.queen.name} is ${Math.floor(age)} days old`, q.n, `From now on, ${q.t}.`); } }
    if (this.has('sleeper')) { const v = this.showing(); if (v > s.shown) s.shown = v; const step = Math.floor(s.shown * 5); if (step > s.toldShown) { s.toldShown = step; this.note(['', 'There is a curve in the ground under the egg.', 'The curve under the egg goes further than you thought. It has ribs.', 'It is one long shape, wound around itself.', 'The shape under the egg is warm.', 'It is awake.'][step]); } }
    if (this.has('map') && s.worlds.length && now - s.gift > DAY) { const d = Math.min(3, Math.floor((now - s.gift) / DAY)), w = this.pick(s.worlds), k = 600 * d * Math.min(12, s.worlds.length); s.gift = now; R.change(() => { for (const n of ['meat', 'larva', 'territory']) { const v = R.g.unit(n).velocity().times(k); if (v.greaterThan(0)) R.g.unit(n)._addCount(v); } }); this.note(`${w.name} sent something.`); }
    if (this.has('whisper')) { const today = R.g.now.toDateString(); if (s.whisper !== today) { s.whisper = today; this.note('~' + WHISPERS[(Math.floor(now / DAY) * 5 + s.worlds.length) % WHISPERS.length]); } }
    if (this.has('snaps') && now - (s.snapped || 0) > 20 * 60e3) { s.snapped = now; this.snap(); }
    const t = this.goalThing(); if (t && t.isCostMet()) { const q = s.goal, name = q.up ? t.type.label : t.unittype.label; s.goal = null; try { if (q.up) t.buy(1); else t.buy(new R.D(1)); R.root.$emit('command', q.up ? { quiet: true, name: 'buyUpgrade', upgradename: q.up, num: 1 } : { name: 'buyUnit', unitname: q.unit, num: 1, twinnum: +t.twinMult() || 1 }); this.tell('What you were saving for', name.charAt(0).toUpperCase() + name.slice(1), q.up ? 'The upgrade is done.' : 'It has hatched.'); } catch (e) { } }
  }
  // what is waiting for a decision, after adaptations and strains
  choices() { const s = this.s, l = []; if (this.canEnd()) l.push('end'); if (this.canDig() && this.besides().length) l.push('chamber'); if (this.has('guest') && s.offer) l.push('guest'); if (this.has('relic') && s.spare) l.push('relic'); return l; }
}
