/* HOF lucky wheel 1.0: the store's wheel screen and the coin balance chips.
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

  const wheel = W.WHEELS.relic, N = wheel.prizes.length, STEP = 360 / N;
  const TIER = { jackpot: '#f2c14e', legendary: '#ff5a4a', epic: '#a46bff', rare: '#5aa8ff', common: '#8b8578' };
  const TIER_LABEL = { jackpot: 'JACKPOT', legendary: 'LEGENDARY', epic: 'EPIC', rare: 'RARE', common: 'COMMON' };
  const KIND = { weapon: 'New weapon', camo: 'Camo' };
  const nice = (t) => t.replace(/\b([A-Z])([A-Z]{3,})\b/g, (m, a, b) => a + b.toLowerCase());
  const icon = (p) => {
    if (p.type === 'weapon') return `<img alt="" src="assets/ui/weapon_icons400/${p.ref}.png">`;
    if (p.type === 'camo') return `<img alt="" class="whl-camo" src="assets/ui/camos370/${p.ref}.webp">`;
    return '<i class="hof-coin hof-coin-lg" aria-hidden="true"></i>';
  };

  host.innerHTML = `
    <div class="whl-ring">
      <span class="whl-pointer" aria-hidden="true"></span>
      <div class="whl-disc" id="whlDisc">${wheel.prizes.map((p, i) => `
        <div class="whl-slice" data-prize="${p.id}" style="--a:${i * STEP + STEP / 2}deg;--c:${TIER[p.tier]}"><span>${icon(p)}</span></div>`).join('')}
      </div>
      <span class="whl-hub" aria-hidden="true"><svg viewBox="0 0 24 26"><path d="M1 2l7 5v8l3 2v8l-4-3v-5l-6-4zM23 2l-7 5v8l-3 2v8l4-3v-5l6-4z"/></svg></span>
    </div>
    <div class="whl-info">
      <h1>Relic wheel</h1>
      <p>Earn coins in matches: 10 for each online kill, 100 for a win.</p>
      <ul class="whl-prizes" id="whlPrizes"></ul>
      <button class="hs-btn gold whl-spin" id="whlSpin" type="button"><span>Spin</span><i class="hof-coin" aria-hidden="true"></i><span id="whlCost" class="nx-ar-skip">0</span></button>
      <p class="whl-msg" id="whlMsg" role="status"></p>
    </div>
    <div class="whl-result" id="whlResult" hidden>
      <div class="whl-result-card" role="dialog" aria-modal="true" aria-labelledby="whlResultName">
        <small id="whlResultTier">JACKPOT</small>
        <div class="whl-result-art" id="whlResultArt"></div>
        <h1 id="whlResultName" class="nx-ar-skip"></h1>
        <p id="whlResultNote"></p>
        <div class="whl-result-actions"><button class="hs-btn gold" id="whlEquip" type="button">Equip now</button><button class="hs-btn" id="whlClose" type="button">Continue</button></div>
      </div>
    </div>`;

  const disc = $('whlDisc'), spinBtn = $('whlSpin'), msg = $('whlMsg');
  let angle = 0, spinning = false, lastPrize = null;

  function render() {
    const won = new Set(W.won(wheel.id)), left = W.left(wheel.id), cost = W.cost(wheel.id), bal = W.balance();
    host.querySelectorAll('.whl-slice').forEach((el) => el.classList.toggle('won', won.has(el.dataset.prize)));
    $('whlCost').textContent = left.length ? fmt(cost) : '—';
    spinBtn.disabled = spinning || !left.length;
    // Coins are filler prizes: list what there is to collect.
    $('whlPrizes').innerHTML = wheel.prizes.filter((p) => p.type !== 'coins').map((p) => `
      <li class="${won.has(p.id) ? 'won' : ''}" style="--c:${TIER[p.tier]}">${icon(p)}<b class="nx-ar-skip">${nice(p.label)}</b><small>${won.has(p.id) ? '✓' : KIND[p.type]}</small></li>`).join('');
    if (!spinning) msg.textContent = !left.length ? 'Wheel complete' : bal < cost ? 'Not enough coins' : '';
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
      msg.textContent = r.reason === 'coins' ? 'Not enough coins' : r.reason === 'empty' ? 'Wheel complete' : '';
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
    spinning = false;
    tick(true); render();
    const p = lastPrize; if (!p) return;
    const ownsGun = W.owns(wheel.weapon);
    $('whlResultTier').textContent = TIER_LABEL[p.tier];
    $('whlResultTier').style.color = TIER[p.tier];
    $('whlResultArt').innerHTML = icon(p);
    $('whlResultArt').dataset.type = p.type;
    $('whlResultName').textContent = p.type === 'coins' ? '+' + fmt(p.amount) : nice(p.label);
    $('whlResultNote').textContent = p.type === 'weapon' ? 'New weapon unlocked' : p.type === 'coins' ? 'Added to your balance' : ownsGun ? 'Camo unlocked for KP-40 Relic' : 'Camo saved. Equip it once you own the KP-40.';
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
