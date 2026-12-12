extends GutTest
## The `Game` autoload moves between screens: menu, characters, an adventure run level by level,
## pause, and the results. Runs use a two-room graph (the playground, then the sandbox) so they end
## quickly; settings and the queue of runs to send go to test files. Api is offline in tests (no
## `blockbro/api/base_url`), so cleared levels stay in the queue.

const TEST_SETTINGS := "user://test_settings.cfg"
const TEST_QUEUE := "user://test_game_queue.json"
const TEST_GHOSTS := "user://test_game_ghosts"
const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const FakeSteam := preload("res://tests/helpers/fake_steam.gd")

var _saved_path := ""
var _saved_character := ""
var _saved_xp := 0
var _saved_queue: RunQueue
var _saved_tips: PackedStringArray = []
var _saved_ghost := true
var _saved_ghosts := ""
var _saved_achievements := PackedStringArray()
var _saved_cleared := PackedStringArray()


func before_each() -> void:
	_saved_path = Settings.path
	_saved_character = Settings.character
	_saved_xp = Settings.xp
	Settings.path = TEST_SETTINGS
	Settings.character = Characters.DEFAULT
	Settings.xp = 0
	_saved_tips = Settings.tips_seen
	Settings.tips_seen = PackedStringArray()
	_saved_queue = Api.queue
	Api.queue = RunQueue.new(TEST_QUEUE)
	_saved_ghost = Settings.ghost
	Settings.ghost = true
	_saved_ghosts = GhostStore.root
	GhostStore.root = TEST_GHOSTS
	_saved_achievements = Settings.achievements
	_saved_cleared = Settings.levels_cleared
	Settings.achievements = PackedStringArray()
	Settings.levels_cleared = PackedStringArray()
	Game.achievements = null
	Game.graph = _rooms()


func after_each() -> void:
	Game.close()
	Game.graph = null
	Settings.path = _saved_path
	Settings.character = _saved_character
	Settings.xp = _saved_xp
	Settings.tips_seen = _saved_tips
	Api.queue = _saved_queue
	Settings.ghost = _saved_ghost
	GhostStore.root = _saved_ghosts
	Fixtures.remove_folder(TEST_GHOSTS)
	Settings.achievements = _saved_achievements
	Settings.levels_cleared = _saved_cleared
	Game.achievements = null
	Steamworks.steam = null
	for path: String in [TEST_SETTINGS, TEST_QUEUE]:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func test_the_menu_starts_a_run() -> void:
	Game.open_menu()
	var menu := Game.screen as MainMenu
	assert_not_null(menu)
	menu.play_button.pressed.emit()
	assert_true(Game.screen is Play)
	assert_eq(Game.play.level_id, "playground")
	assert_false(Game.play.replay_after_clear)
	assert_not_null(Game.hud)


func test_a_run_goes_door_by_door_to_the_results() -> void:
	Game.start_adventure()
	Game.play.cleared.emit(1, 600)
	assert_eq(Game.run.level, "sandbox")
	Game.advance()
	assert_eq(Game.play.level_id, "sandbox")
	Game.play.cleared.emit(1, 300)
	Game.advance()
	var results := Game.screen as ResultsScreen
	assert_not_null(results)
	assert_null(Game.run)
	assert_null(Game.hud)
	assert_eq(Settings.xp, 100 + 200, "XP is added up and saved")
	results.finish_fill()
	assert_eq(results.xp_bar.value, 300.0)
	results.again_button.pressed.emit()
	assert_eq(Game.play.level_id, "playground")


func test_each_cleared_level_waits_for_the_server() -> void:
	Game.start_adventure()
	Game.play.cleared.emit(1, 600)
	var upload: Dictionary = Api.queue.next()["upload"]
	assert_eq(upload["level"], "playground")
	assert_eq(upload["exit"], 1)
	assert_eq(upload["ticks"], 600)
	var run_log := RunLog.from_ndjson(str(upload["log"]))
	assert_true(run_log.is_valid())
	assert_eq(run_log.result, RunLog.RESULT_CLEARED)
	Game.open_menu()
	assert_true(Api.queue.runs[0]["abandoned"], "leaving mid-run gives it up")
	assert_eq(Api.queue.pending(), 1, "the cleared level still counts")


func test_the_menu_opens_the_leaderboards_and_profile() -> void:
	Game.open_menu()
	(Game.screen as MainMenu).leaderboards_pressed.emit()
	var boards := Game.screen as LeaderboardScreen
	assert_not_null(boards)
	assert_eq(boards.board_button.item_count, 3, "the adventure and its two levels")
	boards.back_pressed.emit()
	(Game.screen as MainMenu).profile_pressed.emit()
	assert_true(Game.screen is ProfileScreen)


func test_a_first_run_shows_the_first_tip() -> void:
	Game.start_adventure()
	Game.play.tick(0)
	assert_true(Game.hud.tip_label.visible)
	assert_string_contains(Game.hud.tip_label.text, "Walk with")


func test_learnt_verbs_show_no_tips() -> void:
	Settings.tips_seen = PackedStringArray(Tips.ORDER)
	Game.start_adventure()
	Game.play.tick(0)
	assert_false(Game.hud.tip_label.visible)


func test_advancing_twice_moves_on_once() -> void:
	Game.start_adventure()
	Game.play.cleared.emit(1, 600)
	Game.advance()
	Game.advance()
	assert_eq(Game.play.level_id, "sandbox")


func test_pause_resume_and_restart() -> void:
	Game.start_adventure()
	Game.pause()
	assert_true(get_tree().paused)
	assert_not_null(Game.pause_menu)
	assert_string_contains(Game.pause_menu.version_label.text, "BlockBro")
	Game.pause_menu.restart_pressed.emit()
	assert_false(get_tree().paused)
	assert_null(Game.pause_menu)
	assert_eq(Game.play.recorder.state.tick, 0)
	Game.pause()
	Game.pause_menu.menu_pressed.emit()
	assert_false(get_tree().paused)
	assert_true(Game.screen is MainMenu)
	assert_null(Game.run)


func test_choosing_a_character_dresses_the_player() -> void:
	Game.open_characters()
	var select := Game.screen as CharacterSelect
	assert_eq(select.buttons.size(), Characters.IDS.size())
	select.chosen.emit("monkey")
	assert_eq(Settings.character, "monkey")
	assert_true(Game.screen is MainMenu)
	Game.start_adventure()
	assert_eq(Game.play.character.id, "monkey")
	assert_eq(Game.play.player_view.colour, Characters.by_id("monkey").colour)


func test_the_gallery_opens_from_the_menu_and_leads_back() -> void:
	Game.open_menu()
	(Game.screen as MainMenu).gallery_pressed.emit()
	assert_true(Game.screen is GalleryScreen)
	(Game.screen as GalleryScreen).back_pressed.emit()
	assert_true(Game.screen is MainMenu)


func test_settings_are_saved_on_the_device() -> void:
	Settings.character = "violet"
	Settings.xp = 1234
	Settings.save()
	var fresh := DeviceSettings.new()
	fresh.path = TEST_SETTINGS
	fresh.read()
	assert_eq(fresh.character, "violet")
	assert_eq(fresh.xp, 1234)
	fresh.free()


func test_a_cleared_level_becomes_its_ghost() -> void:
	Game.start_adventure()
	assert_null(Game.play.ghost, "no best run yet")
	Game.play.cleared.emit(1, 600)
	assert_eq(GhostStore.best_ticks("playground"), 600)
	Game.start_adventure()
	assert_not_null(Game.play.ghost)
	assert_eq(Game.play.ghost.label, "Your best")
	Settings.ghost = false
	Game.start_adventure()
	assert_null(Game.play.ghost_log, "the option turns it off")


func test_a_run_earns_achievements_and_sets_them_on_steam() -> void:
	var steam := FakeSteam.new()
	assert_true(Steamworks.start(steam))
	Game.start_adventure()
	var portal: Array[SimEvent] = [SimEvent.new(5, SimEvent.PORTAL_USED)]
	Game.play.stepped.emit(portal)
	Game.play.cleared.emit(1, 599)
	Game.advance()
	Game.play.cleared.emit(1, 900)
	var earned := PackedStringArray([Achievements.PORTAL, Achievements.FIRST_CLEAR])
	earned.append_array([Achievements.UNDER_TARGET, Achievements.EVERY_LEVEL, Achievements.THE_END])
	assert_eq(Settings.achievements, earned)
	assert_eq(steam.achievements, earned)
	assert_eq(Settings.levels_cleared, PackedStringArray(["playground", "sandbox"]))
	Settings.achievements = PackedStringArray()
	Settings.read()
	assert_eq(Settings.achievements, earned, "kept on the device")


func test_racing_a_board_run_is_practice() -> void:
	Game.start_adventure()
	var run_log := Game.play.recorder.snapshot()
	Game.race("playground", run_log, "Mo", 300)
	assert_null(Game.run)
	assert_true(Game.screen is Play)
	assert_true(Game.play.replay_after_clear)
	assert_not_null(Game.play.ghost)
	await wait_physics_frames(1)
	assert_eq(Game.hud.total_label.text, "vs Mo  0:05.00")
	Game.play.cleared.emit(1, 250)
	assert_eq(GhostStore.best_ticks("playground"), 250, "a practice clear can be your best")
	Game.pause()
	Game.pause_menu.menu_pressed.emit()
	assert_true(Game.screen is MainMenu)
	assert_null(Game.hud)


func test_a_board_run_that_cannot_be_fetched_says_why() -> void:
	Game.open_leaderboards()
	var boards := Game.screen as LeaderboardScreen
	await Game.race_board_run("playground", "r1", "Mo")
	assert_eq(Game.screen, boards)
	assert_eq(boards.status_label.text, "Can't reach the BlockBro server.")


func _rooms() -> LevelGraph:
	var first := { "name": "Playground", "exits": ["sandbox"], "difficulty": 1, "base_xp": 100 }
	first["target_ticks"] = 600
	first["in_adventure"] = true
	var second := { "name": "Sandbox", "exits": ["end"], "difficulty": 1, "base_xp": 100 }
	second["target_ticks"] = 600
	second["in_adventure"] = true
	var graph := LevelGraph.new()
	var levels := { "playground": first, "sandbox": second }
	graph.fill({ "format": 1, "start": "playground", "levels": levels })
	return graph
