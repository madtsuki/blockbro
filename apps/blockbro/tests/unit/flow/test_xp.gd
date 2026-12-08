extends GutTest
## XP matches the server's integers (packages/contracts `xp.test.ts` uses the same cases).


func test_the_level_table_is_the_unity_one() -> void:
	assert_eq(Xp.max_level(), 100)
	assert_eq(Xp.LEVEL_MAX_XP[0], 1500)
	assert_eq(Xp.LEVEL_MAX_XP[20], 262500)
	assert_eq(Xp.LEVEL_MAX_XP[99], 7450000)
	for i: int in range(1, Xp.LEVEL_MAX_XP.size()):
		assert_gt(Xp.LEVEL_MAX_XP[i], Xp.LEVEL_MAX_XP[i - 1])


func test_base_xp_times_difficulty_at_the_target_time() -> void:
	assert_eq(Xp.for_run(_level(100, 100, 600), 600), 100)
	assert_eq(Xp.for_run(_level(100, 300, 600), 600), 300)


func test_more_for_beating_the_target_rounded_down() -> void:
	assert_eq(Xp.for_run(_level(100, 100, 600), 300), 200)
	assert_eq(Xp.for_run(_level(100, 100, 600), 599), 100)
	assert_eq(Xp.for_run(_level(200, 350, 4033), 4000), 705, "Crystaline")


func test_never_less_than_half_the_base() -> void:
	assert_eq(Xp.for_run(_level(100, 100, 600), 1200), 50)
	assert_eq(Xp.for_run(_level(100, 100, 600), 432_000), 50)
	assert_eq(Xp.for_run(_level(100, 100, 600), 601), 99)


func test_exact_integers() -> void:
	assert_eq(Xp.for_run(_level(115, 150, 812), 7), 20010, "Vortex")


func test_player_levels() -> void:
	assert_eq(Xp.level_for(0), 1)
	assert_eq(Xp.level_for(1500), 1)
	assert_eq(Xp.level_for(1501), 2)
	assert_eq(Xp.level_for(99_999_999), 100)
	assert_eq(Xp.level_start(1), 0)
	assert_eq(Xp.level_start(2), 1501)
	assert_eq(Xp.level_end(2), 4000)


func _level(base_xp: int, difficulty: int, target_ticks: int) -> LevelInfo:
	var level := LevelInfo.new()
	level.base_xp = base_xp
	level.difficulty = difficulty
	level.target_ticks = target_ticks
	return level
