"""Reload sounds cut from CC0 recordings of real guns and props (opengameart.org). Run: python -I build_reload.py <dir with the wavs> <out dir>
Sources (all CC0): gun-reload-sounds (SpringySpringo), gun-reload-sound-effects (BMacZero), handgun-reload-sound-effect and
shotgun-reload-sound-effects (zer0_sol), equipment-clicks-iii (LFA). Nothing is synthesised: only cut, placed, warmed and levelled.
Each hit lands where the hand animations expect it, counted from the start of the file: magazine out .11 s, seated .14, bolt or
slide home .22 / .15, shell .10, pump back .10 and forward .25, bolt lift 0, back .18, forward .40, locked .48."""
import os, subprocess, sys
import numpy as np, soundfile as sf
from scipy import signal
SRC, OUT = sys.argv[1:3]
SR = 44100
def wav(name): return sf.read(f'{SRC}/{name}.wav')[0]
AR, GR, HG, SG, C1, C2, EC = [wav(n) for n in ('assaultriflereload1_0', 'gunreload1', 'reload', 'shotguncock_0', 'clipload1', 'clipload2', 'equipment_clicks3')]
RACK, SHELLS, FIRST = wav('Rack'), wav('Subsequent_Shells'), wav('First_Shell')
# name: length, warmth in dB under 260 Hz, level in dB, [(recording, from, to, lands at, gain, rate)]; rate < 1 is a bigger, slower part.
S = {
    'mag_out_rifle': (.40, 5, 0, [(AR, .14, .42, .02, 1, 1), (EC, 7.94, 8.10, .06, .30, .9)]),
    'mag_in_rifle': (.52, 5, 1, [(AR, 1.03, 1.54, 0, 1, 1), (C1, .06, .25, .09, .55, .85)]),
    'charge_rifle': (.48, 4, 1.5, [(SG, .03, .47, 0, 1, 1), (GR, 1.27, 1.55, .20, .55, .92)]),
    'mag_out_smg': (.34, 3, 0, [(GR, .06, .33, .02, 1, 1.05), (C2, .05, .16, .07, .30, 1.1)]),
    'mag_in_smg': (.40, 4, 0, [(HG, .57, .80, .02, .8, .95), (C2, .06, .20, .12, .8, .95), (EC, 7.21, 7.40, .20, .45, 1)]),
    'charge_smg': (.36, 3, 1, [(EC, 8.60, 8.75, .02, .6, 1), (HG, 1.17, 1.45, .20, 1, .94)]),
    'mag_out_pistol': (.28, 3, 0, [(HG, .085, .215, .03, 1, 1), (EC, 5.06, 5.20, .07, .35, 1.05)]),
    'mag_in_pistol': (.40, 3, 0, [(HG, .555, .93, .02, 1, 1)]),
    'slide': (.46, 3, 1, [(HG, 1.03, 1.48, 0, 1, 1)]),
    'boltcycle': (.72, 5, 1, [(EC, 5.69, 5.78, 0, .9, .95), (EC, 2.77, 3.05, .09, .9, 1), (EC, 3.715, 4.0, .385, 1, .97), (EC, 7.23, 7.42, .46, .5, .9)]),
    'pumpcycle': (.50, 4, 2, [(RACK, .62, 1.12, 0, 1, 1)]),
    'shell_in_0': (.38, 4, 0, [(SHELLS, 1.0, 1.36, .02, 1, 1.02)]),
    'shell_in_1': (.40, 4, 0, [(FIRST, .44, .92, 0, 1, 1.1)]),
}
os.makedirs(OUT, exist_ok=True)
for name, (length, warm, level, parts) in S.items():
    x = np.zeros(int(length * SR))
    for src, a, b, at, gain, rate in parts:
        y = src[int(a * SR):int(b * SR)]
        y = (y.mean(1) if y.ndim > 1 else y).astype(float)
        if rate != 1: y = signal.resample(y, int(len(y) / rate))
        i, o = int(.003 * SR), min(len(y) // 3, int(.05 * SR))
        y[:i] *= np.linspace(0, 1, i); y[-o:] *= np.linspace(1, 0, o) ** 2
        s = int(at * SR); y = y[:len(x) - s] / np.abs(y).max() * gain
        x[s:s + len(y)] += y
    x = signal.sosfilt(signal.butter(2, 70, 'highpass', fs=SR, output='sos'), x)
    x += (10 ** (warm / 20) - 1) * signal.sosfilt(signal.butter(1, 260, 'lowpass', fs=SR, output='sos'), x)
    x -= .30 * signal.sosfilt(signal.butter(1, 7500, 'highpass', fs=SR, output='sos'), x)   # close microphones hiss on phone speakers
    m = int(.05 * SR); x[-m:] *= np.linspace(1, 0, m)
    # Same loudness for all (loudest 50 ms), the peaks rounded off.
    loud = lambda x: np.sqrt(np.convolve(x * x, np.ones(2205) / 2205, 'same').max())
    x *= 10 ** ((level - 15) / 20) / loud(x); x = np.tanh(x * 1.1) / 1.1; x *= min(1, .89 / np.abs(x).max())
    tmp = f'{OUT}/{name}.wav'; sf.write(tmp, x, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-ac', '1', '-b:a', '96k', '-write_xing', '0', f'{OUT}/{name}.mp3'], check=True); os.remove(tmp)
    print(f'{name:16s} peak {np.abs(x).max():.2f} loud {20 * np.log10(loud(x)):.1f} dB {os.path.getsize(f"{OUT}/{name}.mp3")} B')
