extends GutTest
## Portals move the player to their twin, keeping its speed; the speed power-up gives faster running
## and higher jumps for a while and comes back later (docs/GDD.md §4).

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const PX := SimConst.SUBPIXEL
const RIGHT := SimConst.RIGHT
const HALL := [
	"#..............#",
	"#..............#",
	"#..............#",
	"#..............#",
	"################",
]
## A red portal at x 160..192 and its blue twin at x 384..416, both standing on the floor.
const PORTALS := [
	{ "at": [176, 96], "pair": 0, "colour": "red" },
	{ "at": [400, 96], "pair": 0, "colour": "blue" },
]
## A speed power-up two tiles right of the spawn.
const SPEED_ROOM := ["#P.S.............#", "##################"]


func test_a_portal_moves_the_player_to_its_twin() -> void:
	var sim := _portal_sim([])
	var state := sim.new_state(1)
	var events := _walk_until(sim, state, SimEvent.PORTAL_USED, 80)
	assert_eq(events.size(), 1, "went through")
	assert_eq(events[0].data.get("from"), 0)
	assert_eq(events[0].data.get("to"), 1)
	assert_eq(state.player.x, 390 * PX, "centred on the twin")
	assert_eq(state.player.y, 100 * PX, "feet on the twin's bottom edge")
	assert_gt(state.player.vx, 0, "speed kept")
	assert_eq(state.player.portal_lock, 1)


func test_the_twin_does_nothing_until_the_player_steps_off() -> void:
	var sim := _portal_sim([])
	var state := sim.new_state(1)
	_walk_until(sim, state, SimEvent.PORTAL_USED, 80)
	var events := Fixtures.hold(sim, state, RIGHT, 30)
	assert_does_not_have(Fixtures.types(events), SimEvent.PORTAL_USED)
	assert_eq(state.player.portal_lock, -1, "cleared once off the twin")


func test_a_portal_does_nothing_when_the_twin_is_blocked() -> void:
	var sim := _portal_sim([[400, 112]])
	var state := sim.new_state(1)
	var events := Fixtures.hold(sim, state, RIGHT, 60)
	assert_does_not_have(Fixtures.types(events), SimEvent.PORTAL_USED)


func test_level_files_check_portal_pairs() -> void:
	var one := _portal_values([])
	one["portals"] = [PORTALS[0]]
	assert_false(SimWorld.from_level(one).is_valid(), "a pair needs two portals")
	var three := _portal_values([])
	three["portals"] = [PORTALS[0], PORTALS[1], PORTALS[0]]
	assert_false(SimWorld.from_level(three).is_valid(), "a pair has only two portals")
	var colour := _portal_values([])
	colour["portals"] = [PORTALS[0], { "at": [400, 96], "pair": 0, "colour": "teal" }]
	assert_false(SimWorld.from_level(colour).is_valid(), "unknown colour")
	var good := SimWorld.from_level(_portal_values([]))
	assert_true(good.is_valid(), str(good.errors))
	assert_eq(good.portals[0].twin, 1)
	assert_eq(good.portals[1].twin, 0)


func test_a_power_up_makes_the_player_run_faster_for_a_while() -> void:
	var sim := Fixtures.make_sim(SPEED_ROOM)
	var tuning := sim.tuning
	var state := sim.new_state(1)
	var events := Fixtures.hold(sim, state, RIGHT, 30)
	assert_has(Fixtures.types(events), SimEvent.POWERUP_TAKEN)
	assert_gt(state.player.boost_ticks, 0)
	assert_eq(state.player.vx, Fixed.percent(tuning.run_max_speed, tuning.boost_speed_pct))
	events = Fixtures.hold(sim, state, 0, tuning.boost_ticks)
	assert_has(Fixtures.types(events), SimEvent.POWERUP_ENDED)
	assert_eq(state.player.boost_ticks, 0)


func test_a_taken_power_up_comes_back() -> void:
	var sim := Fixtures.make_sim(SPEED_ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	assert_gt(state.powerup_wait[0], 0)
	var events := Fixtures.hold(sim, state, 0, sim.tuning.powerup_respawn_ticks)
	assert_has(Fixtures.types(events), SimEvent.POWERUP_RESPAWNED)
	assert_eq(state.powerup_wait[0], 0)


func test_a_boosted_jump_goes_higher() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var plain := sim.new_state(1)
	var boosted := sim.new_state(1)
	boosted.player.boost_ticks = 100
	assert_lt(_apex(sim, boosted), _apex(sim, plain))


func test_level_files_check_power_ups() -> void:
	var values := { "format": 1, "rows": ["#P...............#", "##################"] }
	values["powerups"] = [{ "at": [112, 16], "kind": "speed" }]
	var good := SimWorld.from_level(values)
	assert_true(good.is_valid(), str(good.errors))
	assert_eq(good.powerups[0].power, "speed")
	values["powerups"] = [{ "at": [112, 16], "kind": "fly" }]
	assert_false(SimWorld.from_level(values).is_valid(), "unknown kind")


## Walks right until an event of `type` happens or `ticks` run out; returns those events.
func _walk_until(sim: Sim, state: SimState, type: String, ticks: int) -> Array[SimEvent]:
	var found: Array[SimEvent] = []
	for _i: int in ticks:
		for event: SimEvent in sim.step(state, RIGHT):
			if event.type == type:
				found.append(event)
		if not found.is_empty():
			break
	return found


## The highest point (smallest y) of a full jump from standing.
func _apex(sim: Sim, state: SimState) -> int:
	var top := state.player.y
	for _i: int in 60:
		sim.step(state, SimConst.JUMP)
		top = mini(top, state.player.y)
	return top


func _portal_sim(blocks: Array) -> Sim:
	var world := SimWorld.from_level(_portal_values(blocks))
	assert_true(world.is_valid(), str(world.errors))
	return Sim.new(world, Fixtures.tuning())


func _portal_values(blocks: Array) -> Dictionary:
	var values := { "format": 1, "rows": HALL, "spawn": [112, 128], "portals": PORTALS }
	values["blocks"] = blocks
	return values
