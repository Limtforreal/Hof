// B-Day's fires play a simulated fire: every tier's sheet is there, holds the 8 x 6 pictures the shader reads, and stays small.
const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8'), offline = JSON.parse(fs.readFileSync(path.join(root, 'src/offline.json')));
const shader = src.slice(src.indexOf(' fire:[HEAD'), src.indexOf(' smoke:[HEAD'));
assert(/mod\(i,48\.\)/.test(shader) && /\)\/8\.,1\.-\(floor\(i\/8\.\)\+1\.-q\.y\)\/6\./.test(shader), 'the shader reads 8 x 6 pictures');
assert(src.includes("'assets/textures/war_fire_v417'+(low?'_low':'')+'.webp'"));
for (const [tier, name, w, h, max] of [['high', 'war_fire_v417', 1536, 1728, 400000], ['low', 'war_fire_v417_low', 768, 864, 120000]]) {
  const file = `assets/textures/${name}.webp`, d = fs.readFileSync(path.join(root, file));
  assert(offline[tier].includes(file), file + ' is kept for offline play'); assert.strictEqual(d.toString('latin1', 12, 16), 'VP8 ');
  assert.deepStrictEqual([d.readUInt16LE(26) & 16383, d.readUInt16LE(28) & 16383], [w, h], file); assert(d.length < max, file + ' ' + d.length);
}
console.log('real fire ok');
