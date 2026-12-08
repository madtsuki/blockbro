class_name SimState
## Everything that changes during a run. Two states with the same hash behave the same from then
## on, given the same world, tuning and inputs.

var tick := 0
## SimRng state.
var rng := SimRng.ZERO_SEED
## The input mask of the previous tick, to tell a press from a hold.
var prev_mask := 0
var player := SimPlayer.new()
## Blocks and keys, in SimWorld.items order.
var items: Array[SimItem] = []
## SimConst.RUNNING, or SimConst.CLEARED once a key opened a door. A cleared run ignores input.
var result := SimConst.RUNNING
## The door slot the level was left through (SimEntity.exit); 0 while running.
var exit := 0
## The tick of the first play input, when the level clock starts; -1 before it.
var started_tick := -1
## The tick the door opened; -1 while running.
var cleared_tick := -1
## Per SimWorld.buttons: pressed this tick.
var buttons_down: Array[bool] = []
## Per SimWorld.gates: how far it has slid from closed, in sub-pixels.
var gate_x: Array[int] = []
var gate_y: Array[int] = []
## Per SimWorld.powerups: ticks until it is back; 0 when it can be taken.
var powerup_wait: Array[int] = []


## The next random 32-bit value; advances the run's RNG.
func next_random() -> int:
	rng = SimRng.next_state(rng)
	return rng


## A random int in `[0, n)`; advances the run's RNG.
func random_below(n: int) -> int:
	return SimRng.below(next_random(), n)


func to_dict() -> Dictionary:
	var item_dicts: Array[Dictionary] = []
	for item: SimItem in items:
		item_dicts.append(item.to_dict())
	return {
		"tick": tick,
		"rng": rng,
		"prev_mask": prev_mask,
		"player": player.to_dict(),
		"items": item_dicts,
		"result": result,
		"exit": exit,
		"started_tick": started_tick,
		"cleared_tick": cleared_tick,
		"buttons_down": buttons_down.duplicate(),
		"gate_x": gate_x.duplicate(),
		"gate_y": gate_y.duplicate(),
		"powerup_wait": powerup_wait.duplicate(),
	}


static func from_dict(values: Dictionary) -> SimState:
	var state := SimState.new()
	state.tick = values["tick"]
	state.rng = values["rng"]
	state.prev_mask = values["prev_mask"]
	var player_values: Dictionary = values["player"]
	state.player = SimPlayer.from_dict(player_values)
	for item_values: Dictionary in values["items"]:
		state.items.append(SimItem.from_dict(item_values))
	state.result = values["result"]
	state.exit = values["exit"]
	state.started_tick = values["started_tick"]
	state.cleared_tick = values["cleared_tick"]
	state.buttons_down.assign(values["buttons_down"])
	state.gate_x.assign(values["gate_x"])
	state.gate_y.assign(values["gate_y"])
	state.powerup_wait.assign(values["powerup_wait"])
	return state


## The level time in ticks: from the first play input to the door. 0 until cleared.
func level_ticks() -> int:
	if result != SimConst.CLEARED:
		return 0
	return cleared_tick - started_tick


## The level clock: ticks since the first play input (0 before it), stopping at the door. Read
## only by the screen and ghosts; the sim never uses it.
func clock_ticks() -> int:
	if started_tick < 0:
		return 0
	return (cleared_tick if result == SimConst.CLEARED else tick) - started_tick


## An independent copy.
func copy() -> SimState:
	return SimState.from_dict(to_dict())


## Short hash of the state, written to the run log every 60 ticks and compared on replay.
func state_hash() -> String:
	return JSON.stringify(to_dict(), "", true).sha256_text().left(16)
