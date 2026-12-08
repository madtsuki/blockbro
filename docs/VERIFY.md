# Verifying runs

A level run counts once the server has replayed its inputs and seen them clear the level through
the door claimed, in the time claimed (GDD §4, docs/MIGRATION.md phase 7). This page records where
that replay runs and why.

## How a run is checked

1. The game uploads the run log with the level, the door and the time (`POST
   /v1/adventures/{id}/level-runs`).
2. The server checks the upload's shape (`apps/server/src/runs/checkUpload.ts`): size, door, a
   header first and an end last, a cleared result, a possible time.
3. The server writes the log to a scratch folder and runs the game's **verifier build**:

   ```sh
   blockbro-verifier.x86_64 --headless -- --verify run.ndjson --level dawn --exit 1 --ticks 812
   ```

   It finds `blockbro-verifier.pck` beside itself: Godot's release builds refuse `--main-pack`.

4. The build replays the inputs in its own sim (`RunVerification`, the same code the game plays
   with) and prints one line, `verdict: {json}`:

   | Verdict | Means | The server stores |
   | --- | --- | --- |
   | `verified` | The inputs reach every hash the log recorded, clear the level through that door, in exactly that many ticks | `verified`; the run counts |
   | `rejected` + reason | The inputs do something else: another door, another time, no clear, a hash they do not reach, a log the game cannot read | `rejected`; the adventure stays at that level and the upload answers 422 |
   | `unverifiable` + reason | The run was recorded with another build (sim version, tuning or level), or the server called the build wrongly | `unverified`, and the reason is logged |

5. Anything that goes wrong on our side (no build, a crash, a timeout, output that cannot be read)
   also leaves the run `unverified` with the reason in the server's log. A player is never blamed
   for the server's fault; an unverified run shows as such on the boards.

## Where the replay runs

Two places were weighed in MIGRATION 7.2: inside the server's Vercel function, or a small worker
elsewhere (a container on Railway or Fly.io that the server calls).

**Decision: inside the server's function.** The CI job `web-spike` exports the verifier and times
it on every pull request. On the first measurement (Godot 4.7.2, GitHub's `ubuntu-latest`):

| Measure | Value |
| --- | --- |
| Binary (Godot's Linux release template) | 70.1 MiB, 27.0 MiB gzipped |
| Pack (scripts, levels, tuning; no art or sound) | 331 KiB, 222 KiB gzipped |
| Replaying a 10 000-tick log (2 min 47 s of play), whole process | 1.36 s |
| Of which the sim | 1.06 s, about 0.1 ms a tick |
| Of which starting Godot | about 0.3 s |

- **Size**: a Vercel function may be 250 MB uncompressed. The build is about 71 MB, which leaves
  room for the server's own code and dependencies.
- **Time**: most level runs are well under two minutes, so a replay takes under a second and a
  half. Fluid compute lets one instance serve other requests while a replay runs. The timeout
  (`RUN_VERIFIER_TIMEOUT_MS`, default 30 s) leaves a run of five minutes or more unverified rather
  than holding the upload.
- **One deployment**: the build that replays runs is exported from the same commit as the server's
  copy of the levels, so the two cannot drift. A worker would need its own deploys, a shared
  secret and a network hop, for no gain at this size.
- **Cost**: about a second of CPU per upload. Revisit if uploads grow past what Fluid compute's
  active-CPU pricing makes sensible; the worker option stays open because the server only knows
  the `RunVerifier` interface.

## Deploying the build with the server

Vercel cannot run Godot, so the server is deployed from CI like the website
(`.github/workflows/deploy-website.yml`, job `server`, and [DEPLOY.md](DEPLOY.md)): CI exports the
verifier into `apps/server/verifier/`, then runs `vercel build` and `vercel deploy --prebuilt`.
`apps/server/src/runs/godotVerifier.ts` names those files, so Vercel's file tracing ships them with
the function.

The server's `RUN_VERIFIER` setting:

- `auto` (default): use the build when the deployment has it, otherwise store runs unverified.
- `on`: refuse to start without it. Use this in production once the first deploy has proved the
  build runs there.
- `off`: store every run unverified.

Not yet seen on Vercel itself, and to check on the first deploy (DEPLOY.md lists the steps):

- the build runs on Vercel's Linux image (Amazon Linux 2023; with `--headless` Godot loads no
  display or sound libraries);
- the binary keeps its executable bit (if not, the server copies it to `/tmp` and marks it);
- file tracing includes `verifier/` (if not, add `"functions": { "src/server.ts": { "includeFiles":
  "verifier/**" } }` to `apps/server/vercel.json`).

## Running it by hand

```sh
pnpm --filter @blockbro/game export:verifier
apps/blockbro/export/verifier/blockbro-verifier.x86_64 --headless -- \
  --verify path/to/run.ndjson --level dawn --exit 1 --ticks 812
```

The same arguments work with the editor's binary on any platform:
`godot --headless --path apps/blockbro -- --verify ...`. A run log comes from the game's F8 report,
from `pnpm game:cli`, or from the server's `level_runs.log` column.
