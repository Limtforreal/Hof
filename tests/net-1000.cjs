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
for (const m of ['startHost', 'setInfo', 'send', 'kick', 'stopHost', 'startDiscovery', 'stopDiscovery', 'startBeacon', 'stopBeacon', 'useWifi']) { assert.match(java, new RegExp('@PluginMethod\\s+public void ' + m + '\\(')); n++; }
assert.match(read('app/android/app/src/main/java/app/playhof/hof/MainActivity.java'), /registerPlugin\(HofLanPlugin\.class\)/); n++;
// Above 36 Android 17 closes the local network until the player allows it, and the app does not ask.
assert.equal(read('app/android/variables.gradle').match(/targetSdkVersion = (\d+)/)[1], '36', 'local network open on Android 17'); n++;
assert.match(net, /wifiOnly\(at\.split\(':'\)\[0\]\)[\s\S]{0,200}\.finally\(\(\) => wifiOnly\(\)\)/, 'the way over Wi-Fi is always given back'); n++;
const mf = read('app/android/app/src/main/AndroidManifest.xml');
assert.match(mf, /usesCleartextTraffic="true"/); n++;
for (const p of ['ACCESS_WIFI_STATE', 'CHANGE_WIFI_MULTICAST_STATE', 'ACCESS_NETWORK_STATE', 'WAKE_LOCK']) { assert.ok(mf.includes('android.permission.' + p), p); n++; }
assert.match(read('app/android/app/build.gradle'), /org\.nanohttpd:nanohttpd-websocket:2\.3\.1/); n++;
assert.equal(JSON.parse(read('app/capacitor.config.json')).android.allowMixedContent, true); n++;

// Host authority, in a sandbox with fake players and a fake game on the host.
let now = 0;
const botCalls = [];
const fakeGame = { map: () => 'endgame', botState: (pid) => ({ x: 1, y: 0, z: 0, yaw: 0, alive: true }), botSpawn: (pid) => botCalls.push(['spawn', pid]), botHurt: (pid, hp) => botCalls.push(['hurt', pid, hp]) };
const timers = [];
const sandbox = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, setTimeout: (f, ms) => timers.push({ f, at: now + ms }),
  localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' },
  document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: fakeGame };
sandbox.window = sandbox;
vm.runInNewContext(net, sandbox);
const runTimers = () => { for (const t of timers.splice(0)) if (t.at <= now) t.f(); else timers.push(t); };
const { Host, PROTO } = sandbox.hofNet;
const peer = () => { const p = { open: true, kind: 'loop', got: [], send(m) { p.got.push(m); }, close() {} }; return p; };
const mk = () => new Host({ code: 'ABCDE', via: 'test', roomName: 'T', perTeam: 5, bots: true });
const joinTo = (host, i) => { const p = peer(); host.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'p' + i, name: 'P' + i, weapon: 'ak47' }); return p; };

// 1) The host of a room with bots starts it when ready; bots fill every empty place.
{
  now = 0; const host = mk(); host.hostPid = 'p0';
  const ps = [joinTo(host, 0), joinTo(host, 1)];
  assert.equal(ps[0].got.find((m) => m.t === 'room').startIn, null, 'no clock: the host decides'); n++;
  ps[1].onmessage({ t: 'go' }); now = 60000; host.tick(); assert.equal(host.state, 'lobby', 'only the host starts it'); n++;
  ps[0].onmessage({ t: 'go' }); host.tick(); assert.equal(host.state, 'match', 'started by the host'); n++;
  const all = [...host.players.values()];
  assert.equal(all.length, 10); assert.equal(all.filter((p) => p.bot).length, 8, 'bots fill to 5 v 5'); n++;
  assert.equal(all.filter((p) => p.team === 'A').length, 5); n++;
  assert.equal(ps[0].got.find((m) => m.t === 'start').players.length, 10, 'start lists the bots'); n++;
  assert.ok(all.filter((p) => p.bot).every((p) => p.alive), 'bots start alive'); n++;
  host.tick(); assert.ok(all.filter((p) => p.bot).every((p) => p.st), 'bot state read from the host game'); n++;
  // A bot kills a player and a player kills a bot; the bot comes back after 3 s.
  const human = all.find((p) => p.pid === 'p1'), foeBot = all.find((p) => p.bot && p.team !== human.team), myBot = all.find((p) => p.bot && p.team === human.team);
  human.peer.onmessage({ t: 'spawn' }); human.peer.onmessage({ t: 'st', s: { x: 0, z: 0 } });
  host.botHit(foeBot.pid, human.pid, 60); assert.deepEqual([human.hp, human.ar], [100, 40], 'the plates take the hit first'); assert.equal(human.peer.got.findLast((m) => m.t === 'hurt').ar, 40);
  host.hit(foeBot, { v: human.pid, d: 0.5, h: true }); assert.deepEqual([human.hp, human.ar], [99.5, 40], 'not one in the head'); human.hp = 100;
  host.botHit(foeBot.pid, human.pid, 100); assert.equal(human.ar, 0); assert.equal(foeBot.ar, 100, 'bots wear the same two'); assert.equal(human.hp, 40, 'bot damage goes through the host'); n++;
  host.botHit(myBot.pid, human.pid, 60); assert.equal(human.hp, 40, 'bots do not hurt teammates'); n++;
  human.peer.onmessage({ t: 'hit', v: foeBot.pid, d: 120 }); assert.deepEqual([foeBot.ar, foeBot.hp], [0, 80]); assert.ok(botCalls.some((c) => c[0] === 'hurt'));
  human.peer.onmessage({ t: 'hit', v: foeBot.pid, d: 120 });
  assert.equal(foeBot.alive, false); assert.ok(botCalls.some((c) => c[0] === 'hurt' && c[1] === foeBot.pid), 'host game told about bot damage'); n++;
  // Health comes back on the host after 4 s without damage, and the player is told.
  human.peer.got.length = 0; now += 1000; host.tick(); assert.equal(human.hp, 40, 'no regen right after a hit'); n++;
  now += 6100; for (let k = 0; k < 160; k++) { now += 50; host.tick(); }
  assert.equal(human.hp, 100, 'health regenerates out of combat'); n++;
  assert.ok(human.peer.got.some((m) => m.t === 'heal' && m.hp === 100), 'player told about healing'); n++;
  now += 3000; runTimers(); assert.equal(foeBot.alive, true); assert.ok(botCalls.some((c) => c[0] === 'spawn' && c[1] === foeBot.pid), 'bot respawns'); n++;
  host.botShot(foeBot.pid, { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }); assert.ok(human.peer.got.some((m) => m.t === 'shot' && m.pid === foeBot.pid), 'bot shots reach players'); n++;
  // A new player takes a bot's place; a player who leaves is replaced by a bot.
  const late = joinTo(host, 2);
  assert.equal(host.players.size, 10); assert.equal([...host.players.values()].filter((p) => p.bot).length, 7, 'joiner replaces a bot'); n++;
  assert.ok(late.got.some((m) => m.t === 'start'), 'joiner drops into the live match'); n++;
  ps[1].onclose(); assert.equal(host.players.size, 10); assert.equal([...host.players.values()].filter((p) => p.bot).length, 8, 'leaver replaced by a bot'); n++;
  host.finish(); now += 11000; runTimers();
  assert.equal(host.state, 'lobby'); assert.equal([...host.players.values()].filter((p) => p.bot).length, 0, 'bots leave after the match'); n++;
  now += 1000; host.tick(); assert.equal(host.state, 'lobby', 'the next match waits for the host'); n++;
}

// 2) A full room. 5 v 5 balance, refusals, hit checks.
now = 0;
const host = mk(); host.hostPid = 'p0';
const peers = Array.from({ length: 10 }, (_, i) => joinTo(host, i));
assert.equal(host.players.size, 10); n++;
assert.equal([...host.players.values()].filter((p) => p.team === 'A').length, 5, '5 v 5 balanced'); n++;
const extra = peer(); host.attach(extra); extra.onmessage({ t: 'hello', v: PROTO, pid: 'x', name: 'X' });
assert.equal(extra.got[0].why, 'full', '11th player refused'); n++;
const old = peer(); host.attach(old); old.onmessage({ t: 'hello', v: PROTO + 99, pid: 'y' });
assert.equal(old.got[0].why, 'version'); n++;
peers[1].onmessage({ t: 'cfg', perTeam: 4 }); peers[0].onmessage({ t: 'cfg', perTeam: 4 });
assert.equal(host.cfg.perTeam, 5, 'cannot shrink below the players in the room'); n++;
now = 1000; peers[0].onmessage({ t: 'go' }); host.tick(); assert.equal(host.state, 'match', 'full room starts'); n++;
assert.equal([...host.players.values()].filter((p) => p.bot).length, 0, 'no bots in a full room'); n++;
assert.ok(peers.every((p) => p.got.some((m) => m.t === 'start')), 'everyone gets start'); n++;
const pl = [...host.players.values()], a = pl.find((p) => p.team === 'A'), b = pl.find((p) => p.team === 'B'), a2 = pl.filter((p) => p.team === 'A')[1];
for (const p of pl) p.peer.onmessage({ t: 'spawn' });
a.peer.onmessage({ t: 'st', s: { x: 0, z: 0 } }); b.peer.onmessage({ t: 'st', s: { x: 10, z: 0 } }); a2.peer.onmessage({ t: 'st', s: { x: 5, z: 0 } });
a.peer.onmessage({ t: 'hit', v: a2.pid, d: 50 }); assert.equal(a2.hp, 100, 'no friendly fire'); n++;
a.peer.onmessage({ t: 'hit', v: b.pid, d: 180 }); assert.deepEqual([b.ar, b.hp], [0, 20], 'plates first'); n++;
a.peer.onmessage({ t: 'hit', v: b.pid, d: 20 }); assert.equal(b.hp, 0, 'then it kills'); n++;
assert.equal(host.score.A, 1); assert.equal(b.d, 1); assert.equal(a.k, 1); n++;
a.peer.onmessage({ t: 'hit', v: b.pid, d: 40 }); assert.equal(host.score.A, 1, 'dead players take no hits'); n++;
b.peer.onmessage({ t: 'spawn' }); b.peer.onmessage({ t: 'st', s: { x: 500, z: 0 } });
a.peer.onmessage({ t: 'hit', v: b.pid, d: 40 }); assert.equal(b.hp, 100, 'out-of-range claim rejected'); n++;
b.peer.onmessage({ t: 'st', s: { x: 10, z: 0 } });
now += 1001; for (let i = 0; i < 40; i++) a.peer.onmessage({ t: 'hit', v: b.pid, d: 1 });
assert.deepEqual([b.ar, b.hp], [100 - 31, 100], 'hit rate limited per second'); n++;
assert.ok(b.peer.got.some((m) => m.t === 'hurt'), 'victim told about damage'); n++;
for (const p of pl) p.ar = 0; // the rest is about health
// Kill streak perks on the host, only in a mode that has them: from 7 a kill starts the healing, from 15 it gives a grenade back; death clears the run.
{ const c = pl.filter((p) => p.team === 'A')[2], d = pl.filter((p) => p.team === 'B')[2]; c.peer.onmessage({ t: 'st', s: { x: 0, z: 0 } }); d.peer.onmessage({ t: 'st', s: { x: 5, z: 0 } });
  c.run = 14; c.frags = 2; c.hp = 40; c.hurtAt = now;
  const kill = (from, to) => { now += 400; to.hp = 1; to.alive = true; from.peer.onmessage({ t: 'hit', v: to.pid, d: 40 }); };
  kill(c, d); host.lastTick = now - 100; host.tick(); assert.ok(c.hp === 40 && c.frags === 2, 'no perks in a normal match'); n++;
  fakeGame.perks = () => true;
  for (const [run, heals, frags] of [[5, false, 2], [6, true, 2], [14, true, 1]]) { c.run = run; c.frags = 2; c.hp = 40; c.hurtAt = now; kill(c, d); host.lastTick = now - 100; host.tick();
    assert.equal(c.hp > 40, heals, 'healing at ' + (run + 1)); assert.equal(c.frags, frags, 'grenades at ' + (run + 1)); n++; }
  d.alive = true; kill(d, c); assert.equal(c.run, 0, 'death clears the run'); n++; }
// Air support: only what was earned, once, told to everyone else; its hits count for a while, over cover range, and after death.
{ const c = pl.filter((p) => p.team === 'A')[3], d = pl.filter((p) => p.team === 'B')[3], call = (k, p = [1, 2, 0.5]) => c.peer.onmessage({ t: 'support', k, p }), told = () => d.peer.got.filter((m) => m.t === 'support').length;
  const bang = (s, dmg, g = [40, 40]) => { now += 400; d.alive = true; d.hp = 100; c.peer.onmessage({ t: 'hit', v: d.pid, d: dmg, g, s }); return 100 - d.hp; };
  for (const p of [c, d]) { p.alive = true; p.peer.onmessage({ t: 'st', s: { x: 0, z: 0 } }); }
  call('strike'); call('heli'); call('toString'); assert.equal(told(), 0, 'nothing earned, nothing flies'); assert.equal(bang('strike', 50, [1, 1]), 0, 'no hits without an aircraft'); n += 2;
  for (const [run, k] of [[4, 'radar'], [9, 'strike'], [19, 'heli']]) { now += 400; c.run = run; d.alive = true; d.hp = 1; c.peer.onmessage({ t: 'hit', v: d.pid, d: 40 }); assert.equal(c.got[k], true, k + ' earned at ' + (run + 1)); n++; }
  call('strike', [1, 2]); call('strike', [1, 2, 'x']); call('strike', [999, 0, 0]); assert.equal(told(), 0, 'bad places refused'); n++;
  call('strike'); call('strike'); assert.equal(told(), 1, 'one strike for one earned'); n++;
  assert.equal(bang('strike', 50, [1, 1]), 50); assert.equal(bang('strike', 50), 0, 'a bomb far from the victim is refused'); n += 2;
  call('heli'); c.alive = false; assert.equal(bang('heli', 20), 20, 'the gunship reaches far and flies on after its caller died'); assert.equal(bang('heli', 180), 40, 'but no big hits'); n += 2;
  now += 400; d.alive = true; d.hp = 10; c.peer.onmessage({ t: 'hit', v: d.pid, d: 20, g: [0, 0], s: 'heli' }); assert.equal(a.peer.got.filter((m) => m.t === 'kill').pop().g, 'heli', 'the kill says what did it'); n++;
  now += 40000; assert.equal(bang('heli', 20), 0, 'gone after its time'); n++; c.alive = true; }
host.score.A = 74; b.hp = 10; b.alive = true; now += 5000; a.peer.onmessage({ t: 'hit', v: b.pid, d: 40 });
assert.equal(host.state, 'ended'); assert.ok(peers[0].got.some((m) => m.t === 'end')); n++;

// Game side: host-run bots use the AI, everyone else sees them as players.
assert.match(game, /if\(b\.net&&!b\.net\.ai\)\{netActorTick233\(b,dt\);continue;\}/); n++;
assert.match(game, /if\(b\.net\)\{net233\?\.botShot\?\.\(b\.net\.pid,p,round\);if\(hit\)net233\?\.botHit\?\./, 'bot fire goes to the host'); n++;
assert.match(game, /const REGEN_DELAY233=7,REGEN_RATE233=8,RESUPPLY_DELAY233=5;/); n++;
{ // Run the real sustain code offline: health back slowly after 7 s, reserve back after 5 s quiet, +1 magazine per kill.
  const i = game.indexOf('const REGEN_DELAY233='), j = game.indexOf('function tick(dt){', i);
  const toasts = [], ctx = { net233: null, parked342: { reserve: 0, stats: { res: 45 } }, health: 30, reserve: 0, ammo: 3, reloading: 0, stats: { mag: 30, res: 90 }, toasts,
    document: { getElementById: () => ({ style: {}, set textContent(t) { toasts.push(t); } }), createElement: () => ({}) , body: { appendChild() {} } }, setTimeout: () => 0, clearTimeout() {} };
  vm.runInNewContext(game.slice(i, j).replace(/^const /, 'var ').replace(/;let /, ';var ') + ';this.run=(dt,n)=>{for(let k=0;k<n;k++)advanceSustain233(dt);};this.hurt=()=>{hurtAt233=sustainClock233;};this.bonus=ammoBonus233;', ctx);
  ctx.hurt(); ctx.run(0.1, 49); assert.equal(ctx.reserve, 0, 'no ammo in the first 5 s'); n++;
  ctx.run(0.1, 20); assert.equal(ctx.health, 30, 'no regen in the first 7 s'); ctx.run(0.1, 50); assert.ok(ctx.health > 60 && ctx.health < 80, 'health comes back slowly'); ctx.run(0.1, 50); assert.equal(ctx.health, 100, 'health back to full'); n++;
  assert.equal(ctx.reserve, 90, 'reserve resupplied after 5 s quiet'); assert.equal(ctx.parked342.reserve, 45, 'the weapon on the back too'); assert.ok(toasts.includes('AMMO RESUPPLIED')); n++;
  ctx.reserve = 10; ctx.bonus(); assert.equal(ctx.reserve, 40, 'kill adds a magazine'); n++;
  ctx.reserve = 80; ctx.bonus(); assert.equal(ctx.reserve, 90, 'never above the full reserve'); n++;
}
assert.match(game, /if\(!net233&&health>0&&health<100&&sustainClock233-hurtAt233>=REGEN_DELAY233\)/, 'offline health regen'); n++;
assert.match(game, /kills\+\+;ammoBonus233\(\);progressKill233\(high\);eliminated=true;/, "offline kill gives a magazine"); n++;
assert.match(game, /if\(killer===me\)\{kills\+\+;ammoBonus233\(\);progressKill233/, "online kill gives a magazine"); n++;
for (const k of ['botState(pid)', 'botSpawn(pid)', 'botHurt(pid,hp,ar=0)', 'botHeal(pid,hp)', 'heal(hp)']) { assert.ok(api.includes(k), k); n++; }

console.log('net 1.0:', n, 'checks passed');
