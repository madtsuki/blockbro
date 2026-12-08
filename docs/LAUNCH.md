# Launch and cutover (Gate 4)

Phase 10 of [MIGRATION.md](MIGRATION.md): what must be true before the Unity version is retired,
and the steps to launch. Gate 2 (playable on the web) is in [RELEASE.md](RELEASE.md#gate-2-checklist).

## Every Unity asset accounted for

[tools/unity-inventory.py](../tools/unity-inventory.py) was rerun on 2026-12-08 against
`BlockBro-old` at `f24b284`:

```sh
python -I tools/unity-inventory.py ../BlockBro-old <out-dir>
```

It found the same 487 used files under `Assets/` as [ASSETS.md](ASSETS.md), plus 27 under
`ProjectSettings/`, 514 in all. Where each stands:

| Unity area | Used files | Status in the Godot game |
| --- | ---: | --- |
| Our characters (`BlockBroSprites/MainPlayer`, five skins) | 169 | Ported privately ([PRIVATE_ASSETS.md](PRIVATE_ASSETS.md)): every skin's frames and animations. Builds without them draw each character in code (`src/flow/characters.gd`) |
| Our key and door | 2 | Ported privately; each key and door keeps its key's shape (`src/game/key_mark.gd`) |
| 2D Platformer Tileset: tiles, props, backgrounds, legacy player | 98 | Ported privately: each level's tiles, props, backdrops and the crate. Without them, tiles drawn in code (`src/game/tiles_view.gd`). The legacy player is dropped |
| Simple UI Pack | 9 | Replaced by a Godot `Theme` from `packages/brand` (`src/ui/ui_kit.gd`) |
| Toony Skies | 57 | Ported privately: each level's sky, from its skybox's front face |
| Portal Particle | 11 | Replaced: portals drawn in code, with a burst on the way out (`src/game/juice.gd`) |
| AllIn1SpriteLighting | 4 | Dropped: keys and doors are told apart by shape and number, not glow |
| Rebinding UI | 4 | Replaced by the controls in Options (`src/input/remap.gd`) |
| TextMesh Pro (LiberationSans) | 5 | Replaced by Fredoka (OFL 1.1, `assets/fonts/`) |
| Audio | 4 | Ported privately: the music, jump and running sounds; the rest made in code ([AUDIO.md](AUDIO.md)). Their licence is still unknown (D4) |
| Animations | 13 | Ported privately as frame lists with Unity's frame times, plus squash and stretch in code |
| Backgrounds | 1 | Ported privately with each level's art |
| Scenes | 38 | All 31 levels ported as data (`apps/blockbro/levels/`, graph in `data/levels.json`), menus rebuilt as Godot UI; test and template scenes dropped |
| Prefabs | 27 | Views and level markers ([ASSETS.md](ASSETS.md#prefabs-to-godot-scenes)) |
| Scripts | 35 | Rewritten ([ASSETS.md](ASSETS.md#scripts-to-godot-modules)) |
| Materials, URP and project settings, `Resources/` | 37 | Dropped: Godot's own settings in `project.godot` |

Since 9.2 the original art and audio ship from the private repository, so the cutover no longer
waits on them. Still open: the Simple UI Pack and the portal particles (drawn in code for now), and
the audio's licence (D4).

## Gate 4 checklist

- [ ] Gate 3 passed: no third-party stopgap art left, art and sound in (MIGRATION.md phase 9).
- [ ] Every row above ported, replaced or dropped, with nothing waiting.
- [ ] Production is up (DEPLOY.md): website on the domain (D9), server with `RUN_VERIFIER=on`
      after the first deploy, database backups on.
- [ ] The privacy page reviewed, including that run recordings are public, and
      `NEXT_PUBLIC_CONTACT_EMAIL` set.
- [ ] itch.io page live (RELEASE.md).
- [ ] D8 decided: business model, stores and the pitch. If Steam: the store page, the
      achievements created (STEAM.md), a build on `beta` checked with the Steam client, and Valve's
      build review passed before setting it on `default`.
- [ ] The Unity repository archived (below).

## Launch

1. Merge the last **Version packages** pull request: production deploys, and Steam gets the build
   on `beta` (RELEASE.md).
2. Check the deployed site against the Gate 2 by-hand list once more.
3. Steam, if D8 says so: Steamworks → SteamPipe → Builds → set the build live on `default`, then
   release the store page.
4. Announce with the website's link.

## Archiving the Unity repository

The Unity repository stays private: it holds Asset Store content that cannot be published. Replace
its README with the text below, commit, then GitHub → the repository → **Settings → Archive this
repository**.

```markdown
# BlockBro (Unity, archived)

This is the original Unity version of BlockBro. It is no longer developed: the game was rewritten
in Godot as an open-source project at https://github.com/madtsuki/blockbro, which is played in the
browser.

This repository stays private because it contains third-party assets that cannot be published.
```
