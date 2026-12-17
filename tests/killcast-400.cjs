// 4.0: hit effects and the kill message follow the weapon's camo; plain weapons keep the standard look.
const fs = require('fs'), assert = require('assert'), root = __dirname + '/..';
const js = fs.readFileSync(root + '/src/aegis-2.4.6.js', 'utf8');
const html = fs.readFileSync(root + '/index.html', 'utf8');
const sw = fs.readFileSync(root + '/sw.js', 'utf8');
const css = fs.readFileSync(root + '/src/hof-killcast-4.0.css', 'utf8');
assert(html.includes('src/hof-killcast-4.0.css?v='), 'kill message stylesheet linked');
assert(sw.includes("'./src/hof-killcast-4.0.css?v="), 'kill message stylesheet precached');
assert(/function hitTintMaterial\(kind,theme\)\{\n if\(!theme\|\|theme==='original'\)return hitConfirmMaterial\(kind\);/.test(js), 'plain weapons keep the universal hit glow');
assert(js.includes("e.glow.material=hitTintMaterial('glow',camo)"), 'world hit glow tinted by camo');
assert(js.includes("camoPuff=character&&!!theme&&theme!=='original'"), 'enemy hit puff uses camo colours');
assert(js.includes("e.dataset.camo=fx?theme:''"), 'crosshair hit marker follows camo');
assert(js.includes("el.dataset.skin=mode==='death'?'death':kcSkin?'camo':'plain'"), 'kill message picks plain/camo/death');
assert(!js.includes('window.__kc'), 'no debug hook left behind');
for (const k of ['[data-skin="camo"] .kc-gun i', '[data-skin="camo"] .medal-banner', '[data-skin="death"]', 'prefers-reduced-motion'])
  assert(css.includes(k), 'css: ' + k);
console.log('Camo hit effects and kill message (4.0): PASS');
