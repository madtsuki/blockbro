# Godot and GDScript standards

How BlockBro's Godot project is written. The short, path-scoped versions that agents load are
[.agents/rules/gdscript.md](../../.agents/rules/gdscript.md) and
[.agents/rules/godot-files.md](../../.agents/rules/godot-files.md); this page has the reasons and
sources. Simulation rules are in [.agents/rules/sim.md](../../.agents/rules/sim.md).

Facts were checked on 2026-12-07 against the stable documentation (Godot 4.7) unless marked
*community* (a reputable non-official source) or *unverified*. Re-check anything older than six
months before relying on it.

## Engine version

- **Pin Godot 4.7.2** (stable, released 2026-08-18) in CI, the docs and `project.godot`'s feature
  tag. [Releases](https://github.com/godotengine/godot/releases)
- **4.8 is a release candidate** (RC 2 on 2026-12-04). Upgrade after it is stable, in its own pull
  request, following the migration guide. Its breaking changes include: scripts may no longer
  inherit their own inner classes, and strings are no longer allowed as comments.
  [4.8 RC 2](https://godotengine.org/article/release-candidate-godot-4-8-rc-2/),
  [4.8 beta 1](https://godotengine.org/article/dev-snapshot-godot-4-8-beta-1/)
- Features we rely on and when they arrived: typed dictionaries and `.uid` files (4.4),
  `@abstract` and variadic functions, chunked `TileMapLayer` collision, WASM SIMD on the web (4.5),
  node `unique_id`s in scenes (4.6). `TileMap` is deprecated; use one `TileMapLayer` per layer.
  [4.4](https://godotengine.org/releases/4.4/), [4.5](https://godotengine.org/releases/4.5/),
  [4.6](https://godotengine.org/releases/4.6/),
  [TileMap](https://docs.godotengine.org/en/stable/classes/class_tilemap.html)
- GDScript has no traits in any release (the proposals were closed without merging). Use
  composition.

## Style

From the official [GDScript style guide](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_styleguide.html).

| Thing | Style | Example |
| --- | --- | --- |
| Files and folders | `snake_case` | `block_view.gd`, `levels/dawn.tscn` |
| `class_name`, node names, enum names | `PascalCase` | `SimState`, `PlayerView` |
| Functions, variables, signals | `snake_case` | `pick_up_block()`, `carried_block` |
| Signals | Past tense | `door_opened`, `run_finished` |
| Constants and enum members | `CONSTANT_CASE` | `MAX_FALL_SPEED`, `State.CARRYING` |
| Private members, virtual methods | Leading `_` | `_apply_gravity()`, `_ready()` |

The exported PCK filesystem is case-sensitive while Windows is not: a file named `Block.png`
loaded as `block.png` works in the editor and breaks in the web build. Snake case everywhere avoids
it. [Project organization](https://docs.godotengine.org/en/stable/tutorials/best_practices/project_organization.html)

**Member order** in a script: `@tool`/`@icon`, `class_name`, `extends`, the `##` class doc comment,
signals, enums, constants, static variables, `@export` variables, other variables, `@onready`
variables, `_static_init`, static methods, built-in virtuals (`_init`, `_enter_tree`, `_ready`,
`_process`, `_physics_process`, then the rest), overridden methods, other methods, inner classes.
Public before private within each group.

**Formatting**: tabs, LF, UTF-8 without BOM; lines under 100 characters; two blank lines between
functions; double quotes; `and`/`or`/`not`; trailing commas in multi-line collections; floats
written with a digit on both sides (`0.5`, `13.0`). The formatter enforces this.

**Doc comments**: `##` directly above the class and every public function, signal and exported
variable. They show in the editor's help.
[Documentation comments](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_documentation_comments.html)

## Static typing

Everything is typed. Typed GDScript catches errors at parse time and runs faster.
[Static typing](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/static_typing.html)

- Declare types on every variable, parameter and return value, including `-> void`. `:=` is fine
  when the type is obvious from the right-hand side (`var speed := 4`); write the type when it is
  not (`var target: Node2D = get_target()`).
- Typed collections: `Array[SimEvent]`, `Dictionary[StringName, int]`. Nested typed collections
  are not supported; wrap the inner one in a class.
- Typed loop variables: `for block: SimBlock in state.blocks:`.
- `as` returns `null` on a mismatch instead of failing. Check with `is` first, or let the type
  annotation do it.

Enforced in `project.godot` ([warnings](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/warning_system.html),
[settings](https://docs.godotengine.org/en/stable/classes/class_projectsettings.html)):

| Setting under `debug/gdscript/warnings/` | Level | Why |
| --- | --- | --- |
| `untyped_declaration` | Error | Every declaration has a type |
| `unsafe_property_access`, `unsafe_method_access` | Warn, then Error once the code is clean | Catches calls the parser cannot check |
| `unsafe_call_argument`, `unsafe_cast` | Warn | Same |
| `inferred_declaration` | Ignore | We allow `:=` |
| `get_node_default_without_onready` | Error (the default) | |
| `directory_rules` | Keep the default `res://addons` exclusion | Third-party addons do not fail our build |

Silence a warning only for one line with `@warning_ignore("name")` and a comment saying why.

## Architecture

From [scene organization](https://docs.godotengine.org/en/stable/tutorials/best_practices/scene_organization.html)
and [autoloads versus nodes](https://docs.godotengine.org/en/stable/tutorials/best_practices/autoloads_versus_regular_nodes.html).

- **Scenes are self-contained.** A scene does not reach outside itself. What it needs is handed in
  by its parent: an exported property, a method call, a `Callable`.
- **Call down, signal up** (*community* shorthand for the docs' advice): parents call methods on
  children; children emit past-tense signals; siblings talk through their parent.
- **Node references** are `@onready var view: BlockView = %BlockView` (unique names, cached and
  robust to moving nodes within the scene) or `@export var target: Node2D`. Never
  `get_node("../../Something")` and never paths into another scene.
  [Unique nodes](https://docs.godotengine.org/en/stable/tutorials/scripting/scene_unique_nodes.html)
- **Groups** for "all nodes of a kind" across scenes (`get_tree().get_nodes_in_group(&"doors")`).
  [Groups](https://docs.godotengine.org/en/stable/tutorials/scripting/groups.html)
- **Autoloads** only for self-contained global systems that own their data: `Game` (flow between
  screens), `Settings` (device options), `Api` (HTTP client), `Sfx` (audio). Not a place for shared
  mutable gameplay state; gameplay state is the sim's.
- **No signal bus** by default. The sim already returns events; views and audio react to those. Add
  a bus only for a cross-scene UI event that has no better owner, and list each signal in it.
- **Data as Resources.** Characters, level metadata and themes are typed custom resources
  (`class_name CharacterDef extends Resource` with `@export` fields, saved as `.tres`). A resource
  loaded from disk is shared; `duplicate()` it before changing it at runtime.
  [Resources](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html)
- **The sim is not a scene.** `src/sim/` is plain `RefCounted` classes stepped by a driver node at
  60 Hz; views read its state with an interpolation factor and never write it.

## Physics

BlockBro's gameplay does not use Godot physics bodies (decision D1 in
[MIGRATION.md](../MIGRATION.md#decisions-needed)): the sim does its own integer collision so runs are
deterministic. Godot physics is still fine for cosmetic things (particles, debris that never affects
play).

Kept for reference, for anything that does use physics bodies (cosmetic effects, or a future
feature that revisits D1)
([physics introduction](https://docs.godotengine.org/en/stable/tutorials/physics/physics_introduction.html),
[CharacterBody2D](https://docs.godotengine.org/en/stable/tutorials/physics/using_character_body_2d.html),
[RigidBody2D](https://docs.godotengine.org/en/stable/classes/class_rigidbody2d.html),
[troubleshooting](https://docs.godotengine.org/en/stable/tutorials/physics/troubleshooting_physics_issues.html)):

- The player is a `CharacterBody2D` moved with `move_and_slide()`; blocks and keys are
  `RigidBody2D` moved only by impulses or `_integrate_forces()`. A carried block is frozen in
  `FREEZE_MODE_KINEMATIC` and unfrozen with an impulse to throw.
- Stacks of rigid bodies get unstable; the documented fix is a higher physics tick rate (a multiple
  of 60), which costs CPU on the web. Turn on `continuous_cd` for thrown bodies. Never scale bodies
  or shapes.
- Set `physics/2d/physics_engine` to `GodotPhysics2D` explicitly; `DEFAULT` may change between
  releases. Rapier2D (an addon) advertises better stacking, but as a GDExtension on the web it needs
  extension support and COOP/COEP headers (*unverified* whether a no-threads build avoids this).

Either way: name the collision layers in Project Settings, turn on
`physics/common/physics_interpolation` so 60 Hz movement looks smooth on 120 Hz screens, move things
only in `_physics_process()`, and call `reset_physics_interpolation()` after a teleport (portals,
respawns). [Physics interpolation](https://docs.godotengine.org/en/stable/tutorials/physics/interpolation/physics_interpolation_quick_start_guide.html)

## Project layout and Git

- Folders by feature, not by type: a view's scene, script and sprites sit together. Third-party
  code goes in `addons/`. An empty `.gdignore` file stops Godot importing a folder.
- **Commit** `.import` files, `.uid` files (move them with their script or shader) and
  `export_presets.cfg`. **Ignore** `.godot/` (export credentials live in
  `.godot/export_credentials.cfg`) and `/android/`.
  [Import process](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/import_process.html),
  [exporting](https://docs.godotengine.org/en/stable/tutorials/export/exporting_projects.html)
- LF everywhere (`.gitattributes`); on Windows set `git config core.autocrlf input`.
  [Version control](https://docs.godotengine.org/en/stable/tutorials/best_practices/version_control_systems.html)
- Rename and move files inside the editor, which updates references; outside it, move the `.uid`
  with the file and reopen the project to let Godot fix paths.

## Tools

| Job | Tool | Notes |
| --- | --- | --- |
| Format and lint | [GDQuest GDScript-formatter](https://github.com/GDQuest/GDScript-formatter) | Actively maintained (0.28.0, 2026-10-30): `--check` for CI, a `lint` command, `.editorconfig` support. gdtoolkit (`gdformat`/`gdlint`) has had no release since 4.5.0 (2025-10-09) and does not know 4.6+ syntax; use it only if the GDQuest tool falls short. Confirm on our code in phase 1.1 |
| Tests | [GUT](https://github.com/bitwes/Gut) 9.7.x | Plain GDScript, targets 4.7, runs headless from the command line with JUnit output. Most of our tests drive the sim, not scenes. [gdUnit4](https://github.com/MikeSchulze/gdUnit4) is stronger for scene and input simulation, but its headless CI path needs v7, which targets 4.8. Revisit if UI tests need it |
| CI setup | [chickensoft-games/setup-godot](https://github.com/chickensoft-games/setup-godot) | Installs and caches Godot and export templates |
| Export | `godot --headless --export-release "Web" export/web/index.html` | The target folder must exist |

Command line ([reference](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html)):

```text
godot --headless --path apps/blockbro --import            # first, on a clean checkout
godot --headless --path apps/blockbro --script res://addons/gut/gut_cmdln.gd -gexit
godot --headless --path apps/blockbro --script res://tools/cli.gd -- observe --format ascii
```

**Do not trust the exit code alone.** Headless Godot 4.4–4.7 often exits 0 after a script error,
and `--check-only` wrongly fails scripts that use autoloads (*community*, measured:
[forum](https://forum.godotengine.org/t/things-that-exit-0-in-godot-4-headless-even-though-they-failed-measured-reproducible/145990)).
Our wrapper scripts fail when the output contains `SCRIPT ERROR`, `Parse Error` or `ERROR:`.

## Web export

From [exporting for the web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) unless noted.

- **Compatibility renderer** (WebGL 2) is the only option on the web; use it for every platform so
  desktop and web look the same. Safari has WebGL 2 quirks; test it.
- **GDScript only.** Godot 4 still cannot export C# to the web.
- **Single-threaded** (the default since 4.3) and **no GDExtensions in the web preset**, so no
  COOP/COEP headers are needed and itch.io and Vercel host it as plain files. Steam code runs only
  behind a `steam` feature tag that the web preset does not set.
  [Feature tags](https://docs.godotengine.org/en/stable/tutorials/export/feature_tags.html)
- **Audio** starts after the first click or key press (browsers block autoplay); the `/play`
  page's click-to-play gate does it. The web's default playback type (`Sample`) has low latency
  but ignores bus effects; keep effects off buses that the web build needs.
- **`user://` is IndexedDB.** It is lost in private browsing and in iframes with third-party
  cookies blocked (itch.io embeds games in an iframe), and `OS.is_userfs_persistent()` can say yes
  when it is not. Anything that matters lives on the server; the device only caches.
- **HTTP** from the web is asynchronous only, without chunked responses, and subject to CORS. The
  website build calls its own origin; the itch.io build needs the server's CORS allowlist. Never
  put secrets in the client.
  [HTTPRequest](https://docs.godotengine.org/en/stable/tutorials/networking/http_request_class.html)
- **Size**: Brotli or gzip shrinks the `.wasm` to about a quarter; Vercel compresses it
  automatically, itch.io does not. A custom export template with `disable_3d=yes` and
  `optimize=size_extra` shrinks it further.
  [Optimizing for size](https://docs.godotengine.org/en/stable/engine_details/development/compiling/optimizing_for_size.html)
- Serve `.wasm` as `application/wasm` and keep the entry file named `index.html`.
- **`JavaScriptBridge.eval` returns a JS boolean as an int** (`true` comes back as `1`, seen on
  4.7.2), so `== true` never matches. Have the JS return a string and compare that.

## GodotSteam (phase 8)

GodotSteam moved from GitHub to [Codeberg](https://codeberg.org/godotsteam/godotsteam); v4.24
(2026-11-08) ships a GDExtension build for Godot 4.4 and up and module builds for 4.5.2 and 4.7.2.
Windows, Linux and macOS only. Use the GDExtension in desktop presets, exclude it from the web
preset, and check `OS.has_feature("steam")` before calling it. Its README forbids
machine-generated issues and pull requests upstream; the same applies to Godot itself under its
[2026 contribution policy](https://godotengine.org/article/contribution-policy-2026/).

## Editing Godot files as text

Scenes (`.tscn`) and resources (`.tres`) are text, so agents and reviewers can read them, but the
editor owns their format ([TSCN format](https://docs.godotengine.org/en/stable/engine_details/file_formats/tscn.html)):

- `format=3`; sections in order: `ext_resource`, `sub_resource`, `node`, `connection`. A
  sub-resource is defined before it is referenced. Exactly one root node. `load_steps` is
  deprecated. Nodes carry `unique_id` (4.6+). Comments starting with `;` are lost on the next save.
- **Never invent a `uid://`.** Copy it from the target's `.uid` file, `.import` file or resource
  header. A missing UID falls back to the path with a warning, which is better than a wrong one.
- Prefer creating scenes from GDScript tools or the editor, and keep hand edits small: one property,
  one node.
- After any edit to these files, run the import and the tests (above) and read the log for errors.
