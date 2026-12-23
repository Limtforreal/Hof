// Camos are seen by everyone: online players send their camo, bots carry their own loadouts, and the kill feed
// highlights kills made with a camo.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const game = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8'), net = fs.readFileSync(path.join(__dirname, '../src/hof-net-1.0.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/hof-noir-5.0.css'), 'utf8');
let n = 0;
const kits = JSON.parse('[' + game.match(/const BOT_KITS233=\[(.*?)\]\.map/)[1].replace(/'/g, '"') + ']');
const cat = JSON.parse(game.slice(game.indexOf('catalog={"WEAPONS"') + 8).match(/^\{[\s\S]*?\}(?=;)/)?.[0] || 'null') || null;
assert.ok(kits.length >= 10, 'enough bot loadouts for a full 5 v 5'); n++;
assert.equal(new Set(kits.map((k) => k.join('/'))).size, kits.length, 'every bot loadout is different'); n++;
assert.ok(kits.every(([w, c]) => c !== 'original' || w === 'a5_astral'), 'every bot carries a camo, or the gun that is painted already'); n++;
for (const [w, c] of kits) { assert.ok(game.includes('"id":"' + w + '"'), 'weapon ' + w); assert.ok(c === 'original' || game.includes('"id":"' + c + '"'), 'camo ' + c); n++; }
assert.match(game, /loadout:\(\)=>\{.*return \{weapon:a\.id,camo:camo\(a\),side:b\.id,sideCamo:camo\(b\)/, 'local loadout reports the camo'); n++;
assert.match(game, /kits=netKits343\(p\);await equipBot\(b,netKit233\(p\.weapon\),kits\[0\]\)[\s\S]*?netKits343=p=>\[\{weapon:p\.weapon,camo:p\.camo\},\{weapon:p\.side\|\|'usp',camo:p\.sideCamo\}\]/, 'remote players are drawn with their camo'); n++;
assert.match(game, /await equipBot\(b,i,BOT_KITS233\[i%BOT_KITS233\.length\]\)/, 'offline bots get their own loadout'); n++;
assert.match(game, /assetWithTimeout\('assets\/models\/weapons\/'\+w\.file/, 'operators carry the full weapon model'); n++;
assert.match(game, /row\.classList\.add\('kf-skin'\)/, 'kill feed marks camo kills'); n++;
assert.ok(/\.kf-row\.kf-skin::after/.test(css) && /\.kf-camo/.test(css), 'camo kill styling'); n++;

// The A5 ASTRAL: a kill feed line of its own, a painted finish that moves, a wave on every round, for the player and for others.
const root = path.join(__dirname, '..'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert.match(game, /if\(displayed\?\.id==='a5_astral'\)astralKillRow349\(row,/); assert.match(css, /\.kf-row\.kf-astral \{/);
for (const f of ['astral_sky.webp', 'astral_gun.webp', 'astral_marks.svg']) assert.ok(fs.existsSync(path.join(root, 'assets/ui/killfeed', f)) && sw.includes('killfeed/' + f) && (css + game).includes('killfeed/' + f), f); n++;
const astral = JSON.parse(fs.readFileSync(path.join(root, 'src/catalog.json'), 'utf8'));
for (const look of [astral.WEAPONS.find((w) => w.id === 'a5_astral').paint.look, astral.SKINS.find((k) => k.id === 'astral').look]) assert.ok(look.shot && look.dr > 0);
assert.match(game, /ammo--;visuals\?\.onShot\?\.\(\)/); assert.match(game, /s\.pendingShot=null;e\.paint\?\.shot\(\)/); n++;
assert.match(net, /camo: kit\.camo/, 'online bots carry the kit camo'); n++;
assert.match(net, /t: 'hello'[^}]*\.\.\.gunsOf\(lo\)/, 'hello sends the camo'); n++;
assert.match(net, /camo: p\.camo \|\| 'original'/, 'roster shares the camo'); n++;
// Host keeps a clean camo id from a player's hello.
let now = 0;
const sb = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' }, document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: { map: () => 'endgame', botKit: (i) => ({ weapon: 'vector', camo: 'aurora' }) } };
sb.window = sb; vm.runInNewContext(net, sb);
const h = new sb.hofNet.Host({ code: 'CCCCC', via: 'test', roomName: 'R', perTeam: 5 }); h.hostPid = 'p0';
const peer = { open: true, got: [], send(m) { this.got.push(m); }, close() {} }; h.attach(peer);
peer.onmessage({ t: 'hello', v: sb.hofNet.PROTO, pid: 'p0', name: 'A', weapon: 'ak47', camo: 'gilded<script>' });
assert.equal(h.players.get('p0').camo, 'gildedscript', 'camo id is sanitised'); n++;
now = 60000; h.tick(); const bot = [...h.players.values()].find((p) => p.bot);
assert.equal(bot.camo, 'aurora'); assert.equal(bot.weapon, 'vector'); n++;
assert.ok(peer.got.find((m) => m.t === 'start').players.every((p) => 'camo' in p), 'start lists every camo'); n++;
console.log('skins visible: ' + n + ' checks passed');
