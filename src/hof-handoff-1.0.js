/* HOF hand-off 1.0: "Continue with Google" for the Android app. Google refuses to sign in inside an app's web view, so the app
 * opens app-login.html in the phone's browser and the player brings back a short code.
 *  1. The app makes a key pair and a throwaway account whose save is the letterbox; the link carries both (after the #, so no server sees them).
 *  2. The player signs in there. The page locks Google's token with the app's key and the code, leaves it in the letterbox, then shows the code.
 *  3. The player types the code and the app opens the letter. The page is done by then: Android stops it as soon as the player leaves.
 * The code is what stops a stranger: a link sent to somebody else is worth nothing without the code on that person's screen. Its
 * length and the slow key (ROUNDS) make guessing it take far longer than the hour Google's token lives. */
(function (root) {
  'use strict';
  const PAGE = 'https://playhof.vercel.app/app-login.html';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LENGTH = 8, ROUNDS = 600000, EC = { name: 'ECDH', namedCurve: 'P-256' };
  const subtle = () => root.crypto.subtle, rnd = (n) => root.crypto.getRandomValues(new Uint8Array(n));
  const to64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const from64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const clean = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // One key from both secrets: the app's own and the code.
  async function lock(mine, theirs, code, use) {
    const salt = await subtle().deriveBits({ name: 'ECDH', public: await subtle().importKey('raw', from64(theirs), EC, false, []) }, mine, 256);
    const word = await subtle().importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, word, { name: 'AES-GCM', length: 256 }, false, [use]);
  }
  async function seal(pub, token) {
    const code = [...rnd(LENGTH)].map((n) => ABC[n & 31]).join(''), own = await subtle().generateKey(EC, false, ['deriveBits']), iv = rnd(12);
    const data = await subtle().encrypt({ name: 'AES-GCM', iv }, await lock(own.privateKey, pub, code, 'encrypt'), new TextEncoder().encode(JSON.stringify(token)));
    return { code, letter: [await subtle().exportKey('raw', own.publicKey), iv, data].map(to64).join('.') };
  }
  // Google's token, or null for a wrong code.
  async function open(key, letter, code) {
    const [pub, iv, data] = letter.split('.'), k = await lock(key, pub, clean(code), 'decrypt');
    try { return JSON.parse(new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv: from64(iv) }, k, from64(data)))); } catch (_) { return null; }
  }

  const call = async (url, method, body, token) => {
    const r = await root.fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  };
  const account = (cfg, what, body) => call(`https://identitytoolkit.googleapis.com/v1/accounts:${what}?key=${cfg.firebase.apiKey}`, 'POST', body);
  const box = (cfg, m) => `https://firestore.googleapis.com/v1/projects/${cfg.firebase.projectId}/databases/(default)/documents/saves/${m.id}`;
  const put = (cfg, m, letter) => call(box(cfg, m), 'PATCH', { fields: { data: { stringValue: letter }, at: { timestampValue: new Date().toISOString() } } }, m.token);
  const get = async (cfg, m) => (await call(box(cfg, m), 'GET', null, m.token))?.fields?.data?.stringValue || '';
  // Nothing useful stays behind: the letter is emptied and the throwaway account deleted.
  const burn = async (cfg, m) => { try { if (await get(cfg, m)) await put(cfg, m, ''); } finally { await account(cfg, 'delete', { idToken: m.token }); } };

  async function start(cfg) {
    const pair = await subtle().generateKey(EC, false, ['deriveBits']), a = await account(cfg, 'signUp', { returnSecureToken: true });
    return { key: pair.privateKey, id: a.localId, token: a.idToken, url: PAGE + '#' + [to64(await subtle().exportKey('raw', pair.publicKey)), a.localId, a.idToken].join('~') };
  }
  // The page's side: null when the address did not come from the app.
  const read = (hash) => { const m = String(hash).match(/^#([\w-]{87})~(\w{10,128})~([\w.-]+)$/); return m && { pub: m[1], id: m[2], token: m[3] }; };
  const leave = async (cfg, to, token) => { const { code, letter } = await seal(to.pub, token); await put(cfg, to, letter); return code; };

  const api = { start, read, leave, get, open, burn };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.hofHandoff = api;

  const TEXT = { none: 'Choose your account in the browser first', no: 'Wrong code. Check it in the browser', net: 'No connection. Check your internet and try again', short: 'The code has 8 letters and numbers' };
  // The app's side: opens the browser, asks for the code. Google's token, or null when the player gives up.
  api.ask = async (cfg) => {
    const mail = await start(cfg); let busy = false;
    const css = document.createElement('style');
    css.textContent = `#hofIn{box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 16px);overflow:auto;margin:auto;padding:18px 20px;border:0;border-radius:14px;background:#12110e;color:#f4f1ea;font:400 16px/1.45 var(--nx-copy,sans-serif)}
      #hofIn::backdrop{background:rgba(0,0,0,.72)}#hofIn h2{margin:0 0 4px;font:600 23px/1.2 var(--nx-ui,sans-serif)}#hofIn p{margin:0 0 12px;color:#b9b3a6}
      #hofIn form{display:flex;gap:8px;margin:0 0 6px}#hofIn input{flex:1;min-width:0;height:48px;box-sizing:border-box;padding:0 12px;border:0;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;font:600 23px var(--nx-ui,monospace);letter-spacing:.18em;text-align:center;text-transform:uppercase}
      #hofIn :is(button,a){display:inline-flex;align-items:center;justify-content:center;min-height:48px;box-sizing:border-box;padding:0 18px;border:0;border-radius:9px;background:rgba(255,255,255,.14);color:#f4f1ea;font:600 18px var(--nx-ui,sans-serif);text-decoration:none;cursor:pointer}
      #hofIn .go{background:#dcbb6a;color:#120e05}#hofIn button:disabled{opacity:.5}#hofIn .say{min-height:23px;margin:0 0 8px;color:#ffb58a}#hofIn .row{display:flex;gap:8px}#hofIn .row>*{flex:1}`;
    const pane = document.createElement('dialog'); pane.id = 'hofIn'; pane.dir = 'auto'; pane.setAttribute('aria-labelledby', 'hofInT');
    pane.innerHTML = `<h2 id="hofInT">Sign in with Google</h2><p>Choose your account in the browser, then come back and type the code it shows you.</p>
      <form><input class="nx-ar-skip" dir="ltr" maxlength="9" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Code"><button type="submit" class="go">Continue</button></form>
      <p class="say" role="status"></p><div class="row"><a target="_blank" rel="noopener">Open Google again</a><button type="button">Cancel</button></div>`;
    document.head.append(css); document.body.append(pane);
    const $ = (s) => pane.querySelector(s), input = $('input'), go = $('.go'), again = $('a'), say = (t) => { $('.say').textContent = t || ''; };
    again.href = mail.url;
    for (const t of ['keydown', 'keyup', 'pointerdown', 'touchstart', 'touchend', 'click']) pane.addEventListener(t, (e) => e.stopPropagation());
    return new Promise((finish) => {
      const end = (v) => { finish(v); if (pane.open) pane.close(); pane.remove(); css.remove(); burn(cfg, mail).catch(() => {}); };
      pane.addEventListener('close', () => { if (pane.isConnected) end(null); });
      $('.row button').addEventListener('click', () => end(null));
      // Signing in again on the page puts a new letter in the same box: only the last code counts.
      again.addEventListener('click', () => { say(''); input.value = ''; });
      const tryCode = async () => {
        if (busy) return;
        const code = clean(input.value); if (code.length !== LENGTH) { say(TEXT.short); return; }
        busy = go.disabled = true; say('');
        try {
          const letter = await get(cfg, mail), token = letter && await open(mail.key, letter, code);
          if (token) { end(token); return; }
          say(letter ? TEXT.no : TEXT.none);
        } catch (_) { say(TEXT.net); } finally { busy = go.disabled = false; }
      };
      $('form').addEventListener('submit', (e) => { e.preventDefault(); tryCode(); });
      input.addEventListener('input', () => { if (clean(input.value).length === LENGTH) tryCode(); });
      pane.showModal(); again.click();
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
