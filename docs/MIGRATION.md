# Migration plan: Unity to Godot

How BlockBro moves from the Unity project (`BlockBro-old`, last commit `f24b284`) to this monorepo:
a Godot 4 game, a Fastify server on Vercel and a Next.js website. Every asset is accounted for in
[ASSETS.md](ASSETS.md); the game's rules are in [GDD.md](GDD.md); how code is written is in
[AGENTS.md](../AGENTS.md) and [standards/](standards/).

Nothing ships from the Unity project. It stays read-only as the reference until the cutover
(phase 10), then it is archived.

## How the work lands

- **Stacked pull requests.** Each phase is a short stack (two to five pull requests), each one
  concern, each green on CI. Branches are named `phase-N/<topic>`; a pull request's base is the
  one below it. Merge bottom-up; after a merge, rebase the rest of the stack with
  `git rebase --update-refs`.
- **A phase ends at a check**, written below as "Done when". The next phase starts only when it
  passes or the gap is written down with a reason.
- **CI grows with the phases.** Each phase adds its checks to `.github/workflows/ci.yml` in the same
  pull request as the code they check.
- **Playbook gates.** Phase 1 ends at Gate 1 (greenlight: profile decided, determinism spike
  passed). Phase 6 ends at Gate 2 (playable on the web). Phase 9 ends at Gate 3 (release-ready).
  Phase 10 is Gate 4 (launched).

## Decisions needed

Each one blocks the phase named. Recommendations first; nothing below is decided until it is
ticked here and written into the GDD.

| # | Decision | Recommendation | Blocks |
| --- | --- | --- | --- |
| D1 | Gameplay physics: our own deterministic integer sim, or Godot physics bodies | **Decided 2026-12-07: our own sim.** Blocks never rotate in Unity (rotation was frozen), so axis-aligned boxes on a tile grid are enough. It gives verifiable leaderboard times, replays, ghosts and headless tests. Godot physics would feel closer to Unity on day one but cannot replay the same run on another machine | Phase 1 |
| D2 | Level art while ours is drawn | **Decided 2026-12-08: the original art, from a private repository.** The game draws each level with the Unity project's own tiles, props, backdrops and sky, from [madtsuki/blockbro-assets](PRIVATE_ASSETS.md), copied in at build time and never committed here. Builds without it (forks) draw the code stand-ins. Our own tileset (from `tileset_bricks.psd`) can still replace the pack's later | Phase 3 |
| D3 | Licence for our own art and whether layered sources are public | **Decided 2026-12-10: CC BY 4.0.** The new art (every character, the level objects, the tileset, props, skies and each level's scenery) is drawn from code in `art-src/` and committed in `apps/blockbro/assets/art/` under CC BY 4.0; its sources (the scripts, and the layered PhotoCraft files) are public in `art-src/`. The original PSD sources stay private | Phase 2 (first committed art) |
| D4 | Where the Unity music and sound effects came from | Find the source and licence; if unknown, replace them. Since 9.2 the game plays the original music, jump and running sounds from the private repository (D2), as the Unity game did; the other sound effects are made in code ([AUDIO.md](AUDIO.md)) | Phase 5 |
| D5 | Which levels ship | Port all 31 layouts as data (the converter makes it cheap), then curate: fix the four not reachable from Dawn, and cut or rework what playtests say | Phase 3 |
| D6 | Web login | **Decided 2026-12-07 (4.4): guest accounts first.** `POST /v1/players` returns a bearer token and a recovery code, both stored only as SHA-256; the code restores the account on another device, since the token can be lost with browser storage, especially inside itch.io's iframe. Steam login on desktop when the server has a key. Real accounts with Better Auth like Kensai, and linking a guest to Steam, once the website has account pages. **Update 2026-12-10: sign in with madtsuki, the server as the client.** madtsuki.com is an OAuth 2.0 / OIDC provider (Better Auth) and the only account system across madtsuki games; each game's server is its confidential OAuth client and the game client only talks to its own server. `POST /v1/auth/madtsuki/device` runs madtsuki's device flow for the game (client id and secret in the server's env, the device code kept server-side behind an opaque `requestId`), and `…/device/poll` returns `pending`/`slow_down`/`denied`/`expired`, or on approval checks the access token (a JWT for `https://blockbro.madtsuki.com` from BlockBro's client, against madtsuki.com's JWKS) and signs in the account's player, created the first time. Started with a bearer token, the same flow links the account to that guest or Steam player; a madtsuki account that already has a player answers 409, never a merge. The routes exist only with `MADTSUKI_CLIENT_ID` and `MADTSUKI_CLIENT_SECRET`, and `GET /health` tells the game whether they do. (The first cut on 2026-12-09 had the game hold a public client id and post access tokens to `POST /v1/auth/madtsuki`; it was replaced before release.) Linking a guest to Steam is still to come | Phase 4 |
| D7 | GDScript test and format tools | **GUT** for tests (plain GDScript, headless on 4.7) and the **GDQuest GDScript-formatter** for format and lint (gdtoolkit has stalled). Reasons in [standards/GODOT.md](standards/GODOT.md#tools) | Phase 1 |
| D8 | Business model, stores and the pitch | Gate 1 discussion using the playbook's distribution, marketing and monetization pages. Free on the web is the working assumption | Phase 10 |
| D9 | Domain | `blockbro.madtsuki.com`, matching Kensai | Phase 6 |

## Phase 0: foundation and plan

| PR | Contents |
| --- | --- |
| 0.1 `foundation` | Monorepo (pnpm, Turborepo, changesets), CI, `AGENTS.md`, `.agents/` rules and skills, Godot and TypeScript standards, the GDD draft, issue and pull request templates |
| 0.2 `plan` | This plan and the asset inventory |

Done when: both merged; decisions D1 (decided: our own sim) and D7 answered.

## Phase 1: Godot project and the deterministic core (Gate 1)

The riskiest question first: does a GDScript sim give identical hashes in a native build and in the
browser?

| PR | Contents |
| --- | --- |
| 1.1 `phase-1/project` | `apps/blockbro` Godot project: `project.godot` (Compatibility renderer, 60 Hz physics ticks, pixel-art defaults, typed-GDScript warnings as errors), `package.json` wrapping Godot, GUT and the formatter for Turborepo (each wrapper fails on `ERROR:` in the log, not only the exit code), an empty main scene. CI: Godot 4.7.2 via setup-godot, import, format check, lint, tests |
| 1.2 `phase-1/sim-core` | `src/sim/`: fixed-point helpers, `SimState`, `Tuning` from `data/tuning.json`, tile collision, a player that walks and jumps, `hash()`, events. `tools/check_sim.gd` bans engine APIs in `src/sim/` (rules in `.agents/rules/sim.md`). Unit tests |
| 1.3 `phase-1/run-log` | Run log writer and reader (AGENTS.md §4), `replay`, and the agent CLI: `level new`, `step`, `observe` (JSON, ASCII), `act`, `replay load/seek/diff` |
| 1.4 `phase-1/determinism-spike` | Web export preset (single-threaded), a test page that replays a log in the browser and prints hashes, a Playwright check that they match the native headless run over 10,000 ticks of random input |

Done when: the spike passes on CI, or fails and D1 is revisited with what failed. Record the result
in `docs/DECISION.md` (the greenlight memo). **Passed 2026-12-07**: 10,000 ticks, 167 hashes equal,
see [DECISION.md](DECISION.md).

## Phase 2: every mechanic in the sim, drawn

| PR | Contents |
| --- | --- |
| 2.1 `phase-2/blocks` | Carry, throw (run, jump, drop), stacking, standing on blocks; events |
| 2.2 `phase-2/keys-doors` | Keys with numbers, doors with destinations, opening, `level_cleared` |
| 2.3 `phase-2/buttons-portals-powerups` | Buttons and gates, portal pairs, the speed power-up and its respawn |
| 2.4 `phase-2/feel` | Coyote time, jump buffer, variable jump, apex hang, corner correction, each a tuning key with a test pinning it (GDD §6) |
| 2.5 `phase-2/views` | `src/game/`: views that draw sim state with interpolation, the camera, characters' `SpriteFrames` from our sprites, CC0 stopgap tiles (D2), the F1 debug overlay (tick, hash, mask, hitboxes) |
| 2.6 `phase-2/input` | Input Map to mask; keyboard, gamepad and touch controls; remapping storage |
| 2.7 `phase-2/playground` | A hand-built level using every mechanic (`levels/playground.json`), opened by the game, with a state-reading bot that clears it in CI until levels have recorded human solutions |

Assets landing: our character frames (all five wired skins, plus Stevo if wanted), key, door, crate
([ASSETS.md](ASSETS.md#ours-characters)).

Done when: a hand-built test level uses every mechanic, plays in the editor and the web export, and
its solution replay passes in CI.

## Phase 3: levels

| PR | Contents |
| --- | --- |
| 3.1 `phase-3/converter` | `tools/unity-level-converter/`: reads a Unity `.unity` file (YAML), extracts the solid tilemap cells and prefab instances (player spawn, blocks, keys and doors with numbers, buttons and gates, portals, power-ups, backgrounds), and writes `levels/<id>.json` in the level format (docs/LEVEL_FORMAT.md); the mapping table is in the tool's README |
| 3.2 `phase-3/level-data` | The 31 converted levels and `data/levels.json` from the Unity door graph (destinations, difficulty, targets, no author field); the game loads every level as a `SimWorld` and checks it against the graph. Reachability (every door, every key, no frame-exact jumps) is checked by the solution replays of 3.3–3.6 |
| 3.3–3.6 `phase-3/levels-a…d` | About eight levels per pull request, in door-graph order from Dawn. Each with a solution replay per door, recorded by playing it |
| 3.7 `phase-3/graph-fixes` | Vortex (no door leads to it) and Shadowvault (only Vortex leads to it), Caves, Mistwood and Portalglade (not in the graph), Nexus's `None` door: wire in, rework or cut (D5) |

Done when: every level in [ASSETS.md](ASSETS.md#levels) is ported or cut with a reason, and every
door of every kept level has a passing solution replay.

## Phase 4: server

Ports `api/` from the Unity repo and fixes what the review found.

| PR | Contents |
| --- | --- |
| 4.1 `phase-4/packages` | `packages/config` (tsconfig, ESLint, from Kensai), `packages/contracts` (Zod schemas, XP thresholds), `packages/db` (Drizzle schema and migrations, fresh, not `push`) |
| 4.2 `phase-4/server-port` | `apps/server`: Fastify app, env, health, Vercel config; existing tests ported |
| 4.3 `phase-4/server-fixes` | Ownership checks on every player-scoped query; real HTTP status codes; numbers as numbers; level-up cap at the end of the table; `completed` never reset by a later scene |
| 4.4 `phase-4/runs-api` | `/v1` endpoints: guest auth (D6), start run, upload a level run (log + claimed result), adventure progress, leaderboards per level and overall, profile and stats. Results stored as *unverified* until phase 7 |
| 4.5 `phase-4/deploy` | New Neon database, migrations, Vercel project with root `apps/server`, pooled connection string, preview deployments |

Done when: the deployed server passes its tests and a scripted client completes an adventure run
through the API.

Deviation in 4.2: it ports the Unity-era API's platform code and logic (env, the Steam ticket
check, the bearer header, level time checks, the XP level loop, adventure totals, the name
generator) with their tests, but not its `/api/*` routes. No client will call them once the Unity
game is retired, they break [server.md](../.agents/rules/server.md) in the ways 4.3 exists to fix
(actions as `PUT`, errors as 200 with a status in the body, times accepted as strings, sessions
found by id alone), and 4.4 replaces them with `/v1`: porting them meant about 1,000 lines written
to be deleted two pull requests later. 4.3 fixes the ported modules instead, each fix with its test.

Deviation in 4.5: it ships the deploy configuration, the runbook ([DEPLOY.md](DEPLOY.md)) and a
smoke script, not the Neon database or the Vercel project: those belong to the project's accounts
and are created by hand following the runbook. The scripted client runs in-process in CI
(`apps/server/src/scriptedClient.test.ts`) and against a deployment with
`pnpm --filter @blockbro/server smoke <url>` once one exists.

## Phase 5: game flow, UI and sound

| PR | Contents |
| --- | --- |
| 5.1 `phase-5/brand` | `packages/brand` tokens (colours, fonts, sizes) generating the website's CSS and the game's `data/brand.json`, which the game reads to build its `Theme`; the font choice (Fredoka) |
| 5.2 `phase-5/flow` | Autoloads (`Game`, `Settings`; `Api` comes with 5.3), main menu, character select, adventure run (door → next level), pause menu with build version, restart, results screen with XP bar |
| 5.3 `phase-5/net` | The `Api` autoload: typed API client, offline run queue (sent in order, closes refused or left runs), leaderboard and profile screens (rename, recovery code) |
| 5.4 `phase-5/options` | Volume buses, control remapping, reduced motion, shake, text size, colour-blind-safe keys and doors |
| 5.5 `phase-5/audio` | Event → sound table (`docs/AUDIO.md`), buses, sound effects made in code by a small synth (the `Sfx` autoload) until D4 is answered |
| 5.6 `phase-5/teaching` | Dawn as the tutorial, one tip per new verb (walk, jump, pick up, throw, use a key) naming the player's own controls, learnt verbs kept on the device |

Done when: a new player can open the web export, play from Dawn to The End, see their times and XP,
and find themselves on a leaderboard.

## Phase 6: website and the web release (Gate 2)

| PR | Contents |
| --- | --- |
| 6.1 `phase-6/website` | `apps/website` with Kensai's setup (Next.js, Tailwind CSS v4, shadcn/ui), tokens from `packages/brand`, landing page, credits and licences page, privacy page; the `/play` page with a click-to-play gate, `scripts/copy-game.mjs` copying the export into `public/play/`, its cache headers and `/api/*` rewritten to the server |
| 6.2 `phase-6/play` | The deployed site ships the web export that CI builds (`deploy-website.yml`: Godot export, Vercel prebuilt deploy, previews per pull request); the determinism spike also runs in Firefox and WebKit (DECISION.md) |
| 6.3 `phase-6/leaderboards` | Leaderboard pages (the adventure and each level, 50 to a page) and public player pages, read server-side from `BLOCKBRO_API_URL` and checked against the contracts |
| 6.4 `phase-6/release` | Vercel production deploy, the domain (D9), an itch.io page fed by the same export (server URL baked in, CORS), release workflow from changesets ([RELEASE.md](RELEASE.md), with the Gate 2 checklist) |

Done when: the playbook's Gate 2 checklist passes for a single-player game, with skipped items
written down.

## Phase 7: agents and verified runs

| PR | Contents |
| --- | --- |
| 7.1 `phase-7/mcp` | An MCP server exposing the CLI verbs (`tools/mcp`, `pnpm -s mcp`: one tool per verb, ASCII by default, one call at a time, 60 s limit) |
| 7.2 `phase-7/verify-spike` | Where to replay uploaded runs: inside a Vercel function (Godot headless binary + the game's `.pck`, within the function size limit) or a small worker elsewhere. Measure size and replay time; decide. **Decided: inside the server's function** (71 MB build, about 1.4 s for a 10 000-tick run; [VERIFY.md](VERIFY.md)). The game's `--verify` command and the "Verifier" export preset, measured by CI on every pull request |
| 7.3 `phase-7/verify` | Server replays each uploaded run before it counts; mismatches are rejected and logged. `godotVerifier` runs the verifier build on each upload (`RUN_VERIFIER` auto/on/off); our own faults leave a run unverified with the reason logged. Production server deployed from CI with the build (DEPLOY.md); CI drives the real build through the server's code |
| 7.4a `phase-7/ghost-logs` | `GET /v1/level-runs/:levelRunId/log`: a listed (not rejected) level run's log, public, for racing it; the privacy page says so |
| 7.4 `phase-7/ghosts` | Race your best run or a leaderboard run, drawn from its log (GDD §9d): the ghost replays the log in lockstep by the level clock; your best run of each level is kept on the device; **Race** on a level board plays it as practice. The level clock now counts while playing |

Done when: a hand-edited run log with a faster time is rejected by the server.

## Phase 8: desktop and Steam

Desktop export presets (Windows, macOS, Linux), GodotSteam (GDExtension), Steam login linked to the
player's account, achievements from events, a Steam depot upload job. Uses the existing Steam app.

| PR | Contents |
| --- | --- |
| 8.1 `phase-8/desktop` | Export presets and `export:windows`, `export:macos`, `export:linux`; CI exports all three on every pull request, boots the Linux build headless and keeps the builds as artifacts ([DESKTOP.md](DESKTOP.md)) |
| 8.2 `phase-8/steam` | The `Steamworks` autoload reaches GodotSteam's singleton by name: Steam sign-in (a web API ticket to `POST /v1/auth/steam`, else a guest), seven achievements earned from play, kept on the device and set on Steam ([STEAM.md](STEAM.md)) |
| 8.3 `phase-8/depot` | `steam.yml`: on each release (and by hand) exports with GodotSteam's templates (sha256 checked, cached), boots the Linux build to check GodotSteam is in it, then uploads the three depots with SteamCMD and sets the build live on `beta`; stops before the upload without the Steam secrets. `BLOCKBRO_RELEASE_TEMPLATE` points any export at a custom template |

Done when: a desktop build from CI runs through Steam with login and achievements.

## Phase 9: art and polish (Gate 3)

Our tileset, props, block and parallax backgrounds replace the stopgaps (D2); music and sound
(D4); juice (squash and stretch, dust, screen shake, door and key effects); an accessibility,
onboarding and UI pass against the playbook's Gate 3 checklist; playtests recorded with the
playtest issue form.

| PR | Contents |
| --- | --- |
| 9.1 `phase-9/juice` | Squash and stretch on jumps and landings, dust where things land, bursts for keys, doors, power-ups, portals and clears; all view-only and off with reduced motion (GDD §9) |
| 9.2 `assets/private` | The original art, animation and audio from the private repository ([PRIVATE_ASSETS.md](PRIVATE_ASSETS.md)): the converter's `--art`, the fetch script and its CI guard, each level's art and sky, animated characters, the block, key and door, the music, jump and running sounds |

Done when: no third-party stopgap art is left, and Gate 3 passes.

## Phase 10: cutover and launch (Gate 4)

- Rerun `tools/unity-inventory.py` against `BlockBro-old` and confirm every used asset in
  [ASSETS.md](ASSETS.md) is ported, replaced or dropped with a reason.
- Launch on the web; Steam when phase 8 is done and D8 says so.
- Archive the Unity repository with a README pointing here.

| PR | Contents |
| --- | --- |
| 10.1 `phase-10/cutover` | [LAUNCH.md](LAUNCH.md): the inventory rerun (the same 487 used files) with where each Unity asset stands, the Gate 4 checklist, the launch steps and the archive README for the Unity repository |

## Size

Roughly 45 pull requests: 2 in phase 0, 4 in phase 1, 6 each in phases 2, 3 and 5, 5 in phase 4, 4
each in phases 6 and 7, and a handful each for phases 8 to 10. Phases 4 (server) and 6.1 (website
shell) do not depend on phases 2 and 3 and can run in parallel with them.
