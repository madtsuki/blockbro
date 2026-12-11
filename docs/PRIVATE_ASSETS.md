# Private assets

The original game's art, animation and audio come from a **private** repository,
[madtsuki/blockbro-assets](https://github.com/madtsuki/blockbro-assets), and are copied into the
game at build time. None of those files may be committed here: this repository is public, and most
of the art is Unity Asset Store content, licensed to ship inside a built game but not to be
published as files ([ASSETS.md](ASSETS.md#licence-status)).

**Since 2026-12-10 the game draws its own art instead**, from the open pack in
`apps/blockbro/assets/art/` (made from the code in [art-src/](../art-src/README.md)): the
characters, the block, key and door, buttons, gates, portals and the power-up, and every level's
scenery and sky. The game still reads the
private pack's **audio**, and reads its art only if the open pack is missing. The table below is
what the private pack holds.

## What the game uses from it

| What | From the Unity project | Drawn by |
| --- | --- | --- |
| Each level's tiles, props and backdrops, in Unity's draw order, under and over the level's objects | The scene's sprite renderers and tilemaps (2D Platformer Tileset) | `LevelArtView` (`src/game/level_art_view.gd`) |
| Each level's sky | The skybox's front face (Toony Skies) | `Play`, on a canvas layer behind the level |
| Every character's idle, run, rise and fall, also while carrying, with Unity's frame times | `BlockBroSprites/MainPlayer` and the sprite libraries | `EntityView` |
| The block, the key and the door, closed and open | The pack's crate, our key and door | `EntityView` |
| The music, looping | `Audio/Background.mp3` | The `Music` autoload |
| The jump sound, and running footsteps that loop while the player runs on the ground | `Audio/jumping.mp3`, `Audio/running.flac` | The `Sfx` autoload |

Volumes and pitches are the ones Unity played them at. Everything else (buttons, gates, portals,
power-ups, the menus, the other sound effects) is drawn or made in code, as before; the Unity
project has no sprites for buttons and power-ups, and portals were a particle effect.

Without the private assets the game has its open art but no music or sound files: forks, and CI
builds until CI can read the private repository, play with the open art in silence.

## The private repository

Its README starts with a warning that it must never be made public. It holds:

- `unity/`: the original files with their `.meta` files, as the record of where everything came
  from. `SOURCES.md` lists each source and its terms.
- `game/`: the files the game reads, made from `unity/` by its `tools/prepare.py` and the level
  converter (below). `game/manifest.json` (format 1) lists the textures, character animations,
  objects and sounds; `game/levels/<id>.json` is each level's art.

## Getting them

`pnpm setup:game` gets them as part of the game's first-time setup
([apps/blockbro/README.md](../apps/blockbro/README.md#setup)), between the addons and the first
import. To get them on their own, for instance after the pin changes:

```sh
pnpm --filter @blockbro/game private-assets
```

`apps/blockbro/private-assets.json` pins the repository and the commit to use. The script copies that commit's `game/` folder into `apps/blockbro/assets/private/`, which git ignores. It uses
your own git credentials, or the GitHub CLI's sign-in over https, and never asks for a password.
Without access it says so and exits 0; `--require` makes that an error. `BLOCKBRO_ASSETS_DIR=<a
checkout of blockbro-assets>` copies from a local checkout instead (for working on the art), and
`BLOCKBRO_ASSETS_URL` clones from another URL (for CI with a deploy key).

Then import (`godot:import`) and build or run as usual. The web export includes them;
`apps/blockbro/export_presets.cfg` keeps them out of the run verifier's build, which draws nothing.

`scripts/check-private-assets.sh` runs in CI and fails if anything under `apps/blockbro/assets/private/`
or `apps/website/public/art/` is ever tracked, or either `.gitignore` line goes missing.

## The website

The website shows the game as it looks with these assets: a wide screenshot of a level behind the
home page's pitch, one for each "How to play" step, the same level behind the play button on
`/play`, BlockBro's idle animation, and the door on the 404 page. The share cards that link
previews show (`apps/website/components/ShareCard.tsx`) use the same level screenshot with
BlockBro's first idle frame in front of it. They live in the private
repository's `game/website/` (its `manifest.json`, format 1, lists them with where the player is in
each screenshot), so they come in with `private-assets`; a `.gdignore` keeps Godot from importing
them.

They are rendered by the game itself, from the `dawn` level:

```sh
pnpm --filter @blockbro/game website-art -- --out "$PWD/../blockbro-assets/game/website"
```

(`--out` takes an absolute path; this one assumes `blockbro-assets` is checked out beside this
repository and the command runs from its root.)

This opens a window (rendering needs a display), plays out each scene, saves the pictures and
closes. Commit them in `blockbro-assets` and pin the new commit as below.

`apps/website/scripts/copy-art.mjs` runs before `dev` and `build` and copies them into
`apps/website/public/art/`, which git ignores. The Asset Store scenery is only ever served flattened
into those screenshots, never as its own files; the character frames and the door are ours.
Without them the website, share cards included, draws its pixel-art stand-ins, as before.

## In CI

The builds that ship to players (the website and itch.io exports in `deploy-website.yml`, the Steam
builds in `steam.yml`) run `scripts/private-assets-ci.sh`, which clones the private repository with
a read-only deploy key from the `BLOCKBRO_ASSETS_DEPLOY_KEY` secret. Until that secret exists they
build with the stand-ins. `ci.yml` never installs them: its builds are uploaded as artifacts, which
anyone can download from a public repository.

To set it up: make an SSH key pair, add the public key to madtsuki/blockbro-assets as a read-only
deploy key, and the private key to this repository as the `BLOCKBRO_ASSETS_DEPLOY_KEY` secret.

## Changing them

1. In `blockbro-assets`, change `unity/` or `tools/prepare.py`.
2. Regenerate the level art from a checkout of the Unity project:

   ```sh
   pnpm --filter @blockbro/unity-level-converter convert -- --unity ../BlockBro-old --out apps/blockbro --art ../blockbro-assets
   ```

   `--art` writes `game/levels/`, `game/sprites.json` and `game/textures.json` there, and refuses a
   folder inside this repository.
3. Run `python tools/prepare.py` there (it needs `ffmpeg`), commit, and push.
4. Here, set the new commit in `private-assets.json` and run `private-assets` again.

## Licences

Shipping Asset Store art inside the built game is what its licence allows; publishing the files is
not, hence the private repository. The audio's source and licence are still unknown (D4 in
[MIGRATION.md](MIGRATION.md)): it ships because the original game shipped it, and should be
replaced if its source cannot be found.
