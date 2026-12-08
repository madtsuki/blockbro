class_name OptionsScreen
extends Control
## Options kept on this device (GDD §9b): volumes, text size, reduced motion, screen shake and the
## controls. Changes apply at once; settings are saved when leaving, controls when changed. Opened
## from the main menu, or over the pause menu as an overlay.

signal back_pressed

const PRESS_PROMPT := "Press a key or button (Esc to cancel)"
const SLIDER_WIDTH := 280

## Setting field to its slider: master_volume, music_volume, effects_volume, shake.
var sliders: Dictionary[String, HSlider] = { }
var text_size_button := OptionButton.new()
var reduced_motion_button := CheckButton.new()
var ghost_button := CheckButton.new()
## Action to the button showing (and changing) its controls.
var control_buttons: Dictionary[StringName, Button] = { }
var reset_button: Button
var tips_button: Button
var back_button: Button
## Tests point this at their own file.
var bindings_path := BindingsFile.DEFAULT_PATH
## The action waiting for a press, or &"".
var waiting := &""

var _bindings: Dictionary = { }


func _init(overlay: bool = false) -> void:
	name = "OptionsScreen"
	if overlay:
		theme = Brand.theme()
		set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		var dim := ColorRect.new()
		dim.color = Brand.colour("color.background")
		dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(dim)
	else:
		UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("Options"))
	var tabs := TabContainer.new()
	tabs.custom_minimum_size = Vector2(640, 360)
	column.add_child(tabs)
	tabs.add_child(_sound_tab())
	tabs.add_child(_display_tab())
	tabs.add_child(_controls_tab())
	back_button = UiKit.button("Back", leave)
	column.add_child(back_button)


func _ready() -> void:
	_bindings = BindingsFile.read(bindings_path)
	_show_controls()
	back_button.grab_focus()


func _input(event: InputEvent) -> void:
	if waiting.is_empty():
		return
	var key := event as InputEventKey
	var cancel := key != null and key.pressed and key.physical_keycode == KEY_ESCAPE
	if cancel and waiting != InputActions.PAUSE:
		get_viewport().set_input_as_handled()
		waiting = &""
		_show_controls()
	elif Remap.can_bind(event):
		get_viewport().set_input_as_handled()
		bind(event)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(InputActions.PAUSE) and not event.is_echo():
		get_viewport().set_input_as_handled()
		leave()


## Waits for the next key or button press to bind to `action`.
func start_rebind(action: StringName) -> void:
	waiting = action
	_show_controls()
	control_buttons[action].text = PRESS_PROMPT


## Binds `event` to the action waiting for a press, and saves the controls.
func bind(event: InputEvent) -> void:
	if waiting.is_empty():
		return
	_bindings = Remap.rebind(_bindings, waiting, event)
	waiting = &""
	_save_controls()


## Puts every control back to its default.
func reset_controls() -> void:
	waiting = &""
	_bindings = { }
	_save_controls()


## Forgets the verbs learnt, so every tip shows again.
func show_tips_again() -> void:
	Settings.tips_seen = PackedStringArray()
	tips_button.disabled = true


## Saves the settings and goes back.
func leave() -> void:
	waiting = &""
	Settings.save()
	back_pressed.emit()


func _sound_tab() -> Control:
	var grid := _grid("Sound")
	_add_slider(grid, "Master volume", "master_volume")
	_add_slider(grid, "Music", "music_volume")
	_add_slider(grid, "Effects", "effects_volume")
	return grid


func _display_tab() -> Control:
	var grid := _grid("Display")
	grid.add_child(_row_label("Text size"))
	for percent: int in DeviceSettings.TEXT_SIZES:
		text_size_button.add_item("%d%%" % percent)
	text_size_button.select(maxi(0, DeviceSettings.TEXT_SIZES.find(Settings.text_size)))
	text_size_button.item_selected.connect(_choose_text_size)
	grid.add_child(text_size_button)
	grid.add_child(_row_label("Reduced motion"))
	reduced_motion_button.button_pressed = Settings.reduced_motion
	reduced_motion_button.toggled.connect(_set_reduced_motion)
	grid.add_child(reduced_motion_button)
	_add_slider(grid, "Screen shake", "shake")
	grid.add_child(_row_label("Ghost of your best run"))
	ghost_button.button_pressed = Settings.ghost
	ghost_button.toggled.connect(_set_ghost)
	grid.add_child(ghost_button)
	return grid


func _controls_tab() -> Control:
	var scroll := ScrollContainer.new()
	scroll.name = "Controls"
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var column := VBoxContainer.new()
	column.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(column)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", Brand.number("space.6"))
	column.add_child(grid)
	for action: StringName in Remap.NAMES:
		grid.add_child(_row_label(str(Remap.NAMES[action])))
		var change := UiKit.button("", start_rebind.bind(action))
		change.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		grid.add_child(change)
		control_buttons[action] = change
	reset_button = UiKit.button("Reset controls", reset_controls)
	column.add_child(reset_button)
	tips_button = UiKit.button("Show tips again", show_tips_again)
	tips_button.disabled = Settings.tips_seen.is_empty()
	column.add_child(tips_button)
	return scroll


func _grid(title: String) -> GridContainer:
	var grid := GridContainer.new()
	grid.name = title
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", Brand.number("space.6"))
	grid.add_theme_constant_override("v_separation", Brand.number("space.4"))
	return grid


func _row_label(text: String) -> Label:
	var line := Label.new()
	line.text = text
	return line


func _add_slider(grid: GridContainer, text: String, field: String) -> void:
	grid.add_child(_row_label(text))
	var slider := HSlider.new()
	slider.min_value = 0
	slider.max_value = 100
	slider.step = 5
	slider.value = int(Settings.get(field))
	slider.custom_minimum_size.x = SLIDER_WIDTH
	slider.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	slider.value_changed.connect(_set_number.bind(field))
	grid.add_child(slider)
	sliders[field] = slider


func _set_number(value: float, field: String) -> void:
	Settings.set(field, roundi(value))
	Settings.apply()


func _choose_text_size(index: int) -> void:
	Settings.text_size = DeviceSettings.TEXT_SIZES[index]
	Settings.apply()


func _set_reduced_motion(on: bool) -> void:
	Settings.reduced_motion = on


func _set_ghost(on: bool) -> void:
	Settings.ghost = on


func _save_controls() -> void:
	InputActions.install(_bindings)
	var error := BindingsFile.save(_bindings, bindings_path)
	if error != OK:
		push_warning("could not save %s: %s" % [bindings_path, error_string(error)])
	_show_controls()


func _show_controls() -> void:
	for action: StringName in control_buttons:
		control_buttons[action].text = Remap.describe(Remap.events_of(_bindings, action))
