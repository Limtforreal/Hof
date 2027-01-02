// The menus open before the map is built, and the big files come down ahead of the code that needs them. A file fetched
// under another address than the loader's is downloaded twice, which costs more than it saves.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const game = read('src/aegis-2.4.6.js'), gate = read('src/hof-gate-1.0.js'), html = read('index.html');
const cut = (a, b) => { const i = game.indexOf(a), j = game.indexOf(b, i); assert(i >= 0 && j > i, a); return game.slice(i, j); };

(async () => {
  // Operator on screen, menus open, and only then the map.
  const order = ["('ENGINE & SCENE')", 'const lobbyUp355=createDedicatedLobbyScene()', 'await lobbyUp355;', 'menus355=true;', "('WORLD & MATERIALS')", ',world=buildWorld(', 'engine.stopRenderLoop(menuLoop355)', 'engine.runRenderLoop(()=>{', 'ready=true;warmMatch355()'].map((s) => game.indexOf(s));
  assert(order.every((at, i) => at > (order[i - 1] || 0)), 'boot order ' + order);
  assert(gate.includes('splash(() => window.hofGame?.menus || window.hofGame?.ready)'), 'the loading screen leaves with the operator');
  assert(gate.includes('await splash(() => window.hofGame?.ready); close();'), 'an online match on another map still waits for the map');
  assert(html.includes('href="vendor/babylon.js" onload="this.dataset.done=1"'), 'the early files wait for the engine file');

  // Every address fetched ahead is a real file, on both maps and on every weight of the operator.
  const w = { file: 'ak47_v430.glb', id: 'ak47' }, side = { file: 'usp_v430.glb', id: 'usp' };
  const world = (map) => {
    const names = map !== 'bday' ? cut('const HARBOR3_GROUPS=', 'const harbor3Props=[];') + 'const harbor3Props=HARBOR3_LAYOUT.map(([type])=>({type})),bday416=null;'
      : `const bday416={props:${JSON.stringify(JSON.parse(game.slice(game.indexOf('const MAP416=') + 13, game.indexOf('// bday416:end')).trim().replace(/;$/, '')).props)}},harbor3Props=[];`;
    return `const BDAY=${map === 'bday'};` + cut('const armDir407=', '\n') + ';' + names + cut('const HARBOR_MODELS=', 'const loadProp324=');
  };
  for (const map of ['harbor', 'bday', 'harborwinter']) for (const q of ['low', 'epic']) for (const wears of ['shadow', 'reaper']) {
    const asked = [], box = { asked, magClip434: (id) => id, profiles: {}, weaponFile370: (w) => w.file, operatorFile373: vm.runInNewContext(game.match(/const operatorFile373=(.*);/)[1]), modules: { 'graphics.js': { MAP300: map.replace('winter', ''), MAPID373: map }, 'gi326.js': { SHARED: new Set(['wall_lamp', 'caged_lamp']), fixtures: () => [{ m: 'caged_lamp' }] } }, weapon: w,
      LOBBY_OPERATOR327: `assets/models/operators/hof_operator${q === 'low' ? '_low' : ''}_v327.glb`, HOF_OPERATOR300: 'assets/models/operators/hof_operator_low_v327.glb', FRAG_FILE342: 'assets/models/weapons/frag_v343.glb',
      OPERATOR_SKINS320: { reaper: { model: 'reaper', tex: 'assets/operators/reaper373/sleeve.webp', nrm: 'assets/operators/reaper373/sleeve_normal.webp' }, shadow: { tex: 'assets/operators/v390/uniform_albedo_1k.jpg', nrm: 'assets/operators/v390/uniform_normal_1k.jpg' } }, operatorSkinId320: () => wears, pick342: (s) => (s === 'primary' ? w : side),
      readRenderProfile: () => ({ q }), document: { querySelector: () => ({ dataset: { done: '1' } }) }, setTimeout, fetch: async (u) => { asked.push(u); return { arrayBuffer: async () => 0 }; } };
    vm.createContext(box);
    vm.runInContext(world(map) + cut('function reloadUrl339(', '\n') + '\n' + cut('async function warmFiles355(){', 'async function preloadCurrentWeapon236'), box);
    await vm.runInContext('warmFiles355()', box); vm.runInContext('warmMatch355()', box);
    assert(asked.length > 25, map + ' ' + asked.length);
    assert.strictEqual(new Set(asked).size, asked.length, 'asked twice');
    for (const u of asked) assert(fs.existsSync(path.join(root, u.split('?')[0])), map + ' ' + q + ' ' + u);
  }
  // ... and the loaders ask with the same version.
  assert(game.includes("url.searchParams.set('v','327');const cut=") && game.includes("file+'?v=327',document.baseURI") && !/LOBBY_OPERATOR327\+'\?v=(?!327)/.test(game));
  assert(cut('async function asset(', 'const i=url').includes("'_v234.glb')?'234':'230'"));
  assert(!/fetch\('assets\/models\/weapons\/'/.test(game), 'a weapon fetched without its version comes down twice');
  assert.strictEqual(html.match(/onload="this\.dataset\.done=1"/g).length, 1);
  assert(cut('async function setupArms()', 'skinViewArms341();}').includes("['right','left']"), 'armAssets[0] is the right arm');
  // On Low the maps the simple material never shows are not decoded; a part without a colour map keeps all it has.
  const low = new Function(cut('function colourOnly355(', 'function buildBDay416(') + ';return colourOnly355')(), g = { materials: [{ normalTexture: 1, extensions: { KHR_materials_specular: 1 }, pbrMetallicRoughness: { baseColorTexture: 1, metallicRoughnessTexture: 1 } }, { normalTexture: 1, pbrMetallicRoughness: {} }] };
  low(g); low(null);
  assert.deepStrictEqual(g.materials, [{ extensions: {}, pbrMetallicRoughness: { baseColorTexture: 1 } }, { normalTexture: 1, pbrMetallicRoughness: {} }]);

  // An operator behind a whole container is not drawn, and is back the moment it can be seen, dies, or casts a real shadow.
  const mesh = {}, bot = { dead: 0, root: { position: { x: 0, y: 0, z: 8 }, getChildMeshes: () => [mesh] } }, scene = { cam: { position: { x: 0, y: 1.7, z: -8 } }, bots: [bot], shadow: null, touchMode: false, perfLegacy231: false, window: { __aegisWorldGraphics: { world: { occlusionStatic231: new Map(), occluders231: [{ x: 0, y: 0, z: 0, w: 6, d: 2.4, h: 2.6, kind: 'red' }] } } } };
  vm.createContext(scene); vm.runInContext(cut('function occluderFaces231(', '\n}\n') + '\n}\n' + cut('function coveredBox231(', '\n}\n') + '\n}\nObject.assign(window.__aegisWorldGraphics.world,{occluderFaces231,coveredBox231});' + cut('function coverActor355(', 'function updateBotAnimationBudget234'), scene);
  const hidden = (change) => { change(); vm.runInContext('coverActors355()', scene); assert.strictEqual(!!mesh.covered355, bot.covered355); return bot.covered355; };
  assert(hidden(() => {}));
  assert(!hidden(() => { bot.root.position.x = 6; }), 'an arm past the corner');
  assert(hidden(() => { bot.root.position.x = 0; }));
  assert(!hidden(() => { bot.dead = 1; }) && hidden(() => { bot.dead = 0; }));
  assert(!hidden(() => { scene.shadow = {}; }) && hidden(() => { scene.touchMode = true; }), 'a phone never draws an operator into the shadow map');
  assert(!hidden(() => { scene.touchMode = false; }) && hidden(() => { scene.shadow = null; }));
  assert(!hidden(() => { bot.root.position.y = 2.6; }), 'on top of the container');

  // The animation clock runs from the start: otherwise operators that arrive while guns are loading stand in the bind pose.
  assert(/[; ]scene=new B\.Scene\([^;]*;scene\.resetLastAnimationTimeFrame\(\)/.test(game));

  // The weather beds carry .15 s of themselves on both sides.
  const secs = eval('(' + game.match(/LOOP_SECONDS=(\{[^}]+\})/)[1] + ')');
  assert.deepStrictEqual(Object.keys(secs), ['rotor', 'engine', 'rain', 'sea', 'wind']);
  for (const k in secs) assert(game.includes(`loop('${k}'`), k);
  console.log('menus first, files ahead: PASS');
})().catch((e) => { console.error(e); process.exit(1); });
