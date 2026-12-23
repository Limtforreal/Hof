"""Rows of a clip as reload339.js in the game reads them: int16 for the tracks, int8 for the finger joints."""
import base64
import numpy as np


def pack(src, fps, dur, tracks, fingers=None):
    step = src // fps; cols = [np.asarray(v, float).reshape(len(v), -1)[::step] for v in tracks.values()]; X = np.concatenate(cols, 1); assert np.isfinite(X).all() and abs(X).max() < 1.001, abs(X).max(); X = np.clip(X, -1, 1)
    b = lambda a, k, t: base64.b64encode(np.round(a * k).astype(t).tobytes()).decode()
    return dict(dur=round(dur, 3), n=len(X), tracks=[f'{k}:{c.shape[1]}' for k, c in zip(tracks, cols)], data=b(X, 32767, '<i2'), fingers=b(fingers[::step], 127, 'i1') if fingers is not None else '')
