extends GutTest
## A recorded run replays to the same state, and a replay reports where a log stops matching.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")


func test_replay_reaches_the_recorded_state() -> void:
	var recorder := Fixtures.recorded(600)
	var run_log := recorder.snapshot()
	var replay := RunReplay.run(run_log, Fixtures.make_sim(Fixtures.COURSE))
	assert_true(replay.ok(), str(replay.mismatches))
	assert_eq(replay.warnings.size(), 0, str(replay.warnings))
	assert_eq(replay.state.state_hash(), recorder.state.state_hash())
	assert_eq(replay.ticks, 600)


func test_replay_from_a_file() -> void:
	var path := "user://test_replay/run.ndjson"
	var run_log := Fixtures.recorded(300).snapshot()
	assert_eq(RunLogFile.save(run_log, path), OK)
	var replay := RunReplay.run(RunLogFile.read(path), Fixtures.make_sim(Fixtures.COURSE))
	assert_true(replay.ok(), str(replay.mismatches))
	assert_eq(replay.state.state_hash(), run_log.final_hash)


func test_replay_until_a_tick_matches_the_recording_at_that_tick() -> void:
	var at_200 := Fixtures.recorded(200).state.state_hash()
	var run_log := Fixtures.recorded(500).snapshot()
	var replay := RunReplay.run(run_log, Fixtures.make_sim(Fixtures.COURSE), 200)
	assert_eq(replay.state.state_hash(), at_200)


func test_changed_input_is_caught_at_the_next_hash() -> void:
	var run_log := Fixtures.recorded(600).snapshot()
	for record: Dictionary in run_log.records:
		if record["type"] == "input" and int(record["tick"]) >= 130:
			record["mask"] = SimConst.LEFT if int(record["mask"]) != SimConst.LEFT else 0
			break
	var replay := RunReplay.run(run_log, Fixtures.make_sim(Fixtures.COURSE))
	assert_false(replay.ok())
	assert_eq(int(replay.mismatches[0]["tick"]), 180)


func test_different_tuning_or_level_is_a_warning() -> void:
	var run_log := Fixtures.recorded(60).snapshot()
	var other := Fixtures.make_sim(Fixtures.FLAT)
	var warnings := RunReplay.header_warnings(run_log, other)
	assert_eq(warnings.size(), 1, str(warnings))


func test_first_difference_finds_the_tick() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var a := RunRecorder.start(sim, "flat", 1)
	var b := RunRecorder.start(sim, "flat", 1)
	for tick: int in 120:
		a.step(SimConst.RIGHT)
		b.step(SimConst.RIGHT if tick < 50 else SimConst.LEFT)
	var difference := RunReplay.first_difference(a.snapshot(), sim, b.snapshot(), sim)
	assert_eq(int(difference["tick"]), 51)
	assert_eq(int(difference["mask_b"]), SimConst.LEFT)
	assert_has(difference["fields"], "player.vx")


func test_same_runs_have_no_difference() -> void:
	var sim := Fixtures.make_sim(Fixtures.COURSE)
	var difference := RunReplay.first_difference(
		Fixtures.recorded(300).snapshot(),
		sim,
		Fixtures.recorded(300).snapshot(),
		sim,
	)
	assert_eq(difference.size(), 0)
