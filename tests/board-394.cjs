// Weekly top: the week, what a device may send, the rules that take the same limits, Arabic.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const B = require('../src/hof-board-1.0.js'), src = read('src/hof-board-1.0.js'), rules = read('docs/cloud-save/firestore.rules');
const sat = Date.UTC(2026, 11, 26), w = B.weekOf(sat);
assert.equal(new Date(sat).getUTCDay(), 6); assert.equal(B.weekOf(sat - 1), w - 1); assert.equal(B.weekOf(sat + 7 * 864e5 - 1), w); assert.equal(B.endOf(w), sat + 7 * 864e5);
assert.deepEqual(B.fit({ m: 2, k: 999, w: 5 }), { m: 2, k: 300, w: 2 }); assert.deepEqual(B.fit({ m: -1, k: 'x', w: NaN }), { m: 0, k: 0, w: 0 }); assert.equal(B.fit({ m: 1e9 }).m, 60);
for (const junk of [null, 5, 'x', [], { i: 'a', m: 3 }]) assert.deepEqual(B.queue(junk, sat), { i: w, m: 0, k: 0, w: 0 });
const q = { i: w, m: 2, k: 30, w: 1 };
assert.deepEqual(B.queue(q, sat), q); assert.deepEqual(B.queue(q, sat + 7 * 864e5 + 1), q, 'the last matches of a week go in for one more day'); assert.equal(B.queue(q, sat + 8 * 864e5).m, 0); assert.equal(B.queue({ i: w + 3, m: 5 }, sat).m, 0, 'a clock that was wrong');
assert.deepEqual(B.read({ name: 'x/p/AB', fields: { n: { stringValue: 'N' }, k: { integerValue: '7' } } }), { code: 'AB', n: 'N', k: 7, w: 0, m: 0, t: 0 }); assert.equal(B.levelOf(200000), 201);
assert(rules.includes(`(d.m - m) * ${B.MAX.k}`) && rules.includes(`d.m - m <= ${B.MAX.m}`) && rules.includes('w * 604800000 + 172800000'), 'the rules and the game agree');
assert.match(read('src/aegis-2.4.6.js'), /function finishLobbyRecord\(\)\{.*hofBoard\?\.match\(kills,blue>red\)/); assert.match(read('src/hof-ui-2.5.0.css'), /\[data-v="board"\]\) \{ pointer-events: auto; \}/);
assert.equal(B.nameOf('LIMT', ''), 'LIMT', 'the account has a name, the online window has none'); assert.equal(B.nameOf('DAGGER-9', 'Zizo'), 'Zizo'); assert.equal(B.nameOf(undefined, undefined), '');
assert.equal(B.levelOf(B.xpOf(36950, true)), 100); assert.equal(B.levelOf(B.xpOf(36950, false)), 37); assert.equal(B.levelOf(B.xpOf(150000, true)), 151);
const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {}, documentElement: {} } };
dict.window = dict; vm.runInNewContext(read('src/hof-i18n-1.0.js'), dict);
const texts = [...new Set([...src.matchAll(/['>`]((?:Weekly|This|Last|Your|You|Sign|Finish|Nobody|Level|Kills|Wins|Matches|The weekly)[^'<`]*)['<]/g)].map((m) => m[1])), 'New week in 6 days', 'All time: 1,361 kills, 9 wins', 'New week in 9 hours', 'Map and mode', 'Mode',
  ...[...read('src/hof-ui-2.5.0.js').match(/const MODES = \[([\s\S]*?)\n  \];/)[1].matchAll(/'([A-Z][^']+)'/g)].map((m) => m[1])];
assert(texts.length >= 20, 'texts ' + texts.length); for (const t of texts) assert.match(dict.hofI18n.translate(t) || '', /[\u0621-\u064A]/, 'Arabic for: ' + t);
console.log('PASS weekly top', texts.length, 'texts');
