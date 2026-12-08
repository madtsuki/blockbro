extends GutTest
## One tip per new verb, shown when it is the next thing to learn and gone once the player does it.

const TILE := SimConst.TILE

var none: Array[SimEvent] = []


func test_walking_comes_first_then_jumping() -> void:
	var tips := Tips.new()
	var state := SimState.new()
	assert_true(tips.step(state, none))
	assert_eq(tips.showing, Tips.MOVE)
	state.tick = 1
	state.player.x = 2 * TILE
	assert_true(tips.step(state, none))
	assert_has(tips.seen, Tips.MOVE)
	assert_eq(tips.showing, Tips.JUMP)
	state.tick = 2
	tips.step(state, _one(SimEvent.PLAYER_JUMPED))
	assert_has(tips.seen, Tips.JUMP)
	assert_eq(tips.showing, "", "nothing else is due in an empty level")


func test_a_verb_done_early_never_shows() -> void:
	var tips := Tips.new()
	var state := SimState.new()
	tips.step(state, _one(SimEvent.PLAYER_JUMPED))
	assert_has(tips.seen, Tips.JUMP)
	state.player.x = -2 * TILE
	tips.step(state, none)
	assert_eq(tips.showing, "")
	assert_eq(" ".join(tips.seen), "jump move")


func test_blocks_and_keys_teach_carrying() -> void:
	var tips := Tips.new(PackedStringArray([Tips.MOVE, Tips.JUMP]))
	var state := SimState.new()
	var block := SimItem.new()
	block.x = 5 * TILE
	state.items.append(block)
	tips.step(state, none)
	assert_eq(tips.showing, "", "the block is too far")
	block.x = 2 * TILE
	tips.step(state, none)
	assert_eq(tips.showing, Tips.PICK)
	state.player.carrying = 0
	tips.step(state, _one(SimEvent.BLOCK_PICKED, { "item": 0 }))
	assert_eq(tips.showing, Tips.THROW)
	state.player.carrying = -1
	block.x = 20 * TILE
	tips.step(state, _one(SimEvent.BLOCK_THROWN, { "item": 0, "how": "run" }))
	assert_eq(tips.showing, "")
	var key := SimItem.new()
	key.kind = SimEntity.KEY
	state.items.append(key)
	state.player.carrying = 1
	tips.step(state, none)
	assert_eq(tips.showing, Tips.KEY)
	tips.step(state, _one(SimEvent.DOOR_REFUSED, { "door": 0, "key": 1 }))
	assert_eq(tips.seen.size(), Tips.ORDER.size())
	assert_eq(tips.showing, "")


func test_an_ignored_tip_rests_then_comes_back() -> void:
	var tips := Tips.new()
	var state := SimState.new()
	tips.step(state, none)
	state.tick = Tips.SHOW_TICKS
	assert_true(tips.step(state, none))
	assert_eq(tips.showing, "")
	state.tick = Tips.SHOW_TICKS + Tips.SNOOZE_TICKS
	tips.step(state, none)
	assert_eq(tips.showing, Tips.MOVE)


func test_a_restart_starts_the_tips_time_again() -> void:
	var tips := Tips.new()
	var state := SimState.new()
	state.tick = 500
	tips.step(state, none)
	state.tick = 0
	tips.step(state, none)
	state.tick = Tips.SHOW_TICKS - 1
	tips.step(state, none)
	assert_eq(tips.showing, Tips.MOVE)
	state.tick = Tips.SHOW_TICKS
	tips.step(state, none)
	assert_eq(tips.showing, "", "timed from the restart")


func test_tips_name_the_players_controls() -> void:
	assert_string_contains(Tips.text(Tips.JUMP), "Space")
	assert_string_contains(Tips.text(Tips.MOVE), "Walk with")
	for tip: String in Tips.ORDER:
		assert_false(Tips.text(tip).is_empty(), tip)


func _one(type: String, data: Dictionary = { }) -> Array[SimEvent]:
	var events: Array[SimEvent] = [SimEvent.new(0, type, data)]
	return events
