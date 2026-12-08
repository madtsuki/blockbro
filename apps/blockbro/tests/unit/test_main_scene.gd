extends GutTest
## The entry scene loads headless and shows the version.


func test_main_scene_shows_version() -> void:
	var scene: PackedScene = load("res://src/main.tscn")
	var main: Control = scene.instantiate()
	add_child_autofree(main)
	var label: Label = main.get_node("%VersionLabel")
	var version := str(ProjectSettings.get_setting("application/config/version"))
	assert_string_contains(label.text, "BlockBro")
	assert_string_contains(label.text, version)
