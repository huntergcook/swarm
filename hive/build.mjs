// Builds the game into one self-contained page: the original engine (CoffeeScript, untouched) plus the new view and rules.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild'; const require = createRequire(import.meta.url), CS = require('coffee-script');
const HERE = path.dirname(fileURLToPath(import.meta.url)), UP = path.join(HERE, '../swarmsim-coffee/app'), DIST = path.join(HERE, 'dist'); const rd = (...p) => fs.readFileSync(path.join(...p), 'utf8'), nm = (p) => rd(path.dirname(require.resolve(p.split('/')[0].startsWith('@') ? p : p.split('/')[0] + '/package.json')), p.split('/').slice(1).join('/'));
const VENDOR = ['angular/angular.js', 'lodash/lodash.js', 'decimal.js/decimal.js', 'moment/moment.js', 'moment-duration-format/lib/moment-duration-format.js', 'lz-string/libs/lz-string.js', 'seedrandom/seedrandom.js', 'swarm-numberformat/dist/swarm-numberformat.js'];
const ENGINE = ['services/session', 'services/spreadsheet', 'filters/bignum', 'services/spreadsheetutil', 'services/unit', 'services/game', 'services/options', 'services/upgrade', 'services/util', 'services/effect', 'services/command', 'services/statistics', 'services/achievement', 'services/tab', 'services/seedrand', 'services/backfill', 'services/parsenumber', 'filters/moment', 'directives/cost', 'directives/description', 'directives/tutorial', 'directives/crystaltimer'];
const VIEW = ['life', 'rules', 'bugs', 'colony', 'camera', 'dust', 'field', 'app'];
function engine() {
  const data = rd(HERE, '../tables/src/spreadsheet/original-data.json'); const tpl = {}; for (const k of ['unit', 'upgrade']) for (const f of fs.readdirSync(path.join(UP, 'views/desc', k))) tpl[`views/desc/${k}/${f}`] = rd(UP, 'views/desc', k, f);
  return [...VENDOR.map(nm), rd(HERE, 'engine/host.js'), `angular.module('swarmSpreadsheetPreload2',[]).value('spreadsheetPreload-v0.2',${data});`, ...ENGINE.map(f => CS.compile(rd(UP, 'scripts', f + '.coffee'))), `angular.module('swarmApp').run(['$templateCache',(c)=>{const t=${JSON.stringify(tpl)};for(const k in t)c.put(k,t[k])}]);`].map(s => s + '\n;').join('\n');
}
const view = () => `(function(){'use strict';\n${VIEW.map(f => rd(HERE, 'src', f + '.js')).join('\n')}\n})();`;
const css = () => `@font-face{font-family:"Swarm Sans";font-weight:400 800;font-stretch:75% 100%;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(HERE, 'src/fonts/swarm-sans.woff2')).toString('base64')}) format("woff2")}\n${rd(HERE, 'src/style.css')}`;
const page = (e, v) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Swarm to Scale</title>
<meta name="claude:search" content="An idle incremental game about a growing swarm of insects, made for quick check-ins. Black bugs crawl over a flat coloured screen, forage and hunt by themselves, and an egg in the middle shows when the next bigger creature will be ready. Tap eggs to hatch and evolve. A fork of Swarm Simulator.">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="An idle game about a growing swarm. Check in, hatch, evolve, leave it to grow.">
<style>${css()}</style></head>
<body>
<!-- Swarm to Scale is a fork of Swarm Simulator by Evan Rosson, GPL-3.0. Source: https://github.com/huntergcook/swarm -->
<script>${e.replace(/<\/script/gi, '<\\/script')}</script>
<script>${v.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>
`;
async function build() {
  const t = Date.now(); fs.mkdirSync(DIST, { recursive: true }); const e = engine(); fs.writeFileSync(path.join(DIST, 'engine.js'), e); if (process.argv.includes('--engine-only')) { fs.writeFileSync(path.join(DIST, 'rules.js'), rd(HERE, 'src/rules.js')); return; }
  const v = view(), // the engine is wired by argument names, so its identifiers have to survive
  min = async (s, names) => (await esbuild.transform(s, { minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: !names, target: 'es2020', legalComments: 'none' })).code; const dev = process.argv.includes('--dev'); const html = page(dev ? e : await min(e, true), dev ? v : await min(v)); fs.writeFileSync(path.join(DIST, 'index.html'), html); console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB  in ${Date.now() - t} ms`);
}
await build();
if (process.argv.includes('--serve')) { const port = 8124; http.createServer((q, r) => { if (q.url === '/v') { r.end(String(fs.statSync(path.join(DIST, 'index.html')).mtimeMs)); return; } r.setHeader('content-type', 'text/html'); r.end(rd(DIST, 'index.html')); }).listen(port, () => console.log(`http://localhost:${port}`)); let q = 0; for (const d of ['src', 'engine']) fs.watch(path.join(HERE, d), () => { clearTimeout(q); q = setTimeout(() => build().catch(e => console.error(e.message)), 120); }); }
