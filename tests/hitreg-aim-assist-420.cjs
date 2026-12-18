// v420: shots reach enemies past collider lips/edges and see-through obstacles; aim assist is visible-only and optional.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../src/aegis-2.4.6.js', 'utf8'), html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const fn = src.slice(src.indexOf('function bulletPassesCover('), src.indexOf('// v420 aim assist'));
const ctx = { objects: [{ x: 0, z: 0, w: 2, d: .5, h: 1, kind: 'concrete', y: 0 }] }; vm.createContext(ctx); vm.runInContext(fn, ctx);
const hit = (x, y, z, name = 'collider', dist = 5) => ({ pickedPoint: { x, y, z }, pickedMesh: { name }, distance: dist });
assert(ctx.bulletPassesCover(hit(0, .9, .25), { distance: 9 }), 'top lip of low cover lets the shot through');
assert(!ctx.bulletPassesCover(hit(0, .5, .25), { distance: 9 }), 'the middle of the cover still stops it');
assert(ctx.bulletPassesCover(hit(.95, .5, .25), { distance: 9 }), 'side edge grazes');
assert(ctx.bulletPassesCover(hit(0, .5, .25, 'endgame chainlink'), { distance: 9 }), 'see-through fence');
assert(ctx.bulletPassesCover(hit(0, .5, .25, 'collider', 8.8), { distance: 9 }), "enemy's own cover within a hand's width");
assert(src.includes('if(hb?.hit&&hb.distance>hit.distance&&bulletPassesCover(hit,hb))hit=hb;'));
assert(src.includes("if(mg&&!scene.pickWithRay(ray,isEnemyHitbox)?.hit)ray.direction.copyFrom(mg.t);"), 'magnetism only when the ray misses');
assert(src.includes('aimAssistTarget(ads?4.2:2.6)') && src.includes('aimSees(b,o,p,d)'), 'pull targets visible enemies only');
assert(src.includes("*.002*mul*aimFrictionMul;"), 'look slowdown on target');
assert(html.includes('<select id="aimAssist"><option value="on">On</option><option value="off">Off</option></select>'));
assert(src.includes("'invertY','aimAssist'"), 'setting is saved');
assert(!src.includes('window.__aa'));
console.log('Hit registration and aim assist (4.2.0): PASS');
