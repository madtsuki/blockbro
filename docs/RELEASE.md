# Releasing

How a change reaches players, and the Gate 2 checklist (docs/MIGRATION.md phase 6). The server and
website setup is in [DEPLOY.md](DEPLOY.md).

## From a pull request to players

1. Every pull request that changes a package carries a changeset (`pnpm changeset`); CI checks it.
2. When it merges, [release.yml](../.github/workflows/release.yml) opens or updates the **Version
   packages** pull request. It bumps each changed package's version, writes its `CHANGELOG.md`, and
   copies `@blockbro/game`'s version into `project.godot` (`pnpm version-packages`), which the title
   screen, the pause menu and every run log show.
3. Merging **Version packages** is the release. That push to `main` deploys:
   - the server with the run verifier, from the `server` job of
     [deploy-website.yml](../.github/workflows/deploy-website.yml) (DEPLOY.md, VERIFY.md);
   - the website with the new web export, from [deploy-website.yml](../.github/workflows/deploy-website.yml);
   - the same export to itch.io, from that workflow's `itch` job;
   - the desktop builds to Steam's `beta` branch, from [steam.yml](../.github/workflows/steam.yml)
     (STEAM.md).

The workflow needs no token of its own: it uses the built-in `GITHUB_TOKEN`. It does need one
repository setting, which a repository admin turns on once: **Settings → Actions → General →
Workflow permissions → Allow GitHub Actions to create and approve pull requests**. Without it the
`version` job fails when it opens **Version packages**.

Pull requests opened with the workflow's own token do not start other workflows, so CI does not
run on **Version packages** by itself. It only changes versions and changelogs; if a check is
wanted, close and reopen it, or push an empty commit to its branch.

Nothing is published to npm: every package is private.

## The domain (D9)

The recommendation is `blockbro.madtsuki.com` for the website; the API stays behind the website's
`/api`, so it needs no name of its own. Once D9 is ticked:

1. Vercel → the website project → **Settings → Domains** → add `blockbro.madtsuki.com`.
2. At the DNS host of `madtsuki.com`: a `CNAME` record `blockbro` → the target Vercel shows
   (`cname.vercel-dns.com` or a project-specific one).
3. Nothing else changes: the game calls `/api` on whatever host serves it.

## itch.io

The itch.io page plays the same web export in an iframe. itch.io cannot forward `/api`, so this
build calls the server by its URL (`BLOCKBRO_GAME_API_URL` at export time sets
`blockbro/api/base_url`), and the server must allow itch.io's hosts.

One-time setup, by hand:

1. Create the game on itch.io: **Kind of project: HTML**, viewport 1280 × 720, **Mobile friendly**
   and **Fullscreen button** on, and SharedArrayBuffer support off (the export is single-threaded).
2. An API key: itch.io → **Settings → API keys**. In GitHub → **Settings → Secrets and variables →
   Actions**: the secret `BUTLER_API_KEY`, the variable `ITCH_GAME` (`user/game`, from the game's
   URL), and the variable `BLOCKBRO_PUBLIC_API_URL` (the server's production URL).
3. On the server project in Vercel: `CORS_ALLOWED_ORIGINS` = `https://*.itch.zone,https://*.hwcdn.net`
   (the hosts itch.io serves HTML games from), then redeploy.
4. After the first upload, set the `html5` channel's upload as **This file will be played in the
   browser** on the game's edit page.

Without the secret and both variables, the `itch` job says so and stops without failing.

## Gate 2 checklist

Gate 2 is "playable on the web" for a single-player game. Items checked by CI pass on every pull
request; the rest are checked by hand on the deployed site before Gate 2 is ticked.

| Item | How it is checked | State |
| --- | --- | --- |
| Plays from Dawn to The End in the browser | Solution replays for the levels that have one (CI); a full run on the deployed site | Partly: recorded human solutions for every level are still to come (MIGRATION 3.3–3.6) |
| Same results as the desktop build | Determinism spike in Chromium and WebKit (required) and Firefox (reported) on CI | Chromium and WebKit yes; Firefox as reported |
| Keyboard, gamepad and touch | Input tests (CI); a phone and a gamepad on the deployed site | By hand |
| Loads behind a click-to-play gate, sound starts on that click | Website smoke test (CI) | Yes |
| Times and XP shown; the player is on a leaderboard | Server smoke test (DEPLOY.md); the leaderboards page | After the first deploy |
| Works offline and catches up | Run queue tests (CI) | Yes |
| Options: volumes, remapping, text size, reduced motion, shake | Options tests (CI) | Yes |
| A new player is taught each verb | Tips tests (CI) | Yes |
| Privacy page, credits and licences | Website pages; the privacy text reviewed by someone qualified | Pages yes; review open |
| No old build stuck in a player's cache | `/play` files served `no-cache` (route tests, CI) | Yes |
| Bug reports reach us | F8 report marker in run logs | Partly: the marker exists; sending reports comes later |
| Rollback | Vercel Instant Rollback (DEPLOY.md) | Ready once deployed |

Skipped for Gate 2, with reasons:

- **Accounts beyond guests** (Better Auth, linking to Steam): guests with recovery codes are
  enough to play and to be on the boards (D6).
- **Verified times**: until the production server runs the verifier ([VERIFY.md](VERIFY.md)),
  leaderboards show times marked unverified.
- **Analytics**: none, by design (privacy page). Playtests are watched by hand instead.
- **Music**: none yet (D4, [AUDIO.md](AUDIO.md)).
