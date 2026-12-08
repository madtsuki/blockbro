class_name Remap
## Changing a control on the options screen: an action's keys, or its gamepad buttons, are replaced
## by the one pressed, and any other action that had it loses it, so one press never means two
## things. Bindings are what BindingsFile saves: action to a list of InputEvents.

## The actions the options screen lets players change, in the order it lists them, with their
## names.
const NAMES := {
	InputActions.MOVE_LEFT: "Move left",
	InputActions.MOVE_RIGHT: "Move right",
	InputActions.MOVE_UP: "Up",
	InputActions.MOVE_DOWN: "Down",
	InputActions.JUMP: "Jump",
	InputActions.ACT: "Act",
	InputActions.RESTART: "Restart",
	InputActions.PAUSE: "Pause",
	InputActions.REPORT: "Report a bug",
}
const PAD_BUTTONS := {
	JOY_BUTTON_A: "A",
	JOY_BUTTON_B: "B",
	JOY_BUTTON_X: "X",
	JOY_BUTTON_Y: "Y",
	JOY_BUTTON_BACK: "Back",
	JOY_BUTTON_START: "Start",
	JOY_BUTTON_LEFT_SHOULDER: "LB",
	JOY_BUTTON_RIGHT_SHOULDER: "RB",
	JOY_BUTTON_LEFT_STICK: "LS",
	JOY_BUTTON_RIGHT_STICK: "RS",
	JOY_BUTTON_DPAD_UP: "D-pad up",
	JOY_BUTTON_DPAD_DOWN: "D-pad down",
	JOY_BUTTON_DPAD_LEFT: "D-pad left",
	JOY_BUTTON_DPAD_RIGHT: "D-pad right",
}


## The events `action` has: its saved binding, or its defaults.
static func events_of(bindings: Dictionary, action: StringName) -> Array[InputEvent]:
	var events: Array[InputEvent] = []
	var source: Array = bindings.get(action, InputActions.defaults()[action])
	for event: InputEvent in source:
		events.append(event)
	return events


## A key press or a gamepad button the options screen can bind; anything else is not.
static func can_bind(event: InputEvent) -> bool:
	if event.is_echo() or not event.is_pressed():
		return false
	return event is InputEventKey or event is InputEventJoypadButton


## `bindings` with `action`'s events of the pressed device replaced by `event`. Other actions that
## had `event` lose it. Returns a new dictionary with every action in it.
static func rebind(bindings: Dictionary, action: StringName, event: InputEvent) -> Dictionary:
	var result := { }
	for name: StringName in InputActions.defaults():
		var kept: Array[InputEvent] = []
		for old: InputEvent in events_of(bindings, name):
			var same_device := _device(old) == _device(event)
			if (name == action and same_device) or _same(old, event):
				continue
			kept.append(old)
		if name == action:
			kept.push_front(_copy(event))
		result[name] = kept
	return result


## What `events` are, for a person: "Space, W · A".
static func describe(events: Array[InputEvent]) -> String:
	var keys: PackedStringArray = []
	var pad: PackedStringArray = []
	for event: InputEvent in events:
		if event is InputEventKey:
			keys.append(OS.get_keycode_string((event as InputEventKey).physical_keycode))
		elif event is InputEventJoypadButton:
			var button := (event as InputEventJoypadButton).button_index
			pad.append(PAD_BUTTONS.get(button, "Button %d" % button))
	var parts: PackedStringArray = []
	if not keys.is_empty():
		parts.append(", ".join(keys))
	if not pad.is_empty():
		parts.append(", ".join(pad))
	return " · ".join(parts) if not parts.is_empty() else "None"


static func _device(event: InputEvent) -> String:
	if event is InputEventKey:
		return "key"
	if event is InputEventJoypadButton or event is InputEventJoypadMotion:
		return "pad"
	return "other"


static func _same(a: InputEvent, b: InputEvent) -> bool:
	if a is InputEventKey and b is InputEventKey:
		return (a as InputEventKey).physical_keycode == (b as InputEventKey).physical_keycode
	if a is InputEventJoypadButton and b is InputEventJoypadButton:
		var first := (a as InputEventJoypadButton).button_index
		return first == (b as InputEventJoypadButton).button_index
	return false


## A bare copy: only the key or button, so a binding does not carry the press's modifiers.
static func _copy(event: InputEvent) -> InputEvent:
	if event is InputEventKey:
		var key := InputEventKey.new()
		key.physical_keycode = (event as InputEventKey).physical_keycode
		if key.physical_keycode == KEY_NONE:
			key.physical_keycode = (event as InputEventKey).keycode
		return key
	var button := InputEventJoypadButton.new()
	button.button_index = (event as InputEventJoypadButton).button_index
	return button
