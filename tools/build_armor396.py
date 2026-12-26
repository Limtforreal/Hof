"""The sound of the armour breaking (3.96): a dull steel blow, heavy glass on it, then small pieces falling.
Sources: Kenney "Impact Sounds" (CC0). Usage: build_armor396.py <folder with the impact sounds> <out.mp3>"""
import subprocess, sys
import numpy as np
SRC, OUT = sys.argv[1:3]
SR = 44100
def take(name, rate=1.0):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{name}.mp3', '-ac', '1', '-af', f'asetrate={int(SR * rate)},aresample={SR}', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).copy()
    a = a[np.argmax(np.abs(a) > .02 * np.abs(a).max()):]          # the blow itself, no lead-in
    return a / np.abs(a).max()
rng = np.random.default_rng(396)
mix = np.zeros((int(SR * 1.35), 2), np.float32)
def put(a, at, level, pan=0.0):
    i = int(at * SR); a = a[:len(mix) - i] * level
    mix[i:i + len(a), 0] += a * np.sqrt((1 - pan) / 2); mix[i:i + len(a), 1] += a * np.sqrt((1 + pan) / 2)
put(take('impactPlate_heavy_000', .72), 0, .9)
put(take('impactGlass_heavy_000', .78), .004, 1.0, -.25)
put(take('impactGlass_heavy_002', .92), .03, .85, .3)
put(take('impactGlass_medium_001', 1.0), .085, .6, -.45)
t = np.arange(int(SR * .32)) / SR
put(np.sin(2 * np.pi * (48 * t + 60 * (1 - np.exp(-t * 28)) / 28)) * np.exp(-t * 13), 0, .75)
# Splinters: dry little cracks high up, dense at first, then thinning out. A few of them ring.
for k in range(120):
    at = .01 + rng.exponential(.2)
    if at > 1.0: continue
    n = int(SR * rng.uniform(.004, .02)); a = np.diff(rng.normal(size=n + 2), 2) * np.exp(-np.arange(n) / n * 5)
    put((a / np.abs(a).max()).astype(np.float32), at, rng.uniform(.05, .3) * np.exp(-2.2 * at), rng.uniform(-.9, .9))
for k in range(9):
    at = .14 + rng.uniform(0, .75); put(take(f'impactGlass_light_00{k % 5}', rng.uniform(1.5, 2.6)), at, .2 * np.exp(-2 * at), rng.uniform(-.8, .8))
mix *= np.minimum(1, (len(mix) - np.arange(len(mix))) / (SR * .25))[:, None]
mix = np.tanh(mix * 1.5); mix *= .89 / np.abs(mix).max()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '112k', OUT], input=mix.astype(np.float32).tobytes(), check=True)
