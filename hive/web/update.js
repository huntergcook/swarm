// A page can stay open for days, on a phone above all. When there is a newer game it is fetched in the background,
// and swapped in while nobody is looking, or in the first moments after coming back. Never under your fingers.
if ('serviceWorker' in navigator) (() => {
  const sw = navigator.serviceWorker, had = !!sw.controller; let fresh = false, back = Date.now(), used = 0, asked = Date.now();
  const swap = () => { if (fresh && (document.hidden || (Date.now() - back < 4000 && used < back))) { fresh = false; location.reload(); } };
  addEventListener('pointerdown', () => { used = Date.now(); }, true); addEventListener('keydown', () => { used = Date.now(); }, true);
  sw.addEventListener('controllerchange', () => { if (had) { fresh = true; swap(); } });
  sw.register('sw.js').then(r => {
    const ask = () => { if (!document.hidden && Date.now() - asked > 6e4) { asked = Date.now(); r.update().catch(() => { }); } };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { back = Date.now(); ask(); } swap(); }); setInterval(ask, 18e5);
  }).catch(() => { });
})();
