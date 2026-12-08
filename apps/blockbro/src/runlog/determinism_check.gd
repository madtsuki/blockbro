class_name DeterminismCheck
## Replays a run log and reports whether this build reaches the hashes it recorded. The web build
## runs it on a log recorded by a native build (the phase 1 spike, docs/DECISION.md); the tests run
## it natively.


## The replay's verdict on NDJSON `text`: `ok`, `ticks`, `checked` (hashes compared), `final_hash`,
## `mismatches`, `warnings`, `platform` and `ms`; or `ok` false with an `error`.
static func run(text: String) -> Dictionary:
	var started := Time.get_ticks_msec()
	var run_log := RunLog.from_ndjson(text)
	if not run_log.is_valid():
		return _failed("log: " + "; ".join(PackedStringArray(run_log.errors)))
	var world := LevelLibrary.load_world(run_log.level_id())
	if not world.is_valid():
		return _failed("level: " + "; ".join(PackedStringArray(world.errors)))
	var tuning := TuningFile.read()
	if not tuning.is_valid():
		return _failed("tuning: " + "; ".join(PackedStringArray(tuning.errors)))
	var replay := RunReplay.run(run_log, Sim.new(world, tuning))
	return {
		"ok": replay.ok() and replay.warnings.is_empty(),
		"ticks": replay.ticks,
		"checked": run_log.hashes().size(),
		"final_hash": replay.state.state_hash(),
		"mismatches": replay.mismatches,
		"warnings": replay.warnings,
		"platform": OS.get_name(),
		"ms": Time.get_ticks_msec() - started,
	}


static func _failed(message: String) -> Dictionary:
	return { "ok": false, "error": message }
