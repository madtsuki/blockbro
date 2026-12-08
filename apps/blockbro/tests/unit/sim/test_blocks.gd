extends GutTest
## Blocks: picked up in front, carried above the head, thrown or dropped, stacked, stood on, and
## sent back when they fall out of the level (docs/GDD.md §2 and §4).

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const PX := SimConst.SUBPIXEL
## The player walks right into a block on the floor.
const ROOM := [
	"#..........#",
	"#..........#",
	"#..........#",
	"#P.B.......#",
	"############",
]
const WIDE := [
	"#......................#",
	"#......................#",
	"#......................#",
	"#P.B...................#",
	"########################",
]
const RIGHT := SimConst.RIGHT
const ACT := SimConst.ACT
const JUMP := SimConst.JUMP


func test_walking_into_a_block_stops_flush() -> void:
	var sim := Fixtures.make_sim(ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	assert_eq(state.player.x, (96 - 20) * PX)
	assert_eq(state.player.vx, 0)


func test_act_picks_up_the_block_in_front_and_carries_it_above_the_head() -> void:
	var sim := Fixtures.make_sim(ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	var events := Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_has(Fixtures.types(events), SimEvent.BLOCK_PICKED)
	assert_eq(state.player.carrying, 0)
	var block := state.items[0]
	assert_true(block.carried)
	Fixtures.hold(sim, state, RIGHT, 20)
	assert_eq(block.x, state.player.x - 6 * PX, "centred over the player")
	assert_eq(block.y, state.player.y - 32 * PX, "resting on the head")


func test_standing_act_drops_the_block_at_the_feet_in_front() -> void:
	var sim := Fixtures.make_sim(ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	Fixtures.hold(sim, state, 0, 20)
	var events := Fixtures.hold(sim, state, ACT, 1)
	var thrown := _first(events, SimEvent.BLOCK_THROWN)
	assert_eq(thrown.get("how"), CarryRules.HOW_DROP)
	var block := state.items[0]
	assert_false(block.carried)
	assert_eq(state.player.carrying, -1)
	assert_eq(block.x, state.player.x + 20 * PX)
	assert_eq(block.y, (128 - 32) * PX, "on the floor")


func test_running_throw_goes_far() -> void:
	var sim := Fixtures.make_sim(WIDE)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	Fixtures.hold(sim, state, RIGHT, 12)
	var events := Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_eq(_first(events, SimEvent.BLOCK_THROWN).get("how"), CarryRules.HOW_RUN)
	var block := state.items[0]
	var start := block.x
	events = Fixtures.hold(sim, state, 0, 90)
	assert_has(Fixtures.types(events), SimEvent.BLOCK_LANDED)
	assert_gt(block.x - start, 100 * PX)
	assert_true(block.on_ground)
	assert_eq(block.y, (128 - 32) * PX)


func test_jumping_throw_goes_up() -> void:
	var sim := Fixtures.make_sim(WIDE)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	Fixtures.hold(sim, state, 0, 20)
	Fixtures.hold(sim, state, JUMP, 2)
	var events := Fixtures.hold(sim, state, JUMP | ACT, 1)
	assert_eq(_first(events, SimEvent.BLOCK_THROWN).get("how"), CarryRules.HOW_JUMP)
	var block := state.items[0]
	var start := block.y
	var highest := start
	for _i: int in 40:
		sim.step(state, JUMP)
		highest = mini(highest, block.y)
	assert_lt(highest, start - 16 * PX)


func test_blocks_stack() -> void:
	var sim := Fixtures.make_sim(["#...B..#", "#......#", "#P..B..#", "########"])
	var state := sim.new_state(1)
	var events := Fixtures.hold(sim, state, 0, 60)
	var upper := state.items[0]
	var lower := state.items[1]
	assert_eq(upper.y + upper.h, lower.y)
	assert_true(upper.on_ground)
	assert_eq(_first(events, SimEvent.BLOCK_LANDED).get("item"), 0)


func test_the_player_can_stand_on_a_block() -> void:
	var sim := Fixtures.make_sim(["#.P..#", "#.B..#", "######"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 30)
	assert_eq(state.player.y + 28 * PX, 32 * PX)
	assert_true(state.player.on_ground)


func test_a_falling_block_rests_on_the_players_head_until_the_player_leaves() -> void:
	var sim := Fixtures.make_sim(["#.B...#", "#.....#", "#.P...#", "#######"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 40)
	var block := state.items[0]
	assert_eq(block.y + block.h, state.player.y)
	Fixtures.hold(sim, state, RIGHT, 20)
	Fixtures.hold(sim, state, 0, 40)
	assert_eq(block.y, (96 - 32) * PX, "fell to the floor")


func test_a_block_that_falls_out_comes_back() -> void:
	var sim := Fixtures.make_sim(["#P.B.#", "##...#"])
	var state := sim.new_state(1)
	var events := Fixtures.hold(sim, state, 0, 30)
	assert_has(Fixtures.types(events), SimEvent.BLOCK_RESPAWNED)


func test_a_block_with_something_on_top_cannot_be_picked_up() -> void:
	var sim := Fixtures.make_sim(["#..B...#", "#P.B...#", "########"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, 0, 30)
	Fixtures.hold(sim, state, RIGHT, 30)
	var events := Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_does_not_have(Fixtures.types(events), SimEvent.BLOCK_PICKED)
	assert_eq(state.player.carrying, -1)


func test_no_pickup_without_room_above_the_head() -> void:
	var sim := Fixtures.make_sim(["#####", "#P.B#", "#####"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	var before := state.items[0].to_dict()
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_eq(state.player.carrying, -1)
	assert_eq_deep(state.items[0].to_dict(), before)


func test_only_blocks_in_front_are_picked_up() -> void:
	var sim := Fixtures.make_sim(ROOM)
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	Fixtures.hold(sim, state, SimConst.LEFT, 1)
	Fixtures.hold(sim, state, 0, 1)
	Fixtures.hold(sim, state, ACT, 1)
	assert_eq(state.player.carrying, -1, "facing away from the block")


func test_falling_out_while_carrying_sends_the_block_back() -> void:
	var sim := Fixtures.make_sim(["#P.B.....#", "#####....#"])
	var state := sim.new_state(1)
	Fixtures.hold(sim, state, RIGHT, 30)
	Fixtures.hold(sim, state, RIGHT | ACT, 1)
	assert_eq(state.player.carrying, 0)
	var events := Fixtures.hold(sim, state, RIGHT, 60)
	assert_has(Fixtures.types(events), SimEvent.PLAYER_FELL)
	assert_eq(state.player.carrying, -1)
	assert_false(state.items[0].carried)


## The data of the first event of `type`, or empty.
func _first(events: Array[SimEvent], type: String) -> Dictionary:
	for event: SimEvent in events:
		if event.type == type:
			return event.data
	return { }
