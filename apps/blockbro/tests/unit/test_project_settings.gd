extends GutTest
## Pins the project settings that are standards (docs/standards/GODOT.md). Changing one of these
## needs a decision in the pull request, not just an edit to the test.


func test_name() -> void:
	assert_eq(ProjectSettings.get_setting("application/config/name"), "BlockBro")


func test_compatibility_renderer_everywhere() -> void:
	assert_eq(
		ProjectSettings.get_setting("rendering/renderer/rendering_method"),
		"gl_compatibility",
	)
	assert_eq(
		ProjectSettings.get_setting("rendering/renderer/rendering_method.mobile"),
		"gl_compatibility",
	)


func test_sixty_physics_ticks() -> void:
	assert_eq(ProjectSettings.get_setting("physics/common/physics_ticks_per_second"), 60)


func test_physics_interpolation_on() -> void:
	assert_true(ProjectSettings.get_setting("physics/common/physics_interpolation"))


func test_untyped_declarations_are_errors() -> void:
	assert_eq(ProjectSettings.get_setting("debug/gdscript/warnings/untyped_declaration"), 2)


func test_pixel_art_filtering() -> void:
	assert_eq(
		ProjectSettings.get_setting("rendering/textures/canvas_textures/default_texture_filter"),
		0,
	)
