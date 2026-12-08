class_name SimEvent
## Something that happened during a tick. Audio, effects, the HUD and the run log react to events;
## the sim never reads them back.

const PLAYER_JUMPED := "player_jumped"
const PLAYER_LANDED := "player_landed"
const PLAYER_FELL := "player_fell"

var tick: int
var type: String
var data: Dictionary


func _init(p_tick: int, p_type: String, p_data: Dictionary = { }) -> void:
	tick = p_tick
	type = p_type
	data = p_data


func to_dict() -> Dictionary:
	return { "tick": tick, "type": type, "data": data }
