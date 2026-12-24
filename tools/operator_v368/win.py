"""The winner's cheer of the HOF operators, keyed and baked in Blender: Win_Raise once, then Win_Hold round and round.

  python tools/operator_v368/win.py <repo> [preview dir] [clip ...]      (bpy 5, numpy; PIL for the preview)

Keys as in ../operator_v338/move_keys.py. In the game the rifle places the right hand (hold `win`); the left fist is the clip's.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..', 'operator_v338'), os.path.join(HERE, '..', 'operator_v337')]
import move
from move import *

FEET = dict(L=(.15, .133, .07, 16, 0, 0), R=(-.15, .133, -.07, -24, 0, 0), KL=(.25, .1, 1), KR=(-.35, .1, 1))
UP = dict(h=(.02, .998, .01), r=(-1, -6, 1, 0), s=(-7, -4, 2), n=(-2, 8, -2), A=(.15, -.42, .11), B=(-.10, .50, .10), EA=(.6, -.3, -1), EB=(-1, -.2, .1))
WIN = {
    'Win_Raise': (1.3, False, [
        (0, dict(h=(0, .965, 0), r=(4, -14, 0, 0), s=(8, 0, 0), n=(-8, 12, 0), A=(-.10, -.22, .34), B=(.02, -.24, .24), EA=(.5, -1, -.1), EB=(-.7, -1, -.2), **FEET)),
        (.22, dict(h=(0, .885, -.03), r=(12, -16, 0, 0), s=(20, -2, 0), n=(-14, 12, 0), A=(.06, -.36, .12), EA=(.6, -.6, -1))),
        (.46, dict(h=(.02, 1.004, .02), r=(-4, -6, 1, 0), s=(-12, -4, 2), n=(-8, 8, -2), A=(.10, .10, .30), B=(-.10, .52, .10), EA=(.8, -1, -.1), EB=(-1, -.2, .1))),
        (.66, dict(h=(.02, .985, .01), r=(-1, -6, 1, 0), s=(-4, -4, 2), n=(-2, 8, -2), A=(.13, -.33, .17), EA=(.7, -1, -.6))),
        (.95, UP), (1.3, UP)]),
    'Win_Hold': (2.4, True, [(0, dict(**UP, **FEET)), (1.2, dict(h=(.026, .992, .01), s=(-4, -4, 2), n=(-4, 6, -2), A=(.15, -.43, .125)))]),
}

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS; clips = {}; ob = armature(); D.preview = preview
    for name, (length, cyclic, keys) in WIN.items():
        if only and name not in only: continue
        fr = hold(name, length, keys, cyclic); clips[name] = bake(ob, name, fr)
        if preview: render(ob, name, fr, [length * i / 5 for i in range(6)], ((.5, .3, 3.6), (3.4, .3, 1)), .95)
    if not only: write(f'{repo}/assets/models/operators/hof_win_v368.glb', clips, JOINTS_OUT, 'tools/operator_v368/win.py')
