class_name RunVerification
## The server's check of an uploaded level run (docs/VERIFY.md): replay the log's inputs in this
## build's sim and see that they clear the level through the door claimed, in the time claimed,
## reaching every hash the log recorded. The verifier build (export preset "Verifier") runs it for
## apps/server through VerifyCommand; tests run it directly.

const VERIFIED := "verified"
const REJECTED := "rejected"
## Recorded with another build (sim version, tuning or level): this build cannot judge it, so the
## server keeps it unverified instead of blaming the player for an old client.
const UNVERIFIABLE := "unverifiable"


## The verdict on `run_log` replayed in `sim`, claimed to clear through door `exit` in `ticks`:
## `{ "status": VERIFIED, "ticks" }`, or `{ "status": REJECTED or UNVERIFIABLE, "reason" }`, each
## with `ms`.
static func verify(run_log: RunLog, sim: Sim, exit: int, ticks: int) -> Dictionary:
	var started := Time.get_ticks_msec()
	var verdict := RunVerification.judge(run_log, sim, exit, ticks)
	verdict["ms"] = Time.get_ticks_msec() - started
	return verdict


## Reads the log in `text` and the level it is for from this build, then verifies it.
static func verify_text(text: String, level: String, exit: int, ticks: int) -> Dictionary:
	var run_log := RunLog.from_ndjson(text)
	if not run_log.is_valid():
		return RunVerification.unreadable(run_log)
	if run_log.level_id() != level:
		return RunVerification.rejected("the run log is for level %s" % run_log.level_id())
	var world := LevelLibrary.load_world(level)
	if not world.is_valid():
		return RunVerification.unverifiable("this build has no level %s" % level)
	var tuning := TuningFile.read()
	if not tuning.is_valid():
		return RunVerification.unverifiable("this build's tuning cannot be read")
	return RunVerification.verify(run_log, Sim.new(world, tuning), exit, ticks)


## The verdict without the time it took.
static func judge(run_log: RunLog, sim: Sim, exit: int, ticks: int) -> Dictionary:
	if not run_log.is_valid():
		return RunVerification.unreadable(run_log)
	var differences := RunReplay.header_warnings(run_log, sim)
	if not differences.is_empty():
		return RunVerification.unverifiable("; ".join(PackedStringArray(differences)))
	var replay := RunReplay.run(run_log, sim)
	if not replay.ok():
		var tick: int = replay.mismatches[0]["tick"]
		return RunVerification.rejected("the inputs do not reproduce the run at tick %d" % tick)
	# The replay checked every hash, the end's included (RunLog.hashes).
	var state := replay.state
	if state.result != SimConst.CLEARED:
		return RunVerification.rejected("the inputs do not clear the level")
	if state.exit != exit:
		var doors := [state.exit, exit]
		return RunVerification.rejected("the run leaves through door %d, not %d" % doors)
	if state.level_ticks() != ticks:
		var times := [state.level_ticks(), ticks]
		return RunVerification.rejected("the run takes %d ticks, not %d" % times)
	return { "status": VERIFIED, "ticks": state.level_ticks() }


static func rejected(reason: String) -> Dictionary:
	return { "status": REJECTED, "reason": reason }


## The build, not the run, is at fault: the server keeps the run unverified.
static func unverifiable(reason: String) -> Dictionary:
	return { "status": UNVERIFIABLE, "reason": reason }


static func unreadable(run_log: RunLog) -> Dictionary:
	var errors := "; ".join(PackedStringArray(run_log.errors))
	return RunVerification.rejected("the run log cannot be read: %s" % errors)
