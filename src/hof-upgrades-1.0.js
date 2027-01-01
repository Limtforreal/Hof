/* HOF upgrades 1.0: the menu page of the weapons that grow. Tap a level to see it on the gun; a part from the wheel opens the next one.
 * Levels, parts and saving live in hof-wallet-1.0.js. What each level turns on is in the game (level359). */
(function () {
  'use strict';
  const W = window.hofWallet, host = document.getElementById('hofUpgrades');
  if (!W || !host) return;
  // `forms`: the gun has a picture for every level instead of one with its effects over it.
  // Every weapon in LEVELS: its name, its wheel, what the levels bring and the pieces of its kill line.
  const GUNS = {
    a5_astral: { name: 'Astral', kill: 'astral', tag: 'A5_ASTRAL', levels: [['Base', 'The gun in its galaxy paint'], ['Advanced', 'Moving paint, light rings, a wave with every shot'], ['Kill Message', 'Your kills get an Astral line of their own']] },
    hellrider: { name: 'Hellrider', kill: 'hell', tag: '', levels: [['Base', 'Bone and burning lava'], ['Advanced', 'Claws and ribs, real fire and smoke that flare with every shot'], ['Kill Message', 'Your kills get a line of fire of their own']] },
    stg_solstice: { name: 'Solstice', kill: 'solstice', tag: 'STG_SOLSTICE', levels: [['Base', 'Red, green and walnut under string lights'], ['Advanced', 'Ice, a gold star and ribbons of light'], ['Kill Message', 'Your kills get a line of gold and ice']] },
    venomous_hole: { name: 'Venom', kill: 'venom', tag: 'ETERNAL VENOM', forms: true, levels: [['Base', 'Cracked steel and a ring of green light'], ['Advanced', 'Broken stone, rings and green smoke'], ['Max', 'Vortex, lightning and its own kill message']] }
  };
  const IDS = Object.keys(W.LEVELS).filter((id) => GUNS[id]), wheelOf = (id) => Object.values(W.WHEELS).find((w) => w.weapon === id);
  let gun = IDS[0];
  const CHECK = '<svg class="hs-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', LOCK = '<svg class="hs-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0110 0v3M5.5 11h13v9h-13z"/></svg>';
  let seen = 0;   // the level on show; 0 follows the gun's own level

  host.innerHTML = `
    <div class="upg-stage nx-ar-skip" aria-hidden="true">
      <div class="upg-gun"><img alt=""><img class="upg-fx" alt=""></div>
      <div class="upg-kill"><i class="upg-mark"></i><b id="upgMe"></b><img alt=""><i class="upg-skull"></i><b class="w"></b><b>&gt;</b><b class="v">RIVAL</b></div>
    </div>
    <div class="upg-info">
      <div class="upg-head"><div class="hs-seg whl-tabs" role="group" aria-label="Weapon">${IDS.map((id) => `<button type="button" class="nx-ar-skip" data-gun="${id}">${GUNS[id].name}</button>`).join('')}</div><span class="upg-parts" title="Upgrade parts"><img alt="Upgrade parts"><b class="hs-n nx-ar-skip" id="upgParts">0</b></span></div>
      <div class="upg-levels">${GUNS[gun].levels.map((_, i) => `<button type="button" data-lv="${i + 1}"><b class="hs-n nx-ar-skip">${i + 1}</b><span><b></b><small></small></span><i></i></button>`).join('')}</div>
      <button type="button" class="hs-btn gold" id="upgDo"></button>
      <p class="upg-msg" id="upgMsg" role="status"></p>
    </div>`;
  const $ = (id) => document.getElementById(id), stage = host.querySelector('.upg-stage'), go = $('upgDo');
  const set = (el, t) => { if (el.dataset.en !== t) { el.dataset.en = t; el.textContent = t; } };   // the Arabic layer rewrites the text itself

  const src = (el, u) => { if (el.getAttribute('src') !== u) el.src = u; };

  function render() {
    const G = GUNS[gun], lv = W.level(gun), max = W.LEVELS[gun], own = W.owns(gun), parts = W.parts(gun), show = seen || lv, [base, fx, line] = stage.querySelectorAll('img'), art = 'assets/ui/upgrades/' + gun;
    stage.dataset.gun = gun; document.body.dataset.upg = gun;
    if (host.clientWidth) { const full = `assets/ui/wheels/${wheelOf(gun).id}.webp`, form = G.forms && show > 1 ? (show > 2 ? full : art + '_adv.webp') : ''; src(base, form || art + '_base.webp'); src(fx, form || full); src(line, `assets/ui/killfeed/${G.kill}_gun.webp`); src(host.querySelector('.upg-parts img'), art + '_part.webp'); }
    stage.querySelector('.w').textContent = G.tag;
    host.querySelectorAll('[data-gun]').forEach((b) => { b.classList.toggle('on', b.dataset.gun === gun); b.setAttribute('aria-pressed', b.dataset.gun === gun); });
    stage.dataset.show = show; stage.classList.toggle('locked', !own);
    $('upgParts').textContent = parts;
    $('upgMe').textContent = document.getElementById('lobbyPlayerName')?.textContent.trim() || 'PLAYER';
    host.querySelectorAll('[data-lv]').forEach((b) => {
      const n = +b.dataset.lv, open = own && n <= lv;
      b.classList.toggle('on', n === show); b.setAttribute('aria-pressed', n === show); b.classList.toggle('open', open);
      const [name, about] = G.levels[n - 1]; set(b.querySelector('span b'), name); set(b.querySelector('small'), about);
      const i = b.lastElementChild; if (i.dataset.open !== String(open)) { i.dataset.open = open; i.innerHTML = open ? CHECK : LOCK; }
    });
    go.dataset.act = !own || (lv < max && !parts) ? 'wheel' : lv < max ? 'up' : 'equip';
    set(go, { wheel: 'Open its wheel', up: 'Upgrade', equip: 'Equip now' }[go.dataset.act]);
    set($('upgMsg'), !own ? 'Win the weapon on its wheel first.' : lv >= max ? 'Fully upgraded' : parts ? 'One part opens the next level.' : 'You need an upgrade part. Its wheel has two.');
  }

  host.addEventListener('click', (e) => {
    const g = e.target.closest('[data-gun]'); if (g) { gun = g.dataset.gun; seen = 0; render(); return; }
    const b = e.target.closest('[data-lv]'); if (b) { seen = +b.dataset.lv; render(); return; }
    if (!e.target.closest('#upgDo')) return;
    if (go.dataset.act === 'up') {
      if (!W.upgrade(gun)) return;
      seen = 0; render(); stage.classList.remove('hit'); void stage.offsetWidth; stage.classList.add('hit');
    } else if (go.dataset.act === 'wheel') {
      document.querySelector('#hs [data-go="store"]')?.click(); document.querySelector(`#hofWheel [data-wheel="${wheelOf(gun).id}"]`)?.click();
    } else {
      const sel = document.getElementById('weapon'); sel.value = gun; sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('nav [data-tab="armory"]')?.click();
    }
  });
  window.addEventListener('hof:wallet', render);
  // Opening the page (0 to full size) shows the gun as it is now.
  new ResizeObserver(() => { if (host.clientWidth) render(); else seen = 0; }).observe(host);
  render();
})();
