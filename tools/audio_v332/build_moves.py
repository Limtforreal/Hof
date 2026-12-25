"""Builds assets/audio/moves334: boots on five surfaces, gear and slides (reloads: build_reload.py).

All synthesised here.

A running step is not one tick: the heel brings the body's weight, the sole slaps, grit grinds, then the toe pushes off.
A slide starts with the body hitting the ground and grinds until it stops.
Run: python3 tools/audio_v332/build_moves.py [outDir]
"""
import os
import sys

import numpy as np

import build_guns as g
from build_guns import ROOT, SR, balance, filt, finish, grains, modes, noise, rng

OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT + '/assets/audio/moves334'


def unit(x, seconds=.06):
    """Loudest stretch of that length at RMS 1, wherever in the file it is."""
    k = min(int(seconds * SR), x.shape[1])
    power = np.cumsum(np.pad((x ** 2).mean(0), (1, 0)))
    return x / (np.sqrt((power[k:] - power[:-k]).max() / k) + 1e-9)


def env(n, tau, at=0.0, attack=.0008):
    t = np.arange(n) / SR - at
    return np.where(t < 0, 0, np.minimum(1, t / attack) * np.exp(-np.maximum(t, 0) / tau))


def thud(n, top, tau, at=0.0):
    """Weight, as noise: a sine gliding down reads as a "woop", and two in a row are worse."""
    return unit(filt(filt(noise(n), 'lowpass', top), 'highpass', 55) * env(n, tau, at, attack=.002), .03)


def hump(n, at, width):
    return np.exp(-((np.arange(n) / SR - at) / width) ** 2)


def rough(n, rate, depth):
    """Friction is never even: it catches and lets go."""
    m = np.abs(filt(rng.standard_normal((1, n)), 'lowpass', rate))
    return 1 - depth + depth * m / m.mean()


def shift(x, at):
    k = int(at * SR)
    return np.pad(x, ((0, 0), (k, 0)))[:, :x.shape[1]]


def jitter(partials, k):
    return [(f * k * rng.uniform(.985, 1.015), a * rng.uniform(.7, 1.2), d) for f, a, d in partials]


# weight: top of the heel thud (Hz) and level; slap: band of the sole; scuff: band, level and length (s) of the grind;
# grit: grains, centre (Hz), level; ring: what the ground itself answers with, and its level.
SURFACES = {
    'asphalt': dict(weight=(230, 1.0), slap=(420, 2600, .85), scuff=(1300, 6200, .34, .060), grit=(26, 3600, .34), ring=None, balance=(-11, -4.8, -5.4, -6.6, -12)),
    'dirt': dict(weight=(200, 1.0), slap=(260, 1500, .75), scuff=(700, 4200, .42, .085), grit=(85, 2700, .75), ring=None, balance=(-10, -4.6, -5.6, -6.8, -10.5)),
    'wood': dict(weight=(270, .9), slap=(380, 2100, .80), scuff=(1000, 4600, .22, .050), grit=(8, 3000, .14), ring=([(148, 1, .040), (232, .9, .034), (391, .7, .024), (640, .4, .016)], .45), balance=(-13, -4.2, -4.8, -8.5, -16)),
    'metal': dict(weight=(250, .85), slap=(520, 3200, .85), scuff=(1500, 6000, .22, .045), grit=(10, 4200, .16), ring=([(176, .9, .050), (287, 1, .056), (463, .9, .046), (811, .6, .034), (1290, .45, .025), (2140, .25, .016)], .42), balance=(-13, -5.4, -4.4, -6.6, -12.5)),
    'wet': dict(weight=(220, .95), slap=(380, 2900, .90), scuff=(1500, 7000, .52, .080), grit=(16, 3400, .18), ring=None, splash=1, balance=(-12, -5.6, -5.6, -5.6, -9)),
}


def step(s, n=int(.34 * SR)):
    toe, k = rng.uniform(.062, .082), rng.uniform(.92, 1.08)
    top, w = s['weight']
    a, b, slap = s['slap']
    lo, hi, scuff, hold = s['scuff']
    x = w * thud(n, top * k, .020) + slap * unit(filt(noise(n), 'bandpass', (a * k, b * k)) * env(n, .011), .03)
    x += .25 * w * thud(n, top * 1.4 * k, .010, toe) + .42 * slap * unit(filt(noise(n), 'bandpass', (a * 1.4, b * 1.3)) * env(n, .012, toe), .1)
    x += scuff * unit(filt(noise(n), 'bandpass', (lo, hi)) * hump(n, .030 + hold * .5, hold * .55) * rough(n, 90, .7), .15)
    count, centre, grit = s['grit']
    x += grit * unit(grains(n, count, .006, .034, centre), .1)
    if s['ring']:
        partials, level = s['ring']
        hit = modes(jitter(partials, k), n)
        x += level * unit(hit + .35 * shift(hit, toe), .06)
    if s.get('splash'):
        x += .70 * unit(filt(noise(n), 'bandpass', (1800, 9000)) * hump(n, .045, .035), .15)
    x = balance(x, s['balance'])
    return finish(np.tanh(x / np.abs(x).max() * 1.7), fade=.05)


def gear(n=int(.24 * SR)):
    """Sleeves, vest and sling moving with a running step."""
    at = rng.uniform(.045, .070)
    cloth = filt(noise(n), 'bandpass', (420, 3200)) * (hump(n, at, .030) + .5 * hump(n, at + .075, .026)) * rough(n, 70, .6)
    buckle = modes(jitter([(1480, .6, .012), (2350, 1, .010), (3720, .7, .007), (5200, .3, .005)], rng.uniform(.85, 1.15)), n)
    x = unit(cloth, .15) + .20 * shift(unit(buckle, .03), at + rng.uniform(0, .04)) + .13 * shift(unit(buckle, .03), at + rng.uniform(.06, .1)) + .35 * unit(filt(noise(n), 'lowpass', 380) * hump(n, at, .028), .15)
    return finish(np.tanh(x / np.abs(x).max() * 1.4), fade=.05)


SLIDES = {'hard': dict(bands=((900, 5200, 1.0), (300, 1300, .75), (3500, 9500, .28)), grit=(120, 3400, .50), balance=(-13, -6.2, -4.8, -5.2, -10.5)),
          'dirt': dict(bands=((500, 2600, 1.0), (220, 900, .8), (2600, 7500, .30)), grit=(330, 2500, .85), balance=(-11, -5.4, -5, -5.8, -9.5)),
          'metal': dict(bands=((700, 3800, .9), (260, 1100, .8), (3000, 8000, .28)), grit=(60, 4200, .28), ring=[(212, 1, .16), (341, .9, .15), (587, .7, .11), (1012, .4, .07)], balance=(-14, -5.6, -4.2, -5.6, -11.5)),
          'wet': dict(bands=((1100, 6500, 1.0), (350, 1500, .6), (4000, 11000, .5)), grit=(50, 3400, .22), splash=1, balance=(-13, -6.6, -5.6, -4.8, -8.5))}


def slide(name, n=int(1.0 * SR)):
    s = SLIDES[name]
    t = np.arange(n) / SR
    speed = np.clip(1 - t / .90, 0, 1) ** .8 * np.minimum(1, t / .030)
    drop = 1.0 * thud(n, 210, .034) + .8 * unit(filt(noise(n), 'bandpass', (180, 1300)) * env(n, .028)) + .30 * unit(gear(n), .2)
    # the grind loses its brightness as the body slows
    grind = sum(w * unit(filt(noise(n), 'bandpass', (a, b)), .5) * speed ** p for (a, b, w), p in zip(s['bands'], (1.1, .8, 2.0))) * rough(n, 38, .55) * rough(n, 9, .35)
    count, centre, level = s['grit']
    chips = grains(n, count, .02, .30, centre)
    x = 1.25 * drop + .62 * grind + level * .8 * unit(chips, .6) * np.minimum(1, speed * 1.4)
    if s.get('ring'):
        x += .22 * unit(modes(s['ring'], n), .1) + .18 * unit(filt(noise(n), 'bandpass', (330, 620)) * rough(n, 24, .9), .5) * speed
    if s.get('splash'):
        x += .55 * unit(filt(noise(n), 'bandpass', (1500, 9000)) * hump(n, .09, .075), .2)
    x = balance(x, s['balance'])
    return finish(np.tanh(x / np.abs(x).max() * 2.0), fade=.08)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    g.OUT = OUT
    sounds = {f'step_{name}_{i}': step(s) for name, s in SURFACES.items() for i in range(4)}
    sounds |= {f'gear_{i}': gear() for i in range(4)} | {f'slide_{k}': slide(k) for k in SLIDES}
    for name, x in sounds.items():
        g.save(name, x, '80k', 1)
    print(len(sounds), 'files', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB')
