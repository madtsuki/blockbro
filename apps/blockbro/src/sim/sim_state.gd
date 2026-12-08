class_name SimState
## Everything that changes during a run. Two states with the same hash behave the same from then
## on, given the same world, tuning and inputs.

var tick := 0
## SimRng state.
var rng := SimRng.ZERO_SEED
## The input mask of the previous tick, to tell a press from a hold.
var prev_mask := 0
var player := SimPlayer.new()
## Blocks, in SimWorld.items order.
var items: Array[SimItem] = []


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
	return state


## An independent copy.
func copy() -> SimState:
	return SimState.from_dict(to_dict())


## Short hash of the state, written to the run log every 60 ticks and compared on replay.
func state_hash() -> String:
	return JSON.stringify(to_dict(), "", true).sha256_text().left(16)
