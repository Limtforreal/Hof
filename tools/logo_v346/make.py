"""Every size of the game's logo, cut from the owner's pictures: logo.jpg (gold on black) and icon.jpg (the app's icon).

    python3 tools/logo_v346/make.py

assets/ui/logo_v346.webp (see-through, for the screens), assets/ui/icon_v346.png (browser tab),
assets/ui/app_icon_v374.png (iPhone home screen) and the Android launcher icons and start screens. Needs cv2."""
import os
import cv2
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
    """The app's icon: the square round the logo as wide as the picture, and a wider one for Android, which shows the middle
    72 of 108 parts. BETA stands in the picture's corner, where every rounded or round icon cuts it, so it moves over the logo."""
    c = np.asarray(Image.open(os.path.join(HERE, 'icon.jpg')).convert('RGB')); w = c.shape[1]; red = c[..., 0].astype(np.float32)
    x0, x1, y0, y1 = 82, 346, 68, 142; a = np.clip((red[y0:y1, x0:x1] - 60) / 80, 0, 1) * 255; word = Image.fromarray(np.dstack([c[y0:y1, x0:x1], a]).astype(np.uint8), 'RGBA')
    m = np.zeros(red.shape, np.uint8); m[50:172, :700] = red[50:172, :700] > 26; m[60:158, 74:356] = 1
    c = cv2.inpaint(c, cv2.dilate(m, np.ones((9, 9), np.uint8)), 7, cv2.INPAINT_TELEA); soft = cv2.GaussianBlur(c, (0, 0), 7); c[50:172, :700] = np.where(cv2.dilate(m, np.ones((13, 13), np.uint8))[50:172, :700, None] > 0, soft[50:172, :700], c[50:172, :700])
    top = 643 - w // 2; art = Image.fromarray(c); word = scaled(word, 102); glow = Image.new('RGBA', art.size, (255, 178, 72, 0)); at = ((w - word.width) // 2, top + 52)
    g = Image.new('L', art.size, 0); g.paste(word.getchannel('A'), at); glow.putalpha(Image.fromarray((cv2.GaussianBlur(np.asarray(g), (0, 0), 14) * .45).astype(np.uint8)))
    art = art.convert('RGBA'); art.alpha_composite(glow); art.alpha_composite(word, at); art = np.asarray(art.convert('RGB'))
    e = w // 4; wide = cv2.copyMakeBorder(art, e, e, e, e, cv2.BORDER_REFLECT_101)[top:top + w + 2 * e]
    return Image.fromarray(art[top:top + w]), Image.fromarray(wide)

if __name__ == '__main__':
    logo = cut(); ui = os.path.join(ROOT, 'assets/ui')
    scaled(logo, 320).save(ui + '/logo_v346.webp', quality=90, method=6); sheet(logo, 192, 192, .74).convert('RGB').quantize(128).save(ui + '/icon_v346.png', optimize=True)
    icon, wide = app_icon(); fit = lambda im, n: im.resize((n, n), Image.LANCZOS); fit(icon, 180).save(ui + '/app_icon_v374.png', optimize=True)
    for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        d = f'{RES}/mipmap-{name}/'; n = round(48 * k); f = round(108 * k)
        fit(icon, n).save(d + 'ic_launcher.png', optimize=True); fit(wide, f).save(d + 'ic_launcher_foreground.png', optimize=True)
        m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255); r = fit(icon, n); r.putalpha(m.resize((n, n), Image.LANCZOS)); r.save(d + 'ic_launcher_round.png', optimize=True)
    for d in sorted(os.listdir(RES)):
        p = f'{RES}/{d}/splash.png'
        if os.path.exists(p): w, h = Image.open(p).size; sheet(logo, w, h, .30, middle=.5).convert('RGB').save(p, optimize=True)
    for f in ('logo_v346.webp', 'icon_v346.png', 'app_icon_v374.png'): print(f, os.path.getsize(f'{ui}/{f}'), 'bytes')
