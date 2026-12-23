"""Cloth folds for the first-person sleeve: a tiling Babylon detail map (R albedo, G normal y, B roughness, A normal x).
One tile goes once round the arm (0.33 m) and 0.3 m along it.   python3 folds.py out.webp [preview.png]"""
import sys
import numpy as np
from PIL import Image
N = 512
rng = np.random.default_rng(341)
ky, kx = np.meshgrid(np.fft.fftfreq(N, 1 / N), np.fft.fftfreq(N, 1 / N), indexing='ij')


def noise(freq, width, tilt=0.0, stretch=1.0):
    """Periodic noise whose bands lie `tilt` radians off the line round the arm, `stretch` times longer than wide."""
    a = kx * np.cos(tilt) + ky * np.sin(tilt)
    b = -kx * np.sin(tilt) + ky * np.cos(tilt)
    r = np.hypot(a * stretch, b)
    f = np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-((r - freq) / width) ** 2)
    n = np.fft.ifft2(f).real
    return n / n.std()


def shift(img, dx, dy):
    y, x = np.meshgrid(np.arange(N), np.arange(N), indexing='ij')
    x, y = (x + dx) % N, (y + dy) % N
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, y - y0
    x1, y1 = (x0 + 1) % N, (y0 + 1) % N
    x0, y0 = x0 % N, y0 % N
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy


def blur(img, s):
    return np.fft.ifft2(np.fft.fft2(img) * np.exp(-2 * (np.pi * s / N) ** 2 * (kx ** 2 + ky ** 2))).real


# Rounded pipes with tight creases between them, crossing at two shallow angles, stronger in some places than others.
pipes = lambda n: np.sqrt(n * n + .02)
where = lambda f: .25 + .75 / (1 + np.exp(-2.2 * noise(f, 1.5)))
big = pipes(noise(5.5, 2.2, .30, 3.2)) * where(2) + .8 * pipes(noise(6.5, 2.5, -.36, 3.4)) * where(2)
small = pipes(noise(14, 5, .22, 2.4)) * where(3) + pipes(noise(16, 5, -.28, 2.4)) * where(3)
h = shift(big + .2 * small, 9 * noise(3, 1.5), 7 * noise(3, 1.5))
h = blur(h, 2.2)
h -= blur(h, 90)
yarn = noise(110, 40)
# height in texels: folds about 5 mm deep over a 0.33 m tile
z = h / h.std() * 3.1 + yarn * .10
gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / 2
gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / 2
n = np.stack([-gx, gy, np.ones_like(z)], -1)      # image rows run down, v runs up
n /= np.linalg.norm(n, axis=-1, keepdims=True)
crease = np.clip((blur(z, 7) - z) / 3.0, -1, 1)
albedo = np.clip(.5 - .24 * np.clip(crease, 0, 1) + .06 * np.clip(-crease, 0, 1) + .012 * yarn, 0, 1)
rough = np.clip(.5 + .10 * crease, 0, 1)
px = np.stack([albedo, n[..., 1] * .5 + .5, rough, n[..., 0] * .5 + .5], -1)
Image.fromarray((px * 255 + .5).astype(np.uint8), 'RGBA').save(sys.argv[1], quality=74, alpha_quality=70, method=6)
if len(sys.argv) > 2:
    l = np.array([.5, .6, .62]); s = np.clip((n * l).sum(-1), 0, 1) * (albedo * 2) ** 2
    Image.fromarray((np.tile(s, (1, 2)) * 200).clip(0, 255).astype(np.uint8)).save(sys.argv[2])
