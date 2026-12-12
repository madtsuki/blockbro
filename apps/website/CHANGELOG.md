# @blockbro/website

## 0.2.2

### Patch Changes

- [#68](https://github.com/madtsuki/blockbro/pull/68) [`5f4642b`](https://github.com/madtsuki/blockbro/commit/5f4642b0a9f80787d69e231cced584b8f893c4b4) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website, its link previews and its icons now show the game's own art everywhere, and the game has a crate icon, a crate splash screen and each character's picture on the character select.

## 0.2.1

### Patch Changes

- [#60](https://github.com/madtsuki/blockbro/pull/60) [`c153160`](https://github.com/madtsuki/blockbro/commit/c153160eededd48215f792e5e041fad3997d81eb) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The game has new art of its own: all six characters redrawn with smoother idle, run, jump and carry animations, a new block, key, door, buttons, gates, portals and lollipop power-up, and fresh scenery and skies for every level. None of it needs the private asset pack any more; only the music and sounds still do. The art is shared under CC BY 4.0, as the credits page now says.

## 0.2.0

### Minor Changes

- [#55](https://github.com/madtsuki/blockbro/pull/55) [`8fcf5ef`](https://github.com/madtsuki/blockbro/commit/8fcf5ef3fd8e621f1f4d49cb2a65e5ab9e4fc4c2) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Share cards: links to the site now unfurl with a picture (Open Graph and X `summary_large_image`). With the private assets they show the game's own art: the home page's level screenshot with BlockBro in front of it, and the pitch on a cream panel. The home page (and every page without its own card) says "Carry it. Throw it. Stack it. Climb it." with "Play free in your browser"; the leaderboards have their own card; a player's page shows their name, player level, XP, levels cleared and best adventure time. Without the private assets (forks, CI) the cards draw the code-drawn pixel-art stand-ins instead. iOS gets a home-screen icon. `NEXT_PUBLIC_SITE_URL` sets the address the cards link from; unset, Vercel's production or branch address is used.

## 0.1.0

### Minor Changes

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`2849aa2`](https://github.com/madtsuki/blockbro/commit/2849aa263e941a6c1547107b2d65b15cde2d4e42) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website looks like the game: the home page's pitch sits on a screenshot of a level with BlockBro standing in it, each "How to play" step shows the game doing it, the play page shows the level behind "Click to play", BlockBro breathes with his own animation frames, and the 404 page shows the game's door. The pictures come from the private assets (docs/PRIVATE_ASSETS.md); without them the site draws its stand-ins as before. The game's new `website-art` command renders them.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`336f7bf`](https://github.com/madtsuki/blockbro/commit/336f7bfb6679d8398e366fd7f1a619fc50e413ff) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website deploys with the game in /play: GitHub Actions exports the game with Godot and sends the site to Vercel prebuilt, production from main and a preview for each pull request.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3f233fd`](https://github.com/madtsuki/blockbro/commit/3f233fd2076883f66706a52a4eb447366bcc28cc) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The BlockBro website: a home page that shows how to play, a Play page that starts the game in your browser, and pages for credits and licences and for privacy.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`9f00353`](https://github.com/madtsuki/blockbro/commit/9f00353b56ea1b7b642c2a71fecd0221eef0f61c) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Leaderboards on the website: the whole adventure and every level, each player's best time, and a public page for each player with their level, XP and stats.

### Patch Changes

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3f4d5e1`](https://github.com/madtsuki/blockbro/commit/3f4d5e1e96bd05ad7490aef934806c798be19177) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A level run a leaderboard can list now has its log at `GET /v1/level-runs/:levelRunId/log`, so the game can race it as a ghost. Rejected runs are not served. The privacy page says run recordings are public.
