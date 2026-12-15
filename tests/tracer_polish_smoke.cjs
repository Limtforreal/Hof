const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/aegis-1.9.2.js'),'utf8'),modules={};
for(const name of ['polish174.js','tracer-polish.js']){const a=src.indexOf(`modules['${name}']=`),b=src.indexOf('\n})();',a)+6;assert(a>=0&&b>a,`missing ${name}`);vm.runInNewContext(src.slice(a,b),{modules,Math,Number});}
const tracer=modules['tracer-polish.js'];
for(const [id,primary,secondary] of [['cosmic','#c084fc','#bf40ff'],['toxic','#4ade80','#38ff59'],['damascus','#38bdf8','#40b8ff'],['magma','#f97316','#ff5c0a'],['frost','#7dd3fc','#33bfff']]){
 for(const mobile of [true,false])for(const q of ['low','medium','high','ultra']){const p=tracer.style(primary,secondary,false,q,mobile);assert.match(p.outerColor,/^#[0-9a-f]{6}$/i);assert.match(p.coreColor,/^#[0-9a-f]{6}$/i);assert(p.outerWidth>p.coreWidth*2.5);assert(p.headSize>p.coreWidth*1.8);assert(p.maxLength>=13);assert(p.speed<=210);assert(p.outerAlpha>=.28&&p.coreAlpha>.9);}}
const npc=tracer.style('#ffe8bd','#e4b67b',true,'medium',true);assert(npc.maxLength<5&&npc.outerWidth<tracer.style('#c084fc','#bf40ff',false,'medium',true).outerWidth);
const mobile=tracer.style('#c084fc','#bf40ff',false,'medium',true),seg=tracer.segment(40,.04,mobile.speed,mobile.maxLength);assert.equal(seg.front,6.8);assert.equal(seg.tail,0);assert(seg.length>6.7);
const later=tracer.segment(40,.10,mobile.speed,mobile.maxLength);assert(later.length>13&&later.length<=13.5&&later.tail>0);
const polish=modules['polish174.js'];let v={x:0,y:0};for(const fps of [20,30,40,60,120]){v={x:0,y:0};for(let i=0;i<fps;i++)v=polish.motionVector(v,.012,-.006,1/fps,true);assert(Number.isFinite(v.x)&&Number.isFinite(v.y));assert(Math.abs(v.x)<=.0052&&Math.abs(v.y)<=.0042);}
assert(src.includes("CreateSphere('tracer projectile head'"));assert(src.includes('tr.outer.scaling.set(st.outerWidth,len*1.10,st.outerWidth)'));assert(src.includes('tr.head.position.copyFrom(tr.headPosition)'));assert(src.includes('function adaptMobileResolution(fps)'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert(html.includes('src/aegis-1.9.2.js?v=192'));assert(!html.includes('src/aegis-1.9.1.js?v=191'));
console.log('PASS vivid camo-matched beam, mobile-visible trail length/speed, projectile head, NPC restraint and motion smoothing.');
