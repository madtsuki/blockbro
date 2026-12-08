class_name TuningFile
## Reads data/tuning.json into a Tuning. File access and JSON parsing live here, outside src/sim/,
## because the sim reads no files (.agents/rules/sim.md).

const DEFAULT_PATH := "res://data/tuning.json"


## Reads a tuning file. Check `is_valid()` on the result; its `errors` say what is wrong.
static func read(path: String = DEFAULT_PATH) -> Tuning:
	if not FileAccess.file_exists(path):
		return _failed("%s not found" % path)
	return parse(FileAccess.get_file_as_string(path))


## Parses tuning JSON. JSON numbers arrive as floats, so each value must be a whole number.
static func parse(text: String) -> Tuning:
	var json := JSON.new()
	if json.parse(text) != OK:
		return _failed("line %d: %s" % [json.get_error_line(), json.get_error_message()])
	if typeof(json.data) != TYPE_DICTIONARY:
		return _failed("tuning must be a JSON object")
	var source: Dictionary = json.data
	var values := { }
	var problems: Array[String] = []
	for key: Variant in source.keys():
		var value: Variant = source[key]
		if str(key).begins_with("_"):
			continue
		if typeof(value) == TYPE_FLOAT and float(value) == float(int(value)):
			values[key] = int(value)
		elif typeof(value) == TYPE_INT:
			values[key] = value
		else:
			problems.append("%s must be a whole number" % key)
	var tuning := Tuning.from_dict(values)
	tuning.errors.append_array(problems)
	return tuning


static func _failed(message: String) -> Tuning:
	var tuning := Tuning.new()
	tuning.errors.append(message)
	return tuning
