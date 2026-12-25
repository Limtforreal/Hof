"""REAPER operator (v373), built from the owner's own picture sheet: front, left side and back of the T pose, plus the
face on the pack's poster: a skull mask with open eyes, worn over the v327 operator's own head.

  python tools/reaper_v373/build.py <sheet.jpg> <poster.jpg> <repo>          (Blender's python: numpy, scipy, mathutils, PIL)

Every piece of clothing is a surface P(u, v) measured from the outlines in the sheet; its patch of the atlas is painted by
projecting the three pictures onto it. Skeleton, skin joints, clips, gloves and boots come from the v327 operator, so all
animations and weapons fit. Axes here: x to the figure's left, y to its back, z up, in metres.
"""
import os, sys
import bpy
import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import Delaunay
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sheet, poster, repo = sys.argv[1:4]
sys.path.insert(0, repo + '/tools/operator_v327'); sys.argv = [sys.argv[0], '', '', repo, '']
import build as op  # noqa: E402
from fit import load  # noqa: E402

OLD = repo + '/assets/models/operators/hof_operator%s_v327.glb'
W, H = 2048, 1024
rng = np.random.default_rng(373)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---- pictures ----
SC, CZ = 303.6, 303.5                       # pixels per metre and the row of z = .89
a = np.asarray(Image.open(sheet).convert('RGB')).astype(float)
VIEWS = {}
for k, x0, x1 in (('f', 0, 607), ('s', 640, 950), ('b', 960, 1557)):
    v = a[:, x0:x1]; fg = gaussian_filter(v.max(2), .6) < 118
    if k == 'f': fg[20:108, 275:332] = True
    inner = distance_transform_edt(fg) > 2.2; i = distance_transform_edt(~inner, return_distances=False, return_indices=True); VIEWS[k] = (v[i[0], i[1]], x0)
ORIGIN = {'f': (303.5, 1), 's': (778.7, 1), 'b': (1253.9, -1)}


def view(k, h, z):
    """Colour of picture k at the horizontal world position h (x, or y in the side view) and height z."""
    img, x0 = VIEWS[k]; o, s = ORIGIN[k]; c = [CZ - (z - .89) * SC, o + s * h * SC - x0]
    return np.stack([map_coordinates(img[..., i], c, order=3, mode='nearest') for i in range(3)], -1)


spline = lambda pts, i=1: PchipInterpolator(np.array(sorted(pts))[:, 0], np.array(sorted(pts))[:, i], extrapolate=True)
clampz = lambda f, lo, hi: lambda z: f(np.clip(z, lo, hi))

# ---- body outline ----
WIDTH = clampz(spline([(.95, .19), (1.0, .183), (1.115, .176), (1.23, .19), (1.35, .21), (1.45, .2), (1.50, .15), (1.55, .10)]), .95, 1.55)
FRONT = clampz(spline([(.95, -.135), (1.1, -.13), (1.25, -.132), (1.36, -.118), (1.45, -.075), (1.55, -.03)]), .95, 1.55)
BACK = clampz(spline([(.95, .15), (1.15, .148), (1.3, .165), (1.42, .17), (1.5, .15), (1.55, .125)]), .95, 1.55)


def ring(phi, w, f, b, p=2.35):
    """Point of a rounded box outline: phi 0 is the front, a quarter turn the figure's left."""
    c, s = np.cos(phi), np.sin(phi); e = 2 / p; x = np.sign(s) * abs(s) ** e * w; y = -np.sign(c) * abs(c) ** e; m, d = (f + b) / 2, (b - f) / 2; return x, m + y * d


def tunic(u, v):
    phi = (u - .5) * 2 * np.pi; z = 1.535 - v * .56; x, y = ring(phi, WIDTH(z), FRONT(z), BACK(z)); f = .004 * np.sin(phi * 7 + z * 9) * sm(1.45, 1.2, z); return np.stack([x * (1 + f * 4), y + f * np.cos(phi), z], -1)


SW = clampz(spline([(.4, .262), (.5, .258), (.6, .25), (.7, .24), (.8, .232), (.9, .214), (1.0, .19), (1.06, .182)]), .4, 1.06)
SF = clampz(spline([(.4, -.158), (.5, -.157), (.67, -.15), (.85, -.148), (1.0, -.14), (1.06, -.134)]), .4, 1.06)
SB = clampz(spline([(.4, .206), (.57, .2), (.75, .195), (.9, .178), (1.06, .152)]), .4, 1.06)
STOP, SLEN = 1.06, .66


def skirt(u, v):
    phi = (u - .5) * 2 * np.pi; z = STOP - v * SLEN; x, y = ring(phi, SW(z), SF(z), SB(z), 2.2); d = sm(.05, .8, v)
    f = d * (.013 * np.sin(phi * 9 + 1.1) + .008 * np.sin(phi * 17 + 2.2 + v * 2)); n = np.stack([np.sin(phi), -np.cos(phi)], -1); return np.stack([x + f * n[..., 0], y + f * n[..., 1], z], -1)


CB = clampz(spline([(.55, .262), (.72, .268), (.83, .27), (.93, .262), (1.04, .252), (1.15, .245), (1.25, .238), (1.36, .225), (1.47, .185)]), .55, 1.47)
CW = clampz(spline([(.55, .325), (.8, .322), (1.05, .305), (1.3, .285), (1.4, .25), (1.47, .20)]), .55, 1.47)


def cape(u, v):
    z = 1.47 - v * .88; s = u * 2 - 1; x = -s * CW(z); g = sm(.03, .35, v); fold = g * (.016 * np.cos(s * 13.5 + .5) + .009 * np.cos(s * 23 + 1.7 + v)); y = CB(z) - .105 * abs(s) ** 2.6 * (.5 + .5 * g) + fold - .012 * g
    return np.stack([x + g * .006 * np.sin(s * 19), y, z], -1)


# sleeves: top and bottom edge of the arm along x, from the front picture
TOP = {1: spline([(.17, 1.53), (.3, 1.522), (.394, 1.503), (.47, 1.505), (.55, 1.503), (.63, 1.493), (.7, 1.489)]), -1: spline([(.17, 1.535), (.3, 1.528), (.394, 1.512), (.47, 1.508), (.55, 1.51), (.63, 1.499), (.7, 1.493)])}
BOT = {1: spline([(.17, 1.36), (.3, 1.378), (.394, 1.384), (.47, 1.389), (.55, 1.40), (.63, 1.412), (.7, 1.424)]), -1: spline([(.17, 1.36), (.3, 1.376), (.394, 1.386), (.47, 1.39), (.55, 1.405), (.63, 1.424), (.7, 1.43)])}


def tube(side, x, phi, more=0.):
    t, b = TOP[side](x), BOT[side](x); r = (t - b) / 2 + more
    k = sm(.60, .672, x); f = 1 - .16 * sm(.69, .715, x)     # closes round the wrist and ends inside the glove
    return np.stack([side * x, .057 + .003 * k + np.sin(phi) * ((r * .96) * (1 - k) + .046 * f * k), ((t + b) / 2) * (1 - k) + 1.4755 * k + np.cos(phi) * (r * (1 - k) + .0345 * f * k)], -1)


def arm(side):
    def P(u, v):
        x = .17 + v * .545; phi = (u - .5) * 2 * np.pi; wrap = sm(.42, .5, x) * sm(.71, .68, x); return tube(side, x, phi, .003 * np.sin((x * 1. + np.cos(phi) * .012) * 150) * wrap + .003 * np.sin(x * 60 + phi * 2) * (1 - wrap))
    return P


def cuff(side):
    def P(u, v):
        x = .2 + v * .28; phi = (u - .5) * 2 * np.pi; return tube(side, x, phi, .006 + .018 * v * v + .008 * np.sin(phi * 5 + side) * v)
    return P


LEGX = clampz(spline([(.2, .103), (.24, .104), (.29, .104), (.39, .1), (.55, .098), (1., .095)]), .2, 1.)
LEGR = clampz(spline([(.2, .049), (.235, .052), (.265, .074), (.3, .08), (.39, .079), (.5, .079), (.6, .083), (.8, .094), (1., .098)]), .2, 1.)
LEGY = clampz(spline([(.2, .03), (.24, .033), (.3, .032), (.41, .028), (.6, .012), (1., .0)]), .2, 1.)
LEGD = clampz(spline([(.2, .066), (.24, .07), (.265, .08), (.3, .083), (.41, .089), (.6, .09), (1., .1)]), .2, 1.)


def leg(side):
    def P(u, v):
        z = .95 - v * .72; phi = (u - .5) * 2 * np.pi; f = .005 * np.sin(z * 95 + 2 * np.sin(phi)) * sm(.5, .3, z) + .003 * np.sin(z * 40 + phi)
        x, y = ring(phi, LEGR(z) + f, -LEGD(z) - f, LEGD(z) + f, 2.1); return np.stack([side * LEGX(z) + x, LEGY(z) + y, z], -1)
    return P


def shaft(side):
    def P(u, v):
        z = .262 - v * .19; phi = (u - .5) * 2 * np.pi; g = sm(.13, .07, z); x, y = ring(phi, .047 + .004 * v, -.071 - .02 * g, .069, 2.1); return np.stack([side * .1005 + x, .024 + y, z], -1)
    return P


def solid(f, nu=72, nv=40):
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); p = f(u, v).reshape(-1, 3); i = np.arange((nu + 1) * nv).reshape(nv, -1)[:, :-1].ravel(); n = nu + 1; return p, np.r_[np.c_[i, i + 1, i + n], np.c_[i + 1, i + n + 1, i + n]]


def shell(fs):
    P, F, o = [], [], 0
    for f in fs: p, t = solid(f); P.append(p); F.append(t + o); o += len(p)
    return BVHTree.FromPolygons(np.concatenate(P).tolist(), np.concatenate(F).tolist())


# ---- shawl: laid on the shoulders along rays from the middle of the chest ----
C = np.array([0, .03, 1.42])
HEM = np.array([(-.01, -.14, 1.345), (.04, -.14, 1.375), (.104, -.115, 1.44), (.15, -.08, 1.45), (.22, -.03, 1.47), (.31, .03, 1.52), (.30, .1, 1.50), (.2, .17, 1.43), (.145, .21, 1.40), (.079, .235, 1.30), (-.023, .25, 1.218), (-.119, .24, 1.32), (-.15, .23, 1.295),
                (-.218, .2, 1.345), (-.307, .13, 1.46), (-.37, .06, 1.525), (-.32, -.02, 1.477), (-.3, -.07, 1.43), (-.255, -.1, 1.39), (-.19, -.13, 1.35), (-.07, -.14, 1.342), (-.01, -.14, 1.345)])
az = lambda p: np.arctan2(p[..., 0], -(p[..., 1] - C[1]))
_h = HEM - C; _az = np.unwrap(az(HEM)); _el = np.arctan2(_h[:, 2], np.hypot(_h[:, 0], _h[:, 1])); _t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(HEM, axis=0), axis=1))]; _t /= _t[-1]
_ph = np.linspace(-np.pi, np.pi, 361); _o = np.argsort((_az + np.pi) % (2 * np.pi)); _x = ((_az + np.pi) % (2 * np.pi) - np.pi)[_o]; _e = _el[_o]
ELEV = gaussian_filter1d(np.interp(_ph, np.r_[_x - 2 * np.pi, _x, _x + 2 * np.pi], np.r_[_e, _e, _e]), 2.5, mode='wrap')
BODY = shell([tunic, cuff(1), cuff(-1), lambda u, v: cape(u, v * .45)])


collar = lambda q: np.stack([np.sin(q) * .119, .064 - np.cos(q) * .117, 1.553 - .029 * np.cos(q) + .008 * np.sin(q) ** 2], -1) - C
TOPEL = lambda q: np.arcsin(collar(q)[..., 2] / np.linalg.norm(collar(q), axis=-1))


def lay():
    nu, nv = 180, 40; r = np.zeros((nv + 1, nu + 1)); ph = np.linspace(-np.pi, np.pi, nu + 1); s = np.linspace(0, 1, nv + 1)
    for i, q in enumerate(ph):
        e1 = np.interp(q, _ph, ELEV) - .12; top = TOPEL(q)
        for k, t in enumerate(s):
            e = top + (e1 - top) * t; d = np.array([np.sin(q) * np.cos(e), -np.cos(q) * np.cos(e), np.sin(e)]); hit = BODY.ray_cast(Vector(C + d * .8), Vector(-d)); r[k, i] = .8 - hit[3] if hit[0] else 0
        ok = 1 + (np.flatnonzero(r[:, i] < .115)[-1:].sum()); r[:ok, i] = np.interp(np.arange(ok), [0, ok], [np.linalg.norm(collar(q)) - .012, r[ok, i]])     # above it the rays fall through the neck
    r[:, 0] = r[:, -1] = (r[:, 1] + r[:, -2]) / 2; low = gaussian_filter(np.pad(r[:, :-1], ((8, 8), (0, 0)), 'edge'), (2.2, 5), mode=('nearest', 'wrap'))[8:-8]; low = np.c_[low, low[:, :1]]; return np.maximum(r, low)


REACH = lay()


def shawl(u, v):
    q = (u - .5) * 2 * np.pi; e1 = np.interp(q, _ph, ELEV) - .12; top = TOPEL(q); e = top + (e1 - top) * v; r = map_coordinates(REACH, [v * 40, u * 180], order=1, mode='nearest')
    side = abs(np.sin(q)); f = (.012 * np.sin(v * 21 + 1.6 * np.cos(q) + .8 * np.sin(q)) * (1 - .55 * side) * sm(1., .6, v) + .006 * np.sin(q * 11 + v * 5) * side); r = r + .012 + .008 * side * sm(.2, .5, v) + f * sm(.05, .25, v)
    return np.stack([np.sin(q) * np.cos(e), -np.cos(q) * np.cos(e), np.sin(e)], -1) * r[..., None] + C


# ---- hood: arches from the opening to the back of the head, x y z from the bottom to the crown ----
ARCH = np.array([[(.104, .06, 1.545), (.100, .06, 1.585), (.090, .055, 1.625), (.080, .05, 1.66), (.062, .04, 1.70), (.034, .03, 1.73), (0, .02, 1.742)],
                 [(.112, -.012, 1.545), (.104, -.017, 1.585), (.092, -.025, 1.625), (.083, -.034, 1.66), (.066, -.053, 1.703), (.035, -.078, 1.736), (0, -.091, 1.750)],
                 [(.123, -.012, 1.545), (.115, -.014, 1.585), (.104, -.021, 1.625), (.094, -.028, 1.662), (.076, -.047, 1.710), (.041, -.076, 1.742), (0, -.0945, 1.757)],
                 [(.122, .030, 1.550), (.1265, .025, 1.585), (.120, .020, 1.620), (.109, .015, 1.665), (.094, .005, 1.725), (.054, -.018, 1.776), (0, -.030, 1.800)],
                 [(.114, .085, 1.552), (.127, .085, 1.588), (.1205, .080, 1.622), (.108, .080, 1.670), (.092, .080, 1.735), (.051, .075, 1.797), (0, .070, 1.828)],
                 [(.085, .155, 1.555), (.098, .165, 1.588), (.090, .150, 1.625), (.085, .155, 1.680), (.070, .150, 1.740), (.038, .140, 1.788), (0, .130, 1.806)],
                 [(.045, .182, 1.557), (.050, .196, 1.589), (.046, .178, 1.630), (.045, .186, 1.680), (.036, .183, 1.730), (.020, .177, 1.758), (0, .172, 1.767)],
                 [(0, .185, 1.558), (0, .2025, 1.589), (0, .182, 1.635), (0, .192, 1.680), (0, .192, 1.710), (0, .187, 1.735), (0, .175, 1.762)]], float)
_half = CubicSpline(np.linspace(0, .5, 7), ARCH, axis=1)       # two halves, so the crown keeps its ridge
_ha = lambda t: _half(np.minimum(t, 1 - t)) * np.where(t > .5, -1, 1)[None, :, None] ** np.array([1, 0, 0])
AT = np.array([0, .1, .13, .33, .55, .75, .9, 1.])


def hood(u, v):
    t = np.unique(u); arches = _ha(t); g = PchipInterpolator(AT, arches, axis=0)(np.unique(v)); f = np.interp(np.unique(v), [0, .12, .3, 1], [0, 0, 1, .7])[:, None] * (.002 * np.sin(np.unique(v)[:, None] * 30 + abs(t[None] - .5) * 11)); g[..., 0] *= 1 + f * 9; g[..., 2] += f; k = np.unique(v); g[..., 2] += (sm(.03, .1, k) * sm(.2, .13, k))[:, None] * .0022 * (np.sin(t * 61) + np.sin(t * 97 + 1)); return g


# ---- mask: a thin shell with the poster's face on it, the side picture's profile and holes for the eyes ----
face = np.asarray(Image.open(poster).convert('RGB')).astype(float)
squeeze = lambda z: np.minimum(z, 1.70 + (z - 1.70) * .8)                       # the forehead leans back, so the poster shows it shorter


def face_px(x, z): return [216.9 - (squeeze(z) - 1.552) / .0015, 966.9 + x / .001543]


EDGE = clampz(spline([(1.545, .012), (1.552, .030), (1.567, .050), (1.585, .062), (1.62, .069), (1.645, .0735), (1.675, .0735), (1.70, .062), (1.717, .052), (1.735, .038), (1.75, .012)]), 1.545, 1.75)          # half width of the mask
EYE = np.array([(205, 560), (213, 495), (255, 452), (330, 440), (400, 457), (470, 497), (530, 552), (543, 592), (520, 642), (470, 693), (400, 722), (320, 720), (258, 690), (216, 632)], float)   # one eye hole, tenths of a poster pixel from (905, 80)
EYE = np.c_[(905 + EYE[:, 0] / 10 - 966.9) * .001543, 1.552 + (216.9 - 80 - EYE[:, 1] / 10) * .0015]
GX, GZ = np.meshgrid(np.arange(-.09, .0901, .0005), np.arange(1.52, 1.78, .0005))


def inside(poly, x, z):
    c = np.zeros(np.shape(x), bool)
    for (x0, z0), (x1, z1) in zip(poly, np.roll(poly, -1, 0)): c ^= ((z0 > z) != (z1 > z)) & (x < (x1 - x0) * (z - z0) / (z1 - z0 + 1e-12) + x0)
    return c


def relief():
    """How far the mask stands out: hollow where the poster is dark (nose, cheeks), a brow and a rim round the eyes."""
    L = map_coordinates(face.mean(-1), face_px(GX, GZ), order=1); L = gaussian_filter((L + L[:, ::-1]) / 2, 3); hole = inside(EYE, -abs(GX), GZ); d = distance_transform_edt(~hole) * .0005
    dark = sm(70, 30, L) * sm(1.0, .8, abs(GX) / EDGE(GZ)) * sm(1.692, 1.676, GZ) * sm(1.56, 1.575, GZ) * sm(.001, .006, d); up = sm(1.668, 1.684, GZ) * sm(1.712, 1.692, GZ) * sm(.069, .05, abs(GX))
    return gaussian_filter(-.0065 * gaussian_filter(dark, 3) + np.exp(-(d / .0065) ** 2) * (.0015 + .0045 * up) + .0045 * np.exp(-((abs(GX) - .056) / .013) ** 2 - ((GZ - 1.646) / .007) ** 2) + .003 * np.exp(-(GX / .012) ** 2 - ((GZ - 1.660) / .012) ** 2), 2)


RELIEF = relief(); PROFILE = clampz(spline([(1.545, -.056), (1.565, -.0635), (1.585, -.066), (1.604, -.0715), (1.633, -.0745), (1.668, -.0765), (1.69, -.0755), (1.713, -.069), (1.75, -.052)]), 1.545, 1.75)


def shell_y(x, z): return PROFILE(z) + .046 * (abs(x) / .0735) ** 2.1 - map_coordinates(RELIEF, [(z - 1.52) / .0005, (x + .09) / .0005], order=1, mode='nearest')


def mask_uv(u, v): x, z = (u - .5) * .156, 1.755 - v * .215; return np.stack([x, shell_y(x, z), z], -1)


gaiter = lambda u, v: np.stack([np.sin((u - .5) * 2 * np.pi) * (.056 + .049 * v), .045 - np.cos((u - .5) * 2 * np.pi) * (.082 + .034 * v) + .0045 * np.sin(v * 24 + 1.8 * np.sin((u - .5) * 2 * np.pi)), 1.588 - v * .098 + .005 * np.sin((u - .5) * 4 * np.pi + 1)], -1)


# ---- torn hems: how far down each column reaches, 0..1 of v ----
def torn(points, n, top, length, period=None, tooth=.05, seed=0):
    """Columns (u, reach) from hem heights read off the pictures, with fibres and slits between them."""
    r = np.random.default_rng(seed); p = np.array(sorted(points)); u = np.sort(np.r_[0, 1, (np.arange(n - 2) + .5 + r.uniform(-.3, .3, n - 2)) / (n - 2)])
    if period: p = np.concatenate([p + [-1, 0], p, p + [1, 0]])
    z = np.interp(u, p[:, 0], p[:, 1]); z += np.where(np.arange(n) % 2, 1, -.6) * r.uniform(.2, 1, n) * tooth
    if period: z[-1] = z[0]
    return u, np.clip((top - z) / length, .05, 1)


ang = lambda deg: (deg / 360 + .5) % 1
SKIRT_HEM = [(ang(-88), .5), (ang(-62), .52), (ang(-50), .50), (ang(-40), .66), (ang(-33), .84), (ang(-22), .82), (ang(-14), .73), (ang(-5), .67), (ang(4), .69), (ang(12), .72), (ang(20), .56), (ang(32), .43), (ang(44), .52), (ang(62), .49), (ang(80), .46), (ang(100), .5), (ang(125), .5), (ang(140), .51), (ang(152), .6), (ang(166), .47), (ang(180), .58), (ang(-168), .53), (ang(-152), .6), (ang(-135), .5), (ang(-112), .53)]
CAPE_HEM = [(.5 - x / .65, z) for x, z in ((.325, .87), (.293, .86), (.243, .91), (.202, .89), (.153, .76), (.079, .645), (.02, .745), (-.053, .727), (-.107, .917), (-.135, .80), (-.2, .827), (-.234, .744), (-.275, .83), (-.325, .768))]


# ---- weights ----
j, acc, blob = load(OLD % ''); JN = [j['nodes'][i]['name'] for i in j['skins'][0]['joints']]; J = {n: i for i, n in enumerate(JN)}


def mix(p, *terms):
    w = np.zeros((*p.shape[:-1], len(JN)))
    for n, k in terms: w[..., J[n]] += k
    return w


def w_torso(p, arms=True):
    x, z = p[..., 0], p[..., 2]; s0, s1, s2 = sm(1.03, 1.14, z), sm(1.16, 1.27, z), sm(1.29, 1.41, z); w = mix(p, ('mx_Hips', 1 - s0), ('mx_Spine', s0 * (1 - s1)), ('mx_Spine1', s1 * (1 - s2)), ('mx_Spine2', s2))
    if arms:
        for s, n in ((1, 'L'), (-1, 'R')):
            k = sm(.15, .27, s * x) * sm(1.3, 1.38, z); w *= (1 - k)[..., None]; w[..., J['UpperArm' + n]] += k
    return w


def w_arm(side):
    n = 'L' if side > 0 else 'R'

    def f(p):
        x = side * p[..., 0]; a, b, c = sm(.15, .26, x), sm(.4, .48, x), sm(.645, .695, x); return mix(p, ('mx_Spine2', 1 - a), ('UpperArm' + n, a * (1 - b)), ('LowerArm' + n, b * (1 - c)), ('Wrist' + n, c))
    return f


def w_shawl(p):
    k = {s: sm(.16, .33, s * p[..., 0]) * .9 for s in (1, -1)}; return mix(p, ('mx_Spine2', 1 - k[1] - k[-1]), ('UpperArmL', k[1]), ('UpperArmR', k[-1]))


def w_hang(p, most):
    k = sm(1.0, .6, p[..., 2]) * most; l = sm(-.08, .08, p[..., 0]); t = sm(1.02, 1.12, p[..., 2]); return mix(p, ('mx_Hips', (1 - k) * (1 - t)), ('mx_Spine', (1 - k) * t), ('mx_LeftUpLeg', k * l), ('mx_RightUpLeg', k * (1 - l)))


def w_cape(p):
    z = p[..., 2]; a, b, c = sm(1.36, 1.24, z), sm(1.24, 1.1, z), sm(1.1, .95, z); k = sm(.95, .62, z) * .4; l = sm(-.1, .1, p[..., 0]); return mix(p, ('mx_Spine2', 1 - a), ('mx_Spine1', a * (1 - b)), ('mx_Spine', b * (1 - c)), ('mx_Hips', c * (1 - k)), ('mx_LeftUpLeg', c * k * l), ('mx_RightUpLeg', c * k * (1 - l)))


def w_leg(side):
    n = 'Left' if side > 0 else 'Right'

    def f(p):
        z = p[..., 2]; a, b, c = sm(1.0, .88, z), sm(.63, .52, z), sm(.17, .09, z); return mix(p, ('mx_Hips', 1 - a), (f'mx_{n}UpLeg', a * (1 - b)), (f'mx_{n}Leg', b * (1 - c)), (f'mx_{n}Foot', c))
    return f


w_head = lambda p: (lambda k: mix(p, ('mx_Head', k), ('mx_Neck', (1 - k) * .5), ('mx_Spine2', (1 - k) * .5)))(sm(1.5, 1.6, p[..., 2]))
w_mask = lambda p: mix(p, ('mx_Head', np.ones(p.shape[:-1])))
w_neck = lambda p: (lambda k: mix(p, ('mx_Neck', k), ('mx_Spine2', 1 - k)))(sm(1.5, 1.56, p[..., 2]))

# ---- parts: name, surface, atlas size, weights, grid (detailed, light), torn hem, outside is u x v?, picture mix ----
PART = [
    dict(n='skirt', P=skirt, s=(820, 330), w=lambda p: w_hang(p, .85), g=((92, 7), (36, 4)), hem=lambda n: torn(SKIRT_HEM, n + 1, STOP, SLEN, True, .055, 5)),
    dict(n='cape', P=cape, s=(520, 500), w=w_cape, g=((72, 11), (26, 6)), hem=lambda n: torn(CAPE_HEM, n + 1, 1.47, .88, None, .07, 8), only='b'),
    dict(n='shawl', P=shawl, s=(860, 260), w=w_shawl, g=((60, 13), (26, 6)), hem=lambda n: torn([(k / 8, 1 - .87) for k in range(9)], n + 1, 1, 1, True, .07, 3)),
    dict(n='hood', P=hood, s=(420, 330), w=w_head, g=((32, 24), (16, 9))),
    dict(n='tunic', P=tunic, s=(560, 230), w=w_torso, g=((36, 11), (18, 5)), side=False),
    dict(n='mask', P=mask_uv, s=(330, 440), w=w_mask, g=None),
    dict(n='gaiter', P=gaiter, s=(200, 60), w=w_neck, g=((28, 9), (10, 3))),
]
for s in (1, -1):
    t = 'LR'[s < 0]
    PART += [dict(n='arm' + t, P=arm(s), s=(210, 300), w=w_arm(s), g=((16, 24), (8, 9))), dict(n='cuff' + t, P=cuff(s), s=(210, 150), w=w_arm(s), g=((34, 5), (14, 2)), hem=lambda n, s=s: torn([(k / 9, 1 - q) for k, q in enumerate((.72, .62, .9, .66, .95, .6, .85, .62, .9, .72))], n + 1, 1, 1, True, .22, 11 + s)),
             dict(n='leg' + t, P=leg(s), s=(230, 330), w=w_leg(s), g=((18, 17), (9, 7))), dict(n='shaft' + t, P=shaft(s), s=(180, 90), w=w_leg(s), g=((14, 4), (8, 2)), kit=True)]

# ---- atlas: shelves, tallest first; gloves and boots keep their old patches ----
OLDPATCH = [(296, 611, 162, 113), (839, 25, 172, 208), (898, 199, 57, 57)]
HEAD = {'balaclava': (1027, 523, 350, 500, .36), 'face': (1738, 512, 277, 482, .5), 'eyes': (1600, 519, 135, 325, .6)}       # x, y (counted from below), w, h in the v327 atlas
for p in PART: p['s'] = tuple(int(k * .86) for k in p['s'])
boxes = [(p['n'], *p['s']) for p in PART] + [('strap', 300, 60), ('band', 120, 40)] + [(i, w, h) for i, (x, y, w, h) in enumerate(OLDPATCH[:2])] + [(n, int(w * k), int(h * k)) for n, (x, y, w, h, k) in HEAD.items()]
AT_, shelves, y = {}, [], 0
for n, w, h in sorted(boxes, key=lambda b: -b[2]):
    room = next((r for r in shelves if r[0] + w + 6 <= W), None)
    if room is None: room = [0, y]; shelves.append(room); y += h + 6
    AT_[n] = (room[0] + 3, room[1] + 3, w, h); room[0] += w + 6
print('atlas rows used', y, 'of', H); assert y <= H

albedo = np.zeros((H, W, 3)) + 30.; height = np.zeros((H, W)); rough = np.full((H, W), .86); cavity = np.ones((H, W)); normal = np.zeros((H, W, 3)) + [0, 0, 1.]
weave = lambda h, w: (lambda n: n / n.std())(gaussian_filter(rng.normal(size=(h, w)), (.5, 1.6)) + gaussian_filter(rng.normal(size=(h, w)), (1.6, .5)))


def grid_normal(p):
    du, dv = np.gradient(p, axis=1), np.gradient(p, axis=0); n = np.cross(du, dv); return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9), np.linalg.norm(du, axis=-1), np.linalg.norm(dv, axis=-1)


def paint(part):
    x, y, w, h = AT_[part['n']]; pad = 3; u, v = np.meshgrid(np.clip((np.arange(-pad, w + pad) + .5) / w, 0, 1), np.clip((np.arange(-pad, h + pad) + .5) / h, 0, 1)); U, V = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    p = part['P'](U, V); n, du, dv = grid_normal(p); n *= -1 if (n * (p - p.mean(1, keepdims=True))).sum() < 0 else 1
    if part['n'] == 'mask':
        f = np.stack([map_coordinates(face[..., i], face_px(p[..., 0], p[..., 2]), order=3) for i in range(3)], -1); f = f.mean(-1, keepdims=True) * .35 + f * .65; c = np.clip(f + (f - gaussian_filter(f, (4, 4, 0))) * .5, 0, 255)
    else:
        X, Y, Z = p[..., 0], p[..., 1], p[..., 2]; wf, wb = np.clip(-n[..., 1], 0, 1) ** 1.5 + .02, np.clip(n[..., 1], 0, 1) ** 1.5 + .02; ws = np.clip(abs(n[..., 0]) - .35, 0, 1) ** 1.5 * 1.6
        if part.get('side') is False or part['n'][:3] in ('arm', 'cuf', 'gai'): ws = ws * 0
        if part['n'] == 'skirt': ws = ws * np.where(X < 0, sm(.76, .7, Z), sm(1.0, .97, Z))
        if part.get('only') == 'b': wf, ws = wf * 0, ws * 0
        if part['n'] == 'gaiter': wb = wb * 0
        c = (view('f', X, Z) * wf[..., None] + view('b', X, Z) * wb[..., None] + view('s', Y, Z) * ws[..., None]) / (wf + wb + ws)[..., None]
        if part['n'] == 'hood': c *= (sm(.02, .13, V) * .93 + .07)[..., None]
        if part['n'] == 'gaiter': c *= (.35 + .65 * sm(0, .5, V))[..., None]
        c = c * np.minimum(1, 78 / np.maximum(c.max(-1, keepdims=True), 1))
    L = c.mean(-1); big = gaussian_filter(L, 9) + 6; small = gaussian_filter(L, .8) - gaussian_filter(L, 5); cloth = part['n'] != 'mask' and not part.get('kit'); g = weave(h, w)
    ht = np.clip(small / big, -.7, .7) * (.0032 if cloth else .0007 if part['n'] == 'mask' else .0016) + (g * .00011 if cloth else 0)
    if part['n'] != 'mask': c = c * (1 + g * (.06 if cloth else .02))[..., None] * (big[..., None] / 34) ** -.12 * np.clip(L / big, .35, 2.2)[..., None] ** .55 * 1.02
    else: c = 240 * (1 - np.exp(-c * (.6 + .4 * sm(10, 90, L))[..., None] / 130)) * [1., .975, .93]
    gx, gy = np.gradient(ht, axis=1) / np.maximum(du, 2e-4), np.gradient(ht, axis=0) / np.maximum(dv, 2e-4); nn = np.stack([-gx, gy, np.ones_like(gx)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
    k = np.ix_(np.clip(np.arange(-pad, h + pad), 0, h - 1), np.clip(np.arange(-pad, w + pad), 0, w - 1)); s = np.s_[y - pad:y + h + pad, x - pad:x + w + pad]
    albedo[s], normal[s], rough[s] = c[k], nn[k], (.88 if cloth else .78 if part['n'] == 'mask' else .55); cavity[s] = np.clip(.62 + .38 * L / big, .5, 1)[k]


for p in PART: paint(p)
x, y, w, h = AT_['strap']; U, V = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); g = weave(h, w); edge = sm(0, .12, V) * sm(1, .88, V); albedo[y:y + h, x:x + w] = (np.array([39, 33.5, 29]) * (1 + g[..., None] * .13 + .35 * (gaussian_filter(rng.normal(size=(h, w)), 7) * 18)[..., None].clip(-1, 1))) * (.5 + .5 * edge[..., None] + .55 * (np.exp(-((V - .13) / .035) ** 2) + np.exp(-((V - .87) / .035) ** 2))[..., None]); rough[y:y + h, x:x + w] = .62
x, y, w, h = AT_['band']; U, V = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); albedo[y:y + h, x:x + w] = np.array([40, 41, 44]) * ((.45 + .55 * sm(0, .2, V) * sm(1, .8, V)) * (1 + weave(h, w) * .05))[..., None]; rough[y:y + h, x:x + w] = .6
old = {k: np.asarray(Image.open(f'{repo}/assets/operators/v327/{k}_2k.webp').convert('RGB')).astype(float) for k in ('albedo', 'normal', 'orm')}; orm = np.dstack([cavity * 255, rough * 255, np.zeros((H, W))]); normal = normal * 127.5 + 127.5
for i in (0, 1):
    ox, oy, w, h = OLDPATCH[i]; oy = H - oy - h; x, y = AT_[i][:2]
    for k, dst in (('albedo', albedo), ('normal', normal), ('orm', orm)): dst[y:y + h, x:x + w] = old[k][oy:oy + h, ox:ox + w] * (.85 if k == 'albedo' else 1)
for n, (ox, oy, w, h, _) in HEAD.items():
    x, y, w1, h1 = AT_[n]; oy = H - oy - h
    for k, dst in (('albedo', albedo), ('normal', normal), ('orm', orm)): dst[y:y + h1, x:x + w1] = np.asarray(Image.fromarray(old[k][oy:oy + h, ox:ox + w].astype(np.uint8)).resize((w1, h1), Image.LANCZOS)).astype(float) * (np.array({'balaclava': (.7, .7, .7), 'face': (.24, .24, .25), 'eyes': (.8, .8, .8)}[n]) if k == 'albedo' else 1)       # black paint round the eyes


def uv(n, u, v): x, y, w, h = AT_[n]; return np.stack([(x + u * w) / W, 1 - (y + v * h) / H], -1)


# ---- meshes ----
TO = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)


def tri(P, N, T, w, F, m, flip): F = F[:, ::-1] if flip else F; return dict(p=TO(P)[F].reshape(-1, 3), n=TO(N)[F].reshape(-1, 3), u=T[F].reshape(-1, 2), w=w[F].reshape(-1, len(JN)), m=np.full(F.size, m))


def mesh(part, lod):
    nu, nv = part['g'][lod]; u = np.linspace(0, 1, nu + 1); reach = np.ones(nu + 1)
    if 'hem' in part: u, reach = part['hem'](nu)
    v = np.linspace(0, 1, nv + 1); U = np.tile(u, (nv + 1, 1)); V = v[:, None] * reach[None]; e = 2e-3
    if part['n'] == 'hood': P = part['P'](U, V); N = grid_normal(P)[0]
    else: P = part['P'](U, V); N = np.cross(part['P'](np.minimum(U + e, 1), V) - part['P'](np.maximum(U - e, 0), V), part['P'](U, np.minimum(V + e, 1)) - part['P'](U, np.maximum(V - e, 0))); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
    if abs(P[:, 0] - P[:, -1]).max() < 1e-5: N[:, 0] = N[:, -1] = (N[:, 0] + N[:, -1]) / 2
    if part['n'] not in ('cape', 'mask') and (N * (P - P.mean(1, keepdims=True))).sum() < 0: N = -N
    if part['n'] in ('cape', 'mask') and N[..., 1].sum() * (1 if part['n'] == 'cape' else -1) < 0: N = -N
    i = np.arange((nu + 1) * nv).reshape(nv, -1)[:, :-1].ravel(); n = nu + 1; F = np.r_[np.c_[i, i + n, i + 1], np.c_[i + 1, i + n, i + n + 1]]; P, N = P.reshape(-1, 3), N.reshape(-1, 3)
    ok = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) > 1e-8; F = F[ok]
    face_n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); flip = (face_n * N[F].mean(1)).sum() < 0
    return tri(P, N, uv(part['n'], U.ravel(), V.ravel()), part['w'](P), F, 1 if part.get('kit') else 0, flip)


def mask(lod):
    """The shell cut to its outline with the two eye holes, and its thickness round every edge."""
    step = (.0052, .0105)[lod]; k = (1, 2)[lod]; z = np.linspace(1.545, 1.75, (40, 18)[lod]); rim = np.r_[np.c_[EDGE(z), z], np.c_[-EDGE(z), z][::-1]]; fine = np.concatenate([EYE + (np.roll(EYE, -1, 0) - EYE) * t for t in (0, .5)], 1).reshape(-1, 2)[::k]; eyes = [fine, fine[::-1] * [-1, 1]]
    x, y = np.meshgrid(np.arange(-.0735, .0736, step), np.arange(1.549, 1.75, step)); g = np.c_[x.ravel(), y.ravel()]; wide = lambda e, m: e.mean(0) + (e - e.mean(0)) * m
    g = g[(abs(g[:, 0]) < EDGE(g[:, 1]) - step * .45) & ~np.any([inside(wide(e, 1.22), g[:, 0], g[:, 1]) for e in eyes], 0)]; pts = np.r_[rim, *eyes, *[wide(e, 1.12) for e in eyes], g]; F = Delaunay(pts).simplices; m = pts[F].mean(1)
    F = F[(abs(m[:, 0]) < EDGE(m[:, 1])) & ~np.any([inside(e, m[:, 0], m[:, 1]) for e in eyes], 0)]; on = lambda q: np.c_[q[:, 0], shell_y(q[:, 0], q[:, 1]), q[:, 1]]; e = 1e-3
    def normals(q): d = lambda a, b: shell_y(q[:, 0] + a, q[:, 1] + b); n = np.c_[(d(e, 0) - d(-e, 0)) / 2 / e, np.full(len(q), -1.), (d(0, e) - d(0, -e)) / 2 / e]; return n / np.linalg.norm(n, axis=1, keepdims=True)
    T = lambda q: uv('mask', q[:, 0] / .156 + .5, (1.755 - q[:, 1]) / .215); P, N = on(pts), normals(pts); f = lambda P, F, N: (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * N[F].mean(1)).sum(1) < 0
    F = np.where(f(P, F, N)[:, None], F[:, ::-1], F); out = [tri(P, N, T(pts), w_mask(P), F, 0, False)]
    for loop, inner in ((rim, False), (eyes[0], True), (eyes[1], True)):
        a_ = on(loop); mid = a_.mean(0); n = len(loop); out_ = (a_ - mid) * [1, 0, 1]; out_ /= np.linalg.norm(out_, axis=1, keepdims=True); P = np.r_[a_, a_ + out_ * (.0015 if inner else -.002) + [0, .007 if inner else .012, 0]]; N = np.tile(-out_ if inner else out_, (2, 1)); i = np.arange(n); j = (i + 1) % n
        F = np.r_[np.c_[i, j, i + n], np.c_[j, j + n, i + n]]; F = np.where(f(P, F, N)[:, None], F[:, ::-1], F); t = T(np.r_[loop, mid[[0, 2]] + (loop - mid[[0, 2]]) * (.86 if inner else .97)]); out.append(tri(P, N, t, w_mask(P), F, 0, False))
        if inner:                                                                   # a dark cup from the hole back to the face, so nobody looks through from the side
            a2 = P[n:]; b2 = a_ - out_ * .003; b2[:, 1] = -.030 + .012 * (abs(b2[:, 0]) > .05); P = np.r_[a2, b2]; F = np.r_[np.c_[i, j, i + n], np.c_[j, j + n, i + n]]; F = np.where(f(P, F, N)[:, None], F[:, ::-1], F); out.append(tri(P, N, np.tile(uv('band', .5, .02), (2 * n, 1)), w_mask(P), F, 1, False))
    return out


def own_head(lod):
    """The v327 operator's own head under the mask: balaclava, face and eyes, moved to sit right behind the holes."""
    q, get, _ = load(OLD % ('_low' if lod else '')); out = []; p = next(p for p in q['meshes'][0]['primitives'] if p['material'] == 1); A = p['attributes']; V, N, U = (get(A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); F = get(p['indices']).reshape(-1, 3).astype(int); px = U * [W, H]
    P, N = np.c_[V[:, 0] + .0058, -V[:, 2], V[:, 1]], np.c_[N[:, 0], -N[:, 2], N[:, 1]]
    for n, (x, y, w, h, k) in HEAD.items():
        s = ((px >= [x, y]) & (px <= [x + w, y + h])).all(1) & (P[:, 2] > 1.5) & (abs(P[:, 0]) < .1); s &= (P[:, 1] > -.031) & (abs(P[:, 2] - 1.674) < .02) if n == 'eyes' else True; f = F[s[F].all(1)]; x1, y1, w1, h1 = AT_[n]; print(lod, n, len(f), P[f].reshape(-1, 3).min(0).round(3), P[f].reshape(-1, 3).max(0).round(3))
        Q = P + [0, -.010, 0]; Q[:, 1] = np.where((abs(Q[:, 0]) < .08) & (Q[:, 1] < .03) & (n != 'eyes'), np.maximum(Q[:, 1], shell_y(np.clip(Q[:, 0], -.08, .08), np.clip(Q[:, 2], 1.545, 1.75)) + .007), Q[:, 1]); out.append(tri(Q, N, np.c_[(x1 + (px[:, 0] - x) * w1 / w) / W, 1 - (y1 + (y + h - px[:, 1]) * h1 / h) / H], w_mask(Q), f, 1, False))
    return out


LAYER = shell([tunic, skirt])


def strap(points, width, weights, off=.006, front=True, n=None):
    """Leather band through points (x, z) seen from the front, or (angle, z) for a belt round the waist."""
    pts = np.array(points, float); n = n or 2 * len(pts); t = np.linspace(0, 1, n); q = np.stack([np.interp(t, np.linspace(0, 1, len(pts)), pts[:, i]) for i in (0, 1)], -1); mid, nor = [], []
    for a_, z in q:
        if front: o, d = Vector((a_ + 1.3e-4, -.6, z)), Vector((0, 1, 0))
        else: d = Vector((-np.sin(a_), np.cos(a_), 0)); o = Vector((0, .01, z)) - d * .6
        hit = LAYER.ray_cast(o, d); hit = hit if hit[0] else LAYER.find_nearest(o + d * .45); mid.append(hit[0]); nr = np.array(hit[1]); nor.append(nr if nr @ np.array(d) < 0 else -nr)
    mid, nor = np.array(mid), np.array(nor); nor[:, 2] *= .3; nor /= np.linalg.norm(nor, axis=1, keepdims=True); run = np.gradient(mid, axis=0); side = np.cross(nor, run); side /= np.linalg.norm(side, axis=1, keepdims=True)
    rows = [mid + side * width / 2 * s + nor * o for s, o in ((-1, -.004), (-.94, off), (.94, off), (1, -.004))]; P = np.stack(rows).reshape(-1, 3); N = np.stack([nor - side * .6, nor - side * .25, nor + side * .25, nor + side * .6]).reshape(-1, 3); N /= np.linalg.norm(N, axis=1, keepdims=True)
    T = uv('strap', np.tile((np.arange(n) * .11) % 1.0 if n < 9 else abs((np.arange(n) * .11) % 2 - 1), 4), np.repeat([0., .1, .9, 1.], n)); i = (np.arange(3)[:, None] * n + np.arange(n - 1)).ravel(); F = np.r_[np.c_[i, i + n, i + 1], np.c_[i + 1, i + n, i + n + 1]]
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); return tri(P, N, T, weights(P), F, 1, (fn * N[F].mean(1)).sum() < 0)


def straps(lod):
    belt = lambda z, k: [(a_, z + k * np.sin(a_) + (.006 * np.cos(2 * a_))) for a_ in np.linspace(-np.pi, np.pi, 25)]; n = (25, 13)[lod]; tw = lambda p: w_torso(p, False); hang = lambda p: w_hang(p, .85); out = []
    for z, k, w in ((1.112, .0, .040), (1.062, .006, .044), (1.03, .042, .034)): out.append(strap(belt(z, k), w, tw, front=False, n=n))
    if not lod: out.append(strap(belt(1.02, -.035), .03, tw, front=False, n=n))
    out += [strap([(-.183, 1.165), (-.09, 1.232), (.0, 1.30), (.094, 1.365)], .034, tw, n=(8, 4)[lod]), strap([(-.02, 1.35), (.05, 1.29), (.105, 1.24)], .028, tw, n=(6, 3)[lod])]
    for x_, a_, b_ in ((-.078, 1.03, .82), (.108, 1.05, .765)): out.append(strap([(x_, a_), (x_ + .002, (a_ + b_) / 2), (x_ + .004, b_)], .028, hang, off=.012, n=(7, 4)[lod]))
    return out


def buckle(x_, z, w, h, lod):
    """Square iron frame on a belt."""
    if lod: return []
    y0 = LAYER.ray_cast(Vector((x_, -.6, z)), Vector((0, 1, 0)))[0].y - .008; o = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]) * [w / 2, h / 2]; ring_ = lambda k, d: np.c_[x_ + o[:, 0] * k, np.full(4, y0 - d), z + o[:, 1] * k]
    P = np.concatenate([ring_(1.12, -.006), ring_(1, .004), ring_(.68, .004), ring_(.6, -.006)]); F = np.array([t for r_ in range(3) for k in range(4) for b, c in [(r_ * 4 + k, r_ * 4 + (k + 1) % 4)] for t in ((b, c, b + 4), (c, c + 4, b + 4))]); N = np.tile((0, -1., 0), (16, 1)); N[:4] += np.c_[o, o[:, 0] * 0][:, [0, 2, 1]] * 60
    N /= np.linalg.norm(N, axis=1, keepdims=True); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); return [tri(P, N, uv('strap', np.tile([.2, .22, .22, .2], 4), np.repeat([.13, .13, .13, .5], 4)), w_torso(P, False), F, 1, (fn * N[F].mean(1)).sum() < 0)]


def wristband(side, lod):
    """Leather band over the place where the sleeve goes into the glove, and the loose threads of the wraps."""
    n = (18, 9)[lod]; phi = np.linspace(-np.pi, np.pi, n + 1); rows = [(.652, -.004), (.655, .0045), (.694, .0045), (.697, -.004)]
    P = np.concatenate([np.c_[np.full(n + 1, side * x), .06 + np.sin(phi) * (.047 + o), 1.4755 + np.cos(phi) * (.0365 + o)] for x, o in rows]); N = np.concatenate([np.c_[np.full(n + 1, side * t), np.sin(phi), np.cos(phi)] for t in (-.7, -.2, .2, .7)]); N /= np.linalg.norm(N, axis=1, keepdims=True)
    T = uv('band', np.tile(abs((np.arange(n + 1) * .13) % 2 - 1), 4), np.repeat([0., .1, .9, 1.], n + 1)); i = (np.arange(3)[:, None] * (n + 1) + np.arange(n)).ravel(); m = n + 1; F = np.r_[np.c_[i, i + m, i + 1], np.c_[i + 1, i + m, i + m + 1]]
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); out = [tri(P, N, T, w_arm(side)(P), F, 1, (fn * N[F].mean(1)).sum() < 0)]
    if not lod:
        P, F = [], []
        for x, l in ((.634, .034), (.629, .05), (.622, .028), (.548, .026), (.541, .042), (.533, .03)):
            top = tube(side, np.array(x), np.array(np.pi))[2] + .004; F.append((len(P), len(P) + 1, len(P) + 2)); P += [(side * (x - .0035), .05, top), (side * (x + .0035), .054, top), (side * (x + .004), .05, top - l)]
        P = np.array(P); out.append(tri(P, np.tile((0, -1., 0), (len(P), 1)), np.tile(uv('strap', .4, .5), (len(P), 1)), w_arm(side)(P), np.array(F), 1, False))
    return out


def team(z, y0, w, h, s):
    """Small team colour plate on the belt buckle and on the back of the belt."""
    P = np.array([(x_, y0, z + d) for d in (-h / 2, h / 2) for x_ in (-w / 2, w / 2)]); return tri(P, np.tile((0, s, 0.), (4, 1)), np.zeros((4, 2)), w_torso(P, False), np.array([(0, 1, 3), (0, 3, 2)]), 2, s > 0)


def plugs(V, N, T, w, f):
    """Fans that close the holes over the knuckles: there the v327 gloves have studs from another part of the atlas."""
    key, inv = np.unique(np.round(V / 1e-5).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); g = inv[f]; e = np.concatenate([np.stack([g[:, k], g[:, (k + 1) % 3]], 1) for k in range(3)]); at = np.concatenate([np.stack([f[:, k], f[:, (k + 1) % 3]], 1) for k in range(3)])
    have = {tuple(a) for a in e}; step = {a: (b, i) for (a, b), i in zip(e.tolist(), at[:, 0].tolist()) if (b, a) not in have}; out = []
    while step:
        a = start = next(iter(step)); loop = []
        while a in step: a, i = step.pop(a); loop.append(i)
        if a != start or not 3 <= len(loop) <= 24 or np.ptp(V[loop], 0).max() > .03: continue
        c = V[loop].mean(0); n = N[loop].mean(0); n /= np.linalg.norm(n); c = c + n * .001
        for i, j in zip(loop, loop[1:] + loop[:1]): out.append(dict(p=np.array([V[j], V[i], c]), n=np.array([N[j], N[i], n]), u=np.array([T[j], T[i], T[loop].mean(0)]), w=np.array([w[j], w[i], w[loop].mean(0)]), m=np.full(3, 1)))
    print('knuckles closed with', len(out), 'triangles'); return out


def kept(lod):
    """Gloves and boots of the v327 operator of the same weight, moved to their new patch of the atlas."""
    q, get, _ = load(OLD % ('_low' if lod else '')); out = []; names = [q['nodes'][i]['name'] for i in q['skins'][0]['joints']]; back = np.array([J[n] for n in names])
    for p in q['meshes'][0]['primitives']:
        A = p['attributes']; V, N, U, I, G = (get(A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')); F = get(p['indices']).reshape(-1, 3).astype(int); px = U * [W, H]
        if p['material'] == 2: continue
        for i in (0, 1):
            x, y, w, h = OLDPATCH[i]; s = ((px >= [x, y]) & (px <= [x + w, y + h])).all(1); hand = abs(V[:, 0]) > .6; s &= hand if i == 0 else (V[:, 1] < .3) & ~hand; f = F[s[F].all(1)]
            if not len(f): continue
            nx, ny = AT_[i][:2]; T = np.c_[(px[:, 0] - x + nx) / W, 1 - (ny + h - (px[:, 1] - y)) / H]; w4 = np.zeros((len(V), len(JN))); np.add.at(w4, (np.arange(len(V))[:, None], back[I.astype(int)]), G); out.append(dict(p=V[f].reshape(-1, 3), n=N[f].reshape(-1, 3), u=T[f].reshape(-1, 2), w=w4[f].reshape(-1, len(JN)), m=np.full(f.size, 1)))
            if i == 0: out += plugs(V, N, T, w4, f)
    return out


op.CREDIT = {'author': 'HOF; skeleton, gloves and boots from the v327 operator: ' + op.CREDIT['author'], 'license': op.CREDIT['license'], 'title': 'REAPER', 'source': op.CREDIT['source'], 'changes': 'hood, mask, shawl, cape, robe, straps and sleeves modelled from the owner’s picture sheet (tools/reaper_v373)'}
for lod in (0, 1):
    parts = [mesh(p, lod) for p in PART if p['g']] + mask(lod) + own_head(lod) + straps(lod) + wristband(1, lod) + wristband(-1, lod) + kept(lod) + buckle(-.052, 1.062, .05, .05, lod) + buckle(.108, 1.05, .036, .046, lod) + [team(1.112, -.152, .05, .028, -1), team(1.112, .17, .06, .028, 1)]
    op.write(f'{repo}/assets/models/operators/hof_reaper{"_low" if lod else ""}_v376.glb', parts, OLD % '')
out = repo + '/assets/operators/reaper373'; os.makedirs(out, exist_ok=True); normal[..., 1] = 255 - normal[..., 1]
orm[..., 0] = np.where(orm[..., 0] > 0, orm[..., 0], 255); low = albedo * (orm[..., :1] / 255)
save = lambda im, size, n, q: Image.fromarray(np.clip(im, 0, 255).round().astype('u1')).resize(size, Image.LANCZOS).save(f'{out}/{n}.webp', quality=q, method=6)
for k, im, q in (('albedo', albedo, 90), ('normal', normal, 88), ('orm', orm, 84)): save(im, (2048, 1024), k + '_2k', q); save(im, (1024, 512), k + ('_1kp' if k == 'albedo' else '_1k'), q)
save(low, (1024, 512), 'albedo_1k', 90)
n = 512; g = weave(n, n); yy, xx = np.mgrid[0:n, 0:n] / n
band = (yy * 5 + .10 * np.sin(2 * np.pi * xx) + .05 * np.sin(4 * np.pi * xx + 1)) % 1; k = np.floor(yy * 5 + .10 * np.sin(2 * np.pi * xx) + .05 * np.sin(4 * np.pi * xx + 1)) % 5; tone = np.array([1., .82, 1.14, .9, 1.06])[k.astype(int)]
ht = sm(0, .10, band) * sm(1.0, .82, band); cloud = gaussian_filter(rng.normal(size=(n, n)), 22, mode='wrap'); cloud /= cloud.std(); L = tone * (.38 + .62 * ht) * (1 + .09 * g + .13 * cloud); warm = np.array([1., .95, .88]) * (k[..., None] % 2 == 0) + (k[..., None] % 2 == 1)
Image.fromarray(np.clip(np.array([47, 46, 46]) * warm * L[..., None], 0, 255).astype('u1')).save(out + '/sleeve.webp', quality=88, method=6)
hh = ht * 5 + g * .35 + gaussian_filter(rng.normal(size=(n, n)), (2, 14), mode='wrap') * 14; nn = np.stack([-(np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) / 2, (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) / 2, np.full((n, n), 1.6)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); nn[..., 1] *= -1
Image.fromarray((nn * 127.5 + 127.5).round().astype('u1')).save(out + '/sleeve_normal.webp', quality=86, method=6)
print({f: os.path.getsize(out + '/' + f) // 1024 for f in sorted(os.listdir(out))})
