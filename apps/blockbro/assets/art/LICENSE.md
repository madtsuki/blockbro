# Art

The game's art: the six characters and their animations, the level objects (block, key, door, button, gate, portal, power-up), the
terrain tiles, the props and the skies, and each level's scenery (`levels/`).

- **Author:** the BlockBro project. Every picture is drawn from code in [art-src/](../../../../art-src)
  and painted with PhotoCraft; no picture is taken from anyone else's work.
- **Licence:** [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
  (CC BY 4.0), decision D3 in [docs/MIGRATION.md](../../../../docs/MIGRATION.md). Anyone may share and
  adapt the art, also commercially, with credit to "the BlockBro authors" and a link to the licence.
  The code that draws it, in `art-src/`, is under the repository's AGPL-3.0 like all code.
- **Made by:** `python art-src/pack.py`, which copies the pictures out of `art-src/` and writes
  `manifest.json`, `sprites.json` and `levels/`. Change the scripts in `art-src/` and run it again;
  do not edit these files by hand.
- **Checked:** 2026-12-10.
