extends GutTest
## The check the web build runs on a native log passes on a native log here, and reports a bad one.

const Cli := preload("res://tools/cli.gd")


func test_a_recorded_sandbox_run_checks_out() -> void:
	var text := _sandbox_run(1200).to_ndjson()
	var result := DeterminismCheck.run(text)
	assert_true(result["ok"], JSON.stringify(result))
	assert_eq(int(result["ticks"]), 1200)
	assert_eq(int(result["checked"]), 20)


func test_a_wrong_hash_fails_the_check() -> void:
	var run_log := _sandbox_run(600)
	run_log.final_hash = "0000000000000000"
	var result := DeterminismCheck.run(run_log.to_ndjson())
	assert_false(result["ok"])
	assert_eq((result["mismatches"] as Array).size(), 1)


func test_an_unreadable_log_is_an_error() -> void:
	var result := DeterminismCheck.run("")
	assert_false(result["ok"])
	assert_has(result, "error")


## A sandbox run of seeded random input, as the CLI's `step --random 42` plays it.
func _sandbox_run(ticks: int) -> RunLog:
	var sim := Sim.new(LevelLibrary.load_world("sandbox"), TuningFile.read())
	var recorder := RunRecorder.start(sim, "sandbox", 1)
	for mask: int in Cli.random_inputs(42, ticks):
		recorder.step(mask)
	return recorder.snapshot()
