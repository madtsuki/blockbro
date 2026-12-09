# @blockbro/website

## 0.1.0

### Minor Changes

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`2849aa2`](https://github.com/madtsuki/blockbro/commit/2849aa263e941a6c1547107b2d65b15cde2d4e42) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website looks like the game: the home page's pitch sits on a screenshot of a level with BlockBro standing in it, each "How to play" step shows the game doing it, the play page shows the level behind "Click to play", BlockBro breathes with his own animation frames, and the 404 page shows the game's door. The pictures come from the private assets (docs/PRIVATE_ASSETS.md); without them the site draws its stand-ins as before. The game's new `website-art` command renders them.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`336f7bf`](https://github.com/madtsuki/blockbro/commit/336f7bfb6679d8398e366fd7f1a619fc50e413ff) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website deploys with the game in /play: GitHub Actions exports the game with Godot and sends the site to Vercel prebuilt, production from main and a preview for each pull request.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3f233fd`](https://github.com/madtsuki/blockbro/commit/3f233fd2076883f66706a52a4eb447366bcc28cc) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The BlockBro website: a home page that shows how to play, a Play page that starts the game in your browser, and pages for credits and licences and for privacy.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`9f00353`](https://github.com/madtsuki/blockbro/commit/9f00353b56ea1b7b642c2a71fecd0221eef0f61c) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Leaderboards on the website: the whole adventure and every level, each player's best time, and a public page for each player with their level, XP and stats.

### Patch Changes

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3f4d5e1`](https://github.com/madtsuki/blockbro/commit/3f4d5e1e96bd05ad7490aef934806c798be19177) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A level run a leaderboard can list now has its log at `GET /v1/level-runs/:levelRunId/log`, so the game can race it as a ghost. Rejected runs are not served. The privacy page says run recordings are public.
