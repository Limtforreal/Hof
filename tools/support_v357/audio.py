"""Sounds of the called-in aircraft (original work, made from noise and tones, no recordings).

Run: python3 tools/support_v357/audio.py
Writes assets/audio/support357/jet.mp3 (one low pass, overhead at 2.0 s) and rotor.mp3 (a loop of LOOP_SECONDS.rotor with the
lead-in the game's looper skips)."""
import os, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/audio/support357'); SR = 44100
rng = np.random.default_rng(357)
def band(x, lo, hi, n=2): return sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
def low(x, f, n=2): return sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
def save(name, x, kbps):
    x = np.tanh(x / np.abs(x).max() * 1.5) * .89 / np.tanh(1.5)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1] if x.ndim > 1 else 1), '-i', '-', '-b:a', kbps, os.path.join(OUT, name)], input=x.astype('<f4').tobytes(), check=True)

def jet(seconds=6.2, over=2.0, height=38, speed=95):
    """What stands on the ground hears: distance, the delay of sound, the comb of the ground echo, highs lost in the air."""
    n = int(SR * seconds); t = np.arange(n) / SR; dt = t - over
    d = np.sqrt(height ** 2 + (speed * dt) ** 2); toward = np.clip(-speed * dt / d, -1, 1)           # 1 coming, -1 going
    src = rng.standard_normal(n + SR); warp = np.cumsum(1 / (1 - .27 * toward)) ; src = np.interp(warp / warp[-1] * (n + SR - 1), np.arange(n + SR), src)
    hiss, roar, rumble = band(src, 1800, 7500), band(src, 220, 1500), low(rng.standard_normal(n), 170)
    near = (height / d); out = hiss * near ** 2.6 * (.55 + .45 * toward) * .9 + roar * near ** 1.5 * (1.0 - .25 * toward) * 1.5
    behind = np.clip((dt + .15) / .5, 0, 1); out += rumble * near ** .8 * behind * 5.5                  # the exhaust is loudest once it is past
    crackle = low(np.sign(rng.standard_normal(n)) * (rng.random(n) < .004) * 9, 1400); out += crackle * near ** 1.2 * behind * 1.6
    delay = (12 + 60 * np.abs(dt)) / 340 / 12; out += .55 * np.interp(t - delay, t, out)                 # ground echo: the sweeping whoosh
    whine = np.sin(2 * np.pi * np.cumsum(2300 / (1 - .27 * toward)) / SR) * near ** 3 * (.5 + .5 * toward) * .05; out += whine
    pan = np.clip(-toward * .5, -.5, .5); env = np.clip(t / .3, 0, 1) * np.clip((seconds - t) / 1.2, 0, 1)
    out = out * env; return np.stack([out * np.sqrt(.5 - pan / 2), out * np.sqrt(.5 + pan / 2)], 1)

def rotor(loop=4.0, blades=11.0, lead=.15):
    """Blade slap at a whole number of beats a loop, wash between the beats, gearbox whine. Everything repeats exactly."""
    n = int(SR * loop); t = np.arange(n) / SR; ph = (t * blades) % 1
    def noise(lo, hi):                                                                                      # circular noise, no seam
        f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(rng.standard_normal(n)); return np.fft.irfft(s * np.exp(-((np.log(np.maximum(f, 1)) - np.log(np.sqrt(lo * hi))) / np.log(hi / lo) * 1.6) ** 2), n)
    uneven = 1 + .16 * np.cos(2 * np.pi * t * blades / 4)
    slap = np.exp(-ph * 9) * (1 - np.exp(-ph * 120)); wash = .35 + .65 * np.exp(-((ph - .25) / .3) ** 2)
    norm = lambda x: x / np.std(x)
    x = norm(noise(60, 260)) * slap * uneven * 2.4 + norm(noise(400, 1800)) * slap * uneven * .75 + norm(noise(200, 2500)) * wash * .26
    x += np.sin(2 * np.pi * 88 * t * 1.0) * slap * 1.3
    for f, a in ((612, .05), (1224, .035), (2750, .02)): x += a * np.sin(2 * np.pi * round(f * loop) / loop * t) * (1 + .3 * np.sin(2 * np.pi * t * .5))
    return np.concatenate([x[-int(SR * lead):], x, x[:int(SR * .25)]])

os.makedirs(OUT, exist_ok=True); save('jet.mp3', jet(), '96k'); save('rotor.mp3', rotor(), '80k')
