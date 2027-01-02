// The Android app updates itself from src/app-files.list (HofUpdate.java, its own rules are in HofUpdateTest.java).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
(async () => {
  const { list, files, ALL } = await import('../app/scripts/files.mjs'), now = list();
  assert.ok(read('src/app-files.list') === now, 'src/app-files.list is old: run node app/scripts/files.mjs');
  assert.equal(read(ALL), `${now}\n${'0'.repeat(32)} -1000000000000 src/end-of-list`, 'the list that brings every file whatever its size');
  const [head, ...lines] = now.split('\n'), paths = lines.map((l) => l.split(' ').slice(2).join(' '));
  assert.equal(head, `hof ${read('sw.js').match(/aegis-shell-v(\d+)/)[1]} ${read('app/android/app/src/main/java/app/playhof/hof/HofUpdate.java').match(/int NATIVE = (\d+)/)[1]}`, 'an app built now can take its own version');
  // The site must have every listed file, or no app could finish the update.
  assert.ok(!paths.some((p) => /\.(md|txt)$/.test(p) || /^(tools|tests|docs|app)\//.test(p)), 'files .vercelignore keeps off the site');
  for (const p of ['index.html', 'src/aegis-2.4.6.js', 'src/hof-update-1.0.js', 'vendor/babylon.js']) assert.ok(paths.includes(p), p);
  assert.ok(files().some((p) => /OFL_.*\.txt$/.test(p)), 'the licences stay inside the app');

  // The page's side: behind the loading screen, never asked. app: the answer of the Android app, null in a browser; site: the version out there.
  assert.ok(read('index.html').includes(`src="src/aegis-2.4.6.js?v=${head.split(' ')[1]}"`), 'the page knows its version by this number');
  const run = async ({ app = null, site = 400, own = 400, slow = false, kept = {} } = {}) => {
    const calls = [], said = [], cards = []; let give = () => {}, gone = false;
    const answer = () => (calls.push('check'), Array.isArray(app) ? (app[0] instanceof Error ? Promise.reject(app.shift()) : Promise.resolve(app.shift())) : slow ? new Promise((ok) => { give = ok; }) : app instanceof Error ? Promise.reject(app) : Promise.resolve(app));
    const document = { readyState: 'complete', hidden: false, on: {}, addEventListener(n, f) { this.on[n] = f; }, querySelector: () => ({ src: 'src/aegis-2.4.6.js?v=' + own }), body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } } };
    const clock = { now: 1e6 }, window = { hofGame: { ready: true }, hofNet: { session: { client: null } }, hofFriends: { card: (c) => (cards.push(c), true) }, ...(app && { Capacitor: { Plugins: { HofUpdate: { check: answer, ok: async () => { calls.push('ok'); }, apply: async () => { calls.push('apply'); } } } } }) };
    vm.runInNewContext(read('src/hof-update-1.0.js'), { window, document, console: { warn() {} }, Date: { now: () => clock.now }, TextDecoder, Promise, Number, String, sessionStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } },
      location: { reload() { gone = true; calls.push('reload'); } }, setTimeout: (f, ms) => setTimeout(f, ms / 100), setInterval: (f, ms) => setInterval(f, ms / 100).unref(), clearInterval,
      fetch: async () => { if (!site) throw Error('offline'); let n = 0; return { ok: true, body: { getReader: () => ({ read: async () => ({ value: Buffer.from(`hof ${site} 1\nabc`), done: !!n++ }), cancel: async () => {} }) } }; } });
    const opened = window.hofUpdate.hold((t) => said.push(t)).then(() => calls.push('open'));
    return { calls, said, cards, document, clock, give, opened, kept, gone: () => gone, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)), again(v) { site = v; } };
  };
  let r = await run({ app: { state: 'ready', bytes: 9 }, site: 401 }); await r.wait(20); assert.deepEqual(r.calls, ['check', 'apply', 'reload'], 'downloaded: starts at once, the old game never opens'); assert.equal(r.cards.length, 0);
  r = await run({ app: { state: 'ready' }, site: 401, slow: true }); await r.wait(20); assert.equal(r.said.length, 1, 'the loading screen says what it waits for'); assert.ok(!r.calls.includes('open')); r.give({ state: 'ready' }); await r.wait(20); assert.ok(r.calls.includes('reload') && !r.calls.includes('open'));
  // The site's two lists in turn: the first brings the files and ends in an error, the second starts them.
  for (const app of [[Error('HTTP 404 /src/end-of-list'), { state: 'ready' }], [{ state: 'wifi' }, Error('HTTP 404 /src/end-of-list'), { state: 'ready' }], [...Array(6).fill(0).map(() => Error('timeout')), Error('HTTP 404 /src/end-of-list'), { state: 'ready' }]]) { r = await run({ app, site: 401 }); await r.wait(150); assert.deepEqual(r.calls.filter((c) => c !== 'check').slice(0, 2), ['apply', 'reload'], 'goes on after files that did not arrive, before the old game opens'); }
  r = await run({ app: { state: 'ready' }, site: 401, slow: true }); await r.wait(20); r.give({ state: 'ready' }); await r.wait(20); const kept = r.kept; r = await run({ app: { state: 'ready' }, site: 401, kept }); await r.opened; assert.ok(!r.calls.includes('reload'), 'one that does not take is not tried for ever');
  for (const o of [{ app: { state: 'current' } }, { app: { state: 'wifi' }, site: 401 }, { app: Error('offline'), site: 0 }, {}, { site: 0 }, { site: 399 }]) { r = await run(o); await r.opened; assert.ok(!r.calls.includes('reload') && !r.cards.length, JSON.stringify(o)); }
  r = await run({ app: { state: 'app' } }); await r.opened; await r.wait(150); assert.equal(r.cards.length, 1, 'a new APK is the only thing a player is told about'); assert.ok(r.calls.includes('ok'));
  // A browser: an old page from a slow line, and one that lay in the background while a new version came out.
  r = await run({ site: 401 }); await r.wait(20); assert.deepEqual(r.calls, ['reload']);
  for (const [away, want] of [[5000, false], [90000, true]]) { r = await run(); await r.opened; r.again(402); r.document.hidden = true; r.document.on.visibilitychange(); r.clock.now += away; r.document.hidden = false; r.document.on.visibilitychange(); await r.wait(20); assert.equal(r.gone(), want, 'away for ' + away); }
  assert.match(read('src/hof-gate-1.0.js'), /await window\.hofUpdate\?\.hold\(/); assert.ok(read('index.html').indexOf('hof-update-1.0.js') < read('index.html').indexOf('hof-gate-1.0.js'));
  assert.ok(JSON.parse(read('vercel.json')).headers.some((h) => h.source === '/src/app-files.list' && h.headers.some((x) => x.key === 'Access-Control-Allow-Origin')), 'the app may read the list');

  const site = JSON.parse(read('vercel.json')), rule = site.redirects.find((x) => x.source === '/src/app-files.list'), end = site.rewrites.find((x) => x.source === '/src/end-of-list'), sent = {}; assert.equal(rule.destination, '/' + ALL);
  const res = { setHeader: (k, v) => { sent[k] = v; }, end() {} }; require('..' + end.destination + '.js')({}, res); assert.equal(res.statusCode, 404); assert.match(sent['Set-Cookie'], new RegExp(`^${rule.missing[0].key}=1; Path=/src/;`), 'the real list comes only after the last file');
  assert.ok(!site.headers.some((h) => h.headers.some((x) => x.key === 'Set-Cookie')), 'nothing else may end the first list');
  assert.ok(new RegExp(`^(?:${rule.has[0].value})$`).test('Dalvik/2.1.0 (Linux; U; Android 13; X)'), 'only apps, not browsers');

  const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
  dict.window = dict; vm.runInNewContext(read('src/hof-i18n-1.0.js'), dict);
  for (const t of ['New app', 'Install the new app to get this update', 'OK', 'Not now']) assert.match(dict.hofI18n.translate(t) || '', /[\u0621-\u064A]/, t);
  console.log('app update 387 ok:', paths.length, 'files listed');
})().catch((e) => { console.error(e); process.exit(1); });
