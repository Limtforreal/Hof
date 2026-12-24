// v410: desktop Ultra/EPIC map surfaces come from 2K/4K CC0 Poly Haven scans; phones and lower presets keep the old maps.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), src = fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8');
const tex = f => path.join(root, 'assets/textures', f);
const presets = src.slice(src.indexOf('const RENDER_PRESETS='), src.indexOf('const FSR_RATIOS='));
assert(/ epic:\{[^}]*mapTex:4096/.test(presets), 'EPIC loads 4K surfaces');
assert(/ ultra:\{[^}]*mapTex:2048/.test(presets), 'Ultra loads 2K surfaces');
for (const q of ['low', 'medium', 'high']) assert(!new RegExp(' ' + q + ':\\{[^}]*mapTex').test(presets), q + ' keeps the old maps');
// Gates: desktop PBR only.
assert(src.includes("const hi=!mobile&&pbr&&[2048,4096].includes(profile.mapTex)?profile.mapTex:0,hiRoot='assets/textures/endgame4k/'"));
assert(src.includes("const hi410=!mobile&&pbr&&[2048,4096].includes(profile.mapTex)?profile.mapTex:0;"));
assert(src.includes("const hiA=!mobile&&pbr?({ultra:2048,epic:4096}[q]||0):0"), 'Harbor quay asphalt follows the same Ultra/EPIC tiers');
// Every file the runtime can ask for exists, for both tiers.
const eg = ['plaster', 'wall', 'slab', 'planks', 'wood', 'tin', 'ground', 'bark'];
for (const k of eg) {
  for (const s of [2048, 4096]) { assert(fs.existsSync(tex(`endgame4k/${k}_${s}.webp`)), k + s); assert(fs.existsSync(tex(`endgame4k/${k}_n_${s}.webp`)), k + ' n' + s); }
  assert(fs.existsSync(tex(`endgame4k/${k}_orm_2048.webp`)), k + ' orm');
}
for (const s of [2048, 4096]) for (const f of [`tarp_${s}`, `tarp_n_${s}`]) assert(fs.existsSync(tex(`endgame4k/${f}.webp`)), f);
const hb = ['asphalt', 'concrete', 'wood', 'red', 'door'];
// The wood normal map is the same picture on both maps: one file.
assert(src.includes("textureRoot='assets/textures/'") && src.includes("textureRoot+(base==='wood'&&kind==='normal'?'endgame4k/':'harbor4k/')+base+"));
for (const k of hb) {
  for (const s of [2048, 4096]) { assert(fs.existsSync(tex(`harbor4k/${k}_${s}.webp`)), k + s); assert(fs.existsSync(tex(`${k === 'wood' ? 'endgame4k' : 'harbor4k'}/${k}_n_${s}.webp`)), k + ' n' + s); }
  assert(fs.existsSync(tex(`harbor4k/${k}_orm_2048.webp`)), k + ' orm');
}
for (const k of ['blue', 'green', 'dark', 'door_red', 'door_green', 'door_dark']) for (const s of [2048, 4096]) assert(fs.existsSync(tex(`harbor4k/${k}_${s}.webp`)), k + s);
// Container sides stay 2:1, like the 2048x1024 maps they replace (WebP header: width/height at bytes 26..29 for VP8, VP8L differs).
const webpSize = f => { const b = fs.readFileSync(tex(f)); const fmt = b.toString('ascii', 12, 16);
  if (fmt === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (fmt === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; };
assert.deepStrictEqual(webpSize('harbor4k/red_4096.webp'), [4096, 2048]);
assert.deepStrictEqual(webpSize('endgame4k/wall_4096.webp'), [4096, 4096]);
assert.deepStrictEqual(webpSize('endgame4k/wall_2048.webp'), [2048, 2048]);
console.log('Map surfaces 4K/2K (v410): PASS');
