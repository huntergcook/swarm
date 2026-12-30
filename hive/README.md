# Swarm to Scale

A fork of [Swarm Simulator](https://github.com/swarmsim/swarm) by Evan Rosson, rebuilt around one idea: **1 meat is 1 gram.**

Every creature costs creatures from the tier below, so each one has a weight hidden in the original cost table. A greater queen comes to about two Eiffel Towers. A hive empress comes to about three Earths. A hive neuron comes to about one Milky Way. The game is now a single continuous zoom from a leaf to the multiverse, and every creature sits at the scale it really weighs.

## What changed

| | |
|---|---|
| **View** | WebGL 2. Procedural worlds for 22 scales, thousands of creatures, and territory that visibly eats the ground at the scale it covers. |
| **Hatching** | Press and hold a creature. The longer you hold, the more of what you can afford goes in. |
| **Hunts** | Real things drift past, sized to your swarm. Eating one pays its actual weight and starts a frenzy. |
| **Museum** | The first of each thing you eat is kept forever and strengthens every later run. |
| **Adaptations** | Outgrow something famous and choose one of three. They last until you leave the world. |
| **Worlds** | Ascending offers three planets. Harsher ones wake more mutagen. |
| **Instincts** | Creatures and upgrades that look after themselves. |
| **Under the hood** | No page framework, no 60-times-a-second digest, no analytics, no accounts, no network. One self-contained file. |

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
| `src/rules.js` | Hunts, frenzy, adaptations, worlds, museum, instincts |
| `src/scale.js` | Weights, and every real-world comparison |
| `src/glsl.js` | The worlds (one small program each, compiled in the background), the creatures' shader and the screen effects |
| `src/world.js` | Camera, zoom and drawing |
| `src/art.js`, `src/refs.js` | Creatures and real things, all drawn in code |
| `src/audio.js` | Sound, all synthesised |
| `src/ui.js`, `src/main.js`, `src/play.js` | Controls, and the bridge to the engine |

## Licence

GPL-3.0, like the original. Changed from the original in December 2026. The embedded fonts, Grenze and Asap Condensed, are under the SIL Open Font License.
