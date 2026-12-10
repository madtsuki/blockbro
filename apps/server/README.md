# @blockbro/server

The HTTP API: Fastify 5 on Vercel as one function on Fluid compute, Postgres through Drizzle
([packages/db](../../packages/db)). Every request and response shape is a Zod schema in
[packages/contracts](../../packages/contracts/src/api), listed in `ENDPOINTS`
([endpoints.ts](../../packages/contracts/src/api/endpoints.ts)); the Godot client mirrors them.
Rules for working here: [.agents/rules/server.md](../../.agents/rules/server.md).

## Run it locally

```sh
docker compose -f apps/server/docker-compose.yml up -d   # Postgres 17 on localhost:5432
cp apps/server/.env.example apps/server/.env
pnpm --filter @blockbro/server dev                       # builds the packages, migrates, watches
curl localhost:3000/health                               # {"status":"ok"}
```

Tests need no Docker: `pnpm --filter @blockbro/server test` runs them on PGlite, Postgres compiled
to WebAssembly, with every migration applied.

## The API

- **Auth.** `POST /v1/players` makes a guest account and returns a bearer token and a recovery
  code, each shown once; the server keeps only their SHA-256. Send `Authorization: Bearer <token>`.
  The recovery code restores the account on another device. Desktop builds can sign in with Steam.
  Any build can sign in with madtsuki.com through a device code this server hands out, or link the
  madtsuki account to its player. The server is madtsuki's OAuth client; the game never talks to
  madtsuki.com.
- **Numbers.** Times are ticks at 60 per second; ticks, XP and counts are JSON integers. Strings
  such as `"640"` or `"12345,6"` are refused. Timestamps are ISO 8601 in UTC.
- **Errors.** `{ "error": { "code": "...", "message": "..." } }` with the status as the truth:
  400 `bad_request` (the message names the field), 401 `unauthorized`, 404 `not_found` (also for
  someone else's adventure run), 409 `conflict`, 413 `payload_too_large`, 415 for a content type
  other than JSON, 422 `run_rejected`, 429 `rate_limited` with `Retry-After` in seconds,
  500 `internal`, 502 when Steam or madtsuki.com cannot be asked, 503 from `/health` without a database.

| Endpoint | Auth | Body | Answer |
| --- | --- | --- | --- |
| `GET /health` | | | 200 `{ status: "ok", signIn: { steam, madtsuki } }`: the sign-ins this server offers |
| `POST /v1/players` | | | 201 `{ player, token, recoveryCode }` |
| `POST /v1/players/recover` | | `{ recoveryCode }` | 200 `{ player, token }` |
| `GET /v1/players/me` | bearer | | 200 `{ player }` |
| `PATCH /v1/players/me` | bearer | `{ displayName }` | 200 `{ player }` |
| `POST /v1/players/me/recovery-code` | bearer | | 200 `{ recoveryCode }`; the old code stops working |
| `DELETE /v1/players/me` | bearer | | 204; erases the player and everything of theirs |
| `GET /v1/players/:playerId` | | | 200 `{ player }`, the public profile |
| `POST /v1/adventures` | bearer | | 201 `{ adventure }`; 409 with three going |
| `GET /v1/adventures?status=` | bearer | | 200 `{ adventures }`, newest first, at most 50 |
| `GET /v1/adventures/:adventureId` | bearer | | 200 `{ adventure }` with its level runs |
| `DELETE /v1/adventures/:adventureId` | bearer | | 204; 409 unless active |
| `POST /v1/adventures/:adventureId/level-runs` | bearer | `{ level, exit, ticks, log }` | 201 `{ levelRun, adventure }` |
| `GET /v1/leaderboards/levels/:levelId?limit=&offset=` | optional | | 200 `{ level, entries, total, me }` |
| `GET /v1/leaderboards/adventure?limit=&offset=` | optional | | 200 `{ entries, total, me }` |
| `POST /v1/auth/steam` | | `{ ticket }` | 200 `{ player, token }`; only with `STEAM_WEB_API_KEY` |
| `POST /v1/auth/madtsuki/device` | optional | | 200 `{ userCode, verificationUri, verificationUriComplete, interval, expiresIn, requestId }`; with a bearer token the sign-in links instead. Only with `MADTSUKI_CLIENT_ID` and `MADTSUKI_CLIENT_SECRET` |
| `POST /v1/auth/madtsuki/device/poll` | optional, as at the start | `{ requestId }` | 200 `{ status }`: `pending` or `slow_down` with `interval`, `denied`, `expired`, `signed_in` with `{ player, token }`, `linked` with `{ player }`; 404 for an unknown or finished request; 409 when linking an account that has another player, or a player that has another account |

### Sign-in with madtsuki

madtsuki.com runs Better Auth's OAuth provider, and this server is BlockBro's confidential client
on it (`MADTSUKI_CLIENT_ID`, `MADTSUKI_CLIENT_SECRET`), so the game holds no madtsuki client
details and never sees madtsuki's tokens:

1. `POST /v1/auth/madtsuki/device` asks `<issuer>/device/code` for a code (client_secret_basic,
   scope `openid profile`, resource `MADTSUKI_AUDIENCE`). The device code stays in
   `madtsuki_device_requests` with its expiry; the game gets the user code, the page to enter it
   at, and a random `requestId`, of which the server keeps only the SHA-256.
2. The game shows the code (desktop builds open `verificationUriComplete`) and polls
   `…/device/poll` every `interval` seconds. Each poll asks `<issuer>/oauth2/token` with the device
   grant, at most once per interval however often the game asks, and passes on `pending`,
   `slow_down` (5 s longer), `denied` and `expired`; the request is deleted once it ends.
3. On approval the access token, a JWT (`typ: at+jwt`, EdDSA), is checked against madtsuki's keys
   (`MADTSUKI_JWKS_URL`, by default the issuer's `/jwks`; fetched once and cached): issuer, that
   `aud` holds `MADTSUKI_AUDIENCE`, that `azp` is `MADTSUKI_CLIENT_ID`, and expiry. `sub` is the
   madtsuki user id, kept in `players.madtsuki_user_id`.

A request started with a bearer token links the account to that guest or Steam player, and only
polls with the same token find it. Without one the poll signs in the account's player, created
the first time with the token's `name`, reduced to what display names allow (accents dropped, cut
to 20 characters), or a generated name when that is not a valid one; later sign-ins and links
leave the name alone. Players are never merged: one madtsuki account has at most one player.
madtsuki.com failing, refusing the client, or issuing a token that fails the check answers 502
and is logged (the secret never is).

### Adventure runs and level runs

An adventure run starts at the level graph's start (`dawn`). Each cleared level is uploaded with
the door taken (`exit`, 1-based), the claimed time in ticks and the run log (NDJSON as
`RunLog.to_ndjson()` writes it, [run_log.gd](../blockbro/src/runlog/run_log.gd)). The server checks,
in order: the log's size (413), that the level and door exist and the door leads somewhere, that
the log has a format 1 header and an end with records in tick order between, that the header
names the level, that the end says `cleared`, that the claimed time is no longer than the log and
not impossibly fast (400); then that the run is the player's (404), active and at that level (409).

A run that passes is stored `unverified` with its log and XP (GDD §4), and the adventure run moves
to the level behind the door. The door to `end` completes it and banks its XP on the player. In
phase 7 a verifier replays each log (the seam is `RunVerifier` in `src/runs/verifier.ts`): a run it
refuses is kept with the reason, answers 422 and leaves the adventure run where it was.

Leaderboards rank each player's best non-rejected run, per level by level-run time and overall by
completed adventure-run total time. Ties share a place; the earlier run is listed first.

### Rate limits

Writes are limited per player and per client address (IPv6 by /64), in Postgres token buckets so
the limits hold across function instances: see `RATE_LIMITS` in
[src/http/rateLimit.ts](src/http/rateLimit.ts). Sign-up and recovery allow 20 an hour per address;
uploads 60 a minute per player.

## Deploying

Vercel with Neon: the runbook is [docs/DEPLOY.md](../../docs/DEPLOY.md). Check a running server with
`pnpm build && pnpm --filter @blockbro/server smoke <url>`, which plays an adventure run through the
API and erases the guest it made.

## Configuration

Read and validated once in [src/env.ts](src/env.ts); [.env.example](.env.example) lists every
variable with a safe placeholder. `DATABASE_URL` is required; `CORS_ALLOWED_ORIGINS`,
`RUN_LOG_MAX_BYTES`, `STEAM_WEB_API_KEY`, `STEAM_APP_ID` and the `MADTSUKI_*` settings are optional.
