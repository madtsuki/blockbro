# Deploying

The server and the website are two Vercel projects from this repository. Vercel's build machines
cannot run Godot, so production for both is built by GitHub Actions and sent to Vercel prebuilt:
the server with the game's run verifier ([production server](#production-server-with-the-run-verifier)),
the website with the web export ([the website](#the-website)). The server's pull request previews
still deploy from Git, without the verifier.

`apps/server` runs on Vercel as one function on Fluid compute, with Postgres on Neon. This page is
the runbook: the one-time setup is done by hand under the project's own accounts (nothing in the
repo creates accounts, projects or databases), and every deploy after that is a push.

| Piece | Where | Set by |
| --- | --- | --- |
| Build, migrations, Fluid compute | [apps/server/vercel.json](../apps/server/vercel.json) | The repo |
| Node.js 22 | `engines` in [apps/server/package.json](../apps/server/package.json) | The repo |
| Configuration | Vercel environment variables, validated by [src/env.ts](../apps/server/src/env.ts) | By hand, below |
| A database branch per pull request | Neon's Vercel integration | By hand, below |

## One-time setup

### 1. Neon

1. Create a project, `blockbro`, on Postgres 17 (the version Docker and PGlite run here), in AWS
   `us-east-1`, next to Vercel's default function region (`iad1`, Washington, D.C.).
2. From **Connect**, note two connection strings for the `main` branch: the **pooled** one (its
   host ends in `-pooler`) for the server, and the **direct** one for migrations. Both end in
   `?sslmode=require`.

### 2. Vercel

1. **Add New → Project**, import `madtsuki/blockbro`.
2. **Root Directory:** `apps/server`. Vercel detects Fastify from `src/server.ts`; leave the build
   and install commands empty, `vercel.json` sets them. Keep **Include files outside the root
   directory in the Build Step** on: the build needs `packages/`.
3. **Settings → Functions:** Fluid compute is on (`vercel.json`); keep the region next to Neon.
   Under **Root Directory**, turn on **Skip deployment** so commits that touch neither the server
   nor the packages it uses do not deploy.
4. **Environment variables**, for Production (Preview comes from Neon's integration, step 3):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon's pooled connection string |
| `DATABASE_URL_UNPOOLED` | Neon's direct connection string; only migrations use it |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so the build uses the pnpm version in the root `packageManager` (pnpm 11) |
| `CORS_ALLOWED_ORIGINS` | Hosts of the web build other than our own, e.g. `https://*.itch.zone`; empty until then |
| `STEAM_WEB_API_KEY` | Optional, mark **Sensitive**. Turns on `POST /v1/auth/steam` for desktop builds |
| `STEAM_APP_ID` | Optional; defaults to BlockBro's |
| `MADTSUKI_CLIENT_ID` | Optional. BlockBro's OAuth client id on madtsuki.com (below). With the secret it turns on sign-in with madtsuki (`POST /v1/auth/madtsuki/device` and `…/device/poll`); without both the routes do not exist |
| `MADTSUKI_CLIENT_SECRET` | Optional, mark **Sensitive**. The client's secret, printed once when it is registered. Set both or neither |
| `MADTSUKI_ISSUER`, `MADTSUKI_JWKS_URL`, `MADTSUKI_AUDIENCE` | Optional; none is secret. Default to production: `https://madtsuki.com/api/auth`, its `/jwks`, and `https://blockbro.madtsuki.com`. Set them only to test against another madtsuki.com |
| `RUN_LOG_MAX_BYTES` | Optional; default 1 MiB, at most 2 MiB so an upload fits Vercel's 4.5 MB request limit |
| `LOG_LEVEL` | Optional; `info` by default |

Set `ENABLE_EXPERIMENTAL_COREPACK` for Preview too. Never give Preview the production database
URLs: every build applies migrations, and a pull request's migration must not reach production
before it merges.

**madtsuki sign-in.** The server is BlockBro's confidential OAuth client on madtsuki.com. Register
it once, in the madtsuki-website repository with its production `DATABASE_URL` and `BETTER_AUTH_*`
in `.env.local` ("Registering clients" in its `docs/sign-in-with-madtsuki.md`); the owner is an
existing madtsuki account:

```bash
pnpm oauth:client --owner <owner email> --name "Blockbro" --first-party --secret --device \
  --resource https://blockbro.madtsuki.com
```

Put the printed `client_id` and `client_secret` in `MADTSUKI_CLIENT_ID` and
`MADTSUKI_CLIENT_SECRET` (Production only; Preview would need a client on a preview madtsuki.com,
whose issuer differs) and redeploy. `GET /health` then answers `signIn.madtsuki: true`, and the
game shows its madtsuki buttons.

### 3. A database branch per pull request

Install **Neon's Vercel integration** and connect the Neon project to the Vercel project with
preview branches on. Each Git branch's previews then get a Neon branch (`preview/<git-branch>`,
copied from `main`) and their own `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct),
and each preview build migrates that branch. Have the integration delete a Neon branch when its
Git branch is deleted, or branches pile up against the plan's limits.

Without the integration, leave the database variables unset for Preview: preview builds skip
migrations, and the preview server fails at start with a message naming `DATABASE_URL`.

Previews sit behind Vercel's Deployment Protection. To smoke-test one from a terminal, create a
**Protection Bypass for Automation** secret (Settings → Deployment Protection) and pass it as
`VERCEL_AUTOMATION_BYPASS_SECRET`.

## Every deploy

A pull request gets a preview from Vercel's Git integration; a merge to `main` deploys production
from GitHub Actions (below). Either way the build, from `vercel.json`:

1. `pnpm install --frozen-lockfile` at the repo root.
2. `pnpm turbo run build --filter=@blockbro/server`: the shared packages and the server.
3. `pnpm --filter @blockbro/db migrate`: applies `packages/db/migrations` over the direct
   connection. A production build without a database URL fails; a preview without one skips.
4. Vercel bundles `src/server.ts` into the function, with `verifier/` when CI put it there.

## Production server, with the run verifier

The server replays each uploaded level run in the game's verifier build before it counts
([VERIFY.md](VERIFY.md)). The `server` job in
[deploy-website.yml](../.github/workflows/deploy-website.yml), on every push to `main` or by hand,
exports that build into `apps/server/verifier/`, checks it starts, then runs `vercel pull`,
`vercel build --prod` (the steps above, migrations included) and `vercel deploy --prebuilt --prod`.
Vercel's Git deployments of `main` are off for the server (`git.deploymentEnabled` in
[apps/server/vercel.json](../apps/server/vercel.json)), so production comes only from this job.

One-time setup, by hand, after the Vercel steps above:

1. GitHub → **Settings → Secrets and variables → Actions**: the variable `VERCEL_SERVER_PROJECT_ID`
   (the server project's ID, under its Settings → General), next to the `VERCEL_TOKEN` secret and
   the `VERCEL_ORG_ID` variable the website uses. Until all three are set, the job says so and
   stops without failing, and production is not deployed.
2. `vercel pull` must be able to read `DATABASE_URL_UNPOOLED` (or `DATABASE_URL`) for Production
   for the migrations to run in CI: do not mark them **Sensitive**, since Vercel never hands
   sensitive values back out.
3. After the first deploy, check the function's log for `Run verifier: …` at start, and upload one
   run (the smoke test below): it should be stored `verified` or `unverified` with a reason, never
   fail the upload. Then set `RUN_VERIFIER` = `on` for Production, so a deploy that lost the build
   refuses to start instead of quietly verifying nothing.

| Variable | Value |
| --- | --- |
| `RUN_VERIFIER` | `auto` (default): use the build when it is there; `on`: refuse to start without it; `off`: store runs unverified |
| `RUN_VERIFIER_TIMEOUT_MS` | Optional; default 30000. A replay that takes longer leaves the run unverified |
| `RUN_VERIFIER_PATH` | Optional; only when the build is somewhere other than `verifier/` beside the server |

Migrations run before the new code takes traffic, and the previous deployment keeps running
against the new schema until then (and again after a rollback). So a migration must leave the
previous code working: add columns nullable or with a default, add tables freely, and drop or
rename only in a later release, once nothing reads the old shape. Never `drizzle-kit push`.

## Check it

```sh
curl https://<deployment>/health        # {"status":"ok"}; 503 means the database is unreachable
pnpm build
pnpm --filter @blockbro/server smoke https://<deployment>
```

The smoke script makes a guest, plays an adventure run along the level graph's shortest path,
checks the profile and the leaderboard against the contracts, and erases the guest. This is the
phase 4 check in [MIGRATION.md](MIGRATION.md): a scripted client completes an adventure run
through the API.

## When something breaks

- **Roll back:** Vercel's Instant Rollback to the previous deployment. The schema stays as it is;
  that is why migrations keep the previous code working.
- **Data:** Neon restores a branch to a point in time within the plan's history window. Restore
  into a new branch first and compare before touching `main`.
- **Logs:** the function's logs in Vercel, JSON from pino at `LOG_LEVEL`. Errors the server did
  not expect are logged with their stack and answered 500 without details.

## The website

`apps/website` serves the landing page and `/play`, with the game's web export copied into
`public/play/`, and forwards `/api/*` to the server so the game calls its own origin.
[deploy-website.yml](../.github/workflows/deploy-website.yml) exports the game with Godot, builds
the site with the Vercel CLI and deploys it prebuilt: production on every push to `main`, a preview
for each pull request from this repository, or by hand (**Run workflow**). Vercel's own Git
deployments are off for this project (`git.deploymentEnabled` in
[apps/website/vercel.json](../apps/website/vercel.json)), because Vercel's build machines cannot run
Godot.

One-time setup, by hand:

1. **Vercel → Add New → Project**, import `madtsuki/blockbro` again, **Root Directory**
   `apps/website`. The first Git build may fail or be skipped; later deploys come from Actions.
2. **Environment variables** (Production and Preview):

| Variable | Value |
| --- | --- |
| `BLOCKBRO_API_URL` | The server's URL, e.g. `https://<server-project>.vercel.app`. `/api/*` is forwarded there; unset, the game plays offline |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, as for the server |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional: the address the privacy page gives for requests |
| `NEXT_PUBLIC_SITE_URL` | Optional: the site's own address, e.g. `https://blockbro.example`, for share cards and links in other apps. Unset, Production uses the project's production domain and Preview its branch address (Vercel's system variables) |

3. **A Vercel token:** Account Settings → Tokens, scoped to the team. In GitHub, **Settings →
   Secrets and variables → Actions**: the secret `VERCEL_TOKEN`, and the variables `VERCEL_ORG_ID`
   (the team's ID) and `VERCEL_WEBSITE_PROJECT_ID` (the website project's ID, under its Settings →
   General). Until all three are set, the workflow says so and stops without failing.

Check a deploy: open `/play`, press the gate, and see the title screen; the browser's network tab
shows `/api/v1/...` answered by the server once a level is cleared. Paste the site's address into
a link-preview checker (or a chat) to see its share card; `og:image` must start with the site's own
address.

## Follow-ups

- `rate_limits` keeps one row per endpoint and player or address. Delete rows idle for a day
  (`delete from rate_limits where updated_at < now() - interval '1 day'`) on a schedule, such as a
  Vercel cron route, once the table grows.
- The domain and itch.io's hosts in `CORS_ALLOWED_ORIGINS`: [RELEASE.md](RELEASE.md). The API
  stays behind the website's `/api`, so it needs no domain of its own.
- Vercel's Hobby plan is for non-commercial use; revisit with D8.
