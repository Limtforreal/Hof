// 3.94: sound that never started or died on an iPhone. The context wakes on the end of a touch, a frozen one is replaced,
// and a sound whose download failed is asked for again.
const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict');
const js = fs.readFileSync(__dirname + '/../src/aegis-2.4.6.js', 'utf8'), music = fs.readFileSync(__dirname + '/../src/hof-music-1.0.js', 'utf8');
let now = 1000, gesture = false, made = [], asked = {}, ok = false;
const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = () => new Proxy({ connect() {}, disconnect() {}, start() {}, stop() {} }, { get(t, k) { return k in t ? t[k] : t[k] = param(); }, set(t, k, v) { t[k] = v; return true; } });
class AC {
  constructor() { made.push(this); this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 8000; this.destination = node(); for (const k of ['Gain', 'DynamicsCompressor', 'BufferSource', 'BiquadFilter', 'StereoPanner', 'Oscillator', 'Convolver']) this['create' + k] = node; }
  createBuffer(c, n) { const d = Array.from({ length: c }, () => new Float32Array(n)); return { getChannelData: (i) => d[i] }; }
  decodeAudioData() { return Promise.resolve(this.createBuffer(1, 10)); }
  resume() { if (gesture) this.state = 'running'; return gesture ? Promise.resolve() : Promise.reject(new Error('NotAllowed')); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const box = vm.createContext({ modules: {}, window: { AudioContext: AC }, Date: { now: () => now }, fetch: async (u) => { asked[u] = (asked[u] || 0) + 1; return { ok, arrayBuffer: async () => 0 }; }, console });
vm.runInContext(js.slice(js.indexOf("modules['combat-audio.js']="), js.indexOf("modules['support-arm.js']=")), box);
(async () => {
  const flush = () => new Promise((r) => setImmediate(() => setImmediate(r)));
  const a = box.modules['combat-audio.js'].createCombatAudio(() => ({ master: 1 }));
  a.unlock(); await flush(); assert.equal(made[0].state, 'suspended', 'a finger landing is not enough');
  now += 80; gesture = true; a.unlock(); assert.equal(made[0].state, 'running', 'the finger leaving the glass starts it'); assert.equal(made.length, 1);
  const most = () => Math.max(...Object.values(asked)), shots = () => { for (let i = 0; i < 20; i++) a.shot('ar', false, false, 'ak47'); }; now += 1000; made[0].currentTime = 1; a.unlock(); shots(); await flush(); assert.equal(most(), 1, 'a failed sound is not asked for at once');
  ok = true; now += 6000; made[0].currentTime = 7; a.unlock(); shots(); await flush(); assert.equal(most(), 2, 'but it is a few seconds later'); assert.equal(made.length, 1, 'a clock that moves is left alone');
  now += 5000; a.unlock(); assert.equal(made[0].state, 'closed', 'a frozen context goes'); assert.equal(made.length, 2); assert.equal(made[1].state, 'running');
  for (const e of ['pointerup', 'touchend', 'click']) assert(js.includes("'" + e + "'"), e);
  assert(/for\(const e of \['pointerdown','pointerup','touchend','click','keydown'\]\)listen\(window,e,\(\)=>combatAudio\.unlock/.test(js));
  assert(/audioSession\.type = 'playback'/.test(music) && !/'ambient'/.test(music), 'the silent switch does not mute the game');
  assert(music.indexOf('audioSession.type') < music.indexOf('new Audio()'));
  console.log('PASS sound 394');
})().catch((e) => { console.error(e); process.exit(1); });
