// Peek: the head leans out but never into a wall, moves the same at any frame rate and never swings past the end; others see it and
// can hit it. The red line round an enemy keeps its width on the screen.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), game = read('src/aegis-2.4.6.js'), html = read('index.html');
const cut = (a, b) => { const i = game.indexOf(a), j = game.indexOf(b, i); assert(i >= 0 && j > i, a); return game.slice(i, j); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wall = { x: Infinity };
const box = vm.createContext({ Math, Object, Set, clamp, keys: new Set(), touchPeek: 0, yaw: 0, feet: 0, cam: { position: { x: 0, y: 0, z: 0 }, fov: 1 },
  motion: { x: 0, z: 0, ground: true, slide: 0 }, blocked: (x, z, y, r) => x + r > wall.x, engine: { getRenderHeight: () => box.height }, height: 1080,
  B: { Vector3: { Distance: (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) } } });
vm.runInContext(cut('const PEEK363=', '// Touch and mouse are independent') + cut('const RIM363=', '// Only the far side') + ';globalThis.P=PEEK363;globalThis.R=RIM363;', box);

const lean = (seconds, fps, each) => { let k = 0; for (let i = 0; i < seconds * fps; i++) { Object.assign(box.cam.position, { x: 0, y: 1.65, z: 0 }); k = box.advancePeek363(1 / fps, 1.65); each?.(k); } return k; };
const fresh = () => { box.motion = { x: 0, z: 0, ground: true, slide: 0 }; box.touchPeek = 0; box.keys.clear(); };
const quarter = [15, 30, 60, 144].map((fps) => { fresh(); box.keys.add('KeyE'); return lean(.2, fps); });
for (const k of quarter) assert(Math.abs(k - quarter[2]) < .04, 'same speed at any frame rate ' + quarter);
fresh(); box.keys.add('KeyE'); assert.equal(lean(1, 60, (k) => assert(k <= 1.0001)), 1); assert(Math.abs(box.cam.position.x - box.P.out) < 1e-6, 'E leans right'); box.keys.clear(); assert.equal(lean(1, 60), 0);
fresh(); box.touchPeek = -1; assert.equal(lean(1, 60), -1); assert(box.cam.position.x < -.4, 'left button leans left');
box.motion.sprinting = true; assert.equal(lean(1, 60), 0); assert.equal(box.touchPeek, 0, 'a sprint ends the peek');
for (const at of [.2, .35, .5, .6]) { fresh(); wall.x = at; box.touchPeek = 1; lean(1, 60, () => assert(box.cam.position.x + .13 <= at, 'inside the wall at ' + at)); }

// Online: two spare bits, the hit box leans with the body, bots aim at the head that is out.
assert(/motion\.peek<-\.3\?256:motion\.peek>\.3\?512:0/.test(game) && /st\.f&256\?-1:st\.f&512\?1:0/.test(game));
assert(game.includes('b.body.rotation.z=tilt') && game.includes('offer(e,e.aim363||e.root.position,false)'));

// Outline: about the same share of the screen from 5 to 30 m, never thinner than a pixel, never a thick blob.
const width = (d, h, fov = 1) => { box.height = h; box.cam.fov = fov; Object.assign(box.cam.position, { x: 0, y: 0, z: d }); const m = {}; box.rimWidth363({ rim363: [m], root: { position: { x: 0, y: 0, z: 0 } } }); return { m: m.outlineWidth, px: m.outlineWidth * h / (2 * d * Math.tan(fov / 2)) }; };
for (const d of [5, 15, 30]) { const w = width(d, 1080); assert(w.px > 2 && w.px < 3.2, d + ' m: ' + w.px); assert(width(d, 1080, .3).px > 2, 'through a scope'); }
assert(width(6, 240).px >= 1); for (const d of [5, 60, 200]) assert(width(d, 240).m <= box.R.max);

for (const id of ['touchPeekL', 'touchPeekR']) { assert(html.includes(`id="${id}"`)); assert(read('src/hof-hudedit-1.0.js').includes(id)); assert(read('src/hof-ui-2.5.0.css').includes('#' + id)); }
// Leaning right tips the head to the right: the world's right side goes up on the screen (down when leaning left). The engine's camera answers, not a sign in the source.
{
  const B = require('../vendor/babylon.js'), scene = new B.Scene(new B.NullEngine()), cam = new B.UniversalCamera('c', B.Vector3.Zero(), scene);
  assert(game.includes('scene.useRightHandedSystem=true')); scene.useRightHandedSystem = true;
  const roll = game.match(/cam\.rotation\.z=(p\.roll.*?damageKick\*.*?\));/)[1];
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) { // every frame, as in the game: look first (syncCamera), then roll
      cam.rotationQuaternion = null; cam.setTarget(cam.position.add(new B.Vector3(0, 0, -1)));
      cam.rotation.z = vm.runInNewContext(roll, { p: { roll: 0 }, motion: { ads: 0 }, peek363: side, PEEK363: box.P, $: () => ({ value: 'off' }), damageKick: 0, damageAngle: 0, f: { rz: 0 } });
      const right = B.Vector3.TransformNormal(B.Axis.X, cam.getViewMatrix(true));
      assert(right.y * side > .1, `leaning ${side > 0 ? 'right' : 'left'} tips the view the other way: ${right.y}`);
    }
  }
}
console.log('peek and outline 363 ok');
