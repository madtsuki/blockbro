extends GutTest
## The server's check of a level run (docs/VERIFY.md): a real clear is verified, and a log that
## does not match its claim, its level or itself is rejected with a reason. A run from another build
## is left for the server to keep unverified.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const DOOR_ROOM := ["#..........#", "#..........#", "#P.K......D#", "############"]
const RIGHT := SimConst.RIGHT
const ACT := SimConst.ACT
const PATH := "user://test_run_verification/run.ndjson"


func after_all() -> void:
	DirAccess.remove_absolute(PATH)
	DirAccess.remove_absolute(PATH.get_base_dir())


func test_a_real_clear_is_verified() -> void:
	var recorder := _cleared()
	var ticks := recorder.state.level_ticks()
	var verdict := RunVerification.verify(recorder.snapshot(), _sim(), 1, ticks)
	assert_eq(verdict["status"], RunVerification.VERIFIED, str(verdict))
	assert_eq(verdict["ticks"], ticks)
	assert_true(verdict.has("ms"))


func test_the_clear_survives_the_file_format() -> void:
	var recorder := _cleared()
	var text := recorder.snapshot().to_ndjson()
	var verdict := RunVerification.judge(RunLog.from_ndjson(text), _sim(), 1, _ticks(recorder))
	assert_eq(verdict["status"], RunVerification.VERIFIED, str(verdict))


func test_another_door_is_rejected() -> void:
	var recorder := _cleared()
	var verdict := RunVerification.judge(recorder.snapshot(), _sim(), 2, _ticks(recorder))
	_assert_rejected(verdict, "door 1, not 2")


func test_another_time_is_rejected() -> void:
	var recorder := _cleared()
	var claimed := _ticks(recorder) - 1
	var verdict := RunVerification.judge(recorder.snapshot(), _sim(), 1, claimed)
	_assert_rejected(verdict, "not %d" % claimed)


func test_edited_inputs_are_rejected() -> void:
	var recorder := _cleared()
	var run_log := recorder.snapshot()
	for record: Dictionary in run_log.records:
		if record["type"] == "input":
			record["mask"] = SimConst.LEFT
			break
	var verdict := RunVerification.judge(run_log, _sim(), 1, _ticks(recorder))
	_assert_rejected(verdict, "do not reproduce the run at tick 60")


func test_an_edited_end_is_rejected() -> void:
	var recorder := _cleared()
	var run_log := recorder.snapshot()
	run_log.final_hash = "0".repeat(run_log.final_hash.length())
	var verdict := RunVerification.judge(run_log, _sim(), 1, _ticks(recorder))
	_assert_rejected(verdict, "do not reproduce the run at tick %d" % run_log.length)


func test_a_run_that_does_not_clear_is_rejected() -> void:
	var recorder := RunRecorder.start(_sim(), "door_room", 1)
	for tick: int in 20:
		recorder.step(RIGHT)
	var verdict := RunVerification.judge(recorder.snapshot(), _sim(), 1, 20)
	_assert_rejected(verdict, "do not clear the level")


func test_a_run_from_another_build_cannot_be_judged() -> void:
	var recorder := _cleared()
	var other := Fixtures.make_sim(Fixtures.FLAT)
	var verdict := RunVerification.judge(recorder.snapshot(), other, 1, _ticks(recorder))
	_assert_unverifiable(verdict, "different version of level door_room")


func test_text_that_is_not_a_run_log_is_rejected() -> void:
	var verdict := RunVerification.verify_text("hello", "dawn", 1, 1)
	_assert_rejected(verdict, "cannot be read")


func test_a_log_for_another_level_is_rejected() -> void:
	var text := _cleared().snapshot().to_ndjson()
	var verdict := RunVerification.verify_text(text, "dawn", 1, 1)
	_assert_rejected(verdict, "for level door_room")


func test_a_level_this_build_lacks_cannot_be_judged() -> void:
	var renamed := _sandbox_text().replace("\"sandbox\"", "\"nowhere\"")
	var verdict := RunVerification.verify_text(renamed, "nowhere", 1, 1)
	_assert_unverifiable(verdict, "no level nowhere")


func test_a_shipped_level_replays_from_text() -> void:
	var verdict := RunVerification.verify_text(_sandbox_text(), "sandbox", 1, 1)
	_assert_rejected(verdict, "do not clear the level")


func test_the_command_reads_its_arguments() -> void:
	var args := _args(["--verify", "a.ndjson", "--level", "dawn", "--exit", "2", "--ticks", "300"])
	var values := VerifyCommand.parse(args)
	assert_eq_deep(values, { "log": "a.ndjson", "level": "dawn", "exit": 2, "ticks": 300 })
	assert_true(VerifyCommand.wanted(args))
	assert_false(VerifyCommand.wanted(_args(["--level", "dawn"])))


func test_the_command_names_a_wrong_argument() -> void:
	var missing := VerifyCommand.parse(_args(["--verify", "a", "--level", "dawn", "--exit", "1"]))
	assert_eq_deep(missing, { "error": "missing ticks" })
	var args := _args(["--verify", "a", "--level", "dawn", "--exit", "0", "--ticks", "9"])
	assert_eq_deep(VerifyCommand.parse(args), { "error": "exit must be a whole number from 1" })
	args = _args(["--verify", "a", "--level", "dawn", "--exit", "1", "--ticks", "x"])
	assert_eq_deep(VerifyCommand.parse(args), { "error": "ticks must be a whole number from 1" })


func test_the_command_verifies_a_file() -> void:
	DirAccess.make_dir_recursive_absolute(PATH.get_base_dir())
	var file := FileAccess.open(PATH, FileAccess.WRITE)
	file.store_string(_sandbox_text())
	file.close()
	var args := _args(["--verify", PATH, "--level", "sandbox", "--exit", "1", "--ticks", "5"])
	_assert_rejected(VerifyCommand.run(args), "do not clear the level")
	args[1] = PATH + ".missing"
	_assert_unverifiable(VerifyCommand.run(args), "no run log at")
	_assert_unverifiable(VerifyCommand.run(_args(["--verify", PATH])), "missing level")


func _sim() -> Sim:
	return Fixtures.make_sim(DOOR_ROOM)


## DOOR_ROOM cleared through door 1: walk to the key, pick it up, carry it to the door.
func _cleared() -> RunRecorder:
	var recorder := RunRecorder.start(_sim(), "door_room", 1)
	_hold(recorder, RIGHT, 20)
	_hold(recorder, RIGHT | ACT, 1)
	_hold(recorder, RIGHT, 100)
	_hold(recorder, ACT, 1)
	assert_eq(recorder.state.result, SimConst.CLEARED, "the fixture clears the level")
	return recorder


func _hold(recorder: RunRecorder, mask: int, ticks: int) -> void:
	for tick: int in ticks:
		recorder.step(mask)


func _ticks(recorder: RunRecorder) -> int:
	return recorder.state.level_ticks()


## A short wander on the shipped sandbox level, recorded with the shipped tuning.
func _sandbox_text() -> String:
	var sim := Sim.new(LevelLibrary.load_world("sandbox"), TuningFile.read())
	var recorder := RunRecorder.start(sim, "sandbox", 1)
	_hold(recorder, RIGHT, 90)
	return recorder.snapshot().to_ndjson()


func _args(values: Array) -> PackedStringArray:
	return PackedStringArray(values)


func _assert_rejected(verdict: Dictionary, reason: String) -> void:
	assert_eq(verdict.get("status"), RunVerification.REJECTED, str(verdict))
	assert_string_contains(str(verdict.get("reason", "")), reason)


func _assert_unverifiable(verdict: Dictionary, reason: String) -> void:
	assert_eq(verdict.get("status"), RunVerification.UNVERIFIABLE, str(verdict))
	assert_string_contains(str(verdict.get("reason", "")), reason)
