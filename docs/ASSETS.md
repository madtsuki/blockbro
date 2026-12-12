# Asset inventory: Unity to Godot

Every asset in the Unity project (`BlockBro-old`, commit `f24b284`), what the game actually uses,
who owns it, and what happens to it in the rewrite. Read with [MIGRATION.md](MIGRATION.md).

**How this was counted** (2026-12-07): a script followed GUID references from the scenes in
the Unity build settings, the `Resources/` folder and `ProjectSettings/` through every prefab,
material, animation, sprite library and tile asset they reach. "Used" means reachable from a
shipped scene. The script is [tools/unity-inventory.py](../tools/unity-inventory.py); rerun it before closing
the migration. The rerun of 2026-12-08 and where each asset stands are in [LAUNCH.md](LAUNCH.md).

| | Files | Size |
| --- | ---: | ---: |
| Everything under `Assets/` | 3,475 | about 458 MB |
| Reachable from a shipped scene | 487 | about 158 MB |
| Of which skybox textures (Arkham Interactive) | 57 | 119 MB |

## Licence status

The new repository is public and AGPL-3.0, so every file in it must be ours or under a licence that
allows redistribution. Unity Asset Store content is licensed to be shipped inside a built game, not
published as source files (`recall`: check the Asset Store EULA before relying on this).

| Source | Kind | Licence | Can it go in the public repo? |
| --- | --- | --- | --- |
| `BlockBroSprites/` | Our characters, door, key, crate | Ours | Yes, once the art licence is chosen (decision D3 in MIGRATION.md) |
| `PSD Files/` | Our layered sources for the above, a brick tileset, the icon | Ours | Yes, in `art-src/` if we want sources public (D3) |
| `Animations/` | Our Unity animation clips and controllers | Ours | Rebuilt as Godot `SpriteFrames`; the clips themselves do not port |
| `Audio/` | Music (`Background.mp3`), jump and running sounds | **Unknown** | Not until the source and licence are found (D4) |
| `2D Platformer Tileset/` (incl. `Simple UI Pack/`) | Level tiles, props, crate sprite, UI buttons and panels, backgrounds | **Unity Asset Store** (publisher to confirm) | **No** |
| `Arkham Interactive/Toony/Skies` | Skybox cubemaps used as level backdrops | **Unity Asset Store** | **No** |
| `Portal Particle/` | Portal effect (paid; its readme thanks the buyer) | **Unity Asset Store** | **No** |
| `AllIn1SpriteLighting/` | Sprite lighting shader (paid) | **Unity Asset Store** | **No** |
| `Rebinding UI/` | Unity Input System sample | Unity Companion Licence | No, and not needed |
| `TextMesh Pro/` | LiberationSans font and TMP resources | Font: SIL OFL 1.1 (`recall`); TMP: Unity | Font only, if we keep it |
| `com.rlabrecque.steamworks.net/` | Steamworks.NET | MIT | Not needed; GodotSteam replaces it |

**The consequence:** the levels are drawn with third-party tiles, the block sprite in play is the
pack's `iron_crate.png` (not our `block-crate.png`), and the backdrops are skyboxes from another
pack. The rewrite needs a tileset, props, a block and backgrounds that are ours or CC0 before any
level art can be committed. Level *layouts* are ours and port as data.

**Since 2026-12-08** the game uses the original files anyway, from the private repository
madtsuki/blockbro-assets, copied in at build time and never committed here
([PRIVATE_ASSETS.md](PRIVATE_ASSETS.md)). The plans below for art of our own still stand; the
private repository is what ships until then.

**Since 2026-12-10** that art of our own exists: every character with all eight animations, the
block, key and door, buttons, gates, portals and the power-up, a tileset, props and skies, painted from code in [art-src/](../art-src/README.md)
and committed in `apps/blockbro/assets/art/` with each level's scenery made from its tiles. The game
draws it in place of the private pack's art. It is under CC BY 4.0 (D3). Only the audio (D4) still
comes from the private repository.

## Ours: characters

Each character has six animations: idle (8 frames), run (10), jump (6), and the same three while
carrying. Unity swapped them with a sprite library per character.

| Character | Folder | Frames used / present | Notes |
| --- | --- | ---: | --- |
| BlockBro (default) | `MainPlayer/` (the default skin's folder) | 36 / 49 | Default skin (`blockbro.spriteLib`). Its Unity folder is named after a person; the new folder is `blockbro` |
| CapBro | `MainPlayer/CapBro` | 8 / 8 | One frame per animation |
| Lumberjack | `MainPlayer/Lumberjack` | 40 / 48 | |
| Monkey | `MainPlayer/Monkey` | 40 / 49 | |
| Violet | `MainPlayer/Violet` | 40 / 40 | Jump has 2 frames |
| Stevo | `MainPlayer/Stevo` | 0 / 48 | Drawn, never wired into a sprite library |
| BlockDude | `PSD Files/Characters/BlockDude` | PSD only | The original character sources |

Port: export frames to `apps/blockbro/assets/characters/<name>/<anim>_<frame>.png`, one
`SpriteFrames` resource per character with identical animation names, and a `Character` resource
(name, frames, unlock rule). Hitbox is the same for all.

## Ours: objects and sources

| File | Used | Port |
| --- | --- | --- |
| `Key/key.png` | Yes | `assets/objects/key.png`; tinted per key number, plus a number or shape (colour-blind rule) |
| `Door/door_closed_colored.png` | Yes | `assets/objects/door_closed.png` |
| `Door/door_closed.png`, `door_opened*.png` | No | Port the opened state; the door should animate open |
| `Blocks/block-crate.png` | No | Becomes the block sprite, replacing the pack's crate |
| `Steam/icon.png`, `PSD Files/blockbro-icon.psd` | Store icon | `art-src/` and the web/desktop icons |
| `PSD Files/Items/*.psd` | Sources | `art-src/items/` |
| `PSD Files/Tilesets/tileset_bricks.psd` | Source, not used in levels | Starting point for our own tileset |
| `PSD Files/character-concepts.psd`, `Guidelines_Idle` | Concept art | `art-src/concepts/` or private (D3) |

None of these sprites is in this repository: our own art pack (`apps/blockbro/assets/art/`, drawn
from `art-src/`, CC BY 4.0) replaces them. The website's pictures, share cards and icons are rendered
from that pack (`apps/website/public/art/`), and the game's icon and boot splash use its crate.

## Third-party: what replaces each

| Pack | Used for | Used files | Replacement |
| --- | --- | ---: | --- |
| 2D Platformer Tileset: `Tileset/tileset_1.png`, `tileset_5.png` (+ 17 tile assets) | Every level's terrain | 19 | Our tileset from `tileset_bricks.psd`, or a CC0 tileset as a stopgap (D2) |
| 2D Platformer Tileset: `Objects/` (vegetation, props, barrel, tent, campfire, `iron_crate.png`) | Decoration; the block | 40 | Our crate; decoration from CC0 or drawn |
| 2D Platformer Tileset: `Beckgrounds/` (cave, forest, snow) | `MainBG`, `Mountains_BG` | 10 | Our parallax layers (D2) |
| 2D Platformer Tileset: `Main_Character/`, `Animations/Campfire` | Legacy player clips, a campfire | 29 | Drop the legacy player; campfire from CC0 or drop |
| Simple UI Pack: buttons and panels | Menus | 9 | Godot `Theme` built from `packages/brand` tokens |
| Toony Skies: 9 sky materials, 6 faces each | Camera backdrop | 57 (119 MB) | Painted 2D sky layers, a few hundred KB each |
| Portal Particle: `Portal_16` + 5 textures | Portal effect | 11 | `GPUParticles2D` with our own textures (CPUParticles2D on the web if needed) |
| AllIn1SpriteLighting: shader + 3 textures | Block and key outline glow | 4 | A small `canvas_item` outline shader of our own |
| Rebinding UI | Controls menu | 4 | Our rebinding screen over Godot's `InputMap` |
| LiberationSans (TMP) | All text | 5 | Fredoka (OFL 1.1), the brand font shared with the website: `assets/fonts/`, copied from `@fontsource/fredoka` by `packages/brand`; a `FontFile` with MSDF |

## Audio

| File | Size | Used for | Port |
| --- | ---: | --- | --- |
| `Background.mp3` | 5.1 MB | Menu and level music | Only with a known licence (D4); re-encode to Ogg Vorbis |
| `jumping.mp3` | 12 KB | Jump | Same; `.wav` |
| `running.flac` | 1.9 MB | Running loop | Same; trim to a short loop |
| `AudioMixer.mixer` | | Master volume | Godot audio buses: Master, Music, Effects, UI |

None of these are ported yet. Every sim event in docs/GDD.md §4 has a sound effect the game makes
in code (phase 5.5, [AUDIO.md](AUDIO.md)); the UI bus was folded into Effects.

## Levels

31 level scenes. The door graph (`api/src/data/adventuremode-scenes.json` in the Unity repo) names
28 of them. Vortex is in the graph but no door leads to it; Caves, Mistwood and Portalglade are
built but not in the graph; Nexus's third door leads to `None`. Tiles counts include decoration
layers.

| Level | In graph | Reached by a door | Doors lead to | Tiles | Blocks | Other objects | Difficulty | Target (ms) |
| --- | --- | --- | --- | ---: | ---: | --- | ---: | ---: |
| Dawn | yes | start | Mirage / Origins | 1036 | 2 | - | 1 | 10000 |
| Mirage | yes | yes | Mellow / Peak | 1015 | 4 | - | 1 | 14028.1 |
| Nebula | yes | yes | DarkForest / Hopfinity | 1996 | 7 | - | 1 | 10000 |
| Shadowvault | yes | yes | Gridlock / Blockgate / Crystaline | 1497 | 6 | - | 1 | 10000 |
| Mellow | yes | yes | Fallen / Crystaline | 1005 | 3 | - | 1 | 10097 |
| Peak | yes | yes | Crypt / Blockgate | 1299 | 3 | - | 2 | 16100 |
| Vortex | yes | **no** | Shadowvault / Peak | 1061 | 3 | - | 1.5 | 13535.2 |
| TwoRealms | yes | yes | Nebula / Ascent | 1265 | 5 | - | 1 | 10000 |
| Awakening | yes | yes | Stackopolis / Nebula | 1200 | 15 | - | 1 | 10000 |
| Neonverse | yes | yes | Nirvana / GrassLands | 1800 | 27 | - | 3 | 54657.7 |
| Echoes | yes | yes | Trapped / Nexus | 1727 | 9 | - | 1 | 10000 |
| DarkForest | yes | yes | TheEnd / TheEnd | 538 | 3 | - | 1 | 11328 |
| Nirvana | yes | yes | TheEnd / TheEnd | 1454 | 5 | - | 3 | 46090.5 |
| GrassLands | yes | yes | TheEnd / TheEnd | 1276 | 6 | - | 1 | 10000 |
| Trapped | yes | yes | TheEnd / TheEnd | 554 | 1 | - | 1 | 10000 |
| SkywardAscent | yes | yes | TheEnd / TheEnd | 722 | 2 | - | 1 | 10000 |
| Hopfinity | yes | yes | Trapped / DarkForest | 1845 | 2 | speed power-up x1 | 3 | 46090.5 |
| Gridlock | yes | yes | Neonverse / Nirvana / DarkForest | 943 | 4 | - | 1 | 10000 |
| Stackopolis | yes | yes | Hopfinity / Nebula / Trapped | 867 | 4 | - | 1 | 10000 |
| Crystaline | yes | yes | Crypt / Fallen / Stackopolis | 760 | 11 | - | 3.5 | 67213 |
| Blockgate | yes | yes | TwoRealms / Awakening / Ascent | 856 | 3 | portal pair (red/blue) x1 | 2 | 10000 |
| LostWoods | yes | yes | Gridlock / Awakening / Echoes | 2045 | 8 | - | 3 | 10000 |
| Nexus | yes | yes | SkywardAscent / Stackopolis / None | 2142 | 7 | - | 3 | 10000 |
| Crypt | yes | yes | TwoRealms / LostWoods / Nirvana | 2466 | 3 | button x1, gate x1 | 2 | 5000 |
| Ascent | yes | yes | Gridlock / Neonverse | 1807 | 1 | - | 1 | 5000 |
| Fallen | yes | yes | Echoes / LostWoods / Peak | 1812 | 3 | button x2, gate x2, portal pair (green/pink) x1, portal pair (red/blue) x1 | 1 | 5000 |
| Origins | yes | yes | Blockgate / Peak | 1677 | 4 | button x4, gate x4, portal pair (green/pink) x2 | 1 | 5000 |
| TheEnd | yes | yes | EndingStatsPage / EndingStatsPage | 1099 | 0 | - | 1 | 812 |
| Caves | **no** | **no** | - | 1684 | 4 | portal pair (green/pink) x8, portal pair (red/blue) x8 | - | - |
| Mistwood | **no** | **no** | - | 1209 | 2 | portal pair (green/pink) x1, portal pair (red/blue) x1 | - | - |
| Portalglade | **no** | **no** | - | 1212 | 6 | portal pair (green/pink) x1, portal pair (red/blue) x1 | - | - |

## Prefabs to Godot scenes

| Unity prefab | Godot | Notes |
| --- | --- | --- |
| `MainPlayerPrefab` | `src/game/player_view.tscn` | Draws the sim's player; `AnimatedSprite2D` with the chosen character's `SpriteFrames` |
| `Block` | `src/game/block_view.tscn` + `levels/entities/block_marker.tscn` | The marker places a block in a level; the view draws it |
| `KeysDoors`, `Key`, `Door` | `key_marker`, `door_marker` + views | Key number and door destinations are exported properties on the markers |
| `BlockBroButton`, `Gate` | `button_marker`, `gate_marker` + views | The button lists the gates it moves |
| `PortalsRedBlue`, `PortalsGreenPink` | `portal_marker` with a pair id | One scene, two colours |
| `Boost` / `SpeedPU` (Lolli) | `powerup_marker` + view | |
| `GameManager` | Autoloads `Game`, `Settings`, `Api` | No per-scene manager; see MIGRATION.md phase 2 |
| `MainUI`, `XPBar`, `EndingXPBar` | `src/ui/hud/*`, `src/ui/results/*` | |
| `menus/*` (main menu, in-game menu, sessions, slots, leaders, audio, inputs) | `src/ui/menus/*` | One `Theme` for all |
| `MainBG`, `Mountains_BG`, `Level` | `levels/backgrounds/*`, `levels/level_base.tscn` | Parallax layers; a base scene every level inherits |
| `Portal_16` (pack) | `src/game/fx/portal_fx.tscn` | Our particles |

## Scripts to Godot modules

| Unity (`Assets/Scripts/`) | Godot (`apps/blockbro/src/`) |
| --- | --- |
| `MainPlayer/*`, `Block.cs`, `Key.cs`, `Door.cs`, `KeyDoor.cs`, `Portal.cs`, `Interactables/*`, `PowerUps/*` | `sim/` (rules) + `game/` (views) |
| `GameManager/*` (state, timer, scene graph, sessions, stats) | `sim/run.gd` (timer as ticks), `autoload/game.gd` (flow), `net/` (sessions, stats) |
| `Utils/RaycastUtils.cs`, `FrontFaceCheck.cs` | Replaced by sim collision queries |
| `Inputs/*` | `input/` (Input Map → mask) and `ui/menus/controls` |
| `Menus/*`, `MainUI/*`, `EndingStatsPage.cs`, `LoadingScreen.cs` | `ui/` |
| `Menus/TouchControls/*` | `input/touch_controls.tscn` |
| `AudioManager.cs`, `Sound.cs` | `audio/` driven by sim events |
| `Requests/*` (`BlockBroRequests`, `Endpoints`, `Messages`) | `net/api_client.gd` and DTOs generated from `packages/contracts` |
| `Requests/SteamWebAuth`, `Steamworks.NET/*` | `net/auth/` (guest on web; GodotSteam on desktop, phase 8) |
| `Spaceship/*` | Dropped (string scrambling; not security) |
| `Tags/*` | Godot groups and typed constants |
| `Version.cs` | `ProjectSettings` `application/config/version`, shown in the pause menu with the git hash |

## Data

| Unity repo file | New home |
| --- | --- |
| `api/src/data/adventuremode-scenes.json` (door graph, base XP, difficulty, target time, author) | `apps/blockbro/data/levels.json` (graph, targets) and the server's copy generated from it. The `author` field stays out of the public repo unless each author agrees |
| `api/src/data/player-level.json` (XP thresholds) | `packages/contracts` (shared by server and game) |
| `ProjectSettings/InputManager`, `BlockBroInputActions.inputactions` | `project.godot` Input Map |
| `api/` (Fastify, Drizzle schema, routes, tests) | `apps/server`, `packages/db`, `packages/contracts` (phase 4) |

## Not ported

- Demo scenes and unused files from the third-party packs (about 2,900 files).
- `Development/`, `Editor/`, URP settings and volume profiles (Godot has its own equivalents).
- Unity tests (`Assets/Tests/*`): rewritten against the sim and the CLI.
- `Scenes/Template.unity`, `TestMap*.unity`, `UISandBox.unity`: a Godot template level replaces them.
- The idea-board link in the old README: it is editable by anyone with the link and stays out of
  the public repo.
