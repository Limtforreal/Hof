const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
const ctx={Math,Set};vm.createContext(ctx);vm.runInContext(s.slice(s.indexOf('function actorPoseVisible('),s.indexOf('const poseStats220=')),ctx);
const g=()=>({isStarted:true,isPlaying:true,pauses:0,plays:0,pause(){this.isPlaying=false;this.pauses++},play(loop){assert(loop);this.isPlaying=true;this.plays++}});
const a=g(),b=g(),bot={clipTracks:[{g:a},{g:b}]};
assert.equal(ctx.budgetActorTracks234(bot,false),2);assert.equal(a.pauses,1);for(let i=0;i<100;i++)ctx.budgetActorTracks234(bot,false);assert.equal(a.pauses,1);assert.equal(ctx.budgetActorTracks234(bot,true),0);assert(a.isPlaying&&b.isPlaying);assert.equal(a.plays,1);
ctx.budgetActorTracks234(bot,false);const c=g();bot.clipTracks=[{g:c}];assert.equal(ctx.budgetActorTracks234(bot,false),1);assert.equal(c.pauses,1);ctx.budgetActorTracks234(bot,true);assert(c.isPlaying);
assert(ctx.actorPoseVisible(0,0,20,0,0,1,1.2,2,4));assert(!ctx.actorPoseVisible(0,0,-20,0,0,1,1.2,2,4));assert(ctx.actorPoseVisible(0,0,-8,0,0,1,1.2,2,4));
assert(s.includes('!!b.ai?.pendingShot||b.ai?.flash>0||actorPoseVisible'));assert(s.includes('onBeforeAnimationsObservable?.add'));assert(s.includes("['_v234.glb','_v121.glb']"));
for(const color of ['black','tan']){const read=v=>{const b=fs.readFileSync(__dirname+`/../assets/models/operators/harbor_operator_${color}_v${v}.glb`);return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())};const old=read(121),neo=read(234);const prim=j=>j.meshes[0].primitives;assert.equal(prim(old).length,10);assert.equal(prim(neo).length,4);const count=j=>prim(j).reduce((n,p)=>n+j.accessors[p.indices].count,0);assert.equal(count(old),count(neo));assert.equal(neo.animations.length,old.animations.length);assert.deepEqual(neo.nodes,old.nodes);assert(prim(neo).some(p=>neo.materials[p.material].name==='operator_team_patch'));assert.equal(prim(neo).filter(p=>p.attributes.COLOR_0!==undefined).length,2);}
console.log('PASS operator batches, original fallback, clip pause/resume, newly started tracks, near and offscreen conservative cone');
