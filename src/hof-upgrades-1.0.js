/* HOF upgrades 1.0: the menu page of the weapons that grow. Tap a level to see it on the gun; a part from the wheel opens the next one.
 * Levels, parts and saving live in hof-wallet-1.0.js. What each level turns on is in the game (astral359). */
(function () {
  'use strict';
  const W = window.hofWallet, host = document.getElementById('hofUpgrades');
  if (!W || !host) return;
  // shortcut: one weapon grows today, so the page has no weapon list; add one with the second entry in LEVELS.
  const GUN = 'a5_astral', ART = 'assets/ui/upgrades/' + GUN, wheel = Object.values(W.WHEELS).find((w) => w.weapon === GUN);
  const NAMES = [['Base', 'The gun in its galaxy paint'], ['Advanced', 'Moving paint, light rings, a wave with every shot'], ['Kill Message', 'Your kills get an Astral line of their own']];
  const CHECK = '<svg class="hs-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', LOCK = '<svg class="hs-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0110 0v3M5.5 11h13v9h-13z"/></svg>';
  const max = W.LEVELS[GUN];
  let seen = 0;   // the level on show; 0 follows the gun's own level

  host.innerHTML = `
    <div class="upg-stage nx-ar-skip" aria-hidden="true">
      <div class="upg-gun"><img loading="lazy" src="${ART}_base.webp" alt=""><img class="upg-fx" loading="lazy" src="assets/ui/wheels/${wheel.id}.webp" alt=""></div>
      <div class="upg-kill"><i class="upg-mark"></i><b id="upgMe"></b><img loading="lazy" src="assets/ui/killfeed/astral_gun.webp" alt=""><i class="upg-skull"></i><b class="w">A5_ASTRAL</b><b>&gt;</b><b class="v">RIVAL</b></div>
    </div>
    <div class="upg-info">
      <div class="upg-head"><h1 class="nx-ar-skip">A5 Astral</h1><span class="upg-parts"><img loading="lazy" src="${ART}_part.webp" alt=""><small>Upgrade parts</small><b class="hs-n nx-ar-skip" id="upgParts">0</b></span></div>
      <div class="upg-levels">${NAMES.map(([n, d], i) => `<button type="button" data-lv="${i + 1}"><b class="hs-n nx-ar-skip">${i + 1}</b><span><b>${n}</b><small>${d}</small></span><i></i></button>`).join('')}</div>
      <button type="button" class="hs-btn gold" id="upgDo"></button>
      <p class="upg-msg" id="upgMsg" role="status"></p>
    </div>`;
  const $ = (id) => document.getElementById(id), stage = host.querySelector('.upg-stage'), go = $('upgDo');
  const set = (el, t) => { if (el.dataset.en !== t) { el.dataset.en = t; el.textContent = t; } };   // the Arabic layer rewrites the text itself

  function render() {
    const lv = W.level(GUN), own = W.owns(GUN), parts = W.parts(GUN), show = seen || lv;
    stage.dataset.show = show; stage.classList.toggle('locked', !own);
    $('upgParts').textContent = parts;
    $('upgMe').textContent = document.getElementById('lobbyPlayerName')?.textContent.trim() || 'PLAYER';
    host.querySelectorAll('[data-lv]').forEach((b) => {
      const n = +b.dataset.lv, open = own && n <= lv;
      b.classList.toggle('on', n === show); b.setAttribute('aria-pressed', n === show); b.classList.toggle('open', open);
      const i = b.lastElementChild; if (i.dataset.open !== String(open)) { i.dataset.open = open; i.innerHTML = open ? CHECK : LOCK; }
    });
    go.dataset.act = !own || (lv < max && !parts) ? 'wheel' : lv < max ? 'up' : 'equip';
    set(go, { wheel: 'Open the Astral wheel', up: 'Upgrade', equip: 'Equip now' }[go.dataset.act]);
    set($('upgMsg'), !own ? 'Win the A5 Astral on its wheel first.' : lv >= max ? 'Fully upgraded' : parts ? 'One part opens the next level.' : 'You need an upgrade part. The Astral wheel has two.');
  }

  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lv]'); if (b) { seen = +b.dataset.lv; render(); return; }
    if (!e.target.closest('#upgDo')) return;
    if (go.dataset.act === 'up') {
      if (!W.upgrade(GUN)) return;
      seen = 0; render(); stage.classList.remove('hit'); void stage.offsetWidth; stage.classList.add('hit');
    } else if (go.dataset.act === 'wheel') {
      document.querySelector('#hs [data-go="store"]')?.click(); document.querySelector(`#hofWheel [data-wheel="${wheel.id}"]`)?.click();
    } else {
      const sel = document.getElementById('weapon'); sel.value = GUN; sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('nav [data-tab="armory"]')?.click();
    }
  });
  window.addEventListener('hof:wallet', render);
  // Opening the page (0 to full size) shows the gun as it is now.
  new ResizeObserver(() => { if (host.clientWidth) render(); else seen = 0; }).observe(host);
  render();
})();
