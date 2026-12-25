// Tips for a new player: every tip points at something that exists, in both languages, for new players only, whole on any screen.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.resolve(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const { TIPS, begin, place, OVER } = require('../src/hof-tips-1.0.js');
const pages = read('index.html') + read('src/hof-ui-2.5.0.js') + read('src/hof-gate-1.0.js');
for (const [part, list] of Object.entries(TIPS)) {
  assert.ok(list.length <= 7, part + ' stays short');
  for (const [target, en, ar] of list) {
    assert.match(en, /[a-z]/); assert.match(ar, /[\u0600-\u06ff]/); assert.ok(en.length < 130 && ar.length < 130, en);
    for (const id of target.match(/#[\w]+/g) || []) assert.ok(pages.includes(`id="${id.slice(1)}"`) || pages.includes(`id = '${id.slice(1)}'`), id);
    for (const c of target.match(/\.hs-[\w-]+/g) || []) assert.ok(pages.includes(c.slice(1)), c);
    for (const [, name, , value] of target.matchAll(/\[([\w-]+)(="([\w]+)")?\]/g)) assert.ok(pages.includes(name) && (!value || pages.includes(`="${value}"`) || pages.includes(`'${value}'`)), target);
  }
}
assert.deepEqual(begin(null, 0), { gate: 0, play: 0 }, 'a new player');
assert.deepEqual(begin(null, 500), { gate: OVER, menu: OVER, play: OVER }, 'played before the tips existed');
assert.equal(begin({ gate: OVER, play: 0 }, 500).menu, OVER, 'signed in on a new device: the progress came back');
assert.deepEqual(begin({ gate: OVER, menu: 0, play: 0 }, 500), { gate: OVER, menu: 0, play: 0 }, 'asked for again in the settings');
for (const [W, H] of [[568, 320], [844, 390], [1920, 1080]]) for (const r of [[0, 0, 60, 40], [W - 60, 0, W, 40], [W - 300, H - 60, W, H], [0, H - 90, 200, H], [100, 20, 300, H - 20]]) {
  const [left, top, right, bottom] = r, w = 340, h = 130, [x, y] = place({ left, top, right, bottom }, w, h, W, H);
  assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H, `${W}x${H} ${r}: ${x} ${y}`);
}
const v = read('index.html').match(/hof-tips-1\.0\.js\?v=\d+/)[0]; assert.ok(read('sw.js').includes(v), 'the service worker keeps the same version');
console.log('tips-378 ok');
