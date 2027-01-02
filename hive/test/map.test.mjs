// Maps are made up on the spot, a different one for every swarm and every world. Whatever comes out: all the rooms are there, and nothing overlaps anything, even with every room at its largest.
// SEEDS=500 node --test test/map.test.mjs tries a great many more of them.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/colony.js'), 'utf8'), ctx = { clamp: (v, a, b) => Math.min(b, Math.max(a, v)), CHAIN: [], ARMY: [] }; vm.runInNewContext(src + ';Object.assign(globalThis,{layout,mapOf,NEST,DEN,TOP,girth,sizes,curve,Colony})', ctx);
const { layout, mapOf, NEST, DEN, TOP, girth, sizes, curve, Colony } = ctx, wall = Colony.prototype.wall, dist = Math.hypot;
const SEEDS = +process.env.SEEDS || 14, some = Array.from({ length: SEEDS }, (_, i) => mapOf(1.69e12 + i * 7654321987, i % 7));
for (const [seed, roof] of [...some.map(s => [s, null]), ...some.slice(0, Math.ceil(SEEDS / 2)).map(s => [s, TOP])]) test(`map ${seed}${roof === null ? '' : ' from the side'}`, () => {
  const p = layout(seed, roof), again = layout(seed, roof), all = [...p.rooms.values()].map(c => ({ ...c, out: Math.max(...Array.from({ length: 180 }, (_, i) => wall({ dug: c.form.map(k => k * c.r) }, i / 180 * 6.2832))) * 1.02 + 4 })); assert.equal(JSON.stringify([...p.rooms]), JSON.stringify([...again.rooms]), 'the same every time');
  for (let i = 0; i < 20; i++) assert.ok(p.rooms.has('c' + i), 'room for creature ' + i); for (let i = 0; i < 11; i++) assert.ok(p.rooms.has('a' + i), 'room for soldier ' + i); assert.equal(p.old.length, 9); assert.ok(all.length >= 48);
  for (const a of all) { assert.ok(dist(a.x, a.y) > DEN + a.out, `${a.key} keeps off the egg, even when that has grown`); if (roof !== null) assert.ok(a.y - a.out > roof, `${a.key} is under the surface`); for (const b of all) if (a !== b) assert.ok(dist(a.x - b.x, a.y - b.y) > a.out + b.out, `${a.key} and ${b.key} are apart`); for (const o of p.old) assert.ok(dist(a.x - o.x, a.y - o.y) > a.out + 20, `${a.key} is not on top of something buried`); for (const o of p.stones) assert.ok(dist(a.x - o.x, a.y - o.y) > a.out + o.r, `${a.key} goes round the stones`); }
  const paths = [...all.map(c => ({ c, w: c.w, pts: Array.from({ length: 41 }, (_, i) => curve(c, i / 40)) })), ...p.links.map(l => { const b = p.rooms.get(l.a); return { c: { key: l.a + '-' + l.b, of: l.b, from: l.a }, w: l.w, pts: Array.from({ length: 41 }, (_, i) => curve({ x: b.x, y: b.y, qx: l.qx, qy: l.qy, ex: l.x, ey: l.y }, i / 40)) }; })]; assert.ok(p.links.length > 2, 'some neighbours dig through to each other');
  for (const { c, w, pts } of paths) for (const [x, y] of pts) for (const b of all) if (b.key !== c.key && b.key !== c.of && b.key !== c.from) assert.ok(dist(b.x - x, b.y - y) > b.out + w / 2, `the way to ${c.key} keeps clear of ${b.key}`);
  for (const a of paths) for (const b of paths) if (a.c.key < b.c.key) for (const [x, y] of a.pts) { const inside = k => { const r = p.rooms.get(k); return r && dist(r.x - x, r.y - y) < r.p; }; if (inside(a.c.key) || inside(a.c.of) || inside(a.c.from) || dist(x, y) < DEN) continue; for (const [u, v] of b.pts) assert.ok(dist(x - u, y - v) > (a.w + b.w) / 2, `${a.c.key} and ${b.c.key} do not cross`); }
});
// Bigger creatures live in bigger rooms, further out, so the land has to grow for every one of them.
test('room to grow', () => {
  for (const seed of some) { const p = layout(seed, null), r = i => p.rooms.get('c' + i), out = i => Math.max(...Array.from({ length: i + 1 }, (_, j) => dist(r(j).x, r(j).y) + r(j).p)); for (let i = 0; i < 20; i++) assert.ok(r(i).r > girth(i) * 1.8, `map ${seed}: room ${i} holds a few of them`); assert.ok(r(19).r > r(5).r * 1.5 && r(11).r > r(1).r * 1.2, 'rooms get bigger'); for (const [a, b] of [[2, 9], [9, 19]]) assert.ok(out(b) > out(a) * 1.05, `map ${seed}: the land is larger with ${b} kinds than with ${a}`); }
});
// And how one is dug: never past its plan, never by itself, and found again as it was left.
test('digging', () => {
  const ctx2 = { ...ctx, CHAIN: ['drone', 'queen', 'nest'], ARMY: ['swarmling'] }; vm.runInNewContext(src + ';Object.assign(globalThis,{Colony})', ctx2);
  const kinds = [{ name: 'drone', need: 80 }, { name: 'queen', need: 50 }], c = new ctx2.Colony(); c.chart(1.7e12, 0, null); for (let i = 0; i < 400; i++) c.update(0.1, kinds, [], false);
  const room = () => c.rooms.get('c0'); assert.equal(room().k, 0, 'nobody dug, so there is no tunnel'); assert.ok(!c.rooms.has('c1') || c.rooms.get('c1').k === 0);
  room().k = 1; for (let i = 0; i < 4000; i++) c.bite(room(), i * 0.7, 0.4); c.update(0.1, kinds, [], false); const q = room(); q.dug.forEach((d, i) => assert.ok(d <= q.to * q.form[i] + 1e-3, 'no further than planned')); assert.ok(q.r > 20 && q.r <= q.full);
  const text = c.keep(), again = new ctx2.Colony(); again.chart(1.7e12, 0, null); const away = again.recall(text); assert.ok(away > 0); again.update(0.05, kinds, [], true); const w = again.rooms.get('c0'); assert.ok(Math.abs(w.r - q.r) < 2, `found as it was left: ${w.r} for ${q.r}`); again.pass(3600); assert.ok(w.r >= q.r, 'and dug on while nobody looked');
});
// Soldiers may live behind the room of a creature that is yet to come, or behind soldiers nobody ever bought. They get a home all the same.
test('a home for everybody', () => {
  const C = ctx.CHAIN, A = ctx.ARMY, had = [C.slice(), A.slice()]; C.length = A.length = 0; for (let i = 0; i < 20; i++) C.push('C' + i); for (let i = 0; i < 11; i++) A.push('A' + i);
  try { for (const roof of [null, TOP]) some.forEach((_, n) => { const c = new Colony(); c.chart(1.69e12 + n * 7654321987, n % 7, roof); const last = n % 20, who = [...C.slice(0, last + 1).map(name => ({ name, need: 60 })), ...A.filter((_, i) => i <= last && (n * 7 + i * 5) % 3).map(name => ({ name, army: true, need: 40 }))]; c.update(0.05, who, [], true); c.update(0.05, who, [], true); for (const k of who) { const r = c.room(k.name); assert.ok(r, `${k.name} has a room in map ${n}`); let q = r; for (let i = 0; q.of; i++) { q = c.rooms.get(q.of); assert.ok(q && q.k >= 1 && i < 40, `${k.name} can get there`); } } }); } finally { C.length = A.length = 0; C.push(...had[0]); A.push(...had[1]); }
});

test('every kind is a little bigger than the one before, and nobody changes size because something hatched', () => {
  let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const army of [false, true]) for (let t = 0; t < 400; t++) {
    const top = 1 + Math.floor(rnd() * (army ? 11 : 19)), gap = 1 + rnd() * 20, l = Array.from({ length: top }, (_, i) => ({ i, laps: Math.max(0.3, (top - i) * gap * (0.5 + rnd())) })), s = sizes(l, army);
    s.forEach((v, i) => { assert.ok(v > 3 && v < girth(19)); if (i) assert.ok(v / s[i - 1] > 1.03 && v / s[i - 1] < 1.43, `${i} of ${top}: ${v / s[i - 1]}`); });
    assert.deepEqual(sizes([...l, { i: top, laps: 0.3 }], army).slice(0, top).map(v => +v.toFixed(6)), s.map(v => +v.toFixed(6)).slice()); // one more at the end, and the rest stay as they are
    const more = sizes(l.map(q => ({ ...q, laps: q.laps + 1 })), army); more.forEach((v, i) => assert.ok(v <= s[i] * 1.0001 && v >= s[i] * 0.95)); // ten times as many of everything: at most a twentieth finer
  }
});

const organs = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/organs.js'), 'utf8'); vm.runInNewContext(organs.slice(organs.indexOf('const DIGS'), organs.indexOf('const golden')) + ';globalThis.DIGS = DIGS;', ctx);
test('every kind of hive has a map of its own, with everything on it and nothing in the way of anything else', () => {
  const shape = {}; for (const k of Object.keys(ctx.DIGS)) for (let w = 0; w < 4; w++) { const P = layout(mapOf(1.7e12 + w * 7.7e9, w), null, ctx.DIGS[k]), l = [...P.rooms.values()], chain = l.filter(c => c.kind === 'chain'); assert.equal(chain.length, 20, `${k} ${w}: ${chain.length} rooms`); assert.ok(l.length > 48, `${k} ${w}: ${l.length}`);
    for (let i = 0; i < l.length; i++) { assert.ok(dist(l[i].x, l[i].y) > DEN + l[i].p, 'clear of the egg'); for (let j = 0; j < i; j++) assert.ok(dist(l[i].x - l[j].x, l[i].y - l[j].y) > l[i].p + l[j].p, `${k} ${w}: ${l[i].key} and ${l[j].key}`); for (const q of l[i].pts) for (const o of l) if (o !== l[i] && o.key !== l[i].of) assert.ok(dist(o.x - q[0], o.y - q[1]) > o.p, `${k} ${w}: the way to ${l[i].key} goes through ${o.key}`); }
    let xx = 0, yy = 0, xy = 0; for (const c of chain) { xx += c.x * c.x; yy += c.y * c.y; xy += c.x * c.y; } const d = Math.sqrt((xx - yy) ** 2 + 4 * xy * xy), long = Math.sqrt((xx + yy + d) / (xx + yy - d)); (shape[k] = shape[k] || []).push([long, Math.max(...chain.map(c => dist(c.x, c.y)))]); }
  const mean = (k, i) => shape[k].reduce((a, q) => a + q[i], 0) / shape[k].length; assert.ok(mean('march', 0) > mean('garden', 0) * 1.2, `a march is long: ${mean('march', 0)} to ${mean('garden', 0)}`); assert.ok(mean('signal', 1) > mean('brood', 1), 'and a signal spread out');
});
