"""Builds assets/audio/event430: the sounds and the music of the B-Day event.

Sounds: recordings from takes/ (all CC0, listed in takes/CREDITS.md) layered with synthesis, mono, one file each.
Music: cut, joined and levelled from CC0 pieces that are too big for the repository; MUSIC says where each one comes from.
Run: python3 tools/event_v430/build_audio.py [folder with the downloaded music, to build that too]
"""
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + '/../audio_v332')
argv, sys.argv = sys.argv, sys.argv[:1]
import build_guns as g
from build_guns import ROOT, SR, balance, filt, finish, fit, grains, noise, pitch, rng, sweep
from build_moves import env, hump, unit

OUT = ROOT + '/assets/audio/event430'
OGA = 'https://opengameart.org/content/'
MUSIC = {  # name: (page, file there)
    'open': (OGA + 'production-theme-intro-epic-orchestra', 'Production_Intro_Theme.wav'),
    'air': (OGA + 'qazijamjam-orchestral-battle-theme', 'QaziJamJam.wav'),
    'town': (OGA + 'war-theme', 'war%20theme%20ver%202_0.ogg'),
    'gun': (OGA + 'determined-pursuit-epic-orchestra-loop', 'determined_pursuit_loop.wav'),
    'drums': (OGA + 'cinematic-percussion-loop', 'Cinematic%20percussion%20loop%202.wav'),
    'choir': (OGA + 'epic-endgame-cinematic', 'ChoirChordsBassMaster.wav'),
    'hole': (OGA + 'sinister-boss-appears', 'Sinister%20Boss%20Appears.wav'),
    'last': (OGA + 'the-final-battle', 'the_final_battle.ogg'),
    'win': (OGA + 'victory-fanfare-short', 'Heavy_ConceptB.wav'),
}
S = lambda seconds: int(seconds * SR)
T = lambda n: np.arange(n) / SR
take = lambda name: g.load(f'{HERE}/takes/{name}.mp3')


def put(x, y, at=0.0, k=1.0):
    """y over x from `at` seconds on."""
    i = S(at); m = min(y.shape[1], x.shape[1] - i)
    if m > 0: x[:, i:i + m] += k * y[:, :m]
    return x


def air(x, seconds=1.6, wet=.5, top=3200):
    """Open air and far walls: the sound comes back softer and darker."""
    n = S(seconds); ir = filt(noise(n), 'lowpass', top) * np.exp(-T(n) / (seconds * .28)); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    m = x.shape[1]; size = m + n
    y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:, :m]
    return x + wet * y * np.sqrt((x ** 2).mean() / ((y ** 2).mean() + 1e-12))


def drive(x, k): return np.tanh(x / np.abs(x).max() * k)


def heard(x, *bands):
    """A phone has no bass: part of the weight moves up to where its small speaker can say it."""
    return balance(x, bands or (-6.5, -4.5, -6.4, -9.5, -14))


def siren():
    """An old hand-turned air-raid siren: two rotors that wind up, hold and run down, twice."""
    n = S(11.5); t = T(n)
    turn = np.interp(t, [0, 3.2, 5.0, 7.2, 9.0, 11.5], [.12, .97, 1, .55, .93, .18]); turn = np.convolve(np.pad(turn, 6000, 'edge'), np.hanning(12001) / np.hanning(12001).sum(), 'same')[6000:-6000]
    x = np.zeros(n)
    for ratio, a in ((1, 1), (1.2, .72)):
        ph = 2 * np.pi * np.cumsum(430 * ratio * turn * (1 + .0016 * np.sin(2 * np.pi * 5.3 * t))) / SR
        x += a * sum(np.sin(k * ph + k) / k ** 1.15 for k in range(1, 9))
    x = np.tile(x * turn ** 1.3, (2, 1)) + .25 * filt(noise(n), 'bandpass', (500, 1800)) * turn
    return finish(drive(air(filt(filt(x, 'lowpass', 2600), 'highpass', 220), 2.4, .9, 2000), 1.1), -2, 1.4)


def slam():
    """The boom under a title."""
    n = S(3.4)
    x = .9 * unit(sweep((88, 31), .16, .75, n), .2) + .55 * unit(fit(filt(take('muffled'), 'lowpass', 1400), n), .1) + .5 * unit(filt(noise(n), 'bandpass', (160, 2400)) * env(n, .09), .03) + .22 * unit(fit(filt(take('slam'), 'lowpass', 2600), n), .05)
    return finish(drive(heard(air(x, 2.2, .45, 1800), -5.5, -4.2, -7, -11, -17), 1.9), -1.5, .9)


def horn():
    n = S(5.0)
    x = unit(fit(take('braam'), n), .4) + .7 * unit(fit(slam(), n), .1)
    return finish(drive(heard(x, -7, -4.6, -5.6, -9, -15), 1.5), -1.5, 1.2)


def giant():
    """The great gun: the crack, a wall of pressure, the roll over the sea."""
    n = S(6.5); t = T(n)
    near = lambda i, rate: fit(pitch(g.take('sniper', 'near', i), rate, n), n)
    x = .55 * unit(filt(near(0, .8), 'highpass', 900) * np.exp(-t / .03), .02)
    x += 1.1 * unit(filt(near(1, .30), 'lowpass', 4200), .08) + .9 * unit(pitch(take('cannon'), .62, n), .08) + .8 * unit(pitch(take('chunky'), .7, n), .1)
    x += 1.0 * unit(sweep((70, 24), .14, .7, n), .15) + .5 * unit(pitch(take('muffled'), .75, n) * np.minimum(1, t / .2), .3)
    return finish(drive(heard(air(x, 3.0, .35, 1400)), 2.8), -1, 1.6)


def whistle():
    """The shell over the heads: a tearing rush that falls in pitch."""
    n = S(3.6); t = T(n); u = t / 3.6
    hz = 1500 * (1 - .62 * u ** 1.3); ph = 2 * np.pi * np.cumsum(hz * (1 + .01 * np.sin(2 * np.pi * 23 * t))) / SR
    tone = np.tile(np.sin(ph) + .4 * np.sin(2 * ph), (2, 1)) * .35
    rush = sum(filt(noise(n), 'bandpass', (f * .7, f * 1.4)) * hump(n, at, .9) for f, at in ((2400, .8), (1300, 1.9), (700, 3.0)))
    return finish((.5 * unit(rush, .5) + tone * (.3 + .7 * np.sin(np.pi * u) ** .6)) * np.minimum(1, t / .3), -4, .25)


def ship():
    """The ship: hit, torn open, going down."""
    n = S(10.0); t = T(n)
    x = .9 * unit(fit(take('chunky'), n), .1) + unit(fit(take('ship_hit'), n), .1) + .9 * unit(sweep((64, 25), .2, .9, n), .2)
    x = put(x, .8 * unit(fit(take('ship_down'), n), .3), .25)
    groan = sum(a * np.sin(2 * np.pi * np.cumsum(f * (1 + .05 * np.sin(2 * np.pi * r * t + f) + .03 * np.sin(2 * np.pi * r * 2.7 * t))) / SR) for f, a, r in ((61, 1, .31), (93, .8, .23), (147, .6, .41), (231, .4, .53), (388, .22, .37)))
    x += .55 * unit(filt(np.tile(groan, (2, 1)) * (.35 + .65 * np.abs(np.sin(2 * np.pi * .36 * t))) * np.minimum(1, np.maximum(0, t - 1.4) / 1.2), 'lowpass', 900), .5)
    for at, rate, k in ((1.5, .45, .5), (3.1, .38, .45), (5.2, .5, .3)): x = put(x, k * unit(pitch(take('metal_fall'), rate, S(3)), .1), at)
    return finish(drive(heard(air(x, 2.6, .3, 1500)), 2.1), -1, 2.2)


def hole():
    """The sky opens: everything is drawn in, then a hum from below."""
    n = S(10.0); t = T(n)
    pull = filt(noise(n), 'bandpass', (180, 2200)) * np.where(t < 2.4, (t / 2.4) ** 3, np.exp(-np.maximum(0, t - 2.4) / .10))
    hum = np.tile(sum(a * np.sin(2 * np.pi * f * t + 1.5 * np.sin(2 * np.pi * r * t)) for f, a, r in ((41, 1, .21), (55.3, .8, .17), (82.6, .5, .29), (124, .32, .13), (207, .16, .37))), (2, 1)) * np.minimum(1, np.maximum(0, t - 1.6) / 1.6)
    x = .9 * unit(pull, .3) + .75 * unit(hum, 1) + .45 * unit(fit(take('portal'), n) * np.minimum(1, t / 1.5), .5)
    return finish(drive(heard(put(x, 1.1 * unit(slam(), .1), 2.35), -7, -4.6, -6, -9, -13), 1.7), -1.5, 2.0)


def dive():
    """An engine that screams all the way down."""
    n = S(6.0); t = T(n); u = t / 6
    hz = 92 * (1 + 1.25 * u ** 1.5); ph = 2 * np.pi * np.cumsum(hz * (1 + .012 * np.sin(2 * np.pi * 9 * t))) / SR
    x = np.tile(sum(np.sin(k * ph + k * k) / k ** .8 for k in range(1, 15)) * (1 + .5 * np.sign(np.sin(ph / 2))), (2, 1))
    howl = np.tile(np.sin(2 * np.pi * np.cumsum(520 + 900 * u ** 1.6) / SR), (2, 1)) * u
    x = .8 * unit(filt(x, 'lowpass', 3000), .5) + .35 * unit(howl, .5) + .5 * unit(filt(noise(n), 'bandpass', (400, 3200)) * (.2 + u), .5)
    return finish(drive(x * (.12 + .88 * u ** 1.4), 1.4), -2, .05)


def crash():
    n = S(4.5)
    x = unit(fit(take('chunky'), n), .1) + .8 * unit(pitch(g.take('shotgun', 'near', 0), .34, n), .1) + .8 * unit(sweep((80, 27), .12, .5, n), .1)
    for at, name, rate, k in ((.05, 'sheet', .6, .5), (.3, 'metal_fall', .7, .55), (1.0, 'metal_fall', .5, .4), (1.9, 'slam', .8, .2)): x = put(x, k * unit(pitch(take(name), rate, S(2.6)), .1), at)
    return finish(drive(heard(air(x + .12 * unit(grains(n, 160, .2, .6, 1700), .4), 2, .3, 1800)), 2.3), -1, 1.1)


def load_shell():
    """A shell the size of a man: the chain, the tray, the breech."""
    n = S(2.0); x = np.zeros((2, n))
    for at, name, rate, k in ((0, 'winch', 1.3, .35), (.55, 'mech', .6, .6), (.95, 'slam', .62, 1.0), (1.0, 'sheet', .5, .3)): x = put(x, k * unit(pitch(take(name), rate, S(1.3)), .05), at)
    return finish(drive(air(put(x, .6 * unit(sweep((95, 40), .05, .12, S(.5)), .05), .95), 1.2, .3, 2400), 1.5), -2, .3)


def alarm():
    """The klaxon at the gun."""
    n = S(1.25); t = T(n); f = np.where(t < .55, 415.0, 311.0); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.tile(sum(np.sin(k * ph) / k for k in (1, 2, 3, 5, 7)) * (1 + .4 * np.sin(2 * np.pi * 61 * t)) * np.minimum(1, t / .012) * np.minimum(1, (1.25 - t) / .1), (2, 1))
    return finish(drive(air(filt(filt(x, 'bandpass', (350, 2600)), 'lowpass', 2600), 1.0, .35, 2200), 1.5), -3, .1)


def prize():
    """The black gun in the hands: glass, and something alive under it."""
    n = S(3.2); t = T(n); x = np.zeros((2, n))
    for i, f in enumerate((392, 466.2, 587.3, 784, 932.3, 1174.7)): x += np.stack([np.sin(2 * np.pi * f * d * t + i) for d in (.998, 1.003)]) * np.where(t < i * .07, 0, np.exp(-np.maximum(0, t - i * .07) / .9)) * .7 ** (i * .5)
    x = .6 * unit(x, .3) + .8 * unit(np.tile(np.sin(2 * np.pi * 49 * t + 2 * np.sin(2 * np.pi * 6 * t)), (2, 1)) * np.exp(-t / 1.1), .3) + .3 * unit(filt(noise(n), 'bandpass', (1800, 6000)) * env(n, .5, 0, .2), .3)
    return finish(drive(air(x, 2.2, .5, 5000), 1.3), -2, 1.2)


def cut(path, name, start=0.0, seconds=None):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), *(['-t', str(seconds)] if seconds else []), '-i', os.path.join(path, MUSIC[name][0].split('/')[-1], MUSIC[name][1]), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(p, np.float32).reshape(-1, 2).T.astype(np.float64)


def ring(path, name, start, seconds, lap=.12):
    """A piece that goes round: its last moments run into its first ones."""
    x = cut(path, name, start - lap, seconds + lap); m = S(lap); k = np.sin(np.linspace(0, np.pi / 2, m)); y = x[:, m:m + S(seconds)].copy(); y[:, -m:] = y[:, -m:] * k[::-1] + x[:, :m] * k
    return y


def level(x, db):
    """The same loudness for every piece (EBU R128), peaks kept under -1.5 dB."""
    p = subprocess.run(['ffmpeg', '-nostats', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], input=x.T.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    have = float(p.split('I:')[-1].split('LUFS')[0]); y = x * 10 ** ((db - have) / 20); top = 10 ** (-1.5 / 20)
    return np.where(np.abs(y) > top * .8, np.sign(y) * (top * .8 + top * .2 * np.tanh((np.abs(y) - top * .8) / (top * .2))), y)


def music(path):
    fade = lambda x, a, b: x * np.minimum(1, T(x.shape[1]) / max(a, 1e-3)) * np.minimum(1, (x.shape[1] / SR - T(x.shape[1])) / max(b, 1e-3))
    out = {'open': fade(cut(path, 'open'), 0, .8), 'air': ring(path, 'air', 75, 64), 'town': ring(path, 'town', 118.22, 85.12), 'gun': ring(path, 'gun', 51.0, 54),
           'hole': fade(cut(path, 'hole', 0, 21), .05, 2.5), 'last': ring(path, 'last', 48.38, 66), 'win': fade(cut(path, 'win'), 0, .5)}
    # The strike: drums until the gun fires, nothing but the shot and its shell, then the choir over the sinking ship.
    x = np.zeros((2, S(18.0))); drums = fade(level(cut(path, 'drums', 0, 4.9), -17), .6, .05) * np.linspace(.5, 1, S(4.9))[None, :]
    put(x, drums); put(x, fade(level(cut(path, 'choir', 4, 9.6), -14), .5, 2.5), 8.4); out['strike'] = x
    for name, x in out.items():
        x = level(x, -16)
        if name in ('air', 'town', 'gun', 'last'): x = np.concatenate([x[:, -S(.15):], x, x[:, :S(.15)]], 1)  # the game turns inside (LOOP_LEAD), away from the padded ends
        g.save('m_' + name, x, '80k', 2)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); g.OUT = OUT
    for name, make in dict(siren=siren, horn=horn, slam=slam, giant=giant, whistle=whistle, ship=ship, hole=hole, dive=dive, crash=crash, load=load_shell, alarm=alarm, prize=prize).items():
        g.save(name, make(), '56k', 1)
    if len(argv) > 1: music(argv[1])
