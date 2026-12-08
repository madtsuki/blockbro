extends GutTest
## The play scene steps the sim through a recorder and keeps its views on the sim's bodies.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const DOOR_ROOM := ["#..........#", "#..........#", "#P.K......D#", "############"]
const PX := SimConst.SUBPIXEL

var _play: Play


func before_each() -> void:
	_play = Play.new()
	_play.running = false
	add_child_autofree(_play)


func test_the_default_level_is_the_playground() -> void:
	var world := _play.recorder.sim.world
	assert_eq(_play.recorder.run_log.level_id(), "playground")
	assert_eq(_play.item_views.size(), world.items.size())
	assert_eq(_play.door_views.size(), world.doors.size())


func test_views_follow_the_sim() -> void:
	for _i: int in 30:
		_play.tick(SimConst.RIGHT)
	var state := _play.recorder.state
	var player := state.player
	assert_eq(_play.player_view.position, Vector2(player.x, player.y) / PX)
	assert_eq(_play.player_view.facing, 1)
	for i: int in state.items.size():
		var item := state.items[i]
		assert_eq(_play.item_views[i].position, Vector2(item.x, item.y) / PX)


func test_clearing_the_level_shows_it_and_emits_cleared() -> void:
	_play.start(Fixtures.world(DOOR_ROOM), Fixtures.tuning(), "door_room")
	watch_signals(_play)
	_hold(SimConst.RIGHT, 20)
	_hold(SimConst.RIGHT | SimConst.ACT, 1)
	_hold(SimConst.RIGHT, 100)
	_hold(SimConst.ACT, 1)
	var ticks := _play.recorder.state.level_ticks()
	assert_signal_emitted_with_parameters(_play, "cleared", [1, ticks])
	assert_true(_play.banner.visible)
	assert_true(_play.door_views[0].active, "the door is drawn open")


func test_jumps_landings_keys_and_doors_have_juice() -> void:
	var saved_motion := Settings.reduced_motion
	Settings.reduced_motion = false
	_play.start(Fixtures.world(DOOR_ROOM), Fixtures.tuning(), "door_room")
	_hold(0, 5)
	_play.juice.advance(Juice.SPECK_LIFE)
	_hold(SimConst.JUMP, 1)
	assert_eq(_play.player_view.squash, Juice.STRETCH)
	_hold(0, 60)
	assert_eq(_play.player_view.squash, Juice.SQUASH, "landed")
	assert_eq(_play.juice.speck_count(), Juice.DUST_SPECKS)
	_play.juice.advance(Juice.SPECK_LIFE)
	assert_eq(_play.player_view.squash, Vector2.ONE)
	_hold(SimConst.RIGHT, 20)
	_hold(SimConst.RIGHT | SimConst.ACT, 1)
	_hold(SimConst.RIGHT, 100)
	_hold(SimConst.ACT, 1)
	var bursts := Juice.DUST_SPECKS + Juice.BURST_SPECKS + Juice.BURST_SPECKS * 2
	assert_eq(_play.juice.speck_count(), bursts, "the key, the door and the clear")
	_play.restart()
	assert_eq(_play.juice.speck_count(), 0)
	Settings.reduced_motion = saved_motion


func test_f1_shows_the_debug_overlay() -> void:
	assert_false(_play.overlay.visible)
	_play.toggle_debug()
	assert_true(_play.overlay.visible)
	_play.tick(SimConst.JUMP)
	assert_string_contains(_play.overlay.text(), "tick 1")
	assert_string_contains(_play.overlay.text(), "JUMP")
	_play.toggle_debug()
	assert_false(_play.overlay.visible)


func test_restart_starts_a_new_run_of_the_same_level() -> void:
	_hold(SimConst.RIGHT, 10)
	_play.restart()
	assert_eq(_play.recorder.state.tick, 0)
	assert_eq(_play.recorder.run_log.level_id(), "playground")


func test_a_ghost_races_beside_the_player_by_the_level_clock() -> void:
	_play.start(Fixtures.world(DOOR_ROOM), Fixtures.tuning(), "door_room")
	assert_false(_play.ghost_view.visible, "no ghost without a run to race")
	_clear_door_room()
	_play.ghost_log = _play.recorder.finish(RunLog.RESULT_CLEARED)
	_play.ghost_label = "Your best"
	_play.restart()
	assert_not_null(_play.ghost)
	assert_true(_play.ghost_view.visible)
	var start := _play.ghost_view.position
	_hold(0, 30)
	assert_eq(_play.ghost_view.position, start, "the ghost waits for the player's first move")
	for _i: int in 20:
		_play.tick(SimConst.RIGHT)
		assert_eq(_play.ghost_view.position, _play.player_view.position)
	assert_eq(_play.ghost_view.facing, 1)


func test_a_ghost_from_another_level_is_not_drawn() -> void:
	_play.ghost_log = Fixtures.recorded(60).snapshot()
	_play.start(Fixtures.world(DOOR_ROOM), Fixtures.tuning(), "door_room")
	assert_null(_play.ghost)
	assert_false(_play.ghost_view.visible)


func test_mask_text_names_the_bits() -> void:
	assert_eq(PlayInput.mask_text(0), "NONE")
	assert_eq(PlayInput.mask_text(SimConst.RIGHT | SimConst.JUMP), "RIGHT+JUMP")


func _clear_door_room() -> void:
	_hold(SimConst.RIGHT, 20)
	_hold(SimConst.RIGHT | SimConst.ACT, 1)
	_hold(SimConst.RIGHT, 100)
	_hold(SimConst.ACT, 1)


func _hold(mask: int, ticks: int) -> void:
	for _i: int in ticks:
		_play.tick(mask)
