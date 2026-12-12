# @blockbro/game

## 0.4.0

### Minor Changes

- [#66](https://github.com/madtsuki/blockbro/pull/66) [`53cd297`](https://github.com/madtsuki/blockbro/commit/53cd297788018a92169dc1c630d4251117e3a027) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A Gallery on the main menu shows the game's art: the characters playing their animations, the
  level objects, and the scenery.

### Patch Changes

- [#67](https://github.com/madtsuki/blockbro/pull/67) [`e07c901`](https://github.com/madtsuki/blockbro/commit/e07c901d594b47df074c03aa48862c673d8074aa) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A carried block or key is held smaller, out in front at belly height, with the near fist gripping it, instead of covering the character.

- [#64](https://github.com/madtsuki/blockbro/pull/64) [`6a9d184`](https://github.com/madtsuki/blockbro/commit/6a9d184a2babb8aa61a1daf8308ec04948757652) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Dropping a block while facing another block now stacks it on top of that block instead of over
  the player's head. This changes results, so the sim version goes to 8.

- [#61](https://github.com/madtsuki/blockbro/pull/61) [`03e84ec`](https://github.com/madtsuki/blockbro/commit/03e84ec112655acbf087de851ce58b4af8611bbc) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The characters now blink while standing, breathe a little more, and run with a longer, higher stride that shows their legs; BlockBro wears jeans so his stride stands out from his boots. A carried block or key is held at chest height instead of over the face.

- [#63](https://github.com/madtsuki/blockbro/pull/63) [`5bf3ecf`](https://github.com/madtsuki/blockbro/commit/5bf3ecf26a6282fe46ce11254f0a43dbf244a523) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Lower the jump: a full held jump now peaks at about 49 px instead of 77 px, so it clears one tile
  but not a two-tile wall, which needs a block to stand on. The playground's ledge is a tile lower
  to stay in reach of the boosted jump.

- [#68](https://github.com/madtsuki/blockbro/pull/68) [`5f4642b`](https://github.com/madtsuki/blockbro/commit/5f4642b0a9f80787d69e231cced584b8f893c4b4) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website, its link previews and its icons now show the game's own art everywhere, and the game has a crate icon, a crate splash screen and each character's picture on the character select.

- [#65](https://github.com/madtsuki/blockbro/pull/65) [`be072c5`](https://github.com/madtsuki/blockbro/commit/be072c52dd7810dd1fd945941d7101a34cb87956) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Running characters plant their feet flat instead of running on tiptoe: each foot lands heel first, stays flat as it pushes back and rolls onto its toes as it lifts off.

- [#62](https://github.com/madtsuki/blockbro/pull/62) [`657f355`](https://github.com/madtsuki/blockbro/commit/657f3559f288d033fb25a3a7702467bb48f416c0) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The characters' feet now step forward when they run, instead of sliding backwards.

## 0.3.0

### Minor Changes

- [#60](https://github.com/madtsuki/blockbro/pull/60) [`c153160`](https://github.com/madtsuki/blockbro/commit/c153160eededd48215f792e5e041fad3997d81eb) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The game has new art of its own: all six characters redrawn with smoother idle, run, jump and carry animations, a new block, key, door, buttons, gates, portals and lollipop power-up, and fresh scenery and skies for every level. None of it needs the private asset pack any more; only the music and sounds still do. The art is shared under CC BY 4.0, as the credits page now says.

### Patch Changes

- [#58](https://github.com/madtsuki/blockbro/pull/58) [`280428b`](https://github.com/madtsuki/blockbro/commit/280428b10a4d92ec9a1db771696f01f76cae3569) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Every game release on GitHub now comes with its Windows, macOS and Linux builds to download, and releases are tagged again: none had been since 0.1.0.

## 0.2.0

### Minor Changes

- [#56](https://github.com/madtsuki/blockbro/pull/56) [`191739a`](https://github.com/madtsuki/blockbro/commit/191739a337f0900e1460a1cf16c855ea91ccbac0) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Sign in with madtsuki.com. The profile screen can link the player to a madtsuki account or sign in as the player of one: the game shows a short code to approve on madtsuki.com and polls its own server. The server is BlockBro's OAuth client on madtsuki.com: `POST /v1/auth/madtsuki/device` starts madtsuki's device flow and keeps the device code, `POST /v1/auth/madtsuki/device/poll` reports `pending`, `slow_down`, `denied` or `expired` and, once approved, checks madtsuki's access token and signs in the account's player or links it to the bearer's player (409 rather than merge two players). The routes exist only with `MADTSUKI_CLIENT_ID` and `MADTSUKI_CLIENT_SECRET`; `GET /health` now says which sign-ins the server offers (`signIn`), and the game shows its madtsuki buttons only then. The game holds no madtsuki client details. Players gain `madtsukiLinked`.

## 0.1.0

### Minor Changes

- [#51](https://github.com/madtsuki/blockbro/pull/51) [`0472c7d`](https://github.com/madtsuki/blockbro/commit/0472c7d8b6c27a306b7b1d38b3008f5d52886fc5) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Blocks and keys work as in the original game: pick one up from any side (beside you either way, above your head, or the one you stand on; never through a tile), and a carried one is held shrunk in your hands and hits nothing, so you fit through any gap you fit through alone. It leaves your hands full size, so a throw or drop needs room above or in front. The CLI's ASCII view names the held item (`holding b2`). Sim version 7.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`d04a4ed`](https://github.com/madtsuki/blockbro/commit/d04a4ed8628aad9f348710433276618a0e93a3b6) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Controls: keyboard, gamepad and touch all go through the Input Map, made at start-up with the defaults from the GDD (arrows or A/D, Space or W to jump, E or J to act; stick or D-pad, A, X; on-screen buttons on touch screens). Remapped controls are saved on the device and read back at start-up.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`131d9fc`](https://github.com/madtsuki/blockbro/commit/131d9fcec80e854171b4862b24f9bc9dce4e1f7c) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Juice: the player squashes and stretches, dust puffs where things land, and specks burst for keys, doors, power-ups, portals and clears. Reduced motion turns it off.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`e1903cf`](https://github.com/madtsuki/blockbro/commit/e1903cf0f75d8f1eac108d70fa97723da31ac96c) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Blocks: pick up the block in front with Act, carry it above your head, throw it (running throws far and flat, jumping throws high) or drop it at your feet; blocks fall, slide, stack, can be stood on and come back when they fall out of the level. Levels are now JSON files (docs/LEVEL_FORMAT.md).

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`fd32d24`](https://github.com/madtsuki/blockbro/commit/fd32d24593defc89438418563d00931a82d3d6ba) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The game opens on a main menu. Play starts an adventure run at Dawn that follows the doors you take to The End, with a run clock on screen, a pause menu (Esc or Start) and a results screen with each level's time and XP and your XP bar. Pick a character from six; your choice and XP are kept on this device until online profiles arrive.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`843b0c8`](https://github.com/madtsuki/blockbro/commit/843b0c8cae2e4c9097841bd525dfc196950012d8) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Options, from the main menu or the pause menu: master, music and effects volume, remappable keys and gamepad buttons, text size, reduced motion and screen shake. Keys and doors now show each key's shape as well as its number and colour.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`17ebdf2`](https://github.com/madtsuki/blockbro/commit/17ebdf22f314dd0368ae11634acfc5bb74391cd2) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Online play: a guest account on first need, cleared levels sent to the server with their run logs (kept on the device while offline), leaderboards for the adventure and each level, and a profile with your name, player level, stats and recovery code.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`e837bb5`](https://github.com/madtsuki/blockbro/commit/e837bb550c66365a9ade3d5c29628bba24dccfec) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Jump feel: apex hang (gravity is lighter near the top of a jump while Jump is held) and corner correction (a jump that clips a ceiling corner by a few pixels slides past it). New tuning keys: `apex_hang_speed`, `apex_gravity_pct`, `corner_correction_px`.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`e1c1604`](https://github.com/madtsuki/blockbro/commit/e1c1604e7c531f7bd70dbd23d1a64605bca9be62) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Steam: desktop builds with GodotSteam sign in as the Steam player, and seven achievements are earned from play and set on Steam.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`65be3e1`](https://github.com/madtsuki/blockbro/commit/65be3e1e00c2b4242a284adebcd8cfea1d2c1fe1) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A playground level that uses every mechanic: carry a block onto a button to open a gate, go through a portal, take the speed power-up for a boosted jump onto a ledge, and carry the key to the door. The game now opens on it.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`6f270e4`](https://github.com/madtsuki/blockbro/commit/6f270e4451f0e9b91ff4c74d951383af341e244a) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The game uses the original art, animation and audio when the private assets are installed (`pnpm --filter @blockbro/game private-assets`, docs/PRIVATE_ASSETS.md): each level's tiles, props, backdrops and sky, animated characters, the block, key and door, the music, and the jump and running sounds. Without them it draws its stand-ins as before. The level converter's `--art` writes each level's art to a checkout of the private repository.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`3915d32`](https://github.com/madtsuki/blockbro/commit/3915d320419983ee5c70d9667e2f28a679eee8fb) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Ghosts: each level's best run is kept on the device and raced as a see-through ghost on the next try (Options → Display can turn it off), and any run on a level leaderboard can be raced as practice. The level clock now counts up while you play.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`73d56d2`](https://github.com/madtsuki/blockbro/commit/73d56d2706437eddb994bb84c387cc9ccb8d5571) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The game is playable: the entry scene plays the sandbox with code-drawn placeholder views for the player, blocks, keys, doors, buttons, gates, portals and power-ups, smoothed between ticks by physics interpolation, and a camera that follows the player. F1 shows a debug overlay (tick, state hash, held input, player position and speed) and the sim's hitboxes; R restarts.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`362663c`](https://github.com/madtsuki/blockbro/commit/362663c10cab092f7aa3fdc1c299d6f6bfd3e67e) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Tips for new players: one at a time, for walking, jumping, picking up, throwing and using a key, naming your own controls. A tip goes once you do it and never comes back; Options → Controls → "Show tips again" brings them back.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`92189de`](https://github.com/madtsuki/blockbro/commit/92189de8e4df3df8f2a42d4d74194beb865ae615) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Keys and doors: keys are carried like blocks but stop nothing; carrying a key into a door that lists its number and pressing Act opens it and clears the level through that door's exit. A wrong key is refused and kept. The level clock starts at the first input and a cleared level ignores input.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`2849aa2`](https://github.com/madtsuki/blockbro/commit/2849aa263e941a6c1547107b2d65b15cde2d4e42) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The website looks like the game: the home page's pitch sits on a screenshot of a level with BlockBro standing in it, each "How to play" step shows the game doing it, the play page shows the level behind "Click to play", BlockBro breathes with his own animation frames, and the 404 page shows the game's door. The pictures come from the private assets (docs/PRIVATE_ASSETS.md); without them the site draws its stand-ins as before. The game's new `website-art` command renders them.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`43fa609`](https://github.com/madtsuki/blockbro/commit/43fa6098d9bebba2e1151a118fb9515d43895746) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Sound effects for every event in a level (jumps, landings, keys, doors, buttons, gates, portals, power-ups, clearing a level) and menu clicks, made by the game itself and played on the Effects bus.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`d22147d`](https://github.com/madtsuki/blockbro/commit/d22147dc1f6f678c8f89e73c30ebb4b4885b1e46) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Buttons, gates, portals and the speed power-up. A button is down while the player or a block is on it and slides its gates open; gates are solid, carry what rests on them and never crush anything. Portals move the player to their twin with its speed kept. The speed power-up gives faster running and higher jumps for a while and comes back later. New tuning keys: `gate_speed`, `boost_ticks`, `powerup_respawn_ticks`, `boost_speed_pct`, `boost_jump_pct`.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`eb621bd`](https://github.com/madtsuki/blockbro/commit/eb621bdad07504dcc1575bf145cb666bfdab0394) Thanks [@angelrdavila](https://github.com/angelrdavila)! - A run verifier: the game can replay an uploaded run log headlessly (`--verify <log> --level <id> --exit <n> --ticks <n>`) and print whether it clears the level through that door in that time. A "Verifier" export preset builds it for the server.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`cff300d`](https://github.com/madtsuki/blockbro/commit/cff300dd9a99aa08f51b4fecaaf6ee174b240033) Thanks [@angelrdavila](https://github.com/angelrdavila)! - The game's UI Theme is built from the shared brand tokens (Fredoka, the brand colours, thick ink borders), and keys are drawn in their colour-blind-safe brand colours.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`ab80bb1`](https://github.com/madtsuki/blockbro/commit/ab80bb1b7a7807d4e5bedab2b85b22e52cc813c7) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Desktop builds for Windows, macOS and Linux (`export:windows`, `export:macos`, `export:linux`), built and boot-checked on every pull request.

### Patch Changes

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`26d36b7`](https://github.com/madtsuki/blockbro/commit/26d36b7a39f66e1488b7492ff70fe33386fb323c) Thanks [@angelrdavila](https://github.com/angelrdavila)! - `BLOCKBRO_RELEASE_TEMPLATE` exports with a custom release template, such as GodotSteam's for the Steam builds.

- [#50](https://github.com/madtsuki/blockbro/pull/50) [`85a393c`](https://github.com/madtsuki/blockbro/commit/85a393c6167d58e6fc16522ac8e6553953791fa3) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Keys in low nooks can be picked up: a carried key stops nothing, so it no longer needs headroom above the player or catches on ceilings, and a key let go in a low passage drops at the player's feet instead of into the ceiling. Twelve keys could not be picked up at all, and Dawn's two only from one exact spot. Sim version 6.

- [#1](https://github.com/madtsuki/blockbro/pull/1) [`c7368d9`](https://github.com/madtsuki/blockbro/commit/c7368d9d926bb44281aa8732c18fbc3f2ec4d96c) Thanks [@angelrdavila](https://github.com/angelrdavila)! - Web builds can be exported with the server's URL built in, so the itch.io build reaches the leaderboards; the website's own build still uses its /api.
