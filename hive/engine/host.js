// Runs the original Swarm Simulator engine without its page: no views, no render loop, no network.
// Everything the engine asks for that belonged to the old site is answered here.
window.math = { factorial: (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; } };
window.$ = window.$ || (() => ({ attr: () => undefined, on: () => undefined }));
angular.module('swarmEnv', []).constant('version', '1.1.17').constant('env', { name: 'hive', isDebugEnabled: true, isDebugLogged: false, spreadsheetKey: 'v0.2', saveId: 'swarm-to-scale', isServerBackendEnabled: false, isOffline: false });
angular.module('swarmApp', ['swarmEnv', 'swarmSpreadsheetPreload2'])
  .config(['$logProvider', (p) => p.debugEnabled(false)])
  .value('$location', { search: () => ({}), path: () => '', url: () => '', hash: () => '', absUrl: () => '' })
  .value('UNIT_LIMIT', '1e100000')
  .value('isKongregate', () => false)
  .value('saveId', 'swarm-to-scale')
  .value('loginApi', { saveCommand() { } })
  .value('mtx', { convert() { } })
  .value('kongregate', { reportStats() { }, isKongregate: () => false })
  .factory('storage', () => ({ storages: { list: [] }, getItem: (k) => window.localStorage.getItem(k), setItem: (k, v) => window.localStorage.setItem(k, v), removeItem: (k) => window.localStorage.removeItem(k) }));
window.startEngine = function startEngine() {
  const root = document.createElement('div'); root.hidden = true; document.body.append(root);
  const inj = window.HIVE_INJECTOR = angular.bootstrap(root, ['swarmApp']); window.HIVE_FORK = true;
  const game = inj.get('game'), session = inj.get('session'); inj.get('statistics'); inj.get('achievementslistener');
  const out = { inj, game, session, fresh: false, broken: null, away: null }; let saved = null; try { saved = session.getStoredSaveData(); } catch (e) { out.broken = e; }
  if (saved) { try { game.importSave(saved, true); } catch (e) { out.broken = e; out.backup = saved; game.reset(true); } } else { out.fresh = true; game.reset(true); }
  inj.get('backfill').run(game);
  // what was produced while the page was closed, in the original's own arithmetic
  // (dates stamped while loading, such as the daily crystals, say nothing about when the player left)
  try { const dt = session.state.date, now = Date.now(), from = dt.loaded ? dt.loaded.getTime() : now, hb = Date.parse(window.localStorage.getItem('swarm-to-scale:heartbeat')) || 0, closed = Math.max(hb, ...Object.keys(dt).filter(k => k !== 'loaded' && k !== 'saved' && dt[k].getTime() < from).map(k => dt[k].getTime())), secs = (now - closed) / 1000; if (!out.fresh && secs > 90) { const at = (closed - dt.reified.getTime()) / 1000, gains = []; for (const u of game.unitlist()) { if (u.unittype.disabled || !u.isVisible() || u.velocity().isZero()) continue; const d = u.count().minus(u._countInSecsFromReified(new Decimal(Math.max(0, at)))); if (d.greaterThan(0)) gains.push({ n: u.name, d }); } out.away = { secs, gains }; } } catch (e) { console.warn('offline gains', e); }
  session.onHeartbeat(); setInterval(() => session.onHeartbeat(), 20000); window.addEventListener('pagehide', () => session.onClose());
  return (window.ENGINE = out);
};
