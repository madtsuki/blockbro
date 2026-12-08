extends GutTest
## ASCII levels load into a tile grid, and bad rows are reported.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")


func test_reads_size_spawn_and_tiles() -> void:
	var world := Fixtures.world(Fixtures.FLAT)
	assert_true(world.is_valid(), str(world.errors))
	assert_eq(world.width, 16)
	assert_eq(world.height, 5)
	assert_eq(world.spawn_tile, Vector2i(1, 3))
	assert_true(world.is_solid(0, 0))
	assert_false(world.is_solid(1, 0))
	assert_true(world.is_solid(5, 4))


func test_outside_is_walls_at_the_sides_and_open_above_and_below() -> void:
	var world := Fixtures.world(Fixtures.FLAT)
	assert_true(world.is_solid(-1, 2))
	assert_true(world.is_solid(16, 2))
	assert_false(world.is_solid(3, -1))
	assert_false(world.is_solid(3, 5))


func test_rows_round_trip() -> void:
	var world := Fixtures.world(Fixtures.COURSE)
	assert_eq_deep(Array(world.to_rows()), Fixtures.COURSE)


func test_bad_rows_are_reported() -> void:
	assert_false(Fixtures.world(["#P#", "##"]).is_valid(), "ragged rows")
	assert_false(Fixtures.world(["#P?"]).is_valid(), "unknown tile")
	assert_false(Fixtures.world(["#.#"]).is_valid(), "no spawn")
	assert_false(Fixtures.world(["PP#"]).is_valid(), "two spawns")
	assert_false(Fixtures.world([]).is_valid(), "empty")


func test_content_hash_follows_the_layout() -> void:
	var flat := Fixtures.world(Fixtures.FLAT).content_hash()
	assert_eq(Fixtures.world(Fixtures.FLAT).content_hash(), flat)
	assert_ne(Fixtures.world(Fixtures.COURSE).content_hash(), flat)
