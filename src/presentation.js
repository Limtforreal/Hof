// Visual-only first-person clearance and UI feedback. World collision and balance are unchanged.
export function safeRigZ(z,bounds,rotate,near=.025){
 if(!bounds)return z;
 let max=-Infinity;
 for(const x of [bounds[0][0],bounds[1][0]])for(const y of [bounds[0][1],bounds[1][1]])for(const q of [bounds[0][2],bounds[1][2]])max=Math.max(max,rotate([x,y,q])[2]);
 return Math.min(z,-max-near-.045);
}
export function supportVisible(mode,blend){return mode!=='tactical'&&blend<.78;}
export function damageBearing(yaw,dx,dz){return Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw));}
export function previewDistance(bounds,aspect,fov){const length=bounds?bounds[1][2]-bounds[0][2]:.9;return Math.max(.95,(length+.25)/(2*Math.tan(fov/2)*Math.max(.65,aspect)*.52));}
export function camoUV(positions){const uv=new Float32Array(positions.length/3*2);for(let i=0,j=0;i<positions.length;i+=3,j+=2){uv[j]=(positions[i+2]+positions[i]*.7)*8+.5;uv[j+1]=(positions[i+1]+positions[i]*.35)*8+.5;}return uv;}
