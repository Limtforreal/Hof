// Camera-local release pose. The source arm extends along +Y from the wrist
// to the elbow, so the elbow target must be down/back, not above the palm.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function supportCarry(drop,phase,reduced=false){
 const d=clamp(Number.isFinite(drop)?drop:0,0,1), blend=d*d*(3-2*d);
 const a=reduced?.25:1, swing=Math.sin(phase)*a, lift=Math.cos(phase)*a;
 return {blend,
  wrist:[-.29+.011*swing,-.52+.018*lift,-.48+.027*swing],
  elbow:[-.36,-.69,-.13],
  // yaw, pitch, roll: fingers toward the front and slightly down; no upside-down wrist.
  palm:[.12+.025*swing,-.32+.045*lift,-.30+.035*swing]};
}
