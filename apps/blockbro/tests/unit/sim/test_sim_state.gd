extends GutTest
## The same inputs give the same state hash, and a state survives a round trip through to_dict.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
## The hash after GOLDEN_TICKS of seeded input on BLOCK_COURSE with data/tuning.json. When it
## changes on purpose (a rule or tuning change), bump SimConst.VERSION for rule changes and update
## this value in the same commit, saying why.
const GOLDEN_HASH := "be2ce7da94d23240"
const GOLDEN_TICKS := 1200


func test_same_inputs_give_the_same_hash() -> void:
	var sim := Fixtures.make_sim(Fixtures.COURSE)
	var a := sim.new_state(7)
	var b := sim.new_state(7)
	Fixtures.random_run(sim, a, 42, 600)
	Fixtures.random_run(sim, b, 42, 600)
	assert_eq(a.state_hash(), b.state_hash())
	assert_eq(a.tick, 600)


func test_different_inputs_give_a_different_hash() -> void:
	var sim := Fixtures.make_sim(Fixtures.COURSE)
	var a := sim.new_state(7)
	var b := sim.new_state(7)
	Fixtures.random_run(sim, a, 42, 600)
	Fixtures.random_run(sim, b, 43, 600)
	assert_ne(a.state_hash(), b.state_hash())


func test_round_trip_keeps_the_hash_and_the_future() -> void:
	var sim := Fixtures.make_sim(Fixtures.COURSE)
	var original := sim.new_state(7)
	Fixtures.random_run(sim, original, 42, 300)
	var restored := SimState.from_dict(original.to_dict())
	assert_eq(restored.state_hash(), original.state_hash())
	Fixtures.random_run(sim, original, 9, 300)
	Fixtures.random_run(sim, restored, 9, 300)
	assert_eq(restored.state_hash(), original.state_hash())


func test_copy_is_independent() -> void:
	var sim := Fixtures.make_sim(Fixtures.COURSE)
	var original := sim.new_state(7)
	var before := original.state_hash()
	var copy := original.copy()
	Fixtures.hold(sim, copy, SimConst.RIGHT, 30)
	assert_eq(original.state_hash(), before)
	assert_ne(copy.state_hash(), before)


func test_hash_is_sixteen_hex_digits() -> void:
	var state := Fixtures.make_sim(Fixtures.FLAT).new_state(1)
	assert_eq(state.state_hash().length(), 16)
	assert_true(state.state_hash().is_valid_hex_number())


func test_golden_run() -> void:
	var sim := Fixtures.make_sim(Fixtures.BLOCK_COURSE)
	var state := sim.new_state(7)
	Fixtures.random_run(sim, state, 42, GOLDEN_TICKS)
	assert_eq(state.state_hash(), GOLDEN_HASH, "sim results changed; see GOLDEN_HASH")
