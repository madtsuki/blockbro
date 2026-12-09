class_name SimConst
## Fixed numbers of the simulation. A change here alters results: bump VERSION and re-record the
## replays (.agents/rules/sim.md, "Changing the sim").

## Bumped whenever the same inputs would give different results. Written into every run log header.
const VERSION := 6
const TICKS_PER_SECOND := 60
## Sub-pixel units per pixel. Positions and velocities are integers in these units.
const SUBPIXEL := 256
const TILE_PX := 32
## One tile in sub-pixels.
const TILE := TILE_PX * SUBPIXEL
## Half a pixel in sub-pixels, for centring things of odd pixel size.
const HALF_PX := SUBPIXEL >> 1

## Entity sizes in pixels (docs/LEVEL_FORMAT.md).
const BLOCK_PX := 32
const KEY_W_PX := 24
const KEY_H_PX := 16
const DOOR_W_PX := 32
const DOOR_H_PX := 64
const BUTTON_W_PX := 32
const BUTTON_H_PX := 8
const PORTAL_W_PX := 32
const PORTAL_H_PX := 64
const POWERUP_PX := 20
## Key numbers run 1 to MAX_KEY; a level has up to MAX_EXIT doors (docs/GDD.md §4).
const MAX_KEY := 9
const MAX_EXIT := 3

## SimState.result.
const RUNNING := 0
const CLEARED := 1

## Input mask bits, one per control (docs/GDD.md, "Controls").
const LEFT := 1
const RIGHT := 2
const UP := 4
const DOWN := 8
const JUMP := 16
const ACT := 32
const REPORT := 64
const ALL_INPUTS := LEFT | RIGHT | UP | DOWN | JUMP | ACT | REPORT
## Inputs that start the level clock (REPORT does not).
const PLAY_INPUTS := LEFT | RIGHT | UP | DOWN | JUMP | ACT
