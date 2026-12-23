const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8'),modules={};
for(const n of ['vfx173.js','incoming-feedback.js']){const a=s.indexOf(`modules['${n}']=`),z=s.indexOf('\n})();',a)+6;vm.runInNewContext(s.slice(a,z),{modules,Math});}
const f=modules['vfx173.js'];let samples=0;
const obj=kind=>[{x:0,z:0,y:0,w:2,d:2,h:2,kind}];for(const [kind,expected] of [['red','metal'],['wood','wood'],['concrete','concrete']])assert.equal(f.classify({x:1,y:1,z:0},false,obj(kind),false),expected);assert.equal(f.classify({x:8,y:0,z:8},false,[],true),'water');assert.equal(f.classify({x:8,y:0,z:8},true,[],true),'character');assert.equal(f.classify({x:8,y:0,z:8},false,[],false),'concrete');assert.equal(f.classify({x:8,y:0,z:8},false,[],false,true),'dirt');
for(const d of [.31,1,5,30,75])for(let i=0;i<=100;i++){const k=modules['incoming-feedback.js'].tracerSegment(d,i/100,.1,2);assert(k.len>=0&&k.len<=2.000001&&k.center-k.len/2>=-1e-9&&k.center+k.len/2<=d+1e-9);samples++;}
for(let i=0;i<1000;i++){const p=f.camoPulse(i/60,1,true);assert(p>=.1&&p<=.4);samples++;}
const flash=fs.readFileSync(path.join(root,'assets/textures/hof173/flash.png'));assert.equal(flash.readUInt32BE(16),128);assert.equal(flash[25],6);
console.log(`PASS ${samples} tracer and camo samples; 7 surface cases; NPC flash texture.`);
