"""White silhouettes for the kill feed, on the canvas of the weapon icons. Run: python3 -I tools/event_v419/icons.py"""
import json, os, struct
import numpy as np
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/ui/weapon_icons400'); W, H, S = 512, 170, 4
b = open(os.path.join(ROOT, 'assets/models/event/plane_low_v419.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); data = b[28 + n:]
def read(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC3': 3}[a['type']]
    return np.frombuffer(data, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
im = Image.new('L', (W * S, H * S)); d = ImageDraw.Draw(im)
for node in g['nodes']:                                                                    # from the side and a little from above, nose to the right
    p = g['meshes'][node['mesh']]['primitives'][0]; v = read(p['attributes']['POSITION']) + np.array(node.get('translation', [0, 0, 0])); x = v[:, 2] * 24 + v[:, 0] * 9; y = v[:, 1] * 24 - v[:, 0] * 9
    q = np.stack([W / 2 + x * 1.25, H / 2 + 8 - y * 1.25], 1) * S
    for t in read(p['indices']).reshape(-1, 3): d.polygon([tuple(q[i]) for i in t], fill=255)
a = im.resize((W, H), Image.LANCZOS); Image.merge('RGBA', [Image.new('L', (W, H), 242)] * 3 + [a]).save(os.path.join(OUT, 'plane.png'), optimize=True)
im = Image.new('L', (W * S, H * S)); d = ImageDraw.Draw(im); s = lambda *p: [(x * S, y * S) for x, y in p]
d.polygon(s((150, 72), (345, 72), (392, 85), (345, 98), (150, 98)), fill=255); d.polygon(s((172, 72), (138, 44), (112, 44), (128, 72)), fill=255); d.polygon(s((172, 98), (138, 126), (112, 126), (128, 98)), fill=255); d.rectangle(s((118, 78), (142, 92)), fill=255); d.rectangle(s((318, 70), (323, 100)), fill=0)
a = im.resize((W, H), Image.LANCZOS); Image.merge('RGBA', [Image.new('L', (W, H), 242)] * 3 + [a]).save(os.path.join(OUT, 'rocket.png'), optimize=True)
