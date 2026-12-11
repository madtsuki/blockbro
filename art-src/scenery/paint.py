"""Paint BlockBro's scenery kit with PhotoCraft's headless engine.

Each asset is a list of PhotoCraft engine commands sent to `photocraft-cli serve` over stdio.
The run saves a flat PNG to export/ and the layered .pcraft beside it, for touching up by hand.

    python art-src/scenery/paint.py            # every asset, then the mock
    python art-src/scenery/paint.py tree_pine  # just these
"""
import json
import math
import os
import random
import subprocess
import sys

EXE = os.environ.get("PHOTOCRAFT_CLI", r"C:\Program Files\ArtCraft\PhotoCraft\photocraft-cli.exe")
HERE = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
OUT = HERE + "/export"
SRC = HERE + "/pcraft"
INK = "#1b1b1b"
ASSETS = {}


def asset(fn):
    ASSETS[fn.__name__] = fn
    return fn


def serve(reqs, read_roots=()):
    stdin = "\n".join(json.dumps({"id": i, **r}) for i, r in enumerate(reqs)) + "\n"
    args = [EXE, "serve", "--automation-write-root", HERE]
    for root in (HERE, *read_roots):
        args += ["--automation-read-root", root]
    r = subprocess.run(args, input=stdin, capture_output=True, text=True)
    bad = [l[:400] for l in r.stdout.splitlines() if '"ok":false' in l]
    return r.returncode, len(r.stdout.splitlines()), bad, r.stderr[:400]


def paint(name, w, h, cmds, read_roots=()):
    reqs = [{"method": "doc.new", "params": {"width": w, "height": h, "background": "transparent", "name": name}}]
    reqs += [{"method": c[1:], "params": p} if c.startswith("@") else {"method": "engine.execute", "params": {"command": c, "params": p}}
             for c, p in cmds]
    reqs += [{"method": "doc.save", "params": {"path": f"{OUT}/{name}.png"}},
             {"method": "doc.save", "params": {"path": f"{SRC}/{name}.pcraft"}}]
    code, n, bad, err = serve(reqs, read_roots)
    print(f"{name:<18} exit {code} replies {n}/{len(reqs)}", *bad, err.strip(), sep="\n  " if bad or err.strip() else "")


# --- drawing helpers -------------------------------------------------------------------------

def bumpy(cx, cy, r, n=26, jag=0.08, seed=0, sx=1.0, sy=1.0):
    rnd = random.Random(seed)
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 1 + (jag if i % 2 == 0 else -jag) * rnd.uniform(0.3, 1.2) + 0.06 * math.sin(3 * a + seed) + rnd.uniform(-0.02, 0.02)
        pts.append([round(cx + math.cos(a) * r * k * sx, 1), round(cy + math.sin(a) * r * k * sy, 1)])
    return pts


def shape(name, subpaths, fill, stroke=7, color=INK):
    sp = [{"closed": True, "op": "combine", "knots": k} for k in subpaths]
    return ("shape.create", {"kind": "path", "name": name, "path": {"subpaths": sp}, "fill": fill,
                             "stroke": {"width": stroke, "color": color, "align": "outside", "join": "round"} if stroke else None})


def blob(points, color, hardness=0.95, opacity=1.0):
    return ("paint.stroke", {"points": points + [points[0]], "fill": True, "size": 4, "hardness": hardness,
                             "color": color, "opacity": opacity})


def line(points, color, size, hardness=0.9, opacity=1.0):
    return ("paint.stroke", {"points": points, "size": size, "hardness": hardness, "color": color, "opacity": opacity})


def rect(x, y, w, h):
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]


def clip_layer(mode="Normal", opacity=1.0, neutral=False):
    return ("layer.new.layer", {"clipToPrevious": True, "mode": mode, "opacity": opacity, "fillNeutral": neutral})


def noise(amount=6, seed=7):
    return [clip_layer("Overlay", 0.6, True),
            ("filter.noise.addNoise", {"amount": amount, "distribution": "gaussian", "monochromatic": True, "seed": seed})]


def periodic(x, width, seed, octaves=((2, 1.0), (3, 0.6), (5, 0.35), (9, 0.2), (14, 0.12))):
    """Smooth noise that repeats every `width` pixels, so strips tile left to right."""
    rnd = random.Random(seed)
    return sum(a * math.sin(2 * math.pi * k * x / width + rnd.uniform(0, 6.28)) for k, a in octaves)


def pebbles(spots):
    cmds = []
    for x, y, r in spots:
        cmds.append(blob(bumpy(x, y, r + 3, n=12, jag=0.05, seed=int(x)), INK))
        cmds.append(blob(bumpy(x, y, r, n=12, jag=0.05, seed=int(y)), "#9aa0ab"))
        cmds.append(blob(bumpy(x - r * 0.3, y - r * 0.35, r * 0.4, n=10, jag=0.05, seed=int(r)), "#c3c8d0"))
    return cmds


def foliage(lobes, base, dark, mid, light, shine, flecks=40, seed=42):
    """Clumpy cel-shaded foliage, as in the original game's trees: lobes back to front, lit from top left."""
    sub = [bumpy(x, y, r, seed=i) for i, (x, y, r) in enumerate(lobes)]
    cmds = [shape("Foliage", sub, base), clip_layer()]
    for i, (x, y, r) in enumerate(lobes):
        cmds.append(blob(bumpy(x, y + r * 0.04, r, seed=100 + i), dark))
        cmds.append(blob(bumpy(x - r * 0.04, y - r * 0.1, r * 0.9, seed=200 + i), mid))
        cmds.append(blob(bumpy(x - r * 0.2, y - r * 0.28, r * 0.6, n=16, jag=0.05, seed=300 + i), light))
        cmds.append(blob(bumpy(x - r * 0.34, y - r * 0.42, r * 0.28, n=12, jag=0.04, seed=400 + i), shine))
    rnd = random.Random(seed)
    for _ in range(flecks):
        x, y, r = rnd.choice(lobes)
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(0.2, 0.85) * r
        s = rnd.uniform(4, 9) * max(r, 40) / 100
        cmds.append(blob(bumpy(x + math.cos(a) * d, y + math.sin(a) * d, s, n=8, jag=0.15, seed=rnd.randint(0, 999)),
                         shine if math.sin(a) < 0 else dark))
    return cmds + noise(6)


GRASS = dict(base="#4aa843", band="#5cb848", top="#86d65e", tip="#b4ec86", shade="#2f7f35")
DIRT = dict(base="#8a5a33", dark="#7a4e2c", deep="#6b4226")


def grass_cap(width, y_top, y_tip, y_notch, step=16, x0=0):
    """A grass band's outline: flat top, blade tips along the bottom (period 8 blades, so it tiles)."""
    edge = []
    for k in range(-1, width // step + 2):
        x = x0 + k * step
        jit = [0, 6, -4, 8, 2, -6, 4, 0][k % 8]
        edge.append([x, (y_tip + jit) if k % 2 == 0 else y_notch])
    return edge


def dirt_fill(x0, y0, x1, y1, seed, count=14):
    rnd = random.Random(seed)
    cmds = []
    for _ in range(count):
        x, y, r = rnd.uniform(x0, x1), rnd.uniform(y0, y1), rnd.uniform(18, 34)
        cmds.append(blob(bumpy(x, y, r, n=14, jag=0.1, seed=rnd.randint(0, 999)), DIRT["dark"]))
    return cmds


# --- tiles (256 px = 4x the 64 px grid) ------------------------------------------------------

@asset
def tile_grass_top():
    S = 256
    cmds = [shape("Dirt", [rect(0, 0, S, S)], DIRT["base"], stroke=0), clip_layer()]
    cmds += dirt_fill(30, 90, 226, 230, 3)
    cmds += pebbles([(52, 140, 12), (180, 120, 9), (120, 210, 14), (210, 200, 8), (70, 226, 7), (150, 160, 6)])
    cmds += noise(9)
    edge = grass_cap(S, 6, 70, 50)
    cmds.append(shape("Grass", [[[-16, 6], [S + 16, 6]] + edge[::-1]], GRASS["base"], stroke=6))
    cmds.append(clip_layer())
    cmds.append(blob([[-16, 0], [S + 16, 0]] + [[x, y - 14] for x, y in edge][::-1], GRASS["band"]))
    cmds.append(blob(rect(-16, 0, S + 32, 22), GRASS["top"]))
    for k in range(0, S // 16 + 1, 2):
        cmds.append(line([[k * 16 - 4, 30], [k * 16, 52]], GRASS["shade"], 5))
        cmds.append(line([[k * 16 + 8, 12], [k * 16 + 10, 24]], GRASS["tip"], 4))
    cmds += noise(5)
    paint("tile_grass_top", S, S, cmds)


@asset
def tile_dirt():
    S = 256
    cmds = [shape("Dirt", [rect(0, 0, S, S)], DIRT["base"], stroke=0), clip_layer()]
    cmds += dirt_fill(34, 34, 222, 222, 11, count=18)
    cmds += pebbles([(60, 60, 10), (190, 80, 13), (110, 150, 8), (200, 200, 9), (50, 196, 12), (140, 40, 6)])
    cmds += noise(9, seed=11)
    paint("tile_dirt", S, S, cmds)


@asset
def tile_stone_brick():
    S = 256
    cmds = [shape("Stone", [rect(0, 0, S, S)], "#3b3f49", stroke=0), clip_layer()]
    rnd = random.Random(5)
    for row in range(4):
        y = row * 64
        off = 0 if row % 2 == 0 else -64
        for col in range(-1, 3):
            x = off + col * 128
            g = 5
            tone = rnd.choice(["#8d93a1", "#868c9a", "#959aa7"])
            cmds.append(blob(rect(x + g, y + g, 128 - 2 * g, 64 - 2 * g), tone))
            cmds.append(blob([[x + g, y + 64 - g], [x + 128 - g, y + 64 - g], [x + 128 - g, y + g], [x + 120, y + 52], [x + 12, y + 52]], "#6f7482"))
            cmds.append(line([[x + 14, y + 14], [x + 80, y + 14]], "#b4b9c4", 6))
            if rnd.random() < 0.4:
                cx, cy = x + rnd.uniform(30, 100), y + rnd.uniform(24, 40)
                cmds.append(blob(bumpy(cx, cy, rnd.uniform(4, 7), n=8, jag=0.2, seed=int(cx)), "#6f7482"))
    cmds += noise(10, seed=5)
    paint("tile_stone_brick", S, S, cmds)


@asset
def platform_grass():
    W, H = 768, 300
    top = 24
    under = [[W - 24, 140]]
    rnd = random.Random(8)
    xs = list(range(W - 90, 40, -90))
    for i, x in enumerate(xs):
        under.append([x, 150 + rnd.uniform(20, 120) * math.sin(math.pi * (x / W)) + (i % 2) * 12])
    under.append([24, 140])
    outline = [[40, top], [W - 40, top], {"anchor": [W - 16, top + 40], "in": [W - 16, top + 14], "out": [W - 16, top + 70], "smooth": True}] + under + \
              [{"anchor": [16, top + 40], "in": [16, top + 70], "out": [16, top + 14], "smooth": True}]
    cmds = [shape("Platform", [outline], DIRT["base"]), clip_layer()]
    cmds += dirt_fill(60, 120, W - 60, 240, 8, count=16)
    cmds.append(blob([[0, 210]] + [[x, y + 10] for x, y in under[::-1]] + [[W, 210], [W, H], [0, H]], DIRT["deep"]))
    cmds += pebbles([(150, 150, 12), (420, 170, 10), (600, 140, 13), (300, 210, 8)])
    edge = grass_cap(W, top, 104, 82, x0=0)
    cmds.append(blob([[-16, 0], [W + 16, 0]] + edge[::-1], INK))
    cmds.append(blob([[-16, 0], [W + 16, 0]] + [[x, y - 6] for x, y in edge][::-1], GRASS["base"]))
    cmds.append(blob([[-16, 0], [W + 16, 0]] + [[x, y - 20] for x, y in edge][::-1], GRASS["band"]))
    cmds.append(blob(rect(-16, 0, W + 32, top + 18), GRASS["top"]))
    for k in range(0, W // 16 + 1, 2):
        cmds.append(line([[k * 16 - 4, top + 30], [k * 16, top + 52]], GRASS["shade"], 5))
        cmds.append(line([[k * 16 + 8, top + 8], [k * 16 + 10, top + 20]], GRASS["tip"], 4))
    cmds += noise(7, seed=8)
    paint("platform_grass", W, H, cmds)


# --- objects ---------------------------------------------------------------------------------

@asset
def block_crate():
    S = 256
    cmds = [("shape.create", {"kind": "roundedRect", "name": "Crate", "rect": [10, 10, S - 20, S - 20], "radii": 14,
                              "fill": "#b5773a", "stroke": {"width": 8, "color": INK, "align": "inside"}}), clip_layer()]
    for y in (78, 128, 178):
        cmds.append(line([[10, y], [S - 10, y]], "#7d4c22", 5))
    cmds.append(blob(rect(10, 10, S - 20, 34), "#7d4c22"))
    cmds.append(blob(rect(10, S - 44, S - 20, 34), "#7d4c22"))
    cmds.append(blob(rect(10, 10, 34, S - 20), "#7d4c22"))
    cmds.append(blob(rect(S - 44, 10, 34, S - 20), "#7d4c22"))
    for a, b in (([S - 44, 44], [44, S - 44]), ([44, 44], [S - 44, S - 44])):
        cmds.append(line([a, b], INK, 40, 1))
        cmds.append(line([a, b], "#9a6230", 28, 1))
        cmds.append(line([[a[0] + (6 if a[0] < b[0] else -6), a[1] + 6], [b[0] - (6 if a[0] < b[0] else -6), b[1] - 6]], "#c58a4a", 8, 1))
    for edge in ([[18, 18], [S - 18, 18]], [[18, 18], [18, S - 18]]):
        cmds.append(line(edge, "#d9a160", 6))
    for x, y in ((27, 27), (S - 27, 27), (27, S - 27), (S - 27, S - 27)):
        cmds.append(blob(bumpy(x, y, 7, n=10, jag=0.02), "#3a3f48"))
        cmds.append(blob(bumpy(x - 2, y - 2, 3, n=8, jag=0.02), "#9aa0ab"))
    cmds += noise(10, seed=2)
    paint("block_crate", S, S, cmds)


# The game's level objects, at twice the originals' size, with the same visible boxes doubled, so
# they drop into the game's manifest (`objects`): door 546 x 476 showing [118, 60, 312, 416],
# key 192 x 150 showing [8, 26, 174, 64]. The block is square (256), as the game draws it.
OBJECTS = {"button_up": [0, 0, 256, 64], "button_down": [0, 0, 256, 64], "gate": [0, 0, 256, 256],
           "portal": [8, 16, 240, 480], "powerup_speed": [24, 8, 208, 304], "block": [0, 0, 256, 256], "key": [8, 26, 174, 64], "door_closed": [118, 60, 312, 416], "door_open": [118, 60, 312, 416]}


def door(opened):
    W, H = 546, 476
    x0, y0, x1 = 118, 60, 430
    cmds = [shape("Frame", [rect(x0 + 4, y0 + 4, x1 - x0 - 8, H - y0)], "#8d93a1"), clip_layer()]
    for y in range(y0, H, 52):  # stone courses down the jambs
        off = 0 if (y // 52) % 2 else 14
        cmds.append(line([[x0, y], [x0 + 34, y]], "#5d6270", 4))
        cmds.append(line([[x1 - 34, y], [x1, y]], "#5d6270", 4))
        cmds.append(line([[x0 + 10 + off, y + 4], [x0 + 10 + off, y + 48]], "#5d6270", 3))
        cmds.append(line([[x1 - 12 - off, y + 4], [x1 - 12 - off, y + 48]], "#5d6270", 3))
    cmds.append(blob(rect(x0, y0, x1 - x0, 30), "#b4b9c4"))
    cmds.append(line([[x0 + 10, y0 + 10], [x1 - 10, y0 + 10]], "#d3d7de", 5))
    cmds += noise(8, seed=21)
    ix0, iy0, ix1 = x0 + 36, y0 + 34, x1 - 36
    if not opened:
        cmds += [shape("Door", [rect(ix0, iy0, ix1 - ix0, H - iy0 + 10)], "#a8662f"), clip_layer()]
        for x in range(ix0 + 60, ix1, 60):
            cmds.append(line([[x, iy0], [x, H]], "#6e3f1a", 5))
        cmds.append(blob(rect(ix1 - 40, iy0, 40, H - iy0), "#8a5226"))
        cmds.append(blob(rect(ix0, iy0, 18, H - iy0), "#c78445"))
        for y in (iy0 + 60, H - 90):
            cmds.append(line([[ix0, y], [ix1, y]], INK, 22, 1))
            cmds.append(line([[ix0, y], [ix1, y]], "#4a4f5a", 14, 1))
            for x in (ix0 + 24, ix1 - 24):
                cmds.append(blob(bumpy(x, y, 4, n=8, jag=0.02), "#b4b9c4"))
        cmds += noise(10, seed=22)
        cmds.append(("layer.new.layer", {}))
        cmds.append(blob(bumpy(ix1 - 46, 300, 17, n=16, jag=0.02), INK))
        cmds.append(blob(bumpy(ix1 - 46, 300, 12, n=16, jag=0.02), "#f2c230"))
        cmds.append(blob(bumpy(ix1 - 50, 296, 4, n=10, jag=0.02), "#fff1a8"))
    else:
        cmds += [("shape.create", {"kind": "path", "name": "Doorway", "path": {"subpaths": [{"closed": True, "knots": rect(ix0, iy0, ix1 - ix0, H - iy0 + 10)}]},
                                   "fill": {"gradient": {"stops": [[0, "#4a3550"], [1, "#141220"]], "angle": 90, "style": "linear"}},
                                   "stroke": {"width": 7, "color": INK, "align": "outside", "join": "round"}}), clip_layer()]
        cmds.append(("paint.stroke", {"points": [[(ix0 + ix1) / 2 + 20, H - 20]], "size": 260, "hardness": 0.0, "color": "#ffcf6a", "opacity": 0.55}))
        cmds.append(("paint.stroke", {"points": [[(ix0 + ix1) / 2 + 20, H - 10]], "size": 120, "hardness": 0.0, "color": "#fff0b8", "opacity": 0.6}))
        cmds.append(blob(rect(ix0, iy0, ix1 - ix0, 26), "#0e0c16"))
        cmds += noise(6, seed=23)
        cmds += [shape("Open door", [[[ix0, iy0], [ix0 + 44, iy0 + 22], [ix0 + 44, H + 10], [ix0, H + 10]]], "#8a5226"), clip_layer(),
                 blob([[ix0 + 30, iy0], [ix0 + 50, iy0], [ix0 + 50, H], [ix0 + 30, H]], "#6e3f1a")]
    return W, H, cmds


@asset
def door_closed():
    paint("door_closed", *door(False))


@asset
def door_open():
    paint("door_open", *door(True))


@asset
def key():
    W, H = 192, 150
    cmds = [shape("Key", [bumpy(48, 58, 30, n=28, jag=0.0),
                          [[72, 48], [178, 48], [178, 68], [164, 68], [164, 88], [146, 88], [146, 68], [132, 68], [132, 82], [116, 82], [116, 68], [72, 68]]],
                  "#f2c230"), clip_layer(),
            blob([[0, 64], [192, 64], [192, 150], [0, 150]], "#c9971c"),
            blob(bumpy(40, 48, 14, n=16, jag=0.02), "#fff1a8"), line([[84, 54], [170, 54]], "#fff1a8", 5)]
    cmds += noise(6, seed=31)
    cmds += [("layer.new.layer", {}), blob(bumpy(48, 58, 13, n=20, jag=0.0), INK), blob(bumpy(48, 58, 8, n=16, jag=0.0), "#c9971c")]
    paint("key", W, H, cmds)


@asset
def block():
    W, H = 256, 256
    cmds = [("shape.create", {"kind": "roundedRect", "name": "Block", "rect": [8, 8, W - 16, H - 16], "radii": 14,
                              "fill": "#b5773a", "stroke": {"width": 8, "color": INK, "align": "inside"}}), clip_layer()]
    for y in (96, 128, 160):
        cmds.append(blob(rect(8, y - 2, W - 16, 5), "#7d4c22"))
    a, b = [40, H - 40], [W - 40, 40]  # the brace, corner to corner of the opening
    cmds += [line([a, b], INK, 32, 1), line([a, b], "#9a6230", 22, 1), line([[a[0] + 4, a[1] - 7], [b[0] - 8, b[1] - 2]], "#c58a4a", 5, 1)]
    for r in (rect(8, 8, W - 16, 36), rect(8, H - 44, W - 16, 36), rect(8, 8, 36, H - 16), rect(W - 44, 8, 36, H - 16)):
        cmds.append(blob(r, INK))
    for r in (rect(8, 8, W - 16, 30), rect(8, H - 38, W - 16, 30), rect(8, 8, 30, H - 16), rect(W - 38, 8, 30, H - 16)):
        cmds.append(blob(r, "#8a5428"))
    cmds.append(line([[16, 16], [W - 16, 16]], "#d9a160", 6))
    cmds.append(line([[16, 16], [16, H - 16]], "#d9a160", 6))
    for x, y in ((24, 24), (W - 24, 24), (24, H - 24), (W - 24, H - 24)):
        cmds.append(blob(bumpy(x, y, 7, n=10, jag=0.02), "#3a3f48"))
        cmds.append(blob(bumpy(x - 2, y - 2, 3, n=8, jag=0.02), "#9aa0ab"))
    cmds += noise(10, seed=2)
    paint("block", W, H, cmds)
    with open(f"{OUT}/objects.json", "w", encoding="utf-8") as f:
        json.dump({name: {"texture": f"objects/{name}.png", "visible": box} for name, box in OBJECTS.items()}, f, indent=1)


# --- nature ----------------------------------------------------------------------------------

@asset
def tree_round():
    trunk = [[226, 706], [262, 688], [278, 640], [282, 560], [270, 500], [225, 455], [196, 440], [210, 422],
             [250, 444], [280, 468], [290, 420], [284, 360], [320, 360], [318, 430], [330, 468], [370, 428],
             [394, 418], [404, 436], [362, 480], [340, 540], [336, 620], [348, 680], [384, 706]]
    cmds = [shape("Trunk", [trunk], "#8b5a2b"), clip_layer()]
    cmds.append(blob([[312, 700], [322, 620], [326, 540], [350, 470], [410, 420], [410, 460], [356, 560], [360, 700]], "#5e3a1c"))
    cmds.append(blob([[250, 700], [268, 640], [272, 560], [262, 505], [280, 520], [286, 600], [278, 700]], "#a8703f"))
    for x, y0, y1 in [(296, 520, 660), (306, 420, 500), (290, 600, 690), (318, 470, 560)]:
        cmds.append(line([[x, y0], [x + 4, (y0 + y1) / 2], [x - 2, y1]], "#4a2c14", 5))
    cmds += noise(8)
    lobes = [(300, 104, 88), (212, 160, 90), (388, 152, 94), (300, 214, 132), (172, 280, 98), (430, 276, 102),
             (110, 342, 62), (492, 348, 60), (238, 342, 80), (364, 342, 82)]
    cmds += foliage(lobes, "#2f7f35", "#276b2f", "#3f9a3a", "#58b545", "#86d65e")
    paint("tree_round", 600, 720, cmds)


@asset
def tree_pine():
    W, H, cx = 440, 760, 220
    cmds = [shape("Trunk", [[[196, 756], [204, 640], [236, 640], [244, 756]]], "#8b5a2b"), clip_layer(),
            blob([[222, 756], [226, 640], [240, 640], [244, 756]], "#5e3a1c"), line([[212, 660], [210, 740]], "#4a2c14", 4)] + noise(8)
    tiers = [(30, 250, 120), (150, 420, 170), (280, 600, 205), (420, 680, 215)][:3]
    tiers = [(20, 260, 115), (150, 450, 165), (290, 660, 205)]
    sub, shade = [], []
    for i, (top, base, hw) in enumerate(tiers):
        pts = [[cx, top]]
        pts += [[cx + hw * 0.55, top + (base - top) * 0.55], [cx + hw * 0.5, top + (base - top) * 0.6], [cx + hw, base - 10]]
        n = 7
        for j in range(1, n + 1):
            x = cx + hw - 2 * hw * j / n
            pts.append([x + hw / n, base + (16 if j % 2 else 6)])
            pts.append([x, base - 4])
        pts += [[cx - hw * 0.5, top + (base - top) * 0.6], [cx - hw * 0.55, top + (base - top) * 0.55]]
        sub.append(pts)
        shade.append((top, base, hw))
    cmds += [shape("Needles", sub, "#2f7d4f"), clip_layer()]
    for top, base, hw in shade:
        cmds.append(blob([[cx, top], [cx + hw, base - 10], [cx + hw, base + 30], [cx + 10, base + 30]], "#24653f"))
        cmds.append(blob([[cx - 6, top + 30], [cx - hw * 0.62, base - 24], [cx - hw * 0.2, base - 30]], "#3f9a62"))
        cmds.append(blob([[cx - 8, top + 50], [cx - hw * 0.36, base - 60], [cx - hw * 0.16, base - 70]], "#5fbf82"))
        cmds.append(blob([[cx - hw, base - 10], [cx + hw, base - 10], [cx + hw, base + 30], [cx - hw, base + 30]], "#1f5636", opacity=0.6))
    rnd = random.Random(4)
    for _ in range(36):
        top, base, hw = rnd.choice(shade)
        t = rnd.uniform(0.3, 0.9)
        y = top + (base - top) * t
        x = cx + rnd.uniform(-0.8, 0.8) * hw * t
        cmds.append(line([[x, y], [x + (6 if x > cx else -6), y + 12]], "#7fd39c" if x < cx else "#1f5636", 4))
    cmds += noise(6, seed=4)
    paint("tree_pine", W, H, cmds)


@asset
def bush():
    lobes = [(110, 140, 62), (190, 104, 78), (275, 132, 66), (160, 160, 50), (240, 166, 52)]
    cmds = foliage(lobes, "#2f7f35", "#276b2f", "#3f9a3a", "#58b545", "#86d65e", flecks=18, seed=9)
    paint("bush", 380, 230, cmds)


@asset
def rock():
    outline = [[24, 186], [40, 92], [96, 40], [170, 30], [226, 70], [262, 130], [266, 186]]
    cmds = [shape("Rock", [outline], "#9aa0ab"), clip_layer(),
            blob([[170, 30], [226, 70], [262, 130], [266, 186], [150, 186], [176, 110]], "#7c828e"),
            blob([[40, 92], [96, 40], [170, 30], [150, 70], [80, 98]], "#c3c8d0"),
            blob([[24, 186], [266, 186], [266, 200], [24, 200], [60, 160], [200, 170]], "#646a76", opacity=0.8),
            line([[176, 110], [150, 186]], INK, 4), line([[80, 98], [150, 70], [176, 110]], "#646a76", 4)]
    cmds.append(blob([[52, 84], [96, 44], [168, 34], [200, 50], [180, 62], [150, 56], [120, 70], [90, 74], [70, 92]], "#5cb848"))
    cmds.append(blob([[70, 74], [100, 50], [150, 42], [120, 56], [90, 64]], "#86d65e"))
    cmds += noise(10, seed=6)
    paint("rock", 290, 210, cmds)


@asset
def cloud():
    lobes = [(140, 170, 80), (250, 120, 104), (370, 140, 92), (470, 180, 70), (300, 196, 74), (200, 204, 60), (420, 206, 56)]
    sub = [bumpy(x, y, r, n=30, jag=0.02, seed=i) for i, (x, y, r) in enumerate(lobes)]
    cmds = [shape("Cloud", sub, "#ffffff", stroke=6, color="#9cc9df"), clip_layer()]
    cmds.append(blob(rect(0, 200, 600, 100), "#e3f2fa"))
    for i, (x, y, r) in enumerate(lobes):
        cmds.append(blob(bumpy(x + r * 0.1, y + r * 0.6, r * 0.7, n=20, jag=0.02, seed=50 + i), "#d4eaf6"))
    paint("cloud", 600, 290, cmds)


# --- sky and parallax backdrop (1280 wide at 1x, tile left to right) ---------------------------

@asset
def sky():
    paint("sky", 1280, 720, [("shape.create", {"kind": "rect", "rect": [0, 0, 1280, 720], "name": "Sky",
                                               "fill": {"gradient": {"stops": [[0, "#6fc0ec"], [1, "#d3f0fb"]], "angle": -90, "style": "linear"}}})])


def strip(width, base, amp, seed, step, jag):
    n = max(2, round(width / step / 2) * 2)
    pts = [[0, 999]]
    for i in range(n + 1):
        x = width * i / n
        pts.append([round(x, 1), round(base + amp * periodic(x, width, seed) + (jag if i % 2 else -jag), 1)])
    pts.append([width, 999])
    return pts


@asset
def backdrop_far():
    W, H = 1280, 420
    hills = strip(W, 200, 36, 1, 40, 0)
    cmds = [shape("Hills", [hills], "#8fcfae", stroke=0), clip_layer()]
    cmds.append(blob([[x, y + 30] for x, y in hills], "#82c3a2"))
    cmds.append(blob([[x, y + 90] for x, y in strip(W, 200, 30, 2, 40, 0)], "#76b897"))
    paint("backdrop_far", W, H, cmds)


@asset
def backdrop_forest():
    W, H = 1280, 420
    back = strip(W, 170, 28, 3, 14, 7)
    front = strip(W, 230, 22, 4, 12, 6)
    rnd = random.Random(12)
    crowns = []
    for x in range(120, W - 120, 210):
        x += rnd.randint(-40, 40)
        base_y = 160 + 28 * periodic(x, W, 3)
        crowns += [bumpy(x, base_y - 56, 70, n=30, jag=0.05, seed=x), bumpy(x - 56, base_y - 10, 52, n=26, jag=0.05, seed=x + 1),
                   bumpy(x + 58, base_y - 14, 54, n=26, jag=0.05, seed=x + 2), bumpy(x, base_y + 10, 60, n=26, jag=0.05, seed=x + 3)]
    cmds = [shape("Forest back", [back] + crowns, "#3d8466", stroke=0), clip_layer()]
    for c in crowns[::4]:
        cx = sum(p[0] for p in c) / len(c)
        cy = sum(p[1] for p in c) / len(c)
        cmds.append(blob(bumpy(cx - 18, cy - 22, 34, n=22, jag=0.05, seed=int(cx)), "#4a9576"))
    cmds.append(("layer.new.layer", {"name": "Forest front"}))
    cmds.append(shape("Forest front", [front], "#2f6e55", stroke=0))
    paint("backdrop_forest", W, H, cmds)


@asset
def backdrop_near():
    W, H = 1280, 220
    near = strip(W, 70, 16, 5, 10, 5)
    paint("backdrop_near", W, H, [shape("Treeline", [near], "#24584a", stroke=0), clip_layer(),
                                  blob([[x, y + 8] for x, y in near], "#1f4d41")])


# --- level mock: the kit at game scale (64 px tiles) ------------------------------------------

@asset
def mock_level():
    priv = os.path.abspath(os.path.join(HERE, "..", "..", "apps", "blockbro", "assets", "private")).replace("\\", "/")
    cmds = []

    def place(path, x, y, scale):
        cmds.append(("@doc.place", {"path": path, "center": [x, y], "scale": scale}))

    place(f"{OUT}/sky.png", 640, 360, 100)
    place(f"{OUT}/cloud.png", 220, 110, 45)
    place(f"{OUT}/cloud.png", 930, 80, 60)
    place(f"{OUT}/cloud.png", 620, 190, 30)
    place(f"{OUT}/backdrop_far.png", 640, 510, 100)
    place(f"{OUT}/backdrop_forest.png", 640, 540, 100)
    place(f"{OUT}/backdrop_near.png", 640, 600, 100)
    place(f"{OUT}/tree_round.png", 150, 455, 40)
    place(f"{OUT}/tree_pine.png", 1170, 445, 40)
    place(f"{OUT}/bush.png", 330, 568, 40)
    place(f"{OUT}/platform_grass.png", 500, 430, 25)
    place(f"{OUT}/platform_grass.png", 860, 320, 25)
    for i in range(20):
        place(f"{OUT}/tile_grass_top.png", 32 + 64 * i, 624, 25)
        place(f"{OUT}/tile_dirt.png", 32 + 64 * i, 688, 25)
    place(f"{OUT}/rock.png", 760, 566, 28)
    place(f"{OUT}/block_crate.png", 590, 560, 25)
    place(f"{OUT}/block_crate.png", 500, 371, 25)
    if os.path.isdir(priv):  # the game's own character, key and door, for scale only
        place(f"{priv}/objects/door_closed.png", 1010, 530, 60)
        place(f"{priv}/objects/key.png", 860, 270, 50)
        place(f"{priv}/characters/blockbro/idle_00.png", 680, 545, 50)
    paint("mock_level", 1280, 720, cmds, read_roots=(priv,))

# --- the other level objects: button, gate, portal (tinted by the game), speed power-up ----------


def oval(cx, cy, rx, ry, n=48):
    return [[round(cx + rx * math.cos(2 * math.pi * i / n), 1), round(cy + ry * math.sin(2 * math.pi * i / n), 1)] for i in range(n)]


def _rounded(name, x, y, w, h, r, fill, stroke=7):
    return ("shape.create", {"kind": "roundedRect", "name": name, "rect": [x, y, w, h], "radii": r, "fill": fill,
                             "stroke": {"width": stroke, "color": INK, "align": "outside", "join": "round"}})


def button(pressed):
    W, H = 256, 64
    cap_top = 34 if pressed else 8
    cmds = [_rounded("Cap", 44, cap_top, 168, 46 - cap_top + 8, 10, "#e04848"), clip_layer(),
            blob(rect(44, cap_top, 168, 7), "#f27a6e"), blob(rect(150, cap_top, 62, 60), "#b8333a")]
    cmds += [_rounded("Base", 8, 44, 240, 16, 6, "#8d93a1"), clip_layer(),
             blob(rect(8, 44, 240, 4), "#c3c8d1"), blob(rect(8, 54, 240, 8), "#5d6270")]
    for x in (24, 232):
        cmds += [("layer.new.layer", {}), blob(bumpy(x, 52, 4, n=8, jag=0.02), "#3a3f48")]
    paint("button_down" if pressed else "button_up", W, H, cmds)


@asset
def button_up():
    button(False)


@asset
def button_down():
    button(True)


@asset
def gate():
    """An iron grate that tiles both ways; the game repeats it over the gate and outlines it."""
    W = H = 256
    cmds = [shape("Panel", [rect(0, 0, W, H)], "#3d424c", stroke=0), clip_layer(),
            blob(rect(0, 0, W, 10), "#2c3038"), blob(rect(0, H - 10, W, 10), "#4a505b")]
    for x in (32, 96, 160, 224):
        cmds += [blob(rect(x - 17, 0, 34, H), INK), blob(rect(x - 12, 0, 24, H), "#8d93a1"),
                 blob(rect(x - 12, 0, 7, H), "#c3c8d1"), blob(rect(x + 5, 0, 7, H), "#6a707c")]
    cmds += [blob(rect(0, 111, W, 34), INK), blob(rect(0, 116, W, 24), "#7b818d"), blob(rect(0, 116, W, 6), "#a9afba")]
    for x in (32, 96, 160, 224):
        cmds += [blob(bumpy(x, 128, 8, n=10, jag=0.02), INK), blob(bumpy(x, 128, 5, n=10, jag=0.02), "#c3c8d1")]
    cmds += noise(8, seed=51)
    paint("gate", W, H, cmds)


@asset
def portal():
    """A swirl in white and greys, so the game can tint it each portal pair's colour."""
    W, H = 256, 512
    cx, cy = 128, 256
    cmds = [shape("Portal", [oval(cx, cy, 112, 240)], "#f2f2f2"), clip_layer(),
            blob(oval(cx, cy + 14, 90, 200), "#c9c9c9"),
            blob(oval(cx, cy + 26, 66, 152), "#9c9c9c"),
            blob(oval(cx, cy + 36, 40, 96), "#6e6e6e")]
    for k in range(5):  # swirl arms
        a0 = k * 2 * math.pi / 5
        pts = [[cx + math.cos(a0 + t * 2.4) * (20 + 80 * t), cy + 30 + math.sin(a0 + t * 2.4) * (20 + 80 * t) * 2.1] for t in [i / 10 for i in range(11)]]
        cmds.append(line(pts, "#ffffff", 9, 0.6, 0.7))
    for x, y, r in ((96, 120, 7), (170, 190, 5), (110, 330, 6), (160, 420, 4), (140, 80, 4)):
        cmds.append(blob(bumpy(x, y, r, n=8, jag=0.3), "#ffffff"))
    paint("portal", W, H, cmds)


@asset
def powerup_speed():
    """The speed power-up: a lollipop."""
    W, H = 256, 320
    cmds = [_rounded("Stick", 116, 180, 24, 126, 8, "#f4f1e8"), clip_layer(), blob(rect(130, 180, 10, 130), "#cfc8b6")]
    cmds += [shape("Candy", [oval(128, 112, 96, 96)], "#ff6fb5"), clip_layer()]
    pts = [[128 + math.cos(t * 0.5) * t * 4.6, 112 + math.sin(t * 0.5) * t * 4.6] for t in range(0, 21)]
    cmds += [line(pts, "#ffffff", 16, 0.9), blob(oval(150, 146, 62, 56), "#d9488f", 0.4, 0.45),
             blob(oval(92, 70, 20, 12), "#ffd1e8")]
    cmds += noise(6, seed=61)
    paint("powerup_speed", W, H, cmds)


# --- skies: one picture behind each kind of level (the level's `background`) --------------------


def _composite(name, layers):
    cmds = [("@doc.place", {"path": f"{OUT}/{f}.png", "center": [x, y], "scale": sc}) for f, x, y, sc in layers]
    paint(name, 1280, 720, cmds)


@asset
def sky_forest():
    _composite("sky_forest", [("sky", 640, 360, 100), ("cloud", 230, 120, 45), ("cloud", 940, 90, 60), ("cloud", 610, 210, 30),
                              ("backdrop_far", 640, 500, 100), ("backdrop_forest", 640, 560, 100), ("backdrop_near", 640, 640, 100)])


@asset
def sky_mountains():
    _composite("sky_mountains", [("sky", 640, 360, 100), ("cloud", 300, 150, 50), ("cloud", 1000, 110, 40),
                                 ("backdrop_far", 640, 470, 100), ("backdrop_far", 400, 560, 100)])


@asset
def sky_cave():
    W, H = 1280, 720
    rnd = random.Random(7)
    cmds = [("shape.create", {"kind": "path", "name": "Cave", "path": {"subpaths": [{"closed": True, "knots": rect(0, 0, W, H)}]},
                              "fill": {"gradient": {"stops": [[0, "#1c1726"], [0.6, "#2e2640"], [1, "#3b3152"]], "angle": 90, "style": "linear"}}}),
            clip_layer()]
    for depth, colour, scale in ((0, "#3a3152", 1.0), (1, "#251e33", 1.4)):
        x = -40
        while x < W + 60:
            w = rnd.uniform(60, 130) * scale
            length = rnd.uniform(70, 210) * scale
            tip = x + w / 2 + rnd.uniform(-12, 12)
            cmds.append(blob([[x, -4], [x + w, -4], [tip + 6, length - 10], [tip, length], [tip - 6, length - 10]], colour))
            x += w + rnd.uniform(10, 120) * scale
        x = -60
        while x < W + 60:
            w = rnd.uniform(90, 200) * scale
            height = rnd.uniform(60, 170) * scale
            tip = x + w / 2 + rnd.uniform(-20, 20)
            cmds.append(blob([[x, H + 4], [tip - 10, H - height + 12], [tip, H - height], [tip + 10, H - height + 12], [x + w, H + 4]], colour))
            x += w + rnd.uniform(0, 90) * scale
    for cx, cy in ((180, 560), (520, 620), (900, 590), (1150, 640), (700, 140)):
        cmds.append(("paint.stroke", {"points": [[cx, cy]], "size": 220, "hardness": 0.0, "color": "#5fd6e8", "opacity": 0.22}))
        for k in range(3):
            a = rnd.uniform(-0.5, 0.5)
            l = rnd.uniform(22, 44)
            cmds.append(blob([[cx - 9 + 14 * k, cy + 8], [cx - 4 + 14 * k + l * math.sin(a), cy - l], [cx + 3 + 14 * k, cy + 8]], "#8ff0ff"))
    cmds += noise(6, seed=41)
    paint("sky_cave", W, H, cmds)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(SRC, exist_ok=True)
    for name in sys.argv[1:] or list(ASSETS):
        ASSETS[name]()
