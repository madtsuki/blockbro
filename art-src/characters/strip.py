"""One character's animation at full size, frame by frame, for review:

    python art-src/characters/strip.py <character> <animation>     e.g.  blockbro run

Writes export/strip_<character>_<animation>.png from the frames rig.py rendered.
"""
import sys

from rig import ANIM_SPEC, EXPORT, serve

name, anim = sys.argv[1], sys.argv[2]
count = ANIM_SPEC[anim.split("_")[0]][0]
cols = min(count, 5)
rows = (count + cols - 1) // cols
reqs = [{"method": "doc.new", "params": {"width": 220 * cols, "height": 256 * rows, "background": "#a6dcf2"}}]
for i in range(count):
    reqs.append({"method": "doc.place", "params": {"path": f"{EXPORT}/{name}/{anim}_{i:02d}.png",
                                                    "center": [110 + 220 * (i % cols), 128 + 256 * (i // cols)], "scale": 100}})
reqs.append({"method": "doc.save", "params": {"path": f"{EXPORT}/strip_{name}_{anim}.png"}})
good, replies = serve(reqs)[:2]
print(f"strip_{name}_{anim}.png" if good == replies == len(reqs) else f"failed: {good}/{len(reqs)} replies ok")
