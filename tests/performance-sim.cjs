const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
assert(src.includes("adaptive:!safe&&(mobile||q==='low'||q==='medium')"),'adaptive resolution must cover all mobile resolution presets');
assert(src.includes('m.receiveShadows=true;if(!touchMode)shadow?.addShadowCaster(m);'),'mobile operators should keep receiving world shadows without adding animated casters');
assert(src.includes('if(!touchMode)for(const b of bots)'),'mobile shadow map should omit animated operator casters');
assert(src.includes('advanceBotSimulation233(dt);showHud();'),'match tick should use fixed-step bot simulation');
const profileStart=src.indexOf('const RENDER_PRESETS='),profileEnd=src.indexOf('let appliedRender=null;',profileStart);const profileCtx={Object,Number,perfLegacy231:false};vm.createContext(profileCtx);vm.runInContext(src.slice(profileStart,profileEnd),profileCtx);for(const resolution of ['native','540','720','900','1080','1440']){const p=profileCtx.renderProfile({quality:'high',gfxResolution:resolution,gfxFSR:'quality'},true,false);assert.equal(p.adaptive,true,`mobile adaptive resolution missing for ${resolution}`);assert.equal(p.q,'high');}assert.equal(profileCtx.renderProfile({quality:'high',gfxResolution:'1080'},true,true).adaptive,false);assert.equal(profileCtx.renderProfile({quality:'high',gfxResolution:'1080'},false,false).adaptive,false);
const simStart=src.indexOf('const botSimulation233='),simEnd=src.indexOf('// Separate HUD overlay: no world-space hit effect',simStart);
assert(simStart>=0&&simEnd>simStart,'bot simulation wrapper must exist');
function v3(x=0,y=0,z=0){return {x,y,z,set(a,b,c){this.x=a;this.y=b;this.z=c;}};}
function bot(){return {root:{position:v3(),rotation:v3()},body:{position:v3(0,.9,0),scaling:v3(1,1,1)},blob:{position:v3(0,.018,0),scaling:v3(1,1,1)}};}
for(const hz of [30,40,60,120]){
 const b=bot(),bots=[b];let updates=0;
 const ctx={performance,touchMode:true,bots,clamp:(x,a,z)=>Math.max(a,Math.min(z,x)),lerp:(a,z,t)=>a+(z-a)*t,botTick(dt){updates++;for(const q of bots){q.root.position.x+=3*dt;q.root.rotation.y+=.8*dt;q.body.position.y=.9+.1*Math.sin(q.root.position.x);q.blob.scaling.x=1+q.root.position.x*.01;}}};
 vm.createContext(ctx);vm.runInContext(src.slice(simStart,simEnd),ctx);
 for(let i=0;i<hz*2;i++)ctx.advanceBotSimulation233(1/hz);
 assert.equal(updates,60,`expected 30 Hz simulation at ${hz} render Hz`);
 assert(Math.abs(b.root.position.x-5.9)<.12,`interpolated movement drift at ${hz} Hz: ${b.root.position.x}`);
 assert(Number.isFinite(b.root.rotation.y+b.body.position.y+b.blob.scaling.x));
 b.root.position.set(100,0,100);b._simTeleport233=true;ctx.advanceBotSimulation233(1/hz);
 assert(b.root.position.x>99&&b.root.position.z>99,'teleport/respawn must not interpolate from stale position');
}
console.log('PASS bot simulation 30 Hz + render interpolation at 30/40/60/120 Hz and teleport resets');
const scheduleStart=src.indexOf('function targetLoad224('),scheduleEnd=src.indexOf('\nfunction configureShadows(',scheduleStart);
const scheduleSrc=src.slice(scheduleStart,scheduleEnd);
const makeTarget=()=>({refreshRate:1,resets:0,resetRefreshCounter(){this.resets++;}});
const sh=makeTarget();
const scheduleCtx={touchMode:true,shadow:{getShadowMap:()=>sh},Number,Math};
vm.createContext(scheduleCtx);vm.runInContext(scheduleSrc,scheduleCtx);
for(let i=0;i<600;i++)scheduleCtx.scheduleMobileTargets();
assert.equal(sh.resets,1,'static world shadow map should render once after creation');
assert.equal(sh.refreshRate,0);
const sh2=makeTarget();scheduleCtx.shadow={getShadowMap:()=>sh2};
for(let i=0;i<600;i++)scheduleCtx.scheduleMobileTargets();
assert.equal(sh2.resets,1,'a new shadow map renders once too');assert.equal(sh.resets,1);
console.log('PASS static phone shadow map drawn once per map');
const desktopBot=bot(),desktopBots=[desktopBot];let desktopSteps=0;const desktopCtx={performance,touchMode:false,lowTier309:false,bots:desktopBots,clamp:(x,a,z)=>Math.max(a,Math.min(z,x)),lerp:(a,z,t)=>a+(z-a)*t,botTick(dt){desktopSteps++;desktopBot.root.position.x+=dt;}};vm.createContext(desktopCtx);vm.runInContext(src.slice(simStart,simEnd),desktopCtx);for(let i=0;i<120;i++)desktopCtx.advanceBotSimulation233(1/120);assert.equal(desktopSteps,60,'desktop simulation should remain at 60 Hz');
console.log('PASS desktop retains 60 Hz AI simulation');
console.log('PASS AEGIS 2.3.3 performance source contracts');
