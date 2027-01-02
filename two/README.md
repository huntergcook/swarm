# Swarm to Scale II

The sequel to [Swarm to Scale](../hive/README.md), at https://huntergcook.github.io/swarm/two/. It is a separate game with its own save; the first one goes on as it was.

In the first game the swarm is a picture of a number. Here there is only the swarm. There is no shop, no upgrade list and no ladder of creatures: fourteen insects and their mother dig, carry, breed and die, and whatever number is on the screen is a count of what they have done. You only ever change the ground they live in.

- Every few hours you get one thing to leave in the ground: something sweet, water, something dead, and later warmth, light and metal. It stays there, and reacts with whatever else is there. Water runs downhill and pools. Dead things rot, and fungus comes up where that is damp. Moss grows in the light and takes root.
- Where they live and what they eat is what they become. Each room drifts towards the body its surroundings ask for, and once it is far enough from the rest it is a kind of its own, named and drawn from its own numbers. Nobody designed the kinds.
- A crowd changes state as it grows: first everyone for themselves, then something like water, then waves that go through all of them.
- After two or three days the whole nest stops, and gets up. From far enough away it is one insect, and everything they dug is the pattern on its back. There are others out there. The valley is the next part.

## How it is made

| | |
|---|---|
| `src/ground.js` | the ground: eight fields that run, spread, rot and grow by themselves |
| `src/nest.js` | rooms and tunnels, and how a tunnel finds its way |
| `src/life.js` | the colony: food, young, deaths, kinds, what gets dug next. It can run by the numbers, an hour at a time, while nobody is there |
| `src/ants.js` | every insect, one by one, while somebody is |
| `src/bug.js` | a body, drawn from the numbers it is made of |
| `src/view.js` | the picture: the ground worked out per pixel, the insects thrown on top, in WebGL2 |
| `src/valley.js` | outside |
| `src/app.js` | the page, what can be touched, what is written on it |

Watching and not watching come to the same: the tests check it.

```
node build.mjs            # one page, in dist/ (needs hive/node_modules for esbuild)
node --test "test/*.test.mjs"
node test/pace.mjs 5 7 wet    # a week of one nest, by the numbers: seed, days, what is left for it
node test/live.mjs 5 2        # watched against not watched: seed, hours
node test/look.mjs out.png seed=5 hours=50   # a picture (needs Playwright and Chrome)
```

GPL-3.0, like everything here. It stands on Swarm Simulator by Evan Rosson.
