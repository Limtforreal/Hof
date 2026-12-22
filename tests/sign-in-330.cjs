// 3.30 sign-in: one email step for new and returning players, plain error words, every first-launch text in both languages.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const gate = read('src/hof-gate-1.0.js'), cloudSrc = read('src/hof-cloud-1.0.js');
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
for (const v of ['start', 'email', 'code', 'password', 'name']) { assert.ok(gate.includes(`data-view="${v}"`), v); n++; }

// Cloud: a fake Supabase client records what the module asks for.
async function player({ existing, sendError }) {
  const log = [], store = {};
  class Storage { getItem(k) { return store[k] ?? null; } setItem(k, v) { store[k] = String(v); } removeItem(k) { delete store[k]; } }
  const fail = (message) => ({ data: {}, error: { message } });
  const auth = {
    getSession: async () => ({ data: { session: null } }),
    signInAnonymously: async () => ({ data: { session: { user: { id: 'guest', is_anonymous: true } } } }),
    onAuthStateChange() {},
    updateUser: async (a) => { log.push(['updateUser', a.email]); return sendError ? fail(sendError) : existing ? fail('A user with this email address has already been registered') : { data: {} }; },
    signInWithOtp: async (a) => { log.push(['otp', a.email, a.options.shouldCreateUser]); return { data: {} }; },
    verifyOtp: async (a) => { log.push(['verify', a.token, a.type]); return a.token === '482913' ? { data: { user: { id: existing ? 'old' : 'guest', email: a.email } } } : fail('Token has expired or is invalid'); },
    signInWithPassword: async () => fail('Invalid login credentials'),
  };
  const rows = { old: { v: 1, stamp: Date.now(), keys: { 'hof.map': 'harbor' } } };
  const w = { Storage, localStorage: new Storage(), navigator: { onLine: true }, console: { warn() {} }, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 5)), clearTimeout, URL, location: { reload() { log.push(['reload']); } }, addEventListener() {},
    document: { readyState: 'complete', getElementById: () => null, addEventListener() {}, visibilityState: 'visible' },
    HOF_CLOUD_CONFIG: { url: 'https://abc.supabase.co', anonKey: 'x'.repeat(30) },
    supabase: { createClient: () => ({ auth, from: () => ({ select: () => ({ eq: (_, id) => ({ maybeSingle: async () => ({ data: rows[id] ? { data: rows[id] } : null }) }) }), upsert: async () => ({}) }) }) } };
  w.window = w; vm.runInNewContext(cloudSrc, w);
  return { cloud: w.hofCloud, log };
}
const rejects = async (p, en) => { await assert.rejects(p, { message: en }); assert.match(arabic(en), ARABIC, 'Arabic for: ' + en); n++; };

(async () => {
  // New player: the email joins the guest, so progress stays; the code may come from an Arabic keyboard.
  let { cloud, log } = await player({});
  await cloud.sendCode(' New@X.com ');
  await rejects(cloud.verify('111111'), 'Wrong or expired code');
  assert.equal((await cloud.verify('٤٨٢ ٩١٣')).restored, false);
  assert.deepEqual(JSON.parse(JSON.stringify(log)), [['updateUser', 'new@x.com'], ['verify', '111111', 'email_change'], ['verify', '482913', 'email_change']]); n++;

  // Returning player, same step: the existing account gets the code and brings its save.
  ({ cloud, log } = await player({ existing: true }));
  await cloud.sendCode('old@x.com');
  assert.equal((await cloud.verify('482913')).restored, true); n++;
  assert.deepEqual(JSON.parse(JSON.stringify(log)).slice(0, 3), [['updateUser', 'old@x.com'], ['otp', 'old@x.com', false], ['verify', '482913', 'email']]); n++;
  await rejects(cloud.signIn('old@x.com', 'nope'), 'Wrong email or password');
  await rejects(cloud.signIn('old@x.com', ''), 'Enter your password');

  // Mail service missing or used up: say so, instead of "wait a minute".
  for (const sendError of ['email rate limit exceeded', 'Error sending email change email', 'Email address "a@b.co" cannot be used as it is not authorized']) {
    ({ cloud } = await player({ sendError }));
    await rejects(cloud.sendCode('a@b.co'), 'We could not send the code. Try again later');
  }
  ({ cloud } = await player({ sendError: 'For security purposes, you can only request this after 42 seconds.' }));
  await rejects(cloud.sendCode('a@b.co'), 'Too many tries. Wait a minute');
  await rejects(cloud.sendCode('nope'), 'Enter a valid email');
  await rejects(cloud.verify('12'), 'Enter the code from the email');
  await rejects(cloud.verify('123456'), 'Ask for a new code');
  console.log('sign-in 3.30:', n, 'checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
