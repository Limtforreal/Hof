const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(require('path').join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
let now=0;const ctx={performance:{now:()=>now},console};vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf('const drawRank362='),s.indexOf('function createGraphics(')),ctx);
const sky={name:'harbor skybox'},a={name:'cover'},b={name:'dock'},c={name:'harbor water'},d={name:'decor steel'};const sub=x=>({getMesh:()=>x});for(let k=0;k<2;k++)/* the second time from the stored ranks */assert.deepEqual([sky,c,b,a,d].map(sub).sort(ctx.drawOrder362(sky)).map(x=>x.getMesh()),[a,d,b,c,sky]);
const g=s.slice(s.indexOf('scene.onBeforeRenderingGroupObservable.add(')+'scene.onBeforeRenderingGroupObservable.add('.length),log=[];const q={length:2,data:[1,2].map(n=>({getMesh:()=>({name:'gun'}),render:()=>log.push('gun'+n)})),reset(){this.length=0;}},m={_renderingGroups:[{},{_opaqueSubMeshes:q}]};
const hook=vm.runInNewContext('('+g.slice(0,g.indexOf(');scene.onAfterRenderingGroupObservable'))+')',{gl:{depthRange:(...r)=>log.push(r.join('-'))},scene:{_renderingManager:m}});
hook({renderingGroupId:0,renderingManager:{}});assert.deepEqual(log,[],'a shadow map does not draw the weapon');hook({renderingGroupId:0,renderingManager:m});hook({renderingGroupId:0,renderingManager:m});assert.deepEqual(log,['0-0.5','gun1','gun2','0-1'],'the weapon first, in the near half, once');hook({renderingGroupId:1,renderingManager:m});assert.equal(log.pop(),'0-0.5');
assert.equal(ctx.rainLimit232(620),279);assert.equal(ctx.rainLimit232(850),382);assert.equal(ctx.rainLimit232(0),1);assert.equal(ctx.rainLimit232(1e5),3200);
vm.runInContext('let gpuRain232=true,rainRunning232=false,rainStarted232=0,rainGPUFailed232=false,rainReady232=false,rainSystem=null;'+s.slice(s.indexOf('function stopRain232('),s.indexOf('function ensureLightning('))+';globalThis.state=()=>({gpuRain232,rainRunning232,rainGPUFailed232,rainReady232});globalThis.setRain=r=>rainSystem=r;',ctx);
let calls=[];const r={emitRate:620,minLifeTime:.32,maxLifeTime:.58,start(){calls.push('start')},stop(){calls.push('stop')},reset(){calls.push('reset')},dispose(v){calls.push(['dispose',v])},isReady(){calls.push('ready');return true;}};
ctx.setRain(r);ctx.runRain232(r);ctx.runRain232(r);assert.deepEqual(calls,['start']);assert.equal(r.maxActiveParticleCount,279);now=4000;ctx.runRain232(r);ctx.runRain232(r);assert.deepEqual(calls,['start','ready']);ctx.stopRain232();ctx.stopRain232();ctx.runRain232(r);assert.deepEqual(calls,['start','ready','stop','reset','start']);assert(ctx.state().rainRunning232);
vm.runInContext('rainReady232=false;',ctx);r.isReady=()=>false;now=8000;ctx.runRain232(r);assert.deepEqual(calls.slice(-3),['stop','reset',['dispose',false]]);assert(ctx.state().rainGPUFailed232);assert(!ctx.state().rainRunning232);assert(!ctx.state().gpuRain232);
// CPU fallback keeps start/stop lifecycle but does not reset GPU buffers.
ctx.setRain(r);calls=[];ctx.runRain232(r);ctx.stopRain232();assert.deepEqual(calls,['start','stop']);
assert(s.includes('if(d.y<=-.06){gl_FragColor=vec4(fogColor,1.);return;}'));
console.log('PASS weapon first and ground, water, sky last, GPU rain cap, single start/stop, shader readiness, CPU fallback and horizon fast path');
