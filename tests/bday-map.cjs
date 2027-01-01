// 4.1.6 B-Day: map selection, a fully connected bot graph, ramps that climb to their top, clear spawns that do not see
// each other, the three lanes about as long for both teams, and the dusk preset only on this map.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const slice=name=>{const a=src.indexOf(`modules['${name}']=`),z=src.indexOf('\n})();',a)+6;assert(a>=0&&z>a,name);return src.slice(a,z);};

// Map selection, read once when the graphics module loads.
function graphicsFor(search,stored){const modules={};const storage={getItem:k=>k==='hof.map'?stored??null:null};
 vm.runInNewContext(slice('graphics.js'),{modules,Math,Number,Object,Array,Set,Map,URLSearchParams,location:search===undefined?undefined:{search},localStorage:storage,console});return modules['graphics.js'];}
assert.equal(graphicsFor('').MAP300,'bday','B-Day is the default map');
assert.equal(graphicsFor('?map=harbor').MAP300,'harbor');
assert.equal(graphicsFor('','harbor').MAP300,'harbor','the lobby choice is remembered');
assert.equal(graphicsFor('?map=bday','harbor').MAP300,'bday','?map= wins over the saved choice');
assert.equal(graphicsFor('','endgame').MAP300,'bday','a phone that still remembers the old map');
assert.equal(graphicsFor('?env=day').MAP300,'harbor','legacy ?env= links stay on Harbor');
const eg=graphicsFor(''),hb=graphicsFor('?map=harbor');
assert.equal(eg.harborEnvironment300(new URLSearchParams('')),'day','B-Day is always at dusk');
assert.equal(hb.harborEnvironment300(new URLSearchParams('')),'night');
assert.notEqual(hb.ENVIRONMENTS.day.sunColor,eg.ENVIRONMENTS.day.sunColor,'Harbor day keeps its own preset');

// Layout and navigation.
const modules={'graphics.js':{MAP300:'bday'}};
vm.runInNewContext(slice('world.js'),{modules,Math,Number,Float64Array,Int32Array,Set,Map,Array,Object});
const w=modules['world.js'];
assert(w.objects.length>200,'its own cover');
assert(w.ramps.length>=4,'landing ramps, the organ loft and the bridge');
assert.equal(JSON.stringify([w.playerHalf235.x??w.playerHalf235[0],w.playerHalf235.z??w.playerHalf235[1]]),'[36.5,26]');
for(const team of ['blue','red']){const L=w.spawns[team];for(const [x,z] of L)for(const [a,b] of [[0,0],[team==='blue'?1:-1,.6]])assert(!w.blocked(x+a,z+b,0,a?.45:1),`spawn ${team} ${x},${z} is clear`);
 assert(L.length>=6&&Math.max(...L.map(p=>p[1]))-Math.min(...L.map(p=>p[1]))>30,'a team starts along the whole side');assert(L.every((p,i)=>L.every((q,j)=>i===j||Math.hypot(p[0]-q[0],p[1]-q[1])>4)),'nobody on top of another');}
const S=JSON.parse(JSON.stringify(vm.runInNewContext('('+src.match(/const STAGE368=(\{.*\});/)[1]+')',{Math}))).bday,spots=vm.runInNewContext(src.match(/const SPOTS368=(\[.*\]);/)[1]);
for(const [x,z] of spots){const c=Math.cos(S.turn),s=Math.sin(S.turn);assert(!w.blocked(S.x+x*c+z*s,S.z-x*s+z*c,0,.4),`winner ${x},${z} stands clear`);}
const nodes=w.nodes.filter(n=>w.reachable(...n));assert(w.nodes.length-nodes.length<=6,'only closed pockets are out of reach');
assert(nodes.length>200);
assert(!w.spawns.blue.some(([x,z])=>w.spawns.red.some(([X,Z])=>w.botSight({x,y:1.6,z},{x:X,y:1.6,z:Z}))),'no spawn sees the other');
const walk=(a,b)=>{let d=0,q=a;const r=w.path(...a,...b);assert(r.length,''+b);for(const p of r){d+=Math.hypot(p[0]-q[0],p[1]-q[1]);q=p;}return d;};
for(const z of [-20,-1.8,20]){const [a,b]=["blue","red"].map(t=>walk(w.spawns[t][1],[0,z]));assert(Math.abs(a-b)<9,`bridge at z ${z}: ${a} and ${b}`);}
// v423: a player runs straight over each bridge, body and all, both ways along some line across it.
for(const z of [-20,0,20]){let open=0;for(let o=-2.4;o<=2.4;o+=.2){let y=w.floorAt(-7,z+o,3)??0,ok=!w.blocked(-7,z+o,y,.42);for(let x=-7;ok&&x<=7;x+=.1){if(w.blocked(x,z+o,y,.42))ok=false;y=w.floorAt(x,z+o,y+.45);}if(ok)open++;}
 assert(open>=5,`bridge at z ${z}: open along ${open} of 25 lines`);}
const [bx,bz]=w.spawns.blue[0];
for(const [x,z] of nodes)assert(w.path(bx,bz,x,z).length,`node ${x},${z} reachable from blue spawn`);
// Every stair climbs smoothly from its foot to its top.
for(const r of w.ramps){const ax=r.axis==='x',at=a=>ax?[r.x+a,r.z]:[r.x,r.z+a],l=r.l/2-.05;let last=r.y0;
 for(let a=-l;a<=l;a+=.2){const h=w.floorAt(...at(r.sign*a),last+.3);assert(h>=last-.01&&h-last<.3,`stair ${r.x},${r.z} step at ${a.toFixed(1)}: ${last} to ${h}`);last=h;}
 assert(last>r.y1-.35,`stair ${r.x},${r.z} ends at ${last}`);}
// The seen map is one file, and every model it places exists.
for(const [file,most] of [['bday',2.8e5],['low',9e4/* light enough for weak phones */]]){const head=fs.readFileSync(path.join(__dirname,'../assets/models/'+file+'/map_v423.bin'));const groups=JSON.parse(head.subarray(4,4+head.readUInt32LE(0))).groups;
 const n=groups.reduce((n,g)=>n+g.i/3,0);assert(n<most,`${file}: ${n} triangles`);assert(groups.some(g=>g.m==='outer'),'the land beyond');}
const MAP416=JSON.parse(src.slice(src.indexOf('const MAP416=')+13,src.indexOf('// bday416:end')).trim().replace(/;$/,''));
for(const m of new Set(MAP416.props.map(p=>p.m)))assert(['bday','harbor3'].some(d=>fs.existsSync(path.join(__dirname,'../assets/models',d,m+'.glb'))),m);
// v423: the sea moves over the sand on every device, and its foam, the strong phones' pictures and the decoders they need are there.
const B423=src.slice(src.indexOf('function buildBDay416'),src.indexOf('function buildWorld'));assert.match(B423,/surf423\(B,s,T\('surf_256\.webp'\),pbr\)/);assert.match(B423,/surf\.advance\(dt\)/);
const ktx=fs.readFileSync(path.join(__dirname,'../src/hof-ktx-1.0.js'),'utf8');
for(const [,k] of B423.matchAll(/surface\('[a-z ]+','([a-z]+)'/g)){assert(fs.existsSync(path.join(__dirname,`../assets/textures/bday423/${k}_${k==='trim'?1024:512}.jpg`)),k);if(k!=='trim')for(const e of ['','_n','_orm'])assert(ktx.includes(`bday423/1k/${k}${e}.webp"`),`1K ${k}${e} is packed for strong phones`);}
for(const [,w] of ktx.matchAll(/'((?:uastc|zstd|msc)[a-z0-9_]*)'/g))assert(['.wasm','.js'].some(e=>fs.existsSync(path.join(__dirname,'../vendor/ktx2/'+w+e))),w);
console.log('PASS B-Day:',{objects:w.objects.length,nodes:nodes.length,ramps:w.ramps.length});
