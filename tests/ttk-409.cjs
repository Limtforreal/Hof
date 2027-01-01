// How long a full-health, full-armour player (200) lasts under fire that never misses, up close: nobody dies in a blink, no gun is left behind.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const cat = JSON.parse(read('src/catalog.json')), js = read('src/aegis-2.4.6.js');
const ms = (w, mul = 1) => (Math.ceil(200 / (w.dmg * w.pellets * mul) - 1e-9) - 1) * 60000 / w.rpm;
const BAND = { ar: [730, 840, 490, 560], smg: [680, 740, 430, 510], pistol: [960, 1100, 540, 590] }; // body from, to; head from, to
for (const w of cat.WEAPONS) {
  assert(js.includes(JSON.stringify(w).slice(0, 300)), w.id + ' the same in the bundle');
  const body = ms(w), head = ms(w, w.hs), b = BAND[w.cat]; if (process.argv[2]) console.log(w.id.padEnd(14), w.cat.padEnd(8), body | 0, head | 0);
  if (b) { assert(body >= b[0] && body <= b[1], `${w.id} body ${body | 0} ms`); assert(head >= b[2] && head <= b[3], `${w.id} head ${head | 0} ms`); assert(w.mag >= Math.ceil(200 / w.dmg), w.id + ' can kill with one magazine'); }
}
// The armour takes a hit wherever it lands, offline and on the host.
assert(js.includes('function hurtBot396(b,d){if(calm427())return;const soak=Math.min(b.ar||0,d);')); assert(read('src/hof-net-1.0.js').includes('const soak = Math.min(v.ar, d);'));
console.log('ttk 409 ok');
