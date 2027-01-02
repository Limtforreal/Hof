// 3.2.9: every attachment has a transparent picture of its own model, and every rear grip has a place on its weapon.
const fs=require('fs'),path=require('path'),assert=require('assert'),R=path.join(__dirname,'..');
const src=fs.readFileSync(R+'/src/aegis-2.4.6.js','utf8'),noir=fs.readFileSync(R+'/src/hof-noir-5.0.js','utf8');
const from=src.indexOf('catalog={"WEAPONS"')+8;let depth=0,end=from,str=false;
do{const c=src[end];if(str){if(c==='\\')end++;else if(c==='"')str=false;}else if(c==='"')str=true;else if(c==='{')depth++;else if(c==='}')depth--;end++;}while(depth);
const catalog=JSON.parse(src.slice(from,end));
const ids=[...catalog.SCOPES,...['muzzle','underbarrel','laser','grip','mag','charm'].flatMap(s=>catalog.ATTACHMENTS[s])].map(a=>a.id).filter(id=>id!=='none'&&id!=='iron_sight');
assert.ok(noir.includes("value === 'dragon_4x' ? 'optic_3x' : value"),'the dragon scope mounts the 3x model');
let bytes=0;
for(const id of ids.filter(id=>id!=='dragon_4x')){
 const b=fs.readFileSync(`${R}/assets/ui/attachments/${id}.webp`);bytes+=b.length;
 assert.equal(b.toString('latin1',8,16),'WEBPVP8X',id);assert.ok(b[20]&0x10,id+' has transparency');
}
assert.ok(bytes<220e3,'the pictures stay light: '+bytes);
const wraps=new Function('return '+src.match(/const GRIP_WRAPS=(\{[\s\S]*?\n\});/)[1])();
for(const w of catalog.WEAPONS)if(w.id!=='minigun'){
 const o=wraps[w.id];assert.ok(o,w.id+' has a grip outline');
 o.forEach((a,i)=>{const b=o[(i+1)%o.length],c=o[(i+2)%o.length];assert.ok((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])>0,w.id+' outline is convex and wound the right way');});
}
// 3.3.6: every sight has its model, and the game aims through the window the model was built with.
const files=new Function('return '+src.match(/const OPTIC_FILES=(\{.*?\});/)[1])(),geo=JSON.parse(src.match(/const OPTIC_GEOMETRY=(\{.*?\});/)[1]),built=require('../tools/weapons_v370/optics.json');
for(const s of catalog.SCOPES)if(s.id!=='iron_sight'){
 const k=files[s.id].replace('.glb','');assert.ok(fs.existsSync(`${R}/assets/models/${/reflex|t3/.test(k)?'optics/v370':'attachments/v433'}/${k}.glb`),s.id+' model');if(!/reflex|t3/.test(k))assert.ok(geo[k],k+' has the sight line of its real model');
 if(/reflex|t3/.test(k))for(const f of ['centerY','rearZ','clearHeight'])assert.equal(geo[k][f],built[k][f],k+' '+f);
}
console.log('PASS '+ids.length+' attachments have transparent pictures, '+Object.keys(wraps).length+' weapons have a rear grip outline');
