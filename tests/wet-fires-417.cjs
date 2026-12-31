// 4.1.7: the fires' reflections are written into the shader as constants. Babylon asks a plugin which code points it uses from
// inside super(), before its own fields exist: it must name them then, or the water on the low tier silently loses them.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const a=src.indexOf('let Wet417=null;'),z=src.indexOf('const bday416=',a);assert(a>0&&z>a);
const early=[],B={MaterialPluginBase:class{constructor(m){early.push(Object.keys(this.getCustomCode('fragment')||{}));m.plugin=this;}}};
const {code,add}=vm.runInNewContext(src.slice(a,z)+';({code:wetCode417,add:wet417})',{console});
const fires=[[1.5,2.2,1.1,1.1],[-58,.8,28,2.4,70]];
for(const std of [true,false])for(const water of [true,false]){if(std&&!water)continue;const o={water,std,reach:20},c=code(fires,o),all=Object.values(c).join('\n');
 assert(!/undefined|NaN|\[object/.test(all),'no broken constants');assert.equal(all.split('{').length,all.split('}').length,'braces match');
 assert.equal((c.CUSTOM_FRAGMENT_DEFINITIONS.match(/vec3 d=/g)||[]).length,fires.length);assert(!/smoothstep\((\d+\.\d+),(\d+\.\d+),h/.test(all.replace(/smoothstep\((\d+\.\d+),(\d+\.\d+),h/g,(m,x,y)=>+x<+y?'':m)),'smoothstep edges rise');
 const m={};add(B,m,fires,o);assert.deepEqual([...early.pop()].sort(),Object.keys(c).sort());assert.equal(m.plugin.getCustomCode('fragment').CUSTOM_FRAGMENT_BEFORE_FOG,c.CUSTOM_FRAGMENT_BEFORE_FOG);assert.equal(m.plugin.getCustomCode('vertex'),null);}
console.log('wet fires ok');
