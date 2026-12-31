// One swarm on every device. In Claude it is kept with your Claude account; on the game's own page you can
// sign in with GitHub, and it is kept by the small service in sync/.
//
// The rule that keeps it safe: a device only ever writes on top of the save it last saw. If another device has
// been there since, one that you have not touched quietly picks the newer swarm up. If you have played on both,
// it asks, and nothing is written anywhere until you have answered.

const random = () => { const b = crypto.getRandomValues(new Uint8Array(32)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

// both kinds of shelf: read() gives { rev, save, at, device, far }, write() gives { rev } or { clash: what is there }
const claudeShelf = async () => {
  if (!window.claude || !window.claude.use) return null; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null; const id = await user.id(); if (!id) return null;
  const doc = db.doc(`data/users/${id}/swarm`), read = async () => { const s = await doc.get(); if (s.metadata && s.metadata.fromCache) throw new Error('offline'); const d = s.exists ? s.data() : null; return d && d.save ? { ...d, rev: d.at } : { rev: 0, save: null }; };
  return { where: 'with your Claude account', read, async write(v, rev) { const now = await read(); if (now.rev !== rev) return { clash: now }; const at = Date.now(); await doc.set({ ...v, at }); return { rev: at }; } };
};
const githubShelf = (base, session) => {
  const call = async (method, v) => { const body = v && JSON.stringify(v), r = await fetch(base + '/save', { method, headers: { authorization: 'Bearer ' + session, ...(body ? { 'content-type': 'application/json' } : {}) }, body, keepalive: !!body && body.length < 60000 }); if (r.status === 401) { const e = new Error('signed out'); e.out = true; throw e; } if (!r.ok && r.status !== 409) throw new Error('service ' + r.status); return [r.status, await r.json()]; };
  return { where: 'with your GitHub sign-in', read: async () => (await call('GET'))[1], write: async (v, rev) => { const [s, b] = await call('PUT', { ...v, rev }); return s === 409 ? { clash: b } : { rev: b.rev }; }, clear: () => call('DELETE') };
};

class Cloud {
  constructor(app) { this.app = app; this.shelf = null; this.base = (window.SWARM_SYNC || '').replace(/\/$/, ''); this.me = keep('device') || random().slice(0, 12); keep('device', this.me); this.busy = false; this.waiting = null; this.failed = false; this.at = 0; }
  get seen() { return +keep('synced') || 0; } set seen(v) { keep('synced', v ? String(v) : null); }
  get touched() { return keep('touched') === '1'; } set touched(v) { keep('touched', v ? '1' : null); }
  // something was done here that the other devices have not seen. It only counts as passed on once the answer is in,
  // because a phone can close the page halfway through
  touch() { this.again = true; if (!this.touched) this.touched = true; }
  get name() { return keep('who') || ''; }

  async start() {
    try { this.shelf = await claudeShelf(); } catch (e) { } if (!this.shelf && this.base) { await this.arrive(); const s = keep('session'); if (s) this.shelf = githubShelf(this.base, s); }
    if (this.app.engine.broken) this.seen = 0; // never write over a good save with one that would not load
    setInterval(() => { if (!document.hidden) this.sync(); }, 45000); document.addEventListener('visibilitychange', () => { if (!document.hidden || this.touched) this.sync(); }); await this.sync();
  }

  // ---- signing in with GitHub
  async signIn() { const secret = random(), h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)); keep('signing', secret); this.app.g.save(); location.assign(`${this.base}/login?c=${btoa(String.fromCharCode(...new Uint8Array(h))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`); }
  // back from GitHub, with a ticket in the address that only this browser can use
  async arrive() {
    const m = /^#signin=([\w.-]+)$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); const secret = keep('signing'), why = { no: 'You are not signed in. Nothing has changed.', late: 'That took too long. Try signing in again.', failed: 'GitHub did not finish signing you in. Try again in a minute.' }[m[1]]; if (why) { this.app.toast(why, null, 6000); return; } if (!secret) return;
    try { const r = await fetch(this.base + '/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: m[1], secret }) }); if (!r.ok) throw new Error('session'); const v = await r.json(); if (v.name !== this.name) this.seen = 0; keep('session', v.session); keep('who', v.name); this.app.toast(`Signed in as ${v.name}`, null, 5000, 'Your swarm now follows you to every device you sign in on.'); }
    catch (e) { this.app.toast('Signing in did not work. Try again in a minute.', null, 6000); } keep('signing', null);
  }
  signOut() { for (const k of ['session', 'who', 'synced', 'touched']) keep(k, null); this.shelf = null; this.waiting = null; this.at = 0; }
  async forget() { try { await this.shelf.clear(); this.signOut(); return true; } catch (e) { return false; } }

  // ---- keeping up
  entry() { this.app.g.save(); return { save: this.app.g.session.exportSave(), device: this.me, far: Math.round(this.app.R.far()) }; }
  async sync() {
    if (!this.shelf || this.busy || this.waiting) return; this.busy = true; const mine = this.touched, seen = this.seen, blank = (!seen && this.app.R.far() < 0.5) || ((this.app.engine.fresh || this.app.engine.broken) && !mine); // nothing here worth keeping
    try {
      if (blank || (seen && !mine)) { const r = await this.shelf.read(); if (r.rev !== seen) this.settle(r, blank, mine); }
      else { this.again = false; const w = await this.shelf.write(this.entry(), seen); if (w.clash) this.settle(w.clash, blank, mine); else { this.seen = w.rev; this.touched = this.again; } }
      this.failed = false; this.at = Date.now();
    } catch (e) { this.failed = true; if (e.out) { this.signOut(); this.app.toast('You have been signed out of GitHub', null, 6000, 'Your swarm is safe in this browser. Sign in again from the Menu.'); } } this.busy = false;
  }
  settle(r, blank, mine) {
    if (!r.save) { this.seen = 0; this.touched = true; return; } // it was deleted elsewhere: put this one there next time
    if (r.device === this.me && this.seen) { this.seen = r.rev; this.touched = true; return; } // our own, whose answer got lost
    if (blank || (this.seen && !mine)) this.take(r); else { this.waiting = r; this.ask(); }
  }
  take(r) {
    const a = this.app, had = a.g.session.exportSave(), put = s => { a.g.importSave(s, false); a.inj.get('backfill').run(a.g); a.R.catchUp(); a.quiet = true; a.wait = {}; for (const q of a.rows.values()) q.e.remove(); a.rows.clear(); a.engine.fresh = false; a.engine.broken = null; a.g.save(); a.sample(); };
    a.R.clicked = -1e9; try { put(r.save); this.seen = r.rev; this.touched = false; this.waiting = null; if (a.dialog.open) a.dialog.close(); a.toast('Carrying on from your other device', ['Undo', () => { put(had); this.touched = true; this.sync(); }], 9000); }
    catch (e) { try { put(had); } catch (q) { } this.waiting = null; this.touched = true; this.failed = true; a.toast('The save from your other device would not load', null, 7000, 'Nothing here has changed.'); }
  }
  ask() {
    const a = this.app, r = this.waiting; if (!r) return; const here = Math.round(a.R.far()), d = r.far - here; a.sheet('Two swarms, one of you', h('p', { text: `You have played on another device too, last saved ${a.ago(r.at).toLowerCase()}. That swarm is ${d > 0 ? 'further along than' : d < 0 ? 'not as far along as' : 'about as far along as'} this one. Which should carry on?` }),
      h('div', { class: 'acts' }, h('button', { class: 'solid', text: 'The other device', onclick: () => { a.dialog.close(); this.take(r); } }), h('button', { class: 'plain', text: 'This one', onclick: () => { a.dialog.close(); this.waiting = null; this.seen = r.rev; this.touched = true; this.sync(); } })), h('p', { text: 'The other one is replaced. Close this and nothing is changed for now; the Menu will ask again.' }));
  }

  // ---- what the Menu says
  page() {
    const a = this.app, again = fn => async () => { await fn(); a.menuSheet(); }, btn = (t, fn, c = 'plain') => h('button', { class: c, text: t, onclick: fn }); if (!this.shelf && !this.base) return [h('p', { text: 'Saved in this browser. Copy it somewhere safe now and then.' })];
    if (!this.shelf) return [h('p', { text: 'Saved in this browser only. Sign in and it follows you to every device. The game asks GitHub for nothing but who you are.' }), h('div', { class: 'acts' }, btn('Sign in with GitHub', () => this.signIn(), 'solid'))];
    const how = this.waiting ? 'Paused until you choose which swarm should carry on.' : this.failed ? 'It could not be reached just now. Your swarm is safe in this browser, and it will try again by itself.' : `Saved in this browser and ${this.shelf.where}${this.name && this.shelf.clear ? `, ${this.name}` : ''}, so it follows you.`;
    return [h('p', { text: how }), (this.waiting || this.shelf.clear) && h('div', { class: 'acts' }, this.waiting && btn('Choose', () => this.ask(), 'solid'), this.shelf.clear && btn('Sign out', again(() => this.signOut())), this.shelf.clear && btn('Delete my online save', () => a.sheet('Delete your online save?', h('p', { text: 'It is removed from the service and you are signed out. The swarm in this browser stays.' }), h('div', { class: 'acts' }, btn('Delete it', async e => { e.target.disabled = true; a.toast(await this.forget() ? 'Deleted' : 'That did not work. Try again in a minute.'); a.dialog.close(); }, 'solid'), btn('Keep it', () => a.menuSheet())))))];
  }
}
