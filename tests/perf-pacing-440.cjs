// 4.4 performance pass: high-refresh pacing (panel rate, frame-rate target, dynamic-resolution windows, shadow and
// reflection cadence), the fused EPIC finish pass, decals out of the AO geometry buffer, the frustum-culled puddle
// mirror, and the desktop animation / hand-pose budget for operators outside the view.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const modules={};{const a=src.indexOf("modules['cinema430.js']="),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math,Number,Uint8Array,Object});}
const m=modules['cinema430.js'];let n=0;

// Panel rate from frame intervals: the fastest steady fifth, snapped to a common refresh rate.
{const at=(ms,k=150)=>Array.from({length:k},(_,i)=>ms+(i%7===0?6:0));
 assert.equal(m.displayHz(at(1000/60)),60);assert.equal(m.displayHz(at(1000/120)),120);assert.equal(m.displayHz(at(1000/144)),144);
 assert.equal(m.displayHz(at(1000/165)),165);assert.equal(m.displayHz(at(1000/75)),75);
 assert.equal(m.displayHz(at(30)),60,'a GPU-bound game never reads above 60');assert.equal(m.displayHz([...at(1000/120,40),...at(30,110)]),120,'some fast frames reveal a 120 Hz panel');
 assert.equal(m.displayHz([8,8,8]),60,'too few samples: assume 60');n+=8;}

// Target: the player's choice, never above what the panel shows; Match display caps at 144.
{assert.equal(m.paceTarget('auto',120),120);assert.equal(m.paceTarget('auto',240),144);assert.equal(m.paceTarget('auto',60),60);
 assert.equal(m.paceTarget('120',60),60,'a 60 Hz panel cannot show 120');assert.equal(m.paceTarget('120',144),120);assert.equal(m.paceTarget('60',144),60);
 assert.equal(m.paceTarget('144',165),144);assert.equal(m.paceTarget('auto',77),60,'unknown rates fall back to 60');n+=8;}

// Dynamic resolution windows follow the target; at 60 they match the 4.3 thresholds closely.
{const w60=m.paceWindows(60),w120=m.paceWindows(120);assert(Math.abs(w60.low-55.2)<1e-9&&Math.abs(w60.high-58.5)<1e-9&&Math.abs(w60.deep-40.2)<1e-9);
 assert(w120.low>110&&w120.high>116&&w120.deep>80);
 let r=m.resolutionStep(1,100,0,0,w120);assert(r.changed&&Math.abs(r.factor-.95)<1e-9,'100 fps on a 120 target steps down');
 r=m.resolutionStep(.95,70,0,0,w120);assert(Math.abs(r.factor-.87)<1e-9,'far below target steps faster');
 r=m.resolutionStep(.9,119,0,2,w120);assert(Math.abs(r.factor-.93)<1e-9,'recovers once the target holds');
 r=m.resolutionStep(1,100,0,0,w60);assert(!r.changed,'the same 100 fps is plenty for a 60 target');n+=6;}

// Shadow and reflection cadence: never slower than ~60 Hz worth of updates at high frame rates, unchanged at 60.
{assert.equal(m.cadence(1,60),1);assert.equal(m.cadence(1,90),1);assert.equal(m.cadence(1,120),2);assert.equal(m.cadence(1,144),2);
 assert.equal(m.cadence(2,60),2,'a slow-load base keeps its rate');assert.equal(m.cadence(2,120),4);assert.equal(m.cadence(3,240),9);assert.equal(m.cadence(1,0),1);n+=8;}

// Fused finish pass: sharpen (4 taps), lens fringe (red in, blue out, half vertical) and luminance-weighted grain.
{const f=m.FINISH_FS;for(const k of ['uniform vec2 screenSize','uniform vec2 sharp','uniform vec2 lens','uniform vec2 grain','vUV-shift).r','vUV+shift).b','-g.rgb*4.','vec2(1.,.5)','cos(-3.14159265+lum*6.2831853)','43758.5453'])assert(f.includes(k),k);
 assert(src.includes("new B.PostProcess('epicFinish430','aegisFinish430',['screenSize','sharp','lens','grain'],null,1,cam)"),'EPIC finish is one pass');
 assert(/if\(!finish\)\{\n try\{if\(B\.SharpenPostProcess\)/.test(src),'stock passes stay as the fallback');n+=3;}

// AO geometry buffer: surface decals sit it out and are shown again for the scene.
{assert(src.includes('epicAO.expensiveBlur=true;epicAO.bypassBlur=false;skipFlatDecalsInAO430();'));
 const a=src.indexOf('const AO_SKIP430='),b=src.indexOf('\n',src.indexOf('function skipFlatDecalsInAO430(',a));const body=src.slice(a,src.indexOf('\n',src.indexOf("gb.onAfterUnbindObservable.add(",a)));
 const obs=()=>{const l=[];return {add(f){l.push(f);},fire(){l.forEach(f=>f());}};};const before=obs(),after=obs();
 const mk=(name)=>({name,isVisible:true});const meshes=[mk('cargo identification'),mk('remaster batch remaster road marking'),mk('team badge'),mk('container wall'),mk('decor crane lamp lenses'),mk('endgame steel detail')];
 const ctx={scene:{geometryBufferRenderer:{getGBuffer:()=>({onBeforeBindObservable:before,onAfterUnbindObservable:after})},getActiveMeshes:()=>({length:meshes.length,data:meshes})},WeakMap};
 vm.createContext(ctx);vm.runInContext(body+'\n;skipFlatDecalsInAO430();',ctx);
 before.fire();assert.deepEqual(meshes.map(x=>x.isVisible),[false,false,false,true,false,true],'decals hidden for the geometry buffer only');
 after.fire();assert(meshes.every(x=>x.isVisible),'all shown again for the scene');n+=2;}

// Puddle mirror: culled against the mirrored view, sky always kept, visibility restored after the pass.
{const a=src.indexOf('const mirrorKeep430='),b=src.indexOf('\nfunction paceMirror430(',a);const obs=()=>{const l=[];return {add(f){l.push(f);},fire(){l.forEach(f=>f());}};};
 const mk=(name,inside,extra={})=>({name,isVisible:true,isInFrustum:()=>inside,...extra});const list=[mk('container',true),mk('crane far',false),mk('harbor skybox',false),mk('moon disc',false),mk('distant freighter',false,{infiniteDistance:true})];
 const mt={renderList:list,onBeforeRenderObservable:obs(),onAfterRenderObservable:obs()};const ctx={scene:{frustumPlanes:[1]},WeakMap};vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);
 ctx.cullMirror430(mt);ctx.cullMirror430(mt);mt.onBeforeRenderObservable.fire();
 assert.deepEqual(list.map(x=>x.isVisible),[true,false,true,true,true]);mt.onAfterRenderObservable.fire();assert(list.every(x=>x.isVisible));n+=2;
 assert(src.includes("function paceMirror430(){const m=window.__aegisWorldGraphics?.world?.getPuddleMirror?.();if(!m)return;cullMirror430(m);"),'mirror culled and paced');n++;}

// Wiring: the frame-rate target is a saved setting with a control, the desktop schedulers and the budget run on desktop.
{assert(html.includes('<select id="fpsTarget"><option value="auto">Match display</option><option value="60">60 FPS</option><option value="120">120 FPS</option><option value="144">144 FPS</option></select>'));
 assert(/settingIds=\[[^\]]*'fpsTarget'\]/.test(src),'saved with the other settings');
 assert(src.includes("c.paceWindows(paceTarget430())"),'desktop dynamic resolution aims at the target');
 assert(src.includes("modules['cinema430.js'].cadence(deskShadow430.slow?2:1,pace430.fps)"),'shadow cadence follows the frame rate');
 assert(src.includes("function scheduleDesktopShadow430(dt){if(touchMode)return;paceMirror430();"),'mirror paced even without a shadow map');
 assert(src.includes("if(!perfLegacy234)scene.onBeforeAnimationsObservable?.add(()=>{if(playing&&!paused)updateBotAnimationBudget234();});"),'animation budget on every device');
 assert(src.includes("if(!b.ai?.pendingShot&&!actorPoseVisible("),'hand IK skipped for operators outside the view on every device');
 assert(src.includes("dynamicRes:!mobile&&!safe&&(q==='high'||q==='ultra'||q==='epic')"),'dynamic resolution from HIGH up on desktop');
 assert(src.includes('pacePanel430(now)')&&src.includes('pace430.fps=fps'),'panel rate and fps sampled every frame');n+=9;}

// Puddle mirror list keeps large shapes and everything that glows.
{assert(src.includes("if(Number.isFinite(r)&&r<.55&&!glows(m))puddleMirrorList.splice(i,1);"));n++;}

console.log(`PASS ${n} performance pacing cases: panel rate, target, dynamic resolution, cadence, fused finish, AO decals, mirror culling, wiring.`);
