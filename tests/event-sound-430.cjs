// The sound of the B-Day event (4.30): every part has its piece of music, all files are there and kept for offline play, a loop is long enough
// for its turn, and the short films open the town and the gun without anybody being hurt.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm'), root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const js = read('src/aegis-2.4.6.js'), all = JSON.parse(read('src/offline.json')).all, dir = 'assets/audio/event430/';
const SCORE = vm.runInNewContext(js.match(/const SCORE430=(\{.*?\});/)[1].replace(/^/, '(') + ')'), sounds = [...js.matchAll(/combatAudio\.event\('(\w+)'/g)].map((m) => m[1]);
assert(sounds.length > 15); let bytes = 0;
for (const f of [...new Set(sounds), ...Object.keys(SCORE).map((n) => 'm_' + n)]) { const p = dir + f + '.mp3'; assert(all.includes(p), p); bytes += fs.statSync(path.join(root, p)).size; }
assert(bytes < 4.5e6, 'light for a phone: ' + bytes); assert.equal(fs.readdirSync(path.join(root, dir)).length, all.filter((f) => f.startsWith(dir)).length);
for (const [name, [level, round, next]] of Object.entries(SCORE)) { assert(level > 0 && level <= 1); assert(next === '' || next in SCORE, name); if (round) assert(fs.statSync(path.join(root, dir, `m_${name}.mp3`)).size >= (round + .3) * 1e4, name + ' carries a bed on both sides of its turn (80 kbit/s)'); }
// Each part of the event asks for a piece that exists.
const want = js.match(/combatAudio\.score\(p===0\?air419\.film\?'(\w+)':'(\w+)':(\[.*?\])\[p\]/); for (const n of [want[1], want[2], ...JSON.parse(want[3].replace(/'/g, '"')).filter(Boolean)]) assert(n in SCORE, n);
// Nobody is hurt while the town or the gun is shown, and right after it they are.
const E = { FILM: { brief: 5.5 } }, calm = vm.runInNewContext(`(S,now)=>{const phase427=()=>S.p,elapsed=now,event427={S},EVENT427=E;${js.match(/brief427=\(\)=>\{.*?\},calm427=\(\)=>\{.*?\}(?=,)/)[0].replace(/^/, 'const ')};return calm427();}`, { E });
for (const p of [1, 2]) { assert(calm({ p, at: 100 }, 103)); assert(!calm({ p, at: 100 }, 106)); } assert(!calm({ p: 0, at: 0 }, 1)); assert(calm({ p: 3, at: 0 }, 99));
console.log('PASS the sound of the event');
