// Google sign-in for the Android app: only the right code opens the token, only the app that asked can read it, guessing stops after five tries.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), H = require('../src/hof-handoff-1.0.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
(async () => {
  const app = await H.start(), hash = new URL(app.url).hash, token = { idToken: 'x'.repeat(1500) };
  assert.equal(new URL(app.url).search, '', 'the key is after the #: it never reaches a server');
  const page = H.offer(hash, token); assert.equal(page.id, app.id); assert.match(page.code, /^[A-Z2-9]{6}$/);
  const typed = page.code.slice(0, 3).toLowerCase() + ' ' + page.code.slice(3), m = await page.answer(typed);
  assert.equal(m.t, 'yes'); assert.ok(!JSON.stringify(m).includes('xxxx'), 'the token is locked'); assert.deepEqual(await H.open(app.key, m), token);
  assert.equal((await page.answer(page.code)).t, 'yes', 'an answer that got lost is given again');
  await assert.rejects(H.open((await H.start()).key, m), 'another app cannot read it');
  const other = H.offer(hash, token), bad = other.code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA', got = [];
  for (let i = 0; i < 5; i++) got.push((await other.answer(i ? bad : undefined)).t); assert.deepEqual(got, ['no', 'no', 'no', 'no', 'over']);
  assert.equal((await other.answer(other.code)).t, 'over', 'after five wrong codes the right one is worth nothing');
  let t = 0; const late = H.offer(hash, token, () => t); t = H.LIFE + 1; assert.equal((await late.answer(late.code)).t, 'over', 'ten minutes');
  for (const h of ['', '#', '#a.b', hash + 'A', hash.replace('.', '')]) assert.equal(H.offer(h, token), null);
  const v = read('sw.js').match(/hof-cloud-1\.0\.js\?v=(\d+)/)[1], html = read('app-login.html');
  assert.ok(read('src/hof-cloud-1.0.js').includes('src/hof-handoff-1.0.js?v=') && html.includes('src/hof-handoff-1.0.js?v=') && html.includes("setPersistence('none')") && v);
  const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
  dict.window = dict; require('vm').runInNewContext(read('src/hof-i18n-1.0.js'), dict);
  for (const s of ['Sign in with Google', 'Choose your account in the browser, then come back and type the code it shows you.', 'Open Google again', 'Cancel', ...read('src/hof-handoff-1.0.js').match(/const TEXT = \{(.*)\};/)[1].match(/'[^']+'/g).map((x) => x.slice(1, -1))]) assert.match(dict.hofI18n.translate(s) || '', /[\u0621-\u064A]/, s);
  console.log('handoff 400 ok');
})().catch((e) => { console.error(e); process.exit(1); });
