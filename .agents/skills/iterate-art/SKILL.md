---
name: iterate-art
description: Change BlockBro's art (a character's look or animation, a level object, the tiles, props, skies or a level's scenery) and check it in the game. Use when asked to fix, polish, restyle or add art or animation frames, or when something looks wrong in the game's pictures.
---

# Iterate on the art

All the game's art is drawn from code in `art-src/` and painted by PhotoCraft (ArtCraft), then
copied into the game's open art pack, `apps/blockbro/assets/art/` (CC BY 4.0). Never edit the pack
by hand: change the scripts, re-render, rebuild the pack, look at it in the game.

Needs PhotoCraft (`C:\Program Files\ArtCraft\PhotoCraft`, or `PHOTOCRAFT_CLI`), Python 3 and Godot
(`GODOT_BIN`). The scripts drive `photocraft-cli serve` headless; nothing opens.

## The loop

1. **Find the code.** Characters: `art-src/characters/rig.py`. Everything else (tiles, props, skies,
   block, key, door, button, gate, portal, power-up): `art-src/scenery/paint.py`. Level scenery
   (which tile goes where, props, sky): `art-src/pack.py`.
2. **Change it, then render only what changed:**
   - `python art-src/characters/rig.py <character …> --anims run,run_carry` (frames, the
     character's contact sheet and `characters.json`). `--jobs 6` renders in parallel.
   - `python art-src/scenery/paint.py <asset …>`.
3. **Look at the pictures, at full size, before going further.** Read the PNGs (they are images):
   - `python art-src/characters/strip.py <character> <animation>` → `export/strip_*.png`, every
     frame of one animation side by side.
   - `python art-src/characters/lineup.py <animation>_<NN>` → one frame of every character, to
     keep them matching.
   - `export/sheet_<character>.png`, all eight animations at half size.
4. **Rebuild the pack:** `python art-src/pack.py`, then `pnpm --filter @blockbro/game godot:import`.
5. **Look at it in the game** (opens a window for a few seconds):
   - `pnpm --filter @blockbro/game art-review -- play <out.png> <character>`: plays Playground in
     real time (stands, walks to the block, picks it up, runs and jumps with it) and saves every
     6th frame in a grid. The run is facing left, so it also shows the mirrored frames.
   - `pnpm --filter @blockbro/game art-review -- levels <folder> [level ids]`: each whole level
     with its scenery (all levels by default).
6. **Check and ship:** `pnpm --filter @blockbro/game test` (a test fails if the pack misses a
   character's animation, an object, or a level's scenery or sky), plus the
   [verify-godot-change](../verify-godot-change/SKILL.md) steps if any `.gd` changed, and a
   changeset. Commit `art-src/` and `apps/blockbro/assets/art/` together.

Show the user the strip, lineup or in-game grid with each change: animation problems are easiest to
agree on from pictures.

## Characters: how rig.py works

- **Frames** are 300 × 256, facing right; the game mirrors them for left. The feet stand at
  `FEET` (146, 192) and the body is drawn so `character.body_height` (160 px) fills the hitbox.
  Keep these, or the character floats, sinks or changes size in the game.
- **Animations and timing** are in `ANIM_SPEC`: idle 8 frames, run 10, rise 3, fall 3, each also
  `_carry`. The game picks the animation (`entity_view.gd`, `animation_for`); a missing one falls
  back to idle.
- **Looks** are in `OUTFITS`, one entry per character: skin, hat kind, hair, shirt or dress,
  trousers, boots and extras (beard, tail, bow, mustache, belly patch). The shared body parts are
  `boot`, `leg`, `hand`, `torso`, `head`, `hair_back`, `headwear` and `tail`.
- **Motion** is in `poses(anim)`: one dictionary of pose values per frame. `frame()` draws back to
  front: tail, back hair, far hand, far leg and boot, near leg and boot, torso, head, hat, near
  hand. The values:
  - `body_dy` bob, `lean` (degrees about the feet), `torso_sx`/`torso_sy` squash and stretch;
  - `head_dy`, `head_deg` head lag; `flutter`, `hair`, `tail`, `spin` follow-through (cap tuft,
    long hair and bow, Monkey's tail, the propeller);
  - `boots`: `((x, y, degrees) far, (x, y, degrees) near)`; `hands`: `((x, y) far, (x, y) near)`.
- **Facing rules that have bitten before:**
  - The near hand (drawn last, over the body) hangs at the *back* of the body; the far hand
    (darker, drawn first) peeks out *ahead*. Swapped, the body reads as facing left while the head
    faces right.
  - Belly patches, collars and shading sit toward the front (right).
  - In the run each hand swings against the foot on its own side.
  - Carry poses hold both fists out in front at belly height (`carry_hands`), the near one on the
    block's side and the far one behind it. The game draws the block there itself, behind the
    character, at 0.4 size, 9 px ahead and 5 px below the hitbox's middle (`play.gd`,
    `CARRIED_SCALE`, `CARRIED_FORWARD_PX`, `CARRIED_DOWN_PX`), so the near fist shows over it. The
    block does not bob, so the fists cancel `body_dy`. Move the fists and the `CARRIED_*` offsets
    together. Do not paint the block into the frames.
- **Every character shares the body and the motion,** so a pose change reaches all six. Check the
  lineup after any change to `poses()`, and every character's sheet after a change to a shared
  part.

## Scenery and objects: how paint.py and pack.py work

- Each `@asset` in `paint.py` paints one PNG into `art-src/scenery/export/` and keeps a layered
  `.pcraft` in `pcraft/` for touching up by hand in PhotoCraft. Tiles are 256 × 256 and are drawn
  at 32 px in the game; level objects are drawn fitted to their hitbox, and `OBJECTS` gives the
  part of each picture that is visible (written to `export/objects.json` by the `block` asset).
- `pack.py` dresses each level from its `rows`: the top tile where open air is above, the fill
  tile below, darker 3+ tiles from the air, outlined open edges, props on open ground away from
  doors, keys, blocks and the spawn, and the sky by the level's `background` (`THEMES`, `PROPS`,
  `SKIES`). It is deterministic: rerun it after any level edit.
- The gate is a tile repeated over the gate; the portal is white and tinted each pair's colour in
  the game, so paint it in whites and greys.

## PhotoCraft gotchas

- `paint.stroke` fails on a shape layer: add a pixel layer first (`layer.new.layer`).
- A new layer above a clipping group joins it: unclip it with `layer.setProps {"clipped": false}`
  (rig.py's `commands()` does this for you).
- `file.placeEmbedded` is off in automation: place pictures with the `doc.place` method.
- `photocraft-cli run` overflows the Windows command line: always use `serve` over stdin.
- `bumpy()` circles wobble on purpose (foliage, rocks); use `oval()` for clean ellipses.
- `photocraft-cli commands <id>` lists a command's parameters.

## Never

- Commit pictures that show the private original art (the level mock and `compare_*` sheets are
  git-ignored for this reason), or anything from the Unity Asset Store.
- Recreate another game's characters; keep each character original (Stevo keeps a blocky head but
  his own look).
