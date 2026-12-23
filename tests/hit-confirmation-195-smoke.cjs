const __CUR=require('./current-build.cjs');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'src/'+__CUR.runtimeFile+''), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/aegis-1.9.7-hit.css'), 'utf8');
assert(html.includes('src/'+__CUR.runtimeRef+''), 'index must load the new 1.9.5 runtime');
assert(html.includes('src/aegis-1.9.7-hit.css?v=197'), 'index must load the compact hit feedback stylesheet');
assert(js.includes('advanceTracers(dt,playing&&!paused);advanceHitFx344(dt,playing&&!paused)'), 'render loop must update the hit effects, after the tracers they are drawn with');
assert(js.includes('if(!hitFxShown.has(b)){addImpact('), 'pellet weapons show one effect per enemy actually hit');
assert(!css.includes('conic-gradient'), 'large filled damage wedge must be removed');
assert(css.includes('width:clamp(68px,16vmin,108px)!important'), 'incoming damage indicator must remain compact');
for (const file of ['src/aegis-1.9.4.css','assets/fonts/BarlowCondensed-400.woff2']) {
  assert(fs.existsSync(path.join(root, file)), `required asset missing: ${file}`);
}
console.log('PASS: 1.9.5 loads, world-space hit FX run in the frame loop and damage chevron assets are present.');
