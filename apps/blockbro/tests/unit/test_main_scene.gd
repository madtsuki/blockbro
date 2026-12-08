extends GutTest
## The entry scene loads headless, shows the version and opens the main menu.


func after_each() -> void:
	Game.close()


func test_main_scene_shows_version() -> void:
	var main := _main()
	var label: Label = main.get_node("%VersionLabel")
	var version := str(ProjectSettings.get_setting("application/config/version"))
	assert_string_contains(label.text, "BlockBro")
	assert_string_contains(label.text, version)


func test_main_scene_opens_the_main_menu() -> void:
	var main := _main()
	assert_true(Game.screen is MainMenu, str(Game.screen))
	assert_eq(main.mouse_filter, Control.MOUSE_FILTER_IGNORE, "clicks reach the menu under it")


func _main() -> Control:
	var scene: PackedScene = load("res://src/main.tscn")
	var main: Control = scene.instantiate()
	add_child_autofree(main)
	return main
