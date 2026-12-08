extends GutTest
## ASCII levels load into a tile grid, and bad rows are reported.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")


func test_reads_size_spawn_and_tiles() -> void:
	var world := Fixtures.world(Fixtures.FLAT)
	assert_true(world.is_valid(), str(world.errors))
	assert_eq(world.width, 16)
	assert_eq(world.height, 5)
	assert_eq(world.spawn, Vector2i(48, 128), "feet on the middle of the spawn tile's bottom edge")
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


func test_ascii_blocks_sit_in_their_tiles() -> void:
	var world := Fixtures.world(["#P.B#", "#####"])
	assert_true(world.is_valid(), str(world.errors))
	assert_eq(world.items.size(), 1)
	var block := world.items[0]
	assert_eq([block.kind, block.x, block.y, block.w, block.h], [SimEntity.BLOCK, 112, 16, 32, 32])
	assert_eq(block.rect(), Rect2i(96 * 256, 0, 32 * 256, 32 * 256))
	assert_false(world.is_solid(3, 0), "a block tile is empty terrain")


func test_level_files_read_rows_spawn_and_blocks() -> void:
	var values := { "format": 1, "rows": ["#...#", "#####"], "spawn": [40, 32] }
	values["blocks"] = [[80, 16]]
	var world := SimWorld.from_level(values)
	assert_true(world.is_valid(), str(world.errors))
	assert_eq(world.spawn, Vector2i(40, 32))
	assert_eq(world.items.size(), 1)
	assert_eq(world.items[0].x, 80)


func test_bad_level_files_are_reported() -> void:
	var rows := ["#...#", "#####"]
	assert_false(SimWorld.from_level({ "format": 2, "rows": rows }).is_valid(), "format")
	assert_false(SimWorld.from_level({ "format": 1, "rows": rows }).is_valid(), "no spawn")
	var both := { "format": 1, "rows": ["#P..#", "#####"], "spawn": [40, 32] }
	assert_false(SimWorld.from_level(both).is_valid(), "two spawns")
	var bad_block := { "format": 1, "rows": rows, "spawn": [40, 32], "blocks": [[1.5, 2]] }
	assert_false(SimWorld.from_level(bad_block).is_valid(), "fractional position")
	var no_blocks_in_rows := { "format": 1, "rows": ["#PB.#", "#####"] }
	assert_false(SimWorld.from_level(no_blocks_in_rows).is_valid(), "B only in ASCII tests")


func test_content_hash_follows_the_layout() -> void:
	var flat := Fixtures.world(Fixtures.FLAT).content_hash()
	assert_eq(Fixtures.world(Fixtures.FLAT).content_hash(), flat)
	assert_ne(Fixtures.world(Fixtures.COURSE).content_hash(), flat)
	var with_block := Fixtures.FLAT.duplicate()
	with_block[3] = "#P..B..........#"
	assert_ne(Fixtures.world(with_block).content_hash(), flat, "entities count")
