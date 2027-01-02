# Swarm to Scale

A fork of [Swarm Simulator](https://github.com/swarmsim/swarm) by Evan Rosson. It is the same idle game underneath, but the screen is the swarm.

Black bugs crawl over one flat colour, forage and hunt by themselves. Every kind has a room of its own, dug off the room of the one before it: drones first, then whatever hatches from them, soldiers off to one side. No two swarms dig the same nest, and every new world has another. Meat piles up on one side of the egg and larvae on the other, and the border is the territory you hold.

Every kind of creature is a little bigger than the one before and keeps its size. Something bigger needs a bigger room, so the nest and its tunnels grow with it, and it is the view that steps back. When a room is full the ones in it squeeze up. The land grows past the edges of the screen; drag to look around it and pinch or scroll to zoom. Close in, specks become bugs, time slows down, and rooms say who lives in them.

It is strictly an idle game. Nothing rewards you for keeping it open: the swarm on screen is a picture of the numbers, and touching it moves nobody.

## The map

The whole nest is laid out before the first room is dug (`layout` in `src/colony.js`). Every room there will ever be, for all twenty creatures and eleven soldiers, gets a plot with ground kept free round it, a tunnel that crosses nothing, and a place found by feel: each swarm has a seed, and from it a way of digging. Some lean to one side, some fork a lot, some string long tunnels, and all of them go round the boulders. The plan is only a plan, though: the ground stays whole until somebody digs it (`src/works.js`). A few creatures work at the tip of each tunnel and at the walls of whichever room is most cramped, bite by bite, and carry the soil out. A crowd moves in as fast as there is room for it, the border is pushed out behind the diggers, neighbours in an old nest dig through to each other, and all of it carries on while the page is closed. A path across open ground starts with one scout, wears in under those who follow, and heals once nobody uses it. Rooms never leave their plots, so nothing overlaps. Each world has another one, picked from a short list that came out well. `test/map.test.mjs` checks them all.

## A check-in

| | |
|---|---|
| **Coming back** | The time you were away plays as a few seconds of growing. It counts just as if the page had been open, automatic hatching and all. |
| **Finds** | Scouts bring something back every four hours and hold up to three. Each is worth an hour of what it holds. |
| **Eggs** | Tap a creature to hatch as many as you can afford. Undo works for 30 seconds. |
| **Evolve** | Lists the upgrades you can afford, what each one does and what it costs. Buy them all at once or one by one. Any of them can be silenced, and twins can be offered for the newest creatures only. |
| **Hatchery, expansion, energy** | Three buttons under your larvae and territory, each with how far along it is. |
| **The egg in the middle** | Your next, bigger creature, and how long until it is ready. |
| **Meat, larvae, territory** | Point at one, or hold it, for the short of it: who brings it in and the last hour. Press it for all of it: each kind's share, how much you had and how fast it came over ten minutes to always, and what speeds it up. |
| **Cast, Max** | Cast a spell once, or as often as your energy allows. Every cast makes the next one of that spell cost half as much again, which wears off in 4 to 12 hours, so a little at each visit goes furthest. |
| **The white thing beside the egg** | What kind of hive this is, once it has settled. Tap it to see how it is doing, and to harvest, raid, or answer. |
| **White buds beside the egg** | A choice. Tap one to see what the nest would look like, and to grow it. |
| **Song** | With two nexuses: something that goes on until you change it, for 40% of your energy. |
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

## How they move

Every insect has a place, a heading, a speed and a stride. It turns, walks and stops, and nothing is ever put anywhere. The page looks after the few hundred you can tell apart (`src/field.js`). The rest live in textures on the graphics card, where a shader moves everybody one step each frame by the same rules (`src/dust.js`). `node test/motion.mjs mid 6 evolve` follows every one of them and reports the largest step anyone took, anything that slid sideways, and anything that appeared or vanished at full size.

Every upgrade shows. Creatures change shape as they grow: every kind has seven hand-drawn tiers with eight small steps in each (`growthOf` in `src/bugs.js`). A soldier's tier is the number of times it has been empowered; the others go by level, number and how far the colony has come. Faster creatures walk faster, twins leave pairs of eggs round their chamber, a hatchery is a brood cell, an expansion is a mound on the border, and ancestry and mutations mark the egg.

And over about three months of looking in, the swarm turns from flat paper into something solid: a shadow, an edge, a curve, legs that stand, a polish (`SOLID_AT` in `src/parts.js` says when). Nothing is painted on. A worker carves the shape of each creature out of the same drawing, and the graphics card lights it from the upper left of the screen as it turns. Add `?look=5` to the address to see any stage from 0 to 7 without changing your game.

## Parts that open one at a time

Everything below opens by itself, never two within five hours, and can be switched off under **Menu, Parts**. The rules are in `src/parts.js`, the pictures in `src/scenery.js`, the pages in `src/sheets.js`. Deleting a part from `PARTS` removes it from the game.

| | |
|---|---|
| **While you are away** | Rival colonies and their traits, expeditions, giants, buried things, seasons, blight, a diary |
| **Active** | A small panel on the main screen with everything under way and everything you can set going |
| **Shaping the swarm** | Crossbreeds, the Matriarch, special chambers and who they sit beside, guests, orders, temperament, molting |
| **The long game** | Worlds you left, old swarms that return, harder worlds, rare insects, the pale one, relics, something under the egg |
| **Checking in** | Goals, smarter automation, daily snapshots, one save across devices when opened in Claude |
| **Look and sound** | Night, ground for every world, growth rings, a side view, following one insect, patterns, a low hum |

## Signing in

In Claude, the save follows your Claude account. On the game's own page it can follow a GitHub sign-in. A static page cannot finish a GitHub sign-in by itself, so `sync/worker.js`, a small Cloudflare Worker, does that part and keeps one save per person.

- It asks GitHub for no permissions, and drops GitHub's token as soon as it knows who you are.
- The page holds a session that can only read and write that one save.
- A device only writes on top of the save it last saw, so newer play is never written over (`src/cloud.js`).

Setting it up takes a browser, and a phone will do:

1. [Put the helper on Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/huntergcook/swarm/tree/master/hive/sync). It needs a free account. Leave every field as it is.
2. Open the address it gives you, ending in `workers.dev`, and press the button. GitHub makes the app that signs people in and hands its keys straight to the helper. Only the GitHub account named by `OWNER` can do this.
3. Put that address in `hive/web/config.json` as `{ "sync": "https://..." }`.

Without step 3 the page works as before and does not offer signing in. For a copy of your own, change `SITE` and `OWNER` in `sync/wrangler.json` first. From a command line, step 1 is `npx wrangler deploy` in `hive/sync/`, with the `database_id` taken out so that wrangler makes the database.

## Run it

```sh
cd hive
npm install
npm run dev     # http://localhost:8124, rebuilds when src/ changes
npm test        # engine and rules, no browser needed
node test/play.mjs days=14 visits=6 spells=smart   # plays two weeks in a minute, to see how fast it goes and whether anything runs away
npm run build   # dist/index.html, one file
npm run site    # site/, the same game with a home screen icon and offline play
```

## Where things are

| File | What it does |
|---|---|
| `engine/host.js` | Boots the original engine without its page |
| `src/rules.js` | Finds, adaptations, worlds and automatic hatching |
| `src/life.js` | Strains, bonds and habits |
| `src/parts.js` | The parts that open one at a time |
| `src/scenery.js` | Visitors, weather and everything else that comes and goes |
| `src/terrain.js` | The ground: paper-cut layers, sunken chambers, stones, fossils. Two cached sheets, and only the squares where something was dug or pushed are painted again |
| `src/past.js`, `src/sources.js` | What there was and how fast it came, and the pages and bubbles that show it |
| `src/energy.js` | What energy comes to, what spells cost and how they wear off, and songs. The limits that keep any of it from running away are all here |
| `src/builds.js` | What kind of hive it is: the natures, their branches, and everything they do to the numbers |
| `src/organs.js` | What each of those choices looks like in the nest, how each kind of hive digs, and their insects |
| `src/nature.js` | The panel for choosing and tending, and the preview in the ground |
| `src/sheets.js` | The pages for those parts, energy and saving across devices |
| `src/bugs.js` | Every creature, how it changes shape tier by tier, and the marks of each strain |
| `src/colony.js` | The nest: where every room, tunnel and pocket goes, and how far each has been dug |
| `src/works.js` | Who digs it: digging crews, scouts and trails, strollers, and pushing the border |
| `src/carve.js` | The second pen: turns each drawing into a shape. Runs in a worker of its own |
| `src/light.js` | The light: keeps the shapes, and the shader that lights them |
| `src/dust.js` | The crowd: up to two million bugs, moved and drawn on the graphics card |
| `src/field.js` | The swarm: who goes where, how they walk, and what they eat |
| `src/camera.js` | Zooming and looking around |
| `src/app.js`, `src/style.css` | The totals, the eggs and the Hive drawer |

## Licence

GPL-3.0, like the original. Changed from the original in December 2026. The embedded font is a subset of Mona Sans, renamed as its licence asks: see `src/fonts/LICENSE.txt`.
