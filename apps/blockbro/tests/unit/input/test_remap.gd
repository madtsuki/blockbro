extends GutTest
## Changing a control replaces that device's events for the action and takes the press away from any
## other action.


func after_each() -> void:
	InputActions.install()


func test_a_new_key_replaces_the_keys_and_keeps_the_pad() -> void:
	var bindings := Remap.rebind({ }, InputActions.JUMP, _key(KEY_K))
	var jump := Remap.events_of(bindings, InputActions.JUMP)
	assert_eq(Remap.describe(jump), "K · A")


func test_a_press_moves_from_its_old_action() -> void:
	var bindings := Remap.rebind({ }, InputActions.ACT, _key(KEY_SPACE))
	assert_eq(Remap.describe(Remap.events_of(bindings, InputActions.ACT)), "Space · X")
	assert_eq(Remap.describe(Remap.events_of(bindings, InputActions.JUMP)), "W · A")


func test_a_pad_button_replaces_the_buttons_and_keeps_the_keys() -> void:
	var button := InputEventJoypadButton.new()
	button.button_index = JOY_BUTTON_B
	button.pressed = true
	var bindings := Remap.rebind({ }, InputActions.ACT, button)
	assert_eq(Remap.describe(Remap.events_of(bindings, InputActions.ACT)), "E, J · B")


func test_only_presses_of_keys_and_buttons_bind() -> void:
	assert_true(Remap.can_bind(_key(KEY_K)))
	var release := _key(KEY_K)
	release.pressed = false
	assert_false(Remap.can_bind(release))
	var click := InputEventMouseButton.new()
	click.pressed = true
	assert_false(Remap.can_bind(click))


func test_remapped_controls_survive_a_save() -> void:
	var path := "user://test_bindings.cfg"
	var bindings := Remap.rebind({ }, InputActions.JUMP, _key(KEY_K))
	assert_eq(BindingsFile.save(bindings, path), OK)
	var read := BindingsFile.read(path)
	assert_eq(Remap.describe(Remap.events_of(read, InputActions.JUMP)), "K · A")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func _key(code: Key) -> InputEventKey:
	var event := InputEventKey.new()
	event.physical_keycode = code
	event.pressed = true
	return event
