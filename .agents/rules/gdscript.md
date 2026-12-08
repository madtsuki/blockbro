---
description: GDScript standards for the Godot project
globs: "apps/blockbro/**/*.gd"
alwaysApply: false
paths:
  - "apps/blockbro/**/*.gd"
---

# GDScript

Reasons and sources: docs/standards/GODOT.md. Godot 4.7.2.

## Types

- Type every variable, parameter and return (`-> void` too). `:=` only when the right-hand side
  makes the type obvious. `untyped_declaration` is an error in `project.godot`.
- Typed collections: `Array[SimEvent]`, `Dictionary[StringName, int]`, typed loop variables.
- Check with `is` before `as`; `as` returns `null` on a mismatch.
- `@warning_ignore("name")` on one line only, with a comment saying why.

## Names and order

- Files and folders `snake_case`; `class_name` and node names `PascalCase`; functions, variables
  and signals `snake_case`; constants and enum members `CONSTANT_CASE`; private members and virtual
  overrides start with `_`.
- Signals are past tense: `door_opened`, `block_thrown`.
- Member order: `class_name`, `extends`, `##` doc, signals, enums, constants, static vars,
  `@export` vars, vars, `@onready` vars, static funcs, `_init`/`_ready`/`_process`/
  `_physics_process`, other virtuals, public methods, private methods, inner classes.
- No single-letter names except `x`/`y` coordinates.

## Format

Tabs, LF, lines under 100 characters, double quotes, `and`/`or`/`not`, trailing commas in
multi-line collections, `0.5` not `.5`. The formatter decides; run it before committing
(`pnpm --filter @blockbro/game format`).

## Docs

`##` doc comment on every class and every public function, signal and `@export`.

## Scenes and nodes

- A scene never reaches outside itself. Parents call down; children signal up; siblings talk
  through their parent.
- Node references: `@onready var label: Label = %TimeLabel` or `@export var target: Node2D`.
  Never `get_node("../..")`, never a path into another scene.
- Autoloads are `Game`, `Settings`, `Api` and `Sfx`. Adding one needs a reason in the pull request.
- Data is a typed `Resource` (`.tres`); `duplicate()` before changing a loaded one.
- Gameplay state lives in the sim (`src/sim/`, see `.agents/rules/sim.md`). Views read it with an
  interpolation factor and never write it.

## Runtime

- Move things in `_physics_process()`; call `reset_physics_interpolation()` after teleports.
- Platform checks use feature tags: `OS.has_feature("web")`, `OS.has_feature("steam")`. Steam calls
  only behind the `steam` tag.
- HTTP goes through the `Api` autoload, never `HTTPRequest` in a view. No secrets in the client.
- `user://` is a cache on the web; anything that matters is on the server.

## Done means checked

Before saying a change works: import, format check, lint and tests pass headless, and the log has no
`SCRIPT ERROR`, `Parse Error` or `ERROR:` (the exit code alone is not enough). The
`verify-godot-change` skill has the commands.
