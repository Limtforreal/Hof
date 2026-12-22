// Every weapon that can be used without an optic has iron sights: a front post on the sight line, ahead of the rear notch.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const i=src.indexOf('const IRON_SIGHTS={'),j=src.indexOf('};',i)+2;assert(i>0);
const S=vm.runInNewContext(src.slice(i,j)+'IRON_SIGHTS');
const modules={};vm.runInNewContext(src.slice(src.indexOf("modules['presentation.js']="),src.indexOf("modules['incoming-feedback.js']=")),{modules,Math});
const p=modules['presentation.js'],catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/catalog.json'),'utf8'));
let n=0;for(const w of catalog.WEAPONS.filter(w=>w.file&&!w.defaultOptic&&w.id!=='emp')){
 const s=S[w.id];assert(s,w.id+' has no iron sights');const [x,y,rz,fz,rb,fb]=s;
 assert(s.length===6&&Math.abs(x)<.02,w.id);assert(fz<rz-.05,w.id+' front sight must be ahead of the rear');
 assert(y>fb+.003&&(rb===null||y>rb+.006),w.id+' sights must stand above the gun');
 // Comfortable eye distance at the iron sight FOV: close enough to read, never through the near plane.
 const eye=-p.stableAdsZ({center:[x,y,rz],iron:true,pistol:w.cat==='pistol'},null,.025,54*Math.PI/180)-rz;assert(eye>.15&&eye<.32,w.id+' eye '+eye);n++;}
console.log('PASS iron sights on '+n+' weapons');
