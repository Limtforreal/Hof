// Every long gun has both hands solved on its own mesh (tools/grips_v376/solve.cjs), with joints a hand can make.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), src = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const G = JSON.parse(src.match(/^const GRIPS376=(.*);$/m)[1]), at = 'async function boot(){catalog=', i = src.indexOf(at) + at.length, W = JSON.parse(src.slice(i, src.indexOf("};options('weapon'", i) + 1)).WEAPONS.filter((w) => w.file && w.cat !== 'pistol');
assert(W.length > 20); for (const w of W) for (const side of ['right', 'left']) {
  const h = G[w.id]?.[side]; assert(h, w.id + ' ' + side + ': run node tools/grips_v376/solve.cjs ' + w.id + ' --write');
  const len = (v) => Math.hypot(...v), dot = h.f.reduce((s, v, k) => s + v * h.n[k], 0); assert(Math.abs(len(h.f) - 1) < .01 && Math.abs(len(h.n) - 1) < .01 && Math.abs(dot) < .01, w.id + ' frame');
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) assert(h.curl[f].every((a) => a >= -.8 && a <= 1.9), w.id + ' ' + f);
}
console.log('PASS both hands closed on ' + W.length + ' weapons');
