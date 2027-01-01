// Coins, the Relic lucky wheel and the KP-40 RELIC (mp40) weapon.
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const W = require('../src/hof-wallet-1.0.js');
const cloud = require('../src/hof-cloud-1.0.js');
let n = 0;
const store = (init) => { const m = new Map(Object.entries(init || {})); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

// Earning: online pays more than offline, offline stops at the per-match cap.
{
  const s = store(), w = W.create(s);
  assert.equal(w.balance(), 0);
  w.begin(); assert.equal(w.kill(false, true), 10); assert.equal(w.kill(true, true), 15); assert.equal(w.match(true, true), 100);
  assert.equal(w.balance(), 125); n++;
  w.begin(); assert.equal(w.kill(false, false), 2); assert.equal(w.kill(true, false), 3); assert.equal(w.match(true, false), 20);
  assert.equal(w.balance(), 150, 'offline earns less'); n++;
  w.begin(); let got = 0; for (let i = 0; i < 100; i++) got += w.kill(true, false); got += w.match(true, false);
  assert.equal(got, W.RATES.offline.cap, 'offline match is capped'); n++;
  w.begin(); let on = 0; for (let i = 0; i < 40; i++) on += w.kill(false, true);
  assert.equal(on, 400, 'online has no cap'); n++;
  assert.equal(w.match(false, true), 30, 'finishing an online match still pays'); n++;
}

// Wheel: escalating cost, no repeats, the last spin gives what is left, coins come back.
{
  const s = store({ [W.KEY]: JSON.stringify({ v: 1, e: 5000, s: 0, own: [], wh: {} }) });
  let r = 0.999; const w = W.create(s, { random: () => r });
  const wheel = W.WHEELS.relic;
  assert.equal(wheel.prizes.length, 6); assert.equal(wheel.weapon, 'mp40');
  assert.deepEqual(wheel.costs, [...wheel.costs].sort((a, b) => a - b), 'spins get more expensive'); n++;
  const seen = new Set(); let bal = w.balance();
  for (let i = 0; i < wheel.prizes.length; i++) {
    const cost = w.cost('relic'); assert.equal(cost, wheel.costs[i]);
    const res = w.spin('relic'); assert(res.ok); assert(!seen.has(res.prize.id), 'no repeats'); seen.add(res.prize.id);
    bal = bal - cost + (res.prize.type === 'coins' ? res.prize.amount : 0); assert.equal(w.balance(), bal);
  }
  n++;
  assert.equal(seen.size, 6); assert(w.owns('mp40') && w.owns('relic_crimson') && w.owns('relic_phantom')); n++;
  assert.deepEqual(w.spin('relic'), { ok: false, reason: 'empty' }); n++;
  r = 0; // even with the luckiest roll the jackpot is only guaranteed on the last spin
  const s2 = store({ [W.KEY]: JSON.stringify({ v: 1, e: 5000, s: 0, own: [], wh: { relic: ['s:relic_crimson', 's:relic_phantom', 'c:250', 'c:120', 'c:60'] } }) });
  const w2 = W.create(s2, { random: () => 0.5 });
  assert.equal(w2.spin('relic').prize.id, 'w:mp40', 'last prize left is the weapon'); n++;
}

// Every wheel: a jackpot weapon, unique prizes, a price per spin, and pictures and catalog entries for all of it.
{
  const cat = JSON.parse(read('src/catalog.json')), glb = (f) => fs.statSync(path.join(root, 'assets/models/weapons', f)).size;
  for (const wheel of Object.values(W.WHEELS)) {
    assert.equal(wheel.costs.length, wheel.prizes.length, wheel.id + ' has a price for every spin');
    assert.equal(new Set(wheel.prizes.map((p) => p.id)).size, wheel.prizes.length);
    assert(wheel.prizes.every((p) => p.weight > 0));
    const jackpot = wheel.prizes.filter((p) => p.tier === 'jackpot'); assert.deepEqual(jackpot.map((p) => p.ref), [wheel.weapon]);
    assert(jackpot[0].weight <= Math.min(...wheel.prizes.map((p) => p.weight)), 'the jackpot is the rarest');
    assert(fs.existsSync(path.join(root, 'assets/ui/wheels', wheel.id + '.webp')), wheel.id + ' picture');
    const gun = cat.WEAPONS.find((w) => w.id === wheel.weapon); assert.equal(gun.wheel, wheel.id); assert(glb(gun.file) < 2e6);
    assert(fs.existsSync(path.join(root, 'assets/ui/weapon_icons400', gun.id + '.png')));
    for (const p of wheel.prizes.filter((x) => x.type === 'camo')) {
      const skin = cat.SKINS.find((x) => x.id === p.ref);
      assert.equal(skin.wheel, wheel.id); assert.equal(skin.exclusiveTo, p.on, p.ref + ' tells where it fits');
      assert(fs.existsSync(path.join(root, skin.file)) && fs.existsSync(path.join(root, skin.thumb)));
    }
    n++;
  }
  // The Astral gun: a light copy for other players, its own reload clip, and the maker's credit.
  const gun = cat.WEAPONS.find((w) => w.id === 'a5_astral'); assert(glb(gun.lod) < 4e5);
  assert(fs.existsSync(path.join(root, 'assets/models/hands/reload_v339/a5_astral.json')));
  assert(/A5 ASTRAL[^“]*“<a href="https:\/\/sketchfab\.com\/3d-models\/ar-15-plain-[0-9a-f]+"[^>]*>AR-15 Plain<\/a>” by Rendy K/.test(read('index.html'))); n++;
  const w = W.create(store({ [W.KEY]: JSON.stringify({ v: 1, e: 9000, s: 0 }) }), { random: () => 0 });
  // About 20,000 coins for the Astral gun when it comes last, and a save from the old cheap wheel starts at the first price.
  const a = W.WHEELS.astral, sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  assert.equal(sum(a.costs, (c) => c) - sum(a.prizes, (p) => p.amount || 0), 20000);
  assert(a.prizes[0].weight / sum(a.prizes, (p) => p.weight) <= 0.01, 'the gun is a 1% roll');
  const old = (wh) => W.create(store({ [W.KEY]: JSON.stringify({ v: 1, e: 9000, s: 0, wh: { astral: wh } }) })).cost('astral');
  assert.equal(old(['c:120', 'c:60', 'c:400']), 500); assert.equal(old(['s:astral', 'c:120']), 900); n++;
  assert.equal(w.spin('astral').prize.id, 'w:a5_astral'); assert(w.owns('a5_astral') && !w.owns('mp40')); assert.equal(w.cost('relic'), 60, 'wheels do not share progress'); n++;
}

// A weapon that grows: Base, then one part from the wheel for each level.
{
  const own = ['p:a5_astral:1', 'p:a5_astral:2'], save = (o) => store({ [W.KEY]: JSON.stringify({ v: 1, e: 0, s: 0, wh: {}, own: o }) });
  const s = save(own), w = W.create(s), gun = 'a5_astral';
  assert.deepEqual([w.level(gun), w.parts(gun), w.upgrade(gun)], [1, 2, false], 'parts wait until the weapon is won');
  const s2 = save([...own.slice(0, 1), gun]), a = W.create(s2);
  assert(a.upgrade(gun)); assert.deepEqual([a.level(gun), a.parts(gun), a.upgrade(gun)], [2, 0, false], 'one part, one level'); n++;
  const s3 = save([...own, gun]), b = W.create(s3); assert(b.upgrade(gun) && b.upgrade(gun)); assert.deepEqual([b.level(gun), b.parts(gun), b.upgrade(gun)], [3, 0, false]);
  const m = W.create(save(W.merge(JSON.parse(s2.getItem(W.KEY)), JSON.parse(s3.getItem(W.KEY))).own)); assert.deepEqual([m.level(gun), m.parts(gun)], [3, 0], 'merging two devices keeps the level and gives no part back'); n++;
  const o = W.create(store(), { owner: () => true }); assert(o.parts(gun) === 2 && o.upgrade(gun) && o.upgrade(gun) && !o.upgrade(gun)); assert.equal(o.level(gun), 3);
  assert.deepEqual([w.level('mp40'), w.parts('mp40'), o.upgrade('mp40')], [1, 0, false], 'other weapons do not grow'); n++;
  for (const id of Object.keys(W.LEVELS)) { const p = Object.values(W.WHEELS).flatMap((x) => x.prizes).filter((x) => x.type === 'part' && x.on === id); assert.equal(p.length, W.LEVELS[id] - 1, 'a part for every level'); for (const f of ['base', 'part']) assert(fs.existsSync(path.join(root, 'assets/ui/upgrades', id + '_' + f + '.webp'))); } n++;
}

// Not enough coins: nothing changes.
{
  const s = store({ [W.KEY]: JSON.stringify({ v: 1, e: 50, s: 0 }) }), w = W.create(s);
  const before = s.getItem(W.KEY);
  assert.deepEqual(w.spin('relic'), { ok: false, reason: 'coins', cost: 60 });
  assert.equal(s.getItem(W.KEY), before); n++;
  const owner = W.create(store(), { owner: () => true });
  assert.equal(owner.cost('relic'), 0); assert(owner.owns('mp40'), 'owner pass owns wheel items'); n++;
  // What you have is not on the wheel any more, whatever gave it to you; the price per spin stays where the paid spins left it.
  for (const w of Object.values(W.WHEELS)) assert(owner.left(w.id).every((p) => p.type === 'coins') && owner.left(w.id).length, w.id + ': the owner only has coins left');
  const had = W.create(store({ [W.KEY]: JSON.stringify({ v: 1, e: 9e4, s: 0, own: ['venomous_hole'], wh: {} }) })); assert(!had.left('venom').some((p) => p.type === 'weapon')); assert.equal(had.cost('venom'), 500);
  for (let i = 0; i < 7; i++) assert(had.spin('venom').ok); assert.equal(had.spin('venom').reason, 'empty'); n++;
}

// Cloud merge never loses coins or prizes.
{
  const a = { v: 1, e: 300, s: 60, own: ['relic_phantom'], wh: { relic: ['s:relic_phantom'] } };
  const b = { v: 1, e: 120, s: 180, own: ['mp40'], wh: { relic: ['w:mp40', 'c:60'] } };
  const m = W.merge(a, b);
  assert.equal(m.e, 300); assert.equal(m.s, 180);
  assert.deepEqual(m.own.sort(), ['mp40', 'relic_phantom']); assert.deepEqual(m.wh.relic.sort(), ['c:60', 's:relic_phantom', 'w:mp40']); n++;
  assert(cloud.SYNC_KEYS.includes('hof.wallet.v1'), 'wallet is cloud-synced');
  const out = cloud.merge({ 'hof.wallet.v1': JSON.stringify(a) }, { 'hof.wallet.v1': JSON.stringify(b) }, 1, 2);
  assert.deepEqual(JSON.parse(out['hof.wallet.v1']), W.merge(a, b)); n++;
  assert.deepEqual(W.merge({ e: -5, own: 'x', wh: { nope: ['a'] } }, null), { v: 1, e: 0, s: 0, own: [], wh: {} }, 'junk is cleaned'); n++;
}

// Weapon, camos and assets.
{
  const game = read('src/aegis-2.4.6.js');
  const i = game.indexOf('catalog={"WEAPONS"') + 8;
  const catalog = JSON.parse(game.slice(i, game.indexOf(';options(\'weapon\'', i)));
  const mp40 = catalog.WEAPONS.find((w) => w.id === 'mp40');
  assert(mp40 && mp40.wheel === 'relic' && mp40.cat === 'smg' && mp40.name === 'KP-40 RELIC');
  const glb = path.join(root, 'assets/models/weapons', mp40.file);
  assert(fs.existsSync(glb) && fs.statSync(glb).size < 2e6, 'mp40 model ships and is small');
  assert(fs.existsSync(path.join(root, 'assets/ui/weapon_icons400/mp40.png'))); n++;
  for (const id of ['relic_crimson', 'relic_phantom']) {
    const s = catalog.SKINS.find((x) => x.id === id);
    assert(s && s.exclusiveTo === 'mp40' && s.wheel === 'relic' && s.look, id);
    assert(fs.existsSync(path.join(root, s.file)) && fs.existsSync(path.join(root, s.thumb)), id + ' textures');
  }
  n++;
  assert.deepEqual(catalog.WEAPON_GLB_FIT.mp40, { pos: [0, 0, 0], scale: 1 });
  assert(catalog.WEAPON_SOCKETS.mp40.grip && /"mp40":\{"muzzle":\[0,0\.012,-0\.379\]/.test(game), 'sockets match the new model'); n++;
  const disk = JSON.parse(read('src/catalog.json'));
  assert.deepEqual(disk.WEAPONS.find((w) => w.id === 'mp40'), mp40, 'catalog.json mirrors the runtime'); n++;

  // Hooks in the game
  assert(/progressKill233\(head,frag=false\)\{const coins=window\.hofWallet\?\.kill\?\.\(!!head,!!net233\)\|\|0;coins329\+=coins;coinPop400\(coins\)/.test(game), 'kills pay coins, online flag from net233');
  assert(/const coins400=window\.hofWallet\?\.match\?\.\(blue>red,!!net233\)/.test(game), 'match end pays coins');
  assert(game.includes('function resetKillUI(){window.hofWallet?.begin?.();'), 'cap resets each match'); n++;
  assert(game.includes('applyWeaponLocks400();selectWeapon();') && game.includes("o.textContent=w.name+(lock?' · LUCKY WHEEL':'')"), 'wheel weapon locked until won');
  assert(game.includes("if(skin?.wheel){const lock=wheelLocked400(skin)"), 'wheel camos locked until won'); n++;
  assert(/const BOT_KITS233=\[[^\]]*'mp40'/.test(game), 'one bot carries the new weapon'); n++;
}

// Page wiring
{
  const html = read('index.html'), sw = read('sw.js');
  for (const f of ['src/hof-wallet-1.0.js', 'src/hof-upgrades-1.0.js', 'src/hof-redeem-1.0.js', 'src/hof-wheel-1.0.js', 'src/hof-wheel-1.0.css']) {
    const v = (html.match(new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=(\\d+)')) || [])[1];
    assert(v, f + ' in index'); assert(sw.includes('./' + f + '?v=' + v), f + ' cached');
  }
  assert(html.indexOf('hof-wallet-1.0.js') > html.indexOf('hof-progress-1.0.js'));
  assert(html.includes('<div class="hof-wheel" id="hofWheel"></div>')); n++;
  const ui = read('src/hof-wheel-1.0.js');
  assert(ui.includes("W.spin(wheel.id)") && ui.includes("'[data-coins]'"), 'wheel UI spins via the wallet and shows coins in the menu bar'); n++;
}

console.log('PASS wallet + lucky wheel (' + n + ' checks): online/offline rates, offline cap, no-repeat wheel, escalating cost, cloud merge, KP-40 RELIC assets and locks');
