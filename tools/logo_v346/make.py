"""Every size of the game's logo, cut from the owner's pictures: logo.jpg (gold on black) and icon.jpg (the app's icon).

    python3 tools/logo_v346/make.py

assets/ui/logo_v346.webp (see-through, for the screens), assets/ui/icon_v346.png (browser tab),
assets/ui/app_icon_v382.png (iPhone home screen) and the Android launcher icons and start screens."""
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

def app_icon():
    """The app's icon, the owner's picture as it is: a little closer for square icons, whole for round ones (its corners just fit the
    circle), and with black round it for Android's adaptive icons, whose safe circle is 66 of 108 parts."""
    art = Image.open(os.path.join(HERE, 'icon.jpg')).convert('RGB'); w = art.width; e = np.minimum(np.arange(w), np.arange(w)[::-1]); e = np.minimum(e[None], e[:, None]) / 24
    soft = (np.asarray(art) * np.clip(e, 0, 1)[..., None]).astype(np.uint8)       # the picture's black is not quite 0: no seam
    big = round(w * 108 / 69); wide = Image.new('RGB', (big, big)); wide.paste(Image.fromarray(soft), ((big - w) // 2,) * 2)
    return art.crop((52, 80, 972, 1000)), art, wide

if __name__ == '__main__':
    logo = cut(); ui = os.path.join(ROOT, 'assets/ui')
    scaled(logo, 320).save(ui + '/logo_v346.webp', quality=90, method=6); sheet(logo, 192, 192, .74).convert('RGB').quantize(128).save(ui + '/icon_v346.png', optimize=True)
    icon, whole, wide = app_icon(); fit = lambda im, n: im.resize((n, n), Image.LANCZOS); fit(icon, 180).save(ui + '/app_icon_v382.png', optimize=True)
    for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        d = f'{RES}/mipmap-{name}/'; n = round(48 * k); f = round(108 * k)
        fit(icon, n).save(d + 'ic_launcher.png', optimize=True); fit(wide, f).save(d + 'ic_launcher_foreground.png', optimize=True)
        m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255); r = fit(whole, n); r.putalpha(m.resize((n, n), Image.LANCZOS)); r.save(d + 'ic_launcher_round.png', optimize=True)
    for d in sorted(os.listdir(RES)):
        p = f'{RES}/{d}/splash.png'
        if os.path.exists(p): w, h = Image.open(p).size; sheet(logo, w, h, .30, middle=.5).convert('RGB').save(p, optimize=True)
    for f in ('logo_v346.webp', 'icon_v346.png', 'app_icon_v382.png'): print(f, os.path.getsize(f'{ui}/{f}'), 'bytes')
