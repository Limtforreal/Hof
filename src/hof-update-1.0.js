/* HOF update 1.0: the Android app gets new versions of the game by itself (HofUpdate.java downloads only the changed
 * files). This side says when the game really runs, asks for news, and offers to start the new version from the menus;
 * without a tap it starts the next time the app opens. In a browser there is nothing to do: the site is always new. */
(function () {
  'use strict';
  const app = window.Capacitor?.Plugins?.HofUpdate; if (!app) return;
  const ART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 20h15"/></svg>';
  let asked = 0, shown = '';
  async function look() {
    if (Date.now() - asked < 1800000) return; asked = Date.now();
    let r; try { r = await app.check(); } catch (e) { console.warn('[HOF update]', e?.message || e); asked -= 1500000; return; }   // again in five minutes
    if (r.state !== 'ready' && r.state !== 'app' || r.state === shown) return;
    const card = r.state === 'ready'
      ? { art: ART, who: 'Update ready', text: 'A new version of the game', small: r.bytes ? (r.bytes / 1048576).toFixed(1) + ' MB' : '', yes: 'Update now', then: async () => { await app.apply(); location.reload(); } }
      : { art: ART, who: 'New app', text: 'Install the new app to get this update', yes: 'OK', then() {} };
    // Not over a match, a room or the first screens: hofFriends.card says no there, so it asks again.
    const wait = setInterval(() => { if (!window.hofNet?.session.client && window.hofFriends?.card(card)) { shown = r.state; clearInterval(wait); } }, 3000);
  }
  const boot = setInterval(() => {
    if (!window.hofGame?.ready) return;
    clearInterval(boot);
    setTimeout(() => { app.ok().catch(() => {}).then(look); }, 4000);
    setInterval(() => { if (!document.hidden) look(); }, 60000);
  }, 1000);
})();
