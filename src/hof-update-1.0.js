/* HOF update 1.0: a new version starts by itself, behind the loading screen, and nobody is asked. In the Android app
 * HofUpdate.java downloads the files that changed: the loading screen waits for them and starts again with the new game.
 * In a browser the site is always new; only a page left open for long, or one that came from the cache of a slow line, is old.
 * Later on news is fetched quietly, and starts when the player comes back to the menus or opens the game again. */
(function () {
  'use strict';
  const app = window.Capacitor?.Plugins?.HofUpdate, LIST = 'src/app-files.list';
  const wait = (ms, v) => new Promise((ok) => setTimeout(ok, ms, v));
  const own = () => Number(document.querySelector('script[src*="aegis-2.4.6.js"]')?.src.match(/[?&]v=(\d+)/)?.[1]) || 0;
  // The version on the site: the first line of its list of files, the rest is not read. 0: no answer.
  async function live() {
    try {
      const r = await fetch((app ? 'https://playhof.vercel.app/' : '') + LIST, { cache: 'no-store' }); if (!r.ok) return 0;
      const read = r.body.getReader(), { value } = await read.read(); read.cancel().catch(() => {});
      return Number(new TextDecoder().decode(value).match(/^hof (\d+) /)?.[1]) || 0;
    } catch (_) { return 0; }
  }
  const parsed = new Promise((ok) => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ok, { once: true }); else ok(); });
  // An app gets two lists from the site in turn (app/scripts/files.mjs): one of them brings the files and ends in an error, the
  // other starts them. What came is kept, so after a file that did not arrive it goes on from there. Older apps also answer
  // "wifi" to the second when the first has not come yet.
  const ask = async () => { for (let i = 0; ; i++) try { const r = await app.check(); if (r.state !== 'wifi' || i >= 2) return r; } catch (e) { if (i >= 11) throw e; if (!/end-of-list/.test(e?.message)) await wait(1500); } };
  const check = () => (app ? ask() : Promise.all([live(), parsed]).then(([v]) => ({ state: own() && v > own() ? 'ready' : 'current' }))).catch((e) => { console.warn('[HOF update]', e?.message || e); return {}; });
  // Once for each version in one sitting: an update that does not take must not reload the game for ever.
  let going = null;
  const start = () => going ||= (async () => {
    const v = String(await site || 1), KEY = 'hof.updated';
    try { if (sessionStorage.getItem(KEY) === v) return; sessionStorage.setItem(KEY, v); } catch (_) { return; }
    if (app) await app.apply();
    location.reload(); await new Promise(() => {});
  })().finally(() => { going = null; });

  let open = false, asked = Date.now(), left = 0, site = live();
  const first = check();
  first.then((r) => { if (!open && r.state === 'ready') return start(); }).catch(() => {});
  // The loading screen calls this before it opens the game. say: a line under the bar.
  async function hold(say) {
    if (open) return;
    const r = await Promise.race([first, wait(app ? 0 : 1500)]);
    if (!r && app && await Promise.race([site, wait(3000, 0)]) > own()) { say(['Downloading the update', 'بننزّل التحديث']); await Promise.race([first, wait(300000)]); }
    if ((await Promise.race([first, wait(0)]))?.state === 'ready') await Promise.race([start().catch(() => {}), wait(5000)]);
    open = true;
  }
  window.hofUpdate = { hold };

  const menus = () => window.hofGame?.ready && !document.body.classList.contains('playing') && !document.documentElement.classList.contains('hof-gate-open') && !window.hofNet?.session.client;
  let told = false;
  async function look() {
    asked = Date.now(); const r = await check(); site = live();
    // Only a new APK can bring this one: the player has to install it, so they are told, not over a match or a room.
    if (r.state === 'app' && !told) { told = true; const t = setInterval(() => { if (menus() && window.hofFriends?.card({ art: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 20h15"/></svg>', who: 'New app', text: 'Install the new app to get this update', yes: 'OK', then() {} })) clearInterval(t); }, 3000); }
    return r;
  }
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { left = Date.now(); return; }
    if (!left || Date.now() - left < 60000 || !open || !menus()) return;
    const back = Date.now(), r = await look();
    if (r.state === 'ready' && Date.now() - back < 8000 && menus()) start().catch(() => {});   // later than that the player is already busy: next time
  });
  if (!app) return;
  const boot = setInterval(() => {
    if (!open || !window.hofGame?.ready) return;
    clearInterval(boot);
    setTimeout(() => { app.ok().catch(() => {}).then(() => first).then((r) => { if (r.state === 'app') look(); }); }, 4000);
    setInterval(() => { if (!document.hidden && Date.now() - asked > 1800000) look(); }, 60000);
  }, 1000);
})();
