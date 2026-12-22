"""Builds assets/audio/guns332 from the CC0 firearm recordings in takes/ (see its CREDITS.md).

A close microphone records a gunshot as a 20 ms click: played back as it is, it sounds like a toy. Each shot here is
layered from the real takes instead: crack, a sustained blast, a chest knock and a sub hit, then balanced and driven,
and saved as one file, so the game plays one voice per shot. Run: python3 tools/audio_v332/build_guns.py [outDir]
"""
import functools, os, subprocess, sys
import numpy as np
from scipy import signal

SR = 48000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC, OLD = os.path.dirname(os.path.abspath(__file__)) + '/takes/', ROOT + '/assets/audio/'
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT + '/assets/audio/guns332'
rng = np.random.default_rng(332)
BANDS = np.array([45, 140, 500, 2000, 8000.0])          # centres of the five balance bands
EDGES = [(20, 80), (80, 250), (250, 1000), (1000, 4000), (4000, 16000)]

# takes: recordings mixed for crack and body; pitch: body playback rate; tau: how long the blast holds (s);
# sub/knock: sweep start, end (Hz); balance: energy per band in dB; drive: saturation; len: file length (s).
VOICES = {
    'ar_heavy': dict(takes=('ar', 'shotgun'), mid='ar', pitch=.74, tau=.075, sub=(104, 40), knock=(240, 105), balance=(-10, -4.5, -5.5, -7, -11), drive=2.6, len=.50),
    'ar_light': dict(takes=('lmg', 'ar'), mid='lmg', pitch=.92, tau=.056, sub=(124, 50), knock=(310, 140), balance=(-12.5, -5.5, -5, -5.5, -8.5), drive=2.5, len=.44),
    'lmg': dict(takes=('lmg', 'sniper'), mid='lmg', pitch=.70, tau=.085, sub=(98, 38), knock=(220, 96), balance=(-9, -4.3, -6, -7.5, -10.5), drive=2.9, len=.50),
    'smg': dict(takes=('smg', 'pistol'), mid='smg', pitch=.86, tau=.044, sub=(138, 58), knock=(360, 165), balance=(-14.5, -6, -4.6, -5.5, -9), drive=2.3, len=.38),
    'smg_fast': dict(takes=('pistol', 'smg'), mid='pistol', pitch=.98, tau=.036, sub=(150, 66), knock=(420, 190), balance=(-15.5, -6.8, -5, -4.6, -7.5), drive=2.3, len=.34),
    'pistol': dict(takes=('pistol', 'smg'), mid='pistol', pitch=.82, tau=.052, sub=(132, 54), knock=(330, 150), balance=(-13.5, -5.5, -4.8, -5.8, -9), drive=2.4, len=.42),
    'magnum': dict(takes=('pistol', 'shotgun'), mid='shotgun', pitch=.66, tau=.090, sub=(100, 38), knock=(230, 98), balance=(-9.5, -4.2, -5.8, -7.5, -11), drive=2.9, len=.58),
    'shotgun': dict(takes=('shotgun', 'shotgun'), mid='shotgun', pitch=.68, tau=.115, sub=(88, 33), knock=(200, 82), balance=(-8.3, -4, -6.6, -8, -11), drive=3.1, len=.70),
    'sniper': dict(takes=('sniper', 'shotgun'), mid='sniper', pitch=.66, tau=.135, sub=(84, 30), knock=(190, 76), balance=(-7.7, -4.4, -6.8, -7.5, -10), drive=3.3, len=.85),
    'dmr': dict(takes=('sniper', 'ar'), mid='sniper', pitch=.80, tau=.092, sub=(100, 38), knock=(230, 100), balance=(-9.3, -4.6, -6, -7, -9.5), drive=2.9, len=.60),
    'sil_rifle': dict(takes=('smg', 'ar'), mid='ar', pitch=.62, tau=.042, sub=(120, 52), knock=(260, 120), balance=(-12.5, -5.2, -4.4, -7, -13), drive=1.7, len=.34, silenced=True),
    'sil_small': dict(takes=('pistol', 'smg'), mid='smg', pitch=.72, tau=.032, sub=(150, 70), knock=(320, 150), balance=(-16.5, -6.5, -4.2, -5.4, -11), drive=1.6, len=.28, silenced=True),
}
# Outdoor decay after the shot; on its own it is also the shot heard from far away.
TAILS = {'tail_light': dict(mid=('smg', 'pistol'), pitch=.84, tau=.26, balance=(-16, -7, -3.8, -7.5, -17), len=1.1),
         'tail_rifle': dict(mid=('ar', 'lmg'), pitch=.76, tau=.38, balance=(-12, -5.5, -4, -8.5, -18), len=1.5),
         'tail_heavy': dict(mid=('sniper', 'shotgun'), pitch=.66, tau=.58, balance=(-8.5, -4.5, -5, -10, -20), len=2.1)}
COUNT = dict(ar=(4, 2), smg=(3, 3), pistol=(3, 2), shotgun=(2, 3), sniper=(2, 2), lmg=(4, 3))


@functools.lru_cache(None)
def load(path, channels=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float).reshape(-1, channels).T
    m = np.abs(x).max(0)
    i = max(0, int(np.argmax(m > m.max() * .08)) - int(.001 * SR))
    return x[:, i:] / m.max()


def take(cat, dist, i):
    return load(f'{SRC}{cat}_{dist}_{i % COUNT[cat][dist == "mid"]}.mp3')


def fit(x, n):
    return np.pad(x, ((0, 0), (0, max(0, n - x.shape[1]))))[:, :n]


def pitch(x, rate, n):
    t = np.arange(n) * rate
    return np.array([np.interp(t, np.arange(x.shape[1]), c, right=0) for c in x])


def filt(x, kind, f, order=2):
    return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x)


def lift(x, amount, limit):
    """Upward compression: brings the quiet blast after the click up to it (limit in dB)."""
    env = np.sqrt(np.maximum(1e-12, signal.sosfiltfilt(signal.butter(1, 60, fs=SR, output='sos'), (x ** 2).mean(0))))
    return x * np.minimum((env.max() / env) ** amount, 10 ** (limit / 20))


def unit(x, seconds=.06):
    return x / (np.sqrt((x[:, :int(seconds * SR)] ** 2).mean()) + 1e-9)


def sweep(f, seconds, tau, n):
    t = np.arange(n) / SR
    hz = f[1] + (f[0] - f[1]) * np.exp(-t / seconds)
    return np.tile(np.sin(2 * np.pi * np.cumsum(hz) / SR) * np.minimum(1, t / .0015) * np.exp(-t / tau), (2, 1))


def balance(x, target):
    """Smooth EQ that moves the energy in the five bands to the target (dB of the total)."""
    freq = np.fft.rfftfreq(x.shape[1], 1 / SR)
    for _ in range(3):
        F = np.fft.rfft(x)
        P = (np.abs(F) ** 2).sum(0)
        have = np.array([10 * np.log10(P[(freq >= a) & (freq < b)].sum() / P.sum() + 1e-9) for a, b in EDGES])
        gain = np.clip(np.array(target) - have, -14, 14)
        x = np.fft.irfft(F * 10 ** (np.interp(np.log(np.maximum(freq, 20)), np.log(BANDS), gain) / 20), x.shape[1])
    return x


def finish(x, peak=-1.0, fade=.06):
    x = filt(x, 'highpass', 28)
    n = int(fade * SR)
    x[:, -n:] *= np.linspace(1, 0, n) ** 2
    return x / np.abs(x).max() * 10 ** (peak / 20)


def shot(v, i):
    n, t = int(v['len'] * SR), np.arange(int(v['len'] * SR)) / SR
    a, b = take(v['takes'][0], 'near', i), take(v['takes'][1], 'near', i + 1)
    quiet = v.get('silenced')
    crack = unit(filt(fit(a, n), 'highpass', 1100) * np.exp(-t / .010), .02)
    body = unit(filt(lift(pitch(a, v['pitch'], n), .72, 30) + .6 * lift(pitch(b, v['pitch'] * .9, n), .72, 30), 'bandpass', (110, 6000)) * np.exp(-t / v['tau']))
    blast = unit(filt(lift(pitch(take(v['mid'], 'mid', i), v['pitch'] * .8, n), .8, 34), 'lowpass', 2600) * np.exp(-t / (v['tau'] * 1.25)))
    knock = unit(sweep(v['knock'], .016, v['tau'] * .32, n))           # short, or it turns into a drum
    sub = unit(np.tanh(1.8 * sweep(v['sub'], .045, v['tau'] * .9, n)))
    x = (.25 if quiet else .85) * crack + 1.0 * body + .8 * blast + .55 * knock + .7 * sub
    x = balance(x, v['balance'])
    x = np.tanh(x / np.abs(x).max() * v['drive'])          # glue: harmonics carry the low end on phone speakers
    x = balance(x, v['balance'])
    return finish(np.tanh(x / np.abs(x).max() * (1.4 if quiet else 2.2)))


def tail(v, i):
    n, t = int(v['len'] * SR), np.arange(int(v['len'] * SR)) / SR
    # a different take in each ear makes the space wide without any effect
    left, right = (lift(pitch(take(c, 'mid', i + k)[:1], v['pitch'], n), .62, 26) for k, c in enumerate(v['mid']))
    x = np.concatenate([.8 * unit(left, .4) + .2 * unit(right, .4), .8 * unit(right, .4) + .2 * unit(left, .4)])
    x *= np.exp(-t / v['tau']) * np.minimum(1, t / .004)
    x = balance(x, v['balance'])
    return finish(np.tanh(x / np.abs(x).max() * 1.9), fade=.25)


def noise(n):
    return rng.standard_normal((2, n))


def modes(partials, n):
    t = np.arange(n) / SR
    return np.tile(sum(g * np.sin(2 * np.pi * f * t + k) * np.exp(-t / d) for k, (f, g, d) in enumerate(partials)), (2, 1))


def grains(n, count, start, spread, f):
    """Debris: tiny filtered noise ticks scattered after the hit."""
    x = np.zeros((2, n))
    for _ in range(count):
        m, at = int(rng.uniform(.002, .009) * SR), int((start + rng.exponential(spread)) * SR)
        if at + m < n:
            x[:, at:at + m] += filt(noise(m), 'bandpass', (f * rng.uniform(.5, .9), f * rng.uniform(1.2, 2.2))) * np.exp(-np.arange(m) / (m * .3)) * rng.uniform(.2, 1) * rng.uniform(.3, 1, (2, 1))
    return x


def effects():
    out = {}
    def env(n, tau): return np.exp(-np.arange(n) / SR / tau)
    # hits: a knock on armour and flesh, not a beep; the headshot rings like a struck helmet; the kill lands heavy.
    n = int(.12 * SR)
    out['hit'] = .9 * unit(filt(noise(n), 'bandpass', (1500, 5200)) * env(n, .006), .02) + .9 * unit(sweep((420, 190), .012, .018, n), .02) + .35 * unit(filt(noise(n), 'lowpass', 900) * env(n, .016), .02)
    n = int(.34 * SR)
    helmet = modes([(1170, 1, .070), (1893, .75, .055), (2930, .6, .045), (4210, .4, .030), (640, .7, .040)], n)
    out['hit_head'] = 1.0 * unit(filt(noise(n), 'bandpass', (1800, 6500)) * env(n, .005), .02) + .75 * unit(helmet, .04) + .8 * unit(sweep((460, 170), .012, .024, n), .02)
    n = int(.42 * SR)
    out['kill'] = 1.1 * unit(np.tanh(2 * sweep((150, 46), .05, .10, n))) + .8 * unit(filt(noise(n), 'bandpass', (250, 1800)) * env(n, .030)) + .55 * unit(filt(noise(n), 'bandpass', (1800, 6000)) * env(n, .007), .02) + .3 * unit(grains(n, 26, .02, .06, 2600), .2)
    for i in range(3):
        n = int(.55 * SR)
        out[f'concrete_{i}'] = 1.2 * unit(filt(noise(n), 'bandpass', (350, 3800)) * env(n, .014), .03) + .7 * unit(sweep((300, 120), .015, .03, n), .03) + .55 * unit(filt(noise(n), 'bandpass', (900, 5000)) * env(n, .07), .1) + .8 * unit(grains(n, 46, .03, .11, 2400), .3)
        k = rng.uniform(.9, 1.12)
        plate = modes([(f * k * rng.uniform(.985, 1.015), g, d) for f, g, d in [(310, .9, .055), (547, 1, .060), (893, .8, .050), (1420, .6, .036), (2210, .45, .026), (3370, .3, .018)]], n)
        out[f'steel_{i}'] = 1.0 * unit(filt(noise(n), 'bandpass', (900, 7000)) * env(n, .007), .02) + .9 * unit(plate, .06) + .6 * unit(sweep((260, 110), .015, .03, n), .03)
        # a round passing the ear: the supersonic snap, then a falling rush of air
        n = int(.30 * SR)
        t = np.arange(n) / SR
        rush = sum(filt(noise(n), 'bandpass', (f * .7, f * 1.4)) * np.exp(-((t - at) / w) ** 2) for f, at, w in [(5200, .012, .014), (3000, .035, .024), (1500, .070, .040), (700, .115, .060)])
        out[f'snap_{i}'] = 1.2 * unit(filt(noise(n), 'highpass', 1800) * env(n, .0022), .01) + .8 * unit(rush, .12)
    return {k: finish(np.tanh(x / np.abs(x).max() * 1.5), fade=.03) for k, x in out.items()}


def heavy(x, low):
    """Gives a recorded click the mass of steel: an octave-down copy, a chamber resonance and a short room."""
    n = x.shape[1] + int(.12 * SR)
    x = fit(x, n)
    y = x + .9 * filt(pitch(x, .52, n), 'lowpass', 1500) + low * filt(x, 'bandpass', (180, 620), 1) * 3
    room = noise(int(.11 * SR)) * np.exp(-np.arange(int(.11 * SR)) / SR / .022)
    wet = np.array([signal.fftconvolve(y[c], room[c])[:n] for c in (0, 1)])
    y = y + wet / np.abs(wet).max() * np.abs(y).max() * .22
    return finish(np.tanh(y / np.abs(y).max() * 1.8), fade=.04)


def handling():
    def cut(name, a, b, rate=1.0):
        x = load(OLD + name + '.wav')[:, int(a * SR):int(b * SR)].copy()
        m = min(int(.004 * SR), x.shape[1] // 4)
        x[:, :m] *= np.linspace(0, 1, m)
        x[:, -m:] *= np.linspace(1, 0, m)
        return pitch(x, rate, int(x.shape[1] / rate))
    return {'mag_out': heavy(cut('rifle-mag-insert', 0, .20, .92), .5), 'mag_in': heavy(cut('rifle-mag-insert', .16, .42, .80), .9),
            'charge': heavy(cut('bolt_action_01', .11, .34, .92), .6), 'slide': heavy(cut('pump_action_01', .21, .38, 1.12), .5),
            'boltcycle': heavy(cut('bolt_action_01', 0, .66, .86), .8), 'pumpcycle': heavy(cut('pump_action_01', 0, .38, .84), .9),
            'shell_in': heavy(cut('reload_shotgun_01', 0, .16, .88), .7)}


def save(name, x, rate, channels):
    path = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-ac', str(channels), '-ar', '44100', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, path],
                   input=x.T.astype(np.float32).tobytes(), check=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, v in VOICES.items():
        for i in range(3):
            save(f'{name}_{i}', shot(v, i), '128k', 2)
    for name, v in TAILS.items():
        for i in range(2):
            save(f'{name}_{i}', tail(v, i), '96k', 2)
    for name, x in {**effects(), **handling()}.items():
        save(name, x, '80k', 1)
    size = sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))
    print(len(os.listdir(OUT)), 'files', size // 1024, 'KB')
