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
pnpm --filter @blockbro/game addons   # pinned third-party addons (GUT) into addons/
pnpm --filter @blockbro/game private-assets   # the original art and audio, if you can read the private repo
pnpm --filter @blockbro/game godot:import   # first import; builds .godot/
```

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
