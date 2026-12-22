// Deaths: every clip the game asks for exists, fits the operator's joints and lasts a middle length; the fall goes away from
// the shot, never into a wall.
const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'src/aegis-2.4.6.js'),'utf8');
const glb=f=>{const b=fs.readFileSync(path.join(root,'assets/models/operators',f));return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));};
const d=glb('hof_deaths_v337.glb');assert(js.includes("'hof_deaths_v337.glb'"));
assert.deepStrictEqual(d.animations.map(a=>a.name).sort(),['Back','Front','Head','Left','Right'].map(n=>'Death_'+n));
for(const f of ['hof_operator_v327.glb','hof_operator_low_v327.glb']){
 const names=new Set(glb(f).nodes.map(n=>n.name));
 for(const a of d.animations)for(const c of a.channels){assert(names.has(d.nodes[c.target.node].name),f+' '+d.nodes[c.target.node].name);assert(['rotation','translation'].includes(c.target.path));}
}
// b.dead is 2.5 s for bots and the player respawns after 2.4 s: the body must be still before that
for(const a of d.animations){const s=Math.max(...a.samplers.map(x=>d.accessors[x.input].max[0]));assert(s>=1.2&&s<=1.7,a.name+' '+s);}

const cut=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const side=new Function(cut('const DEATH_WAY337','function startDeath337')+';return deathSide337;')();
for(const yaw of [0,.8,-2.1,Math.PI]){
 // a shot travelling along the operator's own axes: f forward, l to its left
 const s=Math.sin(yaw),c=Math.cos(yaw),go=(f,l,vf=0,head=false,free)=>side(yaw,f*s+l*c,f*c-l*s,vf*s,vf*c,head,free);
 assert.strictEqual(go(-1,.2),'Back');assert.strictEqual(go(1,.2),'Front');assert.strictEqual(go(.1,1),'Left');assert.strictEqual(go(.1,-1),'Right');
 assert.strictEqual(go(-1,0,0,true),'Head');assert.strictEqual(go(-1,0,5),'Front','running forward carries on forward');
 assert.strictEqual(go(-1,0,0,false,(x,z)=>x*s+z*c>-.5),'Front','no room behind');assert.strictEqual(go(-1,0,0,false,()=>false),'Back','boxed in');
}
// taking one operator away must not take the shadow and flash material the others use
const gone=[],shared={blob:{},flash:{}},own={},mesh=m=>({material:m}),kids=[shared.blob,shared.flash,own,null].map(mesh);
new Function('blobMaterial','botFlashMat',cut('function disposeActor337','let blobMaterial=null')+';return disposeActor337;')(shared.blob,shared.flash)({getChildMeshes:()=>kids,dispose(){for(const k of kids)if(k.material)gone.push(k.material);}},null);
assert.deepStrictEqual(gone,[own]);assert.strictEqual(gone[0],own);
console.log('deaths-337 ok');
