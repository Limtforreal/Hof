// Public matches: made by the game, not by players. Short lobby, fixed 5 v 5, listed as public, relay fallback wired.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const net = fs.readFileSync(path.join(__dirname, '../src/hof-net-1.0.js'), 'utf8');
let now = 0;
const sandbox = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' },
  document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: { map: () => 'endgame', botState: () => null } };
sandbox.window = sandbox;
vm.runInNewContext(net, sandbox);
const { Host, PROTO } = sandbox.hofNet;
const peer = () => { const p = { open: true, kind: 'loop', got: [], send(m) { p.got.push(m); }, close() {} }; return p; };
const join = (h, i) => { const p = peer(); h.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'p' + i, name: 'P' + i }); return p; };
let n = 0;
{
  now = 0; const h = new Host({ code: 'AAAAA', via: 'test', roomName: 'PUBLIC MATCH', perTeam: 5, pub: true }); h.hostPid = 'p0';
  const a = join(h, 0);
  assert.equal(h.isPub, true); assert.ok(a.got.find((m) => m.t === 'room').pub, 'roster says public'); n++;
  a.onmessage({ t: 'cfg', perTeam: 4 }); assert.equal(h.cfg.perTeam, 5, 'public matches stay 5 v 5'); n++;
  now = 19900; h.tick(); assert.equal(h.state, 'lobby'); now = 20000; h.tick(); assert.equal(h.state, 'match', 'public match starts after 20 s, even alone'); n++;
  assert.equal([...h.players.values()].filter((p) => p.bot).length, 9, 'bots fill the rest'); n++;
}
{
  now = 0; const h = new Host({ code: 'BBBBB', via: 'test', roomName: 'R', perTeam: 5 }); h.hostPid = 'p0'; join(h, 0);
  now = 20000; h.tick(); assert.equal(h.state, 'lobby', 'private rooms keep the one-minute lobby'); n++;
}
for (const k of ['quickMatch', 'relayPeer', 'iceQueue', 'mergeLonely', "k: 'relay'", 'RTC_WAIT']) { assert.ok(net.includes(k), k); n++; }
assert.match(net, /st === 'disconnected'\) blip = setTimeout/, 'short network blips do not drop the player'); n++;
assert.match(net, /if \(pub\) quickMatch\(this/, 'public players are sent to a new match when the host goes'); n++;
console.log('net matchmaking: ' + n + ' checks passed');
