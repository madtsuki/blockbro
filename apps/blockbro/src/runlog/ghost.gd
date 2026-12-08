class_name Ghost
extends RefCounted
## A recorded run raced beside the player (GDD §9d): the log's inputs replayed in this build's sim,
## one tick for each tick the player plays, so starting a level never waits on a long replay. The
## race is by the level clock: the ghost waits at its start until the player first moves.

## Whose run it is, for the screen: "Your best" or a player's name.
var label := ""
## The run's level time, in ticks; 0 when not known.
var ticks := 0

var _sim: Sim
var _run_log: RunLog
var _masks := PackedInt32Array()
var _state: SimState


## A ghost of `run_log` in `sim`, or null when this build cannot replay it (another version of the
## level, other tuning or another sim) and it would walk through walls.
static func from_log(run_log: RunLog, sim: Sim, p_label: String, p_ticks: int = 0) -> Ghost:
	if run_log == null or not run_log.is_valid():
		return null
	if not RunReplay.header_warnings(run_log, sim).is_empty():
		return null
	return Ghost.new(run_log, sim, p_label, p_ticks)


func _init(run_log: RunLog, sim: Sim, p_label: String, p_ticks: int) -> void:
	label = p_label
	ticks = p_ticks
	_sim = sim
	_run_log = run_log
	_masks = run_log.mask_per_tick()
	restart()


## Back to the start, for a restarted level.
func restart() -> void:
	_state = _sim.new_state(_run_log.run_seed())
	# Idle ticks before the run's first input: the clock has not started, so play them now.
	while _state.started_tick < 0 and _state.tick < _masks.size():
		_sim.step(_state, _masks[_state.tick])


## Steps the ghost until its level clock reaches `clock`, or its run ends.
func advance_to(clock: int) -> void:
	while clock_ticks() < clock and not finished():
		_sim.step(_state, _masks[_state.tick])


## The ghost's level clock: ticks since its first input.
func clock_ticks() -> int:
	return _state.clock_ticks()


## The run is over: cleared, or its log has no more inputs.
func finished() -> bool:
	return _state.result != SimConst.RUNNING or _state.tick >= _masks.size()


## Where the ghost's player is, in sub-pixels.
func position() -> Vector2i:
	return Vector2i(_state.player.x, _state.player.y)


func facing() -> int:
	return _state.player.facing


## The ghost's player as it is now. Read only.
func player() -> SimPlayer:
	return _state.player
