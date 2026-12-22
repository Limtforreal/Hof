"""Builds assets/audio/moves333: boots on five surfaces, gear, slides and reload handling.

All synthesised here, except the magazine clack, cut from the game's own rifle-mag-insert.wav.

A running step is not one tick: the heel brings the body's weight, the sole slaps, grit grinds, then the toe pushes off.
A slide starts with the body hitting the ground, grinds while it slows down and ends with a planted boot.
Run: python3 tools/audio_v332/build_moves.py [outDir]
"""
import os
import sys

import numpy as np

import build_guns as g
from build_guns import OLD, ROOT, SR, balance, filt, finish, fit, grains, load, modes, noise, pitch, rng, sweep

OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT + '/assets/audio/moves333'


def unit(x, seconds=.06):
    """Loudest stretch of that length at RMS 1, wherever in the file it is."""
    k = min(int(seconds * SR), x.shape[1])
    power = np.cumsum(np.pad((x ** 2).mean(0), (1, 0)))
    return x / (np.sqrt((power[k:] - power[:-k]).max() / k) + 1e-9)


def env(n, tau, at=0.0, attack=.0008):
    t = np.arange(n) / SR - at
    return np.where(t < 0, 0, np.minimum(1, t / attack) * np.exp(-np.maximum(t, 0) / tau))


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


# weight: heel thump start, end (Hz) and level; slap: band of the sole; scuff: band, level and length (s) of the grind;
# grit: grains, centre (Hz), level; ring: what the ground itself answers with, and its level.
SURFACES = {
    'asphalt': dict(weight=(165, 66, 1.0), slap=(420, 2600, .85), scuff=(1300, 6200, .34, .060), grit=(26, 3600, .34), ring=None, balance=(-11, -4.8, -5.4, -6.6, -12)),
    'dirt': dict(weight=(140, 58, 1.0), slap=(260, 1500, .75), scuff=(700, 4200, .42, .085), grit=(85, 2700, .75), ring=None, balance=(-10, -4.6, -5.6, -6.8, -10.5)),
    'wood': dict(weight=(190, 82, .9), slap=(380, 2100, .80), scuff=(1000, 4600, .22, .050), grit=(8, 3000, .14), ring=([(148, 1, .040), (232, .9, .034), (391, .7, .024), (640, .4, .016)], .95), balance=(-13, -4.2, -4.8, -8.5, -16)),
    'metal': dict(weight=(170, 74, .85), slap=(520, 3200, .85), scuff=(1500, 6000, .22, .045), grit=(10, 4200, .16), ring=([(176, .9, .050), (287, 1, .056), (463, .9, .046), (811, .6, .034), (1290, .45, .025), (2140, .25, .016)], .95), balance=(-13, -5.4, -4.4, -6.6, -12.5)),
    'wet': dict(weight=(155, 64, .95), slap=(380, 2900, .90), scuff=(1500, 7000, .52, .080), grit=(16, 3400, .18), ring=None, splash=1, balance=(-12, -5.6, -5.6, -5.6, -9)),
}


def drops(n, count, start, spread):
    """Water: short rising chirps thrown out after the boot lands."""
    x = np.zeros((2, n))
    for _ in range(count):
        m, at = int(rng.uniform(.002, .007) * SR), int((start + rng.exponential(spread)) * SR)
        if at + m < n:
            f = rng.uniform(1100, 4200) * np.linspace(1, rng.uniform(1.05, 1.3), m)
            x[:, at:at + m] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.hanning(m) * rng.uniform(.15, 1) * rng.uniform(.4, 1, (2, 1))
    return x


def step(s, n=int(.34 * SR)):
    toe, k = rng.uniform(.062, .082), rng.uniform(.92, 1.08)
    f0, f1, w = s['weight']
    a, b, slap = s['slap']
    lo, hi, scuff, hold = s['scuff']
    x = w * unit(sweep((f0 * k, f1 * k), .014, .030, n), .04) + slap * unit(filt(noise(n), 'bandpass', (a * k, b * k)) * env(n, .011), .03)
    x += .30 * w * shift(unit(sweep((f0 * 1.35 * k, f1 * 1.4 * k), .010, .016, n), .03), toe) + .42 * slap * unit(filt(noise(n), 'bandpass', (a * 1.4, b * 1.3)) * env(n, .012, toe), .1)
    x += scuff * unit(filt(noise(n), 'bandpass', (lo, hi)) * hump(n, .030 + hold * .5, hold * .55) * rough(n, 90, .7), .15)
    count, centre, grit = s['grit']
    x += grit * unit(grains(n, count, .006, .034, centre), .1)
    if s['ring']:
        partials, level = s['ring']
        hit = modes(jitter(partials, k), n)
        x += level * unit(hit + .35 * shift(hit, toe), .06)
    if s.get('splash'):
        x += .22 * unit(drops(n, 40, .012, .045), .1) + .60 * unit(filt(noise(n), 'bandpass', (1800, 9000)) * hump(n, .045, .035), .15)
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
    drop = 1.0 * unit(sweep((150, 52), .020, .055, n)) + .8 * unit(filt(noise(n), 'bandpass', (180, 1300)) * env(n, .028)) + .30 * unit(gear(n), .2)
    # the grind loses its brightness as the body slows
    grind = sum(w * unit(filt(noise(n), 'bandpass', (a, b)), .5) * speed ** p for (a, b, w), p in zip(s['bands'], (1.1, .8, 2.0))) * rough(n, 38, .55) * rough(n, 9, .35)
    count, centre, level = s['grit']
    chips = grains(n, count, .02, .30, centre)
    x = 1.25 * drop + .62 * grind + level * .8 * unit(chips, .6) * np.minimum(1, speed * 1.4)
    if s.get('ring'):
        x += .5 * unit(modes(s['ring'], n), .1) + .18 * unit(filt(noise(n), 'bandpass', (330, 620)) * rough(n, 24, .9), .5) * speed
    if s.get('splash'):
        x += .55 * unit(filt(noise(n), 'bandpass', (1500, 9000)) * hump(n, .09, .075), .2) + .14 * unit(drops(n, 140, .03, .20), .3)
    x += .55 * fit(shift(np.pad(step(SURFACES.get(name, SURFACES['asphalt'])), ((0, 0), (0, n))), .80), n)      # the boot plants again
    x = balance(x, s['balance'])
    return finish(np.tanh(x / np.abs(x).max() * 2.0), fade=.08)


def click(f, n):
    """Two machined parts meeting: contact noise, their short ring, and the mass behind them."""
    k = rng.uniform(.96, 1.04)
    ring = modes(jitter([(f, 1, .013), (f * 1.62, .8, .010), (f * 2.41, .7, .008), (f * 3.77, .5, .005), (f * 5.3, .3, .004)], k), n)
    return .9 * unit(filt(noise(n), 'bandpass', (f * .8, min(f * 7, 15000))) * env(n, .0035, attack=.0003), .02) + .65 * unit(ring, .03) + .75 * unit(sweep((330, 130), .007, .018, n), .03)


def scrape(lo, hi, at, width, n):
    return .75 * unit(filt(noise(n), 'bandpass', (lo, hi)) * hump(n, at, width) * rough(n, 160, .8), .05)


def handling():
    real = load(OLD + 'rifle-mag-insert.wav')                 # the game's own recording of a magazine seating
    def cut(a, b, rate, n):
        x = real[:, int(a * SR):int(b * SR)].copy()
        m = int(.004 * SR)
        x[:, :m] *= np.linspace(0, 1, m)
        x[:, -m:] *= np.linspace(1, 0, m)
        return unit(pitch(x, rate, n), .08)
    def cloth(n, at, w): return unit(filt(noise(n), 'bandpass', (350, 2600)) * hump(n, at, w) * rough(n, 60, .6), .2)
    def palm(n, at): return shift(unit(filt(noise(n), 'bandpass', (140, 900)) * env(n, .016), .04) + .8 * unit(sweep((210, 88), .012, .026, n), .04), at)
    out = {}
    n = int(.34 * SR)     # catch pressed, the magazine drags out of the well and knocks its lip, then goes to the vest
    out['mag_out'] = .60 * click(1250, n) + .42 * scrape(700, 5200, .070, .018, n) + 1.05 * shift(cut(.27, .40, .95, n), .110) + .75 * shift(click(720, n), .112) + .10 * cloth(n, .24, .040)
    n = int(.46 * SR)     # finds the well, slides home, seats, and the palm makes sure
    out['mag_in'] = .40 * shift(click(980, n), .030) + .36 * scrape(600, 4600, .085, .022, n) + 1.20 * shift(cut(.09, .19, .82, n), .125) + 1.05 * shift(click(560, n), .135) + .16 * cloth(n, .215, .020) + .85 * palm(n, .270) + .30 * shift(click(900, n), .272)
    n = int(.40 * SR)     # handle back against the spring to its stop, then the bolt slams shut
    spring = scrape(1100, 6500, .050, .026, n) + .25 * unit(filt(noise(n), 'bandpass', (2200, 2900)) * hump(n, .055, .028) * rough(n, 240, .95), .12)
    out['charge'] = .35 * click(1500, n) + .42 * spring + .85 * shift(click(830, n), .095) + .28 * scrape(900, 5200, .205, .012, n) + 1.45 * shift(click(520, n), .225) + .55 * shift(cut(.27, .38, .78, n), .225)
    n = int(.32 * SR)
    out['slide'] = .36 * scrape(1400, 7500, .035, .016, n) + .75 * shift(click(1150, n), .062) + .22 * scrape(1300, 7000, .140, .008, n) + 1.30 * shift(click(790, n), .152) + .40 * shift(cut(.27, .38, 1.05, n), .152)
    n = int(.62 * SR)     # lift, draw, stop, push, lock
    out['boltcycle'] = .75 * click(940, n) + .42 * scrape(700, 4800, .110, .036, n) + 1.05 * shift(click(610, n), .185) + .42 * scrape(700, 4800, .330, .036, n) + 1.1 * shift(click(560, n), .405) + .80 * shift(click(880, n), .480)
    n = int(.44 * SR)
    out['pumpcycle'] = .45 * scrape(450, 3800, .050, .026, n) + 1.15 * shift(click(480, n), .100) + .45 * palm(n, .100) + .45 * scrape(450, 3800, .200, .024, n) + 1.35 * shift(click(430, n), .250) + .55 * palm(n, .250)
    n = int(.26 * SR)
    out['shell_in'] = .36 * click(1350, n) + .42 * scrape(500, 3600, .055, .022, n) + 1.05 * shift(click(760, n), .105) + .35 * palm(n, .105)
    for k, x in out.items():
        room = noise(int(.09 * SR)) * np.exp(-np.arange(int(.09 * SR)) / SR / .020)
        wet = np.array([g.signal.fftconvolve(x[c], room[c])[:x.shape[1]] for c in (0, 1)])
        x = x + wet / np.abs(wet).max() * np.abs(x).max() * .16
        x = balance(x, (-16, -8, -5.2, -4.2, -8.5) if k != 'pumpcycle' else (-14, -6.5, -4.4, -5, -10))
        out[k] = finish(np.tanh(x / np.abs(x).max() * 1.9), fade=.04)
    return out


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    g.OUT = OUT
    sounds = {f'step_{name}_{i}': step(s) for name, s in SURFACES.items() for i in range(4)}
    sounds |= {f'gear_{i}': gear() for i in range(4)} | {f'slide_{k}': slide(k) for k in SLIDES} | handling()
    for name, x in sounds.items():
        g.save(name, x, '80k', 1)
    print(len(sounds), 'files', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB')
