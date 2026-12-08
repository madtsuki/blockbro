class_name Tuning
## Every gameplay number, read once from data/tuning.json (through TuningFile) before a run. The
## hash goes into the run log header, so a replay knows which numbers it was played with.
##
## Units: `_px` keys are pixels, `_ticks` keys are ticks at 60 Hz, `_pct` keys are percentages,
## speeds are sub-pixels per tick and accelerations are sub-pixels per tick per tick.

## Largest speed or acceleration: under one tile per tick, so collision never skips a tile.
const SPEED_LIMIT := SimConst.TILE - 1
## Every key data/tuning.json must have, with its allowed range. Keys starting with `_` in the
## file are comments.
const RANGES := {
	"player_width_px": [1, SimConst.TILE_PX * 4],
	"player_height_px": [1, SimConst.TILE_PX * 4],
	"run_max_speed": [1, SPEED_LIMIT],
	"run_accel": [1, SPEED_LIMIT],
	"run_decel": [1, SPEED_LIMIT],
	"run_turn_accel": [1, SPEED_LIMIT],
	"air_accel": [0, SPEED_LIMIT],
	"air_decel": [0, SPEED_LIMIT],
	"gravity": [1, SPEED_LIMIT],
	"max_fall_speed": [1, SPEED_LIMIT],
	"jump_speed": [1, SPEED_LIMIT],
	"jump_cut_pct": [0, 100],
	"coyote_ticks": [0, SimConst.TICKS_PER_SECOND],
	"jump_buffer_ticks": [0, SimConst.TICKS_PER_SECOND],
	"apex_hang_speed": [0, SPEED_LIMIT],
	"apex_gravity_pct": [1, 100],
	"corner_correction_px": [0, SimConst.TILE_PX >> 1],
	"pickup_reach_px": [0, SimConst.TILE_PX * 2],
	"throw_run_min_speed": [0, SPEED_LIMIT],
	"throw_run_vx": [0, SPEED_LIMIT],
	"throw_run_vy": [0, SPEED_LIMIT],
	"throw_jump_vx": [0, SPEED_LIMIT],
	"throw_jump_vy": [0, SPEED_LIMIT],
	"item_ground_decel": [0, SPEED_LIMIT],
	"item_air_decel": [0, SPEED_LIMIT],
	"gate_speed": [1, SPEED_LIMIT],
	"boost_ticks": [1, SimConst.TICKS_PER_SECOND * 60],
	"powerup_respawn_ticks": [1, SimConst.TICKS_PER_SECOND * 60],
	"boost_speed_pct": [100, 300],
	"boost_jump_pct": [100, 300],
}

var player_width_px: int
var player_height_px: int
var run_max_speed: int
var run_accel: int
var run_decel: int
var run_turn_accel: int
var air_accel: int
var air_decel: int
var gravity: int
var max_fall_speed: int
var jump_speed: int
var jump_cut_pct: int
var coyote_ticks: int
var jump_buffer_ticks: int
var apex_hang_speed: int
var apex_gravity_pct: int
var corner_correction_px: int
var pickup_reach_px: int
var throw_run_min_speed: int
var throw_run_vx: int
var throw_run_vy: int
var throw_jump_vx: int
var throw_jump_vy: int
var item_ground_decel: int
var item_air_decel: int
var gate_speed: int
var boost_ticks: int
var powerup_respawn_ticks: int
var boost_speed_pct: int
var boost_jump_pct: int
## Why the values cannot be used. Empty when valid.
var errors: Array[String] = []


## Reads a dictionary of int values. Check `is_valid()` before using the result.
static func from_dict(values: Dictionary) -> Tuning:
	var tuning := Tuning.new()
	for key: String in RANGES:
		if not values.has(key):
			tuning.errors.append("missing key %s" % key)
			continue
		if typeof(values[key]) != TYPE_INT:
			tuning.errors.append("%s must be an integer" % key)
			continue
		var value: int = values[key]
		var bounds: Array = RANGES[key]
		var low: int = bounds[0]
		var high: int = bounds[1]
		if value < low or value > high:
			tuning.errors.append("%s is %d, must be %d to %d" % [key, value, low, high])
		tuning.set(key, value)
	for key: Variant in values.keys():
		var text := str(key)
		if not text.begins_with("_") and not RANGES.has(text):
			tuning.errors.append("unknown key %s" % text)
	return tuning


func is_valid() -> bool:
	return errors.is_empty()


func to_dict() -> Dictionary:
	var values := { }
	for key: String in RANGES:
		values[key] = get(key)
	return values


## Short hash of the values, for run log headers.
func tuning_hash() -> String:
	return JSON.stringify(to_dict(), "", true).sha256_text().left(16)
