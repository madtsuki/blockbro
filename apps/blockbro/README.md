# BlockBro: the game

The Godot 4.7 project. Standards: [docs/standards/GODOT.md](../../docs/standards/GODOT.md) and
[AGENTS.md](../../AGENTS.md).

## Setup

1. Install [Godot 4.7.2](https://godotengine.org/download/archive/4.7.2-stable/) (the standard
   build, not .NET) and put it on `PATH` as `godot`, or set `GODOT_BIN` to its path.
2. Install the [GDQuest GDScript-formatter](https://github.com/GDQuest/GDScript-formatter/releases)
   (version in `.github/workflows/ci.yml`) as `gdscript-formatter`, or set `GDSCRIPT_FORMATTER`.
3. From the repo root:

```sh
pnpm install
pnpm setup:game
```

`setup:game` runs, in order:

1. `addons`: the pinned third-party addons (GUT) into `addons/`.
2. `private-assets`: the original art and audio from the private repository
   ([docs/PRIVATE_ASSETS.md](../../docs/PRIVATE_ASSETS.md)) into `assets/private/`. Without read
   access it says so and carries on; the game then draws its stand-in art and plays no music.
3. `godot:import`: the first import, which builds `.godot/`. A fresh checkout or worktree fails
   with "Identifier not declared" errors until this has run.

Run it again after pulling a change to the addons or the pinned assets commit. Each step is also a
script of its own (`pnpm --filter @blockbro/game <step>`).

Open the editor with `godot --editor --path apps/blockbro`. The first time Godot opens the project
it writes a `.uid` file next to each script; commit them.

## Commands

| Task | Command |
| --- | --- |
| Tests (GUT) | `pnpm --filter @blockbro/game test` |
| Format | `pnpm --filter @blockbro/game format` |
| Format check and lint | `pnpm --filter @blockbro/game format:check`, `… lint` |
| Sim guard: banned APIs in `src/sim/` | `pnpm --filter @blockbro/game check:sim` |
| Agent CLI (from the repo root) | `pnpm -s game:cli help` |
| Web export to `export/web/` (needs the 4.7.2 export templates) | `pnpm --filter @blockbro/game export:web` |
| Serve the web export on http://127.0.0.1:8060 | `pnpm --filter @blockbro/game serve:web` |
| Browser determinism check (`SPIKE_LOG` = a native run log) | `pnpm --filter @blockbro/game spike:web` |

Every command fails on `SCRIPT ERROR`, `Parse Error` or `ERROR:` in Godot's output, not only on
its exit code.
