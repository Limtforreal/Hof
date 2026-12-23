"""Every size of the game's logo, cut from the owner's picture (logo.jpg, gold on black).

    python3 tools/logo_v346/make.py

assets/ui/logo_v346.webp (see-through, for the screens), assets/ui/icon_v346.png (browser tab, home screen) and the
Android launcher icons and start screens."""
import os
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); RES = os.path.join(ROOT, 'app/android/app/src/main/res')
BG = (7, 6, 5)              # the first screen of the game; also in capacitor.config.json and ic_launcher_background.xml
MIDDLE = .424               # from the top: the centre of the circle round the three pieces, so round icons sit right

def cut():
    c = np.asarray(Image.open(os.path.join(HERE, 'logo.jpg')).convert('RGB')).astype(np.float32); a = np.clip((c.max(-1) - 8) / 72, 0, 1)      # the darkest gold is 108, the black is 4 or less
    im = Image.fromarray(np.dstack([np.clip(c / np.maximum(a, .1)[..., None], 0, 255), a * 255]).round().astype(np.uint8), 'RGBA'); return im.crop(im.getchannel('A').point(lambda v: 255 * (v > 40)).getbbox())

def scaled(logo, h):        # premultiplied, so no dark or bright rim
    a = np.asarray(logo).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; size = (max(1, round(logo.width * h / logo.height)), max(1, round(h)))
    b = np.dstack([np.asarray(Image.fromarray(a[..., k]).resize(size, Image.LANCZOS)) for k in range(4)]).clip(0, 1); b[..., :3] = (b[..., :3] / np.maximum(b[..., 3:], 1e-3)).clip(0, 1); return Image.fromarray((b * 255).round().astype(np.uint8), 'RGBA')

def sheet(logo, w, h, part, bg=BG + (255,), middle=MIDDLE):
    im = Image.new('RGBA', (w, h), bg); s = scaled(logo, min(w, h) * part); im.alpha_composite(s, ((w - s.width) // 2, round(h / 2 - s.height * middle))); return im

if __name__ == '__main__':
    logo = cut(); ui = os.path.join(ROOT, 'assets/ui')
    scaled(logo, 320).save(ui + '/logo_v346.webp', quality=90, method=6); sheet(logo, 192, 192, .74).convert('RGB').quantize(128).save(ui + '/icon_v346.png', optimize=True)
    for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        d = f'{RES}/mipmap-{name}/'; n = round(48 * k); f = round(108 * k)
        sheet(logo, n, n, .74).convert('RGB').save(d + 'ic_launcher.png', optimize=True); sheet(logo, f, f, .52, (0, 0, 0, 0)).save(d + 'ic_launcher_foreground.png', optimize=True)
        m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255); r = sheet(logo, n, n, .70); r.putalpha(m.resize((n, n), Image.LANCZOS)); r.save(d + 'ic_launcher_round.png', optimize=True)
    for d in sorted(os.listdir(RES)):
        p = f'{RES}/{d}/splash.png'
        if os.path.exists(p): w, h = Image.open(p).size; sheet(logo, w, h, .30, middle=.5).convert('RGB').save(p, optimize=True)
    for f in ('logo_v346.webp', 'icon_v346.png'): print(f, os.path.getsize(f'{ui}/{f}'), 'bytes')
