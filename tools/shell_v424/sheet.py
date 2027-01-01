"""Step 2 of 2: one sheet of 8 x 5 pictures for everything in front of a shotgun's barrel.

    python3 tools/shell_v424/sheet.py FLASH.npz SMOKE_A.npz SMOKE_B.npz assets/textures/shell_v424

Writes <name>.webp and <name>_lo.webp. Rows: fire from behind, fire from the side (R light), smoke from behind twice, smoke from
the side (R sun, G open sky, both square roots, A cover). Every smoke picture is cut close round its cloud, so the game draws
no empty glass; the sizes it needs are printed: [half width, middle away from the barrel], metres."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
C = 192; fl = np.load(sys.argv[1]); A, B = np.load(sys.argv[2]), np.load(sys.argv[3]); sheet = np.zeros((5*C, 8*C, 4), np.float32); H = 1.9/A['behind'].shape[-1]
res = lambda a, n=C: np.asarray(Image.fromarray(a.astype(np.float32)).resize((n, n), Image.BICUBIC))
y, x = np.meshgrid(np.linspace(-1, 1, C), np.linspace(-1, 1, C), indexing='ij'); edge = np.clip((1-np.maximum(abs(x), abs(y)))/.06, 0, 1)
mid = lambda a, y, x: a[int(len(a)*y):int(len(a)*(1-y)), int(len(a)*x):int(len(a)*(x+1-2*y))]
for i in range(8):
    for row, a in ((0, mid(fl['behind'][i][::-1], .15, .15)), (1, mid(fl['side'][i].T[::-1], .10, 0))):      # .70 and .80 m wide
        e = edge if row == 0 else np.clip((1-np.maximum(x, abs(y)))/.06, 0, 1); v = (1-np.exp(-np.maximum(res(a), 0)*2.6))*e; sheet[row*C:row*C+C, i*C:i*C+C] = np.stack([v, v, v, np.ones_like(v)], -1)
def cut(a, cy, cx, r):
    n = int(np.ceil(r/H)); p = np.pad(a, n); iy, ix = int(round(cy/H))+n, int(round(cx/H))+n; return p[iy-n:iy+n, ix-n:ix+n]
for row, src, key in ((2, A, 'behind'), (3, B, 'behind'), (4, A, 'side')):
    sizes = []; last = 0
    for i in range(8):
        L, K, cov = [q[::-1] if key == 'behind' else q.T[::-1] for q in src[key][i]]; ys, xs = np.nonzero(cov > .03)
        if key == 'behind': cy = cx = .95; r = max(abs((ys+.5)*H-.95).max(), abs((xs+.5)*H-.95).max())
        else: cy = .95; cx = (xs.min()+xs.max()+1)/2*H; r = max((xs.max()-xs.min()+1)/2*H, abs((ys+.5)*H-.95).max())
        r = last = max(last, r*1.06); w = gaussian_filter(cov, 2)+1e-4; L, K = [np.where(cov > .06, q, gaussian_filter(q*cov, 2)/w) for q in (L, K)]          # colour runs past the rim
        L, K, cov = [np.clip(res(cut(q, cy, cx, r)), 0, 1) for q in (L, K, cov)]; sizes.append([round(r, 3), round(cx-.10, 3)] if key == 'side' else round(r, 3))
        sheet[row*C:row*C+C, i*C:i*C+C] = np.stack([np.sqrt(np.clip(L*1.25, 0, 1)), np.sqrt(np.clip(K*1.25, 0, 1)), np.zeros_like(L), np.clip(cov*1.05, 0, 1)*edge], -1)
    print(key, sizes)
im = Image.fromarray((np.clip(sheet, 0, 1)*255+.5).astype('uint8'), 'RGBA')
im.save(sys.argv[4]+'.webp', quality=84, method=6, alpha_quality=86, exact=True); im.resize((im.width//2, im.height//2), Image.BOX).save(sys.argv[4]+'_lo.webp', quality=80, method=6, alpha_quality=80, exact=True)
