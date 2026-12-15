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
assert(eg.ENVIRONMENTS.day.direction[2]<-.8&&eg.ENVIRONMENTS.day.direction[1]>-.5,'low sun from the north, across the team axis');
assert.equal(eg.ENVIRONMENTS.day.sunColor,'#ffb878');
assert.notEqual(hb.ENVIRONMENTS.day.sunColor,eg.ENVIRONMENTS.day.sunColor,'Harbor day keeps its own preset');

// Layout and navigation on End Game.
const modules={'graphics.js':{MAP300:'endgame'}};
vm.runInNewContext(slice('world.js'),{modules,Math,Number,Float64Array,Int32Array,Set,Map,Array,Object});
const w=modules['world.js'];
assert(w.objects.length>200,'End Game has its own cover');
assert.equal(w.ramps.length,3,'NW block, NE hall and central outpost stairs');
assert.equal(JSON.stringify(w.ramps.map(r=>[r.x,r.z,r.sign,r.axis])),'[[21,27.3,1,"x"],[-15.6,17,1,"z"],[9,5,1,"z"]]');
for(const team of ['blue','red'])for(const [x,z] of w.spawns[team])assert(!w.blocked(x,z,0,1.2),`spawn ${team} ${x},${z} is clear`);
const nodes=[];for(let x=-32;x<=32;x+=4)for(let z=-28;z<=28;z+=4)if(!w.blocked(x,z,0,.55))nodes.push([x,z]);
assert(nodes.length>200);
const [bx,bz]=w.spawns.blue[0];
for(const [x,z] of nodes)assert(w.path(bx,bz,x,z).length,`node ${x},${z} reachable from blue spawn`);
// Every stair climbs smoothly from the ground to its 3.1m roof, the roof is walkable from the top, and nobody walks under it.
for(const r of w.ramps){const ax=r.axis==='x',at=a=>ax?[r.x+a,r.z]:[r.x,r.z+a];let last=0;
 for(let a=-4;a<=4.001;a+=.2){const [x,z]=at(r.sign*a),h=w.floorAt(x,z,last+.3);assert(h>=last-.01&&h-last<.25,`stair ${r.x},${r.z} step at ${a.toFixed(1)}`);last=h;}
 assert(last>3.0);const [tx,tz]=at(r.sign*4.8);assert.equal(w.playerFloor235(tx,tz,3.05),3.1,`roof is walkable from the stair top at ${r.x},${r.z}`);
 const [ux,uz]=at(r.sign*3.5);assert(w.blocked(ux,uz,0,.42,1.7),`the space under the high end of stair ${r.x},${r.z} is solid`);}
console.log('PASS End Game:',{objects:w.objects.length,nodes:nodes.length,ramps:w.ramps.length});
