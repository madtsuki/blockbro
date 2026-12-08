---
description: Rules for art, audio and fonts in the Godot project
globs: "apps/blockbro/assets/**"
alwaysApply: false
paths:
  - "apps/blockbro/assets/**"
---

# Assets

The repository is public and AGPL-licensed. Every asset in it must be ours or under a licence that
allows redistribution in a public repository.

- **Every folder of assets has a `LICENSE.md`** that names the author or source, the licence, and
  the date it was checked. No licence file, no merge.
- **Never commit Unity Asset Store content**, even if it was bought. Its licence allows shipping it
  inside a built game, not publishing the files. The Unity project's third-party packs are listed
  in docs/ASSETS.md with what replaces each.
- **CC0 or our own work** is preferred. CC-BY is fine with the credit in `LICENSE.md` and on the
  website's credits page. Nothing non-commercial (NC) or share-alike that conflicts with shipping.
- **Source files stay out of the game folder.** Layered sources (`.psd`, `.aseprite`, `.kra`) live in
  `art-src/` at the repo root, which Godot never imports; exported PNGs go in `assets/`.
- **Pixel art imports with nearest filtering** (the project default) and no mipmaps.
- **Audio**: `.ogg` (Vorbis) for music and long sounds, `.wav` for short effects. Normalise loudness
  before import.
- **Budget**: the web build's download, compressed, stays under 20 MB. CI prints the size of the
  export; a pull request that adds more than 1 MB says why.
- **Names** are `snake_case`, describe the thing (`block_crate.png`, `door_open.ogg`) and never
  include a person's name.
