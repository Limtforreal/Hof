// 3.68: the end of a match shows the last kill again, then the winners, then the result; whatever is missing, the result still comes.
const fs=require('fs'),assert=require('assert'),read=f=>fs.readFileSync(f,'utf8'),aegis=read('src/aegis-2.4.6.js'),net=read('src/hof-net-1.0.js');
const cut=(from,to)=>{const i=aegis.indexOf(from);assert(i>=0,from);return aegis.slice(i,aegis.indexOf(to,i));};
// The tape: the seconds before the kill stay, however long the match goes on after it.
const tape=new Function('playerCallsign','bots',`
 const motion={x:0,z:0,ads:0,slide:0,ground:true,body:1.7};let feet=0,yaw=0,pitch=0,respawn=0,sustainClock233=9,firedAt233=0;
 ${cut('const TAPE368=','const actor368=')}
 return {tape368,tapeFilm368,tapeShot368,cutTape368,clearTape368,move:x=>{motion.x=x;}};`);
const me={me:1},foe={root:{position:{x:5,y:0,z:0},rotation:{y:0}},dead:0,ai:{}},T=tape(me,[foe]);
let clock=0;const run=s=>{for(let i=0;i<s*60;i++){clock+=1/60;T.move(clock);T.tapeFilm368(1/60);}};
run(10);assert(T.tape368.rows.length<=82,'the tape grows without end');
T.tapeShot368(me,{x:5,y:1,z:0},foe);T.tape368.kill={at:T.tape368.clock,by:me,who:foe};
run(30);
const k=T.tape368.kill;
assert(k.rows,'the last kill has no pictures of its own');
assert(k.rows[0].at<=k.at-1.9&&k.rows[0].at>=k.at-2.1,'it does not start two seconds before the kill');
assert(k.rows.at(-1).at>=k.at+.6,'nothing after the kill');
assert(k.shots.length===1,'the shot is lost');
assert(Math.abs(k.rows[0].cast[0].x-(k.at-2))<.15&&k.rows[0].cast[1].who===foe,'wrong places on the tape');
// A match that ends with the kill itself: cut at once.
T.clearTape368();run(3);T.tape368.kill={at:T.tape368.clock,by:me,who:foe};T.cutTape368(true);assert(T.tape368.kill.rows.length>35,'a kill that ends the match is not shown');
// The result waits for the film only when one runs; leaving takes your own body off the list again, before anything else.
assert(/\$\('pause'\)\.hidden=startFilm368\(\);\}/.test(aegis));
assert(/function exit\(\)\{[^\n]{0,70}stopFilm368\(\);/.test(aegis));
assert(/catch\(e\)\{console\.warn\('Final scene unavailable',e\);stopFilm368\(\);paused=true;return false;\}/.test(aegis));
assert(/bots\.splice\(i,1\)/.test(cut('function stopFilm368','\n')));
// Online: the room opens after the film, and a client that is already in the next match is left alone.
const host=+net.match(/this\.roster\(\); this\.card\(\); \}, (\d+)\); \/\/ the last kill/)[1];assert(host>=10000,'the room opens in the middle of the film');
assert(/session\.client === over && !over\.match/.test(net),'the timer can pull a player out of the next match');
assert(read('src/offline.json').includes('hof_win_v368.glb')&&aegis.includes("'hof_win_v368.glb'"));
console.log('final kill 368 ok');
