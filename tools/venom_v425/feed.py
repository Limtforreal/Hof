# feed.py : the VENOMOUS HOLE kill feed pieces, cut from the owner's picture (feed.jpg: its line, enlarged twice; that line was 136..1224 x 244..500)
#  assets/ui/killfeed/venom_sky.webp   dark band, green lines, smoke and stars without the writing, alpha = light
#  assets/ui/killfeed/venom_gun.webp   the weapon
#  assets/ui/killfeed/venom_marks.webp black hole (left) and skull (right), two squares
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as N
H = os.path.dirname(os.path.abspath(__file__)); O = sys.argv[1] if len(sys.argv) > 1 else os.path.join(H, '../../assets/ui/killfeed')
im = np.asarray(Image.open(os.path.join(H, 'feed.jpg')).convert('RGB')).astype(float); at = lambda x, y: (int((x - 136) * 2), int((y - 244) * 2))

def solid(x0, y0, x1, y1, floor, soft, close=2):
    """A thing on the dark band: opaque inside its outline, its glow fades out."""
    (x0, y0), (x1, y1) = at(x0, y0), at(x1, y1); a = im[y0:y1, x0:x1]; m = a.max(2); al = np.clip((m - floor) / soft, 0, 1); body = N.binary_fill_holes(N.binary_closing(m > floor + soft * .6, iterations=close)); al = np.maximum(al, N.gaussian_filter(body.astype(float), .8) * body)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; e = np.minimum.reduce([xx, a.shape[1] - 1 - xx, yy, a.shape[0] - 1 - yy]); return np.dstack([a, al * np.clip(e / 8, 0, 1) * 255])

def save(name, a, size, q=86):
    g = Image.fromarray(np.clip(a, 0, 255).round().astype('uint8'), 'RGBA').resize(size, Image.LANCZOS); p = os.path.join(O, name); g.save(p, quality=q, alpha_quality=88, method=6); print(name, g.size, os.path.getsize(p))

hole = solid(146, 335, 232, 421, 42, 46); skull = solid(729, 348, 791, 410, 70, 70, 1); two = lambda a: np.asarray(Image.fromarray(a.round().astype('uint8'), 'RGBA').resize((160, 160), Image.LANCZOS)).astype(float); save('venom_marks.webp', np.hstack([two(hole), two(skull)]), (320, 160))
gun = solid(459, 340, 716, 420, 44, 26, 3); gun[..., :3] = 255 * (gun[..., :3] / 255) ** .82; save('venom_gun.webp', gun, (476, 148))      # a little lighter: it is 20 px high on a phone

# the band: the writing, the gun and the marks are painted out with the band around them, its light becomes alpha
a = im.copy(); x = np.arange(a.shape[1]); out = np.zeros(a.shape[:2], bool)
for b in ((144, 343, 234, 413), (234, 352, 440, 402), (458, 341, 718, 417), (728, 348, 1210, 408)): (x0, y0), (x1, y1) = at(*b[:2]), at(*b[2:]); out[y0:y1, x0:x1] = True
w = (~out).astype(float); s = (20, 14); fill = np.dstack([N.gaussian_filter(a[..., c] * w, s) for c in range(3)]) / np.maximum(N.gaussian_filter(w, s), 1e-3)[..., None]; soft = N.gaussian_filter(out.astype(float), 4)[..., None]; a = a * (1 - soft) + np.minimum(fill, [18, 26, 28]) * soft
yy = np.arange(a.shape[0])[:, None]; m = np.clip(a - [7, 8, 10], 0, 255); top = m.max(2); al = np.clip(np.clip((top - 4) / 250, 0, 1) ** .78 * 1.15, 0, 1); rgb = m / np.maximum(top, 1)[..., None] * (255 * (top / 255) ** .3)[..., None]
plate = .80 * np.clip(x / 240, 0, 1) * np.clip((a.shape[1] - 1 - x) / 240, 0, 1) * np.clip((91 - abs(yy - 268)) / 4, 0, 1)
e = np.minimum.reduce(np.broadcast_arrays(x[None], a.shape[1] - 1 - x[None], yy, a.shape[0] - 1 - yy)); al = al * np.clip(e / 40, 0, 1); A = al + plate * (1 - al)
rgb = (rgb * al[..., None] + np.array([9, 12, 15]) * (plate * (1 - al))[..., None]) / np.maximum(A, 1e-3)[..., None]; save('venom_sky.webp', np.dstack([rgb, A * 255]), (1240, 292), 80)
