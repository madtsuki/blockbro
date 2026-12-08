---
description: Determinism rules for the pure GDScript simulation core
globs: "apps/blockbro/src/sim/**"
alwaysApply: false
paths:
  - "apps/blockbro/src/sim/**"
---

# Simulation core (`apps/blockbro/src/sim/`)

The sim is the game's rules: the player, blocks, keys, doors, portals, buttons, gates and power-ups
stepping one fixed tick at a time. Rendering, audio, input, UI and the network read from it and
never write to it. Same level + same seed + same input log gives the same state hash on desktop
and in the browser. Leaderboard times, solution replays, bug reproduction and the agent CLI all
depend on that.

## Shape

- `step(state: SimState, mask: int) -> Array[SimEvent]`: advance one tick (60 Hz) with one input
  mask and return the domain events it produced.
- State is plain data: classes that extend `RefCounted`, with typed fields, `to_dict()` and
  `from_dict()`. `hash()` is computed from the canonical serialised form.
- The level is a read-only `SimWorld` built from the level scene before the run starts (solid tile
  grid, spawn, entities). The sim never touches the scene that produced it.
- Events are derived output. Never read an event back into the sim.

## Banned in `src/sim/`

| Do not use | Because | Use instead |
| --- | --- | --- |
| `extends Node` (or any Node type), `get_tree()`, signals to the scene | The sim must run with no scene tree | `extends RefCounted`; return events |
| `PhysicsServer2D`, `CharacterBody2D`, `RigidBody2D`, `move_and_slide`, `Area2D` | Engine physics is not deterministic across platforms | Our own integer AABB collision |
| `float`, `Vector2`, `Rect2`, `Transform2D`, `sin`, `sqrt`, `lerp` | Float results can differ between native and WebAssembly builds | `int` sub-pixel units, `Vector2i`, `Rect2i`, lookup tables |
| `randi()`, `randf()`, `randomize()`, a fresh `RandomNumberGenerator` | Global or unseeded randomness | The seeded RNG stored in `SimState` |
| `Time`, `OS.get_ticks_*`, `delta` | The clock is not part of the rules | The tick counter in state |
| `Input`, `InputEvent` | Devices are outside the sim | The input mask passed to `step` |
| `load()` / `preload()` of scenes or textures, file or network I/O | Hidden inputs | Everything arrives through `SimWorld`, tuning and the mask |
| Iterating an untyped `Dictionary` whose insertion order depends on runtime history | Order must be the same on every run | Typed arrays sorted by id |

`tools/check_sim.gd` fails CI when a banned identifier or a float literal appears under `src/sim/`
(`pnpm --filter @blockbro/game check:sim`). It cannot see unordered Dictionary iteration; review
does.

## Numbers

- Positions and velocities are integers in sub-pixels: 1 pixel = 256 units (`SimConst.SUBPIXEL`).
- Integer division truncates toward zero in GDScript; use `posmod()` / `floori()`-style helpers
  from `sim/fixed.gd` when a sign matters.
- Every gameplay number lives in `data/tuning.json`, read once into a typed `Tuning` object whose
  hash goes in the run log header. A tuning change never needs a code change.

## Changing the sim

- A change that alters results bumps `SimConst.VERSION`, re-records the solution replays with
  `pnpm --filter @blockbro/game replays:record` and says why in the commit and the changeset.
- A change that should not alter results (events, refactors) must pass the replays untouched.
- Write the event first, then the rule, then the test.
