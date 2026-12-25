"""When everything happens in the logo intro: frames at 60 per second, shared by the picture and the sound."""
import math
CUT = 34            # the close shot of the falling piece ends
TOUCH = 43          # its point meets the two closed pieces
LOCK = 56           # everything is home
SWEEP = (84, 122)   # a line of light crosses the logo
NAME = (100, 140)   # the name comes in under it
STILL = 150         # nothing moves from here
END = 270
DIST, LIFT = 62.5, -1.35   # the camera of the last picture

def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ease(x): x = clamp(x); return 1 - (1 - x) ** 4
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)

def spin(f):
    """Turns round its long axis: free in the air, the last half turn ends as the point goes in."""
    if f < CUT: return f * .34 - .6
    return -math.pi * (1 - smooth((f - CUT + 4) / (TOUCH + 3 - CUT + 4)))

FALL = 9.4          # units above its place at the cut
def drop(f):
    if f < CUT: return 0
    if f <= LOCK: x = (f - CUT) / (LOCK - CUT); return FALL * (1 - x) * (1 - .12 * x)
    k = f - LOCK; return -.13 * math.sin(k * .75) * math.exp(-k * .22)

def contact(f):
    """Height where the pieces rub: the falling point, never above the side pieces' inner corner."""
    return min(2.4, max(-3.6, drop(f) - 3.6 + .6))

HOME = 1.12         # a side piece's inner edge stands this far from the middle when it is home, and the middle piece is .86 wide each way
def gap(f):
    """How much nearer the middle each side piece still is. It rides on the falling wedge, then springs home at the lock."""
    if f < LOCK: return HOME - clamp((2.56 + 3.86 - drop(f)) / 1.12) * .86 if drop(f) - 3.86 < 2.56 else HOME
    k = f - LOCK; return .26 * math.cos(k * .55) * math.exp(-k * .24) if k < 34 else 0

def kick(f): k = f - LOCK; return .10 * math.exp(-k * .14) * math.sin(k * .5) if 0 <= k < 50 else 0
def pull(f):
    """Nearer at the hit, then back to the last frame."""
    return .74 + .26 * smooth((f - LOCK + 6) / (STILL - 14 - LOCK))
def orbit(f): return -.20 * (1 - smooth((f - CUT) / (STILL - 20 - CUT)))
def shake(f):
    k = f - LOCK
    if k < 0 or f >= STILL: return 0, 0
    e = math.exp(-k * .13); return .16 * e * math.sin(k * 1.9), .26 * e * math.sin(k * 2.4 + .6)
def fill(f): return .06 + 1.5 * smooth((f - LOCK + 1) / 34) + .55 * math.exp(-(f - LOCK) * .16) * (f >= LOCK)
def rim(f): return 1 - .55 * smooth((f - LOCK) / 60)
def sweep(f): return -22 + 44 * (f - SWEEP[0]) / (SWEEP[1] - SWEEP[0])
def sparklight(f):
    if f < TOUCH: return 0
    return 2600 * (.7 + .3 * math.sin(f * 7.3)) if f < LOCK else 6500 * math.exp(-(f - LOCK) * .22)
