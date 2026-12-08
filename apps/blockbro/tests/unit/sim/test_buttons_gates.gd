extends GutTest
## A button is down while the player or a block is on it; its gates slide open while it is down and
## close when it is let go. Gates stop the player and items, carry what rests on them and never
## crush anything (docs/GDD.md §4).

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const PX := SimConst.SUBPIXEL
const ROOM := ["#..........#", "#..........#", "#..........#", "#..........#", "############"]
## ROOM with a ceiling over columns 6 to 8, 64 px above the floor.
const LOW_ROOM := ["#..........#", "#.....###..#", "#..........#", "#..........#", "############"]
## A button on the floor at x 96..128.
const BUTTON := { "at": [112, 124], "gates": [0] }
## A wall from the top of ROOM to its floor at x 192..224 that opens upward by 96 px.
const WALL := { "at": [208, 64], "size": [32, 128], "travel": [0, -96] }


func test_standing_on_a_button_opens_its_gate() -> void:
	var sim := _sim(ROOM, [112, 128], [WALL], [])
	var state := sim.new_state(1)
	var events := sim.step(state, 0)
	var types := Fixtures.types(events)
	assert_has(types, SimEvent.BUTTON_DOWN)
	assert_has(types, SimEvent.GATE_MOVED)
	assert_eq(_data(events, SimEvent.GATE_MOVED).get("open"), true)
	Fixtures.hold(sim, state, 0, 120)
	assert_eq(state.gate_y[0], -96 * PX, "fully open")
	assert_eq(state.gate_x[0], 0)


func test_leaving_the_button_closes_the_gate() -> void:
	var sim := _sim(ROOM, [112, 128], [WALL], [])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 120)
	var events := Fixtures.hold(sim, state, SimConst.LEFT, 30)
	var types := Fixtures.types(events)
	assert_has(types, SimEvent.BUTTON_UP)
	assert_eq(_data(events, SimEvent.GATE_MOVED).get("open"), false)
	Fixtures.hold(sim, state, 0, 120)
	assert_eq(state.gate_y[0], 0, "closed again")


func test_a_closed_gate_stops_the_player() -> void:
	var values := _values(ROOM, [48, 128], [WALL], [])
	values["buttons"] = []
	var sim := Sim.new(SimWorld.from_level(values), Fixtures.tuning())
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, SimConst.RIGHT, 120)
	assert_eq(state.player.x + sim.tuning.player_width_px * PX, 192 * PX)


func test_a_block_holds_a_button_down() -> void:
	var sim := _sim(ROOM, [48, 128], [WALL], [[112, 112]])
	var state := sim.new_state(1)
	assert_has(Fixtures.types(sim.step(state, 0)), SimEvent.BUTTON_DOWN)
	Fixtures.hold(sim, state, 0, 120)
	assert_eq(state.gate_y[0], -96 * PX)


func test_a_rising_gate_lifts_what_rests_on_it() -> void:
	var lift := { "at": [304, 124], "size": [64, 8], "travel": [0, -64] }
	var sim := _sim(ROOM, [112, 128], [lift], [[304, 104]])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 100)
	assert_eq(state.gate_y[0], -64 * PX)
	assert_eq(state.items[0].y, (88 - 64) * PX, "the block rode up")


func test_a_rising_gate_stops_when_its_load_cannot_rise() -> void:
	var lift := { "at": [240, 126], "size": [64, 4], "travel": [0, -64] }
	var sim := _sim(LOW_ROOM, [112, 128], [lift], [[240, 108]])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 100)
	assert_eq(state.items[0].y, 64 * PX, "the block is against the ceiling")
	assert_eq(state.gate_y[0], -28 * PX, "the gate stopped under it")


func test_a_closing_gate_stops_on_the_player_and_goes_on_once_clear() -> void:
	var drop := { "at": [208, 16], "size": [32, 32], "travel": [0, 96] }
	var sim := _sim(ROOM, [208, 128], [drop], [[112, 112]])
	var state := sim.new_state(1)
	var top := state.player.y
	Fixtures.hold(sim, state, 0, 120)
	assert_eq(state.player.y, top, "not crushed")
	assert_eq(state.gate_y[0], top - 32 * PX, "resting on the player's head")
	Fixtures.hold(sim, state, SimConst.RIGHT, 30)
	Fixtures.hold(sim, state, 0, 60)
	assert_eq(state.gate_y[0], 96 * PX)


func test_level_files_check_buttons_and_gates() -> void:
	var bad_index := _values(ROOM, [48, 128], [WALL], [])
	bad_index["buttons"] = [{ "at": [112, 124], "gates": [3] }]
	assert_false(SimWorld.from_level(bad_index).is_valid(), "no gate 3")
	var flat := { "at": [208, 64], "size": [0, 64], "travel": [0, 0] }
	var bad_size := _values(ROOM, [48, 128], [flat], [])
	assert_false(SimWorld.from_level(bad_size).is_valid(), "gate size 0")
	var good := SimWorld.from_level(_values(ROOM, [48, 128], [WALL], []))
	assert_true(good.is_valid(), str(good.errors))
	assert_eq(good.gates[0].travel, Vector2i(0, -96))
	assert_eq(good.buttons[0].gates.size(), 1)
	assert_eq(good.buttons[0].gates[0], 0)


func _sim(rows: Array, spawn: Array, gates: Array, blocks: Array) -> Sim:
	var world := SimWorld.from_level(_values(rows, spawn, gates, blocks))
	assert_true(world.is_valid(), str(world.errors))
	return Sim.new(world, Fixtures.tuning())


func _values(rows: Array, spawn: Array, gates: Array, blocks: Array) -> Dictionary:
	return {
		"format": 1,
		"rows": rows,
		"spawn": spawn,
		"blocks": blocks,
		"gates": gates,
		"buttons": [BUTTON],
	}


func _data(events: Array[SimEvent], type: String) -> Dictionary:
	for event: SimEvent in events:
		if event.type == type:
			return event.data
	return { }
