---
"@blockbro/game": minor
"@blockbro/unity-level-converter": minor
---

The game uses the original art, animation and audio when the private assets are installed (`pnpm --filter @blockbro/game private-assets`, docs/PRIVATE_ASSETS.md): each level's tiles, props, backdrops and sky, animated characters, the block, key and door, the music, and the jump and running sounds. Without them it draws its stand-ins as before. The level converter's `--art` writes each level's art to a checkout of the private repository.
