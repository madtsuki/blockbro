# Audio

What the game sounds like, and why. The code is `apps/blockbro/src/audio/` and the `Sfx` autoload;
the sim never plays anything. Sounds react to sim events (docs/GDD.md §4), so a replay sounds the
same as the run it replays.

## Sources

The Unity game's three sounds come from the private assets ([PRIVATE_ASSETS.md](PRIVATE_ASSETS.md)),
at the volume and pitch Unity played them:

| Sound | Unity file | Plays |
| --- | --- | --- |
| music | `Background.mp3` | Looping, all the time the game runs (the `Music` autoload), at half volume; not in headless runs |
| jump | `jumping.mp3` | In place of the jump recipe below (`Sfx.ORIGINALS`) |
| run | `running.flac` (as Ogg) | Looping while the player runs on the ground (`Sfx.set_running`, from `Play`) |

Their source and licence are still unknown (D4 in docs/MIGRATION.md).

Every other sound effect, and these three when the private assets are not installed (no music,
no footsteps), is made by the game itself: `Synth` renders a short recipe (a square, triangle, sine
or noise wave, a pitch sweep or a few notes, a length and a volume) into a 16-bit mono
`AudioStreamWAV` the first time it is played. This repository holds no audio files.

## Buses

| Bus | Carries | Option |
| --- | --- | --- |
| Master | Everything | Master volume |
| Music | The music | Music volume |
| Effects | Sim event sounds, footsteps and menu clicks | Effects volume |

`default_bus_layout.tres` defines them; `Settings.apply()` sets their volume and mutes a bus at 0.

## Event → sound

`SoundBank.EVENTS` maps each event to a sound and `SoundBank.SOUNDS` holds each sound's recipe. A
test fails when an event in `SimEvent` has no sound. Change this table with them.

| Event | Sound | What it is |
| --- | --- | --- |
| `player_jumped` | jump | Square wave rising 260 → 560 Hz, 110 ms |
| `player_landed` | land | Low triangle thud falling 150 → 60 Hz, 70 ms, quick fade |
| `player_fell` | fall | Long triangle slide 500 → 70 Hz, 520 ms |
| `block_picked` | pick | Short square blip 330 → 660 Hz |
| `key_picked` | key_pick | Two-note sine chime (B5, E6) |
| `block_thrown`, `key_thrown` | throw | Falling noise whoosh |
| `block_landed` | block_land | Noise thump; 8 dB quieter when the landing is soft |
| `key_landed` | key_land | High sine tink; 8 dB quieter when soft |
| `block_respawned`, `key_respawned` | respawn | Rising sine 300 → 900 Hz |
| `door_opened` | door_open | Triangle arpeggio C5, E5, G5 |
| `door_refused` | door_refuse | Two low square buzzes |
| `level_cleared` | clear | Triangle arpeggio C5, E5, G5, C6 |
| `button_down` / `button_up` | button_down / button_up | Square click down / up |
| `gate_moved` | gate | Low noise rumble, 300 ms |
| `portal_used` | portal | Sine sweep 220 → 1400 Hz |
| `powerup_taken` | powerup | Square arpeggio E5, A5, D6 |
| `powerup_ended` | powerup_end | Falling sine 900 → 300 Hz |
| `powerup_respawned` | powerup_back | Quiet rising sine |
| A menu button is pressed | press | Very short quiet square click |

Soft and hard landings use the same line as screen shake (4 pixels a tick). Each play varies the
pitch by up to 4% so repeats do not sound mechanical; that randomness is cosmetic and never reaches
the sim.

## Adding a sound

1. Add the event to `SimEvent` and the sim (docs/GDD.md §4).
2. Add a recipe to `SoundBank.SOUNDS` and the event to `SoundBank.EVENTS`.
3. Add a row above.
