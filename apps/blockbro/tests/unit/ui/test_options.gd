extends GutTest
## The options screen changes the device settings and the controls, and the settings reach the
## audio buses, the UI Theme and the screen shake.

const TEST_SETTINGS := "user://test_options_settings.cfg"
const TEST_BINDINGS := "user://test_options_bindings.cfg"

var _saved: Dictionary = { }
var _screen: OptionsScreen


func before_each() -> void:
	var fields := ["path", "master_volume", "music_volume", "shake", "reduced_motion", "ghost"]
	for field: String in fields:
		_saved[field] = Settings.get(field)
	_saved["text_size"] = Settings.text_size
	_saved["tips_seen"] = Settings.tips_seen
	Settings.path = TEST_SETTINGS
	Settings.tips_seen = PackedStringArray([Tips.MOVE])
	_screen = OptionsScreen.new()
	_screen.bindings_path = TEST_BINDINGS
	add_child_autofree(_screen)


func after_each() -> void:
	for field: String in _saved:
		Settings.set(field, _saved[field])
	Settings.apply()
	InputActions.install()
	for path: String in [TEST_SETTINGS, TEST_BINDINGS]:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func test_volume_sliders_reach_the_buses() -> void:
	_screen.sliders["music_volume"].value = 0
	assert_eq(Settings.music_volume, 0)
	assert_true(AudioServer.is_bus_mute(AudioServer.get_bus_index(&"Music")))
	_screen.sliders["music_volume"].value = 50
	assert_false(AudioServer.is_bus_mute(AudioServer.get_bus_index(&"Music")))
	var db := AudioServer.get_bus_volume_db(AudioServer.get_bus_index(&"Music"))
	assert_almost_eq(db, linear_to_db(0.5), 0.01)


func test_text_size_scales_the_theme() -> void:
	var body := Brand.number(Brand.BODY_SIZE)
	_screen.text_size_button.item_selected.emit(2)
	assert_eq(Settings.text_size, 150)
	assert_eq(Brand.theme().default_font_size, body * 3 / 2)
	_screen.text_size_button.item_selected.emit(0)
	assert_eq(Brand.theme().default_font_size, body)


func test_reduced_motion_stops_the_shake() -> void:
	Settings.shake = 100
	assert_eq(Settings.shake_for(4.0), 4.0)
	_screen.reduced_motion_button.toggled.emit(true)
	assert_eq(Settings.shake_for(4.0), 0.0)
	Settings.reduced_motion = false
	_screen.sliders["shake"].value = 50
	assert_eq(Settings.shake_for(4.0), 2.0)


func test_changing_a_control() -> void:
	_screen.start_rebind(InputActions.JUMP)
	assert_eq(_screen.control_buttons[InputActions.JUMP].text, OptionsScreen.PRESS_PROMPT)
	var key := InputEventKey.new()
	key.physical_keycode = KEY_K
	key.pressed = true
	_screen.bind(key)
	assert_eq(_screen.waiting, &"")
	assert_eq(_screen.control_buttons[InputActions.JUMP].text, "K · A")
	assert_true(InputMap.action_has_event(InputActions.JUMP, key))
	assert_eq(Remap.describe(Remap.events_of(BindingsFile.read(TEST_BINDINGS), &"jump")), "K · A")
	_screen.reset_controls()
	assert_eq(_screen.control_buttons[InputActions.JUMP].text, "Space, W · A")


func test_leaving_saves_the_settings() -> void:
	watch_signals(_screen)
	_screen.sliders["effects_volume"].value = 35
	_screen.leave()
	assert_signal_emitted(_screen, "back_pressed")
	var fresh := DeviceSettings.new()
	fresh.path = TEST_SETTINGS
	fresh.read()
	assert_eq(fresh.effects_volume, 35)
	fresh.free()


func test_every_key_number_has_a_shape() -> void:
	var seen: Array[PackedVector2Array] = []
	for number: int in range(1, SimConst.MAX_KEY + 1):
		var points := KeyMark.shape(number, 8.0)
		assert_gte(points.size(), 3, "key %d" % number)
		assert_does_not_have(seen, points, "key %d has its own shape" % number)
		seen.append(points)


func test_tips_can_show_again() -> void:
	assert_false(_screen.tips_button.disabled)
	_screen.tips_button.pressed.emit()
	assert_true(Settings.tips_seen.is_empty())
	assert_true(_screen.tips_button.disabled)


func test_the_ghost_can_be_turned_off() -> void:
	Settings.ghost = true
	var options := OptionsScreen.new()
	add_child_autofree(options)
	assert_true(options.ghost_button.button_pressed)
	options.ghost_button.toggled.emit(false)
	assert_false(Settings.ghost)
