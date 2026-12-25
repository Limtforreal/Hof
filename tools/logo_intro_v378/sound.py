"""The logo intro's sound, made from nothing (48 kHz stereo): the turning blade, metal driven in, the lock, a low swell, a bright ring.

    python sound.py <out.wav>"""
import sys, wave
import numpy as np
import timing as T
SR = 48000; N = int(T.END / 60 * SR); rng = np.random.default_rng(378); t = np.arange(N) / SR; at = lambda f: f / 60
out = np.zeros((N, 2))

def band(x, lo, hi):        # smooth edges, no ringing
    f = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6); return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def add(x, start, gain, pan=0.):
    i = int(start * SR); x = x[:max(0, N - i)].copy(); m = min(len(x), int(.04 * SR)); x[-m:] *= np.linspace(1, 0, m) if m > 1900 else 1      # nothing stops with a click
    a = (pan + 1) * np.pi / 4
    out[i:i + len(x), 0] += x * gain * np.cos(a) * 1.414; out[i:i + len(x), 1] += x * gain * np.sin(a) * 1.414
def noise(sec): return rng.standard_normal(int(sec * SR))
def fade(x, a=.004, b=.02):
    n, m = max(1, int(a * SR)), max(1, int(b * SR)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def metal(base, sec, ring, partials=(1, 1.483, 1.931, 2.547, 3.274, 4.117, 5.43)):     # a struck plate: partials that are not a chord
    u = np.arange(int(sec * SR)) / SR
    return sum(np.sin(2 * np.pi * base * p * u + i * 1.7) * np.exp(-u * ring * (1 + .55 * i)) / (1 + .6 * i) for i, p in enumerate(partials))

# The falling piece turns: one whoosh each time a face goes by, closer and closer to the ear.
cut, touch, lock = at(T.CUT), at(T.TOUCH), at(T.LOCK)
turn = np.pi / .34 / 60
for i in range(6):
    s = i * turn + .02
    if s > cut + .05: break
    n = noise(.16); u = np.linspace(0, 1, len(n)); add(fade(band(n, 260 + 90 * i, 1500 + 420 * i) * np.sin(np.pi * u) ** 2), s, .10 + .035 * i, (-.5, .5)[i % 2])
u = np.linspace(0, 1, int((lock + .02) * SR)); rise = band(noise(lock + .02), 180, 3400) * u ** 2.6; add(fade(rise, .02, .03), 0, .20)
u = np.linspace(0, 1, int(lock * SR)); f = 46 + 58 * u ** 2; add(np.sin(2 * np.pi * np.cumsum(f) / SR) * u ** 1.5 * .5, 0, .30)

# Steel along steel while it goes in.
n = noise(lock - touch + .03); u = np.linspace(0, 1, len(n)); chatter = .6 + .4 * np.sign(np.sin(2 * np.pi * (90 * u + 70 * u * u)))
add(fade(band(n, 1900, 8200) * chatter * (.35 + .65 * u)), touch, .115, -.15); add(fade(band(noise(lock - touch), 600, 1700) * np.linspace(.3, 1, int((lock - touch) * SR))), touch, .10, .2)
add(metal(1180, .5, 16), touch, .055, -.4); add(metal(1330, .5, 16), touch + .008, .05, .4)

# The lock: a body, a click, two plates, a short room.
u = np.arange(int(1.1 * SR)) / SR
add(np.sin(2 * np.pi * (41 * u + 5.2 * (1 - np.exp(-u * 26)))) * np.exp(-u * 4.6), lock, .74); add(fade(band(noise(.2), 70, 900) * np.exp(-np.linspace(0, 9, int(.2 * SR))), .001), lock, .62)
add(fade(band(noise(.03), 1800, 9000) * np.exp(-np.linspace(0, 7, int(.03 * SR))), .0005, .004), lock, .30)
add(metal(412, 1.6, 4.2), lock, .13, -.25); add(metal(547, 1.4, 5), lock + .012, .10, .28); add(metal(1610, .9, 9), lock + .02, .035)
tail = np.exp(-np.linspace(0, 6.4, int(1.5 * SR)))
for pan in (-1, 1): add(fade(band(noise(1.5), 140, 2600) * tail, .012), lock + .015, .075, pan)

# Two low fifths open under the finished logo, and close by the last frame.
start = lock + .1; sec = at(T.END) - start; u = np.arange(int(sec * SR)) / SR; env = np.minimum(1, u / .7) ** 1.5 * np.clip((sec - u) / 1.5, 0, 1) ** 1.6
for hz, g in ((55, .5), (82.41, .34), (110, .3), (164.81, .16), (220, .09), (277.18, .05)):
    for d, pan in ((-.13, -.6), (.17, .6)): add(np.sin(2 * np.pi * (hz + d) * u + hz) * (1 + .25 * np.sin(2 * np.pi * .31 * u + hz)) * env, start, .105 * g, pan)
# The line of light: a thin shimmer that crosses with it.
a, b = at(T.SWEEP[0]), at(T.SWEEP[1]); m = int((b - a + .5) * SR); u = np.arange(m) / SR
for i, hz in enumerate((1760, 2217.5, 2637, 3520)):
    s = i * (b - a) / 5; k = np.clip(u - s, 0, None); add(np.sin(2 * np.pi * hz * k) * np.exp(-k * 7) * (1 - np.exp(-k * 90)) * (u >= s), a, .021, -.7 + i * .46)

out -= out.mean(0); peak = np.abs(out).max(); out = np.tanh(out / peak * 1.5) / np.tanh(1.5) * .84
out[-int(.02 * SR):] *= np.linspace(1, 0, int(.02 * SR))[:, None]
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
