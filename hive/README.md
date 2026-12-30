# Swarm to Scale

A fork of [Swarm Simulator](https://github.com/swarmsim/swarm) by Evan Rosson. It is the same idle game underneath, but the screen is the swarm.

Black bugs crawl over one flat colour, forage and hunt by themselves. The newest kind of creature is drawn largest and every older kind half the size of the next, so each time something bigger hatches the view pulls back and yesterday's giants turn into ants.

It is strictly an idle game. Nothing rewards you for keeping it open: the swarm on screen is a picture of the numbers, and touching it does nothing but make the bugs curious.

## A check-in

| | |
|---|---|
| **Coming back** | The time you were away plays as a few seconds of growing. |
| **Finds** | Scouts bring something back every four hours and hold up to three. Each is worth an hour of what it holds. |
| **Eggs** | Tap a creature to hatch as many as you can afford. Undo works for 30 seconds. |
| **Evolve** | Buys every upgrade you can afford. |
| **The egg in the middle** | Your next, bigger creature, and how long until it is ready. |
| **Hive** | The full list: exact amounts, single upgrades, spells, mutations, automatic hatching and ascending. |

Also new: adaptations (one of three perks at a million meat and every thousandfold after), a choice of three worlds when you ascend, and creatures and upgrades that can buy themselves.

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
| `src/bugs.js` | Every creature, drawn from a few shapes |
| `src/field.js` | The swarm: how it moves, eats and grows |
| `src/app.js`, `src/style.css` | The totals, the eggs and the Hive drawer |

## Licence

GPL-3.0, like the original. Changed from the original in December 2026. The embedded font is a subset of Mona Sans, renamed as its licence asks: see `src/fonts/LICENSE.txt`.
