class_name Achievements
## Achievements (docs/STEAM.md): earned from what happens in play, kept on the device, and set on
## Steam when the build runs through it. Each id is the achievement's API name in Steamworks, so a
## new one here needs the same name there.

const FIRST_CLEAR := "ACH_FIRST_CLEAR"
const THE_END := "ACH_THE_END"
const UNDER_TARGET := "ACH_UNDER_TARGET"
const EVERY_LEVEL := "ACH_EVERY_LEVEL"
const PORTAL := "ACH_PORTAL"
const POWERUP := "ACH_POWERUP"
const BEAT_GHOST := "ACH_BEAT_GHOST"

## Every achievement, with the name and description to enter in Steamworks.
const ALL := {
	FIRST_CLEAR: ["Out of Dawn", "Clear your first level."],
	THE_END: ["The End", "Finish an adventure run."],
	UNDER_TARGET: ["Ahead of Time", "Clear a level faster than its target time."],
	EVERY_LEVEL: ["Cartographer", "Clear every level of the adventure at least once."],
	PORTAL: ["Thinking with Doors", "Go through a portal."],
	POWERUP: ["Boosted", "Take a power-up."],
	BEAT_GHOST: ["Ghostbuster", "Beat your own best time on a level."],
}

## Earned so far.
var unlocked := PackedStringArray()
## Levels cleared at least once, for EVERY_LEVEL.
var levels_cleared := PackedStringArray()


func _init(p_unlocked: PackedStringArray, p_levels: PackedStringArray) -> void:
	unlocked = p_unlocked.duplicate()
	levels_cleared = p_levels.duplicate()


## Achievements earned by a tick's events; each is returned once, the first time.
func on_events(events: Array[SimEvent]) -> PackedStringArray:
	var earned := PackedStringArray()
	for event: SimEvent in events:
		if event.type == SimEvent.PORTAL_USED:
			_earn(PORTAL, earned)
		elif event.type == SimEvent.POWERUP_TAKEN:
			_earn(POWERUP, earned)
	return earned


## Achievements earned by clearing `level_id` in `ticks`. `best_before` is the player's best time
## there before this clear (0 for none); `adventure` lists the adventure's levels.
func on_clear(
	level_id: String,
	ticks: int,
	target_ticks: int,
	best_before: int,
	adventure: PackedStringArray,
) -> PackedStringArray:
	var earned := PackedStringArray()
	_earn(FIRST_CLEAR, earned)
	if target_ticks > 0 and ticks < target_ticks:
		_earn(UNDER_TARGET, earned)
	if best_before > 0 and ticks < best_before:
		_earn(BEAT_GHOST, earned)
	if not levels_cleared.has(level_id):
		levels_cleared.append(level_id)
	var missing := false
	for id: String in adventure:
		if not levels_cleared.has(id):
			missing = true
			break
	if not adventure.is_empty() and not missing:
		_earn(EVERY_LEVEL, earned)
	return earned


## Achievements earned by reaching The End.
func on_adventure_finished() -> PackedStringArray:
	var earned := PackedStringArray()
	_earn(THE_END, earned)
	return earned


func _earn(id: String, earned: PackedStringArray) -> void:
	if not unlocked.has(id):
		unlocked.append(id)
		earned.append(id)
