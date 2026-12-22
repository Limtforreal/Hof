"""Key poses of the movement clips (move.py). Metres, degrees; x left, y up, z forward. A cycle runs 0..1 from the left foot landing.

h hips position · r hips turn (pitch forward, heading left, roll left side up, twist) · s spine, n neck+head (pitch, heading, roll)
A, B left and right hand from its shoulder, EA, EB elbow direction (chest's frame; in play the rifle places the hands) · KL, KR knees
Gaits: stride metres per cycle, duty part of the cycle a foot is down, reach where it lands ahead of the hips, width half the
gap between the feet, spread left foot ahead / right foot behind (side steps), foot headings (left, right), land / leave foot
pitch (toes up -, toes down +), roll pitch keys while down, swing (part of the swing, from the landing point, lift, pitch).
"""
import math

CYCLE = 24
CARRY = dict(A=(-.12, -.16, .40), B=(.05, -.22, .24), EA=(.4, -1, -.1), EB=(-.7, -1, -.2))


def body(y, bob, sway, lean, hip, yaw, roll, chest, twist, pitch, low=.10, knee=((-.05, .05, 1), (.05, .05, 1)), drift=0, arms=None, bank=0, neck=1):
    """Hips sink after each landing and rise off each push; the pelvis turns with the leading leg and the chest answers.

    hip mean heading of the hips, yaw how far they swing, chest mean heading of the chest, twist how far it swings against them,
    lean pelvis pitch, pitch chest pitch, bank roll into the direction, drift hips ahead of the root."""
    rows = []
    for o, sg in ((0, 1), (.5, -1)):
        def row(t, dy, x, w, rl, p):  # w: 1 this leg fully in front, -1 fully behind
            hh = hip - sg * yaw * w; ch = chest + sg * twist * w; r = sg * rl + bank
            return ((t + o) % 1, dict(h=(sg * x, y + dy, drift), r=(lean, hh, r, 0), s=(pitch - lean + p, ch - hh, -r * .8 + bank * .3), n=(-(pitch + p) * .9 * neck, -ch, -bank * .5)))
        rows += [row(0, -.1 * bob, .2 * sway, 1, 0, 0), row(low, -bob, sway, .7, roll, 1.2), row(.25, .15 * bob, sway * .8, 0, roll * .5, 0), row(.38, bob, .1 * sway, -.7, 0, -1)]
    first = dict(KL=knee[0], KR=knee[1], **CARRY)
    if arms: first = {k: v for k, v in first.items() if k not in arms[0][1]}; rows += arms
    return [(0, first)] + rows


def turned(l, r): return tuple((math.sin(math.radians(a)), .12, math.cos(math.radians(a))) for a in (l, r))


# Free left arm of the run: back when the left leg is in front, elbow kept bent. The right hand carries the rifle.
PUMP = [(0, dict(A=(.10, -.33, -.10), EA=(.35, -.5, -1))), (.25, dict(A=(.05, -.33, .16), EA=(.45, -1, -.5))), (.5, dict(A=(-.06, -.12, .33), EA=(.5, -1, -.1))), (.75, dict(A=(.05, -.33, .16), EA=(.45, -1, -.5)))]


# The chest keeps facing ahead with the rifle; the hips turn towards the way the feet go, or away from it to back off.
def jog(way, hip, foot, stride=2.35, bank=0):
    return dict(dir=way, stride=stride, duty=.40, reach=.30, width=.085, foot=foot, land=-8, leave=50, roll=[(.07, 0), (.22, 6)],
        swing=[(.25, -.93 * stride / 2.45, .15, 66), (.52, -.40, .14, 28), (.8, .02, .08, -6), (.93, .03, .02, -9)], body=body(.945, .022, .018, 7, hip, 7, 3, -18, 2, 10, knee=turned(*foot), bank=bank))


def jog_back(way, hip, foot, bank=0):
    return dict(dir=way, stride=1.8, duty=.44, reach=.41, width=.10, foot=foot, land=26, leave=-6, roll=[(.12, 2), (.32, 0)],
        swing=[(.25, -.70, .09, 4), (.52, -.34, .12, 24), (.8, .0, .08, 32), (.93, .02, .025, 28)], body=body(.93, .018, .018, 4, hip, -5, 2.5, -18, 2, 8, knee=turned(*foot), bank=bank))


def jog_side(way, hip, yaw, foot, spread, bank):
    return dict(dir=way, stride=1.95, duty=.38, reach=.34, spread=spread, width=.10, foot=foot, land=0, leave=32, roll=[(.10, 0), (.24, 4)],
        swing=[(.25, -.66, .16, 46), (.52, -.28, .16, 20), (.8, .02, .08, 2), (.93, .03, .02, 0)], body=body(.93, .02, .0, 5, hip, yaw, 0, -18, 0, 9, knee=turned(*foot), bank=bank))


def crouch(way, hip, foot, knee, bank=0):
    return dict(dir=way, stride=1.7, duty=.50, reach=.42, width=.11, foot=foot, land=-10, leave=48, roll=[(.08, 0), (.27, 8)],
        swing=[(.25, -.80, .08, 56), (.52, -.36, .09, 22), (.8, .01, .05, -8), (.93, .02, .015, -11)], body=body(.55, .014, .02, 20, hip, 6, 2, -18, 1, 34, knee=knee, bank=bank))


def crouch_back(way, hip, foot, knee, bank=0):
    return dict(dir=way, stride=1.5, duty=.54, reach=.39, width=.12, foot=foot, land=22, leave=-4, roll=[(.12, 2), (.38, 0)],
        swing=[(.25, -.70, .06, 4), (.52, -.34, .08, 20), (.8, .0, .05, 26), (.93, .02, .015, 24)], body=body(.55, .012, .02, 18, hip, -4, 2, -18, 1, 33, knee=knee, bank=bank))


def crouch_side(way, hip, yaw, foot, spread, knee, bank):
    return dict(dir=way, stride=1.5, duty=.50, reach=.33, spread=spread, width=.10, foot=foot, land=0, leave=20, roll=[(.12, 0), (.34, 3)],
        swing=[(.25, -.60, .07, 30), (.52, -.27, .09, 12), (.8, .01, .05, 2), (.93, .02, .015, 0)], body=body(.55, .012, .0, 19, hip, yaw, 0, -18, 0, 34, knee=knee, bank=bank))


def run(way, hip, foot, chest, stride=3.7, bank=0):
    return dict(dir=way, stride=stride, duty=.25, reach=.31, width=.055, foot=foot, land=-5, leave=56, roll=[(.05, 0), (.13, 8)],
        swing=[(.18, -1.00, .20, 82), (.42, -.62, .33, 74), (.66, .02, .27, 22), (.85, .12, .11, -4), (.95, .05, .025, -7)],
        body=body(.955, .034, .012, 13, hip, 11, 4, chest, 10, 17, low=.11, arms=PUMP, knee=turned(*(a * .9 for a in foot)), bank=bank))


GAITS = {
    'Move_Walk': dict(dir=0, stride=1.62, duty=.61, reach=.35, width=.085, foot=(0, -4), land=-18, leave=50, roll=[(.09, 0), (.34, 2), (.48, 20)],
        swing=[(.22, -.93, .055, 58), (.5, -.42, .06, 18), (.8, .0, .05, -14), (.93, .02, .015, -19)], body=body(.998, .018, .022, 3, -8, 7, 2.5, -12, 4, 6)),
    'Move_Run': run(0, 0, (2, -2), -3, 3.8),
    'Move_Run_FL': run(45, 34, (44, 36), 6, bank=-3),
    'Move_Run_FR': run(-45, -38, (-36, -44), -14, bank=3),
    # way: degrees to the left of straight ahead
    'Move_Jog': jog(0, -20, (-6, -14), 2.45),
    'Move_Jog_FL': jog(45, 26, (40, 28), bank=-2),
    'Move_Jog_L': jog_side(90, 26, 6, (46, 28), .02, -3),
    'Move_Jog_BL': jog_back(135, -52, (-38, -54), -2),
    'Move_Jog_B': jog_back(180, -26, (-10, -24)),
    'Move_Jog_BR': jog_back(-135, 24, (38, 22), 2),
    'Move_Jog_R': jog_side(-90, -52, -6, (-44, -66), -.02, 3),
    'Move_Jog_FR': jog(-45, -50, (-42, -56), bank=2),
    'Move_Crouch': crouch(0, -14, (2, -14), ((.25, .25, 1), (-.4, .25, 1))),
    'Move_Crouch_FL': crouch(45, 18, (32, 18), ((.7, .25, 1), (.25, .25, 1)), -2),
    'Move_Crouch_L': crouch_side(90, 6, 4, (26, 4), .13, ((.55, .25, 1), (.05, .25, 1)), -2),
    'Move_Crouch_BL': crouch_back(135, -44, (-28, -46), ((-.35, .25, 1), (-.95, .25, .8)), -2),
    'Move_Crouch_B': crouch_back(180, -20, (0, -24), ((.25, .25, 1), (-.5, .25, 1))),
    'Move_Crouch_BR': crouch_back(-135, 16, (34, 14), ((.7, .25, 1), (.2, .25, 1)), 2),
    'Move_Crouch_R': crouch_side(-90, -42, -4, (-24, -52), -.13, ((-.35, .25, 1), (-1, .25, .8)), 2),
    'Move_Crouch_FR': crouch(-45, -42, (-28, -46), ((-.35, .25, 1), (-.95, .25, .8)), 2),
}

REST = dict(r=(18, -30, 0, 0), s=(14, 12, 0), n=(-29, 18, 0), L=(.13, .133, .24, -12, 0, 0), R=(-.12, .215, -.20, -34, 42, 0), KL=(.15, .3, 1), KR=(-.7, .1, 1), **CARRY)
HOLDS = {
    # On the back foot's toes, breathing.
    'Move_Crouch_Idle': (2.0, True, [(0, dict(h=(0, .50, 0), **REST)), (1.0, dict(h=(0, .493, 0), s=(16, 12, 0), n=(-31, 18, 0)))]),
    # Down on the right hip with that shin folded under, left leg out in front, chest up and back; it chatters over the ground and stays there.
    'Move_Slide': (1.2, False, [
        (0, dict(h=(0, .90, .02), r=(4, -12, 0, 0), s=(8, 0, 0), n=(-10, 8, 0), L=(.10, .20, .30, 0, -10, 0), R=(-.10, .22, -.30, -8, 40, 0), KL=(0, .3, 1), KR=(-.2, 0, 1), **CARRY)),
        (.08, dict(h=(-.01, .64, -.06), r=(-12, -20, 3, 0), s=(12, 4, 0), L=(.10, .16, .52, -2, -22, 0), R=(-.12, .26, -.05, -10, 40, 25), KR=(-.7, .1, 1))),
        (.17, dict(h=(-.03, .215, -.20), r=(-30, -26, 9, 0), s=(22, 8, -4), n=(-2, 16, -3), L=(.09, .135, .56, -4, -28, 0), R=(-.02, .11, .14, 40, 0, 70), KL=(.1, .7, 1), KR=(-1, .1, .55))),
        (.24, dict(h=(-.03, .125, -.24), r=(-37, -28, 11, 0), s=(30, 10, -5), n=(2, 17, -4))),
        (.32, dict(h=(-.03, .15, -.23), r=(-34, -28, 10, 0), s=(26, 10, -4), n=(-1, 17, -3), L=(.09, .15, .53, -4, -24, 0))),
        (.42, dict(h=(-.03, .125, -.23), r=(-36, -28, 11, 0), s=(29, 10, -5), n=(1, 17, -4), L=(.09, .135, .53, -4, -28, 0))),
        (.55, dict(h=(-.03, .135, -.225), r=(-34, -28, 10, 0), s=(27, 10, -4), n=(0, 17, -3))),
        (.75, dict(h=(-.03, .13, -.22), r=(-31, -28, 10, 0), s=(26, 10, -4), n=(-2, 17, -3), L=(.09, .135, .52, -4, -24, 0))),
        (1.2, dict(h=(-.03, .135, -.21), r=(-27, -28, 10, 0), s=(24, 10, -4), n=(-4, 17, -3), L=(.09, .135, .51, -4, -18, 0), R=(-.02, .11, .14, 40, 0, 70)))]),
    # In the air: knees up, left leg in front, hanging there until the feet are down again (the fall can be any length).
    'Move_Air': (1.0, True, [
        (0, dict(h=(0, .96, 0), r=(9, -18, 0, 0), s=(11, 0, 0), n=(-15, 14, 0), L=(.12, .42, .21, -4, 20, 0), R=(-.12, .33, -.28, -18, 56, 0), KL=(0, .2, 1), KR=(-.2, .1, 1), **CARRY)),
        (.5, dict(h=(0, .965, 0), r=(7, -18, 0, 0), s=(9, 0, 0), n=(-12, 14, 0), L=(.12, .37, .23, -4, 14, 0), R=(-.12, .29, -.25, -18, 48, 0)))]),
}
