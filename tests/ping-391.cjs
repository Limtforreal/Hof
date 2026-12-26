// Online nobody is shown as the host: the one who runs the match sees a real ping. HOST stays for Wi-Fi rooms.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), net = read('src/hof-net-1.0.js'), hud = read('src/hof-hudedit-1.0.js');
const text = hud.slice(hud.indexOf('  function pingText()'), hud.indexOf('  function tickBar()'));
const bar = (session) => vm.runInNewContext(`${text};pingText()`, { window: { hofNet: { session } }, document: { body: { classList: { contains: () => true } } } })?.text;
assert.equal(bar({ via: 'wifi', host: {}, client: { rtt: 0 } }), 'HOST'); assert.equal(bar({ via: 'online', host: {}, client: { rtt: 47.6 } }), '48');
assert.equal(bar({ via: 'online', host: {}, client: { rtt: NaN } }), '--', 'nothing measured yet: no invented number'); assert.equal(bar({ via: 'online', client: { rtt: 31 } }), '31');
const fn = net.slice(net.indexOf('    async hostPing()'), net.indexOf('    broken(gone) {'));
(async () => {
  let now = 0, took = [300, 40, 90, 35], real = [{ pid: 'me', rtt: 0 }], asked = 0;
  const box = { session: { host: { real: () => real } }, performance: { now: () => now }, AbortSignal, fetch: async () => { asked++; now += took.shift(); } }; box.window = box;
  const c = vm.runInNewContext(`new (class{${fn}})`, box); Object.assign(c, { pid: 'me', ui: { ping() {} } });
  await c.hostPing(); assert.equal(c.rtt, 40, 'alone: the ping to the site, without opening the connection');
  await c.hostPing(); assert.equal(asked, 2, 'not more than once in six seconds');
  now += 6000; await c.hostPing(); assert.equal(c.rtt, 40, 'a slow frame does not show'); now += 6000; await c.hostPing(); assert.equal(c.rtt, 35);
  real = [{ pid: 'me', rtt: 0 }, { pid: 'a', rtt: 60 }, { pid: 'b', rtt: 100 }, { pid: 'old' }]; await c.hostPing(); assert.equal(c.rtt, 80, 'with players: the real lines to them'); assert.equal(asked, 4);
  assert.ok(!/THE HOST|The host left/.test(net + read('src/hof-i18n-1.0.js')), 'no message names a host');
  console.log('ok real ping for everyone online');
})();
