"""Builds the game's open art pack, apps/blockbro/assets/art/, from the painted art in art-src.

    python art-src/pack.py

Copies the characters, level objects, tiles, props and skies, writes the pack's manifest.json
(the same format 1 as the private pack, docs/PRIVATE_ASSETS.md) and dresses every level in
apps/blockbro/levels/ with the kit: one levels/<id>.json each, in the LevelArt format the Unity
converter writes (tools/unity-level-converter). Run scenery/paint.py and characters/rig.py first.
The dressing is worked out from the level's tiles alone, so a changed level only needs this run
again. Nothing here is random from run to run: the same level gives the same file.
"""
import json
import os
import shutil
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, "..", "apps", "blockbro")
PACK = os.path.join(GAME, "assets", "art")
SCENERY = os.path.join(HERE, "scenery", "export")
CHARACTERS = os.path.join(HERE, "characters", "export")

TILE = 32
SKINS = ["blockbro", "capbro", "lumberjack", "monkey", "violet", "stevo"]
OBJECTS = ["block", "key", "door_closed", "door_open", "button_up", "button_down", "gate", "portal", "powerup_speed"]
# The kit's pictures, as `textures` ids, and their size in pixels.
KIT = {
    "tile_grass_top": (256, 256),
    "tile_dirt": (256, 256),
    "tile_stone_brick": (256, 256),
    "tree_round": (600, 720),
    "tree_pine": (440, 760),
    "bush": (380, 230),
    "rock": (290, 210),
}
SKIES = {"forest": "sky_forest", "cave": "sky_cave", "mountains": "sky_mountains"}
INK = "ink"  # a small square of outline colour, stretched into the terrain's edges
EDGE = 3  # how thick the terrain's outline is, in level pixels

# How each kind of level dresses its terrain: the surface tile, the tile under it, and the tints.
THEMES = {
    "forest": {"top": "tile_grass_top", "fill": "tile_dirt", "deep": [0.8, 0.76, 0.74, 1], "props": True},
    "mountains": {"top": "tile_grass_top", "fill": "tile_dirt", "deep": [0.8, 0.76, 0.74, 1], "props": True},
    "cave": {"top": "tile_stone_brick", "fill": "tile_stone_brick", "tint": [0.7, 0.68, 0.84, 1],
             "deep": [0.5, 0.48, 0.62, 1], "props": False},
}
# Props stood on the grass: picture, scale, and how many free tiles they need above and to each side.
PROPS = {
    "tree_round": (0.13, 3, 1),
    "tree_pine": (0.13, 3, 1),
    "bush": (0.13, 1, 0),
    "rock": (0.12, 1, 0),
}


def ink_png(path):
    """Writes a 4 x 4 PNG of the outline colour (#1b1b1b), without an imaging library."""
    raw = b"".join(b"\x00" + bytes([0x1B, 0x1B, 0x1B, 0xFF]) * 4 for _ in range(4))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 4, 4, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def mix(*numbers):
    """A small, stable hash of some integers (Python's own hash of a string changes per run)."""
    h = 2166136261
    for n in numbers:
        h = ((h ^ (n & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    return h


def dress(level_id, level, theme_name):
    theme = THEMES[theme_name]
    rows = level["rows"]
    height, width = len(rows), len(rows[0])

    def solid(r, c):
        if c < 0 or c >= width or r >= height:
            return True  # the level's sides and bottom are walls
        if r < 0:
            return False  # open sky above the top row
        return rows[r][c] == "#"

    sprites = [f"kit:{name}" for name in KIT] + [f"kit:{INK}"]
    index = {key.split(":")[1]: i for i, key in enumerate(sprites)}
    scale = TILE / 256

    def tile(name, r, c):
        return [index[name], scale, 0, 0, scale, c * TILE, r * TILE]

    # How far each solid tile is from open air, up to 3: the deep ones are drawn darker.
    depth = {}
    for r in range(height):
        for c in range(width):
            if solid(r, c):
                near = [solid(r + dr, c + dc) for dr in (-1, 0, 1) for dc in (-1, 0, 1)]
                depth[r, c] = 1 if not all(near) else 3
    for r, c in [k for k, d in depth.items() if d == 3]:
        if any(depth.get((r + dr, c + dc), 3) == 1 for dr in (-2, -1, 0, 1, 2) for dc in (-2, -1, 0, 1, 2)):
            depth[r, c] = 2

    shallow, deep, edges = [], [], []
    for (r, c), d in sorted(depth.items()):
        top = not solid(r - 1, c)
        name = theme["top"] if top else theme["fill"]
        (deep if d == 3 else shallow).append(tile(name, r, c))
        x, y = c * TILE, r * TILE
        if not solid(r, c - 1):
            edges.append([index[INK], EDGE / 4, 0, 0, (TILE + EDGE) / 4, x - EDGE + 1, y])
        if not solid(r, c + 1):
            edges.append([index[INK], EDGE / 4, 0, 0, (TILE + EDGE) / 4, x + TILE - 1, y])
        if not solid(r + 1, c):
            edges.append([index[INK], (TILE + 2 * EDGE - 2) / 4, 0, 0, EDGE / 4, x - EDGE + 1, y + TILE - 1])

    props = []
    if theme["props"]:
        busy = [e["at"][0] for e in level.get("doors", [])]
        busy += [k["at"][0] for k in level.get("keys", [])] + [b[0] for b in level.get("blocks", [])]
        if "spawn" in level:
            busy.append(level["spawn"][0])
        last = -99
        for r in range(height):
            for c in range(width):
                if not solid(r, c) or solid(r - 1, c) or c - last < 3:
                    continue
                roll = mix(c, r, len(level_id), sum(map(ord, level_id))) % 100
                name = "tree_round" if roll < 14 else "tree_pine" if roll < 24 else "bush" if roll < 42 else "rock" if roll < 50 else None
                if name is None:
                    continue
                size, up, side = PROPS[name]
                clear = all(not solid(r - dr, c + dc) and solid(r, c + dc) for dr in range(1, up + 1) for dc in range(-side, side + 1))
                if not clear or any(abs(x - (c * TILE + TILE / 2)) < TILE * 2 for x in busy):
                    continue
                w, h = KIT[name]
                flip = -1 if mix(c, r, 7) % 2 else 1
                left = c * TILE + TILE / 2 - flip * w * size / 2
                props.append([index[name], size * flip, 0, 0, size, left, r * TILE + 6 - h * size])
                last = c
            last = -99

    # Props sit a little back from the play: slightly faded toward the sky.
    layers = [{"front": False, "pieces": props, "colour": [0.86, 0.92, 0.9, 1]}]
    shallow_layer = {"front": False, "pieces": shallow}
    deep_layer = {"front": False, "pieces": deep, "colour": theme["deep"]}
    if "tint" in theme:
        shallow_layer["colour"] = theme["tint"]
    layers += [shallow_layer, deep_layer, {"front": False, "pieces": edges}]
    return {"format": 1, "sky": SKIES[theme_name], "sprites": sprites, "layers": [l for l in layers if l["pieces"]]}


def main():
    # The character frames live only in the pack (git ignores rig.py's copies): they are replaced
    # when rig.py has rendered them here, and kept as they are otherwise.
    rendered = all(os.path.isdir(os.path.join(CHARACTERS, skin)) for skin in SKINS)
    if os.path.isdir(PACK):
        for entry in os.listdir(PACK):
            if entry != "LICENSE.md" and (rendered or entry != "characters"):
                path = os.path.join(PACK, entry)
                shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    os.makedirs(PACK, exist_ok=True)

    manifest = json.load(open(os.path.join(CHARACTERS, "characters.json"), encoding="utf-8"))
    if rendered:
        for skin in SKINS:
            shutil.copytree(os.path.join(CHARACTERS, skin), os.path.join(PACK, "characters", skin))
    manifest["characters"] = {skin: manifest["characters"][skin] for skin in SKINS}

    os.makedirs(os.path.join(PACK, "objects"))
    for name in OBJECTS:
        shutil.copy(os.path.join(SCENERY, f"{name}.png"), os.path.join(PACK, "objects"))
    manifest["objects"] = json.load(open(os.path.join(SCENERY, "objects.json"), encoding="utf-8"))

    os.makedirs(os.path.join(PACK, "kit"))
    textures = {}
    for name in [*KIT, *SKIES.values()]:
        shutil.copy(os.path.join(SCENERY, f"{name}.png"), os.path.join(PACK, "kit"))
        textures[name] = f"kit/{name}.png"
    ink_png(os.path.join(PACK, "kit", f"{INK}.png"))
    textures[INK] = f"kit/{INK}.png"
    sprites = {f"kit:{name}": {"texture": name, "rect": [0, 0, *KIT[name]]} for name in KIT}
    sprites[f"kit:{INK}"] = {"texture": INK, "rect": [0, 0, 4, 4]}

    os.makedirs(os.path.join(PACK, "levels"))
    levels = sorted(f[:-5] for f in os.listdir(os.path.join(GAME, "levels")) if f.endswith(".json"))
    for level_id in levels:
        level = json.load(open(os.path.join(GAME, "levels", f"{level_id}.json"), encoding="utf-8"))
        theme = level.get("background", "forest")
        art = dress(level_id, level, theme if theme in THEMES else "forest")
        with open(os.path.join(PACK, "levels", f"{level_id}.json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump(art, f, separators=(",", ":"))
            f.write("\n")

    manifest.update({"format": 1, "textures": textures, "sprites": "sprites.json", "levels": "levels"})
    for name, data in (("manifest.json", manifest), ("sprites.json", sprites)):
        with open(os.path.join(PACK, name), "w", encoding="utf-8", newline="\n") as f:
            json.dump(data, f, indent=1)
            f.write("\n")
    print(f"art pack: {len(SKINS)} characters, {len(OBJECTS)} objects, {len(levels)} levels -> {os.path.normpath(PACK)}")


if __name__ == "__main__":
    main()
