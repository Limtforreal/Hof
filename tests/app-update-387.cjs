// The Android app updates itself from src/app-files.list (HofUpdate.java, its own rules are in HofUpdateTest.java).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
(async () => {
  const { list, files } = await import('../app/scripts/files.mjs'), now = list();
  assert.ok(read('src/app-files.list') === now, 'src/app-files.list is old: run node app/scripts/files.mjs');
  const [head, ...lines] = now.split('\n'), paths = lines.map((l) => l.split(' ').slice(2).join(' '));
  assert.equal(head, `hof ${read('sw.js').match(/aegis-shell-v(\d+)/)[1]} ${read('app/android/app/src/main/java/app/playhof/hof/HofUpdate.java').match(/int NATIVE = (\d+)/)[1]}`, 'an app built now can take its own version');
  // The site must have every listed file, or no app could finish the update.
  assert.ok(!paths.some((p) => /\.(md|txt)$/.test(p) || /^(tools|tests|docs|app)\//.test(p)), 'files .vercelignore keeps off the site');
  for (const p of ['index.html', 'src/aegis-2.4.6.js', 'src/hof-update-1.0.js', 'vendor/babylon.js']) assert.ok(paths.includes(p), p);
  assert.ok(files().some((p) => /OFL_.*\.txt$/.test(p)), 'the licences stay inside the app');

  // The page's side, with a pretend app.
  const run = async (answer, { room = false } = {}) => {
    const timers = [], calls = [], cards = [], w = { hofGame: { ready: true }, hofNet: { session: { client: room ? {} : null } }, hofFriends: { card: (c) => (cards.push(c), true) }, Capacitor: { Plugins: { HofUpdate: { check: async () => { calls.push('check'); if (answer instanceof Error) throw answer; return answer; }, ok: async () => { calls.push('ok'); }, apply: async () => { calls.push('apply'); } } } } };
    const ctx = { window: w, document: { hidden: false }, console: { warn() {} }, location: { reload: () => calls.push('reload') }, setInterval: (f) => timers.push(f), clearInterval: (i) => { timers[i - 1] = null; }, setTimeout: (f) => timers.push(f) };
    vm.runInNewContext(read('src/hof-update-1.0.js'), ctx);
    for (let i = 0; i < 6; i++) { for (const f of [...timers]) f?.(); await new Promise((r) => setImmediate(r)); }
    return { calls, cards, w };
  };
  let r = await run({ state: 'ready', bytes: 1153434 });
  assert.deepEqual(r.calls.slice(0, 2), ['ok', 'check'], 'first it says the game runs'); assert.equal(r.calls.filter((c) => c === 'check').length, 1, 'not every minute');
  assert.equal(r.cards.length, 1); assert.equal(r.cards[0].small, '1.1 MB'); await r.cards[0].then(); assert.deepEqual(r.calls.slice(-2), ['apply', 'reload']);
  assert.equal((await run({ state: 'ready', bytes: 1 }, { room: true })).cards.length, 0, 'not in a room');
  for (const s of [{ state: 'current' }, { state: 'wifi' }, new Error('offline')]) assert.equal((await run(s)).cards.length, 0);
  assert.equal((await run({ state: 'app' })).cards.length, 1);
  vm.runInNewContext(read('src/hof-update-1.0.js'), { window: {} });   // a browser

  const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
  dict.window = dict; vm.runInNewContext(read('src/hof-i18n-1.0.js'), dict);
  for (const t of ['Update ready', 'A new version of the game', 'Update now', 'New app', 'Install the new app to get this update', 'OK', 'Not now']) assert.match(dict.hofI18n.translate(t) || '', /[\u0621-\u064A]/, t);
  console.log('app update 387 ok:', paths.length, 'files listed');
})().catch((e) => { console.error(e); process.exit(1); });
