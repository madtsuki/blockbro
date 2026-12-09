extends GutTest
## Keys are carried like blocks but stop nothing; a carried key opens a door that lists its number
## and clears the level through that door's exit (docs/GDD.md §3 and §4).

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const PX := SimConst.SUBPIXEL
const RIGHT := SimConst.RIGHT
const ACT := SimConst.ACT
## Key 1 on the floor, a door for key 1 against the right wall.
const DOOR_ROOM := ["#..........#", "#..........#", "#P.K......D#", "############"]
## A passage one tile high: the player fits, a key above the head does not.
const LOW_PASSAGE := ["############", "#P.K.......#", "############"]
const OPEN_ROWS := ["#..........#", "#..........#", "#..........#", "############"]


func test_keys_do_not_stop_the_player() -> void:
	var sim := Fixtures.make_sim(["#P.K....#", "#########"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 40)
	assert_gt(state.player.x, state.items[0].x)


func test_a_key_is_picked_up_like_a_block() -> void:
	var sim := Fixtures.make_sim(DOOR_ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 20)
	var events := Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_has(Fixtures.types(events), SimEvent.KEY_PICKED)
	assert_eq(state.player.carrying, 0)


func test_a_key_in_a_low_passage_is_picked_up_and_carried() -> void:
	var sim := Fixtures.make_sim(LOW_PASSAGE)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 20)
	var events := Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_has(Fixtures.types(events), SimEvent.KEY_PICKED, "a key needs no headroom")
	var x := state.player.x
	Fixtures.hold(sim, state, RIGHT, 20)
	assert_gt(state.player.x, x, "a carried key does not catch on the ceiling")


func test_a_key_let_go_in_a_low_passage_is_clear_of_the_ceiling() -> void:
	var sim := Fixtures.make_sim(LOW_PASSAGE)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 20)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	Fixtures.hold(sim, state, 0, 30)
	Fixtures.hold(sim, state, ACT, 1)
	Fixtures.hold(sim, state, 0, 30)
	var key := state.items[0]
	assert_false(TileCollision.blocked(sim.world, key.rect(), []), "not inside a tile")
	assert_true(key.on_ground, "rests on the floor")


func test_the_right_key_opens_the_door_and_clears_the_level() -> void:
	var sim := Fixtures.make_sim(DOOR_ROOM)
	var state := sim.new_state(1)
	var events := _carry_key_to_the_door(sim, state)
	var types := Fixtures.types(events)
	assert_has(types, SimEvent.DOOR_OPENED)
	assert_has(types, SimEvent.LEVEL_CLEARED)
	assert_eq(state.result, SimConst.CLEARED)
	assert_eq(state.exit, 1)
	assert_eq(state.level_ticks(), state.cleared_tick - state.started_tick)
	assert_eq(state.started_tick, 0, "the clock starts on the first input")
	assert_eq(_data(events, SimEvent.LEVEL_CLEARED).get("ticks"), state.level_ticks())


func test_the_clock_waits_for_the_first_input() -> void:
	var sim := Fixtures.make_sim(DOOR_ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 30)
	Fixtures.hold(sim, state, SimConst.REPORT, 5)
	assert_eq(state.started_tick, -1, "REPORT does not start the clock")
	_carry_key_to_the_door(sim, state)
	assert_eq(state.started_tick, 35)


func test_a_cleared_level_ignores_input() -> void:
	var sim := Fixtures.make_sim(DOOR_ROOM)
	var state := sim.new_state(1)
	_carry_key_to_the_door(sim, state)
	var before := state.player.to_dict()
	var tick := state.tick
	var events := Fixtures.hold(sim, state, SimConst.LEFT | SimConst.JUMP, 30)
	assert_eq(events.size(), 0)
	assert_eq_deep(state.player.to_dict(), before)
	assert_eq(state.tick, tick + 30)


func test_a_wrong_key_is_refused_and_kept() -> void:
	var sim := Sim.new(_level(2, [1], 1), Fixtures.tuning())
	var state := sim.new_state(1)
	var events := _carry_key_to_the_door(sim, state)
	assert_has(Fixtures.types(events), SimEvent.DOOR_REFUSED)
	assert_eq(_data(events, SimEvent.DOOR_REFUSED).get("key"), 2)
	assert_eq(state.result, SimConst.RUNNING)
	assert_eq(state.player.carrying, 0, "still in hand")


func test_a_door_leads_out_through_its_own_exit() -> void:
	var sim := Sim.new(_level(3, [1, 3], 2), Fixtures.tuning())
	var state := sim.new_state(1)
	var events := _carry_key_to_the_door(sim, state)
	assert_eq(_data(events, SimEvent.LEVEL_CLEARED).get("exit"), 2)
	assert_eq(state.exit, 2)


func test_act_with_a_block_at_a_door_throws_the_block() -> void:
	var sim := Fixtures.make_sim(["#..........#", "#..........#", "#P.B......D#", "############"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	Fixtures.hold(sim, state, RIGHT, 100)
	var events := Fixtures.hold(sim, state, ACT, 1)
	assert_has(Fixtures.types(events), SimEvent.BLOCK_THROWN)
	assert_eq(state.result, SimConst.RUNNING)


func test_a_key_that_falls_out_comes_back() -> void:
	var sim := Fixtures.make_sim(["#P.K.#", "##...#"])
	var state := sim.new_state(1)
	var events := Fixtures.hold(sim, state, 0, 40)
	assert_has(Fixtures.types(events), SimEvent.KEY_RESPAWNED)


func test_level_files_read_keys_and_doors() -> void:
	var world := _level(4, [2, 4], 3)
	assert_true(world.is_valid(), str(world.errors))
	assert_eq(world.items[0].kind, SimEntity.KEY)
	assert_eq(world.items[0].number, 4)
	assert_eq(world.doors[0].keys.size(), 2)
	assert_true(world.doors[0].keys.has(2) and world.doors[0].keys.has(4))
	assert_eq(world.doors[0].exit, 3)


func test_bad_keys_and_doors_are_reported() -> void:
	var base := { "format": 1, "rows": OPEN_ROWS, "spawn": [48, 96] }
	var bad_key := base.duplicate()
	bad_key["keys"] = [{ "at": [112, 80], "number": 0 }]
	assert_false(SimWorld.from_level(bad_key).is_valid(), "key number 0")
	var bad_exit := base.duplicate()
	bad_exit["doors"] = [{ "at": [336, 64], "keys": [1], "exit": 4 }]
	assert_false(SimWorld.from_level(bad_exit).is_valid(), "exit 4")
	var bad_keys := base.duplicate()
	bad_keys["doors"] = [{ "at": [336, 64], "keys": 1, "exit": 1 }]
	assert_false(SimWorld.from_level(bad_keys).is_valid(), "keys must be a list")


## Walks to the key, picks it up, walks into the door against the right wall and presses ACT.
## Returns the events of the last tick.
func _carry_key_to_the_door(sim: Sim, state: SimState) -> Array[SimEvent]:
	Fixtures.hold(sim, state, RIGHT, 20)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	Fixtures.hold(sim, state, RIGHT, 100)
	return Fixtures.hold(sim, state, ACT, 1)


## DOOR_ROOM's layout as a level file, with key `number` and a door taking `keys` through `exit`.
func _level(number: int, keys: Array, exit: int) -> SimWorld:
	var values := { "format": 1, "rows": OPEN_ROWS, "spawn": [48, 96] }
	values["keys"] = [{ "at": [112, 80], "number": number }]
	values["doors"] = [{ "at": [336, 64], "keys": keys, "exit": exit }]
	return SimWorld.from_level(values)


func _data(events: Array[SimEvent], type: String) -> Dictionary:
	for event: SimEvent in events:
		if event.type == type:
			return event.data
	return { }
