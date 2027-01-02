// The page's side of the parts that open one at a time: what is going on, the diary, the worlds you left,
// energy and spells, and the small views and switches. Kept apart from app.js so any of it can go.

const nightAt = (d) => { const t = d.getHours() + d.getMinutes() / 60; return t >= 21 || t < 5 ? 1 : t >= 19 ? (t - 19) / 2 : t < 7 ? 1 - (t - 5) / 2 : 0; };
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('swarm-to-scale:' + k); if (v === null) localStorage.removeItem('swarm-to-scale:' + k); else localStorage.setItem('swarm-to-scale:' + k, v); } catch (e) { } return null; };

const LOOK_NOW = (v => v === null || isNaN(v) || v === '' ? null : clamp(+v, 0, 7))(new URLSearchParams(location.search).get('look'));
Object.assign(App.prototype, {
  partNames() { return PARTS; },
  // ---- names
  strainOf(k, n) { const army = ARMY.includes(n), s = STRAINS[k] || RARE[k]; return { n: army && s.army || s.n, t: army && s.ta || s.t }; },
  // two strains in one creature have a name of their own
  crossed(n) { const l = this.R.strains(n); return this.R.P.has('hybrid') && l.length > 1 ? HYBRIDS[l.slice().sort().join(' ')] || null : null; },
  times(by) { if (!by) return ''; const x = +by; return isFinite(x) && x < 1000 ? `${+x.toFixed(x < 10 ? 2 : x < 100 ? 1 : 0)}×` : `${this.num(by)}×`; },
  span(ms) { return this.soon(Math.max(1, ms / 1000)); },
  ago(t) { const s = (this.R.P.now() - t) / 1000; return s < 90 ? 'Just now' : s < 5400 ? `${Math.round(s / 60)} minutes ago` : s < 86400 ? `${Math.round(s / 3600)} hour${s < 5400 * 1 ? '' : 's'} ago` : s < 172800 ? 'Yesterday' : `${Math.round(s / 86400)} days ago`; },
  // "2.4× the territory if you hatch 1,123"
  worthText(n) { const w = this.R.worth(n); if (!w || !w.by || this.times(w.by) === '1×') return ''; const p = w.makes, what = p === 'territory' ? 'the territory' : p === 'meat' ? 'the meat' : `as many ${this.plural(p)}`; return `${this.times(w.by)} ${what} a second if you hatch ${this.num(w.many)}.`; },

  // ---- what the ground should show
  // ?look=5 in the address shows the game as it will look later on, without changing anything
  setting() {
    const P = this.R.P, s = P.s, st = this.R.st, now = P.now(), has = k => P.has(k), f = this.field, halls = has('chamber') ? s.rooms.map(r => ({ k: r.k, by: r.by })) : [], nexus = +this.unit('nexus').count() || 0, first = this.owned('drone') ? 'drone' : null; if (nexus && first) halls.push({ k: 'nexus', by: first, n: nexus });
    const log = this.R.land(), next = BURIED[s.dug], from = s.dug ? BURIED[s.dug - 1].at : 0, rv = s.rival, g = s.giant;
    if (!st.founded) { const d = +new Date(this.g.session && this.g.session.state && this.g.session.state.date && this.g.session.state.date.started); st.founded = d > 1e12 && d < now ? d : now; }
    if (f.extra.world !== undefined && f.extra.world !== st.trips) { f.remember(); f.settled = false; } // another world has another nest
    f.extra = {
      hatch: +this.g.upgrade('hatchery').count() || 0, mounds: +this.g.upgrade('expansion').count() || 0, bands: +this.g.upgrade('achievementbonus').count() || 0, spots: ['hatchery', 'bat', 'clone', 'swarmwarp', 'rush', 'each', 'freq', 'nexus', 'army', 'meat'].filter(k => +(this.g.upgrade('mutate' + k) || { count: () => 0 }).count() > 0).length, cocoons: (c => c > 0 ? clamp(c / (c + (+this.unit('larva').count() || 1)), 0.08, 0.6) : 0)(+this.unit('cocoon').count() || 0),
      hours: Math.max(0, now - st.founded) / 36e5, world: st.trips, land: +new Date((this.g.session.state.date || {}).started || st.founded || 0),
      night: has('night') ? (this._night != null ? this._night : nightAt(this.g.now)) : 0, ground: has('ground') ? st.trips % 6 : 0, rings: has('rings') ? st.days : 0, dug: has('buried') ? s.dug : 0, buried: has('buried') ? s.dug + (next ? clamp((log - from) / (next.at - from) * 2 - 1, 0, 0.6) : 0) : 0, sleeper: has('sleeper') ? s.shown : 0,
      rival: has('rival') && rv ? { side: rv.side, line: rv.line, skin: `${ARMY[clamp(ARMY.filter(n => this.owned(n)).length - 1, 0, 9)]}~${rv.strain}` } : null, giant: has('giant') && g ? { bug: g.bug, side: g.side, wide: g.wide, will: g.will, part: clamp((now - g.from) / (g.to - g.from), 0, 1) } : null,
      pale: has('pale') && s.pale && !s.pale.seen ? s.pale : null, halls, guest: has('guest') && s.guest ? GUESTS[s.guest.k].bug : null, strays: has('hidden') ? Object.keys(s.strays) : [], queen: has('matriarch') && s.queen ? { scars: s.queen.scars } : null, season: has('season') ? Math.floor(now / 6048e5) % 4 : null, close: has('close'), look: LOOK_NOW ?? P.look(),
    };
    const look = [f.depth(), f.extra.night.toFixed(2), f.extra.ground, f.extra.rings, f.extra.dug, f.extra.buried.toFixed(2), f.extra.sleeper.toFixed(2), f.extra.mounds, halls.map(q => q.k + (q.n || '')).join(), this.kin ? [...this.kin.values()].map(k => k.twins).join() : ''].join('|'); if (look !== this._ground2) { this._ground2 = look; f.staleLand = f.staleDug = true; }
    if (has('form') && !f.form && f.dust.ok && this.stage > 1 && !this.replay && now - s.formed > 3 * 3600e3 && f.t > 25) { s.formed = now; f.form = { shape: Math.floor(Math.random() * 5), t: 0, k: 0 }; }
    if (this.hum) this.hum.tune(this.R.far(), g || this.replay ? 1 : 0);
  },

  // ---- what you are saving up for, in a row under your larvae and territory: a nexus and its energy, and the two
  // upgrades that bring more larvae. All three are the same button: a picture, a few words, and how far along it is.
  perkList() {
    const make = (face, tap) => { const i = h('i'), t = h('span'), d = h('u', { hidden: true }), c = this.pic(face, 24), b = h('button', { class: 'perk', hidden: true, onclick: tap }, i, c, t, d); return { b, i, t, d }; }, e = make('moth', () => this.powerSheet()); this.powerB = e.b; this.powerI = e.i; this.powerT = e.t; this.powerD = e.d;
    this.more = { hatchery: make('@hatchery', () => this.expand('hatchery')), expansion: make('@mound', () => this.expand('expansion')) }; return [this.more.hatchery.b, this.more.expansion.b, e.b];
  },
  paintMore() {
    for (const n in this.more) { const p = this.g.upgrade(n), r = this.more[n], can = p.isVisible() && p.isCostMet(), part = can ? 1 : p.isVisible() ? this.part(p.totalCost()) : 0, on = p.isVisible() && !this.R.hushed(n) && (p.count().greaterThan(0) || part > 0.1); show(r.b, on); if (!on) continue; const k = can ? this.D.max(1, this.R.easyCount(p)) : null, one = !k || k.equals(1), word = n === 'hatchery' ? (one ? 'hatchery' : 'hatcheries') : one ? 'expansion' : 'expansions'; say(r.t, can ? `+${this.num(k)} ${word}` : `${cap1(word)} ${Math.floor(part * 100)}%`); r.i.style.width = `${Math.round(clamp(part, 0, 1) * 100)}%`; r.b.classList.toggle('full', can); }
  },
  // ready: buy it there and then. Not yet: say what it is for.
  expand(n) {
    const p = this.g.upgrade(n); if (!p.isCostMet()) { this.larvaSheet(); return; } const k = this.D.max(1, this.R.easyCount(p)), was = p.count(); this.do(() => this.cmd.buyUpgrade({ upgrade: p, num: k })); const got = p.count().minus(was); if (got.lessThan(1)) return;
    const [q, per] = this.rate(this.unit('larva').velocity(), {}); this.toast(`+${this.num(got)} ${n === 'hatchery' ? (got.equals(1) ? 'hatchery' : 'hatcheries') : got.equals(1) ? 'expansion' : 'expansions'}`, ['Undo', () => this.undo()], 5000, `Larvae now come at ${this.clean(q)} ${this.a(per)}`);
  },
  larvaSheet() {
    const now = h('p'), rows = h('div'); this.sheet('More larvae', now, h('p', { text: 'Hatcheries each bring the same number again, and cost meat. Expansions make all of them 10% faster, and cost territory. You can see both on the ground: a brood cell by your larvae for a hatchery, a mound on your border for an expansion.' }), rows);
    const live = this.live = () => { const [q, per] = this.rate(this.unit('larva').velocity(), {}); say(now, `Everything hatches from larvae. Yours come at ${this.clean(q)} ${this.a(per)}.`); this.place(rows, ['hatchery', 'expansion', 'achievementbonus'].map(n => this.g.upgrade(n)).filter(p => p.isVisible()).map(p => this.upgradeRow(p, 'larva:'))); }; live();
  },

  // ---- energy, and everything it leads to
  paintPower() {
    this.paintMore(); const e = this.unit('energy'), next = this.nextNexus(), on = this.owned('nexus') || (next && (next.isVisible() || this.R.many('meat', 1e10))); show(this.powerB, on); if (!on) return; const have = this.owned('nexus'), cap = e.capValue(); let part = 0, text;
    if (have) { part = cap ? +e.count().dividedBy(cap) || 0 : 0; text = `${this.num(e.count())} energy`; } else { const can = next.isVisible() && next.isCostMet(); part = can ? 1 : next.isVisible() ? this.part(next.totalCost()) : 0; text = can ? 'Nexus ready' : part ? `Nexus ${Math.floor(part * 100)}%` : 'Nexus'; }
    const buy = next && next.isVisible() && next.isCostMet(), spell = have && this.spells().some(p => p.isCostMet()); say(this.powerT, text); this.powerI.style.width = `${Math.round(clamp(part, 0, 1) * 100)}%`; show(this.powerD, buy); this.powerB.classList.toggle('full', !!spell && part > 0.98);
  },
  nextNexus() { for (let i = 1; i <= 5; i++) { const p = this.g.upgrade('nexus' + i); if (p.count().lessThan(1)) return p; } return null; },
  spells() { return this.upgradesOf('energy').filter(p => p.type.class === 'ability'); },
  powerSheet() {
    const bar = h('div', { class: 'gauge' }, h('i')), now = h('p'), nx = h('div'), nxT = h('p'), sp = h('div'), spT = h('h3', { text: 'Spells' }), spN = h('p', { text: 'Each cast tires your swarm: the next one of the same spell costs half as much again, until it has rested.' }), more = h('div'), soT = h('h3', { text: 'Song' }), soN = h('p'), so = h('div', { class: 'seg' }, Object.keys(SONGS).map(k => h('button', { text: SONGS[k].n, 'data-k': k, onclick: () => { this.R.touch(); this.R.sing(k); this.wait = {}; this.sample(); live(); } })));
    this.sheet('Nexus and energy', now, bar, h('h3', { text: 'Nexus' }), nxT, nx, soT, soN, so, spT, spN, sp, more);
    const live = this.live = () => {
      const e = this.unit('energy'), n = +this.unit('nexus').count() || 0, cap = e.capValue(), v = e.velocity(), next = this.nextNexus(); show(bar, n); if (n && cap) bar.firstChild.style.width = `${Math.min(100, 100 * (+e.count().dividedBy(cap) || 0))}%`;
      const [q, per] = this.rate(v, {}), full = cap && v.greaterThan(0) && e.count().lessThan(cap) ? this.soon(+cap.minus(e.count()).dividedBy(v)) : ''; say(now, n ? `${this.num(e.count())} of ${this.num(cap)} energy, ${this.clean(q)} more ${this.a(per)}.${full ? ` Full in ${full}.` : cap && !e.count().lessThan(cap) ? ' That is all you can hold, so spend some.' : ''}` : 'Energy pays for spells: a rush of larvae, a copy of your army, a skip ahead in time. A nexus makes it.');
      say(nxT, n >= 5 ? 'You have all five.' : `You have ${n ? `${n} of 5` : 'none yet'}. Each one makes energy, holds more of it and brings new spells.${next && !next.isVisible() ? ' The next one shows itself once you have enough meat.' : ''}`); this.place(nx, next && next.isVisible() ? [this.upgradeRow(next, 'power:')] : []);
      const sings = this.R.canSing(), song = this.R.song(); for (const q of [soT, soN, so]) show(q, sings); if (sings) { say(soN, song === 'none' ? `It goes on until you change it, and takes ${Math.round(SONG_TAKES * 100)}% of your energy. Each nexus is another voice.` : `${SONGS[song].t(this.R.voices())} It takes ${Math.round(SONG_TAKES * 100)}% of your energy.`); for (const b of so.children) b.setAttribute('aria-pressed', String(b.dataset.k === song)); }
      const l = n ? this.spells() : []; show(spT, l.length); show(spN, l.length); this.place(sp, l.map(p => this.upgradeRow(p, 'power:'))); this.place(more, n ? this.crystalRow('power:') : []);
    }; live();
  },

  // ---- tapping things on the ground
  tapped(p) {
    if (performance.now() - (this.shutAt || -1e9) < 500) return;
    if (document.body.classList.contains('still')) { this.still(false); return; } const it = this.field.at(p); if (!it || !it.what) return;
    if (it.what === 'pale') { if (this.R.P.spot()) this.woke({ kind: 'part', h: 'You found it', n: 'The pale one', t: 'The food chain makes 10% more, in every world.' }); return; }
    clearTimeout(this._tap); this._tap = setTimeout(() => { if (this.dialog.open) return; this.unpeek(); if (it.what === 'giant') this.giantSheet(); else if (it.what === 'hall' && it.k === 'nexus') this.powerSheet(); else if (it.what !== 'buried') this.swarmSheet('now'); }, 330);
  },
  // what the note says about anything that is not an ordinary creature: title, tag, lines
  oddText(it) {
    const P = this.R.P, s = P.s, r = s.rival, g = s.giant;
    if (it.what === 'rival' && r) return [r.name, r.old ? 'An old swarm of yours' : 'Rival colony', this.rivalText()]; if (it.what === 'giant' && g) return ['A giant', `${this.span(g.to - P.now())} left`, [g.will === 'hunt' ? 'Your swarm is bringing it down.' : 'Your swarm is following it, to learn.', 'Tap it to change that.']];
    if (it.what === 'hall') { if (it.k === 'nexus') { const e = this.unit('energy'); return ['Nexus', `${this.num(this.unit('nexus').count())} of 5`, [`${this.num(e.count())} of ${this.num(e.capValue())} energy.`, 'Tap it for spells.']]; } const c = s.rooms.find(q => q.k === it.k); return c ? [CHAMBERS[it.k].n, `Beside the ${this.plural(c.by)}`, [CHAMBERS[it.k].t]] : null; }
    if (it.what === 'buried') return [BURIED[it.i].n, 'Buried', [BURIED[it.i].t, 'The food chain makes 3% more.']]; if (it.what === 'pale') return ['Something white', '', ['Tap it.']];
    if (it.what === 'queen' && s.queen) return [s.queen.name, 'The Matriarch', this.queenText()]; if (it.what === 'guest' && s.guest) return [GUESTS[s.guest.k].n, 'Guests', [GUESTS[s.guest.k].t]]; if (STRAYS[it.what]) return [STRAYS[it.what].n, 'Rare', [STRAYS[it.what].t, 'The food chain makes 5% more.']]; return null;
  },
  rivalText() { const P = this.R.P, r = P.s.rival, rate = P.push(); return [`You hold ${Math.floor(r.line)}% of the ground between you, and gain ${+rate.toFixed(1)}% an hour.`, `At this rate it gives way in ${this.soon((100 - r.line) / rate * 3600)}.`, `Its insects are ${STRAINS[r.strain].n.toLowerCase()}s. ${STRAINS[r.weak].n}s would unsettle it.`]; },
  queenText() { const q = this.R.P.s.queen, l = {}; for (const i of q.traits) l[i] = (l[i] || 0) + 1; return [`${Math.floor((this.R.P.now() - q.born) / 864e5)} days old, ${q.worlds + 1} world${q.worlds ? 's' : ''}, ${q.scars || 'no'} scar${q.scars === 1 ? '' : 's'}.`, `${Object.keys(l).map(i => `${ROYAL[i].n}${l[i] > 1 ? ` ×${l[i]}` : ''}: ${ROYAL[i].t}`).join('. ')}.`]; },

  // ---- what is going on, and what you can set going, in a small panel over the hive
  // One short line each; the ones with a choice to make open up when asked. key, picture, name, line, how far along (0 to 1), buttons, under way
  active() {
    const P = this.R.P, s = P.s, now = P.now(), out = [], add = (k, face, n, t, part, acts, on) => out.push({ k, face, n, t, part, acts: acts || [], on: !!on }), wide = k => this.wide === k, open = (k, n) => [[n, () => { this.wide = k; }]], shut = f => () => { this.wide = null; f(); };
    if (P.has('giant') && s.giant) { const g = s.giant, hunt = g.will === 'hunt'; add('giant', g.bug, 'A giant', `${hunt ? 'Hunting' : 'Following'} it, ${this.span(g.to - now)} left`, (now - g.from) / (g.to - g.from), [[hunt ? 'Follow' : 'Hunt', () => P.decide(hunt ? 'learn' : 'hunt')]], true); }
    if (P.has('goal') && s.goal) { const t = P.goalThing(), w = this.wait.goal && this.wait.goal.text; if (t) add('goal', s.goal.up ? '@up' : s.goal.unit, `Saving for ${s.goal.up ? t.type.label : this.name(s.goal.unit).toLowerCase()}`, w && w !== 'years' ? `Ready in ${w}` : 'Still a long way off', this.part(s.goal.up ? t.totalCost() : t.eachCost()), [['Stop', () => P.setGoal(null)]], true); }
    if (P.has('trek')) { const e = s.trek, n = P.scouts(); if (e) add('trek', this.skin(e.n), 'Expedition', `Back in ${this.span(e.to - now)}`, (now - e.from) / (e.to - e.from), [], true); else if (n) add('trek', this.skin(n), 'Expedition', wide('trek') ? `A tenth of your ${this.plural(n)} go looking for land and relics. They all come back.` : 'Nobody is out', null, wide('trek') ? [4, 12, 24].map(q => [`${q}h`, shut(() => P.send(q))]) : open('trek', 'Send')); }
    if (P.has('rival') && s.rival) { const r = s.rival; add('rival', `swarmling~${r.strain}`, `Rival: ${r.name}`, `You hold ${Math.floor(r.line)}%, ${this.soon((100 - r.line) / P.push() * 3600)} to go`, r.line / 100, [], true); }
    if (P.has('blight') && s.blight) add('blight', this.skin(s.blight.n), 'Blight', `${cap1(this.plural(s.blight.n))} make 30% less`, s.blight.heal, [], true);
    if (this.owned('nexus')) { const e = this.num(this.unit('energy').count()), l = this.spells().filter(p => p.isCostMet()).length; add('spells', 'moth', 'Spells', l ? `${e} energy, enough for ${l}` : `${e} energy, not enough yet`, null, [[l ? 'Cast' : 'See', () => this.powerSheet()]]); }
    if (this.R.canSing()) { const k = this.R.song(); add('song', 'bat', 'Song', wide('song') ? SONGS[k].t(this.R.voices()) : SONGS[k].full, null, wide('song') ? Object.keys(SONGS).map(q => [SONGS[q].n, () => this.R.sing(q), k === q]) : open('song', 'Change')); }
    if (P.has('orders')) { const o = ORDERS[s.order] || ORDERS.none; add('orders', this.skin('queen'), 'Orders', wide('orders') ? o.t : o.n, null, wide('orders') ? Object.keys(ORDERS).map(k => [ORDERS[k].n, () => P.setOrder(k), (s.order || 'none') === k]) : open('orders', 'Change')); }
    return out;
  },
  paintActive() {
    const l = this.active(), n = l.filter(q => q.on).length, box = this.activeE; show(this.activeB, l.length); say(this.activeB, n ? `Active ${n}` : 'Active'); if (!l.length) this.showActive(false); if (box.hidden) return;
    const rows = this.actives || (this.actives = new Map()), signs = l.map(q => [q.k, q.face, q.part === null, this.wide === q.k, ...q.acts.map(a => a[0] + !!a[2])].join('|')), all = signs.join(' '), fill = () => { const keep = l.map((q, at) => {
      const sign = signs[at]; let r = rows.get(q.k); if (!r || r.sign !== sign) {
        const b = h('b'), t = h('span'), i = h('i'), acts = q.acts.map((a, k) => h('button', { text: a[0], ...(a[2] === undefined ? {} : { 'aria-pressed': String(a[2]) }), onclick: () => this.act(q.k, k) })); if (r) r.e.remove();
        rows.set(q.k, r = { b, t, i, sign, e: h('div', { class: 'deed' + (this.wide === q.k ? ' many' : '') }, this.pic(q.face, 30), h('div', {}, b, t), acts.length > 0 && h('div', { class: 'acts' }, acts), q.part !== null && h('div', { class: 'far' }, i)) }); r.e.k = q.k;
      }
      r.acts = q.acts; say(r.b, q.n); say(r.t, q.t); const w = `${Math.round(clamp(q.part || 0, 0, 1) * 1000) / 10}%`; if (r.w !== w) { r.w = w; r.i.style.width = w; } return r.e;
    });
    keep.forEach((e, i) => { if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null); }); while (box.children.length > keep.length) box.lastChild.remove(); };
    if (this.acts_ === all) fill(); else { this.acts_ = all; this.glide(box, fill, { tall: true }); }
  },
  // a button in the panel: the row may be rebuilt by it, so the focus is put back on that row
  act(k, i) {
    const r = this.actives.get(k), held = r.e.contains(document.activeElement); this.R.touch(); r.acts[i][1](); this.wait = {}; this.sample(); this.paintActive(); const e = this.actives.get(k).e; if (this.activeE.hidden || !e.isConnected) return;
    if (this.wide === k) e.scrollIntoView({ block: 'nearest' }); if (held && !e.contains(document.activeElement)) { const b = e.querySelector('[aria-pressed=true]') || e.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
  },
  showActive(on) { if (this.activeE.hidden !== on) return; this.wide = null; show(this.activeE, on); this.activeB.setAttribute('aria-expanded', String(on)); if (on) { this.unpeek(); this.gliding = true; try { this.paintActive(); } finally { this.gliding = false; } this.activeE.scrollTop = 0; const b = this.activeB.getBoundingClientRect(), f = this.activeE.parentElement.getBoundingClientRect(), w = this.activeE.offsetWidth; this.activeE.style.transformOrigin = `${Math.round(b.left + b.width / 2 - f.left - (f.width - w) / 2)}px 100%`; } },

  // ---- Swarm: what is going on, what has happened, where you have been
  swarmSheet(tab = 'now') {
    const P = this.R.P, tabs = [['now', 'Now'], ['diary', 'Diary'], ...(P.has('map') || P.has('tree') || P.has('snaps') ? [['worlds', 'Worlds']] : [])], body = h('div'), seg = h('div', { class: 'seg' }, tabs.map(([k, t]) => h('button', { text: t, 'data-k': k, onclick: () => go(k) })));
    let was = null; const go = k => { const at = q => tabs.findIndex(t => t[0] === q), way = was === null ? 0 : Math.sign(at(k) - at(was)); was = k; for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.k === k)); this.reshape(() => body.replaceChildren(...(k === 'now' ? this.nowPage() : k === 'diary' ? this.diaryPage() : this.worldsPage()).flat().filter(Boolean))); if (way) this.move(body, { opacity: 0, transform: `translateX(${way * 20}px)` }); }; this.sheet('Your swarm', seg, body); go(tab); this.repage = () => go([...seg.children].find(b => b.getAttribute('aria-pressed') === 'true').dataset.k);
  },
  nowPage() {
    const P = this.R.P, s = P.s, now = P.now(), out = [], part = (face, title, lines, ...more) => out.push(h('section', { class: 'part' }, face ? this.pic(face, 46) : h('i'), h('div', {}, h('h3', { text: title }), [].concat(lines).filter(Boolean).map(t => h('p', { text: t })), more))), again = fn => () => { fn(); this.sample(); this.repage(); }, btn = (t, fn) => h('button', { class: 'plain', text: t, onclick: again(fn) }), acts = (...b) => h('div', { class: 'acts' }, b), bar = k => h('div', { class: 'gauge' }, h('i', { style: `width:${k}%` }));
    if (P.has('goal') && s.goal) { const t = P.goalThing(); part(s.goal.up ? '@up' : s.goal.unit, 'Saving for', `${s.goal.up ? cap1(t.type.label) : this.name(s.goal.unit)}. It is done as soon as you can afford it.`, acts(btn('Stop saving', () => P.setGoal(null)))); }
    if (P.has('orders')) { const o = ORDERS[s.order] || ORDERS.none; part(this.skin('queen'), 'Orders', o.t, h('div', { class: 'seg' }, Object.keys(ORDERS).map(k => h('button', { text: ORDERS[k].n, 'aria-pressed': String(s.order === k), onclick: again(() => P.setOrder(k)) })))); }
    if (P.has('trek')) { const e = s.trek, n = P.scouts(); if (e) part(this.skin(e.n), 'Expedition', `${this.some(new this.D(e.some), e.n)} ${e.some === '1' ? 'is' : 'are'} out. Back in ${this.span(e.to - now)}.`, bar(100 * (now - e.from) / (e.to - e.from))); else if (n) part(this.skin(n), 'Expedition', `Send a tenth of your ${this.plural(n)} past the border. They all come back, with land and sometimes more. Longer trips find more relics.`, acts(...[4, 12, 24].map(k => btn(`${k} hours`, () => P.send(k))))); }
    if (P.has('rival') && s.rival) part(`swarmling~${s.rival.strain}`, s.rival.name, this.rivalText(), bar(s.rival.line)); if (P.has('giant') && s.giant) part(s.giant.bug, 'A giant', `${s.giant.will === 'hunt' ? 'Your swarm is bringing it down.' : 'Your swarm is following it.'} ${this.span(s.giant.to - now)} left.`, acts(btn(s.giant.will === 'hunt' ? 'Follow it instead' : 'Hunt it instead', () => P.decide(s.giant.will === 'hunt' ? 'learn' : 'hunt'))));
    if (P.has('season')) { const q = P.season(); part('@sky', q.n, `${q.t} It turns in ${this.span(P.seasonLeft())}.`); }
    if (P.has('blight') && s.blight) part(this.skin(s.blight.n), 'Blight', `Your ${this.plural(s.blight.n)} are unwell and make 30% less. ${Math.floor(s.blight.heal * 100)}% healed. Nurses speed it up.`);
    if (P.has('matriarch') && s.queen) part(`queen~crown~scars${s.queen.scars}`, `${s.queen.name}, the Matriarch`, this.queenText());
    if (P.has('chamber')) { for (const c of s.rooms) part('@hatchery', CHAMBERS[c.k].n, [`Beside the ${this.plural(c.by)}. ${CHAMBERS[c.k].t}`], now - c.at > 864e5 && acts(btn('Fill it in', () => P.fill(c.k)))); if (P.canDig()) part('@mound', 'Room to dig', 'You can dig a special chamber.', acts(h('button', { class: 'plain', text: 'Choose one', onclick: () => this.chamberSheet() }))); }
    if (P.has('guest') && s.guest) part(GUESTS[s.guest.k].bug, GUESTS[s.guest.k].n, GUESTS[s.guest.k].t, acts(btn('Send them away', () => { this.R.change(() => { s.guest = null; }); }))); if (P.has('relic') && s.relics.length) part('@gem', `Relics, ${s.relics.length} of 3`, s.relics.map(k => `${RELICS[k].n}: ${RELICS[k].t.charAt(0).toLowerCase()}${RELICS[k].t.slice(1)}`));
    if (P.has('temper')) { const m = P.mood(); if (m.by) part(this.skin('drone'), `${TEMPERS[m.k].n}`, `That is how your swarm has turned out so far: ${TEMPERS[m.k].t}, by ${Math.round((m.k === 'curious' ? 2 : 1) * m.by * 100)}%. It drifts with how you play.`); } const tr = Object.keys(s.trophies); if (P.has('rival') && tr.length) part('swarmling', 'Learned from rivals', tr.map(k => `${STRAINS[k].n}s${s.trophies[k] > 1 ? ` ×${s.trophies[k]}` : ''}`).join(', ') + '. Each makes what that strain is good for 10% better.');
    if (P.has('hidden') && Object.keys(s.strays).length) part(Object.keys(s.strays)[0], 'Rare insects', Object.keys(s.strays).map(k => STRAYS[k].n).join(', ') + '. The food chain makes 5% more for each.'); if (!out.length) out.push(h('p', { style: 'margin-top:16px', text: 'It is quiet. New things turn up here as your swarm grows, one at a time.' })); return out;
  },
  diaryPage() { const l = this.R.P.s.diary.slice().reverse(); let last = ''; return l.length ? [h('div', { class: 'diary' }, l.map(([t, text]) => { const a = this.ago(t), head = a !== last; last = a; return [head && h('h4', { text: a }), h('p', { class: text[0] === '~' ? 'whisper' : '', text: text.replace(/^~/, '') })]; }))] : [h('p', { style: 'margin-top:16px', text: 'Nothing has happened yet.' })]; },
  worldsPage() {
    const P = this.R.P, s = P.s, out = [], n = s.snaps.length; if (P.has('snaps')) out.push(h('div', { class: 'acts' }, h('button', { class: 'plain', text: n > 1 ? `Play back ${n} days` : 'Play back your days', disabled: n < 2, onclick: () => { this.dialog.close(); this.playback(); } })), n < 2 && h('p', { text: 'One picture is taken a day. Come back tomorrow.' }));
    if (P.has('tree')) { const here = { name: this.R.st.world ? this.R.st.world.name : 'The first world', now: true, stage: this.stage, kinds: CHAIN.concat(ARMY).filter(q => this.owned(q)).slice(-9).map(q => this.skin(q)), days: Math.max(1, Math.round((P.now() - (s.arrived || P.now())) / 864e5)) }; out.push(h('h3', { text: 'Family' }), P.has('map') && s.worlds.length && h('p', { text: 'The ones you left send something every day.' }), h('div', { class: 'worlds' }, [here, ...s.worlds.slice().reverse()].map(w => h('figure', {}, this.portrait(w), h('figcaption', {}, h('b', { text: w.name }), h('span', { text: w.now ? `Day ${w.days}, here` : `${w.days} day${w.days === 1 ? '' : 's'}` })))))); } return out;
  },
  // a colony, from memory
  portrait(w) {
    const c = h('canvas', { width: 220, height: 220, 'aria-hidden': 'true' }), x = c.getContext('2d'), i = Math.max(0, w.stage) % GROUNDS.length, seed = [...w.name].reduce((a, q) => a + q.charCodeAt(0), 0); x.fillStyle = WILDS[i]; x.fillRect(0, 0, 220, 220); x.fillStyle = GROUNDS[i]; x.beginPath(); for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU, r = 92 * (1 + 0.06 * Math.sin(a * 5 + seed) + 0.04 * Math.sin(a * 9 - seed)); x.lineTo(110 + Math.cos(a) * r, 110 + Math.sin(a) * r); } x.fill(); x.fillStyle = PALE; x.beginPath(); x.ellipse(110, 110, 11, 14, 0, 0, TAU); x.fill();
    const l = w.kinds.slice().sort((a, b) => { const o = q => { const n = q.split('~')[0], k = CHAIN.indexOf(n); return k < 0 ? ARMY.indexOf(n) - 0.5 : k; }; return o(a) - o(b); }); l.forEach((q, k) => { const back = l.length - 1 - k, size = Math.max(11, 52 * Math.pow(0.68, back)), many = Math.min(16, 1 + back * 2), a0 = seed + k * 2.4, R = 58; for (let m = 0; m < many; m++) { const a = m * 2.4, r = size * 0.5 * Math.sqrt(m); x.save(); x.translate(110 + Math.cos(a0) * R + Math.cos(a) * r, 110 + Math.sin(a0) * R + Math.sin(a) * r); x.rotate(a * 1.7 + seed); x.scale(size, size); drawBug(x, q, m, INK, PALE); x.restore(); } }); return c;
  },
  playback() { const l = this.R.P.s.snaps; if (l.length < 2) return; this.replay = { t0: performance.now() + 300, ms: Math.min(60000, 2500 + l.length * 700), was: {}, snaps: l }; this.stageE.classList.add('replaying'); this.stage = null; this.quiet = true; },
  snapAt(n) { const p = this.replay, l = p.snaps, k = clamp((performance.now() - p.t0) / p.ms, 0, 1) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(k)), f = k - i, of = q => { const c = CHAIN.indexOf(n), a = ARMY.indexOf(n), v = n === 'meat' ? q.m : n === 'territory' ? q.t : c >= 0 ? q.c[c] : a >= 0 ? q.a[a] : null; return v == null ? (c >= 0 || a >= 0 ? -1 : null) : v; }, u = of(l[i]), v = of(l[i + 1]); if (u == null) return this.unit(n).count(); const e = u + (v - u) * f; return e < 0 ? new this.D(0) : this.D.pow(10, e / 10); },

  // ---- choices the Adapt button leads to
  next(kind) { const go = { end: 'endSheet', chamber: 'chamberSheet', guest: 'guestSheet', relic: 'relicSheet' }[kind]; if (go) this[go](); },
  done(text, ...rest) { this.dialog.close(); this.sample(); if (text) this.toast(text, ...rest); },
  chamberSheet(k) {
    const P = this.R.P; if (!k) { this.sheet('Dig a special chamber', h('p', { text: 'What should it be for? You can fill it in again after a day.' }), Object.keys(CHAMBERS).filter(q => !P.s.rooms.some(c => c.k === q)).map(q => h('button', { class: 'option', onclick: () => this.chamberSheet(q) }, h('b', { text: CHAMBERS[q].n }), h('span', { text: CHAMBERS[q].t })))); return; }
    this.sheet('Beside which creature?', h('p', { text: `The ${CHAMBERS[k].n.toLowerCase()} does the most for whoever lives next to it.` }), P.besides().map(n => h('button', { class: 'option pick', onclick: () => { P.dig(k, n); this.wait = {}; this.done(`${CHAMBERS[k].n} beside the ${this.plural(n)}`); } }, this.pic(this.skin(n), 60), h('div', {}, h('b', { text: cap1(this.plural(n)) }), h('span', { text: `${this.does(n)}.` })))));
  },
  guestSheet() { const P = this.R.P, s = P.s, g = GUESTS[s.offer]; if (!g) return; this.sheet(`${g.n} would like to move in`, h('div', { class: 'intro' }, this.pic(g.bug, 84), h('div', {}, h('p', { class: 'lead', text: g.t }), s.guest && h('p', { text: `They would take the place of the ${GUESTS[s.guest.k].n.toLowerCase()}.` }))), h('div', { class: 'acts' }, h('button', { class: 'solid', text: 'Let them in', onclick: () => { P.invite(true); this.wait = {}; this.done(); } }), h('button', { class: 'plain', text: 'Not now', onclick: () => { P.invite(false); this.done(); } }))); },
  relicSheet() { const P = this.R.P, s = P.s, r = RELICS[s.spare]; if (!r) return; this.sheet(r.n, h('p', { class: 'lead', text: r.t }), h('p', { text: 'You only have room for three. Which one makes way?' }), s.relics.map(k => h('button', { class: 'option', onclick: () => { P.swap(k); this.wait = {}; this.done(`${r.n} kept`); } }, h('b', { text: RELICS[k].n }), h('span', { text: RELICS[k].t }))), h('div', { class: 'acts' }, h('button', { class: 'plain', text: `Leave ${r.n.toLowerCase()} behind`, onclick: () => { P.swap(null); this.done(); } }))); },
  giantSheet() { const P = this.R.P, g = P.s.giant; if (!g) return; const one = (will, n, t) => h('button', { class: 'option', onclick: () => { P.decide(will); this.done(); } }, h('b', { text: n + (g.will === will ? ', as they are doing now' : '') }), h('span', { text: t })); this.sheet('A giant is crossing', h('div', { class: 'intro' }, this.pic(g.bug, 84), h('p', { text: `It will be gone in ${this.span(g.to - P.now())}. Whatever you choose, you do not have to be here for it.` })), one('hunt', 'Hunt it', 'Seven hours of growth at once when it falls, and maybe a relic.'), one('learn', 'Follow it', 'The food chain makes 5% more for as long as you stay in this world.')); },
  endSheet() { this.sheet('The last egg', h('p', { text: 'The shape under the nest was never asleep. It was an egg, and you are the ones who kept it warm.' }), h('p', { text: 'If you hatch it, everything makes three times as much from then on, in every world, and the ground is quiet again. For a while.' }), h('div', { class: 'acts' }, h('button', { class: 'solid', text: 'Hatch it', onclick: () => { if (!this.R.P.hatchLast()) return; this.dialog.close(); this.finale(); } }), h('button', { class: 'plain', text: 'Not yet', onclick: () => this.dialog.close() }))); },
  finale() { const lines = ['It opens its eyes', 'It looks at every one of you', 'Then it lies down again, and lays an egg'], f = this.field; document.body.classList.add('still', 'finale'); f.form = { shape: 2, t: 0, k: 0, long: 14 }; lines.forEach((t, i) => setTimeout(() => { this.title.replaceChildren(h('b', { class: 'words', text: t })); this.title.classList.remove('on', 'slow'); void this.title.offsetWidth; this.title.classList.add('on', 'slow'); f.mutate(CHAIN.concat(ARMY)); }, 1200 + i * 6800)); setTimeout(() => { document.body.classList.remove('still', 'finale'); this.sample(); }, 22500); },
  moltSheet(n) { const l = this.R.strains(n), k = l[l.length - 1]; this.sheet(`Molt your ${this.plural(n)}?`, h('p', { text: `They lose the ${this.strainOf(k, n).n} strain and come out with another. Three times in ten it is a rare one. You cannot choose, and they need most of a day before they can do it again.` }), h('div', { class: 'acts' }, h('button', { class: 'solid', text: 'Molt', onclick: () => this.molt(n) }), h('button', { class: 'plain', text: 'Leave them be', onclick: () => this.card(n) }))); },
  molt(n) { const k = this.R.P.molt(n); if (!k) return; for (const r of this.rows.values()) r.e.remove(); this.rows.clear(); this.wait = {}; this.dialog.close(); this.sample(); this.field.mutate([n]); const s = this.strainOf(k, n); if (RARE[k]) this.woke({ kind: 'part', h: `Your ${this.plural(n)} came out different`, n: s.n, t: s.t }); else this.toast(`${cap1(this.plural(n))}: ${s.n.toLowerCase()} strain`, null, 6000, s.t); },

  // ---- ways of looking
  follow(n) { const f = this.field, l = f.bugs.filter(b => b.g.name === n && !b.dying); this.dialog.close(); if (this.isOpen) this.drawer(false); if (!l.length) { this.toast('They are too small to follow from here. Zoom in on their chamber instead.'); return; } f.watch(l[Math.floor(Math.random() * l.length)]); },
  doing(b) { const g = b.g, p = this.makes(g.name); if (b.guest) return 'It has just hatched.'; if (b.role === 'patrol') return 'It is walking the border.'; if (b.role === 'dig') return b.full ? 'It is carrying soil out.' : 'It is digging.'; if (b.role === 'scout') return b.full ? 'It has found something, and is off to tell the others.' : 'It is out by itself, looking for food.'; if (b.role === 'hunt' && this.field.raid) return 'It is off to eat something.'; if (b.role === 'forage') return b.full ? 'It is carrying something home.' : 'It is out looking for food.'; const up = CHAIN.concat(ARMY).find(q => this.makes(q) === g.name && this.owned(q)), hers = up && this.unit(up).unittype.label; if (b.role === 'new') return 'It has just hatched, and is on its way home.'; if (b.role === 'walk') return b.f < 1 ? (hers ? `It is taking something to its ${hers}.` : 'It is on its way to the egg.') : 'It is on its way back.'; if (b.role === 'court' && hers) return `It is keeping its ${hers} company.`; if (b.role === 'visit') return `It is looking in on its ${this.plural(p)}.`; if (b.role === 'roam' || b.role === 'wander') return 'It is wandering about.'; if (b.role === 'leave') return 'It is going back to the egg.'; return 'It is at home.'; },
  still(on) { document.body.classList.toggle('still', on); this.dialog.close(); this.drawer(false); if (on) { this.toast('Tap anywhere to come back', null, 2600); this.unpeek(); } },
  turnSide(on) { this.field.side = on; keep('side', on ? '1' : null); this.field.remember(); this.field.settled = false; this.sample(); },
  sound(on) { if (!this.hum) this.hum = new Hum(); this.hum.set(on); keep('sound', on ? '1' : null); },

  // ---- the switchboard: every part, on or off
  partsSheet() {
    const P = this.R.P, row = id => { const p = PARTS[id], t = h('span'), on = h('input', { type: 'checkbox', 'aria-label': p.n, onchange: () => { if (!P.s.open[id]) P.unlock(id); P.turn(id, on.checked); this.wait = {}; this.sample(); draw(); } }), e = h('label', { class: 'switch' }, h('span', {}, h('b', { text: p.n }), t), on); return { e, tell: () => { const open = !!P.s.open[id]; on.checked = P.has(id); e.classList.toggle('later', !open); say(t, open || p.quiet ? p.t : 'Opens by itself later. Switch it on to have it now.'); } }; };
    const rows = Object.keys(PARTS).filter(k => k !== 'end').map(row), box = h('div', {}, rows.map(r => r.e)), draw = () => rows.forEach(r => r.tell()); this.sheet('Parts', h('p', { text: 'New parts open by themselves, one at a time and hours apart. Switch off any you do not like, or switch one on early.' }), box); draw();
  },
});
