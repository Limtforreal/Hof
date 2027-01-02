// HOF UI 2.5.0: the menus and the touch HUD helpers.
// The menus live in one layer (#hs) and only draw: every action is forwarded to the game's own controls (nav tabs,
// #deploy, the #weapon select, the settings inputs), so game logic is unchanged. The old panels stay in the DOM,
// hidden, as data sources. One timer mirrors values and writes only what changed.
(() => {
  'use strict';
  const el = (id) => document.getElementById(id);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const txt = (s) => ($(s)?.textContent || '').replace(/\s+/g, ' ').trim();
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const P = {
    top: 'M8 4h8v5a4 4 0 01-8 0V4zM8 5.5H4.5c0 3 1.3 4.6 3.7 5M16 5.5h3.5c0 3-1.3 4.6-3.7 5M12 13v4M8.5 20h7M10 17h4v3h-4z',
    friends: 'M9 11.5a3.6 3.6 0 100-7.2 3.6 3.6 0 000 7.2zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M15.5 4.7a3.4 3.4 0 010 6.4M18 14.6c2.2.8 3.5 2.8 3.5 5.4',
    gear: 'M12 8.8a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4zM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.8a7 7 0 01-2.2 1.3l-.3 2h-3.6l-.3-2a7 7 0 01-2.2-1.3l-1.9.8L5 14.7l1.6-1.2a7 7 0 010-3L5 9.3l1.8-3.1 1.9.8a7 7 0 012.2-1.3l.3-2h3.6l.3 2a7 7 0 012.2 1.3l1.9-.8L21 9.3l-1.6 1.2a7 7 0 010 3z',
    chev: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', check: 'M5 12.5l4.5 4.5L19 7.5', lock: 'M7 11V8a5 5 0 0110 0v3M5.5 11h13v9h-13z', cross: 'M12 3v5M12 16v5M3 12h5M16 12h5',
  };
  const I = (n, c = '') => `<svg class="hs-i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const COIN = '<i class="hof-coin" aria-hidden="true"></i>';
  // "SKR-16 SENTINEL" reads as "SKR-16 Sentinel"; codes and short tags keep their capitals.
  const nice = (s) => String(s || '').replace(/(^|\s)([A-Z])([A-Z]{3,})(?=\s|$)/g, (m, a, b, c) => a + b + c.toLowerCase());
  window.hofGunName = (id) => nice(weapons.find((w) => w.id === id)?.name);
  const setText = (n, v) => { if (n && n.textContent !== v) n.textContent = v; };
  // For words the Arabic layer rewrites: compare with what we last wrote, not with what is on the page.
  const say = (n, v) => { if (n.dataset.t !== v) { n.dataset.t = v; n.textContent = v; } };

  // The runtime reads ?map= first, then the saved choice; B-Day is the default.
  const MAPS = [
    ...(window.hofWinter?.() ? [{ id: 'harborwinter', name: 'Winter Event', sub: 'Harbor under snow, until 31 January', img: 'assets/ui/maps/harborwinter.jpg' }] : []),
    { id: 'harbor', name: 'Harbor', sub: 'Night, rain, containers', img: 'assets/ui/hof152/harbor.jpg' },
    { id: 'bday', name: 'B-Day', sub: 'Burning city on the river, at dusk', event: 'The Grand Finale', img: 'assets/ui/maps/bday_v423.jpg' },
  ];
  const currentMap = () => { const u = new URLSearchParams(location.search), q = u.get('map'); const m = !q && u.has('env') ? 'harbor' : q || store.get('hof.map'); return MAPS.find((x) => x.id === m) || MAPS.find((x) => x.id === (m === 'harborwinter' ? 'harbor' : 'bday')); };
  window.hofMapImg = (id) => MAPS.find((x) => x.id === id)?.img;
  window.hofMaps = MAPS;
  window.hofMapName = (id) => MAPS.find((x) => x.id === id)?.name;
  let MAP = currentMap();
  // The game's rules for these are MATCH_MODES in the runtime.
  const MODES = [
    ['tdm', 'Team Deathmatch', 'The first team to reach the kill limit wins.'],
    ['gungame', 'Gun Game', 'Every kill gives you the next gun. The first player through all 12 wins for the team.'],
    ['hardpoint', 'Hardpoint', 'Three points at once. Each one your team holds gives a point every second, and they move every minute.'],
    ['assault', 'Air Assault', 'The B-Day event: planes, then the town for shells, then the guns: one team loads the warship, the other the giant gun on the hill. The winning team fights itself for one weapon. Against bots you try it, online the winner keeps it.'],
    ['rush', 'Streak Rush', 'Kills without dying give you perks. You lose them when you die.'],
  ];
  const MODE_KEY = 'aegis2.local.mode.v1';
  // B-Day is the event: Air Assault is all there is on it, and no other map offers it (lobbyMode422 in the runtime).
  const offered = (id) => (id === 'assault') === (currentMap().id === 'bday');
  const mode = () => MODES.find((x) => x[0] === store.get(MODE_KEY) && offered(x[0])) || MODES.find((x) => offered(x[0]));
  window.hofModeName = (id) => (MODES.find((x) => x[0] === id) || MODES[0])[1];
  function chooseMode(id) { if (!window.hofGame?.setMode?.(id)) store.set(MODE_KEY, id); drawMode(); }
  function drawMode() {
    const [id, name, text] = mode();
    say($('.hs-map small', root), name); say($('.hs-maps p', root), text);
    $('.hs-modes', root).hidden = id === 'assault';
    for (const b of root.querySelectorAll('[data-mode-id]')) { const on = b.dataset.modeId === id; b.hidden = !offered(b.dataset.modeId); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  }
  function chooseMap(id) {
    if (id !== currentMap().id) { window.hofRestart({ map: id }); drawMap(); }
    show('play');
  }
  function drawMap() {
    MAP = currentMap();
    say($('.hs-map b', root), MAP.name);
    for (const b of root.querySelectorAll('[data-map]')) {
      const on = b.dataset.map === MAP.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      b.querySelector('i')?.remove(); if (on) b.insertAdjacentHTML('beforeend', `<i>${I('check')}</i>`);
    }
  }

  // Which of the game's own tabs is behind each screen, and which screen a tab opens.
  // Operators: skin id in the game, name, line. All but the first are opened by a pack in the store.
  const OPS = [['shadow', 'Onyx', 'Night assault specialist.'], ['reaper', 'Reaper', 'Winter wrath. He comes with the snow.']];
  const TAB = { play: 'play', map: 'play', loadouts: 'play', weapon: 'armory', gunsmith: 'armory', operator: 'operators', career: 'barracks', store: 'store', upgrades: 'store', redeem: 'store', friends: 'play', board: 'play', settings: 'settings' };
  const SCREEN = { play: 'play', armory: 'weapon', operators: 'operator', barracks: 'career', challenges: 'career', store: 'store', settings: 'settings' };
  const PARENT = { map: 'play', weapon: 'play', gunsmith: 'weapon', operator: 'weapon', upgrades: 'weapon', career: 'play', board: 'career', store: 'play', redeem: 'store', friends: 'play' };
  const CLASSES = [['ar', 'Rifles'], ['smg', 'SMG'], ['sniper', 'Sniper'], ['shotgun', 'Shotgun'], ['lmg', 'LMG'], ['pistol', 'Pistol']];
  const LMG = ['m249', 'minigun'];
  const classOf = (w) => (LMG.includes(w.id) ? 'lmg' : w.cat);
  const playing = () => document.body.classList.contains('playing');

  let root, view = 'play', before = 'play', mine = false, cls = '', weapons = [];
  let how = store.get('hof.play') || 'online';
  const k = (key) => $(`[data-k="${key}"]`, root);

  const chips = () => `<div class="hs-r"><button type="button" class="hs-coins" data-go="store" aria-label="Coins">${COIN}<b data-coins>0</b></button><button type="button" class="hs-me" data-go="career"><bdi data-k="name"></bdi><b class="hs-lv" data-k="lv"></b></button><button type="button" class="hs-fr" data-go="friends" aria-label="Friends">${I('friends')}<b class="hs-n"></b></button><button type="button" data-go="settings" aria-label="Settings">${I('gear')}</button></div>`;
  const head = (title, extra = '') => `<div class="hs-top"><button type="button" class="hs-back" data-back aria-label="Back">${I('back', 'flip')}</button><h2>${title}</h2><span class="hs-sp"></span>${extra}</div>`;
  // A link to a page one step in, and the pair of pages that share a tab.
  const more = (v, name) => `<button type="button" class="hs-more" data-go="${v}">${name}${I('chev', 'flip')}</button>`;
  const pair = (on, list) => `<div class="hs-seg hs-pair">${list.map(([v, n]) => `<button type="button" data-go="${v}" class="${on === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const CAREER = [['career', 'My numbers'], ['board', 'Weekly top']];
  // What the loadout page changes: one of its two guns, or the operator.
  const parts = (on = '') => `<div class="hs-seg hs-slots" role="group" aria-label="Weapon slot"><button type="button" data-slot="1">Primary</button><button type="button" data-slot="2">Secondary</button><button type="button" data-go="operator" class="${on}">Operator</button></div>`;
  const icon = (id) => `assets/ui/weapon_icons400/${id}.png`;

  function markup() {
    return `
    <div class="hs-top hs-main">
      <button type="button" class="g-brand" data-go="play" aria-label="Hall of Fame"><img src="assets/ui/logo_v346.webp" alt="" width="249" height="320" draggable="false"></button>
      ${[['play', 'Play'], ['weapon', 'Loadout'], ['store', 'Store'], ['career', 'Career']].map(([v, n]) => `<button type="button" class="hs-tab" data-go="${v}">${n}</button>`).join('')}
      <span class="hs-sp"></span>${chips()}
    </div>
    <section data-v="play">
      <button type="button" class="hs-gun" data-go="weapon"><h2 data-k="gunName" class="nx-ar-skip"></h2><small><span>Loadout</span> <span class="hs-n" data-k="lobbyKit"></span><span>, with</span> <span data-k="side" class="nx-ar-skip"></span></small><span class="hs-more">Change loadout${I('chev', 'flip')}</span></button>
      <div class="hs-start">
        <p class="hs-msg" data-k="msg" role="status"></p>
        <div class="hs-seg" data-k="how">${[['online', 'Online'], ['friends', 'Friends'], ['bots', 'Bots']].map(([v, n]) => `<button type="button" data-how="${v}">${n}</button>`).join('')}</div>
        <button type="button" class="hs-map" data-go="map"><span><b></b><small>Team Deathmatch</small></span>${I('chev', 'flip')}</button>
        <button type="button" class="hs-btn gold hs-play" data-play disabled>Loading…</button>
      </div>
    </section>
    <section data-v="map">${head('Map and mode')}
      <div class="hs-page hs-maps" style="--n:${MAPS.length}">${MAPS.map((m) => `<button type="button" data-map="${m.id}" style="background-image:url(${m.img})"><span>${m.event ? `<strong>${m.event}</strong>` : ''}<b>${m.name}</b><small>${m.sub}</small></span></button>`).join('')}
        <div class="hs-seg hs-modes" role="group" aria-label="Mode">${MODES.map(([id, n]) => `<button type="button" data-mode-id="${id}">${n}</button>`).join('')}</div>
        <p></p></div>
    </section>
    <section data-v="loadouts">${head('Loadout for your next life')}<div class="hs-cards" data-k="cards"></div></section>
    <section data-v="weapon">
      <div class="hs-stats"><h1 data-k="wName" class="nx-ar-skip"></h1><small data-k="wClass"></small>
        <div class="hs-seg hs-kits" role="group" aria-label="Loadout"><span>Loadout</span>${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="hs-n" data-lo="${n - 1}">${n}</button>`).join('')}</div>${more('upgrades', 'Upgrades')}</div>
      <div class="hs-kit"><dl data-k="wStats"></dl><button type="button" class="hs-btn gold" data-gs="build">Edit weapon</button></div>
      <div class="hs-pick"><div class="hs-classes">${CLASSES.map(([id, n]) => `<button type="button" data-class="${id}">${n}</button>`).join('')}${parts()}</div><div class="hs-strip" data-k="strip"></div></div>
    </section>
    <section data-v="operator">${parts('on')}
      <div class="hs-op"><h1 class="nx-ar-skip" data-k="opName">Onyx</h1><p data-k="opText"></p><span class="g">${I('check')}<span>Selected</span></span></div>
      <div class="hs-ops">${OPS.map(([id, n]) => `<button type="button" data-op="${id}" aria-label="${n}" style="background-image:url(assets/ui/hof152/portrait-${id === 'shadow' ? '0' : id}.jpg)">${I('lock')}</button>`).join('')}${[1, 2, 3].map((i) => `<button type="button" disabled aria-label="Locked" style="background-image:url(assets/ui/hof152/portrait-${i}.jpg)">${I('lock')}</button>`).join('')}</div>
    </section>
    <section data-v="career">${pair('career', CAREER)}<div class="hs-page hs-career">
      <div><div class="hs-id"><i style="background-image:url(assets/ui/hof152/portrait-0.jpg)"></i><span><h1><bdi data-k="cName"></bdi></h1><small data-k="cLevel"></small></span></div>
        <span class="hs-bar"><i data-k="xpBar"></i></span><small data-k="xpText"></small>
        <div class="hs-nums">${[['cMatches', 'Matches'], ['cWins', 'Wins'], ['cKills', 'Kills'], ['cRate', 'Win rate']].map(([key, n]) => `<div><b data-k="${key}">0</b><small>${n}</small></div>`).join('')}</div></div>
      <div><h2>Challenges</h2><div data-k="goals"></div></div>
    </div></section>
    <section data-v="store">${more('redeem', 'Redeem a code')}<div class="hs-page" data-k="store"></div></section>
    <section data-v="upgrades">${head('Upgrades')}<div class="hs-page" data-k="upgrades"></div></section>
    <section data-v="redeem">${head('Redeem a code')}<div class="hs-page" data-k="redeem"></div></section>
    <section data-v="friends"><div class="hs-page hs-friends" data-k="friends"></div></section>
    <section data-v="board">${pair('board', CAREER)}<div class="hs-page hs-board" data-k="board"></div></section>
    <section data-v="settings">${head('Settings', '<button type="button" class="hs-btn gold hs-apply" data-apply hidden>Apply</button>')}<div class="hs-page hs-set" data-k="set"></div></section>`;
  }

  /* ------------------------------------------------------------ screens */
  function show(v) {
    if (view !== v && view !== 'settings') before = view;
    view = v;
    const tab = $(`header nav [data-tab="${TAB[v]}"]`);
    // During a match only Settings and the loadouts open, over the pause menu: the game's tabs are left alone.
    if (!playing() && tab && !tab.classList.contains('active')) { mine = true; try { tab.click(); } finally { mine = false; } }
    document.body.dataset.hs = v;
    for (const s of root.querySelectorAll('section')) s.hidden = s.dataset.v !== v;
    const top = { operator: 'weapon', upgrades: 'weapon', redeem: 'store', board: 'career' }[v] || v;
    for (const b of root.querySelectorAll('.hs-tab')) { const on = b.dataset.go === top; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }
    if (v === 'settings') buildSettings();
    if (v === 'weapon') showClass();
    if (v === 'friends') window.hofFriends?.page(k('friends'));
    if (v === 'board') window.hofBoard?.page(k('board'));
    refresh();
  }
  const showClass = () => { const w = weapons.find((x) => x.id === el('weapon')?.value); if (w) cls = classOf(w); drawStrip(true); };
  function back() {
    if (view === 'settings') { show(before === 'map' ? 'play' : before); return true; }
    if (playing()) { show('play'); return true; }
    if (!PARENT[view]) return false;
    show(PARENT[view]); return true;
  }

  function onClick(e) {
    // The gunsmith's own Back returns to the weapon screen it was opened from.
    if (view === 'gunsmith' && !playing() && e.target.closest?.('#armory [data-hof-back]')) { e.preventDefault(); e.stopPropagation(); back(); return; }
    const t = e.target.closest?.('#hs button, #pause [data-go]'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.lo) { useLoadout(+d.lo); if (playing()) back(); }
    else if (d.go) { show(d.go); if (d.page) openPage(d.page); }
    else if ('back' in d) back();
    else if (d.map) chooseMap(d.map);
    else if (d.modeId) chooseMode(d.modeId);
    else if (d.how) { how = d.how; store.set('hof.play', how); refresh(); }
    else if ('play' in d) play();
    else if (d.gs) { show('gunsmith'); $(`#armory [data-gs-tab="${d.gs}"]`)?.click(); }
    else if (d.slot) { window.hofGame?.editSlot(d.slot === '2' ? 'secondary' : 'primary'); show('weapon'); }
    else if (d.class) { cls = d.class; drawStrip(true); }
    else if (d.w) { if ('locked' in d) { el('hofWheel')?.querySelector(`[data-wheel="${Object.values(window.hofWallet?.WHEELS || {}).find((x) => x.weapon === d.w)?.id}"]`)?.click(); show('store'); } else change('weapon', d.w); refresh(); }
    else if (d.op) { if ('locked' in d) { el('hofWheel')?.querySelector(`[data-wheel="${d.op}"]`)?.click(); show('store'); } else { window.hofOperatorSkins?.set(d.op); refresh(); } }
    else if (d.page) openPage(d.page);
    else if ('apply' in d) apply();
  }
  let waiting = false; // Play was tapped while a new map or quality was still being built: the match starts as soon as it is ready
  function play() {
    const net = window.hofNet;
    if (how === 'bots' || !net) { if (window.hofRestarting) waiting = true; else el('deploy')?.click(); refresh(); return; }
    net.open('online', how === 'friends');
    if (how === 'online' && !net.session.client) net.find();
  }
  function change(id, value) {
    const s = el(id); if (!s) return;
    s.value = value;
    s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ----------------------------------------------------------- loadouts
   * Five saved kits. The game keeps them (hofGame.loadouts); here they are the numbers on the loadout page, cards over the
   * pause menu and a small row while you are down. Using one takes it at once in the menus, with the next life in a match. */
  const CLASS = { ...Object.fromEntries(CLASSES), ar: 'Rifle' };
  const kits = () => window.hofGame?.loadouts?.();
  const kitClass = (L) => CLASS[classOf(L.primary)];
  function useLoadout(i) { window.hofGame?.useLoadout(i); if (view === 'weapon') showClass(); refresh(); drawDown(); const r = $('#pause .hs-kitrow'); if (r) r.outerHTML = kitRow(); }
  function drawLoadouts() {
    const L = kits(), host = k('cards'); if (!L) return;
    const sig = JSON.stringify(L); if (host.dataset.sig === sig) return; host.dataset.sig = sig;
    const gun = (g, c) => `<img class="${c}" src="${icon(g.id)}" alt=""><b class="nx-ar-skip">${nice(g.name)}</b><small>${g.camo?.thumb && g.camo.id !== 'original' ? `<i style="background-image:url(${g.camo.thumb})"></i><span class="nx-ar-skip">${nice(g.camo.name)}</span>` : ''}${g.parts ? `<span class="hs-n">${g.parts}/5</span>` : ''}</small>`;
    host.innerHTML = L.list.map((x, i) => `<div class="${i === L.at ? 'on' : ''}"><button type="button" data-lo="${i}" aria-pressed="${i === L.at}"><span class="hs-cap"><b class="hs-n">${i + 1}</b><span>${kitClass(x)}</span>${i === L.at ? I('check') : ''}</span>${gun(x.primary, 'flip')}${gun(x.secondary, 'flip s')}</button></div>`).join('');
  }
  // Down: the row over the death camera. Tap, or press its number.
  let down;
  function drawDown() {
    if (!document.body.classList.contains('hof-dead')) return;
    const L = kits(); if (!L) return;
    down.innerHTML = L.list.map((x, i) => `<button type="button" data-n="${i}" class="${i === L.at ? 'on' : ''}" aria-pressed="${i === L.at}"><b>${i + 1}</b><img class="flip" src="${icon(x.primary.id)}" alt="${nice(x.primary.name)}"></button>`).join('');
  }
  function buildDown() {
    down = document.createElement('div'); down.id = 'hsDown'; down.setAttribute('role', 'group'); down.setAttribute('aria-label', 'Choose a loadout'); document.body.append(down);
    down.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); e.preventDefault(); e.stopPropagation(); if (b) useLoadout(+b.dataset.n); });
    window.addEventListener('keydown', (e) => { const n = /^Digit([1-5])$/.exec(e.code); if (n && !e.repeat && document.body.classList.contains('hof-dead') && el('pause').hidden) useLoadout(n[1] - 1); });
    let was = false;
    new MutationObserver(() => { const on = document.body.classList.contains('hof-dead'); if (on !== was) { was = on; drawDown(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* ------------------------------------------------------------ weapons */
  function drawStrip(reveal) {
    const now = el('weapon')?.value, opts = new Map([...(el('weapon')?.options || [])].map((o) => [o.value, o.disabled]));
    for (const b of root.querySelectorAll('[data-class]')) b.classList.toggle('on', b.dataset.class === cls);
    const list = weapons.filter((w) => classOf(w) === cls && opts.has(w.id)), strip = k('strip');
    const sig = cls + now + list.map((w) => w.id + opts.get(w.id)).join();
    if (strip.dataset.sig !== sig) {
      strip.dataset.sig = sig;
      strip.innerHTML = list.map((w) => `<button type="button" data-w="${w.id}" class="${w.id === now ? 'on' : ''}" aria-pressed="${w.id === now}"${opts.get(w.id) ? ' data-locked' : ''}><img src="${icon(w.id)}" alt=""><span class="nx-ar-skip">${opts.get(w.id) ? I('lock') : ''}${nice(w.name)}</span></button>`).join('');
    }
    if (reveal) strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function drawWeapon() {
    const w = weapons.find((x) => x.id === el('weapon')?.value); if (!w) return;
    const name = nice(w.name);
    setText(k('gunName'), name); setText(k('wName'), name);
    // The match takes both guns of the loadout; the lobby names the first and the other one under it.
    const lo = window.hofGame?.ready && hofGame.loadout(), second = lo && hofGame.slot() === 'secondary', other = lo && weapons.find((x) => x.id === (second ? lo.weapon : lo.side));
    if (other) setText(k('side'), nice(other.name));
    const kit = (kits()?.at ?? 0) + 1;
    setText(k('lobbyKit'), String(kit));
    if (view !== 'weapon') return;
    say(k('wClass'), CLASS[classOf(w)]);
    if (lo) for (const b of root.querySelectorAll('[data-v=weapon] [data-slot]')) { const on = (b.dataset.slot === '2') === second; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    for (const b of root.querySelectorAll('.hs-kits [data-lo]')) { const on = +b.dataset.lo === kit - 1; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    const dl = k('wStats');
    if (dl.dataset.w !== w.id) { dl.dataset.w = w.id; dl.innerHTML = [['Damage', 'dmg'], ['Range', 'rng'], ['Fire rate', 'rpm'], ['Control', 'ctrl']].map(([n, s]) => `<dt>${n}</dt><dd class="hs-bar"><i style="width:${w.st?.[s] || 0}%"></i></dd>`).join(''); }
    drawStrip(false);
  }

  /* ------------------------------------------------------------- career */
  const GOAL = { matches: (n) => `Play ${n} matches`, kills: (n) => `Get ${n} kills`, wins: (n) => `Win ${n} matches` };
  const xpTotal = () => { try { return Math.max(0, Math.floor(Number(JSON.parse(localStorage.getItem('aegis2.local.player-profile.v1')).totalXP) || 0)); } catch { return 0; } };
  const level = () => Number((txt('#lobbyPlayerLevel').match(/\d+/) || [1])[0]);
  function drawOperator() {
    const now = window.hofOperatorSkins?.get() || 'shadow', [, name, text] = OPS.find((o) => o[0] === now) || OPS[0];
    setText(k('opName'), name); say(k('opText'), text);
    for (const b of root.querySelectorAll('[data-op]')) { const id = b.dataset.op, on = id === now; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const locked = id !== 'shadow' && !window.hofWallet?.owns('o:' + id); b.toggleAttribute('data-locked', locked); b.hidden = locked && !window.hofWinter?.(); }   // its pack is sold until the event ends
  }

  function drawCareer() {
    const xp = xpTotal() % 1000, n = level();
    setText(k('cName'), k('name').textContent); setText(k('cLevel'), `Level ${n}`);
    setText(k('xpText'), `${xp} of 1,000 XP to level ${n + 1}`); k('xpBar').style.width = xp / 10 + '%';
    for (const [key, id] of [['cMatches', 'barracksMatches'], ['cWins', 'barracksWins'], ['cKills', 'barracksKills'], ['cRate', 'hubWinRate']]) setText(k(key), txt('#' + id));
    const goals = $$('#challenges .objective-card').map((c) => { const p = c.querySelector('progress'); return { id: c.dataset.objective, v: p.value, max: p.max }; });
    const sig = JSON.stringify(goals), host = k('goals');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    host.innerHTML = goals.map((g) => `<div class="hs-goal"><b>${GOAL[g.id](g.max)}</b><span class="hs-n">${g.v >= g.max ? I('check') : `${g.v} / ${g.max}`}</span><span class="hs-bar"><i style="width:${Math.min(100, g.v / g.max * 100)}%"></i></span></div>`).join('');
  }

  /* ----------------------------------------------------------- settings
   * The game's own inputs are moved into these rows, so their ids, listeners and saved values stay as they were. */
  const sync = [];
  let draft = '';   // quality waits for Apply because the game starts again with it
  function row(title, control, sub = '', c = '') {
    if (!control) return '';
    const r = document.createElement('div'); r.className = 'hs-row ' + c;
    r.innerHTML = `<span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>`;
    r.append(control); return r;
  }
  function seg(id, names, pick) {
    const s = el(id); if (!s) return null;
    const d = document.createElement('div'); d.className = 'hs-seg'; d.setAttribute('role', 'group');
    d.innerHTML = (Array.isArray(names) ? names : Object.entries(names)).map(([v, n]) => `<button type="button" data-val="${v}">${n}</button>`).join('');
    const paint = () => { const v = (id === 'quality' && draft) || s.value; for (const b of d.children) { const on = b.dataset.val === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (pick) pick(b.dataset.val); else change(id, b.dataset.val); paint(); refresh(); });
    s.addEventListener('change', paint); sync.push(paint);
    return d;
  }
  const OFF_ON = { off: 'Off', on: 'On' };
  function slide(id, format) {
    const s = el(id); if (!s) return null;
    const d = document.createElement('div'), out = document.createElement('b'); d.className = 'hs-slide'; out.className = 'hs-n';
    const paint = () => { s.style.setProperty('--p', (s.value - s.min) / (s.max - s.min) * 100 + '%'); out.textContent = format(Number(s.value)); };
    s.addEventListener('input', paint); s.addEventListener('change', paint); sync.push(paint);
    d.append(s, out); return d;
  }
  const pct = (v) => Math.round(v * 100) + '%', times = (v) => v.toFixed(1);
  function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'hs-btn'; b.textContent = text; b.addEventListener('click', fn); return b; }
  function buildSettings() {
    const host = k('set');
    if (!host.firstChild) {
      const adv = document.createElement('details'); adv.className = 'hs-adv hs-lobby';
      adv.innerHTML = `<summary><span><b>Advanced settings</b><small>Resolution, sharpening, motion blur, bloom</small></span>${I('chev', 'flip')}</summary>`;
      const full = el('fullscreen'); if (full) { full.className = 'hs-btn'; full.textContent = 'Full screen'; }
      const safe = button('Safe graphics', () => { const u = new URL(location.href); u.searchParams.set('safe', '1'); location.href = u.href; });
      adv.append(...[
        row('Resolution', el('gfxResolution')), row('Upscaling (FSR)', el('gfxFSR')), row('FSR sharpness', slide('gfxSharpness', pct)),
        row('Motion blur', seg('gfxBlur', OFF_ON)), row('Bloom', seg('gfxBloom', { auto: 'Auto', ...OFF_ON })),
        row('Display', full), row('Screen stays black or flickers?', safe), row('Start over', button('Reset graphics', () => { draft = ''; el('gfxReset')?.click(); sync.forEach((f) => f()); refresh(); })),
      ].filter(Boolean));
      const keys = el('controlHelp'); if (keys) keys.classList.add('hs-keys');
      const lang = seg('uiLanguage', { en: 'English', ar: 'العربية' }), credits = document.createElement('div'), account = $('.settings-account');
      account.querySelector('.settings-section-head')?.after(nameForm());
      credits.append(...$$('.settings-credits > .settings-footnote, .settings-credits > .credits-list'));
      const pages = [
        ['graphics', 'Graphics', [
          row('Quality', seg('quality', { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', epic: 'Epic' }, (v) => { draft = v; }), '', 'hs-lobby wide'),
          row('Frame rate', seg('fpsTarget', [['auto', 'Auto'], ['60', '60'], ['120', '120'], ...(document.documentElement.classList.contains('hof-touch') ? [] : [['144', '144']])])),
          row('Data saver', seg('saver', OFF_ON, (v) => { draft = ''; change('saver', v); }), 'Steady 30 frames, light files, less heat and battery'),
          row('Field of view', slide('playerFov', (v) => String(v))), row('Zoom while aiming', seg('adsFovMode', { affected: 'Follow FOV', independent: 'Fixed' })), row('Bullet trails', seg('tracers', { full: 'Full', plain: 'Plain', off: 'Hidden' })),
          row('Colours', seg('gfxMood', { cinematic: 'Cinematic', vivid: 'Vivid', natural: 'Natural' })), row('Vibrance', slide('gfxVibrance', pct), 'Brings pale colours to life'), adv]],
        ['controls', 'Controls', [
          row('Look sensitivity', slide('sens', times)), row('Aiming sensitivity', slide('adsSens', times)), row('Aim assist', seg('aimAssist', OFF_ON)),
          ...(document.documentElement.classList.contains('hof-touch') ? [row('Gyroscope', seg('gyro', { off: 'Off', ads: 'While aiming', on: 'Always' }), 'Turn the phone to aim', 'hs-gyro'), row('Gyroscope sensitivity', slide('gyroSens', times)), row('Fire button that also aims', seg('fireAim', [['off', 'Neither'], ['right', 'Right'], ['left', 'Left'], ['on', 'Both']]), 'It aims and shoots, the other one only shoots. Snipers shoot when you let go')] : []),
          row('Invert left and right', seg('invertX', OFF_ON)), row('Invert up and down', seg('invertY', OFF_ON)), row('Camera motion', seg('reducedMotion', { off: 'Full', on: 'Reduced' })), keys]],
        ['audio', 'Sound', [
          row('Volume', slide('volume', pct)), row('Combat', slide('audioCombat', pct)), row('Footsteps', slide('audioMovement', pct)), row('Weather and ambience', slide('audioAmbient', pct)), row('Hits and menus', slide('audioUI', pct)),
          row('Music', seg('musicOn', OFF_ON)), row('Music volume', slide('audioMusic', pct))]],
        ['interface', 'Language & HUD', [
          row('Language', lang), row('FPS and ping bar', seg('hudStats', OFF_ON)), row('HUD layout', button('Move or hide buttons', () => window.hofHudLayout?.open())), row('Tips for new players', button('Show tips again', () => { if (playing()) back(); window.hofTips?.again(); })),
          row('Button size', slide('controlSize', pct)), row('Button opacity', slide('controlOpacity', pct))]],
        ['account', 'Account', [account]], ['credits', 'Credits', [credits]],
      ];
      el('gyro').addEventListener('refused', () => { const t = root.querySelector('.hs-gyro small'); if (t) t.textContent = 'Not allowed: turn on motion access for this site in the browser settings'; });
      host.innerHTML = `<div class="hs-pages" role="group" aria-label="Settings">${pages.map(([id, n]) => `<button type="button" data-page="${id}">${n}</button>`).join('')}</div>`;
      for (const [id, , rows] of pages) { const p = document.createElement('div'); p.className = 'hs-body'; p.dataset.body = id; p.append(...rows.filter(Boolean)); host.append(p); }
      openPage('graphics');
    }
    draft = ''; sync.forEach((f) => f());
  }
  // The player's name, once in seven days (hofGame.rename).
  function nameForm() {
    const f = document.createElement('form'); f.className = 'cloud-form hs-name'; f.noValidate = true;
    f.innerHTML = '<label for="hsName">Player name</label><div class="cloud-row"><input id="hsName" class="nx-ar-skip" maxlength="16" autocomplete="nickname" autocapitalize="characters" spellcheck="false" enterkeyhint="done" dir="auto" aria-describedby="hsNameNote"><button type="submit">Change name</button></div><p id="hsNameNote" role="status"></p>';
    const input = f.querySelector('input'), go = f.querySelector('button'), note = f.querySelector('p');
    const show = (text) => {
      const ms = window.hofGame?.nameWait?.() || 0, days = Math.ceil(ms / 864e5);
      input.disabled = go.disabled = ms > 0; if (!text || ms) input.value = window.hofGame?.name?.() || '';
      note.textContent = text || (!ms ? 'You can change it once a week' : days > 1 ? `You can change it again in ${days} days` : 'You can change it again in less than a day');
    };
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      show({ ok: 'Name changed. The next change is in a week', short: 'Use 3 to 16 letters or numbers', same: 'This is already your name' }[window.hofGame?.rename?.(input.value)]);
    });
    sync.push(() => show()); return f;
  }
  function openPage(id) {
    for (const b of root.querySelectorAll('[data-page]')) { const on = b.dataset.page === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    for (const p of root.querySelectorAll('[data-body]')) p.hidden = p.dataset.body !== id;
  }
  const dirty = () => (draft && draft !== el('quality').value) || el('gfxDirty')?.hidden === false;
  function apply() {
    // Outside a match the game saves a new quality and starts again by itself.
    if (draft && draft !== el('quality').value) change('quality', draft); else el('gfxApply')?.click();
  }

  /* ----------------------------------------------- pause and match result */
  function kitRow() {
    const L = kits(), x = L?.list[L.at]; if (!x || window.hofGame.match().mode === 'gungame') return '';
    return `<button type="button" class="hs-kitrow" data-go="loadouts"><b>${L.at + 1}</b><img class="flip" src="${icon(x.primary.id)}" alt=""><span>${L.next ? 'Next life' : 'Loadout'}</span>${I('chev', 'flip')}</button>`;
  }
  function buildPause() {
    const p = el('pause'), exit = el('exit'); if (!p || !exit) return;
    const left = document.createElement('div'), right = document.createElement('div');
    left.className = 'hs-pl'; right.className = 'hs-pr';
    const again = button('Play again', () => { exit.click(); el('deploy')?.click(); }), settings = button('Settings', () => show('settings'));
    again.id = 'pauseAgain'; again.className = 'primary'; settings.id = 'pauseSettings';
    left.append(el('pauseTitle'), el('summary'), el('resume'), again, settings, exit);
    p.append(left, right);
    const draw = new MutationObserver(() => {
      if (p.hidden) return;
      const m = window.hofGame?.match?.() || {}, title = el('pauseTitle').textContent.toUpperCase();
      // Shown again with its Arabic title still in place: same screen as before.
      const mode = m.over ? 'end' : !/[A-Z]/.test(title) ? p.dataset.m : title === 'PAUSED' ? 'pause' : 'start';
      p.dataset.m = mode; p.dataset.win = m.blue > m.red;
      for (const id of ['pauseTitle', 'resume']) { const t = el(id).textContent; const c = t.charAt(0) + t.slice(1).toLowerCase(); if (c !== t) el(id).textContent = c; }
      again.hidden = mode !== 'end' || !!m.online; settings.hidden = mode === 'end';
      exit.textContent = mode === 'end' ? 'Lobby' : 'Leave match';
      const line = (n, v) => `<div class="hs-line"><span>${n}</span><b>${v}</b></div>`, score = `<div class="hs-score"><b>${m.blue || 0}</b><i>${mode === 'end' ? ':' : txt('#timer')}</i><b>${m.red || 0}</b></div>`;
      if (mode === 'end') {
        const xp = xpTotal() % 1000, won = Math.min(xp, m.xp || 0);
        el('summary').textContent = m.prize || (m.online ? 'The room opens again in a few seconds.' : '');
        right.innerHTML = `${score}<div class="hs-xp"><b>Level ${level()}</b><b class="g">+${m.xp || 0} XP</b></div><span class="hs-bar"><i style="width:${(xp - won) / 10}%"></i><i style="width:${won / 10}%"></i></span>${line('Kills', m.kills)}${line('Deaths', m.deaths)}${line('Best streak', m.streak || 0)}${line('Coins', `${COIN} ${m.coins}`)}`;
      } else {
        if (mode === 'pause') el('summary').textContent = '';
        right.innerHTML = `${score}<p><span>${MAPS.find((x) => x.id === window.hofGame?.map?.())?.name || MAP.name}</span> · <span>${window.hofModeName(m.mode)}</span></p>${line('Kills', m.kills || 0)}${line('Deaths', m.deaths || 0)}${line('Headshots', m.heads || 0)}${line('Best streak', m.streak || 0)}${kitRow()}`;
      }
    });
    draw.observe(p, { attributes: true, attributeFilter: ['hidden'] });
    // An online match can end while the pause menu is already open: only the title changes then.
    draw.observe(el('pauseTitle'), { childList: true });
  }

  /* ------------------------------------------------------------- refresh */
  function refresh() {
    const inMatch = playing(), hp = Number(el('health')?.textContent);
    document.body.classList.toggle('hof25-lowhp', inMatch && hp > 0 && hp <= 35);
    root.classList.toggle('in-match', inMatch);
    if (view === 'loadouts') drawLoadouts();
    if (view === 'settings') k('set').parentNode.querySelector('[data-apply]').hidden = inMatch || !dirty();
    if (inMatch) return;
    setText(k('name'), txt('#lobbyPlayerName').replace(/^DAGGER-9$/i, '') || 'Player');
    setText(k('lv'), String(level()));
    drawWeapon();
    if (view === 'career') drawCareer();
    if (view === 'operator') drawOperator();
    if (view !== 'play') return;
    for (const b of root.querySelectorAll('[data-how]')) { const on = b.dataset.how === how; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    const d = el('deploy'), b = $('[data-play]', root);
    if (!window.hofRestarting && waiting) { waiting = false; play(); return; }
    b.disabled = !d || (window.hofRestarting ? waiting : d.disabled);
    setText(k('msg'), document.body.classList.contains('deploy-failed') ? txt('#message') : '');
    const label = waiting ? 'Starting…' : b.disabled ? 'Loading…' : /TRY/.test(d.textContent) ? 'Try again' : 'Play';
    say(b, label);
  }

  function build() {
    if (!el('play') || el('hs')) return;
    document.body.classList.add('hof25');
    root = document.createElement('div'); root.id = 'hs'; root.innerHTML = markup();
    document.body.appendChild(root);
    for (const [id, page] of [['hofWheel', 'store'], ['hofUpgrades', 'upgrades'], ['hofRedeem', 'redeem']]) if (el(id)) k(page).append(el(id));
    trackViewport(); buildPause(); buildHud(); buildDown();
    document.addEventListener('click', onClick, true);
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || (playing() && !['settings', 'loadouts'].includes(document.body.dataset.hs)) || $('#hofNet:not([hidden])')) return;
      if (back()) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    // Other parts of the game open pages through the same tabs (for example "Equip now" after a wheel prize).
    for (const b of $$('header nav button[data-tab]')) b.addEventListener('click', () => { if (!mine && SCREEN[b.dataset.tab]) show(SCREEN[b.dataset.tab]); });
    window.addEventListener('aegis:settings-loaded', () => { draft = ''; drawMap(); drawMode(); sync.forEach((f) => f()); });
    fetch('src/catalog.json?v=441').then((r) => r.json()).then((c) => { weapons = c.WEAPONS || []; refresh(); }).catch(() => {});
    drawMap(); drawMode(); show('play');
    setInterval(refresh, 700);
    new MutationObserver(refresh).observe(el('lobbyPlayerName'), { childList: true }); // a new name shows at once, not at the next tick
  }

  function buildHud() {
    // Desktop: key hints under the ammo counter.
    const wep = $('#hud .bottom > div:last-child');
    if (wep) {
      const d = document.createElement('div'); d.className = 'h25-keys'; d.setAttribute('aria-hidden', 'true');
      d.innerHTML = '<span><kbd>Q</kbd><kbd>E</kbd>Peek</span><span><kbd>X</kbd>Switch</span><span><kbd>G</kbd>Grenade</span><span id="shellKey" hidden><kbd>T</kbd>Shells <b id="shellKeyLeft">5</b></span><span><kbd>R</kbd>Reload</span><span><kbd>C</kbd>Crouch</span><span><kbd>I</kbd>Inspect</span><span><kbd>M</kbd>Map</span>';
      wep.appendChild(d);
    }
    // Touch: a second fire button for the left thumb (the runtime knows both by their id).
    const tc = el('touchControls'); if (!tc) return;
    const f = document.createElement('button');
    f.id = 'h25FireL'; f.type = 'button'; f.setAttribute('aria-label', 'Fire (left thumb)');
    f.innerHTML = I('cross');
    f.addEventListener('pointerdown', () => f.classList.add('active'));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) f.addEventListener(n, () => f.classList.remove('active'));
    tc.appendChild(f);
  }

  // Size the layer to the area the browser actually shows (toolbars can cover part of the window).
  function trackViewport() {
    const vv = window.visualViewport, st = document.documentElement.style;
    const apply = () => {
      const h = Math.round(vv ? vv.height : window.innerHeight) + 'px', t = Math.round(vv ? vv.offsetTop : 0) + 'px';
      if (st.getPropertyValue('--h25-vvh') !== h) st.setProperty('--h25-vvh', h);
      if (st.getPropertyValue('--h25-vvt') !== t) st.setProperty('--h25-vvt', t);
    };
    apply();
    (vv || window).addEventListener('resize', apply);
    if (vv) vv.addEventListener('scroll', apply);
    window.addEventListener('orientationchange', () => setTimeout(apply, 250));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();
