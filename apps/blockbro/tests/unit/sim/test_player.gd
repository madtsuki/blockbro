extends GutTest
## The player runs, stops at walls, jumps with coyote time and a jump buffer, and respawns after
## falling out of the level.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")

var _tuning := Fixtures.tuning()


func test_standing_still_stays_put() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var state := sim.new_state(1)
	var start := state.player.to_dict()
	var events := Fixtures.hold(sim, state, 0, 120)
	assert_eq_deep(state.player.to_dict(), start)
	assert_true(state.player.on_ground)
	assert_eq(events.size(), 0)


func test_running_reaches_top_speed() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var state := sim.new_state(1)
	var start_x := state.player.x
	Fixtures.hold(sim, state, SimConst.RIGHT, 60)
	assert_eq(state.player.vx, _tuning.run_max_speed)
	assert_eq(state.player.facing, 1)
	assert_gt(state.player.x, start_x)


func test_stops_flush_against_walls() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var state := sim.new_state(1)
	var width := _tuning.player_width_px * SimConst.SUBPIXEL
	Fixtures.hold(sim, state, SimConst.RIGHT, 300)
	assert_eq(state.player.x + width, 15 * SimConst.TILE)
	assert_eq(state.player.vx, 0)
	Fixtures.hold(sim, state, SimConst.LEFT, 300)
	assert_eq(state.player.x, SimConst.TILE)
	assert_eq(state.player.facing, -1)


func test_jump_rises_and_lands_where_it_started() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var state := sim.new_state(1)
	var start_y := state.player.y
	var rise := _jump_rise(sim, state, 120)
	assert_gt(rise, SimConst.TILE)
	assert_eq(state.player.y, start_y)
	assert_true(state.player.on_ground)


func test_a_held_jump_clears_one_tile_but_not_two() -> void:
	# Two tiles need a block to stand on (docs/GDD.md §1: blocks are the toolkit).
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var rise := _jump_rise(sim, sim.new_state(1), 120)
	assert_gt(rise, SimConst.TILE + SimConst.TILE / 4)
	assert_lt(rise, 2 * SimConst.TILE)


func test_jump_reports_one_jump_and_one_landing() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var state := sim.new_state(1)
	var types := Fixtures.types(Fixtures.hold(sim, state, SimConst.JUMP, 120))
	assert_eq(types.count(SimEvent.PLAYER_JUMPED), 1)
	assert_eq(types.count(SimEvent.PLAYER_LANDED), 1)


func test_releasing_jump_early_jumps_lower() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var full := _jump_rise(sim, sim.new_state(1), 120)
	var short := _jump_rise(sim, sim.new_state(1), 4)
	assert_lt(short, full)


func test_ceiling_stops_a_jump() -> void:
	var sim := Fixtures.make_sim(Fixtures.LOW_CEILING)
	var state := sim.new_state(1)
	var top := state.player.y
	for _i: int in 60:
		sim.step(state, SimConst.JUMP)
		top = mini(top, state.player.y)
	assert_eq(top, SimConst.TILE)
	assert_true(state.player.on_ground)


func test_coyote_jump_works_just_after_leaving_a_ledge() -> void:
	var sim := Fixtures.make_sim(Fixtures.LEDGE)
	var state := sim.new_state(1)
	_walk_off(sim, state)
	Fixtures.hold(sim, state, SimConst.RIGHT, _tuning.coyote_ticks - 1)
	var events := sim.step(state, SimConst.RIGHT | SimConst.JUMP)
	assert_has(Fixtures.types(events), SimEvent.PLAYER_JUMPED)


func test_no_jump_once_coyote_time_is_over() -> void:
	var sim := Fixtures.make_sim(Fixtures.LEDGE)
	var state := sim.new_state(1)
	_walk_off(sim, state)
	Fixtures.hold(sim, state, SimConst.RIGHT, _tuning.coyote_ticks)
	var events := sim.step(state, SimConst.RIGHT | SimConst.JUMP)
	assert_does_not_have(Fixtures.types(events), SimEvent.PLAYER_JUMPED)
	assert_gt(state.player.vy, 0)


func test_jump_pressed_just_before_landing_fires_on_landing() -> void:
	var landed := _landing_tick()
	var sim := Fixtures.make_sim(Fixtures.DROP)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, landed + 2 - _tuning.jump_buffer_ticks)
	var jump_ticks: Array[int] = []
	for event: SimEvent in Fixtures.hold(sim, state, SimConst.JUMP, _tuning.jump_buffer_ticks + 2):
		if event.type == SimEvent.PLAYER_JUMPED:
			jump_ticks.append(event.tick)
	assert_eq_deep(jump_ticks, [landed + 1])


func test_jump_pressed_too_early_is_dropped() -> void:
	var landed := _landing_tick()
	var sim := Fixtures.make_sim(Fixtures.DROP)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, landed + 1 - _tuning.jump_buffer_ticks)
	var events := Fixtures.hold(sim, state, SimConst.JUMP, _tuning.jump_buffer_ticks + 4)
	assert_does_not_have(Fixtures.types(events), SimEvent.PLAYER_JUMPED)


func test_falling_out_respawns_at_the_spawn() -> void:
	var sim := Fixtures.make_sim(Fixtures.PIT)
	var state := sim.new_state(1)
	var spawn := sim.spawn_player()
	var fell := false
	for _i: int in 120:
		if Fixtures.types(sim.step(state, 0)).has(SimEvent.PLAYER_FELL):
			fell = true
			break
	assert_true(fell)
	assert_eq(state.player.x, spawn.x)
	assert_eq(state.player.y, spawn.y)
	assert_eq(state.player.vy, 0)


## Holds JUMP for `held_ticks`, then lets go until 120 ticks have passed; returns how high the
## player rose, in sub-pixels.
func _jump_rise(sim: Sim, state: SimState, held_ticks: int) -> int:
	var start_y := state.player.y
	var top := start_y
	for i: int in 120:
		sim.step(state, SimConst.JUMP if i < held_ticks else 0)
		top = mini(top, state.player.y)
	return start_y - top


## Walks right until the player leaves the ground.
func _walk_off(sim: Sim, state: SimState) -> void:
	for _i: int in 300:
		sim.step(state, SimConst.RIGHT)
		if not state.player.on_ground:
			return
	fail_test("never left the ledge")


## The tick on which the player, dropped with no input, lands in DROP.
func _landing_tick() -> int:
	var sim := Fixtures.make_sim(Fixtures.DROP)
	var state := sim.new_state(1)
	for _i: int in 300:
		for event: SimEvent in sim.step(state, 0):
			if event.type == SimEvent.PLAYER_LANDED:
				return event.tick
	fail_test("never landed")
	return -1
