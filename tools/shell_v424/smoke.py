"""The smoke a shotgun shell throws out of the barrel, simulated (original work, no source images). Step 1 of 2, see sheet.py.

    python3 tools/shell_v424/smoke.py OUT.npz [seed] [cells across]

A puff of hot gas leaves the barrel (the foot of the box) in a few hundredths of a second, the air stops it, and it rolls up,
swells, rises a little and breaks into wisps. Saves eight moments, each lit by the sun and by the sky, seen from behind the
gun and from the side. Arrays are [away from the barrel, up, across]."""
import sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.fft import rfftn, irfftn
from scipy.ndimage import map_coordinates, gaussian_filter
OUT = sys.argv[1]; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1; N = int(sys.argv[3]) if len(sys.argv) > 3 else 80
SIZE = 1.9; H = SIZE/N; S = (int(N*1.4), N, N); LIFE = 1.15; WHEN = LIFE*((np.arange(8)+.9)/8)**1.7
pool = ThreadPoolExecutor(4); rng = np.random.default_rng(SEED)
G = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in S], indexing='ij'))
K = [(2*np.pi*f(n)).astype(np.float32).reshape([-1 if i == a else 1 for i in range(3)]) for a, (n, f) in enumerate(zip(S, (np.fft.fftfreq, np.fft.fftfreq, np.fft.rfftfreq)))]
K2 = K[0]**2+K[1]**2+K[2]**2; CALM = np.exp(-(K2/7.)**3).astype(np.float32); K2[K2 < 1e-6] = 1e9
at = lambda f, p: map_coordinates(f, p, order=1, mode='nearest')
def carry(f, back, ahead):                                              # MacCormack: keeps thin detail
    a = at(f, back); c = at(f+.5*(f-at(a, ahead)), back); return np.clip(c, np.minimum(a, .9*a-.02), np.maximum(a, 1.1*a+.02))
d = lambda f, a: (np.roll(f, -1, a)-np.roll(f, 1, a))*.5
v = [np.zeros(S, np.float32) for _ in range(3)]; smoke = np.zeros(S, np.float32); heat = np.zeros(S, np.float32)
z, y, x = G[0]*H-.10, (G[1]+.5)*H-SIZE/2, (G[2]+.5)*H-SIZE/2
edge = np.minimum.reduce([np.clip(G[i]/5, 0, 1)*np.clip((S[i]-1-G[i])/7, 0, 1) for i in range(3)])
lump = lambda s: (lambda a: a/a.std())(gaussian_filter(rng.normal(size=S).astype(np.float32), s, mode='wrap'))
t = 0.; shots = []; t0 = time.time(); n = 0
while len(shots) < 8:
    dt = .0035 if t < .09 else .010 if t < .4 else .016
    if n % 4 == 0: rough = [.6*lump(N/21)+lump(N/36) for _ in range(3)]  # the air is never still
    if t < .05:                                                         # the gas of the shell: a hard jet, ragged at the rim
        r = np.sqrt(x*x+y*y); jet = np.clip(1.5-r/(.055+.25*np.clip(z, 0, 1)), 0, 1)*(z > -.05)*(z < .16); ragged = np.clip(1+.55*lump(N/22), .1, 2.2)
        push = jet*ragged; v[0] = np.maximum(v[0], push*17*(1-t/.06)*np.clip(1+.5*rough[0], .2, 2)); v[1] = v[1]+push*rough[1]*3.4+push*y*26; v[2] = v[2]+push*rough[2]*3.4+push*x*26; smoke = np.maximum(smoke, np.clip(push, 0, 1.3)); heat = np.maximum(heat, np.clip(push, 0, 1))
    w = [d(v[2], 1)-d(v[1], 2), d(v[0], 2)-d(v[2], 0), d(v[1], 0)-d(v[0], 1)]; m = np.sqrt(sum(a*a for a in w)); g = [d(m, a) for a in range(3)]; q = np.sqrt(sum(a*a for a in g))+1e-4; g = [a/q for a in g]
    e = 5.5*np.clip(smoke, 0, 1)*dt                                     # curl kept alive
    c = [g[1]*w[2]-g[2]*w[1], g[2]*w[0]-g[0]*w[2], g[0]*w[1]-g[1]*w[0]]
    for a in range(3): v[a] = (v[a]+e*c[a]+rough[a]*np.clip(smoke, 0, .6)*dt*(15 if t < .3 else 6))*edge
    v[1] = v[1]+heat*dt*2.6+smoke*dt*.35
    for a in (1, 2): v[a] = v[a]-(v[a]*smoke).sum()/(smoke.sum()+1e-3)*np.clip(smoke*2, 0, 1)*.5        # the cloud stays in the middle of its picture
    F = list(pool.map(lambda a: rfftn(a, workers=1)*CALM, v)); P = 1j*(K[0]*F[0]+K[1]*F[1]+K[2]*F[2])/K2
    v = list(pool.map(lambda i: irfftn(F[i]+1j*K[i]*P, s=S, workers=1).astype(np.float32), range(3)))
    drag = np.exp(-dt*(3.2 if t < .25 else 1.4)); v = [a*drag for a in v]
    step = np.stack(v)*(dt/H); mid = np.stack(list(pool.map(lambda a: at(a, G-step*.5), step)))
    *v, smoke, heat = pool.map(lambda f: carry(f, G-mid, G+mid), [*v, smoke, heat])
    smoke = np.clip(smoke, 0, 1.4)*np.exp(-dt*.5)*edge; heat = np.clip(heat, 0, 1)*np.exp(-dt*5); t += dt; n += 1
    if t >= WHEN[len(shots)]:
        u = len(shots)/7; D = np.clip(smoke-.02-.05*u, 0, 2)*11*(1-.35*u); sm = gaussian_filter(D, .8)
        def shade(to, reach=.55, steps=9):
            to = np.array(to, np.float32); to /= np.linalg.norm(to); tau = 0.
            for i in range(steps): tau = tau+at(sm, G+to.reshape(3, 1, 1, 1)*((i+.7)*reach/steps/H))*reach/steps
            return .66*np.exp(-tau)+.24*np.exp(-tau*.3)+.10*np.exp(-tau*.08)
        sun, *sky = pool.map(shade, [(-.45, .78, -.42), (-.3, 1, .1), (-1, .3, .2), (.3, .5, .9), (.2, .4, -.9)]); sky = sum(sky)/4; views = []
        for axis in (0, 2):                                             # from behind the gun, from the side
            T = 1.; L = [0., 0.]
            for i in range(S[axis]):
                s = [slice(None)]*3; s[axis] = i; s = tuple(s); a = 1-np.exp(-D[s]*H); L = [L[0]+T*a*sun[s], L[1]+T*a*sky[s]]; T = T*(1-a)
            A = 1-T; views.append(np.stack([L[0]/(A+1e-3), L[1]/(A+1e-3), A]).astype(np.float32))
        shots.append(views); print(f'{t:.2f}s of smoke, {n} steps, {time.time()-t0:.0f}s, cover', round(float(views[0][2].max()), 2), flush=True)
np.savez_compressed(OUT, behind=np.stack([s[0] for s in shots]), side=np.stack([s[1] for s in shots]))
