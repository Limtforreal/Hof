const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/aegis-1.2.6.js','utf8');
assert(!s.includes('const appliedRender=readRenderProfile()'));
const assign=s.match(/appliedRender=readRenderProfile\(\);const world=buildWorld\([^;]+;/)[0];
const quality=s.slice(s.indexOf('function configureShadows('),s.indexOf('let renderFailed=false;'));
for(const safe of [false,true]) for(const pbr of [false,true]){
 const profile={q:safe?'low':'epic',resolution:safe?50:100,distance:140,shadow:safe?0:1024,pbr,textureSize:512};const el={};let shadowCount=0;
 const ctx=vm.createContext({B:{ShadowGenerator:class{constructor(){shadowCount++}addShadowCaster(){} }},scene:{},touchMode:true,readRenderProfile:()=>profile,buildWorld:(B,scene,z,opts)=>({profile:opts.profile,shadowCasters:[],renderInfo:()=>({water:false})}),graphics:{quality:q=>assert.equal(q,profile.q)},setScale:n=>assert.equal(n,100/profile.resolution),cam:{},engine:{getCaps:()=>({maxTextureSize:2048,maxRenderTextureSize:2048,supportDepthStencilTexture:true}),getRenderWidth:()=>800,getRenderHeight:()=>400},window:{},location:{search:safe?'?safe=1':''},URLSearchParams,performance:{now:()=>1},$:()=>el,console});
 vm.runInContext('let appliedRender=null,shadow=null,shadowSize=0,frameCount=0,frameStart=0,goodWindows=0,badWindows=0,bots=[];'+assign+'window.__aegisWorldGraphics={world,sun:{}};'+quality+'quality();updateRenderReadout();',ctx);
 assert.equal(shadowCount,safe?0:1);assert(el.textContent.includes('ACTIVE ·'));assert(el.textContent.includes(pbr?'PBR':'STANDARD'));
}
console.log('PASS boot profile assignment + shadow init + renderer status in 4 mocked scenarios');
