# Art sources

To change any of the art, follow the [iterate-art skill](../.agents/skills/iterate-art/SKILL.md):
change the script, re-render, look at the pictures, rebuild the pack and check it in the game.

The game's new art, made with code and painted by PhotoCraft (ArtCraft), so all of it is ours.
Each script sends drawing commands to `photocraft-cli serve` (headless) and writes PNGs; set
`PHOTOCRAFT_CLI` if PhotoCraft is not in `C:\Program Files\ArtCraft\PhotoCraft`. Needs Python 3.

| Folder | Script | Makes |
| --- | --- | --- |
| `scenery/` | `python art-src/scenery/paint.py [asset …]` | Tiles, platform, trees, bush, rock, clouds, sky, parallax backdrop, and the level objects (block, key, door closed and open, button up and down, gate, portal, speed power-up) with `export/objects.json` |
| `characters/` | `python art-src/characters/rig.py [name …] [--anims …]` | Every character (blockbro, capbro, lumberjack, monkey, violet, stevo), all eight animations, with `export/characters.json`, and a contact sheet per character |

`python art-src/pack.py` then builds the game's open art pack, `apps/blockbro/assets/art/`: it
copies the pictures in, writes the manifest, and dresses every level in `apps/blockbro/levels/`
with the kit (grass or stone on top, earth below, darker deep down, outlined edges, trees, bushes
and rocks on open ground, and a sky by the level's `background`). Run it again after changing a
level; a test fails when a level has no scenery.

`characters.json` and `objects.json` are the game manifest's `character`, `characters` and `objects`
entries (format 1): frame size, feet, timing and visible boxes match the original art, so the
files drop in where the private pack's did. `scenery/pcraft/` keeps layered PhotoCraft files of the
scenery for touching up by hand.

The level mock (`scenery/export/mock_level.png`) and the comparison sheets place the private
originals for scale, so git ignores them.

The art these scripts make is under CC BY 4.0 (see `apps/blockbro/assets/art/LICENSE.md`); the
scripts themselves are code, under the repository's AGPL-3.0.
