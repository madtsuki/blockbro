---
"@blockbro/server": minor
"@blockbro/game": minor
---

Sign in with madtsuki.com. The profile screen can link the player to a madtsuki account or sign in as the player of one: the game shows a short code to approve on madtsuki.com (its device flow) and trades the access token for a BlockBro token. The server adds `POST /v1/auth/madtsuki` and `POST /v1/players/me/madtsuki`, which check the token against madtsuki.com's published keys and answer 409 rather than merge two players; both are on by default with madtsuki.com's production settings (`MADTSUKI_SIGN_IN=off` removes them), and the game's buttons appear once `blockbro/madtsuki/client_id` is set. Players gain `madtsukiLinked`.
