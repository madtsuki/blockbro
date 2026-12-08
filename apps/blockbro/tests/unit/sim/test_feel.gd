extends GutTest
## Apex hang and corner correction (docs/GDD.md §6), each pinned to its tuning keys. Coyote time,
## the jump buffer and variable jump height are pinned in test_player.gd.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const PX := SimConst.SUBPIXEL
## A ceiling over x 64..128 whose underside is 36 px above the player's head.
const CORNER := [
	"#......#",
	"#......#",
	"#.##...#",
	"#......#",
	"#......#",
	"########",
]
const CEILING_BOTTOM := 96 * PX


func test_apex_hang_makes_a_held_jump_last_longer() -> void:
	var hang := _airtime(Fixtures.tuning(), 999)
	var plain := _airtime(_with({ "apex_gravity_pct": 100 }), 999)
	assert_gt(hang, plain)


func test_no_apex_hang_without_jump_held() -> void:
	var no_cut := _with({ "jump_cut_pct": 100 })
	var no_cut_no_hang := _with({ "jump_cut_pct": 100, "apex_gravity_pct": 100 })
	assert_eq(_airtime(no_cut, 1), _airtime(no_cut_no_hang, 1))


func test_apex_hang_speed_zero_turns_it_off() -> void:
	var off := _airtime(_with({ "apex_hang_speed": 0 }), 999)
	assert_eq(off, _airtime(_with({ "apex_gravity_pct": 100 }), 999))


func test_a_jump_that_clips_a_ceiling_corner_slides_past_it() -> void:
	var sim := Sim.new(Fixtures.world(CORNER), Fixtures.tuning())
	var state := _spawned(sim, 134)
	assert_lt(_highest(sim, state), CEILING_BOTTOM, "rose past the ceiling")
	assert_eq(state.player.x, 128 * PX, "moved the 4 px it overlapped")


func test_a_jump_that_overlaps_a_ceiling_more_is_stopped() -> void:
	var sim := Sim.new(Fixtures.world(CORNER), Fixtures.tuning())
	var state := _spawned(sim, 128)
	assert_eq(_highest(sim, state), CEILING_BOTTOM)


func test_corner_correction_zero_turns_it_off() -> void:
	var sim := Sim.new(Fixtures.world(CORNER), _with({ "corner_correction_px": 0 }))
	var state := _spawned(sim, 134)
	assert_eq(_highest(sim, state), CEILING_BOTTOM)


## Ticks from pressing JUMP on FLAT to landing, holding JUMP for `hold` ticks.
func _airtime(tuning: Tuning, hold: int) -> int:
	var sim := Sim.new(Fixtures.world(Fixtures.FLAT), tuning)
	var state := sim.new_state(1)
	for tick: int in 240:
		var mask := 0
		if tick < hold:
			mask = SimConst.JUMP
		for event: SimEvent in sim.step(state, mask):
			if event.type == SimEvent.PLAYER_LANDED:
				return tick
	return -1


## The highest the top of the player's hitbox gets in a held jump.
func _highest(sim: Sim, state: SimState) -> int:
	var top := state.player.y
	for _i: int in 60:
		sim.step(state, SimConst.JUMP)
		top = mini(top, state.player.y)
	return top


## A state with the player's feet on CORNER's floor, centred on `x` px.
func _spawned(sim: Sim, x: int) -> SimState:
	sim.world.spawn = Vector2i(x, 160)
	var state := sim.new_state(1)
	assert_true(state.player.on_ground)
	return state


func _with(changes: Dictionary) -> Tuning:
	var values := Fixtures.tuning().to_dict()
	values.merge(changes, true)
	var tuning := Tuning.from_dict(values)
	assert_true(tuning.is_valid(), str(tuning.errors))
	return tuning
