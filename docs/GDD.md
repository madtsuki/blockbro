# BlockBro: Game Design Document

One player, one block-filled level at a time. You carry blocks, throw them, stack them and stand on
them to reach a key, then pick the door the key opens. Each door leads to a different next level, so
every run through the world takes its own path to The End. Levels take ten seconds to a minute once
solved; the clock runs from the first step, and the fastest runs go on the leaderboard.

Genre references: precision puzzle platformers and block-pushing puzzle games, by principle. The
theme, characters, names, art and levels are BlockBro's own.

> **Status: draft for review.** This was written from the Unity version (`BlockBro-old`) at the
> start of the rewrite. Everything marked *proposed* needs a decision before phase 1 ends
> (docs/MIGRATION.md). Rules follow the madtsuki playbook; where BlockBro differs from its
> Default, §0 says why.

## 0. Game profile and technical shape

| Question | Answer |
| --- | --- |
| Session length | A level run: 10–60 s once solved. An adventure run (Dawn to The End): about 10–20 minutes |
| Players per simulation | 1 |
| Hidden information matters? | No |
| What outlives a session | Progression: XP and player level, best times, leaderboard places, adventure progress, unlocked characters. Options and key bindings on the device |
| Who owns the sim (engine physics inside?) | Us. The sim is pure GDScript with integer maths; Godot physics is not used for gameplay (decided 2026-12-07, MIGRATION.md D1) |
| Join in progress | Not applicable |
| Platforms and main controller | Web first (desktop and phone browsers), then desktop builds for Steam. Keyboard, gamepad and touch |
| Business model | Open question: free on the web, paid on Steam, cosmetics only? See §14 |
| Could children play it? | Maybe. No chat, no ads aimed at children, no paid random items |

| Choice | Ours | Why (and what the Default would have been) |
| --- | --- | --- |
| Sync model | None | Single-player |
| Record of truth | A level run is its input log (header + input changes), decided with D1 | Same as the Default at the scale of one level. It makes leaderboard times verifiable, gives replays and ghosts for free, and turns every bug report into a test |
| Replay / reproduction method | Input log + deterministic sim | The Unity version trusted a client timer, so times could be faked |
| Bug-report bundle | The run log up to the report marker, with build, sim, tuning and level hashes | An agent replays it to the tick with the CLI |
| Determinism level | Per level run, bit-identical on desktop and web, decided with D1 | The Default is full cross-platform determinism; ours is the same within a level. Proven by the phase 1 spike before content work |
| What persists, where | Device: options, bindings, chosen character. Server: account, runs, best times, XP, adventure progress | Server-held because leaderboards and cross-device play need it ([persistence](#13-persistence)) |
| Retention for uploaded logs | Personal bests and leaderboard runs: while they stand. Other runs and reports: 90 days, *proposed* | Enough to reproduce reports; erasure by player id |

## 1. Pillars *(proposed)*

1. **Blocks are the toolkit.** Every obstacle is solved by carrying, throwing, stacking or weighing
   down with blocks. Test: each level's solution replay uses blocks in a way the level teaches.
2. **Easy to read, satisfying to master.** A first clear is a puzzle; the next fifty are a speedrun.
   Test: playtesters replay a cleared level to beat their time without being asked.
3. **Your path through the world.** Two or three doors per level, opened by matching keys, branch
   the run. Test: two players' runs to The End differ.
4. **Play in one click.** A link opens the game in a browser; keyboard, gamepad or touch.
   Test: from link to moving the character in under 10 s on a mid phone.

## 2. The player

| Verb | Does |
| --- | --- |
| Move | Run left and right |
| Jump | Jump; height depends on how long it is held *(proposed)* |
| Act | Pick up the nearest block or key on any side (beside, above or underfoot); throw or drop what is carried; open a door with a carried key |

Carrying changes the throw: running throws far and flat, jumping throws high, standing drops at the
feet (Unity values in §7).

## 3. Winning a level

Carry a key into a door it opens and press Act. The level's time is the number of ticks from the
first input (any control but Report) to the door, at 60 ticks per second. The final level, The End, leads to the run's
results screen.

**Stalls.** A level can be made unwinnable (a key thrown into a pit). Restart is one button. A
level's time counts from the first input of the attempt that clears it, so a restart costs the
time already played but nothing is added to the run; the run's time is the sum of its level times,
as the server adds them up.

## 4. Systems

From the Unity version; rules to be re-stated with tuning keys and events in phase 1.

- **Player.** Runs, jumps and falls on the tile grid; falling out of the bottom of a level puts
  the player back at the spawn *(proposed: or restarts the level)*. Events: `player_jumped`,
  `player_landed`, `player_fell`.
- **Blocks.** Solid 32 px boxes that fall, slide to a stop, stack and do not rotate; they cannot
  be pushed. Act picks up the nearest block within reach on any side of the player (beside,
  above, or the one underfoot; on a tie, the one faced) if no tile lies between them and nothing
  rests on it. A carried block is held shrunk in the hands and collides with nothing, so the
  player fits through any gap the player alone fits through. Act again lets it go at full size:
  running throws far and flat, in the air throws high, standing still sets it down at the feet in
  front (throws keep the player's own speed). A throw starts above the head, else in front; a drop
  goes in front, else on top of the block or stack in front, else above the head; where none has
  room it stays in hand. A falling block
  can land on the player's head. A block that falls out of the level comes back where the level
  placed it. Events: `block_picked`, `block_thrown` (`how`: run, jump, drop), `block_landed`,
  `block_respawned`.
- **Keys and doors.** A key has a number from 1 to 9 (Unity: the first `true` in a list of bools)
  and is picked up, carried, thrown and dropped like a block, but nothing collides with it, so
  one let go where nothing else fits drops at the player's feet. A door opens for the key numbers
  it lists: carry a key into it and press Act. The right key opens it and clears the level
  through that door's exit; a wrong key is refused and stays in hand; Act at a door with
  a block in hand throws the block as usual. Each level has up to three doors (`door1..door3`, exits
  1 to 3), each leading to a different next level (`data/levels.json`). A cleared level ignores
  input. Events: `key_picked`, `key_thrown`, `key_landed`, `key_respawned`, `door_opened`,
  `door_refused`, `level_cleared` (`exit`, `ticks`).
- **Buttons and gates.** A button is down while the player or a block overlaps it. Each gate it
  lists slides toward open (the level sets how far and which way; Unity's were 2.5 tiles) at
  `gate_speed`, and slides back when no button of its is down. Gates are solid and pass through
  tiles. A gate stops flush against the player or an item in its way and goes on once it is
  clear; it carries what rests on it, and a rising gate stops when its load cannot go higher, so
  nothing is crushed. Events: `button_down`, `button_up` (`button`), `gate_moved` (`gate`, `open`:
  it started opening or closing).
- **Portals.** Paired portals (red/blue, green/pink in Unity; any two of a pair number) move the
  player to the twin: feet on the twin's bottom edge, centred, speed and carried item kept. The
  twin does nothing until the player has stepped off it, and a portal does nothing when the body
  would not fit at the twin. Items do not use portals. Events: `portal_used` (`from`, `to`).
- **Speed power-up (lolli).** Touching it gives `boost_ticks` of faster running
  (`boost_speed_pct`) and higher jumps (`boost_jump_pct`, 1.5× speed as in Unity); taking another
  restarts the time. It comes back after `powerup_respawn_ticks`. Events: `powerup_taken`,
  `powerup_ended`, `powerup_respawned`.
- **Adventure run.** Starts at Dawn, follows the doors chosen, ends at The End. Total time and XP
  are summed per run; the run's XP is banked on the player when it reaches the end, as in Unity,
  and an abandoned run banks nothing. Up to three runs at once, like Unity's three save slots. A
  cleared level shows for a second, then the next one starts; the HUD shows the level's time and
  the run's. The pause menu (Esc, Start) resumes, restarts the level or leaves for the main menu,
  and shows the build version. The results screen lists each level's door, time and XP, and fills
  the XP bar.
- **XP and player level.** XP per level from base XP × difficulty × target time ÷ player time, with a
  floor of half the base XP, in integer maths (difficulty in hundredths, rounded down;
  `xpForLevelRun` in `packages/contracts`). Unity added half the base XP to any award below the
  base instead, so a run just slower than the target earned more than one on it. Player levels
  from the Unity threshold table (`player-level.json`, now `PLAYER_LEVEL_MAX_XP`), up to level 100.
- **Characters.** Cosmetic skins with the same hitbox: BlockBro (default), CapBro, Lumberjack, Monkey,
  Violet, and Stevo (drawn, not yet wired up in Unity). All are available from the start until
  unlocks are decided *(open)*; the choice is kept on the device. Code-drawn placeholders until
  our art is cleared (D3).
- **Gallery.** The main menu's Gallery shows the game's art: every character playing each of its
  animations (with and without a block), the level objects, and the scenery tiles, props and skies.
  Hover, focus or press a tile to see it large. Looking only; it changes nothing.
- **Free roam.** A mode with no timer or XP, used for testing in Unity. Keep or drop *(open)*.

Dropped from Unity: the request "obfuscation" in `Spaceship.cs` (replaced by server sessions and
verified runs) and the developer key bindings keyed to machine ids.

## 5. Levels

The Unity world has 31 level scenes. 28 are in the door graph, Vortex is in the graph but no door
leads to it, and Caves, Mistwood and Portalglade are not in the graph. Full list, object counts
and links: [ASSETS.md](ASSETS.md#levels) and [MIGRATION.md](MIGRATION.md).

Level checks (phase 3): every level has a recorded solution that clears it through each of its
doors; every key and door is reachable; no ledge needs a frame-exact jump.

## 6. Controls

Input mask: `LEFT RIGHT UP DOWN JUMP ACT REPORT`, one bit each. Pause and restart are outside the
sim. UP and DOWN are reserved for aiming throws and dropping through platforms. Every device goes
through the Input Map (`src/input/input_actions.gd`), so the sim only ever sees the mask.

| Device | Mapping |
| --- | --- |
| Keyboard | Arrows or A/D (Up arrow, Down arrow or S for up and down), Space or W to jump, E or J to act, R restart, Esc pause, F8 report a bug, F1 debug overlay |
| Gamepad | Left stick or D-pad, A jump, X act, Y restart, Start pause |
| Touch | Left and right buttons on the left thumb, Jump and Act on the right thumb; shown only on touch screens |

Remapped controls are saved on the device (`user://bindings.cfg`); only remapped actions are
saved, the rest keep their defaults. The options screen that edits them comes in phase 5.4.

Forgiveness, from the playbook's feel page, each a tuning key with a test pinning it:

| Feel | Does | Keys |
| --- | --- | --- |
| Coyote time | A jump still works for a few ticks after walking off a ledge | `coyote_ticks` |
| Jump buffer | A jump pressed just before landing fires on landing | `jump_buffer_ticks` |
| Variable jump height | Releasing Jump while rising cuts the jump short | `jump_cut_pct` |
| Apex hang | Gravity is lighter near the top of a jump while Jump is held | `apex_hang_speed`, `apex_gravity_pct` |
| Corner correction | A rising body that clips a ceiling corner by a few pixels slides past it | `corner_correction_px` |

The Unity version had none of these.

## 7. Tuning

All numbers live in `apps/blockbro/data/tuning.json`, in sim units (pixels, sub-pixels per tick,
ticks); `src/sim/tuning.gd` lists the keys and their ranges. The phase 1 values are placeholders
until the feel pass in phase 2. The Unity values, kept as a reference (Unity units and forces,
50 Hz physics):

| Thing | Unity value |
| --- | --- |
| Player: mass, gravity scale, linear drag | 5, 9, 7 |
| Player: move speed, speed with lolli | 17, 20 |
| Player: jump force | 220 (×1.5 with lolli) |
| Throw while running (x, y) | 150, 150 |
| Throw while jumping (x, y) | 65, 20 |
| Block: mass, linear drag, rotation | 15, 0.5, frozen |
| Gate travel | 2.5 units |

Target times per level live with the level data; the Unity values were placeholders (most are
10,000 ms).

## 8. Bots

A puzzle platformer has no opponents, so "bots are players" takes this form:

- **Solution replays**: a recorded human run per level and per door. They are the golden tests and
  the proof that each level can be cleared.
- **Fuzzer**: random inputs for thousands of runs; passes when nothing throws, no value leaves its
  range and no entity leaves the level bounds.
- **Planner** *(later)*: a search over block positions to find solutions and estimate par times.

## 9. Audio and feel

The Unity version had three sounds (music, jump, running). The rewrite starts from the event list:
every event in §4 gets a sound and a visual. Sounds are short chiptune-like effects the game makes
itself, so they stay light on the web and carry no licence questions; landings are louder when hard,
doors and clears play rising arpeggios, and a refused door buzzes low. The table is
[AUDIO.md](AUDIO.md). Music comes later.

The visuals are view-only juice (`src/game/juice.gd`), drawn in code so they outlast the stopgap
art: the player stretches on a jump and squashes on landing, springing back in 0.16 s; dust puffs
from the player's feet on every landing and from blocks and keys that land hard; specks burst when
a key is taken (gold), a door opens (gold), a power-up is taken (pink), the player comes out of a
portal (its colour) and a level is cleared (green). Hard landings and falling out shake the camera.

## 9b. Options and accessibility

Master, music and effects volume; key and button remapping; reduced motion; screen shake slider;
text size; colour-blind-safe key and door colours with a shape or number on each. Saved on the
device, never in a run log.

- **Where:** Options on the main menu, and over the pause menu. Changes apply at once.
- **Volumes:** 0–100 on the Master, Music and Effects buses; 0 mutes.
- **Controls:** pick an action, press a key or pad button. It replaces that device's controls for
  the action and is taken from any other action that had it; sticks keep their defaults. Esc
  cancels (except when binding Pause). Reset puts every control back.
- **Text size:** 100, 125 or 150% of every font size in the UI Theme.
- **Reduced motion:** no screen shake, no squash and stretch, dust or bursts, and bars show their
  end at once.
- **Screen shake:** 0–100% of the shake for a hard landing or falling out of the level.
- **Keys and doors:** every key shows its number and its shape (circle, triangle, square, diamond,
  star, heart, plus, crescent, drop, from the brand tokens); doors show the shapes, in the keys'
  colours, and the numbers of the keys they open for.

## 9c. Teaching

Dawn teaches walk, jump, pick up and throw by layout, with no text walls. A first-time player gets
one tip per new verb, on the screen where it matters (`src/flow/tips.gd`), one at a time under the
run clock:

| Verb | Shows when | Goes when |
| --- | --- | --- |
| Walk | A level starts | The player has walked two tiles |
| Jump | Walking is learnt | The player jumps |
| Pick up | A block is within three tiles across and two up or down, hands empty | Anything is picked up |
| Throw | A block is in hand | Anything is thrown or dropped |
| Use a key | A key is in hand | A door is tried, opened or refused |

Tips name the player's own controls (remapped keys, the gamepad, or the on-screen buttons on touch
screens). A verb done before its tip shows counts as learnt, so players who know the game see
little. An ignored tip hides after 10 seconds and rests for 30 before it shows again. Learnt verbs
are kept on the device; Options → Controls → "Show tips again" forgets them.

## 9d. Ghosts

A ghost is a recorded run drawn see-through beside the player, replayed from its run log in the
player's own sim (`src/runlog/ghost.gd`), so it moves exactly as that run did. The race is by the
level clock: the ghost waits at its start until the player first moves, then keeps pace tick for
tick, and stays at the door once its run is over. The clock under the level name counts from the
first move.

- **Your best:** each level's fastest clear is kept on the device (`GhostStore`), and the next run
  of that level races it. Options → Display → "Ghost of your best run" turns it off.
- **A board's run:** on a level's leaderboard, **Race** fetches that run's log from the server and
  plays the level as practice: no adventure, nothing uploaded, R to go again, the pause menu to
  leave. A practice clear can still become your best.

A run recorded on another version of the level, other tuning or another sim cannot be replayed
faithfully, so it has no ghost; any clear replaces such a kept run.

## 10. Milestones

See docs/MIGRATION.md.

## 13. Persistence

Server-held, versioned in `packages/db` migrations: players, runs (with logs), best times,
adventure progress, XP and stats. Device-held: options, bindings, chosen character, each level's
best run for its ghost (§9d), an offline queue of runs to upload, and the account's bearer token.

Accounts start as guests (docs/MIGRATION.md D6): the first launch gets a generated pseudonym, a
bearer token and a recovery code, which the game shows once and which restores the account on
another device. Desktop builds can sign in with Steam instead. XP, the player level and stats are
derived from the player's runs on every read, so nothing stored can drift from them.

The game reaches the server only through the `Api` autoload. Every cleared level of an adventure
run joins a queue on the device with its run log, and the queue is sent in order whenever the
server can be reached: on launch, after each clear, and when a run ends. Playing offline loses
nothing; the profile shows the XP kept on the device until the server answers. A run left before
the end is closed on the server, and its cleared levels still count on the level boards. If the
server refuses a level, the rest of that run cannot follow it, so the run is closed and the game
goes on. On the web the API is the page's own `/api`; desktop builds set `blockbro/api/base_url`,
and an empty one plays offline.

The profile can link the player to a madtsuki.com account, or switch the device to the player of
one, through madtsuki.com's device flow run by the BlockBro server: the game shows a short code
and a button that opens madtsuki.com, where the player approves it (desktop builds open the page
themselves). The buttons appear only when the server says it offers madtsuki sign-in.

## 14. Distribution and money *(open)*

Web first, on the BlockBro website and itch.io; Steam later from the same project. Business model,
store choice and the pitch are decided at Gate 1 with the playbook's distribution, marketing and
monetization pages.
