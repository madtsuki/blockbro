---
name: verify-godot-change
description: Check that a change to the BlockBro Godot project imports, formats, lints, passes its tests and replays, headless, before calling it done. Use after editing any .gd, .tscn, .tres or project.godot file, or when asked to verify or test the game.
---

# Verify a Godot change

Headless Godot often exits 0 after a script error, so every step reads the log as well as the exit
code (docs/standards/GODOT.md, "Tools"). The `pnpm` wrappers do this; the raw commands are listed so
an agent can run one step alone.

Setup (Godot 4.7.2, the formatter, `GODOT_BIN`): apps/blockbro/README.md.

## Steps

1. **Addons and import** (needed on a fresh checkout and after adding assets):
   `pnpm --filter @blockbro/game addons` then `pnpm --filter @blockbro/game godot:import`
2. **Format and lint**: `pnpm --filter @blockbro/game format:check` and
   `pnpm --filter @blockbro/game lint`.
3. **Sim guard**, if `src/sim/` changed: `pnpm --filter @blockbro/game check:sim`.
4. **Tests and replays**: `pnpm --filter @blockbro/game test`. This runs GUT and every run log in
   `tests/replays/`.
5. **Read the output.** Any `SCRIPT ERROR`, `Parse Error`, `ERROR:` or `WARNING:` that your change
   introduced is a failure, even if the command passed.
6. **Look at it** when the change is visible: `pnpm -s game:cli observe --format ascii` for the sim,
   or run the web export (`pnpm --filter @blockbro/game export:web`) and take a screenshot.

## When a replay fails

- If the change was meant to change results (a sim or tuning change), re-record only the affected
  replays with `pnpm --filter @blockbro/game replays:record -- <level>` and write the reason in the
  commit and the changeset.
- If it was not meant to (refactor, view, UI, events), the change is wrong. Find the first differing
  tick with `pnpm -s game:cli replay diff <old.ndjson> <new.ndjson>`.
