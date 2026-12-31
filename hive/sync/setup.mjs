// Sets up signing in with GitHub, start to finish. Safe to run again.
//   node sync/setup.mjs
// You need a free Cloudflare account. The GitHub secret goes straight to Cloudflare and is not written to disk.
import { spawnSync } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import readline from 'node:readline/promises'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CONF = path.join(HERE, 'wrangler.json'), PAGE = path.join(HERE, '../web/config.json'), conf = () => JSON.parse(fs.readFileSync(CONF, 'utf8'));
const run = (args, o = {}) => { const r = spawnSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: HERE, stdio: [o.input ? 'pipe' : 'inherit', o.quiet ? 'pipe' : 'inherit', o.quiet ? 'pipe' : 'inherit'], input: o.input, env: { ...process.env, ...o.env }, shell: process.platform === 'win32' }); if (r.status !== 0 && !o.soft) { console.error(`\nThat step did not work: wrangler ${args.join(' ')}`); process.exit(1); } return r; };
const ask = async q => { const io = readline.createInterface({ input: process.stdin, output: process.stdout }); const a = (await io.question(q)).trim(); io.close(); return a; };
const deploy = () => { const out = path.join(os.tmpdir(), `swarm-sync-${process.pid}.ndjson`); fs.rmSync(out, { force: true }); run(['deploy'], { env: { WRANGLER_OUTPUT_FILE_PATH: out } }); let url = ''; try { for (const l of fs.readFileSync(out, 'utf8').split('\n')) { if (!l) continue; const v = JSON.parse(l); if (v.type === 'deploy' && v.targets) url = v.targets.find(t => /workers\.dev/.test(t)) || url; } } catch { } fs.rmSync(out, { force: true }); return url && (url.startsWith('http') ? url : 'https://' + url).replace(/\/$/, ''); };

console.log('\n1. Cloudflare\n'); if (/not authenticated/i.test(String(run(['whoami'], { quiet: true, soft: true }).stdout))) run(['login']);
const url = deploy() || (await ask('\nPaste the address it shows above, ending in workers.dev: ')).replace(/\/$/, ''); if (!/^https:\/\/[\w.-]+$/.test(url)) { console.error('That does not look like an address.'); process.exit(1); }
run(['d1', 'execute', 'DB', '--remote', '--yes', '--file', 'schema.sql']);

const site = conf().vars.SITE; console.log(`\n2. GitHub\n\nOpen https://github.com/settings/applications/new and fill in:\n\n   Application name             Swarm to Scale\n   Homepage URL                 ${site}\n   Authorization callback URL   ${url}/callback\n\nRegister it, then choose "Generate a new client secret".\n`);
const had = conf().vars.GITHUB_ID, id = (await ask(`Client ID${had ? ` (Enter to keep ${had})` : ''}: `)) || had; if (!/^[\w.-]{10,40}$/.test(id)) { console.error('That does not look like a client ID.'); process.exit(1); }
const c = conf(); c.vars.GITHUB_ID = id; fs.writeFileSync(CONF, JSON.stringify(c, null, 2) + '\n'); deploy();
console.log('\nNow the client secret. Paste it when asked; it goes to Cloudflare and nowhere else.\n'); run(['secret', 'put', 'GITHUB_SECRET']);
if (!/SESSION_KEY/.test(String(run(['secret', 'list'], { quiet: true, soft: true }).stdout))) run(['secret', 'put', 'SESSION_KEY'], { input: randomBytes(48).toString('base64url') + '\n' });
fs.writeFileSync(PAGE, JSON.stringify({ sync: url }, null, 2) + '\n'); console.log(`\nDone. Commit hive/web/config.json and hive/sync/wrangler.json, and push to the main branch.\nThe game's page then has "Sign in with GitHub" in its Menu.\n`);
