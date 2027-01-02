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
// before: what bends the engine's numbers has to be in place before a save is read, because the time away is worked out right then
window.startEngine = function startEngine(before) {
  const root = document.createElement('div'); root.hidden = true; document.body.append(root);
  const inj = window.HIVE_INJECTOR = angular.bootstrap(root, ['swarmApp']); window.HIVE_FORK = true;
  const game = inj.get('game'), session = inj.get('session');
  // No two clocks agree. A save from a device that runs a little ahead is not from the future, it is from now.
  const loads = session._loads; session._loads = function (text) { const s = loads.call(session, text), now = Date.now(), life = s.hive && s.hive.life; for (const k in s.date) if (s.date[k] > now) s.date[k] = new Date(now); if (life && life.at > now) life.at = now; if (s.hive && s.hive.scouted > now) s.hive.scouted = now; for (const k in (s.hive && s.hive.tired) || {}) if (s.hive.tired[k].at > now) s.hive.tired[k].at = now; return s; }; inj.get('statistics'); inj.get('achievementslistener');
  const out = { inj, game, session, fresh: false, broken: null, away: null, rules: before ? before(inj) : null }; let saved = null; try { saved = session.getStoredSaveData(); } catch (e) { out.broken = e; }
  if (saved) { try { game.importSave(saved, true); } catch (e) { out.broken = e; out.backup = saved; game.reset(true); } } else { out.fresh = true; game.reset(true); }
  inj.get('backfill').run(game);
  // when the page was last open
  // (dates stamped while loading, such as the daily crystals, say nothing about when the player left)
  try { const dt = session.state.date, from = dt.loaded ? dt.loaded.getTime() : Date.now(), hb = Date.parse(window.localStorage.getItem('swarm-to-scale:heartbeat')) || 0, closed = Math.max(hb <= from ? hb : 0, ...Object.keys(dt).filter(k => k !== 'loaded' && k !== 'saved' && dt[k].getTime() < from).map(k => dt[k].getTime())); if (!out.fresh && !out.broken && out.rules) out.away = out.rules.catchUp(closed); } catch (e) { console.warn('offline gains', e); }
  // a page that is open but hidden is not being looked at, and hatches nothing until somebody is back
  const seen = () => session.onHeartbeat(); seen(); setInterval(() => { if (!document.hidden) seen(); }, 20000); document.addEventListener('visibilitychange', () => { if (document.hidden) seen(); }); window.addEventListener('pagehide', () => { if (!document.hidden) seen(); });
  return (window.ENGINE = out);
};
