# feed.py : the HELLRIDER kill feed pieces, cut from the owner's picture (feed.jpg, the lower band of sheet.jpg enlarged)
#  assets/ui/killfeed/hell_sky.webp   fire and smoke band without the writing, alpha = light, on a soft dark plate
#  assets/ui/killfeed/hell_gun.webp   the glowing rifle
#  assets/ui/killfeed/hell_marks.webp emblem (left) and skull (right), 200 px tall
import os, numpy as np
from PIL import Image
from scipy import ndimage as N
H = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(H, '../../assets/ui/killfeed')
im = np.asarray(Image.open(os.path.join(H, 'feed.jpg')).convert('RGB')).astype(float)

def lit(a, floor=26, gain=1.25):
    """The picture's near-black background becomes transparent, its light keeps its colour."""
    a = np.clip(a - [9, 10, 13], 0, 255); m = a.max(2); al = np.clip((m - floor) * gain, 0, 255); rgb = np.where(m[..., None] > 0, a / np.maximum(m, 1)[..., None] * np.minimum(255, m * 1.12)[..., None], 0)
    return rgb, al

def fade(shape, px):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]; e = np.minimum.reduce([xx, shape[1] - 1 - xx, yy, shape[0] - 1 - yy]); return np.clip(e / px, 0, 1)

def save(name, rgb, al, size=None, q=84):
    g = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).round().astype('uint8'), 'RGBA')
    if size: g = g.resize(size, Image.LANCZOS)
    p = os.path.join(O, name); g.save(p, quality=q, alpha_quality=80, method=6); print(name, g.size, os.path.getsize(p))

def cut(box, floor=40):
    x0, y0, x1, y1 = box; rgb, al = lit(im[y0:y1, x0:x1], floor); return rgb, al * fade(al.shape, 7)

er, ea = cut((334, 143, 438, 263)); sr, sa = cut((1160, 158, 1240, 250))
h = 200; sheet = Image.new('RGBA', (320, h))
for (rgb, al), x, w in (((er, ea), 0, round(104 * h / 120)), ((sr, sa), 180, 140)):
    g = Image.fromarray(np.dstack([rgb, al]).round().clip(0, 255).astype('uint8'), 'RGBA'); hh = round(al.shape[0] * w / al.shape[1]); g = g.resize((w, hh), Image.LANCZOS); sheet.paste(g, (x, (h - hh) // 2))
p = os.path.join(O, 'hell_marks.webp'); sheet.save(p, quality=86, method=6); print('hell_marks', sheet.size, os.path.getsize(p))
gr, ga = cut((818, 168, 1148, 246), 34); save('hell_gun.webp', gr, ga)

# band: fade the writing out where it stands, keep the flames above and below it
x0, y0, x1, y1 = 40, 18, 1890, 366; a = im[y0:y1, x0:x1]; hole = np.zeros(a.shape[:2])
for b in ((338, 146, 436, 262), (450, 170, 806, 244), (820, 168, 1146, 246), (1160, 158, 1242, 250), (1256, 170, 1586, 242)): hole[b[1] - y0:b[3] - y0, b[0] - x0:b[2] - x0] = 1
hole = np.clip(N.gaussian_filter(N.maximum_filter(hole, 9), 6), 0, 1); rgb, al = lit(a, 10, 1.5); al = al * (1 - hole) * fade(al.shape, 26) / 255
yy, xx = np.mgrid[0:al.shape[0], 0:al.shape[1]]; mid = (206 - y0)
plate = .84 * np.clip((xx - 200) / 130, 0, 1) * np.clip((al.shape[1] - 230 - xx) / 130, 0, 1) * np.clip((78 - abs(yy - mid)) / 34, 0, 1)
out = al + plate * (1 - al); rgb = (rgb * al[..., None] + np.array([9, 5, 4]) * (plate * (1 - al))[..., None]) / np.maximum(out, 1e-3)[..., None]
save('hell_sky.webp', rgb, out * 255, (1240, round(1240 * al.shape[0] / al.shape[1])), 74)
