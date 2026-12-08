extends GutTest
## The entry scene loads headless, shows the version and plays the playground.


func test_main_scene_shows_version() -> void:
	var main := _main()
	var label: Label = main.get_node("%VersionLabel")
	var version := str(ProjectSettings.get_setting("application/config/version"))
	assert_string_contains(label.text, "BlockBro")
	assert_string_contains(label.text, version)


func test_main_scene_plays_the_playground() -> void:
	var main := _main()
	var plays: Array[Play] = []
	for child: Node in main.get_children():
		if child is Play:
			plays.append(child as Play)
	assert_eq(plays.size(), 1)
	var play := plays[0]
	assert_eq(play.level_id, "playground")
	assert_not_null(play.recorder)


func _main() -> Control:
	var scene: PackedScene = load("res://src/main.tscn")
	var main: Control = scene.instantiate()
	add_child_autofree(main)
	return main
