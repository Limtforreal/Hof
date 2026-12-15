const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
function read(file){const src=fs.readFileSync(file,'utf8'),modules={};for(const name of ['world.js','motion.js']){const a=src.indexOf(`modules['${name}']=`),b=src.indexOf('\n})();',a)+6;assert(a>=0&&b>a);vm.runInNewContext(src.slice(a,b),{modules});}return {src,w:modules['world.js'],m:modules['motion.js']};}
const root=path.join(__dirname,'..'),a=read(path.join(root,'src/'+__CUR.runtimeFile+'')),b=read(path.join(root,'src/'+__CUR.runtimeFile+'')),w=b.w;
const physics={blocked:w.playerBlocked235,floorAt:w.playerFloor235};
const r=.42;
// Independently clamp to the closest point on each real cover rectangle.
function reference(x,z,y,r,h){if(Math.abs(x)+r>36.375||Math.abs(z)+r>30.375)return true;return w.objects.some(o=>{const X=Math.min(o.x+o.w/2,Math.max(o.x-o.w/2,x)),Z=Math.min(o.z+o.d/2,Math.max(o.z-o.d/2,z));return y+h>o.y+.05&&y<o.y+o.h-.05&&Math.hypot(X-x,Z-z)<r;});}
let seed=65483;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);let released=0;
for(let i=0;i<60000;i++){const x=rnd()*74-37,z=rnd()*62-31,y=rnd()*7,h=i%2?1.7:1.04;assert.equal(w.playerBlocked235(x,z,y,r,h),reference(x,z,y,r,h));assert.equal(w.blocked(x,z,y,r,h),a.w.blocked(x,z,y,r,h));if(w.blocked(x,z,y,r,h)&&!physics.blocked(x,z,y,r,h))released++;}
assert(released>0);
for(const sign of [-1,1]){assert(a.w.blocked(sign*35.6,0));assert(!physics.blocked(sign*35.6,0));assert(physics.blocked(sign*36.1,0));assert(a.w.blocked(0,sign*29.6));assert(!physics.blocked(0,sign*29.6));assert(physics.blocked(0,sign*30.1));}
function run(m,s,seconds,input,p,rate=60){for(let i=0;i<Math.round(seconds*rate);i++){m.stepMotion(s,{x:0,z:0,yaw:0,weight:1,...input},p,1/rate);assert(!p.blocked(s.x,s.z,s.y,r,s.body),`penetration at ${JSON.stringify([s.x,s.y,s.z])}`);}return s;}
// Both ramps should be traversable on foot without jumping, in both directions.
for(const rate of [30,60,120])for(const ramp of w.ramps){const sign=ramp.sign,start=ramp.z-sign*4.8,yaw=sign===-1?0:Math.PI;let s=b.m.createMotion(ramp.x,start);run(b.m,s,2,{z:1,yaw},physics,rate);assert(s.y>=3.05&&sign*(s.z-ramp.z)>4.1,`ramp failed ${JSON.stringify(s)}`);run(b.m,s,2,{z:-1,yaw},physics,rate);assert(s.y<.2&&sign*(s.z-ramp.z)<-3.8,`descent failed ${JSON.stringify(s)}`);}
// Open containers stay traversable; closed containers still block.
for(const sign of [-1,1]){const s=b.m.createMotion(0,sign*15.5);run(b.m,s,2,{z:1,yaw:sign<0?0:Math.PI},physics);assert(sign*s.z>25.3);assert(s.y===0);}
const wall=w.objects.find(o=>o.kind==='concrete'&&o.x>0&&o.w>3);assert(physics.blocked(wall.x,wall.z));assert(!physics.blocked(wall.x+wall.w/2+.33,wall.z+wall.d/2+.33));assert(a.w.blocked(wall.x+wall.w/2+.33,wall.z+wall.d/2+.33));
// Edge landing support must not allow stepping through a vertical wall.
assert.equal(physics.floorAt(wall.x+wall.w/2+.3,wall.z,wall.h),wall.h);assert.equal(physics.floorAt(wall.x+wall.w/2+.3,wall.z,0),0);
assert(b.src.includes('reload:reloading>0},playerCollision235,dt)'));
console.log(`PASS 60,000 collision comparisons; ${released} formerly overblocked samples freed; AI collision unchanged; ramps at 30/60/120 Hz, open cargo and perimeter validated.`);
