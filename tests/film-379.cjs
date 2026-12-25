// The logo film at the start: it never holds the game up, plays once per opening, and is there without internet.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const root = path.resolve(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const gate = read('src/hof-gate-1.0.js'), file = 'assets/ui/intro_v379.mp4';
assert.ok(gate.includes(file) && read('src/offline.json').includes(`"${file}"`) && /\|mp4\|/.test(read('sw.js')));
assert.ok(fs.statSync(path.join(root, file)).size < 700e3, 'small enough for a phone line');
assert.match(gate, /clearInterval\(tipTimer\); await film;/, 'the start screen and the menus come after it');

const src = gate.match(/ {2}const film = \(\(\) => \{[\s\S]*?\n {2}\}\)\(\);\n {2}function playFilm[\s\S]*?\n {2}\}\n/)[0];
// One opening of the game with a clock of its own. bytes: when the file is there (ms); play(v): what the browser answers.
async function open({ bytes = 50, play = async () => {}, saved = {}, store = {}, portrait = 0, ok = true } = {}) {
  let now = 0, id = 0; const jobs = new Map(), log = { plays: 0 };
  const setTimeout = (f, ms) => { jobs.set(++id, [now + ms, f]); return id; };
  const node = () => ({ style: {}, on: {}, addEventListener(e, f) { this.on[e] = f; }, prepend() {}, remove() { log.removed = now; }, lastChild: {}, pause() {} });
  const video = Object.assign(node(), { play() { log.plays++; log.muted = video.muted; return play(video); } }), box = node();
  const env = { get: () => JSON.stringify(saved), sessionStorage: { getItem: (k) => store[k], setItem: (k, v) => { store[k] = v; } }, navigator: {},
    matchMedia: (q) => (q.includes('landscape') ? { get matches() { return now >= portrait; } } : { matches: false }),
    document: { createElement: (t) => (t === 'video' ? video : box) }, root: { append() {} }, show() {}, L: () => '', URL: { createObjectURL: () => 'blob:1', revokeObjectURL() {} },
    addEventListener(e, f) { log.key = f; }, removeEventListener() {}, setTimeout, clearTimeout: (i) => jobs.delete(i), wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    fetch: () => new Promise((r) => setTimeout(() => r({ ok, status: 404, blob: async () => ({}) }), bytes)), Number, Math, JSON, Promise, Error };
  const film = vm.runInNewContext(`${src};film`, env);
  if (!film) return { shown: false };
  film.then(() => { log.over = now; });
  const run = async (to) => { for (;;) { for (let i = 0; i < 12; i++) await null; const next = [...jobs].sort((a, b) => a[1][0] - b[1][0])[0]; if (!next || next[1][0] > to) break; jobs.delete(next[0]); now = next[1][0]; next[1][1](); } now = to; for (let i = 0; i < 12; i++) await null; };
  return { shown: true, log, video, box, run };
}
const noSound = async (v) => { if (!v.muted) throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); };
(async () => {
  let f = await open(); await f.run(4550); assert.equal(f.log.over, undefined); f.video.onended(); await f.run(5000); assert.equal(f.log.over, 4550); assert.equal(f.log.muted, false);
  f = await open(); await f.run(900); f.box.on.click(); await f.run(1300); assert.equal(f.log.over, 900, 'a touch'); assert.equal(f.log.removed, 1220);
  f = await open(); await f.run(900); f.log.key({ preventDefault() {}, stopPropagation() {} }); await f.run(1300); assert.equal(f.log.over, 900, 'a key');
  f = await open({ play: noSound }); await f.run(1000); assert.deepEqual([f.log.plays, f.log.muted, f.log.over], [2, true, undefined], 'no sound before a touch: silent');
  f = await open({ play: async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); } }); await f.run(1000); assert.equal(f.log.over, 50, 'low power mode refuses even a silent one');
  f = await open({ bytes: 4000 }); await f.run(9000); assert.equal(f.log.over, 1600, 'a slow line'); assert.equal(f.log.plays, 0, 'nothing plays behind the menus later');
  f = await open({ ok: false }); await f.run(1000); assert.equal(f.log.over, 50, 'no file');
  f = await open(); await f.run(9000); assert.equal(f.log.over, 6550, 'stuck');
  f = await open({ portrait: 20000 }); await f.run(19000); assert.equal(f.log.plays, 0); await f.run(20200); assert.equal(f.log.plays, 1, 'starts when the phone is turned'); assert.equal(f.log.over, undefined);
  const store = {}; assert.equal((await open({ store })).shown, true); assert.equal((await open({ store })).shown, false, 'once per opening');
  assert.equal((await open({ saved: { reducedMotion: 'on' } })).shown, false);
  f = await open({ saved: { volume: '0' } }); await f.run(500); assert.equal(f.log.muted, true, 'the game is silenced');
  console.log('film-379 ok');
})().catch((e) => { console.error(e); process.exit(1); });
