(()=>{
 const $=id=>document.getElementById(id);
 const dispatch=id=>$(id).dispatchEvent(new Event('change',{bubbles:true}));
 const presetNames={low:'LOW',medium:'MEDIUM',high:'HIGH',ultra:'ULTRA',epic:'EPIC'};
 function syncPreset(){
  const q=$('quality').value;
  document.querySelectorAll('[data-quality-preset]').forEach(b=>{
   const active=b.dataset.qualityPreset===q;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));
  });
  $('qualitySummary').textContent=(presetNames[q]||'MEDIUM')+' PRESET';
  const refl={low:'OFF',medium:'OFF',high:'HIGH',ultra:'ULTRA',epic:'EPIC'};
  $('gfxReflectionState').textContent=refl[q]||'PRESET MANAGED';
 }
 function toggleState(id){
  const value=$(id).value;
  if(id==='gfxBloom')return value==='on'||(value==='auto'&&['high','ultra','epic'].includes($('quality').value))?'on':'off';
  return value==='on'?'on':'off';
 }
 function syncToggles(){
  document.querySelectorAll('[data-toggle-setting]').forEach(b=>{
   const active=toggleState(b.dataset.toggleSetting)===b.dataset.toggleValue;
   b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));
  });
 }
 document.querySelectorAll('[data-quality-preset]').forEach(b=>b.addEventListener('click',()=>{
  $('quality').value=b.dataset.qualityPreset;dispatch('quality');syncPreset();syncToggles();
 }));
 document.querySelectorAll('[data-toggle-setting]').forEach(b=>b.addEventListener('click',()=>{
  const id=b.dataset.toggleSetting;$(id).value=b.dataset.toggleValue;dispatch(id);syncToggles();
 }));
 window.addEventListener('aegis:settings-loaded',()=>{syncPreset();syncToggles();});
 ['quality','gfxBloom','gfxBlur'].forEach(id=>$(id).addEventListener('change',()=>{syncPreset();syncToggles();}));
 $('gfxReset').addEventListener('click',()=>{
  const defaults={quality:'medium',gfxResolution:'native',gfxFSR:'off',gfxSharpness:'0.45',gfxBloom:'auto',gfxBlur:'off',gfxMood:'cinematic',gfxVibrance:'0.5',playerFov:'90',adsFovMode:'affected'};
  for(const [id,value] of Object.entries(defaults)){$(id).value=value;dispatch(id);}
  syncPreset();syncToggles();
 });
 $('operatorBack').addEventListener('click',()=>document.querySelector('nav [data-tab="play"]').click());
 $('operatorLoadout').addEventListener('click',()=>document.querySelector('nav [data-tab="armory"]').click());
 document.querySelectorAll('nav [data-tab]').forEach(b=>b.addEventListener('click',()=>document.body.classList.toggle('operators-open',b.dataset.tab==='operators')));
 const syncOperatorWeapon=()=>{const name=$('lobbyWeaponName')?.textContent||'ACTIVE WEAPON';$('operatorLoadoutName').textContent=name;};
 syncPreset();syncToggles();syncOperatorWeapon();
 const target=$('lobbyWeaponName');if(target&&window.MutationObserver)new MutationObserver(syncOperatorWeapon).observe(target,{childList:true,characterData:true,subtree:true});
})();