// The HOF operator (human-proportioned soldier): asset contract plus runtime wiring.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path');
const file=path.join(__dirname,'../assets/models/operators/hof_operator_v310.glb'),b=fs.readFileSync(file);
assert.equal(b.toString('utf8',0,4),'glTF');const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
assert(j.skins.length>=1);assert.equal(j.skins[0].joints.length,49);
const names=new Set(j.nodes.map(n=>n.name));for(const n of ['Middle1R','WristR','UpperArmR','LowerArmR','WristL','UpperArmL','LowerArmL'])assert(names.has(n),'joint '+n);
const clips=new Set(j.animations.map(a=>a.name));for(const n of ['Idle_Gun','Walk','Run','Run_Shoot'])assert(clips.has(n),'clip '+n);
const meshNodes=j.nodes.filter(n=>n.mesh!==undefined);assert(meshNodes.length<=2,'body plus visor');
assert(j.materials.some(m=>m.name==='Swat'),'team-tintable uniform material');assert(j.images.length>=1,'textured soldier');
assert(b.length<2.2e6,'asset stays light');
for(const old of ['swat','harbor_operator_black_v121','hof_operator_v300'])assert(!fs.existsSync(path.join(__dirname,'../assets/models/operators/'+old+'.glb')),'old model removed: '+old);
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');assert(!/harbor_operator_|swat\.glb/.test(src),'no old operator fallbacks');
for(const needle of ["HOF_OPERATOR300='assets/models/operators/hof_operator_v310.glb'","tintSwatUniform(model.a.meshes,team)","model.swat=true","SWAT_JOINTS300","tintSwatUniform(meshes,'blue')","operatorJoint(b.a,'Middle1R')","function kitOperator310(","kitOperator310(model,team)","if(swat)kitOperator310(model,'blue')"])assert(src.includes(needle),needle);
console.log('PASS HOF operator asset contract and runtime wiring.');
