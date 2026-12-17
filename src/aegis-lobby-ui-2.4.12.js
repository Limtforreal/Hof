/* AEGIS 2.4.12 — loadout artwork and live attachment indicators.
   UI-only: reads existing weapon/attachment selections; never changes game state. */
(()=>{
  'use strict';
  const root=document.getElementById('lobbyLoadout');
  const weaponImage=document.getElementById('lobbyWeaponImage');
  const status=document.getElementById('status');
  if(!root)return;

  // Prefer a coloured JPG thumbnail when the project ships one. Special camo
  // PNGs remain untouched; ordinary monochrome PNG thumbnails become clean white silhouettes.
  const tried=new Set();
  const colourSkinPattern=/(?:frost_dragon|crimson_dragon|inferno|dragons_hell|godzilla|m4_test)/i;
  const upgradeWeaponArtwork=()=>{
    if(!weaponImage)return;
    const current=weaponImage.getAttribute('src')||'';
    if(!current||tried.has(current))return;
    if(/weapon_icons400\//.test(current)){weaponImage.dataset.aegisColourPreview='0';return;}
    if(!/\.png(?:[?#].*)?$/i.test(current)){
      if(/\.jpe?g(?:[?#].*)?$/i.test(current))weaponImage.dataset.aegisColourPreview='1';
      return;
    }
    tried.add(current);
    if(colourSkinPattern.test(current)){
      weaponImage.dataset.aegisColourPreview='1';
      return;
    }
    const candidate=current.replace(/\.png(?=([?#]|$))/i,'.jpg');
    const probe=new Image();
    probe.onload=()=>{
      if(weaponImage.getAttribute('src')===current){
        weaponImage.dataset.aegisColourPreview='1';
        weaponImage.src=candidate;
      }
    };
    probe.onerror=()=>{if(weaponImage.getAttribute('src')===current)weaponImage.dataset.aegisColourPreview='0';};
    probe.src=candidate;
  };

  const attachmentDefs=[
    ['optic','OPTIC','assets/ui/hof_ui_151/icon-optic.jpg','iron_sight'],
    ['muzzle','MUZZLE','assets/ui/hof_ui_151/icon-muzzle.jpg','none'],
    ['underbarrel','UNDERBARREL','assets/ui/hof_ui_151/icon-underbarrel.jpg','none'],
    ['mag','MAGAZINE','assets/ui/hof_ui_151/icon-mag.jpg','none'],
    ['grip','REAR GRIP','assets/ui/hof_ui_151/icon-grip.jpg','none']
  ];
  let strip=root.querySelector('.aegis-attachment-strip');
  const slots=[];
  if(!strip){
    strip=document.createElement('div');
    strip.className='aegis-attachment-strip';
    strip.setAttribute('aria-label','Equipped attachment slots');
    for(const [id,label,src,empty] of attachmentDefs){
      const slot=document.createElement('span');
      slot.className='aegis-attachment-slot';
      slot.setAttribute('role','img');
      slot.setAttribute('aria-label',label+': checking');
      const icon=document.createElement('img');
      icon.src=src;icon.alt='';icon.loading='lazy';
      slot.append(icon);strip.append(slot);
      slots.push({id,label,empty,slot});
    }
    if(weaponImage)weaponImage.insertAdjacentElement('afterend',strip);
    else root.append(strip);
  }else{
    for(const [id,label,,empty] of attachmentDefs){
      const slot=strip.children[slots.length];
      if(slot)slots.push({id,label,empty,slot});
    }
  }

  const updateAttachments=()=>{
    for(const item of slots){
      const select=document.getElementById(item.id);
      const value=select?.value??item.empty;
      const equipped=!!value&&value!==item.empty;
      item.slot.classList.toggle('is-equipped',equipped);
      const selected=select?.selectedOptions?.[0]?.textContent?.trim();
      const label=equipped?(selected||'EQUIPPED'):'EMPTY';
      item.slot.title=item.label+' · '+label;
      item.slot.setAttribute('aria-label',item.label+': '+label);
    }
  };
  for(const [id] of attachmentDefs){
    document.getElementById(id)?.addEventListener('change',updateAttachments,{passive:true});
  }

  const versionStatus=()=>{
    if(!status)return;
    const old=status.textContent||'';
    // Only upgrade labels older than 2.4.12. Never downgrade a newer label:
    // later UI scripts (e.g. 2.4.15) also rewrite it, and two observers forcing
    // different versions re-trigger each other forever and freeze the page.
    const older=(v)=>{const a=v.split('.').map(Number),b=[2,4,12];for(let i=0;i<3;i++){const x=a[i]||0;if(x!==b[i])return x<b[i];}return false;};
    const next=old.replace(/HOF\s+UI\s+([0-9]+(?:\.[0-9]+)*)/i,(m,v)=>older(v)?'HOF UI 2.4.12':m);
    if(next!==old)status.textContent=next;
  };
  versionStatus();
  if(status&&'MutationObserver'in window){
    new MutationObserver(versionStatus).observe(status,{subtree:true,childList:true,characterData:true});
  }
  if(weaponImage&&'MutationObserver'in window){
    new MutationObserver(()=>{upgradeWeaponArtwork();updateAttachments();})
      .observe(weaponImage,{attributes:true,attributeFilter:['src','hidden']});
  }
  upgradeWeaponArtwork();
  updateAttachments();
  // A late engine load may populate the selected weapon after this UI script.
  [250,700,1400].forEach(ms=>setTimeout(()=>{upgradeWeaponArtwork();updateAttachments();},ms));
})();
