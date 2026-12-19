/* HOF lucky wheel 1.0: the store's wheel screen and the coin balance chips.
 * Rules and saving live in hof-wallet-1.0.js; this file only draws and animates.
 */
(function () {
  'use strict';
  const W = window.hofWallet, host = document.getElementById('hofWheel');
  if (!W) return;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');

  // Coin balance everywhere a [data-coins] element sits (header plate, store tag).
  function paintCoins() {
    const n = fmt(W.balance());
    document.querySelectorAll('[data-coins]').forEach((el) => { if (el.textContent !== n) el.textContent = n; });
  }
  window.addEventListener('hof:wallet', paintCoins);
  window.addEventListener('storage', (e) => { if (e.key === W.KEY) { paintCoins(); render(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintCoins(); });
  // The header plate (hof-ui-2.5.0.js) is built after load: add the chip next to the level once it exists.
  (function plateChip(tries) {
    const sub = document.querySelector('.h25-plate .h25-sub');
    if (sub && !sub.querySelector('.hof-coin-chip')) {
      const chip = document.createElement('span');
      chip.className = 'hof-coin-chip'; chip.title = 'Coins';
      chip.innerHTML = '<i class="hof-coin" aria-hidden="true"></i><b data-coins class="nx-ar-skip">0</b>';
      sub.append(chip); paintCoins();
    } else if (!sub && tries < 40) setTimeout(() => plateChip(tries + 1), 500);
  })(0);
  setInterval(paintCoins, 4000);
  paintCoins();
  if (!host) return;

  const wheel = W.WHEELS.relic, N = wheel.prizes.length, STEP = 360 / N;
  const TIER = { jackpot: '#f2c14e', legendary: '#ff5a4a', epic: '#a46bff', rare: '#5aa8ff', common: '#8b8578' };
  const TIER_LABEL = { jackpot: 'JACKPOT', legendary: 'LEGENDARY', epic: 'EPIC', rare: 'RARE', common: 'COMMON' };
  const icon = (p) => {
    if (p.type === 'weapon') return `<img alt="" src="assets/ui/weapon_icons400/${p.ref}.png">`;
    if (p.type === 'camo') return `<img alt="" class="whl-camo" src="assets/ui/camos370/${p.ref}.webp">`;
    return '<i class="hof-coin hof-coin-lg" aria-hidden="true"></i>';
  };
  const short = (p) => (p.type === 'coins' ? String(p.amount) : p.label.replace(' RELIC', ''));

  host.innerHTML = `
    <div class="whl-arena">
      <div class="whl-glow" aria-hidden="true"></div>
      <div class="whl-ring">
        <span class="whl-pointer" aria-hidden="true"></span>
        <div class="whl-disc" id="whlDisc">${wheel.prizes.map((p, i) => `
          <div class="whl-slice" data-prize="${p.id}" data-tier="${p.tier}" style="--a:${i * STEP + STEP / 2}deg;--c:${TIER[p.tier]}">
            <span class="whl-slice-in">${icon(p)}<b class="nx-ar-skip">${short(p)}</b></span>
          </div>`).join('')}
        </div>
        <button class="whl-hub" id="whlSpin" type="button" aria-label="Spin the wheel">
          <small>SPIN</small><b><i class="hof-coin" aria-hidden="true"></i><span id="whlCost" class="nx-ar-skip">0</span></b>
        </button>
      </div>
      <p class="whl-msg" id="whlMsg" role="status"></p>
    </div>
    <aside class="whl-info">
      <div class="whl-bal"><small class="whl-eyebrow">LUCKY WHEEL</small><b><i class="hof-coin" aria-hidden="true"></i><span data-coins class="nx-ar-skip">0</span></b></div>
      <h2>RELIC WHEEL</h2>
      <div class="whl-feature"><img alt="" src="assets/ui/weapon_icons400/mp40.png"><div><small>JACKPOT · NEW WEAPON</small><strong>KP-40 RELIC</strong></div></div>
      <p class="whl-rules">Every spin wins a prize still on the wheel. Nothing repeats, so the last spin always lands the KP-40.</p>
      <ul class="whl-prizes" id="whlPrizes"></ul>
      <div class="whl-earn"><b>EARN COINS</b><span><em>ONLINE</em> 10 PER KILL · 100 PER WIN</span><span><em>OFFLINE</em> 2 PER KILL · 20 PER WIN</span></div>
    </aside>
    <div class="whl-result" id="whlResult" hidden>
      <div class="whl-result-card" role="dialog" aria-modal="true" aria-labelledby="whlResultName">
        <small id="whlResultTier">JACKPOT</small>
        <div class="whl-result-art" id="whlResultArt"></div>
        <h3 id="whlResultName" class="nx-ar-skip">KP-40 RELIC</h3>
        <p id="whlResultNote"></p>
        <div class="whl-result-actions"><button class="hub-primary" id="whlEquip" type="button">EQUIP NOW ›</button><button class="hub-secondary" id="whlClose" type="button">CONTINUE</button></div>
      </div>
    </div>`;

  const disc = $('whlDisc'), spinBtn = $('whlSpin'), msg = $('whlMsg');
  let angle = 0, spinning = false, lastPrize = null;

  function render() {
    const won = new Set(W.won(wheel.id)), left = W.left(wheel.id), cost = W.cost(wheel.id), bal = W.balance();
    host.querySelectorAll('.whl-slice').forEach((el) => el.classList.toggle('won', won.has(el.dataset.prize)));
    $('whlCost').textContent = left.length ? (cost ? fmt(cost) : 'FREE') : '—';
    spinBtn.disabled = spinning || !left.length;
    spinBtn.classList.toggle('short', !!left.length && bal < cost);
    $('whlPrizes').innerHTML = wheel.prizes.map((p) => `
      <li data-tier="${p.tier}" class="${won.has(p.id) ? 'won' : ''}" style="--c:${TIER[p.tier]}">
        <span class="whl-p-icon">${icon(p)}</span><span class="whl-p-name"><b class="nx-ar-skip">${p.label}</b><small>${TIER_LABEL[p.tier]}</small></span>
        <span class="whl-p-state">${won.has(p.id) ? '✓' : ''}</span>
      </li>`).join('');
    if (!spinning) msg.textContent = !left.length ? 'WHEEL COMPLETE' : bal < cost ? 'NOT ENOUGH COINS' : '';
    paintCoins();
  }

  // Tick sound while the wheel passes slices (quiet, and only after a user tap).
  let actx = null;
  function tick(strong) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle'; o.frequency.value = strong ? 520 : 1400;
      g.gain.setValueAtTime(strong ? 0.12 : 0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (strong ? 0.5 : 0.05));
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + (strong ? 0.5 : 0.06));
    } catch (_) { /* no audio */ }
  }

  function spin() {
    if (spinning) return;
    const r = W.spin(wheel.id);
    if (!r.ok) {
      msg.textContent = r.reason === 'coins' ? 'NOT ENOUGH COINS' : r.reason === 'empty' ? 'WHEEL COMPLETE' : '';
      spinBtn.classList.remove('nope'); void spinBtn.offsetWidth; spinBtn.classList.add('nope');
      return;
    }
    spinning = true; lastPrize = r.prize; msg.textContent = '';
    const i = wheel.prizes.findIndex((p) => p.id === r.prize.id);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const jitter = (Math.random() - 0.5) * STEP * 0.6;
    const target = -(i * STEP + STEP / 2) + jitter;
    const base = angle - (((angle - target) % 360) + 360) % 360;
    angle = base + 360 * (reduce ? 1 : 6);
    const dur = reduce ? 600 : 5200;
    disc.style.transition = `transform ${dur}ms cubic-bezier(.12,.72,.08,1)`;
    disc.style.transform = `rotate(${angle}deg)`;
    host.classList.add('spinning');
    render();
    // Ticks follow the eased rotation by sampling the disc's computed angle.
    let lastSlice = null;
    const t0 = performance.now();
    (function follow() {
      if (!spinning) return;
      const m = getComputedStyle(disc).transform;
      if (m && m !== 'none') {
        const v = m.split('(')[1].split(')')[0].split(',').map(Number);
        const deg = (Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) % 360;
        const s = Math.floor(deg / STEP);
        if (lastSlice !== null && s !== lastSlice) tick(false);
        lastSlice = s;
      }
      if (performance.now() - t0 < dur + 100) requestAnimationFrame(follow);
    })();
    setTimeout(done, dur + 120);
  }

  function done() {
    spinning = false; host.classList.remove('spinning');
    tick(true); render();
    const p = lastPrize; if (!p) return;
    const ownsGun = W.owns(wheel.weapon);
    $('whlResultTier').textContent = TIER_LABEL[p.tier];
    $('whlResultTier').style.color = TIER[p.tier];
    $('whlResultArt').innerHTML = icon(p);
    $('whlResultArt').dataset.type = p.type;
    $('whlResultName').textContent = p.type === 'coins' ? '+' + fmt(p.amount) + ' COINS' : p.label;
    $('whlResultNote').textContent = p.type === 'weapon' ? 'NEW WEAPON UNLOCKED' : p.type === 'coins' ? 'ADDED TO YOUR BALANCE' : ownsGun ? 'CAMO UNLOCKED FOR KP-40 RELIC' : 'CAMO SAVED · EQUIP IT ONCE YOU OWN THE KP-40';
    $('whlEquip').hidden = !(p.type === 'weapon' || (p.type === 'camo' && ownsGun));
    $('whlResult').hidden = false;
    host.querySelector(`.whl-slice[data-prize="${p.id}"]`)?.classList.add('hit');
    setTimeout(() => host.querySelector('.whl-slice.hit')?.classList.remove('hit'), 1600);
    $('whlClose').focus();
  }

  function equip() {
    const p = lastPrize; $('whlResult').hidden = true; if (!p) return;
    const sel = $('weapon');
    if (sel) { sel.value = wheel.weapon; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    if (p.type === 'camo') { const c = $('camo'); if (c && [...c.options].some((o) => o.value === p.ref && !o.disabled)) { c.value = p.ref; c.dispatchEvent(new Event('change', { bubbles: true })); } }
    document.querySelector('nav [data-tab="armory"]')?.click();
  }

  spinBtn.addEventListener('click', spin);
  $('whlEquip').addEventListener('click', equip);
  $('whlClose').addEventListener('click', () => { $('whlResult').hidden = true; spinBtn.focus(); });
  $('whlResult').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('whlResult').hidden = true; });
  window.addEventListener('hof:wallet', () => { if (!spinning) render(); });
  document.querySelector('nav [data-tab="store"]')?.addEventListener('click', () => setTimeout(render, 0));
  render();
})();
