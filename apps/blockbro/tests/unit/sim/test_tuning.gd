extends GutTest
## data/tuning.json is complete and valid, and bad values are reported, not used.


func test_default_file_is_valid() -> void:
	var tuning := TuningFile.read()
	assert_true(tuning.is_valid(), str(tuning.errors))


func test_missing_and_unknown_keys_are_reported() -> void:
	var values := TuningFile.read().to_dict()
	values.erase("gravity")
	values["gravty"] = 64
	var tuning := Tuning.from_dict(values)
	assert_false(tuning.is_valid())
	assert_has(tuning.errors, "missing key gravity")
	assert_has(tuning.errors, "unknown key gravty")


func test_a_speed_of_a_tile_per_tick_is_rejected() -> void:
	var values := TuningFile.read().to_dict()
	values["max_fall_speed"] = SimConst.TILE
	assert_false(Tuning.from_dict(values).is_valid())


func test_comment_keys_are_ignored() -> void:
	var values := TuningFile.read().to_dict()
	values["_note"] = "why gravity is 64"
	assert_true(Tuning.from_dict(values).is_valid())


func test_fractions_in_the_file_are_rejected() -> void:
	var tuning := TuningFile.parse("{\"gravity\": 1.5}")
	assert_false(tuning.is_valid())
	assert_has(tuning.errors, "gravity must be a whole number")


func test_broken_json_is_reported() -> void:
	var tuning := TuningFile.parse("{")
	assert_false(tuning.is_valid())


func test_hash_follows_the_values() -> void:
	var tuning := TuningFile.read()
	var same := Tuning.from_dict(tuning.to_dict())
	assert_eq(same.tuning_hash(), tuning.tuning_hash())
	var values := tuning.to_dict()
	values["gravity"] = tuning.gravity + 1
	assert_ne(Tuning.from_dict(values).tuning_hash(), tuning.tuning_hash())
