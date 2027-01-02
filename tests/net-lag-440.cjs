// 4.40: positions are small, sent once and right away to whoever can read them, never queue up, and older games still get theirs.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),vm=require('vm');
const net=fs.readFileSync(path.join(__dirname,'../src/hof-net-1.0.js'),'utf8'),game=fs.readFileSync(path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8');
let now=1000;const sb={console,crypto:require('crypto').webcrypto,performance:{now:()=>now},setInterval:()=>0,clearInterval(){},clearTimeout(){},setTimeout:()=>0,localStorage:{getItem:()=>null,setItem(){}},location:{port:'',protocol:'https:',href:'https://x/',search:''},document:{readyState:'loading',addEventListener(){}},URLSearchParams,hofGame:{map:()=>'harbor',botState:()=>null}};
sb.window=sb;vm.runInNewContext(net.replace("'use strict';","'use strict';window.__pack=(s)=>pack(s);window.__unpack=(a)=>unpack(a);window.__rtc=(...a)=>rtcPeer(...a);"),sb);
const J=o=>JSON.parse(JSON.stringify(o)),s={c:1234567,x:-12.345,y:1.5,z:60.001,yaw:-2.1234,pitch:.25,vx:-6.61,vz:3.2,f:24,alive:true};
assert.deepEqual(J(sb.__unpack(sb.__pack(s))),{...s,yaw:-2.123});
const plane={...s,f:2048,vy:-3.5,o:1.25,s:-.4};assert.deepEqual(J(sb.__unpack(sb.__pack(plane))),{...plane,yaw:-2.123});
assert.equal(sb.__unpack(sb.__pack({...s,alive:false})).alive,false);
for(const bad of [[1,2],[1,2,3,4,5,6,7,8,9,'x'],Array(14).fill(1),[1,2,3,null,5,6,7,8,9,1]])assert.equal(sb.__unpack(bad),null);
assert.equal(sb.__unpack(s),s,'an older game sends it as it always did');
const {Host,PROTO}=sb.hofNet,peer=kind=>{const p={open:true,kind,got:[],send(m,fast){p.got.push(J(m));if(m.t==='snap')assert(fast);},close(){}};return p;};
const h=new Host({code:'AAAAA',via:'test',roomName:'R',perTeam:5});h.hostPid='p0';
const ps=Array.from({length:10},(_,i)=>{const p=peer(i===8?'lan':'rtc');h.attach(p);p.onmessage({t:'hello',v:PROTO,pid:'player-0'+i,name:'P',...(i!==9&&{z:1})});return p;});
assert.equal(ps[0].got.find(m=>m.t==='welcome').z,1);h.state='match';h.t0=now;
const snaps=p=>p.got.filter(m=>m.t==='snap');
ps.forEach((p,i)=>p.onmessage({t:'st',s:i===9?{...s,c:7}:J(sb.__pack({...s,c:1234500+i}))}));
for(let k=1;k<=4;k++){now+=25;h.frame=k;h.snap(now);}
assert.equal(snaps(ps[0]).length,1,'each position once');assert.equal(Object.keys(snaps(ps[0])[0].p).length,10);assert(JSON.stringify(snaps(ps[0])[0]).length<1100,'ten players in one packet');
assert.equal(snaps(ps[9]).length,2,'an older game: 20 a second');assert.equal(snaps(ps[9])[0].p['player-00'].x,s.x,'as it reads them');
assert.equal(snaps(ps[8]).length,2,'the Wi-Fi bridge: 20 a second');assert(Array.isArray(snaps(ps[8])[0].p['player-00']));
ps[3].onmessage({t:'st',s:J(sb.__pack({...s,c:1234600}))});now+=25;h.frame=5;h.snap(now);assert.deepEqual(Object.keys(snaps(ps[0])[1].p),['player-03'],'only what is new');
// A full line: positions are dropped, what matters is not.
{const ch=()=>({readyState:'open',bufferedAmount:0,out:0,send(){this.out++;}}),rel=ch(),fast=ch(),p=sb.__rtc({},rel,fast);fast.bufferedAmount=rel.bufferedAmount=9999;p.send({t:'snap'},true);p.send({t:'hurt'});assert.deepEqual([fast.out,rel.out],[0,1]);fast.bufferedAmount=0;p.send({t:'snap'},true);assert.equal(fast.out,1);}
assert.match(game,/null\]\}\);await spareGun440\(b\);/,'the second gun is there before the match');
console.log('PASS net lag 440');
