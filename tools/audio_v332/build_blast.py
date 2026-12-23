"""Builds assets/audio/frag342: the grenade's pin, throw, bounces and blast.

The blast is layered from the CC0 firearm recordings in takes/, slowed right down: a shotgun and a rifle at a third of their
speed give the crack and the pressure, their distant takes give the roll, and earth rains down after it. The small sounds are
synthesised. Run: python3 tools/audio_v332/build_blast.py [outDir]
"""
import os
import sys

import numpy as np

import build_guns as g
from build_guns import ROOT, SR, balance, filt, finish, fit, grains, lift, modes, noise, pitch, rng, sweep, take
from build_moves import env, hump, thud, unit

OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT + '/assets/audio/frag342'


def blast(i):
    n = int(2.6 * SR); t = np.arange(n) / SR; hold = lambda tau: np.exp(-t / tau)
    crack = unit(filt(fit(take('shotgun', 'near', i), n), 'highpass', 900) * hold(.014), .02)
    front = unit(filt(lift(pitch(take('sniper', 'near', i), .40, n), .8, 34) + .8 * lift(pitch(take('shotgun', 'near', i + 1), .34, n), .8, 34), 'lowpass', 5200) * hold(.17))
    body = unit(filt(lift(pitch(take('shotgun', 'mid', i), .36, n), .82, 36), 'lowpass', 1700) * hold(.36), .1)
    roll = unit(filt(lift(pitch(take('sniper', 'mid', i), .42, n), .75, 32), 'bandpass', (70, 2600)) * hold(.75) * np.minimum(1, t / .05), .3)
    sub = unit(np.tanh(2 * sweep((74, 27), .10, .30, n)), .1)
    earth = unit(grains(n, 260, .22, .42, 1500) + .7 * grains(n, 90, .30, .5, 700), .4)
    x = balance(.8 * crack + 1.05 * front + .95 * body + .42 * roll + .85 * sub, (-6.8, -4.0, -6.6, -10, -14))
    x = np.tanh(x / np.abs(x).max() * 3.4) + .055 * earth                 # driven hard, so a phone speaker still shows the low end
    return finish(np.tanh(x / np.abs(x).max() * 1.7), fade=.7)


def far():
    n = int(3.0 * SR); t = np.arange(n) / SR
    x = unit(filt(lift(pitch(take('shotgun', 'mid', 1), .30, n), .8, 34) + lift(pitch(take('sniper', 'mid', 1), .34, n), .8, 34), 'lowpass', 900) * np.exp(-t / .75) * np.minimum(1, t / .012), .3)
    return finish(np.tanh(balance(x, (-5, -3.4, -8, -18, -34)) / np.abs(x).max() * 1.6), fade=.9)


def small():
    out = {}
    n = int(.42 * SR); t = np.arange(n) / SR
    click = lambda at, f, tau: filt(noise(n), 'bandpass', (f * .6, f * 1.5)) * env(n, tau, at)
    ring = modes([(2870, 1, .060), (4410, .7, .045), (6350, .4, .030), (1730, .35, .050)], n)
    out['pin'] = 1.0 * unit(click(.02, 3200, .006), .02) + .5 * unit(filt(noise(n), 'bandpass', (1800, 5200)) * hump(n, .07, .022), .04) + .55 * unit(np.roll(ring, int(.115 * SR), 1) * (t > .115), .06) + .8 * unit(click(.115, 4200, .004), .02)
    n = int(.36 * SR)
    air = sum(filt(noise(n), 'bandpass', (f * .7, f * 1.5)) * hump(n, at, w) for f, at, w in [(420, .07, .05), (900, .10, .045), (1700, .13, .04)])
    out['toss'] = .9 * unit(air, .12) + .35 * unit(click(.10, 3600, .005)[:, :n], .02)
    for i in range(3):
        n = int(.30 * SR); k = rng.uniform(.92, 1.10)
        # A full steel ball: a dull knock with only a trace of ring.
        body = modes([(f * k, a, d) for f, a, d in [(520, 1, .020), (890, .8, .016), (1510, .45, .012), (2640, .25, .010)]], n)
        out[f'bounce_{i}'] = .9 * unit(filt(noise(n), 'bandpass', (500, 4200)) * env(n, .005), .02) + .8 * unit(body, .03) + .8 * thud(n, 420, .022) + .12 * unit(grains(n, 26, .03, .05, 2200), .1)
    return {k: finish(np.tanh(x / np.abs(x).max() * 1.4), fade=.03) for k, x in out.items()}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); g.OUT = OUT
    for i in range(2):
        g.save(f'blast_{i}', blast(i), '112k', 2)
    g.save('blast_far', far(), '64k', 1)
    for name, x in small().items():
        g.save(name, x, '80k', 1)
    print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
