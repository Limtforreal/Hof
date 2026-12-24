// Redeem codes: only hashes ship, each works once per account (also after two devices merge), a wrong code gives nothing.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), root = path.join(__dirname, '..');
const R = require('../src/hof-redeem-1.0.js'), W = require('../src/hof-wallet-1.0.js'), P = require('../src/hof-progress-1.0.js');
const store = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
(async () => {
  for (const f of ['src/hof-redeem-1.0.js', 'src/hof-gate-1.0.js', 'index.html', 'README.md']) assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /HOF(?:-(?!X{4})[A-Z0-9]{4}){4}/, 'no plain code in ' + f);
  for (const [k, g] of Object.entries(R.CODES)) assert(/^[0-9a-f]{64}$/.test(k) && (g.all === true || Number.isSafeInteger(g.coins) && g.coins > 0));

  R.CODES[await R.hash('HOF-TEST-AAAA-AAAA-AAAA')] = { coins: 20000 }; R.CODES[await R.hash('HOF-TEST-BBBB-BBBB-BBBB')] = { all: true };
  const s = store(), p = P.create(s), w = W.create(s, { owner: () => p.owner() });
  for (const bad of ['', 'HOF', 'constructor', 'HOF-TEST-AAAA-AAAA-AAAB', null]) assert.deepEqual(await R.redeem(bad, w, p), { ok: false, reason: 'unknown' });
  assert.equal(w.balance(), 0);
  assert.deepEqual(await R.redeem(' hof test aaaa-aaaa aaaa ', w, p), { ok: true, coins: 20000 }, 'case, spaces and dashes do not matter');
  assert.equal(w.balance(), 20000); assert(!p.owner(), 'the coin code opens nothing else');
  assert.equal((await R.redeem('TEST-AAAA-AAAA-AAAA', w, p)).reason, 'used'); assert.equal(w.balance(), 20000);

  // A second device of the same account: the merge keeps the mark and does not pay twice.
  const s2 = store(); s2.setItem(W.KEY, JSON.stringify(W.merge({}, JSON.parse(s.getItem(W.KEY))))); const w2 = W.create(s2, {});
  assert.equal((await R.redeem('HOF-TEST-AAAA-AAAA-AAAA', w2, p)).reason, 'used'); assert.equal(w2.balance(), 20000);

  assert.deepEqual(await R.redeem('HOF-TEST-BBBB-BBBB-BBBB', w, p), { ok: true, all: true });
  assert(p.owner() && w.owns('a5_astral') && w.owns('mp40') && w.owns('astral') && w.cost('astral') === 0 && w.balance() === 20000);
  assert.equal((await R.redeem('HOF-TEST-BBBB-BBBB-BBBB', w, p)).reason, 'used');
  console.log('redeem 364 ok');
})();
