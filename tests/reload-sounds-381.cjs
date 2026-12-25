// Every reload and inspect cue of every gun finds a recording that ships, offline too.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('src/aegis-2.4.6.js','utf8'),c=vm.createContext({modules:{},window:{},console});
vm.runInContext(src.slice(src.indexOf("modules['combat-audio.js']="),src.indexOf("modules['support-arm.js']=")),c);
const {samples,reloadPart,reloadCues}=c.modules['combat-audio.js'],offline=fs.readFileSync('src/offline.json','utf8'),cats=['ar','smg','lmg','sniper','shotgun','pistol'],dir='assets/models/hands/reload_v339/';
const file=(part,cat)=>samples[part==='shell_in'?'shell_in_0':reloadPart(part,cat)];
let n=0;const check=(cues,cat,who)=>{for(const [,part] of cues){const f=file(part,cat);assert(f,who+' '+part);assert(f.startsWith('reload381/'),f);assert(fs.existsSync('assets/audio/'+f),f);assert(offline.includes('"assets/audio/'+f+'"'),f);n++;}};
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){const j=JSON.parse(fs.readFileSync(dir+f));for(const k of ['tac','empty','look'])if(j[k]?.cues)for(const cat of cats)check(j[k].cues,cat,f);}
for(const cat of cats)for(const id of ['x','m249','python'])check(reloadCues(cat,id),cat,cat+id);
assert.notEqual(file('mag_in','pistol'),file('mag_in','ar'));assert.notEqual(file('charge','smg'),file('charge','ar'));
for(const f of fs.readdirSync('assets/audio/reload381'))assert(Object.values(samples).includes('reload381/'+f),'unused '+f);
console.log('PASS '+n+' reload cues');
