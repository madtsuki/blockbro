# Releasing

How a change reaches players, and the Gate 2 checklist (docs/MIGRATION.md phase 6). The server and
website setup is in [DEPLOY.md](DEPLOY.md).

## From a pull request to players

The same flow as the other madtsuki and osbytes repositories (Kensai's is the model).

1. Every pull request carries a changeset (`pnpm changeset`, or `pnpm changeset --empty` for a
   change players won't notice); CI checks it.
2. Only the three apps have versions and changelogs: the game (`@blockbro/game`), the server
   (`@blockbro/server`) and the website (`@blockbro/website`). The shared packages and tools are
   internal and listed under `ignore` in `.changeset/config.json`, so a changeset names only apps.
3. When it merges, [version.yml](../.github/workflows/version.yml) opens or updates the **Release**
   pull request, titled with the versions it will produce, for example "Release game v0.2.0,
   website v0.1.1". It bumps each changed app's version, writes its `CHANGELOG.md`, and copies the
   game's version into `project.godot` (`pnpm release:version`), which the title screen, the pause
   menu and every run log show.
4. Merging **Release** is the release. On every push to `main`, `version.yml` runs
   `pnpm release:tag` ([scripts/release-tag.sh](../scripts/release-tag.sh)), which pushes
   `game-vX.Y.Z`, `server-vX.Y.Z` and `website-vX.Y.Z` for any app version that has no tag yet. A
   `game-v*` tag starts [release.yml](../.github/workflows/release.yml), which publishes the GitHub
   release with that version's section of `apps/blockbro/CHANGELOG.md` as its notes
   ([scripts/release-notes.mjs](../scripts/release-notes.mjs)) and attaches the Windows, macOS and
   Linux builds (Godot's own templates, no Steam) with their SHA-256 sums. If that fails, run
   **release** by hand with the tag: it publishes the release if it is missing and builds and
   replaces the attached builds either way.

   A changeset that names only an ignored package is never consumed, so it would hold every later
   release at the Release PR; CI rejects one ([scripts/check-changesets.mjs](../scripts/check-changesets.mjs)).
5. The same push to `main` deploys:
   - the server with the run verifier, from the `server` job of
     [deploy-website.yml](../.github/workflows/deploy-website.yml) (DEPLOY.md, VERIFY.md);
   - the website with the new web export, from [deploy-website.yml](../.github/workflows/deploy-website.yml);
   - the same export to itch.io, from that workflow's `itch` job;
   - the desktop builds to Steam's `beta` branch, from [steam.yml](../.github/workflows/steam.yml)
     (STEAM.md).

`version.yml` opens the **Release** pull request and pushes the tags with `RELEASE_TOKEN`, an
organization secret of madtsuki that this repository can read. It must be able to write contents
and pull requests here. Because it is not the built-in `GITHUB_TOKEN`, CI runs on **Release** like
on any other pull request and the tags start `release.yml`; the repository does not need "Allow
GitHub Actions to create and approve pull requests". If the token expires or is revoked, the
`version` job fails until it is replaced.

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

- **Accounts beyond guests** (linking a guest to Steam): guests with recovery codes are enough to
  play and to be on the boards (D6). Sign-in with madtsuki.com exists but stays off until
  BlockBro's server is registered as a client on madtsuki.com and has `MADTSUKI_CLIENT_ID` and
  `MADTSUKI_CLIENT_SECRET` ([DEPLOY.md](DEPLOY.md)).
- **Verified times**: until the production server runs the verifier ([VERIFY.md](VERIFY.md)),
  leaderboards show times marked unverified.
- **Analytics**: none, by design (privacy page). Playtests are watched by hand instead.
- **Music**: none yet (D4, [AUDIO.md](AUDIO.md)).
