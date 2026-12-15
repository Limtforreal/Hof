/* HALL OF FAME: BATTLEFRONT — UI glue for the official 1.5.0 concept */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const text=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
 const count=id=>{const n=Number($(id)?.textContent||0);return Number.isFinite(n)?Math.max(0,n):0;};
 function syncCareer(){
  const matches=count('recordMatches'),wins=count('recordWins'),kills=count('recordKills');
  for(const [id,value] of [['barracksMatches',matches],['barracksWins',wins],['barracksKills',kills],['challengeMatches',matches],['challengeWins',wins],['challengeKills',kills]])text(id,String(value));
  const weapon=$('lobbyWeaponName')?.textContent?.trim()||'CURRENT LOADOUT';
  const info=$('lobbyWeaponInfo')?.textContent?.trim()||'WEAPON / CAMO';
  text('barracksWeaponName',weapon);text('barracksWeaponInfo',info);text('storeWeaponName',weapon);
 }
 function go(tab){document.querySelector(`nav [data-tab="${tab}"]`)?.click();}
 function makeStoreCard(option,index){
  const card=document.createElement('button');card.type='button';card.className='store-camo-card';card.dataset.camo=option.value;
  if(option.selected)card.classList.add('selected');
  const swatch=document.createElement('span');swatch.className='store-camo-swatch';swatch.setAttribute('aria-hidden','true');
  const palettes=[['#193c3b','#72c5ad','#0c191b'],['#273b50','#86a9c0','#101b24'],['#4a3229','#c08b58','#171b1c'],['#36344e','#9584d2','#13151f'],['#384638','#9aa16e','#111a17'],['#463238','#b87a85','#1a1518']];
  const p=palettes[index%palettes.length];swatch.style.backgroundImage=`linear-gradient(135deg,${p[0]},${p[1]},${p[2]})`;
  if(option.value!=='original')swatch.style.backgroundImage=`url("assets/camos/${encodeURIComponent(option.value)}.jpg"),linear-gradient(135deg,${p[0]},${p[1]},${p[2]})`;
  const meta=document.createElement('span');meta.className='store-camo-meta';
  const name=document.createElement('strong');name.textContent=option.textContent.trim();
  const action=document.createElement('span');action.textContent=option.selected?'EQUIPPED':'PREVIEW';
  meta.append(name,action);card.append(swatch,meta);
  card.addEventListener('click',()=>{
   const select=$('camo');if(!select)return;
   const exists=[...select.options].some(o=>o.value===option.value);
   if(!exists){go('armory');return;}
   select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));go('armory');
  });
  return card;
 }
 function populateStore(){
  const select=$('camo'),grid=$('storeCamoGrid');if(!select||!grid)return;
  const options=[...select.options];if(!options.length){grid.innerHTML='<div class="store-empty">No finishes are available for the current weapon.</div>';return;}
  grid.replaceChildren(...options.map(makeStoreCard));
 }
 $('barracksLoadout')?.addEventListener('click',()=>go('armory'));
 $('storeOpenLoadout')?.addEventListener('click',()=>go('armory'));
 $('barracksOperators')?.addEventListener('click',()=>go('operators'));
 $('weapon')?.addEventListener('change',()=>{window.setTimeout(populateStore,0);});
 $('camo')?.addEventListener('change',()=>window.setTimeout(populateStore,0));
 const recordNodes=['recordMatches','recordWins','recordKills','lobbyWeaponName','lobbyWeaponInfo','camo'];
 if(window.MutationObserver){
  const observer=new MutationObserver(()=>{syncCareer();populateStore();});
  for(const id of recordNodes){const node=$(id);if(node)observer.observe(node,{childList:true,characterData:true,subtree:true});}
  const select=$('camo');if(select)observer.observe(select,{childList:true,subtree:true});
 }
 syncCareer();populateStore();
})();
