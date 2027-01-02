// 4.4 performance pass: high-refresh pacing (panel rate, frame-rate target, dynamic-resolution windows, shadow
// cadence), one full-size finish pass, and the desktop animation / hand-pose budget for operators outside the view.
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

// Shadow cadence: never slower than ~60 Hz worth of updates at high frame rates, unchanged at 60.
{assert.equal(m.cadence(1,60),1);assert.equal(m.cadence(1,90),1);assert.equal(m.cadence(1,120),2);assert.equal(m.cadence(1,144),2);
 assert.equal(m.cadence(2,60),2,'a slow-load base keeps its rate');assert.equal(m.cadence(2,120),4);assert.equal(m.cadence(3,240),9);assert.equal(m.cadence(1,0),1);n+=8;}

// One full-size pass finishes the picture on every tier that has the chain: edges, sharpen, lens fringe, camera blur, grade
// and grain. Everything before it runs at half size or less.
{const f=m.FUSED_FS;for(const k of ['uniform vec4 motion','lens.y*(u+l+r+b-g*4.)','mix(g.r,shift>0.?l.r:r.r,abs(shift)),g.g,mix(g.b,shift>0.?r.b:l.b,abs(shift))','finish(base)','cos(-3.14159265+dot(c,'])assert(f.includes(k),k);
 assert(src.includes("pps.push(comp);")&&(src.match(/mk\('[a-zA-Z0-9]+','aegis[A-Za-z0-9]+',[^;]*?,1\)/g)||[]).length===1,'only the pass that receives the scene is full size as input');n+=2;}

// Wiring: the frame-rate target is a saved setting with a control, the desktop schedulers and the budget run on desktop.
{assert(html.includes('<select id="fpsTarget"><option value="auto">Match display</option><option value="60">60 FPS</option><option value="120">120 FPS</option><option value="144">144 FPS</option></select>'));
 assert(/settingIds=\[[^\]]*'fpsTarget','saver'\]/.test(src),'saved with the other settings');
 assert(src.includes("c.paceWindows(paceTarget430())"),'desktop dynamic resolution aims at the target');
 assert(src.includes("modules['cinema430.js'].cadence(deskShadow430.slow?2:1,pace430.fps)"),'shadow cadence follows the frame rate');
 assert(src.includes("if(!perfLegacy234)scene.onBeforeAnimationsObservable?.add(()=>{if(playing&&!paused)updateBotAnimationBudget234();});"),'animation budget on every device');
 assert(src.includes("if(!b.ai?.pendingShot&&(b.covered355||!actorPoseVisible("),'hand IK skipped for operators outside the view on every device');
 assert(src.includes("dynamicRes:!mobile&&!safe&&(q==='high'||q==='ultra'||q==='epic')"),'dynamic resolution from HIGH up on desktop');
 assert(src.includes('pacePanel430(now)')&&src.includes('pace430.fps=fps'),'panel rate and fps sampled every frame');n+=8;}

console.log(`PASS ${n} performance pacing cases: panel rate, target, dynamic resolution, cadence, one finish pass, wiring.`);
