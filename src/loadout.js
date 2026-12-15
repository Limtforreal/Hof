// Local game balance only. Original asset catalog remains unchanged.
export const SLOTS=['optic','muzzle','underbarrel','laser','mag','charm'];
export const EMPTY={optic:'iron_sight',muzzle:'none',underbarrel:'none',laser:'none',mag:'none',charm:'none'};
export const MAX_ATTACHMENTS=5;
export const OPTIC_FILES={red_dot:'optic_red_dot.glb',holo:'optic_holo.glb',optic_3x:'optic_3x.glb',optic_6x:'optic_6x.glb',sniper_8x:'optic_8x.glb',dragon_4x:'optic_3x.glb'};
const fullMag=new Set(['ar','smg','pistol','lmg','sniper']);
export function available(c,w,slot){
 const a=slot==='optic'?c.SCOPES:c.ATTACHMENTS[slot]||[];
 return a.filter(v=>{if(v.id===EMPTY[slot])return true;if(v.exclusiveTo&&v.exclusiveTo!==w.id)return false;
 if(slot==='optic')return !!OPTIC_FILES[v.id]&&w.cat!=='pistol'&&w.id!=='minigun';
 if(slot==='muzzle'||slot==='underbarrel'||slot==='laser')return w.cat!=='pistol'&&w.id!=='minigun';
 if(slot==='mag')return fullMag.has(w.cat)&&!['p90','python','minigun','m249','m24','intervention','awp'].includes(w.id)&&w.cat!=='sniper';
 return true;});
}
export function camos(c,w){return [{id:'original',name:'Original finish'},...c.SKINS.filter(s=>!s.exclusiveTo||s.exclusiveTo===w.id),...['crimson_dragon','frost_dragon'].map(id=>({id,name:id.replaceAll('_',' '),file:'assets/camos/'+id+'.jpg',reactive:true,sp:[.035,.019],rim:id==='crimson_dragon'?[1,.25,.15]:[.2,.7,1]}))];}
export function normalize(c,w,input={}){const out={};let count=0;for(const slot of SLOTS){const value=available(c,w,slot).some(a=>a.id===input[slot])?input[slot]:EMPTY[slot];if(slot!=='charm'&&value!==EMPTY[slot]){if(count>=MAX_ATTACHMENTS){out[slot]=EMPTY[slot];continue;}count++;}out[slot]=value;}out.camo=camos(c,w).some(a=>a.id===input.camo)?input.camo:'original';return out;}
export function derive(c,w,raw){const config=normalize(c,w,raw),s={...w,spreadScale:1,crouchRecMul:1,swayMul:1,adsFovBonus:0,silenced:!!w.silenced};const fields={magMul:['mag','res'],rldMul:['rld'],recMul:['rv','rh'],rngMul:['rng'],spdMul:['spd'],spMul:['sp'],crouchRecMul:['crouchRecMul'],swayMul:['swayMul']};for(const slot of SLOTS){if(slot==='optic'||slot==='charm')continue;const a=available(c,w,slot).find(v=>v.id===config[slot]);if(!a)continue;for(const [mul,keys] of Object.entries(fields))for(const key of keys)if(Number.isFinite(a[mul])&&Number.isFinite(s[key]))s[key]*=a[mul];s.adsFovBonus+=a.adsFovBonus||0;s.silenced ||= !!a.silenced;}
 const o=available(c,w,'optic').find(v=>v.id===config.optic);s.ads*=1-(parseFloat(o?.accBonus)||0)/100;s.adsSpeed=(o?.adsSpeed||100)/100;s.fov=(o?.fov||66)+s.adsFovBonus;s.mag=Math.max(1,Math.round(s.mag));s.res=Math.max(0,Math.round(s.res));return s;}
export function countSlots(config){return SLOTS.filter(k=>k!=='charm'&&config[k]!==EMPTY[k]).length;}
