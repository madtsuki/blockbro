class_name SimEvent
## Something that happened during a tick. Audio, effects, the HUD and the run log react to events;
## the sim never reads them back. docs/GDD.md §4 lists them with what players notice.

const PLAYER_JUMPED := "player_jumped"
const PLAYER_LANDED := "player_landed"
const PLAYER_FELL := "player_fell"
## `data.item`: index into SimState.items.
const BLOCK_PICKED := "block_picked"
## `data.item`, `data.how`: CarryRules.HOW_RUN, HOW_JUMP or HOW_DROP.
const BLOCK_THROWN := "block_thrown"
## `data.item`, `data.speed`: falling speed when it landed.
const BLOCK_LANDED := "block_landed"
## `data.item`: it fell out of the level and is back where the level placed it.
const BLOCK_RESPAWNED := "block_respawned"

var tick: int
var type: String
var data: Dictionary


func _init(p_tick: int, p_type: String, p_data: Dictionary = { }) -> void:
	tick = p_tick
	type = p_type
	data = p_data


func to_dict() -> Dictionary:
	return { "tick": tick, "type": type, "data": data }
