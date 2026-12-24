"""wisp.py <out.npy> [seeds]: thin smoke for the HELLRIDER. Grains of smoke let go from three small spots are carried by a rising,
swirling flow (3D, free of divergence) that repeats every 48 frames, so the loop has no seam. Three columns, each 1/3 of a 320x128 frame."""
import sys, numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter
W, H, FR, SUB, SS = 320, 128, 48, 8, 3; CW = W // 3
@njit(parallel=True, fastmath=True)
def run(img, tau, X, K, A, P, life, up, soft):
    n = len(tau); dt = 1.0 / (FR * SUB); parts = img.shape[0]
    for c in prange(parts):
        np.random.seed(c + 7)
        for i in range(c, n, parts):
            x, y, z = X[i]; j = tau[i]; wide = 0.0
            for age in range(life):
                if y > 1.02: break
                if (j + age) % SUB == 0:
                    f = ((j + age) // SUB) % FR; s = soft * age * dt
                    px = (.5 + (x + np.random.normal() * s) * H / CW) * CW * SS; py = (y + np.random.normal() * s) * H * SS
                    a = int(np.floor(px)); b = int(np.floor(py))
                    if 0 <= a < CW * SS - 1 and 0 <= b < H * SS - 1:
                        u = px - a; v = py - b
                        img[c, f, b, a] += (1-u)*(1-v); img[c, f, b, a+1] += u*(1-v); img[c, f, b+1, a] += (1-u)*v; img[c, f, b+1, a+1] += u*v
                g = min(1., .04 + y * 2.4); t = (j + age) * dt * 2 * np.pi; vx = .10 * y; vy = up; vz = 0.
                for k in range(K.shape[0]):
                    q = np.cos(K[k, 0] * x + K[k, 1] * y + K[k, 2] * z + K[k, 3] * t + P[k]) * g
                    vx += A[k, 0] * q; vy += A[k, 1] * q; vz += A[k, 2] * q
                x += vx * dt; y += vy * dt; z += vz * dt
def column(seed, up=.68):
    r = np.random.default_rng(seed); K, A = [], []
    for lam, amp in ((.80, .30), (.62, .30), (.50, .27), (.40, .24), (.32, .21), (.26, .18), (.21, .15), (.17, .12), (.14, .10), (.11, .08)) :
        for _ in range(2):
            d = r.normal(size=3); d[2] *= .7; d /= np.linalg.norm(d); d *= 1 if d[1] > 0 else -1
            a = np.cross(d, r.normal(size=3)); a /= np.linalg.norm(a); k = d * 2 * np.pi / lam
            K.append((*k, -round(k[1] * up * 1.05 / (2 * np.pi)))); A.append(a * amp * .72)
    K, A = np.array(K), np.array(A); pts = 300; n = FR * SUB * pts; tau = np.repeat(np.arange(FR * SUB), pts)
    a, q = r.uniform(0, 2 * np.pi, n), np.sqrt(r.uniform(0, 1, n)); X = np.stack([np.cos(a) * q * .028, np.zeros(n), np.sin(a) * q * .028], 1)
    img = np.zeros((4, FR, H * SS, CW * SS), np.float32); run(img, tau, X, K, A, r.uniform(0, 2 * np.pi, len(K)), FR * SUB * 3, up, .010); return img.sum(0)
if __name__ == '__main__':
    out = np.zeros((FR, H, W), np.float32)
    for c, seed in enumerate(map(int, sys.argv[2:] or (3, 8, 14))):
        d = column(seed); d = .7 * gaussian_filter(d, (0, 1.2, 1.2)) + .3 * gaussian_filter(d, (0, 5, 5)); d = d.reshape(FR, H, SS, CW, SS).mean((2, 4))
        out[:, :, c * CW:(c + 1) * CW] = 1 - np.exp(-d / np.percentile(d[:, 30:90][d[:, 30:90] > 1e-3], 90))
    np.save(sys.argv[1], out); print(out.mean(), out.max())
