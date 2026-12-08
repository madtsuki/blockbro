"""Find every asset the Unity version of BlockBro actually uses.

Follows GUID references from the scenes in the Unity build settings, Resources/ and
ProjectSettings/ through prefabs, materials, animations, sprite libraries and tile assets.
The result backs docs/ASSETS.md; rerun it before closing the migration (docs/MIGRATION.md,
phase 10).

Usage: python -I tools/unity-inventory.py <unity-project-root> <out-dir>
Prints a per-folder summary and writes used.json (path -> bytes, reference count) and
all.json (every file under Assets/ -> bytes) to <out-dir>.
"""
import json
import os
import re
import sys
from collections import defaultdict, Counter

root = sys.argv[1]
out_dir = sys.argv[2]
assets = os.path.join(root, "Assets")

GUID_RE = re.compile(rb"guid: ([0-9a-f]{32})")
YAML_EXT_RAW = {
    ".unity", ".prefab", ".asset", ".mat", ".anim", ".controller", ".overrideController",
    ".spriteatlas", ".spriteatlasv2", ".physicsMaterial2D", ".mixer", ".renderTexture",
    ".shadergraph", ".shadersubgraph", ".guiskin", ".fontsettings", ".playable", ".signal",
    ".inputactions", ".spritelib", ".psb", ".brush", ".flare", ".lighting", ".preset", ".terrainlayer", ".mask",
}
YAML_EXT = {e.lower() for e in YAML_EXT_RAW}

guid_to_path = {}
for dirpath, _, files in os.walk(assets):
    for name in files:
        if not name.endswith(".meta"):
            continue
        meta = os.path.join(dirpath, name)
        target = meta[:-5]
        if os.path.isdir(target):
            continue
        with open(meta, "rb") as handle:
            head = handle.read(400)
        match = re.search(rb"guid: ([0-9a-f]{32})", head)
        if match:
            guid_to_path[match.group(1).decode()] = os.path.relpath(target, root).replace("\\", "/")

# Roots: enabled build scenes, Resources/ (loaded by name at runtime), project settings assets.
roots = []
with open(os.path.join(root, "ProjectSettings", "EditorBuildSettings.asset"), "rb") as handle:
    for line in handle:
        match = re.search(rb"path: (Assets/\S+\.unity)", line)
        if match:
            roots.append(match.group(1).decode())
for dirpath, _, files in os.walk(os.path.join(assets, "Resources")):
    for name in files:
        if not name.endswith(".meta"):
            roots.append(os.path.relpath(os.path.join(dirpath, name), root).replace("\\", "/"))
for name in os.listdir(os.path.join(root, "ProjectSettings")):
    if name.endswith(".asset"):
        roots.append("ProjectSettings/" + name)

used = {}
referrers = Counter()
stack = list(roots)
while stack:
    rel = stack.pop()
    if rel in used:
        continue
    full = os.path.join(root, rel)
    if not os.path.exists(full):
        continue
    used[rel] = os.path.getsize(full)
    ext = os.path.splitext(rel)[1].lower()
    if ext not in YAML_EXT:
        continue
    with open(full, "rb") as handle:
        data = handle.read()
    if not data.startswith(b"%YAML"):
        continue
    for guid in set(GUID_RE.findall(data)):
        path = guid_to_path.get(guid.decode())
        if path:
            referrers[path] += 1
            if path not in used:
                stack.append(path)

def top(rel):
    parts = rel.split("/")
    return "/".join(parts[:2]) if parts[0] == "Assets" else parts[0]

by_folder_used = defaultdict(lambda: [0, 0])
by_folder_all = defaultdict(lambda: [0, 0])
all_files = {}
for dirpath, _, files in os.walk(assets):
    for name in files:
        if name.endswith(".meta"):
            continue
        rel = os.path.relpath(os.path.join(dirpath, name), root).replace("\\", "/")
        size = os.path.getsize(os.path.join(dirpath, name))
        all_files[rel] = size
        by_folder_all[top(rel)][0] += 1
        by_folder_all[top(rel)][1] += size
for rel, size in used.items():
    if rel.startswith("Assets/"):
        by_folder_used[top(rel)][0] += 1
        by_folder_used[top(rel)][1] += size

print(f"roots: {len(roots)}  used files: {len(used)}  all asset files: {len(all_files)}")
print(f"{'folder':45} {'used':>6} {'usedMB':>8} {'all':>6} {'allMB':>8}")
for folder in sorted(by_folder_all, key=lambda f: -by_folder_all[f][1]):
    u = by_folder_used.get(folder, [0, 0])
    a = by_folder_all[folder]
    print(f"{folder:45} {u[0]:>6} {u[1]/1e6:>8.2f} {a[0]:>6} {a[1]/1e6:>8.2f}")

kinds = Counter()
for rel in used:
    kinds[os.path.splitext(rel)[1].lower()] += 1
print("used by extension:", dict(kinds.most_common()))

os.makedirs(out_dir, exist_ok=True)
with open(os.path.join(out_dir, "used.json"), "w") as handle:
    json.dump({rel: {"bytes": used[rel], "refs": referrers[rel]} for rel in sorted(used)}, handle, indent=1)
with open(os.path.join(out_dir, "all.json"), "w") as handle:
    json.dump(all_files, handle, indent=1)
