// HOF NET 1.0: online rooms and Wi-Fi matches, host authority up to 5 v 5.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js'), net = read('src/hof-net-1.0.js'), game = read('src/aegis-2.4.6.js');
let n = 0;

// Wiring: loaded after the game, before i18n, cached offline with the same version as the game bundle.
const scripts = [...html.matchAll(/<script src="(src\/[^"?]+\.js)/g)].map((m) => m[1]);
assert.ok(scripts.indexOf('src/hof-net-1.0.js') > scripts.indexOf('src/aegis-2.4.6.js'), 'net after the game'); n++;
assert.ok(scripts.indexOf('src/hof-net-1.0.js') < scripts.indexOf('src/hof-i18n-1.0.js'), 'net before i18n'); n++;
const v = html.match(/aegis-2\.4\.6\.js\?v=(\d+)/)[1];
assert.ok(html.includes('src/hof-net-1.0.js?v=' + v) && sw.includes("'./src/hof-net-1.0.js?v=" + v + "'"), 'net cached with the build'); n++;

// Game bridge used by the net layer.
const api = game.slice(game.indexOf('window.hofGame={'), game.indexOf('window.hofGame={') + 6000);
for (const k of ['deploy:', 'leave:', 'addPlayer(', 'removePlayer(', 'localState(', 'state(', 'shot(', 'hurt(', 'kill(', 'respawned(', 'score(', 'end(']) { assert.ok(api.includes(k), 'hofGame.' + k); n++; }
assert.match(game, /if\(b\.net\)\{const c=netClaims233\.get\(b\)/, 'remote players take hit claims, not local damage'); n++;
assert.match(game, /net233\?\.hit\(nb\.net\.pid/, 'claims are sent to the host'); n++;

// Android Wi-Fi host: plugin registered, cleartext LAN allowed, multicast for discovery, server library kept.
const java = read('app/android/app/src/main/java/app/playhof/hof/HofLanPlugin.java');
assert.match(java, /@CapacitorPlugin\(name = "HofLan"\)/); n++;
for (const m of ['startHost', 'setInfo', 'send', 'kick', 'stopHost', 'startDiscovery', 'stopDiscovery']) { assert.match(java, new RegExp('@PluginMethod\\s+public void ' + m + '\\(')); n++; }
assert.match(read('app/android/app/src/main/java/app/playhof/hof/MainActivity.java'), /registerPlugin\(HofLanPlugin\.class\)/); n++;
const mf = read('app/android/app/src/main/AndroidManifest.xml');
assert.match(mf, /usesCleartextTraffic="true"/); n++;
for (const p of ['ACCESS_WIFI_STATE', 'CHANGE_WIFI_MULTICAST_STATE', 'ACCESS_NETWORK_STATE']) { assert.ok(mf.includes('android.permission.' + p), p); n++; }
assert.match(read('app/android/app/build.gradle'), /org\.nanohttpd:nanohttpd-websocket:2\.3\.1/); n++;
assert.equal(JSON.parse(read('app/capacitor.config.json')).android.allowMixedContent, true); n++;

// Host authority, in a sandbox with fake players.
let now = 0;
const sandbox = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0,
  localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' },
  document: { readyState: 'loading', addEventListener() {} }, URLSearchParams };
sandbox.window = sandbox;
vm.runInNewContext(net, sandbox);
const { Host, PROTO } = sandbox.hofNet;
const host = new Host({ code: 'ABCDE', via: 'test', roomName: 'T', perTeam: 5 });
const peer = () => { const p = { open: true, kind: 'fake', got: [], send(m) { p.got.push(m); }, close() {} }; return p; };
const join = (i) => { const p = peer(); host.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'p' + i, name: 'P' + i, weapon: 'ak47' }); return p; };
const peers = Array.from({ length: 10 }, (_, i) => join(i));
const teams = [...host.players.values()].map((p) => p.team);
assert.equal(host.players.size, 10); n++;
assert.equal(teams.filter((t) => t === 'A').length, 5, '5 v 5 balanced'); n++;
const extra = peer(); host.attach(extra); extra.onmessage({ t: 'hello', v: PROTO, pid: 'x', name: 'X' });
assert.equal(extra.got[0].why, 'full', '11th player refused'); n++;
const old = peer(); host.attach(old); old.onmessage({ t: 'hello', v: PROTO + 99, pid: 'y' });
assert.equal(old.got[0].why, 'version'); n++;
// Only the host player can change the room; 4 v 5 sizes only.
host.hostPid = 'p0';
peers[1].onmessage({ t: 'cfg', perTeam: 3 }); peers[0].onmessage({ t: 'cfg', perTeam: 3 });
assert.equal(host.cfg.perTeam, 5); n++;
peers[1].onmessage({ t: 'start' }); assert.equal(host.state, 'lobby', 'only the host starts'); n++;
peers[0].onmessage({ t: 'start' }); assert.equal(host.state, 'match'); n++;
assert.ok(peers.every((p) => p.got.some((m) => m.t === 'start')), 'everyone gets start'); n++;
const pl = [...host.players.values()], a = pl.find((p) => p.team === 'A'), b = pl.find((p) => p.team === 'B'), a2 = pl.filter((p) => p.team === 'A')[1];
for (const p of pl) p.peer.onmessage({ t: 'spawn' });
a.peer.onmessage({ t: 'st', s: { x: 0, z: 0 } }); b.peer.onmessage({ t: 'st', s: { x: 10, z: 0 } }); a2.peer.onmessage({ t: 'st', s: { x: 5, z: 0 } });
a.peer.onmessage({ t: 'hit', v: a2.pid, d: 50 }); assert.equal(a2.hp, 100, 'no friendly fire'); n++;
a.peer.onmessage({ t: 'hit', v: b.pid, d: 9999 }); assert.equal(b.hp, 0, 'damage capped at 180 still kills'); n++;
assert.equal(host.score.A, 1); assert.equal(b.d, 1); assert.equal(a.k, 1); n++;
a.peer.onmessage({ t: 'hit', v: b.pid, d: 40 }); assert.equal(host.score.A, 1, 'dead players take no hits'); n++;
b.peer.onmessage({ t: 'spawn' }); b.peer.onmessage({ t: 'st', s: { x: 500, z: 0 } });
a.peer.onmessage({ t: 'hit', v: b.pid, d: 40 }); assert.equal(b.hp, 100, 'out-of-range claim rejected'); n++;
b.peer.onmessage({ t: 'st', s: { x: 10, z: 0 } });
now += 1001; for (let i = 0; i < 40; i++) a.peer.onmessage({ t: 'hit', v: b.pid, d: 1 });
assert.equal(b.hp, 100 - 31, 'hit rate limited per second'); n++;
assert.ok(b.peer.got.some((m) => m.t === 'hurt'), 'victim told about damage'); n++;
// Leaving frees the slot for the next player.
peers[9].onclose(); assert.equal(host.players.size, 9); assert.ok(peers[0].got.some((m) => m.t === 'left')); n++;
// Match ends at the score limit.
host.score.A = 74; b.hp = 10; b.alive = true; now += 5000; a.peer.onmessage({ t: 'hit', v: b.pid, d: 40 });
assert.equal(host.state, 'ended'); assert.ok(peers[0].got.some((m) => m.t === 'end')); n++;

console.log('net 1.0:', n, 'checks passed');
