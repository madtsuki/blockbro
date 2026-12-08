class_name RunReplay
## Replays a RunLog through the sim and checks the state hashes it recorded. A mismatch means the
## sim no longer gives the results the log was recorded with: a determinism bug, or a rule change
## that should have bumped SimConst.VERSION.

var state: SimState
var events: Array[SimEvent] = []
## Ticks replayed.
var ticks := 0
## `{ "tick", "expected", "actual" }` for each recorded hash the replay did not match.
var mismatches: Array[Dictionary] = []
## The log was recorded with another sim version, tuning or level than `sim` has.
var warnings: Array[String] = []


## Replays `run_log` with `sim` up to `until_tick` (the whole run when negative).
static func run(run_log: RunLog, sim: Sim, until_tick: int = -1) -> RunReplay:
	var replay := RunReplay.new()
	replay.warnings = header_warnings(run_log, sim)
	replay.ticks = run_log.length if until_tick < 0 else clampi(until_tick, 0, run_log.length)
	var masks := run_log.mask_per_tick()
	var expected := run_log.hashes()
	replay.state = sim.new_state(run_log.run_seed())
	for tick: int in replay.ticks:
		replay.check_hash(expected, tick)
		replay.events.append_array(sim.step(replay.state, masks[tick]))
	replay.check_hash(expected, replay.ticks)
	return replay


## Ways the log's header does not match `sim`.
static func header_warnings(run_log: RunLog, sim: Sim) -> Array[String]:
	var found: Array[String] = []
	var header := run_log.header
	var version := int(header.get("sim_version", -1))
	if version != SimConst.VERSION:
		found.append("recorded with sim version %d, this is %d" % [version, SimConst.VERSION])
	if str(header.get("tuning_hash", "")) != sim.tuning.tuning_hash():
		found.append("recorded with different tuning")
	if str(header.get("level_hash", "")) != sim.world.content_hash():
		found.append("recorded on a different version of level %s" % run_log.level_id())
	return found


## Where replaying `a` and `b` first gives different states, as `{ "tick", "mask_a", "mask_b",
## "fields", "a", "b" }`: the states after `tick` ticks and the masks held on the tick before.
## Empty when both runs have the same length and agree on every tick.
static func first_difference(a: RunLog, sim_a: Sim, b: RunLog, sim_b: Sim) -> Dictionary:
	var masks_a := a.mask_per_tick()
	var masks_b := b.mask_per_tick()
	var state_a := sim_a.new_state(a.run_seed())
	var state_b := sim_b.new_state(b.run_seed())
	var shared := mini(a.length, b.length)
	for tick: int in shared:
		if state_a.state_hash() != state_b.state_hash():
			return _difference(tick, masks_a, masks_b, state_a, state_b)
		sim_a.step(state_a, masks_a[tick])
		sim_b.step(state_b, masks_b[tick])
	if state_a.state_hash() != state_b.state_hash() or a.length != b.length:
		return _difference(shared, masks_a, masks_b, state_a, state_b)
	return { }


## Paths of the values that differ between two state dictionaries, like `player.vx`.
static func changed_fields(a: Dictionary, b: Dictionary, prefix: String = "") -> Array[String]:
	var fields: Array[String] = []
	for key: Variant in a.keys():
		var path := "%s%s" % [prefix, key]
		if typeof(a[key]) == TYPE_DICTIONARY and typeof(b.get(key)) == TYPE_DICTIONARY:
			var inner_a: Dictionary = a[key]
			var inner_b: Dictionary = b[key]
			fields.append_array(changed_fields(inner_a, inner_b, path + "."))
		elif a[key] != b.get(key):
			fields.append(path)
	return fields


func ok() -> bool:
	return mismatches.is_empty()


## Compares the state with the hash the log recorded at `tick`, if any.
func check_hash(expected: Dictionary, tick: int) -> void:
	if not expected.has(tick):
		return
	var actual := state.state_hash()
	if actual != expected[tick]:
		mismatches.append({ "tick": tick, "expected": expected[tick], "actual": actual })


static func _difference(
	tick: int,
	masks_a: PackedInt32Array,
	masks_b: PackedInt32Array,
	state_a: SimState,
	state_b: SimState,
) -> Dictionary:
	var dict_a := state_a.to_dict()
	var dict_b := state_b.to_dict()
	return {
		"tick": tick,
		"mask_a": masks_a[tick - 1] if tick > 0 and tick <= masks_a.size() else 0,
		"mask_b": masks_b[tick - 1] if tick > 0 and tick <= masks_b.size() else 0,
		"fields": changed_fields(dict_a, dict_b),
		"a": dict_a,
		"b": dict_b,
	}
