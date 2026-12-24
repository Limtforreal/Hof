const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert/strict'),path=require('path');
const root=path.resolve(__dirname,'..');
const js=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'src/aegis-1.9.4.css'),'utf8');
const deploy=js.slice(js.indexOf('async function deploy(){'),js.indexOf('\nfunction pause(){',js.indexOf('async function deploy(){')));
assert(!deploy.includes('await previewTask'),'Deploy must not wait for a pending gunsmith preview');
assert(deploy.includes('++loadSerial;'),'Deploy must invalidate stale preview setup');
assert(deploy.indexOf('await setupGun(false)')<deploy.indexOf('playing=true'),'Player weapon setup must finish before starting the match');
assert(deploy.indexOf('openCover360()')<deploy.indexOf('await setupKits342()')&&deploy.indexOf('underCover360(populateBotsInBackground())')<deploy.indexOf('startInput()'),'Weapons and bots load behind the cover, before the match runs');
assert(js.includes('async function populateBotsInBackground()'));
assert(js.includes('catch(error){console.warn(\'Operator \'+i+\' skipped; player match remains active.\',error);}'));
assert(js.includes('if(n!==loadSerial){built?.dispose?.();base?.dispose?.();fitRoot.dispose();'));
assert(js.includes('function makeFallbackWeapon('));
assert(js.includes('function assetWithTimeout('));
assert(js.includes("assetWithTimeout('assets/models/weapons/'+weaponFile370(w),fitRoot,12000)"));
assert(js.includes("assetWithTimeout('assets/models/hands/"));
assert(html.includes('src/'+__CUR.runtimeRef+''));
assert(/src\/aegis-1\.9\.4\.css\?v=\d+/.test(html));
assert(html.includes('id="matchCover" role="status"'));
// The tactical face is Barlow Condensed (SIL OFL), bundled locally in four weights.
for(const w of [400,500,600,700]){
  assert(css.includes('BarlowCondensed-'+w+'.woff2'),'tactical font weight '+w+' declared');
  assert(fs.existsSync(path.join(root,'assets/fonts/BarlowCondensed-'+w+'.woff2')),'tactical font weight '+w+' bundled');
}
assert(fs.existsSync(path.join(root,'assets/fonts/OFL_barlowcondensed.txt')),'Barlow Condensed licence bundled');
console.log('PASS deploy recovery: preview cancellation, match cover, weapon fallback, local tactical font.');
