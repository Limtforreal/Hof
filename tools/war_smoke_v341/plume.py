"""One column of oil-fire smoke, lit three ways, for the far horizon of both maps (original work, no source images).

    python3 tools/war_smoke_v341/plume.py assets/textures/war_smoke_v341.webp [preview.png]

Puffs piled along a wind-bent column are pushed out by layers of |noise|, which gives the round lumps and sharp creases of a
hot column. The volume is then lit with light travelling through the smoke. Channels (square roots): R sun from the left,
G open sky, B fire at the foot; A cover. The game picks the colours, so one picture serves dusk and night."""
import sys
import numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import map_coordinates, zoom, gaussian_filter

K = 56                                  # voxels per unit
W, H, D = 5.0, 10.0, 3.4                # units
NX, NY, NZ = int(W*K), int(H*K), int(D*K)
rng = np.random.default_rng(341)
PERM = np.concatenate([rng.permutation(256)]*3).astype(np.int32)
GRAD = rng.normal(size=(256, 3)).astype(np.float32); GRAD /= np.linalg.norm(GRAD, axis=1, keepdims=True)

axis = lambda y: .80 + .02*y + .0215*y*y                 # the wind leans it to the right
radius = lambda y: .17 + .125*np.power(np.maximum(y, 0), .98)

def noise(p):
    i = np.floor(p).astype(np.int32); f = (p-i).astype(np.float32); u = f*f*f*(f*(f*6-15)+10); i &= 255; out = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2], np.int32)
        g = GRAD[PERM[PERM[PERM[i[:, 0]+o[0]]+i[:, 1]+o[1]]+i[:, 2]+o[2]]]
        w = np.prod(np.where(o, u, 1-u), axis=1); out = out + w*np.einsum('ij,ij->i', g, f-o)
    return out

def puffs():
    y, k, out = .05, 0, []
    while y < H+.6:
        r = radius(y); a = k*2.39996+rng.normal()*.5; off = r*rng.uniform(.25, .62); s = r*rng.uniform(.58, .86)
        out.append((axis(y)+off*np.cos(a), y+rng.normal()*.1*r, off*np.sin(a), s)); y += r*.17; k += 1
    return out
PUFFS = puffs()

def slab(rows):
    y0, y1 = rows
    Y, X, Z = np.meshgrid((np.arange(y0, y1)+.5)/K, (np.arange(NX)+.5)/K, (np.arange(NZ)+.5)/K-D/2, indexing='ij')
    X, Y, Z = (v.astype(np.float32) for v in (X, Y, Z)); d = np.full(X.shape, 9., np.float32)
    for (px, py, pz, s) in PUFFS:
        if py+s*1.8 < y0/K or py-s*1.8 > y1/K: continue
        e = np.sqrt((X-px)**2+((Y-py)*.92)**2+(Z-pz)**2)-s; k = .22*s; h = np.clip(.5+.5*(d-e)/k, 0, 1); d = d*(1-h)+e*h-k*h*(1-h)
    r = radius(Y); d /= r; m = d < .75
    q = np.stack([(X-axis(Y))/r, 8.*np.log(radius(Y)/.17), Z/r], -1)[m]      # lumps grow with the column
    warp = np.stack([noise(q*.9+7.3), noise(q*.9+31.7), noise(q*.9+57.1)], -1)*.55; q = q+warp; bump = 0; a, f = 1., 1.15
    for o in range(6): bump = bump+a*np.abs(noise(q*f+o*19.7))*1.55; a *= .52; f *= 2.07
    y = Y[m]; body = np.clip((.42*bump-d[m]-.12)*7., 0, 1)
    # High up it thins and breaks into wisps, and nothing reaches the picture's edge.
    rag = noise(q*.75+91.)*3.2+noise(q*2.1+13.)*1.3; x = X[m]; body *= np.clip((H-1.5-y+rag)/3.6, 0, 1)**1.4*np.clip((H-y)/.9, 0, 1)*np.clip(y/.25, 0, 1)*np.clip((W-.05-x)/.5, 0, 1)
    out = np.zeros(X.shape, np.float32); out[m] = body*(26./(1+.62*y)); return out

def march(vol, k, to, steps, length):
    """Optical depth from every voxel of the small volume towards a direction (or a point)."""
    sh = vol.shape; g = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in sh], indexing='ij')); tau = np.zeros(sh, np.float32); prev = 0.
    for i in range(steps):
        t = length*((i+1)/steps)**1.7; mid = (t+prev)/2; p = g+(np.asarray(to, np.float32).reshape(3, 1, 1, 1)*mid*k if np.ndim(to) == 1 else to*(mid/length))
        tau += map_coordinates(vol, p, order=1, mode='constant')*(t-prev); prev = t
    return tau
soft = lambda tau: .62*np.exp(-tau)+.26*np.exp(-tau*.32)+.12*np.exp(-tau*.09)      # light that bounced inside still gets through

def job(a): return march(*a)

if __name__ == '__main__':
    with Pool(4) as pool:
        n = 32; cuts = np.linspace(0, NY, n+1).astype(int); vol = np.concatenate(pool.map(slab, list(zip(cuts[:-1], cuts[1:])), 1), 0)
        s = 1/3; small = zoom(gaussian_filter(vol, 1.2), s, order=1); k = K*s; unit = lambda *v: np.array(v)/np.linalg.norm(v)
        dirs = [unit(.42, -.80, .42)]+[unit(*v) for v in ((1, 0, .1), (.7, .7, .2), (.7, -.7, .2), (.35, .1, 1), (.2, -1, .4), (.2, 1, .4))]        # (up, right, near)
        g = np.stack(np.meshgrid(*[np.arange(x, dtype=np.float32) for x in small.shape], indexing='ij')); foot = np.array([.12*k, 1.0*k, (D/2+.45)*k], np.float32).reshape(3, 1, 1, 1)
        taus = pool.map(job, [(small, k, dirs[0], 26, 3.2)]+[(small, k, v, 10, 2.2) for v in dirs[1:]])
    sun = soft(taus[0]); sky = np.mean([soft(t*.8) for t in taus[1:]], 0)
    way = foot-g; dist = np.sqrt((way**2).sum(0))/k; tau = np.zeros_like(small)
    for i in range(12): tau += map_coordinates(small, g+way*((i+.5)/12), order=1, mode='constant')*dist/12
    fire = soft(tau*.22)/(.35+dist**2*.55)
    img = np.zeros((3, NY, NX), np.float32); T = np.ones((NY, NX), np.float32); up = [zoom(c, [a/b for a, b in zip(vol.shape, c.shape)], order=1) for c in (sun, sky, fire)]
    for z in range(NZ-1, -1, -1):
        a = 1-np.exp(-vol[:, :, z]/K); w = T*a
        for c in range(3): img[c] += w*up[c][:, :, z]
        T *= 1-a
    cover = 1-T; rgb = img/np.maximum(cover, 1e-4)
    # Colour runs a little past the edge, so filtering never picks up black.
    wgt = gaussian_filter(cover, 3)+1e-5; rgb = np.stack([np.where(cover > .05, c, gaussian_filter(c*cover, 3)/wgt) for c in rgb]); rgb /= np.array([rgb[c][cover > .5].max() for c in range(3)]).reshape(3, 1, 1)
    out = np.dstack([np.sqrt(np.clip(c, 0, 1)) for c in rgb]+[np.clip(cover*1.02, 0, 1)])[::-1]
    im = Image.fromarray((out*255+.5).astype('uint8'), 'RGBA').resize((512, 1024), Image.LANCZOS); im.save(sys.argv[1], quality=82, method=6, alpha_quality=88)
    if len(sys.argv) > 2:
        a = np.asarray(im).astype(np.float32)/255; r2, g2, b2 = (a[..., i:i+1]**2 for i in range(3)); al = a[..., 3:]
        def comp(sun, sky, fire, bg): return np.clip((r2*sun+g2*sky+b2*fire)*al+np.array(bg)*(1-al), 0, 1)**(1/2.2)
        day = comp(np.array([.62, .42, .27]), np.array([.16, .16, .19]), np.array([.9, .3, .06]), [.62, .47, .34]); night = comp(np.zeros(3), np.array([.012, .016, .024]), np.array([1.5, .5, .1]), [.012, .017, .027])
        raw = np.concatenate([a[..., :3], np.repeat(al, 3, 2)], 1); Image.fromarray((np.concatenate([day, night, raw], 1)*255).astype('uint8')).save(sys.argv[2])
