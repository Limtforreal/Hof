// Background music: how loud it is, and that the page, the settings, the offline list and the service worker all know it.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.resolve(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const { level, TRACK } = require('../src/hof-music-1.0.js');
assert.equal(level(false, 1, 1, false), 0); assert.equal(level(true, 1, 0, false), 0); assert.equal(level(true, 0, 1, false), 0);
assert.equal(level(true, 1, 1, false), 1); assert.equal(level(true, 5, 5, false), 1); assert.ok(level(true, .4, .7, true) < level(true, .4, .7, false));
const html = read('index.html'), sw = read('sw.js'), offline = JSON.parse(read('src/offline.json')).all, ids = read('src/aegis-2.4.6.js').match(/settingIds=\[([^\]]*)\]/)[1];
for (const id of ['musicOn', 'audioMusic']) { assert.match(html, new RegExp(`id="${id}"`)); assert.ok(ids.includes(`'${id}'`), id + ' is saved'); }
for (const f of [TRACK.file, TRACK.cover]) { assert.ok(fs.statSync(path.join(root, f)).size < 4.5e6, f); assert.ok(offline.includes(f), f); }
const v = html.match(/hof-music-1\.0\.js\?v=\d+/)[0]; assert.ok(sw.includes(v), 'the service worker keeps the same version');
console.log('music-377 ok');
