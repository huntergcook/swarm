// Signs people in with GitHub and keeps one save for each of them. Runs as a Cloudflare Worker.
//
// It asks GitHub for no permissions: all it learns is who you are, and it throws GitHub's token away straight after.
// The page never sees a GitHub token either. It gets a session that can do one thing: read and write its own save.
//
//   page  /login?c=<hash of a secret only this browser has>
//   here  -> GitHub -> /callback, which sends the browser back with a ticket good for a minute
//   page  /session  ticket + that secret  -> a session
//
// Nothing is kept between those steps. Each hands the next a signed note, and every note says what it is for,
// so none of them can stand in for another. A ticket is worthless without the secret it was made for.

const MINUTE = 60e3, DAY = 864e5, LIMIT = 200_000, GITHUB = 'https://github.com/login/oauth';
const bytes = s => new TextEncoder().encode(s);
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = async s => b64(await crypto.subtle.digest('SHA-256', bytes(s)));
const keyOf = env => { if (!env.SESSION_KEY || env.SESSION_KEY.length < 32) throw new Error('SESSION_KEY is missing or too short'); return crypto.subtle.importKey('raw', bytes(env.SESSION_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); };
const mac = async (env, s) => b64(await crypto.subtle.sign('HMAC', await keyOf(env), bytes(s)));

async function sign(env, kind, life, body) { const p = b64(bytes(JSON.stringify({ ...body, kind, until: Date.now() + life }))); return `${p}.${await mac(env, 'note:' + p)}`; }
async function open(env, kind, note) {
  try {
    const [p, m, more] = String(note).split('.'); if (!p || !m || more !== undefined) return null;
    if (!await crypto.subtle.verify('HMAC', await keyOf(env), unb64(m), bytes('note:' + p))) return null;
    const v = JSON.parse(new TextDecoder().decode(unb64(p))); return v.kind === kind && v.until > Date.now() ? v : null;
  } catch { return null; }
}

const BASE = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const go = to => new Response(null, { status: 302, headers: { ...BASE, location: to } });
const text = (status, s) => new Response(s, { status, headers: { ...BASE, 'content-type': 'text/plain; charset=utf-8' } });

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), site = new URL(env.SITE), from = req.headers.get('origin'), ours = from === site.origin;
    const cors = ours ? { 'access-control-allow-origin': site.origin, vary: 'Origin' } : { vary: 'Origin' };
    const json = (status, v) => new Response(JSON.stringify(v), { status, headers: { ...BASE, ...cors, 'content-type': 'application/json' } });
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, ...(ours ? { 'access-control-allow-methods': 'GET, PUT, POST, DELETE', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } : {}) } });

      if (req.method === 'GET' && url.pathname === '/login') {
        const c = url.searchParams.get('c') || ''; if (!/^[\w-]{43}$/.test(c)) return text(400, 'Start from the game.');
        const state = await sign(env, 'state', 10 * MINUTE, { c, r: crypto.randomUUID() }), q = new URLSearchParams({ client_id: env.GITHUB_ID, redirect_uri: url.origin + '/callback', state, code_challenge: await sha(await mac(env, 'pkce:' + state)), code_challenge_method: 'S256' });
        return go(`${GITHUB}/authorize?${q}`);
      }

      if (req.method === 'GET' && url.pathname === '/callback') {
        const back = v => go(`${site.href}#signin=${v}`), state = url.searchParams.get('state') || '', s = await open(env, 'state', state), code = url.searchParams.get('code'); if (!s) return back('late'); if (!code) return back('no');
        const r = await fetch(`${GITHUB}/access_token`, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify({ client_id: env.GITHUB_ID, client_secret: env.GITHUB_SECRET, code, redirect_uri: url.origin + '/callback', code_verifier: await mac(env, 'pkce:' + state) }) }), t = r.ok ? await r.json() : {}; if (!t.access_token) { console.log('GitHub would not trade the code:', t.error || r.status); return back('failed'); }
        const head = { accept: 'application/vnd.github+json', 'user-agent': 'swarm-to-scale' }, u = await fetch('https://api.github.com/user', { headers: { ...head, authorization: `Bearer ${t.access_token}` } }), who = u.ok ? await u.json() : {};
        ctx.waitUntil(fetch(`https://api.github.com/applications/${env.GITHUB_ID}/token`, { method: 'DELETE', headers: { ...head, authorization: 'Basic ' + btoa(`${env.GITHUB_ID}:${env.GITHUB_SECRET}`) }, body: JSON.stringify({ access_token: t.access_token }) }).catch(() => { }));
        if (!Number.isSafeInteger(who.id)) return back('failed'); return back(await sign(env, 'ticket', MINUTE, { u: who.id, n: String(who.login || ''), c: s.c }));
      }

      // from here on, only the game's own page
      if (!ours) return json(403, { error: 'origin' });
      const body = async () => { if (+req.headers.get('content-length') > LIMIT) return null; const s = await req.text(); if (s.length > LIMIT) return null; try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : null; } catch { return null; } };

      if (req.method === 'POST' && url.pathname === '/session') {
        const v = await body(), t = v && await open(env, 'ticket', v.ticket); if (!t || typeof v.secret !== 'string' || await sha(v.secret) !== t.c) return json(401, { error: 'ticket' });
        return json(200, { session: await sign(env, 'session', 180 * DAY, { u: t.u, n: t.n }), name: t.n });
      }

      if (url.pathname === '/save') {
        const me = await open(env, 'session', (req.headers.get('authorization') || '').replace(/^Bearer /, '')); if (!me) return json(401, { error: 'session' });
        const read = async () => { const q = await env.DB.prepare('SELECT rev, save, at, device, far FROM saves WHERE who = ?').bind(me.u).first(); return q || { rev: 0, save: null }; };
        if (req.method === 'GET') return json(200, await read());
        if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM saves WHERE who = ?').bind(me.u).run(); return json(200, { rev: 0, save: null }); }
        if (req.method === 'PUT') { // only on top of the save you last saw, so nothing newer is ever written over
          const v = await body(); if (!v || typeof v.save !== 'string' || !v.save || !/^[\x20-\x7e]+$/.test(v.save) || !Number.isSafeInteger(v.rev) || v.rev < 0) return json(400, { error: 'save' });
          const at = Date.now(), device = String(v.device || '').slice(0, 24), far = Math.max(0, Math.min(1e6, Math.round(+v.far) || 0));
          const r = v.rev ? await env.DB.prepare('UPDATE saves SET rev = rev + 1, save = ?, at = ?, device = ?, far = ? WHERE who = ? AND rev = ?').bind(v.save, at, device, far, me.u, v.rev).run() : await env.DB.prepare('INSERT INTO saves (who, rev, save, at, device, far) VALUES (?, 1, ?, ?, ?, ?) ON CONFLICT (who) DO NOTHING').bind(me.u, v.save, at, device, far).run();
          return r.meta.changes ? json(200, { rev: v.rev + 1, at }) : json(409, await read());
        }
      }
      return json(404, { error: 'path' });
    } catch (e) { console.log(e && e.stack || e); return url.pathname === '/login' || url.pathname === '/callback' ? text(500, 'Something went wrong. Go back to the game and try again.') : json(500, { error: 'server' }); }
  },
};
