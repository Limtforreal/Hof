// 4.4 public release hygiene: no admin upload endpoint, the 3D engine ships with the game, original names only,
// and a credits page that lists every third-party licence the build relies on.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),sw=read('sw.js'),catalog=JSON.parse(read('src/catalog.json')),runtime=read('src/'+require('./current-build.cjs').runtimeFile);
let n=0;
assert(!fs.existsSync(path.join(root,'api/update.js'))&&!fs.existsSync(path.join(root,'update.html')),'no update center in the public build');n++;
assert(!/"functions"/.test(read('vercel.json')),'no serverless functions are deployed');n++;
for(const f of ['vendor/babylon.js','vendor/babylonjs.loaders.min.js','vendor/BABYLON_LICENSE_APACHE_2.0.md'])assert(fs.existsSync(path.join(root,f)),f+' bundled');n++;
assert(runtime.includes("dependency('vendor/babylon.js',"),'local engine is tried first');n++;
const banned=/Honey Badger|SCAR-L|Godzilla|GODZILLA|Beretta|Colt |SOCOM|Benelli|Remington|Minigun|SPAS-12|FTAC|Sleight of Hand|Monolithic|Warzone/;
for(const w of catalog.WEAPONS)assert(!banned.test(w.name+' '+(w.ar||'')),'original weapon name: '+w.name);
for(const s of catalog.SKINS)assert(!banned.test(JSON.stringify(s)),'original camo text: '+s.id);
for(const list of Object.values(catalog.ATTACHMENTS))for(const a of list)assert(!banned.test(a.name),'original attachment name: '+a.name);
assert(!banned.test(runtime),'runtime carries no branded names');n+=4;
assert.equal(new Set(catalog.WEAPONS.map(w=>w.name)).size,catalog.WEAPONS.length,'weapon names are unique');n++;
assert(html.includes('data-setting-tab="credits"')&&html.includes('data-setting-page="credits"'),'credits tab');
for(const k of ['Babylon.js','Poly Haven','ambientCG','Free Firearm Sound Library','Effekseer','FidelityFX','Barlow','Cinzel'])assert(html.includes(k),'credits list '+k);n+=2;
for(const f of ['aegis-persistence-236.js','aegis-persistence-240.js','hof-mw2019-ui-1.5.js','hof-hub-1.5.4.js'])assert(!fs.existsSync(path.join(root,'src',f)),'stale '+f+' removed');n++;
for(const m of sw.matchAll(/'\.\/(src\/[^'?]+)/g))assert(fs.existsSync(path.join(root,m[1])),'service worker shell file exists: '+m[1]);n++;
assert(runtime.includes("if(/\\.jpe?g$/i.test(name))files.add('assets/textures/alpha114/camos/'+name);"),'camo warmup asks only for files that exist');n++;
console.log(`PASS ${n} release hygiene checks: no admin endpoint, bundled engine, original names, credits, clean shell.`);
