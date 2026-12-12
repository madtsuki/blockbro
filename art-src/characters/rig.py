"""BlockBro's characters, as one cut-out rig painted with PhotoCraft's headless engine.

Every character shares the body: head, torso, legs, boots and fists, posed per frame. An outfit
(OUTFITS) gives each its colours, head, hat, hair and extras. Each part is an outlined shape layer
with cel shading clipped to it, in the scenery kit's style (art-src/scenery).

Frames are 300 x 256, facing right, feet at (145, 193), body 160 px tall: the original frames'
geometry, so they drop into the game's character manifest. Timing matches the originals.

    python art-src/characters/rig.py                      # every character and animation
    python art-src/characters/rig.py blockbro monkey      # some characters
    python art-src/characters/rig.py --anims run,idle     # some animations
    python art-src/characters/rig.py --sheet              # contact sheets only
"""
import argparse
import json
import math
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

EXE = os.environ.get("PHOTOCRAFT_CLI", r"C:\Program Files\ArtCraft\PhotoCraft\photocraft-cli.exe")
HERE = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
EXPORT = f"{HERE}/export"
INK = "#1b1b1b"
K = 0.5523  # bezier circle constant
SCALE = 0.86  # the whole body about the feet, to the originals' size
FEET = (146, 192)
HEAD_AT, TORSO_AT = (146, 88), (144, 152)

# Timing of the original frames (manifest "seconds"), and whether each animation loops.
ANIM_SPEC = {
    "idle": (8, [0.0667, 0.0833, 0.0667, 0.0833, 0.0667, 0.0667, 0.0833, 0.0667], True),
    "run": (10, [0.0333] * 10, True),
    "rise": (3, [0.0833] * 3, False),
    "fall": (3, [0.0833] * 3, False),
}
ANIMS = ["idle", "idle_carry", "run", "run_carry", "rise", "rise_carry", "fall", "fall_carry"]


def shade_set(base, shade, light):
    return {"base": base, "shade": shade, "light": light}


# --- outfits ------------------------------------------------------------------------------------

SKIN = shade_set("#f2c9a0", "#dca57c", "#fbe2c6")
OUTFITS = {
    "blockbro": dict(skin=SKIN, head="round", hat="cap", cap=shade_set("#c62f24", "#8e1d18", "#e8574a"),
                     tuft="#e08a2c", shirt=shade_set("#b8282a", "#861b1d", "#d9473f"), pants="#35508f",
                     boots=shade_set("#6b4226", "#4a2c17", "#8d5a35")),
    "capbro": dict(skin=SKIN, head="round", hat="cap", cap=shade_set("#2e3038", "#17181c", "#4f5360"),
                   hair=shade_set("#7a4a26", "#5a3418", "#9a6436"), shirt=shade_set("#33435f", "#232f45", "#4a5e82"),
                   pants="#2a2c33", boots=shade_set("#5e3b22", "#402614", "#7d5233")),
    "lumberjack": dict(skin=SKIN, head="round", hat="plaid", cap=shade_set("#c0392b", "#7e1f17", "#e0574a"),
                       beard=shade_set("#2b2420", "#171310", "#4a3e36"), shirt=shade_set("#30333c", "#1e2027", "#474b57"),
                       jeans=shade_set("#3b5ba5", "#2a4178", "#5677c4"), pants="#3b5ba5",
                       boots=shade_set("#7a4a25", "#53311a", "#9b6236")),
    "monkey": dict(skin=shade_set("#e8c39a", "#cfa275", "#f6dcbb"), head="monkey", hat="propeller",
                   fur=shade_set("#8a5530", "#643b1e", "#a86d42"), shirt=shade_set("#8a5530", "#643b1e", "#a86d42"),
                   belly=True, pants="#8a5530", boots=shade_set("#e8c39a", "#cfa275", "#f6dcbb"), tail=True),
    "violet": dict(skin=shade_set("#f6d2b0", "#e2ac86", "#fde6cf"), head="round", nose_small=True, hat="bow",
                   hair=shade_set("#3a2a26", "#241917", "#5a443c"), dress=True,
                   shirt=shade_set("#7d3fb8", "#59288a", "#9d62d6"), pants="#22202a",
                   boots=shade_set("#26242c", "#141318", "#3d3a46")),
    "stevo": dict(skin=SKIN, head="square", hat="crop", hair=shade_set("#5a3a1e", "#3d2612", "#7a5430"),
                  mustache="#4a2e16", shirt=shade_set("#3f8a4a", "#2c6534", "#5aa865"),
                  jeans=shade_set("#b59a6a", "#8e7650", "#cbb488"), pants="#b59a6a",
                  boots=shade_set("#5e3b22", "#402614", "#7d5233")),
}


# --- geometry -----------------------------------------------------------------------------------

class Pose:
    """Maps a part's local points: scale (sx, sy) and rotate (deg) about `pivot`, move by (dx, dy),
    lean the whole body about the feet, then scale it to the frame."""

    def __init__(self, dx=0.0, dy=0.0, deg=0.0, pivot=(0, 0), lean=0.0, sx=1.0, sy=1.0):
        self.dx, self.dy, self.a, self.p, self.l, self.sx, self.sy = dx, dy, math.radians(deg), pivot, math.radians(lean), sx, sy

    @staticmethod
    def _rot(x, y, a, p):
        c, s = math.cos(a), math.sin(a)
        x, y = x - p[0], y - p[1]
        return p[0] + x * c - y * s, p[1] + x * s + y * c

    def __call__(self, pt):
        x = self.p[0] + (pt[0] - self.p[0]) * self.sx
        y = self.p[1] + (pt[1] - self.p[1]) * self.sy
        x, y = self._rot(x, y, self.a, self.p)
        x, y = self._rot(x + self.dx, y + self.dy, self.l, FEET)
        x, y = FEET[0] + (x - FEET[0]) * SCALE, FEET[1] + (y - FEET[1]) * SCALE
        return [round(x, 2), round(y, 2)]

    def then(self, deg=0.0, pivot=(0, 0), dx=0.0, dy=0.0):
        """A child pose: rotate local points about `pivot` and shift them before this pose."""
        return Child(self, deg, pivot, dx, dy)


class Child(Pose):
    def __init__(self, parent, deg, pivot, dx, dy):
        super().__init__()
        self.parent, self.cdeg, self.cpivot, self.cdx, self.cdy = parent, deg, pivot, dx, dy

    def __call__(self, pt):
        x, y = Pose._rot(pt[0], pt[1], math.radians(self.cdeg), self.cpivot)
        return self.parent([x + self.cdx, y + self.cdy])


def ellipse(cx, cy, rx, ry):
    return [{"anchor": [cx, cy - ry], "in": [cx - rx * K, cy - ry], "out": [cx + rx * K, cy - ry]},
            {"anchor": [cx + rx, cy], "in": [cx + rx, cy - ry * K], "out": [cx + rx, cy + ry * K]},
            {"anchor": [cx, cy + ry], "in": [cx + rx * K, cy + ry], "out": [cx - rx * K, cy + ry]},
            {"anchor": [cx - rx, cy], "in": [cx - rx, cy + ry * K], "out": [cx - rx, cy - ry * K]}]


def rrect(x0, y0, x1, y1, r):
    """A rounded rectangle's knots."""
    k = r * (1 - K)
    return [{"anchor": [x0 + r, y0], "in": [x0 + k, y0], "out": [x0 + r, y0]}, {"anchor": [x1 - r, y0], "in": [x1 - r, y0], "out": [x1 - k, y0]},
            {"anchor": [x1, y0 + r], "in": [x1, y0 + k], "out": [x1, y0 + r]}, {"anchor": [x1, y1 - r], "in": [x1, y1 - r], "out": [x1, y1 - k]},
            {"anchor": [x1 - r, y1], "in": [x1 - k, y1], "out": [x1 - r, y1]}, {"anchor": [x0 + r, y1], "in": [x0 + r, y1], "out": [x0 + k, y1]},
            {"anchor": [x0, y1 - r], "in": [x0, y1 - k], "out": [x0, y1 - r]}, {"anchor": [x0, y0 + r], "in": [x0, y0 + r], "out": [x0, y0 + k]}]


def place(knots, pose):
    out = []
    for k in knots:
        if isinstance(k, dict):
            out.append({"anchor": pose(k["anchor"]), "in": pose(k["in"]), "out": pose(k["out"]), "smooth": k.get("smooth", True)})
        else:
            out.append(pose(k))
    return out


def shape(name, subpaths, colour, pose, stroke=6):
    sp = [{"closed": True, "op": "combine", "knots": place(k, pose)} for k in subpaths]
    return ("shape.create", {"kind": "path", "name": name, "path": {"subpaths": sp}, "fill": colour,
                             "stroke": {"width": stroke * SCALE, "color": INK, "align": "outside", "join": "round"} if stroke else None})


def fill(knots, colour, pose):
    return ("shape.create", {"kind": "path", "path": {"subpaths": [{"closed": True, "knots": place(knots, pose)}]},
                             "fill": colour, "stroke": None})


def clipped(*cmds):
    out = []
    for c in cmds:
        out += [c, ("layer.createClippingMask", {})]
    return out


def part(name, subpaths, colours, pose, shade=None, light=None, stroke=6):
    """An outlined part with a shadow and a highlight clipped to it."""
    out = [shape(name, subpaths, colours["base"], pose, stroke)]
    extra = []
    if shade:
        extra.append(fill(shade, colours["shade"], pose))
    if light:
        extra.append(fill(light, colours["light"], pose))
    return out + clipped(*extra)


def brush(points, colour, size, pose):
    return ("paint.stroke", {"points": [pose(p) for p in points], "size": size * SCALE, "hardness": 0.95, "color": colour})


# --- body parts (local coordinates) --------------------------------------------------------------

def boot(o, pose, back):
    c = darker(o["boots"]) if back else o["boots"]
    knots = [[-16, -6], {"anchor": [4, -10], "in": [-6, -10], "out": [12, -10]}, {"anchor": [18, 0], "in": [18, -8], "out": [18, 4]},
             [16, 6], [-16, 6]]
    return part("Boot", [knots], c, pose, shade=[[-18, 1], [20, 1], [20, 8], [-18, 8]], light=[[-10, -7], [6, -8], [8, -5], [-10, -4]])


def leg(o, hip, ankle, pose, back):
    """A leg from hip to ankle (frame coordinates before the lean), 16 px wide."""
    (x0, y0), (x1, y1) = hip, ankle
    length = math.hypot(x1 - x0, y1 - y0) or 1
    nx, ny = -(y1 - y0) / length * 8, (x1 - x0) / length * 8
    knots = [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]
    colour = o["pants"] if not back else mix(o["pants"], "#000000", 0.25)
    return [shape("Leg", [knots], colour, pose, stroke=5)]


def hand(o, pose, back):
    c = darker(o["skin"]) if back else o["skin"]
    out = part("Hand", [ellipse(0, 0, 14, 13)], c, pose, shade=ellipse(4, 6, 12, 9), light=ellipse(-4, -5, 5, 4))
    return out + [brush([[2, -5], [8, -2]], INK, 3, pose)]


def torso(o, pose):
    c = o["shirt"]
    if o.get("dress"):
        knots = [[-24, -24], [24, -24], {"anchor": [36, 26], "in": [30, 0], "out": [36, 30]}, [-36, 30], {"anchor": [-36, 26], "in": [-36, 30], "out": [-30, 0]}]
        out = part("Dress", [knots], c, pose, shade=[[6, -30], [40, -30], [40, 34], [2, 34]], light=[[-24, -22], [-10, -22], [-22, 14], [-32, 14]])
        out += clipped(fill([[-40, 20], [40, 20], [40, 34], [-40, 34]], mix(c["base"], "#000000", 0.25), pose))
        out += [shape("Collar", [[[-20, -26], [20, -26], [14, -14], [0, -8], [-14, -14]]], "#f4f1e8", pose, stroke=4)]
        return out
    knots = [[-26, -24], [26, -24], {"anchor": [30, 20], "in": [30, 0], "out": [30, 24]}, [-30, 24], {"anchor": [-30, 20], "in": [-30, 24], "out": [-30, 0]}]
    out = part("Shirt", [knots], c, pose, shade=[[6, -30], [34, -30], [34, 30], [0, 30]], light=[[-26, -22], [-10, -22], [-18, 10], [-28, 10]])
    if o.get("jeans"):
        j = o["jeans"]
        out += clipped(fill([[-34, 10], [34, 10], [34, 30], [-34, 30]], j["base"], pose), fill([[8, 10], [34, 10], [34, 30], [4, 30]], j["shade"], pose))
        out += [brush([[-28, 10], [28, 10]], INK, 3, pose)]
    if o.get("belly"):
        out += clipped(fill(ellipse(13, 6, 16, 19), o["skin"]["base"], pose), fill(ellipse(18, 14, 10, 11), o["skin"]["shade"], pose))
    if o["hat"] == "plaid":  # suspenders
        out += [brush([[-10, -24], [-14, 10]], "#8e1d18", 5, pose), brush([[14, -24], [12, 10]], "#8e1d18", 5, pose)]
    return out


def eye(x, y, pose, blink, square=False):
    """An eye centred at (x, y) in head coordinates, or a closed lid while blinking."""
    if blink:
        return [brush([[x - 6, y + 1], [x, y + 3], [x + 6, y + 1]], INK, 4, pose)]
    if square:
        return [fill(rrect(x - 5, y - 7, x + 5, y + 7, 2), INK, pose), fill(rrect(x - 1, y - 5, x + 2, y - 1, 1), "#ffffff", pose)]
    return [fill(ellipse(x, y, 5.5, 9.5), INK, pose), fill(ellipse(x + 1.5, y - 4, 2, 2.5), "#ffffff", pose)]


def head(o, pose, blink=False):
    s = o["skin"]
    kind = o["head"]
    if kind == "square":
        skull = rrect(-42, -40, 42, 40, 12)
        nose = rrect(34, -2, 54, 18, 6)
        out = part("Head", [skull, nose], s, pose, shade=rrect(-50, 14, 60, 50, 4), light=rrect(-30, -30, -4, -16, 6))
        out += [shape("Ear", [rrect(-32, -2, -20, 18, 4)], s["base"], pose, stroke=5)]
        out += eye(21, -7, pose, blink, square=True) + [
                brush([[12, -22], [30, -22]], o["hair"]["shade"], 5, pose)]
        if o.get("mustache"):
            out += [shape("Mustache", [[[24, 18], [40, 14], [58, 20], [56, 28], [40, 24], [26, 28]]], o["mustache"], pose, stroke=4)]
        return out
    if kind == "monkey":
        f = o["fur"]
        out = [shape("Ear", [ellipse(-38, 2, 14, 15)], f["base"], pose, stroke=5)] + clipped(fill(ellipse(-37, 3, 8, 9), s["base"], pose))
        out += part("Head", [ellipse(0, 0, 44, 40)], f, pose, shade=ellipse(-14, 28, 44, 18), light=ellipse(-10, -22, 16, 8))
        out += part("Face", [[[2, -26], {"anchor": [34, -24], "in": [22, -34], "out": [44, -16]}, {"anchor": [58, 10], "in": [56, -6], "out": [60, 26]},
                              {"anchor": [26, 36], "in": [50, 38], "out": [6, 34]}, {"anchor": [4, 8], "in": [6, 22], "out": [10, -4]},
                              {"anchor": [-4, -10], "in": [4, -2], "out": [-8, -20]}]], s, pose, stroke=5,
                    shade=ellipse(28, 30, 30, 10), light=ellipse(36, -14, 10, 6))
        out += eye(24, -8, pose, blink) + [
                brush([[40, 6], [44, 8]], INK, 4, pose), brush([[26, 22], [38, 26], [48, 20]], INK, 3, pose)]
        return out
    nose = ellipse(38, 10, 11, 9) if o.get("nose_small") else ellipse(42, 8, 17, 14)
    out = part("Head", [ellipse(0, 0, 46, 41), nose], s, pose, shade=ellipse(-20, 32, 40, 16), light=ellipse(-6, -14, 18, 12))
    out += clipped(fill(ellipse(nose[1]["anchor"][0] - 8, 14, 12, 7), s["shade"], pose), fill(ellipse(nose[0]["anchor"][0] - 2, 2, 5, 3), s["light"], pose))
    out += [shape("Ear", [ellipse(-26, 8, 9, 12)], s["base"], pose, stroke=5), brush([[-28, 2], [-24, 10], [-28, 14]], s["shade"], 3, pose)]
    out += [*eye(22, -8, pose, blink)]
    if o.get("nose_small"):  # Violet: lashes, a blush, a smile
        out += [brush([[26, -16], [32, -20]], INK, 3, pose), fill(ellipse(16, 14, 9, 5), "#f4a3a3", pose), brush([[20, 28], [30, 30], [36, 26]], "#9c5a4a", 3, pose)]
    else:
        out += [brush([[30, 26], [38, 30]], mix(s["shade"], "#000000", 0.2), 3, pose)]
    if o.get("beard"):
        b = o["beard"]
        out += part("Beard", [[[-30, 4], {"anchor": [-24, 40], "in": [-32, 26], "out": [-16, 52]}, {"anchor": [8, 62], "in": [-6, 62], "out": [24, 62]},
                               {"anchor": [44, 34], "in": [38, 52], "out": [48, 26]}, [36, 24], [20, 28], [8, 22], [-8, 20], [-18, 8]]],
                    b, pose, shade=ellipse(14, 54, 30, 12), light=ellipse(-14, 20, 6, 10))
        out += part("Nose", [ellipse(42, 8, 17, 14)], s, pose, shade=ellipse(36, 16, 14, 7), light=ellipse(40, 2, 5, 3))
        out += [brush([[14, -26], [30, -24]], b["base"], 4, pose),
                *eye(22, -8, pose, blink)]
    if o.get("mustache"):
        out += [brush([[22, 24], [36, 20], [50, 24]], o["mustache"], 9, pose)]
    return out


def hair_back(o, pose):
    """Hair behind the head, drawn before the body."""
    if o["hat"] == "cap" and o.get("hair"):  # long hair under a cap
        knots = [[-30, -20], {"anchor": [-50, 20], "in": [-44, -6], "out": [-54, 44]}, [-54, 70], [-40, 62], [-34, 72], [-20, 58], [-8, 20], [-10, -10]]
        return part("Hair", [knots], o["hair"], pose, shade=[[-60, 40], [-20, 40], [-20, 80], [-60, 80]], light=[[-38, -10], [-30, -10], [-44, 30], [-48, 24]])
    if o["hat"] == "bow":  # a bob
        knots = [[-6, -46], {"anchor": [-50, -12], "in": [-38, -44], "out": [-56, 10]}, [-52, 34], [-42, 28], [-36, 40], [-24, 30], [-12, 30], [10, -10]]
        return part("Hair", [knots], o["hair"], pose, shade=[[-60, 16], [-10, 16], [-10, 50], [-60, 50]], light=[[-36, -30], [-26, -34], [-44, 6], [-48, 0]])
    return []


def headwear(o, pose, flutter=0.0, spin=0.0):
    hat = o["hat"]
    if hat in ("cap", "plaid"):
        up = pose.then(dy=-16)
        c = o["cap"]
        dome = [[-46, -4], {"anchor": [-2, -50], "in": [-46, -36], "out": [26, -52]}, {"anchor": [46, -14], "in": [44, -40], "out": [46, -10]},
                {"anchor": [0, -12], "in": [30, -14], "out": [-24, -10]}]
        brim = [[-34, -12], [-86, -2], {"anchor": [-84, 8], "in": [-92, 2], "out": [-78, 10]}, [-30, 2]] if hat == "cap" else \
            [[36, -20], [88, -12], {"anchor": [86, -2], "in": [94, -8], "out": [80, 0]}, [38, -8]]
        out = []
        if o.get("tuft"):
            tuft = [[24, -44], {"anchor": [34, -60], "in": [26, -52], "out": [38, -64]}, [52, -60], [42, -54], [50, -50], [36, -42]]
            out += part("Tuft", [tuft], shade_set(o["tuft"], mix(o["tuft"], "#000000", 0.25), mix(o["tuft"], "#ffffff", 0.3)),
                        up.then(deg=flutter * 1.5, pivot=(30, -44)), shade=[[34, -54], [52, -60], [40, -46]])
        out += [shape("Brim", [brim], c["shade"], up)]
        out += part("Cap", [dome], c, up, shade=[[-50, -14], [50, -24], [50, -8], [-50, -2]], light=ellipse(-10, -36, 18, 6))
        if hat == "plaid":
            for x in (-30, -12, 6, 24, 40):
                out += clipped(fill([[x, -60], [x + 6, -60], [x + 6, 0], [x, 0]], c["shade"], up))
            for y in (-40, -26):
                out += clipped(fill([[-60, y], [60, y], [60, y + 5], [-60, y + 5]], c["shade"], up))
        else:
            out += [brush([[-20, -30], [-18, -14]], c["light"], 3, up)]
        return out
    if hat == "propeller":
        up = pose.then(dy=-10)
        dome = [[-42, -10], {"anchor": [0, -48], "in": [-42, -38], "out": [26, -50]}, {"anchor": [42, -14], "in": [42, -36], "out": [42, -10]},
                {"anchor": [0, -16], "in": [26, -18], "out": [-24, -14]}]
        out = [shape("Brim", [[[28, -16], [64, -10], [62, -2], [24, -6]]], "#2e8b3a", up)]
        out += [shape("Beanie", [dome], "#d9352a", up)]
        out += clipped(fill([[0, -60], [50, -60], [50, -10], [0, -10]], "#2f6fd6", up), fill([[-18, -60], [0, -60], [0, -10], [-24, -10]], "#f2c230", up),
                       fill([[-60, -60], [-18, -60], [-24, -10], [-60, -10]], "#2e8b3a", up), fill(ellipse(-16, -36, 14, 6), "#ffffff", up))
        out += [brush([[0, -48], [0, -60]], INK, 4, up)]
        blade = 30 * abs(math.cos(spin)) + 4
        out += [shape("Propeller", [ellipse(-blade / 2 - 2, -62, blade / 2, 5)], "#d9352a", up, stroke=4),
                shape("Propeller", [ellipse(blade / 2 + 2, -62, blade / 2, 5)], "#2f6fd6", up, stroke=4),
                shape("Hub", [ellipse(0, -62, 4, 4)], "#f2c230", up, stroke=3)]
        return out
    if hat == "bow":
        h = o["hair"]
        bangs = [[-44, -6], {"anchor": [0, -44], "in": [-42, -34], "out": [24, -48]}, {"anchor": [44, -10], "in": [42, -34], "out": [44, -6]},
                 [36, -22], [30, -18], [24, -26], [14, -20], [6, -28], [-4, -20], [-14, -28], [-24, -16], [-34, -22]]
        out = part("Bangs", [bangs], h, pose, shade=[[-50, -14], [50, -20], [50, 0], [-50, 0]], light=ellipse(-8, -30, 18, 6))
        bow = pose.then(deg=flutter, pivot=(-10, -44))
        out += part("Bow", [[[-10, -44], [-34, -62], [-30, -36]], [[-10, -44], [12, -64], [10, -36]]], shade_set("#ffffff", "#d8d4e6", "#ffffff"), bow,
                    shade=[[-40, -48], [20, -48], [20, -30], [-40, -30]])
        out += [shape("Knot", [ellipse(-10, -44, 6, 6)], "#f06aa0", bow, stroke=4)]
        return out
    if hat == "crop":
        h = o["hair"]
        knots = [{"anchor": [-44, 10], "in": [-44, 10], "out": [-44, 10], "smooth": False}, {"anchor": [-44, -30], "in": [-44, -30], "out": [-44, -40], "smooth": False},
                 {"anchor": [-32, -44], "in": [-44, -44], "out": [-32, -44], "smooth": False}, {"anchor": [32, -44], "in": [32, -44], "out": [44, -44], "smooth": False},
                 {"anchor": [44, -32], "in": [44, -42], "out": [44, -32], "smooth": False}, [44, -24], [32, -28], [24, -20], [12, -26], [2, -20],
                 [-10, -26], [-18, -16], [-18, 0], [-30, 2], [-34, 10]]
        return part("Hair", [knots], h, pose, shade=[[-50, -14], [50, -14], [50, 10], [-50, 10]], light=[[-38, -38], [-6, -38], [-6, -34], [-38, -34]])
    return []


def tail(o, pose, swing):
    if not o.get("tail"):
        return []
    pts = []
    for i in range(22):
        t = i / 21
        a = -0.4 + t * 4.2 + swing * (1 - t) * 0.3
        r = 40 * (1 - t) + 10
        pts.append([118 - 30 * t - r * 0.25 * math.cos(a) - 10 * t, 172 - 46 * t - r * 0.6 * math.sin(a) * t])
    return [brush(pts, INK, 15, pose), brush(pts, o["fur"]["base"], 8, pose), brush(pts[:12], o["fur"]["light"], 3, pose.then(dx=-2, dy=-2))]


def darker(c):
    return shade_set(mix(c["base"], "#000000", 0.12), mix(c["shade"], "#000000", 0.12), mix(c["light"], "#000000", 0.12))


def mix(a, b, t):
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(pa, pb))


# --- a frame ------------------------------------------------------------------------------------

def frame(o, p):
    """Paints one frame from pose values `p`, back to front."""
    lean = p.get("lean", 0.0)
    dy = p.get("body_dy", 0.0)
    world = Pose(lean=lean)
    tp = Pose(TORSO_AT[0], TORSO_AT[1] + dy, deg=p.get("torso_deg", 0.0), pivot=(0, 24), lean=lean, sx=p.get("torso_sx", 1.0), sy=p.get("torso_sy", 1.0))
    hp = Pose(HEAD_AT[0] + p.get("head_dx", 0.0), HEAD_AT[1] + dy + p.get("head_dy", 0.0), deg=p.get("head_deg", 0.0), pivot=(0, 34), lean=lean)
    (bx, by, bd), (fx, fy, fd) = p["boots"]
    (hbx, hby), (hfx, hfy) = p["hands"]
    hips = ((136, 170 + dy), (154, 170 + dy))
    cmds = []
    cmds += tail(o, world.then(dy=dy), p.get("tail", 0.0))
    cmds += hair_back(o, hp.then(deg=p.get("hair", 0.0), pivot=(-20, -10)))
    cmds += hand(o, Pose(hbx, hby + dy, lean=lean), back=True)
    for (x, y, d), back in (((bx, by, bd), True), ((fx, fy, fd), False)):
        # Boots are posed on the ground, not in the leaning body: undo the lean for them, so a
        # planted foot stays flat however far the body leans.
        x, y = Pose._rot(x, y, -math.radians(lean), FEET)
        a = math.radians(d - lean)
        ankle = (x - 2 * math.cos(a) + 4 * math.sin(a), y - 2 * math.sin(a) - 4 * math.cos(a))
        cmds += leg(o, hips[0] if back else hips[1], ankle, world, back=back)
        cmds += boot(o, Pose(x, y, deg=d - lean, lean=lean), back=back)
    cmds += torso(o, tp)
    cmds += head(o, hp, p.get("blink", False))
    cmds += headwear(o, hp, p.get("flutter", 0.0), p.get("spin", 0.0))
    cmds += hand(o, Pose(hfx, hfy + dy, lean=lean), back=False)
    return cmds


# --- animation ----------------------------------------------------------------------------------

def ease(t):
    return 0.5 - 0.5 * math.cos(math.pi * t)


def carry_hands(p):
    """Both fists out in front gripping the block, which the game draws behind the character.

    The near fist sits on the block's side and the far one just behind it, mostly hidden. The block
    does not bob, so the fists take off the body's bob to stay on it (`play.gd`, `CARRIED_*`)."""
    bob = p.get("body_dy", 0.0)
    return ((198, 134 - bob), (206, 140 - bob))


def poses(anim):
    base, carry = anim.split("_")[0], anim.endswith("_carry")
    count = ANIM_SPEC[base][0]
    out = []
    for i in range(count):
        if base == "idle":
            t = 2 * math.pi * i / count
            breath = math.sin(t)
            p = dict(body_dy=2.6 * breath + 1, torso_sy=1 - 0.04 * breath, torso_sx=1 + 0.025 * breath,
                     head_dy=2.4 * math.sin(t - 0.7), blink=i == 5, head_deg=1.5 * math.sin(t - 0.9), flutter=6 * math.sin(t - 1.6),
                     hair=2.5 * math.sin(t - 1.4), tail=math.sin(t), spin=t,
                     boots=((128, 186, 0), (162, 186, 0)),
                     hands=((174, 156 + 1.8 * math.sin(t - 0.5)), (122, 159 + 1.8 * math.sin(t - 0.6))))
            if carry:
                p["hands"] = carry_hands(p)
                p["head_deg"] -= 2
        elif base == "run":
            t = 2 * math.pi * i / count

            def foot(ph):
                # Planted while it slides back under the body, lifted while it swings forward. Flat
                # on the ground mid-stride; heel first as it lands in front (toe up), rolling onto
                # the toe as it pushes off behind (heel up). Positive degrees tip the toe down.
                lift = max(0.0, -math.sin(ph))
                deg = -20 * math.cos(ph) ** 3
                # Keep the lowest corner of the sole (local x -16..16, y 6) on the ground.
                a = math.radians(deg)
                sink = max(sx * math.sin(a) + 6 * math.cos(a) for sx in (-16, 16)) - 6
                return (146 + 40 * math.cos(ph), 186 - 26 * lift ** 0.8 - sink, deg)

            high = abs(math.sin(t))  # highest when the feet pass, lowest at contact
            p = dict(body_dy=-6 - 7 * high, lean=10, torso_sy=0.96 + 0.06 * high, torso_sx=1.03 - 0.04 * high,
                     head_dy=2 * (1 - high), head_deg=-3 + 3 * math.cos(2 * t - 0.8), flutter=-14 - 8 * math.cos(2 * t - 1.0),
                     hair=-8 - 4 * math.cos(2 * t - 1.2), tail=2 * math.cos(t), spin=t * 2,
                     boots=(foot(t + math.pi), foot(t)),
                     hands=((146 + 32 * math.cos(t), 156 - 14 * max(0.0, math.cos(t)) - 4 * abs(math.cos(t))),
                            (146 + 32 * math.cos(t + math.pi), 156 - 14 * max(0.0, math.cos(t + math.pi)) - 4 * abs(math.cos(t)))))
            if carry:
                p["hands"] = carry_hands(p)
                p["lean"] = 6
        elif base == "rise":  # take-off: stretched, arms out and up, legs trailing
            k = ease(i / (count - 1))
            p = dict(body_dy=-1 - 4 * k, torso_sy=1.0 + 0.07 * k, torso_sx=1.02 - 0.05 * k, head_dy=-2, head_deg=-4 + 2 * k, flutter=-18, hair=-12,
                     tail=-1.5, spin=i * 1.3, lean=2,
                     boots=((134 - 10 * k, 194 + 10 * k, 6 + 14 * k), (158 + 4 * k, 192 + 8 * k, 2 + 8 * k)),
                     hands=((108 - 10 * k, 160 - 26 * k), (186 + 8 * k, 158 - 28 * k)))
            if carry:
                p["hands"] = carry_hands(p)
        else:  # fall: arms up, knees up, bracing for the landing
            k = ease(i / (count - 1))
            p = dict(body_dy=-4 + 2 * k, torso_sy=0.98, torso_sx=1.02, head_dy=2 + k, head_deg=3, flutter=16 + 6 * k, hair=10 + 4 * k,
                     tail=1.5, spin=i * 1.3, lean=-2,
                     boots=((124 + 2 * k, 196 - 4 * k, -8), (172 + 2 * k, 192 - 6 * k, -16)),
                     hands=((100, 142 - 14 * k), (196, 140 - 14 * k)))
            if carry:
                p["hands"] = carry_hands(p)
        if base in ("rise", "fall") and not carry:
            # The far hand reaches out ahead and the near one trails, so the body faces where the head does.
            p["hands"] = (p["hands"][1], p["hands"][0])
        out.append(p)
    return out


# --- rendering ----------------------------------------------------------------------------------

def serve(reqs, read_roots=()):
    stdin = "\n".join(json.dumps({"id": i, **r}) for i, r in enumerate(reqs)) + "\n"
    args = [EXE, "serve", "--automation-write-root", HERE]
    for root in (HERE, *read_roots):
        args += ["--automation-read-root", root]
    r = subprocess.run(args, input=stdin, capture_output=True, text=True)
    bad = [l[:300] for l in r.stdout.splitlines() if '"ok":false' in l]
    return len(r.stdout.splitlines()), len(reqs), bad


def commands(cmds):
    """Engine requests for `cmds`. A layer added above a clip group joins it, so every layer that is
    not followed by Create Clipping Mask is unclipped; brushes get a pixel layer of their own."""
    reqs = []
    for i, (c, params) in enumerate(cmds):
        if c == "paint.stroke":
            reqs.append({"method": "engine.execute", "params": {"command": "layer.new.layer", "params": {}}})
            reqs.append({"method": "engine.execute", "params": {"command": "layer.setProps", "params": {"clipped": False}}})
        reqs.append({"method": "engine.execute", "params": {"command": c, "params": params}})
        clips_next = i + 1 < len(cmds) and cmds[i + 1][0] == "layer.createClippingMask"
        if c == "shape.create" and not clips_next:
            reqs.append({"method": "engine.execute", "params": {"command": "layer.setProps", "params": {"clipped": False}}})
    return reqs


def render(name, anim):
    o = OUTFITS[name]
    out_dir = f"{EXPORT}/{name}"
    os.makedirs(out_dir, exist_ok=True)
    reqs = []
    for i, p in enumerate(poses(anim)):
        reqs.append({"method": "doc.new", "params": {"width": 300, "height": 256, "background": "transparent", "name": f"{name}_{anim}_{i:02d}"}})
        reqs += commands(frame(o, p))
        reqs.append({"method": "doc.save", "params": {"path": f"{out_dir}/{anim}_{i:02d}.png"}})
        reqs.append({"method": "doc.close", "params": {}})
    got, sent, bad = serve(reqs)
    print(f"{name:<11} {anim:<11} replies {got}/{sent}", *bad[:3], sep="\n  " if bad else "")
    return not bad and got == sent


def manifest():
    """characters.json: the game manifest's `character` and `characters` entries for these frames."""
    chars = {}
    for name in OUTFITS:
        chars[name] = {}
        for anim in ANIMS:
            count, seconds, loop = ANIM_SPEC[anim.split("_")[0]]
            chars[name][anim] = {"frames": [f"characters/{name}/{anim}_{i:02d}.png" for i in range(count)], "seconds": seconds, "loop": loop}
    data = {"format": 1, "character": {"feet": [145.2, 192.7], "body_height": 160}, "characters": chars}
    with open(f"{EXPORT}/characters.json", "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1)


def sheet(names):
    """One contact sheet per character: a row per animation."""
    for name in names:
        reqs = [{"method": "doc.new", "params": {"width": 10 * 150, "height": len(ANIMS) * 130 + 10, "background": "#a6dcf2", "name": name}}]
        for row, anim in enumerate(ANIMS):
            for i in range(ANIM_SPEC[anim.split("_")[0]][0]):
                reqs.append({"method": "doc.place", "params": {"path": f"{EXPORT}/{name}/{anim}_{i:02d}.png", "center": [75 + 150 * i, 70 + 130 * row], "scale": 50}})
        reqs.append({"method": "doc.save", "params": {"path": f"{EXPORT}/sheet_{name}.png"}})
        got, sent, bad = serve(reqs)
        print(f"sheet {name} replies {got}/{sent}", *bad[:3])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*", default=list(OUTFITS))
    ap.add_argument("--anims", default=",".join(ANIMS))
    ap.add_argument("--sheet", action="store_true", help="contact sheets only")
    ap.add_argument("--jobs", type=int, default=4)
    args = ap.parse_args()
    if not args.sheet:
        jobs = [(n, a) for n in args.names for a in args.anims.split(",")]
        with ThreadPoolExecutor(args.jobs) as pool:
            ok = all(pool.map(lambda j: render(*j), jobs))
        manifest()
        print("all frames painted" if ok else "SOME FRAMES FAILED")
    sheet(args.names)
