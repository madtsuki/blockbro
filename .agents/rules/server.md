---
description: Rules for the Fastify API on Vercel and the shared database package
globs: "apps/server/**,packages/db/**,packages/contracts/**"
alwaysApply: false
paths:
  - "apps/server/**"
  - "packages/db/**"
  - "packages/contracts/**"
---

# Server

`apps/server` is a Fastify app deployed to Vercel as one function on Fluid compute. The same
`src/server.ts` entry point runs locally. Postgres is Neon in production (pooled connection
string) and Docker locally; Drizzle owns the schema in `packages/db`.

## Requests and responses

- Every route parses its body, query and params with a Zod schema from `packages/contracts`. The
  Godot client's DTOs mirror the same contracts; change both in one pull request.
- The HTTP status is the truth. Never answer 200 with `status: 404` in the body. Not found is 404,
  a bad body is 400, a missing or bad token is 401, someone else's resource is 404 (not 403, so ids
  cannot be probed), a conflict is 409, a body over the limit is 413, a run the verifier refused
  is 422, too many requests is 429 with `Retry-After`. 500 only for bugs.
- Parse requests with `parseRequest` (`src/http/parse.ts`), which answers a mismatch with 400 naming
  the field, and fail with the helpers in `src/http/errors.ts`. Every error body is
  `errorResponseSchema`; anything else thrown is a bug and answers 500 without its message.
- Numbers travel as JSON numbers, never as locale-formatted strings. (The Unity client sent
  `float.ToString()`, which writes `12345,6` on a German PC.)
- REST-style paths and verbs (`POST /runs`, `GET /leaderboards/:level`), versioned under `/v1`.
  Register routes with `addRoute(app, "<endpoint>", handler)` (`src/http/route.ts`), which takes
  the method, path and status from `ENDPOINTS` and types the handler's result as the contract's
  response; a test fails when an endpoint in the contracts has no route.

## Ownership and trust

- Every query that reads or writes a player's data filters by the authenticated player id, on
  every table it touches, including parent rows looked up by id. (The Unity-era API looked up
  sessions by id alone, so any player could write to another player's session.) Routes reach a
  player's data only through the `PlayerScope` that `authenticate` returns
  (`src/data/playerScope.ts`); a new query goes there, not in the route.
- The client is not trusted with results. A run's time and completion come from the server
  replaying its input log in the game's verifier build (`src/runs/godotVerifier.ts`,
  docs/VERIFY.md), or are marked unverified. Only the build's verdict on the run may reject it; a
  fault of ours (no build, a crash, a timeout, a run from another build) leaves it unverified and
  logs why.
- Rate-limit writes per player and per IP: every endpoint `ENDPOINTS` marks `rateLimited` has a
  rule in `RATE_LIMITS` (`src/http/rateLimit.ts`; the compiler checks), taken after
  authentication.
- CORS: the website's own build calls the same origin. Other hosts of the web build (itch.io) are
  allowed by an explicit origin list in env, never `*` with credentials.

## Database

- Schema changes are Drizzle migrations in `packages/db/migrations`, generated, reviewed and
  committed. Never `drizzle-kit push` against a shared database.
- Times are integer milliseconds or ticks; XP is an integer. No floats for money-like values.
- `count` and `sum` return bigint, which node-postgres hands over as a string: use `countRows` and
  `sumOf` (`src/data/integers.ts`), which give numbers or fail loudly.
- Read every generated migration. drizzle-kit can order constraints wrongly (a foreign key before
  the unique key it references); reorder the statements by hand and say so in a comment.
- Soft delete (`deleted_at`) only where a player can restore something; otherwise delete.

## Secrets and config

- Config is read and validated once in `src/env.ts`. Nothing else reads `process.env`.
- `.env.example` lists every variable with a safe placeholder. Real values live in Vercel and in
  local `.env` files that are never committed.
