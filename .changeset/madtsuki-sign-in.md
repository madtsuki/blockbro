---
"@blockbro/server": minor
"@blockbro/game": minor
---

Sign in with madtsuki.com. The profile screen can link the player to a madtsuki account or sign in as the player of one: the game shows a short code to approve on madtsuki.com (its device flow) and trades the access token for a BlockBro token. The server adds `POST /v1/auth/madtsuki` and `POST /v1/players/me/madtsuki`, which check the token against madtsuki.com's published keys and answer 409 rather than merge two players; both exist only with the `MADTSUKI_ISSUER`, `MADTSUKI_JWKS_URL` and `MADTSUKI_AUDIENCE` settings, and the game's buttons only with `blockbro/madtsuki/client_id`. Players gain `madtsukiLinked`.
