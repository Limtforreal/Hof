// v360: a match loads behind a short cover. The cover always ends: when all is loaded, at its time limit, when loading fails,
// and when the player leaves. Until the last step nothing is drawn behind it, and the match clock waits.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), game = read('src/aegis-2.4.6.js');
const cut = (a, b) => { const i = game.indexOf(a), j = game.indexOf(b, i); assert(i >= 0 && j > i, a); return game.slice(i, j); };

function run(o = {}) {
  const log = [], els = {}, el = (id) => (els[id] ??= { style: {}, hidden: true, cls: new Set(), classList: { add(c) { els[id].cls.add(c); }, remove(c) { els[id].cls.delete(c); } } });
  const mesh = { material: {}, isDisposed: () => false, getTotalVertices: () => 3, isEnabled: () => true, isReady: () => { log.push('shader'); return true; } };
  const box = { $: el, performance, setTimeout, Promise, Math, console: { warn: () => log.push('warned') }, modules: { 'graphics.js': { MAP300: 'harbor' } }, matchRules: { label: 'TEAM DEATHMATCH' }, scene: { meshes: [mesh] },
    second376: false, swapKits342: () => { box.second376 = !box.second376; }, warmParked342: async () => { log.push('second gun'); box.second376 = !!o.stuck; if (o.stuck) await new Promise(() => {}); },
    yieldWarmup236: async () => {}, loadOwnBody337: async () => { log.push('own'); }, loadSupport357: async () => { log.push('aircraft'); }, loadEvent419: async () => {}, ensureVfxParticles() { log.push('effects'); }, vfxParticles: null, vfxMist: null, air419: { on: false }, hung422: {}, viewRig: {},
    warmShaders350: (list, done) => { log.push('draw ' + list.length + (vm.runInContext('COVER360.blind', box) ? ' blind' : '')); done(); } };
  vm.createContext(box);
  vm.runInContext(cut('async function buildShaders360(', '// A frame for the menus') + cut('const COVER360=', 'async function deploy()') + `;Object.assign(COVER360,{limit:${o.limit ?? 8000},least:0});`, box);
  return { log, els, on: (c) => vm.runInContext(c, box), box };
}

(async () => {
  let g = run(); await g.on('openCover360()');
  assert(!g.els.matchCover.hidden && g.on('COVER360.blind') && g.els.coverMap.textContent === 'HARBOR');
  await g.on('underCover360(Promise.resolve())');
  assert.deepStrictEqual(g.log, ['aircraft', 'own', 'shader', 'effects', 'draw 1', 'draw 0', 'second gun'], 'everything is loaded, then built, then drawn');
  assert(!g.on('COVER360.blind')); g.on('closeCover360()'); assert(g.els.matchCover.cls.has('out') && !g.on('COVER360.on'));

  const quick = async (g, c, ms) => { const t = performance.now(); await g.on(c); assert(performance.now() - t < ms, c + ' took ' + (performance.now() - t)); assert(!g.on('COVER360.blind'), 'the game draws again'); };
  g = run({ limit: 60 }); await g.on('openCover360()'); await quick(g, 'underCover360(new Promise(()=>{}))', 900); // something never loads
  g = run({ limit: 60, stuck: true }); await g.on('openCover360()'); await quick(g, 'underCover360(Promise.resolve())', 900); assert(!g.box.second376, 'the match starts with the first gun');
  g = run(); await g.on('openCover360()'); await quick(g, 'underCover360(Promise.reject(Error("x")))', 900); assert(g.log.includes('warned'));
  g = run(); await g.on('openCover360()'); setTimeout(() => g.on('COVER360.quit()'), 20); await quick(g, 'underCover360(new Promise(()=>{}))', 900); // left

  // Both ways into a match use it, and take it down whatever happens.
  const bots = cut('async function deploy(){', 'function pause()'), net = cut('async function deployNet233(', 'function netLeave233');
  for (const f of [bots, net]) assert(f.includes('await openCover360();') && f.indexOf('await underCover360(') < f.indexOf('startInput()') && /finally\{.*closeCover360\(\);\}/.test(f));
  assert(net.indexOf('await underCover360(') < net.indexOf('net233?.spawned()'), 'nobody can shoot you while you load');
  for (const f of ['function endMatch(){', 'function exit(){', 'function showEngineError(']) assert(/COVER360/i.test(cut(f, '\n')), f);
  assert(game.includes('if(renderFailed||COVER360.blind)return;') && game.includes('if(!playing||!net233||COVER360.on)return null;'));
  assert(!/new B\.PointLight\('storm/.test(game), 'a light added in the match rebuilds every shader');
  console.log('ok match cover: loads, builds, draws, then starts; ends on time limit, failure and leaving');
})();
