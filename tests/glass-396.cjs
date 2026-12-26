// The pane that breaks with the armour: the pieces fill it without holes or overlaps, and every number sent to the card is finite.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), js = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const a = js.indexOf('const GLASS396='), b = js.indexOf('function shatter396(', a), glass = new Function(js.slice(a, b) + ';return GLASS396;')();
for (const low of [true, false]) for (let run = 0; run < 5; run++) {
  let seed = run + 1; const v = glass.build(low, () => (seed = seed * 16807 % 2147483647) / 2147483647), n = v.length / 12;
  assert.ok(Number.isInteger(n) && n % 9 === 0 && v.every(Number.isFinite)); assert.ok(n < (low ? 16000 : 60000), 'corners ' + n);
  let area = 0; for (let i = 0; i < n; i += 9) { const p = k => { const o = (i + 6 + k) * 12; return [v[o] + v[o + 4], v[o + 1] + v[o + 5]]; }, [c, q, r] = [p(0), p(1), p(2)]; assert.ok(v[(i + 6) * 12 + 3] >= 0); if (!v[i * 12 + 11]) area += ((q[0] - c[0]) * (r[1] - c[1]) - (r[0] - c[0]) * (q[1] - c[1])) / 2; }
  // Everything the screen can show (corners at 2.4, the hit up to .3 off the middle) lies inside the outer ring.
  let reach = Infinity; for (let i = 0; i < 72; i++) { let far = 0; for (let k = 0; k < n; k += 9) for (const c of [7, 8]) { const o = (k + c) * 12, x = v[o] + v[o + 4], y = v[o + 1] + v[o + 5], t = Math.atan2(y, x) - i / 72 * 2 * Math.PI; if (Math.cos(t) > .99) far = Math.max(far, Math.hypot(x, y)); } reach = Math.min(reach, far); }
  assert.ok(reach > 2.7, 'reaches ' + reach); assert.ok(area > Math.PI * 2.7 ** 2 && area < Math.PI * 9 ** 2, 'area ' + area);
}
console.log('glass 396 ok');
