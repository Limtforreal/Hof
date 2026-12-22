// Aiming without an optic uses the sights on the weapon model itself; nothing is added to the gun.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const i=src.indexOf('const IRON_SIGHTS={'),j=src.indexOf('};',i)+2;assert(i>0);assert(!src.includes("'iron sight front'"),'no generated sights');
const S=vm.runInNewContext(src.slice(i,j)+'IRON_SIGHTS'),catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/catalog.json'),'utf8'));
let n=0;for(const w of catalog.WEAPONS.filter(w=>w.file&&!w.defaultOptic&&w.id!=='emp')){
 const s=S[w.id];assert(s&&s.length===5&&s.every(Number.isFinite),w.id+' has no sight line');const [x,ry,rz,fy,fz]=s;
 assert(Math.abs(x)<.02&&fz<rz-.05,w.id+' front sight must be ahead of the rear');
 // Tipping the gun by the live formula puts the front sight on the view axis, and never by an odd-looking angle.
 const a=Math.atan2(ry-fy,rz-fz),dy=fy-ry,dz=fz-rz;assert(Math.abs(dy*Math.cos(a)-dz*Math.sin(a))<1e-9,w.id);assert(Math.abs(a)<.09,w.id+' tilt '+a);n++;}
assert(src.includes('pitch:Math.atan2(iron[1]-iron[3],iron[2]-iron[4])'));console.log('PASS model sight lines on '+n+' weapons');
