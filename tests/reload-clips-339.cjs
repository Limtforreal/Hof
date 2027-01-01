// Every weapon has a reload clip and an inspect clip that decodes, starts and ends on the grip, and moves parts its model really has.
const cur=require('./current-build.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/'+cur.runtimeFile),'utf8'),modules={};
const cut=(a,b)=>{const i=src.indexOf(a);assert(i>=0,a);return src.slice(i,src.indexOf(b,i));};
vm.runInNewContext(cut("modules['reload339.js']=","modules['gunfeel.js']="),{modules,atob,Uint8Array,Int16Array,Int8Array,Float32Array,Math});
const {decode,sample}=modules['reload339.js'],names=vm.runInNewContext(cut('const PART_NAMES339=','\n').replace('const PART_NAMES339=','').replace(/;$/,''));
const tag='async function boot(){catalog=',catalog=JSON.parse(cut(tag,"};options('weapon'").slice(tag.length)+'}'),sounds=new Set([...cut('const RELOAD=','\n').matchAll(/'([a-z_]+)'/g)].map(m=>m[1]));
let clips=0,bytes=0;
for(const w of catalog.WEAPONS.filter(w=>!w.hidden&&fs.existsSync(path.join(root,'assets/models/weapons',w.file)))){
 const text=fs.readFileSync(path.join(root,'assets/models/hands/reload_v339',(w.id==='valk9'?'venomous_hole':w.id)+'.json'),'utf8'),file=decode(JSON.parse(text));if(w.id!=='valk9')bytes+=text.length;assert(file.tac&&file.look,w.id);assert.equal(w.rld,Math.round(file.tac.dur*1000),w.id+' shows its real reload time');
 const glb=fs.readFileSync(path.join(root,'assets/models/weapons',w.file)),nodes=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12))).nodes.map(n=>n.name||'');
 for(const part of Object.keys(file.parts)){const match=names.find(([n])=>n===part)?.[1];assert(match&&nodes.some(n=>match.test(n)),w.id+' has no '+part);}
 for(const kind of ['tac','empty','cycle','look']){const c=file[kind];if(!c)continue;clips++;const at=w.id+' '+kind;
  assert.equal(c.rows.length,c.n*c.width,at);assert.equal(c.bends.length,c.n*c.joints.length*60,at);assert(Math.abs(c.dur*30+1-c.n)<=1.5,at+' length');
  const a=Float32Array.from(sample(c,0).row),z=sample(c,1).row;for(const n of ['gun','left','right'])if(n in c.at)for(let i=0;i<c.size[n];i++)assert(Math.abs(a[c.at[n]+i]-z[c.at[n]+i])<.004,at+' '+n+' does not return to the grip');
  for(const n of c.joints){assert(a[c.at[n]+7]>.99,at+' starts on the grip');for(let k=0;k<=c.n*3;k++){const r=sample(c,k/(c.n*3)).row,i=c.at[n],q=Math.hypot(r[i+3],r[i+4],r[i+5],r[i+6]);assert(q>.93&&q<1.01,at+' '+n+' turn '+q);}}
  if(kind!=='cycle'){assert(c.seat>0&&c.seat<=c.ready&&c.ready<=c.dur,at+' seat and ready');assert(c.cues.length,at);let last=0;for(const [t,name] of c.cues){assert(t>=last&&t<=1&&sounds.has(name),at+' cue '+name+' '+t);last=t;}}
 }
 // Looking the weapon over takes a part off it and leaves everything where it was.
 const c=file.look,part=['mag','prop','cylinder','barrels'].find(n=>n in c.at),i=c.at[part];let away=0;for(let k=0;k<=90;k++){const r=sample(c,k/90).row;away=Math.max(away,part==='prop'?r[i+7]:c.size[part]===1?r[i]:Math.hypot(r[i],r[i+1],r[i+2]));}assert(away>(part==='mag'?.1:part==='cylinder'?.01:.9),w.id+' looks at nothing '+part+' '+away);
 for(const [n,at] of Object.entries(c.at))if(n!=='gun'&&!c.joints.includes(n)&&w.id!=='minigun')for(const u of [0,1]){const r=sample(c,u).row;assert(n==='prop'?r[at+7]===0:Math.hypot(...(c.size[n]===1?[r[at]]:[r[at],r[at+1],r[at+2]]))<.002,w.id+' '+n+' is not back');}}
assert(clips>70);assert(bytes<1100e3,'clips stay small: '+bytes);
console.log(`PASS ${clips} reload and inspect clips, ${(bytes/1024).toFixed(0)} KB in all`);
