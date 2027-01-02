/* HOF HUD layout 1.0
 *
 * 1. Layout editor: every touch button, the move stick, the minimap, the stats bar and the kill feed can be dragged anywhere and
 *    resized, or hidden and shown again. Opened from Settings > Interface or the pause menu. Saved per device in localStorage (hof.hud.v1) as the
 *    element's centre in viewport fractions plus a scale, so a layout survives rotation and other screen sizes.
 * 2. Stats bar: a small black bar, top centre by default, with frames per second and, in online rooms, the ping.
 */
(function () {
  'use strict';
  const KEY = 'hof.hud.v1';
  const ITEMS = [
    ['movePad', 'Move stick', true], ['touchFire', 'Fire', true], ['h25FireL', 'Left fire', true], ['touchAim', 'Aim', true], ['touchReload', 'Reload', true], ['touchSwap', 'Switch weapon', true], ['touchNade', 'Grenade', true], ['touchShell', 'Shotgun shell', true], ['supports357', 'Air support', true],
    ['touchJump', 'Jump', true], ['touchCrouch', 'Crouch', true], ['touchSprint', 'Sprint', true], ['touchPeekL', 'Peek left', true], ['touchPeekR', 'Peek right', true], ['touchInspect', 'Inspect', true], ['airRoll', 'Barrel roll', true], ['airLoop', 'Loop', true], ['airTurn', 'Turn back', true],
    ['touchPause', 'Pause', true], ['map', 'Map', false], ['hofStats', 'Stats', false], ['feed', 'Kill feed', false],
  ];
  const ICON = 'assets/ui/weapon_icons400/ak47.png';
  const MIN_SCALE = 0.6, MAX_SCALE = 1.6;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (id) => (id === 'map' ? document.querySelector('#hud .tactical-map-shell') : document.getElementById(id));

  // ---------------------------------------------------------------- storage
  function read() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; }
  }
  let state = read();
  if (!state.items || typeof state.items !== 'object') state.items = {};
  if (typeof state.stats !== 'boolean') state.stats = true;
  if (!state.off || typeof state.off !== 'object') state.off = {};
  // The stats bar keeps its own On / Off setting.
  const isOff = (id) => (id === 'hofStats' ? !state.stats : state.off[id] === true);
  // The move stick, the pause button and the last fire button stay: without them a phone cannot play or get back here.
  const FIRE = { touchFire: 'h25FireL', h25FireL: 'touchFire' };
  const canHide = (id) => id !== 'movePad' && id !== 'touchPause' && !(FIRE[id] && (isOff(FIRE[id]) || !$(FIRE[id])));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* private mode */ } };

  // ---------------------------------------------------------------- layout
  const PROPS = ['left', 'top', 'right', 'bottom', 'scale', 'transform'];
  function clear(el) { for (const p of PROPS) el.style.removeProperty(p); }
  // The kill feed grows and shrinks with every line, so it hangs from its top corner on the side of the screen it is on.
  // Its place goes through CSS variables: the final-kill film has its own place for it.
  function placeFeed(el, it) {
    el.classList.toggle('hof-moved', !!it); el.classList.toggle('hof-left', !!it?.l);
    if (!it) return;
    const pr = (el.offsetParent || document.body).getBoundingClientRect(), s = clamp(Number(it.s) || 1, MIN_SCALE, MAX_SCALE), w = el.offsetWidth * s, h = el.offsetHeight * s;
    const x = it.l ? clamp(it.x * innerWidth, 0, innerWidth - w) : clamp(it.x * innerWidth, w, innerWidth);
    el.style.setProperty('--feed-x', Math.round(it.l ? x - pr.left : pr.right - x) + 'px');
    el.style.setProperty('--feed-y', Math.round(clamp(it.y * innerHeight, 0, innerHeight - h) - pr.top) + 'px');
    el.style.setProperty('--feed-s', String(s));
  }
  function place(id) {
    const el = $(id); if (!el) return;
    if (id !== 'hofStats') {
      if (isOff(id) && !editing) { el.style.setProperty('display', 'none', 'important'); return; }
      el.style.removeProperty('display');
    }
    el.classList.toggle('hof-edit-off', editing && isOff(id));
    const it = state.items[id];
    if (id === 'feed') { placeFeed(el, it); return; }
    if (!it) { clear(el); if (id === 'hofStats') defaultStats(el); return; }
    const parent = el.offsetParent || document.body, pr = parent.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = innerHeight;
    const s = clamp(Number(it.s) || 1, MIN_SCALE, MAX_SCALE);
    // Keep the scaled box on screen.
    const hw = (w * s) / 2, hh = (h * s) / 2;
    const cx = clamp(it.x * W, hw, W - hw), cy = clamp(it.y * H, hh, H - hh);
    el.style.setProperty('left', Math.round(cx - w / 2 - pr.left) + 'px', 'important');
    el.style.setProperty('top', Math.round(cy - h / 2 - pr.top) + 'px', 'important');
    el.style.setProperty('right', 'auto', 'important');
    el.style.setProperty('bottom', 'auto', 'important');
    el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('scale', String(s), 'important');
  }
  // Stats bar with no saved place: centred under the score, or at the top edge if there is no score.
  function defaultStats(el) {
    const score = document.querySelector('#hud .score'), r = score && score.offsetParent ? score.getBoundingClientRect() : null;
    el.style.setProperty('left', '50%');
    el.style.setProperty('transform', 'translateX(-50%)');
    el.style.setProperty('top', (r && r.height ? Math.round(r.bottom + 4) : 4) + 'px');
  }
  function applyAll() { for (const [id] of ITEMS) place(id); }

  // ---------------------------------------------------------------- stats bar
  let bar = null, frames = 0, last = performance.now(), fps = 0;
  function buildBar() {
    if (bar) return bar;
    const hud = document.getElementById('hud'); if (!hud) return null;
    bar = document.createElement('div');
    bar.id = 'hofStats';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<span class="hs-fps"><b>--</b> FPS</span><span class="hs-ping" hidden><i></i><b>--</b> MS</span>';
    hud.appendChild(bar);
    return bar;
  }
  function pingText() {
    const s = window.hofNet && window.hofNet.session;
    if (!s || (!s.host && !s.client) || !document.body.classList.contains('net-playing')) return null;
    if (s.host && s.via === 'wifi') return { text: 'HOST', ms: 0 };
    const rtt = s.client && s.client.rtt;
    return Number.isFinite(rtt) ? { text: String(Math.round(rtt)), ms: rtt } : { text: '--', ms: 0 };
  }
  function tickBar() {
    const now = performance.now(), dt = now - last;
    if (dt >= 500) { const drawn = window.hofFrames || 0; /* pictures the game drew, not the browser's ticks */ fps = ((drawn - frames) * 1000) / dt; frames = drawn; last = now; }
    const b = buildBar(); if (!b) return;
    const hud = document.getElementById('hud');
    const show = state.stats && hud && !hud.hidden;
    b.hidden = !show && !editing;
    if (b.hidden) return;
    if (!state.items.hofStats && !editing) defaultStats(b); // the score may have been away (a film) when the bar was placed
    b.querySelector('.hs-fps b').textContent = fps ? String(Math.round(fps)) : '--';
    const p = pingText(), ping = b.querySelector('.hs-ping');
    ping.hidden = !p && !editing;
    if (p) {
      ping.querySelector('b').textContent = p.text;
      ping.lastChild.textContent = p.text === 'HOST' ? '' : ' MS';
      ping.dataset.q = p.ms > 150 ? 'bad' : p.ms > 80 ? 'mid' : 'good';
    }
  }

  // ---------------------------------------------------------------- editor
  let editing = false, editRoot = null, selected = null, drag = null, restore = [], addedClasses = [], pauseState = [];
  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  function targets() {
    const touch = document.documentElement.classList.contains('hof-touch');
    return ITEMS.filter(([, , isTouch]) => touch || !isTouch).map(([id, label]) => ({ id, label, el: $(id) })).filter((t) => t.el);
  }
  function hit(x, y) {
    let best = null, area = Infinity;
    for (const t of targets()) {
      if (!visible(t.el)) continue;
      const r = t.el.getBoundingClientRect(), pad = 6;
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad && r.width * r.height < area) { best = t; area = r.width * r.height; }
    }
    return best;
  }
  function select(t) {
    selected = t;
    for (const x of targets()) x.el.classList.toggle('hof-edit-sel', !!t && x.id === t.id);
    const name = editRoot.querySelector('[data-he-name]'), range = editRoot.querySelector('[data-he-size]'), val = editRoot.querySelector('[data-he-val]');
    name.textContent = t ? t.label : 'Pick a control';
    range.disabled = !t;
    const eye = editRoot.querySelector('[data-he="hide"]');
    eye.disabled = !t || (!isOff(t.id) && !canHide(t.id)); eye.textContent = t && isOff(t.id) ? 'Show' : 'Hide';
    const s = t ? Number(state.items[t.id]?.s) || 1 : 1;
    range.value = String(s);
    val.textContent = Math.round(s * 100) + '%';
  }
  // Save an element where it is now (centre in viewport fractions) with scale s.
  function capture(t, s) {
    const r = t.el.getBoundingClientRect();
    if (t.id === 'feed') {
      const l = r.left + r.width / 2 < innerWidth / 2;
      state.items.feed = { x: +((l ? r.left : r.right) / innerWidth).toFixed(4), y: +(r.top / innerHeight).toFixed(4), s: +clamp(s, MIN_SCALE, MAX_SCALE).toFixed(2), ...(l && { l }) };
      return;
    }
    state.items[t.id] = { x: +((r.left + r.width / 2) / innerWidth).toFixed(4), y: +((r.top + r.height / 2) / innerHeight).toFixed(4), s: +clamp(s, MIN_SCALE, MAX_SCALE).toFixed(2) };
  }
  function setStats(on) { state.stats = on; const sel = document.getElementById('hudStats'); if (sel) sel.value = on ? 'on' : 'off'; }
  function reset() { state.items = {}; state.off = {}; setStats(true); save(); applyAll(); }
  function toggle(t) {
    const off = !isOff(t.id); if (off && !canHide(t.id)) return;
    if (t.id === 'hofStats') setStats(!off);
    else if (off) state.off[t.id] = true; else delete state.off[t.id];
    save(); place(t.id); select(t);
  }
  const inToolbar = (e) => !!(editRoot && e.target && e.target.closest && e.target.closest('.he-bar'));
  function onDown(e) {
    if (!editing || inToolbar(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = hit(e.clientX, e.clientY);
    select(t);
    if (!t) return;
    if (!state.items[t.id]) capture(t, 1);
    const it = state.items[t.id];
    drag = { id: e.pointerId, t, dx: it.x * innerWidth - e.clientX, dy: it.y * innerHeight - e.clientY };
  }
  function onMove(e) {
    if (!editing || (!drag && inToolbar(e))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!drag || e.pointerId !== drag.id) return;
    const it = state.items[drag.t.id];
    it.x = +clamp((e.clientX + drag.dx) / innerWidth, 0, 1).toFixed(4);
    it.y = +clamp((e.clientY + drag.dy) / innerHeight, 0, 1).toFixed(4);
    place(drag.t.id);
  }
  function onUp(e) {
    if (!editing || (!drag && inToolbar(e))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (drag && e.pointerId === drag.id) { capture(drag.t, Number(state.items[drag.t.id].s) || 1); place(drag.t.id); save(); drag = null; }
  }
  function swallow(e) { if (editing && !inToolbar(e)) { e.stopImmediatePropagation(); if (e.cancelable && e.type !== 'touchstart') e.preventDefault(); } }

  function buildEditor() {
    if (editRoot) return editRoot;
    editRoot = document.createElement('div');
    editRoot.id = 'hofHudEdit';
    editRoot.innerHTML = '<div class="he-shade"></div><div class="he-bar" role="dialog" aria-label="HUD layout">'
      + '<div class="he-title"><b>HUD layout</b><small>Drag a button, or tap it</small></div>'
      + '<div class="he-size"><span data-he-name>Pick a control</span><input type="range" data-he-size min="' + MIN_SCALE + '" max="' + MAX_SCALE + '" step="0.05" value="1" aria-label="Control size" disabled><em data-he-val>100%</em><button type="button" data-he="hide" disabled>Hide</button></div>'
      + '<div class="he-acts"><button type="button" data-he="reset">Reset</button><button type="button" class="he-done" data-he="done">Done</button></div></div>';
    document.body.appendChild(editRoot);
    editRoot.querySelector('[data-he-size]').addEventListener('input', (e) => {
      if (!selected) return;
      const s = Number(e.target.value) || 1;
      if (!state.items[selected.id]) capture(selected, s);
      state.items[selected.id].s = +s.toFixed(2);
      editRoot.querySelector('[data-he-val]').textContent = Math.round(s * 100) + '%';
      place(selected.id); save();
    });
    // Toolbar input stays in the toolbar: the game must not read a tap on DONE as a tap to resume.
    for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup']) editRoot.addEventListener(type, (e) => e.stopPropagation());
    editRoot.addEventListener('click', (e) => {
      e.stopPropagation();
      const a = e.target.closest('[data-he]')?.dataset.he;
      if (a === 'done') close();
      else if (a === 'hide') { if (selected) toggle(selected); }
      else if (a === 'reset') { reset(); select(null); }
    });
    return editRoot;
  }

  // Two lines to see the size on: the feed is empty most of the time.
  function sampleFeed(on) {
    const feed = $('feed'); if (!feed) return;
    feed.querySelectorAll('.hof-sample').forEach((r) => r.remove());
    if (on) feed.insertAdjacentHTML('beforeend', [['blue', 'RAVEN', 'red', 'VIPER'], ['red', 'COBRA', 'blue', 'FALCON']].map(([a, k, b, v]) =>
      '<div class="kf-row hof-sample" data-team="' + a + '"><span class="kf-name kf-' + a + '">' + k + '</span><img class="kf-weapon" alt="" src="' + ICON + '"><span class="kf-name kf-' + b + '">' + v + '</span></div>').join(''));
  }

  function open() {
    if (editing) return;
    buildBar(); buildEditor(); sampleFeed(true);
    editing = true;
    // Show the HUD and the touch layer while editing, and remember what was hidden.
    restore = ['hud', 'touchControls', 'pause'].map((id) => { const el = document.getElementById(id); return el ? [el, el.hidden] : null; }).filter(Boolean);
    pauseState = restore.filter(([el]) => el.id === 'pause'); restore = restore.filter(([el]) => el.id !== 'pause');
    for (const [el] of restore) el.hidden = false;
    // Outside a match the HUD is laid out by the in-match rules, so the editor shows the real match positions.
    addedClasses = ['playing', document.documentElement.classList.contains('hof-touch') ? 'touch-playing' : ''].filter((c) => c && !document.body.classList.contains(c));
    document.body.classList.add('hof-hud-editing', ...addedClasses);
    editRoot.hidden = false;
    for (const t of targets()) t.el.classList.add('hof-edit-target');
    tickBar(); applyAll(); select(null);
  }
  function close() {
    if (!editing) return;
    editing = false; drag = null;
    for (const t of targets()) t.el.classList.remove('hof-edit-target', 'hof-edit-sel');
    for (const [el, was] of restore) el.hidden = was;
    restore = [];
    // A tap inside the editor can reach the game's resume handler; keep the pause menu as it was.
    for (const [el, was] of pauseState) el.hidden = was;
    pauseState = [];
    document.body.classList.remove('hof-hud-editing', ...addedClasses);
    addedClasses = [];
    editRoot.hidden = true;
    sampleFeed(false); save(); applyAll(); tickBar();
  }

  // ---------------------------------------------------------------- settings + pause entry points
  function mountSettings() {
    const page = document.querySelector('[data-setting-page="interface"] .settings-group');
    if (!page || page.querySelector('#hudStats')) return !!page;
    const opacity = document.getElementById('controlOpacity')?.closest('label');
    const stats = document.createElement('label');
    stats.innerHTML = 'FPS &amp; ping bar<select id="hudStats"><option value="on">On</option><option value="off">Off</option></select>';
    if (opacity) opacity.after(stats); else page.appendChild(stats);
    const sel = stats.querySelector('select');
    sel.value = state.stats ? 'on' : 'off';
    sel.addEventListener('change', () => { state.stats = sel.value === 'on'; save(); tickBar(); });
    return true;
  }
  function mountPause() {
    const pause = document.getElementById('pause'), exit = document.getElementById('exit');
    if (!pause || !exit || pause.querySelector('#pauseHudEdit')) return;
    const b = document.createElement('button');
    b.id = 'pauseHudEdit'; b.type = 'button'; b.textContent = 'Move or hide buttons';
    b.addEventListener('click', open);
    exit.before(b);
  }

  // ---------------------------------------------------------------- styles
  const css = `
  #hofStats{position:absolute;z-index:6;display:flex;gap:10px;align-items:center;padding:3px 10px;background:rgba(9,10,12,.72);border-radius:4px;font:600 12px/1.25 var(--nx-ui,"HOF Tactical",sans-serif);color:var(--nx-mute);pointer-events:none;white-space:nowrap}
  #hofStats[hidden]{display:none!important}
  #hofStats b{color:#f5f3ee;font-weight:700;font-variant-numeric:tabular-nums;margin-right:3px}
  #hofStats .hs-ping{display:flex;align-items:center;gap:5px;padding-left:10px;border-left:1px solid rgba(244,241,234,.16)}
  #hofStats .hs-ping[hidden]{display:none}
  #hofStats .hs-ping i{width:6px;height:6px;border-radius:50%;background:#6fd08c}
  #hofStats .hs-ping[data-q=mid] i{background:#d4af5f}#hofStats .hs-ping[data-q=bad] i{background:#e5675a}
  html body.hof25:not(.hof-film) #hud #feed.hof-moved{right:var(--feed-x)!important;left:auto!important;top:var(--feed-y)!important;scale:var(--feed-s);transform-origin:100% 0}
  html body.hof25:not(.hof-film) #hud #feed.hof-moved.hof-left{left:var(--feed-x)!important;right:auto!important;align-items:flex-start!important;transform-origin:0 0}
  body.hof-hud-editing #menu,body.hof-hud-editing header,body.hof-hud-editing #pause,body.hof-hud-editing #hs{visibility:hidden!important}
  body.hof-hud-editing #touchControls{display:block!important}
  body.hof-hud-editing #touchControls *{pointer-events:none!important}
  body.hof-hud-editing .hof-edit-target{outline:1px dashed rgba(240,211,143,.7)!important;outline-offset:3px;visibility:visible!important;opacity:1!important}
  body.hof-hud-editing .hof-edit-target[hidden]{display:block!important}
  body.hof-hud-editing .hof-edit-target.hof-edit-off{opacity:.28!important;filter:grayscale(1)}
  /* No air support buttons before the first match: their place, at its real size. */
  body.hof-hud-editing #supports357:empty{width:129px!important;height:39px!important}
  body.hof-hud-editing .hof-edit-sel{outline:2px solid var(--hs-gold)!important;box-shadow:0 0 0 6px rgba(240,211,143,.14)!important}
  #hofHudEdit[hidden]{display:none}
  #hofHudEdit .he-shade{position:fixed;inset:0;z-index:2;background:rgba(0,0,0,.55);background-image:linear-gradient(rgba(245,243,238,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(245,243,238,.05) 1px,transparent 1px);background-size:40px 40px}
  #hofHudEdit .he-bar{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147482000;display:flex;align-items:center;gap:18px;padding:10px 14px;background:rgba(14,15,17,.96);border-radius:6px;font-family:var(--nx-ui,"HOF Tactical",sans-serif);color:#f5f3ee;max-width:calc(100vw - 24px)}
  #hofHudEdit .he-title b{display:block;white-space:nowrap;font-size:18px;font-weight:600}
  #hofHudEdit .he-title small{display:block;margin-top:3px;font:400 13px var(--nx-copy,sans-serif);color:var(--nx-mute)}
  #hofHudEdit .he-size{display:flex;align-items:center;gap:10px}
  #hofHudEdit .he-size span{min-width:92px;font-size:16px;font-weight:600}
  #hofHudEdit .he-size input{width:150px;accent-color:#e6bc5c}
  #hofHudEdit .he-size em{font-style:normal;font-size:12px;color:var(--hs-gold);min-width:40px;font-variant-numeric:tabular-nums}
  #hofHudEdit .he-acts{display:flex;gap:8px}
  #hofHudEdit button{height:40px;padding:0 16px;border:0;border-radius:4px;background:rgba(245,243,238,.12);color:#f5f3ee;font:600 17px var(--nx-ui,"HOF Tactical",sans-serif);cursor:pointer}
  #hofHudEdit button:disabled{opacity:.4;cursor:default}
  #hofHudEdit button.he-done{background:var(--hs-gold);color:var(--hs-ink)}
  /* Phones: in the empty middle, clear of the kill feed, the score and every button. */
  @media (max-height:540px){#hofHudEdit .he-bar{bottom:auto;top:44%;transform:translate(-50%,-50%);width:336px;box-sizing:border-box;flex-wrap:wrap;justify-content:space-between;gap:6px 10px;padding:8px 12px}#hofHudEdit .he-size{order:-1;width:100%}#hofHudEdit .he-size input{flex:1;min-width:0}#hofHudEdit .he-title b{display:none}#hofHudEdit .he-title{flex:1}#hofHudEdit .he-title small{margin:0}}
  `;

  function boot() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, type === 'pointerdown' ? onDown : type === 'pointermove' ? onMove : onUp, { capture: true, passive: false });
    for (const type of ['click', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'contextmenu']) window.addEventListener(type, swallow, { capture: true, passive: false });
    window.addEventListener('keydown', (e) => { if (editing && e.key === 'Escape') { e.stopImmediatePropagation(); close(); } }, true);
    const tries = setInterval(() => { if (mountSettings()) clearInterval(tries); }, 500);
    setInterval(() => { mountPause(); tickBar(); }, 500);
    let raf = 0; const relayout = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(applyAll); };
    addEventListener('resize', relayout); addEventListener('orientationchange', relayout);
    // The HUD and touch layer start hidden; place things again when they appear.
    const mo = new MutationObserver(relayout);
    for (const id of ['hud', 'touchControls', 'air419']) { const el = document.getElementById(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); }
    buildBar(); applyAll();
  }

  window.hofHudLayout = { open, close, get editing() { return editing; }, state: () => JSON.parse(JSON.stringify(state)), apply: applyAll, reset };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
