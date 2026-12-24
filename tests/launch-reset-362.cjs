// v362 launch: every player starts from zero once per device; device settings stay, and nothing old comes back.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/aegis-persistence-241.js'),'utf8'),cloud=require(path.join(root,'src/hof-cloud-1.0.js'));
let n=0;const ok=(v,t)=>{assert(v,t);n++;};
// `backup`: rows already in IndexedDB. Returns once the script has looked at them.
async function start(store,{backup={},full=false}={}){
 class Storage{getItem(k){return store.has(k)?store.get(k):null;}setItem(k,v){if(full)throw Error('quota');store.set(k,String(v));}removeItem(k){store.delete(k);}}
 const ask=result=>{const r={result};setTimeout(()=>r.onsuccess?.(),0);return r;};
 const db={objectStoreNames:{contains:()=>true},transaction:()=>{const tx={objectStore:()=>({get:k=>ask(backup[k]||null),put:v=>{backup[v.key]=v;setTimeout(()=>tx.oncomplete?.(),0);},delete:k=>{delete backup[k];setTimeout(()=>tx.oncomplete?.(),0);}})};return tx;}};
 const w={localStorage:new Storage(),Storage,indexedDB:{open:()=>ask(db)}};
 vm.runInNewContext(src,{window:w,Storage,indexedDB:w.indexedDB,navigator:{},location:{protocol:'file:'},document:{addEventListener(){}},setTimeout,console});
 await w.__aegisStorageReady;await new Promise(r=>setTimeout(r,30));return w;
}
(async()=>{
 const kit={quality:'low',sens:'1.4',gfxResolution:'50',weapon:'a5',primary:'a5',secondary:'m9',playerName:'OLD',profiles:{a5:{}},blueprints:[1],loadouts:[1],loadout:2};
 const old=()=>new Map([['aegis2.alpha.loadout',JSON.stringify(kit)],['aegis2.local.player-profile.v1','{"name":"OLD","totalXP":9000}'],['aegis2.local.lobby.v1','{"kills":80}'],['aegis2.operatorSkin','shadow'],['hof.progress.v1','{"v":1,"w":{"a5":{"k":9,"h":1}},"o":true}'],['hof.wallet.v1','{"e":500}'],['hof.gate.v1','{"named":true}'],['hof.cloud.meta.v1','{"stamp":5}'],['hof.net.name','OLD'],['hof.map','harbor'],['aegis2.local.mode.v1','tdm'],['hof.lang','ar'],['hof.hud.v1','{"fire":1}'],['hof.fov.v1','90'],['hof.cloud.auth','session']]);
 const s=old(),backup={};for(const k of ['aegis2.alpha.loadout','aegis2.local.player-profile.v1','aegis2.local.lobby.v1'])backup[k]={key:k,value:s.get(k)};
 const w=await start(s,{backup});
 for(const k of ['aegis2.local.player-profile.v1','aegis2.local.lobby.v1','aegis2.operatorSkin','hof.progress.v1','hof.wallet.v1','hof.gate.v1','hof.cloud.meta.v1','hof.net.name'])ok(!s.has(k),k+' starts from zero, also with an old backup on the device');
 assert.deepEqual(JSON.parse(s.get('aegis2.alpha.loadout')),{quality:'low',sens:'1.4',gfxResolution:'50'});n++;
 for(const k of ['hof.map','aegis2.local.mode.v1','hof.lang','hof.hud.v1','hof.fov.v1','hof.cloud.auth'])ok(s.has(k),k+' belongs to the device');
 for(const k of cloud.SYNC_KEYS)ok(!s.has(k)||['aegis2.alpha.loadout','hof.map','aegis2.local.mode.v1'].includes(k),'synced '+k+' is covered');
 for(const k of cloud.LOADOUT_PROGRESS)ok(!(k in JSON.parse(s.get('aegis2.alpha.loadout'))),'kit field '+k+' is covered');
 // Only once: what is earned after the launch stays, and its backup is brought back when the browser drops localStorage.
 w.localStorage.setItem('aegis2.local.player-profile.v1','{"totalXP":70}');s.set('hof.wallet.v1','{"e":5}');await start(s,{backup});
 ok(JSON.parse(s.get('aegis2.local.player-profile.v1')).totalXP===70&&s.has('hof.wallet.v1'),'the second start keeps new progress');
 const lost=new Map();await start(lost,{backup});ok(JSON.parse(lost.get('aegis2.local.player-profile.v1')).totalXP===70,'a backup made after the launch is restored');
 const f=old();await start(f,{full:true});ok(f.has('hof.wallet.v1'),'storage that cannot remember the reset is left alone');
 const c=fs.readFileSync(path.join(root,'src/hof-cloud-1.0.js'),'utf8');
 ok(/data\?\.data\?\.season === root\.HOF_SEASON \? data\.data : null/.test(c)&&/season: root\.HOF_SEASON, stamp/.test(c),'cloud saves from before the launch are ignored, new ones carry the season');
 console.log(`PASS ${n} launch reset checks.`);
})().catch(e=>{console.error(e);process.exit(1);});
