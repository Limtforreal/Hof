"""The lobby's picture from the render: python grade.py <in.hdr> [exposure, .9] writes assets/textures/lobby376/hangar.webp and hangar_lo.webp."""
import os, sys
import cv2, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets/textures/lobby376/'); os.makedirs(OUT, exist_ok=True)
a = np.maximum(cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)[:, :, :3].astype(np.float32), 0); a *= float(sys.argv[2]) if len(sys.argv) > 2 else .9; h, w = a.shape[:2]
b = np.clip(a - .9, 0, 6); a = a + sum(cv2.GaussianBlur(b, (0, 0), w * k) * q for k, q in ((.003, .22), (.010, .14), (.035, .10)))      # glow of the lamps and the doors
curve = lambda v: np.clip((v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14), 0, 1); m = np.maximum(a.max(2, keepdims=True), 1e-6); a = curve(a) * .4 + a / m * curve(m) * .6      # filmic curve; bright lamps keep their colour
a = np.clip(a, 0, 1) ** (1 / 2.2)      # filmic curve
l = a.mean(2, keepdims=True); a = l + (a - l) * .82; a = np.clip(a + (1 - l) * l * np.array([.075, .018, -.035]), 0, 1); a = a + (a * a * (3 - 2 * a) - a) * .35      # less colour, cool shadows, contrast
y, x = np.mgrid[0:h, 0:w]; f = np.clip((y / h - .5) * 5, 0, 1)[..., None]; g = a.mean(2, keepdims=True); a = a + (g * np.array([1.10, 1.0, .89]) * (1 - .22 * g) - a) * f * .8      # the wet floor is cold, whatever the lamps do
d = np.hypot((x / w - .5) * 1.1, (y / h - .5) * .8); a *= 1 - np.clip(d - .22, 0, 1)[..., None] ** 1.5 * 1.25
im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[:, :, ::-1])
for name, size, q in (('hangar', 2560, 84), ('hangar_lo', 1280, 80)):
    s = im.resize((size, round(size * h / w / 4) * 4), Image.LANCZOS); s.save(OUT + name + '.webp', quality=q, method=6); print(name, s.size, os.path.getsize(OUT + name + '.webp'))
