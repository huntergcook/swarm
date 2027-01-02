// One page with everything in it: node build.mjs [--dev] [--out folder] [--site]
// --site adds what lets it go on a home screen and open without a connection.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; const HERE = path.dirname(fileURLToPath(import.meta.url)), HIVE = path.join(HERE, '../hive'), esbuild = createRequire(path.join(HIVE, 'package.json'))('esbuild'); const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }, dev = process.argv.includes('--dev'), site = process.argv.includes('--site'), OUT = path.resolve(arg('--out') || path.join(HERE, 'dist')), rd = (...p) => fs.readFileSync(path.join(...p), 'utf8');
export async function build() {
  const r = await esbuild.build({ entryPoints: [path.join(HERE, 'src/app.js')], bundle: true, write: false, format: 'iife', minify: !dev, target: 'es2020', legalComments: 'none' }), js = r.outputFiles[0].text, font = fs.readFileSync(path.join(HIVE, 'src/fonts/swarm-sans.woff2')).toString('base64'), v = Date.now();
  const css = `@font-face{font-family:"Swarm Sans";font-weight:400 800;font-stretch:75% 100%;src:url(data:font/woff2;base64,${font}) format("woff2")}\n${rd(HERE, 'src/style.css')}`;
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Swarm to Scale II</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="A nest of insects that lives by itself. Leave them something now and then, and see what they become.">
<meta name="theme-color" content="#f2b632">${site ? '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png">' : ''}<meta name="apple-mobile-web-app-title" content="Swarm II">
<style>${css}</style></head>
<body>
<!-- Swarm to Scale II. GPL-3.0. It stands on Swarm to Scale, a fork of Swarm Simulator by Evan Rosson. Source: https://github.com/huntergcook/swarm -->
<script>window.SWARM_BUILT=${v}</script>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>${site ? `\n<script>${rd(HIVE, 'web/update.js')}</script>` : ''}
</body></html>
`);
  if (site) { for (const f of fs.readdirSync(path.join(HERE, 'web'))) if (f !== 'sw.js') fs.copyFileSync(path.join(HERE, 'web', f), path.join(OUT, f)); fs.writeFileSync(path.join(OUT, 'sw.js'), rd(HERE, 'web/sw.js').replace('VERSION', v)); }
  console.log(`${path.relative(process.cwd(), OUT)}/index.html  ${(js.length / 1024).toFixed(0)} KB of script`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await build();
