const __CUR=require('./current-build.cjs');
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(require('path').join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const router=src.slice(src.indexOf('// Native changedTouches'),src.indexOf("if(touchMode)$('controlHelp')"));
for(const native of [true,false]){
 const listeners={},winListeners={};const els={};const lookCalls=[];
 const $=id=>els[id]??=( {id,style:{},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),closest(){return this;},setPointerCapture(){}} );
 const ctx={listen:(t,...a)=>t.addEventListener(...a),window:{...(native?{ontouchstart:null}:{}),addEventListener(n,fn){winListeners[n]=fn;}},document:{addEventListener(n,fn){(listeners[n]??=[]).push(fn);}},$,active:()=>ctx.running,touchMode:true,running:true,stickX:0,stickZ:0,trigger:false,shotQueued:false,aim:false,jumpQueued:false,crouchQueued:false,touchCrouch:false,touchSprint:false,motion:{slide:0,sprinting:false},look:(...p)=>lookCalls.push(p),updateControls(){},reload(){ctx.reloaded=true;},inspectWeapon(){ctx.inspected=true;},pause(){ctx.running=false;vm.runInContext('clearTouchContacts()',sandbox);},resetInput(){vm.runInContext('clearTouchContacts();resetStick();trigger=false;shotQueued=false;',sandbox);}};
 const sandbox=vm.createContext(ctx);vm.runInContext(router,sandbox);
 const event=(type,points)=>{const e={cancelable:true,preventDefault(){this.prevented=true;},changedTouches:points.map(([id,role,x,y])=>({identifier:id,target:$(role),clientX:x,clientY:y}))};if(!native){for(const [id,role,x,y] of points){const p={...e,pointerId:id,pointerType:'touch',button:0,target:$(role),clientX:x,clientY:y};for(const fn of listeners[type.replace('touchstart','pointerdown').replace('touchmove','pointermove').replace('touchend','pointerup').replace('touchcancel','pointercancel')]||[])fn(p);}}else for(const fn of listeners[type]||[])fn(e);};
 event('touchstart',[[1,'movePad',50,20],[2,'touchFire',700,150],[3,'lookPad',600,100]]);assert(ctx.trigger);assert(ctx.shotQueued);assert(ctx.stickZ>.5);
 event('touchmove',[[3,'lookPad',625,110]]);assert.deepEqual(lookCalls.at(-1),[25,10,1.65]);assert(ctx.trigger);assert(ctx.stickZ>.5);
 event('touchstart',[[4,'touchAim',680,100],[5,'touchJump',720,220]]);assert(ctx.aim);assert(ctx.jumpQueued);assert(ctx.trigger);
 event('touchmove',[[2,'touchFire',715,155]]);assert.deepEqual(lookCalls.at(-1),[15,5,1.65]);assert(ctx.trigger);
 event('touchend',[[3,'lookPad',625,110],[4,'touchAim',680,100]]);assert(ctx.trigger);assert(ctx.aim);assert(ctx.stickZ>.5);
 event('touchstart',[[6,'touchFire',730,150]]);event('touchend',[[2,'touchFire',715,155]]);assert(ctx.trigger);
 event('touchcancel',[[6,'touchFire',730,150]]);assert(!ctx.trigger);assert(!ctx.shotQueued);assert(ctx.stickZ>.5);
 event('touchend',[[1,'movePad',50,20]]);assert.equal(ctx.stickX,0);assert.equal(ctx.stickZ,0);event('touchstart',[[9,'touchInspect',110,85]]);assert(ctx.inspected);event('touchend',[[9,'touchInspect',110,85]]);
 event('touchstart',[[7,'touchFire',700,150]]);assert(ctx.trigger);winListeners.blur();assert(!ctx.trigger);assert(!ctx.shotQueued);event('touchstart',[[8,'touchFire',700,150]]);assert(ctx.trigger);
 // Every fire button has its own job: the right one aims and shoots, the left one only shoots, or the other way round.
 vm.runInContext('clearTouchContacts()',sandbox);for(const [set,both,only] of [['right','touchFire','h25FireL'],['left','h25FireL','touchFire']]){const s=()=>[ctx.aim,ctx.trigger].map(Number).join('');ctx.aim=ctx.trigger=ctx.shotQueued=false;$('fireAim').value=set;ctx.weapon={cat:'ar'};ctx.reloading=0;
  event('touchstart',[[20,only,10,10]]);assert.equal(s(),'01',set+': the other one only shoots');event('touchstart',[[21,both,20,20]]);assert.equal(s(),'11');event('touchend',[[21,both,20,20]]);ctx.shotQueued=false;vm.runInContext('advanceFire396(.1)',sandbox);assert.equal(s(),'01','the sights go down, the other finger still shoots');event('touchend',[[20,only,10,10]]);assert.equal(s(),'00');
  ctx.weapon={cat:'sniper'};ctx.shotQueued=false;event('touchstart',[[22,both,20,20]]);assert.equal(s()+ctx.shotQueued,'10false');event('touchstart',[[23,only,10,10]]);assert.equal(s(),'11','aim with one thumb, shoot with the other');event('touchend',[[23,only,10,10]]);assert.equal(s(),'10');ctx.shotQueued=false;event('touchend',[[22,both,20,20]]);assert(ctx.shotQueued&&!ctx.trigger);ctx.shotQueued=false;vm.runInContext('advanceFire396(.1)',sandbox);assert.equal(s(),'00');}
 console.log('PASS '+(native?'native touch':'pointer fallback')+': independent 5 fingers, fire+look, fire drag, ADS/jump, cancellation, focus reset');
}
