extends GutTest
## The `Game` autoload moves between screens: menu, characters, an adventure run level by level,
## pause, and the results. Runs use a two-room graph (the playground, then the sandbox) so they end
## quickly; settings go to a test file.

const TEST_SETTINGS := "user://test_settings.cfg"

var _saved_path := ""
var _saved_character := ""
var _saved_xp := 0


func before_each() -> void:
	_saved_path = Settings.path
	_saved_character = Settings.character
	_saved_xp = Settings.xp
	Settings.path = TEST_SETTINGS
	Settings.character = Characters.DEFAULT
	Settings.xp = 0
	Game.graph = _rooms()


func after_each() -> void:
	Game.close()
	Game.graph = null
	Settings.path = _saved_path
	Settings.character = _saved_character
	Settings.xp = _saved_xp
	DirAccess.remove_absolute(ProjectSettings.globalize_path(TEST_SETTINGS))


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
