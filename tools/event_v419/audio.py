"""Sounds of the B-Day event (original work, made from noise and tones, no recordings).

Run: python3 tools/event_v419/audio.py
Writes assets/audio/event419/engine.mp3 (a piston engine, a loop of LOOP_SECONDS.engine with the lead-in the game's looper skips)
and rocket.mp3 (a rocket coming in; it lands at 2.6 s, ROCKET.fly of event419.js)."""
import os, subprocess
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/audio/event419'); SR = 44100
rng = np.random.default_rng(419)
def save(name, x, kbps):
    x = np.tanh(x / np.abs(x).max() * 1.4) * .85 / np.tanh(1.4)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', kbps, os.path.join(OUT, name)], input=x.astype('<f4').tobytes(), check=True)

def engine(loop=4.0, lead=.15):
    """Twelve cylinders that never fire quite alike, three blades, exhaust noise that opens with every beat. Everything repeats exactly."""
    n = int(SR * loop); t = np.arange(n) / SR; x = np.zeros(n)
    turn = 21.0                                                                                             # crank turns a second; whole number a loop
    for k in range(1, 61):                                                                                  # half orders: what makes it growl
        f = turn * k / 2; a = 1 / k ** .85 * (3.2 if k % 12 == 0 else 1.9 if k % 6 == 0 else 1.2 if k % 3 == 0 else .35 + .4 * rng.random())
        x += a * np.sin(2 * np.pi * f * t + rng.random() * 6.283)
    def noise(lo, hi):
        f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(rng.standard_normal(n)); y = np.fft.irfft(s * ((f > lo) & (f < hi)) / np.maximum(f, 60) ** .5, n); return y / y.std()
    beat = .5 + .5 * np.cos(2 * np.pi * turn * 3 * t); x = x / x.std() + noise(120, 2400) * (.25 + .55 * beat ** 3) + noise(1500, 6000) * .10
    x *= 1 + .07 * np.sin(2 * np.pi * .5 * t) + .05 * np.sin(2 * np.pi * 1.25 * t)
    return np.concatenate([x[-int(SR * lead):], x, x[:int(SR * .25)]])

def rocket(seconds=2.6):
    n = int(SR * seconds); t = np.arange(n) / SR; u = t / seconds
    hiss = sosfilt(butter(2, [500, 5200], 'band', fs=SR, output='sos'), rng.standard_normal(n)); roar = sosfilt(butter(2, [90, 500], 'band', fs=SR, output='sos'), rng.standard_normal(n))
    f = 1750 - 950 * u ** 2; scream = np.sin(2 * np.pi * np.cumsum(f) / SR + 1.5 * np.sin(2 * np.pi * 31 * t))
    env = .06 + .94 * u ** 2.6; return (hiss * .8 + roar * 1.6 + scream * .16) * env * np.clip(t / .15, 0, 1) * np.clip((seconds - t) / .03, 0, 1)

os.makedirs(OUT, exist_ok=True); save('engine.mp3', engine(), '72k'); save('rocket.mp3', rocket(), '64k')
