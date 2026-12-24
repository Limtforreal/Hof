/* HOF gate 2.0: splash screen and first-launch setup, in English and Arabic.
 *
 *  1. Splash  Shown at once on every launch. The bar follows the real boot (window.hofBoot) until the operator is
 *             on screen (hofGame.menus). The map is built behind the open menus; Play waits for it by itself.
 *  2. Start   First launch only: play now as a guest, or continue with an email. One email step serves new and returning
 *             players: hofCloud sends a code and either attaches the email to this guest or opens the existing account.
 *             An older account can still use its password.
 *  3. Name    First launch only: name and outfit, on the live lobby operator behind the panel.
 * The choice is kept in localStorage (hof.gate.v1) and in the cloud save, so a returning player only sees the splash.
 * The gate paints before the i18n module loads, so it carries its own Arabic (data-en / data-ar); only cloud errors
 * come from the shared dictionary.
 */
(function () {
  'use strict';
  const KEY = 'hof.gate.v1', LANG = 'hof.lang';
  const STAGES = ['UI & LOADOUT', 'RENDERER LIBRARIES', 'ENGINE & SCENE', 'OPERATOR', 'WORLD & MATERIALS', 'LIGHTING & WEATHER', 'VIEW RIG & SHADOWS', 'RENDER LOOP'];
  const TIPS = [
    ['Health comes back after four seconds out of fire.', 'صحتك بترجع بعد أربع ثواني من غير ضرب نار.'],
    ['Every kill adds a magazine to your reserve.', 'كل قتلة بتزوّدك خزنة ذخيرة.'],
    ['Camos open with kills and headshots on each weapon.', 'الكاموهات بتتفتح بالقتلات وإصابات الرأس على كل سلاح.'],
    ['Online finds a live match for you. Bots fill the empty places.', 'الأونلاين بيلاقيلك ماتش شغال، والبوتات بتكمّل الأماكن الفاضية.'],
    ['Wi-Fi matches need no internet. Host one from the Android app.', 'ماتشات الواي فاي مش محتاجة إنترنت. اعمل واحد من تطبيق أندرويد.'],
  ];
  const get = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* private mode */ } };
  const readGate = () => { try { return JSON.parse(get(KEY) || '{}') || {}; } catch (_) { return {}; } };
  const writeGate = (g) => set(KEY, JSON.stringify({ ...readGate(), ...g, at: Date.now() }));
  const $ = (s, r) => (r || document).querySelector(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ------------------------------------------------------------------ progress
  // What the splash shows for each engine stage: plain words, no engine internals.
  const LOADING = ['Loading the game', 'بنحمّل اللعبة'], WORLD = ['Building the world', 'بنجهّز الماب'], ALMOST = ['Almost ready', 'خلاص قرّبنا'];
  const STAGE_LABELS = { 'WORLD & MATERIALS': WORLD, 'LIGHTING & WEATHER': WORLD, OPERATOR: ['Preparing your operator', 'بنجهّز المقاتل'], 'RENDER LOOP': ALMOST };
  const prog = { stage: 0, steps: STAGES.indexOf('OPERATOR') + 1, label: LOADING, ready: false, shown: 0 };
  window.hofBoot = (name) => {
    const i = STAGES.indexOf(name);
    if (i >= 0) { prog.stage = Math.max(prog.stage, i + 1); prog.label = STAGE_LABELS[name] || LOADING; }
    return name;
  };
  const target = () => (prog.ready ? 100 : Math.min(95, (prog.stage / prog.steps) * 90));

  const css = `
  #hofGate{--x:max(clamp(20px,5.6vw,56px),calc(max(env(safe-area-inset-left),env(safe-area-inset-right)) + 8px));--b:max(20px,calc(env(safe-area-inset-bottom) + 6px));--t:env(safe-area-inset-top,0px);--gold:#dcbb6a;--ui:"HOF Tactical",sans-serif;position:fixed;inset:0;z-index:2147483000;color:#f4f1ea;font:400 14px/1.4 "HOF Text","HOF Tactical",system-ui,sans-serif;background:#070605 radial-gradient(ellipse 70% 80% at 50% 30%,#1d1709,#090806 72%);overflow:hidden;transition:opacity .4s ease;-webkit-tap-highlight-color:transparent}
  #hofGate.out{opacity:0;pointer-events:none}
  /* these two sit on the live 3D lobby */
  #hofGate:is([data-now="start"],[data-now="name"]){background:linear-gradient(0deg,rgba(5,5,5,.86),transparent 60%),linear-gradient(180deg,rgba(5,5,5,.75),transparent 26%)}
  html.hof-gate-open :is(#hs,#cloudToast){visibility:hidden}
  #hofGate *{box-sizing:border-box;letter-spacing:0}
  #hofGate [hidden]{display:none!important}
  #hofGate :is(h1,h2,p){margin:0;padding:0}
  #hofGate h1{font:600 30px/1.05 var(--ui);color:inherit;text-transform:none}
  #hofGate h2{font:600 18px/1.2 var(--ui);color:inherit;text-transform:none}
  #hofGate button{margin:0;padding:0;border:0;background:none;color:inherit;font:600 18px var(--ui);cursor:pointer;border-radius:9px;text-transform:none}
  #hofGate button:active:not(:disabled){opacity:.8}
  #hofGate button:disabled{cursor:default;opacity:.6}
  #hofGate button:focus-visible{outline:2px solid #f4f1ea;outline-offset:2px}
  #hofGate svg.i{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
  #hofGate .g-top{position:absolute;inset:var(--t) 0 auto;height:52px;padding:0 var(--x);display:flex;align-items:center;gap:12px;z-index:1}
  #hofGate .g-top .g-brand{display:flex;align-items:center;gap:12px;font:600 21px var(--ui)}
  #hofGate .g-brand img{width:auto;height:32px}
  #hofGate .g-back{width:44px;height:44px;margin-inline-start:-11px;display:grid;place-items:center}
  #hofGate .g-sp{flex:1}
  #hofGate .g-lang{display:flex;gap:2px;padding:3px;border-radius:9px;background:rgba(0,0,0,.5)}
  #hofGate .g-lang button{min-width:80px;height:38px;border-radius:7px;font-size:15px;color:#b1ab9f}
  #hofGate .g-lang [aria-pressed="true"]{background:rgba(255,255,255,.14);color:#f4f1ea}
  #hofGate .g-btn{height:50px;padding:0 24px;background:rgba(40,37,31,.92);display:inline-flex;align-items:center;justify-content:center;gap:9px;white-space:nowrap}
  #hofGate .g-btn.gold{background:var(--gold);color:#120e05}
  #hofGate .g-btn.big{height:62px;font-size:28px;font-weight:700}
  #hofGate .g-link{height:44px;color:#e3c57c;font-size:16px}
  #hofGate .g-link:disabled{color:#b1ab9f;opacity:1}
  #hofGate .g-sub{color:#cfc9bd}
  #hofGate .g-msg{color:#ff9a90}#hofGate .g-msg.ok{color:#e3c57c}#hofGate .g-msg:empty,#hofGate .g-msg:not(:empty)~.g-sub{display:none}
  /* splash */
  #hofGate .g-splash{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding-bottom:30px}
  #hofGate .g-splash>div{width:min(340px,80vw)}
  #hofGate .g-splash .g-brand img{height:104px}
  #hofGate .g-splash h1{font-size:36px;margin:12px 0 22px}
  #hofGate .g-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}
  #hofGate .g-bar i{display:block;height:100%;width:0;background:var(--gold)}
  #hofGate .g-meta{display:flex;justify-content:space-between;margin-top:10px;color:#b1ab9f}
  #hofGate .g-meta b{font:600 16px var(--ui);direction:ltr}
  #hofGate .g-tip{position:absolute;inset:auto var(--x) var(--b);color:#b1ab9f}
  /* start */
  #hofGate .g-start{position:absolute;inset:auto var(--x) var(--b);display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
  #hofGate .g-start>div{width:236px}#hofGate .g-start p{margin-top:6px;color:#cfc9bd}
  #hofGate .g-start>div+div{width:290px;display:grid;gap:10px}
  /* one question at a time: the field stays in the top half, clear of a landscape keyboard */
  #hofGate .g-form{position:absolute;left:50%;transform:translateX(-50%);top:calc(64px + var(--t));width:min(480px,calc(100% - 2*var(--x)))}
  #hofGate .g-form :is(.g-sub,.g-msg){margin:6px 0 16px}
  #hofGate .g-row{display:flex;gap:10px}
  #hofGate .g-row .g-btn{height:52px}
  #hofGate .g-row+div{margin-top:8px;display:flex;align-items:center;gap:26px}
  #hofGate .g-in{flex:1;min-width:0;height:52px;padding:0 16px;display:flex;align-items:center;gap:10px;border-radius:9px;background:#0b0a08;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.26)}
  #hofGate .g-in:focus-within{box-shadow:inset 0 0 0 2px var(--gold)}
  #hofGate .g-in input{height:auto;line-height:52px} /* a fixed height clips Arabic letters */
  #hofGate .g-in button{color:#b1ab9f;font-size:15px;height:44px;min-width:44px}
  #hofGate input{flex:1;min-width:0;width:100%;height:100%;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none;outline:0;color:#f4f1ea;font:500 18px "HOF Text","HOF Tactical",system-ui,sans-serif;text-transform:none}
  #hofGate input:focus{outline:0!important;box-shadow:none!important}
  #hofGate[dir="rtl"] #gName{text-align:right}
  #hofGate input::placeholder{color:#8b857a}
  #hofGate input[readonly]{height:auto;font-size:14px;color:#cfc9bd;text-align:start}
  #hofGate .g-code{position:relative;margin:0;display:flex;gap:7px;flex:1;min-width:0}
  #hofGate .g-code i{height:52px;border-radius:9px;background:#0b0a08;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.26);display:grid;place-items:center;font:600 28px var(--ui);min-width:0;flex:1}
  #hofGate .g-code:focus-within .now{box-shadow:inset 0 0 0 2px var(--gold)}
  #hofGate .g-code input{position:absolute;inset:0;opacity:0;cursor:text}
  /* name and outfit */
  #hofGate .g-name{position:absolute;inset:calc(60px + var(--t)) var(--x) var(--b) auto;width:300px;display:flex;flex-direction:column;justify-content:flex-end;gap:10px}
  #hofGate[dir="rtl"] .g-name{inset-inline:auto var(--x)}
  #hofGate .g-name .g-row{gap:8px}#hofGate .g-name .g-row .g-btn{width:52px;padding:0}
  #hofGate .g-name .g-btn.big{height:58px;font-size:25px;margin-top:8px}
  #hofGate .g-wear{display:flex;gap:7px}
  #hofGate .g-wear button{flex:1;height:46px;border-radius:8px;background-size:cover;background-position:center;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
  #hofGate .g-wear [aria-pressed="true"]{outline:3px solid var(--gold);outline-offset:2px}
  #hofGate[dir="rtl"]{font-size:13px}
  #hofGate[dir="rtl"] h1{font-size:25px;line-height:1.3}#hofGate[dir="rtl"] .g-splash h1{font-size:28px}#hofGate[dir="rtl"] h2{font-size:15px}
  #hofGate[dir="rtl"] :is(.g-btn,.g-link){font-size:15px}#hofGate[dir="rtl"] .g-btn.big{font-size:24px}#hofGate[dir="rtl"] .g-top .g-brand{font-size:18px}
  #hofGate[dir="rtl"] .flip{transform:scaleX(-1)}
  @media (min-height:541px){#hofGate .g-form{top:26%}}
  `;
  const I = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const EMBLEM = '<img src="assets/ui/logo_v346.webp" alt="" width="249" height="320" draggable="false">';
  // Both languages travel with the element; paint() shows one. `at` names an attribute to fill in place of the text.
  const L = (en, ar, at) => `data-en="${en}" data-ar="${ar}"${at ? ` data-at="${at}"` : ''}`;
  const field = (attrs) => `<span class="g-in" dir="ltr"><input ${attrs}></span>`;

  // Shown before anything else paints, on every launch.
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'hofGate'; root.className = 'nx-ar-skip'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Hall of Fame');
  root.innerHTML = `
    <div class="g-top"><button type="button" class="g-back" data-act="back" ${L('Back', 'رجوع', 'aria-label')} hidden>${I('M15 5l-7 7 7 7', 'flip')}</button><span class="g-brand" hidden>${EMBLEM}<span ${L('Hall of Fame', 'قاعة المشاهير')}></span></span><span class="g-sp"></span><div class="g-lang" dir="ltr" role="group" aria-label="Language / اللغة"><button type="button" data-lang="en" lang="en">English</button><button type="button" data-lang="ar" lang="ar">العربية</button></div></div>
    <section class="g-splash" data-view="splash"><div><span class="g-brand">${EMBLEM}</span><h1 ${L('Hall of Fame', 'قاعة المشاهير')}></h1><div class="g-bar"><i data-fill></i></div><div class="g-meta"><span data-stage></span><b data-pct>0%</b></div></div><p class="g-tip" data-tip></p></section>
    <section class="g-start" data-view="start" hidden><div><h1 ${L('Welcome', 'أهلًا بيك')}></h1><p ${L('Play right away without an account. Add your email to keep your progress on any device.', 'العب على طول من غير حساب. ضيف إيميلك علشان تقدّمك يفضل معاك على أي جهاز.')}></p></div>
      <div><button type="button" class="g-btn gold big" data-act="guest" ${L('Play now', 'العب دلوقتي')}></button><button type="button" class="g-btn" data-act="email">${I('M4 6h16v12H4zM4 7l8 6 8-6')}<span ${L('Continue with email', 'كمّل بالإيميل')}></span></button></div></section>
    <form class="g-form" data-view="email" novalidate hidden><h1 ${L('What&#39;s your email?', 'إيميلك إيه؟')}></h1><p class="g-msg" role="status"></p><p class="g-sub" ${L('We&#39;ll send you a code. It works for new and returning players.', 'هنبعتلك كود. نفس الخطوة لو جديد أو عندك حساب.')}></p>
      <div class="g-row">${field(`id="gEmail" type="email" autocomplete="email" inputmode="email" enterkeyhint="send" placeholder="you@example.com" ${L('Email', 'الإيميل', 'aria-label')}`)}<button class="g-btn gold" ${L('Send code', 'ابعت الكود')}></button></div><div><button type="button" class="g-link" data-act="password" ${L('I have a password', 'عندي كلمة مرور')}></button></div></form>
    <form class="g-form" data-view="code" novalidate hidden><h1 ${L('Enter the code', 'اكتب الكود')}></h1><p class="g-msg" role="status"></p><p class="g-sub"><span ${L('Sent to', 'اتبعت على')}></span> <bdi data-mail></bdi></p>
      <div class="g-row"><label class="g-code" dir="ltr"><input id="gCode" inputmode="numeric" autocomplete="one-time-code" maxlength="10" ${L('Code from the email', 'الكود اللي في الإيميل', 'aria-label')}></label><button class="g-btn gold" ${L('Confirm', 'تأكيد')}></button></div><div><button type="button" class="g-link" data-act="resend"></button><button type="button" class="g-link" data-act="back" ${L('Change email', 'غيّر الإيميل')}></button></div></form>
    <form class="g-form" data-view="password" novalidate hidden><h1 ${L('Sign in', 'تسجيل الدخول')}></h1><p class="g-msg" role="status"></p><p class="g-sub"><input id="gUser" type="email" autocomplete="username" readonly tabindex="-1" ${L('Email', 'الإيميل', 'aria-label')}></p>
      <div class="g-row"><span class="g-in" dir="ltr"><input id="gPass" type="password" autocomplete="current-password" enterkeyhint="go" ${L('Password', 'كلمة المرور', 'aria-label')}><button type="button" data-act="show" ${L('Show', 'إظهار')}></button></span><button class="g-btn gold" ${L('Sign in', 'دخول')}></button></div><div><button type="button" class="g-link" data-act="code" ${L('Send me a code instead', 'ابعتلي كود بدالها')}></button></div></form>
    <form class="g-name" data-view="name" novalidate hidden><h1 ${L('Your name', 'اسمك')}></h1><p class="g-msg" role="status"></p>
      <div class="g-row"><span class="g-in"><input id="gName" maxlength="16" autocomplete="nickname" autocapitalize="characters" spellcheck="false" enterkeyhint="go" dir="auto" ${L('Your name', 'اسمك', 'aria-label')}></span><button type="button" class="g-btn" data-act="random" ${L('Random name', 'اسم عشوائي', 'aria-label')}>${I('M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01')}</button></div>
      <h2 ${L('Your outfit', 'لبسك')}></h2><div class="g-wear"></div><button class="g-btn gold big" ${L('Start', 'يلا')}></button></form>`;
  (document.body || document.documentElement).appendChild(root);
  document.documentElement.classList.add('hof-gate-open');

  // ------------------------------------------------------------------ language
  // A new player starts in the phone's language; anyone who has played before keeps what they had.
  if (!get(LANG) && !readGate().mode) set(LANG, /^ar\b/i.test(navigator.language || '') ? 'ar' : 'en');
  let ar = get(LANG) === 'ar';
  const show = (n) => { const v = ar ? n.dataset.ar : n.dataset.en, at = n.dataset.at; if (at) n.setAttribute(at, v); else if (n.textContent !== v) n.textContent = v; };
  const label = (n, [en, arabic]) => { n.dataset.en = en; n.dataset.ar = arabic; show(n); };
  function language(next) {
    ar = next === 'ar';
    if (window.hofI18n) window.hofI18n.apply(next); else set(LANG, next);
    paintLanguage();
  }
  function paintLanguage() {
    root.dir = ar ? 'rtl' : 'ltr'; root.lang = ar ? 'ar' : 'en';
    root.querySelectorAll('[data-en]').forEach(show);
    root.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.lang === 'ar') === ar)));
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) language(b.dataset.lang); });

  let tipIndex = Math.floor(Math.random() * TIPS.length);
  const showTip = () => label($('[data-tip]', root), TIPS[tipIndex++ % TIPS.length]);
  showTip(); label($('[data-stage]', root), LOADING); paintLanguage();
  let tipTimer = setInterval(showTip, 3800);

  // ------------------------------------------------------------------ splash
  function paint() {
    const t = target();
    prog.shown += (t - prog.shown) * 0.18;
    if (t >= 100 && prog.shown > 99.4) prog.shown = 100;
    $('[data-fill]', root).style.width = prog.shown.toFixed(1) + '%';
    const pct = Math.round(prog.shown) + '%', p = $('[data-pct]', root);
    if (p.textContent !== pct) p.textContent = pct;
    label($('[data-stage]', root), prog.ready ? ALMOST : prog.label);
  }

  // The menus' art, weapon icons and camo swatches, once nothing more important is waiting for the line.
  async function prefetch(list) {
    list = [...new Set(list.filter(Boolean))];
    const worker = async () => { while (list.length) { try { await (await fetch(list.shift(), { credentials: 'same-origin' })).blob(); } catch (_) { /* best effort */ } } };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  // Playing without internet: every file that both maps, all guns and this device's quality need comes down once, one file at a
  // time while the player is in the menus, and the service worker keeps it. The Android app has them all inside already.
  async function keepOffline() {
    const line = navigator.connection, sw = navigator.serviceWorker;
    if (!sw || window.Capacitor || line?.saveData || line?.type === 'cellular') return;
    await sw.ready; for (let i = 0; i < 40 && !sw.controller; i++) await wait(250);
    const room = await navigator.storage?.estimate?.().catch(() => null);
    if (!sw.controller || (room?.quota && room.quota - room.usage < 150e6)) return;
    const get = async (u) => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw new Error(u); return r; };
    try {
      const L = await (await get('src/offline.json?v=361')).json(), q = document.getElementById('quality').value, have = new Set();
      for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) have.add(r.url);
      const phone = matchMedia('(pointer: coarse)').matches;
      for (const u of [...(q === 'low' ? L.low : L.high), ...L.all, ...(phone ? [] : L.pc)]) {
        if (have.has(new URL(u, location.href).href)) continue;
        while (document.hidden || document.body.classList.contains('playing') || window.hofNet?.session.client) await wait(2000);
        await (await get(u)).arrayBuffer(); await wait(40);
      }
      document.documentElement.dataset.offline = 'ready';
    } catch (_) { /* the line is down: the next visit goes on from here */ }
  }

  const failed = () => { const e = document.getElementById('renderError'); return !!e && !e.hidden; };
  // Until `up` is true. Gives up gracefully after 60 s, or if the engine reports an error (its own screen explains).
  async function splash(up) {
    const raf = () => { paint(); if (!root.classList.contains('out') && prog.shown < 100) requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    for (let t = 0; t < 1200 && !up(); t++) { if (failed()) return false; await wait(50); }
    prog.ready = true; prog.shown = 100; paint();
    await wait(120);
    return true;
  }

  // ------------------------------------------------------------------ first launch
  const NAMES = ['VIPER', 'RAVEN', 'GHOST', 'SABER', 'NOMAD', 'FALCON', 'ONYX', 'TALON', 'COBRA', 'DRIFT', 'HAVOC', 'REAPER', 'ATLAS', 'WRAITH'];
  const clean = (s) => String(s || '').replace(/[^A-Za-z0-9\u0621-\u064A\u0660-\u0669 _.-]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, 16).toUpperCase();
  const playerName = () => window.hofGame?.name?.() || '';
  // A player who never picked a name (still the default one) is asked once more.
  const needsName = () => !readGate().named || /^(DAGGER-9)?$/i.test(playerName());
  // Digits in a mailed code: Email OTP Length in Supabase. A shorter code still works with the Confirm button.
  const DIGITS = 8;
  const BACK = { email: 'start', code: 'email', password: 'email', name: 'start' };

  function setup() {
    const g = window.hofGame, cloud = window.hofCloud;
    const email = $('#gEmail', root), code = $('#gCode', root), pass = $('#gPass', root), name = $('#gName', root), resend = $('[data-act="resend"]', root);
    let now = 'splash', busy = false, codeTimer = 0, left = 0;
    const touch = window.matchMedia?.('(hover: none)').matches;

    const msg = () => $(`[data-view="${now}"] .g-msg`, root);
    const say = (en, arabic, ok) => { const m = msg(); if (!m) return; label(m, [en, arabic]); m.classList.toggle('ok', !!ok); };
    function view(next) {
      clearTimeout(codeTimer);
      now = next; root.dataset.now = next;
      root.querySelectorAll('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== next; });
      root.querySelectorAll('.g-msg').forEach((m) => label(m, ['', '']));
      $('.g-back', root).hidden = !BACK[next] || (next === 'name' && readGate().mode !== 'guest');
      $('.g-top .g-brand', root).hidden = !$('.g-back', root).hidden;
      if (next === 'code') { code.value = ''; boxes(); $('[data-mail]', root).textContent = email.value.trim(); }
      if (next === 'password') $('#gUser', root).value = email.value.trim();
      // The name screen opens with a name already in it, so a phone keyboard would only be in the way there.
      const first = { email, code, password: pass, name: touch ? null : name }[next];
      if (first) first.focus();
    }

    function boxes() {
      const v = code.value, n = Math.max(DIGITS, v.length);
      code.parentNode.querySelectorAll('i').forEach((b) => b.remove());
      code.insertAdjacentHTML('beforebegin', Array.from({ length: n }, (_, i) => `<i class="${i === Math.min(v.length, n - 1) ? 'now' : ''}">${v[i] || ''}</i>`).join(''));
    }

    // One request at a time. A result that arrives after the player went back is dropped.
    async function run(fn) {
      if (busy) return;
      busy = true;
      const from = now, buttons = [...root.querySelectorAll('form .g-btn, [data-act="code"]')];
      buttons.forEach((b) => { b.disabled = true; });
      try { await fn(() => now === from); }
      catch (e) { const t = String(e?.message || e); if (now === from) say(t, window.hofI18n?.translate(t) || t); }
      busy = false; buttons.forEach((b) => { b.disabled = false; });
    }

    const countdown = () => {
      label(resend, left > 0 ? [`Send again in ${left} s`, `ابعته تاني بعد ${left} ث`] : ['Send again', 'ابعته تاني']);
      resend.disabled = left > 0;
      if (left-- > 0) setTimeout(countdown, 1000);
    };
    const send = () => run(async (here) => {
      say('Sending the code…', 'بنبعت الكود…', true);
      await cloud.sendCode(email.value);
      const waiting = left > 0; left = 60; if (!waiting) countdown();
      if (here()) view('code');
    });
    const signedIn = async (restored) => {
      writeGate({ mode: 'email' });
      // The account brought its own progress: hofCloud reloads the page with it in a moment.
      if (restored) { say('Welcome back. Loading your progress…', 'أهلًا برجوعك. بنرجّع تقدّمك…', true); await wait(8000); }
      next();
    };
    const verify = () => run(async () => { clearTimeout(codeTimer); say('Checking the code…', 'بنراجع الكود…', true); await signedIn((await cloud.verify(code.value)).restored); });

    let done;
    function next() { if (needsName()) openName(); else done(); }
    let pick;
    function openName() {
      const ops = g?.operators?.() || [];
      pick = g?.operator?.() || ops[0]?.id;
      $('.g-wear', root).innerHTML = ops.map((o) => `<button type="button" data-op="${o.id}" aria-label="${o.name}" title="${o.name}" style="background-color:${o.color}${o.tex ? `;background-image:url('${o.tex}')` : ''}"></button>`).join('');
      wear();
      if (!name.value) { const n = clean(playerName()); if (/^(DAGGER-9)?$/i.test(n)) random(); else name.value = n; }
      view('name');
    }
    const wear = () => root.querySelectorAll('[data-op]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.op === pick)));
    const random = () => { name.value = NAMES[Math.floor(Math.random() * NAMES.length)] + '-' + (10 + Math.floor(Math.random() * 90)); };

    const ACT = {
      guest() { writeGate({ mode: 'guest' }); next(); },
      email() { view('email'); },
      password() { if (email.checkValidity() && email.value.trim()) view('password'); else { say('Type your email first', 'اكتب إيميلك الأول'); email.focus(); } },
      code() { view('email'); send(); },
      resend: send,
      back() { view(BACK[now]); },
      show(b) { const hidden = pass.type === 'password'; pass.type = hidden ? 'text' : 'password'; label(b, hidden ? ['Hide', 'إخفاء'] : ['Show', 'إظهار']); },
      random() { random(); if (!touch) name.focus(); },
    };
    const SUBMIT = {
      email: send, code: verify,
      password: () => run(async () => { say('Signing in…', 'بندخّلك…', true); await signedIn((await cloud.signIn(email.value, pass.value)).restored); }),
      name() {
        const n = clean(name.value).trim();
        if (n.length < 3) { say('Use 3 to 16 letters or numbers', 'اكتب من 3 لـ 16 حرف أو رقم'); name.focus(); return; }
        g?.setName?.(n); set('hof.net.name', n);
        writeGate({ named: true });
        done();
      },
    };
    root.addEventListener('click', (e) => {
      const op = e.target.closest('[data-op]');
      if (op) { pick = op.dataset.op; g?.setOperator?.(pick); wear(); return; }
      const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b);
    });
    root.addEventListener('submit', (e) => { e.preventDefault(); SUBMIT[now](); });
    code.addEventListener('input', () => {
      code.value = cloud.digits(code.value).slice(0, 10); boxes(); say('', '');
      clearTimeout(codeTimer); if (code.value.length >= DIGITS) codeTimer = setTimeout(verify, 500);
    });
    name.addEventListener('focus', () => name.select());
    name.addEventListener('input', () => { const c = clean(name.value); if (c !== name.value) name.value = c; say('', ''); });

    return new Promise((resolve) => { done = resolve; if (readGate().mode) next(); else view('start'); });
  }

  function close() {
    clearInterval(tipTimer);
    root.classList.add('out');
    document.documentElement.classList.remove('hof-gate-open');
    setTimeout(() => { if (root.classList.contains('out')) root.remove(); }, 500);
  }

  // Another map or quality: the game takes itself off the page and starts again. The page never reloads, so the browser, full
  // screen and a signed-in player stay as they are. The menus stay up and usable, with the last picture of the operator behind
  // them until the new one is drawn. `splash` shows the loading screen instead: lost graphics (`after`: they are back), or a
  // match that is waiting on another map. Asked again meanwhile, it starts once more with the newest choice.
  let again = null;
  window.hofRestarting = null;
  window.hofRestart = (o = {}) => {
    if (o.map) {
      set('hof.map', o.map);
      const u = new URL(location.href); u.searchParams.delete('map'); history.replaceState(null, '', u);
    }
    if (window.hofRestarting) { again = o; return window.hofRestarting; }
    return building(restart(o));
  };
  // While this runs, Play waits and starts the match by itself.
  function building(job) {
    return (window.hofRestarting = (async () => {
      await job;
      while (again) { const o = again; again = null; await restart(o); }
    })().catch((e) => { console.warn('[HOF restart]', e); location.reload(); }).finally(() => { window.hofRestarting = null; }));
  }
  async function built() {
    const deploy = document.getElementById('deploy');
    for (let t = 0; t < 600 && !failed() && !again?.splash && !(window.hofGame?.ready && !deploy.disabled); t++) await wait(100);
  }
  async function restart({ after, splash: loud }) {
    const hs = document.getElementById('hs'), body = document.body.classList;
    let still = null;
    if (loud) {
      Object.assign(prog, { stage: 0, steps: STAGES.length, label: LOADING, ready: false, shown: 0 });
      root.querySelectorAll('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== 'splash'; }); root.dataset.now = 'splash';
      ar = get(LANG) === 'ar'; paintLanguage(); paint(); showTip(); clearInterval(tipTimer); tipTimer = setInterval(showTip, 3800);
      root.classList.remove('out'); document.body.append(root); document.documentElement.classList.add('hof-gate-open');
    }
    await wait(60); // the tap, or the loading screen, is on the glass before the old game goes
    if (loud) window.hofGame.dispose();
    else {
      const view = document.getElementById('view'), { filter, transform } = getComputedStyle(view);
      body.add('hof-swap');
      still = window.hofGame.dispose(true);
      if (still) { still.style.cssText = `position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;transition:opacity .3s;filter:${filter};transform:${transform}`; view.after(still); }
      // Until the new run has read the saved settings, a change made in the menus would be lost.
      hs.inert = true; window.addEventListener('aegis:settings-loaded', () => { hs.inert = false; }, { once: true });
    }
    if (after) await Promise.race([after, wait(5000).then(() => { throw new Error('the graphics did not come back'); })]);
    window.__aegisStarted = 0;
    const old = $('script[src*="aegis-2.4.6.js"]'), next = document.createElement('script');
    next.src = old.src; next.onerror = () => window.aegisBootFail('Game script could not be loaded'); old.replaceWith(next);
    if (loud) { await splash(() => window.hofGame?.ready); close(); return; }
    await built();
    hs.inert = false; body.remove('hof-swap');
    if (still) { await wait(120); still.style.opacity = 0; setTimeout(() => still.remove(), 350); }
  }

  async function run() {
    building(built());
    if (await splash(() => window.hofGame?.menus || window.hofGame?.ready)) { clearInterval(tipTimer); if (!readGate().mode || needsName()) await setup(); }
    close();
    await window.hofRestarting;
    await prefetch(window.hofGame?.assets?.() || []);
    keepOffline();
  }
  // Owner pass: tap the HOF emblem seven times, then enter the private code.
  // Only a salted SHA-256 of the code ships; the code itself is never in the source.
  const OWNER_HASH = '803b2d0b436c5f72964cd764a0ce0a8227f9d567df9fdf8d514b457cd4ca75b3';
  async function ownerCheck(code) {
    const body = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^HOF/, '');
    if (body.length !== 16 || !crypto?.subtle) return false;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hof-owner-v1:' + body));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('') === OWNER_HASH;
  }
  function ownerPanel() {
    if (document.getElementById('hofOwner')) return;
    const P = window.hofProgress, on = !!P?.owner?.();
    const box = document.createElement('div');
    box.id = 'hofOwner';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<style>#hofOwner{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.78);font-family:"HOF Text","HOF Tactical",system-ui,sans-serif;color:#f4f1ea}#hofOwner .o-card{width:min(420px,90vw);padding:26px;background:#0d0c0a;border:1px solid rgba(216,181,99,.45);box-shadow:0 0 60px rgba(212,175,95,.12)}#hofOwner small{display:block;font:600 11px/1 "HOF Tactical",sans-serif;letter-spacing:.38em;color:#d4af5f}#hofOwner h2{margin:12px 0 18px;font:700 28px/1 "HOF Display","HOF Tactical",sans-serif;letter-spacing:.05em}#hofOwner input{width:100%;box-sizing:border-box;padding:14px;background:#000;border:1px solid #3a352b;color:#f4f1ea;font:600 18px/1 "HOF Tactical",monospace;letter-spacing:.12em;text-transform:uppercase}#hofOwner input:focus{outline:none;border-color:#d4af5f}#hofOwner p{min-height:18px;margin:10px 0;font-size:13px;color:#c9a35a}#hofOwner .o-row{display:flex;gap:10px}#hofOwner button{flex:1;padding:13px;border:1px solid #3a352b;background:#000;color:#f4f1ea;font:700 13px/1 "HOF Tactical",sans-serif;letter-spacing:.24em;cursor:pointer}#hofOwner button.o-go{background:linear-gradient(#f0d48f,#b8913f);color:#0b0a08;border-color:#d4af5f}</style>'
      + '<div class="o-card"><small>OWNER ACCESS</small><h2>' + (on ? 'OWNER PASS ACTIVE' : 'ENTER OWNER CODE') + '</h2>'
      + (on ? '<p>Every camo on every weapon is open on this account.</p><div class="o-row"><button type="button" class="o-go" data-o="close">DONE</button></div>'
        : '<input id="hofOwnerCode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="HOF-XXXX-XXXX-XXXX-XXXX" aria-label="Owner code"><p id="hofOwnerMsg" role="status"></p><div class="o-row"><button type="button" data-o="close">CANCEL</button><button type="button" class="o-go" data-o="go">UNLOCK</button></div>')
      + '</div>';
    document.body.append(box);
    const input = box.querySelector('#hofOwnerCode'), msg = box.querySelector('#hofOwnerMsg');
    const shut = () => box.remove();
    const go = async () => {
      if (!(await ownerCheck(input.value))) { msg.textContent = 'CODE NOT RECOGNISED'; input.select(); return; }
      P?.setOwner?.();
      dispatchEvent(new Event('hof:owner'));
      box.querySelector('h2').textContent = 'OWNER PASS ACTIVE';
      box.querySelector('.o-card').lastElementChild.outerHTML = '<div class="o-row"><button type="button" class="o-go" data-o="close">DONE</button></div>';
      input.remove();
      msg.textContent = 'Every camo on every weapon is now open. Saved to your account.';
    };
    box.addEventListener('click', (e) => { const a = e.target.closest('[data-o]')?.dataset.o; if (a === 'close' || e.target === box) shut(); else if (a === 'go') go(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input?.isConnected) go(); else if (e.key === 'Escape') shut(); });
    (input || box.querySelector('button')).focus();
  }
  let ownerTaps = [];
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.brand,.g-brand')) return;
    const now = Date.now();
    // Seven taps in a row, each within 1.5 s of the last.
    ownerTaps = (ownerTaps.length && now - ownerTaps[ownerTaps.length - 1] > 1500 ? [] : ownerTaps).concat(now);
    if (ownerTaps.length >= 7) { ownerTaps = []; ownerPanel(); }
  }, true);

  window.hofGate = { progress: () => ({ ...prog, target: target() }), reset: () => { try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } }, owner: ownerPanel, ownerCheck };
  run().catch((e) => { console.warn('[HOF gate]', e); close(); });
})();
