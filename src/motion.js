// AEGIS 2.0: local movement controller, units per second, no renderer dependency.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function createMotion(x=0,z=0){return {x,z,y:0,vx:0,vz:0,vy:0,ground:true,stance:1.65,body:1.7,mode:'idle',slide:0,slideCD:0,slideX:0,slideZ:0,tactical:0,stamina:1,exhausted:false,tacLatch:false,tacBlend:0,sprinting:false,jumpBuffer:0,coyote:.09,land:0,phase:0,weight:0,strafe:0,forward:0,ads:0,run:0,slidePose:0,air:0,roll:0,swayX:0,swayY:0};}
export function stepMotion(s, input, world, dt){
 const t=clamp(dt,0,.1), n=Math.max(1,Math.ceil(t/(1/120))), h=t/n;
 if(input.jump)s.jumpBuffer=.12;
 let slidePress=input.crouchPress;
 for(let i=0;i<n;i++){
  const dx=clamp(input.x,-1,1),dz=clamp(input.z,-1,1),mag=Math.max(1,Math.hypot(dx,dz)),x=dx/mag,z=dz/mag;
  const scale=clamp(input.weight||1,.72,1.22),c=Math.cos(input.yaw),sn=Math.sin(input.yaw);
  const wx=x*c-z*sn,wz=-x*sn-z*c;
  s.slideCD=Math.max(0,s.slideCD-h);s.jumpBuffer=Math.max(0,s.jumpBuffer-h);s.coyote=s.ground?.09:Math.max(0,s.coyote-h);
  const wantsRun=input.sprint&&z>.32&&!input.aim&&!input.reload&&!input.crouch&&s.ground&&s.slide<=0;
  // Port of AEGIS v8.5's tactical stamina / latch; simulation remains substepped.
  if(!wantsRun||s.exhausted||s.stamina<=.02)s.tacLatch=false;
  else if(s.stamina>=.18)s.tacLatch=true;
  s.tactical=wantsRun&&!s.exhausted&&s.tacLatch?1:0;
  if(s.tactical){s.stamina=Math.max(0,s.stamina-h*.24);if(s.stamina<=.02){s.exhausted=true;s.tacLatch=false;s.tactical=0;}}
  else {s.stamina=Math.min(1,s.stamina+h*(wantsRun?.16:.36));if(s.exhausted&&s.stamina>=.38)s.exhausted=false;}
  s.sprinting=wantsRun;
  if(slidePress){if(s.slide>0)s.slide=0;else if(s.ground&&s.slideCD<=0&&Math.hypot(s.vx,s.vz)>5.2){s.slide=.70;s.slideCD=1.03;const speed=Math.hypot(s.vx,s.vz);s.slideX=s.vx/speed;s.slideZ=s.vz/speed;const boost=Math.min(11.8*scale,speed+2.0);s.vx=s.slideX*boost;s.vz=s.slideZ*boost;}slidePress=false;}
  if(s.slide>0){s.slide=Math.max(0,s.slide-h);if(input.aim||input.reload)s.slide=0;}
  if(s.jumpBuffer>0&&s.coyote>0){const sliding=s.slide>0;s.slide=0;s.ground=false;s.coyote=0;s.jumpBuffer=0;s.vy=sliding?4.85:5.15;}
  if(s.slide>0||!s.ground){s.sprinting=false;s.tactical=0;}
  const low=s.slide>0||input.crouch;const desiredBody=low?1.04:1.7;
  s.body=desiredBody<s.body||!world.blocked(s.x,s.z,s.y,.42,desiredBody)?desiredBody:s.body;
  const crouched=s.body<1.5;
  const targetSpeed=(crouched?3.7:input.aim?4.1:wantsRun?(s.tactical>0?9.6:8.0):5.8)*scale;
  if(s.slide>0){const f=Math.max(0,Math.hypot(s.vx,s.vz)-5.1*h);s.vx=s.slideX*f;s.vz=s.slideZ*f;}
  else {const has=Math.hypot(x,z)>.01;const k=s.ground?(has?18:22):(has?4.2:1.5);s.vx=damp(s.vx,wx*targetSpeed,k,h);s.vz=damp(s.vz,wz*targetSpeed,k,h);}
  // Walk up a ramp only while grounded; test the destination at the candidate height.
  const move=(axis,delta)=>{const X=s.x+(axis==='x'?delta:0),Z=s.z+(axis==='z'?delta:0),f=world.floorAt(X,Z,s.y+.18),Y=s.ground&&f<=s.y+.22?Math.max(s.y,f):s.y;if(!world.blocked(X,Z,Y,.42,s.body)){s.x=X;s.z=Z;if(s.ground&&Y>s.y)s.y=Y;}else{if(axis==='x')s.vx=0;else s.vz=0;if(s.slide>0)s.slide=0;}};
  move('x',s.vx*h);move('z',s.vz*h);
  const floor=world.floorAt(s.x,s.z,s.y+.05);
  if(s.ground&&floor<s.y-.08)s.ground=false;
  if(!s.ground){s.vy-=15.5*h;const next=s.y+s.vy*h;if(s.vy>0&&world.blocked(s.x,s.z,next,.42,s.body)){s.vy=0;}else if(s.vy<=0&&next<=floor){s.land=Math.min(.14,Math.abs(s.vy)*.017);s.y=floor;s.vy=0;s.ground=true;}else s.y=next;}
  else {s.y=floor;s.vy=0;}
  const speed=Math.hypot(s.vx,s.vz),run=s.slide<=0&&s.ground&&wantsRun&&!crouched;
  s.mode=s.slide>0?'slide':!s.ground?'air':crouched?'crouch':run?(s.tactical>0?'tactical':'sprint'):speed>.3?'walk':'idle';
  s.stance=damp(s.stance,s.slide>0?.86:crouched?1.03:1.65,18,h);
  s.land=damp(s.land,0,13,h);if(s.ground&&speed>.35){const stride=run?(s.tactical?5.6:5.3):4.8;s.phase=(s.phase+h*speed*2*Math.PI/stride)%(Math.PI*4);}
  s.weight=damp(s.weight,s.ground&&s.slide<=0?clamp(speed/7.5,0,1.2):0,12,h);
  s.strafe=damp(s.strafe,x,14,h);s.forward=damp(s.forward,z,14,h);
  s.ads=damp(s.ads,input.aim&&!run&&s.slide<=0&&!input.reload?1:0,17*(input.adsSpeed||1),h);
  const targetTac=run&&s.tactical?1:0,targetRun=run&&!s.tactical?1:0;
  s.tacBlend=damp(s.tacBlend,targetTac,targetTac>s.tacBlend?8.2:11,h);
  s.run=damp(s.run,targetRun,targetRun>s.run?8.2:11,h);
  s.slidePose=damp(s.slidePose,s.slide>0?1:0,16,h);s.air=damp(s.air,s.ground?0:clamp(s.vy/6,-1,1),10,h);
  s.roll=damp(s.roll,-s.strafe*.023-s.slidePose*.047,12,h);
 }
 return s;
}
// v8.5's actual camera-local carry targets (radians, metres), adapted to Babylon.
export const carryTargets=pistol=>({run:pistol?[.112,-.142,-.365,.18,.24,-.22]:[.088,-.158,-.395,.10,.44,-.28],tac:pistol?[.182,-.102,-.315,.86,-.06,-.14]:[.218,-.092,-.330,1.04,-.08,-.18],slide:pistol?[.122,-.162,-.365,.06,.18,-.42]:[.140,-.186,-.405,.06,.18,-.42]});
export function pose(s,recoil,reloadProgress,lookX,lookY,dt,reduced=false,pistol=false){
 s.swayX=damp(s.swayX,clamp(lookX,-.08,.08),14,dt);s.swayY=damp(s.swayY,clamp(lookY,-.08,.08),14,dt);
 const ads=s.ads,run=s.run,tac=s.tacBlend,sl=s.slidePose,hip=1-ads,amp=reduced?.35:1;
 const reload=reloadProgress<0?0:smooth(reloadProgress/.19)*smooth((1-reloadProgress)/.23);
 const targets=carryTargets(pistol),v=[.19*hip,-.22+.145*ads,-.39,0,0,0];
 // The old engine interpolates to a low-ready run pose, then a distinct vertical tactical pose.
 const mix=(target,weight)=>{for(let i=0;i<6;i++)v[i]+=(target[i]-v[i])*weight;};
 mix(targets.run,run);mix(targets.tac,tac);mix(targets.slide,sl*hip);
 const speed=Math.min(1.35,Math.hypot(s.vx,s.vz)/7.2),bob=(.0042*hip+run*.0028+tac*.0046)*Math.min(1,s.weight)*amp*(1-ads*.88);
 v[0]+=Math.sin(s.phase)*bob+s.swayX*.11*amp+reload*.06;
 v[1]+=(.5-.5*Math.cos(s.phase*2))*bob*1.15-reload*.19-s.land*.23+s.air*.015;
 v[2]+=recoil+reload*.055;
 v[3]+=Math.cos(s.phase*2)*(.0055*hip+tac*.010)*speed*amp+recoil*1.8+reload*.57+s.swayY*.35*amp+s.air*.075;
 v[4]+=reload*.28+s.swayX*.45*amp;
 v[5]+=Math.sin(s.phase-.25)*(.011*hip+run*.018+tac*.024)*speed*amp+reload*.20+s.strafe*.045*amp;
 return {eye:s.stance+(reduced?0:Math.cos(s.phase)*.012*s.weight)-s.land*amp,roll:reduced?0:(s.roll+Math.sin(s.phase)*.016*tac)*(1-ads*.8),fov:(run*5+tac*10)*Math.PI/180+sl*.035,x:v[0],y:v[1],z:v[2],rx:v[3],ry:v[4],rz:v[5],supportDrop:smooth(tac)};
}
