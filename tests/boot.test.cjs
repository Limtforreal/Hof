const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
assert(!s.includes('const appliedRender=readRenderProfile()'));
const assign='appliedRender=readRenderProfile();const '+s.match(/[^;]world=buildWorld\([^;]+;/)[0].slice(1);
assert(s.indexOf(';appliedRender=readRenderProfile();')<s.indexOf(',world=buildWorld('));
const quality=s.slice(s.indexOf('function configureShadows('),s.indexOf('let renderFailed=false;'));
// 4.3: quality() also wires the cinematic pass; give the sandbox the real cinema430 module.
const modules={};{const a=s.indexOf("modules['cinema430.js']="),b=s.indexOf('\n})();',a)+6;vm.runInNewContext(s.slice(a,b),{modules,Math,Number,Uint8Array,Object});}
for(const safe of [false,true]) for(const pbr of [false,true]){
 const profile={q:safe?'low':'epic',resolution:safe?'50':'100',distance:140,shadow:safe?0:1024,pbr,textureSize:512};const el={};let shadowCount=0;
 const ctx=vm.createContext({B:{ShadowGenerator:class{constructor(){shadowCount++}addShadowCaster(){} }},scene:{},touchMode:true,canvas:{clientWidth:800,clientHeight:400,width:800,height:400,style:{},getBoundingClientRect:()=>({width:800,height:400})},devicePixelRatio:1,readRenderProfile:()=>profile,buildWorld:(B,scene,z,opts)=>({profile:opts.profile,shadowCasters:[],renderInfo:()=>({water:false}),setDynamicMoonShadows(){}}),graphics:{quality:q=>assert.equal(q,profile.q)},setScale:n=>assert.equal(n,100/Number(profile.resolution)),cam:{},engine:{getCaps:()=>({maxTextureSize:2048,maxRenderTextureSize:2048,supportDepthStencilTexture:true}),getRenderWidth:()=>800,getRenderHeight:()=>400,resize(){}},window:{},location:{search:safe?'?safe=1':''},URLSearchParams,performance:{now:()=>1},$:()=>el,console,modules});
 vm.runInContext('let appliedRender=null,shadow=null,shadowSize=0,shadowMode="BAKED",shadowKey="",frameCount=0,frameStart=0,goodWindows=0,badWindows=0,bots=[];const dynamicResolution={factor:touchMode?.92:1,lastChange:0,active:false,min:.64};'+__CUR.decls(s,['screenSize'])+'const lowTier309=false;'+s.match(/const LOW410=.*;/)[0]+assign+'window.__aegisWorldGraphics={world,sun:{}};'+quality+'quality();updateRenderReadout();',ctx);
 assert.equal(shadowCount,safe?0:1);assert(el.textContent.includes('ACTIVE ·'));assert(el.textContent.includes(pbr?'PBR':'STANDARD'));
}
console.log('PASS boot profile assignment + shadow init + renderer status in 4 mocked scenarios');
