extends GutTest
## The agent CLI plays, observes and replays a session, call after call.

const Cli := preload("res://tools/cli.gd")
const LOG := "user://test_cli/session.ndjson"
const OTHER := "user://test_cli/other.ndjson"


func test_level_new_starts_at_tick_zero() -> void:
	var report := _ok(["level", "new", "--level", "sandbox", "--seed", "3"])
	var observation: Dictionary = report["observation"]
	assert_eq(int(observation["tick"]), 0)
	assert_eq(observation["level"], "sandbox")
	assert_true(FileAccess.file_exists(LOG))


func test_steps_chain_across_calls() -> void:
	_ok(["level", "new", "--level", "sandbox"])
	_ok(["act", "--mask", "RIGHT", "--ticks", "10"])
	var report := _ok(["step", "--ticks", "20"])
	var observation: Dictionary = report["observation"]
	assert_eq(int(observation["tick"]), 30)
	assert_eq(observation["mask"], "RIGHT")
	var player: Dictionary = observation["player"]
	assert_gt(int(player["vx"]), 0)


func test_inputs_spec_and_events() -> void:
	_ok(["level", "new", "--level", "sandbox"])
	var report := _ok(["step", "--inputs", "RIGHT*5,RIGHT+JUMP*10,NONE*60"])
	var names: Array = []
	for event: Dictionary in report["events"]:
		names.append(event["type"])
	assert_has(names, SimEvent.PLAYER_JUMPED)
	assert_has(names, SimEvent.PLAYER_LANDED)
	assert_eq(int(report["observation"]["tick"]), 75)


func test_observe_ascii_shows_the_player_and_stays_small() -> void:
	_ok(["level", "new", "--level", "sandbox"])
	var outcome := Cli.execute(_args(["observe", "--format", "ascii"]))
	assert_eq(outcome.code, 0)
	assert_string_contains(outcome.text, "@")
	assert_string_contains(outcome.text, "tick 0")
	assert_lt(outcome.text.length(), 3000)


func test_replay_load_seek_and_diff() -> void:
	_ok(["level", "new", "--level", "sandbox"])
	_ok(["step", "--inputs", "RIGHT*40,LEFT*40"])
	var saved := FileAccess.get_file_as_string(LOG)
	var copy := FileAccess.open(OTHER, FileAccess.WRITE)
	copy.store_string(saved)
	copy.close()

	var loaded := _ok(["replay", "load", OTHER])
	assert_true(loaded["ok"])
	assert_eq(int(loaded["length"]), 80)

	var seek := _ok(["replay", "seek", "40"])
	assert_eq(int(seek["tick"]), 40)

	var same := _ok(["replay", "diff", LOG, OTHER])
	assert_true(same["same"])

	_ok(["replay", "seek", "40", "--truncate"])
	_ok(["step", "--inputs", "JUMP*40"])
	var different := _ok(["replay", "diff", LOG, OTHER])
	assert_false(different["same"])
	assert_eq(int(different["tick"]), 41)
	assert_eq(different["mask_a"], "JUMP")


func test_random_steps_are_repeatable() -> void:
	_ok(["level", "new", "--level", "sandbox"])
	var first := _ok(["step", "--ticks", "300", "--random", "42"])
	_ok(["level", "new", "--level", "sandbox"])
	var second := _ok(["step", "--ticks", "300", "--random", "42"])
	var a: Dictionary = first["observation"]
	var b: Dictionary = second["observation"]
	assert_eq(int(a["tick"]), 300)
	assert_eq(a["hash"], b["hash"])
	assert_eq(Cli.random_inputs(42, 300).size(), 300)


func test_masks_and_specs() -> void:
	assert_eq(Cli.parse_mask("right+jump"), SimConst.RIGHT | SimConst.JUMP)
	assert_eq(Cli.parse_mask("NONE"), 0)
	assert_eq(Cli.parse_mask("18"), 18)
	assert_eq(Cli.parse_mask("SIDEWAYS"), -1)
	assert_eq(Cli.mask_text(SimConst.LEFT | SimConst.JUMP), "LEFT+JUMP")
	assert_eq(Cli.parse_inputs("LEFT*2,JUMP").size(), 3)
	assert_eq(Cli.parse_inputs("LEFT*0").size(), 0)
	assert_eq(Cli.parse_inputs("FLY*2").size(), 0)


func test_usage_errors_exit_with_two() -> void:
	assert_eq(Cli.execute(_args(["dance"])).code, 2)
	assert_eq(Cli.execute(_args(["level", "new", "--level", "nowhere"])).code, 2)
	assert_eq(Cli.execute(_args(["act"])).code, 2)
	assert_eq(Cli.execute(PackedStringArray(["help"])).code, 0)


## Runs a CLI call against the test session, expects success and returns its JSON.
func _ok(words: Array) -> Dictionary:
	var outcome := Cli.execute(_args(words))
	assert_eq(outcome.code, 0, outcome.text)
	var parsed := JsonInts.parse(outcome.text)
	if not parsed.has("value") or typeof(parsed["value"]) != TYPE_DICTIONARY:
		fail_test("not a JSON object: %s" % outcome.text)
		return { }
	return parsed["value"]


func _args(words: Array) -> PackedStringArray:
	var args := PackedStringArray(words)
	args.append("--log")
	args.append(LOG)
	return args
