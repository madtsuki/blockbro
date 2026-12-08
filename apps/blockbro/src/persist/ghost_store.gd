class_name GhostStore
## The player's best run of each level, kept on this device for its ghost (GDD §9d): one run log
## per level and an index of their times. A run recorded on another version of the level, other
## tuning or another sim cannot be raced, so any new clear replaces it.

const DIR := "user://ghosts"
const INDEX := "best.json"

## Where the runs are kept; tests point it at their own folder.
static var root := DIR


## Keeps `run_log` as the best run of `level_id` if it beats the one kept, or that one is from
## another build. Returns whether it was kept.
static func save_if_best(level_id: String, run_log: RunLog, ticks: int) -> bool:
	if ticks <= 0 or not run_log.is_valid():
		return false
	var index := GhostStore.read_index()
	var kept: Variant = index.get(level_id)
	var build := GhostStore.build_of(run_log)
	if typeof(kept) == TYPE_DICTIONARY:
		var best: Dictionary = kept
		if str(best.get("build", "")) == build and int(best.get("ticks", 0)) <= ticks:
			return false
	DirAccess.make_dir_recursive_absolute(root)
	var file := FileAccess.open(GhostStore.path_for(level_id), FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(run_log.to_ndjson())
	file.close()
	index[level_id] = { "ticks": ticks, "build": build }
	var out := FileAccess.open(root.path_join(INDEX), FileAccess.WRITE)
	if out == null:
		return false
	out.store_string(JSON.stringify(index, "\t"))
	out.close()
	return true


## The best run kept for `level_id`, or null.
static func load_best(level_id: String) -> RunLog:
	var path := GhostStore.path_for(level_id)
	if not FileAccess.file_exists(path):
		return null
	var run_log := RunLog.from_ndjson(FileAccess.get_file_as_string(path))
	return run_log if run_log.is_valid() else null


## The time of the best run kept for `level_id`, or 0.
static func best_ticks(level_id: String) -> int:
	var kept: Variant = GhostStore.read_index().get(level_id)
	if typeof(kept) != TYPE_DICTIONARY:
		return 0
	return int((kept as Dictionary).get("ticks", 0))


static func read_index() -> Dictionary:
	var path := root.path_join(INDEX)
	if not FileAccess.file_exists(path):
		return { }
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	return parsed if typeof(parsed) == TYPE_DICTIONARY else { }


static func path_for(level_id: String) -> String:
	return root.path_join("%s.ndjson" % level_id.validate_filename())


## What a run must match to be raced: the sim version, tuning and level it was recorded with.
static func build_of(run_log: RunLog) -> String:
	var header := run_log.header
	var parts := []
	for key: String in ["sim_version", "tuning_hash", "level_hash"]:
		parts.append(header.get(key, ""))
	return "%s/%s/%s" % parts
