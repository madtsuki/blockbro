---
description: How to edit Godot scene, resource and project files safely as text
globs: "apps/blockbro/**/*.tscn,apps/blockbro/**/*.tres,apps/blockbro/project.godot,apps/blockbro/export_presets.cfg,apps/blockbro/**/*.import,apps/blockbro/**/*.uid"
alwaysApply: false
paths:
  - "apps/blockbro/**/*.tscn"
  - "apps/blockbro/**/*.tres"
  - "apps/blockbro/project.godot"
  - "apps/blockbro/export_presets.cfg"
  - "apps/blockbro/**/*.import"
  - "apps/blockbro/**/*.uid"
---

# Godot files

The editor owns these formats. Read docs/standards/GODOT.md ("Editing Godot files as text") once.

- **Never invent a `uid://`.** Copy it from the target's `.uid` file, `.import` file or resource
  header. If you cannot find it, reference by path and leave the UID out.
- **`.tscn` / `.tres` structure:** `format=3`; sections in the order `ext_resource`,
  `sub_resource`, `node`, `connection`; a sub-resource is defined before it is used; one root node.
  Do not add `load_steps`. Keep existing `unique_id`s.
- **Small edits only.** Change one property or add one node by hand. Anything larger is built by a
  GDScript tool or in the editor, then committed.
- **Moving or renaming** a script or shader moves its `.uid` with it. An imported asset keeps its
  `.import` file next to it.
- **Commit** `.import`, `.uid`, `export_presets.cfg`. **Never commit** `.godot/` or export
  credentials.
- **`project.godot`:** do not lower a warning level, change the renderer from Compatibility, change
  the physics tick rate or enable threads for the web without a decision recorded in the pull
  request.
- **Check after editing:** run the import and tests headless and read the log for `ERROR:` and
  `SCRIPT ERROR` (the `verify-godot-change` skill).
