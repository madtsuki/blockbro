---
"@blockbro/server": minor
"@blockbro/game": minor
---

Sign in with madtsuki.com. The profile screen can link the player to a madtsuki account or sign in as the player of one: the game shows a short code to approve on madtsuki.com and polls its own server. The server is BlockBro's OAuth client on madtsuki.com: `POST /v1/auth/madtsuki/device` starts madtsuki's device flow and keeps the device code, `POST /v1/auth/madtsuki/device/poll` reports `pending`, `slow_down`, `denied` or `expired` and, once approved, checks madtsuki's access token and signs in the account's player or links it to the bearer's player (409 rather than merge two players). The routes exist only with `MADTSUKI_CLIENT_ID` and `MADTSUKI_CLIENT_SECRET`; `GET /health` now says which sign-ins the server offers (`signIn`), and the game shows its madtsuki buttons only then. The game holds no madtsuki client details. Players gain `madtsukiLinked`.
