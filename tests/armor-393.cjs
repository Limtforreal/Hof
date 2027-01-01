// Two plates of 50: they go before the health, the edges of the screen light up once, when both are gone, the last hit kills exactly, and online the host's numbers are used.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), js = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const a = js.indexOf('function platesTo393('), b = js.indexOf('// Local game-only squad AI', a), h = js.indexOf(' hurt(hp,by,from,frag,left=0){'), hurt = js.slice(h + 1, js.indexOf('\n', h)).replace(/,\s*$/, '');
let breaks = 0, sounds = 0, died = 0;
const ctx = { Math, calm427: () => false, health: 100, armor: 100, respawn: 0, sustainClock233: 0, hurtAt233: 0, damageTime: 0, incoming: null, damageKick: 0, damageAngle: 0, damageSource: null, deaths: 0, red: 0, playerCallsign: 'ME', playing: true, net233: null,
  incomingFX: { hit: (_, n) => ({ kick: n }) }, combatAudio: { armorBreak: () => sounds++, damage() {} }, netActor233: () => null, viewRig: { setEnabled() {} }, flashLight: {} };
for (const k of ['clearHitMarker', 'addKillFeed', 'score394', 'showDeathBanner', 'life343', 'ownDeath337']) ctx[k] = () => {};
ctx.$ = (id) => (assert.equal(id, 'armorFx'), { animate: () => breaks++ }); vm.createContext(ctx); vm.runInContext(js.slice(a, b) + ';const net={' + hurt + '};this.hurt=(...a)=>net.hurt(...a);', ctx);
const now = () => [+ctx.armor.toFixed(6), ctx.health, breaks];
ctx.damage(30, null, 'B'); assert.deepEqual(now(), [70, 100, 0]); ctx.damage(30, null, 'B'); assert.deepEqual(now(), [40, 100, 0], 'nothing on the screen for the first plate');
ctx.damage(60, null, 'B'); assert.deepEqual(now(), [0, 80, 1], 'the last one breaks and the rest goes through'); ctx.damage(80, null, 'B'); assert.deepEqual([...now(), ctx.deaths], [0, 0, 1, 1]);
Object.assign(ctx, { health: 100, armor: 100, respawn: 0, net233: { pid: 'me', died: () => died++ } }); breaks = 0;
ctx.hurt(100, 'x', null, false, 62.7); assert.deepEqual(now(), [62.7, 100, 0]); ctx.hurt(100, 'x', null, false, 12.3); assert.deepEqual(now(), [12.3, 100, 0]);
ctx.hurt(71.1, 'x', null, false, 0); assert.ok(Math.abs(ctx.health - 71.1) < 1e-9 && ctx.armor === 0 && breaks === 1 && sounds === 2); ctx.hurt(0, 'x', null, false, 0); assert.equal(ctx.health, 0); assert.equal(died, 1);
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'); assert.ok(html.includes('id="armorFx"')); assert.ok(html.indexOf('id="plates"') < html.indexOf('id="health"'), 'the plates are above the health');
console.log('armor 393 ok');
