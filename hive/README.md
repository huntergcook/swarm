# Swarm to Scale

A fork of [Swarm Simulator](https://github.com/swarmsim/swarm) by Evan Rosson. It is the same idle game underneath, but the screen is the swarm.

Black bugs crawl over one flat colour, forage and hunt by themselves. Each kind digs its own chamber, as big as its crowd needs, and treads a path to whatever it makes: queens to the drones, drones to the meat, soldiers to the border. Meat piles up on one side of the egg and larvae on the other, and the border is the territory you hold.

The newest kind of creature is drawn largest and every older kind half the size of the next, so each time something bigger hatches the view pulls back and yesterday's giants turn into ants. Pinch or scroll to go the other way: specks become bugs, time slows down, and chambers say who lives in them.

It is strictly an idle game. Nothing rewards you for keeping it open: the swarm on screen is a picture of the numbers, and touching it does nothing but make the bugs curious.

## A check-in

| | |
|---|---|
| **Coming back** | The time you were away plays as a few seconds of growing. |
| **Finds** | Scouts bring something back every four hours and hold up to three. Each is worth an hour of what it holds. |
| **Eggs** | Tap a creature to hatch as many as you can afford. Undo works for 30 seconds. |
| **Evolve** | Lists the upgrades you can afford, what each one does and what it costs. Buy them all at once or one by one. |
| **The egg in the middle** | Your next, bigger creature, and how long until it is ready. |
| **Hold or hover** | On any insect or egg: its level, what it makes, and what all of them make together. Every upgrade is a level. |
| **A creature's name, or ?** | What it does, what it costs and how it fits in, or how the whole game works. |
| **Hive** | The full list: exact amounts, single upgrades, spells, mutations, automatic hatching and ascending. |

Also new: adaptations (one of three perks at a million meat and every thousandfold after), a choice of three worlds when you ascend, and creatures and upgrades that can buy themselves.

## Things to uncover

None of this is announced beforehand. The notes behind **?** keep track of what has turned up. It all lives in `src/life.js`.

| | |
|---|---|
| **Strains** | A creature takes on one of three at level 5 and a second at level 30. You can see them on every insect. |
| **Bonds** | Certain adaptations, or enough kinds of one strain, wake something when they live side by side. |
| **Habits** | Small things the swarm learns from how you play, and keeps in every world. |
| **Memories** | Each time you leave a world, one adaptation comes along for good. |

There is one bug on screen for each one in the swarm until the ground fills up. After that the view pulls back as numbers grow, and five times as many in the swarm is about twice as many on screen. The crowd grows for as long as every frame arrives on time and thins out when they do not, so a fast machine shows more bugs than a slow one. Without WebGL 2 a smaller crowd is drawn on a plain canvas. The number on screen is in the menu.

The original engine runs unmodified from `../swarmsim-coffee`. New rules are a layer on top of it in `src/rules.js`.

## Run it

```sh
cd hive
npm install
npm run dev     # http://localhost:8124, rebuilds when src/ changes
npm test        # engine and rules, no browser needed
npm run build   # dist/index.html, one file
```

## Where things are

| File | What it does |
|---|---|
| `engine/host.js` | Boots the original engine without its page |
| `src/rules.js` | Finds, adaptations, worlds and automatic hatching |
| `src/life.js` | Strains, bonds and habits |
| `src/bugs.js` | Every creature and the marks of each strain, drawn from a few shapes |
| `src/colony.js` | The nest: chambers and paths that make room for each other |
| `src/dust.js` | The crowd: up to a million bugs, drawn and moved entirely on the graphics card |
| `src/field.js` | The swarm: how it moves, eats and grows |
| `src/camera.js` | Zooming and looking around |
| `src/app.js`, `src/style.css` | The totals, the eggs and the Hive drawer |

## Licence

GPL-3.0, like the original. Changed from the original in December 2026. The embedded font is a subset of Mona Sans, renamed as its licence asks: see `src/fonts/LICENSE.txt`.
