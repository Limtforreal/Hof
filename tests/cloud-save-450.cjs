// 4.5 cloud save: merging two devices never loses progress, device settings stay local,
// the database row is private to its player, and the build ships safely without keys.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const cloud=require(path.join(root,'src/hof-cloud-1.0.js'));
const html=read('index.html'),sw=read('sw.js'),sql=read('docs/cloud-save/schema.sql'),config=read('src/hof-cloud-config.js');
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
// Database: row-level security, own row only, size cap, no delete for players.
assert(/enable row level security/.test(sql),'RLS on');
for(const op of ['select','insert','update'])assert(new RegExp('for '+op+' to authenticated[^;]*auth\\.uid\\(\\)\\) = user_id','s').test(sql),op+' limited to own row');
assert(!/for delete/.test(sql)&&/revoke all on public\.player_saves from anon/.test(sql),'no delete, no anon role access');
assert(/pg_column_size\(data\) <= 65536/.test(sql),'save size capped');n+=4;
// Shipping: keys file present but empty, never a service key, scripts load before the game.
const cfgUrl=(config.match(/url:\s*'([^']*)'/)||[])[1],cfgKey=(config.match(/anonKey:\s*'([^']*)'/)||[])[1];
assert(cfgUrl===''||/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cfgUrl),'project URL is empty or a Supabase project');
const role=k=>{try{return JSON.parse(Buffer.from(k.split('.')[1],'base64url').toString()).role;}catch{return null;}};
assert(cfgKey!==undefined&&!/^sb_secret_/.test(cfgKey)&&role(cfgKey)!=='service_role','only the public anon/publishable key may ship');
assert(!/service_role\s*['"]?\s*:/.test(config)&&!/eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}/.test(config.replace(/anonKey:\s*'[^']*'/,'')),'no secret keys in the client');n+=2;
const iCloud=html.indexOf('src/hof-cloud-1.0.js'),iGame=html.indexOf('src="src/aegis-2.4.6.js'),iCfg=html.indexOf('src/hof-cloud-config.js');
assert(iCfg>0&&iCfg<iCloud&&iCloud<iGame,'config, then cloud module, then the game (so the first writes are seen)');n++;
assert(fs.existsSync(path.join(root,'vendor/supabase.js'))&&fs.existsSync(path.join(root,'vendor/SUPABASE_LICENSE_MIT.txt')),'client library bundled with its licence');n++;
assert(!/<script[^>]+vendor\/supabase\.js/.test(html),'library loads only when cloud save is configured');n++;
assert(html.includes('data-setting-tab="account"')&&html.includes('data-setting-page="account"'),'account tab');
for(const id of ['cloudStatus','cloudEmail','cloudSend','cloudCode','cloudVerify','cloudSignOut','cloudToast'])assert(html.includes('id="'+id+'"'),'account control '+id);n+=2;
assert(sw.includes("'./src/hof-cloud-1.0.js?v=")&&sw.includes("'./src/hof-cloud-config.js?v="),'service worker caches the cloud scripts');n++;
console.log(`PASS ${n} cloud save checks: lossless merge, device-local settings, private rows, safe defaults.`);
