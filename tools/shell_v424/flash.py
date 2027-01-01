"""The fire at the barrel of a shotgun: burning powder gas caught in the first hundredths of a second (original work).

    python3 tools/shell_v424/flash.py OUT.npz [voxels per side]

Four different shots, each at two moments. Gas leaves in one thick tongue and a few ragged side jets; where it is thick it is
white, where it has met the air it is orange and torn. Seen from behind the gun and from the side, like smoke.py."""
import sys
import numpy as np
from multiprocessing import Pool
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 144; SIZE = 1.; H = SIZE/N

def lumps(rng, n=96):
    out = 0.
    for o in range(4): a = gaussian_filter(rng.standard_normal((n, n, n)).astype(np.float32), n/11/2**o, mode='wrap'); out = out+np.abs(a/a.std())*.6**o
    return (out-out.mean())/out.std()

def shot(job):
    k, late = job; rng = np.random.default_rng(424+k); d = np.zeros((N, N, N), np.float32); jets = [(0., 0., 1., 1.)]; turn = rng.random()*6.283; n = rng.integers(5, 8)
    for i in range(n): jets.append((rng.uniform(.45, 1.35), turn+i*6.283/n+rng.normal()*.28, rng.uniform(.34, .74), rng.uniform(.45, .9)))
    for lean, a, reach, fat in jets:
        bend = rng.normal(size=3)*.10; reach *= .80 if late else .62
        for i in range(260 if lean == 0 else 90):
            s = rng.random()**.8; wide = (.030+.16*s)*fat*(1 if lean == 0 else .55); v = np.array([np.cos(lean), np.sin(lean)*np.sin(a), np.sin(lean)*np.cos(a)]); p = v*reach*s+bend*s*s*reach+rng.normal(size=3)*wide*.42; p[0] = max(p[0], .004)
            r = (.012+.032*s)*fat*rng.uniform(.6, 1.3); c = np.array([p[0]+.06, p[1]+SIZE/2, p[2]+SIZE/2])/H-.5; q = max(r/H, .8); lo = np.maximum(0, np.floor(c-2.6*q)).astype(int); hi = np.minimum(N, np.ceil(c+2.6*q)+1).astype(int)
            if (hi <= lo).any(): continue
            e = [np.exp(-.5*((np.arange(lo[x], hi[x])-c[x])/q)**2) for x in range(3)]; d[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]] += (rng.uniform(.5, 1.5)*(1.25-s)*(.022/r)**1.2*np.einsum('i,j,k->ijk', *e)).astype(np.float32)
    g = np.stack(np.meshgrid(*[(np.arange(N, dtype=np.float32)+.5)*H-o for o in (.06, SIZE/2, SIZE/2)], indexing='ij')); far = np.sqrt((g**2).sum(0))+1e-4
    # The lumps are pulled out along the way the gas flies, so the edge is torn into tongues, not into round puffs.
    way = g/far; noise = lumps(rng); p = np.stack([way[0]*64+np.log(far+.05)*11, way[1]*64, way[2]*64]); b = map_coordinates(noise, p+9, order=1, mode='grid-wrap')+.55*map_coordinates(noise, p*2.3+40, order=1, mode='grid-wrap')
    fade = np.clip(1.06-far/(.66 if late else .54), 0, 1); d = np.maximum(0, d**.8*(1+.62*b)-(.34 if late else .16)*(.25+far*2))*fade*(.62 if late else 1)
    back = np.exp(-far*far/.0022)*9*(1-.5*late)                          # the white heart at the barrel
    out = []
    for axis in (0, 2): out.append((d+back).sum(axis)*H)
    return out

if __name__ == '__main__':
    with Pool(4) as pool: r = pool.map(shot, [(k, late) for k in range(4) for late in (0, 1)], 1)
    np.savez_compressed(OUT, behind=np.stack([a[0] for a in r]), side=np.stack([a[1] for a in r]))
    print('flash', [round(float(a[0].max()), 2) for a in r])
