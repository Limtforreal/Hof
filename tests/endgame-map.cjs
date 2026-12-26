// 3.1 End Game: map selection, the walled-compound layout, a fully connected bot graph, the three
// stairs reaching their roofs, spawns kept clear and the sunset preset only on End Game.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const slice=name=>{const a=src.indexOf(`modules['${name}']=`),z=src.indexOf('\n})();',a)+6;assert(a>=0&&z>a,name);return src.slice(a,z);};

// Map selection, read once when the graphics module loads.
function graphicsFor(search,stored){const modules={};const storage={getItem:k=>k==='hof.map'?stored??null:null};
 vm.runInNewContext(slice('graphics.js'),{modules,Math,Number,Object,Array,Set,Map,URLSearchParams,location:search===undefined?undefined:{search},localStorage:storage,console});return modules['graphics.js'];}
assert.equal(graphicsFor('').MAP300,'endgame','End Game is the default map');
assert.equal(graphicsFor('?map=harbor').MAP300,'harbor');
assert.equal(graphicsFor('','harbor').MAP300,'harbor','the lobby choice is remembered');
assert.equal(graphicsFor('?map=endgame','harbor').MAP300,'endgame','?map= wins over the saved choice');
assert.equal(graphicsFor('?env=day').MAP300,'harbor','legacy ?env= links stay on Harbor');
const eg=graphicsFor(''),hb=graphicsFor('?map=harbor');
assert.equal(eg.harborEnvironment300(new URLSearchParams('')),'day','End Game is always the sunset environment');
assert.equal(hb.harborEnvironment300(new URLSearchParams('')),'night');
assert(eg.ENVIRONMENTS.day.direction[2]<-.7&&eg.ENVIRONMENTS.day.direction[1]>-.6,'low evening sun');
assert.equal(eg.ENVIRONMENTS.day.sunColor,'#ffc692');
assert.notEqual(hb.ENVIRONMENTS.day.sunColor,eg.ENVIRONMENTS.day.sunColor,'Harbor day keeps its own preset');

// Layout and navigation on End Game.
const modules={'graphics.js':{MAP300:'endgame'}};
vm.runInNewContext(slice('world.js'),{modules,Math,Number,Float64Array,Int32Array,Set,Map,Array,Object});
const w=modules['world.js'];
assert(w.objects.length>200,'End Game has its own cover');
assert(w.ramps.length>=2,'the stairs of the north block and the outpost');
assert.equal(JSON.stringify([w.playerHalf235.x??w.playerHalf235[0],w.playerHalf235.z??w.playerHalf235[1]]),'[19.4,25.8]');
for(const team of ['blue','red'])for(const [x,z] of w.spawns[team])assert(!w.blocked(x,z,0,1),`spawn ${team} ${x},${z} is clear`);
const nodes=w.nodes.filter(n=>w.reachable(...n));assert(w.nodes.length-nodes.length<=6,'only closed pockets are out of reach');
assert(nodes.length>200);
const [bx,bz]=w.spawns.blue[0];
for(const [x,z] of nodes)assert(w.path(bx,bz,x,z).length,`node ${x},${z} reachable from blue spawn`);
// Every stair climbs smoothly from its foot to its top.
for(const r of w.ramps){const ax=r.axis==='x',at=a=>ax?[r.x+a,r.z]:[r.x,r.z+a],l=r.l/2-.05;let last=r.y0;
 for(let a=-l;a<=l;a+=.2){const h=w.floorAt(...at(r.sign*a),last+.3);assert(h>=last-.01&&h-last<.3,`stair ${r.x},${r.z} step at ${a.toFixed(1)}: ${last} to ${h}`);last=h;}
 assert(last>r.y1-.35,`stair ${r.x},${r.z} ends at ${last}`);}
// The seen map is one file, and every model it places exists.
const head=fs.readFileSync(path.join(__dirname,'../assets/models/endgame/map_v402.bin'));const groups=JSON.parse(head.subarray(4,4+head.readUInt32LE(0))).groups;
assert(groups.reduce((n,g)=>n+g.i/3,0)<8e4,'light enough for weak phones');
const MAP402=JSON.parse(src.slice(src.indexOf('const MAP402=')+13,src.indexOf('// endgame402:end')).trim().replace(/;$/,''));
for(const m of new Set(MAP402.props.map(p=>p.m)))assert(['endgame','harbor3'].some(d=>fs.existsSync(path.join(__dirname,'../assets/models',d,m+'.glb'))),m);
console.log('PASS End Game:',{objects:w.objects.length,nodes:nodes.length,ramps:w.ramps.length});
