// HOF NOIR 5.0: the black/gold interface layer.
// Draws on top of the existing controls and only forwards actions to them
// (the attachment <select>s, tab buttons), so game logic is unchanged.
//  - menu atmosphere: a few slow embers behind the menus
//  - gunsmith: attachment cards placed around the weapon, a list drawer to pick
//    an attachment, equipped counter with gold pips, stats moved beside them
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Where each slot sits around a weapon whose muzzle points right.
  // Top row, left to right, then the bottom row (column 0 holds the stats).
  // The value each slot holds when nothing is fitted (same as the game's EMPTY table).
  const EMPTY = { optic: 'iron_sight' };
  const isEmpty = (id, value) => !value || value === (EMPTY[id] || 'none');
  // Pictures rendered from the mounted models (tools/render_attachment_icons_v329.py). An empty slot shows a faint typical part.
  const TYPICAL = { optic: 'optic_6x', muzzle: 'compensator', underbarrel: 'vert_grip', laser: 'tac_laser', grip: 'rubber_grip', mag: 'ext_mag', stock: 'tactical_stock', charm: 'charm_bear' };
  const picture = (id, value) => `assets/ui/attachments/${isEmpty(id, value) ? TYPICAL[id] : value === 'dragon_4x' ? 'optic_3x' : value}.webp?v=369`;
  const PLACE = {
    charm: ['top', 0], optic: ['top', 1], laser: ['top', 2], muzzle: ['top', 3],
    stock: ['bottom', 0], grip: ['bottom', 1], mag: ['bottom', 2], underbarrel: ['bottom', 3],
  };

  function atmosphere() {
    if ($('#nxAtmos')) return;
    const a = document.createElement('div');
    a.id = 'nxAtmos'; a.setAttribute('aria-hidden', 'true');
    let html = '';
    const n = matchMedia('(max-height: 540px)').matches ? 10 : 18;
    for (let i = 0; i < n; i++) {
      const left = (4 + Math.random() * 92).toFixed(1), d = (11 + Math.random() * 12).toFixed(1), w = (-Math.random() * 20).toFixed(1);
      const x = ((Math.random() - .35) * 120).toFixed(0), s = Math.random() < .3 ? 3 : 2;
      html += `<i style="left:${left}%;--d:${d}s;--w:${w}s;--x:${x}px;width:${s}px;height:${s}px"></i>`;
    }
    a.innerHTML = html;
    const canvas = $('#view');
    if (canvas && canvas.nextSibling) canvas.parentNode.insertBefore(a, canvas.nextSibling); else document.body.prepend(a);
  }

  /* ------------------------------------------------------------ gunsmith */
  const gs = { root: null, slots: [], pick: null, openId: '', sig: '', stat: null, timer: 0 };

  function slotDefs() {
    return $$('#armory .gs137-slots .gs-slot').map((label) => {
      const sel = label.querySelector('select');
      if (!sel) return null;
      const name = [...label.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim() || sel.id.toUpperCase();
      return { id: sel.id, sel, name };
    }).filter(Boolean);
  }

  function buildGunsmith() {
    const armory = $('#armory');
    if (!armory || $('#nxSlots')) return;
    document.body.classList.add('nx-gs');
    const root = document.createElement('div');
    root.id = 'nxSlots';
    const defs = slotDefs();
    root.innerHTML = defs.map((d) => {
      const [row] = PLACE[d.id] || ['top'];
      return `<button type="button" class="nx-slot" data-slot="${esc(d.id)}" data-row="${row}" aria-haspopup="listbox">
        <span class="nx-ico"><img alt="" src="${picture(d.id, d.sel.value)}"></span><span class="nx-t"><small>${esc(d.name)}</small><b>—</b></span><span class="nx-pip"></span></button>`;
    }).join('') + `<div class="nx-loadstat"><div class="nx-equip"><span>EQUIPPED</span><b data-nx="count">0/5</b><span class="nx-coins" data-nx="coins"></span></div><div class="nx-meta" data-nx="meta"></div></div>
      <div class="nx-view" role="group" aria-label="Weapon view"><button type="button" data-view="in" aria-label="Zoom in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" data-view="out" aria-label="Zoom out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button><button type="button" data-view="reset" aria-label="Reset view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M5 4.5V9h4.5"/></svg></button></div>
      <aside class="nx-pick" role="dialog" aria-label="Choose attachment"><div class="nx-pick-head"><div><small>ATTACHMENT</small><b data-nx="pickTitle">OPTIC</b></div><button type="button" data-nx="close" aria-label="Close">✕</button></div>
      <ul role="listbox" data-nx="list"></ul><div class="nx-pick-stats" data-nx="pickStats"></div><div class="nx-pick-foot" data-nx="pickFoot">SELECT TO EQUIP</div></aside>`;
    armory.appendChild(root);
    gs.root = root;
    gs.slots = defs;
    gs.pick = root.querySelector('.nx-pick');

    // Weapon stats move next to the equipped counter (the game updates them by id).
    const stat = root.querySelector('.nx-loadstat');
    const grid = $('#showcaseStatgrid');
    if (grid) stat.appendChild(grid);
    gs.stat = stat;

    // Footer glyphs for the secondary actions.
    const foot = $$('#armory .hof-gun-foot > button');
    const glyph = { 'ROTATE WEAPON': '↻', 'SAVE BUILD': '✓', WORKSHOP: '≡' };
    foot.forEach((b) => { const g = glyph[b.textContent.trim().toUpperCase()]; if (g) b.dataset.nxKey = g; });

    root.addEventListener('click', (e) => {
      const eye = e.target.closest('[data-view]')?.dataset.view;
      if (eye) { if (eye === 'reset') window.hofGunView?.reset(); else window.hofGunView?.zoom(eye === 'in' ? 1.35 : 1 / 1.35); return; }
      const card = e.target.closest('.nx-slot');
      if (card) { e.preventDefault(); togglePick(card.dataset.slot); return; }
      if (e.target.closest('[data-nx="close"]')) { closePick(); return; }
      const opt = e.target.closest('[data-value]');
      if (opt && gs.openId) choose(gs.openId, opt.dataset.value);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && gs.openId) { e.stopPropagation(); closePick(); } }, true);
    $$('#armory [data-gs-tab]').forEach((t) => t.addEventListener('click', () => setTimeout(syncTab, 0)));
    addEventListener('resize', () => layout());
    window.visualViewport?.addEventListener('resize', () => layout());
    syncTab();
    refresh(true);
    gs.timer = setInterval(() => { if (isOpen()) refresh(false); }, 450);
  }

  const isOpen = () => { const a = $('#armory'); return !!a && !a.hidden && !document.body.classList.contains('playing'); };

  function syncTab() {
    const build = $('#armory [data-gs-tab="build"]');
    const on = !build || build.getAttribute('aria-selected') === 'true';
    document.body.classList.toggle('nx-gs-build', on);
    if (!on) closePick();
    layout();
  }

  function optionText(o) { return (o?.textContent || '').replace(/\s+/g, ' ').trim(); }

  function refresh(force) {
    if (!gs.root) return;
    const weapon = optionText($('#weapon')?.selectedOptions?.[0]) || ($('#armoryTitle')?.textContent || '').trim();
    const sig = weapon + '|' + gs.slots.map((d) => d.id + ':' + d.sel.value + ':' + d.sel.options.length).join('|') + '|' + ($('#slotcount')?.textContent || '') + '|' + ($('#armory [data-gs-tab="build"]')?.getAttribute('aria-selected'));
    if (!force && sig === gs.sig) return;
    gs.sig = sig;
    syncTab();

    // Title: weapon name, with GUNSMITH in gold after it.
    const h2 = $('#armory .gs137-title h2');
    if (h2 && weapon) {
      const html = `${esc(weapon.toUpperCase())}<em>GUNSMITH</em>`;
      if (h2.innerHTML !== html) h2.innerHTML = html;
    }

    let on = 0;
    for (const d of gs.slots) {
      const card = gs.root.querySelector(`.nx-slot[data-slot="${d.id}"]`);
      if (!card) continue;
      const o = d.sel.selectedOptions[0];
      const equipped = !isEmpty(d.id, d.sel.value);
      if (equipped && d.id !== 'charm') on++;
      card.querySelector('b').textContent = optionText(o) || '—';
      const img = card.querySelector('img'), src = picture(d.id, d.sel.value);
      if (img.getAttribute('src') !== src) img.src = src;
      card.classList.toggle('on', equipped);
      card.classList.toggle('empty', !equipped);
      card.hidden = d.sel.options.length <= 1 && d.sel.disabled;
      card.setAttribute('aria-label', `${d.name}: ${optionText(o)}`);
    }
    // EQUIPPED n/max from the game's own counter when it has one.
    const m = ($('#slotcount')?.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
    const used = m ? Number(m[1]) : on, max = m ? Number(m[2]) : gs.slots.length;
    const count = gs.root.querySelector('[data-nx="count"]');
    if (count) count.textContent = `${used}/${max}`;
    const coins = gs.root.querySelector('[data-nx="coins"]');
    if (coins) coins.innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < used ? 'on' : ''}"></i>`).join('');
    const meta = gs.root.querySelector('[data-nx="meta"]');
    if (meta) meta.textContent = ($('#showcaseStats')?.textContent || '').replace(/\s+/g, ' ').trim();
    if (gs.openId) renderList(gs.openId);
    layout();
  }

  // Cards: four across the top, three across the bottom; the weapon fills the middle.
  function layout() {
    const armory = $('#armory');
    if (!gs.root || !armory || !isOpen()) return;
    const r = armory.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const phone = matchMedia('(max-height: 540px)').matches;
    const cs = getComputedStyle(document.body);
    const sl = phone ? (parseFloat(cs.getPropertyValue('--h25-sl')) || 24) : 48;
    const sr = phone ? (parseFloat(cs.getPropertyValue('--h25-sr')) || 24) : 48;
    const cardH = phone ? 46 : 62;
    const gap = phone ? 10 : 18;
    const W = r.width, H = r.height;
    const cardW = Math.min(phone ? 230 : 270, (W - sl - sr - gap * 3) / 4);
    const span = W - sl - sr - cardW * 4;
    const step = cardW + span / 3;
    const topY = phone ? 52 : 150;
    const footH = phone ? 40 : 64;
    const botY = H - footH - (phone ? 8 : 24) - cardH;
    for (const card of gs.root.querySelectorAll('.nx-slot')) {
      const [row, col] = PLACE[card.dataset.slot] || ['top', 0];
      card.style.left = Math.round(sl + col * step) + 'px';
      card.style.top = Math.round(row === 'top' ? topY : botY) + 'px';
      card.style.width = Math.round(cardW) + 'px';
    }
    const stat = gs.stat;
    if (stat) { stat.style.left = sl + 'px'; stat.style.width = Math.round(cardW) + 'px'; stat.style.bottom = Math.round(H - botY - (gs.slots.some((d) => (PLACE[d.id] || []).join() === 'bottom,0') ? -(phone ? 5 : 16) : cardH)) + 'px'; stat.style.top = 'auto'; }
    // The 3D preview frames the weapon inside #gsPreviewStage.
    const st = armory.style;
    const t = topY + cardH + (phone ? 8 : 14), b = H - botY + (phone ? 8 : 14);
    const set = (k, v) => { if (st.getPropertyValue(k) !== v) st.setProperty(k, v); };
    set('--nx-stage-t', t + 'px'); set('--nx-stage-b', b + 'px');
    set('--nx-stage-l', Math.round(sl + cardW * .35) + 'px'); set('--nx-stage-r', Math.round(sr + cardW * .35) + 'px');
  }

  function togglePick(id) { if (gs.openId === id && gs.pick.classList.contains('open')) closePick(); else openPick(id); }
  function openPick(id) {
    gs.openId = id;
    renderList(id);
    gs.pick.classList.add('open');
    document.body.classList.add('nx-picking');
    window.hofGunView?.slot(id);
    const grid = $('#showcaseStatgrid');
    if (grid) gs.pick.querySelector('[data-nx="pickStats"]').appendChild(grid);
    gs.root.querySelectorAll('.nx-slot').forEach((c) => c.classList.toggle('open', c.dataset.slot === id));
    gs.pick.querySelector('.cur')?.focus({ preventScroll: true });
    gs.pick.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
  }
  function closePick() {
    if (!gs.pick) return;
    if (gs.openId) window.hofGunView?.slot(null);
    gs.openId = '';
    gs.pick.classList.remove('open');
    document.body.classList.remove('nx-picking');
    const grid = $('#showcaseStatgrid');
    if (grid && gs.stat && grid.parentNode !== gs.stat) gs.stat.appendChild(grid);
    gs.root.querySelectorAll('.nx-slot.open').forEach((c) => c.classList.remove('open'));
  }
  function renderList(id) {
    const d = gs.slots.find((s) => s.id === id);
    if (!d) return;
    gs.pick.querySelector('[data-nx="pickTitle"]').textContent = d.name;
    const list = gs.pick.querySelector('[data-nx="list"]');
    const sig = d.sel.value + '|' + [...d.sel.options].map((o) => o.value + o.disabled).join(',');
    if (list.dataset.sig === sig + id) return;
    list.dataset.sig = sig + id;
    // The empty choice goes first, as in the game's own lists.
    const opts = [...d.sel.options].sort((a, b) => isEmpty(id, b.value) - isEmpty(id, a.value));
    list.innerHTML = opts.map((o) => {
      const cur = o.value === d.sel.value, none = isEmpty(id, o.value);
      const tag = cur ? '<em>EQUIPPED</em>' : none ? '<em class="nx-def">DEFAULT</em>' : '';
      return `<li><button type="button" role="option" aria-selected="${cur}" class="${cur ? 'cur' : ''}${none ? ' none' : ''}" data-value="${esc(o.value)}"${o.disabled ? ' disabled' : ''}>
        <span class="nx-pip"></span><img alt="" src="${picture(id, o.value)}"><span>${esc(optionText(o))}</span>${tag}</button></li>`;
    }).join('');
    gs.pick.querySelector('[data-nx="pickFoot"]').textContent = `${d.sel.options.length} OPTIONS · SELECT TO EQUIP`;
  }
  function choose(id, value) {
    const d = gs.slots.find((s) => s.id === id);
    if (!d) return;
    if (d.sel.value !== value) {
      d.sel.value = value;
      d.sel.dispatchEvent(new Event('input', { bubbles: true }));
      d.sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    closePick();
    refresh(true);
  }

  function boot() {
    document.body.classList.add('noir');
    atmosphere();
    buildGunsmith();
    // Keep the layout right when the armory opens (it is hidden at boot).
    $$('header nav button[data-tab]').forEach((b) => b.addEventListener('click', () => setTimeout(() => { closePick(); refresh(true); }, 60)));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
