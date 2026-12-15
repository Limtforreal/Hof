// 3.1 End Game: map selection, a fair point-symmetric layout, a fully connected bot graph, the barracks
// stairs reaching the roof, spawns kept clear and the sunset preset only on End Game.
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
assert.equal(w.ramps.length,2,'one barracks stair per side');
const key=o=>[o.x,o.z,o.w,o.d,o.h,o.y].map(v=>Math.round(v*100)/100).join(',');
const all=new Set(w.objects.map(key));
for(const o of w.objects)assert(all.has(key({...o,x:-o.x,z:-o.z})),'every collider has a mirrored twin: '+key(o));
assert.equal(JSON.stringify(w.ramps.map(r=>[r.x,r.z,r.sign])),'[[-28.4,21.2,1],[28.4,-21.2,-1]]');
for(const team of ['blue','red'])for(const [x,z] of w.spawns[team])assert(!w.blocked(x,z,0,1.2),`spawn ${team} ${x},${z} is clear`);
const nodes=[];for(let x=-32;x<=32;x+=4)for(let z=-28;z<=28;z+=4)if(!w.blocked(x,z,0,.55))nodes.push([x,z]);
assert(nodes.length>200);
for(const [x,z] of nodes)assert(w.path(-33,0,x,z).length,`node ${x},${z} reachable from blue spawn`);
// The stair climbs smoothly from the yard to the 3.1m barracks roof, and nobody walks under it.
let last=0;for(let z=17.2;z<=25.2;z+=.2){const h=w.floorAt(-28.4,z,last+.3);assert(h>=last-.01&&h-last<.25,`stair step at z=${z.toFixed(1)}`);last=h;}
assert(last>3.0);assert.equal(w.playerFloor235(-26.4,25,3.05),3.1,'roof is walkable from the stair top');
assert(w.blocked(-28.4,24.5,0,.42,1.7),'the space under the high end of the stair is solid');
console.log('PASS End Game:',{objects:w.objects.length,nodes:nodes.length,ramps:w.ramps.length});
