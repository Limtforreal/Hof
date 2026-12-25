"""The logo intro's finished frames: glow, heat, sparks and the name over scene.py's pictures, sent to ffmpeg as raw frames.

    python comp.py <folder with scene.py's frames> <sound.wav> <out.mp4> [frame,frame,... for test pictures instead]"""
import math, os, subprocess, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import timing as T
SRC, WAV, OUT = sys.argv[1:4]; ONLY = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else None
W, H = 1920, 1080; rng = np.random.default_rng(346)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
FONT = os.environ.get('FONT', '')      # Barlow Condensed SemiBold as a .ttf (assets/fonts/BarlowCondensed-600.woff2)

def plate(f):
    f = min(f, T.STILL); a = cv2.imread(f'{SRC}/{f:04d}.png', cv2.IMREAD_UNCHANGED)[..., 2::-1].astype(np.float32) / 65535
    return lin(cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA) if a.shape[1] != W else a).astype(np.float32)

def screen(f, x, z):
    """Where a point of the logo's plane is on the picture at frame f."""
    z0 = T.pull(f); d = T.DIST * z0; k = 85 / 36 * W / d; sx, sz = T.shake(f); return W / 2 + (x - sx) * k, H / 2 - (z - T.LIFT * z0 - sz) * k, k

# Sparks: thrown up and out along the two rubbing edges, a burst at the lock. Position, speed (units a second), birth frame, life.
S = []
for f in np.arange(T.TOUCH, T.LOCK, .12):
    s = rng.choice((-1, 1)); y = T.contact(f) + rng.uniform(-.2, .9); S.append((s * rng.uniform(.5, .95), y, s * abs(rng.normal(7, 6)), rng.uniform(3, 24), f, rng.uniform(12, 30), rng.uniform(.5, 1)))
for _ in range(150):
    s = rng.choice((-1, 1)); a = rng.uniform(.15, 1.45); v = rng.gamma(3, 6); S.append((s * rng.uniform(.7, 1.05), rng.uniform(-2.6, 2.4), s * v * math.cos(a), v * math.sin(a) - 3, T.LOCK + rng.uniform(0, 1.6), rng.uniform(14, 44), rng.uniform(.4, 1)))
S = np.array(S)

def sparks(im, f):
    age = f - S[:, 4]; on = (age >= 0) & (age < S[:, 5])
    if f < T.CUT or not on.any(): return
    small = np.zeros((H, W, 3), np.float32)
    for x, z, vx, vz, b, life, p in S[on]:
        a, drag = (f - b) / 60, 2.6
        def pos(s): s = max(0, s); e = (1 - math.exp(-drag * s)) / drag; return x + vx * e, z + vz * e - 13 * s * s
        (x1, z1), (x2, z2) = pos(a), pos(a - .013); u1, v1, k = screen(f, x1, z1); u2, v2, _ = screen(f, x2, z2)
        q = 1 - (f - b) / life; heat = np.array([1, .20 + .55 * q, .03 + .35 * q * q], np.float32) * (3.2 * q ** .8 * p)
        cv2.line(small, (int(u1 * 16), int(v1 * 16)), (int(u2 * 16), int(v2 * 16)), [float(c) for c in heat], 2 if p > .8 else 1, cv2.LINE_AA, 4)
    im += small; im += cv2.GaussianBlur(small, (0, 0), 7) * 1.1

def name():
    """HALL OF FAME, letter by letter, so each can come in by itself; spaced like the game's own headings."""
    font = ImageFont.truetype(FONT, 74); gap = 19; text = 'HALL OF FAME'; wide = [font.getlength(c) + gap for c in text]; x = W / 2 - (sum(wide) - gap) / 2; r = []
    for i, c in enumerate(text):
        m = Image.new('L', (W * 2, 200 * 2)); big = ImageFont.truetype(FONT, 148); ImageDraw.Draw(m).text((x * 2, 60), c, 255, big); r.append(np.asarray(m.resize((W, 200), Image.LANCZOS)).astype(np.float32) / 255); x += wide[i]
    return r
LETTERS, TOP = name(), 820
shade = np.linspace(0, 1, 200, dtype=np.float32)[:, None, None]; INK = lin(np.array([.97, .86, .63])) * (1 - shade) + lin(np.array([.80, .62, .34])) * shade
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); far = ((xx - W / 2) / 1050) ** 2 + ((yy - H / 2) / 720) ** 2
GRAIN = [np.random.default_rng(i).normal(0, .0045, (H, W, 1)).astype(np.float32) for i in range(6)]

def frame(f):
    g = min(f, T.STILL); im = plate(g)
    if g >= T.CUT:
        since = g - T.LOCK; warm = .010 * T.smooth((g - T.LOCK) / 60) + (.07 * math.exp(-since * .13) if since >= 0 else 0)
        im += (np.exp(-far * 4.2)[..., None] * np.array([1, .62, .28], np.float32) * warm)       # light in the air behind the logo
        if since >= 0:           # one thin ring of light runs out from the lock
            u, v, k = screen(g, 0, -1.2); r = np.sqrt((xx - u) ** 2 + ((yy - v) * 1.0) ** 2); rad = 60 + 1500 * T.ease(since / 26); a = max(0, 1 - since / 20) ** 2
            if a > 0: im += (np.exp(-((r - rad) / (10 + 60 * since / 20)) ** 2) * a * .16)[..., None] * np.array([1, .68, .34], np.float32)
        sparks(im, g)
    q = cv2.resize(im, (W // 4, H // 4), interpolation=cv2.INTER_AREA); m = q.max(-1, keepdims=True); q = np.maximum(m - .55, 0) * (.35 * q / np.maximum(m, 1e-4) + .65 * np.array([1, .68, .36], np.float32))
    im += cv2.resize(cv2.GaussianBlur(q, (0, 0), 5) * .35 + cv2.GaussianBlur(q, (0, 0), 26) * .55, (W, H), interpolation=cv2.INTER_CUBIC).clip(0)
    if g > T.NAME[0]:
        step = (T.NAME[1] - T.NAME[0] - 18) / (len(LETTERS) - 1); a = np.zeros((200, W), np.float32)
        for i, m in enumerate(LETTERS):
            j = abs(i - (len(LETTERS) - 1) / 2) * 2 * .5 * step * 2; e = T.ease((g - T.NAME[0] - j * .5) / 18)
            if e <= 0: continue
            if e < .999: m = cv2.warpAffine(cv2.GaussianBlur(m, (0, 0), .01 + 7 * (1 - e)), np.float32([[1, 0, (i - 5.5) * 7 * (1 - e)], [0, 1, 0]]), (W, 200))
            a = np.maximum(a, m * e)
        im[TOP:TOP + 200] = im[TOP:TOP + 200] * (1 - a[..., None]) + INK * a[..., None]
    o = np.clip(im, 0, None); o = np.where(o > .8, .8 + .2 * np.tanh((o - .8) / .2 * .8), o); o = np.where(o <= .0031308, o * 12.92, 1.055 * np.power(np.maximum(o, 1e-6), 1 / 2.4) - .055)
    fade = T.smooth((f + 1) / 5)
    return ((o * fade + GRAIN[f % 6]) * 255 + .5).clip(0, 255).astype(np.uint8)

if __name__ == '__main__':
    if ONLY:
        for f in ONLY: Image.fromarray(frame(f)).save(f'{OUT}_{f:04d}.png')
        sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '60', '-i', '-', '-i', WAV, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '256k', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-movflags', '+faststart', '-t', str(T.END / 60), OUT], stdin=subprocess.PIPE)
    from concurrent.futures import ThreadPoolExecutor
    from itertools import islice
    with ThreadPoolExecutor(3) as pool:
        frames = iter(range(T.END)); wait = [pool.submit(frame, f) for f in islice(frames, 6)]
        while wait:
            ff.stdin.write(wait.pop(0).result().tobytes())
            for f in islice(frames, 1): wait.append(pool.submit(frame, f))
    ff.stdin.close(); sys.exit(ff.wait())
