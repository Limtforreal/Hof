// Game modes: the ladder of guns, the zones of Hardpoint, who scores what, and old versions kept out of rooms they cannot play.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), R = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(R, 'src/aegis-2.4.6.js'), 'utf8'), net = fs.readFileSync(path.join(R, 'src/hof-net-1.0.js'), 'utf8'), ui = fs.readFileSync(path.join(R, 'src/hof-ui-2.5.0.js'), 'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(R, 'src/catalog.json'))), cut = (a, b) => js.slice(js.indexOf(a), js.indexOf(b, js.indexOf(a)));
const MODES = vm.runInNewContext(cut('const MATCH_MODES=', 'let selectedLobbyMode') + ';MATCH_MODES'), open = Object.values(MODES).filter((m) => m.available).map((m) => m.id);
assert.deepEqual([...open].sort(), ['gungame', 'hardpoint', 'rush', 'tdm']);
for (const id of open) { assert(new RegExp(`\\['${id}', '`).test(ui), id + ' can be chosen'); assert(new RegExp(`\\b${id}: \\[\\d+, \\d+\\]`).test(net), id + ' is played online'); }
assert.equal(+net.match(/gungame: \[\d+, (\d+)\]/)[1], MODES.gungame.score);

const me = { team: 'blue', name: 'ME' }, foe = { team: 'red' }, far = { team: 'red', net: { ai: false } }, bots = [foe, far];
const box = { Math, performance, catalog, playerCallsign: me, bots, matchRules: MODES.gungame, blue: 0, red: 0, hudToast233() {}, modules: { 'graphics.js': {} }, respawn: 0, health: 100, motion: { x: 0, z: 0 }, feet: 0, arabic356: () => false, elapsed: 0 };
vm.createContext(box); vm.runInContext(cut('const LADDER394=', '// A bot changes its gun') + cut('const ZONE394=', 'const ZONE_RGB394') + ';this.zones=l=>{zone394.list=l.map(p=>({p,own:"",fight:false,take:0}))};this.after=(t)=>{for(let i=0;i<Math.round(t/.15);i++)zone394.list.forEach(z=>hold394(z,.15));return zone394.list.map(look394).join()};Object.assign(this,{LADDER394,ZONE394,held394});', box);
// The ladder: real guns, each once, none that has to be won; its length is the score that wins.
assert.equal(new Set(box.LADDER394).size, MODES.gungame.score);
for (const id of box.LADDER394) { const w = catalog.WEAPONS.find((x) => x.id === id); assert(w && !w.wheel && !w.wonOnly, id); }
const kill = (by, team) => vm.runInContext('score394', box)(by, team), score = () => [box.blue, box.red];
kill(me, 'blue'); kill(me, 'blue'); kill(foe, 'red'); assert.deepEqual(score(), [2, 1], 'the best player of a team is its score');
kill(far, 'red'); assert.equal(far.net.next.weapon, box.LADDER394[1], 'another player comes back with the next gun');
kill(undefined, 'blue'); kill(foe, 'blue'); assert.deepEqual(score(), [2, 1], 'a fall or a team mate gives nothing');
me.rung = 40; kill(me, 'blue'); assert.equal(box.blue, 12);
box.matchRules = MODES.hardpoint; kill(me, 'blue'); assert.equal(box.blue, 12, 'kills do not score in Hardpoint');
box.matchRules = MODES.tdm; kill(undefined, 'red'); assert.equal(box.red, 2);
// Who holds the points.
foe.root = { position: { x: 30, y: 0, z: 30 } }; far.root = { position: { x: 10, y: 0, z: 11 } }; far.net.hidden = true; box.zones([[10, 10], [30, 30], [-20, 0]]);
assert.equal(box.after(.3), ',,', 'running through does not take a point'); assert.equal(box.after(2), ',red,'); assert.equal(box.held394('red'), 1);
box.motion.x = box.motion.z = 9; assert.equal(box.after(2), 'blue,red,', 'a hidden player does not count'); far.net.hidden = false; assert.equal(box.after(2), 'fight,red,'); assert.equal(box.held394('blue'), 0, 'nothing while they fight for it');
box.motion.x = 50; far.net.hidden = true; assert.equal(box.after(2), 'blue,red,', 'it stays with its team when nobody is there'); far.net.hidden = false; assert.equal(box.after(2), 'red,red,'); assert.equal(box.held394('red'), 2);
box.zones([[10, 10], [30, 30], [-20, 0]]); far.root.position.y = 2.6; assert.equal(box.after(2), ',red,', 'not from a roof');

// Every point is open ground; a set has the same way to go for both teams, and its points stand apart.
const modules = {}, w0 = js.indexOf("modules['world.js']="), src = js.slice(w0, js.indexOf('\n})();', w0) + 6);
for (const map of ['harbor', 'endgame']) {
  const m = { 'graphics.js': { MAP300: map } }; vm.runInNewContext(src, { modules: m, Math, Number, Float64Array, Int32Array, Set, localStorage: { getItem: () => map } }); const w = m['world.js'];
  if (map === 'endgame' && w.spawns.blue[0][0] !== 32) continue; // this build of the module takes its map from elsewhere
  const walk = (a, b) => { let d = 0, q = a; const r = w.path(a[0], a[1], b[0], b[1]); assert(r.length, map + ' ' + b); for (const p of r) { d += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; } return d; };
  for (const set of box.ZONE394[map]) { let bias = 0; assert.equal(set.length, 3); for (const z of set) {
    assert(!w.blocked(z[0], z[1], 0, .6), map + ' ' + z); assert(w.nodes.filter((n) => Math.hypot(n[0] - z[0], n[1] - z[1]) < box.ZONE394.r - .4).length >= 4, map + ' room for bots at ' + z);
    const t = ['blue', 'red'].map((c) => walk(w.spawns[c][1], z)); bias += t[0] - t[1]; for (const o of set) assert(o === z || Math.hypot(o[0] - z[0], o[1] - z[1]) > 14, `${map} ${o} ${z}`);
  } assert(Math.abs(bias) < 13, `${map} ${set}: ${bias}`); }
}

// Online: rooms with a new mode are not offered to an older game, and it is told to update if it has the code.
const host = net.slice(net.indexOf('const roomV ='), net.indexOf('const rules ='));
const v = vm.runInNewContext('const PROTO=3,game=()=>null,window={};' + host + ';({roomV,known})', { Object });
assert.deepEqual([v.roomV('harbor'), v.roomV('harborwinter'), v.roomV('harbor', 'gungame'), v.roomV('harborwinter', 'rush'), v.roomV('harbor', 'hardpoint')], [3, 4, 5, 5, 6]);
assert(v.known({ v: 6, mode: 'hardpoint', map: 'harbor' }) && !v.known({ v: 5, mode: 'later', map: 'harbor' }) && !v.known({ v: 5, mode: 'rush', map: 'harborwinter' }) && !v.known({ v: 7, mode: 'tdm' }) && !v.known({ v: 5, mode: 'hardpoint', map: 'harbor' }));
console.log('PASS game modes');
