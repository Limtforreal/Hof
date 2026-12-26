// The second gun is drawn once behind the match cover, in the hands: its first swap in the match waits for nothing.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const src = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const fn = src.slice(src.indexOf('async function warmParked342('), src.indexOf('function dropParked342('));
assert.match(src, /warmParked342\(\(\)=>COVER360\.on\)/, 'part of the match cover');
assert.match(src, /coverLeft360\(\)\]\);\s*if\(COVER360\.on&&second376\)swapKits342\(\);/, 'a cover that runs out of time still starts with the first gun');
(async () => {
  const run = async ({ readyAfter = 3, leaveAfter = Infinity }) => {
    let asks = 0; const log = [], mesh = (n) => ({ material: {}, isEnabled: () => true, isDisposed: () => false, getTotalVertices: () => 3, isReady: () => ++asks >= readyAfter, n });
    const c = { parked342: { n: 'second' }, second376: false, hands: 'first', setTimeout, warmShaders350: (L, done, k) => { log.push(`drawn ${c.hands} ${L.length} ${k}`); done(); } };
    c.gunFitRoot = { getChildMeshes: () => [mesh('gun')] };
    c.swapKits342 = () => { c.second376 = !c.second376; c.hands = c.second376 ? 'second' : 'first'; };
    vm.createContext(c); vm.runInContext(fn, c); await c.warmParked342(() => asks < leaveAfter); return { c, log, asks };
  };
  let r = await run({}); assert.deepEqual(r.log, ['drawn second 1 2']); assert.equal(r.c.hands, 'first'); assert.ok(r.asks >= 3, 'waits for its shaders');
  r = await run({ readyAfter: 99, leaveAfter: 2 }); assert.deepEqual(r.log, [], 'stops when the cover is gone'); assert.equal(r.c.hands, 'first', 'the match goes on with the first gun');
  console.log('second gun 388 ok');
})().catch((e) => { console.error(e); process.exit(1); });
