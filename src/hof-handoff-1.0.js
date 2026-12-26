/* HOF hand-off 1.0: "Continue with Google" for the Android app. Google refuses to sign in inside an app's web view, so the app
 * opens app-login.html in the phone's browser and the player brings back a short code.
 *  1. The app makes a key pair and opens the page; the link carries a random channel name and the public key (after the #, so no server sees them).
 *  2. The player signs in there and the page shows a code. The player types it in the app.
 *  3. The app sends the code over the channel (Supabase, as the online rooms); only for the right one does the page answer, with
 *     Google's token locked to the app's key.
 * The code is what stops a stranger: a link sent to somebody else is worth nothing without the code on that person's screen. */
(function (root) {
  'use strict';
  const PAGE = 'https://playhof.vercel.app/app-login.html';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', TRIES = 5, LIFE = 10 * 60000, EC = { name: 'ECDH', namedCurve: 'P-256' };
  const subtle = () => root.crypto.subtle, rnd = (n) => root.crypto.getRandomValues(new Uint8Array(n));
  const to64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const from64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const clean = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const aes = async (mine, theirs, use) => subtle().deriveKey({ name: 'ECDH', public: await subtle().importKey('raw', from64(theirs), EC, false, []) }, mine, { name: 'AES-GCM', length: 256 }, false, [use]);

  async function start() {
    const pair = await subtle().generateKey(EC, false, ['deriveKey']), id = to64(rnd(16));
    return { id, key: pair.privateKey, url: PAGE + '#' + id + '.' + to64(await subtle().exportKey('raw', pair.publicKey)) };
  }
  // The page's side: null when the address did not come from the app.
  function offer(hash, token, now = Date.now) {
    const m = String(hash).match(/^#([\w-]{22})\.([\w-]{87})$/); if (!m) return null;
    const code = [...rnd(6)].map((n) => ABC[n & 31]).join(''), end = now() + LIFE; let wrong = 0;
    return {
      id: m[1], code,
      async answer(said) {
        if (wrong >= TRIES || now() > end) return { t: 'over' };
        if (clean(said) !== code) { wrong++; return { t: wrong >= TRIES ? 'over' : 'no' }; }
        const own = await subtle().generateKey(EC, false, ['deriveKey']), iv = rnd(12);
        const data = await subtle().encrypt({ name: 'AES-GCM', iv }, await aes(own.privateKey, m[2], 'encrypt'), new TextEncoder().encode(JSON.stringify(token)));
        return { t: 'yes', pub: to64(await subtle().exportKey('raw', own.publicKey)), iv: to64(iv), data: to64(data) };
      },
    };
  }
  const open = async (key, m) => JSON.parse(new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv: from64(m.iv) }, await aes(key, m.pub, 'decrypt'), from64(m.data))));

  // One private channel; `hear` gets every message of the other side.
  function line(cfg, id, hear) {
    const sb = root.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'hof.in.auth' } });
    const ch = sb.channel('hof-in-' + id);
    ch.on('broadcast', { event: 'm' }, ({ payload }) => hear(payload));
    const ready = new Promise((ok) => { ch.subscribe((s) => { if (s === 'SUBSCRIBED') ok(); }); });
    return { ready, say: (payload) => ch.send({ type: 'broadcast', event: 'm', payload }), close: () => { sb.removeChannel(ch); sb.realtime.disconnect(); } };
  }
  const api = { start, offer, open, line, clean, ABC, TRIES, LIFE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.hofHandoff = api;

  const TEXT = { over: 'This code no longer works. Open Google again', no: 'Wrong code. Check it in the browser', net: 'No answer from the browser page. Keep it open and try again', short: 'The code has 6 letters and numbers' };
  // The app's side: opens the browser, asks for the code. Google's token, or null when the player gives up.
  api.ask = async (script, cfg) => {
    let next = await start(), now = next, busy = false;
    const css = document.createElement('style');
    css.textContent = `#hofIn{box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 16px);overflow:auto;margin:auto;padding:18px 20px;border:0;border-radius:14px;background:#12110e;color:#f4f1ea;font:400 16px/1.45 var(--nx-copy,sans-serif)}
      #hofIn::backdrop{background:rgba(0,0,0,.72)}#hofIn h2{margin:0 0 4px;font:600 23px/1.2 var(--nx-ui,sans-serif)}#hofIn p{margin:0 0 12px;color:#b9b3a6}
      #hofIn form{display:flex;gap:8px;margin:0 0 6px}#hofIn input{flex:1;min-width:0;height:48px;box-sizing:border-box;padding:0 12px;border:0;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;font:600 23px var(--nx-ui,monospace);letter-spacing:.18em;text-align:center;text-transform:uppercase}
      #hofIn :is(button,a){display:inline-flex;align-items:center;justify-content:center;min-height:48px;box-sizing:border-box;padding:0 18px;border:0;border-radius:9px;background:rgba(255,255,255,.14);color:#f4f1ea;font:600 18px var(--nx-ui,sans-serif);text-decoration:none;cursor:pointer}
      #hofIn .go{background:#dcbb6a;color:#120e05}#hofIn button:disabled{opacity:.5}#hofIn .say{min-height:23px;margin:0 0 8px;color:#ffb58a}#hofIn .row{display:flex;gap:8px}#hofIn .row>*{flex:1}`;
    const box = document.createElement('dialog'); box.id = 'hofIn'; box.dir = 'auto'; box.setAttribute('aria-labelledby', 'hofInT');
    box.innerHTML = `<h2 id="hofInT">Sign in with Google</h2><p>Choose your account in the browser, then come back and type the code it shows you.</p>
      <form><input class="nx-ar-skip" dir="ltr" maxlength="7" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Code"><button type="submit" class="go">Continue</button></form>
      <p class="say" role="status"></p><div class="row"><a target="_blank" rel="noopener">Open Google again</a><button type="button">Cancel</button></div>`;
    document.head.append(css); document.body.append(box);
    const $ = (s) => box.querySelector(s), input = $('input'), go = $('.go'), again = $('a'), say = (t) => { $('.say').textContent = t || ''; };
    again.href = next.url;
    for (const t of ['keydown', 'keyup', 'pointerdown', 'touchstart', 'touchend', 'click']) box.addEventListener(t, (e) => e.stopPropagation());
    // One question, asked again every two seconds: the page may be waking up.
    const trade = async (code) => {
      if (!root.supabase) await script('vendor/supabase.js?v=2.120.1');
      let done; const got = new Promise((ok) => { done = ok; }), l = line(cfg, now.id, (m) => { if (['yes', 'no', 'over'].includes(m?.t)) done(m); });
      const stop = setTimeout(() => done({ t: 'net' }), 20000); let beat = 0;
      try { await Promise.race([l.ready, got]); const send = () => l.say({ t: 'code', code }); send(); beat = setInterval(send, 2000); return await got; }
      finally { clearTimeout(stop); clearInterval(beat); l.close(); }
    };
    return new Promise((finish) => {
      const end = (v) => { finish(v); if (box.open) box.close(); box.remove(); css.remove(); };
      box.addEventListener('close', () => end(null));
      $('.row button').addEventListener('click', () => end(null));
      // Every opening is a new channel, key and code, so an older tab never answers. The link is made ready beforehand: a click must open at once.
      again.addEventListener('click', () => { now = next; say(''); input.value = ''; setTimeout(async () => { next = await start(); again.href = next.url; }); });
      $('form').addEventListener('submit', async (e) => {
        e.preventDefault(); if (busy) return;
        const code = clean(input.value); if (code.length !== 6) { say(TEXT.short); return; }
        busy = go.disabled = true; say('');
        try {
          const m = await trade(code);
          if (m.t === 'yes') { end(await open(now.key, m)); return; }
          say(TEXT[m.t]);
        } catch (_) { say(TEXT.net); } finally { busy = go.disabled = false; }
      });
      box.showModal(); again.click();
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
