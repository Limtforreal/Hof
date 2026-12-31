// 4.18: the colour style and vibrance. The colour cube (numbers) and the materials (GLSL) must stay the same sum.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),__CUR=require('./current-build.cjs');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src',__CUR.runtimeFile),'utf8');
const a=src.indexOf('const MOODS='),z=src.indexOf('function lut(env,map,m=',a);assert(a>0&&z>a);
const {mood,tone}=new Function('const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));'+src.slice(a,z)+';return {mood,tone};')();
const near=(x,y,m)=>x.forEach((v,i)=>assert(Math.abs(v-y[i])<1e-9,m)),chroma=c=>Math.max(...c)-Math.min(...c);
near(tone([.2,.5,.7],mood('natural',0)),[.2,.5,.7],'natural without vibrance changes nothing');
const pale=[.45,.5,.55],loud=[.1,.5,.9],v=mood('natural',1);
assert(chroma(tone(pale,v))/chroma(pale)>1.5,'pale colours come alive');assert(chroma(tone(loud,v))/chroma(loud)<1.05,'loud ones are left alone');
for(const s of ['natural','cinematic','vivid'])for(const k of [0,.5,1]){const m=mood(s,k);let last=-1;
 for(let i=0;i<=40;i++){const c=tone([i/40,i/40,i/40],m),l=.2126*c[0]+.7152*c[1]+.0722*c[2];assert(l>last,'greys keep their order');last=l;assert(c.every(x=>x>=0&&x<=1));}
 const dark=tone([.12,.12,.12],m);assert(.2126*dark[0]+.7152*dark[1]+.0722*dark[2]>.1,'dark corners stay readable');}
assert.deepEqual(mood('bogus','x'),mood('cinematic',0));
// The GLSL twin, run as numbers with what the plugin hands it.
const glsl=src.match(/vec3 moodOut\(mediump vec3 c\)\{(.*?)\}\n/)[1],bind=src.match(/if\(M\)\{(const z=.*?;)u\.update/)[1];assert(src.includes("u.updateFloat3('moodGain',M.punch,M.sat+z,z)")&&src.includes("u.updateFloat3('moodLight',...M.light.map((v,i)=>v-M.shadow[i]))"));
assert.equal(glsl,'c+=c*(1.-c)*(c-.28)*moodGain.x;mediump float l=dot(c,vec3(.2126,.7152,.0722));mediump vec3 d=c-l;return l+d*(moodGain.y-moodGain.z*min(1.,8.*dot(d,d)))+l*(moodDark+moodLight*l);','change tone() and the sum below with it');
for(const s of ['cinematic','vivid'])for(const c0 of [pale,loud,[.05,.08,.1]]){const M=mood(s,.5),z=new Function('M',bind+'return z;')(M),c=c0.map(v=>v+v*(1-v)*(v-.28)*M.punch),l=.2126*c[0]+.7152*c[1]+.0722*c[2],d=c.map(v=>v-l),q=d.reduce((a,v)=>a+v*v,0);
 near(d.map((v,i)=>Math.min(1,Math.max(0,l+v*(M.sat+z-z*Math.min(1,8*q))+l*(M.shadow[i]+(M.light[i]-M.shadow[i])*l)))),tone(c0,M),'cube and materials agree');}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');for(const id of ['gfxMood','gfxVibrance']){assert(html.includes(`id="${id}"`));assert(src.match(/settingIds=\[[^\]]*\]/)[0].includes(`'${id}'`),id+' is saved');}
console.log('colour style ok');
