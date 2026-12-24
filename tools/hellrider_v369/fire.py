"""fire.py <out.npz> <nx> <ny> <nz> <frames> <seed> : a low row of flames in a side wind. 3D incompressible gas, MacCormack advection,
FFT pressure, combustion with expansion, buoyancy, vorticity confinement. Periodic along x, so the strip tiles along the gun.
Saves, for every frame, the light of the flame sheets and the smoke, summed through the depth."""
import sys, time, numpy as np, scipy.fft as F
from numba import njit, prange, set_num_threads
out, nx, ny, nz, frames, seed = sys.argv[1], *map(int, sys.argv[2:7]); set_num_threads(int(sys.argv[7]) if len(sys.argv) > 7 else 4); W = int(sys.argv[7]) if len(sys.argv) > 7 else 4
rng = np.random.default_rng(seed); f4 = np.float32; h = 1. / 128 * (128 / nz)   # the box is 1 high

@njit(parallel=True, fastmath=True)
def adv(q, u, v, w, k, o):
    nz, ny, nx = q.shape
    for z in prange(nz):
        for y in range(ny):
            for x in range(nx):
                X = x - u[z, y, x] * k; Y = y - v[z, y, x] * k; Z = min(max(z - w[z, y, x] * k, 0.), nz - 1.001)
                a = np.floor(X); b = np.floor(Y); c = int(Z); fx = X - a; fy = Y - b; fz = Z - c; x0 = int(a) % nx; y0 = int(b) % ny; x1 = (x0 + 1) % nx; y1 = (y0 + 1) % ny
                o[z, y, x] = (1 - fz) * ((1 - fy) * ((1 - fx) * q[c, y0, x0] + fx * q[c, y0, x1]) + fy * ((1 - fx) * q[c, y1, x0] + fx * q[c, y1, x1])) + fz * ((1 - fy) * ((1 - fx) * q[c + 1, y0, x0] + fx * q[c + 1, y0, x1]) + fy * ((1 - fx) * q[c + 1, y1, x0] + fx * q[c + 1, y1, x1]))

@njit(parallel=True, fastmath=True)
def limit(q, a, b, u, v, w, k, o):
    nz, ny, nx = q.shape
    for z in prange(nz):
        for y in range(ny):
            for x in range(nx):
                X = x - u[z, y, x] * k; Y = y - v[z, y, x] * k; Z = min(max(z - w[z, y, x] * k, 0.), nz - 1.001); x0 = int(np.floor(X)) % nx; y0 = int(np.floor(Y)) % ny; c = int(Z); lo = 1e9; hi = -1e9
                for i in range(2):
                    for j in range(2):
                        for m in range(2): t = q[c + m, (y0 + j) % ny, (x0 + i) % nx]; lo = min(lo, t); hi = max(hi, t)
                o[z, y, x] = min(max(a[z, y, x] + .5 * (q[z, y, x] - b[z, y, x]), lo), hi)

def move(q, u, v, w, k):
    a = np.empty_like(q); b = np.empty_like(q); o = np.empty_like(q); adv(q, u, v, w, k, a); adv(a, u, v, w, -k, b); limit(q, a, b, u, v, w, k, o); return o

d = lambda q, ax: (np.roll(q, -1, ax) - np.roll(q, 1, ax)) * .5
kz, ky, kx = np.meshgrid(np.sin(2 * np.pi * F.fftfreq(nz)), np.sin(2 * np.pi * F.fftfreq(ny)), np.sin(2 * np.pi * F.rfftfreq(nx)), indexing='ij'); K2 = (kx ** 2 + ky ** 2 + kz ** 2).astype(f4); K2[K2 < 1e-6] = 1e9; fz_, fy_, fx_ = np.meshgrid(F.fftfreq(nz), F.fftfreq(ny), F.rfftfreq(nx), indexing='ij'); FILT = np.exp(-5 * (np.maximum(np.maximum(abs(fx_), abs(fy_)), abs(fz_)) * 2) ** 6).astype(f4); kx, ky, kz = (a.astype(f4) for a in (kx, ky, kz))
def project(u, v, w, div):
    U, V, Wz, D = (F.rfftn(a, workers=W) for a in (u, v, w, div)); p = (kx * U + ky * V + kz * Wz + 1j * D) / K2; return [F.irfftn((A - k * p) * FILT, s=u.shape, workers=W).astype(f4) for A, k in ((U, kx), (V, ky), (Wz, kz))]

S = (nz, ny, nx); u, v, w, T, Y, sm = (np.zeros(S, f4) for _ in range(6)); z = (np.arange(nz) / nz)[:, None, None].astype(f4); yy = ((np.arange(ny) - ny / 2) / nz)[None, :, None].astype(f4); x = np.arange(nx) / nx
sponge = np.clip((z - .86) / .12, 0, 1) + np.clip((.035 - z) / .035, 0, 1) * .0; OPT = dict(a.split('=') for a in sys.argv[8:]); o_ = lambda k, v: float(OPT.get(k, v)); wind = o_('wind', 1.3); CONF, EXP, BUOY, THIN, COOL = o_('conf', .07), o_('exp', .5), o_('buoy', 6.5), o_('thin', .018), o_('cool', 1.3)
def fourier(n, falloff, k0=1): a = rng.normal(size=n) * (np.arange(n) + k0) ** -falloff; ph = rng.uniform(0, 2 * np.pi, n); sp = rng.uniform(-1, 1, n) * (1 + np.arange(n) * .35); return lambda t: sum(a[i] * np.cos(2 * np.pi * (i + 1) * x + ph[i] + sp[i] * t * 6) for i in range(n))
patch, wob, fine = fourier(16, .35, 3), fourier(8, .8), fourier(30, .1, 6)
dt = 1 / 60.; sub = 1; warm = int(o_("warm", 45)); R = []; t0 = time.time(); k = dt / h
for n in range(warm + frames * 2):
    t = n * dt; src = patch(t); src = (src - src.mean()) / (src.std() + 1e-6); fi = fine(t); amt = np.clip(.40 + .52 * src + .22 * fi / (fi.std() + 1e-6), 0, 1.15).astype(f4)
    mask = (np.exp(-((yy - .035 * wob(t)[None, None, :]) / THIN) ** 2) * np.clip((.055 - z) / .02, 0, 1) * (z > .02)).astype(f4) * amt[None, None, :]
    Y = np.maximum(Y, mask); T = np.maximum(T, mask * .9)
    lit = np.clip(Y * 8, 0, 1); burn = np.minimum(Y, dt * (2.1 + 1.5 * z)) ; Y = Y - burn; T = T + burn * 3.2; T = np.maximum(0, T - dt * (COOL * T ** 2 + 1.4 * T * (Y < .02))); sm = sm * (1 - dt * .9) + burn * (Y < .35) * 1.6
    ox, oy, oz = d(w, 1) - d(v, 0), d(u, 0) - d(w, 2), d(v, 2) - d(u, 1); m = np.sqrt(ox * ox + oy * oy + oz * oz); gx, gy, gz = d(m, 2), d(m, 1), d(m, 0); g = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-5; gx /= g; gy /= g; gz /= g; e = CONF * (T > .03)
    u += e * (gy * oz - gz * oy); v += e * (gz * ox - gx * oz); w += e * (gx * oy - gy * ox); w += dt * BUOY * T; u += dt * 2.2 * (wind * (.35 + z) - u) * (1 - .5 * np.clip(T, 0, 1)); damp = 1 - dt * (.25 + 14 * sponge); u *= damp; v *= damp; w *= damp; w[:2] = 0
    u, v, w = project(u, v, w, burn / dt * h * EXP)
    Y, T, sm, u2, v2, w2 = (move(q, u, v, w, k) for q in (Y, T, sm, u, v, w)); u, v, w = u2, v2, w2; Y *= (z < .97); T *= (z < .97); sm *= (z < .97)
    if n >= warm and (n - warm) % 2 == 0:
        soot = np.clip(T - .35, 0, 2) ** 2.0; core = np.exp(-((Y - .30) / .26) ** 2) * (T > .1); R.append(np.stack([(soot * (.25 + core)).sum(1), T.sum(1), sm.sum(1)]).astype(f4))
        if len(R) % 10 == 1: print(len(R), round(time.time() - t0, 1), 'T', T.max().round(2), 'w', w.max().round(2), 'lit', (T > .3).mean().round(4), flush=True)
np.savez(out, R=np.array(R)); print('ok', round(time.time() - t0, 1))
