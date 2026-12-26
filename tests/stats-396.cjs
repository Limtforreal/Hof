// Weekly numbers: what leaves the device, and that the rules, the game and the owner's page agree.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const S=require('../src/hof-stats-1.0.js'),B=require('../src/hof-board-1.0.js'),rules=read('docs/cloud-save/firestore.rules'),page=read('stats.html');
for(const t of [0,1e12,Date.UTC(2026,11,26),Date.UTC(2026,11,26)-1])assert.equal(S.weekOf(t),B.weekOf(t));
const b=S.bugOf("Cannot read 'x' of player zizo@example.com at https://playhof.vercel.app/?room=ABCDEF 1234567",'TypeError\n at f (https://playhof.vercel.app/src/aegis-2.4.6.js?v=396:120:44)');
assert.equal(b.at,'aegis-2.4.6.js:120');assert(!/zizo|example|ABCDEF|1234567/.test(b.msg),b.msg);assert.match(b.id,/^[0-9a-f]{8}$/);
assert.equal(S.bugOf('Mesh 12345 lost','').id,S.bugOf('Mesh 99887 lost','a.js:9').id,'one bug, whatever its numbers and its line');
for(const n of ['Failed to fetch','Script error.','ResizeObserver loop limit exceeded','',null])assert.equal(S.bugOf(n,''),null);assert.equal(S.bugOf('x is not defined','at chrome-extension://abc/a.js:1:1'),null);assert(S.bugOf('y'.repeat(900),'').msg.length<=140);
const w=S.matchWrite('B',{w:7,mode:'tdm',map:'harbor',gun:'ak47',net:1,first:0});assert.deepEqual(w.updateTransforms.map(x=>x.fieldPath),['m','mode_tdm','map_harbor','gun_ak47','net']);assert(w.updateTransforms.every(x=>x.increment.integerValue==='1'));
// Nobody but the owner reads, and the owner's address is not in the repository.
const own=rules.slice(rules.indexOf('match /stats/{week}'),rules.indexOf('match /friends/{pair}'));assert.equal((own.match(/allow (get|read)[^;]*: if owner\(\);/g)||[]).length,2);assert.equal((own.match(/allow[^:]*(get|read|list)/g)||[]).length,2);assert(rules.includes("== 'OWNER-EMAIL'")&&rules.includes('email_verified == true'));
const src=read('src/aegis-2.4.6.js');assert(src.includes('hofStats?.match({mode:matchRules.id'));assert.match(src,/function finishLobbyRecord\(\)\{[^\n]*countMatch396\(\)/);assert.match(src,/function exit\(\)\{if\(playing&&!matchEnd&&elapsed>30\)countMatch396\(\);/,'a match left early counts once');for(const id of [...src.matchAll(/^ (\w+):\{id:'\1',label:/gm)].map(m=>m[1]))assert(page.includes(id+":'"),'page knows '+id);for(const id of ['harbor','harborwinter','endgame'])assert(page.includes(id+":'"));
assert(!/innerHTML/.test(page),'texts from outside are never markup');
const html=read('index.html');assert(html.indexOf('hof-stats-1.0.js')<html.indexOf('src/aegis-2.4.6.js'),'ready before the game starts');
console.log('PASS weekly numbers');
