// Friends: codes, who sees what in a pair, data from another player's device, what can be done with a friend, the rules, Arabic.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), crypto = require('crypto');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), F = require('../src/hof-friends-1.0.js'), src = read('src/hof-friends-1.0.js');
(async () => {
  // The code is the start of the hash of the player's id: the rules make the same one, so nobody can publish another's.
  assert.equal(await F.codeOf('uid1'), crypto.createHash('sha256').update('uid1').digest('hex').toUpperCase().slice(0, 8));
  assert.equal(F.hex(' ab12-cd34 '), 'AB12CD34'); assert.equal(F.shown('AB12CD34'), 'AB12-CD34'); assert.equal(F.pairId('b', 'a'), F.pairId('a', 'b'));

  const s = (v) => ({ stringValue: v }), pair = (ok) => ({ fields: { m: { arrayValue: { values: [s('a'), s('b')] } }, from: s('a'), to: s('b'), ok: { booleanValue: ok }, n: { mapValue: { fields: { a: s('ANN'), b: s('BOB') } } }, k: s('K') } });
  assert.deepEqual(F.read(pair(false), 'b'), { id: 'a_b', uid: 'a', ok: false, asked: true, name: 'ANN', mine: 'BOB', k: 'K' });
  assert.equal(F.read(pair(false), 'a').asked, false, 'the one who asked cannot accept'); assert.equal(F.read(pair(true), 'b').asked, false);

  // Another device can send anything.
  assert.equal(F.seen([]), null); assert.equal(F.seen(undefined), null);
  assert.deepEqual(F.seen([{ n: '\u202eX'.repeat(40), l: 1e9, s: 'zz', r: '<img>', full: 1 }]), { n: 'X'.repeat(16), l: 9999, s: 'menu', r: null, full: true, pub: false });
  assert.equal(F.seen([{ s: 'menu' }, { s: 'match' }]).s, 'match', 'open on two devices');

  const f = (on, ok = true) => ({ ok, on });
  assert.equal(F.offer(f(null), null), ''); assert.equal(F.offer(f({ s: 'menu' }, false), null), '');
  assert.equal(F.offer(f({ s: 'menu', r: null }), null), 'invite'); assert.equal(F.offer(f({ s: 'room', r: 'AB2CD' }), null), 'join'); assert.equal(F.offer(f({ s: 'match', r: 'AB2CD' }), null), 'join');
  assert.equal(F.offer(f({ s: 'match', r: null }), null), '', 'no invitation into a running match'); assert.equal(F.offer(f({ s: 'match', r: 'AB2CD', full: true }), null), ''); assert.equal(F.offer(f({ s: 'room', r: 'AB2CD' }), 'AB2CD'), 'here');

  // Rules: only the two of a pair read or end it, only the one who was asked accepts.
  const rules = read('docs/cloud-save/firestore.rules'), own = rules.slice(rules.indexOf('match /friends/{pair}'));
  for (const what of ['get', 'list', 'delete', 'update']) assert.match(own.match(new RegExp(`allow ${what}: ([^;]+);`))[1], /player\(\) && .*request\.auth\.uid in resource\.data\.m/, what);
  assert.match(own, /resource\.data\.to == request\.auth\.uid/); assert.match(rules, /hashing\.sha256\(request\.auth\.uid\)\.toHexString\(\)\.upper\(\)\[0:8\]/);

  // Every sentence is there in Arabic.
  const dict = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
  dict.window = dict; vm.runInNewContext(read('src/hof-i18n-1.0.js'), dict);
  const texts = new Set([...src.matchAll(/say\((?:old\.ok \? )?'([^']+)'/g), ...src.matchAll(/'((?:Online|In a|Wants|wants|invites|Request|Offline|You |No |Friends are|Invite|Accept|Join)[^'<]*)'/g), ...src.matchAll(/>([A-Z][A-Za-z ,.]+)</g)].map((m) => m[1]));
  assert.ok(texts.size >= 28, 'found the texts: ' + texts.size);
  for (const t of texts) assert.match(dict.hofI18n.translate(t) || '', /[\u0621-\u064A]/, 'Arabic for: ' + t);
  // #hs lets touches through to the 3D lobby: a page with a field to type in has to take them back, or a tap never reaches it.
  assert.match(read('src/hof-ui-2.5.0.css'), /#hs section:is\([^)]*\[data-v="friends"\][^{]*\{ pointer-events: auto; \}/, 'the friend code can be tapped');
  console.log('friends 386 ok:', texts.size, 'texts');
})();
