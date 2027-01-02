// HOF NOIR 5.0: the gunsmith's own page.
// Draws on top of the existing controls and only forwards actions to them (the attachment <select>s, tab buttons), so game
// logic is unchanged. The name of every part stands beside the weapon with a line to its real place on it, and the parts for
// the chosen place are one strip along the bottom, so nothing ever covers the weapon.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // The value each slot holds when nothing is fitted (same as the game's EMPTY table).
  const EMPTY = { optic: 'iron_sight' };
  const isEmpty = (id, value) => !value || value === (EMPTY[id] || 'none');
  // Pictures rendered from the mounted models (tools/render_attachment_icons_v329.py).
  const picture = (value) => `assets/ui/attachments/${value === 'dragon_4x' ? 'optic_3x' : value}.webp?v=433`;
  // Above or below a weapon whose muzzle points right, in the order the names are laid out.
  const PLACE = {
    charm: ['top', 0], optic: ['top', 1], laser: ['top', 2], muzzle: ['top', 3],
    grip: ['bottom', 0], mag: ['bottom', 1], underbarrel: ['bottom', 2],
  };
  // What a part changes: its field in the catalogue, the words, and whether more of it is better.
  const EFFECTS = [['rngMul', 'Range', 1], ['reachMul', 'Range', 1], ['dmgMul', 'Damage', 1], ['pelMul', 'Pellets', 1], ['patMul', 'Spread', 0], ['recMul', 'Recoil', 0], ['spMul', 'Spread', 0], ['crouchRecMul', 'Recoil when crouched', 0], ['magMul', 'Magazine', 1], ['rldMul', 'Reload time', 0], ['swayMul', 'Sway', 0], ['spdMul', 'Move speed', 1]];
  function effects(part) {
    if (!part) return [];
    const out = EFFECTS.map(([k, name, up]) => [name, Math.round(((part[k] ?? 1) - 1) * 100), up]);
    if (part.adsSpeed) out.push(['Aim speed', part.adsSpeed - 100, 1]);
    const lines = out.filter((x) => x[1]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, part.silenced ? 2 : 3)
      .map(([name, n, up]) => ({ name, value: `${n > 0 ? '+' : '−'}${Math.abs(n)}%`, good: n > 0 === !!up }));
    if (part.note) lines.unshift({ name: part.note, value: '', good: true });
    if (part.silenced) lines.unshift({ name: 'Quiet shots', value: '', good: true });
    return lines;
  }
  // Names stand over the points above the weapon and beside the ones below it, and never on each other.
  // `rows`: { id, w, x } sorted by x, everything in the page's own pixels; returns the left edge of each.
  function spread(rows, row, W, pad) {
    const gap = 18, out = [];
    if (row === 'bottom') {
      rows.forEach((r, i) => { out[i] = i ? Math.max(r.x + 26, out[i - 1] + rows[i - 1].w + gap) : rows.length > 1 ? r.x - 26 - r.w : r.x + 26; });
    } else rows.forEach((r, i) => { out[i] = Math.max(r.x - r.w / 2, i ? out[i - 1] + rows[i - 1].w + gap : pad); });
    for (let i = rows.length - 1, end = W - pad; i >= 0; i--) { out[i] = Math.min(out[i], end - rows[i].w); end = out[i] - gap; }
    for (let i = 0, from = pad; i < rows.length; i++) { out[i] = Math.max(out[i], from); from = out[i] + rows[i].w + gap; }
    return out;
  }

  const gs = { root: null, slots: [], at: '', sig: '', drawn: '' };
  const cardOf = (id) => gs.root.querySelector(`.nx-slot[data-slot="${id}"]`);
  const text = (o) => (o?.textContent || '').replace(/\s+/g, ' ').trim();
  const nice = (s) => s.replace(/[A-Z]{3,}/g, (w) => w[0] + w.slice(1).toLowerCase()); // the catalogue and the old labels shout
  const isOpen = () => { const a = $('#armory'); return !!a && !a.hidden && !document.body.classList.contains('playing'); };

  function slotDefs() {
    return $$('#armory .gs137-slots .gs-slot').map((label) => {
      const sel = label.querySelector('select');
      return { id: sel.id, sel, name: [...label.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim() };
    });
  }

  function buildGunsmith() {
    const armory = $('#armory');
    if (!armory || $('#nxSlots')) return;
    document.body.classList.add('nx-gs');
    const root = gs.root = document.createElement('div');
    root.id = 'nxSlots';
    gs.slots = slotDefs();
    root.innerHTML = `<svg class="nx-lines" aria-hidden="true">${gs.slots.map((d) => `<g data-line="${d.id}"><path/><circle r="3.2"/></g>`).join('')}</svg>`
      + gs.slots.map((d) => `<button type="button" class="nx-slot" data-slot="${d.id}" data-row="${PLACE[d.id][0]}"><small>${esc(nice(d.name))}</small><b></b></button>`).join('')
      + `<button type="button" class="nx-reset" data-view="reset" aria-label="Reset view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M5 4.5V9h4.5"/></svg></button>
      <div class="nx-edit"><div class="nx-strip" role="listbox"></div><div class="nx-fx" role="status"></div></div>`;
    armory.appendChild(root);
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-view]')) { window.hofGunView?.reset(); return; }
      const card = e.target.closest('.nx-slot'), opt = e.target.closest('[data-value]');
      if (card) { gs.at = card.dataset.slot; refresh(true); } else if (opt) choose(gs.at, opt.dataset.value);
    });
    $$('#armory [data-gs-tab]').forEach((t) => t.addEventListener('click', () => setTimeout(syncTab, 0)));
    syncTab();
    refresh(true);
    setInterval(() => { if (isOpen()) refresh(false); }, 450);
    // A new map or quality builds the game again inside the same page, with a new view: every one of them has to draw the names.
    const follow = () => { gs.drawn = ''; window.hofGunView.onframe = draw; };
    if (window.hofGunView) follow();
    document.addEventListener('hof:gunview', follow);
  }

  function syncTab() {
    const build = $('#armory [data-gs-tab="build"]');
    document.body.classList.toggle('nx-gs-build', !build || build.getAttribute('aria-selected') === 'true');
  }

  function refresh(force) {
    const name = text($('#weapon')?.selectedOptions?.[0]);
    const sig = name + '|' + gs.slots.map((d) => d.id + ':' + d.sel.value + ':' + d.sel.options.length).join('|') + '|' + $('#armory [data-gs-tab="build"]')?.getAttribute('aria-selected');
    if (!force && sig === gs.sig) return;
    gs.sig = sig;
    syncTab();
    $('#nxName').textContent = name;
    let on = 0;
    const usable = gs.slots.filter((d) => d.sel.options.length > 1 && !d.sel.disabled);
    if (!usable.some((d) => d.id === gs.at)) gs.at = (usable.find((d) => d.id === 'muzzle') || usable[0])?.id || '';
    for (const d of gs.slots) {
      const card = cardOf(d.id), equipped = !isEmpty(d.id, d.sel.value), cur = d.id === gs.at;
      if (equipped && d.id !== 'charm') on++;
      if (d.id === 'mag') card.querySelector('small').textContent = [...d.sel.options].some((o) => o.value.startsWith('sg_')) ? 'Shells' : nice(d.name);
      card.querySelector('b').textContent = equipped ? nice(text(d.sel.selectedOptions[0])) : '+ Add';
      card.hidden = !usable.includes(d);
      card.classList.toggle('empty', !equipped);
      card.classList.toggle('on', cur);
      card.setAttribute('aria-pressed', cur);
      gs.root.querySelector(`[data-line="${d.id}"]`).classList.toggle('on', cur);
    }
    $('#nxCount').textContent = `${on}/5`;
    drawStrip();
    gs.drawn = '';
  }

  function drawStrip() {
    const d = gs.slots.find((s) => s.id === gs.at), strip = gs.root.querySelector('.nx-strip');
    if (!d) { strip.replaceChildren(); return; }
    const sig = d.id + '|' + [...d.sel.options].map((o) => o.value + o.disabled).join(',');
    // The empty choice goes first, as in the game's own lists.
    if (strip.dataset.sig !== sig) {
      strip.dataset.sig = sig;
      strip.setAttribute('aria-label', d.name);
      strip.innerHTML = [...d.sel.options].sort((a, b) => isEmpty(d.id, b.value) - isEmpty(d.id, a.value)).map((o) => {
        const none = isEmpty(d.id, o.value);
        return `<button type="button" role="option" data-value="${esc(o.value)}"${o.disabled ? ' disabled' : ''}>${none ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/></svg>' : `<img alt="" src="${picture(o.value)}">`}<span>${none ? 'Original' : esc(nice(text(o)))}</span></button>`;
      }).join('');
    }
    for (const b of strip.children) { const cur = b.dataset.value === d.sel.value; b.classList.toggle('on', cur); b.setAttribute('aria-selected', cur); }
    const fx = isEmpty(d.id, d.sel.value) ? [] : effects(window.hofGunView?.part(d.id, d.sel.value));
    gs.root.querySelector('.nx-fx').innerHTML = fx.map((x) => `<p class="${x.good ? 'good' : ''}"><span>${x.name}</span>${x.value ? ` <b class="hs-n">${x.value}</b>` : ''}</p>`).join('');
    strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function choose(id, value) {
    const d = gs.slots.find((s) => s.id === id);
    if (!d || d.sel.value === value) return;
    d.sel.value = value;
    d.sel.dispatchEvent(new Event('input', { bubbles: true }));
    d.sel.dispatchEvent(new Event('change', { bubbles: true }));
    refresh(true);
  }

  // Called with every drawn frame of the gunsmith: the names keep the places the resting weapon gives them, the lines follow it.
  function draw(points) {
    if (!isOpen() || !document.body.classList.contains('nx-gs-build')) return;
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hs-z')) || 1, W = innerWidth / z, H = innerHeight / z;
    const rest = points(true), key = [W, H, gs.sig, document.body.classList.contains('nx-ar'), ...Object.values(rest).map((p) => p.map(Math.round))].join();
    if (key !== gs.key || !gs.drawn) {
      gs.key = key;
      for (const row of ['top', 'bottom']) {
        const list = gs.slots.filter((d) => PLACE[d.id][0] === row && rest[d.id] && !cardOf(d.id).hidden)
          .map((d) => ({ id: d.id, card: cardOf(d.id), w: cardOf(d.id).offsetWidth, x: rest[d.id][0] / z }))
          .sort((a, b) => a.x - b.x || PLACE[a.id][1] - PLACE[b.id][1]);
        spread(list, row, W, 16).forEach((left, i) => { list[i].card.style.left = Math.round(left) + 'px'; });
      }
    }
    const now = points(false), drawn = JSON.stringify(now, (k, v) => (typeof v === 'number' ? Math.round(v * 2) : v)) + key;
    if (drawn === gs.drawn) return;
    gs.drawn = drawn;
    for (const d of gs.slots) {
      const g = gs.root.querySelector(`[data-line="${d.id}"]`), card = cardOf(d.id), p = now[d.id];
      g.toggleAttribute('hidden', !p || card.hidden);
      if (!p || card.hidden) continue;
      const x = p[0] / z, y = p[1] / z, l = card.offsetLeft, w = card.offsetWidth, t = card.offsetTop, h = card.offsetHeight, top = card.dataset.row === 'top';
      const ex = top ? Math.max(l + 6, Math.min(l + w - 6, x)) : x < l + w / 2 ? l - 5 : l + w + 5, ey = top ? t + h + 3 : t + h / 2;
      g.firstChild.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`);
      g.lastChild.setAttribute('cx', x.toFixed(1)); g.lastChild.setAttribute('cy', y.toFixed(1));
    }
  }

  function boot() {
    document.body.classList.add('noir');
    buildGunsmith();
    // The armory is hidden at boot.
    $$('header nav button[data-tab]').forEach((b) => b.addEventListener('click', () => setTimeout(() => refresh(true), 60)));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
