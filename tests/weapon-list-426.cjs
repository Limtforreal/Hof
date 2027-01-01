// The weapon list: it may never read a kept catalogue of another version (a new gun was missing from it), and the plain rifle of the venom wheel gun is in it for everybody.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),at=f=>path.join(__dirname,'..',f),read=f=>fs.readFileSync(at(f),'utf8');
const ui=read('src/hof-ui-2.5.0.js'),sw=read('sw.js'),v=read('index.html').match(/aegis-2\.4\.6\.js\?v=(\d+)/)[1],cat=JSON.parse(read('src/catalog.json')),src=read('src/aegis-2.4.6.js');
assert(ui.includes(`fetch('src/catalog.json?v=${v}')`)&&sw.includes(`'./src/catalog.json?v=${v}'`),'the list asks for the catalogue of this version');
const plain=cat.WEAPONS.find(w=>w.id==='valk9'),venom=cat.WEAPONS.find(w=>w.id==='venomous_hole');assert(plain&&!plain.wheel&&venom.wheel==='venom');
for(const k of ['dmg','rpm','mag','rng','hs'])assert.equal(plain[k],venom[k],'the wheel gun looks better, it does not shoot better: '+k);
for(const f of [plain.img,'assets/models/weapons/'+plain.file,'assets/models/weapons/'+plain.lod])assert(fs.existsSync(at(f))&&read('src/offline.json').includes(f),f);
assert.equal(src.split(/["']?valk9["']?:/).length,src.split(/["']?venomous_hole["']?:(?!id)/).length-3,'every table that knows the one knows the other (but levels, tracer and kill line)');
console.log('PASS weapon list');
