// 4.3 AAA cinematic pass: what runs on which device, the scattering/bloom data, the desktop dynamic-resolution step,
// the shader text contracts, the soft sun disc, the canonical post-process order, and the wiring into quality().
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const modules={};{const a=src.indexOf("modules['cinema430.js']="),b=src.indexOf('\n})();',a)+6;assert(a>0,'cinema430 module present');vm.runInNewContext(src.slice(a,b),{modules,Math,Number,Uint8Array,Object});}
const m=modules['cinema430.js'];let n=0;

// Device matrix.
const P=(q,o={})=>m.plan(q,o);
{const e=P('epic');assert(e.atmosphere&&e.bloom&&e.dynamicRes&&!('ssr' in e),'no SSR: it corrupts the SSAO2 pre-pass');assert.equal(e.msaa,4);assert.equal(e.levels,2);n++;}
{const u=P('ultra');assert(u.atmosphere&&u.bloom&&u.dynamicRes);assert.equal(u.msaa,4);n++;}
{const h=P('high');assert(h.atmosphere&&h.bloom&&!h.dynamicRes);assert.equal(h.msaa,1);n++;}
for(const q of ['low','medium']){const x=P(q);assert(!x.atmosphere&&!x.bloom&&!x.dynamicRes);n++;}
{const me=P('epic',{mobile:true});assert(me.atmosphere&&me.bloom&&!me.dynamicRes);assert.equal(me.levels,1);assert.equal(me.msaa,1);n++;}
for(const q of ['low','medium','high','ultra']){const x=P(q,{mobile:true});assert(!x.atmosphere&&!x.bloom,'phones below EPIC keep the fused pass only: '+q);n++;}
for(const q of ['high','ultra','epic']){const s=P(q,{safe:true});assert(!s.atmosphere&&!s.bloom&&!s.dynamicRes);n++;}
{const g=P('epic',{webgpu:true});assert(!g.atmosphere&&!g.bloom);n++;}
{const f=P('epic',{fsr:'quality'});assert(f.atmosphere&&!f.bloom,'FSR keeps its own chain');n++;}
{const w1=P('epic',{webgl2:false});assert(w1.atmosphere&&!w1.bloom);n++;}
{const nb=P('ultra',{bloom:false});assert(!nb.bloom&&nb.atmosphere,'Bloom setting off removes the bloom chain');n++;}

// Scattering and bloom data.
for(const env of ['day','night'])for(const map of ['endgame','harbor']){const a=m.atmosphere(env,map);assert(a.glow>0&&a.broad>0&&a.height.length===3&&a.height.every(Number.isFinite));if(env==='day')assert(a.glow>m.atmosphere('night',map).glow,'the sun scatters more than the moon');n++;}
for(const env of ['day','night'])for(const q of ['high','ultra','epic']){const b=m.bloom(env,q);for(const k of ['threshold','knee','boost','intensity','wide','grade','vibrance'])assert(Number.isFinite(b[k]),k);assert(b.threshold>.4&&b.threshold<.9&&b.intensity>0&&b.intensity<1);assert.equal(b.tint.length,3);n++;}
assert(m.bloom('night','epic').threshold<m.bloom('day','epic').threshold,'night lamps bloom from a lower threshold');
assert(m.bloom('day','epic').intensity>m.bloom('day','ultra').intensity);
assert(!('SSR' in m)&&!src.includes('SSRRenderingPipeline('),'no screen-space reflection pipeline');n++;

// Desktop dynamic resolution step.
{let r=m.resolutionStep(1,45,0,0);assert(r.changed&&Math.abs(r.factor-.95)<1e-9);r=m.resolutionStep(.95,30,0,0);assert(Math.abs(r.factor-.87)<1e-9,'deep drops step faster');
 let f=.75;for(let i=0;i<5;i++)f=m.resolutionStep(f,20,0,0).factor;assert.equal(f,.72,'never below 72 %');
 let s={factor:.8,bad:0,good:0};for(let i=0;i<3;i++){const x=m.resolutionStep(s.factor,60,s.bad,s.good);s={factor:x.factor,bad:x.bad,good:x.good};}assert(Math.abs(s.factor-.83)<1e-9,'recovers after three good windows');
 const hold=m.resolutionStep(1,62,0,5);assert(!hold.changed&&hold.factor===1);n+=4;}

// Shader text contracts.
{const g=m.atmosGLSL('finalColor');assert(g.includes('#ifdef AEGIS_ATMOS430')&&g.includes('finalColor.rgb=mix(aIn,finalColor.rgb')&&g.includes('vEyePosition')&&g.includes('vPositionW'));assert(m.atmosGLSL('color').includes('color.rgb=mix(aIn,color.rgb'));
 for(const u of ['aAtmosFog','aAtmosSun','aAtmosGlow','aAtmosH'])assert(g.includes(u),u);
 assert(m.BRIGHT_FS.includes('uniform vec3 curve')&&m.DOWN_FS.includes('uniform vec2 texel'));
 for(const u of ['baseSampler','nearSampler','mixv','shadowTone','lightTone'])assert(m.COMPOSITE_FS.includes(u),u);
 assert(m.COMPOSITE_FS.includes('1.-(1.-base)*(1.-clamp(b,0.,1.))'),'screen blend: bloom never clips');n++;}

// Soft round sun disc instead of a flat square.
{const px=m.sunDisc(64),a=(x,y)=>px[(y*64+x)*4+3];assert.equal(px.length,64*64*4);assert(a(32,32)>230,'bright core');assert.equal(a(0,0),0,'transparent corners');assert(a(32,4)<a(32,20)&&a(32,20)<a(32,31),'radial falloff');n++;}

// Canonical post-process order (null slots dropped; pipelines, cinema, lens, rays, camera blur, reconstruction).
{const pp=name=>({name,samples:1});const ao=[pp('SSAOOriginalSceneColor'),pp('ssao2'),pp('ssaoCombine')],ssr=[pp('ssaoExtra'),pp('pipelineTail')],mine=[pp('aaaBright430'),pp('aaaBlurH430'),pp('aaaComposite430')],lens=[pp('epicFxaa'),pp('epicSharpen')],rays=pp('epicRays'),blur=pp('Visual polish / bloom / camera blur');
 const list=[...mine,null,lens[0],...ao,blur,lens[1],rays,...ssr];const cam={_postProcesses:list};let dirty=0,samples=null;
 const ctx={cam,cinema430:{attached:true,pps:mine,plan:{msaa:4}},epicFx:{pps:lens,rays},screenFx:{pass:blur},upscaler:null,scene:{prePassRenderer:{enabled:true,get samples(){return samples;},set samples(v){samples=v;},markAsDirty(){dirty++;}}}};
 const a=src.indexOf('function orderPost430('),b=src.indexOf('\n',src.indexOf('if(sorted[0]&&sorted[0].samples!==n)sorted[0].samples=n;}}',a));vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);ctx.orderPost430();
 assert.deepEqual(cam._postProcesses.map(x=>x.name),['SSAOOriginalSceneColor','ssao2','ssaoCombine','ssaoExtra','pipelineTail','aaaBright430','aaaBlurH430','aaaComposite430','epicFxaa','epicSharpen','epicRays','Visual polish / bloom / camera blur']);
 assert.equal(dirty,1);assert.equal(samples,4,'MSAA on the pre-pass targets when AO owns the scene target');
 ctx.scene.prePassRenderer=null;cam._postProcesses=[...mine,blur];ctx.orderPost430();assert.equal(mine[0].samples,4,'MSAA on the first pass otherwise');assert.equal(blur.samples,1);n+=3;}

// Wiring.
for(const k of ['configureAO(p,safe);configureAtmosphere430(p,safe);configureCinema430(p,safe);configureEpicFx(p,safe);orderPost430();setupMuzzleLight430(p,safe);setupBrass430(p,safe);}',
 "f.setFloat('bloom',typeof cinema430!=='undefined'&&cinema430?.attached?0:live.bloom);",'sm.emissiveTexture=disc;sm.opacityTexture=disc;sm.alphaMode=B.Constants.ALPHA_ADD;',
 'if(!touchMode){adaptDesktopResolution430(fps);return;}','scheduleMobileTargets(dt);scheduleDesktopShadow430(dt);','advanceAimAssist(dt);advanceMuzzleLight430(dt);advanceBrass430(dt);','pulseMuzzleLight430(start);ejectBrass430(start);}','rays.includedMeshes=[...new Set([...occ,sunDisc])]',"B.RegisterClass?.('BABYLON.AegisAtmos430',Atmos430Plugin)",
 "super(m,'AegisAtmos430',210,{AEGIS_ATMOS430:false})",'CUSTOM_FRAGMENT_BEFORE_FOG:cinemaMod430.atmosGLSL(this._target)','if(!c.pps.every(pp=>pp.isReady()))return;'])assert(src.includes(k),k);
assert(!/__atm430|__fx430|window\.__cinema|window\.__aa\b|window\.__kc\b/.test(src),'no debug hooks left in the runtime');
// Atmosphere plugin attach/detach: fog handed back on detach, clones (plugin copied, fogEnabled copied false) adopted.
{const a=src.indexOf('const atmos430={'),b=src.indexOf('\n',src.indexOf('function atmosAttach430(',a));const block=src.slice(a,src.indexOf('\n',src.indexOf('else if(r){',a)));
 class PBRBaseMaterial{constructor(name){this.name=name;this.fogEnabled=true;this.plugins={};this.pluginManager={getPlugin:k=>this.plugins[k]||null};}}
 class MaterialPluginBase{constructor(m,name){m.plugins[name]=this;}_enable(){}markAllDefinesAsDirty(){}}
 const ctx={B:{PBRBaseMaterial,MaterialPluginBase,StandardMaterial:class{},Scene:{FOGMODE_EXP2:2}},modules,console,WeakMap,cinemaMod430:m};vm.createContext(ctx);vm.runInContext(block,ctx);
 const wall=new PBRBaseMaterial('wall'),sky=new PBRBaseMaterial('harbor skybox'),unfogged=new PBRBaseMaterial('beam');unfogged.fogEnabled=false;
 for(const x of [wall,sky,unfogged])ctx.atmosAttach430(x,true);
 assert(wall.plugins.AegisAtmos430?.on&&wall.fogEnabled===false,'world material: plugin on, built-in fog off');
 assert(!sky.plugins.AegisAtmos430&&sky.fogEnabled,'sky untouched');assert(!unfogged.plugins.AegisAtmos430&&!unfogged.fogEnabled,'unfogged material untouched');
 const clone=new PBRBaseMaterial('wall clone');clone.fogEnabled=false;new MaterialPluginBase(clone,'AegisAtmos430');clone.plugins.AegisAtmos430.on=false;Object.defineProperty(clone.plugins.AegisAtmos430,'on',{value:false,writable:true});
 ctx.atmosAttach430(clone,true);assert(clone.plugins.AegisAtmos430.on,'clone adopted and switched on');
 ctx.atmosAttach430(wall,false);ctx.atmosAttach430(clone,false);assert(wall.fogEnabled&&clone.fogEnabled,'fog handed back on detach, clone included');
 assert(!wall.plugins.AegisAtmos430.on);n+=4;}
// The muzzle light stays enabled at zero intensity (compile once) and is lowest priority; phones never get it.
{const a=src.indexOf('function setupMuzzleLight430('),b=src.indexOf('\n',a);const lit={intensity:5,isEnabled(){return this.on;},setEnabled(v){this.on=v;},on:false,position:{}};
 for(const [touch,q,on] of [[false,'epic',true],[false,'high',true],[false,'medium',false],[true,'epic',false]]){const ctx={flashLight:lit,touchMode:touch,muzzleLight430:{},B:{Color3:class{constructor(...a){this.a=a;}}}};vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);ctx.setupMuzzleLight430({q,pbr:true},false);assert.equal(lit.on,on,q+' touch='+touch);assert.equal(lit.intensity,0);if(on)assert.equal(lit.renderPriority,-5);n++;}}
console.log(`PASS ${n} AAA cinematic pass cases: device plan, scattering/bloom data, dynamic resolution, shaders, sun disc, pass order, wiring.`);
