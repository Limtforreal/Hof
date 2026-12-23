// First-person hands: the two rigged arms carry every joint the grip solver turns, every weapon has a grip point, and the
// solver's distance test is right.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src',__CUR.runtimeFile),'utf8'),dir=path.join(root,'assets/models/hands');
for(const side of ['left','right']){const b=fs.readFileSync(path.join(dir,'fps_arm_'+side+'_v323.glb')),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12))),names=g.nodes.map(n=>n.name);
 for(const j of ['Twist','Wrist',...['thumb','index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>f+k))])assert(names.includes(j),side+' '+j);
 assert.deepStrictEqual(g.materials.map(m=>m.name).sort(),['mat_glove','mat_uniform']);
 const tris=g.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+g.accessors[p.indices].count/3,0);assert(tris<16000,side+' '+tris+' triangles');}
for(const k of ['albedo','normal','orm'])assert(fs.existsSync(path.join(dir,'glove_'+k+'_v323.jpg')));
assert(fs.readFileSync(path.join(dir,'GENERIC_HAND_LICENSE_MIT.txt'),'utf8').includes('2019 Amazon'));
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>0&&j>i,a);return src.slice(i,j);};
const grip=vm.runInNewContext(cut('const GRIP323=','const SUPPORT323=')+';GRIP323'),catalog=JSON.parse(fs.readFileSync(path.join(root,'src/catalog.json'),'utf8'));
let n=0;for(const w of catalog.WEAPONS.filter(w=>w.file&&!['emp','intervention'].includes(w.id))){assert(grip[w.id]?.every(Number.isFinite),w.id+' has no grip point');n++;}
const dist=vm.runInNewContext(cut('function pointTriangle323','// Weapon triangles within')+';pointTriangle323');
let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647*2-1;
for(let k=0;k<200;k++){const t=Array.from({length:9},R),p=[R(),R(),R()];let best=9;const N=60;
 for(let i=0;i<=N;i++)for(let j=0;j<=N-i;j++){const u=i/N,v=j/N,w=1-u-v;let d=0;for(let c=0;c<3;c++)d+=(p[c]-w*t[c]-u*t[3+c]-v*t[6+c])**2;best=Math.min(best,d);}
 const d=Math.sqrt(dist(...p,t,0));assert(d<=Math.sqrt(best)+1e-9&&Math.sqrt(best)-d<.03,'triangle '+k+' '+d+' '+Math.sqrt(best));}
// Any operator skin dresses the arms: nothing in the material code names a skin.
const skins=cut('function skinViewArms341','async function setupArms');assert(skins.includes('def.tex')&&skins.includes('def.glove||GLOVE_TINT323')&&!/desert|arctic|forest/.test(skins));
// The crane beacons light only what is within reach; otherwise a weapon equipped during a blink loses its light slots.
assert(src.includes('l._aegisLocalReceiverCount=receivers.length;')&&!src.includes('if(mobile){const receivers=')&&src.includes('light._aegisLocalReceiverCount>0&&(mobile||pulse>.02)'));
// Long guns stay an arm's length off (closer, the stock alone fills a corner of a phone screen), and sleeves run past the elbow.
const HOLD339=new Function(cut('const HOLD339=','\n')+';return HOLD339')();for(const [id,h] of Object.entries(HOLD339))assert(-.39+h[2]<=-.32+1e-9,id+' is held '+(.39-h[2]).toFixed(2)+' m from the eye');
{const d={position:[0,.1,0, 0,.3,0, .05,.3,0],uv:[0,1/3, 0,1, 0,1]};new Function(cut('function longSleeve340','async function setupArms')+';return longSleeve340')()({getVerticesData:k=>d[k],setVerticesData(){}},.3);assert.deepStrictEqual(d.position.map(v=>+v.toFixed(3)),[0,.1,0,0,.6,0,.05,.6,0]);assert.deepStrictEqual(d.uv.map(v=>+v.toFixed(3)),[0,.333,0,2,0,2]);}
// Pistols are drawn at the length of the real type, with the reload clips baked at the same size, and other operators point them where they look.
const scale=new Function(cut('const DISPLAY_SCALE=','\n')+';return DISPLAY_SCALE')(),boxes=JSON.parse(cut('const CALIBRATION=','\n').replace('const CALIBRATION=','').replace(/;\s*$/,'')),bake=fs.readFileSync(path.join(root,'tools/reload_v339/bake.py'),'utf8').match(/SCALE = dict\(([^)]*)\)/)[1];
for(const [id,mm] of [['usp',200],['m9',217],['deagle',273],['python',292]]){const b=boxes[id]?.bounds||catalog.WEAPON_SOCKETS[id].bounds,L=(b[1][2]-b[0][2])*scale[id]*1000;assert(Math.abs(L-mm)<14,id+' is '+L.toFixed(0)+' mm long');}
assert.deepStrictEqual(Object.fromEntries(bake.split(', ').map(x=>x.split('=')).map(([k,v])=>[k,+v])),{...scale});
assert(src.includes('side(e.pistol?vec(0,0,-1):e.support.subtract(e.grip))'));
console.log('PASS first-person hands on '+n+' weapons');
