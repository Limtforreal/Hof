/* HOF gate 1.0: splash screen, first-launch account choice and operator setup.
 *
 *  1. Splash   Shown at once on every launch. The bar follows the real boot: engine stages (window.hofBoot), the game's
 *              own warm-up (hofGame.ready), fonts, then the menu art, weapon icons and camo swatches, fetched ahead.
 *  2. Account  First launch only. Two separate choices on one screen: play as a guest, or an email account with a
 *              password (sign in, or create one, confirmed with the 6-digit code from the email; a new account keeps
 *              the guest's progress). "Email me a code" signs in without the password.
 *  3. Operator First launch only. Callsign and uniform, with a live preview.
 * The choice is kept in localStorage (hof.gate.v1) and in the cloud save, so a returning player only sees the splash.
 */
(function () {
  'use strict';
  const KEY = 'hof.gate.v1';
  const STAGES = ['UI & LOADOUT', 'RENDERER LIBRARIES', 'ENGINE & SCENE', 'WORLD & MATERIALS', 'LIGHTING & WEATHER', 'VIEW RIG & SHADOWS', 'RENDER LOOP'];
  const TIPS = [
    'Health comes back after four seconds out of fire.',
    'Every elimination adds a magazine to your reserve.',
    'Camos open with kills and headshot kills on each weapon.',
    'PLAY ONLINE finds a live match for you; bots fill the empty places.',
    'Wi-Fi matches need no internet: host from the Android app.',
  ];
  const readGate = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } };
  const writeGate = (g) => { try { localStorage.setItem(KEY, JSON.stringify({ ...readGate(), ...g, at: Date.now() })); } catch (_) { /* private mode */ } };
  const $ = (s, r) => (r || document).querySelector(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ------------------------------------------------------------------ progress
  // What the splash shows for each engine stage: plain words, no engine internals.
  const STAGE_LABELS = { 'RENDERER LIBRARIES': 'LOADING GAME', 'UI & LOADOUT': 'PREPARING LOADOUT', 'ENGINE & SCENE': 'BUILDING THE WORLD', 'WORLD & MATERIALS': 'BUILDING THE WORLD', 'LIGHTING & WEATHER': 'SETTING THE SCENE', 'VIEW RIG & SHADOWS': 'PREPARING OPERATOR', 'RENDER LOOP': 'ALMOST READY' };
  const prog = { stage: 0, label: 'STARTING', ready: false, fonts: false, assets: 0, assetsTotal: 0, shown: 0 };
  window.hofBoot = (name) => {
    const i = STAGES.indexOf(name);
    if (i >= 0) { prog.stage = Math.max(prog.stage, i + 1); prog.label = STAGE_LABELS[name] || 'LOADING'; }
    return name;
  };
  const target = () => {
    const engine = (prog.stage / STAGES.length) * 55;
    const warm = prog.ready ? 15 : 0;
    const fonts = prog.fonts ? 5 : 0;
    const assets = prog.assetsTotal ? (prog.assets / prog.assetsTotal) * 25 : 0;
    return Math.min(100, engine + warm + fonts + assets);
  };

  const css = `
  #hofGate{position:fixed;inset:0;z-index:2147483000;background:#050505;color:#f4f1ea;font-family:"HOF Text","HOF Tactical",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;overflow:auto;transition:opacity .55s ease}
  #hofGate.out{opacity:0;pointer-events:none}
  #hofGate .g-bg{position:fixed;inset:0;background:radial-gradient(ellipse 75% 65% at 50% 45%,#12100c 0%,#080706 55%,#030303 100%)}
  #hofGate .g-bg canvas{position:absolute;inset:0;width:100%;height:100%}
  #hofGate .g-wrap{position:relative;width:min(1040px,92vw);padding:28px 0}
  #hofGate .g-brand{display:flex;align-items:center;gap:18px}
  #hofGate .g-brand svg{width:46px;height:58px;flex:none;filter:drop-shadow(0 0 18px rgba(212,175,95,.35))}
  #hofGate .g-brand h1{margin:0;font:700 clamp(30px,5.4vw,64px)/.9 "HOF Display","HOF Tactical",sans-serif;letter-spacing:.06em}
  #hofGate .g-brand small{display:block;margin-top:8px;font:600 12px/1 "HOF Tactical",sans-serif;letter-spacing:.42em;color:#d4af5f}
  #hofGate .g-rule{height:1px;margin:22px 0;background:linear-gradient(90deg,#d4af5f,rgba(212,175,95,.15) 60%,transparent)}
  #hofGate .g-splash .g-bar{position:relative;height:3px;background:rgba(244,241,234,.1);overflow:hidden;margin-top:34px;max-width:620px}
  #hofGate .g-splash .g-bar i{position:absolute;inset:0 auto 0 0;width:0;background:linear-gradient(90deg,#8a6d2e,#f0d38f);box-shadow:0 0 14px #d4af5f}
  #hofGate .g-splash .g-bar b{position:absolute;top:0;bottom:0;width:80px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:gScan 1.4s linear infinite}
  @keyframes gScan{from{left:-80px}to{left:100%}}
  #hofGate .g-meta{display:flex;justify-content:space-between;max-width:620px;margin-top:12px;font:600 12px/1.2 "HOF Tactical",sans-serif;letter-spacing:.24em;color:rgba(244,241,234,.6)}
  #hofGate .g-meta [data-pct]{color:#f0d38f;font-size:20px;letter-spacing:.06em}
  #hofGate .g-tip{margin-top:30px;max-width:620px;font-size:14px;line-height:1.5;color:rgba(244,241,234,.7);min-height:42px}
  #hofGate .g-tip b{display:block;font:700 11px/1 "HOF Tactical",sans-serif;letter-spacing:.3em;color:#d4af5f;margin-bottom:8px}
  #hofGate h2{margin:0 0 6px;font:700 clamp(22px,3vw,34px)/1 "HOF Display","HOF Tactical",sans-serif;letter-spacing:.05em}
  #hofGate p.g-sub{margin:0;color:rgba(244,241,234,.62);font-size:14px;line-height:1.5}
  #hofGate .g-cards{display:grid;grid-template-columns:1fr 1.25fr;gap:16px;margin-top:22px}
  #hofGate .g-card{background:rgba(15,14,11,.9);border:1px solid rgba(216,181,99,.22);padding:22px;display:flex;flex-direction:column;gap:12px;backdrop-filter:blur(6px)}
  #hofGate .g-card.gold{border-color:rgba(212,175,95,.45);box-shadow:inset 0 2px 0 #d4af5f}
  #hofGate .g-card h3{margin:0;font:700 13px/1 "HOF Tactical",sans-serif;letter-spacing:.3em;color:#d4af5f}
  #hofGate .g-card strong{font:700 24px/1.05 "HOF Display","HOF Tactical",sans-serif;letter-spacing:.04em}
  #hofGate .g-card p{margin:0;color:rgba(244,241,234,.62);font-size:13px;line-height:1.55}
  #hofGate .g-card .g-grow{flex:1}
  #hofGate label{display:block;font:600 11px/1 "HOF Tactical",sans-serif;letter-spacing:.26em;color:rgba(244,241,234,.55);margin-bottom:6px}
  #hofGate input{width:100%;box-sizing:border-box;font:500 16px/1.2 "HOF Text",system-ui,sans-serif;color:#fff;background:#000;border:1px solid rgba(244,241,234,.22);padding:12px 12px;outline:none}
  #hofGate input:focus{border-color:#d4af5f;box-shadow:0 0 0 1px #d4af5f}
  #hofGate .g-pw{position:relative}#hofGate .g-pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:rgba(244,241,234,.6);font:700 11px "HOF Tactical",sans-serif;letter-spacing:.2em;cursor:pointer;padding:6px}
  #hofGate .g-btn{font:700 14px/1 "HOF Tactical",sans-serif;letter-spacing:.2em;text-transform:uppercase;padding:15px 18px;border:1px solid rgba(244,241,234,.25);background:rgba(0,0,0,.4);color:#f4f1ea;cursor:pointer;transition:background .15s,border-color .15s}
  #hofGate .g-btn:hover{border-color:#f0d38f}
  #hofGate .g-btn.gold{background:linear-gradient(180deg,#f0d38f,#b8913f);color:#0a0907;border-color:#f0d38f}
  #hofGate .g-btn:disabled{opacity:.45;cursor:default}
  #hofGate .g-row{display:flex;gap:10px;flex-wrap:wrap}#hofGate .g-row>*{flex:1}
  #hofGate .g-link{background:none;border:0;color:#f0d38f;font:600 12px "HOF Tactical",sans-serif;letter-spacing:.16em;cursor:pointer;padding:2px 0;text-align:left}
  #hofGate .g-msg{min-height:18px;font:600 12px/1.4 "HOF Tactical",sans-serif;letter-spacing:.14em;color:#ff8a7a}
  #hofGate .g-msg.ok{color:#9fe0a6}
  #hofGate .g-op{display:grid;grid-template-columns:1.1fr 1fr;gap:16px;margin-top:22px}
  #hofGate .g-preview{position:relative;min-height:250px;background:radial-gradient(ellipse at 50% 120%,rgba(212,175,95,.22),transparent 60%),rgba(10,10,10,.82);border:1px solid rgba(212,175,95,.35);padding:24px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden}
  #hofGate .g-preview .g-swatchbig{position:absolute;right:-40px;top:-40px;width:220px;height:220px;transform:rotate(18deg);opacity:.55;background-size:cover;border:1px solid rgba(244,241,234,.15)}
  #hofGate .g-preview small{font:600 11px/1 "HOF Tactical",sans-serif;letter-spacing:.3em;color:#d4af5f}
  #hofGate .g-preview [data-callsign]{font:700 clamp(30px,4.6vw,52px)/1 "HOF Display","HOF Tactical",sans-serif;letter-spacing:.04em;margin-top:10px;word-break:break-all}
  #hofGate .g-preview [data-uniform]{margin-top:8px;font:600 12px/1 "HOF Tactical",sans-serif;letter-spacing:.24em;color:rgba(244,241,234,.6)}
  #hofGate .g-swatches{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  #hofGate .g-sw{height:58px;border:1px solid rgba(244,241,234,.18);background-size:cover;background-position:center;cursor:pointer;position:relative;padding:0}
  #hofGate .g-sw span{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.65);font:700 10px/1.8 "HOF Tactical",sans-serif;letter-spacing:.16em;color:#f4f1ea}
  #hofGate .g-sw[aria-pressed="true"]{border-color:#f0d38f;box-shadow:0 0 0 2px #d4af5f}
  #hofGate .g-hidden{display:none!important}
  @media (max-width:760px),(max-height:520px){#hofGate{align-items:flex-start}#hofGate .g-cards,#hofGate .g-op{grid-template-columns:1fr 1fr;gap:10px}#hofGate .g-card{padding:14px;gap:8px}#hofGate .g-card strong{font-size:18px}#hofGate .g-btn{padding:11px 12px;font-size:12px}#hofGate input{padding:9px 10px;font-size:15px}#hofGate .g-rule{margin:12px 0}#hofGate .g-preview{min-height:170px}#hofGate .g-sw{height:44px}#hofGate .g-wrap{padding:14px 0}}
  @media (max-height:520px){#hofGate .g-brand{gap:10px}#hofGate .g-brand svg{width:24px;height:31px}#hofGate .g-brand h1{font-size:24px}#hofGate .g-brand small{margin-top:4px;font-size:9px}#hofGate p.g-sub{display:none}#hofGate h2{font-size:18px}#hofGate .g-cards,#hofGate .g-op{margin-top:10px}#hofGate .g-card h3{display:none}#hofGate .g-card p{font-size:12px;line-height:1.4}#hofGate label{margin-bottom:4px}#hofGate .g-splash .g-bar{margin-top:18px}#hofGate .g-tip{margin-top:16px}}
  @media (max-width:520px) and (orientation:portrait){#hofGate .g-cards,#hofGate .g-op{grid-template-columns:1fr}}
  @media (prefers-reduced-motion:reduce){#hofGate .g-splash .g-bar b{animation:none}}
  `;
  const EMBLEM = '<svg aria-hidden="true" viewBox="0 0 54 68"><path d="M2 2 17 12 17 48 2 34Z M20 15 27 20 34 15 34 57 27 66 20 57Z M37 12 52 2 52 34 37 48Z" fill="#d4af5f"/></svg>';

  // Shown before anything else paints, on every launch.
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'hofGate'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Hall of Fame');
  root.innerHTML = `<div class="g-bg"></div><div class="g-wrap">
    <div class="g-brand">${EMBLEM}<div><h1>HALL OF FAME</h1><small>TACTICAL OPERATIONS</small></div></div>
    <div class="g-rule"></div>
    <section class="g-splash" data-view="splash">
      <div class="g-bar"><i data-fill></i><b></b></div>
      <div class="g-meta"><span data-stage>STARTING</span><span data-pct>0%</span></div>
      <div class="g-tip"><b>FIELD NOTE</b><span data-tip></span></div>
    </section>
    <section class="g-hidden" data-view="account"></section>
    <section class="g-hidden" data-view="operator"></section>
  </div>`;
  (document.body || document.documentElement).appendChild(root);
  // Gold dust drifting in the dark, like the gunsmith preview.
  (function dust() {
    const cvs = document.createElement('canvas'); $('.g-bg', root).appendChild(cvs);
    const ctx = cvs.getContext('2d'); if (!ctx) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, motes = [];
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cvs.width = W * dpr; cvs.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, (W * H) / 14000));
      motes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: .6 + Math.random() * 1.6, vx: (Math.random() - .5) * 6, vy: -3 - Math.random() * 9, a: .25 + Math.random() * .6, t: Math.random() * 6.28 }));
    };
    size(); addEventListener('resize', size);
    let last = performance.now();
    const frame = (now) => {
      if (!root.isConnected) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, W, H);
      for (const m of motes) {
        if (!still) { m.x += m.vx * dt; m.y += m.vy * dt; m.t += dt * 1.6; if (m.y < -6) { m.y = H + 6; m.x = Math.random() * W; } if (m.x < -6) m.x = W + 6; else if (m.x > W + 6) m.x = -6; }
        const glow = m.a * (.65 + .35 * Math.sin(m.t));
        ctx.globalAlpha = glow * .35; ctx.fillStyle = '#d4af5f'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 3.2, 0, 6.283); ctx.fill();
        ctx.globalAlpha = glow; ctx.fillStyle = '#f3d38c'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!still) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  })();
  document.documentElement.classList.add('hof-gate-open');

  let tipIndex = Math.floor(Math.random() * TIPS.length);
  const showTip = () => { const el = $('[data-tip]', root); if (el) el.textContent = TIPS[tipIndex++ % TIPS.length]; };
  showTip();
  const tipTimer = setInterval(showTip, 3800);

  function view(name) { root.querySelectorAll('[data-view]').forEach((v) => v.classList.toggle('g-hidden', v.dataset.view !== name)); }

  // ------------------------------------------------------------------ splash
  function paint() {
    const t = target();
    prog.shown += (t - prog.shown) * 0.18;
    if (t >= 100 && prog.shown > 99.4) prog.shown = 100;
    $('[data-fill]', root).style.width = prog.shown.toFixed(1) + '%';
    $('[data-pct]', root).textContent = Math.round(prog.shown) + '%';
    const label = prog.shown >= 100 ? 'READY' : prog.ready ? (prog.assetsTotal && prog.assets < prog.assetsTotal ? 'FIELD ASSETS ' + prog.assets + ' / ' + prog.assetsTotal : 'FINISHING') : prog.label;
    $('[data-stage]', root).textContent = label;
  }

  async function prefetch(list) {
    list = [...new Set(list.filter(Boolean))];
    prog.assetsTotal = list.length;
    let i = 0;
    const worker = async () => { while (i < list.length) { const u = list[i++]; try { const r = await fetch(u, { credentials: 'same-origin' }); if (r.ok) await r.blob(); } catch (_) { /* best effort */ } prog.assets++; } };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  async function splash() {
    const raf = () => { paint(); if (!root.classList.contains('out') && prog.shown < 100) requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    (document.fonts?.ready || Promise.resolve()).then(() => { prog.fonts = true; });
    const fail = () => !!document.getElementById('renderError') && !document.getElementById('renderError').hidden;
    // Wait for the game; give up gracefully after 60 s or if the engine reports an error (its own screen explains).
    for (let t = 0; t < 600 && !(window.hofGame && window.hofGame.ready); t++) { if (fail()) return false; await wait(100); }
    prog.ready = true; prog.stage = STAGES.length;
    await prefetch(window.hofGame?.assets?.() || []);
    prog.fonts = true;
    for (let t = 0; t < 40 && prog.shown < 100; t++) await wait(50);
    prog.shown = 100; paint();
    await wait(250);
    return true;
  }

  // ------------------------------------------------------------------ account
  function account() {
    const v = $('[data-view="account"]', root);
    v.innerHTML = `
      <h2>WELCOME, OPERATOR</h2>
      <p class="g-sub">Choose how you play. A guest can link an email any time in Settings.</p>
      <div class="g-cards">
        <div class="g-card">
          <h3>GUEST</h3>
          <strong>PLAY AS GUEST</strong>
          <p class="g-grow">Jump straight in. Your progress is saved on this device and backed up to a guest account.</p>
          <button class="g-btn" data-act="guest">CONTINUE AS GUEST</button>
        </div>
        <div class="g-card gold">
          <h3>EMAIL ACCOUNT</h3>
          <strong>SIGN IN WITH EMAIL</strong>
          <div><label for="gEmail">EMAIL</label><input id="gEmail" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com"></div>
          <div data-pwrow><label for="gPass">PASSWORD</label><div class="g-pw"><input id="gPass" type="password" autocomplete="current-password" placeholder="8 or more characters"><button type="button" data-act="show">SHOW</button></div></div>
          <div class="g-hidden" data-coderow><label for="gCode">CODE FROM THE EMAIL</label><input id="gCode" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="6-digit code"></div>
          <div class="g-row" data-mainrow><button class="g-btn gold" data-act="signin">SIGN IN</button><button class="g-btn" data-act="create">CREATE ACCOUNT</button></div>
          <div class="g-row g-hidden" data-verifyrow><button class="g-btn gold" data-act="verify">CONFIRM CODE</button><button class="g-btn" data-act="back">BACK</button></div>
          <button class="g-link" data-act="code">FORGOT PASSWORD? EMAIL ME A SIGN-IN CODE</button>
          <div class="g-msg" data-msg role="status"></div>
        </div>
      </div>`;
    view('account');
    const msg = (t, ok) => { const m = $('[data-msg]', v); m.textContent = t || ''; m.classList.toggle('ok', !!ok); };
    const busy = (on) => v.querySelectorAll('button').forEach((b) => { b.disabled = on; });
    const codeMode = (on) => {
      $('[data-coderow]', v).classList.toggle('g-hidden', !on); $('[data-verifyrow]', v).classList.toggle('g-hidden', !on);
      $('[data-mainrow]', v).classList.toggle('g-hidden', on); $('[data-pwrow]', v).classList.toggle('g-hidden', on); $('[data-act="code"]', v).classList.toggle('g-hidden', on);
      if (on) $('#gCode', v).focus();
    };
    const cloud = () => window.hofCloud;
    return new Promise((resolve) => {
      const run = async (fn) => { busy(true); try { await fn(); } catch (e) { msg(String(e?.message === 'off' || e?.message === 'unavailable' ? 'ONLINE ACCOUNTS ARE UNAVAILABLE RIGHT NOW · PLAY AS GUEST' : e?.message === 'offline' ? 'YOU ARE OFFLINE · PLAY AS GUEST' : e?.message || e)); } finally { busy(false); } };
      const finish = async (mode) => { writeGate({ mode }); msg(mode === 'email' ? 'SIGNED IN' : '', true); await wait(mode === 'email' ? 1800 : 0); resolve(mode); };
      v.addEventListener('click', (e) => {
        const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
        const email = $('#gEmail', v).value, pass = $('#gPass', v).value;
        if (a === 'guest') finish('guest');
        else if (a === 'show') { const p = $('#gPass', v); p.type = p.type === 'password' ? 'text' : 'password'; e.target.textContent = p.type === 'password' ? 'SHOW' : 'HIDE'; }
        else if (a === 'signin') run(async () => { msg('SIGNING IN…', true); await cloud().signIn(email, pass); await finish('email'); });
        else if (a === 'create') run(async () => { msg('CREATING ACCOUNT…', true); await cloud().createAccount(email, pass); codeMode(true); msg('CODE SENT · CHECK YOUR EMAIL', true); });
        else if (a === 'code') run(async () => { msg('SENDING CODE…', true); await cloud().sendLoginCode(email); codeMode(true); msg('CODE SENT · CHECK YOUR EMAIL', true); });
        else if (a === 'verify') run(async () => { await cloud().verify($('#gCode', v).value); await finish('email'); });
        else if (a === 'back') { codeMode(false); msg(''); }
      });
      v.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; if (e.target.id === 'gCode') $('[data-act="verify"]', v).click(); else if (e.target.id === 'gPass') $('[data-act="signin"]', v).click(); });
    });
  }

  // ------------------------------------------------------------------ operator
  const CALLSIGNS = ['VIPER', 'RAVEN', 'GHOST', 'SABER', 'NOMAD', 'FALCON', 'ONYX', 'TALON', 'COBRA', 'DRIFT', 'HAVOC', 'REAPER', 'ATLAS', 'WRAITH'];
  const clean = (s) => String(s || '').replace(/[^A-Za-z0-9 _.-]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, 16).toUpperCase();
  function operator() {
    const g = window.hofGame, v = $('[data-view="operator"]', root);
    const ops = g?.operators?.() || [];
    let pick = g?.operator?.() || ops[0]?.id;
    const current = g?.name?.() || '';
    v.innerHTML = `
      <h2>CREATE YOUR OPERATOR</h2>
      <p class="g-sub">Your callsign shows in the lobby, the kill feed and online rooms.</p>
      <div class="g-op">
        <div class="g-preview"><div class="g-swatchbig" data-big></div><small>OPERATOR · LEVEL 01</small><div data-callsign></div><div data-uniform></div></div>
        <div class="g-card">
          <div><label for="gName">CALLSIGN</label><div class="g-row"><input id="gName" maxlength="16" autocomplete="nickname" spellcheck="false" placeholder="3 to 16 letters"><button class="g-btn" data-act="random" style="flex:0 0 auto">RANDOM</button></div></div>
          <div><label>UNIFORM</label><div class="g-swatches">${ops.map((o) => `<button type="button" class="g-sw" data-op="${o.id}" aria-pressed="false" style="background-color:${o.color};${o.tex ? `background-image:url('${o.tex}')` : ''}"><span>${o.name}</span></button>`).join('')}</div></div>
          <div class="g-msg" data-msg role="status"></div>
          <button class="g-btn gold" data-act="enter">ENTER HALL OF FAME ›</button>
        </div>
      </div>`;
    view('operator');
    const name = $('#gName', v);
    name.value = /^DAGGER-9$/i.test(current) ? '' : current;
    const show = () => {
      $('[data-callsign]', v).textContent = clean(name.value).trim() || 'YOUR CALLSIGN';
      const o = ops.find((x) => x.id === pick);
      $('[data-uniform]', v).textContent = o ? o.name : '';
      const big = $('[data-big]', v); big.style.backgroundColor = o?.color || '#222'; big.style.backgroundImage = o?.tex ? `url('${o.tex}')` : 'none';
      v.querySelectorAll('[data-op]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.op === pick)));
    };
    show(); setTimeout(() => name.focus(), 50);
    name.addEventListener('input', () => { const c = clean(name.value); if (c !== name.value) name.value = c; $('[data-msg]', v).textContent = ''; show(); });
    return new Promise((resolve) => {
      v.addEventListener('click', (e) => {
        const op = e.target.closest('[data-op]'); if (op) { pick = op.dataset.op; show(); return; }
        const a = e.target.closest('[data-act]')?.dataset.act;
        if (a === 'random') { name.value = CALLSIGNS[Math.floor(Math.random() * CALLSIGNS.length)] + '-' + (10 + Math.floor(Math.random() * 90)); show(); }
        if (a === 'enter') {
          const n = clean(name.value).trim();
          if (n.length < 3) { $('[data-msg]', v).textContent = 'CALLSIGN NEEDS 3 TO 16 LETTERS OR NUMBERS'; name.focus(); return; }
          g?.setName?.(n); if (pick) g?.setOperator?.(pick);
          try { localStorage.setItem('hof.net.name', n); } catch (_) { /* ignore */ }
          writeGate({ named: true });
          resolve(n);
        }
      });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('[data-act="enter"]', v).click(); });
    });
  }

  function close() {
    clearInterval(tipTimer);
    root.classList.add('out');
    document.documentElement.classList.remove('hof-gate-open');
    setTimeout(() => root.remove(), 650);
  }

  async function run() {
    const ok = await splash();
    if (!ok) { close(); return; }
    let g = readGate();
    if (!g.mode) { await account(); g = readGate(); }
    // A player who never picked a callsign (still the default name) is asked once more.
    if (!g.named || /^(DAGGER-9)?$/i.test(window.hofGame?.name?.() || '')) await operator();
    close();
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
