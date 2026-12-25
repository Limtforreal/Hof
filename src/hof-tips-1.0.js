// Tips for a new player: signing in, the lobby, and the controls in the first match. Each can be skipped, and
// Settings > Language & HUD shows them again. A player who already has XP never sees them.
(function (root) {
  'use strict';
  // [what it points at, English, Arabic, keys that show the player did it]
  const TIPS = {
    gate: [
      ['#hofGate [data-act="guest"]', 'The quickest way in: play now, no account needed.', 'أسرع طريقة: ادخل العب على طول من غير حساب.'],
      ['#hofGate [data-act="email"]', 'Add your email and your level, coins and weapons are safe on any device. You can also do it later from Settings.', 'سجّل بإيميلك علشان الليفل والكوينز والأسلحة يفضلوا معاك على أي جهاز. وممكن تعملها بعدين من الإعدادات.'],
    ],
    menu: [
      ['#hs [data-k="how"]', 'Choose who you play with: players online, friends with a code or on your Wi-Fi, or bots. Bots are good for a first match.', 'اختار هتلعب مع مين: لاعيبة أونلاين، أصحابك بكود أو على نفس الواي فاي، أو بوتات. البوتات أحسن بداية.'],
      ['#hs .hs-map', 'Tap here to change the map.', 'من هنا تغيّر الماب.'],
      ['#hs .hs-gun', 'Your weapons. Tap to change them and to add scopes, attachments and camos.', 'أسلحتك. دوس عليها تغيّرها وتركّب سكوبات وملحقات وكامو.'],
      ['#hs .hs-coins', 'Every match earns coins, and online matches earn more. Spend them in the Store.', 'كل ماتش بيكسّبك كوينز، والأونلاين بيكسّب أكتر. اصرفهم في المتجر.'],
      ['#hs .hs-r [data-go="settings"]', 'Change look sensitivity, graphics and the place of the buttons here.', 'من هنا تظبط الحساسية والجرافيكس ومكان الأزرار.'],
      ['#hs [data-play]', 'All set. Press Play when you are ready.', 'كله جاهز. دوس العب وابدأ.'],
    ],
    touch: [
      ['#movePad', 'Drag here to move.', 'اسحب هنا علشان تتحرك.'],
      ['#lookPad', 'Drag on the right side to look around.', 'اسحب في ناحية اليمين علشان تبص حواليك.'],
      ['#touchFire', 'Fire. Keep holding for automatic weapons.', 'ضرب النار. افضل دايس مع الأسلحة الأوتوماتيك.'],
      ['#touchAim', 'Aim before you shoot: your shots land closer.', 'أيّم قبل ما تضرب علشان الطلق يبقى أدق.'],
      ['#touchReload', 'Reload behind cover.', 'غيّر الخزنة وانت مستخبي.'],
      ['#touchNade', 'Hold to keep the grenade in your hand, let go to throw it.', 'افضل دايس والقنبلة في إيدك، وسيب الزرار علشان تترمي.'],
      ['#touchSprint', 'Run, then press crouch to slide.', 'اجري، وبعدها دوس زرار النزول علشان تتزحلق.'],
    ],
    keys: [
      ['', 'W A S D to move, Shift to run.', 'W A S D للحركة، و Shift للجري.', ['KeyW', 'KeyA', 'KeyS', 'KeyD']],
      ['', 'Left mouse button fires, the right one aims.', 'زرار الماوس الشمال ضرب، واليمين إيم.', ['mouse']],
      ['', 'R reloads, X switches weapon.', 'R لتغيير الخزنة، و X لتبديل السلاح.', ['KeyR', 'KeyX']],
      ['', 'Hold G to keep the grenade in your hand, let go to throw it.', 'افضل دايس G والقنبلة في إيدك، وسيبها علشان تترمي.', ['KeyG']],
      ['', 'Space jumps, C crouches. Press C while running to slide.', 'Space للنط، و C للنزول. دوس C وانت بتجري علشان تتزحلق.', ['Space', 'KeyC']],
      ['', 'Q and E peek round a corner.', 'Q و E علشان تبص من ورا الحيطة.', ['KeyQ', 'KeyE']],
    ],
  };
  const OVER = 99;
  // How far a player is in each part. Someone with XP and no record played before the tips existed, or on another device.
  const begin = (saved, xp) => (saved && saved.menu !== undefined ? saved : xp > 0 ? { gate: OVER, menu: OVER, play: OVER } : { gate: 0, play: 0, ...saved });
  // Where the card goes: under what it points at, over it, or beside it, and always whole on the screen.
  function place(r, w, h, W, H, gap = 14, edge = 12) {
    const fit = (v, size, all) => Math.max(edge, Math.min(all - size - edge, v)), x = fit((r.left + r.right - w) / 2, w, W);
    if (r.bottom + gap + h <= H - edge) return [x, r.bottom + gap];
    if (r.top - gap - h >= edge) return [x, r.top - gap - h];
    return [fit(r.left - gap - w >= edge ? r.left - gap - w : r.right + gap, w, W), fit((r.top + r.bottom - h) / 2, h, H)];
  }
  if (typeof document === 'undefined') { module.exports = { TIPS, begin, place, OVER }; return; }

  const KEY = 'hof.tips', $ = (s) => document.querySelector(s), body = document.body, html = document.documentElement;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(at)); } catch (_) { /* private window: the tips come back next time */ } };
  let at = begin(read(KEY), Number(read('aegis2.local.player-profile.v1')?.totalXP) || 0), box = null, now = null, seen = 0, clock = 0, did = 0, timer = 0;
  save();

  const visible = (n) => { if (!n || n.closest('[hidden]')) return null; const r = n.getBoundingClientRect(); return r.width && r.height ? r : null; };
  // Which part the player is in right now, or nothing (loading, paused, another page, a dialog).
  function part() {
    if (document.hidden) return '';
    if (html.classList.contains('hof-gate-open')) return visible($('#hofGate [data-act="guest"]')) ? 'gate' : '';
    if (!root.hofGame?.ready) return '';
    if (body.classList.contains('playing')) {
      if (!$('#matchCover').hidden || !$('#pause').hidden || body.dataset.hs === 'settings') return '';
      return !$('#touchControls').hidden ? 'touch' : html.classList.contains('hof-touch') ? '' : 'keys';
    }
    return body.dataset.hs === 'play' && !$('#hofNet:not([hidden])') ? 'menu' : '';
  }
  const slot = (p) => (p === 'touch' || p === 'keys' ? 'play' : p);
  const step = (n) => { at[slot(now.part)] = n; save(); close(); tick(); };
  const next = () => step(now.i + 1), skip = () => step(OVER);
  function close() { if (box) box.hidden = true; now = null; }

  function build() {
    box = document.createElement('div'); box.id = 'hofTips'; box.className = 'nx-ar-skip'; box.hidden = true;
    box.innerHTML = '<i></i><div><p></p><span><button type="button" data-skip></button><b></b><button type="button" data-next></button></span></div>';
    box.addEventListener('click', (e) => { if (!now) return; if (e.target.closest('[data-skip]')) skip(); else if (now.modal) next(); });
    body.append(box);
  }
  function open(p, i) {
    if (!box) build();
    const ar = localStorage.getItem('hof.lang') === 'ar', list = TIPS[p], t = list[i], modal = p === 'gate' || p === 'menu', last = i === list.length - 1;
    now = { part: p, i, modal, target: t[0] && $(t[0]), keys: t[3] }; seen = did = 0; clock = performance.now();
    box.dir = ar ? 'rtl' : 'ltr'; box.lang = ar ? 'ar' : 'en'; box.classList.toggle('in-match', !modal);
    box.setAttribute('role', modal ? 'dialog' : 'status'); modal ? box.setAttribute('aria-modal', 'true') : box.removeAttribute('aria-modal');
    box.setAttribute('aria-label', ar ? 'نصايح' : 'Tips');
    box.querySelector('p').textContent = ar ? t[2] : t[1];
    box.querySelector('b').textContent = `${i + 1} / ${list.length}`;
    box.querySelector('[data-skip]').textContent = (ar ? 'تخطي' : 'Skip') + (p === 'keys' ? ' (Enter)' : '');
    box.querySelector('[data-skip]').hidden = modal && last;
    const go = box.querySelector('[data-next]'); go.hidden = !modal; go.textContent = last ? (ar ? 'تمام' : 'Got it') : (ar ? 'التالي' : 'Next');
    box.hidden = false; aim();
    if (modal) go.focus({ preventScroll: true });
  }
  function aim() {
    const ring = box.firstChild, card = box.lastChild, r = visible(now.target);
    ring.hidden = !r || now.target.id === 'lookPad';
    if (r) for (const [k, v] of [['left', r.left - 5], ['top', r.top - 5], ['width', r.width + 10], ['height', r.height + 10]]) ring.style[k] = v + 'px';
    if (now.modal && r) { const [x, y] = place(r, card.offsetWidth, card.offsetHeight, innerWidth, innerHeight); card.style.left = x + 'px'; card.style.top = y + 'px'; } else card.style.left = card.style.top = '';
  }
  // Three looks a second while there is a tip to show, none afterwards.
  function tick() {
    if (at.gate >= OVER && at.menu >= OVER && at.play >= OVER) { clearInterval(timer); timer = 0; return close(); }
    const p = part(), list = TIPS[p], i = p && (at[slot(p)] || 0);
    if (!p || i >= list.length) { if (p && i < OVER) { at[slot(p)] = OVER; save(); } return close(); }
    if (list[i][0] && !visible($(list[i][0]))) { if (p !== 'gate') { at[slot(p)] = i + 1; save(); } return close(); }   // a button the player hid, or one this screen has no room for
    if (!now || now.part !== p || now.i !== i) return open(p, i);
    aim();
    // In a match a tip leaves when the player has done it, or after nine seconds.
    if (!now.modal) { const t = performance.now(); seen += Math.min(1, (t - clock) / 1000); clock = t; if (did ? seen > 1.5 && t - did > 700 : seen > 9) next(); }
  }
  const done = () => { if (now && !now.modal && !did) did = performance.now(); };
  root.addEventListener('pointerdown', (e) => { if (now?.keys?.[0] === 'mouse' || (now?.target && now.target.contains(e.target))) done(); }, { capture: true, passive: true });
  root.addEventListener('keydown', (e) => {
    if (!now) return;
    if (now.modal) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); skip(); }
      else if (e.key === 'Tab') { e.preventDefault(); const b = [...box.querySelectorAll('button')]; (document.activeElement === b[1] ? b[0] : b[1]).focus(); }
    } else if (e.code === 'Enter' && now.part === 'keys') skip();
    else if (now.keys?.includes(e.code)) done();
  }, true);
  const start = () => { timer ||= setInterval(tick, 300); };
  start();
  root.hofTips = { again() { at = { gate: OVER, menu: 0, play: 0 }; save(); close(); start(); if (!body.classList.contains('playing')) $('#hs .hs-tab[data-go="play"]')?.click(); } };
})(typeof window !== 'undefined' ? window : globalThis);
