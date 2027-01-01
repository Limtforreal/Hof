// Five loadouts: each keeps its own guns, attachments and camo; old and damaged saves still open; a change in a match waits
// for the next life, and everyone in the room hears about it.
const cur=require('./current-build.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('src/'+cur.runtimeFile),cut=(a,b)=>{const i=src.indexOf(a);assert(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const start='async function boot(){catalog=',i=src.indexOf(start)+start.length,catalog=JSON.parse(src.slice(i,src.indexOf("};options('weapon'",i)+1));

// The menu half: the real pick, save and use code over a plain save.
const menu=(saved,owns=[])=>{const box={catalog,saved,owns,Math,JSON,console};box.matchRules={};vm.createContext(box);
 vm.runInContext(`const weaponUrl355=w=>w.file;let playing=false,weapon=null,profiles=saved.profiles||{};const el={value:''},$=()=>el,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),fetched=[],fetch=u=>{fetched.push(u);return Promise.resolve();},saveSettings342=()=>{};
  const normalize=(c,w,p={})=>({optic:p.optic||'iron_sight',camo:p.camo||'original'}),wheelLocked400=w=>!!w?.wheel&&!owns.includes(w.id);
  let previews=0;const queuePreview=()=>{previews++;};function selectWeapon(){weapon=catalog.WEAPONS.find(w=>w.id===el.value);profiles[weapon.id]=normalize(catalog,weapon,profiles[weapon.id]);place376();keepKit343();}
  ${cut('let slot376=','// 3.4.3 five loadouts')}${cut('const KITS343=','function setOptions(')}${cut('const rekit343=','function advanceDead343')}`,box);
 return c=>vm.runInContext(c,box);};
const saved={weapon:'scarl',secondary:'deagle',profiles:{scarl:{optic:'red_dot',camo:'gilded'},deagle:{camo:'magma_core'}}},js=menu(saved);
js("el.value='scarl';selectWeapon()");
const kit=n=>js(`kits343()[${n}]`),plain=o=>JSON.parse(JSON.stringify(o));
assert.deepEqual(plain(kit(0)),{primary:{optic:'red_dot',camo:'gilded',id:'scarl'},secondary:{optic:'iron_sight',camo:'magma_core',id:'deagle'}},'an old save becomes loadout 1');
assert.equal(new Set([1,2,3,4].map(n=>kit(n).primary.id)).size,4);for(const n of [0,1,2,3,4])for(const slot of ['primary','secondary'])assert.equal(catalog.WEAPONS.find(w=>w.id===kit(n)[slot].id).slot,slot);
js('useKit343(1)');assert.equal(js('previews'),1,'the gun on the stage changes with the loadout, not only its name');assert.equal(saved.loadout,1);assert.equal(saved.primary,'mp5');js("el.value='scarl';profiles.scarl={optic:'holo',camo:'original'};selectWeapon()");
assert.deepEqual([kit(0).primary.optic,kit(1).primary.optic],['red_dot','holo'],'the same rifle, built differently');
js('useKit343(0)');assert.deepEqual([js('profiles.scarl.optic'),saved.secondary,saved.weapon],['red_dot','deagle','scarl']);
for(const junk of [null,5,'x',[],[5,null,{primary:7}],[{primary:{id:'deagle'},secondary:{id:'nope'}}]]){const s={weapon:'ak47',loadouts:junk,loadout:'zz'},j=menu(s);j("el.value='ak47';selectWeapon();useKit343(3);useKit343(99)");assert.equal(j('kits343().length'),5);assert.equal(s.loadout,3);}
const relic={weapon:'ak47',loadouts:[null,{primary:{id:'mp40'},secondary:{id:'usp'}}]},locked=menu(relic),open=menu(JSON.parse(JSON.stringify(relic)),['mp40']);locked("el.value='ak47';selectWeapon()");
assert.equal(locked('kits343()[1].primary.id'),'mp5','a wheel weapon that is not owned is not handed out');assert.equal(open('kits343()[1].primary.id'),'mp40');assert.equal(relic.loadouts[1].primary.id,'mp40','and it is still there when it is won');

// Two long guns: the second place takes any gun, never the same one twice, and a pistol never comes first.
{const s={weapon:'ak47',secondary:'usp'},j=menu(s),guns=()=>j("['primary','secondary'].map(k=>pick342(k).id).join()"),choose=id=>j(`el.value='${id}';selectWeapon()`);choose('ak47');assert.equal(guns(),'ak47,usp');
 j("editSlot376('secondary')");assert.equal(j('weapon.id'),'usp');choose('awp');assert.equal(guns(),'ak47,awp','a rifle and a sniper');assert.equal(j('kits343()[0].secondary.id'),'awp','kept in the loadout');
 choose('ak47');assert.equal(guns(),'awp,ak47','the first gun again: they change places');j("editSlot376('primary')");choose('usp');assert.equal(guns(),'awp,usp','a pistol goes second');
 j("editSlot376('primary')");choose('mp5');assert.equal(guns(),'mp5,usp');j("editSlot376('secondary')");choose('mp5');assert(!guns().startsWith('usp')&&guns().endsWith(',mp5')&&!guns().startsWith('mp5'),guns());
 const again=menu(JSON.parse(JSON.stringify({...s,primary:'m24',secondary:'m24'})));again("el.value='m24';selectWeapon()");assert.equal(again("pick342('primary').id===pick342('secondary').id"),false,'a damaged save does not give one gun twice');}

// In a match: nothing changes in the hands now; the new guns are asked for and wait for the next life.
js("rekit343.built=kitKey343();playing=true;useKit343(1)");assert.deepEqual([js('rekit343.want'),js('weapon.id'),js('fetched.length'),js('previews')],[true,'scarl',2,2]);js('useKit343(0)');assert.equal(js('rekit343.want'),false,'changed back: nothing to load');
const life=(want,ready)=>{const box={Math,console,window:{hofGame:{loadout:()=>({weapon:'awp'})}}};vm.createContext(box);
 vm.runInContext(`const phase427=()=>-1;let respawn=2.4,spawned=0,sent=0,done=null,bodies=0;const rekit343={want:${want},busy:false,fresh:false},net233={kit:()=>{sent++;},spawned:()=>{spawned++;}},setupKits342=()=>new Promise(ok=>{done=ok;}),advanceOwnDeath337=()=>{},spawnPlayer=()=>{},loadOwnBody337=()=>{bodies++;};${cut('function advanceDead343','const life343=')}`,box);
 return async(s,go)=>{for(let t=0;t<s&&vm.runInContext('respawn>0',box);t+=.05){vm.runInContext('advanceDead343(.05)',box);await null;}if(go){vm.runInContext('done?.()',box);for(let k=0;k<6;k++)await null;}return [...vm.runInContext('[spawned,sent,bodies]',box)];};};
(async()=>{
 assert.deepEqual(await life(false)(2.6),[1,0,0],'the same loadout: back after 2.4 s');
 const slow=life(true);assert.deepEqual(await slow(9),[0,1,0],'waits for the guns');await slow(0,true);assert.deepEqual(await slow(1),[1,1,1],'and comes back with them');

 // Online: the host cleans it up, keeps it for late joiners and tells the others.
 const box={console,crypto:require('node:crypto').webcrypto,performance:{now:()=>1000},setInterval:()=>0,clearInterval(){},setTimeout(){},localStorage:{getItem:()=>null,setItem(){}},location:{port:'',protocol:'https:',href:'https://x/',search:''},document:{readyState:'loading',addEventListener(){}},addEventListener(){},URLSearchParams};box.window=box;box.sessionStorage=box.localStorage;
 vm.runInNewContext(read('src/hof-net-1.0.js'),box);const {Host,PROTO}=box.hofNet,host=new Host({code:'ABCDE',via:'test',roomName:'T',perTeam:1});
 const [a,b]=[0,1].map(i=>{const p={open:true,got:[],send(m){this.got.push(m);},close(){}};host.attach(p);p.onmessage({t:'hello',v:PROTO,pid:'p'+i,weapon:'ak47',side:'usp'});return p;});
 a.onmessage({t:'kit',weapon:'awp',camo:'<b>Gold',side:'deagle',extra:1});assert.deepEqual(plain(b.got.filter(m=>m.t==='kit')),[{t:'kit',pid:'p0',weapon:'awp',camo:'bold',side:'deagle',sideCamo:'original',up:1,skin:''}]);assert.equal(a.got.some(m=>m.t==='kit'),false);assert.equal(host.pub(host.players.get('p0')).weapon,'awp');

 // Changing guns frees the old one: a cloned material clones its textures, so both places that clone must own them too.
 assert.equal(src.split('getActiveTextures?.()||[])').length-1>=2&&/if\(!t\.isRenderTarget\)own\(t\);const mat=own\(clone\)/.test(src)&&/g\.paintMats\.push\(c,\.\.\./.test(src),true,'textures of the old gun are released');
 assert(/LOADOUT_PROGRESS = \[[^\]]*'loadouts', 'loadout'/.test(read('src/hof-cloud-1.0.js')),'saved to the account');
 console.log('PASS loadouts: five kits, old and damaged saves, next life in a match, told to the room');
})().catch(e=>{console.error(e);process.exit(1);});
