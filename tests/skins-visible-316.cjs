// Camos are seen by everyone: online players send their camo, bots carry plain guns (3.67), and the kill feed
// highlights kills made with a camo.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const game = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8'), net = fs.readFileSync(path.join(__dirname, '../src/hof-net-1.0.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/hof-noir-5.0.css'), 'utf8');
let n = 0;
const kits = vm.runInNewContext(game.match(/const BOT_KITS233=(.*);/)[1]);
const cat = JSON.parse(game.slice(game.indexOf('catalog={"WEAPONS"') + 8).match(/^\{[\s\S]*?\}(?=;)/)?.[0] || 'null') || null;
assert.ok(kits.length >= 10, 'enough bot loadouts for a full 5 v 5'); n++;
assert.equal(new Set(kits.map((k) => k.weapon)).size, kits.length, 'every bot gun is different'); n++;
assert.ok(kits.every((k) => k.camo === 'original' && k.weapon !== 'a5_astral'), 'no bot carries a camo, nor the gun whose own paint moves'); n++;
for (const k of kits) { assert.ok(game.includes('"id":"' + k.weapon + '"'), 'weapon ' + k.weapon); n++; }
assert.match(game, /loadout:\(\)=>\{.*return \{weapon:a\.id,camo:camo\(a\),side:b\.id,sideCamo:camo\(b\)/, 'local loadout reports the camo'); n++;
assert.match(game, /kits=netKits343\(p\);await equipBot\(b,netKit233\(p\.weapon\),kits\[0\]\)[\s\S]*?netKits343=p=>\[\{weapon:p\.weapon,camo:p\.bot\?'original':p\.camo\},\{weapon:p\.side\|\|'usp',camo:p\.sideCamo\}\]/, 'remote players are drawn with their camo'); n++;
assert.match(game, /await equipBot\(b,i,BOT_KITS233\[i%BOT_KITS233\.length\]\)/, 'offline bots get their own loadout'); n++;
assert.match(game, /assetWithTimeout\('assets\/models\/weapons\/'\+weaponFile370\(w/, 'operators carry the full weapon model'); n++;
assert.match(game, /row\.classList\.add\('kf-skin'\)/, 'kill feed marks camo kills'); n++;
assert.ok(/\.kf-row\.kf-skin::after/.test(css) && /\.kf-camo/.test(css), 'camo kill styling'); n++;

// The A5 ASTRAL: a kill feed line of its own, a painted finish that moves, a wave on every round, for the player and for others.
const root = path.join(__dirname, '..'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert.match(game, /if\(line\)ownKillRow349\(row,/); assert.match(css, /\.kf-row\.kf-astral \{/);
for (const f of ['astral_sky.webp', 'astral_gun.webp', 'astral_marks.svg']) assert.ok(fs.existsSync(path.join(root, 'assets/ui/killfeed', f)) && sw.includes('killfeed/' + f) && (css + game).includes('killfeed/' + f), f); n++;
const astral = JSON.parse(fs.readFileSync(path.join(root, 'src/catalog.json'), 'utf8'));
for (const look of [astral.WEAPONS.find((w) => w.id === 'a5_astral').paint.look, astral.SKINS.find((k) => k.id === 'astral').look]) assert.ok(look.shot && look.dr > 0);
assert.match(game, /ammo--;visuals\?\.onShot\?\.\(\)/); assert.match(game, /s\.pendingShot=null;tapeShot368\(b,shot,shot\.hit\);e\.paint\?\.shot\(\)/); n++;
assert.match(net, /camo: kit\.camo/, 'online bots carry the kit camo'); n++;
assert.match(net, /t: 'hello'[^}]*\.\.\.gunsOf\(lo\)/, 'hello sends the camo'); n++;
assert.match(net, /camo: p\.camo \|\| 'original'/, 'roster shares the camo'); n++;
// Host keeps a clean camo id from a player's hello.
let now = 0;
const sb = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' }, document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: { map: () => 'endgame', botKit: (i) => ({ weapon: 'vector', camo: 'aurora' }) } };
sb.window = sb; vm.runInNewContext(net, sb);
const h = new sb.hofNet.Host({ code: 'CCCCC', via: 'test', roomName: 'R', perTeam: 5 }); h.hostPid = 'p0';
const peer = { open: true, kind: 'loop', got: [], send(m) { this.got.push(m); }, close() {} }; h.attach(peer);
peer.onmessage({ t: 'hello', v: sb.hofNet.PROTO, pid: 'p0', name: 'A', weapon: 'ak47', camo: 'gilded<script>' });
assert.equal(h.players.get('p0').camo, 'gildedscript', 'camo id is sanitised'); n++;
// The A5 ASTRAL's level travels with the kit, 1 to 3 whatever is sent, and decides the kill line and the moving paint.
for (const [sent, up] of [[undefined, 1], [2, 2], [3, 3], [99, 3], [-4, 1], ['x', 1]]) { peer.onmessage({ t: 'kit', weapon: 'a5_astral', up: sent }); assert.equal(h.players.get('p0').up, up, 'level ' + sent); } n++;
const up359 = vm.runInNewContext('const level359={a5_astral:2,hellrider:1},playerCallsign={};' + game.match(/const up359=.*/)[0] + '(a,id)=>up359(a||playerCallsign,id)');
assert.deepEqual([null, { net: { up: 1 } }, { net: { up: 3 } }, { net: {} }, { net: { bot: true } }, {}].map((a) => up359(a, 'a5_astral')), [2, 1, 3, 1, 3, 3], 'ours, others, bots'); assert.equal(up359(null, 'hellrider'), 1, 'each gun has a level of its own'); n++;
assert.match(game, /const line=level359\[displayed\?\.id\]&&up359\(attacker,displayed\.id\)>2/); assert.match(game, /lv=level359\[weapon\.id\],base=lv<2/); n++;
now = 60000; h.tick(); const bot = [...h.players.values()].find((p) => p.bot);
assert.equal(bot.camo, 'aurora'); assert.equal(bot.weapon, 'vector'); n++;
assert.ok(peer.got.find((m) => m.t === 'start').players.every((p) => 'camo' in p), 'start lists every camo'); n++;
console.log('skins visible: ' + n + ' checks passed');
