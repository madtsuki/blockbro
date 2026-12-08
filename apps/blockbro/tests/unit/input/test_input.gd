extends GutTest
## Every control reaches the sim as a mask bit through the Input Map; remaps are saved on the device
## and read back; touch buttons press the same actions (docs/GDD.md §6).

const BINDINGS_PATH := "user://test_bindings.cfg"


func before_each() -> void:
	InputActions.install()


func after_each() -> void:
	for action: StringName in PlayInput.ACTIONS.values():
		Input.action_release(action)
	DirAccess.remove_absolute(ProjectSettings.globalize_path(BINDINGS_PATH))
	InputActions.install()


func test_every_action_is_made_with_defaults() -> void:
	var defaults := InputActions.defaults()
	for action: StringName in defaults:
		assert_true(InputMap.has_action(action), str(action))
		var events := InputMap.action_get_events(action)
		var expected: Array = defaults[action]
		assert_eq(events.size(), expected.size(), str(action))


func test_each_action_holds_its_mask_bit() -> void:
	for bit: int in PlayInput.ACTIONS:
		var action: StringName = PlayInput.ACTIONS[bit]
		Input.action_press(action)
		assert_eq(PlayInput.mask(), bit, str(action))
		Input.action_release(action)
	assert_eq(PlayInput.mask(), 0)


func test_the_keyboard_defaults_follow_the_design() -> void:
	assert_true(_has_key(InputActions.JUMP, KEY_SPACE))
	assert_true(_has_key(InputActions.JUMP, KEY_W))
	assert_true(_has_key(InputActions.ACT, KEY_E))
	assert_true(_has_key(InputActions.MOVE_LEFT, KEY_A))
	assert_true(_has_key(InputActions.RESTART, KEY_R))
	assert_true(_has_key(InputActions.DEBUG, KEY_F1))


func test_saved_remaps_are_read_back_and_installed() -> void:
	var key := InputEventKey.new()
	key.physical_keycode = KEY_Z
	var button := InputEventJoypadButton.new()
	button.button_index = JOY_BUTTON_B
	var jump: Array[InputEvent] = [key, button]
	assert_eq(BindingsFile.save({ InputActions.JUMP: jump }, BINDINGS_PATH), OK)
	var bindings := BindingsFile.read(BINDINGS_PATH)
	assert_eq(bindings.size(), 1)
	InputActions.install(bindings)
	assert_true(_has_key(InputActions.JUMP, KEY_Z))
	assert_false(_has_key(InputActions.JUMP, KEY_SPACE), "replaced, not added")
	assert_true(_has_key(InputActions.ACT, KEY_E), "other actions keep their defaults")


func test_unknown_saved_entries_are_skipped() -> void:
	var file := ConfigFile.new()
	file.set_value(BindingsFile.SECTION, "fly", [{ "key": KEY_F }])
	file.set_value(BindingsFile.SECTION, "act", [{ "key": KEY_F }, { "mouse": 1 }, "junk"])
	file.save(BINDINGS_PATH)
	var bindings := BindingsFile.read(BINDINGS_PATH)
	assert_false(bindings.has(&"fly"))
	var act: Array = bindings.get(InputActions.ACT, [])
	assert_eq(act.size(), 1)


func test_no_file_means_no_remaps() -> void:
	assert_eq(BindingsFile.read("user://missing_bindings.cfg").size(), 0)


func test_stick_directions_survive_a_round_trip() -> void:
	var motion := InputEventJoypadMotion.new()
	motion.axis = JOY_AXIS_LEFT_X
	motion.axis_value = -1.0
	var back := BindingsFile.from_dict(BindingsFile.to_dict(motion)) as InputEventJoypadMotion
	assert_not_null(back)
	assert_eq(back.axis, JOY_AXIS_LEFT_X)
	assert_eq(back.axis_value, -1.0)


func test_touch_buttons_press_the_play_actions() -> void:
	var touch := TouchControls.new()
	add_child_autofree(touch)
	var actions: Array[StringName] = []
	for action: StringName in touch.buttons:
		var button: TouchScreenButton = touch.buttons[action]
		assert_eq(button.action, action)
		actions.append(action)
	assert_eq(actions.size(), 4)
	assert_has(actions, InputActions.JUMP)
	assert_has(actions, InputActions.ACT)


func _has_key(action: StringName, code: Key) -> bool:
	for event: InputEvent in InputMap.action_get_events(action):
		var key := event as InputEventKey
		if key != null and key.physical_keycode == code:
			return true
	return false
