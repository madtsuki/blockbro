# @blockbro/server

## 0.2.0

### Minor Changes

- [#56](https://github.com/madtsuki/blockbro/pull/56) [`191739a`](https://github.com/madtsuki/blockbro/commit/191739a337f0900e1460a1cf16c855ea91ccbac0) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Sign in with madtsuki.com. The profile screen can link the player to a madtsuki account or sign in as the player of one: the game shows a short code to approve on madtsuki.com and polls its own server. The server is BlockBro's OAuth client on madtsuki.com: `POST /v1/auth/madtsuki/device` starts madtsuki's device flow and keeps the device code, `POST /v1/auth/madtsuki/device/poll` reports `pending`, `slow_down`, `denied` or `expired` and, once approved, checks madtsuki's access token and signs in the account's player or links it to the bearer's player (409 rather than merge two players). The routes exist only with `MADTSUKI_CLIENT_ID` and `MADTSUKI_CLIENT_SECRET`; `GET /health` now says which sign-ins the server offers (`signIn`), and the game shows its madtsuki buttons only then. The game holds no madtsuki client details. Players gain `madtsukiLinked`.

## 0.1.0

### Minor Changes

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3d5db4f`](https://github.com/madtsuki/blockbro/commit/3d5db4f6dea2c175538372020f0796876c328402) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Uploaded level runs are replayed in the game's verifier build before they count: a run whose inputs do not clear the level through that door in that time is rejected, and anything that keeps the server from judging it leaves it unverified, with the reason in the log. `RUN_VERIFIER`, `RUN_VERIFIER_PATH` and `RUN_VERIFIER_TIMEOUT_MS` configure it; production deploys from CI with the build.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`61e0a96`](https://github.com/madtsuki/blockbro/commit/61e0a96bf4f85561b4dc0ae11ddd7383c0f71e88) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Play without signing up: the game gets a guest account with a recovery code that restores it on
  another device. Adventure runs, level times and XP are saved on the server, with a leaderboard for
  every level and one for whole adventure runs.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3f4d5e1`](https://github.com/madtsuki/blockbro/commit/3f4d5e1e96bd05ad7490aef934806c798be19177) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A level run a leaderboard can list now has its log at `GET /v1/level-runs/:levelRunId/log`, so the game can race it as a ghost. Rejected runs are not served. The privacy page says run recordings are public.

### Patch Changes

- [#52](https://github.com/madtsuki/blockbro/pull/52) [`6368be6`](https://github.com/madtsuki/blockbro/commit/6368be6ab05c78ab7a8012af88c60f9d6d49cb94) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The server builds on Vercel: `src/server.ts` imports `fastify` itself, which Vercel looks for in the entry point; the Steam sign-in calls `fetch` from `undici`, whose types Vercel's type check reads as they are (it saw the global `Response` as an empty type); and the run-upload check narrows a broken run log with `ok === false`, which also narrows in Vercel's check, run without strictNullChecks.
