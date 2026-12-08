extends GutTest
## Every run log under tests/replays/ replays to the hashes it recorded (AGENTS.md §6). Solution
## replays arrive with the levels in phase 3; regression logs come from bug reports.

const REPLAY_DIR := "res://tests/replays"


func test_every_replay_matches_its_log() -> void:
	var paths := _logs(REPLAY_DIR)
	if paths.is_empty():
		pending("no replays yet")
		return
	var tuning := TuningFile.read()
	for path: String in paths:
		var run_log := RunLogFile.read(path)
		assert_true(run_log.is_valid(), "%s: %s" % [path, run_log.errors])
		var world := LevelLibrary.load_world(run_log.level_id())
		assert_true(world.is_valid(), "%s: %s" % [path, world.errors])
		if not run_log.is_valid() or not world.is_valid():
			continue
		var replay := RunReplay.run(run_log, Sim.new(world, tuning))
		assert_true(replay.ok(), "%s: %s" % [path, replay.mismatches])


func _logs(folder: String) -> PackedStringArray:
	var paths: PackedStringArray = []
	if not DirAccess.dir_exists_absolute(folder):
		return paths
	for file: String in DirAccess.get_files_at(folder):
		if file.ends_with(".ndjson"):
			paths.append("%s/%s" % [folder, file])
	for sub: String in DirAccess.get_directories_at(folder):
		paths.append_array(_logs("%s/%s" % [folder, sub]))
	return paths
