extends GutTest
## An adventure run follows the doors taken and adds up times and XP.


func test_a_run_follows_the_doors_to_the_end() -> void:
	var run := AdventureRun.new(_graph())
	assert_eq(run.level, "a")
	assert_eq(run.level_name(), "Ay")
	var first := run.clear(1, 300)
	assert_eq(first.xp, 200)
	assert_eq(run.level, "b")
	assert_false(run.is_over())
	run.clear(1, 7)
	assert_true(run.is_over())
	assert_eq(run.cleared.size(), 2)
	assert_eq(run.total_ticks, 307)
	assert_eq(run.total_xp, 200 + 20010)


func test_a_door_that_leads_nowhere_clears_nothing() -> void:
	var run := AdventureRun.new(_graph())
	assert_null(run.clear(2, 300))
	assert_null(run.clear(3, 300))
	assert_eq(run.level, "a")
	assert_eq(run.total_ticks, 0)


func test_the_real_graph_starts_at_dawn() -> void:
	var run := AdventureRun.new(LevelGraph.read())
	assert_eq(run.level_name(), "Dawn")


func _graph() -> LevelGraph:
	var a := { "name": "Ay", "exits": ["b", null], "difficulty": 1, "base_xp": 100 }
	a["target_ticks"] = 600
	a["in_adventure"] = true
	var b := { "name": "Bee", "exits": ["end"], "difficulty": 1.5, "base_xp": 115 }
	b["target_ticks"] = 812
	b["in_adventure"] = true
	var graph := LevelGraph.new()
	graph.fill({ "format": 1, "start": "a", "levels": { "a": a, "b": b } })
	assert_true(graph.is_valid(), str(graph.errors))
	return graph
