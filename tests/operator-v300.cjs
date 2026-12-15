// The HOF operator (human-proportioned soldier): asset contract plus runtime wiring.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path');
const file=path.join(__dirname,'../assets/models/operators/hof_operator_v300.glb'),b=fs.readFileSync(file);
assert.equal(b.toString('utf8',0,4),'glTF');const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
assert.equal(j.skins.length,1,'one shared skin');assert.equal(j.skins[0].joints.length,62);
const names=new Set(j.nodes.map(n=>n.name));for(const n of ['Middle1R','WristR','UpperArmR','LowerArmR','WristL','UpperArmL','LowerArmL'])assert(names.has(n),'joint '+n);
const clips=new Set(j.animations.map(a=>a.name));for(const n of ['Idle_Gun','Walk','Run','Run_Shoot'])assert(clips.has(n),'clip '+n);
const meshNodes=j.nodes.filter(n=>n.mesh!==undefined);assert.equal(meshNodes.length,1,'single skinned mesh node (one draw group per operator)');assert(j.meshes[meshNodes[0].mesh].primitives.length<=4);
assert(j.materials.some(m=>m.name==='Swat'),'team-tintable uniform material');assert(!j.materials.some(m=>/DarkBrown|^Grey$/.test(m.name)),'stock pistol prop removed');
assert(b.length<2.2e6,'asset stays light');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
for(const needle of ["HOF_OPERATOR300='assets/models/operators/hof_operator_v300.glb'","tintSwatUniform(model.a.meshes,team)","model.swat=true","operator')==='harbor'","SWAT_JOINTS300","tintSwatUniform(meshes,'blue')","operatorJoint(b.a,'Middle1R')"])assert(src.includes(needle),needle);
console.log('PASS HOF operator asset contract and runtime wiring.');
