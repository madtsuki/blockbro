class_name RunRecorder
## Steps a run through the sim and writes its log as it goes. The game, the agent CLI and the tests
## all play through a recorder, so every run can be replayed.

var sim: Sim
var state: SimState
var run_log: RunLog
## The mask held on the last tick; a new input record is written only when it changes.
var held_mask := 0


## A new run of `level_id` at tick 0.
static func start(p_sim: Sim, level_id: String, run_seed: int) -> RunRecorder:
	var recorder := RunRecorder.new()
	recorder.sim = p_sim
	recorder.state = p_sim.new_state(run_seed)
	recorder.run_log = RunLog.create(level_id, p_sim.world, p_sim.tuning, run_seed)
	return recorder


## Continues `p_log` from `p_state`, the state a replay of it reached.
static func resume(p_sim: Sim, p_log: RunLog, p_state: SimState) -> RunRecorder:
	var recorder := RunRecorder.new()
	recorder.sim = p_sim
	recorder.state = p_state
	recorder.run_log = p_log
	recorder.held_mask = p_log.last_mask()
	return recorder


## Advances one tick holding `mask` and records it.
func step(mask: int) -> Array[SimEvent]:
	if mask != held_mask:
		run_log.records.append({ "type": "input", "tick": state.tick, "mask": mask })
		held_mask = mask
	var events := sim.step(state, mask)
	for event: SimEvent in events:
		run_log.records.append(
			{ "type": "ev", "tick": event.tick, "name": event.type, "data": event.data },
		)
	if state.tick % RunLog.HASH_EVERY == 0:
		run_log.records.append({ "type": "hash", "tick": state.tick, "hash": state.state_hash() })
	run_log.length = state.tick
	return events


## Notes a moment in the run: a bug report, a restart or a bookmark.
func mark(kind: String, note: String = "") -> void:
	run_log.records.append({ "type": "marker", "tick": state.tick, "kind": kind, "note": note })


## The log so far, with the current state's hash as its final hash.
func snapshot() -> RunLog:
	run_log.final_hash = state.state_hash()
	return run_log


## Ends the run and returns its log.
func finish(result: String) -> RunLog:
	run_log.result = result
	return snapshot()
