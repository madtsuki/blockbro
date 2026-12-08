extends GutTest
## Levels load by id, and JSON numbers come back as ints.


func test_sandbox_loads() -> void:
	var world := LevelLibrary.load_world("sandbox")
	assert_true(world.is_valid(), str(world.errors))
	assert_has(LevelLibrary.ids(), "sandbox")
	assert_eq(world.items.size(), 6, "the sandbox has blocks and a key to play with")
	assert_eq(world.doors.size(), 1)


func test_every_level_file_loads() -> void:
	for id: String in LevelLibrary.ids():
		var world := LevelLibrary.load_world(id)
		assert_true(world.is_valid(), "%s: %s" % [id, world.errors])


func test_unknown_level_lists_the_known_ones() -> void:
	var world := LevelLibrary.load_world("nowhere")
	assert_false(world.is_valid())
	assert_string_contains(world.errors[0], "sandbox")


func test_ids_cannot_escape_the_levels_folder() -> void:
	assert_false(LevelLibrary.has_level("../data/tuning"))


func test_whole_floats_become_ints_at_any_depth() -> void:
	var text := "{\"a\": 1, \"b\": [2, {\"c\": 3}], \"d\": 1.5}"
	var value: Dictionary = JsonInts.parse(text)["value"]
	assert_eq(typeof(value["a"]), TYPE_INT)
	var inner: Array = value["b"]
	assert_eq(typeof(inner[0]), TYPE_INT)
	assert_eq(typeof((inner[1] as Dictionary)["c"]), TYPE_INT)
	assert_eq(typeof(value["d"]), TYPE_FLOAT)


func test_bad_json_is_an_error() -> void:
	assert_has(JsonInts.parse("{"), "error")
