 (async()=>{
"use strict";await window.__aegisStorageReady;
// Everything this run hangs on the page goes through listen(), so dispose352() can take it all off again.
const off352=[];function listen(target,type,fn,options){target.addEventListener(type,fn,options);off352.push(()=>target.removeEventListener(type,fn,options));}
// Same for the long timers: one still waiting would keep the whole old game in memory beside the new one.
function later352(fn,ms){const id=setTimeout(fn,ms);off352.push(()=>clearTimeout(id));}
const modules=Object.create(null);
// 3.59: how far the player's own weapons that grow are upgraded (LEVELS in hof-wallet-1.0.js). 1 Base: still paint. 2 Advanced: the paint
// moves, a wave runs with every shot, the A5's light rings turn, the HELLRIDER gets its bones, flames and smoke. 3 Kill Message: a kill line of its own.
// kit371: which attachments of those weapons wear the weapon's own look ('optic', 'parts'), won on its wheel. The models are in attachments/<wheel>.
const level359={a5_astral:3,hellrider:3,stg_solstice:3},kit371={};{const read=()=>{for(const id in level359){level359[id]=window.hofWallet?.level?.(id)??3;kit371[id]=['optic','parts'].filter(p=>window.hofWallet?.kit?.(id,p));}};read();listen(window,'hof:wallet',read);}
// The file of a weapon: the STG SOLSTICE has a model of its own from level 2 on. `lv`: the owner's level, `far`: the small one for other players.
const weaponFile370=(w,lv=level359[w.id],far=false)=>{const f=far&&w.lod||w.file;return w.adv&&lv>1?f.replace('solstice','solstice_adv'):f;};
const weaponLook371=w=>weaponFile370(w)+w.id+(kit371[w.id]||'');
modules['polish174.js']=(()=>{
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function grade(q,safe,env='night',cinematic=false){
 const neutral=safe||q==='low',premium=q==='ultra'||q==='epic',high=q==='high'||premium,night=env==='night';
 return {contrast:neutral?1:high?1.04:1.025,exposure:neutral?1:night?(cinematic?1.025:.995):1.01,globalSaturation:neutral?0:2,midtonesSaturation:neutral?0:cinematic?5:2,highlightsSaturation:neutral?0:-3,shadowsSaturation:neutral?0:cinematic?-2:-4,globalDensity:0,worldExposure:night?(cinematic?1.015:.98):high?1.08:1,worldContrast:high?1.025:1};
}
function finish(roughness,metallic,paint){const r=Number.isFinite(roughness)?roughness:.5,m=Number.isFinite(metallic)?metallic:0;return {roughness:paint?.40:clamp(r,.30,.88),metallic:paint?.22:clamp(m,0,1),reflect:paint||m>.06&&r<.72,environment:paint?.62:.72};}
function screen(p,playing,paused,reduced,menu){const enabled=!!p&&(p.bloom||p.blur);return {enabled:!!enabled,bloom:p?.bloom&&!paused?(playing?(p.q==='epic'?.095:p.q==='ultra'?.085:.06):menu?.065:0):0,blur:!!(p?.blur&&playing&&!paused&&!reduced),grade:(p?.q==='high'||p?.q==='ultra'||p?.q==='epic')?.32:0};}
// Smooth, frame-rate-normalized camera blur. No temporal history or extra render target.
function motionVector(previous,dx,dy,dt,enabled){if(!enabled)return {x:0,y:0};const step=clamp(Number.isFinite(dt)?dt:1/60,1/240,.05),rate=clamp((1/60)/step,.78,1.28),rawX=Math.abs(dx)<.00018?0:dx,rawY=Math.abs(dy)<.00018?0:dy,targetX=clamp(rawX*.082*rate,-.0052,.0052),targetY=clamp(rawY*.082*rate,-.0042,.0042),blend=1-Math.exp(-17*step);return {x:previous.x+(targetX-previous.x)*blend,y:previous.y+(targetY-previous.y)*blend};}
return {grade,finish,screen,motionVector};
})();
modules['presentation.js']=(()=>{
// Visual-only first-person clearance and UI feedback. World collision and balance are unchanged.
function safeRigZ(z,bounds,rotate,near=.025){
 if(!bounds)return z;
 let max=-Infinity;
 for(const x of [bounds[0][0],bounds[1][0]])for(const y of [bounds[0][1],bounds[1][1]])for(const q of [bounds[0][2],bounds[1][2]])max=Math.max(max,rotate([x,y,q])[2]);
 return Math.min(z,-max-near-.045);
}
function stableAdsZ(sight,bounds,near=.025,adsFov=1.15){
 // Eye-to-sight distance. The viewmodel is drawn at the optic's ADS FOV whatever the player's FOV setting
 // (viewmodelProjection), so sizing from that FOV keeps the sight window the same share of the screen at
 // every FOV and aspect. The stock may pass beside/behind the eye: it sits below the sight line, off-screen.
 const fov=Math.max(.30,Math.min(1.18,adsFov)),half=Math.tan(fov/2);
 let desired;
 if(sight.magnified)desired=.18;
 else if(sight.iron||!(sight.clearHeight>0))desired=(sight.pistol?.34:.30)*Math.tan(IRON_FOV/2)/half;
 else desired=sight.clearHeight/((sight.cross?.24:sight.optic==='red_dot'?.21:.23)*2*half);
 desired=Math.max(near+.065,Math.min(.4,desired));
 return -desired-sight.center[2];
}
// Display-only optics and horizontal FOV referenced to a 16:9 display.
function opticDisplayScale(id,bounds){const base={red_dot:.97,optic_3x:.95,holo:.96,optic_6x:.94,sniper_8x:.93,dragon_4x:.95}[id]||.94;const width=bounds?bounds[1][0]-bounds[0][0]:.06;return base*Math.max(.88,Math.min(1,width/.055));}
const DEFAULT_FOV=90;
// Iron sights are small, so the gun alone is drawn through a longer lens while aiming: bigger sights, same world zoom.
const IRON_FOV=.40;
function fovDegrees(value){const n=Number(value);return value==null||value===''||!Number.isFinite(n)?DEFAULT_FOV:Math.max(65,Math.min(120,n));}
function verticalFov(value){return 2*Math.atan(Math.tan(fovDegrees(value)*Math.PI/360)/(16/9));}
// Sights keep the same zoom ratio at every FOV setting ("affected"); "independent" always aims as if the setting were the default.
function gameplayFov(value,adsFov,blend,sprint,scoped=false,independent=false){const base=verticalFov(value),reference=verticalFov(100);const target=scoped?adsFov:2*Math.atan(Math.tan(adsFov/2)*Math.tan((independent?verticalFov(DEFAULT_FOV):base)/2)/Math.tan(reference/2));const a=Math.max(0,Math.min(1,blend));return base+(target-base)*a+sprint*(1-a);}
// A camera-local XY projection compensation gives the viewmodel its own apparent FOV: the player's setting at the hip
// (so the gun and arms visibly follow the slider), the sight's own when aimed
// without a second scene render. Camera Z, actual gameplay FOV and world projection stay unchanged.
// Mouse/touch travel per degree follows the zoom, so a target crosses the screen at the same rate at any magnification.
function zoomSensitivity(value,currentFov){return Math.min(1,Math.tan(currentFov/2)/Math.tan(verticalFov(value)/2));}
function viewmodelProjection(worldFov,adsFov,blend,scoped=false,value=DEFAULT_FOV){
 // The gun follows the slider at half rate: at full rate low settings push it out of the corner of the screen and
 // wide ones stretch the stock.
 const d=fovDegrees(value),base=verticalFov((d+DEFAULT_FOV)/2), a=Math.max(0,Math.min(1,blend));
 const fov=base+(Math.max(.30,Math.min(1.18,adsFov))-base)*a;
 const ratio=Math.tan(worldFov*.5)/Math.tan(fov*.5);
 return {fov,scale:Math.max(.18,Math.min(4,Number.isFinite(ratio)?ratio:1))};
}
function supportVisible(mode,blend,wasVisible=true){return blend<(wasVisible?.94:.80);}
function damageBearing(yaw,dx,dz){return Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw));}
function previewDistance(bounds,aspect,fov){const length=bounds?bounds[1][2]-bounds[0][2]:.9;return Math.max(.95,(length+.25)/(2*Math.tan(fov/2)*Math.max(.65,aspect)*.52));}
// Fit the full visual model inside the actual Gunsmith stage rather than the full canvas.
function previewFrame(bounds,aspect,fov,rect,rotate){
 const lo=bounds?.[0]||[-.06,-.20,-.65],hi=bounds?.[1]||[.06,.10,.25];
 const min=[lo[0]-.035,lo[1]-.055,lo[2]-.20],max=[hi[0]+.035,hi[1]+.13,hi[2]+.04];
 const center=min.map((v,i)=>(v+max[i])*.5),tx=Math.tan(fov*.5)*aspect,ty=Math.tan(fov*.5),nx=rect.x*2-1,ny=1-rect.y*2;
 const sx=Math.max(.04,rect.w*.86),sy=Math.max(.04,rect.h*.78);let distance=.65;
 for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])for(const z of [min[2],max[2]]){const p=rotate([x-center[0],y-center[1],z-center[2]]);distance=Math.max(distance,p[2]+.16,p[2]+Math.abs(p[0]+nx*tx*p[2])/(tx*sx),p[2]+Math.abs(p[1]+ny*ty*p[2])/(ty*sy));}
 distance+=.11;return {center,distance,x:nx*tx*distance,y:ny*ty*distance};
}
function camoUV(positions){const uv=new Float32Array(positions.length/3*2);for(let i=0,j=0;i<positions.length;i+=3,j+=2){uv[j]=(positions[i+2]+positions[i]*.7)*8+.5;uv[j+1]=(positions[i+1]+positions[i]*.35)*8+.5;}return uv;}

return {IRON_FOV,safeRigZ,stableAdsZ,opticDisplayScale,fovDegrees,verticalFov,gameplayFov,zoomSensitivity,viewmodelProjection,supportVisible,damageBearing,previewDistance,previewFrame,camoUV};
})();
modules['gunview411.js']=(()=>{
// Looking at the weapon in the gunsmith: turn it (yaw all the way round, pitch to PITCH), come closer, move along it.
// `t` is where the player put it, the plain fields are what is drawn. Pure state, no DOM.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),YAW=-Math.PI/2,PITCH=1.25,MIN=.7,MAX=6,TURN=Math.PI*2;
const rest=()=>({yaw:YAW,pitch:0,zoom:1,focus:[0,0,0]});
function create(){return {...rest(),t:rest(),vy:0,vp:0,held:false,unit:.001,limit:MAX};}
// Radians. While a finger is down the gun follows it exactly; `dt` gives the speed it keeps when let go.
function turn(v,yaw,pitch,dt=0){v.t.yaw+=yaw;v.t.pitch=clamp(v.t.pitch+pitch,-PITCH,PITCH);if(v.held){v.yaw+=yaw;v.pitch=clamp(v.pitch+pitch,-PITCH,PITCH);}
 if(dt>0){const k=Math.min(1,dt*22);v.vy+=(clamp(yaw/dt,-9,9)-v.vy)*k;v.vp+=(clamp(pitch/dt,-9,9)-v.vp)*k;}}
// A direction on the screen (right, up, towards the player) in the gun's own axes, and back.
function toGun(v,[x,y,z]){const c=Math.cos(v.pitch),s=Math.sin(v.pitch),Y=y*c+z*s,Z=z*c-y*s,a=Math.cos(v.yaw),b=Math.sin(v.yaw);return [x*a-Z*b,Y,x*b+Z*a];}
function toScreen(v,[x,y,z]){const a=Math.cos(v.yaw),b=Math.sin(v.yaw),X=x*a+z*b,Z=z*a-x*b,c=Math.cos(v.pitch),s=Math.sin(v.pitch);return [X,y*c-Z*s,y*s+Z*c];}
// Pixels: the gun moves with the finger.
function pan(v,px,py){const d=toGun(v,[-px*v.unit,py*v.unit,0]);for(let i=0;i<3;i++){v.t.focus[i]+=d[i];if(v.held)v.focus[i]+=d[i];}}
// Closer or further by a factor; what is under the pointer (pixels from the middle of the stage) stays under it.
function zoom(v,k,px=0,py=0){const from=v.t.zoom,to=clamp(from*k,MIN,Math.max(1,Math.min(MAX,v.limit)));if(to===from)return;const n=1-from/to;if(px||py)pan(v,-px*n,-py*n);v.t.zoom=to;if(v.held)v.zoom=to;}
function release(v,still){v.held=false;if(still)v.vy=v.vp=0;}
function reset(v){const t=rest();t.yaw+=Math.round((v.yaw-YAW)/TURN)*TURN;v.t=t;v.vy=v.vp=0;}
function step(v,dt,still=false){
 if(!v.held){const f=Math.exp(-4.5*dt);if(!still&&(Math.abs(v.vy)>.02||Math.abs(v.vp)>.02)){const y=v.vy*dt,p=v.vp*dt;v.t.yaw+=y;v.yaw+=y;const q=clamp(v.t.pitch+p,-PITCH,PITCH);v.pitch+=q-v.t.pitch;v.t.pitch=q;v.vy*=f;v.vp*=f;}else v.vy=v.vp=0;}
 const k=still||v.held?1:1-Math.exp(-11*dt);v.yaw+=(v.t.yaw-v.yaw)*k;v.pitch+=(v.t.pitch-v.pitch)*k;v.zoom*=Math.pow(v.t.zoom/v.zoom,k);for(let i=0;i<3;i++)v.focus[i]+=(v.t.focus[i]-v.focus[i])*k;}
// Where the gun hangs. `fit`: previewFrame() of the resting view, `box`: the gun's real bounds. The eye stays outside the box.
function place(v,fit,box,aspect,fov,rect,height){
 const half=[0,1,2].map(i=>(box[1][i]-box[0][i])/2),middle=[0,1,2].map(i=>(box[1][i]+box[0][i])/2);
 for(const f of [v.focus,v.t.focus])for(let i=0;i<3;i++)f[i]=clamp(f[i],box[0][i]-fit.center[i],box[1][i]-fit.center[i]);
 const near=clamp((v.zoom-1)/.35,0,1),at=fit.center.map((c,i)=>c+v.focus[i]*near);
 let front=0,tall=0;for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const p=toScreen(v,[middle[0]+x*half[0]-at[0],middle[1]+y*half[1]-at[1],middle[2]+z*half[2]-at[2]]);front=Math.max(front,p[2]);tall=Math.max(tall,Math.abs(p[1]));}
 // Turned upright the gun is taller than the stage: step back only as far as that needs.
 const base=Math.max(fit.distance,front*.6+tall/(Math.tan(fov/2)*Math.max(.3,rect.h)*1.25)),eye=front+.10,distance=Math.max(eye,base/v.zoom);
 v.limit=base/eye;v.unit=2*Math.tan(fov/2)*distance/Math.max(1,height);
 const ty=Math.tan(fov/2),x=(rect.x*2-1)*ty*aspect*distance,y=(1-rect.y*2)*ty*distance;return {at,distance,x,y};}
// Where a point of the gun is on the screen, in pixels; `l` is what place() answered.
function project(v,p,l,fov,W,H){const q=toScreen({yaw:v.yaw,pitch:v.pitch+.025},p.map((x,i)=>x-l.at[i])),k=H/2/Math.tan(fov/2)/(l.distance-q[2]);return [W/2+(l.x+q[0])*k,H/2-(l.y+q[1])*k];}
const turned=v=>Math.abs(Math.sin((v.t.yaw-YAW)/2))>.12||Math.abs(v.t.pitch)>.2,close=v=>v.t.zoom>1.5,changed=v=>turned(v)||Math.abs(v.t.zoom-1)>.04;
return {YAW,PITCH,MIN,MAX,create,turn,pan,zoom,release,reset,step,place,project,toScreen,toGun,turned,close,changed};
})();
modules['incoming-feedback.js']=(()=>{
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hit(previous,n){return {pulse:Math.min(1,.64+previous.pulse*.32+n*.021),edge:Math.min(1,.70+previous.edge*.22),kick:Math.min(.044,.021+previous.kick*.40+n*.0012)};}
function step(v,dt){return {pulse:v.pulse*Math.exp(-10*dt),edge:v.edge*Math.exp(-3.9*dt),kick:v.kick*Math.exp(-15*dt)};}
function distanceToSegment(p,a,b){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,k=clamp(((p.x-a.x)*x+(p.y-a.y)*y+(p.z-a.z)*z)/Math.max(.000001,x*x+y*y+z*z),0,1);return Math.hypot(p.x-a.x-k*x,p.y-a.y-k*y,p.z-a.z-k*z);}
return {hit,step,distanceToSegment};
})();
modules['tracer-polish.js']=(()=>{
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rgb(hex){const h=String(hex||'#ffffff').replace('#','');return [0,2,4].map(i=>{const v=parseInt(h.slice(i,i+2),16);return Number.isFinite(v)?v:255;});}
function hex(v){return '#'+v.map(x=>Math.round(clamp(x,0,255)).toString(16).padStart(2,'0')).join('');}
function mix(a,b,t){const x=rgb(a),y=rgb(b);return hex(x.map((v,i)=>v+(y[i]-v)*t));}
function style(primary,secondary,npc=false,q='medium',mobile=false){
 if(npc)return {outerColor:'#ff9f50',coreColor:'#ffe0b6',outerAlpha:.19,coreAlpha:.88,outerWidth:mobile?.145:.16,coreWidth:mobile?.052:.058,headSize:mobile?.13:.145,maxLength:3.8,speed:235,linger:.11};
 const low=q==='low';
 return {outerColor:mix(primary,secondary,.18),coreColor:mix(primary,'#ffffff',.46),outerAlpha:low?.28:.35,coreAlpha:.98,outerWidth:mobile?.30:.34,coreWidth:mobile?.086:.096,headSize:mobile?.215:.235,maxLength:mobile?13.5:15.5,speed:mobile?170:210,linger:mobile?.18:.17};
}
function segment(distance,age,speed,maxLength){const travelled=Math.max(0,age)*speed,front=Math.min(distance,travelled),tail=Math.min(front,Math.max(0,travelled-maxLength));return {front,tail,center:(front+tail)*.5,length:Math.max(0,front-tail)};}
return {style,segment};
})();
modules['vfx-premium.js']=(()=>{
// 3.8.0 premium firing VFX: themed tracer energy, trail motes, hit bursts and muzzle flashes. Pure data and a
// struct-of-arrays particle simulation, so it runs in tests; the runtime draws every particle in one mesh.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Tracer shader patterns: 0 ballistic, 1 electric, 2 fire, 3 ice, 4 neon, 5 gold.
// Particle shapes: 0 soft mote, 1 velocity streak, 2 crystal, 3 star glint/flash, 4 ring.
const ELEMENTS={
 ballistic:{pattern:0,trail:{shape:0,spacing:2.4,life:[.16,.26],size:[.018,.006],drift:.35,gravity:.4,drag:3,stretch:0,color:'rim',flicker:0},
  hit:[],
  muzzle:{petals:4}},
 fire:{pattern:2,trail:{shape:0,spacing:1.0,life:[.22,.40],size:[.028,.008],drift:.5,gravity:-1.6,drag:2.4,stretch:0,color:'glow',flicker:.55},
  hit:[{shape:1,count:9,speed:[2.5,6],life:[.18,.34],size:[.020,.008],gravity:-2.2,drag:2,stretch:.018,color:'hot',cone:.9},{shape:3,count:1,speed:[0,0],life:[.07,.10],size:[.30,.42],gravity:0,drag:0,stretch:0,color:'glow'},{shape:0,count:6,speed:[.5,1.6],life:[.28,.46],size:[.06,.11],gravity:-1.2,drag:2.6,stretch:0,color:'rim',cone:1,flicker:.6}],
  muzzle:{petals:5}},
 ice:{pattern:3,trail:{shape:2,spacing:1.2,life:[.22,.36],size:[.022,.010],drift:.3,gravity:1.8,drag:2.2,stretch:0,color:'hot',flicker:.3,spin:9},
  hit:[{shape:2,count:9,speed:[2,5],life:[.26,.42],size:[.045,.018],gravity:6.5,drag:1.6,stretch:0,color:'hot',cone:.9,spin:14},{shape:4,count:1,speed:[0,0],life:[.16,.20],size:[.10,.46],gravity:0,drag:0,stretch:0,color:'glow'},{shape:0,count:5,speed:[.4,1.2],life:[.30,.48],size:[.07,.13],gravity:-.3,drag:3,stretch:0,color:'rim',cone:1}],
  muzzle:{petals:6}},
 electric:{pattern:1,trail:{shape:1,spacing:1.1,life:[.06,.12],size:[.010,.004],drift:3.2,gravity:0,drag:6,stretch:.012,color:'hot',flicker:.9},
  hit:[{shape:1,count:12,speed:[5,11],life:[.06,.14],size:[.012,.004],gravity:0,drag:5,stretch:.016,color:'hot',cone:1,flicker:.8},{shape:3,count:1,speed:[0,0],life:[.05,.07],size:[.26,.36],gravity:0,drag:0,stretch:0,color:'glow'},{shape:4,count:1,speed:[0,0],life:[.12,.15],size:[.08,.40],gravity:0,drag:0,stretch:0,color:'rim'}],
  muzzle:{petals:3}},
 neon:{pattern:4,trail:{shape:0,spacing:1.3,life:[.22,.36],size:[.022,.006],drift:.45,gravity:0,drag:2.5,stretch:0,color:'alt',flicker:.2},
  hit:[{shape:4,count:1,speed:[0,0],life:[.16,.20],size:[.08,.44],gravity:0,drag:0,stretch:0,color:'glow'},{shape:0,count:9,speed:[1.8,3.6],life:[.22,.36],size:[.040,.010],gravity:0,drag:3.4,stretch:0,color:'alt',cone:1},{shape:3,count:1,speed:[0,0],life:[.06,.08],size:[.24,.32],gravity:0,drag:0,stretch:0,color:'hot'}],
  muzzle:{petals:5}},
 gold:{pattern:5,trail:{shape:3,spacing:1.6,life:[.18,.30],size:[.030,.008],drift:.25,gravity:.8,drag:2.6,stretch:0,color:'hot',flicker:.5,spin:4},
  hit:[{shape:3,count:5,speed:[1,3],life:[.20,.34],size:[.07,.02],gravity:2,drag:2.4,stretch:0,color:'hot',cone:1,spin:6},{shape:1,count:7,speed:[3,7],life:[.10,.20],size:[.016,.006],gravity:6,drag:2,stretch:.020,color:'glow',cone:.85},{shape:3,count:1,speed:[0,0],life:[.06,.08],size:[.24,.32],gravity:0,drag:0,stretch:0,color:'glow'}],
  muzzle:{petals:4}}
};
const THEME_ELEMENT={astral:'neon',relic_crimson:'fire',relic_phantom:'neon',original:'ballistic',forest_raid:'ballistic',dune_stripe:'ballistic',city_grid:'ballistic',contour:'ballistic',carbon_weave:'ballistic',noir_marble:'ballistic',ice_splinter:'ice',cryo:'ice',frost_dragon:'ice',magma_core:'fire',hellfire:'fire',crimson_dragon:'fire',circuit:'electric',lapis:'neon',oil_slick:'neon',aurora:'neon',nexus:'neon',liquid_prism:'neon',gilded:'gold',solstice:'gold',onyx_inlay:'gold'};
const LEGENDARY=new Set(['crimson_dragon','frost_dragon']),TIER_OF={standard:1,elite:2,mastery:3,legendary:4};
function element(id){const k=THEME_ELEMENT[id]||'ballistic';return {id:k,...ELEMENTS[k]};}
// VFX level 0-4: factory finish, standard, elite, mastery, legendary. An explicit level (a future weapon upgrade
// ladder) overrides the camo tier.
function tier(id,catalog,override){if(Number.isFinite(override))return clamp(Math.round(override),0,4);if(!id||id==='original')return 0;if(LEGENDARY.has(id))return 4;const s=catalog?.SKINS?.find(x=>x.id===id);return TIER_OF[s?.tier]||1;}
const LEVEL={trail:[0,.35,.7,1,1.35],hit:[.6,.8,1,1.2,1.45],energy:[0,.35,.7,1,1.2],theme:[0,.3,.55,.8,.95]};
const CAPS={low:48,medium:96,high:160,ultra:224,epic:256};
function budget(q,mobile){const cap=Math.min(CAPS[q]||96,mobile?128:256);return {cap,trail:q==='low'?0:q==='medium'?.5:1,hit:q==='low'?.45:q==='medium'?.75:1,far:q==='low'?32:mobile?55:75,near:q==='low'?10:14,muzzle:q!=='low'};}
// Distance LOD: full detail close, fading to nothing at the far limit.
function lod(distance,b){if(!(distance<b.far))return 0;if(distance<=b.near)return 1;const u=(distance-b.near)/(b.far-b.near);return 1-u*u*(3-2*u);}
// A short, fast streak that leaves the barrel, enters the target and is gone: never a standing beam.
function tracer(level,mobile,npc){if(npc)return {speed:250,length:3.4,widthK:.020,widthMin:.05,linger:.05,energy:0};const t=clamp(level|0,0,4);return {speed:300,length:4.6+t*.3,widthK:mobile?.030:.026,widthMin:.07,linger:.07,energy:LEVEL.energy[t]};}
const MUZZLE={ar:1,smg:.82,pistol:.7,shotgun:2.6,sniper:1.25,lmg:1.1};
function muzzle(cat,level,silenced,ads,el){const s=(MUZZLE[cat]||1)*(silenced?.38:1)*(1-(cat==='shotgun'?.2:.55)*clamp(ads,0,1)),t=clamp(level|0,0,4);return {size:.072*s,alpha:(silenced?.45:1)*(1-.45*clamp(ads,0,1)),life:silenced?.035:.05,petals:el?.muzzle?.petals||4,theme:LEVEL.theme[t]};}
// Hit burst recipe, scaled by level, quality and distance. kind: enemy, head, surface, bot, muzzle.
function hitPlan(el,level,kind,b,lodK){const t=clamp(level|0,0,4),mul=LEVEL.hit[t]*b.hit*lodK*(kind==='head'?1.35:kind==='surface'?.55:kind==='bot'?.4:1);if(mul<=.05)return [];return el.hit.map(s=>({...s,count:s.count===1?(mul>.25?1:0):Math.round(s.count*mul)})).filter(s=>s.count>0);}
const STRIDE=22;
// Struct-of-arrays pool: px py pz vx vy vz age life s0 s1 r g b a shape gravity drag stretch spin rot flicker seed
function createPool(cap){const d=new Float32Array(cap*STRIDE),live=new Uint8Array(cap);let cursor=0,count=0;
 function emit(o){for(let k=0;k<cap;k++){const i=(cursor+k)%cap;if(live[i])continue;cursor=(i+1)%cap;live[i]=1;count++;const j=i*STRIDE;
  d[j]=o.x;d[j+1]=o.y;d[j+2]=o.z;d[j+3]=o.vx||0;d[j+4]=o.vy||0;d[j+5]=o.vz||0;d[j+6]=0;d[j+7]=Math.max(.01,o.life);d[j+8]=o.s0;d[j+9]=o.s1??o.s0;
  d[j+10]=o.r;d[j+11]=o.g;d[j+12]=o.b;d[j+13]=o.a??1;d[j+14]=o.shape||0;d[j+15]=o.gravity||0;d[j+16]=o.drag||0;d[j+17]=o.stretch||0;d[j+18]=o.spin||0;d[j+19]=o.rot||0;d[j+20]=o.flicker||0;d[j+21]=Math.random()*6.283;return i;}
  return -1;}
 function step(dt){if(!count)return 0;for(let i=0;i<cap;i++){if(!live[i])continue;const j=i*STRIDE;d[j+6]+=dt;if(d[j+6]>=d[j+7]){live[i]=0;count--;continue;}
  const k=Math.exp(-d[j+16]*dt);d[j+3]*=k;d[j+4]=d[j+4]*k-d[j+15]*dt;d[j+5]*=k;d[j]+=d[j+3]*dt;d[j+1]+=d[j+4]*dt;d[j+2]+=d[j+5]*dt;d[j+19]+=d[j+18]*dt;}return count;}
 // Fill the GPU buffers (4 vertices a particle). Dead or too-close particles collapse to zero size.
 function write(pos,corner,color,vel,ray,near,time){const ox=ray.origin.x,oy=ray.origin.y,oz=ray.origin.z,dx=ray.direction.x,dy=ray.direction.y,dz=ray.direction.z;let shown=0;
  for(let i=0;i<cap;i++){const j=i*STRIDE,v=i*4;let size=0,alpha=0;
   if(live[i]){const depth=(d[j]-ox)*dx+(d[j+1]-oy)*dy+(d[j+2]-oz)*dz,u=d[j+6]/d[j+7];
    size=d[j+8]+(d[j+9]-d[j+8])*u;if(depth<near+size){size=0;}else{const fl=d[j+20]>0?1-d[j+20]*(.5+.5*Math.sin(time*55+d[j+21])):1;alpha=d[j+13]*Math.min(1,u*14)*Math.pow(1-u,1.5)*fl;shown++;}}
   const st=d[j+17],sx=d[j+3]*st,sy=d[j+4]*st,sz=d[j+5]*st;
   for(let c=0;c<4;c++){const p=(v+c)*3,q=(v+c)*4;pos[p]=d[j];pos[p+1]=d[j+1];pos[p+2]=d[j+2];corner[q]=c&1?1:-1;corner[q+1]=c&2?1:-1;corner[q+2]=size;corner[q+3]=d[j+14];
    color[q]=d[j+10];color[q+1]=d[j+11];color[q+2]=d[j+12];color[q+3]=alpha;vel[q]=sx;vel[q+1]=sy;vel[q+2]=sz;vel[q+3]=d[j+19];}}
  return shown;}
 function clear(){live.fill(0);count=0;}
 return {cap,emit,step,write,clear,get count(){return count;},data:d,live};}
return {ELEMENTS,THEME_ELEMENT,element,tier,budget,lod,tracer,muzzle,hitPlan,createPool,STRIDE,LEVEL};
})();
modules['combat-audio.js']=(()=>{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const samples={dry:'pistol-dry-fire.mp3',shell:'shell_drop_concrete_01.mp3',shell2:'shell_drop_concrete_02.mp3',playerHit:'hof162b/player_hit.wav'};
for(const k of ['rain','sea','wind','thunder','horn'])samples[k]='alpha135/'+k+'.mp3';
samples.jet='support357/jet.mp3';samples.rotor='support357/rotor.mp3';samples.engine='event419/engine.mp3';samples.rocket='event419/rocket.mp3';
// An MP3 pads its ends, which would tick at every turn of a loop: each bed carries .15 s of itself on both sides and turns inside.
const LOOP_SECONDS={rotor:4,engine:4,rain:7.7,sea:9.7,wind:8.7},LOOP_LEAD=.15;
// 3.3.2: every shot is one file, layered from real CC0 recordings (tools/audio_v332): crack, blast, chest knock and sub.
// Per voice: the outdoor decay it leaves, how much of it goes into the space (reverb), and its level.
const VOICES={ar_heavy:['tail_rifle',.20,.74],ar_light:['tail_rifle',.18,.70],lmg:['tail_rifle',.20,.78],smg:['tail_light',.16,.68],smg_fast:['tail_light',.16,.66],pistol:['tail_light',.18,.74],magnum:['tail_heavy',.24,.88],shotgun:['tail_heavy',.26,.95],sniper:['tail_heavy',.32,1.1],dmr:['tail_heavy',.28,.92],sil_rifle:[null,.10,.36],sil_small:[null,.08,.30]};
const CLASS={ar:'ar_heavy',smg:'smg',pistol:'pistol',shotgun:'shotgun',sniper:'sniper',lmg:'lmg'};
// Voice and pitch per weapon, so no two guns share a sound.
const GUN={ak47:['ar_heavy',1],scarl:['ar_heavy',1.11],stg44:['ar_heavy',.92],stg_solstice:['ar_heavy',.96],aug:['ar_light',1.08],a5_carbine:['ar_light',1.01],a5_astral:['ar_light',.97],m16:['ar_light',.94],m16gl:['ar_light',.88],honey_badger:['sil_rifle',.93],m249:['lmg',1],minigun:['lmg',1.18],
 mp5:['sil_small',1.04],mp40:['smg',.88],uzi:['smg',1.08],vector:['smg_fast',.88],p90:['smg_fast',1.07],awp:['sniper',1],hellrider:['sniper',.9],m24:['dmr',1.03],m870:['shotgun',.98],spas12:['shotgun',.91],m1014:['shotgun',1.08],double_barrel:['shotgun',.84],over_under:['shotgun',.88],deagle:['sil_small',.86],m9:['pistol',1.07],usp:['pistol',.94],python:['magnum',1]};
for(const v in VOICES)for(let i=0;i<3;i++)samples[v+'_'+i]='guns332/'+v+'_'+i+'.mp3';
for(const v of ['tail_light','tail_rifle','tail_heavy'])for(let i=0;i<2;i++)samples[v+'_'+i]='guns332/'+v+'_'+i+'.mp3';
for(const v of ['concrete','steel','snap'])for(let i=0;i<3;i++)samples[v+'_'+i]='guns332/'+v+'_'+i+'.mp3';
for(const v of ['hit','hit_head','kill'])samples[v]='guns332/'+v+'.mp3';
// 3.3.4: boots, gear, slides and reload handling (tools/audio_v332/build_moves.py).
for(const v of ['step_asphalt','step_dirt','step_metal','step_wet','step_wood','gear'])for(let i=0;i<4;i++)samples[v+'_'+i]='moves334/'+v+'_'+i+'.mp3';
for(const v of ['slide_hard','slide_dirt','slide_metal','slide_wet'])samples[v]='moves334/'+v+'.mp3';
// 3.8.1: reloads cut from recordings of real guns (tools/audio_v332/build_reload.py), rifles, SMGs and pistols each their own.
for(const v of ['mag_out_rifle','mag_in_rifle','charge_rifle','mag_out_smg','mag_in_smg','charge_smg','mag_out_pistol','mag_in_pistol','slide','boltcycle','pumpcycle','shell_in_0','shell_in_1'])samples[v]='reload381/'+v+'.mp3';
for(const v of ['step_snow_0','step_snow_1','step_snow_2','step_snow_3','slide_snow'])samples[v]='winter373/'+v+'.mp3';
// The first take of every sound loads up front; the other takes only once that sound is heard.
// 3.4.2: grenade (tools/audio_v332/build_blast.py).
for(const v of ['pin','toss','bounce_0','bounce_1','bounce_2','blast_0','blast_1','blast_far'])samples['frag_'+v]='frag342/'+v+'.mp3';
samples.armorBreak='armor396/break.mp3';// tools/build_armor396.py
const LAZY=new Set(['jet','rotor','engine','rocket','slide_snow','step_snow_0',...Object.keys(samples).filter(k=>/_[1-3]$/.test(k))]);
const NO_BRASS=new Set(['python','double_barrel','over_under']);
// The action worked by hand after the shot: sound, delay (s), rate.
const CYCLE={awp:['boltcycle',.42,1.22],hellrider:['boltcycle',.40,1.12],m870:['pumpcycle',.22,1.2]};
// Reload cues by how far the reload has gone: each sound starts early enough to land with the hand (reloadKeys).
const RELOAD={mag:[[.27,'mag_out',1],[.48,'mag_in',1],[.74,'charge',1]],smg:[[.26,'mag_out',1.12],[.47,'mag_in',1.12],[.74,'charge',1.14]],pistol:[[.25,'mag_out',1.2],[.46,'mag_in',1.24],[.76,'slide',1.05]],lmg:[[.28,'mag_out',.82],[.50,'mag_in',.80],[.76,'charge',.84]],sniper:[[.26,'mag_out',.92],[.45,'mag_in',.92],[.65,'boltcycle',1.1]],shotgun:[[.16,'shell_in',1],[.32,'shell_in',1.05],[.48,'shell_in',.97],[.70,'pumpcycle',1.05]],shells:[[.12,'slide',.8],[.32,'shell_in',.95],[.48,'shell_in',1.02],[.74,'charge',.9]]};
const reloadCues=(cat,id)=>NO_BRASS.has(id)?RELOAD.shells:id==='m249'||id==='minigun'?RELOAD.lmg:RELOAD[cat]||RELOAD.mag;
// The cues name the part, the gun says whose: a pistol has no charging handle.
const reloadPart=(part,cat)=>/^mag_/.test(part)?part+'_'+(cat==='pistol'||cat==='smg'?cat:'rifle'):part==='charge'?'charge_'+(cat==='smg'?'smg':'rifle'):part;
const MAXV=40;
function spatial(dx,dz,yaw,occluded=false){const d=Math.hypot(dx,dz);return {distance:d,pan:d>.01?clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/d,-1,1):0,level:1/(1+(d/9)**1.5)*(occluded?.46:1),cutoff:occluded?850:d>24?2300:12000};}
function createCombatAudio(settings){let ctx,master,compressor,noise=null,verbIn=null,channels={},sends={},active=0,live=false,hidden=false,clock=0,gunsAt=2,hornTimer=18,thunderQueue=[],loops={},voices=new Set();const buffers=new Map(),pending=new Map(),failed=new Map(),heard={at:0,time:-1,wait:1500},steps=new Map(),mixValues=new Map(),offsets=new Map(),lastTake=new Map();
 // Skip encoder padding and silence before the transient so a shot sounds on the frame it is fired.
 function onset(b){try{const d=b.getChannelData?.(0);if(!d)return 0;let pk=0;const n=Math.min(d.length,Math.floor((b.sampleRate||44100)*.25));for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(d[i]));if(pk<1e-4)return 0;for(let i=0;i<n;i++)if(Math.abs(d[i])>pk*.05)return Math.max(0,i/(b.sampleRate||44100)-.002);}catch{}return 0;}
 // One take of a sound, never the same one twice in a row; until a take has loaded, one that has.
 function take(v,n=3){let i=Math.floor(Math.random()*n);if(i===lastTake.get(v))i=(i+1)%n;lastTake.set(v,i);const key=v+'_'+i;if(buffers.has(samples[key]))return key;load(key);return v+'_0';}
 const FRAG={pin:[.34,1],toss:[.26,1],bounce:[.55,3]};
 const voice=(cat,silenced,id)=>{const own=GUN[id]||[CLASS[cat]||'ar_heavy',1];return silenced&&!own[0].startsWith('sil')?[cat==='smg'||cat==='pistol'?'sil_small':'sil_rifle',own[1]]:own;};
 // A new shot takes over the decay of the one before it from the same gun, so only the last one of a burst rings out.
 function fade(h,seconds=.05){if(!h||!ctx)return;try{h.g.gain.setTargetAtTime(0,ctx.currentTime,seconds);h.src.stop(ctx.currentTime+seconds*6);}catch{}}
 const set=(p,v)=>{if(p)p.value=v;};
 const front416=()=>typeof modules!=='undefined'&&modules['graphics.js']?.MAP300==='bday';
 function opts(){const v=settings();return typeof v==='object'?v:{master:v};}
 function load(key){const file=samples[key];if(!ctx||!file||buffers.has(file)||pending.has(file)||Date.now()-(failed.get(file)??-9e9)<5000)return;pending.set(file,fetch('assets/audio/'+file).then(r=>{if(!r.ok)throw Error(file);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{buffers.set(file,b);offsets.set(file,onset(b));}).catch(()=>failed.set(file,Date.now())).finally(()=>pending.delete(file)));}
 function updateMix(){if(!ctx)return false;const v=opts(),now=ctx.currentTime;const apply=(k,node,value)=>{if(mixValues.get(k)!==value){mixValues.set(k,value);node.gain.setTargetAtTime(value,now,.035);}};apply("master",master,clamp(Number(v.master??.4)||0,0,1)*.8);for(const k of Object.keys(channels)){const lv=clamp(Number(v[k]??1)||0,0,1);apply(k,channels[k],lv);if(sends[k])apply('send '+k,sends[k],lv);}return ctx.state==='running'&&!hidden;}
 // A generated stereo impulse response: discrete early reflections off nearby walls, then a tail that darkens as it decays.
 function impulse(seconds,early){const sr=ctx.sampleRate||44100,n=Math.max(1,Math.floor(sr*seconds)),b=ctx.createBuffer(2,n,sr);for(let c=0;c<2;c++){const d=b.getChannelData?.(c);if(!d)continue;let lp=0;for(let i=0;i<n;i++){const t=i/sr,damp=.3+.65*Math.min(1,t/seconds);lp+=(Math.random()*2-1-lp)*(1-damp);d[i]=lp*Math.pow(1-t/seconds,2)*Math.exp(-t*2.2)*.9;}for(const [ms,g] of early){const i=Math.floor((ms+(c?6+ms*.04:0))*sr/1000);if(i<n)d[i]+=g*(c?.85:1)*(Math.random()<.5?-1:1);}}return b;}
 // Called on every touch and key. An iPhone can leave a context that says it runs while its clock stands still (a call, another
 // app, a headset): no sound ever again. The clock is compared between two touches, and a dead context is replaced.
 // Decoded sound is raw numbers in memory: a weak phone keeps it at 24 kHz, half the size and half the mixing work.
 function newContext410(AC){if(typeof document!=='undefined'&&document.documentElement.classList.contains('hof-lite'))try{return new AC({sampleRate:24000});}catch{}return new AC();}
 function unlock(){try{hidden=false;if(ctx){const now=Date.now(),still=ctx.currentTime===heard.time;if(!still||!heard.at){heard.at=now;heard.time=ctx.currentTime;}else if(now-heard.at>heard.wait){heard.wait*=2;const old=ctx;stop();for(const v of voices)v.onended=null;voices.clear();active=0;mixValues.clear();channels={};sends={};verbIn=null;heard.at=0;ctx=null;Promise.resolve(old.close?.()).catch(()=>{});}}
  if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=newContext410(AC);master=ctx.createGain();
   // master chain: a little weight and air, a gentle bus compressor, then a fast limiter so stacked gunfire never clips.
   const low=ctx.createBiquadFilter(),high=ctx.createBiquadFilter(),limiter=ctx.createDynamicsCompressor();low.type='lowshelf';set(low.frequency,110);set(low.gain,2.5);high.type='highshelf';set(high.frequency,7500);set(high.gain,1.5);
   compressor=ctx.createDynamicsCompressor();set(compressor.threshold,-16);set(compressor.ratio,3.5);set(compressor.knee,8);set(compressor.attack,.004);set(compressor.release,.22);
   set(limiter.threshold,-3);set(limiter.ratio,20);set(limiter.knee,0);set(limiter.attack,.001);set(limiter.release,.08);
   master.connect(low);low.connect(high);high.connect(compressor);compressor.connect(limiter);limiter.connect(ctx.destination);
   if(ctx.createConvolver&&ctx.createBuffer){const lite=typeof document!=='undefined'&&document.documentElement.classList.contains('hof-lite'),conv=lite?null:ctx.createConvolver();/* the shots carry their own decay, so weak phones skip the reverb */if(conv){const out=ctx.createGain();conv.buffer=front416()?impulse(1.5,[[24,.55],[58,.4],[96,.3],[141,.22],[190,.15],[262,.1]]):impulse(2.1,[[36,.42],[118,.26],[255,.16]]);set(out.gain,.85);conv.connect(out);out.connect(master);verbIn=conv;}
    const sr=ctx.sampleRate||44100,nb=ctx.createBuffer(1,Math.floor(sr*.6),sr),d=nb.getChannelData?.(0);if(d)for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;noise=nb;}
   for(const k of ['combat','movement','ambient','ui']){channels[k]=ctx.createGain();channels[k].connect(master);if(verbIn){sends[k]=ctx.createGain();sends[k].connect(verbIn);}}
   for(const k of Object.keys(samples))if(!LAZY.has(k)&&!(modules['graphics.js']?.WINTER373&&/^(rain|thunder)$/.test(k)))load(k);}
  if(ctx.state!=='running')ctx.resume().catch(()=>{});updateMix();}catch(e){console.warn('Audio unavailable',e);}}
 function track(src,nodes){active++;voices.add(src);src.onended=()=>{active=Math.max(0,active-1);voices.delete(src);for(const n of nodes)n.disconnect?.();};}
 function route(g,nodes,pan,bus,wet){if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p);p.connect(channels[bus]);nodes.push(p);}else g.connect(channels[bus]);if(wet>0&&sends[bus]){const w=ctx.createGain();w.gain.value=wet;g.connect(w);w.connect(sends[bus]);nodes.push(w);}}
 function play(key,level=1,pan=0,cutoff=12000,bus='combat',delay=0,rate=1,wet=0){try{if(!updateMix()||active>=(key==='playerHit'?MAXV+4:MAXV)||level<.006)return false;const b=buffers.get(samples[key]);if(!b){load(key);return false;}const src=ctx.createBufferSource(),g=ctx.createGain(),nodes=[src,g];src.buffer=b;src.playbackRate.value=rate*(1+(Math.random()-.5)*(samples[key].startsWith('guns332/')?.04:.1));/* guns have several takes and a pitch of their own */g.gain.value=level;let node=src;if(cutoff<10000){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cutoff;node.connect(f);node=f;nodes.push(f);}node.connect(g);route(g,nodes,pan,bus,wet);track(src,nodes);src.start(ctx.currentTime+delay,offsets.get(samples[key])||0);return {src,g};}catch{return false;}}
 // Filtered noise burst (cracks, clicks, debris) and a pitched sine thump (punch, body hits).
 function burst(freq,dur,level,{type='bandpass',q=.8,delay=0,pan=0,bus='combat',wet=0,attack=.0012}={}){try{if(!noise||!updateMix()||active>=MAXV-6||level<.004)return;const t=ctx.currentTime+delay,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),nodes=[src,f,g];src.buffer=noise;f.type=type;f.frequency.value=freq;set(f.Q,q);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+attack);g.gain.exponentialRampToValueAtTime(.0006,t+attack+dur);src.connect(f);f.connect(g);route(g,nodes,pan,bus,wet);track(src,nodes);src.start(t,Math.random()*.4);src.stop(t+attack+dur+.02);}catch{}}
 function thump(f0,f1,dur,level,{delay=0,pan=0,bus='combat',wet=0}={}){try{if(!updateMix()||active>=MAXV-6||level<.004)return;const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain(),nodes=[o,g];o.type='sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.003);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);route(g,nodes,pan,bus,wet);track(o,nodes);o.start(t);o.stop(t+dur+.01);}catch{}}
 function tone(freq,end,duration,level,type='triangle',delay=0,bus='ui'){try{if(!updateMix()||active>=MAXV)return;const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(channels[bus]);track(o,[o,g]);o.start(t);o.stop(t+duration+.005);}catch{}}
 function loop(k,level,pan=0,cutoff=12000){try{if(!ctx)return;let a=loops[k];if(!a&&level>.001){const b=buffers.get(samples[k]);if(!b){load(k);return;}const src=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();src.buffer=b;src.loop=true;src.loopStart=LOOP_LEAD;src.loopEnd=LOOP_LEAD+LOOP_SECONDS[k];g.gain.value=0;f.type='lowpass';f.frequency.value=cutoff;src.connect(f);f.connect(g);const p=ctx.createStereoPanner?.();if(p){g.connect(p);p.connect(channels.ambient);}else g.connect(channels.ambient);src.start(0,LOOP_LEAD);a=loops[k]={src,g,f,p};}if(a){a.g.gain.setTargetAtTime(level,ctx.currentTime,.22);a.f.frequency.setTargetAtTime(cutoff,ctx.currentTime,.2);if(a.p)a.p.pan.setTargetAtTime(pan,ctx.currentTime,.3);}}catch{}}
 function stop(){live=false;thunderQueue=[];steps.clear();for(const k in loops){const a=loops[k];try{a.src.stop();a.src.disconnect();a.g.disconnect();a.f.disconnect();a.p?.disconnect();}catch{}delete loops[k];}for(const s of [...voices])try{s.stop();}catch{}}
 function advance(dt,state){if(!state.active||hidden){if(live)stop();return;}if(!updateMix())return;if(!live){live=true;clock=0;hornTimer=12+Math.random()*15;}clock+=dt;const {x,z,yaw,sheltered,rain,storm=1}=state;const shoreX=38-Math.abs(x),shoreZ=32-Math.abs(z),dx=shoreX<shoreZ?(x<0?-1:1)*shoreX:0,dz=shoreX<shoreZ?0:(z<0?-1:1)*shoreZ;const war=front416(),sea=war?spatial(-37-x,0,yaw):spatial(dx,dz,yaw);/* B-Day has its sea in the west only */
  loop('sea',((war?.03:.10)+.28*sea.level)*(.85+.35*storm)*(sheltered?.42:1),sea.pan*.7,sheltered?650:4200);
  loop('wind',war?(sheltered?.05:.2)*(.75+.25*Math.sin(clock*.21)+.1*Math.sin(clock*.83)):(sheltered?.025:.14)*(.65+.35*storm),0,sheltered?500:war?1600+500*Math.sin(clock*.13):2500);
  loop('rotor',state.rotor?.level||0,state.rotor?.pan||0,state.rotor?.cutoff||12000);
  loop('engine',state.engine?.level||0,state.engine?.pan||0,state.engine?.cutoff||9000);if(state.engine&&loops.engine)loops.engine.src.playbackRate.setTargetAtTime(state.engine.rate,ctx.currentTime,.15);
  loop('rain',rain?(sheltered?.09:.33)*storm:0,0,sheltered?900:10000);if(war&&(gunsAt-=dt)<=0){gunsAt=2.5+Math.random()*7;const n=3+Math.floor(Math.random()*6),far=Math.random(),pan=Math.random()*1.6-.8,gap=.09+Math.random()*.05;for(let i=0;i<n;i++)play('ar_heavy_0',.05+.05*far,pan,420+500*far,'ambient',i*gap,.8,.3);}/* a machine gun somewhere in the next streets */
  hornTimer-=dt;if(hornTimer<=0){play('horn',.16,sea.pan,1800,'ambient',0,1,.3);hornTimer=28+Math.random()*30;}thunderQueue=thunderQueue.filter(a=>{if(clock<a.t)return true;play('thunder',a.level,a.pan,2400,'ambient',0,1,.25);return false;});}
 function step(surface,level,pan,cutoff,rate){play(take('step_'+surface,4),level,pan,cutoff,'movement',0,rate,.06);}
 // `phase` is the player's sprint stride (two steps per turn), so each boot lands as the view dips; all other steps go by distance.
 function movement(id,dt,{speed=0,ground=true,sliding=false,crouched=false,surface='asphalt',space={level:1,pan:0,cutoff:12000},local=false,phase}){if(!live)return;let s=steps.get(id);if(!s){s={distance:0,ground,sliding:false,foot:1};steps.set(id,s);}
  const level=(local?.40:.25)*space.level,{pan,cutoff}=space;let due=false;
  if(ground&&!s.ground){step(surface,level*1.5,pan,cutoff,.82);if(local)play(take('gear',4),.24,0,12000,'movement');}
  if(sliding&&!s.sliding)s.scrape=play('slide_'+({dirt:'dirt',metal:'metal',wet:'wet',snow:'snow'}[surface]||'hard'),level*1.25,pan,cutoff,'movement',0,1,.08);else if(!sliding&&s.sliding)fade(s.scrape,.06);
  if(!ground||sliding||speed<=.25){s.distance=0;s.beat=undefined;}
  else if(phase!==undefined){const beat=Math.floor((phase+.5)/Math.PI)%4;due=s.beat!==undefined&&beat!==s.beat;s.beat=beat;}
  else{s.beat=undefined;s.distance+=speed*dt;const stride=crouched?1.05:speed>5?2.0:1.35;if(s.distance>=stride){s.distance%=stride;due=true;}}
  if(due){const run=speed>6;s.foot=-s.foot;step(surface,level*(crouched?.5:run?1:.72)*(.9+Math.random()*.2),pan+(local?s.foot*.07:0),crouched?Math.min(cutoff,2600):cutoff,run?1:.94);if(local&&!crouched)play(take('gear',4),run?.15:.06,-s.foot*.10,12000,'movement',.02);}
  s.ground=ground;s.sliding=sliding;}
 let ownTail=null,ownCycle=null,brassAt=0,cue=0;const tails=new WeakMap();
 function shot(cat,silenced=false,sheltered=false,id){const [v,rate]=voice(cat,silenced,id),[tail,wet,level]=VOICES[v];
  play(take(v),level,0,12000,'combat',0,rate,sheltered?wet*1.7:wet);fade(ownTail);ownTail=tail&&play(take(tail,2),level*(sheltered?.42:.34),0,12000,'combat',.012,rate,0);
  const c=CYCLE[id];if(c){fade(ownCycle,.02);ownCycle=play(c[0],.30,.08,12000,'combat',c[1],c[2],.05);}
  const now=ctx?.currentTime||0;if(!NO_BRASS.has(id)&&now>=brassAt){brassAt=now+.24;play(Math.random()<.5?'shell':'shell2',.045,.3,6000,'combat',.36+Math.random()*.14,.9,.04);}}
 // Someone else's gun: the shot itself up close, sinking into its outdoor decay with distance; far away only the decay is left.
 function enemy(distance,pan,occluded=false,cat='ar',id,who){if(distance>=140)return;const [v,rate]=voice(cat,false,id),[tail,wet,own]=VOICES[v],d=distance,delay=Math.min(.3,d/343),level=.66*own/(1+(d/12)**1.4)*(occluded?.45:1),cutoff=occluded?900:clamp(14000/(1+d/12),1700,12000),space=clamp(.15+d/60,.15,.6)*(wet/.2);
  if(d<45||!tail)play(take(v),level,pan,cutoff,'combat',delay,rate,space);
  if(tail&&d>6){if(who)fade(tails.get(who));const h=play(take(tail,2),level*clamp(d/30,.3,1.5),pan*.8,Math.max(cutoff,3200),'combat',delay,rate,0);if(who)tails.set(who,h);}}
 return {unlock,advance,stop,close(){stop();ctx?.close().catch(()=>{});ctx=null;},visibility(v){hidden=v;if(v)stop();},movement,forget(id){steps.delete(id);},thunder(dx,dz,yaw){if(!live)return;const s=spatial(dx,dz,yaw);if(thunderQueue.length<3)thunderQueue.push({t:clock+clamp(s.distance/32,.35,2.4),level:.48,pan:s.pan*.8});},shot,enemy,
  impact(metal=false,space={level:1,pan:0,cutoff:12000}){play(take(metal?'steel':'concrete'),.30*space.level,space.pan,space.cutoff,'combat',0,1,.12);},
  armorBreak(){play('armorBreak',.95,0,12000,'combat',0,1,.12);},
  dry(){play('dry',.38,0,12000,'combat',0,.85);},reload(){cue=0;fade(ownCycle,.02);play(take('gear',4),.16,.1,12000,'combat');},
  // A sling and cloth on the way down; the draw ends with the gun settling in the hands.
  swap(up,pistol){fade(ownCycle,.02);play(take('gear',4),up?.30:.22,.08,12000,'combat',0,up?.95:1.1);if(up)play(pistol?'slide':'mag_in_rifle',pistol?.13:.16,.06,7000,'combat',.10,pistol?1.25:.82);},
  warm(...keys){keys.forEach(load);},jet(){play('jet',.95,0,12000,'combat',0,1,.1);},rocket(pan,level){play('rocket',level,pan*.8,12000,'combat',0,1,.1);},
  frag(kind,space={level:1,pan:0,cutoff:12000},hard=1){const [level,takes]=FRAG[kind];play(takes>1?take('frag_'+kind,takes):'frag_'+kind,level*hard*space.level,space.pan,space.cutoff,'combat',0,1,.08);},
  // Close by it is all pressure; behind a wall or far off only the low rumble arrives, and later.
  blast(d,pan=0,behind=false){const delay=Math.min(.35,d/343),level=1.25/(1+(d/14)**1.3);play(take('frag_blast',2),level*(behind?.55:1),pan*.8,behind?1100:clamp(15000/(1+d/16),1800,12000),'combat',delay,1,.3);play('frag_blast_far',clamp(.35+d/40,.35,.8)/(1+d/70),pan*.6,12000,'combat',delay+.02,1,0);},
  // Called while the reload runs, so its sounds stop with it when the player dies or swaps the gun.
  reloading(progress,cat,id,cues){const c=cues||reloadCues(cat,id);while(cue<c.length&&progress>=c[cue][0]){const part=c[cue][1];play(part==='shell_in'?take(part,2):reloadPart(part,cat),.8,.06,12000,'combat',0,c[cue][2],.05);cue++;}},
  // hit confirm: a knock on armour; a headshot rings like a struck helmet; a kill lands heavy.
  hit(head=false){play(head?'hit_head':'hit',head?.42:.36,0,12000,'ui');},kill(){play('kill',.55,0,12000,'ui');},
  damage(pan=0){thump(95,40,.15,.34,{pan:pan*.4});if(!play('playerHit',.8,pan*.42,9500,'combat')){tone(115,38,.16,.34,'sine',0,'combat');tone(380,90,.07,.18,'triangle',0,'combat');}burst(900,.05,.12,{type:'lowpass',pan:pan*.4});},
  nearMiss(pan=0){play(take('snap'),.34,pan*.9,12000,'combat',0,1,.1);},
  status(){return {active,loops:Object.keys(loops).length,loaded:buffers.size,pending:pending.size,live};}};
}
return {createCombatAudio,spatial,samples,reloadPart,reloadCues};
})();
modules['support-arm.js']=(()=>{
// Camera-local release pose. The source arm extends along +Y from the wrist
// to the elbow, so the elbow target must be down/back, not above the palm.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function supportCarry(drop,phase,reduced=false){
 const d=clamp(Number.isFinite(drop)?drop:0,0,1), blend=d*d*(3-2*d);
 const a=reduced?.25:1, swing=Math.sin(phase)*a, lift=Math.cos(phase)*a;
 return {blend,
  // 3.3: the free hand pumps with the stride like an MW2019 tactical sprint (forward-up on one step, back-down on the next).
  wrist:[-.29+.032*swing,-.52+.05*lift,-.48+.085*swing],
  elbow:[-.36,-.69+.02*lift,-.13+.03*swing],
  // yaw, pitch, roll: fingers toward the front and slightly down; no upside-down wrist.
  palm:[.12+.06*swing,-.32+.11*lift,-.30+.07*swing]};
}

return {supportCarry};
})();
modules['weapon-calibration.js']=(()=>{
const CALIBRATION={"ak47":{"muzzle":[0,0.012,-0.6556],"optic":[0,0.047,-0.15],"under":[0,-0.0245,-0.37],"laser":[0.0135,0.008,-0.36],"laserSide":true,"grip":[0,-0.062,-0.052],"forend":[-0.014,-0.032,-0.355],"mag":[0,-0.1,-0.22],"bounds":[[-0.0159,-0.189,-0.6556],[0.0328,0.0575,0.2195]]},"scarl":{"muzzle":[0,0.0128,-0.6912],"optic":[0,0.0555,-0.15],"under":[0,-0.0223,-0.37],"laser":[0.024,0.01,-0.4],"laserSide":true,"grip":[0,-0.08,-0.072],"forend":[-0.014,-0.0303,-0.36],"mag":[0,-0.12,-0.172],"bounds":[[-0.0268,-0.1821,-0.6912],[0.0276,0.1029,0.1656]]},"aug":{"muzzle":[0,-0.0002,-0.58],"optic":[0,0.0377,-0.21],"under":[0,-0.0443,-0.44],"laser":[0.0236,0,-0.42],"laserSide":true,"grip":[0,-0.095,-0.158],"forend":[-0.014,-0.0523,-0.42],"mag":[0,-0.12,-0.258],"bounds":[[-0.0506,-0.1971,-0.58],[0.0311,0.0734,0.18]]},"mp5":{"muzzle":[0,0.0069,-0.4876],"optic":[0,0.0712,-0.19],"under":[0,-0.0084,-0.35],"laser":[0.0258,0.02,-0.36],"laserSide":true,"grip":[0,-0.08,-0.098],"forend":[-0.014,-0.0163,-0.34],"mag":[0,-0.12,-0.198],"bounds":[[-0.0414,-0.1756,-0.4876],[0.028,0.0917,0.1856]]},"p90":{"muzzle":[0,-0.016,-0.3856],"optic":[0,0.08,-0.24],"under":[0,-0.0692,-0.3],"laser":[0.0311,0,-0.27],"laserSide":true,"grip":[0,-0.055,-0.15],"forend":[-0.014,-0.132,-0.23],"mag":[0,-0.12,-0.25],"bounds":[[-0.0347,-0.1258,-0.3856],[0.035,0.08,0.1856]]},"uzi":{"muzzle":[0,-0.0227,-0.3144],"optic":[0,0.0028,-0.12],"under":[0,-0.0657,-0.23],"laser":[0.0241,-0.02,-0.21],"laserSide":true,"grip":[0,-0.1,-0.105],"forend":[-0.014,-0.0738,-0.225],"mag":[0,-0.12,-0.205],"bounds":[[-0.0337,-0.2474,-0.3144],[0.0331,0.0271,-0.0119]]},"vector":{"muzzle":[0,-0.0038,-0.4468],"optic":[0,0.0342,-0.2],"under":[0,-0.0417,-0.35],"laser":[0.0185,0.012,-0.33],"laserSide":true,"grip":[0,-0.07,-0.082],"forend":[-0.014,-0.0501,-0.34],"mag":[0,-0.12,-0.182],"bounds":[[-0.0339,-0.2631,-0.4468],[0.025,0.0699,0.1856]]},"awp":{"muzzle":[0,0,-0.866],"optic":[0,0.0155,-0.15],"under":[0,-0.0471,-0.42],"laser":[0.0182,-0.02,-0.44],"laserSide":true,"grip":[0,-0.085,-0.022],"forend":[-0.014,-0.0551,-0.4],"mag":[0,-0.12,-0.122],"bounds":[[-0.0331,-0.1558,-0.866],[0.0365,0.0166,0.258]]},"m24":{"muzzle":[0,0,-0.803],"optic":[0,0.0185,-0.15],"under":[0,-0.0428,-0.42],"laser":[0.0162,-0.015,-0.42],"laserSide":true,"grip":[0,-0.07,0.02],"forend":[-0.014,-0.0514,-0.36],"mag":[0,-0.12,-0.08],"bounds":[[-0.0162,-0.1326,-0.803],[0.0539,0.0185,0.246]]},"m870":{"muzzle":[0,0.0418,-0.7124],"optic":[0,0.0601,-0.165],"under":[0,-0.0087,-0.42],"laser":[0.0163,0.02,-0.4],"laserSide":true,"grip":[0,-0.018,-0.025],"forend":[-0.014,-0.0167,-0.42],"mag":[0,-0.12,-0.125],"bounds":[[-0.0239,-0.1044,-0.7124],[0.0239,0.0601,0.2056]]},"deagle":{"muzzle":[0,0.0334,-0.235],"optic":[0,0.0504,-0.02],"under":[0,-0.008,-0.13],"laser":[0.0185,0,-0.13],"laserSide":false,"grip":[0,-0.055,-0.002],"forend":[-0.01,-0.059,-0.012],"mag":[0,-0.12,-0.102],"bounds":[[-0.0275,-0.1195,-0.235],[0.0275,0.0569,0.075]]},"m9":{"muzzle":[0,0.0397,-0.18],"optic":[0,0.0489,-0.034],"under":[0,0.0027,-0.12],"laser":[0.0092,0.01,-0.12],"laserSide":false,"grip":[0,-0.05,0.035],"forend":[-0.01,-0.054,0.025],"mag":[0,-0.12,-0.065],"bounds":[[-0.0198,-0.1141,-0.18],[0.0155,0.0535,0.08]]},"python":{"muzzle":[0,0.0313,-0.26],"optic":[0,0.048,-0.07],"under":[0,-0.0017,-0.12],"laser":[0.0078,0.02,-0.12],"laserSide":false,"grip":[0,-0.055,0.035],"forend":[-0.01,-0.059,0.025],"mag":[0,-0.12,-0.065],"bounds":[[-0.0222,-0.1023,-0.26],[0.0219,0.0537,0.08]]},"usp":{"muzzle":[0,0.0267,-0.21],"optic":[0,0.059,-0.05],"under":[0,-0.0065,-0.14],"laser":[0.0184,0.01,-0.14],"laserSide":false,"grip":[0,-0.065,0.02],"forend":[-0.01,-0.069,0.01],"mag":[0,-0.12,-0.08],"bounds":[[-0.0249,-0.1277,-0.21],[0.0212,0.067,0.07]]},"a5_carbine":{"muzzle":[0,0.012,-0.573],"optic":[0,0.053,-0.11],"under":[0,-0.022,-0.34],"laser":[0.0343,0.01,-0.36],"laserSide":true,"grip":[0,-0.11,0.02],"forend":[-0.014,-0.03,-0.34],"mag":[0,-0.12,-0.08],"bounds":[[-0.0343,-0.1893,-0.573],[0.0509,0.0864,0.327]]},"honey_badger":{"muzzle":[0,0.0001,-0.5892],"optic":[0,0.033,-0.15],"under":[0,-0.0266,-0.3],"laser":[0.023,0,-0.31],"laserSide":true,"grip":[0,-0.085,-0.045],"forend":[-0.014,-0.0346,-0.29],"mag":[0,-0.12,-0.145],"bounds":[[-0.026,-0.189,-0.5892],[0.026,0.0878,0.1452]]},"m16":{"muzzle":[0,-0.0014,-0.7524],"optic":[0,0.0283,-0.17],"under":[0,-0.0278,-0.42],"laser":[0.0284,0,-0.46],"laserSide":true,"grip":[0,-0.088,-0.082],"forend":[-0.014,-0.0362,-0.4],"mag":[0,-0.12,-0.182],"bounds":[[-0.0313,-0.1764,-0.7524],[0.0313,0.0656,0.186]]},"m16gl":{"muzzle":[0,-0.0013,-0.7524],"optic":[0,0.0546,-0.15],"under":[0,-0.0863,-0.42],"laser":[0.0171,0,-0.44],"laserSide":true,"grip":[0,-0.095,-0.075],"forend":[-0.014,-0.0942,-0.4],"mag":[0,-0.12,-0.175],"bounds":[[-0.0245,-0.1543,-0.7524],[0.032,0.0638,0.186]]},"m249":{"muzzle":[0,-0.0255,-0.78],"optic":[0,0.0285,-0.2],"under":[0,-0.098,-0.4],"laser":[0.0322,-0.03,-0.44],"laserSide":true,"grip":[0,-0.165,-0.072],"forend":[-0.014,-0.106,-0.4],"mag":[0,-0.12,-0.172],"bounds":[[-0.0633,-0.231,-0.78],[0.0526,0.0448,0.2]]},"minigun":{"muzzle":[0,-0.062,-0.7792],"optic":[0,0.0063,-0.2],"under":[0,-0.1,-0.42],"laser":[0.045,-0.06,-0.42],"laserSide":true,"grip":[0,0.03,0.085],"forend":[0,0.062,-0.25],"mag":[0,-0.12,-0.015],"bounds":[[-0.1149,-0.148,-0.7792],[0.1166,0.0899,0.1232]]},"spas12":{"muzzle":[0,0.0102,-0.7124],"optic":[0,0.0224,-0.17],"under":[0,-0.0486,-0.44],"laser":[0.0225,0.01,-0.36],"laserSide":true,"grip":[0,-0.08,-0.055],"forend":[-0.014,-0.0566,-0.44],"mag":[0,-0.12,-0.155],"bounds":[[-0.0225,-0.1268,-0.7124],[0.0335,0.045,0.1852]]},"m1014":{"muzzle":[0,0.0097,-0.7124],"optic":[0,0.038,-0.21],"under":[0,-0.0306,-0.37],"laser":[0.0242,0,-0.4],"laserSide":true,"grip":[0,-0.085,-0.045],"forend":[-0.014,-0.0386,-0.37],"mag":[0,-0.12,-0.145],"bounds":[[-0.0243,-0.1391,-0.7124],[0.0321,0.0533,0.226]]},"double_barrel":{"muzzle":[0,0.0415,-0.7328],"optic":[0,0.0581,-0.22],"under":[0,0.0157,-0.4],"laser":[0.0249,0.03,-0.42],"laserSide":true,"grip":[0,-0.008,-0.065],"forend":[-0.014,0.0062,-0.38],"mag":[0,-0.12,-0.165],"bounds":[[-0.0301,-0.1237,-0.7328],[0.0301,0.0594,0.226]]},"over_under":{"muzzle":[0,0.0331,-0.7124],"optic":[0,0.0573,-0.23],"under":[0,-0.0133,-0.4],"laser":[0.0176,0.02,-0.42],"laserSide":true,"grip":[0,-0.012,-0.065],"forend":[-0.014,-0.0213,-0.38],"mag":[0,-0.12,-0.165],"bounds":[[-0.0197,-0.1358,-0.7124],[0.0197,0.0653,0.2259]]},"mp40":{"muzzle":[0,0.012,-0.379],"optic":[0,0.036,0.01],"under":[0,-0.008,-0.26],"laser":[0.018,0.008,-0.26],"laserSide":true,"grip":[0,-0.066,0.17],"forend":[-0.014,-0.036,-0.1],"mag":[0,-0.17,-0.095],"bounds":[[-0.0319,-0.2474,-0.379],[0.0287,0.0493,0.2815]]},"stg44":{"muzzle":[0,0.0101,-0.602],"optic":[0,0.0599,-0.03],"under":[0,0.0024,-0.3],"laser":[0.0142,0.015,-0.32],"laserSide":true,"grip":[0,-0.08,0.07],"forend":[-0.014,-0.0056,-0.3],"mag":[0,-0.12,-0.03],"bounds":[[-0.0301,-0.2649,-0.602],[0.0202,0.0844,0.371]]},"stg_solstice":{"muzzle":[0,0.0118,-0.603],"optic":[0,0.0566,-0.0434],"under":[0,-0.0043,-0.3062],"laser":[0.0142,0.008,-0.325],"laserSide":true,"grip":[0,-0.0977,0.0492],"forend":[-0.014,-0.0118,-0.3064],"mag":[0,-0.13,-0.045],"bounds":[[-0.021,-0.2436,-0.603],[0.021,0.0855,0.375]]},"a5_astral":{"muzzle":[0,0.009,-0.595],"optic":[0,0.0467,-0.1],"under":[0,-0.0125,-0.3],"laser":[0.0245,0.01,-0.36],"laserSide":true,"grip":[0,-0.11,0.006],"forend":[-0.014,-0.02,-0.33],"mag":[0,-0.12,-0.15],"bounds":[[-0.0425,-0.21,-0.595],[0.0462,0.0905,0.288]]}};
const OPTIC_GEOMETRY={"optic_t3":{"centerY":0.03243,"rearZ":0.07314,"clearHeight":0.02231},"optic_6x":{"centerY":0.0405,"rearZ":0.1255,"clearHeight":0.0316},"optic_8x":{"centerY":0.0465,"rearZ":0.2035,"clearHeight":0.0352},"optic_holo":{"centerY":0.0362,"rearZ":0.024,"clearHeight":0.0272},"optic_reflex":{"centerY":0.0323,"rearZ":-0.0074,"clearHeight":0.0262}};

return {CALIBRATION,OPTIC_GEOMETRY};
})();
modules['actor-motion.js']=(()=>{
// Shared presentation helpers for local operators; can be reused by a future remote snapshot renderer.
function smoothTurn(from,to,dt){const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+delta*(1-Math.exp(-12*Math.max(0,dt)));}
function locomotion(speed,aiming){if(speed<.25)return {clip:'Idle_Gun',rate:1};if(speed<2.6)return {clip:'Walk',rate:Math.max(.45,Math.min(1.35,speed/1.8))};return {clip:aiming?'Run_Shoot':'Run',rate:Math.max(.65,Math.min(1.4,speed/4.8))};}

// Movement clips, from recorded motion (tools/operator_v393/mocap.py): metres covered by one cycle, eight ways round from straight ahead to the left.
// Every cycle lasts .8 s at rate 1 and starts with the left foot landing, so clips that play together stay in step.
const WAY338=['','_FL','_L','_BL','_B','_BR','_R','_FR'],JOG338=[2.1,2,1.7,1.45,1.45,1.45,1.7,2],CROUCH338=[1.2,1.2,1.1,1.05,1.05,1.05,1.1,1.2],RUN338=[3.9,3.7,0,0,0,0,0,3.7];// a run only goes ahead or half to a side
// f, l: speed ahead and to the operator's left. Gives [clip, weight, rate]; the rate makes the feet cover the ground really moved.
function moveWeights(f,l,aiming,crouched){
 const speed=Math.hypot(f,l),ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},go=ease((speed-.15)/(crouched?.8:1.1)),out=[[crouched?'Move_Crouch_Idle':'Idle_Gun',1-go,1]];
 if(go<=0)return out;
 const a=(Math.atan2(l,f)/(Math.PI/4)+8)%8,i=Math.floor(a)%8,k=a%1,n=(i+1)%8,ahead=(from,over)=>crouched?0:Math.max(0,Math.min(1,(f/speed-from)/over));
 const run=ease((speed-(aiming?4.6:3.4))/1.6)*ahead(.45,.25),side=RUN338[i]&&RUN338[n]?k:RUN338[n]?1:0,walk=(1-ease((speed-1.6)/1.2))*ahead(.9,.09),rest=1-run-walk,set=crouched?'Move_Crouch':'Move_Jog',stride=crouched?CROUCH338:JOG338;
 const moves=[['Move_Run'+WAY338[i],run*(1-side),RUN338[i],i],['Move_Run'+WAY338[n],run*side,RUN338[n],n],['Move_Walk',walk,1.62,0],[set+WAY338[i],rest*(1-k),stride[i],i],[set+WAY338[n],rest*k,stride[n],n]].filter(m=>m[1]>.03);
 let x=0,z=0,sum=0;for(const [,w,m,d] of moves){sum+=w;x+=w*m*Math.sin(d*Math.PI/4);z+=w*m*Math.cos(d*Math.PI/4);}
 const rate=Math.max(.5,Math.min(crouched?2.3:2.1,speed*.8*sum/Math.hypot(x,z)));
 for(const [name,w] of moves)out.push([name,w/sum*go,rate]);return out;
}
// Babylon's own goToFrame poses the joints at once: with the weight the clip counts twice that frame and the hips leap up, without
// it the joints and the clip share one value and the legs stick. Moving only the clip's clock does neither.
function jumpClip354(g,frame){for(const a of g.animatables){const r=a.getAnimations()[0];if(r)a._manualJumpDelay=(r.currentFrame-frame)/r.animation.framePerSecond*1000/a.speedRatio;}}
function setActorBlend(actor,entries){
 const tracks=actor.clipTracks||(actor.clipTracks=[]);const active=entries.filter(e=>e.g&&e.w>.0001);const total=active.reduce((v,e)=>v+e.w,0);if(!total)return;
 for(const t of tracks){t.idle=t.goal===0;t.goal=0;}
 for(const e of active){let t=tracks.find(t=>t.g===e.g);if(!t){const w=tracks.length?0:1;e.g.start(true,e.rate);e.g.setWeightForAllAnimatables(w);
   const step=e.sync&&tracks.find(t=>t.sync);if(step){e.g.speedRatio=step.g.speedRatio;jumpClip354(e.g,step.g.getCurrentFrame());}// same foot down as the clip it joins
   else if(e.from)jumpClip354(e.g,e.from);
   // hold: a new rate before the jump has been drawn would land on another frame
   for(const a of e.g.animatables)a.actor410=actor;
   t={g:e.g,w,goal:0,rate:e.rate,appliedWeight:w,sync:!!e.sync,hold:step?4:0};tracks.push(t);}else if(e.fresh&&t.idle)jumpClip354(t.g,e.from||0);
  t.goal=e.w/total;t.rate=e.rate;}
 const pace=active.find(e=>e.sync);if(pace)for(const t of tracks)if(t.sync)t.rate=pace.rate;
 actor.anim=active.reduce((a,e)=>e.w>a.w?e:a).g;
}
function setActorClip(actor,g,rate){setActorBlend(actor,[{g,w:1,rate}]);}
function blendActorClips(actor,dt){
 const tracks=actor.clipTracks;if(!tracks?.length)return;
 const k=1-Math.exp(-Math.max(0,dt)*(actor.blendRate||15));
 for(const t of tracks){t.w+=(t.goal-t.w)*k;const rate=t.sync?t.rate:t.g.speedRatio+(t.rate-t.g.speedRatio)*k;if(t.hold>0)t.hold--;else if(rate!==t.g.speedRatio)t.g.speedRatio=rate;}
 for(let i=tracks.length-1;i>=0;i--){const t=tracks[i];if(t.goal===0&&t.w<(tracks.length>5?.05:.004)){t.g.setWeightForAllAnimatables(0);t.g.stop();tracks.splice(i,1);}}
 const sum=tracks.reduce((a,t)=>a+t.w,0)||1;for(const t of tracks){t.w/=sum;if(t.appliedWeight===undefined||Math.abs(t.w-t.appliedWeight)>=.0005||t.w===1&&t.appliedWeight!==1){t.g.setWeightForAllAnimatables(t.w);t.appliedWeight=t.w;}}
}
function resetActorClips(actor){for(const t of actor.clipTracks||[]){t.g.stop();}actor.clipTracks=[];actor._budgetPaused234?.clear();actor.anim=null;actor.visualSpeed=actor.moveF=actor.moveL=0;}
return {smoothTurn,locomotion,moveWeights,setActorBlend,setActorClip,blendActorClips,resetActorClips};
})();
modules['loadout.js']=(()=>{
// Local game balance only. Original asset catalog remains unchanged.
const SLOTS=['optic','muzzle','underbarrel','laser','grip','mag','charm'];
const EMPTY={optic:'iron_sight',muzzle:'none',underbarrel:'none',laser:'none',grip:'none',mag:'none',charm:'none'};
const MAX_ATTACHMENTS=5;
const OPTIC_FILES={red_dot:'optic_reflex.glb',holo:'optic_holo.glb',optic_3x:'optic_t3.glb',optic_6x:'optic_6x.glb',sniper_8x:'optic_8x.glb',dragon_4x:'optic_t3.glb'};
const fullMag=new Set(['ar','smg','pistol','lmg','sniper']);
function available(c,w,slot){
 const a=slot==='optic'?c.SCOPES:c.ATTACHMENTS[slot]||[];
 return a.filter(v=>{if(v.id===EMPTY[slot])return !(slot==='optic'&&w.defaultOptic);if(v.exclusiveTo&&v.exclusiveTo!==w.id)return false;
 if(slot==='optic')return !!OPTIC_FILES[v.id]&&w.cat!=='pistol'&&w.id!=='minigun';
 if(slot==='muzzle'||slot==='underbarrel'||slot==='laser')return w.cat!=='pistol'&&w.id!=='minigun';
 if(slot==='grip')return w.id!=='minigun';
 if(slot==='mag')return fullMag.has(w.cat)&&!['p90','python','minigun','m249','m24','awp'].includes(w.id)&&w.cat!=='sniper';
 return true;});
}
const CAMO_MIGRATE={"woodland_classic":"forest_raid","bengal_tiger":"dune_stripe","urban_digital":"city_grid","arctic_frost":"cryo","frost_dragon":"cryo","obsidian_marble":"noir_marble","molten_magma":"magma_core","inferno_dragon":"magma_core","crimson_dragon":"magma_core","toxic_acid":"circuit","emerald_115":"circuit","atomic_oil":"oil_slick","royal_gold":"gilded","obsidian_gold":"onyx_inlay","damascus_wave":"aurora","cosmic_nebula":"nexus"};
function camos(c,w){return [{id:'original',name:'Original finish'},...c.SKINS.filter(s=>!s.exclusiveTo||s.exclusiveTo===w.id)];}
function normalize(c,w,input={}){const out={};let count=0;for(const slot of SLOTS){const value=available(c,w,slot).some(a=>a.id===input[slot])?input[slot]:slot==='optic'&&w.defaultOptic||EMPTY[slot];if(slot!=='charm'&&value!==EMPTY[slot]){if(count>=MAX_ATTACHMENTS){out[slot]=EMPTY[slot];continue;}count++;}out[slot]=value;}const list=camos(c,w),camo=list.some(a=>a.id===input.camo)?input.camo:CAMO_MIGRATE[input.camo];out.camo=list.some(a=>a.id===camo)?camo:'original';return out;}
function derive(c,w,raw){const config=normalize(c,w,raw),s={...w,spreadScale:1,crouchRecMul:1,swayMul:1,adsFovBonus:0,silenced:!!w.silenced};const fields={magMul:['mag','res'],rldMul:['rld'],recMul:['rv','rh'],rngMul:['rng'],spdMul:['spd'],spMul:['sp'],crouchRecMul:['crouchRecMul'],swayMul:['swayMul']};for(const slot of SLOTS){if(slot==='optic'||slot==='charm')continue;const a=available(c,w,slot).find(v=>v.id===config[slot]);if(!a)continue;for(const [mul,keys] of Object.entries(fields))for(const key of keys)if(Number.isFinite(a[mul])&&Number.isFinite(s[key]))s[key]*=a[mul];s.adsFovBonus+=a.adsFovBonus||0;s.silenced ||= !!a.silenced;}
 const o=available(c,w,'optic').find(v=>v.id===config.optic);s.ads*=1-(parseFloat(o?.accBonus)||0)/100;s.adsSpeed=(o?.adsSpeed||100)/100;s.fov=(o?.fov||54)+s.adsFovBonus;s.mag=Math.max(1,Math.round(s.mag));s.res=Math.max(0,Math.round(s.res));return s;}
function countSlots(config){return SLOTS.filter(k=>k!=='charm'&&config[k]!==EMPTY[k]).length;}

return {SLOTS,EMPTY,MAX_ATTACHMENTS,OPTIC_FILES,available,camos,normalize,derive,countSlots};
})();
modules['optics370.js']=(()=>{
// 3.7.0 sight pictures. Magnified optics hide the viewmodel and draw their reticle here: the lens edge
// drifts with aim sway and movement (eye-box parallax), so a scope reads as glass in front of the eye
// rather than a flat mask. Reflex and prism sights restyle #scopeDot per optic (CSS, data-optic).
const r=n=>Math.round(n*100)/100;
function ticks(list,len,w){return `<path d="${list.map(([x,y,v])=>v?`M${r(x-len/2)} ${r(y)}H${r(x+len/2)}`:`M${r(x)} ${r(y-len/2)}V${r(y+len/2)}`).join('')}" stroke-width="${w}"/>`;}
function reticle6(){
 const h=[],v=[];for(const k of [1,2,3]){h.push([-10*k,0,false],[10*k,0,false]);v.push([0,10*k,true]);}
 return `<g class="ink"><path d="M-100 0H-38M38 0H100M0 38V100" stroke-width="3.4"/><path d="M-38 0H-3.4M3.4 0H38M0 -100V-3.4M0 3.4V38" stroke-width=".6"/>${ticks(h,3.4,.5)}${ticks(v,3.4,.5)}</g>`+
  `<g class="lit" filter="url(#hof370glow)"><circle r="1.05"/><path d="M-4.2 3.4A5.4 5.4 0 1 1 4.2 3.4" fill="none" stroke-width=".55"/></g>`;
}
function reticle8(){
 const s=[],m=[],l=[],dots=[],labels=[];
 for(let k=1;k<=14;k++){const x=4*k,list=k%5===0?l:k%2===0?m:s;list.push([-x,0,false],[x,0,false],[0,-x,true],[0,x,true]);if(k%5===0){labels.push(`<text x="${x}" y="-3.6">${k}</text><text x="${-x}" y="-3.6">${k}</text><text x="3.4" y="${x+1.2}" text-anchor="start">${k}</text>`);}}
 for(let row=2;row<=9;row++)for(let j=1;j<=Math.min(row-1,6);j++)dots.push(`<circle cx="${4*j}" cy="${4*row}" r=".52"/><circle cx="${-4*j}" cy="${4*row}" r=".52"/>`);
 return `<g class="ink"><path d="M-100 0H-60M60 0H100M0 -100V-60M0 60V100" stroke-width="2.8"/><path d="M-60 0H-2.4M2.4 0H60M0 -60V-2.4M0 2.4V60" stroke-width=".42"/>${ticks(s,1.5,.36)}${ticks(m,2.4,.38)}${ticks(l,3.6,.42)}${dots.join('')}${labels.join('')}</g>`+
  `<g class="lit" filter="url(#hof370glow)"><circle r=".75"/></g>`;
}
const DEFS='<defs><filter id="hof370glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
const MARKUP=`<div class="scope-lens"></div><div class="scope-glass"></div><svg class="scope-reticle r6" viewBox="-100 -100 200 200" aria-hidden="true">${DEFS}${reticle6()}</svg><svg class="scope-reticle r8" viewBox="-100 -100 200 200" aria-hidden="true">${reticle8()}</svg>`;
// sway: {x, y} in vh, already scaled by the caller; clamped here.
// blend 0..1: the eyepiece grows into place as the gun comes up, instead of popping in.
function update(el,dot,sight,scoped,sway,blend=1){
 const optic=sight?.optic||'';
 if(dot&&dot.dataset.optic!==optic)dot.dataset.optic=optic;
 if(!el)return;
 if(scoped&&!el.__hof370){el.innerHTML=MARKUP;el.__hof370={lens:el.querySelector('.scope-lens'),glass:el.querySelector('.scope-glass'),x:0,y:0};}
 const s=el.__hof370;if(!s)return;
 if(el.dataset.optic!==optic)el.dataset.optic=optic;
 if(s.blend!==blend){s.blend=blend;el.style.opacity=blend.toFixed(3);el.style.setProperty('--scope-in',(.55+.45*blend).toFixed(3));}
 if(!scoped){if(s.x||s.y){s.x=s.y=0;s.lens.style.transform=s.glass.style.transform='';}return;}
 const x=Math.max(-5.5,Math.min(5.5,sway?.x||0)),y=Math.max(-5.5,Math.min(5.5,sway?.y||0));
 if(Math.abs(x-s.x)>.03||Math.abs(y-s.y)>.03){s.x=x;s.y=y;s.lens.style.transform=`translate3d(${x.toFixed(2)}vh,${y.toFixed(2)}vh,0)`;s.glass.style.transform=`translate3d(${(x*.6).toFixed(2)}vh,${(y*.6).toFixed(2)}vh,0)`;}
}
return {update,MARKUP};
})();
modules['weapon-finish370.js']=(()=>{
// 3.7.0 weapon surfaces. Models built by tools/weapons_v370 name their materials by role (hof_frame,
// hof_steel, ...); each role gets a physically based finish, a tiling micro-normal and the model's baked
// ambient occlusion (UV2, path in the node extras). Camos are projected triplanar in weapon space by a
// PBR material plugin, so the pattern runs continuously over the weapon and its attachments instead of
// following each model's texture atlas, and the effect mask (texture alpha) drives inlay metal, glow,
// sparkle and depth.
const ROLES={
 frame:{metal:.56,rough:.36,micro:'cerakote',level:.32,uv:4,camo:true},
 furniture:{metal:.03,rough:.56,micro:'polymer',level:.4,uv:3,camo:true},
 mag:{metal:.06,rough:.5,micro:'polymer',level:.36,uv:3,camo:false},
 steel:{metal:.9,rough:.3,micro:'brushed',level:.24,uv:2,camo:false},
 bright:{metal:1,rough:.2,micro:'brushed',level:.18,uv:2,camo:false,albedo:[.56,.56,.57]},
 accent:{metal:.94,rough:.26,micro:'brushed',level:.2,uv:2,camo:false},
 rubber:{metal:0,rough:.9,micro:'stipple',level:.5,uv:2,camo:false},
 grip:{metal:0,rough:.74,micro:'stipple',level:1,uv:1.6,camo:false},
 glass:{metal:0,rough:.035,camo:false,glass:true},
 emit:{metal:0,rough:.5,camo:false,emit:true}
};
function roleOf(mat){const m=/^hof_([a-z]+)/.exec(mat?.name||'');return m&&ROLES[m[1]]?m[1]:null;}
function store(scene){return scene.__hof370||(scene.__hof370={tex:new Map()});}
// Shared per scene and never disposed with a weapon: bots and the lobby may hold the same model.
function sharedTexture(B,scene,url,setup){const s=store(scene);let t=s.tex.get(url);if(!t){t=new B.Texture(url,scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=B.Texture.WRAP_ADDRESSMODE;setup?.(t);s.tex.set(url,t);}return t;}
function microTexture(B,scene,name,level,uv){const key='assets/textures/weapons_v370/micro_'+name+'_n.webp';const s=store(scene),id=key+'|'+level+'|'+uv;let t=s.tex.get(id);if(!t){t=new B.Texture(key,scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=B.Texture.WRAP_ADDRESSMODE;t.level=level;t.uScale=t.vScale=uv;t.anisotropicFilteringLevel=8;s.tex.set(id,t);}return t;}
function applyRole(B,scene,mat,role,mesh,{safe=false}={}){
 const r=ROLES[role];if(!r||!('roughness'in mat))return r;
 mat.metallic=r.metal;mat.roughness=r.rough;mat.maxSimultaneousLights=4;
 if(r.albedo&&mat.albedoColor)mat.albedoColor.set(...r.albedo);
 if(r.glass){mat.albedoColor?.set(.012,.016,.024);mat.environmentIntensity=1.25;mat.bumpTexture=null;return r;}
 if(r.emit){mat.disableLighting=true;mat.emissiveColor=mat.albedoColor?.clone?.()||new B.Color3(1,.2,.1);return r;}
 if(!safe&&r.micro)mat.bumpTexture=microTexture(B,scene,r.micro,r.level,r.uv);
 const ao=mesh?.metadata?.gltf?.extras?.hofAo;
 if(ao&&mesh.isVerticesDataPresent?.('uv2')){mat.ambientTexture=sharedTexture(B,scene,ao,t=>{t.coordinatesIndex=1;});mat.useAmbientInGrayScale=true;mat.ambientTextureStrength=1;mat.ambientTextureImpactOnAnalyticalLights=.6;}
 mat.environmentIntensity=r.metal>.5?.95:.8;
 return r;
}
// Camo looks live in the catalog (SKINS[].look): s scale (tiles per metre), m/r metallic and roughness
// for [base, mask], g glow rgb, gf glow floor, fs/fz flow speed and spatial frequency, sp sparkle
// (negative: only on the mask), ir iridescence, dp depth layers (m), bp engraving bump depth (m), k albedo gain,
// Every camo is drawn 1.6x more saturated (sat) and 12% brighter, with a self-lit lift on coloured texels so hues hold up in shade.
// Bare metal turns both off: its colour has to come from what it reflects, or gold reads as orange paint.
// fl liquid flow (tile units): the pattern itself swirls over the weapon while camo motion is on. dr drift along the barrel (tiles/s,
// whole tiles per 1000 s), shot: every round sends a wave of light from the chamber along the weapon.
// A weapon's own `paint` uses the same plugin but keeps the model's paint: the pattern only drifts over its coloured parts.
const FRAGMENT_DEFS=`#ifdef HOFCAMO
varying vec3 vHofCamoP;varying vec3 vHofCamoN;uniform sampler2D hofCamoSampler;
vec4 hofCamoT;vec3 hofCamoTW;float hofCamoW;
vec4 hofTri(vec3 p,vec3 w){return texture2D(hofCamoSampler,p.zy)*w.x+texture2D(hofCamoSampler,p.xz)*w.y+texture2D(hofCamoSampler,p.xy)*w.z;}
float hofHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
#endif`;
const CODE={
 vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'#ifdef HOFCAMO\nvarying vec3 vHofCamoP;varying vec3 vHofCamoN;\n#endif',
  CUSTOM_VERTEX_MAIN_END:`#ifdef HOFCAMO
vHofCamoP=(hofCamoFrame*(finalWorld*vec4(positionUpdated,1.0))).xyz;
#ifdef NORMAL
vHofCamoN=mat3(hofCamoFrame)*(mat3(finalWorld)*normalUpdated);
#else
vHofCamoN=vec3(0.,1.,0.);
#endif
#endif`
 },
 fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:FRAGMENT_DEFS,
  CUSTOM_FRAGMENT_MAIN_BEGIN:`#ifdef HOFCAMO
{vec3 n=normalize(vHofCamoN);hofCamoTW=pow(abs(n),vec3(4.));hofCamoTW/=max(dot(hofCamoTW,vec3(1.)),1e-4);vec3 cp=vHofCamoP*hofCamoA.x;cp.z+=hofCamoA.w*hofCamoG.w;if(hofCamoF.w>0.){float ft=hofCamoA.w*.35;cp+=hofCamoF.w*vec3(sin(cp.y*2.7+ft*1.3)+sin(cp.z*1.9-ft),sin(cp.z*2.3+ft*1.1)+sin(cp.x*2.1+ft*.9),sin(cp.x*2.9-ft*1.2)+sin(cp.y*1.7+ft*.8))+vec3(.11,.07,.13)*ft*hofCamoF.w;}hofCamoW=hofCamoA.y;
#ifdef HOFCAMO_NATIVE
hofCamoT=texture2D(hofCamoSampler,vec2(cp.z+cp.x*hofCamoA.z,cp.y+cp.x*.7));
#else
hofCamoT=hofTri(cp,hofCamoTW);
#endif
}
#endif`,
  CUSTOM_FRAGMENT_UPDATE_ALPHA:`#if defined(HOFCAMO) && defined(HOFCAMO_FIRE)
surfaceAlbedo*=mix(surfaceAlbedo*vec3(.62,.54,.42)+vec3(.16,.14,.11),vec3(1.),hofCamoA.z);
#elif defined(HOFCAMO)
{vec3 c=toLinearSpace(hofCamoT.rgb)*hofCamoE.y;c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,hofCamoG.y),0.)*1.12;
#ifdef HOFCAMO_NATIVE
{float hi=max(max(surfaceAlbedo.r,surfaceAlbedo.g),surfaceAlbedo.b),lo=min(min(surfaceAlbedo.r,surfaceAlbedo.g),surfaceAlbedo.b);hofCamoW*=smoothstep(.2,.5,(hi-lo)/max(hi,1e-3));surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*.5+c,hofCamoW*.5);}
#else
float l=dot(surfaceAlbedo,vec3(.2126,.7152,.0722));float keep=mix(1.,clamp(sqrt(l)/.42,.42,1.3),hofCamoA.z);surfaceAlbedo=mix(surfaceAlbedo,c*keep,hofCamoA.y);
#endif
#ifdef HOFCAMO_FX
if(hofCamoD.y>0.){float ndv=clamp(abs(dot(normalW,viewDirectionW)),0.,1.);vec3 film=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+ndv*1.35+hofCamoT.a*.6+hofCamoA.w*.04));surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*.3+film*film*.8,hofCamoD.y*hofCamoA.y);}
#endif
}
#endif`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:`#if defined(HOFCAMO) && defined(HOFCAMO_DERIV)
if(hofCamoD.w>0.){vec3 dpx=dFdx(vPositionW),dpy=dFdy(vPositionW);float h=hofCamoT.a*hofCamoD.w*hofCamoA.y;float dhx=dFdx(h),dhy=dFdy(h);vec3 r1=cross(dpy,normalW),r2=cross(normalW,dpx);float det=dot(dpx,r1);vec3 g=sign(det)*(dhx*r1+dhy*r2);normalW=normalize(abs(det)*normalW-g);}
#endif`,
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:`#if defined(HOFCAMO) && defined(METALLICWORKFLOW) && !defined(HOFCAMO_NATIVE)
metallicRoughness.r=mix(metallicRoughness.r,mix(hofCamoB.x,hofCamoB.y,hofCamoT.a),hofCamoA.y);metallicRoughness.g=mix(metallicRoughness.g,mix(hofCamoB.z,hofCamoB.w,hofCamoT.a),hofCamoA.y);
#endif`,
  // HOFCAMO_FIRE: the gun's own lava breathes along its length, and every shot sends a bright front through it.
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`#if defined(HOFCAMO) && defined(HOFCAMO_FIRE)
{vec4 d=hofCamoH-vec4(abs(vHofCamoP.z+.17)),run=exp(-1.6*max(hofCamoH,vec4(0.)));float t=hofCamoA.w,wake=dot(exp(-abs(d)*mix(vec4(70.),vec4(9.),step(0.,d)))*run,vec4(1.));
finalEmissive*=.80+.55*pow(.5+.5*sin(vHofCamoP.z*13.+hofCamoT.a*4.-t*1.5),3.)+.12*sin(t*5.3+vHofCamoP.y*60.)*hofCamoT.a+wake*2.6+hofCamoG.z*1.1+hofCamoE.w*.8;}
#elif defined(HOFCAMO)
{float w=hofCamoW,t=hofCamoA.w;{vec3 cc=toLinearSpace(hofCamoT.rgb)*hofCamoE.y;float mx=max(max(cc.r,cc.g),cc.b),sat=(mx-min(min(cc.r,cc.g),cc.b))/max(mx,1e-3);finalEmissive+=max(mix(vec3(dot(cc,vec3(.2126,.7152,.0722))),cc,hofCamoG.y),0.)*sat*hofCamoG.x*w;}float ph=vHofCamoP.z*hofCamoE.x+dot(hofCamoT.rgb,vec3(2.1))-t*hofCamoC.w;float pulse=hofCamoE.z+(1.-hofCamoE.z)*pow(.5+.5*sin(ph),5.);
finalEmissive+=hofCamoC.rgb*hofCamoT.a*pulse*(1.+2.2*hofCamoE.w)*w;
#ifdef HOFCAMO_SHOT
{vec4 d=hofCamoH-vec4(abs(vHofCamoP.z+.17)),run=exp(-1.6*max(hofCamoH,vec4(0.)));float edge=dot(exp(-d*d*7000.)*run,vec4(1.)),wake=dot(exp(-abs(d)*mix(vec4(70.),vec4(11.),step(0.,d)))*run,vec4(1.));vec3 tint=mix(vec3(.04,.34,1.),vec3(.62,.06,1.),.5+.5*sin(vHofCamoP.z*11.+t)),cc=toLinearSpace(hofCamoT.rgb);cc*=cc*2.+.4;finalEmissive+=w*(tint*(edge*1.1*(1.-hofCamoTW.z)+wake*(.05+hofCamoT.a*1.4))+cc*(wake*3.2+hofCamoG.z*1.6));}
#endif
#ifdef HOFCAMO_FX
if(hofCamoD.x!=0.){vec3 q=vHofCamoP*850.;vec3 cell=floor(q);float h=hofHash(cell);vec3 r=vec3(hofHash(cell+17.1),hofHash(cell+31.7),hofHash(cell+47.3))*2.-1.;vec3 fn=normalize(normalW+r*.6);vec3 R=reflect(-viewDirectionW,fn);float g=pow(clamp(dot(R,vec3(.21,.93,.3)),0.,1.),36.)*step(.8,h);float tw=.5+.5*sin(t*(1.7+h*4.)+h*40.);float m=hofCamoD.x<0.?hofCamoT.a:1.;finalEmissive+=mix(vec3(1.),surfaceAlbedo*2.4+.2,.5)*g*tw*abs(hofCamoD.x)*m*w*4.;}
#endif
#ifdef HOFCAMO_DEPTH
{vec3 v=normalize(hofCamoF.xyz-vHofCamoP);float deep=0.;for(int i=1;i<=2;i++){float k=float(i);vec3 p=(vHofCamoP-v*hofCamoD.z*k)*hofCamoA.x*(1.+.41*k)+vec3(.37*k,.19*k,.53*k);deep+=hofTri(p,hofCamoTW).a*(.9/k);}float drift=.65+.35*sin(t*.9+vHofCamoP.z*9.);finalEmissive+=vec3(.55,.8,1.)*deep*drift*.55*w;}
#endif
}
#endif`
 }
};
let Plugin=null;
function pluginClass(B){
 if(Plugin||!B.MaterialPluginBase)return Plugin;
 Plugin=class HofCamo370 extends B.MaterialPluginBase{
  constructor(material,state){super(material,'HofCamo370',260,{HOFCAMO:false,HOFCAMO_FX:false,HOFCAMO_DEPTH:false,HOFCAMO_DERIV:false,HOFCAMO_NATIVE:false,HOFCAMO_SHOT:false,HOFCAMO_FIRE:false},true,true);this.state=state;}
  getClassName(){return 'HofCamo370';}
  isCompatible(language){return language===0;}
  isReadyForSubMesh(){return !this.state||this.state.tex.isReady();}
  prepareDefines(defines){const s=this.state;defines.HOFCAMO=!!s;defines.HOFCAMO_FX=!!s&&s.fx;defines.HOFCAMO_DEPTH=!!s&&s.depth;defines.HOFCAMO_DERIV=!!s&&s.deriv;defines.HOFCAMO_NATIVE=!!s&&!!s.native;defines.HOFCAMO_SHOT=!!s&&!!s.look.shot;defines.HOFCAMO_FIRE=!!s&&s.look.shot==='fire';}
  getSamplers(samplers){samplers.push('hofCamoSampler');}
  getActiveTextures(list){if(this.state)list.push(this.state.tex);}
  hasTexture(t){return this.state?.tex===t;}
  getUniforms(){return {ubo:[{name:'hofCamoFrame',size:16,type:'mat4'},{name:'hofCamoA',size:4,type:'vec4'},{name:'hofCamoB',size:4,type:'vec4'},{name:'hofCamoC',size:4,type:'vec4'},{name:'hofCamoD',size:4,type:'vec4'},{name:'hofCamoE',size:4,type:'vec4'},{name:'hofCamoF',size:4,type:'vec4'},{name:'hofCamoG',size:4,type:'vec4'},{name:'hofCamoH',size:4,type:'vec4'}],vertex:'#ifdef HOFCAMO\nuniform mat4 hofCamoFrame;\n#endif',fragment:'#ifdef HOFCAMO\nuniform mat4 hofCamoFrame;uniform vec4 hofCamoA;uniform vec4 hofCamoB;uniform vec4 hofCamoC;uniform vec4 hofCamoD;uniform vec4 hofCamoE;uniform vec4 hofCamoF;uniform vec4 hofCamoG;uniform vec4 hofCamoH;\n#endif'};}
  bindForSubMesh(ubo,scene){const s=this.state;if(!s)return;s.sync(scene);const L=s.look;ubo.updateMatrix('hofCamoFrame',s.frame);ubo.updateFloat4('hofCamoA',L.s,this.weight,this.keep,s.time);ubo.updateFloat4('hofCamoB',L.m[0],L.m[1],L.r[0],L.r[1]);ubo.updateFloat4('hofCamoC',L.g[0]*s.glow,L.g[1]*s.glow,L.g[2]*s.glow,L.fs);ubo.updateFloat4('hofCamoD',s.fx&&!s.lowFx?L.sp:0,s.fx&&!s.lowFx?L.ir:0,L.dp,s.deriv?L.bp:0);ubo.updateFloat4('hofCamoE',L.fz,L.k,L.gf,s.boost);ubo.updateFloat4('hofCamoF',s.eye.x,s.eye.y,s.eye.z,L.fl);ubo.updateFloat4('hofCamoG',L.lift,L.sat,s.heat,L.dr);ubo.updateFloat4('hofCamoH',...s.waves);ubo.setTexture('hofCamoSampler',s.tex);}
  getCustomCode(shaderType){return CODE[shaderType]||null;}
 };
 return Plugin;
}
const LOOK_DEFAULT={s:2.4,m:[.1,.1],r:[.55,.55],g:[0,0,0],gf:0,fs:0,fz:0,sp:0,ir:0,dp:0,bp:0,k:1,fl:0,dr:0,shot:false,lift:.32,sat:1.6};
// One state per equipped weapon: every camo material of the weapon reads the same frame, time and boost.
function createCamo(B,scene,rig,skin,{safe=false,quality='high'}={}){
 const P=pluginClass(B);if(!P||!skin?.look||!skin.file)return null;
 const look={...LOOK_DEFAULT,...skin.look};
 const tex=sharedTexture(B,scene,skin.file,t=>{t.anisotropicFilteringLevel=8;});
 const rich=!safe&&quality!=='low';
 const webgl2=(scene.getEngine?.().webGLVersion||1)>=2;
 const state={tex,look,frame:B.Matrix.Identity(),eye:new B.Vector3(),time:0,boost:0,glow:1,stamp:-1,t0:performance.now(),motion:'all',native:!!skin.native,
  // The last four rounds: how far each wave has run (m), and one smooth heat that rises while firing. Reduced motion keeps the heat only.
  rounds:[-9,-9,-9,-9],waves:[-9,-9,-9,-9],heat:0,heat0:0,still:false,
  shot(){const now=performance.now()/1000;this.heat0=Math.min(1,this.heatAt(now)+.38);this.rounds.unshift(now);this.rounds.length=4;},
  heatAt(now){return this.heat0*Math.exp(-Math.max(0,now-this.rounds[0])*4);},
  fx:rich&&(look.sp!==0||look.ir>0),depth:rich&&look.dp>0,deriv:rich&&webgl2&&look.bp>0,plugins:[],
  sync(sc){const id=sc.getRenderId?.()??0;if(id===this.stamp)return;this.stamp=id;const m=rig.computeWorldMatrix?.(true)||rig.getWorldMatrix();m.invertToRef(this.frame);const cam=sc.activeCamera;if(cam)B.Vector3.TransformCoordinatesToRef(cam.globalPosition||cam.position,this.frame,this.eye);const animate=this.motion==='all'||(this.motion==='reactive'&&skin.reactive);this.time=animate?((performance.now()-this.t0)/1000)%1000:0;const now=performance.now()/1000;this.heat=animate?this.heatAt(now):0;for(let i=0;i<4;i++){const d=(now-this.rounds[i])*2.4;this.waves[i]=animate&&!this.still&&d<1.2?d:-9;}},
  attach(mat,{legacy=false,kit=false}={}){if(!mat||mat.pluginManager?.getPlugin?.('HofCamo370'))return;const p=new P(mat,this);p.weight=kit?.6:1;p.keep=this.native?(kit?.8:0):legacy?.38:0;/* a scope's back faces the eye: slanted there, or the paint would smear */this.plugins.push(p);return p;}
 };
 return state;
}
return {ROLES,roleOf,applyRole,createCamo,microTexture,sharedTexture};
})();
modules['weapon-visuals.js']=(()=>{
const {camoUV,opticDisplayScale}=modules['presentation.js'];
const {OPTIC_GEOMETRY}=modules['weapon-calibration.js'];
const {OPTIC_FILES}=modules['loadout.js'];
const F370=modules['weapon-finish370.js'];
// Weapons without an optic rail of their own get a v370 riser rail under the optic (build_optics.py mounts).
// Loose magazine parts of merged weapon models, bounding boxes in weapon-fit space (tools/weapons_v370 analysis).
// The sights already on each weapon model, in fitted model space (metres): [x, rear y, rear z, front y, front z].
// Aiming without an optic puts the eye behind the rear notch, fork or ring and lines it up with the front sight tip.
// Where a rear grip wrap covers each model, as seen from the side: convex outline of [z, y] points, muzzle toward -z.
const GRIP_WRAPS={
 a5_carbine:[[.05,-.078],[-.035,-.112],[.003,-.181],[.095,-.157]],
 a5_astral:[[.021,-.073],[-.029,-.092],[-.005,-.172],[.066,-.143]],
 ak47:[[-.012,-.043],[-.078,-.062],[-.058,-.114],[.006,-.098]],
 aug:[[-.146,-.063],[-.213,-.083],[-.182,-.13],[-.122,-.13]],
 awp:[[-.015,-.06],[-.059,-.079],[-.05,-.128],[.006,-.124]],
 hellrider:[[.05,-.018],[-.03,-.008],[-.03,-.078],[.05,-.108]],
 deagle:[[.038,-.027],[-.045,-.046],[-.036,-.103],[.058,-.101]],
 double_barrel:[[-.03,.017],[-.09,.0295],[-.11,-.0205],[-.0525,-.048]],
 honey_badger:[[-.016,-.054],[-.076,-.078],[-.059,-.133],[.014,-.113]],
 m1014:[[-.026,-.062],[-.1,-.072],[-.08,-.123],[-.006,-.119]],
 m16:[[-.084,-.066],[-.136,-.085],[-.11,-.134],[-.044,-.117]],
 m16gl:[[-.066,-.074],[-.124,-.094],[-.09,-.147],[-.02,-.128]],
 m24:[[.04,-.021],[-.0175,-.014],[-.005,-.106],[.06,-.0875]],
 m249:[[-.064,-.126],[-.139,-.152],[-.123,-.222],[-.02,-.197]],
 m870:[[-.0175,.026],[-.054,-.0055],[-.0125,-.054],[.019,-.0405],[.019,.006]],
 m9:[[.066,-.017],[-.013,-.042],[.002,-.1],[.088,-.098]],
 mp40:[[.26,-.07],[.183,-.095],[.216,-.156],[.295,-.112]],
 mp5:[[-.086,-.039],[-.132,-.072],[-.112,-.122],[-.046,-.086]],
 over_under:[[-.04,.024],[-.09,.0305],[-.1,-.027],[-.0675,-.058],[-.0175,-.048]],
 p90:[[-.118,-.036],[-.166,-.036],[-.169,-.074],[-.142,-.098],[-.108,-.078]],
 python:[[.058,-.02],[-.002,-.05],[.004,-.092],[.086,-.092]],
 scarl:[[-.068,-.066],[-.122,-.089],[-.094,-.142],[-.02,-.122]],
 spas12:[[-.038,-.053],[-.108,-.066],[-.09,-.117],[-.016,-.115]],
 stg44:[[.086,-.041],[.035,-.072],[.069,-.127],[.142,-.095]],stg_solstice:[[.0639,-.0538],[.0158,-.0866],[.049,-.1452],[.1228,-.1135]],
 usp:[[.05,-.026],[-.036,-.045],[-.018,-.113],[.08,-.113]],
 uzi:[[-.066,-.08],[-.1392,-.082],[-.1392,-.162],[-.064,-.162]],
 vector:[[-.064,-.022],[-.12,-.043],[-.1,-.099],[-.038,-.09]]
};
// Guns with a solid or missing rear sight look just over their top edge at the front sight or muzzle.
const IRON_SIGHTS={
 ak47:[0,.0578,-.24,.0565,-.61],scarl:[0,.0925,-.062,.098,-.465],aug:[0,.0675,-.14,.0675,-.385],mp5:[0,.077,-.1,.077,-.442],mp40:[0,.041,.06,.043,-.345],p90:[0,.082,-.17,.082,-.31],uzi:[0,.018,-.012,.014,-.253],
 vector:[0,.0645,-.112,.0645,-.385],m870:[0,.062,-.16,.056,-.7],deagle:[0,.0545,.015,.0555,-.22],m9:[0,.051,.028,.0525,-.163],python:[0,.054,-.03,.0515,-.25],usp:[0,.063,.027,.0595,-.195],a5_carbine:[0,.081,-.02,.081,-.195],a5_astral:[-.0005,.0833,-.042,.0826,-.422],hellrider:[0,.0285,-.33,.0325,-.82],
 honey_badger:[0,.072,-.12,.072,-.35],m16:[0,.058,-.105,.061,-.585],m16gl:[0,.058,-.115,.06,-.585],m249:[0,.041,-.04,.044,-.66],minigun:[0,.108,.07,.095,-.25],spas12:[0,.038,-.285,.034,-.66],m1014:[0,.043,-.115,.05,-.68],
 double_barrel:[0,.0665,-.2,.0585,-.72],over_under:[0,.0605,-.28,.064,-.69],stg44:[0,.081,-.12,.079,-.575],stg_solstice:[0,.0838,-.1269,.0835,-.5678]};
const OPTIC_RISER=new Set(['ak47','spas12','double_barrel','over_under','uzi','mp40','m16gl','stg44','stg_solstice']);
// Universal cosmetic policy for imported and generated game assets. Explicit optical/FX exceptions.
function camoProtected(mesh,mat){
 const excluded=o=>o?.metadata?.camoExclude===true||o?.metadata?.gltf?.extras?.camoExclude===true;
 const optical=o=>/(?:^|[^a-z])(?:glass|lens|reticle|crosshair|diode|emitter|muzzle[ _-]flash|tracer|glow)(?:$|[^a-z])/i.test(o?.name||'');
 return excluded(mesh)||excluded(mat)||optical(mesh)||optical(mat)||(typeof mat?.alpha==='number'&&mat.alpha<.99)||[2,3].includes(mat?.transparencyMode)||mat?.subSurface?.isRefractionEnabled===true;
}
// A5 ASTRAL: the light rings, star dust, glints, shooting stars and small constellations of the owner's reference picture,
// each at the place it has there (tools/astral_v348/gun.jpg). One additive mesh, moved in the shader; the gun's own depth hides their far halves.
const ORBITS348={
 // x1,y1,x2,y2: ends of the long axis in the picture's pixels; k: short to long axis; w: width, mm; n: strands; d: dust
 rings:[[205,322,382,230,.34,'#b45cff',13,3,34],[262,322,350,338,.4,'#5a9cff',7,1,8],[350,400,545,195,.30,'#8496ff',22,4,60],[495,355,630,232,.20,'#ff8a58',12,3,34],[700,305,830,228,.16,'#58c4ff',10,2,16],
  [585,540,785,475,.34,'#5aa2ff',15,2,190],[852,522,978,435,.36,'#48ccff',13,2,26],[985,300,1060,250,.55,'#a870ff',9,2,12],[985,405,1205,225,.36,'#b49cff',24,4,60]],
 comets:[[450,195,-34,24,'#b070ff'],[1125,425,36,22,'#ff7a4a'],[790,525,-22,18,'#5a9cff']],
 lines:[[[593,379],[600,369],[619,378],[612,390],[593,379]],[[1212,250],[1238,236],[1249,256],[1228,262]]]
};
const ORBIT348_VS=`precision highp float;attribute vec3 position,axisU,axisV;attribute vec4 data,tint;uniform mat4 worldView,projection;uniform float time;varying vec3 vP;varying vec4 vC;
void main(){float kind=data.w,a=data.x;vec3 p=position,t;float b=1.,w=abs(data.z);vec2 c=vec2(data.y,0.);
 if(kind<.5){float h=fract(a*.15915494-time*.11+tint.w);b=.30+.95*pow(h,2.2)*(1.-smoothstep(.93,1.,h));c.y=a+tint.w*6.;w*=.4+.6*h;p+=axisU*cos(a)+axisV*sin(a);t=axisV*cos(a)-axisU*sin(a);}
 else if(kind<1.5){a+=time*.42;p+=axisU*cos(a)+axisV*sin(a);t=vec3(0.);b=.45+.55*sin(time*2.1+tint.w*40.);}
 else if(kind<2.5){t=vec3(0.);b=.55+.45*sin(time*1.3+tint.w*40.);}
 else if(kind<3.5){float f=fract(time*.21+tint.w);p+=axisU*(f*1.6-.8);t=axisU;b=sin(f*3.14159)*1.3;}
 else{p+=axisU*a;t=axisU;b=.5;}
 vec4 q=worldView*vec4(p,1.);float d=abs(q.z);w=max(w*length(worldView[1].xyz),d*.0011);
 if(kind<.5||kind>2.5){vec3 s=cross((worldView*vec4(t,0.)).xyz,q.xyz);s/=max(length(s),1e-6);q.xyz+=s*data.y*w;if(kind>2.5&&kind<3.5){q.xyz+=normalize((worldView*vec4(t,0.)).xyz)*(data.z>0.?-w*9.:0.);c.y=data.z>0.?1.:0.;}}
 else{c=vec2(mod(data.y,2.)<.5?-1.:1.,data.y>1.5?1.:-1.);q.xy+=c*w;}
 gl_Position=projection*q;vP=vec3(c,kind);vC=vec4(tint.rgb,b*smoothstep(.32,.56,d));}`;
const ORBIT348_FS=`precision highp float;varying vec3 vP;varying vec4 vC;uniform float gain;
void main(){float y=vP.x,k=vP.z,l;
 if(k<.5){float a=vP.y,s=y-.30-.14*sin(a*2.),r=y+.34+.12*sin(a*3.+1.);l=.62*exp(-y*y*170.)+.20*exp(-y*y*22.)+.10*exp(-y*y*4.)+exp(-s*s*900.)*(.26+.18*sin(a*5.))+exp(-r*r*900.)*(.2+.16*sin(a*4.+2.));}
 else if(k<1.5)l=exp(-dot(vP.xy,vP.xy)*6.)*.8;
 else if(k<2.5){vec2 a=abs(vP.xy);l=exp(-dot(a,a)*60.)+.8*exp(-a.x*5.-a.y*a.y*900.)+.8*exp(-a.y*5.-a.x*a.x*900.);}
 else if(k<3.5)l=exp(-y*y*6.)*(1.-vP.y)*(1.-vP.y);
 else l=exp(-y*y*5.);
 l*=(1.-smoothstep(.8,1.,max(abs(y),k>.5&&k<2.5?abs(vP.y):0.)))*vC.a*gain;vec3 c=vC.rgb*l;c+=vec3(.9,.95,1.)*max(0.,l-.42)*.9;gl_FragColor=vec4(c,1.);}`;
function orbits348(B,scene,root,renderGroup){
 const P=[],U=[],V=[],D=[],T=[],I=[],S=1/1405,at=(x,y)=>[0,.010-(y-298)*S,(x-52)*S-.595];let seed=348;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rgb=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**1.6);
 const vert=(p,u,v,d,c,phase)=>{P.push(...p);U.push(...u);V.push(...v);D.push(...d);T.push(...c,phase);},count=()=>P.length/3,O=[0,0,0];
 const quad=n=>I.push(n,n+1,n+2,n+2,n+1,n+3),sprite=(p,u,v,a,size,kind,c,f)=>{const n=count();for(let i=0;i<4;i++)vert(p,u,v,[a,i,size,kind],c,f);quad(n);};
 const strands=[[],[],[],[],[]],SEG=44;
 for(const [x1,y1,x2,y2,k,hex,w,n,dust] of ORBITS348.rings){
  const a=at(x1,y1),b=at(x2,y2),c=a.map((v,i)=>(v+b[i])/2),r=Math.hypot(b[1]-a[1],b[2]-a[2])/2,u=[0,(b[1]-a[1])/2,(b[2]-a[2])/2],col=rgb(hex).map(q=>.13+q*.87),phase=rnd();
  // The near half of every ring passes below its centre, toward the viewer of the left side.
  let s=[0,-u[2]/r,u[1]/r];if(s[1]>0)s=s.map(v=>-v);
  for(let j=0;j<n;j++){const m=1+(j?(rnd()-.5)*.13:0),kk=k+(j?(rnd()-.5)*.09:0),v=[-r*m*Math.sqrt(1-kk*kk),s[1]*r*m*kk,s[2]*r*m*kk];strands[j].push([c.map((q,i)=>j?q+(rnd()-.5)*.012:q),u.map(q=>q*m),v,(j?.7:1)*w*.001,col.map(q=>q*(j?.6:1.25)),phase+(j?(rnd()-.5)*.12:0)]);}
  const v=[-r*Math.sqrt(1-k*k),s[1]*r*k,s[2]*r*k];
  strands[4].push(()=>{for(let i=0;i<dust;i++){const m=1+(rnd()-.5)*.24;sprite(c.map(q=>q+(rnd()-.5)*.014),u.map(q=>q*m),v.map(q=>q*m),rnd()*6.283,.0005+rnd()*rnd()*.0014,1,col.map(q=>.4+.8*q),rnd());}});
 }
 const ring=([c,u,v,w,col,f])=>{const n=count();for(let i=0;i<=SEG;i++)for(const y of [-1,1])vert(c,u,v,[i/SEG*Math.PI*2,y,w,0],col,f);for(let i=0;i<SEG;i++)quad(n+i*2);};
 strands[0].forEach(ring);
 for(const [x,y,dx,dy,hex] of ORBITS348.comets){const p=at(x,y),n=count(),u=[0,-dy*S,dx*S];for(const z of [-1,1])for(const e of [-1,1])vert(p,u,O,[0,e,z*.0016,3],rgb(hex).map(q=>q*1.6),(x%97)/97);quad(n);}
 for(const l of ORBITS348.lines)l.forEach((q,i)=>{const p=at(...q);sprite(p,O,O,0,.0032,2,[.75,.9,1.1],rnd());if(!i)return;const o=at(...l[i-1]),u=p.map((v,k)=>v-o[k]),n=count();for(const e of [0,1])for(const y of [-1,1])vert(o,u,O,[e,y,.0004,4],[.35,.5,.7],0);quad(n);});
 const low=I.length;for(const s of strands.slice(1,4))s.forEach(ring);for(const f of strands[4])f();
 for(let i=0;i<56;i++){const x=180+rnd()*1080,up=rnd()<.55,p=at(x,up?190+rnd()*70:380+rnd()*170);p[0]=(rnd()-.5)*.16;sprite(p,O,O,0,.0022+rnd()*rnd()*.009,2,rnd()<.2?[1.1,.8,.6]:[.7,.85,1.15],rnd());}
 const mesh=new B.Mesh('orbit glow',scene),buf=(k,a,n)=>mesh.setVerticesData(k,new Float32Array(a),false,n);
 buf('position',P,3);buf('axisU',U,3);buf('axisV',V,3);buf('data',D,4);buf('tint',T,4);mesh.setIndices(I);mesh.parent=root;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.renderingGroupId=renderGroup;
 const mat=mesh.material=new B.ShaderMaterial('orbit glow',scene,{vertexSource:ORBIT348_VS,fragmentSource:ORBIT348_FS},{attributes:['position','axisU','axisV','data','tint'],uniforms:['worldView','projection','time','gain'],needAlphaBlending:true});
 mat.alphaMode=B.Constants.ALPHA_ONEONE;mat.backFaceCulling=false;mat.disableDepthWrite=true;const all=I.length;mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());/* Low draws a part of the indices, which has none of its own */
 // `fade` is set by the match: the rings leave the picture while aiming.
 return {mesh,rings:true,fade:1,update(t,quality,boost,still){const g=this.fade*(1+boost*.9);mesh.setEnabled(g>.02);mesh.subMeshes[0].indexCount=quality==='low'?low:all;mat.setFloat('time',still?0:t%2000);mat.setFloat('gain',g);},dispose(){mat.dispose();mesh.dispose();}};
}
// HELLRIDER: fire and smoke of a real fluid simulation (tools/hellrider_v369/fire.py) in a looping sheet of 48 frames, standing along the gun.
// One premultiplied mesh of camera-facing sheets moved in the shader; fire adds light, smoke covers a little. They rise in the world, however the gun is held.
const FLAMES369={
 // x,y: the foot in the owner's picture (tools/hellrider_v369/sheet.jpg), pixels; h: height of the sheet, mm; w: the part of the simulated row it shows. Smoke: x,y,h and which of the three wisps
 fire:[[470,332,80,.42],[1205,384,92,.40],[985,374,70,.42],[820,342,62,.42],[600,330,54,.46],[1105,392,74,.42],[525,336,56,.44],[905,356,50,.46]],
 under:[[458,362,62],[735,378,70],[885,372,50],[985,425,66],[1122,448,72],[1205,400,60],[790,350,46]],
 smoke:[[868,306,138,0],[412,318,112,1],[1168,372,120,2]]
};
const FLAME369_VS=`precision highp float;attribute vec3 position;attribute vec4 data,tint;uniform mat4 world,view,projection;uniform float time,heat;varying vec4 vP;varying vec4 vC;varying vec2 vT;
void main(){float kind=data.z,c=data.x,s=data.y,f=data.w;vec2 q=vec2(mod(c,2.)<.5?-1.:1.,c>1.5?1.:0.);vec3 o=(world*vec4(position,1.)).xyz;float m=length(world[1].xyz),b=1.,w=s*m,h=s*m;vT=vec2(0.);
 vec4 along=view*vec4(world[2].xyz,0.);
 if(kind<1.5){h*=1.+heat*.22;w=h*(kind<.5?tint.y*1.625:.4167);vT=vec2(tint.x+tint.y*(.5+.5*q.x*(along.x<0.?-1.:1.)),time*(kind<.5?27.:20.)+f*48.);}
 else if(kind<2.5){float r=fract(time*(.20+.25*fract(f*13.))+f);o.y+=r*(.05+.10*f)*m;o.x+=sin(time*1.9+f*50.)*.018*r*m;o.z+=cos(time*1.5+f*70.)*.018*r*m;w=h=s*m*(1.-r*.5);b=smoothstep(0.,.08,r)*(1.-r)*(.7+.3*sin(time*17.+f*90.))*(1.+heat);q.y=q.y*2.-1.;}
 else{b=.80+.12*sin(time*(1.7+f)+f*20.)+.08*sin(time*7.3+f*9.)+heat;q.y=q.y*2.-1.;}
 vec4 e=view*vec4(o,1.);vec2 up=(view*vec4(0.,1.,0.,0.)).xy;float l=length(up);up=l>.05?up/l:vec2(0.,1.);vec2 side=vec2(up.y,-up.x);
 e.xy+=side*q.x*w+up*q.y*h;if(kind<1.5){e.xyz+=normalize(along.xyz)*tint.z*q.y*h;e.xyz*=1.-.028*m/length(e.xyz);}/* just in front of the gun: it licks over the side */
 gl_Position=projection*e;vP=vec4(q,kind,f);vC=vec4(tint.rgb,b*smoothstep(.30,.55,abs(e.z)));}`;
const FLAME369_FS=`precision highp float;varying vec4 vP;varying vec4 vC;varying vec2 vT;uniform float gain,heat;uniform sampler2D sheet;
vec3 cell(float n,vec2 u){n=mod(n,48.);return texture2D(sheet,vec2((mod(n,4.)+u.x)*.25,1.-(floor(n*.25)+1.-u.y)/12.)).rgb;}
void main(){vec2 u=vP.xy;float k=vP.z,g=vC.a*gain;vec4 o=vec4(0.);
 if(k<1.5){vec2 at=vec2(clamp(vT.x,.004,.996),clamp(u.y,.012,.988));float n=floor(vT.y);vec3 t=mix(cell(n,at),cell(n+1.,at),fract(vT.y));t*=t;
  float edge=(1.-smoothstep(.45,1.,abs(u.x)))*(1.-smoothstep(.72,1.,u.y));
  if(k<.5){edge*=smoothstep(.02,.24,u.y);float cut=.02+u.y*.36,e=max(0.,t.r-cut)/(1.-cut)*(.4+t.g*2.4)*edge*(1.-u.y*.45);/* worn away with height: tongues, not a wall */vec3 c=1.-exp(-e*vec3(3.8,.68,.07)*(1.+heat*.5));// thin fire is deep red, thick fire goes to gold
   o=vec4(c,c.r*.30)*g;}
  else{float m=t.b*(1.-smoothstep(.70,.98,abs(u.x)))*(1.-smoothstep(.45,.98,u.y))*(.45+.55*smoothstep(0.,.3,u.y))*.72*g;o=vec4(mix(vec3(.62,.30,.16),vec3(.50,.48,.47),smoothstep(0.,.25,u.y))*m,m*.7);}}
 else if(k<2.5){float r=dot(u,u);o.rgb=vC.rgb*exp(-r*7.)*g*.8+vec3(1.,.8,.45)*exp(-r*30.)*g*1.2;o.rgb*=1.-smoothstep(.8,1.,r);}
 else{float r=dot(u,u),a=exp(-r*4.2)*(1.-smoothstep(.75,1.,r))*g;o.rgb=vec3(1.,.20,.03)*a*.13;}
 gl_FragColor=o;}`;
function flames369(B,scene,root,renderGroup){
 const P=[],D=[],T=[],I=[],S=1/1112,at=(x,y,side=0)=>[side,(324.6-y)*S,(x-52)*S-.8445];let seed=369;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const put=(p,size,kind,tint,f=rnd())=>{const n=P.length/3;for(let i=0;i<4;i++){P.push(...p);D.push(i,size,kind,f);T.push(...tint);}I.push(n,n+1,n+2,n+2,n+1,n+3);};
 const ember=(x0,x1,y0,y1,n)=>{for(let i=0;i<n;i++)put(at(x0+rnd()*(x1-x0),y0+rnd()*(y1-y0),(rnd()-.5)*.05),.0017+rnd()*rnd()*.0034,2,rnd()<.3?[1,.62,.2,0]:[1,.26,.05,0]);};
 // Level 1 draws the first part: a quiet glow and a few embers. Level 2 adds the fire and the smoke. Low draws fewer of both.
 for(const [x,y,r] of FLAMES369.under.slice(0,5))put(at(x,y-12),r*.0013,3,[1,.3,.05,0]);ember(430,1260,300,420,14);const calm=I.length;
 const sheet=(kind,lean)=>([x,y,h,w])=>put(at(x,y),h*.001,kind,[rnd()*(1-w),w,lean,0]),fire=sheet(0,.20),smoke=([x,y,h,n])=>put(at(x,y),h*.001,1,[n/3,1/3,.10,0]),F=FLAMES369.fire,M=FLAMES369.smoke;
 smoke(M[0]);F.slice(0,5).forEach(fire);const low=I.length;
 M.slice(1).forEach(smoke);F.slice(5).forEach(fire);
 for(const [x,y,r] of FLAMES369.under)put(at(x+14,y-8),r*.0012,3,[1,.3,.05,0]);ember(280,1290,250,330,46);ember(560,1240,360,430,20);
 const mesh=new B.Mesh('ember glow',scene),buf=(k,a,n)=>mesh.setVerticesData(k,new Float32Array(a),false,n);buf('position',P,3);buf('data',D,4);buf('tint',T,4);mesh.setIndices(I);mesh.parent=root;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.renderingGroupId=renderGroup;
 const mat=mesh.material=new B.ShaderMaterial('ember glow',scene,{vertexSource:FLAME369_VS,fragmentSource:FLAME369_FS},{attributes:['position','data','tint'],uniforms:['world','view','projection','time','gain','heat'],samplers:['sheet'],needAlphaBlending:true});
 mat.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;mat.backFaceCulling=false;mat.disableDepthWrite=true;const all=I.length;mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());
 let film=null;const load=lo=>{film=new B.Texture('assets/textures/weapons_v370/hell_fire'+(lo?'_lo':'')+'.webp',scene,true,true,B.Texture.BILINEAR_SAMPLINGMODE);film.wrapU=film.wrapV=0;mat.setTexture('sheet',film);};
 return {mesh,fade:1,update(t,quality,boost,still,base){const g=this.fade;if(!base&&!film)load(quality==='low');mesh.setEnabled(g>.02);mesh.subMeshes[0].indexCount=base?calm:quality==='low'?low:all;mat.setFloat('time',still?3.7:t%2000);mat.setFloat('heat',boost);mat.setFloat('gain',g);},dispose(){film?.dispose();mat.dispose();mesh.dispose();}};
}
// STG SOLSTICE (tools/solstice_v370). Level 1: the warm light of the bulbs and a little snow. From level 2 on the owner's second picture: ribbons of
// golden glitter wound round the gun, golden snowflakes on them, frost smoke over the ice, sparks and snow. One mesh of camera-facing pieces, moved in the shader.
const SOLSTICE370={
 bulbs:[[0.0081,0.0163,-0.5061],[0.01,0.0275,-0.4041],[0.0149,0.0216,-0.3031],[0.0194,0.0175,-0.2116],[0.0116,0.0292,-0.0637],[0.0145,0.0016,-0.0089],[-0.0089,0.0021,-0.5494],[-0.0025,0.0236,-0.526],[-0.0054,0.0018,-0.4857],[-0.0112,0.0261,-0.4545],[-0.0031,0.054,-0.4201],[-0.0061,-0.0038,-0.3885],[-0.0152,0.0293,-0.3583],[-0.0016,0.054,-0.3262],[-0.0051,-0.0074,-0.2782],[-0.0166,0.0228,-0.2565],[-0.0019,0.0539,-0.2287],[-0.0028,-0.0142,-0.1974],[-0.0218,0.0176,-0.1509],[-0.0047,0.0583,-0.1032],[-0.0016,-0.0027,0.0181],[-0.014,0.0329,0.0433],[-0.002,0.0564,0.0637]],
 // the ribbons where they pass in front of the gun, px of the picture (2508 to the metre); the first six are one, the others close behind stock, grip and magazine
 ribbons:[[[180,238],[186,256],[193,268],[205,255],[222,232],[240,215],[254,211],[275,216],[290,224]],[[318,262],[335,274],[355,280],[375,274],[400,250],[420,222],[434,206],[455,180],[480,150],[500,137],[517,134],[535,140],[552,150]],[[570,272],[583,286],[597,292],[615,286],[640,255],[667,207],[690,165],[710,142],[735,135],[751,133],[770,140],[778,146]],[[845,286],[860,296],[875,297],[895,280],[910,255],[922,224],[945,185],[965,152],[980,140],[999,136],[1015,143],[1022,155]],[[1052,302],[1065,314],[1081,318],[1105,315],[1145,290],[1175,255],[1197,222],[1225,185],[1262,135],[1290,123],[1315,121],[1335,130],[1341,138]],[[1617,283],[1650,247],[1681,186],[1695,155],[1710,138],[1728,130],[1742,138]],[[1938,335],[1940,352],[1950,368],[1965,373],[1990,366],[2025,335],[2050,302],[2080,255],[2100,215],[2111,185],[2106,165],[2095,158],[2070,165],[2040,192]],[[2112,402],[2122,430],[2150,448],[2190,435],[2220,410],[2250,378],[2278,345],[2286,335]],[[2318,198],[2350,178],[2375,170],[2388,182],[2386,205],[2376,235]],[[1750,445],[1785,434],[1808,440],[1815,462],[1800,490],[1770,513],[1730,535],[1690,555],[1655,567],[1632,562],[1628,545],[1645,522],[1668,512]],[[1298,575],[1312,600],[1313,625],[1290,655],[1255,674],[1215,690],[1170,700],[1120,700],[1080,702],[1050,715],[1040,740],[1050,765]]],
 flakes:[[193,268],[254,211],[355,280],[517,134],[597,292],[751,133],[875,297],[999,136],[1081,318],[1315,121],[1681,186],[1728,130]],
 wisps:[[455,146,60,2],[742,138,78,0],[1500,130,60,1],[1625,132,104,0]]
};
const SOLSTICE370_VS=`precision highp float;attribute vec3 position,axis;attribute vec4 data,tint;uniform mat4 world,view,projection;uniform float time,heat;varying vec4 vP;varying vec4 vC;varying vec2 vT;
void main(){float kind=data.z,c=data.x,s=data.y,f=data.w;vec3 o=(world*vec4(position,1.)).xyz;float m=length(world[1].xyz),b=1.,w=s*m,h=w;vec2 q=vec2(mod(c,2.)<.5?-1.:1.,c>1.5?1.:-1.);vT=vec2(0.);vec4 e;
 if(kind<.5){e=view*vec4(o,1.);vec3 n=cross((view*world*vec4(axis,0.)).xyz,e.xyz);e.xyz+=n/max(length(n),1e-6)*c*max(w,abs(e.z)*.004);q=vec2(c,tint.w);b=.62+.5*pow(.5+.5*sin(tint.w*21.-time*2.6),3.)+heat*.8;}
 else{
  if(kind<1.5){float r=fract(time*(.10+.12*fract(f*13.))+f);o+=vec3(sin(time*1.1+f*50.)*.012,(r-.4)*(.03+.05*f),cos(time*.9+f*70.)*.012)*m;b=smoothstep(0.,.15,r)*(1.-r)*(.6+.4*sin(time*9.+f*90.))*(1.+heat);}
  else if(kind<2.5)b=.72+.28*sin(time*1.6+f*40.)+heat*.6;
  else if(kind<3.5){float r=fract(time*(.05+.06*fract(f*13.))+f);o+=vec3(sin(time*.7+f*50.)*.02,(.5-r)*.13,cos(time*.6+f*70.)*.02)*m;b=smoothstep(0.,.2,r)*smoothstep(1.,.75,r);}
  else if(kind<4.5){q.y=q.y*.5+.5;h*=1.+heat*.3;w=h*.4167;vT=vec2((f+.5+.5*q.x)/3.,time*15.+f*17.);}
  else b=.86+.14*sin(time*(1.3+f)+f*20.)+heat*.5;
  e=view*vec4(o,1.);vec2 up=(view*vec4(0.,1.,0.,0.)).xy;float l=length(up);up=l>.05?up/l:vec2(0.,1.);if(kind>1.5&&kind<3.5){float a=kind<2.5?.2*sin(time*.5+f*9.):time*.5+f*6.;up=mat2(cos(a),sin(a),-sin(a),cos(a))*up;}
  e.xy+=vec2(up.y,-up.x)*q.x*w+up*q.y*h;if(kind>1.5)e.xyz*=1.-.006*m/length(e.xyz);}
 gl_Position=projection*e;vP=vec4(q,kind,f);vC=vec4(tint.rgb,b*smoothstep(.26,.50,abs(e.z)));}`;
const SOLSTICE370_FS=`precision highp float;varying vec4 vP;varying vec4 vC;varying vec2 vT;uniform float gain,time;uniform sampler2D sheet;
vec3 cell(float n,vec2 u){n=mod(n,48.);return texture2D(sheet,vec2((mod(n,4.)+u.x)*.25,1.-(floor(n*.25)+1.-u.y)/12.)).rgb;}
void main(){vec2 u=vP.xy;float k=vP.z,g=vC.a*gain,r=dot(u,u);vec4 o=vec4(0.);
 if(k<.5){float y=u.x,s=u.y,a=y-.10*sin(s*34.),d=y+.22+.10*sin(s*27.+1.),l=exp(-a*a*260.)*.95+exp(-d*d*420.)*.5+exp(-y*y*7.)*.13;
  vec2 q=vec2(s*330.,y*5.),n=floor(q);float z=fract(sin(dot(n,vec2(12.98,78.23)))*43758.5),t=max(0.,1.-2.2*length(fract(q)-.5));l+=t*t*step(.52,z)*(.5+.5*sin(time*4.+z*80.))*exp(-y*y*2.6)*2.;
  o.rgb=(vC.rgb*l+vec3(1.,.86,.62)*max(0.,l-.55))*g*(1.-smoothstep(.8,1.,abs(y)));}
 else if(k<1.5)o.rgb=(vC.rgb*exp(-r*7.)+vec3(1.,.9,.7)*exp(-r*40.))*g*(1.-smoothstep(.8,1.,r));
 else if(k<3.5){float a=abs(mod(atan(u.y,u.x)+.5236,1.0472)-.5236),l=sqrt(r);vec2 p=l*vec2(cos(a),sin(a));float t=abs(p.y),v=smoothstep(.075,.03,t);for(float i=.36;i<.8;i+=.25)v=max(v,smoothstep(.065,.025,abs(t-(p.x-i)*1.3))*step(i,p.x)*step(p.x,i+.17));v*=1.-smoothstep(.88,.96,l);
  o.rgb=vC.rgb*(v+(k<2.5?exp(-r*5.)*.38*(1.-smoothstep(.6,1.,r)):0.))*g;}
 else if(k<4.5){vec2 at=vec2(clamp(vT.x,.004,.996),clamp(u.y,.012,.988));float n=floor(vT.y);float t=mix(cell(n,at).b,cell(n+1.,at).b,fract(vT.y));t*=t*(1.-smoothstep(.70,.98,abs(u.x)))*(1.-smoothstep(.45,.98,u.y))*(.3+.7*smoothstep(0.,.25,u.y))*.62*g;o=vec4(vec3(.60,.70,.80)*t,t*.55);}
 else o.rgb=vC.rgb*(exp(-r*4.5)*.42+exp(-r*26.)*.5)*(1.-smoothstep(.75,1.,r))*g;
 gl_FragColor=o;}`;
function solstice370(B,scene,root,renderGroup){
 const P=[],A=[],D=[],T=[],I=[],at=(x,y,side=0)=>[side,.0125-(y-242)/2508,(x-1280)/2508-.1155],gold=[1,.62,.24],R=SOLSTICE370.ribbons;let seed=370;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const put=(p,size,kind,tint,f=rnd())=>{const n=P.length/3;for(let i=0;i<4;i++){P.push(...p);A.push(0,0,1);D.push(i,size,kind,f);T.push(...tint,0);}I.push(n,n+1,n+2,n+2,n+1,n+3);};
 const dust=(n,x0,x1,y0,y1,kind,size,tint)=>{for(let i=0;i<n;i++)put(at(x0+rnd()*(x1-x0),y0+rnd()*(y1-y0),(rnd()-.6)*.09),size*(.5+rnd()),kind,tint);};
 // px points in front of the gun, then the same ribbon behind it
 const wind=(pts,size)=>{const n=pts.length;let s=0;pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],u=b.map((v,k)=>v-a[k]),j=P.length/3;if(i)s+=Math.hypot(...p.map((v,k)=>v-pts[i-1][k]));for(const y of [-1,1]){P.push(...p);A.push(...u);D.push(y,size,0,0);T.push(...gold,s);}if(i)I.push(j-2,j-1,j,j,j-1,j+1);});};
 const front=(l,w)=>l.map(([x,y],i)=>at(x,y,-w*(.35+.65*Math.sin(i/(l.length-1)*Math.PI)))),behind=(a,b,w,drop=0)=>[1,2,3,4,5].map(i=>{const t=i/6,k=t*t*(3-2*t);return [w*Math.sin(t*Math.PI)-.35*w*Math.cos(t*Math.PI),a[1]+(b[1]-a[1])*k-drop*Math.sin(t*Math.PI),a[2]+(b[2]-a[2])*t];});
 const smooth=p=>p.flatMap((b,i)=>{const n=p.length,a=p[Math.max(0,i-1)],c=p[Math.min(n-1,i+1)],d=p[Math.min(n-1,i+2)];return i===n-1?[b]:[0,1/3,2/3].map(t=>b.map((v,k)=>.5*(2*v+(c[k]-a[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+(3*v-a[k]-3*c[k]+d[k])*t*t*t)));});
 for(const p of SOLSTICE370.bulbs)put(p,.0135,5,[1,.50,.12]);dust(10,120,1900,60,330,3,.0021,[.75,.85,1]);const calm=I.length;
 const long=[];R.slice(0,6).forEach((l,i)=>{const f=front(l,.026);if(i)long.push(...behind(long.at(-1),f[0],.026));long.push(...f);});wind(smooth(long),.0062);
 R.slice(6).forEach((l,i)=>{const w=[.034,.034,.030,.030,.030][i],f=front(l,w);wind(smooth([...f,...behind(f.at(-1),f[0],w),f[0]]),.0078);});
 for(const [x,y] of SOLSTICE370.flakes)put(at(x,y,-.024),.0080,2,[1,.66,.24]);put(at(1569,235,-.034),.022,5,[.45,.80,1]);dust(26,150,2350,60,560,1,.0024,gold);const low=I.length;
 for(const [x,y,h,n] of SOLSTICE370.wisps)put(at(x,y),h*.001,4,[1,1,1],n);dust(16,120,2450,20,600,3,.0040,[.70,.82,1]);dust(60,150,2400,40,620,1,.0021,gold);
 const mesh=new B.Mesh('solstice glow',scene),buf=(k,a,n)=>mesh.setVerticesData(k,new Float32Array(a),false,n);buf('position',P,3);buf('axis',A,3);buf('data',D,4);buf('tint',T,4);mesh.setIndices(I);mesh.parent=root;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.renderingGroupId=renderGroup;
 const mat=mesh.material=new B.ShaderMaterial('solstice glow',scene,{vertexSource:SOLSTICE370_VS,fragmentSource:SOLSTICE370_FS},{attributes:['position','axis','data','tint'],uniforms:['world','view','projection','time','gain','heat'],samplers:['sheet'],needAlphaBlending:true});
 mat.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;mat.backFaceCulling=false;mat.disableDepthWrite=true;const all=I.length,sub=mesh.subMeshes[0];sub.setBoundingInfo(mesh.getBoundingInfo());
 // The wisps are the thin smoke of the HELLRIDER's sheet.
 let film=null;const load=()=>{film=new B.Texture('assets/textures/weapons_v370/hell_fire_lo.webp',scene,true,true,B.Texture.BILINEAR_SAMPLINGMODE);film.wrapU=film.wrapV=0;mat.setTexture('sheet',film);};
 return {mesh,fade:1,update(t,quality,boost,still,base){const g=this.fade;if(!film)load();mesh.setEnabled(g>.02);sub.indexStart=base?0:calm;sub.indexCount=(base?calm:quality==='low'?low:all)-sub.indexStart;mat.setFloat('time',still?3.7:t%2000);mat.setFloat('heat',boost);mat.setFloat('gain',g);},dispose(){film?.dispose();mat.dispose();mesh.dispose();}};
}
// Weapon-local visuals; never enable HDR or offscreen effects.
async function buildWeaponVisuals(B,scene,rig,base,weapon,sockets,config,skin,asset,{safe=false,renderGroup=1,fit=null,lite=false}={}){
 const root=new B.TransformNode('loadout visuals',scene);root.parent=rig;
 const fitScale=Number.isFinite(fit?.scale)?fit.scale:1,fitPos=fit?.pos||[0,0,0];
 const fitPoint=p=>p?.map((v,i)=>v*fitScale+fitPos[i])||null;
 const fitBounds=b=>b?b.map(p=>fitPoint(p)):null;
 const owned=[],loaded=[],surfaces=[],animated=[],cache=new Map(),registered=new Set(),reflective=new Set();let lastProbe=undefined;let tex=null,camo=null,normal=null,gripNormal=null,laser=null,charm=null,boost=0;let dead=false;
 const V=(...a)=>new B.Vector3(...a),C=(...a)=>new B.Color3(...a);
 const sock=(name,fallback)=>sockets[name]||fallback;
 function own(x){owned.push(x);return x;}
 function groupMesh(m){m.renderingGroupId=renderGroup;m.isPickable=false;m.receiveShadows=false;if(!registered.has(m)){registered.add(m);surfaces.push(m);}return m;}
 function material(n,color,role='frame'){const m=own(new B.PBRMaterial('hof_'+role+' '+n,scene));m.albedoColor=C(...color);m.metallic=.5;m.roughness=.4;m.maxSimultaneousLights=3;return m;}
 let metal=null;const getMetal=()=>metal||(metal=material('attachment finish',[.018,.02,.023]));
 function box(n,size,pos){const m=groupMesh(B.MeshBuilder.CreateBox(n,{width:size[0],height:size[1],depth:size[2]},scene));m.parent=root;m.position.set(...pos);m.material=getMetal();return m;}
 function prepare(m){if(!m.getTotalVertices?.())return;groupMesh(m);if(tex&&!camoProtected(m,null)&&!m.isVerticesDataPresent?.('uv')){const pos=m.getVerticesData?.('position');if(pos?.length)m.setVerticesData('uv',camoUV(pos));}const original=m.material||((tex||camo)&&!camoProtected(m,null)?getMetal():null);if(!original)return;const tune=src=>{if(!src||camoProtected(m,src))return src;const role=F370.roleOf(src);const uv=!!m.isVerticesDataPresent?.('uv');const cacheKey=src.uniqueId===undefined?null:src.uniqueId+':'+uv;if(cacheKey!==null&&cache.has(cacheKey))return cache.get(cacheKey);const clone=src.clone(role?'hof_'+role+' finish':'weapon finish');if(!clone)return src;/* a cloned material clones its textures, and those keep the old gun's pictures in GPU memory */for(const t of clone.getActiveTextures?.()||[])if(!t.isRenderTarget)own(t);const mat=own(clone);if(role&&'roughness'in mat){const r=F370.applyRole(B,scene,mat,role,m,{safe});if(camo&&!camo.native&&r?.camo)camo.attach(mat);else if(tex&&uv&&r?.camo){if('albedoTexture'in mat){mat.albedoTexture=tex;mat.albedoColor=C(1,1,1);}else if('diffuseTexture'in mat){mat.diffuseTexture=tex;mat.diffuseColor=C(1,1,1);}if(!safe){mat.emissiveTexture=tex;mat.emissiveColor=C(.095,.095,.095);animated.push(mat);}}if(r&&r.metal>.3&&!r.glass)reflective.add(mat);if(cacheKey!==null)cache.set(cacheKey,mat);return mat;}if('roughness'in mat){if(typeof mat.roughness==='number')mat.roughness=Math.max(.3,Math.min(.85,mat.roughness));if(!mat.reflectionTexture&&typeof mat.metallic==='number')mat.metallic=Math.min(.38,mat.metallic);mat.maxSimultaneousLights=3;}if('specularPower'in mat)mat.specularPower=64;if(normal&&'bumpTexture'in mat&&!mat.bumpTexture&&m.isVerticesDataPresent?.('uv'))mat.bumpTexture=normal;/* an attachment in its own look keeps it under any camo */const own371=/^kit /.test(src.name||'');if(own371&&lite){/* weak devices: colour and glow only */mat.bumpTexture=mat.metallicTexture=null;mat.metallic=.3;mat.roughness=.42;}if(camo&&'roughness'in mat){if(!own371||camo.native&&!lite)camo.attach(mat,{legacy:true,kit:own371});}else if(tex&&uv&&!own371){if('albedoTexture'in mat){mat.albedoTexture=tex;mat.albedoColor=C(1,1,1);mat.roughness=.40;mat.metallic=.22;mat.specularColor=C(.72,.78,.90);mat.specularPower=96;mat.environmentIntensity=.62;if(normal&&!mat.bumpTexture)mat.bumpTexture=normal;}else if('diffuseTexture'in mat){mat.diffuseTexture=tex;mat.diffuseColor=C(1,1,1);}if(!safe){mat.emissiveTexture=tex;mat.emissiveColor=C(.095,.095,.095);animated.push(mat);}}if('roughness'in mat){const f=modules['polish174.js'].finish(mat.roughness,mat.metallic,!!(tex&&uv));mat.roughness=f.roughness;mat.metallic=f.metallic;if(f.reflect){mat.environmentIntensity=f.environment;reflective.add(mat);}}if(cacheKey!==null)cache.set(cacheKey,mat);return mat;};if(original.subMaterials){const multi=own(new B.MultiMaterial('weapon finishes',scene));multi.subMaterials=original.subMaterials.map(tune);m.material=multi;}else m.material=tune(original);}
 function dispose(){if(dead)return;dead=true;for(const a of loaded)a.dispose();root.dispose(false,false);for(const a of owned.reverse())a.dispose?.(false,false);tex?.dispose();normal?.dispose();gripNormal?.dispose();key?.dispose();studioKey?.dispose();studioRim?.dispose();}
 let key=null,studioKey=null,studioRim=null;try{
 if(skin?.look&&skin.file){camo=F370.createCamo(B,scene,rig,skin,{safe});}else if(!skin?.file&&weapon.paint&&!safe){camo=F370.createCamo(B,scene,rig,{...weapon.paint,native:true});}else if(skin?.file){tex=new B.Texture(skin.file,scene);tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;}if(!safe){normal=new B.Texture('assets/textures/alpha07/weapon_micro_normal.webp',scene);normal.level=.24;normal.uScale=normal.vScale=4;}
 for(const m of base.a.meshes)if(m.getTotalVertices?.())groupMesh(m);
 const add=async(file,point,scale=1)=>{const a=await asset(file,root);loaded.push(a);a.root.position.set(...point);a.root.scaling.setAll(scale);for(const m of a.a.meshes)if(m.getTotalVertices?.()){groupMesh(m);}return a;};
 // Magazine attachments replace the model's own magazine mesh: its vertices give the well (top), the axis and the
 // footprint for the v370 magazine, then it is hidden. Models without a separate magazine show no extra part.
 function stockMagazine(){
  const inv=B.Matrix.Invert(rig.computeWorldMatrix(true)),v=new B.Vector3(),pts=[];
  const take=(m,pos)=>{const M=m.computeWorldMatrix(true).multiply(inv);for(let i=0;i<pos.length/3;i++){B.Vector3.TransformCoordinatesFromFloatsToRef(pos[3*i],pos[3*i+1],pos[3*i+2],M,v);pts.push([v.x,v.y,v.z]);}};
  const named=base.a.meshes.filter(m=>m.getTotalVertices?.()&&/magazine|default_mag/i.test(m.name||''));
  for(const m of named){const pos=m.getVerticesData('position');if(pos)take(m,pos);m.setEnabled(false);}
  if(pts.length<4)return null;
  let hi=-1e9,lo=1e9;for(const p of pts){hi=Math.max(hi,p[1]);lo=Math.min(lo,p[1]);}
  const mean=f=>{const s=[0,0,0];let c=0;for(const p of pts)if(f(p)){s[0]+=p[0];s[1]+=p[1];s[2]+=p[2];c++;}return s.map(x=>x/Math.max(1,c));};
  const top=mean(p=>p[1]>hi-.012),bot=mean(p=>p[1]<lo+.02),dy=bot[1]-top[1],dz=bot[2]-top[2],len=Math.hypot(dy,dz)||.12;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);if(p[1]>hi-.03){z0=Math.min(z0,p[2]);z1=Math.max(z1,p[2]);}}
  return {top:[(x0+x1)/2,top[1],top[2]],axis:[0,dy/len,dz/len],len,width:x1-x0,depth:(z1-z0)*Math.abs(dy/len)};
 }
 // A rear grip is a covering on the weapon's own grip: the model's surface inside the outline, cut clean at its edges.
 function gripWrap(outline){
  const inv=B.Matrix.Invert(rig.computeWorldMatrix(true)),v=new B.Vector3(),pos=[],nor=[],uv=[],idx=[],zs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]),z0=Math.min(...zs),z1=Math.max(...zs),y0=Math.min(...ys),y1=Math.max(...ys);
  for(const m of base.a.meshes){const P=m.getTotalVertices?.()&&m.isEnabled(false)&&m.getVerticesData('position'),N=P&&m.getVerticesData('normal'),I=N&&m.getIndices();if(!I)continue;
   const M=m.computeWorldMatrix(true).multiply(inv),Q=new Float32Array(P.length);
   for(let i=0;i<P.length;i+=3){B.Vector3.TransformCoordinatesFromFloatsToRef(P[i],P[i+1],P[i+2],M,v);Q[i]=v.x;Q[i+1]=v.y;Q[i+2]=v.z;}
   const at=i=>{B.Vector3.TransformNormalFromFloatsToRef(N[3*i],N[3*i+1],N[3*i+2],M,v);v.normalize();return [Q[3*i],Q[3*i+1],Q[3*i+2],v.x,v.y,v.z];};
   const misses=(t,k,lo,hi)=>{const a=Q[3*I[t]+k],b=Q[3*I[t+1]+k],c=Q[3*I[t+2]+k];return a<lo&&b<lo&&c<lo||a>hi&&b>hi&&c>hi;};
   for(let t=0;t<I.length;t+=3){if(misses(t,2,z0,z1)||misses(t,1,y0,y1))continue;let poly=[at(I[t]),at(I[t+1]),at(I[t+2])];
    for(let e=0;e<outline.length&&poly.length;e++){const [az,ay]=outline[e],[bz,by]=outline[(e+1)%outline.length],side=p=>(bz-az)*(p[1]-ay)-(by-ay)*(p[2]-az),cut=[];
     poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length],a=side(p),b=side(q);if(a>=0)cut.push(p);if(a>=0!==b>=0)cut.push(p.map((x,k)=>x+(q[k]-x)*a/(a-b)));});poly=cut;}
    if(poly.length<3)continue;const first=pos.length/3,flat=Math.abs(poly[0][3])<.5;
    for(const p of poly){pos.push(p[0],p[1],p[2]);nor.push(p[3],p[4],p[5]);uv.push((flat?p[0]:p[2])*11,p[1]*11);}
    for(let i=2;i<poly.length;i++)idx.push(first,first+i-1,first+i);}}
  if(!idx.length)return null;
  const mesh=groupMesh(new B.Mesh('rear grip wrap',scene)),d=new B.VertexData();Object.assign(d,{positions:pos,normals:nor,uvs:uv,indices:idx});d.applyToMesh(mesh);mesh.parent=root;return mesh;
 }
 // An attachment in the weapon's own look (tools/kits_v371) has the same shape, sockets and sight line as the plain one.
 const worn=part=>!!kit371[weapon.id]?.includes(part),parts371='assets/models/attachments/'+(worn('parts')?weapon.wheel:'v370')+'/att_',optics371=worn('optic')?'assets/models/attachments/'+weapon.wheel+'/':'assets/models/optics/v370/';
 const muzzle=sock('muzzle',[0,0,-.5]).slice();let tip=muzzle.slice();
 const opticFile=OPTIC_FILES[config.optic];
 let sight=null,lensHole=null,pumpGrip=null;const bare=new Set(root.getChildren());
 if(opticFile){for(const m of base.a.meshes)if(/_irons/.test(m.name||''))m.setEnabled(false);const point=sock('optic',[0,.05,-.15]).slice();point[1]-=.001;const opticKey=opticFile.replace('.glb',''),lift=sockets.opticLift?.[opticKey]||0;const opticScale=opticDisplayScale(config.optic,sockets.bounds);if(OPTIC_RISER.has(weapon.id)){const rail=.0084*opticScale,riser=await add(optics371+(['optic_6x','sniper_8x'].includes(config.optic)?'mount_long.glb':'mount_short.glb'),[point[0],point[1]+lift+rail,point[2]],opticScale);const foot=riser.a.meshes.find(m=>/mount base/.test(m.name||''));if(foot)foot.scaling.y=Math.max(.15,(lift+.003)/opticScale/.02);point[1]+=lift+rail;}else if(lift>0){box('visual optic mount',[.028,lift+.002,.053],[point[0],point[1]+lift/2,point[2]]);point[1]+=lift;}const opticModel=await add(optics371+opticFile,point,opticScale);const g=OPTIC_GEOMETRY[opticKey];if(g){sight={center:[point[0],point[1]+g.centerY*opticScale,point[2]+g.rearZ*opticScale],clearHeight:g.clearHeight*opticScale,magnified:!['red_dot','holo','optic_3x'].includes(config.optic),cross:config.optic==='optic_3x',optic:config.optic,reticles:opticModel.a.meshes.filter(m=>/^hof_emit/.test(m.material?.name||''))};
  // Looking through the tube shows the world, not the gun's own barrel: this disc puts the depth in the opening back to the horizon.
  if(sight.cross&&scene.getEngine()._gl?.depthRange){const hole=lensHole=B.MeshBuilder.CreateDisc('scope opening',{radius:sight.clearHeight*.5,tessellation:40,sideOrientation:B.Mesh.DOUBLESIDE},scene);hole.parent=root;hole.position.set(...sight.center);hole.isPickable=false;hole.isVisible=false;const m=hole.material=own(new B.StandardMaterial('scope opening',scene));m.disableLighting=true;m.disableColorWrite=true;m.depthFunction=B.Constants.ALWAYS;}}}
 else {const p=sock('optic',[0,.05,-.15]),iron=IRON_SIGHTS[weapon.id]||[p[0],p[1]+.014,p[2]+.05,p[1]+.014,p[2]-.4];
  sight={center:iron.slice(0,3),pitch:Math.atan2(iron[1]-iron[3],iron[2]-iron[4]),magnified:false,iron:true,pistol:weapon.cat==='pistol'};
  // The HB-300 model carries an empty reflex housing: light a dot in it.
  if(weapon.id==='honey_badger')Object.assign(sight,{iron:false,optic:'red_dot',clearHeight:.026});}
 if(config.muzzle!=='none'){const mount=muzzle.slice();mount[2]+=.006;await add(parts371+config.muzzle+'.glb',mount);tip=mount.slice();tip[2]-={monolithic:.176,compensator:.08,muzzle_brake:.072}[config.muzzle]||0;}
 let support=sock('forend',[0,-.04,-.28]).slice(),magRoot=null;
 if(config.underbarrel!=='none'){const point=sock('under',[0,-.04,-.28]).slice();point[1]+=.002;const underAdjust={vert_grip:[0,.005,-.004],stubby_grip:[0,.004,-.006],angled_grip:[0,.004,-.008],bipod:[0,.007,-.012]}[config.underbarrel]||[0,0,0];point[0]+=underAdjust[0];point[1]+=underAdjust[1];point[2]+=underAdjust[2];pumpGrip=await add(parts371+config.underbarrel+'.glb',point);const drop={vert_grip:.055,stubby_grip:.033,angled_grip:.027,bipod:.02}[config.underbarrel];if(drop)support=[point[0]-.009,point[1]-drop,point[2]+.006];}
 if(config.laser!=='none'){const p=sock('laser',[.025,.02,-.3]);try{await add(parts371+'peq_laser.glb',p);}catch(error){console.warn('Laser housing fallback',error);box('laser housing',[.034,.026,.073],[p[0]+.016,p[1],p[2]-.003]);}const l=groupMesh(B.MeshBuilder.CreateSphere('laser emitter',{diameter:.0078,segments:8},scene));l.parent=root;l.position.set(p[0]+.019,p[1],p[2]-.0446);const m=own(new B.StandardMaterial('laser diode',scene));m.disableLighting=true;m.emissiveColor=config.laser==='red_laser'?C(1,.14,.08):C(.12,1,.28);l.material=m;laser=l;}
 // Attachments that ride on a moving part: on guns that open in the middle all of them swing down with the barrels, a grip under a pump slides with it.
 const rides=['double_barrel','over_under'].includes(weapon.id)?{barrels:root.getChildren().filter(n=>!bare.has(n))}:weapon.pumpAction&&pumpGrip?{pump:[pumpGrip.root]}:{};
 if(config.mag!=='none'){const stock=stockMagazine();if(stock){const m=await add(parts371+config.mag+'.glb',stock.top);magRoot=m.root;m.root.rotation.x=Math.atan2(-stock.axis[2],-stock.axis[1]);const sx=Math.max(.7,Math.min(1.6,stock.width/.022)),sz=Math.max(.6,Math.min(1.4,stock.depth/.06));if(config.mag==='drum_mag'){const s=Math.max(.75,Math.min(1.15,(sx+sz)/2));m.root.scaling.set(s,s,s);}else m.root.scaling.set(sx,stock.len*(config.mag==='ext_mag'?1.38/.2:1/.15),sz);}}
 if(config.charm!=='none'){const p=sock('charm',[.026,.024,-.14]);charm=await add('assets/models/charms/'+config.charm+'_v355.glb',p,config.charm==='charm_stardrop'?2.1:1.35);}
 // One final material pass includes base meshes, loaded attachments, and all generated children.
 // Effects outside the weapon visual hierarchy are never touched.
 for(const m of root.getChildMeshes?.(false)||[])if(m.getTotalVertices?.())groupMesh(m);
 for(const m of surfaces)prepare(m);
 const wrapLook={rubber_grip:[[.026,.028,.031],.92],stippled_grip:[[.085,.058,.035],.78],quickdraw_grip:[[.115,.125,.15],.57]}[config.grip],wrapDye=worn('parts')&&{astral:[.030,.016,.070],hell:[.026,.014,.010],solstice:[.006,.034,.017]}[weapon.wheel],wrap=wrapLook&&GRIP_WRAPS[weapon.id]?gripWrap(GRIP_WRAPS[weapon.id]):null;
 if(wrap){const m=wrap.material=material('rear grip wrap',wrapDye||wrapLook[0],'grip');m.metallic=0;m.roughness=wrapLook[1];m.backFaceCulling=false;m.zOffset=-1;m.bumpTexture=gripNormal=new B.Texture('assets/textures/alpha138/'+config.grip+'_normal.png',scene);gripNormal.level=1.15;gripNormal.uScale=gripNormal.vScale=2;}
 if(!safe&&surfaces.length){key=new B.DirectionalLight('weapon-only fill',V(.35,-.65,-.65),scene);key.diffuse=C(1,.97,.92);key.specular=C(.84,.86,.90);key.intensity=.70;key.includedOnlyMeshes=surfaces;}
 const orbit=safe?null:weapon.id==='a5_astral'?own(orbits348(B,scene,root,renderGroup)):weapon.id==='hellrider'?own(flames369(B,scene,root,renderGroup)):weapon.id==='stg_solstice'?own(solstice370(B,scene,root,renderGroup)):null,grown=base.a.meshes.filter(m=>/_advanced$/.test(m.name||''));/* parts a gun only has from level 2 on */
 const setStudio=on=>{if(safe||!surfaces.length||!!studioKey===on&&(!studioKey||studioKey.isEnabled()===on))return;if(on&&!studioKey){studioKey=new B.DirectionalLight('weapon studio key',V(.42,-.56,-.71),scene);studioKey.diffuse=C(1,.95,.88);studioKey.specular=C(1,.98,.95);studioKey.intensity=2.4;studioKey.includedOnlyMeshes=surfaces;studioRim=new B.DirectionalLight('weapon studio rim',V(-.3,-.42,.86),scene);studioRim.diffuse=C(.62,.8,1);studioRim.specular=C(.85,.93,1);studioRim.intensity=3.2;studioRim.includedOnlyMeshes=surfaces;}if(studioKey){studioKey.setEnabled(on);studioRim.setEnabled(on);key?.setEnabled(!on);}};
 const advance=(t,dt,quality,move=0,mode='all',studio=false,still=false)=>{if(dead)return;setStudio(!!studio);const lv=level359[weapon.id],base=lv<2;if(base&&['original','astral'].includes(config.camo))mode='off';if(lv)for(const m of grown)if(m.isEnabled(false)===base)m.setEnabled(!base);if(orbit?.rings&&base)orbit.mesh.setEnabled(false);else orbit?.update(t,quality,Math.max(boost,(camo?.heat||0)*.8),config.camo==='original'&&base?still:mode==='off'||still,base);if(camo){camo.boost=boost;camo.motion=mode;camo.still=still;camo.lowFx=quality==='low';}const probe=!safe&&['high','ultra','epic'].includes(quality)?scene._aegisProbe||null:null;if(probe!==lastProbe){for(const m of reflective){m.reflectionTexture=probe;}lastProbe=probe;}if(key){const at=scene._aegisKey;if(at){key.direction.set(-at.dir[0],-at.dir[1],-at.dir[2]);key.specular.set(...at.color);key.diffuse.set(at.color[0]*.3+.05,at.color[1]*.3+.05,at.color[2]*.3+.05);key.intensity=Math.PI;}else{const intensity=quality==='low'?.64:quality==='medium'?.78:.84;if(key.intensity!==intensity)key.intensity=intensity;}}boost=Math.max(0,boost-dt*1.5);if(tex&&!safe&&quality!=='low'&&mode!=='off'&&(skin?.reactive||mode==='all')){const speed=skin.sp||[.025,.012];const u=speed[0]||.018,v=speed[1]||.012;tex.uOffset=skin.reactive?(t*u)%1:0;tex.vOffset=skin.reactive?(t*v)%1:0;const pulse=modules['vfx173.js'].camoPulse(t,boost,skin.reactive);for(const m of animated)m.emissiveColor.set(pulse,pulse,pulse);}else if(tex){tex.uOffset=tex.vOffset=0;const base=skin?.reactive ? .085 : .045;for(const m of animated)m.emissiveColor.set(base,base,base);}if(charm){charm.root.rotation.z=Math.sin(t*3.2)*(.08+move*.13);charm.root.rotation.x=Math.sin(t*2.1)*.10;}};
 return {root,dispose,advance,orbit,light:meshes=>key?.includedOnlyMeshes.push(...meshes),lit:on=>key?.setEnabled(on),magRoot,rides,onKill(){boost=1;},onShot(){camo?.shot();},tip:fitPoint(tip),tipLocal:[...tip],laser,sight:sight?{...sight,hole:lensHole,center:fitPoint(sight.center)}:null,support:fitPoint(support),grip:fitPoint(sock('grip',[0,-.06,.02])),under:fitPoint(sock('under',[0,-.04,-.28])),bounds:fitBounds(sockets.bounds),fitScale,fitPos:[...fitPos]};
 }catch(e){dispose();throw e;}
}

return {buildWeaponVisuals,camoProtected,GRIP_WRAPS};
})();
modules['graphics.js']=(()=>{
// 3.1 Map selection: ?map= wins; a legacy ?env= link means Harbor; then the lobby's saved choice, then B-Day.
// Node tests have no location: Harbor.
function hofMap300(){if(typeof location==='undefined')return 'harbor';let m=null,q=null;try{q=new URLSearchParams(location.search);m=q.get('map');}catch{}if(!m&&q?.has('env'))return 'harbor';if(!m){try{m=localStorage.getItem('hof.map');}catch{}}return m==='harborwinter'?globalThis.hofWinter?.()?m:'harbor':m==='harbor'?m:'bday';}
// v373 Winter Event: Harbor under snow until the end of January (hofWinter in hof-gate). The rules, the netcode and the menus know
// it by its own id (MAPID373); everything that is the same quay goes on asking MAP300.
const MAPID373=hofMap300(),WINTER373=MAPID373==='harborwinter',MAP300=WINTER373?'harbor':MAPID373,BDAY300=MAP300==='bday';
// Forward-rendered environments. No HDR processing, post-process targets, or WebGPU requirement.
const ENVIRONMENTS={
 night:{hemi:.34,hemiColor:'#a9bdd7',ground:'#2b3541',sun:1.08,sunColor:'#c5d9f4',direction:[-.48,-.61,.63],fog:'#1b2939',density:.0035,lamps:22000,lampsStandard:6.2,exposure:.98},
 dusk:{hemi:.89,hemiColor:'#bac6e0',ground:'#5c4840',sun:1.22,sunColor:'#ffd1a1',direction:[.75,-.6,.5],fog:'#8a7374',density:.0030,lamps:9000,lampsStandard:3.1,exposure:1},
 // 3.0 Harbor Day: hazy midday sun over the quay, image-based fill from the baked sky probe.
 day:BDAY300?
  // B-Day: dusk under heavy cloud, a cold light from over the sea, fires on the horizon.
  {hemi:.62,hemiColor:'#9fb4cd',ground:'#3c3a3c',sun:1.55,sunColor:'#c2d4ea',direction:[.42,-.64,-.64],fog:'#2b323b',density:.0058,lamps:0,lampsStandard:0,exposure:1.35,haze:'#34383f',envIntensity:1.25}
  :{hemi:.46,hemiColor:'#c9d6e2',ground:'#5f5a50',sun:5.5,sunColor:'#fff0dc',direction:[-.378,-.766,.52],fog:'#a3b0b8',density:.0068,lamps:0,lampsStandard:0,exposure:1.02,haze:'#9fabb3',envIntensity:1.05},
 overcast:{hemi:1.1,hemiColor:'#d7e5ed',ground:'#65717a',sun:.78,sunColor:'#e0e7ec',direction:[.4,-1,.35],fog:'#9caeb9',density:.0025,lamps:7000,lampsStandard:2.5,exposure:1},
};
// 1.8.4: four broad crane-mounted floodlight banks remain secondary to moonlight.
// 1.8.4: broad crane-mounted floodlight banks. The fixtures sit under each inward-facing boom,
// with four overlapping ground pools instead of narrow beams aimed from separate poles.
const dockFixtures180=Object.freeze([-1,1].flatMap(z=>[-1,1].map(x=>Object.freeze({
 x:x*19,y:14.35,z:z*44+(z<0?1:-1)*6.2,tx:x*5.2,ty:.055,tz:z*10.5,
 color:'#f1eadc',angle:.96,exponent:1.18,range:72,beamWidth:29
}))));
const craneBeaconPositions180=Object.freeze([-1,1].flatMap(z=>[-1,1].map(x=>Object.freeze([x*19,17.48,z*44+(z<0?1:-1)*13.4]))));
function dockLightDirection180(a){const dx=a.tx-a.x,dy=(a.ty??.16)-a.y,dz=a.tz-a.z,n=Math.hypot(dx,dy,dz)||1;return [dx/n,dy/n,dz/n];}
function dockLightReceivers180(a,index,anchors,targets,mobile){
 const dir=dockLightDirection180(a),cos=Math.cos((a.angle||1.12)*.5+.06),range=a.range||74,limit=mobile?32:48,out=[];
 for(const t of targets||[]){if(!t?.mesh)continue;let nearest=-1,best=Infinity;for(let i=0;i<anchors.length;i++){const d=(t.x-anchors[i].x)**2+(t.z-anchors[i].z)**2;if(d<best){best=d;nearest=i;}}if(nearest!==index)continue;const vx=t.x-a.x,vy=(t.y??0)-a.y,vz=t.z-a.z,d=Math.hypot(vx,vy,vz)||1,dot=(vx*dir[0]+vy*dir[1]+vz*dir[2])/d;if(d<=range&&dot>=cos)out.push({mesh:t.mesh,d});}
 out.sort((a,b)=>a.d-b.d);return out.slice(0,limit).map(v=>v.mesh);
}
function dockLightBudget180(q,mobile,safe){const tier=q==='low'?.68:q==='medium'?.78:q==='high'?.88:q==='ultra'?.96:1;return {enabled:!safe,shadowSize:0,shadowCount:0,lightScale:tier*(mobile?.92:1),receiverLimit:mobile?32:48};}
// A small CPU density lookup derived from the same R/G channels as the sky shader.
const moonCloudField=new Uint8Array([153,163,171,196,153,114,133,159,195,191,187,205,213,224,224,221,224,224,224,216,205,170,151,181,163,147,171,187,198,212,187,161,114,163,151,176,149,128,117,154,184,177,164,182,209,221,221,215,221,224,219,194,159,155,127,130,122,121,180,153,156,135,161,150,114,119,140,159,142,133,125,121,123,144,162,156,204,220,219,220,222,224,214,163,120,110,99,110,47,74,109,121,77,79,147,144,127,122,118,158,130,144,120,147,149,195,185,172,190,210,225,223,224,224,195,138,87,49,84,65,31,33,52,112,92,119,112,142,124,108,135,144,144,131,145,198,215,224,221,220,209,213,213,205,224,211,147,96,90,36,31,30,30,30,30,39,58,103,62,104,137,131,138,146,150,120,153,208,224,224,224,224,204,190,193,203,218,181,129,98,72,33,30,30,30,30,31,39,45,38,40,94,144,150,152,165,167,165,198,220,223,224,224,223,181,138,157,181,221,209,148,71,60,39,31,30,30,30,30,30,30,39,64,129,159,146,176,161,150,183,213,202,222,224,224,224,212,168,178,206,223,225,155,100,97,88,45,30,30,30,30,30,32,41,86,126,145,136,131,139,167,183,207,210,222,224,224,224,224,208,198,224,213,184,148,96,94,58,31,30,30,30,30,30,32,39,45,111,92,104,93,109,115,156,199,178,206,222,224,224,224,222,222,218,197,138,105,69,54,45,30,30,30,30,30,46,36,39,37,91,36,41,31,34,35,103,139,147,168,204,201,221,223,223,221,197,184,129,95,48,41,41,30,30,30,30,32,63,36,30,35,34,30,30,30,35,31,75,91,121,111,127,158,173,219,224,202,175,141,131,93,81,56,39,33,38,32,30,31,34,30,30,30,30,30,30,30,32,32,38,58,65,61,96,143,169,207,202,190,156,178,149,114,119,120,89,48,43,42,30,30,30,32,41,31,30,30,30,30,46,46,48,81,90,69,66,106,130,133,150,211,212,213,174,152,175,164,125,106,78,44,35,31,30,30,45,32,30,30,30,30,34,86,80,81,86,47,55,59,93,101,151,215,223,221,202,171,185,166,149,161,100,35,64,63,33,30,30,31,30,30,30,30,53,92,111,82,124,80,89,92,83,101,117,154,202,187,183,164,140,97,117,132,97,33,36,51,34,30,38,44,30,30,30,30,69,166,129,96,112,123,139,142,95,101,125,173,162,130,127,126,94,72,93,95,45,32,34,49,39,35,43,36,30,30,30,43,119,136,112,121,92,132,167,173,134,93,116,156,143,130,151,111,59,54,42,32,31,30,50,81,42,41,68,71,32,29,30,60,132,148,129,106,116,147,190,200,151,106,114,116,131,142,122,56,46,34,30,30,31,41,79,88,61,50,50,79,33,64,104,99,130,144,153,147,160,186,206,220,177,160,149,134,120,77,43,34,30,33,42,38,33,41,49,66,70,59,109,53,32,106,115,96,102,154,170,169,148,173,206,224,225,203,184,135,119,95,32,30,30,30,31,67,76,35,35,39,35,72,82,81,79,82,141,104,89,115,161,173,173,153,160,201,178,139,130,103,114,87,33,39,36,31,33,49,91,94,79,86,61,97,93,91,42,55,99,80,100,115,155,164,167,159,147,145,113,78,55,48,53,47,42,72,57,38,43,84,126,155,152,150,146,124,85,63,49,100,104,86,83,98,127,157,169,185,172,147,113,75,91,100,113,92,47,82,117,119,123,143,168,210,215,190,158,110,111,127,130,128,92,105,114,113,112,131,152,160,182,163,126,113,155,154,143,71,45,62,126,145,158,165,191,218,209,213,160,132,120,136,140,147,101,90,123,115,94,122,134,142,164,151,152,140,168,168,161,113,55,86,138,131,167,182,222,213,191,158,130,107,97,56,106,92,92,80,111,137,127,90,100,99,119,155,176,193,214,205,195,156,98,119,163,154,154,191,224,212,179,150,61,42,43,42,65,42,81,100,134,171,139,115,117,131,120,174,208,212,213,224,220,200,156,133,142,155,189,220,224,225,195,137,61,54,66,53,43,30,42,80,138,138,134,112,131,151,163,218,223,219,215,224,224,222,210,148,116,148,217,224,224,224,198,187,148,133,110,50,33,32,30,59,134,108,87,79,136,155,162,225,225,224,224,224,224,224,214,183,154,175,219,224,225,225,216,190,182,165,134,97,59,32,37,100,141,107,56,78,148,147,180,211,198,221,224,224,224,224,210,204,211,217,223,225,223,208,187,178,156,180,172,156,72,114,109,133,143,138,102,112,157,168,169,193,207,221,224,224,224,224,222,217,221,224,209,181,200,182,189,175,155,186,204,163,142]);
function sampleMoonCloud(u,v){
 const x=(u-Math.floor(u))*32-.5,y=(v-Math.floor(v))*32-.5,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
 const at=(a,b)=>moonCloudField[((b+32)%32)*32+(a+32)%32]/255;
 return (at(ix,iy)*(1-fx)+at(ix+1,iy)*fx)*(1-fy)+(at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx)*fy;
}
function moonCloudTarget(m,t,storm,steps=6){
 const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k);};
 const px=m.x/(m.y+.30)*.40,pz=m.z/(m.y+.30)*.40;let depth=0;
 for(let i=0;i<steps;i++){const l=(i+.5)/steps,st=t*(1-.24*l),f=sampleMoonCloud(px*(.78+.40*l)+.19*l+.0042*st,pz*(.78+.40*l)-.13*l+.0021*st);depth+=smooth(.24-.06*storm,.66,f)*smooth(0,.42,1-Math.abs(l*2-1))*4.8/steps;}
 // Overcast clouds attenuate direct moonlight; ambient light remains independent.
 return 1-.12*(1-Math.exp(-depth));
}
function realismTier230(mobile,q,safe,query){
 const choice=query?.get('realism');if(safe||choice==='off')return 'off';
 if(['lite','balanced','ultra'].includes(choice))return choice;
 return mobile?(q==='ultra'||q==='epic'?'balanced':'lite'):(q==='ultra'||q==='epic'?'ultra':'balanced');
}
// What covers the most and hides the least comes last, so the graphics chip skips the pixels behind walls and props: ground, water, sky.
const drawRank362=(m,sky,back=3)=>m===sky?back:/^(harbor water|spectral water mesh|bday water)$/.test(m.name)?2:/^(dock|bday (ground_\w+|outer))$/.test(m.name)?1:0;
// near: on Low the nearer things go first too, in steps of 8 m so that one material still follows itself.
function drawOrder362(sky,back,near=()=>false){const rank=x=>{const m=x.getMesh();return m._rank362??=drawRank362(m,sky,back);},step=x=>x._distanceToCamera/8|0;return (a,b)=>rank(a)-rank(b)||(near()?step(a)-step(b):0);}
function rainLimit232(rate,lo=.32,hi=.58){return Math.max(1,Math.min(3200,Math.round(rate*(lo+hi)*.5)));}
// 3.0: daylight is the default harbor; ?env=night keeps the legacy storm night for comparison.
function harborEnvironment300(query=typeof location==='undefined'?null:new URLSearchParams(location.search)){if(BDAY300&&query)return 'day';return query?.get('env')==='day'?'day':'night';}
function createGraphics(B,scene,hemi,sun,world,{mobile=false,safe=false,onThunder=()=>{}}={}){
 const C=B.Color3,lights=[]; const moonLen=Math.hypot(...ENVIRONMENTS.night.direction),moonDirection=new B.Vector3(...ENVIRONMENTS.night.direction.map(x=>-x/moonLen)); const mapWeather={environment:harborEnvironment300(),period:86};let weatherClock=0,storm=1; let activeTexture=null,reflectTexture=null,pending=null,serial=0,environment='night',requested='night',q='medium',skyKey='';
 const sky=B.MeshBuilder.CreateBox('harbor skybox',{size:160},scene);
 sky.infiniteDistance=true;sky.isPickable=false;sky.receiveShadows=false;sky.setEnabled(false);
 const legacy232=typeof location!=='undefined'&&new URLSearchParams(location.search).get('renderLegacy')==='1';
 const gl362=scene.getEngine?.()._gl;if(!legacy232&&scene.setRenderingOrder){scene.setRenderingOrder(0,drawOrder362(sky,gl362?.depthRange?3:-1,()=>q==='low'));/* The box is nearer than the horizon: drawn last, it has to sit at the very back; without depthRange (WebGPU) it goes first. */if(gl362?.depthRange){sky.onBeforeDrawObservable.add(()=>gl362.depthRange(1,1));sky.onAfterRenderObservable.add(()=>gl362.depthRange(0,1));}}
 let gpuRain232=false,rainRunning232=false,rainStarted232=0,rainGPUFailed232=false,rainReady232=false;
 const mat=new B.StandardMaterial('skybox material',scene);if(B.ImageProcessingConfiguration){mat.imageProcessingConfiguration=new B.ImageProcessingConfiguration();mat.imageProcessingConfiguration.isEnabled=false;}mat.backFaceCulling=false;mat.disableLighting=true;mat.fogEnabled=false;mat.diffuseColor=C.Black();mat.specularColor=C.Black();mat.emissiveColor=C.Black();mat.disableDepthWrite=true;sky.material=mat;
 let rainSystem=null,rainTex=null,wetness=0,weatherTimer=0,rainEnabled=true,lightningBolt=null,lightningCooldown=4+Math.random()*5,lightningFlash=0; 
 const raining=()=>rainEnabled&&environment==='night'&&!WINTER373;const visualRain=()=>!safe&&raining();
 let stormMat=null,stormTex=null,stormReady=false,stormFailed=false,cloudTime=0,boltAz=0;
 let moonLightBase=1,moonLightFactor=1,moonLightTarget=1,moonSampleClock=.25;
 const FLASH_SUN360=6,FLASH_GI360=.9;let giGain360=null;
 function tickMoonLight(dt,active,flash){
  if(safe||environment!=='night'||requested==='off'||stormFailed||!stormReady||sky.material!==stormMat){moonLightFactor=moonLightTarget=1;moonSampleClock=.25;}
  else if(active){moonSampleClock+=dt;if(moonSampleClock>=.25){moonSampleClock=0;moonLightTarget=moonCloudTarget(moonDirection,cloudTime,storm,({low:2,medium:3,high:5,ultra:6,epic:6})[q]||3);}moonLightFactor+=(moonLightTarget-moonLightFactor)*(1-Math.exp(-Math.max(0,dt)*.75));}
  sun.intensity=moonLightBase*moonLightFactor*(1+FLASH_SUN360*flash);if(gi326){giGain360??=gi326.gain;gi326.gain=giGain360*(1+FLASH_GI360*flash);}
 }
 function ensureStorm(){
  if(stormMat||stormFailed||safe)return;
  try{
   B.Effect.ShadersStore.hofStorm172VertexShader=`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying mediump vec3 vDir;void main(){vDir=position;gl_Position=worldViewProjection*vec4(position,1.0);gl_Position.z=gl_Position.w*.99998;}`;
   const cloudFS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying mediump vec3 vDir;uniform sampler2D cloudMap;uniform float time,flash,boltAz,storm,cloudSteps,realismMix;uniform vec3 fogColor,moonDirection;

vec3 cloudField(vec2 p,float t){
 vec2 drift=vec2(.0042,.0021)*t;
 return texture2D(cloudMap,p+drift).rgb;
}
float cloudDensity(vec3 f,float layer,float weather){
 float shape=1.-abs(layer*2.-1.);
 return smoothstep(.24-.06*weather,.66,f.r*.72+f.g*.28)*smoothstep(0.,.38,shape);
}
vec3 skyBase(float h){return mix(vec3(.094,.124,.158),vec3(.014,.025,.044),pow(clamp(h,0.,1.),.65));}
vec3 stormReflection(vec3 d,float t){
 float h=max(d.y,0.);vec2 p=d.xz/(h+.30)*.40;
 vec3 a=cloudField(p*.88,t),b=cloudField(p*1.12+vec2(.19,-.13),t*.76);
 float density=clamp(cloudDensity(a,.35,.8)+cloudDensity(b,.65,.8)*.55,0.,1.);
 vec3 cloud=mix(vec3(.009,.014,.025),vec3(.041,.057,.077),clamp(a.g*.68+b.g*.32,0.,1.));
 vec3 moon=normalize(moonDirection);float halo=pow(max(dot(d,moon),0.),48.);return mix(skyBase(h)+vec3(.08,.11,.15)*halo,cloud,density*smoothstep(.015,.30,h));
}
void main(){
 vec3 d=normalize(vDir);if(d.y<=-.06){gl_FragColor=vec4(fogColor,1.);return;}float h=max(d.y,0.);vec2 p=d.xz/(h+.30)*.40;
 vec3 sky=skyBase(h),cloud=vec3(0.);float trans=1.;
 // Atmospheric scattering approximation: reuse the existing cloud integration.
 sky+=realismMix*mix(vec3(.046,.070,.092),vec3(.006,.015,.035),h);
 float moonDot=clamp(dot(d,moonDirection),0.,1.);float moonAngle=length(d-moonDirection);
 float disk=1.-smoothstep(.012,.017,moonAngle);
 float halo=.09*exp(-moonAngle*moonAngle*65.)+.025*pow(moonDot,16.);
 sky+=vec3(.66,.76,.87)*(disk*.94+halo);
 float pulse=0.;
 if(flash>0.){float ang=max(0.,dot(normalize(d.xz+vec2(.0001)),vec2(cos(boltAz),sin(boltAz))));pulse=flash*(.025+.42*pow(ang,10.)*exp(-pow((h-.45)*2.1,2.)));}
 vec3 moonGlow=vec3(.115,.150,.195)*pow(moonDot,22.);vec2 moonXZ=normalize(moonDirection.xz)*.045;
 // Front-to-back integration through a finite cloud slab, using a tiled 2D density field.
 for(int i=0;i<6;i++){
  if(float(i)>=cloudSteps)break;
  float layer=(float(i)+.5)/cloudSteps;
  vec3 f=cloudField(p*(.78+.40*layer)+vec2(.19,-.13)*layer,time*(1.-.24*layer));
  float den=cloudDensity(f,layer,storm);
  float alpha=1.-exp(-den*4.8/cloudSteps);
  float edge=clamp(.22+.78*f.g+.22*(f.b-.5),0.,1.);
  if(cloudSteps>=5.){vec3 lit=cloudField(p*(.78+.40*layer)+vec2(.19,-.13)*layer+moonXZ,time*(1.-.24*layer));edge=clamp(edge+(f.r-lit.r)*1.2,0.,1.);}
  vec3 shade=mix(vec3(.006,.010,.018),vec3(.052,.070,.094),edge*(1.-den*.50));
  shade+=pulse*vec3(.65,.79,1.)*(.4+.6*den);shade+=moonGlow*edge*(1.-den*.70);
  shade+=realismMix*(vec3(.018,.029,.044)+vec3(.035,.050,.066)*edge*moonDot)*(1.-den*.55);
  cloud+=trans*alpha*shade;trans*=1.-alpha;
 }
 vec3 col=cloud+sky*trans;
 col=mix(fogColor,col,smoothstep(-.06,.25,d.y));
 gl_FragColor=vec4(col,1.);
}`;B.Effect.ShadersStore.hofStorm172FragmentShader=WINTER373?modules['winter373.js'].sky(cloudFS):cloudFS;
   stormMat=new B.ShaderMaterial('HOF atmosphere 172',scene,{vertex:'hofStorm172',fragment:'hofStorm172'},{attributes:['position'],uniforms:['worldViewProjection','time','flash','boltAz','storm','cloudSteps','fogColor','moonDirection','realismMix'],samplers:['cloudMap']});
   stormMat.backFaceCulling=false;stormMat.disableDepthWrite=true;stormMat.onError=()=>{stormFailed=true;stormReady=false;sky.material=mat;sky.setEnabled(!!activeTexture);};
   stormTex=new B.Texture('assets/textures/hof158/storm_field.webp',scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE,()=>{stormReady=true;},()=>{stormFailed=true;stormReady=false;});stormTex.wrapU=stormTex.wrapV=B.Texture.WRAP_ADDRESSMODE;stormMat.setTexture('cloudMap',stormTex);stormMat.setFloat('time',0);stormMat.setFloat('flash',0);stormMat.setFloat('boltAz',0);stormMat.setFloat('storm',1);stormMat.setFloat('cloudSteps',3);stormMat.setFloat('realismMix',0);stormMat.setVector3?.('moonDirection',moonDirection);stormMat.setColor3('fogColor',scene.fogColor);
  }catch(e){stormFailed=true;console.warn('Storm shader fallback',e);}
 }
 function tickStorm(dt,active,flash){
  if(safe||requested==='off'||environment!=='night'){sky.material=mat;return;}
  ensureStorm();if(stormFailed||!stormReady||!stormMat)return;
  try{if(!stormMat.isReady(sky))return;if(active)cloudTime=(cloudTime+dt)%250000;stormMat.setFloat('time',cloudTime);stormMat.setFloat('flash',flash);stormMat.setFloat('boltAz',boltAz);stormMat.setFloat('storm',storm);stormMat.setFloat('cloudSteps',realism==='lite'?Math.min(3,({low:1,medium:3,high:5,ultra:6,epic:6})[q]||3):({low:1,medium:3,high:5,ultra:6,epic:6})[q]||3);stormMat.setFloat('realismMix',realism==='off'?0:realism==='lite'?.78:1);stormMat.setColor3('fogColor',scene.fogColor);if(sky.material!==stormMat)sky.material=stormMat;if(!sky.isEnabled())sky.setEnabled(true);/* the picture that stood in for it: 8 MB */if(activeTexture){mat.reflectionTexture=null;activeTexture.dispose();activeTexture=null;}}catch(e){stormFailed=true;sky.material=mat;sky.setEnabled(!!activeTexture);}
 }
 let splashPool=[],splashClock=0;let shelterClock=.2,sheltered=false;
 function tickSplashes(dt,active){
  if(!active||safe||q==='low'){for(const a of splashPool){if(a.life>0){a.mesh.setEnabled(false);a.life=0;}}return;}
  if(!splashPool.length){try{const t=new B.DynamicTexture('rain rings',{width:64,height:64},scene,false),g=t.getContext();g.clearRect(0,0,64,64);g.strokeStyle='rgba(178,209,232,.65)';g.lineWidth=1.7;for(const radius of [17,25]){g.beginPath();g.ellipse(32,32,radius,radius,0,0,Math.PI*2);g.stroke();}t.hasAlpha=true;t.update();const m=new B.StandardMaterial('rain rings',scene);m.diffuseTexture=t;m.useAlphaFromDiffuseTexture=true;m.disableLighting=true;m.emissiveColor=new C(.30,.40,.50);m.disableDepthWrite=true;m.backFaceCulling=false;m.alpha=.50;for(let i=0;i<(mobile?12:24);i++){const mesh=B.MeshBuilder.CreateGround('rain ring '+i,{width:1,height:1},scene);mesh.material=m;mesh.isPickable=false;mesh.setEnabled(false);splashPool.push({mesh,life:0});}}catch(e){console.warn('Rain rings unavailable',e);return;}}
  for(const a of splashPool){if(a.life<=0)continue;a.life-=dt;if(a.life<=0){a.mesh.setEnabled(false);continue;}const phase=1-a.life/.48;a.mesh.scaling.set(.10+phase*.28,1,.10+phase*.28);a.mesh.visibility=Math.max(0,1-phase);}
  splashClock+=dt;if(splashClock<(q==='medium'?.13:.075))return;splashClock=0;const p=scene.activeCamera?.position,w=modules['world.js'];if(!p||!w)return;const a=splashPool.find(x=>x.life<=0);if(!a)return;const x=p.x+(Math.random()-.5)*17,z=p.z+(Math.random()-.5)*17;const roof=w.floorAt(x,z,20);if(roof>.15||w.blocked(x,z,0,.10,.12))return;a.life=.48;a.mesh.position.set(x,.035,z);a.mesh.scaling.set(.10,1,.10);a.mesh.visibility=1;a.mesh.setEnabled(true);
 }

 const ensureRain=()=>{if(rainSystem)return rainSystem;if(!rainTex){rainTex=new B.DynamicTexture('rainTex',{width:16,height:64},scene,false);const c=rainTex.getContext();c.clearRect(0,0,16,64);const fade=c.createLinearGradient(0,0,0,64);fade.addColorStop(0,'rgba(208,229,255,0)');fade.addColorStop(.20,'rgba(208,229,255,.85)');fade.addColorStop(.70,'rgba(208,229,255,.38)');fade.addColorStop(1,'rgba(208,229,255,0)');c.fillStyle=fade;c.fillRect(7,0,2,64);c.globalAlpha=.16;c.fillRect(5,0,6,64);c.globalAlpha=1;rainTex.update();}let ps;const cpuOnly=legacy232||typeof location!=='undefined'&&new URLSearchParams(location.search).get('rainCPU')==='1';
 if(mobile&&!safe&&!cpuOnly&&!rainGPUFailed232&&B.GPUParticleSystem?.IsSupported){try{ps=new B.GPUParticleSystem('harborRainGPU',{capacity:3200},scene);gpuRain232=true;}catch(e){rainGPUFailed232=true;console.warn('GPU rain initialization fallback',e);}}
 if(!ps){ps=new B.ParticleSystem('harborRain',3200,scene);gpuRain232=false;}rainSystem=ps;ps.particleTexture=rainTex;ps.emitter=new B.Vector3(0,0,0);rainTex.hasAlpha=true;ps.minEmitBox=new B.Vector3(-13,6,-13);ps.maxEmitBox=new B.Vector3(13,11,13);ps.color1=new B.Color4(.76,.83,.91,.63);ps.color2=new B.Color4(.66,.76,.86,.38);ps.colorDead=new B.Color4(.68,.76,.88,0);ps.minSize=.09;ps.maxSize=.15;ps.minScaleX=.19;ps.maxScaleX=.27;ps.minScaleY=3.8;ps.maxScaleY=5.8;if(B.ParticleSystem.BILLBOARDMODE_STRETCHED!==undefined)ps.billboardMode=B.ParticleSystem.BILLBOARDMODE_STRETCHED;ps.applyFog=true;ps.minLifeTime=.32;ps.maxLifeTime=.58;ps.emitRate=1650;ps.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;ps.gravity=new B.Vector3(0,-31,0);ps.direction1=new B.Vector3(-3,-32,1);ps.direction2=new B.Vector3(3,-36,-1);ps.minAngularSpeed=0;ps.maxAngularSpeed=0;ps.minEmitPower=1;ps.maxEmitPower=1;ps.updateSpeed=.012;rainSystem=ps;return ps;};
 function stopRain232(){if(!rainSystem||!rainRunning232)return;rainSystem.stop();if(gpuRain232)rainSystem.reset();rainRunning232=false;}
 function runRain232(r){if(gpuRain232){r.maxActiveParticleCount=rainLimit232(r.emitRate,r.minLifeTime,r.maxLifeTime);if(!rainReady232&&rainRunning232&&performance.now()-rainStarted232>3500){rainReady232=r.isReady();if(!rainReady232){stopRain232();r.dispose(false);rainSystem=null;gpuRain232=false;rainGPUFailed232=true;return;}}}if(!rainRunning232){r.start();rainRunning232=true;rainStarted232=performance.now();}}

 // A strike lifts the moonlight and the baked light for a moment (tickMoonLight). It has no light of its own: one more light in
 // the scene means every shader of the map is built again, seconds of standstill on a phone.
 function ensureLightning(){if(!lightningBolt){const tex=new B.DynamicTexture('lightningBoltTex',{width:128,height:512},scene,false);const c=tex.getContext();c.clearRect(0,0,128,512);c.strokeStyle='rgba(255,255,255,0.96)';c.lineWidth=6;c.shadowBlur=18;c.shadowColor='rgba(180,220,255,0.9)';c.beginPath();c.moveTo(64,10);for(let y=30;y<500;y+=42)c.lineTo(64+(Math.random()-.5)*52,y);c.stroke();c.shadowBlur=7;c.strokeStyle='rgba(175,215,255,0.68)';c.lineWidth=2;for(const [x,y,sign] of [[65,125,-1],[62,216,1],[66,333,-1]]){c.beginPath();c.moveTo(x,y);c.lineTo(x+sign*20,y+38);c.lineTo(x+sign*34,y+50);c.lineTo(x+sign*43,y+90);c.stroke();}tex.hasAlpha=true;tex.update();lightningBolt=B.MeshBuilder.CreatePlane('lightningBolt',{width:7,height:24,sideOrientation:B.Mesh.DOUBLESIDE},scene);lightningBolt.billboardMode=B.Mesh.BILLBOARDMODE_Y;lightningBolt.isPickable=false;lightningBolt.receiveShadows=false;const m=new B.StandardMaterial('lightningBoltMat',scene);m.diffuseTexture=tex;m.useAlphaFromDiffuseTexture=true;m.opacityTexture=tex;m.emissiveColor=C.White();m.disableLighting=true;m.backFaceCulling=false;lightningBolt.material=m;lightningBolt.setEnabled(false);}return lightningBolt;}
  // 1.8.4: real wide-area crane floodlights. Each spot is physically mounted under a crane boom,
  // aimed at the quay, and restricted to the ground, puddles and nearby environment meshes.
  const anchors=dockFixtures180,lists=anchors.map(()=>[world.ground,...(world.puddleReceivers||[])].filter(Boolean));
  for(let i=0;i<anchors.length;i++)lists[i].push(...(world.lampReceivers?.[i]||dockLightReceivers180(anchors[i],i,anchors,world.lightTargets||[],mobile)));
  const isPbr=!!world.renderInfo?.().pbr,lampFaces=[],lampBeams=[],lampBeamMats=[];let lampsActive=false;
  const orientPlane=(mesh,dir)=>{mesh.rotation.set(-Math.asin(Math.max(-1,Math.min(1,dir[1]))),Math.atan2(dir[0],dir[2]),0);};
  // A soft 2D alpha field: feathered across the cone and faded at the fixture and before ground contact.
  const beam=new Uint8Array(128*256*4);{const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};for(let y=0;y<256;y++){const v=y/255,vertical=smooth(0,.10,v)*(1-smooth(.78,1,v));for(let x=0;x<128;x++){const nx=Math.abs((x-63.5)/63.5),edge=1-smooth(.70,1,nx),core=.24+.76*(1-nx*nx),alpha=Math.max(0,Math.min(1,vertical*edge*core*.48)),k=(y*128+x)*4;beam[k]=245;beam[k+1]=239;beam[k+2]=224;beam[k+3]=Math.round(alpha*255);}}}
  const beamTexture=new B.RawTexture(beam,128,256,B.Constants.TEXTUREFORMAT_RGBA,scene,false,true,B.Texture.TRILINEAR_SAMPLINGMODE);beamTexture.name='crane floodlight volumetric fade mask';beamTexture.hasAlpha=true;
  for(let i=0;i<anchors.length;i++){
   const a=anchors[i],dir=dockLightDirection180(a),angle=a.angle||.96;
   const l=B.SpotLight?new B.SpotLight('crane floodlight '+i,new B.Vector3(a.x,a.y,a.z),new B.Vector3(...dir),angle,a.exponent||1.18,scene):new B.PointLight('crane floodlight '+i,new B.Vector3(a.x,a.y,a.z),scene);
   l.diffuse=C.FromHexString(a.color);l.specular=isPbr?l.diffuse.clone():C.Black();l.range=a.range||72;l.intensity=0;
   if(B.Light?.FALLOFF_GLTF!==undefined)l.falloffType=B.Light.FALLOFF_GLTF;
   if(isPbr&&B.Light?.INTENSITYMODE_LUMINOUSINTENSITY!==undefined)l.intensityMode=B.Light.INTENSITYMODE_LUMINOUSINTENSITY;
   if('innerAngle'in l)l.innerAngle=angle*.62;
   l.includedOnlyMeshes=[...new Set(lists[i])];l.renderPriority=18;l.shadowMinZ=.2;l.shadowMaxZ=86;lights.push(l);

   const faceMat=new B.StandardMaterial('crane floodlight LED face material '+i,scene);faceMat.disableLighting=true;faceMat.diffuseColor=C.Black();faceMat.specularColor=C.Black();faceMat.emissiveColor=C.FromHexString(a.color).scale(.80);faceMat.backFaceCulling=false;faceMat.disableDepthWrite=true;
   const face=B.MeshBuilder.CreatePlane('crane floodlight luminous face '+i,{width:3.42,height:.62,sideOrientation:B.Mesh.DOUBLESIDE},scene);
   face.position.set(a.x+dir[0]*.34,a.y+dir[1]*.34,a.z+dir[2]*.34);orientPlane(face,dir);face.material=faceMat;face.isPickable=false;face.receiveShadows=false;face.renderingGroupId=0;lampFaces.push(face);

   const beamMat=new B.StandardMaterial('crane floodlight volumetric shaft material '+i,scene);beamMat.disableLighting=true;beamMat.diffuseColor=C.Black();beamMat.specularColor=C.Black();beamMat.emissiveColor=C.FromHexString(a.color).scale(.20);beamMat.diffuseTexture=beamTexture;beamMat.useAlphaFromDiffuseTexture=true;beamMat.backFaceCulling=false;beamMat.disableDepthWrite=true;beamMat.fogEnabled=true;beamMat.alpha=.012;beamMat.alphaMode=B.Engine?.ALPHA_COMBINE??2;
   const beamLength=Math.hypot(a.tx-a.x,a.ty-a.y,a.tz-a.z),beamWidth=Math.min(a.beamWidth||29,beamLength*.90),beam=B.MeshBuilder.CreateCylinder('crane floodlight soft volumetric shaft '+i,{height:beamLength,diameterTop:.10,diameterBottom:beamWidth,tessellation:32,subdivisions:1},scene);
   beam.position.set(a.x+dir[0]*beamLength*.5,a.y+dir[1]*beamLength*.5,a.z+dir[2]*beamLength*.5);
   const axis=[-dir[0],-dir[1],-dir[2]];beam.rotation.set(Math.atan2(Math.hypot(axis[0],axis[2]),axis[1]),Math.atan2(axis[0],axis[2]),0);
   beam.material=beamMat;beam.isPickable=false;beam.receiveShadows=false;beam.renderingGroupId=0;lampBeams.push(beam);lampBeamMats.push(beamMat);
  }
  // Four small red crane-top beacons, alternating in pairs. Their point lights add a restrained red spill.
  const beaconLights=craneBeaconPositions180.map((p,i)=>{const l=new B.PointLight('crane red aviation beacon '+i,new B.Vector3(...p),scene);l.diffuse=C.FromHexString('#ff2938');l.specular=C.Black();l.range=6.5;l.intensity=0;l.renderPriority=20;
  // Only what is within reach: a weapon equipped while a far beacon was lit gave it its light slots and stayed dark until it went off.
  {const receivers=scene.meshes.filter(m=>{if(!m.getTotalVertices?.()||m.infiniteDistance||m.billboardMode)return false;m.computeWorldMatrix?.(true);const box=m.getBoundingInfo?.().boundingBox;if(!box)return false;const lo=box.minimumWorld,hi=box.maximumWorld;const dx=Math.max(lo.x-p[0],0,p[0]-hi.x),dy=Math.max(lo.y-p[1],0,p[1]-hi.y),dz=Math.max(lo.z-p[2],0,p[2]-hi.z);return dx*dx+dy*dy+dz*dz<=l.range*l.range;});l.includedOnlyMeshes=receivers;l._aegisLocalReceiverCount=receivers.length;}
  l.setEnabled(false);return l;});
 let lampShadowKey='',lampShadows=[];
 function configureLampShadows(){const p=dockLightBudget180(q,mobile,safe),key=p.shadowSize+':'+p.shadowCount;if(key===lampShadowKey)return;lampShadowKey=key;for(const g of lampShadows)g.dispose();lampShadows=[];if(!p.shadowSize||!B.ShadowGenerator||!B.SpotLight)return;
  try{for(const i of (p.shadowCount===2?[0,3]:[0,1,2,3])){const l=lights[i];if(!l)continue;const g=new B.ShadowGenerator(p.shadowSize,l);lampShadows.push(g);g.bias=.0012;g.normalBias=.035;g.darkness=.18;g.usePoissonSampling=true;g.forceBackFacesOnly=false;for(const m of world.shadowCasters||[])g.addShadowCaster(m,false);const sm=g.getShadowMap();if(sm)sm.refreshRate=0;}}
  catch(e){for(const g of lampShadows)g.dispose();lampShadows=[];console.warn('Static lamp shadows fallback',e);}}
 let gi326=null,gradeCurves=null,realism='off',lastBaked230=false;
 const realismQuery=typeof location==='undefined'?null:new URLSearchParams(location.search);
 function syncBakedLights230(){const baked=realism!=='off'&&world.realismReady?.()===true&&world.groundBaked360?.()!==false;if(baked===lastBaked230)return;lastBaked230=baked;for(let i=0;i<lights.length;i++){const desired=[...new Set(lists[i])];const filtered=desired.filter(m=>m!==world.ground);lights[i].includedOnlyMeshes=baked&&filtered.length?filtered:desired;}}

 function applyGrade(){const ipc=scene.imageProcessingConfiguration,g=modules['polish174.js'].grade(q,safe,environment,typeof location!=='undefined'&&new URLSearchParams(location.search).get('shaderLegacy')!=='1');ipc.contrast=g.contrast;ipc.exposure=ENVIRONMENTS[environment].exposure*g.exposure;const filmic=environment==='day'&&B.ImageProcessingConfiguration?.TONEMAPPING_ACES!==undefined;ipc.toneMappingEnabled=filmic;if(filmic)ipc.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  if(B.ColorCurves){if(!gradeCurves){gradeCurves=new B.ColorCurves();ipc.colorCurves=gradeCurves;}for(const k of ['globalSaturation','highlightsSaturation','midtonesSaturation','shadowsSaturation','globalDensity'])gradeCurves[k]=g[k];const day=environment==='day'&&!safe;gradeCurves.highlightsHue=day?38:0;gradeCurves.highlightsDensity=day?14:0;gradeCurves.shadowsHue=day?196:0;gradeCurves.shadowsDensity=day?22:0;if(day){gradeCurves.shadowsSaturation=12;gradeCurves.midtonesSaturation=6;gradeCurves.highlightsSaturation=-4;}ipc.colorCurvesEnabled=!safe&&q!=='low';}if(environment==='day'&&!safe){ipc.contrast=1.08;ipc.exposure=1.2;ipc.vignetteEnabled=q!=='low';ipc.vignetteWeight=1.1;ipc.vignetteStretch=.35;ipc.vignetteCameraFov=.9;if(B.Color4)ipc.vignetteColor=new B.Color4(.02,.03,.04,0);}else ipc.vignetteEnabled=false;world.setWorldGrade(q,safe,g);
 }
 function applyDay300(a,premium,high){
   realism='off';world.setRealism?.('off');syncBakedLights230();
   const len=Math.hypot(...a.direction),dir=a.direction.map(x=>x/len);
   hemi.intensity=gi326?0:a.hemi*(isPbr?premium?1.04:1:1.64);hemi.setEnabled?.(!gi326);hemi.diffuse=C.FromHexString(a.hemiColor);hemi.groundColor=C.FromHexString(a.ground);hemi.specular=C.Black();
   moonLightBase=a.sun*(premium?1.04:high?1.02:1);moonLightFactor=moonLightTarget=1;sun.intensity=moonLightBase;sun.diffuse=C.FromHexString(a.sunColor);sun.specular=C.FromHexString('#fff2e2');
   sun.direction.set(dir[0],dir[1],dir[2]);sun.position.set(-dir[0]*78,-dir[1]*78,-dir[2]*78);sun.renderPriority=10;
   scene.fogColor=C.FromHexString(a.fog);scene.clearColor=new B.Color4(scene.fogColor.r,scene.fogColor.g,scene.fogColor.b,1);
   scene.fogDensity=safe?a.density*.8:a.density*({low:.86,medium:.94,high:1,ultra:1.04,epic:1.04}[q]||1);
   applyGrade();lampsActive=false;
   for(const l of lights){l.setEnabled(false);l.intensity=0;}for(const l of beaconLights)l.setEnabled(false);
   for(const f of lampFaces)f.setEnabled(false);for(const b of lampBeams)b.setEnabled(false);for(const m of lampBeamMats)m.alpha=0;
   sky.scaling?.setAll?.(.75);configureLampShadows();world.setLampLevel(0,q);world.setDaylight?.(true,{haze:a.haze,toSun:[-dir[0],-dir[1],-dir[2]],q});
 }
 const applyLights=()=>{
  const a=ENVIRONMENTS[environment],premium=!safe&&['ultra','epic'].includes(q),high=!safe&&['high','ultra','epic'].includes(q);
  if(environment==='day'){applyDay300(a,premium,high);return;}
  // Moonlight leads the exposure. Hemi is a low cool fill, never a competing daylight wash.
  sky.scaling?.setAll?.(1);world.setDaylight?.(false);world.setNightRemaster?.(q);realism=realismTier230(mobile,q,safe,realismQuery);world.setRealism?.(gi326?'off':realism);syncBakedLights230();
   const qualityLift=premium?1.08:high?1.04:1;
   const real=realism!=='off';
  hemi.intensity=gi326?0:a.hemi*qualityLift*(real?1.19:1);hemi.setEnabled?.(!gi326);hemi.diffuse=C.FromHexString(real?'#b6d5f0':a.hemiColor);hemi.groundColor=C.FromHexString(real?'#465568':a.ground);
  moonLightBase=a.sun*(premium?1.12:high?1.06:1)*(real?1.16:1);sun.intensity=moonLightBase*moonLightFactor;sun.diffuse=C.FromHexString(real?'#b4d9ff':a.sunColor);sun.specular=real?C.FromHexString('#647d9c'):C.Black();
  sun.direction.set(-moonDirection.x,-moonDirection.y,-moonDirection.z);sun.position.set(moonDirection.x*78,moonDirection.y*78,moonDirection.z*78);sun.renderPriority=10;
  scene.fogColor=C.FromHexString(WINTER373?'#48566e':real?'#294255':a.fog);scene.clearColor=new B.Color4(scene.fogColor.r,scene.fogColor.g,scene.fogColor.b,1);
  scene.fogDensity=safe?a.density:({low:.0038,medium:.0043,high:.0047,ultra:.0050,epic:.0050}[q]||.0043);
  scene.imageProcessingConfiguration.exposure=a.exposure*(premium?1.02:high?1.01:1);applyGrade();if(real)scene.fogDensity*=realism==='ultra'?1.45:1.28;
  const lb=dockLightBudget180(q,mobile,safe),lampBase=isPbr?5200:3.8;lampsActive=lb.enabled;
  for(const l of lights){const on=lb.enabled&&!gi326;l.setEnabled(on);l.intensity=on?lampBase*lb.lightScale:0;}
  for(const l of beaconLights)l.setEnabled(false);
  for(const f of lampFaces)f.setEnabled(lb.enabled);for(const b of lampBeams)b.setEnabled(lb.enabled);
  for(const m of lampBeamMats)m.alpha=lb.enabled?.006:0;
  configureLampShadows();world.setLampLevel(lb.enabled?.78:0,q);
 };
 function updateWeather(){if(!visualRain()){stopRain232();if(lightningBolt)lightningBolt.setEnabled(false);}scene._aegisProbe=safe?null:reflectTexture;world.setWeather(q,safe,scene._aegisProbe);}
 function advance(dt,playing,preview){syncBakedLights230();const active=playing&&!preview;if(active){weatherClock=(weatherClock+dt)%mapWeather.period;storm=.80+.20*Math.cos(weatherClock*Math.PI*2/mapWeather.period);}const wet=visualRain();const beaconTime=(performance.now()*.001)%2.4,beaconPulseAt=t=>{const u=((t%2.4)+2.4)%2.4;if(u<.10)return u/.10;if(u<.42)return 1;if(u<.54)return 1-(u-.42)/.12;return 0;};for(let i=0;i<beaconLights.length;i++){const pulse=beaconPulseAt(beaconTime+(i%2?1.2:0)),light=beaconLights[i];light.intensity=lampsActive?.24*pulse:0;const on=lampsActive&&light._aegisLocalReceiverCount>0;/* not with the pulse: a light going on or off makes every material it reaches work its shader out again */if(light.isEnabled()!==on)light.setEnabled(on);}for(const b of lampBeams){const on=lampsActive&&active&&environment!=='day';if(b.isEnabled()!==on)b.setEnabled(on);}for(const m of lampBeamMats)m.alpha=lampsActive?(active&&wet?(realism==='off'?.095:.145):active?.018:.006):0;
 if(active&&wet){try{const r=ensureRain();const p=scene.activeCamera?.position;if(p){r.emitter.set(p.x,Math.max(0,p.y-1.5),p.z);shelterClock+=dt;if(shelterClock>=.18){shelterClock=0;const roof=modules['world.js']?.floorAt(p.x,p.z,20)||0;sheltered=roof>p.y+.25;}}const wind=Math.sin(weatherClock*.17)*2.4;r.direction1.set(-2+wind,-32,1);r.direction2.set(2+wind,-36,-1);r.emitRate=Math.round((mobile?({low:220,medium:390,high:620,ultra:850,epic:920}[q]||390):({low:350,medium:650,high:1050,ultra:1450,epic:1650}[q]||650))*storm*1.43*(sheltered?.13:1));runRain232(r);}catch(e){if(gpuRain232){try{rainSystem?.dispose(false);}catch{}rainSystem=null;gpuRain232=false;rainRunning232=false;rainGPUFailed232=true;}console.warn('Rain unavailable',e);}}else stopRain232();
 const premium=!safe&&['ultra','epic'].includes(q);if(gi326){const d=sun.direction,n=Math.hypot(d.x,d.y,d.z)||1;gi326.sunDir[0]=-d.x/n;gi326.sunDir[1]=-d.y/n;gi326.sunDir[2]=-d.z/n;}if(safe)wetness=0;else if(active){const target=wet?.60+.40*storm:0;wetness+= (target-wetness)*(1-Math.exp(-dt*.15));}
 let stormFlash=0;
 if(active&&wet&&q!=='low'){const bolt=ensureLightning();lightningCooldown-=dt;if(lightningFlash<=0&&lightningCooldown<=0){lightningFlash=.32+Math.random()*.06;lightningCooldown=(8+Math.random()*10)/Math.max(.6,storm);const az=Math.random()*Math.PI*2,dist=44+Math.random()*10;boltAz=az;bolt.position.set(Math.cos(az)*dist,19,Math.sin(az)*dist);bolt.rotation.y=Math.random()*Math.PI;bolt.scaling.x=.8+Math.random()*.55;bolt.scaling.y=1.4+Math.random()*.26;bolt.setEnabled(true);onThunder(bolt.position);}if(lightningFlash>0){lightningFlash=Math.max(0,lightningFlash-dt);const pulse=lightningFlash>.27?1:lightningFlash>.21?.12:lightningFlash>.15?.73:lightningFlash>.08?.21:lightningFlash*.9;stormFlash=pulse;bolt.visibility=pulse;}else bolt.setEnabled(false);}else{lightningFlash=0;if(lightningBolt)lightningBolt.setEnabled(false);} 
 tickStorm(dt,active,stormFlash);tickMoonLight(dt,active,stormFlash);tickSplashes(dt,active&&wet);mat.emissiveColor.set(stormFlash*.035,stormFlash*.045,stormFlash*.065);
 weatherTimer+=dt;if(weatherTimer>=.1){weatherTimer=0;world.setWetness(wetness,!safe&&q!=='low');}world.advance?.(dt,premium,wetness,storm,stormFlash,cloudTime,moonLightFactor);}
 function select(_value){const value=mapWeather.environment;requested=value;environment=value;applyLights();const nextKey=safe||value==='off'?'off':environment;updateWeather();if(nextKey===skyKey&&(activeTexture||pending||nextKey==='off'||sky.material===stormMat))return;skyKey=nextKey;const id=++serial;if(pending){pending.dispose();pending=null;}
 // Remove the old reflection before changing environments. Never use a SKYBOX_MODE cube on a surface.
 sky.setEnabled(false);mat.reflectionTexture=null;scene.environmentTexture=null;const previous=activeTexture,previousReflection=reflectTexture;activeTexture=reflectTexture=null;scene._aegisProbe=null;world.setWeather(q,safe,null);previousReflection?.dispose();previous?.dispose();if(nextKey==='off')return;
 // The probe goes on the materials while it is still loading: they wait for it and compile once, instead of compiling
 // without a reflection and again when it arrives. One that never loads is taken off again.
 const useProbe=probe=>{const drop=e=>{if(id!==serial||reflectTexture!==probe)return;console.warn('Environment probe unavailable: direct lighting',e||'');reflectTexture=scene.environmentTexture=null;probe.dispose();updateWeather();};reflectTexture=probe;later352(()=>{if(!probe.isReady())drop();},8000);return drop;};
 if(nextKey==='day'){try{const probe=B.CubeTexture.CreateFromPrefilteredData('assets/textures/'+(BDAY300?'bday':'harbor3')+'/sky.env',scene);probe.metadata={envIntensity:ENVIRONMENTS.day.envIntensity};useProbe(probe);scene.environmentTexture=probe;updateWeather();}catch(e){console.warn('Daylight probe unavailable',e);}}
else if(world.renderInfo?.().reflect){try{let drop=null;const probe=new B.CubeTexture('assets/textures/hof170/probe',scene,['_px.jpg','_py.jpg','_pz.jpg','_nx.jpg','_ny.jpg','_nz.jpg'],false,undefined,undefined,err=>drop?.(err));probe.coordinatesMode=B.Texture.CUBIC_MODE;probe.level=.48;
 // Its diffuse light, worked out once: Babylon would read all six faces back from the GPU for it, then compile again.
 if(B.SphericalPolynomial){const sp=new B.SphericalPolynomial();sp.y.set(.0084,.0138,.0245);sp.xx.set(.0381,.0545,.0833);sp.yy.set(.0337,.0499,.0788);sp.zz.set(.0381,.0545,.0833);probe.sphericalPolynomial=sp;}
 drop=useProbe(probe);updateWeather();}catch(e){console.warn('LDR environment probe unavailable',e);}}
 const base=nextKey==='night'?'assets/textures/alpha139/storm':nextKey==='day'?'assets/textures/'+(BDAY300?'bday':'harbor3')+'/sky'+(mobile||q==='low'||q==='medium'?512:1024):'assets/textures/alpha06/'+nextKey;let tex;try{tex=new B.CubeTexture(base,scene,undefined,false,undefined,()=>{if(id!==serial){tex?.dispose();return;}pending=null;activeTexture=tex;mat.reflectionTexture=tex;sky.setEnabled(true);updateWeather();},err=>{if(id!==serial)return;pending=null;tex?.dispose();sky.setEnabled(sky.material===stormMat&&stormReady&&!stormFailed);console.warn('Sky cubemap unavailable; procedural fallback remains',err);});tex.coordinatesMode=B.Texture.SKYBOX_MODE;pending=tex;}catch(e){console.warn('Skybox unavailable',e);sky.setEnabled(false);}
 }
 function quality(value){const daySky=environment==='day'&&!mobile&&((q==='low'||q==='medium')!==(value==='low'||value==='medium'));q=value;if(daySky)skyKey='';world.setQuality(q,safe);select(requested);}
 return {select,quality,advance,setGi326(v){gi326=v;applyLights();},rainReport232:()=>({backend:gpuRain232?'GPU':'CPU',active:rainSystem?.getActiveCount?.()||0,limit:gpuRain232?rainSystem?.maxActiveParticleCount:null}),realismReport(){return {tier:realism,bakedGround:world.realismReady?.()===true,groundRealtimeFloodlights:lights.filter(l=>l.includedOnlyMeshes.includes(world.ground)).length};},audioWeather(){return {rain:raining(),wetness,storm};},setRain(_on){rainEnabled=true;updateWeather();},floodlightReport(){return {floodlights:lights.map((l,i)=>({name:l.name,enabled:!!l.isEnabled?.(),intensity:l.intensity,diffuse:[l.diffuse?.r??0,l.diffuse?.g??0,l.diffuse?.b??0],specular:[l.specular?.r??0,l.specular?.g??0,l.specular?.b??0],position:[l.position.x,l.position.y,l.position.z],direction:[l.direction?.x??0,l.direction?.y??0,l.direction?.z??0],receivers:l.includedOnlyMeshes?.length||0,shadows:lampShadows.some(g=>g.light===l),beam:!!lampBeams[i]?.isEnabled?.(),face:!!lampFaces[i]?.isEnabled?.()})),craneBeacons:beaconLights.map(l=>({name:l.name,enabled:!!l.isEnabled?.(),intensity:l.intensity,position:[l.position.x,l.position.y,l.position.z]}))};},moonlightReport(){return {moonIntensity:sun.intensity,moonBase:moonLightBase,cloudFactor:moonLightFactor,ambientFill:hemi.intensity,moonDirection:[moonDirection.x,moonDirection.y,moonDirection.z],sunTravelDirection:[sun.direction.x,sun.direction.y,sun.direction.z],moonSpecular:[sun.specular?.r??0,sun.specular?.g??0,sun.specular?.b??0],floodlightShadowMaps:lampShadows.length};}};
}

return {ENVIRONMENTS,harborEnvironment300,hofMap300,MAP300,MAPID373,WINTER373,createGraphics,moonCloudTarget,dockFixtures180,craneBeaconPositions180,dockLightDirection180,dockLightReceivers180,dockLightBudget180};
})();
// 3.26 baked global illumination. Both maps are path traced offline (tools/gi326): sky, lamps and every bounce are
// stored as irradiance for six facing directions on a 0.5 m grid, plus a finer top-down map for the ground. One material
// plugin feeds it to the world, props, foliage, bots, hands and weapons alike, in place of the flat hemisphere light.
// Low has no real-time world lights left: the sun is one dot product with its shadow read from the same grid.
// Without WebGL2 or the files, everything falls back to the lights that were there before.
modules['gi326.js']=(()=>{
const NX=152,NY=15,NZ=128,SLAB=NY*6,RANGE=4;
// Open air outside the grid: irradiance from above, the sides and below; sun is the white-lit value of direct sun.
const MAPS={
 bday:{up:[.95,1.12,1.42],side:[.66,.74,.90],down:[.20,.20,.21],sun:[.42,.50,.62]},
 harbor:{up:[.09,.13,.21],side:[.09,.11,.16],down:[.06,.065,.08],sun:[.24,.30,.38]},
 harborwinter:{up:[.17,.215,.30],side:[.15,.18,.245],down:[.11,.125,.16],sun:[.16,.19,.24]}
};
// The lamps the bake was lit with, so each pool of light has its fixture: [kind, x, y, z, facing x, facing z, colour, glow].
const WARM=[1,.56,.22],COOL=[.72,.9,1],WHITE=[1,.93,.82],RED=[1,.06,.04],both=l=>l.flatMap(a=>[a,[a[0],-a[1],a[2],-a[3],-a[4],-a[5],a[6],a[7]]]);
const LAMPS={
 harbor:both([['tower',33.49,9.7,26.6,-.79,-.61,WARM,3.2],['tower',-33.49,9.7,26.6,.79,-.61,WARM,3.2],['tube',0,2.05,21,0,1,COOL,1.1],
  ['pack',20,2.7,19.3,0,-1,WARM,1.5],['pack',-20,2.7,19.3,0,-1,WARM,1.5],['pack',26.3,2.7,0,-1,0,WARM,1.5],['pack',10.4,2.7,6.3,-1,0,WARM,1.4],['pack',13.8,2.7,6.3,1,0,COOL,1.2],
  ['pack',36.1,2.6,9,-1,0,RED,1.1],['pack',9.1,2.8,19.3,0,-1,RED,1.1],['stand',9.2,2.05,4.4,-1,0,WHITE,1.7]])
};
// The Winter Event: the same fixtures, all of them warm, and the tree, the stalls and the fires.
LAMPS.harborwinter=[...LAMPS.harbor.map(l=>[...l.slice(0,6),l[0]==='stand'?WHITE:WARM,l[7]]),...both([['fire',17.6,1.1,12.6,0,0,WARM,1.6],['fire',30.35,1.2,-3.7,0,0,WARM,1.4],['fire',9,1.7,16.9,0,-1,WARM,1.3]]),['fire',0,2.6,0,0,0,WARM,2]];
// Fixture models for the prop loaders; tower and stand heads belong to models placed with the map.
const fixtures=map=>LAMPS[map].filter(l=>l[0]==='pack'||l[0]==='tube').map(l=>l[0]==='pack'?{m:'wall_lamp',x:l[1]+l[4]*.07,y:l[2]-.22,z:l[3]+l[5]*.07,ry:Math.atan2(l[4],l[5])}:{m:'caged_lamp',x:l[1],y:l[2]+.05,z:l[3],ry:Math.PI/2});
// One additive billboard batch: the halo round every lamp.
// Its picture is made of numbers, not drawn on a canvas: Brave noises every canvas on purpose (fingerprinting), which put
// coloured dots round each lamp.
function glow(B,scene,map){if(!B.SpriteManager||!B.RawTexture)return null;const L=LAMPS[map],px=new Uint8Array(64*64*4).fill(255),stops=[[0,1],[.07,.85],[.16,.3],[.4,.09],[1,0]];
 for(let i=0;i<4096;i++){const r=Math.hypot(i%64-31.5,(i>>6)-31.5)/32,k=stops.findIndex(s=>s[0]>r),[r0,a0]=stops[Math.max(0,k-1)],[r1,a1]=stops[Math.max(0,k)];px[i*4+3]=k<0?0:255*(a0+(a1-a0)*(r-r0)/(r1-r0));}
 const t=new B.RawTexture(px,64,64,B.Constants.TEXTUREFORMAT_RGBA,scene,false,false,B.Texture.BILINEAR_SAMPLINGMODE);t.hasAlpha=true;
 const m=new B.SpriteManager('lamp glow','',L.length,64,scene);m.texture=t;m.isPickable=false;m.disableDepthWrite=true;m.blendMode=B.Constants?.ALPHA_ADD??1;
 for(const l of L){const p=new B.Sprite('lamp glow',m);p.position.set(l[1]+l[4]*.24,l[2]-(l[0]==='pack'?.09:0),l[3]+l[5]*.24);p.size=l[7]*1.6;p.color=new B.Color4(l[6][0],l[6][1],l[6][2],.95);}return m;}
const GROUND=/ground|asphalt|\bdock\b|road marking|forest floor|slab|drainage|paint/i,SKIP=/sky|flash|tracer|muzzle|reticle|lens|hud|water|ocean|rain|puddle|contact|baked dock|skid|light pool|beacon LED|cabin glow|shaft|luminous|spark|smoke/i;
const DEFS=`uniform highp sampler3D giVol;uniform sampler2D giGround;
// The weapon and arms take less of the light's colour: gunmetal turned violet at dusk, and a tan rifle pink by a red lamp.
vec3 giCalm(vec3 c){return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.6);}
#ifdef GI326_LITE
#define GIP mediump
#else
#define GIP highp
#endif
GIP vec4 giTap(vec3 g,float d){GIP vec4 c=texture(giVol,vec3(g.xz,(d*15.+g.y)/90.));return vec4(c.rgb*c.rgb*4.,c.a);}
GIP vec4 giAt(vec3 p,vec3 n){vec3 q=abs(p*vec3(1.,0.,1.))-vec3(37.4,0.,31.4);float o=clamp(max(max(q.x,q.z),p.y-8.)*.8,0.,1.);
GIP vec3 w=n*n;GIP vec4 c=vec4(giSide*(w.x+w.z)+(n.y>0.?giUp:giDown)*w.y,1.);
if(o<1.){vec3 g=vec3((p.x+38.)/76.,clamp((p.y-.25)*2.,0.,14.)+.5,(p.z+32.)/64.);
#ifdef GI326_SUN
// Low tier: a box face needs one of the three lookups.
c=mix(w.x>.96?giTap(g,n.x>0.?0.:1.):w.y>.96?giTap(g,n.y>0.?2.:3.):w.z>.96?giTap(g,n.z>0.?4.:5.):giTap(g,n.x>0.?0.:1.)*w.x+giTap(g,n.y>0.?2.:3.)*w.y+giTap(g,n.z>0.?4.:5.)*w.z,c,o);
#else
c=mix(giTap(g,n.x>0.?0.:1.)*w.x+giTap(g,n.y>0.?2.:3.)*w.y+giTap(g,n.z>0.?4.:5.)*w.z,c,o);
#endif
}return c;}
`;
// g: rgb irradiance (white surface), a: sun visibility. Ground faces near y=0 take the finer map.
const BODY=`vec3 giN=normalize(NORMAL),giG=normalize(vNormalW);if(dot(giN,giG)<-.2)giG=-giG;vec4 gi=vec4(0.,0.,0.,1.);
#ifdef GI326_GROUND
bool giFlat=giG.y>.7&&vPositionW.y<.16&&abs(vPositionW.x)<37.9&&abs(vPositionW.z)<31.9;vec2 giU=vec2((vPositionW.x+38.)/76.,(vPositionW.z+32.)/64.);
vec4 giC=texture2D(giGround,giU);
#ifdef GI326_SUN
gi.a=clamp(giC.a*1.3334-.3334,0.,1.);
#endif
if(giFlat)gi.rgb=giC.rgb*giC.rgb*4.*mix(1.,clamp(giN.y*1.25-.2,.4,1.1),.8);else
#endif
gi=giAt(vPositionW+giG*.3,giN);
gi.rgb*=giGain;
`;
// v410 Low: one short sum instead of Babylon's whole surface model. Baked light and sun on the colour, a soft sheen, fog, and a
// curve that lands on the same tones as the full grade. Whatever the full model works out before it is thrown away by the compiler.
const MOOD_GLSL=`#ifdef GI326_MOOD
mediump vec3 moodOut(mediump vec3 c){c+=c*(1.-c)*(c-.28)*moodGain.x;mediump float l=dot(c,vec3(.2126,.7152,.0722));mediump vec3 d=c-l;return l+d*(moodGain.y-moodGain.z*min(1.,8.*dot(d,d)))+l*(moodDark+moodLight*l);}
#endif
`;
const LITE410=`#if defined(GI326_LITE) && defined(IMAGEPROCESSING) && !defined(IMAGEPROCESSINGPOSTPROCESS)
vec4 liteOut(mediump vec3 d,float a){mediump vec3 t=d*sqrt(exposureLinear);
#if defined(TONEMAPPING) && TONEMAPPING==2
t=t*(1.9547*t+0.1954)/(t*(2.1137*t+-0.4350)+1.);
#endif
t=clamp(t,0.,1.);
#ifdef CONTRAST
t=contrast<1.?mix(vec3(.5),t,contrast):mix(t,t*t*(3.-2.*t),contrast-1.);
#endif
#ifdef GI326_MOOD
t=moodOut(t);
#endif
return vec4(t,a);}
#endif
`;
const PBRLITE=`#if defined(GI326_LITE) && defined(IMAGEPROCESSING) && !defined(IMAGEPROCESSINGPOSTPROCESS) && !defined(UNLIT)
{vec3 n=normalize(vNormalW);
#ifdef TWOSIDEDLIGHTING
if(!gl_FrontFacing)n=-n;
#endif
mediump vec4 gi=giAt(vPositionW+n*.3,n);float s=max(dot(n,normalize(giSunDir+normalize(vEyePosition.xyz-vPositionW))),0.);s*=s;s*=s;s*=s;s*=s;
mediump vec3 d=sqrt(max(baseColor*(gi.rgb*giGain+giSunCol*(max(dot(n,giSunDir),0.)*gi.a))+giSunCol*(s*gi.a*.04)+finalEmissive,0.));
#ifdef FOG
d=mix(sqrt(vFogColor),d,CalcFogFactor());
#endif
gl_FragColor=liteOut(d,alpha*visibility);return;}
#endif
`;
const PBR=`#if defined(GI326) && !defined(UNLIT) && !defined(GI326_LITE)
{${BODY.replace('NORMAL','normalW')}
#if defined(GI326_VIS) && !defined(GI326_GROUND)
finalDiffuse*=gi.a;
#ifdef SPECULARTERM
finalSpecularScaled*=gi.a;
#endif
#endif
#ifdef GI326_NEAR
gi.rgb=giCalm(gi.rgb);
#endif
vec3 giE=surfaceAlbedo.rgb*gi.rgb;
#ifdef AMBIENT
giE*=aoOut.ambientOcclusionColor;
#endif
#ifdef REFLECTION
finalIrradiance=giE;
#if defined(GI326_SPEC) || defined(GI326_NEAR)
vec4 giR=giAt(vPositionW+giG*.3+reflect(-viewDirectionW,giN)*.7,reflect(-viewDirectionW,giN));
#else
vec4 giR=gi;
#endif
finalRadianceScaled*=clamp(giR.rgb/giRef,0.,2.2);
#ifdef GI326_NEAR
// In hand: dull metal and cloth mirror the baked light itself, not a dimmed sky.
finalRadianceScaled=mix(finalRadianceScaled,giCalm(giR.rgb)*giGain*subSurfaceOut.specularEnvironmentReflectance*aoOut.ambientOcclusionColor*(1.-.6*roughness*roughness),smoothstep(.15,.5,roughness));
#endif
#else
finalAmbient+=giE;
#endif
}
#endif
`;
// Standard materials shade in display space, so the light is added there after squaring back.
const STD=`#ifdef GI326_STD
{${BODY.replace('NORMAL','normalW')}
#ifdef GI326_SUN
gi.rgb+=giSunCol*(max(dot(giN,giSunDir),0.)*gi.a);
#endif
vec3 giB=baseColor.rgb*vDiffuseColor.rgb;color.rgb=sqrt(color.rgb*color.rgb+giB*giB*gi.rgb);
#if defined(GI326_LITE) && defined(IMAGEPROCESSING) && !defined(IMAGEPROCESSINGPOSTPROCESS)
#ifdef FOG
color.rgb=mix(vFogColor,color.rgb,CalcFogFactor());
#endif
gl_FragColor=liteOut(color.rgb,color.a*visibility);return;
#endif
}
#endif
`;
let Plugin=null,Lite410=null,S=null,M=null;
// The colour style where no last pass can carry it (null: it does). Frozen materials take new numbers only when told.
function mood(scene,m){if(!M&&!m)return;const toggled=!M!==!m;M=m;for(const x of scene.materials){const g=x.pluginManager?.getPlugin?.('HofGi326');if(!g?.on)continue;if(toggled)g.markAllDefinesAsDirty();x.markDirty(true);}}
function pluginClass(B){if(Plugin)return Plugin;
 Plugin=class extends B.MaterialPluginBase{
  constructor(m){super(m,'HofGi326',205,{GI326:false,GI326_GROUND:false,GI326_SUN:false,GI326_SPEC:false,GI326_VIS:false,GI326_STD:false,GI326_NEAR:false,GI326_LITE:false,GI326_MOOD:false});this._on=false;this._std=m instanceof B.StandardMaterial;this._ground=GROUND.test(m.name||'');}
  get on(){return this._on;}
  set on(v){v=!!v;if(v===this._on)return;this._on=v;if(v)this._enable(true);this.markAllDefinesAsDirty();}
  isReadyForSubMesh(){return !this._on||!!S?.ready;}
  // Without real-time lights Babylon would drop the normal this plugin shades with.
  prepareDefinesBeforeAttributes(d){if(this._on)d._needNormals=true;}
  prepareDefines(d,scene,mesh){const on=this._on&&!!S;// Nothing without a shadow map of its own, the weapon in hand first, may stay sunlit in the shade.
   d.GI326_VIS=on&&(S.low||!mesh?.receiveShadows);d.GI326=on;d.GI326_STD=on&&this._std;d.GI326_GROUND=on&&this._ground;d.GI326_SUN=on&&this._std&&S.low;d.GI326_SPEC=on&&S.spec;d.GI326_NEAR=on&&!S.low&&mesh?.renderingGroupId===1;d.GI326_LITE=on&&S.low;d.GI326_MOOD=on&&!!M;}
  getSamplers(a){a.push('giVol','giGround');}
  getUniforms(){return {ubo:[{name:'giUp',size:3,type:'vec3'},{name:'giSide',size:3,type:'vec3'},{name:'giDown',size:3,type:'vec3'},{name:'giRef',size:3,type:'vec3'},{name:'giSunCol',size:3,type:'vec3'},{name:'giSunDir',size:3,type:'vec3'},{name:'giGain',size:1,type:'float'},{name:'moodDark',size:3,type:'vec3'},{name:'moodLight',size:3,type:'vec3'},{name:'moodGain',size:3,type:'vec3'}],
   fragment:'#ifdef GI326\nuniform vec3 giUp;uniform vec3 giSide;uniform vec3 giDown;uniform vec3 giRef;uniform vec3 giSunCol;uniform vec3 giSunDir;uniform float giGain;uniform vec3 moodDark;uniform vec3 moodLight;uniform vec3 moodGain;\n#endif\n'};}
  bindForSubMesh(u){if(!this._on||!S)return;const m=S.map;u.updateFloat3('giUp',...m.up);u.updateFloat3('giSide',...m.side);u.updateFloat3('giDown',...m.down);u.updateFloat3('giRef',...S.ref);u.updateFloat3('giSunCol',...m.sun);u.updateFloat3('giSunDir',...S.sunDir);u.updateFloat('giGain',S.gain);if(M){const z=M.sat*M.vibrance*.9;u.updateFloat3('moodDark',...M.shadow);u.updateFloat3('moodLight',...M.light.map((v,i)=>v-M.shadow[i]));u.updateFloat3('moodGain',M.punch,M.sat+z,z);}
   u.setTexture('giVol',S.vol);if(this._ground)u.setTexture('giGround',S.ground);}
  getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_DEFINITIONS:'#ifdef GI326\n'+DEFS+MOOD_GLSL+LITE410+'#endif\n',CUSTOM_FRAGMENT_MAIN_END:'#ifdef GI326_MOOD\ngl_FragColor.rgb=moodOut(gl_FragColor.rgb);\n#endif\n',CUSTOM_FRAGMENT_BEFORE_FOG:STD,CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:PBR}:null;}
  getClassName(){return 'HofGi326';}
 };
 // Last in line, so the glow of a camo is already in.
 Lite410=class extends B.MaterialPluginBase{constructor(m){super(m,'HofLite410',900,{},true,true);}getClassName(){return 'HofLite410';}getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:PBRLITE}:null;}};
 // Registered so Material.clone() (bot and camo copies) carries the plugin.
 try{B.RegisterClass?.('BABYLON.HofGi326',Plugin);B.RegisterClass?.('BABYLON.HofLite410',Lite410);}catch{}return Plugin;}
// What the short sum never reads need not be bound, nor stay in memory.
function lighten410(B,m){if(!m.pluginManager?.getPlugin?.('HofLite410'))new Lite410(m);m.disableLighting=true;m.environmentBRDFTexture=null;const old=[];
 for(const k of ['bumpTexture','metallicTexture','ambientTexture','microSurfaceTexture','reflectivityTexture'])if(m[k]){old.push(m[k]);m[k]=null;}
 for(const t of old)if(!t.getScene?.()?.materials.some(o=>o.hasTexture?.(t)))t.dispose();}
const eligible=(B,m)=>!!m&&((B.PBRBaseMaterial&&m instanceof B.PBRBaseMaterial&&!m.unlit)||m instanceof B.StandardMaterial&&!m.disableLighting)&&!SKIP.test(m.name||'');
function attach(B,m){let g=m.pluginManager?.getPlugin?.('HofGi326');if(!g){if(!eligible(B,m))return;try{g=new (pluginClass(B))(m);}catch(e){console.warn('Baked light skipped',m.name,e);return;}}
 if(g.on)return;const frozen=m.isFrozen;if(frozen)m.unfreeze();g.on=true;if(S.low){if(g._std)m.disableLighting=true;else lighten410(B,m);}if(m._lit326){m.diffuseColor=m._lit326;m.emissiveColor=B.Color3.Black();}if(frozen)m.freeze();}
// Atlas rows are the six directions, then sun visibility; columns are the height layers.
function decode(px,w){const out=new Uint8Array(NX*NZ*SLAB*4);for(let d=0;d<6;d++)for(let y=0;y<NY;y++)for(let z=0;z<NZ;z++)for(let x=0;x<NX;x++){const i=((d*NZ+z)*w+y*NX+x)*4,v=((6*NZ+z)*w+y*NX+x)*4,o=(((d*NY+y)*NZ+z)*NX+x)*4;out[o]=px[i];out[o+1]=px[i+1];out[o+2]=px[i+2];out[o+3]=px[v];}return out;}
const supported=(B,engine,safe)=>!safe&&!!B.MaterialPluginBase&&!!B.RawTexture3D&&!engine.isWebGPU&&engine.webGLVersion>=2;
async function load(B,scene,map,{low=false}={}){
 const root='assets/gi/'+map,img=new Image();img.src=root+'_vol.webp?v=402';await img.decode();
 const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
 const px=decode(g.getImageData(0,0,c.width,c.height).data,c.width),vol=new B.RawTexture3D(px,NX,NZ,SLAB,B.Engine.TEXTUREFORMAT_RGBA,scene,false,false,B.Texture.BILINEAR_SAMPLINGMODE);vol.wrapU=vol.wrapV=vol.wrapR=B.Texture.CLAMP_ADDRESSMODE;vol.name='baked light volume';
 const flat=name=>new Promise((ok,no)=>{const t=new B.Texture(root+name+'.webp?v=402',scene,low,false,B.Texture.TRILINEAR_SAMPLINGMODE,()=>ok(t),(m,e)=>no(e||Error(m)));t.gammaSpace=false;t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;});
 // The low tier's smaller map carries sun visibility in alpha (.25 to 1).
 const ground=await flat(low?'_groundlow':'_ground');
 return {vol,px,ground,ready:true,low,map:MAPS[map],ref:MAPS[map].side.map(v=>Math.max(.04,v)),gain:low&&map==='bday'?.58:1,sunDir:[0,1,0]};
}
// For the light pass (cinema430 airFS): where the sun reaches, on its own, and every lamp as numbers.
function airGrid(px){const n=NX*NZ*NY,out=new Uint8Array(n);for(let i=0;i<n;i++)out[i]=px[i*4+3];return out;}
let sunGrid=null;
// Always a 3D texture, because the pass samples one: a single dark cell while no bake is loaded.
function air(B,scene){if(!sunGrid||sunGrid.baked!==S){sunGrid?.dispose();const [px,...size]=S?[airGrid(S.px),NX,NZ,NY]:[new Uint8Array(4),1,1,1];sunGrid=new B.RawTexture3D(px,...size,B.Constants.TEXTUREFORMAT_RED,scene,false,false,B.Texture.BILINEAR_SAMPLINGMODE);sunGrid.wrapU=sunGrid.wrapV=sunGrid.wrapR=B.Texture.CLAMP_ADDRESSMODE;sunGrid.name='air sun volume';sunGrid.baked=S;}return sunGrid;}
// p: position and squared reach; c: colour times strength; f: which way it shines (down and out).
function airLamps(map,max){const p=new Float32Array(max*4),c=new Float32Array(max*4),f=new Float32Array(max*3);LAMPS[map].slice(0,max).forEach(([kind,x,y,z,fx,fz,col,k],i)=>{const r=2+4*k,down=kind==='tube'?1:.7,n=Math.hypot(down,kind==='tube'?0:1);
 p.set([x+fx*.2,y,z+fz*.2,r*r],i*4);c.set([col[0]*k,col[1]*k,col[2]*k,0],i*4);f.set(kind==='tube'?[0,-1,0]:[fx/n,-down/n,fz/n],i*3);});return {p,c,f};}
// The baked light at a point as one lamp. A single light puts exactly its own strength between the two faces of an axis,
// so the three differences are its direction and colour. Returns [x rgb, y rgb, z rgb], reused; null without a bake.
const LEAN=new Float32Array(9),cell=(v,n)=>Math.max(0,Math.min(n-1,Math.floor(v)));
function lean(x,y,z){if(!S)return null;const px=S.px,at=((cell((y-.25)*2+.5,NY)*NZ+cell((z+32)*2,NZ))*NX+cell((x+38)*2,NX))*4,step=NY*NZ*NX*4;
 for(let a=0;a<3;a++)for(let k=0;k<3;k++)LEAN[a*3+k]=(px[at+a*2*step+k]**2-px[at+(a*2+1)*step+k]**2)*4/65025;return LEAN;}
// What reaches a point from all round and how much sun it gets, for lighting dust and marks. Without a bake: open air.
function at(map,x,y,z){const m=MAPS[map]||MAPS.harbor,out={sky:[0,0,0],sun:m.sun.map(v=>v*.6)};if(!S){out.sky=m.side.slice();return out;}
 const px=S.px,i=((cell((y-.25)*2+.5,NY)*NZ+cell((z+32)*2,NZ))*NX+cell((x+38)*2,NX))*4,step=NY*NZ*NX*4;
 for(let d=0;d<6;d++)for(let k=0;k<3;k++)out.sky[k]+=px[i+d*step+k]**2*4/390150;for(let k=0;k<3;k++)out.sun[k]=m.sun[k]*px[i+3]/255;return out;}
function start(B,scene,state,{spec=false}={}){S=state;S.spec=spec;
 // The old painted light pools, contact blobs and moon shadows are in the bake now.
 for(const m of scene.meshes)if(/^(light pool|ambient contact|baked shadow atlas)/.test(m.name))m.isVisible=false;for(const m of scene.materials)attach(B,m);scene.onNewMaterialAddedObservable.add(m=>Promise.resolve().then(()=>attach(B,m)));return S;}
const SHARED=new Set(['wall_lamp','caged_lamp']);
return {mood,MAPS,LAMPS,WARM,SHARED,fixtures,glow,NX,NY,NZ,RANGE,decode,airGrid,air,airLamps,lean,at,supported,load,start,state:()=>S};
})();
// v327 surface depth. The scans carry their height in the alpha of the normal map; Ultra and Epic march it (parallax
// occlusion). Babylon's own loop stops at 58 % depth seen head-on, so this one replaces it, and it fades out with
// distance and pays nothing there. An explicit mip keeps 16x anisotropy out of the loop.
modules['depth327.js']=(()=>{
const MARCH=`vec2 parallaxOcclusion(vec3 v,vec3 n,vec2 uv,float scale){float px=max(length(dFdx(uv)),length(dFdy(uv))),f=1.-smoothstep(.0025,.0065,px);if(f<=0.)return vec2(0.);
float z=clamp(-v.z,.22,1.),L=max(0.,log2(px*float(textureSize(bumpSampler,0).x))),N=floor(mix(16.,7.,z)),st=1./N,r=1.,pr=1.,ph=1.;vec2 full=v.xy/z*scale*f,o=vec2(0.),po=o;
for(int i=0;i<17;i++){float h=textureLod(bumpSampler,uv+o,L).w;if(h>=r||float(i)>=N){float a=h-r,b=pr-ph;return mix(o,po,clamp(a/max(a+b,1e-4),0.,1.));}pr=r;ph=h;po=o;r-=st;o+=st*full;}return o;}
`;
let ready=null;
function supported(B,scene){const e=scene.getEngine?.();if(!e||e.isWebGPU||!(e.webGLVersion>=2))return false;if(ready!==null)return ready;ready=false;
 const inc=B.Effect?.IncludesShadersStore,src=inc?.bumpFragmentFunctions,a=src?src.indexOf('vec2 parallaxOcclusion('):-1,b=src?src.indexOf('vec2 parallaxOffset('):-1;if(a<0||b<a)return false;
 inc.bumpFragmentFunctions=src.slice(0,a)+MARCH+src.slice(b);
 // Stains and shadow maps lie on the surface at their own scale: they must not slide with the tile's offset.
 for(const store of [inc,B.Effect.ShadersStore])for(const k in store)if(typeof store[k]==='string'&&store[k].includes('+uvOffset'))store[k]=store[k].replace(/(v(?:Detail|Lightmap|Ambient)UV)\+uvOffset/g,'$1');
 return ready=true;}
// metres: the depth of the relief; tile: how many metres one texture covers.
function relief(B,scene,m,metres,tile){if(!m.bumpTexture||!supported(B,scene))return;m.useParallax=m.useParallaxOcclusion=true;m.parallaxScaleBias=metres/tile;}
return {MARCH,supported,relief};
})();
// v373 Winter Event: the Harbor under snow until 31 January 2027 (hofWinter in hof-gate). To take it out afterwards delete this
// module, every WINTER373 branch, assets/models/winter, assets/textures/winter and assets/gi/harborwinter_*.
// The dressing is one file made by tools/winter_v373/build.py; every light bulb of the quay is one draw call, so is every snowflake.
modules['winter373.js']=(()=>{
const DIR='assets/textures/winter/',FILE='assets/models/winter/harbor_v373.bin';
// The night sky of the storm shader and its copy in the sea, turned to a blue dusk with thin cloud.
const swap=(s,...pairs)=>{for(const [a,b] of pairs){if(!s.includes(a))console.warn('Winter sky: shader text not found',a.slice(0,40));s=s.replace(a,b);}return s;};
const COMMON=[['smoothstep(.24-.06*weather,.66,f.r*.72+f.g*.28)','smoothstep(.36,.92,f.r*.72+f.g*.28)'],
 ['mix(vec3(.094,.124,.158),vec3(.014,.025,.044),pow(clamp(h,0.,1.),.65))','mix(vec3(.255,.315,.410),vec3(.150,.215,.325),pow(clamp(h,0.,1.),.62))'],
 ['mix(vec3(.009,.014,.025),vec3(.041,.057,.077)','mix(vec3(.165,.215,.295),vec3(.300,.360,.455)']];
const sky=s=>swap(s,...COMMON,['mix(vec3(.006,.010,.018),vec3(.052,.070,.094)','mix(vec3(.150,.200,.280),vec3(.280,.340,.435)'],['mix(vec3(.046,.070,.092),vec3(.006,.015,.035),h)','vec3(0.)'],['vec3(.018,.029,.044)+','vec3(0.)+']);
const sea=s=>swap(s,...COMMON,['vec3 deep=vec3(.02,.052,.075)','vec3 deep=vec3(.022,.046,.072)'],['cloudTime)*1.35+vec3(.012,.02,.03)','cloudTime)*.72'],['mix(vec3(.3,.35,.4)','mix(vec3(.24,.29,.36)'],
 [WAVES,CALM],['vec3 col=mix(deep,sky,f)+glint','vec3 col=mix(mix(deep,sky,f),vec3(.30,.36,.46)*(.72+.4*br),floes(p,time)*shore)+glint'],['void main(){vec2 p=vP.xz;',FLOES+'void main(){vec2 p=vP.xz;']);
// A winter sea lies still, with plates of ice drifting on it.
const WAVES='(.60+.40*storm)*shore',CALM='.17*shore',swell=s=>swap(s,[WAVES,CALM]);
const FLOES=`float floes(vec2 p,float t){p=p*.21+vec2(t*.008,t*.005);p+=.10*vec2(sin(p.y*5.3),cos(p.x*4.7));vec2 c=floor(p),f=p-c;float a=8.,b=8.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),k=c+g;float h=fract(sin(dot(k,vec2(127.1,311.7)))*43758.5453);vec2 q=g+vec2(h,fract(h*57.31))*.8+.1-f;float d=dot(q,q);if(d<a){b=a;a=d;id=fract(h*91.7);}else b=min(b,d);}return step(id,.42)*smoothstep(.05,.13,b-a);}
`;

// Snow on whatever looks up, frost creeping up from the ground; nothing in the tunnel, where the roof keeps it out.
const FROST=(std,fir)=>`{vec3 sP=vPositionW;float sIn=step(abs(sP.x),1.58)*step(abs(abs(sP.z)-21.),4.24)*step(sP.y,2.86);
#ifdef HOF_SNOW_FINE
float sN=snowNoise(sP*${fir?'2.6':'3.1'})*.62+snowNoise(sP*9.7+7.)*.38;
#else
float sN=.5;
#endif
float sW=${fir?'smoothstep(.62,.92,normalW.y*.55+sN*.62)*.8':'max(smoothstep(.17,.52,normalW.y+(sN-.5)*.34),(1.-smoothstep(.02,.16+.55*sN*sN,sP.y))*.72)'}*(1.-sIn);
${std?'baseColor.rgb=mix(baseColor.rgb,vec3(.86,.90,.96),sW);':'surfaceAlbedo=mix(surfaceAlbedo,vec3(.70,.755,.86),sW);'}}`;
const NOISE=`float snowHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float snowNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(snowHash(i),snowHash(i+vec3(1.,0.,0.)),f.x),mix(snowHash(i+vec3(0.,1.,0.)),snowHash(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(snowHash(i+vec3(0.,0.,1.)),snowHash(i+vec3(1.,0.,1.)),f.x),mix(snowHash(i+vec3(0.,1.,1.)),snowHash(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
`;
let Plugin=null;
function frost(B,m,{fir=false}={}){
 if(!m||!B.MaterialPluginBase||m.pluginManager?.getPlugin?.('HofSnow373'))return;const std=m instanceof B.StandardMaterial;if(!std&&!(m instanceof B.PBRBaseMaterial))return;
 Plugin||=class extends B.MaterialPluginBase{
  constructor(m,fir){super(m,'HofSnow373',206,{HOF_SNOW:false,HOF_SNOW_FIR:false,HOF_SNOW_FINE:false});this.fir=fir;this._enable(true);}
  prepareDefinesBeforeAttributes(d){d._needNormals=true;}
  prepareDefines(d){d.HOF_SNOW=true;d.HOF_SNOW_FIR=this.fir;d.HOF_SNOW_FINE=!(this._material instanceof B.StandardMaterial);}
  getCustomCode(type){const std=this._material instanceof B.StandardMaterial;return type!=='fragment'?null:{CUSTOM_FRAGMENT_DEFINITIONS:std?'':NOISE,[std?'CUSTOM_FRAGMENT_UPDATE_DIFFUSE':'CUSTOM_FRAGMENT_BEFORE_LIGHTS']:FROST(std,this.fir)};}
  getClassName(){return 'HofSnow373';}
 };
 const frozen=m.isFrozen;if(frozen)m.unfreeze();new Plugin(m,fir);if(frozen)m.freeze();
}
// What the snow lies on: the painted steel, the timber and the concrete of the quay.
const TAKES=/^(red|blue|green|dark|cargoDark|door.*|concrete|wood|steel|crane|structural|remaster galvanized steel)$/;

// The quay under snow: a tile of real snow, and one picture of the whole ground with its wheel tracks, footprints and dirt.
function ground(B,s,{q,pbr,mobile,normals,filter=4}){
 const hi=!mobile&&pbr&&(q==='ultra'||q==='epic'),size=hi?2048:!mobile&&pbr?1024:512,tile=(f,linear)=>{const t=new B.Texture(DIR+f,s);t.anisotropicFilteringLevel=Math.max(4,filter);if(linear)t.gammaSpace=false;t.uScale=76/4.2;t.vScale=64/4.2;return t;};
 const m=pbr?new B.PBRMaterial('harbor snow ground',s):new B.StandardMaterial('harbor snow ground',s),c=tile('snow_'+size+'.webp');
 if(pbr){m.albedoTexture=c;m.albedoColor=new B.Color3(.92,.95,1);m.metallic=0;m.roughness=.82;m.environmentIntensity=.25;m.specularIntensity=.35;}else{m.diffuseTexture=c;m.diffuseColor=new B.Color3(.97,.985,1);m.specularColor=B.Color3.Black();}
 if(normals){m.bumpTexture=tile('snow_n_'+size+'.webp',true);m.bumpTexture.level=.8;}
 const macro=m.lightmapTexture=new B.Texture(DIR+'ground_'+(hi?4096:2048)+'.webp',s);macro.wrapU=macro.wrapV=B.Texture.CLAMP_ADDRESSMODE;macro.anisotropicFilteringLevel=Math.max(4,filter);m.useLightmapAsShadowmap=true;m.maxSimultaneousLights=mobile?8:10;m.hofSnowSize=size;return m;}

// Pure number work, so it can be tested without an engine.
function unpack(buf){const len=new DataView(buf).getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len))),at=4+len,meshes={};
 for(const [k,m] of Object.entries(meta.meshes)){const n=m.v,p=new Int16Array(buf,at+m.p,n*3),q=new Int8Array(buf,at+m.n,n*3),u=new Uint16Array(buf,at+m.u,n*2),c=new Uint8Array(buf,at+m.c,n*3),o={positions:new Float32Array(n*3),normals:new Float32Array(n*3),uvs:new Float32Array(n*2),colors:new Float32Array(n*4).fill(1),indices:new Uint16Array(buf,at+m.t,m.i)};
  for(let i=0;i<n*3;i++){o.positions[i]=p[i]/512;o.normals[i]=q[i]/127;}for(let i=0;i<n*2;i++)o.uvs[i]=u[i]/2048-16;for(let i=0;i<n;i++)for(let j=0;j<3;j++)o.colors[i*4+j]=(c[i*3+j]/255)**2*1.75;meshes[k]=o;}
 const b=new Int16Array(buf,at+meta.bulbs.o,meta.bulbs.n*4),w=new Int16Array(buf,at+meta.wires.o,meta.wires.n*6);return {meshes,bulbs:b,wires:w};}

const FOG=`uniform vec4 fog;float clear(float d){float f=d*fog.w;return exp(-f*f);}`;
const BULB_VS=`precision highp float;attribute vec3 position;attribute vec4 lamp;uniform mat4 view,projection;uniform float time,px;varying vec2 vQ;varying vec3 vC;${FOG}
void main(){vec4 e=view*vec4(position,1.);float d=max(.05,length(e.xyz)),s=lamp.z,least=d*px,r=max(s,least);vQ=lamp.xy;
 vec3 c=lamp.w<.5?vec3(1.,.56,.17):lamp.w<1.5?vec3(1.,.10,.05):lamp.w<2.5?vec3(.15,.9,.25):vec3(1.,.70,.28);float seed=fract(position.x*7.13+position.y*3.7+position.z*5.31);
 vC=c*(.88+.12*sin(time*(1.3+2.*seed)+seed*40.))*pow(s/r,.55)*clear(d);e.xy+=lamp.xy*r*6.;e.z-=min(.12,d*.04);gl_Position=projection*e;}`;
const BULB_FS=`precision highp float;varying vec2 vQ;varying vec3 vC;void main(){float r=dot(vQ,vQ);if(r>1.)discard;float core=exp(-r*78.),halo=exp(-r*6.)*.6*(1.-r);gl_FragColor=vec4(vC*halo+mix(vC,vec3(length(vC)),.55)*core*1.5,1.);}`;
// The flakes live in a box round the eye that they never leave: whatever drifts out on one side comes back in on the other.
const FLAKE_VS=`precision highp float;attribute vec3 position;attribute vec4 lamp;uniform mat4 view,projection;uniform vec3 eye;uniform float time,px;varying vec2 vQ;varying float vA;
void main(){vec3 box=vec3(26.,13.,26.);float f=lamp.w;vec3 drift=vec3(.55*sin(time*.11)+.35,-(.62+.55*f),.4*cos(time*.09))*time;drift.xz+=vec2(sin(time*(.7+f)+f*60.),cos(time*(.6+f*.8)+f*90.))*.22;
 vec3 p=eye+(fract(position+(drift-eye)/box)-.5)*box;vec3 a=abs(p);bool roof=a.x<1.72&&abs(a.z-21.)<4.35&&p.y<3.12;vec2 st=(p.z<0.?-p.xz:p.xz)-vec2(9.,17.95);roof=roof||abs(st.x)<1.7&&abs(st.y)<1.&&p.y<2.6;
 vec4 e=view*vec4(p,1.);float d=length(e.xyz),big=step(.965,f),s=lamp.z*mix(1.,2.3,big),r=max(s,d*px);vQ=lamp.xy;vA=smoothstep(.25,.9,d)*(1.-smoothstep(9.,13.,d))*pow(s/r,.8)*mix(1.,.45,smoothstep(3.,.6,d)*big+0.);if(roof||p.y<.03)r=0.;e.xy+=lamp.xy*r;gl_Position=projection*e;}`;
const FLAKE_FS=`precision highp float;varying vec2 vQ;varying float vA;void main(){float r=dot(vQ,vQ);if(r>1.)discard;gl_FragColor=vec4(vec3(.74,.80,.90),vA*(1.-r)*(1.-r*.4));}`;
// Fire: three layers of rising noise worn away towards the top.
const FIRE_VS=`precision highp float;attribute vec3 position;attribute vec4 lamp;uniform mat4 view,projection;varying vec3 vQ;varying float vF;${FOG}
void main(){vec4 e=view*vec4(position,1.);vec2 up=normalize((view*vec4(0.,1.,0.,0.)).xy+vec2(0.,1e-4));vec2 side=vec2(up.y,-up.x);float halo=step(1.5,lamp.w);vF=clear(length(e.xyz));e.xy+=side*lamp.x*lamp.z*(halo>.5?3.4:.62)+up*(halo>.5?lamp.y*lamp.z*3.4:(lamp.y*.5+.5)*lamp.z*1.9);vQ=vec3(lamp.xy,lamp.w);gl_Position=projection*e;}`;
const FIRE_FS=`precision highp float;varying vec3 vQ;varying float vF;uniform float time;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){if(vQ.z>1.5){float r=dot(vQ.xy,vQ.xy);if(r>1.)discard;float a=exp(-r*5.)*(1.-r)*(.85+.15*n(vec2(time*7.,vQ.z)))*.34;gl_FragColor=vec4(vec3(1.,.38,.08)*a*vF,1.);return;}
 float y=vQ.y*.5+.5,x=vQ.x,k=vQ.z*31.;x+=(n(vec2(y*2.6-time*1.9,k))-.5)*.9*y;float w=.92-.70*y,body=1.-smoothstep(w*.25,w,abs(x));float f=n(vec2(x*2.6+k,y*2.4-time*2.6))*.55+n(vec2(x*6.+k,y*5.2-time*4.4))*.3+n(vec2(x*13.,y*11.-time*7.5+k))*.15;
 float e=clamp((f*1.35+.42-y*1.12)*body*1.7,0.,1.6)*smoothstep(0.,.09,y);e*=e;gl_FragColor=vec4((1.-exp(-e*vec3(3.4,1.05,.20)))*vF,1.);}`;
// [x, y, z, size] at the hoops of the iron baskets and in the burning drums; the same places as in build.py.
const FIRES=[[17.6,.5,12.6,.44],[30.35,.72,-3.7,.40]].flatMap(([x,y,z,s])=>[[x,y,z,s],[-x,y,-z,s]]);
// The sleigh: one long low arc over the quay there and one back, on the other side of the sky every second round.
const SANTA={cross:36,rest:8,r:60,low:15,high:24,swing:1.25};
// Where it is at a time: how far along the arc (0 to 1), which way, which half of the sky; null while it is out of sight.
function santaAt(t){const lap=SANTA.cross+SANTA.rest,n=Math.floor(t/lap),u=(t-n*lap)/SANTA.cross;return u>1?null:{u,side:n%2?1:-1,half:n%4<2?1:-1,fade:Math.min(1,Math.sin(u*Math.PI)*3)};}
// The first quad is the sleigh with its reindeer, eight pictures of the run; the rest is the gold dust they leave behind.
const SANTA_VS=`precision highp float;attribute vec3 position;attribute vec4 lamp;uniform mat4 view,projection;uniform vec4 ride;uniform float time,px;varying vec4 vQ;
vec3 way(float u){float a=(u-.5)*${(SANTA.swing*2).toFixed(2)}*ride.y,k=sin(clamp(u,0.,1.)*3.14159);return vec3(sin(a)*${SANTA.r}.,${SANTA.low}.+${SANTA.high-SANTA.low}.*k+.5*sin(u*31.),cos(a)*${SANTA.r}.*ride.z);}
void main(){float f=lamp.w;vec3 p;vec4 e;if(f<0.){p=way(ride.x);vec3 along=normalize(way(ride.x+.004)-p);p+=along*lamp.x*7.6+normalize(vec3(-along.x*along.y,1.,-along.z*along.y))*lamp.y*1.9;e=view*vec4(p,1.);float n=floor(mod(time*11.,8.));vQ=vec4((.5-lamp.x*.498+mod(n,2.))*.5,1.-(floor(n*.5)+.5-lamp.y*.49)*.25,ride.w*.72,0.);}
 else{float a=fract(time*.31+f*7.31);p=way(ride.x-(1.6+a*13.)*.0072);p+=(position-.5)*vec3(1.6,2.,1.6)*(.4+a)-vec3(0.,a*a*3.,0.);e=view*vec4(p,1.);float r=max(lamp.z,length(e.xyz)*px*1.4)*(1.-a*.6);e.xy+=lamp.xy*r;vQ=vec4(lamp.xy,ride.w*(1.-a)*(1.-a)*smoothstep(0.,.05,a)*(.45+.55*sin(time*(5.+f*6.)+f*80.)),1.+f);}
 gl_Position=projection*e;}`;
const SANTA_FS=`precision highp float;varying vec4 vQ;uniform sampler2D sheet;void main(){if(vQ.w<.5){vec4 c=texture2D(sheet,vQ.xy);c.rgb=mix(c.rgb,vec3(.36,.44,.58),.30);gl_FragColor=vec4(c.rgb*c.a,c.a)*vQ.z;return;}float r=dot(vQ.xy,vQ.xy);if(r>1.)discard;gl_FragColor=vec4(mix(vec3(1.,.74,.32),vec3(.85,.92,1.),step(1.7,vQ.w))*exp(-r*5.)*(1.-r)*max(0.,vQ.z),0.);}`;

function start(B,s,world,{q='medium',mobile=false,pbr=true,normals=true,still=()=>false}={}){
 const low=q==='low',lite=low||mobile&&q!=='ultra'&&q!=='epic',meshes=[],shaders=[],eng=s.getEngine();let gone=false,clock=0,bank=null;
 const put=(name,d,mat)=>{const m=new B.Mesh(name,s);Object.assign(new B.VertexData(),d).applyToMesh(m);m.material=mat;m.isPickable=false;m.receiveShadows=true;m.freezeWorldMatrix();m.doNotSyncBoundingInfo=true;meshes.push(m);return m;};
 // Quads that turn to the eye: four corners each, `lamp` = corner, size, kind.
 const quads=(name,list,vs,fs,blend,extra=[])=>{const n=list.length,p=new Float32Array(n*12),l=new Float32Array(n*16),ix=new Uint32Array(n*6);list.forEach(([x,y,z,size,kind],i)=>{for(let c=0;c<4;c++){p.set([x,y,z],(i*4+c)*3);l.set([c&1?1:-1,c&2?1:-1,size,kind],(i*4+c)*4);}ix.set([0,1,2,2,1,3].map(k=>i*4+k),i*6);});
  const m=new B.Mesh(name,s);m.setVerticesData('position',p);m.setVerticesData('lamp',l,false,4);m.setIndices(ix);m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.freezeWorldMatrix();
  const a=m.material=new B.ShaderMaterial(name,s,{vertexSource:vs,fragmentSource:fs},{attributes:['position','lamp'],uniforms:['view','projection','time','px','eye','fog',...extra],samplers:['sheet'],needAlphaBlending:true});a.alphaMode=blend;a.backFaceCulling=false;a.disableDepthWrite=true;meshes.push(m);shaders.push(a);
  a.onBindObservable.add(()=>{const e=a.getEffect(),c=s.activeCamera,f=s.fogColor;if(!e||!c)return;e.setFloat('time',name==='winter bulbs'&&still()?3:clock);e.setFloat4('fog',f.r,f.g,f.b,s.fogDensity*.8);e.setFloat3('eye',c.globalPosition.x,c.globalPosition.y,c.globalPosition.z);e.setFloat('px',Math.tan(c.fov/2)/Math.max(1,eng.getRenderHeight())*(name==='winter bulbs'?1.5:2.1));});return m;};
 const flakes=()=>{let k=373;const r=()=>(k=k*16807%2147483647)/2147483647,n=low?420:lite?700:mobile?1100:q==='medium'?1300:q==='high'?2200:3200;return quads('winter flakes',Array.from({length:n},()=>[r(),r(),r(),.008+r()*.012,r()]),FLAKE_VS,FLAKE_FS,B.Constants.ALPHA_COMBINE);};
 const cut=(name,file,normal)=>{const m=pbr?new B.PBRMaterial(name,s):new B.StandardMaterial(name,s),t=new B.Texture(DIR+file,s);t.hasAlpha=true;t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=4;m[pbr?'albedoTexture':'diffuseTexture']=t;m.transparencyMode=1;m.alphaCutOff=.32;m.backFaceCulling=false;m.twoSidedLighting=false;
  if(pbr){m.metallic=0;m.roughness=.85;m.environmentIntensity=.2;m.specularIntensity=.3;if(normal){const n=new B.Texture(DIR+normal,s);n.gammaSpace=false;n.wrapU=n.wrapV=B.Texture.CLAMP_ADDRESSMODE;m.bumpTexture=n;}}else m.specularColor=B.Color3.Black();frost(B,m,{fir:true});return m;};
 const plain=(name,file,color)=>{const m=pbr?new B.PBRMaterial(name,s):new B.StandardMaterial(name,s),t=new B.Texture(DIR+file,s);t.anisotropicFilteringLevel=4;m[pbr?'albedoTexture':'diffuseTexture']=t;m[pbr?'albedoColor':'diffuseColor']=color;if(pbr){m.metallic=0;m.roughness=.8;m.environmentIntensity=.25;m.specularIntensity=.4;}else m.specularColor=B.Color3.Black();return m;};
 function dress(data){if(gone)return;const M=data.meshes,shade=s.lights.find(l=>l.name==='moon')?.getShadowGenerator?.();
  // In display space the light tiers multiply colours that were made for linear light.
  if(!pbr)for(const k of ['fir','decor'])for(let i=0;i<M[k].colors.length;i++)if(i%4<3)M[k].colors[i]=Math.pow(M[k].colors[i],1/2.2);
  const snow=plain('harbor snow caps','snow_'+(pbr&&!mobile?1024:512)+'.webp',new B.Color3(.95,.97,1));if(normals&&pbr){const n=new B.Texture(DIR+'snow_n_'+(mobile?512:1024)+'.webp',s);n.gammaSpace=false;n.level=.7;snow.bumpTexture=n;}
  const cast=[put('winter snow',M.snow,snow)],fir=cut('winter fir','fir_v327_'+(mobile||!pbr?512:1024)+'.webp',!mobile&&normals&&pbr&&'fir_n_v327_1024.webp');
  bank=put('winter snow bank',M.bank,world.ground.material);cast.push(put('winter fir',M.fir,fir));if(!lite)put('winter fir more',M.firx,fir);
  cast.push(put('winter dressing',M.decor,plain('winter dressing','decor_1024.webp',B.Color3.White())));
  const lit=new B.StandardMaterial('winter lantern glow',s);lit.disableLighting=true;lit.emissiveColor=B.Color3.White();lit.diffuseColor=lit.specularColor=B.Color3.Black();lit.backFaceCulling=false;const g=M.glow;for(let i=0;i<g.colors.length;i++)if(i%4<3)g.colors[i]=Math.min(1.6,Math.pow(g.colors[i],1/2.2));
  // Unlit colour by corner: Babylon multiplies the vertex colour into the emissive light of a material that has no lighting.
  put('winter lanterns',g,lit).receiveShadows=false;
  if(shade)for(const m of cast){shade.addShadowCaster(m,false);const map=shade.getShadowMap?.();if(map)map.refreshRate=map.refreshRate;}
  const b=data.bulbs,all=b.length/4,n=low?Math.min(all,2100):lite?Math.min(all,3200):all,list=[];for(let i=0;i<n;i++)list.push([b[i*4]/512,b[i*4+1]/512,b[i*4+2]/512,(b[i*4+3]>>3)/1000,b[i*4+3]&7]);
  quads('winter bulbs',list,BULB_VS,BULB_FS,B.Constants.ALPHA_ADD);
  const w=data.wires,lines=[];for(let i=0;i<w.length;i+=6)lines.push([new B.Vector3(w[i]/512,w[i+1]/512,w[i+2]/512),new B.Vector3(w[i+3]/512,w[i+4]/512,w[i+5]/512)]);
  const wire=B.MeshBuilder.CreateLineSystem('winter wires',{lines},s);wire.color=new B.Color3(.045,.045,.05);wire.isPickable=false;wire.freezeWorldMatrix();meshes.push(wire);
 }
 const sleigh=(()=>{let k=77;const r=()=>(k=k*16807%2147483647)/2147483647,m=quads('winter santa',[[0,0,0,1,-1],...Array.from({length:low?34:lite?60:130},()=>[r(),r(),r(),.07+r()*.10,r()])],SANTA_VS,SANTA_FS,B.Constants.ALPHA_PREMULTIPLIED,['ride']),t=new B.Texture(DIR+'santa.webp',s,true);t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;m.material.setTexture('sheet',t);m.material.onBindObservable.add(()=>{const a=santaAt(clock);if(a)m.material.getEffect().setFloat4('ride',a.u,a.side,a.half,a.fade);});return m;})();
 flakes();quads('winter fire',FIRES.flatMap(([x,y,z,k],i)=>[[x,y+.15,z,k,2+i*.1],[x,y,z,k,.1+i*.17]]),FIRE_VS,FIRE_FS,B.Constants.ALPHA_ADD);
 for(const m of s.materials)if(TAKES.test(m.name))frost(B,m);
 const ready=fetch(FILE).then(r=>{if(!r.ok)throw Error(FILE+' '+r.status);return r.arrayBuffer();}).then(b=>dress(unpack(b))).catch(e=>console.warn('Winter dressing unavailable',e));
 return {ready,meshes,advance(dt){clock=(clock+Math.min(dt,.1))%3520;/* whole rounds of the sleigh */sleigh.setEnabled(!!santaAt(clock));if(bank&&bank.material!==world.ground.material)bank.material=world.ground.material;},dispose(){gone=true;}};
}
return {sky,sea,swell,frost,ground,unpack,santaAt,SANTA,FIRES,TAKES,start};
})();
modules['world.js']=(()=>{
const half=typeof modules!=='undefined'&&modules['graphics.js']?.MAP300==='bday'?[36.5,26]:[35.5,29.5]; // legacy AI/navigation bounds
// Physical inner faces of the visible .25m-thick quay fences, shared with the renderer.
const fenceX235=36.5,fenceZ235=30.5,fenceWidth235=.25;
const playerHalf235=half[1]<27?half.slice():[fenceX235-fenceWidth235/2,fenceZ235-fenceWidth235/2];
const playerRadius235=.42;
const BDAY=typeof modules!=='undefined'&&modules['graphics.js']?.MAP300==='bday',WINTER=typeof modules!=='undefined'&&!!modules['graphics.js']?.WINTER373;
// B-Day: blue comes ashore between the landing craft, red holds the ridge behind the bunker.
const spawns=BDAY?{blue:[[-33.2,-14.2],[-33.2,1.6],[-33.2,15.4],[-33.2,-6.4],[-32.8,10.2],[-33.2,-19]],red:[[34,-14.2],[34.8,0],[33.8,15.4],[34.6,-6.2],[34.6,6],[34,-20.2]]}:{blue:[[-33,-9],[-33,0],[-33,9]],red:[[33,-9],[33,0],[33,9]]};
const objects=[]; const ramps=[],waters=[];// waters: [x0,x1,z0,z1] nobody can walk into; bullets, eyes and grenades pass over it
const box=(x,z,w,d,h,kind,y=0)=>objects.push({x,z,w,d,h,kind,y});
const cargo=(x,z,axis,c,y=0,open=false,len=9.2)=>{const w=axis==='x'?len:3.4,d=axis==='x'?3.4:len;if(open){for(const s of [-1,1])axis==='x'?box(x,z+s*1.59,w,.22,3.1,c,y):box(x+s*1.59,z,.22,d,3.1,c,y);box(x,z,w,d,.22,c,y+2.88);}else box(x,z,w,d,3.1,c,y);};
if(!BDAY)for(const s of [-1,1]){const z=s*21;cargo(-20,z,'x',s<0?'red':'green');cargo(-20,z,'x','dark',3.1);cargo(-9.1,z,'x','green');cargo(9.1,z,'x','red');cargo(20,z,'x','blue');cargo(20,z,'x','dark',3.1);cargo(0,z,'z','blue',0,true,8.6);cargo(0,z,'z','red',3.1,false,8.6);cargo(-29,s*19,'z','blue');cargo(29,s*19,'z','green');}
if(!BDAY)for(const s of [-1,1]){cargo(s*28,0,'z',s<0?'blue':'red',0,false,7);cargo(s*12.1,s*6.3,'z',s<0?'green':'red',0,false,6.8);box(s*5.7,-s*4.6,4.1,1,1.25,'concrete');box(s*11.6,-s*9.9,4.1,1,1.25,'concrete');for(const [x,z] of [[19,-7.3],[23,8.6],[23,10.6]])box(s*x,s*z,1.6,1.6,1.35,'wood');box(s*31.7,-s*16,1,4.1,1.25,'concrete');}
if(!BDAY)ramps.push({x:-29,z:-10.4,sign:-1},{x:29,z:10.4,sign:1});
// 3.0 Harbor Day: quay clutter that is real cover. Every group is point-symmetric for both teams and
// owns one box collider (local w along x); the visuals are CC0 Poly Haven models drawn as thin instances.
const HARBOR3_GROUPS=Object.freeze({
 car:{w:1.9,d:4.45,h:1.42,items:[['covered_car',0,0,0,0]]},
 barriers:{w:3.2,d:.5,h:1.12,items:[['jersey_barrier',-.8,0,0,0],['jersey_barrier',.8,0,0,0]]},
 barrels:{w:1.95,d:.72,h:.95,items:[['barrel_blue',-.64,0,0,0],['barrel_rust',.02,.04,0,1.2],['barrel_blue',.66,-.03,0,2.4],['jerrycan',1.18,.08,0,1.7,true]]},
 palletBoxes:{w:1.2,d:1,h:.86,items:[['pallet',0,0,0,0],['cardboard_box',-.3,-.2,.15,0],['cardboard_box',.18,-.22,.15,.25],['cardboard_box',-.25,.26,.15,1.57],['cardboard_box',.22,.25,.15,1.4],['cardboard_box',-.04,-.08,.49,.3]]},
 palletCrates:{w:1.2,d:1,h:.86,items:[['pallet',0,0,0,0],['wooden_crate',0,-.23,.15,0],['wooden_crate',0,.23,.15,0],['wooden_crate',0,0,.49,1.57]]},
 palletStack:{w:1.2,d:1,h:.84,items:[0,1,2,3,4,5].map(i=>['pallet',(i%2)*.03,((i*7)%3)*.02,i*.14,(i%3-1)*.04])},
 trash:{w:1.8,d:.62,h:.95,items:[['trash_can',0,0,0,0]]},
 tyres:{w:1.4,d:.7,h:.66,items:[0,1,2,3].flatMap(i=>[['tyre',-.36,0,.08+i*.16,i*.7,false,true],['tyre',.36,.02,.08+i*.16,i*.5+.3,false,true]])},
 utility:{w:.56,d:.46,h:1.13,items:[['utility_box',0,0,0,0]]},
 crates:{w:.55,d:.45,h:.78,items:[['plastic_crate',0,0,0,0],['plastic_crate',.01,0,.26,.05],['plastic_crate',-.01,.01,.52,-.04]]},
 forklift:{w:1.16,d:3.4,h:2.05,items:[['forklift',0,0,0,0]]},
 floodStand:{w:.7,d:.7,h:2.2,items:[['flood_light',0,0,0,0]]},
 generator:{w:.82,d:.56,h:.58,items:[['generator',0,0,0,0]]},
 propane:{w:.9,d:.4,h:.56,items:[['propane_tank',-.24,0,0,0],['propane_tank',.24,.03,0,.8]]}
});
const HARBOR3_LAYOUT=Object.freeze([
 ['car',-24,27.5,Math.PI/2],['car',13,27.8,Math.PI/2+.08],
 ['barriers',-8,26.2,0],['barriers',3,14.2,0],['barriers',-21.5,-13.4,0],
 ['barrels',-13.6,18.74,0],['barrels',15,29.6,0],['barrels',-35.97,-24.8,Math.PI/2],
 ['palletBoxes',6.5,28.6,.1],['palletBoxes',-35.8,5.5,Math.PI/2],['palletCrates',9.6,9.2,0],['palletStack',-27.5,25.3,.2],
 ['trash',28.5,29.66,0],['tyres',-33.6,28.95,0],['utility',-36.12,24.3,Math.PI/2],['crates',18.4,18.8,0],['propane',4.2,29.9,0],
 ['forklift',-13.6,14.9,Math.PI/2],['floodStand',9.2,4.4,-Math.PI/2],['generator',9.5,3.2,Math.PI/2]
]);
const harbor3Props=[];
if(!BDAY)for(const [type,x,z,rot] of HARBOR3_LAYOUT){const g=HARBOR3_GROUPS[type],swap=Math.abs(Math.sin(rot))>.7;for(const k of [1,-1]){const o={x:k*x,z:k*z,w:swap?g.d:g.w,d:swap?g.w:g.d,h:g.h,kind:'prop',y:0,prop:type};objects.push(o);harbor3Props.push({type,x:k*x,z:k*z,rot:k<0?rot+Math.PI:rot,o});}}
// v373 Winter Event: the tree, the stalls, the fires, the snowmen and the rest that a player can walk into. Same places as in tools/winter_v373/build.py.
const WINTER_LAYOUT=[[0,0,2.2,2.2,4.6,'tree'],[17.6,12.6,.7,.7,.9,'fire basket'],[9,17.95,2.9,1.6,2.4,'stall'],[30.35,-3.7,.6,.6,.9,'burning drum'],[6.2,23.2,.8,.8,1.6,'snowman'],[23.9,-18.8,.8,.8,1.6,'snowman'],[9.75,6.9,.8,.8,1.6,'snowman'],[21.3,-3,1.5,.9,.45,'sled'],[35.55,2.6,.9,1.7,.9,'logs'],[24.6,2.5,.6,.6,.95,'sign'],[3.1,-4.6,.9,.9,.45,'presents'],[12.1,10.35,.8,.6,.4,'presents']];
if(WINTER)for(const [x,z,w,d,h,prop] of WINTER_LAYOUT)for(const k of x||z?[1,-1]:[1])objects.push({x:k*x,z:k*z,w,d,h,kind:'prop',y:0,prop});
// B-Day (v416): the owner's tactical map, west to east: beach, village and cathedral, river with its bridges, city with the square, bunkers on the ridge.
// tools/bday_v416 writes this file's numbers and assets/models/bday/map_v419.bin (what is seen); here: [x, z, width, depth, height, kind, y] of every
// solid piece, the water, the stairs, the doors, props, fires and scars, and the spots that join the bots' grid.
// bday416:begin
const MAP416={"spots":[[7.375,-14.625],[8.25,-13.75],[9.375,-13.75],[-15.125,3.5],[-15.625,3.125],[-16.625,1.375],[-6.625,5.375],[-7.875,3.875],[-8.625,3.375],[-22.625,1.375],[-21,3.375],[-20.625,3.375],[13.125,-10.5],[13.125,-13.125],[12.625,-13.625],[23.375,-10.625],[25,-9.625],[25.375,-8],[23.625,10],[24.75,9.875],[25.375,7.375],[-6.625,9.375],[-6.625,6.5],[-6.625,5.375],[-6.625,17.375],[-6.625,15.375],[-2.625,20.375],[-3.375,20.125],[-4.625,19.375],[-18.625,17.375],[-16.625,18.625],[-16.125,18.625],[-16,18.875],[-16,19.375],[9.375,17.375],[7.875,18.125],[5.375,18],[27.5,11.375],[27.5,8.5],[27.5,8.125],[27.375,7.375],[9.125,22.5],[7.625,22],[5.625,20],[5.375,19.375],[-18.625,5.875],[-16.875,8.125],[-16.375,9],[-14.875,9],[-14.625,8.5],[-14.625,7.375],[2.5,-20.25],[34.25,9.75],[34.25,10.75],[33,13],[31.75,15.5],[31,15.5],[18.25,-22.25],[15.5,-22.25],[-19.75,22.25],[-21.25,22.25],[10.5,12.25],[7.75,11.25],[5.75,11.25],[5.75,8.5],[5.75,6.5],[7.25,5.75],[8,5.75],[8.5,3],[9,1.75],[11,-0.25],[13,-2],[13.25,-4.75],[13.5,-7.5],[13.5,-9.75],[14.25,-9.75],[-4.25,-15],[-4.25,-12.25],[-1.75,-11],[1,-10.75],[3.5,-10.75],[12.5,22.25],[13.75,21.75],[15.75,19.75],[17,19.75],[19.25,18],[24.75,18],[24.75,15.25],[24.75,12.5],[24.75,10.5],[23.75,10],[24.75,-10.75],[24.75,-13.5],[24.75,-16.25],[24.75,-18],[22.75,-20],[-17.25,-16.75],[-15.5,-16.75],[9.5,-6.25],[12.25,-6.25],[15,-6.25],[15.5,-6.25],[17.5,-17.25],[20,-17.25],[22.75,-18],[25.5,-18],[30.75,12.75],[32,12.75],[32,15.25],[-14.5,-11.5],[-14.5,-14.25],[-14.25,-16],[-29,-12],[-29.25,-10.75],[-12,3.5],[-13.75,3.5],[-14.25,4.25],[-14.25,6],[-7.25,-5.75],[-7.25,-4.5],[-9,-3.5],[-9,-2],[-7,0],[-7,2.75],[-6.5,4.75],[-6.25,7.5],[-6,10.25],[-6,13],[-6,15],[-7,17.5],[-9.75,17.5],[-12.5,17.5],[-14.25,17],[-14.5,15],[-13,14.25],[-22.75,-17.25],[-23.25,-17.25],[15,-18],[15,-20.75],[15,-21.75],[-14.25,24.75],[-11.5,24.75],[19.75,-6.25],[17,-6.25],[14.25,-6.25],[13.5,-6.25],[13.5,-9],[-15.25,-6],[-15.25,-4.5],[18.5,-2.75],[18.5,-0.75],[13.5,-16.5],[13.5,-13.75],[13.5,-11],[13.5,-10],[-5.5,-18.5],[-7.75,-18.5],[-7.75,-16.75],[-7.25,-15.5],[-7.25,-12.75],[-7.25,-11],[-8.75,-11],[-26,-9.25],[-24.25,-9.25],[-23.5,-6.5],[-23.5,-4.5],[-22.25,-4],[-20.5,-4],[-20,-1.25],[-20,1.5],[-20,3],[-22.25,3.5],[-23,5],[-23,7.75],[-23,10]],"objects":[[-5.2,-22.35,0.7,0.7,1.5,0,0],[5.2,-22.35,0.7,0.7,1.5,0,0],[0,-22.35,10.4,0.32,1.08,2,0],[-5.2,-17.15,0.7,0.7,1.5,0,0],[5.2,-17.15,0.7,0.7,1.5,0,0],[0,-17.15,10.4,0.32,1.08,2,0],[-5.6,-3.7,0.7,0.7,1.5,0,0],[5.6,-3.7,0.7,0.7,1.5,0,0],[0,-3.7,11.2,0.32,1.08,2,0],[-5.6,3.7,0.7,0.7,1.5,0,0],[5.6,3.7,0.7,0.7,1.5,0,0],[0,3.7,11.2,0.32,1.08,2,0],[-5.2,17.15,0.7,0.7,1.5,0,0],[5.2,17.15,0.7,0.7,1.5,0,0],[0,17.15,10.4,0.32,1.08,2,0],[-5.2,22.35,0.7,0.7,1.5,0,0],[5.2,22.35,0.7,0.7,1.5,0,0],[0,22.35,10.4,0.32,1.08,2,0],[0,9.32,8,0.25,0.42,2,0],[0,12.18,8,0.25,0.42,2,0],[-2.6,-10.2,1.44,0.44,0.53,3,0],[2.3,-11.6,1.44,0.44,0.53,3,0],[-25.1,-24.3,0.62,3.4,1.75,0,0],[-25.1,-14.25,0.62,5.5,1.75,0,0],[-25.1,-11.1,0.62,0.8,0.8,0,0],[-25.1,-8.25,0.62,0.7,1.2,0,0],[-25.1,-5.55,0.62,4.7,1.75,0,0],[-25.1,5.55,0.62,4.7,1.75,0,0],[-25.1,8.15,0.62,0.5,1.2,0,0],[-25.1,11.2,0.62,0.8,1.2,0,0],[-25.1,14.3,0.62,5.4,1.75,0,0],[-25.1,24.3,0.62,3.4,1.75,0,0],[-34.35,-11.7,9.3,0.24,1.75,2,0],[-34.35,-8.7,9.3,0.24,1.75,2,0],[-34.35,5.1,9.3,0.24,1.75,2,0],[-34.35,8.1,9.3,0.24,1.75,2,0],[-34.7,20.5,6.6,3.8,1.2,2,0],[-29.4,-15.6,1.65,1.56,1.15,2,0],[-28.4,-4.4,1.7,1.75,1.15,2,0],[-29.8,1.6,1.82,1.8,1.15,2,0],[-27.8,12.4,1.56,1.46,1.15,2,0],[-31.2,14.6,1.43,1.54,1.15,2,0],[-28.6,-20.6,1.79,1.81,1.15,2,0],[-28.62,-8.23,0.81,0.72,0.69,3,0],[-28.05,-7.9,0.81,0.72,0.69,3,0],[-27.48,-7.57,0.81,0.72,0.69,3,0],[-27.4,-12.75,0.44,1.74,0.69,3,0],[-27.75,8.2,1.74,0.44,0.69,3,0],[-28.4,19.9,0.44,2.04,0.86,3,0],[-28.95,-24.7,5.3,2.6,2.2,2,0],[-33.59,-23.86,0.28,0.28,1.4,1,0],[-32.63,-16.48,0.28,0.28,1.4,1,0],[-31.59,-7.09,0.28,0.28,1.4,1,0],[-32.32,-1.01,0.28,0.28,1.4,1,0],[-32.48,4.14,0.28,0.28,1.4,1,0],[-31.94,11.59,0.28,0.28,1.4,1,0],[-31.63,15.37,0.28,0.28,1.4,1,0],[-26.1,-6.4,1.01,0.8,0.55,1,0],[-26.2,13.6,0.71,0.71,0.9,2,0],[-26.7,14.2,0.62,0.62,0.9,2,0],[-22,5.3,0.75,0.6,6.8,0,0],[-22,5.9,0.75,0.6,7.2,0,0],[-22,6.25,0.75,0.11,1.5,0,0],[-22,6.25,0.75,0.11,3.31,0,3.89],[-22,6.57,0.75,0.52,1.5,0,0],[-22,6.57,0.75,0.52,3.72,0,3.89],[-22,6.91,0.75,0.16,1.5,0,0],[-22,6.91,0.75,0.16,4.12,0,3.89],[-22,7.05,0.75,0.11,1.5,0,0],[-22,7.05,0.75,0.11,4.52,0,3.89],[-22,7.35,0.75,0.5,8.4,0,0],[-22,7.85,0.75,0.5,8.8,0,0],[-22,8.35,0.75,0.5,9.2,0,0],[-22,8.97,0.75,0.75,9.6,0,0],[-22,9.38,0.75,0.05,4.5,0,0],[-22,9.38,0.75,0.05,3.2,0,6.8],[-22,9.66,0.75,0.53,2.52,0,1.98],[-22,9.66,0.75,0.53,3.2,0,6.8],[-22,9.99,0.75,0.13,2.52,0,1.98],[-22,9.99,0.75,0.13,3.6,0,6.8],[-22,10.5,0.75,0.88,2.52,0,1.98],[-22,10.5,0.75,0.88,4.2,0,6.8],[-22,11.01,0.75,0.13,2.52,0,1.98],[-22,11.01,0.75,0.13,3.6,0,6.8],[-22,11.21,0.75,0.26,2.52,0,1.98],[-22,11.21,0.75,0.26,2.8,0,6.8],[-22,11.47,0.75,0.26,2.52,0,1.98],[-22,11.47,0.75,0.26,2.4,0,6.8],[-22,11.62,0.75,0.05,4.5,0,0],[-22,11.62,0.75,0.05,2.4,0,6.8],[-22,11.88,0.75,0.45,8.8,0,0],[-22,12.32,0.75,0.45,7.6,0,0],[-22,12.78,0.75,0.45,6.4,0,0],[-22,13.45,0.75,0.9,5.2,0,0],[-22,14.12,0.75,0.45,1.5,0,0],[-22,14.12,0.75,0.45,1.52,0,3.29],[-22,14.57,0.75,0.45,1.5,0,0],[-22,14.57,0.75,0.45,1.12,0,3.29],[-22,15.1,0.75,0.6,4.4,0,0],[-22,15.7,0.75,0.6,4,0,0],[-21.73,5,0.55,0.7,6.4,0,0],[-21.17,5,0.55,0.7,6.9,0,0],[-20.55,5,0.7,0.7,1.5,0,0],[-20.55,5,0.7,0.7,2.09,0,4.81],[-20.06,5,0.28,0.7,1.5,0,0],[-20.06,5,0.28,0.7,1.59,0,4.81],[-19.71,5,0.42,0.7,1.5,0,0],[-19.71,5,0.42,0.7,2.09,0,4.81],[-19.03,5,0.93,0.7,6.9,0,0],[-18.33,5,0.47,0.7,6.8,0,0],[-17.4,5,1.4,0.7,1.5,0,0],[-17.4,5,1.4,0.7,2.09,0,4.81],[-15.95,5,1.5,0.7,6.9,0,0],[-15.11,5,0.18,0.7,4.03,0,2.38],[-14.36,5,1.32,0.7,3.62,0,2.38],[-13.45,5,0.5,0.7,6,0,0],[-12.9,5,0.6,0.7,4.8,0,0],[-12.45,5,0.3,0.7,2,0,0],[-11.35,5,1.9,0.7,0.4,0,0],[-10.15,5,0.5,0.7,1.6,0,0],[-9.58,5,0.63,0.7,3.2,0,0],[-8.95,5,0.63,0.7,4,0,0],[-8.32,5,0.63,0.7,4.4,0,0],[-21.55,16,0.9,0.7,4.4,0,0],[-21.02,16,0.17,0.7,1.5,0,0],[-21.02,16,0.17,0.7,0.29,0,4.51],[-20.81,16,0.25,0.7,1.5,0,0],[-20.81,16,0.25,0.7,0.69,0,4.51],[-20.4,16,0.56,0.7,1.5,0,0],[-20.4,16,0.56,0.7,1.09,0,4.51],[-19.99,16,0.25,0.7,1.5,0,0],[-19.99,16,0.25,0.7,1.49,0,4.51],[-19.78,16,0.17,0.7,1.5,0,0],[-19.78,16,0.17,0.7,1.89,0,4.51],[-19.35,16,0.7,0.7,6.8,0,0],[-18.7,16,0.6,0.7,7,0,0],[-18.32,16,0.17,0.7,1.5,0,0],[-18.32,16,0.17,0.7,2.09,0,4.71],[-17.62,16,1.23,0.7,1.5,0,0],[-17.62,16,1.23,0.7,1.69,0,4.71],[-16.72,16,0.57,0.7,6.4,0,0],[-16.15,16,0.57,0.7,6.8,0,0],[-15.58,16,0.57,0.7,7,0,0],[-15.21,16,0.18,0.7,4.43,0,2.38],[-15.06,16,0.12,0.7,4.03,0,2.38],[-14.93,16,0.15,0.7,4.62,0,2.38],[-14.7,16,0.3,0.7,4.43,0,2.38],[-14.27,16,0.57,0.7,4.03,0,2.38],[-13.89,16,0.18,0.7,4.43,0,2.38],[-13,16,1.6,0.7,7,0,0],[-8,5.9,0.7,1.8,4.8,0,0],[-8,7.05,0.7,0.5,3.2,0,0],[-8,7.4,0.7,0.2,0.8,0,0],[-8,8.5,0.7,2,0.4,0,0],[-8,9.65,0.7,0.3,1.6,0,0],[-8,10.05,0.7,0.5,2.8,0,0],[-8,10.37,0.7,0.13,1.4,0,0],[-8,10.53,0.7,0.2,1.4,0,0],[-8,10.85,0.7,0.44,1.4,0,0],[-8,10.85,0.7,0.44,0.38,0,3.22],[-8,11.23,0.7,0.33,1.4,0,0],[-8,11.23,0.7,0.33,0.78,0,3.22],[-8,11.8,0.7,0.8,4.8,0,0],[-12.2,12.8,0.6,1.2,15.2,0,0],[-12.2,13.66,0.6,0.51,7.12,0,2.08],[-12.2,13.66,0.6,0.51,3.39,0,11.8],[-12.2,14.25,0.6,0.68,7.12,0,2.08],[-12.2,14.25,0.6,0.68,3,0,11.8],[-12.2,14.75,0.6,0.31,7.12,0,2.08],[-12.2,14.75,0.6,0.31,2.6,0,11.8],[-12.2,15,0.6,0.2,9.2,0,0],[-12.2,15,0.6,0.2,2.6,0,11.8],[-12.2,15.41,0.6,0.63,13.6,0,0],[-12.2,16.04,0.6,0.62,12,0,0],[-8,12.5,0.6,0.6,14.4,0,0],[-8,13.1,0.6,0.6,14.8,0,0],[-8,13.93,0.6,1.05,7.12,0,2.08],[-8,13.93,0.6,1.05,3.2,0,11.8],[-8,14.52,0.6,0.14,7.12,0,2.08],[-8,14.52,0.6,0.14,3,0,11.8],[-8,14.66,0.6,0.13,7.12,0,2.08],[-8,14.66,0.6,0.13,2.6,0,11.8],[-8,14.81,0.6,0.18,7.12,0,2.08],[-8,14.81,0.6,0.18,3,0,11.8],[-8,15,0.6,0.2,9.2,0,0],[-8,15,0.6,0.2,2.6,0,11.8],[-8,15.73,0.6,1.25,14,0,0],[-11.9,12.2,0.6,0.6,14.8,0,0],[-11.3,12.2,0.6,0.6,15.4,0,0],[-10.89,12.2,0.22,0.6,9.2,0,0],[-10.89,12.2,0.22,0.6,3.63,0,11.77],[-10.69,12.2,0.18,0.6,9.2,0,0],[-10.69,12.2,0.18,0.6,3.43,0,11.77],[-10.38,12.2,0.45,0.6,5,0,0],[-10.38,12.2,0.45,0.6,2.92,0,6.28],[-10.38,12.2,0.45,0.6,3.63,0,11.77],[-10.12,12.2,0.05,0.6,5,0,0],[-10.12,12.2,0.05,0.6,2.92,0,6.28],[-10.12,12.2,0.05,0.6,3.03,0,11.77],[-9.95,12.2,0.29,0.6,5,0,0],[-9.95,12.2,0.29,0.6,2.92,0,6.28],[-9.95,12.2,0.29,0.6,3.63,0,11.77],[-9.75,12.2,0.11,0.6,5,0,0],[-9.75,12.2,0.11,0.6,2.92,0,6.28],[-9.75,12.2,0.11,0.6,3.43,0,11.77],[-9.56,12.2,0.28,0.6,9.2,0,0],[-9.56,12.2,0.28,0.6,3.63,0,11.77],[-9.31,12.2,0.22,0.6,9.2,0,0],[-9.31,12.2,0.22,0.6,3.03,0,11.77],[-8.9,12.2,0.6,0.6,14.4,0,0],[-8.3,12.2,0.6,0.6,14.8,0,0],[-11.9,16.35,0.6,0.6,10.8,0,0],[-11.3,16.35,0.6,0.6,10,0,0],[-10.89,16.35,0.22,0.6,9.2,0,0],[-10.69,16.35,0.18,0.6,8.8,0,0],[-10.53,16.35,0.14,0.6,4.6,0,0],[-10.53,16.35,0.14,0.6,3.11,0,6.08],[-10.3,16.35,0.31,0.6,4.6,0,0],[-10.3,16.35,0.31,0.6,2.72,0,6.08],[-10.12,16.35,0.05,0.6,4.6,0,0],[-10.12,16.35,0.05,0.6,3.11,0,6.08],[-10.04,16.35,0.13,0.6,4.6,0,0],[-10.04,16.35,0.13,0.6,2.72,0,6.08],[-9.84,16.35,0.27,0.6,4.6,0,0],[-9.84,16.35,0.27,0.6,3.11,0,6.08],[-9.56,16.35,0.28,0.6,9.2,0,0],[-9.31,16.35,0.22,0.6,9.2,0,0],[-8.9,16.35,0.6,0.6,11.6,0,0],[-8.3,16.35,0.6,0.6,13.2,0,0],[-12.2,12.2,1,1,8.4,0,0],[-12.2,16.35,1,1,8.4,0,0],[-8,12.2,1,1,8.4,0,0],[-8,16.35,1,1,8.4,0,0],[-21.4,4.35,0.7,0.7,4.6,0,0],[-21.4,16.65,0.7,0.7,4.6,0,0],[-16,4.35,0.7,0.7,4.6,0,0],[-16,16.65,0.7,0.7,4.6,0,0],[-12.75,4.35,0.7,0.7,2.6,0,0],[-19,8.1,0.68,0.68,5.6,0,0],[-15.6,8.1,0.68,0.68,2.3,0,0],[-12.6,8.1,0.68,0.68,1.1,0,0],[-19,12.9,0.68,0.68,4.6,0,0],[-15.6,12.9,0.68,0.68,5.4,0,0],[-20.6,6.49,2,2.18,0.26,0,2.64],[-19.93,7.94,0.67,0.72,0.26,0,2.64],[-16.44,6.35,0.94,1.5,0.47,0,0],[-19.41,7.67,0.07,0.85,0.85,1,2.9],[-15.2,10.6,2.2,2.2,0.9,0,0],[-21.2,14.8,1.39,1.39,0.43,0,0],[-9.7,10.75,1,1.7,1.05,0,0],[-20.6,10,0.5,1.9,0.85,1,0],[-18,9.4,0.5,1.9,0.85,1,0],[-17.7,11.6,0.5,1.9,0.85,1,0],[-13,10.4,0.5,1.9,0.85,1,0],[-22.3,-5,0.6,0.42,7.1,0,0],[-21.95,-5,0.1,0.42,1,0,0],[-21.95,-5,0.1,0.42,4.6,0,2.5],[-21.4,-5,1,0.42,1,0,0],[-21.4,-5,1,0.42,1.5,0,2.5],[-21.4,-5,1,0.42,1.6,0,5.5],[-20.3,-5,1.2,0.42,7.1,0,0],[-19.65,-5,0.1,0.42,4.45,0,2.35],[-19.2,-5,0.8,0.42,1.65,0,2.35],[-19.2,-5,0.8,0.42,0.9,0,5.5],[-18.7,-5,0.2,0.42,1.65,0,2.35],[-18.7,-5,0.2,0.42,0.5,0,5.5],[-18.45,-5,0.3,0.42,3.25,0,2.35],[-17.95,-5,0.7,0.42,4.8,0,0],[-17.07,-5,1.07,0.42,4,0,0],[-16.27,-5,0.53,0.42,3.6,0,0],[-22.4,-16,0.4,0.42,4.8,0,0],[-21.95,-16,0.5,0.42,1,0,0],[-21.95,-16,0.5,0.42,3.1,0,2.5],[-21.45,-16,0.5,0.42,1,0,0],[-21.45,-16,0.5,0.42,3.5,0,2.5],[-20.9,-16,0.6,0.42,6.6,0,0],[-20.55,-16,0.1,0.42,4.25,0,2.35],[-20.23,-16,0.55,0.42,1.65,0,2.35],[-20.23,-16,0.55,0.42,1.2,0,5.4],[-19.67,-16,0.55,0.42,1.65,0,2.35],[-19.67,-16,0.55,0.42,1,0,5.4],[-19.3,-16,0.2,0.42,3.65,0,2.35],[-18.9,-16,0.6,0.42,5.6,0,0],[-18.33,-16,0.55,0.42,1,0,0],[-18.33,-16,0.55,0.42,2.3,0,2.5],[-17.77,-16,0.55,0.42,1,0,0],[-17.77,-16,0.55,0.42,1.5,0,2.5],[-17.45,-16,0.1,0.42,3.2,0,0],[-17.17,-16,0.47,0.42,2.4,0,0],[-16.7,-16,0.47,0.42,2,0,0],[-16.23,-16,0.47,0.42,1.6,0,0],[-22.6,-15.78,0.42,0.45,4.8,0,0],[-22.6,-15.32,0.42,0.45,4.4,0,0],[-22.6,-14.82,0.42,0.55,1,0,0],[-22.6,-14.82,0.42,0.55,1.5,0,2.5],[-22.6,-14.28,0.42,0.55,1,0,0],[-22.6,-14.28,0.42,0.55,1.1,0,2.5],[-22.6,-13.75,0.42,0.5,3.6,0,0],[-22.6,-13.25,0.42,0.5,3.2,0,0],[-22.6,-12.75,0.42,0.5,2.8,0,0],[-22.6,-12.25,0.42,0.5,3.2,0,0],[-22.6,-11.7,0.42,0.6,0.5,0,2.3],[-22.6,-11,0.42,0.8,1.3,0,2.3],[-22.6,-10.3,0.42,0.6,4.4,0,0],[-22.6,-9.7,0.42,0.6,4.8,0,0],[-22.6,-9.05,0.42,0.7,5.6,0,0],[-22.6,-8.65,0.42,0.1,1,0,0],[-22.6,-8.65,0.42,0.1,3.1,0,2.5],[-22.6,-8.35,0.42,0.5,1,0,0],[-22.6,-8.35,0.42,0.5,1.5,0,2.5],[-22.6,-8.35,0.42,0.5,0.1,0,5.5],[-22.6,-7.85,0.42,0.5,1,0,0],[-22.6,-7.85,0.42,0.5,1.5,0,2.5],[-22.6,-7.85,0.42,0.5,0.9,0,5.5],[-22.6,-7.08,0.42,1.04,6,0,0],[-22.6,-6.3,0.42,0.52,6.4,0,0],[-22.6,-5.52,0.42,1.04,6.9,0,0],[-16,-15.48,0.42,1.04,1.6,0,0],[-16,-14.7,0.42,0.52,2,0,0],[-16,-13.92,0.42,1.04,2.8,0,0],[-16,-13,0.42,0.8,2,0,0],[-16,-11.6,0.42,2,0.4,0,0],[-16,-10.3,0.42,0.6,1.6,0,0],[-16,-9.72,0.42,0.56,2.8,0,0],[-16,-9.17,0.42,0.56,3.2,0,0],[-16,-8.06,0.42,1.67,2.8,0,0],[-16,-6.67,0.42,1.11,3.2,0,0],[-16,-5.56,0.42,1.11,3.4,0,0],[-16.98,-5.4,1.35,0.3,0.26,0,2.64],[-22.12,-10.6,0.55,0.24,3.4,0,0],[-21.02,-10.6,1.65,0.24,3.2,0,0],[-19.82,-10.6,0.75,0.24,0.6,0,2.2],[-19.17,-10.6,0.55,0.24,0.2,0,2.2],[-18.5,-10.6,0.8,0.24,1.2,0,0],[-17,-8.52,1.3,0.88,0.45,0,0],[-21.96,-7.85,0.77,5.1,0.26,0,2.64],[-20.02,-7.85,1.55,5.1,0.26,0,2.64],[-18.09,-7.85,0.78,5.1,0.26,0,2.64],[-21.19,-7.49,0.78,4.37,0.26,0,2.64],[-18.86,-7.49,0.77,4.37,0.26,0,2.64],[-17.66,-8.6,0.08,2.6,0.9,1,2.9],[-17.2,-13.9,1.74,1.74,0.66,0,0],[-13.35,-5,0.5,0.42,4,0,0],[-12.88,-5,0.45,0.42,1,0,0],[-12.88,-5,0.45,0.42,2.3,0,2.5],[-12.38,-5,0.55,0.42,1,0,0],[-12.38,-5,0.55,0.42,2.7,0,2.5],[-11.85,-5,0.5,0.42,5.6,0,0],[-11.5,-5,0.2,0.42,3.65,0,2.35],[-10.85,-5,1.1,0.42,1.65,0,2.35],[-10.85,-5,1.1,0.42,0.6,0,5.4],[-10.25,-5,0.1,0.42,4.05,0,2.35],[-9.9,-5,0.6,0.42,6.8,0,0],[-9.05,-5,1.1,0.42,1,0,0],[-9.05,-5,1.1,0.42,1.5,0,2.5],[-9.05,-5,1.1,0.42,1.3,0,5.5],[-8.25,-5,0.5,0.42,6.8,0,0],[-13.35,-15.2,0.5,0.42,2,0,0],[-12.85,-15.2,0.5,0.42,1.2,0,0],[-11.7,-15.2,1.8,0.42,0.4,0,0],[-10.5,-15.2,0.6,0.42,2,0,0],[-9.9,-15.2,0.6,0.42,3.6,0,0],[-9.35,-15.2,0.5,0.42,1,0,0],[-9.35,-15.2,0.5,0.42,1.9,0,2.5],[-8.85,-15.2,0.5,0.42,1,0,0],[-8.85,-15.2,0.5,0.42,2.3,0,2.5],[-8.3,-15.2,0.6,0.42,5.6,0,0],[-13.6,-14.93,0.42,0.53,2,0,0],[-13.6,-14.4,0.42,0.53,2.4,0,0],[-13.6,-13.87,0.42,0.53,2.8,0,0],[-13.6,-13.35,0.42,0.5,1,0,0],[-13.6,-13.35,0.42,0.5,0.3,0,2.5],[-13.6,-12.85,0.42,0.5,1,0,0],[-13.6,-12.85,0.42,0.5,0.7,0,2.5],[-13.6,-11,0.42,3.2,3.4,0,0],[-13.6,-8.65,0.42,1.5,1.1,0,2.3],[-13.6,-7.35,0.42,1.1,3.4,0,0],[-13.6,-6.3,0.42,1,1,0,0],[-13.6,-6.3,0.42,1,0.9,0,2.5],[-13.6,-5.4,0.42,0.8,3.4,0,0],[-8,-14.75,0.42,0.9,6,0,0],[-8,-13.8,0.42,1,1,0,0],[-8,-13.8,0.42,1,1.5,0,2.5],[-8,-13.8,0.42,1,0.9,0,5.5],[-8,-12.7,0.42,1.2,6.9,0,0],[-8,-11.85,0.42,0.5,6.4,0,0],[-8,-11.3,0.42,0.6,3.65,0,2.35],[-8,-10.55,0.42,0.9,2.85,0,2.35],[-8,-9.85,0.42,0.5,5.2,0,0],[-8,-9.1,0.42,1,5.6,0,0],[-8,-8.05,0.42,1.1,1,0,0],[-8,-8.05,0.42,1.1,1.5,0,2.5],[-8,-8.05,0.42,1.1,0.5,0,5.5],[-8,-7.45,0.42,0.1,6.4,0,0],[-8,-7.15,0.42,0.5,6.8,0,0],[-8,-6.35,0.42,1.1,1,0,0],[-8,-6.35,0.42,1.1,4.4,0,2.5],[-8,-5.4,0.42,0.8,6.9,0,0],[-9.22,-14.07,2.04,1.47,0.24,0,2.81],[-11.26,-13.7,0.68,0.73,0.24,0,2.81],[-8.88,-12.97,1.36,0.73,0.24,0,2.81],[-9.2,-6.4,0.67,2.4,0.24,0,2.81],[-9.87,-5.6,0.67,0.8,0.24,0,2.81],[-8.53,-5.6,0.67,0.8,0.24,0,2.81],[-12.6,-10.8,1.28,1.28,0.52,0,0],[-22.1,-13.2,1.1,0.5,1.6,1,0],[-9.2,-6.3,1.5,0.75,0.78,1,0],[6.9,-7,0.6,0.45,2,0,0],[7.3,-7,0.2,0.45,1,0,0],[7.8,-7,0.8,0.45,1,0,0],[7.8,-7,0.8,0.45,0.3,0,2.5],[8.4,-7,0.4,0.45,3.2,0,0],[8.65,-7,0.1,0.45,4,0,0],[8.92,-7,0.45,0.45,2.4,0,2.4],[9.38,-7,0.45,0.45,3.6,0,2.4],[9.85,-7,0.5,0.45,4.8,0,2.4],[10.4,-7,0.6,0.45,8,0,0],[10.85,-7,0.3,0.45,1,0,0],[10.85,-7,0.3,0.45,1.7,0,2.5],[10.85,-7,0.3,0.45,1.7,0,5.8],[10.85,-7,0.3,0.45,0.2,0,9],[11.4,-7,0.8,0.45,1,0,0],[11.4,-7,0.8,0.45,1.7,0,2.5],[11.4,-7,0.8,0.45,1.7,0,5.8],[11.4,-7,0.8,0.45,0.6,0,9],[12.1,-7,0.6,0.45,10.2,0,0],[6.9,-16.2,0.6,0.45,9.6,0,0],[7.75,-16.2,1.1,0.45,1,0,0],[7.75,-16.2,1.1,0.45,1.7,0,2.5],[7.75,-16.2,1.1,0.45,1.7,0,5.8],[7.75,-16.2,1.1,0.45,0.5,0,9.1],[8.95,-16.2,1.3,0.45,10,0,0],[9.65,-16.2,0.1,0.45,7.6,0,2.4],[9.97,-16.2,0.55,0.45,1.8,0,2.4],[9.97,-16.2,0.55,0.45,1.7,0,5.8],[9.97,-16.2,0.55,0.45,0.9,0,9.1],[10.53,-16.2,0.55,0.45,1.8,0,2.4],[10.53,-16.2,0.55,0.45,1.7,0,5.8],[10.53,-16.2,0.55,0.45,1.3,0,9.1],[10.9,-16.2,0.2,0.45,8,0,2.4],[11.23,-16.2,0.47,0.45,10.4,0,0],[11.7,-16.2,0.47,0.45,10,0,0],[12.17,-16.2,0.47,0.45,10.4,0,0],[6.6,-15.8,0.45,0.8,9.6,0,0],[6.6,-15.12,0.45,0.55,1,0,0],[6.6,-15.12,0.45,0.55,1.7,0,2.5],[6.6,-15.12,0.45,0.55,1.7,0,5.8],[6.6,-15.12,0.45,0.55,0.6,0,9],[6.6,-14.58,0.45,0.55,1,0,0],[6.6,-14.58,0.45,0.55,1.7,0,2.5],[6.6,-14.58,0.45,0.55,1.7,0,5.8],[6.6,-14.58,0.45,0.55,0.2,0,9],[6.6,-14.05,0.45,0.5,8.8,0,0],[6.6,-13.53,0.45,0.55,8.4,0,0],[6.6,-12.97,0.45,0.55,7.6,0,0],[6.6,-12.65,0.45,0.1,4.4,0,2.4],[6.6,-12.27,0.45,0.65,1.8,0,2.4],[6.6,-12.27,0.45,0.65,0.6,0,5.8],[6.6,-11.72,0.45,0.45,1.8,0,2.4],[6.6,-11.72,0.45,0.45,0.2,0,5.8],[6.6,-11.35,0.45,0.3,3.2,0,2.4],[6.6,-10.95,0.45,0.5,5.2,0,0],[6.6,-10.35,0.45,0.7,4.4,0,0],[6.6,-9.72,0.45,0.55,1,0,0],[6.6,-9.72,0.45,0.55,1.5,0,2.5],[6.6,-9.18,0.45,0.55,1,0,0],[6.6,-9.18,0.45,0.55,0.7,0,2.5],[6.6,-8.65,0.45,0.5,3.2,0,0],[6.6,-8.17,0.45,0.47,2.8,0,0],[6.6,-7.7,0.45,0.47,2.4,0,0],[6.6,-7.23,0.45,0.47,2,0,0],[12.4,-15.2,0.4,2,10.4,0,0],[12.4,-13.95,0.4,0.5,8,0,2.4],[12.4,-13.2,0.4,1,7.6,0,2.4],[12.4,-12.65,0.4,0.1,10,0,0],[12.4,-12.05,0.4,1.1,4.2,0,0],[12.4,-12.05,0.4,1.1,3.8,0,5.8],[12.4,-11.02,0.4,0.97,9.6,0,0],[12.4,-10.07,0.4,0.93,10,0,0],[12.4,-9.05,0.4,1.1,4.2,0,0],[12.4,-9.05,0.4,1.1,1.7,0,5.8],[12.4,-9.05,0.4,1.1,0.6,0,9],[12.4,-8.25,0.4,0.5,9.6,0,0],[12.4,-7.75,0.4,0.5,10,0,0],[12.4,-7.25,0.4,0.5,10.4,0,0],[9.05,-15.1,0.84,1.4,0.47,0,0],[12.05,-15.15,0.3,1.5,0.28,0,2.82],[11.25,-10.8,1.9,7.1,0.28,0,2.82],[8.02,-15.8,2.35,0.2,0.28,0,2.82],[10.26,-12.65,0.12,3.3,0.85,0,3.1],[11.15,-15.53,2.1,0.84,0.28,0,6.12],[11.5,-14.27,1.4,1.67,0.28,0,6.12],[7.3,-7.4,2.2,2.2,0.71,0,0],[8.25,-11.8,1.3,1.6,1.5,0,0],[14.5,-7,0.6,0.45,7.6,0,0],[14.9,-7,0.2,0.45,4.4,0,2.8],[15.55,-7,1.1,0.45,1.4,0,2.8],[15.55,-7,1.1,0.45,1.4,0,5.8],[16.25,-7,0.3,0.45,4,0,2.8],[16.75,-7,0.7,0.45,6,0,0],[17.15,-7,0.1,0.45,3.2,0,2.8],[17.3,-7,0.2,0.45,1.2,0,2.8],[17.3,-7,0.2,0.45,0.4,0,5.2],[17.8,-7,0.8,0.45,1.2,0,2.8],[18.45,-7,0.5,0.45,2,0,2.8],[19.05,-7,0.7,0.45,4.4,0,0],[14.55,-15.6,0.7,0.45,7.6,0,0],[15.13,-15.6,0.47,0.45,4.8,0,2.4],[15.83,-15.6,0.93,0.45,4,0,2.4],[16.35,-15.6,0.1,0.45,6.4,0,0],[16.8,-15.6,0.8,0.45,4.8,0,0],[17.3,-15.6,0.2,0.45,3.2,0,0],[17.65,-15.6,0.5,0.45,1,0,0],[17.65,-15.6,0.5,0.45,0.6,0,2.2],[18.15,-15.6,0.5,0.45,1,0,0],[18.15,-15.6,0.5,0.45,0.2,0,2.2],[18.9,-15.6,1,0.45,2,0,0],[14.2,-14.6,0.4,2,7.6,0,0],[14.2,-13.32,0.4,0.55,1,0,0],[14.2,-13.32,0.4,0.55,1.7,0,2.5],[14.2,-13.32,0.4,0.55,1.8,0,5.8],[14.2,-12.78,0.4,0.55,1,0,0],[14.2,-12.78,0.4,0.55,1.7,0,2.5],[14.2,-12.78,0.4,0.55,1.4,0,5.8],[14.2,-12.28,0.4,0.45,7.2,0,0],[14.2,-11.32,0.4,1.45,6.8,0,0],[14.2,-10.5,0.4,0.2,4.4,0,2.4],[14.2,-9.85,0.4,1.1,1.8,0,2.4],[14.2,-9.85,0.4,1.1,1.4,0,5.8],[14.2,-9.2,0.4,0.2,5.2,0,2.4],[14.2,-8.05,0.4,2.1,7.6,0,0],[19.4,-15.35,0.45,0.5,1.6,0,0],[19.4,-14.85,0.45,0.5,1.2,0,0],[19.4,-14.35,0.45,0.5,0.8,0,0],[19.4,-12.75,0.45,2.7,0.4,0,0],[19.4,-11.1,0.45,0.6,2,0,0],[19.4,-10.2,0.45,1.2,3.2,0,0],[19.4,-9.05,0.45,1.1,1,0,0],[19.4,-9.05,0.45,1.1,1.1,0,2.5],[19.4,-8.25,0.45,0.5,3.6,0,0],[19.4,-7.5,0.45,1,4.2,0,0],[15.13,-13.91,1.47,2.98,0.28,0,2.92],[16.23,-14.28,0.73,0.75,0.28,0,2.92],[14.77,-9.81,0.73,5.22,0.28,0,2.92],[15.87,-10.93,1.47,1.49,0.28,0,2.92],[15.5,-8.69,0.73,2.98,0.28,0,2.92],[16.23,-9.06,0.73,0.75,0.28,0,2.92],[17.7,-14.2,1.39,1.39,0.57,0,0],[16.2,-10.3,2.4,0.6,1,1,0],[14.65,-12,1.2,0.45,1.7,1,0],[6.9,7,0.6,0.5,6.4,0,0],[7.9,7,1.4,0.5,1.3,0,0],[7.9,7,1.4,0.5,2.99,0,3.41],[9,7,0.8,0.5,6.4,0,0],[10.7,7,2.6,0.5,3.1,0,3.3],[12.55,7,1.1,0.5,6.4,0,0],[13.8,7,1.4,0.5,1.3,0,0],[13.8,7,1.4,0.5,2.99,0,3.41],[14.95,7,0.9,0.5,6.4,0,0],[15.8,7,0.8,0.5,6,0,0],[16.45,7,0.5,0.5,4.4,0,0],[17.15,7,0.9,0.5,3.6,0,0],[17.8,7,0.39,0.5,1.3,0,0],[17.8,7,0.39,0.5,0.55,0,3.45],[18.25,7,0.52,0.5,1.3,0,0],[18.25,7,0.52,0.5,0.95,0,3.45],[18.7,7,0.39,0.5,1.3,0,0],[18.7,7,0.39,0.5,1.35,0,3.45],[19.15,7,0.5,0.5,5.6,0,0],[7.4,16,1.6,0.5,6,0,0],[9,16,1.6,0.5,3.8,0,2.6],[10.5,16,1.4,0.5,6.4,0,0],[11.9,16,1.4,0.5,1.3,0,0],[11.9,16,1.4,0.5,2.99,0,3.41],[13,16,0.8,0.5,6.4,0,0],[13.8,16,0.8,0.5,4.8,0,0],[14.4,16,0.4,0.5,1.6,0,0],[15.75,16,2.3,0.5,0.4,0,0],[17.15,16,0.5,0.5,2.4,0,0],[17.65,16,0.5,0.5,4.4,0,0],[18.15,16,0.5,0.5,4.8,0,0],[18.65,16,0.5,0.5,5.6,0,0],[19.15,16,0.5,0.5,6.4,0,0],[6.6,7.28,0.5,0.55,6.8,0,0],[6.6,7.82,0.5,0.55,7.2,0,0],[6.6,8.45,0.5,0.7,1.3,0,0],[6.6,8.45,0.5,0.7,4.19,0,3.41],[6.6,9.07,0.5,0.53,1.3,0,0],[6.6,9.07,0.5,0.53,4.99,0,3.41],[6.6,9.42,0.5,0.17,1.3,0,0],[6.6,9.42,0.5,0.17,5.39,0,3.41],[6.6,9.8,0.5,0.6,8.8,0,0],[6.6,10.4,0.5,0.6,9.2,0,0],[6.6,10.8,0.5,0.19,2.96,0,2.24],[6.6,10.8,0.5,0.19,2.56,0,6.64],[6.6,11.04,0.5,0.29,2.96,0,2.24],[6.6,11.04,0.5,0.29,2.96,0,6.64],[6.6,11.5,0.5,0.64,2.96,0,2.24],[6.6,11.5,0.5,0.64,3.06,0,6.64],[6.6,11.96,0.5,0.29,2.96,0,2.24],[6.6,11.96,0.5,0.29,2.16,0,6.64],[6.6,12.2,0.5,0.19,2.96,0,2.24],[6.6,12.2,0.5,0.19,1.36,0,6.64],[6.6,12.45,0.5,0.3,7.6,0,0],[6.6,12.82,0.5,0.45,7.2,0,0],[6.6,13.28,0.5,0.45,6.8,0,0],[6.6,13.58,0.5,0.17,1.3,0,0],[6.6,13.58,0.5,0.17,3.39,0,3.41],[6.6,13.93,0.5,0.53,1.3,0,0],[6.6,13.93,0.5,0.53,2.99,0,3.41],[6.6,14.47,0.5,0.53,1.3,0,0],[6.6,14.47,0.5,0.53,2.59,0,3.41],[6.6,14.82,0.5,0.17,1.3,0,0],[6.6,14.82,0.5,0.17,2.19,0,3.41],[6.6,15.18,0.5,0.55,5.6,0,0],[6.6,15.72,0.5,0.55,6,0,0],[19.4,7.28,0.5,0.55,6.8,0,0],[19.4,7.82,0.5,0.55,7.2,0,0],[19.4,8.38,0.5,0.55,7.6,0,0],[19.4,8.92,0.5,0.55,8,0,0],[19.4,9.3,0.5,0.2,6.2,0,2.2],[19.4,9.73,0.5,0.65,6.6,0,2.2],[19.4,10.37,0.5,0.65,7,0,2.2],[19.4,10.8,0.5,0.19,3,0,2.2],[19.4,10.8,0.5,0.19,2.56,0,6.64],[19.4,11.6,0.5,1.41,5.2,0,0],[19.4,11.6,0.5,1.41,3.06,0,6.64],[19.4,12.35,0.5,0.1,9.2,0,0],[19.4,12.61,0.5,0.42,1.3,0,0],[19.4,12.61,0.5,0.42,5.79,0,3.41],[19.4,13.31,0.5,0.98,1.3,0,0],[19.4,13.31,0.5,0.98,5.39,0,3.41],[19.4,14.08,0.5,0.55,8.4,0,0],[19.4,14.62,0.5,0.55,8,0,0],[19.4,15.18,0.5,0.55,7.2,0,0],[19.4,15.72,0.5,0.55,6.8,0,0],[10.6,11.5,0.34,0.34,5,2,0],[15,11.5,0.34,0.34,3,2,0],[13.6,13.4,2.8,1.5,1.75,2,0],[8.1,9.7,1.6,1,1.15,2,0],[11.9,9.2,1.05,0.87,0.55,1,0],[17.6,12.4,0.91,1.07,0.55,1,0],[16.6,8,1.62,1.62,0.52,0,0],[9.6,14.4,1.28,1.28,0.57,0,0],[18,14.6,1.9,1.9,12,0,0],[9.2,-3.9,5.35,3.42,2,2,0],[16.6,3.8,0.44,2.44,0.86,3,0],[15.7,5.1,1.64,0.44,0.86,3,0],[16.9,-4.2,0.44,2.04,0.86,3,0],[7.2,4.3,0.44,1.84,0.69,3,0],[10.6,5,2.78,4.19,1.35,2,0],[14.7,-4.6,1.62,1.62,0.59,0,0],[12.6,5.7,1.2,0.6,0.7,0,0],[17.4,-1.9,1.09,0.98,0.55,1,0],[0.7,1.15,5.58,3.67,2.3,2,0],[-5.6,-1.95,0.44,2.14,0.86,3,0],[6.4,-1.6,0.44,2.04,0.69,3,0],[-12.4,1.75,5,2.24,2,2,0],[-17.3,-1.7,1.97,1.97,0.81,0,0],[-7.5,-2.8,1.84,0.44,0.86,3,0],[-20.8,1.4,0.44,2.04,0.86,3,0],[-23.2,-2,4.2,3,1.35,2,0],[-6,2.6,0.55,1.6,0.95,0,0],[-17.6,-19.2,4.43,2.68,1.6,2,0],[-11.2,-21,1.74,1.74,0.71,0,0],[-2.6,-20.4,0.44,2.04,0.86,3,0],[2.8,-18.65,0.44,1.94,0.86,3,0],[-6.3,-17.6,1.84,0.44,0.69,3,0],[11.6,-19.9,5.61,2.7,2.4,2,0],[17,-20.9,1.77,1.71,1.15,2,0],[18.6,-18.6,1.45,1.59,1.15,2,0],[-21.7,-18,1.84,0.44,0.69,3,0],[-18.6,20.4,4.15,2.5,1.35,2,0],[-9.6,18.9,1.74,1.74,0.76,0,0],[-13.8,21.3,0.44,1.84,0.86,3,0],[-2.8,18.7,0.44,1.84,0.86,3,0],[3,20.85,0.44,1.94,0.86,3,0],[10.4,20.3,4.39,2.47,1.6,2,0],[15.7,18.4,1.62,1.62,0.66,0,0],[18.7,21,1.84,0.44,0.69,3,0],[7.2,17.2,0.71,0.71,0.9,2,0],[-22.6,17.9,0.6,0.2,0.9,0,0],[-21.4,18.3,0.6,0.2,0.9,0,0],[-20.2,17.7,0.6,0.2,0.9,0,0],[-16,18,0.6,0.2,0.9,0,0],[-14.9,17.6,0.6,0.2,0.9,0,0],[21,-11.6,2.28,5.02,2,2,0],[21.2,11.4,3.67,5.99,2.1,2,0],[23.56,-24.35,1.4,3.3,1.23,0,0],[23.56,-14.3,1.4,6.2,1.23,0,0],[23.56,-6.8,1.4,5.2,1.23,0,0],[23.56,6.8,1.4,5.2,1.23,0,0],[23.56,14.3,1.4,6.2,1.23,0,0],[23.56,24.35,1.4,3.3,1.23,0,0],[26.43,-22,1.17,4.8,1.18,0,0],[26.43,-12.2,1.17,7.2,1.18,0,0],[26.43,12.2,1.17,7.2,1.18,0,0],[26.43,22,1.17,4.8,1.18,0,0],[25.6,0,0.44,3.44,1.02,3,0],[28.35,-2.95,0.7,1.1,2.45,0,0],[28.35,-1.45,0.7,1.9,1.05,0,0],[28.35,-1.45,0.7,1.9,0.85,0,1.6],[28.35,0,0.7,1,2.45,0,0],[28.35,1.45,0.7,1.9,1.05,0,0],[28.35,1.45,0.7,1.9,0.85,0,1.6],[28.35,2.95,0.7,1.1,2.45,0,0],[32.65,-3.05,0.7,0.9,2.45,0,0],[32.65,-2,0.7,1.2,1.05,0,0],[32.65,-2,0.7,1.2,0.85,0,1.6],[32.65,-1.1,0.7,0.6,2.45,0,0],[32.65,0,0.7,1.6,0.35,0,2.1],[32.65,2.15,0.7,2.7,2.45,0,0],[30.5,-3.15,3.6,0.7,2.45,0,0],[29.25,3.15,1.1,0.7,2.45,0,0],[30.5,3.15,1.4,0.7,0.35,0,2.1],[31.75,3.15,1.1,0.7,2.45,0,0],[30.5,0,5.7,7.7,0.55,0,2.45],[31.45,-4.75,1,1.7,0.51,0,0],[28.1,0,0.44,5.64,0.69,3,3],[30.6,3.2,2.84,0.44,0.52,3,3],[28.1,-16.8,0.6,0.8,2.4,0,0],[28.1,-15.3,0.6,2.2,1.05,0,0],[28.1,-15.3,0.6,2.2,0.8,0,1.6],[28.1,-13.8,0.6,0.8,2.4,0,0],[31.1,-16.65,0.6,1.1,2.4,0,0],[31.1,-15.4,0.6,1.4,0.3,0,2.1],[31.1,-14.05,0.6,1.3,2.4,0,0],[29.6,-16.9,2.4,0.6,2.4,0,0],[28.6,-13.7,0.4,0.6,2.4,0,0],[29.6,-13.7,1.6,0.6,1.05,0,0],[29.6,-13.7,1.6,0.6,0.8,0,1.6],[30.6,-13.7,0.4,0.6,2.4,0,0],[29.6,-15.3,4.3,4.5,0.55,0,2.4],[28.1,13.8,0.6,0.8,2.4,0,0],[28.1,15.3,0.6,2.2,1.05,0,0],[28.1,15.3,0.6,2.2,0.8,0,1.6],[28.1,16.8,0.6,0.8,2.4,0,0],[31.1,14.05,0.6,1.3,2.4,0,0],[31.1,15.4,0.6,1.4,0.3,0,2.1],[31.1,16.65,0.6,1.1,2.4,0,0],[28.6,13.7,0.4,0.6,2.4,0,0],[29.6,13.7,1.6,0.6,1.05,0,0],[29.6,13.7,1.6,0.6,0.8,0,1.6],[30.6,13.7,0.4,0.6,2.4,0,0],[29.6,16.9,2.4,0.6,2.4,0,0],[29.6,15.3,4.3,4.5,0.55,0,2.4],[30.6,8.4,2.71,2.32,1.9,2,0],[30.4,-9.9,2.56,2.62,2.6,2,0],[33.32,9.84,0.73,0.85,0.53,3,0],[31.95,11.1,0.84,0.71,0.53,3,0],[30.08,11.36,0.8,0.55,0.53,3,0],[28.28,10.39,0.57,0.57,0.53,3,0],[28.52,10.64,0.57,0.57,0.53,3,0],[29.13,5.76,0.85,0.72,0.53,3,0],[30.99,5.42,0.79,0.53,0.53,3,0],[32.84,6.32,0.57,0.57,0.53,3,0],[32.58,6.08,0.57,0.57,0.53,3,0],[28.2,-10.8,0.44,2.44,0.69,3,0],[28.8,-7.85,0.98,0.71,0.53,3,0],[29.6,-7.55,0.98,0.71,0.53,3,0],[32.8,10.6,1.01,0.8,0.55,1,0],[32.3,11.6,0.85,1.04,0.55,1,0],[32.2,-18.2,0.71,0.71,0.9,2,0],[32.9,-18.5,0.76,0.76,0.9,2,0],[20.9,-1.8,1.72,1.64,1.15,2,0],[20.7,1.9,1.43,1.54,1.15,2,0],[36.6,-24.29,1.2,3.43,3.4,0,0],[36.6,-21.75,1.2,1.64,2.8,0,0],[36.6,-20.67,1.2,0.53,2.4,0,0],[36.6,-20.1,1.2,0.6,1.6,0,0],[36.6,-19.5,1.2,0.6,1.2,0,0],[36.6,-17.1,1.2,0.6,2,0,0],[36.6,-16.5,1.2,0.6,2.4,0,0],[36.6,-15.9,1.2,0.6,2.8,0,0],[36.6,-14.77,1.2,1.65,3.4,0,0],[36.6,-13.68,1.2,0.55,3.2,0,0],[36.6,-10.9,1.2,5,3.4,0,0],[36.6,-7.8,1.2,1.2,3.2,0,0],[36.6,-6.9,1.2,0.6,2.8,0,0],[36.6,-6.04,1.2,1.12,2.4,0,0],[36.6,-4.96,1.2,1.04,2.8,0,0],[36.6,-4.18,1.2,0.52,3.2,0,0],[36.6,-3.66,1.2,0.52,3.4,0,0],[36.6,5.46,1.2,4.12,3.4,0,0],[36.6,7.78,1.2,0.52,3.2,0,0],[36.6,8.3,1.2,0.52,2.4,0,0],[36.6,9.68,1.2,2.24,2,0,0],[36.6,11.1,1.2,0.6,2.8,0,0],[36.6,11.65,1.2,0.5,2.4,0,0],[36.6,12.4,1.2,1,2,0,0],[36.6,13.15,1.2,0.5,1.6,0,0],[36.6,15.5,1.2,0.6,1.2,0,0],[36.6,16.1,1.2,0.6,2,0,0],[36.6,16.7,1.2,0.6,2.4,0,0],[36.6,17.56,1.2,1.12,2.8,0,0],[36.6,18.41,1.2,0.56,3.2,0,0],[36.6,19.53,1.2,1.69,3.4,0,0],[36.6,20.94,1.2,1.12,3.2,0,0],[36.6,23.75,1.2,4.5,3.4,0,0],[-24.06,-24,0.68,0.5,9.2,0,0],[-23.17,-24,1.1,0.5,1.05,0,0],[-23.17,-24,1.1,0.5,1.7,0,2.6],[-23.17,-24,1.1,0.5,1.7,0,5.9],[-22.32,-24,0.6,0.5,9.6,0,0],[-21.73,-24,0.6,0.5,10.6,0,0],[-21.35,-24,0.15,0.5,7.7,0,2.7],[-21,-24,0.55,0.5,1.6,0,2.7],[-21,-24,0.55,0.5,1.7,0,5.9],[-21,-24,0.55,0.5,0.8,0,9.2],[-20.45,-24,0.55,0.5,1.6,0,2.7],[-20.45,-24,0.55,0.5,1.7,0,5.9],[-20.45,-24,0.55,0.5,1.4,0,9.2],[-20.1,-24,0.15,0.5,7.9,0,2.7],[-19.71,-24,0.59,0.5,10.4,0,0],[-19.12,-24,0.59,0.5,9.2,0,0],[-18.61,-24,0.43,0.5,1.05,0,0],[-18.61,-24,0.43,0.5,1.7,0,2.6],[-18.61,-24,0.43,0.5,2.5,0,5.9],[-18.06,-24,0.67,0.5,1.05,0,0],[-18.06,-24,0.67,0.5,1.7,0,2.6],[-18.06,-24,0.67,0.5,1.7,0,5.9],[-17.05,-24,1.35,0.5,7.2,0,0],[-16.1,-24,0.55,0.5,1.05,0,0],[-16.1,-24,0.55,0.5,1.7,0,2.6],[-16.1,-24,0.55,0.5,0.9,0,5.9],[-15.55,-24,0.55,0.5,1.05,0,0],[-15.55,-24,0.55,0.5,1.7,0,2.6],[-15.55,-24,0.55,0.5,0.5,0,5.9],[-14.94,-24,0.67,0.5,6.4,0,0],[-19.5,-26.55,9.8,0.3,3.2,0,0],[-13.95,-24,0.49,0.5,5.2,0,0],[-13.46,-24,0.49,0.5,5.6,0,0],[-12.67,-24,1.1,0.5,1.05,0,0],[-12.67,-24,1.1,0.5,1.7,0,2.6],[-12.67,-24,1.1,0.5,0.1,0,5.9],[-11.83,-24,0.57,0.5,6.8,0,0],[-10.85,-24,1.39,0.5,7.3,0,0],[-9.6,-24,1.1,0.5,1.05,0,0],[-9.6,-24,1.1,0.5,1.7,0,2.6],[-9.6,-24,1.1,0.5,1.4,0,5.9],[-8.14,-24,1.82,0.5,7.3,0,0],[-7.16,-24,0.15,0.5,4.6,0,2.7],[-6.53,-24,1.1,0.5,1.6,0,2.7],[-6.53,-24,1.1,0.5,1.4,0,5.9],[-5.91,-24,0.15,0.5,4.6,0,2.7],[-5.42,-24,0.83,0.5,7.3,0,0],[-9.6,-26.55,9.2,0.3,3.2,0,0],[5.44,-24,0.88,0.5,13.8,0,0],[6.43,-24,1.1,0.5,1.05,0,0],[6.43,-24,1.1,0.5,1.7,0,2.6],[6.43,-24,1.1,0.5,1.7,0,5.9],[6.43,-24,1.1,0.5,1.7,0,9.2],[6.43,-24,1.1,0.5,1.3,0,12.5],[7.79,-24,1.62,0.5,13.8,0,0],[8.68,-24,0.15,0.5,11.1,0,2.7],[9.3,-24,1.1,0.5,1.6,0,2.7],[9.3,-24,1.1,0.5,1.7,0,5.9],[9.3,-24,1.1,0.5,1.7,0,9.2],[9.3,-24,1.1,0.5,1.3,0,12.5],[9.93,-24,0.15,0.5,11.1,0,2.7],[10.23,-24,0.47,0.5,13.2,0,0],[10.7,-24,0.47,0.5,12,0,0],[11.17,-24,0.47,0.5,10.4,0,0],[11.51,-24,0.22,0.5,9.6,0,0],[11.89,-24,0.55,0.5,1.05,0,0],[11.89,-24,0.55,0.5,1.7,0,2.6],[11.89,-24,0.55,0.5,1.7,0,5.9],[11.89,-24,0.55,0.5,0.4,0,9.2],[12.44,-24,0.55,0.5,1.05,0,0],[12.44,-24,0.55,0.5,1.7,0,2.6],[12.44,-24,0.55,0.5,1.7,0,5.9],[12.94,-24,0.44,0.5,8.8,0,0],[13.38,-24,0.44,0.5,8.4,0,0],[9.3,-26.55,8.6,0.3,3.2,0,0],[14.21,-24,0.43,0.5,8.4,0,0],[14.64,-24,0.42,0.5,8,0,0],[15.12,-24,0.55,0.5,1.05,0,0],[15.12,-24,0.55,0.5,1.7,0,2.6],[15.12,-24,0.55,0.5,1.7,0,5.9],[15.67,-24,0.55,0.5,1.05,0,0],[15.67,-24,0.55,0.5,1.7,0,2.6],[15.67,-24,0.55,0.5,1.7,0,5.9],[15.67,-24,0.55,0.5,0.4,0,9.2],[16.8,-24,1.7,0.5,10.6,0,0],[18.2,-24,1.1,0.5,1.05,0,0],[18.2,-24,1.1,0.5,1.7,0,2.6],[18.2,-24,1.1,0.5,1.7,0,5.9],[18.2,-24,1.1,0.5,1.4,0,9.2],[19.01,-24,0.52,0.5,10.6,0,0],[19.52,-24,0.52,0.5,10.4,0,0],[20.04,-24,0.52,0.5,10,0,0],[20.38,-24,0.15,0.5,7.9,0,2.7],[21,-24,1.1,0.5,1.6,0,2.7],[21,-24,1.1,0.5,1.7,0,5.9],[21,-24,1.1,0.5,1.4,0,9.2],[21.62,-24,0.15,0.5,7.7,0,2.7],[22.05,-24,0.7,0.5,10.6,0,0],[18.2,-26.55,8.4,0.3,3.2,0,0],[-23.92,24,0.95,0.5,10.4,0,0],[-23.17,24,0.55,0.5,1.05,0,0],[-23.17,24,0.55,0.5,1.7,0,2.6],[-23.17,24,0.55,0.5,1.7,0,5.9],[-23.17,24,0.55,0.5,1.2,0,9.2],[-22.62,24,0.55,0.5,1.05,0,0],[-22.62,24,0.55,0.5,1.7,0,2.6],[-22.62,24,0.55,0.5,1.7,0,5.9],[-22.62,24,0.55,0.5,0.8,0,9.2],[-21.4,24,1.9,0.5,10.4,0,0],[-20.23,24,0.45,0.5,1.05,0,0],[-20.23,24,0.45,0.5,1.7,0,2.6],[-20.23,24,0.45,0.5,1.7,0,5.9],[-20.23,24,0.45,0.5,1.2,0,9.2],[-19.68,24,0.65,0.5,1.05,0,0],[-19.68,24,0.65,0.5,1.7,0,2.6],[-19.68,24,0.65,0.5,1.7,0,5.9],[-19.68,24,0.65,0.5,0.8,0,9.2],[-19.01,24,0.68,0.5,9.2,0,0],[-18.34,24,0.68,0.5,7.6,0,0],[-17.8,24,0.4,0.5,7.2,0,0],[-17.52,24,0.15,0.5,4.1,0,2.7],[-17.17,24,0.55,0.5,1.6,0,2.7],[-17.17,24,0.55,0.5,0.1,0,5.9],[-16.62,24,0.55,0.5,1.6,0,2.7],[-16.27,24,0.15,0.5,2.9,0,2.7],[-15.8,24,0.8,0.5,5.2,0,0],[-19.9,26.55,9,0.3,3.2,0,0],[-14.65,24,0.7,0.5,5.2,0,0],[-14.03,24,0.55,0.5,1.05,0,0],[-14.03,24,0.55,0.5,1.7,0,2.6],[-14.03,24,0.55,0.5,0.1,0,5.9],[-13.47,24,0.55,0.5,1.05,0,0],[-13.47,24,0.55,0.5,1.7,0,2.6],[-13.47,24,0.55,0.5,0.9,0,5.9],[-12.9,24,0.6,0.5,8,0,0],[-12.27,24,0.65,0.5,8.8,0,0],[-11.88,24,0.15,0.5,6.1,0,2.7],[-11.25,24,1.1,0.5,1.6,0,2.7],[-11.25,24,1.1,0.5,1.7,0,5.9],[-10.62,24,0.15,0.5,6.5,0,2.7],[-10.24,24,0.62,0.5,10,0,0],[-9.61,24,0.62,0.5,10.4,0,0],[-8.75,24,1.1,0.5,1.05,0,0],[-8.75,24,1.1,0.5,1.7,0,2.6],[-8.75,24,1.1,0.5,1.7,0,5.9],[-8.75,24,1.1,0.5,1.2,0,9.2],[-7.5,24,1.4,0.5,10.4,0,0],[-6.25,24,1.1,0.5,1.05,0,0],[-6.25,24,1.1,0.5,1.7,0,2.6],[-6.25,24,1.1,0.5,1.7,0,5.9],[-6.25,24,1.1,0.5,1.2,0,9.2],[-5.35,24,0.7,0.5,10.4,0,0],[-10,26.55,10,0.3,3.2,0,0],[5.51,24,1.02,0.5,10.6,0,0],[6.57,24,1.1,0.5,1.05,0,0],[6.57,24,1.1,0.5,1.7,0,2.6],[6.57,24,1.1,0.5,1.7,0,5.9],[6.57,24,1.1,0.5,1.4,0,9.2],[8.06,24,1.88,0.5,10.6,0,0],[9.07,24,0.15,0.5,7.9,0,2.7],[9.47,24,0.65,0.5,1.6,0,2.7],[9.47,24,0.65,0.5,1.7,0,5.9],[9.47,24,0.65,0.5,1.4,0,9.2],[10.03,24,0.45,0.5,1.6,0,2.7],[10.03,24,0.45,0.5,1.7,0,5.9],[10.03,24,0.45,0.5,0.8,0,9.2],[10.32,24,0.15,0.5,6.5,0,2.7],[10.8,24,0.8,0.5,8.8,0,0],[11.47,24,0.54,0.5,8.4,0,0],[12.01,24,0.54,0.5,8,0,0],[12.56,24,0.55,0.5,1.05,0,0],[12.56,24,0.55,0.5,1.7,0,2.6],[12.56,24,0.55,0.5,1.7,0,5.9],[13.11,24,0.55,0.5,1.05,0,0],[13.11,24,0.55,0.5,1.7,0,2.6],[13.11,24,0.55,0.5,1.7,0,5.9],[13.64,24,0.51,0.5,8.8,0,0],[14.15,24,0.51,0.5,9.2,0,0],[9.7,26.55,9.4,0.3,3.2,0,0],[15.16,24,0.72,0.5,10.4,0,0],[15.79,24,0.55,0.5,1.05,0,0],[15.79,24,0.55,0.5,1.7,0,2.6],[15.79,24,0.55,0.5,1.7,0,5.9],[15.79,24,0.55,0.5,1.6,0,9.2],[16.34,24,0.55,0.5,1.05,0,0],[16.34,24,0.55,0.5,1.7,0,2.6],[16.34,24,0.55,0.5,1.7,0,5.9],[16.34,24,0.55,0.5,1.7,0,9.2],[17.01,24,0.78,0.5,13.2,0,0],[17.65,24,0.5,0.5,13.8,0,0],[17.98,24,0.15,0.5,11.1,0,2.7],[18.6,24,1.1,0.5,1.6,0,2.7],[18.6,24,1.1,0.5,1.7,0,5.9],[18.6,24,1.1,0.5,1.7,0,9.2],[18.6,24,1.1,0.5,1.3,0,12.5],[19.23,24,0.15,0.5,11.1,0,2.7],[19.94,24,1.28,0.5,13.8,0,0],[21.13,24,1.1,0.5,1.05,0,0],[21.13,24,1.1,0.5,1.7,0,2.6],[21.13,24,1.1,0.5,1.7,0,5.9],[21.13,24,1.1,0.5,1.7,0,9.2],[21.13,24,1.1,0.5,1.3,0,12.5],[22.04,24,0.72,0.5,13.8,0,0],[18.6,26.55,7.6,0.3,3.2,0,0],[29.7,-26.3,14.6,1.4,2.4,0,0],[-31.3,-26.5,13.4,1,2.4,0,0],[0,-26.65,10,0.7,2.4,0,0],[29.7,26.3,14.6,1.4,2.4,0,0],[-31.3,26.5,13.4,1,2.4,0,0],[0,26.65,10,0.7,2.4,0,0],[-6.6,-5,0.24,0.24,3,1,0],[-6.7,14.2,0.24,0.24,3,1,0],[5.4,-15,0.24,0.24,3,1,0],[5.3,5,0.24,0.24,3,1,0],[5.4,16.6,0.24,0.24,3,1,0],[19.9,-5.4,0.24,0.24,3,1,0],[19.9,5.8,0.24,0.24,3,1,0],[-5.3,-14.1,0.96,0.72,0.55,1,0],[5.6,-7.6,0.71,0.71,0.9,2,0],[5.5,13.3,0.77,0.99,0.55,1,0],[-5.2,7.2,0.71,0.71,0.9,2,0]],"water":[[-4,4,-27,-22.3],[-4,4,-17.2,-12.3],[-4,4,-9.2,-3.6],[-4,4,3.6,9.2],[-4,4,12.3,17.2],[-4,4,22.3,27],[-38,-34.3,-27,-11.6],[-38,-34.3,-8.8,5.2],[-38,-34.3,8,27]],"doors":[[-22,10.5,0],[-14.45,5,1],[-14.55,16,1],[-12.2,14.15,0],[-8,14.15,0],[-19,-5,1],[-19.9,-16,1],[-22.6,-11.3,0],[-19.55,-10.6,1],[-10.9,-5,1],[-13.6,-8.65,0],[-8,-10.85,0],[9.4,-7,1],[10.3,-16.2,1],[6.6,-11.95,0],[12.4,-13.45,0],[15.6,-7,1],[17.9,-7,1],[15.6,-15.6,1],[14.2,-9.85,0],[10.7,7,1],[9,16,1],[6.6,11.5,0],[19.4,10.05,0],[32.65,0,0],[30.5,3.15,1],[31.1,-15.4,0],[31.1,15.4,0],[-20.72,-24,1],[-6.53,-24,1],[9.3,-24,1],[21,-24,1],[-16.9,24,1],[-11.25,24,1],[9.7,24,1],[18.6,24,1]],"ramps":[{"x":-17.05,"z":6.35,"axis":"x","sign":-1,"l":4.7,"w":1.5,"y0":0,"y1":2.9},{"x":-17,"z":-7.95,"axis":"z","sign":1,"l":4.4,"w":1.3,"y0":0,"y1":2.9},{"x":9.6,"z":-15.1,"axis":"x","sign":1,"l":4.2,"w":1.4,"y0":0,"y1":3.1},{"x":30.8,"z":-4.75,"axis":"x","sign":-1,"l":5,"w":1.7,"y0":0,"y1":3}],"props":[{"m":"lcvp_v416","x":-35.2,"z":-10.2,"ry":0},{"m":"lcvp_v416","x":-35.6,"z":6.6,"ry":0.06},{"m":"lcvp_v416","x":-36.6,"z":20.6,"ry":0.5,"y":-0.75},{"m":"hedgehog_v416","x":-29.4,"z":-15.6,"ry":0.3},{"m":"hedgehog_v416","x":-28.4,"z":-4.4,"ry":1.1},{"m":"hedgehog_v416","x":-30.6,"z":-2.2,"ry":2},{"m":"hedgehog_v416","x":-29.8,"z":1.6,"ry":0.7},{"m":"hedgehog_v416","x":-27.8,"z":12.4,"ry":0.2},{"m":"hedgehog_v416","x":-31.2,"z":14.6,"ry":1.4},{"m":"hedgehog_v416","x":-28.6,"z":-20.6,"ry":0.9},{"m":"hedgehog_v416","x":-31.4,"z":-20.2,"ry":0.1},{"m":"hedgehog_v416","x":-28.8,"z":23.6,"ry":0.5},{"m":"hedgehog_v416","x":-31.8,"z":1.9,"ry":0.4},{"m":"hedgehog_v416","x":-27.6,"z":5.9,"ry":1.9},{"m":"hedgehog_v416","x":-32.6,"z":-24,"ry":0.3},{"m":"sherman_v416","x":-28.9,"z":-25,"ry":1.2},{"m":"crate_v402","x":-26.1,"z":-6.4,"ry":0.2},{"m":"jerrycan","x":-26.2,"z":-5.6,"ry":0.6},{"m":"barrel_red_v402","x":-26.2,"z":13.6,"ry":0.4},{"m":"barrel_red_v402","x":-26.7,"z":14.2,"ry":1.4},{"m":"painted_wooden_cabinet","x":-22.1,"z":-13.2,"ry":1.571},{"m":"metal_office_desk","x":-9.2,"z":-6.3,"ry":0},{"m":"painted_wooden_shelves","x":14.65,"z":-12,"ry":1.571},{"m":"crate_v402","x":11.9,"z":9.2,"ry":0.3},{"m":"crate_v402","x":11.85,"z":9.2,"ry":0.15,"y":0.52},{"m":"crate_v402","x":17.6,"z":12.4,"ry":1.2},{"m":"opel_v416","x":9.2,"z":-3.9,"ry":0.35},{"m":"burnt_sedan_v402","x":10.6,"z":5,"ry":1.9},{"m":"crate_v402","x":17.4,"z":-1.9,"ry":0.5},{"m":"sherman_v416","x":0.7,"z":1.15,"ry":2.86},{"m":"halftrack_v416","x":-12.4,"z":1.75,"ry":3.05},{"m":"burnt_sedan_v402","x":-23.2,"z":-2,"ry":0.4},{"m":"jersey_barrier","x":-6,"z":2.6,"ry":1.571},{"m":"burnt_suv_v402","x":-17.6,"z":-19.2,"ry":0.25},{"m":"truck_v402","x":11.6,"z":-19.9,"ry":0.12},{"m":"hedgehog_v416","x":17,"z":-20.9,"ry":0.5},{"m":"hedgehog_v416","x":18.6,"z":-18.6,"ry":1.5},{"m":"burnt_sedan_v402","x":-18.6,"z":20.4,"ry":2.9},{"m":"burnt_suv_v402","x":10.4,"z":20.3,"ry":2.95},{"m":"barrel_red_v402","x":7.2,"z":17.2,"ry":0.4},{"m":"halftrack_v416","x":21,"z":-11.6,"ry":1.671},{"m":"tank_v402","x":21.2,"z":11.4,"ry":1.371},{"m":"flak_v416","x":30.6,"z":8.4,"ry":3.392},{"m":"searchlight_v416","x":30.4,"z":-9.9,"ry":2.6},{"m":"crate_v402","x":32.8,"z":10.6,"ry":0.2},{"m":"crate_v402","x":32.3,"z":11.6,"ry":1.3},{"m":"crate_v402","x":32.75,"z":10.65,"ry":0.4,"y":0.52},{"m":"jerrycan","x":32,"z":-12.5,"ry":0.3},{"m":"barrel_red_v402","x":32.2,"z":-18.2,"ry":0.4},{"m":"barrel_red_v402","x":32.9,"z":-18.5,"ry":2.4},{"m":"hedgehog_v416","x":20.9,"z":-1.8,"ry":0.4},{"m":"hedgehog_v416","x":20.7,"z":1.9,"ry":1.4},{"m":"crate_v402","x":-5.3,"z":-14.1,"ry":0.1},{"m":"crate_v402","x":-5.35,"z":-14,"ry":0.5,"y":0.52},{"m":"barrel_red_v402","x":5.6,"z":-7.6,"ry":0.4},{"m":"crate_v402","x":5.5,"z":13.3,"ry":1.4},{"m":"barrel_red_v402","x":-5.2,"z":7.2,"ry":0.4}],"fires":[[-35.2,0.9,20.4,1.5,17,1],[-28.6,2.1,-25,1.2,13,1],[-13.2,0.2,11.6,1,0,1],[-10.2,8.8,14.2,1.7,20,1],[-9,3.2,-13.8,1.3,16,1],[-20.6,3,-9.2,0.9,0,1],[11.2,6.5,-14.4,1.5,21,1],[7,0.55,-8,0.9,0,1],[16,3.4,-14,1.2,15,1],[8.2,0.2,14.8,1,0,1],[14.2,5.4,8.2,1.6,20,1],[8,1.5,-3.7,1.2,14,1],[1.5,2.2,1.1,1.1,14,1],[-16.4,1,-19.3,1,11,1],[9.4,1,20.4,1.1,13,1],[21.3,2,10.6,1,12,1],[-18.27,4.2,-24.9,1.2,0,1],[9.3,7.5,-24.9,1.2,18,0],[12.17,4.2,-24.9,1.2,0,1],[15.4,7.5,-24.9,1.2,18,0],[-19.9,4.2,24.9,1.2,0,1],[-6.25,7.5,24.9,1.2,18,0],[15.97,4.2,24.9,1.2,0,1],[6.57,7.5,24.9,1.2,18,0],[18.6,7.5,24.9,1.2,18,0],[-15,13,-39,2.6,30,0],[12,17,-42,2.8,34,0],[25,12,-40,2.2,0,0],[-22,11,39,2.4,28,0],[11,15,40,2.6,32,0],[27,13,41,2.2,0,0],[-9,9,44,2,0,0],[-185,6.07,18,5,34,0],[-140,4.22,66,4.5,34,0],[-58,0.8,28,2.4,24,0]],"decals":[["soot",-10.4,7.6,16.68,3.6,3.6,0,0,1],["soot",-10.2,13.6,11.86,3.2,3.2,0,0,-1],["holes",-19.2,2.6,4.6,2.4,2.4,0,0,-1],["holes",-13,3,16.4,2.2,2.2,0,0,1],["soot",-9.1,5.9,-4.77,2.4,2.4,0,0,1],["soot",-7.77,6,-13.8,2.4,2.4,0,1,0],["holes",-21,3.2,-4.77,2.2,2.2,0,0,1],["holes",-7.77,2.2,-9.2,2,2,0,1,0],["soot",11.3,9,-6.75,2.8,2.8,0,0,1],["soot",6.35,8.4,-14.8,2.6,2.6,0,-1,0],["holes",6.35,2.6,-14.2,2.2,2.2,0,-1,0],["holes",11.4,2.6,-6.75,2,2,0,0,1],["soot",15.5,6.6,-6.75,2.4,2.4,0,0,1],["soot",13.8,5.7,6.73,2.8,2.8,0,0,-1],["soot",6.33,6.4,13.9,2.6,2.6,0,-1,0],["holes",12.7,2.2,6.73,2.2,2.2,0,0,-1],["holes",10.4,3.2,16.27,2.4,2.4,0,0,1],["crater",12.6,0,0,4.6,4.6,5.14],["scorch",12.6,0,0,8.5,8.5,2.36],["crater",27,0,-7,2.6,2.6,5.19],["crater",26.6,0,18.6,3,3,5.44],["crater",33.4,0,-13.8,2.4,2.4,3.53],["crater",-29.6,0,-12.6,2.8,2.8,0.26],["crater",-30.4,0,4.4,2.6,2.6,0.46],["crater",-27.6,0,21.6,2.4,2.4,0.38],["crater",-7,0,-20.2,2.6,2.6,0.27],["crater",20.6,0,17.4,2.8,2.8,1.27],["crater",8.4,0,18.6,2,2,2.21],["crater",-20,0,-20.8,2.2,2.2,5.73],["scorch",-11.8,0,2,5,5,1.56],["scorch",0.6,0.02,0.8,5.6,5.6,2.46],["scorch",21,0,11,5.4,5.4,5.32],["soot",-18.27,6.6,-23.73,2.6,2.6,0,0,1],["soot",9.3,9.9,-23.73,2.6,2.6,0,0,1],["soot",12.17,6.6,-23.73,2.6,2.6,0,0,1],["soot",15.4,9.9,-23.73,2.6,2.6,0,0,1],["soot",-19.9,6.6,23.73,2.6,2.6,0,0,-1],["soot",-6.25,9.9,23.73,2.6,2.6,0,0,-1],["soot",15.97,6.6,23.73,2.6,2.6,0,0,-1],["soot",6.57,9.9,23.73,2.6,2.6,0,0,-1],["soot",18.6,9.9,23.73,2.6,2.6,0,0,-1]]};
// bday416:end
function bdayLayout416(){
 const M=MAP416,KIND=['concrete','wood','metal','prop'];
 for(const [x,z,w,d,h,k,y] of M.objects)objects.push({x,z,w,d,h,kind:KIND[k],y});
 ramps.push(...M.ramps);waters.push(...M.water);
 const gi=modules['gi326.js'];if(gi?.LAMPS)gi.LAMPS.bday=M.fires.filter(f=>f[5]).map(([x,y,z,k])=>['fire',x,y+k*.55,z,0,0,gi.WARM,k]);// every fire inside the walls is a lamp
 return {...M,props:M.props.map(p=>({y:0,ry:0,sc:1,...p}))};
}
// Water and wet cobbles show the fires as long broken streaks, and water froths along its banks. The fires never move, so they
// are constants in the shader. No walls are tested: a fire is only mirrored within `reach` metres.
// shortcut: a streak can show through a thin wall, bake a mask if it is ever noticed.
let Wet417=null;
// v419, High and up: the town itself stands upside down in the water and the wet cobbles, a true planar reflection. It is cheap
// because the mirrored town is one mesh of plain vertex colours, drawn once a frame into a small picture; alpha 0 leaves the sky's
// own reflection. shortcut: people and planes are not in it, add their meshes to renderList if they are ever missed.
const MIRROR_TINT419={brick:[.36,.24,.19],plaster:[.47,.41,.33],stone:[.27,.28,.30],conc:[.36,.37,.38],tiles:[.32,.18,.14],steel:[.17,.18,.18],planks:[.24,.20,.16],beam:[.22,.18,.14],far:[.21,.24,.28],glow:[1.,.52,.18]};
// The land beyond the walls (tools/bday_v416/land.py): one picture says its colour and, in alpha, how much grass covers the mud there;
// both scans are laid down twice, large and small, so that no pattern repeats from the air.
let Land419=null;
function land419(B,m,map,grass,pbr){if(!B.MaterialPluginBase)return;map.wrapU=map.wrapV=B.Texture.CLAMP_ADDRESSMODE;const out=pbr?'surfaceAlbedo':'baseColor.rgb',base=pbr?'albedoSampler':'diffuseSampler',lin=pbr?'l.rgb*=l.rgb*1.2;':'',sq=v=>pbr?`toLinearSpace(${v})`:v;
 Land419||=class extends B.MaterialPluginBase{constructor(m,code,map,grass){super(m,'HofLand419',905,{LAND419:true},true,true);this.code=code;this.map=map;this.grass=grass;}prepareDefines(d){d.LAND419=true;/* or the engine hands it the plain earth's shader */}getSamplers(l){l.push('land419','grass419');}isReadyForSubMesh(){return this.map.isReady()&&this.grass.isReady();}bindForSubMesh(_u,_s,_e,sub){sub.effect.setTexture('land419',this.map);sub.effect.setTexture('grass419',this.grass);}getClassName(){return 'HofLand419';}getCustomCode(t){return t==='fragment'?this.code||{CUSTOM_FRAGMENT_DEFINITIONS:'',CUSTOM_FRAGMENT_UPDATE_ALBEDO:'',CUSTOM_FRAGMENT_UPDATE_DIFFUSE:''}:null;}};
 const code=`{vec2 w=vPositionW.xz;vec4 l=texture2D(land419,vec2((w.x+46.)/260.,(w.y+130.)/260.));vec2 a=w*.31,b=vec2(w.x*.8-w.y*.6,w.x*.6+w.y*.8)*.071;float near=1.-smoothstep(25.,90.,distance(vEyePosition.xyz,vPositionW));
 vec3 mud=${sq(`mix(texture2D(${base},b).rgb,texture2D(${base},a).rgb,.25+.45*near)`)},gr=${sq('mix(texture2D(grass419,b*1.3).rgb,texture2D(grass419,a*1.1).rgb,.25+.45*near)')};${lin}
 ${out}=mix(mud,gr,smoothstep(.25,.75,l.a+(gr.g-.12)*.6))*l.rgb*${pbr?'3.2':'2.1'};}`;
 try{new Land419(m,{CUSTOM_FRAGMENT_DEFINITIONS:'uniform sampler2D land419;uniform sampler2D grass419;',[pbr?'CUSTOM_FRAGMENT_UPDATE_ALBEDO':'CUSTOM_FRAGMENT_UPDATE_DIFFUSE']:code},map,grass);}catch(e){console.warn('Land mix skipped',e);}}
function mirror419(B,s,fires,mobile){
 const P=[],K=[],I=[],lit=(x,y,z,c)=>{let g=0;for(const f of fires)if(Math.abs(f[0]-x)<9&&Math.abs(f[2]-z)<9)g+=f[3]*Math.exp(-((f[0]-x)**2+(f[1]-y)**2+(f[2]-z)**2)*.09);g=Math.min(g*.4,.7);return [c[0]*(1+g)+g*.5,c[1]*(1+g*.6)+g*.2,c[2]+g*.04];};
 const add=(tint,pos,ind,col)=>{const b=P.length/3;for(let i=0;i<pos.length;i+=3){const v=col?.35+.65*Math.sqrt(col[i/3*4+1]):1;P.push(pos[i],pos[i+1],pos[i+2]);K.push(...lit(pos[i],pos[i+1],pos[i+2],tint).map(c=>Math.min(1,c*v)),1);}for(const i of ind)I.push(b+i);};
 const rt=new B.RenderTargetTexture('bday mirror',{width:mobile?384:640,height:mobile?192:320},s,{generateMipMaps:false,generateDepthBuffer:true,type:B.Constants.TEXTURETYPE_UNSIGNED_BYTE});rt.clearColor=new B.Color4(0,0,0,0);rt.wrapU=rt.wrapV=B.Texture.CLAMP_ADDRESSMODE;rt.renderList=[];
 return {rt,surface(name,vd){const p=vd.positions;if(MIRROR_TINT419[name])add(MIRROR_TINT419[name],p,name==='far'?vd.indices.filter((_,i,a)=>{const k=a[i-i%3]*3;return p[k]<40&&(p[k]<-45||Math.abs(p[k+2])<62);/* the fields stand behind the town */}):vd.indices,vd.colors);},
  done(){for(const o of objects)if(o.kind==='prop'||o.kind==='metal'){const p=[];for(const y of [o.y,o.y+o.h])for(const [i,k] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(o.x+i*o.w*.46,y,o.z+k*o.d*.46);add([.17,.17,.15],p,[0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,4,5,6,4,6,7]);}
   const vd=new B.VertexData(),m=new B.Mesh('bday mirrored',s);vd.positions=P;vd.colors=K;vd.indices=I;vd.applyToMesh(m);m.isPickable=false;m.doNotSyncBoundingInfo=true;m.alwaysSelectAsActiveMesh=true;m.freezeWorldMatrix();m.isVisible=false;
   const mat=m.material=new B.ShaderMaterial('bday mirrored',s,{vertexSource:`precision highp float;attribute vec3 position;attribute vec4 color;uniform mat4 viewProjection;varying vec4 c;void main(){gl_Position=viewProjection*vec4(position.x,-position.y,position.z,1.);c=vec4(mix(vec3(.30,.33,.37),color.rgb,exp(-max(gl_Position.w,0.)*.011)),position.y);}`,
    fragmentSource:`precision mediump float;varying vec4 c;void main(){if(c.a<0.)discard;gl_FragColor=vec4(c.rgb,1.);}`},{attributes:['position','color'],uniforms:['viewProjection']});mat.backFaceCulling=false;
   rt.renderList=[m];rt.onBeforeBindObservable.add(()=>{m.isVisible=true;});rt.onAfterUnbindObservable.add(()=>{m.isVisible=false;});s.customRenderTargets.push(rt);},
  // High up it is too small to be seen: the last picture is an empty one.
  advance(){const up=(s.activeCamera?.position.y||0)>24;if(rt.renderList.length&&up!==rt.off419){rt.off419=up;for(const m of rt.renderList)m.setEnabled(!up);rt.refreshRate=up?0:1;}}};}
function wetCode417(fires,{water,std,low,reach,mirror}){
 const see=mirror?(k,blur)=>`{vec3 q=vPositionW+r*16.;vec4 h=viewProjection*vec4(q.x,-q.y,q.z,1.);vec2 u=h.xy/h.w*.5+.5;vec4 t=texture2D(mirror419,u)*.4+(texture2D(mirror419,u+vec2(0.,${blur}))+texture2D(mirror419,u-vec2(0.,${blur})))*.3;float e=smoothstep(0.,.05,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));finalColor.rgb=mix(finalColor.rgb,t.rgb*t.rgb,t.a*e*(${k}))+t.rgb*(1.-t.a)*e*.5*(${k});/* what has colour and no body is light */}`:()=>'';
 const f=v=>v.toFixed(3),n=fires.length,out=std?'color':'finalColor';
 return {CUSTOM_FRAGMENT_DEFINITIONS:(mirror?'uniform sampler2D mirror419;':'')+`vec3 wet417(vec3 p,vec3 r){vec3 c=vec3(0.);float rh=max(length(r.xz),.05);vec2 a=r.xz/rh;float up=r.y/rh;
${fires.map(([x,y,z,k,far])=>`{vec3 d=vec3(${f(x)},${f(y+k*.5)},${f(z)})-p;float h=max(length(d.xz),.3),e=(d.y/h-up)*h/${f(1.1+k*.9)};c+=${f(k)}*exp(-(1.-dot(a,d.xz/h))*${far?'260.':water?'90.':'60.'}-e*e*.35)*(1.-smoothstep(${f((far>60?far:reach)*.25)},${f(far>60?far:reach)},h));}`).join('\n')}
return c.r*vec3(1.,.36,.09);}`,
 CUSTOM_FRAGMENT_BEFORE_FOG:`{vec3 wV=normalize(vEyePosition.xyz-vPositionW);`+(water?
 (std?`float wN=baseColor.g;vec3 n=normalize(vec3((baseColor.r-.35)*.5,1.,(wN-.4)*.5));`:`vec3 n=normalize(vec3(normalW.x*.45,1.,normalW.z*.45));float wN=.42+normalW.x*.9+normalW.z*.7;`)+
 `vec3 r=reflect(-wV,n);r.y=abs(r.y);float fr=.05+.95*pow(1.-clamp(dot(wV,n),0.,1.),4.);
${std?`${out}.rgb=mix(${out}.rgb+vec3(.13,.17,.20)*(.55+wN),vec3(.27,.31,.36),fr*.75);`:''}
${see('.12+.88*fr','.012')}
${out}.rgb+=wet417(vPositionW,r)*(${std?'.25+.75*fr':'.12+.9*fr'});
float x=vPositionW.x,b=x>-6.?4.-abs(x):-33.6-x,w=x>-6.?.8:3.4,q=wN+.35*sin(b*(x>-6.?4.:2.2)+wN*6.+vPositionW.z*.7)+.2*sin(vPositionW.z*1.9+x);
${out}.rgb=mix(${out}.rgb,${std?'vec3(.52,.57,.61)':'vec3(.17,.20,.22)'},clamp(smoothstep(w,0.,b)*smoothstep(.42,.95,q),0.,1.)*.7);}`:
 `vec3 n=normalize(mix(vec3(0.,1.,0.),normalW,.3)),r=reflect(-wV,n);r.y=abs(r.y);float fr=.10+.9*pow(1.-clamp(dot(wV,n),0.,1.),3.);${see('min(1.,.10+fr*1.1)','.02')}${out}.rgb+=wet417(vPositionW,r)*fr*.55;}`)};
}
function wet417(B,m,fires,o){if(!B.MaterialPluginBase)return;Wet417||=class extends B.MaterialPluginBase{constructor(m,code,name,mirror){super(m,name,910,{},true,true);this.code=code;this.mirror=mirror;}getSamplers(l){l.push('mirror419');}isReadyForSubMesh(){return true;}bindForSubMesh(_u,_s,_e,sub){if(this.mirror)sub.effect.setTexture('mirror419',this.mirror);}getClassName(){return 'HofWet417';}getCustomCode(t){return t==='fragment'?this.code||/* super() already asks for the names */{CUSTOM_FRAGMENT_DEFINITIONS:'',CUSTOM_FRAGMENT_BEFORE_FOG:''}:null;}};
 try{new Wet417(m,wetCode417(fires,o),'HofWet417'+(o.water?'w':'g'),o.mirror);}catch(e){console.warn('Wet reflections skipped',e);}}
const bday416=BDAY?bdayLayout416():null;
const inWater=(x,z,r=0)=>waters.some(w=>x>w[0]-r&&x<w[1]+r&&z>w[2]-r&&z<w[3]+r);
// Static collision broad phase: 4-unit cells, conservatively expanded by one unit.
// The narrow phase is unchanged; unusually large query radii fall back to the complete list.
const cellSize=4,gridOrigin=-48,gridWidth=24,grid=Array.from({length:gridWidth*gridWidth},()=>[]);
const cellIndex=v=>Math.floor((v-gridOrigin)/cellSize);
for(const o of objects){for(let iz=Math.max(0,cellIndex(o.z-o.d/2-1));iz<=Math.min(gridWidth-1,cellIndex(o.z+o.d/2+1));iz++)for(let ix=Math.max(0,cellIndex(o.x-o.w/2-1));ix<=Math.min(gridWidth-1,cellIndex(o.x+o.w/2+1));ix++)grid[iz*gridWidth+ix].push(o);}
function nearby(x,z,r=0){const ix=cellIndex(x),iz=cellIndex(z);return r>=0&&r<=1&&ix>=0&&ix<gridWidth&&iz>=0&&iz<gridWidth?grid[iz*gridWidth+ix]:objects;}
function blocked(x,z,y=0,r=.42,height=1.7){if(Math.abs(x)>half[0]-r||Math.abs(z)>half[1]-r||r>.2&&inWater(x,z,.1))return true;for(const o of nearby(x,z,r))if(y+height>o.y+.05&&y<o.y+o.h-.05&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r)return true;return false;}
// A ramp is `l` long and `w` wide and climbs from y0 to y1 along its axis; Harbor's are 8 by 2.8 m, up 3.1 m along z. Null when off the ramp.
function rampAt({x:rx,z:rz,axis,sign,l=8,w=2.8,y0=0,y1=3.1},x,z){const ax=axis==='x',along=ax?x-rx:z-rz,across=ax?z-rz:x-rx;return Math.abs(across)<w/2&&Math.abs(along)<l/2?y0+(y1-y0)*(.5+sign*along/l):null;}
function floorAt(x,z,y){let h=0;for(const r of ramps){const rh=rampAt(r,x,z);if(rh!==null&&y>=rh-.25)h=Math.max(h,rh);}for(const o of nearby(x,z))if(Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2&&y>=o.y+o.h-.22)h=Math.max(h,o.y+o.h);return h;}
// A circular player footprint against the actual rectangular cover, not a square-expanded AABB.
// Keep the old blocked/floorAt for AI routes, audio, weather and procedural dressing.
function overlapsPlayer235(x,z,o,r){
 const dx=Math.max(0,Math.abs(x-o.x)-o.w/2),dz=Math.max(0,Math.abs(z-o.z)-o.d/2);
 return r>0?dx*dx+dz*dz<r*r:Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2;
}
function playerBlocked235(x,z,y=0,r=playerRadius235,height=1.7){
 if(Math.abs(x)>playerHalf235[0]-r||Math.abs(z)>playerHalf235[1]-r||inWater(x,z,.1))return true;
 for(const o of nearby(x,z,r))if(y+height>o.y+.05&&y<o.y+o.h-.05&&overlapsPlayer235(x,z,o,r))return true;
 return false;
}
function playerFloor235(x,z,y){
 let h=floorAt(x,z,y);
 // A cylinder can contact the edge of a walkable top before its centre crosses it.
 // This also bridges the ramp-to-container seam: at 2.94m the 3.10m deck is a valid small step.
 for(const o of nearby(x,z,playerRadius235)){
  const top=o.y+o.h;
  if(top>h&&y>=top-.22&&overlapsPlayer235(x,z,o,playerRadius235))h=top;
 }
 return h;
}
function clearLineSampled(x,z,X,Z,r=.05){const n=Math.ceil(Math.hypot(X-x,Z-z)/.30);for(let i=1;i<n;i++)if(blocked(x+(X-x)*i/n,z+(Z-z)*i/n,0,r))return false;return true;}
function clearLine(x,z,X,Z,r=.05){
 const dx=X-x,dz=Z-z,n=Math.ceil(Math.hypot(dx,dz)/.30);if(n<=1)return true;
 if(!Number.isFinite(n)||r<0||r>1||Math.max(Math.abs(x),Math.abs(X))>half[0]-r||Math.max(Math.abs(z),Math.abs(Z))>half[1]-r)return clearLineSampled(x,z,X,Z,r);
 const minX=Math.min(x,X),maxX=Math.max(x,X),minZ=Math.min(z,Z),maxZ=Math.max(z,Z);
 if(r>.2&&waters.length)for(let i=1;i<n;i++)if(inWater(x+dx*i/n,z+dz*i/n,.1))return false;
 for(const o of objects){
  if(!(1.7>o.y+.05&&0<o.y+o.h-.05))continue;
  const w=o.w/2+r,d=o.d/2+r,L=o.x-w,R=o.x+w,T=o.z-d,U=o.z+d;
  if(maxX<L||minX>R||maxZ<T||minZ>U)continue;
  let lo=0,hi=1;
  if(dx===0){if(Math.abs(x-o.x)>=w)continue;}else{const a=(L-x)/dx,b=(R-x)/dx;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
  if(dz===0){if(Math.abs(z-o.z)>=d)continue;}else{const a=(T-z)/dz,b=(U-z)/dz;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
  if(lo>hi+1e-12)continue;
  // Verify real samples with original strict predicates, including boundary rounding.
  const first=Math.max(1,Math.floor(lo*n)-1),last=Math.min(n-1,Math.floor(hi*n)+1,first+4);
  for(let i=first;i<=last;i++)if(Math.abs(x+dx*i/n-o.x)<w&&Math.abs(z+dz*i/n-o.z)<d)return false;
 }
 return true;
}
// B-Day is full of doors a metre wide: a finer grid, and a spot in the middle of every door and a step before and after it.
const [step402,reach402,room402,wide402]=BDAY?[2,3.1,.48,36]:[4,6,.55,32],nodes=BDAY?bday416.doors.flatMap(([x,z,ax])=>[0,-.9,.9].map(k=>ax?[x,z+k]:[x+k,z])).concat(bday416.spots||[]).filter(p=>!blocked(...p,0,room402)):[];
for(let x=-wide402;x<=wide402;x+=step402)for(let z=-28;z<=28;z+=step402)if(!blocked(x,z,0,room402))nodes.push([x,z]);const edges=nodes.map((a,i)=>nodes.flatMap((b,j)=>i!==j&&Math.hypot(a[0]-b[0],a[1]-b[1])<reach402&&clearLine(...a,...b,room402)?[j]:[]));
// The numbers of the walkable spots that hang together: the biggest group, without pockets nobody can get into.
const joined=(()=>{const left=new Set(nodes.keys());let best=[];while(left.size){const g=[left.values().next().value];left.delete(g[0]);for(const i of g)for(const j of edges[i])if(left.delete(j))g.push(j);if(g.length>best.length)best=g;}return new Set(best);})();
// Static navigation graph: cache only graph routes, never moving endpoints or collision checks.
const routeCache=new Map(),ROUTE_CACHE_LIMIT=256;
const nearest=(x,z)=>{const candidates=nodes.map((p,i)=>{const dx=p[0]-x,dz=p[1]-z;return {i,d:Math.hypot(dx,dz)};});candidates.sort((a,b)=>a.d-b.d||a.i-b.i);for(const c of candidates)if(clearLine(x,z,nodes[c.i][0],nodes[c.i][1],.48))return c.i;return -1;};
const reachable=(x,z)=>joined.has(nearest(x,z));
function path(x,z,X,Z){
 if(clearLine(x,z,X,Z,.48)&&!blocked(X,Z,0,.48))return [[X,Z]];
 const a=nearest(x,z),b=nearest(X,Z);if(a<0||b<0)return [];
 const key=a*nodes.length+b;let route=routeCache.get(key);
 if(!route){
  const cost=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1),open=new Set([a]);cost[a]=0;
  const h=i=>Math.hypot(nodes[i][0]-nodes[b][0],nodes[i][1]-nodes[b][1]);
  route=[];while(open.size){let u=-1,f=Infinity;for(const i of open){const k=cost[i]+h(i);if(k<f){f=k;u=i;}}open.delete(u);if(u===b){for(let i=b;i!==-1;i=prev[i])route.unshift(i);break;}for(const v of edges[u]){const next=cost[u]+Math.hypot(nodes[u][0]-nodes[v][0],nodes[u][1]-nodes[v][1]);if(next<cost[v]){cost[v]=next;prev[v]=u;open.add(v);}}}
  if(routeCache.size>=ROUTE_CACHE_LIMIT)routeCache.delete(routeCache.keys().next().value);routeCache.set(key,route);
 }
 if(!route.length)return [];const result=route.map(i=>nodes[i].slice());if(!blocked(X,Z,0,.48)&&clearLine(...nodes[b],X,Z,.48))result.push([X,Z]);return result;
}
// Segment vs actual map volumes, including vertical separation. No line of sight through solid containers.
const sightBounds=objects.map(o=>[o.x-o.w/2,o.x+o.w/2,o.y,o.y+o.h,o.z-o.d/2,o.z+o.d/2]);
function botSight(a,b){
 const ax=a.x,ay=a.y,az=a.z,dx=b.x-ax,dy=b.y-ay,dz=b.z-az;
 const minX=Math.min(ax,b.x),maxX=Math.max(ax,b.x),minY=Math.min(ay,b.y),maxY=Math.max(ay,b.y),minZ=Math.min(az,b.z),maxZ=Math.max(az,b.z);
 const px=Math.abs(dx)<1e-8,py=Math.abs(dy)<1e-8,pz=Math.abs(dz)<1e-8;
 for(const o of sightBounds){
  if((!px&&(maxX<o[0]||minX>o[1]))||(!py&&(maxY<o[2]||minY>o[3]))||(!pz&&(maxZ<o[4]||minZ>o[5])))continue;
  let lo=0,hi=1,u,v;
  if(px){if(ax<o[0]||ax>o[1])continue;}else{u=(o[0]-ax)/dx;v=(o[1]-ax)/dx;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)continue;}
  if(py){if(ay<o[2]||ay>o[3])continue;}else{u=(o[2]-ay)/dy;v=(o[3]-ay)/dy;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)continue;}
  if(pz){if(az<o[4]||az>o[5])continue;}else{u=(o[4]-az)/dz;v=(o[5]-az)/dz;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));}
  if(lo<=hi&&hi>.001&&lo<.999)return false;
 }return true;
}

// 2.3.1: conservative CPU occlusion. One opaque rectangular face must cover the entire target AABB.
// The extrema of a perspective projection over a box occur at its corners; interval products avoid eight rays.
function occluderFaces231(objects,eye){
 const faces=[];
 for(const o of objects){
  if(!['red','blue','green','dark','concrete','wood'].includes(o.kind)||!o.wall&&Math.min(o.w,o.d,o.h)<.5)continue;
  const lo=[o.x-o.w/2,o.y,o.z-o.d/2],hi=[o.x+o.w/2,o.y+o.h,o.z+o.d/2];
  for(const k of [0,1,2]){
   const side=eye[k]<lo[k]-.06?1:eye[k]>hi[k]+.06?-1:0;if(!side)continue;
   const u=(k+1)%3,v=(k+2)%3,plane=side===1?lo[k]:hi[k];if((plane-eye[k])*side<.25)continue;
   faces.push({k,u,v,side,plane,d:(plane-eye[k])*side,umin:lo[u]+.035,umax:hi[u]-.035,vmin:lo[v]+.035,vmax:hi[v]-.035});
  }
 }
 return faces;
}
// 3.66: B-Day's walls are rows of thin boxes, none of which hides anybody alone. Boxes that touch in one line become whole
// walls: one for every height that a run of them reaches. Concrete only: fences, cloth, trees and the van have holes.
function wallRuns366(objects){
 const lines=new Map(),out=[];
 for(const o of objects){if(o.kind!=='concrete'||o.y>.01)continue;
  for(const [axis,at,t,c,len] of [['x',o.z,o.d,o.x,o.w],['z',o.x,o.w,o.z,o.d]]){if(len<.3)continue;const k=axis+at.toFixed(2)+'|'+t.toFixed(2);if(!lines.has(k))lines.set(k,{axis,at,t,p:[]});lines.get(k).p.push([c-len/2,c+len/2,o.h]);}}
 for(const {axis,at,t,p} of lines.values()){p.sort((a,b)=>a[0]-b[0]);
  for(const h of new Set(p.map(q=>q[2]))){if(h<1.65)continue;let a=null,b=0,own=false;
   const end=()=>{if(a!==null&&own&&b-a>.6)out.push({x:axis==='x'?(a+b)/2:at,z:axis==='x'?at:(a+b)/2,w:axis==='x'?b-a:t,d:axis==='x'?t:b-a,h,y:0,kind:'concrete',wall:true});a=null;own=false;};
   for(const q of p){if(q[2]<h)continue;if(a!==null&&q[0]-b>.01)end();if(a===null){a=q[0];b=q[1];}else b=Math.max(b,q[1]);own||=q[2]===h;}end();}}
 const key=o=>[o.x,o.z,o.w,o.d,o.h].map(v=>v.toFixed(2)).join();return [...new Map(out.map(o=>[key(o),o])).values()];// a square box stands in both directions
}
function coveredBox231(lo,hi,eye,faces){
 const pad=.035;
 for(const f of faces){
  const {k,u,v,side,plane,d}=f;
  const near=(side===1?lo[k]-pad-eye[k]:eye[k]-hi[k]-pad),far=(side===1?hi[k]+pad-eye[k]:eye[k]-lo[k]+pad);
  if(near<=d+.04||far<near)continue;
  const t0=d/far,t1=d/near;
  const a=lo[u]-pad-eye[u],b=hi[u]+pad-eye[u],c=lo[v]-pad-eye[v],e=hi[v]+pad-eye[v];
  const u0=eye[u]+Math.min(a*t0,a*t1),u1=eye[u]+Math.max(b*t0,b*t1);
  if(u0<f.umin||u1>f.umax)continue;
  const v0=eye[v]+Math.min(c*t0,c*t1),v1=eye[v]+Math.max(e*t0,e*t1);
  if(v0>=f.vmin&&v1<=f.vmax)return true;
 }
 return false;
}
function packSignMatrices231(group){const buffer=new Float32Array(group.length*16);for(let i=0;i<group.length;i++)group[i].computeWorldMatrix(true).copyToArray(buffer,i*16);return buffer;}
function trimUnderDock231(positions,indices){
 const out=[];let removed=0;
 const inside=i=>Math.abs(positions[i*3])<37.98&&Math.abs(positions[i*3+2])<31.98;
 for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];if(inside(a)&&inside(b)&&inside(c)){removed++;continue;}out.push(a,b,c);}
 return {indices:out,removed};
}
// B-Day renderer (v416). Everything built is one file of merged surfaces made by tools/bday_v416, one mesh each; models are thin instances.
// Collision stays in the shared objects list and one invisible pickable mesh mirrors it for bullets.
// Low preset: a scanned prop keeps its colour map only. The full material costs three textures and the heaviest shader per prop.
function cheapProp324(B,mesh){
 const one=m=>{if(!m||!('albedoTexture'in m))return m;const c=new B.StandardMaterial(m.name,mesh.getScene());c.diffuseTexture=m.albedoTexture;c.diffuseColor=m.albedoColor?.clone?.()||B.Color3.White();c.specularColor=B.Color3.Black();c.backFaceCulling=m.backFaceCulling;c.maxSimultaneousLights=2;
  if(m.transparencyMode){c.transparencyMode=m.transparencyMode;c.alphaCutOff=m.alphaCutOff;c.useAlphaFromDiffuseTexture=true;if(c.diffuseTexture)c.diffuseTexture.hasAlpha=true;}
  for(const t of new Set([m.bumpTexture,m.metallicTexture,m.ambientTexture,m.emissiveTexture]))if(t&&t!==m.albedoTexture)t.dispose();m.dispose(false,false);return c;};
 const m=mesh.material;if(m?.subMaterials)m.subMaterials=m.subMaterials.map(one);else mesh.material=one(m);
}
// The simple material reads colour maps as they are, so the loader must not decode them.
const HARBOR_MODELS=new Set(['barrel_rust','barrel_blue','jerrycan','jersey_barrier','covered_car','tyre','trash_can','utility_box']);
const propRoot355=m=>'assets/models/'+(modules['gi326.js'].SHARED.has(m)?'lamps/':!BDAY||HARBOR_MODELS.has(m)?'harbor3/':'bday/');
// The models this map will ask for, so they can come down while the menus are opening.
const propFiles355=low=>[...new Set([...(BDAY?bday416.props.map(p=>p.m):harbor3Props.flatMap(p=>HARBOR3_GROUPS[p.type].items.map(i=>i[0])).filter(m=>m!=='pallet')),...(BDAY?[]:modules['gi326.js'].fixtures('harbor').map(f=>f.m))])].map(m=>(low?LOW407:propRoot355(m))+m+'.glb').concat(BDAY?[(low?LOW407:'assets/models/bday/')+'map_v419.bin']:[]);
const LOW407='assets/models/low/';// v407: a third of the triangles (tools/low_v407)
const loadProp324=(B,root,model,s,pbr)=>pbr?B.SceneLoader.LoadAssetContainerAsync(root,model+'.glb',s):B.LoadAssetContainerAsync(LOW407+model+'.glb',s,{pluginOptions:{gltf:{useSRGBBuffers:false,onParsed:d=>colourOnly355(d.json)}}});
// The simple material keeps the colour map alone: the other maps are not even decoded.
function colourOnly355(g){for(const m of g?.materials||[]){const c=m.pbrMetallicRoughness;if(!c?.baseColorTexture)continue;delete c.metallicRoughnessTexture;delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;delete m.extensions?.KHR_materials_specular;}}
function buildBDay416(B,s,{mobile=false,profile={pbr:!mobile,textureSize:512,normals:true,filter:4}}={}){
 const L=bday416,V=B.Vector3,C=B.Color3,root='assets/textures/bday/',pbr=!!profile.pbr,normals=!mobile&&profile.normals!==false,hi=!mobile&&pbr&&[2048,4096].includes(profile.mapTex);
 const worldMaterials=[],shadowCasters=[],decorShadowCasters=[],meshes=[],report={props:0,models:0,instances:0,failed:[],ready:false,batches:0};
 let probe=null;
 const texCache=new Map();
 const T=(file,linear=false)=>{const k=file+'|'+linear;if(texCache.has(k))return texCache.get(k);const t=new B.Texture(file.includes('assets/')?file:root+file,s);t.anisotropicFilteringLevel=profile.filter||4;if(linear)t.gammaSpace=false;texCache.set(k,t);return t;};
 const keep=m=>{m.maxSimultaneousLights=2;worldMaterials.push(m);return m;};
 // One scanned surface: colour, normal (its height in alpha for the strong computers), and shade, roughness and metal in one picture.
 function surface(name,key,o={}){let m;const file=kind=>hi?'2k/'+key+kind+'.webp':key+kind+'_512.jpg';
  if(pbr){m=new B.PBRMaterial('bday '+name,s);m.albedoTexture=T(file(''));m.metallic=m.roughness=1;
   m.metallicTexture=T(file('_orm'),true);m.useRoughnessFromMetallicTextureGreen=true;m.useRoughnessFromMetallicTextureAlpha=false;m.useMetallnessFromMetallicTextureBlue=true;m.useAmbientOcclusionFromMetallicTextureRed=true;
   if(normals){const n=T(file('_n'),true);n.level=o.bump??.9;m.bumpTexture=n;if(hi&&o.depth)modules['depth327.js'].relief(B,s,m,o.depth,o.tile);}
   m.environmentIntensity=o.env??.85;m.specularIntensity=o.spec??.55;}
  else{m=new B.StandardMaterial('bday '+name,s);m.diffuseTexture=T(file(''));m.specularColor=new C(.03,.03,.03);m.specularPower=12;}
  return keep(m);}
 // Craters, ruts, soot, dust and wet sand of the whole ground in one picture, laid over the tiled one.
 const light=T('ground_map.webp');light.coordinatesIndex=1;light.wrapU=light.wrapV=B.Texture.CLAMP_ADDRESSMODE;
 const ground_=(key,o)=>{const m=surface('ground '+key,key,o);(m.albedoColor||m.diffuseColor).setAll(1);m.lightmapTexture=light;m.useLightmapAsShadowmap=true;return m;};
 const mirror=pbr&&profile.models>1?mirror419(B,s,L.fires,mobile):null;
 const lit=new B.StandardMaterial('bday lit windows luminous',s);lit.disableLighting=true;lit.emissiveColor=new C(1,.40,.07);
 const mats={plaster:surface('plaster','plaster',{depth:.012,tile:2.5}),brick:surface('brick','brick',{depth:.02,tile:2}),stone:surface('stone','stone'),conc:surface('concrete','conc',{depth:.012,tile:2.2}),
  debris:surface('debris','debris'),tiles:surface('roof tiles','tiles'),steel:surface('steel','steel',{spec:.8}),planks:surface('planks','planks'),beam:surface('beams','beam'),cloth:surface('sandbags','cloth'),mud:surface('earth','mud',{depth:.03,tile:2.9}),
  ground_cobble:ground_('cobble',{depth:.02,tile:2.4,env:1,spec:.75}),ground_mud:ground_('mud',{depth:.03,tile:2.5}),ground_sand:ground_('sand',{bump:1.1,env:1}),far:surface('far city','conc',{bump:0}),outer:surface('land beyond','mud',{bump:1.2}),glow:lit};
 land419(B,mats.outer,T((hi?'2k/':'')+'land.webp'),T(hi?'2k/grass.webp':'grass_512.jpg'),pbr);
 if(pbr)wet417(B,mats.ground_cobble,L.fires.filter(f=>f[5]&&f[1]<4&&f[0]>-25&&f[0]<22),{water:false,std:false,reach:12,mirror:mirror?.rt});
 mats.cloth.backFaceCulling=mats.tiles.backFaceCulling=mats.steel.backFaceCulling=false;
 // Soot, scorch, craters and bullet holes: one mesh laid on the ground and the walls. [kind, x, y, z, width, height, turn, wall normal x, z]
 {const scars=keep(new B.StandardMaterial('bday scars',s)),t=T('scars.webp');t.hasAlpha=true;scars.diffuseTexture=t;scars.useAlphaFromDiffuseTexture=true;scars.specularColor=C.Black();scars.transparencyMode=2;scars.backFaceCulling=false;scars.zOffset=-2;scars.disableDepthWrite=true;
  const p=[],n=[],u=[],ind=[],AT={scorch:[0,.5],crater:[.5,.5],soot:[0,0],holes:[.5,0]};
  L.decals.forEach(([k,x,y,z,w,h,r,nx,nz],i)=>{const wall=nx!==undefined,c=Math.cos(r),q=Math.sin(r),R=wall?[nz,0,-nx]:[c,0,q],U=wall?[0,1,0]:[-q,0,c],N=wall?[nx,0,nz]:[0,1,0],b=p.length/3,[u0,v0]=AT[k];
   for(const [a,e] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(x+R[0]*a*w/2+U[0]*e*h/2,(wall?y:.012+i*.0004)+U[1]*e*h/2,z+R[2]*a*w/2+U[2]*e*h/2);n.push(...N);u.push(u0+.25+a*.248,v0+.25+e*.248);}ind.push(b,b+2,b+1,b,b+3,b+2);});
  const vd=new B.VertexData();Object.assign(vd,{positions:p,normals:n,uvs:u,indices:ind});const m=new B.Mesh('bday scars',s);vd.applyToMesh(m);m.material=scars;m.isPickable=false;m.receiveShadows=true;m.freezeWorldMatrix();meshes.push(m);}
 // Flat quads, seen from above: [x0, x1, z0, z1, y].
 const flat=(name,list,tile)=>{const p=[],n=[],u=[],i=[];for(const [x0,x1,z0,z1,y] of list){const b=p.length/3;for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]]){p.push(x,y,z);n.push(0,1,0);u.push(x/tile,z/tile);}i.push(b,b+1,b+2,b,b+2,b+3);}
  const vd=new B.VertexData(),m=new B.Mesh(name,s);Object.assign(vd,{positions:p,normals:n,uvs:u,indices:i});vd.applyToMesh(m);m.freezeWorldMatrix();m.doNotSyncBoundingInfo=true;return m;};
 // The river, its harbour reaches and the sea: one mesh. Dark, almost a mirror of the sky and the fires' glow.
 const waterFile='assets/textures/hof170/water_normal_512.jpg',water=flat('bday water',[[-4.3,4.3,-95,95,-1.1],[-1000,-33,-1000,1000,-.3],[-33,1000,-1000,-122,-.3],[-33,1000,122,1000,-.3],[205,1000,-122,122,-.3]],4);{let m;
  if(pbr){m=new B.PBRMaterial('bday water',s);m.albedoColor=new C(.014,.022,.027);m.metallic=.25;m.roughness=.10;m.environmentIntensity=2.4;m.specularIntensity=1;m.metallicF0Factor=1;const n=T(waterFile,true);n.level=1.5;m.bumpTexture=n;}
  else{m=new B.StandardMaterial('bday water',s);m.diffuseTexture=T('assets/textures/hof170/water_256.jpg');m.emissiveColor=new C(.17,.22,.26);m.specularColor=C.Black();m.disableLighting=true;/* lit, the low tier's shading turned it black */}
  wet417(B,m,[...L.fires.filter(f=>Math.abs(f[0])<17&&Math.abs(f[2])<26).sort((a,b)=>Math.abs(a[0])-Math.abs(b[0])).slice(0,pbr?10:5),...L.fires.filter(f=>f[0]<-50&&f[0]>-100).map(f=>[...f.slice(0,4),70])],{water:true,std:!pbr,reach:pbr?26:22,mirror:mirror?.rt});
  water.material=keep(m);water.isPickable=true;water.receiveShadows=false;meshes.push(water);}
 const waves=water.material.bumpTexture||water.material.diffuseTexture;
 // What feet and bullets meet at height 0: the land without the water. The seen ground lies on it, in three surfaces.
 const banks=waters.filter(w=>w[0]>-5).map(w=>[w[2],w[3]]).sort((a,b)=>a[0]-b[0]),cross=[];banks.slice(1).forEach((b,i)=>cross.push([-4.3,4.3,banks[i][1],b[0],0]));
 const ground=flat('bday ground',[[-34.2,-4.3,-32,32,0],[4.3,38,-32,32,0],...cross],3);ground.material=mats.ground_mud;ground.isVisible=false;ground.isPickable=true;
 // ---- everything that was built (map_v419.bin): one mesh a surface ----
 async function loadMap(){
  const get=()=>fetch((pbr?'assets/models/bday/':LOW407)+'map_v419.bin').then(r=>{if(!r.ok)throw Error('map '+r.status);return r.arrayBuffer();}),buf=await get().catch(get);
  const n=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));let at=4+n;const take=(T,len)=>{const a=new T(buf,at,len);at+=Math.ceil(a.byteLength/4)*4;return a;};
  for(const g of head.groups){const pos=take(Int16Array,g.v*3),uv=take(Int16Array,g.v*2),nor=take(Int8Array,g.v*3),col=take(Uint8Array,g.v*3),ix=take(g.v>65535?Uint32Array:Uint16Array,g.i),flat=/^ground/.test(g.m),far=!!g.s,scale=g.s||400;
   const vd=new B.VertexData(),c=new Float32Array(g.v*4),ind=new Uint32Array(g.i);for(let i=0;i<g.v;i++){for(let k=0;k<3;k++){const v=col[i*3+k]/255;c[i*4+k]=pbr?v:Math.sqrt(v);/* the low tier shades in display space */}c[i*4+3]=1;}
   for(let i=0;i<g.i;i+=3){ind[i]=ix[i];ind[i+1]=ix[i+2];ind[i+2]=ix[i+1];}/* this scene winds the other way round */
   vd.positions=Float32Array.from(pos,v=>v/scale);vd.normals=Float32Array.from(nor,v=>v/127);vd.uvs=Float32Array.from(uv,v=>v/1024);vd.colors=c;vd.indices=ind;
   if(flat){const u=new Float32Array(g.v*2);for(let i=0;i<g.v;i++){u[i*2]=(pos[i*3]/scale+38)/76;u[i*2+1]=(pos[i*3+2]/scale+32)/64;}vd.uvs2=u;}mirror?.surface(g.m,vd);
   const mesh=new B.Mesh('bday '+g.m,s);vd.applyToMesh(mesh);mesh.material=mats[g.m];mesh.isPickable=false;mesh.receiveShadows=!far;mesh.freezeWorldMatrix();mesh.doNotSyncBoundingInfo=true;if(!flat&&!far)shadowCasters.push(mesh);meshes.push(mesh);report.batches++;}
  mirror?.done();
 }
 // ---- one invisible pickable collider for bullets, matching the shared collision boxes ----
 {const p=[],ind=[];for(const o of objects){const x0=o.x-o.w/2,x1=o.x+o.w/2,y0=o.y,y1=o.y+o.h,z0=o.z-o.d/2,z1=o.z+o.d/2,base=p.length/3;p.push(x0,y0,z0,x1,y0,z0,x1,y1,z0,x0,y1,z0,x0,y0,z1,x1,y0,z1,x1,y1,z1,x0,y1,z1);for(const f of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]])ind.push(base+f[0],base+f[1],base+f[2],base+f[0],base+f[2],base+f[3]);}
  const vd=new B.VertexData();vd.positions=p;vd.indices=ind;const n=[];B.VertexData.ComputeNormals(p,ind,n);vd.normals=n;const col=new B.Mesh('bday bullet colliders',s);vd.applyToMesh(col);col.isVisible=false;col.isPickable=true;col.freezeWorldMatrix();}
 // ---- models as thin instances ----
 const sunShadow=()=>s.lights.find(l=>l.name==='moon')?.getShadowGenerator?.();
 // Low without the baked light clips at white: scale the sun down to keep its colour, and lift the shade so nobody hides in black.
 const sunlit324=m=>{if(!m||!('diffuseColor'in m)||m.disableLighting||modules['gi326.js'].state())return;const c=m._lit326=m.diffuseColor;m.diffuseColor=c.scale(.13);m.emissiveColor=new C(c.r*.50,c.g*.54,c.b*.60);};
 // Burnt cars rust; the burnt-out tank keeps enough grey to be seen against the smoke.
 const WEAR={burnt_sedan_v402:[.74,.50,.36],burnt_suv_v402:[.62,.44,.34],sherman_v416:[2.6,2.4,2.2],opel_v416:[1.7,1.6,1.5]};
 async function loadProps(){
  if(!B.SceneLoader?.LoadAssetContainerAsync){report.ready=true;return;}
  const placements=new Map();for(const p of L.props){if(!placements.has(p.m))placements.set(p.m,[]);placements.get(p.m).push(p);}
  await Promise.all([loaded,...[...placements.keys()].map(async model=>{try{
   const c=await loadProp324(B,propRoot355(model),model,s,pbr);
   const geo=c.meshes.filter(m=>m.getTotalVertices?.()>0);if(!geo.length)throw Error('empty '+model);for(const m of geo)m.computeWorldMatrix(true);c.addAllToScene();
   let mesh=geo.length>1?B.Mesh.MergeMeshes(geo,true,true,undefined,false,true):geo[0];if(mesh.parent)mesh.setParent(null);mesh.bakeCurrentTransformIntoVertices?.();
   for(const n of c.transformNodes||[])if(!n.getChildMeshes?.().length)n.dispose?.();for(const r of c.meshes)if(r!==mesh&&!r.getTotalVertices?.())r.dispose?.(true);
   mesh.name='bday '+model;if(!pbr)cheapProp324(B,mesh);const ms=mesh.material?.subMaterials||[mesh.material];const wear=WEAR[model];for(const mt of ms){if(mt&&'environmentIntensity'in mt){mt.environmentIntensity=.85;mt.maxSimultaneousLights=2;}if(wear&&mt)(mt.albedoColor||mt.diffuseColor).set(...(pbr?wear:wear.map(v=>v**.45)));}if(!pbr)ms.forEach(sunlit324);
   const list=placements.get(model),buf=new Float32Array(list.length*16);list.forEach((v,i)=>B.Matrix.Compose(new V(v.sc,v.sc,v.sc),B.Quaternion.RotationYawPitchRoll(v.ry,0,0),new V(v.x,v.y,v.z)).copyToArray(buf,i*16));
   mesh.thinInstanceSetBuffer('matrix',buf,16,true);mesh.thinInstanceRefreshBoundingInfo?.(false);mesh.isPickable=false;mesh.receiveShadows=true;meshes.push(mesh);
   if(model!=='jerrycan'){decorShadowCasters.push(mesh);const g=sunShadow();if(g)g.addShadowCaster(mesh,false);}
   report.models++;report.instances+=list.length;
  }catch(e){report.failed.push(model);console.warn('B-Day props: '+model+' unavailable',e);}})]);
  const g=sunShadow()?.getShadowMap?.();if(g)g.refreshRate=g.refreshRate;
  report.ready=true;
 }
 const loaded=loadMap().then(()=>{if(!pbr)worldMaterials.forEach(sunlit324);});
 loadProps();
 function setProbe(p){if(p===probe)return;probe=p;for(const m of worldMaterials)if('albedoTexture'in m){m.reflectionTexture=p||null;}}
 const info={map:'bday',reflect:false,pbr,textureSize:hi?2048:512,probeReady:false};
 return {ground,occluders231:wallRuns366(objects),occlusionStatic231:new Map(),visibility231:{tested:0,occluded:0,disabled:0,candidates:0,ms:0},occluderFaces231,coveredBox231,shadowCasters,decorShadowCasters,lightTargets:[],lampReceivers:[],puddleReceivers:[],
  setWorldGrade(){},setDynamicMoonShadows(){},setRealism(){},realismReady:()=>false,setLensWater(){},setLampLevel(){},
  setDaylight(){},daylight:()=>true,setNightRemaster(){},setWetness(){},setQuality(){},loaded,fires402:L.fires,
  setWeather(q,safe,p){setProbe(safe?null:p);info.probeReady=!!probe;},
  harbor3Report:()=>({groups:L.props.length,models:report.models,instances:report.instances,failed:report.failed,ready:report.ready,colliders:1,meshes:meshes.length}),
  renderInfo:()=>({...info,geometryBatches:report.batches,water:false}),
  advance(dt){mirror?.advance();waves.uOffset=(waves.uOffset+dt*.012)%1;waves.vOffset=(waves.vOffset+dt*.021)%1;}};
}
function buildWorld(B,s,shadow,{mobile=false,profile={pbr:!mobile,textureSize:512,models:2,normals:true,filter:4,reflect:false,water:false}}={}){
 if(BDAY)return buildBDay416(B,s,{mobile,profile});
 // 3.0: invisible but pickable boxes keep bullets, players and bots honest around the prop models.
 const harbor3Colliders=[],harbor3Meshes=[],harbor3Report={groups:harbor3Props.length,models:0,instances:0,failed:[],ready:false};
 function harbor3Collider(o){const a=B.MeshBuilder.CreateBox('harbor3 prop collider '+o.prop,{width:o.w,height:o.h,depth:o.d},s);a.position.set(o.x,o.h/2,o.z);a.isVisible=false;a.isPickable=true;a.checkCollisions=false;a.freezeWorldMatrix?.();harbor3Colliders.push(a);}
 async function loadHarbor3Props(){
  if(!B.SceneLoader?.LoadAssetContainerAsync)return;
  const placements=new Map();
  for(const p of harbor3Props){const g=HARBOR3_GROUPS[p.type],c=Math.cos(p.rot),sn=Math.sin(p.rot);for(const [model,lx,lz,ly,ry,,flat] of g.items){if(!placements.has(model))placements.set(model,[]);placements.get(model).push({x:p.x+lx*c+lz*sn,z:p.z-lx*sn+lz*c,y:ly||0,ry:p.rot+(ry||0),flat});}}
  for(const f of modules['gi326.js'].fixtures('harbor')){if(!placements.has(f.m))placements.set(f.m,[]);placements.get(f.m).push(f);}
  const sunShadow=()=>s.lights.find(l=>l.name==='moon')?.getShadowGenerator?.();
  const finish=mesh=>{mesh.isPickable=false;mesh.receiveShadows=true;mesh.alwaysSelectAsActiveMesh=false;decorShadowCasters.push(mesh);harbor3Meshes.push(mesh);const g=sunShadow();if(g){g.addShadowCaster(mesh,false);const sm=g.getShadowMap?.();if(sm)sm.refreshRate=sm.refreshRate;}};
  const place=(mesh,list)=>{const m=B.Matrix,q=B.Quaternion;const mats=list.map(v=>m.Compose(new B.Vector3(1,1,1),v.flat?q.RotationYawPitchRoll(v.ry,Math.PI/2,0):q.RotationYawPitchRoll(v.ry,0,0),new B.Vector3(v.x,v.y,v.z)));const buf=new Float32Array(mats.length*16);mats.forEach((x,i)=>x.copyToArray(buf,i*16));mesh.thinInstanceSetBuffer('matrix',buf,16,true);mesh.thinInstanceRefreshBoundingInfo?.(false);harbor3Report.instances+=list.length;finish(mesh);};
  if(placements.has('pallet')){try{const wood=mats.wood,parts=[];const slat=(x,y,z,w,h,d)=>{const a=B.MeshBuilder.CreateBox('pallet part',{width:w,height:h,depth:d},s);a.position.set(x,y,z);parts.push(a);};
   for(const x of [-.53,0,.53])slat(x,.045,0,.1,.09,1);for(const z of [-.45,0,.45])slat(0,.105,z,1.2,.03,.1);for(let i=0;i<7;i++)slat(0,.135,-.45+i*.15,1.2,.022,.11);
   const pallet=B.Mesh.MergeMeshes(parts,true,true);pallet.name='harbor3 pallets';pallet.material=wood;place(pallet,placements.get('pallet'));harbor3Report.models++;}catch(e){harbor3Report.failed.push('pallet');console.warn('Harbor props: pallet fallback',e);}}
  await Promise.all([...placements.keys()].filter(k=>k!=='pallet').map(async model=>{try{
   const c=await loadProp324(B,propRoot355(model),model,s,pbr);
   const geo=c.meshes.filter(m=>m.getTotalVertices?.()>0);if(!geo.length)throw Error('empty '+model);
   for(const m of geo){m.computeWorldMatrix(true);}
   c.addAllToScene();
   let mesh=geo.length>1?B.Mesh.MergeMeshes(geo,true,true,undefined,false,true):geo[0];
   if(mesh.parent)mesh.setParent(null);mesh.bakeCurrentTransformIntoVertices?.();
   for(const n of c.transformNodes||[])if(!n.getChildMeshes?.().length)n.dispose?.();
   for(const r of c.meshes)if(r!==mesh&&!r.getTotalVertices?.())r.dispose?.(true);
   mesh.name='harbor3 '+model;if(!pbr)cheapProp324(B,mesh);
   const mat=mesh.material;if(mat&&'environmentIntensity'in mat){mat.environmentIntensity=.9;mat.maxSimultaneousLights=4;}if(WINTER)modules['winter373.js'].frost(B,mat);
   place(mesh,placements.get(model));harbor3Report.models++;
  }catch(e){harbor3Report.failed.push(model);console.warn('Harbor props: '+model+' unavailable',e);}}));
  harbor3Report.ready=true;
 }
 const pbr=profile.pbr;
 const optimize231=!profile.legacy231;let oceanTrianglesSkipped231=0,signsBefore231=0,signsAfter231=0;
 const V=B.Vector3,C=B.Color3,colors={red:'#85443b',blue:'#395b77',green:'#50694e',dark:'#454e56',concrete:'#9b9a8d',wood:'#806247'};
 const worldMaterials=[],mats={},staticGroups=new Map(),normalPairs=[],details=[],detailGroups=new Map(),shadowCasters=[],decorShadowCasters=[],decorChunks=[];const cell=(x,z)=>Math.floor(x/18)+','+Math.floor(z/18);const remember=(a,list,range)=>{const xs=list.map(v=>v.position.x),zs=list.map(v=>v.position.z);const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;decorChunks.push({a,x,z,r:Math.max(10,Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))/2+8),range});a.freezeWorldMatrix?.();}; const textureRoot='assets/textures/';
 // Rendering Core 3.0: authored linear ORM channels and per-surface normal strength.
 const normalLevels={red:.65,blue:.65,green:.65,dark:.65,cargoDark:.65,door:.65,door_red:.65,door_green:.65,door_dark:.65,steel:.34,concrete:.55,wood:.58,asphalt:.48,water:.38,fence:.30,crane:.33,structural:.30};
 // Depth of the relief and metres per texture, for the tiers that load the scans with height.
 const CARGO327=[.045,3.1],DOOR327=[.05,3.1],depth327={red:CARGO327,blue:CARGO327,green:CARGO327,dark:CARGO327,cargoDark:CARGO327,door:DOOR327,door_red:DOOR327,door_green:DOOR327,door_dark:DOOR327,concrete:[.02,3],wood:[.014,1.8]};
 const hi410=!mobile&&pbr&&[2048,4096].includes(profile.mapTex)?profile.mapTex:0;
 const tex=(name)=>{let key=name.split('/').pop().replace(/^shipment_asphalt/,'asphalt');if(hi410){const m=/^(concrete|wood|red|blue|green|dark|door(?:_red|_green|_dark)?)(?:_(normal|mr))?$/.exec(key);if(m){let base=m[1];const kind=m[2];if(kind)base=base.replace(/^(blue|green|dark)$/,'red').replace(/^door_(red|green|dark)$/,'door');const t=new B.Texture(textureRoot+'harbor4k/'+base+(kind==='normal'?'_n_'+hi410:kind==='mr'?'_orm_2048':'_'+hi410)+'.webp?v=327',s);t.anisotropicFilteringLevel=profile.filter;return t;}}const supported=/^(red|blue|green|steel|concrete|wood|asphalt|water|crane)(_(normal|mr))?$/.test(key);const size=/_(normal|mr)$/.test(key)?(mobile?512:Math.max(512,profile.textureSize)):profile.textureSize;const newKey=/^(asphalt|concrete|wood|red|blue|green|dark|door(?:_red|_green|_dark)?)(_(normal|mr))?$/.test(key);if(newKey)key=key.replace(/^(blue|green|dark)_(normal|mr)$/,'red_$2').replace(/^door_(red|green|dark)_(normal|mr)$/,'door_$2');const url=textureRoot+(newKey?'hof175/'+key+'_'+size:supported?'hof170/'+key+'_'+size:name)+(/^(red|blue|green|dark)(_|$)/.test(key)?'.jpg?v=327':'.jpg');const t=new B.Texture(url,s);t.anisotropicFilteringLevel=profile.filter;return t;};
 let worldGrade=null;
 function mat(name,color,texture){const metal=['red','blue','green','dark','cargoDark','door','door_red','door_green','door_dark','steel','fence','structural','crane'].includes(name);let m;
  if(!pbr){m=new B.StandardMaterial(name,s);m.diffuseColor=C.FromHexString(color);m.specularColor=new C(metal?.16:.055,metal?.16:.055,metal?.16:.055);m.specularPower=metal?42:18;if(texture){m.diffuseTexture=tex(texture);m.diffuseColor=C.White();if(profile.normals){const normal=tex(texture+'_normal');normal.gammaSpace=false;normal.level=normalLevels[name]??.32;normalPairs.push([m,normal]);}}}
  else{m=new B.PBRMaterial(name,s);m.albedoColor=C.FromHexString(color);m.roughness=metal?.62:.83;m.metallic=metal?.15:.015;m.directIntensity=1;m.environmentIntensity=.30;m.specularIntensity=.88;if(texture){m.albedoTexture=tex(texture);m.albedoTexture.gammaSpace=true;m.albedoColor=C.White();m.roughness=1;m.metallic=1;if(profile.normals){const normal=tex(texture+'_normal');normal.gammaSpace=false;normal.level=normalLevels[name]??.32;m.bumpTexture=normal;normalPairs.push([m,normal]);if(hi410&&depth327[name])modules['depth327.js'].relief(B,s,m,...depth327[name]);}const orm=tex(texture+'_mr');orm.gammaSpace=false;m.metallicTexture=orm;m.useRoughnessFromMetallicTextureGreen=true;m.useRoughnessFromMetallicTextureAlpha=false;m.useMetallnessFromMetallicTextureBlue=true;m.useAmbientOcclusionFromMetallicTextureRed=true;m.ambientTextureStrength=.72;}}
  m.maxSimultaneousLights=3;worldMaterials.push(m);return m;
 }
 for(const [k,c] of Object.entries(colors))mats[k]=mat(k,c,'alpha115/'+(k==='dark'?'steel':k));
 const cargoDark=mat('cargoDark','#454e56','alpha115/dark');const doorMats={blue:mat('door','#395b77','alpha115/door'),red:mat('door_red','#85443b','alpha115/door_red'),green:mat('door_green','#50694e','alpha115/door_green'),dark:mat('door_dark','#454e56','alpha115/door_dark')};for(const m of Object.values(doorMats))for(const t of [m.diffuseTexture,m.albedoTexture,m.bumpTexture,m.metallicTexture])if(t)t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  // v360 weathering: rain runs down the container corrugation from the roof rail (wetter and darker in the runs), and the
  // cast concrete takes rain streaks and splash dirt. Babylon detail maps: R albedo, B roughness, flat normal.
  const cargoRain360=[];if(pbr){const rain=new B.Texture(textureRoot+'harbor3/cargo_rain_v360.webp',s);rain.gammaSpace=false;for(const m of [mats.red,mats.blue,mats.green,mats.dark,cargoDark,...Object.values(doorMats)])if(m.detailMap){m.detailMap.texture=rain;m.detailMap.bumpLevel=0;m.detailMap.diffuseBlendLevel=.85;m.detailMap.roughnessBlendLevel=.35;m.detailMap.isEnabled=true;cargoRain360.push(m);}
   const cm=mats.concrete;if(cm.detailMap){const d=new B.Texture(textureRoot+'harbor3/wall_macro_v350.webp',s);d.gammaSpace=false;d.uScale=d.vScale=3/6.4;cm.detailMap.texture=d;cm.detailMap.bumpLevel=0;cm.detailMap.diffuseBlendLevel=1;cm.detailMap.roughnessBlendLevel=.7;cm.detailMap.isEnabled=true;cm.albedoColor=new C(.84,.84,.82);}}
 const steel=mat('steel','#46535d','alpha115/steel'),paint=mat('paint',pbr?'#6b4c17':'#a68743')/* worn traffic yellow; PBR reads it as linear light */,black=mat('rubber','#252b30'),water=mat('water','#334657','alpha115/water'),fence=mat('fence','#46535d','alpha115/steel'),crane=mat('crane','#a48b3d','alpha115/crane'); let activeWeatherTexture=null,wetness=0,waveTime=0,waterOffset232=0; const waveBands=[],foamBands=[]; for(const t of [fence.diffuseTexture,fence.albedoTexture,normalPairs.find(a=>a[0]===fence)?.[1],fence.metallicTexture])if(t){t.uScale=24;t.vScale=1;}
 const lampMat=new B.StandardMaterial('lamp glass',s);lampMat.emissiveColor=C.FromHexString('#e2d7c4');lampMat.disableLighting=true;const craneLampMat=new B.StandardMaterial('crane lamp lenses',s);craneLampMat.diffuseColor=C.Black();craneLampMat.specularColor=C.Black();craneLampMat.disableLighting=true;craneLampMat.emissiveColor=new C(1.45,1.45,1.40);
 const make=(name,x,y,z,w,h,d,m,solid=false)=>{const opts={width:w,height:h,depth:d};if(/^(red|blue|green|dark|cargoDark)$/.test(m.name))opts.wrap=true;if(B.Vector4&&name==='rail')opts.faceUV=[5.7,5.7,5.7,5.7,.05,.05].map(v=>new B.Vector4(.3,0,.35,v));/* one flat strip of the painted, rusted panel along the sides, plain paint on top */
  if(B.Vector4&&['concrete','wood'].includes(m.name)){const tile=m.name==='wood'?1.8:3;opts.faceUV=[[w,h],[w,h],[d,h],[d,h],[w,d],[w,d]].map(([u,v])=>new B.Vector4(0,0,u/tile,v/tile));}const a=B.MeshBuilder.CreateBox(name,opts,s);a.position.set(x,y,z);a.material=m;a.isPickable=solid;a.receiveShadows=true;if(solid){shadowCasters.push(a);shadow?.addShadowCaster(a);}else{const key=m.name+':'+cell(x,z);if(!staticGroups.has(key))staticGroups.set(key,{m,list:[]});staticGroups.get(key).list.push(a);}return a;};
 const ground=B.MeshBuilder.CreateGround('dock',{width:76,height:64},s);ground.material=mat('asphalt','#646b6f','shipment_asphalt');if(!pbr){ground.material.specularPower=18;}else{ground.material.roughness=1;ground.material.metallic=1;}for(const t of [ground.material.metallicTexture,ground.material.albedoTexture,ground.material.diffuseTexture,ground.material.bumpTexture,normalPairs.find(a=>a[0]===ground.material)?.[1]])if(t){t.uScale=76/3.0;t.vScale=64/3.0;}ground.receiveShadows=true;
 const oldGround={color:ground.material.albedoTexture||ground.material.diffuseTexture,normal:normalPairs.find(a=>a[0]===ground.material)?.[1],mr:ground.material.metallicTexture,spec:ground.material.specularTexture};const gmat=ground.material;
 let realTier230='off',realLight230=null,realAO230=null,realReady230=false,realFailed230=false;
 function setRealism230(tier){realTier230=tier;if(tier==='off'){realReady230=false;gmat.lightmapTexture=null;gmat.ambientTexture=null;return;}
  if(!realLight230&&!realFailed230){try{const fail=()=>{realFailed230=true;realReady230=false;gmat.lightmapTexture=null;gmat.ambientTexture=null;};
   realLight230=new B.Texture(textureRoot+'realism230/dock-light.webp',s,false,true,B.Texture.TRILINEAR_SAMPLINGMODE,undefined,fail);realAO230=new B.Texture(textureRoot+'realism230/dock-ao.webp',s,false,true,B.Texture.TRILINEAR_SAMPLINGMODE,undefined,fail);
   for(const t of [realLight230,realAO230]){t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;t.coordinatesIndex=0;}
   realLight230.gammaSpace=true;realAO230.gammaSpace=false;
  }catch(e){realFailed230=true;console.warn('Realism atlas fallback',e);}}
 }
 function advanceRealism230(){if(realTier230==='off'||realFailed230||realReady230||!realLight230?.isReady()||!realAO230?.isReady())return;
  realLight230.level=realTier230==='ultra'?1.12:.93;gmat.lightmapTexture=realLight230;gmat.useLightmapAsShadowmap=false;gmat.ambientTexture=realAO230;
  if(pbr){gmat.ambientTextureStrength=.87;gmat.ambientTextureImpactOnAnalyticalLights=.38;}realReady230=true;
 }

 const sea=B.MeshBuilder.CreateGround('harbor water',{width:240,height:240},s);sea.position.y=-.85;sea.material=water;sea.isPickable=false;for(const t of [water.diffuseTexture,water.albedoTexture,water.bumpTexture,normalPairs.find(a=>a[0]===water)?.[1]])if(t)t.uScale=t.vScale=18;
 let shaderSea=null,waterShader=null,shaderFailed=false,waterCloud=null,waterCloudReady=false;
 const detailedWater=profile.models>=2&&!profile.bakedWater;
 if(detailedWater){try{waterCloud=new B.Texture('assets/textures/hof158/storm_field.webp',s,false,false,B.Texture.TRILINEAR_SAMPLINGMODE,()=>{waterCloudReady=true;},()=>{waterCloudReady=false;});waterCloud.wrapU=waterCloud.wrapV=B.Texture.WRAP_ADDRESSMODE;}catch(e){console.warn('Water cloud map unavailable',e);}}

 if(profile.water&&B.ShaderMaterial&&!profile.bakedWater){try{
 const vertexSource=`precision highp float;
 attribute vec3 position;uniform mat4 world;uniform mat4 worldViewProjection;uniform float time;uniform float storm;uniform float dayMix;varying vec3 vP;
 void main(){vec3 p=position;float edge=max(abs(p.x)-38.,abs(p.z)-32.);float shore=smoothstep(0.,8.,edge);float a=dot(p.xz,vec2(.27,.14))-time*1.8;float b=dot(p.xz,vec2(-.19,.38))-time*2.15;float c=dot(p.xz,vec2(.42,-.29))-time*2.45;float amp=(.60+.40*storm)*shore*mix(.8,.14,dayMix);p.y+=amp*(.68*sin(a)+.31*sin(b)+.15*sin(c));vP=(world*vec4(p,1.)).xyz;gl_Position=worldViewProjection*vec4(p,1.);}`;
 const seaFS=`precision highp float;
 varying vec3 vP;uniform float time;uniform float storm;uniform float stormFlash;uniform vec3 eye;uniform vec3 fogColor;uniform vec3 lightDir;uniform sampler2D cloudMap;uniform sampler2D waveNormal;uniform samplerCube skyCube;uniform float cloudReady,cloudTime,fogDensity,moonLightFactor,dayMix,farClip;uniform vec3 haze;

vec3 cloudField(vec2 p,float t){
 vec2 drift=vec2(.0042,.0021)*t;
 return texture2D(cloudMap,p+drift).rgb;
}
float cloudDensity(vec3 f,float layer,float weather){
 float shape=1.-abs(layer*2.-1.);
 return smoothstep(.24-.06*weather,.66,f.r*.72+f.g*.28)*smoothstep(0.,.38,shape);
}
vec3 skyBase(float h){return mix(vec3(.094,.124,.158),vec3(.014,.025,.044),pow(clamp(h,0.,1.),.65));}
vec3 stormReflection(vec3 d,float t){
 float h=max(d.y,0.);vec2 p=d.xz/(h+.30)*.40;
 vec3 a=cloudField(p*.88,t),b=cloudField(p*1.12+vec2(.19,-.13),t*.76);
 float density=clamp(cloudDensity(a,.35,.8)+cloudDensity(b,.65,.8)*.55,0.,1.);
 vec3 cloud=mix(vec3(.009,.014,.025),vec3(.041,.057,.077),clamp(a.g*.68+b.g*.32,0.,1.));
 vec3 moon=normalize(lightDir);float halo=pow(max(dot(d,moon),0.),48.);return mix(skyBase(h)+vec3(.08,.11,.15)*halo,cloud,density*smoothstep(.015,.30,h));
}
 void main(){vec2 p=vP.xz;float edge=max(abs(p.x)-38.,abs(p.y)-32.);float shore=smoothstep(0.,8.,edge);float a=dot(p,vec2(.27,.14))-time*1.8;float b=dot(p,vec2(-.19,.38))-time*2.15;float c=dot(p,vec2(.42,-.29))-time*2.45;float amp=(.60+.40*storm)*shore*mix(.8,.14,dayMix);float ca=cos(a),cb=cos(b),cc=cos(c);vec2 slope=amp*(.68*vec2(.27,.14)*ca+.31*vec2(-.19,.38)*cb+.15*vec2(.42,-.29)*cc);slope+=.085*vec2(sin(dot(p,vec2(2.6,1.9))-time*3.),cos(dot(p,vec2(-1.8,2.4))+time*2.7));vec3 n=normalize(vec3(-slope.x,1.,-slope.y));{vec2 q=p*mix(.075,.06,dayMix);vec3 n1=texture2D(waveNormal,q+vec2(time*.011,time*.006)).xyz*2.-1.;vec3 n2=texture2D(waveNormal,q*2.3-vec2(time*.008,-time*.012)).xyz*2.-1.;vec2 ts=(n1.xy+n2.xy)*.2;n=normalize(vec3(-slope.x*.25-ts.x,1.,-slope.y*.25-ts.y));}vec3 v=normalize(eye-vP);float f=.025+.975*pow(1.-clamp(dot(n,v),0.,1.),5.);vec3 deep=vec3(.02,.052,.075);vec3 sky=vec3(.045,.065,.095);float glint;if(dayMix>.5){vec3 r=reflect(-v,n);r.y=abs(r.y);deep=vec3(.022,.062,.078);sky=textureCube(skyCube,r).rgb*.74;glint=pow(max(dot(reflect(-normalize(lightDir),n),v),0.),220.)*2.4;}else{if(cloudReady>.5){sky=stormReflection(reflect(-v,n),cloudTime)*1.35+vec3(.012,.02,.03);}glint=pow(max(dot(reflect(-normalize(lightDir),n),v),0.),110.)*2.6+pow(max(dot(reflect(-normalize(lightDir),n),v),0.),18.)*.18;}float crest=.61*sin(a)+.28*sin(b)+.11*sin(c);float br=texture2D(cloudMap,p*.017+vec2(time*.0035,-time*.002)).r,br2=texture2D(cloudMap,vec2(p.x*.05,p.y*.013)-vec2(time*.006,0.)).g;float foam=smoothstep(.64,.98,crest+(br-.5)*.6)*smoothstep(.3,.78,br2)*shore;float surge=(1.-smoothstep(.15,2.4,abs(edge-1.1-.45*sin(time*1.8+p.x*.25+p.y*.24))))*smoothstep(.0,.3,edge);foam=max(foam*(1.-dayMix*.94),surge*mix(.6,.32,dayMix))*(.45+.55*storm);vec3 col=mix(deep,sky,f)+glint*mix(vec3(.42,.50,.62)*moonLightFactor,vec3(1.,.94,.84),dayMix);col=mix(col,mix(vec3(.3,.35,.4),vec3(.58,.66,.73),dayMix),foam*.8);col+=stormFlash*vec3(.05,.075,.11);float fd=length(eye-vP)*fogDensity;float fog=(1.-exp(-fd*fd))*mix(.55,1.,dayMix);if(dayMix>.01&&farClip>1.)fog=max(fog,dayMix*smoothstep(farClip*.55,farClip*.88,length(eye-vP)));gl_FragColor=vec4(mix(col,mix(fogColor,haze,dayMix),fog),1.);}`;
 const fragmentSource=WINTER?modules['winter373.js'].sea(seaFS):seaFS;
 shaderSea=B.MeshBuilder.CreateGround('spectral water mesh',{width:240,height:240,subdivisions:profile.models>=3?80:56},s);shaderSea.position.y=-.85;shaderSea.isPickable=false;
 if(optimize231&&B.VertexBuffer?.PositionKind&&shaderSea.getVerticesData&&shaderSea.getIndices&&shaderSea.setIndices){
  const pos=shaderSea.getVerticesData(B.VertexBuffer.PositionKind),idx=shaderSea.getIndices();
  if(pos&&idx&&idx.length%3===0){const trimmed=trimUnderDock231(pos,idx);if(trimmed.removed&&trimmed.indices.length){shaderSea.setIndices(trimmed.indices);oceanTrianglesSkipped231=trimmed.removed;}}
 }
 waterShader=new B.ShaderMaterial('AEGIS ocean GLSL',s,{vertexSource:WINTER?modules['winter373.js'].swell(vertexSource):vertexSource,fragmentSource},{attributes:['position'],uniforms:['world','worldViewProjection','time','storm','stormFlash','eye','fogColor','lightDir','cloudReady','cloudTime','fogDensity','moonLightFactor','dayMix','haze','farClip'],samplers:['cloudMap','skyCube','waveNormal']});waterShader.backFaceCulling=false;waterShader.onError=()=>{shaderFailed=true;shaderSea.setEnabled(false);sea.setEnabled(true);};waterShader.setFloat('moonLightFactor',1);waterShader.setFloat('dayMix',0);waterShader.setColor3('haze',s.fogColor);/* a samplerCube must always be bound, or WebGL refuses the draw (night sea vanished) */waterShader.setTexture('skyCube',new B.CubeTexture(textureRoot+'hof170/probe',s));{const wn=normalPairs.find(a=>a[0]===water)?.[1]||water.bumpTexture;if(wn)waterShader.setTexture('waveNormal',wn);else waterShader.setTexture('waveNormal',water.albedoTexture||water.diffuseTexture);}waterShader.setFloat('cloudReady',0);waterShader.setFloat('cloudTime',0);if(waterCloud)waterShader.setTexture('cloudMap',waterCloud);else waterShader.setTexture('cloudMap',water.albedoTexture||water.diffuseTexture);waterShader.setFloat('time',0);waterShader.setFloat('storm',1);waterShader.setFloat('stormFlash',0);waterShader.setVector3('eye',new V(0,2,0));waterShader.setVector3('lightDir',new V(...[.48,.61,-.63].map(x=>x/Math.hypot(.48,.61,.63))));waterShader.setColor3('fogColor',s.fogColor);waterShader.setFloat('fogDensity',s.fogDensity||.004);shaderSea.material=waterShader;sea.setEnabled(true);shaderSea.setEnabled(false);waterShader.forceCompilationAsync(shaderSea).then(()=>{if(!shaderFailed){shaderSea.setEnabled(true);sea.setEnabled(false);}}).catch(e=>{shaderFailed=true;shaderSea.setEnabled(false);sea.setEnabled(true);console.warn('Water shader compilation fallback',e);});
 }catch(e){shaderFailed=true;shaderSea?.setEnabled(false);sea.setEnabled(true);console.warn('Water shader fallback',e);}}
 const foamMat=new B.StandardMaterial('harbor foam',s);foamMat.diffuseColor=C.FromHexString('#e4edf5');foamMat.emissiveColor=C.FromHexString('#a9c2d8');foamMat.specularColor=C.Black();foamMat.alpha=.16;foamMat.disableLighting=true;foamMat.disableDepthWrite=true;for(const [x,z,w,h,rot] of [[0,-32.6,82,5,0],[0,32.6,82,5,0],[-38.6,0,70,5,Math.PI/2],[38.6,0,70,5,Math.PI/2]]){const band=B.MeshBuilder.CreateGround('wave band',{width:w,height:h},s);band.position.set(x,-.63,z);band.rotation.y=rot;band.material=water;band.isPickable=false;waveBands.push(band);const foam=B.MeshBuilder.CreateGround('foam band',{width:w*.99,height:1.95},s);foam.position.set(x,-.55,z+(Math.abs(rot)>0?0:0));foam.rotation.y=rot;foam.material=foamMat;foam.isPickable=false;foamBands.push(foam);}
 // Authored full-panel cargo textures: retain collision boxes, use one door image per closed end.
 const cargoKinds=['red','blue','green','dark'];let authoredDoors=0,authoredFloors=0;
 function registerSurface(a,m,x,z){a.material=m;a.isPickable=false;a.receiveShadows=true;const key=m.name+':'+cell(x,z);if(!staticGroups.has(key))staticGroups.set(key,{m,list:[]});staticGroups.get(key).list.push(a);}
 for(const o of objects){if(o.kind==='prop'){harbor3Collider(o);continue;}const isCargo=cargoKinds.includes(o.kind);const m=o.kind==='dark'?cargoDark:mats[o.kind];make('cover',o.x,o.y+o.h/2,o.z,o.w,o.h,o.d,m,true);
  if(isCargo&&o.h>2.8&&Math.min(o.w,o.d)>2){const along=o.w>o.d,long=Math.max(o.w,o.d),short=Math.min(o.w,o.d);for(const sign of [-1,1]){const x=o.x+(along?sign*(long/2+.009):0),z=o.z+(along?0:sign*(long/2+.009));const a=B.MeshBuilder.CreatePlane('authored cargo door',{width:short,height:o.h,sideOrientation:B.Mesh.DOUBLESIDE},s);a.position.set(x,o.y+o.h/2,z);a.rotation.y=along?-sign*Math.PI/2:(sign>0?Math.PI:0);registerSurface(a,doorMats[o.kind],x,z);authoredDoors++;}}
  // Open containers are represented by thin side walls and a roof collider; never cap their openings.
  if(isCargo&&o.h<.3&&o.y>2.7&&o.y<3&&Math.min(o.w,o.d)>2){const w=o.w-.38,d=o.d-.38,a=B.MeshBuilder.CreateGround('authored cargo wood floor',{width:w,height:d},s);a.position.set(o.x,o.y+o.h-3.1+.024,o.z);if(B.VertexBuffer&&a.getVerticesData){const uv=a.getVerticesData(B.VertexBuffer.UVKind);if(uv){for(let i=0;i<uv.length;i+=2){uv[i]*=w/1.8;uv[i+1]*=d/1.8;}a.setVerticesData(B.VertexBuffer.UVKind,uv);}}registerSurface(a,mats.wood,o.x,o.z);authoredFloors++;}
 }
 for(const r of ramps){let a=make('ramp',r.x,1.42,r.z,2.8,.25,8.58,steel);a.rotation.x=-r.sign*Math.atan2(3.1,8);for(const k of [-1,1]){let rail=make('rail',r.x+k*1.35,2.3,r.z,.08,.08,8.58,crane);rail.rotation.x=a.rotation.x;for(const dz of [-3,0,3])make('rail post',r.x+k*1.35,3.1*(.5+r.sign*dz/8)+.46,r.z+dz,.075,.92,.075,steel);}}
 // Perimeter is unchanged for physics and ray picking; upper bands and posts are decorative.
 for(const x of [-fenceX235,fenceX235]){make('quay fence',x,1.6,0,fenceWidth235,3.2,61,fence,true);for(let z=-28;z<=28;z+=4)make('bollard',x,1.75,z,.34,3.5,.34,black);}
 for(const z of [-fenceZ235,fenceZ235]){make('quay fence',0,1.6,z,73,3.2,fenceWidth235,fence,true);for(let x=-32;x<=32;x+=4)make('bollard',x,1.75,z,.34,3.5,.34,black);}
 for(const x of [-34,34])for(const z of [-27,27])make('tower',x,5,z,.4,10,.4,steel);
 // Harbor silhouettes beyond the playable bounds, with no gameplay colliders.
 for(const z of [-44,44])for(const x of [-19,19]){for(const k of [-1,1])make('crane',x+k*5,8,z,.65,16,.65,steel);make('crane beam',x,16,z,15,.7,.7,crane);make('crane boom',x,15,z+(z<0?7:-7),.8,.8,15,steel);}
 for(const a of modules['graphics.js'].dockFixtures180){
  const dir=modules['graphics.js'].dockLightDirection180(a),yaw=Math.atan2(dir[0],dir[2]),pitch=-Math.asin(dir[1]),rightX=Math.cos(yaw),rightZ=-Math.sin(yaw);
  const housing=make('crane mounted wide floodlight housing',a.x,a.y,a.z,3.85,.58,1.28,steel);housing.rotation.set(pitch,yaw,0);
  const rear=make('crane floodlight rear heat sink',a.x-dir[0]*.18,a.y-dir[1]*.18,a.z-dir[2]*.18,3.48,.12,1.02,black);rear.rotation.set(pitch,yaw,0);
  for(const dx of [-1.42,-1.02,-.62,-.22,.22,.62,1.02,1.42]){const lx=a.x+rightX*dx+dir[0]*.36,ly=a.y+dir[1]*.36,lz=a.z+rightZ*dx+dir[2]*.36,lens=make('crane floodlight LED emitter',lx,ly,lz,.31,.27,.055,craneLampMat);lens.rotation.set(pitch,yaw,0);}
 }
 // Painted lanes and safety lines are visible but not pickable. Under the winter snow none of them show.
 if(!WINTER)for(let z=-26;z<27;z+=4)for(const x of [-34,34])make('mark',x,.015,z,1.4,.018,.12,paint);
 if(!WINTER)for(const z of [-27,27])for(let x=-32;x<=32;x+=4)make('mark',x,.018,z,2,.018,.11,paint);
 if(!WINTER)for(const [x,z] of [[-21,0],[0,0],[21,0]])for(const k of [-1,1]){make('zone paint',x+k*3.5,.018,z,.13,.018,2.4,paint);make('zone paint',x,.018,z+k*3.5,2.4,.018,.13,paint);}
 // Graphics-only details: split from the collision mesh and hidden on the lower tiers.
 const structural=mat('structural','#15191b');/* posts and rails: the corrugated panel texture turned them into tartan */
 const safety=new B.StandardMaterial('yard safety paint',s);safety.diffuseColor=C.FromHexString('#bd984a');safety.specularColor=C.FromHexString('#36322a');
 function detail(n,x,y,z,w,h,d,m,epic=false){const a=B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},s);a.position.set(x,y,z);a.material=m;a.isPickable=false;a.receiveShadows=true;const key=m.name+':'+epic+':'+cell(x,z);if(!detailGroups.has(key))detailGroups.set(key,{m,epic,list:[]});detailGroups.get(key).list.push(a);return a;}
 const signMats=[];for(let i=0;i<4;i++){const m=new B.StandardMaterial('freight markings '+i,s);m.diffuseTexture=new B.Texture(textureRoot+'alpha11/sign_'+i+'.png',s);m.diffuseTexture.hasAlpha=true;m.useAlphaFromDiffuseTexture=true;m.backFaceCulling=false;m.specularColor=C.Black();signMats.push(m);}
 let labelIndex=0;for(const o of objects){if(o.h<2.8||Math.min(o.w,o.d)<2||!['red','blue','green','dark'].includes(o.kind))continue;const along=o.w>o.d;for(const side of [-1,1]){/* full-panel texture includes the top and bottom rails */for(const end of [-1,1])detail('corner post',o.x+(along?end*(o.w/2-.07):side*(o.w/2+.035)),o.y+1.55,o.z+(along?side*(o.d/2+.035):end*(o.d/2-.07)),.14,3.06,.12,structural);const a=B.MeshBuilder.CreatePlane('cargo identification',{width:1.45,height:.36,sideOrientation:B.Mesh.DOUBLESIDE},s);a.position.set(o.x+(along?-.9:side*(o.w/2+.06)),o.y+2.58,o.z+(along?side*(o.d/2+.06):-.9));a.rotation.y=along?(side<0?Math.PI:0):(side>0?Math.PI/2:-Math.PI/2);a.material=signMats[labelIndex++%4];a.isPickable=false;a.receiveShadows=true;details.push({a,epic:false});}}
 for(const z of [-30,30])for(let x=-31;x<=31;x+=6){detail('fence steel reinforcement',x,1.56,z,.15,3.1,.13,structural);detail('fence lower rail',x,.30,z,5.7,.13,.13,structural,true);}
 // Instancing only for identical, non-pickable identification planes; spatial grouping preserves culling.
 const signDetails231=details.filter(v=>v.a.name==='cargo identification');signsBefore231=signsAfter231=signDetails231.length;
 if(optimize231&&s.getEngine?.().getCaps?.().instancedArrays){
  const groups=new Map();for(const e of signDetails231){const a=e.a,key=a.material.uniqueId+':'+cell(a.position.x,a.position.z);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  for(const group of groups.values()){if(group.length<2)continue;let source=null;
   try{source=B.MeshBuilder.CreatePlane('cargo identification instances',{width:1.45,height:.36,sideOrientation:B.Mesh.DOUBLESIDE},s);if(!source.thinInstanceSetBuffer||!source.thinInstanceRefreshBoundingInfo){source.dispose();continue;}
    source.material=group[0].a.material;source.isPickable=false;source.receiveShadows=true;source.computeWorldMatrix(true);
    source.thinInstanceSetBuffer('matrix',packSignMatrices231(group.map(e=>e.a)),16,true);source.thinInstanceRefreshBoundingInfo(true);
    if(source.thinInstanceCount!==group.length)throw Error('instance count mismatch');
   }catch(e){source?.dispose?.();console.warn('Cargo sign instancing fallback',e);continue;}
   for(const e of group){details.splice(details.indexOf(e),1);e.a.dispose(false,false);}details.push({a:source,epic:false});signsAfter231-=group.length-1;
  }
 }
 // Old perimeter-pole floodlight housings removed; the large arrays now live on the cranes.
 for(const [x,z] of [[-29,-26],[29,26],[-29,26],[29,-26]]){detail('safety bollard outside play edge',x,.46,z,.18,.92,.18,safety,true);detail('bollard band',x,.72,z,.20,.16,.20,black,true);}
 for(const {m,epic,list} of detailGroups.values()){const a=list.length>1?B.Mesh.MergeMeshes(list,true,true,undefined,false,false):list[0];if(a){a.material=m;a.isPickable=false;a.receiveShadows=true;details.push({a,epic});remember(a,list,epic?26:38);}}for(const {a} of details)a.setEnabled(false);
 // Ultra-only quay foundations and dock fenders. Never alter physics.
 const newGeometry=[],geoGroups=new Map();
 function geo(name,x,y,z,w,h,d,m,rot=0){const a=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},s);a.position.set(x,y,z);a.rotation.z=rot;a.material=m;a.isPickable=false;const key=m.name+':'+cell(x,z);if(!geoGroups.has(key))geoGroups.set(key,{m,list:[]});geoGroups.get(key).list.push(a);return a;}
 for(const x of [-38,38]){geo('quay foundation',x,-.48,0,.65,.9,64,mats.concrete);for(let z=-30;z<31;z+=5)geo('dock rubber fender',x*1.016,-.35,z,.45,.85,.7,black);}
 for(const z of [-32,32])geo('quay foundation',0,-.48,z,76,.9,.65,mats.concrete);
 for(const {m,list} of geoGroups.values()){const a=list.length>1?B.Mesh.MergeMeshes(list,true,true,undefined,false,false):list[0];if(a){a.material=m;a.isPickable=false;a.receiveShadows=true;a.setEnabled(false);newGeometry.push(a);remember(a,list,32);}}

 // 1.7.1 Shipment Remastered: geometry-only dressing, no collision or navigation changes.
 const remasterGroups=new Map(),remasterMeshes=[];let remasterParts=0;
 const worn=mat('remaster galvanized steel','#75818a'),seal=black,ochre=crane;if(pbr){worn.metallic=.65;worn.roughness=.58;}else{worn.specularColor=new C(.22,.23,.24);worn.specularPower=38;}
 const glass=mat('remaster dark glass','#182a36');
 const windowGlow=new B.StandardMaterial('remaster cabin glow',s);windowGlow.disableLighting=true;windowGlow.emissiveColor=C.FromHexString('#9eb5bc');
 const road=mat('remaster road marking','#aba99b'),drain=mat('remaster drainage steel','#30383b');
 const panelMats={};
 function dress(n,x,y,z,w,h,d,m,tier=1,rx=0,ry=0,rz=0){if(profile.models<tier)return;const a=B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},s);a.position.set(x,y,z);a.rotation.set(rx,ry,rz);a.material=m;a.isPickable=false;a.receiveShadows=true;registerDress(a,m,tier,x,z);return a;}
 function registerDress(a,m,tier,x,z){const area=Math.floor((x+36)/36)+','+Math.floor((z+32)/32);const key=m.name+':'+tier+':'+area;if(!remasterGroups.has(key))remasterGroups.set(key,{m,tier,list:[]});remasterGroups.get(key).list.push(a);remasterParts++;}
 function beam(n,a,b,w,m,tier=1){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz);if(h<.001)return;const pitch=Math.atan2(Math.hypot(dx,dz),dy),yaw=Math.atan2(dx,dz);const mesh=dress(n,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,w,m,tier,pitch,yaw,0);if(mesh&&B.Quaternion?.RotationYawPitchRoll)mesh.rotationQuaternion=B.Quaternion.RotationYawPitchRoll(yaw,pitch,0);}
 function panel(n,file,x,y,z,w,h,rot,tier=1){if(profile.models<tier)return;let m=panelMats[file];if(!m){m=new B.StandardMaterial('remaster decal '+file,s);m.diffuseTexture=new B.Texture(textureRoot+'hof171/'+file+'.png',s);m.diffuseTexture.hasAlpha=true;m.useAlphaFromDiffuseTexture=true;m.backFaceCulling=false;m.specularColor=C.Black();panelMats[file]=m;}const a=B.MeshBuilder.CreatePlane(n,{width:w,height:h,sideOrientation:B.Mesh.DOUBLESIDE},s);a.position.set(x,y,z);a.rotation.y=rot;a.material=m;a.isPickable=false;a.receiveShadows=true;registerDress(a,m,tier,x,z);}
 // 1.8.4: red aviation warning beacons belong on crane boom tips, never on container roofs.
 const beaconBaseMat=new B.StandardMaterial('crane warning beacon dark housing',s);beaconBaseMat.diffuseColor=C.FromHexString('#20272d');beaconBaseMat.specularColor=new C(.24,.24,.24);beaconBaseMat.specularPower=48;
 const beaconLensMats=[0,1].map(i=>{const m=new B.StandardMaterial('crane red beacon LED '+i,s);m.disableLighting=true;m.diffuseColor=C.FromHexString('#3c080b');m.emissiveColor=new C(.008,.001,.002);m.specularColor=C.Black();return m;});
 const beaconBaseParts=[],beaconLensParts=[[],[]];let craneBeaconCount=0;
 for(let i=0;i<modules['graphics.js'].craneBeaconPositions180.length;i++){
  const [bx,by,bz]=modules['graphics.js'].craneBeaconPositions180[i],group=i%2;
  const base=B.MeshBuilder.CreateCylinder('crane warning beacon base',{height:.11,diameter:.30,tessellation:10},s);base.position.set(bx,by-.015,bz);base.material=beaconBaseMat;base.isPickable=false;beaconBaseParts.push(base);
  const stem=B.MeshBuilder.CreateCylinder('crane warning beacon stem',{height:.13,diameter:.075,tessellation:10},s);stem.position.set(bx,by+.09,bz);stem.material=beaconBaseMat;stem.isPickable=false;beaconBaseParts.push(stem);
  const lens=B.MeshBuilder.CreateSphere('crane red aviation beacon lens',{diameter:.25,segments:10},s);lens.position.set(bx,by+.22,bz);lens.material=beaconLensMats[group];lens.isPickable=false;lens.receiveShadows=false;beaconLensParts[group].push(lens);craneBeaconCount++;
 }
 const beaconBaseMesh=beaconBaseParts.length>1?B.Mesh.MergeMeshes(beaconBaseParts,true,true,undefined,false,false):beaconBaseParts[0]||null;
 if(beaconBaseMesh){beaconBaseMesh.name='merged crane warning beacon housings';beaconBaseMesh.material=beaconBaseMat;beaconBaseMesh.isPickable=false;beaconBaseMesh.receiveShadows=true;}
 const beaconLensMeshes=beaconLensParts.map((parts,i)=>{const mesh=parts.length>1?B.Mesh.MergeMeshes(parts,true,true,undefined,false,false):parts[0]||null;if(mesh){mesh.name='merged alternating crane red beacon LEDs '+i;mesh.material=beaconLensMats[i];mesh.isPickable=false;mesh.receiveShadows=false;}return mesh;});
 // Crane trusses visible even on medium. Keep the original silhouettes as the major structure.
 for(const z of [-44,44])for(const x of [-19,19]){const dir=z<0?1:-1;
 for(const k of [-1,1]){const xx=x+k*5;dress('crane foot',xx,.25,z,1.5,.5,1.8,ochre);for(const zz of [z-1.1,z+1.1])beam('portal leg brace',[xx,.6,zz],[xx,13.5,z],.22,worn,2);}
 for(let j=0;j<4;j++){const x0=x-5+j*2.5,x1=x0+2.5;beam('portal truss diagonal',[x0,13.9,z],[x1,16,z],.22,crane);beam('portal truss lower chord',[x0,13.9,z],[x1,13.9,z],.27,crane);}
 for(let j=0;j<4;j++){const z0=z+dir*j*3.5,z1=z+dir*(j+1)*3.5;beam('boom lattice',[x,15,z0],[x,17,z1],.19,worn);beam('boom upper chord',[x,17,z0],[x,17,z1],.23,crane);}
 dress('operator cabin',x+2,13.1,z+dir*1.1,1.8,1.65,1.65,structural);dress('cabin window',x+2,13.25,z+dir*1.96,1.48,.85,.04,glass);dress('crane machinery house',x-3,16.8,z,2.5,1.2,1.85,structural,2);
 for(const xx of [x-.35,x+.35])beam('hoist wire',[xx,14.4,z+dir*7],[xx,8.6,z+dir*7],.035,seal,2);dress('spreader beam',x,8.55,z+dir*7,2.4,.23,.66,ochre,2);
 }
 // Remaining utility fixtures are decorative; active floodlight sources are mounted on the crane booms.
 for(const x of [-34,34])for(const z of [-27,27]){dress('tower pedestal',x,.19,z,.72,.38,.72,mats.concrete);dress('tower access panel',x,.91,z+(z<0?.22:-.22),.26,.48,.035,worn,2);for(const k of [-1,1]){const xx=x+k*.45,dir=z<0?1:-1;dress('lamp visor',xx,10.24,z+dir*.40,.77,.075,.34,seal);dress('lamp side trim',xx+k*.35,10.02,z+dir*.28,.06,.44,.36,worn);}}
 // 3.74: the ships round the quay: two real hulls, each moored at one side and passing far off at the other, and a tug.
 // [model, x, z, bow heading]; the lamps are [across, up, along the hull, size, colour].
 const ships374=[],SHIPS374=[['cargo',-53.5,-4,0],['cargo',6,72,-Math.PI/2],['bulk',53.5,5,Math.PI],['bulk',-8,-71,-Math.PI/2],...(profile.pbr?[['tug',21,46,2.1]]:[])],W374=[1,.72,.42],
  LAMPS374={cargo:[[0,16.2,-21.2,.5,W374],[-3.4,13,-20.8,.45,W374],[3.4,13,-20.8,.45,W374],[-6.2,7.2,-31,.4,W374],[6.2,7.2,-31,.4,W374],[-.6,21.6,-24.4,.4,[1,.18,.12]],[.7,13.5,27.7,.4,[.85,.92,1]]],bulk:[[-3,9.4,-23.2,.45,W374],[3,9.4,-23.2,.45,W374],[-6.6,5,-30,.4,W374],[6.6,5,-30,.4,W374],[-.1,16.3,-27.1,.4,[1,.18,.12]],[0,4.9,33,.4,[.85,.92,1]]],tug:[[-1.2,8.4,1.2,.24,W374],[1.2,8.4,1.2,.24,W374],[0,5.4,-3,.24,W374]]};
 async function loadShips374(){
  if(!B.SceneLoader?.LoadAssetContainerAsync)return;const size=!pbr?512:mobile||profile.models<3?1024:2048;
  const spheres=[];for(const [id,x,z,ry] of SHIPS374)for(const [u,v,w,d,c] of LAMPS374[id]){const a=B.MeshBuilder.CreateSphere('ship lamp',{diameter:d,segments:4},s);a.position.set(x+u*Math.cos(ry)+w*Math.sin(ry),v-.9,z-u*Math.sin(ry)+w*Math.cos(ry));const n=a.getTotalVertices(),k=new Float32Array(n*4);for(let i=0;i<n;i++)k.set([...c,1],i*4);a.setVerticesData('color',k);spheres.push(a);}
  const lit=new B.StandardMaterial('ship lamps',s);lit.disableLighting=true;lit.emissiveColor=C.White();lit.diffuseColor=lit.specularColor=C.Black();const lamps=B.Mesh.MergeMeshes(spheres,true,true);lamps.name='ship lamps';lamps.material=lit;lamps.isPickable=false;lamps.freezeWorldMatrix();
  await Promise.all([...new Set(SHIPS374.map(p=>p[0]))].map(async id=>{try{
   const c=await loadProp324(B,'assets/models/ships/',id+(mobile||!pbr?id==='tug'?'':'_low':''),s,pbr),mesh=c.meshes.find(m=>m.getTotalVertices?.()>0);c.addAllToScene();mesh.setParent(null);mesh.bakeCurrentTransformIntoVertices();for(const r of c.meshes)if(r!==mesh)r.dispose(true);for(const m of c.materials)m.dispose();
   const t=new B.Texture('assets/textures/ships/'+id+'_'+size+'.webp',s,false,false);t.anisotropicFilteringLevel=profile.filter||4;const m=mesh.material=pbr?new B.PBRMaterial('ship '+id,s):new B.StandardMaterial('ship '+id,s);
   if(pbr){m.albedoTexture=t;m.metallic=.1;m.roughness=.58;m.environmentIntensity=.8;}else{m.diffuseTexture=t;m.diffuseColor=new C(.58,.62,.68);m.specularColor=new C(.05,.05,.05);}m.emissiveTexture=t;m.emissiveColor=pbr?new C(.075,.07,.062):new C(.07,.068,.062);/* their own deck lights */m.maxSimultaneousLights=pbr?3:2;if(WINTER)modules['winter373.js'].frost(B,m);
   mesh.name='ship '+id;mesh.isPickable=false;mesh.receiveShadows=false;const q=B.Quaternion,places=SHIPS374.filter(p=>p[0]===id).map(([,x,z,ry])=>B.Matrix.Compose(V.One(),q.RotationYawPitchRoll(ry,0,0),new V(x,-.9,z))),buf=new Float32Array(places.length*16);places.forEach((p,i)=>p.copyToArray(buf,i*16));mesh.thinInstanceSetBuffer('matrix',buf,16,true);mesh.thinInstanceRefreshBoundingInfo(false);worldMaterials.push(m);ships374.push({mesh,phase:ships374.length*1.4});
  }catch(e){console.warn('Harbor ship unavailable: '+id,e);}}));
 }
 // Ground dressing remains flat and non-pickable. Avoid existing spawn/cover volumes.
 if(!WINTER)for(const z of [-28.4,28.4])for(let x=-30;x<=30;x+=5){if(blocked(x,z,0,.8))continue;dress('drainage channel',x,.016,z,1.5,.018,.24,drain);for(let j=-.61;j<.65;j+=.19)dress('drain grate',x+j,.029,z,.046,.012,.22,worn,2);}
 if(!WINTER)for(const z of [-25.7,25.7])for(let x=-31;x<=31;x+=3.2){if(blocked(x,z,0,.7))continue;dress('weathered dock lane',x,.020,z,1.12,.014,.075,road);}
 for(const x of [-35.9,35.9])for(const z of [-14,14])panel('quay safety sign','quay',x,2.35,z,1.25,.62,x<0?-Math.PI/2:Math.PI/2);
 for(const {m,tier,list} of remasterGroups.values()){for(const a of list)a.computeWorldMatrix?.(true);const coords=list.map(a=>({position:{x:a.position.x,z:a.position.z}}));const a=list.length>1?B.Mesh.MergeMeshes(list,true,true,undefined,false,false):list[0];if(a){a.name='remaster batch '+m.name;a.material=m;a.isPickable=false;a.receiveShadows=true;remasterMeshes.push({a,tier});remember(a,coords,tier===1?70:40);}}

 loadHarbor3Props();loadShips374();
 // Merge decorative meshes by material; retain original collision meshes for raycasting.
 for(const {m,list:group} of staticGroups.values()){const mast=group.some(a=>a.name==='tower');const batch=group.length>1?B.Mesh.MergeMeshes(group,true,true,undefined,false,false):group[0];if(batch){if(group.some(a=>/^(ramp|rail|rail post|bollard|tower|floodlight|crane|crane beam|crane boom|freighter hull|freighter deck|bridge|deck cargo)$/.test(a.name)))decorShadowCasters.push(batch);batch.name='decor '+m.name;batch.material=m;batch.isPickable=false;batch.receiveShadows=true;if(!m.name.startsWith('door')&&m.name!=='wood')remember(batch,group,mast?90:profile.models===0?45:profile.models===1?54:72);}}
 function decalMat(name,file,color,alpha){const m=new B.StandardMaterial(name,s);m.diffuseTexture=new B.Texture(textureRoot+'hof170/'+file+'.png',s);m.diffuseTexture.hasAlpha=true;m.useAlphaFromDiffuseTexture=true;m.diffuseColor=C.FromHexString(color);m.emissiveColor=C.FromHexString(color);m.specularColor=C.Black();m.disableLighting=true;m.alpha=alpha;m.disableDepthWrite=true;return m;}
 const bakedShadowMat=new B.StandardMaterial('baked dock shadows',s);bakedShadowMat.disableLighting=true;bakedShadowMat.specularColor=C.Black();bakedShadowMat.emissiveColor=C.White();bakedShadowMat.diffuseColor=C.White();bakedShadowMat.useAlphaFromDiffuseTexture=true;bakedShadowMat.disableDepthWrite=true;bakedShadowMat.alpha=.85;let dynamicMoonShadows=true,worldSafe=false;const baked=B.MeshBuilder.CreateGround('baked shadow atlas',{width:76,height:64},s);baked.position.y=.009;baked.material=bakedShadowMat;baked.isPickable=false;baked.setEnabled(false);
 // The painted shadow atlas (10 MB) loads only where it is drawn: no shadow map, and no baked light to hide it.
 const showBaked=()=>{const on=baked.isVisible!==false&&!worldSafe&&!dynamicMoonShadows&&!daylight300;if(on&&!bakedShadowMat.diffuseTexture){const t=bakedShadowMat.diffuseTexture=new B.Texture(textureRoot+'hof176/moon_visibility.webp',s);t.hasAlpha=true;t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;}baked.setEnabled(on);};
 const contact=decalMat('contact shade','contact','#10151a',.38),pool=decalMat('dock pool','pool','#e1bd83',.13);const pools=[];let shades=[];
 function decal(name,x,z,w,d,m,y){const a=B.MeshBuilder.CreateGround(name,{width:w,height:d},s);a.position.set(x,y,z);a.material=m;a.isPickable=false;return a;}
 for(const o of objects)if(o.y===0&&Math.min(o.w,o.d)>.5)shades.push(decal('ambient contact',o.x,o.z,o.w+2.2,o.d+2.2,contact,.012));
 for(const [x,z] of [[-34,-27],[34,-27],[-34,27],[34,27]])pools.push(decal('light pool',x*.82,z*.82,22,19,pool,.014));
 function mergeDecals(arr,material){if(arr.length<2)return arr;const m=B.Mesh.MergeMeshes(arr,true,true,undefined,false,false);if(!m)return arr;m.material=material;m.isPickable=false;return [m];}
 shades=mergeDecals(shades,contact);const poolBatch=mergeDecals(pools,pool);
 const tire=decalMat('skid marks','contact','#ffffff',.72);tire.diffuseTexture.dispose();tire.diffuseTexture=new B.Texture(textureRoot+'alpha11/tire_mark.png',s);tire.diffuseTexture.hasAlpha=true;tire.useAlphaFromDiffuseTexture=true;tire.emissiveColor=C.FromHexString('#292b2b');let skid=[];for(const [x,z,w,d] of [[-23,-12,8,3],[-17,13,9,3],[9,19,8,3],[24,-10,8,3],[0,-8,7,2],[0,10,6,2]])skid.push(decal('tire wear',x,z,w,d,tire,.019));skid=mergeDecals(skid,tire);for(const a of skid)a.setEnabled(false);
 let lensWater=false;
 const puddleMask=new B.Texture(textureRoot+'hof178/puddle_mask.webp',s,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
 puddleMask.hasAlpha=true;puddleMask.wrapU=puddleMask.wrapV=B.Texture.CLAMP_ADDRESSMODE;puddleMask.anisotropicFilteringLevel=profile.filter;
 const puddleNormal=new B.Texture(textureRoot+'hof178/puddle_normal.webp',s,false,false,B.Texture.TRILINEAR_SAMPLINGMODE);
 puddleNormal.gammaSpace=false;puddleNormal.level=mobile?.035:.05;puddleNormal.uScale=puddleNormal.vScale=2.4;puddleNormal.wrapU=puddleNormal.wrapV=B.Texture.WRAP_ADDRESSMODE;puddleNormal.anisotropicFilteringLevel=profile.filter;
 const puddleMat=pbr?new B.PBRMaterial('wet puddles',s):new B.StandardMaterial('wet puddles',s);
 if('albedoTexture' in puddleMat){
  puddleMat.albedoTexture=puddleMask;puddleMat.useAlphaFromAlbedoTexture=true;puddleMat.albedoColor=C.FromHexString('#111a24');
  puddleMat.roughness=.24;puddleMat.metallic=0;puddleMat.environmentIntensity=.28;puddleMat.directIntensity=.72;puddleMat.specularIntensity=.12;
  puddleMat.useRadianceOverAlpha=true;puddleMat.useSpecularOverAlpha=true;
 }else{
  puddleMat.diffuseTexture=puddleMask;puddleMat.useAlphaFromDiffuseTexture=true;puddleMat.diffuseColor=C.FromHexString('#111a24');
  puddleMat.specularColor=new C(.012,.018,.026);puddleMat.specularPower=58;puddleMat.useSpecularOverAlpha=true;puddleMat.useReflectionOverAlpha=true;
 }
 puddleMat.bumpTexture=puddleNormal;puddleMat.alpha=0;puddleMat.disableDepthWrite=true;puddleMat.backFaceCulling=false;puddleMat.maxSimultaneousLights=7;puddleMat.emissiveColor=C.Black();
 const puddles=[];for(let x=-32;x<=32;x+=4.8)for(let z=-26;z<=26;z+=4.8){const px=x+Math.sin(x*8+z)*1.2,pz=z+Math.cos(z*9+x)*1.15;if(!blocked(px,pz,0,1.8)){const a=decal('rain puddle',px,pz,3.2+Math.abs(Math.sin(x+z))*1.9,1.8+Math.abs(Math.cos(z-x))*1.8,puddleMat,.023);a.rotation.y=Math.sin(x*1.7+z*.9)*.82;puddles.push(a);}}
 const puddleBatch=mergeDecals(puddles,puddleMat);for(const a of puddleBatch){a.receiveShadows=true;a.setEnabled(false);}
 // 2.2.0: batch opaque collision geometry by material, cell and original light assignment.
 // Merge real triangles (including UVs/normals) rather than approximating collision with boxes.
 const originalLightTargets=s.meshes.filter(m=>worldMaterials.includes(m.material)&&m!==sea&&m!==ground&&m.getTotalVertices?.()>0).map(m=>{m.computeWorldMatrix(true);const c=m.getBoundingInfo().boundingSphere.centerWorld;return {mesh:m,x:c.x,y:c.y,z:c.z};});
 const renderBatches=new Map(),batchMap=new Map();let solidDrawsBefore=shadowCasters.length,solidDrawsAfter=solidDrawsBefore;
 const gmod=modules['graphics.js'];
 const lampSets=gmod.dockFixtures180.map((a,i)=>new Set(gmod.dockLightReceivers180(a,i,gmod.dockFixtures180,originalLightTargets,mobile)));
 if(mobile&&B.Mesh?.MergeMeshes){
  const groups=new Map();
  for(const m of shadowCasters){if(m.parent||m.skeleton||m.material?.subMaterials||m.material?.needAlphaBlendingForMesh?.(m)||m.geometry?.meshes?.length>1)continue;
   const mask=lampSets.reduce((bits,set,i)=>bits|(set.has(m)?1<<i:0),0),key=m.material.uniqueId+':'+cell(m.position.x,m.position.z)+':'+mask;
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);
  }
  for(const group of groups.values()){if(group.length<2)continue;let batch=null;try{
   for(const m of group)m.computeWorldMatrix(true);
   batch=B.Mesh.MergeMeshes(group,false,true,undefined,false,false);
   if(!batch||group.includes(batch))continue;
   batch.name='solid world batch '+group[0].material.name;batch.material=group[0].material;batch.isPickable=true;batch.receiveShadows=true;
   for(const m of group)batchMap.set(m,batch);
   renderBatches.set(batch,group.length);solidDrawsAfter-=group.length-1;
   for(const m of group)m.dispose(false,false);
  }catch(e){batch?.dispose?.(false,false);console.warn('Solid batching fallback',e);}}
  const next=[...new Set(shadowCasters.map(m=>batchMap.get(m)||m))];shadowCasters.splice(0,shadowCasters.length,...next);
 }
 const lampReceivers=lampSets.map(set=>[...new Set([...set].map(m=>batchMap.get(m)||m))]);
// Cache immutable world transforms; retain active mesh culling and all dynamic transforms.
 const dynamicWorld=new Set([sea,shaderSea,...waveBands,...foamBands]);let frozenWorldMeshes=0;
 for(const m of s.meshes){if(!m||m.parent||dynamicWorld.has(m)||m.infiniteDistance||m.billboardMode||m.skeleton||!m.getTotalVertices?.()||!m.freezeWorldMatrix)continue;m.computeWorldMatrix?.(true);m.freezeWorldMatrix();frozenWorldMeshes++;}
 const occlusionStatic231=new Map();
 if(optimize231)for(const m of s.meshes){
  if(!m?.isWorldMatrixFrozen||m===ground||m===sea||m===shaderSea||m===baked||m.parent||m.skeleton||m.infiniteDistance||m.actionManager||!m.material||m.material.needAlphaBlendingForMesh?.(m)||m.material.hasRenderTargetTextures)continue;
  const box=m.getBoundingInfo?.()?.boundingBox;if(!box)continue;
  const lo=box.minimumWorld.asArray(),hi=box.maximumWorld.asArray();
  if(lo.every(Number.isFinite)&&hi.every(Number.isFinite))occlusionStatic231.set(m,{lo,hi});
 }
 const visibility231={tested:0,occluded:0,disabled:0,candidates:0,ms:0,oceanTrianglesSkipped:oceanTrianglesSkipped231,signsBefore:signsBefore231,signsAfter:signsAfter231};
 let cullClock=0,visibleChunks=decorChunks.length,lastBandState=null,appliedProbe=null,probeReady=false,beaconClock=0,daylight300=null,farSea300=null;
 const lightTargets=s.meshes.filter(m=>worldMaterials.includes(m.material)&&m!==sea&&m!==ground&&m.getTotalVertices?.()>0).map(m=>{m.computeWorldMatrix(true);const c=m.getBoundingInfo().boundingSphere.centerWorld;return {mesh:m,x:c.x,y:c.y,z:c.z};});
 let wetApplied230=NaN,wetProbe230=undefined,wetTier230='',metalWetKey230='';
 const wetMetal230=worldMaterials.filter(m=>m!==gmat&&m!==water&&m.metallicTexture&&/^(red|blue|green|dark|cargoDark|door.*|steel|crane|fence)$/.test(m.name));
 let dayGround300Mat=null,dayGround300Size=0;
 function dayGround300(q){const hiA=!mobile&&pbr?({ultra:2048,epic:4096}[q]||0):0,size=hiA||(!mobile&&['high','ultra','epic'].includes(q)?1024:512);if(dayGround300Mat&&dayGround300Size===size)return dayGround300Mat;if(dayGround300Mat){dayGround300Mat.reflectionTexture=null;/* shared probe, not this material's to dispose */dayGround300Mat.dispose(false,true);}dayGround300Size=size;if(WINTER)return dayGround300Mat=modules['winter373.js'].ground(B,s,{q,pbr,mobile,normals:profile.normals,filter:profile.filter});
  const root=textureRoot+'harbor3/',t=(f,linear)=>{const x=new B.Texture(root+f,s);x.anisotropicFilteringLevel=Math.max(4,profile.filter||4);if(linear)x.gammaSpace=false;x.uScale=76/4.2;x.vScale=64/4.2;return x;};
  const macro=new B.Texture(root+'ground_macro.jpg',s);macro.wrapU=macro.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  let m;if(pbr){m=new B.PBRMaterial('harbor3 day asphalt',s);m.albedoTexture=t(hiA?'../harbor4k/asphalt_'+hiA+'.webp':'asphalt_'+size+'.jpg');m.metallicTexture=t(hiA?'../harbor4k/asphalt_orm_2048.webp':'asphalt_orm_'+size+'.jpg',true);m.useRoughnessFromMetallicTextureGreen=true;m.useRoughnessFromMetallicTextureAlpha=false;m.useMetallnessFromMetallicTextureBlue=true;m.useAmbientOcclusionFromMetallicTextureRed=true;m.ambientTextureStrength=.8;m.roughness=1;m.metallic=1;m.environmentIntensity=1;m.specularIntensity=.55;m.albedoColor=new C(1.14,1.12,1.08);m.enableSpecularAntiAliasing=true;if(m.detailMap){const d=new B.Texture(root+'wet_v360.webp',s);d.gammaSpace=false;d.uScale=76/25.6;d.vScale=64/25.6;d.anisotropicFilteringLevel=Math.max(4,profile.filter||4);m.detailMap.texture=d;m.detailMap.bumpLevel=0;m.detailMap.diffuseBlendLevel=m.detailMap.roughnessBlendLevel=0;m.detailMap.isEnabled=false;}}
  else{m=new B.StandardMaterial('harbor3 day asphalt',s);m.diffuseTexture=t('asphalt_'+size+'.jpg');m.specularColor=new C(.05,.05,.05);m.specularPower=16;}
  if(profile.normals){const n=t(hiA?'../harbor4k/asphalt_n_'+hiA+'.webp?v=327':'asphalt_normal_'+size+'.jpg',true);n.level=.85;m.bumpTexture=n;if(hiA)modules['depth327.js'].relief(B,s,m,.02,4.2);}
  m.lightmapTexture=macro;m.useLightmapAsShadowmap=true;m.maxSimultaneousLights=mobile?8:10;dayGround300Mat=m;return m;}
  // v360 rain night: the quay asphalt itself takes the rain. A tiling detail map marks standing water (dark and almost
  // mirror-smooth) and damp patches; wetness blends it in, darkens and smooths the whole slab, and the storm probe supplies
  // what the wet slab reflects. Where the lens chain runs, its soft pass mirrors the scene in the standing water (cinema430).
  function wetGround360(wet){const m=dayGround300Mat;if(WINTER||!m||!('albedoTexture'in m)||ground.material!==m)return;
   const night=!daylight300&&!worldSafe,w=night?Math.max(0,Math.min(1,wet||0)):0,d=m.detailMap;
   if(d?.texture){if(d.isEnabled!==night)d.isEnabled=night;d.diffuseBlendLevel=w;d.roughnessBlendLevel=w;}
   const r=night&&profile.reflect?activeWeatherTexture:null;if(m.reflectionTexture!==r)m.reflectionTexture=r;
   // Only uniforms: the setters would search every mesh and work the shader out again, each frame while the rain soaks in.
   m._roughness=1-.4*w;m.albedoColor.set(1.14*(1-.34*w),1.12*(1-.32*w),1.08*(1-.29*w));m._specularIntensity=.55+.45*w;m._environmentIntensity=night?.3+.55*w:1;}
 // Daylight perimeter: galvanized chain-link instead of the solid night wall; the quay, sea and ships read through it.
 let chainNight300=null,chainTex300=null;
 function chainLink300(on){const m=fence,alb=('albedoTexture'in m)?'albedoTexture':'diffuseTexture';
  if(on){if(!chainNight300)chainNight300={tex:m[alb],bump:m.bumpTexture,metal:m.metallicTexture||null,mode:m.transparencyMode,cull:m.backFaceCulling};
   if(!chainTex300){chainTex300=new B.Texture(textureRoot+'harbor3/chainlink.webp',s);chainTex300.hasAlpha=true;chainTex300.uScale=134;chainTex300.vScale=6.4;chainTex300.anisotropicFilteringLevel=Math.max(4,profile.filter||4);}
   m[alb]=chainTex300;m.bumpTexture=null;if('metallicTexture'in m){m.metallicTexture=null;m.metallic=.85;m.roughness=.42;m.useAlphaFromAlbedoTexture=true;}else m.useAlphaFromDiffuseTexture=true;
   m.transparencyMode=3;m.alphaCutOff=.08;m.alpha=1;m.backFaceCulling=true;m.forceDepthWrite=true;}
  else if(chainNight300){m[alb]=chainNight300.tex;m.bumpTexture=chainNight300.bump;if('metallicTexture'in m){m.metallicTexture=chainNight300.metal;m.metallic=1;m.roughness=1;m.useAlphaFromAlbedoTexture=false;}else m.useAlphaFromDiffuseTexture=false;m.transparencyMode=chainNight300.mode;m.backFaceCulling=chainNight300.cull;chainNight300=null;}}
 function setProbe(probe){if(probe===appliedProbe)return;appliedProbe=probe;probeReady=!!probe;for(const m of worldMaterials){if(!('albedoTexture'in m)||m===water||m===gmat)continue;m.reflectionTexture=probe;m.environmentIntensity=probe?.metadata?.envIntensity??.30;}}
 function setWorldGrade(q,safe,g=modules['polish174.js'].grade(q,safe)){const enabled=!safe&&['high','ultra','epic'].includes(q)&&B.ImageProcessingConfiguration?.TONEMAPPING_ACES!==undefined;if(enabled){if(!worldGrade)worldGrade=new B.ImageProcessingConfiguration();worldGrade.toneMappingEnabled=true;worldGrade.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;worldGrade.exposure=g.worldExposure;worldGrade.contrast=g.worldContrast;worldGrade.colorCurves=s.imageProcessingConfiguration.colorCurves;worldGrade.colorCurvesEnabled=!!s.imageProcessingConfiguration.colorCurvesEnabled;}for(const m of worldMaterials){if('albedoTexture'in m)m.imageProcessingConfiguration=enabled?worldGrade:s.imageProcessingConfiguration;}}

 return {ground,waterMap:()=>{const map=dayGround300Mat?.detailMap?.texture;return map&&!daylight300?{map,level:Math.max(0,Math.min(1,(wetness-.1)/.8))}:null;},occlusionStatic231,visibility231,occluders231:objects,occluderFaces231,coveredBox231,setRealism:setRealism230,realismReady:()=>realReady230,groundBaked360:()=>ground.material===gmat&&realReady230,setLensWater(on){if(on!==lensWater){lensWater=on;wetApplied230=NaN;}},puddleReceivers:puddleBatch,shadowCasters,decorShadowCasters,lightTargets,lampReceivers,setWorldGrade,setDynamicMoonShadows(on){dynamicMoonShadows=!!on;showBaked();bakedShadowMat.alpha=.70;contact.alpha=worldSafe?0:dynamicMoonShadows?.16:.25;},harbor3Report:()=>({...harbor3Report,colliders:harbor3Colliders.length,meshes:harbor3Meshes.length}),renderInfo(){return {solidDrawsBefore,solidDrawsAfter,frozenWorldMeshes,visibility231:{...visibility231},authoredDoors,authoredFloors,water:!!waterShader&&!shaderFailed&&!!shaderSea?.isEnabled(),geometryBatches:newGeometry.length,remasterParts,remasterBatches:remasterMeshes.length,craneBeacons:craneBeaconCount,ships:ships374.length,visibleChunks,totalChunks:decorChunks.length,reflect:profile.reflect,probeReady,puddleReflection:lensWater,groundHasEnvironmentReflection:!!gmat.reflectionTexture,groundMetallic:('metallic'in gmat)?gmat.metallic:null,groundSpecularIntensity:('specularIntensity'in gmat)?gmat.specularIntensity:null,groundSpecularColor:('specularColor'in gmat)?[gmat.specularColor.r,gmat.specularColor.g,gmat.specularColor.b]:null,puddleDirectIntensity:('directIntensity' in puddleMat)?puddleMat.directIntensity:null,puddleSpecularIntensity:('specularIntensity' in puddleMat)?puddleMat.specularIntensity:null,puddleRoughness:('roughness' in puddleMat)?puddleMat.roughness:null,puddleAlpha:puddleMat.alpha,textureSize:profile.textureSize,pbr};},setDaylight(on,o={}){if(!on){if(!daylight300)return;daylight300=null;ground.material=gmat;chainLink300(false);showBaked();return;}daylight300={haze:C.FromHexString(o.haze||'#9fabb3'),toSun:new V(...(o.toSun||[.38,.77,-.52])),sky:daylight300?.sky||null};baked.setEnabled(false);ground.material=dayGround300(o.q||'medium');chainLink300(true);wetGround360(0);},daylight:()=>!!daylight300,setNightRemaster(q){if(daylight300)return;ground.material=dayGround300(q||'medium');chainLink300(true);wetGround360(wetness);},setLampLevel(level,q){lampMat.emissiveColor=C.FromHexString('#e4d8c4').scale(.18+level*.30);craneLampMat.emissiveColor=new C(1.25,1.20,1.12).scale(level);pool.alpha=0;for(const m of poolBatch)m.setEnabled(false);},setQuality(q,safe){wetApplied230=NaN;worldSafe=safe;const premium=!safe&&['ultra','epic'].includes(q),epic=premium&&q==='epic',normalOn=!safe&&profile.normals;for(const [m,n] of normalPairs){m.bumpTexture=normalOn?n:null;n.level=normalLevels[m.name]??.32;const color=m.albedoTexture||m.diffuseTexture;for(const t of [n,color,m.metallicTexture])if(t)t.anisotropicFilteringLevel=profile.filter;if('maxSimultaneousLights'in m)m.maxSimultaneousLights=safe?2:(mobile?8:10);}for(const m of worldMaterials)if('maxSimultaneousLights'in m)m.maxSimultaneousLights=safe?2:(mobile?8:10);gmat.maxSimultaneousLights=safe?2:8;puddleMat.maxSimultaneousLights=safe?2:8;const floor=oldGround;if('albedoTexture'in gmat){gmat.albedoTexture=floor.color;gmat.metallicTexture=floor.mr;gmat.useMetallnessFromMetallicTextureBlue=false;gmat.roughness=1;gmat.metallic=0;gmat.specularIntensity=0;if(gmat.clearCoat){gmat.clearCoat.isEnabled=false;gmat.clearCoat.intensity=0;gmat.clearCoat.roughness=1;}}else {gmat.diffuseTexture=floor.color;gmat.specularTexture=null;gmat.specularColor=C.Black();gmat.specularPower=8;}gmat.bumpTexture=normalOn?floor.normal:null;if(floor.normal)floor.normal.level=normalLevels.asphalt;for(const t of Object.values(floor))if(t)t.anisotropicFilteringLevel=profile.filter;puddleNormal.level=normalOn?(mobile?.035:.05):0;for(const {a,epic:onlyEpic} of details)a.setEnabled(!safe&&profile.models>=(onlyEpic?2:1));for(const a of newGeometry)a.setEnabled(!safe&&profile.models>=3);for(const {a,tier} of remasterMeshes)a.setEnabled(!safe&&profile.models>=tier);for(const a of skid)a.setEnabled(premium);contact.alpha=safe?0:dynamicMoonShadows?.16:.25;for(const a of shades)a.setEnabled(!safe);showBaked();bakedShadowMat.alpha=.70;setWorldGrade(q,safe);if(safe)for(const a of poolBatch)a.setEnabled(false);this.setWeather(q,safe,activeWeatherTexture);},setWeather(q,safe,reflectionTexture){activeWeatherTexture=reflectionTexture||null;setProbe(!safe&&profile.reflect?activeWeatherTexture:null);const wetOn=!safe&&q!=='low';if(!wetOn)wetness=0;this.setWetness(wetness,wetOn);},setWetness(value,premium){wetness=premium?Math.max(0,Math.min(1,value)):0;const wet=wetness,reflection=profile.reflect?activeWeatherTexture:null;const lerp=(a,b)=>a+(b-a)*wet;if(Math.abs(wet-wetApplied230)<.006&&wetProbe230===reflection&&wetTier230===realTier230)return;wetApplied230=wet;wetProbe230=reflection;wetTier230=realTier230;wetGround360(wet);
 const wetBand=realTier230==='off'?0:Math.round(wet*4)/4,metalKey=realTier230+':'+wetBand+':'+!!reflection+':'+(appliedProbe?.metadata?.envIntensity??'');
 if(metalKey!==metalWetKey230){metalWetKey230=metalKey;for(const m of wetMetal230){m.roughness=1-wetBand*.24;m.environmentIntensity=(appliedProbe?.metadata?.envIntensity??.30)+wetBand*.12;m.albedoColor.set(1-wetBand*.055,1-wetBand*.035,1-wetBand*.015);}for(const m of cargoRain360)m.detailMap.roughnessBlendLevel=.35+.65*wetBand;const cm=mats.concrete;if(cm.detailMap?.isEnabled){cm.roughness=1-.3*wetBand;cm.albedoColor.set(.84-.18*wetBand,.84-.18*wetBand,.82-.17*wetBand);}}
 // Static materials retain their environment probe; wetness only changes the ground/water.
 gmat.reflectionTexture=null;gmat.environmentIntensity=0;if('specularIntensity'in gmat)gmat.specularIntensity=0;gmat.metallic=0;gmat.useMetallnessFromMetallicTextureBlue=false;if(gmat.clearCoat){gmat.clearCoat.isEnabled=false;gmat.clearCoat.intensity=0;}water.reflectionTexture=reflection;const spec=new C(lerp(.035,.070),lerp(.045,.080),lerp(.055,.095));
 if('albedoTexture' in gmat){gmat.roughness=1;gmat.metallic=0;gmat.useMetallnessFromMetallicTextureBlue=false;gmat.specularIntensity=0;gmat._albedoColor=realTier230==='off'?new C(lerp(1,.74),lerp(1,.78),lerp(1,.83)):new C(lerp(1,.83),lerp(1,.87),lerp(1,.91));if(gmat.clearCoat){gmat.clearCoat.isEnabled=false;gmat.clearCoat.intensity=0;gmat.clearCoat.roughness=1;}}else{gmat.diffuseColor=new C(lerp(1,.70),lerp(1,.74),lerp(1,.79));gmat.specularTexture=null;gmat.specularPower=8;gmat.specularColor=C.Black();}
 // The shared probe has a fixed intensity; no per-frame mutation.
 if('albedoTexture' in water){water._roughness=lerp(1,.85);water.metallic=1;water._albedoColor=new C(lerp(.78,.66),lerp(.84,.72),lerp(.90,.82));}else{water.specularPower=72;water.specularColor=new C(.24,.27,.31);}water.alpha=1;
 // Same reflection from dry to soaked: swapping it as the rain sets in would recompile the ground in mid match.
 puddleMat.reflectionTexture=reflection;puddleMat.alpha=Math.max(0,(wet-.035)/.965)*(mobile?.5:.78);
 if('roughness' in puddleMat){puddleMat._roughness=mobile?lerp(.27,.19):lerp(.12,.05);puddleMat.metallic=0;puddleMat._environmentIntensity=lerp(.18,.28);puddleMat.directIntensity=.72;puddleMat.specularIntensity=.12;puddleMat._albedoColor=new C(lerp(.055,.025),lerp(.075,.045),lerp(.10,.065));}
 else{puddleMat.diffuseColor=new C(lerp(.075,.035),lerp(.095,.055),lerp(.12,.08));puddleMat.specularColor=new C(.010+.004*wet,.014+.005*wet,.020+.006*wet);puddleMat.specularPower=48+wet*18;}
 for(const a of puddleBatch){if(a.material!==puddleMat)a.material=puddleMat;const on=wet>.055&&!lensWater;if(a.isEnabled()!==on)a.setEnabled(on);}foamMat.alpha=.10+.08*wet;},advance(dt,premium,wet=0,storm=1,stormFlash=0,cloudTime=0,moonLightFactor=1){advanceRealism230();
beaconClock=(performance.now()*.001)%2.4;const beaconPulseAt=t=>{const u=((t%2.4)+2.4)%2.4;if(u<.10)return u/.10;if(u<.42)return 1;if(u<.54)return 1-(u-.42)/.12;return 0;},beaconA=beaconPulseAt(beaconClock),beaconB=beaconPulseAt(beaconClock+1.2);beaconLensMats[0]?.emissiveColor.set(.006+1.85*beaconA,.0005+.006*beaconA,.001+.009*beaconA);beaconLensMats[1]?.emissiveColor.set(.006+1.85*beaconB,.0005+.006*beaconB,.001+.009*beaconB);waveTime=(waveTime+dt)%10000;for(const p of ships374)p.mesh.position.y=Math.sin(waveTime*.85+p.phase)*.04;cullClock+=dt;if(cullClock>=.16){cullClock=0;const p=s.activeCamera?.position;visibleChunks=0;for(const c of decorChunks){const show=!p||p.y>40||Math.hypot(c.x-p.x,c.z-p.z)<=c.range+c.r;c.a.isVisible=show;if(show&&c.a.isEnabled())visibleChunks++;}}if(waterShader&&!shaderFailed){waterShader.setFloat('moonLightFactor',moonLightFactor);waterShader.setFloat('cloudReady',waterCloudReady?1:0);waterShader.setFloat('cloudTime',cloudTime);waterShader.setFloat('time',waveTime);waterShader.setFloat('storm',storm);waterShader.setFloat('stormFlash',stormFlash);if(s.activeCamera)waterShader.setVector3('eye',s.activeCamera.position);waterShader.setColor3('fogColor',s.fogColor);waterShader.setFloat('fogDensity',s.fogDensity||.004);if(daylight300){waterShader.setFloat('dayMix',1);waterShader.setColor3('haze',daylight300.haze);waterShader.setVector3('lightDir',daylight300.toSun);const sky=s.getMeshByName?.('harbor skybox')?.material?.reflectionTexture;if(sky&&sky!==daylight300.sky){daylight300.sky=sky;waterShader.setTexture('skyCube',sky);}if(!daylight300.sky)waterShader.setFloat('dayMix',0);}else waterShader.setFloat('dayMix',0);waterShader.setFloat('farClip',s.activeCamera?.maxZ||140);if(daylight300&&!farSea300&&shaderSea){farSea300=B.MeshBuilder.CreateGround('far sea',{width:900,height:900,subdivisions:2},s);farSea300.position.y=-.97;farSea300.material=waterShader;farSea300.isPickable=false;farSea300.receiveShadows=false;}farSea300?.setEnabled(!!daylight300&&!!shaderSea?.isEnabled());}const useBands=profile.models>0&&(!waterShader||shaderFailed);if(useBands!==lastBandState){lastBandState=useBands;for(const a of waveBands)a.setEnabled(useBands);for(const a of foamBands)a.setEnabled(useBands);}const n=normalPairs.find(a=>a[0]===water)?.[1];const baseTex=water.albedoTexture||water.diffuseTexture;waterOffset232+=dt*storm;if(!shaderSea?.isEnabled()||sea.isEnabled()||shaderFailed){if(baseTex){baseTex.uOffset=waterOffset232*.012;baseTex.vOffset=-waterOffset232*.018;}if(n){n.uOffset=waterOffset232*.037;n.vOffset=-waterOffset232*.046;n.level=premium?.72:.46;}sea.position.y=-.85+Math.sin(waveTime*.95)*(.075+wet*.04);}if(useBands)waveBands.forEach((a,i)=>{a.position.y=-.62+Math.sin(waveTime*2.1+i*.8)*(.065+wet*.05);});if(useBands)foamBands.forEach((a,i)=>{a.position.y=-.54+Math.sin(waveTime*2.8+i)*(.04+wet*.03);a.visibility=.64+Math.sin(waveTime*3.3+i)*.20;});}};
}

return {half,spawns,objects,ramps,rampAt,blocked,floorAt,clearLine,nodes,reachable,path,botSight,buildWorld,propFiles355,nearby,playerHalf235,playerBlocked235,playerFloor235,waters,inWater};
})();
modules['bot-ai.js']=(()=>{
 const profiles=[{id:'scarl',pace:5,reaction:.32,accuracy:.46},{id:'mp5',pace:5.3,reaction:.38,accuracy:.41},{id:'ak47',pace:4.8,reaction:.46,accuracy:.49}];
 // The distances each kind of gun likes to fight between, in metres: nearer it backs off, farther it closes in. SIGHT is how far a bot spots people.
 const SIGHT=44,RANGE={smg:[4,13],shotgun:[3,8],pistol:[4,13],ar:[8,26],sniper:[16,40]};
 function choose(candidates,prior,heading,origin,range=SIGHT){let best=null,score=Infinity;for(const c of candidates){const dx=c.pos.x-origin.x,dz=c.pos.z-origin.z,d=Math.hypot(dx,dz);if(d>range||!c.seen)continue;const turn=Math.abs(Math.atan2(Math.sin(Math.atan2(dx,dz)-heading),Math.cos(Math.atan2(dx,dz)-heading)));if(d>5&&turn>1.7&&c.key!==prior)continue;const n=d+(c.key===prior?-5:0);if(n<score){best={...c,d};score=n;}}return best;}
 // Closing in goes on until well inside the wanted distance, so a bot on the edge does not dither.
 function decide(s,d,visible,hp,[near,far]=[5,15]){if(!visible)return s.memory>0?'search':'patrol';if(s.reload>0||hp<40)return 'crouch';if(d>(s.state==='advance'?far*.75:far))return 'advance';if(d<near)return 'backstep';return 'strafe';}
 // Where a team walks when nobody is in sight: the place that team has not been to for the longest, near ones first. Every
 // walkable spot of the map is in `spots`; `seen` holds the time each was last visited or promised to a team mate.
 function visit(spots,seen,x,z,time,r=6){for(let i=0;i<spots.length;i++)if(Math.abs(spots[i][0]-x)<r&&Math.abs(spots[i][1]-z)<r)seen[i]=time;}
 function roam(spots,seen,p,time,random){let best=0,score=-Infinity;for(let i=0;i<spots.length;i++){const d=Math.hypot(spots[i][0]-p.x,spots[i][1]-p.z),n=Math.min(90,time-(seen[i]??-90))-d*.7+random()*14;if(d>5&&n>score){score=n;best=i;}}const at=spots[best];visit(spots,seen,at[0],at[1],time);return at;}
 // How a bot works the trigger: it holds it down up close, fires shorter bursts farther out, and taps single rounds only at long
 // range or with a gun that has no full auto. n rounds, then a rest.
 function fire(w,d,random){
  if(!w.auto||d>32)return {n:1,rest:Math.max(60/w.rpm,.26)+random()*.3};
  const big=w.mag>=100?1.7:1,[n,more,rest]=d<14?[8,10,.16]:d<24?[4,4,.24]:[2,2,.3];return {n:Math.round((n+random()*more)*big),rest:rest+random()*.22};
 }
 // Hit chance of round k of a burst against one aimed shot: automatic fire climbs off the target.
 function grip(n,k){return n===1?1.3:.65*Math.max(.6,1-k*.04);}
 return {profiles,SIGHT,RANGE,choose,decide,visit,roam,fire,grip};
})();
// Turning the phone turns the view, one to one before the player's own multiplier. `rate` is a devicemotion rotationRate: degrees a
// second round the phone's x (right), y (top) and z (out of the screen) axes; `angle` is how far the screen is turned from upright.
modules['gyro.js']=(()=>{
 const onScreen=(x,y,angle)=>angle===90?[-y,x]:angle===270?[y,-x]:angle===180?[-x,-y]:[x,y];
 // Leaning back with the phone tilted, the body turns it round the real vertical, not round the screen's own upright: gravity tells
 // which that is. Its sign differs between iOS and Android, so it is learned once from a phone that is clearly held up.
 function turn(st,rate,gravity,angle){
  const [right,up]=onScreen(rate.alpha||0,rate.beta||0,angle),roll=rate.gamma||0;let yaw=up;
  if(gravity&&gravity.x!=null){const gu=onScreen(gravity.x,gravity.y,angle)[1],g=Math.hypot(gravity.x,gravity.y,gravity.z)||1;if(!st.sign&&Math.abs(gu/g)>.5)st.sign=Math.sign(gu);
   if(st.sign){const w=(up*gu+roll*gravity.z)/g*st.sign;yaw=Math.sign(w)*Math.min(Math.abs(w)*1.41,Math.hypot(up,roll));}}
  // Below one degree a second it is mostly the hand and the sensor trembling.
  const steady=Math.min(1,Math.hypot(yaw,right))*Math.PI/180;return {yaw:yaw*steady,pitch:right*steady};
 }
 return {turn};
})();
modules['motion.js']=(()=>{
// AEGIS 2.0: local movement controller, units per second, no renderer dependency.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function createMotion(x=0,z=0){return {mantle:null,mantleBlend:0,wallBlend:0,visualTime:0,visualLand:0,reloadMix:[0,0,0],x,z,y:0,vx:0,vz:0,vy:0,ground:true,stance:1.65,body:1.7,mode:'idle',slide:0,slideCD:0,slideX:0,slideZ:0,tactical:0,stamina:1,exhausted:false,tacLatch:false,tacBlend:0,sprinting:false,jumpBuffer:0,coyote:.09,land:0,phase:0,weight:0,strafe:0,forward:0,ads:0,run:0,slidePose:0,air:0,roll:0,swayX:0,swayY:0};}
// Game-only animation and collision planning. A mantle is accepted only if its entire sampled path is clear.
function mantlePoint(plan,u){const a=smooth(clamp(u/.44,0,1)),b=smooth(clamp((u-.44)/.56,0,1));return {x:plan.x+(plan.X-plan.x)*b,z:plan.z+(plan.Z-plan.z)*b,y:plan.y+(plan.Y+.075-plan.y)*a-.075*b};}
function findMantle(s,world,wx,wz){const len=Math.hypot(wx,wz);if(len<.35||!s.ground||s.body<1.5)return null;const dx=wx/len,dz=wz/len;if(!world.blocked(s.x+dx*.75,s.z+dz*.75,s.y,.42,1.7))return null;for(let d=.65;d<=1.85;d+=.10){const X=s.x+dx*d,Z=s.z+dz*d,Y=world.floorAt(X,Z,s.y+1.5),height=Y-s.y;if(height<.42||height>1.38||world.blocked(X,Z,Y+.03,.42,1.7))continue;const plan={x:s.x,z:s.z,y:s.y,X,Z,Y,time:0,duration:.46+height*.12};let ok=true;for(let i=1;i<=32;i++){const p=mantlePoint(plan,i/32);if(world.blocked(p.x,p.z,p.y,.42,1.7)){ok=false;break;}}if(ok)return plan;}return null;}
// Procedural visual keyframes; all channels return to the original calibrated pose.
function samplePose(keys,t){if(!Number.isFinite(t)||t<0||t>=1)return keys[0][1].map(()=>0);let i=1;while(i<keys.length-1&&t>keys[i][0])i++;const [a,A]=keys[i-1],[b,B]=keys[i],u=smooth((t-a)/(b-a));return A.map((x,j)=>x+(B[j]-x)*u);}
const reloadKeys=[[0,[0,0,0]],[.16,[.76,.10,0]],[.34,[1,.93,0]],[.57,[.94,1,0]],[.74,[.55,.36,.035]],[.87,[.12,.02,.012]],[1,[0,0,0]]];
function reloadPose(t,kind){const style=kind==='pistol'?.67:kind==='sniper'||kind==='lmg'?1.1:1;const [dip,hand,settle]=samplePose(reloadKeys,t);return {dip,hand,settle,style};}
// Exact critically damped spring for a constant target over the frame.
function spring(s,key,target,omega,dt){const x=s[key]||0,v=s[key+'Velocity']||0,d=x-target,h=clamp(dt,0,.1),e=Math.exp(-omega*h),j=v+omega*d;const result=target+(d+j*h)*e;s[key]=result;s[key+'Velocity']=(v-omega*j*h)*e;return result;}
// The same for a spring that swings past its target and settles (z below 1): the weight of a gun in the hands.
function bounce(s,key,target,omega,z,dt){const x=(s[key]||0)-target,v=s[key+'Velocity']||0,h=clamp(dt,0,.1),q=omega*Math.sqrt(1-z*z),e=Math.exp(-z*omega*h),c=Math.cos(q*h),n=Math.sin(q*h)/q;s[key+'Velocity']=e*(v*c-(omega*omega*x+z*omega*v)*n);return s[key]=target+e*(x*c+(v+z*omega*x)*n);}
const visualMass={pistol:.76,smg:.84,ar:1,shotgun:1.10,sniper:1.18,lmg:1.22};
// 3.3 movement: hold-to-sprint plus a limited tactical sprint (double tap, or automatic on touch),
// slide with a recovery that a slide cancel skips (cancel refills tac sprint), momentum-keeping jumps for bunny hops,
// hold-crouch prone, a fast dropshot when prone is pressed while firing, and a dive from a sprint.
const TAC_SECONDS=3.4,TAC_RECHARGE=4.2,SLIDE_RECOVER=.42,PRONE_BODY=.62,PRONE_EYE=.43;
function stepMotion(s, input, world, dt){
 const t=clamp(dt,0,.1), n=Math.max(1,Math.ceil(t/(1/120))), h=t/n;
 if(input.jump&&!s.mantle)s.jumpBuffer=.12;
 let slidePress=input.crouchPress,tacPress=!!input.tacPress,pronePress=!!input.pronePress;
 s.stamina??=1;s.slideRecover??=0;s.tacArm??=0;s.prone??=false;s.pronePose??=0;s.dive??=0;s.cancelPop??=0;
 for(let i=0;i<n;i++){
  const dx=clamp(input.x,-1,1),dz=clamp(input.z,-1,1),mag=Math.max(1,Math.hypot(dx,dz)),x=dx/mag,z=dz/mag;
  const scale=clamp(input.weight||1,.72,1.22),c=Math.cos(input.yaw),sn=Math.sin(input.yaw);
  const wx=x*c-z*sn,wz=-x*sn-z*c;
  if(!s.mantle&&!s.prone&&s.jumpBuffer>0&&z>.35&&!input.aim&&!input.reload&&!input.crouch&&s.slide<=0){const plan=findMantle(s,world,wx,wz);if(plan){s.mantle=plan;s.jumpBuffer=0;s.vx=s.vz=s.vy=0;}}
  if(s.mantle){const m=s.mantle;m.time=Math.min(m.duration,m.time+h);const u=m.time/m.duration,p=mantlePoint(m,u);s.x=p.x;s.z=p.z;s.y=p.y;s.vx=s.vz=s.vy=0;s.ground=false;s.sprinting=false;s.tactical=0;s.mode='mantle';s.adsT=Math.max(0,(s.adsT||0)-h/.12);s.ads=smooth(s.adsT);spring(s,'tacBlend',0,30,h);spring(s,'run',0,30,h);s.slidePose=damp(s.slidePose,0,18,h);s.weight=damp(s.weight,0,18,h);s.stance=damp(s.stance,1.45,16,h);s.mantleBlend=damp(s.mantleBlend,Math.sin(u*Math.PI),22,h);s.wallBlend=damp(s.wallBlend,0,16,h);if(u>=1){s.y=m.Y;s.mantle=null;s.ground=true;s.coyote=.09;s.land=.035;s.mode='idle';}continue;}
  s.mantleBlend=damp(s.mantleBlend,0,17,h);
  s.slideCD=Math.max(0,s.slideCD-h);s.jumpBuffer=Math.max(0,s.jumpBuffer-h);s.coyote=s.ground?.09:Math.max(0,s.coyote-h);
  s.slideRecover=Math.max(0,s.slideRecover-h);s.tacArm=Math.max(0,s.tacArm-h);s.cancelPop=Math.max(0,s.cancelPop-h);
  // Prone: toggled by its own press; sprint or jump stands up, crouch goes to crouch. Needs room for the taller stance.
  if(s.prone&&s.ground&&(input.sprint&&z>.32&&!input.touch||s.jumpBuffer>0||slidePress)){const to=slidePress?1.04:1.7;if(!world.blocked(s.x,s.z,s.y,.42,to)||!world.blocked(s.x,s.z,s.y,.42,1.04)){s.prone=false;s.jumpBuffer=0;if(slidePress)slidePress=false;}}
  if(pronePress){pronePress=false;const speed=Math.hypot(s.vx,s.vz);
   if(s.prone){if(!world.blocked(s.x,s.z,s.y,.42,1.04))s.prone=false;}
   else if(s.ground&&!s.mantle){
    // Dive: from a run without firing, lunge forward and land prone. Dropshot: while firing, drop straight down fast.
    if(speed>6&&!input.fire&&!input.aim){s.dive=1;s.slide=0;s.ground=false;s.coyote=0;s.vy=3.1;const k=Math.min(10.5*scale,speed+1.2)/speed;s.vx*=k;s.vz*=k;}
    else {s.prone=true;s.slide=0;s.proneDrop=input.fire||input.aim?1:0;}
   }}
  const wantsRun=input.sprint&&z>.32&&!input.aim&&!input.reload&&!input.crouch&&s.ground&&s.slide<=0&&s.slideRecover<=0&&!s.prone&&!s.dive;
  // Tactical sprint: a limited burst on top of the normal sprint. It starts with the sprint while there is charge;
  // a double tap re-engages it and a slide cancel refills it. Callers that omit autoTac (tests, old saves) get the same behaviour.
  if(wantsRun&&!s.sprinting&&(input.autoTac!==false||s.tacArm>0)&&s.stamina>.3){s.tacOn=true;s.tacArm=0;}
  if(tacPress&&(wantsRun||s.sprinting)&&s.stamina>.2){s.tacOn=true;tacPress=false;}
  if(s.tacOn&&s.ground&&!wantsRun)s.tacOn=false;
  if(s.tacOn&&wantsRun){s.stamina=Math.max(0,s.stamina-(input.tireless?0:h/TAC_SECONDS));if(s.stamina<=0){s.tacOn=false;s.exhausted=true;}}
  else if(!s.tacOn){s.stamina=Math.min(1,s.stamina+h/(wantsRun?TAC_RECHARGE*2:TAC_RECHARGE));if(s.stamina>.35)s.exhausted=false;}
  s.tactical=s.tacOn&&wantsRun?1:0;s.tacLatch=!!s.tacOn;
  s.sprinting=wantsRun;
  if(slidePress&&!s.prone){
   if(s.slide>0){
    // Slide cancel: stand straight up with no recovery, sprint again at once, tac sprint refilled.
    s.slide=0;s.slideRecover=0;s.slideCD=.12;s.stamina=1;s.exhausted=false;s.tacArm=.7;s.cancelPop=.2;
   }else if(s.ground&&s.slideCD<=0&&Math.hypot(s.vx,s.vz)>5.2){s.slide=.86;s.slideCD=.5;const speed=Math.hypot(s.vx,s.vz);s.slideX=s.vx/speed;s.slideZ=s.vz/speed;const boost=Math.min(12.6*scale,speed+2.6);s.vx=s.slideX*boost;s.vz=s.slideZ*boost;}
   slidePress=false;}
  if(s.slide>0){s.slide=Math.max(0,s.slide-h);if(input.aim||input.reload)s.slide=0;else if(s.slide===0)s.slideRecover=SLIDE_RECOVER;}
  if(s.jumpBuffer>0&&s.coyote>0&&!s.prone){const sliding=s.slide>0;s.slide=0;s.slideRecover=0;s.ground=false;s.coyote=0;s.jumpBuffer=0;s.vy=sliding?4.85:5.15;if(sliding)s.tacArm=.7;}
  if(s.slide>0||!s.ground)s.sprinting=false;
  const low=s.slide>0||input.crouch||s.slideRecover>0;const desiredBody=s.prone?PRONE_BODY:low?1.04:1.7;
  s.body=desiredBody<s.body||!world.blocked(s.x,s.z,s.y,.42,desiredBody)?desiredBody:s.body<1.04&&!world.blocked(s.x,s.z,s.y,.42,1.04)?1.04:s.body;
  const crouched=s.body<1.5,proned=s.body<.9;
  const targetSpeed=(proned?1.15:crouched?3.5:input.aim?4.1:wantsRun?(s.tactical>0?9.6:8.0):5.8)*scale;
  const has=Math.hypot(x,z)>.01;
  if(s.slide>0){const f=Math.max(0,Math.hypot(s.vx,s.vz)-4.1*h);s.vx=s.slideX*f;s.vz=s.slideZ*f;}
  else if(s.ground){const k=has?18:22;s.vx=damp(s.vx,wx*targetSpeed,k,h);s.vz=damp(s.vz,wz*targetSpeed,k,h);}
  else {
   // Air: keep the speed you jumped with (bunny hops, slide jumps) and steer it; letting go of the stick coasts.
   const cur=Math.hypot(s.vx,s.vz),air=Math.max(targetSpeed,Math.min(cur,12.6*scale));
   if(has){s.vx=damp(s.vx,wx*air,3.2,h);s.vz=damp(s.vz,wz*air,3.2,h);}else{s.vx=damp(s.vx,0,.35,h);s.vz=damp(s.vz,0,.35,h);}
  }
  // Walk up a ramp only while grounded; test the destination at the candidate height.
  const move=(axis,delta)=>{const X=s.x+(axis==='x'?delta:0),Z=s.z+(axis==='z'?delta:0),f=world.floorAt(X,Z,s.y+.18),Y=s.ground&&f<=s.y+.22?Math.max(s.y,f):s.y;if(!world.blocked(X,Z,Y,.42,s.body)){s.x=X;s.z=Z;if(s.ground&&Y>s.y)s.y=Y;}else{if(axis==='x')s.vx=0;else s.vz=0;if(s.slide>0)s.slide=0;}};
  move('x',s.vx*h);move('z',s.vz*h);
  const floor=world.floorAt(s.x,s.z,s.y+.05);
  if(s.ground&&floor<s.y-.08)s.ground=false;
  if(!s.ground){s.vy-=15.5*h;const next=s.y+s.vy*h;if(s.vy>0&&world.blocked(s.x,s.z,next,.42,s.body)){s.vy=0;}else if(s.vy<=0&&next<=floor){s.land=Math.min(.14,Math.abs(s.vy)*.017);s.y=floor;s.vy=0;s.ground=true;if(s.dive){s.dive=0;s.prone=true;s.proneDrop=0;s.land=.16;s.vx*=.55;s.vz*=.55;}}else s.y=next;}
  else {s.y=floor;s.vy=0;}
  const speed=Math.hypot(s.vx,s.vz),run=s.slide<=0&&s.ground&&wantsRun&&!crouched;
  s.mode=s.dive?'dive':s.slide>0?'slide':!s.ground?'air':proned?'prone':crouched?'crouch':run?(s.tactical>0?'tactical':'sprint'):speed>.3?'walk':'idle';
  const stanceTarget=s.dive?1.2:s.slide>0?.74:proned?PRONE_EYE:crouched?1.03:1.65;
  s.stance=damp(s.stance,stanceTarget,proned?(s.proneDrop?26:11):s.cancelPop>0?30:18,h);
  s.land=damp(s.land,0,13,h);if(s.ground&&speed>.35){const stride=run?(s.tactical?3.85:3.45):proned?1.1:crouched?1.65:2.65;s.phase=(s.phase+h*speed*2*Math.PI/stride)%(Math.PI*4);}
  s.weight=damp(s.weight,s.ground&&s.slide<=0?clamp(speed/7.5,0,1.2):0,12,h);
  s.strafe=damp(s.strafe,x,14,h);s.forward=damp(s.forward,z,14,h);
  // Aiming takes a fixed time (.2 s at 100% ADS speed) and eases at both ends, so the zoom, gun and scope arrive together.
  s.adsT=clamp((s.adsT||0)+(input.aim&&!run&&s.slide<=0&&!s.dive&&!input.reload?h/.2:-h/.17)*(input.adsSpeed||1),0,1);s.ads=smooth(s.adsT);
  const targetTac=run&&s.tactical?1:0,targetRun=run&&!s.tactical?1:0;
  // The gun starts and ends its way down to the sprint softly, and is back up by the time it may fire (.12 s; .17 s from a tactical sprint).
  spring(s,'tacBlend',targetTac,targetTac?15:26,h);spring(s,'run',targetRun,targetRun?15:30,h);
  s.slidePose=damp(s.slidePose,s.slide>0||s.dive?1:0,16,h);s.pronePose=damp(s.pronePose,proned?clamp(speed/1.1,0,1):0,9,h);s.air=damp(s.air,s.ground?0:clamp(s.vy/6,-1,1),10,h);
  s.roll=damp(s.roll,-s.strafe*.023-s.slidePose*.088,s.slide>0?9:12,h);
  const near=world.blocked(s.x-sn*.82,s.z-c*.82,s.y+.30,.12,1.05);s.wallBlend=damp(s.wallBlend,near&&!input.aim&&!input.reload&&s.slide<=0&&!proned?1:0,12,h);
 }
 return s;
}
// v8.5's actual camera-local carry targets (radians, metres), adapted to Babylon.
const carryTargets=pistol=>({run:pistol?[.112,-.142,-.365,.18,.24,-.22]:[.088,-.158,-.395,.10,.44,-.28],tac:pistol?[.182,-.102,-.315,.86,-.06,-.14]:[.218,-.092,-.330,1.04,-.08,-.18],slide:pistol?[.122,-.162,-.365,.06,.18,-.42]:[.140,-.186,-.405,.06,.18,-.42]});
function pose(s,recoil,reloadProgress,lookX,lookY,dt,reduced=false,pistol=false,kind="ar"){
 const mass=visualMass[kind]||1;
 // Turning, starting, stopping and landing all leave the gun a moment behind, and it swings a little past before it rests.
 bounce(s,'swayX',clamp(lookX,-.08,.08),24/mass,.68,dt);bounce(s,'swayY',clamp(lookY,-.08,.08),24/mass,.68,dt);
 bounce(s,'moveLean',s.strafe,17/mass,.52,dt);bounce(s,'movePitch',s.forward,17/mass,.52,dt);
 const ads=s.ads,run=s.run,tac=s.tacBlend,sl=s.slidePose,hip=1-ads,amp=reduced?.35:1;
 const raw=reloadPose(reloadProgress,kind);s.visualTime+=Math.max(0,dt);spring(s,'visualLand',s.land,32,dt);bounce(s,'gunLand',s.land,19/mass,.42,dt);
 const rp={style:raw.style};['dip','hand','settle'].forEach((key,i)=>{s.reloadMix[i]=damp(s.reloadMix[i],raw[key],reloadProgress<0?23:20,dt);rp[key]=s.reloadMix[i];});const reload=rp.dip*rp.style;
 const targets=carryTargets(pistol),v=[.19*hip,-.22+.145*ads,-.39,0,0,0];
 // The old engine interpolates to a low-ready run pose, then a distinct vertical tactical pose.
 const mix=(target,weight)=>{for(let i=0;i<6;i++)v[i]+=(target[i]-v[i])*weight;};
 mix(targets.run,run);mix(targets.tac,tac);mix(targets.slide,sl*hip);mix(targets.slide,(s.pronePose||0)*.7*hip);
 const speed=Math.min(1.35,Math.hypot(s.vx,s.vz)/7.2),bob=(.0045*hip+run*.005+tac*.0068)*Math.min(1,s.weight)*amp*(1-ads*.92);
 // Slow breathing only when stationary; fades during aiming or scripted actions.
 const breath=Math.sin(s.visualTime*2.15)*.0022*hip*amp*(1-Math.min(1,s.weight))*(1-reload)*(1-tac)*(1-s.slidePose);
 v[0]+=Math.sin(s.phase)*bob*mass+s.swayX*.13*amp+reload*.06;
 v[1]+=(.5-.5*Math.cos(s.phase*2))*bob*1.05-reload*.15-s.gunLand*.26+s.air*.012+breath;
 v[2]+=recoil+reload*.055+s.movePitch*.011*hip*amp;v[0]-=s.moveLean*.007*hip*amp;
 v[3]+=Math.cos(s.phase*2)*(.0048*hip+tac*.014)*speed*amp+recoil*1.8+reload*.47+s.swayY*.30*amp+s.air*.060+breath*.65;
 v[4]+=reload*.28+s.swayX*.47*amp;v[3]+=(.022*s.movePitch-s.gunLand*.35)*hip*amp*mass;
 v[5]+=Math.sin(s.phase-.25)*(.009*hip+run*.021+tac*.028)*speed*amp+reload*.16+s.moveLean*.029*amp*mass;
 const wall=s.wallBlend*(1-ads)*(1-tac)*(1-reload*.6),mantle=s.mantleBlend;
 v[1]-=wall*.10+mantle*.20;v[2]+=wall*.045;v[3]+=wall*.34+mantle*.46+rp.settle;v[4]+=wall*.17;v[5]-=wall*.15+mantle*.08;
 return {reloadHand:rp.hand,reloadReach:rp.hand*rp.dip,eye:s.stance+(reduced?0:Math.sin(s.phase*2-.5)*(.006+.006*run+.008*tac)*Math.min(1,s.weight)*(1-ads*.9))-s.visualLand*amp,roll:reduced?0:(s.roll*.85+Math.sin(s.phase)*.012*tac)*(1-ads*.9),fov:(run*5+tac*10)*Math.PI/180+sl*.07,x:v[0],y:v[1],z:v[2],rx:v[3],ry:v[4],rz:v[5],supportDrop:smooth(tac)};
}

return {damp,smooth,visualMass,createMotion,stepMotion,carryTargets,pose,findMantle,mantlePoint,reloadPose,spring,bounce,samplePose};
})();
modules['reload339.js']=(()=>{
 // First-person reloads baked in Blender (tools/reload_v339), one small file per weapon. A clip is thirty rows a second:
 // int16 rows for the weapon, the wrists and the moving parts, int8 rows for the finger joints.
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
 function decode(file){const out={...file,parts:file.parts||{}};
  for(const [kind,c] of Object.entries(file)){if(!c?.tracks)continue;const at={},size={};let width=0;for(const t of c.tracks){const [name,n]=t.split(':');at[name]=width;width+=size[name]=+n;}
   const joints=c.tracks.map(t=>t.split(':')[0]).filter(t=>t==='left'||t==='right');out[kind]={...c,at,size,width,joints,rows:new Int16Array(bytes(c.data)),bends:new Int8Array(bytes(c.fingers)),row:new Float32Array(width),bend:new Float32Array(joints.length*60)};delete out[kind].data;delete out[kind].fingers;}
  return out;}
 // Fill clip.row and clip.bend for progress u (0-1).
 function sample(clip,u){const x=Math.max(0,Math.min(1,u))*(clip.n-1),i=Math.min(clip.n-2,Math.floor(x)),f=x-i;
  for(const [from,to,max] of [[clip.rows,clip.row,32767],[clip.bends,clip.bend,127]]){const w=to.length;for(let j=0,a=i*w,b=a+w;j<w;j++)to[j]=(from[a+j]+(from[b+j]-from[a+j])*f)/max;}
  return clip;}
 return {decode,sample};
})();
modules['gunfeel.js']=(()=>{
 // Artistic first-person game animation, not a physical model. Distances are viewmodel offsets.
 const styles={ar:[.042,.082,.010,.016,.22],smg:[.030,.060,.014,.014,.17],lmg:[.052,.078,.012,.020,.25],sniper:[.085,.160,.009,.030,.34],shotgun:[.090,.170,.018,.034,.32],pistol:[.042,.130,.014,.022,.23]};
 const KINDS=Object.keys(styles),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function hash(id){let h=2166136261;for(const ch of id||'default')h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
 // The two belt-fed guns are listed as rifles.
 function profile(w,stats,config){const cat=/^(m249|minigun)$/.test(w.id)?'lmg':w.cat,a=styles[cat]||styles.ar,h=hash(w.id),factor=.84+(h%23)/65;
 const ratio=clamp((stats.rv||.012)/(w.rv||.012),.5,1.6),side=clamp((stats.rh||.006)/(w.rh||.006),.5,1.6),mag=clamp(stats.mag/Math.max(1,w.mag),1,1.8);
 const optic=config.optic&&config.optic!=='iron_sight',under=config.underbarrel&&config.underbarrel!=='none',muzzle=config.muzzle&&config.muzzle!=='none',rear=config.grip&&config.grip!=='none',mass=1+(mag-1)*.12+(optic?.04:0)+(under?.05:0)+(rear?.025:0),duration=a[4]*(.96+((h>>>8)%13)/100)*mass;
 const compensation=(under?.92:1)*(muzzle?.95:1);
 return {kind:Math.max(0,KINDS.indexOf(cat)),back:a[0]*factor*ratio*compensation/mass,up:a[1]*factor*ratio*compensation/mass,side:a[2]*side*(.68+((h>>>16)%15)/50)*compensation,roll:a[3]*side*compensation/mass,duration,dry:.09+((h>>>24)%12)/100,signature:(h%2?1:-1),camera:clamp((stats.rv||.012)*.72,.0045,.028)};}
 // Each axis is a damped spring: a shot is a shove, the shoulder and hands push back, and the gun dips slightly past
 // rest before it settles. Rounds fired before it settles stack on whatever the gun is doing, so no two look alike.
 const AXES={z:[38,.72],rx:[31,.6],ry:[24,.5],rz:[24,.5],b:[9,.85]}; // b: the slow lean of the shoulder and torso, 0..1.2
 // Every kind of gun comes back in its own way: an SMG buzzes and stops, an LMG shoves a braced shoulder, a shotgun and a
 // sniper rifle heave and sink back, a pistol flips in the wrists and rocks once.
 const RETURN={ar:AXES,smg:{...AXES,z:[46,.8],rx:[38,.68]},lmg:{...AXES,z:[34,.86],rx:[27,.8],b:[7,.9]},
  sniper:{...AXES,z:[36,.8],rx:[29,.56],b:[8,.75]},shotgun:{...AXES,z:[36,.74],rx:[30,.5],b:[8,.75]},pistol:{...AXES,z:[42,.8],rx:[32,.46]}};
 const shove=(w,k)=>w*Math.exp(k/Math.sqrt(1-k*k)*Math.acos(k)); // speed that peaks at 1
 function create(){return {z:0,rx:0,ry:0,rz:0,b:0,vz:0,vrx:0,vry:0,vrz:0,vb:0,pace:1,axes:AXES};}
 function impulse(state,p,{dry=false,last=false,ads=0,crouch=1,reduced=false,rand=Math.random}={}){
  // The first round finds loose hands; a braced shoulder gives the ones after it less.
  const k=(dry?.16:(last?1.08:1)*(1.16-.3*clamp(state.b,0,1)))*crouch*(reduced?.56:1)*(1-.18*ads),vary=()=>.88+rand()*.24,lean=p.signature*.35+(rand()-.5)*1.3;
  state.pace=clamp(.22/p.duration,.6,1.35);state.axes=RETURN[KINDS[p.kind]];
  const push=(axis,peak)=>{const [w,d]=state.axes[axis];state['v'+axis]+=shove(w*state.pace,d)*peak*k;};
  if(!dry)push('b',p.back*8);
  push('z',p.back*(dry?.28:1)*vary());push('rx',p.up*(dry?.44:1)*vary());push('ry',p.side*lean);push('rz',p.roll*(lean*.7+(rand()-.5)*.6));}
 function advance(state,dt){
  // Solved exactly, so the gun moves the same at any frame rate.
  const h=clamp(dt,0,.25);
  for(const axis in AXES){const x=state[axis],v=state['v'+axis];if(!x&&!v)continue;if(Math.abs(x)<1e-6&&Math.abs(v)<1e-5){state[axis]=state['v'+axis]=0;continue;}
   const w=state.axes[axis][0]*state.pace,d=state.axes[axis][1],q=w*Math.sqrt(1-d*d),e=Math.exp(-d*w*h),c=Math.cos(q*h),n=Math.sin(q*h)/q;
   state[axis]=e*(x*c+(v+d*w*x)*n);state['v'+axis]=e*(v*c-(w*w*x+d*w*v)*n);}
  return {z:clamp(state.z,-.02,.10),rx:clamp(state.rx,-.045,.2),ry:clamp(state.ry,-.045,.045),rz:clamp(state.rz,-.065,.065),b:clamp(state.b,0,1.2)};}
 // The hands take the weight of a gun that has just been drawn.
 const settle=(state,p,k=1)=>{state.axes=RETURN[KINDS[p.kind]];state.vrx-=.55*k;state.vz+=.18*k;state.vrz+=.5*k*p.signature;};
 return {profile,create,impulse,advance,settle};
})();
modules['vfx173.js']=(()=>{
const PROPS={barriers:'concrete',palletBoxes:'wood',palletCrates:'wood',palletStack:'wood',crates:'wood',tree:'wood',stall:'wood',sled:'wood',logs:'wood',sign:'wood',presents:'wood',snowman:'snow'};
// The box whose face the point is on.
function box(p,objects){let best=null,dist=Infinity;for(const o of objects){const dx=Math.abs(p.x-o.x)-o.w/2,dz=Math.abs(p.z-o.z)-o.d/2,dy=Math.max(o.y-p.y,p.y-o.y-o.h);if(Math.max(dx,dz,dy)>.16)continue;const d=Math.min(Math.abs(dx),Math.abs(dz),Math.abs(p.y-o.y),Math.abs(p.y-o.y-o.h));if(d<dist){best=o;dist=d;}}return best;}
function classify(p,character,objects,wet,soil=''){if(character)return 'character';const o=box(p,objects);if(o)return PROPS[o.prop]||(['wood','concrete'].includes(o.kind)?o.kind:'metal');return p.y<.15?wet?'water':soil||'concrete':'concrete';}
function camoPulse(t,boost,reactive){const b=Math.max(0,Math.min(1,boost));return reactive ? .085+.045*(.5+.5*Math.sin(t*2.1))+b*.12 : .045+.025*(.5+.5*Math.sin(t*1.4))+b*.08;}
return {box,classify,camoPulse};
})();
modules['hitfx344.js']=(()=>{
// 3.44 hits, bullet marks and tracers, drawn from sheets made in Blender (tools/hitfx_v344). Rows of the sheet, then the
// quads that need no picture of their own.
const ROW={spark_f:0,spark_s:1,wall_f:2,wall_s:3,wood_f:4,dirt_s:5,flesh_f:6,water_s:7,tracer:8,wisp:9,glow:10,trail:11};
// 3.45: every special finish leaves a trail of its own. Rows of trails_v345 (tools/trails_v345); row 0 is the plain streak.
const TRAIL={circuit:1,nexus:2,magma_core:3,hellfire:3,cryo:4,frost_dragon:4,aurora:5,liquid_prism:6,oil_slick:7,gilded:8,solstice:8,onyx_inlay:9,relic_crimson:11,crimson_dragon:11,relic_phantom:12,noir_marble:13,lapis:14,astral:14,carbon_weave:15},TRAIL_LIFE=.42;
// Metres across and seconds, as rendered by parts.py.
const DRAWN=[[1.7,.42],[1.7,.42],[1.25,1.05],[1.25,1.05],[1.25,.80],[1.5,1.1],[1.05,.55],[1.1,.62]];
const ALBEDO={concrete:[.60,.55,.48],asphalt:[.34,.35,.37],metal:[.30,.29,.28],wood:[.60,.40,.23],dirt:[.44,.32,.21],snow:[.86,.90,.98],water:[.70,.80,.90],blood:[.32,.005,.006]};
const CARDS={low:10,medium:16,high:26,ultra:36,epic:40},MARKS={low:30,medium:48,high:80,ultra:120,epic:120},QUADS=144,MAX_MARKS=120;
// 4.1.5: pellets of a shotgun shell drawn on top of the real ones, for the eye only: they do no damage.
const SHELL={low:10,medium:16,high:24,ultra:30,epic:30};
// Marks on the 4 x 2 sheet and their half width in metres.
const MARK={concrete:[[0,1,2],.23],metal:[[3,4],.11],wood:[[5,6],.12],dirt:[[7],.20],snow:[[7],.15]};
function tier(q,mobile){const level=['low','medium','high','ultra','epic'].indexOf(q),l=level<0?1:level;return {level:l,cards:Math.min(CARDS[q]||16,mobile?30:40),marks:Math.min(MARKS[q]||48,mobile?80:120),shell:Math.min(SHELL[q]||16,mobile?24:30),far:l===0?34:mobile?60:80,wisp:l>=2,glow:l>=2,rich:l>=3,sheet:l<=0?'_lo':!mobile&&l>=3?'_hi':''};}
// Cards of one hit, back to front: [row, size, time, cover, colour]. front: the surface faces the eye.
function plan(kind,front,t,pellet=0){const wall=front?'wall_f':'wall_s',spark=front?'spark_f':'spark_s',c=[];
 if(kind==='metal'){if(t.level>0)c.push([wall,.34,.6,.26,'metal']);c.push([spark,.46,.85,.8,'spark']);}
 else if(kind==='wood')c.push(...(t.rich?[['wood_f',1.35,1.3,.40,'wood']]:[]),['wood_f',1,1,1,'wood']);
 else if(kind==='dirt'||kind==='snow'){if(t.rich)c.push([wall,1.25,1.4,.6,kind]);c.push([front?'wall_f':'dirt_s',1.15,1,1,kind]);}
 else if(kind==='water'||kind==='step')c.push(['water_s',kind==='step'?.42:1,1,kind==='step'?.7:1,'water']);
 else if(kind==='character'||kind==='head'){const h=kind==='head'?1.55:1.22;if(t.level>0)c.push(['flesh_f',1.45*h,1.1,.34,'blood']);c.push(['flesh_f',1.05*h,.75,1,'blood']);c.push(['spark_f',.34*h,.45,.8,'spark']);}
 else{if(t.rich)c.push([wall,1.7,1.7,.28,kind]);c.push([wall,1.18,1,.88,kind]);if(t.level>=2)c.push([spark,.55,.8,.9,'spark']);}
 return pellet?c.slice(t.rich?1:0,t.rich?2:1).map(p=>[p[0],p[1]*.7,p[2]*.8,p[3],p[4]]):c;}
// The sheet spends its sixteen pictures mostly on the first tenths of a second.
function frame(u){return Math.max(0,Math.min(15,16*Math.pow(Math.max(0,Math.min(1,u)),1/1.7)-.55));}
// How wide a mark may be on this face of the box: it must not hang over an edge. 0: no room.
function room(o,p,n,half){const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z),mx=o.w/2-Math.abs(p.x-o.x),mz=o.d/2-Math.abs(p.z-o.z),my=Math.min(p.y-o.y,o.y+o.h-p.y),m=ax>.8?Math.min(my,mz):az>.8?Math.min(my,mx):ay>.8?Math.min(mx,mz):0;return m<half*.28?0:Math.min(half,m*1.5);}
const VS=`precision highp float;attribute vec3 position;attribute vec4 card,ca,cb;uniform mat4 viewProjection;uniform vec3 eye;varying vec4 vCard,vA,vB;
// Same place on screen, a little nearer in depth, so a cloud is not sliced by the wall it comes from.
void main(){vCard=card;vA=ca;vB=cb;gl_Position=viewProjection*vec4(position,1.);vec3 e=eye-position;float push=card.w<7.5?.38:card.w>9.5?.10:0.;
 if(push>0.){vec4 n=viewProjection*vec4(position+e*min(.5,push/length(e)),1.);gl_Position.z=n.z/n.w*gl_Position.w;}}`;
const FS=`precision highp float;varying vec4 vCard,vA,vB;uniform sampler2D sheet,streak;uniform float time;
vec4 cell(float f){vec2 p=clamp(vCard.xy,.012,.988);return texture2D(sheet,vec2((f+p.x)/16.,1.-(floor(vCard.w+.5)+1.-p.y)/8.));}
// One row of the strip sheet. The level is chosen here: the smaller pictures would mix neighbouring rows.
vec4 strip(vec2 p,float r){vec2 q=p*vec2(512.,64.),a=dFdx(q),b=dFdy(q);return textureLod(streak,vec2(p.x,1.-(r+1.-clamp(p.y,.07,.93))/16.),clamp(.5*log2(max(dot(a,a),dot(b,b))),0.,3.));}
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float row=vCard.w,y=vCard.y*2.-1.;
 if(row<7.5){float f=floor(vCard.z);vec4 s=mix(cell(f),cell(min(f+1.,15.)),vCard.z-f);
  // Sparks add light only; dust is lit by the sun and by everything else at the place it was shot from.
  if(row<1.5){vec3 c=mix(vA.rgb,vec3(1.,.95,.84),s.b*.9)*pow(s.r,.85)*2.2+vB.rgb*pow(s.g,1.8)*.75;gl_FragColor=vec4(c*vA.a,0.);return;}
  float wear=(1.-vA.a)*.55,a=clamp((s.a-wear)/(1.-wear),0.,1.)*min(1.,vA.a*1.6);if(row>2.5&&abs(row-4.5)>.6&&abs(row-6.)>.5)a*=smoothstep(0.,.11,vCard.y);if(a<.004)discard;
  vec3 c=s.r*s.r*vA.rgb+s.g*s.g*vB.rgb+s.b*vB.w;gl_FragColor=vec4(sqrt(c)*a,a);return;}
 // A trail. x and vA.r (one repeat; the shooter sees it end-on, so longer) in metres, vB: start, end, drift, hot front.
 if(row>10.5){vec4 t=strip(vec2((vCard.x-vB.z)/vA.r,vCard.y),vCard.z);float k=vA.a,ends=smoothstep(vB.x,vB.x+.7,vCard.x)*(1.-smoothstep(vB.y-.25,vB.y,vCard.x)),dim=(1.-k)*.5;
  t.rgb=max(t.rgb-dim,0.)/(1.-dim);ends*=min(1.,k*2.);gl_FragColor=vec4(t.rgb*(.92+vB.w*exp((vCard.x-vB.y)*.6))*ends,min(1.,(1.-t.a)/.75)*ends);return;}
 if(row>9.5){float r=max(0.,1.-length(vCard.xy*2.-1.));gl_FragColor=vec4(vA.rgb*r*r*vA.a,0.);return;}
 if(row>8.5){float s=strip(vCard.xy,0.).b;s*=s*vA.a;float line=exp(-y*y*26.);gl_FragColor=vec4(vB.rgb*s+vA.rgb*(s*.5+line*pow(vA.a*1.25,5.)),s);return;}
 // The streak. vCard: along, across, energy; vB.w: how the finish burns (whole part) and which shot it is (the rest).
 float x=clamp(vCard.x,.004,.996),energy=vCard.z,pattern=floor(vB.w),seed=fract(vB.w)*10.,wob=0.;
 if(pattern>.5&&pattern<1.5)wob=(h1(floor(x*16.+time*45.)+seed)-.5)*.30*energy;
 vec3 t=strip(vec2(x,vCard.y+wob*(1.-x*.5)),0.).rgb;t*=t;float pulse=1.;
 if(pattern>1.5&&pattern<2.5)pulse=1.+.30*sin(x*38.-time*85.+seed)*energy;else if(pattern>3.5&&pattern<4.5)pulse=1.+.25*sin(x*26.-time*32.)*energy;
 float glint=(pattern>2.5&&pattern<3.5)||pattern>4.5?step(.88,h1(floor(x*34.)+floor(time*28.)+seed))*t.g*energy:0.,head=exp(-(1.-x)*24.)*exp(-y*y*13.),halo=exp(-y*y*6.)*x*x;
 vec3 c=vec3(1.,.97,.90)*(t.r*1.35+head*.9+glint)+vA.rgb*(t.g*1.05*pulse+head*.8)+vB.rgb*(halo*.34+t.g*.35);
 float on=vA.a*smoothstep(0.,.42,x)*(1.-smoothstep(.97,1.,x+.02*y*y));gl_FragColor=vec4(c*on,clamp(t.r*.85+t.g*.30+head*.6,0.,1.)*on);}`;
// A mark darkens what is there through its cover, lightens it by the light of the place, and glows while it is hot.
const MARK_VS=`precision highp float;attribute vec3 position;attribute vec4 card,ca;uniform mat4 viewProjection;uniform vec3 eye;varying vec4 vCard,vA;varying float vFar;
void main(){vCard=card;vA=ca;gl_Position=viewProjection*vec4(position,1.);vec3 e=eye-position;float d=length(e);vFar=1.-smoothstep(22.,46.,d);vec4 n=viewProjection*vec4(position+e*min(.4,(.012+.0016*d)/d*2.),1.);gl_Position.z=n.z/n.w*gl_Position.w;}`;
const MARK_FS=`precision highp float;varying vec4 vCard,vA;varying float vFar;uniform sampler2D marks;uniform float time;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);vec4 h=fract(sin(vec4(0.,1.,57.,58.)+i.x+i.y*57.)*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){vec2 p=clamp(vCard.xy,.02,.98);
 // Blood: a pool with torn edges and drops flung round it. vCard.z after the 20 is its seed.
 if(vCard.z>19.5){float k=vCard.z,go=time-vCard.w;if(go<0.)discard;vec2 q=vCard.xy*2.-1.;float r=length(q),w=n2(q*3.+k*7.)*.6+n2(q*8.+k*3.)*.4,pool=smoothstep(.02,.10,.50*min(1.,.55+go*2.)-r+(w-.5)*.55),cell=n2(q*13.+k*11.),drop=smoothstep(.80,.86,cell)*(1.-smoothstep(.55,.95,r))*step(.2,go+r*.1),a=max(pool,drop*.9)*vFar*vA.a;
  if(a<.01)discard;gl_FragColor=vec4(vA.rgb*(.55+.9*w)*a,a*.93);return;}
 float i=floor(vCard.z+.5),m=texture2D(marks,vec2((mod(i,4.)+p.x)/4.,1.-(floor(i/4.)+1.-p.y)/2.)).r*2.,dark=max(0.,.99-m)*vFar,lite=max(0.,m-1.01)*vFar;vec3 c=vA.rgb*lite;
 float age=time-vCard.w;if(age<0.)discard;if(vA.a>0.&&age<1.4){float r=length(vCard.xy*2.-1.),k=vA.a*exp(-age*(vA.a<.6?11.:3.6)),h=exp(-pow((r-.26)/.15,2.))*k;c+=vec3(1.,.42*k+.12,.55*k*k*k)*h*1.5;}
 if(dark+max(c.r,c.b)<.004)discard;gl_FragColor=vec4(c,dark);}`;
return {ROW,TRAIL,TRAIL_LIFE,DRAWN,ALBEDO,MARK,QUADS,MAX_MARKS,tier,plan,frame,room,VS,FS,MARK_VS,MARK_FS};
})();
modules['combat300.js']=(()=>{
 // 3.1 gunplay: learnable recoil that settles back, hip-fire bloom, range falloff, and squad AI helpers.
 // Pure game math: no renderer, no DOM. Angles are radians, distances metres.
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // [full damage until, minimum reached at, minimum multiplier]
 const FALLOFF={ar:[24,48,.74],smg:[11,26,.66],pistol:[13,28,.68],lmg:[28,55,.78],shotgun:[8,28,.3],sniper:[1e3,1e3+1,1]};
 function falloff(cat,d){const f=FALLOFF[cat]||FALLOFF.ar;if(!(d>f[0]))return 1;if(d>=f[1])return f[2];return 1-(1-f[2])*(d-f[0])/(f[1]-f[0]);}
 function hash(id){let h=2166136261;for(const ch of String(id||'w'))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
 function create(){return {n:0,idle:9,debt:0,side:0,back:0,bloom:0,kp:0,ky:0};}
 function reset(s){s.n=0;s.idle=9;s.debt=s.side=s.back=0;s.bloom=0;s.kp=0;s.ky=0;}
 // How a held trigger climbs, by kind of gun: [first round, level it settles at, rounds until it has half settled,
 // rounds of one swing from side to side]. Straight up first, then across: the same every time, so it can be learned.
 const SPRAY={ar:[1.15,.55,3.6,18],smg:[1.06,.6,3.6,11],lmg:[1.3,.54,3.2,26]};
 function shot(s,w,{aim=false,crouch=1,rand=Math.random}={}){
  const h=hash(w.id),dir=h%2?1:-1,phase=((h>>>4)%628)/100,n=s.n,[first,level,half,swing]=SPRAY[/^(m249|minigun)$/.test(w.id)?'lmg':w.cat]||SPRAY.ar,cam=clamp((w.rv||.012)*.72,.0045,.028);
  const climb=w.auto?level+(first-level)/(1+(n/half)**2):({sniper:1.4,shotgun:1.15,pistol:.9}[w.cat]||(n===0?.55:1))*(1+Math.min(n,10)*.045);
  const pitch=cam*climb*(aim?.86:1)*crouch*(w.auto?.36:.8);
  const over=clamp((n-1)/5,0,1),drift=w.auto?dir*over*(.22+.95*Math.sin((n-2)*6.283/(swing*(.88+phase*.04)))):Math.sin(n*.55+phase)*.8+dir*.35*Math.min(1,n/6);
  const yaw=(w.rh||.005)*(drift+(rand()-.5)*(w.auto?.32:.5))*(aim?.9:1.6)*crouch*(w.auto?.4:.7);
  // Settling waits for a gap longer than the weapon's own cycle, so a held trigger climbs instead of cancelling itself out.
  s.wait=w.auto?Math.max(.08,75/(w.rpm||900)):.08;s.n++;s.idle=0;s.kp+=pitch;s.ky+=yaw;s.bloom=Math.min(1,s.bloom+(aim?.06:.14));
  return {pitch,yaw};
 }
 // The kick reaches the view over a few frames, a shove instead of a jump cut; the total is unchanged.
 // Only climb that has reached the view is owed back by recover().
 function kick(s,dt){const k=1-Math.exp(-32*dt),pitch=s.kp*k,yaw=s.ky*k;s.kp-=pitch;s.ky-=yaw;s.debt=Math.min(.5,s.debt+pitch);s.side=clamp(s.side+yaw,-.2,.2);return {pitch,yaw};}
 // Scoped aim drifts like a breathing shooter. Holding the breath steadies it for up to four seconds.
 function sway(s,dt,{mul=1,hold=false,speed=0,low=false}={}){
  s.t=(s.t||0)+dt;s.air??=1;if(!hold)s.spent=false;const steady=hold&&!s.spent&&s.air>0;
  s.air=clamp(s.air+(steady?-dt/4:dt/3),0,1);if(steady&&s.air<=0)s.spent=true;
  const want=(steady?.12:s.spent?1.7:1)*(low?.55:1)*(1+Math.min(1,speed/4))*mul;s.amp=(s.amp??want)+(want-(s.amp??want))*(1-Math.exp(-6*dt));
  const a=.0021*s.amp;return {yaw:a*(Math.sin(s.t*.83)+.35*Math.sin(s.t*2.1+1)),pitch:a*(.8*Math.sin(s.t*1.66+.6)+.3*Math.sin(s.t*2.9))};}
 // Where pellet i of n leaves, inside a circle of radius 1: thick in the middle, thin and uneven at the edge, never the same twice.
 function pellet(i,n,turn,rand=Math.random){const a=turn+i*2.39996+(rand()-.5)*1.2,r=Math.pow((i+rand())/n,.7);return [Math.cos(a)*r,Math.sin(a)*r];}
 // Spread multiplier for the next shot: hip fire blooms with sustained fire, movement and jumping.
 function spread(s,aim,speed=0,air=false){const move=Math.min(1,speed/6);return aim?(1+s.bloom*.25+move*.15+(air?.6:0)):(1+s.bloom*.9+move*.6+(air?.8:0));}
 // Returns how far (radians) to lower the view this frame: the climb settles back once the trigger rests. s.back: the same, sideways.
 function recover(s,dt){s.back=0;s.idle+=dt;if(s.idle>.22)s.n=0;if(s.idle>.1)s.bloom=Math.max(0,s.bloom-dt*2.6);if(s.idle<(s.wait||.08)||s.debt<=0&&!s.side)return 0;
  const ease=Math.min(1,(s.idle-(s.wait||.08))/.16+.15),part=1-Math.exp(-7.5*ease*dt),step=.02*ease*dt,r=Math.min(s.debt,s.debt*part+step);
  s.debt-=r;s.back=Math.sign(s.side)*Math.min(Math.abs(s.side),Math.abs(s.side)*part+step);s.side-=s.back;return r;}
 // Pulling against the kick pays it off, so recovery never overshoots the target.
 function look(s,down,turn=0){if(down>0)s.debt=Math.max(0,s.debt-down);if(turn*s.side<0)s.side=Math.abs(turn)<Math.abs(s.side)?s.side+turn:0;}
 // Bots: damage from their own weapon, with the same falloff the player gets.
 function botDamage(w,d){return clamp((w?.dmg||28)*.34,6,12.5)*falloff(w?.cat,d);}
 // Accuracy settles in while a bot keeps its sights on one target.
 function trackAim(t){return .5+.5*Math.min(1,Math.max(0,t)/1.1);}
 // Moving targets are harder to hit: sprinting, sliding and jumping all help the player.
 function evade(speed=0,air=false,mode=''){return Math.min(.12,speed*.012)+(air?.08:0)+(mode==='slide'?.10:mode==='dive'?.12:mode==='prone'?.05:0);}
 // A spot behind solid cover, on the far side from the threat, that the threat cannot see at crouch height.
 // The hiding places of a map, found once: against every wall and box, at its ends and its middle. `safe` has a bit for each of the
 // eight ways an enemy can be where the spot hides a crouched body and still has a way to shoot past.
 const WAYS396=Array.from({length:8},(_,k)=>[Math.sin(k*Math.PI/4),Math.cos(k*Math.PI/4)]);
 function coverSpots(objects,blocked,sight,clear,reachable){
  const out=[],tried=[],along=h=>h>1.3?[h-.35,.35-h,0]:[0];
  const add=(x,z)=>{
   if(blocked(x,z,0,.42,1.7)||tried.some(o=>Math.abs(o[0]-x)<.8&&Math.abs(o[1]-z)<.8))return;tried.push([x,z]);
   let safe=0,open=0;WAYS396.forEach(([dx,dz],k)=>{
    if(sight({x:x+dx*2.6,y:1.5,z:z+dz*2.6},{x,y:1,z})){open++;return;}
    if(peekPoint([x,z],{x:x+dx*7,y:1.5,z:z+dz*7},sight,blocked,clear))safe|=1<<k;});
   // Open on some side or it is a closet; and it must join the paths the bots walk.
   if(safe&&open>1&&reachable(x,z))out.push({x,z,safe});
  };
  for(const o of objects||[]){
   if(!(o.h>=.95)||(o.y||0)>.3||Math.max(o.w,o.d)<.8)continue;
   for(const s of [-1,1]){if(o.w>=.8)for(const k of along(o.w/2))add(o.x+k,o.z+s*(o.d/2+.7));if(o.d>=.8)for(const k of along(o.d/2))add(o.x+s*(o.w/2+.7),o.z+k);}
  }
  return out;
 }
 const wayTo=(x,z,t)=>Math.round(Math.atan2(t.x-x,t.z-z)/(Math.PI/4))&7;
 // The best of them against this threat: near, not towards the enemy, not where a team mate already is.
 function coverPoint(spots,p,threat,sight,range=14,taken=[]){
  const near=[],now=Math.hypot(p.x-threat.x,p.z-threat.z);
  for(const o of spots){const d=Math.hypot(o.x-p.x,o.z-p.z);if(d>range||!(o.safe>>wayTo(o.x,o.z,threat)&1)||taken.some(t=>Math.hypot(t[0]-o.x,t[1]-o.z)<1.6))continue;
   const away=Math.hypot(o.x-threat.x,o.z-threat.z);near.push([d+Math.max(0,now-away)*.7+(away<6?12:0),o.x,o.z]);}
  near.sort((a,b)=>a[0]-b[0]);
  for(const [,x,z] of near.slice(0,10))if(!sight(threat,{x,y:1,z}))return [x,z];
  return null;
 }
 // Where to shoot from out of that cover: standing up behind something low, else a step to the side. null when it is blind.
 function peekPoint([x,z],threat,sight,blocked,clear){
  const d=Math.hypot(threat.x-x,threat.z-z)||1,sx=-(threat.z-z)/d,sz=(threat.x-x)/d;
  for(const k of [0,.8,-.8,1.4,-1.4,2,-2]){const X=x+sx*k,Z=z+sz*k;if(!blocked(X,Z,0,.42,1.7)&&(!k||clear(x,z,X,Z,.42))&&sight({x:X,y:1.42,z:Z},{x:threat.x,y:threat.y-.35,z:threat.z}))return [X,Z];}
  return null;
 }
 // Half the squad swings wide to come at the last known position from the side.
 function flank(last,p,i,side,blocked){if(i%2===0)return last;let dx=last[0]-p.x,dz=last[1]-p.z;const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;const x=last[0]-dz*6*(side||1),z=last[1]+dx*6*(side||1);return blocked(x,z,0,.42,1.7)?last:[x,z];}
 return {FALLOFF,falloff,create,reset,shot,kick,sway,pellet,spread,recover,look,botDamage,trackAim,evade,coverSpots,coverPoint,peekPoint,flank};
})();
modules['war402.js']=(()=>{
// The war round B-Day: fires, smoke columns that stand in the world, ash and embers in the air, guns, tracers, searchlights and
// bombers in the sky. Each kind is one mesh and one draw call, moved on the GPU. fires: [x, y, z, width, height of its smoke or 0].
const HEAD=`precision highp float;attribute vec3 position;attribute vec2 uv,uv2;uniform mat4 viewProjection;uniform vec3 eye;uniform float time;varying vec2 vUV,vK;`;
const FACE=`vec2 d=normalize(eye.xz-position.xz+vec2(1e-4));vec3 r=vec3(d.y,0.,-d.x);`;
const NOISE=`float h(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x*7.3);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}`;
const SH={
 // The flames are a simulated fire (tools/fire_v417), 48 pictures that loop; each fire starts elsewhere in it, some mirrored.
 // Channels: R light, G heat, B soot.
 fire:[HEAD+`void main(){vUV=vec2(uv2.y>.5?1.-uv.x:uv.x,uv.y);vK=uv2;${FACE}vec3 p=position+r*(uv.x-.5)*uv2.x*2.1+vec3(0.,uv.y*uv2.x*3.15-.12,0.);p.xz+=d*uv2.x*.25;gl_Position=viewProjection*vec4(p,1.);}`,
  `precision highp float;varying vec2 vUV,vK;uniform float time;uniform sampler2D fire;
vec3 pic(float i){i=mod(i,48.);vec2 q=clamp(vUV,.006,.994);return texture2D(fire,vec2((mod(i,8.)+q.x)/8.,1.-(floor(i/8.)+1.-q.y)/6.)).rgb;}
void main(){float t=time*(19.+4.*vK.y)+vK.y*97.;vec3 s=mix(pic(floor(t)),pic(floor(t)+1.),fract(t))*smoothstep(0.,.05,vUV.y);float l=s.r,h=l*(.55+.6*s.g);
float R=smoothstep(.02,.55,l);vec3 c=vec3(R,R*mix(.30,.82,smoothstep(.12,.92,h)),R*mix(.03,.46,smoothstep(.55,1.1,h)));gl_FragColor=vec4(c*(.75+.35*l),clamp(l*.75+s.b*.35,0.,.9));}`],
 smoke:[HEAD+`void main(){vUV=uv;vK=vec2(uv2.y,smoothstep(2.,7.,distance(eye.xz,position.xz)));${FACE}vec3 p=position+r*(uv.x-.16)*uv2.x*.55+vec3(0.,uv.y*uv2.x,0.);gl_Position=viewProjection*vec4(p,1.);}`,
  `precision highp float;varying vec2 vUV,vK;uniform sampler2D smoke;uniform float time;float ax(float y){return .16+y*(.04+y*.43);}
vec4 climb(float d){float y=vUV.y-d;return texture2D(smoke,vec2(ax(y)+(vUV.x-ax(vUV.y))*(.034+.25*max(y,0.))/(.034+.25*vUV.y),y));}
void main(){float t=fract(time*.16+vK.x);
#ifdef LOW
vec4 s=climb((t-.5)*.0);
#else
vec4 s=mix(climb((t-.5)*.09),climb((fract(t+.5)-.5)*.09),abs(t*2.-1.));
#endif
vec3 c=s.rgb*s.rgb;c=c.r*vec3(.080,.092,.112)+c.g*vec3(.030,.035,.044)+c.b*vec3(.85,.24,.04);c=mix(c,vec3(.115,.135,.17),.08+.30*vUV.y);float k=s.a*vK.y*(1.-.45*vUV.y)*.9;gl_FragColor=vec4(sqrt(c)*k,k);}`],
 ash:[HEAD+`void main(){vUV=uv;vec3 b=vec3(26.,9.,26.),q=position*b+vec3(.7,uv2.y>.5?.55:-.32,.35)*time*(.6+uv2.x)+vec3(sin(time*.9+uv2.x*40.),0.,cos(time*.7+uv2.x*60.))*.35;vec3 p=mod(q-eye+b*.5,b)-b*.5;vec3 z=normalize(p),r=normalize(vec3(z.z,0.,-z.x)),u=cross(r,z);float s=(uv2.y>.5?.012:.018)*(.6+uv2.x);vK=vec2(uv2.y,smoothstep(13.,8.,length(p.xz))*smoothstep(.5,1.4,length(p)));gl_Position=viewProjection*vec4(eye+p+(r*(uv.x-.5)*(1.+sin(time*3.+uv2.x*50.)*.5)+u*(uv.y-.5))*s*2.,1.);}`,
  `precision highp float;varying vec2 vUV,vK;void main(){vec2 g=vUV*2.-1.;float a=smoothstep(1.,.35,dot(g,g))*vK.y;gl_FragColor=vK.x>.5?vec4(vec3(1.,.48,.12)*a,0.):vec4(vec3(.36,.33,.30)*a*.75,a*.75);}`],
 // Daylight through the breaks in the cloud: long soft shafts that lean with the sun, clear where they leave the cloud and gone before the
 // ground. flip -1 draws them upside down for the picture in the river and on the wet stones, weaker the farther away.
 rays:[HEAD+`uniform float flip;varying float vS;void main(){vUV=uv;vec3 d=vec3(.42,-.64,-.64),q=position+d*uv.y*125.,z=q-eye,r=normalize(cross(d,z));float far=length(cross(z,d)),w=uv2.x*(.55+.75*uv.y);
vK=vec2(smoothstep(6.,34.,far)*(.45+.55*smoothstep(-.3,.9,dot(normalize(z),-d)))*(flip<0.?exp(-far*.006)*.9:1.),uv2.y);vS=uv2.x;vec3 p=q+r*(uv.x-.5)*w;p.y=max(p.y,.3)*flip;gl_Position=viewProjection*vec4(p,1.);}`,
  `precision highp float;varying vec2 vUV,vK;varying float vS;uniform float time;${NOISE}void main(){float g=abs(vUV.x*2.-1.),s=vK.y*57.,t=time*.05;

#ifdef LOW
float a=(1.-g*g)*(.62+.38*sin(vUV.x*vS*1.1+s+t))*smoothstep(0.,.34,vUV.y)*(1.-vUV.y)*(1.-vUV.y)*vK.x*.62;
#else
float a=(1.-g*g);a*=a*(.35+.65*n(vec2(vUV.x*vS*.42+s,t+s))+.35*n(vec2(vUV.x*vS*1.3-s,t*1.7)));
a*=smoothstep(0.,.34,vUV.y-.10*n(vec2(vUV.x*vS*.3+s,2.)))*exp(-vUV.y*1.7)*smoothstep(1.,.45,vUV.y)*vK.x*.95;
#endif
gl_FragColor=vec4(vec3(1.,.90,.76)*a,0.);}`],
 sky:[HEAD+`uniform vec4 burst;void main(){vUV=uv;vK=uv2;vec3 p;float R=100.;if(uv2.x<.5){float s=sin(burst.x),c=cos(burst.x);vec2 q=vec2((uv.x-.5)*46.,(uv.y-.36)*26.);p=vec3(c*q.x-s*R,q.y,-s*q.x-c*R);vK.y=burst.y;}
else if(uv2.x>2.5){float i=uv2.y,g=floor(i/6.),k=mod(i,6.),w=time*(.030+g*.007)+g*2.4+k*.045+mod(k,2.)*.02,e=.46+g*.10+mod(k*.37,.09);vec3 o=vec3(-sin(w)*cos(e),sin(e),-cos(w)*cos(e)),a=vec3(-cos(w),0.,sin(w)),u=cross(a,o);p=o*R+a*(uv.x-.5)*8.+u*(uv.y-.5)*5.2;vK.y=.8;}
else if(uv2.x>1.5){float i=uv2.y,w=i*2.1+1.15,t=sin(time*(.17+i*.045)+i*2.)*.55;vec3 o=vec3(-sin(w)*R,-3.,-cos(w)*R),a=vec3(-cos(w),0.,sin(w)),d=a*sin(t)+vec3(0.,cos(t),0.),q=a*cos(t)-vec3(0.,sin(t),0.);p=o+d*uv.y*115.+q*(uv.x-.5)*(1.6+uv.y*15.);vK.y=1.;}
else{float a=(burst.z-uv2.y*.16)/1.9,x=(uv.x-.5)*.035,m=clamp(a+x,0.,1.),y=2.+m*34.-m*m*21.,w=burst.w+(m-.5)*(.62+uv2.y*.03);p=vec3(-sin(w)*R,y+(uv.y-.5)*.22,-cos(w)*R);vK.y=a>0.&&a<1.?1.-a*.6:0.;}
gl_Position=viewProjection*vec4(eye+p,1.);gl_Position.z=gl_Position.w*.99998;}`,
  `precision highp float;varying vec2 vUV,vK;float e(vec2 p,vec2 r){return smoothstep(1.,.72,dot(p/r,p/r));}
// Four engines, wings and tail from below, dark against the cloud.
float bomber(vec2 p){float w=e(p-vec2(.04+abs(p.y)*.10,0.),vec2(.17,.98)),q=abs(p.y);return max(max(e(p,vec2(.92,.085)),w),max(e(p+vec2(.74,0.),vec2(.10,.36)),max(e(vec2(p.x-.16,q-.30),vec2(.17,.06)),e(vec2(p.x-.12,q-.58),vec2(.15,.05)))));}
void main(){vec2 g=vUV*2.-1.;if(vK.x>2.5){float a=bomber(g)*vK.y;gl_FragColor=vec4(vec3(.085,.10,.125)*a,a);return;}
if(vK.x>1.5){float w=1.-abs(g.x);gl_FragColor=vec4(vec3(.62,.76,.92)*w*w*(.05+.30*exp(-vUV.y*3.2))*smoothstep(1.,.55,vUV.y),0.);return;}
float r=max(0.,1.-dot(g,g));vec3 c=vK.x<.5?vec3(1.,.66,.34)*r*r*vK.y*.6:vec3(1.,.42,.16)*(1.-g.y*g.y)*vK.y;gl_FragColor=vec4(c,0.);}`]};
// Corner quads: [centre, k1, k2] four times over.
function quads(list){const d={positions:[],uvs:[],uvs2:[],indices:[]};for(const [x,y,z,a,b] of list){const n=d.positions.length/3;for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){d.positions.push(x,y,z);d.uvs.push(u,v);d.uvs2.push(a,b);}d.indices.push(n,n+1,n+2,n,n+2,n+3);}return d;}
const rnd=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x);};
// Where the guns stand (view yaw) and how far away they sound.
const horizon={sink:0};// how far the horizon lies below someone in a plane
const GUNS=[[.5,55],[2.2,70],[3.7,48],[5.3,80]];
function start(B,scene,fires,{low=false,still=()=>false,boom=()=>{}}={}){
 let clock=0,next=3,flash=0,tracers=-1,gun=GUNS[0],aim=1.1,raid=5;const time={};
 const make=(name,list,kind,order)=>{if(!list.length)return null;const mesh=new B.Mesh('war '+name,scene);Object.assign(new B.VertexData(),quads(list)).applyToMesh(mesh);mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.alphaIndex=order;mesh.doNotSyncBoundingInfo=true;
  const m=mesh.material=new B.ShaderMaterial('war '+name,scene,{vertexSource:SH[kind][0],fragmentSource:SH[kind][1]},{attributes:['position','uv','uv2'],uniforms:['viewProjection','eye','time','burst','flip'],samplers:['smoke','fire'],defines:low?['#define LOW']:[],needAlphaBlending:true});
  m.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;m.backFaceCulling=false;m.disableDepthWrite=true;
  m.onBindObservable.add(()=>{const fx=m.getEffect(),c=scene.activeCamera,p=c.globalPosition||c.position;fx.setFloat('time',clock);fx.setFloat3('eye',p.x,p.y-(kind==='sky'?horizon.sink:0),p.z);if(kind==='sky')fx.setFloat4('burst',gun[0],flash,tracers,aim);if(kind==='rays')fx.setFloat('flip',name==='rays'?1:-1);});return mesh;};
 const smoke=make('smoke columns',fires.filter(f=>f[4]&&(!low||f[4]>12)).map(([x,y,z,s,h],i)=>[x,y+s*.7,z,h,rnd(i)]),'smoke',1);
 if(smoke){const t=new B.Texture('assets/textures/war_smoke_v341.webp',scene);t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;smoke.material.setTexture('smoke',t);}
 const flames=make('fire smoke',fires.map(([x,y,z,s],i)=>[x,y,z,s,rnd(i+9)]),'fire',2);
 if(flames){const t=new B.Texture('assets/textures/war_fire_v417'+(low?'_low':'')+'.webp',scene);t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;flames.material.setTexture('fire',t);}
 const ash=make('ash smoke',Array.from({length:low?60:220},(_,i)=>[rnd(i),rnd(i+500),rnd(i+900),rnd(i+77),i%4?0:1]),'ash',3);
 const sky=make('sky flash',[[0,0,0,0,0],...[0,1,2,3,4,5].map(i=>[0,0,0,1,i]),...[0,1,2].map(i=>[0,0,0,2,i]),...Array.from({length:low?6:12},(_,i)=>[0,0,0,3,i])],'sky',0);
 const breaks=[[-70,86,30,17,.1],[36,86,78,18,.5],[-20,84,96,20,.6],[-58,94,-44,14,.9],[14,90,44,11,.8],[-38,92,58,12,.35],[-96,88,-8,20,.2],[4,88,8,9,.45]].slice(0,low?3:8);make('rays',breaks,'rays',0);
 const pool=scene.customRenderTargets.find(t=>t.name==='bday mirror');if(pool){const m=make('rays mirrored',breaks,'rays',0);m.isVisible=false;pool.renderList.push(m);pool.onBeforeBindObservable.add(()=>{m.isVisible=true;});pool.onAfterUnbindObservable.add(()=>{m.isVisible=false;});}
 return {advance(dt){clock+=dt;const calm=still();ash?.setEnabled(!calm);sky?.setEnabled(!calm);flash*=Math.exp(-dt*7);if(flash<.004)flash=0;if(tracers>=0&&(tracers+=dt)>3)tracers=-1;
   if((next-=dt)<=0){next=2.5+Math.random()*6;gun=GUNS[Math.floor(Math.random()*GUNS.length)];flash=.55+Math.random()*.45;boom(-Math.sin(gun[0])*gun[1],-Math.cos(gun[0])*gun[1]);}
   if((raid-=dt)<=0){raid=6+Math.random()*7;tracers=0;aim=Math.random()*6.283;}},report:()=>({fires:fires.length,flash,tracers})};}
return {start,quads,SH,GUNS,horizon};
})();
modules['warsmoke341.js']=(()=>{
// Columns of oil-fire smoke on the horizon. The cards ride with the camera and sit on the far plane like the sky, so they read
// as kilometres away, and all of them are one draw call. The picture (tools/war_smoke_v341) keeps sun, open sky and fire light
// apart: each map lights it in its own colours (linear). haze: horizon colour and how much of it. card: the view yaw it
// stands at, height and foot (degrees), mirrored (the picture is lit from its left), strength of the glow at the foot.
const LOOK={
 bday:{sun:[.052,.060,.074],sky:[.020,.025,.034],fire:[.95,.27,.05],haze:[.10,.125,.16,.24],cards:[[.35,40,-4,0,.46],[3.5,34,-4,1,.42],[5.75,28,-3,1,.36],[2.62,30,-3,0,.40],[1.72,20,-2,1,.30]]},
 harbor:{sun:[.010,.014,.022],sky:[.006,.009,.015],fire:[1.5,.44,.075],haze:[.010,.016,.028,.35],cards:[[1.2,36,-4,0,.42],[4.25,28,-3,1,.34]]}};
const VS=`precision highp float;attribute vec3 position;attribute vec2 uv,uv2;uniform mat4 worldViewProjection;varying vec2 vUV,vCard;
void main(){vUV=uv;vCard=uv2;gl_Position=worldViewProjection*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`;
const FS=`precision highp float;varying vec2 vUV,vCard;uniform sampler2D smoke;uniform float phase;uniform vec3 sun,sky,fire;uniform vec4 haze;
// The column leans and widens as it climbs; the smoke is carried along that shape, one copy fading into the next.
float axis(float y){return .16+y*(.04+y*.43);}
vec4 climb(float d){float y=vUV.y-d;return texture2D(smoke,vec2(axis(y)+(vUV.x-axis(vUV.y))*(.034+.25*max(y,0.))/(.034+.25*vUV.y),y));}
void main(){if(vCard.y>0.){vec2 g=vUV*2.-1.;float r=max(0.,1.-dot(g,g));gl_FragColor=vec4(sqrt(fire)*r*r*vCard.y,0.);return;}
float t=fract(phase+vCard.x);vec4 s=mix(climb((t-.5)*.07),climb((fract(t+.5)-.5)*.07),abs(t*2.-1.));
vec3 c=s.rgb*s.rgb;c=mix(c.r*sun+c.g*sky+c.b*fire,haze.rgb,haze.a*(1.-.6*vUV.y));gl_FragColor=vec4(sqrt(c)*s.a,s.a);}`;
// Quads on a ring of 100 m round the eye.
function cards(list){const d={positions:[],uvs:[],uvs2:[],indices:[]},tan=a=>Math.tan(a*Math.PI/180)*100;
 const quad=(yaw,x0,x1,y0,y1,u0,u1,seed,glow)=>{const s=Math.sin(yaw),c=Math.cos(yaw),n=d.positions.length/3;for(const [x,y,u,v] of [[x0,y0,u0,0],[x1,y0,u1,0],[x1,y1,u1,1],[x0,y1,u0,1]]){d.positions.push(c*x-s*100,y,-s*x-c*100);d.uvs.push(u,v);d.uvs2.push(seed,glow);}d.indices.push(n,n+1,n+2,n,n+2,n+3);};
 list.forEach(([yaw,top,foot,flip,glow],i)=>{const y0=tan(foot),h=tan(top)-y0,w=h/2,x=flip?-w*.84:-w*.16;if(glow)quad(yaw,-h*.62,h*.62,y0-h*.2,y0+h*.36,0,1,0,glow);quad(yaw,x,x+w,y0,y0+h,flip?1:0,flip?0:1,i*.37,0);});return d;}
// start().set(on) builds it the first time it is wanted: never on the low tier.
function start(B,scene,map){let mesh=null;const look=LOOK[map]||LOOK.harbor;
 function build(){mesh=new B.Mesh('war smoke',scene);Object.assign(new B.VertexData(),cards(look.cards)).applyToMesh(mesh);mesh.infiniteDistance=true;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
  const m=mesh.material=new B.ShaderMaterial('war smoke',scene,{vertexSource:VS,fragmentSource:FS},{attributes:['position','uv','uv2'],uniforms:['worldViewProjection','phase','sun','sky','fire','haze'],samplers:['smoke'],needAlphaBlending:true});
  m.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;m.backFaceCulling=false;m.disableDepthWrite=true;const t=new B.Texture('assets/textures/war_smoke_v341.webp',scene);t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;m.setTexture('smoke',t);
  m.onBindObservable.add(()=>{const fx=m.getEffect(),now=performance.now()*.001,k=.88+.08*Math.sin(now*7.1)+.04*Math.sin(now*17.3);fx.setFloat('phase',now*.11%1);fx.setFloat3('sun',...look.sun);fx.setFloat3('sky',...look.sky);fx.setFloat3('fire',look.fire[0]*k,look.fire[1]*k,look.fire[2]*k);fx.setFloat4('haze',...look.haze);});}
 return {set(on){if(on&&!mesh)build();mesh?.setEnabled(on);}};}
return {LOOK,cards,start};
})();
modules['frag342.js']=(()=>{
// Hand grenade rules without any engine objects: the player, the bots and every client of an online match run the same fixed
// steps, so one throw lands in the same place on every screen.
const FUSE=2.6,PER_LIFE=2,SPEED=15.5,GRAVITY=13,STEP=1/120,R=.055,REACH=7.5;
function solid(w,x,y,z){if(Math.abs(x)>w.half[0]-R||Math.abs(z)>w.half[1]-R||y<-.1&&!w.inWater?.(x,z))return true;for(const o of w.nearby(x,z,R))if(y+R>o.y&&y-R<o.y+o.h&&Math.abs(x-o.x)<o.w/2+R&&Math.abs(z-o.z)<o.d/2+R)return true;return false;}
function ground(w,x,z,y){let h=w.inWater?.(x,z)?-2:0;/* down through the river */for(const r of w.ramps){const k=w.rampAt(r,x,z);if(k!==null&&y>=k-.35)h=Math.max(h,k);}return h;}
const create=(o,v)=>({x:o[0],y:o[1],z:o[2],vx:v[0],vy:v[1],vz:v[2],age:0,acc:0,hit:0,down:false,rest:false});
function sub(g,w){if(g.rest)return;g.vy-=GRAVITY*STEP;const knock=v=>{g.hit=Math.max(g.hit,Math.abs(v));};
 const x=g.x+g.vx*STEP;if(solid(w,x,g.y,g.z)){knock(g.vx);g.vx*=-.40;g.vz*=.78;}else g.x=x;
 const z=g.z+g.vz*STEP;if(solid(w,g.x,g.y,z)){knock(g.vz);g.vz*=-.40;g.vx*=.78;}else g.z=z;
 const y=g.y+g.vy*STEP,floor=ground(w,g.x,g.z,g.y)+R;g.down=false;
 if(y>floor&&!solid(w,g.x,y,g.z)){g.y=y;return;}
 if(y<=floor)g.y=floor;if(g.vy>0){g.vy*=-.3;return;}
 if(g.vy<-.9){knock(g.vy);g.vy*=-.36;g.vx*=.64;g.vz*=.64;return;}
 g.down=true;g.vy=0;const k=Math.exp(-3.2*STEP);g.vx*=k;g.vz*=k;g.rest=Math.hypot(g.vx,g.vz)<.12;}
// Moves the grenade on; true once the fuse has burnt down. g.hit is the hardest knock of this call, for the sound.
function step(g,dt,w){g.hit=0;g.acc+=dt;while(g.acc>=STEP&&g.age<FUSE){g.acc-=STEP;g.age+=STEP;sub(g,w);}return g.age>=FUSE;}
// A throw along the view, a little above it, with some of the runner's speed in it.
function toss(dir,vx=0,vz=0){return [dir[0]*SPEED+vx*.5,dir[1]*SPEED+2.6,dir[2]*SPEED+vz*.5];}
// The throw that comes down at `to`, at a high but natural angle; null when it is out of an arm's reach.
function lob(from,to,angle=.72){const dx=to[0]-from[0],dz=to[2]-from[2],d=Math.hypot(dx,dz),c=Math.cos(angle),drop=d*Math.tan(angle)+from[1]-to[1];if(d<1||drop<=0)return null;const s=Math.sqrt(GRAVITY*d*d/(2*c*c*drop));return s>SPEED*1.1?null:[dx/d*c*s,Math.sin(angle)*s,dz/d*c*s];}
// Where a throw ends up, for a bot that thinks before it throws.
function landing(o,v,w){const g=create(o,v);step(g,FUSE+STEP,w);return g;}
// Deadly inside 4.5 m, a scratch at the edge. Cover counts: feet, chest and head are looked at from the blast.
const damage=d=>d>=REACH?0:Math.min(150,150-(d-2.4)*24);
function harm(at,p,sight){const y=Math.max(p.y,Math.min(p.y+1.7,at.y)),d=damage(Math.hypot(at.x-p.x,at.y-y,at.z-p.z));if(!d)return 0;const eye={x:at.x,y:at.y+.2,z:at.z};let seen=0;for(const h of [.35,1,1.5])if(sight(eye,{x:p.x,y:p.y+h,z:p.z}))seen++;return seen?Math.round(d*(.5+seen/6)):0;}
return {FUSE,PER_LIFE,SPEED,STEP,R,REACH,solid,create,step,toss,lob,landing,damage,harm};
})();
modules['support357.js']=(()=>{
// What a run of kills lets a player call in, without engine objects: who earns what, where the bombs fall and where the aircraft
// are at any moment. Every client of an online match works the same path out from the same call. HOF net keeps the same steps.
const LIST=[{id:'radar',at:5,key:3,en:'RADAR',ar:'رادار',seconds:25},{id:'strike',at:10,key:4,en:'AIR STRIKE',ar:'ضربة جوية',seconds:4.6},{id:'heli',at:20,key:5,en:'GUNSHIP',ar:'هليكوبتر',seconds:28}];
const JET={over:2,height:38,speed:95},BOMB={count:5,space:6,after:.45,gap:.13,fall:.95},HELI={r:24,y:20,turn:.42,ramp:3,shots:6,rate:.085,rest:1.25,damage:20,chance:.34};
const earned=n=>n>0?LIST.filter(s=>n%s.at===0):[],dir=a=>[Math.sin(a),Math.cos(a)];
// The run over the most enemies, a little ahead of where each is going; null when nobody is up.
function line(foes,half){let best=null;const P=foes.map(f=>[f.x+(f.vx||0)*1.1,f.z+(f.vz||0)*1.1]);for(const [x,z] of P)for(let i=0;i<8;i++){const a=i*Math.PI/8,[dx,dz]=dir(a);let score=0;for(const [X,Z] of P){const l=Math.abs((X-x)*dx+(Z-z)*dz),w=Math.abs((X-x)*dz-(Z-z)*dx);if(l<14&&w<5)score+=1-w/10-l/140;}if(!best||score>best.score+1e-6)best={x,z,a,score};}
 if(!best)return null;const c=(v,m)=>Math.max(-m,Math.min(m,v));return {x:c(best.x,half[0]-3),z:c(best.z,half[1]-3),a:best.a};}
// Five in a row. A bomb that would land on a roof slides sideways to open ground when there is some close by.
function bombs(c,top){const [dx,dz]=dir(c.a);return Array.from({length:BOMB.count},(_,i)=>{const l=(i-(BOMB.count-1)/2)*BOMB.space;let x=c.x+dx*l,z=c.z+dz*l,y=top(x,z);for(const w of [2,-2,4,-4]){if(y<1)break;const h=top(x+dz*w,z-dx*w);if(h<1){x+=dz*w;z-=dx*w;y=h;}}return {x,y,z,t:JET.over+BOMB.after+i*BOMB.gap};});}
function jet(c,t){const [dx,dz]=dir(c.a),l=JET.speed*(t-JET.over),up=Math.max(0,t-JET.over);return {x:c.x+dx*l,y:JET.height+up*up*5,z:c.z+dz*l,yaw:c.a,climb:Math.min(.4,up*.25)};}
// In from the sea, round the middle of the map, and away again.
function heli(c,t){const T=LIST[2].seconds,k=Math.max(0,1-t/HELI.ramp,1-(T-t)/HELI.ramp),a=c.a+HELI.turn*t,R=HELI.r+70*k*k;return {x:Math.sin(a)*R,y:HELI.y+10*k+Math.sin(t*1.3)*.4,z:Math.cos(a)*R,yaw:a+Math.PI/2,ready:k===0};}
return {LIST,JET,BOMB,HELI,earned,line,bombs,jet,heli};
})();
modules['event419.js']=(()=>{
// Air Assault, the event on B-Day, without engine objects: everyone starts in a plane of their own, whoever loses it comes down by
// parachute and fights on in the streets, and the ships and the bunkers fire rockets all the way through.
// Angles are the game's view: yaw 0 looks north (-z), the direction is (-sin yaw, sin pitch, -cos yaw).
const PLANE={hp:320,cruise:26,fast:35,slow:18,glide:22,yawRate:1.0,pitchRate:.8,dmg:9,rpm:660,range:190,cone:.32,reach:2.9,points:2};
const AIR={intro:7,end:150,late:125,wide:[124,92],low:33,high:84,fall:6.2,home:14,edge:31};
// Manoeuvres: t: how long, seconds; wide: how far a roll slips sideways, r: the radius of a loop. rest: until the next one. The aim never
// leaves the nose by more than lead: yaw, pitch.
const STUNT={rest:3.2,speed:30,r:12,roll:{t:.95,wide:11},loop:{t:2.55},turn:{t:1.75}},LEAD=[.42,.36];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dir=(yaw,pitch)=>{const c=Math.cos(pitch);return {x:-Math.sin(yaw)*c,y:Math.sin(pitch),z:-Math.cos(yaw)*c};};
// Side A comes in over the fleet, side B over the ridge, each team as a wedge.
function spawn(side,slot){const s=side==='A'?-1:1,row=Math.ceil(slot/2);return {x:s*(238+row*8),y:50+row*2,z:(slot%2?1:-1)*row*14,yaw:s*Math.PI/2,pitch:0,roll:0,speed:PLANE.glide,wy:0,wp:0};}
// The nose turns after the point the pilot looks at, at a limited rate, and the wings bank with the turn. throttle: -1 to 1.
function fly(f,yaw,pitch,throttle,dt){f.rest=Math.max(0,(f.rest||0)-dt);if(f.stunt&&stunting(f,dt))return f;const k=1-Math.exp(-dt*5),t=clamp(throttle,-1,1);
 f.wy+=(clamp(wrap(yaw-f.yaw)*2.3,-PLANE.yawRate,PLANE.yawRate)-f.wy)*k;f.wp+=(clamp((clamp(pitch,-1.2,1.2)-f.pitch)*2.3,-PLANE.pitchRate,PLANE.pitchRate)-f.wp)*k;
 f.yaw=wrap(f.yaw+f.wy*dt);f.pitch+=f.wp*dt;f.roll+=(clamp(f.wy*1.15,-1.1,1.1)-f.roll)*(1-Math.exp(-dt*3.6));
 f.speed+=(PLANE.cruise+t*(t>0?PLANE.fast-PLANE.cruise:PLANE.cruise-PLANE.slow)-Math.sin(f.pitch)*6-f.speed)*(1-Math.exp(-dt*1.2));return glide(f,dt);}
const nose=f=>dir(f.yaw,f.pitch+(f.over||0));
function glide(f,dt){const d=nose(f);f.x+=d.x*f.speed*dt;f.y+=d.y*f.speed*dt;f.z+=d.z*f.speed*dt;return f;}
// roll: a barrel roll that slips to one side, side 1 is right; the nose still follows the aim. loop: all the way round, whoever is behind
// shoots past. turn: half a loop and a half roll, back the way it came. Both go up when there is sky above, otherwise down.
// f.over: how far the nose has gone over, f.spin: how far the plane has turned about it, on top of pitch and roll. False: not now.
function stunt(f,kind,side=1){if(f.stunt||f.rest>0)return false;f.stunt={kind,t:0,side:kind==='roll'?side:f.y+2*STUNT.r<=AIR.high+2?1:-1};return true;}
const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
function stunting(f,dt){const s=f.stunt,T=STUNT[s.kind].t;s.t+=dt;const u=s.t/T;
 if(s.kind==='roll'){if(u>=1){f.stunt=null;f.spin=0;f.rest=STUNT.rest;return false;}f.spin=-s.side*2*Math.PI*ease(u);const v=STUNT.roll.wide*Math.PI/2/T*Math.sin(Math.PI*u)*s.side*dt;f.x+=Math.cos(f.yaw)*v;f.z-=Math.sin(f.yaw)*v;f.y+=4*Math.cos(Math.PI*2*u)*dt;return false;}
 const back=s.kind==='turn',k=1-Math.exp(-dt*6);f.pitch-=f.pitch*k;f.roll-=f.roll*k;f.wy=f.wp=0;f.speed+=(STUNT.speed-f.speed)*k;
 f.over=s.side*(back?Math.PI*Math.min(1,u/.8):Math.PI*2*Math.min(1,u));f.spin=back?Math.PI*ease((u-.55)/.45):0;glide(f,dt);
 if(u>=1){if(back)f.yaw=wrap(f.yaw+Math.PI);f.over=f.spin=f.pitch=f.roll=0;f.stunt=null;f.rest=STUNT.rest;}return true;}
const evading=f=>!!(f.over||f.spin);
// Your aim: the nose follows it, so it may lead by an arm's length and no more.
function lead(f,a){a.yaw=wrap(f.yaw+clamp(wrap(a.yaw-f.yaw),-LEAD[0],LEAD[0]));a.pitch=f.pitch+clamp(a.pitch-f.pitch,-LEAD[1],LEAD[1]);}
// The edges are soft: towards the ground and the clouds the aim levels out, past the sides it comes round to the middle. True while turning back.
function keep(f,a,dt){a.pitch=clamp(a.pitch,-1.1*clamp((f.y-AIR.low)/24,-.4,1),1.1*clamp((AIR.high-f.y)/20,-.4,1));
 const home=wrap(Math.atan2(f.x,f.z)-a.yaw);if(Math.max(Math.abs(f.x)-AIR.wide[0],Math.abs(f.z)-AIR.wide[1])<=0||Math.abs(home)<.8)return false;a.yaw=wrap(a.yaw+Math.sign(home)*1.5*dt);return true;}
// Where the guns point: at the crosshair, as far as they reach from the nose.
function guns(f,yaw,pitch){const n=nose(f),a=dir(yaw,pitch),off=Math.acos(clamp(n.x*a.x+n.y*a.y+n.z*a.z,-1,1));if(off<=PLANE.cone)return a;
 const k=PLANE.cone/off,d={x:n.x+(a.x-n.x)*k,y:n.y+(a.y-n.y)*k,z:n.z+(a.z-n.z)*k},l=Math.hypot(d.x,d.y,d.z);return {x:d.x/l,y:d.y/l,z:d.z/l};}
// The first of `list` the line from o along d meets; a plane is a generous ball, more so far away. s: how far, off: how wide.
function sight(o,d,list,reach=PLANE.reach){let best=null;for(const t of list){const x=t.x-o.x,y=t.y-o.y,z=t.z-o.z,s=x*d.x+y*d.y+z*d.z;if(s<4||s>PLANE.range)continue;const off=Math.sqrt(Math.max(0,x*x+y*y+z*z-s*s));if(off<reach+s*.012&&(!best||s<best.s))best={t,s,off};}return best;}
// A bot at the stick. s: its own memory; foe: the plane it hunts, or null. Gives the aim, whether to shoot, and a manoeuvre when it is hit.
function pilot(s,f,foe,dt,rand=Math.random){let stunt='';s.brk=(s.brk||0)-dt;s.look=(s.look||0)-dt;
 if(foe){const x=foe.x-f.x,y=foe.y-f.y,z=foe.z-f.z,h=Math.hypot(x,z),d=Math.hypot(h,y),to=Math.atan2(-x,-z);
  if(s.brk<=0){if(d<30||s.hit){s.brk=1.6+rand()*1.4;s.yaw=to+(rand()<.5?-1:1)*(.8+rand()*.6);s.pitch=(rand()-.45)*.6;if(s.hit&&rand()<.6)stunt=rand()<.6?'roll':x*-Math.sin(f.yaw)-z*Math.cos(f.yaw)<0?'turn':'loop';s.hit=false;}
   else{const lead=d/160;s.yaw=Math.atan2(-(x+(foe.vx||0)*lead),-(z+(foe.vz||0)*lead));s.pitch=Math.atan2(y,h);const n=dir(f.yaw,f.pitch);return {yaw:s.yaw,pitch:s.pitch,throttle:d>90?.7:0,fire:d<135&&(n.x*x+n.y*y+n.z*z)/d>.985,d};}}}
 else if(s.look<=0){s.look=2+rand()*3;s.yaw=f.yaw+(rand()-.5)*2.4;s.pitch=(rand()-.5)*.4;}
 return {yaw:s.yaw??f.yaw,pitch:s.pitch||0,throttle:.1,fire:false,d:0,stunt};}
// Out of the plane: a moment of free fall, then the canopy opens and brakes it. Down to the streets on the own side of the map, side A in
// the west and side B in the east, wherever the plane was. spots: open ground as [x, z]; o.mark: the place kept for this pilot, so a team
// does not land in one heap; sx, sz: the pilot's steering, up to a few steps round. floor(x, z, y) is the ground. True once down.
const homes=(spots,side)=>spots.filter(p=>{const x=side==='A'?-p[0]:p[0];return x>=AIR.home&&x<=AIR.edge;});
const nearest=(spots,x,z)=>{let near=1e9,best=null;for(const p of spots){const d=Math.hypot(p[0]-x,p[1]-z);if(d<near){near=d;best=p;}}return best;};
// Places for `of` people: lanes from north to south, front and back by turns.
function mark(spots,side,slot,of=5){const z=spots.map(p=>p[1]),lo=Math.min(...z),hi=Math.max(...z),lane=(slot*2+1)%of;return nearest(spots,(side==='A'?-1:1)*(AIR.home+(slot%2?.78:.3)*(AIR.edge-AIR.home)),lo+(lane+.5)/of*(hi-lo));}
const opened=t=>clamp((t-.85)/.8,0,1);
function descend(o,spots,sx,sz,floor,dt){o.look=(o.look||0)-dt;o.t=(o.t||0)+dt;const open=opened(o.t),steer=Math.hypot(sx,sz)>.15;if(steer)o.free=true;
 if(!o.to||o.look<=0){o.look=.25;o.to=o.free||!o.mark?nearest(spots,o.x+sx*7,o.z+sz*7):o.mark;}
 const x=o.to[0]-o.x,z=o.to[1]-o.z,d=Math.hypot(x,z),v=Math.min(24,d*1.3)*open,k=1-Math.exp(-dt*(.6+1.6*open));o.vx=(o.vx||0)+(x/(d||1)*v-(o.vx||0))*k;o.vz=(o.vz||0)+(z/(d||1)*v-(o.vz||0))*k;
 const y0=floor(o.x,o.z,o.y),want=open<=0?-15:d>7&&o.y<34?-.9:o.y-y0<2.6?-3.2:-AIR.fall;o.vy=(o.vy??3)+(want-(o.vy??3))*(1-Math.exp(-dt*(open>0?4.5:1.5)));
 o.x+=o.vx*dt;o.z+=o.vz*dt;o.y+=o.vy*dt;const y=floor(o.x,o.z,o.y);if(o.y>y)return false;if(d>1.2){o.y=y+.05;o.vy=0;return false;}o.y=y;return true;}
// How the canopy and the one below it hang t seconds after the jump: wide, tall: its shape while it opens; lean, roll: the swing of both.
function hang(t,seed,high){const u=t-.85,o=opened(t),e=o*o*(3-2*o),calm=clamp(high/7,0,1),puff=u>0?Math.exp(-u*1.5)*Math.sin(u*7.5):0,kick=u>0?.42*Math.exp(-u*.85)*Math.cos(u*2.5)*o:0;
 return {on:u>0,wide:.10+.90*e+.13*puff+.018*Math.sin(t*3.1+seed),tall:1.25-.25*e-.12*puff-.015*Math.sin(t*3.1+seed),lean:(kick+.075*Math.sin(t*1.25+seed))*calm,roll:(.11*Math.sin(t*.93+seed*2.1)+kick*.35)*calm};}
// How often a bot's round lands; against somebody in the middle of a manoeuvre it hardly does.
pilot.hit=(d,evading)=>(.60-d*.002)*(evading?.2:1);
// Rockets are an event, not weather: two, half a minute apart, all through the match. The seed and the clock decide everything, so every
// player sees the same ones. In the air fight they burst among the planes and on the city by turns, afterwards on the city alone.
const ROCKET={fly:3.2,first:24,every:30,pair:2,reach:13,harm:55,ground:70},SITES=[[-150,7,-42],[-185,7,18],[-140,7,66],[-215,7,-95],[50,3,-15],[47,3,12],[58,4,33],[62,4,-38],[72,4,2]];
const rnd=(a,b,c)=>{const x=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return x-Math.floor(x);};
function rocket(seed,k){const n=ROCKET.pair,j=Math.floor(k/n),i=k%n,q=c=>rnd(seed,j,c),at=ROCKET.first+j*ROCKET.every+q(6)*6+i*.7,sky=j%2===0&&at<AIR.end-8,a=q(1)*6.283,span=(sky?15:8)*(i?.5:-.5);
 return {at,sky,from:SITES[Math.floor(q(2)*SITES.length)],x:(q(3)-.5)*(sky?150:56)+Math.cos(a)*span,z:(q(4)-.5)*(sky?116:40)+Math.sin(a)*span,y:sky?40+q(5)*28:0};}
// Its place for u from 0 (fired) to 1 (there), on a high arc, and the way it points.
function path(r,u){const [x,y,z]=r.from,h=r.sky?10:46,at=u=>({x:x+(r.x-x)*u,y:y+(r.y-y)*u+h*4*u*(1-u),z:z+(r.z-z)*u}),p=at(u),q=at(u+.01);return {...p,yaw:Math.atan2(-(q.x-p.x),-(q.z-p.z)),pitch:Math.atan2(q.y-p.y,Math.hypot(q.x-p.x,q.z-p.z))};}
return {PLANE,AIR,STUNT,LEAD,ROCKET,SITES,clamp,wrap,dir,nose,spawn,fly,glide,stunt,evading,lead,keep,guns,sight,homes,mark,opened,descend,hang,pilot,rocket,path};
})();
modules['edge420.js']=(()=>{
// 4.2.0 Where B-Day ends: a faded golden line along the limit with a breath of light over it, plain when you are close, a hint from afar.
// While planes are up a tall one stands at the end of their sky. Two draws of four quads.
const VS=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;varying vec3 vP;void main(){vP=position;gl_Position=viewProjection*vec4(position,1.);}`;
const FS=`precision highp float;varying vec3 vP;uniform vec3 eye;uniform vec4 look;
void main(){float h=vP.y-look.y,d=distance(eye.xz,vP.xz),u=vP.x+vP.z,a;
 if(look.x<.5){float near=1.-smoothstep(1.5,13.,d),wide=.035+d*.0022,line=exp(-(h-.05)*(h-.05)/(wide*wide)),band=pow(.5+.5*sin((h*1.7-look.z*.35)*6.283),6.);
  a=line*.46*(1.-smoothstep(14.,70.,d))+exp(-h*1.5)*(.05+.26*near)+near*exp(-h*.45)*(.05+.13*band);a*=1.-smoothstep(3.4,4.5,h);}
 else{float near=1.-smoothstep(25.,125.,d),line=pow(.5+.5*sin((h/11.-look.z*.06)*6.283),24.),post=pow(.5+.5*cos(u/13.*6.283),60.);a=near*(.04+.16*line+.11*post)*smoothstep(0.,14.,h)*(1.-smoothstep(52.,76.,h));}
 if(a<.004)discard;gl_FragColor=vec4(vec3(1.,.80,.42)*a,a*.35);}`;
// Four walls round the middle, from y0 up.
function walls(x,z,y0,y1){const p=[],i=[];for(const [a,b,c,d] of [[-x,-z,x,-z],[x,-z,x,z],[x,z,-x,z],[-x,z,-x,-z]]){const n=p.length/3;p.push(a,y0,b,c,y0,d,c,y1,d,a,y1,b);i.push(n,n+1,n+2,n,n+2,n+3);}return {positions:p,indices:i};}
function start(B,scene,{half,wide,still,up}){const make=(name,vd,sky,y)=>{const m=new B.Mesh(name,scene);Object.assign(new B.VertexData(),vd).applyToMesh(m);const mat=m.material=new B.ShaderMaterial(name,scene,{vertexSource:VS,fragmentSource:FS},{attributes:['position'],uniforms:['viewProjection','eye','look'],needAlphaBlending:true});
  mat.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;mat.backFaceCulling=false;mat.disableDepthWrite=true;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.alphaIndex=5;m.freezeWorldMatrix();
  mat.onBindObservable.add(()=>{const e=scene.activeCamera.globalPosition,fx=mat.getEffect();fx.setFloat3('eye',e.x,e.y,e.z);fx.setFloat4('look',sky,y,still()?0:performance.now()/1000%600,0);});return m;};
 const ground=make('map edge',walls(half[0]-.2,half[1]-.2,0,4.5),0,0),sky=make('sky edge',walls(wide[0]+18,wide[1]+18,14,90),1,14);sky.setEnabled(false);scene.onBeforeRenderObservable.add(()=>{const on=up();if(sky.isEnabled()!==on)sky.setEnabled(on);});return {ground,sky};}
return {start,walls};
})();
modules['clouds419.js']=(()=>{
// 4.2.0 The clouds the planes of Air Assault fight in, as a volume (tools/event_v420/clouds.py): every ray of a small picture walks through
// it, light baked in, and the picture is laid over the world, so a cloud has a front, an inside and a far side. Mist lies low over the land
// and the sea, thinner over the city. The planes are drawn after it and fade by `through`, which walks the same volume on the processor.
const BASE=33,TALL=64,SIDE=340,N=128,H=32,FAR=340,DRIFT=1.6,THICK=.075;
const TIER={low:{w:192,n:22,near:4.8,grow:.12},medium:{w:320,n:34,near:3.2,grow:.085},high:{w:384,n:42,near:2.6,grow:.07},ultra:{w:448,n:50,near:2.2,grow:.06},epic:{w:480,n:54,near:2,grow:.056}};
const FS=`precision highp float;precision highp sampler3D;varying vec2 vUV;uniform sampler3D cloud,crumb;uniform vec3 eye,ahead,side,over;uniform vec4 walk;uniform float time;
const vec3 SUN=vec3(-.622,.462,-.632),HAZE=vec3(.40,.37,.385);
vec3 where(vec3 p){return vec3((p.x-time*${DRIFT.toFixed(1)})/${SIDE}.,p.z/${SIDE}.,(p.y-${BASE}.)/${TALL}.);}
void main(){vec2 q=vUV*2.-1.;vec3 d=normalize(ahead+side*q.x+over*q.y);float up=abs(d.y)<1e-4?1e-4:d.y,a=(${BASE}.-eye.y)/up,b=(${BASE+TALL}.-eye.y)/up,t=max(0.,min(a,b)),end=min(${FAR}.,max(a,b)),left=1.;vec3 sum=vec3(0.);
 float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),face=dot(d,SUN),rim=.55+1.5*pow(max(face,0.),6.);t+=noise*walk.y;
 for(int i=0;i<STEPS;i++){if(t>end||left<.03)break;float go=max(walk.y,t*walk.z);vec3 p=eye+d*t,w=where(p),v=texture(cloud,w).rgb;
  if(v.r<.02){t+=go*1.5;continue;}
  float near=1.-smoothstep(60.,190.,t),k=clamp((v.r-(1.-texture(crumb,p*.047+vec3(time*.006,0.,0.)).r)*(.36+.62*near)*(1.3-v.r))*1.7,0.,1.);
  if(k>.004){float gone=1.-exp(-k*go*${THICK.toFixed(3)});vec3 c=mix(vec3(.12,.135,.19),vec3(.44,.455,.52),v.b*v.b)*(.72+.28*k)+vec3(.70,.47,.30)*v.g*v.g*v.g*rim+vec3(.10,.05,.02)*(1.-smoothstep(0.,.35,w.z));
   c=mix(c,HAZE,smoothstep(50.,330.,t)*.62);sum+=c*gone*left*(1.-smoothstep(220.,330.,t));left*=1.-gone*(1.-smoothstep(220.,330.,t));}
  t+=go;}
 // The mist: a soft layer on the ground, thicker the flatter you look through it. Broken up by the clouds' own shapes.
 float g=(6.-eye.y)/min(d.y,-.0001);vec2 at=eye.xz+d.xz*g;float land=13.*max(smoothstep(45.,95.,at.x),smoothstep(45.,95.,abs(at.y))*smoothstep(-60.,-10.,at.x));g=(6.+land-eye.y)/min(d.y,-.0001);at=eye.xz+d.xz*g;
 float city=smoothstep(4.,62.,length(max(abs(at)-vec2(38.,30.),0.))),wisp=texture(cloud,vec3((at.x-time*.8)/250.,at.y/250.,.36)).r*.6+texture(cloud,vec3(at.y/170.+.3,(at.x+time*.6)/170.,.30)).r*.5;
 float m=(1.-exp(-(.16+.55*wisp)*mix(.16,1.35,city)*min(3.2,.42/max(-d.y,.05))))*smoothstep(.0,.045,-d.y)*(1.-smoothstep(250.,420.,g))*step(0.,g);
 vec3 c=mix(mix(vec3(.30,.31,.35),vec3(.52,.47,.47),.35+.5*wisp),HAZE,smoothstep(60.,300.,g)*.6);sum+=c*m*left;left*=1.-m;
 gl_FragColor=vec4(sum,1.-left)*walk.x;}`;
// Laid over the world at arm's length of thirty metres: what is nearer hides it. Four taps smooth the grain of the small picture.
const OVER=[`precision highp float;attribute vec3 position;uniform mat4 projection;varying vec2 vUV;void main(){vUV=position.xy*.5+.5;vec4 z=projection*vec4(0.,0.,-30.,1.);gl_Position=vec4(position.xy,z.z/z.w,1.);}`,
`precision highp float;varying vec2 vUV;uniform sampler2D sky;uniform vec2 dot1;void main(){gl_FragColor=.25*(texture2D(sky,vUV+dot1*vec2(.35,.75))+texture2D(sky,vUV+dot1*vec2(-.75,.35))+texture2D(sky,vUV+dot1*vec2(-.35,-.75))+texture2D(sky,vUV+dot1*vec2(.75,-.35)));if(gl_FragColor.a<.003)discard;}`];
// Three grey blocks of the picture become the three channels of the volume.
function unpack(px){const out=new Uint8Array(N*N*H*4),row=N*8;for(let s=0;s<H;s++)for(let z=0;z<N;z++)for(let x=0;x<N;x++){const o=((s*N+z)*N+x)*4,i=(((s>>3)*N+z)*row+(s&7)*N+x)*4,block=row*N*4*4;out[o]=px[i];out[o+1]=px[i+block];out[o+2]=px[i+block*2];out[o+3]=255;}return out;}
// Small round lumps that eat into the edges, repeating every 24 cells.
function crumbs(n=24){const cells=5,rnd=i=>{const x=Math.sin(i*91.7+1.3)*43758.5453;return x-Math.floor(x);},out=new Uint8Array(n*n*n);for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const p=[x,y,z].map(v=>(v+.5)/n*cells),c=p.map(Math.floor);let near=9;
  for(let k=0;k<27;k++){const q=[c[0]+k%3-1,c[1]+(k/3|0)%3-1,c[2]+(k/9|0)-1],id=q.reduce((s,v)=>s*cells+(v+cells)%cells,0)*3,d=(q[0]+rnd(id)-p[0])**2+(q[1]+rnd(id+1)-p[1])**2+(q[2]+rnd(id+2)-p[2])**2;if(d<near)near=d;}out[(z*n+y)*n+x]=255*Math.max(0,1-Math.sqrt(near));}return out;}
// How much of the light from b still arrives at a, 0 to 1. thick(x, y, z) is the volume in metres.
function through(thick,a,b,steps=12){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d=Math.hypot(x,y,z);let sum=0;for(let i=0;i<steps;i++){const k=(i+.5)/steps;sum+=thick(a.x+x*k,a.y+y*k,a.z+z*k);}return Math.exp(-sum/steps*d*THICK*.62);}
async function start(B,scene,{q='high'}={}){
 const T=TIER[q]||TIER.high,engine=scene.getEngine(),im=new Image();im.src='assets/textures/event/clouds_v420.webp';await im.decode();const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const vol=unpack(g.getImageData(0,0,cv.width,cv.height).data);cv.width=cv.height=1;
 const E=B.Engine,solid=(px,w,h,d,format)=>{const t=new B.RawTexture3D(px,w,h,d,format,scene,false,false,B.Texture.BILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=t.wrapR=B.Texture.WRAP_ADDRESSMODE;return t;},cloud=solid(vol,N,N,H,E.TEXTUREFORMAT_RGBA),crumb=solid(crumbs(),24,24,24,B.Constants.TEXTUREFORMAT_RED);cloud.wrapR=B.Texture.CLAMP_ADDRESSMODE;
 let clock=0,amount=0;const tall=()=>Math.max(64,Math.round(T.w*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth())));
 B.Effect.ShadersStore.clouds420FragmentShader=FS.replace('STEPS',T.n);const sky=new B.ProceduralTexture('event clouds',{width:T.w,height:tall()},'clouds420',scene,null,false);sky.wrapU=sky.wrapV=B.Texture.CLAMP_ADDRESSMODE;sky.setTexture('cloud',cloud);sky.setTexture('crumb',crumb);sky.isEnabled=false;
 // Every value has to be known before the shader is built, or it is never handed over.
 const aim=()=>{const c=scene.activeCamera,v=c.getViewMatrix().m,p=c.getProjectionMatrix().m,e=c.globalPosition,at=(i,k)=>new B.Vector3(v[i]*k,v[i+4]*k,v[i+8]*k),z=scene.useRightHandedSystem?-1:1;
  sky.setVector3('eye',e);sky.setVector3('side',at(0,1/p[0]));sky.setVector3('over',at(1,1/p[5]));sky.setVector3('ahead',at(2,z));sky.setFloat('time',clock);sky.setVector4('walk',new B.Vector4(amount*Math.min(1,Math.max(0,(e.y-10)/20)),T.near,T.grow,0));};aim();sky.onBeforeGenerationObservable.add(aim);
 const m=new B.Mesh('event clouds',scene);Object.assign(new B.VertexData(),{positions:[-1,-1,0,3,-1,0,-1,3,0],indices:[0,1,2]}).applyToMesh(m);m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;m.alphaIndex=4;
 const mat=m.material=new B.ShaderMaterial('event clouds',scene,{vertexSource:OVER[0],fragmentSource:OVER[1]},{attributes:['position'],uniforms:['projection','dot1'],samplers:['sky'],needAlphaBlending:true});mat.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.setTexture('sky',sky);mat.setVector2('dot1',new B.Vector2(1/T.w,1/tall()));m.setEnabled(false);
 const thick=(x,y,z)=>{const k=Math.floor((y-BASE)/TALL*H);if(k<0||k>=H)return 0;const f=v=>((Math.floor(v/SIDE*N)%N)+N)%N;return vol[((k*N+f(z))*N+f(x-clock*DRIFT))*4]/255;};
 return {meshes:[m],sky,show(k){amount=k;sky.isEnabled=k>.01;if(m.isEnabled()!==k>.01)m.setEnabled(k>.01);},advance(dt){if(amount>.01)clock+=dt;},through:(a,b)=>amount>.01?through(thick,a,b):1};}
return {start,unpack,crumbs,through,TIER,BASE,TALL};
})();
modules['cinema430.js']=(()=>{
// Cinematic picture: sun-aware atmospheric scattering written into the world materials (warm forward-scattered haze toward
// the sun, ground-hugging height fog), then one chain of small passes on the picture and its depth: a wide bloom, light in
// the air, contact shadow, reflections in standing water, and one full-size pass with the lens and the film grade. MSAA in the
// chain and dynamic resolution on desktop. Pure data and shader text here; the camera wiring lives in main.js.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// What runs where. Desktop High and above get the full pass; phones keep their fused reconstruction pass and only
// add the in-material atmosphere on EPIC. WebGPU and the FSR upscaler keep the existing chain.
function plan(q,{mobile=false,safe=false,webgl2=true,webgpu=false,fsr='off',bloom=true}={}){
 const premium=q==='ultra'||q==='epic',desk=!mobile&&(q==='high'||premium),post=!safe&&!webgpu&&fsr==='off'&&webgl2;
 const lens=post&&(desk||(mobile&&q==='epic'));
 // lens: the chain runs at all; air is the size of the small light and contact-shadow pass against the picture.
 return {atmosphere:!safe&&!webgpu&&(desk||(mobile&&q==='epic')),lens,bloom:lens&&!!bloom,levels:mobile?1:2,
  air:mobile||q==='high'?.25:.5,steps:mobile?12:q==='high'?14:20,taps:mobile?8:q==='high'?8:12,march:mobile?12:18,
  msaa:post&&!mobile&&premium?4:1,dynamicRes:!mobile&&!safe&&premium};
}
// Scattering per environment. glow scales the sun's colour in the forward lobe; height fog is ground-hugging mist.
function atmosphere(env,map){
 if(env==='day')return map==='bday'?{glow:.55,broad:.38,height:[0,.10,.0040]}:{glow:.72,broad:.36,height:[0,.09,.0024]};
 return {glow:.30,broad:.55,height:[0,.14,.0042]};
}
// Light in the air per map: how much the sun and the lamps scatter and how far the ray is walked. ao: radius in metres,
// strength, radius on the weapon, and where it fades out. water: reflection, streaks on damp ground, how much a pool darkens
// the ground and its ripples; pool: the rain map's levels where standing water starts and ends, and its tile in metres.
function airLight(env,map){if(env==='menu')return {sun:0,lamp:0,reach:0,ao:[.5,1.6,.05,40],water:[0,0,0,0],pool:[.1,.3,25.6],sky:[0,0,0]};
 return env==='day'?map==='bday'?{sun:.008,lamp:.012,reach:46,ao:[.8,1.9,.05,70],water:[0,0,0,0],pool:[.1,.3,25.6],sky:[.36,.42,.5]}:{sun:.012,lamp:0,reach:60,ao:[.9,2,.05,70],water:[0,0,0,0],pool:[.1,.3,25.6],sky:[.5,.6,.7]}
 :map==='harborwinter'?{sun:0,lamp:.012,reach:0,ao:[.9,1.7,.05,60],water:[0,0,0,0],pool:[.1,.3,25.6],sky:[.03,.04,.06]}:{sun:0,lamp:.012,reach:0,ao:[.9,2.2,.05,60],water:[1,3,.34,.012],pool:[.1,.3,25.6],sky:[.012,.02,.032]};}
// Bloom on the tone-mapped image: threshold/knee on the brightest channel, boost for clipped highlights (lamps,
// muzzle flash, tracers, the sun) so they glow wider than a bright sky; night carries more bloom than day.
function bloom(env,q){const epic=q==='epic';return env==='day'?{threshold:.8,knee:.18,boost:2.4,intensity:epic?.36:.3,wide:.6,tint:[1,.95,.88]}
 :{threshold:.56,knee:.22,boost:3,intensity:epic?.7:.58,wide:.9,tint:[.9,.95,1]};}
// The grade of each map as a small colour cube, so every tier gets the same film for one texture read in its last pass.
// white: balance; lift: light added to the middle and none to the top; sat, calm: colour overall, and how far loud paint is
// brought back towards grey, less so round the keep hue (lamp and sun light); toe, shoulder: contrast each side of pivot;
// shadow, light: tint of the dark and bright ends.
const LUT=24;
function look(env,map){if(env==='menu')return {white:[1,1,1],lift:1,sat:1,calm:0,keep:30,pivot:.5,toe:1,shoulder:1,shadow:[-.004,.003,.012],light:[.012,.007,0]};
 return env==='day'?map==='bday'?{white:[.98,1,1.03],lift:2.1,sat:.98,calm:.3,keep:30,pivot:.44,toe:1.12,shoulder:1.1,shadow:[-.006,.002,.014],light:[.012,.003,-.008]}
  :{white:[1.01,1,.98],lift:1.15,sat:.95,calm:.45,keep:30,pivot:.45,toe:1.15,shoulder:1.08,shadow:[-.004,.004,.012],light:[.012,.004,-.008]}
 :map==='harborwinter'?{white:[.95,.99,1.07],lift:1.7,sat:1.14,calm:.16,keep:32,pivot:.42,toe:1.16,shoulder:1.08,shadow:[-.006,.002,.020],light:[.012,.004,-.004]}:{white:[1,1,1],lift:2.6,sat:.96,calm:.5,keep:32,pivot:.42,toe:1.22,shoulder:1.1,shadow:[-.002,.006,.014],light:[.022,.008,-.016]};}
function grade(rgb,o){let c=rgb.map((v,i)=>1-Math.pow(1-Math.min(1,Math.pow(v,2.2)*o.white[i]),o.lift));const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
 let l=lum(c);const mx=Math.max(...c),d=mx-Math.min(...c),hue=d<1e-6?0:mx===c[0]?(c[1]-c[2])/d*60:mx===c[1]?120+(c[2]-c[0])/d*60:240+(c[0]-c[1])/d*60;
 const warm=Math.max(0,1-Math.abs(hue-o.keep)/24),k=o.sat*(1-o.calm*(1-.75*warm)*Math.max(0,(mx>1e-5?d/mx:0)-.3)/.7),s=Math.sqrt(l),p=o.pivot,y=s<p?p*Math.pow(s/p,o.toe):1-(1-p)*Math.pow((1-s)/(1-p),o.shoulder);
 c=c.map(v=>Math.max(0,l+(v-l)*k)*(l>1e-6?y*y/l:1));const e=Math.sqrt(Math.min(1,lum(c))),lo=(1-e)**3,hi=e*e;
 return c.map((v,i)=>clamp(Math.pow(Math.min(1,v),1/2.2)+o.shadow[i]*lo+o.light[i]*hi,0,1));}
// The player's colour style on top, 4.18. shadow, light: tint of the dark and bright ends; punch: contrast round .28, so dark corners stay readable; sat: colour overall.
// Vibrance lifts pale colours most and leaves loud ones nearly alone. MOOD_GLSL in gi326 is the same sum for tiers without a last pass.
const MOODS={natural:{shadow:[0,0,0],light:[0,0,0],punch:0,sat:1},cinematic:{shadow:[-.040,.014,.058],light:[.034,.010,-.030],punch:.68,sat:1.02},vivid:{shadow:[0,0,.008],light:[.008,.005,0],punch:.80,sat:1.16}};
const mood=(style,vibrance)=>({...(MOODS[style]||MOODS.cinematic),vibrance:clamp(Number(vibrance)||0,0,1)});
function tone(c,m){c=c.map(v=>v+v*(1-v)*(v-.28)*m.punch);const l=.2126*c[0]+.7152*c[1]+.0722*c[2],d=c.map(v=>v-l),k=m.sat*(1+m.vibrance*.9*(1-Math.min(1,8*(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]))));
 return c.map((v,i)=>clamp(l+d[i]*k+l*(m.shadow[i]*(1-l)+m.light[i]*l),0,1));}
function lut(env,map,m=mood('natural',0)){const o=look(env,map),px=new Uint8Array(LUT**3*4);let i=0;for(let b=0;b<LUT;b++)for(let g=0;g<LUT;g++)for(let r=0;r<LUT;r++){for(const v of tone(grade([r,g,b].map(x=>x/(LUT-1)),o),m))px[i++]=Math.round(v*255);px[i++]=255;}return px;}
const LUT_GLSL=`uniform highp sampler3D gradeMap;
vec3 film(vec3 c){return texture(gradeMap,clamp(c,0.,1.)*${((LUT-1)/LUT).toFixed(5)}+${(.5/LUT).toFixed(5)}).rgb;}
`;
// Phone resolution: one jump sized by how far the frame rate is off, not a slide of small steps, because every change
// reallocates the canvas and its targets. s keeps {factor,min} and its own counters; t is in seconds; true means changed.
// A raise that does not hold doubles the wait before the next one. A cut that gains nothing is undone and left alone for
// a minute: the processor or a 30 Hz battery saver is the limit then, and a blurrier picture would not help.
const RUNGS=[1,.9,.8,.7,.62,.5,.4,.31];
function phoneStep(s,fps,t){const steps=RUNGS.filter(r=>r>=s.min-1e-6),lower=r=>steps.find(x=>x<=r+1e-6)??steps.at(-1);s.wait??=4;s.hold??=0;s.bad??=0;s.good??=0;
 if(t<s.hold)return false;
 if(fps>=59){s.bad=0;s.cut=null;if(++s.good<s.wait||s.factor>=1)return false;s.good=0;s.raised=t;s.factor=steps.filter(x=>x>s.factor+1e-6).at(-1)??1;return true;}
 const fresh=s.raised!=null&&t-s.raised<15;s.good=0;if(fps>=57){s.bad=0;return false;}if(++s.bad<2&&!fresh)return false;s.bad=0;
 if(s.cut&&fps<s.cut.fps*1.06){s.factor=s.cut.from;s.cut=null;s.hold=t+60;return true;}
 if(s.factor<=steps.at(-1)+1e-6)return false;
 if(fresh)s.wait=Math.min(128,s.wait*2);s.cut={from:s.factor,fps};s.factor=lower(Math.min(s.factor*Math.sqrt(fps/60),s.factor-.05));return true;}
// v407: a weak phone that stays under 40 when fewer pixels no longer help (spent) shows an even 30 instead of a jumpy 25 to 40.
// It tries full speed again after a while, less often each time that fails.
function steadyStep(s,fps,spent,t){s.low??=0;s.rest??=90;
 if(s.on){if(t<s.until)return false;s.on=false;s.low=0;s.tried=t;return true;}
 s.low=spent&&fps<40?s.low+1:0;if(s.low<3)return false;
 if(s.tried!=null&&t-s.tried<30)s.rest=Math.min(3600,s.rest*3);s.on=true;s.until=t+s.rest;return true;}
// Desktop dynamic resolution: hold the frame rate on Ultra/EPIC by trading pixels, never below 72 % of native.
function resolutionStep(factor,fps,bad,good,{min=.72,low=55,high=59,deep=40}={}){
 if(fps<low){bad++;good=0;}else if(fps>=high){good++;bad=0;}else{bad=Math.max(0,bad-1);good=0;}
 let next=factor;if(bad>=1&&factor>min){next=Math.max(min,factor-(fps<deep?.08:.05));bad=0;}else if(good>=3&&factor<.995){next=Math.min(1,factor+.03);good=0;}
 return {factor:Math.round(next*1000)/1000,bad,good,changed:next!==factor};
}
// Frame pacing for high-refresh displays. The display rate is read from the fastest steady rAF intervals and
// snapped to a common panel rate; the target is the player's choice, never above what the panel can show.
const PANEL_HZ=[60,75,90,100,120,144,165,240];
function displayHz(intervals){
 const v=intervals.filter(x=>x>2&&x<50).sort((a,b)=>a-b);if(v.length<12)return 60;
 const hz=1000/v[Math.floor(v.length*.2)];let best=60;for(const r of PANEL_HZ)if(hz>=r*.93)best=r;return best;
}
function paceTarget(choice,hz){const panel=PANEL_HZ.includes(hz)?hz:60;if(choice==='60')return 60;
 const want=choice==='120'?120:choice==='144'?144:Math.min(panel,144);return Math.max(60,Math.min(want,panel));}
function paceWindows(target){return {low:target*.92,high:target*.975,deep:target*.67};}
// Shadow maps need not redraw faster than 60 Hz: at 120 fps they refresh every other frame.
function cadence(base,fps){return Math.max(1,base)*Math.max(1,Math.round((fps||60)/72+.15));}
// Atmosphere: replaces the material's EXP2 fog with the same distance fog plus analytic height fog, and tints the
// in-scattered light toward the sun (two-lobe forward phase). Runs before tone mapping, in scene-referred colour.
function atmosGLSL(c){return `
#ifdef AEGIS_ATMOS430
{vec3 aRay=vPositionW-vEyePosition.xyz;float aDist=length(aRay);vec3 aDir=aRay/max(aDist,.0001);
float aD=aDist*aAtmosFog.w;float aT=exp(-aD*aD);
float aRy=abs(aDir.y)<.002?.002:aDir.y;float aB=aAtmosH.y;
float aH=aAtmosH.z*exp(-(vEyePosition.y-aAtmosH.x)*aB)*(1.-exp(-aDist*aRy*aB))/(aRy*aB);
aT*=exp(-clamp(aH*smoothstep(6.,32.,aDist),0.,8.));
float aMu=max(dot(aDir,aAtmosSun.xyz),0.);float aMu2=aMu*aMu;
vec3 aIn=aAtmosFog.rgb+aAtmosGlow*(aAtmosSun.w*(aAtmosH.w*aMu2*aMu2+pow(aMu,24.)));
${c}.rgb=mix(aIn,${c}.rgb,clamp(aT,0.,1.));}
#endif
`;}
const BRIGHT_FS=`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 texel;uniform vec3 curve;
vec3 tap(vec2 o){return texture2D(textureSampler,vUV+o*texel).rgb;}
void main(){vec3 c=(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25;
float l=max(max(c.r,c.g),c.b);float k=curve.y;float s=clamp(l-curve.x+k,0.,2.*k);s=s*s/(4.*k+.00001);
float w=max(s,l-curve.x)/max(l,.0001);vec3 e=c*w*(1.+curve.z*smoothstep(.9,1.,l));gl_FragColor=vec4(e,1.);}`;
const DOWN_FS=`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 texel;
void main(){gl_FragColor=vec4((texture2D(textureSampler,vUV+vec2(-1.,-1.)*texel).rgb+texture2D(textureSampler,vUV+vec2(1.,-1.)*texel).rgb+texture2D(textureSampler,vUV+vec2(-1.,1.)*texel).rgb+texture2D(textureSampler,vUV+vec2(1.,1.)*texel).rgb)*.25,1.);}`;
// Depth of the scene, read by the light pass and by the final pass. The weapon is drawn into the near half of the depth
// range (main.js), so one read also tells the hands from the world.
const DEPTH_GLSL=`uniform highp sampler2D depthSampler;uniform vec4 view;
float metres(float z){return view.z*view.w/(view.w-(z<.5?z*2.:z)*(view.w-view.z));}
float zAt(vec2 uv){return metres(texture2D(depthSampler,uv).r);}
`;
// The small image back at full size: four texels, each trusted by how close its depth is, so nothing bleeds over an edge.
const LIFT_GLSL=DEPTH_GLSL+LUT_GLSL+`uniform vec2 airPx;float gun;
vec4 airAt(){float d=texture2D(depthSampler,vUV).r,z=metres(d);gun=d<.5?1.:0.;vec2 g=vUV/airPx-.5,f=fract(g);g=(floor(g)+.5)*airPx;vec4 s=vec4(0.);float w=0.;
for(int i=0;i<4;i++){vec2 o=vec2(i==1||i==3?1.:0.,i>1?1.:0.),u=g+o*airPx,m=mix(1.-f,f,o);float k=(m.x*m.y+.004)/(.015+abs(zAt(u)-z)/z);s+=texture2D(textureSampler,u)*k;w+=k;}
return s/w;}
// Light adds and shade multiplies in linear light, not in the display curve.
vec3 lit(vec3 c,vec4 a){c=clamp(c,0.,1.);return sqrt(c*c*a.a+a.rgb*a.rgb);}
// The weapon in hand keeps half of its own colour: a camo someone earned must not come out grey.
vec3 finish(vec3 base){vec4 a=airAt();vec3 c=lit(base,a);return mix(film(c),c,gun*.5);}
`;
// Everything after the light passes is one full-screen pass: lens fringe, sharpening, smooth edges (FXAA's search along the
// edge, on edge pixels only), camera blur, light in the air and contact shadow, the colour cube, grain. lens: fringe,
// sharpening and grain, all 0 below EPIC.
const FUSED_FS=`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler2D baseSampler;
uniform vec2 px;uniform vec3 lens;uniform vec4 motion;
${LIFT_GLSL}float aRand(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}
vec3 at(vec2 d){return texture2D(baseSampler,vUV+d).rgb;}
void main(){vec2 d=vUV-.5;vec2 shift=.3*lens.x*pow(length(d),.4)*d*px*vec2(1.,.5);vec3 g=at(vec2(0.));
vec3 u=at(vec2(0.,-px.y)),l=at(vec2(-px.x,0.)),r=at(vec2(px.x,0.)),b=at(vec2(0.,px.y)),base=vec3(at(-shift).r,g.g,at(shift).b)-lens.y*(u+l+r+b-g*4.);
const vec3 Y=vec3(.299,.587,.114);vec4 n=vec4(dot(u,Y),dot(l,Y),dot(r,Y),dot(b,Y));float m=dot(g,Y),hi=max(m,max(max(n.x,n.y),max(n.z,n.w))),lo=min(m,min(min(n.x,n.y),min(n.z,n.w)));
if(hi-lo>max(.05,hi*.2)){vec2 a=vec2(n.x-n.w,n.z-n.y);a=clamp(a/(min(abs(a.x),abs(a.y))+max(dot(n,vec4(.03)),.008)),-6.,6.)*px;
vec3 p=(at(a*-.167)+at(a*.167))*.5,q=p*.5+(at(a*-.5)+at(a*.5))*.25;float z=dot(q,Y);base=z<lo||z>hi?p:q;}
float amt=clamp(length(motion.xy)*52.,0.,.23);if(amt>.0015)base=mix(base,(at(motion.xy)+at(-motion.xy))*.5,amt);
vec3 c=finish(base);
c+=(aRand(vUV*motion.z)*2.-1.)*lens.z*(cos(-3.14159265+dot(c,vec3(.2126,.7152,.0722))*6.2831853)+1.)*.5;
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
// 3.41 light in the air, contact shadow and wet ground, in two small passes on the scene's own depth. airFS walks the view
// ray through the baked sun visibility (gi326 air), adds the glow round every lamp in closed form (a point light's inverse
// square along a ray is two arctangents, no steps), and reads a ring of depths for corners, feet and folds. Its noise is a
// 4x4 pattern, so softFS removes it exactly with a 4x4 box that stops at depth edges, then lays the picture itself on the
// standing water. Together they stand in for a second scene pass of occluders and 90 full-size reads (god rays), a third
// scene pass of normals (SSAO2) and a fourth of the mirrored world on desktop, and give phones all three for the first time.
const LAMP_MAX=22;
const VIEW_GLSL=`uniform vec3 eye;uniform vec3 axR;uniform vec3 axU;uniform vec3 axF;
${DEPTH_GLSL}vec3 at(vec2 uv,float z){return vec3((uv*2.-1.)*view.xy,1.)*z;}
`;
const airFS=({steps,taps})=>`precision highp float;precision highp sampler3D;varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler3D airVol;
uniform vec2 px;uniform vec4 sunDir;uniform vec3 sunCol;uniform vec4 air;uniform vec4 ao;uniform vec4 lampP[${LAMP_MAX}];uniform vec4 lampC[${LAMP_MAX}];uniform vec3 lampF[${LAMP_MAX}];
${VIEW_GLSL}void main(){bool gun=texture2D(depthSampler,vUV).r<.5;float z=zAt(vUV);vec3 P=at(vUV,z);
ivec2 g=ivec2(gl_FragCoord.xy)&3;int m=g.x^g.y;float n=(float(((m&1)<<3)|((g.y&1)<<2)|(m&2)|(g.y>>1))+.5)/16.;
vec3 ray=axR*P.x+axU*P.y+axF*P.z;float len=length(ray);vec3 dir=ray/len,L=vec3(0.);
if(air.x>0.){float end=min(len,air.z),mu=max(dot(dir,sunDir.xyz),0.),V=0.;mu*=mu;mu*=mu;
for(int i=0;i<${steps};i++){float s=(float(i)+n)/${steps}.,t=end*s*s;vec3 p=eye+dir*t;
V+=texture(airVol,vec3((p.x+38.)/76.,(p.z+32.)/64.,(clamp((p.y-.25)*2.,0.,14.)+.5)/15.)).r*exp(-t*.02-max(p.y,0.)*.10)*s;}
L=sunCol*((.10+.35*mu+.9*mu*mu*mu*mu)*air.x*V*end*2./${steps}.);}
for(int i=0;i<${LAMP_MAX};i++){vec4 l=lampP[i];if(l.w<=0.)break;vec3 c=l.xyz-eye;float b=dot(c,dir),h2=dot(c,c)-b*b;if(h2>=l.w)continue;float h=sqrt(h2+.02),w=1.-h2/l.w;
vec3 q=dir*clamp(b,0.,len)-c;L+=lampC[i].rgb*((atan((len-b)/h)+atan(b/h))/h*w*w*(.2+.8*smoothstep(-.3,.6,dot(q,lampF[i])/(length(q)+.05)))*exp(-max(b,0.)*.025)*air.y);}
float dark=0.;if(z<ao.w){vec2 q=px*1.5;float l=zAt(vUV-vec2(q.x,0.)),r=zAt(vUV+vec2(q.x,0.)),d=zAt(vUV-vec2(0.,q.y)),u=zAt(vUV+vec2(0.,q.y));
vec3 dx=abs(r-z)<abs(z-l)?at(vUV+vec2(q.x,0.),r)-P:P-at(vUV-vec2(q.x,0.),l),dy=abs(u-z)<abs(z-d)?at(vUV+vec2(0.,q.y),u)-P:P-at(vUV-vec2(0.,q.y),d);
vec3 N=normalize(cross(dy,dx));float R=gun?ao.z:ao.x,h=min(R/(z*view.y*2.),.2);
for(int i=0;i<${taps};i++){float f=(float(i)+.5)/${taps}.,t=(n+float(i)*.381966)*6.2831853;vec2 uv=vUV+vec2(cos(t)*view.y/view.x,sin(t))*h*f;
vec3 v=at(uv,zAt(uv))-P;float e=dot(v,v);dark+=max((dot(v,N)-.0015*z)*inversesqrt(e+1e-6)-.1,0.)*max(1.-e/(R*R),0.);}
dark*=ao.y*(1.-smoothstep(ao.w*.5,ao.w,z))/${taps}.;}
gl_FragColor=vec4(sqrt(L),clamp(1.-dark,0.,1.));}`;
// water: strength, bright streaks on damp ground, how much a pool darkens what lies under it, ripples. What a pool shows is the
// picture where the bounced ray meets something, the picture's own sky where it leaves upward, and skyTone off the screen.
const softFS=({march})=>`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler2D nearSampler;uniform sampler2D wideSampler;uniform sampler2D baseSampler;uniform sampler2D wetMap;
uniform vec4 glow;uniform vec4 water;uniform vec3 skyTone;uniform vec4 pool;
${VIEW_GLSL}vec3 hdr(vec3 c){c*=c;return c/max(1.04-max(c.r,max(c.g,c.b)),.04);}
void main(){vec2 sz=vec2(textureSize(textureSampler,0));ivec2 o=ivec2(gl_FragCoord.xy);float raw=texture2D(depthSampler,vUV).r,z=zAt(vUV),w=0.;vec4 s=vec4(0.);
for(int i=0;i<16;i++){ivec2 d=ivec2(i&3,i>>2)-1;float k=1./(.03+abs(zAt(vUV+vec2(d)/sz)-z)/z);s+=texelFetch(textureSampler,clamp(o+d,ivec2(0),ivec2(sz)-1),0)*k;w+=k;}
s/=w;vec3 b=(texture2D(nearSampler,vUV).rgb+texture2D(wideSampler,vUV).rgb*glow.w)*glow.rgb,E=s.rgb*s.rgb+b*b;float shade=s.a;
vec3 P=at(vUV,z),W=eye+axR*P.x+axU*P.y+axF*P.z;
if(water.x>.01&&raw>.5&&abs(W.y)<.07&&z<60.){float m=textureLod(wetMap,(W.xz+vec2(38.,32.))/pool.z,1.).b,deep=1.-smoothstep(pool.x,pool.y,m),damp=1.-smoothstep(.3,.5,m);
vec2 r=water.w*(1.-smoothstep(5.,26.,z))*vec2(sin(W.x*19.+pool.w*4.1)+sin(W.z*27.-W.x*9.-pool.w*5.3),sin(W.z*21.-pool.w*4.7)+sin(W.x*29.+W.z*8.+pool.w*6.1));
vec3 Q=normalize(vec3(r.x,1.,r.y)),U=vec3(dot(axR,Q),dot(axU,Q),dot(axF,Q)),V=normalize(P),R=reflect(V,U);float F=.04+.96*pow(1.-max(-dot(V,U),0.),4.),t=.3;
vec2 to=R.xy/(max(R.z,.05)*view.xy)*.5+.5,uv=to;
for(int i=0;i<${march};i++){vec3 q=P+R*t;if(q.z<.2)break;vec2 u=q.xy/(q.z*view.xy)*.5+.5;if(u.y>1.||u.x<0.||u.x>1.)break;float g=q.z-zAt(u);
if(g>0.&&g<.4+t*.3){float a=t/1.4,c=t;uv=u;for(int j=0;j<4;j++){float h=(a+c)*.5;q=P+R*h;u=q.xy/(q.z*view.xy)*.5+.5;if(q.z>zAt(u)){c=h;uv=u;}else a=h;}break;}t*=1.4;}
vec2 e=smoothstep(vec2(0.),vec2(.08),uv)*smoothstep(vec2(0.),vec2(.08),1.-uv);uv=clamp(uv,0.,1.);float in_=e.x*e.y;
vec3 seen=mix(skyTone,hdr(texture2D(baseSampler,uv).rgb),in_),far=texture2D(nearSampler,uv).rgb;F*=water.x;
E+=seen*(F*deep)+far*far*(damp*F*in_*water.y);shade*=1.-deep*water.x*(water.z+(1.-water.z)*F);}
gl_FragColor=vec4(sqrt(E),shade);}`;
// Soft round sun for the god-ray source: a radial falloff instead of the flat square billboard.
function sunDisc(size=128){const px=new Uint8Array(size*size*4),h=size/2;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const r=Math.hypot(x+.5-h,y+.5-h)/h,core=clamp((.17-r)/.06,0,1),halo=Math.pow(clamp(1-r,0,1),3),a=clamp(core+halo*.62,0,1),i=(y*size+x)*4;px[i]=255;px[i+1]=Math.round(232+20*core);px[i+2]=Math.round(196+50*core);px[i+3]=Math.round(a*255);}return px;}
return {mood,tone,plan,atmosphere,airLight,bloom,LUT,LUT_GLSL,look,grade,lut,resolutionStep,displayHz,paceTarget,paceWindows,cadence,atmosGLSL,BRIGHT_FS,DOWN_FS,FUSED_FS,airFS,softFS,LAMP_MAX,sunDisc,phoneStep,steadyStep,clamp};
})();
modules['main.js']=(()=>{
const gunfeel=modules['gunfeel.js'],combat300=modules['combat300.js'];const recoil300=combat300.create();
let shotFeel=gunfeel.create(),benchFeel=gunfeel.create(),feelProfile=null;

const {safeRigZ,IRON_FOV,stableAdsZ,fovDegrees,verticalFov,gameplayFov,zoomSensitivity,viewmodelProjection,supportVisible,damageBearing,previewDistance}=modules['presentation.js'];
const {createCombatAudio,spatial}=modules['combat-audio.js'];
const {supportCarry}=modules['support-arm.js'];
const {CALIBRATION}=modules['weapon-calibration.js'];
const {smoothTurn,locomotion,moveWeights,setActorBlend,setActorClip,blendActorClips,resetActorClips}=modules['actor-motion.js'];
const {SLOTS,EMPTY,available,camos,normalize,derive,countSlots}=modules['loadout.js'];
const {buildWeaponVisuals}=modules['weapon-visuals.js'];
const {createGraphics}=modules['graphics.js'];
const {buildWorld,propFiles355,blocked,floorAt,clearLine,nodes,reachable,path,botSight,spawns,objects,ramps,rampAt,half,nearby,playerBlocked235,playerFloor235,playerHalf235,waters,inWater}=modules['world.js'];
const playerCollision235={blocked:playerBlocked235,floorAt:playerFloor235};
const {createMotion,stepMotion,pose,damp}=modules['motion.js'];
const domNodes220=new Map();const $=id=>{const old=domNodes220.get(id);if(old?.isConnected)return old;const el=document.getElementById(id);if(el)domNodes220.set(id,el);else domNodes220.delete(id);return el;}, canvas=$('view');let B,engine,scene,cam,lobbyScene=null,lobbyCamera=null,lobbySceneReady=false,lobbyOperatorRendered=false,lobbySceneLoading=null,lobbyStageActors=[],lobbyStageContainers=[],lobbyStageShadowMaterial=null,viewRig,viewProjection,gun,gunAssets,gunFitRoot,armAssets=[],operator,shadow,graphics,pipeline,muzzleFlash,flashLight,lobby,catalog,weapon,stats,playing=false,paused=false,loadSerial=0,ready=false,startupWarmupDone236=false,startupWarmupReport236={state:'pending'};let bots=[],botPopulationPromise=null,keys=new Set(),trigger=false,aim=false,yaw=0,pitch=0,velX=0,velZ=0,vy=0,feet=0,health=100,armor=100,ammo=0,reserve=0,reloading=0,nextShot=0,elapsed=0,blue=0,red=0,kills=0,deaths=0,phase=0,recoil=0,flash=0,respawn=0,matchEnd=false;const localKey='aegis2.alpha.loadout';
// A phone that runs out of memory kills the page, or its graphics, without an error the game could catch. A match and the
// load before it leave a mark while they are at risk; finding it at start means the last one died, so the preset goes
// one step down. Leaving, reloading or switching app clears it.
const GUARD328='hof.gfx.guard',STEP328={epic:'ultra',ultra:'high',high:'medium',medium:'low'};
let guardTimer328=0;function guard328(q,ms=0){clearTimeout(guardTimer328);try{if(q)localStorage.setItem(GUARD328,q);else localStorage.removeItem(GUARD328);}catch{}if(q)guardTimer328=setTimeout(guard328,ms);}
const stepped328=(()=>{try{const died=localStorage.getItem(GUARD328);guard328();const s=JSON.parse(localStorage.getItem(localKey)||'{}');if(!STEP328[died])return '';s.quality=STEP328[died];localStorage.setItem(localKey,JSON.stringify(s));return s.quality;}catch{return '';}})();
let saved={};try{saved=JSON.parse(localStorage.getItem(localKey)||'{}');}catch{}
// One-time migration from the removed experimental weapon to the existing A5 Carbine.
if(saved.weapon==='m4_test')saved.weapon='a5_carbine';
if(saved.profiles&&typeof saved.profiles==='object')delete saved.profiles.m4_test;
if(Array.isArray(saved.blueprints))saved.blueprints=saved.blueprints.filter(b=>b?.weapon!=='m4_test');
try{localStorage.setItem(localKey,JSON.stringify(saved));}catch{}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const lerp=(a,b,t)=>a+(b-a)*t;const vec=(...a)=>new B.Vector3(...a);const asVector3=(value,fallback=[0,0,-.5])=>{if(value&&Number.isFinite(value.x)&&Number.isFinite(value.y)&&Number.isFinite(value.z))return new B.Vector3(value.x,value.y,value.z);const a=Array.isArray(value)||ArrayBuffer.isView(value)?value:fallback;return new B.Vector3(Number(a[0])||0,Number(a[1])||0,Number(a[2])||0);};
const touchMode=matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints>0 && !matchMedia('(any-pointer: fine)').matches);
// v309 phone GPU tier: mid-range chips (Snapdragon 720G / Adreno 618, Mali-G52/G57/G72/G76, PowerVR) start on LOW with a
// lower pixel-ratio cap and a deeper auto-resolution floor, so they hold frame rate. Players can still raise the preset.
function gpuTier309(renderer,memory,cores){const r=String(renderer||'');if(Number(memory)>0&&Number(memory)<=3)return 'low';/* v407: little memory is a weak phone whatever its GPU is called */if(/Apple|Immortalis/i.test(r))return 'high';
 const ad=/Adreno[^0-9]*(\d{3})/i.exec(r);if(ad){const n=+ad[1];return n>=650?'high':n>=620?'mid':'low';}
 const mali=/Mali-?(T\d+|G(\d+))/i.exec(r);if(mali){if(!mali[2])return 'low';const n=+mali[2],mc=+(/M[CP](\d+)/i.exec(r)?.[1]||0);return n>=710?'high':n>=77||n===68||(n>=72&&mc>=10)?'mid':'low';}
 if(/PowerVR|Vivante|VideoCore/i.test(r))return 'low';if(/Xclipse/i.test(r))return 'mid';
 if(Number(cores)>0&&Number(cores)<=4)return 'low';return 'mid';}
const deviceTier309=(()=>{const forced=new URLSearchParams(location.search).get('tier');if(['low','mid','high'].includes(forced))return forced;if(!touchMode)return 'desktop';let r='';try{const c=document.createElement('canvas'),gl=c.getContext('webgl');const ext=gl?.getExtension('WEBGL_debug_renderer_info');r=String((gl&&(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)))||'');gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}const t=gpuTier309(r,navigator.deviceMemory,navigator.hardwareConcurrency);window.hofDevice={tier:t,gpu:r};return t;})();
const lowTier309=deviceTier309==='low';try{document.documentElement.classList.toggle('hof-touch',touchMode);document.documentElement.classList.toggle('hof-lite',lowTier309);}catch{}
const perfLegacy224=new URLSearchParams(location.search).get('perfLegacy')==='1';
const perfLegacy231=new URLSearchParams(location.search).get('gpuLegacy')==='1'||perfLegacy224;
const perfLegacy234=perfLegacy231||new URLSearchParams(location.search).get('actorLegacy')==='1'||new URLSearchParams(location.search).get('safe')==='1';
// Babylon asks every mesh every frame whether its shader still fits, and compares the whole list of its features to answer.
// While nothing has marked the list dirty the shader of the last frame is still the one. What it reads without a mark is checked here.
function quickReady362(proto){if(proto.quick362)return;proto.quick362=true;const full=proto.isReadyForSubMesh;proto.isReadyForSubMesh=function(mesh,sub,instances=false){
 const w=sub._drawWrapper,d=w.effect&&w._wasPreviouslyReady&&w._wasPreviouslyUsingInstances===instances?sub.materialDefines:null,s=d&&this.getScene();
 return !!d&&!d.isDirty&&!!d.THIN_INSTANCES===sub.getRenderingMesh().hasThinInstances&&!d.DEPTHPREPASS===s.getEngine().getColorWrite()&&!s.clipPlane&&!d.CLIPPLANE&&!this.checkReadyOnEveryCall&&w.effect.isReady()||full.call(this,mesh,sub,instances);};}
function installVisibility231(scene,world,isMain,clock=()=>performance.now()){
 if(!world?.occlusionStatic231||!scene.onBeforeActiveMeshesEvaluationObservable||!scene.onAfterActiveMeshesEvaluationObservable||typeof scene.getActiveMeshCandidates!=='function')return false;
 const original=scene.getActiveMeshCandidates.bind(scene),data=[],result={data,length:0},stats=world.visibility231;
 let main=false,lastEye=null,faces=[],occlusionCache=new Map(),overBudget=0,cooldown=0;
 scene.onBeforeActiveMeshesEvaluationObservable.add(()=>{main=!!isMain();});
 scene.onAfterActiveMeshesEvaluationObservable.add(()=>{main=false;});
 scene.getActiveMeshCandidates=()=>{
  const source=original(),camera=scene.activeCamera;
  if(!main||!camera||scene._intermediateRendering)return source;
  // No candidate changes outside main evaluation; retain picking, hitboxes, RTT lists and transforms.
  const start=clock(),p=camera.position,eye=[p.x,p.y,p.z];
  if(!eye.every(Number.isFinite))return source;
  const useOcclusion=cooldown<=0;if(cooldown>0)cooldown--;
  if(useOcclusion&&(!lastEye||eye.some((v,i)=>v!==lastEye[i]))){lastEye=eye;faces=world.occluderFaces231(world.occluders231,eye);occlusionCache.clear();}
  let n=0;stats.tested=stats.occluded=stats.disabled=0;stats.candidates=source.length;
  for(let i=0;i<source.length;i++){
   const m=source.data[i];
   if(!m.actionManager&&m.isEnabled?.()===false){stats.disabled++;continue;}
   if(m.covered355){stats.occluded++;continue;}
   if(m.name==='__root__')continue;// the empty node a model hangs on
   const b=world.occlusionStatic231.get(m);
   if(useOcclusion&&b&&m.isVisible&&m.visibility>0){stats.tested++;let covered=occlusionCache.get(m);if(covered===undefined){covered=world.coveredBox231(b.lo,b.hi,eye,faces);occlusionCache.set(m,covered);}if(covered){stats.occluded++;continue;}}
   data[n++]=m;
  }
  data.length=n;result.length=n;stats.ms=clock()-start;
  // On slower CPUs prefer the original visible list rather than spend a large fraction of the 16.7ms budget on culling.
  if(useOcclusion){overBudget=stats.ms>2?overBudget+1:Math.max(0,overBudget-1);if(overBudget>=3){cooldown=120;overBudget=0;}}stats.cooldown=cooldown;return result;
 };
 return true;
}
let stickX=0,stickZ=0,touchCrouch=false,touchSprint=false,touchPeek=0,shotQueued=false,mouseHeld=false,lockWasActive=false,deploying=false;
let motion=createMotion(),jumpQueued=false,crouchQueued=false,tacQueued=false,proneQueued=false,lastSprintTap=0,crouchKeyAt=0,proneHoldDone=true,lookDX=0,lookDY=0,reloadTotal=0,fireReady=0,inspectTime=-1;
const active=()=>playing&&!paused&&!matchEnd;
function updateControls(){ hudText('crouchLabel',motion.slide>0?'CANCEL':motion.sprinting?'SLIDE':'CROUCH'); hudHidden($('touchControls'),!(active()&&touchMode)); hudHidden($('desktopHint'),!(active()&&!touchMode&&document.pointerLockElement!==canvas)); for(const [id,on] of [['touchAim',aim],['touchCrouch',touchCrouch],['touchSprint',touchSprint||motion.tactical>0],['touchFire',trigger],['touchInspect',inspectTime>=0],['touchNade',frags342.down],['touchPeekL',touchPeek<0],['touchPeekR',touchPeek>0]]){const c=$(id).classList;if(c.contains('active')!==!!on)c.toggle('active',!!on);} }
const MATCH_MODES=Object.freeze({
 tdm:{id:'tdm',label:'TEAM DEATHMATCH',description:'ELIMINATE THE ENEMY TEAM',ruleText:'5 MIN / 50 PTS',seconds:300,score:50,available:true},
 // Every kill gives the next gun of the ladder; the score of a team is how far its best player is.
 gungame:{id:'gungame',label:'GUN GAME',description:'EVERY KILL GIVES THE NEXT GUN',ruleText:'8 MIN / 12 GUNS',seconds:480,score:12,available:true,guns:true},
 // The team alone in the zone earns a point a second; the zone moves on.
 hardpoint:{id:'hardpoint',label:'HARDPOINT',description:'CONTROL THE THREE POINTS',ruleText:'8 MIN / 400 PTS',seconds:480,score:400,available:true,zones:true},
 // The event on B-Day: planes first, then the streets. Time decides, not a number of points.
 assault:{id:'assault',label:'AIR ASSAULT',description:'Everyone starts in a plane. Whoever loses it comes down by parachute and fights on.',ruleText:'8 MIN / MOST POINTS',seconds:480,score:999,available:true,air:true},
 rush:{id:'rush',label:'STREAK RUSH',description:'KILL STREAKS GIVE PERKS',ruleText:'5 MIN / 50 PTS',seconds:300,score:50,available:true,perks:true}
});
let selectedLobbyMode='tdm';
try{const stored=localStorage.getItem('aegis2.local.mode.v1');if(MATCH_MODES[stored]?.available)selectedLobbyMode=stored;}catch{}
// B-Day is the event: nothing else is played there, and the event nowhere else. The choice for the other maps is kept.
const lobbyMode422=()=>modules['graphics.js']?.MAPID373==='bday'?'assault':selectedLobbyMode==='assault'?'tdm':selectedLobbyMode;
let matchRules=MATCH_MODES[lobbyMode422()];
const lobbyKey='aegis2.local.lobby.v1';let lobbyRecord={matches:0,wins:0,kills:0};
try{const raw=JSON.parse(localStorage.getItem(lobbyKey)||'{}');for(const k of ['matches','wins','kills'])if(Number.isSafeInteger(raw[k])&&raw[k]>=0)lobbyRecord[k]=raw[k];}catch{}
const playerProfileKey241='aegis2.local.player-profile.v1';
let playerProfile241={name:(typeof saved.playerName==='string'&&saved.playerName.trim()?saved.playerName.trim():'DAGGER-9').slice(0,18),totalXP:0};
try{const raw=JSON.parse(localStorage.getItem(playerProfileKey241)||'{}');if(typeof raw.name==='string'&&raw.name.trim())playerProfile241.name=raw.name.trim().slice(0,18);if(Number.isSafeInteger(raw.totalXP)&&raw.totalXP>=0)playerProfile241.totalXP=raw.totalXP;if(Number.isSafeInteger(raw.nameAt)&&raw.nameAt>0)playerProfile241.nameAt=raw.nameAt;}catch{}
function playerLevel241(){const l=Math.floor(playerProfile241.totalXP/1000)+1;return window.hofProgress?.owner?.()?Math.max(100,l):l;}
listen(window,'hof:owner',e=>{try{const xp=((e.detail?.level||1)-1)*1000;if(xp>playerProfile241.totalXP){playerProfile241.totalXP=xp;savePlayerProfile241();}applyCamoLocks233();refreshPlayerIdentity241();}catch(e){console.warn('[HOF owner]',e);}});
function savePlayerProfile241(){try{localStorage.setItem(playerProfileKey241,JSON.stringify(playerProfile241));}catch{}}
function refreshPlayerIdentity241(){const name=$('lobbyPlayerName'),level=$('lobbyPlayerLevel');if(name)name.textContent=playerProfile241.name.toUpperCase();if(level)level.textContent='LEVEL '+String(playerLevel241()).padStart(2,'0');}
function saveLobby(){try{localStorage.setItem(lobbyKey,JSON.stringify(lobbyRecord));}catch{}}
function refreshLobby(){for(const [id,k] of [['recordMatches','matches'],['recordWins','wins'],['recordKills','kills']]){const el=$(id);if(el)el.textContent=lobbyRecord[k];}const mode=MATCH_MODES[lobbyMode422()];matchRules=mode;const title=$('matchModeTitle'),rule=$('matchRuleLabel'),subtitle=$('matchModeSubtitle');if(title)title.textContent=mode.label;if(rule)rule.textContent=mode.ruleText;if(subtitle)subtitle.textContent='VS BOTS';for(const button of document.querySelectorAll('[data-lobby-mode]')){const selected=button.dataset.lobbyMode===selectedLobbyMode;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));}refreshPlayerIdentity241();}
function selectLobbyMode241(id){const mode=MATCH_MODES[id];if(!mode?.available)return false;selectedLobbyMode=id;matchRules=mode;try{localStorage.setItem('aegis2.local.mode.v1',id);}catch{}refreshLobby();return true;}
for(const button of document.querySelectorAll('[data-lobby-mode]'))listen(button,'click',()=>selectLobbyMode241(button.dataset.lobbyMode));
/* the weekly numbers of the owner's page: this player's match, played to the end or left after half a minute */
function countMatch396(){const w=second376&&parked342?parked342.weapon:weapon,n=level359[w?.id]||1;if(w)window.hofStats?.match({mode:matchRules.id,map:modules['graphics.js'].MAPID373,gun:matchRules.guns?'none':w.id+(n>1?'_lv'+n:''),net:!!net233});}
function finishLobbyRecord(){lobbyRecord.matches++;if(blue>red)lobbyRecord.wins++;lobbyRecord.kills+=kills;/* after the profile is saved: the board reads the level from it */queueMicrotask(()=>window.hofBoard?.match(kills,blue>red));countMatch396();playerProfile241.totalXP=Math.min(Number.MAX_SAFE_INTEGER,playerProfile241.totalXP+Math.max(0,Math.floor(matchXP||0)));savePlayerProfile241();saveLobby();refreshLobby();}
refreshLobby();
function message(s){$('message').textContent=s;}function loadScript(url,timeout=12000){return new Promise((res,rej)=>{let t=document.createElement('script');t.src=url;const timer=setTimeout(()=>{t.remove();rej(Error('Timed out loading '+url));},timeout);t.onload=()=>{clearTimeout(timer);t.onload=t.onerror=null;res();};t.onerror=()=>{clearTimeout(timer);t.remove();rej(Error('Cannot load '+url));};document.head.append(t);});}
async function dependency(local,remote,fallback,check){const failures=[];for(const [url,timeout] of [[local,30000],[remote,12000],[fallback,12000]]){message('Loading…');try{await loadScript(url,timeout);if(check())return;throw Error('Script did not register');}catch(e){failures.push(e.message);}}throw Error('Renderer download failed: '+local+' (local and both CDNs).');}
function options(id,arr,key='id'){let el=$(id);el.replaceChildren();for(const w of arr){let o=document.createElement('option');o.value=w[key];o.textContent=w.name;el.append(o);}if([...el.options].some(o=>o.value===saved[id]))el.value=saved[id];}
const loadoutIds=['camo',...SLOTS], settingIds=['quality','sens','volume','audioCombat','audioMovement','audioAmbient','audioUI','musicOn','audioMusic','invertX','invertY','aimAssist','gyro','gyroSens','fireAim','tracers','reducedMotion','controlSize','controlOpacity','camoMotion','gfxResolution','gfxFSR','gfxSharpness','gfxBloom','gfxBlur','gfxMood','gfxVibrance','playerFov','adsFovMode','adsSens','fpsTarget'];
let profiles=saved.profiles&&typeof saved.profiles==='object'?saved.profiles:{}, config={}, visuals=null,previewTask=Promise.resolve(),previewRevision=0,previewOpen=!(document.getElementById('armory').hidden),gunView411=modules['gunview411.js'].create();
// Camo progression (hof-progress-1.0.js): each weapon's camos open with kills and headshot kills made with that weapon.
// Locked camos stay in the list, disabled and labelled with what is still needed; a locked camo can never stay equipped.
function applyCamoLocks233(){if(playing)return;const P=window.hofProgress,sel=$('camo');if(!P||!sel||!weapon)return;const stats=P.stats(weapon.id),list=camos(catalog,weapon);
 for(const o of sel.options){const skin=list.find(x=>x.id===o.value),st=P.status(stats,skin);o.disabled=!st.ok;if(skin?.wheel){const lock=wheelLocked400(skin);o.disabled=lock;if(lock){o.dataset.lock='LUCKY WHEEL';delete o.dataset.prog;}else{delete o.dataset.lock;delete o.dataset.prog;}continue;}if(st.ok){delete o.dataset.lock;delete o.dataset.prog;}else{o.dataset.lock=st.label;o.dataset.prog=st.have+'/'+st.need;}}
 if(sel.selectedOptions[0]?.disabled){sel.value='original';if(config)config.camo='original';readLoadout?.();}}
// Coins (hof-wallet-1.0.js): a small +N pop on each paid kill; wheel-only weapons and camos stay locked until won.
function coinPop400(n){if(!n)return;let e=document.getElementById('hofCoinPop');if(!e){e=document.createElement('div');e.id='hofCoinPop';e.setAttribute('aria-hidden','true');$('hud').append(e);}e.textContent='+'+n;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');}
function wheelLocked400(item){return !!item?.wheel&&!window.hofWallet?.owns?.(item.id);}
function applyWeaponLocks400(){const sel=$('weapon');if(!sel)return;for(const o of sel.options){const w=catalog.WEAPONS.find(x=>x.id===o.value);if(!w?.wheel)continue;const lock=wheelLocked400(w);o.disabled=lock;o.textContent=w.name+(lock?' · LUCKY WHEEL':'');if(lock)o.dataset.lock='LUCKY WHEEL';else delete o.dataset.lock;}
 if(sel.selectedOptions[0]?.disabled){const first=[...sel.options].find(o=>!o.disabled);if(first){sel.value=first.value;if(weapon)selectWeapon();}}}
function progressKill233(head,frag=false){const coins=window.hofWallet?.kill?.(!!head,!!net233)||0;coins329+=coins;coinPop400(coins);const P=window.hofProgress;if(!P||!weapon||frag)return;const opened=P.record(weapon.id,!!head,camos(catalog,weapon));applyCamoLocks233();if(opened.length)hudToast233('CAMO UNLOCKED · '+String(opened[opened.length-1].name).toUpperCase());}
// 3.4.2: a match is played with two weapons. The first is never a pistol; the second (3.76) is any other gun. Outside the
// gunsmith the selected weapon is always the first; in it, slot376 is the one being built.
let slot376='primary';
const fits376=(w,slot,first)=>!!w?.file&&!wheelLocked400(w)&&(slot==='primary'?w.slot==='primary':w.id!==first);
function pick342(slot){const first=slot==='primary'?'':pick342('primary').id,ok=w=>fits376(w,slot,first),by=id=>catalog.WEAPONS.find(w=>w.id===id);return [by(saved[slot]),by(saved.weapon)].find(w=>ok(w)&&(w.slot===slot||w.id===saved[slot]))||[by('usp')].find(ok)||catalog.WEAPONS.find(ok);}
function editSlot376(slot){slot376=slot;const id=pick342(slot).id;if(weapon?.id===id)return;$('weapon').value=id;selectWeapon();queuePreview();}
function selectPrimary342(){slot376='primary';const id=pick342('primary').id;if(weapon&&weapon.id!==id){$('weapon').value=id;selectWeapon();}}
// The gun just chosen goes into the slot being built. A pistol can only be the second; the gun of the other slot changes places
// with this one, and where that would leave a pistol first, the first rifle goes there.
function place376(){if(weapon.slot==='secondary')slot376='secondary';const other=slot376==='primary'?'secondary':'primary',was=pick342(slot376);if(pick342(other).id===weapon.id)saved[other]=(other==='secondary'||was.slot==='primary'?was:catalog.WEAPONS.find(w=>fits376(w,'primary')&&w!==weapon)).id;saved.weapon=saved[slot376]=weapon.id;}
// 3.4.3 five loadouts, each with two guns and its own attachments and camo for both. `profiles` stays the latest build
// of every gun; whatever is changed in the gunsmith also goes into the loadout in use.
const KITS343=[['ak47','usp'],['mp5','m9'],['awp','deagle'],['spas12','python'],['m249','usp']],SLOTS343=['primary','secondary'];
const kitAt343=()=>clamp(Math.floor(Number(saved.loadout))||0,0,KITS343.length-1);
function kits343(){const all=Array.isArray(saved.loadouts)?saved.loadouts:[];return KITS343.map((guns,i)=>{let first='';return Object.fromEntries(SLOTS343.map((slot,k)=>{const L=all[i]?.[slot],ok=id=>catalog.WEAPONS.find(w=>w.id===id&&fits376(w,slot,first)),w=ok(L?.id)||ok(guns[k])||ok('usp');first=w.id;
 return [slot,{...normalize(catalog,w,w.id===L?.id?L:profiles[w.id]),id:w.id}];}));});}
function keepKit343(){const all=Array.from(KITS343,(_,i)=>(Array.isArray(saved.loadouts)&&saved.loadouts[i])||null);all[kitAt343()]=Object.fromEntries(SLOTS343.map(slot=>{const w=pick342(slot);return [slot,{...normalize(catalog,w,profiles[w.id]),id:w.id}];}));saved.loadouts=all;}
// In the menus the choice is there at once. In a match the hands get it with the next life (advanceDead343).
function useKit343(i){const L=kits343()[i];if(!L)return;saved.loadout=i;for(const slot of SLOTS343){const {id,...build}=L[slot];profiles[id]=build;saved[slot]=id;}saved.profiles=profiles;slot376='primary';saved.weapon=$('weapon').value=L.primary.id;
 if(!playing){selectWeapon();queuePreview();return;}keepKit343();saveSettings342();rekit343.want=!matchRules.guns&&kitKey343()!==rekit343.built;if(rekit343.want)for(const slot of SLOTS343)fetch(weaponUrl355(pick342(slot))).catch(()=>{});}
function setOptions(id,list,value){options(id,list);if(list.some(x=>x.id===value))$(id).value=value;$(id).disabled=list.length<=1;}
function selectWeapon(){weapon=catalog.WEAPONS.find(w=>w.id===$('weapon').value);if(!weapon)return;const old=profiles[weapon.id]||{};config=normalize(catalog,weapon,old);setOptions('camo',camos(catalog,weapon),config.camo);applyCamoLocks233();for(const k of SLOTS)setOptions(k,available(catalog,weapon,k),config[k]);readLoadout();}
function getBlueprints(){const raw=saved.blueprints;return Array.isArray(raw)?raw.filter(x=>x&&typeof x.name==='string'&&typeof x.weapon==='string'&&(!catalog||catalog.WEAPONS.some(w=>w.id===x.weapon&&w.file))&&x.config&&typeof x.config==='object').slice(0,24):[];}
function updateBench(){if(!weapon||!stats)return;const box=$('benchStats');if(box)box.textContent=`${Math.round(60_000/stats.rpm)} ms CYCLE · ${Math.round(feelProfile.duration*1000)} ms VISUAL RETURN · ${stats.silenced?'SUPPRESSED':'STANDARD'} `;const list=$('blueprints'),selected=list.value;list.replaceChildren();const first=document.createElement('option');first.value='';first.textContent='SAVED BUILDS';list.append(first);getBlueprints().forEach((b,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=b.name;list.append(o);});if([...list.options].some(o=>o.value===selected))list.value=selected;}
function saveBlueprint(){if(!weapon)return;const name=$('blueprintName').value.trim().slice(0,28)||weapon.name+' Build';const list=getBlueprints(),i=list.findIndex(x=>x.name===name&&x.weapon===weapon.id),item={name,weapon:weapon.id,config:{...config}};if(i>=0)list[i]=item;else{if(list.length>=24){$('benchStatus').textContent='24 BUILDS SAVED · DELETE ONE FIRST';return;}list.push(item);}saved.blueprints=list;try{localStorage.setItem(localKey,JSON.stringify(saved));}catch{}updateBench();$('blueprints').value=String(i>=0?i:list.length-1);$('benchStatus').textContent='BUILD SAVED';}
function loadBlueprint(){if($('blueprints').value==='')return;const b=getBlueprints()[Number($('blueprints').value)];if(!b)return;const w=catalog.WEAPONS.find(w=>w.id===b.weapon&&w.file);if(!w)return;profiles[w.id]={...normalize(catalog,w,b.config)};$('weapon').value=w.id;selectWeapon();queuePreview();$('benchStatus').textContent='BUILD LOADED';}
function deleteBlueprint(){if($('blueprints').value==='')return;const list=getBlueprints();list.splice(Number($('blueprints').value),1);saved.blueprints=list;try{localStorage.setItem(localKey,JSON.stringify(saved));}catch{}updateBench();$('blueprints').value='';$('benchStatus').textContent='BUILD REMOVED';}
function benchImpulse(dry){if(!ready||!previewOpen||playing||!feelProfile||!viewRig?.isEnabled()){ $('benchStatus').textContent='WAIT FOR LIVE 3D PREVIEW';return;}gunfeel.impulse(benchFeel,feelProfile,{dry});$('benchStatus').textContent=dry?'DRY FIRE ANIMATION':'VISUAL RECOIL PREVIEW';}
function updateFovLabel(){const value=fovDegrees($('playerFov').value);$('playerFovValue').textContent=Math.round(value)+'°';}
listen($('playerFov'),'input',updateFovLabel);
for(const id of ['gfxMood','gfxVibrance'])listen($(id),'change',()=>applyMood418());
function saveSettings342(){for(const id of settingIds)saved[id]=$(id).value;try{localStorage.setItem(localKey,JSON.stringify(saved));}catch{}}
function readLoadout(){if(!weapon)return;if(playing){saveSettings342();return;}// the menu shows the primary, the hands may hold the second gun
 config=normalize(catalog,weapon,Object.fromEntries(loadoutIds.map(k=>[k,$(k).value])));for(const k of loadoutIds)$(k).value=config[k];stats=derive(catalog,weapon,config);feelProfile=gunfeel.profile(weapon,stats,config);benchFeel=gunfeel.create();updateBench();profiles[weapon.id]={...config};saved.profiles=profiles;place376();keepKit343();saveSettings342();$('weaponpic').src=weapon.img.split('?')[0];if(!ready)$('weaponpic').hidden=false;$('stats').textContent=`${weapon.cat.toUpperCase()} · ${stats.mag} RDS · ${weapon.rpm} RPM · ${weapon.dmg} DMG`;const metrics=[['CAPACITY',stats.mag,weapon.mag],['RELOAD (s)',stats.rld/1000,weapon.rld/1000],['VERT. RECOIL',stats.rv/weapon.rv*100,100],['HIP SPREAD',stats.sp/weapon.sp*100,100],['RANGE',stats.rng,weapon.rng],['MOBILITY',stats.spd/weapon.spd*100,100]];$('armoryTitle').textContent=weapon.name.toUpperCase()+' GUNSMITH';const statNodes=metrics.map(([name,v,b])=>{const e=document.createElement('div');const label=document.createElement('small'),val=document.createElement('b');label.textContent=name;val.textContent=Number.isFinite(v)?`${Number(v.toFixed(2))}${['VERT. RECOIL','HIP SPREAD','MOBILITY'].includes(name)?'%':''}`:'—';const bar=document.createElement('i'),fill=document.createElement('span');const inverse=['VERT. RECOIL','HIP SPREAD','RELOAD (s)'].includes(name);const ratio=b>0?(inverse?b/Math.max(v,.001):v/b):1;fill.style.width=clamp(65*ratio,0,100)+'%';bar.append(fill);e.append(label,bar,val);if(v!==b)e.classList.add('changed');return e;});$('statgrid').replaceChildren(...statNodes);$('slotcount').textContent=countSlots(config)+' / 5 ATTACHMENTS';$('lobbyWeaponName').textContent=weapon.name.toUpperCase();$('lobbyWeaponInfo').textContent=countSlots(config)+' / 5 ATTACHMENTS · '+weapon.cat.toUpperCase();$('lobbyWeaponImage').src=weapon.img.split('?')[0];$('lobbyWeaponImage').hidden=false;if(ready&&!previewOpen&&!playing)requestLobbyEquipment();}
function queuePreview(){if(!previewOpen||playing||deploying)return;if(!ready){$('weaponpic').hidden=false;return;}const revision=++previewRevision;$('weaponpic').hidden=true;previewTask=previewTask.catch(()=>{}).then(async()=>{if(revision!==previewRevision||!previewOpen||playing||deploying)return;try{await setupGun(true);if(revision===previewRevision&&previewOpen&&!playing&&!deploying){viewRig.setEnabled(true);}else viewRig.setEnabled(false);}catch(e){console.warn(e);viewRig.setEnabled(false);$('weaponpic').hidden=false;}});}
const RENDER_PRESETS=Object.freeze({
 low:{textureSize:256,pbr:false,models:0,normals:false,filter:1,shadow:0,reflect:false,water:false,distance:110},
 medium:{textureSize:512,pbr:true,models:1,normals:true,filter:4,shadow:1024,reflect:true,water:true,distance:140},
 high:{textureSize:512,pbr:true,models:2,normals:true,filter:8,shadow:2048,reflect:true,water:true,distance:170},
 ultra:{textureSize:1024,mapTex:2048,pbr:true,models:3,normals:true,filter:16,shadow:2048,reflect:true,water:true,distance:200},
 // 2.7.3 EPIC: everything on, 4K shadows with high filtering, god rays and the cinematic pass, full device resolution,
 // longest view distance. v350: screen-space AO on desktop WebGL2; foliage is alpha-tested in the geometry buffer.
 // v410: desktop Ultra/EPIC load the 2K/4K CC0 Poly Haven map surfaces (bday/2k/, harbor4k/).
 epic:{textureSize:1024,mapTex:4096,pbr:true,models:3,normals:true,filter:16,shadow:4096,reflect:true,water:true,distance:260}
});
const FSR_RATIOS=Object.freeze({off:1,ultraQuality:1/1.3,quality:1/1.5,balanced:1/1.7,performance:.5});
function renderProfile(v,mobile,safe){const legacy={auto:'medium',balanced:'medium'},requested=legacy[v.quality]||v.quality,quality=Object.hasOwn(RENDER_PRESETS,requested)?requested:'medium',q=safe?'low':quality;const r=String(v.gfxResolution||'native'),resolution=['native','540','720','900','1080','1440','50','60','70','85','100'].includes(r)?r:'native';const fsr=!safe&&Object.hasOwn(FSR_RATIOS,v.gfxFSR)?v.gfxFSR:'off';const sharp=Number(v.gfxSharpness??.45);return {...RENDER_PRESETS[q],bakedWater:safe||q==='low',bloom:!safe&&v.gfxBloom!=='off'&&(v.gfxBloom==='on'||q==='epic'||(!mobile&&(q==='ultra'||q==='high'))),blur:!safe&&v.gfxBlur==='on',q,quality,resolution,fsr,ratio:FSR_RATIOS[fsr],sharpness:Number.isFinite(sharp)?Math.max(0,Math.min(1,sharp)):.45,adaptive:!!(mobile&&!safe),dynamicRes:!mobile&&!safe&&(q==='high'||q==='ultra'||q==='epic')&&v.gfxDynRes!=='off',legacy231:perfLegacy231};}
function screenSize(cssW,cssH,dpr,selection,maxSize=4096){const w=Math.max(1,cssW),h=Math.max(1,cssH),native=Math.max(.5,dpr||1);let multiplier=selection==='native'?native:['50','60','70','85','100'].includes(selection)?native*Number(selection)/100:Number(selection)/Math.min(w,h);if(!Number.isFinite(multiplier)||multiplier<=0)multiplier=native;multiplier=Math.min(multiplier,maxSize/Math.max(w,h));return {scale:1/multiplier,width:Math.max(1,Math.floor(w*multiplier)),height:Math.max(1,Math.floor(h*multiplier))};}

let appliedRender=null;
function readRenderProfile(){return renderProfile(Object.fromEntries(settingIds.map(id=>[id,$(id).value])),touchMode,new URLSearchParams(location.search).get('safe')==='1');}
let bootStage=(window.hofBoot||String)('UI & LOADOUT');
function yieldWarmup236(){return new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;resolve();};requestAnimationFrame(finish);setTimeout(finish,90);});}
async function waitForSceneTextures236(timeoutMs=8000){
 const textures=(scene?.textures||[]).filter(t=>t&&!t.isDisposed?.()&&typeof t.isReady==='function');
 const start=performance.now();let readyCount=0;
 while(performance.now()-start<timeoutMs&&!playing&&!deploying){
  readyCount=0;for(const t of textures){try{if(t.isReady())readyCount++;}catch{readyCount++;}}
  if(readyCount>=textures.length)break;
  await new Promise(resolve=>setTimeout(resolve,45));
 }
 return {total:textures.length,ready:readyCount,pending:Math.max(0,textures.length-readyCount),waitMs:performance.now()-start};
}
// Builds the shader of everything in the match scene, seen or not, a few milliseconds at a time.
async function buildShaders360(slice,go){
 let from=performance.now();
 for(const m of scene.meshes.slice()){if(!go())return;if(m.isDisposed()||!m.material||!m.getTotalVertices?.())continue;try{m.isReady(true);}catch{}
  if(performance.now()-from>slice){await yieldWarmup236();from=performance.now();}}
}
// A frame for the menus between two steps of the boot. A game taken off the page meanwhile (dispose352) stops here.
async function breath355(){await yieldWarmup236();if(gone352)throw Error('replaced by a newer start');}
// v355: the big files start coming down before the engine is even running: the operator and his weapon, then the map's models
// and baked light. The loaders ask for the same addresses later and find them in the browser's cache.
async function warmFiles355(){
 const get=list=>Promise.all(list.map(u=>fetch(u,{credentials:'same-origin'}).then(r=>r.arrayBuffer()).catch(()=>{}))),low=readRenderProfile().q==='low',map=modules['graphics.js'].MAPID373;
 const engineFile=document.querySelector('link[href="vendor/babylon.js"]');if(engineFile&&!engineFile.dataset.done)await new Promise(ok=>{listen(engineFile,'load',ok);setTimeout(ok,8000);});// the engine has the line to itself first
 const def=OPERATOR_SKINS320[operatorSkinId320()];await get([operatorFile373(def,LOBBY_OPERATOR327)+'?v=327',...weapon?.file?[weaponUrl355(weapon)]:[],...(low?['albedo_1k','normal_1k']:['albedo_2k','normal_2k','orm_2k']).map(k=>'assets/operators/'+(def.model?def.model+'373':'v327')+'/'+k+'.webp')]);
 await get([...propFiles355(low),`assets/gi/${map}_vol.webp?v=402`,`assets/gi/${map}_ground${low?'low':''}.webp?v=402`]);
}
const weaponUrl355=w=>'assets/models/weapons/'+weaponFile370(w)+'?v='+(w.file.endsWith('_v234.glb')?'234':'230');// as asset() asks for it
// What Play is about to load, fetched while the player is still in the menus: the hands, the pistol, the grenade and the reloads.
function warmMatch355(){
 const own=pick342('primary'),side=pick342('secondary'),skin=OPERATOR_SKINS320[operatorSkinId320()];
 for(const u of [weaponUrl355(side),...['right','left'].map(k=>`${armDir407()}fps_arm_${k}_v323.glb?v=230`),...['albedo','normal','orm'].map(k=>`assets/models/hands/glove_${k}_v323.jpg`),FRAG_FILE342+'?v=230','assets/models/hands/throw_v343.json','assets/textures/blast_v342.webp','assets/models/operators/hof_deaths_v337.glb','assets/models/operators/hof_moves_v393.glb',...[own,side].map(w=>`assets/models/hands/reload_v339/${w.id}.json?v=372`),(skin.model||HOF_OPERATOR300!==LOBBY_OPERATOR327)&&HOF_OPERATOR300+'?v=327',skin.model&&HOF_OPERATOR300!==LOBBY_OPERATOR327&&operatorFile373(skin,HOF_OPERATOR300)+'?v=327',skin.tex,skin.nrm])if(u)fetch(u,{credentials:'same-origin'}).then(r=>r.arrayBuffer()).catch(()=>{});
}
async function preloadCurrentWeapon236(){
 if([lobbyEquipment,...lobbyStageActors.map(a=>a.weapon)].some(e=>e&&e.w?.id===weapon?.id))return {ready:true,source:'lobby-loadout'};
 if(!weapon?.file)return {ready:false,source:'none'};
 try{
  const response=await fetch(weaponUrl355(weapon),{credentials:'same-origin'});
  return {ready:response.ok,source:'asset-cache',status:response.status};
 }catch(error){return {ready:false,source:'fallback',error:String(error?.message||error)};}
}
async function preloadCamoTextures236(){
 if(touchMode)return {state:'on-demand'};// 4.4 MB of paints a phone may never show
 const files=new Set();
 for(const skin of catalog?.SKINS||[]){
  if(!skin?.file)continue;
  files.add(skin.file);
 }
 const list=[...files];let loaded=0,failed=0;
 for(let i=0;i<list.length;i+=4){if(playing||deploying)break;
  const batch=list.slice(i,i+4);
  const results=await Promise.all(batch.map(async file=>{try{const response=await fetch(file,{credentials:'same-origin'});if(!response.ok)throw new Error('HTTP '+response.status);return true;}catch(_){return false;}}));
  for(const ok of results)if(ok)loaded++;else failed++;
  await yieldWarmup236();
 }
 return {requested:list.length,loaded,failed};
}
async function startupPreload236(){
 const started=performance.now();let weaponReport={ready:false,source:'deferred'},lobbyShaderReport={materials:0,failed:0};
 try{
  $('deploy').disabled=true;$('deploy').textContent='PREPARING PLAYER…';
  $('status').textContent=(engine?engine.constructor?.name==='WebGPUEngine'?'WEBGPU':'WEBGL':'WEBGL')+' · HOF UI 2.4.6 · PREPARING';
  // Only wait briefly for the selected local weapon preview. Match AI and global shader/camo warming are non-critical.
  await Promise.race([lobbyStageWeaponTask.catch(()=>{}),new Promise(resolve=>setTimeout(resolve,650))]);
  weaponReport=await Promise.race([preloadCurrentWeapon236(),new Promise(resolve=>setTimeout(()=>resolve({ready:false,source:'deferred-timeout'}),900))]);
 }catch(error){console.warn('[AEGIS] Critical lobby preload fallback; runtime loading remains active.',error);}
 finally{
  startupWarmupDone236=true;
  startupWarmupReport236={state:'ready',botsReady:0,armsReady:0,weapon:weaponReport,camos:{state:'deferred'},textures:{state:'deferred'},shaders:{state:'deferred'},lobbyShaders:lobbyShaderReport,elapsedMs:performance.now()-started,aiSpawn:'after-deploy-only'};
  window.__aegisPreloadReport245=()=>({...startupWarmupReport236});
  $('deploy').disabled=false;$('deploy').textContent='DEPLOY  →';
  $('status').textContent=(engine?engine.constructor?.name==='WebGPUEngine'?'WEBGPU':'WEBGL':'WEBGL')+' · HOF UI 2.4.6 · LOCAL READY';
  message('Ready.');if(touchMode)guard328(appliedRender.q,8000);
  if(stepped328)hudToast233('GRAPHICS LOWERED TO '+stepped328.toUpperCase()+' SO THE GAME KEEPS RUNNING',7000);
 }
 // Expensive optional work is idle-time work, never a gate on entering the lobby or starting a match.
 setTimeout(()=>backgroundWarmup245(),1200);
}
async function backgroundWarmup245(){
 if(playing||deploying||!hofShowcaseActive())return;
 const report={weapon:{state:'skipped'},camos:{state:'skipped'},textures:{state:'skipped'},shaders:{state:'skipped'}};
 try{report.weapon=await preloadCurrentWeapon236();}catch(e){report.weapon={state:'fallback',error:String(e?.message||e)};}
 if(playing||deploying)return;
 // One at a time, so the menus stay smooth; the less is left for the cover of the first match.
 const idle=()=>!playing&&!deploying;
 try{report.textures=await waitForSceneTextures236(2600);}catch(e){report.textures={state:'fallback'};}
 if(!idle())return;
 await buildShaders360(8,idle);report.shaders={state:idle()?'ready':'stopped'};
 if(!idle())return;
 await operatorContainer324(otherSkin373()).catch(()=>{});
 if(!idle())return;
 try{report.camos=await preloadCamoTextures236();}catch(e){report.camos={state:'fallback',error:String(e?.message||e)};}
 startupWarmupReport236={...startupWarmupReport236,background:report};
 window.__aegisPreloadReport245=()=>({...startupWarmupReport236});
}
// Pictures are decoded beside the main thread: from an <img>, Chrome decodes each one while it is uploaded, a quarter of all the
// work at start and behind the cover. Only there: Safari and Firefox had faults with bitmaps.
// v407: a weak phone gets the pictures that have no compressed copy at 512 px at most: a quarter of the memory of 1024.
function smallPictures407(engine){const make=engine.createImageBitmap;engine.createImageBitmap=async function(...a){const i=await make.apply(this,a),k=512/Math.max(i.width,i.height);if(k>=1)return i;
 try{const o=await createImageBitmap(i,{resizeWidth:Math.round(i.width*k),resizeHeight:Math.round(i.height*k),resizeQuality:'medium',premultiplyAlpha:'none',colorSpaceConversion:'none'});i.close();return o;}catch{return i;}};}
function bitmaps362(engine){
 if(engine.isWebGPU||!navigator.userAgentData||typeof createImageBitmap!=='function')return;
 const F=engine._features,make=engine._createTextureBase,upload=engine._prepareWebGLTexture;
 engine._createTextureBase=function(...a){F.forceBitmapOverHTMLImageElement=true;try{return make.apply(this,a);}finally{F.forceBitmapOverHTMLImageElement=false;}};// not for .env files: Babylon turns their reflections upside down
 engine._prepareWebGLTexture=function(...a){upload.apply(this,a);if(!a[0]._buffer)a[3]?.close?.();};// its memory goes now, not at the next clean-up
}
async function boot(){catalog={"WEAPONS":[{"id":"ak47","name":"RK-7 RAVAGER","ar":"بندقية RK-7 RAVAGER","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/ak47.png","model":"ar_ak","mag":30,"res":90,"rpm":600,"dmg":23,"hs":1.5,"sp":0.011,"ads":0.0018,"rv":0.015,"rh":0.006,"rld":1900,"auto":true,"pellets":1,"rng":150,"spd":0.96,"vel":320,"swapMs":360,"pen":true,"st":{"dmg":91,"rpm":66,"rng":84,"ctrl":68,"mob":74},"file":"ak47_v430.glb","lod":"ak47_lod.glb"},{"id":"scarl","name":"SKR-16 SENTINEL","ar":"بندقية SKR-16 SENTINEL","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/scarl.png","model":"ar_scar","mag":30,"res":90,"rpm":650,"dmg":21,"hs":1.5,"sp":0.008,"ads":0.0014,"rv":0.012,"rh":0.0045,"rld":1900,"auto":true,"pellets":1,"rng":155,"spd":0.98,"vel":345,"swapMs":345,"pen":true,"st":{"dmg":84,"rpm":72,"rng":86,"ctrl":82,"mob":77},"file":"scarl_v431.glb","lod":"scarl_lod.glb"},{"id":"aug","name":"FB-1 BASTION","ar":"بندقية FB-1 BASTION","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/aug.png","model":"bullpup","mag":30,"res":90,"rpm":820,"dmg":17,"hs":1.5,"sp":0.007,"ads":0.0012,"rv":0.009,"rh":0.0035,"rld":1900,"auto":true,"pellets":1,"rng":145,"spd":1.03,"vel":335,"swapMs":300,"pen":true,"st":{"dmg":74,"rpm":86,"rng":80,"ctrl":88,"mob":85},"file":"aug_v430.glb","lod":"aug_lod.glb"},{"id":"mp5","name":"MK-5 WHISPER","ar":"رشاش MK-5 WHISPER","cat":"smg","slot":"primary","img":"assets/ui/weapon_icons400/mp5.png","model":"smg_mp5","mag":35,"res":140,"rpm":860,"dmg":19,"hs":1.5,"sp":0.011,"ads":0.002,"rv":0.007,"rh":0.0035,"rld":1500,"auto":true,"pellets":1,"rng":95,"spd":1.11,"vel":250,"swapMs":240,"pen":false,"st":{"dmg":62,"rpm":92,"rng":58,"ctrl":90,"mob":94},"silenced":true,"file":"mp5_v430.glb","lod":"mp5_lod.glb"},{"id":"mp40","name":"KP-40 RELIC","ar":"رشاش KP-40 RELIC","cat":"smg","slot":"primary","img":"assets/ui/weapon_icons400/mp40.png","model":"smg_mp5","mag":32,"res":128,"rpm":600,"dmg":25,"hs":1.5,"sp":0.0098,"ads":0.0016,"rv":0.0074,"rh":0.0032,"rld":1550,"auto":true,"pellets":1,"rng":108,"spd":1.1,"vel":280,"swapMs":245,"pen":false,"st":{"dmg":74,"rpm":72,"rng":66,"ctrl":92,"mob":92},"wheel":"relic","file":"mp40_v400.glb","lod":"mp40_lod.glb"},{"id":"a5_astral","name":"A5 ASTRAL","ar":"بندقية A5 ASTRAL","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/a5_astral.png","model":"ar_m4","mag":32,"res":128,"rpm":780,"dmg":19,"hs":1.5,"sp":0.0065,"ads":0.001,"rv":0.009,"rh":0.0032,"rld":1700,"auto":true,"pellets":1,"rng":152,"spd":1.03,"vel":355,"swapMs":300,"pen":true,"st":{"dmg":80,"rpm":84,"rng":82,"ctrl":90,"mob":84},"wheel":"astral","file":"a5_astral_v430.glb","lod":"a5_astral_lod.glb","paint":{"file":"assets/textures/camos370/lo/astral.webp","reactive":true,"look":{"s":5,"g":[0.5,0.6,0.95],"gf":0.35,"fs":1.6,"fz":9,"sp":-0.6,"sat":1.2,"lift":0.22,"fl":0.05,"dr":0.14,"shot":true}}},{"id":"p90","name":"PX-90 HORNET","ar":"رشاش PX-90 HORNET","cat":"smg","slot":"primary","img":"assets/ui/weapon_icons400/p90.png","model":"smg_p90","mag":50,"res":150,"rpm":920,"dmg":17,"hs":1.5,"sp":0.012,"ads":0.0022,"rv":0.006,"rh":0.004,"rld":1800,"auto":true,"pellets":1,"rng":90,"spd":1.1,"vel":265,"swapMs":250,"pen":false,"st":{"dmg":58,"rpm":96,"rng":55,"ctrl":88,"mob":93},"file":"p90_v430.glb","lod":"p90_lod.glb"},{"id":"uzi","name":"MX-10 VIPER","ar":"رشاش MX-10 VIPER","cat":"smg","slot":"primary","img":"assets/ui/weapon_icons400/uzi.png","model":"smg_uzi","mag":32,"res":128,"rpm":960,"dmg":17,"hs":1.5,"sp":0.013,"ads":0.0025,"rv":0.009,"rh":0.005,"rld":1400,"auto":true,"pellets":1,"rng":82,"spd":1.15,"vel":240,"swapMs":215,"pen":false,"st":{"dmg":60,"rpm":95,"rng":50,"ctrl":82,"mob":98},"file":"uzi_v430.glb","lod":"uzi_lod.glb"},{"id":"vector","name":"UR-9 RUNNER","ar":"رشاش UR-9 RUNNER","cat":"smg","slot":"primary","img":"assets/ui/weapon_icons400/vector.png","model":"smg_vec","mag":30,"res":120,"rpm":740,"dmg":20,"hs":1.5,"sp":0.01,"ads":0.0018,"rv":0.007,"rh":0.0035,"rld":1550,"auto":true,"pellets":1,"rng":98,"spd":1.12,"vel":260,"swapMs":235,"pen":false,"st":{"dmg":68,"rpm":82,"rng":62,"ctrl":91,"mob":95},"file":"vector_v430.glb","lod":"vector_lod.glb"},{"id":"awp","name":"KESTREL .338","ar":"قناصة KESTREL .338","cat":"sniper","slot":"primary","img":"assets/ui/weapon_icons400/awp.png","model":"sniper","mag":5,"res":35,"rpm":58,"dmg":96,"hs":2.3,"sp":0.022,"ads":0.0002,"rv":0.044,"rh":0.005,"rld":2300,"auto":false,"pellets":1,"rng":220,"spd":0.92,"vel":500,"swapMs":460,"pen":true,"st":{"dmg":99,"rpm":25,"rng":99,"ctrl":76,"mob":60},"boltAction":true,"file":"awp_v430.glb","defaultOptic":"sniper_8x","lod":"awp_lod.glb"},{"id":"hellrider","name":"HELLRIDER","ar":"قناصة HELLRIDER","cat":"sniper","slot":"primary","img":"assets/ui/weapon_icons400/hellrider.png","model":"sniper","mag":5,"res":30,"rpm":62,"dmg":92,"hs":2.3,"sp":0.022,"ads":0.0002,"rv":0.044,"rh":0.005,"rld":2400,"auto":false,"pellets":1,"rng":210,"spd":0.95,"vel":470,"swapMs":420,"pen":true,"st":{"dmg":96,"rpm":28,"rng":95,"ctrl":78,"mob":68},"boltAction":true,"file":"hellrider_v430.glb","defaultOptic":"optic_3x","lod":"hellrider_lod.glb","wheel":"hell","paint":{"file":"assets/textures/camos370/lo/magma_core.webp","reactive":true,"look":{"s":5,"g":[1,0.42,0.1],"gf":0.3,"fs":1.6,"fz":9,"sp":0,"sat":1.2,"lift":0.25,"fl":0.06,"dr":0.12,"shot":"fire"}}},{"id":"stg_solstice","name":"STG SOLSTICE","ar":"بندقية STG SOLSTICE","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/stg_solstice.png","model":"ar_ak","mag":30,"res":120,"rpm":600,"dmg":23,"hs":1.5,"sp":0.0078,"ads":0.0012,"rv":0.0105,"rh":0.0038,"rld":1800,"auto":true,"pellets":1,"rng":152,"spd":1.0,"vel":340,"swapMs":330,"pen":true,"st":{"dmg":86,"rpm":70,"rng":84,"ctrl":85,"mob":81},"file":"stg_solstice_v430.glb","lod":"stg_solstice_lod.glb","wheel":"solstice","adv":true},{"id":"m24","name":"WARDEN DMR","ar":"قناصة WARDEN DMR","cat":"sniper","slot":"primary","img":"assets/ui/weapon_icons400/m24.png","model":"sniper","mag":10,"res":50,"rpm":210,"dmg":64,"hs":2.1,"sp":0.015,"ads":0.0004,"rv":0.028,"rh":0.004,"rld":2000,"auto":false,"pellets":1,"rng":200,"spd":0.96,"vel":450,"swapMs":400,"pen":true,"st":{"dmg":85,"rpm":50,"rng":94,"ctrl":85,"mob":72},"file":"m24_v430.glb","defaultOptic":"optic_6x","lod":"m24_lod.glb"},{"id":"m870","name":"R-87 BREACHER","ar":"شوتجن R-87 BREACHER","cat":"shotgun","slot":"primary","img":"assets/ui/weapon_icons400/m870.png","model":"shotgun","mag":8,"res":48,"rpm":88,"dmg":20,"hs":1.25,"sp":0.106,"ads":0.068,"rv":0.038,"rh":0.009,"rld":2200,"auto":false,"pellets":12,"rng":60,"spd":1.05,"vel":210,"swapMs":340,"pen":false,"st":{"dmg":96,"rpm":40,"rng":54,"ctrl":72,"mob":88},"pumpAction":true,"file":"m870_v430.glb","lod":"m870_lod.glb"},{"id":"deagle","name":"SP-23 SPECTER","ar":"مسدس SP-23 SPECTER","cat":"pistol","slot":"secondary","img":"assets/ui/weapon_icons400/deagle.png","model":"pistol","mag":10,"res":50,"rpm":310,"dmg":34,"hs":1.8,"sp":0.009,"ads":0.0014,"rv":0.02,"rh":0.0045,"rld":1500,"auto":false,"pellets":1,"rng":95,"spd":1.15,"vel":270,"swapMs":175,"pen":true,"st":{"dmg":86,"rpm":58,"rng":64,"ctrl":76,"mob":96},"silenced":true,"file":"deagle_v430.glb","lod":"deagle_lod.glb"},{"id":"m9","name":"M-9 LANCE","ar":"مسدس M-9 LANCE","cat":"pistol","slot":"secondary","img":"assets/ui/weapon_icons400/m9.png","model":"pistol","mag":15,"res":75,"rpm":440,"dmg":23,"hs":1.8,"sp":0.008,"ads":0.0014,"rv":0.011,"rh":0.0035,"rld":1300,"auto":false,"pellets":1,"rng":86,"spd":1.18,"vel":250,"swapMs":155,"pen":false,"st":{"dmg":68,"rpm":76,"rng":56,"ctrl":92,"mob":99},"file":"m9_v430.glb","lod":"m9_lod.glb"},{"id":"python","name":"R-357 DRAKE","ar":"مسدس R-357 DRAKE","cat":"pistol","slot":"secondary","img":"assets/ui/weapon_icons400/python.png","model":"revolver","mag":6,"res":36,"rpm":220,"dmg":42,"hs":2,"sp":0.008,"ads":0.0014,"rv":0.024,"rh":0.0045,"rld":2200,"auto":false,"pellets":1,"rng":105,"spd":1.15,"vel":275,"swapMs":175,"pen":true,"st":{"dmg":91,"rpm":48,"rng":70,"ctrl":74,"mob":96},"file":"python_v430.glb","lod":"python_lod.glb"},{"id":"usp","name":"P-26 AEGIS","ar":"مسدس P-26 AEGIS","cat":"pistol","slot":"secondary","img":"assets/ui/weapon_icons400/usp.png","model":"pistol","mag":13,"res":65,"rpm":420,"dmg":25,"hs":1.8,"sp":0.008,"ads":0.0014,"rv":0.011,"rh":0.0035,"rld":1300,"auto":false,"pellets":1,"rng":88,"spd":1.18,"vel":255,"swapMs":155,"pen":false,"st":{"dmg":70,"rpm":74,"rng":58,"ctrl":91,"mob":99},"file":"usp_v430.glb","lod":"usp_lod.glb"},{"id":"a5_carbine","name":"A5 Carbine","ar":"بندقية A5 Carbine","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/a5_carbine.png","model":"ar_m4","mag":32,"res":128,"rpm":780,"dmg":19,"hs":1.5,"sp":0.0065,"ads":0.001,"rv":0.009,"rh":0.0032,"rld":1700,"auto":true,"pellets":1,"rng":152,"spd":1.03,"vel":355,"swapMs":300,"pen":true,"st":{"dmg":80,"rpm":84,"rng":82,"ctrl":90,"mob":84},"file":"a5_carbine_v430.glb","lod":"a5_carbine_lod.glb"},{"id":"honey_badger","name":"HB-300 RATEL","ar":"بندقية HB-300 RATEL","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/honey_badger.png","model":"ar_m4","mag":30,"res":120,"rpm":810,"dmg":19,"hs":1.5,"sp":0.007,"ads":0.0011,"rv":0.008,"rh":0.003,"rld":1650,"auto":true,"pellets":1,"rng":132,"spd":1.06,"vel":325,"swapMs":270,"pen":true,"st":{"dmg":77,"rpm":86,"rng":74,"ctrl":92,"mob":89},"silenced":true,"file":"honey_badger_v430.glb","lod":"honey_badger_lod.glb"},{"id":"m16","name":"MR-16 VANGUARD","ar":"بندقية MR-16 VANGUARD","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/m16.png","model":"ar_m4","mag":30,"res":120,"rpm":720,"dmg":21,"hs":1.5,"sp":0.0065,"ads":0.001,"rv":0.009,"rh":0.0032,"rld":1850,"auto":true,"pellets":1,"rng":162,"spd":0.99,"vel":360,"swapMs":330,"pen":true,"st":{"dmg":82,"rpm":78,"rng":88,"ctrl":88,"mob":79},"file":"m16_v430.glb","lod":"m16_lod.glb"},{"id":"m16gl","name":"MR-16 VANGUARD GL","ar":"بندقية MR-16 VANGUARD GL","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/m16gl.png","model":"ar_m4","mag":30,"res":120,"rpm":700,"dmg":20,"hs":1.5,"sp":0.0075,"ads":0.0012,"rv":0.011,"rh":0.0038,"rld":1900,"auto":true,"pellets":1,"rng":160,"spd":0.96,"vel":355,"swapMs":350,"pen":true,"st":{"dmg":85,"rpm":76,"rng":87,"ctrl":84,"mob":75},"file":"m16gl_v430.glb","lod":"m16gl_lod.glb"},{"id":"m249","name":"LM-49 ANVIL","ar":"رشاش ثقيل LM-49 ANVIL","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/m249.png","model":"ar_m4","mag":100,"res":200,"rpm":800,"dmg":17,"hs":1.5,"sp":0.011,"ads":0.0018,"rv":0.011,"rh":0.0045,"rld":3300,"auto":true,"pellets":1,"rng":158,"spd":0.89,"vel":350,"swapMs":440,"pen":true,"st":{"dmg":82,"rpm":84,"rng":85,"ctrl":78,"mob":62},"file":"m249_v430.glb","lod":"m249_lod.glb"},{"id":"minigun","name":"RX-134 STORM","ar":"مدفع RX-134 STORM الدوار","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/minigun.png","model":"ar_m4","mag":150,"res":300,"rpm":1250,"dmg":12,"hs":1.5,"sp":0.016,"ads":0.004,"rv":0.009,"rh":0.0055,"rld":3000,"auto":true,"pellets":1,"rng":135,"spd":0.84,"vel":330,"swapMs":500,"pen":true,"st":{"dmg":88,"rpm":99,"rng":76,"ctrl":72,"mob":52},"file":"minigun_v430.glb","lod":"minigun_lod.glb"},{"id":"spas12","name":"SP-12 TEMPEST","ar":"شوتجن SP-12 TEMPEST","cat":"shotgun","slot":"primary","img":"assets/ui/weapon_icons400/spas12.png","model":"shotgun","mag":8,"res":48,"rpm":135,"dmg":15,"hs":1.25,"sp":0.11,"ads":0.074,"rv":0.034,"rh":0.008,"rld":2100,"auto":false,"pellets":12,"rng":60,"spd":1.04,"vel":220,"swapMs":330,"pen":false,"st":{"dmg":94,"rpm":52,"rng":54,"ctrl":76,"mob":86},"file":"spas12_v430.glb","lod":"spas12_lod.glb"},{"id":"m1014","name":"BN-14 RAZOR","ar":"شوتجن BN-14 RAZOR","cat":"shotgun","slot":"primary","img":"assets/ui/weapon_icons400/m1014.png","model":"shotgun","mag":7,"res":42,"rpm":150,"dmg":14,"hs":1.25,"sp":0.106,"ads":0.07,"rv":0.03,"rh":0.0075,"rld":2100,"auto":false,"pellets":12,"rng":62,"spd":1.05,"vel":225,"swapMs":320,"pen":false,"st":{"dmg":92,"rpm":56,"rng":56,"ctrl":80,"mob":88},"file":"m1014_v430.glb","lod":"m1014_lod.glb"},{"id":"double_barrel","name":"Double Barrel","ar":"شوتجن مزدوج","cat":"shotgun","slot":"primary","img":"assets/ui/weapon_icons400/double_barrel.png","model":"shotgun","mag":2,"res":36,"rpm":240,"dmg":17,"hs":1.25,"sp":0.132,"ads":0.092,"rv":0.048,"rh":0.011,"rld":1900,"auto":false,"pellets":14,"rng":56,"spd":1.08,"vel":215,"swapMs":290,"pen":false,"st":{"dmg":99,"rpm":64,"rng":48,"ctrl":66,"mob":92},"file":"double_barrel_v430.glb","lod":"double_barrel_lod.glb"},{"id":"over_under","name":"Over-Under","ar":"شوتجن صيد كلاسيك","cat":"shotgun","slot":"primary","img":"assets/ui/weapon_icons400/over_under.png","model":"shotgun","mag":2,"res":36,"rpm":210,"dmg":20,"hs":1.25,"sp":0.094,"ads":0.058,"rv":0.042,"rh":0.0095,"rld":1950,"auto":false,"pellets":12,"rng":68,"spd":1.07,"vel":230,"swapMs":295,"pen":false,"st":{"dmg":97,"rpm":60,"rng":62,"ctrl":72,"mob":91},"file":"over_under_v430.glb","lod":"over_under_lod.glb"},{"id":"stg44","name":"StG 44","ar":"بندقية StG 44 الكلاسيكية","cat":"ar","slot":"primary","img":"assets/ui/weapon_icons400/stg44.png","model":"ar_ak","mag":30,"res":120,"rpm":580,"dmg":23,"hs":1.5,"sp":0.0085,"ads":0.0014,"rv":0.0115,"rh":0.0042,"rld":1850,"auto":true,"pellets":1,"rng":152,"spd":0.99,"vel":340,"swapMs":330,"pen":true,"st":{"dmg":85,"rpm":68,"rng":83,"ctrl":80,"mob":79},"file":"stg44_v430.glb","lod":"stg44_lod.glb"}],"ATTACHMENTS":{"barrel":[{"id":"none","name":"Standard Barrel","ar":"ماسورة قياسية","img":"assets/attachments/none.png","desc":"الماسورة القياسية المتوازنة للسلاح","dmgMul":1,"velMul":1,"spdMul":1,"recMul":1},{"id":"heavy_barrel","name":"Marksman Heavy Barrel","ar":"ماسورة قناص ثقيلة","img":"assets/attachments/heavy_barrel.png","desc":"زيادة الضرر +12% وسرعة الطلقة +22%","dmgMul":1.12,"velMul":1.22,"spdMul":0.94,"recMul":0.88},{"id":"short_barrel","name":"CQB Short Barrel","ar":"ماسورة اقتحام قصيرة","img":"assets/attachments/short_barrel.png","desc":"سرعة حركة وتبديل +10% للمواجهات القريبة","dmgMul":0.96,"velMul":0.92,"spdMul":1.1,"recMul":1.08}],"muzzle":[{"id":"none","name":"Standard Muzzle","ar":"فوهة قياسية","img":"assets/attachments/none.png","desc":"بدون تعديل على الفوهة","recMul":1,"rngMul":1,"silenced":false},{"id":"monolithic","name":"Longline Suppressor","ar":"كاتم صوت تكتيكي","img":"assets/attachments/monolithic.png","desc":"كتم الصوت + إخفاء الوميض + مدى 8%","recMul":0.94,"rngMul":1.08,"silenced":true},{"id":"compensator","name":"Breaker Compensator","ar":"معوّض ارتداد رأسي","img":"assets/attachments/compensator.png","desc":"يقلل الارتداد الرأسي بنسبة 28%","recMul":0.72,"rngMul":1,"silenced":false},{"id":"muzzle_brake","name":"Muzzle Brake","ar":"كابح فوهة مزدوج","img":"assets/attachments/muzzle_brake.png","desc":"يثبّت السلاح في الرش المتواصل 22%","recMul":0.78,"rngMul":1.02,"silenced":false}],"underbarrel":[{"id":"none","name":"No Underbarrel","ar":"بدون مقبض سفلي","img":"assets/attachments/none.png","desc":"حركة حرة بدون وزن إضافي","recMul":1,"spMul":1,"spdMul":1,"crouchRecMul":1},{"id":"vert_grip","name":"Vertical Foregrip","ar":"مقبض رأسي تكتيكي","img":"assets/attachments/vert_grip.png","desc":"تحكم قوي بالارتداد + دقة Hipfire","recMul":0.8,"spMul":0.78,"spdMul":0.97,"crouchRecMul":0.9},{"id":"angled_grip","name":"Angled Grip","ar":"مقبض مائل سريع","img":"assets/attachments/angled_grip.png","desc":"تثبيت أفقي + حركة أسرع أثناء التصويب","recMul":0.86,"spMul":0.9,"spdMul":1.03,"crouchRecMul":0.92},{"id":"stubby_grip","name":"Stub Grip","ar":"مقبض قصير مدمج","img":"assets/attachments/stubby_grip.png","desc":"ثبات فائق للرش السريع +18% تحكم","recMul":0.82,"spMul":0.84,"spdMul":1,"crouchRecMul":0.9},{"id":"bipod","name":"Tactical Bipod","ar":"حامل ثنائي للثبات","img":"assets/attachments/bipod.png","desc":"ثبات فائق (-55% ارتداد) عند الانحناء/الانبطاح","recMul":0.92,"spMul":0.95,"spdMul":0.95,"crouchRecMul":0.45}],"laser":[{"id":"none","name":"No Laser","ar":"بدون ليزر","img":"assets/attachments/none.png","desc":"بدون مؤشر ليزر مرئي","spMul":1,"adsFovBonus":0,"laserCol":0},{"id":"tac_laser","name":"Green Tac Laser","ar":"ليزر أخضر تكتيكي","img":"assets/attachments/tac_laser.png","desc":"شعاع ليزر أخضر 3D + دقة Hipfire 35%","spMul":0.65,"adsFovBonus":2,"laserCol":2278750},{"id":"red_laser","name":"Red Tac Laser","ar":"ليزر أحمر قتالي","img":"assets/attachments/red_laser.png","desc":"شعاع ليزر أحمر + دقة تصويب فورية 40%","spMul":0.6,"adsFovBonus":3,"laserCol":15680580}],"mag":[{"id":"none","name":"Standard Mag","ar":"مخزن قياسي","img":"assets/attachments/none.png","desc":"سعة الذخيرة القياسية للسلاح","magMul":1,"rldMul":1,"spdMul":1},{"id":"ext_mag","name":"45-Round Extended","ar":"مخزن موسّع +50%","img":"assets/attachments/ext_mag.png","desc":"زيادة سعة المخزن والاحتياطي بنسبة 50%","magMul":1.5,"rldMul":1.08,"spdMul":0.97},{"id":"drum_mag","name":"100-Round Drum Mag","ar":"مخزن دائري ضخم","img":"assets/attachments/drum_mag.png","desc":"مخزن دائري ضخم +100% ذخيرة متواصلة","magMul":2,"rldMul":1.22,"spdMul":0.91},{"id":"fast_mag","name":"Quick-Swap Mag","ar":"مخزن تلقيم سريع","img":"assets/attachments/fast_mag.png","desc":"سرعة إعادة تلقيم أسرع بنسبة 30%","magMul":1,"rldMul":0.7,"spdMul":1.03}],"charm":[{"id":"none","name":"No Charm","ar":"بدون ميدالية","img":"assets/attachments/none.png","desc":"بدون ميدالية معلقة"},{"id":"charm_stardrop","name":"Atomic Crystal","ar":"ميدالية كريستال أزرق","img":"assets/ui/badge_hex_star.png","desc":"ميدالية كريستال زرقاء متوهجة 3D"},{"id":"charm_terminal","name":"Micro Terminal","ar":"ميدالية جهاز تكتيكي","img":"assets/ui/badge_hex_crest.png","desc":"جهاز رادار مصغر معلق بالسلاح 3D"},{"id":"charm_bear","name":"Honey Cub Charm","ar":"ميدالية الدب الذهبي","img":"assets/ui/badge_star_shield.png","desc":"ميدالية ثلاثية الأبعاد مميزة"}],"grip":[{"id":"none","name":"No Rear Grip"},{"id":"rubber_grip","name":"Rubber Grip Tape","recMul":0.9,"spMul":0.94,"crouchRecMul":0.94,"swayMul":0.92,"spdMul":0.98},{"id":"stippled_grip","name":"Stippled Grip","recMul":0.93,"spMul":0.92,"swayMul":0.95,"spdMul":0.99},{"id":"quickdraw_grip","name":"Quickdraw Wrap","adsFovBonus":1.5,"spMul":0.96,"recMul":1.04,"spdMul":1.02,"swayMul":1.02}]},"SCOPES":[{"id":"red_dot","name":"RED DOT SIGHT","ar":"منظار نقطة حمراء","zoom":"1x","fov":50,"adsSpeed":95,"accBonus":"+10%","img":"assets/optics/red_dot.png","mode":"red_dot","adsY":-0.063},{"id":"holo","name":"HOLOGRAPHIC SIGHT","ar":"منظار هولو","zoom":"1x","fov":47,"adsSpeed":91,"accBonus":"+15%","img":"assets/optics/holo.png","mode":"holo","adsY":-0.068},{"id":"optic_3x","name":"3x OPTIC SCOPE","ar":"منظار 3x","zoom":"3x","fov":32,"adsSpeed":80,"accBonus":"+24%","img":"assets/optics/optic_3x.png","mode":"optic_3","adsY":-0.074},{"id":"optic_6x","name":"6x TACTICAL SCOPE","ar":"منظار 6x تكتيكي","zoom":"6x","fov":20,"adsSpeed":68,"accBonus":"+34%","img":"assets/optics/optic_4x.png","mode":"optic_6","adsY":-0.075},{"id":"sniper_8x","name":"8x SNIPER SCOPE","ar":"منظار 8x قناصة","zoom":"8x","fov":13,"adsSpeed":54,"accBonus":"+45%","img":"assets/optics/sniper_8x.png","mode":"sniper","adsY":-0.075},{"id":"dragon_4x","name":"4x ABYSSAL DRAGON SCOPE","ar":"منظار 4x تنين الهاوية","zoom":"4x","fov":26,"adsSpeed":84,"accBonus":"+32%","img":"assets/optics/dragon_4x.png","mode":"optic_4","adsY":-0.072,"exclusiveTo":"a5_frost_dragon"},{"id":"iron_sight","name":"IRON SIGHT (NO OPTIC)","ar":"بدون سكوب (نيشان السلاح)","zoom":"1x","fov":54,"adsSpeed":100,"accBonus":"0%","img":"assets/attachments/none.png","mode":"iron_sight","adsY":-0.056}],"SKINS":[{"id":"forest_raid","name":"Forest Raid","ar":"غابة الاقتحام","tier":"standard","rank":1,"file":"assets/textures/camos370/forest_raid.webp","thumb":"assets/ui/camos370/forest_raid.webp","hex":"#5b6b3a","rim":[0.45,0.6,0.3],"reactive":false,"killWord":"FOREST RAID","free":true,"look":{"s":2.2,"m":[0.04,0.04],"r":[0.66,0.66]}},{"id":"dune_stripe","name":"Dune Stripe","ar":"خطوط الكثبان","tier":"standard","rank":2,"file":"assets/textures/camos370/dune_stripe.webp","thumb":"assets/ui/camos370/dune_stripe.webp","hex":"#c9a46a","rim":[0.95,0.72,0.4],"reactive":false,"killWord":"DUNE STRIPE","free":true,"look":{"s":2.0,"m":[0.04,0.04],"r":[0.64,0.64]}},{"id":"city_grid","name":"City Grid","ar":"شبكة المدينة","tier":"standard","rank":3,"file":"assets/textures/camos370/city_grid.webp","thumb":"assets/ui/camos370/city_grid.webp","hex":"#8b9399","rim":[0.7,0.76,0.8],"reactive":false,"killWord":"CITY GRID","free":true,"look":{"s":2.4,"m":[0.05,0.05],"r":[0.6,0.6]}},{"id":"ice_splinter","name":"Ice Splinter","ar":"شظايا الجليد","tier":"standard","rank":4,"file":"assets/textures/camos370/ice_splinter.webp","thumb":"assets/ui/camos370/ice_splinter.webp","hex":"#c9d6e0","rim":[0.75,0.88,1.0],"reactive":false,"killWord":"ICE SPLINTER","free":true,"look":{"s":2.1,"m":[0.04,0.04],"r":[0.58,0.58]}},{"id":"contour","name":"Contour","ar":"خطوط الكنتور","tier":"standard","rank":5,"file":"assets/textures/camos370/contour.webp","thumb":"assets/ui/camos370/contour.webp","hex":"#9a8a62","rim":[0.85,0.72,0.45],"reactive":false,"killWord":"CONTOUR","free":true,"look":{"s":2.3,"m":[0.05,0.7],"r":[0.62,0.38]}},{"id":"carbon_weave","name":"Carbon Weave","ar":"نسيج الكربون","tier":"elite","rank":6,"file":"assets/textures/camos370/carbon_weave.webp","thumb":"assets/ui/camos370/carbon_weave.webp","hex":"#4b5563","rim":[0.55,0.62,0.72],"reactive":false,"killWord":"CARBON WEAVE","free":true,"look":{"s":5.4,"m":[0.0,0.0],"r":[0.2,0.27],"k":1.35}},{"id":"noir_marble","name":"Noir Marble","ar":"رخام أسود","tier":"elite","rank":7,"file":"assets/textures/camos370/noir_marble.webp","thumb":"assets/ui/camos370/noir_marble.webp","hex":"#d9a94a","rim":[1.0,0.8,0.35],"reactive":false,"killWord":"NOIR MARBLE","free":true,"look":{"s":1.6,"m":[0.0,1.0],"r":[0.09,0.22],"sp":-0.35}},{"id":"lapis","name":"Lapis Royal","ar":"لازورد ملكي","tier":"elite","rank":8,"file":"assets/textures/camos370/lapis.webp","thumb":"assets/ui/camos370/lapis.webp","hex":"#2c4cbb","rim":[0.35,0.5,1.0],"reactive":false,"killWord":"LAPIS ROYAL","free":true,"look":{"s":2.0,"m":[0.04,1.0],"r":[0.16,0.24],"sp":-1.0,"k":1.12}},{"id":"magma_core","name":"Magma Core","ar":"قلب الحمم","tier":"elite","rank":9,"file":"assets/textures/camos370/magma_core.webp","thumb":"assets/ui/camos370/magma_core.webp","hex":"#ff6a1a","rim":[1.0,0.38,0.08],"reactive":true,"killWord":"MAGMA KILL","free":true,"look":{"s":1.9,"m":[0.08,0.0],"r":[0.72,0.42],"g":[3.4,1.05,0.2],"gf":0.5,"fs":3.0,"fz":24}},{"id":"circuit","name":"Circuit","ar":"دوائر كهربائية","tier":"elite","rank":10,"file":"assets/textures/camos370/circuit.webp","thumb":"assets/ui/camos370/circuit.webp","hex":"#38d6e8","rim":[0.2,0.9,1.0],"reactive":true,"killWord":"OVERCLOCK","free":true,"look":{"s":2.2,"m":[0.2,0.65],"r":[0.46,0.3],"g":[0.25,2.2,2.7],"gf":0.22,"fs":4.2,"fz":30}},{"id":"oil_slick","name":"Oil Slick","ar":"بقعة زيت","tier":"elite","rank":11,"file":"assets/textures/camos370/oil_slick.webp","thumb":"assets/ui/camos370/oil_slick.webp","hex":"#a855f7","rim":[0.75,0.4,1.0],"reactive":false,"killWord":"OIL SLICK","free":true,"look":{"s":1.5,"m":[0.86,0.86],"r":[0.2,0.2],"ir":0.55,"sp":0.12}},{"id":"cryo","name":"Cryo","ar":"تجمّد","tier":"elite","rank":12,"file":"assets/textures/camos370/cryo.webp","thumb":"assets/ui/camos370/cryo.webp","hex":"#9fd2f5","rim":[0.4,0.82,1.0],"reactive":true,"killWord":"FROZEN","free":true,"look":{"s":2.0,"m":[0.12,0.3],"r":[0.34,0.16],"g":[0.12,0.3,0.45],"gf":0.55,"fs":1.2,"fz":10,"sp":-0.7}},{"id":"gilded","name":"Gilded","ar":"المُذهّب","tier":"mastery","rank":13,"file":"assets/textures/camos370/gilded_v342.webp","thumb":"assets/ui/camos370/gilded.webp","hex":"#e0b04c","rim":[1.0,0.8,0.32],"reactive":false,"killWord":"GILDED","free":true,"look":{"s":2.4,"m":[1.0,1.0],"r":[0.2,0.46],"sp":0.12,"bp":0.0004,"k":2.1,"lift":0.02,"sat":1.0}},{"id":"onyx_inlay","name":"Onyx Inlay","ar":"أونيكس مُطعّم","tier":"mastery","rank":14,"file":"assets/textures/camos370/onyx_inlay.webp","thumb":"assets/ui/camos370/onyx_inlay.webp","hex":"#e0b458","rim":[1.0,0.78,0.36],"reactive":false,"killWord":"ONYX","free":true,"look":{"s":2.0,"m":[0.0,1.0],"r":[0.06,0.16],"sp":-0.45,"bp":0.00025,"g":[0.5,0.36,0.12],"gf":0.7,"fs":1.5,"fz":12}},{"id":"aurora","name":"Aurora","ar":"الشفق","tier":"mastery","rank":15,"file":"assets/textures/camos370/aurora.webp","thumb":"assets/ui/camos370/aurora.webp","hex":"#7dd3fc","rim":[0.55,0.85,1.0],"reactive":true,"killWord":"AURORA","free":true,"look":{"s":1.8,"m":[0.75,0.9],"r":[0.12,0.08],"ir":0.7,"sp":1.0,"g":[0.18,0.26,0.34],"gf":0.5,"fs":1.0,"fz":8}},{"id":"nexus","name":"Nexus","ar":"نيكسوس","tier":"mastery","rank":16,"file":"assets/textures/camos370/nexus.webp","thumb":"assets/ui/camos370/nexus.webp","hex":"#38c9d8","rim":[0.3,0.85,1.0],"reactive":true,"killWord":"NEXUS","free":true,"look":{"s":1.4,"m":[0.25,0.25],"r":[0.24,0.2],"g":[0.5,1.6,2.0],"gf":0.15,"fs":2.0,"fz":18,"dp":0.012,"sp":0.2}},{"id":"liquid_prism","name":"Liquid Prism","ar":"منشور سائل","tier":"mastery","rank":17,"file":"assets/textures/camos370/liquid_prism.webp","thumb":"assets/ui/camos370/liquid_prism.webp","hex":"#8b5cf6","rim":[0.55,0.45,1.0],"reactive":true,"killWord":"LIQUID PRISM","free":true,"look":{"s":1.6,"m":[0.1,0.6],"r":[0.3,0.16],"sp":0.2,"g":[0.22,0.16,0.4],"gf":0.35,"fs":1.4,"fz":10,"k":1.12,"fl":0.07}},{"id":"relic_crimson","name":"Crimson Relic","ar":"الأثر القرمزي","tier":"mastery","rank":15,"file":"assets/textures/camos370/relic_crimson.webp","thumb":"assets/ui/camos370/relic_crimson.webp","hex":"#e0383a","rim":[1,0.25,0.2],"reactive":true,"killWord":"CRIMSON RELIC","hint":"KP-40 RELIC · LUCKY WHEEL","free":false,"exclusiveTo":"mp40","wheel":"relic","look":{"s":2.4,"m":[0.9,0.9],"r":[0.22,0.5],"sp":0.3,"bp":0.0004,"k":1.04,"g":[1.6,0.2,0.15],"gf":0.35,"fs":1.4,"fz":10}},{"id":"relic_phantom","name":"Phantom Relic","ar":"الأثر الشبحي","tier":"elite","rank":11,"file":"assets/textures/camos370/relic_phantom.webp","thumb":"assets/ui/camos370/relic_phantom.webp","hex":"#a46bff","rim":[0.7,0.45,1],"reactive":true,"killWord":"PHANTOM","hint":"KP-40 RELIC · LUCKY WHEEL","free":false,"exclusiveTo":"mp40","wheel":"relic","look":{"s":2,"m":[0.12,0.3],"r":[0.34,0.16],"g":[0.5,0.2,0.9],"gf":0.55,"fs":1.2,"fz":10,"sp":-0.7}},{"id":"astral","name":"Astral","ar":"المجرّة","tier":"mastery","rank":17,"file":"assets/textures/camos370/astral.webp","thumb":"assets/ui/camos370/astral.webp","hex":"#8f7bff","rim":[0.45,0.72,1],"reactive":true,"killWord":"ASTRAL","hint":"ASTRAL WHEEL","free":false,"exclusiveTo":"a5_astral","wheel":"astral","look":{"s":6.4,"m":[0.35,0.2],"r":[0.3,0.14],"g":[0.55,0.62,0.9],"gf":0.5,"fs":1.1,"fz":9,"sp":-0.5,"k":1,"sat":1.15,"lift":0.18,"fl":0.05,"dr":0.12,"shot":true}}],"WEAPON_GLB_FIT":{"stg44":{"pos":[0,0,0],"scale":1},"mp40":{"pos":[0,0,0],"scale":1},"a5_carbine":{"pos":[0,0,0],"scale":1},"a5_frost_dragon":{"pos":[0,0.012,-0.14],"scale":1},"ak47":{"pos":[0,0,0],"scale":1},"aug":{"pos":[0,0,0],"scale":1},"awp":{"pos":[0,0,0],"scale":1},"deagle":{"pos":[0,0,0],"scale":1},"double_barrel":{"pos":[0,0,0],"scale":1},"honey_badger":{"pos":[0,0,0],"scale":1},"m1014":{"pos":[0,0,0],"scale":1},"m16":{"pos":[0,0,0],"scale":1},"m16gl":{"pos":[0,0,0],"scale":1},"m24":{"pos":[0,0,0],"scale":1},"m249":{"pos":[0,0,0],"scale":1},"m870":{"pos":[0,0,0],"scale":1},"m9":{"pos":[0,0,0],"scale":1},"minigun":{"pos":[0,0,0],"scale":1},"mp5":{"pos":[0,0,0],"scale":1},"over_under":{"pos":[0,0,0],"scale":1},"p90":{"pos":[0,0,0],"scale":1},"python":{"pos":[0,0,0],"scale":1},"scarl":{"pos":[0,0,0],"scale":1},"spas12":{"pos":[0,0,0],"scale":1},"usp":{"pos":[0,0,0],"scale":1},"uzi":{"pos":[0,0,0],"scale":1},"vector":{"pos":[0,0,0],"scale":1},"a5_astral":{"pos":[0,0,0],"scale":1},"hellrider":{"pos":[0,0,0],"scale":1},"stg_solstice":{"pos":[0,0,0],"scale":1}},"WEAPON_SOCKETS":{"a5_carbine":{"muzzle":[0,0.012,-0.573],"optic":[0,0.053,-0.11],"under":[0,-0.022,-0.34],"laser":[0.0343,0.01,-0.36],"laserSide":true,"grip":[0,-0.11,0.02],"forend":[-0.014,-0.03,-0.34],"mag":[0,-0.12,-0.08]},"a5_frost_dragon":{"muzzle":[0,0.012,-0.64],"optic":[0,0.0456,-0.02],"under":[0,-0.0075,-0.295],"laser":[0.031,0.018,-0.31],"laserSide":true,"grip":[0,-0.058,0.11],"forend":[-0.014,-0.022,-0.265],"mag":[0,-0.115,-0.07]},"ak47":{"muzzle":[0,0.012,-0.6556],"optic":[0,0.047,-0.15],"under":[0,-0.0245,-0.37],"laser":[0.0135,0.008,-0.36],"laserSide":true,"grip":[0,-0.062,-0.052],"forend":[-0.014,-0.032,-0.355],"mag":[0,-0.1,-0.22],"bounds":[[-0.0159,-0.189,-0.6556],[0.0328,0.0575,0.2195]]},"aug":{"muzzle":[0,-0.0002,-0.58],"optic":[0,0.0377,-0.21],"under":[0,-0.0443,-0.44],"laser":[0.0236,0,-0.42],"laserSide":true,"grip":[0,-0.095,-0.158],"forend":[-0.014,-0.0523,-0.42],"mag":[0,-0.12,-0.258]},"awp":{"muzzle":[0,0,-0.866],"optic":[0,0.0155,-0.15],"under":[0,-0.0471,-0.42],"laser":[0.0182,-0.02,-0.44],"laserSide":true,"grip":[0,-0.085,-0.022],"forend":[-0.014,-0.0551,-0.4],"mag":[0,-0.12,-0.122]},"deagle":{"muzzle":[0,0.0334,-0.235],"optic":[0,0.0504,-0.02],"under":[0,-0.008,-0.13],"laser":[0.0185,0,-0.13],"laserSide":false,"grip":[0,-0.055,-0.002],"forend":[-0.01,-0.059,-0.012],"mag":[0,-0.12,-0.102]},"double_barrel":{"muzzle":[0,0.0415,-0.7328],"optic":[0,0.0581,-0.22],"under":[0,0.0157,-0.4],"laser":[0.0249,0.03,-0.42],"laserSide":true,"grip":[0,-0.008,-0.065],"forend":[-0.014,0.0062,-0.38],"mag":[0,-0.12,-0.165]},"honey_badger":{"muzzle":[0,0.0001,-0.5892],"optic":[0,0.033,-0.15],"under":[0,-0.0266,-0.3],"laser":[0.023,0,-0.31],"laserSide":true,"grip":[0,-0.085,-0.045],"forend":[-0.014,-0.0346,-0.29],"mag":[0,-0.12,-0.145]},"m1014":{"muzzle":[0,0.0097,-0.7124],"optic":[0,0.038,-0.21],"under":[0,-0.0306,-0.37],"laser":[0.0242,0,-0.4],"laserSide":true,"grip":[0,-0.085,-0.045],"forend":[-0.014,-0.0386,-0.37],"mag":[0,-0.12,-0.145]},"m16":{"muzzle":[0,-0.0014,-0.7524],"optic":[0,0.0283,-0.17],"under":[0,-0.0278,-0.42],"laser":[0.0284,0,-0.46],"laserSide":true,"grip":[0,-0.088,-0.082],"forend":[-0.014,-0.0362,-0.4],"mag":[0,-0.12,-0.182]},"m16gl":{"muzzle":[0,-0.0013,-0.7524],"optic":[0,0.0546,-0.15],"under":[0,-0.0863,-0.42],"laser":[0.0171,0,-0.44],"laserSide":true,"grip":[0,-0.095,-0.075],"forend":[-0.014,-0.0942,-0.4],"mag":[0,-0.12,-0.175]},"m24":{"muzzle":[0,0,-0.803],"optic":[0,0.0185,-0.15],"under":[0,-0.0428,-0.42],"laser":[0.0162,-0.015,-0.42],"laserSide":true,"grip":[0,-0.07,0.02],"forend":[-0.014,-0.0514,-0.36],"mag":[0,-0.12,-0.08]},"m249":{"muzzle":[0,-0.0255,-0.78],"optic":[0,0.0285,-0.2],"under":[0,-0.098,-0.4],"laser":[0.0322,-0.03,-0.44],"laserSide":true,"grip":[0,-0.165,-0.072],"forend":[-0.014,-0.106,-0.4],"mag":[0,-0.12,-0.172]},"m870":{"muzzle":[0,0.0418,-0.7124],"optic":[0,0.0601,-0.165],"under":[0,-0.0087,-0.42],"laser":[0.0163,0.02,-0.4],"laserSide":true,"grip":[0,-0.018,-0.025],"forend":[-0.014,-0.0167,-0.42],"mag":[0,-0.12,-0.125]},"m9":{"muzzle":[0,0.0397,-0.18],"optic":[0,0.0489,-0.034],"under":[0,0.0027,-0.12],"laser":[0.0092,0.01,-0.12],"laserSide":false,"grip":[0,-0.05,0.035],"forend":[-0.01,-0.054,0.025],"mag":[0,-0.12,-0.065]},"minigun":{"muzzle":[0,-0.062,-0.7792],"optic":[0,0.0063,-0.2],"under":[0,-0.1,-0.42],"laser":[0.045,-0.06,-0.42],"laserSide":true,"grip":[0,0.03,0.085],"forend":[0,0.062,-0.25],"mag":[0,-0.12,-0.015]},"mp5":{"muzzle":[0,0.0069,-0.4876],"optic":[0,0.0712,-0.19],"under":[0,-0.0084,-0.35],"laser":[0.0258,0.02,-0.36],"laserSide":true,"grip":[0,-0.08,-0.098],"forend":[-0.014,-0.0163,-0.34],"mag":[0,-0.12,-0.198]},"over_under":{"muzzle":[0,0.0331,-0.7124],"optic":[0,0.0573,-0.23],"under":[0,-0.0133,-0.4],"laser":[0.0176,0.02,-0.42],"laserSide":true,"grip":[0,-0.012,-0.065],"forend":[-0.014,-0.0213,-0.38],"mag":[0,-0.12,-0.165]},"p90":{"muzzle":[0,-0.016,-0.3856],"optic":[0,0.08,-0.24],"under":[0,-0.0692,-0.3],"laser":[0.0311,0,-0.27],"laserSide":true,"grip":[0,-0.055,-0.15],"forend":[-0.014,-0.132,-0.23],"mag":[0,-0.12,-0.25]},"python":{"muzzle":[0,0.0313,-0.26],"optic":[0,0.048,-0.07],"under":[0,-0.0017,-0.12],"laser":[0.0078,0.02,-0.12],"laserSide":false,"grip":[0,-0.055,0.035],"forend":[-0.01,-0.059,0.025],"mag":[0,-0.12,-0.065]},"scarl":{"muzzle":[0,0.0128,-0.6912],"optic":[0,0.0555,-0.15],"under":[0,-0.0223,-0.37],"laser":[0.024,0.01,-0.4],"laserSide":true,"grip":[0,-0.08,-0.072],"forend":[-0.014,-0.0303,-0.36],"mag":[0,-0.12,-0.172]},"spas12":{"muzzle":[0,0.0102,-0.7124],"optic":[0,0.0224,-0.17],"under":[0,-0.0486,-0.44],"laser":[0.0225,0.01,-0.36],"laserSide":true,"grip":[0,-0.08,-0.055],"forend":[-0.014,-0.0566,-0.44],"mag":[0,-0.12,-0.155]},"usp":{"muzzle":[0,0.0267,-0.21],"optic":[0,0.059,-0.05],"under":[0,-0.0065,-0.14],"laser":[0.0184,0.01,-0.14],"laserSide":false,"grip":[0,-0.065,0.02],"forend":[-0.01,-0.069,0.01],"mag":[0,-0.12,-0.08]},"uzi":{"muzzle":[0,-0.0227,-0.3144],"optic":[0,0.0028,-0.12],"under":[0,-0.0657,-0.23],"laser":[0.0241,-0.02,-0.21],"laserSide":true,"grip":[0,-0.1,-0.105],"forend":[-0.014,-0.0738,-0.225],"mag":[0,-0.12,-0.205]},"vector":{"muzzle":[0,-0.0038,-0.4468],"optic":[0,0.0342,-0.2],"under":[0,-0.0417,-0.35],"laser":[0.0185,0.012,-0.33],"laserSide":true,"grip":[0,-0.07,-0.082],"forend":[-0.014,-0.0501,-0.34],"mag":[0,-0.12,-0.182]},"stg44":{"muzzle":[0,0.0101,-0.602],"optic":[0,0.0599,-0.03],"under":[0,0.0024,-0.3],"laser":[0.0142,0.015,-0.32],"laserSide":true,"grip":[0,-0.08,0.07],"forend":[-0.014,-0.0056,-0.3],"mag":[0,-0.12,-0.03]},"mp40":{"muzzle":[0,0.012,-0.379],"optic":[0,0.036,0.01],"under":[0,-0.008,-0.26],"laser":[0.018,0.008,-0.26],"laserSide":true,"grip":[0,-0.066,0.17],"forend":[-0.014,-0.036,-0.1],"mag":[0,-0.17,-0.095],"bounds":[[-0.0319,-0.2474,-0.379],[0.0287,0.0493,0.2815]]},"a5_astral":{"muzzle":[0,0.009,-0.595],"optic":[0,0.0467,-0.1],"under":[0,-0.0125,-0.3],"laser":[0.0245,0.01,-0.36],"laserSide":true,"grip":[0,-0.11,0.006],"forend":[-0.014,-0.02,-0.33],"mag":[0,-0.12,-0.15]},"hellrider":{"muzzle":[0,0,-0.8445],"optic":[0,0.0185,-0.25],"under":[0,-0.047,-0.46],"laser":[0.0205,-0.012,-0.48],"laserSide":true,"grip":[0,-0.052,-0.012],"forend":[-0.014,-0.045,-0.455],"mag":[0,-0.06,-0.176]},"stg_solstice":{"muzzle":[0,0.0118,-0.603],"optic":[0,0.0566,-0.0434],"under":[0,-0.0043,-0.3062],"laser":[0.0142,0.008,-0.325],"laserSide":true,"grip":[0,-0.0977,0.0492],"forend":[-0.014,-0.0118,-0.3064],"mag":[0,-0.13,-0.045]}}};options('weapon',catalog.WEAPONS.filter(w=>w.file));if(!saved.profiles&&saved.weapon)profiles[saved.weapon]=Object.fromEntries(loadoutIds.map(k=>[k,saved[k]]));try{if(lowTier309&&!localStorage.getItem('hof.tier.v1')){if(!saved.quality||saved.quality==='medium'){saved.quality='low';localStorage.setItem(localKey,JSON.stringify(saved));}localStorage.setItem('hof.tier.v1','low');}}catch{}const migrated=renderProfile(saved,touchMode,false);for(const id of settingIds)if(saved[id]&&id!=='quality'&&id!=='gfxResolution'&&id!=='gfxFSR'&&id!=='gfxSharpness')$(id).value=saved[id];try{/* one time: 100 was the old default, not a choice */if(!localStorage.getItem('hof.fov.v1')){if(String(saved.playerFov)==='100')delete saved.playerFov;localStorage.setItem('hof.fov.v1','1');}}catch{}$('playerFov').value=String(fovDegrees(saved.playerFov));updateFovLabel();$('quality').value=migrated.quality;$('gfxResolution').value=migrated.resolution;$('gfxFSR').value=migrated.fsr;$('gfxSharpness').value=String(migrated.sharpness);updatePresetSummary();$('gfxDirty').hidden=true;window.dispatchEvent(new Event('aegis:settings-loaded'));applyTouchStyle();applyWeaponLocks400();selectWeapon();selectPrimary342();listen(window,'hof:wallet',()=>{applyWeaponLocks400();applyCamoLocks233();});listen($('weapon'),'change',()=>{selectWeapon();queuePreview();});for(const id of loadoutIds)listen($(id),'change',()=>{readLoadout();queuePreview();});for(const id of settingIds)listen($(id),'change',()=>{if(id==='quality'||id.startsWith('gfx'))updatePresetSummary();readLoadout();if(id==='quality'||id.startsWith('gfx'))$('gfxDirty').hidden=false;if(id==='quality'&&!playing&&$('quality').value!==(quality.boot||appliedRender)?.quality){$('gfxDirty').textContent='Applying '+$('quality').value.toUpperCase()+' preset…';setTimeout(restart352,180);}if(id==='controlSize'||id==='controlOpacity')applyTouchStyle();});document.querySelectorAll('[data-setting-tab]').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('[data-setting-tab]').forEach(b=>b.setAttribute('aria-selected',String(b===btn)));document.querySelectorAll('[data-setting-page]').forEach(p=>p.hidden=p.dataset.settingPage!==btn.dataset.settingTab);});$('gfxApply').onclick=restart352;$('resetLoadout').onclick=()=>{profiles[weapon.id]={};selectWeapon();queuePreview();};bindGunView411();$('status').textContent='ENGINE · LOADING';warmFiles355();bootStage=(window.hofBoot||String)('RENDERER LIBRARIES');if(!window.BABYLON?.Engine)await dependency('vendor/babylon.js','https://cdn.jsdelivr.net/npm/babylonjs@8.0.0/babylon.js','https://unpkg.com/babylonjs@8.0.0/babylon.js',()=>!!window.BABYLON?.Engine);if(!window.BABYLON?.SceneLoader?.IsPluginForExtensionAvailable?.('.glb'))await dependency('vendor/babylonjs.loaders.min.js','https://cdn.jsdelivr.net/npm/babylonjs-loaders@8.0.0/babylonjs.loaders.min.js','https://unpkg.com/babylonjs-loaders@8.0.0/babylonjs.loaders.min.js',()=>!!window.BABYLON?.SceneLoader?.IsPluginForExtensionAvailable?.('.glb'));B=window.BABYLON;if(!B)throw Error('Babylon failed to initialize');bootStage=(window.hofBoot||String)('ENGINE & SCENE');let backend='WEBGL';if(!touchMode&&new URLSearchParams(location.search).get('webgpu')==='1'&&navigator.gpu&&B.WebGPUEngine){try{if(await B.WebGPUEngine.IsSupportedAsync){engine=new B.WebGPUEngine(canvas,{antialias:true});await engine.initAsync();backend='WEBGPU';}}catch(e){engine?.dispose();engine=null;console.warn(e);}}if(!engine)engine=new B.Engine(canvas,!touchMode,{stencil:true,preserveDrawingBuffer:false,adaptToDeviceRatio:false});if(engine.webGLVersion<2)throw new Error('WebGL 2 is not available');bitmaps362(engine);if(lowTier309)smallPictures407(engine);await window.hofKtx?.(B,engine);engine.resize();scene=new B.Scene(engine);scene.resetLastAnimationTimeFrame();/* Babylon won't start its animation clock while files load: new operators would stand with their arms out */scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;scene.constantlyUpdateMeshUnderPointer=false;scene.useRightHandedSystem=true;scene.clearColor=new B.Color4(.085,.12,.17,1);scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=.0045;scene.fogColor=new B.Color3(.075,.10,.15);cam=new B.FreeCamera('camera',vec(0,22,36),scene);cam.minZ=.025;cam.maxZ=200;cam.setTarget(vec(0,0,0));scene.activeCamera=cam;const hemi=new B.HemisphericLight('sky',vec(0,1,0),scene);hemi.intensity=1.05;hemi.diffuse=new B.Color3(.74,.84,1);hemi.groundColor=new B.Color3(.20,.21,.24);const sun=new B.DirectionalLight('moon',vec(.5,-1,.4),scene);sun.position=vec(-30,45,-25);sun.intensity=1.45;// Stable forward rendering first: no HDR cubemap, sky sphere or offscreen postprocess on mobile.
// v355: the menus first. The operator is up while the map's files are still on their way; the map is then built behind the
// menus, with a frame between its steps so they stay alive.
bootStage=(window.hofBoot||String)('OPERATOR');appliedRender=readRenderProfile();applyScreenResolution(appliedRender);listen(canvas,'webglcontextlost',e=>{e.preventDefault();contextLost328();});
let menuT355=performance.now();const menuLoop355=()=>{if(renderFailed||!lobbySceneReady||!hofShowcaseActive())return;const t=performance.now();frameLobbyOperator(Math.min((t-menuT355)/1000,.1));menuT355=t;try{lobbyScene.render();}catch(e){console.warn('Lobby frame deferred',e);}hofSyncStage();};engine.runRenderLoop(menuLoop355);
const lobbyUp355=createDedicatedLobbyScene();B.EngineStore._LastCreatedScene=scene;/* the map builder falls back to the last scene made */await lobbyUp355;await Promise.race([lobbyStageWeaponTask.catch(()=>{}),new Promise(resolve=>setTimeout(resolve,650))]);menus355=true;for(let i=0;i<10&&document.documentElement.classList.contains('hof-gate-open');i++)await new Promise(resolve=>setTimeout(resolve,50));/* the loading screen goes first: the next step holds the page */await breath355();
bootStage=(window.hofBoot||String)('WORLD & MATERIALS');message('Loading…');const gi326=modules['gi326.js'],giSafe=new URLSearchParams(location.search).get('safe')==='1',giLoad=gi326.supported(B,engine,giSafe)&&new URLSearchParams(location.search).get('gi')!=='0'?Promise.race([gi326.load(B,scene,modules['graphics.js'].MAPID373,{low:!appliedRender.pbr}),new Promise((_,no)=>later352(()=>no(Error('timed out')),15000))]).catch(e=>{console.warn('Baked light unavailable',e);return null;}):null,world=buildWorld(B,scene,null,{mobile:touchMode,profile:appliedRender});await world.loaded;await breath355();try{const mn=document.querySelector('.map-north');if(mn)mn.textContent='N · '+(modules['graphics.js'].MAP300==='bday'?'B-DAY':'HARBOR');}catch{}
window.__aegisWorldGraphics={world,sun};
bootStage=(window.hofBoot||String)('LIGHTING & WEATHER');if(touchMode)guard328(appliedRender.q,60000);const gi=await giLoad;graphics=createGraphics(B,scene,hemi,sun,world,{mobile:touchMode,safe:new URLSearchParams(location.search).get('safe')==='1',onThunder:p=>combatAudio.thunder(p.x-cam.position.x,p.z-cam.position.z,yaw)});
window.hofRealismReport=()=>graphics?.realismReport?.()||{};window.hofFloodlightReport=()=>graphics?.floodlightReport?.()||[];window.hofMoonlightReport=()=>({...((graphics?.moonlightReport?.())||{}),moonShadowMode:shadowMode,moonShadowSize:shadowSize});
scene.imageProcessingConfiguration.toneMappingEnabled=false;
scene.imageProcessingConfiguration.exposure=1;
scene.imageProcessingConfiguration.contrast=1;
graphics.setRain(true);graphics.select('night');
fillGi416(appliedRender,giSafe);modules['gi326.js'].glow(B,scene,modules['graphics.js'].MAPID373);if(modules['graphics.js'].WINTER373)winter373=modules['winter373.js'].start(B,scene,world,{q:appliedRender.q,mobile:touchMode,pbr:appliedRender.pbr,normals:appliedRender.normals,still:()=>$('reducedMotion').value==='on'});warSmoke341=modules['warsmoke341.js'].start(B,scene,modules['graphics.js'].MAP300);if(world.fires402)war402=modules['war402.js'].start(B,scene,world.fires402,{low:!appliedRender.pbr,still:()=>$('reducedMotion').value==='on',boom:(x,z)=>combatAudio.thunder(x-cam.position.x,z-cam.position.z,yaw)});if(modules['graphics.js'].MAP300==='bday')modules['edge420.js'].start(B,scene,{half:playerHalf235,wide:EVENT419.AIR.wide,still:()=>$('reducedMotion').value==='on',up:()=>!!air419.me});if(gi)graphics.setGi326(gi326.start(B,scene,gi,{spec:!touchMode&&['high','ultra','epic'].includes(appliedRender.q)}));await breath355();
// Direct rendering is the baseline; optional FSR compiles before attachment.
if(!perfLegacy231)for(const M of [B.StandardMaterial,B.PBRBaseMaterial])if(M)quickReady362(M.prototype);
// The engine keeps a second copy of every shader's text, for tools only: 5 MB a weak phone needs elsewhere.
if(lowTier309&&B.Effect)for(const k of ['_vertexSourceCodeBeforeMigration','_fragmentSourceCodeBeforeMigration'])Object.defineProperty(B.Effect.prototype,k,{configurable:true,get:()=>'',set(){}});
if(lowTier309&&B.Animatable){/* halfRate410 */const P=B.Animatable.prototype,run=P._animate;P._animate=function(t){return this.actor410?.due410===false||run.call(this,t);};}
bootStage=(window.hofBoot||String)('VIEW RIG & SHADOWS');viewProjection=new B.TransformNode('viewmodel projection',scene);viewProjection.parent=cam;viewRig=new B.TransformNode('view weapon',scene);viewRig.parent=viewProjection;viewRig.setEnabled(false);if(engine._gl?.depthRange){// The weapon draws into the near half of the depth range instead of clearing it: nothing in the world is ever that close, and the light pass can read both.
 const gl=engine._gl;scene.setRenderingAutoClearDepthStencil(1,false);scene.onBeforeRenderingGroupObservable.add(i=>{if(i.renderingGroupId===1)gl.depthRange(0,.5);
  // Its solid parts go before the world, which then skips every pixel behind them; the see-through parts stay after it.
  else if(i.renderingGroupId===0&&i.renderingManager===scene._renderingManager){const q=i.renderingManager._renderingGroups[1]?._opaqueSubMeshes;if(!q?.length)return;gl.depthRange(0,.5);let hole=null;for(let k=0;k<q.length;k++){const p=q.data[k];if(p.getMesh().name==='scope opening')hole=p;else p.render(false);}if(hole){gl.depthRange(1,1);hole.render(false);}q.reset();gl.depthRange(0,1);}});scene.onAfterRenderingGroupObservable.add(i=>{if(i.renderingGroupId===1)gl.depthRange(0,1);});}else scene.setRenderingAutoClearDepthStencil(1,true,true,true);rimFace363();muzzleFlash=B.MeshBuilder.CreatePlane('muzzle flash',{size:.12,sideOrientation:B.Mesh.DOUBLESIDE},scene);muzzleFlash.parent=viewRig;muzzleFlash.scaling.set(1,1,1);muzzleFlash.rotation.z=.3;muzzleFlash.isPickable=false;muzzleFlash.renderingGroupId=1;let fm=new B.StandardMaterial('flash',scene);fm.emissiveColor=new B.Color3(1,.78,.40);fm.disableLighting=true;fm.backFaceCulling=false;fm.diffuseTexture=new B.Texture('assets/textures/hof173/flash.png',scene);fm.diffuseTexture.hasAlpha=true;fm.useAlphaFromDiffuseTexture=true;fm.disableDepthWrite=true;fm.alpha=.85;muzzleFlash.material=fm;muzzleFlash.setEnabled(false);flashLight=new B.PointLight('muzzle light',vec(0,0,0),scene);flashLight.parent=viewRig;flashLight.intensity=0;flashLight.range=1.8;flashLight.setEnabled(false);quality();updateRenderReadout();await breath355();engine.stopRenderLoop(menuLoop355);bootStage=(window.hofBoot||String)('RENDER LOOP');if(!perfLegacy234)scene.onBeforeAnimationsObservable?.add(()=>{if(playing&&!paused)updateBotAnimationBudget234();});scene.onAfterAnimationsObservable.add(()=>{if(playing&&!paused)updateVisibleBotEquipment();});if(!perfLegacy231)installVisibility231(scene,window.__aegisWorldGraphics?.world,()=>playing&&!paused&&!previewOpen&&scene.activeCamera===cam);perfStart159();engine.runRenderLoop(()=>{if(renderFailed||COVER360.blind)return;try{const perfStart=perf159.enabled?performance.now():0;let dt=Math.min(engine.getDeltaTime()/1000,.1)*filmRate368;if(playing&&!paused)tick(dt);else if(playing&&net233&&!matchEnd)netIdle233(dt);else if(!playing){viewProjection.scaling.set(1,1,VIEW_Z350);if(previewOpen){cam.position.set(0,300,0);cam.setTarget(vec(0,300,-1));cam.fov=.90;const bounds=visuals?.bounds||((CALIBRATION[weapon?.id]||catalog.WEAPON_SOCKETS[weapon?.id])?.bounds);frameGunView411(dt,bounds,gunfeel.advance(benchFeel,dt));weaponRoom414(true);}else if(hofShowcaseActive()){frameLobbyOperator(dt);}else{let t=performance.now()*.00006;cam.position.set(Math.sin(t)*35,24,Math.cos(t)*35);cam.setTarget(vec(0,0,0));}}updateAudio(dt);winter373?.advance(dt);war402?.advance(dt);graphics?.advance(dt,(playing&&!paused),previewOpen);advanceTracers(dt,playing&&!paused);advanceHitFx344(dt,playing&&!paused);advancePremiumVfx(dt,playing&&!paused);updateAttachmentLaser(dt,playing&&!paused&&!matchEnd);if(playing&&!paused)drawTacticalMap(dt);aimKey341(dt);if(visuals&&(playing||previewOpen)){if(visuals.orbit)visuals.orbit.fade=playing?Math.max(0,1-motion.ads*1.6):1;visuals.advance(performance.now()/1000,dt,appliedRender.q,playing?Math.min(1,Math.hypot(velX,velZ)/8):0,$('camoMotion').value,previewOpen&&!playing,$('reducedMotion').value==='on');}activateUpscaler();advanceScreenFx(dt);scheduleMobileTargets();scheduleDesktopShadow430(dt);const perfRenderStart=perf159.enabled?performance.now():0;const activeRenderScene=(hofShowcaseActive()&&lobbySceneReady&&!previewOpen)?lobbyScene:scene;if(!pageOnTop362())try{activeRenderScene.render();}catch(e){if(activeRenderScene===lobbyScene){console.warn('Independent lobby render fallback',e);lobbySceneReady=false;lobbyOperatorRendered=false;document.body.classList.remove('hof-live-operator');scene.render();}else if(screenFx?.attached){stopScreenFx();try{scene.render();}catch(e2){if(!upscaler?.active)throw e2;disableUpscaler('render failure');scene.render();}}else{if(!upscaler?.active)throw e;disableUpscaler('render failure');scene.render();}}hofSyncStage();measurePerformance();if(perf159.enabled)perfFrame159(perfStart,perfRenderStart,performance.now());}catch(e){if(shadow){try{shadow.dispose();shadow=null;shadowSize=0;shadowMode='BAKED';window.__aegisWorldGraphics?.world.setDynamicMoonShadows(false);console.warn('Moon shadow render fallback',e);scene.render();return;}catch{}}renderFailure(e);}});listen(window,'resize',resizeGame);ready=true;warmMatch355();document.body.classList.add('ready');if(previewOpen)queuePreview();ensureHitFx344();$('status').textContent=backend+' · HOF UI 2.4.6 · PRELOADING';$('deploy').disabled=true;$('deploy').textContent='PRELOADING…';message('Preparing the match…');createDedicatedLobbyScene().then(async ok=>{if(!ok){$('operatorStatus').textContent='SQUAD BAY · STATIC FALLBACK';$('operatorLiveStatus').textContent=$('operatorStatus').textContent;}await startupPreload236();}).catch(e=>{console.warn('Lobby stage initialization fallback',e);$('operatorStatus').textContent='SQUAD BAY · FALLBACK';$('operatorLiveStatus').textContent=$('operatorStatus').textContent;startupWarmupDone236=true;$('deploy').disabled=false;$('deploy').textContent='DEPLOY  →';$('status').textContent=backend+' · HOF UI 2.4.6 · FALLBACK';message('Ready.');});}
// Never exactly 1: a gun going from even to uneven scale (first shot, first aim) made the browser build three new shaders in the middle of the fight.
const VIEW_Z350=1.00001;
let scale=1,frameCount=0,frameStart=0,goodWindows=0,badWindows=0;
const dynamicResolution={factor:1,lastChange:0,active:false,min:lowTier309?.5:.62};
// v410 Low draws every pixel of the screen (up to twice the CSS size on a weak chip, 3x elsewhere) and gives some up only while the phone falls behind;
// it may go as low as before, when it started there.
const LOW410=lowTier309?2:3,floor410=q=>q==='low'?(lowTier309?.62:.93)/Math.min(LOW410,window.devicePixelRatio||1):lowTier309?.5:.62;
const perf159={enabled:new URLSearchParams(location.search).get('perf')==='1',samples:[],last:0,mode:'',gpu:null,overlay:null};
function perfStart159(){if(!perf159.enabled)return;try{if(B.EngineInstrumentation&&engine.getCaps().timerQuery){perf159.gpu=new B.EngineInstrumentation(engine);perf159.gpu.captureGPUFrameTime=true;}}catch(e){perf159.gpu=null;}const e=document.createElement('pre');e.id='hofPerf159';e.style.cssText='position:fixed;z-index:9999;top:18%;left:2%;margin:0;padding:8px 10px;background:#07121de8;border:1px solid #57b8b4;color:#e5fcff;font:11px/1.35 monospace;pointer-events:none;white-space:pre;max-width:94vw';e.hidden=true;document.body.append(e);perf159.overlay=e;window.hofPerformance=()=>perfReport159();}
function perfReport159(){const a=perf159.samples,n=a.length;if(!n)return {mode:perf159.mode,samples:0};const mean=k=>a.reduce((v,x)=>v+x[k],0)/n;const ordered=a.map(x=>x.frame).sort((a,b)=>a-b),p95=ordered[Math.min(n-1,Math.ceil(n*.95)-1)],gpu=a.filter(x=>Number.isFinite(x.gpu)&&x.gpu>0);return {mode:perf159.mode,samples:n,fps:1000/mean('frame'),frameMs:mean('frame'),p95Ms:p95,updateMs:mean('update'),renderCpuMs:mean('render'),gpuMs:gpu.length?gpu.reduce((v,x)=>v+x.gpu,0)/gpu.length:null,activeMeshes:scene.getActiveMeshes?.().length??null,slow1PercentFps:1000/(ordered.slice(-Math.max(1,Math.ceil(n*.01))).reduce((v,x)=>v+x,0)/Math.max(1,Math.ceil(n*.01))),renderWidth:engine.getRenderWidth(true),renderHeight:engine.getRenderHeight(true),internalWidth:upscaler?.active&&upscaler.easu.width>0?upscaler.easu.width:engine.getRenderWidth(true),internalHeight:upscaler?.active&&upscaler.easu.height>0?upscaler.easu.height:engine.getRenderHeight(true),upscale:upscaler?.active?(upscaler.fast?(upscaler.edge?'EDGE / 1 PASS':'FAST / 1 PASS'):'FSR / 2 PASS'):upscaler?.pending?'COMPILING':'OFF',drawCalls:engine._drawCalls?.current??null,activeIndices:scene.getActiveIndices?.()??null,quality:appliedRender?.q,solidDrawsBefore:window.__aegisWorldGraphics?.world?.renderInfo?.().solidDrawsBefore??null,solidDrawsAfter:window.__aegisWorldGraphics?.world?.renderInfo?.().solidDrawsAfter??null,poseUpdated:poseStats220.updated,poseSkipped:poseStats220.skipped,poseMs:mean('pose'),skin:{...skinStats224},visibility:window.__aegisWorldGraphics?.world?.visibility231??null,shadowCached:targetSchedule.shadowCached,renderScale:dynamicResolution.factor,botSimulationHz:touchMode?30:60,botSimulationSteps:botSimulation233.steps,rain:graphics?.rainReport232?.()};}
function perfFrame159(start,renderStart,end){if(!perf159.enabled)return;const mode=playing?(paused?'paused':'match'):(previewOpen?'gunsmith':hofShowcaseActive()?'lobby':'menu');if(mode!==perf159.mode){perf159.mode=mode;perf159.samples=[];perf159.last=0;}const elapsed=perf159.last?end-perf159.last:0;perf159.last=end;if(elapsed>0){const ns=perf159.gpu?.gpuFrameTimeCounter?.current;perf159.samples.push({frame:elapsed,update:renderStart-start,render:end-renderStart,pose:poseStats220.ms,gpu:Number.isFinite(ns)&&ns>0?ns/1e6:null});if(perf159.samples.length>180)perf159.samples.shift();}if(!perf159.overlay)return;perf159.overlay.hidden=mode!=='match';if(mode==='match'&&end-(perf159.updated||0)>750&&perf159.samples.length){perf159.updated=end;const r=perfReport159(),f=x=>x==null?'N/A':x.toFixed(1);perf159.overlay.textContent=`AEGIS PERF / ${r.quality}\nFPS ${f(r.fps)} | FRAME ${f(r.frameMs)} ms\nP95 ${f(r.p95Ms)} ms | TARGET 16.7 ms\nCPU UPDATE ${f(r.updateMs)} ms\nCPU RENDER ${f(r.renderCpuMs)} ms\nGPU ${f(r.gpuMs)} ms\nACTIVE MESHES ${r.activeMeshes??'N/A'}\nOCCLUDED ${r.visibility?.occluded??0} | INACTIVE ${r.visibility?.disabled??0} | CULL ${f(r.visibility?.ms)} ms\n1% LOW ${f(r.slow1PercentFps)} FPS\nOUT ${r.renderWidth} x ${r.renderHeight}\nIN ${r.internalWidth} x ${r.internalHeight}\n${r.upscale} | DRAWS ${r.drawCalls??'N/A'}\nSOLID BATCH ${r.solidDrawsBefore??'?'} > ${r.solidDrawsAfter??'?'} | IK ${r.poseUpdated}/${r.poseUpdated+r.poseSkipped} (${f(r.poseMs)}ms)\nSKIN SLOTS ${r.skin.oldSlots} > ${r.skin.newSlots} | UNIFORM RIGS ${r.skin.uniformRigs}\nTARGET CADENCE ${r.shadowCached?'STATIC SHADOW CACHE': 'SHADOW AUTO'} | SCALE ${f(r.renderScale*100)}% | BOT SIM ${r.botSimulationHz}Hz | SLEEP ${actorBudget234.sleeping} CLIPS | RAIN ${r.rain?.backend??"?"} ${r.rain?.active??0}`;}}

// v414: the gunsmith's grey room: one small picture behind the weapon, and nothing of the map further than 8 m is drawn
// (its smoke columns stand on the horizon whatever the distance, so they are left out by hand).
let room414=null,far414=0;
function weaponRoom414(on){if(!scene)return;if(on?cam.maxZ>8:far414){if(on){far414=cam.maxZ;cam.maxZ=8;}else{cam.maxZ=far414;far414=0;}for(const m of scene.meshes)if(m.name.startsWith('war '))m.layerMask=on?0:0x0FFFFFFF;}
 if(on&&!room414){const t=new B.DynamicTexture('weapon room',{width:256,height:128},scene,false),c=t.getContext(),g=c.createRadialGradient(0,0,0,0,0,1);for(const [at,k] of [[0,'#54575c'],[.46,'#2a2c30'],[.78,'#121316'],[1,'#0c0d0f']])g.addColorStop(at,k);
  c.setTransform(170,0,0,88,128,52);c.fillStyle=g;c.fillRect(-9,-9,18,18);t.update();room414=new B.Layer('weapon room',null,scene,true);room414.texture=t;}
 if(room414)room414.isEnabled=on;}
// v411: the gunsmith's weapon follows the fingers. One finger or the left button turns it, two fingers (or the wheel, + and -)
// zoom and move it, a double tap or 0 puts it back.
const stillView411=()=>$('reducedMotion').value==='on';let viewOf411='',tilt411=null;
const slotPoint411=slot=>{const s=catalog?.WEAPON_SOCKETS[weapon?.id],b=visuals?.bounds||s?.bounds;if(!s||!b)return null;const p={optic:s.optic,muzzle:s.muzzle,underbarrel:s.under,laser:s.laser,grip:s.grip,mag:s.mag,charm:s.charm||[.026,.024,-.14]}[slot];if(!p)return null;const k=visuals?.fitScale||1,o=visuals?.fitPos||[0,0,0];return p.map((v,i)=>v*k+o[i]);};
function frameGunView411(dt,bounds,f){const G=modules['gunview411.js'],v=gunView411,P=modules['presentation.js'];if(viewOf411!==weapon?.id){viewOf411=weapon?.id;G.reset(v);}
 G.step(v,dt,stillView411());const stage=$('gsPreviewStage').getBoundingClientRect(),screen=canvas.getBoundingClientRect(),W=Math.max(1,screen.width),H=Math.max(1,screen.height),rect={x:(stage.left+stage.width*.5-screen.left)/W,y:(stage.top+stage.height*.5-screen.top)/H,w:stage.width/W,h:stage.height/H},aspect=Math.max(.1,W/H);
 const fit=P.previewFrame(bounds,aspect,cam.fov,rect,p=>G.toScreen({yaw:G.YAW,pitch:.025},p)),box=bounds||[[-.06,-.20,-.65],[.06,.10,.25]],l=G.place(v,fit,box,aspect,cam.fov,rect,H);
 // The tilt is about the screen's own axis, whichever way the gun is turned; the recoil preview stays in the gun's.
 tilt411||=new B.Quaternion();B.Quaternion.RotationYawPitchRollToRef(0,v.pitch+.025,0,tilt411);const q=viewRig.rotationQuaternion=tilt411.multiply(B.Quaternion.RotationYawPitchRoll(v.yaw+f.ry,f.rx,f.rz)),o=vec(...l.at).rotateByQuaternionToRef(q,vec(0,0,0));
 viewRig.position.set(l.x-o.x,l.y-o.y,-l.distance-o.z+f.z);
 // Screen places of the slots, for the names round the gun: as it is drawn, or as it hangs untouched.
 window.hofGunView.onframe?.(untouched=>{const w=untouched?G.create():v,at=untouched?G.place(w,fit,box,aspect,cam.fov,rect,H):l,out={};for(const slot of loadoutIds){const p=slotPoint411(slot);if(p){const q=G.project(w,p,at,cam.fov,W,H);out[slot]=[q[0]+screen.left,q[1]+screen.top];}}return out;});
 const c=document.body.classList,held=v.held&&v.moved,on=[['gv-held',held],['gv-turned',G.turned(v)],['gv-close',G.close(v)],['gv-changed',G.changed(v)]];for(const [k,x] of on)if(c.contains(k)!==!!x)c.toggle(k,!!x);}
function bindGunView411(){const G=modules['gunview411.js'],v=gunView411,armory=$('armory'),stage=$('gsPreviewStage'),live=()=>previewOpen&&!playing,fingers=new Map();let start=null,swallow=0,tap=0,tapAt=[0,0];
 // Drags may start on the empty room, the gun or one of the cards round it; a card is still a button until the finger moves.
 const over=e=>live()&&e.target.closest?.('.gs137-showcase,.nx-slot'),middle=()=>{const r=stage.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
 const span=()=>{const [a,b]=[...fingers.values()];return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1]))};};
 window.hofGunView={zoom:k=>{G.zoom(v,k);},reset:()=>{G.reset(v);},part:(slot,id)=>(slot==='optic'?catalog?.SCOPES:catalog?.ATTACHMENTS[slot])?.find(a=>a.id===id)};document.dispatchEvent(new Event('hof:gunview'));
 listen(armory,'pointerdown',e=>{if(!over(e)||e.button>0||fingers.size>1)return;if(e.isPrimary)fingers.clear();fingers.set(e.pointerId,[e.clientX,e.clientY]);v.vy=v.vp=0;if(fingers.size===1){start=[e.clientX,e.clientY,e.timeStamp];v.moved=false;v.last=e.timeStamp;}});
 listen(window,'pointermove',e=>{const p=fingers.get(e.pointerId);if(!p)return;if(!live()){fingers.clear();G.release(v,true);return;}
  if(!v.moved){if(fingers.size<2&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<7)return;v.moved=v.held=true;v.t.yaw=v.yaw;v.t.pitch=v.pitch;v.t.zoom=v.zoom;v.t.focus=[...v.focus];if(fingers.size<2){p[0]=e.clientX;p[1]=e.clientY;v.last=e.timeStamp;}for(const id of fingers.keys())try{stage.setPointerCapture(id);}catch{}}
  if(fingers.size===2){const a=span();p[0]=e.clientX;p[1]=e.clientY;const b=span(),m=middle();G.zoom(v,b.d/a.d,b.x-m[0],b.y-m[1]);G.pan(v,b.x-a.x,b.y-a.y);v.vy=v.vp=0;return;}
  const dt=(e.timeStamp-v.last)/1000;v.last=e.timeStamp;G.turn(v,(e.clientX-p[0])*.009,(e.clientY-p[1])*.007,Math.max(.004,dt));p[0]=e.clientX;p[1]=e.clientY;});
 const up=e=>{if(!fingers.delete(e.pointerId))return;if(fingers.size){v.last=e.timeStamp;return;}if(v.moved){swallow=e.timeStamp;tap=0;G.release(v,stillView411()||e.timeStamp-v.last>70);return;}G.release(v,true);
  if(e.type!=='pointerup'||e.target.closest?.('.nx-slot'))return;if(e.timeStamp-tap<320&&Math.hypot(e.clientX-tapAt[0],e.clientY-tapAt[1])<32){tap=0;window.hofGunView.reset();}else{tap=e.timeStamp;tapAt=[e.clientX,e.clientY];if(G.close(v))v.cards=!v.cards;}};
 for(const k of ['pointerup','pointercancel'])listen(window,k,up);
 listen(armory,'click',e=>{if(swallow&&e.timeStamp-swallow<350){swallow=0;e.preventDefault();e.stopImmediatePropagation();}},true);
 listen(armory,'wheel',e=>{if(!over(e))return;e.preventDefault();const m=middle();G.zoom(v,Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-120,120)*(e.ctrlKey?.01:.0022)),e.clientX-m[0],e.clientY-m[1]);},{passive:false});
 listen(document,'keydown',e=>{if(!live()||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;const k=e.key,on=e.target===stage;
  if(k==='+'||k==='=')window.hofGunView.zoom(1.25);else if(k==='-'||k==='_')window.hofGunView.zoom(.8);else if(k==='0')window.hofGunView.reset();else if(on&&/^Arrow/.test(k))G.turn(v,k==='ArrowLeft'?-.2:k==='ArrowRight'?.2:0,k==='ArrowUp'?-.15:k==='ArrowDown'?.15:0);else return;e.preventDefault();});}
function restorePreviewScene(){weaponRoom414(false);}
function setScale(value){scale=value;engine.setHardwareScalingLevel(scale);}
let shadowSize=0,shadowMode='BAKED',shadowKey='';
// Secondary-pass load controller: keep the original cadence at healthy frame rates.
function targetLoad224(state,dt,live){
 if(!live){state.avg=1/60;state.slow=false;state.bad=state.good=0;return;}
 if(!Number.isFinite(dt)||dt<=0||dt>.15)return;
 state.avg+=(dt-state.avg)*.08;
 if(state.avg>.022){state.bad+=dt;state.good=0;}else if(state.avg<.0185){state.good+=dt;state.bad=0;}else{state.bad=state.good=0;}
 if(state.bad>.65){state.slow=true;state.bad=0;}if(state.good>2){state.slow=false;state.good=0;}
}
const targetSchedule={shadow:null,shadowCached:false};
// 4.3 desktop: the sun and static casters never move, so under sustained load the shadow map refreshes every other
// frame (bots still update at 30 Hz); a healthy frame rate keeps the every-frame refresh.
const deskShadow430={avg:1/60,slow:false,bad:0,good:0};
function scheduleDesktopShadow430(dt){if(touchMode)return;const sm=shadow?.getShadowMap?.();if(!sm)return;targetLoad224(deskShadow430,dt,playing&&!paused);const every=modules['cinema430.js'].cadence(deskShadow430.slow?2:1,pace430.fps);if(sm.refreshRate!==every)sm.refreshRate=every;}
// Phones: the moon direction and static world casters do not move, so the world shadow map is drawn once and kept.
function scheduleMobileTargets(){if(!touchMode)return;const a=targetSchedule,sh=shadow?.getShadowMap?.();
 if(sh!==a.shadow){a.shadow=sh;a.shadowCached=false;}
 if(typeof sh?.resetRefreshCounter==='function'&&!a.shadowCached){sh.refreshRate=0;sh.resetRefreshCounter();a.shadowCached=true;}
}
function configureShadows(q,safe){const ctx=window.__aegisWorldGraphics;if(!ctx)return;const caps=engine.getCaps();let size=safe?0:(appliedRender||readRenderProfile()).shadow;if(size)size=Math.min(size,touchMode?(q==='epic'?2048:1024):4096,caps.maxTextureSize||2048,caps.maxRenderTextureSize||4096);const pcf=engine.webGLVersion>=2||!!engine.isWebGPU,pcss=pcf&&!touchMode&&q==='epic';const mode=pcss?'PCSS':pcf?'PCF':'POISSON';const key=[size,mode,q,safe].join(':');if(key===shadowKey)return;shadowKey=key;shadow?.dispose();shadow=null;shadowSize=0;shadowMode='BAKED';if(!size){ctx.world.setDynamicMoonShadows(false);return;}
 try{const light=ctx.sun;light.shadowFrustumSize=112;light.shadowMinZ=2;light.shadowMaxZ=156;light.autoCalcShadowZBounds=false;light.autoUpdateExtends=false;shadow=new B.ShadowGenerator(size,light,undefined,undefined,true);shadow.bias=.00038;shadow.normalBias=.018;shadow.darkness=ctx.world.daylight?.()?0:.22;shadow.forceBackFacesOnly=false;/* Reads per pixel: medium 1, high and phones 4, desktop ultra 9; desktop EPIC 32, and its edge widens with distance as sunlight does. */shadow.filteringQuality=pcss||q==='medium'?(B.ShadowGenerator.QUALITY_LOW??2):q==='ultra'&&!touchMode?(B.ShadowGenerator.QUALITY_HIGH??0):(B.ShadowGenerator.QUALITY_MEDIUM??1);
 if(pcss){shadow.useContactHardeningShadow=true;shadow.contactHardeningLightSizeUVRatio=.025;}else if(pcf){shadow.usePercentageCloserFiltering=true;}else shadow.usePoissonSampling=true;
 const sm=shadow.getShadowMap?.();if(sm)sm.refreshRate=touchMode?0:1;
 for(const m of ctx.world.shadowCasters)shadow.addShadowCaster(m);for(const m of ctx.world.decorShadowCasters||[])shadow.addShadowCaster(m);if(!touchMode)for(const b of bots)for(const m of b.a.a.meshes)if(m.getTotalVertices?.()>0){m.receiveShadows=true;shadow.addShadowCaster(m);}
 shadowSize=size;shadowMode=shadow.useContactHardeningShadow?'PCSS':shadow.usePercentageCloserFiltering?'PCF':'POISSON';ctx.world.setDynamicMoonShadows(true);
 }catch(e){shadow?.dispose();shadow=null;shadowSize=0;shadowMode='BAKED';ctx.world.setDynamicMoonShadows(false);console.warn('Moon shadow fallback: baked atlas',e);}}

let warSmoke341=null,winter373=null,war402=null;
function quality(){const p=appliedRender||readRenderProfile();quality.boot??=p;const safe=new URLSearchParams(location.search).get('safe')==='1';graphics?.quality(p.q);applyScreenResolution(p);cam.maxZ=p.distance;configureShadows(p.q,safe);frameCount=0;frameStart=performance.now();goodWindows=badWindows=0;startUpscaler(p);configureAtmosphere430(p,safe);configureCinema430(p,safe);configureEpicFx(p,safe);orderPost430();warSmoke341?.set(p.q!=='low'&&!safe);setupMuzzleLight430(p,safe);setupBrass430(p,safe);}
// 4.3 desktop High and above: the muzzle flash lights the world for a few frames (walls, floor, the weapon, nearby
// enemies). The light stays enabled at zero so shaders compile once; lowest render priority so it never displaces a lamp.
const muzzleLight430={on:false,t:0,peak:0,life:.065};
function setupMuzzleLight430(p,safe){if(typeof flashLight==="undefined"||!flashLight)return;const want=!touchMode&&!safe&&!!p.pbr&&['high','ultra','epic'].includes(p.q);muzzleLight430.on=want;muzzleLight430.t=0;flashLight.intensity=0;if(want){flashLight.parent=null;flashLight.range=9;flashLight.diffuse=new B.Color3(1,.66,.34);flashLight.specular=new B.Color3(1,.72,.42);flashLight.renderPriority=-5;}if(flashLight.isEnabled()!==want)flashLight.setEnabled(want);}
function pulseMuzzleLight430(at){const m=muzzleLight430;if(!m.on||!flashLight||!at||m.t>.065)return;m.life=.065;flashLight.range=9;const f=cam.getDirection(B.Axis.Z);flashLight.position.copyFrom(at).addInPlace(f.scaleInPlace(scene.useRightHandedSystem?-.18:.18));m.t=m.life;m.peak=(stats?.silenced?2.2:9)*(window.__aegisWorldGraphics?.world?.daylight?.()?1:.7);}
// 4.3 desktop High and above: spent brass. One thin-instanced mesh with 28 slots, kicked right and up from the breech,
// one bounce on the floor under the weapon, then it settles and shrinks away. Never on phones.
const brass430={mesh:null,on:false,n:28,next:0,slots:[],buf:null,tmp:null,q:null,one:null,down:null};
function setupBrass430(p,safe){const want=!touchMode&&!safe&&!!p.pbr&&['high','ultra','epic'].includes(p.q)&&!!B.PBRMaterial;brass430.on=want;
 if(!want){if(brass430.mesh)brass430.mesh.setEnabled(false);return;}if(brass430.mesh){brass430.mesh.setEnabled(true);return;}
 try{const b=brass430,m=B.MeshBuilder.CreateCylinder('spent brass',{height:.04,diameter:.0105,tessellation:8},scene),mat=new B.PBRMaterial('spent brass',scene);mat.albedoColor=new B.Color3(.80,.58,.26);mat.metallic=1;mat.roughness=.3;m.material=mat;m.isPickable=false;m.receiveShadows=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;
  b.buf=new Float32Array(16*b.n);m.thinInstanceSetBuffer('matrix',b.buf,16,false);b.mesh=m;b.tmp=new B.Matrix();b.q=new B.Quaternion();b.one=new B.Vector3(1,1,1);b.down=new B.Vector3(0,-1,0);
  for(let i=0;i<b.n;i++)b.slots.push({live:false,age:0,life:1.5,p:new B.Vector3(),v:new B.Vector3(),r:new B.Vector3(),w:new B.Vector3(),floor:0,bounce:0});}catch(e){console.warn('Brass unavailable',e);brass430.on=false;}}
function ejectBrass430(at){const b=brass430;if(!b.on||!b.mesh||!at||stats?.pellets>1)return;const s=b.slots[b.next];b.next=(b.next+1)%b.n;const f=cam.getDirection(scene.useRightHandedSystem?B.Axis.Z.scale(-1):B.Axis.Z),r=cam.getDirection(B.Axis.X),u=cam.getDirection(B.Axis.Y);
 s.p.copyFrom(at).addInPlace(f.scale(-.3)).addInPlace(r.scale(.035)).addInPlace(u.scale(.015));s.v.copyFrom(r.scale(1.7+Math.random()*.8)).addInPlace(u.scale(1.3+Math.random()*.6)).addInPlace(f.scale(-.15+Math.random()*.3));
 s.r.set(Math.random()*3,Math.random()*3,Math.random()*3);s.w.set(18+Math.random()*14,6*Math.random(),12+Math.random()*10);s.age=0;s.bounce=0;s.live=true;
 const hit=scene.pickWithRay(new B.Ray(s.p,b.down,4),isWorldPickable);s.floor=hit?.hit?hit.pickedPoint.y+.006:s.p.y-1.4;}
function advanceBrass430(dt){const b=brass430;if(!b.on||!b.mesh)return;let dirty=false;for(let i=0;i<b.n;i++){const s=b.slots[i];if(!s.live)continue;dirty=true;s.age+=dt;
 if(s.age>=s.life){s.live=false;b.buf.fill(0,i*16,i*16+16);continue;}
 if(s.bounce<2){s.v.y-=9.8*dt;s.p.addInPlace(s.v.scale(dt));s.r.addInPlace(s.w.scale(dt));if(s.p.y<s.floor&&s.v.y<0){s.p.y=s.floor;s.v.y*=-.3;s.v.x*=.45;s.v.z*=.45;s.w.scaleInPlace(.4);if(++s.bounce>=2){s.r.x=Math.PI/2;s.r.z=0;}}}
 const k=s.age>s.life-.3?Math.max(0,(s.life-s.age)/.3):1;B.Quaternion.RotationYawPitchRollToRef(s.r.y,s.r.x,s.r.z,b.q);b.one.setAll(k);B.Matrix.ComposeToRef(b.one,b.q,s.p,b.tmp);b.tmp.copyToArray(b.buf,i*16);}
 if(dirty)b.mesh.thinInstanceBufferUpdated('matrix');}
function advanceMuzzleLight430(dt){const m=muzzleLight430;if(!m.on||!flashLight)return;if(m.t>0){m.t=Math.max(0,m.t-dt);const k=m.t/m.life;flashLight.intensity=m.peak*k*k*(.85+.3*Math.random());}else if(flashLight.intensity!==0)flashLight.intensity=0;}
// EPIC on top of the lens chain: FXAA on desktop for foliage and glints that multisampling misses, a vignette, and in daylight
// the disc of the sun. Tone mapping stays in the materials (ACES world grade).
let epicFx=null;function setEpicVignette(on){for(const c of new Set([scene.imageProcessingConfiguration,...scene.materials.map(m=>m.imageProcessingConfiguration)]))if(c){c.vignetteEnabled=on;if(on){c.vignetteWeight=1.35;c.vignetteStretch=.35;c.vignetteCameraFov=cam.fov||.9;c.vignetteColor=new B.Color4(.04,.03,.025,0);c.vignetteBlendMode=B.ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;}}}
function configureEpicFx(p,safe){const want=p.q==='epic'&&!safe&&p.fsr==='off'&&!engine.isWebGPU&&!!B.PostProcess;
 if(!want){if(epicFx){try{scene.onBeforeRenderObservable.remove(epicFx.follow);}catch{}try{epicFx.sun?.dispose();}catch{}try{epicFx.disc?.dispose();}catch{}epicFx=null;setEpicVignette(false);}return;}
 if(epicFx)return;epicFx={};
 // The sun itself: a soft round disc with a halo, which the bloom widens. Its shafts come from the light pass (cinema430 airFS).
 try{const wg=window.__aegisWorldGraphics,day=!!wg?.world?.daylight?.();if(day&&B.MeshBuilder){const sunDisc=epicFx.sun=B.MeshBuilder.CreatePlane('sun disc',{size:1},scene),sm=sunDisc.material=new B.StandardMaterial('sun disc',scene);sunDisc.billboardMode=B.AbstractMesh?.BILLBOARDMODE_ALL??7;sunDisc.scaling.setAll(26);sunDisc.isPickable=false;sm.emissiveColor=new B.Color3(1,.78,.52);sm.disableLighting=true;sm.fogEnabled=false;
   const disc=epicFx.disc=new B.RawTexture(modules['cinema430.js'].sunDisc(128),128,128,B.Constants.TEXTUREFORMAT_RGBA,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);disc.hasAlpha=true;sm.emissiveTexture=disc;sm.opacityTexture=disc;sm.alphaMode=B.Constants.ALPHA_ADD;sm.disableDepthWrite=true;
   const dir=new B.Vector3();epicFx.follow=scene.onBeforeRenderObservable.add(()=>{const d=wg?.sun?.direction||null;if(!d)return;dir.copyFrom(d).normalize().scaleInPlace(-200);sunDisc.position.copyFrom(cam.position).addInPlace(dir);});}}catch(e){console.warn('Sun disc unavailable',e);}
 setEpicVignette(true);}
// 4.3 cinematic picture (cinema430.js): sun-aware atmosphere in the world materials, then the chain of passes on the picture:
// bloom, light in the air, contact shadow, wet ground, and one full-size pass with the lens and the grade. MSAA in the chain.
const cinemaMod430=modules['cinema430.js'];
function cinemaPlan430(p,safe){return cinemaMod430.plan(p.q,{mobile:touchMode,safe,webgl2:engine.webGLVersion>=2,webgpu:!!engine.isWebGPU,fsr:p.fsr,bloom:p.bloom});}
function cinemaEnv430(){return window.__aegisWorldGraphics?.world?.daylight?.()?'day':'night';}
const atmos430={on:false,fog:[0,0,0,0],sun:[0,1,0,0],glow:[0,0,0],h:[0,.1,0,0],observer:null,added:null,count:0};
let Atmos430Plugin=null;const atmosRecords430=new WeakMap();
function atmosPluginClass430(){if(Atmos430Plugin||!B.MaterialPluginBase)return Atmos430Plugin;const S=atmos430;
 Atmos430Plugin=class extends B.MaterialPluginBase{
  constructor(m){super(m,'AegisAtmos430',210,{AEGIS_ATMOS430:false});this._on=false;this._target=B.StandardMaterial&&m instanceof B.StandardMaterial?'color':'finalColor';}
  get on(){return this._on;}
  set on(v){v=!!v;if(v===this._on)return;this._on=v;if(v)this._enable(true);this.markAllDefinesAsDirty();}
  prepareDefines(d,sc,mesh){d.AEGIS_ATMOS430=this._on&&!!mesh&&mesh.applyFog!==false&&!!sc.fogEnabled&&sc.fogMode===B.Scene.FOGMODE_EXP2;}
  getUniforms(){return {ubo:[{name:'aAtmosFog',size:4,type:'vec4'},{name:'aAtmosSun',size:4,type:'vec4'},{name:'aAtmosGlow',size:3,type:'vec3'},{name:'aAtmosH',size:4,type:'vec4'}],fragment:'#ifdef AEGIS_ATMOS430\nuniform vec4 aAtmosFog;uniform vec4 aAtmosSun;uniform vec3 aAtmosGlow;uniform vec4 aAtmosH;\n#endif\n'};}
  bindForSubMesh(u){if(!this._on)return;const f=S.fog,s=S.sun,g=S.glow,h=S.h;u.updateFloat4('aAtmosFog',f[0],f[1],f[2],f[3]);u.updateFloat4('aAtmosSun',s[0],s[1],s[2],s[3]);u.updateFloat3('aAtmosGlow',g[0],g[1],g[2]);u.updateFloat4('aAtmosH',h[0],h[1],h[2],h[3]);}
  getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_BEFORE_FOG:cinemaMod430.atmosGLSL(this._target)}:null;}
  getClassName(){return 'AegisAtmos430';}
 };
 // Registered so Material.clone() (bot and camo copies) carries the plugin instead of dropping it with the fog off.
 try{B.RegisterClass?.('BABYLON.AegisAtmos430',Atmos430Plugin);}catch{}return Atmos430Plugin;}
// World and character materials only: lit PBR/Standard surfaces that already take the scene fog.
function atmosEligible430(m){return !!m&&!m.isFrozen&&m.fogEnabled!==false&&((B.PBRBaseMaterial&&m instanceof B.PBRBaseMaterial)||(B.StandardMaterial&&m instanceof B.StandardMaterial))&&!/sky|flash|tracer|muzzle|reticle|scope lens|hud/i.test(m.name||'');}
// Only fog-enabled materials ever get the plugin, so switching it off always hands the fog back. A clone arrives with
// the plugin (registered class) and fogEnabled copied as false; it is adopted here.
function atmosAttach430(m,on){if(!m)return;let r=atmosRecords430.get(m);if(!r){const own=m.pluginManager?.getPlugin?.('AegisAtmos430');if(own){r={plugin:own};atmosRecords430.set(m,r);}}
 if(on){if(!r){if(!atmosEligible430(m))return;const P=atmosPluginClass430();if(!P)return;try{r={plugin:new P(m)};}catch(e){console.warn('Atmosphere plugin skipped',m.name,e);return;}atmosRecords430.set(m,r);}if(!r.plugin.on){m.fogEnabled=false;r.plugin.on=true;atmos430.count++;}}
 else if(r){if(r.plugin.on){r.plugin.on=false;atmos430.count--;}m.fogEnabled=true;}}
function updateAtmos430(){const S=atmos430,f=scene.fogColor,l=window.__aegisWorldGraphics?.sun,a=cinemaMod430.atmosphere(cinemaEnv430(),modules['graphics.js']?.MAP300||'harbor');S.fog[0]=f.r;S.fog[1]=f.g;S.fog[2]=f.b;S.fog[3]=scene.fogDensity;
 if(l){const d=l.direction,n=Math.hypot(d.x,d.y,d.z)||1;S.sun[0]=-d.x/n;S.sun[1]=-d.y/n;S.sun[2]=-d.z/n;S.glow[0]=l.diffuse.r*a.glow;S.glow[1]=l.diffuse.g*a.glow;S.glow[2]=l.diffuse.b*a.glow;}S.sun[3]=1;S.h[0]=a.height[0];S.h[1]=a.height[1];S.h[2]=a.height[2];S.h[3]=a.broad;}
function configureAtmosphere430(p,safe){const want=cinemaPlan430(p,safe).atmosphere&&!!B.MaterialPluginBase;if(want===atmos430.on)return;atmos430.on=want;
 if(want){updateAtmos430();for(const m of scene.materials)atmosAttach430(m,true);atmos430.observer=scene.onBeforeRenderObservable.add(updateAtmos430);atmos430.added=scene.onNewMaterialAddedObservable.add(m=>Promise.resolve().then(()=>{if(atmos430.on)atmosAttach430(m,true);}));}
 else{scene.onBeforeRenderObservable.remove(atmos430.observer);scene.onNewMaterialAddedObservable.remove(atmos430.added);atmos430.observer=atmos430.added=null;for(const m of scene.materials)atmosAttach430(m,false);}}
// Wide bloom: bright pass (full -> 1/4), separable blur, a second wider level at 1/8, then one full-screen composite
// that adds the glow, split-tones shadows cool and highlights warm, and lifts muted colour. Attached once compiled.
let cinema430=null;
// Paint this loud looks like a toy. The colour cube brings it down where the lens chain runs; on every other tier each
// paint takes a tint towards grey instead, free per frame. Linear values, so to the power 1/2.2 on the gamma materials.
const PAINT341={red:[.7,1.65,2.1],door_red:[.85,1.12,1.2],green:[1.12,.93,1.6],door_green:[1.05,.97,1.1],blue:[1.18,1,.82],Barrel_01:[.72,1.6,1.95],barrel_03:[1.2,.98,.85]};
// Phones: slanted surfaces take up to 4 reads of the colour map (it was 16) and one of the relief and gloss maps, which
// are too fine to tell apart on a phone and took a quarter of the drawing time on Harbor.
function phoneFilter341(){if(!touchMode)return;engine.getCaps().maxAnisotropy=4;for(const m of scene.materials)for(const t of [m.bumpTexture,m.metallicTexture,m.ambientTexture,m.lightmapTexture,m.detailMap?.texture])if(t)t.anisotropicFilteringLevel=1;}
function calmPaint341(){const film=!!cinema430?.attached;for(const m of scene.materials){const t=PAINT341[m.name];if(!t||m._paint341?.film===film)continue;
 const key=m.albedoColor?'albedoColor':'diffuseColor',c=m._paint341?.c||m[key].clone(),e=m.albedoColor?1:1/2.2;m._paint341={film,c};m[key]=film?c:new B.Color3(c.r*t[0]**e,c.g*t[1]**e,c.b*t[2]**e);m.markDirty?.();}}
function releaseCinema430(){const c=cinema430;if(!c)return;window.__aegisWorldGraphics?.world?.setLensWater?.(false);if(c.watch)scene.onBeforeRenderObservable.remove(c.watch);for(const pp of c.pps){try{cam.detachPostProcess(pp);}catch{}try{pp.dispose(cam);}catch{}}cinema430=null;calmPaint341();}
// v341: the scene's target gets a depth texture in place of its depth buffer, and one small pass reads it for the light in
// the air and the contact shadow (airFS); the last pass lifts both back to full size along the depth edges.
let gradeTex341=null;
const lookEnv341=()=>playing?cinemaEnv430():'menu';
function gradeMap341(){const key=[lookEnv341(),modules['graphics.js']?.MAPID373||'',$('gfxMood').value,$('gfxVibrance').value].join(':');if(gradeTex341?.key!==key){gradeTex341?.dispose();const [env,m,style,vib]=key.split(':'),n=cinemaMod430.LUT;gradeTex341=new B.RawTexture3D(cinemaMod430.lut(env,m,cinemaMod430.mood(style,vib)),n,n,n,B.Constants.TEXTUREFORMAT_RGBA,scene,false,false,B.Texture.BILINEAR_SAMPLINGMODE);gradeTex341.wrapU=gradeTex341.wrapV=gradeTex341.wrapR=B.Texture.CLAMP_ADDRESSMODE;gradeTex341.name='film grade';gradeTex341.key=key;}return gradeTex341;}
function sceneDepth341(pp){const rt=pp.inputTexture;if(!rt||rt.depthStencilTexture)return;rt.createDepthStencilTexture(0,false,false,rt.samples,B.Constants.TEXTUREFORMAT_DEPTH24);rt.resolveMSAADepth=true;
 const gl=engine._gl;
 // Babylon also makes a buffer the texture then replaces, and with multisampling leaves the old stencil attached, which breaks the frame buffer.
 if(rt._MSAAFramebuffer){engine._bindUnboundFramebuffer(rt._MSAAFramebuffer);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,null);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rt._depthStencilBuffer);engine._bindUnboundFramebuffer(null);}
 else if(rt._depthStencilBuffer){gl.deleteRenderbuffer(rt._depthStencilBuffer);rt._depthStencilBuffer=null;}}
function bindDepth341(fx,pp){fx._bindTexture('depthSampler',pp.inputTexture.depthStencilTexture);const m=cam.getProjectionMatrix().m;fx.setFloat4('view',1/m[0],1/m[5],cam.minZ,cam.maxZ);}
// B-Day's dusk is graded in the lens chain; phones that skip the chain get the same brightness from the baked light.
// Tiers with the lens chain take the colour style in its colour cube; the others in the last line of each material.
function applyMood418(){const p=appliedRender;if(!p)return;const lens=cinemaPlan430(p,new URLSearchParams(location.search).get('safe')==='1').lens;modules['gi326.js']?.mood(scene,lens||$('gfxMood').value==='natural'&&!+$('gfxVibrance').value?null:cinemaMod430.mood($('gfxMood').value,$('gfxVibrance').value));}
function fillGi416(p,safe){applyMood418();const s=modules['gi326.js']?.state();if(s&&!s.low&&modules['graphics.js'].MAP300==='bday')s.gain=cinemaPlan430(p,safe).lens?1:1.8;}
function configureCinema430(p,safe){fillGi416(p,safe);const plan=cinemaPlan430(p,safe),want=plan.lens&&!!B.PostProcess&&!!B.BlurPostProcess&&!!B.Effect?.ShadersStore,key=want?[p.q,plan.levels,plan.msaa,plan.bloom].join(':'):'';
 if(cinema430&&cinema430.key===key)return;releaseCinema430();if(!want)return;
 try{const S=B.Effect.ShadersStore,lin=B.Texture.BILINEAR_SAMPLINGMODE;S.aegisBright430FragmentShader=cinemaMod430.BRIGHT_FS;S.aegisDown430FragmentShader=cinemaMod430.DOWN_FS;
  const mk=(n,f,u,smp,r)=>new B.PostProcess(n,f,u,smp,r,null,lin,engine,false);const blur=(n,x,k,r)=>new B.BlurPostProcess(n,new B.Vector2(x,1-x),k,r,null,lin,engine,false);
  const bright=mk('aaaBright430','aegisBright430',['texel','curve'],null,1),pps=[bright,blur('aaaBlurH430',1,touchMode?12:16,.25),blur('aaaBlurV430',0,touchMode?12:16,.25)];let down=null;
  if(plan.levels>1){down=mk('aaaDown430','aegisDown430',['texel'],null,.25);pps.push(down,blur('aaaWideH430',1,20,.125),blur('aaaWideV430',0,20,.125));}
  const gi=modules['gi326.js'],eyes=['view','eye','axR','axU','axF'];S.aegisAir341FragmentShader=cinemaMod430.airFS(plan);S.aegisSoft341FragmentShader=cinemaMod430.softFS(plan);
  const air=mk('air341','aegisAir341',[...eyes,'px','sunDir','sunCol','air','ao','lampP','lampC','lampF'],['depthSampler','airVol'],plan.levels>1?.125:.25);
  const soft=mk('soft341','aegisSoft341',[...eyes,'glow','water','skyTone','pool'],['nearSampler','wideSampler','baseSampler','wetMap','depthSampler'],plan.air);pps.push(air,soft);
  S.aegisFinish341FragmentShader=cinemaMod430.FUSED_FS;const comp=mk('film341','aegisFinish341',['view','airPx','px','lens','motion'],['baseSampler','depthSampler','gradeMap'],plan.air);pps.push(comp);
  const film=p.q!=='epic'?[0,0,0]:touchMode?[7,.22,4.5/255]:[9,.3,6/255];
  const c=cinema430={key,pps,bright,comp,attached:false,start:performance.now(),plan,watch:null};
  bright.onSizeChangedObservable.add(()=>sceneDepth341(bright));
  const look=()=>cinemaMod430.bloom(cinemaEnv430(),p.q),map=()=>modules['graphics.js']?.MAPID373||'harbor';
  bright.onApply=fx=>{const b=look();fx.setFloat2('texel',1/Math.max(1,bright.width),1/Math.max(1,bright.height));fx.setFloat3('curve',b.threshold,b.knee,b.boost);};
  if(down)down.onApply=fx=>fx.setFloat2('texel',1/Math.max(1,down.width),1/Math.max(1,down.height));
  const eye=fx=>{const w=cam.getWorldMatrix().m,f=scene.useRightHandedSystem?-1:1;bindDepth341(fx,bright);fx.setFloat3('eye',w[12],w[13],w[14]);fx.setFloat3('axR',w[0],w[1],w[2]);fx.setFloat3('axU',w[4],w[5],w[6]);fx.setFloat3('axF',w[8]*f,w[9]*f,w[10]*f);};
  const lit=()=>cinemaMod430.airLight(lookEnv341(),map());let lamps=null,lampMap='';
  air.onApply=fx=>{const a=lit(),l=window.__aegisWorldGraphics?.sun,d=l?.direction,n=d?Math.hypot(d.x,d.y,d.z)||1:1,vol=gi.air(B,scene);eye(fx);fx.setTexture('airVol',vol);if(lampMap!==map())lamps=gi.airLamps(lampMap=map(),cinemaMod430.LAMP_MAX);
   fx.setFloat2('px',1/Math.max(1,bright.width),1/Math.max(1,bright.height));fx.setFloat4('sunDir',d?-d.x/n:0,d?-d.y/n:1,d?-d.z/n:0,0);fx.setFloat3('sunCol',l?.diffuse.r??0,l?.diffuse.g??0,l?.diffuse.b??0);
   fx.setFloat4('air',vol.baked?a.sun:0,a.lamp,a.reach,0);fx.setFloat4('ao',...a.ao);fx.setArray4('lampP',lamps.p);fx.setArray4('lampC',lamps.c);fx.setArray3('lampF',lamps.f);};
  soft.onApply=fx=>{const b=look(),a=lit(),k=plan.bloom?b.intensity:0,wet=window.__aegisWorldGraphics?.world?.waterMap?.();eye(fx);fx.setTextureFromPostProcess('nearSampler',down||air);fx.setTextureFromPostProcess('wideSampler',air);fx.setTextureFromPostProcess('baseSampler',bright);if(wet)fx.setTexture('wetMap',wet.map);
   fx.setFloat4('glow',b.tint[0]*k,b.tint[1]*k,b.tint[2]*k,down?b.wide:0);fx.setFloat4('water',wet?a.water[0]*wet.level:0,a.water[1],a.water[2],a.water[3]);fx.setFloat3('skyTone',...a.sky);fx.setFloat4('pool',...a.pool,(performance.now()*.001)%1000);};
  comp.onApply=fx=>{fx.setTexture('gradeMap',gradeMap341());fx.setTextureFromPostProcess('baseSampler',bright);bindDepth341(fx,bright);fx.setFloat2('airPx',1/Math.max(1,comp.width),1/Math.max(1,comp.height));
   const live=modules['polish174.js'].screen(p,playing,paused,$('reducedMotion').value==='on',false);fx.setFloat2('px',1/Math.max(1,bright.width),1/Math.max(1,bright.height));fx.setFloat3('lens',...film);fx.setFloat4('motion',live.blur?fxMotionX:0,live.blur?fxMotionY:0,Math.random()+1,0);};
  // A pass that is not compiled yet would break the chain for a frame: attach only when every pass is ready.
  c.watch=scene.onBeforeRenderObservable.add(()=>{if(cinema430!==c||c.attached)return;if(performance.now()-c.start>12000){console.warn('Cinema bloom: compile timeout');releaseCinema430();return;}if(!c.pps.every(pp=>pp.isReady()))return;scene.onBeforeRenderObservable.remove(c.watch);c.watch=null;for(const pp of c.pps)cam.attachPostProcess(pp);c.attached=true;window.__aegisWorldGraphics?.world?.setLensWater?.(true);calmPaint341();orderPost430();});
 }catch(e){console.warn('Cinema bloom unavailable',e);releaseCinema430();}}
// One canonical pass order however the quality was reached: lens chain -> camera blur/polish -> reconstruction.
// Babylon leaves null slots on detach; they are dropped here.
function orderPost430(){const list=cam._postProcesses;if(!Array.isArray(list))return;const mine=new Set(cinema430?.attached?cinema430.pps:[]),last=new Set([upscaler?.easu,upscaler?.rcas].filter(Boolean));
 const rank=pp=>mine.has(pp)?2:pp===screenFx?.pass?5:last.has(pp)?6:1;const live=list.filter(Boolean),sorted=live.map((pp,i)=>({pp,i,r:rank(pp)})).sort((a,b)=>a.r-b.r||a.i-b.i).map(x=>x.pp);
 if(sorted.length!==list.length||sorted.some((pp,i)=>pp!==list[i])){list.length=0;list.push(...sorted);}
 // MSAA on the target the scene draws into: the first pass.
 const n=cinema430?.attached?cinema430.plan.msaa:1;for(const pp of sorted)if(pp.samples>1&&pp!==sorted[0])pp.samples=1;if(sorted[0]&&sorted[0].samples!==n)sorted[0].samples=n;}
function updateRenderReadout(){const p=appliedRender;if(!p)return;const info=window.__aegisWorldGraphics?.world?.renderInfo?.();const el=$('gfxReadout');if(!el)return;const w=engine.getRenderWidth(true),h=engine.getRenderHeight(true),u=upscaler;const input=u?.active&&u.easu.width>0?`${u.easu.width} × ${u.easu.height}`:`${w} × ${h}`;el.textContent=`ACTIVE · ${p.q.toUpperCase()} · ${p.pbr?'PBR':'STANDARD'} · ${p.textureSize}px · DISPLAY ${w} × ${h} · INTERNAL ${input} · ${u?.active?(u.fast?(u.edge?'MOBILE EDGE / 1 PASS':'MOBILE FAST / 1 PASS'):'FSR 1 / EASU + RCAS'):u?.reason?'FSR OFF ('+u.reason+')':u?.pending?'FSR COMPILING':'NATIVE'} · ${p.adaptive?'AUTO RES '+Math.round(dynamicResolution.factor*100)+'% · ':''}SHADOW ${shadowSize?shadowMode+' '+shadowSize:'BAKED'} · ${p.reflect?(info?.probeReady?'LDR IBL + STORM WATER':'PROBE PENDING / DIRECT LIGHT'):'REFLECTIONS OFF'} · PUDDLES ${info?.puddleReflection?'SCREEN SPACE':'ENV FALLBACK'} · CHUNKS ${info?.visibleChunks??0}/${info?.totalChunks??0} · ${(u?.active&&u.cinema)||(touchMode&&cinema430?.attached)?'CINEMA FX / FUSED':screenFx?.attached?'SCREEN FX ON':'SCREEN FX OFF'}`;}
function updatePresetSummary(){const p=renderProfile({quality:$('quality').value,gfxResolution:$('gfxResolution').value,gfxFSR:$('gfxFSR').value,gfxSharpness:$('gfxSharpness').value},touchMode,false);$('gfxPresetInfo').textContent=({low:'Best performance · smooth play on older phones',medium:'Balanced look and performance',high:'Sharper textures and real-time shadows',ultra:'High-detail world and long view distance',epic:'Every effect on · for powerful devices'})[p.q]||''; $('gfxSharpness').disabled=p.fsr==='off';$('gfxFSRInfo').textContent=p.fsr==='off'?'Full resolution.':`${Math.round(p.ratio*100)}% render scale · sharpened to your screen`;}
// The lobby draws one operator in a small room, so phones can show it sharper than the match.
let menuSharp324=true;
function syncMenuSharp324(){const menu=!playing&&!deploying;if(menu===menuSharp324||!appliedRender)return;menuSharp324=menu;applyScreenResolution(appliedRender);}
// The resolution this phone settled on last time, so a match starts there instead of finding it again.
const resKey410=q=>'hof.res.'+(q==='low'?'low410':q);// Low counts from the real screen now
function phoneStart328(q){let f=0;try{f=Number(localStorage.getItem(resKey410(q)));}catch{}return f>=dynamicResolution.min&&f<=1?f:q==='low'?1:.9;}
function applyScreenResolution(p){const c=engine.getCaps(),max=Math.min(c.maxTextureSize||4096,c.maxRenderTextureSize||4096,4096),adaptive=!!(touchMode?p.adaptive:p.dynamicRes);if(touchMode)dynamicResolution.min=Math.min(1,floor410(p.q));if(adaptive&&!dynamicResolution.active){dynamicResolution.factor=touchMode?phoneStart328(p.q):1;dynamicResolution.active=true;goodWindows=badWindows=0;}else if(!adaptive){dynamicResolution.factor=1;dynamicResolution.active=false;goodWindows=badWindows=0;}// phones: native resolution stops at a pixel ratio the GPU can hold at frame rate (a 3x screen costs 2.25x the pixels of 2x).
 const dprCap=touchMode&&p.resolution==='native'?((lowTier309?{low:LOW410,medium:1.5,high:1.75,ultra:2,epic:2}:{low:LOW410,medium:2,high:2,ultra:2,epic:2})[p.q]):8,menu=touchMode&&menuSharp324,size=screenSize(canvas.clientWidth||window.innerWidth,canvas.clientHeight||window.innerHeight,Math.min(window.devicePixelRatio||1,menu?Math.max(dprCap,p.q==='epic'||p.q==='ultra'?2.5:1.6):dprCap),p.resolution,max);setScale(size.scale/(adaptive&&!menu?dynamicResolution.factor:1));engine.resize();}



// Spatial FSR 1 GLSL adaptation: EASU (12 taps) then RCAS (5 taps).
// Based on AMD FidelityFX FSR 1, MIT, copyright 2021 Advanced Micro Devices, Inc.
// Full license distributed with this patch. GLSL uses exact reciprocals and texel-center samples.
const FSR_EASU=`precision highp float;
varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 sourceSize;
vec3 fetchPixel(vec2 p){return texture2D(textureSampler,(clamp(p,vec2(0.),sourceSize-1.)+.5)/sourceSize).rgb;}
float lum(vec3 c){return dot(c,vec3(.5,1.,.5));}
void edge(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e){vec2 delta=vec2(d-b,e-a);vec2 local=max(vec2(abs(d-c),abs(e-c)),vec2(abs(c-b),abs(c-a)));vec2 n=clamp(abs(delta)/max(local,vec2(1e-5)),0.,1.);dir+=delta*w;len+=dot(n,n)*w;}
void tap(inout vec3 sum,inout float total,vec2 off,vec2 dir,vec2 stretch,float lob,float limit,vec3 color){vec2 v=vec2(dot(off,dir),dot(off,vec2(-dir.y,dir.x)))*stretch;float d=min(dot(v,v),limit);float a=.4*d-1.;float b=lob*d-1.;float weight=(1.5625*a*a-.5625)*b*b;sum+=color*weight;total+=weight;}
void main(){vec2 p=vUV*sourceSize-.5,base=floor(p),f=fract(p);
vec3 b=fetchPixel(base+vec2(0,-1)),c=fetchPixel(base+vec2(1,-1)),e=fetchPixel(base+vec2(-1,0)),g=fetchPixel(base+vec2(1,0)),h=fetchPixel(base+vec2(2,0)),i=fetchPixel(base+vec2(-1,1)),j=fetchPixel(base+vec2(0,1)),k=fetchPixel(base+vec2(1,1)),l=fetchPixel(base+vec2(2,1)),n=fetchPixel(base+vec2(0,2)),o=fetchPixel(base+vec2(1,2)),m=fetchPixel(base);
vec2 dir=vec2(0.);float len=0.;edge(dir,len,(1.-f.x)*(1.-f.y),lum(b),lum(e),lum(m),lum(g),lum(j));edge(dir,len,f.x*(1.-f.y),lum(c),lum(m),lum(g),lum(h),lum(k));edge(dir,len,(1.-f.x)*f.y,lum(m),lum(i),lum(j),lum(k),lum(n));edge(dir,len,f.x*f.y,lum(g),lum(j),lum(k),lum(l),lum(o));
dir=dot(dir,dir)<0.000030517578?vec2(1.,0.):normalize(dir);len=pow(len*.5,2.);float st=1./max(abs(dir.x),abs(dir.y));vec2 stretch=vec2(mix(1.,st,len),1.-.5*len);float lob=mix(.5,.21,len),lim=1./lob;vec3 sum=vec3(0.);float total=0.;
tap(sum,total,vec2(0,-1)-f,dir,stretch,lob,lim,b);tap(sum,total,vec2(1,-1)-f,dir,stretch,lob,lim,c);tap(sum,total,vec2(-1,0)-f,dir,stretch,lob,lim,e);tap(sum,total,-f,dir,stretch,lob,lim,m);tap(sum,total,vec2(1,0)-f,dir,stretch,lob,lim,g);tap(sum,total,vec2(2,0)-f,dir,stretch,lob,lim,h);tap(sum,total,vec2(-1,1)-f,dir,stretch,lob,lim,i);tap(sum,total,vec2(0,1)-f,dir,stretch,lob,lim,j);tap(sum,total,vec2(1,1)-f,dir,stretch,lob,lim,k);tap(sum,total,vec2(2,1)-f,dir,stretch,lob,lim,l);tap(sum,total,vec2(0,2)-f,dir,stretch,lob,lim,n);tap(sum,total,vec2(1,2)-f,dir,stretch,lob,lim,o);
vec3 lo=min(min(m,g),min(j,k)),hi=max(max(m,g),max(j,k));gl_FragColor=vec4(clamp(sum/max(total,1e-5),lo,hi),1.);}`;
const FSR_RCAS=`precision highp float;
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 sourceSize;uniform float sharpness;
vec3 sampleAt(vec2 off){return texture2D(textureSampler,clamp(vUV+off/sourceSize,.5/sourceSize,1.-.5/sourceSize)).rgb;}
void main(){vec3 n=sampleAt(vec2(0,1)),s=sampleAt(vec2(0,-1)),w=sampleAt(vec2(-1,0)),e=sampleAt(vec2(1,0)),c=sampleAt(vec2(0));vec3 lo=min(min(n,s),min(w,e)),hi=max(max(n,s),max(w,e));vec3 hitMin=min(lo,c)/max(4.*hi,vec3(1e-5));vec3 hitMax=-(1.-max(hi,c))/max(4.*(1.-lo),vec3(1e-5));vec3 l=max(-hitMin,hitMax);float weight=clamp(max(max(l.r,l.g),l.b),-.1875,0.)*sharpness;gl_FragColor=vec4(clamp((c+weight*(n+s+w+e))/(1.+4.*weight),0.,1.),1.);}`;
// Mobile fast reconstruction: one full-output pass, five bilinear taps, local anti-ringing clamp.
// Reference EASU + RCAS remains available with ?fsrReference=1 or other FSR presets.
const MOBILE_RECONSTRUCT=`precision mediump float;
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 sourceSize;uniform float sharpness;
void main(){vec2 px=1./sourceSize;vec2 uv=clamp(vUV,px*.5,1.-px*.5);
vec3 c=texture2D(textureSampler,uv).rgb;
vec3 n=texture2D(textureSampler,clamp(uv+vec2(0.,px.y),px*.5,1.-px*.5)).rgb;
vec3 s=texture2D(textureSampler,clamp(uv-vec2(0.,px.y),px*.5,1.-px*.5)).rgb;
vec3 e=texture2D(textureSampler,clamp(uv+vec2(px.x,0.),px*.5,1.-px*.5)).rgb;
vec3 w=texture2D(textureSampler,clamp(uv-vec2(px.x,0.),px*.5,1.-px*.5)).rgb;
vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));
vec3 detail=c-(n+s+e+w)*.25;vec3 result=clamp(c+detail*(.22+.90*sharpness),lo,hi);
gl_FragColor=vec4(result,1.);}`;
function mobileReconstruction(p,mobile,reference){return mobile&&p.fsr!=='off'&&!reference;}
// Same 12 source taps and edge reconstruction as EASU; sharpen with samples already in registers.
// This is not AMD RCAS: reference 2-pass remains selectable via fsrReference=1.
const MOBILE_QUALITY_RECONSTRUCT=FSR_EASU.replace('uniform vec2 sourceSize;','uniform vec2 sourceSize;uniform float sharpness;').replace('gl_FragColor=vec4(clamp(sum/max(total,1e-5),lo,hi),1.);',`vec3 reconstructed=clamp(sum/max(total,1e-5),lo,hi);vec3 surround=(b+c+e+h+i+l+n+o)*.125;vec3 delta=reconstructed-surround;vec3 sharpened=clamp(reconstructed+delta*(.52*sharpness),lo,hi);gl_FragColor=vec4(sharpened,1.);`);
// 2.2.3: cinematic finish fused into the mobile reconstruction pass.
// No extra render target or sampler. Local bloom reuses the existing neighbourhood;
// optional camera blur adds two reads only while the camera is turning.
const CINEMA_UNIFORMS=`uniform float cinemaGrade;uniform float cinemaBloom;uniform vec2 cinemaMotion;
vec3 cinemaBright(vec3 c){return c*smoothstep(.72,.98,max(max(c.r,c.g),c.b));}
vec3 cinemaFinish(vec3 c,vec3 halo){
 c+=halo*cinemaBloom*(1.-c*.65);
 float l=dot(c,vec3(.2126,.7152,.0722));
 float chroma=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
 float neutral=1.-smoothstep(.16,.52,chroma);
 float mid=4.*l*(1.-l);
 // Lift near-black detail but keep pure black, preserve colourful camos and tracers.
 vec3 graded=c+(vec3(.014,.024,.031)*mid*neutral*(1.-l))+(c-vec3(l))*(.07*mid);
 graded+=vec3(.018,.012,.003)*mid*l*neutral;
 return clamp(mix(c,graded,cinemaGrade),0.,1.);
}
vec3 cinemaBlur(vec3 c){float a=clamp(length(cinemaMotion)*52.,0.,.23);if(a>.0015){vec2 lo=.5/sourceSize,hi=1.-lo;
 vec3 b=(texture2D(textureSampler,clamp(vUV+cinemaMotion,lo,hi)).rgb+texture2D(textureSampler,clamp(vUV-cinemaMotion,lo,hi)).rgb)*.5;c=mix(c,b,a);}return c;}
`;
function cinemaShader(source,edge){
 const end=edge?'gl_FragColor=vec4(sharpened,1.);':'gl_FragColor=vec4(result,1.);';
 const col=edge?'sharpened':'result',halo=edge?'(cinemaBright(b)+cinemaBright(c)+cinemaBright(n)+cinemaBright(o))*.25':'(cinemaBright(n)+cinemaBright(s)+cinemaBright(e)+cinemaBright(w))*.25';
 if(!source.includes(end)||!source.includes('uniform float sharpness;'))throw Error('cinema shader anchor missing');
 return source.replace('uniform float sharpness;','uniform float sharpness;'+CINEMA_UNIFORMS).replace(end,`vec3 halo=vec3(0.);if(cinemaBloom>.001)halo=${halo};gl_FragColor=vec4(cinemaFinish(cinemaBlur(${col}),halo),1.);`);
}
const MOBILE_CINEMA_FAST=cinemaShader(MOBILE_RECONSTRUCT,false),MOBILE_CINEMA_EDGE=cinemaShader(MOBILE_QUALITY_RECONSTRUCT,true);
function cinemaStrength(q){return q==='low'?0:q==='medium'?.68:1;}
let fusedScreenState={bloom:0,grade:0,x:0,y:0};
let upscaler=null;
function disableUpscaler(reason){const u=upscaler;if(!u)return;u.pending=false;u.active=false;u.reason=reason;for(const pass of [u.easu,u.rcas])if(pass){try{cam.detachPostProcess(pass);}catch{}try{pass.dispose(cam);}catch{}}u.easu=u.rcas=null;console.warn('FSR fallback:',reason);}
function startUpscaler(p,forceLegacy=false){releaseScreenFx();if(upscaler?.easu)disableUpscaler('reconfigured');upscaler={active:false,pending:false,reason:'',easu:null,rcas:null};if(p.fsr==='off')return;if(engine.isWebGPU||!B.PostProcess||!B.Effect?.ShadersStore||!cam.attachPostProcess){upscaler.reason='backend unsupported';return;}try{const u=upscaler;u.fast=mobileReconstruction(p,touchMode,new URLSearchParams(location.search).get('fsrReference')==='1');if(u.fast){u.edge=p.fsr!=='performance';u.cinema=!forceLegacy&&new URLSearchParams(location.search).get('shaderLegacy')!=='1';const shaderName=u.cinema?(u.edge?'aegisCinemaEdge223':'aegisCinemaFast223'):(u.edge?'aegisLegacyEdge223':'aegisLegacyFast223');B.Effect.ShadersStore[shaderName+'FragmentShader']=u.cinema?(u.edge?MOBILE_CINEMA_EDGE:MOBILE_CINEMA_FAST):(u.edge?MOBILE_QUALITY_RECONSTRUCT:MOBILE_RECONSTRUCT);u.easu=new B.PostProcess('Mobile reconstruction',shaderName,u.cinema?['sourceSize','sharpness','cinemaGrade','cinemaBloom','cinemaMotion']:['sourceSize','sharpness'],null,p.ratio,null,u.edge?B.Texture.NEAREST_SAMPLINGMODE:B.Texture.BILINEAR_SAMPLINGMODE,engine,false);u.easu.onApply=fx=>{fx.setFloat2('sourceSize',Math.max(1,u.easu.width),Math.max(1,u.easu.height));fx.setFloat('sharpness',p.sharpness);if(u.cinema){fx.setFloat('cinemaGrade',fusedScreenState.grade);fx.setFloat('cinemaBloom',fusedScreenState.bloom);fx.setFloat2('cinemaMotion',fusedScreenState.x,fusedScreenState.y);}};u.pending=true;u.started=performance.now();return;}B.Effect.ShadersStore.aegisEasuFragmentShader=FSR_EASU;B.Effect.ShadersStore.aegisRcasFragmentShader=FSR_RCAS;u.easu=new B.PostProcess('FSR EASU','aegisEasu',['sourceSize'],null,p.ratio,null,B.Texture.NEAREST_SAMPLINGMODE,engine,false);u.rcas=new B.PostProcess('FSR RCAS','aegisRcas',['sourceSize','sharpness'],null,1,null,B.Texture.NEAREST_SAMPLINGMODE,engine,false);if(!touchMode&&(engine.getCaps().maxMSAASamples||0)>=2)u.easu.samples=2;u.easu.onApply=fx=>fx.setFloat2('sourceSize',Math.max(1,u.easu.width),Math.max(1,u.easu.height));u.rcas.onApply=fx=>{fx.setFloat2('sourceSize',Math.max(1,u.rcas.width),Math.max(1,u.rcas.height));fx.setFloat('sharpness',p.sharpness);};u.pending=true;u.started=performance.now();}catch(e){failUpscaler('initialization failed',p);}}
function failUpscaler(reason,p=appliedRender){if(upscaler?.cinema&&p){console.warn('Cinema fallback:',reason);startUpscaler(p,true);return;}disableUpscaler(reason);}
function activateUpscaler(){const u=upscaler;if(!u?.pending)return;try{if(performance.now()-u.started>8000){failUpscaler('compile timeout');return;}if(!u.easu.isReady()||(!u.fast&&!u.rcas.isReady()))return;if(!u.easu.isSupported||(!u.fast&&!u.rcas.isSupported)){failUpscaler('shader unsupported');return;}cam.attachPostProcess(u.easu);if(u.rcas)cam.attachPostProcess(u.rcas);u.pending=false;u.active=true;}catch(e){failUpscaler('attachment failed');}}


const FX_POST=`precision mediump float;varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 pixel;uniform vec2 motion;uniform float bloom;uniform float polish;vec3 readAt(vec2 d){return texture2D(textureSampler,clamp(vUV+d,vec2(0.),vec2(1.))).rgb;}vec3 bright(vec3 c){float peak=max(max(c.r,c.g),c.b);return c*smoothstep(.84,1.,peak);}void main(){vec3 c=readAt(vec2(0.));float amt=clamp(length(motion)*52.,0.,.23);if(amt>.0015){vec3 blur=(readAt(motion)+readAt(-motion))*.5;c=mix(c,blur,amt);}if(bloom>.001){vec3 halo=(bright(readAt(pixel*vec2(2.5,2.5)))+bright(readAt(pixel*vec2(-2.5,2.5)))+bright(readAt(pixel*vec2(2.5,-2.5)))+bright(readAt(pixel*vec2(-2.5,-2.5))))*.25;c+=halo*bloom*(1.-c*.55);}float lum=dot(c,vec3(.2126,.7152,.0722));float shadow=1.-smoothstep(.08,.44,lum);float chroma=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);float mask=1.-smoothstep(.18,.62,chroma);vec3 graded=c+vec3(.004,.012,.019)*shadow*mask;c=mix(c,graded,polish);gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
let screenFx=null,fxLastYaw=0,fxLastPitch=0,fxMotionX=0,fxMotionY=0,fxDisabled=false;
function releaseScreenFx(){if(screenFx){const pass=screenFx.pass;try{cam.detachPostProcess(pass);}catch{}try{pass.dispose(cam);}catch{}screenFx=null;}fxMotionX=fxMotionY=0;}
function stopScreenFx(){releaseScreenFx();fxDisabled=true;}
function advanceScreenFx(dt){const p=appliedRender,fx=modules['polish174.js'].screen(p,playing,paused,$('reducedMotion').value==='on',hofShowcaseActive()||previewOpen);const dx=Math.atan2(Math.sin(yaw-fxLastYaw),Math.cos(yaw-fxLastYaw)),dy=pitch-fxLastPitch;fxLastYaw=yaw;fxLastPitch=pitch;
 if(cinema430){if(screenFx)releaseScreenFx();const mv=modules['polish174.js'].motionVector({x:fxMotionX,y:fxMotionY},dx,dy,dt,fx.blur);fxMotionX=mv.x;fxMotionY=mv.y;return;}
 if(upscaler?.active&&upscaler.cinema){if(screenFx)releaseScreenFx();const mv=modules['polish174.js'].motionVector({x:fxMotionX,y:fxMotionY},dx,dy,dt,fx.blur);fxMotionX=mv.x;fxMotionY=mv.y;fusedScreenState.grade=cinemaStrength(p.q);fusedScreenState.bloom=fx.bloom;fusedScreenState.x=mv.x;fusedScreenState.y=mv.y;return;}
 if(!fx.enabled){if(screenFx)releaseScreenFx();return;}if(fxDisabled||engine.isWebGPU||!B.PostProcess||!B.Effect?.ShadersStore||upscaler?.pending)return;
 const blurVector=modules['polish174.js'].motionVector({x:fxMotionX,y:fxMotionY},dx,dy,dt,fx.blur);fxMotionX=blurVector.x;fxMotionY=blurVector.y;
 if(!screenFx){try{B.Effect.ShadersStore.aegisFx174FragmentShader=FX_POST;const pass=new B.PostProcess('Visual polish / bloom / camera blur','aegisFx174',['pixel','motion','bloom','polish'],null,1,null,B.Texture.BILINEAR_SAMPLINGMODE,engine,false);screenFx={pass,attached:false,start:performance.now()};pass.onApply=f=>{const live=modules['polish174.js'].screen(appliedRender,playing,paused,$('reducedMotion').value==='on',hofShowcaseActive()||previewOpen);f.setFloat2('pixel',1/Math.max(1,pass.width),1/Math.max(1,pass.height));f.setFloat2('motion',live.blur?fxMotionX:0,live.blur?fxMotionY:0);f.setFloat('bloom',live.bloom);f.setFloat('polish',live.grade);};}catch(e){stopScreenFx();return;}}
 if(!screenFx.attached){try{if(performance.now()-screenFx.start>8000){stopScreenFx();return;}if(screenFx.pass.isReady()&&screenFx.pass.isSupported){cam.attachPostProcess(screenFx.pass);screenFx.attached=true;}}catch(e){stopScreenFx();}}}

let renderFailed=false;
// Phones take the graphics away when memory runs short, or from a game left in the background. In play: come back one
// preset lower. In the background: come back as it was. Anywhere else, or already on Low, the error screen as before.
function contextLost328(){const q=appliedRender?.q,away=document.hidden;if(!touchMode||(!away&&!STEP328[q])){renderFailure(new Error('Graphics context lost'));return;}
 const back=new Promise(ok=>canvas.addEventListener('webglcontextrestored',ok,{once:true}));
 if(away){listen(document,'visibilitychange',()=>window.hofRestart({after:back,splash:true}),{once:true});return;}
 guard328(q,60000);dropGuard328=false;window.hofRestart({after:back,splash:true});}
// A new quality or map rebuilds the game inside the same page (hofRestart in hof-gate-1.0.js). Reloading the page closed the
// game in front of the player, and on a phone the old graphics could still be in memory while the new ones loaded.
function restart352(){readLoadout();window.hofRestart();}
// The last picture of the menu's stage, which the restart leaves on the glass while the new stage is built.
function still353(){try{(hofShowcaseActive()&&lobbySceneReady&&!previewOpen?lobbyScene:scene).render();const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;c.getContext('2d').drawImage(canvas,0,0);return c;}catch(e){return null;}}
function dispose352(quiet=false){const still=quiet?still353():null;if(playing)exit();leave328();ready=false;gone352=deploying=true;++loadSerial;++lobbyStageWeaponRevision;for(const off of off352.splice(0))off();combatAudio.close();engine.dispose();if(!quiet)document.body.classList.remove('ready','hof-live-operator');window.__aegisWorldGraphics=window.hofGame=null;return still;}
let gone352=false,dropGuard328=true;const leave328=()=>{if(dropGuard328)guard328();};listen(window,'pagehide',leave328);listen(document,'visibilitychange',()=>{if(document.hidden)leave328();});
function showEngineError(e,stage){if(gone352)return;if(!(engine?.webGLVersion>=2))window.hofTooOld?.(true);console.error('[HOF]',stage,e);window.hofStats?.bug(stage+': '+(e?.message||e),e?.stack);closeCover360();ready=false;document.body.classList.remove('ready','hof-live-operator');hofStatus('OPERATOR PREVIEW');$('status').textContent='';$('deploy').textContent='TRY AGAIN';$('deploy').disabled=false;$('deploy').onclick=()=>location.reload();const detail=stage+' · '+String(e?.message||e);message('The game hit a graphics problem.');$('renderDetails').textContent='The game hit a graphics problem. Reload, or switch to Safe Graphics.';$('renderError').hidden=false;$('weaponpic').hidden=false;const r=$('gfxReadout');if(r)r.textContent='RENDERER ERROR · '+detail;}
function renderFailure(e){if(renderFailed)return;document.body.classList.remove('hof-live-operator');combatAudio.stop();renderFailed=true;paused=true;try{resetInput();}catch{}try{engine?.stopRenderLoop();}catch{}showEngineError(e,'FRAME');}
const steady407={on:false};
function adaptMobileResolution(fps){if(engine.maxFPS&&!(playing&&!paused&&steady407.on))engine.maxFPS=undefined;else if(steady407.on&&playing&&!paused)engine.maxFPS=30;if(!touchMode){adaptDesktopResolution430(fps);return;}if(!playing||paused||!appliedRender?.adaptive)return;const d=dynamicResolution,c=modules['cinema430.js'],t=performance.now()/1000,even=steady407.on;
 if(lowTier309&&$('fpsTarget')?.value!=='60'&&$('fpsTarget')?.value!=='120'&&c.steadyStep(steady407,fps,d.factor<=d.min+.001||t<(d.hold||0),t)){d.cut=null;d.good=d.bad=0;engine.maxFPS=steady407.on?30:undefined;return;}
 if(!c.phoneStep(d,even?fps*2:fps,t))return;
 try{localStorage.setItem(resKey410(appliedRender.q),String(d.factor));}catch{}applyScreenResolution(appliedRender);updateRenderReadout();}
// 4.3 desktop Ultra/EPIC: trade pixels (down to 72 %) for a steady 60, back up in small steps once it holds.
// High-refresh pacing: the panel rate comes from the fastest steady frame intervals; the player's frame-rate target
// (Match display, 60, 120, 144) drives desktop dynamic resolution and the shadow cadence.
const pace430={hz:60,last:0,intervals:[],fps:60};
function pacePanel430(now){const d=now-pace430.last;pace430.last=now;if(d>0&&d<60){pace430.intervals.push(d);if(pace430.intervals.length>=150){pace430.hz=Math.max(pace430.hz,modules['cinema430.js'].displayHz(pace430.intervals));pace430.intervals.length=0;}}}
function paceTarget430(){return modules['cinema430.js'].paceTarget(document.getElementById('fpsTarget')?.value||'auto',pace430.hz);}
function adaptDesktopResolution430(fps){if(!playing||paused||!appliedRender?.dynamicRes)return;const now=performance.now();if(now-dynamicResolution.lastChange<1900)return;const c=modules['cinema430.js'],r=c.resolutionStep(dynamicResolution.factor,fps,badWindows,goodWindows,c.paceWindows(paceTarget430()));badWindows=r.bad;goodWindows=r.good;if(r.changed){dynamicResolution.factor=r.factor;dynamicResolution.lastChange=now;applyScreenResolution(appliedRender);updateRenderReadout();}}
function measurePerformance(){frameCount++;const now=performance.now();pacePanel430(now);const ms=now-frameStart;if(ms<2200)return;const fps=frameCount*1000/ms;pace430.fps=fps;frameCount=0;frameStart=now;$('perf').textContent=Math.round(fps)+' FPS';adaptMobileResolution(fps);updateRenderReadout();}
function applyTouchStyle(){document.documentElement.style.setProperty('--control-size',String(clamp(Number($('controlSize').value)||1,.85,1.15)));document.documentElement.style.setProperty('--control-opacity',String(clamp(Number($('controlOpacity').value)||.85,.4,1)));}
function isPortrait(){return matchMedia('(orientation: portrait)').matches;}
function resizeGame(){if(engine&&appliedRender)applyScreenResolution(appliedRender);else engine?.resize();syncOrientation();}
function syncOrientation(){const rotate=touchMode&&playing&&isPortrait();$('rotateNotice').hidden=!rotate;if(rotate&&active())pause();}
async function requestGameScreen(){try{const el=document.documentElement;const request=el.requestFullscreen||el.webkitRequestFullscreen;if(request&&!document.fullscreenElement&&!document.webkitFullscreenElement)await request.call(el);if(screen.orientation?.lock)await screen.orientation.lock('landscape');$('screenStatus').textContent=screen.orientation?.lock?'Landscape requested.':'Rotate your phone manually if needed.';}catch{$('screenStatus').textContent='Fullscreen or orientation lock is not available in this browser. Rotate manually.';}finally{resizeGame();}}
// Keep the canvas free of native pinch, double tap and selection gestures. Menu scrolling remains enabled.
const blockGesture=e=>{if(e.cancelable)e.preventDefault();};
for(const type of ['gesturestart','gesturechange','gestureend'])listen(document,type,blockGesture,{passive:false});
listen(document,'dblclick',e=>{if(playing)blockGesture(e);},{passive:false});
listen(document,'contextmenu',e=>{if(playing)blockGesture(e);});
$('fullscreen').onclick=requestGameScreen;$('rotateExit').onclick=()=>exit();
listen(window,'orientationchange',()=>setTimeout(resizeGame,150));if(window.visualViewport)listen(window.visualViewport,'resize',resizeGame);listen(document,'fullscreenchange',resizeGame);
// 2.2.4: exact GPU skinning specialization, performed only once per imported asset.
const skinStats224={meshes:0,vertices:0,oldSlots:0,newSlots:0,uniformRigs:0};
function requiredSkinSlots224(weights,extra,vertexCount){
 if(!Number.isInteger(vertexCount)||vertexCount<1||!weights||weights.length!==vertexCount*4||extra&&extra.length!==vertexCount*4)return null;
 let last=0;
 for(let i=0;i<weights.length;i+=4){let sum=0;for(let k=0;k<4;k++){const w=weights[i+k];if(!Number.isFinite(w)||w<0)return null;sum+=w;if(w!==0)last=Math.max(last,k+1);}
  if(extra)for(let k=0;k<4;k++){const w=extra[i+k];if(!Number.isFinite(w)||w<0)return null;sum+=w;if(w!==0)last=Math.max(last,k+5);}
  if(Math.abs(sum-1)>.001)return null;
 }
 return last||null;
}
function canUseUniformBones224(bones,maxVectors){return Number.isInteger(bones)&&bones>0&&bones<=24&&Number.isFinite(maxVectors)&&maxVectors>=256&&(bones+1)*4+256<=maxVectors;}// 3.65: the PBR shader itself needs about 190; at the common phone limit of 256 the bones go in a texture (the glove shader failed there and fell back to the CPU)
function optimizeSkin224(container,caps){
 if(!touchMode||perfLegacy224)return;
 const rigs=new Set();
 for(const m of container.meshes||[]){
  if(!m.skeleton||!m.computeBonesUsingShaders||!m.getVerticesData||!m.getTotalVertices)continue;
  const old=m.numBoneInfluencers,n=m.getTotalVertices();if(!Number.isInteger(old)||old<1||old>8)continue;
  const w=m.getVerticesData(B.VertexBuffer.MatricesWeightsKind),extra=old>4?m.getVerticesData(B.VertexBuffer.MatricesWeightsExtraKind):null;
  if(old>4&&!extra)continue;
  const slots=requiredSkinSlots224(w,extra,n);if(!slots||slots>old)continue;
  // All omitted weights are exactly zero; never change buffers, pose, or skeleton.
  if(slots<old)m.numBoneInfluencers=slots;
  skinStats224.meshes++;skinStats224.vertices+=n;skinStats224.oldSlots+=n*old;skinStats224.newSlots+=n*slots;
  if(canUseUniformBones224(m.skeleton.bones?.length,caps?.maxVertexUniformVectors))rigs.add(m.skeleton);
 }
 for(const rig of rigs){if(rig.useTextureToStoreBoneMatrices===true){rig.useTextureToStoreBoneMatrices=false;skinStats224.uniformRigs++;}}
}
async function asset(file,parent,targetScene=scene){
 const url=new URL(file,document.baseURI),glb=url.pathname.toLowerCase().endsWith('.glb');if(glb)url.searchParams.set('v',url.pathname.endsWith('_v234.glb')?'234':'230');const i=url.href.lastIndexOf('/');
 const a=await B.SceneLoader.LoadAssetContainerAsync(url.href.slice(0,i+1),url.href.slice(i+1),targetScene,undefined,glb?'.glb':undefined);
 try{optimizeSkin224(a,engine.getCaps());}catch(e){console.warn('Skin optimization fallback',e);}
 a.addAllToScene();
 const root=new B.TransformNode('asset',targetScene);root.parent=parent;
 for(const n of a.rootNodes)n.parent=root;
 for(const m of a.meshes){m.isPickable=false;if(m.getTotalVertices?.()>0)m.receiveShadows=true;}
 root.metadata={...(root.metadata||{}),sourceUrl:url.href};
 return {a,root,dispose(){a.dispose();root.dispose();}};
}
function assetWithTimeout(file,parent,ms=12000){let expired=false,timer=0;const task=asset(file,parent).then(a=>{clearTimeout(timer);if(expired){a.dispose?.();return null;}return a;},error=>{clearTimeout(timer);throw error;});const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('Timed out loading '+file+' after '+ms+'ms'));},ms);});return Promise.race([task,timeout]).then(a=>{if(!a)throw new Error('Late asset discarded: '+file);return a;});}
let menus355=false;// the operator is on screen: the menus can open, even while the map is still being built
let lobbyEquipment=null,lobbyEquipRevision=0,lobbyEquipTask=Promise.resolve(),lobbyEquipSignature='';
const hofPolishSafe=new URLSearchParams(location.search).get('safe')==='1';
let hofMenuFrame=false,lobbyCameraLayout240='',lobbySwayAccumulator240=0;
function hofStatus(text){for(const id of ['operatorStatus','operatorLiveStatus']){const e=$(id);if(e&&e.textContent!==text)e.textContent=text;}}
// These pages cover the whole canvas: drawing the map behind them only costs heat and battery.
function pageOnTop362(){const list=playing?paused&&!COVER360.on&&['settings','loadouts']:!previewOpen&&['map','store','upgrades','redeem','friends','career','settings'];return !!list&&list.includes(document.body.dataset.hs)&&!document.body.classList.contains('hof-hud-editing');}
function hofShowcaseActive(){return !playing&&!previewOpen&&(!$('play').hidden||!$('operators').hidden);}
function lobbyStageMaterial(name,diffuse,specular='#59616a',emissive=null,power=38){
 const m=new B.StandardMaterial(name,lobbyScene);m.diffuseColor=B.Color3.FromHexString(diffuse);m.specularColor=B.Color3.FromHexString(specular);m.specularPower=power;if(emissive)m.emissiveColor=B.Color3.FromHexString(emissive);return m;
}
function lobbyStageBox(name,w,h,d,x,y,z,material){
 const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},lobbyScene);m.position.set(x,y,z);m.material=material;m.isPickable=false;m.checkCollisions=false;m.receiveShadows=false;return m;
}
function createLobbyHangarScene(){
 lobbyScene=new B.Scene(engine);lobbyScene.skipPointerMovePicking=true;lobbyScene.skipPointerDownPicking=true;lobbyScene.skipPointerUpPicking=true;lobbyScene.constantlyUpdateMeshUnderPointer=false;lobbyScene.useRightHandedSystem=scene.useRightHandedSystem;
 lobbyScene.clearColor=new B.Color4(.03,.036,.045,1);
 lobbyCamera=new B.FreeCamera('AEGIS independent squad bay camera',vec(0,1.22,3.92),lobbyScene);lobbyCamera.minZ=.08;lobbyCamera.maxZ=90;lobbyCamera.setTarget(vec(0,1.22-3.92*Math.tan(Math.PI/120),0));lobbyScene.activeCamera=lobbyCamera;
 // Apply the two-hand IK after Babylon evaluates Lobby_Hold, not before it. Otherwise the animation overwrites the hand pose every frame and the rifle floats in front of the operator.
 lobbyScene.onAfterAnimationsObservable.add(()=>{if(lobbySceneReady&&hofShowcaseActive()&&!deploying)updateLobbyStageWeapons(engine.getDeltaTime()/1000);});
 // 3.76: lit from where the picture is lit: the snow light of the door and the lamps from behind, on both edges of the figure, and one
 // lamp in front. They hang close and high, so the light dies towards the boots. Four lights are as many as a material takes.
 const light=(name,at,intensity,color)=>{const l=new B.PointLight(name,vec(...at),lobbyScene);l.falloffType=B.Light.FALLOFF_PHYSICAL;l.intensity=intensity;l.diffuse=new B.Color3(...color);l.specular=l.diffuse.scale(.35);return l;};
 const hemi=new B.HemisphericLight('squad bay ambient',vec(0,1,0),lobbyScene);hemi.intensity=.24;hemi.diffuse=new B.Color3(.70,.82,.96);hemi.specular=B.Color3.Black();hemi.groundColor=new B.Color3(.08,.08,.085);
 light('squad bay door light',[-1.7,2.7,-1.4],50,[.62,.80,1]);light('squad bay lamps',[1.75,2.6,-1.35],42,[1,.90,.78]);light('squad bay front',[-1.0,2.9,1.6],10,[1,.93,.84]);
 // 3.74: the hangar is one picture, path traced from this very camera (tools/lobby_v374), so it costs two triangles.
 const lo=['low','medium',touchMode&&'high'].includes($('quality').value),D=60,back=B.MeshBuilder.CreatePlane('squad bay hangar',{width:2*HANGAR374.x*D,height:2*HANGAR374.y*D},lobbyScene),paint=back.material=new B.StandardMaterial('squad bay hangar',lobbyScene);
 back.parent=lobbyCamera;back.position.z=-D;back.isPickable=false;paint.emissiveTexture=new B.Texture('assets/textures/lobby376/hangar'+(lo?'_lo':'')+'.webp',lobbyScene,true,true);paint.emissiveTexture.wrapU=paint.emissiveTexture.wrapV=B.Texture.CLAMP_ADDRESSMODE;paint.disableLighting=true;paint.diffuseColor=paint.specularColor=B.Color3.Black();paint.backFaceCulling=false;paint.disableDepthWrite=true;
 // Snow keeps falling in the two open doors: [centre x, y, half width, half height] in the picture.
 const snow=new B.Mesh('squad bay snow',lobbyScene),doors=[[0,.05,.13,.055],[-.406,.078,.05,.095]],at=[],uv=[],ix=[];
 doors.forEach(([x,y,w,h],i)=>{for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){at.push((x+u*w)*D,(y+v*h)*D,.5);uv.push(u,v);}ix.push(...[0,1,2,0,2,3].map(k=>k+i*4));});
 snow.setVerticesData('position',at);snow.setVerticesData('uv',uv);snow.setIndices(ix);snow.parent=back;snow.isPickable=false;
 const flakes=snow.material=new B.ShaderMaterial('squad bay snow',lobbyScene,{vertexSource:'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vP,vE;void main(){vP=position.xy/'+D+'.;vE=uv;gl_Position=worldViewProjection*vec4(position,1.);}',
  fragmentSource:`precision highp float;varying vec2 vP,vE;uniform float time;float layer(vec2 p,float n,float fall,float r){p=p*n+vec2(sin(time*.4+n)*.5,time*fall);vec2 c=floor(p),h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453);return (1.-smoothstep(0.,r,length(p-c-.5-(h-.5)*.7)))*step(.35,h.x);}
void main(){vec2 e=(1.-smoothstep(vec2(.6),vec2(1.),abs(vE)));gl_FragColor=vec4(vec3(.80,.88,1.)*(layer(vP,90.,2.6,.17)*.30+layer(vP,52.,2.,.14)*.45)*e.x*e.y,1.);}`},{attributes:['position','uv'],uniforms:['worldViewProjection','time'],needAlphaBlending:true});
 flakes.alphaMode=B.Constants.ALPHA_ADD;flakes.backFaceCulling=false;flakes.disableDepthWrite=true;lobbyScene.onBeforeRenderObservable.add(()=>{const on=$('reducedMotion').value!=='on';if(snow.isEnabled()!==on)snow.setEnabled(on);if(on)flakes.setFloat('time',performance.now()*.001%600);});
 shadow376();
}
// Half the width and height of the hangar's picture, one metre from the camera.
const HANGAR374={x:.86,y:.36};
// 3.76 the operator's shadow. A small picture of the figure, taken along the light, is laid on the floor: sharp at the boots, softer
// further away, and darkest right under each sole. The figure only breathes, so a new picture every few frames is enough.
const SHADOW376={dir:[.50,-.74,.56],size:3.2};
let shadowMap376=null;
function shadow376(){
 const low=$('quality').value==='low',d=vec(...SHADOW376.dir).normalize(),eye=new B.FreeCamera('squad bay shadow camera',d.scale(-6),lobbyScene),h=SHADOW376.size/2;eye.mode=B.Camera.ORTHOGRAPHIC_CAMERA;eye.orthoLeft=-h;eye.orthoRight=h;eye.orthoBottom=-h;eye.orthoTop=h;eye.minZ=1;eye.maxZ=12;eye.position.addInPlaceFromFloats(0,.85,0);eye.setTarget(vec(0,.85,0));
 const map=shadowMap376=new B.RenderTargetTexture('squad bay shadow',low?160:320,lobbyScene,{generateMipMaps:false,generateDepthBuffer:true});map.clearColor=new B.Color4(0,0,0,0);map.activeCamera=eye;map.renderList=[];map.refreshRate=low?20:6;map.renderParticles=false;map.wrapU=map.wrapV=B.Texture.CLAMP_ADDRESSMODE;lobbyScene.customRenderTargets.push(map);
 const black=map.black376=new B.StandardMaterial('squad bay shadow caster',lobbyScene);black.disableLighting=true;black.emissiveColor=B.Color3.White();black.backFaceCulling=false;
 // Softening it takes many reads, so that is done in a second small picture laid flat on the floor, only after a new first one; the
 // floor itself costs one read a pixel.
 B.Effect.ShadersStore.floorShadow376FragmentShader=`precision highp float;varying vec2 vUV;uniform sampler2D map;uniform mat4 light;uniform vec4 feet,toe;
float sole(vec2 p,vec2 f,vec2 t){vec2 c=f+t*.07,q=p-c;q=vec2(dot(q,t),dot(q,vec2(-t.y,t.x)))/vec2(.21,.115);return exp(-dot(q,q)*.9);}
void main(){vec2 p=(vUV-.5)*3.4+vec2(0.,-.25),l=(light*vec4(p.x,.012,p.y,1.)).xy*.5+.5;float far=min(length(p-feet.xy),length(p-feet.zw)),r=mix(.006,.055,clamp((far-.08)/1.3,0.,1.)),s=0.;
 for(int i=0;i<16;i++){float k=float(i)+.5,a=k*2.39996;s+=texture2D(map,l+vec2(cos(a),sin(a))*r*sqrt(k/16.)).a;}s/=16.;
 float under=max(sole(p,feet.xy,toe.xy),sole(p,feet.zw,toe.zw)),body=exp(-dot(p,p)*5.)*.34,edge=smoothstep(1.75,1.1,length(p));
 gl_FragColor=vec4(0.,0.,0.,(1.-(1.-s*mix(.74,.42,clamp(far/1.4,0.,1.)))*(1.-under*.86)*(1.-body))*edge);}`;
 const floor=new B.ProceduralTexture('squad bay floor shadow',low?192:384,'floorShadow376',lobbyScene,null,false);floor.refreshRate=0;floor.wrapU=floor.wrapV=B.Texture.CLAMP_ADDRESSMODE;floor.hasAlpha=true;
 floor.setTexture('map',map);floor.setMatrix('light',eye.getViewMatrix(true).multiply(eye.getProjectionMatrix(true)));
 const m=lobbyStageShadowMaterial=new B.StandardMaterial('squad bay shadow',lobbyScene);m.disableLighting=true;m.diffuseColor=m.specularColor=B.Color3.Black();m.opacityTexture=floor;m.backFaceCulling=false;m.disableDepthWrite=true;
 m.feet=new B.Vector4(0,.1,0,.1);m.toe=new B.Vector4(0,1,0,1);floor.setVector4('feet',m.feet);floor.setVector4('toe',m.toe);map.onAfterUnbindObservable.add(()=>floor.resetRefreshCounter());
}
// What throws the shadow: the figure and the solid parts of the gun in its hands.
function castShadow376(actor){const map=shadowMap376;if(!map)return;const list=[...actor.meshes,...(actor.weapon?.holder.getChildMeshes(false)||[])].filter(m=>m.getTotalVertices?.()&&m.material&&!m.material.needAlphaBlending?.());map.setMaterialForRendering(map.renderList.filter(m=>!m.isDisposed()),undefined);map.renderList=list;map.setMaterialForRendering(list,map.black376);map.resetRefreshCounter();}
const lobbyStageFiles373=new Map();
async function loadLobbyStageContainer(file){
 if(lobbyStageFiles373.has(file))return lobbyStageFiles373.get(file);
 const url=new URL(file,document.baseURI);url.searchParams.set('v','327');const cut=url.href.lastIndexOf('/'),container=await B.SceneLoader.LoadAssetContainerAsync(url.href.slice(0,cut+1),url.href.slice(cut+1),lobbyScene,undefined,'.glb');
 try{optimizeSkin224(container,engine.getCaps());}catch(e){console.warn('Lobby skin optimization fallback',e);}
 for(const g of container.animationGroups)g.stop();   // the loader starts the first clip on the file's own nodes: it would bend the rest pose every later copy is made from
 lobbyStageContainers.push(container);lobbyStageFiles373.set(file,container);return container;
}
// The operator on show follows the chosen skin: a bought one is another model, so it takes the other's place once it has loaded.
let lobbyDress373=0;
async function dressLobby373(){
 const skin=operatorSkinId320(),def=OPERATOR_SKINS320[skin],was=lobbyStageActors[0],turn=++lobbyDress373;if(!lobbySceneReady||!was)return;
 if((was.operator||'')===(def.model||'')){skinOperator320(was.meshes,skin);return;}
 let container;try{container=await loadLobbyStageContainer(operatorFile373(def,LOBBY_OPERATOR327));}catch(e){console.warn('Operator model unavailable',skin,e);return;}
 if(turn!==lobbyDress373)return;
 // The gun goes over to the new hands, so the operator never stands there without one. One that is still loading starts again.
 const gun=was.weapon?.signature===lobbyStageWeaponSignature?was.weapon:null;if(gun){gun.holder.parent=null;was.weapon=null;}else releaseLobbyStageWeapons240();
 lobbyStageActors.length=0;for(const g of was.groups)g.dispose();for(const k of was.model?.a.skeletons||[])k.dispose();was.shadow.dispose();was.root.dispose(false,false);
 const actor=instantiateLobbyStageActor(container,0);if(gun){gun.holder.parent=actor.root;actor.weapon=gun;castShadow376(actor);}if(!hofShowcaseActive()){actor.root.setEnabled(false);actor.shadow.setEnabled(false);}frameLobbyOperator(0);requestLobbyEquipment();
}
listen(window,'hof:wallet',()=>{if(lobbyStageActors[0]&&(lobbyStageActors[0].operator||'')!==(OPERATOR_SKINS320[operatorSkinId320()].model||''))setOperatorSkin320(operatorSkinId320());});
function instantiateLobbyStageActor(container,index){
 const cloned=container.instantiateModelsToScene(name=>'aegis-squad-'+index+'-'+name,false),root=new B.TransformNode('AEGIS squad operator '+(index+1),lobbyScene);
 for(const node of cloned.rootNodes||[])node.parent=root;
 const layout={x:0,z:-.25,s:1.09};root.position.set(layout.x,0,layout.z);root.scaling.setAll(layout.s);root.rotation.y=-.08;
 const meshes=root.getChildMeshes(false)||cloned.meshes||[];for(const mesh of meshes){mesh.isPickable=false;mesh.checkCollisions=false;mesh.receiveShadows=false;}
 const rest=new Map();for(const k of cloned.skeletons||[])for(const b of k.bones||[]){const n=b.getTransformNode?.();if(n&&!rest.has(b.name))rest.set(b.name,{q:n.rotationQuaternion?.clone(),p:n.position.clone()});}
 const groups=cloned.animationGroups||[];for(const group of groups)group.stop();const idle=groups.find(group=>/Lobby_Hold|Idle_Gun/i.test(group.name))||groups.find(group=>/Idle/i.test(group.name));if(idle)idle.start(true,[.96,1.02,.94,1.0][index]||1);
 const shadow=B.MeshBuilder.CreateGround('player contact shadow',{width:3.4,height:3.4},lobbyScene);shadow.position.set(layout.x,.012,layout.z);shadow.material=lobbyStageShadowMaterial;shadow.isPickable=false;shadow.receiveShadows=false;
 const swat=(cloned.skeletons||[]).some(k=>k.bones?.some(b=>b.name==='Middle1R'));if(swat)skinOperator320(meshes);for(const m of meshes)if(/operator_team_patch/i.test(m.material?.name||''))m.material['albedoColor'in m.material?'albedoColor':'diffuseColor']=new B.Color3(.05,.045,.04);   // no team in the lobby: the plate is dark steel, not white
 const model={a:{transformNodes:cloned.transformNodes||[],skeletons:cloned.skeletons||[],meshes,animationGroups:groups},rest,root,harbor:!swat,swat};const actor={root,shadow,groups,meshes,model,operator:lobbyStageFiles373.get(LOBBY_OPERATOR327)===container?'':OPERATOR_SKINS320[operatorSkinId320()].model,index:0,baseYaw:root.rotation.y,weapon:null};lobbyStageActors.push(actor);castShadow376(actor);return actor;
}
async function prewarmLobbySceneShaders240(limit=28,timeoutMs=6500){
 if(!lobbySceneReady||!lobbyScene)return {materials:0,failed:0};const seen=new Set();let materials=0,failed=0;const deadline=performance.now()+timeoutMs;
 for(const mesh of lobbyScene.meshes||[]){if(playing||deploying)break;const material=mesh.material;if(!material||seen.has(material)||typeof material.forceCompilationAsync!=='function')continue;seen.add(material);const remaining=deadline-performance.now();if(remaining<=0)break;try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Lobby shader warmup timeout')),remaining);material.forceCompilationAsync(mesh).then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});});materials++;}catch(error){failed++;console.warn('Lobby material warmup fallback',material.name,error);}if(materials+failed>=limit||performance.now()>=deadline)break;}
 if(!playing&&!deploying){try{lobbyScene.render();}catch(error){console.warn('Lobby warmup frame deferred',error);}}return {materials,failed};
}
async function createDedicatedLobbyScene(){
 if(lobbySceneLoading)return lobbySceneLoading;
 lobbySceneLoading=(async()=>{
  createLobbyHangarScene();let playerAsset=null;
  const chosen=operatorFile373(OPERATOR_SKINS320[operatorSkinId320()],LOBBY_OPERATOR327);for(const file of [chosen,chosen]){try{playerAsset=await loadLobbyStageContainer(file);break;}catch(e){console.warn('Lobby player operator asset fallback',file,e);}}
  if(playerAsset){try{instantiateLobbyStageActor(playerAsset,0);}catch(e){console.warn('Lobby player operator instance fallback',e);}}
  if(lobbyStageActors.length===0){
   const bodyMat=lobbyStageMaterial('fallback operator armor','#27333a','#89949a',null,20),headMat=lobbyStageMaterial('fallback operator helmet','#151d23','#59636a',null,32),root=new B.TransformNode('fallback player operator',lobbyScene);
   const torso=B.MeshBuilder.CreateBox('fallback torso',{width:.58,height:.86,depth:.30},lobbyScene);torso.parent=root;torso.position.y=1.18;torso.material=bodyMat;
   const head=B.MeshBuilder.CreateSphere('fallback helmet',{diameter:.36,segments:10},lobbyScene);head.parent=root;head.position.y=1.83;head.material=headMat;
   const legs=B.MeshBuilder.CreateBox('fallback legs',{width:.46,height:.68,depth:.26},lobbyScene);legs.parent=root;legs.position.y=.43;legs.material=bodyMat;
   root.position.set(0,0,-.25);root.scaling.setAll(1.09);const shadow=B.MeshBuilder.CreateGround('fallback player shadow',{width:1.58,height:1.02},lobbyScene);shadow.position.set(0,.012,-.25);shadow.material=lobbyStageShadowMaterial;lobbyStageActors.push({root,shadow,groups:[],meshes:[torso,head,legs],index:0,baseYaw:-.08});
  }
  await Promise.race([lobbyScene.whenReadyAsync(),new Promise(resolve=>later352(resolve,7000))]);
  const actor=lobbyStageActors[0];const visibleMeshCount=(actor?.meshes||[]).filter(mesh=>mesh&&mesh.getTotalVertices?.()>0&&mesh.isEnabled?.(false)!==false).length;/* own switch only: another menu may be open and hiding the whole operator */if(!actor||!visibleMeshCount)throw new Error('Lobby operator has no renderable meshes');lobbySceneReady=true;lobbyOperatorRendered=false;for(const mesh of actor.meshes||[]){if(mesh?.onAfterRenderObservable?.addOnce)mesh.onAfterRenderObservable.addOnce(()=>{if(!playing&&lobbySceneReady){lobbyOperatorRendered=true;}});}window.hofLobbySceneReport245=()=>({ready:lobbySceneReady,operatorActuallyRendered:lobbyOperatorRendered,sceneMeshes:lobbyScene?.meshes?.length||0,operators:lobbyStageActors.length,renderableOperatorMeshes:visibleMeshCount,lobbyBots:0,templates:lobbyStageContainers.length,weapons:lobbyStageActors.filter(actor=>!!actor.weapon).length,shaderMaterialsWarmed:0,renderScene:'independent-player-showcase',mapSceneRendered:false,botsSpawnedOnlyAfterDeploy:true,weaponPose:'post-animation-two-hand-ik',cameraLayoutCached:true});window.hofLobbyVisualDebug245=()=>({ready:lobbySceneReady,operatorActuallyRendered:lobbyOperatorRendered,actorCount:lobbyStageActors.length,meshCount:actor.meshes?.length||0,renderableMeshCount:visibleMeshCount,camera:{x:lobbyCamera?.position?.x,y:lobbyCamera?.position?.y,z:lobbyCamera?.position?.z},canvas:{width:canvas.width,height:canvas.height},bodyClass:document.body.className});
  hofStatus('PLAYER OPERATOR READY');frameLobbyOperator(0);requestLobbyEquipment();try{lobbyScene.render();}catch(e){console.warn('Initial lobby scene render deferred',e);}setTimeout(()=>{if(!playing&&lobbySceneReady)prewarmLobbySceneShaders240(8,1800).catch(e=>console.warn('Deferred lobby shader warmup',e));},900);return true;
 })().catch(error=>{lobbySceneReady=false;hofStatus('OPERATOR READY');console.warn('Independent lobby scene unavailable',error);return false;});
 return lobbySceneLoading;
}
function frameLobbyOperator(dt){
 const active=hofShowcaseActive();
 if(!active||!lobbySceneReady||!lobbyCamera){hofMenuFrame=false;return;}
 hofMenuFrame=true;
 const portrait=window.innerHeight>window.innerWidth,wide=window.innerWidth/Math.max(1,window.innerHeight),layoutKey=(portrait?'portrait ':'landscape ')+wide.toFixed(2);
 if(layoutKey!==lobbyCameraLayout240){
  lobbyCameraLayout240=layoutKey;
  // Any window crops the hangar's picture. The figure stands from the header to just above the lower edge.
  lobbyCamera.fov=2*Math.atan(Math.min(portrait?HANGAR374.y:.30,HANGAR374.x/wide));
 }
 for(const actor of lobbyStageActors){
  if(!actor.root.isEnabled())actor.root.setEnabled(true);
  if(!actor.shadow.isEnabled())actor.shadow.setEnabled(true);
 }
 lobbySwayAccumulator240+=Math.min(Math.max(dt||0,0),.1);
 if(lobbySwayAccumulator240>=1/30){
  lobbySwayAccumulator240=0;
  const t=performance.now()*.00035;
  for(const actor of lobbyStageActors)if(actor.root.isEnabled())actor.root.rotation.y=actor.baseYaw+Math.sin(t)*.009;
 }
 lobbyScene.activeCamera=lobbyCamera;
}
function hofSyncStage(){
 // Only reveal the full-screen WebGL canvas after the actual player mesh has completed a draw.
 // Scene readiness alone is insufficient: a ready scene can still produce an empty/black showcase.
 const active=hofShowcaseActive()&&hofMenuFrame&&lobbySceneReady&&lobbyOperatorRendered&&!renderFailed;
 if(!active&&document.body.classList.contains('hof-swap'))return; // the picture of the last stage is still up
 if(document.body.classList.contains('hof-live-operator')!==active)document.body.classList.toggle('hof-live-operator',active);
 if(active)hofStatus('FIRETEAM READY');else if(!lobbySceneReady)hofStatus('PREPARING OPERATOR');
}
function hofSetMenuVisibility(active){hofMenuFrame=false;if(!active){for(const actor of lobbyStageActors){actor.root.setEnabled(false);actor.shadow.setEnabled(false);}document.body.classList.remove('hof-live-operator');}else{frameLobbyOperator(0);}}


const operatorJointCache=new WeakMap();
function operatorJoint(model,name){if(!model)return;let map=operatorJointCache.get(model);if(!map){map=new Map();for(const n of model.a.transformNodes||[])if(!map.has(n.name))map.set(n.name,n);for(const k of model.a.skeletons||[])for(const bone of k.bones||[])if(!map.has(bone.name)){const n=bone.getTransformNode?.();if(n)map.set(bone.name,n);}operatorJointCache.set(model,map);}return map.get(name)||(model.swat?map.get(SWAT_JOINTS300[name]):undefined);}
const SWAT_JOINTS300=Object.freeze({shoulder_R:'UpperArmR',elbow_R:'LowerArmR',wrist_R:'WristR',shoulder_L:'UpperArmL',elbow_L:'LowerArmL',wrist_L:'WristL'});
const DISPLAY_SCALE=Object.freeze({uzi:.84,mp5:.93,p90:.92,vector:.92,deagle:.88,m9:.84,python:.86,usp:.74});
function cosmeticWeaponScale(w){return DISPLAY_SCALE[w.id]??1;}
function scaleWeaponVisual(rig,v,w){
 const k=cosmeticWeaponScale(w);if(k===1)return v;const g=v.grip||[0,0,0],offset=g.map(x=>x*(1-k));rig.scaling.setAll(k);rig.position.set(...offset);
 const point=p=>p?.map((x,i)=>x*k+offset[i]);return {...v,tip:point(v.tip),grip:point(v.grip),support:point(v.support),under:point(v.under),bounds:v.bounds?.map(point),sight:v.sight?{...v.sight,center:point(v.sight.center),clearHeight:Number.isFinite(v.sight.clearHeight)?v.sight.clearHeight*k:v.sight.clearHeight}:null};
}
// Rotate joint in its parent's coordinate system; no arm length or weapon length changes.
// fresh: the caller already refreshed the parent, the joint and its child.
function lobbyAimBone(node,child,target,fresh=false){
 if(!node||!child||!node.parent)return;if(!fresh){node.computeWorldMatrix(true);child.computeWorldMatrix(true);node.parent.computeWorldMatrix(true);}const inv=node.parent.getWorldMatrix().clone().invert();const a=B.Vector3.TransformCoordinates(node.getAbsolutePosition(),inv),b=B.Vector3.TransformCoordinates(child.getAbsolutePosition(),inv),t=B.Vector3.TransformCoordinates(target,inv);const u=b.subtract(a),v=t.subtract(a);if(u.length()<.0001||v.length()<.0001)return;u.normalize();v.normalize();const dot=clamp(B.Vector3.Dot(u,v),-1,1);if(dot>.99999)return;let axis=B.Vector3.Cross(u,v);if(axis.length()<.0001)axis=B.Vector3.Cross(u,Math.abs(u.y)<.9?vec(0,1,0):vec(1,0,0));const dq=B.Quaternion.RotationAxis(axis.normalize(),Math.acos(dot));node.rotationQuaternion=dq.multiply(node.rotationQuaternion||B.Quaternion.FromEulerVector(node.rotation));jointsBelow362(node,node.parent);
}
function lobbyReachHand(target,model=lobby,side='L'){
 const sh=operatorJoint(model,'shoulder_'+side),el=operatorJoint(model,'elbow_'+side),wr=operatorJoint(model,'wrist_'+side);if(!sh||!el||!wr)return;
 sh.computeWorldMatrix(true);el.computeWorldMatrix(true);wr.computeWorldMatrix(true);const a=sh.getAbsolutePosition().clone(),b=el.getAbsolutePosition().clone(),c=wr.getAbsolutePosition().clone(),l1=B.Vector3.Distance(a,b),l2=B.Vector3.Distance(b,c);if(l1<.01||l2<.01)return;
 const oldQ=new B.Quaternion();wr.getWorldMatrix().decompose(undefined,oldQ,undefined);const palm=vec(0,-.048,.032),off=vec(0,0,0);palm.rotateByQuaternionToRef(oldQ,off);const desired=target.subtract(off),delta=desired.subtract(a),len=delta.length();if(len<.001)return;const dir=delta.scale(1/len),d=clamp(len,Math.abs(l1-l2)+.002,l1+l2-.004),along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));let pole=b.subtract(a);pole.subtractInPlace(dir.scale(B.Vector3.Dot(pole,dir)));if(pole.length()<.001){pole=vec(0,-1,0);pole.subtractInPlace(dir.scale(B.Vector3.Dot(pole,dir)));}if(pole.length()<.001)return;const elbow=a.add(dir.scale(along)).add(pole.normalize().scale(height)),wrist=a.add(dir.scale(d));lobbyAimBone(sh,el,elbow);el.computeWorldMatrix(true);wr.computeWorldMatrix(true);lobbyAimBone(el,wr,wrist);
 // Restore the animated palm orientation after changing the elbow and shoulder.
 const parentQ=new B.Quaternion();wr.parent.computeWorldMatrix(true);wr.parent.getWorldMatrix().decompose(undefined,parentQ,undefined);wr.rotationQuaternion=parentQ.conjugate().multiply(oldQ).normalize();wr.computeWorldMatrix(true);
}
// 3.4 lobby grip: hands are aligned to the weapon (palm, finger direction), the arms reach with fixed elbow poles,
// and the fingers curl around the pistol grip and the handguard. Everything runs after the idle clip, every frame.
const LOBBY_HOLD340=Object.freeze({dir:[.76,-.50,.26],grip:[.15,-.28,.25],poleR:[-1,-1.1,-.35],poleL:[.9,-1.2,-.25],hand:.78,
 // Hand placement in the weapon frame [forward, up, side toward the operator's front], metres before weapon scale.
 R:{at:[.045,-.042,.03],f:[1,.45,0],n:[0,0,-1],curl:[['Index',.12,.08],['Middle',1.35,1.25],['Ring',1.35,1.25],['Pinky',1.3,1.2]]},
 L:{at:[0,-.004,.024],f:[.75,0,.66],n:[0,1,0],curl:[['Index',1.05,.95],['Middle',1.15,1.0],['Ring',1.15,1.0],['Pinky',1.1,1.0]]}});
function lobbyWorld340(n){n.computeWorldMatrix(true);/* forced, it takes every parent with it */return n.getAbsolutePosition().clone();}
// The joints below `from` down to n, each once; everything up to `from` must be fresh in this frame.
function jointsBelow362(n,from){if(n.parent&&n.parent!==from)jointsBelow362(n.parent,from);n._isDirty=true;n.computeWorldMatrix();}
function lobbyTwoBone340(sh,el,wr,target,pole,fresh=false){
 if(!sh||!el||!wr)return;if(!fresh)lobbyWorld340(wr);const a=sh.getAbsolutePosition().clone(),b=el.getAbsolutePosition().clone(),c=wr.getAbsolutePosition().clone(),l1=B.Vector3.Distance(a,b),l2=B.Vector3.Distance(b,c);if(l1<.01||l2<.01)return;
 const delta=target.subtract(a),len=delta.length();if(len<.001)return;const dir=delta.scale(1/len),d=clamp(len,Math.abs(l1-l2)+.002,l1+l2-.004),along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 let p=pole.subtract(dir.scale(B.Vector3.Dot(pole,dir)));if(p.length()<.001)p=b.subtract(a).subtract(dir.scale(B.Vector3.Dot(b.subtract(a),dir)));if(p.length()<.001)return;
 lobbyAimBone(sh,el,a.add(dir.scale(along)).add(p.normalize().scale(height)),true);jointsBelow362(wr,sh);lobbyAimBone(el,wr,a.add(dir.scale(d)),true);jointsBelow362(wr,el);
}
// 3.76 showcase stance after the owner's picture: upright, square to the camera, both soles planted a little wider than the hips, the
// gun-side foot turned out. The whole body is posed from the model's rest pose; the clip only leaves the thumbs. Turns are
// [pitch, yaw, roll] in degrees; feet are in the actor root's space (+x the operator's left, +z forward).
const LOBBY_BODY376=Object.freeze({drop:.022,turn:{mx_Hips:[0,-5,0],mx_Spine:[2,-2,0],mx_Spine1:[1,-1,0],mx_Spine2:[1,-2,0],mx_Neck:[4,4,0],mx_Head:[2,5,0],mx_LeftShoulder:[0,0,-10],mx_RightShoulder:[0,0,10]},
 feet:{Left:{at:[.185,.05],toe:10,pole:[.22,0,1]},Right:{at:[-.215,-.02],toe:-38,pole:[-.5,0,1]}}});
function lobbyStance340(model,RW,time=0){
 const P=LOBBY_BODY376,rest=n=>model.rest.get(n),J=n=>operatorJoint(model,n),inv=RW.clone().invert(),flat=v=>vec(v.x,0,v.z).normalize(),local=v=>B.Vector3.TransformCoordinates(v,inv),k=Math.PI/180;
 const hips=J('mx_Hips');if(!hips||!rest('mx_Hips'))return;hips.position.copyFrom(rest('mx_Hips').p);
 for(const n in P.turn){const j=J(n),[x,y,z]=P.turn[n];if(!j)continue;const breath=n==='mx_Spine2'?-.9*Math.sin(time*1.35):n==='mx_Head'?.6*Math.sin(time*1.35-.5):0,q=B.Quaternion.RotationYawPitchRoll(n==='mx_Hips'?0:y*k,(x+breath)*k,z*k);j.rotationQuaternion=(rest(n).q||B.Quaternion.Identity()).multiply(q);}
 for(const S in P.feet)for(const n of ['UpLeg','Leg','Foot','ToeBase']){const j=J('mx_'+S+n);if(j)j.rotationQuaternion=(rest('mx_'+S+n).q||B.Quaternion.Identity()).clone();}
 // The rest pose has both soles on the floor: their height and angle are read from it before the hips come down and turn.
 const soles=Object.keys(P.feet).map(S=>{const foot=J('mx_'+S+'Foot'),toe=J('mx_'+S+'ToeBase'),f=local(lobbyWorld340(foot)),t=local(lobbyWorld340(toe));foot.computeWorldMatrix(true);const W=foot.getWorldMatrix(),axis=v=>B.Vector3.TransformNormal(v,W).normalize();return {S,foot,y:f.y,toe:flat(t.subtract(f)),a:axis(vec(1,0,0)),b:axis(vec(0,1,0))};});
 const up=B.Vector3.TransformNormal(vec(0,1,0),RW).normalize(),at=hips.getAbsolutePosition().subtract(up.scale(P.drop));hips.setAbsolutePosition(at);{const yaw=B.Quaternion.RotationAxis(up,P.turn.mx_Hips[1]*k),X=B.Vector3.TransformNormal(vec(1,0,0),hips.getWorldMatrix()).normalize(),Y=B.Vector3.TransformNormal(vec(0,1,0),hips.getWorldMatrix()).normalize(),turn=v=>v.rotateByQuaternionToRef(yaw,vec(0,0,0));lobbyAlignFrame340(hips,X,Y,turn(X),turn(Y));}
 const mat=lobbyStageShadowMaterial;soles.forEach(({S,foot,y,toe,a,b},i)=>{const c=P.feet[S],r=c.toe*k,to=vec(Math.sin(r),0,Math.cos(r)),q=new B.Quaternion(),world=v=>B.Vector3.TransformNormal(v,RW).normalize();
  lobbyTwoBone340(J('mx_'+S+'UpLeg'),J('mx_'+S+'Leg'),foot,B.Vector3.TransformCoordinates(vec(c.at[0],y,c.at[1]),RW),world(vec(...c.pole)));
  B.Quaternion.FromUnitVectorsToRef(world(toe),world(to),q);foot.computeWorldMatrix(true);const W=foot.getWorldMatrix(),axis=v=>B.Vector3.TransformNormal(v,W).normalize();
  lobbyAlignFrame340(foot,axis(vec(1,0,0)),axis(vec(0,1,0)),a.rotateByQuaternionToRef(q,vec(0,0,0)),b.rotateByQuaternionToRef(q,vec(0,0,0)));
  const f=foot.getAbsolutePosition(),d=world(to);if(mat?.feet){const [u,v]=i?['z','w']:['x','y'];mat.feet[u]=f.x;mat.feet[v]=f.z;mat.toe[u]=d.x;mat.toe[v]=d.z;}});
}
// Hand frame from the skeleton: finger direction (wrist to middle knuckle) and palm normal (the side the thumb sits on).
// The finger roots are rigid children of the wrist and a finished curl never changes in the hand, so both are looked up once
// per hand: the match solves this for every visible operator, every frame. The wrist chain must be fresh.
const handRigs324=new WeakMap();
function handRig324(model,side){
 let rigs=handRigs324.get(model);if(!rigs)handRigs324.set(model,rigs={});if(rigs[side])return rigs[side];
 const pre='mx_'+(side==='L'?'Left':'Right')+'Hand',J=n=>operatorJoint(model,n),wr=J('wrist_'+side),mid=J('Middle1'+side),idx=J(pre+'Index1'),pk=J(pre+'Pinky1'),th=J(pre+'Thumb2');if(!wr||!mid||!idx||!pk)return null;
 const rig={sh:J('shoulder_'+side),el:J('elbow_'+side),wr,mid,idx,pk,flip:1,curls:new Map(),finger:name=>[J(name==='Middle'?'Middle1'+side:pre+name+'1'),J(pre+name+'2'),J(pre+name+'3')]};
 if(th&&B.Vector3.Dot(lobbyHandFrame340(rig).n,lobbyWorld340(th).subtract(wr.getAbsolutePosition()))<0)rig.flip=-1;
 return rigs[side]=rig;
}
function lobbyHandFrame340(rig){const W=rig.wr.getWorldMatrix(),at=n=>B.Vector3.TransformCoordinates(n.position,W),w=rig.wr.getAbsolutePosition().clone(),m=at(rig.mid),i=at(rig.idx),k=at(rig.pk),f=m.subtract(w).normalize();let n=B.Vector3.Cross(i.subtract(w),k.subtract(i));n=n.subtract(f.scale(B.Vector3.Dot(n,f))).normalize().scaleInPlace(rig.flip);return {w,m,f,n};}
function lobbyOrtho340(f,n){const x=f.normalizeToNew(),y=n.subtract(x.scale(B.Vector3.Dot(n,x))).normalize();return [x,y,B.Vector3.Cross(x,y)];}
// Rotate a node so the world frame (f0,n0) becomes (f1,n1); computed in the parent's space so mirrored or scaled parents stay correct.
function lobbyAlignFrame340(node,f0,n0,f1,n1,fresh=false){if(!node?.parent)return;if(!fresh)node.parent.computeWorldMatrix(true);const pi=node.parent.getWorldMatrix().clone().invert(),T=v=>B.Vector3.TransformNormal(v,pi).normalize(),basis=(f,n)=>{const [x,y,z]=lobbyOrtho340(T(f),T(n));return B.Quaternion.RotationQuaternionFromAxis(x,y,z);};const q0=basis(f0,n0),q1=basis(f1,n1);node.rotationQuaternion=q1.multiply(q0.conjugate()).multiply(node.rotationQuaternion||B.Quaternion.FromEulerVector(node.rotation)).normalize();jointsBelow362(node,node.parent);}
function lobbyCurl340(node,child,n,angle){if(!node||!child)return;node.parent?.computeWorldMatrix(true);node.computeWorldMatrix(true);child.computeWorldMatrix(true);const a=node.getAbsolutePosition().clone(),c=child.getAbsolutePosition(),f=c.subtract(a),len=f.length();if(len<1e-4)return;f.scaleInPlace(1/len);let p=n.subtract(f.scale(B.Vector3.Dot(n,f)));if(p.length()<1e-4)return;p.normalize();lobbyAimBone(node,child,a.add(f.scale(Math.cos(angle)*len)).add(p.scale(Math.sin(angle)*len)));node.computeWorldMatrix(true);}
// Solved fingers (tools/grips_v376): each joint is a hinge that starts from the model's straight finger and turns towards the palm.
function hinge376(node,axis,angle){node.computeWorldMatrix(true);const W=node.getWorldMatrix(),turn=B.Quaternion.RotationAxis(axis,angle),[a,b]=[vec(1,0,0),vec(0,1,0)].map(v=>B.Vector3.TransformNormal(v,W).normalize()),r=v=>v.rotateByQuaternionToRef(turn,vec(0,0,0));lobbyAlignFrame340(node,a,b,r(a),r(b));}
function closeHand376(model,rig,curls,n1){const done=[];for(const name in curls){if(name==='side')continue;const bones=rig.finger(name).slice(0,curls[name].length);for(const b of bones){const q=model.rest?.get(b.name.replace(/^aegis-squad-\d+-/,''))?.q;if(q)b.rotationQuaternion=q.clone();}
 if(name==='Thumb')hinge376(bones[0],n1,curls.side||0);
 const axis=B.Vector3.Cross(lobbyWorld340(bones[1]).subtract(lobbyWorld340(bones[0])),n1).normalize();bones.forEach((b,i)=>{hinge376(b,axis,curls[name][i]);done.push([b,b.rotationQuaternion.clone()]);});}return done;}
function lobbyGripHand340(model,side,knuckle,f1,n1,pole,curls){
 const wrist=operatorJoint(model,'wrist_'+side);if(!wrist)return;lobbyWorld340(wrist);const rig=handRig324(model,side);if(!rig)return;const h0=lobbyHandFrame340(rig);
 // Wrist target: the middle knuckle lands on `knuckle` once the hand is turned to (f1,n1).
 const A=lobbyOrtho340(h0.f,h0.n),C=lobbyOrtho340(f1,n1),o=h0.m.subtract(h0.w),o1=C[0].scale(B.Vector3.Dot(o,A[0])).add(C[1].scale(B.Vector3.Dot(o,A[1]))).add(C[2].scale(B.Vector3.Dot(o,A[2])));
 lobbyTwoBone340(rig.sh,rig.el,rig.wr,knuckle.subtract(o1),pole,true);
 const h1=lobbyHandFrame340(rig);lobbyAlignFrame340(rig.wr,h1.f,h1.n,f1,n1,true);if(!curls)return;
 let done=rig.curls.get(curls);
 if(!done&&!Array.isArray(curls))rig.curls.set(curls,done=closeHand376(model,rig,curls,n1));
 if(!done){done=[];for(const [name,c1,c2] of curls){const [b1,b2,b3]=rig.finger(name);lobbyCurl340(b1,b2,n1,c1);if(b3)lobbyCurl340(b2,b3,n1,c2);for(const b of [b1,b2])if(b?.rotationQuaternion)done.push([b,b.rotationQuaternion.clone()]);}rig.curls.set(curls,done);}
 else for(const [b,q] of done)b.rotationQuaternion.copyFrom(q);
}
// Shared two-hand weapon grip for the lobby showcase and the match operators. Directions are in the weapon frame
// [forward, up, gun's right side]; poles in the actor root's space. opt.left=false leaves the left arm to the clip.
// A pistol has no handguard: opt.pistol measures it along the barrel and wraps the support hand round the firing hand.
const PISTOL_HAND347=Object.freeze({right:[.034,.002,.026],at:[.046,-.022,-.040],f:[.9,-.35,.30],n:[0,0,1],curl:[['Index',1.05,.95],['Middle',1.1,1.0],['Ring',1.1,1.0],['Pinky',1.05,.95]]});
function gripWeapon340(model,holder,gp,sp,tip,RW,opt={}){
 if(opt.pistol){tip=vec(0,gp.y,(tip?.z??-.2)-.05);opt={...opt,left:opt.left??PISTOL_HAND347,leftAnchor:opt.leftAnchor||gp};}
 const HW=holder.getWorldMatrix(),P=v=>B.Vector3.TransformCoordinates(v,HW),g=P(vec(0,gp.y,gp.z)),s=P(vec(0,sp.y,sp.z)),t=tip?P(tip):null,fw=(t||s).subtract(g).normalize(),k=B.Vector3.TransformNormal(vec(1,0,0),HW).length();
 let uw=B.Vector3.TransformNormal(vec(0,1,0),HW);uw=uw.subtract(fw.scale(B.Vector3.Dot(uw,fw))).normalize();const rw=B.Vector3.Cross(fw,uw).normalize(),fl=B.Vector3.TransformNormal(fw,RW.clone().invert());
 // The gun's right side as held upright: the muzzle direction turned a quarter to the operator's right.
 if(B.Vector3.Dot(rw,B.Vector3.TransformNormal(vec(-fl.z,0,fl.x),RW))<0)rw.scaleInPlace(-1);
 const pole=a=>B.Vector3.TransformNormal(vec(...a),RW).normalize(),dir=a=>fw.scale(a[0]).add(uw.scale(a[1])).add(rw.scale(a[2])).normalize(),H=LOBBY_HOLD340,at=(o,a)=>o.add(fw.scale(a[0]*k)).add(uw.scale(a[1]*k)).add(rw.scale(a[2]*k));
 // The stylised glove is built oversized; on a held weapon it is brought to the rifle's proportions.
 for(const n of ['wrist_R','wrist_L']){const w=operatorJoint(model,n);if(w)w.scaling.setAll(opt.hand||H.hand);}
 // Right hand: palm on the side of the pistol grip, fingers wrapped round its front, index finger along the trigger guard.
 const R=opt.right||H.R;lobbyGripHand340(model,'R',at(g,opt.pistol?PISTOL_HAND347.right:R.at),dir(R.f),dir(R.n),pole(opt.poleR||H.poleR),R.curl);
 // Support hand: palm up under the handguard (or on the magazine while reloading), fingers wrapped up its outer side.
 if(opt.left!==false){const L=opt.left||H.L;lobbyGripHand340(model,'L',at(opt.leftAnchor?P(opt.leftAnchor):s,L.at),dir(L.f),dir(L.n),pole(opt.poleL||H.poleL),L.curl);}
}
// How each hand closes on each weapon, solved on the weapon's own mesh by tools/grips_v376/solve.cjs.
const GRIPS376={"ak47":{"right":{"at":[-0.0089,-0.0079,0.033],"f":[0.931,0.263,0.253],"n":[0.261,0.003,-0.965],"curl":{"Thumb":[-0.2,0.1,0.09],"Index":[0.25,0,0.05],"Middle":[0.8,0.6,0.51],"Ring":[0.9,0.7,0.59],"Pinky":[1.3,0.8],"side":0.6}},"left":{"at":[-0.0683,0.0063,-0.0216],"f":[0.41,-0.777,0.477],"n":[0,0.523,0.853],"curl":{"Thumb":[-0.3,0.1],"Index":[0.8,1,0.85],"Middle":[0.9,1,0.85],"Ring":[0.9,0.9,0.31],"Pinky":[0.7,1.1],"side":0}}},"scarl":{"right":{"at":[0.0195,-0.0196,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.1,0,0],"Index":[0.1,0,0],"Middle":[0.8,0.8,0.48],"Ring":[1.2,0.4,0.34],"Pinky":[1.3,0.8],"side":0.3}},"left":{"at":[-0.0244,-0.005,-0.0241],"f":[0.41,-0.777,0.477],"n":[0,0.523,0.853],"curl":{"Thumb":[-0.2,0.2],"Index":[0.6,0.9,0.76],"Middle":[1.1,0.8,0.68],"Ring":[1,0.9,0.31],"Pinky":[0.8,0.9],"side":0}}},"aug":{"right":{"at":[0.0079,-0.0079,0.0358],"f":[0.931,0.263,0.253],"n":[0.261,0.003,-0.965],"curl":{"Thumb":[-0.1,0,0],"Index":[0.3,0,0],"Middle":[0.3,0.8,0.48],"Ring":[0.7,0.7,0.59],"Pinky":[1.2,0.8],"side":0.6}},"left":{"at":[-0.0976,0.0227,-0.0266],"f":[0.41,-0.777,0.477],"n":[0,0.523,0.853],"curl":{"Thumb":[-0.3,0.5],"Index":[0.3,1,0.85],"Middle":[0.8,0.9,0.54],"Ring":[0.3,1,0.6],"Pinky":[0.7,1],"side":0}}},"mp5":{"right":{"at":[-0.0041,-0.0148,0.0385],"f":[0.931,0.263,0.253],"n":[0.261,0.003,-0.965],"curl":{"Thumb":[-0.2,0.1,0.09],"Index":[0.25,0,0.05],"Middle":[0.7,0.8,0.68],"Ring":[1.1,0.6,0.51],"Pinky":[1.1,0.8],"side":0.3}},"left":{"at":[-0.1049,-0.0204,-0.0321],"f":[0.545,-0.801,0.248],"n":[0,0.296,0.955],"curl":{"Thumb":[-0.3,0],"Index":[0.8,1,0.85],"Middle":[-0.3,0.7,0.42],"Ring":[0.6,0.8,0.68],"Pinky":[0.7,0.8],"side":0.3}}},"mp40":{"right":{"at":[-0.0273,-0.0079,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[0,0,0],"Index":[-0.1,0.2,0],"Middle":[0.9,0.8,0.68],"Ring":[1.2,0.8,0.48],"Pinky":[1.2,0.8],"side":0.3}},"left":{"at":[-0.0098,-0.0474,-0.027],"f":[0.41,-0.871,0.269],"n":[0,0.296,0.955],"curl":{"Thumb":[-0.3,0],"Index":[1.1,1,0.85],"Middle":[0,1,0.85],"Ring":[1.2,0.9,0.76],"Pinky":[1.3,1],"side":0.6}}},"a5_astral":{"right":{"at":[0.0081,-0.0137,0.034],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[0.1,0.3,0.26],"Index":[0.15,0,0.05],"Middle":[0.6,0.8,0.68],"Ring":[1.1,0.6,0.51],"Pinky":[1.3,0.8],"side":0.3}},"left":{"at":[-0.0683,-0.0119,-0.0116],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.8],"Index":[0.8,0.8,0.68],"Middle":[1,0.9,0.31],"Ring":[0.6,1,0.85],"Pinky":[0.6,1.2],"side":0}}},"p90":{"right":{"at":[0.0209,-0.0213,0.0433],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[0.1,1,0.85],"Index":[0.1,0.05,0],"Middle":[0.6,0.7,0.59],"Ring":[1.1,0.6,0.51],"Pinky":[1,0.5],"side":0.6}},"left":{"at":[0.0212,-0.0023,-0.0126],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[0,1],"Index":[1.2,0.7,0.42],"Middle":[1.1,0.8,0.68],"Ring":[0.9,0.8,0.68],"Pinky":[1.2,0.8],"side":0.6}}},"uzi":{"right":{"at":[0.0167,-0.0372,0.0404],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.1,1,0.85],"Index":[-0.05,0.1,0.05],"Middle":[1,0.8,0.68],"Ring":[1.1,0.6,0.51],"Pinky":[1.3,0.6],"side":0.6}},"left":{"at":[-0.0988,-0.0458,-0.0355],"f":[0.545,-0.801,0.248],"n":[0,0.296,0.955],"curl":{"Thumb":[-0.3,0],"Index":[1.3,0.8,0.68],"Middle":[1.1,0.9,0.76],"Ring":[0.1,0.7,0.59],"Pinky":[0.6,0.8],"side":0.6}}},"vector":{"right":{"at":[0.0031,0.0042,0.0306],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.2,0,0],"Index":[0.05,0,0.05],"Middle":[0.3,1,0.85],"Ring":[0.7,0.8,0.68],"Pinky":[0.9,1],"side":0.6}},"left":{"at":[-0.1061,-0.0843,-0.0324],"f":[0.545,-0.801,0.248],"n":[0,0.296,0.955],"curl":{"Thumb":[-0.3,0],"Index":[1,0.9,0.76],"Middle":[0.8,1,0.85],"Ring":[-0.1,0.8,0.68],"Pinky":[1.1,0.9],"side":0.3}}},"awp":{"right":{"at":[0.0195,-0.002,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.2,0.2,0.12],"Index":[-0.05,0,0.2],"Middle":[0.4,0.5,0.42],"Ring":[0.9,0.5,0.42],"Pinky":[1.2,0.5],"side":0.3}},"left":{"at":[-0.0244,0.0006,-0.0279],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.7],"Index":[0,0.8,0.68],"Middle":[0.4,0.7,0.59],"Ring":[0.9,0.1,0.09],"Pinky":[0.6,0.3],"side":-1.2}}},"hellrider":{"right":{"at":[0.004,-0.0197,0.0499],"f":[0.931,0.263,0.253],"n":[0.261,0.003,-0.965],"curl":{"Thumb":[-0.2,0.1,0.09],"Index":[0.15,0.05,0],"Middle":[1.3,0.7,0.59],"Ring":[1.3,0.7,0.59],"Pinky":[1.3,0.7],"side":0.3}},"left":{"at":[-0.039,-0.0179,-0.0291],"f":[0.41,-0.777,0.477],"n":[0,0.523,0.853],"curl":{"Thumb":[-0.3,0.1],"Index":[0.8,0.8,0.68],"Middle":[1.1,0.3,0.26],"Ring":[1.1,0.1,0.09],"Pinky":[0.8,0.3],"side":0}}},"stg_solstice":{"right":{"at":[-0.0039,-0.0196,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.1,1,0.85],"Index":[0.25,0,0.05],"Middle":[0.8,0.9,0.76],"Ring":[1.2,0.9,0.76],"Pinky":[1.2,0.9],"side":0.3}},"left":{"at":[-0.0244,-0.0029,-0.0218],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,1],"Index":[0.1,1.1,0.93],"Middle":[0.7,0.9,0.76],"Ring":[0.9,0.6,0.51],"Pinky":[0.8,0.1],"side":-1.2}}},"m24":{"right":{"at":[-0.0039,-0.0196,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[0,0,0],"Index":[-0.1,0,0],"Middle":[0.7,0.8,0.68],"Ring":[0.8,0.8,0.68],"Pinky":[1,0.8],"side":0.6}},"left":{"at":[-0.039,-0.0119,-0.0116],"f":[0.196,-0.683,0.703],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0],"Index":[1.1,0.8,0.68],"Middle":[1.3,0.6,0.51],"Ring":[1.2,0.3,0.26],"Pinky":[0.9,0],"side":0}}},"m870":{"right":{"at":[-0.0276,-0.0137,0.0398],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.3,0,0],"Index":[0.2,0.05,0],"Middle":[0.4,0.6,0.51],"Ring":[1.3,0.6,0.51],"Pinky":[1.3,0.6],"side":0.6}},"left":{"at":[-0.039,0.0103,-0.0279],"f":[0.545,-0.584,0.601],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.2],"Index":[-0.3,0.9,0.54],"Middle":[0.1,0.9,0.76],"Ring":[0.3,0.9,0.54],"Pinky":[0.6,0.9],"side":-1.2}}},"a5_carbine":{"right":{"at":[0.002,-0.0254,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.1,0,0],"Index":[0.15,0,0],"Middle":[0.4,0.6,0.51],"Ring":[1,0.6,0.51],"Pinky":[1.2,0.6],"side":0.3}},"left":{"at":[-0.0683,-0.0008,-0.0197],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.6],"Index":[0.5,0.6,0.51],"Middle":[0.8,0.7,0.42],"Ring":[1.1,0.4,0.24],"Pinky":[0.7,0.6],"side":0}}},"honey_badger":{"right":{"at":[0.0023,0.0039,0.034],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.2,0.1,0.09],"Index":[0.1,0,0],"Middle":[0.4,0.4,0.34],"Ring":[0.8,0.6,0.51],"Pinky":[1,0.6],"side":0.3}},"left":{"at":[-0.0244,0.0082,-0.0299],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.6],"Index":[0,0.6,0.51],"Middle":[0.3,0.8,0.68],"Ring":[0.5,0.6,0.51],"Pinky":[0.6,0.1],"side":-1.2}}},"m16":{"right":{"at":[0.0145,-0.0138,0.033],"f":[0.931,0.263,0.253],"n":[0.261,0.003,-0.965],"curl":{"Thumb":[-0.2,0.1,0.09],"Index":[0.3,0,0],"Middle":[0.7,0.8,0.68],"Ring":[1,0.8,0.68],"Pinky":[1,0.8],"side":0.6}},"left":{"at":[-0.039,-0.014,-0.0136],"f":[0.545,-0.584,0.601],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.1],"Index":[0.5,0.8,0.68],"Middle":[1.1,0.5,0.42],"Ring":[0.9,0.7,0.59],"Pinky":[1.1,0.7],"side":0}}},"m16gl":{"right":{"at":[0.0023,-0.0196,0.034],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.1,0,0],"Index":[0.1,0.05,0],"Middle":[0.5,0.7,0.59],"Ring":[0.9,0.7,0.59],"Pinky":[1,0.7],"side":0.6}},"left":{"at":[-0.0976,-0.0035,-0.0216],"f":[0.41,-0.777,0.477],"n":[0,0.523,0.853],"curl":{"Thumb":[-0.3,0.9],"Index":[0.8,0.9,0.76],"Middle":[1.1,0.9,0.76],"Ring":[1.1,0.7,0.59],"Pinky":[0.8,0.9],"side":0.6}}},"m249":{"right":{"at":[0.0374,-0.0137,0.034],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[0,1,0.85],"Index":[0.15,0,0.05],"Middle":[0.6,0.8,0.68],"Ring":[0.7,0.8,0.68],"Pinky":[1,0.8],"side":0.3}},"left":{"at":[-0.039,-0.0093,-0.0053],"f":[0.196,-0.488,0.851],"n":[0,0.867,0.498],"curl":{"Thumb":[0.6,1],"Index":[0.7,0.8,0.68],"Middle":[1.1,0.3,0.26],"Ring":[1.1,0.2,0.12],"Pinky":[1,0.5],"side":-0.8}}},"minigun":{"right":{"at":[-0.0147,-0.0137,0.0281],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.3,0.1,0.09],"Index":[0.1,0.25,1],"Middle":[0.2,1.1,0.93],"Ring":[0.2,0.5,0.42],"Pinky":[1.1,1.1],"side":0.6}},"left":{"at":[0.0195,-0.082,-0.0694],"f":[0.41,-0.454,0.791],"n":[0,0.867,0.498],"curl":{"Thumb":[-0.2,0.7],"Index":[0.6,0,0],"Middle":[0.6,0.2,0.07],"Ring":[0.7,0.1,0.03],"Pinky":[0.9,0.2],"side":-0.8}}},"spas12":{"right":{"at":[-0.0038,-0.0255,0.0358],"f":[0.931,0.263,0.253],"n":[0.261,0.003,-0.965],"curl":{"Thumb":[-0.1,0,0],"Index":[0.3,0.15,0.25],"Middle":[0.6,0.9,0.76],"Ring":[0.8,1,0.85],"Pinky":[1.1,0.9],"side":0.6}},"left":{"at":[-0.0537,-0.0042,-0.0136],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.1],"Index":[0.7,0.8,0.68],"Middle":[1.2,0.6,0.21],"Ring":[1.1,0.7,0.24],"Pinky":[0.9,0.6],"side":0}}},"m1014":{"right":{"at":[0.0201,-0.002,0.0311],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.2,0,0],"Index":[0.1,0,0],"Middle":[0.6,0.7,0.59],"Ring":[0.9,0.8,0.68],"Pinky":[1,0.8],"side":0.6}},"left":{"at":[-0.0976,-0.0021,-0.0116],"f":[0.196,-0.683,0.703],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.1,0.1],"Index":[1,0.9,0.76],"Middle":[1.3,0.6,0.51],"Ring":[1.2,0.5,0.3],"Pinky":[1,0.1],"side":0}}},"double_barrel":{"right":{"at":[0.0078,-0.0254,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.3,0,0],"Index":[0,0,0.1],"Middle":[1,1.1,0.93],"Ring":[1,1,0.85],"Pinky":[1,1],"side":0.3}},"left":{"at":[-0.0683,-0.0187,0.0005],"f":[0.41,-0.454,0.791],"n":[0,0.867,0.498],"curl":{"Thumb":[-0.3,0.2],"Index":[0.9,0.6,0.51],"Middle":[1.2,0.4,0.34],"Ring":[1,0.6,0.51],"Pinky":[0.8,0.5],"side":0}}},"over_under":{"right":{"at":[-0.0039,-0.0313,0.0369],"f":[0.959,0.264,0.101],"n":[0.105,0.001,-0.994],"curl":{"Thumb":[-0.3,0,0],"Index":[0.1,0.05,0],"Middle":[0.9,0.8,0.68],"Ring":[1.2,0.7,0.59],"Pinky":[1.2,0.7],"side":0.3}},"left":{"at":[-0.039,0.0099,-0.0316],"f":[0.545,-0.715,0.438],"n":[0,0.523,0.853],"curl":{"Thumb":[-0.3,0],"Index":[-0.1,0.7,0.59],"Middle":[0.5,0.7,0.59],"Ring":[0.8,0.4,0.24],"Pinky":[0.7,0.5],"side":-0.4}}},"stg44":{"right":{"at":[-0.0259,-0.0198,0.0413],"f":[0.868,0.262,0.423],"n":[0.437,0.005,-0.9],"curl":{"Thumb":[0,0,0],"Index":[0.55,0,0.15],"Middle":[0.6,0.8,0.68],"Ring":[1.2,0.8,0.68],"Pinky":[1.3,0.8],"side":0.6}},"left":{"at":[-0.0537,-0.0063,-0.0156],"f":[0.41,-0.635,0.654],"n":[0,0.717,0.697],"curl":{"Thumb":[-0.3,0.1],"Index":[0.6,1.1,0.93],"Middle":[1.2,0.6,0.51],"Ring":[1.2,0.2,0.17],"Pinky":[1.1,0.1],"side":-0.4}}}};
// 3.76 the showcase hold of the owner's picture: the firing arm's elbow out and its forearm level, the support arm down from the shoulder
// and across behind the gun, its fingers coming out under the handguard close to the magazine.
const LOBBY_ARMS376=Object.freeze({poleR:[-1,-.5,-.6],poleL:[.8,-.6,-1],hand:.95});
function lobbyHoldWeapon340(model,e,gp,sp,RW){gripWeapon340(model,e.holder,gp,sp,e.v.tip?vec(...e.v.tip):null,RW,e.w.cat==='pistol'?{...BOT_PISTOL347.low,pistol:true}:{...LOBBY_ARMS376,...GRIPS376[e.w.id]});}
let lobbyStageWeaponTask=Promise.resolve(),lobbyStageWeaponSignature='',lobbyStageWeaponRevision=0;
function disposeLobbyStageWeapon(e){if(!e)return;try{e.v?.dispose?.();}catch{}try{e.base?.dispose?.();}catch{}try{e.fitRoot?.dispose?.();}catch{}try{e.holder?.dispose?.();}catch{}}
function releaseLobbyStageWeapons240(){++lobbyStageWeaponRevision;lobbyStageWeaponSignature='';for(const actor of lobbyStageActors){disposeLobbyStageWeapon(actor.weapon);actor.weapon=null;if(actor.model)actor.model.holdDirection=null;}}
function requestLobbyStageWeapons(){
 if(!lobbySceneReady||!lobbyStageActors.length||!weapon||!hofShowcaseActive()||deploying)return;
 const signature=weaponLook371(weapon)+JSON.stringify(config);if(signature===lobbyStageWeaponSignature)return;lobbyStageWeaponSignature=signature;const revision=++lobbyStageWeaponRevision,w=weapon,conf={...config},skin=camos(catalog,w).find(x=>x.id===conf.camo),sockets=CALIBRATION[w.id]||catalog.WEAPON_SOCKETS[w.id]||{},fit=catalog.WEAPON_GLB_FIT[w.id];
 lobbyStageWeaponTask=lobbyStageWeaponTask.catch(()=>{}).then(async()=>{
  const staged=[];for(const actor of lobbyStageActors){if(!(actor.model?.harbor||actor.model?.swat)){staged.push(null);continue;}let holder=null,fitRoot=null,base=null,v=null;try{
   holder=new B.TransformNode('squad '+actor.index+' selected loadout',lobbyScene);holder.parent=actor.root;holder.setEnabled(false);fitRoot=new B.TransformNode('squad '+actor.index+' weapon fit',lobbyScene);fitRoot.parent=holder;
   base=await asset('assets/models/weapons/'+weaponFile370(w),fitRoot,lobbyScene);if(fit){base.root.position.set(...fit.pos);base.root.scaling.setAll(fit.scale);base.root.rotation.y=fit.rotY||0;}
   const assetLobby=(file,parent)=>asset(file,parent,lobbyScene);v=await buildWeaponVisuals(B,lobbyScene,fitRoot,base,w,sockets,conf,skin,assetLobby,{safe:hofPolishSafe,renderGroup:0});
   staged.push({signature,holder,fitRoot,base,v,w,sockets,poseReady:false,warned:false});
  }catch(error){console.warn('Squad weapon preview fallback',w.id,actor.index,error);v?.dispose?.();base?.dispose?.();fitRoot?.dispose?.();holder?.dispose?.();staged.push(null);}}
  if(revision!==lobbyStageWeaponRevision){for(const e of staged)disposeLobbyStageWeapon(e);return;}
  for(let i=0;i<lobbyStageActors.length;i++){const actor=lobbyStageActors[i];disposeLobbyStageWeapon(actor.weapon);actor.weapon=staged[i]||null;actor.model.holdDirection=null;castShadow376(actor);}
 });
}
function updateLobbyStageWeapons(dt){
 if(!lobbySceneReady||!hofShowcaseActive())return;
 /* 3.3: pose every frame. Babylon re-applies the idle clip each frame, so a throttled IK let the raw clip (arms off the gun) show on the skipped frames and the hands flickered. */const poseDt=Math.min(Math.max(dt||0,0),.1);const poseTime=performance.now()/1000;
 for(const actor of lobbyStageActors){const e=actor.weapon,model=actor.model;if(model?.swat&&actor.root.isEnabled()){try{actor.root.computeWorldMatrix(true);lobbyStance340(model,actor.root.getWorldMatrix(),poseTime);}catch(error){if(!actor.stanceWarned){actor.stanceWarned=true;console.warn('Squad stance fallback',error);}}}if(!e||!(model?.harbor||model?.swat)||!actor.root.isEnabled())continue;
  if(model.swat){try{const shR=operatorJoint(model,'shoulder_R');if(!shR)continue;actor.root.computeWorldMatrix(true);const RW=actor.root.getWorldMatrix(),inv=RW.clone().invert();shR.computeWorldMatrix(true);const sh=B.Vector3.TransformCoordinates(shR.getAbsolutePosition(),inv),gp=vec(...(e.v.grip||e.sockets.grip||[0,-.06,.02])),sp=vec(...(e.v.support||e.sockets.forend||[0,-.04,-.28])),side=axis=>{const z=axis.normalizeToNew().scale(-1),x=B.Vector3.Cross(vec(0,1,0),z).normalize(),y=B.Vector3.Cross(z,x).normalize();return B.Quaternion.RotationQuaternionFromAxis(x,y,z);},scale=.94*cosmeticWeaponScale(e.w),off=vec(0,0,0);
   // 3.4 two-hand hold: the rifle is placed from the right shoulder (low ready across the body), then both hands are posed onto it.
   let q=side(vec(...LOBBY_HOLD340.dir)).multiply(side(sp.subtract(gp)).conjugate());const P=e.w.cat==='pistol'?BOT_PISTOL347.low:null;if(P)q=side(vec(.6,-.48,.62));/* turned a little, so the pistol shows its side */gp.scale(scale).rotateByQuaternionToRef(q,off);e.holder.scaling.setAll(scale);e.holder.rotationQuaternion=q;const G=(P||LOBBY_HOLD340).grip;e.holder.position.copyFrom(vec(sh.x+G[0],sh.y+G[1],sh.z+G[2]+(actor.operator||P?0:.075/* in front of the black vest's pouches */)).subtract(off));e.holder.computeWorldMatrix(true);
   lobbyHoldWeapon340(model,e,gp,sp,RW);e.poseReady=true;if(!e.holder.isEnabled())e.holder.setEnabled(true);e.v.advance(poseTime,poseDt,$('quality').value,0,$('camoMotion').value);}catch(error){if(!e.warned){e.warned=true;console.warn('Squad weapon pose fallback',error);}}continue;}
  try{const right=operatorJoint(model,'weapon_socket'),left=operatorJoint(model,'wrist_L');if(!right||!left)continue;actor.root.computeWorldMatrix(true);right.computeWorldMatrix(true);left.computeWorldMatrix(true);const inv=actor.root.getWorldMatrix().clone().invert(),rp=B.Vector3.TransformCoordinates(right.getAbsolutePosition(),inv),lp=B.Vector3.TransformCoordinates(B.Vector3.TransformCoordinates(vec(0,-.048,.032),left.getWorldMatrix()),inv),gp=vec(...(e.v.grip||e.sockets.grip||[0,-.06,.02])),sp=vec(...(e.v.support||e.sockets.forend||[0,-.04,-.28])),source=sp.subtract(gp),authored=lp.subtract(rp);if(source.length()<.05||authored.length()<.05)continue;const dest=authored.clone();dest.y*=.78;dest.z+=.018;const side=axis=>{const z=axis.normalizeToNew().scale(-1),x=B.Vector3.Cross(vec(0,1,0),z).normalize(),y=B.Vector3.Cross(z,x).normalize();return B.Quaternion.RotationQuaternionFromAxis(x,y,z);};const scale=.82*cosmeticWeaponScale(e.w);let q=side(dest).multiply(side(source).conjugate());if(e.w.cat==='pistol')q=B.Quaternion.RotationYawPitchRoll(-2.2,.12,0);else q=q.multiply(B.Quaternion.RotationYawPitchRoll(.035,-.20,.025));const offset=vec(0,0,0);gp.scale(scale).rotateByQuaternionToRef(q,offset);e.holder.scaling.setAll(scale);e.holder.rotationQuaternion=q;e.holder.position.copyFrom(rp.subtract(offset));e.holder.computeWorldMatrix(true);const supportTarget=B.Vector3.TransformCoordinates(sp,e.holder.getWorldMatrix());lobbyReachHand(supportTarget,model);e.poseReady=true;if(!e.holder.isEnabled())e.holder.setEnabled(true);e.v.advance(poseTime,poseDt,$('quality').value,0,$('camoMotion').value);
  }catch(error){if(!e.warned){e.warned=true;console.warn('Squad weapon pose fallback',error);}}
 }
}
function requestLobbyEquipment(){if(lobbySceneReady){if(weapon&&hofShowcaseActive()&&!deploying)requestLobbyStageWeapons();return;}if(!lobby?.harbor||!weapon||!hofShowcaseActive()||deploying)return;const signature=weaponLook371(weapon)+JSON.stringify(config);if(signature===lobbyEquipSignature)return;lobbyEquipSignature=signature;const revision=++lobbyEquipRevision,w=weapon,conf={...config},skin=camos(catalog,w).find(x=>x.id===conf.camo),sockets=CALIBRATION[w.id]||catalog.WEAPON_SOCKETS[w.id]||{};lobbyEquipTask=lobbyEquipTask.catch(()=>{}).then(async()=>{if(revision!==lobbyEquipRevision)return;let holder,fitRoot,base,v;try{holder=new B.TransformNode('lobby loadout',scene);holder.parent=lobby.root;holder.setEnabled(false);fitRoot=new B.TransformNode('lobby weapon fit',scene);fitRoot.parent=holder;const fit=catalog.WEAPON_GLB_FIT[w.id];base=await asset('assets/models/weapons/'+weaponFile370(w),fitRoot);if(fit){base.root.position.set(...fit.pos);base.root.scaling.setAll(fit.scale);base.root.rotation.y=fit.rotY||0;}v=await buildWeaponVisuals(B,scene,fitRoot,base,w,sockets,conf,skin,asset,{safe:new URLSearchParams(location.search).get('safe')==='1',renderGroup:0});if(revision!==lobbyEquipRevision){v.dispose();base.dispose();fitRoot.dispose();holder.dispose();return;}lobbyEquipment?.dispose();lobbyEquipment={holder,fitRoot,v,w,sockets,signature,poseReady:false,dispose(){v.dispose();base.dispose();fitRoot.dispose();holder.dispose();}};holder.setEnabled(false);}catch(e){v?.dispose();base?.dispose();fitRoot?.dispose();holder?.dispose();if(revision===lobbyEquipRevision){lobbyEquipSignature='';hofStatus('OPERATOR READY');}console.warn('Lobby equipment',e);}});}
function turnFromY(v){const y=vec(0,1,0),u=v.normalize(),dot=clamp(B.Vector3.Dot(y,u),-1,1);if(dot>.9999)return B.Quaternion.Identity();if(dot<-.9999)return B.Quaternion.RotationAxis(vec(1,0,0),Math.PI);return B.Quaternion.RotationAxis(B.Vector3.Cross(y,u).normalize(),Math.acos(dot));}
// The weapon and arms catch their highlight from wherever the baked light around the player comes from: warm from the side
// under a lamp, cool from above in the open.
const keyEase341=new Float32Array(9);
function aimKey341(dt){const l=playing&&modules['gi326.js'].lean(motion.x,1.5,motion.z);if(!l){scene._aegisKey=null;return;}const k=scene._aegisKey?1-Math.exp(-7*dt):1,e=keyEase341,at=scene._aegisKey||={dir:[0,1,0],color:[0,0,0]};
 for(let i=0;i<9;i++)e[i]+=(l[i]-e[i])*k;let n=1e-6;for(let a=0;a<3;a++){at.dir[a]=.2126*e[a*3]+.7152*e[a*3+1]+.0722*e[a*3+2];n+=at.dir[a]**2;at.color[a]=Math.hypot(e[a],e[a+3],e[a+6]);}n=Math.sqrt(n);const l1=.2126*at.color[0]+.7152*at.color[1]+.0722*at.color[2];for(let a=0;a<3;a++){at.dir[a]/=n;at.color[a]=l1+(at.color[a]-l1)*.6;}}
// The first-person arms wear the operator's skin: the sleeve takes any uniform's colour, camo and cloth normal, and the
// glove a tint of its own (`glove` in OPERATOR_SKINS320, charcoal when a skin does not name one).
const GLOVE_TINT323='#7d7f84',viewArmMats341=new Map();
function viewArmTexture323(file,like){const t=new B.Texture(file,scene,!!like?.noMipmap,false);t.anisotropicFilteringLevel=touchMode?2:8;return t;}
function skinViewArms341(skin=operatorSkinId320()){
 const def=OPERATOR_SKINS320[skin]||OPERATOR_SKINS320.black;
 for(const a of armAssets)for(const m of a.a.meshes){const cur=m.material;if(!cur)continue;const base=cur.metadata?.viewArmBase||cur,sleeve=base.name==='mat_uniform';if(!sleeve&&base.name!=='mat_glove')continue;
  const key=(sleeve?'uniform:':'glove:')+skin;let mat=viewArmMats341.get(key);
  if(!mat){mat=base.clone('view arm '+key);mat.metadata={viewArmBase:base};const pbr='albedoColor'in mat,c=B.Color3.FromHexString(sleeve?def.color:def.glove||GLOVE_TINT323).toLinearSpace();if(pbr)mat.albedoColor=c;else mat.diffuseColor=c;
   if(sleeve){let tex=null;if(def.tex){tex=new B.Texture(def.tex,scene);tex.uScale=.53;tex.vScale=.66;}if(pbr)mat.albedoTexture=tex;else mat.diffuseTexture=tex;operatorNormal390(mat,def.nrm||'assets/operators/v390/uniform_normal_'+UNIFORM_TEX328+'.jpg',scene);if(mat.bumpTexture){mat.bumpTexture.uScale=.53;mat.bumpTexture.vScale=.66;}
    // Folds of the cloth, once round the arm (tools/fp_sleeve_v341).
    if(pbr&&mat.detailMap&&appliedRender.q!=='low'){const d=viewArmTexture323('assets/models/hands/sleeve_folds_v341.webp');d.gammaSpace=false;mat.detailMap.texture=d;mat.detailMap.diffuseBlendLevel=1;mat.detailMap.bumpLevel=1;mat.detailMap.roughnessBlendLevel=.5;mat.detailMap.isEnabled=true;}}
   else{const file=k=>viewArmTexture323('assets/models/hands/glove_'+k+'_v323.jpg'),shared=viewArmMats341.get('glove maps')||{albedo:file('albedo'),normal:file('normal'),orm:file('orm')};viewArmMats341.set('glove maps',shared);
    if(pbr){mat.albedoTexture=shared.albedo;mat.metallicTexture=shared.orm;mat.useAmbientOcclusionFromMetallicTextureRed=true;mat.useRoughnessFromMetallicTextureGreen=true;mat.useRoughnessFromMetallicTextureAlpha=false;mat.useMetallnessFromMetallicTextureBlue=true;mat.metallic=0;mat.roughness=1;mat.bumpTexture=shared.normal;mat.invertNormalMapX=!scene.useRightHandedSystem;mat.invertNormalMapY=!!scene.useRightHandedSystem;}
    else mat.diffuseTexture=shared.albedo;}
   viewArmMats341.set(key,mat);}
  m.material=mat;}
}
// The sleeve's open end is drawn out past the elbow (its cloth repeats every .3), so no view shows where it stops.
const armDir407=()=>readRenderProfile().q==='low'?'assets/models/low/':'assets/models/hands/';
function longSleeve340(m,by=.35){const p=m.getVerticesData('position'),uv=m.getVerticesData('uv');let top=-9;for(let i=1;i<p.length;i+=3)top=Math.max(top,p[i]);
 for(let i=0;i<p.length/3;i++)if(top-p[i*3+1]<.001){p[i*3+1]+=by;uv[i*2+1]+=by/.3;}m.setVerticesData('position',p);m.setVerticesData('uv',uv);}
async function setupArms(){const loaded=new Set(armAssets.map(a=>a.side).filter(Boolean));for(const r of await Promise.allSettled(['right','left'].filter(side=>!loaded.has(side)).map(async side=>{const a=await assetWithTimeout(armDir407()+'fps_arm_'+side+'_v323.glb',viewRig,9000);a.side=side;a.joints=new Map();for(const n of a.a.transformNodes)if(n.rotationQuaternion)a.joints.set(n.name,{node:n,q:n.rotationQuaternion.clone(),t:n.position.clone()});for(const m of a.a.meshes){m.renderingGroupId=1;m.isPickable=false;m.checkCollisions=false;if(/sleeve/.test(m.name))longSleeve340(m);}return a;}))){if(r.status==='rejected')throw r.reason;armAssets.push(r.value);}/* the right arm is always the first */skinViewArms341();}
function makeFallbackWeapon(fitRoot,w,sockets,fit){
 const root=new B.TransformNode('fallback weapon '+w.id,scene);root.parent=fitRoot;
 const body=new B.StandardMaterial('fallback weapon finish '+w.id,scene);body.diffuseColor=new B.Color3(.105,.135,.155);body.specularColor=new B.Color3(.28,.34,.38);body.specularPower=52;body.emissiveColor=new B.Color3(.012,.018,.022);
 const dark=new B.StandardMaterial('fallback weapon polymer '+w.id,scene);dark.diffuseColor=new B.Color3(.035,.045,.052);dark.specularColor=new B.Color3(.10,.12,.13);dark.specularPower=24;
 const box=(name,size,pos,mat=body)=>{const m=B.MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2]},scene);m.parent=root;m.position.set(...pos);m.material=mat;m.isPickable=false;return m;};
 box('fallback receiver',[.115,.115,.43],[0,0,-.16]);
 box('fallback handguard',[.095,.085,.34],[0,.012,-.48]);
 const barrel=B.MeshBuilder.CreateCylinder('fallback barrel',{diameter:.028,height:.43,tessellation:10},scene);barrel.parent=root;barrel.rotation.x=Math.PI/2;barrel.position.set(0,.018,-.79);barrel.material=body;barrel.isPickable=false;
 box('fallback stock',[.09,.105,.25],[0,.005,.17],dark);
 box('fallback magazine',[.075,.205,.115],[0,-.145,-.17],dark);
 box('fallback pistol grip',[.055,.16,.075],[0,-.125,.015],dark);
 if(fit){root.position.set(...fit.pos);root.scaling.setAll(fit.scale);root.rotation.y=fit.rotY||0;}
 return {root,dispose(){root.dispose(false,true);},fallback:true};
}
function basicWeaponVisuals(root,w,sockets,fit){
 const muzzle=sockets.muzzle||[0,.015,-.78],grip=sockets.grip||[0,-.06,.02],support=sockets.forend||[0,-.04,-.28];
 return {root,tip:muzzle,tipLocal:muzzle,grip,support,under:sockets.under||support,bounds:sockets.bounds||[[-.08,-.24,-.9],[.08,.13,.34]],fitScale:fit?.scale||1,fitPos:fit?.pos||[0,0,0],sight:null,advance(){},onKill(){},dispose(){}};
}
// The finished model becomes the gun in the weapon globals: size, light, moving parts, reload clip.
function rigGun394(fitRoot,w,arms){visuals=scaleWeaponVisual(fitRoot,visuals,w);visuals.light?.(armAssets.flatMap(a=>a.a.meshes));if(arms){for(const arm of armAssets)arm.root.setEnabled(true);positionArms();play339.prop?.dispose(false,true);}setupParts339(fitRoot);const mine=play339=newPlay342();reloadFile339(w.id).then(f=>{if(fitRoot.isDisposed())return;mine.file=f;if(f?.prop){mine.prop=makeProp339(f.prop);if(mine!==play339)mine.prop.parent=null;}});}
async function setupGun(preview=false){
 const n=++loadSerial,w=weapon,conf={...config},skin=camos(catalog,w).find(x=>x.id===conf.camo),sockets=CALIBRATION[w.id]||catalog.WEAPON_SOCKETS[w.id]||{};
 viewRig.setEnabled(false);visuals?.dispose?.();visuals=null;gunAssets?.dispose?.();gunAssets=null;gunFitRoot?.dispose();gunFitRoot=null;
 const fit=catalog.WEAPON_GLB_FIT[w.id],fitRoot=new B.TransformNode('weapon fit',scene);fitRoot.parent=viewRig;gunFitRoot=fitRoot;
 let base=null,built=null;
 try{base=await assetWithTimeout('assets/models/weapons/'+weaponFile370(w),fitRoot,12000);}
 catch(error){
  if(n!==loadSerial){fitRoot.dispose();if(gunFitRoot===fitRoot)gunFitRoot=null;return;}
  console.warn('Weapon model unavailable; using procedural fallback',w.id,error);
  base=makeFallbackWeapon(fitRoot,w,sockets,fit);
 }
 if(n!==loadSerial){base?.dispose?.();fitRoot.dispose();if(gunFitRoot===fitRoot)gunFitRoot=null;return;}
 gunAssets=base;gun=base.root;
 if(fit&&!base.fallback){gun.position=vec(...fit.pos);gun.scaling.setAll(fit.scale);gun.rotation.y=fit.rotY||0;}
 if(base.fallback)built=basicWeaponVisuals(gun,w,sockets,fit);
 else {
  try{built=await buildWeaponVisuals(B,scene,fitRoot,base,w,sockets,conf,skin,asset,{safe:new URLSearchParams(location.search).get('safe')==='1',lite:appliedRender?.q==='low'});}
  catch(error){console.warn('Weapon finish fallback; keeping base weapon model',error);built=basicWeaponVisuals(gun,w,sockets,fit);}
 }
 if(n!==loadSerial){built?.dispose?.();base?.dispose?.();fitRoot.dispose();if(gunFitRoot===fitRoot)gunFitRoot=null;return;}
 visuals=built;
 if(!preview){
  try{await setupArms();}
  catch(error){console.warn('Hand model unavailable; continuing without viewmodel hands',error);for(const arm of armAssets)arm.dispose?.();armAssets=[];}
  if(n!==loadSerial){visuals?.dispose?.();base?.dispose?.();fitRoot.dispose();if(gunFitRoot===fitRoot)gunFitRoot=null;return;}
  rigGun394(fitRoot,w,true);
 }else for(const arm of armAssets)arm.root.setEnabled(false);
 viewRig.computeWorldMatrix(true);visuals.root?.computeWorldMatrix(true);let tipInRig=visuals.tip;
 if(visuals.root&&visuals.tipLocal){const worldTip=B.Vector3.TransformCoordinates(vec(...visuals.tipLocal),visuals.root.getWorldMatrix()),inverseRig=viewRig.getWorldMatrix().clone().invert();tipInRig=B.Vector3.TransformCoordinates(worldTip,inverseRig);}
 const muzzlePosition=asVector3(tipInRig);muzzleFlash.position.copyFrom(muzzlePosition);flashLight.position.copyFrom(muzzlePosition);muzzleFlash.setEnabled(false);flashLight.intensity=0;
}
// 3.2.3 hands. Each hand is laid on its socket from a palm direction, pushed in until the palm touches the weapon, and every
// finger is closed joint by joint until it meets the metal, so one pair of arms fits any weapon, grip or attachment.
// Hand space: fingers -Z, back of the hand +Y; every joint keeps its bone on -Z and hinges on X (negative closes).
const HAND323=Object.freeze({scale:.93,fingers:['index','middle','ring','pinky','thumb'],radius:{index:.0088,middle:.0090,ring:.0085,pinky:.0076,thumb:.0100},tip:{index:.0115,middle:.0121,ring:.0119,pinky:.0116,thumb:.0160},
 curl:[1.45,1.75,1.05],palm:[[0,-.013,-.045],[.018,-.013,-.060],[-.018,-.013,-.062],[.010,-.012,-.078],[-.012,-.012,-.074]]});
// Where the firing hand closes on each weapon: [y, z] in the rig, on the grip's axis just under the trigger guard. The
// catalogue sockets sit up to 7 cm off it; a weapon missing here uses its socket. `tilt` leans the hand along
// a straight stock, so the wrist stays under the line of sight.
const GRIP323=Object.freeze({
 ak47:[-.060,-.050],scarl:[-.08,-.072],aug:[-.095,-.158],mp5:[-.08,-.098],mp40:[-.092,.222],p90:[-.055,-.15],uzi:[-.1,-.105],
 vector:[-.07,-.082],awp:[-.085,-.022],hellrider:[-.052,-.012,-.35],m24:[-.07,.02],m870:[-.050,-.020,-.40],deagle:[-.055,-.002],m9:[-.05,.035],python:[-.055,.035],
 usp:[-.065,.02],a5_carbine:[-.11,.02],a5_astral:[-.11,.006],honey_badger:[-.085,-.045],m16:[-.088,-.082],m16gl:[-.095,-.075],m249:[-.165,-.072],minigun:[.03,.085],
 spas12:[-.08,-.055],m1014:[-.085,-.045],double_barrel:[-.040,-.060,-.40],over_under:[-.044,-.060,-.40],stg44:[-.08,.07],stg_solstice:[-.0977,.0492]});
const SUPPORT323=Object.freeze({aug:[-.0523,-.42],vector:[-.0501,-.34],double_barrel:[.0062,-.38],over_under:[-.0213,-.38]});
// Squared distance from a point to a triangle stored as nine numbers (Ericson, Real-Time Collision Detection).
function pointTriangle323(px,py,pz,t,i){
 const ax=t[i],ay=t[i+1],az=t[i+2],abx=t[i+3]-ax,aby=t[i+4]-ay,abz=t[i+5]-az,acx=t[i+6]-ax,acy=t[i+7]-ay,acz=t[i+8]-az;let x=px-ax,y=py-ay,z=pz-az;
 const d1=abx*x+aby*y+abz*z,d2=acx*x+acy*y+acz*z;let u=0,v=0;
 if(!(d1<=0&&d2<=0)){const d3=d1-(abx*abx+aby*aby+abz*abz),bc=abx*acx+aby*acy+abz*acz,d4=d2-bc,d5=d1-bc,d6=d2-(acx*acx+acy*acy+acz*acz);
  if(d3>=0&&d4<=d3)u=1;else if(d6>=0&&d5<=d6)v=1;else{const vc=d1*d4-d3*d2,vb=d5*d2-d1*d6,va=d3*d6-d5*d4;
   if(vc<=0&&d1>=0&&d3<=0)u=d1/(d1-d3);else if(vb<=0&&d2>=0&&d6<=0)v=d2/(d2-d6);else if(va<=0&&d4-d3>=0&&d5-d6>=0){v=(d4-d3)/((d4-d3)+(d5-d6));u=1-v;}else{const k=1/(va+vb+vc);u=vb*k;v=vc*k;}}}
 x-=abx*u+acx*v;y-=aby*u+acy*v;z-=abz*u+acz*v;return x*x+y*y+z*z;}
// Weapon triangles within reach of the hand, in the view rig's space.
function gripSurface323(center,reach){
 const out=[],inv=viewRig.computeWorldMatrix(true).clone().invert(),mine=new Set(armAssets.flatMap(a=>a.a.meshes)),v=vec(0,0,0),M=B.Matrix.Identity();
 for(const m of viewRig.getChildMeshes(false)){if(mine.has(m)||!m.isVisible||!m.getIndices||/glow|reticle|lens|glass|flash/i.test(m.name))continue;const p=m.getVerticesData?.('position'),ix=m.getIndices();if(!p||!ix)continue;
  m.computeWorldMatrix(true).multiplyToRef(inv,M);const q=new Float32Array(p.length);for(let i=0;i<p.length;i+=3){B.Vector3.TransformCoordinatesFromFloatsToRef(p[i],p[i+1],p[i+2],M,v);q[i]=v.x;q[i+1]=v.y;q[i+2]=v.z;}
  for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;let far=false;for(let k=0;k<3&&!far;k++){const o=k===0?center.x:k===1?center.y:center.z;far=Math.min(q[a+k],q[b+k],q[c+k])>o+reach||Math.max(q[a+k],q[b+k],q[c+k])<o-reach;}if(!far)out.push(q[a],q[a+1],q[a+2],q[b],q[b+1],q[b+2],q[c],q[c+1],q[c+2]);}}
 return boundTris323(new Float32Array(out));}
// Triangles with their bounding spheres, optionally only those within `reach` of a point.
function boundTris323(t){const s=new Float32Array(t.length/9*4);for(let i=0,k=0;i<t.length;i+=9,k+=4){let r=0;for(let j=0;j<3;j++)s[k+j]=(t[i+j]+t[i+3+j]+t[i+6+j])/3;for(let v=0;v<9;v+=3)r=Math.max(r,Math.hypot(t[i+v]-s[k],t[i+v+1]-s[k+1],t[i+v+2]-s[k+2]));s[k+3]=r;}return{t,s};}
function near323({t,s},p,reach,keep){const out=[];for(let k=0,i=0;k<s.length;k+=4,i+=9)if((!keep||keep(s[k+1],s[k+2]))&&Math.hypot(s[k]-p.x,s[k+1]-p.y,s[k+2]-p.z)<s[k+3]+reach)for(let j=0;j<9;j++)out.push(t[i+j]);return boundTris323(new Float32Array(out));}
function touches323({t,s},p,r){const r2=r*r;for(let k=0,i=0;k<s.length;k+=4,i+=9){const x=s[k]-p.x,y=s[k+1]-p.y,z=s[k+2]-p.z,R=s[k+3]+r;if(x*x+y*y+z*z<R*R&&pointTriangle323(p.x,p.y,p.z,t,i)<r2)return true;}return false;}
const spin323=(q,p)=>{const o=vec(0,0,0);p.rotateByQuaternionToRef(q,o);return o;};
// Orientation of a hand whose fingers point along f and whose palm faces n.
function handFrame323(f,n){const z=vec(...f).normalize().scale(-1);let y=vec(...n).scale(-1);y=y.subtract(z.scale(B.Vector3.Dot(y,z))).normalize();return B.Quaternion.RotationQuaternionFromAxis(B.Vector3.Cross(y,z),y,z);}
// Close the fingers of arm `a` (wrist at `wrist`, hand orientation `target`) on the surface. opt[finger]={start,max,splay,oppose,forward,keep,fixed}; oppose swings the thumb across the palm, forward along the fingers, fixed leaves the finger at `start`.
function closeHand323(a,wrist,target,all,opt={},pad=0){
 const S=HAND323.scale,X=vec(1,0,0),pose=new Map();
 for(const f of HAND323.fingers){const o=opt[f]||opt.all||{},start=[...(o.start||[0,0,0])],max=o.max||HAND323.curl,r=HAND323.radius[f]*S*.94+pad,cur=start,from=[...start],J=[1,2,3].map(k=>a.joints.get(f+k));if(J.some(j=>!j))continue;
  const tris=near323(all,wrist.add(spin323(target,J[0].t.scale(S))),(J[1].t.length()+J[2].t.length()+HAND323.tip[f])*S+r,o.keep);
  const local=k=>{let q=J[k].q;if(k===0&&o.splay)q=q.multiply(B.Quaternion.RotationAxis(vec(0,1,0),o.splay));if(k===0&&(o.oppose||o.forward)){const m=a.side==='left'?-1:1;q=B.Quaternion.RotationAxis(vec(0,0,1),m*(o.oppose||0)).multiply(B.Quaternion.RotationAxis(vec(0,1,0),-m*(o.forward||0))).multiply(q);}return q.multiply(B.Quaternion.RotationAxis(X,-cur[k]));};
  // first joint from `lo` on whose bone touches something, or 3 when the rest of the finger is clear
  const hit=(lo=0)=>{let q=target,p=wrist;for(let k=0;k<3;k++){p=p.add(spin323(q,J[k].t.scale(S)));q=q.multiply(local(k));const len=(k<2?J[k+1].t.length():HAND323.tip[f])*S;if(k>=lo)for(const t of k===2?[.35,.8]:[.5,.95])if(touches323(tris,p.add(spin323(q,vec(0,0,-len*t))),r*(k===2?.92:1)))return k;}return 3;};
  // Lift the finger off the surface first, so it can close on it instead of stopping where it starts.
  if(!o.fixed)for(let i=0;i<8&&hit()<3;i++)cur[0]-=.07;
  let free=o.fixed?3:0;for(let step=0;step<40&&free<3;step++){let moved=false;const old=[...cur];for(let k=free;k<3;k++){const d=(max[k]-from[k])/26;if(cur[k]<max[k]-1e-4){cur[k]+=d;moved=true;}}if(!moved)break;const h=hit(free);if(h<3){for(let k=free;k<3;k++)cur[k]=old[k];free=Math.max(free,h)+1;}}
  for(let k=0;k<3;k++)pose.set(f+(k+1),local(k));}
 return pose;}
// The finger bones of a closed hand as six-sided tubes (triangles), for the other hand to close over.
function fingerTubes347(a,{wrist,target,pose}){const S=HAND323.scale,out=[];
 for(const f of HAND323.fingers){let q=target,p=wrist;for(let k=1;k<4;k++){const j=a.joints.get(f+k);if(!j)break;p=p.add(spin323(q,j.t.scale(S)));q=q.multiply(pose.get(f+k));
  const e=p.add(spin323(q,vec(0,0,-S*(k<3?a.joints.get(f+(k+1)).t.length():HAND323.tip[f])))),rim=[0,1,2,3,4,5].map(i=>spin323(q,vec(Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3),0).scale(HAND323.radius[f]*S)));
  for(let i=0;i<6;i++){const u=rim[i],v=rim[(i+1)%6],near=p.add(v),far=e.add(u);out.push(...p.add(u).asArray(),...near.asArray(),...far.asArray(),...near.asArray(),...e.add(v).asArray(),...far.asArray());}}}
 return out;}
const gripCache323=new Map();// solved hands per weapon build, so swapping back to a weapon costs nothing
function positionArms(){const build=weapon.id+JSON.stringify(config),s=CALIBRATION[weapon.id]||catalog.WEAPON_SOCKETS[weapon.id]||{grip:[0,-.06,.02],forend:[-.014,-.04,-.28]},grip=visuals?.grip||s.grip;let firing=null;
 for(let i=0;i<armAssets.length;i++){const a=armAssets[i],vertical=i&&['vert_grip','stubby_grip'].includes(config.underbarrel),pistol=weapon.cat==='pistol',S=HAND323.scale;let p=vec(...(i&&!pistol?(visuals?.support||s.forend):grip)),fix=i&&!pistol?SUPPORT323[weapon.id]:GRIP323[weapon.id],f,n,opt,pad=0,back=.05,anchor=HAND323.palm[0];
  if(fix){p.y=fix[0];p.z=fix[1];}else if(!i||pistol)p.y+=.009;
  // A pistol sits high in the hand, web under the slide and barrel in line with the forearm, first finger on the trigger;
  // the other hand wraps the firing hand's fingers, and both thumbs lie forward along the frame.
  if(!i&&pistol){p.y+=.017;anchor=[0,-.013,-.082];f=[.45,-.20,-1];n=[-1,.02,-.60];const top=p.y+.012,front=p.z-.034,only={keep:(y,z)=>y<top&&z>front};
   opt={middle:only,ring:only,pinky:only,index:{fixed:true,start:[.30,.45,.30],splay:.22},thumb:{fixed:true,oppose:1.3,forward:.75,start:[-.8,.1,.05]}};}
  else if(!i){anchor=[0,-.013,-.070];f=[-.32,-.14-(fix?.[2]||0),-1];n=[-1,.04,.28];const top=p.y+.012,front=p.z-.034,only={keep:(y,z)=>y<top&&z>front};// the lower fingers close on the grip alone, not on the magazine or the guard
   opt={middle:only,ring:only,pinky:only,index:{start:[.05,.05,.05],max:[.55,1.0,.6],splay:-.20},thumb:{oppose:.75,forward:.55,start:[-.1,0,0],max:[.6,.9,.8]}};}
  else if(pistol){p.y-=.004;p.z-=.022;anchor=[0,-.013,-.080];f=[.34,-.42,-1];n=[1,.05,-.25];pad=.002;back=.06;opt={thumb:{fixed:true,oppose:.1,forward:.75,start:[-.8,.1,.05]}};}
  else if(vertical){p.y-=.030;f=[.30,-.10,-1];n=[1,0,.10];opt={thumb:{start:[-.1,0,0],max:[.7,.8,.7]}};}
  else{f=[.42,.10,-.90];n=[.50,.86,.05];opt={thumb:{start:[-.25,0,0],max:[.5,.6,.6]}};}
  const target=handFrame323(f,n),key=a.side+build;let solved=gripCache323.get(key);
  if(!solved){const tris=i&&pistol?boundTris323(new Float32Array([...firing.tris.t,...fingerTubes347(armAssets[0],firing)])):gripSurface323(p,.17),N=vec(...n).normalize(),palm=HAND323.palm.map(o=>spin323(target,vec(...o).scale(S)));
   // Slide in along the palm until the first palm point rests on the weapon.
   let wrist=p.subtract(spin323(target,vec(...anchor).scale(S))).subtract(N.scale(back));for(let d=0;d<back+.05;d+=.0015){const w=wrist.add(N.scale(.0015));if(palm.some(o=>touches323(tris,w.add(o),.0035+pad)))break;wrist=w;}
   solved={wrist,target,pose:closeHand323(a,wrist,target,tris,opt,pad)};gripCache323.set(key,solved);if(!i)firing={...solved,tris};}// the second hand of a pistol closes on the same grip
  const wrist=solved.wrist;a.gripPoint339=p;
  const elbow=vec(i?-.24:.19,-.39,.46),node=a.joints.get('Wrist').node;a.root.position.copyFrom(wrist);a.root.rotationQuaternion=turnFromY(elbow.subtract(wrist));a.root.scaling.setAll(S);
  node.rotationQuaternion=a.root.rotationQuaternion.conjugate().multiply(target);a.grip323=solved.pose;for(const [k,q] of a.grip323)a.joints.get(k).node.rotationQuaternion=q.clone();
  a.carryBase={pos:a.root.position.clone(),rot:a.root.rotationQuaternion.clone(),wrist:node,wristRot:node.rotationQuaternion.clone()};}
 animateSprintArms(0);settleForearms323(0,0);}
// Last step of the arm pose each frame: the sleeve turns with the wrist as a real forearm does, the trigger
// finger pulls, and the support hand opens as far as it has let go of the weapon (`loose`, 0-1).
let triggerPull323=0;
function settleForearms323(dt,loose=0){
 triggerPull323=damp(triggerPull323,trigger&&reloading<=0&&ammo>0?1:0,30,dt);
 for(const a of armAssets){const w=a.joints?.get('Wrist'),t=a.joints?.get('Twist');if(!w||!t)continue;const q=w.node.rotationQuaternion.multiply(w.q.conjugate()),l=Math.hypot(q.y,q.w);t.node.rotationQuaternion=l>1e-4?new B.Quaternion(0,q.y/l,0,q.w/l):t.q.clone();
  if(a.side==='left'&&a.grip323&&(loose>.001||a.loose323)){a.loose323=loose>.001;for(const [k,g] of a.grip323){const j=a.joints.get(k),bend=k.startsWith('thumb')?.25:[.38,.55,.35][k.at(-1)-1];j.node.rotationQuaternion=B.Quaternion.Slerp(g,j.q.multiply(B.Quaternion.RotationAxis(vec(1,0,0),-bend)),clamp(loose*1.6,0,1));}}
  if(a.side==='right'&&a.grip323&&!a.clip339)for(const [k,m] of [['index2',.20],['index3',.12]]){const g=a.grip323.get(k);if(g)a.joints.get(k).node.rotationQuaternion=g.multiply(B.Quaternion.RotationAxis(vec(1,0,0),-m*triggerPull323));}}}
// The released support arm is posed in camera space, independently of the raised rifle.
function animateSprintArms(drop){
 for(const a of armAssets){const b=a.carryBase;if(!b)continue;a.root.position.copyFrom(b.pos);a.root.rotationQuaternion.copyFrom(b.rot);if(b.wrist&&b.wristRot)b.wrist.rotationQuaternion.copyFrom(b.wristRot);}
 const left=armAssets[1];if(!left?.carryBase)return;
 const base=left.carryBase, wrist=base.wrist;
 const toss=frags342.pose;left.supportShown=!!toss||supportVisible(motion.mode,drop,left.supportShown!==false);left.root.setEnabled(left.supportShown);
 const carry=toss||supportCarry(drop,motion.phase,$('reducedMotion').value==='on');
 const rigQ=viewRig.rotationQuaternion||B.Quaternion.Identity(),inv=rigQ.conjugate();
 if(carry.blend===0){left.root.position.copyFrom(base.pos);left.root.rotationQuaternion.copyFrom(base.rot);if(wrist&&base.wristRot)wrist.rotationQuaternion.copyFrom(base.wristRot);return;}
 const toLocal=p=>{const out=vec(0,0,0);vec(...p).subtract(viewRig.position).rotateByQuaternionToRef(inv,out);return out;};
 const hand=toLocal(carry.wrist),elbow=toLocal(carry.elbow);
 const releaseRot=turnFromY(elbow.subtract(hand));
 left.root.position.copyFrom(B.Vector3.Lerp(base.pos,hand,carry.blend));
 left.root.rotationQuaternion=B.Quaternion.Slerp(base.rot,releaseRot,carry.blend);
 if(wrist&&base.wristRot){
  // Blend the palm in weapon-local space, then solve the wrist relative to the changing forearm.
  const gripPalm=base.rot.multiply(base.wristRot);
  const carryPalm=inv.multiply(carry.hand||B.Quaternion.RotationYawPitchRoll(...carry.palm));
  const desired=B.Quaternion.Slerp(gripPalm,carryPalm,carry.blend);
  wrist.rotationQuaternion=left.root.rotationQuaternion.conjugate().multiply(desired);
 }
}

// 3.3.9 reloads: the support hand really takes the magazine out and seats a new one, and bolts, slides, pumps and cylinders
// move with the hand that works them. A baked clip starts and ends on whatever grip the hands were solved to.
const reloadFiles339=new Map(),newPlay342=()=>({file:null,clip:null,weight:0,cycle:-1,shot:0,spin:0,turn:0,filled:true,prop:null});let play339=newPlay342(),parts339=null;
function reloadFile339(id){let p=reloadFiles339.get(id);if(!p){p=fetch('assets/models/hands/reload_v339/'+id+'.json?v=372').then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status))).then(modules['reload339.js'].decode).catch(e=>{console.warn('Reload animation unavailable',id,e);reloadFiles339.delete(id);return null;});reloadFiles339.set(id,p);}return p;}
const PART_NAMES339=[['mag',/magazine|_feed$|bullet/i],['bolt',/_bolt$|^bolt/i],['slide',/_slide$/i],['pump',/_pump$/i],['cylinder',/_cylinder$/i],['barrels',/_barrels$/i],['cover',/_cover$/i]];
function setupParts339(fitRoot){
 parts339={};const node=name=>{let n=parts339[name];if(!n){n=parts339[name]=new B.TransformNode('part '+name,scene);n.parent=fitRoot;n.rotationQuaternion=B.Quaternion.Identity();}return n;};
 for(const m of gunAssets?.a?.meshes||[]){const part=PART_NAMES339.find(([,r])=>r.test(m.name||''));if(part&&m.getTotalVertices?.())m.setParent(node(part[0]));}
 if(visuals?.magRoot)visuals.magRoot.setParent(node('mag'));
 for(const [part,nodes] of Object.entries(visuals?.rides||{}))for(const n of nodes)n.setParent(node(part));}
// The round in the fingers: a shell, a pair of shells, a cartridge, or six rounds on a loader. Its tip points down the barrel.
function makeProp339(kind){const root=new B.TransformNode('reload rounds',scene),mat=(name,c,metal,rough)=>{const m=new B.PBRMaterial(name,scene);m.albedoColor=new B.Color3(...c);m.metallic=metal;m.roughness=rough;return m;},hull=mat('shell hull',[.17,.012,.010],0,.55),brass=mat('shell brass',[.80,.56,.25],.6,.34),gun=mat('loader',[.02,.02,.022],.2,.5);
 const tube=(d,h,z,m,x,y)=>{const c=B.MeshBuilder.CreateCylinder('reload round',{diameter:d,height:h,tessellation:14},scene);c.rotation.x=Math.PI/2;c.position.set(x,y,z);c.material=m;c.isPickable=false;return c;};
 const parts=[];if(kind==='loader'){for(let k=0;k<6;k++){const a=k*Math.PI/3,x=Math.cos(a)*.0118,y=Math.sin(a)*.0118;parts.push(tube(.0092,.032,-.022,brass,x,y));}parts.push(tube(.034,.010,0,gun,0,0),tube(.014,.016,.012,gun,0,0));}
 else if(kind==='round')parts.push(tube(.0119,.050,-.028,brass,0,0),tube(.0084,.026,-.064,brass,0,0));
 else for(const [x,y] of kind.length?[kind,kind.map(v=>-v)]:[[0,0]])parts.push(tube(.0188,.046,-.006,hull,x,y),tube(.0200,.016,.022,brass,x,y));
 for(const m of [hull,brass,gun]){const own=parts.filter(p=>p.material===m);if(own.length){const one=B.Mesh.MergeMeshes(own,true);one.parent=root;one.isPickable=false;one.receiveShadows=false;}else m.dispose();}
 root.parent=viewRig;root.rotationQuaternion=B.Quaternion.Identity();root.setEnabled(false);return root;}
// Move a part so that its point `at` shifts by d and the part turns by q about it (view-rig metres).
function placePart339(name,at,d,q){const n=parts339?.[name];if(!n)return;const k=gunFitRoot.scaling.x,o=gunFitRoot.position,s=vec((at[0]-o.x)/k,(at[1]-o.y)/k,(at[2]-o.z)/k),r=spin323(q,s);n.rotationQuaternion.copyFrom(q);n.position.set(s.x+d[0]/k-r.x,s.y+d[1]/k-r.y,s.z+d[2]/k-r.z);}
function setPart339(name,v){const p=play339.file?.parts[name];if(p)placePart339(name,p.at||[0,0,0],(p.move||[0,0,0]).map(x=>x*v),p.axis?B.Quaternion.RotationAxis(vec(...p.axis),p.angle*v):B.Quaternion.Identity());}
const mixQuat339=(a,x,y,z,w,u)=>{const l=Math.hypot(x,y,z,w)||1;return B.Quaternion.Slerp(a,new B.Quaternion(x/l,y/l,z/l,w/l),u);};
// The bolt is thrown back in the first fifth of its cycle and its spring runs it home, gathering speed.
const boltTravel=k=>k<=0?0:k>.8?Math.sin((1-k)/.2*Math.PI/2):1-((.8-k)/.8)**2;
function advanceClip339(dt){const P=play339,kind=reloading>0?P.kind:P.cycle>=0?'cycle':inspectTime>=0?'look':null,clip=kind&&P.file?.[kind];P.shot=Math.max(0,P.shot-dt/Math.min(.085,54/(stats?.rpm||600)));
 if(clip){let u;if(reloading>0)u=1-reloading/reloadTotal;else if(kind==='look')u=inspectTime;else{P.cycle+=dt;u=P.cycle/clip.dur;if(u>=1)P.cycle=-1;}P.clip=modules['reload339.js'].sample(clip,u);P.weight=1;}
 else if(P.weight>0){P.weight=damp(P.weight,0,17,dt);if(P.weight<.004){P.weight=0;P.clip=null;for(const a of armAssets)if(a.grip323)for(const [k,q] of a.grip323)a.joints.get(k).node.rotationQuaternion.copyFrom(q);}}
 const c=P.clip,w=P.weight,r=c?.row,m=c?.at.mag;
 if(P.file)for(const [name,part] of Object.entries(P.file.parts)){const i=c?.at[name];
  // A magazine or a turning bolt follows a full pose; everything else is one number along its travel.
  if(c?.size[name]===8){placePart339(name,part.at,[r[i]*w,r[i+1]*w,r[i+2]*w],mixQuat339(B.Quaternion.Identity(),r[i+3],r[i+4],r[i+5],r[i+6],w));parts339?.[name]?.setEnabled(r[i+7]>.5||w<.5);continue;}
  if(part.spin){P.spin=damp(P.spin,trigger&&ammo&&reloading<=0?1:0,trigger?9:2.2,dt);P.turn=(P.turn+P.spin*dt*5)%1;}
  setPart339(name,Math.max(i===undefined?0:r[i]*w,part.shot?boltTravel(P.shot):0,part.lock&&!ammo&&reloading<=0?1:0)+(part.spin?P.turn:0));}
 if(P.prop){const i=c?.at.prop,on=i!==undefined&&w>.9&&r[i+7]>.5;P.prop.setEnabled(on);if(on){P.prop.position.set(r[i],r[i+1],r[i+2]);P.prop.rotationQuaternion.set(r[i+3],r[i+4],r[i+5],r[i+6]).normalize();}}
 return w>0;}
// The clip turns and lifts the weapon about the firing hand.
function moveGun339(r=play339.clip.row,w=play339.weight,o=0){const g=armAssets[0]?.gripPoint339;if(!g)return;const old=viewRig.rotationQuaternion,at=spin323(old,g),q=mixQuat339(B.Quaternion.Identity(),r[o+3],r[o+4],r[o+5],r[o+6],w).multiply(old),now=spin323(q,g);viewRig.rotationQuaternion=q;viewRig.position.addInPlaceFromFloats(r[o]*w+at.x-now.x,r[o+1]*w+at.y-now.y,r[o+2]*w+at.z-now.z);}
function moveHands339(){const c=play339.clip,w=play339.weight,r=c.row;for(const a of armAssets){const i=c.at[a.side],b=a.carryBase;a.clip339=0;if(i===undefined||!b?.wrist)continue;a.root.setEnabled(true);
  const home=clamp(r[i+7],0,1),first=c.rows,k=1/32767,grip=b.rot.multiply(b.wristRot),shift=B.Quaternion.Slerp(B.Quaternion.Identity(),grip.multiply(new B.Quaternion(first[i+3]*k,first[i+4]*k,first[i+5]*k,first[i+6]*k).conjugate()),home);
  const hand=shift.multiply(new B.Quaternion(r[i+3],r[i+4],r[i+5],r[i+6]).normalize()),p=vec(r[i]+(b.pos.x-first[i]*k)*home,r[i+1]+(b.pos.y-first[i+1]*k)*home,r[i+2]+(b.pos.z-first[i+2]*k)*home);
  const from=a.root.rotationQuaternion.multiply(b.wrist.rotationQuaternion);a.root.position.copyFrom(B.Vector3.Lerp(a.root.position,p,w));b.wrist.rotationQuaternion=a.root.rotationQuaternion.conjugate().multiply(B.Quaternion.Slerp(from,hand,w));
  const o=c.joints.indexOf(a.side)*60,open=(1-home)*w,F=c.bend;a.clip339=open;let j=o;for(const f of FINGERS339)for(let n=1;n<4;n++,j+=4){const g=a.grip323?.get(f+n),x=a.joints.get(f+n);if(g&&x)x.node.rotationQuaternion=mixQuat339(g,F[j],F[j+1],F[j+2],F[j+3],open);}}}
const FINGERS339=['thumb','index','middle','ring','pinky'];
// Shoulder to elbow to wrist: the elbow hangs down and out from wherever the hand is, so both forearms read as real arms.
// From the pose's origin to the firing hand. Pistols are held out in front of the chest; guns with a thick stock sit
// further off and lower, or the stock alone would fill the corner of the screen.
const HOLD339={rifle:[-.060,.022,.050],pistol:[-.100,.082,.015],uzi:[-.105,.110,.070],m249:[-.045,.008,.030]};for(const id of ['stg44','stg_solstice','a5_carbine','a5_astral','scarl'])HOLD339[id]=[-.045,.005,0];
// The same for running, tactical sprint (one hand, muzzle up) and sliding: [rifle, pistol].
const CARRY339={run:[[.030,-.025,.050],[-.010,0,.040]],tac:[[.010,-.120,-.120],[-.045,-.045,0]],slide:[[-.030,.005,.050],[-.040,.060,.060]]};
function hold339(){const h=(HOLD339[weapon.id]||HOLD339[weapon.cat]||HOLD339.rifle).slice(),k=weapon.cat==='pistol'?1:0;for(const [to,w] of [[CARRY339.run[k],motion.run],[CARRY339.tac[k],motion.tacBlend],[CARRY339.slide[k],motion.slidePose]])for(let i=0;i<3;i++)h[i]+=(to[i]-h[i])*w;return h;}
// Halfway up to the eye the weapon passes this much lower and further out, so the stock never cuts across the view.
const RAISE339=[.05,.03];
const SHOULDER339=[[.26,-.26,.14],[-.30,-.26,0]],UPPER339=.31,FORE339=.29;
function aimForearms339(carry){const R=viewRig.rotationQuaternion,inv=R.conjugate();
 for(let i=0;i<armAssets.length;i++){const a=armAssets[i],b=a.carryBase;if(!b?.wrist)continue;const u=i?1-carry:1;if(u<=0)continue;
  const wrist=spin323(R,a.root.position).add(viewRig.position),s=vec(...SHOULDER339[i]);let d=wrist.subtract(s),l=d.length();const reach=(UPPER339+FORE339)*.985;if(l>reach){s.addInPlace(d.scale(1-reach/l));d=wrist.subtract(s);l=reach;}d.scaleInPlace(1/l);
  const along=(UPPER339**2-FORE339**2+l*l)/(2*l),out=Math.sqrt(Math.max(0,UPPER339**2-along*along)),pole=vec(i?-.45:.45,-1,.15);pole.subtractInPlace(d.scale(B.Vector3.Dot(pole,d))).normalize();
  const elbow=s.add(d.scale(along)).add(pole.scale(out)),q=B.Quaternion.Slerp(a.root.rotationQuaternion,turnFromY(spin323(inv,elbow.subtract(wrist))),u),hand=a.root.rotationQuaternion.multiply(b.wrist.rotationQuaternion);a.root.rotationQuaternion=q;b.wrist.rotationQuaternion=q.conjugate().multiply(hand);}}

// The arms absorb each shot: hands stay on the grips while the elbows are driven back, up and out, then drop again.
// f.z and f.rx are the sharp hit of one round, f.b the slower lean that builds through a burst.
// Additive to the calibrated grip/ADS/reload pose, which is restored at the start of every frame.
function poseShotArms(f){
 const kick=clamp(Math.max(Math.max(0,f.rx)/.075,Math.max(0,f.z)/.032),0,1.3),load=kick*.7+f.b*.5;
 if(load<.012)return;
 const blend=(1-motion.tacBlend)*(1-motion.slidePose)*(1-clamp(motion.reloadMix?.[1]||0,0,1));
 if(blend<.02)return;
 for(let i=0;i<armAssets.length;i++){
  const a=armAssets[i],base=a.carryBase;if(!base)continue;
  const w=load*blend*(i?.75:1),rot=a.root.rotationQuaternion;
  const q=B.Quaternion.RotationYawPitchRoll(w*(i?-.09:.09)+f.ry*blend,-w*.24,f.rz*blend*1.5).multiply(rot);
  if(base.wrist){const palm=rot.multiply(base.wrist.rotationQuaternion);base.wrist.rotationQuaternion=q.conjugate().multiply(palm);}
  a.root.rotationQuaternion=q;
 }
}

const combatAudio=createCombatAudio(()=>({master:$('volume').value,combat:$('audioCombat').value,movement:$('audioMovement').value,ambient:$('audioAmbient').value,ui:$('audioUI').value}));
const audioShelter=(x,z,y)=>nearby(x,z).some(o=>o.y>y+.45&&o.y<y+4&&Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2);
const audioPuddles=[];for(let X=-32;X<=32;X+=4.8)for(let Z=-26;Z<=26;Z+=4.8){const x=X+Math.sin(X*8+Z)*1.2,z=Z+Math.cos(Z*9+X)*1.15;if(!blocked(x,z,0,1.8))audioPuddles.push({x,z,w:(3.2+Math.abs(Math.sin(X+Z))*1.9)/2,d:(1.8+Math.abs(Math.cos(Z-X))*1.8)/2});}
function audioSurface(x,z,y){if(modules['graphics.js']?.WINTER373&&y<.25)return Math.abs(x)<1.5&&Math.abs(Math.abs(z)-21)<4.2?'wood':'snow';const o=nearby(x,z).find(o=>Math.abs(y-o.y-o.h)<.24&&Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2);if(o)return o.kind==='wood'?'wood':o.kind==='concrete'?'asphalt':'metal';if(ramps.some(r=>rampAt(r,x,z)!==null))return modules['graphics.js']?.MAP300==='bday'?'wood':'metal';if(graphics?.audioWeather?.().wetness>.16&&y<.25&&audioPuddles.some(p=>Math.abs(x-p.x)<p.w&&Math.abs(z-p.z)<p.d))return 'wet';return bday416Soil(x,y)||'asphalt';}
// B-Day: sand on the beach, mud on the ridge, cobbles between them, and the river and the sea below.
function bday416Soil(x,y){return modules['graphics.js']?.MAP300!=='bday'||y>.3?'':y<-.2?'water':x<-25.1||x>22.4?'dirt':'';}
function audioSpace(x,z){const dx=x-cam.position.x,dz=z-cam.position.z,d=Math.hypot(dx,dz);return spatial(dx,dz,yaw,d<65&&d>1&&!clearLine(cam.position.x,cam.position.z,x,z));}
let ambientAudioDt=0,ambientAudioActive=null;
function updateAudio(dt){const live=active()||!!film368;ambientAudioDt+=dt;if(live===ambientAudioActive&&ambientAudioDt<.05)return;const step=ambientAudioDt;ambientAudioDt=0;ambientAudioActive=live;const w=graphics?.audioWeather?.();combatAudio.advance(step,{active:live,rotor:live?rotorSpace357():null,engine:live?engineSound419():null,x:cam.position.x,z:cam.position.z,yaw,rain:!!w?.rain,storm:w?.storm??1,sheltered:live&&audioShelter(cam.position.x,cam.position.z,cam.position.y)});}
listen(document,'visibilitychange',()=>combatAudio.visibility(document.hidden));let damageTime=0,damageAngle=0,damageKick=0,dryCooldown=0;const incomingFX=modules['incoming-feedback.js'];let incoming={pulse:0,edge:0,kick:0},damageSource=null,whizzCooldown=0;
/* an iPhone lets sound start when the finger leaves the glass, not when it lands */for(const e of ['pointerdown','pointerup','touchend','click','keydown'])listen(window,e,()=>combatAudio.unlock(),{passive:true,capture:true});
function hudText(id,v){const el=$(id),str=String(v);if(el.textContent!==str)el.textContent=str;}
function hudStyle(el,key,value){if(el.style[key]!==value)el.style[key]=value;}
function hudVar(el,key,value){if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value);}
function hudHidden(el,hidden){if(el.hidden!==hidden)el.hidden=hidden;}
let ammoMarkupKey=null;
// Shotguns: an open ring round the pellets. It is drawn wider than their circle, opens with movement and every shot, and closes again.
let ring397=0;
function shotCross397(){const el=$('crosshair'),on=(stats?.pellets||1)>1;if(el.classList.contains('pellets')!==on){el.classList.toggle('pellets',on);ring397=0;}if(!on||el.hidden)return;
 const spread=stats.sp*combat300.spread(recoil300,false,Math.hypot(motion.vx||0,motion.vz||0),motion.ground===false)/2,px=Math.round(2*(15+recoil300.bloom*60+Math.tan(spread)/Math.tan(cam.fov/2)*innerHeight/2));if(px!==ring397){ring397=px;el.style.setProperty('--ring',px+'px');}}
function showHud(){ hudText('blue',blue);hudText('red',red);const goal=matchRules.air?Math.max(1,blue,red):matchRules.score;hudVar($('blue'),'--progress',Math.min(100,blue/goal*100)+'%');hudVar($('red'),'--progress',Math.min(100,red/goal*100)+'%');hudText('timer',`${Math.floor(Math.max(0,matchRules.seconds-elapsed)/60)}:${String(Math.floor(Math.max(0,matchRules.seconds-elapsed)%60)).padStart(2,'0')}`);hudText('health',Math.round(health));hudStyle($('hpbar'),'width',health+'%');hudVar($('plates'),'--a',clamp(armor*2,0,100)+'%');hudVar($('plates'),'--b',clamp(armor*2-100,0,100)+'%');const ammoKey=ammo+':'+reserve;if(ammoKey!==ammoMarkupKey){$('ammo').innerHTML=`${ammo} <small>/ ${reserve}</small>`;ammoMarkupKey=ammoKey;}hudText('wepname',weapon.name);const wi=$('hudWeaponIcon');if(wi.dataset.weapon!==weapon.id){wi.dataset.weapon=weapon.id;wi.src=weaponIconPath(weapon.id);wi.alt=weapon.name;const other=!matchRules.guns&&parked342?.weapon;hudHidden($('touchSwap'),!other);if(other){$('swapIcon').src=weaponIconPath(other.id);$('touchSwap').setAttribute('aria-label','Switch to '+other.name);}}hudText('fragLeft',frags342.left);hudText('nadeLeft',frags342.left);hudStyle($('touchNade'),'opacity',frags342.left?'':'.45');hudText('action',respawn>0?'RESPAWNING':reloading>0?'RELOADING':motion.mode==='mantle'?'MANTLING':swap342.dir?'':inspectTime>=0?'INSPECTING':motion.mode==='tactical'?'TACTICAL SPRINT':motion.mode==='slide'?'SLIDING':motion.mode==='dive'?'DIVING':motion.mode==='prone'?'PRONE':'');hudHidden($('crosshair'),aim||inspectTime>=0||!!motion.mantle||respawn>0);shotCross397();if(damageSource)damageAngle=damageBearing(yaw,damageSource.x-cam.position.x,damageSource.z-cam.position.z);const dmg=$('damage');hudStyle(dmg,'opacity',String(Math.max(incoming.pulse*.88,incoming.edge*.34,health<30&&respawn<=0?.24:0)));hudVar(dmg,'--hurt-pulse',incoming.pulse.toFixed(3));const direction=$('damageDirection');hudHidden(direction,incoming.edge<.035);if(!direction.hidden){hudStyle(direction,'transform',`translate(-50%,-50%) rotate(${damageAngle}rad)`);hudStyle(direction,'opacity',String(Math.min(1,incoming.edge*1.35)));}const bar=$('tacbar');hudStyle(bar,'width',(motion.stamina*100).toFixed(1)+'%');bar.classList.toggle('exhausted',motion.exhausted);bar.classList.toggle('tactical',motion.mode==='tactical');}
function viewDirection(yaw,pitch){const cp=Math.cos(pitch);return {x:-Math.sin(yaw)*cp,y:Math.sin(pitch),z:-Math.cos(yaw)*cp};}
const aimSway={yaw:0,pitch:0};
function syncCamera(){const d=viewDirection(yaw+aimSway.yaw,clamp(pitch+aimSway.pitch,-1.45,1.45));cam.rotationQuaternion=null;cam.setTarget(cam.position.add(vec(d.x,d.y,d.z)));}
// The n-th place of a team, or the next one if an enemy is close to it or a team mate stands on it.
function freeSpawn420(list,n,team,self){let best=null,least=1e9;for(let k=0;k<list.length;k++){const p=list[(n+k)%list.length];let cost=k*.1;const near=(x,z,t)=>{const d=Math.hypot(x-p[0],z-p[1]);if(t===team?d<2.6:d<15)cost+=t===team?3:20-d;};
  for(const b of bots)if(b!==self&&!(b.dead>0)&&!b.air)near(b.root.position.x,b.root.position.z,b.team);if(self&&respawn<=0&&!air419.me)near(motion.x,motion.z,'blue');if(cost<least){least=cost;best=p;}}return best;}
function spawnPlayer(){gyroStart381();life343(false);refillKits342();calmPaint341();phoneFilter341();clearHitMarker();hideOwnBody337();combat300.reset(recoil300);combatAudio.forget('player');shotFeel=gunfeel.create();inspectTime=-1;const a=net233?net233.spawnPoint(deaths):freeSpawn420(spawns.blue,deaths,'blue');feet=0;motion=createMotion(a[0],a[1]);jumpQueued=crouchQueued=false;lookDX=lookDY=0;fireReady=0;cam.fov=verticalFov($('playerFov').value);const projection=viewmodelProjection(cam.fov,stats.fov*Math.PI/180,0,false,$('playerFov').value);viewProjection.scaling.set(projection.scale,projection.scale,VIEW_Z350);cam.position.set(a[0],1.65,a[1]);yaw=a[2]??-Math.PI/2;pitch=0;syncCamera();velX=velZ=vy=0;health=armor=100;damageTime=damageKick=dryCooldown=whizzCooldown=0;incoming={pulse:0,edge:0,kick:0};damageSource=null;ammo=stats.mag;reserve=stats.res;respawn=0;reloading=0;viewRig.position.set(.19,-.22,-.39);viewRig.rotationQuaternion=B.Quaternion.Identity();animateSprintArms(0);muzzleFlash.setEnabled(false);flashLight.intensity=0;viewRig.setEnabled(true);}
// Team color on character clothing, not a global material edit. A small depth-tested team marker reinforces readability.
// 3.2 operator: the only player/bot model. A low-poly black tactical operator (tools/build_operator_v320.py) skinned to the 49-joint rig; joint names match the arm IK.
// The operator comes in two weights on one skeleton: the detailed one for a match on ultra and epic, and a light one for every other match (the lobby shows a single operator, so only the low tier needs it there).
const OPERATOR_GLB327=light=>'assets/models/operators/hof_operator'+(light?'_low':'')+'_v327.glb';
// Bought operators (tools/reaper_v373): a model and an atlas of their own on the same skeleton. `own` is what the wallet must hold.
const operatorFile373=(def,file)=>def?.model?file.replace('hof_operator','hof_'+def.model).replace('_v327','_v376'):file;
// Skins: a skin is a colour plus any tiling fabric or camo texture. On the operator the plain skins use the atlas of the model (`cloth` tints it) and a camo is tiled over the cloth; the first-person sleeves tile either. Team colour stays on the arm band (operator_team_patch).
// 3.4.1: seamless camo fabrics (tools/build_operator_camo_v341.py), one tile per 45 cm of uniform.
// Operator uniform and gear textures follow the chosen quality: four 4K maps are 360 MB of graphics memory, four 1K maps 22 MB.
const OPERATOR_TEX390=(()=>{let q='';try{q=JSON.parse(localStorage.getItem('aegis2.alpha.loadout')||'{}').quality||'';}catch(e){}if(q==='low'||(!q&&lowTier309))return '1k';return !touchMode&&(q==='ultra'||q==='epic')?'4k':'2k';})();
const HOF_OPERATOR300=OPERATOR_GLB327(OPERATOR_TEX390!=='4k'),LOBBY_OPERATOR327=OPERATOR_GLB327(OPERATOR_TEX390==='1k');
const UNIFORM_TEX328=touchMode?'1k':OPERATOR_TEX390;
const OPERATOR_SKINS320=Object.freeze({shadow:{name:'SHADOW OPS',color:'#ffffff',tex:'assets/operators/v390/uniform_albedo_'+UNIFORM_TEX328+'.jpg',nrm:'assets/operators/v390/uniform_normal_'+UNIFORM_TEX328+'.jpg'},black:{name:'ONYX OPS',color:'#25272a',cloth:'#8b8d92'},night:{name:'NIGHT OPS',color:'#ffffff',tex:'assets/operators/camo/night_v341.jpg'},desert:{name:'DESERT',color:'#ffffff',tex:'assets/operators/camo/desert_v341.jpg'},forest:{name:'WOODLAND',color:'#ffffff',tex:'assets/operators/camo/woodland_v341.jpg'},arctic:{name:'ARCTIC',color:'#ffffff',tex:'assets/operators/camo/arctic_v341.jpg'},reaper:{name:'REAPER',model:'reaper',own:'o:reaper',color:'#ffffff',tex:'assets/operators/reaper373/sleeve.webp',nrm:'assets/operators/reaper373/sleeve_normal.webp',glove:'#55565b'}});
const operatorSkinMats320=new WeakMap();
function operatorSkinId320(){try{const id=localStorage.getItem('aegis2.operatorSkin');const def=Object.hasOwn(OPERATOR_SKINS320,id)&&OPERATOR_SKINS320[id];return def&&(!def.own||window.hofWallet?.owns?.(def.own))?id:'shadow';}catch(e){return 'shadow';}}
// What somebody else wears: a bought operator is theirs alone, everyone else looks as this player chose.
function otherSkin373(skin){if(Object.hasOwn(OPERATOR_SKINS320,skin)&&OPERATOR_SKINS320[skin].model)return skin;const mine=operatorSkinId320();return OPERATOR_SKINS320[mine].model?'shadow':mine;}
const OPERATOR_CAMO_SCALE327=[10.8,5.4],operatorMaps327=new WeakMap();
// Phones keep the 2K set for the lobby close-up; a bot in a match is a few hundred pixels tall there.
function operatorAtlas327(sc,model=''){let maps=operatorMaps327.get(sc);if(!maps)operatorMaps327.set(sc,maps=new Map());let a=maps.get(model);if(!a){const low=OPERATOR_TEX390==='1k',size=low||touchMode&&sc===scene?'1k':'2k',load=k=>{const t=new B.Texture('assets/operators/'+(model?model+'373':'v327')+'/'+k+'_'+size+(k==='albedo'&&size==='1k'&&!low?'p':'')+'.webp',sc);t.anisotropicFilteringLevel=touchMode?2:8;return t;};a={albedo:load('albedo'),normal:load('normal'),orm:low?null:load('orm')};maps.set(model,a);}return a;}
function operatorSurface327(mat,sc,model){const a=operatorAtlas327(sc,model);if('bumpTexture'in mat){mat.bumpTexture=a.normal;mat.invertNormalMapX=!sc.useRightHandedSystem;mat.invertNormalMapY=!!sc.useRightHandedSystem;}
 if(!('albedoTexture'in mat))return a;if(sc!==scene&&a.orm)mat.maxSimultaneousLights=5;mat.metallic=0;mat.roughness=a.orm?1:.78;if(a.orm){mat.metallicTexture=a.orm;mat.metallic=1;mat.useAmbientOcclusionFromMetallicTextureRed=true;mat.useRoughnessFromMetallicTextureGreen=true;mat.useRoughnessFromMetallicTextureAlpha=false;mat.useMetallnessFromMetallicTextureBlue=true;}return a;}
function skinOperator320(meshes,skin=operatorSkinId320()){const def=OPERATOR_SKINS320[skin]||OPERATOR_SKINS320.black;for(const m of meshes||[]){const src=m?.material;if(!src)continue;const base=src.metadata?.operatorSkinBase||(src.name==='OP_Uniform'?src:null);if(!base)continue;const sc=m.getScene();let byScene=operatorSkinMats320.get(sc);if(!byScene){byScene=new Map();operatorSkinMats320.set(sc,byScene);}let mat=byScene.get(skin);if(!mat){mat=base.clone('operator skin '+skin);mat.metadata={operatorSkinBase:base,skin};const c=B.Color3.FromHexString(def.cloth||def.color).toLinearSpace();if('albedoColor'in mat)mat.albedoColor=c;else mat.diffuseColor=c;const atlas=operatorSurface327(mat,sc,def.model);let tex=atlas.albedo;if(/\/camo\//.test(def.tex||'')){tex=new B.Texture(def.tex,sc);[tex.uScale,tex.vScale]=OPERATOR_CAMO_SCALE327;}if('albedoTexture'in mat)mat.albedoTexture=tex;else mat.diffuseTexture=tex;byScene.set(skin,mat);}m.material=mat;}operatorKit390(meshes,def.model);return skin;}
function operatorNormal390(mat,url,sc){const t=url?new B.Texture(url,sc):null;if(t)t.level=.8;if('bumpTexture'in mat){mat.bumpTexture=t;if(t){mat.invertNormalMapX=!sc.useRightHandedSystem;mat.invertNormalMapY=!!sc.useRightHandedSystem;}}}
// Everything that is not cloth (helmet, goggles, carrier, boots, gloves) is OP_Kit on the same atlas.
const operatorKitMats390=new WeakMap();
function operatorKit390(meshes,model=''){for(const m of meshes||[]){const src=m?.material;if(!src||src.name!=='OP_Kit')continue;const sc=m.getScene();let kits=operatorKitMats390.get(sc);if(!kits)operatorKitMats390.set(sc,kits=new Map());let mat=kits.get(model);if(!mat){mat=src;const a=operatorSurface327(mat,sc,model);if('albedoTexture'in mat){mat.albedoTexture=a.albedo;mat.albedoColor=B.Color3.White();}else mat.diffuseTexture=a.albedo;kits.set(model,mat);}m.material=mat;}}
function setOperatorSkin320(skin){if(!OPERATOR_SKINS320[skin])return false;try{localStorage.setItem('aegis2.operatorSkin',skin);}catch(e){}skin=operatorSkinId320();dressLobby373();for(const b of (typeof bots!=='undefined'?bots:[])||[])if(!OPERATOR_SKINS320[b.skin]?.model)skinOperator320(b?.a?.a?.meshes,otherSkin373());if(typeof armAssets!=='undefined')skinViewArms341(skin);return true;}
window.hofOperatorSkins=Object.freeze({list:()=>Object.entries(OPERATOR_SKINS320).map(([id,d])=>({id,name:d.name})),get:operatorSkinId320,set:setOperatorSkin320});
// One parse for the whole match: every operator is a clone with its own skeleton and clips on the shared geometry.
const operatorSource324=new Map();
function operatorContainer324(skin){const file=operatorFile373(OPERATOR_SKINS320[skin],HOF_OPERATOR300);if(operatorSource324.has(file))return operatorSource324.get(file);const job=(async()=>{const url=new URL(file+'?v=327',document.baseURI).href,i=url.lastIndexOf('/')+1,c=await B.SceneLoader.LoadAssetContainerAsync(url.slice(0,i),url.slice(i),scene,undefined,'.glb');
 const clips=new Set(c.animationGroups.map(g=>g.name));if(!['Idle_Gun','Walk','Run','Run_Shoot'].every(n=>clips.has(n))||!c.skeletons?.length){c.dispose();throw Error('HOF operator skin or clips missing');}
 try{optimizeSkin224(c,engine.getCaps());}catch(e){console.warn('Skin optimization fallback',e);}
 // Deaths (tools/operator_v337/death.py), movement (tools/operator_v338/move.py) and the winner's cheer (tools/operator_v368/win.py): animation-only files, moved onto whichever operator model is in use by joint name.
 const joints=new Map(c.transformNodes.map(n=>[n.name,n]));
 for(const d of await Promise.all(['hof_deaths_v337.glb','hof_moves_v393.glb','hof_win_v368.glb'].map(f=>B.SceneLoader.LoadAssetContainerAsync('assets/models/operators/',f,scene,undefined,'.glb').catch(e=>console.warn(f+' unavailable; operators use the plain clips',e))))){
  if(!d)continue;for(const g of d.animationGroups){const own=g.clone(g.name,t=>joints.get(t.name));scene.removeAnimationGroup(own);c.animationGroups.push(own);}d.dispose();}
 return c;})().catch(e=>{operatorSource324.delete(file);throw e;});operatorSource324.set(file,job);return job;}
async function loadOperator(parent,skin=otherSkin373()){
 const c=await operatorContainer324(skin).catch(e=>{console.warn('HOF operator load failed; retrying',e);return operatorContainer324(skin);});
 const copy=c.instantiateModelsToScene(name=>name,false),root=new B.TransformNode('asset',scene);root.parent=parent;for(const n of copy.rootNodes)n.parent=root;
 const nodes=root.getDescendants(false),meshes=nodes.filter(n=>n.getTotalVertices);for(const m of meshes)m.isPickable=false;skinOperator320(meshes,skin);
 return {skin,a:{meshes,transformNodes:nodes.filter(n=>!n.getTotalVertices),skeletons:copy.skeletons,animationGroups:copy.animationGroups},root,swat:true,harbor:false,dispose(){copy.dispose();root.dispose();}};
}
const CAMO_FX=Object.freeze({original:['#ffe8bd','#e4b67b','STANDARD','◆'],relic_crimson:['#ff4a3d','#8f1414','CRIMSON RELIC','✥'],astral:['#a98bff','#3fb8ff','ASTRAL','✦'],relic_phantom:['#c49bff','#5b2fa8','PHANTOM RELIC','✧'],forest_raid:['#a9c97a','#4f6e3c','FOREST RAID','▥'],dune_stripe:['#e8c88e','#a9783e','DUNE','≋'],city_grid:['#cfd6dc','#6f7c88','CITY GRID','▦'],ice_splinter:['#cfefff','#5fa9d6','ICE','❄'],contour:['#d9cfa8','#7d7350','CONTOUR','◎'],carbon_weave:['#9fb3c4','#39434d','CARBON','▩'],noir_marble:['#f2f0ec','#7a7570','NOIR MARBLE','◐'],lapis:['#6f8cff','#1f3fae','LAPIS','◆'],magma_core:['#ff7a2e','#c81f0a','MAGMA CORE','▲'],hellfire:['#ff9a3c','#d8320c','HELLFIRE','▲'],solstice:['#ffc65a','#7fd0f2','SOLSTICE','✻'],circuit:['#3dffd0','#0b8f7a','CIRCUIT','⌁'],oil_slick:['#e07bff','#3fd0c8','OIL SLICK','◈'],cryo:['#8fe8ff','#2a7fd6','CRYO','✻'],gilded:['#ffd76a','#b8861c','GILDED','♛'],onyx_inlay:['#f0c870','#2a2622','ONYX INLAY','◬'],aurora:['#7dffb0','#8a5cff','AURORA','✦'],nexus:['#ff5ad8','#5a3bff','NEXUS','✶'],liquid_prism:['#b98cff','#36d6e0','LIQUID PRISM','✺'],crimson_dragon:['#ff5973','#b92550','CRIMSON','♦'],frost_dragon:['#8bcfff','#a0e9ff','FROST','✳']});
const CAMO_TRACER_PROFILES=Object.freeze({
 original:{glow:'#ffd17b',rim:'#e68b32',alpha:.99,widthBase:.078,widthGrow:.0032,widthMax:.17,speed:206,maxLength:15.5,linger:.17},
 forest_raid:{glow:'#b8e07a',rim:'#5d8a3a',alpha:0.97,widthBase:0.079,widthGrow:0.0032,widthMax:0.17,speed:210,maxLength:15.4,linger:0.16},
 dune_stripe:{glow:'#ffd08a',rim:'#c07a2c',alpha:0.97,widthBase:0.079,widthGrow:0.0032,widthMax:0.17,speed:210,maxLength:15.4,linger:0.16},
 city_grid:{glow:'#e3edf5',rim:'#7d8fa0',alpha:0.97,widthBase:0.079,widthGrow:0.0032,widthMax:0.17,speed:210,maxLength:15.4,linger:0.16},
 ice_splinter:{glow:'#bff0ff',rim:'#3f9fe0',alpha:0.97,widthBase:0.079,widthGrow:0.0032,widthMax:0.17,speed:210,maxLength:15.4,linger:0.16},
 contour:{glow:'#f0e3a6',rim:'#9c8a45',alpha:0.97,widthBase:0.079,widthGrow:0.0032,widthMax:0.17,speed:210,maxLength:15.4,linger:0.16},
 carbon_weave:{glow:'#a8c8e8',rim:'#40566e',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 noir_marble:{glow:'#fbf6ee',rim:'#8f877c',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 lapis:{glow:'#5f7dff',rim:'#2a3fc4',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 magma_core:{glow:'#ff6a1f',rim:'#d0240c',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 hellfire:{glow:'#ff8a2a',rim:'#e0300a',alpha:1,widthBase:.091,widthGrow:.0036,widthMax:.19,speed:212,maxLength:17.0,linger:.2},
 solstice:{glow:'#ffc65a',rim:'#7fd0f2',alpha:1,widthBase:.091,widthGrow:.0036,widthMax:.19,speed:212,maxLength:17.0,linger:.2},
 circuit:{glow:'#2affc8',rim:'#0a9e86',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 oil_slick:{glow:'#e46cff',rim:'#36c9c0',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 cryo:{glow:'#7fe6ff',rim:'#2a86e0',alpha:0.99,widthBase:0.086,widthGrow:0.0034,widthMax:0.182,speed:205,maxLength:16.3,linger:0.18},
 astral:{glow:'#9a7bff',rim:'#36b6ff',alpha:1,widthBase:.091,widthGrow:.0036,widthMax:.19,speed:212,maxLength:17.0,linger:.2},
 relic_crimson:{glow:'#ff3b2e',rim:'#9a0f1a',alpha:1,widthBase:0.09,widthGrow:0.0036,widthMax:0.188,speed:210,maxLength:16.8,linger:0.2},
 relic_phantom:{glow:'#b77dff',rim:'#5a22c2',alpha:0.99,widthBase:0.088,widthGrow:0.0035,widthMax:0.185,speed:208,maxLength:16.6,linger:0.19},
 gilded:{glow:'#ffdc4a',rim:'#d39a12',alpha:1,widthBase:0.091,widthGrow:0.0036,widthMax:0.19,speed:212,maxLength:17.0,linger:0.2},
 onyx_inlay:{glow:'#f6c35a',rim:'#5a4a30',alpha:1,widthBase:0.091,widthGrow:0.0036,widthMax:0.19,speed:212,maxLength:17.0,linger:0.2},
 aurora:{glow:'#6dffa8',rim:'#8f5cff',alpha:1,widthBase:0.091,widthGrow:0.0036,widthMax:0.19,speed:212,maxLength:17.0,linger:0.2},
 nexus:{glow:'#ff4fd2',rim:'#6a3dff',alpha:1,widthBase:0.091,widthGrow:0.0036,widthMax:0.19,speed:212,maxLength:17.0,linger:0.2},
 liquid_prism:{glow:'#b06bff',rim:'#2fd3e6',alpha:1,widthBase:0.091,widthGrow:0.0036,widthMax:0.19,speed:212,maxLength:17.0,linger:0.2},
 crimson_dragon:{glow:'#ff275c',rim:'#bb084a',alpha:.99,widthBase:.089,widthGrow:.0035,widthMax:.185,speed:204,maxLength:16.5,linger:.18},
 frost_dragon:{glow:'#64cfff',rim:'#387ce4',alpha:1,widthBase:.088,widthGrow:.0036,widthMax:.19,speed:216,maxLength:16.9,linger:.19}
});
function fxFor(id){
 const fallback=CAMO_FX[id]||CAMO_FX.original,skin=catalog?.SKINS?.find(s=>s.id===id);
 if(!skin?.hex)return fallback;
 const blend=(a,b,t)=>{const aa=[0,2,4].map(i=>parseInt(a.slice(1).slice(i,i+2),16)),bb=[0,2,4].map(i=>parseInt(b.slice(1).slice(i,i+2),16));return '#'+aa.map((v,i)=>Math.round(v*(1-t)+bb[i]*t).toString(16).padStart(2,'0')).join('');};
 const primary=blend(skin.hex,fallback[0],.22);
 const rim=Array.isArray(skin.rim)&&skin.rim.length===3?'#'+skin.rim.map(v=>Math.round(clamp(v*255,0,255)).toString(16).padStart(2,'0')).join(''):fallback[1];
 return [primary,rim,fallback[2],fallback[3]];
}
function tracerTheme(themeId){
 const fx=fxFor(themeId),preset=CAMO_TRACER_PROFILES[themeId]||CAMO_TRACER_PROFILES.original;
 return {theme:themeId,primary:fx[0],secondary:fx[1],glow:preset.glow||fx[0],rim:preset.rim||fx[1],alpha:preset.alpha??.99,widthBase:preset.widthBase??.078,widthGrow:preset.widthGrow??.0032,widthMax:preset.widthMax??.17,speed:preset.speed??206,maxLength:preset.maxLength??15.5,linger:preset.linger??.17};
}
const tracerPolish=modules['tracer-polish.js'],tracerPool=[],nativeTracerThemes={a5_astral:'astral',hellrider:'hellfire',stg_solstice:'solstice',a5_frost_dragon:'frost_dragon'};let mapElapsed=0,matchXP=0,killFeed=[],killBanner=null;
function activeTracerTheme(camo=config.camo,id=weapon?.id){if($('tracers').value!=='full')return 'original';return camo&&camo!=='original'?camo:nativeTracerThemes[id]||'original';}
// 2.0.1: soft, camera-facing tracer ribbon. One open quad, never a capped cylinder or projectile sphere.
const SHOT_NEAR_DEPTH=1.25;
// 3.8.0: width grows with depth so the streak keeps a constant, thin on-screen thickness at any range.
const TRACER_MAX_WIDTH=1.1,TRACER_GUARD=SHOT_NEAR_DEPTH+.21;let tracerTrailHook=null,vfxLevelOverride=null;
function tracerLimit(){return touchMode?(appliedRender?.q==='low'?32:56):72;}// room for a whole shell of pellets and the next one
function cameraShotRay(){return cam.getForwardRay(1);}
function shotDepth(p,ray){return (p.x-ray.origin.x)*ray.direction.x+(p.y-ray.origin.y)*ray.direction.y+(p.z-ray.origin.z)*ray.direction.z;}
function worldFxVisible(point,ray=cameraShotRay()){return shotDepth(point,ray)>=SHOT_NEAR_DEPTH;}
// pellet: 0 for a bullet, 1.. for the pellets of one shell. They are thin, a little slower and uneven, so the eye sees the cloud leave the barrel.
function addTracer(start,end,camo,npc=false,pellet=0){
 if(vfxSafe||$('tracers').value==='off')return;
 const distance=B.Vector3.Distance(start,end);if(!Number.isFinite(distance)||distance<.22)return;
 const theme=tracerTheme(camo),style=npc?tracerPolish.style(theme.primary,theme.secondary,true,appliedRender?.q||'medium',touchMode):Object.assign(tracerPolish.style(theme.primary,theme.secondary,false,appliedRender?.q||'medium',touchMode),{outerColor:theme.rim,coreColor:theme.glow,alpha:theme.alpha,widthBase:theme.widthBase,widthGrow:theme.widthGrow,widthMax:theme.widthMax,speed:theme.speed,maxLength:theme.maxLength,linger:theme.linger});
 let tr=tracerPool.find(t=>!t.live);
 if(!tr){if(tracerPool.length>=tracerLimit())tr=tracerPool.reduce((a,b)=>a.age>b.age?a:b);else{tr={on:false,smoke:false,vertices:new Float32Array(12),wisp:new Float32Array(12),age:0,live:false,start:vec(0,0,0),direction:vec(0,1,0),position:vec(0,0,0)};tracerPool.push(tr);}}
 tr.start.copyFrom(start);tr.direction.copyFrom(end).subtractInPlace(start).normalize();tr.distance=distance;tr.npc=npc;tr.style=style;
 const vp=modules['vfx-premium.js'],level=npc?0:vp.tier(camo,catalog,vfxLevelOverride),kin=vp.tracer(level,touchMode,npc);
 tr.speed=kin.speed;tr.length=kin.length;tr.widthK=kin.widthK;tr.widthMin=kin.widthMin;tr.guard=TRACER_GUARD;if(pellet){/* in the air for five to eight pictures at any range: long enough to be seen as a cloud of shot */tr.speed=distance/(.05+distance*.004)*(.75+Math.random()*.55);tr.length=pellet<0?15/* the wing guns: long lines that meet at the target */:Math.min(tr.length*.8,distance*.45);tr.widthK*=.8;tr.widthMin=pellet<0?.05:.016;if(!npc)tr.guard=.45;/* thin enough to start at the barrel */}tr.travelTime=distance/tr.speed;tr.linger=pellet?.12:kin.linger;tr.drained=tr.travelTime+tr.length/tr.speed+tr.linger;tr.age=0;tr.live=true;
 tr.level=pellet>3?0:level;tr.theme=camo;tr.emitted=0;tr.lastFront=0;tr.vfxColors=null;tr.energy=kin.energy;tr.burn=(npc?0:vp.element(camo).pattern)+Math.random()*.98;tr.core=vfxRgb(style.coreColor);tr.rim=vfxRgb(style.outerColor);
 // The air it went through: a thin wisp, lit by the place, gone in a third of a second.
 tr.trail=pellet>3?0:hitfx.TRAIL[camo]||0;tr.trailLife=hitfx.TRAIL_LIFE*(npc?.6:1);
 // Full-auto: the next shot takes the place of the last trail, so they never pile up into a white bar.
 if(tr.trail&&!npc)for(const t of tracerPool)if(t.age&&t.live&&t.trail&&!t.npc){t.trailLife=Math.min(t.trailLife,t.age+.09);t.life=Math.max(t.drained,Math.min(t.life,t.travelTime+t.trailLife));}
 tr.smoky=!tr.trail&&pellet<4&&hitfx.tier(appliedRender?.q||'medium',touchMode).wisp;tr.life=Math.max(tr.drained,tr.trail?tr.travelTime+tr.trailLife:tr.smoky?tr.travelTime+WISP_LIFE:0);if(tr.smoky){const k=Math.min(6,distance*.5),l=hitLight344(start.x+tr.direction.x*k,start.y+tr.direction.y*k,start.z+tr.direction.z*k);tr.air=l.sky.map((v,i)=>Math.sqrt(Math.min(1,.30*v+.14*l.sun[i])));}
 tr.on=tr.smoke=false;
}
// Clip a stretch of the flight to the camera near guard, then turn it to face the eye. False: nothing to draw.
function tracerQuad(tr,ray,tail,front,width,out,guard=TRACER_GUARD){
 const d0=shotDepth(tr.start,ray),slope=tr.direction.x*ray.direction.x+tr.direction.y*ray.direction.y+tr.direction.z*ray.direction.z;
 if(Math.abs(slope)<1e-6){if(d0<guard)return false;}
 else if(slope>0)tail=Math.max(tail,(guard-d0)/slope);
 else front=Math.min(front,(guard-d0)/slope);
 const len=front-tail;if(len<.03)return false;
 tr.direction.scaleToRef((front+tail)*.5,tr.position).addInPlace(tr.start);
 // Cross the shot axis with the eye-to-midpoint direction, so there is no end-cap.
 const p=tr.position,dx=tr.direction.x,dy=tr.direction.y,dz=tr.direction.z,ex=ray.origin.x-p.x,ey=ray.origin.y-p.y,ez=ray.origin.z-p.z,sx=dy*ez-dz*ey,sy=dz*ex-dx*ez,sz=dx*ey-dy*ex,sl=Math.hypot(sx,sy,sz);
 if(sl<1e-5)return false;
 const h=len*.5,mid=shotDepth(p,ray);
 // As thick on screen at the tail, which is nearer, as at the head.
 for(let i=0;i<4;i++){const a=i&1?h:-h,b=Math.min(TRACER_MAX_WIDTH,width(mid+a*slope))*(i&2?.5:-.5)/sl;out[i*3]=p.x+dx*a+sx*b;out[i*3+1]=p.y+dy*a+sy*b;out[i*3+2]=p.z+dz*a+sz*b;}
 tr.from=tail;tr.to=front;return true;
}
function advanceTracers(dt,active){
 if(!tracerPool.some(t=>t.live))return;
 const ray=cameraShotRay();
 for(const tr of tracerPool){if(!tr.live)continue;
  tr.age+=dt;tr.on=tr.smoke=false;
  if(!active||tr.age>tr.life){tr.live=false;continue;}
  const seg=tracerPolish.segment(tr.distance,tr.age,tr.speed,tr.length);
  if(tracerTrailHook&&seg.front>tr.lastFront){try{tracerTrailHook(tr,tr.lastFront,seg.front);}catch{tracerTrailHook=null;}}tr.lastFront=seg.front;
  if(tr.smoky){tr.smoke=tracerQuad(tr,ray,0,seg.front,d=>Math.max(.05+tr.age*.30,d*.006),tr.wisp);tr.w0=tr.from;tr.w1=tr.to;}
  if(tr.trail){const u=tr.age/tr.life;tr.smoke=tracerQuad(tr,ray,0,seg.front,d=>Math.max(Math.min(.30,.14+d*.032),d*.012)*(tr.npc?1.1:1)*(1+u*.3),tr.wisp,tr.npc?TRACER_GUARD:.95);tr.w0=tr.from;tr.w1=tr.to;}
  if(tr.age>tr.drained)continue;
  tr.on=tracerQuad(tr,ray,seg.tail,seg.front,d=>Math.max(d*tr.widthK,tr.widthMin),tr.vertices,tr.guard);
  // Full brightness in flight; once the head lands the tail drains into the target and fades quickly.
  const gone=tr.age-tr.travelTime;tr.fade=(tr.npc?.83:(tr.style.alpha??.99))*(gone<=0?1:clamp(1-gone/(tr.drained-tr.travelTime),0,1));
 }
}
const vfx173=modules['vfx173.js'],hitfx=modules['hitfx344.js'],vfxSafe=new URLSearchParams(location.search).get('safe')==='1',WISP_LIFE=.36;let vfxStepClock=0;
// 3.44: every card, streak and wisp is one quad of one mesh, so a busy fight is a single draw call. Bullet marks are a
// second mesh whose buffers change only when a mark is added.
const HF344={cards:[],order:[],mesh:null,mat:null,buf:null,sheet:null,sheetName:'',marks:null,markMat:null,markBuf:null,markAt:0,markCount:0,clock:0,warm:0};// warm: meshes not drawn yet
function hitLight344(x,y,z){return modules['gi326.js'].at(modules['graphics.js']?.MAPID373,x,y,z);}
function hitMesh344(name,quads,vs,fs,attributes,uniforms,samplers){
 const mesh=new B.Mesh(name,scene),buf={position:new Float32Array(quads*12)},index=[];for(const k of attributes.slice(1))buf[k]=new Float32Array(quads*16);
 for(let i=0;i<quads*4;i+=4)index.push(i,i+1,i+2,i+2,i+1,i+3);
 for(const k of attributes)mesh.setVerticesData(k,buf[k],true,k==='position'?3:4);mesh.setIndices(index);
 const mat=new B.ShaderMaterial(name,scene,{vertexSource:vs,fragmentSource:fs},{attributes,uniforms:['viewProjection','eye','time',...uniforms],samplers,needAlphaBlending:true});
 mat.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;mat.backFaceCulling=false;mat.disableDepthWrite=true;mesh.material=mat;
 mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.renderingGroupId=0;mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());/* a part of the indices has none of its own */mesh.setEnabled(false);return {mesh,mat,buf};
}
function hitTexture344(name,wrap=false){const t=new B.Texture('assets/textures/'+name+'.webp',scene);t.wrapU=wrap?B.Texture.WRAP_ADDRESSMODE:B.Texture.CLAMP_ADDRESSMODE;t.wrapV=B.Texture.CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=touchMode?2:8;return t;}
// Built while the match loads and drawn once with nothing in it, so the first shot compiles nothing.
function ensureHitFx344(){
 const H=HF344;if(vfxSafe||!B||!scene)return null;
 if(!H.mesh){
  Object.assign(H,hitMesh344('hits and tracers',hitfx.QUADS,hitfx.VS,hitfx.FS,['position','card','ca','cb'],[],['sheet','streak']));H.mat.setTexture('streak',hitTexture344('trails_v345',true));
  const m=hitMesh344('bullet marks',hitfx.MAX_MARKS,hitfx.MARK_VS,hitfx.MARK_FS,['position','card','ca'],[],['marks']);H.marks=m.mesh;H.markMat=m.mat;H.markBuf=m.buf;m.mesh.alphaIndex=-2;m.mat.setTexture('marks',hitTexture344('marks_v344'));H.warm=2;for(const x of [H.mesh,H.marks])x.onAfterRenderObservable.addOnce(()=>H.warm--);
 }
 const name='hit'+hitfx.tier(appliedRender?.q||'medium',touchMode).sheet+'_v344';
 if(name!==H.sheetName){H.sheet?.dispose();H.sheetName=name;H.sheet=hitTexture344(name);H.mat.setTexture('sheet',H.sheet);}
 return H;
}
function clearHitFx344(){const H=HF344;for(const c of H.cards)c.live=false;H.markAt=H.markCount=0;H.markNew=false;H.mesh?.setEnabled(false);H.marks?.setEnabled(false);}
function addCard344(limit){const C=HF344.cards;let c=C.find(c=>!c.live);if(!c){if(C.length<limit)C.push(c={R:vec(0,0,0),U:vec(0,0,0),P:vec(0,0,0),a:[0,0,0],b:[0,0,0]});else c=C.reduce((a,b)=>a.age/a.life>b.age/b.life?a:b);}c.live=true;c.age=0;return c;}
function hitFx344(point,n,kind,camo='original',hit=null,pellet=0,wait=0,wide=1){
 const H=ensureHitFx344();if(!H||!worldFxVisible(point))return;
 const t=hitfx.tier(appliedRender?.q||'medium',touchMode),eye=cam.globalPosition||cam.position,e=eye.subtract(point),dist=e.length(),character=kind==='character'||kind==='head';if(dist>t.far&&!character)return;e.scaleInPlace(1/dist);
 const front=n.x*e.x+n.y*e.y+n.z*e.z>.62,grow=clamp(dist/16,1,2.4),plain=!camo||camo==='original',L=hitLight344(point.x+n.x*.4,point.y+n.y*.4,point.z+n.z*.4),glow=vfxRgb(hitTintHex(camo)),bday=modules['graphics.js']?.MAP300==='bday';
 // Card axes: across and up in the picture. Seen from the side, up is away from the surface.
 const up=vec(0,1,0),right=vec(0,0,0),side=/_s$/;
 const axes=(v,roll)=>{B.Vector3.CrossToRef(v,e,right);if(right.lengthSquared()<1e-4)right.set(1,0,0);right.normalize();B.Vector3.CrossToRef(e,right,up);if(roll){const c=Math.cos(roll),s=Math.sin(roll),x=right.scale(c).addInPlace(up.scale(s));up.scaleInPlace(c).addInPlace(right.scale(-s));right.copyFrom(x);}};
 // Of the pellets after the first only every second one throws dust; Low has the one big cloud.
 if(!pellet||t.level&&pellet&1)for(const [name,size,time,cover,tone] of hitfx.plan(kind,front,t,pellet)){
  const row=hitfx.ROW[name],[metres,seconds]=hitfx.DRAWN[row],c=addCard344(t.cards),half=metres*size*grow*wide*(.92+Math.random()*.16)*.5,s=side.test(name);
  axes(s?n:B.Vector3.UpReadOnly,s?0:(Math.random()-.5)*.6);c.row=row;c.life=seconds*time;c.cover=cover;c.flip=Math.random()<.5;c.age=-wait;
  c.R.copyFrom(right).scaleInPlace(half);c.U.copyFrom(up).scaleInPlace(half);c.P.copyFrom(point);if(s)c.P.addInPlace(c.U).addInPlace(up.scale(-.03));
  if(row<2){c.wet=0;for(let k=0;k<3;k++){c.a[k]=plain?[1,.46,.11][k]:glow[k];c.b[k]=plain?[1,.50,.16][k]:glow[k];}}
  else{const own=character&&!plain,al=own?glow.map(v=>v*v*.75):hitfx.ALBEDO[tone==='concrete'&&!bday?'asphalt':tone];c.wet=(tone==='blood'?.12:tone==='water'?.55:0)*Math.min(1,.12+L.sky[1]+L.sun[1]);for(let k=0;k<3;k++){c.a[k]=al[k]*(L.sun[k]*.44+(own?.35:0));c.b[k]=al[k]*(L.sky[k]*.46+(own?.25:.012));}}
 }
 // Light thrown on the surface: a soft pool lying on it.
 if(t.glow&&!pellet&&(kind==='metal'||t.rich&&kind==='concrete')&&$('reducedMotion').value!=='on'){
  const c=addCard344(t.cards),r=(kind==='metal'?.5:.62)*grow;B.Vector3.CrossToRef(Math.abs(n.y)>.8?B.Vector3.RightReadOnly:B.Vector3.UpReadOnly,n,c.R);c.R.normalize();B.Vector3.CrossToRef(n,c.R,c.U);c.R.scaleInPlace(r);c.U.scaleInPlace(r);c.P.copyFrom(point).addInPlace(n.scale(.02));
  c.row=hitfx.ROW.glow;c.life=.13;c.age=-wait;c.cover=kind==='metal'?.26:.32;c.flip=false;c.wet=0;for(let k=0;k<3;k++)c.a[k]=c.b[k]=plain?[1,.62,.28][k]:glow[k];
 }
 if(hit&&!character&&kind!=='water')addMark344(point,n,kind,hit,L,t,bday,wait,pellet);
}
// What goes through someone lands on the wall behind them, or on the ground under them; Low only looks at the ground.
let bloodAt420=-9;function blood420(point,n){const H=HF344,t=hitfx.tier(appliedRender?.q||'medium',touchMode),now=H.clock;if(now-bloodAt420<.16&&now>=bloodAt420)return;bloodAt420=now;const dir=vec(-n.x,-n.y-.12,-n.z).normalize();
 const wall=t.level&&scene.pickWithRay(new B.Ray(point,dir,3.4),m=>isWorldPickable(m)&&!m.metadata?.bot);let p,N,half;
 if(wall?.hit){p=wall.pickedPoint;N=wall.getNormal(true);if(!N)return;if(B.Vector3.Dot(N,dir)>0)N.scaleInPlace(-1);half=.24+Math.random()*.16;const o=vfx173.box(p,objects);if(o){half=hitfx.room(o,p,N,half);if(!half)return;}}
 else{const x=point.x+dir.x*(.3+Math.random()*.6),z=point.z+dir.z*(.3+Math.random()*.6);p=vec(x,floorAt(x,z,point.y),z);if(p.y<point.y-2.4||blocked(x,z,p.y+.1,.2,.4))return;N=vec(0,1,0);half=.26+Math.random()*.2;}
 const L=hitLight344(p.x+N.x*.4,p.y+N.y*.4,p.z+N.z*.4),c=[0,1,2].map(k=>Math.sqrt(Math.min(1,[.085,.003,.003][k]*(.05+L.sky[k]*.45+L.sun[k]*.4))));stampMark420(p,N,half,Math.random()*6.283,20+Math.random()*9,c,1,.05);}
// Only where the bullet's box is the surface you see; the rounder props would leave the mark in the air.
function addMark344(p,n,kind,hit,L,t,bday,wait,pellet=0){
 const H=HF344,o=vfx173.box(p,objects),spec=hitfx.MARK[kind]||hitfx.MARK.concrete;if(o?o.kind==='prop'||bday&&o.kind!=='concrete':!/^(dock|quay fence|bday ground)$/.test(hit.pickedMesh?.name||''))return;
 let half=o?hitfx.room(o,p,n,spec[1]):spec[1];
 if(!half)return;
 const roll=kind==='metal'?Math.random()*6.283:kind==='wood'?0:(Math.random()-.5)*.9,al=hitfx.ALBEDO[kind==='metal'?'concrete':kind]||hitfx.ALBEDO.concrete;
 stampMark420(p,n,half,roll,spec[0][Math.floor(Math.random()*spec[0].length)],[0,1,2].map(q=>Math.sqrt(Math.min(1,al[q]*(L.sky[q]*.45+L.sun[q]*.35)))),kind==='metal'&&t.level>=2?(pellet?.55:1):0,wait);/* under .6 the glow is short: a shell must not leave a sheet of orange rings */
}
function stampMark420(p,n,half,roll,pick,rgb,a,wait){const H=HF344,limit=hitfx.tier(appliedRender?.q||'medium',touchMode).marks,i=H.markAt%limit;H.markAt++;H.markCount=Math.min(limit,Math.max(H.markCount,i+1));
 const R=B.Vector3.Cross(Math.abs(n.y)>.8?B.Vector3.RightReadOnly:B.Vector3.UpReadOnly,n).normalize(),U=B.Vector3.Cross(n,R),c=Math.cos(roll)*half,s=Math.sin(roll)*half,b=H.markBuf;
 for(let v=0;v<4;v++){const x=v&1?1:-1,y=v&2?1:-1,j=(i*4+v)*3,k=(i*4+v)*4,rx=x*c-y*s,ry=x*s+y*c;
  b.position[j]=p.x+R.x*rx+U.x*ry+n.x*.004;b.position[j+1]=p.y+R.y*rx+U.y*ry+n.y*.004;b.position[j+2]=p.z+R.z*rx+U.z*ry+n.z*.004;b.card[k]=v&1;b.card[k+1]=v>>1;b.card[k+2]=pick;b.card[k+3]=H.clock+wait;b.ca[k]=rgb[0];b.ca[k+1]=rgb[1];b.ca[k+2]=rgb[2];b.ca[k+3]=a;}
 H.markNew=true;
}
function surface415(point){const wet=graphics?.audioWeather?.().wetness>.16&&audioPuddles.some(p=>Math.abs(point.x-p.x)<p.w&&Math.abs(point.z-p.z)<p.d);return vfx173.classify(point,false,objects,wet,modules['graphics.js']?.WINTER373?'snow':bday416Soil(point.x,point.y));}
// wide: a shell throws one cloud as wide as its pattern.
function addImpact(point,camo,character,hit=null,headshot=false,pellet=0,wide=0){
 if(!point||vfxSafe)return;let n=null;try{n=hit?.getNormal?.(true);}catch{}const eye=cam.position.subtract(point);if(!n)n=eye.normalizeToNew();else if(B.Vector3.Dot(n,eye)<0)n.scaleInPlace(-1);
 try{
  if(character){const bot=hit?.pickedMesh?.metadata?.bot;if(bot)applyBotHitReaction(bot,point,headshot);premiumHit(point,n,camo,bot?(headshot?'head':'enemy'):'bot');hitFx344(point,n,headshot?'head':'character',camo);blood420(point,n);return;}
  const kind=surface415(point);if(kind==='water')n.set(0,1,0);
  // A wall far away is hit when the tracer gets there. An enemy answers at once.
  const wait=pellet||wide?.02+eye.length()*.004:clamp((eye.length()-9)/300,0,.2);
  if(!pellet)setTimeout(premiumHit,wait*1000,point,n,camo,'surface');hitFx344(point,n,kind,camo,hit,pellet,wait,wide||1);
 }catch(error){if(!addImpact.warned){addImpact.warned=true;console.warn('Hit effect unavailable',error);}}
}
// 4.1.5: the rest of a shotgun shell, for the eye only. No rays: each extra pellet lands on the plane the nearest real one hit.
// near: the real pellets, {x,y} inside the circle of radius 1, how far they went and what they hit.
function shellMore415(tip,eye,f,side,up,spread,near,theme,npc=false){
 const t=hitfx.tier(appliedRender?.q||'medium',touchMode),count=npc?t.shell>>1:t.shell,turn=Math.random()*6.283;
 for(let k=0;k<count;k++){const a=turn+k*2.39996+Math.random()*.5,r=.25+1.2*Math.sqrt((k+Math.random())/count),x=Math.cos(a)*r,y=Math.sin(a)*r,d=f.add(side.scale(x*spread/2)).addInPlace(up.scale(y*spread/2)).normalize();
  let q=near[0];for(const o of near)if((o.x-x)**2+(o.y-y)**2<(q.x-x)**2+(q.y-y)**2)q=o;
  let far=q.dist;if(q.n){const s=B.Vector3.Dot(q.p.subtract(eye),q.n)/B.Vector3.Dot(d,q.n);if(s>0&&Math.abs(s-far)<1.5)far=s;}
  const end=eye.add(d.scaleInPlace(far));addTracer(tip,end,theme,npc,9);if(q.n)hitFx344(end,q.n,q.kind??=surface415(q.p),theme,q.hit,k+1,.03+far*.004);}
}
// Fire and smoke in front of the barrel. A step ahead of it, so it is seen round the gun when aiming too.
function shellBlast415(tip,dir,camo,npc,quiet=false,ads=0){
 const H=ensureHitFx344();if(!H)return;const t=hitfx.tier(appliedRender?.q||'medium',touchMode),p=tip.add(dir.scale(npc?.35:1.45)),e=(cam.globalPosition||cam.position).subtract(p),dist=e.length();if(dist>t.far||!worldFxVisible(p))return;e.scaleInPlace(1/dist);
 const L=hitLight344(p.x,p.y,p.z),glow=!camo||camo==='original'?[1,.5,.14]:vfxRgb(hitTintHex(camo)),k=(npc?1.5:1+ads*.7)*(quiet?.55:1),right=B.Vector3.Cross(Math.abs(e.y)>.9?B.Vector3.RightReadOnly:B.Vector3.UpReadOnly,e).normalize(),up=B.Vector3.Cross(e,right),calm=$('reducedMotion').value==='on';
 for(const [row,half,life,cover] of [[hitfx.ROW.wall_f,.40,.55,.42],[hitfx.ROW.spark_f,.46,.20,1],[hitfx.ROW.glow,.52,.09,.85]]){if(calm&&row===hitfx.ROW.glow)continue;
  const c=addCard344(t.cards),a=Math.random()*6.283,w=half*k,s=Math.sin(a)*w,o=Math.cos(a)*w;c.row=row;c.life=life;c.cover=cover*(quiet?.6:1);c.flip=Math.random()<.5;c.age=0;c.wet=0;c.P.copyFrom(p);c.R.copyFrom(right).scaleInPlace(o).addInPlace(up.scale(s));c.U.copyFrom(up).scaleInPlace(o).addInPlace(right.scale(-s));
  for(let i=0;i<3;i++)if(row===hitfx.ROW.wall_f){c.a[i]=.62*(L.sun[i]*.44+glow[i]*.12);c.b[i]=.62*(L.sky[i]*.46+.02);}else c.a[i]=c.b[i]=glow[i];}
}
// Everything alive this frame goes into the one mesh, far to near.
function advanceHitFx344(dt,active){
 const H=HF344;if(!H.mesh)return;H.clock+=dt;const b=H.buf,ray=cameraShotRay(),eye=cam.globalPosition||cam.position;let q=0;
 const quad=(row,z,a,af,c,cw,write)=>{for(let v=0;v<4;v++){const k=(q*4+v)*4;write(v,(q*4+v)*3,k);b.card[k+2]=z;b.card[k+3]=row;b.ca[k]=a[0];b.ca[k+1]=a[1];b.ca[k+2]=a[2];b.ca[k+3]=typeof af==='number'?af:af[v&1];b.cb[k]=c[0];b.cb[k+1]=c[1];b.cb[k+2]=c[2];b.cb[k+3]=cw;}q++;};
 const strip=(src,u0,u1)=>(v,j,k)=>{b.position[j]=src[v*3];b.position[j+1]=src[v*3+1];b.position[j+2]=src[v*3+2];b.card[k]=v&1?u1:u0;b.card[k+1]=v>>1;};
 if(active)for(const t of tracerPool)if(t.live&&t.smoke&&q<hitfx.QUADS){if(t.trail){const on=d=>clamp(1-(t.age-d/t.speed)/t.trailLife,0,1);quad(hitfx.ROW.trail,t.trail,[t.npc?2.7:8,0,0],[on(t.w0),on(t.w1)],[t.w0,t.w1,H.clock%1000*2.5],1-clamp((t.age-t.travelTime)*9,0,1),strip(t.wisp,t.w0,t.w1));continue;}const age=d=>clamp(1-(t.age-d/t.speed)/WISP_LIFE,0,1),heat=Math.exp(-Math.max(0,t.age-t.travelTime)*22)*.42;quad(hitfx.ROW.wisp,0,t.core.map(v=>v*heat),[age(t.w0)*.8,age(t.w1)*.8],t.air,0,strip(t.wisp,t.w0/4,t.w1/4));}
 H.order.length=0;for(const c of H.cards){if(!c.live)continue;c.age+=dt;if(!active||c.age>=c.life){c.live=false;continue;}if(c.age<0)continue;c.depth=shotDepth(c.P,ray);H.order.push(c);}
 H.order.sort((x,y)=>y.depth-x.depth);
 if(H.sheet?.isReady())for(const c of H.order){if(q>=hitfx.QUADS)break;const u=c.age/c.life,near=clamp((c.depth-SHOT_NEAR_DEPTH)/.6,0,1);if(near<=0)continue;
  const fade=near*c.cover*(c.row>9?(1-u)*(1-u):c.row<2?1-u*u*u:1-clamp((u-.35)/.65,0,1)**1.4);
  quad(c.row,hitfx.frame(u),c.a,fade,c.b,c.wet,(v,j,k)=>{const x=v&1?1:-1,y=v&2?1:-1;b.position[j]=c.P.x+c.R.x*x+c.U.x*y;b.position[j+1]=c.P.y+c.R.y*x+c.U.y*y;b.position[j+2]=c.P.z+c.R.z*x+c.U.z*y;b.card[k]=c.flip?1-(v&1):v&1;b.card[k+1]=v>>1;});}
 if(active)for(const t of tracerPool)if(t.live&&t.on&&q<hitfx.QUADS)quad(hitfx.ROW.tracer,t.energy,t.core,t.fade,t.rim,t.burn,strip(t.vertices,0,1));
 if(H.markNew){H.markNew=false;/* one upload a frame, however many pellets land */for(const k in H.markBuf)H.marks.updateVerticesData(k,H.markBuf[k],false,false);H.marks.subMeshes[0].indexCount=H.markCount*6;H.marks.setEnabled(true);}
 if(H.markCount||H.warm>0){H.markMat.setVector3('eye',eye);H.markMat.setFloat('time',H.clock);}
 if(H.warm>0){H.marks.setEnabled(true);if(!q){b.position.fill(0,0,12);q=1;}}
 if(!q){if(H.mesh.isEnabled())H.mesh.setEnabled(false);return;}
 for(const k in b)H.mesh.updateVerticesData(k,b[k],false,false);H.mesh.subMeshes[0].indexCount=q*6;H.mat.setVector3('eye',eye);H.mat.setFloat('time',H.clock%1000);H.mesh.setEnabled(true);
}

// 3.8.0 premium firing VFX runtime. Every trail mote, spark, shard and flash shares one pooled mesh and one
// additive shader: a single draw call, GPU billboarding, no per-particle meshes or textures.
const vfxPremium=modules['vfx-premium.js'],vfxColorCache=new Map();let vfxParticles=null,vfxMist=null,vfxClock=0,fpMuzzle=null;
const VFXP_VERTEX=`precision highp float;
attribute vec3 position;attribute vec4 corner;attribute vec4 pcolor;attribute vec4 pvel;uniform mat4 viewProjection;uniform vec3 eye;
varying vec2 vUV;varying vec4 vColor;varying float vShape;
void main(){
 vec3 toEye=normalize(eye-position);float s=corner.z;float sl=length(pvel.xyz);vec3 p;
 if(sl>0.0001){vec3 axis=pvel.xyz/sl;vec3 side=cross(axis,toEye);float k=length(side);side=k>0.0001?side/k:vec3(1.0,0.0,0.0);p=position+side*corner.x*s+axis*corner.y*(s+sl);}
 else{vec3 right=cross(vec3(0.0,1.0,0.0),toEye);float k=length(right);right=k>0.0001?right/k:vec3(1.0,0.0,0.0);vec3 up=cross(toEye,right);float c=cos(pvel.w),n=sin(pvel.w);
  vec2 r=vec2(corner.x*c-corner.y*n,corner.x*n+corner.y*c);p=position+(right*r.x+up*r.y)*s;}
 vUV=corner.xy;vColor=pcolor;vShape=corner.w;gl_Position=viewProjection*vec4(p,1.0);
}`;
const VFXP_FRAGMENT=`precision mediump float;
varying vec2 vUV;varying vec4 vColor;varying float vShape;
void main(){
 float r=length(vUV),a=0.0,hot=0.0;
 if(vShape<0.5){a=exp(-r*r*4.5);hot=exp(-r*r*22.0);}
 else if(vShape<1.5){float x=abs(vUV.x),y=abs(vUV.y);a=exp(-x*x*7.0)*(1.0-smoothstep(0.55,1.0,y));hot=exp(-x*x*30.0)*(1.0-smoothstep(0.2,0.9,y));}
 else if(vShape<2.5){float d=abs(vUV.x)*1.6+abs(vUV.y);a=1.0-smoothstep(0.55,1.0,d);hot=1.0-smoothstep(0.0,0.45,d);}
 else if(vShape<3.5){float x=abs(vUV.x),y=abs(vUV.y);a=max(exp(-r*r*9.0),max(exp(-x*x*260.0)*(1.0-y),exp(-y*y*260.0)*(1.0-x))*0.9);hot=exp(-r*r*40.0);}
 else if(vShape<4.5){a=exp(-pow((r-0.72)*7.0,2.0))*(1.0-smoothstep(0.92,1.0,r));hot=a*a*0.5;}
 else if(vShape<5.5){float ang=atan(vUV.y,vUV.x);float lobe=0.80+0.12*sin(ang*5.0)+0.08*sin(ang*9.0-1.7);a=(1.0-smoothstep(0.25*lobe,lobe,r))*0.85;float dark=smoothstep(0.0,0.9,r);gl_FragColor=vec4(mix(min(vColor.rgb*1.45+0.08,vec3(1.0)),vColor.rgb*0.62,dark),a*vColor.a);if(gl_FragColor.a<0.004)discard;return;}
 else{float x=abs(vUV.x),y=abs(vUV.y);a=(1.0-smoothstep(0.45,1.0,x))*(1.0-smoothstep(0.6,1.0,y));gl_FragColor=vec4(vColor.rgb,a*vColor.a);if(gl_FragColor.a<0.004)discard;return;}
 a*=vColor.a;if(a<0.004)discard;
 gl_FragColor=vec4(mix(vColor.rgb,vec3(1.0),clamp(hot,0.0,1.0)*0.7),a);
}`;
function vfxRgb(hex){let c=vfxColorCache.get(hex);if(!c){const h=String(hex||'#ffffff').replace('#','');c=[0,2,4].map(i=>(parseInt(h.slice(i,i+2),16)||0)/255);vfxColorCache.set(hex,c);}return c;}
function vfxBudget(){return vfxPremium.budget(appliedRender?.q||'medium',touchMode);}
function makeVfxSystem(name,alphaMode,capScale){
 const b=vfxBudget(),cap=Math.max(24,Math.round(b.cap*capScale)),mesh=new B.Mesh(name,scene),n=cap*4,pos=new Float32Array(n*3),corner=new Float32Array(n*4),color=new Float32Array(n*4),vel=new Float32Array(n*4),idx=new Array(cap*6);
 for(let i=0;i<cap;i++){const v=i*4,o=i*6;idx[o]=v;idx[o+1]=v+1;idx[o+2]=v+2;idx[o+3]=v+2;idx[o+4]=v+1;idx[o+5]=v+3;}
 mesh.setVerticesData(B.VertexBuffer.PositionKind,pos,true,3);mesh.setVerticesData('corner',corner,true,4);mesh.setVerticesData('pcolor',color,true,4);mesh.setVerticesData('pvel',vel,true,4);mesh.setIndices(idx);
 const mat=new B.ShaderMaterial(name,scene,{vertexSource:VFXP_VERTEX,fragmentSource:VFXP_FRAGMENT},{attributes:['position','corner','pcolor','pvel'],uniforms:['viewProjection','eye'],needAlphaBlending:true});
 mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.alphaMode=alphaMode;
 mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=false;mesh.checkCollisions=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.renderingGroupId=0;mesh.setEnabled(false);
 return {mesh,mat,pool:vfxPremium.createPool(cap),pos,corner,color,vel,budget:b};
}
function ensureVfxParticles(){
 if(vfxParticles)return vfxParticles;if(vfxSafe||!B||!scene)return null;
 try{vfxParticles=makeVfxSystem('premium vfx particles',B.Engine.ALPHA_ADD,1);vfxMist=makeVfxSystem('premium vfx impact mist',B.Engine.ALPHA_COMBINE,.5);vfxMist.mesh.alphaIndex=-1;}
 catch(error){console.warn('Premium VFX unavailable',error);vfxParticles=null;vfxMist=null;}
 return vfxParticles;
}
function vfxThemeColors(theme){const t=tracerTheme(theme);return {glow:t.glow,rim:t.rim,hot:tracerPolish.style(t.glow,'#ffffff').coreColor};}
function vfxPickColor(key,cols,i){const hex=key==='alt'?(i&1?cols.rim:cols.glow):cols[key]||cols.glow;return vfxRgb(hex);}
function vfxRand(a){return a[0]+(a[1]-a[0])*Math.random();}
// One burst at a point: a fan around the surface normal (or the given direction), themed by the weapon finish.
function premiumHit(point,normal,theme,kind){try{premiumBurst(point,normal,theme,kind);}catch(error){if(!premiumHit.warned){premiumHit.warned=true;console.warn('Premium hit VFX fallback',error);}}}
function premiumBurst(point,normal,theme,kind='enemy',level=null){
 if(!point||vfxSafe)return;const sys=ensureVfxParticles();if(!sys)return;
 const b=sys.budget,dist=B.Vector3.Distance(cam.globalPosition||cam.position,point),k=vfxPremium.lod(dist,b);if(k<=0)return;
 const lv=level??vfxPremium.tier(theme,catalog,vfxLevelOverride),el=vfxPremium.element(theme),cols=vfxThemeColors(theme);
 let nx=normal?.x||0,ny=normal?.y||0,nz=normal?.z||0;const nl=Math.hypot(nx,ny,nz);if(nl<1e-4){const p=cam.globalPosition||cam.position;nx=p.x-point.x;ny=p.y-point.y;nz=p.z-point.z;}const inv=1/(Math.hypot(nx,ny,nz)||1);nx*=inv;ny*=inv;nz*=inv;
 // Keep the burst a hair in front of the surface, and size it for the screen at range.
 const px=point.x+nx*.03,py=point.y+ny*.03,pz=point.z+nz*.03,grow=clamp(dist/16,1,2.6);
 const character=kind==='enemy'||kind==='head'||kind==='bot';
 const emit=(s,i,x,y,z,dx,dy,dz)=>{const dl=1/(Math.hypot(dx,dy,dz)||1),sp=vfxRand(s.speed),c=vfxPickColor(s.color,cols,i),g=kind==='head'?1.15:kind==='surface'?.42:1;
  sys.pool.emit({x,y,z,vx:dx*dl*sp,vy:dy*dl*sp,vz:dz*dl*sp,life:vfxRand(s.life),s0:s.size[0]*grow*g,s1:s.size[1]*grow*g,r:c[0],g:c[1],b:c[2],a:s.a??1,shape:s.shape,gravity:s.gravity,drag:s.drag,stretch:s.stretch,spin:(Math.random()-.5)*(s.spin||0),rot:Math.random()*6.283,flicker:s.flicker||0});};
 for(const s of vfxPremium.hitPlan(el,lv,kind,b,k*(character?.6:1))){for(let i=0;i<s.count;i++){
  let dx=Math.random()*2-1,dy=Math.random()*2-1,dz=Math.random()*2-1;const cone=s.cone??1;dx=dx*cone+nx;dy=dy*cone+ny+.25;dz=dz*cone+nz;
  emit(s,i,px,py,pz,dx,dy,dz);
 }}
 sys.mesh.setEnabled(true);
}
// Trail motes along the part of a player tracer the head has just crossed.
function premiumTrail(tr,from,to){
 if(tr.npc||!tr.level)return;const sys=ensureVfxParticles();if(!sys)return;const b=sys.budget,density=vfxPremium.LEVEL.trail[tr.level]*b.trail;if(density<=0)return;
 const el=vfxPremium.element(tr.theme),t=el.trail,spacing=t.spacing/density,cols=tr.vfxColors||(tr.vfxColors=vfxThemeColors(tr.theme)),eye=cam.globalPosition||cam.position;
 let s=Math.max(tr.emitted||0,from);if(s<SHOT_NEAR_DEPTH+.4)s=SHOT_NEAR_DEPTH+.4;
 for(let n=0;s<to&&n<6;s+=spacing*(.7+Math.random()*.6),n++){
  const x=tr.start.x+tr.direction.x*s,y=tr.start.y+tr.direction.y*s,z=tr.start.z+tr.direction.z*s,k=vfxPremium.lod(Math.hypot(x-eye.x,y-eye.y,z-eye.z),b);if(k<=0||Math.random()>k)continue;
  const c=vfxPickColor(t.color,cols,n),dr=t.drift,grow=clamp(Math.hypot(x-eye.x,y-eye.y,z-eye.z)/14,1,2.4);
  sys.pool.emit({x,y,z,vx:(Math.random()-.5)*dr+tr.direction.x*dr*.6,vy:(Math.random()-.5)*dr,vz:(Math.random()-.5)*dr+tr.direction.z*dr*.6,life:vfxRand(t.life),s0:t.size[0]*grow,s1:t.size[1]*grow,r:c[0],g:c[1],b:c[2],a:.9,shape:t.shape,gravity:t.gravity,drag:t.drag,stretch:t.stretch,spin:(Math.random()-.5)*(t.spin||0),rot:Math.random()*6.283,flicker:t.flicker});
 }
 tr.emitted=s;sys.mesh.setEnabled(true);
}
if(typeof tracerPool!=='undefined')tracerTrailHook=premiumTrail;
function advanceVfxSystem(sys,dt,active){
 if(!sys)return;if(!active){sys.pool.clear();sys.mesh.setEnabled(false);return;}
 if(!sys.pool.count){if(sys.mesh.isEnabled())sys.mesh.setEnabled(false);return;}
 sys.pool.step(dt);const shown=sys.pool.write(sys.pos,sys.corner,sys.color,sys.vel,cameraShotRay(),SHOT_NEAR_DEPTH,vfxClock);
 const m=sys.mesh;m.updateVerticesData(B.VertexBuffer.PositionKind,sys.pos,false,false);m.updateVerticesData('corner',sys.corner,false,false);m.updateVerticesData('pcolor',sys.color,false,false);m.updateVerticesData('pvel',sys.vel,false,false);
 sys.mat.setVector3('eye',cam.globalPosition||cam.position);m.setEnabled(shown>0||sys.pool.count>0);
}
function advancePremiumVfx(dt,active){vfxClock+=dt;advanceFpMuzzle(dt,active);advanceVfxSystem(vfxMist,dt,active);advanceVfxSystem(vfxParticles,dt,active);}
// First-person muzzle flash: a procedural star in the viewmodel's own projection, sized from the weapon class,
// shrunk and dimmed while aiming so the sight stays clear, and gone in about three frames.
const FPM_VERTEX=`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUV;void main(){vUV=uv*2.0-1.0;gl_Position=worldViewProjection*vec4(position,1.0);}`;
const FPM_FRAGMENT=`precision mediump float;varying vec2 vUV;uniform vec3 tint;uniform float fade;uniform float petals;uniform float seed;
void main(){
 float r=length(vUV),ang=atan(vUV.y,vUV.x);
 float spokes=pow(abs(cos(ang*petals*0.5+seed)),10.0);
 float jag=0.75+0.25*sin(ang*petals*2.0+seed*3.0);
 float star=spokes*(1.0-smoothstep(0.08,0.95*jag,r));
 float body=exp(-r*r*7.0),core=exp(-r*r*38.0);
 float a=clamp(body*0.75+star*0.85+core,0.0,1.0)*fade*(1.0-smoothstep(0.9,1.0,r));
 if(a<0.004)discard;
 gl_FragColor=vec4(mix(tint,vec3(1.0,0.97,0.9),clamp(core*1.4+body*0.25,0.0,1.0)),a);
}`;
function ensureFpMuzzle(){
 if(fpMuzzle)return fpMuzzle;if(vfxSafe||!viewProjection)return null;
 try{const mesh=B.MeshBuilder.CreatePlane('premium muzzle flash',{size:1,sideOrientation:B.Mesh.DOUBLESIDE},scene);mesh.parent=viewProjection;mesh.isPickable=false;mesh.receiveShadows=false;mesh.renderingGroupId=1;
  const mat=new B.ShaderMaterial('premium muzzle',scene,{vertexSource:FPM_VERTEX,fragmentSource:FPM_FRAGMENT},{attributes:['position','uv'],uniforms:['worldViewProjection','tint','fade','petals','seed'],needAlphaBlending:true});
  mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.alphaMode=B.Engine.ALPHA_ADD;mat.setFloat('fade',0);mesh.material=mat;mesh.setEnabled(false);
  fpMuzzle={mesh,mat,age:1,life:.05,size:.07,inverse:new B.Matrix(),local:vec(0,0,0)};}catch(error){console.warn('Muzzle flash unavailable',error);fpMuzzle=null;}
 return fpMuzzle;
}
function premiumMuzzle(worldTip,theme){
 if(vfxSafe||!worldTip||!vfxBudget().muzzle)return;const f=ensureFpMuzzle();if(!f)return;
 const lv=vfxPremium.tier(theme,catalog,vfxLevelOverride),el=vfxPremium.element(theme),m=vfxPremium.muzzle(weapon?.cat,lv,!!stats?.silenced,motion?.ads||0,el),cols=vfxThemeColors(theme);
 viewProjection.computeWorldMatrix(true);viewProjection.getWorldMatrix().invertToRef(f.inverse);B.Vector3.TransformCoordinatesToRef(worldTip,f.inverse,f.local);f.local.z+=m.size*.55;
 const warm=vfxRgb('#ffb85c'),th=vfxRgb(cols.glow),t=m.theme;
 f.mat.setColor3('tint',new B.Color3(warm[0]+(th[0]-warm[0])*t,warm[1]+(th[1]-warm[1])*t,warm[2]+(th[2]-warm[2])*t));f.mat.setFloat('petals',m.petals);f.mat.setFloat('seed',Math.random()*6.283);
 f.mesh.position.copyFrom(f.local);f.mesh.rotation.z=Math.random()*6.283;f.size=m.size;f.alpha=m.alpha;f.life=m.life;f.age=0;f.mesh.scaling.set(m.size,m.size,1);f.mat.setFloat('fade',m.alpha);f.mesh.setEnabled(true);
}
function advanceFpMuzzle(dt,active){const f=fpMuzzle;if(!f||!f.mesh.isEnabled())return;f.age+=dt;if(!active||f.age>=f.life){f.mesh.setEnabled(false);f.mat.setFloat('fade',0);return;}const u=f.age/f.life,s=f.size*(1+.35*u);f.mesh.scaling.set(s,s*(.85+.3*Math.random()),1);f.mat.setFloat('fade',f.alpha*(1-u)*(1-u));}
if(typeof window!=='undefined')window.hofWeaponVfx=Object.freeze({level:()=>vfxLevelOverride,setLevel:v=>{vfxLevelOverride=v==null||v===''?null:Math.max(0,Math.min(4,Math.round(+v)));return vfxLevelOverride;},tierOf:id=>vfxPremium.tier(id,catalog,vfxLevelOverride),stats:()=>({particles:vfxParticles?.pool.count||0,cap:vfxParticles?.pool.cap||0,tracers:tracerPool.filter(t=>t.live).length})});

// With a camo, hits take its colour, brightened.
function hitTintHex(theme){return hitBright((fxFor(theme)||[])[0]);}
function hitBright(hex){const h=/^#[0-9a-f]{6}$/i.test(hex||'')?hex:'#ffffff',c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)||0),m=Math.max(1,...c),k=Math.min(1.6,235/m);return '#'+c.map(v=>Math.round(clamp(v*k,0,255)).toString(16).padStart(2,'0')).join('');}
// Match-only presentation, driven by actual elimination events. No extra render passes.
const callsigns=['Ranger-7','Echo-3','Ghost-2','ViperActual','CrimsonWolf','Dagger-9'];
const playerCallsign={name:'YOU',team:'blue'};
function hudNode(tag,cls,value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;}
function killGlyph(head=false){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 64 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(ns,'path');path.setAttribute('fill','currentColor');path.setAttribute('d',head?'M30 3h4v5h-4z M30 16h4v5h-4z M23 10h5v4h-5z M36 10h5v4h-5z M32 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z':'M3 9h12l5-4h15l3 3h17v2h7v2H39l-4 3h-5l-2 7h-6l1-8h-5l-5 4H3l2-5z');svg.append(path);return svg;}
function weaponIconPath(id){return 'assets/ui/weapon_icons400/'+id+'.png';}
// 2.1.2: HUD-only kill medals, actual event data and camo palette.
function killTheme(w,camo='original'){const theme=camo==='original'?(nativeTracerThemes[w?.id]||'original'):camo;const colors=theme==='original'?['#79d9cb','#237b8b','STANDARD']:fxFor(theme);return {theme,primary:colors[0],secondary:colors[1],label:catalog?.SKINS?.find(s=>s.id===theme)?.name||colors[2]};}
function killWeaponImage(img,w){img.onerror=null;img.removeAttribute('src');img.hidden=!w?.id;if(!w?.id)return;img.alt=w.name||'';let retried=false;img.onerror=()=>{if(!retried&&w.img){retried=true;img.src=w.img;}else{img.hidden=true;img.onerror=null;}};img.src=weaponIconPath(w.id);}
// Kill feed lines of their own. A5 ASTRAL (tools/astral_v349/feed.jpg): emblem, name, the gun in its rings, skull, A5_ASTRAL > name.
// HELLRIDER (tools/hellrider_v369/feed.jpg): emblem, name, gun, skull > name.
// The level of someone's gun: ours, the one another player sent, or the full gun for a bot.
const up359=(a,id)=>a===playerCallsign?level359[id]:a.net&&!a.net.bot?a.net.up||1:3;
function ownKillRow349(row,from,w,to){const hell=w.id==='hellrider',kind=hell?'hell':w.id==='stg_solstice'?'solstice':'astral';row.classList.add('kf-astral','kf-'+kind);const gun=hudNode('img','kfa-gun');gun.src='assets/ui/killfeed/'+kind+'_gun.webp';gun.alt=w.name;row.append(hudNode('i','kfa-mark'),from,gun,hudNode('i','kfa-skull'));if(!hell)row.append(hudNode('span','kfa-weapon',w.name.replace(/ /g,'_')));row.append(hudNode('b','kfa-to','>'),to);}
// 3.56: kill streaks. Everyone's kills since their last death are counted here, the one place every kill passes, online too
// (someone who joins late counts from then on). The words are the game's own, in the player's language.
// In a mode with `perks:true` in MATCH_MODES (Streak Rush) each step also gives the player a
// perk that lasts until death: [kills, word, word, perk, name, name, what it does, what it does, icon].
// HOF net keeps the one that touches what the host owns (grenades) at the same step.
const STREAKS356=[
 [3,'ON FIRE','مولّعها','hands','SWIFT HANDS','إيد خفيفة','RELOAD & SWAP FASTER','ريلود وتبديل أسرع','M13 2 5 13.5h5.5L9.5 22 19 9.8h-6z'],
 [5,'UNSTOPPABLE','وحش الساحة','radar','RADAR','رادار','ENEMIES ON THE MAP','الأعداء باينين ع الماب','M12 3a9 9 0 1 0 9 9h-2.4A6.6 6.6 0 1 1 12 5.4zM12 8a4 4 0 1 0 4 4h-2.3A1.7 1.7 0 1 1 12 10.3zM18.5 3.8l1.7 1.7-6.7 6.7-1.7-1.7z'],
 [7,'NIGHTMARE','كابوس الخصم','loaded','FULL MAGAZINE','خزنة مليانة','EVERY KILL REFILLS YOUR GUN','كل قتلة تملا سلاحك','M8 2h9v13l-3 7H6l2-7zM10.5 5v2h4V5zm0 4v2h4V9z'],
 [10,'LEGEND','أسطورة','runner','RUNNER','عدّاء','NON-STOP TAC SPRINT','جري سريع من غير تعب','M4 4h4l7 8-7 8H4l7-8zM12 4h4l7 8-7 8h-4l7-8z'],
 [15,'HALL OF FAME','قاعة المشاهير','resupply','RESUPPLY','تموين','A GRENADE EVERY KILL','قنبلة مع كل قتلة','M10 2h6l4 5-1.6 1.2L15.5 5H14v2.3a7.4 7.4 0 1 1-4 0z']];const HUD_AR356={'KILL CONFIRMED':'قتلة مؤكدة','HEADSHOT':'في الراس','KILLED BY':'قتلك','RESPAWNING':'راجع حالاً','YOUR OWN GRENADE':'قنبلتك','ROCKET FIRE':'صاروخ'};
const arabic356=()=>document.body.classList.contains('nx-ar'),say356=t=>arabic356()&&HUD_AR356[t]||t;
const hasPerk356=id=>!!matchRules.perks&&(playerCallsign.streak356||0)>=STREAKS356.find(t=>t[3]===id)[0];
let streak356={best:0,ended:0,word:'',perk:null};
// The word for exactly this many kills in a row; past the last one, every fifth kill says it again.
function streakWord356(n){const t=STREAKS356.find(t=>t[0]===n)||(n>15&&n%5===0?STREAKS356.at(-1):null);return t?t[arabic356()?2:1]:'';}
function countStreak356(attacker,victim){
 const ended=victim.streak356||0;victim.streak356=0;if(attacker&&attacker!==victim)attacker.streak356=(attacker.streak356||0)+1;
 if(victim===playerCallsign||attacker===playerCallsign){streak356.ended=ended>2?ended:0;streak356.best=Math.max(streak356.best,playerCallsign.streak356||0);showStreak356();}
 if(attacker===playerCallsign&&victim!==attacker){earn357(attacker.streak356);if(hasPerk356('loaded'))ammo=stats.mag;if(hasPerk356('resupply'))frags342.left=Math.min(frag342.PER_LIFE,frags342.left+1);}
}
function showPerks356(n){const host=$('perks356'),got=STREAKS356.filter(t=>matchRules.perks&&n>=t[0]);while(host.children.length>got.length)host.lastChild.remove();
 for(const t of got.slice(host.children.length)){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('role','img');svg.setAttribute('aria-label',t[arabic356()?5:4]);path.setAttribute('d',t[8]);svg.append(path);host.append(svg);popStreak356(svg);}}
function popStreak356(el){if($('reducedMotion').value!=='on'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate?.([{transform:'scale(1.5)'},{}],{duration:280,easing:'cubic-bezier(.2,1.5,.4,1)'});}
function showStreak356(){const n=playerCallsign.streak356||0,el=$('streak356');showPerks356(n);el.hidden=n<2;if(n<2)return;el.textContent='×'+n;el.classList.toggle('hot',n>2);popStreak356(el);}
function addKillFeed(attacker,victim,head=false,frag=false){if(victim)countStreak356(attacker,victim);if(!attacker||!victim)return;const row=hudNode('div','kf-row');row.dataset.team=attacker.team;const name=p=>hudNode('span','kf-name '+(p.team==='blue'?'kf-blue':'kf-red')+(p===playerCallsign?' kf-me':''),p.name);const displayed=frag?bangWeapon357(frag):attacker===playerCallsign?weapon:attacker.botWeapon,camoId=frag?'original':activeTracerTheme(attacker===playerCallsign?config.camo:attacker.camo||'original',displayed?.id||''),skinned=!!npcSkin233(camoId);const palette=killTheme(displayed,camoId);const line=level359[displayed?.id]&&up359(attacker,displayed.id)>2;if(line)ownKillRow349(row,name(attacker===playerCallsign?{...attacker,name:playerProfile241.name}:attacker),displayed,name(victim));else{row.style.setProperty('--kf-accent',skinned||attacker===playerCallsign?palette.primary:attacker.team==='red'?'#ff716b':'#79d9cb');let glyph=killGlyph(false);if(displayed?.id){glyph=hudNode('img','kf-weapon');glyph.src=weaponIconPath(displayed.id);glyph.alt=displayed.name;let retried=false;glyph.onerror=()=>{if(!retried&&displayed.img){retried=true;glyph.src=displayed.img;}else glyph.replaceWith(killGlyph(false));};}row.append(name(attacker),glyph,name(victim));if(skinned){row.classList.add('kf-skin');row.style.setProperty('--kf-accent2',palette.secondary);row.dataset.tier=catalog.SKINS.find(k=>k.id===camoId)?.tier||'standard';row.append(hudNode('span','kf-camo',palette.label));}}const run=attacker===victim?0:attacker.streak356;if(run>2){const word=line?'':streakWord356(run);row.classList.add('kf-run');row.querySelector('.kf-name').after(hudNode('b','kf-x','×'+run));if(word)row.append(hudNode('span','kf-word',word));}if(head){row.classList.add('kf-head');row.title='Headshot';}const host=$('feed');host.prepend(row);if(attacker!==victim)attacker.tally368=(attacker.tally368||0)+1;tape368.kill={at:tape368.clock,by:attacker,who:victim,head,frag,row};killFeed.unshift({row,ttl:4.2});while(killFeed.length>3)killFeed.pop().row.remove();}
function presentKillBanner({mode,head=false,opponent,w,palette,xp=0}){const el=$('killMessage');el.dataset.mode=mode;el.dataset.camo=palette.theme;el.dataset.head=String(head);el.dataset.weapon=level359[w?.id]<3?'':w?.id||'';el.style.setProperty('--elim-camo',palette.primary);el.style.setProperty('--elim-secondary',palette.secondary);const run=playerCallsign.streak356||0,ar=arabic356();const keep=mode!=='death'&&killBanner>1;/* a second kill right after keeps the word and the perk up */streak356.word=mode==='death'?'':streakWord356(run)||(keep?streak356.word:'');streak356.perk=mode==='death'?null:earned357(run)||(matchRules.perks&&STREAKS356.find(t=>t[0]===run))||(keep?streak356.perk:null);el.dataset.streak=streak356.word?'on':'';el.querySelector('.elim-title').textContent=streak356.word||say356(mode==='death'?'KILLED BY':head?'HEADSHOT':'KILL CONFIRMED');el.querySelector('.elim-sub').textContent=say356(opponent?.name||'ENEMY');const kcSkin=mode!=='death'&&palette.theme&&palette.theme!=='original'?catalog?.SKINS?.find(x=>x.id===palette.theme):null,kcUrl=u=>{try{return 'url("'+new URL(u,document.baseURI).href+'")';}catch{return 'none';}};el.dataset.skin=mode==='death'?'death':kcSkin?'camo':'plain';el.style.setProperty('--elim-tex',kcSkin?.file?kcUrl(kcSkin.file):'none');el.style.setProperty('--elim-glow',kcSkin?hitBright(palette.primary):'#ffffff');let kcGun=el.querySelector('.kc-gun');if(!kcGun){kcGun=document.createElement('div');kcGun.className='kc-gun';kcGun.setAttribute('aria-hidden','true');kcGun.append(document.createElement('i'),document.createElement('b'));el.prepend(kcGun);}kcGun.hidden=!w?.id;kcGun.style.setProperty('--kc-icon',w?.id?kcUrl(weaponIconPath(w.id)):'none');el.querySelector('.elim-theme').textContent=(w?.name||'')+(kcSkin&&!level359[w?.id]?' · '+(kcSkin.name||palette.label||'').toUpperCase():'');const ended=streak356.ended;el.querySelector('.elim-xp').textContent=mode==='death'?ended?ar?`سلسلتك وقفت عند ${ended}`:`YOUR STREAK ENDED AT ${ended}`:'':'+'+xp+' XP';el.querySelector('.elim-count').textContent=mode==='death'?say356('RESPAWNING'):ended?ar?`وقّفت سلسلة ${ended}`:`ENDED A STREAK OF ${ended}`:run>2?ar?`${run} ورا بعض`:`${run} IN A ROW`:ar?`قتلاتك: ${kills}`:kills+' ELIM'+(kills===1?'':'S');const perk=streak356.perk;el.dataset.perk=perk?'on':'';if(perk){el.querySelector('.elim-xp').textContent=perk[ar?5:4];el.querySelector('.elim-count').textContent=perk[ar?7:6];}killWeaponImage(el.querySelector('.elim-weapon'),w);el.hidden=false;el.style.opacity='1';el.classList.remove('elim-enter');void el.offsetWidth;el.classList.add('elim-enter');killBanner=mode==='death'?2.3:streak356.word?2.4:1.85;}
let heads329=0,coins329=0;function showCamoKill(head,victim,frag=false){const xp=head?125:100;matchXP+=xp;if(head)heads329++;presentKillBanner({mode:'kill',head,opponent:victim,w:frag?bangWeapon357(frag):weapon,palette:frag?killTheme(bangWeapon357(frag)):killTheme(weapon,config.camo),xp});}
function showDeathBanner(attacker,frag){const w=frag?attacker===playerCallsign?{id:'frag',name:''}:bangWeapon357(frag):attacker?.botWeapon;presentKillBanner({mode:'death',opponent:attacker===playerCallsign?{name:frag==='rocket'?'ROCKET FIRE':'YOUR OWN GRENADE'}:attacker,w,palette:{theme:'death',primary:'#ff535b',secondary:'#8f1729'}});}
function advanceKillUI(dt){for(let i=killFeed.length-1;i>=0;i--){const e=killFeed[i];e.ttl-=dt;if(e.ttl<=0){e.row.remove();killFeed.splice(i,1);}else if(e.ttl<.25)e.row.style.opacity=String(e.ttl/.25);}if(killBanner!==null){killBanner-=dt;if(killBanner<=0){$('killMessage').hidden=true;killBanner=null;}else if(killBanner<.25)$('killMessage').style.opacity=String(killBanner/.25);}}
function resetKillUI(){window.hofWallet?.begin?.();for(const p of [playerCallsign,...bots])p.streak356=p.tally368=p.rung=0;clearTape368();streak356={best:0,ended:0,word:'',perk:null};showStreak356();killFeed=[];killBanner=null;matchXP=heads329=coins329=0;$('feed').replaceChildren();$('killMessage').hidden=true;$('killMessage').style.opacity='1';clearSupport357();clearAir419();openMap419(false);}
// v419: the map is a picture of the real one from straight above (tools/maps_v419), 108 m a side with north up. The round one follows
// the player and turns with them; a tap on it or M opens the whole map, north up, while the match goes on.
const MAP419={side:108,open:false,img:null};
function mapImage419(){if(!MAP419.img){const i=MAP419.img=new Image();i.src=`assets/ui/maps419/${modules['graphics.js'].MAPID373}.webp`;}return MAP419.img;}
function drawTacticalMap(dt){mapElapsed+=dt;if(mapElapsed<(appliedRender?.q==='low'?.09:.032)||!playing||air419.me&&!MAP419.open)return;mapElapsed=0;
 const big=MAP419.open;if(!big){paintMap419($('tacticalMap'),cam.position.x,cam.position.z,.046,yaw,true);return;}
 paintMap419($('mapBig'),0,0,modules['graphics.js'].MAP300==='bday'?.0122:.0118,0,false);}
// x, z: the middle; zoom: widths of the canvas a metre takes; turn: how far the picture is turned.
function paintMap419(cvs,mx,mz,zoom,turn,round){const c=cvs.getContext('2d');if(!c)return;const W=cvs.width,k=W*zoom,u=W/(round?208:640),img=mapImage419(),cos=Math.cos(turn),sin=Math.sin(turn),at=(x,z)=>{const a=(x-mx)*k,b=(z-mz)*k;return [W/2+a*cos-b*sin,W/2+a*sin+b*cos];};
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,W);c.save();c.beginPath();if(round)c.arc(W/2,W/2,W/2-2*u,0,7);else c.rect(0,0,W,W);c.clip();c.fillStyle='#0e1418';c.fillRect(0,0,W,W);
 if(img.complete&&img.naturalWidth){const [x,y]=at(0,0),S=MAP419.side*k;c.save();c.translate(x,y);c.rotate(turn);c.drawImage(img,-S/2,-S/2,S,S);c.restore();}
 if(modules['graphics.js'].MAP300==='bday'){c.beginPath();for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])c.lineTo(...at(i*playerHalf235[0],j*playerHalf235[1]));c.closePath();c.strokeStyle='#ffd76a30';c.lineWidth=9*u;c.stroke();c.strokeStyle='#ffd76acc';c.lineWidth=2*u;c.stroke();}
 const lim=W/2-11*u,edge=p=>{const a=p[0]-W/2,b=p[1]-W/2,d=Math.hypot(a,b);return round&&d>lim?[W/2+a*lim/d,W/2+b*lim/d,true]:p;};
 if(matchRules.zones)zone394.list.forEach((z,i)=>{const rgb=ZONE_RGB394[look394(z)].map(v=>Math.round(v*255)).join(),p=at(z.p[0],z.p[1]);c.beginPath();c.arc(p[0],p[1],ZONE394.r*k,0,7);c.fillStyle=`rgba(${rgb},.35)`;c.fill();c.strokeStyle=`rgb(${rgb})`;c.lineWidth=2*u;c.stroke();const q=edge(p);c.font=`700 ${17*u}px "HOF Tactical",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=4*u;c.strokeStyle='#000b';c.strokeText('ABC'[i],q[0],q[1]);c.fillStyle='#fff';c.fillText('ABC'[i],q[0],q[1]);});
 const radar=support357.radar>0||hasPerk356('radar');for(const b of bots){if(b.dead>0)continue;const p=b.root.position,foe=b.team==='red';if(foe&&!radar&&(respawn>0||air419.me||Math.hypot(p.x-cam.position.x,p.z-cam.position.z)>20||!clearLine(cam.position.x,cam.position.z,p.x,p.z)))continue;const q=edge(at(p.x,p.z));if(q[2]&&foe)continue;c.beginPath();c.arc(q[0],q[1],(q[2]?4:5.5)*u,0,7);c.fillStyle=foe?'#ff5a48':'#6cc4ff';c.fill();c.lineWidth=1.5*u;c.strokeStyle='#000c';c.stroke();}
 const me=at(cam.position.x,cam.position.z);c.save();c.translate(me[0],me[1]);c.rotate(turn-yaw);const g=c.createRadialGradient(0,0,0,0,0,58*u);g.addColorStop(0,'rgba(255,255,255,.34)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,58*u,-Math.PI/2-.55,-Math.PI/2+.55);c.fill();
 c.beginPath();c.moveTo(0,-11*u);c.lineTo(8*u,9*u);c.lineTo(0,4.5*u);c.lineTo(-8*u,9*u);c.closePath();c.fillStyle='#ffd76a';c.fill();c.lineWidth=2*u;c.lineJoin='round';c.strokeStyle='#000d';c.stroke();c.restore();c.restore();
 if(round){c.beginPath();c.arc(W/2,W/2,W/2-2*u,0,7);c.lineWidth=3*u;c.strokeStyle='#e2be6c';c.stroke();const n=W/2-11*u,x=W/2+Math.sin(turn)*n,y=W/2-Math.cos(turn)*n;c.font=`700 ${16*u}px "HOF Tactical",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=4*u;c.strokeStyle='#000c';c.strokeText('N',x,y);c.fillStyle='#fff';c.fillText('N',x,y);}}
function openMap419(on){if(on===MAP419.open||on&&(!active()||air419.film))return;MAP419.open=on;mapElapsed=1;$('mapSheet').hidden=!on;}
function teamAppearance(b){const color=b.team==='blue'?new B.Color3(.13,.42,.76):new B.Color3(.72,.16,.12),cache=new Map();for(const m of b.a.a.meshes){if(!m.getTotalVertices?.()||!m.material)continue;const recolor=src=>{if(!src||!/operator_team_patch/i.test(src.name||''))return src;if(cache.has(src))return cache.get(src);const mat=src.clone('team patch '+b.team);if(!mat)return src;if('albedoColor'in mat)mat.albedoColor=color.clone();else mat.diffuseColor=color.clone();mat.emissiveColor=color.scale(.075);cache.set(src,mat);return mat;};if(m.material.subMaterials){const multi=new B.MultiMaterial('team materials',scene);multi.subMaterials=m.material.subMaterials.map(recolor);m.material=multi;}else m.material=recolor(m.material);}const marker=B.MeshBuilder.CreatePlane('team badge',{width:.12,height:.045},scene);marker.parent=b.root;marker.position.y=b.a.harbor?1.89:b.a.swat?2.0:2.05;marker.billboardMode=B.Mesh.BILLBOARDMODE_ALL;marker.isPickable=false;const mat=new B.StandardMaterial('team badge '+b.team,scene);mat.disableLighting=true;mat.emissiveColor=color.scale(1.2);mat.backFaceCulling=false;marker.material=mat;b.marker=marker;}
// One operator goes, the others stay: their contact shadow and muzzle flash share a material that must outlive it.
function disposeActor337(root,a){try{a?.dispose?.();}catch{}for(const m of root.getChildMeshes())if(m.material&&(m.material===blobMaterial||m.material===botFlashMat))m.material=null;try{root.dispose(false,true);}catch{}}
let blobMaterial=null;function operatorBlobMaterial(){if(!blobMaterial){blobMaterial=new B.StandardMaterial('operator contact',scene);blobMaterial.diffuseTexture=new B.Texture('assets/textures/alpha128/blob.png',scene);blobMaterial.diffuseTexture.hasAlpha=true;blobMaterial.useAlphaFromDiffuseTexture=true;blobMaterial.disableLighting=true;blobMaterial.disableDepthWrite=true;blobMaterial.emissiveColor=B.Color3.Black();blobMaterial.alpha=.55;}return blobMaterial;}
const botAI=modules['bot-ai.js'];
let botFlashMat=null;
// Every bot carries a gun of its own: the weapon's far-view model (`lod`, light enough to load per operator), or a light gun in
// its place where a model has none. Plain, no camo: up to nine painted guns cost weak phones a shader and a texture each.
const BOT_KITS233=['ak47','vector','scarl','mp5','aug','m16','p90','honey_badger','m249','uzi','m16gl','mp40'].map(weapon=>({weapon,camo:'original'}));
// Seen from a distance, so phones and the low preset read the half-size sheet (a quarter of the memory per camo).
function npcSkin233(id){const k=id&&id!=='original'?catalog?.SKINS?.find(s=>s.id===id&&s.look&&s.file):null;return k&&(touchMode||appliedRender?.q==='low')?{...k,file:k.file.replace('/camos370/','/camos370/lo/')}:k||null;}
function paintNpcWeapon233(b,camoId){
 const g=b.gear;if(!g?.base)return;
 for(const [m,orig] of g.painted||[])m.material=orig;for(const mat of g.paintMats||[])mat.dispose?.();g.painted=[];g.paintMats=[];g.paint=null;
 const won=npcSkin233(camoId),skin=won||(!lowTier309&&b.botWeapon?.paint?{...b.botWeapon.paint,native:true}:null);b.camo=won?won.id:'original';if(!skin)return;
 const st=modules['weapon-finish370.js'].createCamo(B,scene,g.holder,skin,{safe:lowTier309||hofPolishSafe,quality:lowTier309?'low':'high'});if(!st)return;g.paint=st;st.still=$('reducedMotion').value==='on';if(up359(b,b.botWeapon?.id)<2&&(!won||won.id==='astral'))st.motion='off';
 const clones=new Map();
 for(const m of g.base.a.meshes){const mat=m.material;if(!mat||!m.getTotalVertices?.())continue;if(/glass|lens|reticle|flash|tracer|glow|emitter/i.test((m.name||'')+' '+(mat.name||''))||(typeof mat.alpha==='number'&&mat.alpha<.99)||mat.metadata?.camoExclude||m.metadata?.camoExclude)continue;
  let c=clones.get(mat);if(!c){c=mat.clone((mat.name||'operator weapon')+' camo');if(!c)continue;g.paintMats.push(c,...(c.getActiveTextures?.()||[]).filter(t=>!t.isRenderTarget));st.attach(c);clones.set(mat,c);}g.painted.push([m,mat]);m.material=c;}
}
async function equipBot(b,i,kit){
 const profile=botAI.profiles[i%3],want=kit?catalog.WEAPONS.find(x=>x.id===kit.weapon):null,w=want||catalog.WEAPONS.find(x=>x.id===profile.id)||catalog.WEAPONS[0];b.botWeapon=w;b.personality=profile;
 const holder=new B.TransformNode('NPC equipment '+i,scene);holder.parent=b.root;let base=null;
 try{base=await assetWithTimeout('assets/models/weapons/'+weaponFile370(w,up359(b,w.id),true),holder,9000);const f=catalog.WEAPON_GLB_FIT[w.id];if(f){base.root.position.set(...f.pos);base.root.scaling.setAll(f.scale);base.root.rotation.y=f.rotY||0;}for(const m of base.a.meshes){m.renderingGroupId=0;m.isPickable=false;}}catch(err){console.warn('NPC asset unavailable; generic visual fallback',err);const mat=new B.StandardMaterial('NPC fallback',scene);mat.diffuseColor=new B.Color3(.12,.15,.17);const prop=B.MeshBuilder.CreateBox('NPC equipment placeholder',{width:.075,height:.13,depth:.54},scene);prop.parent=holder;prop.position.z=-.15;prop.material=mat;prop.isPickable=false;}
 const sockets=CALIBRATION[w.id]||catalog.WEAPON_SOCKETS[w.id]||{};const grip=vec(...(sockets.grip||[0,-.06,.02])),support=vec(...(sockets.forend||[0,-.04,-.25])),tip=vec(...(sockets.muzzle||[0,0,-.50]));
 if(!botFlashMat){botFlashMat=new B.StandardMaterial('NPC flash shared',scene);botFlashMat.disableLighting=true;botFlashMat.emissiveColor=new B.Color3(1,.79,.48);botFlashMat.alpha=.78;botFlashMat.diffuseTexture=new B.Texture('assets/textures/hof173/flash.png',scene);botFlashMat.diffuseTexture.hasAlpha=true;botFlashMat.useAlphaFromDiffuseTexture=true;botFlashMat.backFaceCulling=false;botFlashMat.disableDepthWrite=true;}
 const flash=B.MeshBuilder.CreatePlane('NPC muzzle flash',{size:.135,sideOrientation:B.Mesh.DOUBLESIDE},scene);flash.parent=holder;flash.position.copyFrom(tip);flash.billboardMode=B.Mesh.BILLBOARDMODE_ALL;flash.material=botFlashMat;flash.isPickable=false;flash.setEnabled(false);
 b.gear={holder,grip,support,tip,flash,base,pistol:w.cat==='pistol',scale:cosmeticWeaponScale(w),right:operatorJoint(b.a,'weapon_socket')||operatorJoint(b.a,'Middle1R')||operatorJoint(b.a,'wrist_R'),left:operatorJoint(b.a,'wrist_L'),shoulder:operatorJoint(b.a,'shoulder_R'),visualDirection:null};
 if(up359(b,w.id)<2)for(const m of base?.a.meshes||[])if(/_advanced$/.test(m.name||''))m.setEnabled(false);
 try{paintNpcWeapon233(b,kit?.camo);}catch(err){console.warn('Operator camo unavailable',err);}
 warmShaders350(base?.a.meshes);
}
// Three frames as if in view: their shaders are built while the operators load, not in the first fight they walk into.
function warmShaders350(meshes,done,frames=3){const L=(meshes||[]).filter(m=>m.material&&!m.alwaysSelectAsActiveMesh);for(const m of L)m.alwaysSelectAsActiveMesh=true;
 let n=0;const o=scene.onAfterRenderObservable?.add(()=>{if(++n<frames)return;scene.onAfterRenderObservable.remove(o);for(const m of L)m.alwaysSelectAsActiveMesh=false;done?.();});}
// Conservative visibility cone with a padded world-space bounding sphere. No effect on AI, hitboxes or shots.
function actorPoseVisible(dx,dy,dz,fx,fy,fz,verticalFov,aspect,radius=2.5){
 const distance=Math.hypot(dx,dy,dz);if(distance<=radius+5)return true;
 const half=Math.atan(Math.tan(verticalFov*.5)*Math.hypot(1,Math.max(1,aspect)));
 const limit=Math.min(Math.PI,half+Math.asin(Math.min(1,radius/distance))+.12);
 return (dx*fx+dy*fy+dz*fz)/distance>=Math.cos(limit);
}
// Presentation-only budget: do not sample animation channels for operators well outside the view.
// Keep a wider cone than IK culling, and wake any operator with pending shot effects before sampling.
function budgetActorTracks234(b,visible){
 const paused=b._budgetPaused234||(b._budgetPaused234=new Set());let sleeping=0;
 for(const t of b.clipTracks||[]){const g=t.g;if(!g?.isStarted||typeof g.pause!=='function'||typeof g.play!=='function'||typeof g.isPlaying!=='boolean')continue;
  if(visible){if(paused.has(g)&&!g.isPlaying)g.play(true);paused.delete(g);}
  else{if(g.isPlaying){g.pause();paused.add(g);}if(paused.has(g))sleeping++;}
 }
 return sleeping;
}
const actorBudget234={sleeping:0};
// A weak phone poses each operator about 30 times a second, half of them one frame and half the next; they still move every frame.
// Nobody waits who is about to shoot, and below 40 fps every frame is posed.
function halfRate410(b,i,ms=engine.getDeltaTime()){b.since410=(b.since410??(i%2)*17)+ms;b.due410=b.since410>=24||b.dead>0||!!b.ai?.pendingShot;if(b.due410){b.posed410=b.since410;b.since410=0;}
 const k=b.a?.a?.skeletons?.[0];if(k&&!k.half410){k.half410=true;const prepare=k.prepare;k.prepare=function(...a){if(b.due410!==false)return prepare.apply(this,a);};}}
// An operator with a whole container between it and the eye is not drawn, posed or animated. The box holds the gun, the tag and a
// jump's worth of air; it still walks, thinks, shoots and can be hit. Where operators cast real shadows (desktop) it stays.
function coverActor355(b,on){if(!!b.covered355===on)return;b.covered355=on;if(on)b.coveredMeshes355=b.root.getChildMeshes();for(const m of b.coveredMeshes355)m.covered355=on;}
function coverActors355(){
 const world=window.__aegisWorldGraphics?.world,live=!!world?.occlusionStatic231&&(!shadow||touchMode)&&!perfLegacy231,eye=[cam.position.x,cam.position.y,cam.position.z],faces=live?world.occluderFaces231(world.occluders231,eye):null;
 for(const b of bots){const p=b.root.position;coverActor355(b,live&&!(b.dead>0)&&world.coveredBox231([p.x-1.15,p.y-.05,p.z-1.15],[p.x+1.15,p.y+2.15,p.z+1.15],eye,faces));}
}
function updateBotAnimationBudget234(){
 coverActors355();
 const ray=cam.getForwardRay(1),o=ray.origin,d=ray.direction,a=engine.getRenderWidth(true)/Math.max(1,engine.getRenderHeight(true));let sleeping=0;
 for(const [i,b] of bots.entries()){if(lowTier309)halfRate410(b,i);const p=b.root.position,visible=b.dead>0||!!b.ai?.pendingShot||b.ai?.flash>0||actorPoseVisible(p.x-o.x,p.y+1-o.y,p.z-o.z,d.x,d.y,d.z,cam.fov,a,4)&&!b.covered355;sleeping+=budgetActorTracks234(b,visible);}
 actorBudget234.sleeping=sleeping;
}
const poseStats220={updated:0,skipped:0,ms:0};
function updateVisibleBotEquipment(){
 const started=perf159.enabled?performance.now():0;
 const ray=cam.getForwardRay(1),a=engine.getRenderWidth(true)/Math.max(1,engine.getRenderHeight(true));poseStats220.updated=poseStats220.skipped=0;
 if(ownBody337?.dead>0&&!film368)poseDead337(ownBody337);
 for(const b of bots){if(b.dead>0){if(!b.net?.hidden)poseDead337(b);continue;}if(!b.gear)continue;const p=b.root.position,o=ray.origin,d=ray.direction;
  if(!b.ai?.pendingShot&&(b.covered355||!actorPoseVisible(p.x-o.x,p.y+1-o.y,p.z-o.z,d.x,d.y,d.z,cam.fov,a))){b.gear.poseSkipped=true;poseStats220.skipped++;continue;}
  if(b.due410===false)continue;
  if(b.gear.poseSkipped){b.gear.visualDirection=null;b.gear.poseSkipped=false;}syncBotEquipment(b);if(b.rim363?.length)rimWidth363(b);poseStats220.updated++;
 }
 if(perf159.enabled)poseStats220.ms=performance.now()-started;
}
// 3.4 match operators: the rifle is carried from the right shoulder in the pose of the bot's state (low ready as in the
// lobby, shouldered aim, sprint carry, tactical sprint, reload) and both hands grip it with the lobby solver.
// Directions and offsets are in the bot root's space: +x the operator's left, +y up, +z forward.
const BOT_HOLD340=Object.freeze({
 low:{dir:[.7,-.56,.3],grip:[.1,-.2,.27]},
 win:{dir:[-.16,.96,.22],grip:[-.12,.40,.14],poleR:[-1,-.3,.1],left:false},
 aim:{grip:[.07,-.13,.25],poleR:[-1,-.55,-.15],poleL:[.35,-1,-.1]},
 sprint:{dir:[.66,.12,.74],grip:[.11,-.25,.25],poleR:[-1,-1,-.3],poleL:[.8,-1.2,-.1]},
 slide:{dir:[.42,.3,.85],grip:[.09,-.17,.27]},
 crouch:{dir:[.62,-.1,.76],grip:[.1,-.18,.27]},
 tac:{dir:[.1,.95,.3],grip:[0,-.16,.26],poleR:[-.9,-1,-.25]},
 toss:{dir:[.34,.30,.9],grip:[.02,-.30,.24],poleR:[-.9,-1,-.25]},
 reload:{dir:[.4,-.45,.8],grip:[.08,-.27,.27],left:{at:[0,0,-.04],f:[.15,-1,0],n:[0,0,1],curl:[['Index',1.0,.9],['Middle',1.1,1.0],['Ring',1.1,1.0],['Pinky',1.0,.9]]}}});
// Pistols: both arms out in front of the chest, muzzle where the operator looks.
const BOT_PISTOL347=Object.freeze({
 low:{dir:[.14,-.55,.82],grip:[.15,-.33,.31],poleR:[-.8,-1,-.2],poleL:[.8,-1,-.2]},
 aim:{grip:[.15,.01,.43],poleR:[-.75,-1,-.1],poleL:[.75,-1,-.1]},
 sprint:{dir:[.34,-.10,.93],grip:[.14,-.27,.27],poleR:[-1,-.9,-.3],poleL:[.9,-1,-.2]},
 slide:{dir:[.10,.12,1],grip:[.14,-.17,.37],poleR:[-.8,-1,-.1],poleL:[.8,-1,-.1]},
 crouch:{dir:[.08,-.10,1],grip:[.14,-.20,.36],poleR:[-.8,-1,-.1],poleL:[.8,-1,-.1]},
 tac:BOT_HOLD340.tac,toss:BOT_HOLD340.toss,
 win:BOT_HOLD340.win,
 reload:{dir:[.30,.35,.9],grip:[.10,-.20,.30],poleR:[-.9,-1,-.2],left:{at:[0,0,-.03],f:[.35,.9,.2],n:[0,.3,1],curl:BOT_HOLD340.reload.left.curl}}});
// Tactical sprint like the player's: a burst at the start of a run, then the two-hand sprint carry until it recharges.
const BOT_TAC340=Object.freeze({seconds:3.4,recharge:4.2});
function poseSwatBot340(b,e,s){
 if(!e.shoulder)return;b.root.computeWorldMatrix(true);const RW=b.root.getWorldMatrix(),inv=RW.clone().invert(),dt=Math.min(.1,(b.posed410||engine.getDeltaTime())/1000),sh=B.Vector3.TransformCoordinates(lobbyWorld340(e.shoulder),inv);
 const stance=b.stance338,free=stance!=='slide'&&stance!=='air',live=b.film368||b.net&&!b.net.ai;const running=!s.seen&&b.visualSpeed>4.5&&!stance;e.tacTime=running?(e.tacTime||0)+dt:Math.max(0,(e.tacTime||0)-dt*BOT_TAC340.seconds/BOT_TAC340.recharge);
 const tac=running&&s.reload<=0&&(live?e.tacTime<BOT_TAC340.seconds:!!s.tacOn),aiming=s.seen&&!!(s.target||live)&&s.reload<=0&&free;
 let state=b.film368?.hold||(b.toss&&!b.toss.back?'toss':s.reload>0?'reload':tac?'tac':running?'sprint':aiming?'aim':stance==='slide'||stance==='crouch'?stance:'low');e.state340=state;
 const st=(e.pistol?BOT_PISTOL347:BOT_HOLD340)[state],G=st.grip,gpos=vec(sh.x+G[0],sh.y+G[1],sh.z+G[2]);
 let dir=st.dir?vec(...st.dir):vec(0,0,1);
 if(!st.dir&&s.target){const t=s.target.player?cam.position:s.target.bot.root.position,d=B.Vector3.TransformCoordinates(vec(t.x,s.target.player?t.y-.15:t.y+1.03,t.z),inv).subtract(gpos);if(d.z>.1)dir=vec(clamp(d.x/d.z,-.32,.32),clamp(d.y/d.z,-.26,.22),1);}else if(!st.dir)dir=vec(0,clamp(Math.tan((b.film368||b.net)?.pitch||0),-.26,.22),1);
 dir.normalize();const kd=1-Math.exp(-14*dt);e.visualDirection=e.visualDirection?B.Vector3.Lerp(e.visualDirection,dir,kd):dir.clone();e.visualGrip=e.visualGrip?B.Vector3.Lerp(e.visualGrip,gpos,kd):gpos.clone();
 const side=axis=>{const z=axis.normalizeToNew().scale(-1),x=B.Vector3.Cross(vec(0,1,0),z).normalize(),y=B.Vector3.Cross(z,x).normalize();return B.Quaternion.RotationQuaternionFromAxis(x,y,z);},f=Math.min(1,s.flash/.075);
 const q=side(e.visualDirection).multiply(side(e.pistol?vec(0,0,-1):e.support.subtract(e.grip)).conjugate()).multiply(B.Quaternion.RotationYawPitchRoll(0,.045*f,.014*f)),off=vec(0,0,0);
 e.grip.scale(e.scale).rotateByQuaternionToRef(q,off);e.holder.scaling.setAll(e.scale);e.holder.rotationQuaternion=q;e.holder.position.copyFrom(e.visualGrip.subtract(off).subtract(e.visualDirection.scale(.032*f)));/* each shot drives the rifle, and the hands on it, back into the shoulder */e.holder.computeWorldMatrix(true);
 gripWeapon340(b.a,e.holder,e.grip,e.support,e.tip,RW,{pistol:e.pistol,left:state==='tac'?false:st.left,leftAnchor:st.left?e.grip.add(vec(0,-.045,-.10)):null,poleR:st.poleR,poleL:st.poleL});
}
// Going down into a slide or a crouch, or up from one, mixes low hips with long legs: lift the hips so no boot goes through the ground.
function plantFeet338(b){
 let slide=0,crouch=0;for(const t of b.clipTracks||[]){if(t.g.name.startsWith('Move_Slide'))slide+=t.w;else if(t.g.name.startsWith('Move_Crouch'))crouch+=t.w;}
 const hips=operatorJoint(b.a,'mx_Hips');if(Math.max(slide,crouch,1-slide-crouch)>.98||!hips)return;
 let sink=0;for(const k of ['Left','Right']){const toe=operatorJoint(b.a,'mx_'+k+'ToeBase');if(!toe)return;sink=Math.max(sink,.014-lobbyWorld340(toe).y+b.root.position.y,.10-toe.parent.getAbsolutePosition().y+b.root.position.y);}
 if(sink>0)hips.position=hips.position.add(B.Vector3.TransformNormal(vec(0,sink,0),hips.parent.getWorldMatrix().clone().invert()));
}
// Another player's peek, laid over whatever clip runs: the near foot steps out, the hips slide over it, the spine bends joint
// by joint, the head stays almost level, and the legs are solved again so both boots stay where they stand.
const LEAN363=Object.freeze({hips:.17,drop:.05,tilt:.08,step:.17,lift:.05,spine:[['mx_Spine',.15],['mx_Spine1',.19],['mx_Spine2',.19]],head:[['mx_Neck',-.17],['mx_Head',-.22]]});
function poseLean363(b){
 const k=b.peek363?.k||0;if(Math.abs(k)<.01)return;const J=n=>operatorJoint(b.a,n),hips=J('mx_Hips');if(!hips)return;
 b.root.computeWorldMatrix(true);const RW=b.root.getWorldMatrix(),right=B.Vector3.TransformNormal(vec(-1,0,0),RW).normalize(),up=vec(0,1,0),fwd=B.Vector3.TransformNormal(vec(0,0,1),RW).normalize(),a=Math.abs(k),side=Math.sign(k),still=1-Math.min(1,(b.visualSpeed||0)/1.2);
 const legs=['Left','Right'].map(S=>{const [hip,knee,foot,toe]=['UpLeg','Leg','Foot','ToeBase'].map(n=>J('mx_'+S+n));if(!hip||!knee||!foot||!toe)return null;lobbyWorld340(toe);const h=hip.getAbsolutePosition(),at=foot.getAbsolutePosition().clone(),near=(S==='Right')===(k>0)?still:0,out=right.scale(side*a*LEAN363.step*near).add(up.scale(Math.sin(Math.PI*a)*LEAN363.lift*near));
  return {hip,knee,foot,toe,at:at.add(out),tip:toe.getAbsolutePosition().add(out),pole:knee.getAbsolutePosition().subtract(h.add(at).scale(.5)).add(fwd.scale(.12)).add(right.scale(side*.05*near))};});
 const bend=(name,t)=>{const n=J(name);if(!n)return;const c=Math.cos(t*k),z=Math.sin(t*k);lobbyWorld340(n);lobbyAlignFrame340(n,up,right,up.scale(c).add(right.scale(z)),right.scale(c).subtract(up.scale(z)));};
 hips.position=hips.position.add(B.Vector3.TransformNormal(right.scale(k*LEAN363.hips).subtract(up.scale(a*LEAN363.drop)),hips.parent.getWorldMatrix().clone().invert()));
 bend('mx_Hips',LEAN363.tilt);for(const [n,t] of LEAN363.spine)bend(n,t);for(const [n,t] of LEAN363.head)bend(n,t);
 for(const l of legs)if(l){lobbyTwoBone340(l.hip,l.knee,l.foot,l.at,l.pole);lobbyWorld340(l.toe);lobbyAimBone(l.foot,l.toe,l.tip);}
}
function syncBotEquipment(b){const e=b.gear;if(!e||b.dead>0)return;const s=b.ai;try{
 if(!!b.canopy419!==!!e.slung422)e.holder.setEnabled(!(e.slung422=!!b.canopy419));
 if(e.slung422){b.root.computeWorldMatrix(true);const M=b.root.getWorldMatrix();for(const [side,x] of [['R',-.235],['L',.235]])lobbyReachHand(B.Vector3.TransformCoordinates(vec(x,1.80,.10),M),b.a,side);}// both hands on the risers, the gun on the back
 else if(b.a.swat){plantFeet338(b);poseLean363(b);if(b.toss)poseToss343(b,false);poseSwatBot340(b,e,s);if(b.toss)poseToss343(b,true);}else{
 b.root.computeWorldMatrix(true);const inv=b.root.getWorldMatrix().clone().invert();let rp=vec(-.075,1.20,.16);
 const running=!s.seen&&b.visualSpeed>4.5,held=!running&&s.slide<=0&&s.air<=0;
 // Anchor the prop to the right palm. The left hand follows the prop, never steers it.
 if((b.a.harbor||b.a.swat)&&e.shoulder&&e.right&&held){e.shoulder.computeWorldMatrix(true);const sh=B.Vector3.TransformCoordinates(e.shoulder.getAbsolutePosition(),inv);const goal=vec(-.055,sh.y-(s.reload>0?.30:.24),sh.z+.14);lobbyReachHand(B.Vector3.TransformCoordinates(goal,b.root.getWorldMatrix()),b.a,'R');}
 if(e.right){e.right.computeWorldMatrix(true);rp=B.Vector3.TransformCoordinates(e.right.getAbsolutePosition(),inv);}
 let dest=running?vec(.13,.53,.84):s.reload>0?vec(.12,.26,1):vec(.025,s.seen?.015:-.16,1);
 if(s.seen&&s.target&&s.reload<=0&&held){const t=s.target.player?cam.position:s.target.bot.root.position,local=B.Vector3.TransformCoordinates(vec(t.x,s.target.player?t.y-.15:t.y+1.03,t.z),inv),d=local.subtract(rp);if(d.z>.1)dest=vec(clamp(d.x/d.z,-.32,.32),clamp(d.y/d.z,-.26,.22),1);}
 const dt=Math.min(.1,engine.getDeltaTime()/1000),k=1-Math.exp(-18*dt);e.visualDirection=e.visualDirection?B.Vector3.Lerp(e.visualDirection,dest,k):dest.clone();
 const z=e.visualDirection.normalizeToNew().scale(-1),x=B.Vector3.Cross(vec(0,1,0),z).normalize(),y=B.Vector3.Cross(z,x).normalize(),q=B.Quaternion.RotationQuaternionFromAxis(x,y,z).multiply(B.Quaternion.RotationYawPitchRoll(0,.022*Math.min(1,s.flash/.075),.009*Math.min(1,s.flash/.075))),off=vec(0,0,0);e.grip.scale(e.scale).rotateByQuaternionToRef(q,off);e.holder.scaling.setAll(e.scale);e.holder.rotationQuaternion=q;e.holder.position.copyFrom(rp.subtract(off));e.holder.computeWorldMatrix(true);
 if((b.a.harbor||b.a.swat)&&held){const supportTarget=s.reload>0?e.grip.add(vec(0,-.045,-.10)):e.support;lobbyReachHand(B.Vector3.TransformCoordinates(supportTarget,e.holder.getWorldMatrix()),b.a);}
 }
 e.flash.setEnabled(s.flash>.025);e.flash.visibility=Math.min(1,Math.max(0,(s.flash-.025)/.05));if(s.pendingShot){const shot=s.pendingShot;s.pendingShot=null;tapeShot368(b,shot,shot.hit);e.paint?.shot();const from=B.Vector3.TransformCoordinates(e.tip,e.holder.getWorldMatrix()),to=vec(shot.x,shot.y,shot.z),delta=to.subtract(from),dist=delta.length();
 if(dist>.1){let end=to;let wall=false,wallHit=null;if(!shot.hit){const ray=new B.Ray(from,delta.scale(1/dist),dist),hit=scene.pickWithRay(ray,m=>m.isPickable&&m.isEnabled()&&!m.metadata?.bot);if(hit?.hit&&hit.pickedPoint){end=hit.pickedPoint;wall=true;wallHit=hit;}}
 // Incoming hits use screen/audio feedback, not a billboard directly on the camera.
 const theme=activeTracerTheme(b.camo||'original',b.botWeapon?.id),shell=b.botWeapon?.pellets>1;addTracer(from,end,theme,true,shell?1:0);
 // Another player's shotgun: the rest of the shell round the shot, for the eye only.
 if(shell){const f=delta.scale(1/dist),side=vec(f.z,0,-f.x).normalize();shellMore415(from,from,f,side,B.Vector3.Cross(f,side),b.botWeapon.sp,[{x:0,y:0,p:end,dist:B.Vector3.Distance(from,end),n:wall?wallHit.getNormal(true):null,hit:wallHit}],theme,true);shellBlast415(from,f,theme,true,!!b.botWeapon.silenced);}
if(shot.hit&&!shot.player)addImpact(end,'original',true);else if(wall){addImpact(end,'original',false,wallHit,false,0,shell?1.6:0);combatAudio.impact(false,audioSpace(end.x,end.z));}
 if(!shot.hit&&shot.player&&whizzCooldown<=0&&incomingFX.distanceToSegment(cam.position,from,end)<1.4){whizzCooldown=.24;combatAudio.nearMiss(Math.sin(damageBearing(yaw,from.x-cam.position.x,from.z-cam.position.z)));}}
 }
 }catch(err){if(!e.warned){e.warned=true;console.warn('NPC presentation fallback',err);}}}

// A thin red line round every living enemy, hidden behind walls like the enemy is. Its width is set per frame (rimWidth363).
const RIM363=Object.freeze({color:[1,0,0],screen:.0024,min:1.05,max:.1});// share of the screen's height; never under this many drawn pixels, nor thicker than this many metres
function rimWidth363(b){const h=engine.getRenderHeight(true),d=B.Vector3.Distance(cam.position,b.root.position),w=Math.min(RIM363.max,2*d*Math.tan(cam.fov/2)*Math.max(RIM363.screen,RIM363.min/h));for(const m of b.rim363)m.outlineWidth=w;}
// Only the far side of the grown shell is drawn: the line stays outside the body and never shows red between its parts.
function rimFace363(){
 const r=scene.getOutlineRenderer(),draw=r.render,d=engine.depthCullingState;r.zOffset=0;
 r.render=function(...a){const face=d.cullFace,cull=d.cull;d.cullFace=face===1028?1029:1028;d.cull=true;draw.apply(this,a);d.cullFace=face;d.cull=cull;};
}
function setEnemyOutline(b,enabled){
 if(!b?.a?.a?.meshes)return;
 const show=!!enabled&&b.team==='red'&&!vfxSafe;b.rim363=[];
 for(const m of b.a.a.meshes){
  if(!m.getTotalVertices?.()||!m.material)continue;
  // Do not outline transparent visor/glass parts or the invisible hitbox.
  const solid=!m.material.needAlphaBlendingForMesh?.(m);
  m.renderOutline=show&&solid;
  if(m.renderOutline){m.outlineColor=new B.Color3(...RIM363.color);b.rim363.push(m);}
 }
}
async function createBot(i){
 const team=i<3?'blue':'red',root=new B.TransformNode('bot '+i,scene);let a=null,b=null;
 try{
  a=await loadOperator(root);a.a.animationGroups.forEach(g=>g.stop());
  const body=B.MeshBuilder.CreateCapsule('hitbox',{height:1.8,radius:.30},scene);body.parent=root;body.position.y=.9;body.visibility=0;body.isPickable=true;
  b={index:i,root,a,body,team,name:callsigns[i]||team.toUpperCase()+'-'+i,hp:100,dead:0,route:[],think:0,shot:Math.random()+1,anim:null,vx:0,vz:0,phase:Math.random()*Math.PI*2,bank:0,pitchPose:0};
  body.metadata={bot:b};teamAppearance(b);await equipBot(b,i,BOT_KITS233[i%BOT_KITS233.length]);
  for(const m of a.a.meshes)if(m.getTotalVertices?.()>0){m.receiveShadows=true;if(!touchMode)shadow?.addShadowCaster(m);}
  const blob=B.MeshBuilder.CreateGround('operator contact shadow',{width:1.15,height:1.15},scene);blob.parent=root;blob.position.y=.018;blob.isPickable=false;blob.material=operatorBlobMaterial();b.blob=blob;
  bots.push(b);resetBot(b,i);if(!playing||matchEnd)b.root.setEnabled(false);warmShaders350(a.a.meshes);return b;
 }catch(error){
  const existing=bots.findIndex(x=>x.index===i);if(existing>=0)bots.splice(existing,1);
  disposeActor337(root,a);
  throw error;
 }
}
async function populateBotsInBackground(){
 if(botPopulationPromise)return botPopulationPromise;
 botPopulationPromise=(async()=>{
  const total=6;
  for(let i=0;i<total;i++){
   if(bots.some(b=>b.index===i))continue;
   try{await createBot(i);}
   catch(error){console.warn('Operator '+i+' skipped; player match remains active.',error);}
   fillCover360(.3+.4*(i+1)/total);await yieldWarmup236();
  }
 })().finally(()=>{botPopulationPromise=null;});
 return botPopulationPromise;
}
function animation(b,n,rate=1){const groups=b.clipMap||(b.clipMap=new Map(b.a.a.animationGroups.map(g=>[g.name,g])));const g=groups.get(n);if(g)setActorClip(b,g,rate);}
// Every operator that moves goes through here, bot or remote player: how fast and which way it goes over the ground picks the
// clips, and the hitbox is as tall as the body drawn.
function moveActor338(b,dt,vx,vz,{seen,crouched,sliding,air}){
 const yaw=b.root.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw),speed=Math.hypot(vx,vz),groups=b.clipMap||(b.clipMap=new Map(b.a.a.animationGroups.map(g=>[g.name,g])));
 b.visualSpeed=damp(b.visualSpeed||0,speed,12,dt);b.moveF=damp(b.moveF||0,vx*s+vz*c,12,dt);b.moveL=damp(b.moveL||0,vx*c-vz*s,12,dt);
 const from=b.stance338==='crouch'?6:0;// the slide starts standing: from a crouch, skip to where its hips are as low
 b.stance338=sliding?'slide':air?'air':crouched?'crouch':'';b.blendRate=sliding||air?16:9;
 const height=sliding?1:crouched?1.28:1.8;b.body.scaling.y=height/1.8;b.body.position.y=height/2;
 if(!groups.has('Move_Jog')){const clip=locomotion(speed,seen);animation(b,clip.clip,clip.rate);}
 else setActorBlend(b,sliding||air?[{g:groups.get(sliding?'Move_Slide':'Move_Air'),w:1,rate:1,fresh:true,from:sliding?from:0}]:moveWeights(b.moveF,b.moveL,seen,crouched).map(([n,w,rate],i)=>({g:groups.get(n),w,rate,sync:i>0})));
 blendActorClips(b,dt);
}
function resetBot(b,i){combatAudio.forget(b);b.audioClock=0;b.frags342=matchRules.guns?0:frag342.PER_LIFE;endToss343(b);regear394(b);b.ai={think:0,shot:.55+Math.random()*.5,slide:0,slideCD:1+i*.4,air:0,jumpCD:3+i,stanceTimer:0,reload:0,rounds:b.botWeapon?.mag||30,side:i%2?1:-1,state:'patrol',route:[],memory:0,reaction:0,seen:false,scan:i*.012,target:null,round:i,stuck:0,flash:0,pendingShot:null};b.body.scaling.y=1;b.body.position.y=.9;b.body.isPickable=true;b.body.setEnabled(true);b.hitReact=null;standUp337(b);let p=freeSpawn420(spawns[b.team],i,b.team,b);b.root.position.set(p[0]+(b.team==='blue'?1:-1),0,p[1]+.6);b.root.rotation.x=0;b.root.rotation.y=b.team==='blue'?Math.PI/2:-Math.PI/2;b.root.rotation.z=0;b.hp=b.ar=100;b.dead=0;b.root.setEnabled(true);b._simTeleport233=true;setEnemyOutline(b,true);b.route=[];b.think=0;b.vx=b.vz=0;b.phase=Math.random()*Math.PI*2;b.bank=0;b.pitchPose=0;resetActorClips(b);if(b.gear){b.gear.flash.setEnabled(false);b.gear.visualDirection=null;}animation(b,'Idle_Gun');}
function applyBotHitReaction(b,point,headshot=false){
 if(!b||b.dead>0||!point)return;
 const origin=cam?.position,dx0=point.x-(origin?.x??point.x-1),dz0=point.z-(origin?.z??point.z);
 const len=Math.hypot(dx0,dz0)||1,dx=dx0/len,dz=dz0/len;
 const h=b.hitReact||(b.hitReact={age:0,life:.28,vx:0,vz:0,pitch:0,roll:0});
 h.age=0;h.life=headshot?.36:.29;
 h.vx+=dx*(headshot?1.25:.82);h.vz+=dz*(headshot?1.25:.82);
 h.pitch=clamp(-dz*(headshot?.18:.12),-.2,.2);
 h.roll=clamp(dx*(headshot?.24:.16),-.25,.25);
}
// Deaths: a clip made in Blender picked by where the shot came from, blended out of the pose the operator was in while the
// rifle drops from the hands. Down in about .95 s, still at 1.5 s. The clip carries the fall; the root only keeps some momentum.
const DEATH_WAY337=Object.freeze({Back:[0,-1],Front:[0,1],Left:[1,0],Right:[-1,0]});
function deathSide337(yaw,dx,dz,vx,vz,head,free=()=>true){
 const s=Math.sin(yaw),c=Math.cos(yaw),f=dx*s+dz*c,l=dx*c-dz*s;
 const want=vx*s+vz*c>2.6?'Front':head?'Head':Math.abs(f)>=Math.abs(l)?(f<0?'Back':'Front'):l>0?'Left':'Right';
 return [want,'Front','Back','Left','Right'].find(n=>{const w=DEATH_WAY337[n==='Head'?'Back':n];return free(w[0]*c+w[1]*s,w[1]*c-w[0]*s);})||want;
}
function startDeath337(b,dx,dz,head){
 const p=b.root.position,v=b.net&&!b.net.ai?b.net.buf[b.net.buf.length-1]||b:b,vx=v.vx||0,vz=v.vz||0;
 const side=deathSide337(b.root.rotation.y,dx,dz,vx,vz,head,(x,z)=>[.7,1.4].every(k=>!blocked(p.x+x*k,p.z+z*k,p.y+.1,.25,.8)));
 const g=b.a.a.animationGroups.find(g=>g.name==='Death_'+side),d=b.deathPhysics={age:0,vx:vx*.5,vz:vz*.5,vy:0,pitch:g?0:head?-.18:.10,roll:g?0:(dx>=0?-1:1)*1.1,side};
 resetActorClips(b);b.hitReact=null;b.gear?.flash.setEnabled(false);if(!g)return;
 d.t=0;d.hips=operatorJoint(b.a,'mx_Hips');d.from=g.targetedAnimations.map(t=>t.target===d.hips&&t.animation.targetProperty==='position'?[t.target,null,t.target.position.clone()]:[t.target,t.target.rotationQuaternion?.clone()]);
 g.start(false,1);b.clipTracks=[{g,w:1,goal:1,rate:1}];
}
function advanceBotDeath(b,dt){
 const d=b.deathPhysics;if(!d)return;
 d.age+=dt;const p=b.root.position,r=b.root.rotation,k=Math.exp(-3.7*dt),x=p.x+d.vx*dt,z=p.z+d.vz*dt;
 if(blocked(x,z,p.y+.1,.3,.8))d.vx=d.vz=0;else{p.x=x;p.z=z;}d.vx*=k;d.vz*=k;
 d.vy-=10.5*dt;p.y+=d.vy*dt;const floor=playerCollision235.floorAt(p.x,p.z,p.y-d.vy*dt);if(p.y<floor){p.y=floor;d.vy=0;}
 r.x=damp(r.x,d.pitch,12,dt);r.z=damp(r.z,d.roll,12,dt);
}
const DEATH_BLEND337=.13;
function poseDead337(b){
 const d=b.deathPhysics;if(!d?.from||d.t>1.6)return;d.t+=Math.min(.1,engine.getDeltaTime()/1000)*filmRate368;
 const u=d.t/DEATH_BLEND337,k=u*u*(3-2*u);if(u<1)for(const [n,q,pos] of d.from){if(pos)n.position=B.Vector3.Lerp(pos,n.position,k);else if(q&&n.rotationQuaternion)n.rotationQuaternion=B.Quaternion.Slerp(q,n.rotationQuaternion,k);}
 // The contact shadow follows the hips and spreads under the lying body.
 b.root.computeWorldMatrix(true);if(b.blob&&d.hips){const h=B.Vector3.TransformCoordinates(lobbyWorld340(d.hips),b.root.getWorldMatrix().clone().invert()),w=1+.45*Math.min(1,d.t);b.blob.position.x=h.x;b.blob.position.z=h.z;b.blob.scaling.setAll(w);}// even in y: uneven scaling needs a shader of its own
 const e=b.gear;if(!e)return;
 if(!d.gun){// lands on its side, clear of the body
  const q=(e.holder.rotationQuaternion||B.Quaternion.Identity()).clone(),f=vec(0,0,-1);f.rotateByQuaternionToRef(q,f);f.y=0;if(f.length()<.05)f.z=1;const z=f.normalize().scale(-1),x=vec(0,1,0);
  d.gun={p:e.holder.position.clone(),q,to:B.Quaternion.RotationQuaternionFromAxis(x,B.Vector3.Cross(z,x),z),x:d.side==='Right'?.6:-.6,T:Math.sqrt(2*Math.max(.05,e.holder.position.y-.04)/9.8)};}
 const g=d.gun,m=Math.min(1,d.t/g.T),hop=(d.t-g.T)/.17;
 e.holder.position.set(g.p.x+g.x*m*g.T,m<1?g.p.y-(g.p.y-.04)*m*m:.04+(hop<1?.16*hop*(1-hop):0),g.p.z+.2*m*g.T);e.holder.rotationQuaternion=B.Quaternion.Slerp(g.q,g.to,m*m*(3-2*m));
}
function standUp337(b){b.deathPhysics=null;if(b.blob){b.blob.position.x=b.blob.position.z=0;b.blob.scaling.set(1,1,1);}}
// Your own operator. Hidden while you are alive, so it costs nothing in play; when you die it falls and the camera steps out to watch.
let ownBody337=null,ownBodyLoad337=0;
async function loadOwnBody337(){
 const main=second376&&parked342||{weapon,config},kit={weapon:main.weapon.id,camo:main.config.camo},key=kit.weapon+' '+kit.camo+' '+operatorSkinId320(),serial=++ownBodyLoad337;if(ownBody337?.key===key)return;
 if(ownBody337){const b=ownBody337,was=b.gear;b.key=key;if(b.skin===operatorSkinId320()){await equipBot(b,0,kit);dropGear343(was);if(b.root.isDisposed())dropGear343(b.gear);return;}}
 const old=ownBody337,root=new B.TransformNode('own operator',scene);root.setEnabled(false);ownBody337=null;if(old)disposeActor337(old.root,old.a);
 let a=null;try{
  const skin=operatorSkinId320();a=await loadOperator(root,skin);a.a.animationGroups.forEach(g=>g.stop());const b={key,skin,root,a,team:'blue',body:{scaling:vec(1,1,1),position:vec(0,.9,0)},dead:0,vx:0,vz:0,visualSpeed:0,ai:{seen:false,slide:0,air:0,reload:0,flash:0}};
  teamAppearance(b);await equipBot(b,0,kit);
  for(const m of a.a.meshes)if(m.getTotalVertices?.()>0){m.receiveShadows=true;if(!touchMode)shadow?.addShadowCaster(m);}
  const blob=b.blob=B.MeshBuilder.CreateGround('operator contact shadow',{width:1.15,height:1.15},scene);blob.parent=root;blob.position.y=.018;blob.isPickable=false;blob.material=operatorBlobMaterial();
  if(serial!==ownBodyLoad337)throw Error('Loadout changed');ownBody337=b;
  for(let i=0;i<40&&!root.isDisposed()&&root.getChildMeshes().filter(m=>!m.isReady(true)).length;i++)await new Promise(r=>setTimeout(r,120));// builds its shaders now, not on the frame you die
 }catch(e){console.warn('Own operator unavailable; the camera stays where you fell',e);disposeActor337(root,a);}
}
// The way out of p with the most room for a camera, tried from `yaw` round.
function clearSide337(p,yaw){
 let best={d:0,a:0};for(const a of [.7,-.7,1.5,-1.5,2.4,-2.4,0,Math.PI]){let d=.6;while(d<2.6&&!blocked(p.x+Math.sin(yaw+a)*(d+.3),p.z+Math.cos(yaw+a)*(d+.3),p.y+1.1,.25,.9))d+=.3;if(d>best.d+.4)best={d,a};}
 return {x:Math.sin(yaw+best.a),z:Math.cos(yaw+best.a),d:best.d};
}
function ownDeath337(source){
 const b=ownBody337;if(!b)return;const p=b.root.position,e=b.gear;p.set(motion.x,feet,motion.z);b.root.rotation.set(0,yaw+Math.PI,0);b.vx=motion.vx||0;b.vz=motion.vz||0;b.dead=1;b.root.setEnabled(true);standUp337(b);
 // Stand it up as you were, rifle in both hands, and let it fall from there.
 resetActorClips(b);animation(b,'Idle_Gun');b.anim?.goToFrame(0);if(e){e.visualDirection=e.visualGrip=null;try{poseSwatBot340(b,e,b.ai);}catch(err){console.warn('Own operator pose',err);}}
 const dx=source?motion.x-source.x:Math.sin(yaw),dz=source?motion.z-source.z:Math.cos(yaw),n=Math.hypot(dx,dz)||1;startDeath337(b,dx/n,dz/n,false);
 b.cam={...clearSide337(p,yaw),t:$('reducedMotion').value==='on'?1:0,at:vec(p.x,p.y+1.3,p.z)};
}
function advanceOwnDeath337(dt){
 const b=ownBody337,c=b?.cam;if(!c||b.dead<=0)return;advanceBotDeath(b,dt);
 c.t=Math.min(1,c.t+dt/.55);const k=1-Math.pow(1-c.t,3),d=lerp(Math.min(1.1,c.d),c.d,k),p=b.root.position,h=b.deathPhysics?.hips?.getAbsolutePosition();
 if(h)c.at=B.Vector3.Lerp(c.at,h.add(vec(0,lerp(.2,-.45,k),0)),1-Math.exp(-7*dt));// ends above the KILLED BY card
 cam.fov=verticalFov($('playerFov').value);cam.position.set(p.x+c.x*d,p.y+lerp(1.6,1.75,k),p.z+c.z*d);cam.rotationQuaternion=null;cam.setTarget(c.at);
}
function hideOwnBody337(){const b=ownBody337;if(!b)return;b.dead=0;b.cam=null;resetActorClips(b);standUp337(b);b.root.setEnabled(false);}
function killBot(b,attacker,head=false,frag=false){
 if(b.dead>0)return;
 combatAudio.forget(b);
 const origin=attacker?.root?.position||cam?.position||b.root.position;
 let dx=b.root.position.x-origin.x,dz=b.root.position.z-origin.z,len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
 startDeath337(b,dx,dz,head);
 b.body.isPickable=false;b.dead=2.5;setEnemyOutline(b,false);b.root.setEnabled(true);
 score394(attacker,b.team==='red'?'blue':'red');addKillFeed(attacker,b,head,frag);
}
// Two armour plates of 50 each: they take the hits before the health does, and only a new life brings new ones.
// soak: what they took, when the host has already worked it out; n is then the rest.
// When the last of it goes the edges of the screen light up once and fade; the first plate is the bar's business.
function platesTo393(left){const gone=left<=0&&armor>0;armor=left;if(!gone||health<=0)return;combatAudio.armorBreak();$('armorFx').animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-out'});}
function damage(n,source,attacker,frag=false,soak){if(respawn>0)return;if(soak===undefined){soak=Math.min(armor,n);n-=soak;}hurtAt233=sustainClock233;health=Math.max(0,health-n);if(soak>0)platesTo393(armor-soak);damageTime=.80;incoming=incomingFX.hit(incoming,n+soak);damageKick=incoming.kick;if(source){damageSource={x:source.x,z:source.z};damageAngle=damageBearing(yaw,source.x-cam.position.x,source.z-cam.position.z);}combatAudio.damage(Math.sin(damageAngle));if(health===0){clearHitMarker();deaths++;if(attacker!==playerCallsign)score394(attacker,'red');addKillFeed(attacker,playerCallsign,false,frag);showDeathBanner(attacker,frag);respawn=2.4;life343(true);viewRig.setEnabled(false);flashLight.intensity=0;ownDeath337(source);}}
// Local game-only squad AI: short-lived intentions, visible-target selection, navigation and movement states.
// Bots: see (staggered scans) -> decide -> move -> shoot. In a fight each keeps the distance its gun likes, works from cover
// (run to it, hide, step out for a burst, back in), sidesteps when hit or aimed at, and otherwise the team combs the whole map.
function botTick(dt){
 const playerAlive=respawn===0&&!up419();roam381.time+=dt;
 for(let i=0;i<bots.length;i++){
  const b=bots[i];if(b.net&&!b.net.ai){netActorTick233(b,dt);continue;}if(b.fall419){if(b.dead>0){const q=b.root.position;q.y=Math.max(roof357(q.x,q.z),q.y-13*dt);}else b.fall419=false;}if(b.air||drop419(b,dt))continue;if(b.dead>0&&b.net){if(!b.net.hidden){advanceBotDeath(b,dt);b.dead-=dt;if(b.dead<=0){b.dead=1;b.net.hidden=true;b.root.setEnabled(false);}}continue;}if(b.dead>0){advanceBotDeath(b,dt);b.dead-=dt;if(b.dead<=0)resetBot(b,b.index??i);continue;}
  const p=b.root.position,s=b.ai; s.think-=dt;s.shot-=dt;s.slideCD=Math.max(0,s.slideCD-dt);s.jumpCD=Math.max(0,s.jumpCD-dt);s.stanceTimer=Math.max(0,s.stanceTimer-dt);s.reload=Math.max(0,s.reload-dt);
  const struck=(s.hurt||0)>(s.hurt0||0);s.dodge=Math.max(0,(s.dodge||0)-dt);s.dodgeCD=Math.max(0,(s.dodgeCD||0)-dt);s.hold=Math.max(0,(s.hold||0)-dt);
  s.scan-=dt;s.flash=Math.max(0,s.flash-dt);s.memory=Math.max(0,s.memory-dt);s.reaction=Math.max(0,s.reaction-dt);s.hurt=(s.hurt||0)-dt;s.hurt0=s.hurt;s.coverCD=Math.max(0,(s.coverCD||0)-dt);
  const range=botAI.RANGE[b.botWeapon.cat]||botAI.RANGE.ar,eye={x:p.x,y:p.y+(s.state==='crouch'&&s.stanceTimer>0?1.02:1.42),z:p.z};
  if(s.scan<=0){s.scan=.16+i*.012+Math.random()*.08;const candidates=[];const offer=(bot,pos,player)=>{const target={x:pos.x,y:player?pos.y-.15:pos.y+1.03,z:pos.z};const d=Math.hypot(target.x-p.x,target.z-p.z);if(d<botAI.SIGHT)candidates.push({bot,player,key:player?'player':bot.name,pos:target,seen:botSight(eye,target)});};for(const e of bots)if(e.team!==b.team&&e.dead<=0&&!e.air&&!e.canopy419)offer(e,e.aim363||e.root.position,false);if(b.team==='red'&&playerAlive)offer(null,cam.position,true);const next=botAI.choose(candidates,s.target?.key,b.root.rotation.y,p);
   // Spotting someone takes a moment, more so far away; someone it was already fighting is expected.
   if(next){if(!s.seen||next.key!==s.target?.key){s.reaction=next.key===s.lastKey&&s.memory>0?.14+Math.random()*.12:b.personality.reaction+Math.random()*.16+next.d*.008;s.think=0;}if(!s.seen)for(const o of bots)if(o!==b&&o.team===b.team&&!(o.dead>0)&&o.ai&&!o.ai.seen&&!(o.ai.memory>0)&&Math.hypot(o.root.position.x-p.x,o.root.position.z-p.z)<26){o.ai.last=[next.pos.x,next.pos.z];o.ai.memory=3.2;o.ai.think=Math.min(o.ai.think,.25+Math.random()*.3);}// calls it out to the team
    s.target=next;s.lastKey=next.key;s.last=[next.pos.x,next.pos.z];s.memory=2.8;}else if(s.seen)s.think=0;s.seen=!!next;if(!next)s.target=null;}
  if(s.target&&(s.target.player?!playerAlive:s.target.bot.dead>0||s.target.bot.air||s.target.bot.canopy419)){s.target=null;s.seen=false;s.think=0;s.memory=0;s.last=null;}
  const target=s.target,visible=!!target&&s.seen,t=target?(target.player?cam.position:target.bot.aim363||target.bot.root.position):p,dist=visible?Math.max(.01,Math.hypot(t.x-p.x,t.z-p.z)):0,tx=visible?(t.x-p.x)/dist:0,tz=visible?(t.z-p.z)/dist:0;
  const threat=visible?{x:t.x,y:target.player?t.y:t.y+1.42,z:t.z}:s.memory>0&&s.last?{x:s.last[0],y:1.5,z:s.last[1]}:null;
  // Hardpoint: on the way to the zone a bot shoots as it runs instead of stopping for every fight.
  const aim394=matchRules.zones&&zone394.list[s.goal],duty=!!aim394&&b.index%5!==4&&!inZone394(aim394,p),speed=Math.hypot(b.vx,b.vz),walk=b.personality.pace;let dx=0,dz=0,heading=b.root.rotation.y;
  const broke=struck&&!(b.ar>0)&&!s.broke;if(broke)s.broke=true;else if(b.ar>0)s.broke=false;
  if(!s.cover&&threat&&(s.coverCD<=0||broke)&&s.dodge<=0&&(b.hp<45||s.reload>0||broke||struck&&Math.random()<.45))takeCover381(b,s,p,threat);
  // Quiet: a good moment for a fresh magazine.
  if(!threat&&s.reload<=0&&s.rounds<(b.botWeapon.mag||30)*.4){s.reload=1.5+Math.random()*.6;s.rounds=b.botWeapon.mag||30;}
  if(s.think<=0){s.think=.45+i*.025+Math.random()*.25;
   if(matchRules.zones){if(s.zone394!==zone394.at){s.zone394=zone394.at;s.goal=-1;}pick394(b,s);}
   const seen=roam381.seen[b.team]||=[];botAI.visit(nodes,seen,p.x,p.z,roam381.time);
   // Once in a while a bot picks its fight from cover without being hurt first.
   if(!s.cover&&!duty&&visible&&dist>range[0]+3&&s.coverCD<=0&&Math.random()<.2)takeCover381(b,s,p,threat,true);
   if(!s.cover){const prev=s.state;s.state=botAI.decide(s,dist,visible,b.hp,range);
    if(visible&&!duty){s.route=[];s.hold=0;s.pace=1.2+Math.random()*2;if(prev!==s.state||Math.random()<.28)s.side*=-1;if(s.state==='crouch')s.stanceTimer=1.1;}
    else {if(s.memory>0&&s.last)botFrag342(b,s.last);if(s.memory>0&&s.last&&s.flankFor!==s.last){s.flankFor=s.last;s.flankPt=combat300.flank(s.last,p,i,s.side,blocked);}
     const search=!duty&&s.memory>0&&s.last,dest=search?s.flankPt||s.last:s.route.length&&s.dest&&(duty||prev===s.state)&&s.stuck<=.6?s.dest:s.hold>0?null:restSpot396(goal394(b)||botAI.roam(nodes,seen,p,roam381.time,Math.random));
     if(dest&&(!s.route.length||!duty&&prev!==s.state||s.stuck>.6||!s.dest||Math.hypot(dest[0]-s.dest[0],dest[1]-s.dest[1])>3)){s.route=path(p.x,p.z,...dest);s.dest=dest.slice();s.stuck=0;s.hold=0;}}}
  }
  if(s.cut396!==s.route&&!s.cover||(s.cutT396=(s.cutT396||0)-dt)<0){s.cut396=s.route;s.cutT396=.25;while(s.route.length>1&&clearLine(p.x,p.z,...s.route[1],.5))s.route.shift();}
  s.track=visible?(s.track||0)+dt:0;if(!visible)s.burst=0;
  // A sidestep when a shot lands, or when the player keeps the sights on this bot.
  const aimed=visible&&target.player&&dist<40&&Math.sin(yaw)*tx+Math.cos(yaw)*tz>.9985;s.aimed=aimed?(s.aimed||0)+dt:0;
  if(visible&&s.dodgeCD<=0&&s.reload<=0&&s.cover?.phase!=='hide'&&s.cover?.phase!=='go'&&(struck||s.aimed>.4)){
   const side=Math.random()<.5?1:-1,free=k=>[.6,1.4].every(n=>!blocked(p.x+tz*k*n,p.z-tx*k*n,p.y,.42,1.7));s.dodgeCD=1.5+Math.random()*1.9;s.aimed=0;
   if(free(side)||free(-side)){s.side=free(side)?side:-side;s.dodge=.32+Math.random()*.16;}}
  // Tactical sprint like a player's: a burst on a long clear run, never with an enemy in sight or close by.
  const quiet=!visible&&s.reload<=0&&!b.toss&&!(threat&&Math.hypot(threat.x-p.x,threat.z-p.z)<11),end396=s.route[s.route.length-1],far396=end396?Math.hypot(end396[0]-p.x,end396[1]-p.z):0;
  s.tac??=TAC396.seconds;s.tacOn=quiet&&far396>(s.tacOn?3:7)&&s.tac>(s.tacOn?0:1.2);s.tac=clamp(s.tac+(s.tacOn?-dt:dt*TAC396.seconds/TAC396.recharge),0,TAC396.seconds);
  if(s.cover){const c=s.cover,to=c.phase==='peek'?c.peek:c.at,cd=Math.hypot(to[0]-p.x,to[1]-p.z);c.t-=dt;if(visible)c.threat=threat;
   const step=(at,pace)=>{const d=Math.hypot(at[0]-p.x,at[1]-p.z);if(d>.08){const v=Math.min(pace,d*7);dx=(at[0]-p.x)/d*v;dz=(at[1]-p.z)/d*v;}};
   heading=Math.atan2(c.threat.x-p.x,c.threat.z-p.z);
   if(c.phase==='go'){while(s.route.length>1&&Math.hypot(s.route[0][0]-p.x,s.route[0][1]-p.z)<.6)s.route.shift();step(s.route[0]||to,s.tacOn?TAC396.speed:walk*1.1);if(!visible)heading=Math.atan2(dx,dz);
    if(cd<.45){c.phase='hide';c.t=.3+Math.random()*.5;c.look=.3;}else if(c.t<=0)leaveCover381(s,2);}
   else if(c.phase==='hide'){step(to,3.6);if(cd<.6){s.state='crouch';s.stanceTimer=.3;}s.memory=Math.max(s.memory,.5);
    // Someone came round the corner: this is no cover any more.
    if((c.look-=dt)<=0){c.look=.3;if(visible&&dist<14&&botSight(threat,{x:p.x,y:1,z:p.z}))leaveCover381(s,3);}
    if(s.cover&&c.t<=0&&s.reload<=0&&(b.hp>=55||c.t<-5)){if(c.peek&&c.turns-->0){c.phase='peek';c.t=1.5+Math.random()*1.3;s.stanceTimer=0;s.state='strafe';s.dodgeCD=Math.max(s.dodgeCD,.5);}else leaveCover381(s,4+Math.random()*4);}}
   else{step(to,3.6);s.state='strafe';if(c.t<=0||s.reload>0||struck&&Math.random()<.6){c.phase='hide';c.t=.4+Math.random()*.7;c.look=.3;}else if(c.t<.6&&!visible)leaveCover381(s,2);}
  }else if(visible&&!(duty&&s.route.length)){heading=Math.atan2(tx,tz);const side=s.side||1;let forward=s.state==='advance'?3.8:s.state==='backstep'?-2.5:0,lateral=s.state==='crouch'?1.1:s.pace??2.4;dx=tx*forward+tz*lateral*side;dz=tz*forward-tx*lateral*side;
   if(blocked(p.x+dx*.4,p.z+dz*.4,p.y,.42,1.7)){dx=tx*forward-tz*lateral*side;dz=tz*forward+tx*lateral*side;if(blocked(p.x+dx*.4,p.z+dz*.4,p.y,.42,1.7)){dx=dz=0;s.think=0;}}
  }else{
   const hadRoute=s.route.length>0;while(s.route.length&&Math.hypot(s.route[0][0]-p.x,s.route[0][1]-p.z)<.7)s.route.shift();if(s.route.length){const [x,z]=s.route[0],d=Math.hypot(x-p.x,z-p.z)||1,next=s.route[1],turn=next?((next[0]-x)*(x-p.x)+(next[1]-z)*(z-p.z))/d/(Math.hypot(next[0]-x,next[1]-z)||1):0,wary=threat&&!visible&&Math.hypot(threat.x-p.x,threat.z-p.z)<11,pace=(d<1.8&&turn<.6?.55:1)*(wary?4.2:s.tacOn?TAC396.speed:walk);dx=(x-p.x)/d*pace;dz=(z-p.z)/d*pace;heading=visible?Math.atan2(tx,tz):wary?Math.atan2(threat.x-p.x,threat.z-p.z):Math.atan2(dx,dz);}
   else{if(hadRoute){s.memory=0;s.hold=.25+Math.random()*.6;s.face=heading;}if(s.hold>0)heading=(s.face??heading)+Math.sin(s.hold*3.2)*.9;s.think=Math.min(s.think,s.hold>0?s.hold:.12);}
  }
  if(s.dodge>0&&visible){dx=tz*s.side*5.8;dz=-tx*s.side*5.8;}
  if(visible&&s.cover?.phase!=='hide'&&s.shot<=0&&s.reaction<=0&&s.reload<=0&&s.slide<=0&&s.air<=0){const end={x:t.x,y:target.player?t.y-.15:t.y+1.03,z:t.z};if(botSight(eye,end)){const w=b.botWeapon;if(!(s.burst>0)){const f=botAI.fire(w,dist,Math.random);s.burst=s.size=f.n;s.rest=f.rest;}const k=s.size-s.burst--;s.shot=Math.max(s.shot,-dt)+(s.burst>0?60/w.rpm:s.rest);s.rounds--;s.flash=Math.min(.075,36/w.rpm);const vx=p.x-cam.position.x,vz=p.z-cam.position.z;combatAudio.enemy(Math.hypot(vx,vz),Math.sin(damageBearing(yaw,vx,vz)),!botSight(cam.position,eye),b.botWeapon.cat,b.botWeapon.id,b);const chance=clamp((b.personality.accuracy-dist*.011-speed*.014)*combat300.trackAim(s.track)-(target.player?combat300.evade(Math.hypot(motion.vx||0,motion.vz||0),motion.ground===false,motion.mode):0),.08,.6)*botAI.grip(s.size,k),hit=Math.random()<chance,round={x:end.x+(hit?0:(Math.random()-.5)*1.8),y:end.y+(hit?0:.35+Math.random()*.7),z:end.z,hit,player:target.player};
   // Of the misses in a burst only one in three draws a trail and looks for its wall.
   round.q=!hit&&k%3>0;if(!round.q)s.pendingShot=round;if(b.net){net233?.botShot?.(b.net.pid,p,round);if(hit)net233?.botHit?.(b.net.pid,target.player?net233.pid:target.bot.net?.pid,combat300.botDamage(b.botWeapon,dist));}else if(hit){if(target.player)damage(combat300.botDamage(b.botWeapon,dist),p,b);else if(target.bot.dead<=0){if(target.bot.ai)target.bot.ai.hurt=4.5;hurtBot396(target.bot,22);if(target.bot.hp<=0)killBot(target.bot,b);}}if(s.rounds<=0){s.reload=1.5+Math.random()*.6;s.rounds=w.mag;s.burst=0;s.think=0;}}else {s.scan=0;s.shot=.12;}}
  // Friendly and enemy characters both avoid overlapping nearby actors.
  for(const other of bots){if(other===b||other.dead>0)continue;const x=p.x-other.root.position.x,z=p.z-other.root.position.z,d=Math.hypot(x,z);if(d>.001&&d<1.2){dx+=x/d*(1.2-d)*2.1;dz+=z/d*(1.2-d)*2.1;}}
  for(const g of frags342.live)if(g.age>.6&&g.team!==b.team){const x=p.x-g.x,z=p.z-g.z,d=Math.hypot(x,z)||1;if(d<5.5){dx=x/d*7;dz=z/d*7;s.dodge=0;}}
  if(b.toss){dx*=.3;dz*=.3;heading=Math.atan2(b.toss.at[0]-p.x,b.toss.at[1]-p.z);}
  const mag=Math.hypot(dx,dz);const top=s.tacOn?TAC396.speed:5.6;if(mag>top){dx*=top/mag;dz*=top/mag;}
  // Slide only when the intended short corridor is clear; never tunnel through cover.
  if(s.slide<=0&&s.air<=0&&s.slideCD<=0&&speed>3.9&&(s.cover?.phase==='go'&&s.route.length<2&&Math.random()<dt*2||visible&&dist<14&&Math.random()<dt*.35)){const vx=b.vx/speed,vz=b.vz/speed;let ok=true;for(let n=.4;n<5;n+=.4)if(blocked(p.x+vx*n,p.z+vz*n,p.y,.42,1.7)){ok=false;break;}if(ok){s.slide=.72;s.slideCD=7+Math.random()*6;s.sx=vx;s.sz=vz;s.slideSpeed=Math.min(8.4,speed+1.6);}}
  if(s.slide<=0&&s.air<=0&&s.jumpCD<=0&&!visible&&speed>4&&Math.random()<dt*.13&&!blocked(p.x+b.vx*.35,p.z+b.vz*.35,p.y,.42,1.7)){s.air=.68;s.jumpCD=5+Math.random()*5;}
  if(s.slide>0){s.slide=Math.max(0,s.slide-dt);s.slideSpeed=Math.max(3,s.slideSpeed-dt*4.5);dx=s.sx*s.slideSpeed;dz=s.sz*s.slideSpeed;heading=Math.atan2(s.sx,s.sz);}if(s.air>0)s.air=Math.max(0,s.air-dt);
  {const k=s.slide>0?18:s.dodge>0?12:7;b.vx=damp(b.vx,dx,k,dt);b.vz=damp(b.vz,dz,k,dt);}
  const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;for(let k=0;k<steps;k++){let x=p.x+b.vx*h,z=p.z+b.vz*h;if(!blocked(x,p.z,0,.42,1.7))p.x=x;else{b.vx=0;s.slide=0;s.think=Math.min(s.think,.10);}if(!blocked(p.x,z,0,.42,1.7))p.z=z;else{b.vz=0;s.slide=0;s.think=Math.min(s.think,.10);}}
  const actual=Math.hypot(b.vx,b.vz);s.stuck=Math.hypot(dx,dz)>1&&actual<.25?s.stuck+dt:0;if(s.stuck>.6){s.route=[];s.think=0;s.side*=-1;if(s.cover){s.cover=null;s.coverCD=3;}}const crouched=s.state==='crouch'&&s.stanceTimer>0, jumpHeight=s.air>0?Math.sin(Math.PI*(1-s.air/.68))*.68:0;
  p.y=jumpHeight;if(b.blob){b.blob.position.y=.018-jumpHeight;b.blob.scaling.setAll(1+jumpHeight*.25);} b.root.rotation.y=smoothTurn(b.root.rotation.y,heading,dt);
  if(b.hitReact){
   const hr=b.hitReact;hr.age+=dt;const decay=Math.exp(-7.2*dt);
   const hx=p.x+hr.vx*dt,hz=p.z+hr.vz*dt;
   if(!blocked(hx,p.z,0,.42,1.7))p.x=hx;else hr.vx=0;
   if(!blocked(p.x,hz,0,.42,1.7))p.z=hz;else hr.vz=0;
   hr.vx*=decay;hr.vz*=decay;
   const kick=Math.sin(Math.PI*clamp(hr.age/hr.life,0,1));
   b.root.rotation.x=hr.pitch*kick;b.root.rotation.z=hr.roll*kick;
   if(hr.age>=hr.life){b.hitReact=null;b.root.rotation.x=0;b.root.rotation.z=0;}
  }else{b.root.rotation.x=damp(b.root.rotation.x,0,16,dt);b.root.rotation.z=damp(b.root.rotation.z,0,16,dt);}
  moveActor338(b,dt,b.vx,b.vz,{seen:visible,crouched,sliding:s.slide>0,air:s.air>0});
  if(Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<28){b.audioClock=(b.audioClock||0)-dt;if(b.audioClock<=0||!b.audioSpace){b.audioClock=.18;b.audioSpace=audioSpace(p.x,p.z);b.audioSurface=audioSurface(p.x,p.z,0);}combatAudio.movement(b,dt,{speed:actual,ground:s.air<=0,sliding:s.slide>0,crouched,surface:b.audioSurface,space:b.audioSpace});}else combatAudio.forget(b);
 }
}
const roam381={time:0,seen:{}},covers396=combat300.coverSpots(objects,blocked,botSight,clearLine,reachable);
// Bots wear the same two plates as players: they take the hit first, except one in the head.
function hurtBot396(b,d){const soak=Math.min(b.ar||0,d);b.ar=(b.ar||0)-soak;b.hp-=d-soak;}
const TAC396={speed:6.6,seconds:3.4,recharge:4.2};
function takeCover381(b,s,p,threat,toFight=false){
 s.coverCD=2;const mates=bots.filter(o=>o!==b&&o.team===b.team&&!(o.dead>0)&&o.ai?.cover).map(o=>o.ai.cover.at),at=combat300.coverPoint(covers396,p,threat,botSight,14,mates);const peek=at&&combat300.peekPoint(at,threat,botSight,blocked,clearLine);if(!at||toFight&&!peek)return false;
 const route=path(p.x,p.z,at[0],at[1]);if(!route.length)return false;
 s.cover={at,peek,threat,phase:'go',t:4,turns:1+Math.floor(Math.random()*3)};s.route=route;s.dodge=0;return true;
}
// A walk ends beside something solid when there is any near, not out in the open.
function restSpot396([x,z]){let best=null,n=3.2;for(const o of covers396){const d=Math.hypot(o.x-x,o.z-z);if(d<n){n=d;best=o;}}return best?[best.x,best.z]:[x,z];}
function leaveCover381(s,cd){s.cover=null;s.route=[];s.think=0;s.stanceTimer=0;s.coverCD=cd;if(s.last)s.memory=Math.max(s.memory,2.4);}
// Mobile CPU budget: simulate six local operators at 30 Hz and interpolate their render transforms at display rate.
// Collision, AI, damage and firing stay in the authoritative fixed-step simulation.
const botSimulation233={step:touchMode?1/30:1/60,acc:0,states:new Map(),steps:0};
function captureBotPose233(b,out={}){const p=b.root.position,r=b.root.rotation,body=b.body,blob=b.blob;out.x=p.x;out.y=p.y;out.z=p.z;out.rx=r.x;out.ry=r.y;out.rz=r.z;out.bodyY=body?.position.y??.9;out.bodyScaleY=body?.scaling.y??1;out.blobY=blob?.position.y??.018;out.blobScaleX=blob?.scaling.x??1;out.blobScaleZ=blob?.scaling.z??1;return out;}
function applyBotPose233(b,p){if(!p)return;b.root.position.set(p.x,p.y,p.z);b.root.rotation.set(p.rx,p.ry,p.rz);if(b.body){b.body.position.y=p.bodyY;b.body.scaling.y=p.bodyScaleY;}if(b.blob){b.blob.position.y=p.blobY;b.blob.scaling.x=p.blobScaleX;b.blob.scaling.z=p.blobScaleZ;}}
function lerpAngle233(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;}
function advanceBotSimulation233(dt){const step=botSimulation233.step,list=bots;for(const b of list){let state=botSimulation233.states.get(b);if(!state){state={previous:{},current:{},interpolated:{}};botSimulation233.states.set(b,state);b._simTeleport233=true;}if(b._simTeleport233){captureBotPose233(b,state.previous);captureBotPose233(b,state.current);b._simTeleport233=false;}}
 const frame366=performance.now();netFrame366=Math.round(frame366);botSimulation233.acc=Math.min(step*3,botSimulation233.acc+Math.max(0,Math.min(.1,dt)));let updates=0;while(botSimulation233.acc>=step&&updates<3){for(const b of list){const state=botSimulation233.states.get(b);applyBotPose233(b,state.current);const reuse=state.previous;state.previous=state.current;state.current=reuse;}netNow366=frame366-(botSimulation233.acc-step)*1000;botTick(step);for(const b of list){const state=botSimulation233.states.get(b);captureBotPose233(b,state.current);if(b._simTeleport233){captureBotPose233(b,state.previous);b._simTeleport233=false;}}botSimulation233.acc-=step;updates++;}botSimulation233.steps=updates;const alpha=clamp(botSimulation233.acc/step,0,1);for(const b of list){const state=botSimulation233.states.get(b);if(!state)continue;const a=state.previous,c=state.current,p=state.interpolated;p.x=lerp(a.x,c.x,alpha);p.y=lerp(a.y,c.y,alpha);p.z=lerp(a.z,c.z,alpha);p.rx=lerp(a.rx,c.rx,alpha);p.ry=lerpAngle233(a.ry,c.ry,alpha);p.rz=lerp(a.rz,c.rz,alpha);p.bodyY=lerp(a.bodyY,c.bodyY,alpha);p.bodyScaleY=lerp(a.bodyScaleY,c.bodyScaleY,alpha);p.blobY=lerp(a.blobY,c.blobY,alpha);p.blobScaleX=lerp(a.blobScaleX,c.blobScaleX,alpha);p.blobScaleZ=lerp(a.blobScaleZ,c.blobScaleZ,alpha);applyBotPose233(b,p);}}
// Separate HUD overlay: no world-space hit effect or aiming reticle changes.
let hitMarkerTTL=0,hitMarkerDuration=.22;
function clearHitMarker(){hitMarkerTTL=0;const e=$('combatHitMarker');if(e){e.setAttribute('hidden','');e.style.opacity='0';}}
function showHitMarker(head=false,eliminated=false){
 const e=$('combatHitMarker');if(!e)return;
 {const theme=activeTracerTheme(),fx=theme!=='original'?fxFor(theme):null;e.dataset.camo=fx?theme:'';e.style.color=fx&&!eliminated?(head?hitBright(fx[1]):hitTintHex(theme)):'';}
 hitMarkerDuration=eliminated?.42:head?.34:.28;hitMarkerTTL=hitMarkerDuration;
 e.dataset.kind=eliminated?'elimination':head?'headshot':'body';e.style.opacity='1';e.style.transform='translate(-50%,-50%) scale(1.45)';e.removeAttribute('hidden');
}
function advanceHitMarker(dt){
 if(hitMarkerTTL<=0)return;
 hitMarkerTTL=Math.max(0,hitMarkerTTL-dt);
 if(hitMarkerTTL<=0){clearHitMarker();return;}
 const e=$('combatHitMarker');if(e){const u=1-hitMarkerTTL/hitMarkerDuration;e.style.opacity=String(Math.min(1,hitMarkerTTL/(hitMarkerDuration*.55)));e.style.transform='translate(-50%,-50%) scale('+(1+.45*Math.pow(Math.max(0,1-u*3.2),2)).toFixed(3)+')';}
}
// One reusable world-space laser beam and contact point, independent of tracer meshes. The beam is fixed to the gun, so it swings
// with it in a reload, an inspect, a sprint or a kick. The mount (zero, a direction in the gun's own space) is only turned slowly
// so that a gun held still points at the crosshair, and quickly while aiming down the sight.
let attachmentLaser=null;
function hideAttachmentLaser(){if(attachmentLaser){if(attachmentLaser.line.isEnabled())attachmentLaser.line.setEnabled(false);if(attachmentLaser.dot.isEnabled())attachmentLaser.dot.setEnabled(false);attachmentLaser.clock=0;attachmentLaser.key='';attachmentLaser.zero=null;}}
function updateAttachmentLaser(dt,live){
 const selected=config?.laser;
 // The gun is off its firing pose: the mount keeps its angle until the gun is back.
 const busy=motion.sprinting||motion.run>.035||motion.tacBlend>.035||reloading>0||inspectTime>=0||swap342.k>0||!!frags342.pose;
 if(!live||respawn>0||!visuals?.laser||!['red_laser','tac_laser'].includes(selected)||!viewRig.isEnabled()||vfxSafe){hideAttachmentLaser();return;}
 try{
  if(!attachmentLaser){
   const start=vec(0,0,0),end=vec(0,0,-1),line=B.MeshBuilder.CreateLines('attachment laser beam',{points:[start,end],updatable:true},scene);
   line.isPickable=false;line.receiveShadows=false;line.renderingGroupId=0;line.alpha=.92;line.alwaysSelectAsActiveMesh=true;line.setEnabled(false);
   const dot=B.MeshBuilder.CreateSphere('attachment laser contact',{diameter:.045,segments:6},scene),mat=new B.StandardMaterial('laser contact emission',scene);
   mat.disableLighting=true;mat.diffuseColor=B.Color3.Black();mat.specularColor=B.Color3.Black();dot.material=mat;dot.isPickable=false;dot.receiveShadows=false;dot.renderingGroupId=0;dot.setEnabled(false);
   attachmentLaser={line,dot,mat,start,end,clock:0,key:'',distance:45,contact:false};
  }
  const a=attachmentLaser,emitter=visuals.laser;emitter.computeWorldMatrix(true);const origin=emitter.getAbsolutePosition();const ray=cam.getForwardRay(1);
  const gun=emitter.getWorldMatrix(),turn=B.Vector3.TransformNormal;
  if(!busy||!a.zero){const target=busy?vec(0,0,-1):turn(ray.origin.add(ray.direction.scale(24)).subtract(origin),B.Matrix.Invert(gun)).normalize();
   if(a.zero)a.zero.addInPlace(target.subtract(a.zero).scale(1-Math.exp(-dt*(motion.ads>0?20:3)))).normalize();else a.zero=target;}
  const direction=turn(a.zero,gun).normalize();
  if(a.key!==selected){a.key=selected;a.clock=0;a.line.color=selected==='red_laser'?new B.Color3(1,.11,.09):new B.Color3(.16,1,.24);a.mat.emissiveColor=a.line.color;}
  a.clock-=dt;
  if(a.clock<=0){a.clock=.067;const hit=scene.pickWithRay(new B.Ray(origin,direction,45),isWorldPickable);a.contact=!!(hit?.hit&&hit.pickedPoint);a.distance=a.contact?Math.min(45,B.Vector3.Distance(origin,hit.pickedPoint)):45;}
  const depth=shotDepth(origin,ray),slope=B.Vector3.Dot(direction,ray.direction);const startDistance=slope>1e-5?Math.min(.3,Math.max(.012,(.20-depth)/slope)):.012;
  if(a.distance<=startDistance+.025){a.line.setEnabled(false);a.dot.setEnabled(false);return;}
  a.start.copyFrom(origin).addInPlace(direction.scale(startDistance));a.end.copyFrom(origin).addInPlace(direction.scale(a.distance));
  B.MeshBuilder.CreateLines('attachment laser beam',{points:[a.start,a.end],instance:a.line},scene);a.line.setEnabled(true);
  const showDot=a.contact&&shotDepth(a.end,ray)>1.25; if(showDot){a.dot.position.copyFrom(a.end).addInPlace(direction.scale(-.022));}a.dot.setEnabled(showDot);
 }catch(error){hideAttachmentLaser();if(!updateAttachmentLaser.warned){updateAttachmentLaser.warned=true;console.warn('Attachment laser unavailable',error);}}
}
// v420 hit registration: the shot ray stops on the shared box colliders, which are a little larger than what is drawn and also
// close see-through gates, fences and foliage. A shot that clips a collider's top lip or side edge, hits a see-through
// obstacle, or meets the enemy's own cover within a hand's width of their hitbox now reaches the enemy.
function isEnemyHitbox(m){const b=m?.metadata?.bot;return !!b&&b.team==='red'&&b.dead<=0&&m.isEnabled();}
function bulletPassesCover(hit,hb){
 const q=hit.pickedPoint;if(!q)return false;
 if(/chain|fence|gate|grate|mesh|net|leaf|leaves|foliage|grass|ivy|twig|pine|fir|tree|bush|fern|wire|cable|rail/i.test(hit.pickedMesh?.name||''))return true;
 if(hb.distance-hit.distance<.3)return true;
 const o=objects.find(o=>Math.abs(q.x-o.x)<=o.w/2+.06&&Math.abs(q.z-o.z)<=o.d/2+.06&&q.y>=o.y-.06&&q.y<=o.y+o.h+.06);
 if(!o)return false;
 if(q.y>o.y+o.h-.2)return true;
 const ex=o.w/2-Math.abs(q.x-o.x),ez=o.d/2-Math.abs(q.z-o.z);return Math.max(ex,ez)<.14;
}
// v420 aim assist (Settings > Controls): nearest visible enemy near the crosshair. Pull while aiming or firing, a little
// look slowdown on target, and slight bullet magnetism. Never through walls: line of sight is checked against the world.
let aimFrictionMul=1;const aimLos=new Map();
function aimAssistOn(){return $('aimAssist')?.value!=='off';}
function aimSees(b,o,p,d){const now=performance.now(),c=aimLos.get(b);if(c&&now-c.t<110)return c.v;const dir=p.subtract(o).normalize();const h=scene.pickWithRay(new B.Ray(o,dir,d),m=>isWorldPickable(m)&&!m.metadata?.bot);const v=!(h?.hit&&h.distance<d-.45&&!bulletPassesCover(h,{distance:d}));aimLos.set(b,{t:now,v});return v;}
function aimAssistTarget(maxDeg,o=null,f=null){if(!o){const r=cam.getForwardRay(1);o=r.origin;f=r.direction;}let best=null,lim=maxDeg*Math.PI/180;
 for(const b of bots){if(b.team!=='red'||b.dead>0||!b.body?.isEnabled?.())continue;const c=b.body.getAbsolutePosition(),p=vec(c.x,c.y+.3*(b.body.scaling?.y||1),c.z),t=p.subtract(o),d=t.length();if(d<1.2||d>75)continue;t.scaleInPlace(1/d);
  const a=Math.acos(clamp(B.Vector3.Dot(f,t),-1,1)),reach=Math.max(lim,Math.atan(.42/d));if(a<reach&&(!best||a<best.a)&&aimSees(b,o,p,d))best={b,t,a,d,reach};}
 return best;}
function advanceAimAssist(dt){aimFrictionMul=1;if(!aimAssistOn()||!active()||respawn>0)return;const ads=!!aim,firing=!!trigger;const tgt=aimAssistTarget(ads?4.2:2.6);if(!tgt)return;
 aimFrictionMul=tgt.a<tgt.reach*.6?(ads?.68:.8):.9;if(!ads&&!firing)return;
 const f=cam.getForwardRay(1).direction,t=tgt.t,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const dy=wrap(Math.atan2(-t.x,-t.z)-Math.atan2(-f.x,-f.z)),dp=Math.asin(clamp(t.y,-1,1))-Math.asin(clamp(f.y,-1,1));
 const k=Math.min(.32,dt*(ads?(firing?3.8:2.8):1.8))*(1-.45*tgt.a/tgt.reach);yaw+=dy*k;pitch=clamp(pitch+dp*k,-1.45,1.45);}
function isWorldPickable(mesh){if(!mesh?.isPickable||!mesh.isEnabled())return false;for(let n=mesh;n;n=n.parent)if(n===viewRig)return false;return true;}
function fire(){if(reloading>0||respawn>0)return;if(!ammo){if(dryCooldown<=0){combatAudio.dry();dryCooldown=.35;if(feelProfile)gunfeel.impulse(shotFeel,feelProfile,{dry:true,ads:motion.ads,reduced:$('reducedMotion').value==='on'});}return;}ammo--;visuals?.onShot?.();firedAt233=sustainClock233;play339.shot=1;if(play339.file?.cycle&&ammo)play339.cycle=0;const spreadMul300=combat300.spread(recoil300,!!aim,Math.hypot(motion.vx||0,motion.vz||0),motion.ground===false);combatAudio.shot(weapon.cat,stats.silenced,audioShelter(cam.position.x,cam.position.z,cam.position.y),weapon.id);const kick=(motion.body<1.5?stats.crouchRecMul:1);if(feelProfile){gunfeel.impulse(shotFeel,feelProfile,{last:ammo===0,ads:motion.ads,crouch:kick,reduced:$('reducedMotion').value==='on'});}combat300.shot(recoil300,stats,{aim:!!aim,crouch:kick});flash=0;/* 1.9.8: no first-person muzzle billboard; it caused the oversized white polygon on mobile. */const count=stats.pellets||1,turn397=Math.random()*6.283,side397=count>1&&cam.getDirection(B.Axis.X),up397=count>1&&cam.getDirection(B.Axis.Y);let hits=0,head=false,eliminated=false,hitFxShown=new Set(),start=null;const shell415=[];for(let i=0;i<count;i++){const ray=cam.getForwardRay(stats.rng);let px=0,py=0;/* accuracy arrives with the sights, not with the button */let spread=lerp(stats.sp,stats.ads,motion.ads)*spreadMul300;if(count>1){[px,py]=combat300.pellet(i,count,turn397);ray.direction.addInPlace(side397.scale(px*spread/2)).addInPlace(up397.scale(py*spread/2));}else ray.direction.addInPlace(vec((Math.random()-.5)*spread,(Math.random()-.5)*spread,(Math.random()-.5)*spread));ray.direction.normalize();if(count<2&&aimAssistOn()){/* pellets are never pulled in: that made a shell land in one point */const mg=aimAssistTarget(aim?1.25:.85,ray.origin,ray.direction);if(mg&&!scene.pickWithRay(ray,isEnemyHitbox)?.hit)ray.direction.copyFrom(mg.t);}let hit=scene.pickWithRay(ray,isWorldPickable);{const hb=hit?.hit&&!hit.pickedMesh?.metadata?.bot?scene.pickWithRay(ray,isEnemyHitbox):null;if(hb?.hit&&hb.distance>hit.distance&&bulletPassesCover(hit,hb))hit=hb;}{try{if(!start){viewRig.computeWorldMatrix(true);if(visuals?.root&&visuals?.tipLocal){visuals.root.computeWorldMatrix(true);start=B.Vector3.TransformCoordinates(vec(...visuals.tipLocal),visuals.root.getWorldMatrix());}else start=B.Vector3.TransformCoordinates(vec(...(visuals?.tip||[0,0,-.5])),viewRig.getWorldMatrix());}const end=hit?.hit&&hit.pickedPoint?hit.pickedPoint:ray.origin.add(ray.direction.scale(Math.min(75,stats.rng)));const tracerStart=start.clone(),toEnd=end.clone().subtract(start);if(toEnd.length()>.001)tracerStart.addInPlace(toEnd.normalize().scale(.045));addTracer(tracerStart,end,activeTracerTheme(),false,count>1?i+1:0);if(count>1)shell415.push({x:px,y:py,p:end,dist:B.Vector3.Distance(ray.origin,end),n:hit?.hit&&hit.pickedPoint&&!hit.pickedMesh?.metadata?.bot?hit.getNormal(true):null,hit});if(i===0){net233?.shot(start,end);tapeShot368(playerCallsign,end,hit?.pickedMesh?.metadata?.bot);}if(i===0){premiumMuzzle(start,activeTracerTheme());pulseMuzzleLight430(start);ejectBrass430(start);}if(count>1&&i===count-1){const f=cam.getForwardRay(1).direction;shellMore415(start,ray.origin,f,side397,up397,spread,shell415,activeTracerTheme());shellBlast415(start,f,activeTracerTheme(),false,!!stats.silenced,motion.ads);}}catch(e){console.warn('Tracer unavailable',e);}}let b=hit?.pickedMesh?.metadata?.bot;if(b&&b.team==='red'&&b.dead<=0){const high=hit.pickedPoint.y-b.root.position.y>1.45*(b.body.scaling.y||1);if(!hitFxShown.has(b)){addImpact(hit.pickedPoint,activeTracerTheme(),true,hit,high);hitFxShown.add(b);}head||=high;const dmg233=stats.dmg*(high?stats.hs:1)*combat300.falloff(weapon.cat,hit.distance);if(b.net){const c=netClaims233.get(b)||{d:0,hd:0};c.d+=dmg233;if(high)c.hd+=dmg233;netClaims233.set(b,c);hits++;}else{hurtBot396(b,dmg233);if(b.ai){b.ai.hurt=4.5;if(!b.ai.seen){b.ai.last=[cam.position.x,cam.position.z];b.ai.memory=Math.max(b.ai.memory,2.4);b.ai.think=0;}}hits++;if(b.hp<=0){killBot(b,playerCallsign,high);kills++;ammoBonus233();progressKill233(high);eliminated=true;visuals?.onKill();showCamoKill(high,b);}}}else if(hit?.hit&&!b){if(i>0&&hit.pickedPoint)addImpact(hit.pickedPoint,activeTracerTheme(),false,hit,false,i);if(i===0&&hit.pickedPoint){addImpact(hit.pickedPoint,activeTracerTheme(),false,hit,false,0,count>1?clamp(stats.sp*hit.distance/.6,1.5,2.4):0);const q=hit.pickedPoint,metal=objects.some(o=>!['wood','concrete'].includes(o.kind)&&Math.abs(q.x-o.x)<=o.w/2+.13&&Math.abs(q.z-o.z)<=o.d/2+.13&&q.y>=o.y-.13&&q.y<=o.y+o.h+.13);combatAudio.impact(metal,audioSpace(q.x,q.z));}}}if(netClaims233.size){for(const [nb,c] of netClaims233)net233?.hit(nb.net.pid,Math.round(c.d*10)/10,c.hd>c.d/2);/* one stray pellet in the head does not skip the plates */netClaims233.clear();}if(hits){showHitMarker(head,eliminated);combatAudio.hit(head);if(eliminated)combatAudio.kill();}if(!ammo)reload();}
function inspectWeapon(){if(active()&&respawn<=0&&!hanging422()&&reloading<=0&&!swap342.dir&&!throwing343()&&!motion.sprinting&&!motion.mantle&&!trigger&&!aim&&play339.cycle<0&&play339.file?.look){inspectTime=inspectTime>=0?-1:0;combatAudio.reload();}}
function reload(){if(active()&&respawn<=0&&!hanging422()&&reloading<=0&&ammo<stats.mag&&reserve>0&&!motion.mantle&&!swap342.dir&&!throwing343()){inspectTime=-1;{const f=play339.file;play339.kind=!ammo&&f?.empty?'empty':'tac';play339.filled=false;play339.cycle=-1;const c=f?.[play339.kind];reloadTotal=reloading=stats.rld/1000*(c?c.dur*1000/weapon.rld:1);}fireReady=.12;combatAudio.reload();}}
// Out of combat the reserve is topped up after RESUPPLY_DELAY233 s without firing or being hit, and each elimination adds one
// magazine. Health never comes back within a life, for players and bots alike: only a respawn brings it.
const RESUPPLY_DELAY233=5;let sustainClock233=0,hurtAt233=-99,firedAt233=-99,toastTimer233=0;
function hudToast233(text,ms=1600){let e=document.getElementById('hofToast');if(!e){e=document.createElement('div');e.id='hofToast';e.setAttribute('role','status');e.style.cssText='position:fixed;left:50%;top:25%;transform:translateX(-50%);z-index:40;pointer-events:none;font:700 13px/1 "HOF Tactical",sans-serif;letter-spacing:.18em;color:#f0d38f;background:rgba(0,0,0,.55);border:1px solid rgba(240,211,143,.35);padding:8px 14px;transition:opacity .25s';document.body.appendChild(e);}e.textContent=text;e.style.opacity='1';e.hidden=false;clearTimeout(toastTimer233);toastTimer233=setTimeout(()=>{e.style.opacity='0';},ms);}
function ammoBonus233(){if(!stats?.mag||reserve>=stats.res)return;reserve=Math.min(stats.res,reserve+stats.mag);hudToast233('+1 MAGAZINE');}
function advanceSustain233(dt){sustainClock233+=dt;
 if(sustainClock233-Math.max(firedAt233,hurtAt233)<RESUPPLY_DELAY233)return;if(parked342)parked342.reserve=parked342.stats.res;
 if(stats?.res&&reserve<stats.res&&reloading<=0){const low=reserve+ammo<stats.mag*2;reserve=stats.res;if(low)hudToast233('AMMO RESUPPLIED');}}
function tick(dt){syncMenuSharp324();if(film368){advanceFilm368(dt);return;}tapeFilm368(dt);
 elapsed+=dt;advanceMode394(dt);advanceHitMarker(dt);advanceAimAssist(dt);advanceMuzzleLight430(dt);advanceBrass430(dt);advanceKillUI(dt);advanceFrags342(dt);damageTime=Math.max(0,damageTime-dt*2.2);incoming=incomingFX.step(incoming,dt);damageKick=incoming.kick;whizzCooldown=Math.max(0,whizzCooldown-dt);dryCooldown=Math.max(0,dryCooldown-dt);if(!net233&&(elapsed>=matchRules.seconds||blue>=matchRules.score||red>=matchRules.score)){endMatch();return;}
 if(respawn>0){$('scopeOverlay').hidden=true;$('scopeDot').hidden=true;advanceDead343(dt);advanceBotSimulation233(dt);showHud();return;}
 if(air419.me){flyOwn419(dt,clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+stickX,-1,1),clamp((keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+stickZ,-1,1));advanceBotSimulation233(dt);showHud();if(touchMode)updateControls();return;}
 advanceSustain233(dt);if(hanging422()){trigger=shotQueued=aim=false;reloading=0;inspectTime=-1;}
 const x=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+stickX,z=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+stickZ;
 const jump=jumpQueued; if(jump&&motion.slide>0)touchCrouch=false;
 // Hold crouch (key C or the touch button) to go prone; Z / left Ctrl toggles prone directly.
 {const now=performance.now();if(!proneHoldDone&&keys.has('KeyC')&&now-crouchKeyAt>380){proneHoldDone=true;proneQueued=true;}for(const c of contacts.values())if(c.role==='touchCrouch'&&!c.proneDone&&now-(c.t0||now)>380){c.proneDone=true;proneQueued=true;touchCrouch=false;}if(proneQueued&&!motion.prone)touchCrouch=false;}
 advanceSwap342(dt);if(matchRules.guns)advanceLadder394();
 if(inspectTime>=0){if(trigger||shotQueued||aim||reloading>0||jump||motion.sprinting||motion.mantle||!play339.file?.look)inspectTime=-1;else{const c=play339.file.look;inspectTime+=dt/c.dur;combatAudio.reloading(inspectTime,weapon.cat,weapon.id,c.cues);if(inspectTime>=1)inspectTime=-1;}}
 stepMotion(motion,{x,z,yaw,weight:stats.spd,sprint:(keys.has('ShiftLeft')||keys.has('ShiftRight')||touchSprint||(touchMode&&(stickZ>.86||(motion.sprinting&&stickZ>.45))))&&!trigger&&!shotQueued,crouch:(keys.has('KeyC')&&!motion.prone)||touchCrouch,crouchPress:crouchQueued,tacPress:tacQueued,pronePress:proneQueued,autoTac:true,tireless:hasPerk356('runner'),touch:touchMode,fire:trigger||shotQueued,jump,aim:aim&&swap342.dir<=0&&!throwing343(),adsSpeed:stats.adsSpeed,reload:reloading>0},playerCollision235,dt);if(air419.chute)glide419(x,z,dt);
 if(motion.mantle&&!trigger)shotQueued=false;
 jumpQueued=crouchQueued=tacQueued=proneQueued=false;feet=motion.y;velX=motion.vx;velZ=motion.vz;vy=motion.vy;
 const f=gunfeel.advance(shotFeel,dt);const clip339=advanceClip339(dt),p=pose(motion,0,reloading>0&&!play339.file?1-reloading/reloadTotal:-1,lookDX,lookDY,dt,$('reducedMotion').value==='on',weapon.cat==='pistol'||weapon.slot==='secondary',weapon.cat);lookDX=damp(lookDX,0,22,dt);lookDY=damp(lookDY,0,22,dt);
 {const k=combat300.kick(recoil300,dt),calm=$('reducedMotion').value==='on'?.35:touchMode?.6:1,w=combat300.sway(aimSway,dt,{mul:(stats.swayMul||1)*calm,hold:keys.has('ShiftLeft')||keys.has('ShiftRight'),speed:Math.hypot(velX,velZ),low:motion.body<1.5}),on=visuals?.sight?.magnified?motion.ads:0;pitch=clamp(pitch+k.pitch,-1.45,1.45);yaw+=k.yaw;aimSway.yaw=w.yaw*on;aimSway.pitch=w.pitch*on;}
 cam.position.set(motion.x,feet+p.eye,motion.z);const peek363=advancePeek363(dt,p.eye);syncCamera();const playerSurface=audioSurface(motion.x,motion.z,feet);vfxStepClock=Math.max(0,vfxStepClock-dt);if(vfxStepClock===0&&motion.ground&&!motion.mantle&&Math.hypot(velX,velZ)>1.6&&playerSurface==='wet'&&appliedRender?.q!=='low'){vfxStepClock=.25;hitFx344(vec(motion.x,feet+.04,motion.z),vec(0,1,0),'step');}combatAudio.movement('player',dt,{speed:Math.hypot(velX,velZ),ground:motion.ground&&!motion.mantle,sliding:motion.slide>0,crouched:motion.body<1.5,surface:playerSurface,local:true,phase:motion.sprinting?motion.phase:undefined});cam.rotation.z=p.roll*(1-motion.ads)+peek363*PEEK363.roll*($('reducedMotion').value==='on'?.4:1)+($('reducedMotion').value==='on'?0:damageKick*(.55*Math.sin(damageAngle)+.22*Math.cos(damageAngle))+f.rz*.9);chuteView420(dt);
 // The shoulder takes the shot: the whole upper body rocks back and down, and leans into a long burst.
 if($('reducedMotion').value!=='on'){const back=f.b*.045+Math.max(0,f.z)*.45;cam.rotation.x-=f.rx*.09-f.b*.004;cam.position.x+=Math.sin(yaw)*back;cam.position.z+=Math.cos(yaw)*back;cam.position.y-=f.b*.016+f.z*.16;}
 shakeFrag342();const adsFov=stats.fov*Math.PI/180;
 // The zoom is driven by the ADS blend itself, plus a small punch outwards on each shot.
 cam.fov=gameplayFov($('playerFov').value,adsFov,motion.ads,p.fov,!!visuals?.sight?.magnified,$('adsFovMode').value==='independent')*(1+($('reducedMotion').value==='on'?0:f.z*.14));
 const sight=visuals?.sight,ads=motion.ads;const gunFov=sight?.iron?IRON_FOV:adsFov,projection=viewmodelProjection(cam.fov,gunFov,ads,!!sight?.magnified,$('playerFov').value);viewProjection.scaling.set(projection.scale,projection.scale,VIEW_Z350);const scopeIn=sight?.magnified?clamp((ads-.62)/.36,0,1):0,scoped=scopeIn>=1;hudHidden($('scopeOverlay'),!(scopeIn>0));const dot=$('scopeDot');hudHidden(dot,!(sight&&!sight.iron&&!sight.magnified&&ads>.94));{const off=!dot.hidden,r=sight?.reticles;if(r&&sight.reticleOff!==off){sight.reticleOff=off;for(const m of r)m.isVisible=!off;if(sight.hole)sight.hole.isVisible=off;}}dot.classList.toggle('ring-cross',!!sight?.cross);{const run=Math.min(1,Math.hypot(velX,velZ)/5),beat=performance.now()*.0052;modules['optics370.js'].update($('scopeOverlay'),dot,sight,scopeIn>0,scopeIn>0?{x:-lookDX*36+Math.sin(beat)*run*1.5,y:lookDY*36+Math.abs(Math.cos(beat))*run*1.3-(f.rx||0)*30}:null,scopeIn);}
 // The cosmetic recoil is applied before positioning around the sight anchor. ADS camera distance is stable.
 const bounds=visuals?.bounds||((CALIBRATION[weapon.id]||catalog.WEAPON_SOCKETS[weapon.id])?.bounds);const attenuation=1-.60*ads;
 viewRig.rotationQuaternion=B.Quaternion.RotationAxis(vec(1,0,0),p.rx*(1-ads)).multiply(B.Quaternion.RotationAxis(vec(0,1,0),p.ry*(1-ads))).multiply(B.Quaternion.RotationAxis(vec(0,0,1),p.rz*(1-ads)));
 if(!scoped)viewRig.rotationQuaternion=viewRig.rotationQuaternion.multiply(B.Quaternion.RotationYawPitchRoll(f.ry*attenuation,f.rx*attenuation,f.rz*attenuation));
 // Peek: the gun trails the shoulder on the way out, dips, and cants a little into the lean.
 if(!scoped&&motion.peekS&&(motion.peek||motion.peekS.v)&&$('reducedMotion').value!=='on'){const v=motion.peekS.v;viewRig.rotationQuaternion=viewRig.rotationQuaternion.multiply(B.Quaternion.RotationYawPitchRoll(v*.012*attenuation,-Math.abs(v)*.007*attenuation,v*.016*attenuation-motion.peek*.06*(1-ads)));}
 // Sights lag a turn slightly and settle when it stops, instead of being welded to the screen.
 if(!scoped&&ads>0)viewRig.rotationQuaternion=viewRig.rotationQuaternion.multiply(B.Quaternion.RotationYawPitchRoll(motion.swayX*.16*ads,motion.swayY*.12*ads,motion.swayX*.22*ads));
 // Tip the gun so the line from its rear sight to its front sight runs down the view axis.
 if(sight?.pitch)viewRig.rotationQuaternion=B.Quaternion.RotationAxis(vec(1,0,0),sight.pitch*ads).multiply(viewRig.rotationQuaternion);
 // The weapon rolls into the shoulder on its way up to the eye and levels out as the sights line up.
 if($('reducedMotion').value!=='on'&&ads>0&&ads<1)viewRig.rotationQuaternion=B.Quaternion.RotationAxis(vec(0,0,1),.13*Math.sin(Math.PI*ads)*(1-ads*.5)).multiply(viewRig.rotationQuaternion);
 // The hip pose places the firing hand, not the model's origin, so every weapon sits in the hands at the same spot.
 {const g=armAssets[0]?.gripPoint339,o=g?spin323(viewRig.rotationQuaternion,g):vec(0,0,0);const h=hold339();p.x+=h[0]-o.x;p.y+=h[1]-o.y-4*RAISE339[0]*ads;p.z+=h[2]-o.z-4*RAISE339[1]*ads;viewRig.position.set(p.x,p.y,p.z);}
 if(sight){const q=vec(...sight.center),r=vec(0,0,0);q.rotateByQuaternionToRef(viewRig.rotationQuaternion,r);const stableZ=stableAdsZ(sight,bounds,cam.minZ,gunFov),depth=stableZ+sight.center[2];viewRig.position.set(lerp(p.x,-r.x,ads),lerp(p.y,-r.y,ads),lerp(p.z,depth-r.z,ads));}if(!scoped){viewRig.position.z+=f.z*(1.9-.8*ads)+f.b*.034;viewRig.position.y+=f.rx*.01*ads-f.b*.006*(1-ads);if($('reducedMotion').value!=='on'){viewRig.position.y-=incoming.kick*.22*(1-ads);viewRig.position.z-=incoming.kick*.35*(1-ads);}}if(clip339)moveGun339();poseSwap342();viewRig.setEnabled(!scoped);
 // The reticle is glass in the sight: a kick carries both. Small sway leaves it on the point of aim.
 if(!dot.hidden){const q=vec(0,0,0);vec(...sight.center).rotateByQuaternionToRef(viewRig.rotationQuaternion,q);q.addInPlace(viewRig.position);const k=50/Math.max(.03,-q.z)/Math.tan(projection.fov/2),x=q.x*k,y=-q.y*k,far=Math.hypot(x,y),m=far>.4?1-.4/far:0;dot.style.setProperty('--ring-size',Math.max(3,Math.min(60,sight.clearHeight*k*(sight.cross?1:.84)))+'vh');dot.style.translate=(x*m).toFixed(2)+'vh '+(y*m).toFixed(2)+'vh';}
 animateSprintArms(p.supportDrop);if(clip339)moveHands339();{const n=frags342.pose?.blend||0;aimForearms339(Math.max(n,supportCarry(p.supportDrop,0).blend));poseShotArms(f);settleForearms323(dt,Math.max(n*.55,p.supportDrop));holdFrag343(dt);}poseHang422(dt);
 flash=0;if(muzzleFlash.isEnabled())muzzleFlash.setEnabled(false);if(flashLight.intensity!==0)flashLight.intensity=0;
 nextShot=trigger&&stats.auto?nextShot-dt:Math.max(0,nextShot-dt);fireReady=Math.max(0,fireReady-dt);
 if(motion.sprinting)fireReady=Math.max(fireReady,motion.mode==='tactical'?.17:.12);
 {const r300=combat300.recover(recoil300,dt);if(r300)pitch=clamp(pitch-r300,-1.45,1.45);yaw-=recoil300.back;}// Shots run on a clock: the part of a frame past the due time carries over, so the fire rate is the same at 30 and 144 fps.
 const canFire=()=>fireReady<=0&&!motion.sprinting&&!motion.mantle&&reloading<=0&&!swapping342()&&!throwing343()&&sighted396();if(!canFire())nextShot=Math.max(0,nextShot);
 while((trigger||shotQueued)&&nextShot<=0&&canFire()){shotQueued=false;fire();nextShot+=60/stats.rpm;if(!stats.auto||!ammo){trigger=trigger&&stats.auto;break;}}
 advanceFire396(dt);
 if(reloading>0){reloading-=dt*(hasPerk356('hands')?1.4:1);const clip=play339.file?.[play339.kind],u=1-Math.max(0,reloading)/reloadTotal;combatAudio.reloading(u,weapon.cat,weapon.id,clip?.cues);
  // The rounds count once the magazine is home; the last moments can be cut short by firing, aiming or running.
  if(!play339.filled&&u*(clip?.dur||1)>=(clip?.seat??1)){play339.filled=true;const n=Math.min(stats.mag-ammo,reserve);ammo+=n;reserve-=n;}
  if(reloading<=0||clip&&u*clip.dur>=clip.ready&&(trigger||shotQueued||aim||keys.has('ShiftLeft')||touchSprint))reloading=0;}
 advanceBotSimulation233(dt);showHud();if(touchMode)updateControls();
}
// Peek: the head and the gun lean out sideways, the feet stay. -1 left, 1 right. Shots start at the camera, bots aim at it,
// and other players see the body lean (flags 256 and 512), so whoever peeks can be hit.
const PEEK363=Object.freeze({out:.42,down:.05,roll:.13,body:.24});
// The weight shifts out and settles: soft start, soft stop, no swing past the end (a critically damped spring).
function springPeek363(o,want,dt){for(let left=dt;left>1e-6;){const h=Math.min(left,1/90);left-=h;o.v+=(256*(want-o.k)-32*o.v)*h;o.k+=o.v*h;}if(Math.abs(o.k-want)<.002&&Math.abs(o.v)<.02){o.k=want;o.v=0;}return o.k;}
function advancePeek363(dt,eye){
 const free=motion.ground&&!motion.prone&&!motion.mantle&&!(motion.slide>0)&&!motion.sprinting;if(!free)touchPeek=0;
 const want=free?clamp((keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0)+touchPeek,-1,1):0,side=Math.sign(want),rx=Math.cos(yaw),rz=-Math.sin(yaw);
 let room=0;while(side&&room<1&&!blocked(motion.x+rx*side*PEEK363.out*(room+.25),motion.z+rz*side*PEEK363.out*(room+.25),feet+eye-.2,.14,.3))room+=.25;// the head never enters a wall
 const k=motion.peek=springPeek363(motion.peekS??={k:0,v:0},want*room,dt);if(!k)return 0;
 cam.position.x+=rx*k*PEEK363.out;cam.position.z+=rz*k*PEEK363.out;cam.position.y-=Math.abs(k)*PEEK363.down;return k;
}
// Touch and mouse are independent: a failed/absent Pointer Lock never pauses mobile.
function resetInput(){clearHitMarker();cancelFrag343();shotFeel=gunfeel.create();benchFeel=gunfeel.create();inspectTime=-1;keys.clear();trigger=aim=shotQueued=mouseHeld=touchCrouch=touchSprint=false;touchPeek=0;stickX=stickZ=0;jumpQueued=crouchQueued=false;lookDX=lookDY=0;clearTouchContacts();$('moveKnob').style.transform='translate(-50%,-50%)';updateControls();}
function startInput(){if(!playing||matchEnd)return;paused=false;$('pause').hidden=true;updateControls();}
function captureMouse(){if(touchMode||!active()||typeof canvas.requestPointerLock!=='function')return;try{const result=canvas.requestPointerLock();if(result?.catch)result.catch(()=>updateControls());}catch{updateControls();}}
// 3.4.2 two weapons. The gun in hand lives in the weapon globals; the other one waits here complete (model, ammo, reload
// clip), so a swap loads nothing. k: how far the gun is out of view, dir: 1 going down, -1 coming up.
let parked342=null,second376=false;/* the second gun is in the hands */const swap342={dir:0,k:0},SWAP_DOWN342=.16;
function stowKit342(){for(const n of Object.values(parts339||{}))n.setEnabled(true);// a reload cut short can leave the magazine out
 if(play339.prop){play339.prop.setEnabled(false);play339.prop.parent=null;}Object.assign(play339,{clip:null,weight:0,cycle:-1,shot:0});visuals?.lit?.(false);gunFitRoot.parent=null;gunFitRoot.setEnabled(false);
 const kit={weapon,config,stats,feelProfile,ammo,reserve,visuals,gunAssets,gun,gunFitRoot,parts339,play339};visuals=gunAssets=gun=gunFitRoot=parts339=null;play339=newPlay342();return kit;}
function drawKit342(kit){({weapon,config,stats,feelProfile,ammo,reserve,visuals,gunAssets,gun,gunFitRoot,parts339,play339}=kit);
 gunFitRoot.parent=viewRig;gunFitRoot.setEnabled(true);visuals?.lit?.(true);if(play339.prop)play339.prop.parent=viewRig;positionArms();for(const a of armAssets)a.clip339=0;shotFeel=gunfeel.create();combat300.reset(recoil300);}
function swapKits342(){second376=!second376;const next=parked342;parked342=stowKit342();drawKit342(next);}
// The other gun is drawn once behind the cover, in the hands and in their light: its shaders depend on both, and built any
// other way the first swap waits for new ones with nothing in the hands.
async function warmParked342(go){if(!go()||!parked342)return;const back=second376;swapKits342();
 try{const L=gunFitRoot.getChildMeshes().filter(m=>m.material&&m.isEnabled()&&m.getTotalVertices());while(go()&&!L.every(m=>m.isDisposed()||m.isReady(true)))await new Promise(ok=>setTimeout(ok,30));if(go())await new Promise(ok=>warmShaders350(L,ok,2));}
 finally{if(parked342&&second376!==back)swapKits342();}}
function dropParked342(){const k=parked342;parked342=null;second376=false;swap342.dir=swap342.k=0;if(k)dropKit343(k);}
function dropKit343(k){k.visuals?.dispose?.();k.gunAssets?.dispose?.();k.play339.prop?.dispose(false,true);k.gunFitRoot.dispose();}
// Both guns are ready before the match starts. Without the second the match goes on with one gun. A newer
// call, or leaving the match, ends this one.
async function setupKits342(){
 const run=++rekit343.run,live=()=>run===rekit343.run,use=w=>{weapon=w;config=normalize(catalog,w,profiles[w.id]);stats=derive(catalog,w,config);feelProfile=gunfeel.profile(w,stats,config);};
 dropParked342();const nades=loadFrags342();loadSupport357();if(!playing){clearFrags342();selectPrimary342();readLoadout();}rekit343.built=kitKey343();
 const rung=matchRules.guns?ladder394.on=Math.min(net233?.players?.find(p=>p.pid===net233.pid)?.k||0,LADDER394.length-1):-1,side=rung<0?pick342('secondary'):gun394(ladder394.next=rung+1);fetch(weaponUrl355(side)).catch(()=>{});
 use(rung<0?pick342('primary'):gun394(rung));await setupGun(false);if(!live()||!gunFitRoot)return;const main=stowKit342();
 try{use(side);await setupGun(false);
  if(live()&&gunFitRoot){await Promise.race([Promise.all(gunFitRoot.getChildMeshes().map(m=>m.material?.forceCompilationAsync?.(m).catch(()=>{}))),new Promise(ok=>setTimeout(ok,2500))]);if(live())parked342=stowKit342();}
 }catch(e){console.warn('Second weapon unavailable',e);}
 await nades;if(!live())return dropKit343(main);drawKit342(main);
 const nade=[frags342.held[0],frags342.mesh].filter(Boolean).map(s=>{const m=s.clone('warm',s.parent);m.position.y=-9;m.setEnabled(true);return m;});warmShaders350(nade,()=>nade.forEach(m=>m.dispose()));
}
// 3.4.3 another loadout picked during the match: its guns load while you are down, and you come back once they are ready.
const rekit343={want:false,busy:false,fresh:false,built:'',run:0};
const kitKey343=()=>JSON.stringify(SLOTS343.map(slot=>{const w=pick342(slot);return [w.id,normalize(catalog,w,profiles[w.id])];}));
function advanceDead343(dt){const R=rekit343;
 if(R.want&&!R.busy&&respawn<2){R.want=false;R.busy=R.fresh=true;net233?.kit?.(window.hofGame.loadout());setupKits342().catch(e=>console.warn('Loadout change failed',e)).finally(()=>{R.busy=false;});}
 respawn-=dt;if(R.want||R.busy)respawn=Math.max(.01,respawn);if(respawn>0){advanceOwnDeath337(dt);return;}
 spawnPlayer();net233?.spawned();if(R.fresh){R.fresh=false;loadOwnBody337();}}
const life343=dead=>document.body.classList.toggle('hof-dead',dead);
// 3.94 game modes. Gun Game: the kills of a player are the step of the ladder they stand on, so nothing extra goes over the network.
const LADDER394=['mp5','ak47','vector','spas12','scarl','p90','m16','m1014','m249','m24','deagle','usp'],ladder394={on:0,next:0,busy:false};
const gun394=n=>catalog.WEAPONS.find(w=>w.id===LADDER394[Math.min(n,LADDER394.length-1)]),myRung394=()=>Math.min(playerCallsign.rung||0,LADDER394.length-1);
function score394(by,team){
 if(matchRules.zones||matchRules.air&&by?.team!==team)return;// a rocket scores for nobody
 if(!matchRules.guns){if(team==='blue')blue++;else red++;return;}
 if(by?.team===team){by.rung=(by.rung||0)+1;if(by.net&&!by.net.ai)by.net.next={weapon:gun394(by.rung).id,up:1};if(by===playerCallsign&&by.rung<LADDER394.length)hudToast233(gun394(by.rung).name);}
 const best=t=>Math.min(matchRules.score,Math.max(0,...[playerCallsign,...bots].filter(p=>p.team===t).map(p=>p.rung||0)));blue=best('blue');red=best('red');
}
// A bot changes its gun when it comes back, not in the open: the model loads while nobody looks.
async function regear394(b){
 if(b.regear||!b.gear||b.net&&!b.net.ai||!playing&&!deploying)return;const kit=matchRules.guns?{weapon:gun394(b.rung||0).id,camo:'original',up:1}:b.net?null:BOT_KITS233[(b.index??0)%BOT_KITS233.length];
 if(!kit||b.botWeapon?.id===kit.weapon)return;b.regear=true;
 try{if(b.net){b.net.next=kit;await rearm343(b);}else{const old=b.gear;await equipBot(b,b.index,kit);dropGear343(old);if(b.root.isDisposed())dropGear343(b.gear);}}catch(e){console.warn('Bot gun',e);}finally{b.regear=false;}
}
// The next gun is built out of sight while the current one is in use, then waits like the second gun of a normal match.
async function park394(rung){
 const w=gun394(rung),run=rekit343.run,live=()=>run===rekit343.run&&playing&&!matchEnd,conf=normalize(catalog,w,profiles[w.id]),skin=camos(catalog,w).find(x=>x.id===conf.camo),sockets=CALIBRATION[w.id]||catalog.WEAPON_SOCKETS[w.id]||{},fit=catalog.WEAPON_GLB_FIT[w.id];
 const hide=new B.TransformNode('next gun',scene),root=new B.TransformNode('weapon fit',scene);hide.parent=viewRig;hide.position.y=-9;root.parent=hide;let base=null,built=null,kit=null;
 try{
  base=await assetWithTimeout('assets/models/weapons/'+weaponFile370(w),root,12000);if(fit){base.root.position=vec(...fit.pos);base.root.scaling.setAll(fit.scale);base.root.rotation.y=fit.rotY||0;}
  built=await buildWeaponVisuals(B,scene,root,base,w,sockets,conf,skin,asset,{safe:new URLSearchParams(location.search).get('safe')==='1',lite:appliedRender?.q==='low'});
  while(live()&&(swap342.dir||swap342.k||!gunFitRoot))await new Promise(ok=>setTimeout(ok,60));if(!live())throw 0;
  // No wait from here to the end of the block: the hands never see that the globals held another gun.
  const hand={weapon,config,stats,feelProfile,ammo,reserve,visuals,gunAssets,gun,gunFitRoot,parts339,play339};
  weapon=w;config=conf;stats=derive(catalog,w,conf);feelProfile=gunfeel.profile(w,stats,conf);ammo=stats.mag;reserve=stats.res;gunAssets=base;gun=base.root;gunFitRoot=root;visuals=built;
  try{rigGun394(root,w,false);kit=stowKit342();}finally{({weapon,config,stats,feelProfile,ammo,reserve,visuals,gunAssets,gun,gunFitRoot,parts339,play339}=hand);visuals?.lit?.(true);}
  root.parent=hide;root.setEnabled(true);const L=root.getChildMeshes().filter(m=>m.material&&m.getTotalVertices()),until=performance.now()+4000;
  while(live()&&performance.now()<until&&!L.every(m=>m.isReady(true)))await new Promise(ok=>setTimeout(ok,50));
  if(live())await new Promise(ok=>{warmShaders350(L,ok,2);setTimeout(ok,1000);});if(!live())throw 0;
  root.parent=null;root.setEnabled(false);parked342=kit;ladder394.next=rung;
 }catch(e){if(e)console.warn('Next gun',w.id,e);if(kit)dropKit343(kit);else{built?.dispose?.();base?.dispose?.();root.dispose();}ladder394.wait=performance.now()+1500;}
 finally{hide.dispose();}
}
function advanceLadder394(){
 const G=ladder394,want=myRung394();
 if(second376&&swap342.dir<1){const old=parked342;parked342=null;second376=false;G.on=G.next;if(old)dropKit343(old);}
 if(parked342){if(G.next<=want&&!swap342.dir)swapWeapon342(true);return;}
 if(G.busy||second376||G.on>=LADDER394.length-1||performance.now()<(G.wait||0))return;
 G.busy=true;fetch(weaponUrl355(gun394(G.on+2))).catch(()=>{});park394(Math.max(want,G.on+1)).finally(()=>{G.busy=false;});
}
// Hardpoint. Where the points are follows from the match clock, so every device agrees without a message; whose they are the host tells with the score.
const ZONE394={r:5,every:60,take:1.2,harbor:[[[-18,0],[0,0],[18,0]],[[-14,8],[0,-14],[14,-8]],[[-16,-14],[0,10],[18,8]]],bday:[[[-14.4,-1.2],[0,20],[14.4,0]],[[-14.4,-19.6],[0,-20],[15.6,-19]],[[-15,19],[0,-1.8],[15,20.2]]]},zone394={at:-1,list:[],t:0,got:{blue:0,red:0}};
const zones394=()=>ZONE394[modules['graphics.js']?.MAP300||'harbor'];
const inZone394=(z,p)=>p.y<1.6&&Math.hypot(p.x-z.p[0],p.z-z.p[1])<ZONE394.r;
// Three points at a time. A team alone in one takes it after a moment and keeps it until the others do the same; nobody gets anything from a point both stand in.
function hold394(z,dt){
 let mine=respawn<=0&&health>0&&inZone394(z,{x:motion.x,y:feet,z:motion.z}),theirs=false;for(const b of bots)if(!(b.dead>0)&&!b.net?.hidden&&inZone394(z,b.root.position)){if(b.team==='blue')mine=true;else theirs=true;}
 const by=mine===theirs?'':mine?'blue':'red';z.fight=mine&&theirs;if(!by||by===z.own){z.take=0;return;}
 if((z.take+=dt)>=ZONE394.take){z.own=by;z.take=0;}
}
const held394=team=>zone394.list.filter(z=>z.own===team&&!z.fight).length,look394=z=>z.fight?'fight':z.own;
const ZONE_RGB394={'':[.95,.78,.36],blue:[.25,.62,1],red:[1,.24,.18],fight:[1,1,1]};
function build394(z,n){
 const root=z.root=new B.TransformNode('hardpoint '+n,scene),mat=z.mat=new B.StandardMaterial('hardpoint '+n,scene);mat.disableLighting=true;mat.backFaceCulling=false;mat.fogEnabled=false;mat.disableDepthWrite=true;mat.alpha=.75;
 const line=B.MeshBuilder.CreateTorus('hardpoint line',{diameter:ZONE394.r*2,thickness:.07,tessellation:touchMode?40:64},scene),wall=B.MeshBuilder.CreateCylinder('hardpoint wall',{diameter:ZONE394.r*2,height:1.1,tessellation:touchMode?28:48,cap:B.Mesh.NO_CAP},scene);
 line.scaling.y=.3;line.position.y=.05;wall.position.y=.55;const pos=wall.getVerticesData('position'),c=[];for(let i=1;i<pos.length;i+=3)c.push(1,1,1,pos[i]>0?0:.42);wall.setVerticesData('color',c);wall.hasVertexAlpha=true;
 for(const m of [line,wall]){m.parent=root;m.material=mat;m.isPickable=false;m.receiveShadows=false;}
}
function showZones394(){zone394.list.forEach((z,n)=>{if(!z.root||z.root.isDisposed())build394(z,n);z.root.setEnabled(true);z.root.position.set(z.p[0],0,z.p[1]);z.mat.emissiveColor.set(...ZONE_RGB394[look394(z)]);});}
function advanceZone394(dt){
 const Z=zone394,L=zones394(),n=Math.floor(elapsed/ZONE394.every)%L.length;
 if(n!==Z.at||Z.list[0].root.isDisposed()){const moved=Z.at>=0&&n!==Z.at;Z.at=n;Z.list=L[n].map((p,i)=>{const near=nodes.filter(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<ZONE394.r-.4);return {p,own:'',fight:false,take:0,spots:near.length?near:[p],root:Z.list[i]?.root,mat:Z.list[i]?.mat};});showZones394();if(moved)hudToast233(arabic356()?'النقط اتنقلت':'THE POINTS MOVED');}
 if((Z.t-=dt)<=0){const was=Z.list.map(look394).join();for(const z of Z.list)hold394(z,.15);Z.t=.15;if(was!==Z.list.map(look394).join())showZones394();}
 if(!net233){for(const team of ['blue','red'])Z.got[team]+=dt*held394(team);blue=Math.floor(Z.got.blue);red=Math.floor(Z.got.red);}
 const used=[];Z.list.forEach((z,i)=>{
  const e=$('zoneMark'+i),dx=z.p[0]-cam.position.x,dz=z.p[1]-cam.position.z,d=Math.hypot(dx,dz),show=d>ZONE394.r-.5&&respawn<=0&&!(motion.ads>.6);hudHidden(e,!show);if(!show)return;
  // On the screen edge when the point is to the side or behind; marks that would cover each other stand side by side.
  const f=-dx*Math.sin(yaw)-dz*Math.cos(yaw),x=dx*Math.cos(yaw)-dz*Math.sin(yaw),v=Math.tan(cam.fov/2),h=v*innerWidth/innerHeight;
  let sx=f>.5?.5+x/f/(2*h):x>0?9:-9,sy=clamp(.5-Math.tan(clamp(Math.atan2(2.4-cam.position.y,d)-pitch,-1.2,1.2))/(2*v),.2,.68);if(sx<.09||sx>.91){sx=sx<.5?.07:.93;sy=.29;}// between the buttons and the top row
  const side=sx>.5?-.055:.055;while(used.some(u=>Math.abs(u[0]-sx)<.05&&Math.abs(u[1]-sy)<.12))sx+=side;used.push([sx,sy]);
  e.style.transform=`translate(${(sx*innerWidth).toFixed(1)}px,${(sy*innerHeight).toFixed(1)}px)`;const own=look394(z);if(e.dataset.own!==own)e.dataset.own=own;hudText('zoneFar'+i,Math.round(d)+' m');
 });
}
// The point a bot goes for: a near one its team does not hold and few of its mates run to. It stays a moment in one it took. One of five mostly comes round another way.
function pick394(b,s){
 const L=zone394.list,p=b.root.position,z=L[s.goal];if(z&&(z.own!==b.team||z.fight||!inZone394(z,p)||Math.random()>.2))return;
 const cost=L.map((q,i)=>Math.hypot(p.x-q.p[0],p.z-q.p[1])+(q.own===b.team&&!q.fight?22:0)+(i===s.goal?12:0)+10*bots.filter(o=>o!==b&&o.team===b.team&&!(o.dead>0)&&o.ai?.goal===i).length+Math.random()*10);
 s.goal=cost.indexOf(Math.min(...cost));s.route=[];s.hold=0;
}
const goal394=b=>{const z=matchRules.zones&&zone394.list[b.ai.goal];return z&&(b.index%5!==4||Math.random()<.5)?z.spots[Math.floor(Math.random()*z.spots.length)]:null;};
function modeLine394(){const M=matchRules,ar=arabic356();if(M.guns)return ar?`سلاح ${myRung394()+1} من ${M.score}`:`GUN ${myRung394()+1} / ${M.score}`;
 if(M.zones){const t=Math.ceil(ZONE394.every-elapsed%ZONE394.every);return ar?`تتنقل بعد ${t}`:`MOVE IN ${t}`;}return ar?{tdm:'مواجهة الفرق',rush:'سلسلة القتلات',assault:'هجوم جوي'}[M.id]||M.label:M.label;}
function advanceMode394(dt){hudText('modeLine',modeLine394());if(matchRules.zones)advanceZone394(dt);}
function startMode394(rung=0){playerCallsign.rung=rung;document.body.dataset.mode=matchRules.id;Object.assign(zone394,{at:-1,t:0,got:{blue:0,red:0}});if(!matchRules.zones){for(let i=0;i<3;i++)hudHidden($('zoneMark'+i),true);for(const z of zone394.list)if(!z.root.isDisposed())z.root.setEnabled(false);}hudText('modeLine',modeLine394());}
// side: true for the second gun, false for the first, nothing for the other one. A second press takes it back.
function swapWeapon342(side=!second376!==(swap342.dir>0)){if(!active()||respawn>0||hanging422()||!parked342||motion.mantle||matchRules.guns&&!(ladder394.next<=myRung394()))return;if(frags342.t>=0){frags342.swap=true;if(frags342.down)cancelFrag343();return;}
 const dir=side!==second376?1:-1;if(dir===swap342.dir||dir<0&&!swap342.k)return;
 swap342.dir=dir;if(dir>0){reloading=0;inspectTime=-1;combatAudio.swap(false);}}
const swapping342=()=>swap342.dir>0||swap342.k>.2;
function advanceSwap342(dt){const S=swap342;if(!S.dir)return;if(hasPerk356('hands'))dt*=1.4;
 if(S.dir>0){S.k=Math.min(1,S.k+dt/SWAP_DOWN342);if(S.k<1||motion.ads>.06)return;motion.ads=motion.adsT=0;swapKits342();S.dir=-1;combatAudio.swap(true,weapon.cat==='pistol');return;}
 S.k=Math.max(0,S.k-dt/(.1+weapon.swapMs/1000));if(S.k>0)return;S.dir=0;if(feelProfile&&$('reducedMotion').value!=='on')gunfeel.settle(shotFeel,feelProfile);if(!ammo)reload();}
function poseSwap342(){const e=swap342.k**2,turn=$('reducedMotion').value==='on'?.3:1,T=frags342.pose;if(T)moveGun339(frags342.clip.throw.row,T.w*(1-motion.ads),frags342.clip.throw.at.gun);if(!e)return;viewRig.position.addInPlaceFromFloats(-.03*e,-.34*e,.10*e);viewRig.rotationQuaternion=B.Quaternion.RotationYawPitchRoll(.30*e*turn,-.95*e*turn,.35*e*turn).multiply(viewRig.rotationQuaternion);}
function refillKits342(){swap342.dir=swap342.k=0;endThrow343();frags342.left=matchRules.guns?0:frag342.PER_LIFE;if(!parked342)return;if(second376)swapKits342();parked342.ammo=parked342.stats.mag;parked342.reserve=parked342.stats.res;}
// 3.4.2 grenades. The rules live in frag342.js; here are the hand, the picture, the sound and who gets hurt. Online every client
// flies every grenade itself, and only its thrower (or the host, for its bots) reports the damage.
const frag342=modules['frag342.js'],FRAG_W342={id:'frag',name:'GRENADE'},FRAG_FILE342='assets/models/weapons/frag_v343.glb',THROW343={hold:.46,out:.65,ready:.92,pin:.3,throw:{dur:1.1}};// until tools/throw_v343 has loaded
const frags342={left:frag342.PER_LIFE,t:-1,out:false,clip:THROW343,down:false,back:false,w:0,sway:0,live:[],spare:[],mesh:null,held:[],bits:[],pose:null,cards:[],marks:[],shake:0,botAt:0,loading:null};
const fragWorld342={half:playerHalf235,nearby,ramps,rampAt,inWater};
function loadFrags342(){return frags342.loading??=(async()=>{const F=frags342,clip=fetch('assets/models/hands/throw_v343.json').then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status))).then(modules['reload339.js'].decode).then(c=>{F.clip=c;}).catch(e=>console.warn('Throw animation unavailable',e));
 const a=await asset(FRAG_FILE342,null);F.held=['frag','spoon','pin'].map(n=>{const m=a.a.meshes.find(m=>m.name===n);m.setParent(null);m.isPickable=false;m.setEnabled(false);if(n==='frag')F.mesh=m.clone('frag',null);m.renderingGroupId=1;m.parent=viewRig;m.rotationQuaternion=B.Quaternion.Identity();return m;});a.root.setEnabled(false);F.mesh.setEnabled(false);await clip;
 const m=F.material=new B.ShaderMaterial('blast',scene,{vertexSource:BLAST342.VS,fragmentSource:BLAST342.FS},{attributes:['position','uv'],uniforms:['worldViewProjection','cells','blend','sun','sky','flip'],samplers:['sheet'],needAlphaBlending:true});
 m.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;m.backFaceCulling=false;m.disableDepthWrite=true;const t=new B.Texture('assets/textures/blast_v342.webp',scene,true);t.wrapU=t.wrapV=B.Texture.CLAMP_ADDRESSMODE;m.setTexture('sheet',t);const look=BLAST342[modules['graphics.js']?.MAP300==='bday'?'day':'night'];
 m.onBindObservable.add(mesh=>{const c=mesh?.blast342;if(!c)return;const fx=m.getEffect(),i=Math.min(34.99,35*Math.pow(Math.max(0,c.age*.95-.03)/1.75,.645)),k=Math.floor(i);fx.setFloat4('cells',k%6,Math.floor(k/6),(k+1)%6,Math.floor((k+1)/6));fx.setFloat3('blend',i-k,1-clamp((c.age-1.05)/.8,0,1),clamp(1-c.age/.75,0,1));fx.setFloat3('sun',...look[0]);fx.setFloat3('sky',...look[1]);fx.setFloat('flip',c.flip);});
 for(let i=0;i<5;i++){const p=B.MeshBuilder.CreatePlane('blast',{width:1,height:1},scene);p.bakeTransformIntoVertices(B.Matrix.Translation(0,.5,0));p.material=m;p.isPickable=false;p.setEnabled(false);p.blast342={age:9,flip:0};F.cards.push(p);}
 const soot=operatorBlobMaterial().clone('scorch');soot.alpha=.85;soot.zOffset=-2;for(let i=0;i<4;i++){const g=B.MeshBuilder.CreateGround('scorch',{width:1,height:1},scene);g.material=soot;g.isPickable=false;g.setEnabled(false);F.marks.push(g);}
 await Promise.race([Promise.all([m.forceCompilationAsync(F.cards[0]),F.mesh.material.forceCompilationAsync(F.held[0])]),new Promise(ok=>setTimeout(ok,1500))]);
})().catch(e=>console.warn('Grenade picture unavailable',e));}
function fragMesh342(){const m=frags342.spare.pop()||frags342.mesh?.clone('frag',null);if(m){m.isPickable=false;m.setEnabled(true);m.rotationQuaternion=null;m.scaling.setAll(1.25);}return m;}
function clearFrags342(){const F=frags342;for(const g of F.live)if(g.mesh){g.mesh.setEnabled(false);F.spare.push(g.mesh);}F.live.length=0;for(const m of [...F.cards,...F.marks,...F.held])m.setEnabled(false);endThrow343();bots.forEach(endToss343);F.shake=F.botAt=0;}
// 3.4.3 the button pulls the pin and holds the grenade in the hand; letting go throws it. A tap throws as soon as the arm is up.
function throwFrag342(){const F=frags342;if(!active()||respawn>0||hanging422()||!F.left||motion.mantle||swap342.dir)return;if(F.t>=0){if(F.out)F.again=F.down=true;return;}reloading=0;inspectTime=-1;F.t=F.sway=0;F.w=1;F.down=true;F.out=F.swap=F.back=F.again=false;F.bits.length=0;}
function tossFrag343(){frags342.down=false;}
function cancelFrag343(){const F=frags342;F.down=F.again=false;if(F.t>=0&&!F.out)F.back=true;}
function endThrow343(){const F=frags342;F.t=-1;F.down=F.back=F.again=false;F.pose=null;}
const throwing343=()=>frags342.t>=0&&frags342.t<frags342.clip.ready;
function advanceThrow343(dt){const F=frags342,c=F.clip,was=F.t;if(F.t<0)return;if(respawn>0){endThrow343();return;}if(motion.mantle)cancelFrag343();
 if(F.back)F.w-=dt/.18;else{F.t+=dt;if(F.down&&!F.out&&F.t>c.hold){F.t=c.hold;F.sway+=dt;}if(was<c.pin&&F.t>=c.pin)combatAudio.frag('pin');if(!F.out&&F.t>=c.out)releaseFrag342();}
 if(F.t<c.throw.dur&&F.w>0)return;const {swap,again,down}=F;endThrow343();if(swap){F.swap=false;swapWeapon342();}else if(again){throwFrag342();F.down=down;}}
function releaseFrag342(){const F=frags342,e=cam.position,at=viewDirection(yaw,pitch),d=[at.x,at.y,at.z],r=[Math.cos(yaw),-Math.sin(yaw)];F.out=true;F.left--;firedAt233=sustainClock233;
 let o=[e.x+d[0]*.56-r[0]*.11,e.y+d[1]*.56+.06,e.z+d[2]*.56-r[1]*.11];if(frag342.solid(fragWorld342,...o))o=[e.x,e.y,e.z];o=o.map(n=>+n.toFixed(3));const v=frag342.toss(d,motion.vx,motion.vz).map(n=>+n.toFixed(3));
 addFrag342({by:playerCallsign,team:'blue',o,v});net233?.frag?.(o,v);}
function addFrag342({by,pid,team,o,v}){const g=frag342.create(o,v);Object.assign(g,{by,pid,team,mesh:fragMesh342(),spin:Math.random()*6});g.mesh?.position.set(...o);frags342.live.push(g);combatAudio.frag('toss',by===playerCallsign?undefined:audioSpace(o[0],o[2]));}
function advanceFrags342(dt){const F=frags342;advanceSupport357(dt);advanceAir419(dt);
 advanceThrow343(dt);advanceToss343(dt);
 F.shake=Math.max(0,F.shake-dt*1.7);let warn=null,near=frag342.REACH+.5;
 for(let i=F.live.length-1;i>=0;i--){const g=F.live[i],done=frag342.step(g,dt,fragWorld342),m=g.mesh;
  if(g.hit>1.4)combatAudio.frag('bounce',audioSpace(g.x,g.z),clamp(g.hit/9,.25,1));
  if(m){m.position.set(g.x,g.y,g.z);m.scaling.setAll(1+.25*Math.min(1,g.age*3));const v=Math.hypot(g.vx,g.vz);g.spin+=(g.down?v/.045:v*.8+2)*dt;m.rotation.set(g.spin,Math.atan2(g.vx,g.vz),g.down?1.35:.5);}
  if(done){F.live.splice(i,1);if(m){m.setEnabled(false);F.spare.push(m);}blastFrag342(g);continue;}
  if(respawn<=0&&(g.team==='red'||g.by===playerCallsign&&g.age>.8)){const d=Math.hypot(g.x-cam.position.x,g.z-cam.position.z,(g.y-feet)*.7);if(d<near){near=d;warn=g;}}}
 const e=$('fragWarn');hudHidden(e,!warn);if(warn){const a=damageBearing(yaw,warn.x-cam.position.x,warn.z-cam.position.z);hudStyle(e,'transform',`rotate(${a.toFixed(3)}rad)`);hudVar(e,'--back',(-a).toFixed(3)+'rad');hudStyle(e,'opacity',near<4.5?'1':'.7');}
 for(const p of F.cards){const c=p.blast342;if(c.age>=1.9)continue;c.age+=dt;if(c.age>=1.9)p.setEnabled(false);else p.rotation.y=Math.atan2(p.position.x-cam.position.x,p.position.z-cam.position.z);}
}
// Damage from a grenade, a bomb or the gunship; true when it killed. Online the host decides that.
function bangBot357(by,b,d,kind,spot){if(net233){net233.hit(b.net.pid,d,false,spot,kind);return false;}
 if(b.ai)b.ai.hurt=4.5;hurtBot396(b,d);if(b.hp>0)return false;killBot(b,by,false,kind||true);if(by===playerCallsign){kills++;ammoBonus233();progressKill233(false,true);showCamoKill(false,b,kind||true);}return true;}
// Everything the blast does to people. Cover counts, team mates are safe, the thrower is not (bombs from the air spare their caller).
function blastFrag342(g){const at={x:g.x,y:g.y,z:g.z},mine=g.by===playerCallsign,actor=g.pid&&!mine?netActor233(g.pid):null,spot=[+g.x.toFixed(1),+g.z.toFixed(1)];blastFx342(at,g.down);
 if(net233&&!mine&&!actor?.net.ai)return;
 let hits=0,killed=false;for(const b of bots.slice()){if(b.dead>0||b.team===g.team)continue;const d=frag342.harm(at,b.root.position,botSight);if(!d)continue;hits++;
  if(net233&&!mine)net233.botHit(g.pid,b.net.pid,d,spot);else if(bangBot357(g.by,b,d,g.kind,spot)&&mine)killed=true;}
 if(mine&&hits){showHitMarker(false,killed);combatAudio.hit();if(killed)combatAudio.kill();}
 if(!g.kind&&respawn<=0&&(mine||g.team==='red')){const d=frag342.harm(at,{x:motion.x,y:feet,z:motion.z},botSight);if(d){if(!net233)damage(d,at,g.by,true);else mine?net233.hit(net233.pid,d,false,spot):net233.botHit(g.pid,net233.pid,d,spot);}}}
// One card of simulated fire and dust, a flash, sparks and clods. The card is the same on every tier; the rest follows the budget.
function blastFx342(at,grounded){const F=frags342,e=cam.position,dx=e.x-at.x,dz=e.z-at.z,d=Math.hypot(dx,dz,e.y-at.y),q=appliedRender?.q||'medium',k=q==='low'?.35:q==='medium'?.6:1,day=modules['graphics.js']?.MAP300==='bday';
 const s=audioSpace(at.x,at.z);combatAudio.blast(d,s.pan,s.cutoff<6000);F.shake=Math.max(F.shake,clamp(1.05-d/20,0,1));
 const p=F.cards.reduce((a,b)=>!a||b.blast342.age>a.blast342.age?b:a,null);if(p){const near=Math.min(1.1,d*.35)/(Math.hypot(dx,dz)||1);p.position.set(at.x+dx*near,at.y-.10,at.z+dz*near);p.scaling.setAll(6.4);p.blast342.age=0;p.blast342.flip=Math.random()<.5?1:0;p.rotation.y=Math.atan2(-dx,-dz);p.setEnabled(true);}
 if(grounded){const m=F.marks.shift();if(m){F.marks.push(m);m.position.set(at.x,at.y-frag342.R+.012,at.z);m.rotation.y=Math.random()*6.28;m.scaling.setAll(2.6+Math.random()*.6);m.setEnabled(true);}}
 if(muzzleLight430.on&&flashLight){flashLight.position.set(at.x,at.y+1.1,at.z);flashLight.range=20;muzzleLight430.t=muzzleLight430.life=.38;muzzleLight430.peak=day?70:55;}
 const v=ensureVfxParticles();if(!v)return;const rnd=(a,b)=>a+(b-a)*Math.random(),y=at.y+.25;
 v.pool.emit({x:at.x,y:y+.4,z:at.z,life:.13,s0:3.2,s1:5,shape:0,r:1,g:.72,b:.40,a:1});v.pool.emit({x:at.x,y:y+.3,z:at.z,life:.08,s0:1.8,s1:2.4,shape:0,r:1,g:.92,b:.75,a:1});
 for(let i=0,n=Math.round(26*k);i<n;i++){const a=Math.random()*6.283,u=rnd(.05,1),w=rnd(5,15),c=Math.sqrt(1-u*u)*w;v.pool.emit({x:at.x,y,z:at.z,vx:Math.cos(a)*c,vy:u*w*.8,vz:Math.sin(a)*c,life:rnd(.3,.85),s0:.045,s1:.016,shape:1,stretch:.04,gravity:11,drag:1.8,r:1,g:.62,b:.22,a:1,flicker:.4});}
 const dust=day?[.42,.30,.20]:[.16,.17,.19];if(grounded&&vfxMist)for(let i=0,n=Math.round(12*k);i<n;i++){const a=(i+Math.random())/n*6.283,w=rnd(4,7.5);vfxMist.pool.emit({x:at.x+Math.cos(a)*.5,y:at.y+.12,z:at.z+Math.sin(a)*.5,vx:Math.cos(a)*w,vy:rnd(.1,.7),vz:Math.sin(a)*w,life:rnd(.7,1.15),s0:rnd(.35,.6),s1:rnd(1.3,2.0),shape:5,drag:3.4,gravity:-.15,rot:a,spin:rnd(-.5,.5),r:dust[0],g:dust[1],b:dust[2],a:.55});}
 const clod=day?[.16,.11,.07]:[.05,.052,.058];for(let i=0,n=Math.round(14*k);i<n&&vfxMist;i++){const a=Math.random()*6.283,w=rnd(1.2,4.5);vfxMist.pool.emit({x:at.x+Math.cos(a)*.3,y,z:at.z+Math.sin(a)*.3,vx:Math.cos(a)*w,vy:rnd(3.5,8.5),vz:Math.sin(a)*w,life:rnd(.7,1.2),s0:rnd(.03,.085),s1:.03,shape:6,spin:rnd(-9,9),rot:a,gravity:13,drag:.5,r:clod[0],g:clod[1],b:clod[2],a:1});}
 v.mesh.setEnabled(true);vfxMist?.mesh.setEnabled(true);}
// 3.5.7 air support: every 5 kills in one life earn the radar, every 10 the strike jet, every 20 the gunship. They are kept until called, also
// after death. The rules live in support357.js; the caller's own client reports the damage, everyone else only watches.
const SUPPORT357=modules['support357.js'],SUPPORT_W357={__proto__:null,strike:{id:'strike',name:'AIR STRIKE'},heli:{id:'heli',name:'GUNSHIP'}},support357={have:{},radar:0,air:[],spare:{jet:[],heli:[],bomb:[]},parts:null,loading:null};
const bangWeapon357=kind=>SUPPORT_W357[kind]||FRAG_W342,supportName357=s=>s[arabic356()?'ar':'en'];
function loadSupport357(){combatAudio.warm('jet','rotor');return support357.loading??=(async()=>{const a=await asset('assets/models/support/aircraft_v357.glb',null),P={},day=modules['graphics.js']?.MAP300==='bday';
 for(const n of ['heli','rotor','tail','jet']){const m=P[n]=a.a.meshes.find(m=>m.name===n),at=m.getAbsolutePosition().clone(),tex=m.material.albedoTexture;tex.level=day?9:n==='jet'?10:7;m.setParent(null);m.position.setAll(0);m.bakeCurrentTransformIntoVertices();m.rotationQuaternion=null;m.isPickable=false;
  if(n==='heli'||n==='jet'){const paint=P['_'+n]=new B.StandardMaterial('support '+n,scene);paint.diffuseTexture=tex;paint.disableLighting=true;paint.emissiveColor=day?new B.Color3(.80,.72,.70):new B.Color3(.44,.52,.66);}// the light is baked into the paint
  m.material=P[n==='jet'?'_jet':'_heli'];if(n==='rotor'||n==='tail'){m.parent=P.heli;m.position.copyFrom(at);}}
 const bomb=P.bomb=B.MeshBuilder.CreateSphere('bomb',{diameterX:.42,diameterY:.42,diameterZ:1.9,segments:4},scene);bomb.isPickable=false;bomb.material=P._heli;
 await Promise.race([Promise.all([P._jet.forceCompilationAsync(P.jet),P._heli.forceCompilationAsync(P.heli)]),new Promise(ok=>setTimeout(ok,1500))]);
 a.root.setEnabled(false);for(const m of [P.jet,P.heli,P.bomb])m.setEnabled(false);support357.parts=P;})().catch(e=>console.warn('Aircraft unavailable',e));}
function aircraft357(kind){const S=support357;if(!S.parts)return null;let m=S.spare[kind].pop();if(!m){m=S.parts[kind].clone(kind,null);const own=m.getChildMeshes();m.rotor357=own.find(c=>c.name.includes('rotor'));m.tail357=own.find(c=>c.name.includes('tail'));}m.setEnabled(true);return m;}
function dropAircraft357(kind,m){if(m){m.setEnabled(false);support357.spare[kind].push(m);}}
function endSupport357(c){dropAircraft357(c.kind==='heli'?'heli':'jet',c.mesh);for(const b of c.bombs||[]){dropAircraft357('bomb',b.mesh);b.mesh=null;}}
function clearSupport357(){const S=support357;S.air.forEach(endSupport357);S.air.length=S.radar=0;S.have={};showSupports357();}
function earned357(n){const s=SUPPORT357.earned(n).at(-1);return s&&[,,,,s.en,s.ar,touchMode?'TAP ITS ICON':'PRESS '+s.key,touchMode?'دوس على أيقونته':`دوس ${s.key}`];}
function earn357(n){if(matchRules.guns)return;const got=SUPPORT357.earned(n);if(!got.length)return;for(const s of got)support357.have[s.id]=true;combatAudio.warm('jet','rotor');showSupports357();for(const s of got)popStreak356($('supports357').children[SUPPORT357.LIST.indexOf(s)]);}
// The three slots: how many kills each needs until it is earned, lit once it can be called.
function showSupports357(){const host=$('supports357');if(!host.children.length)for(const s of SUPPORT357.LIST){const e=hudNode('button',''),icon=hudNode('img','');e.type='button';e.dataset.role='support:'+s.id;icon.alt='';icon.src=s.id==='radar'?'assets/ui/radar_v357.svg':weaponIconPath(s.id);e.append(icon,hudNode('b','',''));host.append(e);}
 const home=touchMode?$('touchControls'):$('hud');if(host.parentNode!==home){home.append(host);window.hofHudLayout?.apply();}SUPPORT357.LIST.forEach((s,i)=>{const e=host.children[i],on=!!support357.have[s.id];e.classList.toggle('on',on);e.lastChild.textContent=on?touchMode?'':s.key:'×'+s.at;e.setAttribute('aria-label',supportName357(s)+(on?'':` ×${s.at}`));e.setAttribute('aria-disabled',String(!on));});}
function callSupport357(id){if(!active()||respawn>0||!support357.have[id])return;
 const foes=bots.filter(b=>b.team==='red'&&b.dead<=0&&!b.net?.hidden).map(b=>({x:b.root.position.x,z:b.root.position.z,vx:b.vx,vz:b.vz})),ahead={x:motion.x-Math.sin(yaw)*20,z:motion.z-Math.cos(yaw)*20,a:yaw+Math.PI};
 const c=id==='strike'?SUPPORT357.line(foes,playerHalf235)||ahead:{x:0,z:0,a:Math.atan2(motion.x,motion.z)+2.4},p=[c.x,c.z,c.a].map(n=>+n.toFixed(2));
 delete support357.have[id];showSupports357();addSupport357(id,{by:playerCallsign,team:'blue',p});net233?.support?.(id,p);}
function addSupport357(kind,{by,team,p}){const s=SUPPORT357.LIST.find(s=>s.id===kind);if(!s)return;const ar=arabic356(),name=supportName357(s);hudToast233(team==='blue'?by===playerCallsign?name:`${by.name} · ${name}`:ar?`${name} للعدو`:`ENEMY ${name}`,2200);
 if(kind==='radar'){if(team==='blue')support357.radar=s.seconds;return;}
 const c={kind,by,team,x:p[0],z:p[1],a:p[2],t:0,wait:0,burst:0,mesh:null};if(kind==='strike'){c.bombs=SUPPORT357.bombs(c,roof357);combatAudio.jet();}support357.air.push(c);}
function roof357(x,z){let y=0;for(const o of nearby(x,z,.2))if(Math.abs(x-o.x)<o.w/2+.2&&Math.abs(z-o.z)<o.d/2+.2)y=Math.max(y,o.y+o.h);return y;}
function rotorSpace357(){let best=null,d=1e9;for(const c of support357.air)if(c.kind==='heli'&&c.at){const n=Math.hypot(c.at.x-cam.position.x,c.at.y-cam.position.y,c.at.z-cam.position.z);if(n<d){d=n;best=c.at;}}
 return best&&{level:.75/(1+(d/30)**1.6),pan:Math.sin(damageBearing(yaw,best.x-cam.position.x,best.z-cam.position.z))*.7,cutoff:clamp(16000/(1+d/25),1500,12000)};}
function advanceSupport357(dt){const S=support357;S.radar=Math.max(0,S.radar-dt);
 for(let i=S.air.length-1;i>=0;i--){const c=S.air[i],T=SUPPORT357.LIST.find(s=>s.id===c.kind).seconds;c.t+=dt;if(c.t>=T){endSupport357(c);S.air.splice(i,1);continue;}
  const heli=c.kind==='heli',at=c.at=(heli?SUPPORT357.heli:SUPPORT357.jet)(c,c.t),m=c.mesh??=aircraft357(heli?'heli':'jet');
  if(m){m.position.set(at.x,at.y,at.z);if(heli){m.rotation.set(.12,at.yaw,-.2);m.rotor357.rotation.y+=17.3*dt;m.tail357.rotation.x+=31*dt;}else m.rotation.set(-at.climb,at.yaw,0);}
  if(heli){if(m&&c.t%1.2<.14){const v=ensureVfxParticles();v?.pool.emit({x:at.x,y:at.y-1.5,z:at.z,life:.05,s0:1.6,s1:1.6,shape:0,r:1,g:.12,b:.08,a:.9});v?.mesh.setEnabled(true);}if(at.ready)shootHeli357(c,at,dt);}else dropBombs357(c,at);}}
function dropBombs357(c,at){const {fall}=SUPPORT357.BOMB,back=[Math.sin(c.a),Math.cos(c.a)];
 const v=ensureVfxParticles();if(v){for(const w of [-1.3,1.3])v.pool.emit({x:at.x-back[0]*8+back[1]*w,y:at.y+.1,z:at.z-back[1]*8-back[0]*w,life:.16,s0:2.4,s1:.9,shape:0,r:1,g:.62,b:.35,a:.9});v.mesh.setEnabled(true);}
 for(const b of c.bombs){if(b.done)continue;const u=1-(b.t-c.t)/fall;if(u<0)continue;
  if(u>=1){b.done=true;dropAircraft357('bomb',b.mesh);b.mesh=null;blastFrag342({x:b.x,y:b.y+.1,z:b.z,by:c.by,pid:c.by.net?.pid,team:c.team,kind:'strike',down:true});continue;}
  const m=b.mesh??=aircraft357('bomb'),l=(1-u)*30;if(m){m.position.set(b.x-back[0]*l,b.y+(1-u*u)*SUPPORT357.JET.height,b.z-back[1]*l);m.rotation.set(.15+u*.95,c.a,0);}}}
// Bursts at the nearest enemy it can see. The caller's client rolls the hits; on the others the same bursts are for the eye only.
function shootHeli357(c,at,dt){const H=SUPPORT357.HELI,mine=c.by===playerCallsign;c.wait-=dt;if(c.wait>0)return;const from={x:at.x,y:at.y-1.6,z:at.z},chest=t=>t.player?{x:motion.x,y:feet+1.1,z:motion.z}:{x:t.root.position.x,y:t.root.position.y+1.1,z:t.root.position.z},up=t=>t.player?respawn<=0:t.dead<=0&&!t.net?.hidden&&bots.includes(t);
 if(!c.burst){let near=1e9;c.target=null;for(const t of [...bots.filter(b=>b.team!==c.team),...(c.team==='red'?[{player:true}]:[])]){if(!up(t))continue;const p=chest(t),d=Math.hypot(p.x-at.x,p.z-at.z);if(d<near&&botSight(from,p)){near=d;c.target=t;}}if(!c.target){c.wait=.25;return;}c.burst=H.shots;}
 if(!up(c.target)){c.burst=0;c.wait=.3;return;}
 const p=chest(c.target),hit=Math.random()<H.chance,off=()=>hit?0:(Math.random()-.5)*2.6,end=vec(p.x+off(),hit?p.y:c.target.player?feet:c.target.root.position.y,p.z+off()),dx=at.x-cam.position.x,dz=at.z-cam.position.z;
 if(appliedRender?.q!=='low'||c.burst%2){addTracer(vec(from.x,from.y,from.z),end,'original',true);if(!c.target.player)addImpact(end,'original',hit);}
 if(c.burst%2)combatAudio.enemy(Math.hypot(dx,dz),Math.sin(damageBearing(yaw,dx,dz)),false,'lmg',undefined,c);
 c.burst--;c.wait=c.burst?H.rate:H.rest;
 if(mine&&hit){const t=c.target;showHitMarker(false,false);if(bangBot357(c.by,t,H.damage,'heli',[+at.x.toFixed(1),+at.z.toFixed(1)])){showHitMarker(false,true);combatAudio.kill();}}}
function shakeFrag342(){const s=frags342.shake**2,T=frags342.pose=throwPose343();if(T&&$('reducedMotion').value!=='on'){const r=frags342.clip.throw.row,h=T.head;cam.rotation.x-=r[h]*T.w;cam.rotation.y+=r[h+1]*T.w;cam.rotation.z+=r[h+2]*T.w;}if(s<.002||$('reducedMotion').value==='on')return;const t=performance.now()*.001;cam.rotation.x+=.020*s*Math.sin(t*47);cam.rotation.z+=.034*s*Math.sin(t*39+1);cam.position.y+=.030*s*Math.sin(t*61);}
// The arm, the gun and the head for this moment of the clip (tools/throw_v343/first_person.py), seen from the eye. A held arm breathes and trails the look.
function throwPose343(){const F=frags342,c=F.clip.throw;if(F.t<0||!c.rows)return null;const r=modules['reload339.js'].sample(c,F.t/c.dur).row,L=c.at.left,E=c.at.elbow,calm=$('reducedMotion').value==='on'?.25:1,k=Math.min(1,F.sway*2)*calm,step=Math.min(1,Math.hypot(velX,velZ)/5)*calm,w=clamp(F.w,0,1);
 const x=.003*k*Math.sin(F.sway*1.3)+.007*step*Math.sin(motion.phase)-lookDX*.35*calm,y=.005*k*Math.sin(F.sway*1.9)+.006*step*Math.cos(motion.phase*2)+lookDY*.30*calm;
 return {blend:r[c.at.off]*w*w*(3-2*w),w,wrist:[r[L]+x,r[L+1]+y,r[L+2]],elbow:[r[E]+x*.5,r[E+1]+y*.5,r[E+2]],hand:new B.Quaternion(r[L+3],r[L+4],r[L+5],r[L+6]).normalize(),head:c.at.head};}
// After the arms are posed: fingers round the grenade, and its three parts in the palm until the pin falls and the spoon springs off.
function holdFrag343(dt){const F=frags342,T=F.pose,a=armAssets[1],b=a?.carryBase;if(!F.held.length)return;
 if(T&&b?.wrist){const c=F.clip.throw,o=c.bend,q=a.root.rotationQuaternion.multiply(b.wrist.rotationQuaternion),s=F.clip.seat,p=a.root.position.add(spin323(q,vec(s[0],s[1],s[2]))),turn=q.multiply(new B.Quaternion(s[3],s[4],s[5],s[6]));let j=0;
  for(const f of FINGERS339)for(let n=1;n<4;n++,j+=4){const x=a.joints.get(f+n);if(x)x.node.rotationQuaternion=mixQuat339(x.node.rotationQuaternion,o[j],o[j+1],o[j+2],o[j+3],T.blend);}
  F.held.forEach((m,i)=>{const on=T.blend>.6&&F.t>.13&&(i?F.t<(i===1?F.clip.out:F.clip.pin):!F.out);if(!on&&m.held343&&i&&!F.back)F.bits.push({m,age:0,v:i===1?[-.5,1.3,-2.6]:[-.55,.75,-.25]});m.held343=on;if(on){m.position.copyFrom(p);m.rotationQuaternion.copyFrom(turn);}});}
 else for(const m of F.held)m.held343=false;
 for(let i=F.bits.length-1;i>=0;i--){const {m,v}=F.bits[i],g=F.bits[i];g.age+=dt;if(m.held343||g.age>.45){F.bits.splice(i,1);continue;}v[1]-=9.8*dt;m.position.addInPlaceFromFloats(v[0]*dt,v[1]*dt,v[2]*dt);m.rotationQuaternion.multiplyInPlace(B.Quaternion.RotationYawPitchRoll(9*dt,14*dt,5*dt)).normalize();}
 for(const m of F.held){const on=m.held343||F.bits.some(g=>g.m===m);if(m.isEnabled(false)!==on)m.setEnabled(on);}}
// Bots throw at where they last saw someone, and only what would land there. One grenade in the air every so often, not a rain.
function aimBot343(b,x,z){const p=b.root.position,k=.4/Math.hypot(x-p.x,z-p.z);let o=[p.x+(x-p.x)*k,p.y+1.95,p.z+(z-p.z)*k];if(frag342.solid(fragWorld342,...o))o=[p.x,p.y+1.6,p.z];const v=frag342.lob(o,[x,p.y,z]);if(!v)return null;const end=frag342.landing(o,v,fragWorld342);return Math.hypot(end.x-x,end.z-z)>5||Math.hypot(end.x-p.x,end.z-p.z)<7?null:{o,v};}
function botFrag342(b,[x,z]){const F=frags342,p=b.root.position,d=Math.hypot(x-p.x,z-p.z);if(b.toss||!(b.frags342>0)||d<9||d>19||elapsed<F.botAt||elapsed<12||Math.random()>.3)return;
 x+=(Math.random()-.5)*4;z+=(Math.random()-.5)*4;if(!aimBot343(b,x,z))return;F.botAt=elapsed+11+Math.random()*10;b.ai.reload=Math.max(b.ai.reload,1);b.toss={t:0,w:0,go:true,at:[x,z]};}
// b.toss: the throw of another operator, on the clock of the player's own clip. It waits at the hold until `go`; `at` is a bot's target.
function advanceToss343(dt){const c=frags342.clip;for(const b of bots){const T=b.toss;if(!T)continue;if(b.dead>0){endToss343(b);continue;}
  T.t+=dt;if(!T.go&&!T.out&&T.t>c.hold)T.t=c.hold;T.w=clamp(T.w+(T.back?-dt/.2:dt/.12),0,1);
  if(!T.out&&T.t>=c.out&&T.at){const g=aimBot343(b,...T.at);T.out=true;if(g){b.frags342--;const [o,v]=[g.o,g.v].map(l=>l.map(n=>+n.toFixed(3)));if(b.net)net233?.botFrag?.(b.net.pid,o,v);else addFrag342({by:b,team:b.team,o,v});}}
  if(T.mesh&&(T.out||T.back||T.t>c.out+.15))dropToss343(T);if(T.t>=c.throw.dur||T.w<=0)endToss343(b);}}
function dropToss343(T){if(T.mesh){T.mesh.setEnabled(false);frags342.spare.push(T.mesh);T.mesh=null;}}
function endToss343(b){if(b.toss){dropToss343(b.toss);b.toss=null;}}
const TOSS_ARM343=/Left|L$/;
// Spine first, then the hands take the gun, then the left arm over that: it leaves the gun and comes back to it smoothly.
function poseToss343(b,arm){const T=b.toss,c=frags342.clip.body;if(!c)return;const k=T.w*clamp((c.dur-T.t)/.28,0,1),w=k*k*(3-2*k),r=modules['reload339.js'].sample(c,T.t/c.dur).row;
 for(const name in c.at){const n=TOSS_ARM343.test(name)===arm&&operatorJoint(b.a,name),o=c.at[name];if(n?.rotationQuaternion)n.rotationQuaternion=mixQuat339(n.rotationQuaternion,r[o],r[o+1],r[o+2],r[o+3],w);}
 if(!arm||T.out||T.t<.12||T.back)return;const rig=handRig324(b.a,'L');if(!rig||!(T.mesh??=fragMesh342()))return;lobbyWorld340(rig.wr);const h=lobbyHandFrame340(rig);T.mesh.position.copyFrom(h.m).addInPlace(h.n.scale(.055)).addInPlace(h.f.scale(-.01));T.mesh.rotation.y=b.root.rotation.y;}
const BLAST342={day:[[.25,.215,.19],[.075,.085,.105]],night:[[.035,.040,.052],[.040,.046,.058]],
 VS:`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUV;void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.);}`,
 // Sun, open sky and fire light come apart from the sheet (tools/frag_v342/blast.py). blend: next picture, cover, heat.
 FS:`precision highp float;varying vec2 vUV;uniform sampler2D sheet;uniform vec4 cells;uniform vec3 blend,sun,sky;uniform float flip;
vec4 cell(vec2 c){vec2 p=clamp(vec2(mix(vUV.x,1.-vUV.x,flip),vUV.y),.012,.988);return texture2D(sheet,vec2(c.x+p.x,6.-c.y-1.+p.y)/6.);}
void main(){vec4 s=mix(cell(cells.xy),cell(cells.zw),blend.x);vec3 c=s.rgb*s.rgb;s.a*=smoothstep(.0,.13,vUV.y)*smoothstep(0.,.05,vUV.x)*smoothstep(0.,.05,1.-vUV.x);float a=s.a*blend.y;if(a<.004)discard;c=(c.r*sun+c.g*sky)*(1.-.75*min(1.,c.b*5.*blend.z))+vec3(c.b*3.6,pow(c.b,1.7)*1.75,c.b*c.b*c.b*.9)*(.25+.75*blend.z);gl_FragColor=vec4(sqrt(c)*a,a);}`};
// 4.19 Air Assault, the event on B-Day. The rules live in event419.js. Everyone flies their own plane and reports what they hit, the host of a
// room keeps the hulls and the score, and the bots are flown by whoever runs them. b.air: a bot or another player in a plane; air419.me: you.
const EVENT419=modules['event419.js'],air419={on:false,me:null,chute:null,film:false,t:0,next:0,quiet:0,seed:1,hint:0,rockets:[],falling:[],folds:[],spare:{own:[],pit:[],low:[],foe:[],chute:[],rocket:[]},marks:[],spots:null,parts:null,loading:null,clouds:null};
SUPPORT_W357.plane={id:'plane',name:'FIGHTER PLANE'};SUPPORT_W357.rocket={id:'rocket',name:'ROCKET FIRE'};
const side419=team=>(net233?(team==='blue')===(net233.side==='A'):team==='blue')?'A':'B',up419=()=>!!(air419.me||air419.chute);
const PAINT419=[`precision highp float;attribute vec3 position,normal;attribute vec2 uv;uniform mat4 world,viewProjection;varying vec3 vN,vP,vO;varying vec2 vUV;void main(){vec4 p=world*vec4(position,1.);vO=position;vP=p.xyz;vN=mat3(world)*normal;vUV=uv;gl_Position=viewProjection*p;}`,
`precision highp float;varying vec3 vN,vP,vO;varying vec2 vUV;uniform sampler2D paint;uniform samplerCube sky;uniform vec3 eye;uniform vec4 look;uniform float clear;
void main(){vec3 c=look.x>.5?texture2D(paint,vUV).rgb:vec3(.055,.075,.095);if(look.z>.5){float l=dot(c,vec3(.35,.5,.15)),k=max(smoothstep(2.05,2.1,vO.z),smoothstep(4.05,4.1,abs(vO.x)));c=mix(vec3(.10,.004,.003)+vec3(1.3,.07,.045)*l,vec3(l*.10),k);}vec3 v=normalize(eye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;const vec3 L=vec3(-.62,.46,-.63);
float s=max(dot(n,L)*.85+.15,0.),g=pow(max(dot(n,normalize(L+v)),0.),mix(90.,26.,look.x));vec3 l=mix(vec3(.40,.33,.30),vec3(.66,.72,.86),n.y*.5+.5)+vec3(.98,.74,.52)*s;
c=c*l*look.y+vec3(1.,.82,.62)*g*mix(.9,.16,look.x)+textureCube(sky,reflect(-v,n)).rgb*(look.w+pow(1.-max(dot(n,v),0.),4.)*step(-.5,look.z))*mix(1.3,.42,look.x);gl_FragColor=vec4(mix(c,vec3(.40,.37,.385),smoothstep(40.,420.,distance(eye,vP))*.62)*clear,clear);}`];
function loadEvent419(){const A=air419;if(!matchRules.air)return;combatAudio.warm('engine','rocket');return A.loading??=(async()=>{const P={},low=appliedRender?.q==='low';
 const paint=(name,tex,light=1,foe=0/* 1: enemy paint, -1: the cockpit, which does not mirror the sky */)=>{const m=new B.ShaderMaterial('event '+name,scene,{vertexSource:PAINT419[0],fragmentSource:PAINT419[1]},{attributes:['position','normal','uv'],uniforms:['world','viewProjection','eye','look','clear'],samplers:['paint','sky'],needAlphaBlending:name!=='pit'});m.backFaceCulling=false;m.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;m.forceDepthWrite=true;m.setTexture('sky',scene.getMeshByName('harbor skybox').material.reflectionTexture);if(tex)m.setTexture('paint',tex);
  m.onBindObservable.add(o=>{const fx=m.getEffect(),p=cam.globalPosition;fx.setFloat('clear',o?.clear420??o?.parent?.clear420??1);fx.setFloat3('eye',p.x,p.y,p.z);fx.setFloat4('look',tex?1:0,light,foe,name==='chute'||foe<0?0:.16);});return m;};
 for(const [kind,file] of [...(low?[]:[['own','plane_v419']]),['pit',['ultra','epic'].includes(appliedRender?.q)?'cockpit_v421':'cockpit_low_v421'],['low','plane_low_v419'],['chute','parachute_v419']]){const a=await asset(`assets/models/event/${file}.glb`,null),all=a.a.meshes.filter(m=>m.getTotalVertices?.()),main=all.find(m=>['body','parachute','cockpit'].includes(m.name)),tex=main.material.albedoTexture,mat=paint(kind,tex,kind==='chute'?1.25:kind==='pit'?2.6:.95,kind==='pit'?-1:0);
  for(const m of all){const at=m.getAbsolutePosition().clone(),glass=m.name==='glass';m.setParent(null);m.position.setAll(0);m.bakeCurrentTransformIntoVertices();m.rotationQuaternion=null;m.isPickable=false;m.material=glass?P.glass??=paint('glass'):mat;if(m!==main){m.parent=main;m.position.copyFrom(at);}}
  P[kind]=main;a.root.setEnabled(false);
  if(kind==='low'){const f=P.foe=main.clone('foe',null),grey=paint('foe',tex,.95,1);for(const m of [f,...f.getChildMeshes()])if(m.material===mat)m.material=grey;}}
 // The propeller from the seat: a haze with three soft blades in it.
 const disc=B.MeshBuilder.CreateDisc('event disc',{radius:1.62,tessellation:32},scene),haze=disc.material=new B.ShaderMaterial('event disc',scene,{vertexSource:`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec2 v;void main(){v=position.xy/1.62;gl_Position=worldViewProjection*vec4(position,1.);}`,
  fragmentSource:`precision highp float;varying vec2 v;uniform float turn;void main(){float r=length(v),b=pow(.5+.5*cos(atan(v.y,v.x)*3.-turn),10.),a=(.03+.12*b)*(1.-smoothstep(.9,1.,r));gl_FragColor=vec4(vec3(.06)*a,a);}`},{attributes:['position'],uniforms:['worldViewProjection','turn'],needAlphaBlending:true});
 haze.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;haze.backFaceCulling=false;haze.disableDepthWrite=true;haze.onBindObservable.add(()=>haze.getEffect().setFloat('turn',elapsed*9%6.2832));disc.isPickable=false;disc.parent=P.pit;disc.position.set(0,.07,3.6);P.vapour=makeWind422(P.pit,low).m;P.flow=P.pit.getChildMeshes().find(m=>m.name==='event flow');
 const r=P.rocket=B.MeshBuilder.CreateCylinder('event rocket',{height:2.4,diameterBottom:.34,diameterTop:.10,tessellation:low?6:10},scene);r.rotation.x=Math.PI/2;r.bakeCurrentTransformIntoVertices();r.isPickable=false;const steel=r.material=new B.StandardMaterial('event steel',scene);steel.disableLighting=true;steel.emissiveColor=new B.Color3(.16,.17,.19);
 A.clouds=await modules['clouds419.js'].start(B,scene,{q:appliedRender?.q}).catch(e=>(console.warn('Event clouds unavailable',e),null));
 await Promise.race([Promise.all(Object.entries(P).filter(([k])=>k!=='glass').map(([,m])=>m.material.forceCompilationAsync(m)).concat(straps422().forceCompilationAsync(hung422.strap[0]))),new Promise(ok=>setTimeout(ok,2500))]);
 // The cords from the rim to the shoulders: two thin crossed strips each, so they are seen from every side.
 if(P.chute){const p=[],ix=[],w=.03,g=.2;for(let i=0;i<14;i++){const a=i*Math.PI/7,x=Math.cos(a),z=Math.sin(a),k=x>0?.42:-.42,foot=-(LINES420-RISER422)/CLOTH420;for(const [u,v] of [[-z*w,x*w],[x*w,z*w]]){const n=p.length/3;p.push(x*6.05-u,.1,z*6.05-v,x*6.05+u,.1,z*6.05+v,k+u*g,foot,v*g,k-u*g,foot,-v*g);ix.push(n,n+1,n+2,n,n+2,n+3);}}
  const m=new B.Mesh('event cords',scene),mat=m.material=new B.StandardMaterial('event cords',scene);Object.assign(new B.VertexData(),{positions:p,indices:ix}).applyToMesh(m);mat.disableLighting=true;mat.backFaceCulling=false;mat.emissiveColor=new B.Color3(.42,.40,.34);m.isPickable=false;m.parent=P.chute;
  const q=[],iq=[];for(const s of [-1,1])for(const [u,v] of [[.05,0],[0,.05]]){const n=q.length/3,y=-LINES420/CLOTH420,top=-(LINES420-RISER422)/CLOTH420;q.push(s*.42-u,top,-v,s*.42+u,top,v,s*.30+u,y,v,s*.30-u,y,-v);iq.push(n,n+1,n+2,n,n+2,n+3);}
  const z=P.straps=new B.Mesh('event risers',scene),web=z.material=mat.clone('event risers');Object.assign(new B.VertexData(),{positions:q,indices:iq}).applyToMesh(z);web.emissiveColor=new B.Color3(.13,.12,.085);z.isPickable=false;z.parent=P.chute;await Promise.race([Promise.all([mat.forceCompilationAsync(m),web.forceCompilationAsync(z)]),new Promise(ok=>setTimeout(ok,1500))]);}
 for(const k of ['own','pit','low','foe','chute','rocket','vapour'])P[k]?.setEnabled(false);A.parts=P;if(A.on)A.clouds?.show(1);})().catch(e=>console.warn('Event models unavailable',e));}
function part419(kind){const A=air419;if(!A.parts)return null;if(!A.parts[kind])kind='low';let m=A.spare[kind].pop();if(!m){m=A.parts[kind].clone('event '+kind,null);m.kind419=kind;m.prop419=m.getChildMeshes().find(c=>c.name.includes('prop'));m.stick421=m.getChildMeshes().find(c=>c.name.includes('stick'));m.cords420=m.getChildMeshes().find(c=>c.name.includes('cords'));m.straps422=m.getChildMeshes().find(c=>c.name.includes('risers'));}m.cords420?.setEnabled(true);m.straps422?.setEnabled(true);m.setEnabled(true);return m;}
function stow419(m){if(m){m.setEnabled(false);m.scaling.setAll(1);m.clear420=1;air419.spare[m.kind419].push(m);}}
function posePlane419(m,f,dt){if(!m)return;m.clear420=air419.clouds?.through(cam.position,f)??1;m.position.set(f.x,f.y,f.z);m.rotation.set(-f.pitch-(f.over||0),f.yaw+Math.PI,-(f.roll||0)-(f.spin||0));if(m.prop419)m.prop419.rotation.z+=41*dt;}
function startAir419(){const A=air419;if(!matchRules.air)return;A.on=true;A.lock=A.held=null;A.seed=net233?.seed??Math.floor(Math.random()*1e4);A.next=0;while(EVENT419.rocket(A.seed,A.next).at<=elapsed)A.next++;
 A.spots=nodes.filter(p=>!roof357(p[0],p[1])&&!blocked(p[0],p[1],0,1.6));A.clouds?.show(1);if(elapsed>=EVENT419.AIR.late)return;for(const [id,en,ar] of [['airRoll','ROLL','لفّة'],['airLoop','LOOP','قلبة'],['airTurn','TURN BACK','ارجع']])$(id).lastChild.textContent=arabic356()?ar:en;
 const f=EVENT419.spawn(side419('blue'),net233?.slot||0);A.me={f,hp:EVENT419.PLANE.hp,cool:0,mesh:null};A.t=0;A.film=true;yaw=f.yaw;pitch=0;$('finale').hidden=false;document.body.classList.add('hof-film','air-on');title368('AIR ASSAULT','B-DAY');carry419(f);viewRig.setEnabled(false);}
// The rest of the game asks where the player is: in the plane.
function carry419(f){const d=EVENT419.nose(f);motion.x=f.x;motion.y=feet=f.y;motion.z=f.z;velX=motion.vx=d.x*f.speed;velZ=motion.vz=d.z*f.speed;motion.ground=false;}
function endIntro419(){const A=air419;if(!A.film)return;A.film=false;A.t=Math.max(A.t,EVENT419.AIR.intro);A.hint=12;stow419(A.me?.mesh);if(A.me)A.me.mesh=null;$('finale').hidden=true;document.body.classList.remove('hof-film');}
function clearAir419(){const A=air419;endIntro419();stow419(A.me?.mesh);stow419(A.chute?.mesh);for(const x of [...A.rockets,...A.falling,...A.folds])stow419(x.mesh);A.rockets.length=A.falling.length=A.folds.length=0;for(const b of [...bots,...(netStash233||[])]){stow419(b.air?.mesh);stow419(b.canopy419);b.air=b.canopy419=b.chute419=b.flown419=b.fall419=null;}
 const was=A.on;A.on=false;A.me=A.chute=null;A.quiet=A.t=0;stand421();A.clouds?.show(0);document.body.classList.remove('air-on');$('air419').hidden=true;if(was)far419();A.vapour?.m.setEnabled(false);letGo422(true);}
// Up there the eye reaches the whole coast, and the horizon of the sky drops with the height as the real one does.
function far419(){const up=air419.on&&up419(),h=up?Math.max(0,cam.position.y-8):0,z=up?760:appliedRender?.distance;if(z&&cam.maxZ!==z&&cam.maxZ>8)cam.maxZ=z;const sky=scene.getMeshByName('harbor skybox'),smoke=scene.getMeshByName('war smoke');if(sky)sky.position.y=-.22*h;if(smoke)smoke.position.y=-.26*h;modules['war402.js'].horizon.sink=.26*h;}
const emit419=(o,mist)=>{const v=ensureVfxParticles(),k=mist?vfxMist:v;if(!k)return;k.pool.emit(o);k.mesh.setEnabled(true);};
const smoke419=(p,size,dark,life=1.3)=>emit419({x:p.x,y:p.y,z:p.z,vx:(Math.random()-.5)*1.4,vy:.6,vz:(Math.random()-.5)*1.4,life,s0:size*.4,s1:size*1.7,shape:5,drag:.6,rot:Math.random()*6.28,spin:(Math.random()-.5)*.6,r:dark,g:dark,b:dark*1.05,a:.55},true);
const flame419=(p,size)=>emit419({x:p.x,y:p.y,z:p.z,life:.22,s0:size,s1:size*.4,shape:0,r:1,g:.55,b:.2,a:.9,flicker:.4});
function burst419(at){const low=appliedRender?.q==='low',s=audioSpace(at.x,at.z),d=Math.hypot(at.x-cam.position.x,at.y-cam.position.y,at.z-cam.position.z),r=n=>(Math.random()-.5)*n;combatAudio.blast(d,s.pan,false);
 emit419({...at,life:.16,s0:7,s1:11,shape:0,r:1,g:.74,b:.42,a:1});for(let i=0;i<(low?4:9);i++)smoke419({x:at.x+r(5),y:at.y+r(4),z:at.z+r(5)},3.6+Math.random()*2.4,.055+Math.random()*.05,2+Math.random()*1.4);
 for(let i=0;i<(low?6:22);i++)emit419({...at,vx:r(50),vy:r(50),vz:r(50),life:.35+Math.random()*.5,s0:.16,s1:.05,shape:1,stretch:.05,gravity:9,drag:1.4,r:1,g:.62,b:.24,a:1,flicker:.4});if(air419.me&&d<40)frags342.shake=Math.max(frags342.shake,1-d/40);}
// Damage to a plane. who and by: a bot, another player or playerCallsign; no by: a rocket. Online the host has the last word.
function hitPlane419(by,who,d){const a=who===playerCallsign?air419.me:who.air;if(!a||a.hp<=0)return;if(net233){const id=x=>x===playerCallsign?net233.pid:x.net.pid,from=by||who;if(from===playerCallsign)net233.hit(id(who),d,false,null,'plane');else net233.botHit(id(from),id(who),d,null,'plane');if(who!==playerCallsign&&!who.net.ai)a.hp=Math.max(1,a.hp-d);return;}hull419(who,a.hp-d,by);}
function hull419(who,hp,by){const A=air419,own=who===playerCallsign,a=own?A.me:who.air;if(!a)return;const lost=a.hp-hp;a.hp=hp;if(a.s&&Math.random()<.15)a.s.hit=true;
 if(own&&lost>0){const at=by?(by===playerCallsign?null:by.air?.f||by.root?.position):null;incoming=incomingFX.hit(incoming,Math.min(40,lost*2.2));frags342.shake=Math.max(frags342.shake,Math.min(.75,.3+lost/50));if(at)damageSource={x:at.x,z:at.z};combatAudio.impact(true,{level:1,pan:Math.sin(damageAngle)*.6,cutoff:12000});}
 if(hp<=0){if(!net233&&by&&by.team!==who.team)who.team==='red'?blue+=EVENT419.PLANE.points:red+=EVENT419.PLANE.points;losePlane419(who,by);}}
// The plane is gone, its pilot is not. by: who shot it down, null: a rocket, undefined: the pilot jumped.
function losePlane419(who,by){const A=air419,own=who===playerCallsign,a=own?A.me:who.air;if(!a)return;const f=a.f;if(own)endIntro419();
 if(by!==undefined){addKillFeed(by||who,who,false,'plane');if(by===playerCallsign){matchXP+=100;showHitMarker(false,true);combatAudio.kill();hudToast233(arabic356()?`وقّعت طيارة ${who.name} · +2`:`${who.name} SHOT DOWN · +2`,2200);}}
 if(own){stow419(a.mesh);a.mesh=part419('own');}if(a.mesh)A.falling.push({mesh:a.mesh,f:{...f},t:0,spin:Math.random()<.5?-1:1,hot:by!==undefined});const d=EVENT419.nose(f),c={x:f.x,y:f.y+1.5,z:f.z,vx:d.x*f.speed*.6,vz:d.z*f.speed*.6,seed:Math.random()*6,mark:EVENT419.mark(homes419(own?'blue':who.team),side419(own?'blue':who.team),slot419(who))};
 if(own){A.me=null;A.chute=c;A.quiet=0;stand421();health=armor=100;trigger=shotQueued=jumpQueued=aim=false;fireReady=.7;motion.vx=c.vx;motion.vz=c.vz;motion.x=c.x;motion.y=feet=c.y;motion.z=c.z;motion.ground=false;pitch=clamp(pitch,-.6,.3);viewRig.setEnabled(true);document.body.classList.remove('air-on');$('air419').hidden=true;hudToast233(by===undefined?(arabic356()?'انزل وكمّل المعركة':'FIGHT ON, ON THE GROUND'):arabic356()?'طيارتك وقعت · كمّل المعركة على الأرض':'YOUR PLANE IS DOWN · FIGHT ON THE GROUND',2600);combatAudio.frag('toss');}
 else{who.air=null;who.flown419=true;if(!who.net||who.net.ai){who.chute419=c;who.root.position.set(c.x,c.y,c.z);who.vx=who.vz=0;}who.root.setEnabled(playing&&!matchEnd);who._simTeleport233=true;}}
// Someone's number in their team: whose lane it is on the way down.
function slot419(who){if(net233&&who===playerCallsign)return net233.slot||0;const team=who===playerCallsign?'blue':who.team;return who===playerCallsign?0:bots.filter(b=>b.team===team).indexOf(who)+(team==='blue'?1:0);}
function canopy419(b,on){if(on===!!b.canopy419)return;if(on){b.canopy419=part419('chute');b.hung420=0;}else{fold420(b.canopy419);b.canopy419=null;}}
const CLOTH420=.62,LINES420=3.1,RISER422=.70;// the cords meet this far above the shoulders; two straps go on from there
// A canopy over p, the feet of whoever hangs there: both swing round the middle of the cloth. Moves p, turns node (the body) with it.
function hang420(mesh,p,turn,c,high,node){const h=EVENT419.hang(c.t||0,c.seed||0,high),fall=1-EVENT419.opened(c.t||0),q=B.Quaternion.RotationYawPitchRoll(turn,h.lean,h.roll),down=vec(0,-6.5,0).applyRotationQuaternion(q);p.x+=down.x;p.y+=down.y+6.5;p.z+=down.z;
 if(node){node.rotation.x=h.lean+fall*Math.min(1,(c.t||0)*1.8)*.9;node.rotation.z=h.roll+fall*Math.sin((c.t||0)*5)*.35;}
 if(mesh){mesh.setEnabled(h.on);mesh.scaling.set(h.wide*CLOTH420,h.tall*CLOTH420,h.wide*CLOTH420);mesh.rotation.set(h.lean,turn,h.roll);const at=vec(0,1.35+LINES420,0).applyRotationQuaternion(q);mesh.position.set(p.x+at.x,p.y+at.y,p.z+at.z);}return h;}
// Empty on the ground: the wind lays it over (dx,dz) and the air leaves it. Your own goes behind you, not across your eyes.
function fold420(mesh,dx=1,dz=0){mesh?.cords420?.setEnabled(false);mesh?.straps422?.setEnabled(false);if(mesh)air419.folds.push({mesh,dx,dz,t:0,y:mesh.position.y,turn:mesh.rotation.y,end:Math.atan2(-dz,dx)});}
function folds420(dt){const L=air419.folds;for(let i=L.length-1;i>=0;i--){const f=L[i],m=f.mesh,k=clamp((f.t+=dt)/1.7,0,1),e=k*k*(3-2*k);m.clear420=1-clamp((f.t-1)/.7,0,1);m.scaling.set(CLOTH420*(1-.2*e),CLOTH420*(1-.75*e),CLOTH420*(1-.35*e));m.position.x+=f.dx*dt*(1.5+5*k);m.position.z+=f.dz*dt*(1.5+5*k);m.position.y=f.y-(LINES420+1)*e;m.rotation.set(m.rotation.x*(1-dt*3),f.turn+EVENT419.wrap(f.end-f.turn)*e,-1.05*e);if(k>=1){stow419(m);L.splice(i,1);}}}
const floor419=(x,z)=>roof357(x,z),homes419=team=>{const A=air419,s=side419(team);return (A['spots'+s+A.spots.length]??=EVENT419.homes(A.spots,s));};
// A bot under its canopy, one step of the bots' own clock. True while it hangs there.
function drop419(b,dt){const c=b.chute419,p=b.root.position;if(!c)return false;const done=EVENT419.descend(c,homes419(b.team),0,0,floor419,dt);p.set(c.x,c.y,c.z);b.root.rotation.y=smoothTurn(b.root.rotation.y,Math.atan2(-c.x,-c.z),dt*.3);if(done)b.root.rotation.x=b.root.rotation.z=0;else hang420(null,p,b.root.rotation.y,c,c.y-floor419(c.x,c.z),b.root);if(b.blob)b.blob.position.y=.018-p.y;moveActor338(b,dt,0,0,{seen:false,crouched:false,sliding:false,air:true});canopy419(b,!done);
 if(done){b.chute419=null;b.ai.route=[];b.ai.think=0;}return true;}
// Yours: the stick chooses the street. The gun is slung, both hands are on the risers.
function glide419(x,z,dt){const A=air419,c=A.chute,s=Math.sin(yaw),k=Math.cos(yaw),done=EVENT419.descend(c,homes419('blue'),x*k-z*s,-x*s-z*k,floor419,dt);motion.x=c.x;motion.y=c.y;motion.z=c.z;motion.vx=c.vx;motion.vz=c.vz;motion.vy=done?0:-2;motion.ground=done;motion.slide=0;if(done){fold420(c.mesh,s,k);A.chute=null;combatAudio.movement('player',.4,{speed:3,ground:true,surface:audioSurface(c.x,c.z,c.y),local:true});frags342.shake=Math.max(frags342.shake,.35);}}
// All of it through your own eyes: you tumble out, the canopy cracks open above you, then you hang and swing below it.
function chuteView420(dt){const A=air419,c=A.chute;if(!c)return;const turn=yaw+Math.PI,p={x:c.x,y:c.y,z:c.z};c.turn=smoothTurn(c.turn??turn,turn,dt*.35);const h=hang420(c.mesh,p,c.turn,c,c.y-floor419(c.x,c.z),null);if(calm419())return;
 const fall=1-EVENT419.opened(c.t),u=clamp((c.t-.8)/1.5,0,1),up=Math.sin(Math.PI*Math.sqrt(u))*(1-u*.35);cam.position.addInPlaceFromFloats((p.x-c.x)*.7,(p.y-c.y)*.7,(p.z-c.z)*.7);
 cam.rotation.x+=fall*Math.min(1,c.t*3)*.55-up*.95;cam.rotation.z-=h.roll*.55+fall*Math.sin(c.t*4.6)*.42;}
// Your hands on the way down. They reach out while you fall, catch the two straps when the canopy opens and hold on; the stick pulls one of
// them down. Everything is placed on the body, which hangs under the canopy, and then seen from the eye: looking down keeps them in sight,
// looking up shows them under the cords. The gun comes back up once the feet are on the ground.
const hung422={on:false,pull:[0,0],pose:null,strap:null},hanging422=()=>!!air419.chute&&respawn<=0;
// Woven webbing: a ribbed weave, two seams along the edges.
function web422(){const W=32,H=32,d=new Uint8Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const e=Math.min(x,W-1-x),rib=((x+(y>>1))%4<2?1:.80)*(y%4<2?1:.88),seam=e>3&&e<6?(y%8<5?1.35:.7):1,k=rib*seam*(e<2?.62:1),i=(y*W+x)*4;d.set([74*k,71*k,56*k,255].map(n=>Math.min(255,n)),i);}
 const t=B.RawTexture.CreateRGBATexture(d,W,H,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE),m=new B.StandardMaterial('riser',scene);t.vScale=14;t.anisotropicFilteringLevel=4;m.diffuseTexture=m.emissiveTexture=t;m.emissiveColor=new B.Color3(.10,.10,.10);m.diffuseColor=new B.Color3(.62,.62,.62);m.specularColor=new B.Color3(0,0,0);return m;}
function hangGrip422(a){const S=HAND323.scale,r=.0115,c=vec(0,-.013*S-r,-.070*S),t=[],at=(k,x)=>[x,c.y+Math.cos(k*Math.PI/3)*r,c.z+Math.sin(k*Math.PI/3)*r];for(let k=0;k<6;k++){const p=at(k,-.07),q=at(k+1,-.07),u=at(k,.07),v=at(k+1,.07);t.push(...p,...q,...u,...q,...v,...u);}
 return {at:c,pose:closeHand323(a,vec(0,0,0),B.Quaternion.Identity(),boundTris323(new Float32Array(t)),{thumb:{oppose:.95,forward:.35,start:[-.1,0,0],max:[.6,1,.9]}})};}
const straps422=()=>{const H=hung422;H.strap??=[0,1,2,3].map(i=>{const m=B.MeshBuilder.CreateBox('riser '+i,{width:.030,height:1,depth:.006},scene),w=m.material=H.web??=web422();m.parent=viewRig;m.renderingGroupId=1;m.isPickable=false;m.rotationQuaternion=B.Quaternion.Identity();m.setEnabled(false);return m;});return H.web;};
function poseHang422(dt){const c=air419.chute,H=hung422;if(!c){letGo422();return;}if(armAssets.length<2||!gunFitRoot)return;
 if(!H.on){H.on=true;H.pull=[0,0];document.body.classList.add('chute-on');H.pose??=armAssets.map(hangGrip422);straps422();}
 gunFitRoot.setEnabled(false);play339.prop?.setEnabled(false);viewRig.position.setAll(0);viewRig.rotationQuaternion=B.Quaternion.Identity();viewRig.setEnabled(true);
 const t=c.t||0,g0=clamp((t-.72)/.55,0,1),g=g0*g0*(3-2*g0),calm=calm419()?.2:1,up=-cam.rotation.x,h=EVENT419.hang(t,c.seed||0,9),sx=clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+stickX,-1,1);
 const body=B.Quaternion.RotationAxis(vec(1,0,0),-(up<0?up*.22:up)).multiply(B.Quaternion.RotationAxis(vec(0,1,0),clamp(EVENT419.wrap((c.turn??yaw+Math.PI)-yaw-Math.PI),-.35,.35))).multiply(B.Quaternion.RotationAxis(vec(0,0,1),-h.roll*.4));
 for(let i=0;i<2;i++){const a=armAssets[i],b=a.carryBase,s=i?-1:1;if(!b?.wrist)continue;H.pull[i]=damp(H.pull[i],Math.max(0,sx*s),5,dt);
  const jolt=t<1.9?Math.max(0,t-.85)*Math.exp(-(t-.85)*5)*.5:0,hold=vec(s*(.235+.02*H.pull[i]),.092-.13*H.pull[i]+jolt+.006*Math.sin(t*1.7+i*2)*calm,-.36+.03*H.pull[i]),open=vec(s*.40,-.02+.03*Math.sin(t*23+i)*calm,-.46+.02*Math.sin(t*19+i*3)*calm),foot=vec(s*.27,.47,-.07);
  const u=foot.subtract(hold).normalize(),inward=vec(-s*.93,.05,-.36),f=B.Vector3.Cross(u,inward);if(f.z>0)f.scaleInPlace(-1);const grip=handFrame323(f.asArray(),B.Vector3.Cross(f,u).scale(B.Vector3.Dot(B.Vector3.Cross(f,u),inward)<0?-1:1).asArray()),wide=handFrame323([s*.35,.25,-1],[-s*.1,-1,-.25]);
  const turn=body.multiply(B.Quaternion.Slerp(wide,grip,g)),P=H.pose[i],wrist=spin323(body,B.Vector3.Lerp(open,hold,g)).subtract(spin323(turn,P.at));
  const sh=spin323(body,vec(s*.25,-.30,.06));let d=wrist.subtract(sh),l=d.length();const reach=(UPPER339+FORE339)*.985;if(l>reach){sh.addInPlace(d.scale(1-reach/l));d=wrist.subtract(sh);l=reach;}d.scaleInPlace(1/l);
  const along=(UPPER339**2-FORE339**2+l*l)/(2*l),out=Math.sqrt(Math.max(0,UPPER339**2-along*along)),pole=spin323(body,vec(s*.55,-1,.1));pole.subtractInPlace(d.scale(B.Vector3.Dot(pole,d))).normalize();
  a.root.setEnabled(true);a.root.position.copyFrom(wrist);a.root.rotationQuaternion=turnFromY(sh.add(d.scale(along)).add(pole.scale(out)).subtract(wrist));b.wrist.rotationQuaternion=a.root.rotationQuaternion.conjugate().multiply(turn);
  for(const k of FINGERS339)for(let n=1;n<4;n++){const j=a.joints.get(k+n),q=P.pose.get(k+n);if(j&&q)j.node.rotationQuaternion=B.Quaternion.Slerp(j.q.multiply(B.Quaternion.RotationAxis(vec(1,0,0),-.22)),q,g);}
  const w=a.joints.get('Wrist'),T=a.joints.get('Twist');if(w&&T){const q=w.node.rotationQuaternion.multiply(w.q.conjugate()),m=Math.hypot(q.y,q.w);if(m>1e-4)T.node.rotationQuaternion=new B.Quaternion(0,q.y/m,0,q.w/m);}
  for(const [m,from,to] of [[H.strap[i],hold.subtract(u.scale(.03)),foot],[H.strap[i+2],vec(s*.15,-.40,-.10),hold.subtract(u.scale(.015))]]){const low=spin323(body,from),top=spin323(body,to),v=top.subtract(low);m.setEnabled(g>.5);m.scaling.y=v.length();m.position.copyFrom(low.add(top).scale(.5));m.rotationQuaternion=turnFromY(v);}}}
function letGo422(quiet){const H=hung422;if(!H.on)return;H.on=false;document.body.classList.remove('chute-on');for(const m of H.strap)m.setEnabled(false);if(!gunFitRoot)return;gunFitRoot.setEnabled(true);if(quiet||!visuals)return;positionArms();Object.assign(swap342,{dir:-1,k:1});combatAudio.swap(true,weapon.cat==='pistol');}
function flyers419(){const L=[];if(air419.me)L.push(Object.assign(air419.me,{who:playerCallsign,team:'blue'}));for(const b of bots)if(b.air&&!(b.dead>0))L.push(Object.assign(b.air,{who:b,team:b.team}));return L;}
const seen419=a=>({x:a.f.x,y:a.f.y,z:a.f.z,vx:-Math.sin(a.f.yaw)*a.f.speed,vz:-Math.cos(a.f.yaw)*a.f.speed,a});
// Everything in the air that is not in your hands: bots, other players, wrecks, canopies and rockets.
function advanceAir419(dt){const A=air419,E=EVENT419;if(!A.on)return;const low=appliedRender?.q==='low';
 for(const b of bots)if(!b.flown419&&(!b.net||b.net.ai)&&!(b.dead>0)&&!b.air&&elapsed<E.AIR.late){const mates=bots.filter(o=>o.team===b.team),people=mates.filter(o=>o.net&&!o.net.bot).length+(b.team==='blue'?1:0);b.air={f:E.spawn(side419(b.team),people+mates.filter(o=>!o.net||o.net.bot).indexOf(b)),hp:E.PLANE.hp,cool:0,t:0,s:{},mesh:null};b.flown419=true;}
 const all=flyers419();
 for(const a of all){const b=a.who;if(b===playerCallsign)continue;if(b.root.isEnabled())b.root.setEnabled(false);const f=a.f;a.t+=dt;
  if(b.net&&!b.net.ai){const st=netSample366(b.net,performance.now(),dt);if(st){const turn=E.wrap(st.yaw-f.yaw)/Math.max(dt,.004);f.roll=damp(f.roll,clamp(turn*1.05,-1.25,1.25),4,dt);f.yaw=st.yaw;f.pitch=damp(f.pitch,st.pitch,10,dt);f.over=st.o||0;f.spin=st.s||0;f.x=st.x;f.y=st.y;f.z=st.z;f.speed=Math.hypot(st.vx,st.vy||0,st.vz);}}
  else if(net233?a.t<E.AIR.intro:A.film)E.glide(f,dt);
  else{const s=a.s;s.pick=(s.pick||0)-dt;const foes=all.filter(o=>o.team!==a.team&&o.hp>0);if(s.pick<=0||!foes.includes(s.foe)){s.pick=3.5;s.foe=foes.map(o=>[o,Math.hypot(o.f.x-f.x,o.f.y-f.y,o.f.z-f.z)+(o.who===playerCallsign?70:45)*all.filter(m=>m!==a&&m.s?.foe===o).length]).sort((p,q)=>p[1]-q[1])[0]?.[0]||null;}
   const foe=s.foe,go=E.pilot(s,f,foe&&seen419(foe),dt);if(go.fire&&A.clouds&&A.clouds.through(f,foe.f)<.12)go.fire=false;const aim={yaw:go.yaw,pitch:go.pitch};E.keep(f,aim,dt);E.fly(f,aim.yaw,aim.pitch,go.throttle,dt);if(go.stunt)E.stunt(f,go.stunt,Math.random()<.5?-1:1);
   a.cool-=dt;if(go.fire&&a.cool<=0){a.cool=.14;const hit=Math.random()<E.pilot.hit(go.d,E.evading(foe.f)),o=foe.f,m=hit?1:9,r=()=>(Math.random()-.5)*m,end=vec(o.x+r(),o.y+r(),o.z+r());gunfire419(b,f,end);net233?.botShot?.(b.net.pid,{x:f.x,y:f.y-1.4,z:f.z},end);if(hit)hitPlane419(b,foe.who,E.PLANE.dmg);}
   if(!foes.length)a.quiet=(a.quiet||0)+dt;if(elapsed>=E.AIR.end||a.quiet>2.5+(b.index%5)*.8){losePlane419(b,undefined);continue;}}
  a.mesh??=part419(b.team==='red'?'foe':'low');posePlane419(a.mesh,f,dt);if(a.mesh&&A.me){const e=cam.position;a.mesh.setEnabled(Math.hypot(f.x-e.x,f.y-e.y,f.z-e.z)>6);}// one that crosses right in front of the eye hides everything
  burn419(a,dt,low);}
 wind422(all,dt);
 for(let i=A.falling.length-1;i>=0;i--){const w=A.falling[i],f=w.f;w.t+=dt;f.pitch=Math.max(-1.15,f.pitch-dt*.55);f.roll+=w.spin*dt*(.6+w.t*.7);f.yaw+=w.spin*dt*.35;f.speed=Math.min(58,f.speed+dt*8);E.glide(f,dt);posePlane419(w.mesh,f,dt);w.puff=(w.puff||0)-dt;if(w.puff<=0){w.puff=low?.11:.05;smoke419(f,2.6,.05,1.8);if(w.hot)flame419(f,2.2);}
  const y=floor419(f.x,f.z);if(f.y<=y+.8){stow419(w.mesh);A.falling.splice(i,1);blastFx342({x:f.x,y:y+.3,z:f.z},Math.abs(f.x)<playerHalf235[0]&&Math.abs(f.z)<playerHalf235[1]);}}
 for(const b of bots){if(b.chute419&&b.dead>0){b.chute419=null;b.fall419=true;canopy419(b,false);}if(b.canopy419){const p=b.root.position,c=b.chute419||{t:b.hung420=(b.hung420||0)+dt,seed:b.index};hang420(b.canopy419,b.chute419?{x:c.x,y:c.y,z:c.z}:{x:p.x,y:p.y,z:p.z},b.root.rotation.y,c,c.y===undefined?9:c.y-floor419(c.x,c.z));b.canopy419.clear420=air419.clouds?.through(cam.position,b.canopy419.position)??1;}}
 folds420(dt);
 if(A.chute){if(respawn>0){fold420(A.chute.mesh);A.chute=null;A.fell=true;}else if(!A.chute.mesh&&(A.chute.mesh=part419('chute')))A.chute.mesh.straps422?.setEnabled(false);/* your own are in your hands */}if(A.fell){if(respawn<=0)A.fell=false;else if(ownBody337){const p=ownBody337.root.position;p.y=Math.max(floor419(p.x,p.z),p.y-13*dt);}}
 rockets419(dt,all,low);A.clouds?.show(damp(A.clouds.k??=1,up419()?1:0,1.6,dt)<.02&&!up419()?0:A.clouds.k=damp(A.clouds.k,up419()?1:0,1.6,dt));A.clouds?.advance(dt);far419();}
// A place on a plane, x to its left wing, y up, z ahead, in the world.
const on421=(f,x,y,z)=>vec(x,y,z).applyRotationQuaternion(B.Quaternion.RotationYawPitchRoll(f.yaw+Math.PI,-f.pitch-(f.over||0),-f.roll-(f.spin||0))).addInPlaceFromFloats(f.x,f.y,f.z);
// The air at the wings. Every tip leaves a thread of vapour that stays where it was drawn and thins out, faint in level flight, thick in a
// hard turn: one mesh for all planes. Over your own wings the air itself is seen: streaks that come in, lift over the leading edge and tear
// off behind it, and a sheet of mist when the plane pulls hard.
const WIND422={low:[10,.085],full:[22,.05],planes:10};
function makeWind422(pit,low){
 const [K]=low?WIND422.low:WIND422.full,lines=WIND422.planes*2,n=lines*K,ix=[];for(let l=0;l<lines;l++)for(let k=0;k<K-1;k++){const a=(l*K+k)*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
 const m=new B.Mesh('event vapour',scene),d=new B.VertexData();d.positions=new Float32Array(n*6);d.uvs=new Float32Array(n*4);d.indices=ix;d.applyToMesh(m,true);m.alwaysSelectAsActiveMesh=true;m.isPickable=false;
 const look=(name,vs,fs,uniforms)=>{const t=new B.ShaderMaterial(name,scene,{vertexSource:vs,fragmentSource:'precision highp float;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}'+fs},{attributes:['position','uv'],uniforms,needAlphaBlending:true});t.backFaceCulling=false;t.disableDepthWrite=true;t.alphaMode=B.Constants.ALPHA_PREMULTIPLIED;return t;};
 // uv: across the thread -1..1, and how much of it is left
 m.material=look('event vapour','precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=viewProjection*vec4(position,1.);}','varying vec2 v;varying vec3 w;void main(){float e=1.-v.x*v.x,a=e*e*v.y*(.55+.6*noise(vec2(w.x+w.y,w.z-w.y)*1.7));gl_FragColor=vec4(vec3(.90,.88,.89)*a,a);}',['viewProjection']);
 // Two sheets over each wing (one on weak phones). uv: along the span, along the flow from ahead (0) to behind (1); its layer adds 2 to the first.
 const p=[],uv=[],ii=[],X=6,Z=12;for(const side of [-1,1])for(let q=0;q<(low?1:2);q++){const o=p.length/3;for(let a=0;a<=X;a++)for(let b=0;b<=Z;b++){const x=1.15+a/X*3.9,edge=2.38-(x-2.3)*.2,v=b/Z,z=edge+2.9-v*(2.9+edge-.1),ahead=z-edge;
   p.push(side*x,-.33+(x-2)*.1+.05+q*.09+.12*Math.exp(-ahead*ahead*2.2)-.05*Math.max(0,ahead),z);uv.push(a/X+q*2+(side>0?4:0),v);if(a<X&&b<Z){const g=o+a*(Z+1)+b;ii.push(g,g+1,g+Z+1,g+1,g+Z+2,g+Z+1);}}}
 const f=new B.Mesh('event flow',scene);Object.assign(new B.VertexData(),{positions:p,uvs:uv,indices:ii}).applyToMesh(f);f.isPickable=false;f.parent=pit;
 const t=f.material=look('event flow','precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 v;void main(){v=uv;gl_Position=worldViewProjection*vec4(position,1.);}',`varying vec2 v;uniform vec3 air;
void main(){float s=mod(v.x,2.),k=floor(v.x/2.)*17.,wob=noise(vec2(s*5.+k,v.y*3.-air.x*.7))*.05,u=s+wob,along=v.y-air.x;
 float gust=smoothstep(.34,.78,noise(vec2(s*3.1+k,along*.9+3.))),a=pow(noise(vec2(u*27.+k,along*1.7)),2.6)*noise(vec2(u*11.+k,along*5.+9.)),b=pow(noise(vec2(u*64.-k,along*2.6+4.)),4.)*.7;
 float body=smoothstep(.10,.56,v.y)*(1.-smoothstep(.80,1.,v.y)),rim=exp(-pow((v.y-.57)/.10,2.)),end=smoothstep(0.,.10,s)*(1.-smoothstep(.86,1.,s));
 float mist=(.35+.65*noise(vec2(u*7.+k,along*3.2)))*(.4+.6*noise(vec2(u*21.+k,along*6.)))*smoothstep(.50,.63,v.y)*(1.-smoothstep(.68,1.,v.y));
 float c=(((a*1.3+b)*body+(a+b)*rim*.6)*gust*(.34+.30*air.y)+mist*(.04+.42*air.z))*end;c=.40*(1.-exp(-c*2.6));gl_FragColor=vec4(vec3(.80,.79,.82)*c,c);}`,['worldViewProjection','air']);
 const A=air419;t.onBindObservable.add(()=>t.getEffect().setFloat3('air',A.flow,A.pull422,Math.max(0,A.pull422-.45)*1.8));
 A.flow=0;A.pull422=0;return A.vapour={m,K,lines,low,p:d.positions,u:d.uvs};}
// How hard a plane works the air, 0..1.
const pull422=f=>clamp(Math.max(EVENT419.evading(f)?1:0,Math.abs(f.wy||0)*.85,Math.abs(f.wp||0)*1.3,Math.abs(f.roll||0)*.45),0,1);
function wind422(all,dt){const V=air419.vapour;if(!V)return;const [K,step]=V.low?WIND422.low:WIND422.full,life=K*step,e=cam.position,P=V.p,U=V.u;let l=0,any=false;
 for(const a of all){if(l>=V.lines)break;const T=a.vapour422??={at:0,pts:[]};T.at-=dt;for(const q of T.pts)q.t+=dt;
  if(T.at<=0){T.at=step;const k=pull422(a.f);T.pts.unshift({t:0,k:(.20+.8*k)*(a===air419.me?1:a.mesh?.clear420??1),w:[-4.95,4.95].map(x=>on421(a.f,x,.06,-.5))});if(T.pts.length>K-1)T.pts.pop();}
  const now=[-4.95,4.95].map(x=>on421(a.f,x,.06,-.5));
  for(let w=0;w<2;w++,l++){for(let k=0;k<K;k++){const q=T.pts[Math.min(k-1,T.pts.length-1)],c=k&&q?q.w[w]:now[w],b=T.pts[Math.min(k,T.pts.length-1)]?.w[w]||now[w],o=(l*K+k)*6,i=(l*K+k)*4,age=k&&q?q.t/life:0;
    let dx=c.x-b.x,dy=c.y-b.y,dz=c.z-b.z;if(k&&T.pts.length<=k){const g=T.pts.length>1?T.pts[T.pts.length-2].w[w]:now[w];dx=g.x-c.x;dy=g.y-c.y;dz=g.z-c.z;}
    const vx=c.x-e.x,vy=c.y-e.y,vz=c.z-e.z;let sx=dy*vz-dz*vy,sy=dz*vx-dx*vz,sz=dx*vy-dy*vx;const far=Math.hypot(vx,vy,vz),n=Math.hypot(sx,sy,sz)||1,h=(.05+.24*age+far*.0011)/n;sx*=h;sy*=h;sz*=h;
    P[o]=c.x-sx;P[o+1]=c.y-sy;P[o+2]=c.z-sz;P[o+3]=c.x+sx;P[o+4]=c.y+sy;P[o+5]=c.z+sz;const s=(q?.k||0)*Math.min(1,k*.7)*(1-age)**1.5*.8*(k>=T.pts.length?0:1)*clamp((far-2.5)/4,0,1);U[i]=-1;U[i+2]=1;U[i+1]=U[i+3]=s;any||=s>.01;}}}
 for(;l<V.lines;l++)for(let k=0;k<K;k++){const i=(l*K+k)*4;U[i+1]=U[i+3]=0;const o=(l*K+k)*6;P.fill(0,o,o+6);}
 V.m.setEnabled(any);if(any){V.m.updateVerticesData('position',P);V.m.updateVerticesData('uv',U);}}
function burn419(a,dt,low){const k=a.hp/EVENT419.PLANE.hp;if(k>.55||a.hp<=0)return;a.puff=(a.puff||0)-dt;if(a.puff>0)return;a.puff=(low?.16:.07)*(k<.28?1:1.8);if(a===air419.me&&!air419.film){/* from the engine, past the canopy, never through it */const p=on421(a.f,a.side421=-(a.side421||1),.1,3.4);smoke419(p,.8,k<.28?.06:.3,.5);if(k<.28)flame419(p,.45);return;}const d=EVENT419.dir(a.f.yaw,a.f.pitch),p={x:a.f.x-d.x*1.2,y:a.f.y-d.y*1.2+.3,z:a.f.z-d.z*1.2};smoke419(p,1.5,k<.28?.06:.30,1);if(k<.28)flame419({x:a.f.x+d.x*2,y:a.f.y+.2,z:a.f.z+d.z*2},.9);}
function gunfire419(b,f,end){const s=audioSpace(f.x,f.z);combatAudio.enemy(Math.hypot(f.x-cam.position.x,f.y-cam.position.y,f.z-cam.position.z)*.6,s.pan,false,'lmg','m249',b);addTracer(on421(f,Math.random()<.5?-1.9:1.9,-.3,2),end,'original',true);}
function rockets419(dt,all,low){const A=air419,E=EVENT419,R=E.ROCKET;let r;while((r=E.rocket(A.seed,A.next)).at-R.fly<=elapsed){A.next++;if(r.at<=elapsed)continue;A.rockets.push(r);r.mesh=null;const s=audioSpace(r.x,r.z),d=Math.hypot(r.x-cam.position.x,r.y-cam.position.y,r.z-cam.position.z);if(!r.sky===!A.me&&d<70)combatAudio.rocket(s.pan,1/(1+(d/22)**1.5));burstFlash419(r.from);}
 for(let i=A.rockets.length-1;i>=0;i--){r=A.rockets[i];const u=1-(r.at-elapsed)/R.fly;if(u<1){const p=E.path(r,Math.max(0,u));r.mesh??=part419('rocket');posePlane419(r.mesh,{...p,roll:0},0);r.puff=(r.puff||0)-dt;if(r.puff<=0){r.puff=low?.14:.055;smoke419(p,1.1,.34,1);flame419(p,1.1);if(!r.sky&&!A.me&&u>.3)emit419({x:r.x,y:(r.top??=floor419(r.x,r.z))+.12,z:r.z,life:.2,s0:2.6,s1:3.4,shape:0,r:1,g:.12,b:.05,a:.5});}continue;}
  stow419(r.mesh);A.rockets.splice(i,1);const at={x:r.x,y:r.sky?r.y:floor419(r.x,r.z)+.3,z:r.z};if(r.sky)burst419(at);else blastFx342(at,true);
  for(const a of all){const own=a.who===playerCallsign;if(!own&&a.who.net&&!a.who.net.ai||A.film&&own)continue;const d=Math.hypot(a.f.x-at.x,a.f.y-at.y,a.f.z-at.z);if(d<R.reach)hitPlane419(null,a.who,Math.round(R.harm*(1-.6*d/R.reach)));}
  if(r.sky)continue;const spot=[+at.x.toFixed(1),+at.z.toFixed(1)],harm=p=>Math.round(frag342.harm(at,p,botSight)*R.ground/150);
  if(!A.me&&respawn<=0){const d=harm({x:motion.x,y:feet,z:motion.z});if(d)net233?net233.hit(net233.pid,d,false,spot,'rocket'):damage(d,at,playerCallsign,'rocket');}
  for(const b of bots.slice()){if(b.air||b.dead>0||b.net&&!b.net.ai)continue;const d=harm(b.root.position);if(!d)continue;if(net233)net233.botHit(b.net.pid,b.net.pid,d,spot,'rocket');else{hurtBot396(b,d);if(b.hp<=0)killBot(b,b,false,'rocket');}}}}
function burstFlash419([x,y,z]){flame419({x,y:y+1,z},6);smoke419({x,y:y+1,z},5,.3,2);}
// Your plane, one frame. x, z: the stick; the look moves the point it flies after. idle: the menu is open online, it holds its course.
function flyOwn419(dt,x,z,idle=false){const A=air419,E=EVENT419,m=A.me,f=m.f;if(idle&&!A.t)return;A.t+=dt;A.hint=Math.max(0,A.hint-dt);if(A.sure)A.sure=Math.max(0,A.sure-dt);
 if(A.film){E.glide(f,dt);yaw=f.yaw;pitch=0;jumpQueued=false;if(A.t>=E.AIR.intro)endIntro419();}
 else{if(!idle)yaw-=x*.95*dt;const L=A.lock;if(L&&Math.abs(z)<.12&&!idle){const far=Math.hypot(L.f.x-f.x,L.f.y-f.y,L.f.z-f.z);z=clamp((L.f.speed-E.PLANE.cruise)/9+clamp((far-48)/50,-.8,.6),-1,.7);}const aimAt={yaw,pitch},over=f.stunt&&f.stunt.kind!=='roll';A.turn=E.keep(f,aimAt,dt);E.lead(f,aimAt);const off=E.wrap(aimAt.yaw-f.yaw),k=Math.exp(-dt*6);E.fly(f,aimAt.yaw,aimAt.pitch,idle?0:z,dt);
  if(over){yaw=E.wrap(f.yaw+off*k);pitch=f.pitch+(pitch-f.pitch)*k;}else{yaw=aimAt.yaw;pitch=aimAt.pitch;}}// going over, the eyes stay on the nose
 carry419(f);m.mesh??=part419(A.film?'own':'pit');burn419(m,dt,appliedRender?.q==='low');if(A.film){posePlane419(m.mesh,f,dt);film419(f,A.t);}else seat421(f,dt);
 const foes=flyers419().filter(a=>a.team==='red'&&a.hp>0);A.quiet=foes.length||A.film?0:A.quiet+dt;
 if(!A.film&&!idle){assist419(foes,dt);m.cool=Math.max(m.cool-dt,-dt);while(trigger&&m.cool<=0){m.cool+=60/E.PLANE.rpm;fireOwn419(f,foes);}shotQueued=false;}
 if(jumpQueued){jumpQueued=false;if(A.sure||A.quiet>1){losePlane419(playerCallsign,undefined);return;}A.sure=2.2;}
 if(elapsed>=E.AIR.end||A.quiet>20){losePlane419(playerCallsign,undefined);return;}hud419(f,foes);}
// Holding a plane in the sights: the nearest one to the crosshair is kept hold of, and the view turns along with it, so the pilot only
// corrects. A mouse gets half of it. Whoever dives into a cloud is let go.
function assist419(foes,dt){const A=air419;aimFrictionMul=1;if(!aimAssistOn()){A.lock=null;return;}const d=E419dir(),e=cam.position,wrap=EVENT419.wrap;let best=null,off=.26;
 for(const a of foes){const x=a.f.x-e.x,y=a.f.y-e.y,z=a.f.z-e.z,l=Math.hypot(x,y,z);if(l>EVENT419.PLANE.range||(a.mesh?.clear420??1)<.12)continue;const g=Math.acos(clamp((x*d.x+y*d.y+z*d.z)/l,-1,1))*(a===A.lock?.6:1);if(g<off){off=g;best={a,loose:EVENT419.evading(a.f)?.3:1,yaw:Math.atan2(-x,-z),pitch:Math.asin(y/l),g:a===A.lock?g/.6:g};}}
 const was=A.lock===best?.a&&A.held;A.lock=best?.a||null;A.held=best;if(!best)return;const k=(touchMode?1:.5)*best.loose/* a roll shakes it off */,most=1.1*dt;aimFrictionMul=best.g<.12?.62:.85;
 if(was){yaw+=clamp(wrap(best.yaw-was.yaw)*.85*k,-most,most);pitch+=clamp((best.pitch-was.pitch)*.85*k,-most,most);}
 const pull=Math.min(.3,dt*k*(best.g<.12?trigger?3.4:1.8:.7));yaw+=wrap(best.yaw-yaw)*pull;pitch+=(best.pitch-pitch)*pull;}
const E419dir=()=>EVENT419.dir(yaw,pitch+(air419.me?.f.over||0));
function fireOwn419(f,foes){const A=air419,E=EVENT419,e=cam.position,a=E419dir(),P=E.PLANE,list=foes.map(seen419),on=E.sight(e,a,list,P.reach),far=on?on.s:120,t={x:e.x+a.x*far-f.x,y:e.y+a.y*far-f.y,z:e.z+a.z*far-f.z},l=Math.hypot(t.x,t.y,t.z),d=E.guns(f,Math.atan2(-t.x,-t.z),Math.asin(clamp(t.y/l,-1,1))),r=()=>(Math.random()-.5)*.012;d.x+=r();d.y+=r();d.z+=r();
 const hit=E.sight(f,d,list),s=hit?hit.s:P.range,end=vec(f.x+d.x*s,f.y+d.y*s,f.z+d.z*s),w=(A.wing=-(A.wing||1))*1.9,mesh=A.me.mesh,from=mesh?(mesh.computeWorldMatrix(true),B.Vector3.TransformCoordinates(vec(w,-.32,1.55),mesh.getWorldMatrix())):on421(f,w,-.32,1.55);A.kick=1;
 addTracer(from,end,'original',true,-1);emit419({x:from.x,y:from.y,z:from.z,life:.05,s0:.62,s1:.36,shape:0,r:1,g:.74,b:.4,a:.9});combatAudio.shot('lmg',false,false,'m249');net233?.shot(from,end);frags342.shake=Math.max(frags342.shake,.16);
 if(hit){hitPlane419(playerCallsign,hit.t.a.who,P.dmg);showHitMarker(false,false);combatAudio.hit();emit419({x:end.x,y:end.y,z:end.z,life:.12,s0:1.5,s1:.5,shape:0,r:1,g:.8,b:.5,a:1});}}
const calm419=()=>$('reducedMotion').value==='on';
// In the seat: the eyes are on the aim, the plane comes after them, so the cockpit swings a little in the view; the horizon tilts with the
// wings. SEAT421: the eye in the model; the stick stands higher and further than in the real one (STICK421), so the hands are seen.
const SEAT421=[0,.65,.32],STICK421=[.17,.10];
function seat421(f,dt){const A=air419,E=EVENT419,m=A.me.mesh,calm=calm419(),over=f.over||0,spin=calm&&f.stunt?.kind==='roll'?0:f.spin||0,roll=-f.roll*(calm?.15:.62)-spin,fast=clamp((f.speed-26)/9,-.5,1),p=on421(f,...SEAT421),h=A.head??={x:0,y:0};
 cam.rotationQuaternion=null;cam.updateUpVectorFromRotation=true;cam.position.copyFrom(p);cam.rotation.set(-pitch-over,yaw+Math.PI,roll);cam.fov=damp(cam.fov,verticalFov($('playerFov').value)*(calm?1:1+fast*.05+(f.stunt?.07:0)),5,dt);
 A.flow=(A.flow+dt*f.speed*.055)%1000;A.pull422=damp(A.pull422,pull422(f)*(calm?.4:1),5,dt);A.kick=(A.kick||0)*Math.exp(-dt*16);h.x=damp(h.x,clamp(f.wy,-1,1)*.022,4,dt);h.y=damp(h.y,f.stunt&&!spin?-.03:-f.wp*.02,4,dt);
 if(m){const buzz=calm?0:.0007+.0006*Math.max(0,fast),q=m.rotation;q.set(-pitch-over-(f.pitch-pitch)*.4,yaw+Math.PI+E.wrap(f.yaw-yaw)*.35,roll-f.roll*.08);
  const e=vec(SEAT421[0]+h.x+Math.sin(A.t*61)*buzz,SEAT421[1]-h.y+Math.sin(A.t*73)*buzz,SEAT421[2]+(calm?0:A.kick*.008)).applyRotationQuaternion(B.Quaternion.RotationYawPitchRoll(q.y,q.x,q.z));m.position.copyFrom(p).subtractInPlace(e);
  if(m.stick421){const t=m.stick421;const o=t.at421??=t.position.clone();t.position.y=o.y+STICK421[0];t.position.z=o.z+STICK421[1];t.rotation.x=damp(t.rotation.x,f.stunt&&!spin?-.16:-f.wp*.14,9,dt);t.rotation.z=damp(t.rotation.z,f.stunt?.kind==='roll'?f.stunt.side*.2:-f.wy*.16,9,dt);}}
 if(!calm&&appliedRender?.q!=='low'&&(fast>.35||f.stunt)&&Math.random()<dt*26){const d=E419dir(),a=Math.random()*6.283,R=3+Math.random()*5,w=on421(f,Math.cos(a)*R,Math.sin(a)*R,30);emit419({x:w.x,y:w.y,z:w.z,vx:-d.x*24,vy:-d.y*24,vz:-d.z*24,life:.6,s0:.03,s1:.03,shape:1,stretch:.09,r:.9,g:.88,b:.86,a:.22});}
 shakeFrag342();}
function stand421(){cam.updateUpVectorFromRotation=false;cam.upVector.set(0,1,0);cam.rotation.z=0;}
function stunt421(kind,side){const A=air419,f=A.me?.f;if(!f||A.film)return;const x=clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+stickX,-1,1);A.roll421=side||(Math.abs(x)>.2?Math.sign(x):-(A.roll421||1));if(EVENT419.stunt(f,kind,A.roll421)){A.hint=Math.min(A.hint,.01);combatAudio.frag('toss');}}
// Seven seconds in: the pilot close up, over the shoulder towards the burning city, the flight thundering past, then the stick is yours.
function film419(f,t){const A=air419,s=Math.sin(f.yaw),c=Math.cos(f.yaw),at=(fwd,right,up)=>vec(f.x-s*fwd+c*right,f.y+up,f.z-c*fwd-s*right),ease=u=>u*u*(3-2*u);let e,to,fov;f.roll=Math.sin(t*1.7)*.07;f.pitch=Math.sin(t*1.1)*.02;
 if(t<2.5){const u=ease(t/2.5);e=at(5.4-u*2.2,3.4-u*.6,.7+u*.75);to=at(-.4,-.2,.55);fov=.62;}
 else if(t<4.9){const u=ease((t-2.5)/2.4);e=at(-6.4+u*.7,-2.5+u*.8,2.0-u*.2);to=at(60,5,-9);fov=.88;}
 else{if(!A.pass||A.shot!==2)A.pass=at(f.speed*.95+2,6.5,-1.2);e=A.pass;to=at(1,0,.3);fov=.72;}
 const shot=t<2.5?0:t<4.9?1:2;if(shot!==A.shot){A.shot=shot;const n=bots.filter(b=>b.team==='blue').length+1,r=bots.filter(b=>b.team==='red').length;title368('AIR ASSAULT',`B-DAY · ${n} VS ${r}`);}
 cam.position.copyFrom(e);cam.rotationQuaternion=null;cam.setTarget(to);cam.fov=fov;}
function hud419(f,foes){const A=air419,E=EVENT419,h=$('air419'),show=!A.film;hudHidden(h,!show);if(!show)return;const v=Math.tan(cam.fov/2),w=v*innerWidth/innerHeight,V=cam.getViewMatrix(true),
 screen=(x,y,z)=>{const q=B.Vector3.TransformCoordinates(vec(x,y,z),V),fwd=-q.z,k=Math.max(.01,Math.abs(fwd));return {fwd,x:q.x/k/w,y:q.y/k/v,r:q.x};},e=cam.position,put=(n,x,y)=>hudStyle(n,'transform',`translate(${((.5+x/2)*innerWidth).toFixed(1)}px,${((.5-y/2)*innerHeight).toFixed(1)}px)`);
 let hot=false;
 for(let i=0;i<5;i++){const a=foes[i],m=A.marks[i]??=$('airMarks').appendChild(hudNode('div','air-mark nx-ar-skip'));if(!m.firstChild)m.append(hudNode('i'),hudNode('b'));hudHidden(m,!a);if(!a)continue;const x=a.f.x-e.x,y=a.f.y-e.y,z=a.f.z-e.z,p=screen(a.f.x,a.f.y,a.f.z);let out=p.fwd<1||Math.abs(p.x)>.9||Math.abs(p.y)>.72,mx=p.x,my=p.y;if(p.fwd>1&&Math.hypot(p.x*w,p.y*v)<.035)hot=true;
  if(out){const g=p.fwd<1&&Math.abs(p.r)<8?1:p.r;const l=Math.max(Math.abs(p.x)/.9,Math.abs(p.y)/.66,.01);if(p.fwd<1){mx=Math.sign(g)*.9;my=clamp(p.y,-.4,.4);}else{mx/=l;my/=l;}}m.classList.toggle('out',out);hudStyle(m,'opacity',(a.mesh?.clear420??1)<.12?'.35':'1');hudStyle(m.firstChild,'transform',out?`rotate(${Math.atan2(mx*innerWidth,my*innerHeight).toFixed(2)}rad)`:'');put(m,mx,my);const t=Math.round(Math.hypot(x,y,z))+' m';if(m.lastChild.textContent!==t)m.lastChild.textContent=t;}
 $('airAim').classList.toggle('hot',hot);const hull=clamp(A.me.hp/E.PLANE.hp,0,1);hudStyle($('airBar'),'transform',`scaleX(${hull.toFixed(3)})`);$('airHull').classList.toggle('low',hull<.3);hudText('airLeft',Math.ceil(hull*100)+'%');
 const ar=arabic356(),left=Math.ceil(E.AIR.end-elapsed),key=touchMode?(ar?'زر القفز':'JUMP'):'SPACE';for(const b of ['airRoll','airLoop','airTurn'])$(b).classList.toggle('wait',!!f.stunt||f.rest>0);hudText('airHint',A.sure?(ar?`${key} مرة تانية تنط بالبراشوت`:`${key} AGAIN TO BAIL OUT`):A.quiet>1?(ar?`السما بقت بتاعتكم · ${key} عشان تنزل`:`THE SKY IS YOURS · ${key} TO DROP IN`):left<=12?(ar?`البراشوت بعد ${left}`:`BAILING OUT IN ${left}`):A.turn?(ar?'راجع لأرض المعركة':'TURNING BACK TO THE FIGHT'):A.hint>0?(A.hint>6?touchMode?(ar?'اسحب عشان توجّه · العصاية للسرعة':'DRAG TO STEER · STICK FOR SPEED'):ar?'الماوس للتوجيه · W و S للسرعة':'MOUSE STEERS · W / S SPEED':touchMode?(ar?'حد وراك؟ لفّة أو قلبة أو ارجع عليه':'SOMEONE BEHIND YOU? ROLL, LOOP OR TURN BACK'):ar?'Q و E لفّة · R قلبة كاملة · F ارجع عليه':'Q / E ROLL · R LOOP · F TURN BACK'):'');}
// Another player's plane, seen in what their game sends (flag 2048). True while they fly.
function remote419(b,st){const on=!!(st.f&2048)&&air419.on;if(!on){if(b.air)losePlane419(b,undefined);canopy419(b,!!(st.f&1024)&&air419.on);return false;}if(b.air)return true;if(b.flown419)return false;b.air={f:{...st,roll:0,speed:26,wy:0,wp:0},hp:EVENT419.PLANE.hp,cool:0,t:0,mesh:null};b.root.setEnabled(false);return true;}
function engineSound419(){const m=air419.me;if(m)return {level:air419.film?.62:.42,pan:0,cutoff:9000,rate:.86+m.f.speed/170};let near=1e9;for(const b of bots)if(b.air)near=Math.min(near,Math.hypot(b.air.f.x-cam.position.x,b.air.f.y-cam.position.y,b.air.f.z-cam.position.z));return near<200?{level:.5/(1+(near/28)**1.5),pan:0,cutoff:4200,rate:1}:null;}
listen($('finSkip'),'click',endIntro419);listen(document,'keydown',e=>{if(air419.film&&!paused&&!e.repeat&&['Enter','Space'].includes(e.code))endIntro419();});
// v360: what the match needs loads behind a short cover, so nothing stops the game once it runs. A shader or a texture first
// seen in the middle of a fight is a frozen frame. After `limit` the match starts anyway and the rest loads as it plays.
const COVER360={limit:8000,least:500,on:false,blind:false,at:0};// blind: nothing is drawn behind the cover until all is there
function fillCover360(k){if(COVER360.on)$('coverBar').style.transform=`scaleX(${k})`;}
async function openCover360(){
 const e=$('matchCover'),{MAP300:map,WINTER373:winter}=modules['graphics.js']||{},harbor=map==='harbor';COVER360.on=true;COVER360.at=performance.now();
 e.style.backgroundImage=`url(assets/ui/${winter?'maps/harborwinter':harbor?'hof152/harbor':'maps/bday_v416'}.jpg)`;$('coverMap').textContent=winter?'WINTER EVENT':harbor?'HARBOR':'B-DAY';$('coverMode').textContent=matchRules.label;
 e.classList.remove('out');e.hidden=false;fillCover360(0);await yieldWarmup236();fillCover360(.12);await yieldWarmup236();COVER360.blind=true;// on the glass before the heavy work
}
function closeCover360(){COVER360.blind=false;if(!COVER360.on)return;fillCover360(1);COVER360.on=false;const e=$('matchCover');e.classList.add('out');setTimeout(()=>{if(!COVER360.on)e.hidden=true;},300);}
const coverLeft360=()=>new Promise(ok=>{COVER360.quit=ok;setTimeout(ok,Math.max(0,COVER360.at+COVER360.limit-performance.now()));});
async function underCover360(people){
 await Promise.race([Promise.all([people.then(loadOwnBody337),loadSupport357(),loadEvent419()]).then(()=>{fillCover360(.8);return buildShaders360(24,()=>COVER360.on);}).then(()=>{COVER360.blind=false;return new Promise(ok=>warmShaders350(scene.meshes.filter(m=>m.isEnabled()),()=>warmShaders350([],ok,2),1));}).then(()=>warmParked342(()=>COVER360.on)).catch(e=>console.warn('Match cover',e)),coverLeft360()]);
 if(COVER360.on&&second376)swapKits342();COVER360.blind=false;fillCover360(1);await new Promise(ok=>setTimeout(ok,Math.max(120,COVER360.at+COVER360.least-performance.now())));
}
async function deploy(){
 if(!ready||!startupWarmupDone236||playing||deploying)return;
 deploying=true;if(touchMode)guard328(appliedRender.q,30000);document.body.classList.remove('deploy-failed');matchRules=MATCH_MODES[lobbyMode422()];$('deploy').disabled=true;$('deploy').textContent='PREPARING…';message('Preparing selected weapon…');
 try{
  await openCover360();previewOpen=false;restorePreviewScene();previewRevision++;
  // Invalidate any slow gunsmith preview. setupGun checks its serial after every async load.
  ++loadSerial;viewRig?.setEnabled(false);
  await setupKits342();
  // The squad-bay weapon previews are menu-only. Release their cloned meshes and attachments before gameplay.
  releaseLobbyStageWeapons240();
  bots.forEach((b,i)=>resetBot(b,b.index??i));
  playing=true;hofSetMenuVisibility(false);paused=false;matchEnd=false;lockWasActive=false;elapsed=blue=red=kills=deaths=0;resetKillUI();startMode394();nextShot=flash=recoil=0;spawnPlayer();startAir419();
  document.body.classList.add('playing');document.body.classList.toggle('touch-playing',touchMode);engine.resize();requestAnimationFrame(()=>engine.resize());$('hud').hidden=false;resetInput();showHud();paused=true;fillCover360(.3);
  $('deploy').textContent='DEPLOY  →';await underCover360(populateBotsInBackground());if(!playing||matchEnd)return;
  startInput();syncOrientation();
  if(!touchMode){paused=true;$('pauseTitle').textContent='READY TO DEPLOY';$('summary').textContent='Click play to capture your mouse. Drag-to-look is available if capture is blocked.';$('resume').textContent='PLAY';$('resume').hidden=false;$('pause').hidden=false;updateControls();}
 }catch(e){
  console.error('Deployment failed',e);document.body.classList.add('deploy-failed');console.warn('[HOF deploy]',e);message('Could not start the match. Try again.');$('deploy').disabled=false;$('deploy').textContent='RETRY DEPLOY';
 }finally{deploying=false;closeCover360();}
}
function pause(){if(!playing||matchEnd)return;combatAudio.stop();paused=true;openMap419(false);lockWasActive=false;resetInput();$('pauseTitle').textContent='PAUSED';$('summary').textContent=touchMode?'Tap resume to continue.':'Resume to continue; mouse capture is optional.';$('resume').textContent='RESUME';$('resume').hidden=false;$('pause').hidden=false;document.exitPointerLock?.();}
function endMatch(){if(matchEnd)return;COVER360.quit?.();life343(false);combatAudio.stop();finishLobbyRecord();paused=matchEnd=true;lockWasActive=false;resetInput();document.exitPointerLock?.();$('pauseTitle').textContent=blue>red?'VICTORY':blue<red?'DEFEAT':'DRAW';const coins400=window.hofWallet?.match?.(blue>red,!!net233)||0;coins329+=coins400;$('summary').textContent=`${kills} eliminations · ${deaths} deaths · ${blue}–${red} · ${matchXP} match XP`+(coins400?` · +${coins400} coins`:'');$('resume').hidden=true;$('pause').hidden=startFilm368();}
function exit(){if(playing&&!matchEnd&&elapsed>30)countMatch396();stopFilm368();COVER360.quit?.();netLeave233();resetKillUI();combatAudio.stop();if(parked342&&second376)swapKits342();dropParked342();clearFrags342();clearHitFx344();life343(false);rekit343.run++;rekit343.want=rekit343.fresh=false;++loadSerial;playing=false;paused=false;selectWeapon();$('scopeOverlay').hidden=true;$('scopeDot').hidden=true;$('rotateNotice').hidden=true;try{screen.orientation?.unlock?.();}catch{}lockWasActive=false;resetInput();document.exitPointerLock?.();viewRig.setEnabled(false);flashLight.intensity=0;hofSetMenuVisibility(hofShowcaseActive());requestLobbyEquipment();for(const b of bots){if(!perfLegacy224)resetActorClips(b);b.root.setEnabled(false);}hideOwnBody337();$('pause').hidden=true;$('hud').hidden=true;document.body.classList.remove('playing','touch-playing');$('deploy').disabled=false;message('Ready.');}
// ---------------------------------------------------------------- 3.68 the end of a match
// The last kill once more, slowed down, then the winners with the result over them. A tape of the last seconds (where everyone was,
// 20 times a second) is played back on the operators of the match, so nothing is loaded or built for it.
const TAPE368=Object.freeze({step:.05,before:2,after:.75,slow:.28,keep:4,winners:2.6});
const tape368={clock:0,next:0,rows:[],shots:[],kill:null};let film368=null,filmRate368=1;
function clearTape368(){tape368.clock=tape368.next=0;tape368.rows=[];tape368.shots=[];tape368.kill=null;}
function tapeShot368(who,to,hit){if(!film368)tape368.shots.push({at:tape368.clock,who,x:to.x,y:to.y,z:to.z,hit:!!hit});}
function tapeFilm368(dt){
 const T=tape368;T.clock+=dt;if(T.clock<T.next)return;T.next=T.clock+TAPE368.step;
 const cast=[{who:playerCallsign,x:motion.x,y:feet,z:motion.z,turn:yaw+Math.PI,pitch,seen:motion.ads>.3||sustainClock233-firedAt233<1,stance:motion.slide>0?'slide':motion.ground===false?'air':motion.body<1.5?'crouch':'',down:respawn>0}];
 for(const b of bots){const p=b.root.position;cast.push({who:b,x:p.x,y:p.y,z:p.z,turn:b.root.rotation.y,pitch:b.net?.pitch||0,seen:!!b.ai?.seen,stance:b.stance338||'',down:b.dead>0||!!b.net?.hidden});}
 T.rows.push({at:T.clock,cast});cutTape368();
 while(T.rows[0].at<T.clock-TAPE368.keep)T.rows.shift();while(T.shots[0]?.at<T.clock-TAPE368.keep)T.shots.shift();
}
// The newest kill keeps its own piece of the tape: a match can run out of time long after it.
function cutTape368(now){const T=tape368,k=T.kill;if(!k||k.rows||!now&&T.clock<k.at+TAPE368.after)return;const from=k.at-TAPE368.before;k.rows=T.rows.filter(r=>r.at>=from-TAPE368.step);k.shots=T.shots.filter(s=>s.at>=from);}
// shortcut: your own operator holds the primary even when the second gun made the kill; load the second gun for it if that matters.
const actor368=who=>{const b=who===playerCallsign?ownBody337:who;return b?.root&&b.gear&&!b.root.isDisposed()&&bots.includes(b)?b:null;};
function away368(b){resetActorClips(b);standUp337(b);b.dead=1;if(b.net)b.net.hidden=true;b.root.setEnabled(false);}
function enter368(b){const s=b.ai;b.dead=0;if(b.net)b.net.hidden=false;b.film368={pitch:0,hold:null};endToss343(b);standUp337(b);resetActorClips(b);b.hitReact=b.peek363=b.cam=null;s.target=s.pendingShot=null;s.reload=s.flash=s.slide=s.air=0;s.seen=false;b.root.rotation.x=b.root.rotation.z=0;b.gear.visualDirection=b.gear.visualGrip=null;setEnemyOutline(b,false);b.marker?.setEnabled(false);coverActor355(b,false);b.root.setEnabled(true);}
// True when a film runs: the result then waits for it (or for the Skip button).
function startFilm368(){
 try{
  cutTape368(true);const k=tape368.kill,won=blue>red?'blue':blue<red?'red':null;if(document.hidden||!k&&!won)return false;
  clearFrags342();clearSupport357();clearHitFx344();clearHitMarker();damageTime=0;incoming={pulse:0,edge:0,kick:0};viewRig.setEnabled(false);flashLight.intensity=0;hudHidden($('scopeOverlay'),true);hudHidden($('scopeDot'),true);cam.rotationQuaternion=null;
  if(ownBody337)bots.push(ownBody337);for(const b of bots){b.film368={pitch:0,hold:null};away368(b);}
  film368={won,k,part:'',t:0,real:0};paused=false;document.body.classList.add('hof-film');$('finale').hidden=false;
  const by=k&&actor368(k.by),who=k&&actor368(k.who);if(who&&k.rows.length>4)killPart368(by,who);else winPart368();return true;
 }catch(e){console.warn('Final scene unavailable',e);stopFilm368();paused=true;return false;}
}
function title368(title,sub){hudText('finTitle',title);hudText('finSub',sub);const e=$('finale');e.classList.remove('cut');void e.offsetWidth;e.classList.add('cut');}
function killPart368(by,who){
 const F=film368,k=F.k,row=k.rows.filter(r=>r.at<=k.at+TAPE368.step).pop()||k.rows[0],at=row.cast.find(c=>c.who===k.who),from=row.cast.find(c=>c.who===k.by);
 const dx=from?at.x-from.x:Math.sin(at.turn),dz=from?at.z-from.z:Math.cos(at.turn),n=Math.hypot(dx,dz)||1;
 Object.assign(F,{part:'kill',t:k.rows[0].at,row:0,shot:0,by,who,dx:dx/n,dz:dz/n,died:false,eye:null,side:clearSide337(at,Math.atan2(dx,dz)),at:vec(at.x,at.y+1.2,at.z),shoulder:!!by&&by!==who&&!k.frag});
 $('feed').replaceChildren(k.row);title368('FINAL KILL','');
}
function winPart368(){
 const F=film368;if(!F.won){finishFilm368();return;}
 filmRate368=1;for(const b of bots)away368(b);
 const rank=b=>(b===ownBody337?playerCallsign:b).tally368||0,own=F.won==='blue'&&actor368(playerCallsign),team=bots.filter(b=>b.team===F.won&&b.gear&&!b.root.isDisposed()).sort((a,b)=>(b===own)-(a===own)||rank(b)-rank(a)).slice(0,5);
 if(!team.length){finishFilm368();return;}
 const S=STAGE368[modules['graphics.js']?.MAP300||'harbor'],c=Math.cos(S.turn),s=Math.sin(S.turn);
 team.forEach((b,i)=>{const [x,z,turn,low]=SPOTS368[i];enter368(b);b.film368.low=low;b.film368.delay=[0,.35][i];b.root.position.set(S.x+x*c+z*s,0,S.z-x*s+z*c);b.root.rotation.y=S.turn+turn;});
 Object.assign(F,{part:'win',t:0,real:0,team,S});$('feed').replaceChildren();
 title368(F.won==='blue'?'VICTORY':'DEFEAT',(own?playerProfile241.name:team[0].name)||'');
}
// The winners stand here, facing `turn`: open ground with something to see behind. Spots: x to their left, z ahead, own turn, down on a knee.
const STAGE368={bday:{x:10.5,z:.4,turn:Math.PI/2},harbor:{x:24,z:0,turn:-Math.PI/2}};
const SPOTS368=[[0,0,0],[-.95,-.55,.1],[.95,-.55,-.1],[1.75,.05,-.22,true],[-1.75,.05,.22,true]];
function advanceFilm368(dt){
 const F=film368,real=dt/filmRate368;F.t+=dt;F.real+=real;
 // whatever goes wrong in here, the result still comes
 try{if(F.part==='kill')advanceKill368(F,dt,real);else advanceWin368(F,dt);}catch(e){console.warn('Final scene stopped',e);stopFilm368();paused=true;$('pause').hidden=false;}
}
function advanceKill368(F,dt,real){
 const k=F.k,rows=k.rows,left=F.t-k.at;if(left>TAPE368.after){winPart368();return;}
 filmRate368=damp(filmRate368,left<-.28?1:left<.3?TAPE368.slow:.6,14,real);
 while(F.row<rows.length-2&&rows[F.row+1].at<=F.t)F.row++;
 const a=rows[F.row],z=rows[F.row+1]||a,u=clamp((F.t-a.at)/((z.at-a.at)||1),0,1),still=F.t>z.at,seen=new Set();
 for(const p of a.cast){
  const b=actor368(p.who);if(!b)continue;seen.add(b);const q=z.cast.find(c=>c.who===p.who)||p,mine=b===F.who,r=b.root.position,down=mine?left>=0:p.down;
  if(down){if(b.dead<=0){const d=mine?[F.dx,F.dz]:[-Math.sin(p.turn),-Math.cos(p.turn)];startDeath337(b,...d,mine&&k.head);b.dead=2.5;if(mine){addImpact(vec(r.x,r.y+(k.head?1.62:1.25),r.z),'original',true);combatAudio.kill();}}advanceBotDeath(b,dt);continue;}
  if(b.dead>0)enter368(b);
  const jump=Math.hypot(q.x-p.x,q.z-p.z)>1,v=jump?0:u,span=(z.at-a.at)||1;r.set(lerp(p.x,q.x,v),Math.max(0,lerp(p.y,q.y,v)),lerp(p.z,q.z,v));b.root.rotation.y=lerpAngle233(p.turn,q.turn,v);b.film368.pitch=lerp(p.pitch,q.pitch,v);if(b.blob)b.blob.position.y=.018-r.y;
  b.ai.seen=p.seen;b.ai.flash=Math.max(0,b.ai.flash-dt);b.vx=jump||still?0:(q.x-p.x)/span;b.vz=jump||still?0:(q.z-p.z)/span;moveActor338(b,dt,b.vx,b.vz,{seen:p.seen,crouched:p.stance==='crouch',sliding:p.stance==='slide',air:p.stance==='air'});
 }
 for(const b of bots)if(!seen.has(b)&&b.root.isEnabled())away368(b);
 for(let s;(s=k.shots[F.shot])&&s.at<=F.t;F.shot++){const b=actor368(s.who);if(!b||b.dead>0)continue;const p=b.root.position;b.ai.flash=.075;b.ai.pendingShot={x:s.x,y:s.y,z:s.z,hit:s.hit};const w=b.botWeapon;combatAudio.enemy(Math.hypot(p.x-cam.position.x,p.z-cam.position.z),0,false,w?.cat||'ar',w?.id,b);}
 // Over the shoulder of the one who shoots; from the round on, close to the one who falls, with the other behind.
 const calm=$('reducedMotion').value==='on',v=F.who.root.position,shoulder=F.shoulder&&left<.04;let eye,at;
 if(shoulder){
  const p=F.by.root.position,x=v.x-p.x,z=v.z-p.z,n=Math.hypot(x,z)||1,fx=x/n,fz=z/n;const back=h=>{let d=.3;while(d<2.1&&!blocked(p.x-fx*(d+.2)-fz*h,p.z-fz*(d+.2)+fx*h,p.y+1.5,.2,.3))d+=.2;return d;};
  // the right shoulder, unless a wall leaves no room there
  if(back(F.hand??=.6)<1)F.hand=[.6,-.6,0].sort((a,b)=>back(b)-back(a))[0];
  const d=back(F.hand);eye=vec(p.x-fx*d-fz*F.hand,p.y+1.72,p.z-fz*d+fx*F.hand);at=vec(p.x+fx*Math.max(n,5),lerp(p.y,v.y,n>5?1:n/5)+1.2,p.z+fz*Math.max(n,5));cam.fov=lerp(.86,.6,calm?0:clamp((F.t-rows[0].at)/TAPE368.before,0,1)**2);
 }else{
  const S=F.side,hips=F.who.deathPhysics?.hips?.getAbsolutePosition(),d=calm?S.d:S.d-.35*clamp(left/TAPE368.after,0,1),c=F.shoulder||left>0?v:F.at;eye=vec(F.at.x+S.x*d,F.at.y+.05,F.at.z+S.z*d);at=hips?hips.add(vec(0,.18,0)):vec(c.x,c.y+(c===v?1.2:0),c.z);cam.fov=.78;
 }
 const cut=!F.eye||F.cut!==shoulder;F.cut=shoulder;F.eye=cut?eye:B.Vector3.Lerp(F.eye,eye,1-Math.exp(-(shoulder?9:20)*real));F.look=cut?at:B.Vector3.Lerp(F.look,at,1-Math.exp(-8*real));cam.position.copyFrom(F.eye);cam.setTarget(F.look);
}
function advanceWin368(F,dt){
 for(const b of F.team){
  const f=b.film368,clips=b.clipMap||(b.clipMap=new Map(b.a.a.animationGroups.map(g=>[g.name,g])));
  if(f.delay!=null&&F.t>=f.delay&&clips.has('Win_Raise')){f.hold='win';b.blendRate=12;setActorClip(b,clips.get(F.t<f.delay+1.25?'Win_Raise':'Win_Hold'),1);blendActorClips(b,dt);b.visualSpeed=0;b.stance338='';}
  else moveActor338(b,dt,0,0,{seen:false,crouched:!!f.low,sliding:false,air:false});
 }
 // Close on the first of them, then back until everyone is in the picture.
 const k=$('reducedMotion').value==='on'?1:1-Math.pow(1-clamp(F.t/2.4,0,1),3),S=F.S,a=S.turn+.3-.42*k,d=lerp(1.9,4.3,k);
 cam.position.set(S.x+Math.sin(a)*d,lerp(1.25,1.12,k),S.z+Math.cos(a)*d);cam.fov=lerp(.62,.74,k);cam.setTarget(vec(S.x,lerp(1.62,1.18,k),S.z));
 if(!F.shown&&F.t>=TAPE368.winners)finishFilm368();
}
// The result; the winners stay behind it.
function finishFilm368(){const F=film368;if(!F||F.shown)return;F.shown=true;$('finale').hidden=true;$('pause').hidden=false;if(F.part!=='win'){stopFilm368();paused=true;}}
function skipFilm368(){const F=film368;if(!F||F.shown||F.real<.4)return;if(F.part==='kill')winPart368();else finishFilm368();}
function stopFilm368(){filmRate368=1;$('finale').hidden=true;document.body.classList.remove('hof-film');if(!film368)return;film368=null;for(const b of bots){b.film368=null;b.marker?.setEnabled(true);}const i=bots.indexOf(ownBody337);if(i>=0)bots.splice(i,1);hideOwnBody337();}
listen($('finSkip'),'click',skipFilm368);listen(document,'keydown',e=>{if(film368&&!e.repeat&&['Escape','Enter','Space'].includes(e.code))skipFilm368();});
// ---------------------------------------------------------------- network play bridge (hof-net-1.0.js drives it)
// Remote players are operators like the bots, flagged with b.net and moved from snapshots instead of AI. The local
// player always sees their own team as blue and the other team as red. The host owns hits, health, score and clock.
let net233=null,netStash233=null;const netClaims233=new Map();
// 3.66: other players are drawn a little in the past, so that the next position is already here when it is needed. Each
// position carries its sender's clock (c): how unevenly the line delivers no longer changes how they move. The delay follows
// the line, about 100 ms on a good one and more on mobile data, and changes slowly.
const NET_LAG366={min:80,max:350,start:110,coast:150};
let netFrame366=0,netNow366=0;// when this frame's movement was worked out; the moment that a step of the simulation stands for
function netArrive366(n,st,t){
 const buf=n.buf,last=buf[buf.length-1];
 if(!Number.isFinite(st.c))st.t=t;// an older version of the game
 else{
  if(last&&st.c<last.c-2000){buf.length=0;n.base=null;}// a new page, a new clock
  else if(last&&st.c<=last.c)return false;// the same position again, or one that was overtaken
  const way=t-st.c;n.base=n.base==null||way-n.base>600?way:Math.min(way,n.base+(t-n.heard)*.001);st.t=st.c+n.base;
 }
 const prev=buf[buf.length-1],need=prev?t-prev.t+15:0;
 n.need=Math.max(need<1000?need:0,(n.need||0)-(t-(n.heard??t))*.025);n.heard=t;
 buf.push(st);if(buf.length>12)buf.shift();return true;
}
function netSample366(n,now,dt){
 const want=clamp(n.need||0,NET_LAG366.min,NET_LAG366.max),lag=n.lag??NET_LAG366.start;n.lag=lag+clamp(want-lag,-dt*50,dt*150);
 const t=now-n.lag,buf=n.buf;while(buf.length>1&&buf[1].t<=t)buf.shift();
 const a=buf[0],b=buf[1];if(!a)return null;
 if(b&&b.t>a.t&&Math.hypot(b.x-a.x,b.z-a.z)<(b.f&3072?22:6)){const k=clamp((t-a.t)/(b.t-a.t),0,1);const o=(b.o||0)-(a.o||0),s=(b.s||0)-(a.s||0),same=Math.abs(o)<2&&Math.abs(s)<2,near=k<.5?a:b;/* the end of a loop is a jump in the numbers, not in the air */return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z:a.z+(b.z-a.z)*k,yaw:same?lerpAngle233(a.yaw,b.yaw,k):near.yaw,pitch:b.pitch,vx:b.vx,vz:b.vz,f:b.f,...(b.f&2048&&{vy:b.vy,o:same?(a.o||0)+o*k:near.o,s:same?(a.s||0)+s*k:near.s})};}
 const s=b?0:clamp(t-a.t,0,NET_LAG366.coast)/1000;return s?{...a,x:a.x+(a.vx||0)*s,z:a.z+(a.vz||0)*s,y:a.f&2048?a.y+(a.vy||0)*s:a.y}:a;// nothing newer yet: carry on for a moment
}
const NET_KITS233={scarl:0,mp5:1,ak47:2};
function netKit233(id){if(id in NET_KITS233)return NET_KITS233[id];const w=catalog?.WEAPONS?.find(x=>x.id===id);return w?.cat==='smg'?1:w?.cat==='ar'?0:2;}
function netActor233(pid){return bots.find(b=>b.net?.pid===pid)||null;}
async function createNetActor233(p,localTeam){
 if(matchRules.guns)p={...p,weapon:gun394(p.k||0).id};
 const team=p.team===localTeam?'blue':'red',root=new B.TransformNode('player '+p.pid,scene);let a=null;
 try{
  const skin=otherSkin373(p.bot?'':p.skin);a=await loadOperator(root,skin);a.a.animationGroups.forEach(g=>g.stop());
  const body=B.MeshBuilder.CreateCapsule('hitbox',{height:1.8,radius:.30},scene);body.parent=root;body.position.y=.9;body.visibility=0;body.isPickable=true;
  const b={index:100+bots.length,root,a,skin,body,team,name:String(p.name||'PLAYER').slice(0,16).toUpperCase(),hp:100,dead:0,rung:p.k||0,route:[],think:0,shot:0,anim:null,vx:0,vz:0,phase:0,bank:0,pitchPose:0,net:{pid:p.pid,team:p.team,up:p.up,bot:!!p.bot,buf:[],lastShot:0}};
  body.metadata={bot:b};teamAppearance(b);const kits=netKits343(p);await equipBot(b,netKit233(p.weapon),kits[0]);Object.assign(b.net,{kits,side:false,guns:[[b.gear,b.botWeapon,b.camo],null]});
  for(const m of a.a.meshes)if(m.getTotalVertices?.()>0){m.receiveShadows=true;if(!touchMode)shadow?.addShadowCaster(m);}
  const blob=B.MeshBuilder.CreateGround('operator contact shadow',{width:1.15,height:1.15},scene);blob.parent=root;blob.position.y=.018;blob.isPickable=false;blob.material=operatorBlobMaterial();b.blob=blob;
  resetBot(b,0);b.ai.seen=false;b.ai.target=null;b.root.setEnabled(false);b.dead=1;b.net.hidden=true;b.net.bot=!!p.bot;b.net.ai=!!(p.bot&&net233?.hostBots);
  if(!net233||netActor233(p.pid)){disposeActor337(root,a);return null;}
  bots.push(b);if(b.net.ai)netBotSpawn233(b);return b;
 }catch(error){console.warn('Remote operator unavailable',p.pid,error);disposeActor337(root,a);return null;}
}
const netKits343=p=>[{weapon:p.weapon,camo:p.bot?'original':p.camo},{weapon:p.side||'usp',camo:p.sideCamo}];
function dropGear343(g){if(!g)return;g.base?.dispose?.();for(const m of g.paintMats||[])m.dispose();if(g.flash)g.flash.material=null;g.holder.dispose(false,true);}
// Another player came back with another loadout. The old gun stays in the hands until the new one has loaded.
async function rearm343(b){const n=b.net,kits=netKits343(n.next),old=n.guns;n.up=n.next.up;n.next=null;n.gunLoading=true;await equipBot(b,netKit233(kits[0].weapon),kits[0]);if(b.root.isDisposed()){dropGear343(b.gear);return;}for(const g of old)dropGear343(g?.[0]);Object.assign(n,{kits,side:false,guns:[[b.gear,b.botWeapon,b.camo],null],gunLoading:false});}
async function holdGun342(b,side){const n=b.net;n.side=side;if(!n.guns[+side]){if(n.gunLoading)return;n.gunLoading=true;const old=[b.gear,b.botWeapon,b.camo],k=n.kits[1];await equipBot(b,netKit233(k.weapon),k);if(b.root.isDisposed()){dropGear343(b.gear);return;}n.guns[1]=[b.gear,b.botWeapon,b.camo];[b.gear,b.botWeapon,b.camo]=old;n.gunLoading=false;}
 for(const g of n.guns)g?.[0].holder.setEnabled(g===n.guns[+n.side]);[b.gear,b.botWeapon,b.camo]=n.guns[+n.side];b.gear.visualDirection=null;}
function disposeNetActor233(b){const i=bots.indexOf(b);if(i>=0)bots.splice(i,1);botSimulation233.states.delete(b);combatAudio.forget(b);disposeActor337(b.root,b.a);}
function netReveal233(b,st){b.dead=0;b.net.hidden=false;b.hp=100;standUp337(b);resetActorClips(b);b.hitReact=null;b.body.isPickable=true;b.body.setEnabled(true);b.body.scaling.y=1;b.body.position.y=.9;b.root.rotation.set(0,(st?.yaw??0)+Math.PI,0);if(st)b.root.position.set(st.x,st.y,st.z);b.root.setEnabled(playing&&!matchEnd);setEnemyOutline(b,true);b._simTeleport233=true;}
function netActorTick233(b,dt){
 const n=b.net,p=b.root.position,s=b.ai;s.flash=Math.max(0,s.flash-dt);if(n.next&&!n.gunLoading&&(n.hidden||b.dead<=0))rearm343(b);
 if(b.dead>0){if(!n.hidden){advanceBotDeath(b,dt);b.dead-=dt;if(b.dead<=0){b.dead=1;n.hidden=true;b.root.setEnabled(false);}}return;}
 if(b.air&&(n.buf[1]||n.buf[0])?.f&2048)return;// flown frame by frame
 const st=netSample366(n,netNow366,dt);if(!st||remote419(b,st))return;
 p.set(st.x,Math.max(0,st.y),st.z);b.root.rotation.y=smoothTurn(b.root.rotation.y,st.yaw+Math.PI,dt*2.5);
 if(!!(st.f&32)!==n.side)holdGun342(b,!n.side);
 if(st.f&64){b.toss??={t:0,w:0};b.toss.go=!!(st.f&128);}else if(b.toss&&!b.toss.out)b.toss.back=true;// put away
 const actual=Math.hypot(st.vx,st.vz),crouched=!!(st.f&1),sliding=!!(st.f&2),air=!!(st.f&4);
 s.seen=!!(st.f&8)||performance.now()-n.lastShot<1600;
 b.root.rotation.x=damp(b.root.rotation.x,0,16,dt);b.root.rotation.z=damp(b.root.rotation.z,0,16,dt);{const side=st.f&256?-1:st.f&512?1:0,k=springPeek363(b.peek363??={k:0,v:0},side,dt),tilt=k*PEEK363.body;b.body.rotation.z=tilt;b.body.position.x=-Math.sin(tilt)*b.body.position.y;/* the hit box leans about the feet */b.aim363=side?vec(p.x+Math.cos(st.yaw)*side*PEEK363.out,p.y,p.z-Math.sin(st.yaw)*side*PEEK363.out):null;}
  if(b.blob){b.blob.position.y=.018-p.y;}
 n.pitch=st.pitch;moveActor338(b,dt,st.vx,st.vz,{seen:s.seen,crouched,sliding,air});
 if(Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<28){b.audioClock=(b.audioClock||0)-dt;if(b.audioClock<=0||!b.audioSpace){b.audioClock=.18;b.audioSpace=audioSpace(p.x,p.z);b.audioSurface=audioSurface(p.x,p.z,0);}combatAudio.movement(b,dt,{speed:actual,ground:!air,sliding,crouched,surface:b.audioSurface,space:b.audioSpace});}else combatAudio.forget(b);
}
// Host only: put a room bot back in play at its team's spawn, facing the middle of the map.
function netBotSpawn233(b){const list=b.net.team==='A'?spawns.blue:spawns.red,n=(b.net.spawns=(b.net.spawns||0)+1)+b.index,base=freeSpawn420(list,n,b.team,b),x=base[0]+(Math.random()-.5)*1.6,z=base[1]+(Math.random()-.5)*1.6;
 resetBot(b,b.index);b.root.position.set(x,0,z);b.root.rotation.y=Math.atan2(x,z)+Math.PI;b.net.hidden=false;b.root.setEnabled(playing&&!matchEnd);b._simTeleport233=true;}
const flight419=f=>{const d=EVENT419.nose(f),v=n=>+(n*f.speed).toFixed(1);return {c:netFrame366,x:+f.x.toFixed(2),y:+f.y.toFixed(2),z:+f.z.toFixed(2),yaw:+f.yaw.toFixed(3),pitch:+f.pitch.toFixed(3),vx:v(d.x),vy:v(d.y),vz:v(d.z),...(EVENT419.evading(f)&&{o:+(f.over||0).toFixed(2),s:+(f.spin||0).toFixed(2)}),f:2048,alive:true};};// o, s: a manoeuvre, how far over and how far round
function netBotState233(b){if(b.air)return flight419(b.air.f);const s=b.ai,p=b.root.position,crouched=s.state==='crouch'&&s.stanceTimer>0;
 return {c:netFrame366,x:+p.x.toFixed(3),y:+p.y.toFixed(3),z:+p.z.toFixed(3),yaw:+(b.root.rotation.y-Math.PI).toFixed(4),pitch:0,vx:+(b.vx||0).toFixed(2),vz:+(b.vz||0).toFixed(2),f:(crouched?1:0)|(s.slide>0?2:0)|(s.air>0?4:0)|(s.seen?8:0)|(b.toss&&!b.toss.out?192:0)|(b.chute419?1024:0),alive:b.dead<=0};}
function netIdle233(dt){tapeFilm368(dt);advanceMode394(dt);advanceKillUI(dt);advanceFrags342(dt);if(air419.me)flyOwn419(dt,0,0,true);advanceBotSimulation233(dt);if(respawn>0)advanceDead343(dt);showHud();}
function netSpawnPoint233(deaths){const list=net233.side==='A'?spawns.blue:spawns.red,slot=net233.slot||0,base=freeSpawn420(list,deaths+slot,'blue'),ring=Math.floor(slot/list.length),ang=slot*2.1;
 const x=base[0]+(ring?Math.cos(ang)*1.4:0),z=base[1]+(ring?Math.sin(ang)*1.4:0);return [x,z,Math.atan2(x,z)];}
async function deployNet233(opts){
 if(!ready||!startupWarmupDone236)throw new Error('Game is still loading');
 if(playing)exit();
 const mine=net233={...opts,spawnPoint:netSpawnPoint233};
 matchRules={...(MATCH_MODES[opts.mode]||MATCH_MODES.tdm),seconds:opts.seconds||600,score:opts.score||75};
 netStash233=bots;for(const b of netStash233){b.root.setEnabled(false);botSimulation233.states.delete(b);}bots=[];
 if(touchMode)guard328(appliedRender.q,30000);$('deploy').disabled=true;message('Joining the network match…');
 try{
 await openCover360();previewOpen=false;restorePreviewScene();previewRevision++;++loadSerial;viewRig?.setEnabled(false);
 await setupKits342();
 if(net233!==mine){$('deploy').disabled=false;return;}// the room is gone already
 releaseLobbyStageWeapons240();
 playing=true;hofSetMenuVisibility(false);paused=false;matchEnd=false;lockWasActive=false;elapsed=opts.elapsed||0;blue=red=kills=deaths=0;resetKillUI();startMode394(opts.players?.find(p=>p.pid===opts.pid)?.k||0);nextShot=flash=recoil=0;spawnPlayer();startAir419();
 document.body.classList.add('playing','net-playing');document.body.classList.toggle('touch-playing',touchMode);engine.resize();requestAnimationFrame(()=>engine.resize());$('hud').hidden=false;resetInput();showHud();paused=true;$('deploy').textContent='DEPLOY  →';fillCover360(.3);
 const others=(opts.players||[]).filter(p=>p.pid!==opts.pid);let here=0;
 await underCover360(Promise.all(others.map(p=>createNetActor233(p,opts.side).then(()=>fillCover360(.3+.4*++here/others.length)))));if(!playing||matchEnd)return;
 net233?.spawned();startInput();syncOrientation();
 if(!touchMode){paused=true;$('pauseTitle').textContent='MATCH LIVE';$('summary').textContent='Click play to capture your mouse. Drag-to-look is available if capture is blocked.';$('resume').textContent='PLAY';$('resume').hidden=false;$('pause').hidden=false;updateControls();}
 }finally{closeCover360();}
}
function netLeave233(){
 if(!net233&&!netStash233)return;const was=net233;net233=null;netClaims233.clear();
 for(const b of bots.slice())if(b.net)disposeNetActor233(b);
 if(netStash233){bots=netStash233;netStash233=null;}
 document.body.classList.remove('net-playing');try{was?.left?.();}catch{}
}
// The line to the host broke and is back, or this player is the host now: same match, same people, only the wiring is new.
function netResume233(opts){
 if(!playing||!net233||matchEnd)return false;
 Object.assign(net233,opts);const there=new Set([...opts.players.map(p=>p.pid),...(opts.away||[])]);
 for(const b of bots.slice()){
  if(!b.net)continue;if(!there.has(b.net.pid)){disposeNetActor233(b);continue;}
  const ai=!!(b.net.bot&&opts.hostBots);b.net.buf.length=0;b.net.base=null;/* the new host has its own clock */if(ai===b.net.ai)continue;
  b.net.ai=ai;if(!ai)continue;
  const p=b.root.position.clone(),turn=b.root.rotation.y,down=b.dead>0;netBotSpawn233(b);if(!down){b.root.position.copyFrom(p);b.root.rotation.y=turn;}
 }
 for(const p of opts.players)window.hofGame.addPlayer(p);
 return true;
}
window.hofGame={
 get ready(){return !!(ready&&startupWarmupDone236);},get menus(){return menus355;},get playing(){return playing&&!!net233;},
 map:()=>modules['graphics.js']?.MAPID373||'bday',perks:mode=>!!MATCH_MODES[mode]?.perks,
 mode:lobbyMode422,setMode:id=>!playing&&selectLobbyMode241(id),
 // For the host: the team ('A' or 'B') alone in the Hardpoint zone, or nothing.
 // Hardpoint, for the host: how many points each side holds, and whose they are as text ("2A-B": the third set, A has the first).
 points(){if(!playing||!net233||!matchRules.zones||COVER360.on||!zone394.list.length)return null;const mine=net233.side,other=mine==='A'?'B':'A';
  return {[mine]:held394('blue'),[other]:held394('red'),z:zone394.at+zone394.list.map(z=>z.own==='blue'?mine:z.own==='red'?other:'-').join('')};},
 match:()=>({mode:matchRules.id,kills,deaths,heads:heads329,streak:streak356.best,blue,red,xp:matchXP,coins:coins329,over:matchEnd,online:!!net233}),
 loadout:()=>{const a=pick342('primary'),b=pick342('secondary'),camo=w=>normalize(catalog,w,profiles[w.id]).camo;return {weapon:a.id,camo:camo(a),side:b.id,sideCamo:camo(b),up:level359[a.id]||level359[b.id]||1,/* shortcut: one level for both guns, send two when a player may own two upgraded ones */skin:operatorSkinId320(),name:playerProfile241?.name||'PLAYER'};},
 loadouts:()=>catalog?{at:kitAt343(),next:rekit343.want||rekit343.busy,list:kits343().map(L=>Object.fromEntries(SLOTS343.map(slot=>{const {id,...build}=L[slot],w=catalog.WEAPONS.find(w=>w.id===id);return [slot,{id,name:w.name,cat:w.cat,camo:camos(catalog,w).find(c=>c.id===build.camo),parts:countSlots(build)}];})))}:null,
 useLoadout:useKit343,
 slot:()=>slot376,editSlot:editSlot376,
 kit(pid,p){const b=netActor233(pid);if(b&&!b.net.bot&&!matchRules.guns)b.net.next=p;},
 botKit:(n)=>({...BOT_KITS233[((n%BOT_KITS233.length)+BOT_KITS233.length)%BOT_KITS233.length]}),
 dispose:dispose352,deploy:deployNet233,resume:netResume233,live:()=>playing&&net233&&respawn<=0?health:0,armor:()=>armor,leave:()=>{if(playing)exit();else netLeave233();},
 async addPlayer(p){if(!net233||netActor233(p.pid)||p.pid===net233.pid)return;await createNetActor233(p,net233.side);},
 removePlayer(pid){const b=netActor233(pid);if(b)disposeNetActor233(b);},
 localState(){if(!playing||!net233||COVER360.on)return null;if(air419.me)return flight419(air419.me.f);return {c:netFrame366,x:+motion.x.toFixed(3),y:+feet.toFixed(3),z:+motion.z.toFixed(3),yaw:+yaw.toFixed(4),pitch:+pitch.toFixed(3),vx:+(motion.vx||0).toFixed(2),vz:+(motion.vz||0).toFixed(2),f:(motion.body<1.5?1:0)|(motion.slide>0?2:0)|(motion.ground===false?4:0)|(motion.ads>.5?8:0)|(motion.sprinting?16:0)|(second376&&!matchRules.guns?32:0)|(frags342.t>=0&&!frags342.out&&!frags342.back?frags342.t>frags342.clip.hold?192:64:0)|(motion.peek<-.3?256:motion.peek>.3?512:0)|(air419.chute?1024:0),alive:respawn<=0};},
 state(pid,st){const b=netActor233(pid);if(!b||b.net.ai)return;const back=b.net.hidden&&st.alive!==false&&b.dead>0;if(back)b.net.buf.length=0;/* not from where they fell */netArrive366(b.net,st,performance.now());if(back)netReveal233(b,st);},
 shot(pid,o,e,q){const b=netActor233(pid);if(!b||b.dead>0)return;b.net.lastShot=performance.now();if(b.air){gunfire419(b,b.air.f,vec(...e));return;}b.ai.flash=q?.045:.075;if(!q)b.ai.pendingShot={x:e[0],y:e[1],z:e[2],hit:false,player:b.team==='red'};const p=b.root.position,vx=p.x-cam.position.x,vz=p.z-cam.position.z;combatAudio.enemy(Math.hypot(vx,vz),Math.sin(damageBearing(yaw,vx,vz)),false,b.botWeapon?.cat||'ar',b.botWeapon?.id,b);},
 frag(pid,o,v){if(!net233||pid===net233.pid)return;const b=netActor233(pid);if(b&&!b.toss?.at){b.toss??={w:.4};b.toss.t=Math.max(b.toss.t||0,frags342.clip.out);b.toss.out=b.toss.go=true;}addFrag342({by:b||{name:'ENEMY',team:'red'},pid,team:b?.team||'red',o,v});},
 support(pid,kind,p){const b=net233&&pid!==net233.pid&&netActor233(pid);if(b)addSupport357(kind,{by:b,team:b.team,p});},
 hurt(hp,by,from,frag,left=0){if(!playing||!net233||respawn>0)return;const n=Math.max(0,health-hp),soak=Math.max(0,armor-left);if(!n&&!soak)return;const att=by===net233.pid?playerCallsign:netActor233(by)||{name:'ENEMY',team:'red'};const before=health;damage(n,from?{x:from[0],z:from[1]}:null,att,frag,soak);if(before>0&&health===0)net233.died?.();},
 // Air Assault, from the host: what is left of a hull, and a plane that went down.
 plane(pid,hp,by){if(!net233)return;const who=pid===net233.pid?playerCallsign:netActor233(pid);if(who&&hp>0)hull419(who,hp,by===net233.pid?playerCallsign:netActor233(by));},
 air(k,v){if(!net233)return;const x=p=>p===net233.pid?playerCallsign:netActor233(p),who=x(v);if(who)losePlane419(who,k===v?null:x(k)||null);},
 kill(killer,victim,head,frag){if(!net233)return;const me=net233.pid;if(victim===me)return;const b=netActor233(victim);if(!b)return;const atk=killer===me?playerCallsign:(netActor233(killer)||{name:'ENEMY',team:b.team==='red'?'blue':'red'});
  const was=[blue,red];killBot(b,atk,!!head,frag);[blue,red]=was;if(killer===me){kills++;ammoBonus233();progressKill233(head,!!frag);showHitMarker(!!head,true);combatAudio.kill();if(!frag)visuals?.onKill();showCamoKill(!!head,b,frag);}},
 botState(pid){const b=netActor233(pid);return b?.net.ai?netBotState233(b):null;},
 botSpawn(pid){const b=netActor233(pid);if(b?.net.ai)netBotSpawn233(b);},
 botHurt(pid,hp,ar=0){const b=netActor233(pid);if(b?.net.ai&&b.dead<=0){b.hp=hp;b.ar=ar;b.ai.hurt=4.5;}},
 respawned(pid){const b=netActor233(pid);if(b&&!b.net.ai&&b.dead>0){b.net.hidden=true;b.root.setEnabled(false);}},
 score(a,bScore,clock,points){if(!net233)return;const mine=net233.side==='A';blue=mine?a:bScore;red=mine?bScore:a;if(clock!=null)elapsed=clock;
  if(matchRules.zones&&/^\d[AB-]{3}$/.test(points||'')&&+points[0]===zone394.at){zone394.list.forEach((z,i)=>{const c=points[i+1];z.own=c==='-'?'':c===net233.side?'blue':'red';});showZones394();}},
 end(a,bScore){if(!net233)return;this.score(a,bScore);paused=false;endMatch();},
 testFireAt(pid,near){const b=netActor233(pid);if(!b)return false;const t=b.root.position;if(near){cam.position.x=t.x+near;cam.position.z=t.z;}const dx=t.x-cam.position.x,dz=t.z-cam.position.z,dy=t.y+1.2-cam.position.y;yaw=Math.atan2(-dx,-dz);pitch=Math.atan2(dy,Math.hypot(dx,dz));syncCamera();scene.render();reloading=0;respawn=0;fire();return true;},
 setName(n){const v=String(n||'').replace(/[^A-Za-z0-9\u0621-\u064A\u0660-\u0669 _.-]/g,'').trim().slice(0,16).toUpperCase();if(v.length<3)return false;playerProfile241.name=v;savePlayerProfile241();refreshPlayerIdentity241();try{const raw=JSON.parse(localStorage.getItem('aegis2.alpha.loadout')||'{}');raw.playerName=v;localStorage.setItem('aegis2.alpha.loadout',JSON.stringify(raw));}catch{}document.querySelectorAll('[data-player-name]').forEach(e=>{e.textContent=v;});return true;},
 name:()=>playerProfile241.name,
 // Settings > Account: a new name once in seven days (the first one, on the name screen, is free). Milliseconds left, 0 when it can be changed.
 // shortcut: the phone's own clock counts, move it to the server if names are ever abused.
 nameWait(){const at=playerProfile241.nameAt;return at?Math.min(6048e5,Math.max(0,at+6048e5-Date.now())):0;},
 rename(n){if(this.nameWait())return 'wait';const was=playerProfile241.name;if(!this.setName(n))return 'short';if(playerProfile241.name===was)return 'same';playerProfile241.nameAt=Date.now();savePlayerProfile241();return 'ok';},
 assets:()=>catalog?[...catalog.WEAPONS.map(w=>w.img),...catalog.SKINS.map(k=>k.thumb)].filter(Boolean):[],
 operators:()=>Object.entries(OPERATOR_SKINS320).map(([id,s])=>({id,name:s.name,color:s.color,tex:s.tex||null,own:s.own||null})),
 operator:()=>operatorSkinId320(),
 setOperator:(id)=>setOperatorSkin320(id),
 debug(){return {playing,matchEnd,health,respawn,ammo,reserve,blue,red,kills,deaths,frags:frags342.left,flying:frags342.live.length,elapsed:+elapsed.toFixed(1),me:net233?{side:net233.side,slot:net233.slot,x:+cam.position.x.toFixed(2),z:+cam.position.z.toFixed(2)}:null,remotes:bots.filter(b=>b.net).map(b=>({pid:b.net.pid,team:b.team,bot:b.net.bot,ai:b.net.ai,dead:b.dead>0,hidden:b.net.hidden,gun:b.botWeapon?.id,x:+b.root.position.x.toFixed(2),z:+b.root.position.z.toFixed(2),buf:b.net.buf.length}))};},
};
function look(dx,dy,mul=1){let s=Number($('sens').value)*.002*mul*aimFrictionMul;lookDX=clamp(lookDX+dx*s,-.12,.12);lookDY=clamp(lookDY+dy*s,-.12,.12);s*=zoomSensitivity($('playerFov').value,cam.fov)*lerp(1,Number($('adsSens').value)||1,motion.ads);yaw-=dx*s*($('invertX').value==='on'?-1:1);pitch=clamp(pitch-dy*s*($('invertY').value==='on'?-1:1),-1.45,1.45);combat300.look(recoil300,dy*s*($('invertY').value==='on'?-1:1),-dx*s*($('invertX').value==='on'?-1:1));}
// Gyroscope aiming: off, only while aiming, or always. iPhones ask the player first, and only from a tap.
const gyro381={turn:modules['gyro.js'].turn,state:{},at:0,on:false,asking:false};
function gyroMove381(e){
 const r=e.rotationRate,dt=Math.min(.05,(e.timeStamp-gyro381.at)/1000);gyro381.at=e.timeStamp;if(!r||r.alpha==null||!(dt>0)||!active()||respawn>0||$('gyro').value==='ads'&&!aim)return;
// The root of the zoom: in full it left a 3x scope a third of the setting, and the phone felt heavy.
 const angle=((Number(window.orientation??screen.orientation?.angle)||0)+360)%360,k=(Number($('gyroSens').value)||1)*Math.sqrt(zoomSensitivity($('playerFov').value,cam.fov))*dt,t=gyro381.turn(gyro381.state,r,e.accelerationIncludingGravity,angle);
 yaw=yaw+t.yaw*k;const up=t.pitch*k;pitch=clamp(pitch+up,-1.45,1.45);lookDX=clamp(lookDX-t.yaw*k,-.12,.12);lookDY=clamp(lookDY-up,-.12,.12);combat300.look(recoil300,-up,t.yaw*k);
}
async function gyroStart381(){
 const want=$('gyro').value!=='off'&&typeof DeviceMotionEvent!=='undefined';
 if(gyro381.asking)return;
 if(want&&!window.hofMotionOk&&DeviceMotionEvent.requestPermission){gyro381.asking=true;try{if(await DeviceMotionEvent.requestPermission()!=='granted'){const g=$('gyro');g.value='off';g.dispatchEvent(new Event('change',{bubbles:true}));g.dispatchEvent(new Event('refused'));return;}}catch{return;/* not from a tap: the next one asks */}finally{gyro381.asking=false;}}
 if(want)window.hofMotionOk=true;if(want===gyro381.on)return;gyro381.on=want;window[want?'addEventListener':'removeEventListener']('devicemotion',gyroMove381);
}
off352.push(()=>window.removeEventListener('devicemotion',gyroMove381));listen($('gyro'),'change',gyroStart381);listen(document,'click',()=>{if(!gyro381.on&&$('gyro').value!=='off')gyroStart381();});
// Native changedTouches keeps every finger independent, including non-primary iOS touches.
// Pointer-only browsers and pens use the same router; never dispatch a native touch twice.
const contacts=new Map();let moveId=null;
const nativeTouches=('ontouchstart' in window)||typeof window.TouchEvent==='function';
// One button to aim and fire: 1 while it is held, 2 once let go. The round waits for the sights, half a second at the most; a sniper
// rifle takes aim on the press and fires when the finger lifts.
const oneButton396={on:0,wait:0};
function pressFire396(){const one=$('fireAim').value==='on'&&(!aim||oneButton396.on);if(one){aim=true;oneButton396.on=1;oneButton396.wait=.5;}if(one&&weapon.cat==='sniper')return;trigger=true;shotQueued=true;}
function releaseFire396(canceled){if(oneButton396.on){oneButton396.on=2;if(weapon.cat==='sniper'&&!trigger)shotQueued=true;}trigger=false;if(canceled)shotQueued=false;}
function advanceFire396(dt){const o=oneButton396;o.wait-=dt;if(o.on===2&&(!shotQueued||reloading>0)){aim=false;o.on=0;}}
const sighted396=()=>!oneButton396.on||oneButton396.wait<=0||motion.ads>.85;
function clearTouchContacts(){contacts.clear();moveId=null;if(oneButton396.on){aim=trigger=shotQueued=false;oneButton396.on=0;}}
function move(e){const r=$('movePad').getBoundingClientRect(),radius=r.width*.36;let x=(e.clientX-r.left-r.width/2)/radius,z=(r.top+r.height/2-e.clientY)/radius;let n=Math.max(1,Math.hypot(x,z));stickX=x/n;stickZ=z/n;if(Math.hypot(stickX,stickZ)<.12)stickX=stickZ=0;$('moveKnob').style.transform=`translate(calc(-50% + ${stickX*radius}px),calc(-50% - ${stickZ*radius}px))`;}
function resetStick(){stickX=stickZ=0;$('moveKnob').style.transform='translate(-50%,-50%)';}
function roleOf(target){const el=target?.closest?.('#touchControls button,#movePad,#lookPad,#view');return el?.dataset?.role||el?.id||null;}
function contactStart(id,role,x,y){if(!active()||!touchMode||contacts.has(id)||!role)return false;
 const c={id,role,x,y,pendingX:0,pendingY:0,dragging:role==='lookPad'||role==='view'};contacts.set(id,c);
 switch(role){case 'movePad':if(moveId===null){moveId=id;move({clientX:x,clientY:y});}break;
 case 'touchFire':pressFire396();break;
 case 'touchJump':jumpQueued=true;break;
 case 'airRoll':case 'airLoop':case 'airTurn':stunt421(role.slice(3).toLowerCase());break;
 case 'touchAim':oneButton396.on=0;aim=!aim;break;
 case 'touchReload':reload();break;
 case 'touchSwap':swapWeapon342();break;
 case 'touchNade':throwFrag342();break;// the finger that holds it can also turn the view
 case 'touchInspect':inspectWeapon();break;
 case 'touchCrouch':c.t0=performance.now();crouchQueued=true;if(motion.slide>0||motion.sprinting)touchCrouch=false;else touchCrouch=!touchCrouch;break;
 case 'touchSprint':touchSprint=!touchSprint;break;
 case 'touchPeekL':case 'touchPeekR':{const side=role==='touchPeekL'?-1:1;touchPeek=touchPeek===side?0:side;break;}
 case 'touchPause':pause();return true;
 default:if(role.startsWith('support:'))callSupport357(role.slice(8));}
 updateControls();return true;
}
function contactMoves(points){if(!active()||!touchMode)return false;let handled=false,lookMoves=[];
 for(const p of points){const c=contacts.get(p.id);if(!c)continue;handled=true;let dx=p.x-c.x,dy=p.y-c.y;c.x=p.x;c.y=p.y;
  if(c.role==='movePad'){if(moveId===p.id)move({clientX:p.x,clientY:p.y});continue;}
  if(c.role==='touchPause'||c.role==='touchSprint')continue;
  if(!c.dragging){c.pendingX+=dx;c.pendingY+=dy;if(Math.hypot(c.pendingX,c.pendingY)<3)continue;c.dragging=true;dx=c.pendingX;dy=c.pendingY;c.pendingX=c.pendingY=0;}
  if(Math.hypot(dx,dy)>.01)lookMoves.push({dx,dy,dedicated:c.role==='lookPad'||c.role==='view'});
 }
 // If two fingers drag simultaneously, a dedicated look finger wins, avoiding doubled sensitivity.
 const best=lookMoves.sort((a,b)=>Number(b.dedicated)-Number(a.dedicated)||Math.hypot(b.dx,b.dy)-Math.hypot(a.dx,a.dy))[0];if(best)look(best.dx,best.dy,1.65);return handled;
}
function contactEnd(id,canceled=false){const c=contacts.get(id);if(!c)return false;contacts.delete(id);
 if(c.role==='touchFire'&&![...contacts.values()].some(p=>p.role==='touchFire'))releaseFire396(canceled);
 if(c.role==='touchNade')canceled?cancelFrag343():tossFrag343();
 if(moveId===id){moveId=null;const next=[...contacts.values()].find(p=>p.role==='movePad');if(next&&active()){moveId=next.id;move({clientX:next.x,clientY:next.y});}else resetStick();}
 updateControls();return true;
}
const nativeOptions={capture:true,passive:false};
function stopNative(e){if(e.cancelable)e.preventDefault();}
if(nativeTouches){
 listen(document,'touchstart',e=>{if(!active()||!touchMode)return;let handled=false;for(const t of e.changedTouches){if(contactStart('t:'+t.identifier,roleOf(t.target),t.clientX,t.clientY))handled=true;}if(handled)stopNative(e);},nativeOptions);
 listen(document,'touchmove',e=>{if(!active()||!touchMode)return;const points=Array.from(e.changedTouches,t=>({id:'t:'+t.identifier,x:t.clientX,y:t.clientY}));if(contactMoves(points))stopNative(e);},nativeOptions);
 for(const type of ['touchend','touchcancel'])listen(document,type,e=>{let handled=false;for(const t of e.changedTouches)if(contactEnd('t:'+t.identifier,type==='touchcancel'))handled=true;if(handled)stopNative(e);},nativeOptions);
}
const usePointer=e=>!(nativeTouches&&e.pointerType==='touch');
listen(document,'pointerdown',e=>{if(!usePointer(e)||!active()||!touchMode)return;if(e.pointerType==='mouse'&&e.button!==0)return;if(contactStart('p:'+e.pointerId,roleOf(e.target),e.clientX,e.clientY)){stopNative(e);try{e.target.setPointerCapture(e.pointerId);}catch{}}},nativeOptions);
listen(document,'pointermove',e=>{if(usePointer(e)&&contactMoves([{id:'p:'+e.pointerId,x:e.clientX,y:e.clientY}]))stopNative(e);},nativeOptions);
for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(document,type,e=>{if(usePointer(e)&&contactEnd('p:'+e.pointerId,type!=='pointerup'))stopNative(e);},nativeOptions);
listen(window,'blur',()=>{if(touchMode&&active())resetInput();});
if(touchMode)$('controlHelp').textContent='MULTI-TOUCH · HOLD FIRE + DRAG TO AIM · INSPECT · MOVE + JUMP AT LOW COVER TO CLIMB';
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{for(const el of document.querySelectorAll('nav button'))el.classList.toggle('active',el===b);for(const el of document.querySelectorAll('.panel'))el.hidden=el.id!==b.dataset.tab;previewOpen=b.dataset.tab==='armory';document.body.classList.toggle('armory-open',previewOpen);document.body.classList.toggle('lobby-open',b.dataset.tab==='play');document.body.classList.toggle('settings-open',b.dataset.tab==='settings');document.body.classList.toggle('operators-open',b.dataset.tab==='operators');for(const el of document.querySelectorAll('nav button')){if(el===b)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');}if(previewOpen){hofSetMenuVisibility(false);queuePreview();}else{selectPrimary342();previewRevision++;restorePreviewScene();viewRig?.setEnabled(false);hofSetMenuVisibility(hofShowcaseActive());requestLobbyEquipment();}};$('benchFire').onclick=()=>benchImpulse(false);$('benchDry').onclick=()=>benchImpulse(true);$('blueprintSave').onclick=saveBlueprint;$('blueprintLoad').onclick=loadBlueprint;$('blueprintDelete').onclick=deleteBlueprint;$('lobbyLoadout').onclick=()=>document.querySelector('nav [data-tab=armory]').click();$('deploy').onclick=deploy;$('resume').onclick=()=>{if(touchMode&&isPortrait()){syncOrientation();return;}startInput();captureMouse();};$('exit').onclick=exit;
listen(document,'pointerlockchange',()=>{if(touchMode)return;const locked=document.pointerLockElement===canvas;if(locked){if(active())lockWasActive=true;else document.exitPointerLock?.();}else if(lockWasActive&&active()){pause();}updateControls();});listen(document,'pointerlockerror',()=>updateControls());
listen(document,'mousemove',e=>{if(touchMode||!active()||(document.pointerLockElement!==canvas&&!mouseHeld))return;look(e.movementX||0,e.movementY||0);});
listen(document,'pointerdown',e=>{if(!touchMode||!active()||document.body.classList.contains('hof-hud-editing'))return;if(MAP419.open){const b=$('mapSheet').getBoundingClientRect();if(e.clientX>b.left&&e.clientX<b.right&&e.clientY>b.top&&e.clientY<b.bottom){e.preventDefault();e.stopPropagation();openMap419(false);}return;}if(air419.me||e.target.closest?.('button'))return;const r=$('tacticalMap').getBoundingClientRect(),h=r.width/2;if(h&&Math.hypot(e.clientX-r.left-h,e.clientY-r.top-h)<=Math.max(h,24)){e.preventDefault();e.stopPropagation();openMap419(true);}},{capture:true});// before the look pad, which lies over it
listen(document,'keydown',e=>{if(!playing||matchEnd)return;if(e.code==='Escape'){if(MAP419.open){openMap419(false);return;}if(!paused)pause();return;}if(paused)return;const move=air419.me&&{KeyQ:['roll',-1],KeyE:['roll',1],KeyR:['loop'],KeyF:['turn']}[e.code];if(move){if(!e.repeat)stunt421(...move);return;}if(['Space','KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();if(!e.repeat){if(e.code==='Space')jumpQueued=true;if(e.code==='KeyC'){crouchQueued=true;crouchKeyAt=performance.now();proneHoldDone=false;}if(e.code==='KeyZ'||e.code==='ControlLeft')proneQueued=true;if(e.code==='ShiftLeft'||e.code==='ShiftRight'){const now=performance.now();if(now-lastSprintTap<340)tacQueued=true;lastSprintTap=now;}}keys.add(e.code);if(e.code==='KeyM'&&!e.repeat)openMap419(!MAP419.open);if(e.code==='KeyR'&&!e.repeat)reload();if(e.code==='KeyI'&&!e.repeat)inspectWeapon();if(e.code==='KeyG'&&!e.repeat)throwFrag342();if(!e.repeat&&/^Digit[345]$/.test(e.code))callSupport357(SUPPORT357.LIST[e.code[5]-3].id);if(!e.repeat&&['KeyX','Digit1','Digit2'].includes(e.code))swapWeapon342(e.code==='KeyX'?undefined:e.code==='Digit2');});let wheelAt342=0;listen(document,'wheel',e=>{const now=performance.now();if(!active()||touchMode||Math.abs(e.deltaY)<4)return;if(now-wheelAt342>160)swapWeapon342();wheelAt342=now;},{passive:true});listen(document,'keyup',e=>{keys.delete(e.code);if(e.code==='KeyG')tossFrag343();});listen(canvas,'mousedown',e=>{if(!touchMode&&active()){if(e.button===0){trigger=shotQueued=true;mouseHeld=true;}if(e.button===2){aim=true;mouseHeld=true;}}});listen(document,'mouseup',e=>{if(touchMode)return;if(e.button===0)trigger=false;if(e.button===2)aim=false;if(e.buttons===0)mouseHeld=false;});canvas.oncontextmenu=e=>e.preventDefault();listen(window,'blur',()=>{if(!touchMode&&active())pause();});listen(document,'visibilitychange',()=>{if(document.hidden&&active())pause();});window.__aegisStarted=true;boot().catch(e=>{try{engine?.stopRenderLoop();}catch{}showEngineError(e,'BOOT / '+bootStage);});

return {};
})();

})();
