const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/aegis-2.3.0.js'),'utf8');
const ctx={touchMode:true,perfLegacy224:false,B:{VertexBuffer:{MatricesWeightsKind:'weights',MatricesWeightsExtraKind:'extra'}},console};vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('const skinStats224='),src.indexOf('async function asset(file,parent)'))+';globalThis.stats=skinStats224;',ctx);
assert.equal(ctx.requiredSkinSlots224([1,0,0,0],null,1),1);
assert.equal(ctx.requiredSkinSlots224([.5,0,0,.5],null,1),4);
assert.equal(ctx.requiredSkinSlots224([.5,0,0,0],[0,0,0,.5],1),8);
assert.equal(ctx.requiredSkinSlots224([.5,0,0,0],null,1),null);
assert.equal(ctx.requiredSkinSlots224([1,0,0,0],null,2),null);
assert.equal(ctx.requiredSkinSlots224([1,0,NaN,0],null,1),null);
assert.equal(ctx.canUseUniformBones224(19,256),true);assert.equal(ctx.canUseUniformBones224(25,1024),false);assert.equal(ctx.canUseUniformBones224(19,128),false);
function loadGlb(file){const data=fs.readFileSync(file),jl=data.readUInt32LE(12),j=JSON.parse(data.subarray(20,20+jl).toString()),bin=data.subarray(28+jl);return {j,bin};}
function readWeights(j,bin,id){const a=j.accessors[id],b=j.bufferViews[a.bufferView];assert.equal(a.componentType,5126);assert.equal(a.type,'VEC4');const offset=(b.byteOffset||0)+(a.byteOffset||0),stride=b.byteStride||16;return Array.from({length:a.count*4},(_,i)=>bin.readFloatLE(offset+Math.floor(i/4)*stride+(i%4)*4));}
for(const file of ['harbor_operator_black_v121.glb','harbor_operator_tan_v121.glb']){
 const {j,bin}=loadGlb(path.join(__dirname,'../assets/models/operators',file));const rig={bones:Array(j.skins[0].joints.length).fill({}),useTextureToStoreBoneMatrices:true};
 const meshes=j.meshes.flatMap(m=>m.primitives).map(p=>{const w=readWeights(j,bin,p.attributes.WEIGHTS_0);return {w,skeleton:rig,computeBonesUsingShaders:true,numBoneInfluencers:4,getTotalVertices:()=>w.length/4,getVerticesData:()=>w};});
 ctx.optimizeSkin224({meshes},{maxVertexUniformVectors:256});assert.equal(rig.useTextureToStoreBoneMatrices,false);
 let vertices=0,oldSlots=0,newSlots=0;
 for(const m of meshes){vertices+=m.w.length/4;oldSlots+=m.w.length;newSlots+=m.w.length/4*m.numBoneInfluencers;for(let i=0;i<m.w.length;i+=4){for(let k=m.numBoneInfluencers;k<4;k++)assert.equal(m.w[i+k],0);}}
 console.log(file,{vertices,oldSlots,newSlots,slotReduction:(1-newSlots/oldSlots)*100,bones:rig.bones.length});
}
ctx.perfLegacy224=true;const rig={bones:Array(12),useTextureToStoreBoneMatrices:true};const m={skeleton:rig,computeBonesUsingShaders:true,numBoneInfluencers:4,getTotalVertices:()=>1,getVerticesData:()=>[1,0,0,0]};ctx.optimizeSkin224({meshes:[m]},{maxVertexUniformVectors:256});assert.equal(m.numBoneInfluencers,4);assert.equal(rig.useTextureToStoreBoneMatrices,true);
vm.runInContext(src.slice(src.indexOf('function renderTargetPlan('),src.indexOf('const targetSchedule=')),ctx);const state={avg:1/60,slow:false,bad:0,good:0};for(let i=0;i<180;i++)ctx.targetLoad224(state,1/30,true);assert.equal(state.slow,true);for(let i=0;i<240;i++)ctx.targetLoad224(state,1/60,true);assert.equal(state.slow,false);
for(const [sh,mi] of [[3,5],[4,7]]){let a=0,b=0,ns=0,nm=0;for(let i=1;i<=600;i++){const p=ctx.renderTargetPlan(i,a,b,true,true,sh,mi);assert(!(p.shadow&&p.mirror));if(p.shadow){a=i;ns++;}if(p.mirror){b=Math.max(b+mi,i-1);nm++;}assert(i-a<=sh);assert(i-b<=mi+1);}console.log('600 frames',sh,mi,{shadowUpdates:ns,mirrorUpdates:nm});}
console.log('PASS actual GLB weights, conservative caps, A/B switch, target cadence and recovery');
vm.runInContext(src.slice(src.indexOf('function syncLobbyClip224('),src.indexOf('function hofSyncStage()')),ctx);
ctx.perfLegacy224=false;let started=0,paused=0,played=0;ctx.lobby={holdClip224:{isStarted:false,start(){this.isStarted=true;started++},pause(){paused++},play(){played++}}};
ctx.syncLobbyClip224(false);assert.equal(started,0);ctx.syncLobbyClip224(true);assert.equal(started,1);ctx.syncLobbyClip224(false);ctx.syncLobbyClip224(false);assert.equal(paused,1);ctx.syncLobbyClip224(true);ctx.syncLobbyClip224(true);assert.equal(played,1);console.log('PASS hidden lobby animation lifecycle');
