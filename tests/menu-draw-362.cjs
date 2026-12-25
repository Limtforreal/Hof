// The 3D scene is not drawn behind a page that covers the screen, and always drawn everywhere else.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const game = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const at = game.indexOf('function pageOnTop362('), code = game.slice(at, game.indexOf('\n', at));
const covered = (hs, o = {}) => vm.runInNewContext(code + ';pageOnTop362()', { playing: false, paused: false, previewOpen: false, COVER360: { on: !!o.cover }, ...o,
  document: { body: { dataset: { hs }, classList: { contains: () => !!o.editing } } } });
for (const page of ['map', 'store', 'upgrades', 'redeem', 'friends', 'career', 'settings']) assert.strictEqual(covered(page), true, page);
for (const page of ['play', 'loadouts', 'weapon', 'operator', undefined]) assert.strictEqual(covered(page), false, String(page));
assert.strictEqual(covered('settings', { previewOpen: true }), false);
assert.strictEqual(covered('settings', { editing: true }), false, 'the HUD editor shows the scene');
const match = { playing: true, paused: true };
assert(covered('settings', match) && covered('loadouts', match) && !covered('play', match));
assert.strictEqual(covered('settings', { playing: true }), false, 'a running match is always drawn');
assert.strictEqual(covered('settings', { ...match, cover: true }), false, 'the loading cover counts drawn frames');
assert(game.includes('if(!pageOnTop362())try{activeRenderScene.render();}'));
console.log('menu draw: PASS');
