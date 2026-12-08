extends GutTest
## A ghost replays a run beside the player by the level clock (GDD §9d), and the best run of each
## level is kept on the device for it.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const DOOR_ROOM := ["#..........#", "#..........#", "#P.K......D#", "############"]
const RIGHT := SimConst.RIGHT
const ACT := SimConst.ACT
const STORE := "user://test_ghosts"

var _saved_root := ""


func before_each() -> void:
	_saved_root = GhostStore.root
	GhostStore.root = STORE


func after_each() -> void:
	GhostStore.root = _saved_root
	Fixtures.remove_folder(STORE)


func test_the_ghost_is_where_the_run_was_at_each_clock_tick() -> void:
	var positions := { }
	var recorder := _cleared(15, positions)
	var ghost := Ghost.from_log(recorder.snapshot(), _sim(), "Your best", 7)
	assert_not_null(ghost)
	assert_eq(ghost.label, "Your best")
	assert_eq(ghost.ticks, 7)
	for clock: int in [1, 2, 20, 21, 60, 121]:
		ghost.advance_to(clock)
		assert_eq(ghost.clock_ticks(), clock)
		assert_eq(ghost.position(), positions[clock], "clock %d" % clock)


func test_the_ghost_waits_for_the_player_then_stops_at_the_door() -> void:
	var recorder := _cleared(15, { })
	var ghost := Ghost.from_log(recorder.snapshot(), _sim(), "x")
	var start := ghost.position()
	ghost.advance_to(0)
	assert_eq(ghost.position(), start, "no clock, no moves")
	assert_false(ghost.finished())
	ghost.advance_to(100000)
	assert_true(ghost.finished())
	assert_eq(ghost.clock_ticks(), recorder.state.level_ticks())
	ghost.restart()
	assert_eq(ghost.position(), start)


func test_a_run_from_another_level_has_no_ghost() -> void:
	var recorder := _cleared(0, { })
	assert_null(Ghost.from_log(recorder.snapshot(), Fixtures.make_sim(Fixtures.FLAT), "x"))
	assert_null(Ghost.from_log(RunLog.from_ndjson("nope"), _sim(), "x"))
	assert_null(Ghost.from_log(null, _sim(), "x"))


func test_the_clock_runs_from_the_first_input_to_the_door() -> void:
	var sim := _sim()
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 10)
	assert_eq(state.clock_ticks(), 0)
	Fixtures.hold(sim, state, RIGHT, 5)
	assert_eq(state.clock_ticks(), 5)
	var recorder := _cleared(10, { })
	assert_eq(recorder.state.clock_ticks(), recorder.state.level_ticks())


func test_the_store_keeps_the_fastest_run_of_each_level() -> void:
	var slow := _cleared(0, { }).snapshot()
	assert_null(GhostStore.load_best("door_room"))
	assert_eq(GhostStore.best_ticks("door_room"), 0)
	assert_true(GhostStore.save_if_best("door_room", slow, 130))
	assert_false(GhostStore.save_if_best("door_room", slow, 140), "slower")
	assert_false(GhostStore.save_if_best("door_room", slow, 130), "a tie keeps the first")
	assert_true(GhostStore.save_if_best("door_room", slow, 120), "faster")
	assert_eq(GhostStore.best_ticks("door_room"), 120)
	var kept := GhostStore.load_best("door_room")
	assert_not_null(kept)
	assert_eq(kept.final_hash, slow.final_hash)
	assert_false(GhostStore.save_if_best("door_room", slow, 0), "not cleared")


func test_a_run_from_another_build_is_replaced_by_any_clear() -> void:
	var run_log := _cleared(0, { }).snapshot()
	assert_true(GhostStore.save_if_best("door_room", run_log, 100))
	var other := Fixtures.recorded(60).snapshot()
	assert_true(GhostStore.save_if_best("door_room", other, 500), "the kept run cannot be raced")
	assert_eq(GhostStore.best_ticks("door_room"), 500)


func _sim() -> Sim:
	return Fixtures.make_sim(DOOR_ROOM)


## DOOR_ROOM cleared after `idle` ticks of waiting, noting the player's position by clock tick.
func _cleared(idle: int, positions: Dictionary) -> RunRecorder:
	var recorder := RunRecorder.start(_sim(), "door_room", 1)
	for step: Array in [[0, idle], [RIGHT, 20], [RIGHT | ACT, 1], [RIGHT, 100], [ACT, 1]]:
		for tick: int in int(step[1]):
			recorder.step(int(step[0]))
			var state := recorder.state
			positions[state.clock_ticks()] = Vector2i(state.player.x, state.player.y)
	assert_eq(recorder.state.result, SimConst.CLEARED, "the fixture clears the level")
	return recorder
