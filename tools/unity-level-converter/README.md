# Unity level converter

Reads the adventure scenes of the Unity game and writes them as level files (format 1) for the
Godot game: `levels/<id>.json` per level, and `data/levels.json` with the door graph. Only layout
comes across (solid tiles and entity positions); no Unity art or decoration.

## Usage

From the repo root, with a checkout of the Unity project (BlockBro-old) next to this repo:

```sh
pnpm --filter @blockbro/unity-level-converter convert -- --unity ../BlockBro-old --out apps/blockbro
```

| Option | |
| --- | --- |
| `--unity <path>` | The Unity project root (it has `Assets/` and `api/`) |
| `--out <path>` | Where `levels/` and `data/` go: `apps/blockbro` |
| `--check` | Write nothing; exit 1 if a file would change |
| `--report <file>` | Also write what each conversion found: grid size, how far entities were settled, Unity collider sizes, backdrop cells, and everything dropped |
| `--art <path>` | Also write each level's art to a checkout of the **private** repository madtsuki/blockbro-assets: `game/levels/<id>.json`, `game/sprites.json` and `game/textures.json` ([docs/PRIVATE_ASSETS.md](../../docs/PRIVATE_ASSETS.md)). Refuses a folder in this repository |

Relative paths are from the folder the command runs in. The run prints one line per level and any
warnings, and exits 1 when a level fails validation. Output is deterministic: two-space JSON,
small values on one line, each row of `rows` on its own line; files that would not change are not
written. The script runs the TypeScript sources with Node's type stripping (Node 22.18 or newer).

`pnpm --filter @blockbro/unity-level-converter test` runs the unit tests (small hand-written YAML
fixtures in `test/`) and checks the committed levels (`test/generated-levels.test.ts`): every level
against the format and the door graph, and its object counts against the levels table in
[docs/ASSETS.md](../../docs/ASSETS.md). After a conversion, commit `levels/*.json` and
`data/levels.json` together.

## What it reads

| Source (Unity project) | Used for |
| --- | --- |
| `Assets/Scenes/AdventureMode/*.unity` | One level per scene. The id is the scene name in lower snake case (`DarkForest` → `dark_forest`), the name is spaced (`Dark Forest`) |
| Prefabs, by GUID from every `.meta` under `Assets/` | Prefab instances are expanded with their modifications (nested prefabs too) before anything is read |
| Tile assets (`m_ColliderType`) | Whether a tile has a collider shape |
| Sprite `.meta` and PNG sizes | Backdrop sprite bounds |
| `api/src/data/adventuremode-scenes.json` | `data/levels.json`: exits, difficulty, base XP, target time. The `author` field is never read |

Objects are found by their script GUID (`src/unity-ids.ts`), so a level object counts wherever it
sits in the hierarchy. Inactive objects are skipped.

## Mapping

Units: a Unity grid cell (2.5 units) is one 32 px tile, so 12.8 px per unit. Unity's y is flipped
(down in the level). The origin is the top-left of the solid tiles' bounding box; the grid is
padded with empty tiles until every entity (and every gate, open and closed) fits.

| Unity | Script | Level field | Position taken from |
| --- | --- | --- | --- |
| Tilemaps with an enabled, non-trigger `TilemapCollider2D` (and the `CompositeCollider2D` it feeds) | | `rows`: `#` for cells whose tile has a collider shape, `.` otherwise | Cells; every tilemap must be unrotated, unscaled, on a 2.5-unit grid and aligned with the others |
| Tilemaps without a collider | | dropped (decoration; tiles drawn over empty cells are reported as fake walls) | |
| `MainPlayerPrefab` | `MainPlayer` | `spawn` | Bottom centre of the `CapsuleCollider2D` (the feet), pushed sideways out of a wall it overlaps |
| `Block` | `Block` | `blocks` | Centre of its box collider, settled |
| `Key` (in `KeysDoors`) | `Key` | `keys` with `number` = first `keyNumbers` entry set, plus 1 | Centre of its box collider, settled |
| `Door` (in `KeysDoors`) | `Door` | `doors` with `keys` = every `doorNumbers` entry set (plus 1) and `exit` = the first (Unity's `GetDoorNumberGS`) | Its box collider, settled; `at` is the 32 × 64 door standing on that floor |
| `BlockBroButton` | `BlockBroButton` | `buttons` with `gates` = indexes of the gates in `_actionComponents` | Its `_base` collider, settled; `at` is the 32 × 8 button on that floor |
| `Gate` | `Gate` | `gates` with `size` from the `_gateObject` collider and `travel` = 32 px in `_direction` (1 up, 2 right, 3 down, 4 left) | Centre of the `_gateObject` collider (closed) |
| `PortalsRedBlue`, `PortalsGreenPink` | `Portal` | `portals`: each portal and the one its `portal` field names share a `pair`; `colour` from the particle start colour's hue | Centre of its trigger |
| `Boost` | `Lolli` (timer in `Speed`) | `powerups` with `kind: "speed"` | Centre of its trigger |
| `MainBG`, `Mountains_BG`, the skybox | | `background` | See below |

Settling: doors and buttons (dynamic bodies in Unity that fall onto the floor at the start, static
in the level format), then blocks and keys from the lowest up, drop straight down onto the first
tile, closed gate, button or already settled block or key under their Unity collider's width. An
entity overlapping a surface by up to half a tile is lifted onto it instead. One with nothing under
it stays where Unity put it (reported).

Doors on a slot the door graph does not have (`door3` missing for the scene) are dropped, with the
keys only those doors take: Unity could not load a scene for them. Levels outside the graph keep
all their doors, with every exit `null`.

Background: for every empty cell inside the solid bounds, the top-most backdrop sprite over its
centre (sorting layer, then order in layer, then nearest the camera) decides: the tileset's
forest, cave or snow backgrounds give `forest`, `cave` or `snow`, and anything from the
`Mountains_BG` prefab gives `mountains`. The kind behind the most cells wins; `sky` only when no
backdrop sprite is behind the level at all (cells nothing covers show the skybox).

Entities are ordered top to bottom, then left to right (doors by `exit`); portal pairs are numbered
in that order.

`data/levels.json` has `start` (the graph's first scene), and per level its `name`, `exits`
(`exits[n - 1]` for door slot n: a level id, `"end"` for `EndingStatsPage`, `null` for `None`),
`difficulty`, `base_xp`, `target_ticks` (the target time in ms at 60 ticks per second) and
`in_adventure`. Levels outside the graph have `null` numbers and `in_adventure: false`.

## Layout

| File | |
| --- | --- |
| `src/cli.ts` | Arguments, writing files, the summary |
| `src/convert.ts` | One scene, and the whole project with validation |
| `src/unity-yaml.ts` | Unity's multi-document YAML, read with every scalar kept as a string |
| `src/prefabs.ts` | Prefab expansion: ids, modifications, removed and added objects |
| `src/scene.ts` | The GameObject hierarchy and world transforms |
| `src/extract.ts` | Tiles, entities and backdrop in Unity units |
| `src/level.ts` | Pixels, settling, padding and ordering |
| `src/art.ts` | `--art`: each level's sprites and tiles in draw order, as transforms from sprite pixels to level pixels, and its sky |
| `src/graph.ts` | `data/levels.json` |
| `src/validate.ts` | The checks every level and the graph must pass |
