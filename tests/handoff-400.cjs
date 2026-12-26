// Google sign-in for the Android app: only the right code opens the token, only in the app that asked, and without the browser page still running.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), H = require('../src/hof-handoff-1.0.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
(async () => {
  // A letterbox server: only its own throwaway account reads and writes it.
  const cfg = { firebase: { apiKey: 'k', projectId: 'p' } }, docs = {}; let users = 0; const gone = [];
  globalThis.fetch = async (url, { method, headers, body }) => {
    const ok = (o) => ({ ok: true, status: 200, json: async () => o }), b = body && JSON.parse(body);
    if (url.includes('accounts:signUp')) { users++; return ok({ localId: 'user00000' + users, idToken: 'a.b-c.' + users }); }
    if (url.includes('accounts:delete')) { gone.push(b.idToken); return ok({}); }
    const id = url.split('/saves/')[1]; if (headers.Authorization !== 'Bearer a.b-c.' + id.slice(9)) return { ok: false, status: 403 };
    if (method === 'GET') return docs[id] ? ok({ fields: docs[id] }) : { ok: false, status: 404 };
    assert.deepEqual(Object.keys(b.fields), ['data', 'at']); assert.ok(b.fields.data.stringValue.length < 65536); docs[id] = b.fields; return ok({});
  };
  const app = await H.start(cfg), u = new URL(app.url), token = { idToken: 'x'.repeat(1500) }, to = H.read(u.hash);
  assert.equal(u.search, '', 'the key is after the #: it never reaches a server'); assert.equal(await H.get(cfg, app), '', 'nothing before the sign-in');
  const code = await H.leave(cfg, to, token), letter = await H.get(cfg, app); assert.match(code, /^[A-Z2-9]{8}$/);
  assert.ok(!letter.includes('xxxx') && !letter.includes(code), 'the token is locked');
  // No page takes part from here on.
  assert.deepEqual(await H.open(app.key, letter, code.slice(0, 4).toLowerCase() + '-' + code.slice(4)), token);
  assert.equal(await H.open(app.key, letter, code === 'AAAAAAAA' ? 'BBBBBBBB' : 'AAAAAAAA'), null, 'wrong code');
  assert.equal(await H.open((await H.start(cfg)).key, letter, code), null, 'another app cannot read it, even with the code');
  const again = await H.leave(cfg, to, token), next = await H.get(cfg, app); assert.equal(await H.open(app.key, next, code), null, 'only the last code counts'); assert.deepEqual(await H.open(app.key, next, again), token);
  await H.burn(cfg, app); assert.equal(await H.get(cfg, app), ''); assert.deepEqual(gone, [app.token]);
  for (const h of ['', '#', '#a~b~c', u.hash.replace('~', '.'), u.hash + '~x']) assert.equal(H.read(h), null);
  const v = read('sw.js').match(/hof-cloud-1\.0\.js\?v=(\d+)/)[1], html = read('app-login.html');
  assert.ok(read('src/hof-cloud-1.0.js').includes('src/hof-handoff-1.0.js?v=') && html.includes('src/hof-handoff-1.0.js?v=') && html.includes("setPersistence('none')") && v);
  const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
  dict.window = dict; require('vm').runInNewContext(read('src/hof-i18n-1.0.js'), dict);
  for (const s of ['Sign in with Google', 'Choose your account in the browser, then come back and type the code it shows you.', 'Open Google again', 'Cancel', ...read('src/hof-handoff-1.0.js').match(/const TEXT = \{(.*)\};/)[1].match(/'[^']+'/g).map((x) => x.slice(1, -1))]) assert.match(dict.hofI18n.translate(s) || '', /[\u0621-\u064A]/, s);
  console.log('handoff 400 ok');
})().catch((e) => { console.error(e); process.exit(1); });
