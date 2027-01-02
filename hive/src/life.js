// Things to uncover. None of it is announced beforehand: the swarm changes, and you notice.
// fx entries are the same [who, stat, multiplier] the adaptations use; "self" is the creature itself.

// A kind that has come far enough takes on a strain, and a second one much later. The marks are drawn on every insect.
const STRAIN_AT = [5, 30];
const STRAINS = {
  worker: { n: 'Worker', army: 'Raider', t: 'Each one makes 60% more.', ta: 'Each one takes 60% more territory.', fx: [['self', 'prod', 1.6]] },
  breeder: { n: 'Breeder', t: 'Twice as many hatch from each larva.', fx: [['self', 'twin', 2]] },
  nurse: { n: 'Nurse', only: 'chain', t: 'They tend your larvae, which come 25% faster.', fx: [['larva', 'prod', 1.25]] },
  scout: { n: 'Scout', t: 'Whatever your scouts find is worth 40% more.', find: 0.4 },
  guard: { n: 'Guard', only: 'chain', need: 'swarmling', t: 'They stand with your soldiers, who take 50% more territory.', fx: [['army', 'prod', 1.5]] },
  butcher: { n: 'Butcher', only: 'army', t: 'They bring meat home, so the whole food chain makes 30% more.', fx: [['chain', 'prod', 1.3]] },
  lantern: { n: 'Lantern', need: 'nexus', t: 'They glow, and bring 15% more energy.', fx: [['energy', 'prod', 1.15]] },
};

// Bonds: things that wake up when the right adaptations or strains live side by side.
// two: adaptations, and how many of each; line: four kinds of one strain; all: that many different strains.
const BONDS = {
  blooded: { n: 'Warm-blooded', two: { blood: 2, storm: 1 }, t: 'Energy comes 30% faster.', fx: [['energy', 'prod', 1.3]], hint: 'Thick blood runs hotter near a storm.' },
  rations: { n: 'Marching rations', two: { thrift: 1, drums: 1 }, t: 'Soldiers cost half as much meat.', fx: [['army', 'cost.meat', 0.5]], hint: 'An army that eats little and marches to a drum goes a long way.' },
  cradle: { n: 'Second cradle', two: { yolk: 1, brood: 2 }, t: 'Larvae come 30% faster.', fx: [['larva', 'prod', 1.3]], hint: 'Restless broods do well with something extra in the egg.' },
  procession: { n: 'Procession', two: { cathedral: 2, favour: 1 }, t: 'Drones gather twice as much meat.', fx: [['drone', 'prod', 2]], hint: 'Drones with a cathedral still want a queen who likes them.' },
  tempered: { n: 'Tempered glass', two: { glass: 1, thrift: 1 }, t: 'Your larvae come at full speed again.', fx: [['larva', 'prod', 2]], hint: 'Glass is less brittle in a swarm that wastes nothing.' },
  paid: { n: 'Paid in full', two: { debt: 1, blood: 2 }, t: 'Your soldiers cost their old price again.', fx: [['army', 'cost.meat', 0.5]], hint: 'Thick blood settles a debt.' },
  idols: { n: 'Idols', two: { gods: 1, drums: 2 }, t: 'Swarmlings and stingers take 10 times more territory.', fx: [['swarmling', 'prod', 10], ['stinger', 'prod', 10]], hint: 'Small gods like to be drummed for.' },
  outbreak: { n: 'Outbreak', two: { contagion: 1, brood: 2 }, t: 'The whole food chain makes 40% more.', fx: [['chain', 'prod', 1.4]], hint: 'A contagion needs somewhere crowded to begin.' },
  court: { n: 'Court', two: { monarch: 1, favour: 2 }, t: 'Your biggest creature makes three times as much.', fx: [['top', 'prod', 3]], hint: 'A monarch is nothing without favourites.' },
  thunder: { n: 'Thunder song', two: { choir: 2, storm: 2 }, t: 'Spells are 40% stronger.', fx: [['energycap', 'power', 1.4]], hint: 'Bats sing better under a storm.' },
  tireless: { n: 'Tireless', line: 'worker', t: 'The whole food chain makes 40% more.', fx: [['chain', 'prod', 1.4]], hint: 'Workers work harder in company.' },
  full: { n: 'Full cradles', line: 'breeder', t: 'Larvae come 30% faster.', fx: [['larva', 'prod', 1.3]], hint: 'One kind of breeder is a habit. Four is a flood.' },
  nursery: { n: 'Nursery', line: 'nurse', t: 'Larvae come 50% faster.', fx: [['larva', 'prod', 1.5]], hint: 'Larvae notice when enough of the swarm looks after them.' },
  road: { n: 'Long road', line: 'scout', t: 'Your scouts come back every three hours.', hint: 'Scouts who know each other take shortcuts.' },
  thorns: { n: 'Wall of thorns', line: 'guard', t: 'Your army takes twice the territory.', fx: [['army', 'prod', 2]], hint: 'A wall takes more than one kind of guard.' },
  harvest: { n: 'Red harvest', line: 'butcher', t: 'Drones gather twice as much meat.', fx: [['drone', 'prod', 2]], hint: 'Butchers compete.' },
  garden: { n: 'Night garden', line: 'lantern', t: 'You can hold half as much energy again.', fx: [['energycap', 'capMult', 1.5]], hint: 'Enough lanterns and it never quite gets dark.' },
  motley: { n: 'Motley', all: 6, t: 'The whole food chain makes 60% more.', fx: [['chain', 'prod', 1.6]], hint: 'There is something to be said for a swarm with no two kinds alike.' },
};

// Habits: small things the swarm learns from how you play. They stay for good, in every world.
const HABITS = {
  sleep: { n: 'Long sleep', how: 'You left it alone for eight hours.', t: 'Scouts can hold a fourth find for you.', is: r => r.st.rest > 0, hint: 'A swarm left alone long enough learns to put things aside.' },
  house: { n: 'Full house', how: 'Fourteen kinds of creature at once.', t: 'The whole food chain makes 10% more.', fx: [['chain', 'prod', 1.1]], is: r => r.kinds() >= 14, hint: 'It gets livelier the more kinds there are under one roof.' },
  larder: { n: 'Larder', how: 'A million larvae, waiting.', t: 'Larvae come 10% faster.', fx: [['larva', 'prod', 1.1]], is: r => r.many('larva', 1e6), hint: 'What happens to larvae nobody uses?' },
  friends: { n: 'Old friends', how: 'Drones at level 40.', t: 'Drones gather 50% more meat.', fx: [['drone', 'prod', 1.5]], is: r => r.level('drone') >= 40, hint: 'Do not forget who you started with.' },
  wide: { n: 'Wide country', how: 'A trillion territory.', t: 'Your army takes 15% more territory.', fx: [['army', 'prod', 1.15]], is: r => r.many('territory', 1e12), hint: 'Soldiers walk faster in a country they know is theirs.' },
  eyes: { n: 'Sharp eyes', how: 'Twenty finds opened.', t: 'Whatever your scouts find is worth 20% more.', find: 0.2, is: r => r.st.opened >= 20, hint: 'Scouts get better at it.' },
  regular: { n: 'Regulars', how: 'You looked in on seven different days.', t: 'The whole food chain makes 10% more.', fx: [['chain', 'prod', 1.1]], is: r => r.st.days >= 7, hint: 'It knows your footsteps by the end of a week.' },
  quiet: { n: 'Quiet life', how: 'A nest, and not one soldier.', t: 'Everything costs 10% less meat.', fx: [['chain', 'cost.meat', 0.9], ['army', 'cost.meat', 0.9]], is: r => r.owned('nest') && !ARMY.some(n => r.owned(n)), hint: 'Must there be soldiers?' },
  countless: { n: 'Countless', how: 'A quintillion drones.', t: 'The whole food chain makes 10% more.', fx: [['chain', 'prod', 1.1]], is: r => r.many('drone', 1e18), hint: 'At some point nobody is counting drones any more.' },
  brim: { n: 'To the brim', how: 'All the energy you could hold.', t: 'You can hold 20% more energy.', fx: [['energycap', 'capMult', 1.2]], is: r => { const e = r.g.unit('energy'), c = e.capValue(); return r.owned('nexus') && !!c && e.count().greaterThanOrEqualTo(c.times(0.999)); }, hint: 'A cup that is always full gets bigger.' },
  pure: { n: 'Pure blood', how: 'Six kinds of one strain.', t: 'The whole food chain makes 15% more.', fx: [['chain', 'prod', 1.15]], is: r => Math.max(0, ...Object.values(r.lines())) >= 6, hint: 'Four alike is a family. What are six?' },
  path: { n: 'Worn path', how: 'The same adaptation three times over.', t: 'You choose from four adaptations instead of three.', is: r => Object.values(r.st.traits).some(c => c >= 3), hint: 'Walk the same way often enough and it becomes a path, and paths fork.' },
  travel: { n: 'Travellers', how: 'Two worlds left behind.', t: 'Energy comes 20% faster.', fx: [['energy', 'prod', 1.2]], is: r => r.st.trips >= 2, hint: 'The second move is easier than the first.' },
};
