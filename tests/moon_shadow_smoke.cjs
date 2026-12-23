const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const start=s.indexOf('let shadowSize=0,shadowMode='),end=s.indexOf('\nfunction quality()',start);
assert(start>=0&&end>start,'moon shadow configuration must exist');
let baked=false,disposed=0,created=[],casters=[{},{}],extra=[{}],actor={getTotalVertices:()=>3};
class Generator{constructor(size,light){if(fail)throw Error('simulated allocation failure');this.size=size;this.light=light;this.map={};this.casters=[];created.push(this);}getShadowMap(){return this.map}addShadowCaster(m){this.casters.push(m)}dispose(){disposed++;}}
let fail=false;
const [HIGH,MEDIUM,LOW]=[0,1,2];
const world={shadowCasters:casters,decorShadowCasters:extra,setDynamicMoonShadows(x){baked=!x;}};
const caps={maxTextureSize:4096,maxRenderTextureSize:4096,supportDepthStencilTexture:true};
const c={window:{__aegisWorldGraphics:{world,sun:{}}},engine:{getCaps:()=>caps,webGLVersion:2},appliedRender:{shadow:1024},touchMode:true,B:{ShadowGenerator:Generator},bots:[{a:{a:{meshes:[actor]}}}],shadow:null,console:{warn(){}}};
vm.createContext(c);vm.runInContext(s.slice(start,end),c);
const run=(q,size,safe=false)=>{c.appliedRender={shadow:size};vm.runInContext(`configureShadows('${q}',${safe})`,c);return vm.runInContext('({shadowSize,shadowMode})',c)};
assert.equal(run('low',0).shadowMode,'BAKED');assert(baked);
assert.equal(run('medium',1024).shadowMode,'PCF');assert.equal(created.at(-1).filteringQuality,LOW,'medium: one read');assert.equal(created.at(-1).casters.length,3,'mobile: animated operators do not cast into the static shadow map');assert(s.slice(s.indexOf('async function createBot('),s.indexOf('async function createBot(')+1300).includes('m.receiveShadows=true;if(!touchMode)shadow'),'operators receive world shadows on every device (set at creation)');assert.equal(created.at(-1).map.refreshRate,0,'mobile static shadow map renders once');assert.equal(created.at(-1).darkness,.22);assert(!baked);
assert.equal(run('high',2048).shadowSize,1024);for(const q of ['high','ultra','epic']){assert.equal(run(q,4096).shadowMode,'PCF','mobile never uses PCSS');assert.equal(created.at(-1).filteringQuality,MEDIUM,'phones: four reads');assert.equal(created.at(-1).size,q==='epic'?2048:1024,'phone shadow map: 1024, 2048 on EPIC');}
c.touchMode=false;assert.equal(run('ultra',2048).shadowMode,'PCF');assert.equal(created.at(-1).filteringQuality,HIGH);assert.equal(run('epic',4096).shadowMode,'PCSS','only desktop EPIC pays for edges that widen with distance');assert.equal(created.at(-1).filteringQuality,LOW);assert.equal(run('high',2048).shadowMode,'PCF');assert.equal(created.at(-1).filteringQuality,MEDIUM);assert.equal(created.at(-1).casters.length,4,'desktop: operators cast moon shadows');assert.equal(created.at(-1).map.refreshRate,1);
c.engine.webGLVersion=1;assert.equal(run('epic',2048).shadowMode,'POISSON');assert.equal(run('high',2048,true).shadowMode,'BAKED');assert(baked);
fail=true;assert.equal(run('ultra',2048).shadowMode,'BAKED');assert(baked);assert(disposed>=5);
console.log('PASS moon-shadow mode/fallback cases; moon shadow darkness .22; mock API, no GPU render.');
