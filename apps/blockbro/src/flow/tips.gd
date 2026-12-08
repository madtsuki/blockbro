class_name Tips
## One tip per new verb (docs/GDD.md §9c): walk, jump, pick up, throw, and use a key. A tip shows
## when its verb is the next thing to learn and the level offers it, and goes once the player does
## it. A verb done before its tip ever shows counts as learnt, so players who know the game see
## little. Learnt verbs are kept on the device (Settings.tips_seen).
##
## Reads the sim state and events after each tick; never writes them.

const MOVE := "move"
const JUMP := "jump"
const PICK := "pick"
const THROW := "throw"
const KEY := "key"
## In teaching order: one tip at a time, the first one due.
const ORDER: Array[String] = [MOVE, JUMP, PICK, THROW, KEY]
## A tip left undone hides after this many ticks, then waits SNOOZE_TICKS before showing again.
const SHOW_TICKS := 10 * SimConst.TICKS_PER_SECOND
const SNOOZE_TICKS := 30 * SimConst.TICKS_PER_SECOND
## Walking this far counts as having walked.
const WALK_DISTANCE := 2 * SimConst.TILE
## A block this near (across, and up or down) brings up the pick-up tip.
const NEAR_X := 3 * SimConst.TILE
const NEAR_Y := 2 * SimConst.TILE

## Verbs learnt, in the order learnt.
var seen: PackedStringArray = []
## The tip on screen, or "".
var showing := ""

var _shown_at := 0
var _snoozed: Dictionary[String, int] = { }
var _start_x := 0
var _started := false
var _last_tick := -1


func _init(p_seen: PackedStringArray = PackedStringArray()) -> void:
	seen = p_seen.duplicate()


## Takes in one tick. True when `showing` changed.
func step(state: SimState, events: Array[SimEvent]) -> bool:
	if not _started:
		_started = true
		_start_x = state.player.x
	if state.tick < _last_tick:
		# The level restarted: the tip on screen starts its time again.
		_shown_at = state.tick
		_snoozed.clear()
	_last_tick = state.tick
	var before := showing
	for tip: String in ORDER:
		if not seen.has(tip) and _done(tip, state, events):
			seen.append(tip)
			if showing == tip:
				showing = ""
	if not showing.is_empty() and state.tick - _shown_at >= SHOW_TICKS:
		_snoozed[showing] = state.tick + SNOOZE_TICKS
		showing = ""
	if showing.is_empty():
		for tip: String in ORDER:
			if seen.has(tip) or state.tick < _snoozed.get(tip, 0):
				continue
			if _due(tip, state):
				showing = tip
				_shown_at = state.tick
				break
	return showing != before


## What tip `tip` says, with the player's own controls.
static func text(tip: String) -> String:
	var act := Tips.controls(InputActions.ACT)
	match tip:
		MOVE:
			var left := Tips.controls(InputActions.MOVE_LEFT)
			return "Walk with %s and %s." % [left, Tips.controls(InputActions.MOVE_RIGHT)]
		JUMP:
			return "Jump with %s. Hold it to jump higher." % Tips.controls(InputActions.JUMP)
		PICK:
			return "Walk up to a block and press %s to pick it up." % act
		THROW:
			var ways := "run to throw far, jump to throw high, stand still to drop"
			return "Press %s to throw: %s." % [act, ways]
		KEY:
			return "Carry the key to the door showing its shape, and press %s." % act
	return ""


## How to press `action`: the on-screen button on touch screens, else the bound keys and buttons.
static func controls(action: StringName) -> String:
	if DisplayServer.is_touchscreen_available():
		return "the %s button" % str(Remap.NAMES.get(action, action))
	var events: Array[InputEvent] = []
	if InputMap.has_action(action):
		events = InputMap.action_get_events(action)
	else:
		events = Remap.events_of({ }, action)
	return Remap.describe(events)


func _due(tip: String, state: SimState) -> bool:
	var player := state.player
	match tip:
		MOVE:
			return true
		JUMP:
			return seen.has(MOVE)
		PICK:
			return player.carrying < 0 and _block_near(state)
		THROW:
			return player.carrying >= 0 and state.items[player.carrying].kind == SimEntity.BLOCK
		KEY:
			return player.carrying >= 0 and state.items[player.carrying].kind == SimEntity.KEY
	return false


func _done(tip: String, state: SimState, events: Array[SimEvent]) -> bool:
	match tip:
		MOVE:
			return absi(state.player.x - _start_x) >= WALK_DISTANCE
		JUMP:
			return _has(events, [SimEvent.PLAYER_JUMPED])
		PICK:
			return _has(events, [SimEvent.BLOCK_PICKED, SimEvent.KEY_PICKED])
		THROW:
			return _has(events, [SimEvent.BLOCK_THROWN, SimEvent.KEY_THROWN])
		KEY:
			return _has(events, [SimEvent.DOOR_OPENED, SimEvent.DOOR_REFUSED])
	return false


func _block_near(state: SimState) -> bool:
	for item: SimItem in state.items:
		var across := absi(item.x - state.player.x) <= NEAR_X
		if item.kind == SimEntity.BLOCK and across and absi(item.y - state.player.y) <= NEAR_Y:
			return true
	return false


static func _has(events: Array[SimEvent], types: Array[String]) -> bool:
	for event: SimEvent in events:
		if types.has(event.type):
			return true
	return false
