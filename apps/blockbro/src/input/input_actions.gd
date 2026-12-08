class_name InputActions
## The Input Map: every action the game reads, with its default keyboard and gamepad bindings
## (docs/GDD.md §6). The actions are made at start-up rather than stored in project.godot, so the
## defaults live in one readable place and saved remaps (BindingsFile) go on top of them.

const MOVE_LEFT := &"move_left"
const MOVE_RIGHT := &"move_right"
const MOVE_UP := &"move_up"
const MOVE_DOWN := &"move_down"
const JUMP := &"jump"
const ACT := &"act"
const RESTART := &"restart"
const PAUSE := &"pause"
const REPORT := &"report"
const DEBUG := &"debug_overlay"
## How far a stick must lean before it counts.
const DEADZONE := 0.4


## Each action with its default events, in the order the options screen lists them.
static func defaults() -> Dictionary:
	return {
		MOVE_LEFT: [
			_key(KEY_LEFT),
			_key(KEY_A),
			_button(JOY_BUTTON_DPAD_LEFT),
			_stick(JOY_AXIS_LEFT_X, -1.0),
		],
		MOVE_RIGHT: [
			_key(KEY_RIGHT),
			_key(KEY_D),
			_button(JOY_BUTTON_DPAD_RIGHT),
			_stick(JOY_AXIS_LEFT_X, 1.0),
		],
		MOVE_UP: [_key(KEY_UP), _button(JOY_BUTTON_DPAD_UP), _stick(JOY_AXIS_LEFT_Y, -1.0)],
		MOVE_DOWN: [
			_key(KEY_DOWN),
			_key(KEY_S),
			_button(JOY_BUTTON_DPAD_DOWN),
			_stick(JOY_AXIS_LEFT_Y, 1.0),
		],
		JUMP: [_key(KEY_SPACE), _key(KEY_W), _button(JOY_BUTTON_A)],
		ACT: [_key(KEY_E), _key(KEY_J), _button(JOY_BUTTON_X)],
		RESTART: [_key(KEY_R), _button(JOY_BUTTON_Y)],
		PAUSE: [_key(KEY_ESCAPE), _button(JOY_BUTTON_START)],
		REPORT: [_key(KEY_F8)],
		DEBUG: [_key(KEY_F1)],
	}


## Makes every action, bound to `bindings[action]` where given and to its defaults otherwise.
static func install(bindings: Dictionary = { }) -> void:
	var all := defaults()
	for action: StringName in all:
		if not InputMap.has_action(action):
			InputMap.add_action(action, DEADZONE)
		InputMap.action_erase_events(action)
		var events: Array = bindings.get(action, all[action])
		for event: InputEvent in events:
			InputMap.action_add_event(action, event)


static func _key(code: Key) -> InputEventKey:
	var event := InputEventKey.new()
	event.physical_keycode = code
	return event


static func _button(button: JoyButton) -> InputEventJoypadButton:
	var event := InputEventJoypadButton.new()
	event.button_index = button
	return event


static func _stick(axis: JoyAxis, direction: float) -> InputEventJoypadMotion:
	var event := InputEventJoypadMotion.new()
	event.axis = axis
	event.axis_value = direction
	return event
