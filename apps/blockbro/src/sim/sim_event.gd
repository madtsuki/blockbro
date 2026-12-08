class_name SimEvent
## Something that happened during a tick. Audio, effects, the HUD and the run log react to events;
## the sim never reads them back. docs/GDD.md §4 lists them with what players notice.

const PLAYER_JUMPED := "player_jumped"
const PLAYER_LANDED := "player_landed"
const PLAYER_FELL := "player_fell"
## Item events come in a block_ and a key_ flavour (`item_type`). `data.item` is the index into
## SimState.items.
const BLOCK_PICKED := "block_picked"
const KEY_PICKED := "key_picked"
## `data.how`: CarryRules.HOW_RUN, HOW_JUMP or HOW_DROP.
const BLOCK_THROWN := "block_thrown"
const KEY_THROWN := "key_thrown"
## `data.speed`: falling speed when it landed.
const BLOCK_LANDED := "block_landed"
const KEY_LANDED := "key_landed"
## It fell out of the level and is back where the level placed it.
const BLOCK_RESPAWNED := "block_respawned"
const KEY_RESPAWNED := "key_respawned"
## `data.door`, `data.exit`: a carried key opened a door.
const DOOR_OPENED := "door_opened"
## `data.door`, `data.key`: the carried key does not open this door.
const DOOR_REFUSED := "door_refused"
## `data.exit`, `data.ticks` (level time): the run is over.
const LEVEL_CLEARED := "level_cleared"
## `data.button`: the player or a block is on it / has left it.
const BUTTON_DOWN := "button_down"
const BUTTON_UP := "button_up"
## `data.gate`, `data.open`: the gate started opening (true) or closing (false).
const GATE_MOVED := "gate_moved"
## `data.from`, `data.to`: portal indexes; the player went through.
const PORTAL_USED := "portal_used"
## `data.powerup`, `data.kind`: the player took a power-up.
const POWERUP_TAKEN := "powerup_taken"
## The boost ran out.
const POWERUP_ENDED := "powerup_ended"
## `data.powerup`: a taken power-up is back.
const POWERUP_RESPAWNED := "powerup_respawned"

var tick: int
var type: String
var data: Dictionary


func _init(p_tick: int, p_type: String, p_data: Dictionary = { }) -> void:
	tick = p_tick
	type = p_type
	data = p_data


func to_dict() -> Dictionary:
	return { "tick": tick, "type": type, "data": data }


## The event type for an item of `kind` (SimEntity.BLOCK or KEY): `item_type(KEY, "picked")` is
## KEY_PICKED.
static func item_type(kind: String, what: String) -> String:
	return "%s_%s" % [kind, what]
