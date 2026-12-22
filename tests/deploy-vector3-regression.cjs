const __CUR=require('./current-build.cjs');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '../src/'+__CUR.runtimeFile+''), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
assert(source.includes('const asVector3='), 'Vector3 conversion helper must exist');
assert(source.includes('const muzzlePosition=asVector3(tipInRig);'), 'Muzzle position must use safe Vector3 conversion');
assert(!source.includes('vec(...tipInRig)'), 'Do not spread a Babylon Vector3 (it is not iterable)');
assert(html.includes('src/'+__CUR.runtimeRef+''), 'HTML must load the fixed runtime');
assert(/src\/aegis-1\.9\.4\.css\?v=\d+/.test(html), 'HTML must load the matching tactical font stylesheet');
assert(source.includes('await setupGun(false)'), 'Deploy must still set up the player weapon');
assert(source.includes('playing=true'), 'Deploy must still start the match');
assert(source.includes("document.body.classList.add('deploy-failed')"), 'Mobile lobby must expose deploy failure details');
assert(fs.readFileSync(path.join(__dirname, '../src/aegis-1.9.4.css'), 'utf8').includes('body.deploy-failed:not(.playing) #play #message'), 'Failure message must be visible on mobile');
const helper = source.match(/const asVector3=.*?;(?=\n)/)?.[0];
assert(helper, 'Could not locate asVector3 helper');
class Vector3 { constructor(x, y, z) { this.x=x; this.y=y; this.z=z; } }
const context = { B: { Vector3 }, ArrayBuffer };
vm.runInNewContext(`${helper}; globalThis.convert=asVector3;`, context);
for (const [input, expected] of [
  [{x:1,y:2,z:3}, [1,2,3]],
  [[4,5,6], [4,5,6]],
  [new Float32Array([7,8,9]), [7,8,9]],
]) {
  const out = context.convert(input);
  assert.deepEqual([out.x,out.y,out.z], expected);
}
console.log('PASS: Babylon Vector3, arrays and typed arrays convert safely; Gunsmith preview and Deploy no longer spread a Vector3.');
