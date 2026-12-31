// Compressed pictures: every copy exists and belongs to a picture the game has, and a missing copy or decoder means the usual picture.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const root = path.join(__dirname, '..'), src = fs.readFileSync(path.join(root, 'src/hof-ktx-1.0.js'), 'utf8');
const FILES = vm.runInNewContext('(' + /const FILES = (\{[^}]*\})/.exec(src)[1] + ')'), ids = Object.values(FILES).map((id) => id + '.ktx2');
assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'tools/ktx2/list.json')))).sort(), Object.keys(FILES).sort());
assert.deepEqual([...new Set(ids)].sort(), fs.readdirSync(path.join(root, 'assets/ktx2')).sort());
for (const key of Object.keys(FILES)) assert(fs.existsSync(path.join(root, key.split('#')[0])), key + ' is gone: update tools/ktx2/list.json');
const offline = fs.readFileSync(path.join(root, 'src/offline.json'), 'utf8'); for (const id of ids) assert(offline.includes(id), id + ' is not in the offline list');

const start = async ({ gone = /$^/, caps = { etc2: true }, search = '' } = {}) => {
  const asked = [], made = [], base = 'https://x.test/';
  const box = { URL, URLSearchParams, Blob, Uint8Array, WebAssembly, AbortSignal, Promise, Error, console: { warn() {} }, location: { search }, document: { baseURI: base }, window: {},
    fetch: async (u) => { asked.push(u); return { ok: !gone.test(u), status: 404, arrayBuffer: async () => new Uint8Array([0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32]).buffer }; } };
  class K { _createTexture(data, tex) { tex._gammaSpace = data.gamma; } } K.URLConfig = {};
  class L { loadImageAsync() { return Promise.resolve('usual'); } }
  const engine = { getCaps: () => caps, _createTextureBase: (...a) => { made.push(a); } };
  vm.runInNewContext(src, box); await box.window.hofKtx({ KhronosTextureContainer2: K, GLTF2: { GLTFLoader: L } }, engine);
  const image = async (file, index) => { const l = new L(), i = { index }; l._uniqueRootUrl = base + 'assets/models/weapons/'; l._fileName = file; return l.loadImageAsync('', i); };
  return { K, engine, made, image, asked };
};
(async () => {
  const wall = 'assets/textures/harbor3/wall_macro_v350.webp', gun = 'assets/models/weapons/ak47_v430.glb#image0';
  let g = await start(); assert(g.K.URLConfig.jsDecoderModule.startsWith('blob:'));
  assert.equal(g.engine._transformTextureUrl(wall + '?v=3'), `assets/ktx2/${FILES[wall]}.ktx2`); assert.equal(g.engine._transformTextureUrl('assets/other.jpg'), 'assets/other.jpg');
  const bytes = await g.image('ak47_v430.glb?v=230', 0); assert.equal(bytes[0], 0xAB); assert(g.asked.at(-1).includes(FILES[gun])); assert.equal(await g.image('ak47_v430.glb', 9), 'usual');
  g.engine._createTextureBase('data:x', 0, 0, 0, 0, 0, 0, 0, 0, bytes); assert.equal(g.made[0][13], 'image/ktx2');
  const tex = { _gammaSpace: false }; new g.K()._createTexture({ gamma: true }, tex); assert.equal(tex._gammaSpace, false);
  g = await start({ gone: /assets\/ktx2/ }); assert.equal(await g.image('ak47_v430.glb', 0), 'usual', 'copy missing');
  for (const o of [{ gone: /transcoder\.wasm/ }, { caps: {} }, { search: '?ktx=0' }]) { g = await start(o); assert.equal(g.engine._transformTextureUrl, undefined); assert.equal(await g.image('ak47_v430.glb', 0), 'usual'); }
  console.log('ok ktx2 388:', ids.length, 'compressed pictures');
})().catch((e) => { console.error(e); process.exit(1); });
