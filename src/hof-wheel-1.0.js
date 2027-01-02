/* HOF lucky wheels 1.2: the store's wheel and pack screens and the coin balance chips.
 * A wheel's main weapon floats in the middle and the prizes circle it; the one that stops at the front gate is won.
 * Rules and saving live in hof-wallet-1.0.js; this file only draws and animates.
 */
(function () {
  'use strict';
  const W = window.hofWallet, host = document.getElementById('hofWheel');
  if (!W) return;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');

  // Coin balance everywhere a [data-coins] element sits (menu bar).
  function paintCoins() {
    const n = fmt(W.balance());
    document.querySelectorAll('[data-coins]').forEach((el) => { if (el.textContent !== n) el.textContent = n; });
  }
  window.addEventListener('hof:wallet', paintCoins);
  window.addEventListener('storage', (e) => { if (e.key === W.KEY) { paintCoins(); render(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintCoins(); });
  setInterval(paintCoins, 4000);
  paintCoins();
  if (!host) return;

  const WHEELS = Object.values(W.WHEELS), PACKS = Object.values(W.PACKS).filter((p) => !p.event || window.hofWinter?.());
  const TIER = { jackpot: '#f2c14e', legendary: '#ff5a4a', epic: '#a46bff', rare: '#5aa8ff', common: '#b9b2a4' };
  const TIER_LABEL = { jackpot: 'JACKPOT', legendary: 'LEGENDARY', epic: 'EPIC', rare: 'RARE', common: 'COMMON' };
  const KIND = { weapon: 'New weapon', camo: 'Camo', part: 'Upgrade part', kit: 'Attachment looks' };
  const nice = (t) => t.replace(/\b([A-Z])([A-Z]{3,})\b/g, (m, a, b) => a + b.toLowerCase());
  const label = (p) => (p.type === 'coins' ? '+' + fmt(p.amount) : nice(p.label));
  const named = (p) => p.type !== 'coins' && p.type !== 'kit';   // names of guns, camos and parts stay as they are in Arabic
  const icon = (p) => {
    if (p.type === 'weapon') return `<img alt="" src="assets/ui/weapon_icons400/${p.ref}.png">`;
    if (p.type === 'camo') return `<img alt="" class="whl-camo" src="assets/ui/camos370/${p.ref}.webp">`;
    if (p.type === 'part') return `<img alt="" class="whl-part" src="assets/ui/upgrades/${p.on}_part.webp">`;
    if (p.type === 'kit') return `<img alt="" class="whl-kit" src="assets/ui/upgrades/${p.on}_${p.ref.split(':')[2]}.webp?v=434">`;
    return '<i class="hof-coin hof-coin-lg" aria-hidden="true"></i>';
  };
  const say = (el, p) => { el.classList.toggle('nx-ar-skip', p.type !== 'kit'); el.textContent = label(p); };
  const hero = (w) => `assets/ui/wheels/${w.id}.webp`;

  host.innerHTML = `
    <div class="whl-stage" id="whlStage">
      <span class="whl-track" aria-hidden="true"></span>
      <img class="whl-hero" id="whlHero" alt="">
      <div id="whlOrbit"></div>
      <span class="whl-gate" id="whlGate" aria-hidden="true"></span>
      <b class="whl-front nx-ar-skip" id="whlFront" aria-hidden="true"></b>
    </div>
    <div class="whl-info">
      <div class="hs-seg whl-tabs" role="group" aria-label="Store">${PACKS.map((p) => `<button type="button" data-wheel="${p.id}">${nice(p.name)}</button>`).join('')}${WHEELS.map((w) => `<button type="button" data-wheel="${w.id}">${nice(w.name.replace(' WHEEL', ''))}</button>`).join('')}</div>
      <ul class="whl-prizes" id="whlPrizes"></ul>
      <button class="hs-btn gold whl-spin" id="whlSpin" type="button"><span>Spin</span><i class="hof-coin" aria-hidden="true"></i><span id="whlCost" class="nx-ar-skip">0</span></button>
      <p class="whl-msg" id="whlMsg" role="status"></p>
    </div>
    <div class="pck"><div class="pck-art"><div class="pck-buy" id="pckBuy"><button class="hs-btn gold" id="pckDo" type="button"></button><b id="pckCost" class="hs-n"><i class="hof-coin" aria-hidden="true"></i><span class="nx-ar-skip"></span></b><small id="pckMsg" role="status"></small></div></div></div>
    <div class="whl-result" id="whlResult" hidden>
      <div class="whl-result-card" role="dialog" aria-modal="true" aria-labelledby="whlResultName">
        <small id="whlResultTier">JACKPOT</small>
        <div class="whl-result-art" id="whlResultArt"></div>
        <h1 id="whlResultName" class="nx-ar-skip" dir="ltr"></h1>
        <p id="whlResultNote"></p>
        <div class="whl-result-actions"><button class="hs-btn gold" id="whlEquip" type="button">Equip now</button><button class="hs-btn" id="whlClose" type="button">Continue</button></div>
      </div>
    </div>`;

  const stage = $('whlStage'), spinBtn = $('whlSpin'), msg = $('whlMsg'), TURN = Math.PI * 2, TILT = -0.12;
  let pack = null, sure = 0, why = '', wheel = null, step = 1, balls = [], angle = 0, run = null, lastPrize = null, raf = 0, last = 0, front = -1, rx = 0, ry = 0;

  function choose(id) {
    if (run) return;
    pack = PACKS.find((p) => p.id === id) || (W.WHEELS[id] ? null : PACKS[0]) || null; sure = 0; why = ''; host.classList.toggle('pack', !!pack);
    const now = pack || W.WHEELS[id] || WHEELS[0];
    document.body.dataset.wheel = now.id;
    try { localStorage.setItem('hof.wheel', now.id); } catch (_) { /* private mode */ }
    host.querySelectorAll('.whl-tabs button').forEach((b) => { const on = b.dataset.wheel === now.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (pack) { wheel = null; host.querySelector('.pck-art').style.backgroundImage = `url(assets/ui/wheels/${pack.id}_pack.webp)`; renderPack(); return; }
    wheel = now; step = TURN / wheel.prizes.length; angle = 0; front = -1;
    $('whlHero').src = hero(wheel);
    $('whlOrbit').innerHTML = wheel.prizes.map((p) => `<div class="whl-ball ${p.type}" data-prize="${p.id}" style="--c:${TIER[p.tier]}"><span>${icon(p)}${p.type === 'coins' ? `<b class="nx-ar-skip">${fmt(p.amount)}</b>` : ''}</span></div>`).join('');
    balls = [...$('whlOrbit').children].map((el) => ({ el, near: null }));
    render(); place(); wake();
  }

  const put = (el, text) => { if (el.dataset.t !== text) { el.dataset.t = text; el.textContent = text; } };   // the Arabic layer rewrites the text itself
  function renderPack() {
    const got = pack.gives.every(W.owns);
    put($('pckDo'), got ? 'Equip' : sure ? 'Tap again to buy' : 'Buy pack');
    $('pckCost').hidden = got; $('pckCost').lastElementChild.textContent = fmt(pack.cost);
    put($('pckMsg'), got ? '' : why || 'Until 31 January');
    paintCoins();
  }
  // Two taps, because 20,000 coins must not go on a slip of the thumb.
  function buyPack() {
    if (pack.gives.every(W.owns)) return wear();
    if (W.balance() >= pack.cost && !sure) { sure = setTimeout(() => { sure = 0; if (pack) renderPack(); }, 4000); return renderPack(); }
    clearTimeout(sure); sure = 0;
    const r = W.buy(pack.id); why = r.ok ? '' : r.reason === 'over' ? 'This pack has ended' : 'Not enough coins'; renderPack();
    if (!r.ok) { const b = $('pckBuy'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); return; }
    tick(true); lastPrize = null;
    put($('whlResultTier'), 'Pack unlocked'); $('whlResult').style.setProperty('--c', TIER.jackpot);
    $('whlResultArt').innerHTML = `<img alt="" class="whl-hero-won" src="assets/ui/upgrades/stg_solstice_base.webp">`;
    $('whlResultName').classList.add('nx-ar-skip'); $('whlResultName').textContent = 'Reaper + STG Solstice'; put($('whlResultNote'), 'The operator and the weapon are yours');
    put($('whlEquip'), 'Equip now'); $('whlEquip').hidden = false; $('whlResult').hidden = false; $('whlClose').focus();
  }
  function wear() {
    window.hofOperatorSkins?.set(pack.id); const sel = $('weapon'); if (sel) { sel.value = 'stg_solstice'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    document.querySelector('nav [data-tab="operators"]')?.click();
  }

  function render() {
    if (pack) return renderPack();
    if (!wheel) return;
    const won = new Set(W.won(wheel.id)), left = W.left(wheel.id), cost = W.cost(wheel.id), short = W.balance() < cost;
    const total = left.reduce((n, p) => n + p.weight, 0), chance = (list) => { const n = list.filter((p) => !won.has(p.id)).reduce((s, p) => s + p.weight, 0); return n ? Math.max(1, Math.round(n / total * 100)) + '%' : '✓'; };
    // While the wheel still turns it must not give the prize away.
    balls.forEach((b, i) => b.el.classList.toggle('won', won.has(wheel.prizes[i].id) && !(run && lastPrize === wheel.prizes[i])));
    if (run) { spinBtn.disabled = true; return; }
    $('whlCost').textContent = left.length ? fmt(cost) : '—';
    spinBtn.disabled = !left.length;
    const row = (p, kind, list) => `<li class="${list.every((x) => won.has(x.id)) ? 'won' : ''}" style="--c:${TIER[p.tier]}">${icon(p)}<b class="${named(p) ? 'nx-ar-skip' : ''}">${p.type === 'coins' ? 'Coins' : p.type === 'kit' ? KIND.kit : nice(p.label)}</b><small>${kind}</small><span class="nx-ar-skip hs-n">${chance(list)}</span></li>`;
    const of = (...types) => wheel.prizes.filter((p) => types.includes(p.type)), coins = of('coins'), parts = of('part'), kits = of('kit').reverse();
    $('whlPrizes').innerHTML = of('weapon', 'camo').map((p) => row(p, KIND[p.type], [p])).join('')
      + (parts.length ? row(parts[0], KIND.part + 's', parts) : '')
      + (kits.length ? row(kits[0], '', kits) : '')
      + row(coins[0], `<bdi class="nx-ar-skip hs-n">${fmt(Math.min(...coins.map((p) => p.amount)))} – ${fmt(Math.max(...coins.map((p) => p.amount)))}</bdi>`, coins);
    msg.textContent = !left.length ? 'Wheel complete' : short ? 'Not enough coins. Online kill 10, win 100.' : 'Every spin wins, and nothing repeats.';
    paintCoins();
  }

  // Tick sound while prizes pass the gate (quiet, and only after a user tap).
  let actx = null;
  function tick(strong) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state !== 'running') actx.resume();
      const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle'; o.frequency.value = strong ? 520 : 1400;
      g.gain.setValueAtTime(strong ? 0.12 : 0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (strong ? 0.5 : 0.05));
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + (strong ? 0.5 : 0.06));
    } catch (_) { /* no audio */ }
  }

  // Prize i stands at `angle + i * step` on a flat ring seen from the side: 0 is the gate, half a turn is behind the weapon.
  function place() {
    const c = Math.cos(TILT), s = Math.sin(TILT); let best = 0, top = -2;
    balls.forEach((b, i) => {
      const a = angle + i * step, x = Math.sin(a) * rx, z = Math.cos(a), y = z * ry, near = z > -0.1;
      if (z > top) { top = z; best = i; }
      b.el.style.transform = `translate(${(x * c - y * s).toFixed(1)}px,${(x * s + y * c).toFixed(1)}px) scale(${(0.82 + 0.22 * z).toFixed(3)})`;
      b.el.style.opacity = (0.72 + 0.28 * z).toFixed(2);
      if (b.near !== near) { b.near = near; b.el.style.zIndex = near ? 3 : 1; }
    });
    if (best !== front) { front = best; say($('whlFront'), wheel.prizes[best]); if (run) tick(false); }
  }
  const reduced = () => $('reducedMotion')?.value === 'on' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const calm = () => reduced() || $('quality')?.value === 'low';
  function measure() { rx = stage.clientWidth * 0.42; ry = stage.clientHeight * 0.29; stage.style.setProperty('--rx', rx + 'px'); stage.style.setProperty('--ry', ry + 'px'); const g = `translate(${-ry * Math.sin(TILT)}px,${ry * Math.cos(TILT)}px)`; $('whlGate').style.transform = g; $('whlFront').style.transform = g; }

  function frame(now) {
    raf = 0;
    if (!host.offsetParent || !wheel) return;       // another screen is open; the resize observer wakes it again
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (run) {
      const t = Math.min(1, (now - run.t0) / run.ms);
      angle = run.from + run.by * (1 - (1 - t) ** 4);
      if (t >= 1) { angle = run.from + run.by; place(); done(); return; }
    } else if (!calm() && $('whlResult').hidden) angle += dt * 0.14; else return place();
    place(); raf = requestAnimationFrame(frame);
  }
  function wake() { stage.classList.toggle('calm', calm()); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  function spin() {
    if (run) return;
    run = { t0: Infinity };                         // the wallet's own event must not redraw the list with the answer
    const r = W.spin(wheel.id);
    if (!r.ok) {
      run = null; render(); spinBtn.classList.remove('nope'); void spinBtn.offsetWidth; spinBtn.classList.add('nope');
      return;
    }
    lastPrize = wheel.prizes.find((p) => p.id === r.prize.id); msg.textContent = '';
    const goal = -wheel.prizes.indexOf(lastPrize) * step, by = (((goal - angle) % TURN) + TURN) % TURN;
    run = { t0: performance.now(), from: angle, by: by + TURN * (reduced() ? 0 : 5), ms: reduced() ? 700 : 5200 };
    stage.classList.add('spinning'); render(); wake();
    // The prize is already saved. If the screen is left half way, close the spin quietly.
    const mine = run; setTimeout(() => { if (run === mine) { run = null; stage.classList.remove('spinning'); render(); } }, run.ms + 1500);
  }

  function done() {
    run = null; stage.classList.remove('spinning'); tick(true); render();
    const p = lastPrize, on = p.on && !W.owns(p.on), gun = p.type === 'weapon';
    put($('whlResultTier'), TIER_LABEL[p.tier]);
    $('whlResult').style.setProperty('--c', TIER[p.tier]);
    $('whlResultArt').innerHTML = gun ? `<img alt="" class="whl-hero-won" src="${hero(wheel)}">` : icon(p);
    say($('whlResultName'), p);
    put($('whlResultNote'), gun ? 'New weapon unlocked' : p.type === 'coins' ? 'Added to your balance' : p.type === 'part' ? (on ? 'Part saved. It fits the weapon once you win it.' : 'One upgrade for your weapon') : p.type === 'kit' ? (on ? 'Look saved. It shows once you win the weapon.' : p.ref.endsWith('optic') ? 'Every scope on this weapon now wears it' : 'Every attachment on this weapon now wears it') : on ? 'Camo saved. It opens with the weapon.' : 'Camo unlocked for this weapon');
    put($('whlEquip'), p.type === 'part' ? 'Upgrade now' : 'Equip now');
    $('whlEquip').hidden = p.type === 'coins' || !!on;
    const ball = balls[wheel.prizes.indexOf(p)].el; ball.classList.add('hit');
    setTimeout(() => { ball.classList.remove('hit'); if (!host.offsetParent) return; $('whlResult').hidden = false; $('whlClose').focus(); }, reduced() ? 0 : 650);
  }

  function close() { $('whlResult').hidden = true; (pack ? $('pckDo') : spinBtn).focus(); if (!pack) wake(); }
  function equip() {
    const p = lastPrize; $('whlResult').hidden = true; if (pack) return wear(); if (!p) return;
    if (p.type === 'part') { document.querySelector('#hs [data-go="upgrades"]')?.click(); return; }
    const sel = $('weapon'), gun = p.type === 'weapon' ? p.ref : p.on;
    if (sel && gun) { sel.value = gun; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    if (p.type === 'camo') { const c = $('camo'); if (c && [...c.options].some((o) => o.value === p.ref && !o.disabled)) { c.value = p.ref; c.dispatchEvent(new Event('change', { bubbles: true })); } }
    document.querySelector('nav [data-tab="armory"]')?.click();
  }

  spinBtn.addEventListener('click', spin); $('pckDo').addEventListener('click', buyPack);
  host.querySelector('.whl-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-wheel]'); if (b) choose(b.dataset.wheel); });
  $('whlEquip').addEventListener('click', equip);
  $('whlClose').addEventListener('click', close);
  $('whlResult').addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  window.addEventListener('hof:wallet', () => { if (!run) render(); });
  // Fires when the store opens (0 to full size), closes and rotates.
  new ResizeObserver(() => { if (!stage.clientWidth || !wheel) return; measure(); if (!run) render(); place(); wake(); }).observe(stage);
  let saved = null; try { saved = localStorage.getItem('hof.wheel'); } catch (_) { /* private mode */ }
  choose(saved);
})();
