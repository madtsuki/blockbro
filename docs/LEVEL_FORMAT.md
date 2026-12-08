# Level format (format 1)

One JSON file per level: `apps/blockbro/levels/<id>.json`. The id is the Unity scene name in
lower snake case (`Dawn` → `dawn`, `DarkForest` → `dark_forest`, `TheEnd` → `the_end`,
`TwoRealms` → `two_realms`, `GrassLands` → `grass_lands`, `SkywardAscent` → `skyward_ascent`).

All positions and sizes are integer **pixels**. The origin is the top-left corner of the grid, x
grows right, y grows **down**. One tile is 32 × 32 px. `at` is always the entity's **centre**;
`spawn` is the player's feet. `src/sim/sim_world.gd` reads the file (`SimWorld.from_level`);
entity sizes are constants in `src/sim/sim_const.gd`. Tests also build worlds from ASCII rows
(`SimWorld.from_ascii`), where `B` places a block and `K` key 1 centred in their tile, and `D` a
door for key 1 (exit 1) standing on the tile's bottom edge.

```json
{
  "format": 1,
  "name": "Dawn",
  "background": "forest",
  "rows": ["#.....#", "#..P..#", "#######"],
  "spawn": [112, 48],
  "blocks": [[200, 40]],
  "keys": [{ "at": [300, 50], "number": 1 }],
  "doors": [{ "at": [400, 32], "keys": [1], "exit": 1 }],
  "buttons": [{ "at": [500, 92], "gates": [0] }],
  "gates": [{ "at": [600, 48], "size": [32, 96], "travel": [0, -96] }],
  "portals": [{ "at": [700, 48], "pair": 0, "colour": "red" }],
  "powerups": [{ "at": [800, 60], "kind": "speed" }]
}
```

| Key | Meaning |
| --- | --- |
| `format` | Always 1 |
| `name` | Display name (the Unity scene name, spaced if it reads better: "Dark Forest") |
| `background` | `forest`, `cave`, `snow`, `mountains` or `sky` (from the Unity backdrop; `forest` if unknown) |
| `rows` | Terrain, top row first, all the same length. `#` solid, `.` empty. Only tiles the player collides with are solid; decoration is dropped. `P` is allowed in hand-written levels as the spawn tile; generated levels use `spawn` instead |
| `spawn` | The player's **feet** at the start (bottom centre of its collider). Either `spawn` or one `P` in `rows`, not both; a `P` tile puts the feet at the middle of the tile's bottom edge |
| `blocks` | Each block's centre. A block is 32 × 32 px |
| `keys` | Centre and key number (1–9). A key is 24 × 16 px |
| `doors` | Centre, the key numbers it opens for, and `exit`: which door slot it is (1, 2 or 3; Unity's `door1..door3`). Where an exit leads is in `data/levels.json`. A door is 32 × 64 px and is not solid |
| `buttons` | Centre and the indexes (into `gates`) of the gates it moves. A button is 32 × 8 px, sits on the floor, and is pressed while a block or the player rests on it |
| `gates` | Closed position (centre), size, and `travel`: the offset from closed to fully open. Gates are solid and move smoothly between the two |
| `portals` | Centre, `pair` (exactly two portals share each pair number) and `colour` (`red`, `blue`, `green`, `pink`). A portal is 32 × 64 px |
| `powerups` | Centre and `kind` (`speed`, the Unity lolli). 20 × 20 px |

Every list may be empty or missing. Unity units convert at 32 / 2.5 = 12.8 px per unit (a Unity
grid cell is 2.5 units, one tile).

## data/levels.json

The door graph, from `api/src/data/adventuremode-scenes.json` in the Unity repo:

```json
{
  "format": 1,
  "start": "dawn",
  "levels": {
    "dawn": {
      "name": "Dawn",
      "exits": ["mirage", "origins"],
      "difficulty": 1,
      "base_xp": 100,
      "target_ticks": 600,
      "in_adventure": true
    }
  }
}
```

- `exits[n - 1]` is where door `exit: n` leads: a level id, `"end"` (the results screen; Unity's
  `EndingStatsPage`), or `null` (Unity's `None`).
- `difficulty` is a number as in Unity (1, 1.5, 3.5…); `base_xp` an integer.
- `target_ticks` is Unity's target time in ms × 60 / 1000, rounded to the nearest tick.
- `in_adventure` is false for levels not in the Unity graph (Caves, Mistwood, Portalglade).
- No `author` field.
- Keys sorted by id; output stable (same input, same bytes).
