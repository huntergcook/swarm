// The page: the swarm fills the screen, with totals above it and a few eggs to tap below.
// Everything else lives in the Hive drawer. The engine is read four times a second.

const h = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'text') e.textContent = v; else if (k === 'hidden') e.hidden = !!v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
};
const EASE = 'cubic-bezier(.2, .8, .3, 1)', MARKED = '[aria-pressed=true], [aria-selected=true]';
const say = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const show = (e, on) => { if (e.hidden === !!on) e.hidden = !on; };
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const laps = (d) => { const l = log10(d); return l > 6 ? l : Math.log10(+d + 1); };

const TABS = [
  { id: 'meat', units: CHAIN, from: ['meat'] },
  { id: 'larva', units: ['cocoon'], from: ['invisiblehatchery'] },
  { id: 'territory', units: ARMY, from: [] },
  { id: 'energy', units: ['nightbug', 'moth', 'bat'], from: ['energy', 'nexus'] },
  { id: 'mutagen', units: ['mutanthatchery', 'mutantbat', 'mutantclone', 'mutantswarmwarp', 'mutantrush', 'mutanteach', 'mutantfreq', 'mutantnexus', 'mutantarmy', 'mutantmeat'], from: ['mutagen'] },
];
const TAB_NAME = { meat: 'meat', larva: 'larvae', territory: 'territory', energy: 'energy', mutagen: 'mutagen' };
// what a creature does, where the engine's own numbers do not say it in a few words
const DOES = {
  cocoon: 'Larvae kept safe from spending', nightbug: 'Hold more energy', moth: 'Make more energy', bat: 'Make spells stronger',
  mutanthatchery: 'More larvae', mutantbat: 'Stronger spells', mutantclone: 'Clone Larvae reaches further', mutantswarmwarp: 'Longer Swarmwarps', mutantrush: 'Stronger rushes', mutanteach: 'More mutagen each time you find some', mutantfreq: 'Find mutagen more often', mutantnexus: 'More energy', mutantarmy: 'More territory', mutantmeat: 'The food chain makes more',
};

const VERB = { chain: 'New in your swarm', army: 'New in your army' };

class App {
  constructor(engine) {
    const { inj } = engine; this.engine = engine; this.inj = inj; this.g = inj.get('game'); this.cmd = inj.get('commands'); this.opt = inj.get('options'); this.root = inj.get('$rootScope');
    this.D = window.Decimal; this.short = inj.get('$filter')('bignum'); this.R = engine.rules || new Rules(inj, this.D);
    this.tab = 'meat'; this.amount = this.pref(); this.open = null; this.older = false; this.rows = new Map(); this.eggs = new Map(); this.wait = {}; this.last = performance.now(); this.stage = null; this.known = null; this.replay = null;
    this.less = matchMedia('(prefers-reduced-motion: reduce)'); this.build(); this.root.$on('command', (e, c) => this.onCommand(c)); this.root.$on('save:failed', () => { if (this._warned && performance.now() - this._warned < 6e5) return; this._warned = performance.now(); setTimeout(() => this.toast('This browser is not saving your swarm', ['Menu', () => this.menuSheet()], 15000, 'Copy it from the Menu before you close the page.'), 5600); });
  }
  pref(v) { try { if (v) localStorage.setItem('swarm-to-scale:amount', v); const q = localStorage.getItem('swarm-to-scale:amount'); return ['1', '0.25', '1.0'].includes(q) ? q : '1'; } catch (e) { return '1'; } }

  // ---- the engine, in the page's words
  unit(n) { return this.g.unit(n); }
  num(d) { return this.short(d, 0); }
  plural(n) { const t = this.unit(n).unittype; return t.plural || t.label; }
  name(n) { const u = this.unit(n); return cap1(`${u.unittype.label} ${u.suffix || ''}`.trim()); }
  some(d, n) { return `${this.num(d)} ${d.equals(1) ? this.unit(n).unittype.label : this.plural(n)}`; }
  rate(v, opts) { const q = this.opt.getVelocityUnit(opts || {}), x = v.times(q.mult); return [x.lessThan(100) && x.greaterThan(0.1) ? String(+(+x).toFixed(1)) : this.short(x, 2), q.name]; }
  visible(u) { if (!u || u.unittype.disabled || !u.isVisible()) return false; const t = u.tab; return !t || !['energy', 'mutagen'].includes(t.name) || t.isVisible(); }
  buyable(u) { return u.cost.length > 0 && !u.unittype.unbuyable && u.isBuyButtonVisible() && !u.unittype.isBuyHidden; }
  upgradesOf(n) { return this.unit(n).upgrades.list.filter(u => u.isVisible() && !u.isManuallyHidden()); }
  price(list) { return list.map(c => this.some(c.val, c.unit.name)); }
  soon(secs) { return !isFinite(secs) || secs <= 0 ? '' : secs < 60 ? `${Math.ceil(secs)}s` : secs < 3600 ? `${Math.ceil(secs / 60)}m` : secs < 172800 ? (m => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`)(Math.ceil(secs / 60)) : secs < 3.2e7 ? `${Math.round(secs / 86400)} days` : 'years'; }
  // time estimates are the one slow thing here, so each is kept for a second and a half
  waiting(key, fn) { const w = this.wait[key], now = performance.now(); if (w && now - w.at < 1500) return w.text; let s = Infinity; try { s = fn(); } catch (e) { } const text = this.soon(s); this.wait[key] = { at: now, text }; return text; }

  do(fn) {
    try { this.g.tick(); fn(); } catch (e) { this.toast(e.message === 'We require more resources' ? 'Not enough for that yet.' : e.message); }
    this.root.$applyAsync(); this.wait = {}; this._stale = 0; this.sample();
  }
  hatch(n) { const u = this.unit(n); this.do(() => this.amount === '1' ? this.cmd.buyUnit({ unit: u, num: new this.D(1) }) : this.cmd.buyMaxUnit({ unit: u, percent: +this.amount })); }
  grow(n) { const p = this.g.upgrade(n); this.do(() => this.amount === '1' || p.type.class === 'ability' ? this.cmd.buyUpgrade({ upgrade: p, num: 1 }) : this.cmd.buyMaxUpgrade({ upgrade: p, percent: +this.amount })); }
  // buying some upgrades makes others affordable, so go round a few times, and let Undo take back the lot
  buyAll() {
    const did = new Set();
    this.do(() => {
      this.cmd._setUndo(); this.R.once(() => { for (let i = 0, l; i < 8 && (l = this.R.easyUpgrades()).length; i++) for (const u of l) { const n = u.isCostMet() ? this.R.easyCount(u) : 0; if (n && !n.lessThan(1)) { u.buy(n); did.add(u.name); } } }); this.R.touch();
    });
    if (did.size) { const all = this.byWeight([...did].map(n => this.g.upgrade(n))), big = all.filter(u => CHAIN.includes(u.unit.name)), l = [...big, ...all.filter(u => !big.includes(u))].map(({ name: n, type: { label: t } }) => { return n === 'hatchery' ? 'hatcheries' : n === 'expansion' ? 'expansions' : t; }); this.dialog.close(); this.mutate([...did]); this.toast(`Evolved: ${this.and(l.length > 3 ? [...l.slice(0, 2), `${l.length - 2} more`] : l)}`, ['Undo', () => this.undo()], 7000); }
  }
  canUndo() { const u = this.cmd._undo; return !!u && !u.isRedo && !!u.date && this.g.now.getTime() - u.date.getTime() < 30000; }
  undo() { if (this.canUndo()) { this.quiet = 'undo'; this.do(() => this.cmd.undo()); this.R.touch(); this.toast('Undone'); } }
  onCommand(c) { this.R.touch(); if (c.unitname) { if (!c.quiet) this.field.born(c.unitname, +(c.twinnum || c.num || 1)); } else if (c.upgradename) this.mutate([c.upgradename]); }
  // the view has moved: the egg's button goes with the egg
  moved() { const f = this.field, s = this.stageE.style, [x, y] = f.cam.see(0, 0); s.setProperty('--hx', x.toFixed(1) + 'px'); s.setProperty('--hy', y.toFixed(1) + 'px'); s.setProperty('--big', (f.big * f.cam.z).toFixed(1) + 'px'); if (f.cam.resting !== this._resting) { this._resting = f.cam.resting; this.lens(); } }
  mutate(list) { for (const n of ['hatchery', 'expansion']) if (list.includes(n)) this.field.built(n); list = list.filter(n => n !== 'hatchery' && n !== 'expansion'); if (!list.length) return; const fast = list.filter(n => /prod$/.test(n)).map(n => this.g.upgrade(n).unit.name); if (fast.length) this.field.hurry(fast); const names = list.map(n => this.g.upgrade(n)).filter(Boolean).map(p => p.unit.name); this.field.mutate(names.some(n => CHAIN.includes(n) || ARMY.includes(n)) ? names : CHAIN.concat(ARMY)); }

  // ---- the page
  build() {
    const cv = h('canvas', { class: 'field', role: 'img', 'aria-label': 'Your swarm' }), crowd = h('canvas', { class: 'field', 'aria-hidden': 'true' }), front = h('canvas', { class: 'field', 'aria-hidden': 'true' });
    this.hud = h('header', { class: 'hud' }, h('button', { class: 'have', onclick: () => this.guide('meat') }, this.meatB = h('b'), this.meatR = h('span')), h('div', { class: 'keys' }, h('button', { class: 'ink ask', 'aria-label': 'How it all works', onclick: () => this.guide() }, '?', this.askDot = h('i', { hidden: true })), this.hiveB = h('button', { class: 'ink', onclick: () => this.drawer(!this.isOpen) }, 'Hive', this.hiveDot = h('i', { hidden: true }))), this.stats = h('p', { class: 'stats' }, this.statList()), this.perks = h('div', { class: 'perks' }, this.perkList()));
    this.nextT = h('p', { class: 'next' }); this.readyB = h('button', { class: 'pale', hidden: true, onclick: () => this.hatchNext() });
    this.evolveB = h('button', { class: 'pale', hidden: true, onclick: () => this.evolveSheet() }); this.adaptB = h('button', { class: 'pale', hidden: true, text: 'Adapt', onclick: () => this.adapt() }); this.activeB = h('button', { class: 'pale', hidden: true, 'aria-expanded': 'false', onclick: () => this.showActive(this.activeE.hidden) }); this.activeE = h('section', { class: 'active', 'aria-label': 'What is going on', hidden: true }); this.natureE = h('section', { class: 'active nature', 'aria-label': 'What the hive becomes', hidden: true });
    this.tray = h('div', { class: 'tray' }); this.eggB = h('button', { class: 'core', onclick: () => this.tapEgg() }); this.findE = [0, 1, 2, 3].map(i => h('button', { class: `find f${i}`, hidden: true, 'aria-label': 'Open what the scouts found', onclick: () => this.openFind(i) }));
    this.look = h('div', { class: 'look' }, h('button', { class: 'about', onclick: () => { const n = this.field.lookingAt(); if (n === 'nest') this.guide(); else if (n) this.card(n); } }, this.lookB = h('b'), this.lookS = h('span')), h('button', { class: 'pale', text: 'Zoom out', onclick: () => this.field.cam.rest() }));
    this.homeB = h('button', { class: 'home', hidden: true, 'aria-label': 'Back to the egg', onclick: () => this.field.cam.rest() }, h('i'));
    this.tip = h('div', { class: 'tip', role: 'status', hidden: true }, h('header', {}, this.tipB = h('b'), this.tipL = h('u')), this.tipP = [h('p'), h('p'), h('p'), h('p'), h('p'), h('p')], this.tipX = h('div', { class: 'glance', hidden: true })); this.title = h('div', { class: 'title', 'aria-live': 'polite' }); this.later = h('div', { class: 'later' });

    this.tabs = {}; const tabs = TABS.map(t => { const b = h('b'), i = h('i', { hidden: true }), e = h('button', { class: 'tab', role: 'tab', onclick: () => this.go(t.id) }, b, h('span', {}, cap1(TAB_NAME[t.id]), i)); this.tabs[t.id] = { e, b, i }; return e; });
    this.amounts = [['1', '1'], ['0.25', '25%'], ['1.0', 'Max']].map(([v, t]) => h('button', { text: t, 'data-v': v, onclick: () => { this.amount = v; this.pref(v); this.sample(); } }));
    this.rateT = h('p', { class: 'rate' }); this.list = h('div'); this.foldB = h('button', { class: 'fold', hidden: true, onclick: () => { this.older = !this.older; this.sample(); } });
    this.leaveE = h('section', { class: 'leave', hidden: true }, h('h3', { text: 'Leave for a new world' }), this.leaveT = h('p'), h('div', { class: 'gauge' }, this.leaveG = h('i')), this.leaveC = h('p'), h('div', { class: 'acts' }, h('button', { class: 'solid', text: 'See the worlds', onclick: () => this.worldSheet() }), this.respecB = h('button', { class: 'plain', hidden: true, onclick: () => this.do(() => this.unit('freeRespec').count().greaterThan(0) ? this.cmd.respecFree({ game: this.g }) : this.cmd.respec({ game: this.g })) })));
    this.panel = h('aside', { class: 'hive', 'aria-label': 'Hive', inert: true }, h('div', { class: 'top' }, h('div', { class: 'tabs', role: 'tablist' }, tabs)), h('div', { class: 'scroll' }, h('div', { class: 'bar' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'How many to hatch at once' }, this.amounts), this.rateT), this.list, this.foldB, this.leaveE), h('footer', {}, h('button', { class: 'plain', text: 'Menu', onclick: () => this.menuSheet() }), h('button', { class: 'plain', text: 'Swarm', onclick: () => this.swarmSheet('now') }), h('button', { class: 'solid', text: 'Close', onclick: () => this.drawer(false) })));
    this.dialog = h('dialog', { onclick: e => { if (e.target === this.dialog) this.dialog.close(); }, onclose: () => { if (!this.dialog.open) this.page = null; } });
    this.stageE = h('main', { class: 'stage' }, cv, crowd, front, h('i', { class: 'fade up' }), h('i', { class: 'fade' }), this.title, this.later, this.eggB, this.findE, this.hud, h('div', { class: 'foot' }, h('div', { class: 'pills' }, this.readyB, this.nextT, h('i'), this.evolveB, this.adaptB, this.activeB), this.tray, this.activeE, this.natureE), this.homeB, this.look, this.tip);
    document.body.replaceChildren(this.stageE, this.panel, this.dialog);
    this.field = new Field(cv, crowd, front); this.field.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.peeks(this.hud.querySelector('.have'), 'meat'); for (const n of ['larva', 'territory']) this.peeks(this.statE[n], n); this.peeks(this.powerB, 'energy');
    this.field.onLook = (it, p, linger) => { if (it) this.peek(it, p[0], p[1]); else this.unpeek(linger); }; this.pointing(front); this.field.onTap = p => this.tapped(p); this.field.onMove = () => this.moved(); this.field.side = keep('side') === '1'; this.peeks(this.eggB, () => CHAIN[this.stage + 1]);
    const size = () => { const w = this.stageE.clientWidth, H = this.stageE.clientHeight; if (!w || !H) return; const footE = this.stageE.querySelector('.foot'), foot = footE.offsetHeight || 150, dw = w - (this.wide_ || w); this.wide_ = w; this.field.resize(w, H, Math.min(2, devicePixelRatio || 1), Math.max(96, this.hud.offsetHeight + 8), Math.max(140, foot + 6)); const s = this.stageE.style; s.setProperty('--ty', Math.round(this.field.open[0] + (this.field.open[1] - this.field.open[0]) * 0.12) + 'px'); s.setProperty('--fy', Math.round(H - this.field.open[1]) + 'px'); if (dw && performance.now() - (this.slidAt || -1e9) < 700) { this.slidAt = 0; this.field.cam.slid(dw); this.move(footE, { transform: `translateX(${-dw / 2}px)` }, 340); this.move(this.hud.querySelector('.keys'), { transform: `translateX(${-dw}px)` }, 340); this.move(this.homeB, { transform: `translateX(${-dw}px)` }, 340); } s.setProperty('--ff', foot + 'px'); s.setProperty('--fh', Math.round(this.field.open[0]) + 'px'); this.moved(); };
    addEventListener('pointerdown', e => { if (!this.activeE.hidden && !this.activeE.contains(e.target) && !this.activeB.contains(e.target)) { this.showActive(false); if (this.field.fv === e.target || this.field.cv === e.target) this.shutAt = performance.now(); } }, true); // that tap was for closing it, and does nothing else
    document.addEventListener('click', e => this.mark(e), true); document.addEventListener('click', () => this.marked());
    this.size = size; new ResizeObserver(size).observe(this.stageE); new ResizeObserver(size).observe(this.stageE.querySelector('.foot')); new ResizeObserver(size).observe(this.hud);
    addEventListener('keydown', e => { if (this.dialog.open || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'z') { this.R.clicked = performance.now(); this.undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey || (this.isOpen && e.key.startsWith('Arrow'))) return; if (e.key === '+' || e.key === '=') this.field.cam.to(this.field.cam.zTo * 1.5); else if (e.key === '-') this.field.cam.to(this.field.cam.zTo / 1.5); else if (e.key === '0') this.field.cam.rest(); else if (e.key.startsWith('Arrow')) { const q = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (q) this.field.cam.pan(q[0] * 60, q[1] * 60); } else if (e.key === 'Escape' && !this.activeE.hidden) { this.showActive(false); this.activeB.focus(); } else if (e.key === 'Escape' && this.isOpen) this.drawer(false); });
  }
  // what is slow to work out about a kind and only changes when you do something
  kinOf(n) { let k = this.kin && this.kin.get(n); if (!k) { k = { skin: this.skin(n), bulk: bulkOf(this.skin(n)), fast: this.bought(n, /prod$/), twins: this.bought(n, /twin$/), label: cap1(this.plural(n)) + (this.unit(n).suffix ? ' ' + this.unit(n).suffix : ''), sumOf: () => this.num(this.seen(n)) }; (this.kin || (this.kin = new Map())).set(n, k); } return k; }
  // a small ink picture of an ingredient
  tiny(c, n) { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 40, 40); if (!n) return; const face = n === 'meat' ? '@meat' : n === 'larva' ? '@larva' : n; x.translate(20, 20); if (!STOCK[face] && BUGS[face]) { x.rotate(-Math.PI / 2); x.scale(36, 36); drawBug(x, face, 0.8, INK, PALE); } else if (STOCK[face]) { x.scale(34, 34); drawBug(x, face, 0, PALE, INK); } }
  what(n) { return n === 'meat' ? 'meat' : n === 'larva' ? 'larvae' : this.plural(n); }
  // what it costs, and what holds you back
  costText(n) { const l = this.price(this.unit(n).eachCost()), t = this.unit(n).twinMult(); return `${t.greaterThan(1) ? `${this.num(t)} hatch for` : 'One costs'} ${this.and(l)}.`; }
  limitText(n) { const l = this.R.limit(n); if (!l) return ''; return l.short ? `You are short of ${this.what(l.n)}: ${this.num(l.need.minus(l.have).ceil())} to go.` : `${cap1(this.what(l.n))} run${l.n === 'meat' ? 's' : ''} out first.`; }
  // ---- hold a finger on something, or point at it, to read about it
  // it: { name, bug }; x, y: where the finger is; the note goes above it, or below when there is no room
  peek(it, x, y) {
    clearTimeout(this._bye); this.peeking = it; this.tipAt = [x, y]; this.field.eyed = it.what ? it.bug || (it.what === 'hall' && it.k) ? { name: it.name, bug: it.bug } : null : this.owned(it.name) ? it : null; show(this.tip, true); this.tell();
  }
  tell() {
    const it = this.peeking; if (!it || this.tip.hidden) return; show(this.tipX, !it.what && STOCKS[it.name]); if (it.what) { const o = this.oddText(it); if (!o) { this.unpeek(); return; } say(this.tipB, o[0]); say(this.tipL, o[1]); show(this.tipL, o[1]); this.tipP.forEach((p, i) => { show(p, o[2][i]); if (o[2][i]) say(p, o[2][i]); }); this.putTip(); return; }
    const n = it.name, u = this.unit(n), g = this.tipP[4], lim = this.tipP[5], sold = !STOCKS[n] && this.buyable(u); show(lim, sold); if (sold) say(lim, `${this.costText(n)} ${this.limitText(n)}`); const gain = sold ? this.worthText(n) : ''; show(g, gain); if (gain) say(g, n === this._best ? `The best deal right now: ${gain}` : cap1(gain)); show(this.tipP[0], true); show(this.tipP[1], true); const [a, b, c, d] = this.tipP, stock = !!STOCKS[n], have = this.owned(n); show(this.tipL, !stock && have); show(c, !stock && have); show(d, !stock && have && this.R.strains(n).length);
    if (stock) { const v = u.velocity(), [q, per] = this.rate(v, {}); say(this.tipB, STOCKS[n].n); this.glance(n); say(a, `You have ${this.num(u.count())}${v.isZero() ? '' : `, and get ${this.clean(q)} more ${this.a(per)}`}.`); show(b, false); }
    else { say(this.tipB, have && this.strain(n).length ? cap1([...this.strain(n), this.name(n)].join(' ').toLowerCase().replace(/ (i|v|x)+$/, m => m.toUpperCase())) : this.name(n)); say(this.tipL, `Level ${this.level(n)}`); say(a, `${this.does(n)}.`); say(b, have ? this.unit(n).count().lessThan(2) ? 'You have one.' : `Your ${this.flow(n).replace(' ' + this.plural(n), '')}.` : ARMY.includes(n) ? 'You have none yet.' : 'Your next, bigger creature.'); if (have) { say(c, this.grown(n)); say(d, this.R.strains(n).map(k => this.strainText(k, n)).join(' ')); } }
    this.putTip();
  }
  putTip() {
    const w = this.tip.offsetWidth, H = this.tip.offsetHeight, [x, y] = this.tipAt, W = this.stageE.clientWidth, up = y - H - 34 > 6; this.tip.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, Math.max(8, W - w - 8)))}px, ${Math.round(up ? y - H - 34 : Math.min(y + 40, this.stageE.clientHeight - H - 8))}px)`;
  }
  unpeek(linger) { clearTimeout(this._bye); if (!this.peeking) return; const go = () => { this.peeking = null; this.field.eyed = null; show(this.tip, false); }; if (linger) this._bye = setTimeout(go, 2600); else go(); }
  // the same for something on the page: name is a creature, or a function that finds one
  peeks(e, name) {
    let wait = 0, from = null; const open = () => { const n = typeof name === 'function' ? name() : name; if (!n) return; const b = e.getBoundingClientRect(); this.peek({ name: n }, b.left + b.width / 2, b.top + 26); };
    e.addEventListener('pointerenter', v => { if (v.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(open, 220); } }); e.addEventListener('pointerleave', v => { clearTimeout(wait); if (v.pointerType === 'mouse') this.unpeek(); });
    e.addEventListener('pointerdown', v => { e.held = false; if (v.pointerType === 'mouse') return; from = [v.clientX, v.clientY]; clearTimeout(wait); wait = setTimeout(() => { e.held = true; open(); }, 330); });
    e.addEventListener('pointermove', v => { if (from && !e.held && Math.hypot(v.clientX - from[0], v.clientY - from[1]) > 12) clearTimeout(wait); });
    for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, v => { if (v.pointerType === 'mouse') return; clearTimeout(wait); from = null; if (e.held) this.unpeek(true); });
    // letting go after reading is not a tap
    e.addEventListener('click', v => { if (e.held) { e.held = false; v.stopPropagation(); v.preventDefault(); } else this.unpeek(); }, true); e.addEventListener('contextmenu', v => v.preventDefault());
  }
  // a mouse resting on the ground
  pointing(e) {
    let wait = 0; const at = v => { const b = e.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
    e.addEventListener('pointermove', v => { if (v.pointerType !== 'mouse' || v.buttons) return; clearTimeout(wait); const p = at(v), look = () => { const it = this.field.at(p); if (it) this.peek(it, ...p); else this.unpeek(); }; if (this.peeking) look(); else wait = setTimeout(look, 160); });
    for (const t of ['pointerleave', 'wheel', 'pointerdown']) e.addEventListener(t, v => { clearTimeout(wait); if (t === 'wheel' || v.pointerType === 'mouse') this.unpeek(); }, { passive: true }); e.addEventListener('contextmenu', v => v.preventDefault());
  }
  // each total carries a small picture of the thing it counts, as it looks on the ground
  statList() {
    const pic = (draw) => { const c = h('canvas', { width: 44, height: 44, 'aria-hidden': 'true' }), x = c.getContext('2d'); x.translate(22, 22); x.scale(40, 40); draw(x); return c; };
    const art = { larva: x => drawBug(x, '@larva', 0, INK, PALE), territory: x => { x.strokeStyle = PALE; x.lineWidth = 0.1; x.lineCap = 'round'; x.setLineDash([0.01, 0.19]); x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 0.4 + 0.045 * Math.sin(a * 3 + 1); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); }, mutagen: null };
    this.statE = {}; return Object.keys(art).map(n => (this.statE[n] = h('button', { hidden: true, onclick: () => this.guide(n) }, art[n] && pic(art[n]), h('span'))));
  }
  // ---- how menus move: quickly, and the same way everywhere. In from where they live, out the same way, and whoever stays glides to their new place.
  // The stylesheet does the opening and closing; these are for what it cannot see.
  move(e, from, ms = 220) { if (!e || this.less.matches || !e.animate) return; const to = {}; for (const k in from) to[k] = k === 'opacity' ? 1 : k === 'translate' ? '0 0' : 'none'; e.animate([from, to], { duration: ms, easing: EASE }); }
  // change what is in a box. near: other things that will have to make room. tall: the box itself grows or shrinks too.
  glide(box, change, { near = [], tall } = {}) {
    if (this.gliding || this.less.matches || !box.animate || !box.offsetParent) return change(); const was = new Map(), key = e => e.k || e, H = box.offsetHeight; for (const e of [...box.children, ...near]) if (e.offsetParent) was.set(key(e), [e.offsetLeft, e.offsetTop]);
    this.gliding = true; let r; try { r = change(); } finally { this.gliding = false; } if (!was.size) return r;
    const l = [...box.children, ...near].filter(e => e.offsetParent).map(e => [e, was.get(key(e)), e.offsetLeft, e.offsetTop]), now = box.offsetHeight;
    for (const [e, w, x, y] of l) if (!w) this.move(e, { opacity: 0 }); else if (Math.abs(w[0] - x) + Math.abs(w[1] - y) > 1) this.move(e, { transform: `translate(${w[0] - x}px, ${Math.min(120, w[1] - y)}px)` }); // from just below at most, or a tall one closing leaves a gap
    if (tall && now !== H) box.animate([{ height: `${H}px`, overflow: 'hidden' }, { height: `${now}px`, overflow: 'hidden' }], { duration: 220, easing: EASE }); return r;
  }
  // everything that shares a page with e and has to make room when it opens up
  near(e) { const l = []; for (let n = e; n.parentElement && !n.matches('.scroll, .sheet, .active'); n = n.parentElement) for (const s of n.parentElement.children) if (s !== n) l.push(s); return l; }
  // a sheet on a phone stands on the bottom edge: when it gets taller or shorter its top edge glides there
  reshape(change) { const d = this.dialog, can = d.open && innerWidth < 600 && performance.now() - this.sheetAt > 320, H = can && d.offsetHeight, r = change(); if (can) this.stand(H); return r; }
  stand(H) { const dy = this.dialog.offsetHeight - H; if (Math.abs(dy) > 1) this.move(this.dialog, { translate: `0 ${dy}px` }, 240); }
  // the mark behind a choice, or under a tab, slides over to the one you picked
  mark(e) { const s = e.target.closest && e.target.closest('.seg, .tabs'), on = s && s.querySelector(MARKED); this.from = on ? { s, i: [...document.querySelectorAll('.seg, .tabs')].indexOf(s), b: on.getBoundingClientRect() } : null; }
  marked() {
    const f = this.from; this.from = null; if (!f || this.less.matches) return; const s = f.s.isConnected ? f.s : document.querySelectorAll('.seg, .tabs')[f.i], on = s && s.querySelector(MARKED); if (!on) return; const b = on.getBoundingClientRect(), dx = f.b.left - b.left, dy = f.b.top - b.top; if (!b.width || Math.abs(dx) + Math.abs(dy) < 1) return;
    for (const q of document.querySelectorAll('.slid')) q.classList.remove('slid'); void on.offsetWidth; on.style.setProperty('--dx', `${dx}px`); on.style.setProperty('--dy', `${dy}px`); on.style.setProperty('--sx', String(f.b.width / b.width)); on.classList.add('slid');
  }

  drawer(on) { this.showActive(false); if (on !== !!this.isOpen) this.slidAt = performance.now(); this.isOpen = on; document.body.classList.toggle('open', on); this.panel.inert = !on; this.hiveB.setAttribute('aria-expanded', String(on)); if (on) this.sample(); else this.open = null; }
  go(id) { if (this.tab === id) return; const at = k => TABS.findIndex(t => t.id === k), way = Math.sign(at(id) - at(this.tab)); this.tab = id; this.open = null; this.older = false; this.panel.querySelector('.scroll').scrollTop = 0; this.gliding = true; try { this.sample(); } finally { this.gliding = false; } for (const e of [this.list, this.foldB, this.leaveE]) this.move(e, { opacity: 0, transform: `translateX(${way * 20}px)` }); }
  toggle(key) { const r = this.rows.get(key), box = r && r.e.parentElement, turn = () => { this.open = this.open === key ? null : key; this.sample(); }; if (box) this.reshape(() => this.glide(box, turn, { near: this.near(box) })); else turn(); }

  // ---- reading the engine
  // what happens by itself never counts as having played here
  sample() { const was = this.R.passing; this.R.passing = true; try { this.look_(); } finally { this.R.passing = was; } }
  look_() {
    this.kin = new Map(); this.far_ = 0; this.beat(); if (!this._easy || this._stale-- <= 0) this.reckon(); this.scene(this._easy); if (this.isOpen) this.paint(this.g.availableAutobuyUpgrades()); if (this.live && this.dialog.open) this.live(); this.tell();
  }
  // the engine moves on, and the rules with it
  beat() {
    const g = this.g; try { g.tick(); } catch (e) { this.R.rewind(); } this.returned();
    if (this._units !== g._units) { this._units = g._units; for (const r of this.rows.values()) r.e.remove(); this.rows.clear(); this.wait = {}; }
    const now = performance.now(); this.R.tick(Math.min(10, (now - this.last) / 1000)); if (now - this.last > 288e5) this.R.st.rest = 1; this.last = now; this.R.past.note(); this.R.grow(); this.R.scout(); if (this.stage > 0) this.R.P.pass(); if (!this.replay && !this.dialog.open && !this.isOpen && this.stage > 0) this.woke(this.R.notice());
  }
  // back after a while without the page having been closed: that counts just the same
  returned() {
    const R = this.R, now = this.g.now.getTime(), was = R.here || now; R.here = now; if (now - was < 6e4 && now - this.g.session.state.date.reified.getTime() < 36e5) return; let away = null; try { away = R.catchUp(was); } catch (e) { console.warn('catching up', e); }
    if (away && !this.replay && !this.isOpen && !this.dialog.open && this.stage !== null) { this.engine.away = away; this.away(); }
  }
  reckon() { this._easy = this.R.easyUpgrades(); this._best = this.R.bestSoldier(); this._stale = 3; }
  // While you just watch, the page keeps up a little at a time, so that no single frame has to wait for all of it
  pulse() {
    const was = this.R.passing; this.R.passing = true; this.part_ = ((this.part_ || 0) + 1) % 5; try { if (this.part_ === 0) { this.beat(); this.tell(); } else { try { this.g.tick(); } catch (e) { } if (this.part_ === 1 && this._stale-- <= 0) { this.kin = new Map(); this.reckon(); } else this.scene(this._easy, this.part_); } } finally { this.R.passing = was; }
  }
  owned(n) { return !this.unit(n).count().lessThan(1); }
  // while the time-lapse runs, counts are shown on their way from what they were to what they are
  seen(n) {
    const c = this.unit(n).count(), p = this.replay; if (!p) return c; if (p.snaps) return this.snapAt(n); const was = p.was[n]; if (was === undefined) return c;
    const k = Math.max(0, Math.min(1, (performance.now() - p.t0) / p.ms)), e = k * k * (3 - 2 * k), a = log10(new this.D(1).plus(was)), b = log10(c.plus(1)); return k >= 1 ? c : this.D.pow(10, a + (b - a) * e).minus(1);
  }

  // the main screen
  // part: 2 the ground, 3 the numbers at the top, 4 the eggs at the bottom; all of them if it is left out
  scene(ready, part = 0) {
    const does = k => !part || part === k;
    if (this.replay && performance.now() - this.replay.t0 > this.replay.ms) { if (this.replay.snaps) { this.stage = null; this.quiet = true; } this.replay = null; this.stageE.classList.remove('replaying'); }
    this.field.flood = !!this.replay && !this.replay.snaps; if (does(2)) this.setting(); const R = this.R, back = this.replay && this.replay.snaps, own = n => back ? !this.seen(n).lessThan(1) : this.owned(n), chain = CHAIN.filter(own).reverse(), army = ARMY.filter(own).reverse(), f = this.field;
    if (does(2)) this.sceneGround(chain, army, back); if (does(3)) this.sceneTop(ready); if (does(4)) { this.paintTray(chain, army); this.lens(); }
  }
  // who is on the ground, how many of them, and what is piled up by the egg
  sceneGround(chain, army, back) {
    const f = this.field, all = chain.concat(army);
    const look = (l, isArmy) => l.map((n, i) => { const c = this.seen(n), k = this.kinOf(n); return { name: n, count: +c.floor() || 0, laps: Math.max(0, laps(c)), age: i, army: isArmy, skin: k.skin, bulk: k.bulk, fast: k.fast, twins: k.twins, makes: this.makes(n), label: k.label, sumOf: k.sumOf }; }).filter(q => q.count > 0);
    f.enemy = army[army.length > 1 ? 1 : 0]; f.kinds = ['meat', 'meat', 'eggs'].concat(army.length ? ['rival', 'rival'] : [], this.owned('nexus') ? ['moth'] : []);
    // someone new?
    const stage = chain.length ? CHAIN.indexOf(chain[0]) : -1, fresh = this.known && all.find(n => !this.known.has(n));
    if (back && this.stage !== null) { if (stage !== this.stage) f.evolve(chain[0] || null, Math.max(0, stage)); }
    else if (this.stage === null || this.quiet) { f.ground = Math.max(0, stage) % GROUNDS.length; if (this.quiet !== 'undo') f.settled = false; this.quiet = false; } else if (stage > this.stage) { f.evolve(chain[0], stage); this.announce(chain[0], VERB.chain); } else if (stage < this.stage) f.evolve(null, Math.max(0, stage)); else if (fresh) this.announce(fresh, VERB.army);
    this.stage = stage; this.known = new Set(all); f.set(look(chain, false).concat(look(army, true)), this.replay ? laps(this.seen('territory')) : this.R.land());
    const meat = this.seen('meat').dividedBy(5), larva = this.seen('larva'); Object.assign(f.stock.meat, { label: 'Meat', sumOf: () => this.num(this.seen('meat')) }); Object.assign(f.stock.larva, { label: 'Larvae', sumOf: () => this.num(this.seen('larva')) }); f.store('meat', Math.min(1e9, +meat), laps(meat)); f.store('larva', Math.min(1e9, +larva), laps(larva));
    const colour = f.colour(); if (this._ground !== colour) { this._ground = colour; document.documentElement.style.setProperty('--ground', colour); }
  }
  // the egg, what comes next and when to come back for it; then the totals and the buttons
  sceneTop(ready) {
    const R = this.R, f = this.field, stage = this.stage === null ? -1 : this.stage, nextN = CHAIN[stage + 1], u = nextN && this.unit(nextN); let can = false, text = '';
    if (u) {
      const cost = u.eachCost(); can = this.buyable(u) && u.isCostMet(); const part = can ? 1 : Math.min(0.96, cost.reduce((a, c) => a + Math.min(1, Math.max(0, laps(c.unit.count()) / laps(c.val))), 0) / cost.length); f.setEgg(nextN, part, can);
      const lacking = cost.filter(c => c.unit.count().lessThan(c.val)), when = can ? '' : this.waiting(nextN, () => Math.max(...lacking.map(c => +c.unit.estimateSecsUntilEarned(c.val)))), short = lacking.find(c => !isFinite(+c.unit.estimateSecsUntilEarned(c.val))) || lacking[0], name = u.unittype.label;
      text = can ? '' : when && when !== 'years' ? `${this.name(nextN)} in ${when}` : short ? `${this.name(nextN)} needs ${this.some(short.val.minus(short.unit.count()).ceil(), short.unit.name).replace(/ /, ' more ')}` : ''; say(this.readyB, stage < 0 ? 'Hatch a drone' : `Hatch your first ${name}`); this.eggB.setAttribute('aria-label', can ? `Hatch your first ${name}` : text);
    } else f.setEgg(null, 0, false);
    show(this.readyB, can); const aim = !can && R.P.goalThing(); if (aim) { const w = this.waiting('goal', () => { const e = R.p.goal.up ? aim.estimateSecsUntilBuyable() : { val: Math.max(...aim.eachCost().map(c => c.unit.count().greaterThanOrEqualTo(c.val) ? 0 : +c.unit.estimateSecsUntilEarned(c.val))) }; return e && e.val ? +e.val : Infinity; }); text = `Saving for ${R.p.goal.up ? aim.type.label : this.name(R.p.goal.unit).toLowerCase()}${w && w !== 'years' ? `, ${w}` : ''}`; } say(this.nextT, text); show(this.nextT, text); show(this.eggB, u); this.paintPower();

    // totals
    const v = this.unit('meat').velocity(), [q, per] = this.rate(v, {}); say(this.meatB, this.num(this.seen('meat'))); say(this.meatR, v.isZero() ? 'meat' : `meat, +${q} a ${{ sec: 'second', min: 'minute', hr: 'hour', day: 'day' }[per] || per}`);
    for (const n in this.statE) { const e = this.statE[n], on = this.visible(this.unit(n)) && !(n === 'mutagen' && this.unit(n).count().isZero()); show(e, on); if (on) say(e.lastChild, this.some(this.seen(n).floor(), n)); }
    show(this.evolveB, ready.length); say(this.evolveB, `Evolve ${ready.length}`); const own = R.fork() || this.choosable() ? 1 : 0, waits = own + R.P.choices().length + R.ripe().length + R.due(); show(this.adaptB, waits); say(this.adaptB, waits > 1 ? `Adapt ${waits}` : 'Adapt'); this.paintActive(); show(this.askDot, R.st.unread > 0); this.findE.forEach((e, i) => show(e, i < R.st.finds)); show(this.hiveDot, false);
  }
  // zoomed in, the controls make way for a line about what you are looking at
  lens() {
    const cam = this.field.cam, on = cam.closer(); show(this.homeB, !cam.resting && !on); if (this._lens !== on) { this._lens = on; this.stageE.classList.toggle('close', on); } if (!on) { if (!this._told && !this.replay && !this.isOpen && !this.dialog.open && this.stage > 0 && this.field.bugs.length > 40) { this._told = true; let seen = null; try { seen = localStorage.getItem('swarm-to-scale:hint2'); localStorage.setItem('swarm-to-scale:hint2', '1'); } catch (e) { } if (!seen) { const touch = matchMedia('(pointer: coarse)').matches; this.toast(touch ? 'Hold a finger on an insect to read about it' : 'Point at an insect to read about it', null, 7000, touch ? 'Pinch or double-tap to look closer' : 'Scroll to look closer', true); } } return; }
    const w = this.field.followed; if (w && !w.g.odd) { say(this.lookB, `One of ${this.num(this.unit(w.g.name).count())} ${this.plural(w.g.name)}`); say(this.lookS, this.doing(w)); return; }
    const n = this.field.lookingAt(); if (!n) return; if (n === 'nest') { say(this.lookB, 'The nest'); say(this.lookS, 'Meat on the left, larvae on the right. Everything hatches from larvae.'); } else { say(this.lookB, `${this.num(this.unit(n).count())} ${this.unit(n).count().equals(1) ? this.unit(n).unittype.label : this.plural(n)}, level\u00a0${this.level(n)}`); say(this.lookS, `${this.does(n)}.`); }
  }
  announce(n, line) { this.title.classList.remove('slow'); const u = this.unit(n), p = u.prod[0]; this.title.replaceChildren(h('span', { text: line }), h('b', { text: this.name(n) }), p && h('span', { text: this.does(n) })); this.title.classList.remove('on'); void this.title.offsetWidth; this.title.classList.add('on'); }

  // tap an egg to hatch as many as you can afford
  // something new has come of it
  woke(w) {
    if (!w) return; if (w.kind === 'bond' && !w.first) { this.toast(`${w.n} is awake again`, null, 6000, w.t, true); return; }
    this.title.replaceChildren(h('span', { text: w.kind === 'part' ? w.h : w.kind === 'bond' ? 'Something woke in your swarm' : 'Your swarm has learned something' }), h('b', { class: 'words', text: w.n }), h('span', { text: w.t })); this.title.classList.remove('on', 'slow'); void this.title.offsetWidth; this.title.classList.add('on', 'slow'); if (w.kind !== 'part') this.field.mutate(CHAIN.concat(ARMY)); this.wait = {}; this._stale = 0;
  }
  paintTray(chain, army) {
    const next = ARMY.find(n => !this.owned(n)), fresh = next && this.buyable(this.unit(next)) && this.visible(this.unit(next)) && this.unit(next).isCostMet() ? [next] : [], few = army.slice(0, fresh.length && innerWidth < 800 ? 1 : 2), show5 = [...chain.slice(0, 3), ...(this._best && army.includes(this._best) && !few.includes(this._best) ? [...few.slice(0, -1), this._best] : few), ...fresh].filter(n => this.buyable(this.unit(n))), keep = show5.map(n => this.eggFor(n, fresh.includes(n)));
    this.place(this.tray, keep.map(e => ({ e })));
  }
  makes(n) { const p = this.unit(n).prod[0]; return p ? p.unit.name : null; }
  a(per) { return `a ${{ sec: 'second', min: 'minute', hr: 'hour', day: 'day' }[per] || per}`; }
  verb(p, one) { const v = p === 'meat' ? 'gather' : p === 'territory' ? 'take' : 'make'; return one ? v + 's' : v; }
  clean(q) { return q.replace(/\.0+(?=\D|$)/, ''); }
  and(l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || ''; }
  // "Your 9 queens make 18 drones a second"
  flow(n, your) { const u = this.unit(n), p = this.makes(n); if (!p) return ''; const [q, per] = this.rate(u.totalProduction()[p], { prod: u }), one = u.count().equals(1); return `${your ? 'Your ' : ''}${this.some(u.count().floor(), n)} ${this.verb(p, one)} ${this.clean(q)} ${this.plural(p)} ${this.a(per)}`; }
  // every upgrade bought for a creature is one level
  bought(n, what) { return this.unit(n).upgrades.list.reduce((a, p) => what.test(p.name) ? a + (+p.count() || 0) : a, 0); }
  level(n) { return this.R.level(n); }
  // how far a kind has come, as a tag like "lv3.5". It never goes back within a world, even when they are spent on something bigger
  grownTag(n) {
    const u = this.unit(n), e = u.upgrades.list.find(p => /empower$/.test(p.name)), far = this.far_ || (this.far_ = this.R.far()), { tier, step } = growthOf({ level: this.level(n), laps: Math.max(0, laps(u.count())), far, worlds: this.R.st.trips, empowered: e ? +e.count() : null });
    const best = this.R.p.grown || (this.R.p.grown = {}), now = tier * STEPS + step, was = best[n] || 0, k = best[n] = e && Math.floor(was / STEPS) !== tier ? now : Math.max(was, now), t = Math.floor(k / STEPS), q = k % STEPS; return t > 1 || q ? `lv${t}.${q}` : '';
  }
  skin(n) { const b = this.R.P.has('blight') && this.R.p.blight, k = this.grownTag(n); return [n, ...this.R.strains(n), ...(b && b.n === n ? ['sick'] : []), ...(k ? [k] : [])].join('~'); }
  // "nurse drones", once they are
  strain(n) { const c = this.crossed(n); return c ? [c] : this.R.strains(n).map(k => this.strainOf(k, n).n); }
  strainText(k, n) { return this.strainOf(k, n).t; }
  // what those levels did
  grown(n) {
    const fast = this.bought(n, /prod$/), twins = this.bought(n, /twin$/), l = []; if (this.bought(n, /empower$/)) l.push('they were empowered'); if (fast) l.push(`upgrades made it ${this.num(this.D.pow(2, fast))} times better`); if (twins) l.push(`each larva hatches ${this.num(this.unit(n).twinMult())}`);
    return l.length ? cap1(`${this.and(l)}.`) : 'Evolve it to raise its level.';
  }
  // "Each makes 2 drones a second"
  does(n) { const p = this.makes(n); if (!p) return ''; const [q, per] = this.rate(this.unit(n).eachProduction()[p], { prod: this.unit(n) }); return `Each ${p === 'meat' ? 'gathers' : p === 'territory' ? 'takes' : 'makes'} ${q.replace(/\.0+(?=\D|$)/, '')} ${/^1(\.0+)?$/.test(q) ? this.unit(p).unittype.label : this.plural(p)} a ${{ sec: 'second', min: 'minute', hr: 'hour', day: 'day' }[per] || per}`; }
  eggFor(n, isNew) {
    let r = this.eggs.get(n); if (!r) {
      r = { c: h('canvas', { width: 104, height: 104 }), made: h('canvas', { class: 'made', width: 60, height: 60 }), tag: h('em', {}, h('canvas', { width: 40, height: 40, 'aria-hidden': 'true' }), h('data')), nm: h('b'), s: h('span'), lv: h('u'), star: h('strong', { text: 'Best', hidden: true }) }; r.i = h('i', {}, r.c, r.made, r.lv, r.star, r.tag); r.lay = h('button', { class: 'lay', onclick: () => this.tapHatch(n) }, r.i); r.info = h('button', { class: 'info', onclick: () => this.card(n) }, r.nm, r.s, r.job = h('small')); r.e = h('div', { class: 'egg' }, r.lay, r.info); this.peeks(r.e, n); this.eggs.set(n, r);
      const p = this.makes(n), x = r.made.getContext('2d'); x.translate(30, 30); if (p === 'territory') { x.strokeStyle = INK; x.lineWidth = 5; x.lineCap = 'round'; x.setLineDash([0.5, 8.6]); x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, R = 18 + 2 * Math.sin(a * 3 + 1); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); } x.stroke(); } else if (p) { if (p !== 'meat') x.rotate(-Math.PI / 2); x.scale(40, 40); drawBug(x, p === 'meat' ? '@meat' : p, 0.8, p === 'meat' ? PALE : INK, p === 'meat' ? INK : PALE); } r.made.hidden = !p;
      say(r.job, p === 'meat' ? 'gather meat' : p === 'territory' ? 'take territory' : p ? `make ${this.plural(p)}` : '');
    }
    const skin = this.skin(n); if (r.isNew !== isNew || r.skin !== skin) { r.isNew = isNew; r.skin = skin; r.e.classList.toggle('new', isNew); const x = r.c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 104, 104); x.translate(52, 54); x.rotate(-Math.PI / 2); x.scale(76, 76); drawBug(x, skin, 0.8, isNew ? INK : PALE, isNew ? PALE : INK); }
    const u = this.unit(n), can = u.isCostMet(), many = can ? this.D.max(1, u.maxCostMet(1).floor()).times(u.twinMult()) : null, wait = can ? '' : this.waiting(n, () => Math.max(...u.eachCost().map(x => x.unit.count().greaterThanOrEqualTo(x.val) ? 0 : +x.unit.estimateSecsUntilEarned(x.val))));
    say(r.nm, cap1(isNew ? u.unittype.label : this.plural(n)) + (u.suffix ? ' ' + u.suffix : '')); say(r.s, isNew ? 'new' : this.num(this.seen(n))); show(r.lv, !isNew); say(r.lv, `Lv ${this.level(n)}`); say(r.tag.lastChild, can ? `+${this.num(many)}` : wait || 'later'); const lim = this.R.limit(n), lk = `${lim && lim.n}`; if (r.lk !== lk) { r.lk = lk; this.tiny(r.tag.firstChild, lim && lim.n); } r.e.classList.toggle('can', can); const top = can && n === this._best && ARMY.filter(q => this.owned(q)).length > 1; r.e.classList.toggle('best', top); show(r.star, top); const p = `${Math.round((can ? 1 : this.part(u.eachCost())) * 100)}%`; if (r.p !== p) { r.p = p; r.i.style.setProperty('--p', p); }
    const l = `${can ? `Hatch ${this.some(many, n)}` : `${this.name(n)}: ${wait ? `ready in ${wait}` : 'not enough yet'}`}. ${this.does(n)}`; if (r.l !== l) { r.l = l; r.lay.setAttribute('aria-label', l); r.info.setAttribute('aria-label', `About ${this.plural(n)}: you have ${this.num(u.count())}`); } return r.e;
  }
  tapHatch(n) {
    const u = this.unit(n); if (!u.isCostMet()) { const c = u.eachCost().find(c => c.unit.count().lessThan(c.val)); this.toast(`The next ${u.unittype.label} costs ${this.price([c])[0]}. You have ${this.num(c.unit.count())}.`, ['More', () => this.card(n)], 5200, this.does(n)); return; }
    const before = u.count(); this.do(() => this.cmd.buyMaxUnit({ unit: u, percent: 1 })); const got = this.unit(n).count().minus(before).floor(); if (got.greaterThan(0)) this.toast(`Hatched ${this.some(got, n)}`, ['Undo', () => this.undo()], 5200, this.does(n));
  }
  hatchNext() { const n = CHAIN[this.stage + 1]; if (n && this.unit(n).isCostMet()) this.do(() => this.cmd.buyUnit({ unit: this.unit(n), num: new this.D(1) })); }
  tapEgg() { const n = CHAIN[this.stage + 1]; if (!n) return; if (this.buyable(this.unit(n)) && this.unit(n).isCostMet()) this.hatchNext(); else { this.field.egg.beat = 1; this.card(n); } }
  openFind(i) { const r = this.R.openFind(); if (!r) return; const e = this.findE[i], x = e.offsetLeft + e.offsetWidth / 2, y = e.offsetTop; this.field.pop(x, y, `+${this.num(r.got)} ${TAB_NAME[r.kind]}`); for (let k = 0; k < 22; k++) this.field.bit(x, y + 20, Math.random() * 7, 60 + Math.random() * 240, 2 + Math.random() * 4, true); this.wait = {}; this.sample(); }

  // the drawer
  paint(ready) {
    const homeOf = u => { const t = TABS.find(t => t.from.includes(u.unit.name) || t.units.includes(u.unit.name)); return t && t.id; };
    for (const t of TABS) { const u = this.unit(t.id), on = this.visible(u), w = this.tabs[t.id]; show(w.e, on); if (!on) continue; say(w.b, this.num(u.count())); w.e.setAttribute('aria-selected', String(t.id === this.tab)); show(w.i, ready.some(p => homeOf(p) === t.id)); }
    if (!this.visible(this.unit(this.tab))) this.tab = 'meat';
    const tab = TABS.find(t => t.id === this.tab), res = this.unit(this.tab), v = res.velocity(), [q, per] = this.rate(v, { unit: res });
    say(this.rateT, this.tab === 'mutagen' || v.isZero() ? '' : `+${q}/${per}${this.tab === 'energy' && res.capValue() ? `, room for ${this.num(res.capValue())}` : ''}`);
    const units = tab.units.map(n => this.unit(n)).filter(u => this.visible(u) && (this.buyable(u) || !u.count().isZero())).reverse(), owned = units.filter(u => !u.count().lessThan(1));
    // newest first, and anything six steps down tucked away because it takes care of itself
    const deep = this.tab === 'meat' || this.tab === 'territory' ? units.slice(units.length - owned.length + 6) : [], fold = deep.length > 1 ? new Set(deep) : new Set(), keep = [];
    for (const n of tab.from) for (const p of this.upgradesOf(n)) if (this.tab !== 'energy' || p.type.class !== 'ability') keep.push(this.upgradeRow(p));
    if (this.tab === 'energy') keep.push(...this.upgradesOf('energy').filter(p => p.type.class === 'ability').map(p => this.upgradeRow(p)), ...this.crystalRow());
    const rows = units.filter(u => this.older || !fold.has(u)).map(u => this.unitRow(u)); ['energy', 'mutagen'].includes(this.tab) ? keep.unshift(...rows) : keep.push(...rows);
    this.place(this.list, keep);
    show(this.foldB, fold.size); const more = this.older ? 0 : [...fold].reduce((a, u) => a + this.upgradesOf(u.name).filter(p => p.isCostMet()).length, 0); say(this.foldB, this.older ? 'Hide the smaller creatures' : `Show ${fold.size} smaller creatures${more ? `, with ${more} upgrade${more === 1 ? '' : 's'} ready` : ''}`);
    for (const b of this.amounts) b.setAttribute('aria-pressed', String(b.dataset.v === this.amount));
    this.leave();
  }

  // ---- rows. Each is made once and then only told what changed.
  row(key, make) {
    let r = this.rows.get(key); if (r) return r;
    r = { b: h('b'), s: h('span'), em: h('em', { hidden: true }), top: h('strong', { class: 'deal', text: 'Best deal', hidden: true }), count: h('div', { class: 'count' }), i: h('i'), t: h('s'), nm: h('span') };
    let pic = null; const face = make.pic || key; if (BUGS[face] || STOCK[face]) { pic = h('canvas', { width: 84, height: 84, 'aria-hidden': 'true' }); const x = pic.getContext('2d'); x.translate(41, 42); x.scale(62, 62); if (STOCK[face]) x.scale(0.8, 0.8); drawBug(x, STOCK[face] ? face : this.skin(face), 0.8, STOCK[face] ? PALE : INK, STOCK[face] ? INK : PALE); }
    r.who = h('button', { class: 'who' + (pic ? ' bug' : ''), onclick: () => this.toggle(key) }, pic, r.b, r.s); r.buy = h('button', { class: 'buy', onclick: () => { make.buy(); } }, r.i, r.t);
    r.lv = h('small', { hidden: true }); r.line = h('div', { class: 'line' }, r.who, h('div', { class: 'num' }, r.count, r.lv), r.buy); r.more = h('div', { class: 'more', hidden: true }); r.next = h('button', { class: 'meters', hidden: true, onclick: () => this.toggle(key) }); r.e = h('div', { class: 'row' }, r.line, r.next, r.more); r.make = make; this.rows.set(key, r); return r;
  }
  fill(r, o) {
    const label = o.name; if (r._n !== label) { r._n = label; r.b.replaceChildren(label + '\u00a0', r.em, r.top); } show(r.top, o.best); show(r.lv, o.level); if (o.level) say(r.lv, `Lv ${o.level}`); show(r.em, o.ups); const tip = o.ups ? `${o.ups} upgrade${o.ups === 1 ? '' : 's'} ready` : ''; if (r._tip !== tip) { r._tip = tip; r.em.title = tip; r.em.setAttribute('aria-label', tip); r.em.setAttribute('role', 'img'); }
    say(r.s, o.sub); const was = r.count.textContent; say(r.count, o.count);
    if (o.bump != null) { if (r._bump != null && o.bump > r._bump && was !== o.count) { r.count.classList.remove('grew'); void r.count.offsetWidth; r.count.classList.add('grew'); } r._bump = o.bump; }
    show(r.buy, o.act); if (o.act) { if (r.buy.disabled === o.can) r.buy.disabled = !o.can; say(r.t, o.can ? o.act : o.wait || 'Not yet'); const w = o.can ? '0' : `${Math.round(o.part * 100)}%`; if (r.i.style.width !== w) r.i.style.width = w; const l = o.can ? o.aria : `${o.name}: not enough yet`; if (r._l !== l) { r._l = l; r.buy.setAttribute('aria-label', l); } }
    const isOpen = this.open === o.key; if (r.who.getAttribute('aria-expanded') !== String(isOpen)) r.who.setAttribute('aria-expanded', String(isOpen));
    if (isOpen && r.more.hidden) { r.more.hidden = false; r.live = r.make.details(r.more); } else if (!isOpen && !r.more.hidden) { r.more.hidden = true; r.more.replaceChildren(); if (r.scope) { r.scope.$destroy(); r.scope = null; } r.live = null; }
    if (isOpen && r.live) r.live(); this.meters(r, isOpen ? [] : o.next || []); return r;
  }
  // how close a creature's next upgrades are, side by side under its name
  meters(r, list) {
    show(r.next, list.length); if (!list.length) return; if (r.next.children.length !== list.length) r.next.replaceChildren(...list.map(() => h('span', {}, h('b'), h('em'), h('i', {}, h('u')))));
    const said = list.map((p, i) => {
      const [name, when, bar] = r.next.children[i].children, ready = p.isCostMet(), part = ready ? 1 : this.part(p.totalCost()), pct = part > 0 && part < 0.01 ? 'under 1%' : `${Math.floor(part * 100)}%`, eta = ready ? '' : this.waiting(p.name, () => { const e = p.estimateSecsUntilBuyable(); return e && e.val ? +e.val : Infinity; });
      const what = /twin$/.test(p.name) ? 'Twins' : /empower$/.test(p.name) ? 'Empower' : 'Faster', text = ready ? 'Ready' : eta && eta !== 'years' ? `${pct}, ${eta}` : pct; say(name, what); say(when, text); r.next.children[i].classList.toggle('ready', ready); const w = `${(part * 100).toFixed(1)}%`; if (bar.firstChild.style.width !== w) bar.firstChild.style.width = w; return `${what}: ${text}`;
    }).join('. '); if (r._next !== said) { r._next = said; r.next.setAttribute('aria-label', `Next upgrades. ${said}`); }
  }
  part(list) { return list.reduce((a, c) => { const x = c.unit.count(); return Math.min(a, x.greaterThanOrEqualTo(c.val) ? 1 : +x.dividedBy(c.val) || 0); }, 1); }

  unitRow(u) {
    const n = u.name, r = this.row(n, { buy: () => this.hatch(n), details: (box) => this.unitDetails(n, box) }); u = this.unit(n);
    const c = u.count(), can = u.isCostMet(), act = this.buyable(u), cost = act ? u.eachCost() : [], some = !c.lessThan(1), p = u.prod[0]; let many = new this.D(1);
    if (can && this.amount !== '1') many = this.D.max(1, u.maxCostMet(+this.amount).floor()); const out = many.times(u.twinMult());
    let sub = DOES[n] || ''; const gain = ARMY.includes(n) && can && some ? this.times((this.R.worth(n) || {}).by) : ''; if (p && some) { const [q, per] = this.rate(u.totalProduction()[p.unit.name], { prod: u }); sub = `${q} ${this.plural(p.unit.name)}/${per}${gain && gain !== '1×' ? `. Hatching max: ${gain}` : ''}`; } else if (!some && cost.length) sub = this.price(cost.filter(x => x.unit.name !== 'larva')).join(', ');
    return this.fill(r, { key: n, name: some && !c.equals(1) ? cap1(this.plural(n)) + (u.suffix ? ' ' + u.suffix : '') : this.name(n), sub, count: some ? this.num(c) : '', bump: Math.floor(laps(c)), act: act && `+${this.num(out)}`, can, part: act && !can ? this.part(cost) : 1, aria: `Hatch ${this.some(out, n)}`,
      wait: can || !act ? '' : this.waiting(n, () => Math.max(...cost.map(x => x.unit.count().greaterThanOrEqualTo(x.val) ? 0 : +x.unit.estimateSecsUntilEarned(x.val)))), best: n === this._best && can, level: some && (CHAIN.includes(n) || ARMY.includes(n)) ? this.level(n) : 0, next: n.startsWith('mutant') || !some ? [] : this.upgradesOf(n).filter(q => /(prod|twin|empower)$/.test(q.name)) });
  }
  unitDetails(n, box) {
    const r = this.rows.get(n), cost = h('p', { class: 'cost' }), each = h('p'), ups = h('div'), desc = this.compile(r, '<unitdesc unit="u"></unitdesc>', { u: this.unit(n) }); box.replaceChildren(h('p', {}, desc), cost, each, ups); let auto = null;
    return () => {
      const u = this.unit(n), act = this.buyable(u); show(cost, act); if (act) { const l = this.price(u.eachCost()); say(cost, `${u.twinMult().greaterThan(1) ? `${this.num(u.twinMult())} hatch for` : 'Each costs'} ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]}. ${this.limitText(n)}`); }
      const p = u.prod[0]; show(each, p); if (p) { const [q, per] = this.rate(u.eachProduction()[p.unit.name], { prod: u }); say(each, `Each makes ${q} ${this.plural(p.unit.name)}/${per}.`); }
      const rows = n.startsWith('mutant') ? [] : this.upgradesOf(n).map(x => this.upgradeRow(x)); rows.forEach((x, i) => { if (ups.children[i] !== x.e) ups.insertBefore(x.e, ups.children[i] || null); }); while (ups.children.length > rows.length) ups.lastChild.remove();
      if (act && !auto && this.R.canInstinct(n)) { const i = h('input', { type: 'checkbox', onchange: () => this.R.setInstinct(n, i.checked) }); auto = h('label', { class: 'check' }, i, 'Hatch these automatically, with a fifth of what you can afford'); box.append(auto); } if (auto) auto.firstChild.checked = !!this.R.st.instinct[n];
      this.digest(r);
    };
  }

  // the same upgrade can be listed in the drawer, under Evolve and on a creature's card: "where" keeps them apart
  upgradeRow(p, where = '') {
    const n = p.name, key = where + n, from = p.unit.name, r = this.row(key, { pic: from === 'invisiblehatchery' ? '@larva' : where !== 'card:' && BUGS[from] ? from : 'none', buy: () => this.grow(n), details: (box) => this.upgradeDetails(n, box, key) }); p = this.g.upgrade(n);
    const can = p.isCostMet(), cost = p.totalCost(), spell = p.type.class === 'ability', c = p.count(); let many = new this.D(1); if (can && !spell && this.amount !== '1') many = this.D.max(1, p.maxCostMet(+this.amount).floor());
    const top = p.type.maxlevel && c.greaterThanOrEqualTo(p.type.maxlevel); let name = cap1(p.type.label); if (n === 'hatchery') name = 'Hatcheries'; else if (n === 'expansion') name = 'Expansions'; else if (/^nexus\d/.test(n)) name = `Nexus ${n.slice(5)}`;
    const what = this.effect(p), rest = spell ? this.R.rested(n) : 0, costs = `Costs ${this.and(this.price(cost))}${rest > 60 ? `, or ${this.num(p.cost[0].val)} once rested, in ${this.soon(rest)}` : ''}`;
    if (spell) this.castMax(r, p, can);
    return this.fill(r, { key, name, sub: top ? what : what ? `${what}. ${costs}` : costs, count: n === 'hatchery' ? this.num(c.plus(1)) : spell || c.isZero() || /^nexus\d|cocooning/.test(n) ? '' : this.num(c), act: top ? '' : spell ? 'Cast' : many.equals(1) ? 'Buy' : `Buy ${this.num(many)}`, can, part: can ? 1 : this.part(cost), aria: `${spell ? 'Cast' : 'Buy'} ${p.type.label}`,
      wait: can || top ? '' : this.waiting(n, () => { const e = p.estimateSecsUntilBuyable(); return e && e.val ? +e.val : Infinity; }) });
  }
  // as many times as the energy allows, which comes to the same as casting it that often one by one
  castMax(r, p, can) {
    const n = can ? p.maxCostMet().floor() : new this.D(0), many = n.greaterThan(1); if (many && !r.max) { r.max = h('button', { class: 'buy max', onclick: () => { const q = this.g.upgrade(p.name); if (q.isCostMet()) this.do(() => this.cmd.buyMaxUpgrade({ upgrade: q, percent: 1 })); } }, r.maxT = h('s')); r.line.insertBefore(r.max, r.buy); } if (!r.max) return;
    show(r.max, many); r.line.classList.toggle('two', many); if (many) { say(r.maxT, `Max ${this.num(n)}`); const l = `Cast ${p.type.label} ${this.num(n)} times`; if (r._m !== l) { r._m = l; r.max.setAttribute('aria-label', l); } }
  }
  // an upgrade in a few words
  effect(p) {
    const n = p.name, out = (i) => p.effect[i].output(), u = p.unit, kind = u.unittype.label, made = this.makes(u.name);
    if (/twin$/.test(n)) { const t = u.twinMult(); return `Each larva hatches ${this.num(t.times(2))} ${this.plural(u.name)} instead of ${this.num(t)}`; }
    if (/prod$/.test(n) && made) { const each = u.eachProduction()[made], [q, per] = this.rate(each, { prod: u }), [q2] = this.rate(each.times(2), { prod: u }); return `Each ${kind} ${this.verb(made, true)} ${this.clean(q2)} ${this.plural(made)} ${this.a(per)} instead of ${this.clean(q)}`; }
    if (/empower$/.test(n)) return `Gives up every ${kind} you have for far stronger, far costlier ones`;
    switch (n) {
      case 'hatchery': { const [q, per] = this.rate(this.unit('larva').velocity().dividedBy(p.count().plus(1)), {}); return `${this.clean(q)} more larvae ${this.a(per)}`; }
      case 'expansion': return 'Larvae come 10% faster';
      case 'achievementbonus': return `Larvae come 0.1% faster for each of your ${this.num(new this.D(this.g.achievementPoints()))} achievement points`;
      case 'cocooning': return 'Keep larvae safe from spending';
      case 'nexus1': return 'Unlocks energy and spells';
      case 'larvarush': case 'territoryrush': case 'meatrush': return `+${this.num(out(0).plus(out(1)))} ${TAB_NAME[p.effect[0].unit.name]} at once`;
      case 'clonelarvae': { const e = p.effect[0], full = e.cap() && e.bank().greaterThan(e.cap()); return full ? `+${this.num(out(0))} larvae, as many as one cast can copy` : `Doubles your larvae: +${this.num(out(0))}`; }
      case 'swarmwarp': return `Skip ahead ${this.soon(+out(0))}`;
      case 'clonearmy': return 'Copy your whole army';
    }
    if (/^nexus/.test(n)) return 'More energy and more spells'; if (/^mutate/.test(n)) { const u = p.effect.map(e => e.unit && e.unit.name).find(x => x && x.startsWith('mutant')); return u ? DOES[u] : ''; } return '';
  }
  upgradeDetails(n, box, key = n) {
    const r = this.rows.get(key), cost = h('p', { class: 'cost' }), can = this.g.upgrade(n).cost.length && !/^mutate/.test(n) && this.g.upgrade(n).type.class !== 'ability', hush = can && h('button', { class: 'plain', onclick: () => { this.R.setHush(n, !this.R.hushed(n)); this._stale = 0; this.sample(); } }), hushT = can && h('p', { class: 'cost' }); box.replaceChildren(h('p', {}, this.compile(r, '<upgradedesc upgrade="u"></upgradedesc>', { u: this.g.upgrade(n) })), cost, ...(can ? [h('div', { class: 'acts' }, hush), hushT] : []));
    return () => { if (can) { const q = this.R.hushed(n); say(hush, q ? 'Bring it back to Evolve' : 'Silence this upgrade'); say(hushT, q ? 'Silenced: it only shows here in the Hive.' : ''); show(hushT, q); } const l = this.price(this.g.upgrade(n).totalCost()); say(cost, `Costs ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]}.`); this.digest(r); };
  }
  crystalRow(where = '') {
    const u = this.unit('crystal'); if (!this.visible(u) || u.count().lessThan(1)) return []; const e = this.unit('energy');
    return [this.fill(this.row(where + 'crystal', { pic: 'none', buy: () => this.do(() => this.cmd.buyMaxUnit({ unit: this.unit('energy'), percent: 1 })), details: (box) => { box.replaceChildren(h('p', { text: 'Frozen energy. It keeps for as long as you like, even through ascending. Thawing it also raises how much energy you can hold.' })); return null; } }), { key: where + 'crystal', name: 'Crystals', sub: 'Thaw them into energy', count: this.num(u.count()), act: 'Thaw', can: e.isCostMet(), part: 1, aria: 'Thaw all crystals', wait: 'Not yet' })];
  }
  // the original's own descriptions, with their live numbers
  compile(r, html, vars) { if (r.scope) r.scope.$destroy(); const s = this.root.$new(true); Object.assign(s, vars); r.scope = s; const e = this.inj.get('$compile')(html)(s)[0]; this.root.$applyAsync(); return e; }
  digest(r) { if (r.scope) try { r.scope.$digest(); } catch (e) { } }

  leave() {
    show(this.leaveE, this.tab === 'mutagen'); if (this.tab !== 'mutagen') return; const g = this.g, cost = g.ascendCost(), e = this.unit('energy').count(), ok = e.greaterThanOrEqualTo(cost), cap = this.unit('energy').capValue();
    say(this.leaveT, `Start over somewhere new and activate ${this.num(this.unit('premutagen').count())} mutagen. Creatures, upgrades and adaptations stay behind.`); this.leaveG.style.width = `${Math.min(1, +e.dividedBy(cost) || 0) * 100}%`;
    let t = `${this.num(e)} of ${this.num(cost)} energy`; if (!ok) t += cost.greaterThan(cap) ? '. That is more than you can hold. Casting spells brings the price down.' : ` (${this.waiting('ascend', () => +g.ascendCostDurationSecs(cost)) || 'waiting'})`; say(this.leaveC, t);
    const free = this.unit('freeRespec').count(); show(this.respecB, !g.respecSpent().isZero()); this.respecB.disabled = !(free.greaterThan(0) || g.isRespecCostMet()); say(this.respecB, free.greaterThan(0) ? 'Take back spent mutagen' : `Take back spent mutagen for ${this.num(g.respecCost())} energy`);
  }

  // ---- sheets
  // one page at a time. If another was up a moment ago the new one takes its place without the whole sheet leaving and coming back.
  sheet(title, ...body) {
    const d = this.dialog, turn = this.page != null, H = turn && innerWidth < 600 ? d.offsetHeight : 0; this.live = null; this.showActive(false); d.replaceChildren(h('div', { class: turn ? 'sheet turn' : 'sheet', tabindex: '-1', autofocus: '' }, h('header', {}, h('h2', { text: title }), h('button', { class: 'x', 'aria-label': 'Close', onclick: () => d.close() })), body));
    if (!d.open) d.showModal(); if (!turn) this.sheetAt = performance.now(); this.page = title; d.firstChild.focus({ preventScroll: true }); d.scrollTop = 0; if (H) queueMicrotask(() => { if (d.open) this.stand(H); });
  }
  pic(name, size, ink = INK, pale = PALE) { const c = h('canvas', { width: size * 2, height: size * 2, 'aria-hidden': 'true', style: `width:${size}px;height:${size}px;flex:none` }), x = c.getContext('2d'); x.translate(size, size); const k = size * 2 * (STOCK[name] ? 0.8 : /~/.test(name) ? 0.62 : 0.74); if (!STOCK[name]) x.rotate(-Math.PI / 2); x.scale(k, k); drawBug(x, name, 0.8, STOCK[name] ? pale : ink, STOCK[name] ? ink : pale, k); return c; }
  place(box, rows) {
    if (box.children.length === rows.length && rows.every((r, i) => box.children[i] === r.e)) return; const put = () => { rows.forEach((r, i) => { if (box.children[i] !== r.e) box.insertBefore(r.e, box.children[i] || null); }); while (box.children.length > rows.length) box.lastChild.remove(); };
    if (this.gliding || !box.firstChild) put(); else if (this.dialog.contains(box)) this.reshape(() => this.glide(box, put, { near: this.near(box) })); else this.glide(box, put);
  }

  // larvae first, then the biggest creatures, then the strongest soldiers
  byWeight(list) { const w = (u) => { const n = u.unit.name, c = CHAIN.indexOf(n), a = ARMY.indexOf(n); return c >= 0 ? 1000 - c : a >= 0 ? 2000 - a : 0; }; return list.map((u, i) => [w(u), i, u]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]); }
  // twin upgrades stop being worth it for a creature after a while
  hushTwins() {
    if (!CHAIN.concat(ARMY).some(n => this.unit(n).upgrades.list.some(p => /twin$/.test(p.name) && p.isVisible()))) return null; const seg = h('div', { class: 'seg' }), note = h('p', { style: 'margin-top:8px' });
    const draw = () => { const v = this.R.twins(); seg.replaceChildren(...[['', 'All'], ['old', 'Newest only'], ['all', 'None']].map(([k, t]) => h('button', { text: t, 'aria-pressed': String(v === k), onclick: () => { this.R.setTwins(k); this._stale = 0; this.sample(); draw(); } }))); say(note, v === 'old' ? 'Offered for your three newest creatures and two newest soldiers. The rest are silent, and only show in the Hive.' : v === 'all' ? 'All silent. They only show in the Hive.' : 'Offered for every creature.'); }; draw(); return h('div', {}, h('h3', { text: 'Twin upgrades' }), seg, note);
  }
  // what evolving would buy, and what each of those does
  evolveSheet() {
    const all = h('button', { class: 'solid wide', onclick: () => this.buyAll() }), kept = h('p', { text: 'Keeps at least four fifths of every creature and half your meat.' }), easy = h('div'), none = h('p', { text: 'Nothing to buy right now. Upgrades turn up here as soon as you can afford them.' }), hardT = h('div', {}, h('h3', { text: 'Your call' }), h('p', { text: 'You can afford these too, but they would use up a lot of your creatures.' })), hard = h('div');
    this.sheet('Evolve', h('p', { text: 'Upgrades make every creature of a kind better, the ones you have and the ones you hatch later. Most can be bought again and again, for more each time. They last until you leave this world.' }), h('div', { class: 'top-gap' }, all, kept), none, easy, hardT, hard, this.hushTwins());
    const live = this.live = () => {
      const e = this.byWeight(this.R.easyUpgrades()), names = new Set(e.map(u => u.name)), other = this.byWeight(this.g.availableAutobuyUpgrades().filter(u => !names.has(u.name) && !this.R.hushed(u.name))); show(all, e.length); show(kept, e.length); show(none, !e.length); say(all, e.length === 1 ? 'Buy it' : `Buy all ${e.length}`);
      this.place(easy, e.map(u => this.upgradeRow(u, 'evolve:'))); show(hardT, other.length); this.place(hard, other.map(u => this.upgradeRow(u, 'evolve:')));
    }; live();
  }

  // everything about one creature
  card(n) {
    const now = h('p', { class: 'now' }), lv = h('p'), strainE = h('div', { class: 'strain' }), born = h('p'), into = h('p'), needs = h('div', { class: 'needs' }), acts = h('div', { class: 'acts' }), ups = h('div'), worth = h('p', { class: 'worth' }), tools = h('div', { class: 'acts' }), upsT = h('h3', { text: 'Upgrades' }), auto = h('input', { type: 'checkbox', onchange: () => this.R.setInstinct(n, auto.checked) }), autoL = h('label', { class: 'check' }, auto, 'Hatch these automatically, with a fifth of what you can afford');
    const many = [['1', 0], ['25%', 0.25], ['Max', 1]].map(([t, part]) => { const b = h('button', { class: 'plain', onclick: () => { const u = this.unit(n); this.do(() => part ? this.cmd.buyMaxUnit({ unit: u, percent: part }) : this.cmd.buyUnit({ unit: u, num: new this.D(1) })); } }); b.share = part; b.t = t; return b; }); acts.append(...many);
    const army = ARMY.includes(n), i = (army ? ARMY : CHAIN).indexOf(n), above = !army && CHAIN[i + 1];
    this.sheet(this.name(n), h('div', { class: 'intro' }, this.pic(this.skin(n), 84), h('div', {}, h('p', { class: 'lead', text: `${this.does(n)}.` }), now)), lv, strainE, h('h3', { text: 'What goes into one' }), needs, acts, worth, autoL, tools, h('h3', { text: 'How it fits in' }), born, into, upsT, ups);
    const live = this.live = () => {
      const u = this.unit(n), have = u.count(), cost = u.eachCost(), can = u.isCostMet(), sells = this.buyable(u); say(now, have.lessThan(1) ? 'You have none yet.' : `${this.flow(n, true)}.`); lv.replaceChildren(h('strong', { text: `Level ${this.level(n)}. ` }), this.grown(n)); const key = `${this.skin(n)} ${this.R.ripe().includes(n)}`; if (strainE.key !== key) { strainE.key = key; strainE.replaceChildren(...this.R.strains(n).map(k => h('p', {}, h('strong', { text: `${this.strainOf(k, n).n} strain. ` }), this.strainText(k, n))), ...(this.R.ripe().includes(n) ? [h('button', { class: 'solid', text: 'Choose a strain', onclick: () => this.strainSheet(n) })] : [])); }
      if (needs.children.length !== cost.length) needs.replaceChildren(...cost.map(() => h('div', {}, h('span'), h('span'), h('i', {}, h('b'))))); cost.forEach((c, k) => { const [t, got, bar] = needs.children[k].children, x = c.unit.count(), ok = x.greaterThanOrEqualTo(c.val), last = this.R.limit(n).n === c.unit.name; needs.children[k].classList.toggle('first', last); say(t, this.some(c.val, c.unit.name)); say(got, ok ? `${last ? 'runs out first, ' : ''}you have ${this.num(x)}` : `${this.num(c.val.minus(x).ceil())} to go`); bar.firstChild.style.width = `${ok ? 100 : Math.floor((+x.dividedBy(c.val) || 0) * 100)}%`; });
      let shown = new this.D(0); show(acts, sells); for (const b of many) { const c = can ? (b.share ? this.D.max(1, u.maxCostMet(b.share).floor()) : new this.D(1)).times(u.twinMult()) : null; b.disabled = !can; say(b, can ? `Hatch ${this.num(c)}${b.share === 1 ? ' (max)' : ''}` : b.t); show(b, !c || !b.share || c.greaterThan(shown)); if (c && c.greaterThan(shown)) shown = c; }
      show(autoL, sells && this.R.canInstinct(n)); auto.checked = !!this.R.st.instinct[n];
      const parent = above && this.owned(above) ? above : null; say(born, `${u.twinMult().greaterThan(1) ? `Each larva hatches ${this.num(u.twinMult())} of them.` : 'Each one hatches from a larva.'}${parent ? ` They also come for free: ${this.flow(parent, true).replace(/^Your/, 'your')}.` : ''}`);
      const next = above && this.unit(above).eachCost().find(c => c.unit.name === n); say(into, army ? 'Territory buys expansions, which speed up your larvae.' : next ? `Every ${this.unit(above).unittype.label} is made out of ${this.some(next.val, n)}, so ${this.plural(n)} are what you save up for the next bigger creature.` : ''); show(into, into.textContent);
      const P = this.R.P, aim = P.s.goal && P.s.goal.unit === n, k2 = `${sells && !can && P.has('goal')}${aim}${P.canMolt(n)}${P.has('follow') && this.owned(n)}`; if (tools.key !== k2) { tools.key = k2; tools.replaceChildren(...[sells && !can && P.has('goal') && h('button', { class: 'plain', text: aim ? 'Stop saving' : 'Save for this', onclick: () => { P.setGoal(aim ? null : { unit: n }); this.wait = {}; live(); this.sample(); } }), P.has('follow') && this.owned(n) && h('button', { class: 'plain', text: 'Follow one', onclick: () => this.follow(n) }), P.canMolt(n) && h('button', { class: 'plain', text: 'Molt', title: 'Shed the newest strain for another. Three in ten are rare.', onclick: () => this.moltSheet(n) })].filter(Boolean)); } say(worth, sells && can ? cap1(this.worthText(n)) : ''); show(worth, worth.textContent);
      const l = this.upgradesOf(n); show(upsT, l.length); this.place(ups, l.map(p => this.upgradeRow(p, 'card:')));
    }; live();
  }

  // how the whole thing works, with the numbers as they are now
  // everything there is to know about the game. Behind one of the totals it shares a page with where that comes from.
  guide(at) { if (STOCKS[at]) { this.stockSheet(at); return; } this.sheet('How it all works', this.about()); this.mark_(at); }
  mark_(at) { const e = at && this.dialog.querySelector('#about-' + at); if (e) { e.classList.add('here'); e.scrollIntoView({ block: 'start' }); } }
  about() {
    const G = this.g, cost = (n, of) => { const c = this.unit(n).eachCost().find(c => c.unit.name === of); return c ? this.some(c.val, of) : ''; }, chain = CHAIN.filter(n => this.owned(n)).reverse(), army = ARMY.filter(n => this.owned(n)).reverse();
    const pace = (n) => { const v = this.unit(n).velocity(); if (v.isZero()) return ''; const [q, per] = this.rate(v, {}); return ` You are getting ${this.clean(q)} ${this.a(per)}.`; };
    const part = (id, face, title, text) => { const e = h('section', { class: 'part', id: 'about-' + id }, face ? this.pic(face, 46, INK, PALE) : h('i'), h('div', {}, h('h3', { text: title }), h('p', { text }))); return e; };
    const doing = chain.concat(army).map(n => { const t = h('span', { text: this.flow(n) }), b = h('button', { onclick: () => this.card(n) }, this.pic(this.skin(n), 30), t); b.n = n; b.t = t; return b; });
    this.live = () => { for (const b of doing) say(b.t, this.flow(b.n)); }; return [h('p', { text: 'Leave it alone and your swarm grows. Look in now and then, hatch what you can, and evolve.' }), h('button', { class: 'plain wide notes', onclick: () => this.notesSheet() }, h('b', { text: 'Field notes' }), h('span', { text: `${this.R.found()[0]} uncovered` }), this.R.st.unread > 0 && h('i')),
      doing.length > 0 && [h('h3', { text: 'What everyone is doing' }), h('p', { text: 'Tap one to read more about it.' }), h('div', { class: 'doing' }, doing)],
      part('meat', '@meat', 'Meat', `Pays for every creature. Only drones gather it, so everything bigger is really a way to get more drones.${pace('meat')}`),
      part('larva', '@larva', 'Larvae', `Every creature hatches from a larva, so running out of them is what usually holds you back. Hatcheries bring more and cost meat. Expansions speed them up and cost territory.${pace('larva')}`),
      part('limit', '@glass', 'What holds you back', 'The little picture beside the number on an egg is whatever runs out first: larvae, meat, or the smaller creature it is made of. Hold the egg to see the full cost.'),
      part('chain', 'queen', 'Bigger creatures', `Each one makes the next one down: queens make drones, nests make queens, and so on. A bigger creature is made out of smaller ones. A queen takes ${cost('queen', 'drone')} and a nest takes ${cost('nest', 'queen')}. That sets you back at first, then pays off for as long as it lives.`),
      part('territory', 'swarmling', 'Soldiers and territory', `Soldiers make nothing themselves. They take territory, and territory buys expansions, which speed up your larvae. The line of white stones is your border.${this.owned('swarmling') || army.length ? pace('territory') : ''}`),
      part('egg', CHAIN[(this.stage ?? -1) + 1] || '@egg', 'The egg in the middle', 'Your next, bigger creature. It grows as you get closer to affording it, and the line under the swarm says what is missing. Tap it to see everything it needs.'),
      part('evolve', '@up', 'Evolve', 'Buys upgrades: drones that gather twice as much, larvae that hatch twins, more hatcheries. You see what each one does before you buy, and you can see it on the ground afterwards. Every upgrade raises a creature one level, and creatures change shape as they go: a little with every few levels and every tenfold in number, and a lot with each tier. Soldiers go up a tier each time you empower them. Very slowly, over months, they also stop being flat: first a shadow, then an edge of light, then rounded bodies on legs that stand, and in the end a polish. You can switch that off under Parts, as Light. Faster ones walk faster. Twins leave pairs of eggs round their chamber. A hatchery adds a brood cell by your larvae, and an expansion adds a mound on your border. Upgrades you are tired of can be silenced, so they only show in the Hive.'),
      part('adapt', '@perk', 'Adapt', 'At a million meat, and again every time you have a thousand times more, you pick a perk for this world, until you have them all. The same button lights up when a creature is ready to take on a strain.'),
      part('active', '@ring', 'Active', 'Whatever is going on right now, and what you can set going: expeditions, orders, giants, rivals, spells and songs, as you come across them. The number is how many are under way. None of it needs you there.'),
      part('finds', '@egg', 'White eggs with a black outline', 'Brought back by your scouts, one every four hours. Up to three wait for you. Each holds about an hour of meat, larvae, territory or energy, and a meat one gives the whole food chain an hour of growth too.'),
      part('energy', 'moth', 'Energy', `Comes from nexuses, which you buy as upgrades. Tap the energy button at the top to spend it on spells, such as a rush of larvae or skipping ahead in time. Each cast tires the swarm, so the next one of the same spell costs half as much again until it has rested for a few hours: a little at every visit goes further than a lot at once. With two nexuses it can keep up a song as well, for a share of your energy. Bonuses to energy add up, and the more you have the less each one adds. You can only hold so much, so it is worth using.${this.visible(this.unit('energy')) ? pace('energy') : ''}`),
      part('mutagen', 'bat', 'Mutagen and new worlds', 'Hatcheries and expansions sometimes turn up mutagen. It sleeps until you leave for a new world, which costs energy and starts you over with almost nothing. Then it wakes up and makes every swarm after that stronger.'),
      part('view', 'spider', 'What you are looking at', 'At first there is one bug on screen for each one you own. Every kind is a little bigger than the one before it and has a room of its own dug to fit, so each new creature needs more ground and the hive grows. When a room is full the ones in it squeeze up a little, and in a big swarm each bug stands for many. No two swarms dig the same hive, and every new world has another. The swarm digs them itself: a few at the tip of a tunnel, carrying the soil out, and more moving in as the room gets bigger. It goes on while you are away, and old nests grow side pockets and ways through to their neighbours. Soldiers push the border out behind the diggers. Paths across open ground are only there because someone walked them: a scout finds food, tells the others, and the trail fades once it is gone. The white ones that walk in from outside are raiders from another colony. Your soldiers see them off. Meat is piled on the left of the egg and larvae on the right. Drag to look around, pinch or scroll to zoom, and tap the black egg button to come back. Hold a finger on an insect, or point at it with a mouse, to see its level and what it makes.')];
  }

  // whatever is waiting to be chosen: adaptations first, then creatures that are ready to change
  adapt() { if (this.R.due() && this.draftSheet()) return; const n = this.R.ripe()[0], c = this.R.P.choices()[0]; if (n) this.strainSheet(n); else if (c) this.next(c); else { this.dialog.close(); if (this.R.fork()) this.showNature('fork'); else if (this.choosable()) this.showNature('settle'); } }
  // a nudge, and no more, unless you have seen this one before
  stir(k, n) { const b = this.R.stirs(k, n); return b && h('span', { class: 'plus', text: this.R.st.seen.bonds[b] ? `Wakes ${BONDS[b].n}: ${BONDS[b].t.toLowerCase()}` : 'Something stirs.' }); }
  strainSheet(n) {
    const offer = this.R.offerFor(n), many = this.plural(n), again = this.R.strains(n).length, wild = Object.keys(this.R.st.seen.strains).length;
    this.sheet(`Your ${many} are changing`, h('p', { text: again ? 'They have come so far that there is room for a second strain.' : wild ? 'Pick the strain they take on. It lasts until you leave this world.' : 'A creature that has been upgraded enough takes on a strain of its own. Pick one of three. It lasts until you leave this world.' }), offer.map(k => h('button', { class: 'option pick', onclick: () => {
      this.do(() => this.R.become(n, k)); for (const r of this.rows.values()) r.e.remove(); this.rows.clear(); this.dialog.close(); this.sample(); this.field.mutate([n]); if (this.R.ripe().length || this.R.due()) this.adapt(); else this.toast(`${cap1(many)}: ${(ARMY.includes(n) && STRAINS[k].army || STRAINS[k].n).toLowerCase()} strain`, null, 5000);
    } }, this.pic([this.skin(n), k].join('~'), 76), h('div', {}, h('b', { text: `${ARMY.includes(n) && STRAINS[k].army || STRAINS[k].n}s` }), h('span', { text: this.strainText(k, n) }), this.stir(k, n)))));
  }
  // what has been uncovered so far
  notesSheet() {
    const st = this.R.st, [got, all] = this.R.found(), hint = this.R.hint(), top = this.R.top(), up = this.R.bonds(); st.unread = 0;
    const list = (o, has, line) => h('div', { class: 'list' }, Object.keys(o).filter(has).map(k => h('div', {}, h('b', { text: o[k].n }), h('span', { text: line(o[k], k) })))), left = (o, has) => { const n = Object.keys(o).filter(k => !has(k)).length; return n > 0 && h('p', { class: 'left', text: `${n} still unknown` }); };
    const S = k => st.seen.strains[k], B = k => st.seen.bonds[k], H = k => st.habits[k], M = Object.keys(st.memory).filter(k => TRAITS[k]);
    this.sheet('Field notes', h('p', { text: got ? `You have uncovered ${got} of ${all} things about your swarm.` : 'Nothing yet. A swarm keeps its secrets until it is ready.' }), hint && h('p', { class: 'hint', text: hint }),
      h('h3', { text: 'Strains' }), h('p', { text: `A creature takes on a strain at level ${STRAIN_AT[0]}. Upgrades raise its level.` }), h('div', { class: 'strains' }, Object.keys({ ...STRAINS, ...(this.R.P.has('molt') ? RARE : {}) }).map(k => h('figure', { class: S(k) ? '' : 'dark' }, this.pic(S(k) ? `drone~${k}` : 'drone', 58), h('figcaption', { text: S(k) ? (STRAINS[k] || RARE[k]).n : '?' })))),
      this.R.P.has('hidden') && [h('h3', { text: 'Rare insects' }), h('p', { text: 'They only turn up in certain company.' }), h('div', { class: 'strains' }, Object.keys(STRAYS).map(k => { const q = this.R.p.strays[k]; return h('figure', { class: q ? '' : 'dark' }, this.pic(k, 58), h('figcaption', { text: q ? STRAYS[k].n : '?' })); }))],
      h('h3', { text: 'Bonds' }), h('p', { text: 'Some adaptations and strains wake something when they live side by side.' }), list(BONDS, B, (b, k) => `${b.t}${up.includes(k) ? ' Awake now.' : ''}`), left(BONDS, B),
      h('h3', { text: 'Habits' }), h('p', { text: 'Learned from how you play, and kept in every world.' }), list(HABITS, H, b => `${b.how} ${b.t}`), left(HABITS, H),
      M.length > 0 && [h('h3', { text: 'Memories' }), h('p', { text: 'Adaptations carried over from worlds you left.' }), h('div', { class: 'list' }, M.map(k => h('div', {}, h('b', { text: TRAITS[k].n + (st.memory[k] > 1 ? ` ×${st.memory[k]}` : '') }), h('span', { text: TRAITS[k].t }))))]);
    this.sample();
  }
  draftSheet() {
    const offer = this.R.draft(); if (!offer) return false;
    this.sheet('Choose an adaptation', h('p', { text: 'Your swarm has grown enough to change for good. Pick one. It lasts until you leave this world' + (this.R.left() > 1 ? ', and the next chance comes when you have a thousand times more meat.' : '. It is the last one there is.') }), offer.map(k => h('button', { class: 'option', onclick: () => { this.R.adapt(k); this.dialog.close(); this.sample(); this.toast(`${TRAITS[k].n} it is`, null, 5000, this.R.left() ? '' : 'Your swarm now has every adaptation there is. The next ones come in another world.'); if (this.R.due() || this.R.ripe().length) this.adapt(); } }, h('b', { text: TRAITS[k].n }), h('span', { text: TRAITS[k].t }), this.R.has(k) > 0 && h('span', { class: 'plus', text: `You have ${this.R.has(k)}. They add up.` }), this.stir(k)))); return true;
  }
  // before leaving: one adaptation comes along for good
  worldSheet() { const l = this.R.keepable(), ok = this.unit('energy').count().greaterThanOrEqualTo(this.g.ascendCost()); if (!ok || !l.length) { this.worldsSheet(null); return; }
    this.sheet('What should it remember?', h('p', { text: 'Leaving clears every adaptation and strain but one. The one you pick here comes along into every world from now on.' }), l.map(k => h('button', { class: 'option', onclick: () => this.worldsSheet(k) }, h('b', { text: TRAITS[k].n }), h('span', { text: TRAITS[k].t })))); }
  worldsSheet(keep) {
    const ok = this.unit('energy').count().greaterThanOrEqualTo(this.g.ascendCost());
    this.sheet('Choose a world', h('p', { text: ok ? 'Harsher worlds give more mutagen.' : `You need ${this.num(this.g.ascendCost())} energy to go. They will wait for you.` }), this.R.choices().map((w, i) => h('button', { class: 'option', disabled: !ok, onclick: () => { let done = null; this.do(() => { done = this.R.ascend(i, this.cmd, keep); }); if (done) { this.dialog.close(); this.tab = 'meat'; this.drawer(false); this.sample(); this.toast(`Welcome to ${done.name}`); setTimeout(() => { if (!this.dialog.open && this.choosable()) this.showNature('settle'); }, 1600); } } },
      h('b', { text: w.name }), h('span', { text: w.dare ? DARES.find(d => d.id === w.dare).t : GOOD[w.good].t }), w.bad && h('span', { class: 'bad', text: BAD[w.bad].t }), w.bonus > 0 && h('span', { class: 'plus', text: `${Math.round(w.bonus * 100)}% more mutagen` }))));
  }
  menuSheet() {
    const { g, opt, R } = this, st = R.st, note = h('p', { 'aria-live': 'polite' }), box = h('textarea', { rows: 3, placeholder: 'Paste a save here', spellcheck: 'false', 'aria-label': 'Save to load' });
    const pick = (get, set, list) => { const s = h('div', { class: 'seg' }); const draw = () => s.replaceChildren(...list.map(([v, t]) => h('button', { text: t, 'aria-pressed': String(get() === v), onclick: () => { set(v); draw(); this.sample(); } }))); draw(); return s; };
    const auto = h('input', { type: 'checkbox', onchange: () => R.setAuto(auto.checked) }); auto.checked = !!st.auto;
    const word = h('input', { type: 'text', placeholder: 'Type start over', 'aria-label': 'Type start over to unlock', autocomplete: 'off', oninput: () => { wipe.disabled = word.value.trim().toLowerCase() !== 'start over'; } }), wipe = h('button', { class: 'plain', text: 'Erase everything', disabled: true, onclick: () => { wipe.disabled = true; this.startOver(); } });
    const has = Object.keys(st.traits).filter(k => TRAITS[k]), won = g.achievementsSorted().filter(a => a.isEarned());
    this.sheet('Menu', this.cloud.base && !this.cloud.shelf && [h('h3', { text: 'Play on every device' }), this.cloud.page()], h('div', { class: 'acts' }, h('button', { class: 'plain', text: 'Undo last action', disabled: !this.canUndo(), onclick: () => { this.dialog.close(); this.undo(); } })), h('label', { class: 'check' }, auto, 'Buy upgrades automatically'), this.hushTwins(),
      R.P.has('auto') && [h('h3', { text: 'Automatic hatching' }), h('p', { text: 'How much of what you can afford it may use, and how many larvae it leaves alone.' }), pick(() => R.p.share, v => R.change(() => { R.p.share = v; }), [[0.2, 'A fifth'], [0.5, 'Half'], [1, 'All']]), h('div', { style: 'height:8px' }), pick(() => R.p.keep, v => R.change(() => { R.p.keep = v; }), [[0, 'Keep none'], [100, '100'], [1e4, '10,000'], [1e6, '1M'], [1e9, '1B']])],
      h('h3', { text: 'View' }), h('div', { class: 'acts' }, R.P.has('side') && h('button', { class: 'plain', text: this.field.side ? 'Seen from above' : 'Seen from the side', onclick: () => { this.dialog.close(); this.drawer(false); this.turnSide(!this.field.side); } }), R.P.has('still') && h('button', { class: 'plain', text: 'Just watch', onclick: () => this.still(true) }), R.P.has('sound') && h('button', { class: 'plain', text: this.hum && this.hum.on ? 'Turn sound off' : 'Turn sound on', onclick: e => { this.sound(!(this.hum && this.hum.on)); e.target.textContent = this.hum.on ? 'Turn sound off' : 'Turn sound on'; } })),
      h('h3', { text: 'Parts of the game' }), h('p', { text: 'See every new part, and switch off any you do not like.' }), h('div', { class: 'acts' }, h('button', { class: 'plain', text: 'Show the parts', onclick: () => this.partsSheet() })),
      st.world && [h('h3', { text: st.world.name }), h('p', { text: [GOOD[st.world.good], BAD[st.world.bad], DARES.find(d => d.id === st.world.dare)].filter(Boolean).map(w => w.t).join('. ') + '.' })],
      has.length > 0 && [h('h3', { text: 'Adaptations' }), h('div', { class: 'list' }, has.map(k => h('div', {}, h('b', { text: TRAITS[k].n + (st.traits[k] > 1 ? ` ×${st.traits[k]}` : '') }), h('span', { text: TRAITS[k].t }))))],
      h('h3', { text: 'Numbers' }), pick(() => opt.notation(), v => opt.notation(v), [['standard-decimal', '1.23M'], ['scientific-e', '1.23e6']]), h('h3', { text: 'Rates' }), pick(() => opt.velocityUnit().name, v => opt.velocityUnit(v), [['sec', 'Second'], ['min', 'Minute'], ['hr', 'Hour'], ['day', 'Day']]),
      h('p', { style: 'margin-top:18px', text: `${Math.round(this.field.dust.drawn + this.field.bugs.length).toLocaleString('en')} bugs on screen${this.field.fps ? ` at ${Math.round(this.field.fps)} frames a second` : ''}` }), h('h3', { text: 'Your save' }), this.cloud.base && !this.cloud.shelf ? h('p', { text: 'You can also move a swarm by hand: copy the save here and load it somewhere else.' }) : this.cloud.page(), h('div', { style: 'height:12px' }), box,
      h('div', { class: 'acts' }, h('button', { class: 'plain', text: 'Copy my save', onclick: async () => { g.save(); const t = g.session.exportSave(); try { await navigator.clipboard.writeText(t); say(note, 'Copied.'); } catch (e) { box.value = t; box.select(); say(note, 'Your browser blocked copying, so the save is in the box, selected.'); } } }), h('button', { class: 'plain', text: 'Load this save', onclick: () => { try { this.load(box.value.trim()); say(note, 'Loaded.'); } catch (e) { say(note, 'That is not a save this game can read. Nothing was changed.'); } } })), note,
      won.length > 0 && [h('h3', { text: `Achievements: ${g.achievementPoints()} of ${g.achievementPointsPossible} points` }), h('div', { class: 'list' }, won.map(a => h('div', {}, h('b', { text: cap1(a.type.label) }), h('span', { text: a.description() }))))],
      h('h3', { text: 'Start over' }), h('p', { text: 'Erases your swarm and every world. It cannot be undone.' }), h('div', { class: 'acts', style: 'margin-top:8px' }, word, wipe),
      h('p', { style: 'margin-top:24px' }, 'A fork of Swarm Simulator by Evan Rosson, under GPL-3.0. ', h('a', { href: 'https://github.com/huntergcook/swarm', target: '_blank', rel: 'noopener', style: 'color:inherit', text: 'Source code' }), window.SWARM_BUILT ? `. This version is from ${new Date(window.SWARM_BUILT).toLocaleString('en', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}.` : '.'));
  }
  // a save from somewhere else. If it turns out to be no good, what was here stays.
  load(save) {
    const g = this.g, had = g.session.exportSave(); try { g.importSave(save, false); this.inj.get('backfill').run(g); this.R.catchUp(); } catch (e) { g.importSave(had, false); this.sample(); throw e; }
    this.engine.fresh = false; this.quiet = true; this.wait = {}; this.cloud.touch(); this.sample();
  }
  // gone here, and with it everywhere else you are signed in
  async startOver() {
    const g = this.g, c = this.cloud; this.field.remember = () => { }; try { for (const k of Object.keys(localStorage)) if (/^swarm-to-scale:nest/.test(k)) localStorage.removeItem(k); } catch (e) { }
    g.reset(); if (c.shelf) { c.waiting = null; c.busy = 0; c.touched = c.newer = true; await Promise.race([c.sync(), new Promise(r => setTimeout(r, 6000))]); } location.reload();
  }
  // turn: it came up by itself, so it waits for whatever is being said already, which may have a button you want
  toast(text, act, ms = 4200, more = '', turn) {
    if (turn && this._t && this._t.isConnected) { setTimeout(() => this.toast(text, act, ms, more, true), 900); return; }
    if (this._t) this._t.remove(); const t = this._t = h('div', { class: 'toast', role: 'status' }, h('span', { text }, more && h('small', { text: more })), act && h('button', { text: act[0], onclick: () => { t.remove(); act[1](); } })); (this.dialog.open ? this.dialog : document.body).append(t); setTimeout(() => t.classList.add('bye'), ms); setTimeout(() => t.remove(), ms + 220);
  }

  away() {
    if (this.engine.away && this.engine.away.secs >= 28800) this.R.st.rest = 1;
    const { away, broken, backup } = this.engine; if (broken && backup) { this.sheet('Your save would not load', h('p', { text: 'Nothing has been overwritten yet. Copy this somewhere safe before you play on.' }), (() => { const t = h('textarea', { rows: 6 }); t.value = backup; return t; })()); return; }
    if (!away || !away.gains.length) return; const t = away.secs, [n, w] = t >= 172800 ? [Math.round(t / 86400), 'day'] : t >= 5400 ? [Math.round(t / 3600), 'hour'] : [Math.max(1, Math.round(t / 60)), 'minute'];
    // show the time away as a few seconds of growing
    const was = {}; for (const q of away.gains) was[q.n] = this.D.max(0, this.unit(q.n).count().minus(q.d)); this.replay = { t0: performance.now() + 500, ms: Math.min(6500, 3200 + Math.log10(t) * 500), was };
    const line = this.R.P.has('diary') && this.R.p.diary.slice().reverse().find(q => q[0] > this.R.P.now() - t * 1000 && q[1][0] !== '~'); this.later.replaceChildren(h('b', { text: `${n} ${w}${n === 1 ? '' : 's'} later` }), line ? h('span', { text: line[1] }) : ''); this.stageE.classList.add('replaying');
  }

  run() {
    if (this.R.st.traits && this.stage === null && this.owned('queen')) this.R.P.pass(); if (keep('sound') === '1') addEventListener('pointerdown', () => this.sound(true), { once: true }); document.addEventListener('visibilitychange', () => { if (this.hum) this.hum.hush(document.hidden); if (document.hidden) { this.field.remember(); this.R.past.keep(); } }); addEventListener('pagehide', () => { this.field.remember(); this.R.past.keep(); }); this.cloud = new Cloud(this); this.R.onTouch = () => this.cloud.touch(); document.addEventListener('click', () => { this.R.clicked = performance.now(); }, true); this.cloud.start();
    this.away(); this.sample(); this.size(); setInterval(() => { if (!document.hidden && (this.isOpen || this.dialog.open || performance.now() - prev > 400)) this.sample(); }, 250); let prev = performance.now(), n = 0, seen = prev, turn = 0; const gaps = [];
    // a screen that shows well over a hundred pictures a second gets every second one or so while the view stands still. Crawling looks the same that way, for half the work.
    const frame = (t) => { requestAnimationFrame(frame); gaps.push(t - seen); seen = t; if (gaps.length > 80) { this.field.beat = gaps.sort((a, b) => a - b)[24]; gaps.length = 0; } if (++turn < (this.field.calmView() ? Math.floor(16.7 / Math.max(2, this.field.beat || 16.7) + 0.15) : 1)) return; turn = 0; const dt = clamp((t - prev) / 1000, 0, 0.1); prev = t; /* the first picture can be stamped a moment before the page began */ if (this.isOpen && innerWidth < 800) return; let worked = false; if (this.replay) { if (++n % 2 === 0) this.scene(this._easy || []); }
      else if ((n += dt) > 0.06) { n = 0; if (!this.isOpen && !this.dialog.open) { this.pulse(); worked = true; } else try { this.g.tick(); } catch (e) { } say(this.meatB, this.num(this.unit('meat').count())); }
      this.field.step(dt); if (worked) this.field.interrupted = true; }; requestAnimationFrame(frame);
  }
}

