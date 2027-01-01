"""The source model bent onto the outline of the pictures, in the game's frame: x to the gun's right, y along it (muzzle +), z up, metres."""
import bpy, bmesh, math, numpy as np
from mathutils import Matrix, Vector
from scipy.interpolate import RBFInterpolator, PchipInterpolator
from art import *
WIDE = .108                                          # metres of width per unit of the model
DROP = ('bullet', 'action_spring', 'barrel_', 'bolt_low', 'ejector', 'extractor', 'firing_pin', 'gas_piston', 'gascamera_button', 'gastube', 'hammer', 'recoill_spring', 'sear', 'separator01_low_M_internals', 'separator02', 'swirl', 'trigger02', 'trigger03', 'trigger_spring', 'stock_handle', 'stock_latch', 'stock_lock', 'grip_bolt', 'magazine_latch_pin')

def bend(text, smooth=2):
    p = np.array(text); f = RBFInterpolator(p[:, 0], p[:, 1] - p[:, 0], kernel='thin_plate_spline', smoothing=smooth); return lambda q: q + f(q)

def tube_map():
    p = np.array(TUBE); o = np.argsort(p[:, 0, 0]); x, u = p[o, 0, 0], p[o, 1, 0]; f = PchipInterpolator(x, u, extrapolate=True)
    return lambda q: np.stack([f(q[:, 0]), 282 + (q[:, 1] - 57) * 56 / 74], 1)

def body_map():
    f = PchipInterpolator(*COLS, extrapolate=True); g = PchipInterpolator(*ROWS, extrapolate=True)
    def go(q):
        x, r = q.T; u = np.where(x < 680, 532 + (x - 680) * .6, np.where(x > 1282, 953 + (x - 1282) * .5, f(np.clip(x, 680, 1282)))); v = np.where(r < 37, 267 + (r - 37) * .6, g(np.clip(r, 37, 240)))
        rear = np.clip((x - 1142) / 6, 0, 1) * np.clip((r - 142) / 30, 0, 1); v = v - rear * 10; h = np.clip((878 - x) / 3, 0, 1); return np.stack([u, v * (1 - h) + (267 + (r - 37) * .7353) * h], 1)
    return go

def load(src):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); bpy.context.scene.frame_set(0); bpy.context.view_layer.update(); out = {}
    go = {'tube': tube_map(), 'body': body_map(), 'grip': bend(GRIPS), 'mag': bend(MAG), 'stock': bend(STOCK)}
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or o.name.startswith(DROP): continue
        n = o.name; M = np.array(o.matrix_world); v = np.array([M[:3, :3] @ np.array(w.co) + M[:3, 3] for w in o.data.vertices]); q = np.stack([(4.6 - v[:, 0]) * 200, (1.3 - v[:, 2]) * 200], 1)
        part = 'tube' if n.startswith(('silencer', 'separator', 'rear_sight', 'elevating')) else 'grip' if n.startswith('grip') else 'mag' if n.startswith('magazine_low') else 'stock' if n.startswith('stock') else 'body'
        c = go[part](q); P = np.stack([-v[:, 1] * WIDE, Y(c[:, 0]), Z(c[:, 1])], 1); me = bpy.data.meshes.new(n); me.from_pydata(P.tolist(), [], [list(p.vertices) for p in o.data.polygons]); me.validate(); new = bpy.data.objects.new('_' + n, me); bpy.context.scene.collection.objects.link(new); out[n] = (part, new)
    for o in list(bpy.data.objects):
        if not o.name.startswith('_'): bpy.data.objects.remove(o)
    return out
