"""A lineup of one frame per character, at full size, for review."""
import sys
from rig import EXPORT, OUTFITS, serve
anim = sys.argv[1] if len(sys.argv) > 1 else "idle_00"
names = list(OUTFITS)
reqs = [{"method": "doc.new", "params": {"width": 300 * len(names), "height": 256, "background": "#a6dcf2"}}]
for i, n in enumerate(names):
    reqs.append({"method": "doc.place", "params": {"path": f"{EXPORT}/{n}/{anim}.png", "center": [150 + 300 * i, 128], "scale": 100}})
reqs.append({"method": "doc.save", "params": {"path": f"{EXPORT}/lineup_{anim}.png"}})
print(serve(reqs)[:2])
