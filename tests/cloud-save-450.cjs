// 4.5 cloud save: merging two devices never loses progress, device settings stay local,
// the saved document is private to its player, and the build ships safely without keys.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const cloud=require(path.join(root,'src/hof-cloud-1.0.js'));
const html=read('index.html'),sw=read('sw.js'),rules=read('docs/cloud-save/firestore.rules'),config=read('src/hof-cloud-config.js');
let n=0;
const P='aegis2.local.player-profile.v1',L='aegis2.local.lobby.v1',O='aegis2.alpha.loadout';
const phone={[P]:JSON.stringify({name:'PHONE',totalXP:5200}),[L]:JSON.stringify({matches:12,wins:3,kills:80}),
  [O]:JSON.stringify({quality:'low',sens:'1.2',weapon:'rk7',profiles:{rk7:{optic:'red'}},blueprints:[{name:'A'}]}),'aegis2.operatorSkin':'shadow','hof.map':null,'aegis2.local.mode.v1':null};
const pc={[P]:JSON.stringify({name:'DESK',totalXP:3100}),[L]:JSON.stringify({matches:20,wins:9,kills:40}),
  [O]:JSON.stringify({quality:'ultra',sens:'3',weapon:'mk5',profiles:{mk5:{optic:'holo'}}}),'aegis2.operatorSkin':'ember','hof.map':'endgame','aegis2.local.mode.v1':'tdm'};
// PC is the local device; the cloud copy came from the phone and is newer.
let m=cloud.merge(pc,phone,100,200);
assert.equal(JSON.parse(m[P]).totalXP,5200,'XP takes the larger value');n++;
assert.equal(JSON.parse(m[P]).name,'PHONE','name follows the newer device');n++;
assert.deepEqual(JSON.parse(m[L]),{matches:20,wins:9,kills:80},'record counters never go down');n++;
const lo=JSON.parse(m[O]);
assert.equal(lo.quality,'ultra','graphics settings stay on the device');assert.equal(lo.sens,'3','sensitivity stays on the device');n++;
assert.equal(lo.weapon,'rk7','loadout follows the newer device');assert.deepEqual(lo.blueprints,[{name:'A'}],'builds follow the newer device');n++;
assert.equal(m['aegis2.operatorSkin'],'shadow','newer skin wins');assert.equal(m['hof.map'],'endgame','missing value is filled from the other side');n++;
// Same pair, local newer this time.
m=cloud.merge(pc,phone,300,200);
assert.equal(JSON.parse(m[P]).totalXP,5200,'stale cloud still cannot lower XP… nor can a stale device');assert.equal(JSON.parse(m[P]).name,'DESK');n++;
assert.equal(JSON.parse(m[O]).weapon,'mk5');assert.deepEqual(JSON.parse(m[O]).blueprints,[{name:'A'}],'builds from the other side are kept when this side has none');n++;
// Fresh device: empty local takes everything from the cloud.
const empty=Object.fromEntries(cloud.SYNC_KEYS.map(k=>[k,null]));
assert.deepEqual(cloud.merge(empty,phone,0,200),{...empty,...phone},'a new device restores the full save');n++;
// Corrupt values do not throw and do not lower progress.
m=cloud.merge({...pc,[P]:'{oops'},phone,500,200);
assert.equal(JSON.parse(m[P]).totalXP,5200,'corrupt local profile falls back to the cloud value');n++;
// Database: own document only, size cap, no delete and no listing for players (tried against the Firestore emulator).
const own=rules.slice(rules.indexOf('match /saves/{uid}'),rules.indexOf('match /codes/{code}'));
assert.equal((own.match(/request\.auth\.uid == uid/g)||[]).length,(own.match(/allow /g)||[]).length,'every save rule asks for the owner');
assert(/data\.size\(\) <= 65536/.test(own),'save size capped');
const rest=rules.slice(0,rules.indexOf('match /weeks/{week}'));assert(!/allow [^:]*(delete|list|read|write)/.test(rest)&&!/if true/.test(rules),'no delete, no listing, nothing open');n+=3;
// Shipping: keys file present but empty, never a service key, scripts load before the game.
const cfgUrl=(config.match(/url:\s*'([^']*)'/)||[])[1],cfgKey=(config.match(/anonKey:\s*'([^']*)'/)||[])[1];
assert(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cfgUrl)&&/^sb_publishable_/.test(cfgKey),'only the public Supabase key may ship');
assert(/apiKey: 'AIza[\w-]{35}'/.test(config)&&!/private_key|client_secret|sb_secret_|service_role/.test(config),'no secret keys in the client');n+=2;
const iCloud=html.indexOf('src/hof-cloud-1.0.js'),iGame=html.indexOf('src="src/aegis-2.4.6.js'),iCfg=html.indexOf('src/hof-cloud-config.js');
assert(iCfg>0&&iCfg<iCloud&&iCloud<iGame,'config, then cloud module, then the game (so the first writes are seen)');n++;
for(const f of ['firebase.js','supabase.js','SUPABASE_LICENSE_MIT.txt','BABYLON_LICENSE_APACHE_2.0.md'])assert(fs.existsSync(path.join(root,'vendor',f)),f+' bundled');n++;
assert(!/<script[^>]+vendor\/(supabase|firebase)\.js/.test(html),'neither library holds up the page');
for(const [file,lib] of [['src/hof-cloud-1.0.js','firebase'],['src/hof-net-1.0.js','supabase']]){const u=read(file).match(new RegExp('vendor/'+lib+'\\.js\\?v=[\\d.]+'))[0];assert(read('src/offline.json').includes('"'+u+'"'),u+' is kept for offline');}n+=2;
assert(html.includes('data-setting-tab="account"')&&html.includes('data-setting-page="account"'),'account tab');
for(const id of ['cloudStatus','cloudEmail','cloudPass','cloudSignIn','cloudGoogle','cloudForgot','cloudSignOut','cloudToast'])assert(html.includes('id="'+id+'"'),'account control '+id);n+=2;
assert(sw.includes("'./src/hof-cloud-1.0.js?v=")&&sw.includes("'./src/hof-cloud-config.js?v="),'service worker caches the cloud scripts');n++;
// A new name once a week (Settings > Account): the last change wins on every device, and the week goes with it.
{
  const K='aegis2.local.player-profile.v1',one=(name,nameAt)=>({[K]:JSON.stringify({name,totalXP:5,...(nameAt&&{nameAt})})}),got=(a,b,x,y)=>JSON.parse(cloud.merge(a,b,x,y)[K]);
  for(const [x,y] of [[100,200],[200,100]]){const r=got(one('OLD'),one('NEW',50),x,y),q=got(one('NEW',50),one('OLD',20),x,y);assert(r.name==='NEW'&&r.nameAt===50&&q.name==='NEW'&&q.nameAt===50);}
  assert.equal(got(one('A'),one('B'),1,2).name,'B');n++;
  const src=require('fs').readFileSync(require('path').join(__dirname,'../src/aegis-2.4.6.js'),'utf8'),from=src.indexOf(' nameWait(){'),code=src.slice(from,src.indexOf('\n',src.indexOf(' rename(n){',from)));
  let now=1e12;const me={name:'OLD'},g=Function('playerProfile241','savePlayerProfile241','Date',`return {setName(n){n=String(n).trim().toUpperCase();if(n.length<3)return false;playerProfile241.name=n;return true;},${code}}`)(me,()=>{},{now:()=>now});
  assert.deepEqual([g.rename('ab'),g.rename('old'),g.nameWait()],['short','same',0],'a refused name does not use up the week');
  assert.deepEqual([g.rename('new'),g.rename('third'),me.name],['ok','wait','NEW']);
  now+=7*864e5-1;assert.equal(g.rename('third'),'wait');now++;assert.equal(g.rename('third'),'ok');
  now-=9e9;assert.equal(g.nameWait(),7*864e5,'a clock turned back never locks it for longer than a week');n++;
}
console.log(`PASS ${n} cloud save checks: lossless merge, device-local settings, private saves, safe defaults.`);
