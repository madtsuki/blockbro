extends GutTest
## The run RNG is xorshift32 and stays inside its range.


func test_matches_xorshift32_reference_values() -> void:
	var s := SimRng.seed_state(1)
	s = SimRng.next_state(s)
	assert_eq(s, 270369)
	s = SimRng.next_state(s)
	assert_eq(s, 67634689)
	s = SimRng.next_state(s)
	assert_eq(s, 2379063493)


func test_seed_zero_still_moves() -> void:
	var s := SimRng.seed_state(0)
	assert_ne(s, 0)
	assert_ne(SimRng.next_state(s), 0)


func test_below_stays_in_range() -> void:
	var state := SimState.new()
	state.rng = SimRng.seed_state(99)
	for _i: int in 1000:
		assert_between(state.random_below(7), 0, 6)


func test_same_seed_same_sequence() -> void:
	var a := SimState.new()
	var b := SimState.new()
	a.rng = SimRng.seed_state(5)
	b.rng = SimRng.seed_state(5)
	for _i: int in 100:
		assert_eq(a.next_random(), b.next_random())
