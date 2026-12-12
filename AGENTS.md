# AGENTS.md: BlockBro

The contract for humans and coding agents working on BlockBro. Game rules live in
[docs/GDD.md](docs/GDD.md); this file says how the game is built. It follows the madtsuki playbook.
If a change would break a rule here, stop and raise it instead.

Scoped rules live in [.agents/rules/](.agents/rules) and load by path; skills live in
[.agents/skills/](.agents/skills). Run `pnpm install` (or `pnpm setup:agents`) once to generate the
entry points your tool reads (`CLAUDE.md`, `.claude/`, `.cursor/`); they are gitignored. Edit this
file and `.agents/`, never the generated ones.

## 1. Non-negotiables

1. **Playable in a browser from one link.** Desktop and Steam builds come from the same Godot
   project, never a fork.
2. **A headless simulation core.** `apps/blockbro/src/sim/` is pure GDScript: a fixed 60 Hz tick,
   integer maths, seeded RNG kept in state, domain events out. Rendering, audio, input, UI and the
   network never write to it ([.agents/rules/sim.md](.agents/rules/sim.md)).
3. **Deterministic per level run.** Same level, seed and input log give the same hashes on desktop
   and web.
4. **A level run is its input log.** Times, XP, ghosts, replays and bug reproduction derive from the
   log. The server trusts a time only after replaying its log.
5. **Agent-first.** An agent can start a level, step, observe (JSON and ASCII), act, and load or diff
   a run log from the command line with no window and no GPU.
6. **Every report is reproducible.** A report carries the run log to its marker tick.
7. **Fair and safe.** Nothing bought changes a time or a leaderboard place. Pseudonymous player ids,
   a retention period for logs, erasure by player id.
8. **Ours to publish.** The repository is public and AGPL; every asset is ours or openly licensed
   ([.agents/rules/assets.md](.agents/rules/assets.md)).

## 2. Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Game engine | Godot 4.7.2, GDScript, statically typed | Open source, small web exports, a scene and tilemap editor for hand-built levels, desktop exports for Steam |
| Simulation | Pure GDScript classes (no Node, no engine physics) | Determinism across native and WebAssembly; runs headless for tests, the CLI and server-side verification |
| Rendering | Godot 2D, Compatibility renderer | The only renderer the web export supports; enough for 2D |
| Input | Godot Input Map → one input mask per tick | Keyboard, gamepad, touch and replays produce the same thing |
| Server | Fastify 5 + Zod on Vercel Fluid compute | Ported from the Unity-era API; small JSON endpoints suit serverless |
| Database | Postgres (Neon) + Drizzle | Same as Kensai and the Unity-era API |
| Website | Next.js on Vercel, Tailwind CSS v4, shadcn/ui | Same as Kensai; hosts the web build at `/play` |
| Monorepo | pnpm workspaces + Turborepo + changesets | Same as Kensai |
| Desktop | Godot desktop export + GodotSteam *(phase 8)* | Steam login and achievements on desktop only |

Considered and rejected: staying on Unity (licence and heavy web builds), Phaser like Kensai (no
level editor, weaker stacking physics for this game), a Go server (rewrites working TypeScript).

## 3. Layout

```text
apps/
  blockbro/            Godot project (package @blockbro/game)
    project.godot
    src/
      sim/             PURE: step(state, mask) -> events. No Node, physics, clock or I/O
      level/           level scenes and data files -> SimWorld, Tuning (read-only data for the sim)
      runlog/          run logs (§4): record a run, save and read it, replay and compare
      game/            nodes that draw sim state with interpolation; never write it
      input/           devices -> input mask per tick
      audio/           reacts to sim events
      ui/              menus and HUD (Control scenes) using the shared Theme
      net/             typed HTTP client for apps/server
      persist/         device-only options, bindings, offline run queue
      flow/            the adventure run, XP, characters (plain data and rules for the screens)
      autoload/        the few global singletons: Game (screen flow), Settings (device choices),
                       Api (the server: account, uploads, leaderboards), Sfx (sound effects)
    levels/            one JSON file per level (docs/LEVEL_FORMAT.md)
    data/              tuning.json, levels.json (graph, target times), brand.json (generated)
    assets/            art, audio, fonts; a LICENSE.md in every folder
    tools/             cli.gd (agent verbs), check_sim.gd, level tools
    tests/             unit/, replays/ (solution and regression run logs)
  server/              Fastify API (package @blockbro/server)
  website/             Next.js site (package @blockbro/website)
packages/
  config/              shared tsconfig and ESLint
  contracts/           Zod schemas for every API request and response
  db/                  Drizzle schema and migrations
  brand/               design tokens for the website and the game Theme
tools/                 repo-level tools: mcp/ (the MCP server, §5), the Unity level converter
art-src/               layered art sources; never imported by Godot
docs/                  GDD, standards, plans
```

Layers depend downward only: `ui`, `game`, `audio`, `net` → `runlog`, `sim` and `level`;
`runlog` → `sim` and `level`; `level` → `sim`; `sim` depends on nothing.

## 4. Run log

NDJSON, one record per line, each with a `type` (`src/runlog/run_log.gd`): `header` (log format,
game version and commit, sim version, tuning hash, level id and content hash, seed, platform),
`input` (`tick`, `mask`; on change only), `ev` (`tick`, `name`, `data`), `hash` (state hash every
60 ticks), `marker` (report, restart, bookmark), `end` (ticks, result, final hash). The inputs alone
reproduce the run. Logs carry no names or personal data.

## 5. Agent interface

`godot --headless --path apps/blockbro --script res://tools/cli.gd -- <verb>`, wrapped as
`pnpm -s game:cli <verb>` (`-s` keeps the output to the CLI's own JSON). `help` lists the verbs:
`level new --level <id> [--seed]`, `step [--ticks] [--inputs RIGHT*30,RIGHT+JUMP*12]`,
`act --mask RIGHT+JUMP [--ticks]`, `observe [--format json|ascii]`, `replay load <log>`,
`replay seek <tick> [--truncate]`, `replay diff <a> <b>`. The session is a run log
(`--log`, default `user://cli/session.ndjson`): each call replays it, acts and saves it. ASCII
observation stays under about 3 KB. `fuzz --runs` comes with the fuzzer in phase 2.

`pnpm -s mcp` starts an MCP server on stdio (`tools/mcp`, Node 22.18 or later) with one tool per
verb: `level_new`, `step`, `act`, `observe` (ASCII by default), `replay_load`, `replay_seek` and
`replay_diff`. Each call runs the CLI once and takes the same `log`; relative paths are read from
the repo root. A non-zero exit comes back as a tool error with the CLI's output and stderr. Calls
run one at a time, each stopped after 60 s (`BLOCKBRO_MCP_TIMEOUT_MS`). Godot comes from
`GODOT_BIN` or `PATH`, as for the CLI. To add it to an MCP client, with `<repo>` the checkout's
absolute path:

```json
{
  "mcpServers": {
    "blockbro": { "command": "pnpm", "args": ["-s", "--dir", "<repo>", "mcp"] }
  }
}
```

On Windows, a client that cannot start `pnpm` directly needs `"command": "cmd"` and
`"args": ["/c", "pnpm", "-s", "--dir", "<repo>", "mcp"]`.

## 6. Testing

- GDScript unit tests (GUT) for the sim, level loading and UI logic. Godot standards:
  [docs/standards/GODOT.md](docs/standards/GODOT.md).
- Solution replays: every level, every door, replayed to their hashes on every pull request.
- Fuzz: random-input runs per level; no error, no out-of-range value, nothing outside the level.
- Determinism check: the replays produce the same hashes in a native headless run and in the web
  build (nightly).
- Server, website and the MCP server: Vitest; website end-to-end with Playwright.

## 7. Device-only state

Options, bindings, chosen character and the offline run queue live in `user://`
(IndexedDB on the web), never in the sim, the run header or the log.

## 8. Definition of done

The pull request template lists it ([.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md)).
In short: deterministic, events for what players notice with a sound and a visual, observable from
the CLI, not by colour alone, works on keyboard, gamepad and touch, docs and a changeset in the
same pull request.

## 9. Commands

Commands land with the phase that adds them ([docs/MIGRATION.md](docs/MIGRATION.md)).

| Task | Command | Phase |
| --- | --- | --- |
| Install, and generate agent entry points | `pnpm install` | 0 |
| Check agent files and doc links | `pnpm check:agents`, `pnpm check:links` | 0 |
| Lint, typecheck, test everything | `pnpm lint`, `pnpm typecheck`, `pnpm test` | 0 |
| Game setup: install Godot 4.7.2 and the formatter ([apps/blockbro/README.md](apps/blockbro/README.md)), then fetch addons and private assets ([docs/PRIVATE_ASSETS.md](docs/PRIVATE_ASSETS.md)) and run the first import | `pnpm setup:game` | 1 |
| Open the game in the editor | `godot --editor --path apps/blockbro` | 1 |
| GDScript format and lint (GDQuest GDScript-formatter) | `pnpm --filter @blockbro/game format`, `… lint` | 1 |
| Sim guard: banned APIs in `src/sim/` | `pnpm --filter @blockbro/game check:sim` | 1 |
| GDScript tests (GUT) and replays | `pnpm --filter @blockbro/game test` | 1 |
| Agent CLI | `pnpm -s game:cli <verb>` (`help` lists verbs) | 1 |
| MCP server for the agent CLI (stdio; client config in §5) | `pnpm -s mcp` | 7 |
| Run verifier: export it, then judge a run log ([docs/VERIFY.md](docs/VERIFY.md)) | `pnpm --filter @blockbro/game export:verifier`; `godot --headless --path apps/blockbro -- --verify <log> --level <id> --exit <n> --ticks <n>` | 7 |
| Web export, serve it, browser determinism check | `pnpm --filter @blockbro/game export:web`, `… serve:web`, `… spike:web` | 1 |
| Desktop builds ([docs/DESKTOP.md](docs/DESKTOP.md)) | `pnpm --filter @blockbro/game export:windows`, `… export:macos`, `… export:linux` | 8 |
| Convert the Unity levels ([tools/unity-level-converter](tools/unity-level-converter/README.md)) | `pnpm --filter @blockbro/unity-level-converter convert -- --unity <BlockBro-old> --out apps/blockbro` | 3 |
| Build the shared packages (the server and tests import their `dist/`) | `pnpm build` | 4 |
| Copy the game's level graph into the API contracts | `pnpm --filter @blockbro/contracts sync-levels` | 4 |
| Database migration after a schema change (never `push`) | `pnpm --filter @blockbro/db generate --name <change>` | 4 |
| Apply migrations (`DATABASE_URL_UNPOOLED` or `DATABASE_URL`) | `pnpm --filter @blockbro/db migrate` | 4 |
| Local Postgres for the server, and its `.env` | `docker compose -f apps/server/docker-compose.yml up -d`, `cp apps/server/.env.example apps/server/.env` | 4 |
| Server locally (builds the packages, applies migrations, watches) | `pnpm --filter @blockbro/server dev` | 4 |
| Smoke-test a running server: play an adventure run through the API ([docs/DEPLOY.md](docs/DEPLOY.md)) | `pnpm --filter @blockbro/server smoke <url>` | 4 |
| Brand tokens: regenerate the CSS, the game's `data/brand.json` and font | `pnpm --filter @blockbro/brand generate` | 5 |
| Website locally (with the web build) | `pnpm --filter @blockbro/website dev` | 6 |
| Website smoke test (Playwright, after `… build`) | `pnpm --filter @blockbro/website test:e2e` | 6 |
| Rebuild the open art pack (`assets/art/`) after changing `art-src/` or a level ([art-src/README.md](art-src/README.md)) | `python art-src/pack.py` | 8 |
| Re-render the website's pictures, share cards and icons from the art pack (opens a window) | `pnpm --filter @blockbro/game website-art` | 8 |
| Review the art in the game: whole levels, or a character played in real time ([iterate-art skill](.agents/skills/iterate-art/SKILL.md)) | `pnpm --filter @blockbro/game art-review -- levels <folder>`, `… art-review -- play <out.png> <character>` | 8 |
| Changeset | `pnpm changeset` | 0 |

## 10. Working in this repo

- Stacked pull requests, one concern each, following the phases in [docs/MIGRATION.md](docs/MIGRATION.md). A sim change
  is separate from a client change where possible.
- Only one session edits `src/sim/` at a time. Measure (fuzz, replays) from a clean checkout of a
  commit, not a tree someone is editing.
- Godot files are text: edit `.gd` freely; edit `.tscn`, `.tres` and `project.godot` only following
  [.agents/rules/godot-files.md](.agents/rules/godot-files.md), and open the project headless
  afterwards to check it still loads.
- Commit messages and pull requests carry no tool attribution lines.
