const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'src/aegis-1.9.5.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/aegis-1.9.5-hit.css'), 'utf8');
assert(html.includes('src/aegis-1.9.5.js?v=195'), 'index must load the new 1.9.5 runtime');
assert(html.includes('src/aegis-1.9.5-hit.css?v=195'), 'index must load the compact hit feedback stylesheet');
assert(js.includes('function spawnHitConfirmation('), 'world-space hit confirmation function must exist');
assert(js.includes('function advanceHitConfirmations('), 'hit confirmation animation must advance each frame');
assert(js.includes('advanceHitConfirmations(dt,playing&&!paused)'), 'render loop must update hit confirmation effects');
assert(js.includes('hitFxShown=false'), 'pellet weapons must show an effect on the first actual enemy hit');
assert(js.includes("if(character){spawnHitConfirmation(point,camo,n,headshot);return;}"), 'character impacts must bypass the old large smoke puff');
assert(!css.includes('conic-gradient'), 'large filled damage wedge must be removed');
assert(css.includes('width:clamp(68px,16vmin,108px)!important'), 'incoming damage indicator must remain compact');
for (const file of ['assets/textures/hof-hit/hit-burst.png','assets/textures/hof-hit/hit-core.png','src/aegis-1.9.4.css','assets/fonts/RobotoCondensed-Regular.ttf']) {
  assert(fs.existsSync(path.join(root, file)), `required asset missing: ${file}`);
}
console.log('PASS: 1.9.5 loads, old character smoke path is bypassed, compact world-space hit FX and damage chevron assets are present.');
