// Weak devices: the low preset keeps small textures and one-texture props, props stay light, and Latin text never falls to
// the Arabic face's fallback.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),src=read('src/'+__CUR.runtimeFile);
// Operator textures follow the saved quality, and every size exists.
const texLine=src.match(/const OPERATOR_TEX390=.*\n/)[0];
const size=(quality,lowTier309,touchMode)=>vm.runInNewContext(texLine+'OPERATOR_TEX390',{lowTier309,touchMode,localStorage:{getItem:()=>quality?JSON.stringify({quality}):null},JSON});
assert.equal(size('low',false,false),'1k');assert.equal(size('',true,true),'1k');assert.equal(size('epic',false,true),'2k');assert.equal(size('epic',false,false),'4k');assert.equal(size('high',false,false),'2k');
for(const k of ['1k','2k','4k'])for(const n of ['uniform_albedo','uniform_normal'])assert(fs.existsSync(path.join(root,'assets/operators/v390',n+'_'+k+'.jpg')),n+k);
// Every bot camo has its half-size sheet.
const camos=fs.readdirSync(path.join(root,'assets/textures/camos370')).filter(f=>f.endsWith('.webp'));
for(const c of camos)assert(fs.existsSync(path.join(root,'assets/textures/camos370/lo',c)),c+' has no small sheet');
// A cheap prop keeps its colour map and frees the rest.
const i=src.indexOf('function cheapProp324'),cut=src.slice(i,src.indexOf('\n}',i)+2);
const freed=[],tex=n=>({n,dispose(){freed.push(n);}});
class Mat{constructor(n){this.name=n;}}
const B={StandardMaterial:Mat,Color3:{White:()=>'w',Black:()=>'k'}},mesh={getScene:()=>0,material:{name:'p',albedoTexture:tex('colour'),bumpTexture:tex('normal'),metallicTexture:tex('orm'),dispose(){freed.push('material');}}};
vm.runInNewContext(cut+';cheapProp324(B,mesh)',{B,mesh});
assert.equal(mesh.material.diffuseTexture.n,'colour');assert.deepEqual(freed.sort(),['material','normal','orm']);
// No single prop goes back above the triangle budget.
for(const d of ['endgame','harbor3','lamps'])for(const f of fs.readdirSync(path.join(root,'assets/models',d)).filter(f=>f.endsWith('.glb'))){
 const b=fs.readFileSync(path.join(root,'assets/models',d,f)),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
 const t=g.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+g.accessors[p.indices].count/3,0);if(/^nature_/.test(f)){for(const m of g.meshes.filter(m=>/_lo$/.test(m.name)))assert(g.accessors[m.primitives[0].indices].count/3<900,m.name+' is the light plant');continue;}assert(t<=(f==='tank_v402.glb'?7000:4200)/* one tank, the landmark of End Game */,f+' '+t+' triangles');
 // Babylon draws the whole scene a second time for one transmissive material.
 assert(!(g.extensionsUsed||[]).includes('KHR_materials_transmission'),f+' is transmissive');}
// Fonts: per family, each Arabic weight range has a Latin twin.
const faces=(read('src/aegis-1.9.4.css')+read('src/hof-noir-5.0.css')).match(/@font-face\s*\{[^}]*\}/g).map(f=>({fam:f.match(/family:\s*"([^"]+)"/)[1],w:f.match(/font-weight:\s*([\d ]+)/)[1].trim(),ar:/unicode-range/.test(f)}));
for(const f of faces.filter(f=>f.ar))assert(faces.some(l=>!l.ar&&l.fam===f.fam&&l.w===f.w),f.fam+' '+f.w+' sends Latin text to a fallback font');
console.log('PASS weak devices: '+camos.length+' small camos, light props, fonts');
