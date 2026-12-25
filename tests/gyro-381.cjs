// Gyroscope aiming: turning the phone turns the view the same way, in both landscape directions, on iOS and Android gravity signs.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'src/aegis-2.4.6.js'), 'utf8'), modules = {};
const a = src.indexOf("modules['gyro.js']="), z = src.indexOf('\n})();', a) + 6; assert(a > 0); vm.runInNewContext(src.slice(a, z), { modules, Math });
const { turn } = modules['gyro.js'], near = (x, y) => assert(Math.abs(x - y) < 1e-3, `${x} is not ${y}`), rad = Math.PI / 180;
// Screen axes written in the phone's own axes: angle 90 has the phone's top on the left, 270 on the right.
const AXES = { 0: [[1, 0, 0], [0, 1, 0]], 90: [[0, -1, 0], [1, 0, 0]], 270: [[0, 1, 0], [-1, 0, 0]], 180: [[-1, 0, 0], [0, -1, 0]] }, out = [0, 0, 1];
const add = (...v) => [0, 1, 2].map((i) => v.reduce((s, [k, q]) => s + k * q[i], 0));
for (const angle of [0, 90, 180, 270]) for (const sign of [1, -1]) {
  const [right, up] = AXES[angle], rate = (v) => ({ alpha: v[0], beta: v[1], gamma: v[2] }), grav = (v) => ({ x: v[0] * 9.8 * sign, y: v[1] * 9.8 * sign, z: v[2] * 9.8 * sign });
  const st = {}, held = grav(up);
  let t = turn(st, rate(add([40, up])), held, angle); near(t.yaw, 40 * rad); near(t.pitch, 0);             // turned left: view goes left
  t = turn(st, rate(add([30, right])), held, angle); near(t.pitch, 30 * rad); near(t.yaw, 0);              // tipped back: view goes up
  t = turn(st, rate(add([25, out])), held, angle); near(t.yaw, 0); near(t.pitch, 0);                       // rolled like a wheel: nothing
  // Held low with the screen tipped 40 degrees up: turning the body still turns the view one to one.
  const c = Math.cos(40 * rad), s = Math.sin(40 * rad), vertical = add([c, up], [s, out]);
  near(turn(st, rate(add([-50, vertical])), grav(vertical), angle).yaw, -50 * rad);
  // Lying down, the screen facing the floor: still the same way.
  const over = add([.5, up], [-Math.sqrt(.75), out]); assert(turn(st, rate(add([50, over])), grav(over), angle).yaw > 40 * rad);
  near(turn({}, rate(add([40, up])), null, angle).yaw, 40 * rad);                                          // no accelerometer
  assert(Math.abs(turn(st, rate(add([.3, up])), held, angle).yaw) < .1 * rad, 'a still hand hardly moves the view');
}
const slow = turn({}, { alpha: 0, beta: 1.5, gamma: 0 }, null, 0).yaw; near(slow, 1.5 * rad);                 // a slow, careful aim is not held back
console.log('gyro-381: mapping, tilt, both gravity signs and tremble passed');
