// The black operator (v3.27): two weights of one model on one skeleton, plus runtime wiring.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8'),rigs=[];
for(const [name,min,max] of [['hof_operator_v327',9000,16000],['hof_operator_low_v327',3000,5500],['hof_reaper_v373',9000,20000],['hof_reaper_low_v373',3000,5500]]){
 const b=fs.readFileSync(path.join(__dirname,'../assets/models/operators/'+name+'.glb'));
 assert.equal(b.toString('utf8',0,4),'glTF');const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 assert.equal(j.skins.length,1);assert.equal(j.skins[0].joints.length,49);
 const names=new Set(j.nodes.map(n=>n.name));for(const n of ['Middle1R','WristR','UpperArmR','LowerArmR','WristL','UpperArmL','LowerArmL'])assert(names.has(n),'joint '+n);
 const clips=new Set(j.animations.map(a=>a.name));for(const n of ['Idle_Gun','Walk','Run','Run_Shoot'])assert(clips.has(n),'clip '+n);
 assert.equal(j.nodes.filter(n=>n.mesh!==undefined).length,1,'one body mesh');
 assert.deepEqual(j.materials.map(m=>m.name),['OP_Uniform','OP_Kit','operator_team_patch']);
 assert(!(j.images||[]).length,'no baked textures: skins supply them');
 const prim=j.meshes[0].primitives;assert(prim.every(p=>p.attributes.TEXCOORD_0!==undefined&&p.attributes.JOINTS_0!==undefined),'UVs for skins, skinned');
 const tris=prim.reduce((n,p)=>n+j.accessors[p.indices].count/3,0);assert(tris>min&&tris<max,name+' triangles: '+tris);
 assert(b.length<1.5e6,'asset stays light');assert(/CC-BY-4\.0/.test(j.asset.extras.license)&&/jeandiz/.test(j.asset.extras.author),'licence travels with the model');
 rigs.push(j.skins[0].joints.map(i=>j.nodes[i].name).join());
}
assert.equal(rigs[0],rigs[1],'both weights share the skeleton');
assert(/creditsOperator327.*Mateusz Woliński/.test(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')),'credited in Settings');
// Only ultra and epic on a desktop load the detailed one in a match; the lobby drops it on the low tier.
const pick=src.slice(src.indexOf('const OPERATOR_GLB327='),src.indexOf('const OPERATOR_SKINS320='));
const models=(quality,touchMode)=>vm.runInNewContext(pick+'[HOF_OPERATOR300,LOBBY_OPERATOR327].map(f=>/_low_/.test(f))',{lowTier309:false,touchMode,localStorage:{getItem:()=>JSON.stringify({quality})},JSON}).join();
assert.equal(models('ultra',false),'false,false');assert.equal(models('high',false),'true,false');assert.equal(models('epic',true),'true,false');assert.equal(models('low',false),'true,true');
for(const f of ['albedo_2k','normal_2k','orm_2k','albedo_1k','normal_1k','albedo_1kp','orm_1k'])assert(fs.existsSync(path.join(__dirname,'../assets/operators/v327',f+'.webp')),f);
for(const old of ['swat','harbor_operator_black_v121','hof_operator_v300','hof_operator_v310','hof_operator_v390'])assert(!fs.existsSync(path.join(__dirname,'../assets/models/operators/'+old+'.glb')),'old model removed: '+old);
for(const needle of ["isPickable=false;skinOperator320(meshes,skin);","root,swat:true","SWAT_JOINTS300","if(swat)skinOperator320(meshes)","operatorJoint(b.a,'Middle1R')","window.hofOperatorSkins=","OPERATOR_SKINS320"])assert(src.includes(needle),needle);
assert(!/kitOperator310|tintSwatUniform/.test(src),'old kit and tint removed');
for(const m of src.match(/assets\/operators\/[a-z_]+\.jpg/g)||[])assert(fs.existsSync(path.join(__dirname,'..',m)),'skin texture '+m);
console.log('PASS HOF operator asset contract and runtime wiring.');
