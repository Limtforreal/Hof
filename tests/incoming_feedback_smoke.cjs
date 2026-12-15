const __CUR=require('./current-build.cjs');
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8'),modules={};
for(const name of ['incoming-feedback.js','presentation.js']){const a=s.indexOf(`modules['${name}']=`),z=s.indexOf('\n})();',a)+6;vm.runInNewContext(s.slice(a,z),{modules,Math,Number,Float32Array});}
const f=modules['incoming-feedback.js'],p=modules['presentation.js'];let n=0;
for(const fps of [20,30,60,120])for(const d of [1,8,20,30]){let st={pulse:0,edge:0,kick:0};for(let i=0;i<fps*3;i++){if(i%Math.max(1,Math.round(fps*.2))===0&&i<fps)st=f.hit(st,d);st=f.step(st,1/fps);assert(st.pulse>=0&&st.pulse<=1&&st.edge>=0&&st.edge<=1&&st.kick>=0&&st.kick<=.044);n++;}assert(st.pulse<.001&&st.edge<.035&&st.kick<.001);}
for(const d of [.3,1,5,15,30])for(let i=0;i<=100;i++){const t=f.tracerSegment(d,i/100,.1,1.35);assert(t.len>=0&&t.len<=1.35000001&&t.center-t.len/2>=-1e-9&&t.center+t.len/2<=d+1e-9);n++;}
assert(Math.abs(p.damageBearing(0,0,-1))<1e-8);assert(Math.abs(p.damageBearing(0,1,0)-Math.PI/2)<1e-8);assert(Math.abs(p.damageBearing(0,-1,0)+Math.PI/2)<1e-8);assert(Math.abs(p.damageBearing(0,0,1))===Math.PI);
assert.equal(f.distanceToSegment({x:1,y:2,z:0},{x:0,y:0,z:0},{x:2,y:0,z:0}),2);
assert(s.includes("if(shot.hit&&!shot.player)addImpact"));assert(s.includes('player:target.player'));assert(s.includes('incoming=incomingFX.hit(incoming,n)'));assert(s.includes("combatAudio.damage(Math.sin(damageAngle))"));assert(s.includes("lobbyReachHand(B.Vector3.TransformCoordinates(goal,b.root.getWorldMatrix()),b.a,'R')"));assert(s.includes('damage(combat300.botDamage(b.botWeapon,dist),p,b)'));assert(s.includes('target.bot.hp-=14'));
const wav=fs.readFileSync(path.join(root,'assets/audio/hof162b/player_hit.wav'));assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');assert(wav.length>5000);
console.log(`PASS ${n} damage-decay and tracer samples; directional cardinal checks, finite/contained tracers, audio asset and wiring; existing damage balance unchanged`);
