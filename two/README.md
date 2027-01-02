# Swarm to Scale II

The sequel to [Swarm to Scale](../hive/README.md), at https://huntergcook.github.io/swarm/two/. It is a separate game with its own save; the first one goes on as it was.

In the first game the swarm is a picture of a number. Here there is only the swarm. There is no shop, no upgrade list and no ladder of creatures: fourteen insects and their mother dig, carry, breed and die, and whatever number is on the screen is a count of what they have done. You only ever change the ground they live in.

- Every few hours you get one thing to leave in the ground: something sweet, water, something dead, and later warmth, light and metal. It stays there, and reacts with whatever else is there. Water runs downhill and pools. Dead things rot, and fungus comes up where that is damp. Moss grows in the light and takes root.
- Where they live and what they eat is what they become. Each room drifts towards the body its surroundings ask for, and once it is far enough from the rest it is a kind of its own, named and drawn from its own numbers. Nobody designed the kinds.
- A crowd changes state as it grows: first everyone for themselves, then something like water, then waves that go through all of them.
- After two or three days the whole nest stops, and gets up. From far enough away it is one insect, and everything they dug is the pattern on its back.

## The valley

Out there the nest is one among others, and the same rules run one size up, on the same kind of ground.

- Each nest looks for what suits its body: trees, fruit, fungus, moss, or somebody smaller. What yours eats comes down inside it, on the side where its head is. Standing in a lake lets the water in. If it is bitten, those who lived on that side die.
- They get to know each other. Some get on and some do not; the friends of friends become friends, and so herds form, and sometimes two that cannot stand each other. Nests that keep together swap some of their insects, which live on in the other as a kind from outside.
- A small one may climb on a large one's back and eat with it. Left alone it pays that back.
- Well-fed nests split. A second mother may walk out of yours and begin to dig: up to three nests of your own are followed down to the last insect.
- The other nests are made up by the game, but each is a real one, grown on ground of its own. Get close to any of them and you are in it.
- The same gifts can be left out here. They are larger, and everybody can have them.

## How it is made

| | |
|---|---|
| `src/ground.js` | the ground: eight fields that run, spread, rot and grow by themselves |
| `src/nest.js` | rooms and tunnels, and how a tunnel finds its way |
| `src/life.js` | the colony: food, young, deaths, kinds, what gets dug next. It can run by the numbers, an hour at a time, while nobody is there |
| `src/ants.js` | every insect, one by one, while somebody is |
| `src/bug.js` | a body, drawn from the numbers it is made of |
| `src/view.js` | the picture: the ground worked out per pixel, the insects thrown on top, in WebGL2 |
| `src/valley.js` | outside: nests that walk, eat, meet, split and die. No drawing in it |
| `src/world.js` | the nests that are yours and the valley, together: time, saving, second mothers |
| `src/outside.js` | how the valley is seen, and how one gets from it into a nest |
| `src/app.js` | the page, what can be touched, what is written on it |

Watching and not watching come to the same: the tests check it.

```
node build.mjs            # one page, in dist/ (needs hive/node_modules for esbuild)
node --test "test/*.test.mjs"
node test/pace.mjs 5 7 wet    # a week of one nest, by the numbers: seed, days, what is left for it
node test/weeks.mjs 5 21 dead out   # three weeks of a valley: seed, days, what is left, where (in, out, both)
node test/live.mjs 5 2        # watched against not watched: seed, hours
node test/look.mjs out.png seed=5 hours=50   # a picture (needs Playwright and Chrome)
```

GPL-3.0, like everything here. It stands on Swarm Simulator by Evan Rosson.
