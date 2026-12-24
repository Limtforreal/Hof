"""fire_pack.py <sim.npz> <wisp.npy> <out.webp> <out_lo.webp>: loops the simulated fire and packs it: 4 x 12 frames of 320x128. R = light of the flames, G = heat (colour), B = thin smoke from wisp.py, three columns."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import zoom
R = np.load(sys.argv[1])['R']; N, F = 48, len(R); k = F - N
L = R[:N].copy()                       # the frames after the loop fade into its start, so the end meets the beginning
for i in range(k): a = (i + 1) / (k + 1); L[i] = R[i] * a + R[N + i] * (1 - a)
top = int(L.shape[2] * .82); L = L[:, :, :top][:, :, ::-1]; print(L.shape, [np.percentile(L[:, c], [50, 90, 99, 99.9]).round(2).tolist() for c in range(3)])
fire = 1 - np.exp(-L[:, 0] / np.percentile(L[:, 0], 97) * 1.6); heat = L[:, 1] / np.percentile(L[:, 1], 99.7); smoke = np.load(sys.argv[2])[:, ::-1]
W, H = 320, 128; A = np.zeros((H * 12, W * 4, 3), 'f')
for i in range(N):
    for c, q in enumerate((fire, heat, smoke)): y, x = divmod(i, 4); A[y * H:y * H + H, x * W:x * W + W, c] = np.asarray(Image.fromarray(q[i].astype('f4')).resize((W, H), Image.LANCZOS))
im = Image.fromarray((np.clip(A, 0, 1) ** .5 * 255 + .5).astype('uint8')); im.save(sys.argv[3], quality=86, method=6); im.resize((W * 2, H * 6), Image.LANCZOS).save(sys.argv[4], quality=80, method=6)
