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

  // Camos, coins and a level: the wheels, their guns and their prices stay as they are.
  R.CODES[await R.hash('HOF-TEST-DDDD-DDDD-DDDD')] = { coins: 100000, camos: true, level: 70 };
  { const s3 = store(), p3 = P.create(s3), w3 = W.create(s3, { owner: () => p3.owner() }), was = w3.cost('astral'), top = { id: 'x', tier: 'exclusive', rank: 18 }; assert(!P.status(p3.stats('ak47'), top).ok);
    assert.deepEqual(await R.redeem('HOF-TEST-DDDD-DDDD-DDDD', w3, p3), { ok: true, coins: 100000, camos: true, level: 70 });
    assert(P.status(p3.stats('ak47'), top).ok && !p3.owner() && !w3.owns('a5_astral') && !w3.owns('astral') && !w3.kit('stg_solstice', 'optic') && was > 0 && w3.cost('astral') === was && w3.balance() === 100000);
    assert.equal((await R.redeem('HOF-TEST-DDDD-DDDD-DDDD', w3, p3)).reason, 'used'); assert.equal(w3.balance(), 100000);
    assert(P.merge(JSON.parse(s3.getItem(P.KEY)), { v: 1, w: {} }).c === true, 'another device keeps the camos');
    assert.match(fs.readFileSync(path.join(root, 'src/hof-cloud-1.0.js'), 'utf8'), /for \(const f of \['o', 'c'\]\) if \(a\[f\] === true \|\| b\[f\] === true\) open\[f\] = true/, 'and so does the cloud save');
    assert(fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8').includes("'hof:owner',e=>{try{const xp=((e.detail?.level||1)-1)*1000;if(xp>playerProfile241.totalXP)"), 'a level is never taken down'); }

  // One player in the whole game: the server says who was first, and nothing is given when it cannot be asked.
  assert(R.CODES['cdb52a48e5d1185ecd2fa2b52068f07f870c844a82778caa90de23be73202e53'].once && fs.readFileSync(path.join(root, 'docs/cloud-save/firestore.rules'), 'utf8').includes('cdb52a48e5d1185ecd2fa2b52068f07f870c844a82778caa90de23be73202e53'));
  R.CODES[await R.hash('HOF-TEST-CCCC-CCCC-CCCC')] = { coins: 20000, once: true };
  const taken = new Map(), claimAs = (me) => async (id) => { if (!taken.has(id)) taken.set(id, me); return taken.get(id) === me; }, code = 'HOF-TEST-CCCC-CCCC-CCCC', a = W.create(store(), {}), b = W.create(store(), {}), q = P.create(store());
  assert.deepEqual(await R.redeem(code, a, q, async () => { throw new Error('offline'); }), { ok: false, reason: 'net' }); assert.equal(a.balance(), 0);
  assert.deepEqual(await R.redeem(code, a, q, claimAs('a')), { ok: true, coins: 20000 }); assert.equal((await R.redeem(code, a, q, claimAs('a'))).reason, 'used');
  assert.equal((await R.redeem(code, b, q, claimAs('b'))).reason, 'taken'); assert(a.balance() === 20000 && b.balance() === 0);
  console.log('redeem 364 ok');
})();
