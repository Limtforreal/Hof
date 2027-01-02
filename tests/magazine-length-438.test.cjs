// v438: a fitted magazine is never much longer than the gun's own, and wears the gun's camo.
const assert = require('assert'), fs = require('fs'), path = require('path');
const game = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const ext = new Function('stock', 'return ' + game.match(/ext_mag:(Math\.max\(.*?\))\/\.2035,/)[1]), fast = new Function('stock', 'return ' + game.match(/fast_mag:(stock\.len\/\.1686)/)[1]);
// Lengths of the guns' own magazines, metres: 16GL, VAL, M16, AK, VECTOR, MP40, STG.
for (const len of [.094, .149, .156, .187, .235, .241, .271]) { const e = ext({ len }); assert(e >= len && e <= Math.max(len, .2) && e - len <= .0351, `${len} -> ${e}`); assert(Math.abs(fast({ len }) * .1686 - len) < 1e-9); }
assert(ext({ len: .149 }) > .18, 'a short one does grow');
const paints = new Function('fitted', 'm', 'role', 'r', 'return ' + game.match(/paint=(r\?\.camo\|\|.*?test\(role\))/)[1].replace(/\/\*.*?\*\//, '')), part = {}, own = {}, fitted = new Set([part]);
assert(paints(fitted, part, 'mag', {}) && paints(fitted, part, 'steel', {}) && !paints(fitted, part, 'glass', {}) && !paints(fitted, part, 'rubber', {}) && !paints(fitted, own, 'mag', {}));
console.log('PASS magazine length and camo');
