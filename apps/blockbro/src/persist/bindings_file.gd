class_name BindingsFile
## Remapped controls, kept on the device (docs/GDD.md §9b) and never in a run log. Only actions
## that were remapped are saved; the rest keep InputActions' defaults.

const DEFAULT_PATH := "user://bindings.cfg"
const SECTION := "bindings"


## Writes `bindings` (action name to a list of InputEvents).
static func save(bindings: Dictionary, path: String = DEFAULT_PATH) -> Error:
	var file := ConfigFile.new()
	for action: Variant in bindings:
		var events: Array[Dictionary] = []
		for event: InputEvent in bindings[action]:
			var values := to_dict(event)
			if not values.is_empty():
				events.append(values)
		file.set_value(SECTION, str(action), events)
	return file.save(path)


## The saved bindings, keeping only known actions and events it can read. Empty when there is no
## file.
static func read(path: String = DEFAULT_PATH) -> Dictionary:
	var bindings := { }
	var file := ConfigFile.new()
	if file.load(path) != OK or not file.has_section(SECTION):
		return bindings
	var known := InputActions.defaults()
	for key: String in file.get_section_keys(SECTION):
		var action := StringName(key)
		var saved: Variant = file.get_value(SECTION, key)
		if not known.has(action) or typeof(saved) != TYPE_ARRAY:
			continue
		var events: Array[InputEvent] = []
		for values: Variant in saved:
			if typeof(values) == TYPE_DICTIONARY:
				var event := from_dict(values)
				if event != null:
					events.append(event)
		bindings[action] = events
	return bindings


## A key, gamepad button or stick direction as plain values; empty for other events.
static func to_dict(event: InputEvent) -> Dictionary:
	if event is InputEventKey:
		return { "key": (event as InputEventKey).physical_keycode }
	if event is InputEventJoypadButton:
		return { "button": (event as InputEventJoypadButton).button_index }
	if event is InputEventJoypadMotion:
		var motion := event as InputEventJoypadMotion
		return { "axis": motion.axis, "direction": signf(motion.axis_value) }
	return { }


## The event `to_dict` wrote, or null.
static func from_dict(values: Dictionary) -> InputEvent:
	if typeof(values.get("key")) == TYPE_INT:
		var key := InputEventKey.new()
		key.physical_keycode = values["key"]
		return key
	if typeof(values.get("button")) == TYPE_INT:
		var button := InputEventJoypadButton.new()
		button.button_index = values["button"]
		return button
	if typeof(values.get("axis")) == TYPE_INT:
		var motion := InputEventJoypadMotion.new()
		motion.axis = values["axis"]
		motion.axis_value = signf(float(values.get("direction", 1.0)))
		return motion
	return null
