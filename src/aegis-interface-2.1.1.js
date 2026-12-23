/* Presentation only: engine, combat and existing selection listeners are unchanged. */
(()=>{
 'use strict';
 const slots=[...document.querySelectorAll('#armory .gs-slot select')];
 const refresh=()=>slots.forEach(el=>{el.closest('.gs-slot').dataset.equipped=String(Boolean(el.value)&&el.value!==(el.id==='optic'?'iron_sight':'none'));});
 document.getElementById('armory').addEventListener('change',refresh);
 for(const el of [document.getElementById('slotcount'),document.getElementById('armoryTitle')])new MutationObserver(refresh).observe(el,{childList:true,characterData:true,subtree:true});
 refresh();
 const tabs=[...document.querySelectorAll('#armory [data-gs-tab]')];
 const scroll=document.querySelector('#armory .gs137-scroll');
 tabs.forEach(b=>b.addEventListener('click',()=>{scroll.scrollTop=0;}));
})();
(()=>{const save=[...document.querySelectorAll('#armory [data-hof-workshop]')].find(b=>b.textContent.trim()==='SAVE BUILD');if(save)save.addEventListener('click',()=>{document.getElementById('blueprintName').focus();});})();
