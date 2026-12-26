/* HOF redeem 1.0: the page where a code gives coins, camos, a level or opens everything, once per account.
 * Only salted SHA-256 hashes ship, never a code. New code: 16 random characters A-Z 2-9 shown as HOF-XXXX-XXXX-XXXX-XXXX,
 * hash = SHA-256('hof-owner-v1:' + the 16 characters). Short or guessable codes can be found from the hash.
 * `once`: one player in the whole game, the server keeps who took it (docs/cloud-save/firestore.rules).
 * shortcut: the other codes are checked on the device, so a leaked one works for everyone until its line is deleted; add `once` to limit it. */
(function (root) {
  'use strict';
  const CODES = {
    '803b2d0b436c5f72964cd764a0ce0a8227f9d567df9fdf8d514b457cd4ca75b3': { all: true },
    '0137487d7cc4fb3cb7c278b7d52403484acd990475c15e9f0e900cdf63708566': { all: true },
    'cdb52a48e5d1185ecd2fa2b52068f07f870c844a82778caa90de23be73202e53': { coins: 20000, once: true },
    '97d39d29ea554dc3becc48ef29457a4bb771e0d6415e75958d36885815289e25': { coins: 60000 },
    'f119980c7c5c8cdf6d61fa1045e66d041a633681c0d650a2028d4b0691400ffe': { coins: 100000, camos: true, level: 70 }
  };
  async function hash(code) {
    const body = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^HOF/, '');
    const buf = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode('hof-owner-v1:' + body));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // `camos` opens every camo that is earned with kills; the wheel ones, wheel guns and prices stay as they are.
  // { ok, all } | { ok, coins, camos, level } | { ok: false, reason: 'secure' | 'unknown' | 'used' | 'taken' | 'net' }
  async function redeem(code, wallet, progress, claim) {
    if (!root.crypto?.subtle) return { ok: false, reason: 'secure' };
    const id = await hash(code), gift = Object.hasOwn(CODES, id) && CODES[id];
    if (!gift) return { ok: false, reason: 'unknown' };
    if (gift.all && progress.owner()) return { ok: false, reason: 'used' };
    if (gift.once) {
      if (wallet.owns('r:' + id.slice(0, 12))) return { ok: false, reason: 'used' };
      try { if (!await claim(id)) return { ok: false, reason: 'taken' }; } catch (_) { return { ok: false, reason: 'net' }; }
    }
    if (gift.all) progress.setOwner();
    if (!wallet.redeem(id.slice(0, 12), gift.coins) && !gift.all) return { ok: false, reason: 'used' };
    if (gift.camos) progress.openCamos();
    return gift.all ? { ok: true, all: true } : { ok: true, coins: gift.coins, ...(gift.camos && { camos: true, level: gift.level }) };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { CODES, hash, redeem }; return; }

  const host = document.getElementById('hofRedeem');
  if (!host || !root.hofWallet || !root.hofProgress) return;
  host.innerHTML = `
    <h1>Redeem a code</h1>
    <form><input id="rdmCode" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" enterkeyhint="done" dir="ltr" placeholder="HOF-XXXX-XXXX-XXXX-XXXX" aria-label="Code"><button type="submit" class="hs-btn gold">Use code</button></form>
    <p class="rdm-msg" id="rdmMsg" role="status">Each code works once on your account.</p>`;
  const form = host.querySelector('form'), input = form.querySelector('input'), msg = host.querySelector('p');
  const WHY = { unknown: 'Code not recognised', used: 'You already used this code.', taken: 'Another player already used this code.', net: 'This code needs the internet. Try again in a moment.', secure: 'Codes work on the game site and in the app only.' };
  let busy = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !input.value.trim()) return;
    busy = true;
    try {
      const r = await redeem(input.value, root.hofWallet, root.hofProgress, (id) => root.hofCloud.claim(id));
      if (r.all || r.camos || r.level) root.dispatchEvent(new CustomEvent('hof:owner', { detail: { level: r.level } }));
      msg.className = 'rdm-msg ' + (r.ok ? 'win' : 'no');
      msg.innerHTML = r.coins ? '<i class="hof-coin" aria-hidden="true"></i><b class="hs-n nx-ar-skip"></b><span>' + (r.camos ? 'All camos open, level 70' : 'Added to your balance') + '</span>' : '<span></span>';
      if (r.coins) msg.querySelector('b').textContent = '+' + r.coins.toLocaleString('en-US');
      else msg.firstChild.textContent = r.ok ? 'Everything is unlocked on your account.' : WHY[r.reason];
      if (r.ok) { input.value = ''; input.blur(); } else input.select();
    } finally { busy = false; }
  });
})(typeof window !== 'undefined' ? window : globalThis);
