# feed.py [preview.png] : the A5 ASTRAL kill feed pieces, cut from the reference picture (feed.jpg)
#  assets/ui/killfeed/astral_sky.webp  the nebula and star waves, without the writing, alpha = light
#  assets/ui/killfeed/astral_gun.webp  the weapon with its rings (the wheel's own picture, small)
#  assets/ui/killfeed/astral_marks.svg emblem (0 0 72 74) and skull (72 0 56 64), traced
import sys, os, numpy as np, cv2
from PIL import Image
from scipy import ndimage as N
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..'); O = os.path.join(R, 'assets/ui/killfeed'); os.makedirs(O, exist_ok=True)
im = Image.open(os.path.join(H, 'feed.jpg')).convert('RGB')

def trace(box, axis, floor, local, k=12, eps=2.2):
    c = im.crop(box); w, h = c.size
    a = N.gaussian_filter(np.asarray(c.resize((w*k, h*k), Image.BICUBIC)).astype(float).max(2), k*.3)
    # both marks are symmetric: average with the mirror image, which also halves the JPEG noise
    x = np.arange(w*k); a = (a + N.map_coordinates(a, np.meshgrid(np.arange(h*k), np.clip(2*axis*k - x, 0, w*k-1), indexing='ij'), order=1)) / 2
    hi, lo = N.maximum_filter(a, 9*k), N.minimum_filter(a, 5*k)
    m = (a > (np.maximum(floor, lo + (hi - lo)*.58) if local else floor)).astype('uint8')
    d = ''
    for q in cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)[0]:
        if cv2.contourArea(q) < 2.2*k*k: continue
        q = cv2.approxPolyDP(q, eps, True)[:, 0] / k
        d += 'M' + 'L'.join('%.1f %.1f' % tuple(p) for p in q) + 'z'
    return d

em, sk = trace((160, 340, 232, 414), 35.45, 120, True), trace((736, 346, 792, 410), 27.6, 135, False)
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 74"><defs>'
       '<linearGradient id="a" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="68"><stop stop-color="#7ef2ff"/><stop offset=".36" stop-color="#8fd0ff"/><stop offset=".6" stop-color="#a68cf4"/><stop offset="1" stop-color="#c552f2"/></linearGradient>'
       '<linearGradient id="b" gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="44" y2="58"><stop stop-color="#7fe6f5"/><stop offset=".45" stop-color="#a3b9f7"/><stop offset="1" stop-color="#d06af0"/></linearGradient></defs>'
       f'<path fill="url(#a)" fill-rule="evenodd" d="{em}"/><path fill="url(#b)" fill-rule="evenodd" transform="translate(72)" d="{sk}"/></svg>')
open(os.path.join(O, 'astral_marks.svg'), 'w').write(svg)

# sky: fade the writing out, light becomes alpha, and a soft dark plate behind the writing keeps it readable over any picture
x0, y0, x1, y1 = 120, 255, 1240, 505
a = np.asarray(im.crop((x0, y0, x1, y1))).astype(float); hole = np.zeros(a.shape[:2])
for bx in ((157, 338, 452, 414), (446, 330, 734, 426), (722, 343, 1180, 407), (730, 343, 800, 424)): hole[bx[1]-y0:bx[3]-y0, bx[0]-x0:bx[2]-x0] = 1
hole = np.clip(N.gaussian_filter(N.maximum_filter(hole, 9), 7), 0, 1)
a = np.clip(a - [7, 8, 13], 0, 255) * (1 - hole)[..., None]
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; edge = np.minimum.reduce([xx, a.shape[1]-1-xx, yy, a.shape[0]-1-yy]); a *= np.clip(edge/28, 0, 1)[..., None]
al = np.clip(a.max(2)*1.35, 0, 255); rgb = np.where(al[..., None] > 0, a / np.maximum(a.max(2), 1)[..., None] * 255, 0)
plate = .86 * np.clip(xx/110, 0, 1) * np.clip((a.shape[1]-1-xx)/110, 0, 1) * np.clip((yy-52)/34, 0, 1) * np.clip((a.shape[0]-53-yy)/34, 0, 1)
al /= 255; out = al + plate*(1-al); rgb = (rgb*al[..., None] + np.array([4, 5, 11])*(plate*(1-al))[..., None]) / np.maximum(out, 1e-3)[..., None]; al = out*255
Image.fromarray(np.dstack([rgb, al]).round().astype('uint8'), 'RGBA').save(os.path.join(O, 'astral_sky.webp'), quality=72, alpha_quality=70, method=6)
g = Image.open(os.path.join(R, 'assets/ui/wheels/astral.webp')); g = g.crop(g.getbbox()); g.resize((420, round(420*g.height/g.width)), Image.LANCZOS).save(os.path.join(O, 'astral_gun.webp'), quality=80, method=6)
for f in sorted(os.listdir(O)): print(f, os.path.getsize(os.path.join(O, f)), g.size)
