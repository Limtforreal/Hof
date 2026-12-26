// TURN credentials: the server keeps the key, answers only the game, and never breaks a match.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const root = path.resolve(__dirname, '..'), turn = require('../api/turn.js');
const ask = async (headers, method = 'GET') => { const r = { h: {}, setHeader(k, v) { r.h[k] = v; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; await turn({ headers, method }, r); return r; };
const APP = { origin: 'https://localhost' }, SITE = { 'sec-fetch-site': 'same-origin' };
(async () => {
  const real = global.fetch, err = console.error; let calls = [], answer; console.error = () => {};
  global.fetch = async (url, o) => { calls.push([url, o]); return answer(); };
  delete process.env.HOF_TURN_KEY_ID; delete process.env.HOF_TURN_KEY_TOKEN;
  assert.deepEqual((await ask(SITE)).body, { iceServers: [] }, 'no key: empty, not an error'); assert.equal(calls.length, 0);
  process.env.HOF_TURN_KEY_ID = 'kid'; process.env.HOF_TURN_KEY_TOKEN = 'secret\n';
  answer = () => ({ ok: true, json: async () => ({ iceServers: [{ urls: ['stun:s:3478', 'stun:s:53'] }, { urls: ['turn:t:3478?transport=udp', 'turn:t:53?transport=udp', 'turns:t:5349?transport=tcp', 'turns:t:443?transport=tcp'], username: 'u', credential: 'c' }] }) });
  const r = await ask(APP);
  assert.deepEqual(r.body.iceServers, [{ urls: ['turn:t:3478?transport=udp', 'turns:t:5349?transport=tcp', 'turns:t:443?transport=tcp'], username: 'u', credential: 'c' }], 'port 53 dropped, 5349 kept');
  assert.equal(r.h['Access-Control-Allow-Origin'], 'https://localhost', 'the Android app may read it'); assert.equal(r.h['Cache-Control'], 'no-store');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer secret'); assert.ok(!JSON.stringify(r).includes('secret'), 'the key never leaves the server');
  assert.equal((await ask({ origin: 'https://other.example', 'sec-fetch-site': 'cross-site' })).code, 403); assert.equal((await ask({})).code, 403); assert.equal((await ask(SITE, 'POST')).code, 405);
  assert.equal(calls.length, 1, 'refused requests cost nothing');
  answer = () => ({ ok: false, status: 401 }); assert.deepEqual((await ask(SITE)).body, { iceServers: [] });
  answer = () => { throw new Error('down'); }; assert.deepEqual((await ask(SITE)).body, { iceServers: [] });
  global.fetch = real; console.error = err;

  // The game: asks once an hour, one request at a time, and keeps STUN when the answer is empty or missing.
  const net = fs.readFileSync(path.join(root, 'src/hof-net-1.0.js'), 'utf8'), part = net.slice(net.indexOf('  const ICE ='), net.indexOf('  const $ = (s, r'));
  let now = 0, asked = [], reply = { ok: true, json: async () => ({ iceServers: [{ urls: ['turn:t'] }] }) };
  const box = { performance: { now: () => now }, AbortSignal, fetch: async (u) => { asked.push(u); if (!reply) throw new Error('offline'); return reply; } }; box.window = box;
  const { ice, askTurn } = vm.runInNewContext(`(()=>{${part};return {ice,askTurn};})()`, box), good = reply;
  reply = null; await askTurn(); assert.equal(ice().iceServers.length, 1, 'STUN stays when the server is out of reach');
  reply = good; await Promise.all([askTurn(), askTurn()]); assert.equal(asked.length, 2, 'one request for two askers'); assert.equal(ice().iceServers.length, 2);
  await askTurn(); assert.equal(asked.length, 2); now = 3600000; box.Capacitor = {}; await askTurn();
  assert.deepEqual(asked, ['/api/turn', '/api/turn', 'https://playhof.vercel.app/api/turn'], 'again after an hour; the app asks the site');
  assert.match(net, /Promise\.all\(\[signalChannel\(code\), askTurn\(\)\]\)/, 'the one who joins waits for it');
  console.log('ok TURN credentials');
})();
