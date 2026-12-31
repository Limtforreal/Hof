"""Step 2 of 2: the simulated frames as one looping sheet, 8 x 6 pictures.

    python3 tools/fire_v417/sheet.py IN.npz assets/textures/war_fire_v417.webp assets/textures/war_fire_v417_low.webp

Channels: R light (1-exp), G how hot it is, B soot. The game gives the colours."""
import sys
import numpy as np
from PIL import Image
N, COLS, W, HT = 48, 8, 192, 288
f = np.load(sys.argv[1])['f'].astype(np.float32); over = len(f)-N
k = np.linspace(0, 1, over+2)[1:-1, None, None, None]; f[:over] = f[:over]*k+f[N:N+over]*(1-k); f = f[:N]          # the end melts into the start
w = f.shape[3]; f = f[:, :, -int(w*HT/W):]; y = np.linspace(1, 0, f.shape[2])[:, None]; x = np.abs(np.linspace(-1, 1, w))[None]
keep = np.clip((1-y)/.18, 0, 1)*np.clip((1-x)/.10, 0, 1)                                                              # nothing touches a border
img = np.stack([(1-np.exp(-f[:, 0]*.95))*keep, np.clip(f[:, 1], 0, 1), np.clip(f[:, 2]*1.6, 0, 1)*keep], -1)
sheet = np.zeros((N//COLS*HT, COLS*W, 3), np.uint8)
for i, a in enumerate(img):
    r, c = i//COLS*HT, i % COLS*W; sheet[r:r+HT, c:c+W] = np.stack([np.asarray(Image.fromarray(a[..., n]).resize((W, HT), Image.BICUBIC)).clip(0, 1)*255 for n in range(3)], -1)
im = Image.fromarray(sheet); im.save(sys.argv[2], quality=86, method=6); im.resize((im.width//2, im.height//2), Image.BOX).save(sys.argv[3], quality=84, method=6)
