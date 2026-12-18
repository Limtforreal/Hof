// HOF UI 2.5.0: mobile-first lobby layer and HUD helpers.
// The lobby layer only draws; every action is forwarded to the game's existing
// controls (nav tabs, #deploy, #lobbyLoadout, .quickplay-mode buttons), so game
// logic is unchanged. Values are mirrored by one timer that writes only when
// something changed: no MutationObserver, so it can never feed back on itself.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ICONS = {
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    operators: '<path d="M5 11a7 7 0 0 1 14 0v2H5z"/><path d="M3.5 13h17"/><path d="M8 13v3a4 4 0 0 0 8 0v-3"/>',
    armory: '<path d="M2 10h14l2-2h4v3h-3l-1 1H10l-1 4H6l1-4H2z"/>',
    barracks: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    challenges: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    store: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
    cross: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  };
  const icon = (id) => `<svg class="h25-i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ''}</svg>`;
  const tabButton = (tab) => $(`header nav button[data-tab="${tab}"]`);
  const set = (el, prop, v) => { if (el && el[prop] !== v) el[prop] = v; };
  const setAttr = (el, k, v) => { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); };

  // 3.1 Maps: the runtime reads ?map= first, then the saved choice; End Game is the default.
  const MAPS = [
    { id: 'endgame', name: 'END GAME', sub: 'RUINED COMPOUND · SUNSET', thumb: 'assets/ui/maps/endgame.jpg' },
    { id: 'harbor', name: 'HARBOR', sub: 'CONTAINER PORT · NIGHT', thumb: 'assets/ui/hof152/harbor.jpg' },
  ];
  const MAP_ID = (() => { try { const u = new URLSearchParams(location.search), q = u.get('map'); if (!q && u.has('env')) return 'harbor'; const m = q || localStorage.getItem('hof.map'); return m === 'harbor' ? 'harbor' : 'endgame'; } catch { return 'endgame'; } })();
  const MAP = MAPS.find((m) => m.id === MAP_ID) || MAPS[0];
  const mapList = () => MAPS.map((m) => `<button type="button" class="h25-md h25-map${m.id === MAP.id ? ' on' : ''}" data-map="${m.id}">
      <span class="h25-mthumb" style="background-image:url(${m.thumb})"></span><span class="h25-mt"><b>${m.name}</b><small>${m.sub}</small></span>
      <em>${m.id === MAP.id ? 'SELECTED' : ''}</em></button>`).join('');
  function chooseMap(id) {
    if (id === MAP.id || !MAPS.some((m) => m.id === id)) return;
    try { localStorage.setItem('hof.map', id); } catch {}
    const u = new URL(location.href); u.searchParams.delete('map'); location.replace(u.toString());
  }

  function build() {
    const play = $('#play');
    if (!play || $('#h25Lobby')) return;
    document.body.classList.add('hof25');
    const root = document.createElement('div');
    root.id = 'h25Lobby';
    root.innerHTML = `
      <div class="h25-modes">
        <div class="h25-eyebrow h25-teal">MULTIPLAYER · ${MAP.name}</div>
        <div class="h25-h">SELECT MODE</div>
        <div class="h25-modelist" data-k="modelist"></div>
        <div class="h25-h h25-maph">SELECT MAP</div>
        <div class="h25-maplist">${mapList()}</div>
      </div>
      <div class="h25-colL">
      <button type="button" class="h25-load h25-panel" data-load>
        <span class="h25-head"><span class="h25-eyebrow">LOADOUT</span><span class="h25-edit">EDIT${icon('chev')}</span></span>
        <b class="h25-wname" data-k="wName">RK-7 RAVAGER</b>
        <img data-k="wImg" alt="">
        <span class="h25-slots" data-k="slots"><i></i><i></i><i></i><i></i><i></i></span>
        <span class="h25-sec"><span data-k="wInfo">0 / 5 ATTACHMENTS · AR</span></span>
      </button>
      <button type="button" class="h25-chal h25-panel" data-go="challenges">
        <span class="h25-eyebrow h25-teal">NEXT CHALLENGE</span>
        <span class="h25-row"><b data-k="chName">ELIMINATIONS</b><em data-k="chState">IN PROGRESS</em></span>
        <span class="h25-bar"><i data-k="chBar"></i></span>
        <span class="h25-row h25-foot"><span data-k="chProg">0 / 25</span><span data-k="chDesc"></span></span>
      </button>
      </div>
      <div class="h25-opname"><span class="h25-eyebrow h25-teal">OPERATOR</span><b data-k="opTitle">ONYX</b><small data-k="opMeta">ASSAULT · HOF TASK FORCE</small></div>
      <div class="h25-colR">
      <button type="button" class="h25-mode h25-panel" data-mode-toggle>
        <span class="h25-thumb" style="background-image:url(${MAP.thumb})"><span>${MAP.name}</span></span>
        <span class="h25-mtxt"><span class="h25-eyebrow h25-teal">GAME MODE</span><b data-k="mName">TEAM DEATHMATCH</b><small data-k="mRule">5 MIN · 50 PTS</small></span>
        <span class="h25-chg">${icon('swap')}</span>
      </button>
      <div class="h25-sum"><div><span class="h25-eyebrow">READY TO DEPLOY</span><b data-k="sum">TEAM DEATHMATCH · ${MAP.name}</b></div><small>VS BOTS</small></div>
      <button type="button" class="h25-start" data-start><span><b data-k="start">START</b><small>VS BOTS · ${MAP.name}</small></span><span class="h25-go">${icon('play')}</span></button>
      </div>
      <div class="h25-picker" hidden><div class="h25-picker-in h25-panel"><div class="h25-h">SELECT MAP</div><div class="h25-maplist">${mapList()}</div><div class="h25-h">SELECT MODE</div><div class="h25-modelist" data-k="picklist"></div></div></div>`;
    // On the body, not inside #play: no ancestor can clip or offset the fixed layer.
    document.body.appendChild(root);
    trackViewport();

    // Header: icons for the tabs, and a player plate in place of the build/debug status.
    const header = $('header.hof-global-header');
    if (header && !$('#h25HeaderPlate')) {
      const hp = document.createElement('div');
      hp.id = 'h25HeaderPlate';
      hp.innerHTML = `<div class="h25-plate"><img src="assets/ui/badge_hex_crest.png" alt=""><div><b class="h25-name" data-k="name">DAGGER-9</b>
        <div class="h25-sub"><span class="h25-lv" data-k="lv">LV 01</span><span data-k="op">ONYX</span></div></div></div>
        <button type="button" class="h25-chip" data-go="challenges" aria-label="Challenges">${icon('challenges')}<span data-k="done">0 / 9</span></button>`;
      header.appendChild(hp);
    }
    $$('header.hof-global-header nav button[data-tab]').forEach((b) => {
      if (!b.querySelector('.h25-i') && ICONS[b.dataset.tab]) b.insertAdjacentHTML('afterbegin', icon(b.dataset.tab));
    });

    // Desktop: key hints under the ammo counter.
    const wep = document.querySelector('#hud .bottom > div:last-child');
    if (wep && !wep.querySelector('.h25-keys')) {
      const k = document.createElement('div');
      k.className = 'h25-keys'; k.setAttribute('aria-hidden', 'true');
      k.innerHTML = '<span><kbd>R</kbd>RELOAD</span><span><kbd>C</kbd>CROUCH</span><span><kbd>I</kbd>INSPECT</span>';
      wep.appendChild(k);
    }

    // Touch: a second fire button for the left thumb (the runtime reads data-role before the id).
    const tc = document.getElementById('touchControls');
    if (tc && !document.getElementById('h25FireL')) {
      const f = document.createElement('button');
      f.id = 'h25FireL'; f.type = 'button'; f.dataset.role = 'touchFire'; f.setAttribute('aria-label', 'Fire (left thumb)');
      f.innerHTML = `${icon('cross')}<span>FIRE</span>`;
      const on = () => f.classList.add('active'), off = () => f.classList.remove('active');
      f.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => f.addEventListener(n, off));
      tc.appendChild(f);
    }

    document.addEventListener('click', onClick, true);
    refresh();
    setInterval(refresh, 700);
  }

  // Size the layer to the area the browser actually shows (toolbars can cover part of the window).
  function trackViewport() {
    const vv = window.visualViewport;
    const apply = () => {
      const h = Math.round(vv ? vv.height : window.innerHeight), t = Math.round(vv ? vv.offsetTop : 0);
      const st = document.documentElement.style;
      if (st.getPropertyValue('--h25-vvh') !== h + 'px') st.setProperty('--h25-vvh', h + 'px');
      if (st.getPropertyValue('--h25-vvt') !== t + 'px') st.setProperty('--h25-vvt', t + 'px');
    };
    apply();
    (vv || window).addEventListener('resize', apply);
    if (vv) vv.addEventListener('scroll', apply);
    window.addEventListener('orientationchange', () => setTimeout(apply, 250));
  }

  function onClick(e) {
    const t = e.target.closest?.('#h25Lobby [data-go], #h25HeaderPlate [data-go], #h25Lobby [data-start], #h25Lobby [data-load], #h25Lobby [data-mode-toggle], #h25Lobby [data-mode], #h25Lobby [data-map], #h25Lobby .h25-picker');
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    const root = $('#h25Lobby');
    if (t.dataset.go) {
      const b = t.dataset.go === 'settings' ? $('header nav button[data-tab="settings"], header .nav-settings') : tabButton(t.dataset.go);
      b?.click();
    } else if (t.hasAttribute('data-start')) {
      const d = $('#deploy'); if (d && !d.disabled) d.click();
    } else if (t.hasAttribute('data-load')) {
      $('#lobbyLoadout')?.click();
    } else if (t.hasAttribute('data-mode-toggle')) {
      root.querySelector('.h25-picker').hidden = false;
    } else if (t.dataset.map) {
      chooseMap(t.dataset.map);
      root.querySelector('.h25-picker').hidden = true;
    } else if (t.dataset.mode) {
      const src = $(`#play .quickplay-mode[data-lobby-mode="${t.dataset.mode}"]`);
      src?.click();
      root.querySelector('.h25-picker').hidden = true;
      refresh();
    } else if (t.classList.contains('h25-picker')) {
      t.hidden = true;
    }
  }

  function modeItems() {
    return $$('#play .quickplay-mode').map((b) => ({
      id: b.dataset.lobbyMode,
      name: (b.querySelector('b')?.textContent || '').trim(),
      rule: (b.querySelector('.aegis-mode-rule')?.textContent || '').trim(),
      selected: b.classList.contains('selected'),
      off: b.classList.contains('unavailable') || b.disabled,
    }));
  }
  function renderModes(host, items) {
    const sig = items.map((m) => m.id + m.selected + m.off + m.rule).join('|');
    if (!host || host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    host.innerHTML = items.map((m) => `<button type="button" class="h25-md${m.selected ? ' on' : ''}${m.off ? ' off' : ''}" data-mode="${m.id}">
      <span class="h25-mi">${icon(m.selected ? 'cross' : 'challenges')}</span><span class="h25-mt"><b>${m.name}</b><small>${m.rule}</small></span>
      <em>${m.selected ? 'READY' : m.off ? 'SOON' : ''}</em></button>`).join('');
  }

  // Weapon name -> catalog id, for the transparent lobby render.
  const weaponIds = {};
  fetch('src/catalog.json').then((r) => (r.ok ? r.json() : null)).then((c) => {
    for (const w of (c && c.WEAPONS) || []) if (w.id && w.name) weaponIds[String(w.name).toUpperCase()] = w.id;
  }).catch(() => {});

  function refresh() {
    const root = $('#h25Lobby');
    if (!root) return;
    const k = (key) => $$(`#h25Lobby [data-k="${key}"], #h25HeaderPlate [data-k="${key}"]`);
    const text = (key, v) => k(key).forEach((el) => set(el, 'textContent', v));
    const txt = (s) => ($(s)?.textContent || '').replace(/\s+/g, ' ').trim();

    text('name', txt('#lobbyPlayerName') || 'DAGGER-9');
    text('lv', (txt('#lobbyPlayerLevel') || 'LEVEL 01').replace(/^LEVEL\s*/i, 'LV '));
    const opFull = txt('#operators .brand h2') || 'ONYX OPERATOR';
    const op = opFull.replace(/\s*OPERATOR$/i, '');
    text('op', op); text('opTitle', op);
    text('done', txt('#hubCompleteCount') || '0 / 9');

    // Next unfinished career challenge (falls back to the last one).
    const cards = $$('#challenges .objective-card');
    const card = cards.find((c) => { const p = c.querySelector('progress'); return p && Number(p.value) < Number(p.max); }) || cards[cards.length - 1];
    if (card) {
      const p = card.querySelector('progress');
      text('chEyebrow', 'CAREER · ' + ((card.querySelector('.hub-eyebrow')?.textContent || '').split('/').pop() || '').trim());
      text('chName', (card.querySelector('h3')?.textContent || '').trim());
      text('chState', (card.querySelector('.objective-state')?.textContent || '').trim());
      text('chProg', (card.querySelector('.objective-progress-label')?.textContent || '').trim());
      text('chDesc', (card.querySelector('.objective-detail p')?.textContent || '').trim().replace(/\.$/, '').toUpperCase());
      const pct = p && Number(p.max) > 0 ? Math.min(100, (Number(p.value) / Number(p.max)) * 100) : 0;
      k('chBar').forEach((el) => { const w = pct.toFixed(1) + '%'; if (el.style.width !== w) el.style.width = w; });
    }

    text('wName', txt('#lobbyWeaponName') || 'RK-7 RAVAGER');
    text('wInfo', txt('#lobbyWeaponInfo'));
    // Transparent weapon render (assets/ui/weapon_icons400/<id>.png, white model render), else the lobby card image.
    const wname = txt('#lobbyWeaponName') || 'RK-7 RAVAGER';
    const wid = weaponIds[wname.toUpperCase()] || '';
    const fallback = $('#lobbyWeaponImage')?.getAttribute('src') || '';
    k('wImg').forEach((img) => {
      if (!wid || img.dataset.wid === wid) return;
      img.dataset.wid = wid;
      img.onerror = () => { img.onerror = null; if (fallback) img.src = fallback; };
      img.src = 'assets/ui/weapon_icons400/' + wid + '.png';
    });
    const filled = Number((txt('#lobbyWeaponInfo').match(/^(\d+)/) || [])[1] || 0);
    k('slots').forEach((s) => [...s.children].forEach((i, n) => i.classList.toggle('on', n < filled)));

    const items = modeItems();
    const sel = items.find((m) => m.selected) || items[0];
    if (sel) { text('mName', sel.name); text('mRule', sel.rule); text('sum', sel.name + ' · ' + MAP.name); }
    k('modelist').forEach((h) => renderModes(h, items));
    k('picklist').forEach((h) => renderModes(h, items));

    const d = $('#deploy');
    const label = d ? (d.textContent.trim().replace(/\s*→\s*$/, '') || 'DEPLOY') : 'START';
    text('start', /^DEPLOY$/i.test(label) ? 'START' : label);
    const startBtn = root.querySelector('[data-start]');
    if (startBtn && d) set(startBtn, 'disabled', !!d.disabled);

    const hp = Number(document.getElementById('health')?.textContent);
    document.body.classList.toggle('hof25-lowhp', document.body.classList.contains('playing') && hp > 0 && hp <= 35);

    // HUD score bars (first to the mode's target, 50 by default).
    const target = Number((sel?.rule.match(/(\d+)\s*PTS/) || [])[1] || 50);
    for (const side of ['blue', 'red']) {
      const el = document.getElementById(side);
      if (!el) continue;
      const v = Math.min(100, (Number(el.firstChild?.textContent || el.textContent) || 0) / target * 100).toFixed(1) + '%';
      if (el.style.getPropertyValue('--h25-pct') !== v) el.style.setProperty('--h25-pct', v);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();
