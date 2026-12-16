// Local game balance only. Original asset catalog remains unchanged.
export const SLOTS=['optic','muzzle','underbarrel','laser','mag','charm'];
export const EMPTY={optic:'iron_sight',muzzle:'none',underbarrel:'none',laser:'none',mag:'none',charm:'none'};
export const MAX_ATTACHMENTS=5;
export const OPTIC_FILES={red_dot:'optic_red_dot.glb',holo:'optic_holo.glb',optic_3x:'optic_3x.glb',optic_6x:'optic_6x.glb',sniper_8x:'optic_8x.glb',dragon_4x:'optic_3x.glb'};
const fullMag=new Set(['ar','smg','pistol','lmg','sniper']);
export function available(c,w,slot){
 const a=slot==='optic'?c.SCOPES:c.ATTACHMENTS[slot]||[];
 return a.filter(v=>{if(v.id===EMPTY[slot])return !(slot==='optic'&&w.defaultOptic);if(v.exclusiveTo&&v.exclusiveTo!==w.id)return false;
 if(slot==='optic')return !!OPTIC_FILES[v.id]&&w.cat!=='pistol'&&w.id!=='minigun';
 if(slot==='muzzle'||slot==='underbarrel'||slot==='laser')return w.cat!=='pistol'&&w.id!=='minigun';
 if(slot==='mag')return fullMag.has(w.cat)&&!['p90','python','minigun','m249','m24','intervention','awp'].includes(w.id)&&w.cat!=='sniper';
 return true;});
}
const CAMO_MIGRATE={"woodland_classic":"forest_raid","bengal_tiger":"dune_stripe","urban_digital":"city_grid","arctic_frost":"cryo","frost_dragon":"cryo","obsidian_marble":"noir_marble","molten_magma":"magma_core","inferno_dragon":"magma_core","crimson_dragon":"magma_core","toxic_acid":"circuit","emerald_115":"circuit","atomic_oil":"oil_slick","royal_gold":"gilded","obsidian_gold":"onyx_inlay","damascus_wave":"aurora","cosmic_nebula":"nexus"};
export function camos(c,w){return [{id:'original',name:'Original finish'},...c.SKINS.filter(s=>!s.exclusiveTo||s.exclusiveTo===w.id)];}
export function normalize(c,w,input={}){const out={};let count=0;for(const slot of SLOTS){const value=available(c,w,slot).some(a=>a.id===input[slot])?input[slot]:slot==='optic'&&w.defaultOptic||EMPTY[slot];if(slot!=='charm'&&value!==EMPTY[slot]){if(count>=MAX_ATTACHMENTS){out[slot]=EMPTY[slot];continue;}count++;}out[slot]=value;}const list=camos(c,w),camo=list.some(a=>a.id===input.camo)?input.camo:CAMO_MIGRATE[input.camo];out.camo=list.some(a=>a.id===camo)?camo:'original';return out;}
export function derive(c,w,raw){const config=normalize(c,w,raw),s={...w,spreadScale:1,crouchRecMul:1,swayMul:1,adsFovBonus:0,silenced:!!w.silenced};const fields={magMul:['mag','res'],rldMul:['rld'],recMul:['rv','rh'],rngMul:['rng'],spdMul:['spd'],spMul:['sp'],crouchRecMul:['crouchRecMul'],swayMul:['swayMul']};for(const slot of SLOTS){if(slot==='optic'||slot==='charm')continue;const a=available(c,w,slot).find(v=>v.id===config[slot]);if(!a)continue;for(const [mul,keys] of Object.entries(fields))for(const key of keys)if(Number.isFinite(a[mul])&&Number.isFinite(s[key]))s[key]*=a[mul];s.adsFovBonus+=a.adsFovBonus||0;s.silenced ||= !!a.silenced;}
 const o=available(c,w,'optic').find(v=>v.id===config.optic);s.ads*=1-(parseFloat(o?.accBonus)||0)/100;s.adsSpeed=(o?.adsSpeed||100)/100;s.fov=(o?.fov||66)+s.adsFovBonus;s.mag=Math.max(1,Math.round(s.mag));s.res=Math.max(0,Math.round(s.res));return s;}
export function countSlots(config){return SLOTS.filter(k=>k!=='charm'&&config[k]!==EMPTY[k]).length;}
