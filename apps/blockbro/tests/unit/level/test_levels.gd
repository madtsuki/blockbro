extends GutTest
## The converted levels (levels/<id>.json) and the door graph (data/levels.json) agree: every level
## in the graph has a file, every door leads somewhere, The End is reachable from Dawn, and the
## player lands from every spawn. Reaching each door is checked by the solution replays of
## docs/MIGRATION.md phase 3.

## Level files that are not in the adventure: test and practice rooms.
const ROOMS := ["playground", "sandbox"]
## Known gaps in the Unity graph, fixed or cut in docs/MIGRATION.md 3.7 (decision D5): no door leads
## to Vortex, and only Vortex leads to Shadowvault.
const UNREACHED := ["shadowvault", "vortex"]
const DEAD_DOORS := { "nexus": [3] }
## Ticks the player gets to land from its spawn.
const LANDING_TICKS := 120

var _graph: LevelGraph


func before_all() -> void:
	_graph = LevelGraph.read()


func test_the_graph_reads() -> void:
	assert_true(_graph.is_valid(), str(_graph.errors))
	assert_eq(_graph.start, "dawn")
	assert_eq(_graph.info("crystaline").difficulty, 350, "difficulty in hundredths")
	assert_null(_graph.info("nowhere"))


func test_a_broken_graph_says_why() -> void:
	var graph := LevelGraph.read("res://data/no_such_graph.json")
	assert_false(graph.is_valid())
	assert_string_contains(graph.errors[0], "no level graph")


func test_levels_and_graph_match() -> void:
	for id: String in _graph.levels:
		assert_true(LevelLibrary.has_level(id), "no file for %s" % id)
	for id: String in LevelLibrary.ids():
		if not ROOMS.has(id):
			assert_true(_graph.has_level(id), "%s is not in data/levels.json" % id)


func test_every_door_leads_somewhere() -> void:
	for id: String in _graph.levels:
		var info := _graph.info(id)
		if not info.in_adventure:
			continue
		var world := LevelLibrary.load_world(id)
		assert_true(world.is_valid(), str(world.errors))
		assert_gt(world.doors.size(), 0, "%s has no doors" % id)
		var dead: Array = DEAD_DOORS.get(id, [])
		for door: SimEntity in world.doors:
			var where := "%s door %d" % [id, door.exit]
			if not dead.has(door.exit):
				assert_ne(info.next_level(door.exit), "", "%s leads nowhere" % where)


func test_the_end_is_reachable_from_dawn() -> void:
	var seen: Array[String] = [_graph.start]
	var next := 0
	while next < seen.size():
		for exit: String in _graph.info(seen[next]).exits:
			if _graph.has_level(exit) and not seen.has(exit):
				seen.append(exit)
		next += 1
	assert_has(seen, "the_end")
	var missed: Array[String] = []
	for id: String in _graph.levels:
		if _graph.info(id).in_adventure and not seen.has(id):
			missed.append(id)
	assert_eq(missed, UNREACHED)
	for id: String in _graph.levels:
		var ends := _graph.info(id).exits.has(LevelGraph.END)
		assert_eq(ends, id == "the_end", "%s leads to the end of the run" % id)


func test_the_player_lands_from_every_spawn() -> void:
	var tuning := TuningFile.read()
	for id: String in _graph.levels:
		var sim := Sim.new(LevelLibrary.load_world(id), tuning)
		var state := sim.new_state(1)
		var fell := false
		for _i: int in LANDING_TICKS:
			for event: SimEvent in sim.step(state, 0):
				fell = fell or event.type == SimEvent.PLAYER_FELL
		assert_false(fell, "%s: the player fell out of the level" % id)
		assert_true(state.player.on_ground, "%s: the player has not landed" % id)
