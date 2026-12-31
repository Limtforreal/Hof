// The hangar behind the lobby and the ships round Harbor: every file the game can ask for is there, is kept for offline play
// on the devices that use it, and Low gets the light ones.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8'), L = JSON.parse(fs.readFileSync(path.join(root, 'src/offline.json'), 'utf8'));
const tris = (f) => { const b = fs.readFileSync(path.join(root, f)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + j.accessors[p.indices].count / 3, 0); };
const ids = [...new Set([...src.match(/\bSHIPS374=(.*)/)[1].matchAll(/\['(\w+)',/g)].map((m) => m[1]))], low = ids.filter((id) => id !== 'tug');
assert.deepEqual(ids.sort(), ['bulk', 'cargo', 'tug']); assert(/profile\.pbr\?\[\['tug'/.test(src), 'no tug on Low');
for (const id of ids) {
  const m = 'assets/models/ships/' + id, t = 'assets/textures/ships/' + id; assert(L.high.includes(m + '.glb') && L.high.includes(t + '_1024.webp') && L.pc.includes(t + '_2048.webp'), id); assert(tris(m + '.glb') <= 24000);
  if (low.includes(id)) { assert(L.low.includes('assets/models/low/' + id + '_low.glb') && L.high.includes(m + '_low.glb') && L.low.includes(t + '_512.webp'), id + ' low'); assert(tris(m + '_low.glb') <= 5200); }
}
assert(L.all.includes('assets/textures/lobby376/hangar_lo.webp') && L.high.includes('assets/textures/lobby376/hangar.webp'));
assert(!/buildDistantFreighter|hullPaint300/.test(src), 'the box ships are gone');
console.log('PASS hangar and ships');
