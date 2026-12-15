const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/aegis-2.2.4.js','utf8');
const list=[],modules={};let now=0,disposed=0;
class PP{constructor(name,shader,uniforms){Object.assign(this,{name,shader,uniforms,width:720,height:480,isSupported:true,ready:true});}isReady(){return this.ready;}dispose(){disposed++;}}
const cam={attachPostProcess(p){assert(!list.includes(p));list.push(p)},detachPostProcess(p){let i=list.indexOf(p);if(i>=0)list.splice(i,1)}};
const ctx={modules,Math,Number,console,performance:{now:()=>now},cam,engine:{isWebGPU:false,getCaps:()=>({maxMSAASamples:0})},B:{PostProcess:PP,Texture:{BILINEAR_SAMPLINGMODE:1,NEAREST_SAMPLINGMODE:2},Effect:{ShadersStore:{}}},touchMode:true,appliedRender:{q:'high',bloom:true,blur:true,fsr:'quality',ratio:2/3,sharpness:.45},yaw:0,pitch:0,playing:true,paused:false,previewOpen:false,$:()=>({value:'off'}),hofShowcaseActive:()=>false,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),URLSearchParams,location:{search:''}};
vm.createContext(ctx);const run=x=>vm.runInContext(x,ctx);
const a=s.indexOf("modules['polish174.js']="),b=s.indexOf('\n})();',a)+6;run(s.slice(a,b));
run(s.slice(s.indexOf('const FSR_EASU='),s.indexOf('\nlet renderFailed')));
const u={};const effect={setFloat:(k,v)=>u[k]=v,setFloat2:(k,x,y)=>u[k]=[x,y]};const tick=()=>run('activateUpscaler();advanceScreenFx(1/60)');
run('startUpscaler(appliedRender)');tick();assert.equal(list.length,1);assert.equal(list[0].shader,'aegisCinemaEdge223');list[0].onApply(effect);assert.equal(u.cinemaGrade,1);assert(u.cinemaBloom>0);assert.deepEqual(u.cinemaMotion,[0,0]);
run('yaw=.07');tick();list[0].onApply(effect);assert(u.cinemaMotion[0]>0);assert.equal(list.length,1);
run('paused=true');tick();list[0].onApply(effect);assert.equal(u.cinemaBloom,0);assert.deepEqual(u.cinemaMotion,[0,0]);
run("paused=false;appliedRender={...appliedRender,fsr:'performance',ratio:.5,bloom:false,blur:false};startUpscaler(appliedRender)");tick();assert.equal(list.length,1);assert.equal(list[0].shader,'aegisCinemaFast223');list[0].onApply(effect);assert.equal(u.cinemaBloom,0);
run('startUpscaler(appliedRender);upscaler.easu.isSupported=false');tick();assert.equal(list.length,0);tick();assert.equal(list.length,1);assert.equal(list[0].shader,'aegisLegacyFast223');
run("location.search='?shaderLegacy=1';appliedRender={...appliedRender,bloom:true};startUpscaler(appliedRender)");tick();assert.equal(list.length,2);assert.equal(list[0].shader,'aegisLegacyFast223');
run("location.search='';appliedRender={...appliedRender,fsr:'off'};startUpscaler(appliedRender)");tick();assert.equal(list.length,1);assert.equal(list[0].name,'Visual polish / bloom / camera blur');
run('appliedRender={...appliedRender,bloom:false};');tick();assert.equal(list.length,0);
assert(disposed>=6);console.log('PASS mobile Quality/Performance, 1-pass fused FX, pause/motion, legacy fallback, native, disposal');
