# Swarm to Scale

A fork of [Swarm Simulator](https://github.com/swarmsim/swarm) by Evan Rosson: the same engine behind a simpler, faster page, with one graphic that shows the swarm growing.

**The graphic.** Each kind of creature is a ribbon wound around your meat, and every full lap means ten times as many. New kinds wind on outside the old ones, so it starts as one short arc and ends as a dense disc. Tap a ribbon to open that creature.

## What changed

| | |
|---|---|
| **One list** | One line per creature: how many, what they make, and a button that fills up until you can afford the next one. Creatures more than six steps down fold away. |
| **1, 25% or Max** | Pick once and every button follows. |
| **Adaptations** | At a million meat, and every thousandfold after that, choose one of three perks. They last until you leave the world. |
| **Worlds** | Ascending offers three planets. Harsher ones give more mutagen. |
| **Automatic** | Creatures you have 100 of can hatch themselves, and upgrades can buy themselves. |
| **Under the hood** | No page framework, analytics, accounts or network. One self-contained file, plain canvas 2D. |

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
| `src/rules.js` | Adaptations, worlds and automatic hatching |
| `src/growth.js` | The graphic |
| `src/app.js`, `src/style.css` | The page |

## Licence

GPL-3.0, like the original. Changed from the original in December 2026. The embedded font is a subset of Mona Sans, renamed as its licence asks: see `src/fonts/LICENSE.txt`.
