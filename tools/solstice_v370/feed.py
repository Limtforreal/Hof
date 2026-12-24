# feed.py : the STG SOLSTICE kill feed pieces, cut from the owner's picture (feed.jpg: its line, enlarged)
#  assets/ui/killfeed/solstice_sky.webp   dark band, golden lines, dust and snowflakes without the writing, alpha = light
#  assets/ui/killfeed/solstice_gun.webp   the weapon
#  assets/ui/killfeed/solstice_marks.webp emblem (left) and skull (right), two squares
import os, numpy as np
from PIL import Image
from scipy import ndimage as N
H = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(H, '../../assets/ui/killfeed')
im = np.asarray(Image.open(os.path.join(H, 'feed.jpg')).convert('RGB')).astype(float)

def solid(box, floor, soft):
    """A thing on the dark band: opaque inside its outline, its glow fades out."""
    x0, y0, x1, y1 = box; a = im[y0:y1, x0:x1]; m = a.max(2); al = np.clip((m - floor) / soft, 0, 1); body = N.binary_fill_holes(N.binary_closing(m > floor + soft * .6, iterations=2)); al = np.maximum(al, N.gaussian_filter(body.astype(float), .8) * body)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; e = np.minimum.reduce([xx, a.shape[1] - 1 - xx, yy, a.shape[0] - 1 - yy]); return np.dstack([a, al * np.clip(e / 6, 0, 1) * 255])

def save(name, a, size=None, q=86):
    g = Image.fromarray(np.clip(a, 0, 255).round().astype('uint8'), 'RGBA')
    if size: g = g.resize(size, Image.LANCZOS)
    p = os.path.join(O, name); g.save(p, quality=q, alpha_quality=85, method=6); print(name, g.size, os.path.getsize(p))

mark = np.hstack([solid((79, 162, 213, 296), 46, 60), solid((1213, 162, 1347, 296), 60, 70)]); save('solstice_marks.webp', mark, (320, 160))
gun = solid((702, 155, 1180, 316), 44, 40); gun[126:, :188, 3] = gun[126:, 250:, 3] = gun[157:, :, 3] = 0; l, n = N.label(gun[..., 3] > 90); big = l == 1 + np.argmax(N.sum(l > 0, l, range(1, n + 1))); gun[..., 3] *= np.clip(N.gaussian_filter(N.binary_dilation(big, iterations=3).astype(float), 1) * 1.6, 0, 1); save('solstice_gun.webp', gun, (440, 148))

# the band: the writing, the gun and the marks are painted out with the band above and below them, its light becomes alpha
a = im.copy(); x = np.arange(a.shape[1]); hole = np.zeros(a.shape[:2], bool)
for x0, y0, x1, y1 in ((72, 158, 222, 300), (226, 186, 652, 278), (698, 152, 1188, 314), (1212, 168, 1350, 290), (1350, 186, 2140, 278)): hole[y0:y1, x0:x1] = True
bg = np.where(hole[..., None], 0, a); w = (~hole).astype(float); s = (22, 14); fill = np.dstack([N.gaussian_filter(bg[..., c], s) for c in range(3)]) / np.maximum(N.gaussian_filter(w, s), 1e-3)[..., None]
yy = np.arange(a.shape[0])[:, None]; inner = np.array([26, 22, 16]) * np.exp(-((x - 1080) / 700.) ** 2)[None, :, None]; soft = N.gaussian_filter(hole.astype(float), 5)[..., None]; a = a * (1 - soft) + np.minimum(fill, inner + 8) * soft
m = np.clip(a - [5, 6, 9], 0, 255); top = m.max(2); al = np.clip((top - 5) / 250, 0, 1) ** .78 * 1.15; al = np.clip(al, 0, 1); rgb = m / np.maximum(top, 1)[..., None] * (255 * (top / 255) ** .3)[..., None]  # light over a bright place stays light
plate = .80 * np.clip(x / 260, 0, 1) * np.clip((a.shape[1] - 1 - x) / 260, 0, 1) * np.clip((94 - abs(yy - 228)) / 5, 0, 1)
e = np.minimum.reduce(np.broadcast_arrays(x[None], a.shape[1] - 1 - x[None], yy, a.shape[0] - 1 - yy)); al = al * np.clip(e / 40, 0, 1); out = al + plate * (1 - al)
rgb = (rgb * al[..., None] + np.array([10, 9, 9]) * (plate * (1 - al))[..., None]) / np.maximum(out, 1e-3)[..., None]; save('solstice_sky.webp', np.dstack([rgb, out * 255]), (1240, 268), 80)
