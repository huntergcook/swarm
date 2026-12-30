// The page: five tabs, one graphic, one list. It reads the engine four times a second and
// changes only the text that is different.

const h = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
};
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

class App {
  constructor(engine) {
    const { inj } = engine; this.engine = engine; this.inj = inj; this.g = inj.get('game'); this.cmd = inj.get('commands'); this.opt = inj.get('options'); this.root = inj.get('$rootScope');
    this.D = window.Decimal; this.short = inj.get('$filter')('bignum'); this.long = inj.get('$filter')('longnum'); this.duration = inj.get('$filter')('duration');
    this.R = new Rules(inj, this.D); this.tab = 'meat'; this.amount = this.pref(); this.open = null; this.older = false; this.rows = new Map(); this.dismissed = {}; this.wait = {}; this.last = performance.now();
    this.build(); this.root.$on('command', (e, c) => this.onCommand(c)); this.root.$on('save:failed', () => this.toast('This browser refused to save. Copy your save from the menu.', 9000));
  }

  pref(v) { try { if (v) localStorage.setItem('swarm-to-scale:amount', v); const q = localStorage.getItem('swarm-to-scale:amount'); return ['1', '0.25', '1.0'].includes(q) ? q : '1'; } catch (e) { return '1'; } }

  // ---- the engine, in the page's words
  unit(n) { return this.g.unit(n); }
  num(d) { return this.short(d, 0); }
  plural(n) { const t = this.unit(n).unittype; return t.plural || t.label; }
  name(n) { const u = this.unit(n); return cap1(`${u.unittype.label} ${u.suffix || ''}`.trim()); }
  some(d, n) { return `${this.num(d)} ${d.equals(1) ? this.unit(n).unittype.label : this.plural(n)}`; }
  rate(v, opts) { const q = this.opt.getVelocityUnit(opts || {}); return [this.short(v.times(q.mult), 2), q.name]; }
  visible(u) { if (!u || u.unittype.disabled || !u.isVisible()) return false; const t = u.tab; return !t || !['energy', 'mutagen'].includes(t.name) || t.isVisible(); }
  buyable(u) { return u.cost.length > 0 && !u.unittype.unbuyable && u.isBuyButtonVisible() && !u.unittype.isBuyHidden; }
  upgradesOf(n) { return this.unit(n).upgrades.list.filter(u => u.isVisible() && !u.isManuallyHidden()); }
  price(list) { return list.map(c => this.some(c.val, c.unit.name)); }
  soon(secs) { return !isFinite(secs) || secs <= 0 ? '' : secs < 60 ? `${Math.ceil(secs)}s` : secs < 3600 ? `${Math.ceil(secs / 60)}m` : secs < 172800 ? `${Math.floor(secs / 3600)}h ${Math.ceil(secs % 3600 / 60)}m` : secs < 3.2e7 ? `${Math.round(secs / 86400)} days` : 'years'; }
  // time estimates are the one slow thing here, so each is kept for a second and a half
  waiting(key, fn) { const w = this.wait[key], now = performance.now(); if (w && now - w.at < 1500) return w.text; let s = Infinity; try { s = fn(); } catch (e) { } const text = this.soon(s); this.wait[key] = { at: now, text }; return text; }

  do(fn) {
    try { this.g.tick(); fn(); } catch (e) { this.toast(e.message === 'We require more resources' ? 'Not enough for that yet.' : e.message); }
    this.root.$applyAsync(); this.wait = {}; this.sample();
  }
  hatch(n) { const u = this.unit(n); this.do(() => this.amount === '1' ? this.cmd.buyUnit({ unit: u, num: new this.D(1) }) : this.cmd.buyMaxUnit({ unit: u, percent: +this.amount })); }
  grow(n) { const p = this.g.upgrade(n); this.do(() => this.amount === '1' || p.type.class === 'ability' ? this.cmd.buyUpgrade({ upgrade: p, num: 1 }) : this.cmd.buyMaxUpgrade({ upgrade: p, percent: +this.amount })); }
  buyAll() { const l = this.g.availableAutobuyUpgrades(); if (l.length) this.do(() => this.cmd.buyAllUpgrades({ upgrades: l, percent: 1 })); }
  canUndo() { const u = this.cmd._undo; return !!u && !u.isRedo && !!u.date && this.g.now.getTime() - u.date.getTime() < 30000; }
  undo() { if (this.canUndo()) { this.do(() => this.cmd.undo()); this.toast('Undone'); } }
  onCommand(c) { if (c.unitname) this.figure.pulse(c.unitname); else if (c.upgradename) { const p = this.g.upgrade(c.upgradename); if (p) this.figure.pulse(this.tab === 'larva' ? c.upgradename : p.unit.name); } }

  // ---- the page
  build() {
    const cv = h('canvas', { role: 'img', 'aria-label': 'Your swarm. Each kind of creature is a ribbon, and each lap is ten times more.' });
    this.tabs = {}; const tabs = TABS.map(t => { const b = h('b'), i = h('i', { hidden: true }), e = h('button', { class: 'tab', role: 'tab', onclick: () => this.go(t.id) }, b, h('span', {}, cap1(TAB_NAME[t.id]), i)); this.tabs[t.id] = { e, b, i }; return e; });
    this.amounts = [['1', '1'], ['0.25', '25%'], ['1.0', 'Max']].map(([v, t]) => h('button', { text: t, 'data-v': v, onclick: () => { this.amount = v; this.pref(v); this.sample(); } }));
    this.allB = h('button', { class: 'text', hidden: true, onclick: () => this.buyAll() });
    this.adaptB = h('button', { class: 'adapt', hidden: true, text: 'Adapt', onclick: () => this.draftSheet() });
    this.awayN = h('div', { class: 'note', hidden: true }, this.awayT = h('span'), h('button', { class: 'text', text: 'OK', onclick: () => { this.awayN.hidden = true; } }));
    this.list = h('div'); this.foldB = h('button', { class: 'fold', hidden: true, onclick: () => { this.older = !this.older; this.sample(); } });
    this.leaveE = h('section', { class: 'leave', hidden: true }, h('h3', { text: 'Leave for a new world' }), this.leaveT = h('p'), h('div', { class: 'gauge' }, this.leaveG = h('i')), this.leaveC = h('p'), h('div', { class: 'acts' }, h('button', { class: 'solid', text: 'See the worlds', onclick: () => this.worldSheet() }), this.respecB = h('button', { class: 'plain', hidden: true, onclick: () => this.do(() => this.unit('freeRespec').count().greaterThan(0) ? this.cmd.respecFree({ game: this.g }) : this.cmd.respec({ game: this.g })) })));
    this.app = h('div', { id: 'app' },
      h('div', { class: 'top' }, h('div', { class: 'tabs', role: 'tablist' }, tabs), h('button', { class: 'menu', text: 'Menu', onclick: () => this.menuSheet() })),
      this.awayN, h('div', { class: 'main' },
        h('div', { class: 'side' }, h('div', { class: 'figure' }, cv, h('div', { class: 'core' }, this.coreB = h('b'), this.coreS = h('span'), this.coreR = h('span'))), this.tip = h('p', { class: 'under' })),
        h('div', {}, h('div', { class: 'bar' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'How many to hatch at once' }, this.amounts), h('span', { class: 'gap' }), this.adaptB, this.allB), this.list, this.foldB, this.leaveE)));
    this.dialog = h('dialog', { onclick: e => { if (e.target === this.dialog) this.dialog.close(); } });
    document.body.replaceChildren(this.app, this.dialog);
    this.figure = new Growth(cv, id => this.toggle(id)); this.figure.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = () => { const w = cv.parentElement.clientWidth; if (w) this.figure.resize(w, Math.min(2, devicePixelRatio || 1)); }; new ResizeObserver(size).observe(cv.parentElement); size();
    const theme = () => { const css = getComputedStyle(document.documentElement); this.figure.theme(css.colorScheme === 'dark', css.getPropertyValue('--bg').trim(), css.getPropertyValue('--quiet').trim()); document.documentElement.style.setProperty('--new', `rgb(${rampAt(this.figure.ramp, 1)})`); this.sample(); };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); theme();
    addEventListener('keydown', e => { if (e.key === 'z' && !this.dialog.open && !/INPUT|TEXTAREA/.test(e.target.tagName)) this.undo(); });
  }
  go(id) { if (this.tab === id) return; this.tab = id; this.open = null; this.older = false; this.swap = true; this.sample(); }
  toggle(key) { this.open = this.open === key ? null : key; if (this.open && !this.rows.has(key)) this.older = true; this.sample(); }

  // ---- reading the engine
  sample() {
    const g = this.g; try { g.tick(); } catch (e) { }
    if (this._units !== g._units) { this._units = g._units; for (const r of this.rows.values()) r.e.remove(); this.rows.clear(); this.wait = {}; }
    const now = performance.now(); this.R.tick(Math.min(10, (now - this.last) / 1000)); this.last = now;
    if (this.R.grow()) this.figure.dirty = true;
    const ready = g.availableAutobuyUpgrades(), homeOf = u => { const t = TABS.find(t => t.from.includes(u.unit.name) || t.units.includes(u.unit.name)); return t && t.id; };
    for (const t of TABS) {
      const u = this.unit(t.id), on = this.visible(u), w = this.tabs[t.id]; show(w.e, on); if (!on) continue;
      say(w.b, this.num(u.count())); w.e.setAttribute('aria-selected', String(t.id === this.tab)); show(w.i, ready.some(p => homeOf(p) === t.id));
    }
    if (!this.visible(this.unit(this.tab))) this.tab = 'meat';
    this.paint(ready);
  }

  paint(ready) {
    const g = this.g, tab = TABS.find(t => t.id === this.tab), R = this.R; this.core();
    const units = tab.units.map(n => this.unit(n)).filter(u => this.visible(u) && (this.buyable(u) || !u.count().isZero())).reverse(), owned = units.filter(u => !u.count().lessThan(1));
    // ribbons: creatures, or for larvae the hatcheries and expansions that make them
    const makers = this.tab === 'larva' ? this.upgradesOf('invisiblehatchery').filter(p => ['hatchery', 'expansion'].includes(p.name)) : [];
    const bands = makers.length ? makers.map(p => ({ id: p.name, laps: laps(p.count().plus(p.name === 'hatchery' ? 1 : 0)) })) : owned.slice().reverse().map(u => ({ id: u.name, laps: laps(u.count()) }));
    this.figure.set(bands, this.swap); this.swap = false; this.figure.pick(bands.some(b => b.id === this.open) ? this.open : null);
    const tone = {}; bands.forEach((b, i) => { tone[b.id] = rampAt(this.figure.ramp, shade(bands.length - 1 - i, bands.length)); });

    // the list: newest first, and anything six steps down tucked away because it takes care of itself
    const deep = this.tab === 'meat' || this.tab === 'territory' ? units.slice(units.length - owned.length + 6) : [], fold = deep.length > 1 ? new Set(deep) : new Set(), keep = [];
    for (const n of tab.from) for (const p of this.upgradesOf(n)) if (this.tab !== 'energy' || p.type.class !== 'ability') keep.push(this.upgradeRow(p, tone[p.name]));
    if (this.tab === 'energy') keep.push(...this.upgradesOf('energy').filter(p => p.type.class === 'ability').map(p => this.upgradeRow(p)), ...this.crystalRow());
    const rows = units.filter(u => this.older || !fold.has(u)).map(u => this.unitRow(u, tone[u.name])); ['energy', 'mutagen'].includes(this.tab) ? keep.unshift(...rows) : keep.push(...rows);
    keep.forEach((r, i) => { if (this.list.children[i] !== r.e) this.list.insertBefore(r.e, this.list.children[i] || null); });
    while (this.list.children.length > keep.length) this.list.lastChild.remove();
    show(this.foldB, fold.size); say(this.foldB, this.older ? 'Hide the smaller creatures' : `Show ${fold.size} smaller creatures`);

    for (const b of this.amounts) b.setAttribute('aria-pressed', String(b.dataset.v === this.amount));
    show(this.allB, ready.length);     const offers = R.st.offer ? Math.max(1, R.st.drafts) : R.st.drafts; show(this.adaptB, offers > 0); say(this.allB, offers > 0 && innerWidth < 400 ? `Buy all ${ready.length}` : ready.length === 1 ? 'Buy 1 upgrade' : `Buy ${ready.length} upgrades`); this.adaptB.title = offers > 1 ? `Your swarm can adapt ${offers} times` : 'Your swarm can adapt';
    this.leave(); say(this.tip, this.hint(bands));
  }

  core() {
    const u = this.unit(this.tab), v = u.velocity(); const have = this.num(u.count()); say(this.coreB, have); say(this.tabs[this.tab].b, have); say(this.coreS, this.tab === 'energy' && u.capValue() ? `of ${this.num(u.capValue())} energy` : u.count().equals(1) ? u.unittype.label : TAB_NAME[this.tab]);
    const [n, per] = this.rate(v, { unit: u }); say(this.coreR, this.tab === 'mutagen' ? '' : v.isZero() ? '' : `+${n}/${per}`);
  }

  // ---- rows. Each is made once and then only told what changed.
  row(key, make) {
    let r = this.rows.get(key); if (r) return r;
    r = { b: h('b'), s: h('span'), em: h('em', { hidden: true }), count: h('div', { class: 'count' }), i: h('i'), t: h('s'), nm: h('span') };
    r.who = h('button', { class: 'who', onclick: () => this.toggle(key) }, r.b, r.s); r.buy = h('button', { class: 'buy', onclick: () => { make.buy(); } }, r.i, r.t);
    r.line = h('div', { class: 'line' }, r.who, r.count, r.buy); r.more = h('div', { class: 'more', hidden: true }); r.e = h('div', { class: 'row' }, r.line, r.more); r.make = make; this.rows.set(key, r); return r;
  }
  fill(r, o) {
    const label = o.name; if (r._n !== label) { r._n = label; r.b.replaceChildren(label + '\u00a0', r.em); } show(r.em, o.ups); const tip = o.ups ? `${o.ups} upgrade${o.ups === 1 ? '' : 's'} ready` : ''; if (r._tip !== tip) { r._tip = tip; r.em.title = tip; r.em.setAttribute('aria-label', tip); r.em.setAttribute('role', 'img'); }
    say(r.s, o.sub); const was = r.count.textContent; say(r.count, o.count);
    if (o.bump != null) { if (r._bump != null && o.bump > r._bump && was !== o.count) { r.count.classList.remove('grew'); void r.count.offsetWidth; r.count.classList.add('grew'); } r._bump = o.bump; }
    const c = o.tone ? `rgb(${o.tone})` : ''; if (r._c !== c) { r._c = c; if (c) { r.e.style.setProperty('--c', c); const lum = o.tone[0] * 0.3 + o.tone[1] * 0.59 + o.tone[2] * 0.11; r.e.style.setProperty('--on', lum > 128 ? '#17131f' : '#fff'); } else { r.e.style.removeProperty('--c'); r.e.style.removeProperty('--on'); } }
    show(r.buy, o.act); if (o.act) { if (r.buy.disabled === o.can) r.buy.disabled = !o.can; say(r.t, o.can ? o.act : o.wait || 'Not yet'); const w = o.can ? '0' : `${Math.round(o.part * 100)}%`; if (r.i.style.width !== w) r.i.style.width = w; const l = o.can ? o.aria : `${o.name}: not enough yet`; if (r._l !== l) { r._l = l; r.buy.setAttribute('aria-label', l); } }
    const isOpen = this.open === o.key; if (r.who.getAttribute('aria-expanded') !== String(isOpen)) r.who.setAttribute('aria-expanded', String(isOpen));
    if (isOpen && r.more.hidden) { r.more.hidden = false; r.live = r.make.details(r.more); } else if (!isOpen && !r.more.hidden) { r.more.hidden = true; r.more.replaceChildren(); if (r.scope) { r.scope.$destroy(); r.scope = null; } r.live = null; }
    if (isOpen && r.live) r.live(); return r;
  }
  part(list) { return list.reduce((a, c) => { const x = c.unit.count(); return Math.min(a, x.greaterThanOrEqualTo(c.val) ? 1 : +x.dividedBy(c.val) || 0); }, 1); }

  unitRow(u, tone) {
    const n = u.name, r = this.row(n, { buy: () => this.hatch(n), details: (box) => this.unitDetails(n, box) }); u = this.unit(n);
    const c = u.count(), can = u.isCostMet(), act = this.buyable(u), cost = act ? u.eachCost() : [], some = !c.lessThan(1), p = u.prod[0]; let many = new this.D(1);
    if (can && this.amount !== '1') many = this.D.max(1, u.maxCostMet(+this.amount).floor()); const out = many.times(u.twinMult());
    let sub = DOES[n] || ''; if (p && some) { const [q, per] = this.rate(u.totalProduction()[p.unit.name], { prod: u }); sub = `${q} ${this.plural(p.unit.name)}/${per}`; } else if (!some && cost.length) sub = this.price(cost.filter(x => x.unit.name !== 'larva')).join(', ');
    return this.fill(r, { key: n, name: some && !c.equals(1) ? cap1(this.plural(n)) + (u.suffix ? ' ' + u.suffix : '') : this.name(n), sub, count: some ? this.num(c) : '', bump: Math.floor(laps(c)), tone, act: act && `+${this.num(out)}`, can, part: act && !can ? this.part(cost) : 1, aria: `Hatch ${this.some(out, n)}`,
      wait: can || !act ? '' : this.waiting(n, () => Math.max(...cost.map(x => x.unit.count().greaterThanOrEqualTo(x.val) ? 0 : +x.unit.estimateSecsUntilEarned(x.val)))), ups: n.startsWith('mutant') ? 0 : this.upgradesOf(n).filter(q => q.isCostMet()).length });
  }
  unitDetails(n, box) {
    const r = this.rows.get(n), cost = h('p', { class: 'cost' }), each = h('p'), ups = h('div'), desc = this.compile(r, '<unitdesc unit="u"></unitdesc>', { u: this.unit(n) }); box.replaceChildren(h('p', {}, desc), cost, each, ups); let auto = null;
    return () => {
      const u = this.unit(n), act = this.buyable(u); show(cost, act); if (act) { const l = this.price(u.eachCost()); say(cost, `${u.twinMult().greaterThan(1) ? `${this.num(u.twinMult())} hatch for` : 'Each costs'} ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]}.`); }
      const p = u.prod[0]; show(each, p); if (p) { const [q, per] = this.rate(u.eachProduction()[p.unit.name], { prod: u }); say(each, `Each makes ${q} ${this.plural(p.unit.name)}/${per}.`); }
      const rows = n.startsWith('mutant') ? [] : this.upgradesOf(n).map(x => this.upgradeRow(x)); rows.forEach((x, i) => { if (ups.children[i] !== x.e) ups.insertBefore(x.e, ups.children[i] || null); }); while (ups.children.length > rows.length) ups.lastChild.remove();
      if (act && !auto && this.R.canInstinct(n)) { const i = h('input', { type: 'checkbox', onchange: () => this.R.setInstinct(n, i.checked) }); auto = h('label', { class: 'check' }, i, 'Hatch these automatically, with a fifth of what you can afford'); box.append(auto); } if (auto) auto.firstChild.checked = !!this.R.st.instinct[n];
      this.digest(r);
    };
  }

  upgradeRow(p, tone) {
    const n = p.name, r = this.row(n, { buy: () => this.grow(n), details: (box) => this.upgradeDetails(n, box) }); p = this.g.upgrade(n);
    const can = p.isCostMet(), cost = p.totalCost(), spell = p.type.class === 'ability', c = p.count(); let many = new this.D(1); if (can && !spell && this.amount !== '1') many = this.D.max(1, p.maxCostMet(+this.amount).floor());
    const top = p.type.maxlevel && c.greaterThanOrEqualTo(p.type.maxlevel); let name = cap1(p.type.label); if (n === 'hatchery') name = 'Hatcheries'; else if (n === 'expansion') name = 'Expansions'; else if (/^nexus\d/.test(n)) name = `Nexus ${n.slice(5)}`;
    return this.fill(r, { key: n, name, sub: this.effect(p) || (can ? '' : this.price(cost).join(', ')), count: n === 'hatchery' ? this.num(c.plus(1)) : spell || c.isZero() || /^nexus\d|cocooning/.test(n) ? '' : this.num(c), tone, act: top ? '' : spell ? 'Cast' : many.equals(1) ? 'Buy' : `Buy ${this.num(many)}`, can, part: can ? 1 : this.part(cost), aria: `${spell ? 'Cast' : 'Buy'} ${p.type.label}`,
      wait: can || top ? '' : this.waiting(n, () => { const e = p.estimateSecsUntilBuyable(); return e && e.val ? +e.val : Infinity; }) });
  }
  // an upgrade in a few words
  effect(p) {
    const n = p.name, out = (i) => p.effect[i].output();
    if (/twin$/.test(n)) return 'Twice as many hatch from each larva'; if (/prod$/.test(n)) return 'Each one makes twice as much'; if (/empower$/.test(n)) return 'Gives up all you have. New ones are far stronger';
    switch (n) {
      case 'hatchery': { const [q, per] = this.rate(this.unit('larva').velocity().dividedBy(p.count().plus(1)), {}); return `${q} larvae/${per} each`; }
      case 'expansion': return 'Larvae come 10% faster';
      case 'achievementbonus': return 'More larvae for every achievement';
      case 'cocooning': return 'Keep larvae safe from spending';
      case 'nexus1': return 'Unlocks energy and spells';
      case 'larvarush': case 'territoryrush': case 'meatrush': return `+${this.num(out(0).plus(out(1)))} ${TAB_NAME[p.effect[0].unit.name]} at once`;
      case 'clonelarvae': return `+${this.num(out(0))} larvae at once`;
      case 'swarmwarp': return `Skip ahead ${this.soon(+out(0))}`;
      case 'clonearmy': return 'Copy your whole army';
    }
    if (/^nexus/.test(n)) return 'More energy and more spells'; if (/^mutate/.test(n)) { const u = p.effect.map(e => e.unit && e.unit.name).find(x => x && x.startsWith('mutant')); return u ? DOES[u] : ''; } return '';
  }
  upgradeDetails(n, box) {
    const r = this.rows.get(n), cost = h('p', { class: 'cost' }); box.replaceChildren(h('p', {}, this.compile(r, '<upgradedesc upgrade="u"></upgradedesc>', { u: this.g.upgrade(n) })), cost);
    return () => { const l = this.price(this.g.upgrade(n).totalCost()); say(cost, `Costs ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]}.`); this.digest(r); };
  }
  crystalRow() {
    const u = this.unit('crystal'); if (!this.visible(u) || u.count().lessThan(1)) return []; const e = this.unit('energy');
    return [this.fill(this.row('crystal', { buy: () => this.do(() => this.cmd.buyMaxUnit({ unit: this.unit('energy'), percent: 1 })), details: (box) => { box.replaceChildren(h('p', { text: 'Frozen energy. It keeps for as long as you like, even through ascending. Thawing it also raises how much energy you can hold.' })); return null; } }), { key: 'crystal', name: 'Crystals', sub: 'Thaw them into energy', count: this.num(u.count()), act: 'Thaw', can: e.isCostMet(), part: 1, aria: 'Thaw all crystals', wait: 'Not yet' })];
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

  // one line under the figure: what to do next at the start, and how to read it after that
  hint(bands) {
    const c = n => this.unit(n).count(), drones = c('drone'), hatch = this.g.upgrade('hatchery');
    if (this.tab === 'meat' && this.unit('ascension').count().isZero()) {
      if (drones.lessThan(1)) return 'Hatch a drone. Drones gather meat.'; if (drones.lessThan(10)) return 'Keep going. A full lap is ten times more.';
      if (c('queen').lessThan(1)) return 'Next, a queen. She hatches drones for you.'; if (hatch.count().isZero()) return hatch.isCostMet() ? 'You can afford a hatchery, under Larvae.' : 'Save 300 meat for a hatchery, under Larvae.';
    }
    if (this.tab === 'territory' && !bands.length) return 'Soldiers take territory, which buys expansions.'; if (this.tab === 'larva') return 'Hatcheries and expansions bring more larvae.';
    if (this.tab === 'mutagen' && !bands.length) return ''; if (this.tab === 'energy' && !bands.length) return ''; return bands.length ? 'One lap is ten times more.' : '';
  }

  // ---- sheets
  sheet(title, ...body) { this.dialog.replaceChildren(h('div', { class: 'sheet' }, h('header', {}, h('h2', { text: title }), h('button', { class: 'text', text: 'Close', onclick: () => this.dialog.close() })), body)); if (!this.dialog.open) this.dialog.showModal(); this.dialog.scrollTop = 0; }
  draftSheet() {
    const offer = this.R.draft(); if (!offer) return;
    this.sheet('Choose an adaptation', h('p', { text: 'It lasts until you leave this world.' }), offer.map(k => h('button', { class: 'option', onclick: () => { this.R.adapt(k); this.dialog.close(); this.sample(); this.toast(`${TRAITS[k].n} it is`); if (this.R.st.drafts > 0) this.draftSheet(); } }, h('b', { text: TRAITS[k].n }), h('span', { text: TRAITS[k].t }), this.R.has(k) > 0 && h('span', { class: 'plus', text: `You have ${this.R.has(k)}. They add up.` }))));
  }
  worldSheet() {
    const ok = this.unit('energy').count().greaterThanOrEqualTo(this.g.ascendCost());
    this.sheet('Choose a world', h('p', { text: ok ? 'Harsher worlds give more mutagen.' : `You need ${this.num(this.g.ascendCost())} energy to go. These three will wait for you.` }), this.R.worlds().map((w, i) => h('button', { class: 'option', disabled: !ok, onclick: () => { let done = null; this.do(() => { done = this.R.ascend(i, this.cmd); }); if (done) { this.dialog.close(); this.tab = 'meat'; this.open = null; this.swap = true; this.sample(); this.toast(`Welcome to ${done.name}`); } } },
      h('b', { text: w.name }), h('span', { text: GOOD[w.good].t }), w.bad && h('span', { class: 'bad', text: BAD[w.bad].t }), w.bonus > 0 && h('span', { class: 'plus', text: `${w.bonus * 100}% more mutagen` }))));
  }
  menuSheet() {
    const { g, opt, R } = this, st = R.st, note = h('p', { 'aria-live': 'polite' }), box = h('textarea', { rows: 3, placeholder: 'Paste a save here', spellcheck: 'false', 'aria-label': 'Save to load' });
    const pick = (get, set, list) => { const s = h('div', { class: 'seg' }); const draw = () => s.replaceChildren(...list.map(([v, t]) => h('button', { text: t, 'aria-pressed': String(get() === v), onclick: () => { set(v); draw(); this.sample(); } }))); draw(); return s; };
    const auto = h('input', { type: 'checkbox', onchange: () => R.setAuto(auto.checked) }); auto.checked = !!st.auto;
    const word = h('input', { type: 'text', placeholder: 'Type start over', 'aria-label': 'Type start over to unlock', autocomplete: 'off', oninput: () => { wipe.disabled = word.value.trim().toLowerCase() !== 'start over'; } }), wipe = h('button', { class: 'plain', text: 'Erase everything', disabled: true, onclick: () => { g.session._setItem = () => { }; this.inj.get('storage').removeItem(g.session.id); location.reload(); } });
    const has = Object.keys(st.traits).filter(k => TRAITS[k]), won = g.achievementsSorted().filter(a => a.isEarned());
    this.sheet('Menu', h('div', { class: 'acts' }, h('button', { class: 'plain', text: 'Undo last action', disabled: !this.canUndo(), onclick: () => { this.dialog.close(); this.undo(); } })), h('label', { class: 'check' }, auto, 'Buy upgrades automatically'),
      st.world && [h('h3', { text: st.world.name }), h('p', { text: [GOOD[st.world.good], BAD[st.world.bad]].filter(Boolean).map(w => w.t).join('. ') + '.' })],
      has.length > 0 && [h('h3', { text: 'Adaptations' }), h('div', { class: 'list' }, has.map(k => h('div', {}, h('b', { text: TRAITS[k].n + (st.traits[k] > 1 ? ` ×${st.traits[k]}` : '') }), h('span', { text: TRAITS[k].t }))))],
      h('h3', { text: 'Numbers' }), pick(() => opt.notation(), v => opt.notation(v), [['standard-decimal', '1.23M'], ['scientific-e', '1.23e6']]), h('h3', { text: 'Rates' }), pick(() => opt.velocityUnit().name, v => opt.velocityUnit(v), [['sec', 'Second'], ['min', 'Minute'], ['hr', 'Hour'], ['day', 'Day']]),
      h('h3', { text: 'Your save' }), h('p', { text: 'Saved in this browser. Copy it somewhere safe now and then.' }), box,
      h('div', { class: 'acts' }, h('button', { class: 'plain', text: 'Copy my save', onclick: async () => { g.save(); const t = g.session.exportSave(); try { await navigator.clipboard.writeText(t); say(note, 'Copied.'); } catch (e) { box.value = t; box.select(); say(note, 'Your browser blocked copying, so the save is in the box, selected.'); } } }), h('button', { class: 'plain', text: 'Load this save', onclick: () => { try { g.importSave(box.value.trim(), false); this.inj.get('backfill').run(g); this.swap = true; this.sample(); say(note, 'Loaded.'); } catch (e) { say(note, 'That is not a save this game can read. Nothing was changed.'); } } })), note,
      won.length > 0 && [h('h3', { text: `Achievements: ${g.achievementPoints()} of ${g.achievementPointsPossible} points` }), h('div', { class: 'list' }, won.map(a => h('div', {}, h('b', { text: cap1(a.type.label) }), h('span', { text: a.description() }))))],
      h('h3', { text: 'Start over' }), h('p', { text: 'Erases your swarm and every world. It cannot be undone.' }), h('div', { class: 'acts', style: 'margin-top:8px' }, word, wipe),
      h('p', { style: 'margin-top:24px' }, 'A fork of Swarm Simulator by Evan Rosson, under GPL-3.0. ', h('a', { href: 'https://github.com/huntergcook/swarm', target: '_blank', rel: 'noopener', style: 'color:inherit', text: 'Source code' })));
  }
  toast(text, ms = 2600) { if (this._t) this._t.remove(); const t = this._t = h('div', { class: 'toast', role: 'status', text }); (this.dialog.open ? this.dialog : document.body).append(t); setTimeout(() => t.remove(), ms); }

  away() {
    const { away, broken, backup } = this.engine; if (broken && backup) { this.sheet('Your save would not load', h('p', { text: 'Nothing has been overwritten yet. Copy this somewhere safe before you play on.' }), (() => { const t = h('textarea', { rows: 6 }); t.value = backup; return t; })()); return; }
    if (!away || !away.gains.length) return; const s = away.secs, [n, w] = s >= 172800 ? [Math.round(s / 86400), 'day'] : s >= 5400 ? [Math.round(s / 3600), 'hour'] : [Math.max(1, Math.round(s / 60)), 'minute'];
    const best = ['meat', 'territory', 'larva'].map(k => away.gains.find(q => q.n === k)).filter(Boolean).map(q => `${this.num(q.d)} ${TAB_NAME[q.n]}`); say(this.awayT, `In the ${n === 1 ? w : `${n} ${w}s`} you were away: ${best.join(', ')}.`); this.awayN.hidden = false;
  }

  run() {
    history.scrollRestoration = 'manual';
    this.sample(); this.away(); setInterval(() => { if (!document.hidden) this.sample(); }, 250); let prev = performance.now(), n = 0;
    const frame = (t) => { requestAnimationFrame(frame); const dt = Math.min(0.1, (t - prev) / 1000); prev = t; if (++n % 6 === 0) { try { this.g.tick(); } catch (e) { } this.core(); } this.figure.step(dt); }; requestAnimationFrame(frame);
  }
}

window.app = new App(startEngine()); window.app.run();
