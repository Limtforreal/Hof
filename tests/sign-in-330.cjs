// Sign-in: a guest needs no account; Google, or one email and password step for new and returning players; plain error
// words; every first-launch text in both languages.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const gate = read('src/hof-gate-1.0.js'), cloudSrc = read('src/hof-cloud-1.0.js'), html = read('index.html');
const ARABIC = /[\u0621-\u064A]/;
let n = 0;

// The Arabic dictionary, for the messages that come from the cloud module.
const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
dict.window = dict; vm.runInNewContext(read('src/hof-i18n-1.0.js'), dict);
const arabic = (t) => dict.hofI18n.translate(t) || '';

// Gate: each text is a pair, English then Arabic.
const pairs = [...gate.matchAll(/(?:\bL\(|say\(|\[)'([^']+)', '([^']+)'/g)].filter((m) => /[a-z]/.test(m[1]));
assert.ok(pairs.length >= 35, 'found the text pairs: ' + pairs.length); n++;
for (const [, en, ar] of pairs) { assert.doesNotMatch(en, ARABIC); assert.match(ar, ARABIC, en); n++; }
for (const v of ['start', 'email', 'password', 'name']) { assert.ok(gate.includes(`data-view="${v}"`), v); n++; }

// Cloud: a fake Firebase and Firestore record what the module asks for.
const known = { 'old@x.com': { uid: 'old', password: 'secret1' } };
async function player({ popup, email, offline, ua = 'Safari', anonymous } = {}, store = {}, docs = {}) {
  const log = [], timers = [], els = {};
  class Storage { getItem(k) { return store[k] ?? null; } setItem(k, v) { store[k] = String(v); } removeItem(k) { delete store[k]; } }
  const err = (code) => Object.assign(new Error('Firebase: Error (' + code + ').'), { code: 'auth/' + code });
  const person = (uid, mail) => ({ uid, email: mail, isAnonymous: !mail, getIdToken: async () => 'T-' + uid });
  let changed;
  const auth = {
    signInWithCredential: async (c) => { log.push(['credential', c]); return { user: person('goo', 'g@x.com') }; },
    onAuthStateChanged: (f) => { changed = f; f(email ? person('old', email) : anonymous ? person('anon') : null); },
    signInAnonymously: async () => { log.push(['anonymous']); return { user: person('anon') }; },
    createUserWithEmailAndPassword: async (e, p) => { log.push(['create', e]); if (known[e]) throw err('email-already-in-use'); known[e] = { uid: 'new', password: p }; return { user: person('new', e) }; },
    signInWithEmailAndPassword: async (e, p) => { log.push(['login', e]); if (known[e]?.password !== p) throw err('invalid-credential'); return { user: person(known[e].uid, e) }; },
    signInWithPopup: async () => { log.push(['popup']); if (popup) throw err(popup); return { user: person('goo', 'g@x.com') }; },
    sendPasswordResetEmail: async (e) => { log.push(['reset', e, auth.languageCode]); },
    signOut: async () => { log.push(['signOut']); changed(null); },
  };
  const firebase = { initializeApp: (c) => log.push(['app', c.projectId]), auth: Object.assign(() => auth, { GoogleAuthProvider: class { setCustomParameters() {} static credential(...c) { return c; } } }) };
  const fetch = async (url, { method, headers, body }) => {
    if (offline?.now) throw new TypeError('Failed to fetch');
    const [, id, once] = /\/documents\/([^?]+)(\?currentDocument\.exists=false)?$/.exec(url);
    log.push([method, id, headers.Authorization]);
    if (method === 'GET') return docs[id] ? { ok: true, status: 200, json: async () => ({ fields: docs[id] }) } : { ok: false, status: 404 };
    if (once && docs[id]) return { ok: false, status: 409, json: async () => ({ error: { message: 'Document already exists' } }) };
    docs[id] = JSON.parse(body).fields; return { ok: true, status: 200, json: async () => ({ fields: docs[id] }) };
  };
  const w = { Storage, localStorage: new Storage(), navigator: { onLine: true, userAgent: ua }, console: { warn() {} }, clearTimeout, fetch, firebase, addEventListener() {}, HOF_SEASON: 1,
    setTimeout: (f, ms) => { timers.push(ms); return ms >= 60000 ? timers.length : setTimeout(f, Math.min(ms, 5)); }, location: { reload() { log.push(['reload']); } },
    document: { readyState: 'complete', getElementById: (id) => (id === 'hud' ? null : els[id] ??= { hidden: true, dataset: {}, addEventListener() {} }), addEventListener() {}, visibilityState: 'visible' }, HOF_CLOUD_CONFIG: { firebase: { apiKey: 'k', projectId: 'playhof' } } };
  w.window = w; vm.runInNewContext(cloudSrc, w);
  await new Promise((r) => setTimeout(r, 40));
  return { cloud: w.hofCloud, log, store, docs, w, timers, els };
}
const rejects = async (p, en) => { await assert.rejects(p, { message: en }); assert.match(arabic(en), ARABIC, 'Arabic for: ' + en); n++; };
const plain = (x) => JSON.parse(JSON.stringify(x));
const saved = (keys) => ({ data: { stringValue: JSON.stringify({ v: 1, season: 1, stamp: Date.now(), keys }) } });
const PROFILE = 'aegis2.local.player-profile.v1', LOADOUT = 'aegis2.alpha.loadout';
const WRONG = 'Wrong password. If you joined with Google, use the Google button';

(async () => {
  // A guest: no account and no request, whatever they play.
  let p = await player();
  p.w.localStorage.setItem(PROFILE, '{"name":"A","totalXP":5}');
  assert.deepEqual(plain(p.log), [['app', 'playhof']]); assert.equal(p.cloud.status().state, 'guest'); assert.ok(!p.timers.includes(60000)); n++;
  assert.equal(p.els.cloudLinkForm.hidden, false, 'the sign-in fields are there for a guest'); assert.equal(p.els.cloudGoogle.hidden, false); n++;

  // New email: the account is made and this device's progress goes up with it, under the player's own token.
  assert.equal((await p.cloud.signIn(' New@X.com ', 'secret9')).restored, false);
  assert.deepEqual(plain(p.log).slice(1), [['create', 'new@x.com'], ['GET', 'saves/new', 'Bearer T-new'], ['PATCH', 'saves/new', 'Bearer T-new']]);
  assert.equal(JSON.parse(JSON.parse(p.docs['saves/new'].data.stringValue).keys[PROFILE]).totalXP, 5); n++;
  // Then many changes make one upload a minute, not one each.
  for (let xp = 6; xp < 30; xp++) p.w.localStorage.setItem(PROFILE, `{"name":"A","totalXP":${xp}}`);
  assert.equal(p.timers.filter((ms) => ms === 60000).length, 1); n++;

  // Known email, same step: the account opens and brings its save.
  p = await player({}, {}, { 'saves/old': saved({ 'hof.map': 'harbor' }) });
  assert.equal((await p.cloud.signIn('old@x.com', 'secret1')).restored, true); assert.equal(p.store['hof.map'], 'harbor');
  assert.deepEqual(plain(p.log).slice(1, 3), [['create', 'old@x.com'], ['login', 'old@x.com']]); n++;
  await rejects(p.cloud.signIn('old@x.com', 'not it'), WRONG);
  await rejects(p.cloud.signIn('old@x.com', '123'), 'Use at least 6 characters for the password');
  await rejects(p.cloud.signIn('nope', 'secret1'), 'Enter a valid email');
  p.store['hof.lang'] = 'ar'; await p.cloud.resetPassword('old@x.com'); assert.deepEqual(plain(p.log).at(-1), ['reset', 'old@x.com', 'ar']); n++;

  // Google: the window opens in the same tap, before anything is waited for.
  p = await player(); const opening = p.cloud.google(); assert.deepEqual(plain(p.log).at(-1), ['popup']);
  assert.equal((await opening).restored, false); assert.equal(p.cloud.status().user.email, 'g@x.com'); n++;
  for (const [code, text] of [['popup-blocked', 'The browser blocked the Google window. Tap the button again'], ['popup-closed-by-user', 'The Google window was closed. Try again'],
    ['unauthorized-domain', 'Accounts are not available right now. Try again later'], ['too-many-requests', 'Too many tries. Wait a minute'], ['network-request-failed', 'No connection. Check your internet and try again']]) {
    p = await player({ popup: code }); await rejects(p.cloud.google(), text);
  }
  assert.equal((await player()).cloud.hasGoogle, true);
  for (const ua of ['Android 14; wv) Chrome', 'iPhone Instagram 300', 'iPhone musical_ly_35 BytedanceWebview', 'iPhone [FBAN/FBIOS]']) assert.equal((await player({ ua })).cloud.hasGoogle, false, ua);
  n++;

  // The Android app: Google signs in in the phone's browser and hof-handoff-1.0.js brings its token back.
  p = await player({ ua: 'Android 14; wv) Chrome' }); p.w.Capacitor = {}; p.cloud.script = async (s) => p.log.push(['script', s]);
  p.w.hofHandoff = { ask: async () => ({ idToken: 'tok' }) }; assert.equal((await p.cloud.google()).restored, false); assert.equal(p.cloud.status().user.email, 'g@x.com');
  assert.ok(plain(p.log).some(([a, c]) => a === 'credential' && c[0] === 'tok') && !p.log.some(([a]) => a === 'popup'));
  p.w.hofHandoff.ask = async () => null; await rejects(p.cloud.google(), 'The Google window was closed. Try again'); n++;

  // A code for one player only: the first who asks holds it, also after asking again; a guest gets an anonymous user for it.
  const docs = {}; p = await player({}, {}, docs);
  assert.equal(await p.cloud.claim('c1'), true); assert.equal(await p.cloud.claim('c1'), true); assert.equal(p.log.filter(([a]) => a === 'anonymous').length, 1); assert.equal(p.cloud.status().state, 'guest'); n++;
  p = await player({ email: 'old@x.com' }, {}, docs); assert.equal(await p.cloud.claim('c1'), false); n++;
  p = await player({ offline: { now: true } }); await assert.rejects(p.cloud.claim('c2')); n++;

  // Signing out: the account keeps its save, the device keeps only its own settings, and nothing writes the old player back.
  const device = () => ({ [PROFILE]: '{"name":"OLD","totalXP":900}', 'hof.wallet.v1': '{"earned":50}', 'hof.gate.v1': '{"mode":"email"}', 'hof.net.name': 'OLD', 'hof.lang': 'ar', [LOADOUT]: '{"quality":"low","sens":"2","weapon":"ak47","playerName":"OLD"}' });
  let forgot = 0; p = await player({ email: 'old@x.com' }, device());
  p.w.hofForgetBackup = async () => { forgot++; };
  await p.cloud.signOut();
  p.w.localStorage.setItem(PROFILE, '{"name":"OLD"}');
  assert.equal(JSON.parse(JSON.parse(p.docs['saves/old'].data.stringValue).keys[PROFILE]).totalXP, 900); n++;
  assert.deepEqual(p.store, { 'hof.lang': 'ar', [LOADOUT]: '{"quality":"low","sens":"2"}' }); n++;
  assert.deepEqual(plain(p.log).slice(-2), [['signOut'], ['reload']]); assert.equal(forgot, 1); n++;

  // The save did not reach the account: stay signed in and keep everything.
  p = await player({ email: 'old@x.com', offline: { now: true } }, device());
  await rejects(p.cloud.signOut(), 'Your progress is not saved yet, so you are still signed in. Check your internet and try again');
  assert.ok(p.store[PROFILE].includes('900') && !p.log.some(([a]) => a === 'signOut')); n++;

  // Every account text in Settings has its Arabic.
  const page = html.slice(html.indexOf('data-setting-page="account"'), html.indexOf('data-setting-page="credits"'));
  for (const m of page.matchAll(/id="cloud(?:EmailLabel|Google|SignIn|Forgot|Leave|SignOut|Help)"[^>]*>([^<]+)</g)) { assert.match(arabic(m[1]), ARABIC, m[1]); n++; }
  for (const t of ['Sign in with another account', 'SIGNED IN · PROGRESS SAVED', 'RESET LINK SENT · CHECK YOUR EMAIL', 'Guest account · Sign in to keep your progress', 'Sign out anyway', 'Signing out…', 'Finish the match first', 'Password']) { assert.match(arabic(t), ARABIC, t); n++; }
  assert.equal(arabic('Linked · a@b.co · Saved ٠٣:٢٠ م'), 'مربوط · a@b.co · اتحفظ ٠٣:٢٠ م'); assert.match(arabic('Linked · a@b.co · Saved 03:20 PM').replace(/[\u2066-\u2069]/g, ''), /اتحفظ 03:20 PM/); n++;
  console.log('sign-in 3.30:', n, 'checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
