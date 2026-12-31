"""A burning wreck, simulated: hot gas in a box of air (original work, no source images). Step 1 of 2, see sheet.py.

    python3 tools/fire_v417/sim.py OUT.npz [seed] [cells across]

Burning gas rises, swells and curls; `burn` counts each bit of fuel down from 1 to 0, and it glows only while it burns, so
tongues tear off and go out by themselves. Saves, for every frame, what a camera in front sees: light, its heat, and soot."""
import sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.fft import rfftn, irfftn
from scipy.ndimage import map_coordinates, gaussian_filter
OUT = sys.argv[1]; RATE = float(sys.argv[4]) if len(sys.argv) > 4 else .62; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1; NX = int(sys.argv[3]) if len(sys.argv) > 3 else 96
NY, NZ = int(NX*1.75), int(NX*.625); H = 3.0/NX; FPS, SUB, WARM, KEEP = 24, 3, 36, 60; DT = 1/FPS/SUB
pool = ThreadPoolExecutor(4); rng = np.random.default_rng(SEED); S = (NY, NX, NZ)                     # up, across, deep
G = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in S], indexing='ij'))
k = [2*np.pi*np.fft.fftfreq(NY), 2*np.pi*np.fft.fftfreq(NX), 2*np.pi*np.fft.rfftfreq(NZ)]
K = [v.astype(np.float32).reshape([-1 if i == a else 1 for i in range(3)]) for a, v in enumerate(k)]; K2 = K[0]**2+K[1]**2+K[2]**2; CALM = np.exp(-(K2/7.)**3).astype(np.float32); K2[K2 < 1e-6] = 1e9    # drops what the grid cannot carry
at = lambda f, p: map_coordinates(f, p, order=1, mode='nearest')
def carry(f, back, ahead):                                                                             # MacCormack: keeps thin detail
    a = at(f, back); b = f+.5*(f-at(a, ahead)); c = at(b, back); lo, hi = np.minimum(a, .9*a-.02), np.maximum(a, 1.1*a+.02); return np.clip(c, lo, hi)
d = lambda f, a: (np.roll(f, -1, a)-np.roll(f, 1, a))*.5
v = [np.zeros(S, np.float32) for _ in range(3)]; burn = np.zeros(S, np.float32); soot = np.zeros(S, np.float32); heat = np.zeros(S, np.float32)
y, x, z = G[0]*H, (G[1]+.5)*H-1.5, (G[2]+.5-NZ/2)*H; foot = NX//24
seats = [(-.82+i*.205+rng.normal()*.05, rng.normal()*.17, rng.uniform(.20, .36)*(1.1-abs(i-4)*.09), rng.uniform(0, 6.3), rng.uniform(2.2, 5.2)) for i in range(9)]
edge = np.clip((1.42-np.abs(x))/.25, 0, 1)*np.clip((NZ*H/2-.06-np.abs(z))/.2, 0, 1)*np.clip((NY*H-.1-y)/.6, 0, 1)
frames = []; t0 = time.time()
for n in range((WARM+KEEP)*SUB):
    t = n*DT; feed = np.zeros(S, np.float32)
    for (sx, sz, r, p, w) in seats:
        on = .62+.38*np.sin(t*w+p)+.25*np.sin(t*w*2.7+p*3); r = r*(.75+.4*on); cx = sx+.06*np.sin(t*3.1+p)
        feed = np.maximum(feed, np.clip(1.35-np.sqrt((x-cx)**2+(z-sz)**2+((y-foot*H-.05)*1.6)**2)/r, 0, 1)*max(on, .15))
    lump = gaussian_filter(rng.normal(size=S).astype(np.float32), NX/32); lump /= lump.std()+1e-6; feed *= np.clip(.75+.45*lump, 0, 1.4)
    burn = np.maximum(burn, np.clip(feed, 0, 1)); heat = np.maximum(heat, np.clip(feed, 0, 1)); soot = soot+feed*DT*1.5
    # curl kept alive, heat lifts, and gas that has just caught fire swells
    w = [d(v[2], 1)-d(v[1], 2), d(v[0], 2)-d(v[2], 0), d(v[1], 0)-d(v[0], 1)]; m = np.sqrt(sum(a*a for a in w)); g = [d(m, a) for a in range(3)]; q = np.sqrt(sum(a*a for a in g))+1e-4; g = [a/q for a in g]
    e = 7.5*(.25+heat)*DT*.5
    v[0] = v[0]+e*(g[1]*w[2]-g[2]*w[1])+heat*9.0*DT; v[1] = v[1]+e*(g[2]*w[0]-g[0]*w[2])+(.10*heat)*DT*np.sin(t*1.3)*6; v[2] = v[2]+e*(g[0]*w[1]-g[1]*w[0])
    for a in range(3): v[a] = v[a]*edge*(1-.10*DT)
    if n % 3 == 0: gust = [gaussian_filter(rng.normal(size=S).astype(np.float32), NX/40, mode='wrap') for _ in range(3)]; gust = [a/a.std() for a in gust]
    for a in range(3): v[a] = v[a]+gust[a]*heat*5.5*DT      # small eddies the grid is too coarse to make
    v[0][:foot] = np.maximum(v[0][:foot], 0)*.2
    F = list(pool.map(lambda a: rfftn(a, workers=1)*CALM, v)); swell = rfftn(np.clip(burn-.72, 0, 1)*heat*9.*H, workers=4)       # wanted divergence, cells
    P = (1j*(K[0]*F[0]+K[1]*F[1]+K[2]*F[2])-swell)/K2; v = list(pool.map(lambda i: irfftn(F[i]+1j*K[i]*P, s=S, workers=1).astype(np.float32), range(3)))
    step = np.stack(v)*(DT/H); mid = np.stack(list(pool.map(lambda a: at(a, G-step*.5), step))); back, ahead = G-mid, G+mid
    *v, burn, heat, soot = pool.map(lambda f: carry(f, back, ahead), [*v, burn, heat, soot])
    burn = np.clip(burn-DT*RATE*(1+.25*np.clip(y, 0, 4)), 0, 1)*edge; heat = np.clip(heat, 0, 1.2); heat = np.maximum(heat-DT*(.40+1.9*(burn <= 0)), 0)*edge; soot = np.clip(soot+DT*.8*(burn > 0)*(burn < .35), 0, 2)*np.exp(-DT*1.1)*edge
    if n % SUB == SUB-1 and n >= WARM*SUB:
        glow = np.clip(burn*3.2, 0, 1)*heat*(.35+.65*np.clip(burn*1.6, 0, 1)); dens = glow*2.6+soot*.55; T = np.ones((NY, NX), np.float32); L = np.zeros_like(T); W = np.zeros_like(T); C = np.zeros_like(T)
        for i in range(NZ-1, -1, -1):
            a = glow[:, :, i]*H*9; L += T*a; W += T*a*heat[:, :, i]*(.4+.6*burn[:, :, i]); C += soot[:, :, i]*H; T = T*np.exp(-dens[:, :, i]*H*1.1)
        frames.append(np.stack([L, W/(L+1e-4), C]).astype(np.float16))
    if n % 40 == 0: print(n, f'{time.time()-t0:.0f}s', 'rise', round(float(v[0].max()), 1), 'light', round(float(burn.sum()), 0), flush=True)
np.savez_compressed(OUT, f=np.stack(frames)[:, :, ::-1])
