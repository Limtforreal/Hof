// Background music: plays in the menus, steps back during a match, and a small player at the bottom of the screen names the
// track for a few seconds. Settings > Sound turns it on, off, up and down.
(function (root) {
  'use strict';
  const TRACK = { name: 'The Colors of Wars', file: 'assets/audio/music377/the-colors-of-wars.mp3', cover: 'assets/audio/music377/the-colors-of-wars.webp' };
  const IN_MATCH = .4;   // under steps and gunfire
  const level = (on, master, music, playing) => (on ? Math.min(1, Math.max(0, master) * Math.max(0, music)) * (playing ? IN_MATCH : 1) : 0);
  if (typeof document === 'undefined') { module.exports = { level, TRACK }; return; }

  const el = (id) => document.getElementById(id), body = document.body, html = document.documentElement;
  const song = new Audio(); song.preload = 'auto';
  let loading = null, asking = false, gain = null, ctx = null, now = 0, ramp = 0, bar = null, hide = 0, owed = false;

  const want = () => level(el('musicOn')?.value !== 'off', Number(el('volume')?.value), Number(el('audioMusic')?.value), body.classList.contains('playing'));
  // The iPhone ignores an <audio> element's own volume, so there the sound goes through a gain node.
  song.volume = .5; const fixed = song.volume !== .5; song.volume = 0;
  function put(v) { now = v; if (gain) gain.gain.value = v; else if (!fixed) song.volume = v; }
  function mix() {
    const to = want();
    if (to && song.paused) play();
    if (owed && to && !body.classList.contains('playing')) show();
    if (ramp || to === now) return;
    let at = performance.now();
    ramp = setInterval(() => {
      const to = want(), t = performance.now(), step = (t - at) * .0006; at = t; put(Math.abs(to - now) <= step ? to : now + Math.sign(to - now) * step);
      if (now === to) { clearInterval(ramp); ramp = 0; if (!to) { song.pause(); if (bar) bar.hidden = true; song.currentTime = 0; /* back on: from the start, with its name */ } }
    }, 40);
  }

  // The whole file comes down once, after the lobby is up, and the service worker keeps it: no stream to stall in a match, and it plays offline.
  const load = () => loading ||= fetch(TRACK.file, { priority: 'low' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then((b) => { song.src = URL.createObjectURL(b); }).catch(() => { setTimeout(() => { loading = null; }, 30000); });

  // Browsers allow sound only after the player touched the page: this is asked again on every touch until it plays.
  async function play() {
    if (asking || !song.paused || document.hidden || !want() || !root.hofGame?.ready || html.classList.contains('hof-gate-open')) return;
    if (!song.src) { load().then(() => song.src && play()); return; }
    asking = true;
    const fresh = !song.currentTime;
    try {
      if (fixed && !ctx) {
        if (navigator.audioSession) navigator.audioSession.type = 'ambient';   // the silent switch still silences the game
        ctx = new (root.AudioContext || root.webkitAudioContext)(); gain = ctx.createGain(); gain.gain.value = 0;
        ctx.createMediaElementSource(song).connect(gain).connect(ctx.destination);
      }
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
      await song.play();
      if (navigator.mediaSession && root.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: TRACK.name, artist: 'HALL OF FAME', artwork: [{ src: TRACK.cover, sizes: '112x112', type: 'image/webp' }] });
      if (fresh) show();
      mix();
    } catch (_) { /* not allowed yet: the next touch asks again */ } finally { asking = false; }
  }

  // Never over a match's health and stick: a track that starts there is named back in the lobby.
  function show() {
    owed = body.classList.contains('playing'); if (owed) return;
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'hofMusic'; bar.className = 'nx-ar-skip'; bar.hidden = true; bar.setAttribute('role', 'status');
      bar.innerHTML = `<img alt="" src="${TRACK.cover}" width="44" height="44"><b>${TRACK.name}</b><i aria-hidden="true"><i></i><i></i><i></i><i></i></i>`;
      body.append(bar);
    }
    const gun = document.querySelector('#hs .hs-gun')?.getBoundingClientRect();   // the lobby's gun card has this corner: sit on top of it
    bar.style.bottom = gun?.height ? innerHeight - gun.top + 10 + 'px' : '';
    clearTimeout(hide); bar.hidden = true; void bar.offsetWidth; bar.classList.remove('out'); bar.hidden = false;
    hide = setTimeout(() => { bar.classList.add('out'); hide = setTimeout(() => { bar.hidden = true; }, 450); }, 5000);
  }

  song.addEventListener('ended', () => { song.currentTime = 0; play(); });
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) root.addEventListener(e, () => { if (song.paused) play(); else if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }, { capture: true, passive: true });
  for (const id of ['volume', 'audioMusic', 'musicOn']) for (const e of ['input', 'change']) el(id)?.addEventListener(e, mix);
  document.addEventListener('visibilitychange', () => { if (document.hidden) song.pause(); else play(); });
  const watch = new MutationObserver(mix), classes = { attributes: true, attributeFilter: ['class'] };
  watch.observe(body, classes); watch.observe(html, classes);   // a match starts or ends, the sign-in screen closes
  // Android's app may start by itself; elsewhere this only brings the file down before the first touch.
  const wait = setInterval(() => { if (root.hofGame?.ready) { clearInterval(wait); play(); } }, 500);
  root.hofMusic = { song, show, get level() { return now; } };
})(typeof window !== 'undefined' ? window : globalThis);
