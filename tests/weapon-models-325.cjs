// Weapon models: every file the live catalogue names exists, the far-view copy bots carry stays light, both catalogues
// agree, and each CC BY model is credited.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src',__CUR.runtimeFile),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const tag='async function boot(){catalog=',live=JSON.parse(src.slice(src.indexOf(tag)+tag.length,src.indexOf("};options('weapon',catalog.WEAPONS.filter")+1));
const mirror=new Map(JSON.parse(fs.readFileSync(path.join(root,'src/catalog.json'),'utf8')).WEAPONS.map(w=>[w.id,w]));
const read=f=>{const b=fs.readFileSync(path.join(root,'assets/models/weapons',f)),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));return {j,size:b.length,base:j.nodes.filter(n=>n.mesh!=null&&!/_advanced$/.test(n.name)).flatMap(n=>j.meshes[n.mesh].primitives).reduce((n,p)=>n+j.accessors[p.indices].count/3,0),tris:j.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices].count/3,0)};};
let n=0;for(const w of live.WEAPONS){const full=read(w.file);
 assert.equal(mirror.get(w.id).file,w.file,w.id+' catalogues disagree');assert.equal(mirror.get(w.id).lod,w.lod,w.id);
 const lod=read(w.lod);assert(lod.tris<=7000&&lod.size<420e3,w.id+' far view: '+lod.tris+' triangles, '+lod.size+' bytes');
 assert(full.size<1.3e6,w.id+' '+full.size+' bytes');
 if(/_v430/.test(w.file)){assert(full.base<=13500&&full.tris<=(full.base<full.tris?19000:13000),w.id+' '+full.tris+' triangles');const e=full.j.asset.extras;assert(w.id==='ak47'||/^CC-BY-4/.test(e.license)&&html.includes(e.source),w.id+' is not credited');}
 assert(fs.existsSync(path.join(root,'assets/ui/weapon_icons400',w.id+'.png')));n++;}
// Fold-up sights and carry handles make room for an optic; bots load the light copy.
assert(src.includes("if(/_irons/.test(m.name||''))m.setEnabled(false)")&&src.includes("weaponFile370(w,up359(b,w.id),true)"));
// A gun whose Advanced form is a model of its own: level 1 keeps the plain one, near and far, and both forms exist and are kept offline.
const fileOf=new Function('level359','return '+src.match(/const weaponFile370=(.*);/)[1])({stg_solstice:1,venomous_hole:1,ak47:3}),offline=fs.readFileSync(path.join(root,'src/offline.json'),'utf8');
for(const w of live.WEAPONS){if(!w.adv){assert.equal(fileOf(w,3),w.file);continue;}const top=w.max?'_max':'_adv';assert.deepEqual([fileOf(w),fileOf(w,2),fileOf(w,3),fileOf(w,1,true),fileOf(w,2,true),fileOf(w,3,true)],['_v430','_adv_v430',top+'_v430','_lod','_adv_lod',top+'_lod'].map(e=>w.id+e+'.glb'));
 for(const far of [false,true])for(const lv of [2,3]){const f=fileOf(w,lv,far),r=read(f);assert(r.tris<=(far?7000:19000)&&r.size<(far?420e3:1.3e6),f);assert(offline.includes('weapons/'+f+'?'),f+' offline');}n++;}
console.log('PASS '+n+' weapon models, far-view copies and credits');
