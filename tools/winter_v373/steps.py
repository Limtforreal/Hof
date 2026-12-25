"""Boots and slides on trodden snow (v373) -> assets/audio/winter373. Synthesised with the tools of audio_v332.

Snow squeaks instead of ringing: the boot sinks for a tenth of a second while thousands of grains break, then the toe turns out of it.
Run: python3 tools/winter_v373/steps.py
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio_v332'))
import build_moves as m  # noqa: E402
import build_guns as g  # noqa: E402
import numpy as np  # noqa: E402
from build_guns import ROOT, SR, balance, filt, finish, grains, noise, rng  # noqa: E402


def step(n=int(.36 * SR)):
    toe, k = rng.uniform(.13, .16), rng.uniform(.92, 1.08)
    press = m.hump(n, .055, .042) + .55 * m.hump(n, toe + .03, .030)
    crunch = m.unit(filt(noise(n), 'bandpass', (900 * k, 4200 * k)) * press * m.rough(n, 210, .92), .12)
    squeak = m.unit(filt(noise(n), 'bandpass', (520 * k, 880 * k)) * press * m.rough(n, 95, .95), .12)
    x = .62 * m.thud(n, 170 * k, .026) + 1.0 * crunch + .42 * squeak + .55 * m.unit(grains(n, 150, .012, .060, 3300 * k), .1)
    return finish(np.tanh(balance(x, (-14, -7.5, -4.6, -5.0, -9)) / np.abs(x).max() * 1.7), fade=.06)


m.SLIDES['snow'] = dict(bands=((700, 3600, 1.0), (260, 900, .55), (3500, 9000, .42)), grit=(700, 3100, .9), balance=(-14, -7, -4.6, -5.0, -8.5))
g.OUT = out = ROOT + '/assets/audio/winter373'
os.makedirs(out, exist_ok=True)
for i in range(4):
    g.save(f'step_snow_{i}', step(), '80k', 1)
g.save('slide_snow', m.slide('snow'), '80k', 1)
