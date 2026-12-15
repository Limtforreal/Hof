/* Presentation only: engine and match logic remain untouched. */
(()=>{
 'use strict';
 const status=document.getElementById('status');
 const update=()=>{const text=status.textContent; if(text.includes('HOF UI 2.0.1'))status.textContent=text.replace('HOF UI 2.0.1 · CLEAN HIT FX','HOF UI 2.1.0 · FIELD OPERATIONS').replace('HOF UI 2.0.1','HOF UI 2.1.0');};
 new MutationObserver(update).observe(status,{childList:true,characterData:true,subtree:true}); update();
 const buttons=[...document.querySelectorAll('#play .quickplay-mode')];
 const sync=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('selected'))));
 buttons.forEach(b=>b.addEventListener('click',sync));sync();
})();
